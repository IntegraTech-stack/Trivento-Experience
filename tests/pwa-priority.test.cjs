'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const createDom = require('./helpers/ui-dom.cjs');
const root = path.resolve(__dirname, '..');

// Executa os dois módulos juntos; eventos e temporizadores são controlados, sem abrir navegador.
function setup({ standalone = false, mobile = true, dismissed = false } = {}) {
  const { document, El } = createDom();
  El.prototype.append = function (...nodes) { nodes.forEach((node) => this.appendChild(node)); };
  const eventTarget = (target) => {
    const listeners = new Map();
    target.addEventListener = (name, fn) => {
      if (!listeners.has(name)) listeners.set(name, []);
      listeners.get(name).push(fn);
    };
    target.removeEventListener = (name, fn) => listeners.set(name, (listeners.get(name) || []).filter((f) => f !== fn));
    target.dispatchEvent = (event) => {
      for (const fn of [...(listeners.get(event.type) || [])]) fn(event);
      return true;
    };
    return target;
  };
  eventTarget(document);
  document.body.innerHTML = '<section id="ventiPreload"></section>' +
    '<section id="ventiInstall"><canvas class="venti-ceu"></canvas><canvas id="ventiMascote"></canvas><div class="venti-painel"></div></section>';
  const panel = document.getElementById('ventiInstall'); panel.hidden = true;
  const mqls = new Map();
  const window = eventTarget({ innerWidth: mobile ? 390 : 1366, innerHeight: mobile ? 844 : 768,
    isSecureContext: false, VentiPreload: { complete: false },
    matchMedia(query) {
      if (!mqls.has(query)) {
        const q = eventTarget({ matches: query.includes('standalone') ? standalone : query.includes('portrait') || query.includes('coarse') ? mobile : false });
        q.addListener = (fn) => q.addEventListener('change', fn);
        mqls.set(query, q);
      }
      return mqls.get(query);
    }
  });
  const storage = new Map(dismissed ? [['venti-install-dismissed', '1']] : []);
  let now = 0, id = 0;
  const timers = new Map();
  const setTimeout = (fn, delay = 0) => { timers.set(++id, { fn, at: now + delay }); return id; };
  const clearTimeout = (key) => timers.delete(key);
  window.setTimeout = setTimeout; window.clearTimeout = clearTimeout;
  const context = vm.createContext({ window, document, screen: { orientation: { lock: async () => {} } },
    navigator: { userAgent: mobile ? 'Android Chrome' : 'Desktop', platform: '', maxTouchPoints: mobile ? 1 : 0 },
    location: { search: '' }, URLSearchParams, Event, CustomEvent: class extends Event {},
    sessionStorage: { getItem: (k) => storage.get(k), setItem: (k, v) => storage.set(k, v) },
    setTimeout, clearTimeout, requestAnimationFrame: (fn) => setTimeout(fn, 16), console,
    MutationObserver: class { observe() {} disconnect() {} }
  });
  for (const file of ['pwa-install.js', 'mobile-orientation.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, 'assets/js/ui', file), 'utf8'), context, { filename: file });
  }
  const emit = (name) => window.dispatchEvent(new Event(name));
  const tick = (ms) => {
    const until = now + ms;
    let loops = 0;
    while (true) {
      const entry = [...timers].filter(([, timer]) => timer.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
      if (!entry) break;
      assert.ok(++loops < 1000, 'temporizadores devem se estabilizar');
      const [key, timer] = entry; now = timer.at; timers.delete(key); timer.fn();
    }
    now = until;
  };
  return { window, document, panel, emit, tick, storage, mqls,
    ready() { window.VentiPreload.complete = true; document.getElementById('ventiPreload').hidden = true; emit('venti:ready'); },
    rotate() { window.innerWidth = 844; window.innerHeight = 390; window.matchMedia('(orientation: portrait)').matches = false; emit('resize'); }
  };
}

test('tutorial PWA tem prioridade em retrato e rotação nunca o sobrepõe', () => {
  const f = setup(); let shown = 0, closed = 0;
  f.window.addEventListener('venti:install-shown', () => shown++);
  f.window.addEventListener('venti:install-closed', () => closed++);
  f.ready();
  assert.equal(f.panel.hidden, false);
  assert.equal(f.document.body.classList.contains('venti-install-open'), true);
  f.emit('resize'); f.tick(30000);
  assert.equal(f.document.getElementById('ventiRotateOverlay').hidden, true);
  assert.equal(shown, 1);
  f.document.getElementById('ventiInstallSkip').dispatch('click');
  assert.equal(f.panel.hidden, true);
  assert.equal(f.document.body.classList.contains('venti-install-open'), false);
  assert.equal(closed, 1);
  f.window.VentiPWA.open();
  assert.equal(f.panel.hidden, false);
  assert.equal(f.document.getElementById('ventiRotateOverlay').hidden, true);
});

test('após tutorial, aviso de rotação é secundário e some em landscape', () => {
  const f = setup(); f.ready(); f.document.getElementById('ventiInstallSkip').dispatch('click');
  f.tick(1300);
  const hint = f.document.getElementById('ventiRotateOverlay');
  assert.equal(hint.hidden, false);
  assert.notEqual(hint.getAttribute('aria-modal'), 'true');
  assert.notEqual(hint.getAttribute('role'), 'dialog');
  assert.equal(f.document.documentElement.classList.contains('is-portrait-blocked'), false);
  f.tick(6500); assert.equal(hint.hidden, true);
  f.tick(22000); assert.equal(hint.hidden, false);
  f.rotate(); f.tick(1000); assert.equal(hint.hidden, true);
});

test('instalação fecha modal e libera estado de prioridade', () => {
  const f = setup(); f.ready(); f.emit('appinstalled');
  assert.equal(f.panel.hidden, true);
  assert.equal(f.document.body.classList.contains('venti-install-open'), false);
});

test('app instalado, desktop e dispensa da sessão não recebem tutorial automático', () => {
  for (const options of [{ standalone: true }, { mobile: false }, { dismissed: true }]) {
    const f = setup(options); f.ready();
    assert.equal(f.panel.hidden, true);
    assert.equal(f.document.body.classList.contains('venti-install-open'), false);
  }
});
