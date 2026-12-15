const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const FONE = fs.readFileSync('assets/js/online/fone.js', 'utf8');
const LOBBY = fs.readFileSync('assets/js/online/lobbyPresence.js', 'utf8');
const flush = () => new Promise((r) => setImmediate(r));

// Ambiente falso: relógio manual, timers manuais, um cliente Supabase com presence controlável.
function setup({ realtime } = {}) {
  let now = 100000;
  const intervals = [], timeouts = [];
  const canais = [];
  const client = {
    channel(name, config) {
      const h = {}, c = { name, config, state: {}, tracks: [], sent: [],
        on(type, f, fn) { h[type + ':' + f.event] = fn; return c; },
        subscribe(fn) { c.status = fn; return c; },
        track(p) { c.tracks.push(p); return Promise.resolve(); },
        send(p) { c.sent.push(p); return Promise.resolve('ok'); },
        presenceState: () => c.state,
        sync: () => h['presence:sync'](),
      };
      canais.push(c); return c;
    },
    removeChannel() { return Promise.resolve(); },
  };
  const DL = {
    Supa: { pronto: Promise.resolve({ client, user: { id: 'eu' } }) },
    Perfil: { atual: () => ({ id: 'eu', apelido: 'Eu' }) },
    Avatar: { atual: () => 'player', lista: () => [{ id: 'player' }, { id: 'aluna' }] },
    game: { map: { id: 'praca' } },
    MAPS: { praca: { name: 'Praça Jovem' }, 'faculdade-sala3': { name: 'Sala 3 · Biomedicina' } },
    Online: realtime ? { Realtime: realtime } : {},
  };
  const store = {};
  const ctx = {
    window: { DL, addEventListener() {} }, console, Promise, JSON, Math, Object, Array, Map, Set, Number, String,
    document: { visibilityState: 'visible', addEventListener() {} },
    localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; } },
    crypto: { getRandomValues: (b) => b },
    Date: { now: () => now },
    setInterval(fn, ms) { intervals.push({ fn, ms }); return intervals.length; },
    clearInterval() {},
    setTimeout(fn, ms) { timeouts.push({ fn, ms }); return timeouts.length; },
  };
  vm.createContext(ctx);
  vm.runInContext(FONE, ctx);
  vm.runInContext(LOBBY, ctx);
  return {
    DL, canais, ctx,
    advance(ms) { now += ms; },
    now: () => now,
    run(ms) { for (const i of intervals) if (i.ms === ms) i.fn(); },
    async conectar() {
      for (const t of timeouts.splice(0)) t.fn();
      await flush(); await flush();
      const c = canais[canais.length - 1];
      c.status('SUBSCRIBED');
      return c;
    },
  };
}
const aba = (o) => Object.assign({ apelido: 'Ana', skin: 'aluna', estado: 'livre', desde: 1 }, o);

(async () => {
  // 1) Compatibilidade + payload enriquecido + limites
  {
    const T = setup();
    const c = await T.conectar();
    assert.equal(c.name, 'venti:fone', 'reaproveita o canal global do Fone (sem venti:lobby)');
    const t = c.tracks[c.tracks.length - 1];
    assert.equal(t.mapa, 'praca'); assert.equal(t.st, 'jogando'); assert(Number.isSafeInteger(t.hb));
    assert(JSON.stringify(t).length < 400, 'payload pequeno');
    c.state = {
      antigo: [aba({ apelido: 'Velho' })], // cliente sem campos novos continua válido
      ruim: [aba({ mapa: '../<x>', polo: 'a:b', st: 'hack', hb: -1 })],
      eu: [aba({ apelido: 'Eu', hb: 1, mapa: 'praca' })],
    };
    c.sync();
    const F = T.DL.Fone;
    assert.deepEqual(F.online().map((p) => p.id).sort(), ['antigo', 'ruim'], 'online() segue sem você');
    assert.equal(F.membros().length, 3, 'membros() inclui você');
    const ruim = F.pessoa('ruim');
    assert.equal(ruim.mapa, null); assert.equal(ruim.polo, null); assert.equal(ruim.st, null); assert.equal(ruim.hb, null);
    assert.equal(F.pessoa('antigo').hb, null);
  }

  // 2) Heartbeat por aba: aba congelada com hb alto não derruba a aba nova que pulsa
  {
    const T = setup();
    const c = await T.conectar();
    const F = T.DL.Fone;
    c.state = { ana: [
      aba({ presence_ref: 'velha', desde: 1, hb: 900, mapa: 'rua', st: 'ausente' }),
      aba({ presence_ref: 'nova', desde: 50, hb: 1, mapa: 'praca', st: 'jogando' }),
    ] };
    c.sync();
    assert.equal(F.pessoa('ana').mapa, 'praca', 'a aba jogando decide o mapa');
    for (let i = 2; i <= 5; i++) { // só a aba nova pulsa
      T.advance(25000);
      c.state.ana[1] = aba({ presence_ref: 'nova', desde: 50, hb: i, mapa: 'faculdade-sala3', st: 'jogando' });
      c.sync();
    }
    assert(F.pessoa('ana'), 'continua online: a aba nova renova mesmo com hb menor que a velha');
    assert.equal(F.pessoa('ana').mapa, 'faculdade-sala3');
    // aba nova fica em segundo plano: a velha já expirou e não volta a decidir o mapa
    T.advance(1000);
    c.state.ana[1] = aba({ presence_ref: 'nova', desde: 50, hb: 6, mapa: 'faculdade-sala3', st: 'ausente' });
    c.sync();
    assert.equal(F.pessoa('ana').mapa, 'faculdade-sala3', 'metadado da aba expirada descartado');
    assert.equal(F.pessoa('ana').st, 'ausente');
  }

  // 3) Fantasma: ninguém renova -> sai sozinho (pelo pulso, sem novo evento do Presence)
  {
    const T = setup();
    const c = await T.conectar();
    const F = T.DL.Fone;
    let avisos = 0; F.on('online', () => avisos++);
    c.state = { bia: [aba({ apelido: 'Bia', presence_ref: 'x', hb: 3 })], velho: [aba({ apelido: 'Velho' })] };
    c.sync();
    assert(F.pessoa('bia'));
    T.advance(76000);
    T.run(2500);
    assert.equal(F.pessoa('bia'), null, 'expirou por hora local de recebimento');
    assert(F.pessoa('velho'), 'cliente sem hb depende só do timeout do Presence');
    const depois = avisos;
    T.run(2500); T.run(2500);
    assert.equal(avisos, depois, 'aba morta não força re-sync em loop');
    c.state.bia[0] = aba({ apelido: 'Bia', presence_ref: 'x', hb: 4 });
    c.sync();
    assert(F.pessoa('bia'), 'volta quando o hb muda');
  }

  // 4) CHANNEL_ERROR / TIMED_OUT limpam o snapshot
  {
    const T = setup();
    const c = await T.conectar();
    c.state = { bia: [aba({ hb: 1 })] };
    c.sync();
    assert.equal(T.DL.Fone.membros().length, 1);
    c.status('CHANNEL_ERROR');
    assert.equal(T.DL.Fone.membros().length, 0);
    assert.equal(T.DL.Fone.conectado(), false);
    c.status('SUBSCRIBED'); c.state = { bia: [aba({ hb: 2 })] }; c.sync();
    assert.equal(T.DL.Fone.membros().length, 1, 'rejoin re-sincroniza');
    c.status('TIMED_OUT');
    assert.equal(T.DL.Fone.membros().length, 0);
  }

  // 5) Lobby: agrega Fone + sala; "na minha sala" só pela presence da sala
  {
    const ouvintes = {};
    let conectadoSala = true;
    const sala = [
      { id: 'eu', apelido: 'Eu', skin: 'player', av: null, papel: 'jogador', desde: 1, visivel: true, minha: true },
      { id: 'caio', apelido: 'Caio', skin: 'aluna', av: { pele: '#fff' }, papel: 'jogador', desde: 2, visivel: true, minha: false },
      { id: 'semfone', apelido: 'Dani', skin: 'player', av: null, papel: 'jogador', desde: 3, visivel: false, minha: false },
    ];
    const R = {
      sala: () => 'canaa:praca', conectado: () => conectadoSala, jogadores: () => sala.map((p) => Object.assign({}, p)),
      on(ev, fn) { (ouvintes[ev] || (ouvintes[ev] = [])).push(fn); return () => {}; },
    };
    const T = setup({ realtime: R });
    const c = await T.conectar();
    const L = T.DL.Online.Lobby;
    const eventos = [];
    L.on('entrou', (p) => eventos.push('+' + p.id));
    L.on('saiu', (p) => eventos.push('-' + p.id));
    c.state = {
      eu: [aba({ apelido: 'Eu', hb: 1, mapa: 'praca', polo: 'canaa' })],
      caio: [aba({ apelido: 'Caio', hb: 1, mapa: 'rua', polo: 'canaa' })], // Fone defasado
      outra: [aba({ apelido: 'Outra', hb: 1, mapa: 'praca', polo: 'canaa' })], // mesmo polo/mapa, outra instância
      longe: [aba({ apelido: 'Longe', hb: 1, mapa: 'faculdade-sala3', polo: 'canaa' })],
    };
    c.sync();
    await flush();
    assert.equal(L.total(), 5, 'Fone + quem só está no canal da sala');
    assert.deepEqual(L.naMinhaSala().map((p) => p.id).sort(), ['caio', 'eu', 'semfone']);
    assert(!L.naMinhaSala().some((p) => p.id === 'outra'), 'mesmo polo/mapa pelo Fone não basta');
    const caio = L.jogadores().find((p) => p.id === 'caio');
    assert.equal(caio.mapa, 'praca', 'na sala: mapa vem do canal da sala, não do Fone defasado');
    assert.deepEqual(caio.av, { pele: '#fff' }, 'visual personalizado vem do canal da sala');
    assert.equal(L.jogadores().find((p) => p.id === 'semfone').status, 'ausente');
    assert.equal(L.jogadores()[0].minha, true, 'você primeiro');
    assert.equal(L.jogadores().find((p) => p.id === 'longe').sala, 'canaa:faculdade-sala3');
    assert.equal(L.nomeMapa('faculdade-sala3'), 'Sala 3 · Biomedicina');
    assert.equal(L.nomeMapa('rua'), 'Rua da Faculdade');
    assert.equal(L.nomeMapa(null), 'Em trânsito');
    assert(eventos.includes('+outra'));

    // canal da sala caiu: ninguém "na minha sala"
    conectadoSala = false;
    assert.equal(L.naMinhaSala().length, 0);
    conectadoSala = true;

    // alguém sai do Fone
    delete c.state.longe; c.sync(); await flush();
    assert(eventos.includes('-longe'));
    assert.equal(L.total(), 4);
  }
  console.log('lobby-presence: ok');
})().catch((e) => { console.error(e); process.exit(1); });
