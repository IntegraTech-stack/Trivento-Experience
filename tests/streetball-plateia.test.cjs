const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function setup() {
  let now = 1000;
  const eventos = {};
  const look = {};
  const DL = { LOOKS: { player: look }, makeSheet: () => ({}),
    Actor: class {
      constructor(look, x, y, dir) { Object.assign(this, { look, x, y, dir, dist: 0 }); }
      tick() {}
    },
    Online: { Realtime: {
      on: (tipo, fn) => { eventos[tipo] = fn; },
      jogadores: () => [{ id: 'eu', minha: true, apelido: 'Local' },
        { id: 'visitante', apelido: 'Visitante' }, { id: 'atleta', apelido: 'Atleta' }],
    } } };
  const context = vm.createContext({ window: { DL }, performance: { now: () => now } });
  for (const name of ['online/jogadores-remotos.js', 'minigames/streetball-plateia.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets/js', name), 'utf8'), context);
  }
  const scene = { mapW: 480, mapH: 720, remoteActors: [], drawables: [] };
  const game = { scene, locked: true, player: { x: 200, y: 100, look } };
  DL.Online.Remotos.conectar(scene);
  return { DL, eventos, game, advance: (t) => { now = t; } };
}

test('plateia acompanha posição interpolada durante partida e remove visitante desconectado', () => {
  const { DL, eventos, game, advance } = setup();
  const partida = { jogadores: { eu: {}, atleta: {} } };
  eventos.pos({ id: 'visitante', x: 210, y: 100, dir: 'right', moving: true, t: 1 });
  eventos.pos({ id: 'atleta', x: 104, y: 90, dir: 'down', moving: false, t: 1 });
  const actor = game.scene.remoteActors[0];
  advance(1100);
  eventos.pos({ id: 'visitante', x: 230, y: 120, dir: 'right', moving: true, t: 2 });
  advance(1150);
  DL.Online.Remotos.update(game.scene, 0.05);
  const plateia = DL.SB3DPlateia.lista(game, partida);
  assert.equal(plateia.length, 1);
  assert.equal(plateia[0].id, 'visitante');
  assert.equal(plateia[0].nome, 'Visitante');
  assert.equal(plateia[0].look, actor.look);
  assert.equal(plateia[0].x, 220);
  assert.equal(plateia[0].y, 110);
  assert.equal(plateia[0].moving, true);
  eventos.saiu({ id: 'visitante' });
  assert.equal(DL.SB3DPlateia.lista(game, partida).length, 0);
});

test('plateia inclui local fora da partida, respeita visibilidade e a cena atual', () => {
  const { DL, eventos, game } = setup();
  const partida = { jogadores: { atleta: {} } };
  eventos.pos({ id: 'visitante', x: 200, y: 100, dir: 'down', moving: false, t: 1 });
  let plateia = DL.SB3DPlateia.lista(game, partida);
  assert.deepEqual(Array.from(plateia, (p) => p.id), ['visitante', 'eu']);
  assert.equal(plateia[1].nome, 'Local');
  game.scene.remoteActors[0].hidden = true;
  game.player.alpha = 0;
  assert.equal(DL.SB3DPlateia.lista(game, partida).length, 0);
  let nomes = 0;
  DL.Online.Remotos.draw({ save() {}, restore() {}, setTransform() {}, strokeText() {}, fillText() { nomes++; } },
    Object.assign(game.scene, { dpr: 1, worldToScreen: (x, y) => ({ x, y }) }));
  assert.equal(nomes, 0, 'atores ocultos não deixam apelidos flutuando nos spots');
  game.player.alpha = 1;
  game.player.x = NaN;
  assert.equal(DL.SB3DPlateia.lista(game, partida).length, 0);
  const outra = { mapW: 480, mapH: 720, remoteActors: [], drawables: [] };
  DL.Online.Remotos.conectar(outra);
  assert.equal(DL.SB3DPlateia.lista(game, partida).length, 0);
  assert.equal(DL.SB3DPlateia.lista(null).length, 0);
});
