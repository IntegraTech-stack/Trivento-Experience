'use strict';
/* Integração da tela ONLINE de futebol na Praça Jovem (assets/js/minigames/futebol-praca.js).
   A tela (DL.FutebolPartida) e a HUD (DL.FutebolPracaUI) entram como stubs (ou a HUD real):
   aqui testamos abrirOnline/fecharOnline, o fade, a saída pela fonte e que a praça não é
   travada/destravada pela tela (isso é do runtime online quadra-futebol.js). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const criarDom = require('./helpers/ui-dom.cjs');

const root = path.resolve(__dirname, '..');
const fonte = fs.readFileSync(path.join(root, 'assets/js/minigames/futebol-praca.js'), 'utf8');

function setup(opcoes = {}) {
  const dom = criarDom();
  const { document } = dom;
  let estado = { phase: 'jogando', score: { blue: 0, red: 0 } };
  let openArgs = null;
  let uiArgs = null;
  const eventos = new Map();
  const motorChamadas = { open: [], destroy: 0, move: [], action: [] };
  const uiChamadas = { montar: [], atualizar: [], fim: [], desmontar: 0 };

  const motor = {
    open(args) {
      if (opcoes.openFalha) throw new Error('falhou');
      openArgs = args;
      motorChamadas.open.push(args);
    },
    destroy() {
      motorChamadas.destroy++;
      // pior caso: a tela chama onExit() no meio do destroy()
      if (opcoes.exitOnDestroy && openArgs && typeof openArgs.onExit === 'function') openArgs.onExit();
    },
    getState() { return estado; },
    on(ev, fn) {
      if (!eventos.has(ev)) eventos.set(ev, []);
      eventos.get(ev).push(fn);
    },
    off(ev, fn) {
      const lista = eventos.get(ev);
      const i = lista ? lista.indexOf(fn) : -1;
      if (i >= 0) lista.splice(i, 1);
    },
    input: {
      move(x, y) { motorChamadas.move.push([x, y]); },
      action(nome, pressed) { motorChamadas.action.push([nome, pressed]); },
    },
  };
  const ui = {
    montar(args) { uiArgs = args; uiChamadas.montar.push(args); },
    atualizar(e) { uiChamadas.atualizar.push(e); },
    mostrarFim(resultado, ops) { uiChamadas.fim.push({ resultado, ops }); },
    desmontar() { uiChamadas.desmontar++; },
  };

  const DL = { T: 16, Perfil: { atual: () => ({ nome: 'Ana', id: 'p1' }) }, sfx: { blip() {} } };
  DL.FutebolPartida = motor;
  if (!opcoes.uiReal) DL.FutebolPracaUI = ui;
  const janela = { DL, addEventListener() {}, removeEventListener() {} };
  const context = vm.createContext({ window: janela, document, console: { warn() {} }, setTimeout: () => 0, clearTimeout: () => {} });
  if (opcoes.uiReal) {
    const uiFonte = fs.readFileSync(path.join(root, 'assets/js/minigames/futebol-praca-ui.js'), 'utf8');
    vm.runInContext(uiFonte, context, { filename: 'futebol-praca-ui.js' });
  }
  vm.runInContext(fonte, context, { filename: 'futebol-praca.js' });
  const H = DL.FutebolPraca;

  const game = { player: { x: 10, y: 20 }, locked: true, keys: new Set() };
  H.enter(game);
  const saidas = [];
  const fonteOnline = {
    estado: () => ({ partida: {}, prev: null, k: 1 }),
    enviar() {},
    sair() { saidas.push('sair'); H.fecharOnline(); }, // o runtime tira o jogador e fecha a tela
    nome: () => null,
    look: () => null,
  };
  const emitir = (ev, dado) => { for (const fn of [...(eventos.get(ev) || [])]) fn(dado); };
  const camada = (classe) => document.body.children.find((el) => el.classList.contains(classe)) || null;
  return {
    H, game, DL, document, motor, motorChamadas, uiChamadas, fonteOnline, saidas, emitir, camada,
    get openArgs() { return openArgs; },
    get uiArgs() { return uiArgs; },
    setEstado(e) { estado = e; },
  };
}

test('abrirOnline monta a tela com a fonte, liga a HUD e não mexe na trava da praça', () => {
  const s = setup();
  assert.equal(s.H.emPartida(), false);
  assert.equal(s.H.abrirOnline({ meuId: 'p1', fonte: s.fonteOnline }), true);
  assert.equal(s.H.emPartida(), true);
  assert.equal(s.openArgs.online, s.fonteOnline);
  assert.equal(s.openArgs.meuId, 'p1');
  assert.ok(s.openArgs.container, 'tela recebe o palco');
  assert.equal(s.camada('futebol-praca-root').hidden, false);
  assert.ok(s.document.body.classList.contains('futebol-ativo'));
  assert.equal(s.uiChamadas.montar.length, 1);

  // controles da HUD vão para a tela
  s.uiArgs.acoes.move(0.5, -1);
  s.uiArgs.acoes.action('pass', true);
  assert.deepEqual(s.motorChamadas.move, [[0.5, -1]]);
  assert.deepEqual(s.motorChamadas.action, [['pass', true]]);

  // fade de entrada clareia sozinho
  const fade = s.camada('futebol-praca-fade');
  assert.equal(fade.hidden, false);
  for (let i = 0; i < 20; i++) s.H.update(s.game, 0.05);
  assert.equal(fade.hidden, true);

  s.game.locked = false; // o runtime destrava antes de fechar
  s.H.fecharOnline();
  assert.equal(s.H.emPartida(), false);
  assert.equal(s.motorChamadas.destroy, 1);
  assert.equal(s.uiChamadas.desmontar, 1);
  assert.equal(s.camada('futebol-praca-root').hidden, true);
  assert.equal(s.document.body.classList.contains('futebol-ativo'), false);
  assert.equal(s.game.locked, false, 'a tela não restaura uma trava antiga');
});

test('sair pela tela (Esc/SAIR) e pelo resultado passa pela fonte do runtime', () => {
  const s = setup();
  s.H.abrirOnline({ meuId: 'p1', fonte: s.fonteOnline });
  s.openArgs.onExit();
  assert.deepEqual(s.saidas, ['sair']);
  assert.equal(s.H.emPartida(), false);

  s.H.abrirOnline({ meuId: 'p1', fonte: s.fonteOnline });
  s.uiArgs.onSair();
  assert.deepEqual(s.saidas, ['sair', 'sair']);

  // fim: resultado sem "jogar novamente" (a próxima partida sai da fila)
  s.H.abrirOnline({ meuId: 'p1', fonte: s.fonteOnline });
  s.emitir('end', { winner: 'blue', score: { blue: 2, red: 1 } });
  s.emitir('end', { winner: 'blue', score: { blue: 2, red: 1 } });
  assert.equal(s.uiChamadas.fim.length, 1);
  assert.equal(s.uiChamadas.fim[0].ops.onRestart, undefined);
  s.uiChamadas.fim[0].ops.onExit();
  assert.deepEqual(s.saidas, ['sair', 'sair', 'sair']);
});

test('reabrir ou fechar durante o destroy não duplica nada', () => {
  const s = setup({ exitOnDestroy: true });
  s.H.abrirOnline({ meuId: 'p1', fonte: s.fonteOnline });
  s.H.abrirOnline({ meuId: 'p1', fonte: s.fonteOnline });
  assert.equal(s.motorChamadas.open.length, 2);
  assert.equal(s.motorChamadas.destroy, 1);
  assert.equal(s.H.emPartida(), true);
  s.H.fecharOnline();
  s.H.fecharOnline();
  assert.equal(s.H.emPartida(), false);
  assert.equal(s.motorChamadas.destroy, 2);
});

test('recusa abrir fora da praça, sem fonte válida ou se a tela falhar', () => {
  const s = setup();
  assert.equal(s.H.abrirOnline({ meuId: 'p1', fonte: {} }), false);
  s.H.leave(s.game);
  assert.equal(s.H.abrirOnline({ meuId: 'p1', fonte: s.fonteOnline }), false);

  const f = setup({ openFalha: true });
  assert.equal(f.H.abrirOnline({ meuId: 'p1', fonte: f.fonteOnline }), false);
  assert.equal(f.H.emPartida(), false);
  assert.equal(f.document.body.classList.contains('futebol-ativo'), false);
});

test('leave durante a partida fecha a tela e remove as camadas', () => {
  const s = setup();
  s.H.abrirOnline({ meuId: 'p1', fonte: s.fonteOnline });
  s.H.leave(s.game);
  assert.equal(s.H.emPartida(), false);
  assert.equal(s.motorChamadas.destroy, 1);
  assert.equal(s.camada('futebol-praca-root'), null);
  assert.equal(s.camada('futebol-praca-fade'), null);
  assert.equal(s.document.body.classList.contains('futebol-ativo'), false);
});

test('HUD real: monta no palco com botão SAIR e desmonta junto com a tela', () => {
  const s = setup({ uiReal: true });
  s.H.abrirOnline({ meuId: 'p1', fonte: s.fonteOnline });
  const palco = s.openArgs.container;
  assert.ok(palco.querySelector('[data-fp-ui]'), 'HUD dentro do palco');
  const sair = palco.querySelector('[data-fp-leave]');
  assert.ok(sair, 'botão SAIR');
  sair.dispatch('click', {});
  assert.deepEqual(s.saidas, ['sair']);
  assert.equal(palco.querySelector('[data-fp-ui]'), null);
  assert.equal(s.document.body.classList.contains('fp-partida-ativa'), false);
});
