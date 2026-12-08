'use strict';
/* Partida da Praça Jovem: contrato do motor (DL.FutebolPartida) e integração real
   motor + HUD (DL.FutebolPracaUI), sem navegador. Os dois módulos rodam no mesmo
   DOM mínimo dos outros testes; o requestAnimationFrame é controlado pelo teste. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const criarDom = require('./helpers/ui-dom.cjs');

const root = path.resolve(__dirname, '..');
const fonte = (arquivo) => fs.readFileSync(path.join(root, 'assets/js/minigames', arquivo), 'utf8');
const engine = require(path.join(root, 'assets/js/minigames/futebol-partida.js'));

function sessaoJogando(seed) {
  const S = engine._logica.criar({ duration: 60, seed: seed || 7 });
  const neutro = { mx: 0, my: 0 };
  for (let i = 0; i < 400 && S.e.fase !== 'jogando'; i++) engine._logica.passo(S, 1 / 60, neutro);
  assert.equal(S.e.fase, 'jogando');
  assert.equal(S.e.bola.dono, 'blue-1', 'o jogador local começa com a bola');
  return S;
}

test('motor: estado público segue o contrato combinado', () => {
  const S = sessaoJogando();
  const estado = engine._logica.getEstado(S);
  assert.equal(typeof estado.running, 'boolean');
  assert.equal(typeof estado.paused, 'boolean');
  assert.deepEqual(Object.keys(estado.score).sort(), ['blue', 'red']);
  assert.equal(typeof estado.timeLeft, 'number');
  assert.equal(estado.duration, 60);
  assert.ok(estado.possession === null || estado.possession === 'blue' || estado.possession === 'red');
  assert.equal(typeof estado.stamina, 'number');
  for (const acao of ['pass', 'sprint', 'tackle', 'skill1', 'skill2']) {
    assert.equal(typeof estado.cooldowns[acao], 'number', 'cooldown de ' + acao);
    assert.ok(estado.cooldowns[acao] >= 0 && estado.cooldowns[acao] <= 1);
  }
});

test('motor: passe, chute segurado, desarme e habilidades acionam as regras', () => {
  // Passe: a bola sai do pé e entra em cooldown.
  const passe = sessaoJogando(11);
  engine._logica.passo(passe, 1 / 60, { passe: true });
  assert.ok(passe.acoesCd.pass > 0, 'passe entrou em cooldown');
  assert.notEqual(passe.e.bola.modo, 'dominada');

  // Chute: segurar o botão enche o medidor do jogador local.
  const chute = sessaoJogando(12);
  const humano = chute.e.jogadores['blue-1'];
  for (let i = 0; i < 20; i++) engine._logica.passo(chute, 1 / 60, { chuteHeld: true });
  assert.ok(humano.medidor > 0, 'medidor do chute subiu');
  assert.ok(engine._logica.getEstado(chute).shotPower > 0, 'estado expõe a força do chute');

  // Desarme: sem a bola, o bote entra em cooldown mesmo longe do adversário.
  const desarme = sessaoJogando(13);
  const batedor = desarme.e.jogadores['blue-1'];
  desarme.e.bola.dono = 'red-1';
  desarme.e.bola.modo = 'dominada';
  desarme.e.bola.x = desarme.e.jogadores['red-1'].x;
  desarme.e.bola.y = desarme.e.jogadores['red-1'].y;
  engine._logica.passo(desarme, 1 / 60, { desarme: true });
  assert.ok(batedor.cdBote > 0, 'bote entrou em cooldown');
  assert.ok(engine._logica.getEstado(desarme).cooldowns.tackle > 0);

  // Habilidades: cada uma tem seu próprio cooldown (sessões separadas porque o
  // corte seco bloqueia o elástico enquanto o drible anterior não termina).
  const skill1 = sessaoJogando(14);
  engine._logica.passo(skill1, 1 / 60, { skill1: true });
  assert.ok(skill1.acoesCd.skill1 > 0, 'especial 1 em cooldown');
  assert.ok(engine._logica.getEstado(skill1).cooldowns.skill1 > 0);

  const skill2 = sessaoJogando(15);
  engine._logica.passo(skill2, 1 / 60, { skill2: true });
  assert.ok(skill2.acoesCd.skill2 > 0, 'especial 2 em cooldown');
  assert.ok(engine._logica.getEstado(skill2).cooldowns.skill2 > 0);
});

function setupRuntime() {
  const dom = criarDom();
  const filaRaf = [];
  const ouvintes = new Map();
  const win = {
    DL: {},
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
    Math, Map, Set, WeakMap, Object, Array, Number, String, Boolean, Date,
    performance: { now: () => 0 },
  };
  for (const arquivo of ['streetball-logica.js', 'quadra-futebol-logica.js', 'futebol-partida.js', 'futebol-praca-ui.js']) {
    vm.runInNewContext(fonte(arquivo), sandbox, { filename: arquivo });
  }
  const partida = win.DL.FutebolPartida;
  const ui = win.DL.FutebolPracaUI;
  const stage = dom.document.createElement('div');
  stage.clientWidth = 1024;
  stage.clientHeight = 768;
  dom.document.body.appendChild(stage);

  let tempo = 0;
  const frame = () => {
    if (!filaRaf.length) return false;
    const fn = filaRaf.shift();
    tempo += 16.7;
    fn(tempo);
    return true;
  };
  const avancar = (n) => { for (let i = 0; i < n; i++) if (!frame()) break; };
  const avancarAte = (cond, limite) => {
    let i = 0;
    while (!cond() && i++ < (limite || 2000) && frame());
    return cond();
  };
  return { dom, win, partida, ui, stage, filaRaf, frame, avancar, avancarAte };
}

test('runtime: HUD real reflete a partida e os controles disparam o motor', () => {
  const s = setupRuntime();
  const { partida, ui, stage } = s;
  let fim = null;
  const encerramentos = [];
  partida.on('state', (estado) => ui.atualizar(estado));
  partida.on('end', (resultado) => {
    fim = resultado;
    ui.mostrarFim(resultado, {
      onRestart: () => partida.restart(),
      onExit: () => encerramentos.push('sair'),
    });
  });
  partida.open({ container: stage, duration: 10, seed: 7 });
  assert.equal(ui.montar({
    container: stage,
    getEstado: () => partida.getState(),
    acoes: {
      move: (x, y) => partida.input.move(x, y),
      action: (nome, pressed) => partida.input.action(nome, pressed),
    },
  }), true);
  assert.equal(partida.getState().running, true);
  assert.ok(s.dom.document.body.classList.contains('fp-partida-ativa'));
  assert.equal(stage.querySelector('[data-fp-clock]').textContent, '0:10');

  assert.equal(s.avancarAte(() => partida.getState().phase === 'jogando', 1000), true);
  assert.equal(partida.getState().possession, 'blue');
  const clockAntes = stage.querySelector('[data-fp-clock]').textContent;
  s.avancar(70);
  assert.notEqual(stage.querySelector('[data-fp-clock]').textContent, clockAntes, 'cronômetro da HUD anda');

  // Passe pelo botão da HUD -> input.action do motor -> regra do passe.
  const passe = stage.querySelector('[data-fp-action="pass"]');
  passe.dispatch('pointerdown', { pointerId: 1, pointerType: 'touch', button: 0 });
  passe.dispatch('pointerup', { pointerId: 1, pointerType: 'touch' });
  s.avancar(2);
  assert.ok(partida.getState().cooldowns.pass > 0, 'passe saiu da HUD para o motor');

  // Reinicia pela API e valida o chute segurado, que depende do estado contínuo.
  partida.restart();
  assert.equal(partida.getState().phase, 'preparando');
  assert.equal(partida.getState().timeLeft, 10);
  assert.equal(s.avancarAte(() => partida.getState().phase === 'jogando', 1000), true);
  assert.equal(partida.getState().possession, 'blue');
  const chute = stage.querySelector('[data-fp-action="shoot"]');
  chute.dispatch('pointerdown', { pointerId: 2, pointerType: 'touch', button: 0 });
  s.avancar(20);
  assert.ok(partida.getState().shotPower > 0, 'chute segurado encheu o medidor');
  chute.dispatch('pointerup', { pointerId: 2, pointerType: 'touch' });

  // Deixa o relógio terminar e confere a tela de fim + reinício/volta.
  assert.equal(s.avancarAte(() => !!fim, 2400), true, 'partida terminou');
  assert.ok(fim && typeof fim.score === 'object');
  assert.equal(stage.querySelector('[data-fp-result]').hidden, false);
  assert.match(stage.querySelector('[data-fp-result-title]').textContent, /Vitória|Empate/);
  const placar = partida.getState().score;
  assert.equal(stage.querySelector('[data-fp-result-blue]').textContent, String(placar.blue));
  assert.equal(stage.querySelector('[data-fp-result-red]').textContent, String(placar.red));

  stage.querySelector('[data-fp-restart]').dispatch('click', {});
  assert.equal(stage.querySelector('[data-fp-result]').hidden, true);
  assert.equal(partida.getState().phase, 'preparando');
  assert.equal(partida.getState().timeLeft, 10);

  ui.mostrarFim({ winner: 'draw', score: { blue: 1, red: 1 } }, {
    onRestart: () => {},
    onExit: () => encerramentos.push('sair'),
  });
  stage.querySelector('[data-fp-exit]').dispatch('click', {});
  assert.deepEqual(encerramentos, ['sair']);

  partida.destroy();
  ui.desmontar();
  assert.equal(stage.children.length, 0, 'canvas e HUD saem do palco');
  assert.equal(s.dom.document.body.classList.contains('fp-partida-ativa'), false);
  assert.equal(partida.getState().running, false);
});

test('wiring: index carrega o motor antes da integração e o service worker guarda os arquivos', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const motor = html.indexOf('futebol-partida.js');
  const hud = html.indexOf('futebol-praca-ui.js');
  const integracao = html.indexOf('futebol-praca.js');
  assert.ok(motor > 0, 'index.html carrega o motor');
  assert.ok(hud > 0 && integracao > 0);
  assert.ok(motor < hud && hud < integracao, 'ordem: motor, HUD, integração');
  assert.match(sw, /\/assets\/js\/minigames\/futebol-partida\.js\?v=fp-1/);
  assert.match(sw, /futebol-praca-ui\.js\?v=fp-ui-1/);
});
