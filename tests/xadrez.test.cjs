'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const context = vm.createContext({ window: { DL: {} }, Number, Math, Object, RangeError, TypeError, Set, String, Array });
vm.runInContext(
  fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'minigames', 'xadrez-logica.js'), 'utf8'),
  context,
  { filename: 'xadrez-logica.js' }
);
const X = context.window.DL.XadrezLogica;
const idx = X.squareIndex;
const mover = (state, from, to, promotion) => {
  const next = X.jogar(state, { from: idx(from), to: idx(to), promotion });
  assert.ok(next, 'jogada legal ' + from + to);
  return next;
};

test('partida inicia com vinte jogadas legais e o NPC responde com uma jogada válida', () => {
  const state = X.novaPartida();
  assert.equal(X.legalMovimentos(state).length, 20);
  assert.equal(X.jogar(state, { from: idx('e2'), to: idx('e5') }), null);
  const depois = mover(state, 'e2', 'e4');
  assert.equal(depois.turn, 'b');
  const resposta = X.escolherJogadaNPC(depois);
  assert.ok(resposta);
  assert.ok(X.legalMovimentos(depois, 'b').some((m) => m.from === resposta.from && m.to === resposta.to));
  assert.equal(X.jogar(depois, resposta).turn, 'w');
});

test('roque exige direitos e move o rei e a torre', () => {
  const state = X.deFEN('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  const moves = X.legalMovimentos(state).filter((m) => m.from === idx('e1'));
  assert.ok(moves.some((m) => m.to === idx('g1')));
  assert.ok(moves.some((m) => m.to === idx('c1')));
  const depois = mover(state, 'e1', 'g1');
  assert.equal(depois.board[idx('f1')], 'R');
  assert.equal(depois.board[idx('h1')], '.');
  assert.equal(depois.castling.wK, false);
  assert.equal(depois.castling.wQ, false);
});

test('captura en passant e promoção a dama são aplicadas corretamente', () => {
  const ep = X.deFEN('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1');
  assert.ok(X.legalMovimentos(ep).some((m) => m.from === idx('e5') && m.to === idx('d6')));
  const depoisEp = mover(ep, 'e5', 'd6');
  assert.equal(depoisEp.board[idx('d5')], '.');
  assert.equal(depoisEp.board[idx('d6')], 'P');

  const promocao = X.deFEN('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
  assert.ok(X.legalMovimentos(promocao).some((m) => m.from === idx('a7') && m.to === idx('a8') && m.promotion === 'q'));
  const promovida = mover(promocao, 'a7', 'a8', 'q');
  assert.equal(promovida.board[idx('a8')], 'Q');
});

test('reconhece xeque-mate e afogamento', () => {
  let state = X.novaPartida();
  state = mover(state, 'f2', 'f3');
  state = mover(state, 'e7', 'e5');
  state = mover(state, 'g2', 'g4');
  state = mover(state, 'd8', 'h4');
  assert.deepEqual(
    { fim: X.situacao(state).fim, resultado: X.situacao(state).resultado, vencedor: X.situacao(state).vencedor },
    { fim: true, resultado: 'xeque-mate', vencedor: 'b' }
  );

  const afogamento = X.deFEN('7k/5K2/6Q1/8/8/8/8/8 b - - 0 1');
  assert.equal(X.situacao(afogamento).resultado, 'afogamento');
});
