'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const criarDom = require('./helpers/ui-dom.cjs');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', 'assets/js', p), 'utf8');
function setup() {
  let now = 100000;
  const peers = [], sent = [];
  const presence = (id) => ({ apelido: id, look: 'player', papel: 'jogador', desde: id === 'host' ? 1 : 2 });
  async function add(id) {
    const channels = [], callbacks = new Map();
    const client = { channel(name) {
      const handlers = new Map();
      const c = { name, state: {}, removed: false,
        on(type, filter, fn) { handlers.set(type + ':' + filter.event, fn); return c; },
        subscribe(fn) { c.status = fn; return c; },
        track: async () => {}, presenceState: () => c.state,
        async send(p) {
          sent.push({ id, packet: JSON.parse(JSON.stringify(p)) });
          for (const peer of peers) for (const other of peer.channels) {
            if (other !== c && !other.removed && other.name === c.name) other.fire('broadcast', p.event, { payload: p.payload });
          }
          return 'ok';
        },
        fire(type, event, p) { handlers.get(type + ':' + event)?.(p); },
      };
      channels.push(c); return c;
    }, removeChannel(c) { c.removed = true; return Promise.resolve('ok'); } };
    const DL = { Supa: { pronto: Promise.resolve({ client, user: { id } }) }, Perfil: { atual: () => ({ apelido: id }) } };
    const context = vm.createContext({ window: { DL, addEventListener(name, cb) { callbacks.set(name, cb); } },
      Date: { now: () => now }, console, setInterval: () => 1, clearInterval() {} });
    for (const file of ['online/realtimeManager.js', 'minigames/streetball-logica.js', 'online/streetball-rede.js', 'minigames/quadra-volei-logica.js', 'online/quadra-volei-rede.js', 'minigames/quadra-futebol-logica.js', 'online/quadra-futebol-rede.js']) {
      vm.runInContext(read(file), context, { filename: file });
    }
    const received = { comandos: [], estados: [], autoridades: [] }, R = DL.Online.Realtime;
    const session = DL.Online.QuadraFutebol.criar({ comando: (p) => received.comandos.push(p),
      estado: (p) => received.estados.push(p), autoridade: (p) => received.autoridades.push(p) });
    const peer = { id, DL, R, channels, session, received, pagehide: () => callbacks.get('pagehide')(),
      mount() {
        const dom = criarDom(), noop = () => {};
        let framesBuilt = 0;
        const drawing = new Proxy({}, { get: (target, key) => key in target ? target[key] : noop });
        dom.El.prototype.getContext = () => drawing;
        dom.document.addEventListener = noop;
        context.document = dom.document;
        Object.assign(DL, { T: 16, R: noop, LOOKS: { player: {} },
          makeSheet: () => Object.fromEntries(['up', 'down', 'left', 'right'].map((d) => [d,
            { idle: { width: 22, height: 31 }, walk: Array(4).fill({ width: 22, height: 31 }) }])),
          charFrame: () => { framesBuilt++; return { width: 22, height: 31 }; }, isoKit: { isoT: noop } });
        vm.runInContext(read('engine/scene.js'), context);
        vm.runInContext(read('minigames/quadra-futebol.js'), context);
        const player = new DL.Actor(DL.LOOKS.player, 400, 400, 'down');
        const game = { player, locked: false, keys: new Set(), toast: noop,
          scene: { drawables: [player], remoteActors: [], world: { items: [] } }, world: { items: [] } };
        DL.game = game;
        DL.QuadraFutebol.enter(game);
        return Object.assign(peer, { SB: DL.QuadraFutebol, game, dom, framesBuilt: () => framesBuilt,
          mountScreen() {
            const frames = new Map(); let frameId = 0;
            context.window.document = dom.document;
            context.window.requestAnimationFrame = fn => { frames.set(++frameId, fn); return frameId; };
            context.window.cancelAnimationFrame = id => frames.delete(id);
            context.window.removeEventListener = noop;
            context.window.getComputedStyle = () => ({ position: 'relative' });
            context.setTimeout = () => ++frameId; context.clearTimeout = noop;
            dom.document.removeEventListener = noop;
            drawing.createLinearGradient = () => ({ addColorStop: noop });
            drawing.createRadialGradient = () => ({ addColorStop: noop });
            drawing.measureText = text => ({ width: String(text).length * 6 });
            for (const file of ['minigames/futebol-campo3d.js', 'minigames/futebol-partida.js',
              'minigames/futebol-praca-ui.js', 'minigames/futebol-praca.js']) vm.runInContext(read(file), context, { filename: file });
            DL.FutebolPraca.enter(game);
            peer.renderFrame = () => {
              const pending = [...frames.values()]; frames.clear();
              for (const fn of pending) fn(now);
            };
            return peer;
          }, key(code, type = 'keydown') {
          const ev = { code, type, repeat: false, preventDefault: noop };
          if (type === 'keyup') callbacks.get('keyup')?.(ev);
          else DL.QuadraFutebol.key(ev);
        } });
      } };
    peers.push(peer);
    await R.entrar('praca'); channels.at(-1).status('SUBSCRIBED'); sync();
    return peer;
  }
  function sync(ids = peers.map((p) => p.id)) {
    for (const p of peers) {
      const c = p.channels.at(-1);
      c.state = Object.fromEntries(ids.map((id) => [id, [presence(id)]]));
      c.fire('presence', 'sync');
    }
  }
  return { add, sync, sent, advance: (t) => { now += t; } };
}
const spot = (spot = 'A1') => ({ tipo: 'spot', spot, acao: 'entrar' });
function fila(p) { return { tipo: 'fila', v: 1, fila: p.DL.QuadraFutebolLogica.novaFila() }; }
function partida(p) {
  const L = p.DL.QuadraFutebolLogica;
  return { tipo: 'partida', v: 1, seq: 1,
    snap: L.instantaneo(L.criarPartida({ times: { A: ['host'], B: ['guest'] } })), eventos: [] };
}
test('futebol: comandos locais/remotos chegam somente à autoridade, uma vez e com validação', async () => {
  const h = setup(), host = await h.add('host'), guest = await h.add('guest');
  assert.equal(host.session.souAutoridade(), true);
  assert.equal(guest.session.souAutoridade(), false);
  assert.equal(host.session.enviar(spot()), true);
  assert.equal(guest.session.enviar(spot('B1')), true);
  assert.equal(host.received.comandos.length, 2);
  assert.equal(host.received.comandos[1].id, 'guest');
  assert.equal(guest.received.comandos.length, 0);
  const p = h.sent.at(-1).packet.payload;
  host.channels.at(-1).fire('broadcast', 'quadra_futebol', { payload: p });
  assert.equal(host.received.comandos.length, 2, 'replay ignored');
  assert.equal(guest.session.enviar(spot('A4')), false);
  assert.equal(guest.session.enviar({ tipo: 'placar', A: 11 }), false);
  host.channels.at(-1).fire('broadcast', 'quadra_futebol', { payload: { ...p, id: 'outsider', seq: p.seq + 1 } });
  assert.equal(host.received.comandos.length, 2, 'non-member ignored');
});
test('futebol: snapshots, fila e eventos vêm do host; espectadores recebem estado atual', async () => {
  const h = setup(), host = await h.add('host'), guest = await h.add('guest');
  assert.equal(guest.session.publicar(fila(guest)), false);
  assert.equal(host.session.publicar(fila(host)), true);
  assert.equal(host.session.publicar(partida(host)), true, 'queue and match can publish in the same tick');
  assert.deepEqual(guest.received.estados.map((p) => p.estado.tipo), ['fila', 'partida']);
  const spectator = await h.add('spectator');
  assert.equal(spectator.session.pedirEstado(), true);
  assert.equal(spectator.received.estados.length, 2);
  assert.equal(spectator.session.pedirEstado(), false, 'requests throttled');
  const count = guest.received.estados.length;
  const critical = partida(host); critical.seq++;
  critical.eventos = [{ tipo: 'gol', time: 'A', id: 'host' }];
  assert.equal(host.session.publicar(critical), true, 'critical events bypass normal snapshot interval');
  assert.equal(guest.received.estados.length, count + 1);
  const bad = partida(host); bad.eventos = [{ tipo: 'script', texto: '<script>' }];
  assert.equal(host.session.publicar(bad), false);
  const p = h.sent.at(-1).packet.payload;
  guest.channels.at(-1).fire('broadcast', 'quadra_futebol', { payload: { ...p, id: 'guest', seq: p.seq + 1 } });
  assert.equal(guest.received.estados.length, count + 1, 'non-authority state rejected');
});
test('futebol: frequência limitada, saída/troca de sala e fechamento descartam callbacks antigos', async () => {
  const h = setup(), host = await h.add('host'), guest = await h.add('guest');
  for (let i = 0; i < 80; i++) guest.session.enviar(spot('B1'));
  assert.equal(host.received.comandos.length, 40);
  h.advance(1001); assert.equal(guest.session.enviar(spot('B2')), true);
  assert.equal(host.received.comandos.length, 41);
  const old = host.channels.at(-1), p = h.sent.at(-1).packet.payload;
  await host.R.entrar('rua');
  old.fire('broadcast', 'quadra_futebol', { payload: { ...p, seq: p.seq + 1 } });
  assert.equal(host.received.comandos.length, 41);
  assert.equal(host.session.enviar(spot()), false);
  guest.session.fechar(); assert.equal(guest.session.enviar(spot()), false);
  guest.pagehide(); assert.equal(guest.R.sala(), null);
});
test('futebol: eleição do novo host invalida estado anterior e pacotes grandes/inválidos', async () => {
  const h = setup(), host = await h.add('host'), guest = await h.add('guest');
  const previous = partida(host); host.session.publicar(previous);
  h.sync(['guest']);
  assert.equal(guest.session.souAutoridade(), true);
  assert.equal(guest.received.autoridades.at(-1), 'guest');
  const before = guest.received.estados.length;
  guest.channels.at(-1).fire('broadcast', 'quadra_futebol', { payload: h.sent.at(-1).packet.payload });
  assert.equal(guest.received.estados.length, before);
  const wire = guest.DL.Online.QuadraFutebol;
  const base = { v: 1, id: 'guest', sala: 'global:praca', seq: 1, tipo: 'comando', dados: spot() };
  assert.ok(wire.validarPacote(base));
  for (const bad of [{ ...base, sala: 'global:rua' }, { ...base, seq: Infinity },
    { ...base, dados: { ...spot(), junk: 'x'.repeat(25000) } }]) assert.equal(wire.validarPacote(bad), null);
});

test('futebol: encerrar limpa snapshot antigo para novos espectadores e sair chega ao host', async () => {
  const h = setup(), host = await h.add('host'), guest = await h.add('guest');
  host.session.publicar(partida(host));
  assert.equal(guest.session.enviar({ tipo: 'sair' }), true);
  assert.equal(host.received.comandos.at(-1).comando.tipo, 'sair');
  assert.equal(host.session.publicar({ tipo: 'encerrar', v: 1, motivo: 'abandono' }), true);
  const spectator = await h.add('spectator');
  spectator.session.pedirEstado();
  assert.equal(spectator.received.estados.length, 1);
  assert.equal(spectator.received.estados[0].estado.tipo, 'encerrar');
  assert.equal(host.session.publicar({ tipo: 'encerrar', v: 1, motivo: 'html' }), false);
});

test('futebol: queda de conexão desabilita comandos até nova assinatura', async () => {
  const h = setup(), host = await h.add('host'), guest = await h.add('guest');
  guest.channels.at(-1).status('CHANNEL_ERROR');
  assert.equal(guest.R.conectado(), false);
  assert.equal(guest.session.enviar(spot()), false);
  guest.channels.at(-1).status('SUBSCRIBED');
  assert.equal(guest.R.conectado(), true);
  assert.equal(guest.session.enviar(spot()), true);
  assert.equal(host.received.comandos.length, 1);
});

test('futebol: valida todos os eventos, entradas e limites do protocolo', async () => {
  const h = setup(), host = await h.add('host'), guest = await h.add('guest');
  assert.equal(guest.session.enviar({ tipo: 'entrada', seq: 1, e: {
    mx: 1, my: 0, correr: true, chute: true, passe: false, lancar: false,
    corte: false, elastico: false, conter: false,
  } }), true);
  assert.equal(host.received.comandos.at(-1).comando.e.chute, true);
  const events = [
    { tipo: 'inicio' }, { tipo: 'passe', id: 'host', para: 'guest', alto: true },
    { tipo: 'passe', id: 'host', para: null, alto: false },
    { tipo: 'chute', id: 'host', medidor: 0.8, verde: true },
    { tipo: 'drible', id: 'host', golpe: 'corte' },
    { tipo: 'drible', id: 'host', golpe: 'elastico' },
    { tipo: 'desarme', id: 'host', de: 'guest', golpe: 'bote' },
    { tipo: 'desarme', id: 'host', de: 'guest', golpe: 'carrinho' },
    { tipo: 'carrinho', id: 'host' }, { tipo: 'defesa', time: 'A', de: 'guest' },
    { tipo: 'defesa', time: 'B', de: null }, { tipo: 'trave', golpe: 'trave' },
    { tipo: 'trave', golpe: 'travessao' }, { tipo: 'alambrado' },
    { tipo: 'gol', time: 'A', id: 'host' }, { tipo: 'gol', time: 'B', id: null },
    { tipo: 'ouro' }, { tipo: 'fim', vencedor: 'A' },
  ];
  const state = partida(host);
  for (const e of events) {
    assert.equal(host.session.publicar({ ...state, eventos: [{ ...e, junk: 'discard' }] }), true);
    assert.deepEqual(JSON.parse(JSON.stringify(guest.received.estados.at(-1).estado.eventos)), [e]);
  }
  for (const bad of [
    { tipo: 'passe', id: 'host', para: 'guest', alto: 1 },
    { tipo: 'chute', id: 'host', medidor: 2, verde: true },
    { tipo: 'chute', id: 'host', medidor: null, verde: true },
    { tipo: 'drible', id: 'host', golpe: 'script' },
    { tipo: 'desarme', id: 'host', de: '<script>', golpe: 'bote' },
    { tipo: 'defesa', time: 'C', de: null }, { tipo: 'trave', golpe: 'rede' },
    { tipo: 'gol', time: 'A' }, { tipo: 'fim', vencedor: null }, { tipo: 'saque' },
  ]) assert.equal(host.session.publicar({ ...state, eventos: [bad] }), false);
  assert.equal(host.session.publicar({ ...state, eventos: events.slice(0, 17) }), false);
  const bad = partida(host); bad.snap.g = [];
  assert.equal(host.session.publicar(bad), false, 'goalkeepers must be included in snapshots');
});

test('futebol, volei e basquete: canais e limites de frequencia independentes', async () => {
  const h = setup(), host = await h.add('host'), guest = await h.add('guest');
  for (const sport of ['Streetball', 'QuadraVolei']) {
    const received = [];
    const a = host.DL.Online[sport].criar({ comando: p => received.push(p) });
    const b = guest.DL.Online[sport].criar();
    for (let i = 0; i < 40; i++) assert.equal(b.enviar(spot()), true);
    assert.equal(b.enviar(spot()), false);
    assert.equal(received.length, 40);
    assert.equal(host.received.comandos.length, 0);
    a.fechar(); b.fechar();
  }
  assert.equal(guest.session.enviar(spot('B1')), true);
  assert.equal(host.received.comandos.length, 1);
  assert.equal(host.session.publicar(partida(host)), true);
  assert.equal(guest.received.estados.length, 1);
});

test('futebol: estado 3v3 transmite goleiros, posse, velocidade e vitoria no gol de ouro', async () => {
  const h = setup(), host = await h.add('host'), guest = await h.add('guest');
  const L = host.DL.QuadraFutebolLogica, clientL = guest.DL.QuadraFutebolLogica;
  const game = L.criarPartida({ times: { A: ['host', 'a2', 'a3'], B: ['guest', 'b2', 'b3'] } });
  for (let i = 0; i < 100; i++) L.passo(game, {}, 1 / 60);
  let seq = 0, client = null;
  function publish(events = []) {
    h.advance(70);
    assert.equal(host.session.publicar({ tipo: 'partida', v: 1, seq: ++seq,
      snap: L.instantaneo(game), eventos: events }), true);
    const data = guest.received.estados.at(-1).estado;
    client = clientL.aplicarInstantaneo(client, data.snap);
    assert.equal(client.espectador, true);
    assert.equal(Object.keys(client.jogadores).length, 6);
    assert.deepEqual(JSON.parse(JSON.stringify(clientL.instantaneo(client))), JSON.parse(JSON.stringify(data.snap)));
  }
  publish();
  assert.equal(client.bola.dono, game.bola.dono);
  // A slow ball at the keeper's feet is held and synchronized to the spectator.
  Object.assign(game.bola, { x: game.goleiros.A.x, y: game.goleiros.A.y,
    z: 0, vx: 0, vy: 0, vz: 0, dono: null, modo: 'solta', chute: null });
  publish(L.passo(game, {}, 1 / 60));
  assert.equal(client.goleiros.A.segura, true);
  assert.equal(client.bola.modo, 'goleiro');
  game.relogio = 0.01;
  const overtime = L.passo(game, {}, 1 / 60);
  assert.ok(overtime.some(e => e.tipo === 'ouro'));
  publish(overtime);
  assert.equal(client.ouro, true);
  Object.assign(game.bola, { x: 56, y: game.quadra.h - 1, z: 2,
    vx: 0, vy: 160, vz: 0, dono: null, modo: 'solta', ultimo: 'host', chute: null });
  game.goleiros.A.segura = false;
  const goal = L.passo(game, {}, 1 / 60);
  assert.ok(goal.some(e => e.tipo === 'gol' && e.time === 'A'));
  assert.ok(goal.some(e => e.tipo === 'fim' && e.vencedor === 'A'));
  publish(goal);
  assert.equal(client.fase, 'fim');
  assert.equal(client.vencedor, 'A');
  assert.equal(client.placar.A, 1);
});


test('futebol integrado: dois runtimes entram nos spots, jogam e encerram por abandono', async () => {
  const h = setup(), host = (await h.add('host')).mount(), guest = (await h.add('guest')).mount();
  h.sync();
  Object.assign(host.game.player, host.SB.SPOT_POS.A1);
  Object.assign(guest.game.player, guest.SB.SPOT_POS.B1);
  function tick(frames) {
    for (let i = 0; i < frames; i++) {
      h.advance(17); host.SB.update(host.game, 1 / 60); guest.SB.update(guest.game, 1 / 60);
    }
  }
  tick(510); // five-second queue countdown, preparation and a ready-to-play snapshot
  assert.equal(host.SB.emQuadra(), true, 'host joined the balanced match');
  assert.equal(guest.SB.emQuadra(), true, 'guest received the host match snapshot');
  assert.equal(host.game.locked, true);
  assert.equal(guest.game.locked, true);
  const actors = host.game.scene.drawables.filter((a) => a.futebolActor);
  assert.equal(actors.length, 2, 'match actors join scene depth sorting');
  assert.ok(actors.every((a) => a instanceof host.DL.Actor && a.navIgnore));
  actors[0].futebolAnim = 'defense_stance';
  const beforeFrames = host.framesBuilt();
  for (let i = 0; i < 20; i++) actors[0].frame();
  assert.ok(host.framesBuilt() - beforeFrames <= 1, 'animation poses reuse their rasterized frames');
  host.key('Space'); tick(30); host.key('Space', 'keyup'); tick(12);
  const snapshots = h.sent.filter((p) => p.id === 'host' && p.packet.payload?.dados?.tipo === 'partida');
  assert.ok(snapshots.some((p) => p.packet.payload.dados.eventos.some((e) => e.tipo === 'chute')),
    'release event passes through the real runtime, transport and simulation: ' + JSON.stringify({
      last: snapshots.at(-1)?.packet.payload.dados,
      events: snapshots.flatMap((p) => p.packet.payload.dados.eventos),
    }));
  guest.key('Escape'); tick(240);
  assert.equal(host.SB.emPartida(), false);
  assert.equal(guest.SB.emPartida(), false);
  assert.equal(host.game.locked, false);
  assert.equal(guest.game.locked, false);
  host.SB.leave(); guest.SB.leave();
  assert.equal(host.game.scene.drawables.some((a) => a.futebolActor), false, 'leaving removes depth-sorted match actors');
});

test('futebol integrado: autoridade espectadora encerra partida após desconexão de participante', async () => {
  const h = setup(), host = (await h.add('host')).mount();
  const a = (await h.add('guest')).mount(), b = (await h.add('other')).mount();
  h.sync();
  Object.assign(a.game.player, a.SB.SPOT_POS.A1);
  Object.assign(b.game.player, b.SB.SPOT_POS.B1);
  function tick(frames) {
    for (let i = 0; i < frames; i++) {
      h.advance(17); for (const p of [host, a, b]) p.SB.update(p.game, 1 / 60);
    }
  }
  tick(510);
  assert.equal(host.SB.emPartida(), true);
  assert.equal(host.SB.emQuadra(), false, 'authority can watch while other players compete');
  assert.equal(a.SB.emQuadra(), true);
  assert.equal(b.SB.emQuadra(), true);
  a.R.sair(); h.sync(['host', 'other']); tick(240);
  assert.equal(host.SB.emPartida(), false);
  assert.equal(b.SB.emPartida(), false);
  assert.equal(b.game.locked, false);
  for (const p of [host, a, b]) p.SB.leave();
});

test('futebol integrado: troca de host cancela checkpoint visual e libera os jogadores', async () => {
  const h = setup(), host = (await h.add('host')).mount(), guest = (await h.add('guest')).mount();
  h.sync();
  Object.assign(host.game.player, host.SB.SPOT_POS.A1);
  Object.assign(guest.game.player, guest.SB.SPOT_POS.B1);
  for (let i = 0; i < 510; i++) {
    h.advance(17); host.SB.update(host.game, 1 / 60); guest.SB.update(guest.game, 1 / 60);
  }
  assert.equal(guest.SB.emQuadra(), true);
  host.R.sair(); h.sync(['guest']);
  assert.equal(guest.session.souAutoridade(), true);
  assert.equal(guest.SB.emPartida(), false, 'a rendering snapshot cannot become a physics checkpoint');
  assert.equal(guest.game.locked, false);
  host.SB.leave(); guest.SB.leave();
});


function matchScreen(peer) {
  const screen = { opened: 0, closed: 0, source: null };
  peer.DL.FutebolPraca = {
    abrirOnline({ meuId, fonte }) { assert.equal(meuId, peer.id); screen.opened++; screen.source = fonte; return true; },
    fecharOnline() { screen.closed++; },
    emPartida: () => screen.opened > screen.closed,
  };
  return screen;
}

test('futebol online: tela recebe somente humanos, mantem simulacao e transmite bordas curtas', async () => {
  const h = setup(), host = (await h.add('host')).mount(), guest = (await h.add('guest')).mount();
  const screens = [matchScreen(host), matchScreen(guest)];
  h.sync();
  Object.assign(host.game.player, host.SB.SPOT_POS.A1);
  Object.assign(guest.game.player, guest.SB.SPOT_POS.B1);
  function tick(n) {
    for (let i = 0; i < n; i++) {
      h.advance(17); host.SB.update(host.game, 1 / 60); guest.SB.update(guest.game, 1 / 60);
    }
  }
  tick(510);
  for (const s of screens) {
    assert.equal(s.opened, 1);
    assert.equal(s.closed, 0);
    assert.equal(Object.keys(s.source.estado().partida.jogadores).sort().join(','), 'guest,host');
    assert.equal(typeof s.source.nome('guest'), 'string');
  }
  const before = screens[0].source.estado().partida.t;
  const neutral = { mx: 0, my: 0, correr: false, chute: false, passe: false, lancar: false, corte: false, elastico: false, conter: false };
  // A tap lasting one rendering frame must survive until the 20Hz send.
  screens[1].source.enviar({ ...neutral, passe: true });
  screens[1].source.enviar(neutral);
  tick(6);
  const inputs = h.sent.filter(p => p.id === 'guest' && p.packet.payload?.dados?.tipo === 'entrada');
  assert.ok(inputs.some(p => p.packet.payload.dados.e.passe));
  assert.equal(inputs.at(-1).packet.payload.dados.e.passe, false);
  assert.ok(screens[0].source.estado().partida.t > before, 'screen cannot pause the network runtime');
  assert.ok(screens[1].source.estado().prev, 'guest exposes previous expanded snapshot');
  assert.ok(screens[1].source.estado().k >= 0 && screens[1].source.estado().k <= 1);
  // The host consumes an edge once even when several physics steps run in a frame.
  const logic = host.DL.QuadraFutebolLogica, seen = [];
  host.DL.QuadraFutebolLogica = { ...logic, passo(e, inputs, dt) {
    seen.push(inputs.host.passe); return logic.passo(e, inputs, dt);
  } };
  screens[0].source.enviar({ ...neutral, passe: true });
  h.advance(100); host.SB.update(host.game, 0.1);
  assert.equal(seen.filter(Boolean).length, 1);
  assert.ok(seen.length >= 5);
  // Leaving one screen propagates abandonment to the other, then closes both.
  const staleSource = screens[1].source;
  staleSource.sair();
  assert.equal(screens[1].closed, 1);
  tick(240);
  assert.equal(screens[0].closed, 1);
  assert.equal(host.game.locked, false);
  assert.equal(guest.game.locked, false);
  staleSource.enviar({ ...neutral, mx: 1 });
  staleSource.sair();
  host.SB.leave(); guest.SB.leave();
  assert.equal(screens[0].closed, 1);
});

test('futebol online: perda de conexao fecha tela e libera controles imediatamente', async () => {
  const h = setup(), host = (await h.add('host')).mount(), guest = (await h.add('guest')).mount();
  const screen = matchScreen(guest);
  h.sync();
  Object.assign(host.game.player, host.SB.SPOT_POS.A1);
  Object.assign(guest.game.player, guest.SB.SPOT_POS.B1);
  for (let i = 0; i < 510; i++) {
    h.advance(17); host.SB.update(host.game, 1 / 60); guest.SB.update(guest.game, 1 / 60);
  }
  assert.equal(screen.opened, 1);
  guest.channels.at(-1).status('CHANNEL_ERROR');
  assert.equal(screen.closed, 1);
  assert.equal(guest.game.locked, false);
  assert.equal(guest.SB.emPartida(), false);
  host.SB.leave(); guest.SB.leave();
});


for (const size of [2, 3]) test(`futebol online: fila ${size}v${size} inicia somente humanos e encerra na troca de host`, async () => {
  const h = setup(), peers = [];
  for (const id of ['host', 'guest', 'other', 'fourth', 'fifth', 'sixth'].slice(0, size * 2)) peers.push((await h.add(id)).mount());
  const screens = peers.map(matchScreen);
  h.sync();
  peers.forEach((p, i) => Object.assign(p.game.player, p.SB.SPOT_POS[(i < size ? 'A' : 'B') + (i % size + 1)]));
  for (let i = 0; i < 510; i++) {
    h.advance(17);
    for (const p of peers) p.SB.update(p.game, 1 / 60);
  }
  const expected = peers.map(p => p.id).sort().join(',');
  for (const s of screens) {
    assert.equal(s.opened, 1);
    const e = s.source.estado().partida;
    assert.equal(Object.keys(e.jogadores).sort().join(','), expected);
    assert.equal(e.times.A.length, size);
    assert.equal(e.times.B.length, size);
  }
  peers[0].R.sair(); h.sync(peers.slice(1).map(p => p.id));
  for (let i = 1; i < peers.length; i++) {
    assert.equal(screens[i].closed, 1);
    assert.equal(peers[i].SB.emPartida(), false);
    assert.equal(peers[i].game.locked, false);
  }
  for (const p of peers) p.SB.leave();
});


test('futebol online completo: runtime, tela, HUD e camera reais usam a mesma partida e restauram controles', async () => {
  const h = setup(), host = (await h.add('host')).mount().mountScreen();
  const guest = (await h.add('guest')).mount().mountScreen();
  h.sync();
  Object.assign(host.game.player, host.SB.SPOT_POS.A1);
  Object.assign(guest.game.player, guest.SB.SPOT_POS.B1);
  function tick(n) {
    for (let i = 0; i < n; i++) {
      h.advance(17);
      for (const p of [host, guest]) {
        p.SB.update(p.game, 1 / 60);
        p.DL.FutebolPraca.update(p.game, 1 / 60);
        p.renderFrame();
      }
    }
  }
  tick(510);
  for (const p of [host, guest]) {
    assert.equal(p.DL.FutebolPraca.emPartida(), true);
    assert.equal(p.DL.FutebolPartida.getState().running, true);
    assert.equal(p.game.locked, true);
    assert.ok(p.dom.document.querySelector('.futebol-partida-canvas'));
    assert.ok(p.dom.document.querySelector('.fp-ui'));
  }
  const before = guest.DL.FutebolPartida.getState().timeLeft;
  guest.DL.FutebolPartida.input.move(1, 0);
  tick(20);
  assert.ok(guest.DL.FutebolPartida.getState().timeLeft < before);
  assert.ok(h.sent.some(p => p.id === 'guest' && p.packet.payload?.dados?.tipo === 'entrada' &&
    Math.abs(p.packet.payload.dados.e.mx) + Math.abs(p.packet.payload.dados.e.my) > 0));
  guest.channels.at(-1).status('CHANNEL_ERROR');
  assert.equal(guest.DL.FutebolPraca.emPartida(), false);
  assert.equal(guest.game.locked, false);
  assert.equal(guest.dom.document.body.classList.contains('futebol-ativo'), false);
  assert.equal(guest.dom.document.querySelector('.futebol-partida-canvas'), null);
  for (const p of [host, guest]) { p.SB.leave(); p.DL.FutebolPraca.leave(p.game); }
  assert.equal(host.game.locked, false);
});
