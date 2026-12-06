(() => {
  'use strict';
  const game = window.DL && window.DL.game;
  const overlay = document.getElementById('phoneOverlay');
  const toggle = document.getElementById('phoneToggle');
  const close = document.getElementById('phoneClose');
  const back = document.getElementById('phoneBack');
  const clock = document.getElementById('phoneClock');
  if (!game || !overlay || !toggle || !close || !back) {
    throw new Error('Interface do celular incompleta.');
  }
  let opened = false, closeTimer = 0, peekTimer = 0, returnFocus = null, lastPointerType = '';
  const isCoarse = () => window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const canOpen = () => game.map && !game.fade &&
    !document.body.classList.contains('menu-on') &&
    !document.body.classList.contains('in-cutscene') &&
    !document.querySelector('.panel.is-open');
  function setPeek(on) {
    clearTimeout(peekTimer);
    toggle.classList.toggle('is-peek', !!on);
    if (on) peekTimer = window.setTimeout(() => toggle.classList.remove('is-peek'), 4000);
  }
  function finishClose() {
    if (opened) return;
    clearTimeout(closeTimer);
    overlay.hidden = true;
    document.body.classList.remove('phone-open');
  }
  function open() {
    if (opened || !canOpen()) return;
    clearTimeout(closeTimer);
    setPeek(false);
    returnFocus = document.activeElement;
    if (clock) clock.textContent = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    overlay.hidden = false;
    opened = true;
    document.body.classList.add('phone-open');
    toggle.setAttribute('aria-expanded', 'true');
    if (game.keys) game.keys.clear();
    overlay.getBoundingClientRect();
    window.requestAnimationFrame(() => { if (opened) overlay.classList.add('is-visible'); });
    close.focus();
  }
  function shut() {
    if (!opened) return;
    opened = false;
    overlay.classList.remove('is-visible');
    toggle.setAttribute('aria-expanded', 'false');
    if (returnFocus && typeof returnFocus.focus === 'function') returnFocus.focus();
    returnFocus = null;
    closeTimer = window.setTimeout(finishClose, 380);
  }
  document.addEventListener('pointerdown', (event) => {
    if (event.target === toggle || toggle.contains(event.target)) {
      lastPointerType = event.pointerType || '';
      return;
    }
    setPeek(false);
  }, true);
  document.addEventListener('keydown', (event) => {
    if (opened) {
      if (event.code === 'Escape' || event.code === 'Tab') {
        event.preventDefault();
        shut();
      }
      if (overlay.contains(event.target)) event.stopImmediatePropagation();
      return;
    }
    if (event.code !== 'Tab' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target;
    if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
    if (!canOpen()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    open();
  }, true);
  overlay.addEventListener('transitionend', (event) => {
    if (event.target === overlay && event.propertyName === 'transform') finishClose();
  });
  toggle.addEventListener('click', () => {
    if (opened) { shut(); return; }
    if ((lastPointerType === 'touch' || isCoarse()) && !toggle.classList.contains('is-peek')) {
      setPeek(true);
      return;
    }
    open();
  });
  close.addEventListener('click', shut);
})();