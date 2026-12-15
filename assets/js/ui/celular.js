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
    !document.body.classList.contains('teletransporte-on') && // (ui/celular-teletransporte.js: o efeito em andamento)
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
    if (opened) return true;
    if (!canOpen()) return false;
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
    som('abrir');
    emit('venti:cel-abriu');
    return true;
  }
  function shut() {
    if (!opened) return;
    opened = false;
    overlay.classList.remove('is-visible');
    toggle.setAttribute('aria-expanded', 'false');
    if (returnFocus && typeof returnFocus.focus === 'function') returnFocus.focus();
    returnFocus = null;
    closeTimer = window.setTimeout(finishClose, 420);
    som('fechar');
    emit('venti:cel-fechou');
  }
  function emit(name, detail) {
    try { window.dispatchEvent(new CustomEvent(name, { detail })); } catch (_) { /* navegador antigo */ }
  }

  // Som curto sintetizado (sem arquivos), no volume de efeitos das preferências (DL.Prefs).
  let audio = null;
  const TONS = {
    toque: [[880, 0.035, 'triangle', 0.05]],
    abrir: [[520, 0.06, 'sine', 0.06], [780, 0.08, 'sine', 0.05]],
    fechar: [[700, 0.05, 'sine', 0.05], [440, 0.08, 'sine', 0.045]],
    app: [[660, 0.05, 'sine', 0.045]],
    voltar: [[540, 0.05, 'sine', 0.04]],
    notificacao: [[988, 0.07, 'sine', 0.06], [1319, 0.12, 'sine', 0.05]],
  };
  function som(tipo) {
    const tons = TONS[tipo];
    if (!tons) return;
    const prefs = window.DL && window.DL.Prefs;
    const volume = prefs && typeof prefs.volume === 'function' ? Number(prefs.volume('efeitos')) : 0.7;
    if (!(volume > 0)) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audio = audio || new Ctx();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      let t = audio.currentTime;
      tons.forEach(([freq, dur, type, gain]) => {
        const osc = audio.createOscillator(), amp = audio.createGain();
        osc.type = type; osc.frequency.setValueAtTime(freq, t);
        amp.gain.setValueAtTime(0.0001, t);
        amp.gain.exponentialRampToValueAtTime(gain * volume, t + 0.008);
        amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(amp).connect(audio.destination);
        osc.start(t); osc.stop(t + dur + 0.02);
        t += dur * 0.8;
      });
    } catch (_) { /* áudio indisponível: segue sem som */ }
  }

  // Notificação estilo iOS: banner que desce do topo da tela do celular (aberto) ou sobe acima do widget (fechado).
  const fila = [];
  let banner = null, bannerTimer = 0;
  function notificar(texto, opcoes) {
    if (!texto) return;
    const o = opcoes || {};
    fila.push({ texto: String(texto), titulo: o.titulo ? String(o.titulo) : 'Venti', icone: o.icone ? String(o.icone) : '•', app: o.app || '' });
    if (!banner) proximaNotificacao();
  }
  function proximaNotificacao() {
    const item = fila.shift();
    if (!item) { banner = null; return; }
    const node = document.createElement('div');
    node.className = 'phone-banner' + (opened ? ' is-inside' : '');
    node.setAttribute('role', 'status');
    const icon = document.createElement('span'); icon.className = 'phone-banner__icon'; icon.textContent = item.icone;
    const copy = document.createElement('span'); copy.className = 'phone-banner__copy';
    const strong = document.createElement('strong'); strong.textContent = item.titulo;
    const p = document.createElement('span'); p.textContent = item.texto;
    copy.append(strong, p); node.append(icon, copy);
    const host = opened ? overlay.querySelector('.phone__screen') : document.body;
    host.appendChild(node);
    banner = node;
    if (!opened) toggle.classList.add('has-notification');
    if (item.app) node.addEventListener('click', () => {
      if (opened || open()) { if (window.DL.Celular.abrirApp) window.DL.Celular.abrirApp(item.app); }
    });
    som('notificacao');
    window.requestAnimationFrame(() => node.classList.add('is-in'));
    bannerTimer = window.setTimeout(() => {
      node.classList.remove('is-in');
      node.classList.add('is-out');
      window.setTimeout(() => { node.remove(); proximaNotificacao(); }, 320);
    }, 3600);
  }

  // Gesto da barra home (estilo iOS): arrastar para cima ou tocar → volta ao menu; já no menu → fecha.
  const gesture = overlay.querySelector('.phone__gesture');
  if (gesture) {
    gesture.removeAttribute('aria-hidden');
    gesture.setAttribute('role', 'button');
    gesture.setAttribute('tabindex', '0');
    gesture.setAttribute('aria-label', 'Barra de início: volta ao menu ou fecha o celular');
    let startY = null, pid = null;
    const acao = () => {
      const home = document.getElementById('phoneHome');
      if (home && home.hidden && window.DL.Celular.home) window.DL.Celular.home();
      else shut();
    };
    gesture.addEventListener('pointerdown', (e) => { startY = e.clientY; pid = e.pointerId; try { gesture.setPointerCapture(pid); } catch (_) {} gesture.classList.add('is-drag'); });
    gesture.addEventListener('pointermove', (e) => {
      if (startY == null || e.pointerId !== pid) return;
      const dy = Math.min(0, e.clientY - startY);
      gesture.style.setProperty('--drag', dy + 'px');
    });
    const fim = (e) => {
      if (startY == null || e.pointerId !== pid) return;
      const dy = e.clientY - startY;
      startY = null; pid = null;
      gesture.classList.remove('is-drag');
      gesture.style.removeProperty('--drag');
      if (e.type === 'pointerup' && dy < 6) acao(); // toque ou arrasto para cima
    };
    gesture.addEventListener('pointerup', fim);
    gesture.addEventListener('pointercancel', fim);
    gesture.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); acao(); } });
  }
  // Remove o ponto de notificação do widget ao abrir.
  window.addEventListener('venti:cel-abriu', () => toggle.classList.remove('has-notification'));
  document.addEventListener('pointerdown', (event) => {
    if (event.target === toggle || toggle.contains(event.target)) {
      lastPointerType = event.pointerType || '';
      return;
    }
    setPeek(false);
  }, true);
  document.addEventListener('keydown', (event) => {
    if (opened) {
      // Tab dentro do card do tutorial navega entre os botões dele; Esc continua fechando.
      const noTutorial = event.target && event.target.closest && event.target.closest('.phone-tutorial');
      if (event.code === 'Escape' || (event.code === 'Tab' && !noTutorial)) {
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
  // Outros módulos (ex.: Trivento Room tocando) abrem e fecham o celular por aqui.
  window.DL.Celular = Object.assign(window.DL.Celular || {}, {
    abrir: open, fechar: shut, aberto: () => opened, podeAbrir: canOpen,
    notificar, som,
  });

  // Mobile: botão próprio na HUD (o widget cortado do canto fica oculto via celular.css).
  // Criado aqui para não depender de markup extra no index.html.
  const shortcuts = document.querySelector('#touchControls .touch-controls__shortcuts');
  if (shortcuts && !document.getElementById('phoneHudButton')) {
    const hudButton = document.createElement('button');
    hudButton.id = 'phoneHudButton';
    hudButton.type = 'button';
    hudButton.className = 'touch-controls__action touch-controls__action--phone';
    hudButton.setAttribute('aria-controls', 'phoneOverlay');
    hudButton.setAttribute('aria-expanded', 'false');
    hudButton.setAttribute('aria-label', 'Abrir celular');
    hudButton.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges">' +
      '<rect x="4" y="1" width="8" height="14" fill="#2B1429"/>' +
      '<rect x="5" y="2" width="6" height="12" fill="#e2b23a"/>' +
      '<rect x="6" y="3" width="4" height="8" fill="#7ee0a1"/>' +
      '<rect x="7" y="12" width="2" height="1" fill="#2B1429"/>' +
      '<rect x="6" y="4" width="2" height="1" fill="#e4ffef"/></svg>';
    shortcuts.prepend(hudButton);
    hudButton.addEventListener('click', () => { if (opened) shut(); else open(); });
    new MutationObserver(() => hudButton.setAttribute('aria-expanded', toggle.getAttribute('aria-expanded') || 'false'))
      .observe(toggle, { attributes: true, attributeFilter: ['aria-expanded'] });
  }
})();