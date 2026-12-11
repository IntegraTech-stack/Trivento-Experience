/* Trivento Experience — a CAFETERIA do aeroporto: o cardápio e o pedido na mão.

   Perto do balcão do café (aeroporto.js, item CAFE), a dica mostra "E Pedir no café" (no celular, o botão
   Interagir vira "Pedir no café"). Abre o cardápio em pixel art com 4 itens; tudo é cortesia da casa
   (sem preço: o dinheiro do jogo ainda não existe). Escolheu: a janela fecha, aparece "Você pediu ...!",
   a barista prepara, o jogador recebe o pedido NA MÃO e dá uns goles (ou mordidas) sozinho.

   DL.AeroCafe = {
     ITENS                         os itens do cardápio { id, nome, artigo, desc, tipo: 'bebe' | 'come' }
     abre(game, aoPedir)           abre o cardápio (trava o jogador); aoPedir(item) quando escolhe
     fecha()  aberto()
     icone(id, k)                  o ícone em pixel art do item (canvas 20 × 20, escala k)
     naMao(g, sc, player, pedido)  desenha o pedido na mão do jogador (coordenadas do mundo, por cima)
   }
   Teclado: ← → ↑ ↓ (ou Tab) escolhem, Enter/Espaço pede, 1–4 pede direto, Esc fecha.
   Mouse e toque: clicar no item pede; o X do celular (#mobileClosePanel) usa o botão [data-a="fechar"]. */
(function () {
  'use strict';
  const DL = window.DL, R = DL.R, K = DL.isoKit;

  const ITENS = [
    { id: 'cafezinho', nome: 'Cafezinho', artigo: 'um', desc: 'Coado na hora, bem forte.', tipo: 'bebe' },
    { id: 'cappuccino', nome: 'Cappuccino', artigo: 'um', desc: 'Espuma de leite e canela.', tipo: 'bebe' },
    { id: 'paoqueijo', nome: 'Pão de queijo', artigo: 'um', desc: 'Mineirinho, saindo do forno.', tipo: 'come' },
    { id: 'suco', nome: 'Suco de laranja', artigo: 'um', desc: 'Natural, espremido na hora.', tipo: 'bebe' },
  ];
  const BOAS_VINDAS = 'Boa tarde! O que vai ser hoje?';

  /* ------------------------------------------------------------------ */
  /* Os ícones (20 × 20, desenhados por código)                          */
  /* ------------------------------------------------------------------ */
  const ICONES = {
    cafezinho(g) {
      // o pires, a xícara branca com o café escuro, a asa e o vapor
      R(g, 3, 15, 14, 2, '#d6d0c5'); R(g, 4, 17, 12, 1, '#b8b0a3');
      R(g, 5, 8, 9, 7, '#f4f1ea'); R(g, 5, 8, 9, 1, '#ffffff'); R(g, 13, 9, 1, 6, '#d6d0c5'); R(g, 6, 14, 7, 1, '#e1dbcf');
      R(g, 6, 9, 7, 2, '#5a3218'); R(g, 7, 9, 3, 1, '#7a4a28');
      R(g, 14, 10, 2, 1, '#f4f1ea'); R(g, 16, 10, 1, 3, '#f4f1ea'); R(g, 14, 12, 2, 1, '#f4f1ea');
      R(g, 8, 3, 1, 2, '#ffffffaa'); R(g, 9, 5, 1, 2, '#ffffffaa'); R(g, 11, 2, 1, 2, '#ffffff88'); R(g, 10, 4, 1, 2, '#ffffff88');
    },
    cappuccino(g) {
      // a xícara grande com a espuma e a canela por cima
      R(g, 2, 16, 16, 2, '#d6d0c5'); R(g, 3, 18, 14, 1, '#b8b0a3');
      R(g, 4, 7, 11, 9, '#c8763a'); R(g, 4, 7, 11, 1, '#e8a060'); R(g, 14, 8, 1, 8, '#9a5a2a'); R(g, 5, 15, 9, 1, '#a8642e');
      R(g, 4, 5, 11, 3, '#f6eedf'); R(g, 5, 4, 9, 1, '#fff9ee'); R(g, 7, 5, 1, 1, '#b07a4a'); R(g, 10, 6, 1, 1, '#b07a4a'); R(g, 12, 5, 1, 1, '#b07a4a');
      R(g, 15, 9, 2, 1, '#c8763a'); R(g, 17, 9, 1, 4, '#c8763a'); R(g, 15, 12, 2, 1, '#c8763a');
    },
    paoqueijo(g) {
      // três bolinhas douradas num guardanapo
      R(g, 2, 14, 16, 3, '#f4f1ea'); R(g, 2, 16, 16, 1, '#d6d0c5');
      const bola = (x, y) => {
        R(g, x + 1, y, 4, 1, '#f2c66a'); R(g, x, y + 1, 6, 4, '#e8b04e'); R(g, x + 1, y + 5, 4, 1, '#c98a2e');
        R(g, x + 1, y + 1, 2, 1, '#ffe2a0'); R(g, x + 4, y + 3, 1, 1, '#d99a3a'); R(g, x + 2, y + 3, 1, 1, '#f7d488');
      };
      bola(3, 8); bola(11, 8); bola(7, 4);
    },
    suco(g) {
      // o copo alto de suco de laranja com o canudo e a rodela
      R(g, 6, 5, 8, 12, '#e8f4fc'); R(g, 6, 5, 1, 12, '#ffffff'); R(g, 13, 5, 1, 12, '#b9d6e8');
      R(g, 7, 7, 6, 9, '#f59e0b'); R(g, 7, 7, 6, 1, '#fbbf24'); R(g, 7, 15, 6, 1, '#d97706');
      R(g, 6, 17, 8, 1, '#b9d6e8');
      R(g, 11, 1, 1, 7, '#ff5a7a'); R(g, 12, 1, 2, 1, '#ff5a7a');
      R(g, 3, 4, 4, 4, '#fbbf24'); R(g, 4, 5, 2, 2, '#fde68a'); R(g, 3, 4, 1, 1, '#f59e0b');
    },
  };
  function icone(id, k) {
    k = k || 3;
    const c = DL.mk(20 * k, 20 * k), g = c.getContext('2d'), s = DL.mk(20, 20), sg = s.getContext('2d');
    (ICONES[id] || ICONES.cafezinho)(sg);
    g.imageSmoothingEnabled = false;
    g.drawImage(s, 0, 0, 20 * k, 20 * k);
    return c;
  }
  // o letreiro de madeira "CAFÉ" com a xícara (como o da parede), em pixel art
  function letreiro() {
    const w = 64, h = 18, c = DL.mk(w, h), g = c.getContext('2d');
    R(g, 0, 0, w, h, '#6e4628'); R(g, 0, 0, w, 1, '#a8743e'); R(g, 0, h - 1, w, 1, '#3a2414');
    for (let x = 4; x < w; x += 12) R(g, x, 2, 1, h - 4, '#7a5030');
    R(g, 6, 7, 8, 6, '#f4f1ea'); R(g, 14, 8, 2, 3, '#f4f1ea'); R(g, 5, 13, 10, 1, '#d6d0c5');
    for (const sx of [8, 11]) { R(g, sx, 4, 1, 2, '#f4f1ea'); R(g, sx + 1, 2, 1, 2, '#f4f1ea'); }
    DL.Arte.text(g, 'CAFÉ', 22, 6, 2, '#ffe2a8');
    return c;
  }

  /* ------------------------------------------------------------------ */
  /* A janela                                                             */
  /* ------------------------------------------------------------------ */
  let painel = null, GAME = null, AO_PEDIR = null, sel = 0;
  function monta() {
    if (painel) return;
    painel = document.createElement('div');
    painel.id = 'cafePanel';
    painel.className = 'panel apcafe';
    painel.setAttribute('role', 'dialog');
    painel.setAttribute('aria-modal', 'true');
    painel.setAttribute('aria-labelledby', 'apcafeTitulo');
    painel.innerHTML =
      '<section class="apcafe__box">' +
        '<header class="apcafe__topo">' +
          '<span class="apcafe__placa" aria-hidden="true"></span>' +
          '<div><h2 id="apcafeTitulo">Cardápio</h2><p class="apcafe__fala"><b>Barista:</b> “' + BOAS_VINDAS + '”</p></div>' +
        '</header>' +
        '<ul class="apcafe__lista" role="listbox" aria-label="Itens do cardápio"></ul>' +
        '<footer class="apcafe__rodape">' +
          '<span class="apcafe__cortesia">Tudo é cortesia da casa</span>' +
          '<button type="button" class="apcafe__fechar" data-a="fechar">Fechar <kbd>Esc</kbd></button>' +
        '</footer>' +
      '</section>';
    painel.querySelector('.apcafe__placa').appendChild(Object.assign(letreiro(), { className: 'apcafe__letreiro' }));
    const lista = painel.querySelector('.apcafe__lista');
    ITENS.forEach((it, i) => {
      const li = document.createElement('li');
      li.innerHTML = '<button type="button" class="apcafe__item" role="option" data-i="' + i + '">' +
        '<span class="apcafe__icone" aria-hidden="true"></span>' +
        '<span class="apcafe__txt"><b>' + it.nome + '</b><small>' + it.desc + '</small></span>' +
        '<span class="apcafe__tag"><kbd>' + (i + 1) + '</kbd> Pedir</span></button>';
      li.querySelector('.apcafe__icone').appendChild(Object.assign(icone(it.id, 3), { className: 'apcafe__ico' }));
      lista.appendChild(li);
    });
    document.body.appendChild(painel);
    painel.addEventListener('click', (ev) => {
      if (ev.target === painel) return fecha();
      const b = ev.target.closest('[data-i], [data-a="fechar"]');
      if (!b) return;
      if (b.dataset.a === 'fechar') return fecha();
      pede(+b.dataset.i);
    });
    painel.addEventListener('pointerover', (ev) => { const b = ev.target.closest('[data-i]'); if (b) marca(+b.dataset.i, false); });
  }
  function botoes() { return [...painel.querySelectorAll('.apcafe__item')]; }
  function marca(i, foco) {
    const bs = botoes();
    sel = (i + bs.length) % bs.length;
    bs.forEach((b, k) => { b.classList.toggle('is-sel', k === sel); b.setAttribute('aria-selected', k === sel ? 'true' : 'false'); });
    if (foco !== false) bs[sel].focus({ preventScroll: true });
  }
  function colunas() { const bs = botoes(); return bs.length > 1 && bs[1].offsetTop === bs[0].offsetTop ? (bs[2] && bs[2].offsetTop === bs[0].offsetTop ? 4 : 2) : 1; }
  function tecla(ev) {
    if (!aberto()) return;
    const c = colunas();
    let usou = true;
    if (ev.key === 'Escape') fecha();
    else if (ev.key === 'ArrowRight' || ev.code === 'KeyD') marca(sel + 1);
    else if (ev.key === 'ArrowLeft' || ev.code === 'KeyA') marca(sel - 1);
    else if (ev.key === 'ArrowDown' || ev.code === 'KeyS') marca(sel + c);
    else if (ev.key === 'ArrowUp' || ev.code === 'KeyW') marca(sel - c);
    else if (/^[1-4]$/.test(ev.key)) pede(+ev.key - 1);
    else if (ev.key === 'Enter' || ev.key === ' ') { if (!ev.repeat) pede(sel); }
    else if (ev.code === 'KeyE') { /* (o E que abriu a janela não pede nada sozinho) */ }
    else usou = false; // (Tab segue o foco normal entre os botões)
    if (usou) { ev.preventDefault(); ev.stopImmediatePropagation(); }
  }
  function pede(i) {
    const it = ITENS[i];
    if (!it) return;
    const f = AO_PEDIR;
    fecha();
    if (f) f(it);
  }
  function abre(game, aoPedir) {
    monta();
    GAME = game; AO_PEDIR = aoPedir || null;
    if (game) { game.locked = true; if (game.keys) game.keys.clear(); }
    painel.classList.add('is-open');
    if (DL.sfx) DL.sfx.blip();
    window.addEventListener('keydown', tecla, true);
    requestAnimationFrame(() => marca(0));
  }
  function fecha() {
    if (!aberto()) return;
    painel.classList.remove('is-open');
    window.removeEventListener('keydown', tecla, true);
    if (document.activeElement && painel.contains(document.activeElement)) document.activeElement.blur();
    if (GAME) GAME.locked = false;
    GAME = null; AO_PEDIR = null;
  }
  const aberto = () => !!(painel && painel.classList.contains('is-open'));

  /* ------------------------------------------------------------------ */
  /* O pedido na mão (desenhado por cima, como o lanche da rua: game.js)  */
  /* pedido = { item, fase: 'segura' | 'usa', k (0..1 do gole), resta }   */
  /* ------------------------------------------------------------------ */
  function naMao(g, sc, p, ped) {
    if (!p || p.hidden || p.sitting || !ped) return;
    K.isoT(g, sc);
    const px = p.x - p.y, py = (p.x + p.y) / 2 - (p.z || 0);
    const lift = ped.fase === 'usa' ? Math.sin(Math.min(1, ped.k) * Math.PI) : 0;
    const baseDx = p.dir === 'left' ? -6 : 4;
    const dx = baseDx * (1 - lift) + (p.dir === 'left' ? -1 : 0) * lift;
    const dy = (-11 + (p.moving ? Math.sin(p.dist * 0.5) * 0.7 : 0)) * (1 - lift) + -20 * lift;
    const x = Math.round(px + dx), y = Math.round(py + dy), id = ped.item.id, r = ped.resta;
    if (id === 'cafezinho') {
      R(g, x - 1, y + 2, 5, 1, '#d6d0c5');
      R(g, x, y - 1, 3, 3, '#f4f1ea'); R(g, x, y - 1, 3, 1, r > 1 ? '#5a3218' : '#8a6a4a'); R(g, x + 3, y, 1, 1, '#f4f1ea');
    } else if (id === 'cappuccino') {
      R(g, x, y - 2, 4, 4, '#c8763a'); R(g, x, y - 2, 4, 1, r > 1 ? '#f6eedf' : '#d8b890'); R(g, x + 4, y - 1, 1, 2, '#c8763a');
    } else if (id === 'suco') {
      const h = r + 2;
      R(g, x, y - 3, 3, 5, '#d9f0ff'); R(g, x, y + 2 - h, 3, h, '#f59e0b'); R(g, x + 2, y - 5, 1, 2, '#ff5a7a');
    } else {
      // pão de queijo: as bolinhas vão sumindo a cada mordida
      const n = Math.max(1, r);
      for (let i = 0; i < n; i++) { R(g, x - 1 + i * 2, y - 1 - (i === 1 ? 1 : 0), 3, 3, '#e8b04e'); R(g, x - 1 + i * 2, y - 1 - (i === 1 ? 1 : 0), 2, 1, '#ffe2a0'); }
    }
    // o vapor do café quentinho
    if ((id === 'cafezinho' || id === 'cappuccino') && lift < 0.3) {
      const t = sc.t || 0;
      for (let i = 0; i < 3; i++) { const f = (t * 0.8 + i / 3) % 1; g.fillStyle = 'rgba(255,255,255,' + ((1 - f) * 0.6).toFixed(2) + ')'; g.fillRect(Math.round(x + 1 + Math.sin(f * 6 + i) * 1.2), Math.round(y - 3 - f * 7), 1, 1); }
    }
  }

  DL.AeroCafe = { ITENS, BOAS_VINDAS, abre, fecha, aberto, icone, naMao };
})();
