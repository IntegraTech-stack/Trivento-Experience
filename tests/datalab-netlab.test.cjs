/* Testes do Laboratório de Redes (DataLab ADS - MESA-03). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function criarAmbiente() {
  const store = {};
  const listeners = {};
  const elements = {};
  const makeEl = (tag = 'div') => {
    const cls = new Set();
    const el = {
      tagName: tag.toUpperCase(),
      id: '',
      className: '',
      innerHTML: '',
      textContent: '',
      dataset: {},
      style: {},
      elements: {},
      classList: {
        add: (...a) => a.forEach((c) => cls.add(c)),
        remove: (...a) => a.forEach((c) => cls.delete(c)),
        toggle: (c, f) => { if (f === undefined) { cls.has(c) ? cls.delete(c) : cls.add(c); } else if (f) cls.add(c); else cls.delete(c); },
        contains: (c) => cls.has(c),
      },
      setAttribute() {},
      appendChild(c) { this.firstChild = this.firstChild || c; if (c.id) elements[c.id] = c; return c; },
      addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
      querySelector: () => makeEl(),
      scrollTop: 0,
      scrollHeight: 0,
      blur() {},
    };
    return el;
  };
  const body = makeEl('body');
  const doc = {
    body,
    activeElement: null,
    createElement: (t) => makeEl(t),
    getElementById: (id) => {
      if (!elements[id]) { elements[id] = makeEl(); elements[id].id = id; }
      return elements[id];
    },
  };

  let registrados = [];
  let atualizacoes = 0;
  const ctx = {
    window: null,
    document: doc,
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
    },
    addEventListener(ev, fn) { (listeners['win:' + ev] = listeners['win:' + ev] || []).push(fn); },
    DL: {
      sfx: { ok() {}, blip() {} },
      DataLabADS: {
        registrar(def) { registrados.push(def); },
        atualizar() { atualizacoes++; },
      },
    },
    Set, Map, Array, Object, Number, String, Boolean, JSON, Math, RegExp, Date,
  };
  ctx.window = ctx;
  ctx.window.addEventListener = ctx.addEventListener;

  const src = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'minigames', 'datalab-netlab.js'), 'utf8');
  vm.runInNewContext(src, ctx);
  return { ctx, registrados, getAtualizacoes: () => atualizacoes, store, listeners };
}

test('datalab_netlab registra na MESA-03 com ranking:false e completa desafios', () => {
  const env = criarAmbiente();
  const mg = env.ctx.DL.Minigames.datalab_netlab;
  assert.ok(mg, 'DL.Minigames.datalab_netlab deve existir');
  assert.equal(mg.ranking, false);
  assert.equal(env.registrados.length, 1);
  assert.equal(env.registrados[0].id, 'datalab_netlab');
  assert.equal(env.registrados[0].mesa, 'MESA-03');

  const game = { locked: false, keys: new Set(), toastCalled: 0, toast() { this.toastCalled++; } };
  mg.abrir(game, 0);
  assert.equal(mg.aberto(), true);
  assert.equal(game.locked, true);

  const api = mg._api;
  // Desafio 1: conectar PC1 e PC2, configurar mesma rede, ping
  assert.equal(api.cable('PC1', 'PC2'), true);
  assert.equal(api.applyHost('PC1', { ip: '192.168.1.10', mask: '255.255.255.0' }), null);
  assert.equal(api.applyHost('PC2', { ip: '192.168.1.20', mask: '255.255.255.0' }), null);
  const outPing = api.run('PC1', 'ping 192.168.1.20');
  assert.match(outPing, /Recebidos = 4/);
  assert.equal(api.goals().every(([, ok]) => ok), true);
  assert.equal(mg.progresso().feitas >= 1, true);
  assert.equal(env.getAtualizacoes() >= 1, true);

  // Validação recusa IP inválido (endereço de rede)
  const errNet = api.applyHost('PC1', { ip: '192.168.1.0', mask: '255.255.255.0' });
  assert.ok(errNet && /rede/.test(errNet.what));

  // Desafio 3: roteador e tracert
  api.load(2);
  assert.equal(api.applyRouterIf('R1', 0, { ip: '192.168.1.1', mask: '255.255.255.0', up: true }), null);
  assert.equal(api.applyRouterIf('R1', 1, { ip: '192.168.2.1', mask: '255.255.255.0', up: true }), null);
  assert.equal(api.applyHost('PC-A', { gw: '192.168.1.1' }), null);
  assert.equal(api.applyHost('PC-B', { gw: '192.168.2.1' }), null);
  assert.match(api.run('PC-A', 'ping 192.168.2.10'), /Recebidos = 4/);
  assert.match(api.run('PC-A', 'tracert 192.168.2.10'), /Rastreamento concluído/);
  assert.equal(api.goals().every(([, ok]) => ok), true);

  // Desafio 4: VLANs isolam tráfego
  api.load(3);
  assert.equal(api.addVlan('SW1', { id: '10', name: 'Vendas' }), null);
  assert.equal(api.addVlan('SW1', { id: '20', name: 'TI' }), null);
  api.setPort('SW1', 0, 'access', 10);
  api.setPort('SW1', 1, 'access', 10);
  api.setPort('SW1', 2, 'access', 20);
  api.setPort('SW1', 3, 'access', 20);
  assert.match(api.run('PC1', 'ping 192.168.50.12'), /Recebidos = 4/);
  assert.match(api.run('PC1', 'ping 192.168.50.13'), /Perdidos = 4/);
  assert.equal(api.goals().every(([, ok]) => ok), true);

  // Esc fecha e destrava game.locked
  const kd = env.listeners['win:keydown'][0];
  kd({ key: 'Escape', code: 'Escape', preventDefault() {}, stopImmediatePropagation() {} });
  assert.equal(mg.aberto(), false);
  assert.equal(game.locked, false);
});
