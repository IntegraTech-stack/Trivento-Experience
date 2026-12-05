// Pontos, tentativas e ranking no modo local (assets/js/desafios.js): node tests/desafios.test.cjs [diretório-do-projeto]
const path = require('path'), fs = require('fs');
const repo = process.argv[2] || path.resolve(__dirname, '..');
const store = {};
global.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
global.window = { DL: {} };   // sem DL.Supa: modo local
const DL = window.DL;
let perfil = null;
DL.Perfil = { atual: () => perfil };
new Function(fs.readFileSync(path.join(repo, 'assets/js/desafios.js'), 'utf8'))();
const D = DL.Desafios, R = DL.Ranking;
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('  FALHOU:', m); } };

(async () => {
  console.log('0. sem DL.Supa, modo local');
  ok(DL.Backend.modo === 'local' && (await DL.Backend.pronto()) === null, 'modo local');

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

  console.log('5b. minigame: vale o recorde (convertido para até 300 no geral), só a diferença soma');
  perfil = { id: 'v1', apelido: 'Ana', tipo: 'visitante' };
  const antesAna = (await R.listar({})).find((l) => l.id === 'v1').pontos;
  let m = await D.registrarMinigame('agro_drone', 400, Promise.resolve(null), 50);
  ok(m.motivo === 'recorde' && m.geral === 150 && m.ganho === 150, '400 de 800 vale 150 no ranking geral');
  ok(m.melhorouJogo && m.recordeJogo.pontos === 400 && m.recordeJogo.tempo === 50, 'recorde do minigame guarda pontos brutos e tempo');
  m = await D.registrarMinigame('agro_drone', 300, null, 20);
  ok(m.motivo === 'sem-recorde' && m.recorde === 150 && !m.melhorouJogo, 'partida pior não muda nada');
  m = await D.registrarMinigame('agro_drone', 400, null, 41.27);
  ok(m.motivo === 'sem-recorde' && m.melhorouJogo && D.recordeJogo('agro_drone').tempo === 41.3, 'mesmos pontos em menos tempo melhora só o ranking do minigame');
  m = await D.registrarMinigame('agro_drone', 9999, null, 30);
  ok(m.motivo === 'recorde' && m.recorde === 300 && m.ganho === 150, 'pontuação limitada ao máximo (800 → 300)');
  ok((await R.listar({})).find((l) => l.id === 'v1').pontos === antesAna + 300, 'ranking geral soma o recorde');
  ok(D.estado('agro_drone') === 'aberto', 'minigame nunca bloqueia');

  console.log('5c. ranking do minigame: pontos, depois menor tempo, depois quem fez primeiro');
  perfil = { id: 'a1', apelido: 'Beto', tipo: 'aluno' };
  await D.registrarMinigame('agro_drone', 620, null, 48);
  perfil = { id: 'v2', apelido: 'Caio', tipo: 'visitante' };
  await D.registrarMinigame('agro_drone', 620, null, 39.5);
  perfil = { id: 'v3', apelido: 'Duda', tipo: 'visitante' };
  await D.sincronizarPerfil();
  await new Promise((res) => setTimeout(res, 5));
  await D.registrarMinigame('agro_drone', 620, null, 39.5);
  const mg = await R.listarMinigame('agro_drone');
  ok(mg.map((l) => l.apelido).join(',') === 'Ana,Caio,Duda,Beto', 'ordem do minigame: ' + mg.map((l) => l.apelido + ' ' + l.pontos + '/' + l.tempo).join(', '));
  const cmp = R.compararMinigame;
  ok(cmp({ pontos: 500, tempo: 90 }, { pontos: 400, tempo: 10 }) < 0, 'mais pontos vence, mesmo mais lento');
  ok(cmp({ pontos: 500, tempo: 30 }, { pontos: 500, tempo: 31 }) < 0, 'empate de pontos: menor tempo vence');
  ok(cmp({ pontos: 500, tempo: 30, em: 1 }, { pontos: 500, tempo: 30, em: 2 }) < 0, 'empate total: quem fez primeiro');
  ok(cmp({ pontos: 500, tempo: 99 }, { pontos: 500, tempo: null }) < 0, 'sem tempo fica atrás no empate');
  ok(!JSON.stringify(mg).includes('@'), 'ranking do minigame não expõe e-mail');
  perfil = { id: 'v1', apelido: 'Ana', tipo: 'visitante' };

  console.log('6. nada de bolsa nem contato no navegador');
  const fonte = ['assets/js/desafios.js', 'assets/js/perfil.js', 'assets/js/ui/ranking.js', 'assets/js/minigames/agro-drone.js', 'assets/js/minigames/agro-drone-logica.js']
    .map((f) => fs.readFileSync(path.join(repo, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/ \/\/ .*$/gm, ''))
    .join('\n');
  const achado = fonte.split('\n').find((l) => /até 30%|bolsa/i.test(l));
  ok(!achado, 'texto de bolsa no jogo: ' + achado);
  ok(!JSON.stringify(geral).includes('@'), 'ranking não expõe e-mail');

  console.log('7. com o DL.Supa do login do jogo');
  {
    // DL.Supa offline (sem config ou sem rede): resolve null → segue local
    const w = { DL: { Supa: { pronto: Promise.resolve(null) }, Perfil: { atual: () => ({ id: 'x', apelido: 'X', tipo: 'visitante' }) } } };
    global.window = w;
    new Function(fs.readFileSync(path.join(repo, 'assets/js/desafios.js'), 'utf8'))();
    ok(w.DL.Backend.modo === 'supabase', 'antes de responder, assume que vai ter servidor');
    const r = await w.DL.Desafios.responder('agro_adubo', '300', true);
    ok(r.motivo === 'ok' && w.DL.Backend.modo === 'local', 'DL.Supa offline: pontua no modo local');
  }
  {
    // DL.Supa online: as respostas vão para a função do servidor, com a sessão do login
    const chamadas = [];
    const client = {
      rpc: (nome, args) => { chamadas.push({ nome, args }); return Promise.resolve({ data: { motivo: 'ok', pontos: 100 }, error: null }); },
      auth: { getSession: () => Promise.resolve({ data: { session: { user: { id: 'u-conta', email: 'ana@x.com', is_anonymous: false } } } }) },
      from: (t) => ({ select: () => ({ eq: (c, v) => ({
        maybeSingle: () => Promise.resolve({ data: t === 'perfis' && v === 'u-conta' ? { id: 'u-conta', tipo: 'visitante', apelido: 'Ana' } : null, error: null }),
      }) }) }),
    };
    const w = { DL: { Supa: { pronto: Promise.resolve({ client, user: { id: 'u-conta' } }) }, Perfil: { atual: () => ({ id: 'u-conta', apelido: 'Ana', tipo: 'visitante' }) } } };
    global.window = w;
    new Function(fs.readFileSync(path.join(repo, 'assets/js/desafios.js'), 'utf8'))();
    const r = await w.DL.Desafios.responder('agro_irrigacao', '30000', false);
    ok(r.motivo === 'ok' && chamadas.length === 1 && chamadas[0].nome === 'responder_desafio', 'online: quem confere é o servidor (mesmo com certo = false no navegador)');
    ok((await w.DL.Backend.usuario()).id === 'u-conta', 'usuário vem da sessão do DL.Supa');
    ok((await w.DL.Backend.perfilDoBanco('u-conta')).apelido === 'Ana', 'recupera o perfil público da conta');
    const fonte = fs.readFileSync(path.join(repo, 'assets/js/desafios.js'), 'utf8');
    ok(!/cdn\.jsdelivr|createElement\('script'\)/.test(fonte), 'não carrega biblioteca de CDN (a CSP do index.html bloqueia)');
  }

  console.log(`\n${passes} ok, ${fails} falhas`);
  process.exit(fails ? 1 : 0);
})();
