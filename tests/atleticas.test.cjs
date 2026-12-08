'use strict';
// Atléticas: catálogo, camisa no boneco, filiação (offline e na conta) e o espaço na Praça Jovem.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const noop = () => {};
const drawing = new Proxy({}, { get(target, key) {
  if (key in target) return target[key];
  if (key === 'createRadialGradient' || key === 'createLinearGradient') return () => ({ addColorStop: noop });
  if (key === 'measureText') return (s) => ({ width: String(s).length * 6 });
  return noop;
} });
const element = { classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
  querySelector() { return element; }, textContent: '', innerHTML: '', addEventListener: noop };
const canvas = () => ({ width: 960, height: 540, getContext: () => drawing });
const flush = async () => { await new Promise(setImmediate); await new Promise((r) => setTimeout(r, 0)); };

function contexto({ supa, cache } = {}) {
  const storage = new Map(cache ? [['trivento-atletica', JSON.stringify(cache)]] : []);
  const DL = supa ? { Supa: supa } : {};
  const ctx = vm.createContext({ window: { DL, addEventListener: noop },
    document: { createElement: canvas, getElementById: () => element, body: element },
    localStorage: { getItem: (k) => (storage.has(k) ? storage.get(k) : null), setItem: (k, v) => storage.set(k, String(v)), removeItem: (k) => storage.delete(k) },
    console, performance: { now: () => 0 }, setTimeout, clearTimeout });
  return { ctx, DL, storage, load: (files) => { for (const f of files) vm.runInContext(read('assets/js/' + f), ctx, { filename: f }); } };
}

(async () => {
  /* 1. catálogo e arte */
  {
    const { DL, load } = contexto();
    load(['engine/sprites.js', 'maps/arte.js', 'atleticas.js']);
    const A = DL.Atleticas, lista = A.lista();
    assert.ok(lista.length >= 2, 'há atléticas para escolher');
    assert.equal(new Set(lista.map((a) => a.id)).size, lista.length, 'ids únicos');
    const hex = /^#[0-9a-f]{6}$/i;
    for (const a of lista) {
      assert.match(a.id, /^[a-z0-9-]{2,24}$/);
      assert.ok(a.nome && a.mascote && a.lema && a.completo.startsWith('Atlética '));
      for (const c of Object.values(a.cores).concat(Object.values(a.camisa), Object.values(a.paleta))) assert.match(c, hex, a.id + ': cor ' + c);
      assert.equal(a.emblema.length, A.arte.EMB_H, a.id + ': altura do mascote');
      for (const row of a.emblema) {
        assert.equal(row.length, A.arte.EMB_W, a.id + ': largura do mascote');
        for (const ch of row) assert.ok(ch === '.' || a.paleta[ch], a.id + ': cor "' + ch + '" na paleta');
      }
      A.arte.bandeira(drawing, a.id, 0, 0, 23, 27);
      A.arte.desenharCamisa(canvas(), a.id, { lado: 'frente', numero: 7 });
      A.arte.desenharCamisa(canvas(), a.id, { lado: 'costas', numero: 99, apelido: 'Teste' });
    }
    assert.ok(Object.isFrozen(lista) && lista.every(Object.isFrozen), 'catálogo imutável');

    /* 2. validação (o mesmo normalizar sanitiza o Presence dos outros jogadores) */
    for (const ruim of [null, {}, { atletica: '<script>' }, { atletica: '__proto__', camisa: true }, { atletica: 42 }, { camisa: true }])
      assert.deepEqual({ ...A.normalizar(ruim) }, { atletica: null, camisa: false });
    assert.deepEqual({ ...A.normalizar({ atletica: lista[0].id, camisa: 'true' }) }, { atletica: lista[0].id, camisa: false }, 'camisa só com true de verdade');
    assert.deepEqual({ ...A.normalizar({ atletica: lista[1].id, camisa: true }) }, { atletica: lista[1].id, camisa: true });

    /* 3. a camisa no boneco */
    const base = Object.freeze({ skin: '#e0ac7e', hair: '#2a1c16', hairStyle: 'short', shirt: '#7c3aed', pants: '#1f2430', shoes: '#eceff3', badge: '#ffffff', lanyard: '#ffffff', vest: '#000000' });
    const v = A.vestir(base, lista[0].id, 23);
    assert.equal(v, A.vestir(base, lista[0].id, 23), 'mesmo objeto de visual (a folha de sprites é reaproveitada)');
    assert.notEqual(v, A.vestir(base, lista[0].id, 24));
    assert.ok(Object.isFrozen(v) && v.camisa && v.camisa.n === 23);
    assert.equal(v.shirt, lista[0].camisa.cor);
    assert.equal(v.badge, null); assert.equal(v.vest, null); assert.equal(v.lanyard, null);
    assert.equal(A.vestir(base, 'nao-existe', 5), base, 'atlética inválida não muda o visual');
    for (const a of lista) for (const n of [1, 7, 10, 99]) {
      const sh = DL.makeSheet(A.vestir(base, a.id, n));
      assert.ok(sh.down.idle && sh.up.idle && sh.left.walk.length === 4);
      for (const pose of ['sitR', 'reach', 'wave', 'danceA', 'talk']) for (const dir of ['down', 'up', 'right']) DL.charFrame(A.vestir(base, a.id, n), dir, pose, false);
    }
    for (const id of ['a', 'abc', '0f8fad5b-d9cb-469f-a165-70867728950e']) {
      const n = A.numero(id);
      assert.ok(Number.isInteger(n) && n >= 1 && n <= 99); assert.equal(n, A.numero(id), 'número fixo por conta');
    }
  }

  /* 4. filiação offline (sem Supabase): fica no aparelho */
  {
    const { DL, load, storage } = contexto();
    load(['engine/sprites.js', 'atleticas.js']);
    const A = DL.Atleticas, [a, b] = A.lista();
    await A.pronto;
    assert.deepEqual({ ...A.atual(), numero: 0 }, { atletica: null, camisa: false, numero: 0 });
    let avisos = 0; A.on(() => avisos++);
    await A.filiar(a.id);
    assert.equal(A.atual().atletica, a.id); assert.equal(A.camisaVestida(), a.id, 'ganha a camisa já vestida');
    assert.equal(JSON.parse(storage.get('trivento-atletica')).atletica, a.id);
    await A.vestirCamisa(false);
    assert.equal(A.camisaVestida(), null); assert.equal(A.atual().atletica, a.id, 'guardar a camisa não desfilia');
    await A.filiar(b.id);
    assert.equal(A.atual().atletica, b.id, 'trocar de atlética');
    await A.sair();
    assert.equal(A.atual().atletica, null);
    await assert.rejects(A.vestirCamisa(true), /Filie-se/);
    await assert.rejects(A.filiar('inventada'), /inválida/);
    assert.ok(avisos >= 4);
  }

  /* 5. com conta: user_metadata é a fonte; o cache é preso à conta */
  {
    const calls = [];
    let user = { id: 'u1', user_metadata: { atletica: 'mare', camisa: true } };
    const client = { auth: {
      onAuthStateChange: noop,
      async getSession() { return { data: { session: { user } } }; },
      async updateUser(p) { calls.push(p); user = { ...user, user_metadata: { ...user.user_metadata, ...p.data } }; return { data: { user } }; },
    } };
    const supa = { pronto: Promise.resolve({ client, user }) };
    const { DL, load } = contexto({ supa, cache: { atletica: 'furia', camisa: true, userId: 'outra-conta' } });
    load(['engine/sprites.js', 'atleticas.js']);
    const A = DL.Atleticas;
    await A.pronto; await flush();
    assert.equal(A.atual().atletica, 'mare', 'metadata da conta, não o cache de outra conta');
    assert.equal(A.atual().numero, A.numero('u1'));
    await A.filiar('selva');
    assert.equal(JSON.stringify(calls.at(-1)), JSON.stringify({ data: { atletica: 'selva', camisa: true } }));
    await A.vestirCamisa(false);
    assert.equal(JSON.stringify(calls.at(-1)), JSON.stringify({ data: { atletica: 'selva', camisa: false } }));
    A.carregar({ id: 'u2', user_metadata: {} });
    assert.equal(A.atual().atletica, null, 'outra conta começa sem atlética');
  }

  /* 6. o espaço na Praça Jovem */
  {
    const { DL, load } = contexto();
    load(['engine/sprites.js', 'engine/moveis.js', 'engine/world.js', 'engine/scene.js', 'engine/iso.js', 'engine/npc-navigation.js',
      'maps/arte.js', 'maps/abertura-pecas.js', 'atleticas.js', 'maps/rua-praca.js', 'maps/praca-atleticas.js', 'maps/praca.js']);
    const plaza = DL.MAPS.praca, world = DL.buildMap(plaza), T = 16;
    const ids = ['PRACA-TENDA', 'PRACA-TENDA-FUNDO', 'PRACA-ATLETICAS'].concat(DL.Atleticas.lista().map((a) => 'PRACA-BANDEIRAO-' + a.id));
    for (const id of ids) assert.ok(world.byId[id], id + ' está na praça');
    const scene = Object.assign(Object.create(DL.Scene.prototype), { world, o: {}, drawables: world.items.slice(),
      floor: DL.mk(world.W * T, world.H * T), cam: { x: 0, y: 0 }, canvas: canvas(), S: 1, ox: 0, oy: 0 });
    const player = scene.addPlayer(DL.LOOKS.player, world.spawn.x, world.spawn.y, plaza.spawnDir);
    const toasts = [], game = { world, scene, player, toast: (m) => toasts.push(m) };
    DL.game = game;
    plaza.enter(game);
    for (let i = 0; i < 60; i++) plaza.update(game, 1 / 30);
    plaza.overlay(drawing, scene);
    for (const item of world.items) if (item.drawIso) item.drawIso(drawing, scene, item, 0);
    // o ponto de E da mesa é alcançável a pé desde a entrada
    const seen = new Set(), q = [[Math.floor(world.spawn.x / T), Math.floor(world.spawn.y / T)]];
    for (let i = 0; i < q.length; i++) {
      const [x, y] = q[i], k = y * world.W + x;
      if (x < 0 || y < 0 || x >= world.W || y >= world.H || world.solid[k] || seen.has(k)) continue;
      seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    const mesa = world.byId['PRACA-ATLETICAS'];
    assert.ok(seen.has(Math.floor(mesa.iy / T) * world.W + Math.floor(mesa.ix / T)), 'a mesa das atléticas se alcança da entrada');
    for (const a of DL.Atleticas.lista()) {
      const b = world.byId['PRACA-BANDEIRAO-' + a.id], tx = Math.floor(b.ix / T) + 1, ty = Math.floor(b.iy / T);
      assert.ok(seen.has(ty * world.W + tx), 'dá para chegar no bandeirão da ' + a.nome);
    }
    // a fila do futebol (blocos B1-B3 junto ao alambrado) continua livre
    for (const y of [36, 37.5, 39]) assert.ok(seen.has(Math.floor(y) * world.W + 12), 'o bloco da fila do futebol em y=' + y + ' segue livre');
    // E na mesa abre o painel; sem painel carregado, avisa
    assert.equal(plaza.useLabel(game, mesa), 'Filiar-se a uma atlética');
    let abriu = null;
    DL.AtleticasPainel = { abrir: (op) => { abriu = op; } };
    plaza.use(game, mesa);
    assert.deepEqual({ ...abriu }, { foco: null });
    plaza.use(game, world.byId['PRACA-BANDEIRAO-' + DL.Atleticas.lista()[1].id]);
    assert.equal(abriu.foco, DL.Atleticas.lista()[1].id, 'o bandeirão abre o painel naquela atlética');
    await DL.Atleticas.filiar('luar');
    assert.equal(plaza.useLabel(game, mesa), 'Atlética Luar: sua camisa e seu clã');
    DL.PracaAtleticas.festa('luar');
    for (let i = 0; i < 30; i++) plaza.update(game, 1 / 30);
    plaza.leave(game);
  }
  console.log('atleticas: catálogo, arte, camisa no boneco, filiação offline e na conta, espaço na praça OK');
})().catch((e) => { console.error(e); process.exit(1); });
