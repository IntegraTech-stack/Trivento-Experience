'use strict';

// O tutorial do xadrez: cada passo é uma posição legal, a peça da seta é sua e a seta leva a um lance legal que
// ensina o que o texto diz (xeque, mate, roque, promoção, en passant). O desafio final só tem 1 mate.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const context = vm.createContext({ window: { DL: {} }, Number, Math, Object, RangeError, TypeError, Set, String, Array });
for (const f of ['xadrez-logica.js', 'xadrez-tutorial.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'minigames', f), 'utf8'), context, { filename: f });
}
const X = context.window.DL.XadrezLogica;
const T = context.window.DL.XadrezTutorial;
const idx = X.squareIndex;
const passo = (id) => T.PASSOS.find((p) => p.id === id);
const lance = (estado, de, para) => X.legalMovimentos(estado).find((m) => m.from === idx(de) && m.to === idx(para) && (!m.promotion || m.promotion === 'q'));

test('são 14 passos curtos, na ordem pedida, cada um com posição legal e a vez das claras', () => {
  assert.deepEqual(Array.from(T.PASSOS, (p) => p.id), ['objetivo', 'peao', 'torre', 'bispo', 'cavalo', 'dama', 'rei', 'captura', 'xeque', 'mate', 'roque', 'promocao', 'passant', 'desafio']);
  for (const p of T.PASSOS) {
    const e = X.deFEN(p.fen);
    assert.equal(e.turn, 'w', p.id);
    assert.equal(X.situacao(e).fim, false, p.id);
    const txt = typeof p.texto === 'string' ? [p.texto] : [p.texto.toque, p.texto.pc];
    for (const s of txt.concat(p.depois || [], p.quase || [], p.dicas || [])) {
      assert.ok(s.length <= 120, p.id + ': texto curto');
      assert.ok(!/[;'"<>°ºª*_$]/.test(s), p.id + ': só símbolos que a fonte da moldura desenha');
    }
    if (p.ler) continue;
    const ch = e.board[idx(p.peca)];
    assert.ok(ch !== '.' && ch === ch.toUpperCase(), p.id + ': a peça da seta é clara');
    assert.ok(lance(e, p.peca, p.alvo), p.id + ': a seta é um lance legal');
    assert.ok(p.depois, p.id + ': tem a frase do acerto');
  }
});

test('cada peça do passo dela é a peça certa', () => {
  const tipo = { peao: 'P', torre: 'R', bispo: 'B', cavalo: 'N', dama: 'Q', rei: 'K' };
  for (const id in tipo) { const p = passo(id); assert.equal(X.deFEN(p.fen).board[idx(p.peca)], tipo[id], id); }
});

test('captura, xeque e xeque-mate fazem o que o texto diz', () => {
  let p = passo('captura'), e = X.jogar(X.deFEN(p.fen), lance(X.deFEN(p.fen), p.peca, p.alvo));
  assert.equal(e.board.filter((c) => c === 'p').length, 0);
  p = passo('xeque'); e = X.jogar(X.deFEN(p.fen), lance(X.deFEN(p.fen), p.peca, p.alvo));
  assert.equal(X.situacao(e).xeque, true);
  assert.equal(X.situacao(e).fim, false);
  const fuga = X.escolherJogadaNPC(e);
  assert.equal(e.board[fuga.from], 'k', 'o Rafa foge com o rei');
  p = passo('mate'); e = X.jogar(X.deFEN(p.fen), lance(X.deFEN(p.fen), p.peca, p.alvo));
  assert.equal(X.situacao(e).resultado, 'xeque-mate');
});

test('roque, promoção e en passant funcionam no minigame', () => {
  let p = passo('roque'), e = X.jogar(X.deFEN(p.fen), lance(X.deFEN(p.fen), p.peca, p.alvo));
  assert.equal(e.board[idx('g1')], 'K'); assert.equal(e.board[idx('f1')], 'R'); assert.equal(e.board[idx('h1')], '.');
  p = passo('promocao'); e = X.jogar(X.deFEN(p.fen), lance(X.deFEN(p.fen), p.peca, p.alvo));
  assert.equal(e.board[idx('a8')], 'Q');
  p = passo('passant'); e = X.jogar(X.deFEN(p.fen), lance(X.deFEN(p.fen), p.peca, p.alvo));
  assert.equal(e.board[idx('d6')], 'P'); assert.equal(e.board[idx('d5')], '.');
});

test('o desafio final tem um só xeque-mate (Dxf7)', () => {
  const p = passo('desafio'), e = X.deFEN(p.fen);
  const mates = X.legalMovimentos(e).filter((m) => X.situacao(X.jogar(e, m)).resultado === 'xeque-mate');
  assert.equal(mates.length, 1);
  assert.equal(mates[0].from, idx(p.peca)); assert.equal(mates[0].to, idx(p.alvo));
  // no passo do mate a seta (Da8) dá mate, e o outro mate da dama (Dg7) também vale: o passo aceita qualquer mate
  const pm = passo('mate'), em = X.deFEN(pm.fen);
  assert.ok(pm.mate);
  assert.deepEqual(X.legalMovimentos(em).filter((m) => X.situacao(X.jogar(em, m)).resultado === 'xeque-mate').map((m) => m.from + '-' + m.to).sort().join(), [idx('a1') + '-' + idx('a8'), idx('a1') + '-' + idx('g7')].sort().join());
});
