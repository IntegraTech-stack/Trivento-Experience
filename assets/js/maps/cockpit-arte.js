/* Venti Experience — a ARTE do cockpit (vista do piloto, em primeira pessoa), usada por cockpit.js.
   Tudo desenhado por código, em pixels nítidos, numa tela interna de 360 px de altura (a largura
   acompanha a tela; no celular em pé a tela interna fica mais alta e o para-brisa cresce).

   O que é PARADO é pintado uma vez (DL.CockpitArte.monta): o teto com o painel de cima, as colunas
   do para-brisa (os vidros ficam vazados: lá fora aparece por eles), o glareshield com o piloto
   automático, o painel com as molduras dos instrumentos, as telas, os interruptores, o pedestal das
   manetes, a luz do fim de tarde entrando pelo vidro e a sombra do glareshield.
   O que MUDA tem função própria, chamada a cada quadro:
     instrumentos(g, k, s)   ponteiros, horizonte artificial, bússola, relógio
     luzes(g, k, t)          as luzes que piscam
     manetes(g, k, pos)      as duas manetes (0 = recolhida, 1 = toda à frente)
     manche(g, k, roll, pitch)   o manche com as mãos (quadros girados prontos) e os antebraços
     vidro(g, k, t)          os reflexos do vidro (por cima de lá fora, antes do painel)
     poeira(g, k, t)         a poeira brilhando nos raios de sol
   k = o objeto devolvido por monta(W, H). */
(function () {
  'use strict';
  const DL = window.DL, R = DL.R, A = DL.Arte;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ROSA = '#fe0178';
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  /* ------------------------------------------------------------------ */
  /* Cores                                                               */
  /* ------------------------------------------------------------------ */
  const C = {
    teto: '#3b3946', tetoEsc: '#2a2833', tetoClaro: '#4d4a59', bordaTeto: '#191820',
    coluna: '#45424f', colunaClara: '#5f5b6b', colunaEsc: '#2c2a34',
    glareTopo: '#2f2d38', glareFrente: '#17171e', glareBorda: '#0d0d12',
    painel: '#2a2f3b', painelEsc: '#1f232c', painelClaro: '#3a4150', painelBorda: '#14171e', parafuso: '#596173',
    tela: '#081019', telaBorda: '#0b0d12',
    branco: '#e8ecf2', cinza: '#9aa3b0', ambar: '#ffb547', verde: '#5dff8a', ciano: '#5ad8ff', magenta: '#ff4fd8', vermelho: '#ff4646',
    pele: '#f2c8a0', peleSomb: '#c99572', peleLuz: '#ffe2c4', peleCont: '#6b3f2a',
    manga: '#7c3aed', mangaSomb: '#5622b0', mangaLuz: '#a273ff', punho: '#e9e4f5',
    manche: '#2a2c33', mancheLuz: '#4c4f5b', mancheEsc: '#15161b', borracha: '#1d1e24',
  };

  /* ------------------------------------------------------------------ */
  /* Ferramentas de pixel                                                */
  /* ------------------------------------------------------------------ */
  // polígono preenchido em linhas (bordas nítidas, sem antisserrilhado)
  function poly(g, pts, col) {
    if (col) g.fillStyle = col;
    let y0 = 1e9, y1 = -1e9;
    for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const n = pts.length;
    for (let y = Math.floor(y0); y < Math.ceil(y1); y++) {
      const yc = y + 0.5, xs = [];
      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[(i + 1) % n];
        if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + ((yc - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) { const xa = Math.round(xs[k]), xb = Math.round(xs[k + 1]); if (xb > xa) g.fillRect(xa, y, xb - xa, 1); }
    }
  }
  // linha de pixels (Bresenham), espessura w
  function linha(g, x0, y0, x1, y1, col, w) {
    g.fillStyle = col; w = w || 1;
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, o = Math.floor((w - 1) / 2);
    let e = dx + dy;
    for (let i = 0; i < 2000; i++) {
      g.fillRect(x0 - o, y0 - o, w, w);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }
  const disc = (g, x, y, r, c) => A.disc(g, Math.round(x), Math.round(y), r, c);
  // retângulo com cantos cortados (1 px), volume: luz em cima/esquerda, sombra embaixo/direita
  function caixa(g, x, y, w, h, base, luz, somb, borda) {
    if (borda) { R(g, x - 1, y, w + 2, h, borda); R(g, x, y - 1, w, h + 2, borda); }
    R(g, x, y, w, h, base);
    if (luz) { R(g, x, y, w, 1, luz); R(g, x, y, 1, h, luz); }
    if (somb) { R(g, x, y + h - 1, w, 1, somb); R(g, x + w - 1, y, 1, h, somb); }
  }
  const txt = (g, s, x, y, c) => A.text(g, s, Math.round(x), Math.round(y), 1, c);
  const txtC = (g, s, x, y, c) => txt(g, s, x - (A.textW(s, 1) >> 1), y, c);

  /* ------------------------------------------------------------------ */
  /* O desenho (medidas)                                                 */
  /* ------------------------------------------------------------------ */
  // a tela interna: 360 px de altura. O painel inteiro (do GPS à cadeira do copiloto) precisa de 640 de
  // largura: numa janela mais quadrada que 16:9 a tela interna fica mais alta (o para-brisa cresce) em vez
  // de cortar os lados. No celular em pé, pelo menos 420 de largura (o painel não cabe todo)
  function medidas(cw, ch) {
    let H = 360, W = Math.ceil((H * cw) / ch);
    const min = cw >= ch ? 640 : 420;
    if (W < min) { W = min; H = Math.ceil((W * ch) / cw); }
    return { W, H };
  }
  // O OLHAR 360: o cockpit inteiro é uma faixa cilíndrica (cockpit-volta.js). F = a "lente" (px por radiano,
  // a mesma do céu lá fora), PW = a volta inteira em px. A frente (este arquivo) tem sempre WA de largura
  // (±1 radiano); a tela mostra uma janela dela. MU / MD: o quanto dá para olhar acima / abaixo (px).
  const F = 420, PW = Math.round(Math.PI * 2 * F), WA = 840, MU = 136, MD = 116;
  function geometria(W, H) {
    // no celular em pé sobra altura: quase toda vai para o para-brisa (mais céu), um pouco para o painel embaixo
    const extra = H - 360, cx = W >> 1, oy = Math.round(extra * 0.75), topo = Math.round(extra * 0.12);
    const lip = (x) => topo + 22 + 26 * Math.pow((x - cx) / 330, 2);                 // a borda do teto (curva)
    const gy = (x) => oy + 194 + 18 * Math.pow((x - cx) / 320, 2);            // o alto do glareshield
    // Arrumação do painel (da esquerda para a direita): o GPS e o rádio; as luzes de aviso e os interruptores;
    // os instrumentos do piloto (velocidade, horizonte, altímetro; embaixo relógio, bússola, variômetro, acima
    // do manche); a tela dos motores e o pedestal das manetes; e, à direita de cx + 210, o lado do copiloto
    // (a cadeira e o manche dele), sem instrumento nenhum: é onde o Tony senta e aparece sem cobrir nada.
    const k = {
      W, H, cx, oy, topo, lip, gy,
      painel: oy + 222,                                                       // onde começa o painel
      vel: { x: cx - 76, y: oy + 262, r: 25 }, hor: { x: cx, y: oy + 262, r: 31 }, alt: { x: cx + 76, y: oy + 262, r: 25 },
      rel: { x: cx - 62, y: oy + 309, r: 13 }, bus: { x: cx, y: oy + 318, r: 22 }, vario: { x: cx + 62, y: oy + 309, r: 13 },
      nd: { x: cx - 296, y: oy + 234, w: 128, h: 74 }, eicas: { x: cx + 114, y: oy + 234, w: 90, h: 62 },
      radio: { x: cx - 298, y: oy + 325, w: 132, h: 31 },
      anun: { x: cx - 158, y: oy + 234 }, inter: { x: cx - 158, y: oy + 270 },
      pedestal: { x: cx + 116, y: oy + 318 },
      hub: { x: cx, y: oy + 348 },                                            // o centro do manche (ele gira em volta daqui)
      bussolaMag: { x: cx + 159, y: Math.round(lip(cx + 159)) + 5 },
      radar: { x: cx - 334, y: oy + 266, r: 24 },                             // o radar, à esquerda do GPS          // a bússola magnética, no alto da coluna do meio
      luzes: [], mcp: [],
    };
    // as colunas do para-brisa: esquerda (inclinada), do meio (fina, à direita: o piloto senta à esquerda) e direita
    k.colE = [[cx - 254, 0], [cx - 228, 0], [cx - 292, gy(cx - 292) + 2], [cx - 326, gy(cx - 326) + 2]];
    k.colM = [[cx + 154, 0], [cx + 163, 0], [cx + 174, gy(cx + 174) + 2], [cx + 162, gy(cx + 162) + 2]];
    k.colD = [[cx + 318, 0], [cx + 342, 0], [cx + 404, gy(cx + 404) + 2], [cx + 372, gy(cx + 372) + 2]];
    return k;
  }

  /* ------------------------------------------------------------------ */
  /* Instrumentos redondos: moldura de metal, mostrador e marcas          */
  /* ------------------------------------------------------------------ */
  function moldura(g, cx, cy, r) {
    // sombra no painel (luz vindo de cima e da esquerda)
    disc(g, cx + 2, cy + 3, r + 1, 'rgba(6,8,12,0.55)');
    for (let dy = -r - 1; dy <= r + 1; dy++) for (let dx = -r - 1; dx <= r + 1; dx++) {
      const d = Math.hypot(dx, dy);
      if (d > r + 0.5) continue;
      let c;
      if (d > r - 0.5) c = '#08090c';
      else if (d > r - 3.5) {
        const l = (-dx * 0.55 - dy * 0.83) / Math.max(1, d);
        c = l > 0.6 ? '#d4d9e1' : l > 0.25 ? '#9ba2b0' : l > -0.2 ? '#6a7180' : l > -0.6 ? '#474c58' : '#353944';
      } else if (d > r - 4.5) c = '#040507';
      else c = d < (r - 4) * 0.62 && (dx + dy) & 1 ? '#151a23' : '#0f1219';
      R(g, cx + dx, cy + dy, 1, 1, c);
    }
    // parafusos nos 4 cantos
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x = cx + sx * (r + 3), y = cy + sy * (r + 3);
      R(g, x - 1, y - 1, 3, 3, '#11141a'); R(g, x - 1, y - 1, 2, 2, C.parafuso); R(g, x - 1, y - 1, 1, 1, '#8a93a6');
    }
  }
  // um tracinho do centro para fora, no ângulo a (0 = para cima, sentido horário)
  function traco(g, cx, cy, a, r0, r1, col) {
    const s = Math.sin(a), c = -Math.cos(a);
    g.fillStyle = col;
    for (let r = r0; r <= r1; r += 0.5) g.fillRect(Math.round(cx + s * r), Math.round(cy + c * r), 1, 1);
  }
  function pontoNo(cx, cy, a, r) { return [cx + Math.sin(a) * r, cy - Math.cos(a) * r]; }

  const VEL_MAX = 400;
  const angVel = (v) => (clamp(v, 0, VEL_MAX) / VEL_MAX) * Math.PI * 2 * 0.86;
  function mostradorVel(g, q) {
    const { x, y, r } = q, ri = r - 5;
    // faixas coloridas: verde (normal), amarela (cuidado), risco vermelho (máxima)
    for (let v = 110; v <= 340; v += 2) { const [px, py] = pontoNo(x, y, angVel(v), ri - 1); R(g, Math.round(px), Math.round(py), 1, 1, v < 270 ? '#3fd06a' : '#f2c84a'); }
    traco(g, x, y, angVel(345), ri - 4, ri, C.vermelho);
    for (let v = 0; v <= VEL_MAX; v += 20) traco(g, x, y, angVel(v), v % 100 ? ri - 3 : ri - 5, ri - 1, C.branco);
    for (let v = 100; v < VEL_MAX; v += 100) { const [px, py] = pontoNo(x, y, angVel(v), ri - 10); txtC(g, String(v / 100), px + 1, py - 2, C.branco); }
    txtC(g, 'KT', x + 1, y + 7, C.cinza);
  }
  function mostradorAlt(g, q) {
    const { x, y, r } = q, ri = r - 5;
    for (let i = 0; i < 50; i++) traco(g, x, y, (i / 50) * Math.PI * 2, i % 5 ? ri - 2 : ri - 4, ri - 1, i % 5 ? C.cinza : C.branco);
    for (let i = 0; i < 10; i++) { const [px, py] = pontoNo(x, y, (i / 10) * Math.PI * 2, ri - 9); txtC(g, String(i), px + 1, py - 2, C.branco); }
    // a janelinha do número (contador)
    caixa(g, x - 9, y + 7, 19, 7, '#05070a', null, null, '#2b2f38');
  }
  function mostradorVario(g, q) {
    const { x, y, r } = q, ri = r - 4;
    // de -2 a +2 (mil pés por minuto), zero à esquerda (como os de verdade)
    for (let i = -4; i <= 4; i++) traco(g, x, y, -Math.PI / 2 + (i / 4) * Math.PI * 0.8, i % 2 ? ri - 2 : ri - 3, ri, C.branco);
    txt(g, '0', x - ri + 4, y - 2, C.branco);
    txtC(g, 'VS', x + 3, y + 4, C.cinza);
  }
  function mostradorRel(g, q) {
    const { x, y, r } = q, ri = r - 4;
    for (let i = 0; i < 12; i++) traco(g, x, y, (i / 12) * Math.PI * 2, i % 3 ? ri - 1 : ri - 3, ri, C.branco);
  }
  function mostradorHor(g, q) {
    // a escala de inclinação fixa no alto (10, 20, 30, 45, 60 graus)
    const { x, y, r } = q, ri = r - 5;
    for (const d of [-60, -45, -30, -20, -10, 10, 20, 30, 45, 60]) traco(g, x, y, (d * Math.PI) / 180, ri - (Math.abs(d) % 30 ? 2 : 4), ri - 1, C.branco);
    const [px, py] = pontoNo(x, y, 0, ri - 1);
    poly(g, [[px - 3, py - 1], [px + 4, py - 1], [px + 0.5, py + 4]], C.branco);
  }

  /* ------------------------------------------------------------------ */
  /* As telas (mapa e motores), o piloto automático, interruptores        */
  /* ------------------------------------------------------------------ */
  function tela(g, q) {
    const { x, y, w, h } = q;
    // moldura funda (sombra em cima, luz embaixo: a tela fica "dentro" do painel)
    caixa(g, x - 4, y - 4, w + 8, h + 8, '#1a1d24', '#11131a', '#3e4554', '#0c0e12');
    R(g, x, y, w, h, C.tela);
    // botões em volta (embaixo)
    for (let i = 0; i < 5; i++) caixa(g, x + 6 + i * 22, y + h + 6, 12, 5, '#3a404d', '#596173', '#1a1d24', '#0c0e12');
  }
  // os dois mostradores de N1 (um por motor) na tela dos motores: o centro de cada um
  const n1Pos = (q, i) => [q.x + 22 + i * 44, q.y + 20];
  function telaMotores(g, q) {
    const { x, y } = q;
    // dois mostradores de arco (N1), com o número; embaixo, combustível e temperatura em barras
    for (let i = 0; i < 2; i++) {
      const [mx, my] = n1Pos(q, i), rr = 14;
      for (let a = -Math.PI * 0.75; a <= Math.PI * 0.55; a += 0.06) { const px = Math.round(mx + Math.sin(a) * rr), py = Math.round(my - Math.cos(a) * rr); R(g, px, py, 1, 1, a > Math.PI * 0.4 ? C.vermelho : C.branco); }
      caixa(g, mx - 2, my + 2, 22, 7, '#05070a', null, null, '#3a404d');
      txt(g, 'N1', mx - 13, my + 9, C.ciano);
    }
    txt(g, 'FUEL', x + 3, y + 42, C.ciano);
    R(g, x + 22, y + 43, 50, 3, '#14202a');
    txt(g, 'EGT', x + 3, y + 51, C.ciano);
    R(g, x + 22, y + 52, 50, 3, '#14202a');
  }
  // o rádio (embaixo do GPS): a frequência em uso e a de espera, em âmbar, com o botão duplo de girar
  function radio(g, k) {
    const q = k.radio, { x, y, w, h } = q;
    caixa(g, x, y, w, h, '#262a34', '#353a47', '#181b22', '#0e1015');
    txt(g, 'COM1', x + 4, y + 3, '#8c94a3'); txt(g, 'NAV1', x + 4, y + 17, '#8c94a3');
    for (const [dy, a, b] of [[2, '121.50', '118.30'], [16, '113.90', '110.70']]) {
      caixa(g, x + 22, y + dy, 66, 11, '#050505', null, null, '#3d4049');
      k.luzes.push({ tipo: 'texto', s: a, x: x + 25, y: y + dy + 3, cor: C.ambar });
      k.luzes.push({ tipo: 'texto', s: b, x: x + 59, y: y + dy + 3, cor: '#a8762c' });
      R(g, x + 55, y + dy + 2, 1, 7, '#2a2c33'); // (a linha entre as duas)
    }
    // o botão de troca (⇆) e o botão duplo (grande por baixo, pequeno em cima)
    caixa(g, x + 92, y + 9, 10, 9, '#3a3d47', '#555966', '#1c1d23', '#0b0b0f'); R(g, x + 94, y + 12, 6, 1, '#e8ecf2'); R(g, x + 94, y + 15, 6, 1, '#e8ecf2');
    disc(g, x + 117, y + 15, 9, '#0b0c10'); disc(g, x + 117, y + 15, 8, '#2c2f38'); disc(g, x + 116, y + 14, 5, '#40444f'); disc(g, x + 117, y + 15, 4, '#1a1c22');
    disc(g, x + 116, y + 14, 3, '#4f5460'); R(g, x + 115, y + 9, 1, 3, '#c8cdd6'); R(g, x + 111, y + 10, 2, 1, '#6a7180');
  }
  // o botão empurrável com tampa acesa (os do painel de cima e do glareshield): a tampa é luz
  function botaoLuz(g, k, x, y, w, h, cor, modo, legenda) {
    caixa(g, x, y, w, h, '#1c1e24', '#30333c', '#0e0f13', '#08080a');
    if (legenda) txt(g, legenda, x + ((w - A.textW(legenda, 1)) >> 1), y + h + 2, '#7c8496');
    k.luzes.push({ x: x + 2, y: y + 2, w: w - 4, h: h - 4, cor, modo: modo || 'fixa', hz: 0.5 + ((x * 7 + y) % 9) / 10, ph: (x % 7) / 7 });
  }
  // o botão de girar (com o risquinho que aponta a posição)
  function giro(g, x, y, r, a) {
    disc(g, x + 1, y + 1, r, 'rgba(0,0,0,0.5)'); disc(g, x, y, r, '#101116'); disc(g, x, y, r - 1, '#3a3d47'); disc(g, x - 1, y - 1, Math.max(1, r - 2), '#4c505c');
    const [px, py] = pontoNo(x, y, a, r - 1); linha(g, x, y, px, py, '#e8ecf2');
  }
  // a alavanca com a capa de proteção vermelha (aberta para cima)
  function alavancaGuarda(g, x, y) {
    alavanca(g, x, y, true);
    R(g, x - 3, y - 9, 7, 1, '#9a2020'); R(g, x - 3, y - 9, 1, 4, '#c43030'); R(g, x + 3, y - 9, 1, 4, '#7a1818'); R(g, x - 2, y - 9, 5, 1, '#e05050');
  }
  // o piloto automático na frente do glareshield: janelas com números âmbar e botões
  function pilotoAuto(g, k) {
    const x0 = k.cx - 128, y0 = k.painel - 19, w = 256;
    caixa(g, x0, y0, w, 15, '#23252e', '#33363f', '#121318', '#0b0b0f');
    // as janelas mostram o que o avião está fazendo agora (instrumentos() escreve os números: k.mcp)
    const jan = [['SPD', 'spd', 3, 14], ['HDG', 'hdg', 3, 70], ['ALT', 'alt', 5, 132], ['VS', 'vs', 5, 202]];
    for (const [rot, chave, n, dx] of jan) {
      const lw = A.textW('0'.repeat(n), 1);
      txt(g, rot, x0 + dx, y0 + 2, '#8c94a3');
      caixa(g, x0 + dx + 14, y0 + 2, lw + 5, 9, '#050505', null, null, '#3d4049');
      k.mcp.push({ chave, x: x0 + dx + 17, y: y0 + 4, w: lw });
      // o botão redondo de girar ao lado
      disc(g, x0 + dx + lw + 26, y0 + 7, 3, '#111216'); disc(g, x0 + dx + lw + 26, y0 + 7, 2, '#4a4d58');
      R(g, x0 + dx + lw + 25, y0 + 5, 1, 1, '#8a8f9c');
    }
    // botões quadrados com o led (AP, A/THR, LOC) — o led é luz (pisca/acende)
    for (let i = 0; i < 3; i++) {
      const bx = x0 + w + 6 + i * 14;
      caixa(g, bx, y0 + 2, 11, 10, '#3a3d47', '#555966', '#1c1d23', '#0b0b0f');
      k.luzes.push({ x: bx + 3, y: y0 + 4, w: 5, h: 2, cor: C.verde, modo: i === 0 ? 'liga' : 'fixa' });
    }
    // os botões de alerta (master caution / warning), um de cada lado do piloto
    for (const [bx, cor] of [[k.cx - 176, C.vermelho], [k.cx - 160, C.ambar]]) {
      caixa(g, bx, y0 + 1, 12, 12, '#2a1214', '#3a1a1c', '#120607', '#060303');
      k.luzes.push({ x: bx + 2, y: y0 + 3, w: 8, h: 8, cor, modo: cor === C.ambar ? 'alerta' : 'apagada' });
    }
  }
  // um interruptor de alavanca (o pino claro para cima)
  function alavanca(g, x, y, cima) {
    R(g, x - 2, y - 2, 5, 7, '#0e1015'); R(g, x - 1, y - 1, 3, 5, '#2a2e37');
    if (cima) { R(g, x, y - 5, 1, 4, '#c8cdd6'); R(g, x - 1, y - 6, 3, 2, '#eef1f5'); }
    else { R(g, x, y + 2, 1, 4, '#c8cdd6'); R(g, x - 1, y + 5, 3, 2, '#eef1f5'); }
  }

  /* ------------------------------------------------------------------ */
  /* O fixo: pintado uma vez                                             */
  /* ------------------------------------------------------------------ */
  function fazFixo(k) {
    const { W, H, cx, oy, lip, gy } = k;
    const c = DL.mk(W, H), g = c.getContext('2d');
    // 1 o interior do teto e das colunas (tudo), depois os vidros vazados
    R(g, 0, 0, W, H, C.coluna);
    g.globalCompositeOperation = 'destination-out';
    const borda = (xa, xb, f, d) => { const pts = []; for (let x = xa; x <= xb; x += 6) pts.push([x, f(x) + d]); pts.push([xb, f(xb) + d]); return pts; };
    const vao = (xa, xb, xc, xd, topo, fundo) => poly(g, borda(xa, xb, topo, 0).concat(borda(xd, xc, fundo, 0).reverse()), '#000');
    const topoV = (x) => lip(x) + 3, fundoV = (x) => gy(x) + 2;
    vao(k.colE[1][0], k.colM[0][0], k.colM[3][0], k.colE[2][0], topoV, fundoV);     // o vidro da frente
    vao(k.colM[1][0], k.colD[0][0], k.colD[3][0], k.colM[2][0], topoV, fundoV);     // o da direita (do copiloto)
    vao(-60, k.colE[0][0], k.colE[3][0], -200, (x) => lip(x) + 14, () => oy + 238);  // a janela lateral esquerda
    vao(k.colD[1][0], W + 80, W + 240, k.colD[2][0], (x) => lip(x) + 14, () => oy + 238);
    g.globalCompositeOperation = 'source-over';
    // as colunas com volume (luz à esquerda), o frisinho de borracha em volta dos vidros
    for (const col of [k.colE, k.colM, k.colD]) {
      poly(g, col, C.coluna);
      poly(g, [col[0], [col[0][0] + 3, 0], [col[3][0] + 4, col[3][1]], col[3]], C.colunaClara);
      poly(g, [[col[1][0] - 2, 0], col[1], col[2], [col[2][0] - 3, col[2][1]]], C.colunaEsc);
    }
    // 2 o teto e o painel de cima (overhead), com a borda curva
    for (let x = 0; x < W; x++) {
      const y = Math.round(lip(x));
      R(g, x, 0, 1, y, C.teto);
      R(g, x, y, 1, 1, '#7a5f62'); R(g, x, y + 1, 1, 2, C.bordaTeto); // a borda pega um pouco do sol
      R(g, x, y - 3, 1, 1, C.tetoEsc);
    }
    for (let x = cx - 300; x < cx + 300; x += 40) R(g, x, 0, 1, lip(x) - 3, C.tetoEsc);
    // interruptores e luzinhas do overhead (em grupos; com o celular em pé aparecem mais fileiras)
    // (cada módulo tem um jeito: alavancas com capas, botões de tampa acesa, botões de girar ou um mostradorzinho)
    for (let fy = k.topo; fy > -30; fy -= 30) for (let gi = 0; gi < 6; gi++) overhead(g, k, fy, gi);
    fazFixoResto(g, k);
    return c;
  }
  // um módulo do painel do teto (fileira fy, coluna gi): também usado acima da tela, no olhar 360 (cockpit-volta.js)
  function overhead(g, k, fy, gi) {
    const { cx, lip } = k;
    {
      const gx = cx - 270 + gi * 92, y0 = fy + 2, hh = fy === k.topo ? Math.max(8, Math.round(lip(gx + 39) - 7 - fy)) : 26;
      caixa(g, gx, y0, 78, hh, '#33313d', '#46434f', '#24222b', '#1b1a21');
      R(g, gx + 2, y0 + hh - 2, 74, 1, '#2a2832'); // (a borda de baixo, na sombra)
      const tipo = (gi + (fy < k.topo ? 2 : 0)) % 4;
      if (tipo === 0) {
        for (let i = 0; i < 6; i++) (i === 2 ? alavancaGuarda : (gg, x, y) => alavanca(gg, x, y, (gi * 7 + i * 3 + fy) % 5 > 1))(g, gx + 8 + i * 12, y0 + 9);
        for (let i = 0; i < 3; i++) k.luzes.push({ x: gx + 10 + i * 24, y: y0 + 16, w: 3, h: 2, cor: [C.verde, C.ambar, C.ciano][(gi + i) % 3], modo: (gi + i) % 4 ? 'fixa' : 'pisca', hz: 0.6 + gi * 0.13, ph: i * 0.3 });
      } else if (tipo === 1) {
        for (let i = 0; i < 4; i++) botaoLuz(g, k, gx + 6 + i * 18, y0 + 3, 13, 8, [C.branco, C.verde, C.ambar, C.ciano][(i + gi) % 4], i === (gi % 4) ? 'apagada' : (i + gi) % 3 ? 'fixa' : 'pisca');
      } else if (tipo === 2) {
        for (let i = 0; i < 4; i++) giro(g, gx + 11 + i * 19, y0 + 8, 5, -1 + i * 0.7 + gi * 0.3);
      } else {
        // um mostradorzinho (pressão da cabine) e duas alavancas
        disc(g, gx + 16, y0 + 9, 8, '#08090c'); disc(g, gx + 16, y0 + 9, 7, '#c9ced6'); disc(g, gx + 16, y0 + 9, 6, '#0f1219');
        for (let i = 0; i < 8; i++) traco(g, gx + 16, y0 + 9, -2.2 + i * 0.63, 4, 5, C.branco);
        k.luzes.push({ tipo: 'ponteiro', x: gx + 16, y: y0 + 9, r: 4 });
        for (let i = 0; i < 3; i++) alavanca(g, gx + 38 + i * 12, y0 + 9, i !== 1);
        k.luzes.push({ x: gx + 70, y: y0 + 5, w: 3, h: 2, cor: C.verde, modo: 'fixa' });
      }
    }
  }
  function fazFixoResto(g, k) {
    const { W, H, cx, lip, gy } = k;
    // 3 o glareshield: o alto (pega o sol) e a frente escura, com o frisinho rosa embaixo
    for (let x = 0; x < W; x++) {
      const y = Math.round(gy(x));
      R(g, x, y, 1, 6, C.glareTopo); R(g, x, y, 1, 1, '#4a4652');
      R(g, x, y + 6, 1, Math.max(1, k.painel - y - 6), C.glareFrente);
      R(g, x, y + 6, 1, 1, C.glareBorda);
    }
    R(g, 0, k.painel - 2, W, 1, '#24242c'); R(g, 0, k.painel - 1, W, 1, ROSA);
    // o limpador de para-brisa, deitado no vidro
    linha(g, cx - 210, gy(cx - 210) - 2, cx - 96, gy(cx - 96) - 7, '#14141a', 2);
    linha(g, cx - 210, gy(cx - 210) - 3, cx - 96, gy(cx - 96) - 8, '#55525e');
    disc(g, cx - 210, gy(cx - 210) - 1, 3, '#14141a');
    // 4 o painel principal
    R(g, 0, k.painel, W, H - k.painel, C.painel);
    // os módulos (placas parafusadas) com emendas
    for (const [xa, xb] of [[cx - 300, cx - 170], [cx - 170, cx + 108], [cx + 108, cx + 212]]) {
      R(g, xa, k.painel + 2, 1, H, C.painelBorda); R(g, xa + 1, k.painel + 2, 1, H, C.painelClaro);
      for (const yy of [k.painel + 6, H - 6]) for (const xx of [xa + 6, xb - 7]) { R(g, xx, yy, 2, 2, '#11141a'); R(g, xx, yy, 1, 1, C.parafuso); }
    }
    for (let x = 0; x < W; x++) if (x < cx - 300 || x > cx + 212) R(g, x, k.painel, 1, H - k.painel, C.painelEsc);
    R(g, 0, k.painel, W, 1, '#0c0e13');
    // os instrumentos
    for (const q of [k.vel, k.hor, k.alt, k.bus, k.rel, k.vario]) moldura(g, q.x, q.y, q.r);
    mostradorVel(g, k.vel); mostradorAlt(g, k.alt); mostradorHor(g, k.hor); mostradorVario(g, k.vario); mostradorRel(g, k.rel);
    // plaquinhas embaixo dos instrumentos
    for (const [q, nome] of [[k.vel, 'VEL'], [k.alt, 'ALT']]) txtC(g, nome, q.x + 1, q.y + q.r + 5, '#7c8496');
    // as telas
    tela(g, k.nd); tela(g, k.eicas); telaMotores(g, k.eicas);
    R(g, k.nd.x, k.nd.y, k.nd.w, k.nd.h, '#06101a'); // (o GPS é desenhado a cada quadro: gps())
    radio(g, k);
    // o radar: a moldura redonda, a tela verde-escura com os anéis de distância e a cruz; a plaquinha embaixo
    const rd = k.radar;
    moldura(g, rd.x, rd.y, rd.r);
    disc(g, rd.x, rd.y, rd.r - 5, '#04120a');
    for (const f of [0.33, 0.66, 1]) { const r = (rd.r - 6) * f; for (let a = 0; a < 6.28; a += 1.6 / r) R(g, Math.round(rd.x + Math.sin(a) * r), Math.round(rd.y - Math.cos(a) * r), 1, 1, '#14502c'); }
    R(g, rd.x - rd.r + 6, rd.y, 2 * rd.r - 11, 1, '#0d3a20'); R(g, rd.x, rd.y - rd.r + 6, 1, 2 * rd.r - 11, '#0d3a20');
    txtC(g, 'RADAR', rd.x + 1, rd.y + rd.r + 5, '#7c8496');
    // as luzes de aviso em grade (annunciators), entre o GPS e a velocidade
    const an = k.anun;
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
      caixa(g, an.x + i * 14, an.y + j * 10, 12, 8, '#101217', null, null, '#262a33');
      k.luzes.push({ x: an.x + i * 14 + 1, y: an.y + j * 10 + 1, w: 10, h: 6, cor: [C.verde, C.ambar, C.ciano][(i + j) % 3], modo: (i + j * 2) % 4 === 0 ? 'pisca' : (i + j) % 3 === 1 ? 'fixa' : 'apagada', hz: 0.8 + i * 0.2, ph: j * 0.5 });
    }
    // embaixo delas: os interruptores (luzes, anti-gelo, bomba, rádio), dois em cima e dois embaixo
    const it = k.inter;
    caixa(g, it.x - 4, it.y - 3, 54, 52, '#262a34', '#323743', '#1b1e26', '#11131a');
    // (eles mudam: clicando, a alavanca vira e a luzinha acende/apaga; o estado fica em k.inter.liga, desenhado em interruptores())
    it.nomes = ['LUZ', 'GELO', 'BOMBA', 'RADIO']; it.liga = it.liga || [true, false, true, true];
    it.nomes.forEach((nome, i) => {
      const x = it.x + (i % 2) * 26, y = it.y + (i >> 1) * 25;
      txt(g, nome, x, y, '#8c94a3');
      k.luzes.push({ x: x + 11, y: y + 11, w: 2, h: 2, cor: C.verde, modo: nome === 'RADIO' ? 'pisca' : 'fixa', hz: 1.3, ph: 0, inter: i });
    });
    // o botão vermelho de emergência, embaixo dos interruptores: a base com a faixa de atenção e a tampa transparente
    const vb = (k.vermelho = { x: it.x + 22, y: it.y + 66, r: 7 });
    caixa(g, vb.x - 15, vb.y - 12, 30, 24, '#1b1e26', '#2a2e37', '#14161c', '#0b0c10');
    for (let i = 0; i < 28; i += 4) { R(g, vb.x - 14 + i, vb.y - 11, 2, 2, C.ambar); R(g, vb.x - 14 + i, vb.y + 9, 2, 2, C.ambar); }
    txt(g, 'EMERG', vb.x - 13, vb.y + 13, '#c8323c');
    // o lado do copiloto (à direita da tela dos motores): painel liso, só uma plaquinha e as saídas de ar
    const xc = cx + 212;
    R(g, xc, k.painel + 2, 1, H, C.painelBorda); R(g, xc + 1, k.painel + 2, 1, H, C.painelClaro);
    for (let i = 0; i < 3; i++) { const x = xc + 14 + i * 22, y = k.painel + 14; disc(g, x, y, 6, '#101116'); disc(g, x, y, 5, '#2c2f38'); for (let j = -3; j <= 3; j += 2) R(g, x - 4, y + j, 9, 1, '#15171c'); }
    txt(g, 'F/O', xc + 8, k.painel + 26, '#4a5263');
    // o pedestal das manetes (embaixo, entre os dois pilotos): o tampo em perspectiva com as fendas
    const p = k.pedestal;
    poly(g, [[p.x - 12, p.y], [p.x + 92, p.y], [p.x + 112, H], [p.x - 30, H]], '#1d2028');
    poly(g, [[p.x - 12, p.y], [p.x + 92, p.y], [p.x + 93, p.y + 2], [p.x - 13, p.y + 2]], '#3d4352');
    poly(g, [[p.x + 92, p.y + 2], [p.x + 93, p.y + 2], [p.x + 113, H], [p.x + 110, H]], '#0f1116');   // (a quina da direita, na sombra)
    for (const fx of [p.x + 24, p.x + 52]) poly(g, [[fx, p.y + 6], [fx + 4, p.y + 6], [fx + 6, H], [fx - 2, H]], '#07080b');
    // o freio aerodinâmico (à esquerda) e os flapes (à direita), cada um na sua fenda com as marcas
    for (const fx of [p.x + 2, p.x + 80]) poly(g, [[fx, p.y + 10], [fx + 3, p.y + 10], [fx + 4, H], [fx - 1, H]], '#07080b');
    txt(g, 'SPD', p.x - 10, p.y + 4, '#7c8496'); txt(g, 'FLAP', p.x + 72, p.y + 4, '#7c8496');
    for (let i = 0; i < 5; i++) R(g, p.x + 86, p.y + 14 + i * 8, 4, 1, i ? '#596173' : '#c8cdd6');
    txt(g, 'IDLE', p.x + 58, H - 9, '#7c8496'); txt(g, 'TO', p.x + 62, p.y + 12, '#7c8496');
    for (let i = 0; i < 4; i++) R(g, p.x + 62, p.y + 20 + i * 8, 5, 1, '#596173');
    // a bússola magnética, pendurada no alto da coluna do meio (o número do rumo passa na janelinha: bussolaMag())
    const bm = k.bussolaMag;
    R(g, bm.x - 1, bm.y - 5, 3, 5, '#14141a');
    caixa(g, bm.x - 12, bm.y, 25, 15, '#2a2c33', '#4a4d59', '#15161b', '#08080a');
    R(g, bm.x - 9, bm.y + 3, 19, 9, '#0c0d10');
    // 5 o piloto automático (na frente do glareshield)
    pilotoAuto(g, k);
    // 6 a luz do fim de tarde: o sol baixo, à esquerda e na frente. O glareshield faz sombra logo embaixo;
    //    os raios entram pelo vidro e caem enviesados no painel, cortados pelas colunas.
    //    A luz é feita numa máscara e depois CLAREIA e esquenta as cores (não pinta por cima)
    const m = DL.mk(W, H), mg = m.getContext('2d');
    const S0 = k.painel, sombra = 26, inc = 0.62;
    const raio = (x0, x1, a) => {
      const y0 = S0 + sombra;
      mg.fillStyle = 'rgb(' + Math.round(a * 255) + ',0,0)';
      poly(mg, [[x0, y0], [x1, y0], [x1 + (H - y0) * inc, H], [x0 + (H - y0) * inc, H]]);
    };
    raio(cx - 266, cx - 206, 0.75); raio(cx - 196, cx - 186, 0.5); raio(cx - 72, cx - 8, 0.62); raio(cx + 206, cx + 248, 0.45);
    // o alto do glareshield todo no sol, menos onde as colunas fazem sombra
    for (let x = 0; x < W; x++) {
      const y = Math.round(gy(x)), somb = [k.colE, k.colM, k.colD].some((col) => x > col[3][0] + 22 && x < col[2][0] + 40);
      mg.fillStyle = somb ? 'rgb(0,0,90)' : 'rgb(255,0,0)';
      mg.fillRect(x, y, 1, 5);
    }
    // a sombra do glareshield no alto do painel (em degraus), e um pouco de sol nas colunas da esquerda
    for (let i = 0; i < 4; i++) { mg.fillStyle = 'rgb(0,0,' + (150 - i * 36) + ')'; mg.fillRect(0, S0 + i * (sombra / 4), W, Math.ceil(sombra / 4)); }
    const md = mg.getImageData(0, 0, W, H).data, img = g.getImageData(0, 0, W, H), d = img.data;
    for (let i = 0; i < W * H; i++) {
      const o = i * 4;
      if (!d[o + 3]) continue;
      const x = i % W, y = (i / W) | 0;
      // o lado esquerdo do cockpit recebe um pouco mais da luz quente (o sol está à esquerda)
      let luz = md[o] / 255 + Math.max(0, 0.18 - (x - (cx - 330)) / 2200) * (y < S0 ? 1 : 0.6);
      const somb = md[o + 2] / 255;
      // a borda dos raios fica pontilhada (2 px), como luz em pixel art
      if (luz > 0 && luz < 1 && md[o] > 0) {
        const vz = (x > 0 ? md[o - 4] : 0) + (x < W - 1 ? md[o + 4] : 0);
        if (vz < md[o] * 2 && BAYER[(x & 3) + (y & 3) * 4] < 6) luz *= 0.55;
      }
      let r = d[o], gg = d[o + 1], b = d[o + 2];
      if (luz > 0) { r = r * (1 + 0.9 * luz) + 46 * luz; gg = gg * (1 + 0.45 * luz) + 16 * luz; b = b * (1 - 0.1 * luz); }
      if (somb > 0) { const f = 1 - 0.55 * somb; r *= f; gg *= f; b *= f * 1.04; }
      d[o] = Math.min(255, r); d[o + 1] = Math.min(255, gg); d[o + 2] = Math.min(255, b);
    }
    g.putImageData(img, 0, 0);
    g.globalCompositeOperation = 'source-over';
  }

  /* ------------------------------------------------------------------ */
  /* O manche e as mãos (pintados uma vez e girados em quadros prontos)   */
  /* ------------------------------------------------------------------ */
  const MW = 200, MH = 92, PX = 100, PY = 52;   // tamanho do desenho e o centro (onde ele gira)
  const GE = { x: 30, y: 44 }, GD = { x: 170, y: 44 };  // os punhos (onde as mãos seguram)
  // as mãos vistas pelo piloto (primeira pessoa), no padrão dos bonecos do jogo: blocos grandes (MB px da tela
  // por "pixel" da mão, o mesmo tamanho do Tony no painel), só 3 tons de pele e o contorno escuro de 1 bloco.
  // Vemos as COSTAS da mão do lado de fora do punho do manche; os dedos dão a volta POR TRÁS do punho (só as
  // pontas aparecem do lado de dentro) e o polegar cruza a frente do punho apontando para dentro.
  // q = o meio do punho; lado = -1 mão esquerda, +1 direita. Partes: maoAtras (antes do punho), maoFrente (depois).
  const MB = 3, MGW = 12, MGH = 9;                // o desenho pequeno: 12 × 9 blocos
  const MAOS = {};
  function maoPequena(lado, parte) {
    const k = lado + parte;
    if (MAOS[k]) return MAOS[k];
    const c = DL.mk(MGW, MGH), g = c.getContext('2d');
    // (desenhada para a mão direita; a esquerda é espelhada, com a luz sempre vindo da esquerda)
    const X = (x, w) => (lado > 0 ? x : MGW - x - w);
    const B = (x, y, w, h, cor) => R(g, X(x, w), y, w, h, cor);
    if (parte === 'atras' || parte === 'solta') {
      B(1, 3, 2, 5, C.peleSomb);                                  // as pontas dos dedos (do lado de dentro)
      B(1, 4, 1, 1, C.pele); B(1, 6, 1, 1, C.pele);
      if (parte === 'solta') { B(3, 3, 3, 5, C.peleSomb); B(3, 5, 3, 1, '#b07a58'); } // sem o punho: os dedos dobrados
    }
    if (parte === 'frente' || parte === 'solta') {
      B(6, 1, 5, 7, C.pele);                                      // as costas da mão
      B(lado > 0 ? 6 : 10, 1, 1, 7, C.peleLuz); B(lado > 0 ? 10 : 6, 1, 1, 7, C.peleSomb); B(6, 7, 5, 1, C.peleSomb);
      B(2, 1, 5, 2, C.pele); B(2, 1, 5, 1, C.peleLuz);            // o polegar, apontando para dentro
      B(2, 1, 1, 2, '#f7dcc6');                                   // a unha
    }
    // o contorno: 1 bloco escuro em volta (como o motor faz nos bonecos)
    const o = DL.mk(MGW, MGH), og = o.getContext('2d');
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) og.drawImage(c, dx, dy);
    og.globalCompositeOperation = 'source-in'; og.fillStyle = C.peleCont; og.fillRect(0, 0, MGW, MGH);
    og.globalCompositeOperation = 'source-over'; og.drawImage(c, 0, 0);
    return (MAOS[k] = o);
  }
  function poeMao(g, q, lado, parte) {
    // o bloco (0, 0) do desenho pequeno fica em (q.x − 16, q.y − 16) na mão direita (espelhado na esquerda)
    const x = lado > 0 ? q.x - 16 : q.x + 16 - MGW * MB, y = q.y - 16;
    const liso = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
    g.drawImage(maoPequena(lado, parte), x, y, MGW * MB, MGH * MB);
    g.imageSmoothingEnabled = liso;
  }
  const maoAtras = (g, q, lado) => poeMao(g, q, lado, 'atras');
  const maoFrente = (g, q, lado) => poeMao(g, q, lado, 'frente');
  // a mão solta (sem o manche): a mesma mão fechada
  const mao = (g, q, lado) => poeMao(g, q, lado, 'solta');
  function fazManche(comMaos) {
    const c = DL.mk(MW, MH), g = c.getContext('2d');
    // a barra em "chifre": curva para baixo nas pontas
    const barra = (dy, cor, esp) => { for (let x = 26; x <= 174; x++) { const y = Math.round(PY - 4 + Math.pow((x - PX) / 74, 2) * 5 + dy); R(g, x, y, 1, esp, cor); } };
    barra(-1, '#0b0b0f', 11); barra(0, C.manche, 9); barra(0, C.mancheLuz, 2); barra(7, C.mancheEsc, 2);
    // o miolo com o logo da Trivento e a placa da lista de verificação
    caixa(g, PX - 20, PY - 12, 41, 26, '#30323b', '#4a4d59', '#17181d', '#0b0b0f');
    R(g, PX - 16, PY - 8, 33, 18, '#24262d');
    if (DL.logoTrivento) DL.logoTrivento(g, PX, PY + 1, 7, '#0b0b0f');
    R(g, PX - 18, PY + 15, 37, 2, '#0b0b0f');
    // os punhos de borracha (com a luz à esquerda) e os botões no alto
    if (comMaos) { maoAtras(g, GE, -1); maoAtras(g, GD, 1); } // os dedos ficam atrás do punho
    for (const q of [GE, GD]) {
      poly(g, [[q.x - 7, q.y - 26], [q.x + 7, q.y - 26], [q.x + 8, q.y + 18], [q.x - 8, q.y + 18]], '#0b0b0f');
      poly(g, [[q.x - 6, q.y - 25], [q.x + 6, q.y - 25], [q.x + 7, q.y + 17], [q.x - 7, q.y + 17]], C.borracha);
      R(g, q.x - 5, q.y - 24, 2, 40, '#363844');
      for (let y = q.y - 20; y < q.y + 14; y += 4) R(g, q.x - 6, y, 13, 1, '#15161b');
    }
    R(g, GE.x - 3, GE.y - 29, 6, 4, '#0b0b0f'); R(g, GE.x - 2, GE.y - 28, 4, 2, '#e03a3a'); R(g, GE.x - 2, GE.y - 28, 2, 1, '#ff8a80'); // o botão do rádio
    R(g, GD.x - 3, GD.y - 29, 7, 4, '#0b0b0f'); R(g, GD.x - 2, GD.y - 28, 5, 2, '#9aa3b0');                                      // o trim
    if (comMaos) { maoFrente(g, GE, -1); maoFrente(g, GD, 1); }
    return c;
  }
  // gira o desenho (vizinho mais perto: os pixels continuam nítidos)
  function gira(src, a) {
    const w = src.width, h = src.height, sd = src.getContext('2d').getImageData(0, 0, w, h).data;
    const c = DL.mk(w, h), g = c.getContext('2d'), out = g.createImageData(w, h), d = out.data;
    const ca = Math.cos(-a), sa = Math.sin(-a);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = x + 0.5 - PX, dy = y + 0.5 - PY;
      const sx = Math.floor(PX + dx * ca - dy * sa), sy = Math.floor(PY + dx * sa + dy * ca);
      if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
      const i = (sy * w + sx) * 4, o = (y * w + x) * 4;
      d[o] = sd[i]; d[o + 1] = sd[i + 1]; d[o + 2] = sd[i + 2]; d[o + 3] = sd[i + 3];
    }
    g.putImageData(out, 0, 0);
    return c;
  }
  const PASSO_GIRO = 2, GIRO_MAX = 40;  // quadros prontos de −40° a +40°, de 2 em 2

  /* ------------------------------------------------------------------ */
  /* Montar tudo                                                         */
  /* ------------------------------------------------------------------ */
  let MANCHES = null;
  // k = a frente do cockpit (WA de largura, a altura da tela interna) + o tamanho da tela interna (VW × VH)
  function monta(cw, ch) {
    const { W: VW, H } = medidas(cw, ch);
    const k = geometria(WA, H);
    Object.assign(k, { VW, VH: H, F, PW, MU, MD });
    k.fixo = fazFixo(k);
    k.cadeirasImg = fazCadeiras(k);
    if (!MANCHES) {
      // com as mãos segurando e sem as mãos (quando o Tony assume, as mãos soltam e o manche anda sozinho)
      const com = fazManche(true), sem = fazManche(false);
      MANCHES = { com: {}, sem: {} };
      for (let a = -GIRO_MAX; a <= GIRO_MAX; a += PASSO_GIRO) { MANCHES.com[a] = gira(com, (a * Math.PI) / 180); MANCHES.sem[a] = gira(sem, (a * Math.PI) / 180); }
      for (const [q, lado, nome] of [[GE, -1, 'maoE'], [GD, 1, 'maoD']]) { const c = DL.mk(36, 34), mg = c.getContext('2d'); mao(mg, { x: 18, y: 22 }, lado); MANCHES[nome] = c; }
    }
    k.manches = MANCHES;
    // o horizonte artificial é desenhado pixel a pixel numa telinha própria
    const rh = k.hor.r - 5;
    k.horTela = DL.mk(2 * rh + 1, 2 * rh + 1);
    k.horImg = k.horTela.getContext('2d').createImageData(2 * rh + 1, 2 * rh + 1);
    // os reflexos do vidro (riscos diagonais claros) e o brilho do sol no vidro
    const W = k.W;
    const v = DL.mk(W, H), vg = v.getContext('2d');
    vg.fillStyle = 'rgba(255,236,210,0.06)';
    for (const [x, w] of [[k.cx - 150, 26], [k.cx - 110, 6], [k.cx + 60, 18], [k.cx + 230, 10]]) poly(vg, [[x, 0], [x + w, 0], [x + w - 90, H], [x - 90, H]]);
    vg.fillStyle = 'rgba(255,236,210,0.04)'; poly(vg, [[k.cx - 330, 0], [k.cx - 230, 0], [k.cx - 330, H], [k.cx - 430, H]]);
    k.vidroImg = v;
    // o resto da volta (laterais, fundo, teto, chão): cockpit-volta.js
    if (DL.CockpitVolta) DL.CockpitVolta.monta(k);
    return k;
  }

  /* ------------------------------------------------------------------ */
  /* O que muda a cada quadro                                            */
  /* ------------------------------------------------------------------ */
  // ponteiro: linha grossa do centro até a ponta (rosa na ponta), rabinho e o pino
  function ponteiro(g, cx, cy, a, r, cor, rabo, larg) {
    const [x1, y1] = pontoNo(cx, cy, a, r), [x0, y0] = pontoNo(cx, cy, a + Math.PI, rabo || 4);
    linha(g, x0 + 1, y0 + 1, x1 + 1, y1 + 1, 'rgba(0,0,0,0.6)', larg || 2); // a sombra do ponteiro no mostrador
    linha(g, x0, y0, x1, y1, cor, larg || 2);
    const [xp, yp] = pontoNo(cx, cy, a, r - 2);
    linha(g, xp, yp, x1, y1, ROSA, larg || 2);
    R(g, cx - 1, cy - 1, 3, 3, '#3a3f4a'); R(g, cx - 1, cy - 1, 1, 1, '#b8bfcb');
  }
  // o brilho do vidro do instrumento (um arco claro no alto, à esquerda)
  function brilho(g, q) {
    const ri = q.r - 5;
    g.fillStyle = 'rgba(255,240,220,0.16)';
    for (let a = -1.5; a < -0.2; a += 0.05) { const [x, y] = pontoNo(q.x, q.y, a, ri - 2); g.fillRect(Math.round(x), Math.round(y), 2, 1); }
    g.fillStyle = 'rgba(255,240,220,0.09)';
    for (let a = -1.3; a < -0.5; a += 0.07) { const [x, y] = pontoNo(q.x, q.y, a, ri - 5); g.fillRect(Math.round(x), Math.round(y), 1, 1); }
  }
  // s: { vel (nós), alt (pés), vs (pés/min), rumo (graus), roll e pitch (radianos; pitch + = nariz para cima), t }
  function instrumentos(g, k, s) {
    // velocidade
    ponteiro(g, k.vel.x, k.vel.y, angVel(s.vel), k.vel.r - 7, C.branco);
    brilho(g, k.vel);
    // altímetro: o ponteiro longo dá a volta a cada 1000 pés, o curto a cada 10000; e o contador
    const al = Math.max(0, s.alt);
    ponteiro(g, k.alt.x, k.alt.y, ((al % 1000) / 1000) * Math.PI * 2, k.alt.r - 7, C.branco);
    ponteiro(g, k.alt.x, k.alt.y, ((al % 10000) / 10000) * Math.PI * 2, k.alt.r - 13, '#c8cdd6', 2, 3);
    const num = String(Math.round(al / 10) * 10);
    R(g, k.alt.x - 8, k.alt.y + 8, 17, 5, '#05070a');
    txt(g, num, k.alt.x + 9 - A.textW(num, 1), k.alt.y + 8, C.branco);
    brilho(g, k.alt);
    // variômetro (zero à esquerda; sobe = gira para cima)
    ponteiro(g, k.vario.x, k.vario.y, -Math.PI / 2 + clamp(s.vs / 2000, -1, 1) * Math.PI * 0.8, k.vario.r - 6, C.branco, 3, 1);
    brilho(g, k.vario);
    // relógio: os segundos andando
    const seg = (s.relogio || 0) % 60, min = ((s.relogio || 0) / 60 + 17) % 60;
    ponteiro(g, k.rel.x, k.rel.y, (min / 60) * Math.PI * 2, k.rel.r - 8, C.branco, 2, 1);
    linha(g, k.rel.x, k.rel.y, ...pontoNo(k.rel.x, k.rel.y, (seg / 60) * Math.PI * 2, k.rel.r - 5), C.ambar);
    brilho(g, k.rel);
    // horizonte artificial: o céu azul e a terra marrom giram (roll) e sobem/descem (pitch)
    horizonte(k, s.roll, s.pitch);
    const rh = k.hor.r - 5;
    g.drawImage(k.horTela, k.hor.x - rh, k.hor.y - rh);
    // o ponteiro de inclinação (gira com o céu), o avião fixo (âmbar) e o brilho
    const [tx, ty] = pontoNo(k.hor.x, k.hor.y, -s.roll, rh - 4);
    poly(g, [[tx - 2.5, ty + 3], [tx + 3.5, ty + 3], [tx + 0.5, ty - 1]], C.branco);
    const hx = k.hor.x, hy = k.hor.y;
    R(g, hx - 15, hy, 10, 2, '#0b0b0f'); R(g, hx + 6, hy, 10, 2, '#0b0b0f');
    R(g, hx - 15, hy - 1, 10, 2, C.ambar); R(g, hx + 6, hy - 1, 10, 2, C.ambar);
    R(g, hx - 6, hy - 1, 2, 4, C.ambar); R(g, hx + 5, hy - 1, 2, 4, C.ambar);
    R(g, hx - 1, hy - 1, 3, 3, C.ambar); R(g, hx, hy - 1, 1, 1, '#fff1c8');
    brilho(g, k.hor);
    // bússola (cartão que gira: N, L, S, O) com a marca fixa no alto e o avião no meio
    const b = k.bus, rb = b.r - 5, rumo = (s.rumo * Math.PI) / 180;
    for (let d = 0; d < 360; d += 10) {
      const a = (d * Math.PI) / 180 - rumo;
      traco(g, b.x, b.y, a, d % 30 ? rb - 2 : rb - 4, rb - 1, C.branco);
      if (d % 90 === 0) { const [lx, ly] = pontoNo(b.x, b.y, a, rb - 9); txtC(g, 'NLSO'[d / 90], lx + 1, ly - 2, d ? C.branco : C.ambar); }
      else if (d % 30 === 0) { const [lx, ly] = pontoNo(b.x, b.y, a, rb - 9); txtC(g, String(d / 10), lx + 1, ly - 2, '#8c94a3'); }
    }
    const cursoA = (90 * Math.PI) / 180 - rumo; // a rota (para o leste) em magenta
    linha(g, ...pontoNo(b.x, b.y, cursoA, 6), ...pontoNo(b.x, b.y, cursoA, rb - 5), C.magenta);
    poly(g, [[b.x - 2.5, b.y - rb - 1], [b.x + 3.5, b.y - rb - 1], [b.x + 0.5, b.y - rb + 4]], C.ambar);
    R(g, b.x, b.y - 4, 1, 9, C.branco); R(g, b.x - 4, b.y - 1, 9, 1, C.branco); R(g, b.x - 2, b.y + 3, 5, 1, C.branco);
    brilho(g, b);
    // a tela dos motores: os números (N1) e as barras de combustível e temperatura
    const e = k.eicas;
    for (let i = 0; i < 2; i++) {
      const [mx, my] = n1Pos(e, i), n1 = clamp((s.n1 || 80) + (i ? 0.4 : 0), 0, 105), a = -Math.PI * 0.75 + (n1 / 105) * Math.PI * 1.3;
      linha(g, mx, my, ...pontoNo(mx, my, a, 12), C.branco);
      R(g, mx - 1, my + 3, 21, 5, '#05070a');
      txt(g, n1.toFixed(1), mx, my + 3, C.verde);
    }
    R(g, e.x + 22, e.y + 43, Math.round(50 * clamp(s.fuel == null ? 0.72 : s.fuel, 0, 1)), 3, C.verde);
    R(g, e.x + 22, e.y + 52, Math.round(50 * clamp((s.n1 || 80) / 110, 0, 1)), 3, C.ambar);
    // o piloto automático: velocidade, rumo, altitude e razão de subida de agora
    const vsR = Math.round((s.vs || 0) / 100) * 100;
    const vals = { spd: String(Math.round(s.vel)), hdg: String(Math.round(s.rumo) % 360).padStart(3, '0'), alt: String(Math.round(Math.max(0, s.alt) / 100) * 100), vs: (vsR > 0 ? '+' : '') + vsR };
    for (const m of k.mcp) { const v = vals[m.chave]; txt(g, v, m.x + m.w - A.textW(v, 1), m.y, C.ambar); }
    bussolaMag(g, k, s.rumo);
    gps(g, k, s);
    radar(g, k, s.t || 0);
  }

  /* ------------------------------------------------------------------ */
  /* A bússola magnética: o cartão com os números passa na janelinha     */
  /* ------------------------------------------------------------------ */
  function bussolaMag(g, k, rumo) {
    const bm = k.bussolaMag, x0 = bm.x - 9, y0 = bm.y + 3, w = 19, h = 9;
    g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
    R(g, x0, y0, w, h, '#e9e4d6');
    // 1 grau = 0,6 px; marquinha a cada 5°, número a cada 30° (N, 3, 6, L, 12, ...)
    const PXG = 0.6, meio = bm.x + 0.5;
    for (let d = Math.floor((rumo - 20) / 5) * 5; d <= rumo + 20; d += 5) {
      const x = Math.round(meio + (d - rumo) * PXG), dd = ((d % 360) + 360) % 360;
      R(g, x, y0, 1, dd % 30 ? 2 : 3, '#2a2c33');
      if (dd % 30 === 0) { const s = dd % 90 === 0 ? 'NLSO'[dd / 90] : String(dd / 10); txt(g, s, x - (A.textW(s, 1) >> 1), y0 + 4, '#1a1c22'); }
    }
    g.restore();
    R(g, bm.x, y0, 1, h, C.vermelho);                                   // a linha de fé
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x0, y0, w, 1);   // o brilho do vidro
  }

  /* ------------------------------------------------------------------ */
  /* O GPS: mapa que anda, sempre com o nariz do avião para cima          */
  /* ------------------------------------------------------------------ */
  // a rota (em coordenadas do mundo do voo: o avião sai de 0, 0 voando para +z, rumo 090)
  const ROTA = [[0, 0, ''], [240, 4300, 'SERRA'], [-160, 8800, 'LAGO'], [0, 13600, 'SBCJ']];
  const GPS_ESC = 45;          // unidades do mundo por pixel do mapa
  const NM = 100;              // unidades do mundo por milha náutica (a viagem é encurtada, como no jogo todo)
  // o chão, inventado mas sempre igual: mata, pastos, a serra, rios e o lago perto do destino
  const ruido = (x, y, sem) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const h = (a, b) => DL.hash(a * 374761 + b * 668265 + sem * 1013);
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
  const CHAO = [[11, 34, 22], [16, 48, 30], [34, 62, 30], [64, 52, 30], [22, 70, 110], [18, 54, 92]];
  function chao(wx, wz) {
    const lx = ROTA[3][0] - 700 - wx, lz = ROTA[3][1] - 900 - wz;
    if (lx * lx * 1.6 + lz * lz < 520 * 520) return 4;                              // o lago
    const rio = Math.abs(ruido(wx / 2600, wz / 2600, 3) - 0.5);
    if (rio < 0.018) return 5;                                                       // os rios
    const sx = ROTA[1][0] + 900 - wx, sz = ROTA[1][1] - wz;
    if (sx * sx + sz * sz < 1500 * 1500 && ruido(wx / 500, wz / 500, 4) > 0.45) return 3; // a serra (minério)
    const v = ruido(wx / 900, wz / 900, 1) * 0.7 + ruido(wx / 300, wz / 300, 2) * 0.3;
    return v > 0.62 ? 2 : v > 0.4 ? 1 : 0;
  }
  let GPS_IMG = null, GPS_CV = null; // (o mapa vai para uma telinha: putImageData ignoraria o deslocamento do olhar 360)
  const GPS_ULT = { x: 1e9, z: 0, psi: 0 };
  // o mapa: o NORTE fica para cima e o avião no meio; o ícone do avião gira conforme o rumo
  // (no mundo do voo o avião sai voando para +z, que é o leste, rumo 090; +x é o sul)
  function gps(g, k, s) {
    const q = k.nd, { x, y, w, h } = q, ax = x + (w >> 1), ay = y + (h >> 1) + 4;
    const px = s.x || 0, pz = s.z || 0;
    // (o zoom do mapa: clicando no GPS ele aproxima; esc = unidades do mundo por pixel)
    const esc = GPS_ESC / Math.max(1, s.gpsZoom || 1);
    // 1 o chão, pixel a pixel (escuro: é uma tela à noite no painel). Só é refeito quando o avião andou meio pixel do mapa
    const U = GPS_ULT;
    if (!GPS_IMG || GPS_IMG.width !== w || GPS_IMG.height !== h) { GPS_IMG = g.createImageData(w, h); GPS_CV = DL.mk(w, h); U.x = 1e9; }
    if (Math.hypot(px - U.x, pz - U.z) > esc * 0.5 || U.esc !== esc) {
      U.x = px; U.z = pz; U.esc = esc;
      const d = GPS_IMG.data;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const c = CHAO[chao(px + (y + j - ay) * esc, pz + (x + i - ax) * esc)], o = (j * w + i) * 4;
        d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
      }
      GPS_CV.getContext('2d').putImageData(GPS_IMG, 0, 0);
    }
    g.drawImage(GPS_CV, x, y);
    // (do mundo para a tela do GPS: leste à direita, sul para baixo)
    const tela = (wx, wz) => [ax + (wz - pz) / esc, ay + (wx - px) / esc];
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    // 2 os anéis de distância em volta do avião (pontilhados, ciano), a cada 10 milhas
    for (const rr of [10, 20]) { const r = (rr * NM) / esc; for (let a = 0; a < Math.PI * 2; a += 2.4 / r) R(g, Math.round(ax + Math.sin(a) * r), Math.round(ay - Math.cos(a) * r), 1, 1, '#2f7ea0'); }
    // 3 a rota em magenta e os pontos dela, com o nome; o destino pisca
    const pts = ROTA.map(([wx, wz]) => tela(wx, wz));
    for (let i = 1; i < pts.length; i++) { linha(g, pts[i - 1][0] + 1, pts[i - 1][1] + 1, pts[i][0] + 1, pts[i][1] + 1, '#3a0d33'); linha(g, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], C.magenta); }
    ROTA.forEach(([, , nome], i) => {
      if (!nome) return;
      const [qx, qy] = pts[i], dest = i === ROTA.length - 1;
      poly(g, [[qx, qy - 4], [qx + 4, qy], [qx, qy + 4], [qx - 4, qy]], '#05070a');
      const cor = dest ? ((s.t || 0) % 1 < 0.6 ? C.magenta : '#ff9ae8') : C.branco;
      R(g, qx - 1, qy - 2, 3, 5, cor); R(g, qx - 2, qy - 1, 5, 3, cor);
      if (dest) for (let a = 0; a < 6.28; a += 0.5) R(g, Math.round(qx + Math.sin(a) * 7), Math.round(qy - Math.cos(a) * 7), 1, 1, C.magenta);
      txt(g, nome, qx + 5, qy - 8, C.branco);
    });
    // 4 a tendência: por onde o avião vai passar nos próximos segundos (verde, curva se ele está inclinado)
    let tx = px, tz = pz, tp = s.psi || 0;
    const giroS = Math.sin(s.rollAviao == null ? s.roll : s.rollAviao) * 0.8, vel = s.velMundo || 260;
    for (let i = 1; i <= 14; i++) {
      tp += giroS * 0.5; tx += Math.sin(tp) * vel * 0.5; tz += Math.cos(tp) * vel * 0.5;
      if (i % 2) { const [qx, qy] = tela(tx, tz); R(g, Math.round(qx), Math.round(qy), 1, 1, C.verde); }
    }
    // 5 o avião no meio, girado para o rumo (desenhado em polígonos: os pixels continuam nítidos em qualquer ângulo)
    const rumo = (s.rumo * Math.PI) / 180, cr = Math.cos(rumo), sr = Math.sin(rumo);
    const gira = (pp) => pp.map(([u, v]) => [ax + u * cr - v * sr, ay + u * sr + v * cr]);
    const aviao = [[[-1, -6], [1, -6], [1, 5], [-1, 5]], [[-6, -1], [6, -1], [6, 1], [-6, 1]], [[-3, 4], [3, 4], [3, 5], [-3, 5]]];
    for (const pp of aviao) poly(g, gira(pp.map(([u, v]) => [u * 1.25, v * 1.25])), '#05070a');
    for (const pp of aviao) poly(g, gira(pp), C.branco);
    poly(g, gira([[-1, -6], [1, -6], [1, -4], [-1, -4]]), C.ambar);
    g.restore();
    // 6 o norte (seta no alto à esquerda) e o rumo numa caixinha
    R(g, x, y, w, 9, 'rgba(4,8,14,0.82)');
    poly(g, [[x + 6, y + 1], [x + 9, y + 7], [x + 3, y + 7]], C.branco); txt(g, 'N', x + 12, y + 2, C.branco);
    const hdg = String(Math.round(s.rumo) % 360).padStart(3, '0');
    txt(g, 'TRK', ax - 22, y + 2, '#9aa3b0');
    caixa(g, ax - 8, y, 17, 8, '#000000', null, null, '#e8ecf2'); txt(g, hdg, ax - 5, y + 2, C.branco);
    // 7 os números: velocidade em relação ao chão, distância e tempo até o destino
    const dest = ROTA[ROTA.length - 1], dist = Math.hypot(dest[0] - px, dest[1] - pz), seg = Math.max(0, Math.round(dist / vel));
    R(g, x, y + h - 8, w, 8, 'rgba(4,8,14,0.82)');
    txt(g, 'GS' + Math.round(s.vel), x + 2, y + h - 6, C.verde);
    const dTxt = dest[2] + ' ' + Math.round(dist / NM) + 'NM';
    txt(g, dTxt, x + w - 2 - A.textW(dTxt, 1), y + h - 6, C.magenta);
    txt(g, Math.floor(seg / 60) + ':' + String(seg % 60).padStart(2, '0'), x + w - 22, y + 11, '#9ee8ff');
  }
  // o radar meteorológico (redondo, à esquerda do GPS): a varredura gira, os ecos acendem quando ela passa e somem devagar
  const ECOS = [[0.35, 0.55, 3, 0], [0.62, 0.7, 4, 1], [-0.4, 0.8, 3, 0], [1.1, 0.45, 2, 2], [-0.9, 0.6, 3, 1], [2.6, 0.75, 3, 0], [-2.2, 0.5, 2, 0], [0.5, 0.82, 2, 2]];
  function radar(g, k, t) {
    const q = k.radar, ri = q.r - 5, va = (t * 1.6) % (Math.PI * 2);
    // os ecos (chuva fraca verde, média amarela, forte vermelha): o brilho cai com o tempo desde a última passada
    for (const [a, d, n, f] of ECOS) {
      const desde = (((va - a) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2), luz = 1 - desde / (Math.PI * 2);
      const cx = q.x + Math.sin(a) * d * ri, cy = q.y - Math.cos(a) * d * ri;
      for (let i = 0; i < n * 3; i++) {
        const ox = Math.round((DL.hash(i * 31 + a * 100) - 0.5) * n * 2.4), oy = Math.round((DL.hash(i * 17 + a * 70) - 0.5) * n * 2);
        const cor = i < n && f > 0 ? (f > 1 ? [255, 70, 70] : [255, 210, 74]) : [93, 255, 138];
        g.fillStyle = 'rgba(' + cor.join(',') + ',' + (0.15 + 0.85 * luz * luz).toFixed(2) + ')';
        g.fillRect(Math.round(cx) + ox, Math.round(cy) + oy, 1, 1);
      }
    }
    // o rastro da varredura (um leque que vai apagando) e a linha
    for (let i = 0; i < 14; i++) {
      const a = va - i * 0.045;
      g.fillStyle = 'rgba(93,255,138,' + (0.32 * (1 - i / 14)).toFixed(3) + ')';
      for (let r = 2; r < ri; r += 1.5) g.fillRect(Math.round(q.x + Math.sin(a) * r), Math.round(q.y - Math.cos(a) * r), 1, 1);
    }
    linha(g, q.x, q.y, q.x + Math.sin(va) * ri, q.y - Math.cos(va) * ri, '#c8ffd8');
    R(g, q.x - 1, q.y - 1, 3, 3, C.branco);
  }
  function horizonte(k, roll, pitch) {
    const rh = k.hor.r - 5, n = 2 * rh + 1, d = k.horImg.data, ca = Math.cos(roll), sa = Math.sin(roll), pp = pitch * 60; // 60 px por radiano
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = x - rh, dy = y - rh, o = (y * n + x) * 4, dd = dx * dx + dy * dy;
      if (dd > rh * rh) { d[o + 3] = 0; continue; }
      // coordenadas do céu: u ao longo do horizonte, v para baixo
      const u = dx * ca - dy * sa, v = dx * sa + dy * ca - pp; // (o mesmo giro do céu lá fora)
      let c;
      if (Math.abs(v) < 0.6) c = [240, 244, 250];
      else if (v < 0) c = v < -14 ? [52, 120, 200] : [74, 150, 224];
      else c = v > 14 ? [104, 64, 34] : [138, 88, 46];
      // as linhas de arfagem (a cada 5 graus ≈ 5,2 px): mais largas a cada 10
      for (const lv of [-10.5, -5.2, 5.2, 10.5]) if (Math.abs(v - lv) < 0.5 && Math.abs(u) < (Math.abs(lv) > 6 ? 7 : 4)) c = [240, 244, 250];
      // borda mais escura (o mostrador é fundo)
      if (dd > (rh - 1.2) * (rh - 1.2)) c = [c[0] * 0.55, c[1] * 0.55, c[2] * 0.55];
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
    k.horTela.getContext('2d').putImageData(k.horImg, 0, 0);
  }
  // as luzes: fixa, pisca, liga (pisca devagar), alerta (pisca rápido de vez em quando), apagada
  // seq (0..1, opcional): INICIAR VOO, as luzes apagadas vão acendendo em sequência, da esquerda para a direita
  function luzes(g, k, t, ap, seq) {
    const n = k.luzes.length;
    for (let i = 0; i < n; i++) {
      const L = k.luzes[i];
      if (L.tipo === 'texto') { txt(g, L.s, L.x, L.y, L.cor); continue; }
      if (L.tipo === 'ponteiro') { linha(g, L.x, L.y, ...pontoNo(L.x, L.y, 0.4 + Math.sin(t * 0.21 + L.x) * 0.08, L.r), C.ambar); continue; }
      let on;
      if (seq != null && seq > 0 && (L.x - 0) / k.W < seq && L.modo !== 'alerta') on = true;
      else if (L.inter != null) on = k.inter.liga[L.inter] && (L.modo !== 'pisca' || Math.sin(t * 1.3 * Math.PI * 2) > -0.1);
      else if (L.modo === 'fixa') on = true;
      else if (L.modo === 'apagada') on = false;
      else if (L.modo === 'alerta') on = (t % 9) > 6.8 && (t * 4) % 1 < 0.6;
      else if (L.modo === 'liga') on = ap || (t * 0.9) % 1 < 0.75; // (piloto automático ligado: fica aceso)
      else on = Math.sin((t * (L.hz || 1) + (L.ph || 0)) * Math.PI * 2) > -0.1;
      if (!on) { R(g, L.x, L.y, L.w, L.h, 'rgba(255,255,255,0.06)'); continue; }
      R(g, L.x, L.y, L.w, L.h, L.cor);
      R(g, L.x, L.y, Math.max(1, L.w - 1), 1, 'rgba(255,255,255,0.55)');
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = L.cor; g.globalAlpha = 0.22;
      g.fillRect(L.x - 1, L.y - 1, L.w + 2, L.h + 2);
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
  }
  // as alavancas dos interruptores (por cima do fixo: viram quando clicadas)
  function interruptores(g, k) {
    const it = k.inter;
    it.nomes.forEach((nome, i) => {
      const x = it.x + (i % 2) * 26, y = it.y + (i >> 1) * 25;
      R(g, x + 1, y + 6, 9, 17, '#262a34');
      alavanca(g, x + 5, y + 14, it.liga[i]);
    });
  }
  // o botão vermelho: a cúpula (afunda quando apertado) e o brilho; aceso: piscando vermelho (o alarme)
  function vermelho(g, k, apertado, aceso, t) {
    const { x, y, r } = k.vermelho, d = apertado ? 1 : 0;
    disc(g, x, y + 1, r + 1, '#0b0c10');
    disc(g, x, y + d, r, aceso && (t * 6) % 1 < 0.5 ? '#ff5a64' : '#c8202c');
    disc(g, x - 1, y - 1 + d, r - 3, aceso && (t * 6) % 1 < 0.5 ? '#ffb0b4' : '#e8424c');
    R(g, x - 3, y - 4 + d, 2, 2, '#ffd0d4');
    if (aceso && (t * 6) % 1 < 0.5) { g.globalCompositeOperation = 'lighter'; disc(g, x, y, r + 5, 'rgba(255,40,60,0.25)'); g.globalCompositeOperation = 'source-over'; }
  }
  // as manetes: alavancas saindo das fendas, com os pegadores pretos (0 = recolhida, 1 = à frente)
  function manetes(g, k, pos) {
    const p = k.pedestal, yTop = p.y + 8, yBase = k.H - 2;
    [p.x + 26, p.x + 54].forEach((fx, i) => {
      const kk = clamp(pos + (i ? 0.02 : 0), 0, 1), yy = Math.round(yBase - 8 - kk * (yBase - yTop - 22));
      const xx = fx + ((yy - p.y) / (k.H - p.y)) * 2;
      R(g, xx, yy, 2, yBase - yy, '#8a919e'); R(g, xx, yy, 1, yBase - yy, '#c2c8d2');
      // o pegador (um T largo com volume)
      caixa(g, xx - 9, yy - 9, 20, 9, '#17181d', '#3c3f4a', '#0b0b0e', '#050506');
      R(g, xx - 7, yy - 8, 16, 1, '#5a5e6b');
      if (i === 1) R(g, xx - 8, yy - 1, 18, 1, ROSA);
    });
    // o freio aerodinâmico (recolhido, no alto da fenda) e os flapes (em cima, na primeira marca: voo de cruzeiro)
    const sb = p.x + 3, sbY = p.y + 16;
    R(g, sb, sbY, 2, yBase - sbY, '#8a919e');
    caixa(g, sb - 5, sbY - 6, 12, 6, '#2a2c33', '#55596a', '#15161b', '#050506');
    const fl = p.x + 81, flY = p.y + 14;
    R(g, fl, flY, 2, yBase - flY, '#8a919e');
    caixa(g, fl - 4, flY - 7, 10, 7, '#c8cdd6', '#f2f4f7', '#7c8496', '#1a1c22');
    R(g, fl - 2, flY - 4, 6, 1, '#7c8496');
  }
  // o manche girado (roll em radianos, só até ±40°), um pouco para cima/baixo (pitch) e os antebraços
  // maos: 1 = segurando; 0 = soltaram (descem e saem da tela; o manche continua se mexendo sozinho)
  function manche(g, k, roll, pitch, maos) {
    if (maos == null) maos = 1;
    const solta = 1 - clamp(maos, 0, 1);
    // (o manche gira 75% da inclinação: assim a mão de baixo não some pela borda da tela nas curvas)
    const deg = clamp(Math.round(((roll * 0.75 * 180) / Math.PI) / PASSO_GIRO) * PASSO_GIRO, -GIRO_MAX, GIRO_MAX);
    const a = (deg * Math.PI) / 180, dyp = Math.round(clamp(pitch, -1, 1) * 7);
    const hx = k.hub.x, hy = k.hub.y + dyp;
    // a coluna do manche (sai do chão)
    const hc = k.H + (k.MD || 0) - hy; // (desce até o chão: olhando para baixo ela aparece inteira)
    R(g, hx - 7, hy + 10, 14, hc, '#101115'); R(g, hx - 6, hy + 10, 12, hc, '#24262d'); R(g, hx - 6, hy + 10, 2, hc, '#3a3d47');
    if (solta > 0) g.drawImage(k.manches.sem[deg], hx - PX, hy - PY);
    // os antebraços: dos cantos de baixo até o pulso (embaixo de cada mão)
    for (const [q, lado] of [[GE, -1], [GD, 1]]) {
      const lx = q.x + lado * 9 - PX, ly = q.y + 8 - PY; // (o pulso: embaixo das costas da mão, do lado de fora)
      // (o cotovelo fica bem embaixo, fora da tela: olhando para baixo o braço aparece inteiro, sem corte)
      const bx = k.cx + lado * (150 + (k.H - k.oy - 360) * 0.3), by = k.H + (k.MD || 0) + 40;
      let wx = hx + lx * Math.cos(a) - ly * Math.sin(a), wy = hy + lx * Math.sin(a) + ly * Math.cos(a);
      // soltando: o pulso desce na direção do cotovelo (a mão sai da tela embaixo)
      const ks = solta * solta * (3 - 2 * solta);
      wx += (bx - wx) * ks * 0.8; wy += (by - wy) * ks * 0.8 + ks * 70;
      const nx = -(by - wy), ny = bx - wx, nl = Math.hypot(nx, ny), ux = nx / nl, uy = ny / nl;
      const w0 = 8, w1 = 22, pts = (e) => [[wx + ux * (w0 + e), wy + uy * (w0 + e)], [bx + ux * (w1 + e), by + uy * (w1 + e)], [bx - ux * (w1 + e), by - uy * (w1 + e)], [wx - ux * (w0 + e), wy - uy * (w0 + e)]];
      poly(g, pts(1), '#1c0f38');
      poly(g, pts(0), C.manga);
      // a luz vem da esquerda: o lado esquerdo de cada braço é mais claro, o direito mais escuro
      const lu = ux * lado < 0 ? 1 : -1;
      poly(g, [[wx + ux * w0 * lu, wy + uy * w0 * lu], [bx + ux * w1 * lu, by + uy * w1 * lu], [bx + ux * (w1 - 6) * lu, by + uy * (w1 - 6) * lu], [wx + ux * (w0 - 2) * lu, wy + uy * (w0 - 2) * lu]], C.mangaLuz);
      poly(g, [[wx - ux * w0 * lu, wy - uy * w0 * lu], [bx - ux * w1 * lu, by - uy * w1 * lu], [bx - ux * (w1 - 9) * lu, by - uy * (w1 - 9) * lu], [wx - ux * (w0 - 3) * lu, wy - uy * (w0 - 3) * lu]], C.mangaSomb);
      // o punho da camisa e o pulso
      const dx = (bx - wx) / Math.hypot(bx - wx, by - wy), dy = (by - wy) / Math.hypot(bx - wx, by - wy);
      const cx0 = wx + dx * 6, cy0 = wy + dy * 6;
      poly(g, [[cx0 + ux * 10, cy0 + uy * 10], [cx0 + dx * 6 + ux * 11, cy0 + dy * 6 + uy * 11], [cx0 + dx * 6 - ux * 11, cy0 + dy * 6 - uy * 11], [cx0 - ux * 10, cy0 - uy * 10]], C.punho);
      poly(g, [[wx + ux * 6, wy + uy * 6], [cx0 + ux * 6, cy0 + uy * 6], [cx0 - ux * 6, cy0 - uy * 6], [wx - ux * 6, wy - uy * 6]], C.peleSomb);
      if (solta > 0) g.drawImage(k.manches[lado < 0 ? 'maoE' : 'maoD'], Math.round(wx - 18), Math.round(wy - 30));
    }
    if (solta <= 0) g.drawImage(k.manches.com[deg], hx - PX, hy - PY);
  }
  /* ------------------------------------------------------------------ */
  /* As cadeiras: a do copiloto (à direita, onde o Tony senta) e o braço  */
  /* da nossa (embaixo, à esquerda). Couro escuro com o friso rosa; a luz */
  /* vem da esquerda (o sol), então o lado esquerdo de tudo é mais claro. */
  /* ------------------------------------------------------------------ */
  const CAD = { base: '#2e2c36', meio: '#38353f', luz: '#4f4a5a', brilho: '#6a6274', somb: '#1f1e25', costura: '#19181e', metal: '#5d6573', metalEsc: '#2a2e37' };
  // onde fica a cadeira do copiloto: colada no lado direito; em tela estreita, presa à borda da tela
  const xCadeira = (k) => Math.min(k.cx + 222, k.W - 108);
  function fazCadeiras(k) {
    const { W, H, oy } = k, c = DL.mk(W, H), g = c.getContext('2d');
    // De PERFIL, virada para a esquerda (para o painel): é assim que o Tony aparece sentado nela.
    const sx = xCadeira(k);
    // (um "travesseiro" de couro: cantos cortados, luz à esquerda e em cima, sombra embaixo e à direita)
    const almofada = (x, y, w, h, corte) => {
      poly(g, [[x + corte, y - 1], [x + w - corte, y - 1], [x + w + 1, y + corte], [x + w + 1, y + h - corte], [x + w - corte, y + h + 1], [x + corte, y + h + 1], [x - 1, y + h - corte], [x - 1, y + corte]], '#0c0b10');
      poly(g, [[x + corte, y], [x + w - corte, y], [x + w, y + corte], [x + w, y + h - corte], [x + w - corte, y + h], [x + corte, y + h], [x, y + h - corte], [x, y + corte]], CAD.base);
      R(g, x + 1, y + corte, 2, h - 2 * corte, CAD.luz); R(g, x + corte, y + 1, w - 2 * corte, 2, CAD.luz);
      R(g, x + 2, y + corte + 1, 1, Math.max(1, Math.round((h - 2 * corte) * 0.5)), CAD.brilho);
      R(g, x + w - 3, y + corte, 2, h - 2 * corte, CAD.somb); R(g, x + corte, y + h - 2, w - 2 * corte, 1, CAD.somb);
    };
    // 1 o trilho e os pés (no chão, embaixo do assento)
    R(g, sx + 4, H - 6, 96, 6, '#0d0e12'); R(g, sx + 4, H - 6, 96, 1, '#3a3d47');
    for (const lx of [sx + 26, sx + 68]) { R(g, lx, oy + 334, 6, H - oy - 338, '#121318'); R(g, lx, oy + 334, 2, H - oy - 338, CAD.metal); }
    // 2 o encosto, inclinado para trás (para a direita): couro escuro, friso rosa na frente, costuras
    const enc = [[sx + 62, oy + 238], [sx + 92, oy + 234], [sx + 102, oy + 330], [sx + 70, oy + 332]];
    poly(g, enc.map(([x, y], i) => [x + (i === 0 || i === 3 ? -1 : 1), y + (i < 2 ? -1 : 1)]), '#0c0b10');
    poly(g, enc, CAD.base);
    poly(g, [[sx + 62, oy + 238], [sx + 67, oy + 237], [sx + 75, oy + 332], [sx + 70, oy + 332]], CAD.luz);       // a frente pega sol
    poly(g, [[sx + 87, oy + 235], [sx + 92, oy + 234], [sx + 102, oy + 330], [sx + 96, oy + 331]], CAD.somb);      // as costas na sombra
    for (let y = oy + 240; y < oy + 330; y++) { const f = (y - oy - 238) / 94; R(g, Math.round(sx + 62 + f * 8), y, 1, 1, '#fe0178'); }
    for (const yy of [oy + 262, oy + 288, oy + 312]) { const f = (yy - oy - 238) / 94; for (let x = Math.round(sx + 66 + f * 8); x < sx + 87 + f * 9; x += 2) R(g, x, yy, 1, 1, CAD.costura); }
    // 3 o encosto de cabeça, com as duas hastes de metal e o logo da Trivento
    for (const hx of [sx + 70, sx + 82]) { R(g, hx, oy + 228, 2, 10, '#14151a'); R(g, hx, oy + 226, 1, 12, '#8a919e'); }
    almofada(sx + 60, oy + 202, 32, 27, 8);
    if (DL.logoTrivento) DL.logoTrivento(g, sx + 76, oy + 215, 4, '#0c0b10');
    // 4 o assento: almofada grossa, a frente um pouco mais alta
    poly(g, [[sx + 10, oy + 315], [sx + 84, oy + 319], [sx + 86, oy + 337], [sx + 12, oy + 334]], '#0c0b10');
    poly(g, [[sx + 11, oy + 316], [sx + 84, oy + 320], [sx + 85, oy + 336], [sx + 13, oy + 333]], CAD.base);
    poly(g, [[sx + 11, oy + 316], [sx + 84, oy + 320], [sx + 84, oy + 323], [sx + 11, oy + 319]], CAD.luz);
    R(g, sx + 11, oy + 317, 3, 16, CAD.meio); R(g, sx + 12, oy + 318, 1, 6, CAD.brilho);
    for (let x = sx + 18; x < sx + 80; x += 2) R(g, x, Math.round(oy + 326 + (x - sx - 18) * 0.05), 1, 1, CAD.costura);
    // 5 o braço da cadeira (do lado de cá), com a haste até o assento
    R(g, sx + 70, oy + 298, 5, 22, '#121318'); R(g, sx + 70, oy + 298, 1, 22, CAD.metal);
    almofada(sx + 28, oy + 291, 50, 7, 2);
    return c;
  }
  function cadeiras(g, k) { g.drawImage(k.cadeirasImg, 0, 0); }
  // o manche do copiloto, de perfil (como a cadeira): a coluna sai do chão e o punho fica em cima.
  // Anda junto com o nosso (os dois são ligados): puxar leva o punho para a direita (para o copiloto);
  // inclinar gira o volante, e o punho sobe ou desce um pouco
  function mancheCo(g, k, roll, pitch) {
    const sx = xCadeira(k), H = k.H, oy = k.oy;
    const dx = Math.round(clamp(pitch, -1, 1) * 5), dy = Math.round(Math.sin(clamp(roll, -0.8, 0.8)) * 6);
    const x0 = sx - 8, xt = sx - 2 + dx, yt = oy + 308;
    // a coluna (sai do chão, inclinada para o copiloto)
    poly(g, [[x0 - 4, H], [x0 + 5, H], [xt + 4, yt + 6], [xt - 3, yt + 6]], '#0b0b0f');
    poly(g, [[x0 - 3, H], [x0 + 4, H], [xt + 3, yt + 6], [xt - 2, yt + 6]], '#24262d');
    poly(g, [[x0 - 3, H], [x0 - 1, H], [xt - 1, yt + 6], [xt - 2, yt + 6]], '#3a3d47');
    // o miolo do volante (visto de lado: uma peça fina) e o punho de borracha
    caixa(g, xt - 5, yt - 2, 12, 9, '#30323b', '#4a4d59', '#17181d', '#0b0b0f');
    const gy0 = yt - 22 - dy;
    caixa(g, xt - 1, gy0, 7, 26 + dy, C.borracha, '#363844', '#0e0f13', '#0b0b0f');
    for (let y = gy0 + 3; y < yt; y += 4) R(g, xt, y, 5, 1, '#15161b');
    R(g, xt, gy0 - 3, 5, 3, '#0b0b0f'); R(g, xt + 1, gy0 - 2, 3, 1, '#9aa3b0');   // o botão do trim no alto
  }
  function vidro(g, k) { g.drawImage(k.vidroImg, 0, 0); }
  // a poeira flutuando nos raios de sol (pontinhos que brilham e somem)
  function poeira(g, k, t) {
    g.fillStyle = 'rgba(255,226,170,0.55)';
    for (let i = 0; i < 26; i++) {
      const sx = DL.hash(i * 17 + 3), sy = DL.hash(i * 31 + 7), vel = 3 + DL.hash(i * 7) * 4;
      const y = k.painel + 30 + ((sy * 140 + t * vel) % 140);
      const base = [k.cx - 230, k.cx - 70, k.cx + 210][i % 3];
      const x = base + sx * 80 + (y - k.painel - 26) * 0.62 + Math.sin(t * 0.7 + i) * 3;
      if ((t * 0.5 + sx * 7) % 3 < 1.9) g.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  }

  DL.CockpitArte = {
    medidas, monta, instrumentos, luzes, manetes, manche, mancheCo, cadeiras, vidro, poeira, poly, linha, C, ROTA, NM,
    // (para o resto da volta, cockpit-volta.js)
    F, PW, WA, MU, MD, caixa, disc, txt, txtC, alavanca, alavancaGuarda, botaoLuz, giro, overhead, CAD, xCadeira, BAYER, interruptores, vermelho, chao,
  };
})();
