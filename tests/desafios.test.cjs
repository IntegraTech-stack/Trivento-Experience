// Pontos, tentativas e ranking no modo local (assets/js/desafios.js): node tests/desafios.test.cjs [diretório-do-projeto]
const path = require('path'), fs = require('fs');
const repo = process.argv[2] || path.resolve(__dirname, '..');
const store = {};
global.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
global.window = { DL: {}, TRIVENTO_CONFIG: { supabaseUrl: '', supabaseAnonKey: '' } };
const DL = window.DL;
let perfil = null;
DL.Perfil = { atual: () => perfil };
new Function(fs.readFileSync(path.join(repo, 'assets/js/desafios.js'), 'utf8'))();
const D = DL.Desafios, R = DL.Ranking;
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('  FALHOU:', m); } };

(async () => {
  console.log('0. sem config, modo local');
  ok(DL.Backend.modo === 'local', 'modo local');

  console.log('1. os 8 cursos do plano têm desafio');
  const cursos = new Set(D.ids().map((id) => D.info(id).curso));
  for (const c of DL.Cursos) ok(cursos.has(c.id), 'curso sem desafio: ' + c.id);
  ok(DL.Cursos.length === 8, '8 cursos');

  console.log('2. sem perfil não pontua');
  ok((await D.responder('agro_adubo', '300', true)).motivo === 'sem-perfil', 'sem perfil');

  console.log('3. cada desafio pontua uma vez só');
  perfil = { id: 'v1', apelido: 'Ana', tipo: 'visitante' };
  await D.sincronizarPerfil();
  const r1 = await D.responder('agro_adubo', '300', true);
  ok(r1.motivo === 'ok' && r1.pontos === 100, 'primeiro acerto vale 100');
  ok((await D.responder('agro_adubo', '300', true)).motivo === 'repetido', 'segundo acerto não vale');
  ok(D.resumo().total === 100, 'total 100');

  console.log('4. ver a resolução ou errar demais bloqueia os pontos');
  await D.revelar('arq_area');
  ok((await D.responder('arq_area', '96', true)).motivo === 'revelado', 'revelado não pontua');
  let r;
  for (let i = 0; i < D.MAX_TENTATIVAS; i++) r = await D.responder('arq_rampa', '1', false);
  ok(r.motivo === 'erro' && r.restantes === 0, 'último erro avisa 0 restantes');
  ok(D.estado('arq_rampa') === 'bloqueado', 'bloqueado após ' + D.MAX_TENTATIVAS + ' erros');
  ok((await D.responder('arq_rampa', '9', true)).pontos === 0, 'bloqueado não pontua');

  console.log('5. ranking: ordem e desempate');
  perfil = { id: 'a1', apelido: 'Beto', tipo: 'aluno' };
  await D.sincronizarPerfil();
  await D.responder('integral', '0,8591', true); // 200
  perfil = { id: 'v2', apelido: 'Caio', tipo: 'visitante' };
  await D.sincronizarPerfil();
  await new Promise((res) => setTimeout(res, 5));
  await D.responder('ef_imc', '22,86', true); // 100, depois da Ana → perde o desempate
  const geral = await R.listar({});
  ok(geral.map((l) => l.apelido).join(',') === 'Beto,Ana,Caio', 'ordem geral: ' + geral.map((l) => l.apelido).join(','));
  const agro = await R.listar({ curso: 'agronomia' });
  ok(agro.length === 1 && agro[0].apelido === 'Ana', 'ranking por curso');

  console.log('5b. minigame: vale o recorde, só a diferença soma');
  perfil = { id: 'v1', apelido: 'Ana', tipo: 'visitante' };
  const antesAna = (await R.listar({})).find((l) => l.id === 'v1').pontos;
  let m = await D.registrarMinigame('agro_safra', 120, Promise.resolve(null));
  ok(m.motivo === 'recorde' && m.ganho === 120, 'primeira partida é recorde');
  m = await D.registrarMinigame('agro_safra', 90, null);
  ok(m.motivo === 'sem-recorde' && m.recorde === 120, 'partida pior não muda nada');
  m = await D.registrarMinigame('agro_safra', 9999, null);
  ok(m.motivo === 'recorde' && m.recorde === 300 && m.ganho === 180, 'pontuação limitada ao máximo (300)');
  ok((await R.listar({})).find((l) => l.id === 'v1').pontos === antesAna + 300, 'ranking soma o recorde');
  ok(D.estado('agro_safra') === 'aberto', 'minigame nunca bloqueia');

  console.log('6. nada de bolsa nem contato no navegador');
  const fonte = ['assets/js/desafios.js', 'assets/js/perfil.js', 'assets/js/ui/ranking.js']
    .map((f) => fs.readFileSync(path.join(repo, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/ \/\/ .*$/gm, ''))
    .join('\n');
  const achado = fonte.split('\n').find((l) => /até 30%|bolsa/i.test(l));
  ok(!achado, 'texto de bolsa no jogo: ' + achado);
  ok(!JSON.stringify(geral).includes('@'), 'ranking não expõe e-mail');

  console.log(`\n${passes} ok, ${fails} falhas`);
  process.exit(fails ? 1 : 0);
})();
