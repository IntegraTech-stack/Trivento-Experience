'use strict';
// O vôlei arcade (pulo, manchete, cortada): a física e as regras, sem desenho.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const context = { window: { DL: {} }, Number, Math, Object, RangeError, TypeError };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'minigames', 'volei-arcade-logica.js'), 'utf8'), context, { filename: 'volei-arcade-logica.js' });
const V = context.window.DL.VoleiArcade;

function semente(n) { let x = n >>> 0; return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; }; }

// um "jogador robô": vai para onde a bola cai do lado dele, levanta, e corta a própria levantada
function robo(s) {
  const j = s.jogador, b = s.bola, cmd = { mover: 0, pular: false, bater: false };
  if (!b) { cmd.bater = true; return cmd; }
  if (b.x > V.REDE_X || b.vx > 0) {
    const meu = s.ultimoToque === 'jogador' && s.toques.jogador === 1;
    const p = V.prever(b, meu ? V.CHAO - 62 : V.CHAO - 20, 'jogador');
    if (p) {
      const d = p.x - j.x;
      cmd.mover = Math.abs(d) > 2 ? Math.sign(d) : 0;
      if (meu && !j.noAr && Math.abs(d) < 10 && p.t < 0.36 && p.t > 0.18) cmd.pular = true;
    }
  }
  cmd.bater = true;
  return cmd;
}

function partida(modo, seed, maxSeg) {
  const P = V.criar(modo, { rnd: semente(seed) });
  let s = P.estado(), t = 0;
  const conta = {};
  let atravessouPorBaixo = 0, ultimoX = null;
  while (!s.vencedor && t < maxSeg) {
    s = P.atualizar(1 / 60, robo(s));
    t += 1 / 60;
    for (const e of s.eventos) conta[e.tipo + ':' + (e.lado || '')] = (conta[e.tipo + ':' + (e.lado || '')] || 0) + 1;
    if (s.bola) {
      if (ultimoX != null && (ultimoX - V.REDE_X) * (s.bola.x - V.REDE_X) < 0 && s.bola.y + V.RAIO > V.REDE_TOPO) atravessouPorBaixo++;
      ultimoX = s.bola.x;
      assert.ok(Number.isFinite(s.bola.x) && Number.isFinite(s.bola.y), 'a bola tem posição válida');
    } else ultimoX = null;
    assert.ok(s.jogador.x > V.REDE_X && s.professor.x < V.REDE_X, 'ninguém passa para o outro lado');
  }
  return { s, t, conta, atravessouPorBaixo };
}

test('as três dificuldades terminam com um vencedor e ninguém fura a rede', () => {
  for (const modo of ['facil', 'medio', 'dificil']) for (const seed of [1, 7, 42]) {
    const r = partida(modo, seed, 900);
    assert.ok(r.s.vencedor, modo + ' termina');
    assert.equal(Math.max(r.s.pontosJogador, r.s.pontosProfessor), V.PONTOS);
    assert.equal(r.atravessouPorBaixo, 0, 'a bola nunca atravessa por baixo da fita');
  }
});

test('há manchete, cortada e saque dos dois lados', () => {
  const tot = {};
  for (const seed of [3, 5, 9, 11]) { const r = partida('dificil', seed, 900); for (const k in r.conta) tot[k] = (tot[k] || 0) + r.conta[k]; }
  assert.ok(tot['manchete:jogador'] > 0 && tot['manchete:professor'] > 0, 'manchetes');
  assert.ok(tot['cortada:jogador'] > 0, 'o jogador corta');
  assert.ok(tot['cortada:professor'] > 0, 'o professor corta no difícil');
  assert.ok(tot['saque:jogador'] > 0 && tot['saque:professor'] > 0, 'os dois sacam');
});

test('o professor do difícil corta mais que o do fácil', () => {
  let f = 0, d = 0;
  for (const seed of [2, 4, 6, 8]) { f += partida('facil', seed, 900).conta['cortada:professor'] || 0; d += partida('dificil', seed, 900).conta['cortada:professor'] || 0; }
  assert.ok(d > f, 'difícil ' + d + ' > fácil ' + f);
});

test('marcarPonto e dificuldade inválida', () => {
  const P = V.criar('medio', { rnd: semente(1) });
  for (let i = 0; i < 5; i++) P.marcarPonto('jogador');
  assert.equal(P.estado().vencedor, 'jogador');
  assert.equal(P.marcarPonto('professor'), false);
  assert.throws(() => P.marcarPonto('x'), TypeError);
  assert.throws(() => V.criar('impossivel'), RangeError);
});
