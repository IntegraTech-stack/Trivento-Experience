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
  // a tela interna: 360 px de altura; no celular em pé, pelo menos 520 de largura (e mais alta)
  function medidas(cw, ch) {
    let H = 360, W = Math.ceil((H * cw) / ch);
    if (W < 420) { W = 420; H = Math.ceil((W * ch) / cw); }
    return { W, H };
  }
  function geometria(W, H) {
    // no celular em pé sobra altura: quase toda vai para o para-brisa (mais céu), um pouco para o painel embaixo
    const extra = H - 360, cx = W >> 1, oy = Math.round(extra * 0.75), topo = Math.round(extra * 0.12);
    const lip = (x) => topo + 22 + 26 * Math.pow((x - cx) / 330, 2);                 // a borda do teto (curva)
    const gy = (x) => oy + 194 + 18 * Math.pow((x - cx) / 320, 2);            // o alto do glareshield
    const k = {
      W, H, cx, oy, topo, lip, gy,
      painel: oy + 222,                                                       // onde começa o painel
      vel: { x: cx - 76, y: oy + 262, r: 25 }, hor: { x: cx, y: oy + 262, r: 31 }, alt: { x: cx + 76, y: oy + 262, r: 25 },
      bus: { x: cx, y: oy + 322, r: 25 }, rel: { x: cx - 118, y: oy + 326, r: 16 }, vario: { x: cx + 118, y: oy + 326, r: 16 },
      nd: { x: cx - 268, y: oy + 236, w: 116, h: 70 }, eicas: { x: cx + 152, y: oy + 236, w: 116, h: 70 },
      pedestal: { x: cx + 196, y: oy + 316 },
      hub: { x: cx, y: oy + 334 },                                            // o centro do manche (ele gira em volta daqui)
      luzes: [],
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
  function telaMapa(g, q) {
    const { x, y, w, h } = q, ax = x + (w >> 1), ay = y + h - 8;
    // o terreno (manchas verdes e o rio), discreto
    for (let i = 0; i < 40; i++) R(g, x + 4 + ((i * 37) % (w - 12)), y + 6 + ((i * 53) % (h - 22)), 3, 2, i % 3 ? '#0f2a1c' : '#123a2c');
    // os arcos de distância (pontilhados, ciano), a rota magenta e os pontos da rota
    for (const rr of [26, 52]) for (let a = -1.1; a <= 1.1; a += 0.07) { const px = Math.round(ax + Math.sin(a) * rr), py = Math.round(ay - Math.cos(a) * rr); if (py > y) R(g, px, py, 1, 1, '#2f7ea0'); }
    const rota = [[ax, ay], [ax + 6, ay - 22], [ax + 4, ay - 40], [ax - 14, ay - 58]];
    for (let i = 1; i < rota.length; i++) linha(g, rota[i - 1][0], rota[i - 1][1], rota[i][0], rota[i][1], C.magenta);
    for (const [px, py, nome] of [[ax + 6, ay - 22, 'SERRA'], [ax + 4, ay - 40, 'LAGO'], [ax - 14, ay - 58, 'SBCJ']]) {
      poly(g, [[px, py - 3], [px + 3, py], [px, py + 3], [px - 3, py]], '#05070a');
      R(g, px - 1, py - 2, 3, 5, C.branco); R(g, px - 2, py - 1, 5, 3, C.branco);
      txt(g, nome, nome === 'SERRA' ? px - A.textW(nome, 1) - 5 : px + 5, py - 2, C.branco); // (a SERRA à esquerda: a rota passa à direita)
    }
    txt(g, 'GS 250', x + 3, y + 3, C.verde); txt(g, 'TRK 090', x + w - 30, y + 3, C.verde);
    txt(g, '20', ax + 24, ay - 30, '#2f7ea0');
  }
  function telaMotores(g, q) {
    const { x, y, w, h } = q;
    // dois mostradores de arco (N1), com o número; embaixo, combustível e temperatura em barras
    for (let i = 0; i < 2; i++) {
      const mx = x + 30 + i * 56, my = y + 24, rr = 15;
      for (let a = -Math.PI * 0.75; a <= Math.PI * 0.55; a += 0.06) { const px = Math.round(mx + Math.sin(a) * rr), py = Math.round(my - Math.cos(a) * rr); R(g, px, py, 1, 1, a > Math.PI * 0.4 ? C.vermelho : C.branco); }
      caixa(g, mx - 2, my + 2, 22, 7, '#05070a', null, null, '#3a404d');
      txt(g, 'N1', mx - 13, my + 9, C.ciano);
    }
    txt(g, 'FUEL', x + 4, y + 50, C.ciano);
    R(g, x + 24, y + 51, 50, 3, '#14202a');
    txt(g, 'EGT', x + 4, y + 59, C.ciano);
    R(g, x + 24, y + 60, 50, 3, '#14202a');
    txt(g, 'TE 2026', x + w - 32, y + 59, '#4a5263');
  }
  // o piloto automático na frente do glareshield: janelas com números âmbar e botões
  function pilotoAuto(g, k) {
    const x0 = k.cx - 128, y0 = k.painel - 19, w = 256;
    caixa(g, x0, y0, w, 15, '#23252e', '#33363f', '#121318', '#0b0b0f');
    const jan = [['SPD', '250', 14], ['HDG', '090', 70], ['ALT', '12000', 132], ['VS', '+0', 206]];
    for (const [rot, num, dx] of jan) {
      txt(g, rot, x0 + dx, y0 + 2, '#8c94a3');
      caixa(g, x0 + dx + 14, y0 + 2, A.textW(num, 1) + 5, 9, '#050505', null, null, '#3d4049');
      k.luzes.push({ tipo: 'texto', s: num, x: x0 + dx + 17, y: y0 + 4, cor: C.ambar });
      // o botão redondo de girar ao lado
      disc(g, x0 + dx + A.textW(num, 1) + 26, y0 + 7, 3, '#111216'); disc(g, x0 + dx + A.textW(num, 1) + 26, y0 + 7, 2, '#4a4d58');
      R(g, x0 + dx + A.textW(num, 1) + 25, y0 + 5, 1, 1, '#8a8f9c');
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
    for (let fy = k.topo; fy > -30; fy -= 30) for (let gi = 0; gi < 6; gi++) {
      const gx = cx - 270 + gi * 92, y0 = fy + 2, hh = fy === k.topo ? Math.max(8, Math.round(lip(gx + 39) - 7 - fy)) : 26;
      caixa(g, gx, y0, 78, hh, '#33313d', '#46434f', '#24222b', '#1b1a21');
      for (let i = 0; i < 6; i++) alavanca(g, gx + 8 + i * 12, y0 + 6, (gi * 7 + i * 3 + fy) % 5 > 1);
      for (let i = 0; i < 3; i++) k.luzes.push({ x: gx + 10 + i * 24, y: y0 + 14, w: 3, h: 2, cor: [C.verde, C.ambar, C.ciano][(gi + i) % 3], modo: (gi + i) % 4 ? 'fixa' : 'pisca', hz: 0.6 + gi * 0.13, ph: i * 0.3 });
    }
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
    for (const [xa, xb] of [[cx - 300, cx - 140], [cx - 140, cx + 140], [cx + 140, cx + 300]]) {
      R(g, xa, k.painel + 2, 1, H, C.painelBorda); R(g, xa + 1, k.painel + 2, 1, H, C.painelClaro);
      for (const yy of [k.painel + 6, H - 6]) for (const xx of [xa + 6, xb - 7]) { R(g, xx, yy, 2, 2, '#11141a'); R(g, xx, yy, 1, 1, C.parafuso); }
    }
    for (let x = 0; x < W; x++) if (x < cx - 300 || x > cx + 300) R(g, x, k.painel, 1, H - k.painel, C.painelEsc);
    R(g, 0, k.painel, W, 1, '#0c0e13');
    // os instrumentos
    for (const q of [k.vel, k.hor, k.alt, k.bus, k.rel, k.vario]) moldura(g, q.x, q.y, q.r);
    mostradorVel(g, k.vel); mostradorAlt(g, k.alt); mostradorHor(g, k.hor); mostradorVario(g, k.vario); mostradorRel(g, k.rel);
    // plaquinhas embaixo dos instrumentos
    for (const [q, nome] of [[k.vel, 'VEL'], [k.alt, 'ALT'], [k.rel, 'HORA']]) txtC(g, nome, q.x + 1, q.y + q.r + 5, '#7c8496');
    // as telas
    tela(g, k.nd); tela(g, k.eicas); telaMapa(g, k.nd); telaMotores(g, k.eicas);
    // embaixo da tela do mapa: um painel de interruptores (luzes, bomba, anti-gelo) com etiquetas
    const sx = k.nd.x, sy = k.nd.y + k.nd.h + 22;
    caixa(g, sx - 4, sy - 6, 124, 34, '#262a34', '#323743', '#1b1e26', '#11131a');
    ['LUZ', 'BOMBA', 'GELO', 'RADIO'].forEach((nome, i) => {
      txt(g, nome, sx + 2 + i * 30, sy - 3, '#8c94a3');
      alavanca(g, sx + 8 + i * 30, sy + 12, i !== 2);
      k.luzes.push({ x: sx + 14 + i * 30, y: sy + 9, w: 2, h: 2, cor: i === 2 ? C.ambar : C.verde, modo: i === 3 ? 'pisca' : 'fixa', hz: 1.3, ph: 0 });
    });
    // o pedestal das manetes (embaixo, à direita): o tampo em perspectiva com as duas fendas
    const p = k.pedestal;
    poly(g, [[p.x - 12, p.y], [p.x + 92, p.y], [p.x + 112, H], [p.x - 30, H]], '#1d2028');
    poly(g, [[p.x - 12, p.y], [p.x + 92, p.y], [p.x + 93, p.y + 2], [p.x - 13, p.y + 2]], '#3d4352');
    for (const fx of [p.x + 24, p.x + 52]) poly(g, [[fx, p.y + 6], [fx + 4, p.y + 6], [fx + 6, H], [fx - 2, H]], '#07080b');
    txt(g, 'IDLE', p.x + 70, H - 10, '#7c8496'); txt(g, 'TO', p.x + 70, p.y + 6, '#7c8496');
    for (let i = 0; i < 4; i++) R(g, p.x + 62, p.y + 14 + i * 9, 5, 1, '#596173');
    // embaixo da tela dos motores: as luzes de aviso em grade (annunciators)
    const ax = k.eicas.x + 2, ay = k.eicas.y + k.eicas.h + 18;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) {
      caixa(g, ax + i * 14 - 18, ay + j * 10, 12, 8, '#101217', null, null, '#262a33');
      k.luzes.push({ x: ax + i * 14 - 17, y: ay + j * 10 + 1, w: 10, h: 6, cor: [C.verde, C.ambar, C.ciano, C.verde][i], modo: (i + j) % 3 === 0 ? 'pisca' : (i + j) % 3 === 1 ? 'fixa' : 'apagada', hz: 0.8 + i * 0.2, ph: j * 0.5 });
    }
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
    return c;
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
  function monta(cw, ch) {
    const { W, H } = medidas(cw, ch);
    const k = geometria(W, H);
    k.fixo = fazFixo(k);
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
    const v = DL.mk(W, H), vg = v.getContext('2d');
    vg.fillStyle = 'rgba(255,236,210,0.06)';
    for (const [x, w] of [[k.cx - 150, 26], [k.cx - 110, 6], [k.cx + 60, 18], [k.cx + 230, 10]]) poly(vg, [[x, 0], [x + w, 0], [x + w - 90, H], [x - 90, H]]);
    vg.fillStyle = 'rgba(255,236,210,0.04)'; poly(vg, [[k.cx - 330, 0], [k.cx - 230, 0], [k.cx - 330, H], [k.cx - 430, H]]);
    k.vidroImg = v;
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
    // as telas: o aviãozinho do mapa e os números dos motores (N1) e as barras
    const nd = k.nd, ax = nd.x + (nd.w >> 1), ay = nd.y + nd.h - 8;
    poly(g, [[ax - 3, ay + 3], [ax + 4, ay + 3], [ax + 0.5, ay - 4]], C.branco);
    const e = k.eicas;
    for (let i = 0; i < 2; i++) {
      const mx = e.x + 30 + i * 56, my = e.y + 24, n1 = clamp((s.n1 || 80) + (i ? 0.4 : 0), 0, 105), a = -Math.PI * 0.75 + (n1 / 105) * Math.PI * 1.3;
      linha(g, mx, my, ...pontoNo(mx, my, a, 13), C.branco);
      R(g, mx - 1, my + 3, 21, 5, '#05070a');
      txt(g, n1.toFixed(1), mx, my + 3, C.verde);
    }
    R(g, e.x + 24, e.y + 51, Math.round(50 * (s.fuel == null ? 0.72 : s.fuel)), 3, C.verde);
    R(g, e.x + 24, e.y + 60, Math.round(50 * clamp((s.n1 || 80) / 110, 0, 1)), 3, C.ambar);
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
  function luzes(g, k, t, ap) {
    for (const L of k.luzes) {
      if (L.tipo === 'texto') { txt(g, L.s, L.x, L.y, L.cor); continue; }
      let on;
      if (L.modo === 'fixa') on = true;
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
    R(g, hx - 7, hy + 10, 14, k.H - hy, '#101115'); R(g, hx - 6, hy + 10, 12, k.H - hy, '#24262d'); R(g, hx - 6, hy + 10, 2, k.H - hy, '#3a3d47');
    if (solta > 0) g.drawImage(k.manches.sem[deg], hx - PX, hy - PY);
    // os antebraços: dos cantos de baixo até o pulso (embaixo de cada mão)
    for (const [q, lado] of [[GE, -1], [GD, 1]]) {
      const lx = q.x + lado * 9 - PX, ly = q.y + 8 - PY; // (o pulso: embaixo das costas da mão, do lado de fora)
      const bx = k.cx + lado * (132 + (k.H - k.oy - 360) * 0.3), by = k.H + 46;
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

  DL.CockpitArte = { medidas, monta, instrumentos, luzes, manetes, manche, vidro, poeira, poly, linha, C };
})();
