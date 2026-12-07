'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const context = { window: { DL: {} }, Number, Math, Object, RangeError, TypeError };
vm.runInNewContext(
  fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'minigames', 'volei-logica.js'), 'utf8'),
  context,
  { filename: 'volei-logica.js' }
);
const Volei = context.window.DL.VoleiLogica;
const mapaContexto = {
  window: {
    DL: {
      T: 16,
      isoKit: { box() {}, line() {}, isoT() {} },
      itemGeom() {},
      FacKit: { prepararSalas() {}, esconderMissao() {} },
      Actor: class Actor {
        constructor(look, x, y, dir) { Object.assign(this, { look, x, y, dir }); }
      },
      NpcNavigation: class NpcNavigation {
        constructor(scene, options) {
          this.scene = scene;
          this.options = options;
          this.begins = 0;
          this.moves = 0;
          this.forgets = 0;
          scene.npcNavigation = this;
        }
        begin() { this.begins++; }
        move(actor, target, speed, dt) {
          this.moves++;
          const dx = target.x - actor.x, dy = target.y - actor.y, distance = Math.hypot(dx, dy), step = speed * dt;
          if (distance <= step) {
            actor.x = target.x;
            actor.y = target.y;
            actor.moving = false;
            return 'arrived';
          }
          actor.x += dx / distance * step;
          actor.y += dy / distance * step;
          actor.moving = true;
          return 'moving';
        }
        forget() { this.forgets++; }
      },
      makeSheet: look => ({ look }),
      registerMap(mapa) { this.mapaVolei = mapa; },
      Volei: { abrir() { return 'aberto'; }, aberto: () => false, fechar() {} },
    },
  },
  Math,
  Array,
};
vm.runInNewContext(
  fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'maps', 'quadra-futsal.js'), 'utf8'),
  mapaContexto,
  { filename: 'quadra-futsal.js' }
);
const mapaVolei = mapaContexto.window.DL.mapaVolei;
vm.runInNewContext(
  fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'engine', 'world.js'), 'utf8'),
  mapaContexto,
  { filename: 'world.js' }
);

test('dificuldades válidas ajustam reação e alcance do professor', () => {
  const facil = Volei.criar('facil').estado();
  const medio = Volei.criar('medio').estado();
  const dificil = Volei.criar('dificil').estado();

  assert.equal(facil.modo, 'facil');
  assert.equal(medio.modo, 'medio');
  assert.equal(dificil.modo, 'dificil');
  assert.ok(Volei.MODOS.facil.reacaoProfessor > Volei.MODOS.medio.reacaoProfessor);
  assert.ok(Volei.MODOS.medio.reacaoProfessor > Volei.MODOS.dificil.reacaoProfessor);
  assert.ok(Volei.MODOS.facil.alcanceProfessor < Volei.MODOS.dificil.alcanceProfessor);
  assert.throws(() => Volei.criar('impossivel'), RangeError);
});

test('a bola ricocheteia nas laterais e no teto, sem sair da quadra', () => {
  const bola = { x: 20, y: 35, vx: -100, vy: -80, raio: 10 };
  assert.equal(Volei.ricochetearBordas(bola), true);
  assert.equal(bola.x, 28);
  assert.equal(bola.y, 52);
  assert.ok(bola.vx > 0);
  assert.ok(bola.vy > 0);

  const paredeDireita = { x: 625, y: 100, vx: 100, vy: 0, raio: 10 };
  Volei.ricochetearBordas(paredeDireita);
  assert.equal(paredeDireita.x, 612);
  assert.ok(paredeDireita.vx < 0);
});

test('o saque reduz a altura da trajetória e ainda passa por cima da rede', () => {
  const partida = Volei.criar('facil');
  let saque = null;
  for (let i = 0; i < 20 && !saque; i++) {
    saque = partida.atualizar(0.05, {}).bola;
  }

  assert.ok(saque);
  assert.ok(saque.vy > -330);
  let alturaMinima = saque.y;
  let passouPelaRede = false;
  for (let i = 0; i < 20; i++) {
    const estado = partida.atualizar(0.05, {});
    if (estado.bola) alturaMinima = Math.min(alturaMinima, estado.bola.y);
    if (estado.bola && estado.bola.x >= 320) {
      passouPelaRede = true;
      assert.ok(estado.bola.y + estado.bola.raio < 158);
      break;
    }
  }
  assert.ok(alturaMinima > 115);
  assert.equal(passouPelaRede, true);
});

test('jogador fica no próprio lado, consegue rebater e vence ao marcar cinco pontos', () => {
  const partida = Volei.criar('medio');
  partida.posicionarJogador(-100);
  assert.ok(partida.estado().jogadorX >= 354);
  partida.posicionarJogador(1000);
  assert.ok(partida.estado().jogadorX <= 598);

  partida.posicionarJogador(430);
  let estado = partida.estado();
  for (let i = 0; i < 20 && !estado.bola; i++) estado = partida.atualizar(0.05, {});
  for (let i = 0; i < 20; i++) estado = partida.atualizar(0.05, {});
  assert.equal(partida.rebater(), true);
  assert.equal(partida.estado().bola.ultimoToque, 'jogador');

  for (let i = 0; i < 5; i++) partida.marcarPonto('jogador');
  assert.equal(partida.estado().vencedor, 'jogador');
  assert.equal(partida.marcarPonto('professor'), false);
});

test('uma bola que cai no lado do jogador soma ponto para o professor', () => {
  const partida = Volei.criar('facil');
  for (let i = 0; i < 60; i++) partida.atualizar(0.05, {});
  assert.ok(partida.estado().pontosProfessor > 0);
});

test('a quadra anima dez alunos em aquecimentos e alongamentos, e o professor abre o desafio', () => {
  const contextoCanvas = new Proxy({}, {
    get: (target, key) => target[key] || (() => {}),
    set: (target, key, value) => { target[key] = value; return true; },
  });
  let desafioAberto = false;
  const professor = { id: 'PROFESSOR-VOLEI' };
  const saida = { id: 'VOLTAR-SALA-4' };
  const cadeiraXadrez = mapaVolei.items.find(item => item.id === 'XADREZ-CADEIRA-JOGADOR');
  const mesaXadrez = mapaVolei.items.find(item => item.id === 'XADREZ-MESA');
  let aviso = '';
  const jogo = {
    scene: { floor: { getContext: () => contextoCanvas }, drawables: [] },
    world: { byId: { 'PROFESSOR-VOLEI': professor, 'VOLTAR-SALA-4': saida, 'XADREZ-CADEIRA-JOGADOR': cadeiraXadrez } },
    player: { look: { shirt: '#123456' }, sheet: { original: true }, _poseCache: { original: true }, sitting: null },
    sit(cadeira) { this.player.sitting = cadeira; },
    toast(text) { aviso = text; },
  };
  const lookOriginal = jogo.player.look;
  const sheetOriginal = jogo.player.sheet;
  const poseOriginal = jogo.player._poseCache;
  const volei = mapaContexto.window.DL.Volei;
  mapaContexto.window.DL.Volei = { abrir() { desafioAberto = true; return 'aberto'; }, aberto: volei.aberto, fechar: volei.fechar };

  assert.deepEqual([mesaXadrez.tx, mesaXadrez.ty, mesaXadrez.tw, mesaXadrez.th], [22, 2, 2, 2]);
  assert.equal(cadeiraXadrez.face, 'S');
  assert.equal(mapaVolei.items.find(item => item.id === 'XADREZ-CADEIRA-NPC').face, 'N');
  assert.equal(mesaXadrez.useWhenSeated, true);
  for (const id of ['TRAVE-ESQUERDA', 'TRAVE-DIREITA', 'CERCA-FRENTE', 'CERCA-LATERAL']) {
    assert.equal(mapaVolei.items.find(item => item.id === id).solid, true);
  }
  assert.deepEqual(
    [mapaVolei.items.find(item => item.id === 'TRAVE-ESQUERDA').tw, mapaVolei.items.find(item => item.id === 'TRAVE-ESQUERDA').th],
    [1, 2]
  );
  let xadrezAberto = false;
  const xadrez = mapaContexto.window.DL.Xadrez;
  mapaContexto.window.DL.Xadrez = { abrir() { xadrezAberto = true; return 'xadrez'; } };
  assert.equal(mapaVolei.useLabel(jogo, cadeiraXadrez), 'Sentar para jogar xadrez');
  assert.equal(mapaVolei.useLabel(jogo, mesaXadrez), '');
  mapaVolei.use(jogo, mesaXadrez);
  assert.match(aviso, /Sente-se na cadeira/);
  assert.equal(xadrezAberto, false);
  mapaVolei.use(jogo, cadeiraXadrez);
  assert.equal(jogo.player.sitting, cadeiraXadrez);
  assert.equal(mapaVolei.useLabel(jogo, mesaXadrez), 'Jogar xadrez com Rafa');
  assert.equal(mapaVolei.use(jogo, mesaXadrez), 'xadrez');
  assert.equal(xadrezAberto, true);
  mapaContexto.window.DL.Xadrez = xadrez;

  mapaVolei.enter(jogo);
  assert.equal(jogo.scene.drawables.length, 12);
  assert.equal(jogo.scene.drawables[0].x, 13 * 16 + 8);
  assert.equal(jogo.scene.drawables[0].y, 6 * 16 + 8);
  assert.ok(jogo.scene.drawables.every(ator => ator.look.shorts));
  assert.equal(jogo.scene.drawables.filter(ator => ator.pose === 'sitR').length, 1);
  assert.equal(jogo.scene.drawables[11].x, 22 * 16 + 8);
  assert.equal(jogo.player.look.shorts, '#e8e4d7');
  const alunos = jogo.scene.drawables.slice(1, 11);
  const corredores = alunos.filter(ator => ator.atividadeQuadra === 'corrida');
  const alongando = alunos.filter(ator => ator.atividadeQuadra === 'alongamento');
  const aquecendo = alunos.filter(ator => ator.atividadeQuadra === 'aquecimento');
  assert.equal(corredores.length, 4);
  assert.equal(alongando.length, 3);
  assert.equal(aquecendo.length, 3);
  assert.equal(alongando[0].pose, 'reach');
  assert.equal(aquecendo[0].pose, 'warmupA');
  assert.equal(jogo.scene.npcNavigation.options.canWalk(120, 120), true);
  assert.equal(jogo.scene.npcNavigation.options.canWalk(40, 120), false);
  let desenhouExclamacao = false;
  const contextoMarcador = new Proxy({}, {
    get: (target, key) => key === 'fillText'
      ? texto => { if (texto === '!') desenhouExclamacao = true; }
      : target[key] || (() => {}),
    set: (target, key, value) => { target[key] = value; return true; },
  });
  mapaVolei.overlay(contextoMarcador, { S: 1, ox: 0, oy: 0, t: 0 });
  assert.equal(desenhouExclamacao, true);
  mapaVolei.update(jogo, 0.1);
  assert.ok(corredores.some(ator => ator.moving));
  for (let i = 0; i < 4; i++) mapaVolei.update(jogo, 0.1);
  assert.equal(aquecendo[0].pose, 'warmupB');
  assert.equal(professor.ix, 13 * 16 + 8);
  assert.match(mapaVolei.useLabel(jogo, professor), /Desafiar o professor/);
  assert.equal(mapaVolei.use(jogo, professor), 'aberto');
  assert.equal(desafioAberto, true);

  jogo.player.look = lookOriginal;
  mapaVolei.update(jogo);
  assert.equal(jogo.player.look.shorts, '#e8e4d7');
  const navigation = jogo.scene.npcNavigation;
  mapaVolei.leave(jogo);
  assert.equal(jogo.player.look, lookOriginal);
  assert.equal(jogo.player.sheet, sheetOriginal);
  assert.equal(jogo.player._poseCache, poseOriginal);
  assert.equal(jogo.scene.npcNavigation, null);
  assert.equal(navigation.forgets, alunos.length);
});

test('traves e cercas da quadra bloqueiam os tiles que ocupam', () => {
  const world = mapaContexto.window.DL.buildMap(mapaVolei);
  const bloqueado = (x, y) => world.solid[y * world.W + x] === 1;

  assert.equal(bloqueado(5, 8), true);
  assert.equal(bloqueado(5, 9), true);
  assert.equal(bloqueado(4, 8), false);
  assert.equal(bloqueado(5, 10), false);
  for (let x = 5; x < 21; x++) assert.equal(bloqueado(x, 13), true);
  for (let y = 5; y < 13; y++) assert.equal(bloqueado(21, y), true);
  assert.equal(bloqueado(22, 1), false);
});
