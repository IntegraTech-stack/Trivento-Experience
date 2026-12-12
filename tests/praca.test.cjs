'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const noop = () => {};
// Canvas commands are stubbed; map construction, collision and portal data are real.
const drawing = new Proxy({}, { get(target, key) {
  if (key in target) return target[key];
  if (key === 'createRadialGradient' || key === 'createLinearGradient') return () => ({ addColorStop: noop });
  if (key === 'measureText') return (s) => ({ width: String(s).length * 6 });
  return noop;
} });
const element = { classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
  querySelector() { return element; }, textContent: '', innerHTML: '', addEventListener: noop };
const canvas = () => ({ width: 960, height: 540, getContext: () => drawing });
const DL = {};
const context = vm.createContext({ window: { DL, addEventListener: noop },
  document: { createElement: canvas, getElementById: () => element, body: element },
  localStorage: { getItem: () => null, setItem: noop }, console,
  performance: { now: () => 0 }, setTimeout, clearTimeout });
for (const file of ['engine/sprites.js', 'engine/moveis.js', 'engine/world.js', 'engine/scene.js',
  'engine/iso.js', 'engine/npc-navigation.js', 'maps/arte.js', 'maps/abertura-pecas.js',
  'atleticas.js', 'maps/rua-praca.js', 'maps/praca-atleticas.js', 'maps/praca.js', 'maps/rua.js']) {
  vm.runInContext(read('assets/js/' + file), context, { filename: file });
}
const plaza = DL.MAPS.praca, street = DL.MAPS.rua;
assert.equal(plaza.name, 'Praça Jovem');
const world = DL.buildMap(plaza), outside = DL.buildMap(street);
const scene = Object.assign(Object.create(DL.Scene.prototype), { world, o: {}, drawables: world.items.slice() });
// Exercise the actual map definitions: narrow bases block, the rest of their tiles stays usable.
for (const [w, kinds] of [[outside, ['rua-poste', 'rua-arvore', 'rua-banco']],
  [world, ['praca-mastro', 'praca-lampiao', 'praca-lixeira', 'praca-arvore', 'praca-banco']]]) {
  const sc = Object.assign(Object.create(DL.Scene.prototype), { world: w });
  for (const kind of kinds) {
    const objects = w.items.filter((e) => e.kind === kind);
    assert.ok(objects.length, kind + ' exists in the map');
    for (const e of objects) {
      assert.equal(e._colisao, 'fina', kind + ' uses the physical fine-box path');
      const r = e.hit, x = (r[0] + r[2]) / 2, y = (r[1] + r[3]) / 2;
      assert.ok(sc.hits(x, y + 2), kind + ' still blocks at its visible base');
    }
    const open = objects.find((e) => !sc.hits((e.hit[0] + e.hit[2]) / 2, e.hit[1] - 0.1));
    assert.ok(open, kind + ' has a usable strip above the base');
    const a = { x: (open.hit[0] + open.hit[2]) / 2, y: open.hit[1] - 0.1, vx: 1, vy: 0 };
    const before = a.x;
    sc.moveActor(a, 0.5, 0);
    assert.equal(a.x, before + 0.5, kind + ' allows walking in the visible free strip');
    assert.ok(!sc.hits(a.x, a.y));
  }
}
assert.ok(world.W * world.H > 21 * 41 * 1.5, 'dedicated map expands the former plaza footprint');
assert.ok(!scene.hits(world.spawn.x, world.spawn.y), 'spawn has room for the player feet');
assert.ok(!world.portals.some((p) => p.tx === Math.floor(world.spawn.x / 16) && p.ty === Math.floor(world.spawn.y / 16)),
  'arrival does not immediately send the player back outside');
function reachable(w, sx, sy) {
  const seen = new Set(), queue = [[sx, sy]];
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i], key = y * w.W + x;
    if (x < 0 || y < 0 || x >= w.W || y >= w.H || w.solid[key] || seen.has(key)) continue;
    seen.add(key);
    queue.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  return seen;
}
const insideReach = reachable(world, Math.floor(world.spawn.x / 16), Math.floor(world.spawn.y / 16));
for (const [tile, zone] of [['θ', 'basquete'], ['ψ', 'vôlei'], ['γ', 'futebol'], ['σ', 'skate']]) {
  assert.ok(Array.from(insideReach).some((i) => world.tiles[i] === tile), zone + ' connects to the entrance');
}
for (let x = 0; x < world.W; x++) {
  assert.equal(world.solid[x], 1, 'north boundary blocks movement');
  assert.equal(world.solid[(world.H - 1) * world.W + x], 1, 'south boundary blocks movement');
}
for (const item of world.items) if (item.isoRect) {
  assert.ok(item.isoRect.every(Number.isFinite), (item.id || item.kind) + ' has finite depth coordinates');
  assert.ok(item.isoRect[2] >= item.isoRect[0] && item.isoRect[3] >= item.isoRect[1]);
}
assert.ok(world.portals.some((p) => p.to === 'rua' && insideReach.has(p.ty * world.W + p.tx)),
  'walkable exit connects to the spawn');
const back = DL.RuaPraca.NA_ENTRADA;
const outsideReach = reachable(outside, Math.floor(back.x / 16), Math.floor(back.y / 16));
assert.ok(street.portals.length > 0);
for (const portal of street.portals.filter((p) => p.to === 'praca')) {
  assert.ok(outsideReach.has(portal.ty * outside.W + portal.tx), 'street portal can be reached from the sidewalk');
  assert.notEqual(portal.ty * outside.W + portal.tx, Math.floor(back.y / 16) * outside.W + Math.floor(back.x / 16),
    'street return point is outside the entry trigger');
}
assert.ok(!outside.items.some((e) => /bowl|cesta|quadra|skate/.test(e.kind)), 'sports objects belong to the separate scene');
assert.ok(world.byId['SAIDA-PRACA'], 'exit supports interaction');
Object.assign(scene, { floor: DL.mk(world.W * 16, world.H * 16), cam: { x: 0, y: 0 },
  canvas: canvas(), S: 1, ox: 0, oy: 0 });
const player = scene.addPlayer(DL.LOOKS.player, world.spawn.x, world.spawn.y, plaza.spawnDir);
const game = { world, scene, player, toast: noop };
DL.game = game;
plaza.enter(game);
plaza.update(game, 1 / 60);
plaza.overlay(drawing, scene);
for (const item of world.items) if (item.drawIso) item.drawIso(drawing, scene, item, 0);
assert.ok(!scene.hits(player.x, player.y), 'scene initialization preserves the clear spawn');
let destination;
plaza.use({ goTo: (id) => { destination = id; } }, world.byId['SAIDA-PRACA']);
assert.equal(destination, 'rua');
plaza.leave(game);
assert.equal(DL.Rua.st.daPraca, true, 'leaving the plaza selects the street return spawn');
const html = read('index.html');
assert.ok(html.indexOf('maps/rua-praca.js') < html.indexOf('maps/praca.js'));
assert.ok(html.indexOf('maps/praca.js') < html.indexOf('maps/rua.js'));
console.log('Praça Jovem: separate world, spawn, reachable portals, facade isolation and return integration OK');
