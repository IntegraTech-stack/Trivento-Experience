/* Venti Experience — config PÚBLICA do Supabase, servida pelo Vercel a partir das variáveis de ambiente.

   O index.html carrega <script src="/api/supabase-config"> antes de assets/js/api/supabase.js.
   Nada fica escrito no código: a integração Supabase ↔ Vercel cria as variáveis no projeto.

   Lidas (a primeira preenchida vence):
     URL   → NEXT_PUBLIC_SUPABASE_URL, SUPABASE_URL
     chave → NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_PUBLISHABLE_KEY,
             NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_ANON_KEY

   Só a chave publicável/anon sai daqui. SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_KEY nunca são
   lidas, e se alguém colocar uma chave secreta numa das variáveis acima ela é recusada.
   Sem variáveis = jogo offline (window.VENTI_SUPABASE vazio). */
'use strict';

function primeira(nomes) {
  for (const n of nomes) {
    const v = typeof process.env[n] === 'string' ? process.env[n].trim() : '';
    if (v) return v;
  }
  return '';
}

function chaveSecreta(k) {
  if (/^sb_secret_/.test(k)) return true;
  try { // chave antiga em JWT: recusa role service_role
    const p = JSON.parse(Buffer.from(k.split('.')[1], 'base64url').toString('utf8'));
    return !!p && p.role === 'service_role';
  } catch (e) { return false; }
}

function config() {
  const url = primeira(['NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_URL']).replace(/\/+$/, '');
  const chave = primeira([
    'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_PUBLISHABLE_KEY',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_ANON_KEY',
  ]);
  if (!url || !chave) return { url: '', chave: '', erro: 'variáveis do Supabase ausentes no Vercel' };
  if (chaveSecreta(chave)) return { url: '', chave: '', erro: 'chave SECRETA nas variáveis públicas: recusada' };
  return { url, chave };
}

function handler(req, res) {
  const c = config();
  if (c.erro) console.error('[supabase-config]', c.erro);
  const corpo = 'window.VENTI_SUPABASE = ' + JSON.stringify({ url: c.url, chave: c.chave }).replace(/</g, '\\u003c') + ';\n';
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  // Curto no CDN para trocar de projeto sem redeploy longo; o service worker ignora /api.
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400');
  res.end(corpo);
}

module.exports = handler;
module.exports.config_ = config; // para os testes
