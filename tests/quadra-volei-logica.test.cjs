'use strict';
// O motor do vôlei da praça (minigames/quadra-volei-logica.js): regras puras, sem DOM nem rede.
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../assets/js/minigames/quadra-volei-logica.js');

const DT = 1 / 60;
const passos = (s) => Math.round(s / DT);
// roda até `s` segundos ou até `parar(ev, e)`; entradas pode ser função (e, i) -> entradas
function roda(e, entradas, s, parar) {
  const ev = [];
  for (let i = 0; i < passos(s); i++) {
    const novos = L.passo(e, typeof entradas === 'function' ? entradas(e, i) : entradas, DT);
    ev.push(...novos);
    if (parar && parar(novos, e)) break;
  }
  return ev;
}
const pronta = (A, B, seed) => { const e = L.criarPartida({ times: { A, B }, seed: seed || 7 }); roda(e, {}, 1.6); return e; };
// segura a ação por `m` do medidor de saque e solta
function saca(e, m) {
  const id = e.sacador, n = Math.round((m * L.C.medidorSaque) / DT) + 1;
  return roda(e, (_, i) => ({ [id]: { acao: i < n } }), (n + 2) * DT);
}
const toques = (ev) => ev.filter((x) => x.tipo === 'toque').map((x) => x.golpe);
// "bot": o jogador vai até onde a bola cai e aperta passe em quadros alternados (o motor guarda o aperto 0,3 s)
const vai = (e, j, alvo, i, extra) => {
  const dx = alvo.x - j.x, dy = alvo.y - j.y, d = Math.hypot(dx, dy);
  return Object.assign({ mx: d > 1 ? dx / d : 0, my: d > 1 ? dy / d : 0, correr: d > 10, passe: d <= 10 && i % 2 === 0 }, extra);
};

test('fila: reaproveita a do basquete (mesmos spots e regras)', () => {
  const SB = require('../assets/js/minigames/streetball-logica.js');
  assert.equal(L.passoFila, SB.passoFila);
  assert.deepEqual(L.SPOTS, ['A1', 'A2', 'A3', 'B1', 'B2', 'B3']);
  const f = L.novaFila();
  L.ocuparSpot(f, 'A1', 'ana'); L.ocuparSpot(f, 'B1', 'caio');
  const ev = []; for (let i = 0; i < passos(5.1); i++) ev.push(...L.passoFila(f, DT));
  assert.deepEqual(ev.find((x) => x.tipo === 'iniciar').times, { A: ['ana'], B: ['caio'] });
});

test('partida: começa no saque do time A, sacador atrás da linha de fundo norte, alvo 15 (ou 21)', () => {
  const e = L.criarPartida({ times: { A: ['ana', 'bia'], B: ['caio', 'davi'] } });
  assert.equal(e.fase, 'preparando'); assert.equal(e.alvo, 15);
  assert.equal(L.criarPartida({ times: { A: ['a'], B: ['b'] }, alvo: 21 }).alvo, 21);
  const ev = roda(e, {}, 1.6);
  assert.deepEqual(ev, [{ tipo: 'inicio' }]);
  assert.equal(e.fase, 'saque'); assert.equal(e.sacador, 'ana'); assert.equal(e.bola.modo, 'mao');
  assert.ok(e.jogadores.ana.y < 0, 'atrás da linha de fundo');
  for (const id of ['bia']) assert.ok(e.jogadores[id].y < e.quadra.rede);
  for (const id of ['caio', 'davi']) assert.ok(e.jogadores[id].y > e.quadra.rede);
});

test('saque no verde = viagem; ninguém recebe -> ponto de quem sacou e ele saca de novo', () => {
  const e = pronta(['ana'], ['caio']);
  const ev = saca(e, 0.82);
  assert.deepEqual(ev.find((x) => x.tipo === 'saque'), { tipo: 'saque', id: 'ana', viagem: true });
  assert.equal(e.bola.modo, 'voo');
  assert.ok(e.queda && e.queda.y > e.quadra.rede && L.dentro(e, e.queda.x, e.queda.y), 'cai dentro, do outro lado');
  const prev = { x: e.queda.x, y: e.queda.y };
  const fim = roda(e, {}, 3, (n) => n.some((x) => x.tipo === 'ponto'));
  assert.ok(!fim.some((x) => x.tipo === 'rede'), 'o saque no verde passa a rede');
  assert.deepEqual(fim.find((x) => x.tipo === 'ponto'), { tipo: 'ponto', time: 'A', motivo: 'chao' });
  assert.ok(Math.abs(e.bola.x - prev.x) < 2 && Math.abs(e.bola.y - prev.y) < 2, 'a queda prevista confere');
  assert.deepEqual(e.placar, { A: 1, B: 0 });
  roda(e, {}, 1.7);
  assert.equal(e.fase, 'saque'); assert.equal(e.sacador, 'ana');
});

test('saque fora do verde = por baixo; sem soltar, saca sozinho no limite de tempo', () => {
  const e = pronta(['ana'], ['caio']);
  assert.equal(saca(e, 0.3).find((x) => x.tipo === 'saque').viagem, false);
  const e2 = pronta(['ana'], ['caio']);
  const ev = roda(e2, {}, L.C.limiteSaque + 0.1);
  assert.ok(ev.some((x) => x.tipo === 'saque'));
});

test('rali: manchete -> levantamento -> cortada (verde) e ponto no chão do outro lado', () => {
  const e = pronta(['ana', 'bia'], ['caio', 'davi'], 3);
  saca(e, 0.82);
  // B recebe: caio vai na bola e faz a manchete; davi levanta; caio ataca na rede
  let ev = roda(e, (e2, i) => ({ caio: vai(e2, e2.jogadores.caio, e2.queda || e2.bola, i) }), 3, (n) => n.some((x) => x.tipo === 'toque' || x.tipo === 'ponto'));
  assert.deepEqual(toques(ev), ['manchete']);
  assert.ok(e.queda.y > e.quadra.rede, 'a manchete fica no meu lado');
  ev = roda(e, (e2, i) => ({ davi: vai(e2, e2.jogadores.davi, e2.queda || e2.bola, i), caio: vai(e2, e2.jogadores.caio, { x: 30, y: 80 }, 1) }), 3, (n) => n.some((x) => x.tipo === 'toque' || x.tipo === 'ponto'));
  assert.deepEqual(toques(ev), ['levantamento']);
  assert.equal(e.toques.n, 2);
  // o atacante se posiciona sob a bola levantada, pula e corta no verde
  const alvo = { x: e.bola.x + e.bola.vx * 1.0, y: e.bola.y + e.bola.vy * 1.0 };
  let pulou = -1, cortou = false;
  ev = roda(e, (e2, i) => {
    const c = e2.jogadores.caio, b = e2.bola;
    if (pulou < 0) {
      // pula quando a bola estiver ~0,4 s de chegar à altura do ataque
      const tAtaque = (b.vz + Math.sqrt(Math.max(0, b.vz * b.vz - 2 * L.C.grav * (40 - b.z)))) / L.C.grav;
      if (b.vz < 0 && tAtaque < 0.42 && Math.hypot(c.x - alvo.x, c.y - alvo.y) < 4) { pulou = i; return { caio: { acao: true } }; }
      return { caio: vai(e2, c, alvo, 1, { passe: false, correr: true }) };
    }
    if (!cortou && c.medidor !== null && c.medidor >= 0.78) { cortou = true; return { caio: { acao: true, mx: 0 } }; }
    return { caio: { acao: false } };
  }, 4, (n) => n.some((x) => x.tipo === 'ponto'));
  assert.deepEqual(toques(ev), ['cortada']);
  assert.deepEqual(ev.find((x) => x.tipo === 'ponto'), { tipo: 'ponto', time: 'B', motivo: 'chao' });
  assert.equal(e.saque, 'B');
  roda(e, {}, 1.7);
  assert.equal(e.sacador, 'caio', 'virou o saque: o primeiro do B saca');
});

test('dois toques seguidos do mesmo jogador (2v2) = ponto do outro time; no 1v1 pode, mas o 4º toque não', () => {
  const e = pronta(['ana', 'bia'], ['caio', 'davi'], 5);
  saca(e, 0.82);
  const pegaDe = (id) => (e2, i) => ({ [id]: vai(e2, e2.jogadores[id], e2.queda || e2.bola, i) });
  roda(e, pegaDe('caio'), 3, (n) => n.some((x) => x.tipo === 'toque'));
  let ev = roda(e, pegaDe('caio'), 3, (n) => n.some((x) => x.tipo === 'ponto'));
  assert.deepEqual(ev.find((x) => x.tipo === 'ponto'), { tipo: 'ponto', time: 'A', motivo: 'dois_toques' });

  const s = pronta(['ana'], ['caio'], 5);
  saca(s, 0.82);
  ev = roda(s, (e2, i) => ({ caio: vai(e2, e2.jogadores.caio, e2.queda || e2.bola, i) }), 12, (n) => n.some((x) => x.tipo === 'ponto'));
  assert.deepEqual(toques(ev), ['manchete', 'levantamento', 'manchete'], 'três toques seguidos no 1v1');
  // o 3º toque manda por cima da rede; quem cai/quem pega decide o ponto, nunca "dois_toques"
  assert.ok(!ev.some((x) => x.motivo === 'dois_toques'));
});

test('mais de 3 toques = ponto do outro time', () => {
  const e = pronta(['ana'], ['caio'], 5);
  saca(e, 0.82);
  roda(e, (e2, i) => ({ caio: vai(e2, e2.jogadores.caio, e2.queda || e2.bola, i) }), 6, (n) => n.some((x) => x.tipo === 'toque'));
  e.toques.n = 3;   // como se já fossem 3
  const ev = roda(e, (e2, i) => ({ caio: vai(e2, e2.jogadores.caio, e2.queda || e2.bola, i) }), 6, (n) => n.some((x) => x.tipo === 'ponto'));
  assert.deepEqual(ev.find((x) => x.tipo === 'ponto'), { tipo: 'ponto', time: 'A', motivo: 'toques' });
});

test('peixinho: correr + passe com a bola longe, gasta estamina e salva a bola', () => {
  const e = pronta(['ana'], ['caio'], 11);
  saca(e, 0.82);
  const c = e.jogadores.caio, q = e.queda;
  // coloca o caio a ~20 px de onde a bola cai, espera a bola descer e mergulha
  c.x = Math.max(-10, Math.min(106, q.x - 20)); c.y = q.y;
  let mergulhou = false;
  const ev = roda(e, (e2) => {
    if (!mergulhou && e2.bola.z < 30 && e2.bola.vz < 0) { mergulhou = true; return { caio: { correr: true, passe: true, mx: 1 } }; }
    return {};
  }, 3, (n) => n.some((x) => x.tipo === 'toque' || x.tipo === 'ponto'));
  assert.ok(mergulhou);
  assert.equal(ev.find((x) => x.tipo === 'toque').golpe, 'peixinho');
  assert.ok(c.estamina < 0.7);
  assert.equal(c.anim, 'dive_save');
});

test('bloqueio: quem pula na rede devolve a cortada e não conta como toque', () => {
  const e = pronta(['ana'], ['caio'], 2);
  e.fase = 'jogando';
  const b = e.bola, a = e.jogadores.caio;
  // bola atacada pelo A descendo rumo à rede, na frente do caio (B)
  Object.assign(e.jogadores.ana, { x: 48, y: 40 });
  Object.assign(a, { x: 48, y: e.quadra.rede + 5 });
  Object.assign(b, { x: 48, y: e.quadra.rede - 8, z: 48, vx: 0, vy: 70, vz: -20, modo: 'voo' });
  e.toques = { time: 'A', n: 3, ultimo: 'ana' };
  const ev = roda(e, (e2, i) => (i === 0 ? { caio: { bloqueio: true } } : {}), 2, (n) => n.some((x) => x.tipo === 'ponto'));
  const t = ev.find((x) => x.tipo === 'toque');
  assert.deepEqual(t, { tipo: 'toque', id: 'caio', time: 'B', n: 0, golpe: 'bloqueio' });
  assert.deepEqual(ev.find((x) => x.tipo === 'ponto'), { tipo: 'ponto', time: 'B', motivo: 'chao' }, 'cai no lado do A');
});

test('bola na rede volta e cai do mesmo lado', () => {
  const e = pronta(['ana'], ['caio'], 2);
  e.fase = 'jogando';
  Object.assign(e.bola, { x: 48, y: 40, z: 15, vx: 0, vy: 60, vz: 10, modo: 'voo' });
  e.toques = { time: 'A', n: 1, ultimo: 'ana' };
  const ev = roda(e, {}, 2, (n) => n.some((x) => x.tipo === 'ponto'));
  assert.ok(ev.some((x) => x.tipo === 'rede'));
  assert.deepEqual(ev.find((x) => x.tipo === 'ponto'), { tipo: 'ponto', time: 'B', motivo: 'chao' });
});

test('bola fora: ponto de quem não tocou por último; saque fora tem motivo próprio', () => {
  const e = pronta(['ana'], ['caio'], 2);
  e.fase = 'jogando';
  Object.assign(e.bola, { x: 48, y: 70, z: 20, vx: 0, vy: 80, vz: 20, modo: 'voo' });
  e.toques = { time: 'A', n: 1, ultimo: 'ana' }; e.ultimoGolpe = 'cortada';
  let ev = roda(e, {}, 2, (n) => n.some((x) => x.tipo === 'ponto'));
  assert.deepEqual(ev.find((x) => x.tipo === 'ponto'), { tipo: 'ponto', time: 'B', motivo: 'fora' });
  const s = pronta(['ana'], ['caio'], 2);
  s.fase = 'jogando';
  Object.assign(s.bola, { x: -5, y: 70, z: 20, vx: -20, vy: 30, vz: 20, modo: 'voo' });
  s.toques = { time: 'A', n: 0, ultimo: 'ana' }; s.ultimoGolpe = 'saque';
  ev = roda(s, {}, 2, (n) => n.some((x) => x.tipo === 'ponto'));
  assert.deepEqual(ev.find((x) => x.tipo === 'ponto'), { tipo: 'ponto', time: 'B', motivo: 'saque_fora' });
});

test('set: precisa abrir 2 pontos; rodízio de sacador ao recuperar o saque', () => {
  const e = pronta(['ana', 'bia'], ['caio', 'davi'], 2);
  e.placar = { A: 14, B: 14 };
  const marca = () => { e.fase = 'jogando'; Object.assign(e.bola, { x: 48, y: 80, z: 1, vx: 0, vy: 0, vz: -10, modo: 'voo' }); return roda(e, {}, 0.1); };
  marca();
  assert.deepEqual(e.placar, { A: 15, B: 14 }); assert.notEqual(e.fase, 'fim');
  roda(e, {}, 1.7); assert.equal(e.sacador, 'ana');
  e.fase = 'jogando'; Object.assign(e.bola, { x: 48, y: 10, z: 1, vx: 0, vy: 0, vz: -10, modo: 'voo' }); roda(e, {}, 0.1);
  roda(e, {}, 1.7); assert.equal(e.sacador, 'caio', 'B recuperou o saque');
  e.fase = 'jogando'; Object.assign(e.bola, { x: 48, y: 80, z: 1, vx: 0, vy: 0, vz: -10, modo: 'voo' }); roda(e, {}, 0.1);
  roda(e, {}, 1.7); assert.equal(e.sacador, 'bia', 'A recuperou: roda para o próximo');
  const ev = marca();
  assert.deepEqual(e.placar, { A: 17, B: 15 });
  assert.equal(e.fase, 'fim'); assert.equal(e.vencedor, 'A');
  assert.ok(ev.some((x) => x.tipo === 'fim' && x.vencedor === 'A'));
  assert.deepEqual(L.passo(e, {}, DT), [], 'acabou');
});

test('jogadores ficam no próprio lado da rede', () => {
  const e = pronta(['ana'], ['caio']);
  roda(e, { caio: { my: -1, correr: true } }, 2);
  assert.ok(e.jogadores.caio.y > e.quadra.rede);
});

test('determinismo: mesma semente e entradas = mesmo jogo', () => {
  const jogo = () => {
    const e = pronta(['ana', 'bia'], ['caio', 'davi'], 99);
    saca(e, 0.6);
    roda(e, (e2, i) => ({ caio: vai(e2, e2.jogadores.caio, e2.queda || e2.bola, i), davi: vai(e2, e2.jogadores.davi, e2.queda || e2.bola, i + 1) }), 6);
    return JSON.stringify(e);
  };
  assert.equal(jogo(), jogo());
});

test('instantâneo: ida e volta, validação e entrada saneada', () => {
  const e = pronta(['ana', 'bia'], ['caio', 'davi']);
  saca(e, 0.82); roda(e, {}, 0.2);
  const s = JSON.parse(JSON.stringify(L.instantaneo(e)));
  assert.ok(L.validarInstantaneo(s));
  assert.equal(s.b.length, 7); assert.ok(Array.isArray(s.q));
  const v = L.aplicarInstantaneo(null, s);
  assert.equal(v.espectador, true);
  assert.equal(v.bola.modo, 'voo'); assert.deepEqual(v.times, { A: ['ana', 'bia'], B: ['caio', 'davi'] });
  assert.ok(Math.abs(v.bola.x - e.bola.x) < 0.1 && Math.abs(v.queda.y - e.queda.y) < 0.1);
  const ruim = (f) => { const c = JSON.parse(JSON.stringify(s)); f(c); return L.validarInstantaneo(c); };
  assert.equal(ruim((c) => { c.j.pop(); }), null, 'times desiguais');
  assert.equal(ruim((c) => { c.b[2] = 999; }), null, 'bola alta demais');
  assert.equal(ruim((c) => { c.j[0][7] = 'voar'; }), null, 'anim inválida');
  assert.equal(ruim((c) => { c.tq[1] = 4; }), null, 'toques > 3');
  assert.equal(ruim((c) => { c.al = 11; }), null);
  assert.equal(ruim((c) => { c.sc = 'zeca'; }), null, 'sacador fora da partida');
  assert.equal(L.validarInstantaneo(null), null);
  assert.equal(L.aplicarInstantaneo(v, { lixo: 1 }), v, 'snap ruim mantém o estado');
  assert.deepEqual(L.validarEntrada({ mx: 5, my: 'x', acao: 1, passe: true, extra: 1 }), { mx: 1, my: 0, correr: false, acao: false, passe: true, bloqueio: false });
  assert.equal(L.validarEntrada(null), null);
});

test('assistência: humano parado corre até a queda e devolve a bola; bots e partidas sem assist ficam iguais', () => {
  const IA = require('../assets/js/minigames/quadra-volei-ia.js');
  function joga(assist) {
    const e = L.criarPartida({ times: { A: ['h1', 'h2'], B: ['cpu2', 'cpu4'] }, alvo: 15, seed: 5, assist });
    const mem = {}, toques = { h: 0, cpu: 0 };
    for (let i = 0; i < 60 * 90 && e.fase !== 'fim'; i++) {
      const en = {};
      for (const id of e.ordem) {
        if (/^cpu/.test(id)) { mem[id] = mem[id] || {}; en[id] = IA.entrada(e, id, mem[id], 1 / 60); continue; }
        const j = e.jogadores[id], sac = e.fase === 'saque' && e.sacador === id;
        en[id] = { mx: 0, my: 0, acao: sac && (j.medidor === null || j.medidor < 0.8) };
      }
      for (const v of L.passo(e, en, 1 / 60)) if (v.tipo === 'toque') toques[/^cpu/.test(v.id) ? 'cpu' : 'h']++;
    }
    return { e, toques };
  }
  const com = joga(true), sem = joga(false);
  assert.equal(com.e.assist, true);
  assert.equal(L.criarPartida({ times: { A: ['a'], B: ['b'] } }).assist, false);
  assert.ok(com.toques.h >= 20, 'humanos assistidos tocam: ' + com.toques.h);
  assert.equal(sem.toques.h, 0);
  // sem tecla nenhuma a assistência ajuda, mas não ganha sozinha: os dois lados pontuam
  assert.ok(com.e.placar.A > 0 && com.e.placar.B > 0, JSON.stringify(com.e.placar));
});
