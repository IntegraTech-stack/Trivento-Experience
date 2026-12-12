/* node tests/map-collisions.test.cjs — Auditoria e testes de colisão nos mapas */
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, 'assets/js', file), 'utf8');

function criarContexto() {
  const drawing = new Proxy({}, { get: () => () => {} });
  const DL = {
    T: 16,
    R() {},
    shade: (c) => c,
    hash: () => 0.5,
    itemGeom() {},
    makeSheet: () => ({}),
    drawItem() {},
    renderFloor: () => ({}),
    FLOORS: {},
    SOLID_TILES: {},
    Arte: new Proxy({}, { get: () => () => new Proxy({}, { get: () => () => {} }) }),
    Pecas: new Proxy({}, { get: () => () => {} }),
    Praca: { arte: new Proxy({}, { get: () => () => {} }) },
    mk: () => ({ getContext: () => drawing }),
  };
  const ctx = vm.createContext({
    window: { DL, addEventListener() {} },
    document: {
      getElementById: () => null,
      createElement: () => ({ getContext: () => drawing }),
    },
    localStorage: { getItem: () => null },
    performance: { now: () => 1000 },
    console,
  });
  for (const file of ['engine/world.js', 'engine/scene.js', 'maps/faculdade.js']) {
    vm.runInContext(read(file), ctx, { filename: file });
  }
  return { DL, ctx };
}

// 1. Faculdade: plantas decorativas, violão e itens de parede não bloqueiam; móveis e paredes bloqueiam
{
  const { DL } = criarContexto();
  DL.Scene.prototype.resize = function () {};
  const world = DL.buildMap(DL.MAPS.faculdade);
  const scene = new DL.Scene({ getContext: () => ({}) }, { world });
  DL.FacKit.prepararSalas({ world, scene });

  for (const kind of ['planta-alta', 'plantinha', 'violao', 'extintor', 'interruptor', 'placa']) {
    const items = world.items.filter((e) => e.kind === kind);
    assert(items.length > 0, 'faculdade deve conter ' + kind);
    for (const e of items) {
      assert.equal(e.solid, false, kind + ' não deve bloquear o jogador');
    }
  }

  // Caminhar sobre plantinha (tx: 5, ty: 16) e planta-alta livremente
  const plantinha = world.items.find((e) => e.kind === 'plantinha');
  assert.equal(scene.hits(plantinha.px + 8, plantinha.py + 8), false, 'plantinha não bloqueia passagem');

  // Móveis e paredes continuam sólidos (BEBEDOURO usa hitbox fina proporcional 12x8)
  const bebedouro = world.byId.BEBEDOURO;
  assert.equal(bebedouro.solid, true, 'bebedouro continua sólido');
  assert.equal(bebedouro._colisao, 'fina', 'bebedouro usa hitbox fina');
  assert.equal(scene.hits(bebedouro.px + 8, bebedouro.py + 8), true, 'bebedouro bloqueia no centro');
  const col = scene.colisaoEm(bebedouro.px + 8, bebedouro.py + 8);
  assert(col && col.id === 'BEBEDOURO', 'colisaoEm identifica BEBEDOURO');
  assert(scene.colisoes().some((c) => c.id === 'BEBEDOURO' && c.tipo === 'fina'), 'scene.colisoes expõe hitbox fina');

  // Deslizamento diagonal em quina de parede
  const wall = world.items.find((e) => e.kind === 'parede-corredor');
  const actor = { x: wall.px - 6, y: wall.py + 8, vx: 0, vy: 0 };
  scene.moveActor(actor, 2, 2);
  assert(actor.y > wall.py + 8, 'deslizamento preserva eixo livre ao encostar na parede');
}

// 2. Verificação estática de decoração não-bloqueante e hitboxes finas nos mapas
{
  const ruaSrc = read('maps/rua.js');
  assert(!/obj\('rua-vaso'[^)]*\{\s*isoH:\s*30\s*\}/.test(ruaSrc), 'todos os rua-vaso devem ter solid: false');
  assert(/obj\('rua-poste'[^)]*hit:\s*caixa/.test(ruaSrc), 'rua-poste deve usar hitbox fina');
  assert(/obj\('rua-arvore'[^)]*hit:\s*caixa/.test(ruaSrc), 'rua-arvore deve usar hitbox fina');

  const pracaSrc = read('maps/praca.js');
  assert(/kind:\s*'praca-lixeira'[^}]*hit:\s*caixa/.test(pracaSrc), 'praca-lixeira deve usar hitbox fina');
  assert(/kind:\s*'praca-lampiao'[^}]*hit:\s*caixa/.test(pracaSrc), 'praca-lampiao deve usar hitbox fina');
  assert(/kind:\s*'praca-arvore'[^}]*hit:\s*caixa/.test(pracaSrc), 'praca-arvore deve usar hitbox fina');

  const salasSrc = read('maps/faculdade-salas.js');
  assert(!/kind:\s*'planta-coord'[^}]*solid:\s*true/.test(salasSrc), 'planta-coord não deve ser solid: true');

  const aeroSrc = read('maps/aeroporto.js');
  assert(!/id:\s*'PLANTA-'\s*\+\s*i[^}]*solid:\s*true/.test(aeroSrc), 'PLANTA-* do aeroporto não devem ser solid: true');
}

// Confins and DataLab: exercise the real object factories, keeping structural solids.
{
  const { DL, ctx } = criarContexto();
  for (const file of ['maps/confins-entrada-arte.js', 'maps/confins-entrada.js', 'maps/datalab-arte.js', 'maps/datalab-sala.js']) {
    vm.runInContext(read(file), ctx, { filename: file });
  }
  const world = DL.buildMap(DL.MAPS['confins-entrada']);
  const scene = Object.assign(Object.create(DL.Scene.prototype), { world });
  for (const art of ['coluna', 'posteN', 'posteS', 'banco', 'lixeira', 'carrinhos', 'canteiro', 'placaPedestre']) {
    const items = world.items.filter((e) => e.arte === art);
    assert.ok(items.length, art + ' exists');
    for (const e of items) {
      assert.equal(e._colisao, 'fina', art + ' has a physical base');
      const r = e.hit;
      assert.equal(scene.hits((r[0] + r[2]) / 2, (r[1] + r[3]) / 2 + 2), true, art + ' stays solid');
    }
  }
  const pots = world.items.filter((e) => e.arte === 'vaso');
  assert.equal(pots.length, 7);
  assert.ok(pots.every((e) => e.solid === false));
  const data = DL.DCSala.itens();
  const dataWorld = DL.buildMap({ id: 'datalab-test', tiles: DL.DCSala.tiles, items: data });
  const plants = dataWorld.items.filter((e) => e.kind === 'plant');
  assert.equal(plants.length, 4);
  const dataScene = Object.assign(Object.create(DL.Scene.prototype), { world: dataWorld });
  for (const e of plants) {
    assert.equal(e.solid, false);
    assert.equal(dataScene.hits(e.px + 8, e.py + 8), false, 'DataLab plants leave their floor clear');
  }
}

console.log('map-collisions.test.cjs: OK');
