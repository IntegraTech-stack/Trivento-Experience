const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, 'assets/js', file), 'utf8');
const DL = { T: 16, R() {}, shade: (c) => c, hash: () => 0.5, itemGeom() {},
  makeSheet: () => ({}), drawItem() {} };
const drawing = new Proxy({}, { get: () => () => {} });
DL.mk = () => ({ getContext: () => drawing });
const ctx = vm.createContext({ window: { DL }, document: {
  getElementById: () => null, createElement: () => ({ getContext: () => drawing }),
}, localStorage: { getItem: () => null }, console });
for (const file of ['engine/world.js', 'engine/scene.js', 'maps/faculdade.js']) {
  vm.runInContext(read(file), ctx, { filename: file });
}

// Fractional furniture used to write a non-integer index in a Uint8Array (no collision).
const w = DL.buildMap({ id: 'test', tiles: ['....', '....', '....'], items: [
  { id: 'fraction', tx: 1.25, ty: 1.25, tw: 1.5, th: 1 },
  { id: 'overlap', tx: 2, ty: 1 },
  { id: 'outside', tx: -1, ty: 0, tw: 2 },
] });
for (const [x, y] of [[1, 1], [2, 1], [1, 2], [2, 2], [0, 0]]) assert.equal(w.solid[y * w.W + x], 1);
assert.equal(w.solid[3], 0, 'negative x must not wrap into the preceding row');
w.remove(w.byId.fraction);
assert.equal(w.solid[1 * w.W + 1], 0);
assert.equal(w.solid[1 * w.W + 2], 1, 'removing overlapping furniture preserves the remaining collider');

const world = DL.buildMap(DL.MAPS.faculdade);
const scene = Object.create(DL.Scene.prototype);
Object.assign(scene, { world, o: {} });
DL.FacKit.prepararSalas({ world, scene });
const wall = world.items.find((e) => e.kind === 'parede-corredor');
assert.ok(wall.solid);
assert.ok(scene.hits(wall.px + 8, wall.py + 10), 'corridor wall blocks the same hits() used by player and NPCs');
assert.ok(!scene.hits(2 * 16 + 8, wall.py + 10), 'left corridor stays open');
for (const side of [-1, 1]) {
  const actor = { x: wall.px + 8, y: wall.py + (side < 0 ? -6 : 24), vx: 0, vy: 0 };
  for (let f = 0; f < 200; f++) scene.moveActor(actor, 0, -side * 2);
  assert.ok(!scene.hits(actor.x, actor.y));
  assert.ok(side < 0 ? actor.y - 0.5 < wall.py : actor.y - 4 >= wall.py + 16,
    'movement cannot cross the wall from either side');
}
for (let i = 0; i < world.tiles.length; i++) if (world.tiles[i] === 'x') assert.equal(world.solid[i], 1);
world.remove(world.items.find((e) => e.kind === 'planta-alta'));
for (let i = 0; i < world.tiles.length; i++) if (world.tiles[i] === 'x') assert.equal(world.solid[i], 1);
assert.equal(scene.o.peopleThroughWalls, false);
for (const e of world.items.filter((e) => ['parede-corredor', 'fachada', 'porta', 'logo-parede'].includes(e.kind))) {
  assert.equal(e.isoWall, true, e.kind + ' sorts as a wall');
}
for (const id of ['PORTA-CITOLOGIA', 'PORTA-5', 'PORTA-7']) {
  const door = world.byId[id];
  assert.equal(door.isoRect[3] - door.isoRect[1], 16, id + ' has a local footprint');
}

// Exercise the real depth comparator without exposing test hooks in production.
const iso = read('engine/iso.js').replace(/\}\)\(\);\s*$/, 'DL.depthTest = { order, entry, topo }; })();');
vm.runInContext(iso, ctx);
const { order, entry, topo } = DL.depthTest;
const entries = [];
const back = entry(entries, 'actor', {}, [79, 79, 85, 82], 36);
const backRight = entry(entries, 'actor', {}, [210, 79, 216, 82], 36);
const customWall = entry(entries, 'item', { isoWall: true, kind: 'parede-corredor' }, [16, 80, 240, 84], 46);
const front = entry(entries, 'actor', {}, [79, 86, 85, 89], 36);
assert.ok(order(back, customWall) < 0, 'wall covers feet overlapping its back edge');
assert.ok(order(backRight, customWall) < 0, 'wide wall also covers actor behind its right half');
assert.ok(order(customWall, front) < 0, 'person in front covers the wall');
const sorted = Array.from(topo(entries));
assert.ok(sorted.indexOf(0) < sorted.indexOf(2) && sorted.indexOf(1) < sorted.indexOf(2) && sorted.indexOf(2) < sorted.indexOf(3));
// Corner neighbours (one west, the other north) get no edge, so they cannot close a cycle:
// actor in the corridor -> AC wall of the coordination -> round table -> actor drew the actor over the wall.
{
  const ar = world.items.find((e) => e.kind === 'ar-coord'), mesa = world.byId['MESA-COORD'];
  for (const x of [292, 296, 300]) {
    const l = [];
    const a = entry(l, 'actor', {}, [x - 3, 334.3, x + 3, 337.3], 36);
    entry(l, 'item', ar, ar.isoRect, 46);
    const t2 = entry(l, 'item', mesa, mesa.isoRect, mesa.isoH);
    assert.equal(order(a, t2), 0, 'table west + actor north: no forced order');
    const o = Array.from(topo(l));
    assert.ok(o.indexOf(0) < o.indexOf(1), 'actor behind the AC wall stays hidden at x=' + x);
    assert.ok(o.indexOf(1) < o.indexOf(2), 'the table stays in front of the wall');
  }
}
// Furniture still draws before its seated occupant.
const chair = entry([], 'item', { kind: 'cadeira' }, [78, 78, 86, 86], 20);
assert.ok(order(back, chair) > 0);
// Green wall (FRASE) stays behind the wooden benches (DEGRAU), and both bench tiers are sittable.
{
  const frase = world.byId.FRASE, degrau = world.byId.DEGRAU;
  const l = [];
  const fEn = entry(l, 'item', frase, [frase.px, frase.py, frase.px + frase.tw * 16, frase.py + 0.5], 44);
  const dEn = entry(l, 'item', degrau, degrau.isoRect, degrau.isoH);
  assert.ok(order(fEn, dEn) < 0, 'green wall must sort behind wooden benches');
  const baixo = world.items.filter((e) => e.kind === 'degrau-assento' && e.tier === 'baixo');
  const cima = world.items.filter((e) => e.kind === 'degrau-assento' && e.tier === 'cima');
  assert.equal(baixo.length, 5);
  assert.equal(cima.length, 5);
  assert.equal(baixo[0].sitZ, 6);
  assert.equal(cima[0].sitZ, 12);
  assert.equal(DL.MAPS.faculdade.useLabel({ player: { sitting: null } }, baixo[0]), 'Sentar (embaixo)');
  assert.equal(DL.MAPS.faculdade.useLabel({ player: { sitting: null } }, cima[0]), 'Sentar (em cima)');
  for (const seat of [baixo[0], cima[0]]) {
    assert.equal(seat.rug, true, 'invisible bench seat must stay out of depth-sort list');
    const sl = [];
    entry(sl, 'actor', { id: 'P', x: seat.px + 4, y: seat.py + 4 }, [seat.px + 1, seat.py + 2, seat.px + 7, seat.py + 5], 36);
    entry(sl, 'item', frase, [frase.px, frase.py, frase.px + frase.tw * 16, frase.py + 0.5], 44);
    entry(sl, 'item', degrau, degrau.isoRect, degrau.isoH);
    const so = Array.from(topo(sl));
    assert.ok(so.indexOf(1) < so.indexOf(2) && so.indexOf(2) < so.indexOf(0), 'seated player draws after DEGRAU and FRASE (' + seat.tier + ')');
  }
}
console.log('Faculdade: fractional collisions, walls, door footprints and depth ordering OK');
