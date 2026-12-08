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
    for (const file of ['online/realtimeManager.js', 'minigames/streetball-logica.js', 'online/streetball-rede.js', 'minigames/quadra-volei-logica.js', 'online/quadra-volei-rede.js']) {
      vm.runInContext(read(file), context, { filename: file });
    }
    const received = { comandos: [], estados: [], autoridades: [] }, R = DL.Online.Realtime;
    const session = DL.Online.QuadraVolei.criar({ comando: (p) => received.comandos.push(p),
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
        vm.runInContext(read('minigames/quadra-volei.js'), context);
        const player = new DL.Actor(DL.LOOKS.player, 400, 400, 'down');
        const game = { player, locked: false, keys: new Set(), toast: noop,
          scene: { drawables: [player], remoteActors: [], world: { items: [] } }, world: { items: [] } };
        DL.game = game;
        DL.QuadraVolei.enter(game);
        return Object.assign(peer, { SB: DL.QuadraVolei, game, dom, framesBuilt: () => framesBuilt, key(code, type = 'keydown') {
          const ev = { code, type, repeat: false, preventDefault: noop };
          if (type === 'keyup') callbacks.get('keyup')?.(ev);
          else DL.QuadraVolei.key(ev);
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
function fila(p) { return { tipo: 'fila', v: 1, fila: p.DL.QuadraVoleiLogica.novaFila() }; }
function partida(p) {
  const L = p.DL.QuadraVoleiLogica;
  return { tipo: 'partida', v: 1, seq: 1,
    snap: L.instantaneo(L.criarPartida({ times: { A: ['host'], B: ['guest'] } })), eventos: [] };
}
test('volei: comandos locais/remotos chegam somente à autoridade, uma vez e com validação', async () => {
  const h = setup(), host = await h.add('host'), guest = await h.add('guest');
  assert.equal(host.session.souAutoridade(), true);
  assert.equal(guest.session.souAutoridade(), false);
  assert.equal(host.session.enviar(spot()), true);
  assert.equal(guest.session.enviar(spot('B1')), true);
  assert.equal(host.received.comandos.length, 2);
  assert.equal(host.received.comandos[1].id, 'guest');
  assert.equal(guest.received.comandos.length, 0);
  const p = h.sent.at(-1).packet.payload;
  host.channels.at(-1).fire('broadcast', 'quadra_volei', { payload: p });
  assert.equal(host.received.comandos.length, 2, 'replay ignored');
  assert.equal(guest.session.enviar(spot('A4')), false);
  assert.equal(guest.session.enviar({ tipo: 'placar', A: 11 }), false);
  host.channels.at(-1).fire('broadcast', 'quadra_volei', { payload: { ...p, id: 'outsider', seq: p.seq + 1 } });
  assert.equal(host.received.comandos.length, 2, 'non-member ignored');
});
test('volei: snapshots, fila e eventos vêm do host; espectadores recebem estado atual', async () => {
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
  critical.eventos = [{ tipo: 'ponto', time: 'A', motivo: 'chao' }];
  assert.equal(host.session.publicar(critical), true, 'critical events bypass normal snapshot interval');
  assert.equal(guest.received.estados.length, count + 1);
  const bad = partida(host); bad.eventos = [{ tipo: 'script', texto: '<script>' }];
  assert.equal(host.session.publicar(bad), false);
  const p = h.sent.at(-1).packet.payload;
  guest.channels.at(-1).fire('broadcast', 'quadra_volei', { payload: { ...p, id: 'guest', seq: p.seq + 1 } });
  assert.equal(guest.received.estados.length, count + 1, 'non-authority state rejected');
});
test('volei: frequência limitada, saída/troca de sala e fechamento descartam callbacks antigos', async () => {
  const h = setup(), host = await h.add('host'), guest = await h.add('guest');
  for (let i = 0; i < 80; i++) guest.session.enviar(spot('B1'));
  assert.equal(host.received.comandos.length, 40);
  h.advance(1001); assert.equal(guest.session.enviar(spot('B2')), true);
  assert.equal(host.received.comandos.length, 41);
  const old = host.channels.at(-1), p = h.sent.at(-1).packet.payload;
  await host.R.entrar('rua');
  old.fire('broadcast', 'quadra_volei', { payload: { ...p, seq: p.seq + 1 } });
  assert.equal(host.received.comandos.length, 41);
  assert.equal(host.session.enviar(spot()), false);
  guest.session.fechar(); assert.equal(guest.session.enviar(spot()), false);
  guest.pagehide(); assert.equal(guest.R.sala(), null);
});
test('volei: eleição do novo host invalida estado anterior e pacotes grandes/inválidos', async () => {
  const h = setup(), host = await h.add('host'), guest = await h.add('guest');
  const previous = partida(host); host.session.publicar(previous);
  h.sync(['guest']);
  assert.equal(guest.session.souAutoridade(), true);
  assert.equal(guest.received.autoridades.at(-1), 'guest');
  const before = guest.received.estados.length;
  guest.channels.at(-1).fire('broadcast', 'quadra_volei', { payload: h.sent.at(-1).packet.payload });
  assert.equal(guest.received.estados.length, before);
  const wire = guest.DL.Online.QuadraVolei;
  const base = { v: 1, id: 'guest', sala: 'global:praca', seq: 1, tipo: 'comando', dados: spot() };
  assert.ok(wire.validarPacote(base));
  for (const bad of [{ ...base, sala: 'global:rua' }, { ...base, seq: Infinity },
    { ...base, dados: { ...spot(), junk: 'x'.repeat(25000) } }]) assert.equal(wire.validarPacote(bad), null);
});

test('volei: encerrar limpa snapshot antigo para novos espectadores e sair chega ao host', async () => {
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

test('volei: queda de conexão desabilita comandos até nova assinatura', async () => {
  const h = setup(), host = await h.add('host'), guest = await h.add('guest');
  guest.channels.at(-1).status('CHANNEL_ERROR');
  assert.equal(guest.R.conectado(), false);
  assert.equal(guest.session.enviar(spot()), false);
  guest.channels.at(-1).status('SUBSCRIBED');
  assert.equal(guest.R.conectado(), true);
  assert.equal(guest.session.enviar(spot()), true);
  assert.equal(host.received.comandos.length, 1);
});

test('volei: eventos e entradas seguem o contrato e descartam campos desconhecidos', async () => {
  const h = setup(), host = await h.add('host'), guest = await h.add('guest');
  assert.equal(guest.session.enviar({ tipo: 'entrada', seq: 1,
    e: { mx: 0, my: 1, acao: true, passe: false, bloqueio: false, correr: false } }), true);
  assert.equal(host.received.comandos.at(-1).comando.e.acao, true);
  const valid = [
    { tipo: 'inicio' }, { tipo: 'saque', id: 'host', viagem: true },
    ...['manchete', 'levantamento', 'cortada', 'largada', 'bloqueio', 'peixinho']
      .map(golpe => ({ tipo: 'toque', id: 'host', time: 'A', n: 1, golpe })),
    { tipo: 'rede', id: 'guest' }, { tipo: 'fim', vencedor: 'A' },
    ...['chao', 'fora', 'rede', 'toques', 'dois_toques', 'saque_fora']
      .map(motivo => ({ tipo: 'ponto', time: 'B', motivo })),
  ];
  const snapshot = partida(host);
  snapshot.eventos = valid.map(e => ({ ...e, junk: 'discard' }));
  assert.equal(host.session.publicar(snapshot), true);
  assert.equal(guest.received.estados.at(-1).estado.eventos.length, 16);
  assert.ok(guest.received.estados.at(-1).estado.eventos.every(e => !('junk' in e)));
  for (const bad of [{ tipo: 'saque', id: 'host', viagem: 1 },
    { tipo: 'toque', id: 'host', time: 'A', n: 4, golpe: 'manchete' },
    { tipo: 'ponto', time: 'A', motivo: 'cesta' }, { tipo: 'fim', vencedor: 'C' },
    { tipo: 'rede', id: '<script>' }, { tipo: 'saque' }, { tipo: 'cesta' }]) {
    assert.equal(host.session.publicar({ ...snapshot, eventos: [bad] }), false);
  }
  assert.equal(host.session.publicar({ ...snapshot, eventos: [...valid, { tipo: 'inicio' }] }), false);
});

test('volei e basquete: mensagens e limites de frequencia independentes na mesma sala', async () => {
  const h = setup(), host = await h.add('host'), guest = await h.add('guest');
  const basket = [], match = [];
  const hostBasket = host.DL.Online.Streetball.criar({ comando: p => basket.push(p) });
  const guestBasket = guest.DL.Online.Streetball.criar({ estado: p => match.push(p) });
  for (let i = 0; i < 40; i++) assert.equal(guest.session.enviar(spot('B1')), true);
  assert.equal(guest.session.enviar(spot('B1')), false);
  assert.equal(guestBasket.enviar(spot('A1')), true);
  assert.equal(basket.length, 1);
  assert.equal(host.received.comandos.length, 40);
  assert.equal(host.session.publicar(partida(host)), true);
  assert.equal(match.length, 0);
  const L = host.DL.StreetballLogica;
  assert.equal(hostBasket.publicar({ tipo: 'partida', v: 1, seq: 1,
    snap: L.instantaneo(L.criarPartida({ times: { A: ['host'], B: ['guest'] } })), eventos: [] }), true);
  assert.equal(match.length, 1);
  assert.equal(guest.received.estados.length, 1);
  hostBasket.fechar(); guestBasket.fechar();
});

test('volei: fisica do host transmite saque, trajetoria e ponto para o cliente', async () => {
  const h = setup(), host = await h.add('host'), guest = await h.add('guest');
  const L = host.DL.QuadraVoleiLogica;
  const game = L.criarPartida({ times: { A: ['host'], B: ['guest'] } });
  const events = [];
  let serveFrames = 0, inFlight = false, clientState = null, sentFrame = -4;
  for (let frame = 0; frame < 600; frame++) {
    h.advance(17);
    const input = {};
    if (game.fase === 'saque') {
      serveFrames++;
      input[game.sacador] = { acao: serveFrames < 43 };
    }
    const current = L.passo(game, input, 1 / 60);
    events.push(...current);
    inFlight ||= game.fase === 'jogando' && game.bola.z > 0;
    if (frame - sentFrame >= 4 || current.length) {
      assert.equal(host.session.publicar({ tipo: 'partida', v: 1, seq: frame,
        snap: L.instantaneo(game), eventos: current }), true);
      sentFrame = frame;
    }
    const received = guest.received.estados.at(-1)?.estado;
    if (received) clientState = guest.DL.QuadraVoleiLogica.aplicarInstantaneo(clientState, received.snap);
    if (current.some(e => e.tipo === 'ponto')) break;
  }
  assert.ok(events.some(e => e.tipo === 'saque'));
  assert.ok(events.some(e => e.tipo === 'ponto'));
  assert.equal(inFlight, true);
  assert.equal(clientState.espectador, true);
  assert.equal(clientState.placar.A, game.placar.A);
  assert.equal(clientState.placar.B, game.placar.B);
  assert.equal(clientState.bola.modo, game.bola.modo);
});


test('volei integrado: dois runtimes entram nos spots, jogam e encerram por abandono', async () => {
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
  const actors = host.game.scene.drawables.filter((a) => a.voleiActor);
  assert.equal(actors.length, 2, 'match actors join scene depth sorting');
  assert.ok(actors.every((a) => a instanceof host.DL.Actor && a.navIgnore));
  actors[0].voleiAnim = 'bump_receive';
  const beforeFrames = host.framesBuilt();
  for (let i = 0; i < 20; i++) actors[0].frame();
  assert.ok(host.framesBuilt() - beforeFrames <= 1, 'animation poses reuse their rasterized frames');
  host.key('Space'); tick(30); host.key('Space', 'keyup'); tick(12);
  const snapshots = h.sent.filter((p) => p.id === 'host' && p.packet.payload?.dados?.tipo === 'partida');
  assert.ok(snapshots.some((p) => p.packet.payload.dados.eventos.some((e) => e.tipo === 'saque')),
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
  assert.equal(host.game.scene.drawables.some((a) => a.voleiActor), false, 'leaving removes depth-sorted match actors');
});

test('volei integrado: autoridade espectadora encerra partida após desconexão de participante', async () => {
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

test('volei integrado: troca de host cancela checkpoint visual e libera os jogadores', async () => {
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
