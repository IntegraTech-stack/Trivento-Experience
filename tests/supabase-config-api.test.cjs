/* node tests/supabase-config-api.test.cjs — a config do Supabase vem das env vars do Vercel, nunca do código. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const raiz = path.join(__dirname, '..');
const handler = require('../api/supabase-config.js');

const VARS = ['NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_PUBLISHABLE_KEY',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY'];
function rodar(env) {
  for (const v of VARS) delete process.env[v];
  Object.assign(process.env, env);
  const res = { headers: {}, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(b) { this.body = b; } };
  const erro = console.error; console.error = () => {};
  try { handler({}, res); } finally { console.error = erro; }
  const ctx = { window: {} }; vm.runInNewContext(res.body, ctx);
  return { res, cfg: JSON.parse(JSON.stringify(ctx.window.VENTI_SUPABASE)) };
}
let ok = 0; const t = (n, f) => { f(); ok++; console.log('ok -', n); };

t('integração Vercel (NEXT_PUBLIC_*)', () => {
  const { res, cfg } = rodar({ NEXT_PUBLIC_SUPABASE_URL: 'https://abc.supabase.co/', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon-x', SUPABASE_SERVICE_ROLE_KEY: 'NAO' });
  assert.deepStrictEqual(cfg, { url: 'https://abc.supabase.co', chave: 'anon-x' });
  assert.match(res.headers['content-type'], /javascript/);
  assert.ok(!res.body.includes('NAO'), 'service role vazou');
});
t('publishable tem prioridade sobre anon', () => {
  const { cfg } = rodar({ SUPABASE_URL: 'https://abc.supabase.co', SUPABASE_ANON_KEY: 'anon', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_1' });
  assert.strictEqual(cfg.chave, 'sb_publishable_1');
});
t('sem variáveis = offline', () => {
  assert.deepStrictEqual(rodar({}).cfg, { url: '', chave: '' });
});
t('recusa sb_secret_ e JWT service_role', () => {
  assert.strictEqual(rodar({ SUPABASE_URL: 'https://a.supabase.co', SUPABASE_ANON_KEY: 'sb_secret_x' }).cfg.chave, '');
  const jwt = 'x.' + Buffer.from(JSON.stringify({ role: 'service_role' })).toString('base64url') + '.y';
  assert.strictEqual(rodar({ SUPABASE_URL: 'https://a.supabase.co', SUPABASE_ANON_KEY: jwt }).cfg.chave, '');
});
t('não injeta </script> nem código', () => {
  const { res } = rodar({ SUPABASE_URL: 'https://a.supabase.co', SUPABASE_ANON_KEY: '</script><x>";alert(1)//' });
  assert.ok(!res.body.includes('</script>'));
});
t('nenhuma chave/URL do Supabase escrita no código do front', () => {
  const arquivos = [];
  (function andar(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (!['vendor', 'node_modules'].includes(e.name)) andar(p); }
      else if (/\.(js|html)$/.test(e.name)) arquivos.push(p);
    }
  })(path.join(raiz, 'assets'));
  arquivos.push(path.join(raiz, 'index.html'));
  for (const f of arquivos) {
    const s = fs.readFileSync(f, 'utf8');
    assert.ok(!/sb_(publishable|secret)_[A-Za-z0-9_-]{8,}|eyJ[A-Za-z0-9_-]{20,}\.|https:\/\/[a-z0-9]{20}\.supabase\.co/.test(s), 'chave/URL hardcoded em ' + path.relative(raiz, f));
  }
  assert.ok(!fs.existsSync(path.join(raiz, 'assets/js/supabase-config.js')), 'supabase-config.js estático voltou');
});
console.log(ok + ' testes ok');
