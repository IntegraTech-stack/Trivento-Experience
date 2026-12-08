const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../assets/js/minigames/quadra-volei-logica.js');
const IA = require('../assets/js/minigames/quadra-volei-ia.js');
const criar = () => L.criarPartida({ times: { A: ['cpu1', 'cpu2'], B: ['cpu3', 'cpu4'] }, seed: 43 });
test('bots deterministas jogam com entradas validas, sacam e recebem sem alterar estado na decisao', () => {
  const simular = () => {
    const e = criar(), mem = {}, eventos = [];
    for (let n = 0; n < 60 * 70; n++) {
      const antes = JSON.stringify(e), entradas = {};
      for (const id of e.ordem) {
        entradas[id] = IA.entrada(e, id, mem[id] ||= {}, 1 / 60);
        assert.deepEqual(L.validarEntrada(entradas[id]), entradas[id]);
      }
      assert.equal(JSON.stringify(e), antes);
      eventos.push(...L.passo(e, entradas, 1 / 60));
    }
    assert(eventos.some((ev) => ev.tipo === 'saque'));
    assert(eventos.some((ev) => ev.golpe === 'cortada'));
    assert(eventos.some((ev) => ev.golpe === 'levantamento'));
    assert(eventos.some((ev) => ev.tipo === 'toque'));
    assert(!eventos.some((ev) => ev.motivo === 'dois_toques'));
    return { e, eventos };
  };
  assert.deepEqual(simular(), simular());
});
test('bot bloqueia ataque na rede e ataca no verde com novo pressionamento', () => {
  const e = criar(), j = e.jogadores.cpu1, adv = e.jogadores.cpu3;
  e.fase = 'jogando'; Object.assign(j, { x: 48, y: 42 });
  Object.assign(adv, { x: 48, y: 53, z: 20, anim: 'spike_jump' });
  e.queda = { x: 48, y: 75 }; e.bola.modo = 'voo';
  assert.equal(IA.entrada(e, j.id, {}, 1 / 60).bloqueio, true);
  Object.assign(j, { z: 20, anim: 'spike_jump', medidor: 0.82 });
  Object.assign(e.bola, { x: 48, y: 42, z: 45 });
  assert.equal(IA.entrada(e, j.id, {}, 1 / 60).acao, true);
  e.prev[j.id] = { acao: true };
  assert.equal(IA.entrada(e, j.id, {}, 1 / 60).acao, false);
});
test('bot inexistente ou fora de partida nao emite comandos', () => {
  assert.equal(IA.entrada(null, 'cpu1').acao, false);
  assert.equal(IA.entrada(criar(), 'cpu1').passe, false);
});

test('bots variam saques e soltam o medidor dentro do verde', () => {
  const e = L.criarPartida({ times: { A: ['cpu4'], B: ['cpu3'] } });
  e.fase = 'saque';
  const j = e.jogadores.cpu4;
  assert.equal(IA.entrada(e, j.id, {}, 1 / 60).acao, true);
  j.medidor = 0.74;
  assert.equal(IA.entrada(e, j.id, {}, 1 / 60).acao, true);
  j.medidor = 0.88;
  assert.equal(IA.entrada(e, j.id, {}, 1 / 60).acao, false);
  const ev = L.passo(e, { cpu4: IA.entrada(e, j.id, {}, 1 / 60) }, 1 / 60);
  assert(ev.some((v) => v.tipo === 'saque' && v.viagem));
});

test('2v2 de bots produz ao menos seis pontos em 120 segundos', () => {
  const simular = () => {
    const e = L.criarPartida({ times: { A: ['cpu1', 'cpu3'], B: ['cpu2', 'cpu4'] }, seed: 3 });
    const mem = {}; let pontos = 0;
    for (let n = 0; n < 120 * 60; n++) {
      const ins = Object.fromEntries(e.ordem.map((id) => [id, IA.entrada(e, id, mem[id] ||= {}, 1 / 60)]));
      pontos += L.passo(e, ins, 1 / 60).filter((ev) => ev.tipo === 'ponto').length;
    }
    return pontos;
  };
  const pontos = simular();
  assert(pontos >= 6, `somente ${pontos} pontos`);
  assert.equal(simular(), pontos);
});
