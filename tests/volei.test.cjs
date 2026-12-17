'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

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
