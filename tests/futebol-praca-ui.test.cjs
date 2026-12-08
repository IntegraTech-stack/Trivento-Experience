'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const criarDom = require('./helpers/ui-dom.cjs');

const uiCode = fs.readFileSync(
  path.join(__dirname, '..', 'assets', 'js', 'minigames', 'futebol-praca-ui.js'),
  'utf8'
);
const cssCode = fs.readFileSync(
  path.join(__dirname, '..', 'assets', 'css', 'futebol-praca.css'),
  'utf8'
);

function setup() {
  const dom = criarDom();
  const winListeners = new Map();
  const windowObj = {
    DL: {},
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = winListeners.get(type);
      if (list) {
        const i = list.indexOf(fn);
        if (i >= 0) list.splice(i, 1);
      }
    },
    dispatch(type, data = {}) {
      const event = {
        type,
        target: windowObj,
        preventDefault() { this.defaultPrevented = true; },
        stopImmediatePropagation() { this.propagated = true; },
        ...data,
      };
      for (const fn of [...(winListeners.get(type) || [])]) fn(event);
      return event;
    },
    listenerCount: (type) => (winListeners.get(type) || []).length,
  };
  const sandbox = {
    window: windowObj,
    document: dom.document,
    console,
    setTimeout,
    clearTimeout,
    Math,
    Map,
    Set,
    WeakMap,
    Object,
    Array,
    Number,
    String,
    Boolean,
    Date,
  };
  vm.runInNewContext(uiCode, sandbox, { filename: 'futebol-praca-ui.js' });
  const ui = windowObj.DL.FutebolPracaUI;
  const container = dom.document.createElement('div');
  container.removeChild = (node) => {
    const i = container.children.indexOf(node);
    if (i >= 0) container.children.splice(i, 1);
    node.parentNode = null;
    return node;
  };
  dom.document.body.appendChild(container);
  return { dom, window: windowObj, ui, container };
}

const fullState = (over = {}) => ({
  running: true,
  paused: false,
  score: { blue: 2, red: 1 },
  timeLeft: 73.4,
  duration: 120,
  possession: 'blue',
  stamina: 0.42,
  cooldowns: { pass: 0.5, sprint: 0.2, tackle: 0, skill1: 0, skill2: 1 },
  ...over,
});

test('HUD: monta, reflete o estado do motor e desmonta sem sobras', () => {
  const { dom, ui, container } = setup();
  let state = fullState();
  const moves = [];
  const calls = [];
  assert.equal(ui.montar({
    container,
    getEstado: () => state,
    acoes: { move: (x, y) => moves.push([x, y]), action: (n, p) => calls.push([n, p]) },
  }), true);
  assert.equal(ui.montado(), true);
  assert.equal(container.children.length, 1);
  assert.equal(dom.document.body.classList.contains('fp-partida-ativa'), true);

  const q = (sel) => container.querySelector(sel);
  assert.equal(q('[data-fp-score-blue]').textContent, '2');
  assert.equal(q('[data-fp-score-red]').textContent, '1');
  assert.equal(q('[data-fp-clock]').textContent, '1:14');
  assert.equal(q('[data-fp-phase]').textContent, '1º tempo');
  assert.equal(q('[data-fp-team="blue"]').classList.contains('is-posse'), true);
  assert.equal(q('[data-fp-team="red"]').classList.contains('is-posse'), false);
  assert.equal(q('[data-fp-stamina]').style.width, '42%');
  assert.equal(q('[data-fp-stamina-pct]').textContent, '42%');
  assert.equal(q('[data-fp-cd="pass"]').style.transform, 'scaleY(0.5)');
  assert.equal(q('[data-fp-action="pass"]').classList.contains('is-cooling'), true);
  assert.equal(q('[data-fp-action="tackle"]').classList.contains('is-cooling'), false);
  assert.equal(q('[data-fp-announce]').hidden, false, 'apito inicial aparece');

  state = fullState({
    score: { blue: 3, red: 1 },
    timeLeft: 10.2,
    possession: 'red',
    stamina: 0.2,
    cooldowns: { pass: 0, sprint: 0, tackle: 0.8, skill1: 0, skill2: 0.4 },
  });
  assert.equal(ui.atualizar(state), true);
  assert.equal(q('[data-fp-score-blue]').textContent, '3');
  assert.equal(q('[data-fp-clock]').textContent, '0:11');
  assert.equal(q('[data-fp-clock]').classList.contains('is-low'), true);
  assert.equal(q('[data-fp-team="red"]').classList.contains('is-posse'), true);
  assert.equal(q('[data-fp-team="blue"]').classList.contains('is-posse'), false);
  assert.equal(q('[data-fp-pulse]').classList.contains('is-low'), true);
  assert.equal(q('[data-fp-action="tackle"]').classList.contains('is-cooling'), true);
  assert.equal(q('[data-fp-announce]').hidden, false, 'gol do azul aparece');
  assert.equal(q('[data-fp-announce-big]').textContent, 'GOL!');
  assert.match(q('[data-fp-announce-small]').textContent, /Azul 3/);

  // Passe: pointerdown/up chama o motor exatamente uma vez em cada ponta.
  const pass = q('[data-fp-action="pass"]');
  pass.dispatch('pointerdown', { pointerId: 7, pointerType: 'touch', button: 0 });
  assert.deepEqual(calls, [['pass', true]]);
  assert.equal(pass.classList.contains('is-pressed'), true);
  pass.dispatch('pointerup', { pointerId: 7, pointerType: 'touch' });
  assert.deepEqual(calls, [['pass', true], ['pass', false]]);
  assert.equal(pass.classList.contains('is-pressed'), false);

  // Corrida é sustentada: pressiona e solta no lugar certo.
  const sprint = q('[data-fp-action="sprint"]');
  sprint.dispatch('pointerdown', { pointerId: 8, pointerType: 'touch', button: 0 });
  assert.deepEqual(calls[calls.length - 1], ['sprint', true]);
  sprint.dispatch('pointerup', { pointerId: 8, pointerType: 'touch' });
  assert.deepEqual(calls[calls.length - 1], ['sprint', false]);

  // Joystick virtual devolve vetor normalizado e zera ao soltar.
  const stick = q('[data-fp-stick]');
  stick.getBoundingClientRect = () => ({ left: 0, top: 0, width: 120, height: 120 });
  stick.dispatch('pointerdown', { pointerId: 9, pointerType: 'touch', button: 0, clientX: 100, clientY: 60 });
  assert.equal(stick.classList.contains('is-active'), true);
  const last = moves[moves.length - 1];
  assert.ok(last[0] > 0.95 && Math.abs(last[1]) < 0.01, 'joystick para a direita: ' + JSON.stringify(last));
  stick.dispatch('pointerup', { pointerId: 9, pointerType: 'touch' });
  assert.deepEqual(moves[moves.length - 1], [0, 0]);
  assert.equal(stick.classList.contains('is-active'), false);

  assert.equal(ui.desmontar(), true);
  assert.equal(ui.montado(), false);
  assert.equal(dom.document.body.classList.contains('fp-partida-ativa'), false);
  assert.equal(container.children.length, 0);
  assert.equal(ui.desmontar(), true, 'desmontar é idempotente');
});

test('HUD: teclado acende os botões e o blur solta as ações', () => {
  const { ui, container, window } = setup();
  const calls = [];
  ui.montar({
    container,
    getEstado: () => fullState(),
    acoes: { move() {}, action: (n, p) => calls.push([n, p]) },
  });
  window.dispatch('keydown', { code: 'KeyJ', repeat: false });
  assert.equal(container.querySelector('[data-fp-action="pass"]').classList.contains('is-key'), true);
  window.dispatch('keyup', { code: 'KeyJ' });
  assert.equal(container.querySelector('[data-fp-action="pass"]').classList.contains('is-key'), false);

  const tackle = container.querySelector('[data-fp-action="tackle"]');
  tackle.dispatch('pointerdown', { pointerId: 3, pointerType: 'touch', button: 0 });
  assert.equal(tackle.classList.contains('is-pressed'), true);
  window.dispatch('blur', {});
  assert.equal(tackle.classList.contains('is-pressed'), false);
  assert.deepEqual(calls[calls.length - 1], ['tackle', false]);
  ui.desmontar();
});

test('HUD: fim de partida mostra vencedor/placar e dispara reiniciar/sair', () => {
  const { ui, container } = setup();
  let restarts = 0;
  let exits = 0;
  ui.montar({
    container,
    getEstado: () => fullState({ running: false, timeLeft: 0, score: { blue: 4, red: 2 } }),
    acoes: { move() {}, action() {} },
  });
  assert.equal(ui.mostrarFim(
    { winner: 'blue', score: { blue: 4, red: 2 } },
    { onRestart: () => { restarts += 1; }, onExit: () => { exits += 1; } }
  ), true);
  const result = container.querySelector('[data-fp-result]');
  assert.equal(result.hidden, false);
  assert.equal(container.querySelector('[data-fp-result-title]').textContent, 'Vitória do Azul');
  assert.equal(container.querySelector('[data-fp-result-blue]').textContent, '4');
  assert.equal(container.querySelector('[data-fp-result-red]').textContent, '2');
  assert.equal(container.querySelector('[data-fp-result-box]').classList.contains('is-blue'), true);
  assert.equal(container.querySelector('.fp-actions').closest('.fp-ui').classList.contains('is-ended'), true);

  container.querySelector('[data-fp-restart]').dispatch('click', {});
  assert.equal(restarts, 1);
  assert.equal(result.hidden, true, 'jogar novamente fecha o resultado');

  ui.mostrarFim({ winner: 'draw', score: { blue: 1, red: 1 } }, {
    onRestart: () => { restarts += 1; },
    onExit: () => { exits += 1; },
  });
  assert.equal(container.querySelector('[data-fp-result-title]').textContent, 'Empate');
  assert.equal(container.querySelector('[data-fp-result-box]').classList.contains('is-draw'), true);
  container.querySelector('[data-fp-exit]').dispatch('click', {});
  assert.equal(exits, 1);
  ui.desmontar();
});

test('HUD: CSS cobre toque, cooldown e esconde os controles da praça', () => {
  assert.match(cssCode, /\.fp-stick\s*\{/);
  assert.match(cssCode, /@media \(pointer: coarse\), \(any-pointer: coarse\), \(max-width: 760px\)/);
  assert.match(cssCode, /body\.fp-partida-ativa \.touch-controls/);
  assert.match(cssCode, /\.fp-act\.is-cooling/);
  assert.match(cssCode, /prefers-reduced-motion/);
});
