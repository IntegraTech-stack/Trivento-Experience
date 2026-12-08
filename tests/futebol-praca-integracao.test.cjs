'use strict';
/* Integração da partida de futebol da Praça Jovem (assets/js/minigames/futebol-praca.js).
   O motor (DL.FutebolPartida) e a HUD (DL.FutebolPracaUI) entram como stubs: aqui testamos
   o gatilho por tempo parado, o fade, o ciclo de vida e a restauração da praça. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const criarDom = require('./helpers/ui-dom.cjs');

const root = path.resolve(__dirname, '..');
const fonte = fs.readFileSync(path.join(root, 'assets/js/minigames/futebol-praca.js'), 'utf8');

function desenho() {
  const calls = [];
  const noop = () => {};
  return new Proxy({
    calls,
    measureText: (s) => ({ width: String(s).length * 6 }),
    fillText: (texto) => calls.push(['fillText', texto]),
  }, {
    get(alvo, chave) {
      if (chave in alvo) return alvo[chave];
      return noop;
    },
  });
}

function setup(opcoes = {}) {
  const dom = criarDom();
  const { document } = dom;
  const toasts = [];
  let estado = { tempo: 0, golsA: 0, golsB: 0 };
  let openArgs = null;
  let uiArgs = null;
  const eventos = new Map();
  const motorChamadas = { open: [], restart: 0, destroy: 0, close: 0, move: [], action: [] };
  const uiChamadas = { montar: [], atualizar: [], fim: [], desmontar: 0 };

  const motor = {
    open(args) {
      openArgs = args;
      motorChamadas.open.push(args);
      estado = { ...estado, aberto: true };
    },
    close() { motorChamadas.close++; },
    restart() {
      motorChamadas.restart++;
      estado = { tempo: 0, golsA: 0, golsB: 0, aberto: true };
    },
    destroy() {
      motorChamadas.destroy++;
      // Pior caso: o motor chama onExit() no meio do destroy(). A integração não pode
      // iniciar uma segunda saída nem deixar a praça travada.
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

  const DL = {
    T: 16,
    isoKit: { isoT() {} },
    Perfil: { atual: () => ({ nome: 'Ana', id: 'p1' }) },
    sfx: { blip() {} },
  };
  if (!opcoes.semMotor) DL.FutebolPartida = motor;
  if (!opcoes.semUI && !opcoes.uiReal) DL.FutebolPracaUI = ui;

  const winListeners = new Map();
  const janela = {
    DL,
    addEventListener(tipo, fn) {
      if (!winListeners.has(tipo)) winListeners.set(tipo, []);
      winListeners.get(tipo).push(fn);
    },
    removeEventListener(tipo, fn) {
      const lista = winListeners.get(tipo);
      const i = lista ? lista.indexOf(fn) : -1;
      if (i >= 0) lista.splice(i, 1);
    },
    dispatch(tipo, dado = {}) {
      for (const fn of [...(winListeners.get(tipo) || [])]) fn({ type: tipo, ...dado });
    },
  };
  const context = vm.createContext({
    window: janela, document, console,
    // A HUD agenda foco/anúncio com timers; no teste eles não precisam rodar.
    setTimeout: () => 0, clearTimeout: () => {},
  });
  if (opcoes.uiReal) {
    const uiFonte = fs.readFileSync(path.join(root, 'assets/js/minigames/futebol-praca-ui.js'), 'utf8');
    vm.runInContext(uiFonte, context, { filename: 'futebol-praca-ui.js' });
  }
  vm.runInContext(fonte, context, { filename: 'futebol-praca.js' });
  const H = DL.FutebolPraca;

  const game = {
    player: {
      x: H.ZONA.x + 2, y: H.ZONA.y - 1, dir: 'left', z: 0, pose: null, sitting: null,
      vx: 0, vy: 0, moving: false, hidden: false,
    },
    scene: { cam: { x: 111, y: 222 } },
    keys: new Set(),
    locked: false,
    look: { x: 4, y: -3 },
    near: { id: 'qualquer' },
    fade: null,
    toast(texto, tom) { toasts.push({ texto, tom }); },
  };
  H.enter(game);

  const update = (dt) => H.update(game, dt);
  const avancar = (segundos, dt = 0.05) => {
    const passos = Math.ceil(segundos / dt - 1e-9);
    for (let i = 0; i < passos; i++) update(dt);
  };
  const emitir = (ev, dado) => {
    for (const fn of [...(eventos.get(ev) || [])]) fn(dado);
  };
  const camada = (classe) => document.body.children.find((el) => el.classList.contains(classe)) || null;
  // 0,4 s de carência + 1,5 s parado + fade de entrada inteiro (o gatilho pode cair
  // em qualquer ponto da segunda janela, por isso a folga).
  const iniciar = () => {
    avancar(0.5);
    avancar(2.0);
    avancar(1.2);
  };

  return {
    H, game, DL, document, toasts, motor, motorChamadas, ui, uiChamadas,
    emitir, update, avancar, iniciar, camada,
    get openArgs() { return openArgs; },
    get uiArgs() { return uiArgs; },
    get estado() { return estado; },
    setEstado(e) { estado = e; },
  };
}

test('zona exige ~1,5 s parado e reinicia ao andar', () => {
  const s = setup();
  s.avancar(0.5);           // carência de entrada
  s.avancar(1.2);
  assert.equal(s.motorChamadas.open.length, 0, '1,2 s parado ainda não abre a partida');

  s.avancar(0.45);          // passa de 1,5 s
  assert.equal(s.motorChamadas.open.length, 0, 'o motor só abre no meio do fade');
  s.avancar(0.4);
  assert.equal(s.motorChamadas.open.length, 1, 'parado o bastante, a partida abre');

  const t = setup();
  t.avancar(0.5);
  t.avancar(1.0);
  t.game.keys.add('right');
  t.avancar(1.2);
  t.game.keys.delete('right');
  t.avancar(1.0);
  assert.equal(t.motorChamadas.open.length, 0, 'andar dentro da zona zera o tempo parado');
  t.avancar(0.8);
  t.avancar(0.4);
  assert.equal(t.motorChamadas.open.length, 1, 'ao parar de novo, a contagem recomeça');

  const v = setup();
  v.avancar(0.5);
  v.game.player.vx = 12;
  v.avancar(2.0);
  assert.equal(v.motorChamadas.open.length, 0, 'velocidade residual também impede o gatilho');
  v.game.player.vx = 0;
  v.avancar(1.6);
  v.avancar(0.4);
  assert.equal(v.motorChamadas.open.length, 1);
});

test('celular/chat abertos não disparam a partida', () => {
  const s = setup();
  s.document.body.classList.add('phone-open');
  s.avancar(3.0);
  assert.equal(s.motorChamadas.open.length, 0);
  assert.equal(s.game.locked, false, 'nada é travado enquanto o celular está aberto');
  s.document.body.classList.remove('phone-open');
  s.avancar(1.6);
  s.avancar(0.4);
  assert.equal(s.motorChamadas.open.length, 1);
});

test('abre com o contrato completo, liga HUD/controles e restaura a praça', () => {
  const s = setup();
  const jogador = { ...s.game.player };
  const camera = { ...s.game.scene.cam };
  s.iniciar();

  assert.equal(s.motorChamadas.open.length, 1);
  const args = s.openArgs;
  assert.ok(args.container.classList.contains('futebol-praca-stage'), 'motor recebe o container do palco');
  assert.equal(args.duration, 120);
  assert.deepEqual(JSON.parse(JSON.stringify(args.playerProfile)), { nome: 'Ana', id: 'p1' });
  assert.equal(typeof args.onExit, 'function');
  assert.equal(s.game.locked, true, 'controles da praça bloqueados durante a partida');
  assert.ok(s.document.body.classList.contains('futebol-ativo'));
  const root = s.camada('futebol-praca-root');
  assert.ok(root && root.hidden === false, 'overlay visível');
  const fade = s.camada('futebol-praca-fade');
  assert.ok(fade && fade.hidden === true, 'fade some ao fim da entrada');

  assert.equal(s.uiChamadas.montar.length, 1);
  assert.equal(s.uiArgs.container, args.container, 'motor e HUD compartilham o palco');
  assert.equal(typeof s.uiArgs.getEstado, 'function');
  s.uiArgs.acoes.move(1, -1);
  s.uiArgs.acoes.action('chute', true);
  assert.deepEqual(s.motorChamadas.move, [[1, -1]]);
  assert.deepEqual(s.motorChamadas.action, [['chute', true]]);
  assert.equal(s.uiArgs.getEstado().aberto, true);

  const novoEstado = { tempo: 12, golsA: 1, golsB: 0 };
  s.setEstado(novoEstado);
  s.emitir('state', novoEstado);
  assert.equal(s.uiChamadas.atualizar.at(-1), novoEstado, 'evento state atualiza a HUD');

  const resultado = { golsA: 2, golsB: 1, vencedor: 'A' };
  s.emitir('end', resultado);
  assert.equal(s.uiChamadas.fim.length, 1);
  assert.equal(s.uiChamadas.fim[0].resultado, resultado);
  assert.equal(typeof s.uiChamadas.fim[0].ops.onRestart, 'function');
  assert.equal(typeof s.uiChamadas.fim[0].ops.onExit, 'function');

  s.uiChamadas.fim[0].ops.onRestart();
  assert.equal(s.motorChamadas.restart, 1, 'Jogar novamente chama restart() do motor');
  assert.ok(s.uiChamadas.atualizar.length >= 2, 'HUD volta ao estado inicial depois do restart');

  // Simula qualquer efeito colateral do motor sobre a praça: tudo precisa voltar.
  s.game.player.x = 900;
  s.game.player.y = 900;
  s.game.player.dir = 'up';
  s.game.player.z = 40;
  s.game.player.pose = 'danceA';
  s.game.scene.cam.x = 900;
  s.game.scene.cam.y = 900;

  s.uiChamadas.fim[0].ops.onExit();
  assert.equal(s.H.emPartida(), true, 'ainda em fade de saída');
  s.avancar(0.35);
  assert.equal(s.motorChamadas.destroy, 1, 'motor destruído no meio do fade');
  assert.equal(s.uiChamadas.desmontar, 1, 'HUD desmontada');
  assert.equal(s.game.player.x, jogador.x);
  assert.equal(s.game.player.y, jogador.y);
  assert.equal(s.game.player.dir, jogador.dir);
  assert.equal(s.game.player.z, jogador.z);
  assert.equal(s.game.player.pose, jogador.pose);
  assert.deepEqual(s.game.scene.cam, camera, 'câmera restaurada');
  assert.equal(s.game.locked, true, 'controles seguem travados enquanto a tela escurece');
  assert.equal(s.camada('futebol-praca-root').hidden, true);
  assert.ok(!s.document.body.classList.contains('futebol-ativo'));

  s.avancar(0.7);
  assert.equal(s.H.emPartida(), false);
  assert.equal(s.game.locked, false, 'controles voltam ao terminar o fade');
  assert.equal(s.game.player.vx, 0);
  assert.equal(s.game.player.vy, 0);
});

test('depois de sair é preciso deixar a zona antes de entrar de novo', () => {
  const s = setup();
  s.iniciar();
  s.emitir('end', { golsA: 1, golsB: 0 });
  s.uiChamadas.fim[0].ops.onExit();
  s.avancar(1.1);
  assert.equal(s.H.emPartida(), false);
  assert.equal(s.motorChamadas.open.length, 1);

  s.avancar(2.0);
  assert.equal(s.motorChamadas.open.length, 1, 'parado no quadradinho não reabre sozinho');

  s.game.player.x = s.H.ZONA.x + s.H.ZONA.raio + 8;
  s.update(0.05);
  s.game.player.x = s.H.ZONA.x;
  s.avancar(1.6);
  s.avancar(0.4);
  assert.equal(s.motorChamadas.open.length, 2, 'sair e voltar libera uma nova partida');
});

test('Escape sai da partida e restaura os controles', () => {
  const s = setup();
  s.iniciar();
  const ev = { type: 'keydown', code: 'Escape', preventDefault() { ev.previsto = true; } };
  assert.equal(s.H.key(ev), true);
  assert.equal(ev.previsto, true);
  s.avancar(0.35);
  assert.equal(s.motorChamadas.destroy, 1);
  s.avancar(0.7);
  assert.equal(s.H.emPartida(), false);
  assert.equal(s.game.locked, false);
  assert.equal(s.H.key({ type: 'keydown', code: 'Escape' }), false, 'fora da partida Escape não é consumido');
});

test('sem motor a praça avisa e continua livre', () => {
  const s = setup({ semMotor: true });
  s.avancar(0.5);
  s.avancar(2.0);
  assert.equal(s.motorChamadas.open.length, 0);
  assert.equal(s.game.locked, false);
  assert.equal(s.H.emPartida(), false);
  assert.ok(s.toasts.some((t) => /carregando/.test(t.texto)));
});

test('leave durante a partida destrava a praça e remove as camadas', () => {
  const s = setup({ exitOnDestroy: true });
  s.iniciar();
  const root = s.camada('futebol-praca-root');
  const fade = s.camada('futebol-praca-fade');
  assert.ok(root && fade);

  s.H.leave(s.game);
  assert.equal(s.motorChamadas.destroy, 1);
  assert.equal(s.uiChamadas.desmontar, 1);
  assert.equal(s.H.emPartida(), false);
  assert.equal(s.H.emTransicao(), false, 'onExit disparado pelo destroy não deixa transição fantasma');
  assert.equal(s.game.locked, false, 'sair do mapa não deixa o jogo travado no mapa seguinte');
  assert.ok(!s.document.body.classList.contains('futebol-ativo'));
  assert.equal(s.document.body.children.includes(root), false);
  assert.equal(s.document.body.children.includes(fade), false);

  // Sem mapa ativo o update não pode explodir nem reabrir nada.
  s.update(0.1);
  assert.equal(s.motorChamadas.open.length, 1);
});

test('a HUD real monta dentro do palco e desmonta junto com a partida', () => {
  const s = setup({ uiReal: true });
  s.iniciar();
  const hud = s.DL.FutebolPracaUI;
  assert.equal(hud.montado(), true);
  const fp = s.openArgs.container.querySelector('.fp-ui');
  assert.ok(fp, 'HUD fica dentro do container entregue ao motor');
  assert.ok(s.document.body.classList.contains('fp-partida-ativa'));
  assert.ok(s.document.body.classList.contains('futebol-ativo'));

  s.emitir('state', { running: true, score: { blue: 1, red: 0 }, timeLeft: 100, duration: 120, stamina: 1, cooldowns: {} });
  assert.equal(s.openArgs.container.querySelector('[data-fp-score-blue]').textContent, '1');

  s.emitir('end', { winner: 'blue', score: { blue: 2, red: 1 } });
  assert.equal(s.openArgs.container.querySelector('[data-fp-result]').hidden, false);
  s.openArgs.container.querySelector('[data-fp-exit]').dispatch('click', {});
  s.avancar(0.35);
  assert.equal(hud.montado(), false);
  assert.ok(!s.document.body.classList.contains('fp-partida-ativa'));
  assert.equal(s.openArgs.container.querySelector('.fp-ui'), null);
  assert.equal(s.motorChamadas.destroy, 1);
});

test('overlay desenha o quadradinho e o texto só fora da partida', () => {
  const s = setup();
  const ctx = desenho();
  s.H.overlay(ctx, { t: 1 });
  assert.equal(ctx.calls.some((c) => c[0] === 'fillText'), false, 'sem jogador dentro, sem indicador');

  s.avancar(0.5);
  s.avancar(0.2);
  assert.equal(s.H.naZona(), true);
  const ctx2 = desenho();
  s.H.overlay(ctx2, { t: 1 });
  assert.ok(ctx2.calls.some((c) => c[0] === 'fillText' && c[1] === 'Entrar na partida'));
  assert.ok(s.H.progresso() > 0 && s.H.progresso() < 1);

  s.iniciar();
  const ctx3 = desenho();
  s.H.overlay(ctx3, { t: 1 });
  assert.equal(ctx3.calls.some((c) => c[0] === 'fillText'), false, 'a praça não desenha por cima da partida');
});
