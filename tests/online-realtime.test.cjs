const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const code = fs.readFileSync('assets/js/online/realtimeManager.js', 'utf8');
function setup({ offline = false, ping, session } = {}) {
  let now = 10000, interval, removed = 0;
  const channels = [];
  const documentHandlers = {};
  const document = { visibilityState: 'visible', addEventListener(event, fn) { documentHandlers[event] = fn; } };
  const client = {
    channel(name, config) {
      const handlers = {}, c = { name, config, state: {}, sent: [], tracks: [],
        on(type, filter, fn) { handlers[type + ':' + filter.event] = fn; return c; },
        subscribe(fn) { c.status = fn; return c; },
        track(p) { c.tracks.push(p); return Promise.resolve(); },
        send(p) { c.sent.push(p); return Promise.resolve('ok'); },
        presenceState: () => c.state,
        fire: (type, event, payload) => handlers[type + ':' + event](payload),
      };
      channels.push(c); return c;
    },
    removeChannel() { removed++; return Promise.resolve(); },
  };
  const DL = { Supa: { pronto: session || Promise.resolve(offline ? null : { client, user: { id: 'local' } }) },
    Perfil: { atual: () => ({ apelido: 'local' }) } };
  if (ping) DL.Online = { PingCheck: { escolherPolo: ping } };
  vm.runInNewContext(code, { window: { DL, addEventListener() {} }, document, console,
    Date: { now: () => now }, setInterval(fn) { interval = fn; return 1; }, clearInterval() { interval = null; } });
  return { DL, R: DL.Online.Realtime, channels, document, visibility: () => documentHandlers.visibilitychange(), tick: () => interval && interval(), advance: (n) => { now += n; }, removed: () => removed };
}
const member = (desde, papel = 'jogador', apelido = 'Pessoa') => ({ desde, papel, apelido, look: 'player' });
// Integra??o de remotos com a Scene real: desenho, interpola??o e refreshWorld.
{
  let clock = 1000;
  const callbacks = {}, draws = [];
  const DL = { T: 16, makeSheet: () => ({}), renderFloor: () => ({}), LOOKS: { player: {} },
    Online: { Realtime: { on: (event, fn) => { callbacks[event] = fn; },
      jogadores: () => [{ id: 'a', apelido: '<b>apelido</b>', minha: false }] } } };
  const context = vm.createContext({ window: { DL }, performance: { now: () => clock }, console });
  vm.runInContext(fs.readFileSync('assets/js/engine/scene.js', 'utf8'), context);
  DL.Scene.prototype.resize = function () {};
  const scene = new DL.Scene({ getContext: () => ({}) }, { world: { W: 20, H: 20, items: [] } });
  scene.addPlayer(DL.LOOKS.player, 5, 5);
  vm.runInContext(fs.readFileSync('assets/js/online/jogadores-remotos.js', 'utf8'), context);
  const remote = DL.Online.Remotos;
  remote.conectar(scene);
  callbacks.pos({ id: 'a', x: 20, y: 20, dir: 'right', moving: true, t: 100 });
  const actor = scene.remoteActors[0];
  assert(actor instanceof DL.Actor); assert.equal(actor.look, DL.LOOKS.player); assert(actor.navIgnore);
  clock = 1100;
  callbacks.pos({ id: 'a', x: 40, y: 20, dir: 'right', moving: true, t: 200 });
  clock = 1150; scene.update(0.05); assert.equal(actor.x, 30, 'buffer de 100ms interpola entre pacotes');
  scene.refreshWorld(); assert.equal(scene.drawables.filter((a) => a === actor).length, 1);
  scene.refreshWorld(); assert.equal(scene.drawables.length, 2, 'refresh n?o duplica atores');
  callbacks.pos({ id: 'a', x: 200, y: 20, dir: 'right', moving: true, t: 150 });
  clock = 1200; scene.update(0.05); assert.equal(actor.x, 40, 'pacote antigo ignorado');
  callbacks.pos({ id: 'a', x: 999999, y: 20, dir: 'right', moving: true, t: 300 });
  clock = 1800; scene.update(0.05); assert.equal(actor.x, 40); assert(!actor.moving);
  scene.dpr = 1; scene.worldToScreen = (x, y) => ({ x, y });
  remote.draw({ save() {}, restore() {}, setTransform() {}, strokeText() {}, fillText(t) { draws.push(t); } }, scene);
  assert.equal(draws[0], '<b>apelido</b>', 'apelido desenhado como texto literal no canvas');
  callbacks.saiu({ id: 'a' }); assert.equal(scene.remoteActors.length, 0); assert.equal(scene.drawables.length, 1);
  callbacks.pos({ id: 'a', x: 10, y: 20, dir: 'down', moving: false, t: 400 });
  const next = new DL.Scene({ getContext: () => ({}) }, { world: { W: 20, H: 20, items: [] } });
  remote.conectar(next); assert.equal(scene.remoteActors.length, 0); assert.equal(next.remoteActors.length, 0);
  // O aeroporto usa o mesmo renderizador: balcões, cadeiras e paredes têm drawIso/isoRect.
  // Exercita o render real, em vez de ordenar uma lista artificial só no teste.
  DL.mk = (width, height) => ({ width, height, getContext: () => ({}) });
  vm.runInContext(fs.readFileSync('assets/js/engine/iso.js', 'utf8'), context);
  DL.CHAR = { AX: 8, AY: 32 };
  next.player = null;
  next.canvas.width = next.canvas.height = 640;
  next.S = next.dpr = 1;
  next.o.noBase = true;
  next._isoSt = { src: next.floor, w: next.world, v: next.world.version, W: 20, H: 20,
    floor: { width: 320, height: 320 }, runs: [] };
  const ordem = [];
  next.ctx = new Proxy({ globalAlpha: 1, drawImage(img) { if (img === 'remoto') ordem.push('remoto'); },
    createLinearGradient: () => ({ addColorStop() {} }) }, { get: (o, k) => k in o ? o[k] : () => {} });
  callbacks.pos({ id: 'a', x: 100, y: 80, z: 12, pose: 'sitR', dir: 'down', moving: false, t: 500 });
  const avatar = next.remoteActors[0]; avatar.frame = () => 'remoto';
  clock = 1950; next.update(0.05);
  assert.equal(avatar.z, 12, 'remoto recebe altura z ao sentar');
  assert.equal(avatar.pose, 'sitR', 'remoto recebe pose sitR ao sentar');
  for (const [id, rect, h] of [['BALCAO', [80, 100, 120, 108], 40],
    ['CADEIRA', [90, 100, 110, 108], 22], ['PAREDE', [80, 100, 120, 104], 70]]) {
    next.drawables = [avatar, { kind: 'ap', isoRect: rect, isoH: h, drawIso() { ordem.push(id); } }];
    avatar.y = 80; ordem.length = 0; next.render();
    assert.deepEqual(ordem, ['remoto', id], id + ': remoto atrás');
    avatar.y = 130; ordem.length = 0; next.render();
    assert.deepEqual(ordem, [id, 'remoto'], id + ': remoto à frente');
  }
  console.log('online-remotos: Actor, interpola??o, refresh, nomes, remo??o e troca de cena OK');
}
(async () => {
  // A aba vis?vel assume a simula??o; sem vis?veis a ordem hist?rica permanece.
  {
    const t = setup(), R = t.R;
    await R.entrar('praca'); const c = t.channels[0];
    c.status('SUBSCRIBED');
    assert.equal(c.tracks.at(-1).visivel, true);
    c.state = { antigo: [{ ...member(1, 'polo'), visivel: true }],
      local: [{ ...member(10000), visivel: true }] };
    const hosts = []; R.on('autoridade', (id) => hosts.push(id));
    c.fire('presence', 'sync'); assert.equal(R.autoridade(), 'antigo');
    c.state.antigo[0].visivel = false;
    c.fire('presence', 'sync'); assert.equal(R.autoridade(), 'local');
    assert(R.souAutoridade(), 'cliente vis?vel assume o host oculto');
    c.state.local[0].visivel = false;
    c.fire('presence', 'sync'); assert.equal(R.autoridade(), 'antigo');
    assert.deepEqual(hosts, ['antigo', 'local', 'antigo']);
    delete c.state.local[0].visivel;
    c.fire('presence', 'sync'); assert.equal(R.autoridade(), 'local', 'Presence legado ? vis?vel');
    assert.equal(R.jogadores().find((p) => p.id === 'local').visivel, true);
    for (const visivel of ['true', 1, null, {}]) {
      c.state.invalido = [{ ...member(0, 'polo'), visivel }];
      c.fire('presence', 'sync');
      assert(!R.jogadores().some((p) => p.id === 'invalido'));
    }
    t.document.visibilityState = 'hidden'; t.visibility();
    assert.equal(c.tracks.at(-1).visivel, false);
    t.document.visibilityState = 'visible'; t.visibility();
    assert.equal(c.tracks.at(-1).visivel, true);
    assert.equal(c.tracks.at(-1).desde, 10000, 'retrack mant?m antiguidade');
    c.status('CHANNEL_ERROR'); const n = c.tracks.length;
    t.document.visibilityState = 'hidden'; t.visibility();
    assert.equal(c.tracks.length, n, 'sem assinatura n?o envia Presence');
    c.status('SUBSCRIBED'); assert.equal(c.tracks.at(-1).visivel, false);
    R.sair(); t.visibility(); assert.equal(c.tracks.length, n + 1, 'sa?da remove retrack');
  }

  // Integracao real game -> Realtime -> Presence -> atores da Scene.
  {
    const t = setup(), { DL, R } = t;
    const allowed = ['aeroporto', 'faculdade', 'rua', 'lago', 'datalab', 'faculdade-sala7', 'faculdade-sala4-aula', 'faculdade-coordenacao', 'quadra-futsal'];
    const excluded = ['pista', 'cabine', 'cockpit', 'chegada', 'voo', 'abertura', 'arq-reforma', 'desconhecido'];
    Object.assign(DL, { T: 16, LOOKS: { player: {} }, makeSheet: () => ({}), renderFloor: () => ({}),
      Menu: { aberto: false }, MAPS: {}, buildMap: () => ({ W: 20, H: 20, items: [], portals: [], spawn: { x: 5, y: 5 } }) });
    for (const id of allowed.concat(excluded)) DL.MAPS[id] = { id };
    const classes = new Set();
    const classList = { contains: (v) => classes.has(v), toggle() {} };
    const context = vm.createContext({ window: { DL }, console, performance: { now: () => 1000 },
      document: { body: { classList }, getElementById: () => ({ getContext: () => ({}), classList }), querySelector: () => null } });
    vm.runInContext(fs.readFileSync('assets/js/engine/scene.js', 'utf8'), context);
    DL.Scene.prototype.resize = DL.Scene.prototype.start = DL.Scene.prototype.stop = function () {};
    vm.runInContext(fs.readFileSync('assets/js/online/jogadores-remotos.js', 'utf8'), context);
    const gameSource = fs.readFileSync('assets/js/game.js', 'utf8');
    vm.runInContext(gameSource.slice(0, gameSource.indexOf('  DL.game = game;')) + '  DL.game = game;\n})();', context);
    const game = DL.game;
    game.updateHeldHud = () => {};
    const flush = async () => { await new Promise(setImmediate); };
    for (const id of allowed) {
      assert(R.permitido(id));
      game.loadMap(id); await flush();
      assert.equal(t.channels.at(-1).name, 'venti:global:' + id);
    }
    let c = t.channels.at(-1);
    c.status('SUBSCRIBED'); c.state = { local: [member(10000)], remote: [member(1)] };
    c.fire('presence', 'sync');
    c.fire('broadcast', 'pos', { payload: { id: 'remote', x: 20, y: 20, dir: 'down', moving: false, t: 1 } });
    const oldScene = game.scene;
    assert.equal(oldScene.remoteActors.length, 1);
    DL.Menu.aberto = true;
    game.atualizarOnline();
    assert.equal(oldScene.remoteActors.length, 0, 'abrir menu remove atores remotos');
    assert.equal(R.jogadores().length, 0); assert.equal(R.autoridade(), null);
    const count = t.channels.length;
    for (const id of allowed.filter((id) => id !== 'aeroporto')) {
      assert(!R.permitido(id));
      game.loadMap(id); await flush();
      await R.entrar(id); // Nem uma chamada direta conecta por tras do menu.
    }
    assert.equal(t.channels.length, count);
    game.loadMap('aeroporto'); await flush();
    assert.equal(t.channels.at(-1).name, 'venti:global:aeroporto', 'boot conecta aeroporto por tras do menu');
    assert.equal(t.channels.length, count + 1);
    c = t.channels.at(-1); c.status('SUBSCRIBED');
    R.publicarPosicao(game.player);
    assert.equal(c.sent.length, 0, 'menu nao publica jogador de fundo');
    game.loadMap('datalab'); await flush();
    DL.Menu.aberto = false; game.atualizarOnline(); await flush();
    assert.equal(t.channels.length, count + 2, 'fechar menu reconecta sem trocar mapa');
    game.atualizarOnline(); await flush(); assert.equal(t.channels.length, count + 2, 'nao reconecta a cada quadro');
    for (const id of excluded) {
      const connected = t.channels.length;
      game.loadMap(id); await flush();
      await R.entrar(id);
      assert.equal(t.channels.length, connected, id + ' permanece solo');
      assert.equal(game.scene.remoteActors.length, 0); assert.equal(R.jogadores().length, 0);
    }
    game.loadMap('rua'); await flush(); c = t.channels.at(-1);
    c.status('SUBSCRIBED'); c.state = { remote: [member(1)] }; c.fire('presence', 'sync');
    c.fire('broadcast', 'pos', { payload: { id: 'remote', x: 20, y: 20, dir: 'down', moving: false, t: 2 } });
    const rua = game.scene;
    game.loadMap('cockpit'); await flush();
    assert.equal(rua.remoteActors.length, 0, 'sair do mapa interativo remove remotos da cena antiga');
    c.fire('broadcast', 'pos', { payload: { id: 'remote', x: 21, y: 20, dir: 'down', moving: false, t: 3 } });
    assert.equal(game.scene.remoteActors.length, 0, 'callback antigo nao repovoa cockpit');
    game.loadMap('faculdade'); await flush();
    assert.equal(t.channels.at(-1).name, 'venti:global:faculdade');
    // Transições repetidas aeroporto <-> rua descartam atores e callbacks antigos.
    for (const id of ['aeroporto', 'rua', 'aeroporto']) {
      const anterior = t.channels.at(-1), scAnterior = game.scene, removidos = t.removed();
      game.loadMap(id); await flush();
      assert.equal(t.removed(), removidos + 1, 'remove canal ao trocar mapa');
      assert.equal(t.channels.at(-1).name, 'venti:global:' + id);
      anterior.fire('broadcast', 'pos', { payload: { id: 'remote', x: 30, y: 40, dir: 'down', moving: true, t: 50 } });
      assert.equal(game.scene.remoteActors.length, 0, 'callbacks anteriores não criam atores no mapa novo');
      c = t.channels.at(-1); c.status('SUBSCRIBED');
      c.state = { remote: [member(1)] }; c.fire('presence', 'sync');
      c.fire('broadcast', 'pos', { payload: { id: 'remote', x: 20, y: 30, dir: 'down', moving: false, t: 1 } });
      assert.equal(game.scene.remoteActors.length, 1, 'primeiro pacote do mapa novo não herda timestamp anterior');
      assert.equal(scAnterior.remoteActors.length, 0);
    }
    // O update do aeroporto pode iniciar a cutscene/esconder o jogador no mesmo quadro.
    game.scene.moveActor = () => {};
    game.scene.screenDir = () => ({ x: 0, y: 0 });
    game.scene.mapW = game.scene.mapH = 320;
    c = t.channels.at(-1);
    game.map.update = () => { game.player.hidden = true; };
    game.step(0.016);
    assert.equal(c.sent.length, 0, 'não publica posição antes de descobrir hidden no update');
    assert.equal(game.scene.remoteActors.length, 0, 'hidden desliga canal e limpa remotos');
    game.map.update = null; game.player.hidden = false;
    game.atualizarOnline(); await flush();
    c = t.channels.at(-1); c.status('SUBSCRIBED');
    game.map.update = () => { classes.add('in-cutscene'); };
    game.step(0.016);
    assert.equal(c.sent.length, 0, 'cutscene não publica mesmo com personagem visível');
    const duranteCena = t.channels.length;
    game.atualizarOnline(); await flush();
    assert.equal(t.channels.length, duranteCena, 'cutscene permanece solo');
    classes.delete('in-cutscene'); game.map.update = null;
    game.atualizarOnline(); await flush();
    assert.equal(t.channels.at(-1).name, 'venti:global:aeroporto', 'fim da cutscene reconecta aeroporto');
    R.sair();
    console.log('online-mapas: lista exata, menu, desconexao, limpeza e reconexao OK');
  }
  // O menu pode abrir enquanto a escolha do polo esta pendente.
  {
    let resolvePing;
    const t = setup({ ping: () => new Promise((resolve) => { resolvePing = resolve; }) });
    const pending = t.R.entrar('rua'); await new Promise(setImmediate);
    t.DL.Menu = { aberto: true }; resolvePing(null); await pending;
    assert.equal(t.channels.length, 0, 'menu bloqueia conexao pendente');
  }
  const t = setup(), R = t.R;
  await R.entrar('rua');
  const c = t.channels[0];
  assert.equal(c.name, 'venti:global:rua');
  assert.deepEqual(JSON.parse(JSON.stringify(c.config)), { config: { presence: { key: 'local' }, broadcast: { self: false } } });
  c.status('SUBSCRIBED');
  assert.equal(c.tracks[0].desde, 10000);
  const hosts = [], entered = [], left = [], positions = [], states = [];
  R.on('autoridade', (id) => hosts.push(id));
  R.on('entrou', (p) => entered.push(p.id)); R.on('saiu', (p) => left.push(p.id));
  R.on('pos', (p) => positions.push(p)); R.on('estado', (p) => states.push(p));
  c.state = { local: [member(10000)], b: [member(3)], a: [member(3)], z: [member(1)] };
  c.fire('presence', 'sync'); assert.equal(R.autoridade(), 'z', 'mais antigo vence');
  delete c.state.z; c.fire('presence', 'leave'); assert.equal(R.autoridade(), 'a', 'desempate por id');
  c.state.polo = [member(20000, 'polo')]; c.fire('presence', 'join');
  assert.equal(R.autoridade(), 'polo', 'polo vence');
  delete c.state.polo; c.fire('presence', 'leave');
  assert.equal(R.autoridade(), 'a', 'sucessão sem reconectar'); assert.equal(t.channels.length, 1);
  assert(left.includes('polo')); assert(entered.includes('a'));
  c.state.bad = [member(NaN)]; c.state.evil = [member(1, 'admin')];
  c.state.long = [member(99999, 'jogador', '<img onerror=evil>texto longo')];
  c.state.badlook = [{ ...member(0), look: 'other' }];
  c.state.badtime = [member('1')];
  c.fire('presence', 'sync');
  assert(!R.jogadores().some((p) => ['bad', 'evil', 'badlook', 'badtime'].includes(p.id)));
  assert.equal(R.jogadores().find((p) => p.id === 'long').apelido.length, 18);
  const pos = { id: 'a', x: 1, y: 2, dir: 'down', moving: true, t: 1 };
  c.fire('broadcast', 'pos', { payload: pos }); assert.equal(positions.length, 1);
  for (const invalid of [{ x: NaN }, { x: '2' }, { y: Infinity }, { x: 1e10 }, { dir: 'invalid' },
    { moving: 'true' }, { t: -1 }, { t: '1' }, { id: 'unknown' }, { id: 'local' }]) {
    c.fire('broadcast', 'pos', { payload: { ...pos, ...invalid } });
  }
  assert.equal(positions.length, 1, 'posição inválida recusada');
  c.fire('broadcast', 'estado', { payload: { id: 'b', jogadores: ['a'], t: 1 } });
  c.fire('broadcast', 'estado', { payload: { id: 'a', jogadores: ['unknown'], t: 1 } });
  c.fire('broadcast', 'estado', { payload: { id: 'a', jogadores: ['a'], t: NaN } });
  assert.equal(states.length, 0);
  c.fire('broadcast', 'estado', { payload: { id: 'a', jogadores: ['a'], t: 1 } }); assert.equal(states.length, 1);
  t.tick(); assert.equal(c.sent.length, 0, 'não autoridade não envia estado');
  c.state = { local: [member(10000)] }; c.fire('presence', 'sync');
  assert(R.souAutoridade()); t.tick(); assert.equal(c.sent[0].event, 'estado');
  const actor = { x: 2, y: 3, dir: 'left', moving: false };
  actor.hidden = true; R.publicarPosicao(actor); assert.equal(c.sent.length, 1, 'hidden não publica nem em chamada direta');
  actor.hidden = false;
  R.publicarPosicao(actor); R.publicarPosicao(actor); assert.equal(c.sent.length, 2);
  t.advance(99); actor.x++; R.publicarPosicao(actor); assert.equal(c.sent.length, 2);
  t.advance(1); R.publicarPosicao(actor); assert.equal(c.sent.length, 3);
  t.advance(1999); R.publicarPosicao(actor); assert.equal(c.sent.length, 3);
  t.advance(1); R.publicarPosicao(actor); assert.equal(c.sent.length, 4, 'heartbeat parado');
  const copy = R.jogadores(); copy[0].desde = 0; assert.equal(R.jogadores()[0].desde, 10000);
  const stop = R.on('pos', () => { throw Error('listener removido'); }); stop();
  await R.entrar('faculdade'); assert.equal(t.removed(), 1); assert.equal(R.jogadores().length, 0);
  c.fire('presence', 'sync'); assert.equal(R.jogadores().length, 0, 'callback de canal antigo ignorado');
  R.sair(); assert.equal(R.autoridade(), null); assert(!R.souAutoridade());
  const offline = setup({ offline: true }); await offline.R.entrar('rua'); assert.equal(offline.channels.length, 0);
  const polo = setup({ ping: async () => ({ polo: 'São Paulo' }) });
  await polo.R.entrar('aeroporto'); assert.equal(polo.channels[0].name, 'venti:São Paulo:aeroporto');
  assert.equal(polo.R.sala(), 'São Paulo:aeroporto');
  polo.R.sair(); assert.equal(polo.R.sala(), null);
  const fallback = setup({ ping: async () => null }); await fallback.R.entrar('rua');
  assert.equal(fallback.channels[0].name, 'venti:global:rua'); fallback.R.sair();
  let resolve;
  const race = setup({ session: new Promise((r) => { resolve = r; }) });
  const pending = race.R.entrar('rua'); race.R.sair();
  resolve({ client: {}, user: { id: 'local' } }); await pending; assert.equal(race.channels.length, 0);
  // Digitação usa o canal da sala, limita true (inclusive alternância) e para sem atraso.
  {
    const t = setup(), eventos = [];
    t.R.on('digitando', (p) => eventos.push({ ...p }));
    t.R.publicarDigitando(true); assert.equal(eventos.length, 0, 'sem canal não há estado local');
    await t.R.entrar('aeroporto'); const c = t.channels[0];
    t.R.publicarDigitando(true); t.R.publicarDigitando(true);
    assert.equal(eventos.length, 1); assert.equal(eventos[0].minha, true);
    assert.equal(c.sent.length, 0, 'aguarda assinatura para enviar');
    c.status('SUBSCRIBED'); assert.equal(c.sent.length, 1);
    assert.deepEqual(JSON.parse(JSON.stringify(c.sent[0])), {
      type: 'broadcast', event: 'digitando', payload: { userId: 'local', digitando: true },
    });
    for (let i = 0; i < 100; i++) t.R.publicarDigitando(true);
    t.advance(1499); t.R.publicarDigitando(true); assert.equal(c.sent.length, 1);
    t.advance(1); t.R.publicarDigitando(true); assert.equal(c.sent.length, 2, 'keep-alive em 1,5s');
    assert.equal(eventos.length, 1, 'keep-alive não duplica balão local');
    t.R.publicarDigitando(false); t.R.publicarDigitando(false); assert.equal(c.sent.length, 3);
    for (let i = 0; i < 100; i++) { t.R.publicarDigitando(true); t.R.publicarDigitando(false); }
    assert.equal(c.sent.length, 3, 'alternar não burla limite de rede');
    for (const v of ['true', null, {}, 1]) t.R.publicarDigitando(v);
    assert.equal(c.sent.length, 3);
    t.advance(1500); t.R.publicarDigitando(true); assert.equal(c.sent.length, 4);
    c.status('CHANNEL_ERROR'); c.status('SUBSCRIBED');
    assert.equal(c.sent.length, 5, 'reconexão repõe estado ainda ativo');
    await t.R.entrar('rua');
    assert.equal(c.sent.at(-1).payload.digitando, false, 'saída avisa false no canal antigo');
    assert.equal(eventos.at(-1).digitando, false);
    const nova = t.channels.at(-1); nova.status('SUBSCRIBED');
    assert.equal(nova.sent.length, 0, 'não herda true da sala anterior');
    t.R.sair();
  }
  // Broadcast recebido só aceita boolean e membro do Presence, com limite por membro.
  {
    const t = setup(), eventos = [];
    await t.R.entrar('aeroporto'); const c = t.channels[0];
    c.status('SUBSCRIBED'); c.state = { local: [member(10000)], outro: [member(1)] };
    c.fire('presence', 'sync'); t.R.on('digitando', (p) => eventos.push({ ...p }));
    const enviar = (payload) => c.fire('broadcast', 'digitando', { payload });
    const p = { userId: 'outro', digitando: true };
    for (const invalido of [null, {}, { ...p, userId: 'intruso' }, { ...p, userId: 3 },
      { ...p, userId: 'local' }, { ...p, digitando: 'true' }, { ...p, digitando: 1 }]) enviar(invalido);
    assert.equal(eventos.length, 0);
    enviar(p); assert.deepEqual(eventos, [{ userId: 'outro', digitando: true, minha: false }]);
    for (let i = 0; i < 100; i++) enviar(p);
    assert.equal(eventos.length, 1);
    enviar({ ...p, digitando: false }); assert.equal(eventos.at(-1).digitando, false);
    enviar(p); assert.equal(eventos.length, 2, 'true rápido depois de false também é bloqueado');
    t.advance(1500); enviar(p); assert.equal(eventos.length, 3);
    delete c.state.outro; c.fire('presence', 'leave'); enviar(p); assert.equal(eventos.length, 3);
    c.state.outro = [member(2)]; c.fire('presence', 'join'); enviar(p);
    assert.equal(eventos.length, 4, 'reentrada começa sem estado herdado');
    await t.R.entrar('rua'); const n = eventos.length; enviar(p);
    assert.equal(eventos.length, n, 'callback antigo não vaza para sala nova');
    t.R.sair();
  }
  // ChatSala consome a sala real e os mesmos joins do Presence, inclusive o meu.
  {
    const t = setup({ ping: async () => ({ polo: 'polo-x' }) }), eventos = [], mensagens = [];
    vm.runInNewContext(fs.readFileSync('assets/js/chat-sala.js', 'utf8'), { window: { DL: t.DL, addEventListener() {} }, console, setTimeout, clearTimeout });
    const chat = t.DL.ChatSala;
    chat.on('sala', (p) => eventos.push(p.sala)); chat.on('mensagem', (m) => mensagens.push(m));
    await t.R.entrar('aeroporto'); await new Promise(setImmediate);
    assert.equal(chat.sala(), 'polo-x:aeroporto');
    const c = t.channels.find((c) => c.name === 'venti:polo-x:aeroporto');
    c.status('SUBSCRIBED'); c.state = { local: [member(10000)], outro: [member(1, 'jogador', 'Outro')] };
    c.fire('presence', 'sync'); c.fire('presence', 'sync');
    assert.equal(mensagens.length, 2, 'sync repetido não duplica avisos de entrada');
    assert(mensagens.every((m) => m.tipo === 'sistema' && m.sala === chat.sala()));
    assert(mensagens.some((m) => m.userId === 'local' && m.minha));
    const digitando = []; chat.on('digitando', (p) => digitando.push({ ...p }));
    chat.digitando(true);
    c.fire('broadcast', 'digitando', { payload: { userId: 'outro', digitando: true } });
    assert.equal(digitando.length, 2); assert(digitando[0].minha); assert(!digitando[1].minha);
    delete c.state.outro; c.fire('presence', 'leave');
    assert.equal(digitando.at(-1).digitando, false, 'Presence limpa estado remoto no ChatSala real');
    await t.R.entrar('rua'); await new Promise(setImmediate);
    assert.equal(chat.sala(), 'polo-x:rua'); assert.equal(t.removed(), 1, 'remove somente o canal compartilhado antigo');
    assert.equal(digitando.at(-1).digitando, false); assert(digitando.at(-1).minha);
    t.R.sair();
    assert.equal(chat.sala(), null);
    assert.deepEqual(eventos, ['polo-x:aeroporto', null, 'polo-x:rua', null]);
  }
  {
    const t = setup(), { DL, R } = t;
    vm.runInNewContext(fs.readFileSync('assets/js/academico.js', 'utf8'), { window: { DL }, setTimeout, console });
    await DL.Academico.pronto;
    DL.Academico.carregar({ id: 'local', user_metadata: { curso: 'ads', periodo: 4 } });
    await R.entrar('rua'); const c = t.channels.at(-1); c.status('SUBSCRIBED');
    assert.equal(c.tracks.at(-1).curso, 'ads'); assert.equal(c.tracks.at(-1).periodo, 4);
    const updates = []; R.on('atualizou', (p) => updates.push(p));
    c.state = { local: [{ ...member(10000), curso: 'ads', periodo: 4 }],
      outro: [{ ...member(1), curso: 'engenharia-civil', periodo: 2, email: 'privado@example.com' }] };
    c.fire('presence', 'sync');
    const pessoa = R.jogadores().find((p) => p.id === 'outro');
    assert.equal(pessoa.periodo, 2); assert.equal(pessoa.email, undefined);
    c.state.outro[0].periodo = 11; c.fire('presence', 'sync');
    assert.equal(updates.at(-1).curso, null, 'Presence inválido cai no badge padrão');
    DL.Academico.carregar({ id: 'local', user_metadata: { curso: 'farmacia', periodo: 10 } });
    assert.equal(c.tracks.at(-1).curso, 'farmacia'); assert.equal(c.tracks.at(-1).periodo, 10);
    assert.equal(c.tracks.at(-1).desde, 10000, 'editar tag mantém a ordem do Presence');
    R.sair();
  }
  { // (avatar online) o visual personalizado viaja na presence: publicado ao salvar, validado ao receber
    const t = setup(), R = t.R, DL = t.DL;
    const base = { skin: '#f2c8a0', hair: '#1a1210', hairStyle: 'short', shirt: '#2f3a4d', pants: '#1b1f27', shoes: '#2b2f38' };
    DL.LOOKS = { player: base };
    DL.Avatar = { lista: () => [{ id: 'player' }, { id: 'marina' }], atual: () => 'player', look: () => base };
    const store = {};
    vm.runInNewContext(fs.readFileSync('assets/js/avatar-editor.js', 'utf8'), { window: { DL },
      localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; } } });
    const E = DL.AvatarEditor;
    E.carregar(null);
    await R.entrar('rua'); const c = t.channels.at(-1); c.status('SUBSCRIBED');
    assert.equal(c.tracks.at(-1).av, undefined, 'sem personalização não envia av');
    const antesSalvar = c.tracks.length;
    await E.salvar('player', { shirt: '#e75480', outerwear: 'puffer', outerwearColor: '#a0c3ec' });
    assert.equal(c.tracks.length, antesSalvar + 1, 'salvar gera 1 track');
    R.atualizarAvatar(); // o USER_UPDATED do Auth (avatar.js carregar -> aplicar) re-publica o mesmo visual
    assert.equal(c.tracks.length, antesSalvar + 1, 'track idêntico é pulado: salvar gera 1 track só');
    const av = c.tracks.at(-1).av;
    assert.equal(av.outerwear, 'puffer'); assert.equal(av.shirt, '#e75480', 'salvar no editor re-publica a presence');
    assert(Object.keys(av).every((k) => E.CHAVES.includes(k)), 'av só leva chaves do editor');
    assert.equal(c.tracks.at(-1).desde, 10000);
    const updates = []; R.on('atualizou', (p) => updates.push(p));
    c.state = { local: [{ ...member(10000), skin: 'player', av }],
      outro: [{ ...member(1), skin: 'player', av: { shirt: '#E75480', outerwear: 'college', hairStyle: 'afro', glasses: true } }] };
    c.fire('presence', 'sync');
    const outro = () => R.jogadores().find((p) => p.id === 'outro');
    assert.equal(outro().av.shirt, '#e75480', 'cor normalizada'); assert.equal(outro().av.outerwear, 'college');
    assert.equal(outro().av.pants, base.pants, 'o resto vem do catálogo da skin');
    assert.equal(R.jogadores().find((p) => p.id === 'local').av.outerwear, 'puffer', 'o próprio av ida e volta');
    c.state.outro[0].av = { shirt: '#e75480', outerwear: 'trench' }; c.fire('presence', 'sync');
    assert.equal(updates.at(-1).id, 'outro'); assert.equal(updates.at(-1).av.outerwear, 'trench', 'mudar av emite atualizou');
    const n = updates.length; c.fire('presence', 'sync');
    assert.equal(updates.length, n, 'av igual não emite de novo');
    for (const ruim of [{ shirt: 'red' }, { outerwear: 'armadura' }, { shirt: '#fff000', sprite: 'data:image/png' },
      { glasses: 'sim' }, { hairStyle: 'cap' }, ['#fff000'], 'puffer', {}, { shirt: '#fff000', __lookGetter__: 1 },
      { shirt: '#fff000', outerwear: 'puffer' + ' '.repeat(3000) }, // av gigante (> 2 KB): descartado antes do sanitizar
      { shirt: '#fff000', topStyle: 'x'.repeat(33) }]) {               // texto acima de 32 caracteres
      c.state.outro[0].av = ruim; c.fire('presence', 'sync');
      assert.equal(outro().av, null, 'av malicioso descartado: ' + JSON.stringify(ruim));
      assert.equal(outro().skin, 'player', 'o jogador continua visível com a skin do catálogo');
    }
    R.sair();
  }
  // Sincronização de pose sentada e altura z (e sanitização de valores inválidos)
  {
    const { R, channels, advance } = setup();
    await R.entrar('faculdade');
    const c = channels[0]; c.status('SUBSCRIBED');
    c.state = { local: [member(10000)], outro: [member(1)] }; c.fire('presence', 'sync');
    const actor = { x: 100, y: 200, z: 12, pose: 'sitR', dir: 'down', moving: false };
    R.publicarPosicao(actor);
    assert.equal(c.sent.at(-1).payload.z, 12);
    assert.equal(c.sent.at(-1).payload.pose, 'sitR');
    advance(150);
    actor.z = 0; actor.pose = null;
    R.publicarPosicao(actor);
    assert.equal(c.sent.at(-1).payload.z, 0);
    assert.equal(c.sent.at(-1).payload.pose, null);
    const posRecebidas = []; R.on('pos', (p) => posRecebidas.push(p));
    c.fire('broadcast', 'pos', { payload: { id: 'outro', x: 50, y: 60, z: 999, pose: 'hacked', dir: 'down', moving: false, t: 10000 } });
    assert.equal(posRecebidas.at(-1).z, 0, 'z fora do intervalo é zerado');
    assert.equal(posRecebidas.at(-1).pose, null, 'pose arbitrária é descartada');
    R.sair();
  }
  console.log('online-realtime: eleição, sucessão, validação, throttle, solo, tags acadêmicas, avatar online e ciclo de canais OK');
})().catch((e) => { console.error(e); process.exitCode = 1; });
