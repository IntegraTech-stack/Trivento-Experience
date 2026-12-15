/* node tests/tutorial-controles.test.cjs — Persistência e layout do tutorial de controles e chat */
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const code = fs.readFileSync(path.join(root, 'assets/js/ui/tutorial-controles.js'), 'utf8');
const gameCss = fs.readFileSync(path.join(root, 'assets/css/game.css'), 'utf8');
const chatCss = fs.readFileSync(path.join(root, 'assets/css/chat-sala.css'), 'utf8');
const miniCss = fs.readFileSync(path.join(root, 'assets/css/minigames.css'), 'utf8');

function runTutorial(initialHidden, { storageThrows = false, reduced = false } = {}) {
  const store = {};
  if (initialHidden) store['venti-tutorial-controles-oculto-v1'] = '1';

  const makeEl = (id) => ({
    id,
    hidden: true,
    listeners: new Map(),
    classList: {
      set: new Set(),
      add(c) { this.set.add(c); },
      remove(c) { this.set.delete(c); },
      contains(c) { return this.set.has(c); },
    },
    addEventListener(ev, fn) {
      if (!this.listeners.has(ev)) this.listeners.set(ev, []);
      this.listeners.get(ev).push(fn);
    },
    click() {
      for (const fn of (this.listeners.get('click') || [])) {
        fn({ preventDefault() {}, stopPropagation() {} });
      }
    },
  });

  const box = makeEl('controlTutorial');
  const closeBtn = makeEl('controlTutorialClose');
  const canvas = makeEl('game');
  const doc = { readyState: 'complete', activeElement: closeBtn,
    getElementById: (id) => byId[id] || null, addEventListener() {} };
  box.contains = (el) => el === closeBtn;
  canvas.focus = () => { doc.activeElement = canvas; };
  const byId = { controlTutorial: box, controlTutorialClose: closeBtn, game: canvas };
  const timeouts = new Map(), events = new Map();
  let nextTimer = 0;

  const windowObj = {
    DL: {},
    localStorage: {
      getItem: (k) => { if (storageThrows) throw Error('storage disabled'); return k in store ? store[k] : null; },
      setItem: (k, v) => { if (storageThrows) throw Error('storage disabled'); store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
    },
    addEventListener(name, fn) { events.set(name, fn); },
    matchMedia: () => ({ matches: reduced }),
  };

  const ctx = vm.createContext({
    window: windowObj,
    document: doc,
    setTimeout: (fn) => { timeouts.set(++nextTimer, fn); return nextTimer; },
    clearTimeout: (id) => timeouts.delete(id),
  });

  vm.runInContext(code, ctx);
  return {
    DL: windowObj.DL,
    box,
    closeBtn,
    store,
    doc, canvas, events,
    flushTimeouts: () => { const queue = [...timeouts.values()]; timeouts.clear(); queue.forEach((fn) => fn()); },
  };
}

// Blocked storage must not make the close control ineffective in the current session.
{
  const env = runTutorial(false, { storageThrows: true });
  env.closeBtn.click(); env.flushTimeouts();
  assert.equal(env.box.hidden, true);
  assert.equal(env.DL.TutorialControles.oculto(), true);
  assert.equal(env.doc.activeElement, env.canvas, 'closing returns focus to the game');
}
{
  const env = runTutorial(false, { reduced: true });
  env.closeBtn.click();
  assert.equal(env.box.hidden, true, 'reduced motion closes immediately');
  assert.equal(env.box.classList.contains('is-hiding'), false);
}
{
  const env = runTutorial(false);
  env.closeBtn.click();
  env.DL.TutorialControles.mostrar();
  env.flushTimeouts();
  assert.equal(env.box.hidden, false, 'restoring cancels a pending close animation');
  env.store['venti-tutorial-controles-oculto-v1'] = '1';
  env.events.get('storage')({ key: 'venti-tutorial-controles-oculto-v1' });
  assert.equal(env.box.hidden, true, 'another tab updates the preference');
  delete env.store['venti-tutorial-controles-oculto-v1'];
  env.events.get('storage')({ key: null });
  assert.equal(env.box.hidden, false, 'clearing storage restores the default');
}

// 1. Primeira visita: tutorial visível
{
  const env = runTutorial(false);
  assert.equal(env.box.hidden, false, 'tutorial deve aparecer quando não foi ocultado');
  assert.equal(env.DL.TutorialControles.oculto(), false);

  // Clicar no X oculta suavemente, salva no localStorage e esconde após transição
  env.closeBtn.click();
  assert.equal(env.box.classList.contains('is-hiding'), true, 'deve aplicar animação is-hiding ao fechar');
  assert.equal(env.store['venti-tutorial-controles-oculto-v1'], '1', 'deve persistir preferência');
  assert.equal(env.DL.TutorialControles.oculto(), true);
  env.flushTimeouts();
  assert.equal(env.box.hidden, true, 'deve ficar hidden após transição');
  assert.equal(env.box.classList.contains('is-hiding'), false);
}

// 2. Nova entrada/reload com preferência salva: permanece oculto
{
  const env = runTutorial(true);
  assert.equal(env.box.hidden, true, 'tutorial deve continuar oculto ao recarregar');
  assert.equal(env.DL.TutorialControles.oculto(), true);

  env.DL.TutorialControles.mostrar();
  assert.equal(env.box.hidden, false, 'mostrar() reexibe tutorial');
  assert.equal(env.DL.TutorialControles.oculto(), false);
}

// 3. Verificação estrutural do CSS (chat na direita, tutorial no dock abaixo do XP, botão X no hover)
{
  assert(/\.chat-sala\s*\{[^}]*right:\s*max\(16px/s.test(chatCss), 'chat-sala deve ficar no canto inferior direito');
  assert(/\.chat-sala\s*\{[^}]*bottom:\s*max\(92px/s.test(chatCss), 'chat-sala deve ficar acima do widget do celular');
  assert(/\.controls-dock\s*\{[^}]*flex-direction:\s*column/s.test(gameCss), 'controls-dock empilha XP e tutorial');
  assert(/\.controls-dock\s+\.mg-xp\s*\{[^}]*order:\s*1/s.test(miniCss), 'mg-xp fica no topo do dock');
  assert(/\.controls-dock\s*\{[^}]*right:\s*max\(16px/s.test(gameCss), 'dock no canto direito, alinhado ao chat');
  assert(/\.controls-dock\s*\{[^}]*bottom:[^;]*var\(--chat-sala-altura, 0px\)/s.test(gameCss), 'dock logo acima do chat (altura real do chat)');
  assert(/\.controls-dock\s*\{[^}]*align-items:\s*flex-end/s.test(gameCss), 'XP e tutorial alinhados à direita');
  const tutJs = require('node:fs').readFileSync('assets/js/ui/tutorial-controles.js', 'utf8');
  assert(/--chat-sala-altura/.test(tutJs) && /getElementById\('chatSala'\)/.test(tutJs), 'tutorial publica a altura do chat');
  assert(/\.keys\s*\{[^}]*order:\s*2/s.test(gameCss), 'keys fica logo abaixo do mg-xp');
  assert(/\.keys:hover\s+\.keys__close/.test(gameCss), 'botão X aparece no hover do tutorial');
}

console.log('tutorial-controles.test.cjs: OK');
