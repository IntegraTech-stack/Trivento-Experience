'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const criarDom = require('./helpers/ui-dom.cjs');
const flush = () => new Promise(setImmediate);
(async () => {
  const dom = criarDom(), writes = [], profiles = [];
  let user = { id: 'anon', user_metadata: {} }, signup;
  const auth = {
    onAuthStateChange() {}, getSession: async () => ({ data: { session: { user } } }),
    async signUp(p) { signup = p; user = { id: 'aluno', email: p.email, user_metadata: p.options.data }; return { data: { user, session: { user } } }; },
    async updateUser(p) { writes.push(p); user.user_metadata = { ...user.user_metadata, ...p.data }; return { data: { user } }; },
    async signInWithPassword() { return { data: { user } }; },
  };
  const DL = { Supa: { pronto: Promise.resolve({ user, client: { auth } }) }, Cursos: [{ id: 'interesse', nome: 'Curso visitante' }],
    Perfil: { atual: () => null, validar: () => null, dados: (tipo, c) => ({ tipo, nome: c.nome, apelido: c.apelido, ra: c.ra, aceiteTermos: 'aceito' }),
      salvar: async (p) => profiles.push(p), trocouConta: async () => {}, daConta: async () => null } };
  const context = vm.createContext({ window: { DL, addEventListener() {} }, document: dom.document, setTimeout, console });
  for (const f of ['academico.js', 'ui/login.js']) vm.runInContext(fs.readFileSync('assets/js/' + f, 'utf8'), context);
  await DL.Academico.pronto;
  DL.Login.abrir();
  const get = (id) => dom.byId.get(id), root = get('login'), form = get('loginFormCriar');
  assert(get('loginCurso').markup.includes('Curso visitante'), 'curso de interesse preservado');
  get('loginNome').value = 'Ana Silva'; get('loginEmailCriar').value = 'ana@example.com';
  get('loginSenhaCriar').value = get('loginSenhaConf').value = 'senha123';
  form.elements.apelido.value = 'Ana'; form.elements.ra.value = '123456';
  root.dispatch('submit', { target: form }); await flush();
  assert.equal(signup, undefined, 'não cria conta com tag inválida');
  form.elements.curso.value = 'ads'; form.elements.curso.dispatch('change'); form.elements.periodo.value = '4';
  root.dispatch('submit', { target: form }); await flush(); await flush();
  assert.equal(signup.options.data.curso, 'ads'); assert.equal(signup.options.data.periodo, 4);
  assert.equal(signup.options.data.ra, '123456'); assert.equal(profiles.length, 1);
  assert.equal(DL.Academico.atual().curso, 'ads');
  // Conta antiga sem perfil: completar grava a tag via updateUser antes de salvar o cadastro.
  user = { id: 'antiga', email: 'antiga@example.com', user_metadata: {} };
  DL.Login.abrir(); get('loginEmail').value = user.email; get('loginSenha').value = 'senha123';
  root.dispatch('submit', { target: get('loginFormEntrar') }); await flush(); await flush();
  const comp = get('loginFormCompletar');
  assert.equal(comp.hidden, false);
  comp.elements.nome.value = 'Ana Antiga'; comp.elements.apelido.value = 'Antiga'; comp.elements.ra.value = '123456';
  comp.elements.curso.value = 'engenharia-civil'; comp.elements.curso.dispatch('change'); comp.elements.periodo.value = '2';
  root.dispatch('submit', { target: comp }); await flush(); await flush();
  assert.equal(writes.length, 1); assert.equal(writes[0].data.periodo, 2); assert.equal(writes[0].data.curso, 'engenharia-civil');
  assert.equal(profiles.length, 2);
  DL.game = { locked: false, keys: { clear() {} } };
  vm.runInContext(fs.readFileSync('assets/js/ui/perfil-painel.js', 'utf8'), context);
  DL.PerfilPainel.abrir(); await flush();
  assert.equal(get('perfilTag').textContent, '[Eng. Civil • 2º Período]');
  get('perfilCurso').value = 'ads'; get('perfilCurso').dispatch('change');
  assert(!get('perfilPeriodo').markup.includes('6º Período'));
  get('perfilPeriodo').value = '5'; get('perfilAcademicoForm').dispatch('submit'); await flush(); await flush();
  assert.equal(writes.at(-1).data.curso, 'ads'); assert.equal(writes.at(-1).data.periodo, 5);
  assert.equal(get('perfilTag').textContent, '[ADS • 5º Período]');
  const hudBadge = get('perfilHudBtn').querySelector('.academico-badge');
  assert.equal(hudBadge.textContent, '[ADS • 5º Período]');
  assert.equal(get('perfilTagMsg').textContent, 'Tag salva!');
  DL.PerfilPainel.fechar(); assert.equal(DL.game.locked, false);
  console.log('login-academico: validação, signUp metadata, completar/updateUser e curso visitante preservado OK');
})().catch((e) => { console.error(e); process.exitCode = 1; });
