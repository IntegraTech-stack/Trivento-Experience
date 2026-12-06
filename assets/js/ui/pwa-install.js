(function () {
  'use strict';

  let pendingPrompt = null;
  const standalone = () =>
    window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  const ua = navigator.userAgent || '';
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);
  const isSafari = isIOS && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|FBIOS|Instagram/i.test(ua);
  const isAndroid = /Android/i.test(ua);

  // ?pwa=1 força a exibição (útil para conferir o visual no computador)
  const forcar = new URLSearchParams(location.search).get('pwa') === '1';
  const mobile = forcar || isIOS || isAndroid;

  let dismissed = false;
  try {
    dismissed = sessionStorage.getItem('venti-install-dismissed') === '1';
  } catch (_) {}

  let activeTab = isIOS ? 'ios' : 'android';
  let previousFocus = null;
  let anima = [];

  const panel = document.getElementById('ventiInstall');
  if (!panel) return;

  const ICONS = {
    dots:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="12" cy="19" r="2.2"/></svg>',
    download:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/></svg>',
    check:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>',
    share:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="M7.5 7.5L12 3l4.5 4.5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>',
    addHome:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8"/><path d="M8 12h8"/></svg>'
  };

  function buildPanelMarkup() {
    const painel = panel.querySelector('.venti-painel');
    if (!painel) return;

    painel.innerHTML = [
      '<span class="venti-pwa-badge">App Oficial • Serra Dourada / Trivento</span>',
      '<h2 id="ventiInstallTitle">Instale o App para Jogar em Tela Cheia</h2>',
      '<p id="ventiInstallMessage">Jogar pelo App Instalado (PWA) remove as barras do navegador, melhora o desempenho e deixa o jogo na sua tela inicial.</p>',
      '<ul class="venti-pwa-benefits">',
      '  <li>✓ Tela cheia horizontal</li>',
      '  <li>✓ Mais desempenho</li>',
      '  <li>✓ Ícone na tela inicial</li>',
      '</ul>',
      '<div class="venti-pwa-tabs" role="tablist" aria-label="Escolha o sistema do celular">',
      '  <button type="button" class="venti-pwa-tab" role="tab" id="ventiTabAndroid" data-tab="android" aria-selected="true">Android (Chrome / Edge)</button>',
      '  <button type="button" class="venti-pwa-tab" role="tab" id="ventiTabIos" data-tab="ios" aria-selected="false">iPhone / iOS (Safari)</button>',
      '</div>',
      '<div id="ventiPaneAndroid" role="tabpanel" aria-labelledby="ventiTabAndroid">',
      '  <button id="ventiInstallButton" class="venti-btn" type="button" hidden>Instalar App Agora (1 Clique)</button>',
      '  <ol id="ventiInstallGuideAndroid" class="venti-passos">',
      '    <li><span class="venti-icone">' + ICONS.dots + '</span><span><b>1.</b> Toque nos <strong>3 pontinhos (⋮)</strong> no canto superior direito do navegador.</span></li>',
      '    <li><span class="venti-icone">' + ICONS.download + '</span><span><b>2.</b> Toque em <strong>“Instalar aplicativo”</strong> ou <strong>“Adicionar à tela inicial”</strong>.</span></li>',
      '    <li><span class="venti-icone">' + ICONS.check + '</span><span><b>3.</b> Confirme em <strong>“Instalar”</strong> e abra o jogo pelo novo ícone na tela inicial.</span></li>',
      '  </ol>',
      '</div>',
      '<div id="ventiPaneIos" role="tabpanel" aria-labelledby="ventiTabIos" hidden>',
      '  <div class="venti-pwa-alert" id="ventiIosSafariAlert">',
      '    <strong>Atenção no iPhone/iPad:</strong> é necessário abrir este endereço pelo navegador <strong>Safari</strong> para instalar o app.',
      '  </div>',
      '  <ol id="ventiInstallGuide" class="venti-passos">',
      '    <li><span class="venti-icone">' + ICONS.share + '</span><span><b>1.</b> Toque no ícone de <strong>Compartilhar</strong> (quadrado com seta para cima) na barra inferior.</span></li>',
      '    <li><span class="venti-icone">' + ICONS.addHome + '</span><span><b>2.</b> Role para baixo e toque em <strong>“Adicionar à Tela de Início”</strong>.</span></li>',
      '    <li><span class="venti-icone">' + ICONS.check + '</span><span><b>3.</b> Toque em <strong>“Adicionar”</strong> no canto superior direito e abra pelo novo ícone.</span></li>',
      '  </ol>',
      '</div>',
      '<button id="ventiInstallSkip" class="venti-btn venti-btn--fantasma" type="button">Continuar no navegador</button>'
    ].join('');
  }

  buildPanelMarkup();

  const installBtn = document.getElementById('ventiInstallButton');
  const skipBtn = document.getElementById('ventiInstallSkip');
  const messageEl = document.getElementById('ventiInstallMessage');
  const tabAndroid = document.getElementById('ventiTabAndroid');
  const tabIos = document.getElementById('ventiTabIos');
  const paneAndroid = document.getElementById('ventiPaneAndroid');
  const paneIos = document.getElementById('ventiPaneIos');
  const iosAlert = document.getElementById('ventiIosSafariAlert');

  function setTab(tab) {
    activeTab = tab === 'ios' ? 'ios' : 'android';
    const isIosTab = activeTab === 'ios';

    if (tabAndroid) tabAndroid.setAttribute('aria-selected', String(!isIosTab));
    if (tabIos) tabIos.setAttribute('aria-selected', String(isIosTab));
    if (paneAndroid) paneAndroid.hidden = isIosTab;
    if (paneIos) paneIos.hidden = !isIosTab;

    if (installBtn) {
      installBtn.hidden = isIosTab || !pendingPrompt;
    }

    if (iosAlert && isIOS && !isSafari) {
      iosAlert.innerHTML =
        '<strong>Você não está no Safari!</strong> Copie este link e abra no <strong>Safari</strong> para liberar a opção “Adicionar à Tela de Início”.';
    }
  }

  if (tabAndroid) tabAndroid.addEventListener('click', () => setTab('android'));
  if (tabIos) tabIos.addEventListener('click', () => setTab('ios'));

  function close() {
    const wasOpen = !panel.hidden;
    panel.hidden = true;
    if (document.body) document.body.classList.remove('venti-install-open');
    anima.forEach((a) => {
      if (a && typeof a.stop === 'function') a.stop();
    });
    anima = [];
    if (wasOpen) {
      window.dispatchEvent(new CustomEvent('venti:install-closed'));
    }
    if (previousFocus && previousFocus.isConnected) previousFocus.focus();
  }

  function show(forceOpen) {
    if (standalone()) return;
    if (!forceOpen && (!mobile || dismissed || (window.VentiPreload && !window.VentiPreload.complete))) {
      return;
    }

    setTab(activeTab);

    if (panel.hidden) {
      previousFocus = document.activeElement;
      panel.hidden = false;
      if (document.body) document.body.classList.add('venti-install-open');
      window.dispatchEvent(new CustomEvent('venti:install-shown'));
      if (window.VentiCeu && !anima.length) {
        const ceu = panel.querySelector('.venti-ceu');
        const mascote = document.getElementById('ventiMascote');
        if (ceu) anima.push(window.VentiCeu.ceu(ceu));
        if (mascote) anima.push(window.VentiCeu.mascote(mascote));
      }
      const focusTarget = !installBtn.hidden ? installBtn : skipBtn;
      if (focusTarget) focusTarget.focus();
    }
  }

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    pendingPrompt = event;
    if (!isIOS) activeTab = 'android';
    if (installBtn) installBtn.hidden = activeTab === 'ios';
    show(false);
  });

  window.addEventListener('appinstalled', () => {
    pendingPrompt = null;
    dismissed = true;
    close();
  });

  if (window.matchMedia) {
    const standaloneMql = window.matchMedia('(display-mode: standalone)');
    const onStandaloneChange = () => {
      if (standalone()) close();
    };
    if (typeof standaloneMql.addEventListener === 'function') {
      standaloneMql.addEventListener('change', onStandaloneChange);
    } else if (typeof standaloneMql.addListener === 'function') {
      standaloneMql.addListener(onStandaloneChange);
    }
  }

  window.addEventListener('venti:ready', () => show(false));

  if (skipBtn) {
    skipBtn.addEventListener('click', () => {
      dismissed = true;
      try {
        sessionStorage.setItem('venti-install-dismissed', '1');
      } catch (_) {}
      close();
    });
  }

  panel.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (event.key === 'Escape' && skipBtn) skipBtn.click();
    if (event.key !== 'Tab') return;
    const buttons = Array.from(panel.querySelectorAll('button')).filter(
      (el) => !el.hidden && !el.disabled && el.offsetParent !== null
    );
    if (!buttons.length) return;
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      if (!pendingPrompt) return;
      const prompt = pendingPrompt;
      pendingPrompt = null;
      installBtn.disabled = true;
      try {
        await prompt.prompt();
        const choice = await prompt.userChoice;
        if (choice.outcome === 'accepted') {
          dismissed = true;
          close();
        } else if (messageEl) {
          messageEl.textContent =
            'Sem problemas! Você pode instalar depois seguindo os 3 passos abaixo.';
        }
      } catch (_) {
        if (messageEl) {
          messageEl.textContent =
            'Use os 3 passos abaixo para instalar pelo menu do navegador ou continue jogando por aqui.';
        }
      } finally {
        installBtn.disabled = false;
        installBtn.hidden = activeTab === 'ios' || !pendingPrompt;
      }
    });
  }

  show(false);

  if ('serviceWorker' in navigator && window.isSecureContext) {
    const register = () =>
      navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .catch((error) => console.warn('[Venti PWA] Registro indisponível:', error));
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
  }

  window.VentiPWA = {
    open: () => show(true),
    close,
    isStandalone: standalone
  };
})();
