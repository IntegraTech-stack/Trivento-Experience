/* Trivento Experience — Seletor de Emotes (HUD + teclado + toque).
   Botão dedicado ao lado do Chat da Sala (ou no canto inferior esquerdo quando não há chat),
   tecla B no PC e um seletor com abas "Danças & Ações" / "Reações" em grade compacta.
   1 clique/toque dispara via DL.Emotes.disparar(id); fecha ao disparar, no ESC ou tocando fora.
   Consome o contrato window.DL.Emotes (assets/js/emotes/emotes-logica.js) de forma defensiva:
   CATALOGO, disparar, cancelar, estado, on/off ('inicio' / 'fim' com { alvo, emote, t }).
   Cores: paleta oficial Serra Dourada / Trivento (assets/css/emotes.css). */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});

  const MQ_MOBILE = '(pointer: coarse), (any-pointer: coarse), (max-width: 640px)';
  const TECLA = 'KeyB';
  const ABAS = [
    { id: 'danca', rotulo: 'Danças & Ações', curto: 'Danças', icone: '💃' },
    { id: 'reacao', rotulo: 'Reações', curto: 'Reações', icone: '😂' },
  ];
  // ícones de reserva caso o catálogo venha sem "icone"
  const ICONES = {
    acenar: '👋', danca_pop: '🕺', giro: '🌀', comemorar: '🎉', palmas: '👏', pensando: '🤔', sentar: '🪑',
    coracao: '❤️', risada: '😂', joinha: '👍', fogo: '🔥', surpresa: '😲', sono: '💤', cafe: '☕', trofeu: '🏆',
  };
  const MOTIVOS = {
    cooldown: 'Calma! Espere um instante.',
    recarga: 'Calma! Espere um instante.',
    invalido: 'Emote indisponível.',
    emote_invalido: 'Emote indisponível.',
    desconhecido: 'Emote indisponível.',
    bloqueado: 'Agora não dá para usar emotes.',
    ocupado: 'Agora não dá para usar emotes.',
    movendo: 'Pare de andar para dançar.',
    movimento: 'Pare de andar para dançar.',
  };

  let hud = null;        // botão da HUD
  let painel = null;     // seletor
  let fundo = null;      // camada para fechar tocando fora
  let grade = null;
  let avisoEl = null;
  let abaAtual = 'danca';
  let aberto = false;
  let ativo = null;      // id do emote local em andamento
  let avisoTimer = 0;
  let ligadoEmotes = null; // referência do DL.Emotes já inscrito
  const unsubs = [];

  /* ---------------------------------------------------------------- utilidades */
  const api = () => (DL.Emotes && typeof DL.Emotes.disparar === 'function' ? DL.Emotes : null);
  const ehMobile = () => !!(window.matchMedia && window.matchMedia(MQ_MOBILE).matches);
  const temClasse = (c) => document.body && document.body.classList.contains(c);

  function catalogo() {
    const e = api();
    return e && Array.isArray(e.CATALOGO) ? e.CATALOGO.filter((c) => c && c.id) : [];
  }

  function digitando(ev) {
    if (temClasse('chat-typing') || temClasse('phone-open')) return true;
    const alvos = [ev && ev.target, document.activeElement];
    for (const el of alvos) {
      if (!el || !el.tagName) continue;
      const tag = el.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable) return true;
    }
    return false;
  }

  // telas em que o jogador não está "no mundo" (menu, login, filme, troca de mapa, painel aberto)
  function bloqueado() {
    if (!document.body) return true;
    if (['menu-on', 'login-on', 'in-cutscene', 'map-fade', 'phone-open'].some(temClasse)) return true;
    if (document.querySelector('.panel.is-open, .login.is-open, .perfil-panel.is-open, .loading:not([hidden])')) return true;
    const g = DL.game;
    if (g && (g.locked || !g.scene)) return true;
    return false;
  }

  function escapar(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  /* ---------------------------------------------------------------- integração com DL.Emotes */
  function ehLocal(alvo) {
    return alvo === 'local' || alvo == null;
  }

  function idDe(emote) {
    return emote && typeof emote === 'object' ? (emote.id || null) : (emote || null);
  }

  function aoIniciar(ev) {
    if (!ev || !ehLocal(ev.alvo)) return;
    ativo = idDe(ev.emote);
    destacarAtivo();
  }

  function aoTerminar(ev) {
    if (!ev || !ehLocal(ev.alvo)) return;
    const id = idDe(ev.emote);
    if (!id || id === ativo) ativo = null;
    destacarAtivo();
  }

  function ligarEmotes() {
    const e = api();
    if (!e || ligadoEmotes === e) return !!e;
    desligarEmotes();
    ligadoEmotes = e;
    if (typeof e.on === 'function') {
      const add = (nome, fn) => {
        try {
          const u = e.on(nome, fn);
          unsubs.push(typeof u === 'function' ? u : () => { if (typeof e.off === 'function') e.off(nome, fn); });
        } catch (_) {}
      };
      add('inicio', aoIniciar);
      add('fim', aoTerminar);
    }
    sincronizarEstado();
    if (hud) hud.hidden = false;
    if (aberto) renderizarGrade();
    return true;
  }

  function desligarEmotes() {
    while (unsubs.length) {
      const fn = unsubs.pop();
      try { fn(); } catch (_) {}
    }
    ligadoEmotes = null;
  }

  function sincronizarEstado() {
    const e = api();
    let st = null;
    try { st = e && typeof e.estado === 'function' ? e.estado('local') : null; } catch (_) { st = null; }
    ativo = st ? idDe(st.emote) : null;
    destacarAtivo();
  }

  /* ----------------------------------------------- fundo de nuvens (tema) */
  // o mesmo céu pixel art das telas de carregamento/instalação (venti-ceu.js), só enquanto o painel está aberto
  let ceuAnim = null;
  function ligarCeu() {
    if (ceuAnim || !painel || !window.VentiCeu || typeof window.VentiCeu.ceu !== 'function') return;
    const cv = painel.querySelector('.emotes-painel__ceu');
    if (!cv) return;
    try { ceuAnim = window.VentiCeu.ceu(cv); painel.classList.add('tem-ceu'); } catch (_) { ceuAnim = null; }
  }
  function desligarCeu() {
    if (!ceuAnim) return;
    try { ceuAnim.stop(); } catch (_) {}
    ceuAnim = null;
  }

  /* ---------------------------------------------------------------- DOM */
  function construirDom() {
    if (hud) return;

    hud = document.createElement('button');
    hud.id = 'emotesHud';
    hud.type = 'button';
    hud.className = 'emotes-hud';
    hud.hidden = !api();
    hud.setAttribute('aria-haspopup', 'dialog');
    hud.setAttribute('aria-expanded', 'false');
    hud.setAttribute('aria-controls', 'emotesPainel');
    hud.setAttribute('aria-label', 'Emotes e danças (tecla B)');
    hud.title = 'Emotes e danças (B)';
    hud.innerHTML =
      '<span class="emotes-hud__icone" aria-hidden="true">😄</span>' +
      '<kbd class="emotes-hud__tecla" aria-hidden="true">B</kbd>';

    fundo = document.createElement('div');
    fundo.className = 'emotes-fundo';
    fundo.hidden = true;

    painel = document.createElement('section');
    painel.id = 'emotesPainel';
    painel.className = 'emotes-painel';
    painel.hidden = true;
    painel.setAttribute('role', 'dialog');
    painel.setAttribute('aria-label', 'Seletor de emotes');
    painel.innerHTML =
      '<canvas class="emotes-painel__ceu" aria-hidden="true"></canvas>' +
      '<header class="emotes-painel__head">' +
        '<span class="emotes-painel__marca">Emotes</span>' +
        '<div class="emotes-painel__abas" role="tablist">' +
          ABAS.map((a) =>
            '<button type="button" class="emotes-aba" role="tab" data-aba="' + a.id + '" aria-selected="false">' +
              '<span aria-hidden="true">' + a.icone + '</span>' +
              '<span class="emotes-aba__longo">' + escapar(a.rotulo) + '</span>' +
              '<span class="emotes-aba__curto">' + escapar(a.curto) + '</span>' +
            '</button>').join('') +
        '</div>' +
        '<button type="button" class="emotes-painel__fechar" aria-label="Fechar emotes">×</button>' +
      '</header>' +
      '<div class="emotes-grade" role="tabpanel"></div>' +
      '<footer class="emotes-painel__pe">' +
        '<span class="emotes-painel__aviso" role="status" aria-live="polite"></span>' +
        '<span class="emotes-painel__dica"><kbd>B</kbd> abre · <kbd>Esc</kbd> fecha · <kbd>1</kbd>–<kbd>8</kbd> atalho</span>' +
      '</footer>';

    document.body.appendChild(fundo);
    document.body.appendChild(painel);
    document.body.appendChild(hud);

    grade = painel.querySelector('.emotes-grade');
    avisoEl = painel.querySelector('.emotes-painel__aviso');

    hud.addEventListener('click', (ev) => {
      if (ev.detail > 0) hud.blur(); // (clique/toque: tira o foco para Espaço/Enter seguirem para o jogo)
      alternar();
    });
    fundo.addEventListener('pointerdown', (ev) => { ev.preventDefault(); fechar(); });
    painel.querySelector('.emotes-painel__fechar').addEventListener('click', () => fechar());
    painel.querySelectorAll('.emotes-aba').forEach((b) => {
      b.addEventListener('click', (ev) => {
        if (ev.detail > 0) b.blur();
        trocarAba(b.dataset.aba);
      });
    });
    grade.addEventListener('click', (ev) => {
      const b = ev.target && ev.target.closest ? ev.target.closest('.emotes-item') : null;
      if (!b || !grade.contains(b)) return;
      if (ev.detail > 0) b.blur();
      escolher(b.dataset.id);
    });
    // o painel não deixa o toque "vazar" para o canvas/joystick
    painel.addEventListener('pointerdown', (ev) => ev.stopPropagation());

    observarChat();
    posicionar();
  }

  function renderizarGrade() {
    if (!grade) return;
    const itens = catalogo().filter((c) => (c.tipo === 'reacao' ? 'reacao' : 'danca') === abaAtual);
    if (!itens.length) {
      grade.innerHTML = '<p class="emotes-grade__vazio">' + (api() ? 'Nenhum emote nesta aba.' : 'Emotes carregando…') + '</p>';
      return;
    }
    grade.innerHTML = itens.map((c, i) => {
      const nome = escapar(c.nome || c.id);
      const icone = escapar(c.icone || ICONES[c.id] || '✨');
      return '<button type="button" class="emotes-item' + (c.loop ? ' emotes-item--loop' : '') + '" data-id="' + escapar(c.id) + '"' +
        ' aria-pressed="false" title="' + nome + (c.loop ? ' (contínuo — ande para parar)' : '') + '">' +
          '<span class="emotes-item__icone" aria-hidden="true">' + icone + '</span>' +
          '<span class="emotes-item__nome">' + nome + '</span>' +
          (i < 9 ? '<kbd class="emotes-item__tecla" aria-hidden="true">' + (i + 1) + '</kbd>' : '') +
          (c.loop ? '<span class="emotes-item__loop" aria-hidden="true">∞</span>' : '') +
        '</button>';
    }).join('');
    destacarAtivo();
  }

  function trocarAba(id) {
    if (!ABAS.some((a) => a.id === id)) return;
    abaAtual = id;
    if (painel) {
      painel.querySelectorAll('.emotes-aba').forEach((b) => {
        const sel = b.dataset.aba === id;
        b.classList.toggle('is-ativa', sel);
        b.setAttribute('aria-selected', String(sel));
      });
    }
    renderizarGrade();
  }

  function destacarAtivo() {
    if (hud) hud.classList.toggle('is-emote', !!ativo);
    if (!grade) return;
    grade.querySelectorAll('.emotes-item').forEach((b) => {
      const on = !!ativo && b.dataset.id === ativo;
      b.classList.toggle('is-ativo', on);
      b.setAttribute('aria-pressed', String(on));
    });
    // a aba que contém o emote em andamento ganha um pontinho
    if (painel) {
      const c = ativo ? catalogo().find((x) => x.id === ativo) : null;
      const abaAtivo = c ? (c.tipo === 'reacao' ? 'reacao' : 'danca') : null;
      painel.querySelectorAll('.emotes-aba').forEach((b) => b.classList.toggle('tem-ativo', b.dataset.aba === abaAtivo));
    }
  }

  function avisar(texto) {
    if (!avisoEl) return;
    clearTimeout(avisoTimer);
    avisoEl.textContent = texto || '';
    painel.classList.toggle('tem-aviso', !!texto);
    if (texto) avisoTimer = setTimeout(() => avisar(''), 2200);
  }

  /* ---------------------------------------------------------------- abrir / fechar / disparar */
  function abrir() {
    if (aberto) return;
    if (!ligarEmotes()) return;
    if (bloqueado()) return;
    construirDom();
    aberto = true;
    sincronizarEstado();
    trocarAba(abaAtual);
    avisar('');
    posicionar();
    painel.hidden = false;
    fundo.hidden = false;
    ligarCeu();
    document.body.classList.add('emotes-on');
    hud.classList.add('is-aberto');
    hud.setAttribute('aria-expanded', 'true');
    // (sem roubar o foco: Espaço/Enter/WASD continuam indo para o jogo)
  }

  function fechar() {
    if (!aberto) return;
    aberto = false;
    clearTimeout(avisoTimer);
    if (painel) painel.hidden = true;
    if (fundo) fundo.hidden = true;
    desligarCeu();
    document.body.classList.remove('emotes-on');
    if (hud) {
      hud.classList.remove('is-aberto');
      hud.setAttribute('aria-expanded', 'false');
    }
    if (painel && painel.contains(document.activeElement)) document.activeElement.blur();
  }

  function alternar() {
    if (aberto) fechar(); else abrir();
  }

  function escolher(id) {
    const e = api();
    if (!e || !id) return;
    // tocar de novo na dança contínua em andamento = parar
    const c = catalogo().find((x) => x.id === id);
    if (c && c.loop && ativo === id && typeof e.cancelar === 'function') {
      try { e.cancelar('local'); } catch (_) {}
      fechar();
      return;
    }
    let r = null;
    try { r = e.disparar(id); } catch (err) { r = { ok: false, motivo: 'erro' }; }
    if (r && r.ok === false) {
      const m = r.motivo ? String(r.motivo) : '';
      avisar(MOTIVOS[m] || (m && m.length > 3 && /\s/.test(m) ? m : 'Não foi possível agora.'));
      const b = grade && grade.querySelector('.emotes-item[data-id="' + id + '"]');
      if (b) { b.classList.remove('is-negado'); void b.offsetWidth; b.classList.add('is-negado'); }
      return;
    }
    fechar();
  }

  /* ---------------------------------------------------------------- posição (ao lado do chat) */
  let chatObservado = null;
  let ro = null;
  let mo = null;

  function posicionar() {
    if (!hud) return;
    const chat = document.getElementById('chatSala');
    const mobile = ehMobile();
    const alt = document.documentElement.clientHeight || window.innerHeight;
    let x = null, y = null;
    // o chat fica no canto inferior DIREITO: o botão vai à ESQUERDA dele (largura do botão descontada)
    const larg = Math.ceil(hud.getBoundingClientRect().width) || 44;
    const deitado = mobile && window.innerWidth > window.innerHeight;
    if (chat && !chat.hidden) {
      const r = chat.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        if (deitado) { x = r.left - 8 - larg; y = alt - r.bottom; }   // celular deitado: ao lado do chat (acima dele invadia a missão)
        else if (mobile) { x = r.left; y = alt - r.top + 10; }      // celular em pé: logo acima do chat
        else { x = r.left - 12 - larg; y = alt - r.bottom; }        // PC: à esquerda do chat
      }
    }
    // sem chat (fora das salas online): encosta no minimapa, que ocupa o canto inferior esquerdo
    if (x === null) {
      const mini = document.getElementById('minimapa');
      const m = mini && !mini.hidden ? mini.getBoundingClientRect() : null;
      if (m && m.width > 0 && m.height > 0) {
        if (mobile && !deitado) { x = m.left; y = alt - m.top + 10; } // celular em pé: acima do minimapa
        else { x = m.right + 12; y = alt - m.bottom; }               // PC / deitado: à direita do minimapa
      }
    }
    if (x !== null) x = Math.max(8, x);
    if (x === null) {
      hud.style.removeProperty('--em-x');
      hud.style.removeProperty('--em-y');
    } else {
      hud.style.setProperty('--em-x', Math.round(x) + 'px');
      hud.style.setProperty('--em-y', Math.round(Math.max(8, y)) + 'px');
    }
    if (painel) {
      const hr = hud.getBoundingClientRect();
      if (!hud.hidden && hr.width > 0) {
        painel.style.setProperty('--em-px', Math.round(hr.left) + 'px');
        painel.style.setProperty('--em-py', Math.round(alt - hr.top + 10) + 'px');
      }
    }
  }

  let miniObservado = null;
  function observarChat() {
    const mini = document.getElementById('minimapa');
    if (mini && mini !== miniObservado) {
      miniObservado = mini;
      if (window.ResizeObserver) new ResizeObserver(posicionar).observe(mini);
      if (window.MutationObserver) new MutationObserver(posicionar).observe(mini, { attributes: true, attributeFilter: ['hidden', 'class'] });
    }
    const chat = document.getElementById('chatSala');
    if (chat === chatObservado) return;
    if (ro) ro.disconnect();
    if (mo) mo.disconnect();
    chatObservado = chat;
    if (!chat) return;
    if (window.ResizeObserver) { ro = new ResizeObserver(posicionar); ro.observe(chat); }
    if (window.MutationObserver) { mo = new MutationObserver(posicionar); mo.observe(chat, { attributes: true, attributeFilter: ['hidden', 'class'] }); }
  }

  /* ---------------------------------------------------------------- teclado */
  function aoTeclar(ev) {
    // ESC fecha antes de qualquer outro painel/mapa (captura)
    if (aberto && (ev.key === 'Escape' || ev.code === 'Escape')) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      fechar();
      return;
    }
    if (ev.ctrlKey || ev.metaKey || ev.altKey || digitando(ev)) return;

    // atalhos numéricos com o seletor aberto (1–9 = item da aba)
    if (aberto && !ev.repeat && /^Digit[1-9]$/.test(ev.code)) {
      const b = grade && grade.querySelectorAll('.emotes-item')[Number(ev.code.slice(5)) - 1];
      if (b) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        escolher(b.dataset.id);
      }
      return;
    }
    if (aberto && ev.code === 'Tab') {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      trocarAba(abaAtual === 'danca' ? 'reacao' : 'danca');
      return;
    }

    if (ev.code !== TECLA || ev.repeat) return;
    if (aberto) { ev.preventDefault(); fechar(); return; }
    // Conflito: na Sala de Arquitetura o B liga o modo construção (o mapa trata a tecla e chama
    // preventDefault). Decidimos depois que todos os ouvintes rodarem, independente da ordem dos scripts.
    if (temClasse('arq-obra') || temClasse('arq-obra-on') || temClasse('arq-construcao')) return;
    setTimeout(() => { if (!ev.defaultPrevented) abrir(); }, 0);
  }

  /* ---------------------------------------------------------------- vigia do estado do jogo */
  function aoMudarBody() {
    if (aberto && bloqueado()) fechar();
    observarChat();
    posicionar();
  }

  function iniciar() {
    if (hud) return;
    construirDom();
    ligarEmotes();
    window.addEventListener('keydown', aoTeclar, true);
    window.addEventListener('resize', posicionar);
    window.addEventListener('orientationchange', posicionar);
    if (window.MutationObserver) {
      new MutationObserver(aoMudarBody).observe(document.body, { attributes: true, attributeFilter: ['class'], childList: true });
    }
    // DL.Emotes pode carregar depois deste arquivo: tenta de novo por alguns segundos
    let tentativas = 0;
    const tentar = () => {
      if (ligarEmotes() || ++tentativas > 40) return;
      setTimeout(tentar, 250);
    };
    tentar();
    window.addEventListener('load', () => { ligarEmotes(); posicionar(); });
  }

  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();

  DL.EmotesMenu = {
    abrir,
    fechar,
    alternar,
    trocarAba,
    posicionar,
    get aberto() { return aberto; },
    get ativo() { return ativo; },
  };
})();
