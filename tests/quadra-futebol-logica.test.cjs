'use strict';
// O motor do futebol society da praça (minigames/quadra-futebol-logica.js): regras puras, sem DOM nem rede.
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../assets/js/minigames/quadra-futebol-logica.js');

const DT = 1 / 60;
const passos = (s) => Math.round(s / DT);
function roda(e, entradas, s, parar) {
  const ev = [];
  for (let i = 0; i < passos(s); i++) {
    const novos = L.passo(e, typeof entradas === 'function' ? entradas(e, i) : entradas, DT);
    ev.push(...novos);
    if (parar && parar(novos, e)) break;
  }
  return ev;
}
const pronta = (A, B, op) => { const e = L.criarPartida(Object.assign({ times: { A, B }, seed: 7 }, op)); roda(e, {}, 1.6); return e; };
const tem = (ev, tipo) => ev.find((x) => x.tipo === tipo);
// segura o chute até o medidor chegar em m e solta
function chuta(e, id, m, extra) {
  const n = Math.round((m * L.C.medidor) / DT) + 1;
  return roda(e, (_, i) => ({ [id]: Object.assign({ chute: i < n }, extra) }), (n + 1) * DT);
}
// põe o jogador com a bola num ponto, olhando para (fx, fy)
function comBola(e, id, x, y, fx, fy) {
  const j = e.jogadores[id];
  Object.assign(j, { x, y, fx: fx || 0, fy: fy === undefined ? 1 : fy });
  Object.assign(e.bola, { dono: id, modo: 'dominada', ultimo: id, chute: null });
  L.passo(e, {}, DT);
  return j;
}

test('fila: reaproveita a do basquete', () => {
  const SB = require('../assets/js/minigames/streetball-logica.js');
  assert.equal(L.ocuparSpot, SB.ocuparSpot);
  assert.deepEqual(L.SPOTS, SB.SPOTS);
});

test('saída: A começa com a bola no meio, cada time no seu campo, goleiros na linha', () => {
  const e = L.criarPartida({ times: { A: ['ana', 'bia'], B: ['caio', 'davi'] } });
  assert.equal(e.alvo, 5); assert.equal(e.relogio, 180);
  assert.deepEqual(roda(e, {}, 1.6), [{ tipo: 'inicio' }]);
  assert.equal(e.bola.dono, 'ana');
  assert.ok(e.jogadores.ana.y < e.quadra.h / 2 && e.jogadores.caio.y > e.quadra.h / 2);
  assert.ok(e.goleiros.A.y < 10 && e.goleiros.B.y > e.quadra.h - 10);
});

test('condução: a bola anda no pé; correndo vai adiantada e gasta estamina', () => {
  const e = pronta(['ana'], ['caio']);
  const a = e.jogadores.ana, y0 = a.y;
  Object.assign(e.jogadores.caio, { x: 100, y: 200 });
  roda(e, { ana: { my: 1 } }, 0.5);
  assert.equal(e.bola.dono, 'ana'); assert.equal(a.anim, 'run_dribble_ball');
  assert.ok(a.y > y0 + 15);
  assert.ok(Math.abs(e.bola.y - a.y - L.C.pe) < 0.5);
  roda(e, { ana: { my: 1, correr: true } }, 0.5);
  assert.ok(a.estamina < 0.95);
  assert.ok(Math.abs(e.bola.y - a.y - L.C.peCorrendo) < 0.5, 'bola adiantada');
});

test('passe rasteiro chega no companheiro alinhado; lançamento vai por cima', () => {
  const e = pronta(['ana', 'bia'], ['caio', 'davi']);
  const bia = e.jogadores.bia;
  comBola(e, 'ana', 56, 60, 0, 1);
  Object.assign(bia, { x: 56, y: 100 });
  Object.assign(e.jogadores.caio, { x: 10, y: 190 }); Object.assign(e.jogadores.davi, { x: 100, y: 190 });
  let ev = roda(e, (_, i) => ({ ana: { passe: i === 0, my: 1 } }), 2, () => e.bola.dono === 'bia');
  assert.deepEqual(tem(ev, 'passe'), { tipo: 'passe', id: 'ana', para: 'bia', alto: false });
  assert.equal(e.bola.dono, 'bia');
  // lançamento: a bola sobe (z > 0) por cima do marcador no meio
  comBola(e, 'ana', 56, 60, 0, 1);
  Object.assign(e.jogadores.caio, { x: 56, y: 80 });
  let zMax = 0;
  ev = roda(e, (_, i) => { zMax = Math.max(zMax, e.bola.z); return { ana: { lancar: i === 0, my: 1 } }; }, 2, () => e.bola.dono === 'bia');
  assert.equal(tem(ev, 'passe').alto, true);
  assert.ok(zMax > 10, 'subiu');
  assert.equal(e.bola.dono, 'bia', 'passou por cima do caio');
});

test('passe rasteiro na frente do marcador = interceptação (ele domina a bola)', () => {
  const e = pronta(['ana', 'bia'], ['caio', 'davi']);
  comBola(e, 'ana', 56, 60, 0, 1);
  Object.assign(e.jogadores.bia, { x: 56, y: 110 });
  Object.assign(e.jogadores.caio, { x: 56, y: 85 });
  roda(e, (_, i) => ({ ana: { passe: i === 0, my: 1 }, caio: { conter: true } }), 2, () => e.bola.modo === 'dominada' && e.bola.dono !== 'ana');
  assert.equal(e.bola.dono, 'caio');
});

test('chute verde no ângulo: medidor, gol ou defesa; isolado passa por cima', () => {
  let gols = 0, defesas = 0;
  for (let s = 1; s <= 40; s++) {
    const e = pronta(['ana'], ['caio'], { seed: s });
    comBola(e, 'ana', 56, 170, 0, 1);
    Object.assign(e.jogadores.caio, { x: 5, y: 20 });
    const ev = chuta(e, 'ana', 0.8).concat(roda(e, {}, 2, (n) => n.some((x) => x.tipo === 'gol' || x.tipo === 'defesa')));
    const c = tem(ev, 'chute');
    assert.equal(c.verde, true);
    if (tem(ev, 'gol')) { gols++; assert.deepEqual(tem(ev, 'gol'), { tipo: 'gol', time: 'A', id: 'ana' }); }
    if (tem(ev, 'defesa')) defesas++;
  }
  assert.ok(gols >= 15, `verde vence o goleiro muitas vezes (${gols}/40)`);
  assert.ok(defesas >= 2, `mas o goleiro também defende (${defesas}/40)`);
  // isolado: por cima do travessão, sem gol
  const e = pronta(['ana'], ['caio'], { seed: 3 });
  comBola(e, 'ana', 56, 170, 0, 1);
  const ev = chuta(e, 'ana', 1.12).concat(roda(e, {}, 2));
  assert.ok(!tem(ev, 'gol'));
});

test('chute fraco e central = defesa fácil do goleiro, que repõe a bola', () => {
  let defesas = 0;
  for (let s = 1; s <= 20; s++) {
    const e = pronta(['ana'], ['caio'], { seed: s });
    comBola(e, 'ana', 56, 150, 0, 1);
    e.goleiros.B.x = 56;
    const ev = chuta(e, 'ana', 0.2, { mx: 0 }).concat(roda(e, {}, 3, (n) => n.some((x) => x.tipo === 'gol' || x.tipo === 'defesa')));
    if (tem(ev, 'defesa')) {
      defesas++;
      assert.deepEqual(tem(ev, 'defesa'), { tipo: 'defesa', time: 'B', de: 'ana' });
    }
  }
  assert.ok(defesas >= 12, `goleiro pega a maioria (${defesas}/20)`);
  const e = pronta(['ana'], ['caio'], { seed: 1 });
  comBola(e, 'ana', 56, 185, 0, 1);
  Object.assign(e.jogadores.ana, { x: 10, y: 100 });
  Object.assign(e.bola, { dono: null, modo: 'solta', vx: 0, vy: 20, vz: 0 });
  roda(e, {}, 0.5);
  assert.equal(e.bola.modo, 'goleiro'); assert.equal(e.goleiros.B.segura, true);
  roda(e, {}, 1.2);
  assert.equal(e.goleiros.B.segura, false); assert.ok(e.bola.modo === 'solta' || e.bola.dono === 'caio', 'repôs rolando para o companheiro');
});

test('gol: placar, saída para quem sofreu; alvo de gols encerra', () => {
  const e = pronta(['ana'], ['caio'], { alvo: 2 });
  const marca = () => { e.goleiros.B.x = 20; Object.assign(e.bola, { dono: null, modo: 'solta', x: 70, y: 200, z: 0, vx: 0, vy: 120, vz: 0, ultimo: 'ana' }); return roda(e, {}, 0.2); };
  assert.deepEqual(tem(marca(), 'gol'), { tipo: 'gol', time: 'A', id: 'ana' });
  assert.equal(e.fase, 'gol');
  roda(e, {}, 2.3);
  assert.equal(e.fase, 'jogando'); assert.equal(e.bola.dono, 'caio', 'saída do B');
  const ev = marca();
  assert.deepEqual(e.placar, { A: 2, B: 0 });
  assert.deepEqual(tem(ev, 'fim'), { tipo: 'fim', vencedor: 'A' });
  assert.deepEqual(L.passo(e, {}, DT), []);
});

test('tempo: acaba com o relógio; empate vira gol de ouro', () => {
  const e = pronta(['ana'], ['caio'], { duracao: 30 });
  e.placar = { A: 1, B: 1 };
  let ev = roda(e, {}, 30.1);
  assert.ok(tem(ev, 'ouro')); assert.equal(e.ouro, true); assert.equal(e.fase, 'jogando');
  e.goleiros.A.x = 90;
  Object.assign(e.bola, { dono: null, modo: 'solta', x: 50, y: 8, z: 0, vx: 0, vy: -120, vz: 0, ultimo: 'caio' });
  ev = roda(e, {}, 0.3);
  assert.deepEqual(tem(ev, 'fim'), { tipo: 'fim', vencedor: 'B' });
  const f = pronta(['ana'], ['caio'], { duracao: 30 });
  f.placar = { A: 0, B: 2 };
  assert.deepEqual(tem(roda(f, {}, 30.1), 'fim'), { tipo: 'fim', vencedor: 'B' });
});

test('trave, travessão e alambrado rebatem a bola', () => {
  const e = pronta(['ana'], ['caio']);
  const G = e.quadra.gol;
  Object.assign(e.bola, { dono: null, modo: 'solta', x: G.x + G.meia, y: 200, z: 0, vx: 0, vy: 150, vz: 0, ultimo: 'ana' });
  let ev = roda(e, {}, 0.2);
  assert.equal(tem(ev, 'trave').golpe, 'trave'); assert.ok(!tem(ev, 'gol')); assert.ok(e.bola.vy < 0);
  Object.assign(e.bola, { dono: null, modo: 'solta', x: G.x - 12, y: 200, z: G.altura, vx: 0, vy: 150, vz: 0, chute: null });
  e.goleiros.B.x = G.x + 15;
  ev = roda(e, {}, 0.1);
  assert.equal(tem(ev, 'trave').golpe, 'travessao');
  Object.assign(e.bola, { dono: null, modo: 'solta', x: 105, y: 100, z: 0, vx: 150, vy: 0, vz: 0 });
  ev = roda(e, {}, 0.2);
  assert.ok(tem(ev, 'alambrado')); assert.ok(e.bola.vx < 0 && e.bola.x <= e.quadra.w);
  Object.assign(e.bola, { dono: null, modo: 'solta', x: 10, y: 5, z: 0, vx: 0, vy: -150, vz: 0 });
  ev = roda(e, {}, 0.2);
  assert.ok(!tem(ev, 'gol')); assert.ok(e.bola.vy > 0, 'fundo fora do gol rebate');
});

test('atrito no chão freia a bola; no ar ela quica amortecida', () => {
  const e = pronta(['ana'], ['caio']);
  Object.assign(e.bola, { dono: null, modo: 'solta', x: 56, y: 104, z: 0, vx: 80, vy: 0, vz: 0 });
  for (const id of e.ordem) Object.assign(e.jogadores[id], { x: 5, y: 5 + (id === 'caio' ? 190 : 0) });
  roda(e, {}, 3);
  assert.equal(Math.hypot(e.bola.vx, e.bola.vy), 0, 'parou');
  Object.assign(e.bola, { x: 56, y: 104, z: 30, vx: 0, vy: 0, vz: 0 });
  let quiques = 0, antes = 1;
  roda(e, () => { if (antes > 0 && e.bola.z === 0) quiques++; antes = e.bola.z; return {}; }, 3);
  assert.ok(quiques >= 2); assert.equal(e.bola.z, 0);
});

test('bote em pé rouba às vezes; errar dá cooldown; drible deixa imune e desequilibra', () => {
  let roubos = 0;
  for (let s = 1; s <= 30; s++) {
    const e = pronta(['ana'], ['caio'], { seed: s });
    comBola(e, 'ana', 56, 100, 0, 1);
    Object.assign(e.jogadores.caio, { x: 56, y: 110 });
    const ev = roda(e, (_, i) => ({ caio: { chute: i === 0 } }), 0.1);
    if (tem(ev, 'desarme')) { roubos++; assert.deepEqual(tem(ev, 'desarme'), { tipo: 'desarme', id: 'caio', de: 'ana', golpe: 'bote' }); }
    else assert.ok(e.jogadores.caio.cdBote > 0);
  }
  assert.ok(roubos >= 10 && roubos <= 26, `bote acerta às vezes (${roubos}/30)`);
  const e = pronta(['ana'], ['caio']);
  comBola(e, 'ana', 56, 100, 0, 1);
  Object.assign(e.jogadores.caio, { x: 56, y: 110 });
  const ev = roda(e, (_, i) => ({ ana: { corte: i === 0, mx: 1 }, caio: { chute: i === 2 } }), 0.2);
  assert.deepEqual(tem(ev, 'drible'), { tipo: 'drible', id: 'ana', golpe: 'corte' });
  assert.ok(!tem(ev, 'desarme'), 'imune durante o drible');
  assert.equal(e.bola.dono, 'ana');
  assert.ok(e.jogadores.ana.x > 60, 'cortou para o lado');
});

test('carrinho: desarma se alcança, senão fica no chão; gasta estamina', () => {
  const e = pronta(['ana'], ['caio']);
  comBola(e, 'ana', 56, 100, 1, 0);
  Object.assign(e.jogadores.caio, { x: 56, y: 125, fx: 0, fy: -1 });
  let ev = roda(e, (_, i) => ({ caio: { chute: i === 0, correr: true, my: -1 } }), 0.5);
  assert.ok(tem(ev, 'carrinho'));
  assert.equal(tem(ev, 'desarme').golpe, 'carrinho');
  assert.ok(e.jogadores.caio.estamina < 0.75);
  const f = pronta(['ana'], ['caio']);
  comBola(f, 'ana', 20, 60, 0, 1);
  Object.assign(f.jogadores.caio, { x: 90, y: 150, fx: 0, fy: -1 });
  roda(f, (_, i) => ({ caio: { chute: i === 0, correr: true, my: -1 } }), 0.45);
  assert.equal(f.jogadores.caio.anim, 'caido');
  assert.ok(f.jogadores.caio.travado > 0.5);
});

test('determinismo: mesma semente e entradas = mesmo jogo', () => {
  const jogo = () => {
    const e = pronta(['ana', 'bia'], ['caio', 'davi'], { seed: 42 });
    roda(e, (e2, i) => ({ ana: { my: 1, correr: i % 90 < 40, chute: i > 100 && i < 150 }, caio: { my: -1, chute: i % 30 === 0 }, davi: { mx: Math.sin(i / 20), conter: true } }), 8);
    return JSON.stringify(e);
  };
  assert.equal(jogo(), jogo());
});

test('instantâneo: ida e volta, validação e entrada saneada', () => {
  const e = pronta(['ana', 'bia'], ['caio', 'davi']);
  roda(e, { ana: { my: 1, chute: true } }, 0.3);
  const s = JSON.parse(JSON.stringify(L.instantaneo(e)));
  assert.ok(L.validarInstantaneo(s));
  assert.equal(s.b.length, 8); assert.equal(s.g.length, 2);
  const v = L.aplicarInstantaneo(null, s);
  assert.equal(v.espectador, true); assert.equal(v.bola.dono, 'ana');
  assert.ok(v.jogadores.ana.medidor > 0);
  assert.deepEqual(v.times, { A: ['ana', 'bia'], B: ['caio', 'davi'] });
  const ruim = (f) => { const c = JSON.parse(JSON.stringify(s)); f(c); return L.validarInstantaneo(c); };
  assert.equal(ruim((c) => { c.j.pop(); }), null);
  assert.equal(ruim((c) => { c.b[7] = 'voando'; }), null);
  assert.equal(ruim((c) => { c.b[6] = 'zeca'; }), null);
  assert.equal(ruim((c) => { c.g[0][3] = 'pular'; }), null);
  assert.equal(ruim((c) => { c.rl = -1; }), null);
  assert.equal(ruim((c) => { c.j[0][7] = 'voar'; }), null);
  assert.equal(L.aplicarInstantaneo(v, null), v);
  assert.deepEqual(L.validarEntrada({ mx: 3, chute: true, corte: 1, conter: true, x: 1 }),
    { mx: 1, my: 0, correr: false, chute: true, passe: false, lancar: false, corte: false, elastico: false, conter: true });
});
