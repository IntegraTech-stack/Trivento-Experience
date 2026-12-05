import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const INTERVALO_HEARTBEAT_MS = 10_000;
const MARGEM_RENOVACAO_MS = 60_000;
const TIMEOUT_REQ_MS = 5_000;

function carregarEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  const conteudo = fs.readFileSync(envPath, 'utf8');
  for (const linhaBruta of conteudo.split(/\r?\n/)) {
    const linha = linhaBruta.trim();
    if (!linha || linha.startsWith('#')) continue;
    const eq = linha.indexOf('=');
    if (eq <= 0) continue;
    const chave = linha.slice(0, eq).trim();
    let valor = linha.slice(eq + 1).trim();
    if ((valor.startsWith('"') && valor.endsWith('"')) || (valor.startsWith("'") && valor.endsWith("'"))) {
      valor = valor.slice(1, -1);
    }
    if (!process.env[chave]) {
      process.env[chave] = valor;
    }
  }
}

function chaveSecreta(chave) {
  if (/^sb_secret_/.test(chave)) return true;
  try {
    const partes = chave.split('.');
    if (partes.length < 2) return false;
    const payload = JSON.parse(Buffer.from(partes[1], 'base64url').toString('utf8'));
    return payload && payload.role === 'service_role';
  } catch {
    return false;
  }
}

carregarEnv();

const SUPABASE_URL = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
const SUPABASE_ANON_KEY = (process.env.SUPABASE_ANON_KEY || '').trim();
const POLO_EMAIL = (process.env.POLO_EMAIL || '').trim();
const POLO_SENHA = process.env.POLO_SENHA || '';
const POLO_URL = (process.env.POLO_URL || '').trim().replace(/\/+$/, '');
const POLO_PORTA = Number(process.env.POLO_PORTA || 8787);
const ALLOWED_ORIGINS = new Set(
  (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
);

function validarConfig() {
  const faltando = [];
  if (!SUPABASE_URL) faltando.push('SUPABASE_URL');
  if (!SUPABASE_ANON_KEY) faltando.push('SUPABASE_ANON_KEY');
  if (!POLO_EMAIL) faltando.push('POLO_EMAIL');
  if (!POLO_SENHA) faltando.push('POLO_SENHA');
  if (!POLO_URL) faltando.push('POLO_URL');
  if (faltando.length) {
    console.error(`[polo] Variáveis obrigatórias ausentes: ${faltando.join(', ')}`);
    process.exit(1);
  }
  if (chaveSecreta(SUPABASE_ANON_KEY)) {
    console.error('[polo] Chave secreta / service_role recusada. Use apenas SUPABASE_ANON_KEY (ou sb_publishable_).');
    process.exit(1);
  }
  if (!Number.isInteger(POLO_PORTA) || POLO_PORTA < 1 || POLO_PORTA > 65535) {
    console.error(`[polo] POLO_PORTA inválida: ${process.env.POLO_PORTA}`);
    process.exit(1);
  }
  if (!POLO_URL.startsWith('https://')) {
    console.warn(`[polo] Aviso: POLO_URL (${POLO_URL}) não usa https://. Em produção o navegador exigirá HTTPS.`);
  }
}

let accessToken = null;
let refreshToken = null;
let expiraEm = 0;

function salvarSessao(dados) {
  accessToken = dados.access_token;
  refreshToken = dados.refresh_token || refreshToken;
  const expiresIn = Number(dados.expires_in) || 3600;
  expiraEm = Date.now() + expiresIn * 1000;
}

async function login() {
  const resp = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email: POLO_EMAIL, password: POLO_SENHA }),
    signal: AbortSignal.timeout(TIMEOUT_REQ_MS),
  });
  if (!resp.ok) {
    const texto = await resp.text().catch(() => '');
    throw new Error(`Falha no login (${resp.status}): ${texto}`);
  }
  const dados = await resp.json();
  salvarSessao(dados);
  console.log('[polo] Autenticado no Supabase.');
}

async function renovarToken() {
  if (!refreshToken) return login();
  const resp = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ refresh_token: refreshToken }),
    signal: AbortSignal.timeout(TIMEOUT_REQ_MS),
  });
  if (!resp.ok) {
    console.warn(`[polo] Refresh falhou (${resp.status}), refazendo login...`);
    return login();
  }
  const dados = await resp.json();
  salvarSessao(dados);
  console.log('[polo] Token renovado.');
}

async function garantirToken() {
  if (!accessToken) {
    await login();
    return;
  }
  if (Date.now() >= expiraEm - MARGEM_RENOVACAO_MS) {
    await renovarToken();
  }
}

async function enviarHeartbeat(status, tentativa = 0) {
  await garantirToken();
  const resp = await fetch(`${SUPABASE_URL}/rest/v1/rpc/heartbeat_polo`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ p_url_endpoint: POLO_URL, p_status: status }),
    signal: AbortSignal.timeout(TIMEOUT_REQ_MS),
  });
  if (resp.status === 401 && tentativa === 0) {
    console.warn('[polo] Token expirado/inválido, renovando...');
    await login();
    return enviarHeartbeat(status, 1);
  }
  if (!resp.ok) {
    const texto = await resp.text().catch(() => '');
    throw new Error(`heartbeat_polo(${status}) retornou ${resp.status}: ${texto}`);
  }
}

function aplicarCors(req, res) {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
}

function criarServidor() {
  return http.createServer((req, res) => {
    aplicarCors(req, res);
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }
    const caminho = (req.url || '/').split('?')[0];
    if (req.method === 'GET' && caminho === '/ping') {
      res.writeHead(204);
      res.end();
      return;
    }
    res.writeHead(404);
    res.end();
  });
}

async function iniciar() {
  validarConfig();

  const servidor = criarServidor();
  await new Promise((resolve, reject) => {
    servidor.once('error', reject);
    servidor.listen(POLO_PORTA, () => {
      servidor.removeListener('error', reject);
      console.log(`[polo] Servidor /ping ouvindo na porta ${POLO_PORTA} (origens permitidas: ${ALLOWED_ORIGINS.size})`);
      resolve();
    });
  });

  let encerrando = false;
  let timer = null;

  async function encerrar(sinal) {
    if (encerrando) return;
    encerrando = true;
    console.log(`\n[polo] Recebido ${sinal}, marcando polo como offline...`);
    if (timer) clearInterval(timer);
    try {
      await enviarHeartbeat('offline');
      console.log('[polo] Status offline enviado.');
    } catch (e) {
      console.warn('[polo] Não foi possível enviar offline:', e.message);
    }
    servidor.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 2000).unref();
  }

  process.on('SIGINT', () => encerrar('SIGINT'));
  process.on('SIGTERM', () => encerrar('SIGTERM'));

  try {
    await login();
    await enviarHeartbeat('online');
    console.log(`[polo] Heartbeat inicial enviado (${POLO_URL}).`);
  } catch (e) {
    console.error('[polo] Erro inicial no heartbeat:', e.message);
  }

  timer = setInterval(async () => {
    if (encerrando) return;
    try {
      await enviarHeartbeat('online');
    } catch (e) {
      console.warn('[polo] Falha no heartbeat:', e.message);
    }
  }, INTERVALO_HEARTBEAT_MS);
}

iniciar().catch((e) => {
  console.error('[polo] Erro fatal:', e);
  process.exit(1);
});
