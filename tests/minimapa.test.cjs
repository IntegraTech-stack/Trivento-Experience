// Minimapa: geometria isométrica, escolha de escala, visibilidade, DOM, recolher persistente e desenho.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const JS = fs.readFileSync('assets/js/ui/minimapa.js', 'utf8');
const CSS = fs.readFileSync('assets/css/minimapa.css', 'utf8');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

// DOM mínimo: elementos com classList/atributos/listeners e canvas que grava as chamadas de desenho
function fakeDom() {
  const chamadas = [];
  const ctx2d = new Proxy({}, {
    get(t, k) { if (k in t) return t[k]; return (...a) => { chamadas.push([k, ...a]); }; },
    set(t, k, v) { t[k] = v; chamadas.push(['set', k, v]); return true; },
  });
  function el(tag) {
    const e = {
      tagName: tag.toUpperCase(), children: [], attrs: {}, listeners: {}, hidden: false, textContent: '', title: '',
      width: 0, height: 0,
      classList: { s: new Set(), toggle(c, v) { v ? this.s.add(c) : this.s.delete(c); }, contains(c) { return this.s.has(c); }, add(c) { this.s.add(c); }, remove(c) { this.s.delete(c); } },
      setAttribute(k, v) { e.attrs[k] = String(v); }, getAttribute(k) { return e.attrs[k]; },
      addEventListener(ev, fn) { (e.listeners[ev] = e.listeners[ev] || []).push(fn); },
      appendChild(c) { e.children.push(c); return c; },
      getContext: () => ctx2d,
      getBoundingClientRect: () => ({ width: 200, height: 200 }),
      blur() {},
      set innerHTML(h) {
        e._html = h;
        e._canvas = el('canvas'); e._nome = el('span'); e._botao = el('button');
      },
      querySelector(sel) { return sel === 'canvas' ? e._canvas : sel === '.minimapa__nome' ? e._nome : sel === '.minimapa__recolher' ? e._botao : null; },
    };
    return e;
  }
  const body = el('body');
  const document = { body, hidden: false, readyState: 'complete', createElement: el, addEventListener() {} };
  return { document, chamadas };
}

function setup({ storage = {}, game, reduz = false } = {}) {
  const { document, chamadas } = fakeDom();
  let intervalo = null;
  const DL = { T: 16, game };
  const ctx = vm.createContext({
    window: { DL, addEventListener() {} }, document, console, Math, Date, Number, Set, Map, Array, Object, String, JSON,
    localStorage: { getItem: (k) => (k in storage ? storage[k] : null), setItem: (k, v) => { storage[k] = String(v); } },
    setInterval(fn) { intervalo = fn; return 1; }, devicePixelRatio: 1,
    matchMedia: (q) => ({ matches: reduz && q.includes('reduce') }),
  });
  vm.runInContext(JS, ctx);
  return { DL, M: DL.Minimapa, document, chamadas, tick: () => intervalo && intervalo(), storage };
}

// mundo de teste: sala 10 × 8 com parede, um móvel, um poste fino, uma porta e um remoto
function mundo(W = 10, H = 8) {
  const tiles = [], solid = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const borda = x === 0 || y === 0 || x === W - 1 || y === H - 1;
    tiles.push(borda ? '#' : '.'); if (borda) solid[y * W + x] = 1;
  }
  const mesa = { tx: 3, ty: 3, tw: 2, th: 1, solid: true, _colisao: 'grade' };
  for (const k of [3 * W + 3, 3 * W + 4]) solid[k] = 1;
  return { W, H, tiles, solid, solidFisico: solid, items: [mesa], portals: [{ tx: 5, ty: 0, to: 'rua' }], version: 1 };
}
const jogo = (world, id = 'faculdade-sala1') => ({
  world, map: { id, name: 'Sala 1 · ADS' },
  player: { x: 5 * 16, y: 5 * 16, dir: 'up' },
  scene: { remoteActors: [{ x: 6 * 16, y: 5 * 16 }, { x: NaN, y: 1 }] },
});

// 1. geometria
{
  const { M } = setup();
  const g = M._geo;
  ok(g.IX(32, 16) === 16 && g.IY(32, 16) === 24, 'projeção igual à do iso.js');
  const pequeno = g.escala(9, 20, 200);
  ok(pequeno.inteiro, 'sala pequena cabe inteira');
  ok((9 + 20) * 16 * pequeno.f <= 200, 'e cabe de fato na largura');
  const grande = g.escala(200, 200, 200);
  ok(!grande.inteiro, 'mapa grande segue o jogador');
  const c = g.centro(200, 200, grande.f, 200, false, 100 * 16, 100 * 16);
  const o = g.origem(200);
  ok(Math.abs(c.x + (g.IX(1600, 1600) - o.x) * grande.f - 100) < 1e-6, 'jogador no centro (x)');
  ok(Math.abs(c.y + (g.IY(1600, 1600) - o.y) * grande.f - 100) < 1e-6, 'jogador no centro (y)');
  const canto = g.centro(200, 200, grande.f, 200, false, 0, 0);
  ok(canto.y <= 0 && canto.x <= 0, 'na borda não mostra fora do mapa');
}

// 2. visibilidade por mapa
{
  const { M } = setup();
  const w = mundo();
  ok(M._geo.mapaOK(jogo(w)), 'sala normal mostra');
  for (const id of ['abertura', 'voo', 'cockpit', 'cabine']) ok(!M._geo.mapaOK(jogo(w, id)), id + ' sem minimapa');
  const g = jogo(w); g.map.minimapa = false;
  ok(!M._geo.mapaOK(g), 'def.minimapa === false esconde');
  ok(!M._geo.mapaOK(null) && !M._geo.mapaOK({ map: { id: 'x' } }), 'sem jogo/mundo esconde');
  ok(M._geo.itemNaGrade(w, 3, 3) && M._geo.itemNaGrade(w, 4, 3) && !M._geo.itemNaGrade(w, 5, 3), 'móvel marca o footprint');
}

// 3. DOM, desenho e nome
{
  const w = mundo();
  const { M, document, chamadas, tick } = setup({ game: jogo(w) });
  const root = document.body.children[0];
  ok(root && root.id === 'minimapa' && root.className === 'minimapa', 'auto-init cria section#minimapa');
  ok(root.attrs['aria-label'] === 'Minimapa', 'acessível');
  chamadas.length = 0; // conta só o quadro do tick (o auto-init já desenhou um)
  tick();
  ok(root.hidden === false, 'aparece num mapa válido');
  ok(root._nome.textContent === 'Sala 1 · ADS', 'mostra o nome do ambiente');
  ok(root._canvas.width === 200 && root._canvas.height === 200, 'canvas no tamanho do CSS');
  ok(chamadas.some((c) => c[0] === 'drawImage'), 'desenha a camada fixa');
  const arcos = chamadas.filter((c) => c[0] === 'arc').length;
  ok(arcos === 1, 'um remoto válido (NaN ignorado)');
  ok(chamadas.some((c) => c[0] === 'rotate' && c[1] === -Math.PI / 2), 'seta do jogador aponta para cima');
  ok(M.elemento === root, 'API expõe o elemento');
  M.mostrar(false);
  ok(root.hidden === true, 'mostrar(false) esconde');
  M.mostrar(true);
  ok(root.hidden === false, 'mostrar(true) volta');
}

// 4. recolher persistente
{
  const storage = {};
  const w = mundo();
  const a = setup({ storage, game: jogo(w) });
  const root = a.document.body.children[0];
  const clique = root._botao.listeners.click[0];
  clique({ stopPropagation() {} });
  ok(root.classList.contains('is-recolhido') && storage['venti-minimapa-recolhido'] === '1', 'recolher salva a preferência');
  ok(root._botao.attrs['aria-expanded'] === 'false', 'aria-expanded acompanha');
  let parado = false;
  root._botao.listeners.keydown[0]({ stopPropagation() { parado = true; } });
  ok(parado, 'teclado do minimapa não dispara interações no mundo');
  const b = setup({ storage, game: jogo(w) });
  ok(b.document.body.children[0].classList.contains('is-recolhido'), 'ao recarregar continua recolhido');
  b.document.body.children[0]._botao.listeners.click[0]({ stopPropagation() {} });
  ok(storage['venti-minimapa-recolhido'] === '0', 'abrir de novo salva');
}

// 5. troca de mapa e mapa sem minimapa
{
  const w = mundo();
  const game = jogo(w);
  const { DL, document, tick } = setup({ game });
  const root = document.body.children[0];
  tick();
  ok(!root.hidden, 'visível');
  DL.game = Object.assign({}, game, { map: { id: 'abertura' } });
  tick();
  ok(root.hidden, 'abertura esconde');
  DL.game = jogo(mundo(30, 30), 'rua');
  tick();
  ok(!root.hidden, 'outro mapa volta a mostrar');
}

// 6. CSS: lugar antigo do chat, larguras do contrato e regras de esconder
{
  ok(/left:\s*max\(16px, env\(safe-area-inset-left\)\)/.test(CSS) && /bottom:\s*max\(16px, env\(safe-area-inset-bottom\)\)/.test(CSS), 'canto inferior esquerdo');
  ok(/--minimapa-lado:\s*200px/.test(CSS) && /width:\s*calc\(var\(--minimapa-lado\) \+ 12px\)/.test(CSS), 'desktop: root 212 px');
  ok(/min-width:\s*641px\) and \(max-width:\s*1000px\) and \(pointer:\s*fine\)\s*{\s*\.minimapa\s*{\s*--minimapa-lado:\s*152px/.test(CSS), 'faixa média: root 164 px (≤ 176)');
  ok(/--minimapa-lado:\s*128px/.test(CSS) && /clamp\(104px, 30vw, 136px\) \+ 22px/.test(CSS), 'toque: acima do joystick');
  for (const c of ['.menu-on .minimapa', '.in-cutscene .minimapa', '.map-fade .minimapa', '.phone-open .minimapa']) ok(CSS.includes(c), 'esconde em ' + c);
  ok(/prefers-reduced-motion/.test(CSS), 'respeita movimento reduzido');
}

// 7. recolhido: nome do ambiente continua atualizando na troca de mapa, sem desenhar
{
  const storage = { 'venti-minimapa-recolhido': '1' };
  const game = jogo(mundo());
  const { DL, document, chamadas, tick } = setup({ storage, game });
  const root = document.body.children[0];
  tick();
  ok(root._nome.textContent === 'Sala 1 · ADS', 'nome aparece recolhido');
  DL.game = Object.assign(jogo(mundo(20, 20), 'praca'), { map: { id: 'praca', name: 'Praça Jovem' } });
  chamadas.length = 0;
  tick();
  ok(root._nome.textContent === 'Praça Jovem', 'troca de mapa recolhido atualiza o nome');
  ok(!chamadas.some((c) => c[0] === 'drawImage'), 'recolhido não desenha');
}

// 8. movimento reduzido: portas sem pulso
{
  // o primeiro globalAlpha do quadro é o das portas
  const alfaPortas = (reduz) => {
    const { chamadas, tick } = setup({ game: jogo(mundo()), reduz });
    chamadas.length = 0; tick();
    const c = chamadas.find((x) => x[0] === 'set' && x[1] === 'globalAlpha');
    return c ? c[2] : null;
  };
  const a = setup({ game: jogo(mundo()), reduz: true });
  ok(a.M._geo.movimentoReduzido() === true, 'detecta prefers-reduced-motion');
  const b = setup({ game: jogo(mundo()) });
  ok(b.M._geo.movimentoReduzido() === false, 'sem preferência: pulso ligado');
  ok(alfaPortas(true) === 1, 'com movimento reduzido as portas ficam opacas, sem pulso');
  const alfa = alfaPortas(false);
  ok(alfa >= 0.3 && alfa <= 1, 'sem preferência o alfa segue o pulso');
}

console.log('minimapa: ' + n + ' ok');
