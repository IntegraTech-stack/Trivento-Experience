'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const flush = () => new Promise(setImmediate);
function setup() {
  let user = { id: 'a', user_metadata: { skin: 'marina' } }, callback, fail = null, gate = null;
  const writes = [];
  let retracks = 0;
  const auth = {
    getSession: async () => ({ data: { session: { user } } }),
    onAuthStateChange(fn) { callback = fn; },
    async updateUser(p) {
      writes.push(p);
      if (gate) await gate;
      if (fail) return { error: fail };
      user = { ...user, user_metadata: { ...user.user_metadata, ...p.data } };
      return { data: { user } };
    },
  };
  const DL = { Supa: { pronto: Promise.resolve({ user, client: { auth } }) },
    Online: { Realtime: { atualizarAvatar() { retracks++; } } } };
  vm.runInNewContext(fs.readFileSync('assets/js/academico.js', 'utf8'), { window: { DL }, setTimeout, console });
  return { DL, writes, auth, switch(next) { user = next; callback('SIGNED_IN', next ? { user: next } : null); },
    fail(e) { fail = e; }, gate(p) { gate = p; }, get user() { return user; }, get retracks() { return retracks; } };
}
(async () => {
  const t = setup(), A = t.DL.Academico;
  await A.pronto;
  assert.equal(A.cursos.length, 14);
  assert.equal(A.cursos.find((c) => c.id === 'ads').semestres, 5);
  for (const c of A.cursos) {
    assert.equal(A.normalizar({ curso: c.id, periodo: c.semestres }).periodo, c.semestres);
    assert.equal(A.normalizar({ curso: c.id, periodo: c.semestres + 1 }).curso, null);
    assert(Object.isFrozen(c));
  }
  assert.equal(A.formatar({ curso: 'ads', periodo: '4' }), '[ADS • 4º Período]');
  assert.equal(A.formatar({ curso: 'engenharia-civil', periodo: 2 }), '[Eng. Civil • 2º Período]');
  for (const p of [null, {}, { curso: '<img>', periodo: 1 }, { curso: 'ads', periodo: true },
    { curso: 'ads', periodo: 1.5 }, { curso: 'ads', periodo: 0 }, { curso: 'ads', periodo: {} }]) {
    assert.equal(A.formatar(p), '[DESENVOLVEDOR]');
  }
  const badge = {};
  A.badge(badge, A.atual()); assert(badge.className.includes('--dev'));
  const curso = { value: '', addEventListener(e, fn) { this.change = fn; } }, periodo = {};
  const preencher = A.selecionar(curso, periodo);
  assert(periodo.disabled);
  curso.value = 'ads'; curso.change();
  assert(!periodo.disabled); assert(periodo.innerHTML.includes('5º Período')); assert(!periodo.innerHTML.includes('6º'));
  preencher({ curso: 'agronomia', periodo: 10 }); assert.equal(periodo.value, '10');
  curso.value = 'ads'; curso.change(); assert.equal(periodo.value, '');
  const changes = []; A.on((p) => changes.push(p));
  await A.salvar({ curso: 'ads', periodo: 4 });
  assert.equal(t.writes[0].data.curso, 'ads'); assert.equal(t.writes[0].data.periodo, 4);
  assert.equal(t.user.user_metadata.skin, 'marina', 'updateUser atualiza apenas os dois metadados');
  assert.equal(A.atual().periodo, 4); assert(t.retracks >= 2); assert.equal(changes.at(-1).curso, 'ads');
  await assert.rejects(A.salvar({ curso: 'ads', periodo: 6 }), /válidos/);
  t.fail(new Error('rede'));
  await assert.rejects(A.salvar({ curso: 'agronomia', periodo: 2 }), /rede/);
  assert.equal(A.atual().curso, 'ads', 'falha não substitui a tag persistida'); t.fail(null);
  const switching = A.salvar({ curso: 'ads', periodo: 2 });
  t.switch({ id: 'b', user_metadata: {} });
  await assert.rejects(switching, /conta/); await new Promise((r) => setTimeout(r, 5));
  assert.equal(A.formatar(A.atual()), '[DESENVOLVEDOR]', 'não herda a tag da outra conta');
  const writes = t.writes.length;
  t.switch(null); await new Promise((r) => setTimeout(r, 5));
  await assert.rejects(A.salvar({ curso: 'ads', periodo: 2 }), /conta/);
  assert.equal(t.writes.length, writes);
  console.log('academico: catálogo oficial, limites, badge, selects, Auth, erros e isolamento de conta OK');
})().catch((e) => { console.error(e); process.exitCode = 1; });
