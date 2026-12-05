(function () {
  'use strict';
  let pendingPrompt = null;
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const safari = ios && /Safari/.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(navigator.userAgent);
  // ?pwa=1 força a tela (para conferir o visual no computador)
  const forcar = new URLSearchParams(location.search).get('pwa') === '1';
  const mobile = forcar || ios || /Android/.test(navigator.userAgent);
  let dismissed = false;
  try { dismissed = sessionStorage.getItem('venti-install-dismissed') === '1'; } catch (_) {}
  let previousFocus;
  const panel = document.getElementById('ventiInstall');
  const install = document.getElementById('ventiInstallButton');
  const guide = document.getElementById('ventiInstallGuide');
  const message = document.getElementById('ventiInstallMessage');
  let anima = [];
  function close() {
    panel.hidden = true;
    anima.forEach((a) => a.stop()); anima = [];
    if (previousFocus && previousFocus.isConnected) previousFocus.focus();
  }
  function show() {
    if (standalone() || !mobile || dismissed || (window.VentiPreload && !window.VentiPreload.complete)) return;
    install.hidden = !pendingPrompt;
    guide.hidden = !(safari || forcar);
    message.textContent = safari ? 'Jogue em tela cheia e acesse direto da Tela de Início.' : pendingPrompt ? 'Instale para abrir em tela cheia e carregar mais rápido nas próximas visitas.' : ios ? 'Abra este endereço no Safari para adicionar o jogo à Tela de Início.' : 'No menu do navegador (⋮), escolha “Instalar app” ou “Adicionar à tela inicial”, se disponível.';
    if (panel.hidden) {
      previousFocus = document.activeElement; panel.hidden = false;
      if (window.VentiCeu && !anima.length) anima = [window.VentiCeu.ceu(panel.querySelector('.venti-ceu')), window.VentiCeu.mascote(document.getElementById('ventiMascote'))];
      (pendingPrompt ? install : document.getElementById('ventiInstallSkip')).focus(); }
  }
  window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); pendingPrompt = event; show(); });
  window.addEventListener('appinstalled', () => { pendingPrompt = null; dismissed = true; close(); });
  window.matchMedia('(display-mode: standalone)').addEventListener('change', () => { if (standalone()) close(); });
  window.addEventListener('venti:ready', show);
  document.getElementById('ventiInstallSkip').addEventListener('click', () => {
    dismissed = true;
    try { sessionStorage.setItem('venti-install-dismissed', '1'); } catch (_) {}
    close();
  });
  panel.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (event.key === 'Escape') document.getElementById('ventiInstallSkip').click();
    if (event.key !== 'Tab') return;
    const buttons = Array.from(panel.querySelectorAll('button')).filter((el) => !el.hidden && !el.disabled);
    const first = buttons[0], last = buttons[buttons.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });
  install.addEventListener('click', async () => {
    if (!pendingPrompt) return;
    const prompt = pendingPrompt;
    pendingPrompt = null;
    install.disabled = true;
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === 'accepted') { dismissed = true; close(); }
      else message.textContent = 'Você pode instalar depois pelo menu do navegador.';
    } catch (_) { message.textContent = 'Use o menu do navegador para instalar ou continue jogando por aqui.'; }
    finally { install.disabled = false; install.hidden = !pendingPrompt; }
  });
  show();
  if ('serviceWorker' in navigator && window.isSecureContext) {
    const register = () => navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch((error) => console.warn('[Venti PWA] Registro indisponível:', error));
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
  }
})();
