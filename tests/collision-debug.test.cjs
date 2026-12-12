'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../assets/js/engine/collision-debug.js'), 'utf8');

function setup(hostname = 'localhost', protocol = 'http:', search = '') {
  const keys = {}, calls = [], labels = [];
  class El {
    constructor(tag) { this.tagName = tag.toUpperCase(); this.children = []; this.events = {}; this.attrs = {}; this.classList = { toggle() {} }; }
    append(...nodes) { this.children.push(...nodes); }
    appendChild(n) { this.append(n); }
    setAttribute(k, v) { this.attrs[k] = v; }
    addEventListener(k, fn) { this.events[k] = fn; }
  }
  const canvas = new El('canvas');
  Object.assign(canvas, { width: 800, height: 600, getBoundingClientRect: () => ({ left: 10, top: 20, width: 400, height: 300 }) });
  const body = new El('body');
  const document = { body, readyState: 'complete', createElement: (t) => new El(t), createTextNode: (s) => s, getElementById: () => canvas };
  class Scene { render() { calls.push('render'); return 42; } }
  const DL = { Scene };
  const window = { DL, addEventListener: (event, fn) => { keys[event] = fn; } };
  vm.runInNewContext(source, { window, location: { hostname, protocol, search }, document, URLSearchParams });
  const ctx = new Proxy({}, { get: (_t, k) => k === 'fillText' ? (s) => labels.push(s) : (...args) => calls.push([k, ...args]), set: () => true });
  const scene = new Scene();
  Object.assign(scene, { S: 2, ox: 0, oy: 0, canvas, ctx, player: { x: 16, y: 16 },
    colisoes: () => [{ id: 'POSTE', kind: 'poste', tipo: 'fina', rect: [10, 10, 14, 14] },
      { id: 'PLANTA', kind: 'planta', tipo: 'decorativa', rect: [20, 20, 25, 25] },
      { id: 'OFFSCREEN', tipo: 'solida', rect: [10000, 0, 10010, 10] }],
    colisaoEm: (x, y) => { calls.push(['inspect', x, y]); return { id: 'POSTE', tipo: 'fina' }; } });
  DL.game = { scene };
  return { DL, scene, calls, labels, body, canvas, keys };
}

for (const host of ['venti.example', 'localhost.attacker.example', '192.168.1.20']) {
  const t = setup(host, 'https:', '?colisoes=1');
  assert.equal(t.DL.CollisionDebug, undefined, 'query cannot enable debug in production');
  assert.equal(t.body.children.length, 0);
  assert.equal(t.scene.render(), 42);
  assert.equal(t.calls.length, 1, 'production rendering stays untouched');
}
{
  const t = setup();
  assert.equal(t.DL.CollisionDebug.ativo(), false);
  t.scene.render();
  assert.equal(t.calls.length, 1, 'disabled debug does no drawing or collision queries');
  const key = { key: 'F8', target: { tagName: 'INPUT' }, preventDefault() {} };
  t.keys.keydown(key);
  assert.equal(t.DL.CollisionDebug.ativo(), false, 'typing does not toggle debug');
  key.target.tagName = 'CANVAS'; t.keys.keydown(key);
  assert.equal(t.DL.CollisionDebug.ativo(), true);
  t.scene.render();
  assert.deepEqual(t.labels, ['POSTE', 'PLANTA'], 'visible solids and decorations have labels');
  const panel = t.body.children[0];
  const checkbox = panel.children[1].children[0];
  checkbox.checked = false; checkbox.events.change();
  t.labels.length = 0; t.scene.render();
  assert.deepEqual(t.labels, ['POSTE']);
  let stopped = false;
  t.canvas.events.pointerdown({ altKey: true, button: 0, clientX: 30, clientY: 50, preventDefault() {}, stopImmediatePropagation() { stopped = true; } });
  assert.equal(stopped, true);
  assert.deepEqual(t.calls.find((c) => c[0] === 'inspect'), ['inspect', 40, 20], 'inspection accounts for canvas CSS scale and isometric projection');
  assert.match(panel.children[3].textContent, /POSTE/);
  t.keys.keydown(key);
  assert.equal(t.DL.CollisionDebug.ativo(), false);
}
assert.equal(setup('', 'file:', '?colisoes=1').DL.CollisionDebug.ativo(), true);
{
  const t = setup('localhost', 'http:', '?colisoes=1');
  let queries = 0;
  const original = t.scene.colisoes;
  t.scene.world = { version: 1 };
  t.scene.colisoes = () => { queries++; return original(); };
  t.scene.render(); t.scene.render();
  assert.equal(queries, 1, 'debug reuses boxes while the world stays unchanged');
  t.scene.world.version++;
  t.scene.render();
  assert.equal(queries, 2, 'world changes invalidate the inspector cache');
  t.DL.CollisionDebug.ativar(false); t.scene.render();
  assert.equal(queries, 2, 'disabled inspector never queries boxes');
}
console.log('collision-debug: OK');
