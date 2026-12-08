const test = require('node:test');
const assert = require('node:assert/strict');
const IA = require('../assets/js/minigames/streetball-ia.js');
const L = require('../assets/js/minigames/streetball-logica.js');
const DT = 1 / 60;
const pronta = (times = { A: ['cpu1'], B: ['cpu2'] }) => {
  const e = L.criarPartida({ times, seed: 32 });
  for (let i = 0; i < 100; i++) L.passo(e, {}, DT);
  return e;
};

test('IA gera controles válidos sem alterar a partida; fases inativas ficam neutras', () => {
  const e = pronta(), antes = JSON.stringify(e), mem = {};
  const inp = IA.entrada(e, 'cpu1', mem, 0.1);
  assert.deepEqual(inp, L.validarEntrada(inp));
  assert.equal(JSON.stringify(e), antes);
  assert.equal(IA.entrada(null, 'cpu1', {}, DT).mx, 0);
  assert.equal(IA.entrada(e, 'inexistente', {}, DT).arremesso, false);
  e.fase = 'preparando';
  for (let i = 0; i < 30; i++) {
    const idle = IA.entrada(e, 'cpu1', mem, DT);
    assert.equal(idle.mx, 0); assert.equal(idle.my, 0); assert.equal(idle.arremesso, false);
  }
});

test('IA completa partidas reproduzíveis, disputa a bola e arremessa com timing variável', () => {
  function simular() {
    const e = pronta({ A: ['cpu1', 'cpu3'], B: ['cpu2', 'cpu4'] });
    const memorias = Object.fromEntries(e.ordem.map((id) => [id, {}]));
    const eventos = [];
    for (let i = 0; i < 7200 && e.fase !== 'fim'; i++) {
      const entradas = Object.fromEntries(e.ordem.map((id) => [id, IA.entrada(e, id, memorias[id], DT)]));
      for (const inp of Object.values(entradas)) assert.deepEqual(inp, L.validarEntrada(inp));
      eventos.push(...L.passo(e, entradas, DT));
    }
    return { e, eventos };
  }
  const a = simular(), b = simular();
  assert.deepEqual(a, b, 'mesmo seed e passos geram as mesmas decisões e física');
  assert(a.eventos.some((ev) => ev.tipo === 'arremesso'));
  assert(a.eventos.some((ev) => ev.tipo === 'cesta'));
  assert(a.e.placar.A > 0 && a.e.placar.B > 0, 'ambos os times atacam');
  assert(a.eventos.some((ev) => ev.tipo === 'rebote' || ev.tipo === 'roubo'));
});

test('IA solta arremessos livres com variação, sem acertar sempre o medidor verde', () => {
  let verdes = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const e = pronta(), mem = {};
    e.rng = seed;
    Object.assign(e.jogadores.cpu1, { x: e.quadra.aro.x, y: e.quadra.aro.y + 32, medidor: 0 });
    Object.assign(e.jogadores.cpu2, { x: 0, y: e.quadra.h });
    for (let i = 0; i < 100; i++) {
      const inp = IA.entrada(e, 'cpu1', mem, DT);
      const j = e.jogadores.cpu1;
      if (mem.idade < 0.2) continue;
      if (!inp.arremesso) {
        if (j.medidor >= L.VERDE[0] && j.medidor <= L.VERDE[1]) verdes++;
        break;
      }
      j.medidor += L.C.medidor * DT;
    }
  }
  assert(verdes >= 50 && verdes <= 90, `${verdes}% de solturas verdes`);
});

test('IA limpa posse antes de atacar e passa para companheiro livre por corredor aberto', () => {
  const e = pronta({ A: ['cpu1', 'cpu3'], B: ['cpu2', 'cpu4'] }), mem = {};
  const j = e.jogadores.cpu1, q = e.quadra;
  Object.assign(j, { x: q.aro.x, y: q.aro.y + 18 });
  e.limpar = true;
  for (let i = 0; i < 60; i++) {
    const inp = IA.entrada(e, j.id, mem, DT);
    assert.equal(inp.arremesso, false);
    if (i > 20) assert(inp.my > 0);
  }
  e.limpar = false;
  Object.assign(j, { x: q.w / 3, y: q.h * 0.7 });
  Object.assign(e.jogadores.cpu3, { x: q.w * 0.8, y: q.h * 0.7 });
  Object.assign(e.jogadores.cpu2, { x: j.x, y: j.y - 9 });
  Object.assign(e.jogadores.cpu4, { x: q.w * 0.1, y: q.h * 0.1 });
  let passe;
  for (let i = 0; i < 90; i++) {
    const inp = IA.entrada(e, j.id, mem, DT);
    if (inp.passe) { passe = inp; break; }
  }
  assert.equal(passe && passe.alvoPasse, 'cpu3');
  Object.assign(e.jogadores.cpu4, { x: (j.x + e.jogadores.cpu3.x) / 2, y: j.y });
  const bloqueado = { ...mem, passeEm: 0, posse: 1 };
  assert.equal(IA.entrada(e, j.id, bloqueado, DT).passe, false, 'não passa através do defensor');
});

test('IA marca entre atacante e aro, contesta arremesso e busca rebotes', () => {
  const e = pronta(), mem = {};
  const at = e.jogadores.cpu1, def = e.jogadores.cpu2;
  Object.assign(at, { x: e.quadra.aro.x, y: e.quadra.aro.y + 30, medidor: 0.82 });
  Object.assign(def, { x: at.x, y: at.y - 8, z: 0 });
  let inp;
  for (let i = 0; i < 20; i++) inp = IA.entrada(e, def.id, mem, DT);
  assert.equal(inp.defesa, true);
  mem.puloEm = 0;
  inp = IA.entrada(e, def.id, mem, DT);
  assert.equal(inp.toco, true);
  Object.assign(e.bola, { modo: 'solta', dono: null, x: def.x + 5, y: def.y + 5, z: 18 });
  mem.puloEm = 0;
  inp = IA.entrada(e, def.id, mem, DT);
  assert(inp.mx > 0 && inp.my > 0);
  assert.equal(inp.toco, true);
});
