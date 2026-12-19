// TODO minigame do jogo precisa estar ligado ao ranking: node tests/minigames-ranking.test.cjs [diretório-do-projeto]
//
// Procura os minigames no código (base DL.Minigame / janela própria em assets/js/minigames/*.js e base de
// engenharia DL.MiniEng.registrar) e confere, para cada um:
//   1. uma linha no CATALOGO de assets/js/desafios.js (tipo 'minigame', pontos, duracao, brutoMax);
//   2. a mesma linha na tabela desafios de alguma migration (supabase/migrations/*.sql), com os mesmos números.
// Também trava a nota máxima de BOLSA (no banco: contas + a primeira partida de minigame, congelada). As faixas
// de bolsa_faixas são absolutas, então mudar esse máximo tem que ser de propósito (atualize BOLSA_MAX_ESPERADO
// aqui e revise bolsa_faixas).
// E testa a ligação da base de engenharia: estrelas → pontos no ranking.
const path = require('path'), fs = require('fs');
const repo = process.argv[2] || path.resolve(__dirname, '..');
const src = (f) => fs.readFileSync(path.join(repo, f), 'utf8');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('  FALHOU:', m); } };

const BOLSA_MAX_ESPERADO = 3000;  // contas 2.700 + um minigame (o que vale mais: 300)
const MAX_MINIGAMES_POR_CURSO = 300;

function carregarDesafios(extra) {
  const store = {};
  global.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  global.window = Object.assign({ DL: {} }, extra || {});
  new Function(src('assets/js/desafios.js'))();
  return window.DL;
}

(async () => {
  const DL = carregarDesafios();
  const D = DL.Desafios;

  console.log('1. todo minigame do código está no CATALOGO');
  const dir = path.join(repo, 'assets/js/minigames');
  const achados = [];   // { desafio, arquivo }
  // (e o drone de precisão, que fica na pasta dele: drone/album.js registra o agro_drone)
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js')).concat(['drone/album.js'])) {
    const t = fs.readFileSync(path.join(dir, f), 'utf8');
    // Atividades didáticas podem optar explicitamente por não pontuar (sem catálogo/migration).
    if (/\branking:\s*false/.test(t)) {
      ok(!/\.(?:registrarMinigame|iniciarMinigame)\s*\(/.test(t), f + ': atividade local não envia pontos');
      continue;
    }
    // base de engenharia: registrar({ id: 'x', ..., desafio?: 'y' }) → desafio 'eng_x' (ou o desafio informado)
    for (const m of t.matchAll(/\.registrar\(\{([\s\S]*?)criar\s*\(/g)) {
      const id = (m[1].match(/\bid:\s*'([\w-]+)'/) || [])[1];
      const desafio = (m[1].match(/\bdesafio:\s*'([\w-]+)'/) || [])[1];
      if (id) achados.push({ desafio: desafio || 'eng_' + id, arquivo: f });
    }
    // janela própria ou base DL.Minigame: DL.Minigames[ID] = ... / DL.Minigames.id = ...
    for (const m of t.matchAll(/DL\.Minigames(?:\[\s*(\w+|'[\w-]+')\s*\]|\.(\w+))\s*=(?!=)/g)) {
      let id = m[2] || m[1];
      if (id && id[0] === "'") id = id.slice(1, -1);
      else if (id && m[1]) { const c = t.match(new RegExp('const\\s+' + id + "\\s*=\\s*'([\\w-]+)'")); id = c ? c[1] : null; }
      if (id) achados.push({ desafio: id, arquivo: f });
    }
  }
  console.log('   minigames encontrados: ' + achados.map((a) => a.desafio + ' (' + a.arquivo + ')').join(', '));
  ok(achados.length >= 4, 'acha os 4 minigames de hoje (agro_drone + 3 de engenharia)');
  for (const a of achados) {
    const info = D.info(a.desafio);
    ok(info && info.tipo === 'minigame', a.desafio + ' (' + a.arquivo + ') não está no CATALOGO de desafios.js como minigame');
    if (info) ok(info.pontos > 0 && info.brutoMax > 0 && info.duracao > 0, a.desafio + ': precisa de pontos, brutoMax e duracao');
  }

  console.log('2. todo minigame do CATALOGO está numa migration, com os mesmos números');
  const sql = fs.readdirSync(path.join(repo, 'supabase/migrations')).filter((x) => x.endsWith('.sql'))
    .map((x) => fs.readFileSync(path.join(repo, 'supabase/migrations', x), 'utf8')).join('\n');
  const noBanco = {};
  for (const m of sql.matchAll(/\(\s*'([\w-]+)'\s*,\s*'([\w-]+)'\s*,\s*(\d+)\s*,\s*'minigame'\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/g)) {
    noBanco[m[1]] = { curso: m[2], pontos: +m[3], duracao: +m[4], brutoMax: +m[5] };
  }
  const minigames = D.ids().filter((id) => D.info(id).tipo === 'minigame');
  for (const id of minigames) {
    const c = D.info(id), b = noBanco[id];
    ok(!!b, id + ' está no CATALOGO mas não em nenhuma migration (insert into public.desafios ...)');
    if (b) ok(b.curso === c.curso && b.pontos === c.pontos && b.duracao === c.duracao && b.brutoMax === c.brutoMax,
      id + ': números diferentes entre CATALOGO ' + JSON.stringify(c) + ' e migration ' + JSON.stringify(b));
  }
  const versoes = fs.readdirSync(path.join(repo, 'supabase/migrations')).filter((x) => x.endsWith('.sql')).map((x) => x.split('_')[0]);
  ok(new Set(versoes).size === versoes.length, 'cada migration tem uma versão diferente (o db push recusa repetidas): ' + versoes.join(', '));

  console.log('3. nota máxima de bolsa e limite por curso');
  const total = D.ids().reduce((s, id) => s + D.info(id).pontos, 0);
  const contas = D.ids().filter((id) => D.info(id).tipo !== 'minigame').reduce((s, id) => s + D.info(id).pontos, 0);
  const bolsaMax = contas + Math.max.apply(null, minigames.map((id) => D.info(id).pontos));
  ok(bolsaMax === BOLSA_MAX_ESPERADO, 'a nota máxima de bolsa mudou para ' + bolsaMax + ' (era ' + BOLSA_MAX_ESPERADO + '): revise bolsa_faixas e atualize BOLSA_MAX_ESPERADO');
  ok(/bolsa_minigame/.test(sql) && /on conflict \(perfil_id\) do nothing/.test(sql), 'banco guarda só a primeira partida de minigame para a bolsa');
  ok(/values \('visitante', 0, 10\)/.test(sql), 'todo visitante cadastrado tem a bolsa mínima (10% a partir de 0 ponto)');
  const porCurso = {};
  for (const id of minigames) porCurso[D.info(id).curso] = (porCurso[D.info(id).curso] || 0) + D.info(id).pontos;
  for (const c of Object.keys(porCurso)) ok(porCurso[c] <= MAX_MINIGAMES_POR_CURSO, 'minigames de ' + c + ' somam ' + porCurso[c] + ' (máximo ' + MAX_MINIGAMES_POR_CURSO + ')');
  console.log('   ranking: até ' + total + ' · bolsa: até ' + bolsaMax + ' · minigames por curso: ' + JSON.stringify(porCurso));

  console.log('4. base de engenharia: estrelas viram pontos no ranking');
  {
    const perfil = { id: 'v1', apelido: 'Ana', tipo: 'visitante' };
    const W = { DL: carregarDesafios() };
    W.DL.Perfil = { atual: () => perfil };
    Object.assign(W.DL, { R() {}, mk() {}, shade: (c) => c, Arte: { text() {}, textW: () => 0, disc() {} } });
    global.document = { getElementById: () => null };
    new Function(src('assets/js/minigames/comum.js'))();
    const M = W.DL.MiniEng, toasts = [];
    const game = { toast: (t) => toasts.push(t) };
    ok(M.desafioDe('ponte') === 'eng_ponte', 'ponte → desafio eng_ponte');
    M.Progresso.vence('ponte', 0, 3);
    M.Progresso.vence('ponte', 1, 2);
    let r = await M.pontuar('ponte', game);
    ok(r && r.motivo === 'recorde' && W.DL.Desafios.recorde('eng_ponte') === Math.round((5 * 100) / 9), '5 de 9 estrelas = ' + Math.round(500 / 9) + ' pts no ranking geral');
    ok(toasts.some((t) => /Engenharias/.test(t)), 'avisa os pontos ganhos');
    r = await M.pontuar('ponte', game);
    ok(r === null, 'sem estrela nova, não manda de novo');
    M.Progresso.vence('ponte', 2, 3);
    M.Progresso.vence('ponte', 1, 3);
    r = await M.pontuar('ponte', game);
    ok(r.motivo === 'recorde' && W.DL.Desafios.recorde('eng_ponte') === 100 && r.ganho === 100 - Math.round(500 / 9), '9 de 9 estrelas = 100 pts; só a diferença soma');
    const geral = await W.DL.Ranking.listar({ curso: 'engenharias' });
    ok(geral.length === 1 && geral[0].pontos === 100, 'aparece no ranking de Engenharias');
  }

  console.log(`\n${passes} ok, ${fails} falhas`);
  process.exit(fails ? 1 : 0);
})();
