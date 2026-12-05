// Progresso do jogador + Supabase (assets/js/progresso.js e assets/js/api/supabase.js): node tests/progresso.test.cjs [diretório-do-projeto]
const path = require('path'), fs = require('fs');
const repo = process.argv[2] || path.resolve(__dirname, '..');
const src = (f) => fs.readFileSync(path.join(repo, f), 'utf8');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('  FALHOU:', m); } };

function ambiente(local, supa) {
  const store = {}; if (local) store['venti-progresso'] = JSON.stringify(local);
  const eventos = [];
  global.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
  global.CustomEvent = class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } };
  global.window = { DL: {}, dispatchEvent: (e) => eventos.push(e) };
  if (supa) window.DL.Supa = supa;
  new Function(src('assets/js/progresso.js'))();
  return { P: window.DL.Progresso, store, eventos };
}
// Supabase falso: guarda as linhas do jogador e registra os upserts
function supaFalso(remoto, { erroSelect } = {}) {
  const linhas = remoto.slice(), upserts = [];
  const client = { from: () => ({
    select: () => Promise.resolve(erroSelect ? { data: null, error: { message: 'x' } } : { data: linhas.map((u) => ({ unidade_id: u })), error: null }),
    upsert: (rows, opt) => { upserts.push({ rows, opt }); rows.forEach((r) => { if (!linhas.includes(r.unidade_id)) linhas.push(r.unidade_id); }); return Promise.resolve({ error: null }); },
  }) };
  return { supa: { pronto: Promise.resolve({ client, user: { id: 'u1' } }) }, linhas, upserts };
}

(async () => {
  console.log('1. offline (sem DL.Supa): igual ao antigo, só localStorage');
  {
    const { P, store } = ambiente(['altamira', '../x', 42]);
    ok(JSON.stringify(P.liberadas()) === '["canaa","altamira"]', 'canaa sempre + ids válidos do cache: ' + P.liberadas());
    P.libera('lorena'); P.libera('LORENA!'); P.libera(null);
    ok(P.estaLiberada('lorena') && !P.estaLiberada('LORENA!'), 'libera só ids válidos');
    ok(JSON.parse(store['venti-progresso']).includes('lorena'), 'grava no cache');
    ok((await P.sincronizado) === false, 'sincronizado = false offline');
  }

  console.log('2. sincroniza: une local e remoto, sobe o que faltava, avisa a UI');
  {
    const f = supaFalso(['lorena']);
    const { P, eventos } = ambiente(['altamira'], f.supa);
    ok((await P.sincronizado) === true, 'sincronizado = true');
    ok(P.estaLiberada('lorena') && P.estaLiberada('altamira'), 'união local + remoto: ' + P.liberadas());
    ok(f.linhas.includes('altamira'), 'subiu o que só existia no aparelho');
    ok(f.upserts.every((u) => u.opt.ignoreDuplicates === true && u.rows.every((r) => !('jogador_id' in r))), 'upsert idempotente e sem jogador_id (vem de auth.uid())');
    ok(eventos.some((e) => e.type === 'venti:progresso'), 'disparou venti:progresso');
  }

  console.log('3. libera depois de sincronizado grava no Supabase');
  {
    const f = supaFalso([]);
    const { P } = ambiente([], f.supa);
    await P.sincronizado;
    P.libera('u4'); await new Promise((r) => setTimeout(r, 0)); await new Promise((r) => setTimeout(r, 0));
    ok(f.linhas.includes('u4'), 'u4 gravada no remoto');
  }

  console.log('4. erro do Supabase não quebra o jogo');
  {
    const f = supaFalso([], { erroSelect: true });
    const orig = console.warn; console.warn = () => {};
    const { P } = ambiente(['altamira'], f.supa);
    ok((await P.sincronizado) === false, 'sincronizado = false com erro');
    console.warn = orig;
    ok(P.estaLiberada('altamira'), 'cache local continua valendo');
  }

  console.log('5. cliente recusa chave secreta e config vazia (modo offline)');
  for (const [nome, cfg] of [
    ['vazia', { url: '', chave: '' }],
    ['sb_secret', { url: 'https://abc.supabase.co', chave: 'sb_secret_xxx' }],
    ['jwt service_role', { url: 'https://abc.supabase.co', chave: 'x.' + Buffer.from('{"role":"service_role"}').toString('base64') + '.y' }],
    ['url estranha', { url: 'https://evil.example.com', chave: 'sb_publishable_x' }],
  ]) {
    let criou = false;
    global.atob = (s) => Buffer.from(s, 'base64').toString('binary');
    global.window = { VENTI_SUPABASE: cfg, supabase: { createClient: () => { criou = true; } } };
    const orig = console.error; console.error = () => {};
    new Function(src('assets/js/api/supabase.js'))();
    console.error = orig;
    ok((await window.DL.Supa.pronto) === null && !criou, `${nome}: não cria cliente`);
  }

  console.log(`\n${passes} ok, ${fails} falhas`);
  process.exit(fails ? 1 : 0);
})();
