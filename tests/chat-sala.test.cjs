'use strict';
const assert = require('node:assert/strict'), { test } = require('node:test');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const src = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const tick = () => new Promise(setImmediate);
const defer = () => { let resolve; const promise = new Promise((r) => { resolve = r; }); return { promise, resolve }; };
const entry = (apelido = 'Outro', skin = 'marina') => ({ apelido, skin, look: 'player', papel: 'jogador', desde: 1 });

async function setup({ offline = false, semPerfil = false } = {}) {
  let now = 1800000000000, counter = 0, authCallback;
  const channels = [], removed = [], timers = new Map(), events = new Map(), intervals = new Set();
  const f = { perfil: semPerfil ? null : { id: 'local', apelido: 'Nome do perfil' }, user: { id: 'local' },
    sendStatus: 'ok', removeStatus: 'ok', waitSend: null, waitRemove: null, sendThrow: false };
  class Clock extends Date { constructor(...args) { super(...(args.length ? args : [now])); } static now() { return now; } }
  const client = {
    from() { throw Error('Acesso ao banco proibido'); }, rpc() { throw Error('RPC proibida'); },
    auth: { getSession: async () => ({ data: { session: f.user ? { user: f.user } : null } }),
      onAuthStateChange(fn) { authCallback = fn; } },
    channel(name, config) {
      const existente = channels.find((c) => c.name === name && !c.removed);
      if (existente) return existente;
      const handlers = new Map();
      const c = { name, config, state: {}, sent: [], tracks: [], handlers,
        on(type, filter, fn) { handlers.set(type + ':' + filter.event, fn); return c; },
        subscribe(fn) { c.status = fn; return c; },
        track(p) { c.tracks.push(p); return Promise.resolve(); },
        presenceState: () => c.state,
        async send(p) { c.sent.push(p); if (f.waitSend) await f.waitSend.promise; if (f.sendThrow) throw Error('rede'); return f.sendStatus; },
        fire(type, event, p) { handlers.get(type + ':' + event)?.(p); },
        teardown() { c.removed = true; c.desmontado = true; handlers.clear(); },
      };
      channels.push(c); return c;
    },
    async removeChannel(c) { removed.push(c); if (f.waitRemove) await f.waitRemove.promise;
      if (f.removeStatus === 'ok') c.removed = true; return f.removeStatus; },
  };
  const DL = { Supa: { pronto: Promise.resolve(offline ? null : { client, user: f.user }) },
    Perfil: { atual: () => f.perfil }, Avatar: { atual: () => 'player', lista: () => [{ id: 'player' }, { id: 'marina' }] } };
  const window = { DL, crypto: { randomUUID: () => 'nonce-' + String(++counter).padStart(8, '0') },
    addEventListener(name, fn) { if (!events.has(name)) events.set(name, new Set()); events.get(name).add(fn); } };
  const context = vm.createContext({ window, Date: Clock, console: { warn() {} },
    setInterval() { const id = ++counter; intervals.add(id); return id; }, clearInterval(id) { intervals.delete(id); },
    setTimeout(fn, ms) { const id = ++counter; timers.set(id, { fn, t: now + ms }); return id; }, clearTimeout(id) { timers.delete(id); } });
  vm.runInContext(src('assets/js/online/realtimeManager.js'), context);
  vm.runInContext(src('assets/js/chat-sala.js'), context);
  async function connect(id = 'aeroporto') {
    await DL.Online.Realtime.entrar(id);
    const c = channels.at(-1);
    if (!c || offline) return;
    c.status('SUBSCRIBED');
    c.state = { [f.user.id]: [entry('Eu no Presence', 'player')], outro: [entry('<b>Outro</b>')] };
    c.fire('presence', 'sync'); return c;
  }
  const c = await connect(); await tick();
  return Object.assign(f, { S: DL.ChatSala, R: DL.Online.Realtime, DL, channels, removed, timers, intervals, c, connect,
    now: () => now,
    advance(ms) { now += ms; for (const [id, t] of [...timers]) if (t.t <= now) { timers.delete(id); t.fn(); } },
    packet(id = 'outro:nonce-00000000', texto = 'Oi', extra = {}) { return { id, texto, t: now, ...extra }; },
    receive(p, canal = channels.at(-1)) { canal.fire('broadcast', 'chat_mensagem', { payload: p }); },
    typing(id = 'outro') { channels.at(-1).fire('broadcast', 'digitando', { payload: { userId: id, digitando: true } }); },
    pagehide() { for (const fn of events.get('pagehide') || []) fn(); },
    logout() { f.user = null; authCallback('SIGNED_OUT', null); },
  });
}
const chats = async (f) => (await f.S.historico()).filter((m) => m.tipo === 'chat');

test('Praça Jovem usa canal próprio e descarta mensagens da Rua ao entrar e voltar', async () => {
  const f = await setup();
  const rua = await f.connect('rua');
  f.receive(f.packet('outro:nonce-10000001', 'Na rua'));
  assert.equal((await chats(f)).length, 1);
  const praca = await f.connect('praca');
  assert.equal(f.S.sala(), 'global:praca');
  assert.notEqual(praca.name, rua.name);
  assert.equal(rua.removed, true);
  assert.equal((await chats(f)).length, 0);
  f.receive(f.packet('outro:nonce-10000002', 'Mensagem antiga'), rua);
  assert.equal((await chats(f)).length, 0);
  f.receive(f.packet('outro:nonce-10000003', 'Na praça'));
  assert.equal((await chats(f))[0].texto, 'Na praça');
  assert.equal((await f.S.enviar('Olá da praça')).ok, true);
  await f.connect('rua');
  assert.equal(f.S.sala(), 'global:rua');
  assert.equal(praca.removed, true);
  f.receive(f.packet('outro:nonce-10000004', 'Praça antiga'), praca);
  assert.equal((await chats(f)).length, 0);
});

test('contrato: um canal Broadcast, payload mínimo, eco local único e histórico só em memória', async () => {
  const f = await setup(), recebidas = []; f.S.on('mensagem', (m) => recebidas.push(m));
  assert.equal(f.channels.length, 1); assert.equal(f.c.config.config.broadcast.self, false);
  assert.equal(f.S.LIMITE, 150); assert.equal(f.S.sala(), 'global:aeroporto');
  const r = await f.S.enviar('Olá!'); assert.equal(r.ok, true); assert.equal(r.msg.minha, true);
  assert.equal(r.msg.nickname, 'Eu no Presence', 'identidade vem do Presence, não do perfil/payload');
  const enviado = f.c.sent.find((p) => p.event === 'chat_mensagem');
  assert.equal(Object.keys(enviado.payload).sort().join(), 'id,t,texto'); assert.match(enviado.payload.id, /^local:/);
  f.receive(enviado.payload); assert.equal(recebidas.length, 1, 'self:false e dedupe local');
  const h = await f.S.historico(); h[0].nickname = 'alterado'; h.pop();
  assert.notEqual((await f.S.historico())[0].nickname, 'alterado');
  assert.equal((await chats(f)).length, 1);
});

test('recebimento resolve nickname/skin pelo Presence e ignora intrusos, payloads inválidos e IDs repetidos', async () => {
  const f = await setup();
  f.receive(f.packet('outro:nonce-00000001', '<script>texto</script>', { nickname: 'Falso', skin: 'evil', userId: 'local' }));
  let h = await chats(f); assert.equal(h.length, 1); assert.equal(h[0].nickname, '<b>Outro</b>');
  assert.equal(h[0].skin, 'marina'); assert.equal(h[0].texto, '<script>texto</script>'); assert.equal(h[0].minha, false);
  f.advance(2000); f.receive(f.packet('outro:nonce-00000001'));
  for (const p of [null, {}, f.packet('intruso:nonce-00000000'), f.packet('ruim'), f.packet('outro:nonce-00000002', ''),
    f.packet('outro:nonce-00000002', 123), f.packet('outro:nonce-00000002', 'a'.repeat(151)),
    f.packet('outro:nonce-00000002', 'oi', { t: NaN }), f.packet('outro:nonce-00000002', 'oi', { t: 1e17 })]) f.receive(p);
  assert.equal((await chats(f)).length, 1);
  delete f.c.state.outro; f.c.fire('presence', 'leave'); f.receive(f.packet('outro:nonce-00000002'));
  assert.equal((await chats(f)).length, 1);
});

test('envio exige sessão, perfil da mesma conta, tamanho válido e canal ativo', async () => {
  const f = await setup();
  for (const t of [null, {}, '', '  ', 'a'.repeat(151)]) assert.equal((await f.S.enviar(t)).motivo, 'tamanho');
  f.perfil = null; assert.equal((await f.S.enviar('oi')).motivo, 'sem_perfil');
  f.perfil = { id: 'outra-conta' }; assert.equal((await f.S.enviar('oi')).motivo, 'sem_perfil');
  f.perfil = { id: 'local' }; f.user = null; assert.equal((await f.S.enviar('oi')).motivo, 'sem_sessao');
  const offline = await setup({ offline: true }); assert.equal((await offline.S.enviar('oi')).ok, false);
});

test('rate limit local e remoto: 2s e 15/min; não usa timestamp remoto como relógio', async () => {
  const f = await setup();
  for (let i = 0; i < 15; i++) {
    const r = await f.S.enviar('mensagem ' + i); assert.equal(r.ok, true);
    f.receive(f.packet('outro:nonce-' + String(i).padStart(8, '0'), 'remota ' + i, { t: 0 }));
    if (i === 0) { assert.equal((await f.S.enviar('rápida')).motivo, 'rapido'); f.receive(f.packet('outro:nonce-99999999')); }
    f.advance(2000);
  }
  assert.equal((await f.S.enviar('limite minuto')).motivo, 'rapido');
  f.receive(f.packet('outro:nonce-88888888')); assert.equal((await chats(f)).length, 30);
  f.advance(30000); assert.equal((await f.S.enviar('liberada')).ok, true);
  f.receive(f.packet('outro:nonce-77777777')); assert.equal((await chats(f)).length, 32);
});

test('filtro reutiliza lista do chat global, com acentos, repetição, leet e palavra inteira', async () => {
  const f = await setup();
  const sql = src('supabase/migrations/20261206000000_chat_global.sql');
  const trecho = sql.match(/insert into public.chat_palavras_bloqueadas[\s\S]*?;/)[0];
  const palavras = [...trecho.matchAll(/\('([^']+)'\)/g)].map((m) => m[1]);
  for (const palavra of [...palavras, 'PÓÓÓRRA!', 'm3rda', 'CUZÃO']) {
    assert.equal((await f.S.enviar(palavra)).motivo, 'bloqueada');
    f.receive(f.packet('outro:nonce-00000000', palavra));
  }
  assert.equal((await chats(f)).length, 0);
  assert.equal((await f.S.enviar('computador e disputa')).ok, true, 'não bloqueia partes de palavras');
});

test('memória mantém só 50 e zera em troca, saída, logout e pagehide; nenhum replay ao voltar', async () => {
  const f = await setup(), antigo = f.c;
  for (let i = 0; i < 60; i++) { f.receive(f.packet('outro:nonce-' + String(i).padStart(8, '0'))); f.advance(60000); }
  const h = await f.S.historico(); assert.equal(h.length, 50); assert.equal(h[0].id, 'outro:nonce-00000010');
  f.R.sair(); assert.equal((await f.S.historico()).length, 0);
  await f.connect('rua'); f.receive(f.packet(), antigo); assert.equal((await chats(f)).length, 0);
  await f.connect('aeroporto'); assert.equal((await chats(f)).length, 0);
  f.receive(f.packet()); f.pagehide(); assert.equal((await f.S.historico()).length, 0); assert.equal(f.timers.size, 0); assert.equal(f.intervals.size, 0);
  await f.connect('aeroporto'); f.receive(f.packet()); f.logout();
  assert.equal(f.S.sala(), null); assert.equal((await f.S.historico()).length, 0);
});

test('trocas repetidas não duplicam listeners; callbacks/timers antigos não repovoam sala', async () => {
  const f = await setup(), mensagens = [], digitacoes = [];
  f.S.on('mensagem', (p) => mensagens.push(p)); f.S.on('digitando', (p) => digitacoes.push(p));
  const canaisAntigos = [];
  for (let i = 0; i < 8; i++) { canaisAntigos.push(f.channels.at(-1)); await f.connect(i % 2 ? 'rua' : 'aeroporto'); }
  const n = mensagens.length; f.receive(f.packet()); assert.equal(mensagens.length, n + 1);
  for (const c of canaisAntigos) f.receive(f.packet('outro:nonce-77777777'), c);
  assert.equal(mensagens.length, n + 1); assert.equal(f.removed.length, 8);
  f.typing(); assert.equal(f.timers.size, 1); f.R.sair();
  assert.equal(digitacoes.at(-1).digitando, false); assert.equal(f.timers.size, 0);
  f.advance(5000); assert.equal((await f.S.historico()).length, 0);
});

test('envio pendente não emite em outra sala; falhas retornam erro amigável', async () => {
  const f = await setup(); f.waitSend = defer();
  const envio = f.S.enviar('oi'); await tick(); await f.connect('rua');
  f.waitSend.resolve(); assert.equal((await envio).ok, false); assert.equal((await chats(f)).length, 0);
  f.waitSend = null; f.sendStatus = 'error'; assert.equal((await f.S.enviar('falha')).ok, false);
  f.advance(2000); f.sendThrow = true; assert.match((await f.S.enviar('falha lançada')).erro, /Tente de novo/);
});

test('digitando continua local/remoto, expira com keep-alive e limpa antes de mensagem', async () => {
  const f = await setup(), estados = [];
  f.S.on('digitando', (p) => estados.push(p)); f.S.digitando(true); f.S.digitando(true);
  assert.equal(estados.length, 1); assert.equal(estados[0].minha, true);
  f.typing(); f.advance(1500); f.typing(); f.advance(3999); assert.equal(estados.length, 2);
  f.advance(1); assert.equal(estados.at(-1).digitando, false);
  f.typing(); f.receive(f.packet()); assert.equal(estados.at(-1).digitando, false);
  await f.S.enviar('minha'); assert.equal(estados.at(-1).minha, true); assert.equal(estados.at(-1).digitando, false);
});

test('sistema usa memória, on retorna off; apagada não tem origem nem listener', async () => {
  const f = await setup(); const h = await f.S.historico();
  assert(h.every((m) => m.tipo === 'sistema')); assert(h.some((m) => m.minha));
  let n = 0; const off = f.S.on('mensagem', () => n++); f.receive(f.packet()); off();
  f.advance(2000); f.receive(f.packet('outro:nonce-00000001')); assert.equal(n, 1);
  assert.equal(typeof f.S.on('apagada', () => {}), 'function');
  assert.doesNotMatch(src('assets/js/chat-sala.js'), /client\.(rpc|from)\(|postgres_changes|localStorage\.(get|set)|innerHTML/);
  assert(!fs.existsSync(path.join(__dirname, '../supabase/migrations/20261209000000_mensagens_sala.sql')));
});

test('remoção lenta não reutiliza tópico antigo e CLOSED encerra memória/timers', async () => {
  const f = await setup(), antigo = f.c;
  f.waitRemove = defer();
  const rua = f.R.entrar('rua'); await tick();
  const aeroporto = f.R.entrar('aeroporto'); await tick();
  assert.equal(f.channels.length, 1, 'aguarda unsubscribe antes de abrir/reutilizar tópico');
  f.waitRemove.resolve(); await Promise.all([rua, aeroporto]);
  assert.equal(f.channels.length, 2); assert.notEqual(f.channels.at(-1), antigo);
  const novo = f.channels.at(-1); novo.status('SUBSCRIBED');
  novo.state = { local: [entry('Eu')], outro: [entry('Outro')] }; novo.fire('presence', 'sync');
  f.receive(f.packet()); f.typing(); assert.equal(f.timers.size, 1);
  novo.status('CLOSED'); assert.equal(f.S.sala(), null);
  assert.equal((await f.S.historico()).length, 0); assert.equal(f.timers.size, 0);
  await f.connect(); const falho = f.channels.at(-1); f.removeStatus = 'timed out';
  await f.connect(); assert(falho.desmontado, 'teardown libera tópico mesmo se unsubscribe falhar');
  assert.notEqual(f.channels.at(-1), falho);
});
