/* node tests/celular-widget.test.cjs — Widget do Celular + Animação + Mobile 2-toques + Temas CSS */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(raiz, 'assets/css/celular.css'), 'utf8');
const jsCodigo = fs.readFileSync(path.join(raiz, 'assets/js/ui/celular.js'), 'utf8');

function criarFakeEl(id = '') {
  const classes = new Set();
  const listeners = new Map();
  const attrs = {};
  return {
    id,
    tagName: 'BUTTON',
    hidden: false,
    attrs,
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      toggle: (c, force) => {
        if (force === undefined) {
          if (classes.has(c)) { classes.delete(c); return false; }
          classes.add(c); return true;
        }
        if (force) classes.add(c); else classes.delete(c);
        return !!force;
      },
      contains: (c) => classes.has(c),
    },
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return k in attrs ? attrs[k] : null; },
    addEventListener(ev, fn) {
      if (!listeners.has(ev)) listeners.set(ev, []);
      listeners.get(ev).push(fn);
    },
    dispatch(ev, payload = {}) {
      const e = Object.assign({ target: this, preventDefault() {}, stopImmediatePropagation() {} }, payload);
      for (const fn of (listeners.get(ev) || [])) fn(e);
    },
    click() { this.dispatch('click'); },
    focus() {},
    contains: (t) => t === this,
    querySelector: () => null,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 78, height: 58 }),
  };
}

function montar({ coarse = false, map = { id: 'aeroporto' }, menuOn = false, cutscene = false } = {}) {
  const docListeners = new Map();
  const toggle = criarFakeEl('phoneToggle');
  toggle.setAttribute('aria-expanded', 'false');
  const overlay = criarFakeEl('phoneOverlay');
  overlay.hidden = true;
  const close = criarFakeEl('phoneClose');
  const back = criarFakeEl('phoneBack');
  const clock = criarFakeEl('phoneClock');
  const bodyClasses = new Set();
  if (menuOn) bodyClasses.add('menu-on');
  if (cutscene) bodyClasses.add('in-cutscene');

  const els = { phoneToggle: toggle, phoneOverlay: overlay, phoneClose: close, phoneBack: back, phoneClock: clock };
  const windowObj = {
    DL: { game: { map, fade: null, keys: { clear() {} } } },
    matchMedia: (q) => ({ matches: coarse && q.includes('coarse') }),
    requestAnimationFrame: (fn) => fn(),
    setTimeout,
    clearTimeout,
    addEventListener() {},
  };
  const docObj = {
    activeElement: null,
    body: {
      classList: {
        add: (...c) => c.forEach((x) => bodyClasses.add(x)),
        remove: (...c) => c.forEach((x) => bodyClasses.delete(x)),
        contains: (c) => bodyClasses.has(c),
      },
    },
    getElementById: (id) => els[id] || null,
    querySelector: () => null,
    addEventListener(ev, fn) {
      if (!docListeners.has(ev)) docListeners.set(ev, []);
      docListeners.get(ev).push(fn);
    },
  };

  vm.runInNewContext(jsCodigo, {
    window: windowObj,
    document: docObj,
    setTimeout,
    clearTimeout,
  }, { filename: 'celular.js' });

  return {
    toggle, overlay, close, bodyClasses,
    emitDoc(ev, payload = {}) {
      const e = Object.assign({ target: docObj.body, preventDefault() {}, stopImmediatePropagation() {} }, payload);
      for (const fn of (docListeners.get(ev) || [])) fn(e);
    },
  };
}

let ok = 0;
function testar(nome, fn) {
  fn();
  ok++;
  console.log('ok -', nome);
}

testar('index.html coloca #phoneToggle fora de #touchControls como .phone-widget', () => {
  assert.ok(/<button id="phoneToggle" class="phone-widget"/.test(html));
  assert.ok(html.includes('assets/css/celular-temas.css'));
  assert.ok(/celular-temas\.js(?:\?[^"<>]*)?"><\/script>\s*<script src="assets\/js\/ui\/celular-apps\.js/.test(html));
  const navPart = html.slice(html.indexOf('id="touchControls"'), html.indexOf('</nav>'));
  assert.strictEqual(navPart.includes('phoneToggle'), false, 'widget nao fica preso dentro de touchControls');
});

testar('celular.css usa variaveis de tema com fallback e respeita prefers-reduced-motion', () => {
  for (const v of ['--cel-carcaca', '--cel-acento', '--cel-texto', '--cel-wallpaper']) {
    assert.ok(css.includes('var(' + v + ','), 'usa ' + v + ' com fallback');
  }
  assert.ok(css.includes('cubic-bezier(0.34, 1.56, 0.64, 1)'));
  assert.ok(css.includes('prefers-reduced-motion'));
});

testar('desktop: clique abre direto com escala+fade e Esc fecha', () => {
  const env = montar({ coarse: false });
  env.toggle.click();
  assert.strictEqual(env.overlay.hidden, false);
  assert.strictEqual(env.overlay.classList.contains('is-visible'), true);
  assert.strictEqual(env.toggle.getAttribute('aria-expanded'), 'true');
  assert.strictEqual(env.bodyClasses.has('phone-open'), true);

  env.emitDoc('keydown', { code: 'Escape' });
  assert.strictEqual(env.overlay.classList.contains('is-visible'), false);
  assert.strictEqual(env.toggle.getAttribute('aria-expanded'), 'false');
});

testar('mobile: 1o toque faz peek, 2o toque abre, toque fora recolhe', () => {
  const env = montar({ coarse: true });
  env.emitDoc('pointerdown', { target: env.toggle, pointerType: 'touch' });
  env.toggle.click();
  assert.strictEqual(env.toggle.classList.contains('is-peek'), true);
  assert.strictEqual(env.overlay.hidden, true, '1o toque apenas sobe o widget');

  // Toque fora recolhe o peek
  env.emitDoc('pointerdown', { target: { id: 'canvas' }, pointerType: 'touch' });
  assert.strictEqual(env.toggle.classList.contains('is-peek'), false);

  // 1o toque -> peek; 2o toque -> abre
  env.emitDoc('pointerdown', { target: env.toggle, pointerType: 'touch' });
  env.toggle.click();
  assert.strictEqual(env.toggle.classList.contains('is-peek'), true);
  env.toggle.click();
  assert.strictEqual(env.toggle.classList.contains('is-peek'), false);
  assert.strictEqual(env.overlay.hidden, false);
});

testar('nao abre durante menu ou cutscene', () => {
  const envMenu = montar({ menuOn: true });
  envMenu.toggle.click();
  assert.strictEqual(envMenu.overlay.hidden, true);

  const envCut = montar({ cutscene: true });
  envCut.toggle.click();
  assert.strictEqual(envCut.overlay.hidden, true);
});

console.log(ok + ' testes ok');
