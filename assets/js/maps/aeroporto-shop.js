/* Trivento Experience — a TRIVENTO SHOP, a loja do aeroporto (no ESPAÇO DA LOJA de aeroporto.js).

   O que tem aqui:
   · as PEÇAS da loja em pixel art (cada uma pintada uma vez, como as de aeroporto-lojas.js):
       paredeShop   o letreiro neon "TRIVENTO SHOP", os quadros dos papéis de parede e o pôster das músicas
       prateleira   fones de ouvido, discos e capinhas de celular, encostada na parede
       cantoSom     as caixas de som e a vitrola
       vitrine      a mesa com os celulares mostrando os papéis de parede
       balcao       o balcão branco e rosa com o tablet do caixa (é aqui que se compra)
       chao(g)      o piso da loja (pinta no chão do mapa)
   · a JANELA da loja (DOM, pixel art): o saldo de XP, a aba "Papéis de parede" (comprar com XP e usar no
     celular) e a aba "Músicas" (3 músicas, cada uma com Versão Original e Versão Game lo-fi; tocam de fundo pelo
     ui/musica-shop.js, onde ficam a lista e o preço). O dinheiro é a carteira de XP (ui/carteira.js); os fundos
     vêm de ui/shop-fundos.js e são aplicados com DL.CelularTema.

   DL.AeroShop = { geo(LOJA), pecas(LOJA, HP), chao(g, LOJA), abre(game, { aoComprar(f), aoUsar(f) }), fecha(), aberto() }
   Teclado: ← → ↑ ↓ andam pelos itens, Enter/Espaço escolhe, 1/2 trocam de aba, Esc fecha (o menu de versões
   da música primeiro, depois a loja).
   Mouse e toque: clicar. Comprar pede confirmação (2º clique em 4 s), para ninguém gastar XP sem querer. */
(function () {
  'use strict';
  const DL = window.DL, R = DL.R, K = DL.isoKit, A = DL.Arte, shade = DL.shade;
  const AP = () => DL.Aeroporto;
  const ROSA = '#fe0178', ROSA_ESC = '#b3004f', ROSA_CLARO = '#ff7ab8';
  const iso = (x0, y0, x1, y1, alt, pad, fn) => AP().isoSpr(x0, y0, x1, y1, alt, pad, fn);
  const plana = (w, h, fn) => AP().plana(w, h, fn);
  const txt = (g, s, x, y, k, cor) => A.text(g, s, x, y, k, cor);
  const txtW = (s, k) => A.textW(s, k);
  const IX = (x, y) => x - y, IY = (x, y, z) => (x + y) / 2 - (z || 0);
  const C = {
    branco: { s: '#f2efe9', e: '#d6d0c5', t: '#f7f5f0' }, rosa: { s: ROSA, e: ROSA_ESC, t: ROSA_CLARO },
    escuro: { s: '#3a3f47', e: '#2a2e35', t: '#5d6573' }, preto: { s: '#202329', e: '#16181d', t: '#2e3239' },
    madeira: { s: '#a8743e', e: '#84562c', t: '#c48c54' }, grafite: { s: '#2a2e38', e: '#1e2129', t: '#3a3f4c' },
  };
  const FUNDOS = () => (DL.ShopFundos ? DL.ShopFundos.LISTA : []);
  // a miniatura de um papel de parede (w × h), suavizada (a original tem 90 × 180)
  function mini(id, w, h) {
    const q = DL.ShopFundos && DL.ShopFundos.quadro(id);
    const c = DL.mk(w, h), g = c.getContext('2d');
    if (q) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(q, 0, Math.round(q.height * 0.08), q.width, Math.round(q.height * 0.84), 0, 0, w, h); }
    else R(g, 0, 0, w, h, '#2a2e38');
    return c;
  }

  /* ------------------------------------------------------------------ */
  /* As peças da loja                                                     */
  /* ------------------------------------------------------------------ */
  // onde fica cada móvel (px do chão); o mapa usa para as colisões e o ponto de compra
  function geo(L) {
    const x0 = L.px.x0, x1 = L.px.x1, yw = L.px.y0;
    return {
      PRAT: { x0: x0 + 4, x1: x0 + 84, y0: yw + 1, y1: yw + 11 },
      SOM: { x0: x0 + 92, x1: x1 - 4, y0: yw + 1, y1: yw + 13 },
      VITRINE: { x0: x0 + 6, x1: x0 + 40, y0: yw + 46, y1: yw + 62 },
      BALCAO: { x0: x0 + 54, x1: x0 + 114, y0: yw + 40, y1: yw + 52 },
    };
  }
  function pecas(L, HP) {
    const x0 = L.px.x0, x1 = L.px.x1, yw = L.px.y0; // (yw = a linha da parede do fundo)
    const G = geo(L), out = {};
    // ---- a parede: letreiro neon, os quadros dos fundos e o pôster das músicas ----
    const w = x1 - x0 - 4;
    const img = plana(w, HP, (g) => {
      // o painel escuro do letreiro com o neon rosa
      R(g, 4, 2, w - 8, 18, '#1a0f22'); R(g, 4, 2, w - 8, 1, '#3a2448'); R(g, 4, 19, w - 8, 1, '#0a060e');
      const nome = 'TRIVENTO SHOP', tw = txtW(nome, 2), tx = Math.round((w - tw) / 2) + 7;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) txt(g, nome, tx + dx, 7 + dy, 2, 'rgba(254,1,120,0.35)');
      txt(g, nome, tx, 7, 2, '#ff9ccb');
      if (DL.logoTrivento) DL.logoTrivento(g, tx - 9, 11, 5, '#ff9ccb');
      // os 6 quadros dos papéis de parede (moldura branca)
      FUNDOS().forEach((f, i) => {
        const qx = 6 + i * 15, qy = 23;
        R(g, qx - 1, qy - 1, 13, 20, '#f4f1ea'); R(g, qx - 1, qy + 18, 13, 1, '#b8b0a3');
        g.drawImage(mini(f.id, 11, 18), qx, qy);
      });
      // o pôster das músicas: um disco de vinil e "NOVAS"
      // (no alto: as caixas de som ficam na frente da parte de baixo)
      const px = w - 44, py = 22;
      R(g, px, py, 40, 15, '#24123a'); R(g, px, py, 40, 1, '#4a2a6a');
      for (let r = 6; r >= 0; r--) A.disc(g, px + 8, py + 7, r, r === 6 ? '#0c0c10' : r === 2 ? ROSA : r < 2 ? '#f4f1ea' : r % 2 ? '#1c1c24' : '#14141a');
      txt(g, 'MÚSICAS', px + 16, py + 2, 1, '#ffffff');
      R(g, px + 15, py + 8, 24, 6, ROSA); txt(g, 'NOVAS', px + 16 + Math.max(0, Math.round((22 - txtW('NOVAS', 1)) / 2)), py + 8, 1, '#ffffff');
    });
    out.parede = iso(x0 + 2, yw, x1 - 2, yw + 1, HP + 2, 2, (o) => o.parede(img, [x0 + 2, yw + 0.2, HP], [1, 0, 0]));

    // ---- a prateleira do fundo: fones, discos e capinhas ----
    const { x0: px0, x1: px1, y0: py0, y1: py1 } = G.PRAT;
    out.prateleira = iso(px0, py0, px1, py1, 44, 3, (o, g) => {
      K.box(g, px0, py0, px1, py1, 0, 38, { s: '#e9e4dc', e: '#cbc5b9', t: '#f7f5f0' });
      K.box(g, px0 + 2, py0, px1 - 2, py1 - 1, 2, 36, { s: '#2a2e38', e: '#1e2129', t: '#3a3f4c' }); // o fundo escuro dos nichos
      for (const z of [12, 24]) K.box(g, px0 + 2, py0, px1 - 2, py1, z, z + 1.5, { s: '#f2efe9', e: '#d6d0c5', t: '#ffffff' });
      // em cima: os fones de ouvido (arco + conchas)
      const cores = [ROSA, '#2f9e8f', '#f2c14e', '#f4f1ea', '#6a5acd', ROSA_CLARO];
      for (let i = 0; i < 6; i++) {
        const fx = px0 + 6 + i * 12.5, c = cores[i];
        K.box(g, fx, py1 - 6, fx + 2, py1 - 3, 25.5, 30, { s: c, e: shade(c, -0.25), t: shade(c, 0.15) });
        K.box(g, fx + 7, py1 - 6, fx + 9, py1 - 3, 25.5, 30, { s: c, e: shade(c, -0.25), t: shade(c, 0.15) });
        const X0 = IX(fx + 1, py1 - 3), X1 = IX(fx + 8, py1 - 3), Y = IY(fx + 4.5, py1 - 3, 33);
        g.fillStyle = '#16181d'; for (let k = 0; k <= 8; k++) { const t = k / 8, x = X0 + (X1 - X0) * t, y = Y - Math.sin(Math.PI * t) * 3 + (X1 - X0) * 0 * t; g.fillRect(Math.round(x), Math.round(y + (t - 0.5) * 3.5), 1, 1); }
      }
      // no meio: os discos (capas coloridas em pé)
      const capas = ['#c8262e', '#f2c14e', '#2f6a8a', ROSA, '#2f9e8f', '#f4f1ea', '#8a4a6a', '#e86a2a', '#3c8a5c', '#6a5acd'];
      for (let i = 0; i < 10; i++) {
        const dx = px0 + 5 + i * 7.3, c = capas[i];
        K.box(g, dx, py1 - 6, dx + 6, py1 - 5, 13.5, 21.5, { s: c, e: shade(c, -0.3), t: shade(c, 0.2) });
        K.line(g, [dx + 1.5, py1 - 4.95, 17], [dx + 4.5, py1 - 4.95, 17], shade(c, -0.35));
      }
      // embaixo: as capinhas de celular, em caixinhas
      for (let i = 0; i < 12; i++) {
        const cx = px0 + 4 + i * 6.2, c = [ROSA, '#0b5a3c', '#ec7a1c', '#2a2e38', '#f4f1ea', '#2f6a8a'][i % 6];
        K.box(g, cx, py1 - 4, cx + 4, py1 - 3, 2, 9, { s: c, e: shade(c, -0.3), t: shade(c, 0.2) });
        K.box(g, cx + 1.2, py1 - 2.95, cx + 2.8, py1 - 2.9, 6, 8, { s: '#1b2230' });
      }
    });

    // ---- o canto do som: duas caixas altas e a vitrola num móvel baixo ----
    const { x0: sx0, x1: sx1, y0: sy0, y1: sy1 } = G.SOM;
    out.cantoSom = iso(sx0, sy0, sx1, sy1, 34, 3, (o, g) => {
      const caixa = (a, b) => {
        K.box(g, a, sy0 + 1, b, sy1 - 1, 0, 28, C.grafite);
        for (const [z, r] of [[21, 3], [9, 4]]) {
          const X = IX((a + b) / 2, sy1 - 0.95), Y = IY((a + b) / 2, sy1 - 0.95, z);
          A.disc(g, Math.round(X), Math.round(Y), r, '#16181d'); A.disc(g, Math.round(X), Math.round(Y), Math.max(1, r - 2), '#3a3f4c');
          R(g, Math.round(X), Math.round(Y), 1, 1, ROSA_CLARO);
        }
        K.line(g, [a, sy1 - 0.95, 27], [b, sy1 - 0.95, 27], ROSA);
      };
      caixa(sx0, sx0 + 10);
      caixa(sx1 - 10, sx1);
      // o móvel baixo com a vitrola e o disco girando (o giro é desenhado pelo mapa? não: um disco parado basta)
      const m0 = sx0 + 12, m1 = sx1 - 12;
      K.box(g, m0, sy0 + 2, m1, sy1 - 1, 0, 14, C.madeira);
      K.line(g, [(m0 + m1) / 2, sy1 - 0.95, 2], [(m0 + m1) / 2, sy1 - 0.95, 12], '#84562c');
      K.box(g, m0 + 3, sy0 + 3, m1 - 3, sy1 - 3, 14, 16, C.preto);
      const n = 14, cx = (m0 + m1) / 2 - 2, cy = (sy0 + sy1) / 2, pts = [];
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; pts.push([cx + Math.cos(a) * 4.5, cy + Math.sin(a) * 4.5, 16.2]); }
      K.poly(g, pts, '#0c0c10');
      K.poly(g, pts.map(([x, y, z]) => [cx + (x - cx) * 0.35, cy + (y - cy) * 0.35, 16.3]), ROSA);
      K.box(g, m1 - 7, sy0 + 4, m1 - 6, sy1 - 5, 16, 19, { s: '#c8ccd2', e: '#9aa3b0', t: '#e9ecef' }); // o braço
    });

    // ---- a mesa da vitrine: celulares em pé mostrando os papéis de parede ----
    const { x0: vx0, x1: vx1, y0: vy0, y1: vy1 } = G.VITRINE;
    out.vitrine = iso(vx0, vy0, vx1, vy1, 30, 3, (o, g) => {
      K.box(g, vx0, vy0, vx1, vy1, 0, 14, C.branco);
      K.line(g, [vx0, vy1 + 0.05, 10], [vx1, vy1 + 0.05, 10], ROSA);
      K.box(g, vx0, vy0, vx1, vy1, 14, 15, { s: '#e9e4dc', e: '#cbc5b9', t: '#fbf8f2' });
      FUNDOS().forEach((f, i) => {
        const fx = vx0 + 3 + (i % 3) * 11, fy = vy0 + 4 + Math.floor(i / 3) * 7;
        K.box(g, fx, fy, fx + 7, fy + 2, 15, 16, { s: '#16181d', e: '#0c0d10', t: '#2a2e38' }); // o suporte
        K.box(g, fx + 0.5, fy + 1, fx + 6.5, fy + 1.6, 16, 28, { s: '#16181d', e: '#0c0d10', t: '#2a2e38' });
        o.parede(mini(f.id, 5, 10), [fx + 1, fy + 1.65, 27.2], [1, 0, 0]);
      });
    });

    // ---- o balcão: branco com a faixa rosa e o logo, o tablet do caixa e uma sacolinha ----
    const { x0: bx0, x1: bx1, y0: by0, y1: by1 } = G.BALCAO;
    out.balcao = iso(bx0 - 2, by0 - 2, bx1 + 2, by1 + 2, 34, 3, (o, g) => {
      K.box(g, bx0, by0, bx1, by1, 0, 17, C.branco);
      K.box(g, bx0, by0, bx1, by1, 7, 10, { s: ROSA, e: ROSA_ESC });
      K.box(g, bx0, by0, bx1, by1, 17, 18.5, { s: '#2a2e38', e: '#1e2129', t: '#3a3f4c' });
      const X = Math.round(IX((bx0 + bx1) / 2, by1 + 0.05)), Y = Math.round(IY((bx0 + bx1) / 2, by1 + 0.05, 13));
      if (DL.logoTrivento) DL.logoTrivento(g, X, Y, 3, '#ffffff');
      // o tablet do caixa (tela acesa com o saldo)
      K.box(g, bx1 - 22, by0 + 3, bx1 - 12, by0 + 8, 18.5, 19.5, C.preto);
      K.box(g, bx1 - 21, by0 + 3, bx1 - 13, by0 + 4, 19.5, 26, { s: '#1b2230', e: '#15181f', t: '#2a2e35' });
      K.poly(g, [[bx1 - 20.5, by0 + 4.05, 25], [bx1 - 13.5, by0 + 4.05, 25], [bx1 - 13.5, by0 + 4.05, 21], [bx1 - 20.5, by0 + 4.05, 21]], '#56f2b1');
      // a sacolinha rosa da loja
      K.box(g, bx0 + 6, by0 + 3, bx0 + 13, by0 + 7, 18.5, 26, C.rosa);
      K.line(g, [bx0 + 8, by0 + 7.05, 26], [bx0 + 9.5, by0 + 7.05, 28.5], '#ffffff'); K.line(g, [bx0 + 9.5, by0 + 7.05, 28.5], [bx0 + 11, by0 + 7.05, 26], '#ffffff');
    });
    return out;
  }

  // o piso da loja: porcelanato claro com uma faixa rosa em volta (pinta direto no chão do mapa)
  function chao(g, L) {
    const x0 = L.px.x0, x1 = L.px.x1, y0 = L.px.y0, y1 = L.px.y1;
    for (let y = y0; y < y1; y += 16) for (let x = x0; x < x1; x += 16) {
      const c = ((x - x0) / 16 + (y - y0) / 16) % 2 ? '#ece8e1' : '#f4f1ea';
      R(g, x, y, 16, 16, c); R(g, x, y, 16, 1, '#dcd6cc'); R(g, x, y, 1, 16, '#dcd6cc');
    }
    R(g, x0, y1 - 3, x1 - x0, 3, ROSA); R(g, x0, y1 - 4, x1 - x0, 1, ROSA_CLARO);
    R(g, x0, y0, 2, y1 - y0, ROSA);
  }

  /* ------------------------------------------------------------------ */
  /* A janela da loja                                                    */
  /* ------------------------------------------------------------------ */
  let painel = null, GAME = null, OPC = {}, aba = 'fundos', sel = 0, confirma = null, msgT = 0, versoesDe = null;
  const MUS = () => DL.MusicaShop;
  const fmt = (n) => Math.round(n).toLocaleString('pt-BR');
  const carteira = () => DL.Carteira;
  function monta() {
    if (painel) return;
    painel = document.createElement('div');
    painel.id = 'shopPanel';
    painel.className = 'panel tshop';
    painel.setAttribute('role', 'dialog');
    painel.setAttribute('aria-modal', 'true');
    painel.setAttribute('aria-labelledby', 'tshopTitulo');
    painel.innerHTML =
      '<section class="tshop__box">' +
        '<header class="tshop__topo">' +
          '<span class="tshop__placa" aria-hidden="true"></span>' +
          '<div class="tshop__cab"><h2 id="tshopTitulo">Trivento Shop</h2><p class="tshop__sub">Pague com o XP que você ganha nos minigames.</p></div>' +
          '<div class="tshop__saldo" aria-live="polite"><span>Seu XP</span><b data-saldo>0</b></div>' +
        '</header>' +
        '<nav class="tshop__abas" role="tablist">' +
          '<button type="button" class="tshop__aba" role="tab" data-aba="fundos"><kbd>1</kbd> Papéis de parede</button>' +
          '<button type="button" class="tshop__aba" role="tab" data-aba="musicas"><kbd>2</kbd> Músicas</button>' +
        '</nav>' +
        '<div class="tshop__conteudo"></div>' +
        '<p class="tshop__msg" role="status" aria-live="polite"></p>' +
        '<footer class="tshop__rodape">' +
          '<span class="tshop__dica">Ganhe XP nos minigames: Engenharias, DataCode do DataLab, Agronomia e Veterinária.</span>' +
          '<button type="button" class="tshop__fechar" data-a="fechar">Fechar <kbd>Esc</kbd></button>' +
        '</footer>' +
      '</section>';
    const placa = plana(60, 16, (g) => {
      R(g, 0, 0, 60, 16, '#1a0f22'); R(g, 0, 0, 60, 1, '#3a2448');
      if (DL.logoTrivento) DL.logoTrivento(g, 8, 8, 5, '#ff9ccb');
      txt(g, 'SHOP', 18, 5, 2, '#ff9ccb');
    });
    placa.className = 'tshop__placaimg';
    painel.querySelector('.tshop__placa').appendChild(placa);
    document.body.appendChild(painel);
    painel.addEventListener('click', (ev) => {
      if (ev.target === painel) return fecha();
      if (ev.target.classList && ev.target.classList.contains('tshop__versoes')) return fechaVersoes();
      const b = ev.target.closest('[data-aba], [data-f], [data-a="fechar"], [data-m], [data-mv], [data-ma]');
      if (!b || b.disabled) return;
      if (b.dataset.a === 'fechar') return fecha();
      if (b.dataset.aba) return trocaAba(b.dataset.aba);
      if (b.dataset.m) return acaoMusica(b.dataset.m);
      if (b.dataset.mv) return escolheVersao(b.dataset.mv);
      if (b.dataset.ma) return controleMusica(b.dataset.ma);
      acao(b.dataset.f);
    });
    // o volume: muda na hora, sem redesenhar a janela (para o controle não sumir no meio do arrasto)
    painel.addEventListener('input', (ev) => {
      if (!ev.target.matches('.tshop__vol input') || !MUS()) return;
      MUS().volume(ev.target.value);
      const o = painel.querySelector('.tshop__vol output');
      if (o) o.textContent = MUS().volume() + '%';
    });
    window.addEventListener('venti:musica', () => {
      if (!aberto() || aba !== 'musicas') return;
      const a = document.activeElement;
      if (a && a.matches && a.matches('.tshop__vol input')) return; // arrastando o volume
      desenha();
    });
    window.addEventListener('venti:carteira', () => { if (aberto()) desenha(); });
    window.addEventListener('venti:cel-tema', () => { if (aberto()) desenha(); });
  }
  function msg(texto, tipo) {
    const p = painel.querySelector('.tshop__msg');
    p.textContent = texto || ''; p.className = 'tshop__msg' + (tipo ? ' is-' + tipo : '');
    clearTimeout(msgT);
    if (texto) msgT = setTimeout(() => { if (painel) p.textContent = ''; }, 5000);
  }
  function emUso(id) { return !!(DL.CelularTema && DL.CelularTema.atual().wallpaper === id); }
  function estadoDe(f) {
    const C = carteira();
    if (C && C.tem(f.id)) return emUso(f.id) ? 'uso' : 'tem';
    return C && C.saldo() >= f.preco ? 'pode' : 'falta';
  }
  function desenha() {
    const C = carteira();
    painel.querySelector('[data-saldo]').textContent = fmt(C ? C.saldo() : 0);
    painel.querySelectorAll('.tshop__aba').forEach((b) => { const on = b.dataset.aba === aba; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    const box = painel.querySelector('.tshop__conteudo');
    const fe = document.activeElement;
    const foco = fe && box.contains(fe) ? (fe.dataset.f || fe.dataset.m || (fe.dataset.ma ? 'ma:' + fe.dataset.ma : null)) : null;
    box.innerHTML = '';
    desenhaVersoes();
    if (aba === 'musicas') {
      desenhaMusicas(box);
      const alvoM = foco && box.querySelector('[data-m="' + foco + '"]');
      if (alvoM) alvoM.focus({ preventScroll: true });
      else if (foco && foco.indexOf('ma:') === 0) { const c = box.querySelector('[data-ma="' + foco.slice(3) + '"]'); if (c) c.focus({ preventScroll: true }); }
      return;
    }
    const grade = document.createElement('ul');
    grade.className = 'tshop__grade';
    FUNDOS().forEach((f, i) => {
      const e = estadoDe(f), li = document.createElement('li');
      li.className = 'tshop__item is-' + e + (i === sel ? ' is-sel' : '');
      const prev = document.createElement('canvas');
      const q = DL.ShopFundos.quadro(f.id);
      prev.width = 90; prev.height = 180; prev.className = 'tshop__prev';
      if (q) prev.getContext('2d').drawImage(q, 0, 0);
      const info = document.createElement('div');
      info.className = 'tshop__info';
      const nome = document.createElement('b'); nome.textContent = f.nome;
      const col = document.createElement('span'); col.className = 'tshop__col tshop__col--' + f.colecao; col.textContent = f.colecao === 'trivento' ? 'Trivento' : 'Serra Dourada';
      const desc = document.createElement('small'); desc.textContent = f.desc;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'tshop__btn'; b.dataset.f = f.id;
      const C = carteira(), falta = C ? Math.max(0, f.preco - C.saldo()) : f.preco;
      b.textContent = e === 'uso' ? 'Em uso ✓' : e === 'tem' ? 'Usar no celular' : confirma && confirma.id === f.id ? 'Confirmar: ' + fmt(f.preco) + ' XP' : e === 'pode' ? 'Comprar · ' + fmt(f.preco) + ' XP' : fmt(f.preco) + ' XP · faltam ' + fmt(falta);
      if (confirma && confirma.id === f.id) b.classList.add('is-confirma');
      b.setAttribute('aria-label', f.nome + ': ' + b.textContent);
      info.append(nome, col, desc, b);
      li.append(prev, info);
      grade.appendChild(li);
    });
    box.appendChild(grade);
    const alvo = foco && box.querySelector('[data-f="' + foco + '"]');
    if (alvo) alvo.focus({ preventScroll: true });
  }
  function acao(id) {
    const f = FUNDOS().find((x) => x.id === id), C = carteira();
    if (!f || !C) return;
    sel = FUNDOS().indexOf(f);
    const e = estadoDe(f);
    if (e === 'uso') { msg('Esse já é o papel de parede do seu celular.'); return desenha(); }
    if (e === 'tem') {
      if (DL.CelularTema) DL.CelularTema.aplicar({ wallpaper: f.id });
      msg('Pronto! "' + f.nome + '" agora é o papel de parede do seu celular.', 'ok');
      if (DL.sfx) DL.sfx.blip();
      if (OPC.aoUsar) OPC.aoUsar(f);
      return desenha();
    }
    if (e === 'falta') {
      const falta = Math.max(0, f.preco - C.saldo());
      msg('Ainda faltam ' + fmt(falta) + ' XP para "' + f.nome + '". Jogue um minigame e volte aqui!', 'aviso');
      return desenha();
    }
    // pode comprar: o 1º clique pede confirmação, o 2º (em até 4 s) compra
    if (!confirma || confirma.id !== f.id || performance.now() > confirma.ate) {
      confirma = { id: f.id, ate: performance.now() + 4000 };
      msg('Clique de novo para confirmar a compra de "' + f.nome + '" por ' + fmt(f.preco) + ' XP.');
      return desenha();
    }
    confirma = null;
    const r = C.comprar(f.id, f.preco);
    if (r.ok) {
      if (DL.CelularTema) DL.CelularTema.aplicar({ wallpaper: f.id });
      msg('Você comprou "' + f.nome + '"! Já está no seu celular (app Temas).', 'ok');
      if (DL.sfx) DL.sfx.chord(2);
      if (OPC.aoComprar) OPC.aoComprar(f);
    } else if (r.motivo === 'saldo') msg('Ainda faltam ' + fmt(r.falta) + ' XP. Jogue um minigame e volte aqui!', 'aviso');
    else if (r.motivo === 'ja') msg('Esse papel de parede já é seu.');
    else msg('Não deu para salvar a compra neste navegador.', 'aviso');
    desenha();
  }
  /* ---------------- a aba Músicas (o tocador fica em ui/musica-shop.js) ---------------- */
  const capas = {};
  function capa(m, tam) {
    // um disco de vinil em pixel art com o selo na cor da música
    const k = m.id + tam;
    if (!capas[k]) capas[k] = plana(tam, tam, (g) => {
      const c = tam / 2, rr = Math.floor(tam / 2) - 1;
      for (let r = rr; r >= 0; r--) A.disc(g, c, c, r, r === rr ? '#0c0c10' : r <= rr * 0.36 ? (r <= 1 ? '#f4f1ea' : m.cor) : r % 3 ? '#16161c' : '#24242c');
      R(g, Math.round(c - rr * 0.5), Math.round(c - rr * 0.6), 3, 1, '#ffffff55'); R(g, Math.round(c - rr * 0.65), Math.round(c - rr * 0.45), 2, 1, '#ffffff33');
    });
    const img = document.createElement('canvas');
    img.width = tam; img.height = tam;
    img.getContext('2d').drawImage(capas[k], 0, 0);
    return img;
  }
  const precoDe = (m) => Math.max(0, Math.round(Number(m.precoXP) || 0));
  function estadoMusica(m) {
    const M = MUS(), C = carteira();
    if (M.liberada(m.id)) return 'tem';
    if (precoDe(m) === 0) return 'gratis';
    return C && C.saldo() >= precoDe(m) ? 'pode' : 'falta';
  }
  function desenhaMusicas(box) {
    const M = MUS();
    if (!M) { box.textContent = 'As músicas não carregaram. Recarregue a página.'; return; }
    const agora = M.tocando(), esc = M.atual(), lig = M.ligado();
    const mostra = agora || (lig && esc ? esc : null);
    // o tocador: o que está tocando + ligar/desligar + parar + volume
    const pl = document.createElement('div');
    pl.className = 'tshop__player' + (agora ? ' is-tocando' : '');
    const mt = mostra && M.porId(mostra.id);
    const disco = mt ? capa(mt, 40) : capa({ id: 'vazio', cor: '#5a4a60' }, 40);
    disco.className = 'tshop__pdisco';
    const ag = document.createElement('div');
    ag.className = 'tshop__agora';
    ag.setAttribute('aria-live', 'polite');
    const t1 = document.createElement('small'), t2 = document.createElement('b'), t3 = document.createElement('span');
    if (mt) { t1.textContent = agora ? 'Tocando agora' : 'Começando…'; t2.textContent = mt.nome; t3.textContent = M.VERSOES[mostra.versao] + ' · ' + mt.artista; }
    else if (!lig && esc) { t1.textContent = 'Música desligada'; t2.textContent = M.porId(esc.id).nome; t3.textContent = 'Aperte "Ligar música" para ouvir de novo'; }
    else { t1.textContent = 'Nada tocando'; t2.textContent = 'Escolha uma música abaixo'; t3.textContent = 'Ela toca baixinho enquanto você joga'; }
    ag.append(t1, t2, t3);
    const ct = document.createElement('div');
    ct.className = 'tshop__ctrl';
    const bl = document.createElement('button');
    bl.type = 'button'; bl.className = 'tshop__mbtn' + (lig ? ' is-on' : ''); bl.dataset.ma = 'ligar';
    bl.setAttribute('aria-pressed', lig ? 'true' : 'false');
    bl.textContent = lig ? 'Música: ligada' : 'Música: desligada';
    const bp = document.createElement('button');
    bp.type = 'button'; bp.className = 'tshop__mbtn'; bp.dataset.ma = 'parar'; bp.textContent = '■ Parar música';
    bp.disabled = !esc && !agora;
    const vol = document.createElement('label');
    vol.className = 'tshop__vol';
    vol.innerHTML = '<span>Volume</span><input type="range" min="0" max="100" step="5" aria-label="Volume da música"><output></output>';
    vol.querySelector('input').value = String(M.volume());
    vol.querySelector('output').textContent = M.volume() + '%';
    ct.append(bl, bp, vol);
    pl.append(disco, ag, ct);
    box.appendChild(pl);
    // as músicas
    const grade = document.createElement('ul');
    grade.className = 'tshop__grade tshop__grade--mus';
    M.MUSICAS.forEach((m, i) => {
      const e = estadoMusica(m), toca = !!(mostra && mostra.id === m.id), li = document.createElement('li');
      li.className = 'tshop__item tshop__mus is-' + e + (toca ? ' is-tocando' : '') + (i === sel ? ' is-sel' : '');
      const cv = capa(m, 40); cv.className = 'tshop__capa';
      const info = document.createElement('div'); info.className = 'tshop__info';
      const nome = document.createElement('b'); nome.textContent = m.nome;
      const art = document.createElement('span'); art.className = 'tshop__col tshop__col--trivento'; art.textContent = m.artista;
      const desc = document.createElement('small');
      desc.textContent = toca ? '▶ ' + M.VERSOES[mostra.versao] : 'Versão Original e Versão Game (lo-fi)';
      if (toca) desc.className = 'tshop__tocando';
      const b = document.createElement('button'); b.type = 'button'; b.className = 'tshop__btn'; b.dataset.m = m.id;
      const p = precoDe(m), C = carteira(), falta = C ? Math.max(0, p - C.saldo()) : p;
      b.textContent = e === 'tem' ? (toca ? 'Trocar versão' : 'Ouvir') : e === 'gratis' ? 'Grátis · Ouvir'
        : confirma && confirma.id === 'm:' + m.id ? 'Confirmar: ' + fmt(p) + ' XP' : e === 'pode' ? 'Comprar · ' + fmt(p) + ' XP' : fmt(p) + ' XP · faltam ' + fmt(falta);
      if (confirma && confirma.id === 'm:' + m.id) b.classList.add('is-confirma');
      b.setAttribute('aria-label', m.nome + ', ' + m.artista + ': ' + b.textContent);
      info.append(nome, art, desc, b);
      li.append(cv, info);
      grade.appendChild(li);
    });
    box.appendChild(grade);
  }
  function acaoMusica(id) {
    const M = MUS(), m = M && M.porId(id), C = carteira();
    if (!m) return;
    sel = M.MUSICAS.indexOf(m);
    const e = estadoMusica(m);
    if (e === 'tem') return abreVersoes(id);
    if (e === 'gratis') { const r = M.comprar(id); if (r.ok) return abreVersoes(id); msg('Não deu para liberar a música neste navegador.', 'aviso'); return desenha(); }
    const p = precoDe(m);
    if (e === 'falta') {
      msg('Ainda faltam ' + fmt(Math.max(0, p - (C ? C.saldo() : 0))) + ' XP para "' + m.nome + '". Jogue um minigame e volte aqui!', 'aviso');
      return desenha();
    }
    if (!confirma || confirma.id !== 'm:' + id || performance.now() > confirma.ate) {
      confirma = { id: 'm:' + id, ate: performance.now() + 4000 };
      msg('Clique de novo para confirmar a compra de "' + m.nome + '" por ' + fmt(p) + ' XP.');
      return desenha();
    }
    confirma = null;
    const r = M.comprar(id);
    if (r.ok) {
      msg('Você comprou "' + m.nome + '"! Escolha a versão para ouvir.', 'ok');
      if (DL.sfx) DL.sfx.chord(2);
      return abreVersoes(id);
    }
    if (r.motivo === 'saldo') msg('Ainda faltam ' + fmt(r.falta) + ' XP. Jogue um minigame e volte aqui!', 'aviso');
    else msg('Não deu para salvar a compra neste navegador.', 'aviso');
    desenha();
  }
  function controleMusica(a) {
    const M = MUS();
    if (!M) return;
    if (a === 'fecha-versoes') return fechaVersoes();
    if (a === 'ligar') {
      const on = !M.ligado();
      M.ligar(on);
      msg(on ? (M.atual() ? 'Música ligada.' : 'Música ligada. Escolha uma música abaixo.') : 'Música desligada.');
    } else if (a === 'parar') { M.parar(); msg('Música parada.'); }
    desenha();
  }
  function abreVersoes(id) {
    versoesDe = id; confirma = null;
    if (MUS() && MUS().prepara) MUS().prepara(id); // a versão game já vai carregando enquanto o jogador escolhe
    if (DL.sfx) DL.sfx.blip();
    desenha();
    requestAnimationFrame(() => {
      const v = painel && painel.querySelector('.tshop__versoes .is-on') || painel.querySelector('.tshop__versoes [data-mv]');
      if (v) v.focus({ preventScroll: true });
    });
  }
  function fechaVersoes() {
    if (!versoesDe) return;
    const id = versoesDe; versoesDe = null;
    desenha();
    requestAnimationFrame(() => { const b = painel && painel.querySelector('[data-m="' + id + '"]'); if (b) b.focus({ preventScroll: true }); });
  }
  function escolheVersao(v) {
    const M = MUS(), m = M && versoesDe && M.porId(versoesDe);
    if (!m) return;
    if (M.tocar(m.id, v)) msg('Tocando "' + m.nome + '" · ' + M.VERSOES[v] + '.', 'ok');
    versoesDe = null;
    desenha();
    requestAnimationFrame(() => { const b = painel && painel.querySelector('[data-m="' + m.id + '"]'); if (b) b.focus({ preventScroll: true }); });
  }
  function desenhaVersoes() {
    let d = painel.querySelector('.tshop__versoes');
    const M = MUS(), m = versoesDe && M && M.porId(versoesDe);
    if (!m) { if (d) d.remove(); return; }
    if (!d) { d = document.createElement('div'); d.className = 'tshop__versoes'; painel.appendChild(d); }
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'tshopVerTitulo');
    const ag = M.tocando() || (M.ligado() && M.atual());
    const na = (v) => !!(ag && ag.id === m.id && ag.versao === v);
    d.innerHTML =
      '<div class="tshop__vbox">' +
        '<span class="tshop__vcapa"></span>' +
        '<h3 id="tshopVerTitulo"></h3><p></p>' +
        '<button type="button" class="tshop__vbtn' + (na('original') ? ' is-on' : '') + '" data-mv="original"><b>1) Versão Original</b><small>A música completa, com a cantora</small></button>' +
        '<button type="button" class="tshop__vbtn' + (na('game') ? ' is-on' : '') + '" data-mv="game"><b>2) Versão Game (lo-fi)</b><small>Batida do jogo, sem voz, no mesmo ritmo</small></button>' +
        '<button type="button" class="tshop__fechar" data-ma="fecha-versoes">Fechar <kbd>Esc</kbd></button>' +
      '</div>';
    d.querySelector('h3').textContent = m.nome;
    d.querySelector('p').textContent = m.artista + ' · escolha a versão';
    const c = capa(m, 40); c.className = 'tshop__capa';
    d.querySelector('.tshop__vcapa').appendChild(c);
    d.querySelectorAll('.tshop__vbtn.is-on small').forEach((s) => { s.textContent = '▶ Tocando agora'; });
  }

  function trocaAba(a) {
    if (a !== 'fundos' && a !== 'musicas') return;
    aba = a; confirma = null; msg(''); versoesDe = null;
    desenha();
    requestAnimationFrame(() => foca());
  }
  function itens() { return painel ? [...painel.querySelectorAll('.tshop__btn')] : []; }
  function foca() {
    const bs = itens();
    if (!bs.length) { const t = painel.querySelector('.tshop__aba.is-on'); if (t) t.focus({ preventScroll: true }); return; }
    sel = Math.max(0, Math.min(sel, bs.length - 1));
    painel.querySelectorAll('.tshop__item').forEach((li, k) => li.classList.toggle('is-sel', k === sel));
    bs[sel].focus({ preventScroll: true });
    bs[sel].closest('.tshop__item').scrollIntoView({ block: 'nearest' });
  }
  function colunas() {
    const lis = painel ? [...painel.querySelectorAll('.tshop__item')] : [];
    if (lis.length < 2) return 1;
    let n = 1; while (n < lis.length && lis[n].offsetTop === lis[0].offsetTop) n++;
    return n;
  }
  function teclaVersoes(ev) {
    // o menu de versões da música está aberto: só ele responde
    const bs = [...painel.querySelectorAll('.tshop__versoes button')];
    const i = bs.indexOf(document.activeElement);
    if (ev.key === 'Escape') fechaVersoes();
    else if (ev.key === 'ArrowDown' || ev.key === 'ArrowRight' || ev.key === 'Tab' && !ev.shiftKey) bs[(i + 1) % bs.length].focus();
    else if (ev.key === 'ArrowUp' || ev.key === 'ArrowLeft' || ev.key === 'Tab' && ev.shiftKey) bs[(i - 1 + bs.length) % bs.length].focus();
    else if (ev.key === '1') escolheVersao('original');
    else if (ev.key === '2') escolheVersao('game');
    else if (ev.key === 'Enter' || ev.key === ' ') { if (!ev.repeat && i >= 0) bs[i].click(); }
    else return false;
    return true;
  }
  function tecla(ev) {
    if (!aberto()) return;
    let usou = true;
    const n = itens().length, c = colunas();
    const a0 = document.activeElement, noVolume = !!(a0 && a0.matches && a0.matches('.tshop__vol input'));
    if (versoesDe) usou = teclaVersoes(ev);
    else if (ev.key === 'Escape') fecha();
    else if (noVolume && /^Arrow|^(Home|End|PageUp|PageDown)$/.test(ev.key)) usou = false; // o controle de volume usa as setas
    else if (ev.key === '1') trocaAba('fundos');
    else if (ev.key === '2') trocaAba('musicas');
    else if (n && (ev.key === 'ArrowRight' || ev.code === 'KeyD')) { sel = (sel + 1) % n; foca(); }
    else if (n && (ev.key === 'ArrowLeft' || ev.code === 'KeyA')) { sel = (sel - 1 + n) % n; foca(); }
    else if (n && (ev.key === 'ArrowDown' || ev.code === 'KeyS')) { sel = Math.min(n - 1, sel + c); foca(); }
    else if (n && (ev.key === 'ArrowUp' || ev.code === 'KeyW')) { sel = Math.max(0, sel - c); foca(); }
    else if (ev.key === 'Enter' || ev.key === ' ') {
      const a = document.activeElement;
      if (ev.repeat) { /* nada */ } else if (a && painel.contains(a) && a.tagName === 'BUTTON') a.click();
      else if (n) itens()[sel].click();
    } else usou = false;
    if (usou) { ev.preventDefault(); ev.stopImmediatePropagation(); }
  }
  function abre(game, opc) {
    monta();
    GAME = game; OPC = opc || {}; confirma = null;
    if (game) { game.locked = true; if (game.keys) game.keys.clear(); }
    painel.classList.add('is-open');
    msg('');
    desenha();
    if (DL.sfx) DL.sfx.blip();
    window.addEventListener('keydown', tecla, true);
    requestAnimationFrame(() => foca());
  }
  function fecha() {
    if (!aberto()) return;
    painel.classList.remove('is-open');
    versoesDe = null; desenhaVersoes();
    window.removeEventListener('keydown', tecla, true);
    if (document.activeElement && painel.contains(document.activeElement)) document.activeElement.blur();
    if (GAME) GAME.locked = false;
    GAME = null; OPC = {}; confirma = null;
  }
  const aberto = () => !!(painel && painel.classList.contains('is-open'));

  DL.AeroShop = { geo, pecas, chao, abre, fecha, aberto };
})();
