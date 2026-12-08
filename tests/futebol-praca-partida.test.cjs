'use strict';
/* Tela ONLINE da partida de futebol (DL.FutebolPartida) + HUD real (DL.FutebolPracaUI), sem navegador.
   O "host" aqui é o próprio teste: roda o motor puro (DL.QuadraFutebolLogica) com as entradas que a
   tela manda por fonte.enviar(), como o runtime quadra-futebol.js faz. Só humanos em campo, sem bots. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const criarDom = require('./helpers/ui-dom.cjs');

const root = path.resolve(__dirname, '..');
const fonte = (arquivo) => fs.readFileSync(path.join(root, 'assets/js/minigames', arquivo), 'utf8');

function ctxFalso() {
  const chamadas = [];
  const noop = () => {};
  const alvo = {
    chamadas,
    filter: 'none',
    measureText: (s) => ({ width: String(s).length * 6 }),
    fillText: (t) => chamadas.push(t),
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
  };
  return new Proxy(alvo, {
    get(a, k) { return k in a ? a[k] : noop; },
    set(a, k, v) { a[k] = v; return true; },
  });
}

function setup() {
  const dom = criarDom();
  const filaRaf = [];
  const ouvintes = new Map();
  const ctx = ctxFalso();
  const criar = dom.document.createElement.bind(dom.document);
  dom.document.createElement = (tag) => {
    const el = criar(tag);
    if (tag === 'canvas') el.getContext = () => ctx;
    return el;
  };
  const win = {
    DL: {},
    document: dom.document,
    devicePixelRatio: 1,
    addEventListener(type, fn) {
      if (!ouvintes.has(type)) ouvintes.set(type, []);
      ouvintes.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const lista = ouvintes.get(type) || [];
      const i = lista.indexOf(fn);
      if (i >= 0) lista.splice(i, 1);
    },
    requestAnimationFrame(fn) { filaRaf.push(fn); return filaRaf.length; },
    cancelAnimationFrame() {},
    getComputedStyle() { return { position: 'static' }; },
    setTimeout,
    clearTimeout,
  };
  const sandbox = {
    window: win, document: dom.document, console, setTimeout, clearTimeout,
    Math, Map, Set, WeakMap, Object, Array, Number, String, Boolean, Date, Proxy,
    performance: { now: () => 0 },
  };
  for (const arquivo of ['streetball-logica.js', 'quadra-futebol-logica.js', 'futebol-campo3d.js', 'futebol-partida.js', 'futebol-praca-ui.js']) {
    vm.runInNewContext(fonte(arquivo), sandbox, { filename: arquivo });
  }
  const DL = win.DL;
  const stage = dom.document.createElement('div');
  stage.clientWidth = 1024;
  stage.clientHeight = 576;
  dom.document.body.appendChild(stage);
  const tecla = (type, code) => {
    for (const fn of [...(ouvintes.get(type) || [])]) fn({ type, code, target: null, preventDefault() {} });
  };
  return { dom, win, DL, stage, filaRaf, ctx, tecla };
}

/* Host de teste: 2 x 1, todos humanos; o jogador local é 'p1' (time A). */
function criarHost(DL, op = {}) {
  const L = DL.QuadraFutebolLogica;
  const partida = L.criarPartida({ times: { A: ['p1', 'p2'], B: ['p3'] }, duracao: op.duracao || 30, alvo: 5, seed: 3 });
  const enviadas = [];
  let saidas = 0;
  return {
    partida,
    enviadas,
    get saidas() { return saidas; },
    fonte: {
      estado: () => ({ partida, prev: null, k: 1 }),
      enviar(e) { enviadas.push(e); },
      sair() { saidas++; },
      nome: (id) => ({ p2: 'Ana', p3: 'Rui' }[id] || null),
      look: () => null,
    },
    passo(dt = 1 / 60) {
      const ultima = enviadas[enviadas.length - 1];
      L.passo(partida, { p1: ultima || {} }, dt);
    },
  };
}

test('tela: abrir sem fonte online é recusado (não existe mais partida solo)', () => {
  const s = setup();
  assert.throws(() => s.DL.FutebolPartida.open({ container: s.stage }), /online/);
  assert.equal(s.stage.children.length, 0);
});

test('tela: segue o host, manda a entrada local, desenha em 3D e mostra o fim', () => {
  const s = setup();
  const { DL, stage } = s;
  const partida = DL.FutebolPartida;
  const ui = DL.FutebolPracaUI;
  const host = criarHost(DL, { duracao: 30 });
  const eventos = { goal: 0, end: [], exit: 0 };
  partida.on('state', (e) => ui.atualizar(e));
  partida.on('goal', () => eventos.goal++);
  partida.on('end', (r) => eventos.end.push(r));
  partida.open({ container: stage, meuId: 'p1', online: host.fonte, onExit: () => eventos.exit++ });
  ui.montar({
    container: stage,
    getEstado: () => partida.getState(),
    acoes: { move: (x, y) => partida.input.move(x, y), action: (n, p) => partida.input.action(n, p) },
  });

  let t = 0;
  const frame = () => {
    host.passo();
    const fn = s.filaRaf.shift();
    if (fn) fn((t += 16.7));
  };
  for (let i = 0; i < 400 && host.partida.fase !== 'jogando'; i++) frame();
  assert.equal(host.partida.fase, 'jogando');

  const estado = partida.getState();
  assert.equal(estado.online, true);
  assert.equal(estado.spectator, false);
  assert.equal(estado.myTeam, 'blue');
  assert.deepEqual(Object.keys(host.partida.jogadores).sort(), ['p1', 'p2', 'p3'], 'só os humanos estão em campo');

  // a câmera deitada: "direita" na tela é +y do mundo (rumo ao gol do Sul)
  s.tecla('keydown', 'KeyD');
  frame();
  const ultima = host.enviadas[host.enviadas.length - 1];
  assert.ok(ultima.my > 0.9 && Math.abs(ultima.mx) < 0.01, 'D vira +y no motor');
  s.tecla('keyup', 'KeyD');

  // joystick para baixo -> +x no motor
  partida.input.move(0, 1);
  frame();
  assert.ok(host.enviadas[host.enviadas.length - 1].mx > 0.9);
  partida.input.move(0, 0);

  // o desenho passou pelo campo 3D e pelas etiquetas dos jogadores
  assert.ok(s.ctx.chamadas.includes('VOCÊ'), 'jogador local marcado');
  assert.ok(s.ctx.chamadas.includes('Ana') && s.ctx.chamadas.includes('Rui'), 'nomes vêm da fonte');

  // gol no host -> evento e placar na HUD
  host.partida.placar.A += 1;
  frame();
  assert.equal(eventos.goal, 1);
  assert.equal(stage.querySelector('[data-fp-score-blue]').textContent, '1');

  // fim decidido pelo host: 'end' sai uma vez só; a tela para de mandar entrada
  host.partida.fase = 'fim';
  host.partida.vencedor = 'A';
  const antes = host.enviadas.length;
  frame(); frame();
  assert.equal(eventos.end.length, 1);
  assert.equal(eventos.end[0].winner, 'blue');
  assert.equal(host.enviadas.length, antes, 'sem entrada depois do fim');

  // Esc pede para sair (quem fecha é o runtime)
  s.tecla('keydown', 'Escape');
  assert.equal(eventos.exit, 1);

  partida.destroy();
  ui.desmontar();
  assert.equal(stage.children.length, 0, 'canvas e HUD saem do palco');
  assert.equal(partida.getState().running, false);
});

test('tela: entrada do humano respeita posse, cooldowns e chute segurado', () => {
  const s = setup();
  const { DL } = s;
  const I = DL.FutebolPartida._interno;
  const host = criarHost(DL);
  const S = I.criarSessao({ online: host.fonte, meuId: 'p1' });
  S.e = host.partida;
  const p1 = host.partida.jogadores.p1;
  host.partida.bola.modo = 'dominada';
  host.partida.bola.dono = 'p1';

  assert.equal(I.entradaDoHumano(S, { passe: true }, 1 / 60).passe, true);
  assert.ok(S.acoesCd.pass > 0);
  assert.equal(I.entradaDoHumano(S, { passe: true }, 1 / 60).passe, false, 'passe em cooldown');

  assert.equal(I.entradaDoHumano(S, { chuteHeld: true }, 1 / 60).chute, true, 'segurar o chute com a bola');
  p1.medidor = 1.15;
  I.entradaDoHumano(S, { chuteHeld: true }, 1 / 60);
  assert.equal(I.entradaDoHumano(S, { chuteHeld: true }, 1 / 60).chute, false, 'medidor cheio solta sozinho');

  host.partida.bola.dono = 'p3';
  const bote = I.entradaDoHumano(S, { desarme: true, conter: true }, 1 / 60);
  assert.equal(bote.chute, true, 'sem a bola, desarme vira bote');
  assert.equal(bote.conter, true);
  assert.equal(bote.passe, false);

  // espectador (id fora do campo): nunca manda comando
  const E = I.criarSessao({ online: host.fonte, meuId: 'outro' });
  E.e = host.partida;
  assert.equal(I.entradaDoHumano(E, { mx: 1, passe: true }, 1 / 60).mx, 0);
  assert.equal(I.estadoPublico(E).spectator, true);
});

test('tela: interpola entre snapshots e não arrasta teleportes', () => {
  const s = setup();
  const I = s.DL.FutebolPartida._interno;
  const atual = { ordem: ['p1'], jogadores: { p1: { x: 10, y: 20, z: 0 } }, goleiros: {}, bola: { x: 0, y: 0, z: 4 } };
  const prev = { jogadores: { p1: { x: 0, y: 10, z: 0 } }, goleiros: {}, bola: { x: 0, y: 100, z: 0 } };
  const v = I.interpolar(prev, atual, 0.5);
  assert.deepEqual([v.jogadores.p1.x, v.jogadores.p1.y], [5, 15]);
  assert.deepEqual([v.bola.x, v.bola.y, v.bola.z], [0, 0, 4], 'salto grande = posição nova direto');
  assert.equal(I.telaParaMundo(1, 0).y, 1);
  assert.equal(I.telaParaMundo(0, 1).x, 1);
});

test('wiring: index carrega câmera, tela, HUD e integração depois do runtime online; o SW guarda fo-1', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const ordem = ['quadra-futebol.js?v=fo-1', 'futebol-campo3d.js?v=fo-1', 'futebol-partida.js?v=fo-1', 'futebol-praca-ui.js?v=fo-1', 'futebol-praca.js?v=fo-1']
    .map((a) => html.indexOf(a));
  assert.ok(ordem.every((i) => i > 0), 'index.html carrega todos os arquivos com ?v=fo-1');
  assert.deepEqual([...ordem].sort((a, b) => a - b), ordem, 'ordem: runtime, câmera, tela, HUD, integração');
  for (const a of ['futebol-campo3d.js', 'futebol-partida.js', 'futebol-praca-ui.js', 'futebol-praca.js', 'futebol-praca.css']) {
    assert.ok(sw.includes(a + '?v=fo-1'), 'sw guarda ' + a);
  }
});
