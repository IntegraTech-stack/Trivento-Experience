const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function setup(offline = false) {
  let now = 100000, serial = 0;
  const timers = new Map(), channels = [], draws = [];
  const client = {
    channel(name) {
      const handlers = {};
      const c = { name, sent: [], state: {},
        on(type, filter, fn) { handlers[type + ':' + filter.event] = fn; return c; },
        subscribe(fn) { c.status = fn; }, track() { return Promise.resolve(); },
        send(p) { c.sent.push(p); return Promise.resolve('ok'); },
        presenceState() { return c.state; },
        fire(type, event, p) { handlers[type + ':' + event](p); },
      };
      channels.push(c); return c;
    },
    removeChannel() { return Promise.resolve('ok'); },
    // Qualquer tentativa de persistir emotes faz o teste falhar.
    from() { throw Error('Emotes devem usar exclusivamente Broadcast'); },
  };
  const DL = { T: 16, LOOKS: { player: {} }, renderFloor: () => ({}),
    charFrame: (_look, dir, pose) => dir + ':' + pose,
    makeSheet: () => Object.fromEntries(['up', 'down', 'left', 'right'].map(dir =>
      [dir, { idle: dir + ':idle', blink: dir + ':blink', walk: [dir + ':walk'] }])),
    Supa: { pronto: Promise.resolve(offline ? null : { client, user: { id: 'eu' } }) },
  };
  const context = vm.createContext({ window: { DL, addEventListener() {} }, console,
    Date: { now: () => now }, performance: { now: () => now },
    setTimeout(fn, ms) { const id = ++serial; timers.set(id, { fn, at: now + ms }); return id; },
    clearTimeout(id) { timers.delete(id); }, setInterval() { return 1; }, clearInterval() {},
  });
  for (const path of ['engine/scene.js', 'online/realtimeManager.js', 'online/jogadores-remotos.js',
    'emotes/emotes-logica.js', 'emotes/emotes-render.js']) {
    vm.runInContext(fs.readFileSync('assets/js/' + path, 'utf8'), context);
  }
  DL.Scene.prototype.resize = function () {};
  const scene = new DL.Scene({ getContext: () => ({}) }, { world: { W: 20, H: 20, items: [] } });
  scene.addPlayer(DL.LOOKS.player, 5, 5);
  scene.S = scene.dpr = 1;
  scene.worldToScreen = (x, y, z) => ({ x, y: y - z });
  DL.Online.Remotos.conectar(scene);
  const g = new Proxy({ fillText(text) { draws.push(text); } }, {
    get: (o, k) => k in o ? o[k] : () => {},
  });
  return { DL, scene, channels, draws, g, now: () => now,
    advance(ms) {
      now += ms;
      for (const [id, timer] of timers) if (timer.at <= now) { timers.delete(id); timer.fn(); }
    },
  };
}
const member = { apelido: 'Pessoa', look: 'player', papel: 'jogador', desde: 1 };

(async () => {
  const t = setup(), { DL, scene } = t, E = DL.Emotes, R = DL.Online.Realtime;
  await R.entrar('rua');
  const c = t.channels[0]; c.status('SUBSCRIBED');
  assert.equal(c.name, 'venti:global:rua');
  c.state = { eu: [member], outro: [member], terceiro: [member] }; c.fire('presence', 'sync');
  const incoming = [];
  R.on('player_emote', p => incoming.push(p));
  const send = p => c.fire('broadcast', 'player_emote', { payload: p });
  const packet = (emote, id = 'outro') => ({ id, emote, t: t.now() });
  const pos = moving => c.fire('broadcast', 'pos', { payload: {
    id: 'outro', x: 30, y: 40, dir: 'down', moving, t: t.now(),
  } });
  pos(false);
  scene.update(0.016);
  const remote = DL.Online.Remotos.lista(scene)[0][1];
  assert(remote instanceof DL.Actor);
  send(packet('danca_pop')); scene.update(0.016);
  assert.equal(E.estado('outro').emote.id, 'danca_pop');
  assert.equal(remote.frame(), 'down:danceA', 'Broadcast modifica o sprite identificado por userId');
  assert.equal(scene.player._emoFrame, null, 'emote remoto nao altera o jogador local');
  DL.EmotesRender.draw(t.g, scene);
  assert(t.draws.some(v => v === '♪' || v === '♫'), 'danca remota emite notas musicais');
  t.advance(101); pos(true); t.advance(100); scene.update(0.016);
  assert(remote.moving); assert.equal(E.estado('outro'), null);
  assert.equal(remote._emoFrame, null, 'andar cancela a pose remota no mesmo update');

  t.advance(1000);
  send(packet('coracao')); scene.update(0.016); DL.EmotesRender.draw(t.g, scene);
  assert(t.draws.includes('❤️'), 'reacao remota desenha o icone no balao');
  assert(E.estado('outro'), 'reacoes continuam enquanto o jogador anda');
  t.advance(2500); scene.update(0.016); assert.equal(E.estado('outro'), null);

  const valid = packet('giro'), count = incoming.length;
  for (const invalid of [null, {}, { ...valid, id: 'eu' }, { ...valid, id: 'intruso' },
    { ...valid, emote: 'invalido' }, { ...valid, emote: {} }, { ...valid, t: '1' },
    { ...valid, t: NaN }, { ...valid, t: -1 }, { ...valid, t: t.now() + 5001 },
    { ...valid, t: t.now() - 30001 }]) send(invalid);
  assert.equal(incoming.length, count);
  send(valid);
  for (let i = 0; i < 100; i++) send(valid);
  assert.equal(incoming.length, count + 1, 'spam e repeticao bloqueados');
  send(packet('sentar', 'terceiro'));
  assert.equal(incoming.length, count + 2, 'limite independente por remetente');
  send(packet(null)); assert.equal(E.estado('outro'), null);
  send(valid); assert.equal(incoming.length, count + 3, 'cancelamento nao reinicia cooldown');
  t.advance(1000); send(packet('giro'));
  send({ ...valid, emote: null }); assert(E.estado('outro'), 'cancelamento antigo ignorado');

  assert(E.disparar('giro').ok); scene.update(0.016);
  assert.equal(c.sent.at(-1).event, 'player_emote');
  assert.equal(c.sent.at(-1).payload.id, 'eu');
  assert.equal(c.sent.at(-1).payload.emote, 'giro');
  assert.equal(E.disparar('acenar').motivo, 'cooldown');
  scene.player.moving = true; scene.update(0.016);
  assert.equal(E.estado(), null); assert.equal(c.sent.at(-1).payload.emote, null);
  const sent = c.sent.length;
  for (let i = 0; i < 100; i++) R.publicarEmote('giro');
  assert.equal(c.sent.length, sent);
  delete c.state.outro; c.fire('presence', 'leave');
  assert.equal(E.estado('outro'), null); assert.equal(scene.remoteActors.length, 0);
  const received = incoming.length;
  await R.entrar('lago');
  assert.equal(E.estado('terceiro'), null);
  send(packet('giro')); assert.equal(incoming.length, received, 'callback da sala anterior ignorado');
  assert.equal(t.channels.at(-1).name, 'venti:global:lago'); R.sair();

  const solo = setup(true), soloE = solo.DL.Emotes;
  await solo.DL.Online.Realtime.entrar('rua'); assert.equal(solo.channels.length, 0);
  assert.equal(soloE.CATALOGO.length, 15);
  for (const emote of soloE.CATALOGO) {
    assert(soloE.disparar(emote.id).ok); solo.scene.update(0.016);
    solo.DL.EmotesRender.draw(solo.g, solo.scene);
    assert.equal(soloE.estado().emote.id, emote.id);
    solo.advance(emote.duracaoMs + 1);
    assert.equal(!!soloE.estado(), emote.loop, 'duracao/loop de ' + emote.id);
    soloE.cancelar();
  }
  console.log('emotes-online: Broadcast -> Actor/render/particulas/balao, movimento, validacao, cooldown, replay, salas e 15 emotes solo OK');
})().catch(e => { console.error(e); process.exitCode = 1; });
