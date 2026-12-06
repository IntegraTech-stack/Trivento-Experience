/* node tests/save-integracao.test.cjs — Integração do auto-save e auto-load (game.js e main.js) */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.join(__dirname, '..');
const gameCodigo = fs.readFileSync(path.join(raiz, 'assets/js/game.js'), 'utf8');
const mainCodigo = fs.readFileSync(path.join(raiz, 'assets/js/main.js'), 'utf8');

function montarGame({ saveApi } = {}) {
  const winListeners = new Map();
  const docListeners = new Map();
  const salvaCalls = [];
  const salvaAgoraCalls = [];
  const realtimeEntrar = [];
  let onlinePermitido = true;

  class FakeScene {
    constructor(canvas, opts) {
      this.canvas = canvas;
      this.o = opts || {};
      this.cam = { x: 0, y: 0 };
      this.t = 0;
    }
    stop() {}
    start() {}
    resize() {}
    screenDir(ix, iy) { return { x: ix, y: iy }; }
    moveActor(p, dx, dy) { p.x += dx; p.y += dy; }
    addPlayer(_look, x, y, dir) { return { x, y, dir, vx: 0, vy: 0, dist: 0, moving: false }; }
  }

  const DL = {
    T: 16,
    LOOKS: { player: {} },
    Scene: FakeScene,
    buildMap: (def) => ({ spawn: def.spawn || { x: 80, y: 96 }, portals: [], items: [] }),
    MAPS: {
      aeroporto: { id: 'aeroporto', name: 'Aeroporto', spawn: { x: 32, y: 32 }, spawnDir: 'down' },
      faculdade: { id: 'faculdade', name: 'Faculdade', spawn: { x: 100, y: 120 }, spawnDir: 'up' },
      rua: { id: 'rua', name: 'Rua', spawn: { x: 200, y: 220 }, spawnDir: 'right' },
      lago: { id: 'lago', name: 'Lago', spawn: { x: 300, y: 320 }, spawnDir: 'right' },
      datalab: { id: 'datalab', name: 'DataLab', spawn: { x: 400, y: 420 }, spawnDir: 'left' },
    },
    Online: {
      Realtime: {
        permitido: (id) => onlinePermitido && ['faculdade', 'rua', 'lago', 'datalab'].includes(id),
        entrar: (id) => realtimeEntrar.push(id),
        sair: () => {},
        publicarPosicao: () => {},
      },
    },
    Save: saveApi || {
      salva: (e) => { salvaCalls.push(e); return Promise.resolve(e); },
      salvaAgora: (e) => { salvaAgoraCalls.push(e); return e; },
    },
  };

  const fakeEl = {
    className: '',
    textContent: '',
    innerHTML: '',
    hidden: false,
    classList: { toggle() {}, add() {}, remove() {} },
    setAttribute() {},
    addEventListener() {},
    querySelector: () => null,
    querySelectorAll: () => [],
  };

  const windowObj = {
    DL,
    innerWidth: 1280,
    innerHeight: 720,
    MutationObserver: class { observe() {} },
    addEventListener(ev, fn) {
      if (!winListeners.has(ev)) winListeners.set(ev, []);
      winListeners.get(ev).push(fn);
    },
  };
  const documentObj = {
    title: '',
    hidden: false,
    documentElement: {},
    body: { classList: { contains: () => false, toggle() {}, add() {}, remove() {} } },
    getElementById: () => fakeEl,
    querySelector: () => null,
    addEventListener(ev, fn) {
      if (!docListeners.has(ev)) docListeners.set(ev, []);
      docListeners.get(ev).push(fn);
    },
  };

  vm.runInNewContext(gameCodigo, {
    window: windowObj,
    document: documentObj,
    performance: { now: () => 0 },
    requestAnimationFrame: () => 0,
    setTimeout,
    clearTimeout,
    console,
  }, { filename: 'game.js' });

  return {
    DL,
    salvaCalls,
    salvaAgoraCalls,
    realtimeEntrar,
    dispararWindow(ev) {
      for (const fn of (winListeners.get(ev) || [])) fn({});
    },
  };
}

function rodarMain({ search = '', menuAberto = false, supaPronto = null, localSave = null, remoteSave = null } = {}) {
  const loaded = [];
  const restored = [];
  let menuAbriu = 0;

  const DL = {
    MAPS: {
      aeroporto: { id: 'aeroporto' },
      faculdade: { id: 'faculdade' },
      rua: { id: 'rua' },
      lago: { id: 'lago' },
      datalab: { id: 'datalab' },
    },
    Menu: {
      abrir() { menuAbriu++; },
      get aberto() { return menuAberto; },
    },
    Supa: supaPronto !== undefined ? { pronto: supaPronto } : undefined,
    Save: {
      local: () => localSave,
      carrega: () => Promise.resolve(remoteSave),
    },
    game: {
      map: null,
      loadMap(id) {
        this.map = DL.MAPS[id];
        loaded.push(id);
      },
      restaurarSave(save) {
        if (!save || !save.intro_concluida || !DL.MAPS[save.mapa]) return false;
        this.map = DL.MAPS[save.mapa];
        restored.push(save);
        return true;
      },
    },
  };

  const ctx = {
    window: { DL },
    DL,
    location: { search },
    URLSearchParams,
    requestAnimationFrame: (fn) => fn(),
    setTimeout: (fn) => fn(),
    Promise,
    Set,
  };

  vm.runInNewContext(mainCodigo, ctx, { filename: 'main.js' });
  return { DL, loaded, restored, getMenuAbriu: () => menuAbriu };
}

let ok = 0;
async function testar(nome, fn) {
  await fn();
  ok++;
  console.log('ok -', nome);
}

const plain = (v) => JSON.parse(JSON.stringify(v));

(async () => {
  await testar('auto-save salva ao entrar em aeroporto/faculdade/rua/lago/datalab e respeita saveLiberado, Menu.aberto e semSave', async () => {
    const env = montarGame();
    env.DL.game.saveLiberado = false;
    env.DL.game.loadMap('aeroporto');
    assert.strictEqual(env.salvaCalls.length, 0, 'nao salva com saveLiberado=false no boot');

    env.DL.game.saveLiberado = true;
    env.DL.Menu = { aberto: true };
    env.DL.game.loadMap('aeroporto');
    assert.strictEqual(env.salvaCalls.length, 0, 'nao salva enquanto Menu.aberto=true');

    env.DL.Menu.aberto = false;
    env.DL.game.loadMap('aeroporto');
    assert.strictEqual(env.salvaCalls.length, 1);
    assert.deepStrictEqual(plain(env.salvaCalls[0]), { mapa: 'aeroporto', x: 32, y: 32, direcao: 'down' });

    env.DL.game.semSave = true;
    env.DL.game.loadMap('faculdade');
    assert.strictEqual(env.salvaCalls.length, 1, 'semSave impede gravacao no reset');
    env.DL.game.semSave = false;

    env.DL.game.loadMap('faculdade');
    assert.strictEqual(env.salvaCalls.length, 2);
    assert.deepStrictEqual(plain(env.salvaCalls[1]), { mapa: 'faculdade', x: 100, y: 120, direcao: 'up' });

    env.DL.game.loadMap('datalab');
    assert.strictEqual(env.salvaCalls.length, 3);
    assert.deepStrictEqual(plain(env.salvaCalls[2]), { mapa: 'datalab', x: 400, y: 420, direcao: 'left' });
  });

  await testar('timer de 5s salva somente se a posicao mudou', async () => {
    const env = montarGame();
    env.DL.game.loadMap('rua');
    assert.strictEqual(env.salvaCalls.length, 1);

    // 5s parado -> nao salva de novo
    env.DL.game.step(5.1);
    assert.strictEqual(env.salvaCalls.length, 1);

    // Move e passa 5s -> salva nova posicao
    env.DL.game.player.x = 250;
    env.DL.game.player.y = 260;
    env.DL.game.step(5.0);
    assert.strictEqual(env.salvaCalls.length, 2);
    assert.deepStrictEqual(plain(env.salvaCalls[1]), { mapa: 'rua', x: 250, y: 260, direcao: 'right' });

    // Mais 5s parado na nova posicao -> nao salva de novo
    env.DL.game.step(5.0);
    assert.strictEqual(env.salvaCalls.length, 2);
  });

  await testar('beforeunload e pagehide chamam salvaAgora', async () => {
    const env = montarGame();
    env.DL.game.loadMap('lago');
    env.DL.game.player.x = 315;
    env.DL.game.player.y = 335;
    env.dispararWindow('beforeunload');
    env.dispararWindow('pagehide');
    assert.strictEqual(env.salvaAgoraCalls.length, 2);
    assert.deepStrictEqual(plain(env.salvaAgoraCalls[0]), { mapa: 'lago', x: 315, y: 335, direcao: 'right' });
  });

  await testar('restaurarSave posiciona na coordenada/direcao exata e conecta online', async () => {
    const env = montarGame();
    const okRest = env.DL.game.restaurarSave({
      mapa: 'faculdade',
      x: 155,
      y: 275,
      direcao: 'left',
      intro_concluida: true,
    });
    assert.strictEqual(okRest, true);
    assert.strictEqual(env.DL.game.map.id, 'faculdade');
    assert.strictEqual(env.DL.game.player.x, 155);
    assert.strictEqual(env.DL.game.player.y, 275);
    assert.strictEqual(env.DL.game.player.dir, 'left');
    assert.deepStrictEqual(plain(env.realtimeEntrar), ['faculdade']);
  });

  await testar('main.js usa DL.Save.local() quando disponivel e DL.Save.carrega() como fallback', async () => {
    const localSave = { mapa: 'datalab', x: 410, y: 430, direcao: 'up', intro_concluida: true };
    const envLocal = rodarMain({
      search: '?menu=0',
      supaPronto: Promise.resolve({ user: { id: 'u1' } }),
      localSave,
    });
    await new Promise((r) => setTimeout(r, 10));
    assert.deepStrictEqual(plain(envLocal.restored), [localSave]);

    const remoteSave = { mapa: 'rua', x: 210, y: 230, direcao: 'down', intro_concluida: true };
    const envRemote = rodarMain({
      search: '?menu=0',
      supaPronto: Promise.resolve({ user: { id: 'u1' } }),
      localSave: null,
      remoteSave,
    });
    await new Promise((r) => setTimeout(r, 10));
    assert.deepStrictEqual(plain(envRemote.restored), [remoteSave]);

    const envNovo = rodarMain({
      search: '?menu=0',
      supaPronto: Promise.resolve({ user: { id: 'u1' } }),
      localSave: null,
      remoteSave: null,
    });
    await new Promise((r) => setTimeout(r, 10));
    assert.strictEqual(envNovo.restored.length, 0);
    assert.deepStrictEqual(plain(envNovo.loaded), ['aeroporto']);
  });

  await testar('main.js nao sobrescreve save no boot e restaura mesmo com aeroporto carregado', async () => {
    const remoteSave = { mapa: 'faculdade', x: 140, y: 260, direcao: 'up', intro_concluida: true };
    let resolveCarrega;
    const salvaChamadas = [];
    const loaded = [];
    const restored = [];
    const DL = {
      MAPS: { aeroporto: { id: 'aeroporto' }, faculdade: { id: 'faculdade' } },
      Menu: { abrir() {}, get aberto() { return true; } },
      Supa: { pronto: Promise.resolve({ user: { id: 'u1' } }) },
      Save: {
        local: () => null,
        carrega: () => new Promise((r) => { resolveCarrega = r; }),
        salva: (e) => { salvaChamadas.push(e); return Promise.resolve(e); },
      },
      game: {
        map: null,
        saveLiberado: true,
        loadMap(id) {
          this.map = DL.MAPS[id];
          loaded.push(id);
          if (this.saveLiberado) DL.Save.salva({ mapa: id, x: 0, y: 0, direcao: 'down' });
        },
        restaurarSave(save) {
          this.map = DL.MAPS[save.mapa];
          restored.push(save);
          return true;
        },
      },
    };
    vm.runInNewContext(mainCodigo, {
      window: { DL },
      DL,
      location: { search: '' },
      URLSearchParams,
      requestAnimationFrame: (fn) => fn(),
      setTimeout: (fn) => fn(),
      Promise,
      Set,
    }, { filename: 'main.js' });

    // Aeroporto carregou por tras do menu, sem sobrescrever save
    assert.deepStrictEqual(plain(loaded), ['aeroporto']);
    assert.strictEqual(salvaChamadas.length, 0);
    assert.strictEqual(DL.game.saveLiberado, false);

    // Aguarda pronto.then() disparar carrega(), depois resolve com save da faculdade
    await new Promise((r) => setTimeout(r, 0));
    resolveCarrega(remoteSave);
    await new Promise((r) => setTimeout(r, 15));
    assert.deepStrictEqual(plain(restored), [remoteSave]);
    assert.strictEqual(DL.game.map.id, 'faculdade');
    assert.strictEqual(DL.game.saveLiberado, true);
  });

  await testar('restaurarSave tambem restaura aeroporto na posicao e direcao salvas', async () => {
    const env = montarGame();
    const okAero = env.DL.game.restaurarSave({
      mapa: 'aeroporto',
      x: 240,
      y: 190,
      direcao: 'right',
      intro_concluida: true,
    });
    assert.strictEqual(okAero, true);
    assert.strictEqual(env.DL.game.map.id, 'aeroporto');
    assert.strictEqual(env.DL.game.player.x, 240);
    assert.strictEqual(env.DL.game.player.y, 190);
    assert.strictEqual(env.DL.game.player.dir, 'right');
  });

  console.log(ok + ' testes ok');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
