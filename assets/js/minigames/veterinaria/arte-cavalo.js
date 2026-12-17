/* Trivento Experience — VETERINÁRIA · os CAVALOS (DL.Vet.Cav). Desenho original, feito com a Tinta (tinta.js).

     Cav.PELAGENS                  trovao (alazão), rapadura (palomino), valentino (preto): as cores de cada um
     Cav.POSE()                    a pose neutra da cabeça (os mesmos nomes do cachorro, para as reações serem irmãs)
     Cav.cabeca(T, quem, pose)     a cabeça de frente, com o pescoço; origem entre os olhos e o focinho (uns 90 × 150 px)
     Cav.busto(T, quem, pose)      debruçado na porta da baia (cartões da escolha e a chegada); origem = o pé, no meio
   A POSE: olhos (ab, pup, ox, oy, esc), sobrancelhas, orelhas (1 = em pé, 0 = caída de lado, -1 = deitada para trás) e
   o giro delas, boca ('sono', 'sorriso', 'sorrisao', 'bico', 'tremida'), aberta 0..1 (o queixo desce), venta (narina
   bufando), beico (o lábio balançando, -1..1), franja (para onde o vento leva), arrepio 0..1 (a crina em pé), baba,
   gota (suor), ferro (o abre-boca: { v, giro }). */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {}), Vet = (DL.Vet = DL.Vet || {}), Tinta = Vet.Tinta, F = Tinta.F;
  const Cav = (Vet.Cav = Vet.Cav || {});
  const PI = Math.PI, mix = (a, b, k) => a + (b - a) * k;

  /* ================================================================ as pelagens: [sombra, base, luz, brilho] */
  Cav.PELAGENS = {
    trovao: { pelo: ['#8a3a22', '#b9572f', '#d87a42', '#f2a765'], crina: ['#4d1d14', '#75301c', '#984724', '#c06a38'], focinho: ['#a8665a', '#d39482', '#ecb7a3', '#fbd9ca'], marca: ['#d8c8c0', '#f5ece4', '#ffffff', '#ffffff'], linha: '#5a2014', contorno: '#3a130e', iris: '#8a4a1c', cabresto: ['#1f4a8f', '#3d7fd6', '#6aa5ee', '#a8d0ff'] },
    rapadura: { pelo: ['#c98d3c', '#ecbb62', '#fbd98c', '#fff1bf'], crina: ['#cdb183', '#f0dfb8', '#fff5dc', '#ffffff'], focinho: ['#d6908a', '#f2b7aa', '#fdd3c6', '#ffe9e0'], marca: null, linha: '#8f5a22', contorno: '#55310f', iris: '#6b3f1c', cabresto: ['#8f1f36', '#d8433b', '#f0665a', '#ff9a8a'] },
    valentino: { pelo: ['#23203a', '#39355a', '#565080', '#8680b8'], crina: ['#14111f', '#262139', '#443d66', '#7068a0'], focinho: ['#4a4262', '#6c6288', '#9087ac', '#b9b1d0'], marca: ['#b9b6d0', '#e6e4f4', '#ffffff', '#ffffff'], linha: '#171427', contorno: '#0d0a17', iris: '#5b3fa0', cabresto: ['#7a1a5c', '#d03a94', '#f068b4', '#ffa5d8'] },
  };
  Cav.ORDEM = ['trovao', 'rapadura', 'valentino'];
  Cav.ACO = ['#566b78', '#9fb3be', '#d5e2e8', '#ffffff'];
  const BOCA = '#5e1f30', LINGUA = ['#c9566a', '#ee8794', '#ffaeb4', '#ffd2d2'], DENTE = ['#cdb98a', '#efe3bd', '#fbf5dd', '#ffffff'];

  const OLHO = () => ({ ab: 1, pup: 1, ox: 0, oy: 0, esc: 1, raiva: 0 });
  Cav.POSE = () => ({ olhoE: OLHO(), olhoD: OLHO(), sobE: 0, sobD: 0, orE: 1, orD: 1, orGE: 0, orGD: 0, boca: 'sorriso', aberta: 0, venta: 0, beico: 0, lingua: 0, franja: 0, arrepio: 0, baba: 0, gota: 0, ferro: { v: 0, giro: 0 }, dx: 0, dy: 0, giro: 0, sx: 1, sy: 1, cenoura: 0, brilho: 0 });

  /* ================================================================ as peças */
  // a orelha é uma folha: larga no meio, ponta fina
  function orelha(T, C, s, u, g) {
    const pra = u < 0, v = Math.max(0, Math.min(1.25, u)), k = pra ? -u : 0;
    const bx = 15, by = -52, px = pra ? mix(43, 30, k) : mix(45, 21, v), py = pra ? mix(-58, -62, k) : mix(-58, -89, v);
    const dx = px - bx, dy = py - by, mx = bx + dx * 0.45 + (dy < -20 ? 3 : 0) + g * 3, my = by + dy * 0.45 - (1 - v) * 3;
    const f = F.une(5, F.tubo(s * bx, by, s * mx, my, 7, 8.6), F.tubo(s * mx, my, s * px, py, 8.6, 0.9));
    const cx = s < 0 ? [-64, -102, -4, -34] : [4, -102, 64, -34];
    T.forma(f, cx, C.pelo, { R: 8, linha: C.linha, id: 3 });
    // por dentro: some quando ela deita para trás
    if (k < 0.5) T.forma(F.une(4, F.tubo(s * (bx + 1 + g * 2), by - 4, s * (mx + g * 1.5), my + 1, 2.6, 4.6), F.tubo(s * (mx + g * 1.5), my + 1, s * (px - dx * 0.1), py - dy * 0.12, 4.6, 0.8)), cx, C.focinho, { so: 3, R: 5, luz: -0.25 });
  }

  function olho(T, C, s, o, cilios) {
    const cx = s * 20.5, cy = -18, ab = o.ab, e = o.esc || 1;
    if (ab < 0.1) { // fechado: a curva pesada com os cílios caídos
      const L = []; for (let i = 0; i <= 8; i++) { const a = PI * (0.06 + 0.88 * (i / 8)); L.push([cx - Math.cos(a) * 9.5, cy + 2 + Math.sin(a) * 4.4]); }
      T.traco(L, 2.4, C.contorno);
      for (const [a, b] of [[8.6, 3.6], [5.4, 5.6]]) T.traco([[cx + s * a, cy + b], [cx + s * (a + 3.4), cy + b + 2.6]], 1.4, C.contorno);
      return;
    }
    const ablim = Math.min(1, ab), rx = 9.8 * e, ry = 11.2 * e * Math.max(1, ab * 0.94), globo = F.el(cx, cy, rx, ry), box = [cx - rx - 4, cy - ry - 4, cx + rx + 4, cy + ry + 4];
    const topo = cy - ry + (1 - ablim) * ry * 1.72, incl = -0.1 * s * (1 - ablim) + (o.raiva || 0) * s * 0.25, fenda = (x, y) => topo + (x - cx) * -incl - y;
    T.forma(F.cruza(F.el(cx, cy, rx + 1.8, ry + 1.8), (x, y) => fenda(x, y) - 2.2), box, C.contorno);
    const vis = F.cruza(globo, fenda);
    T.forma(vis, box, '#ffffff', { id: 9 });
    T.forma(F.corta(vis, F.el(cx, cy + 2.4, rx + 1, ry + 0.5)), box, '#cdd8ee', { so: 9 });
    const p = o.pup, ix = cx + (o.ox || 0) * rx * 0.42, iy = cy + 0.8 + (o.oy || 0) * ry * 0.4, ri = Math.max(1.5, 10.4 * p * Math.min(1.25, e)), rp = ri * (p > 0.6 ? 0.78 : 0.62);
    T.el(ix, iy, ri, ri * (p > 0.8 ? 1.1 : 1), C.iris, { so: 9 });
    T.el(ix, iy, rp, rp * 1.08, '#150d14', { so: 9 });
    if (p > 0.5) { T.el(ix, iy + ri * 0.64, ri * 0.52, ri * 0.22, '#c08a52', { so: 9 }); T.el(ix - ri * 0.36, iy - ri * 0.34, ri * 0.36, ri * 0.38, '#ffffff', { so: 9 }); T.el(ix + ri * 0.4, iy + ri * 0.34, ri * 0.17, ri * 0.17, '#ffffff', { so: 9 }); }
    else if (ri > 2) { const [qx, qy] = T.onde(ix - 0.8, iy - 1); T.ponto(qx, qy, '#ffffff'); }
    // os cílios saem da pálpebra de cima, para fora
    const n = cilios, ty = ablim > 0.94 ? cy - ry * 0.62 : topo + 1.4, tx = cx + s * (ablim > 0.94 ? rx * 0.82 : rx * 0.9);
    for (let i = 0; i < n; i++) T.traco([[tx - s * i * 3, ty - i * 2.1 * (ablim > 0.94 ? 1 : 0.2)], [tx - s * i * 3 + s * (4.6 - i * 0.6), ty - i * 2.1 * (ablim > 0.94 ? 1 : 0.2) - 3.6 + (1 - ablim) * 5]], 1.5, C.contorno);
  }

  // os fios grossos da crina: cada mecha é um tubo que afina
  const mecha = (pts, r) => F.fio(pts, r, 0.8);
  function franja(T, quem, C, v, ar) {
    const q = quem === 'valentino' ? 1 : 0, g = quem === 'rapadura' ? 1 : 0, sobe = ar * 26;
    const L = [
      [[2, -62], [13 + v * 8, -54 - sobe * 0.7], [20 + v * 17, -38 - sobe * 1.5]],
      [[-2, -62], [-12 + v * 8, -54 - sobe * 0.7], [-17 + v * 17, -40 - sobe * 1.6]],
      [[0, -62], [-5 + v * 9, -48 - sobe], [-8 + v * 20, (q ? -18 : -27) - sobe * 1.9]],
      [[0, -63], [5 + v * 9, -48 - sobe], [(q ? 10 : 5) + v * 20, (q ? -10 : -21) - sobe * 2.1]],
    ];
    const f = F.une(4, F.el(0, -60 - ar * 3, 11 + g * 2, 6), ...L.map((p, i) => mecha(p, (i < 2 ? 5.6 : 6.4) + g)));
    T.forma(f, [-46, -122, 46, 4], C.crina, { R: 6, linha: C.linha, id: 6 });
    for (const p of [L[2], L[3]]) T.traco([[p[0][0], p[0][1] + 5], [p[1][0] + 1, p[1][1]], [mix(p[1][0], p[2][0], 0.7) + 1, mix(p[1][1], p[2][1], 0.7)]], 1.2, C.crina[0], { so: 6 });
    T.traco([[-5, -58], [-8 + v * 6, -50 - sobe]], 1.4, C.crina[3], { so: 6 });
  }
  // a crina atrás da cabeça, caindo para um lado (ou em pé, no susto)
  function crinaAtras(T, quem, C, v, ar) {
    const q = quem === 'valentino' ? 1 : 0, L = [];
    for (let i = 0; i < 6; i++) { const y = -46 + i * 17, c = (q ? 26 : 17) + (i % 2) * 5, x0 = 13 + i * 3.4; L.push(mecha([[x0, y - 6], [x0 + 12 + v * 6 + ar * 12, y + 2 - ar * 12], [x0 + 15 + (q ? Math.sin(i * 2) * 5 : 0) + v * 14 + ar * 26, y + c - ar * (c + 18)]], 8.5)); }
    T.forma(F.une(5, ...L), [-10, -90, 96, 90], C.crina, { R: 9, linha: C.linha, id: 6 });
    if (ar > 0.05) { const M = []; for (let i = 0; i < 4; i++) { const y = -44 + i * 17; M.push(mecha([[-14 - i * 3, y], [-26 - ar * 10 - i * 3, y - ar * 10], [-30 - ar * 28 - i * 2, y - ar * 22]], 5.5 * ar + 1)); } T.forma(F.une(4, ...M), [-96, -90, 4, 60], C.crina, { R: 8, linha: C.linha, id: 6 }); }
    if (q) for (let i = 1; i < 6; i++) T.traco([[20 + i * 3, -44 + i * 17], [31 + i * 3 + v * 5, -34 + i * 17]], 1.4, C.crina[3], { so: 6 });
  }
  function pescoco(T, quem, C) {
    const g = quem === 'rapadura' ? 5 : 0;
    T.forma(F.malha(F.une(14, F.tubo(2, -20, 5, 66, 22 + g, 34 + g), F.el(7, 98, 50 + g, 34), F.tubo(7, 100, 7, 190, 50 + g)), [-56, -50, 72, 200], 2), [-56, -50, 72, 200], C.pelo, { R: 24, linha: C.linha, luz: -0.12 });
  }

  /* ---------------- a cara inteira: testa, bochechas, o cano do nariz (longo) e o focinho largo e macio, numa forma só */
  // b: o beiço balançando; venta: as narinas bufando
  const FY = 9; // o focinho fica este tanto mais para baixo: é o que faz a cara ser comprida
  function cara(T, quem, C, b, venta) {
    const g = quem === 'rapadura' ? 1 : 0, dx = b * 2;
    const nariz = F.une(9, F.el(-10.5 + dx, 33 + FY, 15.5, 14), F.el(10.5 + dx, 33 + FY, 15.5, 14), F.el(b * 4, 42 + FY, 14.5, 7.5));
    const f = F.une(13, F.une(12, F.el(0, -35, 26, 23), F.el(-15, -9, 15 + g * 4, 23), F.el(15, -9, 15 + g * 4, 23), F.tubo(0, -20, 0, 30, 21 + g * 2, 16 + g)), nariz);
    T.forma(F.malha(f, [-48, -64, 48, 66], 1.5), [-48, -64, 48, 66], C.pelo, { R: 19, linha: C.linha, id: 2 });
    // o sombreado dos ossos da face: discreto
    for (const s of [-1, 1]) T.traco([[s * 13.5, 1], [s * 16, 13], [s * 14.5, 23]], 1.6, C.pelo[0], { so: 2 });
    if (g) for (const s of [-1, 1]) T.el(s * 25, 3, 6, 4, ['#d9805e', '#f3a47c', '#fbb894', '#fdc9a8'], { so: 2, tinge: true });
    if (quem === 'valentino') { const e = (x, y) => Math.abs(x) * 0.95 + Math.abs(y + 33) * 0.62 - 6; T.forma(e, [-10, -46, 10, -20], C.marca, { so: 2, tinge: true }); }
    // a pele macia do focinho, que nasce do pelo sem linha nenhuma
    T.forma(F.une(8, F.el(-11 + dx, 35 + FY, 20, 14), F.el(11 + dx, 35 + FY, 20, 14)), [-40, 14, 40, 68], C.focinho, { so: 2, tinge: true });
    if (quem === 'trovao') T.forma(F.une(5, F.el(0, -38, 5.5, 8), F.tubo(0, -34, dx * 0.5, 32, 3.4, 6), F.el(dx, 33, 6, 8)), [-16, -50, 16, 50], C.marca, { so: 2, tinge: true });
    // as narinas: duas vírgulas grandes, abertas para os lados
    for (const s of [-1, 1]) {
      const rx = 4.2 + venta * 1.7, ry = 6.2 + venta * 2, x = s * 15 + b, y = 30 + FY, V = F.une(4, F.el(x, y, rx, ry, s * 0.5), F.tubo(x - s * 1, y + ry * 0.7, x - s * 5, y + ry * 0.75, 2.4, 1.2));
      T.forma((q, r) => V(q, r) - 1.8, [x - 16, y - 14, x + 16, y + 14], C.focinho[0], { so: 2 });
      T.forma(V, [x - 14, y - 12, x + 14, y + 12], '#2a1420', { so: 2 });
      T.traco([[x - s * 4, y - ry * 0.75], [x + s * 2, y - ry - 2.2], [x + s * 6, y - ry * 0.3]], 1.4, C.focinho[3], { so: 2 });
      for (const [a, c] of [[19, 43], [14, 46], [22, 39]]) { const [qx, qy] = T.onde(s * a + dx, c + FY); T.ponto(qx, qy, C.focinho[0]); }
    }
    T.traco([[dx, 42 + FY], [b * 4, 48 + FY]], 1.3, C.focinho[0], { so: 2 });
  }
  // o queixo com o lábio de baixo: desce quando a boca abre
  const queda = (k) => 27 * k;
  function queixo(T, C, k, b) {
    const d = queda(k);
    T.forma(F.une(10, F.el(-b * 3, 47 + FY + d, 14 - k, 8.5 + k), F.tubo(-13, 30, -10.5, 43 + FY + d, 7, 7), F.tubo(13, 30, 10.5, 43 + FY + d, 7, 7)), [-30, 14, 30, 72 + d], C.focinho, { R: 10, linha: C.linha, id: 5, luz: -0.08 });
  }
  function dentro(T, C, p) { // a boca aberta, entre o focinho e o queixo
    const k = p.aberta, d = queda(k), b = p.beico || 0;
    T.forma(F.tubo(0, 42 + FY, -b * 2, 41 + FY + d, 11.5, 10), [-16, 28, 16, 68 + d], BOCA, { id: 8 });
    T.forma(F.tubo(0, 42 + FY, -b, 37 + FY + d, 7, 6.5), [-16, 28, 16, 68 + d], '#3b1020', { so: 8 });
    T.el(-b * 2, 44 + FY + d, 8.2, 5 + 4 * k, LINGUA, { so: 8, R: 7 });
    // os incisivos de baixo, saindo do lábio
    dentes(T, -b * 2.5, 45.5 + FY + d, 1, 8);
  }
  // uma fileirinha de 6 incisivos (s = 1: os de baixo, para cima; -1: os de cima, para baixo)
  function dentes(T, cx, y, s, so) {
    for (let i = 0; i < 6; i++) { const u = i - 2.5, x = cx + u * 3.7, a = Math.abs(u) * Math.abs(u) * 0.32; T.forma(F.tubo(x, y + a * s + 1.5 * s, x, y + a * s - 3.6 * s, 2.1, 1.9), [x - 3, y - 8, x + 3, y + 8], DENTE, { R: 3, linha: '#8d7444', so }); }
  }

  /* ---------------- o abre-boca visto de frente: as placas nos incisivos, os braços e as tiras */
  function ferro(T, C, p) {
    const k = p.aberta, d = queda(k), g = p.ferro.giro || 0;
    T.em(0, 43 + FY + d / 2, g, 1, 1, () => {
      const y = d / 2, aco = Cav.ACO;
      for (const s of [-1, 1]) { T.traco([[s * 14, -y - 1], [s * 27, -y + 2], [s * 31, 0], [s * 27, y + 3], [s * 12, y + 4]], 5, '#2c3b46'); T.forma(F.fio([[s * 14, -y - 1], [s * 27, -y + 2], [s * 31, 0], [s * 27, y + 3], [s * 12, y + 4]], 1.7, 1.7), [-36, -y - 6, 36, y + 9], aco, { R: 3 }); T.el(s * 31, 0, 4.6, 4.6, aco, { R: 4, linha: '#2c3b46' }); T.el(s * 31, 0, 1.5, 1.5, '#2c3b46'); }
      for (const q of [-y - 0.5, y + 3.5]) { T.forma(F.tubo(-13, q, 13, q, 2.8), [-18, q - 4, 18, q + 4], aco, { R: 3, linha: '#2c3b46' }); }
    });
  }
  function tiras(T, C, so) { // o cabresto: focinheira, testeira e as laterais
    const K = C.cabresto, f = (L, r) => T.forma(F.fio(L, r, r), [-60, -70, 60, 60], K, { R: 3, so, luz: 0.05 });
    f([[-23, 12], [-12, 16.5], [0, 18], [12, 16.5], [23, 12]], 2.4);
    for (const s of [-1, 1]) { f([[s * 23, 12], [s * 29, -5], [s * 27, -34], [s * 22, -52]], 2.2); T.el(s * 23, 12, 4, 4, ['#a87418', '#f0bf45', '#ffe27a', '#fff6c8'], { R: 4, linha: '#6a4410' }); T.el(s * 23, 12, 1.5, 1.5, K[0]); }
  }

  /* ================================================================ A CABEÇA */
  Cav.cabeca = function (T, quem, p, o) {
    o = o || {};
    const C = Cav.PELAGENS[quem], v = Math.round((p.franja || 0) * 4) / 4, ar = Math.round((p.arrepio || 0) * 4) / 4, b = p.beico || 0, k = p.aberta || 0;
    if (o.pescoco !== false) T.guardado(quem + 'pe', (Q) => pescoco(Q, quem, C), C.contorno);
    T.guardado(quem + 'cr' + v + ar, (Q) => crinaAtras(Q, quem, C, v, ar), C.contorno);
    for (const s of [-1, 1]) { const u = Math.round((s < 0 ? p.orE : p.orD) * 10) / 10, g = Math.round((s < 0 ? p.orGE : p.orGD) * 4) / 4; T.guardado(quem + 'o' + s + u + g, (Q) => orelha(Q, C, s, u, g), C.contorno); }
    T.guardado(quem + 'q' + Math.round(k * 20) + Math.round(b * 4), (Q) => queixo(Q, C, k, b), C.contorno);
    if (k > 0.06) dentro(T, C, p);
    if (k > 0.06) dentes(T, b * 2, 51.5 + FY, -1);
    T.guardado(quem + 'ca' + Math.round(b * 4) + Math.round((p.venta || 0) * 4), (Q) => cara(Q, quem, C, b, p.venta || 0), C.contorno);
    if (o.cabresto !== false) tiras(T, C, 2);
        if (k <= 0.06) labios(T, C, p);
    olho(T, C, -1, p.olhoE, quem === 'valentino' ? 4 : 3); olho(T, C, 1, p.olhoD, quem === 'valentino' ? 4 : 3);
    for (const [s, q] of [[-1, p.sobE], [1, p.sobD]]) if (q) { const y = -33 - q * 7; T.el(s * 20, y, 6, 2.2, C.crina, { giro: s * (q < 0 ? 0.35 : -0.14), R: 4, linha: C.linha }); }
    T.guardado(quem + 'fr' + v + ar, (Q) => franja(Q, quem, C, v, ar), C.contorno);
    if (p.ferro && p.ferro.v) ferro(T, C, p);
    if (p.baba > 0) { const y0 = 53 + FY + queda(k), l = 4 + p.baba * 16; T.forma(F.une(3, F.tubo(8, y0, 8.6, y0 + l, 1.5, 1), F.el(8.6, y0 + l, 2.4, 3)), [2, y0 - 3, 14, y0 + l + 6], '#a8dcf0'); const [qx, qy] = T.onde(8, y0 + l - 1); T.ponto(qx, qy, '#ffffff'); }
    if (p.gota > 0) { const y = -44 + p.gota * 26; T.forma(F.une(3, F.el(36, y, 3.6, 4.4), F.tubo(36, y - 3, 36, y - 9, 2, 0.4)), [29, y - 12, 43, y + 7], ['#4d9bd0', '#8fd0f0', '#c3eafb', '#ffffff'], { R: 4, linha: '#2f6f9f' }); }
  };
  // a boca fechada: a linha dos beiços no focinho
  function labios(T, C, p) {
    const b = p.boca, c = C.contorno;
    T.em(0, FY, 0, 1, 1, () => {
    if (b === 'sorrisao') { // o sorrisão final: os beiços sobem e aparecem os 12 incisivos
      const arco = [[-21, 41], [-12, 46.5], [0, 48.5], [12, 46.5], [21, 41]]; T.forma(F.fio(arco, 9, 9), [-34, 28, 34, 62], c); T.forma(F.fio(arco, 7.4, 7.4), [-32, 30, 32, 60], '#f08f92', { id: 8 });
      for (const s of [-1, 1]) T.traco([[s * 29, 35], [s * 33, 30]], 2, c); // (as covinhas)
      dentesSorriso(T); return;
    }
    if (b === 'tremida') { const L = []; for (let i = 0; i <= 8; i++) L.push([-12 + i * 3, 50 + (i % 2 ? -1.3 : 1.3)]); T.traco(L, 1.9, c); return; }
    if (b === 'bico') { T.el(0, 51, 5, 4, c); T.el(0, 51, 3.4, 2.4, BOCA); return; }
    const L = [], s = b === 'sorriso' ? 1 : 0.25; for (let i = 0; i <= 10; i++) { const u = i / 5 - 1; L.push([u * (15 + 2 * s), 51 - s * 4.4 * u * u + (b === 'sono' ? u * 1.4 : 0)]); } T.traco(L, 1.9, c);
    if (b === 'sorriso') for (const q of [-1, 1]) T.traco([[q * 16, 46.6], [q * 19, 44.4]], 1.5, c);
    if (p.lingua > 0) { T.forma(F.tubo(7, 52, 9, 52 + 9 * p.lingua, 4.6, 4), [0, 48, 16, 70], LINGUA, { R: 4, linha: '#a33d55' }); T.traco([[7.6, 53], [8.6, 50 + 9 * p.lingua]], 1, LINGUA[0]); }
    });
  }
  function dentesSorriso(T) {
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const u = i - 2.5, x = u * 7, y = 48.6 - u * u * 1.05; T.forma(F.tubo(x, y + s * 3.9, x, y + s * 3, 3.4, 3.5), [x - 5, y - 9, x + 5, y + 9], ['#e6dcc0', '#fffdf2', '#ffffff', '#ffffff'], { R: 4, linha: '#b9a678', so: 8 }); }
  }

  /* ================================================================ DEBRUÇADO NA PORTA DA BAIA */
  // pose: a da cabeça + { pulo, giro }. A madeira cobre o peito; os cascos ficam apoiados nela
  Cav.busto = function (T, quem, p, o) {
    const C = Cav.PELAGENS[quem];
    T.em(p.dx || 0, -100 + (p.dy || 0) + (p.pulo || 0), p.giro || 0, p.sx || 1, p.sy || 1, () => Cav.cabeca(T, quem, p, { cabresto: o && o.cabresto }));
    if (o && o.porta === false) return;
    T.guardado('porta', porta, '#2a1710');
    T.guardado(quem + 'cascos', (Q) => cascos(Q, C), C.contorno);
  };
  const MAD = ['#6e4226', '#9a6238', '#bb8049', '#d9a366'];
  const caixa = (x, y, w, h, r) => (a, b) => { const dx = Math.abs(a - x - w / 2) - w / 2 + r, dy = Math.abs(b - y - h / 2) - h / 2 + r; return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r; };
  Cav.caixa = caixa;
  function porta(T) {
    for (let i = -2; i < 7; i++) { const x = -80 + i * 32; T.forma(caixa(x, -20, 31, 60, 1), [x - 1, -21, x + 32, 41], [MAD[0], MAD[1], MAD[2], MAD[3]], { R: 5, linha: '#5a3218', id: 1 }); T.traco([[x + 9 + ((i + 3) % 3) * 5, -8], [x + 10 + ((i + 3) % 3) * 5, 8]], 1.2, MAD[0], { so: 1 }); }
    T.forma(caixa(-146, -27, 292, 12, 3), [-148, -29, 148, -13], MAD, { R: 6, linha: '#5a3218', luz: 0.1 });
  }
  function cascos(T, C) {
    for (const s of [-1, 1]) { T.forma(F.tubo(s * 45, -38, s * 44, -27, 9.5, 8.5), [s * 45 - 14, -50, s * 45 + 14, -14], C.pelo, { R: 8, linha: C.linha }); T.forma(F.une(3, F.el(s * 44, -20, 10.5, 6.5), caixa(s * 44 - 11, -21, 22, 7, 2)), [s * 44 - 14, -30, s * 44 + 14, -10], ['#3a2c2c', '#5c4844', '#80675f', '#a88b7f'], { R: 6, linha: '#241818' }); }
  }
})();
