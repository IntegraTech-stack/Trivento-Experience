'use strict';
// Academia da praça, pacote 2 de animações: leg press, barra fixa, paralelas, bicicleta ergométrica, abdominal
// e torso rotativo, no mesmo padrão procedural do pacote 1 (catálogo em maps/praca-academia.js, quadros em
// engine/sprites.js, aparelho alinhado à direção do boneco, câmera de treino e sincronização online pelo campo 'ac').
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const noop = () => {};

// mesmo harness de tests/praca-academia-animacoes.test.cjs (+ zoom.js, como em praca-academia-camera.test.cjs)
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
    return { style: {}, hidden: false, classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
      appendChild(e) { if (e.id) elements.set(e.id, e); }, append: noop, remove: noop, setAttribute: noop,
      querySelector() { return element(); }, querySelectorAll() { return []; }, textContent: '', innerHTML: '',
      addEventListener(key, fn) { handlers.set(key, fn); }, removeEventListener: noop,
      click() { if (handlers.has('click')) handlers.get('click')({ preventDefault: noop }); },
      width: 960, height: 540, getContext: () => drawing };
  }
  const document = { createElement: element, body: element(), getElementById(id) {
    if (id === 'praca-skate-btn') return elements.get(id) || null;
    if (!elements.has(id)) elements.set(id, element());
    return elements.get(id);
  } };
  const DL = {};
  const context = vm.createContext({ window: { DL, addEventListener: noop }, document, console,
    localStorage: { getItem: () => null, setItem: noop }, performance: { now: () => 0 }, setTimeout, clearTimeout });
  for (const file of ['engine/sprites.js', 'engine/moveis.js', 'engine/world.js', 'engine/scene.js', 'engine/iso.js',
    'engine/npc-navigation.js', 'engine/zoom.js', 'maps/arte.js', 'maps/abertura-pecas.js', 'atleticas.js', 'maps/rua-praca.js',
    'maps/praca-atleticas.js', 'maps/praca-academia.js', 'maps/praca.js', 'maps/rua.js']) {
    vm.runInContext(read('assets/js/' + file), context, { filename: file });
  }
  const map = DL.MAPS.praca, world = DL.buildMap(map);
  const scene = Object.assign(Object.create(DL.Scene.prototype), { world, o: {}, drawables: world.items.slice(),
    floor: DL.mk(world.W * 16, world.H * 16), cam: { x: 0, y: 0 }, canvas: element(), S: 1, ox: 0, oy: 0 });
  const player = scene.addPlayer(DL.LOOKS.player, world.spawn.x, world.spawn.y, map.spawnDir);
  const messages = [];
  const game = { world, scene, player, locked: false, keys: new Set(), toast: (...m) => messages.push(m) };
  DL.game = game; map.enter(game);
  const tick = (dt = 1 / 60) => map.update(game, dt);
  const move = (x, y) => { player.x = x * 16; player.y = y * 16; player.vx = player.vy = 0; const s = DL.Praca.estado.sk; if (s) { s.ultX = player.x; s.ultY = player.y; s.vx = s.vy = 0; } };
  return { DL, map, world, scene, player, game, drawing, messages, tick, move };
}

const near = (a, b, msg, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, msg + ' (' + a + ' ≈ ' + b + ')');

// executa uma série registrando a sequência de poses (sem repetições consecutivas) e as amostras de cada quadro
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
    amostras.push({ x: p.x, y: p.y, z: p.z, dir: p.dir, pose: p.pose, publico: h.DL.PracaAcademia.publico() });
    h.map.overlay(h.drawing, h.scene);
    for (const it of h.world.items) if (it.drawIso && /^PRACA-ACAD-/.test(it.id || '')) it.drawIso(h.drawing, h.scene, it, t);
  }
  return { seq, amostras, t, msgs: h.messages.slice(before).map(m => String(m[0])) };
}

// os 6 aparelhos do pacote 2: família de pose, quadros, ciclo esperado, direção, altura (z fixa ou por pose)
const NOVOS = {
  LEGPRESS: { base: 'legp', n: 3, ciclo: ['legp0', 'legp1', 'legp2', 'legp2', 'legp1'], dir: 'right', z: 3, nome: 'Leg press', reps: 15 },
  BARRA: { base: 'barraf', n: 3, ciclo: ['barraf0', 'barraf1', 'barraf2', 'barraf1'], dir: 'down', zPose: true, nome: 'Barra fixa', reps: 10 },
  PARALELAS: { base: 'paral', n: 3, ciclo: ['paral0', 'paral1', 'paral2', 'paral1'], dir: 'down', zPose: true, nome: 'Paralelas', reps: 12 },
  BICICLETA: { base: 'bike', n: 4, ciclo: ['bike0', 'bike1', 'bike2', 'bike3'], dir: 'right', z: 4, nome: 'Bicicleta ergométrica', reps: 25 },
  ABDOMINAL: { base: 'abdo', n: 3, ciclo: ['abdo0', 'abdo1', 'abdo2', 'abdo1'], z: 1, deitado: true, nome: 'Abdominal', reps: 20 },
  ROTACAO: { base: 'torso', n: 3, ciclo: ['torso0', 'torso1', 'torso0', 'torso2'], dir: 'down', z: 2, nome: 'Torso rotativo', reps: 20 },
};
const quadro = pose => +pose.slice(-1);

test('catálogo: os 6 aparelhos do pacote 2 têm ciclo de 4 a 8 fases, com loop sem salto', () => {
  const h = setup(), A = h.DL.PracaAcademia;
  for (const [id, c] of Object.entries(NOVOS)) {
    const e = h.world.byId['PRACA-ACAD-' + id];
    assert.ok(e, id + ' existe');
    assert.ok(h.map.useLabel(h.game, e), id + ' tem rótulo');
    const r = A.remoto(e.id);
    assert.ok(r, id + ' é aparelho do catálogo');
    // o ciclo do catálogo é o esperado e só usa quadros da família dele
    for (const p of c.ciclo) assert.equal(A.poseValida(e.id, p), true, id + ': ' + p + ' é do exercício');
    assert.ok(c.ciclo.length >= 4 && c.ciclo.length <= 8, id + ': 4 a 8 fases');
    for (let f = 0; f < c.n; f++) assert.ok(c.ciclo.includes(c.base + f), id + ' passa pelo quadro ' + f);
    // loop sem salto: cada fase vai para um quadro vizinho (ou repete na pausa), inclusive a última -> a primeira
    for (let i = 0; i < c.ciclo.length; i++) {
      const a = quadro(c.ciclo[i]), b = quadro(c.ciclo[(i + 1) % c.ciclo.length]);
      const passo = c.base === 'bike' ? Math.min((b - a + 4) % 4, (a - b + 4) % 4) : Math.abs(b - a);
      assert.ok(passo <= 1 || (c.base === 'torso' && a === 0) || (c.base === 'torso' && b === 0),
        id + ': ' + c.ciclo[i] + ' -> ' + c.ciclo[(i + 1) % c.ciclo.length] + ' sem salto');
    }
    // poses legadas e de outros aparelhos não valem mais
    for (const p of ['reach', 'wave', 'sitR', 'walkA', 'supino1', c.base + c.n]) assert.equal(A.poseValida(e.id, p), false, id + ' rejeita ' + p);
  }
  // as estações repetidas da ala nova herdam o exercício novo
  assert.equal(A.poseValida('PRACA-ACAD-BARRA-2', 'barraf2'), true);
  assert.equal(A.poseValida('PRACA-ACAD-PARALELAS-2', 'paral1'), true);
  assert.equal(h.map.useLabel(h.game, h.world.byId['PRACA-ACAD-ROTACAO']), 'Usar torso rotativo');
  h.map.leave(h.game);
});

test('quadros: todas as poses novas desenham com looks diferentes e têm pontos de contato finitos', () => {
  const h = setup(), { DL } = h, base = DL.LOOKS.player;
  const looks = [base, Object.assign({}, base, { body: 'f' }), Object.assign({}, base, { body: 'm', gordinho: true, outerwear: 'puffer' }),
    Object.assign({}, base, { body: 'f', outerwear: 'moletom_capuz', outerwearColor: '#335577', topStyle: 'manga_longa' })];
  for (const L of looks) for (const c of Object.values(NOVOS)) for (let f = 0; f < c.n; f++) for (const dir of ['right', 'left', 'down']) {
    const pose = c.base + f, tag = pose + '/' + dir + '/' + (L.body || '-');
    const q = DL.charFrame(L, dir, pose);
    assert.ok(q, 'quadro ' + tag);
    if (c.deitado) assert.ok(Number.isFinite(q.ax) && Number.isFinite(q.ay), 'deitado traz âncora em ' + tag);
    const pts = DL.poseAcadPontos(pose, dir, L);
    assert.ok(pts, 'pontos ' + tag);
    const lista = [].concat(pts.maos || [], pts.pe ? [pts.pe] : [], pts.joelho ? [pts.joelho] : [], pts.eixo ? [pts.eixo] : []);
    assert.ok(lista.length > 0, 'algum ponto de contato em ' + tag);
    for (const p of lista) assert.ok(Number.isFinite(p[0]) && Number.isFinite(p[1]), 'ponto finito em ' + tag);
  }
  // quadros fora da família não existem (nada de pose inventada passando)
  for (const p of ['bike4', 'legp3', 'torso9', 'abdo', 'barraf-1']) assert.equal(DL.poseAcadPontos(p, 'down', base), null, p);
  assert.equal(DL.gymPose('bike3')[1], 3);
  assert.equal(DL.gymPose('constructor0'), null);
});

// rasterizador mínimo: conta pixels desenhados fora do quadro (personagem cortado) e checa o que sai de charFrame
function rasterDL() {
  function canvas() {
    const c = { width: 0, height: 0, perdidos: 0, px: null,
      prepara() { if (!c.px || c.px.length !== c.width * c.height) c.px = new Array(c.width * c.height).fill(null); },
      getContext() {
        const g = { fillStyle: '#000',
          fillRect(x, y, w, hh) {
            c.prepara();
            for (let j = Math.round(y); j < Math.round(y + hh); j++) for (let i = Math.round(x); i < Math.round(x + w); i++) {
              if (i < 0 || j < 0 || i >= c.width || j >= c.height) { c.perdidos++; continue; }
              c.px[j * c.width + i] = g.fillStyle;
            }
          },
          drawImage(src, ...a) {
            c.prepara(); if (src.prepara) src.prepara();
            let sx = 0, sy = 0, sw = src.width, sh = src.height, dx, dy;
            if (a.length === 2) [dx, dy] = a; else if (a.length === 8) [sx, sy, sw, sh, dx, dy] = a; else return;
            for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) {
              const v = src.px && src.px[(sy + j) * src.width + sx + i];
              if (!v) continue;
              const X = dx + i, Y = dy + j;
              if (X < 0 || Y < 0 || X >= c.width || Y >= c.height) { c.perdidos++; continue; }
              c.px[Y * c.width + X] = v;
            }
          },
          setTransform: noop, translate: noop, scale: noop, beginPath: noop, ellipse: noop, fill: noop,
        };
        // o resto da API do canvas (clearRect, paths...) não pinta pixels de 1 px do personagem: no-op
        return new Proxy(g, { get: (o, key) => (key in o ? o[key] : noop) });
      } };
    return c;
  }
  const criados = [];
  const DL = {};
  const context = vm.createContext({ window: { DL, addEventListener: noop }, console,
    document: { createElement: () => { const c = canvas(); criados.push(c); return c; } } });
  for (const file of ['engine/sprites.js', 'engine/world.js']) vm.runInContext(read('assets/js/' + file), context, { filename: file });
  return { DL, criados };
}

test('nada cortado: nenhum pixel das poses novas sai do quadro (inclusive ao reclinar, contrair e girar)', () => {
  const { DL, criados } = rasterDL();
  const base = DL.LOOKS.player;
  const looks = [base, Object.assign({}, base, { body: 'm', gordinho: true }), Object.assign({}, base, { body: 'f', hairStyle: 'afro' })];
  for (const L of looks) for (const c of Object.values(NOVOS)) for (let f = 0; f < c.n; f++) {
    const dir = c.dir === 'down' ? 'down' : 'right';
    criados.length = 0;
    DL.charFrame(L, dir, c.base + f);
    // [0] = o quadro de drawChar; [1] = o quadro com o deslocamento de linhas (legp, abdo, torso), se houver
    const perdidos = criados.slice(0, 2).reduce((s, q) => s + q.perdidos, 0);
    assert.equal(perdidos, 0, c.base + f + ' (' + (L.hairStyle || L.body || '-') + '): ' + perdidos + ' px fora do quadro');
  }
});

test('cada aparelho novo: série de ~3s, ciclo do catálogo, direção/altura alinhadas, toast e volta ao ponto de uso', () => {
  for (const [id, c] of Object.entries(NOVOS)) {
    const h = setup(), e = h.world.byId['PRACA-ACAD-' + id], A = h.DL.PracaAcademia;
    const r = serie(h, e);
    assert.ok(r.amostras.length > 0, id + ' tem amostras');
    // a sequência segue o ciclo do catálogo a partir do primeiro quadro
    const ciclo = c.ciclo.filter((p, i) => p !== c.ciclo[(i + c.ciclo.length - 1) % c.ciclo.length]);
    r.seq.forEach((p, i) => assert.equal(p, ciclo[i % ciclo.length], id + ' fase ' + i + ': ' + r.seq.join(',')));
    assert.ok(r.seq.length >= ciclo.length, id + ' completa ao menos um ciclo (' + r.seq.join(',') + ')');
    const dirCat = A.direcao(e.id);
    for (const a of r.amostras) {
      if (c.dir) assert.equal(a.dir, c.dir, id + ' direção');
      assert.equal(a.dir, dirCat, id + ': remotos usam a mesma direção do local');
      if (c.zPose) assert.ok(a.z > 0, id + ' fora do chão');
      else assert.equal(a.z, c.z, id + ' altura do assento');
      assert.equal(a.publico, e.id, id + ' publica o aparelho durante a série');
    }
    assert.equal(h.game.locked, false, id + ' devolve o controle');
    assert.ok(r.t >= 2.5 && r.t <= 3.6, id + ' dura ~3s (' + r.t.toFixed(2) + 's)');
    assert.equal(h.player.pose, null, id + ' limpa a pose');
    assert.equal(h.player.z, 0, id + ' volta ao chão');
    near(h.player.x, e.ix, id + ' volta ao x de uso'); near(h.player.y, e.iy, id + ' volta ao y de uso');
    assert.ok(!h.scene.hits(h.player.x, h.player.y), id + ' termina em piso livre');
    assert.equal(A.publico(), null, id + ' para de publicar ao terminar');
    const rx = new RegExp(c.nome + ': ' + c.reps + ' repeti');
    assert.ok(r.msgs.some(m => rx.test(m)), id + ' toast: ' + r.msgs.join(' | '));
    h.map.leave(h.game);
  }
});

test('barra fixa e paralelas: as mãos ficam paradas na barra enquanto o corpo sobe e desce', () => {
  const alturas = { BARRA: 29, PARALELAS: 18 };
  for (const id of Object.keys(alturas)) {
    const h = setup(), e = h.world.byId['PRACA-ACAD-' + id], r = serie(h, e);
    const zs = new Set();
    for (const a of r.amostras) {
      const pts = h.DL.poseAcadPontos(a.pose, a.dir, h.player.look);
      for (const m of pts.maos) near(a.z - m[1], alturas[id], id + ' ' + a.pose + ': mão na altura da barra', 0.6);
      zs.add(a.z);
      // de pé dentro do aparelho, no meio do tile (barra/paralelas desenhadas em volta)
      near(a.x, (e.tx + 0.5) * 16, id + ' x'); near(a.y, (e.ty + 0.5) * 16, id + ' y');
    }
    assert.ok(zs.size >= 3, id + ' sobe e desce (' + [...zs].join(',') + ')');
    h.map.leave(h.game);
  }
});

test('aparelhos desenhados alinhados à tela em volta do corpo (barra fixa, paralelas, leg press, bicicleta)', () => {
  const casos = { BARRA: ['emPe', 10], PARALELAS: ['emPe', 4], LEGPRESS: ['assento', 8], BICICLETA: ['assento', 8] };
  for (const [id, [ref, alcance]] of Object.entries(casos)) {
    const h = setup(), k = h.DL.isoKit;
    const e = h.world.byId['PRACA-ACAD-' + id], polys = [], pOrig = k.poly;
    k.poly = (g, pts, ...rest) => { polys.push(pts); return pOrig(g, pts, ...rest); };
    for (const it of h.world.items) if (it.id === e.id && it.drawIso) it.drawIso(h.drawing, h.scene, it, 0);
    k.poly = pOrig;
    assert.ok(polys.length >= 4, id + ' desenhado (' + polys.length + ' polígonos)');
    // origem do referencial: onde o corpo fica (o mesmo dx/dy de usa())
    h.move(e.ix / 16, e.iy / 16); h.tick(); h.map.use(h.game, e); h.tick();
    const px = h.player.x, py = h.player.y, X0 = px - py;
    const X = polys.flat().map(p => p[0] - p[1] - X0);
    assert.ok(Math.min(...X) <= -alcance || Math.max(...X) >= alcance, id + ' tem partes dos lados do corpo na tela');
    if (ref === 'emPe') assert.ok(Math.min(...X) <= -alcance && Math.max(...X) >= alcance, id + ' simétrico dos dois lados (' + Math.min(...X) + '..' + Math.max(...X) + ')');
    h.map.leave(h.game);
  }
});

test('câmera de treino aproxima nos 6 aparelhos novos e volta ao zoom anterior no fim', () => {
  for (const id of Object.keys(NOVOS)) {
    const h = setup(), e = h.world.byId['PRACA-ACAD-' + id], z = h.DL.zoom;
    assert.ok(z && h.DL.Zoom, 'zoom.js carregado');
    assert.equal(z.alvo, 1, id + ': zoom normal antes');
    h.move(e.ix / 16, e.iy / 16); h.tick(); h.map.use(h.game, e);
    assert.equal(z.alvo, 2, id + ': aproxima ao começar');
    let t = 0; while (h.game.locked && t < 10) { h.tick(0.05); t += 0.05; }
    assert.equal(h.game.locked, false, id + ': série terminou');
    assert.equal(z.alvo, 1, id + ': volta ao zoom anterior');
    h.map.leave(h.game);
  }
});

test('sair no meio da série (barra, leg press, abdominal) devolve posição, altura e direção', () => {
  for (const id of ['BARRA', 'LEGPRESS', 'ABDOMINAL']) {
    const h = setup(), e = h.world.byId['PRACA-ACAD-' + id];
    h.move(e.ix / 16, e.iy / 16); h.tick(); h.player.dir = 'up';
    h.map.use(h.game, e); h.tick(0.4);
    assert.ok(h.player.pose, id + ' em série');
    h.map.leave(h.game);
    assert.equal(h.game.locked, false); assert.equal(h.player.pose, null); assert.equal(h.player.z, 0);
    assert.equal(h.player.dir, 'up', id + ' restaura a direção');
    near(h.player.x, e.ix, id + ' x'); near(h.player.y, e.iy, id + ' y');
  }
});

/* ---------- online: o pacote 'pos' leva o aparelho (ac) e a pose passa pela validação do catálogo ---------- */
async function setupRede() {
  let now = 10000;
  const channels = [];
  const client = { channel() {
    const handlers = {};
    const c = { sent: [], state: {}, on(type, filter, fn) { handlers[type + ':' + filter.event] = fn; return c; },
      subscribe(fn) { c.status = fn; }, track: () => Promise.resolve(), send(p) { c.sent.push(p); return Promise.resolve('ok'); },
      presenceState: () => c.state, fire(type, event, p) { handlers[type + ':' + event](p); } };
    channels.push(c); return c;
  }, removeChannel: () => Promise.resolve('ok') };
  const DL = { T: 16, makeSheet: () => ({}), renderFloor: () => ({}), LOOKS: { player: {} },
    Supa: { pronto: Promise.resolve({ client, user: { id: 'local' } }) } };
  const context = vm.createContext({ window: { DL, addEventListener() {} }, console,
    Date: { now: () => now }, performance: { now: () => now }, setInterval: () => 1, clearInterval() {} });
  for (const file of ['maps/praca-academia.js', 'online/realtimeManager.js', 'engine/scene.js', 'online/jogadores-remotos.js'])
    vm.runInContext(read('assets/js/' + file), context, { filename: file });
  const R = DL.Online.Realtime;
  await R.entrar('praca');
  const c = channels.at(-1); c.status('SUBSCRIBED');
  c.state = { local: [{ apelido: 'Eu', look: 'player', papel: 'jogador', desde: 1 }], peer: [{ apelido: 'Amigo', look: 'player', papel: 'jogador', desde: 2 }] };
  c.fire('presence', 'sync');
  DL.Scene.prototype.resize = function () {};
  const scene = new DL.Scene({ getContext: () => ({}) }, { world: { id: 'praca', W: 40, H: 60, items: [] } });
  DL.Online.Remotos.conectar(scene);
  let seq = 0;
  const receive = (extra = {}) => c.fire('broadcast', 'pos', { payload: { id: 'peer', x: 320, y: 320, z: 3, dir: 'left', moving: false, t: ++seq, ...extra } });
  return { DL, R, scene, receive, advance: dt => now += dt, sent: () => c.sent.filter(p => p.event === 'pos'),
    update: () => DL.Online.Remotos.update(scene, 1 / 60) };
}

test('online: remoto treinando nos aparelhos novos recebe pose, altura e direção do catálogo', async () => {
  const h = await setupRede();
  const casos = [['LEGPRESS', 'legp1', 3, 'right', true], ['BARRA', 'barraf2', 14, 'down', false], ['PARALELAS', 'paral1', 9, 'down', false],
    ['BICICLETA', 'bike3', 4, 'right', true], ['ROTACAO', 'torso2', 2, 'down', true], ['ABDOMINAL', 'abdo1', 1, null, true]];
  for (const [id, pose, z, dir, sentado] of casos) {
    h.receive({ ac: 'PRACA-ACAD-' + id, pose, z, dir: 'up' }); h.advance(200); h.update();
    const a = h.scene.remoteActors[0];
    assert.equal(a.treino, 'PRACA-ACAD-' + id, id + ' aparelho');
    assert.equal(a.pose, pose, id + ' pose');
    assert.equal(a.z, z, id + ' altura');
    if (dir) assert.equal(a.dir, dir, id + ' direção do catálogo, não a do pacote');
    assert.equal(a.noShadow, sentado, id + (sentado ? ' sentado/deitado sem sombra' : ' pendurado com sombra'));
    // pose de outro exercício é descartada
    h.receive({ ac: 'PRACA-ACAD-' + id, pose: 'supino1', z }); h.advance(200); h.update();
    assert.equal(a.pose, null, id + ' descarta pose alheia');
  }
  h.receive({ ac: null, pose: null, z: 0 }); h.advance(200); h.update();
  const a = h.scene.remoteActors[0];
  assert.equal(a.treino, null); assert.equal(a.pose, null); assert.equal(a.z, 0);
});

test('online: publica o aparelho novo e a pose dele; ao terminar manda ac null', async () => {
  const h = await setupRede(), A = h.DL.PracaAcademia;
  let treino = 'PRACA-ACAD-BICICLETA';
  A.publico = () => treino;
  h.R.publicarPosicao({ x: 320, y: 320, z: 4, pose: 'bike2', dir: 'right', moving: false });
  let p = h.sent().at(-1).payload;
  assert.equal(p.ac, 'PRACA-ACAD-BICICLETA'); assert.equal(p.pose, 'bike2');
  treino = null; h.advance(500);
  h.R.publicarPosicao({ x: 320, y: 320, z: 0, pose: null, dir: 'right', moving: false });
  p = h.sent().at(-1).payload;
  assert.equal(p.ac, null);
});
