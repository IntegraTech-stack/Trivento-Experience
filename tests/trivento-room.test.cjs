/* node tests/trivento-room.test.cjs — Trivento Room: links do YouTube, segurança da página e arquivos. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const raiz = path.join(__dirname, '..');

let ok = 0;
const fila = [];
const t = (n, f) => fila.push([n, f]);

t('links do YouTube aceitos e recusados', () => {
  const ctx = { window: {}, URL, setTimeout, clearTimeout, document: {} };
  ctx.window = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(raiz, 'assets/js/ui/room-youtube.js'), 'utf8'), ctx);
  const id = (s) => { const r = ctx.DL.RoomYT.idDoLink(s); return r && r.id; };
  assert.strictEqual(id('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.strictEqual(id('youtube.com/watch?feature=x&v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.strictEqual(id('https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=30'), 'dQw4w9WgXcQ');
  assert.strictEqual(id('https://youtu.be/dQw4w9WgXcQ?si=abc'), 'dQw4w9WgXcQ');
  assert.strictEqual(id('https://www.youtube.com/shorts/aqz-KE-bpKQ'), 'aqz-KE-bpKQ');
  assert.strictEqual(ctx.DL.RoomYT.idDoLink('https://youtu.be/dQw4w9WgXcQ?t=1m30s').inicio, 90);
  for (const ruim of ['', 'oi', 'https://vimeo.com/123', 'https://youtube.com/watch?v=curto', 'https://evil.com/watch?v=dQw4w9WgXcQ',
    'https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ', 'javascript:alert(1)', 'https://www.youtube.com/channel/abc'])
    assert.strictEqual(id(ruim), null, ruim);
});
t('ícones são pixel art (sem emoji) e index/sw/CSP prontos', () => {
  const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
  const vercel = JSON.parse(fs.readFileSync(path.join(raiz, 'vercel.json'), 'utf8'));
  const cabecalhos = Object.fromEntries(vercel.headers[0].headers.map((h) => [h.key, h.value]));
  for (const csp of [cabecalhos['Content-Security-Policy'], /Content-Security-Policy" content="([^"]+)"/.exec(html)[1]]) {
    assert.match(csp, /script-src 'self' https:\/\/www\.youtube\.com/);
    assert.match(csp, /frame-src [^;]*https:\/\/www\.youtube\.com/);
    assert.ok(!/livekit|:7880/.test(csp), 'sem servidor de vídeo de fora');
  }
  assert.match(cabecalhos['Permissions-Policy'], /camera=\(self\), microphone=\(self\)/);
  for (const f of ['ui/room-icones.js', 'ui/room.js', 'ui/room-youtube.js', 'online/ponte.js', 'online/fone.js']) {
    const s = fs.readFileSync(path.join(raiz, 'assets/js', f), 'utf8');
    assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(s), f + ' sem emoji');
  }
  const sw = fs.readFileSync(path.join(raiz, 'sw.js'), 'utf8');
  for (const f of ['assets/js/online/fone.js', 'assets/js/online/ponte.js', 'assets/js/ui/room.js', 'assets/js/ui/room-youtube.js', 'assets/js/ui/room-icones.js', 'assets/css/room.css']) {
    assert.ok(html.includes(f), f + ' no index.html');
    assert.ok(sw.includes('"/' + f + '"'), f + ' no sw.js');
  }
  assert.ok(html.indexOf('online/ponte.js') < html.indexOf('ui/room.js'), 'ponte antes da sala');
});

(async () => {
  for (const [n, f] of fila) { await f(); ok++; console.log('ok -', n); }
  console.log(`\n${ok} ok`);
})().catch((e) => { console.error(e); process.exit(1); });
