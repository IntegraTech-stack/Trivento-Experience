/* Venti Experience — Tutorial de Controles (#controlTutorial)
   Mostra as teclas abaixo do indicador de moedas/XP (#mgXp) dentro de #controlsDock,
   permite ocultar pelo botão "X" (exibido no hover/foco) e persiste a preferência no localStorage. */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});
  const STORAGE_KEY = 'venti-tutorial-controles-oculto-v1';

  let box = null;
  let closeBtn = null;
  let hideTimer = 0;
  let ocultoNaSessao = false;

  function medirDock() {
    const dock = document.getElementById('controlsDock');
    const style = document.documentElement && document.documentElement.style;
    if (dock && style && typeof dock.getBoundingClientRect === 'function') {
      style.setProperty('--controls-dock-height', Math.ceil(dock.getBoundingClientRect().height) + 'px');
    }
  }

  function lerOculto() {
    try {
      return window.localStorage && window.localStorage.getItem(STORAGE_KEY) === '1';
    } catch (_) {
      return false;
    }
  }

  function salvarOculto(valor) {
    try {
      if (!window.localStorage) return false;
      if (valor) window.localStorage.setItem(STORAGE_KEY, '1');
      else window.localStorage.removeItem(STORAGE_KEY);
      return true;
    } catch (_) {
      return false;
    }
  }

  function aplicar(imediato) {
    if (!box) return;
    clearTimeout(hideTimer);
    hideTimer = 0;
    const oculto = ocultoNaSessao;
    if (closeBtn) closeBtn.disabled = false;
    if (oculto) {
      if (imediato) {
        box.classList.remove('is-hiding');
        box.hidden = true;
      } else {
        box.classList.add('is-hiding');
        if (closeBtn) closeBtn.disabled = true;
        hideTimer = setTimeout(() => {
          hideTimer = 0;
          if (box) {
            box.hidden = true;
            box.classList.remove('is-hiding');
            if (closeBtn) closeBtn.disabled = false;
            medirDock();
          }
        }, 220);
      }
    } else {
      box.classList.remove('is-hiding');
      box.hidden = false;
    }
    medirDock();
  }

  function ocultar(imediato) {
    ocultoNaSessao = true;
    salvarOculto(true);
    if (box && typeof box.contains === 'function' && box.contains(document.activeElement)) {
      const canvas = document.getElementById('game');
      if (canvas && typeof canvas.focus === 'function') canvas.focus({ preventScroll: true });
    }
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    aplicar(!!imediato || !!reduced);
  }

  function mostrar() {
    ocultoNaSessao = false;
    salvarOculto(false);
    aplicar(true);
  }

  function iniciar() {
    if (box) return;
    box = document.getElementById('controlTutorial');
    closeBtn = document.getElementById('controlTutorialClose');
    if (!box) return;
    ocultoNaSessao = !!lerOculto();
    if (closeBtn) {
      closeBtn.addEventListener('click', (ev) => {
        if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
        if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
        ocultar(false);
      });
      closeBtn.addEventListener('keydown', (ev) => ev.stopPropagation());
    }
    const dock = document.getElementById('controlsDock');
    if (dock && typeof ResizeObserver === 'function') new ResizeObserver(medirDock).observe(dock);
    window.addEventListener('resize', medirDock);
    aplicar(true);
  }

  window.addEventListener('storage', (ev) => {
    if (ev && (ev.key === STORAGE_KEY || ev.key === null)) {
      ocultoNaSessao = !!lerOculto();
      aplicar(true);
    }
  });

  DL.TutorialControles = {
    ocultar,
    mostrar,
    oculto: () => ocultoNaSessao,
    STORAGE_KEY,
    iniciar,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar, { once: true });
  } else {
    iniciar();
  }
})();
