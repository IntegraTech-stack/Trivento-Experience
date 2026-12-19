/* O "!" dos objetivos (assets/js/objetivos.js): tarefa certa, sequência e progresso salvo. */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const JS = fs.readFileSync(path.resolve(__dirname, '../assets/js/objetivos.js'), 'utf8');

function abre(storage = {}, extra = {}) {
  const porta = (id, to) => ({ id, kind: 'porta', to, tx: 1, ty: 1 });
  const conta = (id) => ({ id: 'ITEM-' + id, kind: 'atividade-aula', atividadeId: id, tx: 3, ty: 3 });
  const MAPS = {
    aeroporto: { items: [{ id: 'BALCAO', kind: 'ap', tx: 1, ty: 1 }, { id: 'PORTAO', kind: 'ap', tx: 5, ty: 5 }] },
    rua: { items: [{ id: 'PORTA', kind: 'rua-porta', tx: 1, ty: 1 }] },
    faculdade: { items: [porta('PORTA-A', 'faculdade-a'), porta('PORTA-B', 'faculdade-b'), porta('PORTA-VAZIA', 'faculdade-vazia')] },
    'faculdade-a': { items: [conta('c1'), conta('c2'), porta('PORTA', 'faculdade')] },
    'faculdade-b': { items: [{ id: 'JOGO', kind: 'minigame', minigameId: 'jogo', tx: 2, ty: 2 }, porta('PORTA', 'faculdade')] },
    'faculdade-vazia': { items: [porta('PORTA', 'faculdade')] },
    praca: { items: [] },
  };
  for (const id in MAPS) Object.assign(MAPS[id], { id, useLabel: () => 'E' });
  const DL = Object.assign({ T: 16, MAPS, Aeroporto: { st: { passagem: false } },
    Desafios: { estado: () => 'aberto', recorde: () => 0 } }, extra);
  const ctx = vm.createContext({ window: { DL }, document: {}, console, Promise,
    localStorage: { getItem: (k) => (k in storage ? storage[k] : null), setItem: (k, v) => { storage[k] = String(v); }, removeItem: (k) => { delete storage[k]; } } });
  vm.runInContext(JS, ctx);
  const game = {};
  const vai = (id) => { const items = MAPS[id].items; game.map = MAPS[id]; game.scene = { t: 0 };
    game.world = { items, byId: Object.fromEntries(items.map((e) => [e.id, e])) }; return ids(); };
  const ids = () => { game.scene.t += 1; return Array.from(DL.Objetivos.alvos(game), (a) => a.id); };
  return { DL, O: DL.Objetivos, vai, ids, storage, MAPS };
}

test('aeroporto: check-in, depois o portão; a passagem sobrevive ao recarregar', () => {
  const a = abre();
  assert.deepEqual(a.vai('aeroporto'), ['BALCAO']);
  a.DL.Aeroporto.st.passagem = true; a.O.comprouPassagem('12A');
  assert.deepEqual(a.ids(), ['PORTAO']);
  const b = abre(a.storage);
  assert.equal(b.O.passagem().assento, '12A');
  // embarcou (o mapa não deixa mais interagir): some
  b.DL.Aeroporto.st.passagem = true; b.MAPS.aeroporto.useLabel = () => null;
  assert.deepEqual(b.vai('aeroporto'), []);
});

test('chegou à faculdade: o aeroporto não pede mais nada; "Reiniciar posição" recomeça só a viagem', () => {
  const a = abre();
  a.O.concluir('conta:c1');
  assert.deepEqual(a.vai('rua'), ['PORTA']);
  a.vai('faculdade');
  assert.deepEqual(a.vai('aeroporto'), []);
  assert.equal(a.O.passagem(), null);
  a.O.recomecarViagem();
  assert.deepEqual(a.ids(), ['BALCAO']);
  assert.equal(a.O.feito('conta:c1'), true);
});

test('faculdade: portas das salas com tarefa; cada tarefa apaga o seu "!"; no fim, a saída', () => {
  const a = abre();
  assert.deepEqual(a.vai('faculdade'), ['PORTA-A', 'PORTA-B']);
  assert.deepEqual(a.vai('faculdade-a'), ['ITEM-c1', 'ITEM-c2']);
  a.O.concluir('conta:c1');
  assert.deepEqual(a.ids(), ['ITEM-c2']);
  a.O.concluir('conta:c2');
  assert.deepEqual(a.ids(), ['PORTA'], 'falta a sala B: aponta a saída');
  assert.deepEqual(a.vai('faculdade'), ['PORTA-B']);
  const b = abre(a.storage);
  assert.deepEqual(b.vai('faculdade'), ['PORTA-B'], 'respeita o progresso salvo');
  b.O.concluir('mg:jogo');
  assert.deepEqual(b.ids(), []);
  assert.deepEqual(b.vai('faculdade-b'), []);
  assert.deepEqual(b.vai('rua'), []);
});

test('usa o progresso que já existe (desafios e recordes) sem gravar de novo', () => {
  const a = abre({}, { Desafios: { estado: (id) => (id === 'c1' ? 'concluido' : 'aberto'), recorde: (id) => (id === 'jogo' ? 120 : 0) } });
  assert.deepEqual(a.vai('faculdade-a'), ['ITEM-c2']);
  assert.deepEqual(a.vai('faculdade'), ['PORTA-A']);
});

test('cada conta tem o seu progresso; o feito antes do login passa para a conta', async () => {
  let muda; const st = {};
  const supa = (id) => ({ Supa: { pronto: Promise.resolve({ user: { id }, client: { auth: { onAuthStateChange: (f) => { muda = f; } } } }) } });
  const a = abre(st, supa('u1'));
  a.O.concluir('conta:c1');
  await new Promise((r) => setImmediate(r));
  assert.equal(a.O.feito('conta:c1'), true);
  assert.ok(st['venti-objetivos:u1'] && !st['venti-objetivos:local']);
  muda('SIGNED_IN', { user: { id: 'u2' } });
  assert.equal(a.O.feito('conta:c1'), false);
  muda('SIGNED_IN', { user: { id: 'u1' } });
  assert.equal(a.O.feito('conta:c1'), true);
});

test('save corrompido não quebra', () => {
  for (const v of ['x', '[]', 'null', '{"feitos":7,"viagem":"a"}']) assert.deepEqual(abre({ 'venti-objetivos:local': v }).vai('aeroporto'), ['BALCAO']);
});
