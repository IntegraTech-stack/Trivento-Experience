'use strict';
// (online) jogadores se veem treinando na academia da praça: o pacote 'pos' leva o id do aparelho (ac),
// a pose do exercício passa pela validação e o remoto é desenhado no aparelho em uso.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, 'assets/js', file), 'utf8');
const noop = () => {};

/* ---------- protocolo: mesmo harness de tests/online-skate.test.cjs + praca-academia.js real ---------- */
async function setupRede(map = 'praca') {
  let now = 10000;
  const channels = [];
  const client = { channel() {
    const handlers = {};
    const c = { sent: [], state: {}, on(type, filter, fn) { handlers[type + ':' + filter.event] = fn; return c; },
      subscribe(fn) { c.status = fn; }, track: () => Promise.resolve(), send(p) { c.sent.push(p); return Promise.resolve('ok'); },
      presenceState: () => c.state, fire(type, event, p) { handlers[type + ':' + event](p); } };
    channels.push(c); return c;
  }, removeChannel: () => Promise.resolve('ok') };
  const DL = { T: 16, makeSheet: () => ({}), renderFloor: () => ({}), LOOKS: { player: {} },
    Supa: { pronto: Promise.resolve({ client, user: { id: 'local' } }) } };
  const context = vm.createContext({ window: { DL, addEventListener() {} }, console,
    Date: { now: () => now }, performance: { now: () => now }, setInterval: () => 1, clearInterval() {} });
  for (const file of ['maps/praca-academia.js', 'online/realtimeManager.js', 'engine/scene.js', 'online/jogadores-remotos.js'])
    vm.runInContext(read(file), context, { filename: file });
  const R = DL.Online.Realtime;
  await R.entrar(map);
  const c = channels.at(-1); c.status('SUBSCRIBED');
  c.state = { local: [{ apelido: 'Eu', look: 'player', papel: 'jogador', desde: 1 }], peer: [{ apelido: 'Amigo', look: 'player', papel: 'jogador', desde: 2 }] };
  c.fire('presence', 'sync');
  DL.Scene.prototype.resize = function () {};
  const scene = new DL.Scene({ getContext: () => ({}) }, { world: { id: map, W: 40, H: 60, items: [] } });
  DL.Online.Remotos.conectar(scene);
  let seq = 0;
  const receive = (extra = {}) => c.fire('broadcast', 'pos', { payload: { id: 'peer', x: 320, y: 320, z: 3, dir: 'left', moving: false, t: ++seq, ...extra } });
  return { DL, R, scene, receive, advance: dt => now += dt,
    sent: () => c.sent.filter(p => p.event === 'pos'), update: () => DL.Online.Remotos.update(scene, 1 / 60) };
}

test('catálogo: só aparelhos reais valem; pose só se for do exercício daquele aparelho', async () => {
  const { DL } = await setupRede(), A = DL.PracaAcademia;
  assert.deepEqual({ ...A.remoto('PRACA-ACAD-SUPINO') }, { tipo: 'supino', assento: true });
  assert.ok(A.remoto('PRACA-ACAD-BARRA-2'), 'estação repetida da ala nova');
  for (const bad of ['PRACA-ACAD-PLACA', 'X', '', null, 42, {}, 'PRACA-ACAD-' + 'A'.repeat(40)]) assert.equal(A.remoto(bad), null, String(bad));
  assert.equal(A.poseValida('PRACA-ACAD-SUPINO', 'supino1'), true);
  assert.equal(A.poseValida('PRACA-ACAD-SUPINO', 'agacha1'), false, 'pose de outro aparelho');
  assert.equal(A.poseValida('PRACA-ACAD-PLACA', 'reach'), false);
});

test('publica o aparelho e a pose do exercício; ao terminar manda ac null', async () => {
  const h = await setupRede(), A = h.DL.PracaAcademia;
  let treino = 'PRACA-ACAD-SUPINO';
  A.publico = () => treino; // o estado local da série (S.ex) é coberto no teste de cena abaixo
  const actor = { x: 320, y: 320, z: 3, pose: 'supino1', dir: 'left', moving: false };
  h.R.publicarPosicao(actor);
  let p = h.sent().at(-1).payload;
  assert.equal(p.ac, 'PRACA-ACAD-SUPINO'); assert.equal(p.pose, 'supino1'); assert.equal(p.z, 3);
  h.advance(100); actor.pose = 'supino2'; h.R.publicarPosicao(actor);
  assert.equal(h.sent().at(-1).payload.pose, 'supino2', 'cada quadro da série gera pacote');
  h.advance(100); treino = null; actor.pose = null; actor.z = 0; h.R.publicarPosicao(actor);
  p = h.sent().at(-1).payload;
  assert.equal(p.ac, null); assert.equal(p.pose, null);
});

test('fora da praça não publica treino e pose de exercício é descartada', async () => {
  const h = await setupRede('rua'), A = h.DL.PracaAcademia;
  A.publico = () => 'PRACA-ACAD-SUPINO';
  h.R.publicarPosicao({ x: 320, y: 320, z: 3, pose: 'supino1', dir: 'left', moving: false });
  const p = h.sent().at(-1).payload;
  assert.equal(p.ac, null); assert.equal(p.pose, null);
});

test('remoto recebe treino: pose, altura, aparelho e sem sombra; ao terminar volta ao normal', async () => {
  const h = await setupRede();
  h.receive({ ac: 'PRACA-ACAD-SUPINO', pose: 'supino0' }); h.update();
  const a = h.scene.remoteActors[0];
  assert.equal(a.treino, 'PRACA-ACAD-SUPINO'); assert.equal(a.pose, 'supino0'); assert.equal(a.z, 3);
  assert.equal(a.noShadow, true, 'deitado no banco');
  h.receive({ ac: 'PRACA-ACAD-SUPINO', pose: 'supino2' }); h.advance(200); h.update();
  assert.equal(a.pose, 'supino2', 'animação acompanha os pacotes');
  // validação: aparelho inválido e pose estranha não passam
  h.receive({ ac: 'PRACA-ACAD-PLACA', pose: 'supino1' }); h.advance(200); h.update();
  assert.equal(a.treino, null); assert.equal(a.pose, null);
  h.receive({ ac: 'PRACA-ACAD-SUPINO', pose: 'agacha1' }); h.advance(200); h.update();
  assert.equal(a.treino, 'PRACA-ACAD-SUPINO'); assert.equal(a.pose, null, 'pose de outro aparelho é descartada');
  h.receive({ ac: null, pose: null, z: 0 }); h.advance(200); h.update();
  assert.equal(a.treino, null); assert.equal(a.pose, null); assert.equal(a.z, 0); assert.equal(a.noShadow, false);
});

test('quem entra no mapa no meio da série já vê o outro treinando (primeiro pacote cria o ator no aparelho)', async () => {
  const h = await setupRede();
  assert.equal(h.scene.remoteActors.length, 0);
  h.receive({ ac: 'PRACA-ACAD-AGACHAMENTO', pose: 'agacha1', z: 0, dir: 'down' }); h.update();
  const a = h.scene.remoteActors[0];
  assert.ok(a); assert.equal(a.treino, 'PRACA-ACAD-AGACHAMENTO'); assert.equal(a.pose, 'agacha1');
  assert.equal(a.noShadow, false, 'agachamento é de pé');
});

test('ids herdados do protótipo não são aparelhos', async () => {
  const { DL } = await setupRede(), A = DL.PracaAcademia;
  for (const id of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf-2']) {
    assert.equal(A.remoto(id), null, id + ' não é aparelho');
    assert.equal(A.poseValida(id, 'sitR'), false, id + ' sem pose válida');
    assert.equal(A.direcao(id), null, id + ' sem direção');
  }
});

test('remoto treinando usa a direção do catálogo (alinhada ao aparelho), não a do pacote', async () => {
  const h = await setupRede();
  h.receive({ ac: 'PRACA-ACAD-EXTENSORA', pose: 'sitExt1', z: 3, dir: 'up' }); h.update();
  const a = h.scene.remoteActors[0];
  assert.equal(a.dir, 'right', 'extensora: de perfil para a direita');
  h.receive({ ac: 'PRACA-ACAD-AGACHAMENTO', pose: 'agacha1', z: 0, dir: 'left' }); h.advance(200); h.update();
  assert.equal(a.dir, 'down', 'agachamento: de frente no rack');
  h.receive({ ac: 'PRACA-ACAD-REMADA', pose: 'sitB', z: 3, dir: 'up' }); h.advance(200); h.update();
  assert.equal(a.dir, 'right', 'remada: virado para a coluna'); assert.equal(a.noShadow, true, 'remada sentada');
  h.receive({ ac: null, pose: null, z: 0, dir: 'up' }); h.advance(200); h.update();
  assert.equal(a.dir, 'up', 'sem treino volta a seguir o pacote');
});

/* ---------- cena: o aparelho aparece em uso e o equipamento vai no corpo do remoto ---------- */
function setupPraca() {
  const calls = [];
  const drawing = new Proxy({}, { get(o, key) {
    if (key in o) return o[key];
    if (key === 'createRadialGradient' || key === 'createLinearGradient') return () => ({ addColorStop: noop });
    if (key === 'measureText') return s => ({ width: String(s).length * 6 });
    if (['fillRect', 'fill', 'stroke', 'lineTo'].includes(key)) return (...a) => calls.push([key, ...a]);
    return noop;
  } });
  const elements = new Map();
  function element() {
    return { style: {}, hidden: false, classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
      appendChild(e) { if (e.id) elements.set(e.id, e); }, append: noop, remove: noop, setAttribute: noop,
      querySelector() { return element(); }, querySelectorAll() { return []; }, textContent: '', innerHTML: '',
      addEventListener: noop, removeEventListener: noop, click: noop, width: 960, height: 540, getContext: () => drawing };
  }
  const document = { createElement: element, body: element(), getElementById(id) {
    if (id === 'praca-skate-btn') return elements.get(id) || null;
    if (!elements.has(id)) elements.set(id, element());
    return elements.get(id);
  } };
  const DL = {};
  const context = vm.createContext({ window: { DL, addEventListener: noop }, document, console,
    localStorage: { getItem: () => null, setItem: noop }, performance: { now: () => 0 }, setTimeout, clearTimeout });
  for (const file of ['engine/sprites.js', 'engine/moveis.js', 'engine/world.js', 'engine/scene.js', 'engine/iso.js',
    'engine/npc-navigation.js', 'maps/arte.js', 'maps/abertura-pecas.js', 'atleticas.js', 'maps/rua-praca.js',
    'maps/praca-atleticas.js', 'maps/praca-academia.js', 'maps/praca.js', 'maps/rua.js'])
    vm.runInContext(read(file), context, { filename: file });
  const map = DL.MAPS.praca, world = DL.buildMap(map);
  const scene = Object.assign(Object.create(DL.Scene.prototype), { world, o: {}, drawables: world.items.slice(),
    floor: DL.mk(world.W * 16, world.H * 16), cam: { x: 0, y: 0 }, canvas: element(), S: 1, ox: 0, oy: 0, remoteActors: [] });
  const player = scene.addPlayer(DL.LOOKS.player, world.spawn.x, world.spawn.y, map.spawnDir);
  const game = { world, scene, player, locked: false, keys: new Set(), toast: noop };
  DL.game = game; map.enter(game);
  return { DL, map, world, scene, player, game, drawing, calls, tick: (dt = 1 / 60) => map.update(game, dt) };
}

test('série local: publico() devolve o aparelho durante a série e null ao terminar', () => {
  const h = setupPraca(), e = h.world.byId['PRACA-ACAD-SUPINO'], A = h.DL.PracaAcademia;
  assert.equal(A.publico(), null);
  h.player.x = e.ix; h.player.y = e.iy; h.tick(); h.map.use(h.game, e);
  assert.equal(A.publico(), 'PRACA-ACAD-SUPINO');
  let t = 0; while (h.game.locked && t < 10) { h.tick(.05); t += .05; if (h.game.locked) assert.ok(A.poseValida('PRACA-ACAD-SUPINO', h.player.pose), 'pose local passa na validação: ' + h.player.pose); }
  assert.equal(A.publico(), null);
  h.map.leave(h.game);
});

test('remoto treinando: aparelho em uso (sprite sem a barra) e equipamento desenhado no corpo dele', () => {
  const h = setupPraca(), e = h.world.byId['PRACA-ACAD-SUPINO'];
  const remoto = new h.DL.Actor(h.DL.LOOKS.player, e.ix, e.iy, 'left');
  h.scene.remoteActors.push(remoto);
  const sprites = [];
  const g = new Proxy(h.drawing, { get(o, k) { return k === 'drawImage' ? (img) => sprites.push(img) : o[k]; } });
  e.drawIso(g, h.scene, e, 0); const livre = sprites.at(-1);
  remoto.treino = 'PRACA-ACAD-SUPINO'; remoto.pose = 'supino1'; remoto.z = 3;
  e.drawIso(g, h.scene, e, 0); const uso = sprites.at(-1);
  assert.notEqual(uso, livre, 'com remoto treinando o aparelho usa a variante em uso');
  h.calls.length = 0; h.DL.PracaAcademia.overlay(h.drawing, h.scene);
  assert.ok(h.calls.length > 0, 'barra desenhada no corpo do remoto');
  remoto.treino = null; remoto.pose = null;
  e.drawIso(g, h.scene, e, 0); assert.equal(sprites.at(-1), livre, 'terminou: aparelho livre de novo');
  h.calls.length = 0; h.DL.PracaAcademia.overlay(h.drawing, h.scene);
  assert.equal(h.calls.length, 0, 'sem equipamento no corpo');
  h.map.leave(h.game);
});

test('duas pessoas no mesmo aparelho: o local não inicia se um remoto já treina nele; liberado, inicia', () => {
  const h = setupPraca(), e = h.world.byId['PRACA-ACAD-SUPINO'], A = h.DL.PracaAcademia;
  const msgs = []; h.game.toast = (...m) => msgs.push(m);
  const remoto = new h.DL.Actor(h.DL.LOOKS.player, e.ix, e.iy, 'left');
  remoto.treino = 'PRACA-ACAD-SUPINO'; remoto.pose = 'supino1'; remoto.z = 3;
  h.scene.remoteActors.push(remoto);
  const x0 = h.player.x = e.ix, y0 = h.player.y = e.iy; h.tick();
  h.map.use(h.game, e);
  assert.equal(h.game.locked, false, 'não trava o jogador');
  assert.equal(A.publico(), null, 'não começa série');
  assert.equal(h.player.pose ?? null, null);
  assert.equal(h.player.x, x0); assert.equal(h.player.y, y0);
  assert.ok(msgs.some(m => /em uso/i.test(String(m[0])) && m[1] === 'warn'), 'aviso de aparelho em uso: ' + JSON.stringify(msgs));
  // outro aparelho continua livre
  const outro = h.world.byId['PRACA-ACAD-AGACHAMENTO'];
  h.player.x = outro.ix; h.player.y = outro.iy; h.tick(); h.map.use(h.game, outro);
  assert.equal(A.publico(), 'PRACA-ACAD-AGACHAMENTO', 'aparelho livre funciona');
  let t = 0; while (h.game.locked && t < 10) { h.tick(.05); t += .05; }
  // o remoto terminou: o supino fica livre
  remoto.treino = null; remoto.pose = null;
  h.player.x = e.ix; h.player.y = e.iy; h.tick(); h.map.use(h.game, e);
  assert.equal(A.publico(), 'PRACA-ACAD-SUPINO', 'liberado, inicia');
  assert.equal(h.game.locked, true);
  h.map.leave(h.game);
});
