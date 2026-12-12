/* Venti Experience — Interface "Jogadores Online"
   Consome exclusivamente a API pública DL.Online.Lobby (assets/js/online/lobbyPresence.js).
   Expõe:
     - DL.JogadoresOnline.montar(container) -> cleanup()   (modo embutido no celular)
     - DL.JogadoresOnline.abrir(), fechar(), alternar(), aberto (modo modal no jogo/menu) */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});

  const STATUS_LABEL = {
    jogando: 'Jogando',
    ausente: 'Ausente',
    menu: 'No menu',
  };

  function lobby() {
    return DL.Online && DL.Online.Lobby;
  }

  function statusKey(s) {
    if (s === 'jogando' || s === 'ausente' || s === 'menu') return s;
    return 'jogando';
  }

  function statusText(s) {
    return STATUS_LABEL[statusKey(s)] || 'Jogando';
  }

  function formatDuration(desde) {
    if (!desde || !Number.isFinite(Number(desde))) return '';
    const diffSec = Math.max(0, Math.floor((Date.now() - Number(desde)) / 1000));
    if (diffSec < 45) return 'agora';
    const min = Math.floor(diffSec / 60);
    if (min < 60) return min + ' min';
    const hrs = Math.floor(min / 60);
    const rem = min % 60;
    return rem ? hrs + 'h ' + rem + 'm' : hrs + 'h';
  }

  function roomDisplay(player) {
    const L = lobby();
    if (player && player.mapa) {
      return (L && typeof L.nomeMapa === 'function')
        ? L.nomeMapa(player.mapa)
        : String(player.mapa);
    }
    if (player && player.sala) {
      const parts = String(player.sala).split(':');
      const last = parts[parts.length - 1];
      return (L && typeof L.nomeMapa === 'function') ? L.nomeMapa(last) : last;
    }
    return statusKey(player && player.status) === 'menu' ? 'Menu inicial' : 'No mundo';
  }

  function currentRoomLabel() {
    const L = lobby();
    const R = DL.Online && DL.Online.Realtime;
    const sala = R && typeof R.sala === 'function' ? R.sala() : null;
    if (!sala) return '';
    const parts = String(sala).split(':');
    const mapa = parts[parts.length - 1];
    return (L && typeof L.nomeMapa === 'function') ? L.nomeMapa(mapa) : mapa;
  }

  function drawAvatar(canvas, player) {
    if (!canvas) return;
    const skin = (player && (player.skin || player.av)) || undefined;
    if (DL.Avatar && typeof DL.Avatar.desenharRetrato === 'function') {
      try {
        DL.Avatar.desenharRetrato(canvas, skin);
      } catch (_) {
        /* fallback silencioso */
      }
    }
  }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function bumpElement(node, timers) {
    if (!node) return;
    node.classList.remove('is-bump');
    if (typeof node.offsetWidth === 'number') void node.offsetWidth;
    node.classList.add('is-bump');
    const timer = setTimeout(() => {
      timers.delete(timer);
      node.classList.remove('is-bump');
    }, 260);
    timers.add(timer);
  }

  function sortPlayers(list) {
    return list.slice().sort((a, b) => {
      if (!!a.minha !== !!b.minha) return a.minha ? -1 : 1;
      const sa = statusKey(a.status) === 'jogando' ? 0 : 1;
      const sb = statusKey(b.status) === 'jogando' ? 0 : 1;
      if (sa !== sb) return sa - sb;
      return String(a.apelido || '').localeCompare(String(b.apelido || ''), 'pt-BR');
    });
  }

  function createPanelController(opts) {
    const embedded = !!(opts && opts.embedded);
    const onClose = opts && opts.onClose;

    let searchQuery = '';
    let detailPlayerId = null;
    let detailReturnFocus = null;
    let tickTimer = 0;
    let active = false;
    let prevTotal = -1;
    let prevRoomTotal = -1;
    const unsubs = [];
    const knownIds = new Set();
    const enteringIds = new Map();
    const leavingTimers = new Map(); // DOM node -> timer; each list owns its cards
    const bumpTimers = new Set();

    const panel = el('section', embedded ? 'jo-panel jo-panel--embedded' : 'jo-panel');

    // Header
    const head = el('header', 'jo-head');
    const headLeft = el('div', 'jo-head__left');
    const headMeta = el('div');
    const brand = el('span', 'jo-brand', 'Venti Experience');
    const titleRow = el('div', 'jo-title-row');
    const title = el('h2', 'jo-title', 'Jogadores Online');
    title.id = embedded ? 'joTitleEmbedded' : 'joTitle';

    const totalPill = el('span', 'jo-total-pill');
    const totalDot = el('span', 'jo-dot jo-dot--jogando');
    totalDot.setAttribute('aria-hidden', 'true');
    const totalText = el('span', null, '0 online');
    totalPill.appendChild(totalDot);
    totalPill.appendChild(totalText);

    titleRow.appendChild(title);
    titleRow.appendChild(totalPill);
    headMeta.appendChild(brand);
    headMeta.appendChild(titleRow);
    headLeft.appendChild(headMeta);

    const headActions = el('div', 'jo-head__actions');
    const connBadge = el('span', 'jo-conn-status');
    const connDot = el('span', 'jo-dot jo-dot--menu');
    connDot.setAttribute('aria-hidden', 'true');
    const connText = el('span', null, 'Conectando...');
    connBadge.appendChild(connDot);
    connBadge.appendChild(connText);

    const closeBtn = el('button', 'jo-close', 'Fechar ');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Fechar Jogadores Online');
    const kbd = el('kbd', null, 'Esc');
    closeBtn.appendChild(kbd);
    if (!embedded && typeof onClose === 'function') {
      closeBtn.addEventListener('click', onClose);
    }

    headActions.appendChild(connBadge);
    headActions.appendChild(closeBtn);
    head.appendChild(headLeft);
    head.appendChild(headActions);

    // Toolbar
    const toolbar = el('div', 'jo-toolbar');
    const searchWrap = el('label', 'jo-search-wrap');
    const searchIco = el('span', 'jo-search-ico', '🔍');
    searchIco.setAttribute('aria-hidden', 'true');
    const searchInput = el('input', 'jo-search');
    searchInput.type = 'search';
    searchInput.placeholder = 'Buscar por nickname ou sala...';
    searchInput.autocomplete = 'off';
    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value || '';
      render();
    });
    searchWrap.appendChild(searchIco);
    searchWrap.appendChild(searchInput);
    const hint = el('span', 'jo-hint', 'Clique em um jogador para ver detalhes');
    toolbar.appendChild(searchWrap);
    toolbar.appendChild(hint);

    // Body
    const body = el('div', 'jo-body');

    // Room section
    const roomSection = el('section', 'jo-section jo-section--room');
    const roomHead = el('div', 'jo-section__head');
    const roomTitle = el('h3', 'jo-section__title');
    const roomDot = el('span', 'jo-dot jo-dot--jogando');
    roomDot.setAttribute('aria-hidden', 'true');
    const roomCount = el('span', 'jo-count-badge', '0');
    roomTitle.appendChild(roomDot);
    roomTitle.appendChild(document.createTextNode('Na minha sala'));
    roomTitle.appendChild(roomCount);
    const roomLabel = el('span', 'jo-room-label');
    roomHead.appendChild(roomTitle);
    roomHead.appendChild(roomLabel);
    const roomList = el('ul', 'jo-grid');
    const roomEmpty = el('p', 'jo-empty', 'Nenhum jogador na mesma sala no momento.');
    roomEmpty.hidden = true;
    roomSection.appendChild(roomHead);
    roomSection.appendChild(roomList);
    roomSection.appendChild(roomEmpty);

    // All players section
    const allSection = el('section', 'jo-section');
    const allHead = el('div', 'jo-section__head');
    const allTitle = el('h3', 'jo-section__title');
    const allCount = el('span', 'jo-count-badge', '0');
    allTitle.appendChild(document.createTextNode('Todos os jogadores'));
    allTitle.appendChild(allCount);
    allHead.appendChild(allTitle);
    const allList = el('ul', 'jo-grid');
    const allEmpty = el('p', 'jo-empty', 'Nenhum jogador conectado no momento.');
    allEmpty.hidden = true;
    allSection.appendChild(allHead);
    allSection.appendChild(allList);
    allSection.appendChild(allEmpty);

    body.appendChild(roomSection);
    body.appendChild(allSection);

    // Inline player detail card
    const detailBox = el('div', 'jo-detail');
    detailBox.hidden = true;
    const detailCard = el('article', 'jo-detail__card');
    detailCard.setAttribute('role', 'dialog');
    detailCard.setAttribute('aria-modal', 'true');
    const detailClose = el('button', 'jo-detail__close', '✕');
    detailClose.type = 'button';
    detailClose.setAttribute('aria-label', 'Fechar detalhes');
    const detailAvatar = el('canvas', 'jo-detail__avatar');
    detailAvatar.width = 96;
    detailAvatar.height = 90;
    detailAvatar.setAttribute('aria-hidden', 'true');
    const detailName = el('h3', 'jo-detail__name');
    const detailBadges = el('div', 'jo-detail__badges');
    const detailAcad = el('span', 'academico-badge');
    detailAcad.hidden = true;
    const detailAtl = el('span', 'atl-badge');
    detailAtl.hidden = true;
    detailBadges.appendChild(detailAcad);
    detailBadges.appendChild(detailAtl);

    const detailRows = el('div', 'jo-detail__rows');
    function makeDetailRow(labelText) {
      const row = el('div', 'jo-detail__row');
      const lbl = el('span', null, labelText);
      const val = el('strong');
      row.appendChild(lbl);
      row.appendChild(val);
      detailRows.appendChild(row);
      return val;
    }
    const detailStatus = makeDetailRow('Status');
    const detailRoom = makeDetailRow('Sala atual');
    const detailTime = makeDetailRow('Tempo online');

    detailCard.appendChild(detailClose);
    detailCard.appendChild(detailAvatar);
    detailCard.appendChild(detailName);
    detailCard.appendChild(detailBadges);
    detailCard.appendChild(detailRows);
    detailBox.appendChild(detailCard);

    detailClose.addEventListener('click', closeDetail);
    detailBox.addEventListener('click', (ev) => {
      if (ev.target === detailBox) closeDetail();
    });
    if (embedded) {
      panel.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape' && !detailBox.hidden) {
          if (typeof ev.preventDefault === 'function') ev.preventDefault();
          if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
          if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
          closeDetail();
        }
      });
    }

    panel.appendChild(head);
    panel.appendChild(toolbar);
    panel.appendChild(body);
    panel.appendChild(detailBox);

    function buildCard(player, cardOpts) {
      const li = el('li');
      li.dataset.playerId = String(player.id);

      const btn = el('button', 'jo-card');
      btn.type = 'button';
      if (player.minha) btn.classList.add('is-me');
      if (enteringIds.has(String(player.id))) btn.classList.add('is-entering');

      const avatarWrap = el('span', 'jo-avatar-wrap');
      const canvas = el('canvas', 'jo-avatar');
      canvas.width = 48;
      canvas.height = 45;
      canvas.setAttribute('aria-hidden', 'true');
      drawAvatar(canvas, player);

      const stKey = statusKey(player.status);
      const dot = el('span', 'jo-dot jo-dot--' + stKey);
      dot.setAttribute('aria-hidden', 'true');
      avatarWrap.appendChild(canvas);
      avatarWrap.appendChild(dot);

      const info = el('span', 'jo-info');
      const nameRow = el('span', 'jo-name-row');
      const name = el('span', 'jo-name', player.apelido || 'Jogador');
      nameRow.appendChild(name);

      if (player.minha) {
        nameRow.appendChild(el('span', 'jo-you-tag', 'Você'));
      }

      const meta = el('span', 'jo-meta');
      const statusSpan = el(
        'span',
        'jo-status-text jo-status-text--' + stKey,
        cardOpts && cardOpts.roomMode ? 'Jogando' : statusText(stKey)
      );
      meta.appendChild(statusSpan);

      if (player.curso) {
        meta.appendChild(el('span', null, '·'));
        meta.appendChild(el('span', null, String(player.curso)));
      }

      const submeta = el('span', 'jo-submeta');
      submeta.appendChild(el('span', 'jo-room-chip', roomDisplay(player)));

      const dur = formatDuration(player.desde);
      if (dur) {
        submeta.appendChild(el('span', 'jo-time', '· ' + dur));
      }

      info.appendChild(nameRow);
      info.appendChild(meta);
      info.appendChild(submeta);

      btn.appendChild(avatarWrap);
      btn.appendChild(info);
      btn.addEventListener('click', () => openDetail(player));

      li.appendChild(btn);
      return li;
    }

    function reconcileList(container, players, cardOpts) {
      if (!container) return;
      let focusedPid = null;
      const activeEl = document.activeElement;
      if (activeEl) {
        const hitLi = Array.from(container.children || []).find(
          (li) => li === activeEl || li.firstChild === activeEl
        );
        if (hitLi && hitLi.dataset && hitLi.dataset.playerId) {
          focusedPid = hitLi.dataset.playerId;
        }
      }

      const nextIds = new Set(players.map((p) => String(p.id)));
      const children = Array.from(container.children || []);

      children.forEach((li) => {
        const pid = li.dataset && li.dataset.playerId;
        if (!pid || nextIds.has(pid)) return;
        const card = li.firstChild;
        if (card && !card.classList.contains('is-leaving')) {
          card.classList.add('is-leaving');
          const t = setTimeout(() => {
            leavingTimers.delete(li);
            if (li.parentNode === container) container.removeChild(li);
          }, 250);
          leavingTimers.set(li, t);
        }
      });

      const existingById = new Map();
      Array.from(container.children || []).forEach((li) => {
        const pid = li.dataset && li.dataset.playerId;
        if (pid && nextIds.has(pid)) existingById.set(pid, li);
      });

      players.forEach((player, index) => {
        const pid = String(player.id);
        const oldNode = existingById.get(pid);
        if (leavingTimers.has(oldNode)) {
          clearTimeout(leavingTimers.get(oldNode));
          leavingTimers.delete(oldNode);
        }
        const nextNode = buildCard(player, cardOpts);
        if (oldNode) {
          container.replaceChild(nextNode, oldNode);
        } else {
          const refNode = (container.children && container.children[index]) || null;
          container.insertBefore(nextNode, refNode);
        }
        if (focusedPid && pid === focusedPid && nextNode.firstChild && typeof nextNode.firstChild.focus === 'function') {
          nextNode.firstChild.focus();
        }
      });
    }

    function renderConnection() {
      const L = lobby();
      const online = !!(L && typeof L.conectado === 'function' && L.conectado());
      connBadge.classList.toggle('is-online', online);
      connText.textContent = online ? 'Tempo real ativo' : 'Conectando...';
      totalPill.classList.toggle('is-offline', !L);
    }

    function renderDetail(player) {
      if (!player) return;
      drawAvatar(detailAvatar, player);
      detailName.textContent = (player.apelido || 'Jogador') + (player.minha ? ' (Você)' : '');
      if (DL.Academico && typeof DL.Academico.badge === 'function') {
        DL.Academico.badge(detailAcad, player);
      } else {
        detailAcad.hidden = true;
      }
      const atl = DL.Atleticas && DL.Atleticas.get && DL.Atleticas.get(player.atletica);
      detailAtl.hidden = !atl;
      if (atl) {
        detailAtl.textContent = atl.completo;
        if (detailAtl.style && detailAtl.style.setProperty) {
          detailAtl.style.setProperty('--atl-a', atl.cores.fundo);
          detailAtl.style.setProperty('--atl-b', atl.cores.borda);
        }
      }
      detailStatus.textContent = statusText(player.status);
      detailRoom.textContent = roomDisplay(player);
      const dur = formatDuration(player.desde);
      detailTime.textContent = dur || 'Recém-conectado';
    }

    function openDetail(player) {
      if (!player) return;
      detailReturnFocus = document.activeElement;
      detailPlayerId = String(player.id);
      renderDetail(player);
      detailBox.hidden = false;
      if (typeof detailClose.focus === 'function') detailClose.focus();
    }

    function closeDetail() {
      if (detailBox.hidden) return;
      detailBox.hidden = true;
      detailPlayerId = null;
      const target = detailReturnFocus;
      detailReturnFocus = null;
      if (target && target.isConnected && typeof target.focus === 'function') {
        target.focus();
      }
    }

    function render() {
      if (!active) return;
      const L = lobby();
      renderConnection();

      const allPlayers = L && typeof L.jogadores === 'function' ? L.jogadores() : [];
      const roomPlayers = L && typeof L.naMinhaSala === 'function' ? L.naMinhaSala() : [];
      const total = L && typeof L.total === 'function' ? L.total() : allPlayers.length;

      if (knownIds.size === 0 && allPlayers.length > 0) {
        allPlayers.forEach((p) => knownIds.add(String(p.id)));
      }

      totalText.textContent = total === 1 ? '1 online' : total + ' online';
      if (prevTotal !== -1 && prevTotal !== total) bumpElement(totalPill, bumpTimers);
      prevTotal = total;

      const sortedRoom = sortPlayers(roomPlayers);
      roomCount.textContent = String(sortedRoom.length);
      if (prevRoomTotal !== -1 && prevRoomTotal !== sortedRoom.length) bumpElement(roomCount, bumpTimers);
      prevRoomTotal = sortedRoom.length;

      const lbl = currentRoomLabel();
      roomLabel.textContent = lbl ? 'Sala atual: ' + lbl : '';

      roomEmpty.hidden = sortedRoom.length > 0;
      reconcileList(roomList, sortedRoom, { roomMode: true });

      const q = searchQuery.trim().toLowerCase();
      const filteredAll = sortPlayers(
        q
          ? allPlayers.filter((p) => {
              const nick = String(p.apelido || '').toLowerCase();
              const room = roomDisplay(p).toLowerCase();
              return nick.includes(q) || room.includes(q);
            })
          : allPlayers
      );

      allCount.textContent = String(filteredAll.length);
      allEmpty.hidden = filteredAll.length > 0;
      allEmpty.textContent = q
        ? 'Nenhum jogador encontrado para "' + searchQuery.trim() + '".'
        : 'Nenhum jogador conectado no momento.';
      reconcileList(allList, filteredAll, { roomMode: false });

      if (detailPlayerId) {
        const updated = allPlayers.find((p) => String(p.id) === String(detailPlayerId));
        if (updated) renderDetail(updated);
        else closeDetail();
      }
    }

    function markEntering(player) {
      if (!player || !player.id) return;
      const pid = String(player.id);
      knownIds.add(pid);
      if (enteringIds.has(pid)) clearTimeout(enteringIds.get(pid));
      const t = setTimeout(() => enteringIds.delete(pid), 700);
      enteringIds.set(pid, t);
    }

    function subscribeLobby() {
      unsubscribeLobby();
      const L = lobby();
      if (!L || typeof L.on !== 'function') return;
      unsubs.push(
        L.on('entrou', (p) => {
          markEntering(p);
          render();
        }),
        L.on('saiu', (p) => {
          if (p && p.id) knownIds.delete(String(p.id));
          render();
        }),
        L.on('mudou', () => {
          render();
        }),
        L.on('conexao', () => {
          renderConnection();
        })
      );
    }

    function unsubscribeLobby() {
      while (unsubs.length) {
        const fn = unsubs.pop();
        try {
          if (typeof fn === 'function') fn();
        } catch (_) {}
      }
    }

    function clearTimers() {
      clearInterval(tickTimer);
      tickTimer = 0;
      enteringIds.forEach((t) => clearTimeout(t));
      enteringIds.clear();
      leavingTimers.forEach((t) => clearTimeout(t));
      leavingTimers.clear();
      bumpTimers.forEach((timer) => clearTimeout(timer));
      bumpTimers.clear();
    }

    function start() {
      if (active) {
        render();
        return;
      }
      active = true;
      subscribeLobby();
      render();
      clearInterval(tickTimer);
      tickTimer = setInterval(render, 20000);
    }

    function stop() {
      closeDetail();
      active = false;
      unsubscribeLobby();
      clearTimers();
    }

    return {
      panel,
      closeBtn,
      detailBox,
      start,
      stop,
      render,
      closeDetail,
      isDetailOpen: () => !detailBox.hidden,
    };
  }

  // Modo embutido (usado pelo celular: DL.JogadoresOnline.montar(view) -> cleanup)
  function montar(container) {
    if (!container) return () => {};
    const ctrl = createPanelController({ embedded: true });
    container.appendChild(ctrl.panel);
    ctrl.start();
    return function cleanup() {
      ctrl.stop();
      if (ctrl.panel.parentNode === container) {
        container.removeChild(ctrl.panel);
      }
    };
  }

  // Modo modal (usado fora do celular)
  let overlay = null;
  let modalCtrl = null;
  let modalOpen = false;
  let lockedByMe = false;
  let focusBefore = null;

  function ensureModal() {
    if (overlay) return;
    overlay = el('div', 'jo-overlay');
    overlay.id = 'jogadoresOnlineOverlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'joTitle');
    overlay.hidden = true;

    modalCtrl = createPanelController({ embedded: false, onClose: fechar });
    overlay.appendChild(modalCtrl.panel);
    overlay.addEventListener('click', (ev) => {
      if (ev.target === overlay) fechar();
    });
    document.body.appendChild(overlay);
  }

  function abrir() {
    ensureModal();
    if (modalOpen) {
      modalCtrl.render();
      return;
    }
    focusBefore = document.activeElement;
    modalOpen = true;
    lockedByMe = !!(DL.game && !DL.game.locked);
    if (lockedByMe) {
      DL.game.locked = true;
      if (DL.game.keys && typeof DL.game.keys.clear === 'function') DL.game.keys.clear();
    }
    overlay.hidden = false;
    overlay.classList.add('is-open');
    modalCtrl.start();
    if (modalCtrl.closeBtn && typeof modalCtrl.closeBtn.focus === 'function') {
      modalCtrl.closeBtn.focus();
    }
  }

  function fechar() {
    if (!modalOpen || !overlay) return;
    modalCtrl.stop();
    modalOpen = false;
    overlay.classList.remove('is-open');
    overlay.hidden = true;
    if (lockedByMe && DL.game) DL.game.locked = false;
    lockedByMe = false;
    if (focusBefore && focusBefore.isConnected && typeof focusBefore.focus === 'function') {
      focusBefore.focus();
    }
    focusBefore = null;
  }

  function alternar() {
    if (modalOpen) fechar();
    else abrir();
  }

  window.addEventListener('keydown', (ev) => {
    if (!modalOpen || !modalCtrl) return;
    if (ev.key === 'Escape') {
      if (typeof ev.preventDefault === 'function') ev.preventDefault();
      if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
      if (modalCtrl.isDetailOpen()) modalCtrl.closeDetail();
      else fechar();
    }
  }, true);

  DL.JogadoresOnline = {
    montar,
    abrir,
    fechar,
    alternar,
    get aberto() {
      return modalOpen;
    },
  };
})();
