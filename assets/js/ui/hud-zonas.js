/* Trivento Experience — HUD do celular em ZONAS (o CSS e o desenho das zonas estão em assets/css/hud-zonas.css).

   Antes cada arquivo punha o seu botão na tela com distâncias fixas, e o tamanho G dos botões usava zoom:
   um não sabia quanto o outro ocupava, e eles se encavalavam. Agora, só no toque (celular/tablet):
     - liga a classe html.hud-z (o CSS das zonas só vale com ela; no computador nada muda);
     - junta cada item no canto dele, sem mudar quem o controla (os ids e a lógica continuam os mesmos):
         cima-esquerda  #mission e #minimapa, lado a lado, recolhidos em botões
         cima-direita   💬 chat (ícone com aviso de mensagem nova), 📱 celular (bolinha = guia do celular), ⚙ configurações (+ o perfil no canto)
         baixo-esquerda o joystick, sozinho
         baixo-direita  Interagir grande, com Comer, Monitor e ☰ Mais em arco
         ☰ Mais         zoom (−/+), emotes, som e ranking (os itens raros)
     - em tela baixa (celular deitado), abrir a missão recolhe o minimapa e vice-versa;
     - abrir o Mais fecha o chat e vice-versa.
   Se o aparelho deixar de ser "de toque" (janela redimensionada no PC), tudo volta para o lugar de antes.

   DL.HudZonas = { ativo(), verificar(), atualizar() }
     verificar() → lista dos botões visíveis que se cruzam (vazia = tudo certo); usada nos testes e prints. */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});
  const html = document.documentElement;
  const MQ = '(pointer: coarse), (any-pointer: coarse), (max-width: 640px)';
  const mq = window.matchMedia ? window.matchMedia(MQ) : null;
  const $ = (id) => document.getElementById(id);

  let ligado = false;
  let tc = null, acoes = null, sd = null, se = null, mais = null, menu = null, chatBtn = null, chatAviso = null, cfgBtn = null;
  const devolver = new Map(); // elemento -> { pai, depois } (para voltar ao lugar de antes)
  const chatJaRecolhido = new WeakSet();

  function el(tag, cls, attrs) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }
  // ícones em pixel art (16×16), nas cores da HUD
  const ICONE = {
    chat: '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="1" y="2" width="14" height="9" fill="#2B1429"/><rect x="2" y="3" width="12" height="7" fill="#fff3c0"/><rect x="3" y="11" width="3" height="2" fill="#2B1429"/><rect x="4" y="5" width="8" height="1" fill="#0b5a3c"/><rect x="4" y="7" width="5" height="1" fill="#0b5a3c"/></svg>',
    config: '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="6" y="1" width="4" height="14" fill="#2B1429"/><rect x="1" y="6" width="14" height="4" fill="#2B1429"/><rect x="3" y="3" width="10" height="10" fill="#2B1429"/><rect x="7" y="2" width="2" height="12" fill="#fff3c0"/><rect x="2" y="7" width="12" height="2" fill="#fff3c0"/><rect x="4" y="4" width="8" height="8" fill="#fff3c0"/><rect x="6" y="6" width="4" height="4" fill="#2B1429"/></svg>',
    mais: '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="3" width="12" height="2" fill="#fff3c0"/><rect x="2" y="7" width="12" height="2" fill="#fff3c0"/><rect x="2" y="11" width="12" height="2" fill="#fff3c0"/><rect x="2" y="5" width="12" height="1" fill="#2B1429"/><rect x="2" y="9" width="12" height="1" fill="#2B1429"/><rect x="2" y="13" width="12" height="1" fill="#2B1429"/></svg>',
  };

  /* ---------------- mover para a zona (e lembrar de onde veio) ---------------- */
  function mover(elm, destino, antes) {
    if (!elm || !destino || elm.parentNode === destino) return;
    if (!devolver.has(elm)) devolver.set(elm, { pai: elm.parentNode, depois: elm.nextSibling });
    destino.insertBefore(elm, antes || null);
  }
  function devolverTudo() {
    for (const [elm, { pai, depois }] of devolver) {
      if (!pai || !pai.isConnected) continue;
      pai.insertBefore(elm, depois && depois.parentNode === pai ? depois : null);
    }
    devolver.clear();
  }

  /* ---------------- montar as zonas ---------------- */
  function montar() {
    tc = $('touchControls');
    if (!tc) return false;
    acoes = tc.querySelector('.touch-controls__actions');
    if (!sd) {
      sd = el('div', 'hz-sd');
      chatBtn = el('button', 'hz-bt hz-chat', { type: 'button', id: 'hudChatBtn', 'aria-label': 'Abrir chat da sala', 'aria-expanded': 'false', hidden: '' });
      chatBtn.innerHTML = ICONE.chat;
      chatAviso = el('span', 'hz-chat__aviso', { 'aria-hidden': 'true', hidden: '' });
      chatBtn.appendChild(chatAviso);
      chatBtn.addEventListener('click', alternarChat);
      cfgBtn = el('button', 'hz-bt hz-config', { type: 'button', id: 'hudConfigBtn', 'aria-label': 'Configurações' });
      cfgBtn.innerHTML = ICONE.config;
      cfgBtn.addEventListener('click', abrirConfig);
      // ordem na tela (da direita para a esquerda, row-reverse): ⚙, 📱, 💬
      sd.append(cfgBtn, chatBtn);
    }
    if (!mais) {
      mais = el('button', 'touch-controls__action hz-bt hz-mais', { type: 'button', id: 'hudMaisBtn', 'aria-label': 'Mais opções: zoom, emotes e som', 'aria-expanded': 'false', 'aria-controls': 'hudMaisMenu' });
      mais.innerHTML = ICONE.mais;
      mais.addEventListener('click', () => abrirMais(menu.hidden));
      menu = el('div', 'hz-mais-menu', { id: 'hudMaisMenu', role: 'group', 'aria-label': 'Mais opções', hidden: '' });
      menu.addEventListener('click', (ev) => {
        const b = ev.target.closest('button');
        // o zoom aceita vários toques seguidos; o resto abre outra coisa e fecha o menu
        if (b && !b.closest('.touch-controls__zoom')) setTimeout(() => abrirMais(false), 0);
      });
    }
    if (!se) se = el('div', 'hz-se');
    tc.appendChild(sd);
    if (acoes) acoes.appendChild(mais);
    tc.appendChild(menu);
    document.body.appendChild(se);
    return true;
  }

  // traz para as zonas o que já existe (alguns itens são criados depois: chat, minimapa, ranking, som)
  function adotar() {
    if (!ligado) return;
    const fone = $('phoneHudButton');
    if (fone) mover(fone, sd, chatBtn); // fica entre o ⚙ e o 💬
    if (fone && !fone.querySelector('.hz-ponto')) {
      // o "?" do tutorial vira uma bolinha no próprio botão; tocar no celular com a bolinha abre o guia
      fone.appendChild(el('span', 'hz-ponto', { 'aria-hidden': 'true', hidden: '' }));
      fone.addEventListener('click', (ev) => {
        if (!ligado || !temGuia() || !DL.CelularTutorial || (DL.Celular && DL.Celular.aberto && DL.Celular.aberto())) return;
        ev.stopImmediatePropagation();
        DL.CelularTutorial.iniciar();
      }, true);
    }
    const zoom = tc.querySelector('.touch-controls__zoom') || (menu && menu.querySelector('.touch-controls__zoom'));
    if (zoom) mover(zoom, menu);
    const emo = $('emotesHud');
    if (emo) mover(emo, menu);
    document.querySelectorAll('body > .som-btn').forEach((b) => mover(b, menu));
    const rk = $('rankingBtn');
    if (rk) mover(rk, menu);
    const mis = $('mission');
    if (mis && mis.parentNode !== se) {
      mover(mis, se, se.firstChild);
      // a missão começa recolhida (um toque abre)
      if (!mis.classList.contains('is-collapsed')) { const t = $('missionToggle'); if (t) t.click(); }
    }
    const mini = $('minimapa');
    if (mini && mini.parentNode !== se) {
      mover(mini, se);
      // no celular o minimapa começa recolhido (só o ícone), a não ser que o jogador já tenha escolhido antes
      let escolheu = false;
      try { escolheu = localStorage.getItem('venti-minimapa-recolhido') !== null; } catch (_) { /* sem storage */ }
      const b = mini.querySelector('.minimapa__recolher');
      if (!escolheu && b && !mini.classList.contains('is-recolhido')) b.click();
    }
    const chat = $('chatSala');
    if (chat && !chat.hidden && !chatJaRecolhido.has(chat)) {
      chatJaRecolhido.add(chat);
      if (!chat.classList.contains('is-minimized') && DL.ChatSalaUI) DL.ChatSalaUI.minimizar(); // o chat começa no ícone
    }
    sincronizar();
  }

  /* ---------------- chat: ícone com aviso; aberto, fica na faixa do meio ---------------- */
  function chatAberto() { const c = $('chatSala'); return !!(c && !c.hidden && !c.classList.contains('is-minimized')); }
  function alternarChat() {
    if (!DL.ChatSalaUI) return;
    if (chatAberto()) DL.ChatSalaUI.minimizar();
    else { abrirMais(false); DL.ChatSalaUI.expandir(); }
    sincronizar();
  }
  /* ---------------- ⚙: o celular sobe em tela cheia, já no app Configurações ---------------- */
  // body.phone-cheia (CSS em assets/css/config-cheia.css): só no toque e só com o app Configurações aberto;
  // voltar ao menu do celular, abrir outro app ou fechar o celular devolve o tamanho normal.
  let abrindoCfg = false, tiraCheia = 0;
  function cheia(on) {
    clearTimeout(tiraCheia);
    document.body.classList.toggle('phone-cheia', !!on && ligado);
  }
  function abrirConfig() {
    abrirMais(false);
    const C = DL.Celular;
    if (!C || !C.abrir) return;
    if (C.podeAbrir && !C.podeAbrir()) return;
    abrindoCfg = true;
    cheia(true); // antes de abrir: a animação de subida já é a da tela cheia
    if (!(C.aberto && C.aberto()) && !C.abrir()) { abrindoCfg = false; cheia(false); return; }
    setTimeout(() => { abrindoCfg = false; if (C.abrirApp) C.abrirApp('config'); }, 0);
  }
  // (o Teletransporte também: a tela dele é pixel art em escala inteira e precisa de espaço)
  window.addEventListener('venti:cel-app', (ev) => cheia(ligado && ev.detail && (ev.detail.id === 'config' || ev.detail.id === 'teleporte')));
  window.addEventListener('venti:cel-home', () => { if (!abrindoCfg) cheia(false); });
  // fechou: espera o celular descer (a animação de saída é a da tela cheia) e volta ao normal
  window.addEventListener('venti:cel-fechou', () => { clearTimeout(tiraCheia); tiraCheia = setTimeout(() => { if (!(DL.Celular && DL.Celular.aberto && DL.Celular.aberto())) document.body.classList.remove('phone-cheia'); }, 520); });
  function abrirMais(abre) {
    if (!menu || !mais) return;
    menu.hidden = !abre;
    mais.classList.toggle('is-aberto', !!abre);
    mais.setAttribute('aria-expanded', String(!!abre));
    html.classList.toggle('hz-mais-aberto', !!abre);
    if (abre && chatAberto() && DL.ChatSalaUI) DL.ChatSalaUI.minimizar();
    sincronizar();
  }

  // o tutorial do celular está esperando? (celular-tutorial.js mostra o "?" quando sim; aqui ele fica escondido)
  function temGuia() { return [...document.querySelectorAll('.phone-tutorial-hint')].some((b) => !b.hidden); }

  /* ---------------- estado que depende dos outros módulos ---------------- */
  function sincronizar() {
    if (!ligado) return;
    const chat = $('chatSala');
    const temChat = !!(chat && !chat.hidden);
    if (chatBtn.hidden !== !temChat) chatBtn.hidden = !temChat;
    const aberto = chatAberto();
    chatBtn.classList.toggle('is-aberto', aberto);
    chatBtn.setAttribute('aria-expanded', String(aberto));
    chatBtn.setAttribute('aria-label', aberto ? 'Recolher chat da sala' : 'Abrir chat da sala');
    html.classList.toggle('hz-chat-aberto', aberto);
    const ponto = sd && sd.querySelector('.hz-ponto');
    if (ponto && ponto.hidden !== !temGuia()) ponto.hidden = !temGuia();
    const badge = $('chatSalaBadge');
    const n = badge && !badge.hidden ? badge.textContent : '';
    if (chatAviso.hidden !== !n) chatAviso.hidden = !n;
    if (chatAviso.textContent !== n) chatAviso.textContent = n;
    // até onde desce a zona de cima-esquerda: o chat aberto fica abaixo dela
    let base = 0;
    if (se) for (const f of se.children) { const r = f.getBoundingClientRect(); if (r.height) base = Math.max(base, r.bottom); }
    html.style.setProperty('--hz-se-base', Math.ceil(base) + 'px');
    // largura que sobra para a missão aberta: do canto esquerdo até a fileira da direita, menos o minimapa
    if (sd && se) {
      const g = 12, esq = se.getBoundingClientRect().left;
      let dir = window.innerWidth;
      for (const f of sd.children) { const r = f.getBoundingClientRect(); if (r.width) dir = Math.min(dir, r.left); }
      const mini = $('minimapa');
      const mr = mini && mini.parentNode === se && !mini.hidden ? mini.getBoundingClientRect() : null;
      const livre = Math.floor(dir - g - esq - (mr && mr.width ? mr.width + g : 0));
      html.style.setProperty('--hz-se-livre', Math.max(120, livre) + 'px');
    }
  }

  // tela baixa: missão e minimapa não abrem juntos (um recolhe o outro)
  function telaBaixa() { return window.innerHeight < 560 || window.innerWidth < 760; }
  function sanfona(ev) {
    if (!ligado || !telaBaixa()) return;
    const mis = $('mission'), mini = $('minimapa');
    if (!mis || !mini || mini.hidden) return;
    const quem = ev.target.closest('#missionToggle, .minimapa__recolher');
    if (!quem) return;
    // o clique ainda não mudou nada: se vai ABRIR um, recolhe o outro
    if (quem.id === 'missionToggle' && mis.classList.contains('is-collapsed') && !mini.classList.contains('is-recolhido')) {
      const b = mini.querySelector('.minimapa__recolher'); if (b) setTimeout(() => b.click(), 0);
    } else if (quem.classList.contains('minimapa__recolher') && mini.classList.contains('is-recolhido') && !mis.classList.contains('is-collapsed')) {
      const b = $('missionToggle'); if (b) setTimeout(() => b.click(), 0);
    }
  }

  /* ---------------- ligar / desligar ---------------- */
  let observador = null, vigia = null;
  function ligar() {
    if (ligado) return;
    if (!montar()) return;
    ligado = true;
    html.classList.add('hud-z');
    adotar();
    if (window.MutationObserver && !observador) {
      // itens criados depois (chat, minimapa, ranking, som) e mudanças de estado do chat e da missão
      observador = new MutationObserver(() => { if (ligado) adotar(); });
      observador.observe(document.body, { childList: true });
      let pedido = 0; // várias mudanças no mesmo quadro: confere uma vez só
      vigia = new MutationObserver(() => { if (ligado && !pedido) pedido = requestAnimationFrame(() => { pedido = 0; sincronizar(); }); });
      vigia.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
    }
    // o "?" do tutorial do celular se posiciona no resize: avisa que os botões mudaram de lugar
    try { window.dispatchEvent(new Event('resize')); } catch (_) { /* antigo */ }
  }
  function desligar() {
    if (!ligado) return;
    ligado = false;
    abrirMais(false);
    document.body.classList.remove('phone-cheia');
    html.classList.remove('hud-z', 'hz-chat-aberto', 'hz-mais-aberto');
    devolverTudo();
    if (sd) sd.remove();
    if (mais) mais.remove();
    if (menu) menu.remove();
    if (se) se.remove();
    try { window.dispatchEvent(new Event('resize')); } catch (_) { /* antigo */ }
  }
  function decidir() { if (!mq || mq.matches) ligar(); else desligar(); }

  // tocar fora do menu Mais fecha o menu
  document.addEventListener('pointerdown', (ev) => {
    if (!ligado || !menu || menu.hidden) return;
    if (ev.target.closest('#hudMaisMenu, #hudMaisBtn')) return;
    abrirMais(false);
  }, true);
  document.addEventListener('click', sanfona, true);
  window.addEventListener('venti:prefs', () => { if (ligado) requestAnimationFrame(() => { sincronizar(); try { window.dispatchEvent(new Event('resize')); } catch (_) { /* antigo */ } }); });
  window.addEventListener('resize', () => { if (ligado) sincronizar(); });

  /* ---------------- conferência: nenhum botão visível cruza outro ---------------- */
  function visivel(e) {
    for (let x = e; x && x !== html; x = x.parentElement) {
      if (x.hidden) return false;
      const cs = getComputedStyle(x);
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false;
    }
    const r = e.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  }
  function verificar() {
    const sel = 'button, [role="button"], #mobileJoystick, #mission, #chatSala, #minimapa';
    const itens = [...document.querySelectorAll(sel)].filter((e) => {
      if (!visivel(e) || e.closest('.panel.is-open, .phone-overlay, .pa, dialog')) return false;
      for (let x = e; x; x = x.parentElement) if (getComputedStyle(x).position === 'fixed') return true;
      return false;
    }).map((e) => ({ e, r: e.getBoundingClientRect() }));
    const ruins = [];
    for (let i = 0; i < itens.length; i++) for (let j = i + 1; j < itens.length; j++) {
      const a = itens[i], b = itens[j];
      if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
      const ix = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const iy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (ix > 0.5 && iy > 0.5) ruins.push([a.e.id || a.e.className, b.e.id || b.e.className]);
    }
    return ruins;
  }

  DL.HudZonas = { ativo: () => ligado, verificar, atualizar: () => { decidir(); adotar(); } };
  if (mq) { if (mq.addEventListener) mq.addEventListener('change', decidir); else if (mq.addListener) mq.addListener(decidir); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', decidir, { once: true });
  else decidir();
})();
