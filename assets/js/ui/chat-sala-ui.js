/* Venti Experience — Interface do Chat da Sala (canto inferior esquerdo) e
   Balões de Fala estilo Habbo sobre a cabeça dos personagens.
   Consome DL.ChatSala (assets/js/chat-sala.js) de forma defensiva. */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});
  const MAX_MSGS = 50;
  const MAX_BUBBLES_ATOR = 3;
  const BUBBLE_FADE_MS = 6400;
  const BUBBLE_LIFE_MS = 7000;
  const NOMES_MAPA = {
    aeroporto: 'Aeroporto',
    faculdade: 'Faculdade',
    rua: 'Rua',
    lago: 'Lago',
    datalab: 'DataLab',
    praca: 'Praça Jovem',
  };

  let root = null;
  let headTitulo = null;
  let badge = null;
  let toggleBtn = null;
  let lista = null;
  let vazioEl = null;
  let erroEl = null;
  let form = null;
  let input = null;
  let contEl = null;
  let enviarBtn = null;
  let baloesRoot = null;

  let minimizado = false;
  let naoLidas = 0;
  let enviando = false;
  let salaAtual = null;
  let seqSala = 0;
  let erroTimer = 0;
  let digitandoTimer = 0;
  let rafId = 0;
  let meuUserId = null;
  let iniciado = false;

  const idsVistos = new Set();
  const posRemotas = new Map();
  const baloesPorUsuario = new Map(); // userId -> { wrap, items: [] }
  const unsubs = [];

  function limite() {
    return (DL.ChatSala && Number.isFinite(DL.ChatSala.LIMITE) && DL.ChatSala.LIMITE > 0)
      ? DL.ChatSala.LIMITE
      : 150;
  }

  function tituloSala(sala) {
    if (!sala) return 'Chat da Sala';
    const parts = String(sala).split(':');
    const mapa = parts[parts.length - 1];
    return 'Chat · ' + (NOMES_MAPA[mapa] || mapa);
  }

  function atualizarContador() {
    if (!input || !contEl) return;
    const lim = limite();
    const len = input.value.length;
    contEl.textContent = len + '/' + lim;
    contEl.classList.toggle('is-near', len >= lim - 20);
  }

  function notificarDigitando(ativo) {
    clearTimeout(digitandoTimer);
    digitandoTimer = 0;
    if (DL.ChatSala && typeof DL.ChatSala.digitando === 'function') {
      DL.ChatSala.digitando(!!ativo);
    }
  }
  function mostrarErro(msg) {
    if (!erroEl) return;
    clearTimeout(erroTimer);
    if (!msg) {
      erroEl.textContent = '';
      erroEl.hidden = true;
      return;
    }
    erroEl.textContent = String(msg);
    erroEl.hidden = false;
    erroTimer = setTimeout(() => {
      if (erroEl) {
        erroEl.textContent = '';
        erroEl.hidden = true;
      }
    }, 3500);
  }

  function atualizarBadge() {
    if (!badge) return;
    if (minimizado && naoLidas > 0) {
      badge.textContent = naoLidas > 99 ? '99+' : String(naoLidas);
      badge.hidden = false;
    } else {
      badge.textContent = '';
      badge.hidden = true;
    }
  }

  function definirMinimizado(on) {
    minimizado = !!on;
    if (!root || !toggleBtn) return;
    root.classList.toggle('is-minimized', minimizado);
    toggleBtn.setAttribute('aria-expanded', String(!minimizado));
    toggleBtn.setAttribute('aria-label', minimizado ? 'Expandir chat' : 'Minimizar chat');
    toggleBtn.textContent = minimizado ? '+' : '_';
    if (!minimizado) {
      naoLidas = 0;
      if (lista) lista.scrollTop = lista.scrollHeight;
    }
    atualizarBadge();
  }

  function desenharRosto(canvas, skin) {
    if (!canvas || typeof canvas.getContext !== 'function') return;
    const g = canvas.getContext('2d');
    if (!g) return;
    const w = canvas.width;
    const h = canvas.height;
    g.clearRect(0, 0, w, h);
    g.imageSmoothingEnabled = false;

    const look = DL.Avatar && typeof DL.Avatar.look === 'function'
      ? DL.Avatar.look(skin)
      : (DL.LOOKS && DL.LOOKS.player);
    if (look && typeof DL.makeSheet === 'function') {
      try {
        const sheet = DL.makeSheet(look);
        const frame = sheet && sheet.down && sheet.down.idle;
        if (frame) {
          // Recorta a região do rosto/cabeça do sprite (22x31)
          g.drawImage(frame, 3, 1, 16, 15, 0, 0, w, h);
          return;
        }
      } catch (_) { /* fallback abaixo */ }
    }
    g.fillStyle = (look && look.skin) || '#c98e66';
    g.fillRect(3, 3, w - 6, h - 6);
    g.fillStyle = (look && look.hair) || '#29313b';
    g.fillRect(3, 2, w - 6, 5);
  }

  function limparLista() {
    idsVistos.clear();
    if (!lista) return;
    while (lista.firstChild) lista.removeChild(lista.firstChild);
    if (vazioEl) {
      vazioEl.hidden = false;
      lista.appendChild(vazioEl);
    }
  }

  function adicionarMensagemNaLista(msg, forcarScroll) {
    if (!lista || !msg || !msg.texto) return;
    if (msg.id && idsVistos.has(msg.id)) return;
    if (msg.id) idsVistos.add(msg.id);

    if (vazioEl && vazioEl.parentNode === lista) {
      vazioEl.hidden = true;
    }

    const pertoDoFim = (lista.scrollHeight - lista.scrollTop - lista.clientHeight) < 28;
    const linha = document.createElement('div');
    if (msg.id) linha.setAttribute('data-msg-id', String(msg.id));

    if (msg.tipo === 'sistema') {
      linha.className = 'chat-sala__linha chat-sala__linha--sistema';
      linha.textContent = '[Sistema] ' + String(msg.texto);
    } else {
      linha.className = 'chat-sala__linha' + (msg.minha ? ' chat-sala__linha--minha' : '');
      const nick = document.createElement('span');
      nick.className = 'chat-sala__nick';
      nick.textContent = String(msg.nickname || 'Jogador') + ': ';
      const txt = document.createElement('span');
      txt.textContent = String(msg.texto);
      linha.appendChild(nick);
      if (DL.Academico) {
        const badge = document.createElement('span');
        DL.Academico.badge(badge, msg);
        linha.appendChild(badge);
      }
      linha.appendChild(txt);
    }

    lista.appendChild(linha);

    // Mantém no máximo 50 mensagens no histórico visual
    while (lista.querySelectorAll('.chat-sala__linha').length > MAX_MSGS) {
      const primeira = lista.querySelector('.chat-sala__linha');
      if (!primeira) break;
      const oldId = primeira.getAttribute('data-msg-id');
      if (oldId) idsVistos.delete(oldId);
      primeira.remove();
    }

    if (forcarScroll || msg.minha || pertoDoFim) {
      lista.scrollTop = lista.scrollHeight;
    }
  }

  function removerBalaoItem(grupo, item) {
    clearTimeout(item.fadeTimer);
    clearTimeout(item.rmTimer);
    if (item.el && item.el.parentNode) item.el.remove();
    const idx = grupo.items.indexOf(item);
    if (idx >= 0) grupo.items.splice(idx, 1);
    if (!grupo.items.length && !grupo.typingEl) {
      if (grupo.wrap && grupo.wrap.parentNode) grupo.wrap.remove();
      baloesPorUsuario.delete(grupo.userId);
    }
  }

  function removerDigitando(userId) {
    const uid = String(userId || '');
    const grupo = baloesPorUsuario.get(uid);
    if (!grupo || !grupo.typingEl) return;
    if (grupo.typingEl.parentNode) grupo.typingEl.remove();
    grupo.typingEl = null;
    if (!grupo.items.length) {
      if (grupo.wrap && grupo.wrap.parentNode) grupo.wrap.remove();
      baloesPorUsuario.delete(uid);
    }
  }

  function aoMudarDigitando(ev) {
    if (!baloesRoot || !ev || !salaAtual) return;
    const uid = String(ev.userId || (ev.minha ? 'local' : ''));
    if (!uid) return;
    if (!ev.digitando) {
      removerDigitando(uid);
      return;
    }

    let grupo = baloesPorUsuario.get(uid);
    if (!grupo) {
      const wrap = document.createElement('div');
      wrap.className = 'chat-baloes__ator';
      baloesRoot.appendChild(wrap);
      grupo = { userId: uid, minha: !!ev.minha, wrap, items: [], typingEl: null };
      baloesPorUsuario.set(uid, grupo);
    } else if (ev.minha) {
      grupo.minha = true;
    }

    if (!grupo.typingEl) {
      const mini = document.createElement('div');
      mini.className = 'chat-balao-digitando';
      for (let i = 0; i < 3; i++) {
        const dot = document.createElement('span');
        dot.className = 'chat-balao-digitando__dot';
        mini.appendChild(dot);
      }
      grupo.wrap.appendChild(mini);
      grupo.typingEl = mini;
    }

    const pos = obterPosicaoAtor(uid, grupo.minha);
    if (pos) {
      grupo.wrap.style.visibility = 'visible';
      grupo.wrap.style.transform = 'translate3d(' + pos.x + 'px,' + pos.y + 'px,0)';
    } else {
      grupo.wrap.style.visibility = 'hidden';
    }
    iniciarLoopBaloes();
  }

  function limparBaloes() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    for (const grupo of baloesPorUsuario.values()) {
      for (const item of grupo.items) {
        clearTimeout(item.fadeTimer);
        clearTimeout(item.rmTimer);
      }
      if (grupo.wrap && grupo.wrap.parentNode) grupo.wrap.remove();
    }
    baloesPorUsuario.clear();
  }

  function removerMensagemPorId(id) {
    if (!id) return;
    const key = String(id);
    idsVistos.delete(key);
    if (lista) {
      const node = lista.querySelector('[data-msg-id="' + key.replace(/"/g, '\\"') + '"]');
      if (node) node.remove();
    }
    for (const grupo of Array.from(baloesPorUsuario.values())) {
      for (const item of grupo.items.slice()) {
        if (item.id === key) removerBalaoItem(grupo, item);
      }
    }
  }

  function obterPosicaoAtor(userId, minha) {
    const game = DL.game;
    const sc = game && game.scene;
    if (!sc || typeof sc.worldToScreen !== 'function') return null;

    let alvo = null;
    if (minha || (meuUserId && userId === meuUserId)) {
      alvo = game.player;
    } else {
      const rem = DL.Online && DL.Online.Remotos;
      if (rem && typeof rem.ator === 'function') {
        alvo = rem.ator(userId);
      }
      if (!alvo) {
        alvo = posRemotas.get(userId) || null;
      }
    }

    if (!alvo || alvo.hidden || !Number.isFinite(alvo.x) || !Number.isFinite(alvo.y)) return null;
    const p = sc.worldToScreen(alvo.x, alvo.y, (alvo.z || 0) + 42);
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
    if (p.x < -80 || p.x > window.innerWidth + 80 || p.y < -40 || p.y > window.innerHeight + 80) {
      return null;
    }
    return { x: Math.round(p.x), y: Math.round(p.y) };
  }

  function atualizarPosicoesBaloes() {
    rafId = 0;
    if (!baloesPorUsuario.size || !salaAtual) return;
    for (const grupo of baloesPorUsuario.values()) {
      const pos = obterPosicaoAtor(grupo.userId, grupo.minha);
      if (!pos) {
        grupo.wrap.style.visibility = 'hidden';
      } else {
        grupo.wrap.style.visibility = 'visible';
        grupo.wrap.style.transform = 'translate3d(' + pos.x + 'px,' + pos.y + 'px,0)';
      }
    }
    rafId = requestAnimationFrame(atualizarPosicoesBaloes);
  }

  function iniciarLoopBaloes() {
    if (!rafId && baloesPorUsuario.size && typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(atualizarPosicoesBaloes);
    }
  }

  function criarBalaoHabbo(msg) {
    if (!baloesRoot || !msg || msg.tipo !== 'chat' || !msg.texto || !salaAtual) return;
    const uid = String(msg.userId || (msg.minha ? 'local' : 'anon'));

    let grupo = baloesPorUsuario.get(uid);
    if (!grupo) {
      const wrap = document.createElement('div');
      wrap.className = 'chat-baloes__ator';
      baloesRoot.appendChild(wrap);
      grupo = { userId: uid, minha: !!msg.minha, wrap, items: [], typingEl: null };
      baloesPorUsuario.set(uid, grupo);
    } else if (msg.minha) {
      grupo.minha = true;
    }

    while (grupo.items.length >= MAX_BUBBLES_ATOR) {
      removerBalaoItem(grupo, grupo.items[0]);
    }

    const balao = document.createElement('div');
    balao.className = 'chat-balao';
    if (msg.id) balao.setAttribute('data-msg-id', String(msg.id));

    const avatar = document.createElement('canvas');
    avatar.className = 'chat-balao__avatar';
    avatar.width = 20;
    avatar.height = 20;
    avatar.setAttribute('aria-hidden', 'true');
    desenharRosto(avatar, msg.skin);

    const corpo = document.createElement('div');
    corpo.className = 'chat-balao__corpo';
    const nick = document.createElement('span');
    nick.className = 'chat-balao__nick';
    nick.textContent = String(msg.nickname || 'Jogador') + ': ';
    const texto = document.createElement('span');
    texto.className = 'chat-balao__texto';
    texto.textContent = String(msg.texto);
    corpo.appendChild(nick);
    corpo.appendChild(texto);

    balao.appendChild(avatar);
    balao.appendChild(corpo);
    if (grupo.typingEl && grupo.typingEl.parentNode === grupo.wrap) {
      grupo.wrap.insertBefore(balao, grupo.typingEl);
    } else {
      grupo.wrap.appendChild(balao);
    }

    const item = {
      id: msg.id ? String(msg.id) : null,
      el: balao,
      fadeTimer: setTimeout(() => balao.classList.add('is-fading'), BUBBLE_FADE_MS),
      rmTimer: setTimeout(() => removerBalaoItem(grupo, item), BUBBLE_LIFE_MS),
    };
    grupo.items.push(item);

    const pos = obterPosicaoAtor(uid, grupo.minha);
    if (pos) {
      grupo.wrap.style.visibility = 'visible';
      grupo.wrap.style.transform = 'translate3d(' + pos.x + 'px,' + pos.y + 'px,0)';
    } else {
      grupo.wrap.style.visibility = 'hidden';
    }
    iniciarLoopBaloes();
  }

  async function enviarMensagem() {
    if (enviando || !input || !DL.ChatSala || typeof DL.ChatSala.enviar !== 'function') return;
    const texto = input.value.trim();
    if (!texto) return;

    notificarDigitando(false);
    enviando = true;
    if (enviarBtn) enviarBtn.disabled = true;
    mostrarErro('');

    try {
      const res = await DL.ChatSala.enviar(texto);
      if (res && res.ok) {
        input.value = '';
        atualizarContador();
      } else {
        mostrarErro((res && res.erro) || 'Não foi possível enviar a mensagem.');
      }
    } catch (_) {
      mostrarErro('Não foi possível enviar a mensagem.');
    } finally {
      enviando = false;
      if (enviarBtn) enviarBtn.disabled = false;
    }
  }

  function limparChat() {
    clearTimeout(digitandoTimer);
    digitandoTimer = 0;
    clearTimeout(erroTimer);
    erroTimer = 0;
    limparBaloes();
    limparLista();
    posRemotas.clear();
    mostrarErro('');
    naoLidas = 0;
    atualizarBadge();
  }

  function aoMudarSala(novaSala) {
    const sala = novaSala || null;
    salaAtual = sala;

    limparChat();

    if (!root) return;
    if (!sala) {
      root.hidden = true;
      if (input && document.activeElement === input) input.blur();
      document.body.classList.remove('chat-typing');
      return;
    }

    root.hidden = false;
    if (headTitulo) headTitulo.textContent = tituloSala(sala);
  }

  function aoReceberMensagem(msg) {
    if (!msg) return;
    if (msg.sala && salaAtual && msg.sala !== salaAtual) return;
    adicionarMensagemNaLista(msg, false);
    if (minimizado && !msg.minha) {
      naoLidas++;
      atualizarBadge();
    }
    if (msg.tipo === 'chat') {
      if (msg.userId || msg.minha) removerDigitando(msg.userId || 'local');
      criarBalaoHabbo(msg);
    }
  }

  function construirDom() {
    if (root) return;

    baloesRoot = document.createElement('div');
    baloesRoot.id = 'chatBaloes';
    baloesRoot.className = 'chat-baloes';
    baloesRoot.setAttribute('aria-hidden', 'true');
    document.body.appendChild(baloesRoot);

    root = document.createElement('section');
    root.id = 'chatSala';
    root.className = 'chat-sala';
    root.setAttribute('aria-label', 'Chat da sala');
    root.hidden = true;

    const lim = limite();
    root.innerHTML =
      '<header class="chat-sala__head">' +
        '<div class="chat-sala__titulo-wrap">' +
          '<span class="chat-sala__dot" aria-hidden="true"></span>' +
          '<span id="chatSalaTitulo" class="chat-sala__titulo">Chat da Sala</span>' +
          '<span id="chatSalaBadge" class="chat-sala__badge" hidden></span>' +
        '</div>' +
        '<button id="chatSalaToggle" class="chat-sala__toggle" type="button" aria-expanded="true" aria-label="Minimizar chat">_</button>' +
      '</header>' +
      '<div id="chatSalaLista" class="chat-sala__lista" role="log" aria-live="polite" aria-relevant="additions">' +
        '<div id="chatSalaVazio" class="chat-sala__vazio">Mensagens desta sala somem quando você sai.</div>' +
      '</div>' +
      '<div id="chatSalaErro" class="chat-sala__erro" role="alert" hidden></div>' +
      '<form id="chatSalaForm" class="chat-sala__form">' +
        '<input id="chatSalaInput" class="chat-sala__input" type="text" maxlength="' + lim + '" placeholder="Falar na sala..." autocomplete="off">' +
        '<span id="chatSalaCont" class="chat-sala__cont">0/' + lim + '</span>' +
        '<button id="chatSalaEnviar" class="chat-sala__enviar" type="submit">Enviar</button>' +
      '</form>';

    document.body.appendChild(root);

    headTitulo = root.querySelector('#chatSalaTitulo');
    badge = root.querySelector('#chatSalaBadge');
    toggleBtn = root.querySelector('#chatSalaToggle');
    lista = root.querySelector('#chatSalaLista');
    vazioEl = root.querySelector('#chatSalaVazio');
    if (vazioEl) vazioEl.textContent = 'Mensagens desta sala somem quando você sai.';
    erroEl = root.querySelector('#chatSalaErro');
    form = root.querySelector('#chatSalaForm');
    input = root.querySelector('#chatSalaInput');
    contEl = root.querySelector('#chatSalaCont');
    enviarBtn = root.querySelector('#chatSalaEnviar');

    toggleBtn.addEventListener('click', () => definirMinimizado(!minimizado));

    input.addEventListener('focus', () => {
      document.body.classList.add('chat-typing');
      if (DL.game && DL.game.keys && typeof DL.game.keys.clear === 'function') {
        DL.game.keys.clear();
      }
    });

    input.addEventListener('blur', () => {
      document.body.classList.remove('chat-typing');
      notificarDigitando(false);
    });

    input.addEventListener('input', () => {
      atualizarContador();
      if (input.value.trim().length > 0) {
        notificarDigitando(true);
        digitandoTimer = setTimeout(() => notificarDigitando(false), 2000);
      } else {
        notificarDigitando(false);
      }
    });

    input.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if (ev.key === 'Enter' && !ev.isComposing) {
        ev.preventDefault();
        enviarMensagem();
      } else if (ev.key === 'Escape') {
        ev.preventDefault();
        input.blur();
      }
    });

    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      enviarMensagem();
    });
  }

  function desinscreverTudo() {
    while (unsubs.length) {
      const fn = unsubs.pop();
      if (typeof fn === 'function') {
        try { fn(); } catch (_) {}
      }
    }
  }

  function iniciar() {
    if (!DL.ChatSala || iniciado) return;
    iniciado = true;
    construirDom();

    if (DL.Supa && DL.Supa.pronto) {
      Promise.resolve(DL.Supa.pronto).then((s) => {
        meuUserId = s && s.user ? s.user.id : null;
        if (s && s.client && s.client.auth && s.client.auth.onAuthStateChange) {
          const res = s.client.auth.onAuthStateChange((_ev, sessao) => {
            const novoId = sessao && sessao.user ? sessao.user.id : null;
            if (novoId !== meuUserId) {
              meuUserId = novoId;
              limparChat();
            }
          });
          if (res && res.data && res.data.subscription && typeof res.data.subscription.unsubscribe === 'function') {
            unsubs.push(() => res.data.subscription.unsubscribe());
          }
        }
      }).catch(() => {});
    }

    const rt = DL.Online && DL.Online.Realtime;
    if (rt && typeof rt.on === 'function') {
      const u1 = rt.on('pos', (p) => {
        if (p && p.id) posRemotas.set(p.id, { x: p.x, y: p.y });
      });
      const u2 = rt.on('saiu', (p) => {
        if (p && p.id) posRemotas.delete(p.id);
      });
      if (typeof u1 === 'function') unsubs.push(u1);
      if (typeof u2 === 'function') unsubs.push(u2);
    }

    if (typeof DL.ChatSala.on === 'function') {
      const add = (ev, fn) => {
        try {
          const u = DL.ChatSala.on(ev, fn);
          if (typeof u === 'function') unsubs.push(u);
        } catch (_) {}
      };
      add('sala', (ev) => aoMudarSala(ev && ev.sala));
      add('mensagem', aoReceberMensagem);
      add('digitando', aoMudarDigitando);
      add('apagada', (ev) => removerMensagemPorId(ev && ev.id));
    }

    const aoSairPagina = () => {
      notificarDigitando(false);
      limparChat();
    };
    window.addEventListener('pagehide', aoSairPagina);
    unsubs.push(() => window.removeEventListener('pagehide', aoSairPagina));

    if (typeof DL.ChatSala.sala === 'function') {
      const inicial = DL.ChatSala.sala();
      if (inicial) aoMudarSala(inicial);
    }
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }

  DL.ChatSalaUI = {
    minimizar: () => definirMinimizado(true),
    expandir: () => definirMinimizado(false),
    limpar: limparChat,
    desmontar: () => { desinscreverTudo(); limparChat(); iniciado = false; },
    get digitando() { return document.body.classList.contains('chat-typing'); },
  };
})();
