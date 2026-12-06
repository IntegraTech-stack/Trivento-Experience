// node --test tests/chat-sala.test.cjs
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const repo = path.resolve(__dirname, '..');
const src = (p) => fs.readFileSync(path.join(repo, p), 'utf8');
const tick = () => new Promise(setImmediate);
const defer = () => { let resolve; const promise = new Promise((r) => { resolve = r; }); return { promise, resolve }; };
const sala = 'polo-x:aeroporto';
const linha = (id = 'm1', extra = {}) => ({ id, sala, user_id: 'outro', nickname: '<b>Nome</b>', skin: 'marina',
  mensagem: '<script>texto</script>', tipo: 'chat', created_at: '2026-12-09T12:00:00.000Z', ...extra });

function setup({ inicial = sala, offline = false, pronto, auth = false } = {}) {
  const handlers = {}, canais = [], removidos = [], leituras = [], rpcs = [], avisos = [];
  let atual = inicial;
  let agora = 0, proximoTimer = 0;
  const timers = new Map(), digitandoEnvios = [];
  const f = { rows: [], erroSelect: false, erroRpc: false, motivo: null, esperaSelect: null, esperaRpc: null, userId: 'eu' };
  const client = {
    from(tabela) {
      assert.equal(tabela, 'mensagens_sala');
      return { select(colunas) { const q = { colunas, orders: [] };
        const builder = { eq(campo, valor) { q.campo = campo; q.sala = valor; return builder; },
          order(campo, opts) { q.orders.push({ campo, opts }); return builder; },
          async limit(n) { q.limit = n; leituras.push(q); const rows = f.rows.slice();
            if (f.esperaSelect) await f.esperaSelect.promise;
            return { data: rows, error: f.erroSelect ? Error('banco secreto') : null };
          } };
        return builder;
      } };
    },
    async rpc(nome, args) {
      rpcs.push({ nome, args });
      if (f.esperaRpc) await f.esperaRpc.promise;
      if (f.erroRpc === 'throw') throw Error('segredo interno');
      if (f.erroRpc) return { error: Error('segredo interno') };
      return { data: f.motivo ? { ok: false, motivo: f.motivo } : { ok: true,
        msg: linha('minha', { sala: args.p_sala, user_id: f.userId, nickname: 'Eu no servidor', mensagem: args.p_texto }) } };
    },
    channel(nome) {
      const callbacks = [];
      const c = { nome, callbacks, on(tipo, filtro, fn) { callbacks.push({ tipo, filtro, fn }); return c; },
        subscribe(fn) { c.status = fn; return c; },
        fire(evento, payload) { for (const h of callbacks) if (h.filtro.event === evento) h.fn(payload); } };
      canais.push(c); return c;
    },
    removeChannel(c) { removidos.push(c); return Promise.resolve(); },
  };
  if (auth) client.auth = { getSession: async () => ({ data: { session: f.userId ? { user: { id: f.userId } } : null } }) };
  const R = { sala: () => atual, on(evento, fn) { (handlers[evento] ||= []).push(fn); return () => {}; },
    publicarDigitando(valor) {
      digitandoEnvios.push(valor);
      for (const fn of handlers.digitando || []) fn({ userId: f.userId, digitando: valor, minha: true });
    } };
  const DL = { Supa: { pronto: pronto || Promise.resolve(offline ? null : { client, user: { id: 'eu' } }) },
    Online: { Realtime: R }, Avatar: { lista: () => [{ id: 'player' }, { id: 'marina' }] } };
  vm.runInNewContext(src('assets/js/chat-sala.js'), { window: { DL }, console: { warn: (...p) => avisos.push(p) },
    setTimeout(fn, ms) { const id = ++proximoTimer; timers.set(id, { fn, ate: agora + ms }); return id; },
    clearTimeout(id) { timers.delete(id); } });
  return Object.assign(f, { DL, S: DL.ChatSala, client, canais, removidos, leituras, rpcs,
    digitandoEnvios, timers,
    advance(ms) { agora += ms; for (const [id, t] of Array.from(timers)) if (t.ate <= agora) { timers.delete(id); t.fn(); } },
    digitacao(p) { for (const fn of handlers.digitando || []) fn(p); },
    sai(p) { for (const fn of handlers.saiu || []) fn(p); },
    troca(nova) { atual = nova; for (const fn of handlers.sala || []) fn({ sala: nova }); },
    entra(p) { for (const fn of handlers.entrou || []) fn(p); } });
}

test('contrato, sala e fallback offline sem dependências de UI', async () => {
  const f = setup({ offline: true, inicial: null });
  assert.deepEqual(Object.keys(f.S).sort(), ['LIMITE', 'digitando', 'enviar', 'historico', 'on', 'sala']);
  assert.equal(f.S.LIMITE, 150); assert.equal(f.S.sala(), null);
  assert.equal((await f.S.historico()).length, 0);
  assert.match((await f.S.enviar('oi')).erro, /mapa online/);
  f.troca(sala); await tick();
  assert.match((await f.S.enviar('oi')).erro, /conexão/);
  assert.equal(f.canais.length, 0);
  const DL = {};
  vm.runInNewContext(src('assets/js/chat-sala.js'), { window: { DL } });
  assert.equal(DL.ChatSala.sala(), null);
});

test('histórico: 50, ordem, formato, texto puro, minha e filtro de sala', async () => {
  const f = setup();
  f.rows = [linha('b', { created_at: '2026-12-09T12:00:01Z', user_id: 'eu' }), linha('a'),
    linha('outra', { sala: 'global:rua' }), linha('invalida', { mensagem: 'x'.repeat(151) })];
  const mensagens = []; f.S.on('mensagem', (m) => mensagens.push(m));
  const h = await f.S.historico();
  assert.equal(h.map((m) => m.id).join(), 'a,b');
  assert.equal(h[0].nickname, '<b>Nome</b>'); assert.equal(h[0].texto, '<script>texto</script>');
  assert.equal(h[0].skin, 'marina'); assert.equal(h[1].minha, true); assert.equal(h[0].minha, false);
  assert.equal(Object.keys(h[0]).sort().join(), 'criadoEm,id,minha,nickname,sala,skin,texto,tipo,userId');
  assert.equal(mensagens.length, 0, 'histórico não dispara balões antigos');
  const q = f.leituras[0];
  assert.equal(q.campo, 'sala'); assert.equal(q.sala, sala); assert.equal(q.limit, 50);
  assert.equal(q.orders[0].campo, 'created_at'); assert.equal(q.orders[0].opts.ascending, false);
  h[0].texto = 'alterado'; assert.notEqual((await f.S.historico())[0].texto, 'alterado');
});

test('INSERT/RPC entregam uma só vez em qualquer ordem; sem nickname/skin enviados pelo cliente', async () => {
  for (const primeiroRpc of [true, false]) {
    const f = setup(); await tick(); const c = f.canais[0], recebidas = [];
    f.S.on('mensagem', (m) => recebidas.push(m));
    if (!primeiroRpc) c.fire('INSERT', { new: linha('minha', { user_id: 'eu' }) });
    const resultado = await f.S.enviar('  Oi!  ');
    c.fire('INSERT', { new: linha('minha', { user_id: 'eu' }) });
    assert.equal(resultado.ok, true); assert.equal(resultado.msg.nickname, 'Eu no servidor');
    assert.equal(resultado.msg.minha, true); assert.equal(recebidas.length, 1);
    assert.equal(f.rpcs[0].nome, 'enviar_mensagem_sala');
    assert.deepEqual(JSON.parse(JSON.stringify(f.rpcs[0].args)), { p_sala: sala, p_texto: 'Oi!' });
    assert.equal(c.callbacks[0].filtro.filter, 'sala=eq.' + sala);
    c.fire('INSERT', { new: linha('intrusa', { sala: 'global:rua' }) });
    c.fire('INSERT', { new: linha('x', { skin: 'injetada' }) });
    assert.equal(recebidas.length, 2); assert.equal(recebidas[1].skin, 'player');
  }
});

test('histórico limita 50 e não remove INSERT recebido enquanto o SELECT aguarda', async () => {
  const f = setup(); await tick();
  f.rows = Array.from({ length: 60 }, (_, i) => linha('id-' + String(60 - i).padStart(2, '0')));
  const h = await f.S.historico(); assert.equal(h.length, 50); assert.equal(h[0].id, 'id-11');
  f.rows = []; f.esperaSelect = defer();
  const carga = f.S.historico(); await tick();
  f.canais[0].fire('INSERT', { new: linha('nova') });
  f.esperaSelect.resolve();
  assert.equal((await carga).map((m) => m.id).join(), 'nova');
});

test('validação Unicode e erros amigáveis, sem expor falha interna', async () => {
  const f = setup();
  for (const texto of ['', '  ', null, {}, 'a'.repeat(151)]) assert.equal((await f.S.enviar(texto)).ok, false);
  assert.equal(f.rpcs.length, 0);
  assert.equal((await f.S.enviar('😀'.repeat(150))).ok, true, 'conta caracteres como char_length do Postgres');
  for (const motivo of ['sem_sessao', 'sem_perfil', 'sala_invalida', 'tamanho', 'rapido', 'repetida', 'bloqueada', 'desconhecido']) {
    f.motivo = motivo;
    const r = await f.S.enviar('oi'); assert.equal(r.ok, false); assert.equal(typeof r.erro, 'string');
  }
  for (const erro of [true, 'throw']) { f.erroRpc = erro; assert.match((await f.S.enviar('oi')).erro, /Tente de novo/); }
  f.erroSelect = true; await assert.rejects(f.S.historico(), /histórico da sala/);
});

test('troca de sala limpa assinatura, ignora callbacks e histórico antigos', async () => {
  const f = setup(); await tick(); const c = f.canais[0], eventos = [], recebidas = [];
  f.S.on('sala', (p) => eventos.push(p.sala)); f.S.on('mensagem', (m) => recebidas.push(m));
  f.rows = [linha()]; f.esperaSelect = defer();
  const carga = f.S.historico(); await tick();
  f.troca('global:rua'); await tick();
  assert.equal(f.removidos[0], c); assert.equal(f.canais.length, 2);
  c.fire('INSERT', { new: linha('antiga') });
  f.esperaSelect.resolve(); assert.equal((await carga).length, 0);
  assert.equal(recebidas.length, 0); assert.equal(f.S.sala(), 'global:rua');
  f.troca('global:cockpit'); await tick();
  assert.equal(f.S.sala(), null); assert.equal(f.removidos.length, 2);
  assert.deepEqual(eventos, ['global:rua', null]);
  f.troca('global:cockpit'); assert.equal(eventos.length, 2);
});

test('sessão pendente não cria assinatura antiga; envio em voo não emite na sala nova', async () => {
  const p = defer(), f = setup({ pronto: p.promise });
  f.troca(null); p.resolve({ client: f.client, user: { id: 'eu' } }); await tick();
  assert.equal(f.canais.length, 0);
  f.troca(sala); await tick();
  f.esperaRpc = defer(); const mensagens = []; f.S.on('mensagem', (m) => mensagens.push(m));
  const envio = f.S.enviar('oi'); await tick(); f.troca('global:rua');
  f.esperaRpc.resolve(); assert.equal((await envio).ok, true); assert.equal(mensagens.length, 0);
});

test('Presence gera sistema efêmero com nickname, skin e minha; listener pode cancelar', async () => {
  const f = setup(), recebidas = []; const stop = f.S.on('mensagem', (m) => recebidas.push(m));
  f.entra({ id: 'eu', apelido: 'Meu Nome', skin: 'marina', minha: true, papel: 'jogador' });
  assert.equal(recebidas[0].tipo, 'sistema'); assert.equal(recebidas[0].texto, 'Meu Nome entrou na sala');
  assert.equal(recebidas[0].userId, 'eu'); assert.equal(recebidas[0].skin, 'marina'); assert.equal(recebidas[0].minha, true);
  f.entra({ id: 'polo', papel: 'polo' }); assert.equal(recebidas.length, 1);
  assert.equal(f.rpcs.length, 0);
  stop(); f.entra({ id: 'outro', apelido: 'Outro' }); assert.equal(recebidas.length, 1);
  f.troca(null); f.entra({ id: 'outro' }); assert.equal(recebidas.length, 1);
});

test('moderação: DELETE só emite para id da sala; tombstone impede SELECT atrasado', async () => {
  const f = setup(); await tick(); const c = f.canais[0], apagadas = [];
  f.S.on('apagada', (p) => apagadas.push(p.id));
  f.rows = [linha()]; await f.S.historico();
  c.fire('DELETE', { old: { id: 'de-outra-sala' } }); assert.equal(apagadas.length, 0);
  c.fire('DELETE', { old: { id: 'm1' } }); assert.deepEqual(apagadas, ['m1']);
  assert.equal((await f.S.historico()).length, 0);
  f.rows = [linha('em-voo')]; f.esperaSelect = defer();
  const carga = f.S.historico(); await tick();
  c.fire('DELETE', { old: { id: 'em-voo' } }); f.esperaSelect.resolve();
  assert.equal((await carga).length, 0);
});

test('reconexão recupera lacuna entre histórico e assinatura sem duplicar mensagens', async () => {
  const f = setup(); await tick(); const c = f.canais[0], recebidas = [];
  f.rows = [linha('antiga')]; await f.S.historico();
  f.S.on('mensagem', (m) => recebidas.push(m));
  f.rows = [linha('perdida', { created_at: '2026-12-09T12:00:01Z' }), linha('antiga')];
  c.status('SUBSCRIBED'); await tick();
  assert.equal(recebidas.map((m) => m.id).join(), 'perdida');
  c.status('SUBSCRIBED'); await tick(); assert.equal(recebidas.length, 1);
  c.fire('INSERT', { new: linha('perdida') }); assert.equal(recebidas.length, 1);
  const apagadas = []; f.S.on('apagada', (p) => apagadas.push(p.id));
  f.rows = [linha('perdida')]; c.status('SUBSCRIBED'); await tick();
  assert.deepEqual(apagadas, ['antiga'], 'reconexão recupera exclusão sem evento DELETE');
});

test('minha usa a conta atual do Auth, não a sessão inicial de Supa.pronto', async () => {
  const f = setup({ auth: true }); f.userId = 'nova-conta';
  f.rows = [linha('nova', { user_id: 'nova-conta' })];
  assert.equal((await f.S.historico())[0].minha, true);
  f.userId = null; assert.equal((await f.S.enviar('oi')).ok, false);
});

test('SQL: acesso só pela RPC, identidade do servidor, filtros e proteção contra concorrência', () => {
  const sql = src('supabase/migrations/20261209000000_mensagens_sala.sql');
  assert.match(sql, /enable row level security/i);
  assert.match(sql, /for select to authenticated using \(true\)/i);
  assert.match(sql, /revoke all on public.mensagens_sala from public, anon, authenticated/i);
  assert.match(sql, /grant select on public.mensagens_sala to authenticated/i);
  assert.doesNotMatch(sql, /grant (?:insert|update|delete)/i);
  assert.match(sql, /security definer set search_path = public/i);
  assert.match(sql, /revoke all on function public.enviar_mensagem_sala\(text, text\) from public, anon/i);
  assert.match(sql, /p\.apelido, u\.raw_user_meta_data ->> 'skin'/);
  assert.match(sql, /pg_advisory_xact_lock/);
  assert.match(sql, /public\.chat_palavra_bloqueada\(t\)/);
  assert.match(sql, /char_length\(t\) > 150/);
  assert.match(sql, /interval '2 seconds'/); assert.match(sql, /interval '30 seconds'/);
  assert.match(sql, /interval '30 days'/);
  assert.match(sql, /\(sala, created_at desc\)/);
  assert.match(sql, /p_sala, uid, meu_nick, minha_skin, t, 'chat', agora/);
  assert.match(sql, /alter publication supabase_realtime add table public.mensagens_sala/i);
  assert.doesNotMatch(src('assets/js/chat-sala.js'), /innerHTML/);
});

test('digitando local: síncrono, idempotente para a UI, boolean estrito e sem banco', () => {
  const f = setup(), eventos = [];
  const off = f.S.on('digitando', (p) => eventos.push(JSON.parse(JSON.stringify(p))));
  assert.equal(f.S.digitando(true), undefined);
  f.S.digitando(true);
  assert.deepEqual(eventos, [{ userId: 'eu', digitando: true, minha: true }]);
  assert.equal(f.timers.size, 0, 'expiração local fica com o debounce da interface');
  for (const invalido of [null, 'true', 1, {}, undefined]) f.S.digitando(invalido);
  assert.equal(f.digitandoEnvios.length, 2);
  f.S.digitando(false); f.S.digitando(false);
  assert.deepEqual(eventos.at(-1), { userId: 'eu', digitando: false, minha: true });
  assert.equal(eventos.length, 2); assert.equal(f.rpcs.length, 0); assert.equal(f.leituras.length, 0);
  off(); f.S.digitando(true); assert.equal(eventos.length, 2);
  f.troca(null); const antes = f.digitandoEnvios.length;
  f.S.digitando(true); assert.equal(f.digitandoEnvios.length, antes);
});

test('digitação remota expira em 4s, keep-alive renova sem evento repetido', () => {
  const f = setup(), eventos = [];
  f.S.on('digitando', (p) => eventos.push({ ...p }));
  const p = { userId: 'outro', digitando: true, minha: false };
  f.digitacao(p); f.advance(1500); f.digitacao(p); f.advance(3999);
  assert.equal(eventos.length, 1); assert.equal(f.timers.size, 1);
  f.advance(1);
  assert.equal(eventos.length, 2); assert.equal(eventos[1].digitando, false);
  assert.equal(eventos[1].minha, false); assert.equal(f.timers.size, 0);
  f.digitacao({ ...p, digitando: false }); assert.equal(eventos.length, 2);
});

test('mensagem real, saída do Presence e troca de sala limpam digitação e timers', async () => {
  const f = setup(), eventos = [];
  await tick(); const c = f.canais[0];
  f.S.on('digitando', (p) => eventos.push({ ...p }));
  const p = { userId: 'outro', digitando: true, minha: false };
  f.digitacao(p); c.fire('INSERT', { new: linha() });
  assert.equal(eventos.at(-1).digitando, false); assert.equal(f.timers.size, 0);
  f.digitacao(p); f.sai({ id: 'outro' });
  assert.equal(eventos.at(-1).digitando, false); assert.equal(f.timers.size, 0);
  f.digitacao(p); f.S.digitando(true); f.troca('global:rua');
  assert.equal(eventos.at(-1).digitando, false); assert.equal(f.timers.size, 0);
  assert(eventos.slice(-2).every((p) => p.digitando === false));
  const n = eventos.length; f.advance(10000); assert.equal(eventos.length, n);
  f.troca(sala); f.S.digitando(true);
  await f.S.enviar('oi');
  assert.equal(eventos.at(-1).digitando, false); assert.equal(eventos.at(-1).minha, true);
  assert.equal(f.digitandoEnvios.at(-1), false, 'mensagem minha também publica parada');
});

test('histórico e avisos sistema não apagam digitação nova; payload inválido não cria timers', async () => {
  const f = setup(), eventos = [];
  f.S.on('digitando', (p) => eventos.push(p));
  for (const p of [null, {}, { userId: 3, digitando: true, minha: false },
    { userId: 'outro', digitando: 1, minha: false }, { userId: 'outro', digitando: true }]) f.digitacao(p);
  assert.equal(eventos.length, 0); assert.equal(f.timers.size, 0);
  f.digitacao({ userId: 'outro', digitando: true, minha: false });
  f.rows = [linha()]; await f.S.historico();
  f.entra({ id: 'outro', apelido: 'Outro' });
  assert.equal(eventos.length, 1);
  f.troca(null); assert.equal(f.timers.size, 0);
});
