/* Venti Experience — o RESTO DO COCKPIT para o olhar 360 (usado por cockpit-arte.js e cockpit.js).
   O cockpit inteiro é uma FAIXA CILÍNDRICA pintada uma vez (PW × (MU + H + MD) px): girar a cabeça só
   desloca a faixa, então os pixels continuam nítidos e não há distorção nem emenda. A coluna PW/2 é a frente
   (o painel de cockpit-arte.js, colado no meio); as pontas da faixa (x = 0 e x = PW) se encontram atrás,
   no meio da porta. A linha MU da faixa é o y = 0 da frente; acima dela, o teto; abaixo de H, o chão.

     esquerda (x < frente)                frente (WA)                 direita (x > frente)
     porta · armário · disjuntores ·  janela 2 · janela 1 | painel | janela 1 · janela 2 · bagageiro · assento extra · porta
     extintor                                                         (fones, mapas, microfone)

   Os vidros ficam vazados: lá fora (cockpit.js) aparece por eles; a asa e o motor são desenhados lá fora
   (asas()), presos ao avião (não giram com o céu). O que se mexe tem função própria (vivos()):
   a caneca de café com vapor, a porta que desliza e as luzinhas.
   d = distância (px) da borda da frente, para os dois lados. */
(function () {
  'use strict';
  const DL = window.DL, R = DL.R, A = DL.Arte, CA = DL.CockpitArte;
  const { poly, linha, caixa, disc, txt, txtC, C, F, PW, WA, MU, MD, BAYER } = CA;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ROSA = '#fe0178';

  // cores das paredes (as mesmas famílias da frente: cinza arroxeado)
  const P = {
    parede: '#3f3c49', paredeLuz: '#4f4b5b', paredeEsc: '#2c2a34', emenda: '#24222b',
    console: '#2c2f3a', consoleLuz: '#3d4150', consoleEsc: '#1d1f27',
    parafuso: '#6a6478', borracha: '#121218', moldura: '#55516a', molduraLuz: '#726c86', molduraEsc: '#34314a',
    chao: '#1b1d24', chaoLuz: '#23262f', chaoEsc: '#131419',
  };

  /* ------------------------------------------------------------------ */
  /* Medidas da volta                                                    */
  /* ------------------------------------------------------------------ */
  function medidasVolta(k) {
    const SX0 = (PW >> 1) - k.cx;                       // onde a frente começa na faixa
    const yL = Math.round(k.lip(0));                     // a borda do teto nas laterais (a mesma da frente na emenda)
    const yT = yL + 14;                                  // o alto da janela 1 (idem)
    const yS = k.painel;                                 // o parapeito (o painel da frente começa na mesma altura)
    const yF = k.H + 40;                                 // o chão das laterais e do fundo
    // x de quem está a d px da frente, de cada lado (s = −1 esquerda, +1 direita)
    const X = (s, d) => (s < 0 ? SX0 - d : SX0 + WA + d);
    // um trecho [d0, d1] de um lado: { x, w }
    const T = (s, d0, d1) => (s < 0 ? { x: SX0 - d1, w: d1 - d0 } : { x: SX0 + WA + d0, w: d1 - d0 });
    return { SX0, yL, yT, yS, yF, X, T, HS: MU + k.H + MD };
  }
  // as janelas de cada lado (d0, d1, alto, baixo, raio dos cantos)
  const janelas = (m) => [
    { d0: 0, d1: 150, y0: m.yT, y1: m.yS, r: 10, emenda: true },
    { d0: 186, d1: 330, y0: m.yT + 12, y1: m.yS - 16, r: 12 },
  ];
  const PORTA = 78; // meia largura da porta (o meio dela é x = 0 = PW)

  /* ------------------------------------------------------------------ */
  /* Ferramentas                                                         */
  /* ------------------------------------------------------------------ */
  // retângulo de cantos redondos (pixels), opcional só de um lado (emenda: sem cantos do lado da frente)
  function retRedondo(g, x, y, w, h, r, cor, semEsq, semDir) {
    for (let j = 0; j < h; j++) {
      let m = 0;
      const dy = j < r ? r - j - 0.5 : j > h - r - 1 ? j - (h - r - 1) + 0.5 : 0;
      if (dy) m = Math.round(r - Math.sqrt(Math.max(0, r * r - dy * dy)));
      const ml = semEsq ? 0 : m, mr = semDir ? 0 : m;
      R(g, x + ml, y + j, w - ml - mr, 1, cor);
    }
  }
  const parafuso = (g, x, y) => { R(g, x, y, 2, 2, '#16151c'); R(g, x, y, 1, 1, P.parafuso); };
  // ruído pixelado estável (textura do carpete)
  const h2 = (x, y) => DL.hash(x * 7349 + y * 1913);

  /* ------------------------------------------------------------------ */
  /* A faixa (pintada uma vez)                                           */
  /* ------------------------------------------------------------------ */
  function monta(k) {
    const m = medidasVolta(k);
    k.volta = m;
    const c = DL.mk(PW, m.HS), g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.translate(0, MU);                        // daqui em diante: o y da frente
    m.luzes = [];                              // as luzinhas da volta (desenhadas a cada quadro)
    const Y0 = -MU, Y1 = k.H + MD;
    // 1 paredes, teto e chão (o fundo de tudo)
    R(g, 0, Y0, PW, Y1 - Y0, P.parede);
    teto(g, k, m);
    chao(g, k, m);
    // 2 cada lado: janelas, molduras, colunas, parapeito e console
    for (const s of [-1, 1]) lado(g, k, m, s);
    // 3 o fundo: armário, porta, painel da trava, assento extra
    fundo(g, k, m);
    // 4 a frente (o painel pintado por cockpit-arte.js) e o que fica acima e abaixo dela
    acimaFrente(g, k, m);
    g.clearRect(m.SX0, 0, WA, k.H);            // (os vidros da frente ficam vazados também na faixa)
    g.drawImage(k.fixo, m.SX0, 0);
    abaixoFrente(g, k, m);
    emendas(g, k, m);
    // 5 a luz do fim de tarde nas laterais, no fundo, no teto e no chão (a frente já tem a dela)
    luz(c, k, m);
    // os detalhes que ficam POR CIMA da luz (adesivos e papéis não pegam a sombra em degraus)
    g.setTransform(1, 0, 0, 1, 0, MU);
    detalhesClaros(g, k, m);
    k.voltaImg = c;
    // os reflexos dos vidros (frente + laterais), por cima de lá fora e por baixo da faixa
    const v = DL.mk(PW, m.HS), vg = v.getContext('2d');
    vg.drawImage(k.vidroImg, m.SX0, MU);
    vg.translate(0, MU);
    for (const s of [-1, 1]) for (const j of janelas(m)) {
      const t = m.T(s, j.d0, j.d1);
      vg.fillStyle = 'rgba(255,236,210,' + (s < 0 ? 0.07 : 0.04) + ')';
      for (const [dx, w] of [[0.2, 22], [0.48, 6], [0.7, 12]]) {
        const x = t.x + t.w * dx;
        poly(vg, [[x, j.y0], [x + w, j.y0], [x + w - 40, j.y1], [x - 40, j.y1]]);
      }
    }
    k.voltaVidro = v;
    return m;
  }

  /* ---------- o teto ---------- */
  function teto(g, k, m) {
    const { yL } = m;
    R(g, 0, -MU, PW, yL + MU, C.teto);
    // emendas das placas e a faixa de cima
    for (let x = 0; x < PW; x += 72) R(g, x, -MU, 1, yL + MU, C.tetoEsc);
    R(g, 0, yL - 44, PW, 1, C.tetoEsc); R(g, 0, yL - 43, PW, 1, C.tetoClaro);
    // a borda do teto (igual à da frente) e a faixa de coluna até a janela
    R(g, 0, yL, PW, 1, '#7a5f62'); R(g, 0, yL + 1, PW, 2, C.bordaTeto); R(g, 0, yL - 3, PW, 1, C.tetoEsc);
    R(g, 0, yL + 3, PW, m.yT - yL - 3, C.coluna);
    for (const s of [-1, 1]) {
      // as saídas de ar (bico redondo) e a luz do teto (domo)
      for (const d of [70, 112]) {
        const x = m.X(s, d);
        disc(g, x, yL - 20, 6, '#16151c'); disc(g, x, yL - 20, 5, '#4a4756'); disc(g, x - 1, yL - 21, 3, '#5f5b6b'); disc(g, x, yL - 20, 2, '#121218');
      }
      const xd = m.X(s, 250);
      R(g, xd - 16, yL - 32, 32, 14, '#16151c'); caixa(g, xd - 15, yL - 31, 30, 12, '#5f5b6b', '#726c86', '#3b3946');
      R(g, xd - 12, yL - 28, 24, 6, '#fff0c8'); R(g, xd - 12, yL - 28, 24, 1, '#ffffff'); R(g, xd - 12, yL - 23, 24, 1, '#e8c890');
      m.luzes.push({ x: xd - 12, y: yL - 28, w: 24, h: 6, cor: '#fff0c8', modo: 'fixa', brilho: 0.12 });
      // a alça de segurar, em cima da janela 1
      const ta = m.T(s, 30, 132);
      R(g, ta.x + 4, yL - 6, ta.w - 8, 3, '#16151c'); R(g, ta.x + 5, yL - 6, ta.w - 10, 1, '#8a8496');
      for (const xx of [ta.x, ta.x + ta.w - 8]) { R(g, xx, yL - 10, 8, 8, '#16151c'); caixa(g, xx + 1, yL - 9, 6, 6, '#3b3946', '#5f5b6b', '#24222b'); }
    }
    // atrás, em cima da porta: o alto-falante e a luz de emergência
    for (const x of [0, PW]) {
      R(g, x - 26, yL - 30, 52, 14, '#16151c');
      R(g, x - 25, yL - 29, 50, 12, '#2c2a34');
      for (let i = 0; i < 12; i++) R(g, x - 23 + i * 4, yL - 27, 2, 8, '#16151c');
    }
    m.luzes.push({ x: 40, y: yL - 26, w: 4, h: 2, cor: C.verde, modo: 'pisca', hz: 0.25, ph: 0 });
  }

  /* ---------- o chão (carpete escuro) ---------- */
  function chao(g, k, m) {
    const { yF } = m, Y1 = k.H + MD;
    R(g, 0, yF, PW, Y1 - yF, P.chao);
    for (let y = yF + 2; y < Y1; y++) for (let x = (y * 3) % 5; x < PW; x += 5) {
      const v = h2(x, y);
      if (v < 0.25) R(g, x, y, 1, 1, P.chaoEsc); else if (v > 0.86) R(g, x, y, 1, 1, P.chaoLuz);
    }
    // o rodapé (a parede encontra o chão)
    R(g, 0, yF - 6, PW, 6, P.paredeEsc); R(g, 0, yF - 6, PW, 1, P.paredeLuz); R(g, 0, yF, PW, 1, '#0b0b0f');
  }

  /* ---------- um lado (janelas, colunas, parapeito, console e o que fica neles) ---------- */
  function lado(g, k, m, s) {
    const { yS, yF } = m;
    const esq = s < 0;
    // o console embaixo das janelas (até a d = 340), com o parapeito por cima
    const tc = m.T(s, 0, 340);
    R(g, tc.x, yS, tc.w, yF - 6 - yS, P.console);
    R(g, tc.x, yS, tc.w, 6, '#4d4a59'); R(g, tc.x, yS, tc.w, 1, '#6a6274'); R(g, tc.x, yS + 6, tc.w, 1, '#0d0d12');
    R(g, tc.x, yS + 7, tc.w, 2, P.consoleEsc);
    // as placas do console, parafusadas
    for (const [d0, d1] of [[0, 112], [112, 186], [186, 340]]) {
      const t = m.T(s, d0, d1);
      R(g, t.x, yS + 9, 1, yF - 15 - yS, '#14161c'); R(g, t.x + 1, yS + 9, 1, yF - 15 - yS, P.consoleLuz);
      for (const xx of [t.x + 4, t.x + t.w - 6]) for (const yy of [yS + 12, yF - 12]) parafuso(g, xx, yy);
    }
    // o fim do console (a quina, de lado)
    const xq = m.X(s, 340);
    R(g, esq ? xq : xq - 4, yS, 4, yF - 6 - yS, P.consoleEsc);
    // as janelas: buracos com o friso de borracha e a moldura grossa parafusada
    for (const j of janelas(m)) {
      const t = m.T(s, j.d0, j.d1), h = j.y1 - j.y0, semE = j.emenda && !esq, semD = j.emenda && esq;
      // a moldura (por baixo do buraco, 6 px maior), com luz em cima e sombra embaixo
      retRedondo(g, t.x - 6, j.y0 - 6, t.w + 12, h + 12, j.r + 6, P.molduraEsc, semE, semD);
      retRedondo(g, t.x - 5, j.y0 - 5, t.w + 10, h + 9, j.r + 5, P.moldura, semE, semD);
      retRedondo(g, t.x - 5, j.y0 - 5, t.w + 10, 3, 2, P.molduraLuz, semE, semD);
      retRedondo(g, t.x - 1, j.y0 - 1, t.w + 2, h + 2, j.r + 1, P.borracha, semE, semD);
      // o buraco
      g.save(); g.globalCompositeOperation = 'destination-out';
      retRedondo(g, t.x, j.y0, t.w, h, j.r, '#000', semE, semD);
      g.restore();
      // os parafusos em volta, a cada 12 px
      for (let x = t.x + 6; x < t.x + t.w - 4; x += 12) { parafuso(g, x, j.y0 - 4); parafuso(g, x, j.y1 + 2); }
      if (!j.emenda) for (let y = j.y0 + 8; y < j.y1 - 6; y += 12) { parafuso(g, t.x - 4, y); parafuso(g, t.x + t.w + 2, y); }
    }
    // as colunas entre as janelas (com volume: a luz vem de onde está o sol, a frente esquerda)
    for (const [d0, d1] of [[150, 186], [330, 360]]) {
      const t = m.T(s, d0, d1);
      R(g, t.x, m.yT - 6, t.w, yS - m.yT + 6, C.coluna);
      R(g, esq ? t.x + t.w - 3 : t.x, m.yT - 6, 3, yS - m.yT + 6, C.colunaClara);
      R(g, esq ? t.x : t.x + t.w - 3, m.yT - 6, 3, yS - m.yT + 6, C.colunaEsc);
    }
    // a trava da janela 1 (ela corre para trás): a alavanca com o puxador vermelho
    const xt = m.X(s, 22);
    R(g, xt - 3, yS - 22, 7, 16, '#16151c'); caixa(g, xt - 2, yS - 21, 5, 14, '#5f5b6b', '#8a8496', '#34314a');
    R(g, xt - 3, yS - 26, 7, 5, '#16151c'); R(g, xt - 2, yS - 25, 5, 3, '#c43030'); R(g, xt - 2, yS - 25, 2, 1, '#ff8a80');
    if (esq) consoleEsquerdo(g, k, m); else consoleDireito(g, k, m);
    // a parede de trás de cada lado (depois das janelas), com as nervuras
    const tp = m.T(s, 360, 700);
    for (let x = tp.x; x < tp.x + tp.w; x += 85) { R(g, x, m.yL + 3, 1, yF - m.yL - 9, P.emenda); R(g, x + 1, m.yL + 3, 1, yF - m.yL - 9, P.paredeLuz); }
    if (esq) disjuntores(g, k, m); else ladoDireitoFundo(g, k, m);
  }

  // o console do piloto (esquerda): o volante da roda do nariz, o porta-copo, o adesivo, o oxigênio, a prancheta
  function consoleEsquerdo(g, k, m) {
    const { yS } = m, X = (d) => m.X(-1, d);
    // o volante da roda do nariz (tiller), deitado no parapeito
    const xv = X(50);
    poly(g, [[xv - 18, yS + 1], [xv + 18, yS + 1], [xv + 15, yS + 7], [xv - 15, yS + 7]], '#0d0d12');
    poly(g, [[xv - 16, yS + 1], [xv + 16, yS + 1], [xv + 13, yS + 5], [xv - 13, yS + 5]], '#3a3d47');
    R(g, xv - 10, yS + 2, 20, 2, '#1a1c22'); R(g, xv - 14, yS + 1, 28, 1, '#6a7180');
    R(g, xv + 9, yS - 6, 4, 7, '#0d0d12'); R(g, xv + 10, yS - 5, 2, 5, '#c8cdd6'); // o pino de pegar
    txt(g, 'TILLER', xv - 12, yS + 12, '#7c8496');
    // o porta-copo (a caneca é desenhada a cada quadro: vivos())
    const xc = X(102);
    R(g, xc - 9, yS - 1, 18, 4, '#0d0d12'); R(g, xc - 8, yS - 1, 16, 1, '#5d6573'); R(g, xc - 7, yS, 14, 2, '#08080a');
    // o oxigênio: a caixa da máscara com a aba amarela
    const xo = X(223);
    caixa(g, xo - 26, yS + 12, 52, 30, '#3a3d47', '#555966', '#1c1d23', '#0b0b0f');
    R(g, xo - 22, yS + 16, 44, 12, '#2a2c33'); R(g, xo - 22, yS + 16, 44, 1, '#4a4d59');
    caixa(g, xo - 10, yS + 30, 20, 8, '#e8b830', '#ffe08a', '#a87d1a', '#3a2a08');
    txt(g, 'O2', xo - 19, yS + 19, '#e8ecf2'); txt(g, 'TESTE', xo - 8, yS + 32, '#3a2a08');
    m.luzes.push({ x: xo + 12, y: yS + 19, w: 3, h: 2, cor: C.verde, modo: 'fixa' });
  }
  // o console do copiloto (direita): o bolso dos mapas, a garrafa d'água, o oxigênio e o microfone de mão
  function consoleDireito(g, k, m) {
    const { yS, yF } = m, X = (d) => m.X(1, d);
    // o bolso de mapas (lona escura) com as cartas de papel saindo
    const t = m.T(1, 24, 104);
    for (const [dx, dy, w, cor] of [[8, -10, 22, '#e9e4d6'], [30, -14, 18, '#d8e8f0'], [50, -8, 20, '#f1ede2']]) {
      R(g, t.x + dx, yS + 16 + dy, w, 20, '#0d0d12'); R(g, t.x + dx + 1, yS + 17 + dy, w - 2, 19, cor);
      for (let j = 0; j < 3; j++) R(g, t.x + dx + 3, yS + 20 + dy + j * 3, w - 7, 1, '#8a93a6');
    }
    R(g, t.x, yS + 16, t.w, 34, '#0d0d12'); R(g, t.x + 1, yS + 17, t.w - 2, 32, '#2a2e3a'); R(g, t.x + 1, yS + 17, t.w - 2, 2, '#3d4352');
    for (let x = t.x + 4; x < t.x + t.w - 3; x += 4) R(g, x, yS + 20, 2, 1, '#1d2028'); // a costura
    txt(g, 'CARTAS', t.x + 6, yS + 30, '#7c8496');
    // a garrafa d'água do copiloto, no porta-copo
    const xg = X(140);
    R(g, xg - 9, yS - 1, 18, 4, '#0d0d12'); R(g, xg - 8, yS - 1, 16, 1, '#5d6573');
    R(g, xg - 4, yS - 26, 9, 26, '#0d0d12'); R(g, xg - 3, yS - 25, 7, 25, '#9ed6f0'); R(g, xg - 3, yS - 25, 2, 25, '#d8f2ff');
    R(g, xg - 3, yS - 14, 7, 5, ROSA); R(g, xg - 2, yS - 30, 5, 5, '#0d0d12'); R(g, xg - 1, yS - 29, 3, 3, '#2a2e3a');
    // o oxigênio (igual ao do piloto)
    const xo = X(223);
    caixa(g, xo - 26, yS + 12, 52, 30, '#3a3d47', '#555966', '#1c1d23', '#0b0b0f');
    R(g, xo - 22, yS + 16, 44, 12, '#2a2c33'); R(g, xo - 22, yS + 16, 44, 1, '#4a4d59');
    caixa(g, xo - 10, yS + 30, 20, 8, '#e8b830', '#ffe08a', '#a87d1a', '#3a2a08');
    txt(g, 'O2', xo - 19, yS + 19, '#e8ecf2'); txt(g, 'TESTE', xo - 8, yS + 32, '#3a2a08');
    // o microfone de mão, pendurado no gancho, com o fio enrolado
    const xm = X(298);
    R(g, xm - 4, yS + 10, 8, 4, '#0d0d12'); R(g, xm - 3, yS + 11, 6, 2, '#6a7180');
    R(g, xm - 6, yS + 14, 12, 22, '#0d0d12'); caixa(g, xm - 5, yS + 15, 10, 20, '#2a2c33', '#4a4d59', '#15161b');
    for (let j = 0; j < 3; j++) R(g, xm - 3, yS + 19 + j * 3, 6, 1, '#15161b');
    R(g, xm + 2, yS + 18, 2, 4, '#3a3d47');
    for (let y = yS + 36, i = 0; y < yF - 12; y += 3, i++) R(g, xm - 2 + (i % 2 ? 2 : 0), y, 3, 2, '#14151a');
  }
  // atrás, à esquerda: o painel de disjuntores e o extintor
  function disjuntores(g, k, m) {
    const { yT, yS, yF } = m, t = m.T(-1, 392, 648), y0 = yT + 2, y1 = yS + 40;
    caixa(g, t.x, y0, t.w, y1 - y0, '#24262e', '#343744', '#16171d', '#0b0b0f');
    txt(g, 'DISJUNTORES', t.x + 6, y0 + 4, '#9aa3b0');
    const grupos = ['ELETRICA', 'COMBUST', 'HIDRAUL', 'ANTI GELO', 'LUZES', 'RADIOS'];
    for (let gi = 0; gi < 6; gi++) {
      const gx = t.x + 8 + (gi % 3) * 82, gy = y0 + 16 + Math.floor(gi / 3) * Math.round((y1 - y0 - 18) / 2);
      txt(g, grupos[gi], gx, gy, '#7c8496');
      R(g, gx, gy + 7, 74, 1, '#3a3d47');
      for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) {
        const bx = gx + i * 9, by = gy + 12 + j * 14;
        if (by > y1 - 10) continue;
        const saltou = DL.hash(gi * 97 + j * 13 + i) > 0.94; // um ou outro "saltado": aparece o anel branco
        R(g, bx, by, 6, 7, '#0b0b0f'); R(g, bx + 1, by + (saltou ? 0 : 2), 4, saltou ? 3 : 4, '#1d1e24'); R(g, bx + 1, by + (saltou ? 0 : 2), 4, 1, '#4a4d58');
        if (saltou) R(g, bx + 1, by + 3, 4, 2, '#e8ecf2');
        R(g, bx, by + 8, 6, 2, '#2a2c33');
      }
    }
    // o extintor de incêndio, preso por duas cintas, perto do chão
    const xe = m.X(-1, 600), ye = yF - 112;
    R(g, xe - 12, ye - 4, 24, 116, '#16151c');
    poly(g, [[xe - 11, ye + 10], [xe + 11, ye + 10], [xe + 11, ye + 104], [xe - 11, ye + 104]], '#9a2020');
    R(g, xe - 10, ye + 10, 20, 94, '#c8302c'); R(g, xe - 8, ye + 12, 4, 88, '#e85a50'); R(g, xe - 7, ye + 14, 1, 70, '#ff9a90'); R(g, xe + 6, ye + 12, 4, 90, '#8a1a18');
    R(g, xe - 7, ye + 4, 14, 6, '#1a1c22'); R(g, xe - 4, ye - 4, 8, 8, '#2a2c33'); R(g, xe - 2, ye - 3, 4, 2, '#c8cdd6'); // a cabeça e o gatilho
    R(g, xe + 4, ye - 2, 12, 3, '#1a1c22'); R(g, xe + 14, ye - 2, 3, 30, '#14151a');                                     // a mangueira
    disc(g, xe - 1, ye + 22, 4, '#0b0b0f'); disc(g, xe - 1, ye + 22, 3, '#f2f4f7'); R(g, xe - 1, ye + 20, 1, 3, '#3fd06a'); // o manômetro (no verde)
    for (const yy of [ye + 34, ye + 82]) { R(g, xe - 13, yy, 26, 5, '#0d0d12'); R(g, xe - 12, yy + 1, 24, 3, '#3a3d47'); R(g, xe - 12, yy + 1, 24, 1, '#6a7180'); }
    R(g, xe - 8, ye + 50, 16, 18, '#f1ede2'); txt(g, 'FOGO', xe - 7, ye + 52, '#9a2020'); R(g, xe - 6, ye + 60, 12, 1, '#8a93a6'); R(g, xe - 6, ye + 63, 9, 1, '#8a93a6');
  }
  // atrás, à direita: o bagageiro com a lanterna, os fones pendurados e o assento extra dobrado
  function ladoDireitoFundo(g, k, m) {
    const { yT, yS, yF } = m;
    // a lanterna de emergência no suporte, com o led de carga
    const xl = m.X(1, 392);
    R(g, xl - 6, yT + 6, 12, 40, '#0d0d12'); caixa(g, xl - 5, yT + 7, 10, 38, '#f2c84a', '#ffe08a', '#a87d1a');
    R(g, xl - 5, yT + 7, 10, 6, '#2a2c33'); R(g, xl - 3, yT + 8, 6, 4, '#c8e8ff');
    m.luzes.push({ x: xl - 1, y: yT + 36, w: 2, h: 2, cor: C.verde, modo: 'pisca', hz: 0.5, ph: 0.2 });
    // o bagageiro (para a mala dos pilotos), com a rede elástica
    const tb = m.T(1, 420, 506);
    caixa(g, tb.x, yT + 4, tb.w, 84, '#34323d', '#46434f', '#24222b', '#0b0b0f');
    R(g, tb.x + 4, yT + 10, tb.w - 8, 72, '#1d1c23');
    R(g, tb.x + 8, yT + 34, tb.w - 16, 44, '#3d2a6a'); R(g, tb.x + 8, yT + 34, tb.w - 16, 2, '#5a42a0'); R(g, tb.x + tb.w / 2 - 6, yT + 30, 12, 5, '#16151c'); // a mala roxa
    for (let x = tb.x + 6; x < tb.x + tb.w - 4; x += 8) linha(g, x, yT + 12, x + 6, yT + 80, 'rgba(10,10,14,0.85)');
    for (let x = tb.x + 12; x < tb.x + tb.w; x += 8) linha(g, x, yT + 12, x - 6, yT + 80, 'rgba(10,10,14,0.85)');
    // o assento extra (do observador), dobrado contra a parede, com o cinto de 4 pontas
    const ts = m.T(1, 528, 676), sx = ts.x, sw = ts.w;
    caixa(g, sx + 30, yT + 2, sw - 60, 28, CA.CAD.base, CA.CAD.luz, CA.CAD.somb, '#0c0b10');          // o encosto de cabeça
    R(g, sx + 6, yT + 34, sw - 12, 86, '#0c0b10'); caixa(g, sx + 7, yT + 35, sw - 14, 84, CA.CAD.base, CA.CAD.luz, CA.CAD.somb); // o encosto
    R(g, sx + 7, yT + 35, 2, 84, ROSA);
    for (const yy of [yT + 62, yT + 90]) for (let x = sx + 12; x < sx + sw - 10; x += 2) R(g, x, yy, 1, 1, CA.CAD.costura);
    R(g, sx + 14, yT + 124, sw - 28, 54, '#0c0b10'); caixa(g, sx + 15, yT + 125, sw - 30, 52, CA.CAD.meio, CA.CAD.brilho, CA.CAD.somb); // o assento, dobrado para cima
    R(g, sx + 18, yT + 128, sw - 36, 2, CA.CAD.luz);
    for (const lx of [sx + 26, sx + sw - 30]) { R(g, lx, yT + 178, 5, yF - yT - 184, '#121318'); R(g, lx, yT + 178, 1, yF - yT - 184, CA.CAD.metal); }
    // o cinto: duas tiras dos ombros, duas da cintura e a fivela redonda no meio
    const fx = sx + (sw >> 1), fy = yT + 106;
    for (const [ax, ay] of [[sx + 34, yT + 34], [sx + sw - 34, yT + 34], [sx + 14, yT + 120], [sx + sw - 14, yT + 120]]) { linha(g, ax, ay, fx, fy, '#1a2236', 4); linha(g, ax, ay, fx, fy, '#3a4868', 2); }
    disc(g, fx, fy, 6, '#0b0b0f'); disc(g, fx, fy, 5, '#9aa3b0'); disc(g, fx - 1, fy - 1, 3, '#d4d9e1'); R(g, fx - 1, fy - 1, 3, 3, '#5d6573');
    // os fones de ouvido pendurados no gancho da coluna, depois da janela 2
    fones(g, m.X(1, 345), yT + 14);
    // a jaqueta do comandante pendurada num cabide, perto da porta (azul-marinho, com as dragonas douradas)
    jaqueta(g, m.X(1, 760), yT + 6, yF);
  }
  function jaqueta(g, x, y, yF) {
    R(g, x - 3, y - 6, 7, 5, '#16151c'); R(g, x - 2, y - 5, 5, 3, '#8a919e'); R(g, x, y - 2, 1, 4, '#c8cdd6'); // o gancho
    linha(g, x - 22, y + 10, x, y + 2, '#c8cdd6', 2); linha(g, x, y + 2, x + 22, y + 10, '#c8cdd6', 2);     // o cabide
    const azul = '#1f2a4a', azulL = '#2e3d66', azulE = '#141b30';
    poly(g, [[x - 24, y + 10], [x + 24, y + 10], [x + 28, y + 104], [x - 28, y + 104]], '#0b0b0f');
    poly(g, [[x - 23, y + 11], [x + 23, y + 11], [x + 27, y + 103], [x - 27, y + 103]], azul);
    poly(g, [[x - 23, y + 11], [x - 15, y + 11], [x - 19, y + 103], [x - 27, y + 103]], azulL);
    poly(g, [[x + 15, y + 11], [x + 23, y + 11], [x + 27, y + 103], [x + 19, y + 103]], azulE);
    poly(g, [[x - 7, y + 11], [x + 7, y + 11], [x + 2, y + 44], [x - 2, y + 44]], '#e8ecf2');                  // a camisa branca por dentro
    poly(g, [[x - 2, y + 14], [x + 2, y + 14], [x + 1, y + 40], [x - 1, y + 40]], '#1a1c22');                   // a gravata
    for (const sx of [-1, 1]) { R(g, x + sx * 17 - 5, y + 12, 10, 4, '#d8a82a'); R(g, x + sx * 17 - 5, y + 13, 10, 1, '#ffe08a'); } // as dragonas
    for (const yy of [y + 52, y + 68, y + 84]) { R(g, x - 5, yy, 2, 2, '#d8a82a'); R(g, x + 4, yy, 2, 2, '#d8a82a'); } // os botões dourados
    R(g, x + 9, y + 34, 9, 6, '#d8a82a'); R(g, x + 10, y + 35, 7, 1, '#ffe08a');                               // as asas (o brevê)
    R(g, x - 26, y + 104, 52, 1, 'rgba(0,0,0,0.4)');
  }
  // os fones de ouvido de aviação (arco, duas conchas, o microfone e o fio), pendurados num gancho em (x, y)
  function fones(g, x, y) {
    R(g, x - 2, y - 4, 5, 4, '#16151c'); R(g, x - 1, y - 3, 3, 2, '#8a919e');               // o gancho
    for (let a = -1.3; a <= 1.3; a += 0.05) { const px = Math.round(x + Math.sin(a) * 15), py = Math.round(y + 16 - Math.cos(a) * 16); R(g, px - 1, py, 3, 3, '#0d0d12'); R(g, px, py, 1, 2, '#3a3d47'); }
    R(g, x - 4, y - 1, 9, 4, '#16151c'); R(g, x - 3, y, 7, 2, '#5d6573'); // a almofada do arco
    for (const sx of [-1, 1]) {
      const cx = x + sx * 15;
      R(g, cx - 6, y + 17, 12, 20, '#0d0d12'); caixa(g, cx - 5, y + 18, 10, 18, '#2a2c33', '#4a4d59', '#15161b'); R(g, cx - 3, y + 22, 6, 10, ROSA);
      R(g, cx - 2, y + 23, 2, 4, '#ff7ab8');
    }
    linha(g, x - 18, y + 30, x - 30, y + 44, '#0d0d12', 3); linha(g, x - 18, y + 30, x - 30, y + 44, '#3a3d47'); R(g, x - 34, y + 43, 6, 5, '#0d0d12'); R(g, x - 33, y + 44, 4, 3, '#2a2c33'); // o microfone
    for (let i = 0; i < 18; i++) R(g, x + 15 + Math.round(Math.sin(i * 0.9) * 2), y + 37 + i * 3, 2, 2, '#14151a'); // o fio
  }

  /* ---------- o fundo: armário, porta e o painel da trava ---------- */
  function fundo(g, k, m) {
    const { yL, yT, yF } = m;
    // a antepara (a parede de trás) é um pouco mais clara e lisa
    const lados = [m.T(-1, 700, 900), m.T(1, 700, 900)];
    for (const t of lados) R(g, t.x, yL + 3, t.w, yF - 6 - yL - 3, '#45424f');
    // o armário dos coletes (à esquerda da porta, olhando para trás)
    const ta = m.T(-1, 663, 769), ax = ta.x, aw = ta.w, ay = yL + 10, ah = yF - 10 - ay;
    caixa(g, ax, ay, aw, ah, '#3b3946', '#55516a', '#24222b', '#0b0b0f');
    R(g, ax + 4, ay + 4, aw - 8, ah - 8, '#34323d'); R(g, ax + 4, ay + 4, aw - 8, 1, '#4d4a59');
    for (let y = ay + 14; y < ay + 44; y += 4) R(g, ax + 14, y, aw - 28, 2, '#1d1c23');           // as frestas de ar
    for (let y = ay + ah - 54; y < ay + ah - 24; y += 4) R(g, ax + 14, y, aw - 28, 2, '#1d1c23');
    caixa(g, ax + aw - 16, ay + (ah >> 1) - 14, 8, 28, '#5f5b6b', '#8a8496', '#24222b', '#0b0b0f'); // o puxador
    R(g, ax + 20, ay + 56, aw - 40, 16, '#f2c84a'); R(g, ax + 21, ay + 57, aw - 42, 14, '#ffe08a');
    txtC(g, 'COLETES', ax + (aw >> 1), ay + 62, '#3a2a08');
    // a porta (fechada): o batente e a folha. Quando ela desliza, vivos() pinta por cima
    for (const x0 of [0, PW]) portaFechada(g, k, m, x0);
    // o painel da trava (à direita de quem olha para a porta: x um pouco maior que a porta)
    const xp = PORTA + 16, yp = yT + 64;
    caixa(g, xp, yp, 26, 44, '#24262e', '#343744', '#16171d', '#0b0b0f');
    txt(g, 'TRAVA', xp + 2, yp + 3, '#9aa3b0');
    m.travaLed = { x: xp + 9, y: yp + 12, w: 8, h: 5 };
    for (let i = 0; i < 3; i++) caixa(g, xp + 4, yp + 22 + i * 7, 18, 5, '#3a3d47', '#555966', '#1c1d23');
  }
  function portaFechada(g, k, m, x0) {
    const { yL, yF } = m, y0 = yL + 8, y1 = yF;
    // o batente
    R(g, x0 - PORTA - 8, y0 - 6, (PORTA + 8) * 2, y1 - y0 + 6, '#16151c');
    R(g, x0 - PORTA - 7, y0 - 5, (PORTA + 7) * 2, y1 - y0 + 5, P.moldura); R(g, x0 - PORTA - 7, y0 - 5, (PORTA + 7) * 2, 1, P.molduraLuz);
    folha(g, x0 - PORTA, y0, PORTA * 2, y1 - y0);
  }
  // a folha da porta (blindada): placas, o olho mágico, a grade de descompressão, a maçaneta e o logo
  function folha(g, x, y, w, h) {
    R(g, x, y, w, h, '#0d0d12'); R(g, x + 1, y + 1, w - 2, h - 1, '#3b3946');
    R(g, x + 1, y + 1, w - 2, 2, '#55516a'); R(g, x + 1, y + 1, 2, h - 1, '#4d4a59'); R(g, x + w - 3, y + 1, 2, h - 1, '#2a2833');
    for (const yy of [y + Math.round(h * 0.33), y + Math.round(h * 0.66)]) { R(g, x + 4, yy, w - 8, 1, '#24222b'); R(g, x + 4, yy + 1, w - 8, 1, '#4d4a59'); }
    for (const yy of [y + 6, y + h - 8]) for (let xx = x + 6; xx < x + w - 6; xx += 16) parafuso(g, xx, yy);
    const cx = x + (w >> 1);
    disc(g, cx, y + 40, 5, '#0b0b0f'); disc(g, cx, y + 40, 4, '#5d6573'); disc(g, cx, y + 40, 2, '#0b0b0f'); R(g, cx - 1, y + 38, 1, 1, '#c8e8ff'); // o olho mágico
    if (DL.logoTrivento) DL.logoTrivento(g, cx, y + 76, 9, '#24222b');
    const gy = y + h - 64; R(g, x + 14, gy, w - 28, 34, '#0d0d12'); R(g, x + 15, gy + 1, w - 30, 32, '#24222b'); // a grade de descompressão
    for (let yy = gy + 3; yy < gy + 32; yy += 3) R(g, x + 17, yy, w - 34, 1, '#4d4a59');
    const my = y + Math.round(h * 0.5);
    R(g, x + w - 26, my - 4, 16, 9, '#0d0d12'); R(g, x + w - 25, my - 3, 14, 6, '#8a919e'); R(g, x + w - 25, my - 3, 14, 1, '#d4d9e1'); // a maçaneta
    R(g, x + w - 18, my + 7, 6, 4, '#c43030');
  }

  /* ---------- acima e abaixo da frente ---------- */
  function acimaFrente(g, k, m) {
    const x0 = m.SX0;
    // os módulos do painel do teto que ficam acima da tela (as mesmas fileiras da frente, subindo)
    g.save(); g.translate(x0, 0);
    g.beginPath(); g.rect(0, -MU, WA, MU); g.clip();
    const luzes = k.luzes, antes = luzes.length;
    for (let fy = k.topo - 30; fy > -MU - 30; fy -= 30) for (let gi = 0; gi < 6; gi++) CA.overhead(g, k, fy, gi);
    // (as luzinhas desses módulos ficam na lista da frente, em coordenadas da frente: só as de cima da tela)
    for (let i = luzes.length - 1; i >= antes; i--) if (luzes[i].y >= 0) luzes.splice(i, 1);
    g.restore();
  }
  function abaixoFrente(g, k, m) {
    const x0 = m.SX0, H = k.H, cx = k.cx;
    g.save(); g.translate(x0, 0);
    // a beirada de baixo do painel e o vão das pernas (escuro), com o chão do cockpit
    R(g, 0, H, WA, 10, C.painelEsc); R(g, 0, H + 9, WA, 1, '#0c0e13');
    R(g, 0, H + 10, WA, MD - 10, '#121419');
    for (let y = H + 62; y < H + MD; y++) for (let x = (y * 3) % 5; x < WA; x += 5) { const v = h2(x + 999, y); R(g, x, y, 1, 1, v < 0.3 ? '#0c0d11' : v > 0.85 ? '#1c1f27' : '#15171d'); }
    R(g, 0, H + 61, WA, 1, '#0b0b0f');
    // os pedais do leme (os nossos, à frente; os do copiloto, à direita), com o trilho
    for (const px of [cx - 40, cx + 22, k.cx + 236, k.cx + 296]) {
      R(g, px + 7, H + 12, 4, 14, '#0b0b0f'); R(g, px + 8, H + 12, 2, 14, '#5d6573');
      caixa(g, px, H + 24, 18, 26, '#2a2c33', '#4a4d59', '#15161b', '#0b0b0f');
      for (let y = H + 28; y < H + 47; y += 4) R(g, px + 3, y, 12, 1, '#15161b');
    }
    // o pedestal das manetes descendo até o chão, com a roda do compensador (trim) do lado
    const p = k.pedestal;
    poly(g, [[p.x - 30, H], [p.x + 112, H], [p.x + 122, H + 70], [p.x - 40, H + 70]], '#1d2028');
    poly(g, [[p.x + 104, H], [p.x + 112, H], [p.x + 122, H + 70], [p.x + 112, H + 70]], '#0f1116');
    poly(g, [[p.x - 30, H], [p.x - 24, H], [p.x - 33, H + 70], [p.x - 40, H + 70]], '#2a2e37');
    R(g, p.x - 38, H + 70, 162, 3, '#0b0b0f');
    const tx = p.x - 31, ty = H + 30;
    R(g, tx - 3, ty - 22, 6, 44, '#0b0b0f'); R(g, tx - 2, ty - 21, 4, 42, '#2c2f38');
    for (let y = ty - 20; y < ty + 20; y += 3) R(g, tx - 2, y, 4, 1, '#1a1c22');
    R(g, tx - 2, ty - 2, 4, 3, '#e8ecf2'); txt(g, 'TRIM', tx - 30, ty - 3, '#7c8496');
    // a frente do pedestal (o console central, olhando para baixo): o rádio do console com as frequências,
    // o transponder e a alavanca do trem de pouso (recolhido: voando; o pegador tem forma de roda)
    caixa(g, p.x - 16, H + 6, 84, 22, '#262a34', '#353a47', '#181b22', '#0e1015');
    txt(g, 'COM2', p.x - 13, H + 9, '#8c94a3'); caixa(g, p.x + 6, H + 8, 58, 9, '#050505', null, null, '#3d4049');
    txt(g, '122.80', p.x + 9, H + 10, C.ambar); txt(g, '119.10', p.x + 36, H + 10, '#a8762c');
    txt(g, 'XPDR', p.x - 13, H + 20, '#8c94a3'); caixa(g, p.x + 6, H + 19, 26, 7, '#050505', null, null, '#3d4049'); txt(g, '2026', p.x + 9, H + 20, C.verde);
    for (let i = 0; i < 3; i++) disc(g, p.x + 40 + i * 9, H + 22, 3, i === 1 ? '#40444f' : '#2c2f38');
    const gx = p.x + 86, gy = H + 34;
    caixa(g, gx - 10, gy - 28, 22, 60, '#262a34', '#323743', '#1b1e26', '#11131a');
    for (let i = 0; i < 3; i++) { caixa(g, gx - 8 + i * 6, gy - 25, 5, 5, '#101217', null, null, '#262a34'); R(g, gx - 7 + i * 6, gy - 24, 3, 3, '#14321e'); }
    R(g, gx - 1, gy - 16, 3, 42, '#07080b');
    txt(g, 'UP', gx + 4, gy - 16, '#7c8496'); txt(g, 'DN', gx + 4, gy + 20, '#7c8496');
    R(g, gx, gy - 22, 1, 10, '#c8cdd6');
    disc(g, gx + 1, gy - 22, 6, '#0b0b0f'); disc(g, gx, gy - 23, 5, '#e8ecf2'); disc(g, gx, gy - 23, 2, '#9aa3b0'); R(g, gx - 2, gy - 25, 1, 1, '#ffffff');
    txt(g, 'TREM', gx - 7, gy + 28, '#7c8496');
    // as nossas pernas (calça do jogador, tênis claro no pedal) e o braço da nossa cadeira
    const L = DL.meuLook ? DL.meuLook() : DL.LOOKS && DL.LOOKS.player ? DL.LOOKS.player : { pants: '#232a36', shoes: '#eceff3' };
    const calca = L.pants, calcaLuz = DL.shade(calca, 0.16), calcaEsc = DL.shade(calca, -0.35);
    for (const [px, lado] of [[cx - 40, -1], [cx + 22, 1]]) {
      // o tênis no pedal
      R(g, px - 1, H + 27, 20, 12, '#0b0b0f'); R(g, px, H + 28, 18, 9, L.shoes); R(g, px, H + 35, 18, 2, '#9aa3b0'); R(g, px + 2, H + 29, 14, 1, '#ffffff');
      // a canela (do tênis até o joelho) e a coxa (do joelho até embaixo da tela), em perspectiva
      const kx = px + 9 + lado * 4, ky = H + 58;
      poly(g, [[px + 2, H + 36], [px + 16, H + 36], [kx + 11, ky], [kx - 11, ky]], calcaEsc);
      poly(g, [[kx - 14, ky - 4], [kx + 14, ky - 4], [kx + 24 + lado * 10, H + MD], [kx - 24 + lado * 10, H + MD]], '#0b0b0f');
      poly(g, [[kx - 13, ky - 3], [kx + 13, ky - 3], [kx + 23 + lado * 10, H + MD], [kx - 23 + lado * 10, H + MD]], calca);
      poly(g, [[kx - 13, ky - 3], [kx - 7, ky - 3], [kx - 15 + lado * 10, H + MD], [kx - 23 + lado * 10, H + MD]], calcaLuz);
      poly(g, [[kx + 9, ky - 3], [kx + 13, ky - 3], [kx + 23 + lado * 10, H + MD], [kx + 16 + lado * 10, H + MD]], calcaEsc);
      R(g, kx - 10, ky - 5, 20, 3, calcaLuz); // o joelho
    }
    poly(g, [[cx - 150, H + 34], [cx - 98, H + 34], [cx - 92, H + MD], [cx - 164, H + MD]], '#0c0b10');
    poly(g, [[cx - 149, H + 35], [cx - 99, H + 35], [cx - 93, H + MD], [cx - 163, H + MD]], CA.CAD.base);
    poly(g, [[cx - 149, H + 35], [cx - 99, H + 35], [cx - 99, H + 39], [cx - 150, H + 39]], CA.CAD.luz);
    // a base da cadeira do copiloto e o trilho no chão
    const sx = CA.xCadeira(k);
    for (const lx of [sx + 26, sx + 68]) { R(g, lx, H, 6, 62, '#121318'); R(g, lx, H, 2, 62, CA.CAD.metal); }
    R(g, sx + 4, H + 58, 96, 5, '#0d0e12'); R(g, sx + 4, H + 58, 96, 1, '#3a3d47');
    g.restore();
  }
  // as emendas entre a frente e as laterais ficam embaixo de uma nervura (a parede tem uma de verdade aí)
  function emendas(g, k, m) {
    for (const [x, lado] of [[m.SX0, -1], [m.SX0 + WA, 1]]) {
      const xa = lado < 0 ? x - 5 : x - 1;
      for (const [y0, y1] of [[-MU, m.yL], [m.yS + 7, m.yF - 6]]) {
        R(g, xa, y0, 6, y1 - y0, P.emenda); R(g, xa + 1, y0, 2, y1 - y0, lado < 0 ? P.paredeLuz : P.paredeEsc);
        for (let y = y0 + 8; y < y1 - 4; y += 24) parafuso(g, xa + 2, y);
      }
    }
  }
  // o que fica por cima da luz: a foto, o adesivo do DataLab e a prancheta (papel não ganha a sombra em degraus)
  function detalhesClaros(g, k, m) {
    const { yS } = m, X = (d) => m.X(-1, d);
    // a foto presa na coluna entre as janelas (uma polaroide com a fita): o Tony e a tripulação no lago
    const fx = X(168) - 12, fy = yS - 92;
    R(g, fx - 1, fy - 1, 26, 31, 'rgba(0,0,0,0.45)');
    R(g, fx, fy, 24, 29, '#f4f1ea'); R(g, fx + 2, fy + 2, 20, 18, '#f2a04c');
    R(g, fx + 2, fy + 2, 20, 6, '#fdd46a'); R(g, fx + 2, fy + 14, 20, 6, '#3a6ea8'); R(g, fx + 2, fy + 14, 20, 1, '#9ed6f0'); // o céu e o lago
    // duas pessoas pequenas (o Tony de laranja e a comissária de rosa)
    for (const [px, cor, cab] of [[fx + 7, '#f07a2a', '#6b3e22'], [fx + 14, ROSA, '#2a1c16']]) { R(g, px, fy + 9, 3, 3, '#f2c09a'); R(g, px, fy + 8, 3, 1, cab); R(g, px - 1, fy + 12, 5, 4, cor); }
    R(g, fx + 7, fy + 10, 3, 1, '#141418');
    R(g, fx + 4, fy + 22, 12, 1, '#8a93a6'); R(g, fx + 4, fy + 25, 8, 1, '#8a93a6');
    R(g, fx + 6, fy - 3, 12, 5, 'rgba(255,248,210,0.7)'); // a fita
    // o adesivo do DataLab, no console (preto com o letreiro verde de néon, a ponta descolando)
    const ax = X(160), ay = yS + 16;
    R(g, ax - 1, ay - 1, 42, 18, '#0b0b0f'); R(g, ax, ay, 40, 16, '#0d1726');
    R(g, ax, ay, 40, 1, '#7ee0a1'); R(g, ax, ay + 15, 40, 1, '#1f4a35'); R(g, ax, ay, 1, 16, '#1f4a35'); R(g, ax + 39, ay, 1, 16, '#1f4a35');
    txt(g, '</>', ax + 3, ay + 6, '#ff7a17'); txt(g, 'DATA', ax + 15, ay + 3, '#7ee0a1'); txt(g, 'LAB', ax + 19, ay + 9, '#7ee0a1');
    R(g, ax + 36, ay + 13, 4, 3, '#2c2f3a'); R(g, ax + 36, ay + 13, 1, 1, '#c4d0e0'); // a ponta descolada
    // a prancheta, encostada no console, com o plano de voo
    const px = X(318), py = yS + 12;
    R(g, px - 1, py - 1, 46, 60, '#0b0b0f'); R(g, px, py, 44, 58, '#8a5a2c'); R(g, px, py, 44, 1, '#b07a44'); R(g, px + 43, py, 1, 58, '#5a3a1c');
    R(g, px + 4, py + 6, 36, 49, '#f1ede2'); R(g, px + 4, py + 6, 36, 1, '#ffffff');
    R(g, px + 13, py - 2, 18, 9, '#0b0b0f'); R(g, px + 14, py - 1, 16, 7, '#9aa3b0'); R(g, px + 14, py - 1, 16, 1, '#e8ecf2'); // o prendedor
    txt(g, 'PLANO', px + 7, py + 10, '#1a1c22'); txt(g, 'DE VOO', px + 7, py + 16, '#1a1c22');
    for (const [dy, s] of [[24, 'SBMA'], [31, 'SBCJ'], [38, 'FL120']]) { R(g, px + 7, py + dy, 3, 3, '#1a1c22'); R(g, px + 8, py + dy + 1, 1, 1, '#f1ede2'); txt(g, s, px + 13, py + dy - 1, '#3a3f4a'); }
    linha(g, px + 7, py + 47, px + 36, py + 47, '#3d5a80'); txt(g, 'TONY', px + 9, py + 44, ROSA);
  }

  /* ------------------------------------------------------------------ */
  /* A luz do fim de tarde (o mesmo jeito da frente: uma máscara que clareia e esquenta, ou escurece) */
  /* ------------------------------------------------------------------ */
  function luz(c, k, m) {
    const W = PW, H = m.HS, mk = DL.mk(W, H), mg = mk.getContext('2d');
    mg.translate(0, MU);
    const { yL, yS, yF } = m;
    // sombra (azul): o teto, o fundo e o lado direito são mais escuros; o chão mais ainda
    const sombra = (x, y, w, h, a) => { mg.fillStyle = 'rgb(0,0,' + Math.round(a * 255) + ')'; mg.fillRect(x, y, w, h); };
    // (acima e abaixo da frente a sombra é mais fraca: emenda com o teto e o painel pintados por cockpit-arte.js)
    const fe = m.SX0, fd = m.SX0 + WA;
    // o teto escurece em degraus, de perto da frente (onde pega a luz do para-brisa) para trás
    for (const s of [-1, 1]) for (const [d0, d1, a] of [[0, 160, 0.04], [160, 380, 0.12], [380, 620, 0.2], [620, 901, 0.27]]) { const t = m.T(s, d0, d1); sombra(t.x, -MU, t.w, MU + yL, a + (s > 0 ? 0.04 : 0)); }
    for (const [x0, x1] of [[0, fe], [fd, W]]) {
      for (let i = 0; i < 4; i++) sombra(x0, yF - 6 + i * 8, x1 - x0, 8, 0.45 + i * 0.06);
      sombra(x0, yF + 26, x1 - x0, k.H + MD - yF - 26, 0.62);
    }
    sombra(fe, k.H, WA, MD, 0.12);
    const tl = m.T(1, 0, 900); sombra(tl.x, yL, tl.w, yF - 6 - yL, 0.26);
    for (const t of [m.T(-1, 700, 900), m.T(1, 700, 900)]) sombra(t.x, yL, t.w, yF - 6 - yL, 0.34);
    const te = m.T(-1, 360, 700); sombra(te.x, yL, te.w, yF - 6 - yL, 0.18);
    // os raios de sol (vermelho): entram pelas janelas da esquerda e caem enviesados para trás e para baixo
    const raio = (x0, x1, y0, y1, desliza, a) => { mg.fillStyle = 'rgb(' + Math.round(a * 255) + ',0,0)'; poly(mg, [[x0, y0], [x1, y0], [x1 - desliza, y1], [x0 - desliza, y1]]); };
    for (const j of janelas(m)) {
      const t = m.T(-1, j.d0, j.d1);
      raio(t.x + 8, t.x + t.w - 10, yS, yF - 6, 70, 0.55);              // no console de baixo
      raio(t.x + 8, t.x + t.w - 10, yS, yS + 6, 4, 0.9);                // o parapeito, em cheio
    }
    // e atravessam a cabine: caem na parede do fundo da direita (manchas quentes)
    // (o desenho das janelas, esticado e enviesado: cada mancha tem a forma de uma janela com os cantos redondos)
    for (const [d0, w, h, a] of [[372, 62, 92, 0.5], [452, 54, 74, 0.42]]) {
      const t = m.T(1, d0, d0 + w), y0 = m.yT + 30, sk = 0.35;
      mg.fillStyle = 'rgb(' + Math.round(a * 255) + ',0,0)';
      for (let j = 0; j < h; j++) { const dy = j < 8 ? 8 - j : j > h - 9 ? j - (h - 9) : 0, mm = Math.round(8 - Math.sqrt(Math.max(0, 64 - dy * dy))); mg.fillRect(Math.round(t.x + j * sk) + mm, y0 + j, w - 2 * mm, 1); }
    }
    // no chão da esquerda
    for (const j of janelas(m)) { const t = m.T(-1, j.d0, j.d1); raio(t.x + 20, t.x + t.w - 20, yF + 2, k.H + MD, 30, 0.35); }
    // um raio de sol entrando pelo para-brisa e caindo nas nossas pernas (o sol está à frente e à esquerda)
    raio(fe + k.cx - 70, fe + k.cx - 20, k.H + 40, k.H + MD, -20, 0.4);
    const md = mg.getImageData(0, 0, W, H).data, g = c.getContext('2d'), img = g.getImageData(0, 0, W, H), d = img.data;
    const fx0 = m.SX0, fx1 = m.SX0 + WA, fy0 = MU, fy1 = MU + k.H;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (x >= fx0 && x < fx1 && y >= fy0 && y < fy1) continue; // a frente já tem a luz dela
      const o = (y * W + x) * 4;
      if (!d[o + 3]) continue;
      let l = md[o] / 255;
      const s = md[o + 2] / 255;
      if (l > 0 && l < 1) { const vz = (x > 0 ? md[o - 4] : 0) + (x < W - 1 ? md[o + 4] : 0); if (vz < md[o] * 2 && BAYER[(x & 3) + (y & 3) * 4] < 6) l *= 0.55; }
      let r = d[o], gg = d[o + 1], b = d[o + 2];
      if (l > 0) { r = r * (1 + 0.9 * l) + 46 * l; gg = gg * (1 + 0.45 * l) + 16 * l; b = b * (1 - 0.1 * l); }
      if (s > 0) { const f = 1 - 0.55 * s; r *= f; gg *= f; b *= f * 1.04; }
      d[o] = Math.min(255, r); d[o + 1] = Math.min(255, gg); d[o + 2] = Math.min(255, b);
    }
    g.putImageData(img, 0, 0);
  }

  /* ------------------------------------------------------------------ */
  /* A cada quadro                                                       */
  /* ------------------------------------------------------------------ */
  // vista: { sxv (coluna da faixa no x = 0 da tela), fy (px que a vista desceu: olhar para cima), VW, VH, a (o rumo do olhar) }
  // copia a faixa (e os reflexos) para a tela, com a volta emendando
  function copia(g, img, v) {
    const s = ((v.sxv % PW) + PW) % PW, sy = MU - v.fy, w1 = Math.min(v.VW, PW - s);
    g.drawImage(img, s, sy, w1, v.VH, 0, 0, w1, v.VH);
    if (w1 < v.VW) g.drawImage(img, 0, sy, v.VW - w1, v.VH, w1, 0, v.VW - w1, v.VH);
  }
  function desenha(g, k, v) { copia(g, k.voltaImg, v); }
  function vidros(g, k, v) { copia(g, k.voltaVidro, v); }
  // chama fn(xTela) para cada lugar onde o trecho [sx, sx + w) da faixa aparece na tela
  function naTela(v, sx, w, fn) {
    for (const off of [0, -PW, PW]) { const x = sx + off - v.sxv; if (x + w > 0 && x < v.VW) fn(x); }
  }
  // e: { t, roll (inclinação do avião), porta (0 fechada .. 1 aberta) }
  function vivos(g, k, v, e) {
    const m = k.volta, t = e.t;
    const Y = (y) => y + v.fy; // do y da frente para o y da tela
    // as luzinhas da volta
    for (const L of m.luzes) naTela(v, L.x, L.w, (x) => {
      const on = L.modo === 'fixa' || Math.sin((t * (L.hz || 1) + (L.ph || 0)) * Math.PI * 2) > -0.1;
      if (!on) return;
      R(g, x, Y(L.y), L.w, L.h, L.cor);
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = L.brilho || 0.22; g.fillStyle = L.cor;
      g.fillRect(x - 1, Y(L.y) - 1, L.w + 2, L.h + 2);
      if (L.brilho) { g.globalAlpha = L.brilho * 0.5; g.fillRect(x - 6, Y(L.y) + L.h, L.w + 12, 14); }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    });
    // o led da trava da porta: vermelho (trancada) ou verde (aberta)
    const tl = m.travaLed;
    naTela(v, tl.x, tl.w, (x) => { R(g, x, Y(tl.y), tl.w, tl.h, e.porta > 0 ? C.verde : C.vermelho); R(g, x, Y(tl.y), tl.w, 1, 'rgba(255,255,255,0.5)'); });
    // a caneca de café no porta-copo (balança com o avião) e o vapor subindo
    const xc = m.X(-1, 102), yb = m.yS;
    // (semCaneca: o jogador está bebendo; a caneca grande é desenhada pelo cockpit, na frente de tudo)
    if (!e.semCaneca) naTela(v, xc - 12, 26, (x0) => {
      const bal = Math.round(clamp(Math.sin(e.roll || 0) * 4 + Math.sin(t * 2.3) * 0.6, -3, 3)), x = x0 + 12 + bal, y = Y(yb);
      caneca(g, x, y, e.bebeu || 0);
      // o vapor: fiapos que sobem enrolando e somem (some quando a caneca está vazia)
      if (!(e.bebeu > 0.99)) for (let i = 0; i < 8; i++) {
        const u = ((t * 0.3 + i / 8) % 1), vy = y - 17 - u * 40, vx = x + Math.round(Math.sin(u * 6 + i * 1.7 + t * 1.3) * (1 + u * 4)) - Math.round(bal * u * 2);
        g.globalAlpha = Math.sin(u * Math.PI) * 0.8;
        R(g, vx - 1, Math.round(vy), u < 0.5 ? 2 : 3, 2, '#fff8ec');
        if (u > 0.25) R(g, vx + (i % 2 ? 2 : -2), Math.round(vy) + 3, 1, 1, '#fff8ec');
      }
      g.globalAlpha = 1;
    });
    // a foto clicada: um brilho passando na diagonal (brilhoFoto: 0..1)
    if (e.brilhoFoto > 0 && e.brilhoFoto < 1) {
      const f = pontos(k).foto;
      naTela(v, f.x, f.w, (x0) => {
        g.save(); g.beginPath(); g.rect(x0, Y(f.y), f.w, f.h); g.clip(); g.globalCompositeOperation = 'lighter';
        const bx = x0 - 20 + e.brilhoFoto * (f.w + 40);
        g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.moveTo(bx, Y(f.y)); g.lineTo(bx + 6, Y(f.y)); g.lineTo(bx - 8, Y(f.y + f.h)); g.lineTo(bx - 14, Y(f.y + f.h)); g.closePath(); g.fill();
        g.restore();
      });
    }
    // a porta aberta: a copa iluminada atrás, alguém nela (desenhaAtras) e a folha deslizando para dentro da parede
    if (e.porta > 0) {
      const y0 = Y(m.yL + 8), h = m.yF - m.yL - 8, desl = Math.round(clamp(e.porta, 0, 1) * (PORTA * 2 - 10));
      naTela(v, -PORTA, PORTA * 2, (xx) => {
        g.save(); g.beginPath(); g.rect(xx, y0, PORTA * 2, h); g.clip();
        copa(g, xx, y0, PORTA * 2, h);
        if (e.desenhaAtras) e.desenhaAtras(g, xx, y0, PORTA * 2, h);
        folha(g, xx + desl, y0, PORTA * 2, h);
        g.restore();
      });
    }
  }
  // onde ficam (na faixa da volta, x da faixa e y da frente) as coisas clicáveis da volta: a caneca e a foto
  function pontos(k) {
    const m = k.volta; const dj = m.T(-1, 392, 648), co = m.T(-1, 663, 769), ca = m.T(1, 24, 104);
    return {
      caneca: { x: m.X(-1, 102) - 14, y: m.yS - 30, w: 30, h: 32 }, foto: { x: m.X(-1, 168) - 13, y: m.yS - 93, w: 26, h: 31 },
      plano: { x: m.X(-1, 318), y: m.yS + 11, w: 46, h: 60 }, datalab: { x: m.X(-1, 160) - 1, y: m.yS + 15, w: 42, h: 18 },
      extintor: { x: m.X(-1, 600) - 13, y: m.yF - 116, w: 30, h: 118 }, garrafa: { x: m.X(1, 140) - 6, y: m.yS - 31, w: 13, h: 32 },
      o2: { x: m.X(-1, 223) - 27, y: m.yS + 11, w: 54, h: 32 }, micro: { x: m.X(1, 298) - 7, y: m.yS + 9, w: 14, h: 28 },
      disjuntores: { x: dj.x, y: m.yT + 2, w: dj.w, h: m.yS + 38 - m.yT }, coletes: { x: co.x, y: m.yL + 10, w: co.w, h: m.yF - 20 - m.yL },
      cartas: { x: ca.x, y: m.yS + 2, w: ca.w, h: 48 }, trava: { x: PORTA + 15, y: m.yT + 63, w: 28, h: 46 },
    };
  }
  // a caneca (branca com a faixa rosa e o logo); bebeu: 0..1 (o café abaixa)
  function caneca(g, x, y, bebeu) {
    R(g, x - 7, y - 16, 14, 16, '#0b0b0f');
    R(g, x - 6, y - 15, 12, 15, '#f4f1ea'); R(g, x - 6, y - 15, 3, 15, '#ffffff'); R(g, x + 3, y - 15, 3, 15, '#c9c3b6');
    R(g, x - 6, y - 9, 12, 3, ROSA); R(g, x - 6, y - 9, 3, 3, '#ff7ab8');
    R(g, x + 6, y - 12, 4, 8, '#0b0b0f'); R(g, x + 6, y - 11, 3, 1, '#f4f1ea'); R(g, x + 8, y - 11, 1, 6, '#f4f1ea'); R(g, x + 6, y - 6, 3, 1, '#f4f1ea'); // a asa
    R(g, x - 5, y - 15, 10, 2, bebeu > 0.99 ? '#3a2a20' : '#5a3418'); R(g, x - 4, y - 15, 3, 1, bebeu > 0.99 ? '#3a2a20' : '#8a5a2c'); // o café
    R(g, x - 6, y - 1, 12, 1, '#9a948a');
  }
  // atrás da porta: a copa (paredes claras, os carrinhos, a luz quente)
  function copa(g, x, y, w, h) {
    R(g, x, y, w, h, '#e4ded3');
    R(g, x, y, w, 10, '#fff1cf'); R(g, x, y + 10, w, 1, '#d6cfc3');
    R(g, x, y + h - 30, w, 30, '#3a4058'); R(g, x, y + h - 30, w, 1, '#2a2f42');
    for (let i = 0; i < 3; i++) { const cx = x + 8 + i * 50; caixa(g, cx, y + h - 92, 40, 62, '#c8c1b4', '#ebe6dd', '#a9a297', '#5a564e'); R(g, cx + 4, y + h - 86, 32, 2, '#a9a297'); R(g, cx + 30, y + h - 66, 6, 4, ROSA); }
    R(g, x, y + 30, w, 20, '#d6cfc3'); for (let xx = x + 4; xx < x + w; xx += 14) R(g, xx, y + 32, 10, 16, '#ece8e1');
  }

  /* ------------------------------------------------------------------ */
  /* Lá fora, preso ao avião: as asas e os motores (só aparecem olhando para os lados) */
  /* ------------------------------------------------------------------ */
  // a diferença entre dois ângulos, de −π a π
  const ang = (a, b) => { const d = a - b; return (((d + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI; };
  // P(a, dy): o ponto do avião no ângulo a (0 = o nariz, + = direita) e dy px abaixo do olho → tela
  function asas(g, k, v, t) {
    const ey = k.oy + 136 + v.fy, cxT = v.VW / 2;
    for (const s of [-1, 1]) {
      if (Math.abs(ang(s * 1.8, v.a)) > (v.VW / 2) / F + 0.7) continue;
      const P = (a, dy) => [cxT + ang(s * a, v.a) * F, ey + dy];
      const lit = s < 0; // o sol está à esquerda: a asa da esquerda pega a luz quente
      const cor = lit
        ? { luz: '#fff1e2', topo: '#efdcd2', meio: '#d9c2bc', fuga: '#b89aa0', linha: '#c69a8a', baixo: '#7a5a66', ponta: '#ffe2b0' }
        : { luz: '#c9bdcb', topo: '#a89cac', meio: '#968a9c', fuga: '#7c7088', linha: '#857894', baixo: '#4a4258', ponta: '#bcaed0' };
      // a asa vista de cima: u vai da raiz (0) à ponta (1), w do bordo de ataque (0) ao de fuga (1)
      const ba0 = P(1.95, 70), ba1 = P(1.29, 20), bf0 = P(2.32, 60), bf1 = P(1.35, 16);
      const W = (u, w) => { const a = [ba0[0] + (ba1[0] - ba0[0]) * u, ba0[1] + (ba1[1] - ba0[1]) * u], b = [bf0[0] + (bf1[0] - bf0[0]) * u, bf0[1] + (bf1[1] - bf0[1]) * u]; return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w]; };
      const faixa = (w0, w1, c) => poly(g, [W(0, w0), W(1, w0), W(1, w1), W(0, w1)], c);
      // a borda de baixo do bordo de ataque (a espessura da asa) e as faixas de cor da frente para trás
      poly(g, [W(0, 0), W(1, 0), [ba1[0], ba1[1] + 3], [ba0[0], ba0[1] + 7]], cor.baixo);
      faixa(0, 0.12, cor.luz); faixa(0.12, 0.62, cor.topo); faixa(0.62, 0.78, cor.meio); faixa(0.78, 1, cor.fuga);
      // o reflexo do pôr do sol perto da ponta
      poly(g, [W(0.62, 0.14), W(0.95, 0.14), W(0.95, 0.42), W(0.62, 0.42)], cor.ponta);
      // as emendas das placas (ao longo da asa e de frente para trás) e a linha do flape
      for (const u of [0.22, 0.48, 0.74]) { const a = W(u, 0.12), b = W(u, 0.78); linha(g, a[0], a[1], b[0], b[1], cor.linha); }
      { const a = W(0.05, 0.78), b = W(0.95, 0.78); linha(g, a[0], a[1], b[0], b[1], cor.baixo); }
      { const a = W(0.05, 0.4), b = W(0.95, 0.4); linha(g, a[0], a[1], b[0], b[1], cor.linha); }
      // os trilhos dos flapes (as "canoas" que saem do bordo de fuga)
      for (const u of [0.2, 0.45, 0.7]) { const a = W(u, 0.86), b = W(u + 0.04, 0.86), c = W(u + 0.035, 1.12), d = W(u + 0.005, 1.12); poly(g, [a, b, c, d], cor.fuga); poly(g, [W(u + 0.025, 0.9), b, c, W(u + 0.03, 1.12)], cor.baixo); }
      // o winglet (rosa, para cima, na ponta) com a luz de navegação e a do strobo
      const w0 = P(1.29, 20), w1 = P(1.35, 16), wt = P(1.335, -14), wt2 = P(1.375, -14);
      poly(g, [w0, w1, wt2, wt], ROSA); poly(g, [w0, [w0[0] + s * 2, w0[1]], [wt[0] + s * 2, wt[1]], wt], '#ff7ab8');
      R(g, Math.round(w0[0]) - 1, Math.round(w0[1]) - 1, 3, 3, s < 0 ? '#ff4646' : '#5dff8a');
      g.globalCompositeOperation = 'lighter'; g.fillStyle = s < 0 ? 'rgba(255,70,70,0.35)' : 'rgba(93,255,138,0.35)'; g.fillRect(Math.round(w0[0]) - 3, Math.round(w0[1]) - 3, 7, 7); g.globalCompositeOperation = 'source-over';
      if ((t % 1.3) < 0.07) { g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(Math.round(wt[0]) - 4, Math.round(wt[1]) - 4, 9, 9); g.globalCompositeOperation = 'source-over'; R(g, Math.round(wt[0]) - 1, Math.round(wt[1]) - 1, 3, 3, '#ffffff'); }
      // o motor pendurado embaixo da asa: o pilone, a nacele (comprida, com volume) e a entrada de ar virada para a frente
      const n0 = P(1.54, 30), n1 = P(1.78, 34), cy0 = Math.round((n0[1] + n1[1]) / 2) + 10, rN = 9;
      poly(g, [P(1.6, 32), P(1.73, 37), P(1.73, 44), P(1.6, 40)], cor.baixo);   // o pilone
      const nx0 = Math.round(Math.min(n0[0], n1[0])), nx1 = Math.round(Math.max(n0[0], n1[0])), nw = nx1 - nx0;
      const frente = s < 0 ? nx1 : nx0, tras = s < 0 ? nx0 : nx1;
      for (let j = -rN; j <= rN; j++) {
        const f = Math.sqrt(1 - (j / (rN + 1)) ** 2), y = cy0 + j;
        // (atrás, a nacele afina: o cone do escapamento)
        const enc = Math.round(nw * 0.18 * (1 - f)), xa = s < 0 ? nx0 + enc : nx0, xb = s < 0 ? nx1 : nx1 - enc;
        R(g, xa, y, xb - xa, 1, j < -5 ? cor.luz : j < -1 ? cor.topo : j < 4 ? cor.meio : j < 7 ? cor.fuga : cor.baixo);
      }
      R(g, nx0 + 4, cy0 - rN + 1, nw - 8, 1, '#ffffff');                 // o brilho no alto
      for (let j = -rN; j <= rN; j++) R(g, nx0 + Math.round(nw * 0.45), cy0 + j, 1, 1, cor.linha); // a emenda da carenagem
      R(g, nx0 + Math.round(nw * 0.6), cy0 - 2, 10, 3, ROSA); R(g, nx0 + Math.round(nw * 0.6), cy0 - 2, 10, 1, '#ff7ab8');      // a faixa rosa da Trivento
      // a entrada de ar: o lábio de metal claro em volta do buraco escuro (vemos de lado, então é uma elipse fina)
      for (let j = -rN; j <= rN; j++) {
        const f = Math.sqrt(1 - (j / (rN + 1)) ** 2), w = Math.max(1, Math.round(5 * f));
        R(g, frente - (s < 0 ? w : 0), cy0 + j, w, 1, j < 0 ? '#eef1f5' : '#9aa3b0');
        if (Math.abs(j) < rN - 1) R(g, frente - (s < 0 ? Math.max(1, w - 2) : -1), cy0 + j, Math.max(1, w - 3), 1, '#16151c');
      }
      // o escapamento (atrás), com o ar quente tremendo
      R(g, tras - (s < 0 ? 5 : 0), cy0 - 4, 5, 9, '#2a2c33'); R(g, tras - (s < 0 ? 5 : 0), cy0 - 4, 5, 1, '#55596a');
      g.globalAlpha = 0.16;
      for (let i = 0; i < 5; i++) R(g, Math.round(tras - s * (8 + i * 7) + Math.sin(t * 14 + i) * 1.5), Math.round(cy0 - 2 + Math.sin(t * 9 + i * 2)), 6, 4, '#fff1e2');
      g.globalAlpha = 1;
    }
  }

  DL.CockpitVolta = { monta, desenha, vidros, vivos, asas, naTela, medidasVolta, PORTA, fones, caneca, pontos };
})();
