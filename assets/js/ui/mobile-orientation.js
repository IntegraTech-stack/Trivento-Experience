(function () {
  'use strict';

  const SHOW_DURATION_MS = 6500;
  const REAPPEAR_DELAY_MS = 22000;
  const DISMISS_COOLDOWN_MS = 45000;
  const AFTER_INSTALL_DELAY_MS = 1200;

  let hideTimer = null;
  let reappearTimer = null;
  let ceuAnim = null;
  let dismissedUntil = 0;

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

  // CONTRATO de prioridade: nunca mostrar enquanto o modal PWA estiver aberto
  const isInstallOpen = () => {
    if (document.body && document.body.classList.contains('venti-install-open')) return true;
    const installEl = document.getElementById('ventiInstall');
    if (installEl && !installEl.hidden) return true;
    return false;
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

  function clearTimers() {
    if (hideTimer) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
    if (reappearTimer) {
      clearTimeout(reappearTimer);
      reappearTimer = null;
    }
  }

  function stopCloudAnim() {
    if (ceuAnim && typeof ceuAnim.stop === 'function') {
      ceuAnim.stop();
    }
    ceuAnim = null;
  }

  function ensureOverlay() {
    let overlay = document.getElementById('ventiRotateOverlay');
    if (overlay) return overlay;

    overlay = document.createElement('aside');
    overlay.id = 'ventiRotateOverlay';
    overlay.className = 'venti-rotate-overlay';
    overlay.setAttribute('role', 'status');
    overlay.setAttribute('aria-live', 'polite');
    overlay.setAttribute('aria-labelledby', 'ventiRotateTitle');
    overlay.hidden = true;

    overlay.innerHTML = [
      '<div class="venti-rotate-card">',
      '  <canvas class="venti-rotate-ceu" aria-hidden="true"></canvas>',
      '  <div class="venti-rotate-body">',
      '    <div class="venti-rotate-icon-wrap" aria-hidden="true">',
      '      <svg class="venti-rotate-phone" viewBox="0 0 16 16" shape-rendering="crispEdges">',
      '        <path d="M5 1h6v1h1v12h-1v1H5v-1H4V2h1z" fill="#2B1429"/>',
      '        <path d="M5 2h6v12H5z" fill="#0b5a3c"/>',
      '        <path d="M6 3h4v9H6z" fill="#0f7a50"/>',
      '        <path d="M7 2h2v1H7z M7 13h2v1H7z" fill="#7ee0a1"/>',
      '        <path d="M13 4h1v2h1v2h-1v1h-1V6h1V5h-1z" fill="#ec7a1c"/>',
      '      </svg>',
      '    </div>',
      '    <div class="venti-rotate-copy">',
      '      <span class="venti-rotate-brand">Serra Dourada • Horizontal</span>',
      '      <strong id="ventiRotateTitle">Gire o celular para a horizontal</strong>',
      '      <p>Deite o aparelho para melhor visão do mapa e dos controles.</p>',
      '    </div>',
      '    <div class="venti-rotate-actions">',
      '      <button type="button" id="ventiRotateLockBtn" class="venti-rotate-btn">Tela cheia</button>',
      '      <button type="button" id="ventiRotateCloseBtn" class="venti-rotate-close" aria-label="Fechar aviso">×</button>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join('');

    document.body.appendChild(overlay);

    const lockBtn = overlay.querySelector('#ventiRotateLockBtn');
    if (lockBtn) {
      lockBtn.addEventListener('click', () => {
        lockLandscape(true);
      });
    }

    const closeBtn = overlay.querySelector('#ventiRotateCloseBtn');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        dismissedUntil = Date.now() + DISMISS_COOLDOWN_MS;
        hideOverlay(true);
      });
    }

    return overlay;
  }

  function hideOverlay(scheduleReappear) {
    const overlay = document.getElementById('ventiRotateOverlay');
    if (hideTimer) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
    stopCloudAnim();
    if (overlay) {
      overlay.classList.remove('is-visible');
      overlay.hidden = true;
    }
    document.documentElement.classList.remove('is-portrait-blocked');

    if (scheduleReappear && isMobile() && isPortrait() && !isInstallOpen() && !isEditableFocused()) {
      if (reappearTimer) clearTimeout(reappearTimer);
      const wait = Math.max(REAPPEAR_DELAY_MS, dismissedUntil - Date.now());
      reappearTimer = setTimeout(() => {
        reappearTimer = null;
        updateOverlay();
      }, wait);
    }
  }

  function showOverlay() {
    if (!document.body) return;
    const overlay = ensureOverlay();
    clearTimers();

    overlay.hidden = false;
    // Garante transição suave
    requestAnimationFrame(() => {
      overlay.classList.add('is-visible');
    });

    if (window.VentiCeu && typeof window.VentiCeu.ceu === 'function' && !ceuAnim) {
      const canvas = overlay.querySelector('.venti-rotate-ceu');
      if (canvas) {
        ceuAnim = window.VentiCeu.ceu(canvas);
      }
    }

    hideTimer = setTimeout(() => {
      hideTimer = null;
      hideOverlay(true);
    }, SHOW_DURATION_MS);
  }

  function updateOverlay() {
    if (!document.body) return;
    const shouldShow =
      isMobile() &&
      isPortrait() &&
      !isEditableFocused() &&
      !isInstallOpen() &&
      Date.now() >= dismissedUntil;

    if (!shouldShow) {
      clearTimers();
      hideOverlay(false);
      return;
    }

    const overlay = ensureOverlay();
    if (overlay.hidden) {
      showOverlay();
    }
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
      if (!isPortrait()) {
        dismissedUntil = 0;
        clearTimers();
      }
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

    // Contrato de prioridade com pwa-install.js
    window.addEventListener('venti:install-shown', () => {
      clearTimers();
      hideOverlay(false);
    });

    window.addEventListener('venti:install-closed', () => {
      clearTimers();
      reappearTimer = setTimeout(() => {
        reappearTimer = null;
        updateOverlay();
      }, AFTER_INSTALL_DELAY_MS);
    });

    document.addEventListener('fullscreenchange', () => {
      if (document.fullscreenElement && isMobile()) {
        lockLandscape(false);
      }
      updateOverlay();
    });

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
