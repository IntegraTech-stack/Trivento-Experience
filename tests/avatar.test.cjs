const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = (name) => fs.readFileSync('assets/js/' + name, 'utf8');
const flush = async () => { await new Promise(setImmediate); await new Promise((r) => setTimeout(r, 0)); };
function setup({ user = { id: 'local', user_metadata: {} }, offline = false, cache, blockedStorage = false } = {}) {
  const storage = new Map(cache ? [['venti-avatar', JSON.stringify(cache)]] : []);
  const calls = [], channels = [], sheets = new Map();
  let currentUser = user, updateError = null;
  const authCallbacks = new Set(); // Auth real admite vários módulos assinantes.
  const client = {
    auth: {
      onAuthStateChange(fn) { authCallbacks.add(fn); return { data: { subscription: { unsubscribe: () => authCallbacks.delete(fn) } } }; },
      async getSession() { return { data: { session: currentUser && { user: currentUser } } }; },
      async updateUser(payload) {
        calls.push(payload);
        if (updateError) return { error: updateError };
        currentUser = Object.assign({}, currentUser, { user_metadata: Object.assign({}, currentUser.user_metadata, payload.data) });
        return { data: { user: currentUser } };
      },
    },
    channel(name, options) {
      const callbacks = {}, c = { name, options, state: {}, tracks: [],
        on(type, filter, fn) { callbacks[type + ':' + filter.event] = fn; return c; },
        subscribe(fn) { c.status = fn; return c; },
        track(p) { c.tracks.push(p); return Promise.resolve(); },
        send() { return Promise.resolve(); },
        presenceState() { return c.state; },
        sync() { callbacks['presence:sync'](); },
        pos(payload) { callbacks['broadcast:pos']({ payload }); },
      };
      channels.push(c); return c;
    },
    removeChannel: async () => {},
  };
  const DL = { T: 16, Supa: { pronto: Promise.resolve(offline ? null : { client, user }) },
    Perfil: { atual: () => ({ apelido: 'Local' }) },
    makeSheet(look) {
      if (!sheets.has(look)) sheets.set(look, Object.fromEntries(['down', 'left', 'right', 'up'].map((dir) =>
        [dir, { idle: { width: 22, height: 31, look, dir } }])));
      return sheets.get(look);
    },
  };
  const context = vm.createContext({ window: { DL, addEventListener() {} }, console, setTimeout,
    setInterval: () => 1, clearInterval() {}, performance: { now: () => 1000 },
    document: { getElementById: () => ({ getContext: () => ({}) }), querySelector: () => null },
    localStorage: {
      getItem(key) { if (blockedStorage) throw Error('blocked'); return storage.get(key) || null; },
      setItem(key, value) { if (blockedStorage) throw Error('blocked'); storage.set(key, value); },
      removeItem(key) { if (blockedStorage) throw Error('blocked'); storage.delete(key); },
    },
  });
  for (const name of ['engine/world.js', 'engine/scene.js', 'atleticas.js', 'avatar.js', 'online/realtimeManager.js', 'online/jogadores-remotos.js']) vm.runInContext(read(name), context);
  DL.renderFloor = () => ({}); DL.Scene.prototype.resize = function () {};
  function scene() {
    const sc = new DL.Scene({ getContext: () => ({}) }, { world: { W: 20, H: 20, items: [] } });
    sc.addPlayer(DL.Avatar.look(DL.Avatar.atual()), 10, 20, 'left');
    DL.game = { scene: sc, player: sc.player };
    DL.Online.Remotos.conectar(sc);
    return sc;
  }
  return { context, DL, A: DL.Avatar, R: DL.Online.Realtime, storage, calls, channels, scene,
    user: () => currentUser, fail(error) { updateError = error; },
    auth(event, next) { currentUser = next; for (const fn of authCallbacks) fn(event, next ? { user: next } : null); } };
}
const member = (skin) => ({ apelido: 'Remoto', look: 'player', papel: 'jogador', desde: 1, skin });
(async () => {
  const t = setup(); await flush(); const { A, DL, R } = t;
  assert.deepEqual(Object.keys(A).sort(), ['lista', 'atual', 'look', 'meuLook', 'reaplicar', 'desenharPreview', 'desenharRetrato', 'aplicar', 'salvar', 'carregar', 'resetar'].sort());
  const list = A.lista(); assert(list.length >= 6 && list.length <= 10);
  assert.equal(new Set(list.map((s) => s.id)).size, list.length);
  assert.equal(A.atual(), 'player');
  for (const { id, nome } of list) {
    assert.equal(typeof nome, 'string'); const look = A.look(id);
    for (const key of ['skin', 'hair', 'shirt', 'pants', 'shoes']) assert.match(look[key], /^#[0-9a-f]{6}$/i);
    assert(Object.isFrozen(look)); assert.equal(A.look(id), look, 'looks estaveis para cache de sprites');
  }
  list[0].id = 'evil'; assert.equal(A.lista()[0].id, 'player');
  for (const invalid of ['__proto__', 'constructor', '<img>', '', null, {}, { skin: '#000000' }]) {
    assert.equal(A.look(invalid), A.look('player')); A.aplicar(invalid); assert.equal(A.atual(), 'player');
    await assert.rejects(A.salvar(invalid), /Avatar/);
  }
  assert.equal(t.calls.length, 0);
  const sc = t.scene(), p = sc.player;
  p.pose = 'sitR'; p.z = 8; p.dist = 13; p._poseCache = new Map([['old', {}]]);
  A.aplicar('julia'); assert.equal(p.look, A.look('julia')); assert.equal(p.sheet, DL.makeSheet(A.look('julia')));
  assert.equal(p._poseCache, null); assert.equal(p.x, 10); assert.equal(p.y, 20);
  assert.equal(p.dir, 'left'); assert.equal(p.pose, 'sitR'); assert.equal(p.z, 8); assert.equal(p.dist, 13);
  t.scene(); assert.equal(DL.game.player.look, A.look('julia'));
  const images = [];
  const canvas = { width: 110, height: 155, getContext: () => ({ save() {}, restore() {}, setTransform() {}, clearRect() {},
    drawImage(frame, x, y, w, h) { images.push({ frame, x, y, w, h }); } }) };
  for (const dir of ['down', 'left', 'right', 'up']) A.desenharPreview(canvas, 'marina', dir);
  assert.equal(images.length, 4);
  for (const [i, dir] of ['down', 'left', 'right', 'up'].entries()) {
    assert.equal(images[i].frame.dir, dir); assert.equal(images[i].frame.look, A.look('marina'));
    assert.equal(images[i].w, 110); assert.equal(images[i].h, 155);
  }
  const recortes = [];
  const retratoContext = { save() {}, restore() {}, setTransform() {}, clearRect() {},
    drawImage(...args) { recortes.push(args); } };
  const retrato = { width: 48, height: 45, getContext: () => retratoContext };
  A.desenharRetrato(retrato, 'marina');
  assert.equal(recortes[0][0].look, A.look('marina'));
  assert.equal(recortes[0][0].dir, 'down');
  assert.deepEqual(recortes[0].slice(1), [3, 1, 16, 15, 0, 0, 48, 45]);
  assert.equal(retratoContext.imageSmoothingEnabled, false);
  let hudSkin = null;
  DL.PerfilPainel = { atualizar() { hudSkin = A.atual(); } };
  await A.salvar('rafael'); assert.equal(t.calls[0].data.skin, 'rafael'); assert.equal(A.atual(), 'rafael');
  assert.equal(hudSkin, 'rafael', 'HUD acompanha o avatar aplicado');
  assert.equal(JSON.parse(t.storage.get('venti-avatar')).userId, 'local');
  assert.equal(JSON.parse(t.storage.get('venti-avatar')).skin, 'rafael');
  t.fail(new Error('rede')); await assert.rejects(A.salvar('bia'), /rede/);
  assert.equal(A.atual(), 'bia'); assert.equal(JSON.parse(t.storage.get('venti-avatar')).skin, 'bia'); t.fail(null);
  A.carregar({ id: 'local', user_metadata: { skin: 'theo' } }); assert.equal(A.atual(), 'theo', 'Auth tem prioridade');
  A.carregar({ id: 'local', user_metadata: { skin: 'INVALID' } }); assert.equal(A.atual(), 'theo', 'fallback ao cache da conta');
  A.carregar({ id: 'outra', user_metadata: {} }); assert.equal(A.atual(), 'player', 'nao herda cache de outra conta');
  t.auth('SIGNED_IN', { id: 'local', user_metadata: { skin: 'aurora' } }); await flush(); assert.equal(A.atual(), 'aurora');
  await R.entrar('rua'); const c = t.channels[0]; c.status('SUBSCRIBED');
  assert.equal(c.tracks[0].skin, 'aurora'); const since = c.tracks[0].desde;
  await A.salvar('marina'); assert.equal(c.tracks.at(-1).skin, 'marina'); assert.equal(c.tracks.at(-1).desde, since);
  assert.equal(t.channels.length, 1, 'trocar skin nao reconecta canal');
  c.state = { remote: [member('rafael')] }; c.sync();
  c.pos({ id: 'remote', x: 30, y: 40, dir: 'up', moving: false, t: 1 });
  const remote = DL.game.scene.remoteActors[0]; assert.equal(remote.look, A.look('rafael'));
  remote._poseCache = new Map([['old', {}]]);
  c.state.remote = [member('bia')]; c.sync();
  assert.equal(remote.look, A.look('bia'), 'Presence muda skin sem esperar pacote pos');
  assert.equal(remote.sheet, DL.makeSheet(A.look('bia'))); assert.equal(remote._poseCache, null);
  assert.equal(remote.x, 30); assert.equal(remote.y, 40); assert.equal(remote.dir, 'up');
  c.state.remote = [member({ shirt: 'evil' })]; c.sync();
  assert.equal(R.jogadores()[0].skin, 'player'); assert.equal(remote.look, A.look('player'));
  c.state.remote = [member('__proto__')]; c.sync(); assert.equal(remote.look, A.look('player'));
  // atléticas: a camisa vestida chega pelo Presence (só ids do catálogo; o número vem da conta do outro)
  const At = DL.Atleticas;
  c.state.remote = [{ ...member('rafael'), atletica: 'mare', camisa: true }]; c.sync();
  assert.equal(remote.look, A.look('rafael', 'mare', At.numero('remote')), 'os outros veem a camisa da atlética');
  assert.equal(remote.look.camisa.n, At.numero('remote'));
  assert.equal(R.jogadores()[0].atletica, 'mare');
  c.state.remote = [{ ...member('rafael'), atletica: 'inventada', camisa: true }]; c.sync();
  assert.equal(remote.look, A.look('rafael')); assert.equal(R.jogadores()[0].atletica, null);
  c.state.remote = [{ ...member('rafael'), atletica: 'mare', camisa: false }]; c.sync();
  assert.equal(remote.look, A.look('rafael'), 'filiado com a camisa guardada usa a roupa da skin');
  const skinAntes = A.atual();
  await At.filiar('selva'); await flush();
  assert.equal(c.tracks.at(-1).atletica, 'selva'); assert.equal(c.tracks.at(-1).camisa, true);
  assert.equal(DL.game.player.look, A.meuLook()); assert.equal(DL.game.player.look.camisa.n, At.numero('local'));
  assert.equal(A.atual(), skinAntes, 'vestir a camisa não troca a skin escolhida');
  await At.sair(); await flush();
  assert.equal(DL.game.player.look, A.look(A.atual())); assert.equal(c.tracks.at(-1).atletica, null);
  t.auth('SIGNED_OUT', null); await flush(); assert.equal(A.atual(), 'player'); assert(!t.storage.has('venti-avatar'));
  R.sair();
  const restored = setup({ user: { id: 'local', user_metadata: {} }, cache: { userId: 'local', skin: 'caio' } });
  await flush(); assert.equal(restored.A.atual(), 'caio', 'carga inicial preserva cache da conta');
  const metadata = setup({ user: { id: 'local', user_metadata: { skin: 'julia' } }, cache: { userId: 'local', skin: 'caio' } });
  await flush(); assert.equal(metadata.A.atual(), 'julia');
  const solo = setup({ offline: true, cache: { skin: 'bia', userId: null } }); await flush();
  assert.equal(solo.A.atual(), 'bia'); await solo.A.salvar('theo'); assert.equal(solo.calls.length, 0);
  const blocked = setup({ offline: true, blockedStorage: true }); await blocked.A.salvar('aurora'); assert.equal(blocked.A.atual(), 'aurora');
  // loadMap real usa a escolha atual, inclusive depois de atravessar outros mapas.
  const maps = setup({ offline: true }); await flush();
  const source = read('game.js');
  vm.runInContext(source.slice(0, source.indexOf('  DL.game = game;')) + '  DL.game = game;\n})();', maps.context);
  maps.DL.Scene.prototype.start = maps.DL.Scene.prototype.stop = function () {};
  maps.DL.game.updateHeldHud = () => {};
  for (const id of ['rua', 'voo', 'faculdade']) maps.DL.registerMap({ id, tiles: ['....', '....'], items: [] });
  maps.A.aplicar('julia');
  for (const id of ['rua', 'voo', 'faculdade']) {
    maps.DL.game.loadMap(id); assert.equal(maps.DL.game.player.look, maps.A.look('julia'));
  }
  maps.DL.Online.Realtime.sair();
  const pending = setup(); await flush(); const saving = pending.A.salvar('bia'); pending.A.resetar();
  await assert.rejects(saving, /conta/); assert.equal(pending.calls.length, 0, 'logout cancela gravacao pendente');
  console.log('avatar: catalogo, whitelist, preview, Auth/cache, logout, Presence e troca remota OK');
})().catch((e) => { console.error(e); process.exitCode = 1; });
