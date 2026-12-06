(function () {
  'use strict';

  const isTouchDevice = () =>
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    (navigator.maxTouchPoints || 0) > 0;

  const isMobileUA = () =>
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);

  const isMobileViewport = () => Math.min(window.innerWidth, window.innerHeight) <= 920;

  const isMobile = () => isMobileUA() || (isTouchDevice() && isMobileViewport());

  const isStandalone = () =>
    window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  const isEditableFocused = () => {
    const el = document.activeElement;
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable === true;
  };

  const isPortrait = () => {
    if (window.matchMedia && window.matchMedia('(orientation: portrait)').matches) {
      return true;
    }
    return window.innerHeight > window.innerWidth;
  };

  async function lockLandscape(tryFullscreen) {
    try {
      if (tryFullscreen && !document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch (_) {
      // Alguns navegadores (ex.: iOS Safari) não suportam requestFullscreen
    }

    try {
      if (screen.orientation && typeof screen.orientation.lock === 'function') {
        await screen.orientation.lock('landscape');
        return true;
      }
    } catch (_) {
      // Screen Orientation API exige fullscreen/PWA em vários navegadores
    }
    return false;
  }

  function ensureOverlay() {
    let overlay = document.getElementById('ventiRotateOverlay');
    if (overlay) return overlay;

    overlay = document.createElement('section');
    overlay.id = 'ventiRotateOverlay';
    overlay.className = 'venti-rotate-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'ventiRotateTitle');
    overlay.hidden = true;

    overlay.innerHTML = [
      '<div class="venti-rotate-card">',
      '  <span class="venti-rotate-brand">Trivento • Serra Dourada</span>',
      '  <div class="venti-rotate-icon-wrap" aria-hidden="true">',
      '    <svg class="venti-rotate-phone" viewBox="0 0 64 64" fill="none">',
      '      <rect x="18" y="8" width="28" height="48" rx="6" stroke="currentColor" stroke-width="3.5" fill="rgba(11,90,60,0.65)"/>',
      '      <line x1="27" y1="14" x2="37" y2="14" stroke="#7ee0a1" stroke-width="2.5" stroke-linecap="round"/>',
      '      <circle cx="32" cy="49" r="2.2" fill="#7ee0a1"/>',
      '      <path d="M51 22a18 18 0 0 1 2 14" stroke="#ec7a1c" stroke-width="3" stroke-linecap="round"/>',
      '      <path d="M56 32l-3 5-4-3" stroke="#ec7a1c" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
      '    </svg>',
      '  </div>',
      '  <h2 id="ventiRotateTitle">Gire o celular para a horizontal</h2>',
      '  <p>Deite o aparelho para liberar a visão completa da faculdade, do DataLab e dos controles do jogo.</p>',
      '  <button type="button" id="ventiRotateLockBtn" class="venti-rotate-btn">Ativar tela cheia horizontal</button>',
      '</div>'
    ].join('');

    document.body.appendChild(overlay);

    const btn = overlay.querySelector('#ventiRotateLockBtn');
    if (btn) {
      btn.addEventListener('click', () => {
        lockLandscape(true);
      });
    }

    return overlay;
  }

  function updateOverlay() {
    if (!document.body) return;
    const overlay = ensureOverlay();
    const shouldShow = isMobile() && isPortrait() && !isEditableFocused();
    overlay.hidden = !shouldShow;
    document.documentElement.classList.toggle('is-portrait-blocked', shouldShow);
  }

  // Bloqueio extra de gestos de pinça no iOS Safari fora de campos de texto
  function preventAccidentalZoom() {
    const isInput = (target) =>
      target && target.closest && target.closest('input, textarea, [contenteditable="true"]');

    ['gesturestart', 'gesturechange', 'gestureend'].forEach((evt) => {
      document.addEventListener(
        evt,
        (e) => {
          if (!isInput(e.target)) e.preventDefault();
        },
        { passive: false }
      );
    });
  }

  function init() {
    preventAccidentalZoom();
    updateOverlay();

    window.addEventListener('resize', updateOverlay, { passive: true });
    window.addEventListener('orientationchange', () => {
      updateOverlay();
      setTimeout(updateOverlay, 180);
    });

    if (window.matchMedia) {
      const mql = window.matchMedia('(orientation: portrait)');
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', updateOverlay);
      } else if (typeof mql.addListener === 'function') {
        mql.addListener(updateOverlay);
      }
    }

    document.addEventListener('fullscreenchange', () => {
      if (document.fullscreenElement && isMobile()) {
        lockLandscape(false);
      }
      updateOverlay();
    });

    // Tenta travar em landscape automaticamente ao entrar em PWA ou no primeiro toque
    if (isMobile()) {
      if (isStandalone()) {
        lockLandscape(false);
      }
      const tryOnce = () => {
        lockLandscape(false);
      };
      window.addEventListener('pointerdown', tryOnce, { once: true, passive: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }

  window.VentiOrientation = {
    lockLandscape,
    isPortrait,
    isMobile,
    updateOverlay
  };
})();
