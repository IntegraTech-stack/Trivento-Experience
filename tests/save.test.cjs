// Save por conta: node tests/save.test.cjs [diretório-do-projeto]
const path = require('path'), fs = require('fs'), vm = require('vm');
const repo = process.argv[2] || path.resolve(__dirname, '..');
const src = (f) => fs.readFileSync(path.join(repo, f), 'utf8');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('  FALHOU:', m); } };
const dia = (d) => `2026-12-${d}T12:00:00.000Z`;
const save = (mapa = 'rua', atualizado_em = dia('04')) => ({ mapa, x: 12, y: 34, direcao: 's', intro_concluida: true, atualizado_em });
const row = (v) => v && ({ mapa_atual: v.mapa, pos_x: v.x, pos_y: v.y, direcao: v.direcao,
  intro_concluida: v.intro_concluida, atualizado_em: v.atualizado_em });
const defer = () => { let resolve; const promise = new Promise((r) => { resolve = r; }); return { promise, resolve }; };
const tick = () => new Promise((r) => setImmediate(r));

function ambiente({ local, remoto, offline = false, bloqueado = false, inicio, leitura, envio } = {}) {
  const store = {}, upserts = [], selects = [], avisos = [];
  if (local) store['venti-save:u1'] = typeof local === 'string' ? local : JSON.stringify(local);
  let authCallback;
  const f = { store, upserts, selects, avisos, erroSelect: false, erroUpsert: false };
  const client = {
    auth: { onAuthStateChange: (fn) => { authCallback = fn; } },
    from: (tabela) => {
      ok(tabela === 'save_jogador', 'usa somente save_jogador');
      return {
        select: (colunas) => ({ eq: (campo, uid) => ({ maybeSingle: async () => {
          selects.push({ colunas, campo, uid });
          const resposta = f.remoto;
          if (leitura) await leitura.promise;
          return f.erroSelect ? { error: { message: 'sem rede' } } : { data: resposta, error: null };
        } }) }),
        upsert: async (r, opt) => {
          upserts.push({ r, opt });
          if (envio) await envio.promise;
          if (f.erroUpsert) return { error: { message: 'sem rede' } };
          f.remoto = { ...r };
          return { error: null };
        },
      };
    },
  };
  f.remoto = row(remoto);
  f.conta = (uid) => authCallback('SIGNED_IN', uid ? { user: { id: uid } } : null);
  const DL = {};
  if (!offline) DL.Supa = { pronto: inicio ? inicio.promise : Promise.resolve({ client, user: { id: 'u1' } }) };
  const context = vm.createContext({ window: { DL }, console: { warn: (...v) => avisos.push(v) },
    localStorage: {
      getItem: (k) => { if (bloqueado) throw Error('bloqueado'); return store[k] || null; },
      setItem: (k, v) => { if (bloqueado) throw Error('cheio'); store[k] = String(v); },
    },
  });
  vm.runInContext(src('assets/js/save.js'), context);
  return Object.assign(f, { S: DL.Save, client });
}

(async () => {
  console.log('1. identidade e cache local');
  {
    const f = ambiente({ local: save() });
    ok(f.S.local() === null, 'antes da sessão não adivinha a identidade');
    await tick();
    ok(f.S.local().mapa === 'rua' && f.selects.length === 0, 'local só usa localStorage');
    ok(Object.keys(f.S).sort().join() === 'carrega,local,reinicia,salva,salvaAgora', 'API pública exata');
    f.conta('u2');
    ok(f.S.local() === null, 'outra conta não herda o cache');
    await f.S.salva({ mapa: 'lago', x: 1, y: 2, direcao: 'n' });
    ok(JSON.parse(f.store['venti-save:u2']).mapa === 'lago', 'grava na chave da nova conta');
    ok(JSON.parse(f.store['venti-save:u1']).mapa === 'rua', 'preserva backup anterior');
    ok(f.upserts[0].r.jogador_id === 'u2', 'envio identifica o jogador atual');
    f.conta(null);
    ok(f.S.salvaAgora({ mapa: 'rua', x: 1, y: 1 }) === null && f.S.local() === null, 'logout não grava na conta anterior');
  }
  console.log('2. reconciliação por atualizado_em, inclusive reset');
  for (const [local, remoto, mapa, envios] of [
    [save('rua', dia('05')), save('lago', dia('04')), 'rua', 1],
    [save('rua', dia('04')), save('lago', dia('05')), 'lago', 0],
    [null, save('datalab'), 'datalab', 0],
    [save(), null, 'rua', 1],
    [null, null, null, 0],
    [save(), { mapa: null, x: null, y: null, direcao: null, intro_concluida: false, atualizado_em: dia('05') }, null, 0],
    [{ mapa: null, x: null, y: null, direcao: null, intro_concluida: false, atualizado_em: dia('05') }, save(), null, 1],
  ]) {
    const f = ambiente({ local, remoto });
    const v = await f.S.carrega();
    ok((v && v.mapa) === mapa, 'escolhe mapa/reset mais recente');
    ok(f.upserts.length === envios, 'envia apenas quando cache vence');
    ok(f.selects[0].campo === 'jogador_id' && f.selects[0].uid === 'u1', 'SELECT filtra a própria conta');
    if (v) ok(JSON.stringify(v) === JSON.stringify(f.S.local()), 'reconciliação atualiza backup');
  }
  console.log('3. gravação imediata, mudanças e validação');
  {
    const f = ambiente();
    await f.S.carrega();
    const estado = { mapa: 'faculdade', x: 0, y: -2.5, direcao: 'ne' };
    const promessa = f.S.salva(estado);
    ok(f.S.local().x === 0 && f.S.local().intro_concluida, 'salva grava antes de devolver Promise');
    await promessa;
    const ts = f.S.local().atualizado_em;
    await f.S.salva(estado);
    ok(f.upserts.length === 1 && f.S.local().atualizado_em === ts, 'parado não envia nem renova timestamp');
    for (const mudanca of [{ x: 2 }, { y: 3 }, { direcao: 'o' }, { mapa: 'aeroporto' }, { mapa: 'datalab' }]) {
      Object.assign(estado, mudanca); await f.S.salva(estado);
    }
    ok(f.upserts.length === 6, 'envia mudanças em cada campo (inclui aeroporto)');
    for (const invalido of [null, {}, { ...estado, mapa: 'aviao' }, { ...estado, x: NaN },
      { ...estado, y: Infinity }, { ...estado, x: '1' }, { ...estado, direcao: {} }]) await f.S.salva(invalido);
    ok(f.upserts.length === 6 && f.S.local().mapa === 'datalab', 'entrada inválida não afeta backup/remoto');
    ok(f.upserts[0].opt.onConflict === 'jogador_id', 'upsert na chave do jogador');
    const imediato = f.S.salvaAgora({ ...estado, mapa: 'lago' });
    ok(imediato && typeof imediato.then === 'undefined' && f.S.local().mapa === 'lago', 'salvaAgora é síncrono');
    ok(f.upserts.length === 7, 'best-effort inicia imediatamente quando livre');
    await tick();
    await f.S.reinicia();
    const reset = f.S.local();
    ok(reset.intro_concluida === false && reset.mapa === null && reset.x === null && reset.y === null && reset.direcao === null, 'reset limpa todo estado');
    ok(f.remoto.intro_concluida === false && f.remoto.mapa_atual === null, 'reset também no remoto');
  }
  console.log('4. erros, cache corrompido e identidade indisponível');
  {
    const f = ambiente({ local: save() });
    f.erroSelect = true;
    ok((await f.S.carrega()).mapa === 'rua', 'SELECT falha: preserva backup');
    f.erroUpsert = true;
    const estado = { mapa: 'lago', x: 1, y: 2 };
    await f.S.salva(estado);
    ok(f.S.local().mapa === 'lago', 'rede falha: backup continua');
    f.erroUpsert = false;
    await f.S.salva(estado);
    ok(f.upserts.length === 2 && f.remoto.mapa_atual === 'lago', 'falha permite retry sem mover');
  }
  for (const local of ['{', '{}', JSON.stringify({ ...save(), mapa: '../x' }), JSON.stringify({ ...save(), atualizado_em: 'x' })]) {
    const f = ambiente({ local, remoto: save('lago') });
    ok((await f.S.carrega()).mapa === 'lago', 'ignora cache inválido');
  }
  {
    const f = ambiente({ offline: true, local: save() });
    ok(await f.S.carrega() === null, 'sem usuário não usa cache de outra pessoa');
    await f.S.salva({ mapa: 'rua', x: 1, y: 2 }); await f.S.reinicia();
    ok(f.S.salvaAgora({ mapa: 'rua', x: 1, y: 2 }) === null, 'sem sessão: APIs seguras');
  }
  {
    const f = ambiente({ bloqueado: true, remoto: save() });
    ok((await f.S.carrega()).mapa === 'rua', 'remoto funciona sem localStorage');
    await f.S.salva({ mapa: 'lago', x: 1, y: 2 });
    ok(f.remoto.mapa_atual === 'lago', 'quota/bloqueio não impede envio');
  }
  console.log('5. concorrência e inicialização pendente');
  {
    const envio = defer(), f = ambiente({ envio });
    await f.S.carrega();
    const a = f.S.salva({ mapa: 'rua', x: 1, y: 2 });
    const b = f.S.salva({ mapa: 'rua', x: 1, y: 2 });
    ok(f.upserts.length === 1, 'deduplica envio ainda pendente');
    const reset = f.S.reinicia();
    await tick();
    ok(f.S.local().intro_concluida === false && f.upserts.length === 1, 'reset local imediato e remoto espera anterior');
    envio.resolve(); await Promise.all([a, b, reset]);
    ok(f.upserts.length === 2 && f.remoto.intro_concluida === false, 'reset é último envio');
  }
  {
    const leitura = defer(), f = ambiente({ remoto: save('lago'), leitura });
    const carga = f.S.carrega(); await tick();
    await f.S.salva({ mapa: 'datalab', x: 9, y: 8 });
    leitura.resolve();
    ok((await carga).mapa === 'datalab', 'SELECT atrasado não sobrescreve save feito durante carga');
    ok(f.upserts.length === 1, 'SELECT atrasado não reenvia save já enviado');
  }
  {
    const inicio = defer(), f = ambiente({ inicio });
    const p = f.S.salva({ mapa: 'faculdade', x: 1, y: 2 });
    inicio.resolve({ client: f.client, user: { id: 'u1' } });
    await p;
    ok(f.S.local().mapa === 'faculdade' && f.upserts.length === 1, 'salva aguarda identidade na inicialização');
  }
  console.log('6. migration e inclusão no app');
  {
    const sql = src('supabase/migrations/20261208000000_save_jogador.sql');
    ok(/enable row level security/i.test(sql), 'RLS ligado');
    ok(/'aeroporto'/.test(sql), 'migration aceita aeroporto');
    ok(/revoke all on public.save_jogador from anon, authenticated/i.test(sql), 'revoga grants prévios');
    ok(/grant select, insert, update on public.save_jogador to authenticated/i.test(sql), 'só ações autorizadas');
    for (const acao of ['select', 'insert', 'update']) ok(new RegExp('for ' + acao + '\\s+to authenticated', 'i').test(sql), 'policy ' + acao);
    ok((sql.match(/\(select auth.uid\(\)\) = jogador_id/g) || []).length === 4, 'USING e WITH CHECK isolam jogador');
    ok(/references auth.users \(id\) on delete cascade/i.test(sql), 'exclusão em cascata');
    ok(/progresso.js"><\/script>\s*<script src="assets\/js\/save.js"/.test(src('index.html')), 'script após progresso');
    ok(src('sw.js').includes('"/assets/js/save.js"'), 'save no precache');
  }
  console.log(`\n${passes} ok, ${fails} falhas`);
  process.exitCode = fails ? 1 : 0;
})().catch((e) => { console.error(e); process.exitCode = 1; });
