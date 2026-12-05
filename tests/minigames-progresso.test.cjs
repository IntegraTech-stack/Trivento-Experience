// Progresso dos minigames de engenharia + Supabase (assets/js/minigames/comum.js): node tests/minigames-progresso.test.cjs [diretório-do-projeto]
const path = require('path'), fs = require('fs');
const repo = process.argv[2] || path.resolve(__dirname, '..');
const src = (f) => fs.readFileSync(path.join(repo, f), 'utf8');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('  FALHOU:', m); } };

function ambiente(local, supa) {
  const store = {}; if (local) store['venti-minigames'] = JSON.stringify(local);
  global.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
  global.document = { getElementById: () => null, body: null, addEventListener() {} };
  // (o comum.js só precisa destes pedaços do jogo para carregar)
  global.window = { DL: { R() {}, mk() {}, shade: (c) => c, Arte: { text() {}, textW: () => 0, disc() {} } } };
  if (supa) window.DL.Supa = supa;
  new Function(src('assets/js/minigames/comum.js'))();
  return { P: window.DL.MiniEng.Progresso, store };
}
// Supabase falso: guarda as linhas do jogador e registra as chamadas da função
function supaFalso(remoto, { erroSelect } = {}) {
  const linhas = remoto.map((r) => Object.assign({}, r)), rpcs = [];
  const client = {
    from: () => ({ select: () => Promise.resolve(erroSelect ? { data: null, error: { message: 'x' } } : { data: linhas.map((r) => Object.assign({}, r)), error: null }) }),
    rpc: (nome, a) => {
      rpcs.push({ nome, a });
      const l = linhas.find((r) => r.minigame === a.p_minigame && r.fase === a.p_fase);
      if (l) l.estrelas = Math.max(l.estrelas, a.p_estrelas); else linhas.push({ minigame: a.p_minigame, fase: a.p_fase, estrelas: a.p_estrelas });
      return Promise.resolve({ error: null });
    },
  };
  return { supa: { pronto: Promise.resolve({ client, user: { id: 'u1' } }) }, linhas, rpcs };
}

(async () => {
  console.log('1. offline (sem DL.Supa): só localStorage, ignora lixo do cache');
  {
    const { P, store } = ambiente({ ponte: { 0: 2, 1: 9 }, xx: { 0: 3 }, cidade: { 5: 1 } });
    ok(P.estrelas('ponte', 0) === 2 && P.estrelas('ponte', 1) === 0, 'lê só fase/estrelas válidas');
    ok(P.estrelas('xx', 0) === 0 && P.vencidas('cidade') === 0, 'ignora minigame e fase inventados');
    P.vence('ponte', 0, 1);
    ok(P.estrelas('ponte', 0) === 2, 'estrela não piora');
    P.vence('ponte', 0, 3); P.vence('cidade', 1, 2); P.vence('ponte', 4, 3); P.vence('ponte', 1, 7);
    ok(P.estrelas('ponte', 0) === 3 && P.estrelas('cidade', 1) === 2, 'melhora e grava');
    ok(JSON.parse(store['venti-minigames']).ponte[0] === 3, 'grava no cache');
    ok(P.estrelas('ponte', 4) === 0 && P.estrelas('ponte', 1) === 0, 'recusa fase/estrelas fora da faixa');
    ok((await P.sincronizado) === false, 'sincronizado = false offline');
  }

  console.log('2. sincroniza: fica com a maior de cada fase e sobe o que faltava');
  {
    const f = supaFalso([{ minigame: 'ponte', fase: 0, estrelas: 3 }, { minigame: 'cidade', fase: 0, estrelas: 1 }, { minigame: 'hack', fase: 0, estrelas: 3 }]);
    const { P, store } = ambiente({ ponte: { 0: 1, 1: 2 }, cidade: { 0: 3 } }, f.supa);
    ok((await P.sincronizado) === true, 'sincronizado = true');
    ok(P.estrelas('ponte', 0) === 3, 'o remoto melhor vence o local');
    ok(P.estrelas('ponte', 1) === 2 && P.estrelas('cidade', 0) === 3, 'o local melhor continua');
    ok(P.estrelas('hack', 0) === 0, 'ignora linha remota inválida');
    ok(JSON.parse(store['venti-minigames']).ponte[0] === 3, 'grava a união no cache');
    const subiu = f.rpcs.map((r) => r.a.p_minigame + r.a.p_fase + ':' + r.a.p_estrelas).sort().join(',');
    ok(subiu === 'cidade0:3,ponte1:2', 'sobe só o que o servidor não tinha ou tinha pior: ' + subiu);
    ok(f.rpcs.every((r) => r.nome === 'registra_minigame'), 'grava pela função registra_minigame');
  }

  console.log('3. vence: grava no Supabase na hora; não manda nada se não melhorou');
  {
    const f = supaFalso([]);
    const { P } = ambiente(null, f.supa);
    await P.sincronizado;
    P.vence('engrenagens', 2, 2);
    await new Promise((r) => setTimeout(r, 0));
    ok(f.rpcs.length === 1 && f.rpcs[0].a.p_estrelas === 2 && f.rpcs[0].a.p_fase === 2, 'chama registra_minigame');
    P.vence('engrenagens', 2, 1);
    await new Promise((r) => setTimeout(r, 0));
    ok(f.rpcs.length === 1, 'não chama de novo se não melhorou');
  }

  console.log('4. erro do Supabase (ex.: migration ainda não aplicada): segue no localStorage');
  {
    const f = supaFalso([], { erroSelect: true });
    const warn = console.warn; console.warn = () => {};
    const { P } = ambiente({ ponte: { 0: 2 } }, f.supa);
    ok((await P.sincronizado) === false, 'sincronizado = false com erro');
    ok(P.estrelas('ponte', 0) === 2, 'o local continua valendo');
    console.warn = warn;
  }

  console.log(fails ? `\n${fails} falha(s), ${passes} ok` : `\nTudo certo: ${passes} verificações.`);
  process.exit(fails ? 1 : 0);
})();
