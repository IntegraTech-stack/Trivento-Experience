'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const noop = () => {};

// mesmo harness de tests/praca-skate.test.cjs
function setup() {
  const drawing = new Proxy({}, { get(o, key) {
    if (key in o) return o[key];
    if (key === 'createRadialGradient' || key === 'createLinearGradient') return () => ({ addColorStop: noop });
    if (key === 'measureText') return s => ({ width: String(s).length * 6 });
    return noop;
  } });
  const elements = new Map();
  function element() {
    const handlers = new Map();
    return { style: {}, hidden: false, classList: {add:noop,remove:noop,toggle:noop,contains:()=>false},
      appendChild(e) { if (e.id) elements.set(e.id, e); }, append:noop, remove:noop, setAttribute:noop,
      querySelector() { return element(); }, querySelectorAll() { return []; }, textContent:'', innerHTML:'',
      addEventListener(key,fn) { handlers.set(key,fn); }, removeEventListener:noop,
      click() { if (handlers.has('click')) handlers.get('click')({preventDefault:noop}); },
      width:960, height:540, getContext:()=>drawing };
  }
  const document = { createElement:element, body:element(), getElementById(id) {
    if (id === 'praca-skate-btn') return elements.get(id) || null;
    if (!elements.has(id)) elements.set(id, element());
    return elements.get(id);
  } };
  const DL = {};
  const context = vm.createContext({window:{DL,addEventListener:noop},document,console,
    localStorage:{getItem:()=>null,setItem:noop},performance:{now:()=>0},setTimeout,clearTimeout});
  for (const file of ['engine/sprites.js','engine/moveis.js','engine/world.js','engine/scene.js','engine/iso.js',
    'engine/npc-navigation.js','maps/arte.js','maps/abertura-pecas.js','atleticas.js','maps/rua-praca.js',
    'maps/praca-atleticas.js','maps/praca-academia.js','maps/praca.js','maps/rua.js']) {
    vm.runInContext(read('assets/js/'+file),context,{filename:file});
  }
  const map=DL.MAPS.praca, world=DL.buildMap(map);
  const scene=Object.assign(Object.create(DL.Scene.prototype),{world,o:{},drawables:world.items.slice(),
    floor:DL.mk(world.W*16,world.H*16),cam:{x:0,y:0},canvas:element(),S:1,ox:0,oy:0});
  const player=scene.addPlayer(DL.LOOKS.player,world.spawn.x,world.spawn.y,map.spawnDir);
  const messages=[];
  const game={world,scene,player,locked:false,keys:new Set(),toast:(...m)=>messages.push(m)};
  DL.game=game; map.enter(game);
  const tick=(dt=1/60)=>map.update(game,dt);
  const move=(x,y)=>{ player.x=x*16;player.y=y*16;player.vx=player.vy=0;const s=DL.Praca.estado.sk;if(s){s.ultX=player.x;s.ultY=player.y;s.vx=s.vy=0;} };
  return {DL,map,world,scene,player,game,drawing,document,messages,tick,move};
}

const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.01, msg + ' (' + a + ' ≈ ' + b + ')');

// executa uma série, registrando a sequência de poses (sem repetições consecutivas), posição e z durante a série
function serie(h, e, dt = 0.05) {
  h.move(e.ix / 16, e.iy / 16); h.tick();
  const before = h.messages.length;
  h.map.use(h.game, e);
  assert.equal(h.game.locked, true, e.id + ' começa a série');
  const seq = [], amostras = [];
  let t = 0;
  while (h.game.locked && t < 10) {
    h.tick(dt); t += dt;
    if (!h.game.locked) break;
    const p = h.player;
    if (seq[seq.length - 1] !== p.pose) seq.push(p.pose);
    amostras.push({ x: p.x, y: p.y, z: p.z, dir: p.dir, pose: p.pose });
    h.map.overlay(h.drawing, h.scene);
    for (const it of h.world.items) if (it.drawIso && /^PRACA-ACAD-/.test(it.id || '')) it.drawIso(h.drawing, h.scene, it, t);
  }
  return { seq, amostras, t, msgs: h.messages.slice(before).map(m => String(m[0])) };
}

function cicloOk(seq, base, nome) {
  const ordem = [base + '0', base + '1', base + '2', base + '1'];
  assert.ok(seq.length >= 4, nome + ' anima (' + seq.join(',') + ')');
  for (const p of seq) assert.ok(ordem.includes(p), nome + ' só usa ' + base + '0..2, veio ' + p);
  const i0 = ordem.indexOf(seq[0]);
  // a sequência deve seguir o ciclo p0,p1,p2,p1 a partir de algum ponto (p1 ambíguo: aceita as duas fases)
  let ok = false;
  for (const start of [0, 1, 2, 3]) {
    if (ordem[start] !== seq[0]) continue;
    if (seq.every((p, i) => p === ordem[(start + i) % 4])) ok = true;
  }
  assert.ok(ok, nome + ' segue p0,p1,p2,p1: ' + seq.join(',') + ' (início ' + i0 + ')');
  for (const p of ordem.slice(0, 3)) assert.ok(seq.includes(p), nome + ' passa por ' + p);
}

function fimOk(h, e, r, nome) {
  assert.equal(h.game.locked, false, nome + ' devolve o controle');
  assert.ok(r.t >= 2.5 && r.t <= 3.6, nome + ' dura ~3s (' + r.t.toFixed(2) + 's)');
  assert.equal(h.player.pose, null, nome + ' limpa a pose');
  assert.equal(h.player.z, 0, nome + ' volta ao chão');
  near(h.player.x, e.ix, nome + ' volta ao x de uso');
  near(h.player.y, e.iy, nome + ' volta ao y de uso');
  assert.ok(!h.scene.hits(h.player.x, h.player.y), nome + ' termina em piso livre');
}

test('cadeira extensora: posição, rótulo, sentado virado à direita e toast final', () => {
  const h = setup(), e = h.world.byId['PRACA-ACAD-EXTENSORA'];
  assert.ok(e, 'EXTENSORA existe');
  assert.equal(e.tx, 19); assert.equal(e.ty, 32);
  near(e.ix / 16, 19.5, 'ix'); near(e.iy / 16, 33.6, 'iy');
  assert.equal(h.world.solid[e.ty * h.world.W + e.tx], 1, 'aparelho tem colisão');
  assert.equal(h.map.useLabel(h.game, e), 'Usar cadeira extensora');
  const r = serie(h, e);
  for (const a of r.amostras) {
    assert.equal(a.dir, 'right'); assert.equal(a.z, 3);
    near(a.x / 16, 19.30, 'x sentado'); near(a.y / 16, 32.5, 'y sentado');
  }
  cicloOk(r.seq, 'sitExt', 'extensora');
  fimOk(h, e, r, 'extensora');
  assert.ok(r.msgs.some(m => /Cadeira extensora: 12 repeti[cç][oõ]es!/.test(m)), 'toast: ' + r.msgs.join(' | '));
  h.map.leave(h.game);
});

test('mesa flexora: posição, deitado de bruços e toast final', () => {
  const h = setup(), e = h.world.byId['PRACA-ACAD-FLEXORA'];
  assert.ok(e, 'FLEXORA existe');
  assert.equal(e.tx, 17); assert.equal(e.ty, 36); assert.equal(e.tw, 2);
  near(e.ix / 16, 18.0, 'ix'); near(e.iy / 16, 35.7, 'iy');
  assert.equal(h.world.solid[e.ty * h.world.W + e.tx], 1, 'aparelho tem colisão');
  assert.equal(h.map.useLabel(h.game, e), 'Usar mesa flexora');
  const r = serie(h, e);
  for (const a of r.amostras) {
    assert.equal(a.z, 7); near(a.x / 16, 18.30, 'x deitado'); near(a.y / 16, 36.50, 'y deitado');
  }
  cicloOk(r.seq, 'flexora', 'flexora');
  fimOk(h, e, r, 'flexora');
  assert.ok(r.msgs.some(m => /Mesa flexora: 12 repeti[cç][oõ]es!/.test(m)), 'toast: ' + r.msgs.join(' | '));
  h.map.leave(h.game);
});

test('supino deitado no banco com ciclo de 4 quadros e volta ao ponto de uso', () => {
  const h = setup(), e = h.world.byId['PRACA-ACAD-SUPINO'];
  near(e.ix / 16, 20.5, 'ix supino'); near(e.iy / 16, 35.7, 'iy supino');
  const r = serie(h, e);
  for (const a of r.amostras) { assert.equal(a.z, 5.5); near(a.x / 16, 20.50, 'x deitado'); near(a.y / 16, 35.75, 'y deitado'); }
  cicloOk(r.seq, 'supino', 'supino');
  fimOk(h, e, r, 'supino');
  h.map.leave(h.game);
});

test('agachamento e rosca (halteres) no ponto de uso, no chão, com ciclo de 4 quadros', () => {
  for (const [id, base] of [['AGACHAMENTO', 'agacha'], ['HALTERES', 'rosca']]) {
    const h = setup(), e = h.world.byId['PRACA-ACAD-' + id];
    assert.ok(e, id + ' existe');
    const r = serie(h, e);
    // agachamento: de pé dentro do rack (de frente); rosca: no ponto de uso
    const [px, py] = id === 'AGACHAMENTO' ? [(e.tx + 0.5) * 16, (e.ty + 0.4) * 16] : [e.ix, e.iy];
    for (const a of r.amostras) { assert.equal(a.z, 0, id + ' z 0'); near(a.x, px, id + ' x'); near(a.y, py, id + ' y'); }
    cicloOk(r.seq, base, id);
    fimOk(h, e, r, id);
    h.map.leave(h.game);
  }
});

test('placa: 17 aparelhos; LEGPRESS-2 e HALTERES-2 removidos', () => {
  const h = setup();
  assert.equal(h.world.byId['PRACA-ACAD-LEGPRESS-2'], undefined);
  assert.equal(h.world.byId['PRACA-ACAD-HALTERES-2'], undefined);
  h.map.use(h.game, h.world.byId['PRACA-ACAD-PLACA']);
  assert.ok(h.messages.some(m => /alterne os 17 aparelhos/.test(String(m[0]))), 'placa: ' + h.messages.map(m => m[0]).join(' | '));
  h.map.leave(h.game);
});

test('pontos de uso de todos os aparelhos: não sólidos e a >=5px entre si', () => {
  const h = setup(), { world } = h;
  const acad = world.items.filter(e => /^PRACA-ACAD-/.test(e.id || '') && Number.isFinite(e.ix) && Number.isFinite(e.iy) && h.map.useLabel(h.game, e));
  for (const id of ['EXTENSORA', 'FLEXORA', 'SUPINO', 'AGACHAMENTO', 'HALTERES'])
    assert.ok(acad.some(e => e.id === 'PRACA-ACAD-' + id), id + ' tem ponto de uso');
  for (const e of acad) {
    const k = Math.floor(e.iy / 16) * world.W + Math.floor(e.ix / 16);
    assert.equal(world.solid[k], 0, e.id + ' ponto de uso em tile livre');
    assert.ok(!h.scene.hits(e.ix, e.iy), e.id + ' ponto de uso sem colisão');
  }
  const perto = [];
  for (let i = 0; i < acad.length; i++) for (let j = i + 1; j < acad.length; j++) {
    const a = acad[i], b = acad[j], d = Math.hypot(a.ix - b.ix, a.iy - b.iy);
    if (d < 5) perto.push(a.id + ' e ' + b.id + ' a ' + d.toFixed(2) + 'px');
  }
  assert.deepEqual(perto, [], 'pontos de uso sobrepostos');
  h.map.leave(h.game);
});

test('quadros das poses e pontos de contato funcionam com looks personalizados', () => {
  const h = setup(), { DL } = h;
  const base = DL.LOOKS.player;
  const looks = [
    base,
    Object.assign({}, base, { body: 'f' }),
    Object.assign({}, base, { body: 'm' }),
    Object.assign({}, base, { body: 'f', outerwear: 'moletom_capuz', outerwearColor: '#335577' }),
    Object.assign({}, base, { body: 'm', outerwear: 'esportiva', shirtAccent: '#eceff3' }),
    Object.assign({}, base, { body: 'm', gordinho: true, outerwear: 'puffer' }),
  ];
  const bases = ['supino', 'agacha', 'rosca', 'sitExt', 'flexora'];
  for (const L of looks) for (const b of bases) for (let f = 0; f < 3; f++) for (const dir of ['right', 'left', 'down']) {
    const pose = b + f, tag = pose + '/' + dir + '/' + (L.body || '-') + '/' + (L.outerwear || '-');
    const c = DL.charFrame(L, dir, pose);
    assert.ok(c, 'quadro ' + tag);
    if (b === 'supino' || b === 'flexora') {
      assert.ok(Number.isFinite(c.ax) && Number.isFinite(c.ay), 'âncora ax/ay em ' + tag);
    }
    const pts = DL.poseAcadPontos(pose, dir, L);
    assert.ok(pts, 'pontos ' + tag);
    const lista = [].concat(pts.maos || [], pts.pe ? [pts.pe] : [], pts.joelho ? [pts.joelho] : []);
    assert.ok(lista.length > 0, 'algum ponto de contato em ' + tag);
    for (const p of lista) assert.ok(Number.isFinite(p[0]) && Number.isFinite(p[1]), 'ponto finito em ' + tag);
  }
  const s1 = DL.charFrame(base, 'right', 'supino1');
  assert.ok(Number.isFinite(s1.ax) && Number.isFinite(s1.ay), 'supino1 tem ax/ay');
  assert.ok(Array.isArray(DL.poseAcadPontos('rosca2', 'down', base).maos), 'rosca2 tem mãos');
  assert.equal(DL.poseAcadPontos('pose-inexistente', 'down', base), null);
  h.map.leave(h.game);
});

test('jogador com look personalizado completa as cinco séries', () => {
  const h = setup();
  h.player.look = Object.assign({}, h.DL.LOOKS.player, { body: 'f', outerwear: 'college', shirtAccent: '#ffffff' });
  for (const id of ['EXTENSORA', 'FLEXORA', 'SUPINO', 'AGACHAMENTO', 'HALTERES']) {
    const e = h.world.byId['PRACA-ACAD-' + id], r = serie(h, e);
    fimOk(h, e, r, id + ' (look f)');
  }
  h.map.leave(h.game);
});

// bug: o boneco ficava numa direção e o aparelho (eixos do mundo, na diagonal da tela) em outra
test('alinhamento: direção do boneco casa com o aparelho em extensora, agachamento, remada e supino', () => {
  const casos = { EXTENSORA: ['right', 3], AGACHAMENTO: ['down', 0], REMADA: ['right', 3] };
  for (const [id, [dir, z]] of Object.entries(casos)) {
    const h = setup(), e = h.world.byId['PRACA-ACAD-' + id];
    const r = serie(h, e);
    assert.ok(r.amostras.length > 0, id + ' tem amostras');
    for (const a of r.amostras) { assert.equal(a.dir, dir, id + ' direção'); assert.equal(a.z, z, id + ' altura'); }
    fimOk(h, e, r, id);
    assert.equal(h.DL.PracaAcademia.direcao(e.id), dir, id + ': remotos usam a mesma direção');
    h.map.leave(h.game);
  }
  // remada: sentada no carrinho, alternando braços estendidos e puxada
  const h = setup(), e = h.world.byId['PRACA-ACAD-REMADA'];
  const r = serie(h, e);
  assert.deepEqual([...new Set(r.seq)].sort(), ['sitB', 'sitR']);
  for (const a of r.amostras) near(a.y / 16, e.ty + 0.5, 'remada y no assento');
  // supino segue com o quadro deitado ao longo do banco (y) e a direção da face do aparelho
  assert.equal(h.DL.PracaAcademia.direcao('PRACA-ACAD-SUPINO'), 'down');
  h.map.leave(h.game);
});

test('alinhamento: rack de agachamento desenhado na horizontal da tela, com montantes dos dois lados do boneco', () => {
  const h = setup(), { DL } = h, e = h.world.byId['PRACA-ACAD-AGACHAMENTO'];
  const k = DL.isoKit, polys = [], pOrig = k.poly;
  k.poly = (g, pts, ...rest) => { polys.push(pts); return pOrig(g, pts, ...rest); };
  for (const it of h.world.items) if (it.id === e.id && it.drawIso) it.drawIso(h.drawing, h.scene, it, 0);
  k.poly = pOrig;
  assert.ok(polys.length >= 4, 'rack desenhado (' + polys.length + ' polígonos)');
  const px = (e.tx + 0.5) * 16, py = (e.ty + 0.4) * 16, X0 = px - py, Y0 = (px + py) / 2;
  const X = polys.flat().map(p => p[0] - p[1] - X0), Y = polys.flat().map(p => (p[0] + p[1]) / 2 - Y0);
  assert.ok(Math.min(...X) <= -8 && Math.max(...X) >= 8, 'montantes à esquerda e à direita na tela');
  assert.ok(Math.max(...Y.map(Math.abs)) <= 2, 'rack não sai na diagonal (base em ±2px de profundidade)');
  h.map.leave(h.game);
});

test('direção original do jogador é restaurada ao concluir a série e ao sair no meio dela', () => {
  for (const id of ['EXTENSORA', 'AGACHAMENTO', 'REMADA']) {
    const h = setup(), e = h.world.byId['PRACA-ACAD-' + id];
    h.move(e.ix / 16, e.iy / 16); h.tick(); h.player.dir = 'left';
    const r = serie(h, e);
    assert.ok(r.amostras.every(a => a.dir !== 'left'), id + ' muda a direção durante a série');
    assert.equal(h.player.dir, 'left', id + ' restaura a direção ao concluir');
    h.map.leave(h.game);

    const h2 = setup(), e2 = h2.world.byId['PRACA-ACAD-' + id];
    h2.move(e2.ix / 16, e2.iy / 16); h2.tick(); h2.player.dir = 'up';
    h2.map.use(h2.game, e2); h2.tick(0.2);
    assert.notEqual(h2.player.dir, 'up', id + ' virou no aparelho');
    h2.map.leave(h2.game);
    assert.equal(h2.player.dir, 'up', id + ' restaura a direção ao sair no meio');
  }
});
