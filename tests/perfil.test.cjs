// Perfil aluno/visitante preso à conta do login do jogo e regras do cadastro (assets/js/perfil.js + DL.Supa): node tests/perfil.test.cjs [diretório-do-projeto]
const path = require('path'), fs = require('fs');
const repo = process.argv[2] || path.resolve(__dirname, '..');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('  FALHOU:', m); } };
const tique = () => new Promise((r) => setTimeout(r, 5));

const store = {};
global.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
store['trivento-perfil'] = JSON.stringify({ id: 'anon-1', tipo: 'visitante', apelido: 'Ana' });

let sessao = { user: { id: 'anon-1', is_anonymous: true } };
let aoTrocar = null;
const banco = { 'conta-2': { id: 'conta-2', tipo: 'aluno', apelido: 'Beto' } };
const sincronizados = [];
const sb = {
  auth: {
    onAuthStateChange: (cb) => { aoTrocar = cb; },
    signOut: async () => { sessao = null; },
    signInAnonymously: async () => { sessao = { user: { id: 'anon-novo', is_anonymous: true } }; return { data: { user: sessao.user } }; },
  },
};
global.window = {
  addEventListener: () => {},
  DL: {
    game: { loadMap: () => {}, toast: () => {} },
    Backend: {
      modo: 'supabase',
      pronto: async () => sb,
      usuario: async () => (sessao ? sessao.user : null),
      perfilDoBanco: async (uid) => banco[uid] || null,
      criarPerfil: async () => (sessao ? sessao.user.id : null),
    },
    Desafios: { sincronizarPerfil: async () => { sincronizados.push(window.DL.Perfil.atual() && window.DL.Perfil.atual().id); } },
  },
};
new Function(fs.readFileSync(path.join(repo, 'assets/js/perfil.js'), 'utf8'))();
const P = window.DL.Perfil;

(async () => {
  await tique();
  console.log('1. o perfil do cache vale para a conta da sessão');
  ok(P.atual() && P.atual().id === 'anon-1', 'mesma conta: perfil do cache');
  ok(typeof aoTrocar === 'function', 'acompanha as trocas de conta (onAuthStateChange)');

  console.log('2. entrou com outra conta que já tem cadastro: traz do banco');
  aoTrocar('SIGNED_IN', { user: { id: 'conta-2', is_anonymous: false, email: 'beto@x.com', user_metadata: { nome: 'Beto Silva' } } });
  await tique();
  ok(P.atual() && P.atual().id === 'conta-2' && P.atual().apelido === 'Beto' && P.atual().tipo === 'aluno', 'perfil da conta nova veio do banco');
  ok(P.atual().nome === 'Beto Silva', 'nome da conta (tela de login) vai para o perfil');
  ok(sincronizados.includes('conta-2'), 'sincroniza os pontos da conta nova');

  console.log('3. entrou com conta sem cadastro: pede cadastro (o perfil anterior não vale)');
  aoTrocar('SIGNED_IN', { user: { id: 'conta-3', is_anonymous: false, email: 'caio@x.com' } });
  await tique();
  ok(P.atual() === null, 'sem perfil para a conta nova');

  console.log('4. salvar usa a conta da sessão');
  sessao = { user: { id: 'conta-3' } };
  const p = await P.salvar({ tipo: 'visitante', nome: 'Caio', apelido: 'Caio', email: 'caio@x.com', whatsapp: '94999999999', curso: 'agronomia' });
  ok(p.id === 'conta-3' && P.atual().id === 'conta-3', 'perfil gravado com o id da conta');

  console.log('5. trocar jogador: sai da conta e volta anônimo, sem perfil');
  await P.sair();
  await tique();
  ok(P.atual() === null, 'perfil esquecido');
  ok(sessao && sessao.user.id === 'anon-novo', 'nova sessão anônima (o DL.Supa continua funcionando)');

  console.log('6. regras do cadastro (usadas pela tela de login)');
  global.window.DL.Cursos = [{ id: 'agronomia', nome: 'Agronomia' }];
  const base = { nome: 'Ana Souza', apelido: 'Ana', aceite: true, maioridade: true };
  const V = (tipo, extra, o) => P.validar(tipo, Object.assign({}, base, extra), o);
  ok(V('aluno', { ra: '123456' }) === null, 'aluno válido');
  ok(V('aluno', { ra: '12a456' }).campo === 'ra' && V('aluno', { ra: '123' }).campo === 'ra', 'RA só números, 6 a 12');
  const vis = { email: 'ana@x.com', whatsapp: '(94) 9 9999-9999', curso: 'agronomia' };
  ok(V('visitante', vis) === null, 'visitante válido');
  ok(V('visitante', Object.assign({}, vis, { email: 'ana@x' })).campo === 'email', 'e-mail inválido');
  ok(V('visitante', Object.assign({}, vis, { whatsapp: '9999-9999' })).campo === 'whatsapp', 'WhatsApp sem DDD');
  ok(V('visitante', Object.assign({}, vis, { whatsapp: '+55 94 99999-9999' })) === null, 'WhatsApp com +55 vale');
  ok(V('visitante', Object.assign({}, vis, { curso: 'medicina' })).campo === 'curso', 'curso fora da lista');
  ok(V('visitante', Object.assign({}, vis, { aceite: false })).campo === 'aceite', 'termos obrigatórios');
  ok(V('aluno', { ra: '123456', maioridade: false }).campo === 'maioridade', 'idade obrigatória');
  ok(V('aluno', { ra: '123456', nome: '' }, { semNome: true }) === null, 'completar cadastro pode vir sem nome');
  const d = P.dados('visitante', Object.assign({}, base, vis, { email: ' Ana@X.com ', whatsapp: '+55 (94) 9 9999-9999' }));
  ok(d.email === 'ana@x.com' && d.whatsapp === '94999999999' && d.tipo === 'visitante' && d.aceiteTermos, 'dados limpos para o banco');
  ok(!/bolsa/i.test(fs.readFileSync(path.join(repo, 'assets/js/ui/login.js'), 'utf8')), 'tela de login não fala de bolsa');

  console.log('7. o login abre na chegada à faculdade (sem cadastro), não antes');
  {
    const g = window.DL.game, aberturas = [];
    window.DL.MAPS = { faculdade: { id: 'faculdade' }, aeroporto: { id: 'aeroporto' } };
    window.DL.Login = { aberto: false, abrir: (cb, o) => aberturas.push(o) };
    // loadMap original do jogo (o perfil.js embrulhou o do stub): troca o mapa atual
    g.loadMap('aeroporto'); g.map = window.DL.MAPS.aeroporto;
    await new Promise((r) => setTimeout(r, 700));
    ok(aberturas.length === 0, 'aeroporto: não abre');
    g.loadMap('faculdade'); g.map = window.DL.MAPS.faculdade;
    await new Promise((r) => setTimeout(r, 700));
    ok(aberturas.length === 1 && aberturas[0].fechavel === true && /faculdade/i.test(aberturas[0].motivo), 'faculdade sem cadastro: abre, com "Agora não"');
    g.loadMap('faculdade');
    await new Promise((r) => setTimeout(r, 700));
    ok(aberturas.length === 1, 'só pergunta uma vez por visita');
    const menu = fs.readFileSync(path.join(repo, 'assets/js/ui/menu.js'), 'utf8');
    ok(!/DL\.Login\.abrir/.test(menu), 'o menu inicial não abre o login');
  }

  console.log(`\n${passes} ok, ${fails} falhas`);
  process.exit(fails ? 1 : 0);
})();
