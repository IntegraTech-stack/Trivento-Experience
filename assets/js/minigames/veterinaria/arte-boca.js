/* Trivento Experience — VETERINÁRIA · a BOCA DO CAVALO (DL.Vet.Boca), vista de perto. Desenho original, feito com a Tinta.

   A anatomia (simplificada, mas no lugar certo):
     · 6 incisivos em cima e 6 embaixo, em arco, largos e amarelados;
     · o DIASTEMA: um vão só de gengiva entre os incisivos e os dentes do fundo (a "barra");
     · 6 dentes da bochecha por fileira (3 pré-molares e 3 molares), altos, encostados, com relevo na face que mastiga;
     · as pontas afiadas: nos de CIMA, no lado de fora (bochecha); nos de BAIXO, no lado de dentro (língua);
     · o dente de lobo, pequenininho, logo antes do primeiro pré-molar de cima.

   Três vistas: 'E' (o lado esquerdo do cavalo: ele olha para a esquerda da tela), 'F' (de frente) e 'D' (o espelho de 'E').
   O crânio nunca se mexe. A mandíbula é um corpo rígido que GIRA na articulação (fora da tela, perto da orelha); quem
   estica são só os lábios e a bochecha. ab = abertura, de 0 (fechada) a 1 (o abre-boca todo aberto).

   Unidades: 400 × 240. Cada coisa é uma camada com o seu quadro guardado: fundo, interior, língua, dentes, pele, abre-boca.
     const B = new Boca(quem, w, h, cam)     cam: { Z, ox, oy }
     B.desenha(g, { vista, ab, ferro, dentes, lingua, giro }) */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {}), Vet = (DL.Vet = DL.Vet || {}), Tinta = Vet.Tinta, F = Tinta.F, Cav = Vet.Cav;
  const LARG = 400, ALT = 240, mix = (a, b, k) => a + (b - a) * k, lim = (v, a, b) => Math.max(a, Math.min(b, v)), macio = (k) => k * k * (3 - 2 * k);

  /* ================================================================ as cores */
  const DENTE = ['#c4a366', '#e6d29c', '#f7ecc6', '#fffdf0'], DENTE_L = '#7d5f34', MESA = ['#a87a45', '#c99f62', '#dbb87c', '#ecd09a'];
  const BRANCO = ['#d3cdb6', '#f3f0e2', '#ffffff', '#ffffff'], MESA_B = ['#c9a877', '#e6cb98', '#f4e2b8', '#fff4d6']; // (polidos)
  const GENG = ['#b84f63', '#de7f8b', '#f2a3a6', '#ffc9c6'], LINGUA = ['#c24f68', '#e87d8f', '#f9a5ad', '#ffcfd0'], PALATO = ['#a94a5e', '#cc6f7d', '#e08f97', '#f0aeb0'];
  const FUNDO = ['#8a3449', '#6b2439', '#4b162a', '#2c0b1a'], ACO = Cav.ACO, ACO_L = '#2c3b46', OURO = ['#a87418', '#f0bf45', '#ffe27a', '#fff6c8'];
  const LABIO_IN = ['#a5485a', '#d0707c', '#ea969c', '#fbc1c0'];

  /* ================================================================ ajudas de forma */
  // polígono (distância com sinal), arredondado de r
  function poli(P, r) {
    const n = P.length; r = r || 0;
    return (x, y) => {
      let d = 1e9, s = 1;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const ax = P[i][0], ay = P[i][1], ex = P[j][0] - ax, ey = P[j][1] - ay, wx = x - ax, wy = y - ay, t = lim((wx * ex + wy * ey) / (ex * ex + ey * ey || 1), 0, 1), bx = wx - ex * t, by = wy - ey * t;
        const q = bx * bx + by * by; if (q < d) d = q;
        const a = y >= ay, b = y < P[j][1], c = ex * wy > ey * wx; if ((a && b && c) || (!a && !b && !c)) s = -s;
      }
      return s * Math.sqrt(d) - r;
    };
  }
  // (as formas grandes usam a malha da tinta.js, que é bem mais rápida)
  const malha = (f, x0, y0, x1, y1) => F.malha(f, [x0, y0, x1, y1], 2), rapida = (f, c) => F.malha(f, c, 2);
  const caixaDe = (P, m) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of P) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [a - m, b - m, c + m, d + m]; };
  const pinta = (T, P, r, rampa, o) => { const c = caixaDe(P, r + 2), f = poli(P, r); T.forma(P.length > 10 ? rapida(f, c) : f, c, rampa, o); };
  // uma curva lisa pelos pontos (Catmull-Rom)
  function curva(P, n) {
    const C = []; n = n || 6;
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)];
      for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; C.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); }
    }
    C.push(P[P.length - 1]); return C;
  }

  /* ================================================================ DE LADO */
  // a articulação da mandíbula e o quanto ela gira
  const ATM = [498, 6], GIRO = 0.212;
  const gira = (x, y, ab) => { const a = -GIRO * ab, c = Math.cos(a), s = Math.sin(a), dx = x - ATM[0], dy = y - ATM[1]; return [ATM[0] + c * dx - s * dy, ATM[1] + s * dx + c * dy]; };
  const desgira = (x, y, ab) => gira(x, y, -ab);
  const naMand = (f, ab) => { const a = GIRO * ab, c = Math.cos(a), s = Math.sin(a); return (x, y) => { const dx = x - ATM[0], dy = y - ATM[1]; return f(ATM[0] + c * dx - s * dy, ATM[1] + s * dx + c * dy); }; };
  // desenha fn() em coordenadas da mandíbula fechada
  const mandibula = (T, ab, fn) => T.em(ATM[0], ATM[1], -GIRO * ab, 1, 1, () => T.em(-ATM[0], -ATM[1], 0, 1, 1, fn));

  // os dentes da bochecha: x de cada um; em cima a face de fora e, embaixo dela, a mesa que mastiga
  const MX = 152, MW = 31, MOL = (i) => [MX + i * MW, MX + (i + 1) * MW - 1];
  const L = { sGeng: 62, sBorda: 89, sMesa: 99, iMesa: 91, iBorda: 101, iGeng: 129, oclusal: 90 };
  // os incisivos de lado: os 3 do lado de cá, e a beirinha do vizinho, virando o arco
  const INC = [[21, 8], [30, 12.5], [43.5, 14.5], [59, 15.5]];

  function denteLadoCima(T, i, e) {
    const DT = e.brilho >= 1 ? BRANCO : DENTE, [a, b] = MOL(i), m = (a + b) / 2, g = L.sGeng + (i % 2 ? 0 : 1);
    // a mesa, vista um pouco por baixo: relevo de esmalte
    pinta(T, [[a + 1.5, L.sBorda - 3], [b - 1.5, L.sBorda - 3], [b - 2, L.sMesa - 1], [a + 2, L.sMesa - 1]], 1.5, e.brilho >= 1 ? MESA_B : MESA, { R: 5, linha: DENTE_L, id: 2, luz: -0.1 });
    T.traco([[a + 4, L.sMesa - 3.4], [a + 8, L.sMesa - 6], [m - 2, L.sMesa - 2.6], [m + 3, L.sMesa - 6], [b - 8, L.sMesa - 2.6], [b - 4, L.sMesa - 5.4]], 1.5, '#fff3cf', { so: 2 });
    // a face de fora, com as duas cristas de cima a baixo
    pinta(T, [[a + 2.5, g], [b - 2.5, g], [b - 1.5, L.sBorda - 1.6], [a + 1.5, L.sBorda - 1.6]], 1.8, DT, { R: 7, linha: DENTE_L, id: 1 });
    for (const x of [a + 6, m + 1.5]) { T.traco([[x, g + 2], [x, L.sBorda - 2]], 3, DT[3], { so: 1 }); T.traco([[x + 4, g + 3], [x + 4, L.sBorda - 1]], 2, DT[0], { so: 1 }); }
    // as pontas afiadas, penduradas no lado da bochecha
    const p = e.ponta || 0;
    if (p > 0.02) for (const x of [a + 7, m + 7]) pinta(T, [[x - 6, L.sBorda - 2], [x + 6, L.sBorda - 2], [x + 0.6, L.sBorda + 13 * p]], 0.4, DENTE, { R: 5, linha: '#5b3d1a', luz: 0.12 });
    const k = e.gancho || 0; // o gancho: a frente do primeiro dente cresce para baixo, como um bico
    if (k > 0.02) pinta(T, [[a + 0.5, L.sBorda - 5], [a + 15, L.sBorda - 2], [a + 5, L.sBorda + 12 * k], [a - 3.5 * k, L.sBorda + 20 * k]], 1, DENTE, { R: 6, linha: '#5b3d1a', luz: 0.05 });
  }
  function denteLadoBaixo(T, i, e) {
    const DT = e.brilho >= 1 ? BRANCO : DENTE, [a, b] = MOL(i), m = (a + b) / 2, g = L.iGeng - (i % 2 ? 0 : 1), p = e.ponta || 0;
    // as pontas ficam do lado de DENTRO: aparecem atrás da mesa, encostando na língua
    if (p > 0.02) for (const x of [a + 8, m + 8]) pinta(T, [[x - 6, L.iMesa + 2], [x + 6, L.iMesa + 2], [x - 0.6, L.iMesa - 13 * p]], 0.4, DENTE, { R: 5, linha: '#5b3d1a', luz: 0.12 });
    pinta(T, [[a + 2, L.iMesa + 1], [b - 2, L.iMesa + 1], [b - 1.5, L.iBorda + 3], [a + 1.5, L.iBorda + 3]], 1.5, e.brilho >= 1 ? MESA_B : MESA, { R: 5, linha: DENTE_L, id: 2, luz: 0.15 });
    T.traco([[a + 4, L.iMesa + 6], [a + 9, L.iMesa + 3], [m - 2, L.iMesa + 7], [m + 4, L.iMesa + 3.4], [b - 8, L.iMesa + 7], [b - 4, L.iMesa + 4]], 1.5, '#fff8de', { so: 2 });
    pinta(T, [[a + 1.5, L.iBorda + 1.6], [b - 1.5, L.iBorda + 1.6], [b - 2.5, g], [a + 2.5, g]], 1.8, DT, { R: 7, linha: DENTE_L, id: 1 });
    for (const x of [a + 8, b - 8]) T.traco([[x, L.iBorda + 3], [x, g - 2]], 2.6, DT[3], { so: 1 });
    T.traco([[m, L.iBorda + 4], [m, g - 2]], 2, DT[0], { so: 1 });
  }
  // um incisivo de lado: mais largo na ponta, com o sulco, inclinado para a frente
  function incisivoLado(T, i, cima) {
    const [x, w] = INC[i], raso = [3, 1, 0, 2][i];
    const P = cima ? [[x + 4, 50 + raso], [x + w + 1.5, 50 + raso], [x + w, 88.5], [x + 0.8, 88.5]] : [[x + 0.8, 91.5], [x + w, 91.5], [x + w + 2, 121 - raso], [x + 5, 121 - raso]];
    pinta(T, P, 1.4, DENTE, { R: 6, linha: DENTE_L, id: 1, luz: i === 0 ? -0.2 : 0 });
    if (!i) return;
    const q = x + w * 0.62, r = x + w * 0.32;
    T.traco(cima ? [[q + 2, 56], [q, 82]] : [[q, 97], [q + 2.4, 114]], 1.5, DENTE[0], { so: 1 });
    T.traco(cima ? [[r + 1.4, 57], [r, 84]] : [[r, 96], [r + 1.6, 114]], 2, DENTE[3], { so: 1 });
  }
  function loboLado(T) { pinta(T, [[142.5, 71], [148, 71], [147, 80], [144, 82]], 1.6, DENTE, { R: 4, linha: DENTE_L, luz: 0.1 }); }

  // a gengiva de cima e a de baixo: do arco dos incisivos até o fundo, com a barra (o diastema) lisa e cheinha
  function gengCima(T) {
    const f = F.une(8, F.fio(curva([[30, 47], [50, 45], [74, 52], [96, 64], [120, 67], [146, 64], [190, 60], [260, 59], [352, 60]], 3), 8, 10), F.tubo(88, 64, 146, 67, 10.5, 9), F.tubo(84, 52, 360, 52, 10, 10));
    T.forma(rapida(f, [12, 22, 384, 92]), [12, 22, 384, 92], GENG, { R: 11, linha: '#8e3449', id: 4, luz: -0.04 });
    T.traco([[92, 62], [118, 64.5], [140, 62]], 2, GENG[3], { so: 4 });
    for (let i = 0; i < 6; i++) { const [a, b] = MOL(i); T.el((a + b) / 2, L.sGeng - 1, 10, 4, GENG[2], { so: 4 }); }
  }
  function gengBaixo(T) {
    const f = F.une(8, F.fio(curva([[32, 124], [52, 126], [74, 121], [96, 113], [122, 113], [148, 122], [190, 130], [260, 131], [360, 130]], 3), 8, 10), F.tubo(92, 113, 140, 117, 8.5, 9));
    T.forma(rapida(f, [12, 92, 380, 152]), [12, 92, 380, 152], GENG, { R: 11, linha: '#8e3449', id: 4, luz: -0.06 });
    T.traco([[94, 107.5], [118, 107.5], [136, 111]], 2, GENG[3], { so: 4 });
    for (let i = 0; i < 6; i++) { const [a, b] = MOL(i); T.el((a + b) / 2, L.iGeng + 2, 10, 4, GENG[2], { so: 4 }); }
  }
  // o interior: escurece em degraus até a garganta; o palato é o teto, com as pregas
  function interiorLado(T, ab) {
    // a frente da boca é aberta: dali se vê o beiço do outro lado, em arco, e a parede da sala
    const q = (x, y) => gira(x, y, ab), g = q(70, 116), arco = curva([[70, 62], [mix(82, 96, ab), mix(80, 88, ab)], [mix(84, 112, ab), (70 + g[1]) / 2 + 4], [mix(84, 104, ab) , g[1] - 18 * ab], [g[0] + 4, g[1] + 6]], 6);
    pinta(T, arco.concat([q(180, 126), q(372, 132), [384, 60], [180, 56]]), 2, FUNDO[0], { id: 5 });
    T.forma(F.fio(arco, 5, 5), caixaDe(arco, 8), LABIO_IN, { R: 5, linha: '#7a2c40', luz: -0.22 });
    for (const [c, rx, ry] of [[FUNDO[1], 250, 62], [FUNDO[2], 170, 44], [FUNDO[3], 92, 30]]) T.el(372, 92 + 16 * ab, rx, ry, c, { so: 5 });
    const P = [[58, 72], [110, 74], [200, 88], [350, 90], [350, 104], [250, 108], [150, 107], [92, 100], [60, 88], [58, 72]];
    pinta(T, curva(P, 4), 1, PALATO, { R: 12, so: 5, id: 6, luz: -0.18 });
    for (let i = 0; i < 12; i++) { const x = 78 + i * 22 - i * i * 0.2; T.traco([[x, 72], [x + 5, 92], [x + 1, 112]], 2.2, PALATO[0], { so: 6 }); T.traco([[x + 3, 72], [x + 8, 92], [x + 4, 112]], 1.4, PALATO[2], { so: 6 }); }
    T.el(380, 98, 110, 26, FUNDO[2], { so: 6 }); T.el(390, 98, 70, 22, FUNDO[3], { so: 6 });
  }
  // a língua: grande, mole, deitada atrás dos dentes de baixo, com a ponta descansando na barra
  function linguaLado(T, s) {
    const f = F.une(12, F.fio(curva([[78, 108 - s], [104, 99 - s * 1.4], [150, 93 - s], [220, 90 - s * 0.6], [300, 91], [372, 94]], 3), 10.5, 19), F.tubo(120, 104, 340, 106, 12, 17));
    T.forma(rapida(f, [56, 50, 400, 136]), [56, 50, 400, 136], LINGUA, { R: 15, linha: '#8e2f49', id: 7 });
    T.traco(curva([[92, 101 - s], [130, 89 - s], [190, 81 - s * 0.6], [280, 80]], 4), 2.2, LINGUA[3], { so: 7 });
    T.el(384, 94, 92, 26, '#a53f58', { so: 7 }); T.el(392, 94, 56, 24, '#742540', { so: 7 });
    for (let i = 0; i < 9; i++) { const x = 104 + i * 19; T.el(x, 92 - (i % 2) * 3 - i * 0.5 - s * 0.8, 1.6, 1.1, LINGUA[0], { so: 7 }); }
  }

  /* ---------------- a pele: crânio fixo + mandíbula girada, menos a abertura dos lábios */
  const CRANIO = F.une(26, F.tubo(440, 20, 92, 36, 84, 30), F.el(54, 40, 37, 31), F.el(400, 80, 70, 96));
  const LABIO = F.une(10, F.el(44, 66, 25, 19), F.tubo(60, 70, 110, 78, 15, 12)); // o beiço de cima, que cobre os incisivos
  const MAND = F.une(22, F.tubo(440, 118, 92, 112, 62, 23), F.el(57, 123, 31, 16), F.el(410, 110, 64, 78));
  const BEICO = F.une(8, F.el(52, 102, 23, 13), F.tubo(66, 104, 116, 106, 12, 12)); // o beiço de baixo
  // o contorno da abertura: em cima no crânio, embaixo na mandíbula; o canto da boca recua conforme abre
  function abertura(ab) {
    const k = macio(lim(ab * 1.15, 0, 1)), xc = mix(98, 360, lim(Math.pow(ab, 0.8), 0, 1)), topo = [], chao = [], n = 30;
    const yT = (x) => mix(88, x < 90 ? mix(47, 50, x / 90) : 50 + (x - 90) * 0.008, k), yB = (x) => mix(90, x < 84 ? mix(122, 124, x / 84) : 124 + (x - 84) * 0.045, k);
    for (let i = 0; i <= n; i++) { const x = mix(-12, xc, Math.sin((i / n) * Math.PI / 2)), f = Math.pow(lim((xc - x) / (20 + 26 * ab), 0, 1), 0.5); topo.push([x, mix(90, yT(x), f)]); chao.push(gira(x, mix(90, yB(x), f), ab)); }
    return topo.concat(chao.reverse());
  }
  function peleLado(T, quem, ab) {
    const C = Cav.PELAGENS[quem], solto = 1 - lim(ab * 2.2, 0, 1);
    // os beiços encolhem enquanto a boca abre (a pele dobra para trás)
    const bc = (x, y) => LABIO(x, y) + (1 - solto) * 13, bb = (x, y) => BEICO(x, y) + (1 - solto) * 6;
    const meio = [gira(122, 90, ab / 2), gira(420, 92, ab / 2)], boch = F.tubo(...meio[0], ...meio[1], 25, 78); // a bochecha, entre os dois ossos
    const liso = malha(F.une(14, F.une(8, CRANIO, bc), naMand(F.une(8, MAND, bb), ab), boch), -6, -172, 406, 322); let f = liso, A = null;
    if (ab > 0.01) { A = malha(poli(abertura(ab)), -16, 30, 404, 262); f = F.corta(liso, A); f.liso = liso; }
    T.forma(f, [-4, -170, 404, 320], C.pelo, { R: 46, linha: C.linha, id: 1, luz: 0.02 });
    // a pele macia da ponta: em cima e embaixo
    T.forma(F.une(10, F.el(40, 50, 46, 44), F.tubo(60, 74, 104, 80, 14, 9)), [-12, 0, 118, 100], C.focinho, { so: 1, tinge: true });
    T.forma(naMand(F.une(8, F.el(54, 120, 40, 28), F.tubo(70, 108, 104, 106, 12, 8)), ab), [0, 70, 140, 250], C.focinho, { so: 1, tinge: true });
    if (quem === 'trovao') T.forma(F.tubo(40, -2, 400, -70, 16, 22), [0, -170, 400, 26], C.marca, { so: 1, tinge: true });
    // a borda dos lábios e a bochecha afastada, virada para fora: rosada e úmida
    if (A) {
      const fora = (x, y) => Math.max(A(x, y) - 5.2, -A(x, y) - 2, liso(x, y));
      fora.liso = (x, y) => Math.abs(A(x, y) - 1.8) - 4;
      T.forma(fora, [-6, 30, 372, 250], LABIO_IN, { R: 4, linha: '#7a2c40', so: 1 });
    } else T.traco(curva([[19, 84], [40, 89], [64, 87], [88, 90], [101, 87]], 4), 2.4, C.contorno, { so: 1 });
    // a narina: grande, em vírgula, com a dobra de cima
    const V = F.une(5, F.el(39, 37, 7.5, 12, 0.35), F.tubo(43, 28, 56, 31, 4.2, 1.6));
    T.forma((x, y) => V(x, y) - 3, [20, 12, 70, 60], C.focinho[0], { so: 1 }); T.forma(V, [24, 14, 66, 58], '#2a1420', { so: 1 });
    T.traco(curva([[31, 25], [44, 17], [60, 20], [67, 29]], 4), 2.4, C.focinho[3], { so: 1 });
    for (const [x, y] of [[24, 60], [33, 66], [44, 64], [56, 68], [66, 60]]) if (!A || A(x, y) > 6) { const [a, b] = T.onde(x, y); T.ponto(a, b, C.focinho[0]); }
    for (const [x, y] of [[58, 124], [68, 127], [78, 124]]) { const [a, b] = T.onde(...gira(x, y, ab)); T.ponto(a, b, C.focinho[0]); }
    // o osso da face: só uma luz suave
    T.traco(curva([[330, 14], [290, 18], [240, 25], [206, 27]], 5), 3.4, C.pelo[3], { so: 1 });
  }

  /* ---------------- o cabresto e o abre-boca: a placa em cada arco de incisivos, os braços por fora e a catraca */
  const DOBRA = [385, 110];
  function tirasLado(T, quem) {
    const K = Cav.PELAGENS[quem].cabresto, f = (P, r) => T.forma(F.fio(curva(P, 5), r, r), caixaDe(P, 20), K, { R: 5, linha: K[0] });
    f([[181, -1], [184, 14], [180, 41]], 5.5); f([[393, -56], [390, -20], [384, 40], DOBRA], 6); f([DOBRA, [391, 150], [393, 176]], 6); // (só em cima da pele)
    for (const y of [4, 12, 20, 28]) T.el(181.5, y, 1.1, 1.1, K[0]);
    T.forma(F.corta(Cav.caixa(171, 30, 19, 14, 3), Cav.caixa(175, 34, 11, 6, 1.5)), [168, 27, 194, 48], OURO, { R: 4, linha: '#6a4410' });
  }
  const bracoC = () => curva([[66, 90], [84, 72], [104, 45], [150, 40], [260, 42], [340, 54], DOBRA], 5);
  const bracoB = (ab) => curva([[72, 95], [92, 116], [112, 138], [160, 146], [250, 150]].map(([x, y]) => gira(x, y, ab)).concat([[mix(340, 362, ab), mix(146, 180, ab)], DOBRA]), 5);
  function ferroLado(T, ab, giro) {
    const tubo = (P) => T.forma(rapida(F.fio(P, 4.4, 4.4), caixaDe(P, 8)), caixaDe(P, 8), ACO, { R: 5, linha: ACO_L });
    T.em(DOBRA[0], DOBRA[1], giro || 0, 1, 1, () => T.em(-DOBRA[0], -DOBRA[1], 0, 1, 1, () => {
      tubo(bracoB(ab)); tubo(bracoC());
      // as placas: uma calha de aço com borracha, onde os incisivos encostam
      pinta(T, [[17, 86], [78, 86], [78, 93], [17, 93]], 2.4, ACO, { R: 5, linha: ACO_L }); pinta(T, [[20, 85], [75, 85], [75, 87], [20, 87]], 1.2, '#3a4450');
      mandibula(T, ab, () => { pinta(T, [[18, 89], [80, 89], [80, 96], [18, 96]], 2.4, ACO, { R: 5, linha: ACO_L }); pinta(T, [[21, 95], [77, 95], [77, 97], [21, 97]], 1.2, '#3a4450'); });
      catraca(T, DOBRA[0], DOBRA[1], ab);
    }));
  }
  // a roda dentada: cada clique gira um dente
  function catraca(T, x, y, ab) {
    for (let i = 0; i < 12; i++) { const a = ab * 2.4 + (i / 12) * Math.PI * 2; T.forma(F.tubo(x + Math.cos(a) * 11, y + Math.sin(a) * 11, x + Math.cos(a + 0.12) * 15.5, y + Math.sin(a + 0.12) * 15.5, 2.6, 1.2), [x - 20, y - 20, x + 20, y + 20], ACO, { R: 3, linha: ACO_L }); }
    T.el(x, y, 12.5, 12.5, ACO, { R: 10, linha: ACO_L }); T.el(x, y, 6.5, 6.5, '#566b78'); T.el(x, y, 4, 4, OURO, { R: 4, linha: '#6a4410' });
  }

  /* ================================================================ DE FRENTE: a boca é um túnel, projetado em perspectiva */
  const CAM = { x: 200, y: 124, f: 268, z: 150, alt: 33 }, ATMF = [-34, 236], GIROF = 0.315;
  const proj = (X, Y, Z) => { const s = CAM.f / (Z + CAM.z); return [CAM.x + X * s, CAM.y + (Y - CAM.alt) * s]; };
  // um ponto da mandíbula (Y e Z com a boca fechada)
  const projM = (X, Y, Z, ab) => { const a = GIROF * ab, c = Math.cos(a), s = Math.sin(a), dy = Y - ATMF[0], dz = Z - ATMF[1]; return proj(X, ATMF[0] + c * dy - s * dz, ATMF[1] + s * dy + c * dz); };
  // o arco dos incisivos e as fileiras (largura, altura e profundidade)
  const incF = (i) => { const a = (i - 2.5) * 0.33; return { x: Math.sin(a) * 33, z: (1 - Math.cos(a)) * 30, a }; };
  const molF = (i) => { const z0 = 74 + i * 16.5; return { z0, z1: z0 + 15.8, dentro: 33 - i * 0.7, fora: 47 - i * 1.1 }; };

  function incisivoFrente(T, i, cima, ab) {
    const P = (X, Y, Z) => (cima ? proj(X, Y, Z) : projM(X, Y, Z, ab)), s = cima ? -1 : 1, q = incF(i), w = 5.6 * Math.cos(q.a * 0.75), b = cima ? 0 : 1;
    pinta(T, [P(q.x - w * 0.82, b + 17 * s, q.z), P(q.x + w * 0.82, b + 17 * s, q.z), P(q.x + w * 1.02, b + 0.6 * s, q.z), P(q.x - w * 1.02, b + 0.6 * s, q.z)], 1.2, DENTE, { R: 8, linha: DENTE_L, id: 1 });
    T.traco([P(q.x + w * 0.16, b + 14 * s, q.z), P(q.x + w * 0.2, b + 4 * s, q.z)], 1.7, DENTE[0], { so: 1 }); T.traco([P(q.x - w * 0.4, b + 14 * s, q.z), P(q.x - w * 0.44, b + 3 * s, q.z)], 2.2, DENTE[3], { so: 1 });
  }
  // um dente do fundo: a face de dentro, a mesa e (no primeiro) a face da frente
  function molarFrente(T, i, lado, cima, ab, e) {
    const m = molF(i), P = (X, Y, Z) => (cima ? proj(lado * X, Y, Z) : projM(lado * X, Y, Z, ab)), g = cima ? -13 : 13, p = e.ponta || 0;
    pinta(T, [P(m.dentro, g, m.z0), P(m.dentro, g, m.z1), P(m.dentro, 0, m.z1), P(m.dentro, 0, m.z0)], 0.5, [DENTE[0], DENTE[0], '#d8c083', DENTE[1]], { R: 5, linha: DENTE_L });
    pinta(T, [P(m.dentro, 0, m.z0), P(m.fora, 0, m.z0), P(m.fora, 0, m.z1), P(m.dentro, 0, m.z1)], 0.5, e.brilho >= 1 ? MESA_B : MESA, { R: 5, linha: DENTE_L, id: 2, luz: cima ? -0.15 : 0.1 });
    T.traco([P(m.dentro + 3, 0, m.z0 + 3), P(m.dentro + 6, 0, m.z1 - 3), P(m.dentro + 9, 0, m.z0 + 3), P(m.fora - 3, 0, m.z1 - 3)], 1.3, '#fff3cf', { so: 2 });
    if (i === 0) {
      pinta(T, [P(m.dentro, g, m.z0), P(m.fora, g, m.z0), P(m.fora, 0, m.z0), P(m.dentro, 0, m.z0)], 1, DENTE, { R: 7, linha: DENTE_L, id: 1 });
      T.traco([P(m.dentro + 5, g * 0.85, m.z0), P(m.dentro + 5, g * 0.15, m.z0)], 2, DENTE[3], { so: 1 }); T.traco([P(m.fora - 4, g * 0.85, m.z0), P(m.fora - 4, g * 0.15, m.z0)], 1.6, DENTE[0], { so: 1 });
    }
    // as pontas: em cima, do lado de fora; embaixo, do lado de dentro
    if (p > 0.02) { const X = cima ? m.fora - 1 : m.dentro + 1, d = cima ? 1 : -1; pinta(T, [P(X, 0, m.z0 + 2), P(X, 0, m.z1 - 2), P(X, d * 9 * p, (m.z0 + m.z1) / 2)], 0.5, DENTE, { R: 4, linha: '#5b3d1a', luz: 0.15 }); }
  }
  function interiorFrente(T, ab) {
    const M = (X, Y, Z) => projM(X, Y, Z, ab), fim = molF(5).z1 + 6;
    pinta(T, aberturaF(ab), 3, FUNDO[0]);
    // o túnel escurece em degraus
    for (const [Z, k, c] of [[30, 1.02, FUNDO[0]], [78, 1.06, FUNDO[0]], [112, 1, FUNDO[1]], [150, 0.92, FUNDO[2]], [fim, 0.8, FUNDO[3]]]) pinta(T, [proj(-52 * k, -16, Z), proj(52 * k, -16, Z), M(52 * k, 16, Z), M(-52 * k, 16, Z)], 5, c);
    // o palato: o teto, do arco dos incisivos até o fundo, com as pregas
    pinta(T, [proj(-24, -3, 12), proj(0, -7, 4), proj(24, -3, 12), proj(31, -10, 70), proj(31, -11, fim), proj(-31, -11, fim), proj(-31, -10, 70)], 2, PALATO, { R: 20, id: 6, luz: -0.1 });
    for (let i = 0; i < 12; i++) {
      const z = 18 + i * 12 + i * i * 0.3, a = 25 + Math.min(6, i), prega = (dy, dz) => [proj(-a, -6 + dy, z + 6 + dz), proj(-a * 0.4, -10 + dy, z + dz), proj(0, -8 + dy, z + 4 + dz), proj(a * 0.4, -10 + dy, z + dz), proj(a, -6 + dy, z + 6 + dz)];
      T.traco(prega(0, 0), Math.max(1, 2.6 - i * 0.14), PALATO[0], { so: 6 }); T.traco(prega(1, 2.2), 1.1, PALATO[2], { so: 6 });
    }
    const [gx, gy] = proj(0, -2, fim); T.el(gx, gy + 8, 40, 20, FUNDO[2], { so: 6 }); T.el(gx, gy + 10, 30, 15, FUNDO[3], { so: 6 });
  }
  // a gengiva: o arco dos incisivos e, dos dois lados, a barra lisa até o primeiro dente do fundo
  function gengFrente(T, cima, ab) {
    const P = (X, Y, Z) => (cima ? proj(X, Y, Z) : projM(X, Y, Z, ab)), s = cima ? -1 : 1, id = cima ? 4 : 5, A = [];
    for (const l of [-1, 1]) {
      const F0 = [P(l * 40, 13 * s, 190), P(l * 41, 13 * s, 130), P(l * 42, 13.5 * s, 78)], B = [P(l * 42, 12 * s, 76), P(l * 36, 11 * s, 50), P(l * 29, 11 * s, 24), P(l * 25, 13 * s, 8)];
      T.forma(F.fio(F0, 8, 12), caixaDe(F0, 16), GENG, { R: 8, linha: '#8e3449', luz: -0.12 });
      T.forma(F.fio(curva(B, 4), 10, 11), caixaDe(B, 18), GENG, { R: 9, linha: '#8e3449', id }); T.traco(curva(B.map(([x, y]) => [x - l * 3, y - s * 4]), 4), 2, GENG[3], { so: id });
    }
    for (let i = 0; i <= 10; i++) { const q = incF(i * 0.6 - 0.5); A.push(P(q.x * 1.02, 19 * s, q.z)); }
    T.forma(F.fio(A, 9.5, 9.5), caixaDe(A, 14), GENG, { R: 9, linha: '#8e3449', id });
  }
  function linguaFrente(T, ab, s) {
    const M = (X, Y, Z) => projM(X, Y, Z, ab), pt = M(0, -2 - s * 0.6, 38), me = M(0, -9 - s, 82), fu = M(0, -8, 160);
    const f = F.une(14, F.el(pt[0], pt[1] + 3, 37, 15), F.el(me[0], me[1] + 5, 36, 18), F.tubo(me[0], me[1], fu[0], fu[1] + 6, 30, 19));
    T.forma(f, [130, 40, 270, 250], LINGUA, { R: 20, linha: '#8e2f49', id: 7 });
    T.el(fu[0], fu[1] - 12, 46, 15, '#a53f58', { so: 7 }); T.el(fu[0], fu[1] - 15, 40, 12, '#742540', { so: 7 });
    T.traco(curva([[fu[0], fu[1] + 14], [me[0] + 1, me[1] + 4], [pt[0], pt[1] + 8]], 5), 2.4, LINGUA[0], { so: 7 });
    for (let i = 0; i < 10; i++) { const x = pt[0] + ((i * 37) % 52) - 26, y = mix(me[1] - 4, pt[1] + 10, ((i * 7) % 10) / 10); T.el(x, y, 1.5, 1.1, LINGUA[i % 3 ? 0 : 3], { so: 7 }); }
  }
  const NARIZ = F.une(20, F.tubo(200, -190, 200, -24, 112, 76), F.el(158, 22, 46, 36), F.el(242, 22, 46, 36));
  function aberturaF(ab) {
    const k = macio(lim(ab * 1.2, 0, 1)), t = mix(68, 31, k), b = projM(0, 21, 4, ab)[1], w = mix(40, 84, k), y0 = mix(70, b, lim(ab * 3, 0, 1)), P = [];
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 0.72; P.push([200 + Math.sign(c) * Math.pow(Math.abs(c), e) * w, (t + y0) / 2 + Math.sign(s) * Math.pow(Math.abs(s), e) * ((y0 - t) / 2)]); }
    return P;
  }
  function peleFrente(T, quem, ab) {
    const C = Cav.PELAGENS[quem], cy = projM(0, 26, 4, ab)[1], k = macio(lim(ab * 1.2, 0, 1)), A = ab > 0.01 ? malha(poli(aberturaF(ab)), 88, 8, 312, 258) : null;
    const beico = F.une(14, F.el(180, 48, 40, 25 - k * 8), F.el(220, 48, 40, 25 - k * 8)), queixo = F.une(14, F.el(200, cy - 4, 58 + 14 * k, 23), F.el(200, cy + 8, 40, 18));
    const lados = F.une(10, F.tubo(124 - 14 * k, 34, 140 - 22 * k, cy - 18, 24, 22), F.tubo(276 + 14 * k, 34, 260 + 22 * k, cy - 18, 24, 22));
    const tudo = malha(F.une(16, F.une(12, NARIZ, beico), queixo, lados, F.el(200, (56 + cy) / 2, 66, (cy - 40) / 2)), 58, -172, 342, 264); let f = tudo;
    if (A) { f = F.corta(tudo, A); f.liso = tudo; }
    T.forma(f, [60, -170, 340, 262], C.pelo, { R: 30, linha: C.linha, id: 1 });
    T.forma(F.une(12, F.el(160, 26, 50, 40), F.el(240, 26, 50, 40), F.el(200, 48, 62, 28)), [90, -20, 310, 84], C.focinho, { so: 1, tinge: true });
    T.forma(F.el(200, cy + 2, 66 + 14 * k, 26), [100, cy - 30, 300, cy + 34], C.focinho, { so: 1, tinge: true });
    if (k < 0.5) T.forma(F.el(200, (56 + cy) / 2, 62, 30), [120, 30, 280, cy + 10], C.focinho, { so: 1, tinge: true });
    if (quem === 'trovao') T.forma(F.une(6, F.tubo(200, -190, 200, 2, 22, 17), F.el(200, 8, 17, 17)), [160, -170, 240, 30], C.marca, { so: 1, tinge: true });
    if (A) { const anel = (x, y) => Math.max(A(x, y) - 5.4, -A(x, y) - 2); anel.liso = (x, y) => Math.abs(A(x, y) - 1.8) - 4; T.forma(anel, [90, 10, 310, 256], LABIO_IN, { R: 4, linha: '#7a2c40', so: 1 }); } else { T.traco(curva([[146, 66], [172, 71], [200, 66], [228, 71], [254, 66]], 5), 2.6, C.contorno, { so: 1 }); T.traco([[200, 44], [200, 64]], 1.8, C.focinho[0], { so: 1 }); }
    for (const s of [-1, 1]) {
      const x = 200 + s * 43, V = F.une(8, F.el(x, 8, 11, 14, s * 0.5), F.tubo(x - s * 3, 18, x - s * 14, 20, 4.6, 2));
      T.forma((a, b) => V(a, b) - 3.6, [x - 34, -20, x + 34, 40], C.focinho[0], { so: 1 }); T.forma(V, [x - 30, -16, x + 30, 36], '#2a1420', { so: 1 });
      for (const [a, b] of [[60, 34], [50, 42], [66, 24]]) if (!A || A(200 + s * a, b) > 7) { const [p, q] = T.onde(200 + s * a, b); T.ponto(p, q, C.focinho[0]); }
    }
  }
  function ferroFrente(T, ab, giro) {
    const a = proj(0, 0, -2)[1], b = projM(0, 1, -2, ab)[1], m = (a + b) / 2, q = Math.min(26, (b - a) * 0.22);
    T.em(200, m, giro || 0, 1, 1, () => T.em(-200, -m, 0, 1, 1, () => {
      for (const s of [-1, 1]) {
        const X = (v) => 200 + s * v;
        for (const P of [[[X(52), a + 1], [X(86), a + 4], [X(108), m - q], [X(112), m]], [[X(52), b - 1], [X(86), b - 4], [X(108), m + q], [X(112), m]]]) T.forma(F.fio(curva(P, 5), 4.6, 4.6), caixaDe(P, 10), ACO, { R: 5, linha: ACO_L });
        T.em(X(112), m, 0, 0.8, 0.8, () => catraca(T, 0, 0, ab));
      }
      for (const [y, d] of [[a, 1], [b, -1]]) { const P = [[-56, d * -3], [-30, d], [0, d * 2.4], [30, d], [56, d * -3]].map(([x, q]) => [200 + x, y + q]); T.forma(F.fio(curva(P, 4), 4.8, 4.8), caixaDe(P, 10), ACO, { R: 5, linha: ACO_L }); T.traco(curva(P.map(([x, q]) => [x, q - d * 3]), 4), 1.6, '#3a4450'); }
    }));
  }

  /* ================================================================ o fundo: as tábuas da clínica de grandes animais */
  function parede(T) {
    for (let y = -168, i = 0; y < ALT + 96; y += 24, i++) {
      T.forma(() => -9, [-60, y, LARG + 60, y + 22], i % 2 ? '#4f9690' : '#5aa39b');
      T.traco([[-60, y + 0.8], [LARG + 60, y + 0.8]], 1.4, '#78bcb1'); T.traco([[-60, y + 23.4], [LARG + 60, y + 23.4]], 1.2, '#357570');
      for (let k = 0; k < 4; k++) { const x = ((i * 137 + k * 113) % 420) - 10; T.traco([[x, y + 8 + (k % 3) * 4], [x + 26, y + 8 + (k % 3) * 4]], 1.2, i % 2 ? '#448882' : '#4f9690'); }
    }
  }

  /* ================================================================ A BOCA: as camadas, guardadas por passo de abertura */
  const PASSOS = 16, arred = (ab) => Math.round(lim(ab, 0, 1) * PASSOS) / PASSOS, SEIS = [0, 1, 2, 3, 4, 5];
  const NADA = {}, nd = (o) => Math.round((o.ponta || 0) * 12) + ',' + Math.round((o.gancho || 0) * 12) + (o.brilho >= 1 ? 'b' : '');

  class Boca {
    constructor(quem, w, h, cam) { Object.assign(this, { quem, w, h, cam }); this.c = new Map(); this.max = 150; }
    // guarda no máximo n quadros (depois que a boca abriu, os do caminho não fazem mais falta)
    enxuga(n) { this.max = n; while (this.c.size > n) this.c.delete(this.c.keys().next().value); }
    // pinta uma camada do tamanho da cena. d: espelha (o lado direito)
    tela(d, fazer, contorno) {
      const { Z, ox, oy } = this.cam, T = new Tinta(this.w, this.h);
      T.em((d ? LARG - ox : -ox) * Z, -oy * Z, 0, d ? -Z : Z, Z, () => fazer(T));
      if (contorno) T.contorno(contorno);
      return T;
    }
    camada(ch, d, fazer, contorno) {
      ch += d ? 'D' : '';
      let c = this.c.get(ch);
      if (c) { this.c.delete(ch); this.c.set(ch, c); return c; } // (o usado há mais tempo é o primeiro a sair)
      c = this.tela(d, fazer, contorno).canvas();
      if (this.c.size >= this.max) this.c.delete(this.c.keys().next().value);
      this.c.set(ch, c); return c;
    }
    // a lista de camadas, de trás para a frente: [chave, fazer, contorno]
    lista(e) {
      const ab = arred(e.ab), q = this.quem, k = '|' + ab, D = (id) => (e.dentes && e.dentes[id]) || NADA, s = Math.round((e.lingua || 0) * 2) / 2, gi = Math.round((e.giro || 0) * 16) / 16, out = [], v = e.vista;
      if (v === 'F') {
        if (ab > 0.01) {
          out.push(['Fint' + k, (T) => interiorFrente(T, ab)], ['Flin' + k + '|' + s, (T) => linguaFrente(T, ab, s)]);
          out.push(['Fden' + k + ['Es', 'Ei', 'Ds', 'Di'].map((a) => SEIS.map((i) => nd(D(a + i))).join()).join('|'), (T) => {
            for (const c of [true, false]) { gengFrente(T, c, ab); for (let i = 5; i >= 0; i--) for (const l of [-1, 1]) molarFrente(T, i, l, c, ab, D((l < 0 ? 'D' : 'E') + (c ? 's' : 'i') + i)); }
            for (const c of [true, false]) for (const i of [0, 5, 1, 4, 2, 3]) incisivoFrente(T, i, c, ab);
          }]);
        }
        out.push(['Fpele' + k, (T) => peleFrente(T, q, ab), Cav.PELAGENS[q].contorno]);
        if (e.ferro) out.push(['Ffer' + k + '|' + gi, (T) => ferroFrente(T, ab, gi)]);
        return out;
      }
      if (ab > 0.01) {
        out.push(['int' + k, (T) => interiorLado(T, ab)], ['lin' + k + '|' + s, (T) => mandibula(T, ab, () => linguaLado(T, s))]);
        out.push(['bai' + k + v + SEIS.map((i) => nd(D(v + 'i' + i))).join('|'), (T) => mandibula(T, ab, () => { gengBaixo(T); for (let i = 5; i >= 0; i--) denteLadoBaixo(T, i, D(v + 'i' + i)); for (let i = 0; i < 4; i++) incisivoLado(T, i, false); })]);
        out.push(['cim' + v + (D(v + 'lobo').fora ? 0 : 1) + SEIS.map((i) => nd(D(v + 's' + i))).join('|'), (T) => { gengCima(T); if (!D(v + 'lobo').fora) loboLado(T); for (let i = 5; i >= 0; i--) denteLadoCima(T, i, D(v + 's' + i)); for (let i = 0; i < 4; i++) incisivoLado(T, i, true); }]);
      }
      out.push(['pele' + k, (T) => peleLado(T, q, ab), Cav.PELAGENS[q].contorno], ['tiras', (T) => tirasLado(T, q)]);
      if (e.ferro) out.push(['fer' + k + '|' + gi, (T) => ferroLado(T, ab, gi)]);
      return out;
    }
    // este quadro já está todo pintado?
    tem(e) { const d = e.vista === 'D' ? 'D' : ''; return this.lista(e).every((c) => this.c.has(c[0] + d)); }
    desenha(g, e) {
      const d = e.vista === 'D';
      g.drawImage(this.camada('parede', false, parede), 0, 0);
      for (const [ch, fazer, cont] of this.lista(e)) g.drawImage(this.camada(ch, d, fazer, cont), 0, 0);
    }
  }
  Object.assign(Boca, { LARG, ALT, MOL, L, INC, gira, desgira, proj, projM, molF, incF, PASSOS, arred, parede });
  Vet.Boca = Boca;
})();
