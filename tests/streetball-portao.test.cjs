const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const AREA = { x0: 32, y0: 48, x1: 178.4, y1: 249.6 };

test('visitante reposicionado dentro depois do update consegue sair sem reiniciar', () => {
  const { sc, game, player, P } = setup();
  P.atualizar(game, true, AREA);
  Object.assign(player, { x: 170, y: 130 });
  for (let i = 0; i < 20; i++) sc.moveActor(player, 2, 0);
  assert(player.x > AREA.x1 + 5);
  for (let i = 0; i < 30; i++) sc.moveActor(player, -2, 0);
  assert(player.x >= AREA.x1 + 5, 'sair não autoriza reentrada');
  P.limpar(game);
});

function setup() {
  const DL = { T: 16 };
  const context = vm.createContext({ window: { DL } });
  for (const file of ['engine/scene.js', 'minigames/streetball-portao.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets/js', file), 'utf8'), context);
  }
  const sc = Object.assign(Object.create(DL.Scene.prototype), {
    world: { id: 'praca', W: 31, H: 46, solid: new Uint8Array(31 * 46) },
  });
  const player = { x: 210, y: 130, vx: -20, vy: 0, moving: true };
  return { DL, sc, player, game: { scene: sc, player }, P: DL.StreetballPortao };
}

test('portão bloqueia pés no alambrado, cantos e passos grandes sem fechar a calçada', () => {
  const { sc, game, player, P } = setup();
  P.atualizar(game, true, AREA);
  for (let i = 0; i < 80; i++) sc.moveActor(player, -2, 0);
  assert(player.x >= AREA.x1 + 5, 'visitante não atravessa o portão aberto no mapa');
  const x = player.x;
  sc.moveActor(player, 0, 30);
  assert.equal(player.x, x); assert.equal(player.y, 160, 'pode andar junto à grade');
  Object.assign(player, { x: 210, y: 130 });
  sc.moveActor(player, -200, 0);
  assert(player.x > AREA.x1, 'passo não pula a quadra por cima');
  Object.assign(player, { x: 104, y: 270 });
  sc.moveActor(player, 0, -30);
  assert(player.y >= AREA.y1 + 4, 'protege a borda sul');
  Object.assign(player, { x: AREA.x1 + 5, y: AREA.y1 + 4 });
  sc.moveActor(player, -2, -2);
  assert(!(player.x < AREA.x1 + 5 && player.y < AREA.y1 + 4), 'nudge não corta canto da área');
});

test('portão retira visitante já dentro para piso livre e não move outros atores', () => {
  const { sc, game, player, P } = setup();
  Object.assign(player, { x: 100, y: 130 });
  // O primeiro destino a leste está ocupado por um móvel sólido.
  sc.world.solid[Math.floor(130 / 16) * 31 + Math.floor((AREA.x1 + 36) / 16)] = 1;
  P.atualizar(game, true, AREA);
  assert(player.x > AREA.x1);
  assert.equal(sc.hits(player.x, player.y), false);
  assert.equal(player.vx, 0); assert.equal(player.vy, 0); assert.equal(player.moving, false);
  const npc = { x: 210, y: 180 };
  assert.equal(sc.actorHits(npc, 150, 180), false, 'filtro é exclusivo do jogador local');
  const primeiro = sc.actorHits;
  P.atualizar(game, true, AREA);
  assert.equal(sc.actorHits, primeiro, 'não encadeia filtros a cada quadro');
  P.atualizar(game, false, AREA);
  assert.equal(Object.hasOwn(sc, 'actorHits'), false, 'restaura o método herdado');
  Object.assign(player, { x: 210, y: 130 });
  sc.moveActor(player, -70, 0);
  assert.equal(player.x, 140, 'acesso reabre quando a partida acaba');
});

test('portão preserva colisões existentes e limpa o filtro ao sair ou trocar de cena', () => {
  const { DL, sc, game, player, P } = setup();
  const personalizado = function (_a, x) { assert.equal(this, sc); return x > 300; };
  sc.actorHits = personalizado;
  P.atualizar(game, true, AREA);
  assert.equal(sc.actorHits(player, 350, 130), true);
  const outra = Object.assign(Object.create(DL.Scene.prototype), { world: { id: 'rua' } });
  game.scene = outra;
  P.atualizar(game, true, AREA);
  assert.equal(sc.actorHits, personalizado);
  assert.equal(Object.hasOwn(outra, 'actorHits'), false, 'não bloqueia outra sala');
  game.scene = sc;
  P.atualizar(game, true, AREA);
  P.limpar(game);
  assert.equal(sc.actorHits, personalizado);
  Object.assign(player, { x: 100, y: 100 });
  P.atualizar(game, false, AREA);
  assert.equal(player.x, 100, 'participante não é retirado da quadra');
  P.atualizar(game, true, { x0: NaN });
  assert.equal(sc.actorHits, personalizado);
});

test('duas quadras mantem reservas independentes e limpeza legada preserva volei', () => {
  const { sc, game, player, P } = setup();
  const volei = { x0: 32, y0: 256, x1: 178.4, y1: 384 };
  P.atualizar(game, true, AREA);
  const filtro = sc.actorHits;
  P.atualizar(game, true, volei, 'volei');
  assert.equal(sc.actorHits, filtro);
  assert.equal(sc.actorHits(player, 150, 130), true);
  Object.assign(player, { x: 210, y: 300 });
  assert.equal(sc.actorHits(player, 150, 300), true);
  P.atualizar(game, false, AREA);
  assert.equal(sc.actorHits(player, 150, 300), true);
  P.atualizar(game, true, AREA);
  P.limpar(game);
  assert.equal(sc.actorHits(player, 150, 300), true);
  Object.assign(player, { x: 210, y: 130 });
  assert.equal(sc.actorHits(player, 150, 130), false);
  P.limpar(game, 'volei');
  assert.equal(Object.hasOwn(sc, 'actorHits'), false);
});
