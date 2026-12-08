const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function makeClassList() {
  const set = new Set();
  return {
    add: (...c) => c.forEach((x) => set.add(x)),
    remove: (...c) => c.forEach((x) => set.delete(x)),
    toggle: (x, f) => (f === undefined ? (set.has(x) ? set.delete(x) : set.add(x)) : f ? set.add(x) : set.delete(x)),
    contains: (x) => set.has(x),
  };
}

function makeEl() {
  const attrs = {};
  const listeners = {};
  const el = {
    hidden: false,
    className: '',
    classList: makeClassList(),
    style: {},
    textContent: '',
    children: [],
    dataset: {},
    width: 640,
    height: 360,
    setAttribute(k, v) { attrs[k] = v; },
    getAttribute(k) { return attrs[k]; },
    addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    dispatch(ev, obj) { for (const fn of listeners[ev] || []) fn(obj); },
    appendChild(c) { el.children.push(c); return c; },
    getContext() {
      return {
        imageSmoothingEnabled: false,
        fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '', textAlign: 'left',
        fillRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {},
        closePath() {}, arc() {}, ellipse() {}, fill() {}, stroke() {}, fillText() {}, strokeText() {}, drawImage() {},
        save() {}, restore() {}, setTransform() {}, clip() {}, translate() {}, scale() {},
        createLinearGradient: () => ({ addColorStop() {} }),
        createRadialGradient: () => ({ addColorStop() {} }),
      };
    },
    _sel: {},
    querySelector(sel) {
      if (!el._sel[sel]) el._sel[sel] = makeEl();
      return el._sel[sel];
    },
  };
  Object.defineProperty(el, 'innerHTML', {
    get() { return ''; },
    set() {},
  });
  return el;
}

function setupEnv({ host = true, meuId = 'p1' } = {}) {
  const winListeners = {};
  const docListeners = {};
  const body = makeEl();
  const rootParent = makeEl();
  const document = {
    body,
    hidden: false,
    createElement: () => makeEl(),
    addEventListener(ev, fn) { (docListeners[ev] = docListeners[ev] || []).push(fn); },
    dispatch(ev, obj) { for (const fn of docListeners[ev] || []) fn(obj); },
  };
  body.appendChild = rootParent.appendChild;

  const sentCmds = [];
  const published = [];
  let callbacks = null;

  const DL = {
    T: 16,
    R: () => {},
    makeSheet: () => ({
      up: { idle: { width: 22, height: 31 }, walk: [{ width: 22, height: 31 }, { width: 22, height: 31 }, { width: 22, height: 31 }, { width: 22, height: 31 }] },
      down: { idle: { width: 22, height: 31 }, walk: [{ width: 22, height: 31 }, { width: 22, height: 31 }, { width: 22, height: 31 }, { width: 22, height: 31 }] },
      left: { idle: { width: 22, height: 31 }, walk: [{ width: 22, height: 31 }, { width: 22, height: 31 }, { width: 22, height: 31 }, { width: 22, height: 31 }] },
      right: { idle: { width: 22, height: 31 }, walk: [{ width: 22, height: 31 }, { width: 22, height: 31 }, { width: 22, height: 31 }, { width: 22, height: 31 }] },
    }),
    Online: {
      Streetball: {
        criar(cb) {
          callbacks = cb;
          return {
            enviar(cmd) {
              sentCmds.push(cmd);
              if (host && cb && cb.comando) cb.comando({ id: meuId, seq: 1, comando: cmd });
              return true;
            },
            publicar(st) { published.push(st); return true; },
            pedirEstado() { return true; },
            souAutoridade() { return host; },
            meuId() { return meuId; },
            jogadores() { return []; },
            sala() { return 'sala:praca'; },
            fechar() {},
          };
        },
      },
    },
  };

  const sandbox = {
    window: { DL },
    DL,
    document,
    console,
    Math,
    Date,
    Set,
    Map,
    WeakMap,
    Object,
    Array,
    Number,
    String,
    Boolean,
  };
  sandbox.window.addEventListener = (ev, fn) => { (winListeners[ev] = winListeners[ev] || []).push(fn); };
  sandbox.window.dispatch = (ev, obj) => { for (const fn of winListeners[ev] || []) fn(obj); };

  const logicaCode = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'minigames', 'streetball-logica.js'), 'utf8');
  const runtimeCode = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'minigames', 'streetball.js'), 'utf8');
  vm.runInNewContext(logicaCode, sandbox);
  for (const name of ['streetball-ia.js', 'streetball-3d.js', 'streetball-cenario3d.js', 'streetball-plateia.js', 'streetball-portao.js']) {
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../assets/js/minigames', name), 'utf8'), sandbox);
  }
  const cenas = [];
  const criarCena = DL.SB3D.criar;
  DL.SB3D.criar = (canvas) => { const cena = criarCena(canvas); cenas.push(cena); return cena; };
  vm.runInNewContext(runtimeCode, sandbox);

  const player = { x: 100, y: 100, hidden: false, look: {} };
  const remoteInCourt = { x: 12.6 * 16, y: 4.4 * 16, hidden: false };
  const remoteOutside = { x: 25 * 16, y: 25 * 16, hidden: false };
  DL.Online.Remotos = { lista: () => [['p2', remoteInCourt], ['spectator', remoteOutside]] };
  const game = {
    player,
    locked: false,
    scene: { remoteActors: [remoteInCourt, remoteOutside] },
  };

  return { sandbox, DL, SB: DL.Streetball, game, player, remoteInCourt, remoteOutside, sentCmds, published, cenas, getCallbacks: () => callbacks, document, win: sandbox.window };
}

test('Streetball runtime: câmera mantém meia quadra e tabela visíveis após transição e zoom', () => {
  const env = setupEnv();
  const avisos = [];
  env.sandbox.console = { ...console, warn: (...args) => avisos.push(args) };
  env.SB.enter(env.game);
  const cb = env.getCallbacks();
  cb.membros([{ id: 'p1' }, { id: 'p2' }]);
  Object.assign(env.player, env.SB.SPOT_POS.A1);
  env.SB.update(env.game, 0.016);
  cb.comando({ id: 'p2', comando: { tipo: 'spot', spot: 'B1', acao: 'entrar' } });
  for (let i = 0; i < 100; i++) env.SB.update(env.game, 0.1);
  assert.equal(env.cenas.length, 1);
  const cena = env.cenas[0];
  assert(!cena.emTransicao());
  function conferir() {
    const q = env.SB.QUADRA;
    for (const [x, y, z] of [[40, 64, 0], [40 + q.w, 64, 0], [40 + q.w, 64 + q.h, 0],
      [40, 64 + q.h, 0], [40 + q.aro.x, 64 + q.aro.y - 3, 42]]) {
      const p = cena.projetar(x, y, z);
      assert(p && p.sx >= 0 && p.sx <= cena.canvas.width && p.sy >= 0 && p.sy <= cena.canvas.height,
        `ponto da praça ${x},${y} deve permanecer visível`);
    }
  }
  conferir();
  env.SB.key({ type: 'keydown', code: 'Space', repeat: false, preventDefault() {} });
  for (let i = 0; i < 8; i++) env.SB.update(env.game, 0.1);
  env.SB.key({ type: 'keyup', code: 'Space', preventDefault() {} });
  for (let i = 0; i < 8; i++) { env.SB.update(env.game, 0.1); conferir(); }
  assert.equal(avisos.length, 0, 'cenário deve executar sem erros ocultados pelo fallback');
  env.SB.leave();
});

test('Streetball runtime: entrar nos spots, iniciar 1v1, esconder atores da quadra e sair por abandono', () => {
  const env = setupEnv({ host: true, meuId: 'p1' });
  env.SB.enter(env.game);
  const cb = env.getCallbacks();

  cb.membros([{ id: 'p1', apelido: 'P1' }, { id: 'p2', apelido: 'P2' }]);
  // p1 entra no spot A1 via proximidade
  env.player.x = env.SB.SPOT_POS.A1.x;
  env.player.y = env.SB.SPOT_POS.A1.y;
  env.SB.update(env.game, 0.016);
  assert.equal(env.sentCmds.some((c) => c.tipo === 'spot' && c.spot === 'A1' && c.acao === 'entrar'), true);

  // p2 entra no spot B1 via comando remoto
  cb.comando({ id: 'p2', seq: 1, comando: { tipo: 'spot', spot: 'B1', acao: 'entrar' } });
  // Avanca 5.1s para iniciar 1v1
  for (let i = 0; i < 60; i++) env.SB.update(env.game, 0.1);

  assert.equal(env.SB.emPartida(), true);
  assert.equal(env.SB.emQuadra(), true);
  assert.equal(env.game.locked, true);
  // o jogador local some pela transparência, nunca por hidden: hidden faz o game.js sair da sala online
  // (atualizarOnline trata como cutscene) e a partida caía com "Conexão perdida" assim que começava
  assert.notEqual(env.player.hidden, true);
  assert.equal(env.player.alpha, 0);
  assert.equal(env.remoteInCourt.hidden, true);
  assert.equal(env.remoteOutside.hidden, false);

  // p1 aperta Escape para sair -> envia {tipo:'sair'} e host finaliza por abandono
  env.SB.key({ type: 'keydown', code: 'Escape', repeat: false, preventDefault() {} });
  assert.equal(env.sentCmds.some((c) => c.tipo === 'sair'), true);
  assert.equal(env.SB.emQuadra(), false);
  assert.equal(env.game.locked, false);
  assert.notEqual(env.player.hidden, true);
  assert.equal(env.player.alpha, 1);

  // Apos 3.2s de abandono, host publica encerrar e restaura tudo
  for (let i = 0; i < 35; i++) env.SB.update(env.game, 0.1);
  assert.equal(env.published.some((p) => p.tipo === 'encerrar' && p.motivo === 'abandono'), true);
  assert.equal(env.SB.emPartida(), false);
  assert.equal(env.remoteInCourt.hidden, false);
});

test('Streetball runtime: perda de conexao libera locked e limpa estado', () => {
  const env = setupEnv({ host: false, meuId: 'p2' });
  env.SB.enter(env.game);
  const cb = env.getCallbacks();

  const motor = env.DL.StreetballLogica;
  const p = motor.criarPartida({ times: { A: ['p1'], B: ['p2'] }, alvo: 11, seed: 1, quadra: env.SB.QUADRA });
  cb.estado({ id: 'p1', seq: 1, estado: { tipo: 'partida', v: 1, seq: 1, snap: motor.instantaneo(p), eventos: [] } });

  assert.equal(env.SB.emQuadra(), true);
  assert.equal(env.game.locked, true);

  cb.conexao(false);
  assert.equal(env.SB.emQuadra(), false);
  assert.equal(env.SB.emPartida(), false);
  assert.equal(env.game.locked, false);
  assert.notEqual(env.player.hidden, true);
  assert.equal(env.player.alpha, 1);
});

test('Streetball runtime: desconexao de membro durante partida causa abandono', () => {
  const env = setupEnv({ host: true, meuId: 'p1' });
  env.SB.enter(env.game);
  const cb = env.getCallbacks();

  cb.membros([{ id: 'p1', apelido: 'P1' }, { id: 'p2', apelido: 'P2' }]);
  env.player.x = env.SB.SPOT_POS.A1.x;
  env.player.y = env.SB.SPOT_POS.A1.y;
  cb.comando({ id: 'p1', seq: 1, comando: { tipo: 'spot', spot: 'A1', acao: 'entrar' } });
  cb.comando({ id: 'p2', seq: 1, comando: { tipo: 'spot', spot: 'B1', acao: 'entrar' } });
  for (let i = 0; i < 60; i++) env.SB.update(env.game, 0.1);
  assert.equal(env.SB.emPartida(), true);

  // p2 desconecta da sala
  cb.membros([{ id: 'p1', apelido: 'P1' }]);
  assert.equal(env.SB.emPartida(), false);
  assert.equal(env.published.some((p) => p.tipo === 'partida' && p.eventos && p.eventos.some((e) => e.tipo === 'fim' && e.motivo === 'abandono')), true);
});

test('Streetball runtime: fila solo recebe CPU, simula IA no host e mantém a sessão sem Presence de bot', () => {
  const env = setupEnv();
  env.SB.enter(env.game);
  const cb = env.getCallbacks();
  cb.membros([{ id: 'p1', apelido: 'P1' }]);
  Object.assign(env.player, env.SB.SPOT_POS.A1);
  for (let i = 0; i < 110; i++) env.SB.update(env.game, 0.1);
  assert.equal(env.SB.emQuadra(), true, 'um humano consegue iniciar com CPU');
  const atual = () => env.published.filter((p) => p.tipo === 'partida').at(-1).snap;
  const inicial = atual();
  const bot = inicial.j.find((j) => /^cpu[1-5]$/.test(j[0]));
  assert(bot, 'CPU integra o mesmo snapshot da partida');
  cb.membros([{ id: 'p1', apelido: 'P1' }]);
  assert.equal(env.SB.emPartida(), true, 'CPU não exige membro Presence');
  for (let i = 0; i < 20; i++) env.SB.update(env.game, 0.1);
  const depois = atual().j.find((j) => j[0] === bot[0]);
  assert(Math.hypot(depois[2] - bot[2], depois[3] - bot[3]) > 1, 'IA move o defensor');
  assert(env.DL.StreetballLogica.validarInstantaneo(atual()));
  env.SB.leave();
});

test('Streetball runtime: humano substitui spot de CPU e fila vazia não inicia partida fantasma', () => {
  const env = setupEnv();
  env.SB.enter(env.game);
  const cb = env.getCallbacks();
  cb.membros([{ id: 'p1' }, { id: 'p2' }]);
  Object.assign(env.player, env.SB.SPOT_POS.A1);
  for (let i = 0; i < 46; i++) env.SB.update(env.game, 0.1);
  const fila = env.published.filter((p) => p.tipo === 'fila').at(-1).fila;
  const spot = Object.keys(fila.spots).find((k) => /^cpu[1-5]$/.test(fila.spots[k]));
  assert(spot);
  cb.comando({ id: 'p2', comando: { tipo: 'spot', spot, acao: 'entrar' } });
  for (let i = 0; i < 65; i++) env.SB.update(env.game, 0.1);
  const snap = env.published.filter((p) => p.tipo === 'partida').at(-1).snap;
  assert.deepEqual(Array.from(snap.j, (j) => j[0]).sort(), ['p1', 'p2']);
  env.SB.leave();

  const solo = setupEnv();
  solo.SB.enter(solo.game);
  Object.assign(solo.player, solo.SB.SPOT_POS.A1);
  for (let i = 0; i < 46; i++) solo.SB.update(solo.game, 0.1);
  solo.SB.key({ type: 'keydown', code: 'Escape', repeat: false, preventDefault() {} });
  Object.assign(solo.player, { x: 300, y: 300 });
  for (let i = 0; i < 120; i++) solo.SB.update(solo.game, 0.1);
  assert.equal(solo.SB.emPartida(), false);
  const vazia = solo.published.filter((p) => p.tipo === 'fila').at(-1).fila;
  assert(Object.values(vazia.spots).every((id) => id == null), 'bots são removidos quando todos os humanos saem');
  solo.SB.leave();
});

test('Streetball runtime: snapshot ativa portão para espectador e libera ao encerrar ou sair da praça', () => {
  const env = setupEnv({ host: false, meuId: 'visitante' });
  env.SB.enter(env.game);
  const cb = env.getCallbacks();
  const partida = env.DL.StreetballLogica.criarPartida({ times: { A: ['p1'], B: ['p2'] }, quadra: env.SB.QUADRA });
  cb.estado({ estado: { tipo: 'partida', seq: 1, snap: env.DL.StreetballLogica.instantaneo(partida), eventos: [] } });
  env.SB.update(env.game, 0.016);
  assert.equal(env.SB.emQuadra(), false);
  assert.equal(env.game.locked, false);
  const area = env.SB.AREA_QUADRA;
  assert(area, 'runtime publica os limites visuais do alambrado');
  assert(env.player.x > area.x1, 'visitante que estava dentro vai para a calçada');
  assert.equal(env.game.scene.actorHits(env.player, 104, 120), true);
  cb.estado({ estado: { tipo: 'encerrar', motivo: 'fim' } });
  env.SB.update(env.game, 0.016);
  assert.equal(Object.hasOwn(env.game.scene, 'actorHits'), false, 'fim reabre entrada');
  cb.estado({ estado: { tipo: 'partida', seq: 2, snap: env.DL.StreetballLogica.instantaneo(partida), eventos: [] } });
  env.SB.update(env.game, 0.016);
  assert.equal(typeof env.game.scene.actorHits, 'function');
  env.SB.leave();
  assert.equal(Object.hasOwn(env.game.scene, 'actorHits'), false, 'sair não deixa filtro na cena');
});
