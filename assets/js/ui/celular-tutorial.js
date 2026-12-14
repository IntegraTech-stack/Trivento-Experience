/* Guia do celular: cache por conta e sincronização sem alterar o save do mundo. */
(() => {
  'use strict';
  const DL = window.DL;
  if (!DL) return;
  let user = null, client = null, ready = false, done = false, step = -1, card = null, highlight = null;
  let generation = 0, syncing = false;
  const badges = [];
  const key = () => 'venti-cel-tutorial:' + (user ? user.id : 'local');
  const read = () => { try { return localStorage.getItem(key()) === 'true'; } catch (_) { return false; } };
  const write = () => { try { localStorage.setItem(key(), 'true'); } catch (_) { /* sessão continua utilizável */ } };
  const steps = [
    ['Seu celular', 'Abra pelo ícone do celular. No computador, você também pode usar Tab.', '.phone__screen'],
    ['Seus aplicativos', 'Escolha um ícone para abrir um aplicativo. A barra inferior retorna ao menu.', '#phoneHome'],
    ['Explore os aplicativos', 'Tarefas reúne as atividades dos cursos. Use a seta para voltar ao menu.', '#phoneAppView', 'tarefas'],
    ['Configurações', 'Ajuste letras, botões, música e efeitos para jogar do seu jeito.', '#phoneAppView', 'config'],
    ['Personalize seu celular', 'Escolha um tema e um papel de parede. Suas escolhas ficam salvas.', '#phoneAppView', 'temas'],
  ];
  function clearHighlight() {
    if (highlight) highlight.classList.remove('phone-tutorial-focus');
    highlight = null;
  }
  function dismiss() {
    step = -1;
    clearHighlight();
    if (card) card.remove();
    card = null;
  }
  async function sync() {
    if (!client || !user || !done || syncing) return;
    const id = user.id, version = generation;
    syncing = true;
    try {
      const result = await client.auth.getSession();
      const current = result.data && result.data.session && result.data.session.user;
      if (result.error || !current || current.id !== id || generation !== version) return;
      const response = await client.auth.updateUser({ data: { celular_tutorial: true } });
      if (response.error) throw response.error;
    } catch (_) { /* cache será reenviado no próximo acesso */ }
    finally {
      syncing = false;
      if (generation !== version && done) sync();
    }
  }
  function finish() {
    done = true;
    write();
    dismiss();
    refresh();
    sync();
    if (DL.Celular && DL.Celular.home) DL.Celular.home();
    const close = document.getElementById('phoneClose');
    if (close) close.focus();
  }
  function button(text, action) {
    const node = document.createElement('button');
    node.type = 'button'; node.textContent = text;
    node.addEventListener('click', action);
    return node;
  }
  function show(index) {
    if (!DL.Celular || !DL.Celular.abrir()) return;
    step = index;
    const data = steps[index];
    clearHighlight();
    if (DL.Celular.home) DL.Celular.home();
    if (data[3] && DL.Celular.abrirApp) DL.Celular.abrirApp(data[3]);
    highlight = document.querySelector(data[2]);
    if (highlight) highlight.classList.add('phone-tutorial-focus');
    if (card) card.remove();
    card = document.createElement('section');
    card.className = 'phone-tutorial';
    card.setAttribute('role', 'region');
    card.setAttribute('aria-label', 'Tutorial do celular');
    card.setAttribute('aria-live', 'polite');
    card.addEventListener('keydown', (event) => event.stopPropagation());
    card.addEventListener('keyup', (event) => event.stopPropagation());
    const progress = document.createElement('small'); progress.textContent = 'Passo ' + (index + 1) + ' de ' + steps.length;
    const title = document.createElement('h2'); title.textContent = data[0];
    const text = document.createElement('p'); text.textContent = data[1];
    const actions = document.createElement('div');
    if (index) actions.appendChild(button('Voltar', () => show(index - 1)));
    actions.appendChild(button('Pular', finish));
    const next = button(index === steps.length - 1 ? 'Concluir' : 'Avançar', () => index === steps.length - 1 ? finish() : show(index + 1));
    actions.appendChild(next);
    card.append(progress, title, text, actions);
    document.body.appendChild(card);
    next.focus();
  }
  function refresh() {
    if (!ready || done) {
      badges.forEach(({ badge }) => { badge.hidden = true; });
      return;
    }
    for (const id of ['phoneToggle', 'phoneHudButton']) {
      const anchor = document.getElementById(id);
      if (!anchor || badges.some((b) => b.anchor === anchor)) continue;
      const badge = button('?', (event) => { event.stopPropagation(); show(0); });
      badge.className = 'phone-tutorial-hint';
      badge.setAttribute('aria-label', 'Aprender a usar o celular');
      // Botões irmãos evitam aninhar controles interativos.
      anchor.parentNode.insertBefore(badge, anchor.nextSibling);
      badges.push({ anchor, badge });
    }
    badges.forEach(({ anchor, badge }) => {
      const bounds = anchor.getBoundingClientRect();
      badge.hidden = !ready || done || !DL.Celular || !DL.Celular.podeAbrir() || DL.Celular.aberto() || !bounds.width || !bounds.height;
      const raiz = document.documentElement;
      if (raiz && raiz.classList && raiz.classList.contains('hud-z')) {
        // HUD em zonas (celular): o botão está na fileira de cima; o "?" fica logo abaixo dele, sem cobrir o vizinho
        badge.style.left = Math.round(bounds.left + (bounds.width - 44) / 2) + 'px';
        badge.style.top = Math.round(bounds.bottom + 8) + 'px';
      } else {
        badge.style.left = Math.max(8, Math.min(window.innerWidth - 40, bounds.left + bounds.width - 25)) + 'px';
        badge.style.top = Math.max(8, bounds.top - 20) + 'px';
      }
    });
  }
  function load(next) {
    dismiss(); generation++;
    user = next && next.id ? next : null;
    done = read() || !!(user && user.user_metadata && user.user_metadata.celular_tutorial === true);
    ready = true;
    if (done) { write(); if (!(user && user.user_metadata && user.user_metadata.celular_tutorial === true)) sync(); }
    refresh();
  }
  DL.CelularTutorial = { iniciar: () => { if (ready) show(0); }, concluido: () => done };
  window.addEventListener('venti:cel-abriu', refresh);
  window.addEventListener('venti:cel-fechou', () => { dismiss(); refresh(); });
  window.addEventListener('resize', refresh);
  window.addEventListener('online', sync);
  // A disponibilidade muda nas cenas/mapas sem um evento único da HUD.
  window.setInterval(refresh, 1000);
  Promise.resolve(DL.Supa && DL.Supa.pronto).then((session) => {
    client = session && session.client;
    load(session && session.user);
    if (client && client.auth.onAuthStateChange) client.auth.onAuthStateChange((_event, session) => {
      const next = session && session.user;
      if ((next && next.id || null) !== (user && user.id || null)) load(next);
      else if (next && next.user_metadata && next.user_metadata.celular_tutorial === true && !done) load(next);
    });
  }).catch(() => load(null));
})();
