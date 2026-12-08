'use strict';
// O motor do streetball (minigames/streetball-logica.js): regras puras, sem DOM nem rede.
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../assets/js/minigames/streetball-logica.js');

const DT = 1 / 60;
const roda = (e, entradas, s) => { const ev = []; for (let i = 0; i < Math.round(s / DT); i++) ev.push(...L.passo(e, typeof entradas === 'function' ? entradas(e) : entradas, DT)); return ev; };
const fila = (f, s) => { const ev = []; for (let i = 0; i < Math.round(s / DT); i++) ev.push(...L.passoFila(f, DT)); return ev; };
const pronta = (A, B, seed) => { const e = L.criarPartida({ times: { A, B }, seed: seed || 7 }); roda(e, {}, 1.6); return e; };
const dono = (e) => e.jogadores[e.bola.dono];

test('fila: só começa com os dois lados iguais, 5 s no 1v1/2v2 e 3 s no 3v3', () => {
  const f = L.novaFila();
  assert.deepEqual(L.ocuparSpot(f, 'A1', 'ana'), { ok: true });
  assert.equal(L.ocuparSpot(f, 'A1', 'bia').ok, false, 'spot ocupado');
  assert.equal(L.ocuparSpot(f, 'C9', 'bia').motivo, 'spot');
  assert.deepEqual(fila(f, 6), [], 'sozinho não conta');
  L.ocuparSpot(f, 'B1', 'caio');
  let ev = fila(f, 4.9);
  assert.equal(ev[0].tipo, 'contagem'); assert.equal(ev[0].modo, 1); assert.equal(ev[0].s, 5);
  assert.ok(!ev.some((x) => x.tipo === 'iniciar'));
  // entrou mais um de cada lado: vira 2v2 e a contagem recomeça
  L.ocuparSpot(f, 'A2', 'davi'); ev = fila(f, 0.1);
  assert.ok(ev.some((x) => x.tipo === 'cancelada'), 'desequilibrou');
  L.ocuparSpot(f, 'B2', 'edu'); ev = fila(f, 4.5);
  assert.equal(ev[0].modo, 2);
  ev = fila(f, 0.6);
  const ini = ev.find((x) => x.tipo === 'iniciar');
  assert.deepEqual(ini.times, { A: ['ana', 'davi'], B: ['caio', 'edu'] });
  assert.ok(L.SPOTS.every((s) => f.spots[s] === null), 'a fila esvazia ao começar');
  // 3v3 começa em 3 s
  ['A1', 'A2', 'A3', 'B1', 'B2', 'B3'].forEach((s, i) => L.ocuparSpot(f, s, 'p' + i));
  ev = fila(f, 3.05);
  assert.equal(ev[0].s, 3); assert.equal(ev.find((x) => x.tipo === 'iniciar').modo, 3);
  // trocar de spot libera o anterior; sair libera
  L.ocuparSpot(f, 'A1', 'x'); L.ocuparSpot(f, 'A2', 'x');
  assert.equal(f.spots.A1, null); assert.equal(f.spots.A2, 'x');
  assert.equal(L.liberarSpot(f, 'x'), true); assert.equal(f.spots.A2, null);
});

test('partida: posições iniciais, bola com o ataque e espera antes de liberar', () => {
  const e = L.criarPartida({ times: { A: ['a1', 'a2'], B: ['b1', 'b2'] }, seed: 3 });
  assert.equal(e.fase, 'preparando'); assert.equal(e.bola.dono, 'a1'); assert.equal(e.posse, 'A');
  const a = e.jogadores.a1, b = e.jogadores.b1;
  assert.ok(L.distAro(e, a.x, a.y) > e.quadra.raio2, 'o ataque sai do topo, fora da linha de 2');
  assert.ok(b.y < a.y, 'a defesa fica entre o ataque e a cesta');
  roda(e, { a1: { my: -1 } }, 1);
  assert.equal(e.jogadores.a1.y, a.y, 'ninguém anda na preparação');
  const ev = roda(e, {}, 0.6);
  assert.ok(ev.some((x) => x.tipo === 'inicio')); assert.equal(e.fase, 'jogando');
});

test('corrida gasta estamina, que volta parado; o jogador não sai da quadra', () => {
  const e = pronta(['a'], ['b']);
  roda(e, { a: { mx: 1, correr: true } }, 2);
  const j = e.jogadores.a;
  assert.ok(j.estamina < 0.6, 'correu e cansou');
  assert.ok(j.x <= e.quadra.w - L.C.raio + 1e-9, 'parou na lateral');
  assert.equal(j.anim, 'run_ball');
  const antes = j.estamina; roda(e, {}, 1.5);
  assert.ok(j.estamina > antes, 'recupera parado'); assert.equal(j.anim, 'idle_ball');
  // esgotado, não corre até recuperar um quarto do fôlego
  j.estamina = 0; const x0 = j.x = 20; roda(e, { a: { mx: 1, correr: true } }, 0.5);
  assert.ok(j.x - x0 <= L.C.andar * 0.5 + 1);
});

test('shot meter: soltar no verde acerta quase sempre; cedo demais erra mais', () => {
  let verde = 0, cedo = 0;
  for (let s = 1; s <= 60; s++) {
    for (const alvo of ['verde', 'cedo']) {
      const e = pronta(['a'], ['b'], s);
      e.jogadores.b.x = 5; e.jogadores.b.y = 60; // livre
      const segurar = alvo === 'verde' ? 0.84 / L.C.medidor : 0.25 / L.C.medidor;
      const ev = roda(e, { a: { arremesso: true } }, segurar).concat(roda(e, {}, 1.5));
      const arr = ev.find((x) => x.tipo === 'arremesso');
      assert.ok(arr, 'arremessou'); assert.equal(arr.green, alvo === 'verde');
      const fez = ev.some((x) => x.tipo === 'cesta');
      if (fez) (alvo === 'verde' ? verde++ : cedo++);
      if (fez) assert.equal(e.placar.A, 2, 'do topo vale 2');
    }
  }
  assert.ok(verde >= 48, 'verde acerta muito: ' + verde);
  assert.ok(cedo < verde - 15, 'cedo acerta bem menos: ' + cedo);
});

test('cesta passa a bola para o outro time, no topo; o jogo acaba no alvo', () => {
  const e = pronta(['a'], ['b'], 11);
  e.placar.A = 10; e.jogadores.b.x = 5; e.jogadores.b.y = 60;
  let ev = [];
  for (let k = 0; k < 20 && !ev.some((x) => x.tipo === 'fim'); k++) {
    ev = roda(e, { a: { arremesso: true } }, 0.84 / L.C.medidor).concat(roda(e, {}, 1.5));
    if (e.fase === 'cesta' || (e.fase === 'jogando' && e.posse === 'B')) break;
    // errou: devolve a bola a quem ataca para tentar de novo
    if (e.fase === 'jogando') { e.bola.modo = 'dominada'; e.bola.dono = 'a'; e.posse = 'A'; e.limpar = false; Object.assign(e.jogadores.a, { x: 48, y: 58 }); }
  }
  assert.equal(e.fase, 'fim'); assert.equal(e.vencedor, 'A');
  assert.deepEqual(L.passo(e, {}, DT), [], 'depois do fim nada acontece');
  // cesta sem acabar: posse troca e recomeça do topo
  const e2 = pronta(['a'], ['b'], 12);
  e2.jogadores.b.x = 5; e2.jogadores.b.y = 60;
  let fez = false;
  for (let k = 0; k < 10 && !fez; k++) {
    const r = roda(e2, { a: { arremesso: true } }, 0.84 / L.C.medidor).concat(roda(e2, {}, 1.2));
    fez = r.some((x) => x.tipo === 'cesta');
    if (!fez) { e2.bola.modo = 'dominada'; e2.bola.dono = 'a'; e2.posse = 'A'; e2.limpar = false; Object.assign(e2.jogadores.a, { x: 48, y: 58 }); }
  }
  assert.ok(fez);
  assert.equal(e2.fase, 'cesta'); assert.equal(e2.posse, 'B');
  roda(e2, {}, 1.5);
  assert.equal(e2.fase, 'jogando'); assert.equal(e2.bola.dono, 'b');
});

test('bandeja e enterrada: correndo no garrafão, sem shot meter; valem 1', () => {
  let enterradas = 0;
  for (let s = 1; s <= 20; s++) {
    const e = pronta(['a'], ['b'], s);
    Object.assign(e.jogadores.a, { x: 48, y: 22 }); Object.assign(e.jogadores.b, { x: 90, y: 60 });
    const ev = roda(e, { a: { my: -1, correr: true, arremesso: true } }, 0.05).concat(roda(e, {}, 1.2));
    const arr = ev.find((x) => x.tipo === 'arremesso');
    assert.ok(arr && arr.bandeja, 'foi bandeja/enterrada');
    if (arr.enterrada) enterradas++;
    const c = ev.find((x) => x.tipo === 'cesta');
    if (c) assert.equal(c.pontos, 1);
  }
  assert.ok(enterradas >= 15, 'livre e com fôlego, enterra');
});

test('passe chega ao companheiro; defensor no caminho pode interceptar', () => {
  const e = pronta(['a1', 'a2'], ['b1', 'b2'], 5);
  Object.assign(e.jogadores.b1, { x: 5, y: 5 }); Object.assign(e.jogadores.b2, { x: 90, y: 5 });
  const ev = roda(e, { a1: { passe: true } }, 0.6);
  assert.ok(ev.some((x) => x.tipo === 'passe' && x.de === 'a1' && x.para === 'a2'));
  assert.equal(e.bola.dono, 'a2');
  let cortes = 0;
  for (let s = 1; s <= 40; s++) {
    const f = pronta(['a1', 'a2'], ['b1', 'b2'], s);
    const a1 = f.jogadores.a1, a2 = f.jogadores.a2;
    Object.assign(f.jogadores.b1, { x: (a1.x + a2.x) / 2, y: (a1.y + a2.y) / 2, anim: 'defense_stance' }); Object.assign(f.jogadores.b2, { x: 90, y: 5 });
    const r = roda(f, { a1: { passe: true }, b1: { defesa: true } }, 0.6);
    if (r.some((x) => x.tipo === 'interceptado')) { cortes++; assert.equal(f.posse, 'B'); assert.equal(f.bola.dono, 'b1'); }
  }
  assert.ok(cortes > 8 && cortes < 35, 'às vezes corta: ' + cortes);
});

test('roubo tem cooldown e, se erra, deixa o defensor fora de posição', () => {
  let roubos = 0, erros = 0;
  for (let s = 1; s <= 60; s++) {
    const e = pronta(['a'], ['b'], s);
    Object.assign(e.jogadores.b, { x: e.jogadores.a.x + 6, y: e.jogadores.a.y });
    const ev = roda(e, { b: { roubo: true } }, DT);
    if (ev.some((x) => x.tipo === 'roubo')) { roubos++; assert.equal(e.posse, 'B'); assert.equal(e.bola.dono, 'b'); assert.ok(ev.some((x) => x.tipo === 'limpar')); }
    else { erros++; assert.ok(e.jogadores.b.travado > 0); }
    // cooldown: apertar de novo logo em seguida não tenta
    const cd = e.jogadores.b.cdRoubo; roda(e, {}, DT); roda(e, { b: { roubo: true } }, DT);
    assert.ok(e.jogadores.b.cdRoubo < cd && e.jogadores.b.cdRoubo > 0);
  }
  assert.ok(roubos > 5 && erros > 20, roubos + ' roubos, ' + erros + ' erros');
});

test('limpar: depois do roubo não pode arremessar antes de levar a bola para fora da linha de 2', () => {
  const e = pronta(['a'], ['b'], 2);
  e.posse = 'B'; e.limpar = true; e.bola.dono = 'b';
  Object.assign(e.jogadores.b, { x: 48, y: 25 });
  let ev = roda(e, { b: { arremesso: true } }, 0.2);
  assert.ok(ev.some((x) => x.tipo === 'limpar')); assert.ok(!ev.some((x) => x.tipo === 'arremesso'));
  roda(e, {}, DT);
  roda(e, { b: { my: 1 } }, 1.2);
  assert.equal(e.limpar, false, 'levou para fora');
  ev = roda(e, { b: { arremesso: true } }, 0.5).concat(roda(e, {}, DT));
  assert.ok(ev.some((x) => x.tipo === 'arremesso'));
});

test('toco no tempo certo rebate o arremesso; rebote pulando pega a bola solta', () => {
  let tocos = 0, rebotes = 0;
  for (let s = 1; s <= 40; s++) {
    const e = pronta(['a'], ['b'], s);
    Object.assign(e.jogadores.b, { x: e.jogadores.a.x, y: e.jogadores.a.y - 8 });
    roda(e, { a: { arremesso: true } }, 0.3);
    const ev = roda(e, { b: { toco: true } }, 0.1).concat(roda(e, {}, 2));
    if (ev.some((x) => x.tipo === 'toco')) tocos++;
    if (ev.some((x) => x.tipo === 'rebote')) rebotes++;
  }
  assert.ok(tocos > 8, 'tocos: ' + tocos);
  assert.ok(rebotes > 8, 'alguém pega a bola solta: ' + rebotes);
});

test('ankle breaker: marcador que tentou roubar na hora errada cai no drible', () => {
  let quedas = 0;
  for (let s = 1; s <= 60; s++) {
    const e = pronta(['a'], ['b'], s);
    Object.assign(e.jogadores.b, { x: e.jogadores.a.x + 10, y: e.jogadores.a.y - 6 });
    e.jogadores.b.ultimoRoubo = e.t;
    const ev = roda(e, { a: { drible: 'cross' } }, DT);
    if (ev.some((x) => x.tipo === 'ankle')) { quedas++; assert.equal(e.jogadores.b.anim, 'desequilibrado'); }
    assert.ok(['dribble_cross'].includes(e.jogadores.a.anim));
  }
  assert.ok(quedas > 20, 'quedas: ' + quedas);
  const e = pronta(['a'], ['b']);
  roda(e, { a: { drible: 'giro' } }, DT);
  assert.equal(e.jogadores.a.anim, 'dribble_spin');
});

test('passe picado toca perto do chão e chega ao companheiro; passe de peito mantém altura', () => {
  function executar(picado) {
    const e = pronta(['a', 'c'], ['b', 'd'], 11);
    Object.assign(e.jogadores.a, { x: 18, y: 50 });
    Object.assign(e.jogadores.c, { x: 78, y: 50 });
    Object.assign(e.jogadores.b, { x: 10, y: 10 });
    Object.assign(e.jogadores.d, { x: 86, y: 10 });
    roda(e, { a: { passe: true, passePicado: picado, alvoPasse: 'c' } }, DT);
    let minimo = e.bola.z;
    for (let i = 0; i < 30; i++) {
      roda(e, {}, DT);
      if (e.bola.modo === 'passe') minimo = Math.min(minimo, e.bola.z);
    }
    assert.equal(e.bola.dono, 'c');
    return minimo;
  }
  assert.ok(executar(true) < 5);
  assert.equal(executar(false), 14);
});

test('determinismo, instantâneo e validação', () => {
  const ent = (e) => ({ a1: { mx: Math.sin(e.t), my: -0.5, correr: e.t % 2 < 1, arremesso: e.t % 3 > 2.2, drible: e.t % 4 < 0.05 ? 'giro' : null },
    b1: { mx: -Math.sin(e.t), defesa: true, roubo: e.t % 2.5 < 0.05, toco: e.t % 3 > 2.4 }, a2: { passe: e.t % 5 < 0.1 }, b2: { my: 0.3 } });
  const x = L.criarPartida({ times: { A: ['a1', 'a2'], B: ['b1', 'b2'] }, seed: 99 }), y = L.criarPartida({ times: { A: ['a1', 'a2'], B: ['b1', 'b2'] }, seed: 99 });
  roda(x, ent, 20); roda(y, ent, 20);
  assert.deepEqual(L.instantaneo(x), L.instantaneo(y), 'mesmo estado e entradas = mesmo jogo');
  assert.equal(JSON.stringify(JSON.parse(JSON.stringify(x))), JSON.stringify(x), 'estado é JSON');
  const s = L.instantaneo(x);
  assert.deepEqual(L.validarInstantaneo(JSON.parse(JSON.stringify(s))), s);
  const c = L.aplicarInstantaneo(null, s);
  assert.deepEqual(L.instantaneo(c).j, s.j); assert.deepEqual(L.instantaneo(c).p, s.p);
  assert.equal(c.espectador, true);
  // a bola fica no modo do host (o cliente anima o arremesso)
  const tiro = L.criarPartida({ times: { A: ['a'], B: ['b'] }, seed: 4 }); roda(tiro, {}, 1.6);
  roda(tiro, { a: { arremesso: true } }, 0.5); roda(tiro, {}, 0.1);
  assert.equal(tiro.bola.modo, 'arremesso');
  assert.equal(L.aplicarInstantaneo(null, L.instantaneo(tiro)).bola.modo, 'arremesso');
  const mexe = (f) => { const o = JSON.parse(JSON.stringify(s)); f(o); return o; };
  for (const ruim of [null, {}, Object.assign({}, s, { f: 'x' }), Object.assign({}, s, { j: [['<x>', 'A', 0, 0, 0, 'up', 1, 'idle', -1]] }),
    Object.assign({}, s, { b: [0, 0, 0, 'ninguem', 'dominada'] }), Object.assign({}, s, { p: [1e9, 0] }),
    mexe((o) => o.j.pop()), mexe((o) => { o.j[0][1] = 'B'; }), mexe((o) => { o.j[0][2] = 500; }), mexe((o) => { o.j[0][4] = 999; }),
    mexe((o) => { o.l = 2; }), mexe((o) => { o.t = -1; }), mexe((o) => { o.j[0][8] = 3; }), mexe((o) => { o.b[1] = -50; })]) assert.equal(L.validarInstantaneo(ruim), null);
  assert.deepEqual(L.validarEntrada({ mx: 9, my: NaN, correr: 'sim', drible: 'voar', alvoPasse: 'a b' }),
    { mx: 1, my: 0, correr: false, arremesso: false, defesa: false, passe: false, toco: false, roubo: false, drible: null, alvoPasse: null });
  assert.equal(L.validarEntrada('x'), null);
  const f = L.novaFila(); L.ocuparSpot(f, 'B2', 'zz');
  assert.equal(L.validarFila(JSON.parse(JSON.stringify(f))).spots.B2, 'zz');
  assert.equal(L.validarFila({ spots: { A1: 'u', A2: 'u' } }), null, 'mesmo jogador em dois spots');
  assert.ok(L.ANIMS.includes(x.jogadores.a1.anim));
});

test('física: bola quica com perda de energia e rebate na tabela e no ferro', () => {
  const e = pronta(['a'], ['b']), b = e.bola, aro = e.quadra.aro;
  Object.assign(b, { modo: 'solta', dono: null, x: 10, y: e.quadra.h - 10, z: 0.1, vx: 8, vy: 0, vz: -30 });
  L.passo(e, {}, DT);
  assert(b.vz > 0 && b.vz < 30, 'chão devolve parte da velocidade vertical');
  Object.assign(b, { modo: 'solta', x: aro.x, y: aro.y + L.ARO.tabY + 2,
    z: (L.ARO.tabZ0 + L.ARO.tabZ1) / 2, vx: 0, vy: -60, vz: 0 });
  L.passo(e, {}, DT);
  assert(b.vy > 0 && b.vy < 60, 'tabela devolve a bola para a quadra');
  Object.assign(b, { modo: 'arremesso', atirador: 'a', time: 'A', pontos: 1, t: 0, dur: 1,
    marcou: false, ferro: false, x: aro.x + L.ARO.r, y: aro.y,
    z: L.ARO.z + L.ARO.bolaR + 0.1, vx: 0, vy: 0, vz: -20 });
  const ev = L.passo(e, {}, DT);
  assert(ev.some((v) => v.tipo === 'ferro'));
  assert(b.vz > 0, 'contato na parte superior do aro rebate a bola para cima');
  assert.equal(e.placar.A, 0);
});

test('física: cesta exige descida por dentro do aro, marca só uma vez e gera snapshots válidos', () => {
  function tiro(x, vz) {
    const e = pronta(['a'], ['b']), q = e.quadra;
    Object.assign(e.bola, { modo: 'arremesso', dono: null, atirador: 'a', time: 'A', pontos: 2,
      t: 0, dur: 1, marcou: false, x: q.aro.x + x, y: q.aro.y, z: L.ARO.z + (vz < 0 ? 0.1 : -0.1), vx: 0, vy: 0, vz });
    return e;
  }
  const dentro = tiro(0, -20);
  const ev = L.passo(dentro, {}, DT);
  assert.equal(dentro.placar.A, 2);
  assert.equal(ev.filter((v) => v.tipo === 'cesta').length, 1);
  roda(dentro, {}, 0.5);
  assert.equal(dentro.placar.A, 2, 'bola na rede não pontua de novo');
  assert(L.validarInstantaneo(L.instantaneo(dentro)));
  const fora = tiro(L.ARO.r + L.ARO.bolaR + 2, -20);
  assert(!L.passo(fora, {}, DT).some((v) => v.tipo === 'cesta'));
  const subindo = tiro(0, 20);
  assert(!L.passo(subindo, {}, DT).some((v) => v.tipo === 'cesta'));
  assert.equal(subindo.placar.A, 0, 'passagem de baixo para cima não é cesta');
});

test('movimento acelera, freia e separa corpos sem atravessar limites', () => {
  const e = pronta(['a'], ['b']), j = e.jogadores.a;
  Object.assign(j, { x: 20, y: 70, vx: 0, vy: 0 });
  Object.assign(e.jogadores.b, { x: 110, y: 30 });
  L.passo(e, { a: { mx: 1 } }, DT);
  assert(j.vx > 0 && j.vx < L.C.andar, 'arranque gradual');
  roda(e, { a: { mx: 1 } }, 0.3);
  const x = j.x;
  L.passo(e, {}, DT);
  assert(j.x > x && j.vx > 0, 'soltar controle freia sem parada instantânea');
  roda(e, {}, 0.3);
  assert.equal(j.vx, 0);
  Object.assign(j, { x: e.quadra.w / 2, y: e.quadra.h / 2 });
  Object.assign(e.jogadores.b, { x: j.x, y: j.y });
  L.passo(e, {}, DT);
  assert(Math.hypot(j.x - e.jogadores.b.x, j.y - e.jogadores.b.y) >= L.C.raio * 2 - 0.01);
  roda(e, { a: { mx: 1, my: 1, correr: true } }, 3);
  assert(j.x <= e.quadra.w - L.C.raio && j.y <= e.quadra.h - L.C.raio);
});
