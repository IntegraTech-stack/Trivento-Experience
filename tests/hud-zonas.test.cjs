// HUD do celular em zonas: a conta das zonas (lida do próprio CSS) não deixa nenhum botão cruzar outro,
// em nenhum tamanho de tela nem de botão (P/M/G), com o menu Mais aberto ou fechado; e as regras que não podem voltar.
const assert = require('node:assert/strict');
const fs = require('node:fs');

const CSS = fs.readFileSync('assets/css/hud-zonas.css', 'utf8');
const JS = fs.readFileSync('assets/js/ui/hud-zonas.js', 'utf8');
const HTML = fs.readFileSync('index.html', 'utf8');
const SW = fs.readFileSync('sw.js', 'utf8');
const PREFS = fs.readFileSync('assets/js/ui/preferencias.js', 'utf8');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

// as medidas-base saem do CSS (se alguém mudar lá, o teste confere a conta nova)
const base = (nome) => {
  const m = CSS.match(new RegExp('--hz-' + nome + ':[^;]*?calc\\((\\d+)px \\* var\\(--a11y-botoes'));
  assert.ok(m, 'medida --hz-' + nome + ' no CSS');
  return +m[1];
};
const minimo = (nome) => { const m = CSS.match(new RegExp('--hz-' + nome + ': max\\((\\d+)px')); return m ? +m[1] : 0; };
const B0 = base('b'), U0 = base('u'), J0 = base('j'), I0 = base('i');
const G = +CSS.match(/--hz-g: (\d+)px/)[1];
const BOTOES = JSON.parse(PREFS.match(/const BOTOES = (\{[^}]+\})/)[1].replace(/(\w):/g, '"$1":'));

function zonas(W, H, k) {
  const b = Math.max(minimo('b'), B0 * k), u = Math.max(minimo('u'), U0 * k), j = J0 * k, ic = Math.max(minimo('i'), I0 * k);
  const e = 10, d = 10, t = 8, f = 10, arco = u + G + b;
  const R = (x, y, w, h, nome) => ({ x, y, w, h, nome });
  const r = [];
  r.push(R(e, H - f - j, j, j, 'joystick'));
  // arco: caixa no canto de baixo à direita
  const ax = W - d - arco, ay = H - f - arco;
  r.push(R(ax + arco - u, ay + arco - u, u, u, 'interagir'));
  r.push(R(ax + arco - (u + G) - b, ay + arco - ((u - b) / 2) - b, b, b, 'comer'));
  r.push(R(ax + arco - (u + G) - b, ay + arco - (u + G) - b, b, b, 'monitor'));
  r.push(R(ax + arco - ((u - b) / 2) - b, ay + arco - (u + G) - b, b, b, 'mais'));
  // fileira de cima à direita (ícones --hz-i): perfil no canto, depois ⚙, 📱, 💬
  r.push(R(W - d - ic, t, ic, ic, 'perfil'));
  ['config', 'celular', 'chat'].forEach((nome, i) => r.push(R(W - d - ic - G - (i + 1) * ic - i * G, t, ic, ic, nome)));
  // cima à esquerda: missão e mapa recolhidos (só os ícones)
  r.push(R(e, t, ic, ic, 'missao'));
  r.push(R(e + ic + G + 4, t, ic, ic, 'mapa'));
  // "Pular" à esquerda do perfil (só nas cenas e no menu, quando a fileira de atalhos some)
  const pular = R(W - d - Math.max(ic, 52) - G - 64, t, 64, 44, 'pular');
  // menu Mais: uma fileira acima do arco (zoom −, +, emotes, som, ranking)
  const mais = [];
  for (let i = 0; i < 5; i++) mais.push(R(W - d - 6 - 2 - (i + 1) * b - i * G, ay - G - 6 - 2 - b, b, b, 'mais' + i));
  return { b, u, j, r, pular, mais, topoDireita: t + ic };
}
const cruza = (a, c) => Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x) > 0.5 && Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y) > 0.5;
function semCruzar(lista, rotulo) {
  for (let i = 0; i < lista.length; i++) for (let k = i + 1; k < lista.length; k++) {
    ok(!cruza(lista[i], lista[k]), rotulo + ': ' + lista[i].nome + ' × ' + lista[k].nome);
  }
}

const TELAS = [[667, 375], [844, 390], [932, 430], [1180, 820], [820, 1180]];
for (const [W, H] of TELAS) {
  for (const [tam, k] of Object.entries(BOTOES)) {
    const z = zonas(W, H, k), rot = W + 'x' + H + ' ' + tam;
    // 1. nenhum botão cruza outro (Mais fechado)
    semCruzar(z.r, rot);
    // 2. Mais aberto: a fileira do menu não pega nada (o chat fecha quando o Mais abre)
    semCruzar(z.r.concat(z.mais), rot + ' Mais aberto');
    ok(z.mais.every((m) => m.y >= z.topoDireita + G), rot + ': o menu Mais fica abaixo da fileira de cima');
    // 3. "Pular" (menu/cenas) não pega o perfil
    ok(!cruza(z.pular, z.r.find((x) => x.nome === 'perfil')), rot + ': Pular × perfil');
    // 4. toque mínimo de 44 px e tudo dentro da tela
    for (const x of z.r.concat(z.mais)) {
      ok(x.w >= 44 && x.h >= 44, rot + ': ' + x.nome + ' tem pelo menos 44 px');
      ok(x.x >= 0 && x.y >= 0 && x.x + x.w <= W && x.y + x.h <= H, rot + ': ' + x.nome + ' dentro da tela');
    }
    // 5. sobra uma faixa no meio, entre o joystick e o arco, para o chat aberto
    const meio = W - (10 + z.j + G) - (10 + z.u + G + z.b + G);
    ok(meio >= 260, rot + ': faixa do meio para o chat (' + Math.round(meio) + ' px)');
  }
}

// regras que não podem voltar
ok(!/html\.hud-z #touchControls \{[^}]*display:/.test(CSS), 'sem display em #touchControls: as regras que escondem os controles (cenas, menu, minigames) continuam valendo');
ok(/:is\(#touchControls, #perfilHudBtn, \.som-btn, #emotesHud\) \{ zoom: 1 !important; \}/.test(CSS), 'na HUD em zonas o tamanho dos botões é medida, não zoom');
ok(!/html\.hud-z \.(touch-controls|perfil-hud-btn|chat-sala)\b/.test(CSS), 'as regras usam os ids do jogo (não pegam a prévia do primeiro acesso)');
ok(/\/ var\(--a11y-ui, 1\)\) !important;/.test(CSS), 'o chat desconta o zoom da interface nas posições');
ok(/<link rel="stylesheet" href="assets\/css\/hud-zonas\.css\?v=\d+">/.test(HTML), 'index.html carrega o CSS das zonas');
const TAG = HTML.indexOf('<script src="assets/js/ui/hud-zonas.js');
ok(TAG > HTML.indexOf('perfil-painel.js') && TAG < HTML.indexOf('assets/js/main.js'), 'hud-zonas.js carrega depois dos itens da HUD e antes do main.js');
for (const f of ['/assets/css/hud-zonas.css', '/assets/js/ui/hud-zonas.js']) ok(SW.includes('"' + f + '"'), 'sw.js guarda ' + f);
ok(/DL\.HudZonas = \{ ativo: [^}]*verificar/.test(JS), 'DL.HudZonas exporta ativo e verificar');
ok(JS.includes("'(pointer: coarse), (any-pointer: coarse), (max-width: 640px)'"), 'só liga no toque (no computador nada muda)');
ok(JS.includes('devolverTudo'), 'ao sair do modo toque, devolve cada item ao lugar de antes');

console.log(n + ' ok, 0 falhas');
