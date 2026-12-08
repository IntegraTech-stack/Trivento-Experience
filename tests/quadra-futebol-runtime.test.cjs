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
        globalAlpha: 1,
        save() {}, restore() {},
        fillRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {},
        closePath() {}, arc() {}, ellipse() {}, fill() {}, stroke() {}, fillText() {}, drawImage() {},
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
  const npcFut = {
    j: [{ hidden: false }, { hidden: false }],
    gk: [{ hidden: false }, { hidden: false }],
  };

  const DL = {
    T: 16,
    R: () => {},
    Praca: { estado: { futebol: npcFut } },
    makeSheet: () => ({
      up: { idle: { width: 22, height: 31 }, walk: [{ width: 22, height: 31 }, { width: 22, height: 31 }, { width: 22, height: 31 }, { width: 22, height: 31 }] },
      down: { idle: { width: 22, height: 31 }, walk: [{ width: 22, height: 31 }, { width: 22, height: 31 }, { width: 22, height: 31 }, { width: 22, height: 31 }] },
      left: { idle: { width: 22, height: 31 }, walk: [{ width: 22, height: 31 }, { width: 22, height: 31 }, { width: 22, height: 31 }, { width: 22, height: 31 }] },
      right: { idle: { width: 22, height: 31 }, walk: [{ width: 22, height: 31 }, { width: 22, height: 31 }, { width: 22, height: 31 }, { width: 22, height: 31 }] },
    }),
    Online: {
      QuadraFutebol: {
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

  const sbLogicaCode = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'minigames', 'streetball-logica.js'), 'utf8');
  const qfLogicaCode = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'minigames', 'quadra-futebol-logica.js'), 'utf8');
  const runtimeCode = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'minigames', 'quadra-futebol.js'), 'utf8');
  vm.runInNewContext(sbLogicaCode, sandbox);
  vm.runInNewContext(qfLogicaCode, sandbox);
  vm.runInNewContext(runtimeCode, sandbox);

  const player = { x: 100, y: 100, hidden: false, look: {} };
  const remoteInCourt = { x: 12.6 * 16, y: 29.0 * 16, hidden: false };
  const remoteOutside = { x: 25 * 16, y: 25 * 16, hidden: false };
  DL.Online.Remotos = { lista: () => [['p2', remoteInCourt], ['spectator', remoteOutside]] };
  const game = {
    player,
    locked: false,
    scene: { remoteActors: [remoteInCourt, remoteOutside] },
  };

  return {
    sandbox, DL, QF: DL.QuadraFutebol, game, player, remoteInCourt, remoteOutside,
    npcFut, sentCmds, published, getCallbacks: () => callbacks, document, win: sandbox.window,
  };
}

test('QuadraFutebol runtime: entrar nos spots, iniciar 1v1, esconder atores e sair por abandono', () => {
  const env = setupEnv({ host: true, meuId: 'p1' });
  env.QF.enter(env.game);
  const cb = env.getCallbacks();

  cb.membros([{ id: 'p1', apelido: 'P1' }, { id: 'p2', apelido: 'P2' }]);
  env.player.x = env.QF.SPOT_POS.A1.x;
  env.player.y = env.QF.SPOT_POS.A1.y;
  env.QF.update(env.game, 0.016);
  assert.equal(env.sentCmds.some((c) => c.tipo === 'spot' && c.spot === 'A1' && c.acao === 'entrar'), true);

  cb.comando({ id: 'p2', seq: 1, comando: { tipo: 'spot', spot: 'B1', acao: 'entrar' } });
  for (let i = 0; i < 60; i++) env.QF.update(env.game, 0.1);

  assert.equal(env.QF.emPartida(), true);
  assert.equal(env.QF.emQuadra(), true);
  assert.equal(env.game.locked, true);
  assert.notEqual(env.player.hidden, true);
  assert.equal(env.player.alpha, 0);
  assert.equal(env.remoteInCourt.hidden, true);
  assert.equal(env.remoteOutside.hidden, false);
  assert.equal(env.npcFut.j[0].hidden, true);
  assert.equal(env.npcFut.gk[0].hidden, true);

  env.QF.key({ type: 'keydown', code: 'Escape', repeat: false, preventDefault() {} });
  assert.equal(env.sentCmds.some((c) => c.tipo === 'sair'), true);
  assert.equal(env.QF.emQuadra(), false);
  assert.equal(env.game.locked, false);
  assert.notEqual(env.player.hidden, true);
  assert.equal(env.player.alpha, 1);

  for (let i = 0; i < 35; i++) env.QF.update(env.game, 0.1);
  assert.equal(env.published.some((p) => p.tipo === 'encerrar' && p.motivo === 'abandono'), true);
  assert.equal(env.QF.emPartida(), false);
  assert.equal(env.remoteInCourt.hidden, false);
  assert.equal(env.npcFut.j[0].hidden, false);
  assert.equal(env.npcFut.gk[0].hidden, false);
});

test('QuadraFutebol runtime: perda de conexao libera locked e limpa estado', () => {
  const env = setupEnv({ host: false, meuId: 'p2' });
  env.QF.enter(env.game);
  const cb = env.getCallbacks();

  const motor = env.DL.QuadraFutebolLogica;
  const p = motor.criarPartida({ times: { A: ['p1'], B: ['p2'] }, duracao: 180, alvo: 5, seed: 1 });
  cb.estado({ id: 'p1', seq: 1, estado: { tipo: 'partida', v: 1, seq: 1, snap: motor.instantaneo(p), eventos: [] } });

  assert.equal(env.QF.emQuadra(), true);
  assert.equal(env.game.locked, true);

  cb.conexao(false);
  assert.equal(env.QF.emQuadra(), false);
  assert.equal(env.QF.emPartida(), false);
  assert.equal(env.game.locked, false);
  assert.notEqual(env.player.hidden, true);
  assert.equal(env.player.alpha, 1);
});

test('QuadraFutebol runtime: desconexao de membro durante partida causa abandono', () => {
  const env = setupEnv({ host: true, meuId: 'p1' });
  env.QF.enter(env.game);
  const cb = env.getCallbacks();

  cb.membros([{ id: 'p1', apelido: 'P1' }, { id: 'p2', apelido: 'P2' }]);
  env.player.x = env.QF.SPOT_POS.A1.x;
  env.player.y = env.QF.SPOT_POS.A1.y;
  cb.comando({ id: 'p1', seq: 1, comando: { tipo: 'spot', spot: 'A1', acao: 'entrar' } });
  cb.comando({ id: 'p2', seq: 1, comando: { tipo: 'spot', spot: 'B1', acao: 'entrar' } });
  for (let i = 0; i < 60; i++) env.QF.update(env.game, 0.1);
  assert.equal(env.QF.emPartida(), true);

  cb.membros([{ id: 'p1', apelido: 'P1' }]);
  assert.equal(env.QF.emPartida(), false);
  assert.equal(env.published.some((p) => p.tipo === 'partida' && p.eventos && p.eventos.some((e) => e.tipo === 'fim' && e.motivo === 'abandono')), true);
});
