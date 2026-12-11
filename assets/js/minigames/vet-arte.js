/* Trivento Experience — MEDICINA VETERINÁRIA · a ARTE em pixel (DL.VetArte).

   No padrão de qualidade da cobra da Biomedicina: contorno escuro de 1 pixel em volta de tudo, 3 a 4 tons por
   cor (escuro, médio, claro e o caramelo do realce), luz de cima à esquerda, e o desenho montado por PARTES
   para animar (peito, orelha, olhos, rabo), sem nada borrado.

     paciente(g, chave, rect, estado, sessao, t, modo)   o cachorro (ou o gato) DEITADO DE LADO na mesa, com o
         lençol verde cirúrgico por cima e o rabo de fora; respira (o peito sobe e desce em 3 quadros), olhos
         sonolentos (anestesiado) e as reações: orelha que mexe e "?" (erro leve), olhos ARREGALADOS (erro grave),
         rabo que abana (acerto) e, no fim, olhos tranquilos e um CURATIVO estampado. No modo Grandes, o cavalo.
     monitor(g, rect, o)        o monitor cardíaco: a linha verde do batimento, a FC e a barra (estabilidade /
                                agitação); acelera e fica VERMELHO no alarme
     instrumento(g, id, x, y)   os ícones 12 × 12 da bandeja
     capa(g, chave, x, y, w, h, t)   as capas dos modos (a mesa com o foco de luz, o cavalo)
   e as figurinhas da Veterinária (MG.figuras: vet_*).

   Nada de sangue nem nada gráfico: o corte e os pontos são linhas simples. O jogo é para todas as idades. */
(function () {
  'use strict';
  const DL = window.DL, MG = DL.MG;
  const R = MG.R, K = '#1b1422';
  const contorno = (c) => (DL.Bio && DL.Bio.contorno ? DL.Bio.contorno(c, K) : c);

  /* ================================================================ as cores (3–4 tons por cor) */
  const PELAGEM = {
    cao: { e: '#5a3a22', m: '#8b5a33', c: '#a87447', a: '#c98a4b', b: '#ecd2a0', bs: '#d9b47c' },     // marrom com peito e focinho bege
    gato: { e: '#5d6573', m: '#8a919c', c: '#b5bcc6', a: '#d79a52', b: '#f1ece2', bs: '#d8d2c6' },    // cinza rajado com bege claro
  };
  const LENCOL = { e: '#1f6b52', m: '#2f8f6f', c: '#4fb08a', l: '#7fd0ad' };
  const PELE = { m: '#f0c9b0', e: '#d9a58c' };

  /* ================================================================ o cachorro deitado de lado (84 × 36) */
  // e: { olhos: 'sono' | 'tranquilo' | 'arregalado', orelha (s), rabo (s), resp (0..2), fim, ferida: 0 nada · 1 aberta · 2 pontos }
  const CANV = new Map();
  function tela(ch, w, h) { let c = CANV.get(ch); if (!c) { c = MG.mk(w, h); CANV.set(ch, c); } const g = c.getContext('2d'); g.clearRect(0, 0, w, h); g.imageSmoothingEnabled = false; return [c, g]; }
  function elip(g, cx, cy, rx, ry, cor) { g.fillStyle = cor; for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.25)))); g.fillRect(cx - w, cy + y, 2 * w + 1, 1); } }
  function poli(g, pts, cor) {
    let y0 = Infinity, y1 = -Infinity;
    for (const [, py] of pts) { y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
    g.fillStyle = cor;
    for (let py = Math.floor(y0); py <= Math.ceil(y1); py++) {
      const xs = [], cy = py + 0.5;
      for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length]; if ((ay <= cy && by > cy) || (by <= cy && ay > cy)) xs.push(ax + ((cy - ay) / (by - ay)) * (bx - ax)); }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) { const a = Math.round(xs[i]), b = Math.round(xs[i + 1]); if (b > a) g.fillRect(a, py, b - a, 1); }
    }
  }
  function traco(g, pts, esp, cor) {
    g.fillStyle = cor;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay)));
      for (let k = 0; k <= n; k++) { const x = Math.round(ax + ((bx - ax) * k) / n), y = Math.round(ay + ((by - ay) * k) / n); g.fillRect(x - Math.floor(esp / 2), y - Math.floor(esp / 2), esp, esp); }
    }
  }
  function disco(g, cx, cy, r, cor) {
    g.fillStyle = cor;
    const n = Math.floor(r);
    for (let y = -n; y <= n; y++) { const w = Math.floor(Math.sqrt(Math.max(0, r * r - y * y))); g.fillRect(Math.round(cx) - w, Math.round(cy) + y, 2 * w + 1, 1); }
  }
  // um "tubo" (perna, rabo) ao longo dos pontos, com o raio indo de r0 a r1
  function tubo(g, pts, r0, r1, cor, dx, dy) {
    let total = 0;
    for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(L));
      for (let k = 0; k <= n; k++) { const u = total ? (acc + (L * k) / n) / total : 0; disco(g, ax + ((bx - ax) * k) / n + (dx || 0), ay + ((by - ay) * k) / n + (dy || 0), r0 + (r1 - r0) * u, cor); }
      acc += L;
    }
  }
  // mistura duas cores (k = 0 → a, k = 1 → b)
  function mistura(a, b, k) {
    const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
    const c = (s) => Math.round(((A >> s) & 255) * (1 - k) + ((B >> s) & 255) * k);
    return '#' + [c(16), c(8), c(0)].map((v) => v.toString(16).padStart(2, '0')).join('');
  }

  /* ================================================================ o lençol cirúrgico (vista de lado) */
  // o pano verde por cima do tronco (com dobras) e a janela da cirurgia: fechada, aberta, com pontos ou o CURATIVO
  function lencolLado(g, e, sobe, dy, jx, jy) {
    const topo = [[30, 9 - sobe + dy], [37, 8 - sobe + dy], [44, 9 - sobe + dy], [52, 8 - sobe + dy], [60, 10 - sobe + dy]];
    poli(g, topo.concat([[63, 29 + (dy ? 1 : 0)], [29, 29 + (dy ? 1 : 0)]]), LENCOL.m);
    poli(g, topo.concat([[60, 12 - sobe + dy], [30, 12 - sobe + dy]]), LENCOL.c);
    R(g, 31, 9 - sobe + dy, 5, 1, LENCOL.l); R(g, 46, 9 - sobe + dy, 4, 1, LENCOL.l);
    for (const x of [35, 41, 56]) R(g, x, 13 - sobe + dy, 1, 15 + sobe - dy + (dy ? 1 : 0), LENCOL.e);
    R(g, 29, 27 + (dy ? 1 : 0), 35, 2, LENCOL.e);
    R(g, jx - 1, jy - 1, 12, 8, LENCOL.e); R(g, jx, jy, 10, 6, PELE.m); R(g, jx, jy + 5, 10, 1, PELE.e);
    if (e.fim) {
      R(g, jx - 2, jy - 1, 14, 8, '#4ea2e3'); R(g, jx - 2, jy - 1, 14, 1, '#9cd2ff'); R(g, jx - 2, jy + 6, 14, 1, '#2c5aa8');
      for (const [px, py, c] of [[0, 1, '#ffd23a'], [4, 3, '#fe6fae'], [8, 1, '#ffd23a'], [2, 4, '#ffffff'], [10, 4, '#fe6fae'], [6, 0, '#ffffff']]) R(g, jx - 1 + px, jy + py, 1, 1, c);
    } else if (e.ferida === 1) { R(g, jx + 1, jy + 3, 8, 1, '#b5524f'); }
    else if (e.ferida === 2) { R(g, jx + 1, jy + 3, 8, 1, '#b5524f'); for (let i = 0; i < 4; i++) R(g, jx + 1 + i * 2, jy + 2, 1, 3, '#2b2440'); }
  }

  /* ================================================================ o CÃO deitado de lado (Thor: 86 × 38) */
  function cao(e) {
    const P = PELAGEM.cao;
    const [cv, g] = tela('cao', 86, 38);
    const sobe = e.resp; // o peito sobe e desce (0, 1 ou 2 px)
    // o rabo (atrás de tudo): parado, ou abanando (para cima e para baixo)
    const abana = e.rabo > 0 ? (Math.floor(e.t * 10) % 2 ? -4 : 3) : 0;
    traco(g, [[66, 21], [73, 17], [79, 12 + abana], [82, 9 + abana * 1.3]], 3, P.m);
    traco(g, [[74, 16], [79, 12 + abana]], 1, P.c);
    traco(g, [[80, 10 + abana], [82, 9 + abana * 1.3]], 2, P.a);
    // a pata de trás
    poli(g, [[58, 24], [66, 24], [72, 31], [67, 33]], P.m); R(g, 67, 31, 6, 3, P.b); R(g, 66, 26, 3, 3, P.e);
    // o tronco: claro em cima (a luz vem de cima), escuro embaixo, a barriga bege
    elip(g, 46, 22 - (sobe ? 1 : 0), 22, 9 + (sobe > 1 ? 1 : 0), P.m);
    elip(g, 45, 18 - sobe, 18, 4, P.c);
    R(g, 32, 27, 26, 3, P.e); R(g, 34, 26, 16, 2, P.bs);
    // as patas da frente (esticadas para a frente)
    poli(g, [[28, 25], [35, 26], [29, 33], [22, 32]], P.m); R(g, 21, 31, 6, 3, P.b);
    poli(g, [[34, 27], [40, 27], [36, 34], [30, 34]], P.c); R(g, 29, 33, 6, 2, P.b);
    // a cabeça: base, luz no alto à esquerda, a mancha caramelo
    elip(g, 17, 16, 11, 10, P.m);
    elip(g, 15, 12, 7, 5, P.c);
    R(g, 9, 9, 3, 2, P.a);
    // o focinho e o peito bege
    elip(g, 8, 20, 7, 5, P.b); R(g, 3, 22, 9, 2, P.bs);
    elip(g, 24, 25, 5, 4, P.b);
    // o nariz (com brilho) e a boca
    R(g, 1, 18, 4, 3, K); R(g, 2, 18, 1, 1, '#6d6470');
    R(g, 5, 23, 5, 1, P.e);
    // a orelha caída; mexe no erro leve
    const mexe = e.orelha > 0 && Math.floor(e.t * 14) % 2 ? -3 : 0;
    poli(g, [[18, 6 + mexe], [26, 7 + mexe], [28, 18 + mexe / 2], [23, 22 + mexe / 2], [19, 14]], P.e); poli(g, [[20, 8 + mexe], [25, 9 + mexe], [26, 16 + mexe / 2], [22, 18]], P.m);
    lencolLado(g, e, sobe, 0, 44, 15 - sobe);
    // o olho: sonolento (anestesiado), tranquilo, ou ARREGALADO (pupila pequena com brilho)
    olho(g, e, 12, 13, P, '#4d3a30');
    return contorno(cv);
  }
  function olho(g, e, ox, oy, P, iris) {
    if (e.olhos === 'arregalado') {
      elip(g, ox + 1, oy, 3, 3, '#ffffff'); R(g, ox - 2, oy - 3, 7, 1, K); R(g, ox - 3, oy - 2, 1, 5, K); R(g, ox + 4, oy - 2, 1, 5, K); R(g, ox - 2, oy + 3, 7, 1, K);
      R(g, ox + 1, oy, 2, 2, K); R(g, ox + 1, oy, 1, 1, '#ffffff');
      R(g, ox - 2, oy - 6, 6, 1, P.e); // a sobrancelha lá em cima
    } else if (e.olhos === 'tranquilo') {
      R(g, ox - 1, oy - 1, 4, 4, K); R(g, ox, oy - 1, 1, 1, '#ffffff'); R(g, ox + 2, oy + 1, 1, 1, iris);
      R(g, ox - 2, oy - 2, 6, 1, P.e);
    } else {
      // pálpebra fechada: um risquinho com o cílio, e a pálpebra cobrindo
      R(g, ox - 2, oy - 1, 6, 2, P.c); R(g, ox - 2, oy + 1, 6, 1, K); R(g, ox - 1, oy + 2, 4, 1, iris); R(g, ox + 4, oy + 1, 1, 1, K);
    }
  }

  /* ================================================================ a GATA deitada de lado (Mel: 86 × 38) */
  // cara de GATO: cabeça redonda e menor, focinho curto, orelhas triangulares pequenas, bigodes, corpo fino e o
  // rabo longo e fino. Cinza rajado com branco (peito, queixo, "meias"), as mesmas cores da visão de cima.
  function gato(e) {
    const P = PELAGEM.gato;
    const [cv, g] = tela('gato', 86, 38);
    const sobe = e.resp;
    // o rabo longo e fino (atrás de tudo), com anéis escuros; a ponta mexe no acerto
    const ab = e.rabo > 0 ? (Math.floor(e.t * 8) % 2 ? -3 : 2) : 0;
    const cauda = [[60, 27], [68, 29], [75, 28], [80, 23], [82, 17 + ab * 0.5], [83, 10 + ab]];
    traco(g, cauda, 2, P.m);
    for (const [x, y] of [[70, 29], [76, 27], [80, 22], [82, 16 + ab * 0.5]]) R(g, Math.round(x), Math.round(y), 2, 1, P.e);
    traco(g, [[83, 12 + ab], [83, 10 + ab]], 2, P.e);
    // a pata de trás, fina, com a meia branca
    poli(g, [[56, 26], [63, 26], [68, 33], [63, 34]], P.m); R(g, 63, 32, 6, 2, P.b); R(g, 58, 27, 3, 2, P.e);
    // o tronco (mais fino que o do cão): luz em cima, a barriga branca embaixo
    elip(g, 46, 25 - (sobe ? 1 : 0), 19, 7 + (sobe > 1 ? 1 : 0), P.m);
    elip(g, 45, 21 - sobe, 15, 3, P.c);
    R(g, 32, 29, 25, 2, P.b); R(g, 34, 28, 14, 1, P.bs);
    // as listras do rajado (o que fica fora do lençol)
    for (const x of [62, 64]) R(g, x, 21, 1, 5, P.e);
    // as patas da frente, finas, com meias brancas
    poli(g, [[27, 27], [32, 28], [27, 34], [21, 34]], P.m); R(g, 20, 33, 6, 2, P.b);
    poli(g, [[32, 29], [37, 29], [34, 35], [29, 35]], P.c); R(g, 28, 34, 6, 2, P.b);
    // a cabeça: redonda, menor, com luz no alto à esquerda
    elip(g, 16, 20, 9, 8, P.m);
    elip(g, 14, 17, 6, 4, P.c);
    // o peito branco e o focinho curto (bochecha e queixo brancos)
    elip(g, 23, 27, 4, 4, P.b);
    elip(g, 10, 24, 4, 3, P.b); R(g, 8, 26, 5, 1, P.bs);
    R(g, 6, 21, 2, 2, '#e86a8a');   // o nariz rosinha
    R(g, 7, 24, 1, 1, P.e); R(g, 8, 25, 2, 1, P.e);   // a boquinha
    // as listras da testa e da bochecha
    R(g, 14, 13, 1, 3, P.e); R(g, 17, 13, 1, 3, P.e); R(g, 19, 21, 3, 1, P.e); R(g, 19, 23, 2, 1, P.e);
    // as orelhas: triângulos pequenos, em pé, rosa por dentro; a da frente mexe no erro leve
    const mexe = e.orelha > 0 && Math.floor(e.t * 14) % 2 ? -2 : 0;
    poli(g, [[17, 14], [21, 6 + mexe], [24, 14]], P.e);
    poli(g, [[10, 14], [12, 5 + mexe], [17, 13]], P.m); poli(g, [[11.5, 13], [12.5, 8 + mexe], [15.5, 13]], '#e8a3a0');
    lencolLado(g, e, sobe, 6, 44, 20 - sobe);
    // o olho de gato (verde, pupila em fenda) ou fechado
    const ox = 11, oy = 19;
    if (e.olhos === 'arregalado') { elip(g, ox, oy, 3, 3, '#ffffff'); elip(g, ox, oy, 2, 2, '#9ad46a'); R(g, ox, oy - 2, 1, 4, K); R(g, ox - 1, oy - 1, 1, 1, '#ffffff'); R(g, ox - 3, oy - 5, 6, 1, P.e); }
    else if (e.olhos === 'tranquilo') { R(g, ox - 2, oy - 1, 4, 3, '#7fc46a'); R(g, ox - 1, oy - 1, 1, 3, K); R(g, ox - 2, oy - 2, 4, 1, P.e); }
    else { R(g, ox - 2, oy - 1, 5, 1, P.c); R(g, ox - 2, oy, 5, 1, K); R(g, ox - 1, oy + 1, 3, 1, P.e); }
    const o = contorno(cv), og = o.getContext('2d');
    // os bigodes: finos e claros, por cima do contorno (no canvas com 1 px de borda)
    og.fillStyle = '#f4f1ea';
    for (const [x, y] of [[8, 24], [7, 24], [6, 23], [5, 23], [4, 23], [3, 22], [8, 26], [7, 26], [6, 26], [5, 27], [4, 27], [3, 27], [2, 28]]) og.fillRect(x, y, 1, 1);
    return o;
  }
  // o animal de lado, pela espécie
  const lado = (e, especie) => (especie === 'gato' ? gato(e) : cao(e));

  /* ================================================================ a VISÃO DE CIMA (o mesmo bicho, de barriga para cima) */
  /* Decúbito dorsal, preso à mesa: o focinho para cima (com a máscara de anestesia), os olhos fechados, as orelhas
     (caídas no cão, triângulos no gato), o pescoço, o tórax, a barriga mais clara, as patas dobradas com as
     almofadinhas para cima, as faixas que prendem as patas nas laterais da mesa e o rabo. As mesmas cores e manchas
     do sprite de lado. 170 × 170 pixels de arte (+1 de contorno em volta); o meio do corpo em x = 85.
     decubito(especie, parte, resp) → { c (canvas com contorno), mask (onde há bicho, sem as faixas) }
       parte 'tudo' (o bicho inteiro) ou 'cabeca' (só a cabeça, para aparecer por cima do lençol) */
  const DEC_W = 170, DEC_H = 170, DX0 = 85;
  const DEC = new Map();
  function decubito(especie, parte, resp) {
    const gt = especie === 'gato', chave = (gt ? 'gato' : 'cao') + '|' + parte + '|' + (resp || 0);
    let d = DEC.get(chave);
    if (d) return d;
    const P = PELAGEM[gt ? 'gato' : 'cao'], c = MG.mk(DEC_W, DEC_H), g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    if (parte === 'cabeca') { decCabeca(g, P, gt); g.clearRect(0, 33, DEC_W, DEC_H); }
    else {
      decRabo(g, P, gt);
      for (const s of [-1, 1]) { decPerna(g, P, gt, s, 'tras'); decPerna(g, P, gt, s, 'frente'); }
      decTronco(g, P, gt, resp || 0);
      decCabeca(g, P, gt);
    }
    let mask = null;
    if (parte !== 'cabeca') {
      const im = g.getImageData(0, 0, DEC_W, DEC_H).data;
      mask = new Uint8Array(DEC_W * DEC_H);
      for (let i = 0; i < mask.length; i++) mask[i] = im[i * 4 + 3] > 40 ? 1 : 0;
      decFaixas(g, gt);
    }
    const o = contorno(c);
    if (gt) {
      // os bigodes, finos e claros, por cima do contorno
      const og = o.getContext('2d'); og.fillStyle = '#f4f1ea';
      for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { og.fillRect(1 + DX0 + s * (9 + i), 1 + 24 - Math.round(i * 0.4), 1, 1); og.fillRect(1 + DX0 + s * (9 + i), 1 + 27 + Math.round(i * 0.3), 1, 1); }
    }
    d = { c: o, mask };
    DEC.set(chave, d);
    return d;
  }
  // a meia-largura do tronco em cada linha: o tórax largo, a cintura, o quadril e o fim arredondado
  const PERFIL = {
    cao: [[36, 18], [40, 34], [46, 45], [56, 50], [72, 50], [92, 45], [108, 44], [124, 47], [136, 45], [144, 34], [149, 18], [151, 0]],
    gato: [[36, 14], [40, 28], [46, 37], [56, 41], [72, 40], [92, 35], [108, 34], [124, 37], [136, 35], [144, 26], [149, 13], [151, 0]],
  };
  function decLargura(y, gt, resp) {
    const P = PERFIL[gt ? 'gato' : 'cao'];
    if (y < P[0][0] || y > P[P.length - 1][0]) return 0;
    let i = 0;
    while (i < P.length - 2 && y > P[i + 1][0]) i++;
    const [y0, w0] = P[i], [y1, w1] = P[i + 1], w = w0 + ((w1 - w0) * (y - y0)) / (y1 - y0);
    return Math.round(w + (y > 52 && y < 76 ? resp * 0.6 : 0));
  }
  function decTronco(g, P, gt, resp) {
    const barriga = gt ? '#f7f3ea' : '#f3e0bc', borda = gt ? P.c : P.a;
    // o pescoço (entre a cabeça e o peito), com a garganta clara
    const wp = gt ? 11 : 14;
    for (let y = 26; y < 44; y++) { R(g, DX0 - wp, y, 2 * wp + 1, 1, P.m); R(g, DX0 - wp, y, 3, 1, P.c); R(g, DX0 + wp - 2, y, 3, 1, P.e); R(g, DX0 - (wp - 5), y, 2 * (wp - 5) + 1, 1, P.b); }
    for (let y = 34; y < 152; y++) {
      const w = decLargura(y, gt, resp);
      if (!w) continue;
      const wl = Math.max(2, Math.round(w * 0.2)), wd = Math.max(2, Math.round(w * 0.16));
      R(g, DX0 - w, y, 2 * w + 1, 1, P.m);
      R(g, DX0 - w, y, wl, 1, P.c);                       // a luz do lado esquerdo
      R(g, DX0 + w - wd + 1, y, wd, 1, P.e);              // a sombra do lado direito
      // o peito e a barriga, claros, no meio (do peito para a barriga a cor clareia aos poucos, pontilhado)
      const wb = Math.round(w * 0.64);
      if (wb > 2) {
        R(g, DX0 - wb - 1, y, 2 * wb + 3, 1, borda);
        if (y < 78) R(g, DX0 - wb, y, 2 * wb + 1, 1, P.b);
        else if (y > 92) R(g, DX0 - wb, y, 2 * wb + 1, 1, barriga);
        else { const k = (y - 78) / 14; for (let x = -wb; x <= wb; x++) R(g, DX0 + x, y, 1, 1, ((x + y) % 2 === 0 ? k > 0.3 : k > 0.7) ? barriga : P.b); }
        R(g, DX0 + wb - 2, y, 2, 1, P.bs);                // a sombrinha à direita
      }
    }
    // a textura do pelo (cão: risquinhos) ou as listras do rajado (gato), nos flancos
    for (let y = 40; y < 146; y += gt ? 7 : 4) {
      const w = decLargura(y, gt, resp);
      if (!w) continue;
      for (const s of [-1, 1]) {
        if (gt) {
          // listras do rajado: curtas, de tamanhos diferentes, curvando para a barriga
          const n = 3 + ((y * 3 + (s > 0 ? 2 : 0)) % 4), x0 = s < 0 ? DX0 - w + 1 : DX0 + w - n;
          R(g, x0, y, n, 1, P.e); R(g, s < 0 ? x0 + n - 1 : x0, y + 1, 1, 1, P.e);
        }
        else R(g, DX0 + s * (w - 3 - ((y * 7) % 5)), y, 1, 2, s < 0 ? P.m : P.e);
      }
    }
  }
  // a cabeça DE FRENTE (o rosto olhando para nós, o queixo para o peito): olhos fechados (anestesiado) e o focinho
  // (onde vai a máscara de anestesia)
  function decCabeca(g, P, gt) {
    const x = DX0;
    if (gt) {
      // GATA (Mel): cabeça redonda, orelhas triangulares em pé (rosa por dentro), focinho curto e branco
      for (const s of [-1, 1]) { poli(g, [[x + s * 4, 10], [x + s * 14, 0], [x + s * 16, 13]], P.m); poli(g, [[x + s * 7, 9], [x + s * 13, 3], [x + s * 14, 11]], '#e8a3a0'); }
      elip(g, x, 19, 16, 13, P.m);
      elip(g, x - 5, 13, 7, 4, P.c);
      elip(g, x + 7, 26, 7, 4, P.e);
      // o "M" da testa e as listras das bochechas
      R(g, x - 3, 8, 1, 4, P.e); R(g, x, 7, 1, 5, P.e); R(g, x + 3, 8, 1, 4, P.e);
      for (const s of [-1, 1]) { R(g, x + s * 13 - 1, 18, 3, 1, P.e); R(g, x + s * 13 - 1, 21, 3, 1, P.e); }
      // bochechas e queixo brancos, o nariz rosinha
      elip(g, x, 25, 8, 6, P.b); R(g, x + 4, 27, 3, 2, P.bs);
      R(g, x - 1, 21, 3, 2, '#e86a8a');
      // os olhos fechados (anestesiada): um risquinho curvo com a pálpebra
      for (const s of [-1, 1]) { R(g, x + s * 7 - 2, 15, 5, 1, P.c); R(g, x + s * 7 - 2, 16, 5, 1, K); R(g, x + s * 7 - 1, 17, 3, 1, P.e); }
      return;
    }
    // CÃO (Thor): orelhas caídas marrom-escuro dos lados, crânio marrom, sobrancelhas caramelo, focinho bege
    for (const s of [-1, 1]) {
      poli(g, [[x + s * 12, 6], [x + s * 21, 5], [x + s * 28, 16], [x + s * 28, 30], [x + s * 22, 33], [x + s * 17, 22]], P.e);
      poli(g, [[x + s * 15, 8], [x + s * 21, 8], [x + s * 25, 17], [x + s * 24, 28], [x + s * 20, 29], [x + s * 18, 19]], P.m);
    }
    elip(g, x, 17, 19, 15, P.m);
    elip(g, x - 6, 10, 9, 5, P.c);
    elip(g, x + 8, 25, 8, 4, P.e);
    for (const s of [-1, 1]) R(g, x + s * 8 - 2, 10, 4, 2, P.a);    // as "sobrancelhas" caramelo
    elip(g, x, 25, 10, 7, P.b); R(g, x + 5, 26, 4, 4, P.bs);         // o focinho bege
    R(g, x - 3, 21, 7, 3, K); R(g, x - 2, 21, 2, 1, '#6d6470');      // o nariz (embaixo da máscara)
    // os olhos fechados (anestesiado): um risquinho com a pálpebra e o cílio
    for (const s of [-1, 1]) { R(g, x + s * 8 - 3, 14, 6, 1, P.c); R(g, x + s * 8 - 3, 15, 6, 1, K); R(g, x + s * 8 + (s < 0 ? -4 : 3), 16, 1, 1, K); }
  }
  // as patas dobradas (cotovelo/joelho), com as almofadinhas para cima
  function decPerna(g, P, gt, s, qual) {
    const x = DX0, f = qual === 'frente';
    const pts = f
      ? (gt ? [[x + s * 30, 44], [x + s * 44, 36], [x + s * 52, 24], [x + s * 57, 17]] : [[x + s * 34, 44], [x + s * 50, 35], [x + s * 60, 22], [x + s * 66, 15]])
      : (gt ? [[x + s * 30, 132], [x + s * 46, 144], [x + s * 52, 156], [x + s * 58, 163]] : [[x + s * 36, 132], [x + s * 52, 145], [x + s * 59, 157], [x + s * 66, 163]]);
    const r0 = gt ? (f ? 6 : 8) : (f ? 9 : 11), r1 = gt ? 4 : 5.5;
    tubo(g, pts, r0, r1, P.e, 1, 1);                      // a sombra (embaixo à direita)
    tubo(g, pts, r0 - 0.6, r1 - 0.6, P.m);
    tubo(g, pts.slice(0, 3), r0 * 0.3, r1 * 0.3, P.c, -r0 * 0.4, -r0 * 0.4);   // a luz
    // a dobra (cotovelo / joelho)
    const [jx, jy] = pts[1];
    R(g, Math.round(jx) - 1, Math.round(jy) + (f ? 2 : -3), 3, 1, P.e);
    // a pata (bege no cão, "meia" branca no gato) com as almofadinhas
    const [px0, py0] = pts[pts.length - 1], almofada = gt ? '#e58f9a' : '#3b2a2e';
    elip(g, px0, py0, gt ? 5 : 6, gt ? 4 : 5, P.b);
    R(g, px0 - 2, py0, 4, 2, almofada);
    for (const dx of [-3, -1, 1, 3]) R(g, px0 + dx - (dx > 0 ? 1 : 0), py0 - 3 + (Math.abs(dx) > 2 ? 1 : 0), 1, 1, almofada);
  }
  function decRabo(g, P, gt) {
    const x = DX0;
    if (gt) {
      // longo e fino, enrolando para a direita, com anéis escuros e a ponta escura
      const pts = [[x, 144], [x + 2, 155], [x + 9, 163], [x + 22, 166], [x + 36, 163], [x + 45, 156]];
      tubo(g, pts, 2.6, 1.8, P.m);
      for (const [rx, ry] of [[x + 3, 157], [x + 12, 164], [x + 24, 166], [x + 35, 163]]) R(g, rx - 1, ry - 1, 2, 3, P.e);
      tubo(g, [[x + 42, 159], [x + 45, 156]], 1.8, 1.8, P.e);
      return;
    }
    tubo(g, [[x, 146], [x + 2, 157], [x + 6, 167]], 3.6, 2.2, P.m);
    tubo(g, [[x - 1, 147], [x + 1, 157]], 1, 1, P.c);
    tubo(g, [[x + 5, 165], [x + 6, 167]], 2.2, 2, P.a);
  }
  // as faixas que prendem as quatro patas nas laterais da mesa
  function decFaixas(g, gt) {
    const pos = gt ? [[28, 17], [142, 17], [27, 163], [143, 163]] : [[19, 15], [151, 15], [19, 163], [151, 163]];
    for (const [px0, py0] of pos) {
      const esq = px0 < DX0, a = esq ? 0 : px0 + 2, b = esq ? px0 - 2 : DEC_W;
      R(g, a, py0 - 2, b - a, 4, '#efe7da'); R(g, a, py0 - 2, b - a, 1, '#fffaf0'); R(g, a, py0 + 1, b - a, 1, '#c9bfae');
      R(g, px0 - 3, py0 - 3, 6, 1, '#efe7da'); R(g, px0 - 3, py0 + 2, 6, 1, '#c9bfae');   // a volta na pata
    }
  }

  /* ================================================================ o CAVALO (perfil da cabeça, 86 × 38) */
  // as cores vêm da pelagem do caso (4 tons: escuro, médio, claro e o brilho; o focinho mais claro); a crina em
  // fios (cabelo, não blocos), o olho visível, o cabresto laranja
  function cavalo(e, caso) {
    const [cv, g] = tela('cavalo', 86, 38);
    const base = (caso && caso.pelagem) || '#8a5a3a', cr = (caso && caso.crina) || '#2e1d14';
    const P = { e: mistura(base, '#1b1422', 0.42), m: base, c: mistura(base, '#e8a868', 0.28), a: mistura(base, '#f6d29a', 0.5), f: mistura(base, '#efd6bc', 0.55) };
    const crC = mistura(cr, '#c89a68', 0.32), crE = mistura(cr, '#000000', 0.3);
    const agitado = e.olhos === 'arregalado';
    // o pescoço (atrás): luz no alto, sombra na garganta
    poli(g, [[50, 38], [55, 15], [63, 8], [75, 9], [86, 21], [86, 38]], P.m);
    poli(g, [[56, 15], [63, 9], [75, 10], [85, 21], [72, 17], [61, 19]], P.c);
    poli(g, [[52, 38], [56, 31], [61, 33], [59, 38]], P.e);
    // a cabeça comprida: testa, chanfro, focinho; a ganacha (bochecha redonda) atrás
    poli(g, [[61, 10], [51, 6], [40, 7], [27, 11], [14, 17], [6, 22], [4, 28], [9, 32], [21, 31], [35, 29], [48, 29], [58, 25], [62, 17]], P.m);
    elip(g, 52, 21, 9, 7, P.m); elip(g, 55, 26, 5, 2, mistura(P.m, P.e, 0.6)); elip(g, 50, 18, 5, 3, P.c);
    poli(g, [[51, 7], [40, 8], [27, 12], [15, 18], [27, 15], [40, 12], [52, 10]], P.c);   // a luz no chanfro
    R(g, 39, 9, 7, 1, P.a); R(g, 28, 12, 4, 1, P.a);                                    // o brilho
    R(g, 20, 29, 26, 1, P.e);                                                             // a sombra embaixo da cabeça
    // o focinho mais claro, a narina e a boca
    elip(g, 9, 26, 6, 6, P.f); elip(g, 8, 24, 3, 2, mistura(P.f, '#ffffff', 0.3));
    R(g, 5, 22, 2, 3, P.e); R(g, 6, 22, 1, 1, K);
    R(g, 5, 30, 10, 1, P.e); R(g, 11, 31, 4, 1, P.e);
    // a estrela branca na testa
    R(g, 34, 10, 4, 2, '#f4ecdc'); R(g, 35, 12, 2, 1, '#f4ecdc');
    // o cabresto (laranja)
    traco(g, [[19, 16], [21, 30]], 1, '#ED721B'); traco(g, [[21, 27], [47, 26]], 1, '#ED721B'); traco(g, [[47, 8], [48, 27]], 1, '#ED721B');
    R(g, 47, 25, 2, 2, '#ffd23a');
    // as orelhas: em pé (calmo) ou para trás (agitado)
    const or1 = agitado ? [[56, 7], [64, 2], [61, 9]] : [[51, 7], [53, 0], [57, 7]];
    const or2 = agitado ? [[59, 8], [66, 4], [63, 10]] : [[56, 8], [59, 1], [61, 8]];
    poli(g, or2, P.e); poli(g, or1, P.m); poli(g, or1.map(([x, y], i) => (i === 1 ? [x, y + 3] : [x + (i ? -1 : 1), y])), P.e);
    // a CRINA: uma massa de cabelo no alto do pescoço e, por cima, FIOS contínuos (luz e sombra) que descem
    // ondulando, com as pontas soltas passando da massa
    poli(g, [[54, 4], [61, 3], [70, 6], [79, 11], [86, 17], [86, 31], [82, 26], [76, 21], [68, 16], [61, 13], [56, 10]], cr);
    for (let i = 0; i < 16; i++) {
      const sx = 56 + i * 1.9, sy = 4 + i * 0.95 + (i > 10 ? (i - 10) * 0.5 : 0), L = 7 + (i % 3) * 2 + (i > 8 ? 2 : 0);
      const cor = i % 3 === 0 ? crC : i % 3 === 1 ? crE : cr;
      const pts = [];
      for (let j = 0; j <= L; j += 1) pts.push([sx + j * 0.35 + Math.sin(j * 0.7 + i) * 0.7, sy + j]);
      traco(g, pts.filter(([, y]) => y < 37), 1, cor);
    }
    // o olho: sonolento (sedado), tranquilo, ou arregalado
    const ox = 42, oy = 13;
    if (agitado) { elip(g, ox, oy, 3, 2, '#ffffff'); R(g, ox, oy - 1, 2, 2, K); R(g, ox, oy - 1, 1, 1, '#ffffff'); R(g, ox - 3, oy - 4, 7, 1, P.e); }
    else if (e.olhos === 'tranquilo') { R(g, ox - 2, oy - 1, 4, 3, K); R(g, ox - 1, oy - 1, 1, 1, '#ffffff'); R(g, ox - 3, oy - 2, 6, 1, P.e); }
    else { R(g, ox - 2, oy - 1, 5, 1, P.c); R(g, ox - 2, oy, 5, 1, K); R(g, ox - 1, oy + 1, 3, 1, P.e); }
    return contorno(cv);
  }

  /* ================================================================ o PACIENTE no painel de baixo */
  function paciente(g, chave, rect, est, sessao, t, s) {
    const [x, y, w, h] = rect;
    // a mesa cirúrgica (aço com volume e sombra) e o foco de luz em cima
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.globalAlpha = 0.16; MG.disco(g, Math.round(x + w * 0.42), Math.round(y + h * 0.55), Math.round(h * 0.7), '#fff6c8'); g.globalAlpha = 1;
    const mesaY = y + h - 9;
    R(g, x + 6, mesaY, w - 12, 4, '#c9ccd3'); R(g, x + 6, mesaY, w - 12, 1, '#eef1f4'); R(g, x + 6, mesaY + 4, w - 12, 2, '#6b717b');
    R(g, x + 20, mesaY + 6, 4, h, '#4d5160'); R(g, x + w - 24, mesaY + 6, 4, h, '#4d5160');
    // a bandeja de instrumentos no canto
    R(g, x + w - 40, y + 6, 34, 3, '#aab1bb'); R(g, x + w - 40, y + 9, 34, 1, '#6b717b');
    R(g, x + w - 37, y + 4, 8, 1, '#e9ecef'); R(g, x + w - 27, y + 3, 1, 3, '#e9ecef'); R(g, x + w - 22, y + 4, 10, 1, '#c9ccd3');
    // o animal (2× quando cabe), respirando
    const fase = (t % 2.6) / 2.6, resp = fase < 0.35 ? 0 : fase < 0.5 ? 1 : fase < 0.8 ? 2 : 1;
    const especie = s && s.chaveCaso === 'gato' ? 'gato' : 'cao';
    const fer = s ? (s.proc && s.proc.etapas && s.proc.etapas[3] && s.proc.etapas[3].concluida ? 2 : s.aberto ? 1 : 0) : 0;
    const e = { olhos: est.olhos, orelha: est.orelha, rabo: est.rabo, resp, fim: est.fim && chave === 'pequenos', ferida: fer, t };
    const spr = chave === 'grandes' ? cavalo(e, s && s.caso) : lado(e, especie);
    const esc = Math.max(1, Math.min(2, Math.floor(Math.min((w - 8) / spr.width, (h - 10) / spr.height))));
    const sx = Math.round(x + (w - spr.width * esc) / 2), sy = mesaY - spr.height * esc + (chave === 'grandes' ? 9 : 3);
    g.imageSmoothingEnabled = false;
    if (chave !== 'grandes' || s) g.drawImage(spr, sx, sy, spr.width * esc, spr.height * esc);
    // o "?" do erro leve e os "z" do sono
    if (est.duvida > 0) { const by = sy - 4 - Math.round(Math.sin(t * 6)); MG.caixa(g, sx + 26 * esc, by - 4, 13, 14, '#fffaf0', { sombra: false }); MG.escreve(g, '?', sx + 26 * esc + 7, by - 1, K, { alinha: 'c' }); }
    else if (est.olhos === 'sono' && !est.fim) { const z = (t * 0.6) % 1; g.globalAlpha = 1 - z; MG.escreve(g, 'z', sx + 22 * esc + Math.round(z * 8), sy + 6 - Math.round(z * 12), '#cfe2f3'); g.globalAlpha = 1; }
    if (est.fim && Math.floor(t * 2) % 2) { const hx = sx + 22 * esc, hy = sy - 6; for (const [dx, dy, w2] of [[0, 0, 2], [3, 0, 2], [0, 1, 5], [1, 2, 3], [2, 3, 1]]) R(g, hx + dx, hy + dy, w2, 1, '#fe6fae'); }
    g.restore();
    MG.escreve(g, chave === 'grandes' ? 'PACIENTE · CAVALO' : 'PACIENTE', x + 4, y + 3, '#8a93ad');
    void sessao;
  }

  /* ================================================================ o MONITOR cardíaco */
  function monitor(g, rect, o) {
    const [x, y, w, h] = rect, cor = o.alarme ? '#ff5a4f' : '#4be08a';
    R(g, x + 2, y + 2, w - 4, h - 4, '#0b1714');
    for (let i = x + 4; i < x + w - 4; i += 6) R(g, i, y + 4, 1, h - 30, '#13241f');
    // a linha do batimento (desenhada da esquerda para a direita, com o "pico")
    const base = y + Math.round((h - 26) / 2) + 2, larg = w - 10, fc = o.fc || 80;
    let ant = null;
    for (let i = 0; i <= larg; i++) {
      const fase = ((i / larg) * 2.4 + o.t * fc / 60) % 1;
      const pico = fase > 0.42 && fase < 0.5 ? (fase < 0.46 ? -9 : 5) : fase > 0.6 && fase < 0.7 ? -2 : 0;
      const yy = base + (o.fim ? 0 : pico);
      if (ant != null && Math.abs(yy - ant) > 1) R(g, x + 5 + i, Math.min(yy, ant), 1, Math.abs(yy - ant), cor);
      R(g, x + 5 + i, yy, 1, 1, cor); ant = yy;
    }
    // a FC e o coraçãozinho piscando
    MG.escreve(g, 'FC ' + fc, x + w - 5, y + 4, cor, { alinha: 'd' });
    if (Math.floor(o.t * fc / 30) % 2) { R(g, x + 5, y + 5, 2, 2, cor); R(g, x + 8, y + 5, 2, 2, cor); R(g, x + 5, y + 7, 5, 1, cor); R(g, x + 6, y + 8, 3, 1, cor); R(g, x + 7, y + 9, 1, 1, cor); }
    // o medidor (estabilidade do paciente / agitação do cavalo): o nome INTEIRO numa linha, e embaixo a barra e o %
    const m = o.medidor || { nome: '', valor: 0 }, v = Math.max(0, Math.min(100, m.valor));
    const rot = MG.limpaTexto(m.nome).replace(' do paciente', '').trim();
    const pct = Math.round(v) + '%', wp = MG.larg(pct, 1), by = y + h - 24;
    // (sem "…": se o nome não couber numa linha, quebra em duas, de baixo para cima)
    const ls = MG.quebra(rot, w - 8, 1);
    ls.forEach((l, i) => MG.escreve(g, l, x + 4, by - (ls.length - 1 - i) * 10, '#cfe9de'));
    const bw = w - 8 - wp - 5;
    R(g, x + 4, by + 14, bw, 3, '#20302b');
    R(g, x + 4, by + 14, Math.round(bw * v / 100), 3, m.nivel === 'perigo' ? '#ff5a4f' : m.nivel === 'alerta' ? '#f3c86a' : '#4be08a');
    MG.escreve(g, pct, x + w - 5, by + 11, '#cfe9de', { alinha: 'd' });
  }

  /* ================================================================ o CURSOR do bisturi */
  // a ponta da lâmina fica EXATAMENTE em (x, y) (o ponto do clique); o cabo sobe para a direita
  const BIST = (() => {
    const lam = [[0, 0], [1, 1], [1, 0], [2, 1], [2, 2], [3, 2], [3, 3], [4, 3], [4, 4], [3, 1], [5, 4]];
    const fio = [[1, 0], [2, 1], [3, 2], [4, 3]];
    const cabo = [];
    for (let i = 5; i <= 12; i++) { cabo.push([i, i]); cabo.push([i + 1, i]); }
    return { lam, fio, cabo };
  })();
  function bisturiCursor(g, x, y) {
    const pinta = (lista, c) => { g.fillStyle = c; for (const [dx, dy] of lista) g.fillRect(x + dx, y - dy, 1, 1); };
    const tudo = BIST.lam.concat(BIST.cabo);
    g.fillStyle = K;
    for (const [dx, dy] of tudo) for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.fillRect(x + dx + ax, y - dy - ay, 1, 1);
    pinta(BIST.lam, '#c9d2d6'); pinta(BIST.fio, '#ffffff');
    pinta(BIST.cabo, '#4d5160'); pinta(BIST.cabo.filter((p, i) => i % 2 === 0), '#8a8f99');
    g.fillStyle = '#ffd23a'; g.fillRect(x, y, 1, 1);   // a ponta (onde corta)
  }

  /* ================================================================ os INSTRUMENTOS (12 × 12) */
  const ICO = {
    tricotomo: (g, x, y) => { R(g, x + 2, y + 3, 8, 7, '#5d6573'); R(g, x + 3, y + 4, 6, 2, '#aab1bb'); R(g, x + 2, y + 1, 8, 2, '#c9ccd3'); for (let i = 0; i < 4; i++) R(g, x + 2 + i * 2, y, 1, 1, '#c9ccd3'); },
    antisseptico: (g, x, y) => { R(g, x + 4, y, 4, 2, '#e9ecef'); R(g, x + 3, y + 2, 6, 9, '#c96a2e'); R(g, x + 4, y + 3, 2, 6, '#e8955a'); R(g, x + 3, y + 6, 6, 2, '#f6ecd2'); },
    bisturi: (g, x, y) => { R(g, x + 1, y + 9, 6, 2, '#4d5160'); R(g, x + 6, y + 7, 2, 2, '#4d5160'); R(g, x + 7, y + 4, 2, 3, '#c9ccd3'); R(g, x + 9, y + 2, 2, 2, '#e9ecef'); R(g, x + 8, y + 3, 1, 1, '#ffffff'); },
    compressa: (g, x, y) => { R(g, x + 1, y + 2, 10, 8, '#f6f2e6'); for (let i = 0; i < 4; i++) R(g, x + 2, y + 3 + i * 2, 8, 1, '#d8d2c6'); },
    hemostatica: (g, x, y) => { MG.disco(g, x + 3, y + 9, 2, '#c9ccd3'); MG.disco(g, x + 8, y + 9, 2, '#c9ccd3'); R(g, x + 3, y + 9, 1, 1, '#16212e'); R(g, x + 8, y + 9, 1, 1, '#16212e'); R(g, x + 4, y + 2, 1, 6, '#e9ecef'); R(g, x + 7, y + 2, 1, 6, '#e9ecef'); R(g, x + 5, y + 1, 2, 2, '#e9ecef'); },
    anatomica: (g, x, y) => { R(g, x + 3, y + 1, 1, 10, '#e9ecef'); R(g, x + 8, y + 1, 1, 10, '#e9ecef'); R(g, x + 4, y + 10, 4, 1, '#aab1bb'); R(g, x + 4, y + 0, 1, 2, '#aab1bb'); R(g, x + 7, y + 0, 1, 2, '#aab1bb'); },
    clamp: (g, x, y) => { R(g, x + 2, y + 1, 2, 10, '#aab1bb'); R(g, x + 2, y + 1, 8, 2, '#aab1bb'); R(g, x + 8, y + 3, 2, 3, '#aab1bb'); R(g, x + 5, y + 6, 2, 5, '#e9ecef'); },
    portaAgulha: (g, x, y) => { MG.disco(g, x + 3, y + 9, 2, '#c9ccd3'); MG.disco(g, x + 8, y + 9, 2, '#c9ccd3'); R(g, x + 5, y + 2, 2, 6, '#e9ecef'); R(g, x + 6, y + 0, 4, 1, '#3d7fd6'); R(g, x + 9, y + 1, 1, 2, '#3d7fd6'); },
    tesoura: (g, x, y) => { MG.disco(g, x + 3, y + 9, 2, '#f0832a'); MG.disco(g, x + 8, y + 9, 2, '#f0832a'); R(g, x + 3, y + 9, 1, 1, '#16212e'); R(g, x + 8, y + 9, 1, 1, '#16212e'); for (let i = 0; i < 6; i++) { R(g, x + 3 + i, y + 6 - i, 1, 1, '#e9ecef'); R(g, x + 8 - i, y + 6 - i, 1, 1, '#c9ccd3'); } },
    seringa: (g, x, y) => { R(g, x + 1, y + 5, 7, 3, '#cfe8f5'); R(g, x + 1, y + 5, 7, 1, '#ffffff'); R(g, x + 8, y + 6, 3, 1, '#aab1bb'); R(g, x, y + 4, 1, 5, '#4d5160'); for (let i = 0; i < 3; i++) R(g, x + 2 + i * 2, y + 7, 1, 1, '#3d7fd6'); },
    especulo: (g, x, y) => { R(g, x + 1, y + 2, 10, 2, '#aab1bb'); R(g, x + 1, y + 8, 10, 2, '#aab1bb'); R(g, x + 1, y + 2, 2, 8, '#6b717b'); R(g, x + 9, y + 2, 2, 8, '#6b717b'); },
    raspador: (g, x, y) => { R(g, x + 1, y + 8, 7, 2, '#8a5a3a'); R(g, x + 7, y + 4, 2, 5, '#c9ccd3'); R(g, x + 8, y + 2, 3, 2, '#e9ecef'); },
    escova: (g, x, y) => { R(g, x + 1, y + 7, 6, 3, '#3d7fd6'); MG.disco(g, x + 8, y + 5, 3, '#e9ecef'); R(g, x + 8, y + 5, 1, 1, '#aab1bb'); },
    grosa: (g, x, y) => { R(g, x + 1, y + 4, 10, 4, '#aab1bb'); for (let i = 0; i < 5; i++) R(g, x + 2 + i * 2, y + 5, 1, 2, '#6b717b'); R(g, x + 1, y + 8, 4, 3, '#8a5a3a'); },
    clorexidina: (g, x, y) => { R(g, x + 4, y, 4, 2, '#e9ecef'); R(g, x + 3, y + 2, 6, 9, '#c8a8f5'); R(g, x + 4, y + 3, 2, 6, '#e7d8ff'); R(g, x + 3, y + 6, 6, 2, '#f6ecd2'); },
    pomada: (g, x, y) => { R(g, x + 1, y + 4, 8, 5, '#f6ecd2'); R(g, x + 9, y + 5, 2, 3, '#d8433b'); R(g, x + 2, y + 5, 5, 1, '#3fae5a'); },
    cureta: (g, x, y) => { R(g, x + 1, y + 9, 7, 2, '#4d5160'); R(g, x + 7, y + 3, 1, 6, '#c9ccd3'); MG.disco(g, x + 8, y + 2, 1, '#e9ecef'); },
    restaurador: (g, x, y) => { R(g, x + 3, y + 1, 6, 10, '#e9ecef'); R(g, x + 4, y + 2, 4, 3, '#ffd23a'); R(g, x + 4, y + 7, 4, 3, '#9cc6ff'); },
    antibiotico: (g, x, y) => { R(g, x + 2, y + 3, 8, 6, '#ffffff'); R(g, x + 2, y + 3, 4, 6, '#d8433b'); R(g, x + 2, y + 3, 8, 1, '#ffd0d0'); },
  };
  function instrumento(g, id, x, y) {
    R(g, x - 1, y - 1, 14, 14, 'rgba(22,33,46,0.12)');
    if (ICO[id]) ICO[id](g, x, y);
    else { MG.disco(g, x + 6, y + 6, 5, '#8a919c'); MG.escreve(g, String(id || '?')[0].toUpperCase(), x + 6, y + 3, '#ffffff', { alinha: 'c' }); }
  }

  /* ================================================================ as CAPAS dos modos */
  function capa(g, chave, x, y, w, h, t) {
    // a sala: parede verde com azulejos e o foco de luz
    R(g, x, y, w, h, chave === 'pequenos' ? '#0f3a2e' : '#3d6a35');
    if (chave === 'pequenos') {
      for (let i = x; i < x + w; i += 8) R(g, i, y, 1, h, 'rgba(255,255,255,0.05)');
      g.globalAlpha = 0.18; MG.disco(g, Math.round(x + w / 2), Math.round(y + h * 0.62), Math.round(Math.min(w, h * 2) * 0.42), '#fff6c8'); g.globalAlpha = 1;
      R(g, Math.round(x + w / 2 - 16), y, 32, 5, '#c9ccd3'); R(g, Math.round(x + w / 2 - 12), y + 5, 24, 2, '#fff6c8');
      const e = { olhos: 'sono', orelha: 0, rabo: Math.floor(t) % 3 === 0 ? 1 : 0, resp: Math.floor(t * 1.2) % 3, fim: false, ferida: 0, t };
      const spr = cao(e), esc = Math.max(1, Math.min(2, Math.floor(Math.min((w - 8) / spr.width, (h - 18) / spr.height))));
      const mx = Math.round(x + (w - spr.width * esc) / 2), my = Math.round(y + h - 12);
      R(g, x + 8, my, w - 16, 4, '#c9ccd3'); R(g, x + 8, my, w - 16, 1, '#eef1f4'); R(g, x + 8, my + 4, w - 16, 2, '#6b717b');
      g.drawImage(spr, mx, my - spr.height * esc + 3, spr.width * esc, spr.height * esc);
    } else {
      R(g, x, y + h - 14, w, 14, '#7aa556'); R(g, x, y + h - 14, w, 1, '#a6cf7e');
      for (let i = 0; i < 6; i++) R(g, x + 6 + i * 22, y + h - 18, 2, 4, '#5d8a3a');
      const e = { olhos: 'tranquilo', orelha: 0, rabo: 0, resp: 0, t };
      const spr = cavalo(e), esc = Math.max(1, Math.min(2, Math.floor(Math.min((w - 8) / spr.width, (h - 10) / spr.height))));
      g.drawImage(spr, Math.round(x + (w - spr.width * esc) / 2), Math.round(y + h - 8 - spr.height * esc), spr.width * esc, spr.height * esc);
    }
  }

  /* ================================================================ as FIGURINHAS da Veterinária */
  const f16 = MG.fig16;
  Object.assign(MG.figuras, {
    vet_estetoscopio: f16((r, ln) => { ln(4, 1, 4, 7, '#4d5160'); ln(11, 1, 11, 7, '#4d5160'); ln(4, 7, 7, 11, '#4d5160'); ln(11, 7, 8, 11, '#4d5160'); ln(8, 11, 8, 13, '#4d5160'); r(6, 13, 5, 3, '#aab1bb'); r(7, 14, 3, 1, '#e9ecef'); r(3, 0, 2, 2, '#1b1422'); r(10, 0, 2, 2, '#1b1422'); }),
    vet_paciente_feliz: f16((r, ln, t) => {
      const P = PELAGEM.cao;
      r(3, 4, 10, 9, P.m); r(4, 4, 8, 3, P.c); r(2, 5, 2, 6, P.e); r(12, 5, 2, 6, P.e); r(5, 9, 6, 4, P.b); r(7, 9, 2, 2, '#1b1422'); r(6, 12, 4, 1, '#d8433b');
      r(5, 7, 1, 1, '#1b1422'); r(10, 7, 1, 1, '#1b1422'); r(5, 6, 1, 1, '#ffffff');
      r(4, 13, 8, 2, '#4ea2e3'); r(5, 13, 1, 1, '#ffd23a'); r(8, 14, 1, 1, '#fe6fae'); r(10, 13, 1, 1, '#ffd23a');
      if (Math.floor(t * 2) % 2) r(13, 1, 2, 2, '#fe6fae');
    }),
    vet_gatinho: f16((r) => { const P = PELAGEM.gato; r(3, 5, 10, 8, P.m); r(3, 2, 3, 3, P.m); r(10, 2, 3, 3, P.m); r(4, 3, 1, 2, '#e8a3a0'); r(11, 3, 1, 2, '#e8a3a0'); r(5, 9, 6, 4, P.b); r(5, 7, 2, 1, '#3fae5a'); r(9, 7, 2, 1, '#3fae5a'); r(7, 10, 2, 1, '#e86a8a'); r(1, 10, 3, 1, P.e); r(12, 10, 3, 1, P.e); r(4, 5, 8, 1, P.e); r(6, 13, 4, 2, '#4ea2e3'); }),
    vet_bisturi: f16((r, ln) => { r(1, 11, 8, 3, '#4d5160'); r(2, 11, 6, 1, '#8a8f99'); ln(8, 11, 12, 5, '#c9ccd3'); ln(9, 11, 13, 5, '#e9ecef'); r(13, 3, 2, 2, '#ffffff'); }),
    vet_ferradura: f16((r) => { for (let y = 3; y < 14; y++) { r(3, y, 2, 1, '#8a919c'); r(11, y, 2, 1, '#8a919c'); } r(4, 2, 8, 2, '#aab1bb'); r(5, 1, 6, 1, '#c9ccd3'); for (const y of [5, 8, 11]) { r(3, y, 1, 1, '#1b1422'); r(12, y, 1, 1, '#1b1422'); } r(2, 13, 3, 1, '#6b717b'); r(11, 13, 3, 1, '#6b717b'); }),
    vet_lima: f16((r) => { r(2, 6, 12, 4, '#aab1bb'); for (let i = 0; i < 6; i++) r(3 + i * 2, 7, 1, 2, '#6b717b'); r(2, 6, 12, 1, '#e9ecef'); r(10, 10, 5, 3, '#8a5a3a'); r(1, 3, 3, 2, '#f6f2e6'); r(5, 2, 3, 3, '#f6f2e6'); }),
    vet_cavalo: f16((r) => { r(9, 1, 5, 6, '#8a5a3a'); r(3, 4, 9, 5, '#8a5a3a'); r(1, 7, 5, 4, '#efd9b4'); r(10, 0, 2, 2, '#5c3a24'); r(12, 2, 3, 9, '#2e1d14'); r(7, 5, 1, 1, '#1b1422'); r(2, 10, 4, 1, '#1b1422'); r(3, 9, 2, 1, '#ffffff'); r(9, 8, 4, 7, '#8a5a3a'); }),
    vet_ouro: f16((r, ln, t) => {
      r(4, 6, 8, 8, '#f6c443'); r(5, 7, 6, 6, '#ffe27a'); r(6, 8, 4, 4, '#f6c443'); r(7, 9, 2, 1, '#c99a12'); r(7, 10, 2, 1, '#c99a12');
      r(5, 1, 2, 5, '#d8433b'); r(9, 1, 2, 5, '#3d7fd6'); r(4, 13, 8, 1, '#d6812a');
      r(7, 8, 2, 4, '#ffffff'); r(6, 9, 4, 2, '#ffffff');
      if (Math.floor(t * 3) % 2) { r(1, 2, 1, 1, '#ffffff'); r(14, 4, 1, 1, '#ffffff'); }
    }),
  });

  DL.VetArte = { paciente, monitor, instrumento, capa, cao, gato, lado, cavalo, decubito, bisturiCursor, PELAGEM, DEC: { W: DEC_W, H: DEC_H, X0: DX0 } };
})();
