// node tests/arquitetura-logica.test.cjs [diretório-do-projeto]
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const repo = process.argv[2] || path.resolve(__dirname, '..');
// Sem document, canvas ou outros serviços do navegador.
const sandbox = { window: {}, console };
vm.runInNewContext(fs.readFileSync(path.join(repo, 'assets/js/minigames/arquitetura-logica.js'), 'utf8'), sandbox);
const L = sandbox.window.ArqObra.Logica;
let passes = 0;
function test(nome, fn) { fn(); passes++; console.log('OK:', nome); }
const place = (l, id, x, y, rot = 'N') => assert.equal(l.place(id, x, y, rot).ok, true, id + ' em ' + x + ',' + y);

test('cenário inicial, catálogo, isolamento e colisão', () => {
  assert.equal(L.getState().saldo, 6000);
  assert.equal(L.getState().pisos.length, 10);
  assert.equal(L.catalogo.length, 13);
  assert.equal(new Set(L.catalogo.map((i) => i.categoria)).size, 4);
  assert.equal(L.getChecklist().length, 5);
  assert.equal(L.getChecklist().some((m) => m.ok), false);
  assert.equal(L.isBlocked(1, 2), true);
  assert.equal(L.isBlocked(5, 8), false);
  assert.equal(L.isBlocked(3, 3), false);
  for (const [x, y] of [[-1, 0], [12, 0], [0, 10], [1.5, 2], [NaN, 2]]) assert.equal(L.isBlocked(x, y), true);
  const snapshot = L.getState(); snapshot.paredes[1][1] = null; snapshot.saldo = 1;
  assert.equal(L.isBlocked(1, 1), true);
  assert.equal(L.saldo, 6000);
  assert.equal(L.criar().saldo, 6000);
});

test('validação não altera estado nem aceita preços adulterados', () => {
  const l = L.criar(), before = JSON.stringify(l.getState());
  for (const args of [['inexistente', 2, 2], ['sofa', 2.5, 2], ['sofa', 2, 2, 'X'], ['sofa', 11, 9], ['sofa', 1, 1]]) {
    assert.equal(l.place(...args).ok, false);
  }
  assert.equal(JSON.stringify(l.getState()), before);
  place(l, { id: 'sofa', preco: -99999, width: 1 }, 2, 2);
  assert.equal(l.saldo, 5550);
});

test('rotação N/S/L/O e ocupação integral do footprint', () => {
  for (const rot of ['N', 'S', 'L', 'O']) {
    const l = L.criar(); place(l, 'sofa', 3, 3, rot);
    const horizontal = rot === 'N' || rot === 'S';
    assert.equal(l.isBlocked(horizontal ? 4 : 3, horizontal ? 3 : 4), true);
    assert.equal(l.canPlace('planta', horizontal ? 4 : 3, horizontal ? 3 : 4).ok, false);
    assert.equal(l.remove(horizontal ? 4 : 3, horizontal ? 3 : 4).reembolso, 450);
    assert.equal(l.isBlocked(3, 3), false);
    assert.equal(l.saldo, 6000);
  }
  assert.equal(L.criar().canPlace('sofa', 9, 7, 'L').ok, false);
});

test('pisos são independentes de móveis, substituição e reembolso não criam dinheiro', () => {
  const l = L.criar();
  assert.equal(l.remove(2, 2, 'piso').reembolso, 0);
  assert.equal(l.canPlace('sofa', 2, 2).ok, false);
  place(l, 'piso-madeira', 2, 2); place(l, 'sofa', 2, 2);
  assert.equal(l.remove(2, 2, 'piso').ok, false);
  place(l, 'piso-porcelanato', 2, 2);
  assert.equal(l.saldo, 5520);
  assert.equal(l.remove(3, 2).reembolso, 450);
  assert.equal(l.remove(2, 2).reembolso, 30);
  assert.equal(l.saldo, 6000);
  assert.equal(l.remove(2, 2).ok, false);
  for (let i = 0; i < 20; i++) {
    place(l, 'piso-madeira', 2, 2); place(l, 'piso-porcelanato', 2, 2); l.remove(2, 2);
  }
  assert.equal(l.saldo, 6000);
});

test('paredes, portas, janelas e entrada atualizam colisão', () => {
  const l = L.criar();
  assert.equal(l.place('janela', 3, 3).ok, false);
  place(l, 'parede', 3, 3); assert.equal(l.isBlocked(3, 3), true);
  place(l, 'porta', 3, 3); assert.equal(l.isBlocked(3, 3), false);
  place(l, 'janela', 3, 3); assert.equal(l.isBlocked(3, 3), true);
  assert.equal(l.getChecklist()[1].atual, 0, 'janela interior não satisfaz iluminação exterior');
  assert.equal(l.remove(3, 3).reembolso, 150);
  assert.equal(l.saldo, 6000);
  assert.equal(l.place('parede', 5, 8).ok, false);
  assert.equal(l.remove(5, 8).ok, false);
  place(l, 'janela', 1, 3);
  assert.equal(l.getChecklist()[1].atual, 1);
  assert.equal(l.remove(1, 3).reembolso, 150);
  assert.equal(l.saldo, 6000);
  assert.equal(l.isBlocked(1, 3), false);
});

test('saldo insuficiente e tentativas recusadas são atômicas', () => {
  const l = L.criar();
  for (let y = 2; y <= 7; y++) for (let x = 2; x <= 9; x++) l.place('poltrona', x, y);
  assert.equal(l.saldo, 0);
  const before = JSON.stringify(l.getState());
  assert.equal(l.place('janela', 1, 3).ok, false);
  assert.equal(JSON.stringify(l.getState()), before);
  assert.equal(l.remove(2, 2).reembolso, 250);
  place(l, 'janela', 1, 3);
  assert.equal(l.saldo, 100);
});

test('eventos, unsubscribe e reset', () => {
  const l = L.criar(), changes = [];
  const off = l.onChange((s, tipo) => { changes.push(tipo); s.saldo = -1; });
  l.place('erro', 2, 2);
  place(l, 'planta', 2, 2); l.remove(2, 2); l.reset();
  assert.equal(changes.join(','), 'place,remove,reset');
  assert.equal(l.saldo, 6000);
  off(); place(l, 'planta', 2, 2);
  assert.equal(changes.length, 3);
  assert.throws(() => l.onChange(null), /função/);
});

test('dicas resolvem uma obra completa; checklist regride ao vender; entrega congela edição', () => {
  const l = L.criar();
  assert.equal(l.entregar().ok, false);
  let steps = 0;
  while (!l.getChecklist().every((m) => m.ok) && steps++ < 100) {
    const hint = l.getHint(); assert.ok(hint.celula, hint.texto);
    place(l, hint.itemId, hint.x, hint.y, hint.rot);
  }
  assert.equal(steps, 54);
  assert.equal(l.saldo, 3930);
  assert.equal(l.concluido, false);
  const sofa = l.getState().moveis.find((m) => m.itemId === 'sofa');
  l.remove(sofa.x, sofa.y); assert.equal(l.getChecklist()[2].ok, false);
  assert.equal(l.entregar().ok, false);
  place(l, 'sofa', sofa.x, sofa.y, sofa.rot);
  assert.equal(l.getHint().celula, null);
  const events = []; l.onChange((s, tipo) => events.push(tipo));
  assert.equal(l.entregar().ok, true);
  assert.equal(l.entregue, true); assert.equal(l.concluido, true);
  assert.equal(l.entregar().ok, false);
  assert.equal(l.place('planta', 9, 7).ok, false);
  assert.equal(l.remove(sofa.x, sofa.y).ok, false);
  assert.equal(events.join(','), 'entregar');
  assert.equal(l.getCollisionMatrix()[sofa.y][sofa.x], true);
  l.reset(); assert.equal(l.entregue, false); assert.equal(l.saldo, 6000);
});
console.log(passes + ' grupos de testes passaram.');
