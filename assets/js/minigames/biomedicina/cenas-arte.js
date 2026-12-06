/* Trivento Experience — BIOMEDICINA · A ARTE DAS CUTSCENES (Bio.CArte) — rodada 3

   Peças de cenário e de "ciência" desenhadas por código, no estilo do jogo (contorno escuro, luz de cima-esquerda,
   sombras frias, luzes quentes, dithering). Inspiradas na COMPOSIÇÃO das referências (docs/biomedicina-referencias.md),
   sem copiar nada. Tudo em pixels da CENA (o cine.js amplia por inteiro): nenhuma peça é ampliada por dentro.

     floresta (3 camadas + raios de luz + partículas), chão de terra com pedrinhas e capim, pôr do sol no rio
     cobra (corpo em segmentos ligados: rabo → enrolado → pescoço → cabeça; a cabeça segue a ponta do pescoço)
     cabeça da cobra vista de CIMA (triangular), presas, corte da PELE em camadas, vaso com hemácias
     campo de flores, morros, nuvens, abelha, ferrão com farpas, viga de madeira, setas, mancha roxa
     ambulância, maca, cidade do interior ao entardecer, fachada do hospital */
(function () {
  'use strict';
  const DL = window.DL, Bio = DL.Bio, Rig = Bio.Rig;
  const A = (Bio.CArte = {});
  const K = '#141018';
  const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); };
  const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  A.hash = hash; A.R = R;
  const CACHE = new Map();
  function guarda(ch, w, h, fazer) { let c = CACHE.get(ch); if (!c) { c = Bio.mk(w, h); const g = c.getContext('2d'); g.imageSmoothingEnabled = false; fazer(g, w, h); CACHE.set(ch, c); if (CACHE.size > 80) CACHE.delete(CACHE.keys().next().value); } return c; }
  // repete uma faixa na horizontal (paralaxe)
  function faixa(g, cv, ox, y, SW) { const w = cv.width; let x = -(((Math.round(ox) % w) + w) % w); for (; x < SW; x += w) g.drawImage(cv, x, Math.round(y)); }
  A.faixa = faixa;
  const disco = (g, cx, cy, r, c) => Bio.disco(g, Math.round(cx), Math.round(cy), Math.max(1, Math.round(r)), c);
  // céu em faixas com a transição em xadrez
  function ceu(g, SW, h, cores) {
    const fx = Math.max(2, Math.ceil(h / cores.length));
    cores.forEach((c, i) => { if (i === 0) R(g, 0, 0, SW, fx, c); else Bio.Px.transicao(g, 0, i * fx - 2, SW, fx + 2, cores[i - 1], c); });
    R(g, 0, cores.length * fx - 1, SW, Math.max(1, h - cores.length * fx + 1), cores[cores.length - 1]);
  }
  A.ceu = ceu;
  A.CEUS = {
    tarde: ['#2a2350', '#3b2f6b', '#5b3a7a', '#8a4a82', '#c35d77', '#e8746a', '#f2a14a', '#f6c27a'],
    mata: ['#86b4b0', '#a3c7ad', '#c9d9a4', '#ecdc9c', '#f6d38a'],
    campo: ['#5fb6d4', '#7cc6dc', '#9dd6e2', '#c2e6e8', '#e4f3ea'],
  };

  /* ================================================================ A FLORESTA (cobra) */
  // 3 camadas: longe (verde-azulado claro), meio (copas com troncos manchados), perto (moitas escuras)
  A.floresta = function (nivel, h) {
    return guarda('flo' + nivel + ':' + h, 192, h, (g, w) => {
      const pal = [['#7fa88f', '#94b99c', '#6b927c', '#6f8f7a'], ['#4f845f', '#6aa070', '#3c6b4c', '#6b4a32'], ['#2f6a43', '#46885a', '#21503a', '#3a2a1e']][nivel];
      const [base, luz, sombra, tronco] = pal;
      const nT = [7, 5, 0][nivel];
      for (let i = 0; i < nT; i++) { // troncos (com manchas escuras, como cascas)
        const x = Math.round(hash(i * 7 + nivel) * w), tw = nivel === 1 ? 5 : 3, y0 = Math.round(h * 0.25);
        R(g, x, y0, tw, h - y0, tronco); R(g, x + tw - 1, y0, 1, h - y0, sombra);
        for (let k = 0; k < 6; k++) R(g, x + Math.round(hash(i * 13 + k) * (tw - 2)), y0 + Math.round(hash(i * 5 + k * 3) * (h - y0)), 2, 3, nivel === 1 ? '#4a3022' : sombra);
      }
      const nB = [16, 12, 22][nivel], yB = [0.18, 0.05, 0.45][nivel];
      for (let i = 0; i < nB; i++) { // copas / moitas em blocos
        const x = Math.round(hash(i * 3.3 + nivel * 9) * w), r = Math.round(h * (nivel === 2 ? 0.16 : 0.13) + hash(i * 2.1) * h * 0.1), y = Math.round(h * yB + hash(i * 4.7 + nivel) * h * 0.25);
        for (const dx of [-w, 0, w]) { disco(g, x + dx, y + 1, r, sombra); disco(g, x + dx, y, r, base); disco(g, x + dx - Math.round(r * 0.3), y - Math.round(r * 0.35), Math.round(r * 0.55), luz); }
      }
      if (nivel === 2) R(g, 0, Math.round(h * 0.6), w, h, base);
      if (nivel === 0) { g.globalAlpha = 0.5; R(g, 0, Math.round(h * 0.55), w, h, '#a9c6a6'); g.globalAlpha = 1; }
    });
  };
  // raios de luz quente em diagonal (de cima-esquerda) e as partículas brilhando no ar
  A.raios = function (g, SW, SH, t, cor) {
    g.fillStyle = cor || '#fff4c0';
    for (let i = 0; i < 4; i++) {
      const x0 = Math.round(SW * (0.1 + i * 0.26) + Math.sin(t * 0.4 + i) * 6), w = Math.round(SW * 0.06 + (i % 2) * SW * 0.03);
      g.globalAlpha = 0.09 + 0.04 * Math.sin(t * 0.8 + i * 2);
      for (let y = 0; y < SH; y += 2) g.fillRect(x0 + Math.round(y * 0.45), y, w, 2);
    }
    g.globalAlpha = 1;
  };
  A.particulas = function (g, SW, SH, t, n, cor) {
    for (let i = 0; i < n; i++) {
      const x = ((hash(i) * SW + t * (3 + hash(i * 3) * 5)) % SW), y = (hash(i * 7) * SH * 0.8 + Math.sin(t * 1.3 + i) * 4) % SH;
      g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.7);
      R(g, x, y, 1, 1, cor || '#fffbe0');
    }
    g.globalAlpha = 1;
  };
  // o chão de terra (pedrinhas pontilhadas) com a borda de capim
  A.chao = function (g, SW, y, h, cam, t) {
    const cv = guarda('chao' + h, 256, h, (gg, w) => {
      R(gg, 0, 0, w, h, '#8a6a44');
      for (let i = 0; i < w * h * 0.35; i++) { const x = Math.floor(hash(i * 1.37) * w), yy = Math.floor(hash(i * 2.11) * h), k = hash(i * 3.7); R(gg, x, yy, 1, 1, k < 0.35 ? '#6e5236' : k < 0.6 ? '#a07e54' : k < 0.75 ? '#5a4230' : '#b89466'); }
      for (let i = 0; i < 26; i++) { const x = Math.floor(hash(i * 9.1) * w), yy = Math.floor(hash(i * 4.3) * (h - 3)) + 2; R(gg, x, yy, 3, 2, '#5a4230'); R(gg, x, yy, 2, 1, '#c8a878'); } // pedrinhas
      gg.globalAlpha = 0.35; R(gg, 0, 0, w, 3, '#3c5a2e'); gg.globalAlpha = 1;
    });
    faixa(g, cv, cam, y, SW);
    // brotos de capim na borda
    for (let x = -2; x < SW + 2; x += 3) {
      const k = hash(Math.floor((x + cam) / 3) * 1.7), hh = 2 + Math.round(k * 5), b = Math.round(Math.sin(t * 2 + x * 0.3) * 0.7);
      if (k < 0.25) continue;
      R(g, x + b, y - hh, 1, hh, k > 0.6 ? '#4f8f3f' : '#3c6b33'); if (k > 0.8) R(g, x + b + 1, y - hh + 1, 1, hh - 1, '#6fae4f');
    }
  };

  /* ================================================================ O PÔR DO SOL NO RIO (plano geral) */
  A.morros = (w, h) => guarda('morros' + h, w, h, (g) => { for (let x = 0; x < w; x++) { const y = Math.round(h * 0.38 + Math.sin(x * 0.07) * h * 0.18 + Math.sin(x * 0.19) * h * 0.1); R(g, x, y, 1, h - y, '#5a4a86'); } });
  A.silhueta = (cor, k, h) => guarda('sil' + cor + k + ':' + h, 160, h, (g, w) => {
    for (let i = 0; i < 20; i++) { const x = Math.round(hash(i + k) * w), r = Math.round(h * 0.14 + hash(i * 3 + k) * h * 0.18), y = Math.round(h * 0.42 + hash(i * 7 + k) * h * 0.18); for (const dx of [-w, 0, w]) disco(g, x + dx, y, r, cor); }
    R(g, 0, Math.round(h * 0.58), w, h, cor);
    for (let i = 0; i < 6; i++) { // açaizeiros: tronco fino e o leque de folhas
      const x = Math.round(hash(i * 11 + k) * w), y = Math.round(h * 0.06 + hash(i * 5 + k) * h * 0.15);
      R(g, x, y + 3, 1, h, cor);
      for (let j = -5; j <= 5; j++) R(g, x + j, y + Math.abs(j) / 2 + 2, 1, 1 + (Math.abs(j) < 3 ? 1 : 0), cor);
    }
  });
  A.rio = function (g, SW, y, h, t, cam) {
    Bio.Px.transicao(g, 0, y, SW, 6, '#c35d77', '#7a4a7e'); R(g, 0, y + 6, SW, h - 6, '#4b3a6b');
    for (let i = 0; i < 34; i++) {
      const yy = y + 3 + Math.round(hash(i) * (h - 5)), w = 3 + Math.round(hash(i * 2) * 7);
      let xx = Math.round((hash(i * 9) * (SW + 40) - cam * 0.6 + t * 4 * (hash(i * 4) + 0.3)) % (SW + 40)) - 20; if (xx < -20) xx += SW + 40;
      g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3 + i); R(g, xx, yy, w, 1, yy < y + 10 ? '#ffd27a' : '#8a6aa8');
    }
    g.globalAlpha = 1;
  };
  A.margem = function (g, SW, y, h, t, cam) {
    R(g, 0, y, SW, h, '#5e3a24'); R(g, 0, y, SW, 2, '#3f6b33');
    for (let i = 0; i < SW * h * 0.06; i++) R(g, Math.floor(hash(i * 1.9) * SW), y + 3 + Math.floor(hash(i * 2.3) * (h - 3)), 1, 1, hash(i) > 0.5 ? '#4a2c1c' : '#74482c');
    for (let x = -2; x < SW + 2; x += 3) { const k = hash(Math.floor((x + cam) / 3)), hh = 2 + Math.round(k * 4), b = Math.round(Math.sin(t * 2 + x * 0.3) * 0.6); R(g, x + b, y - hh, 1, hh, k > 0.5 ? '#3f6b33' : '#2f5a2a'); }
  };
  A.sol = (g, x, y, r) => { disco(g, x, y, r + 2, '#f6c27a'); disco(g, x, y, r, '#ffe9a8'); };
  // a vara de pesca: da MÃO do boneco (junta do rig) até a boia
  A.vara = function (g, mao, bx, by, t, dir, s) {
    s = s || 1;
    const ponta = [mao[0] + dir * 16 * s, mao[1] - 14 * s];
    linha(g, mao[0], mao[1], ponta[0], ponta[1], '#5e3a24', Math.max(1, Math.round(s)));
    linha(g, ponta[0], ponta[1], bx, by - 1, '#e9e2d0', 1);
    R(g, bx - 1, by - 1, 3, 2, '#e04a3f'); R(g, bx - 1, by + 1, 3, 1, '#f2f4f7');
    g.globalAlpha = 0.6; R(g, bx - 3, by + 2, 7, 1, '#ffd27a'); g.globalAlpha = 1;
  };
  function linha(g, x0, y0, x1, y1, cor, e) {
    e = e || 1;
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) R(g, x0 + ((x1 - x0) * i) / n - (e - 1) / 2, y0 + ((y1 - y0) * i) / n - (e - 1) / 2, e, e, cor);
  }
  A.linha = linha;

  /* ================================================================ A COBRA (jararaca) — corpo em segmentos ligados */
  // (x, y) = o centro do enrolado no chão. o: { s, dir, t, enrola (0 = esticada, 1 = enrolada), ergue (0..1),
  // alvo: [x, y] (a cabeça vai até lá), boca (0..1), lingua, cores }. Devolve { cabeca: [x, y], ang }.
  const COBRA = { base: '#8f8452', luz: '#b3a86a', sombra: '#5f5634', mancha: '#4a3f24', barriga: '#d8cc98', olho: '#f6c443' };
  A.COBRA = COBRA;
  A.cobra = function (g, x, y, o) {
    o = o || {};
    const s = o.s || 1, dir = o.dir || 1, t = o.t || 0, en = o.enrola == null ? 1 : o.enrola, ergue = o.ergue || 0;
    const N = 46, pts = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, uc = Math.min(1, u / 0.74);
      // enrolado: uma espiral que sobe; esticado: uma onda que vem de trás
      const th = uc * Math.PI * 2 * 1.7 + 0.6, rx = (12 - 5 * uc) * s, ry = rx * 0.34;
      const cx = Math.cos(th) * rx, cy = -uc * 5 * s + Math.sin(th) * ry, dc = Math.sin(th);
      const ox = (-46 + uc * 46) * s, oy = Math.sin(uc * 9 - t * 6) * 2.2 * s * (1 - uc * 0.3);
      pts.push({ x: x + dir * (cx * en + ox * (1 - en)), y: y + cy * en + oy * (1 - en), d: dc * en, u });
    }
    // o pescoço: da ponta do enrolado até a cabeça (curva que sobe quando ergue)
    const P0 = pts[Math.round(N * 0.74)];
    const alvo = o.alvo || [P0.x + dir * (8 + 6 * ergue) * s, P0.y - (3 + 14 * ergue) * s];
    const ctrl = [P0.x + dir * 2 * s, Math.min(P0.y, alvo[1]) - 8 * s * ergue];
    const M = 14, pesc = [];
    for (let i = 1; i <= M; i++) { const k = i / M, a = (1 - k) * (1 - k), b = 2 * (1 - k) * k, c = k * k; pesc.push({ x: a * P0.x + b * ctrl[0] + c * alvo[0], y: a * P0.y + b * ctrl[1] + c * alvo[1], d: 2, u: 0.74 + k * 0.26 }); }
    const corpo = pts.slice(0, Math.round(N * 0.74) + 1).concat(pesc);
    const raio = (u) => s * (u < 0.16 ? 0.7 + 2.3 * (u / 0.16) : u < 0.74 ? 3 : 3 - 0.7 * ((u - 0.74) / 0.26));
    const cor = (uG) => (u, n, d) => {
      const um = uG + u * 0.02;
      if (n < -0.45 && d > 0.55) return COBRA.barriga;
      const fr = (um * 15) % 1;
      if (fr < 0.32 && d < 0.85) return n < -0.2 ? '#352c18' : COBRA.mancha;
      return n < -0.3 ? COBRA.sombra : n > 0.45 ? COBRA.luz : COBRA.base;
    };
    // os segmentos, em grupos por profundidade (atrás, frente, pescoço): contorno do grupo e depois o recheio
    const segs = [];
    for (let i = 0; i < corpo.length - 1; i++) segs.push({ A: [corpo[i].x, corpo[i].y], B: [corpo[i + 1].x, corpo[i + 1].y], r: raio(corpo[i].u), u: corpo[i].u, d: (corpo[i].d + corpo[i + 1].d) / 2 });
    const grupos = [segs.filter((q) => q.d < 0 && q.d > -1.5), segs.filter((q) => q.d >= 0 && q.d < 1.5), segs.filter((q) => q.d >= 1.5)];
    for (const gr of grupos) {
      for (const q of gr) Rig.capsula(g, q.A, q.B, q.r + 1, null, K);
      for (const q of gr) Rig.capsula(g, q.A, q.B, q.r, cor(q.u));
    }
    // a cabeça, na ponta do pescoço, virada na direção do último segmento
    const ult = corpo[corpo.length - 1], pen = corpo[corpo.length - 3];
    let ang = Math.atan2(ult.y - pen.y, (ult.x - pen.x) * dir);
    if (o.angCabeca != null) ang = o.angCabeca;
    cabecaLado(g, ult.x, ult.y, s, dir, ang, o.boca || 0, t, o.lingua);
    return { cabeca: [ult.x, ult.y], ang, pescoco: [P0.x, P0.y] };
  };
  // a cabeça de lado (larga atrás, focinho fino), mandíbula que abre, presas, olho com pupila em fenda
  function poli(g, pts, cor) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [px, py] of pts) { x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
    g.fillStyle = cor;
    for (let py = Math.floor(y0); py <= Math.ceil(y1); py++) {
      const xs = [], cy = py + 0.5;
      for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length]; if ((ay <= cy && by > cy) || (by <= cy && ay > cy)) xs.push(ax + ((cy - ay) / (by - ay)) * (bx - ax)); }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) { const a = Math.round(xs[i]), b = Math.round(xs[i + 1]); if (b > a) g.fillRect(a, py, b - a, 1); }
    }
  }
  A.poli = poli;
  function poliC(g, pts, cor) { for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) poli(g, pts.map(([x, y]) => [x + dx, y + dy]), K); poli(g, pts, cor); }
  A.poliC = poliC;
  function cabecaLado(g, hx, hy, s, dir, ang, boca, t, lingua) {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const T = (lx, ly) => [hx + dir * (lx * ca - ly * sa) * s, hy + (lx * sa + ly * ca) * s];
    const ab = boca * 0.75; // abertura (radianos) da mandíbula, em volta da dobradiça (-3, 0.8)
    const J = (lx, ly) => { const dx = lx + 3, dy = ly - 0.8, c = Math.cos(ab), sn = Math.sin(ab); return T(-3 + dx * c - dy * sn, 0.8 + dx * sn + dy * c); };
    // a língua (bifurcada) quando a boca está fechada
    if (lingua && boca < 0.1 && Math.floor(t * 6) % 3 !== 0) { const [lx, ly] = T(9.5, 0.6), [mx, my] = T(12, 0.2); linha(g, lx, ly, mx, my, '#d8433b', 1); const [ax, ay] = T(13, -0.8), [bx, by] = T(13, 1.4); linha(g, mx, my, ax, ay, '#d8433b', 1); linha(g, mx, my, bx, by, '#d8433b', 1); }
    // a mandíbula de baixo
    const mand = [J(-4, 0.6), J(8, 0.6), J(7.4, 1.7), J(-3, 2.8)];
    // o céu da boca (rosa) aparece entre as duas
    if (boca > 0.05) poliC(g, [T(-3, 0.8), T(8, 0.7), J(8, 0.7), J(-3, 2)], '#b8404e');
    poliC(g, mand, COBRA.barriga);
    // as presas (brancas, longas) quando abre
    if (boca > 0.25) for (const px of [6.6, 5.2]) { const k = Math.min(1, (boca - 0.25) / 0.4); poliC(g, [T(px - 0.6, 0.9), T(px + 0.5, 0.9), T(px + 0.2, 0.9 + 3.2 * k)], '#f6f2e6'); }
    // a cabeça de cima: larga atrás, focinho
    const cab = [T(-5, -3.4), T(0, -3.8), T(5, -2.6), T(8.4, -1.1), T(8.6, 0.5), T(-5, 0.9)];
    poliC(g, cab, COBRA.base);
    poli(g, [T(-4.6, -3.2), T(0, -3.6), T(5, -2.4), T(5, -1.9), T(-4.6, -2.2)], COBRA.luz);
    // a faixa escura atrás do olho (até o canto da boca)
    poli(g, [T(0.5, -1.4), T(-5, -0.8), T(-5, 0.6), T(0.5, -0.4)], COBRA.mancha);
    // o olho (amarelo, pupila em fenda), a fosseta e a narina
    const [ox, oy] = T(1.7, -1.5), e = Math.max(1, Math.round(s * 0.9));
    R(g, ox - e, oy - e, e * 2 + 1, e * 2 + 1, K); R(g, ox - e + 1, oy - e + 1, e * 2 - 1, e * 2 - 1, COBRA.olho); R(g, ox, oy - e + 1, 1, e * 2 - 1, K);
    const [fx, fy] = T(4.6, -0.9); R(g, fx, fy, Math.max(1, e - 1), Math.max(1, e - 1), K);
    const [nx, ny] = T(7.4, -1.3); R(g, nx, ny, 1, 1, K);
  }
  // a cabeça vista DE CIMA (o triângulo que identifica a jararaca); tipo: 'jararaca' | 'cascavel' | 'coral'
  A.cabecaCima = function (g, cx, cy, s, tipo, t) {
    const T = (lx, ly) => [cx + lx * s, cy + ly * s];
    if (tipo === 'coral') {
      // cabeça arredondada, anéis vermelho/preto/branco no pescoço
      for (let i = 0; i < 5; i++) { const y0 = 4 + i * 2.4; poliC(g, [T(-2.6, y0), T(2.6, y0), T(2.4, y0 + 2.4), T(-2.4, y0 + 2.4)], ['#d8433b', K, '#f2f4f7', K, '#d8433b'][i]); }
      Rig.elipse(g, T(0, 0), 3.6 * s + 1, 4.6 * s + 1, 1, null, K);
      Rig.elipse(g, T(0, 0), 3.6 * s, 4.6 * s, 1, (lx, ly) => (ly < -0.2 ? K : ly < 0.35 ? '#f2f4f7' : '#d8433b'));
      R(g, cx - 2 * s, cy - 1 * s, Math.max(1, s * 0.8), Math.max(1, s * 0.8), K); R(g, cx + 1.2 * s, cy - 1 * s, Math.max(1, s * 0.8), Math.max(1, s * 0.8), K);
      return;
    }
    const cor = tipo === 'cascavel' ? ['#c9a86a', '#a8884a', '#e3c890', '#6a5228'] : [COBRA.base, COBRA.sombra, COBRA.luz, COBRA.mancha];
    // o pescoço (estreito) e a cabeça larga atrás, afinando no focinho: o TRIÂNGULO
    poliC(g, [T(-1.6, 3), T(1.6, 3), T(1.8, 12), T(-1.8, 12)], cor[0]);
    for (let i = 0; i < 3; i++) poli(g, [T(-1.4, 4.5 + i * 2.6), T(1.4, 4.5 + i * 2.6), T(0, 6 + i * 2.6)], cor[3]);
    if (tipo === 'cascavel') for (let i = 0; i < 3; i++) poliC(g, [T(-1.5, 12 + i * 1.6), T(1.5, 12 + i * 1.6), T(1.1, 13.4 + i * 1.6), T(-1.1, 13.4 + i * 1.6)], '#e3c890');
    poliC(g, [T(-4.8, 3.2), T(4.8, 3.2), T(2.2, -4.2), T(0, -5.6), T(-2.2, -4.2)], cor[0]);
    poli(g, [T(-3.6, 2.4), T(-0.6, 2.4), T(-0.8, -3.6), T(-2, -3.4)], cor[2]);
    poli(g, [T(0, -2), T(1.4, 1.4), T(-1.4, 1.4)], cor[3]);
    for (const sx of [-1, 1]) { const [ex, ey] = T(sx * 2.6, -0.8), e = Math.max(1, Math.round(s * 0.7)); R(g, ex - e, ey - e, e * 2 + 1, e * 2 + 1, K); R(g, ex - e + 1, ey - e + 1, e * 2 - 1, e * 2 - 1, COBRA.olho); R(g, ex, ey - e + 1, 1, e * 2 - 1, K); }
  };

  /* ================================================================ O CORTE DA PELE (por dentro) */
  // as camadas em faixas (cache por tamanho). Devolve as alturas: { y0, ep, de, va: [y1, y2], go, h }
  A.camadasPele = function (SW, SH, topo) {
    const y0 = Math.round(SH * topo), h = SH - y0;
    const ep = Math.max(7, Math.round(h * 0.13)), de = Math.round(h * 0.36), vaY = ep + Math.round(de * 0.68), vaH = Math.max(6, Math.round(h * 0.09)), go = Math.round(h * 0.24);
    const L = { y0, ep: y0 + ep, de: y0 + ep + de, va: [y0 + vaY, y0 + vaY + vaH], go: y0 + ep + de + go, h };
    L.cv = guarda('pele' + SW + 'x' + h + ':' + ep, SW, h, (g, w) => {
      // derme (fibras onduladas)
      R(g, 0, ep, w, de, '#e49aa0');
      for (let i = 0; i < 9; i++) { const yb = ep + 3 + Math.round(hash(i * 3) * (de - 6)), f = 0.05 + hash(i) * 0.06, a = 1 + hash(i * 5) * 2, cor = i % 3 ? '#d07f8c' : '#f0b8ba'; for (let x = 0; x < w; x++) R(g, x, yb + Math.round(Math.sin(x * f + i) * a), 1, 1, cor); }
      // o vaso (paredes; o sangue é desenhado por cima, animado)
      R(g, 0, vaY - 2, w, 2, '#7a1f2e'); R(g, 0, vaY, w, vaH, '#a8233a'); R(g, 0, vaY + vaH, w, 2, '#7a1f2e'); R(g, 0, vaY, w, 1, '#c8505a');
      // epiderme: a camada córnea clara em cima, 2 fileiras de células, a linha basal ondulada
      R(g, 0, 0, w, ep, '#e7a1a8'); R(g, 0, 0, w, 2, '#f5d6b8'); R(g, 0, 2, w, 1, '#e7b897');
      const cel = Math.max(4, Math.round(ep / 2.4));
      for (let r = 0; r < 2; r++) for (let x = (r % 2) * Math.round(cel / 2) - cel; x < w; x += cel + 1) { const yy = 3 + r * (cel - 1); R(g, x + 1, yy, cel - 1, cel - 2, '#f4c4c6'); R(g, x, yy + 1, cel + 1, cel - 4 > 0 ? cel - 4 : 1, '#f4c4c6'); R(g, x + Math.round(cel / 2) - 1, yy + Math.round(cel / 2) - 1, 2, 2, '#b5546a'); }
      for (let x = 0; x < w; x++) R(g, x, ep - 1 + Math.round(Math.sin(x * 0.25) * 1), 1, 2, '#b34a64');
      // gordura (células amarelas em polígonos)
      const g0 = ep + de + 2, gh = go;
      const sem = []; for (let i = 0; i < Math.ceil(w / 14) * 3; i++) sem.push([hash(i * 1.3) * w, g0 + hash(i * 2.9) * gh]);
      for (let yy = g0; yy < g0 + gh; yy++) for (let x = 0; x < w; x++) {
        let d1 = 1e9, d2 = 1e9, k1 = 0;
        for (let i = 0; i < sem.length; i++) { const dx = sem[i][0] - x, dy = (sem[i][1] - yy) * 1.3, d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; k1 = i; } else if (d < d2) d2 = d; }
        const borda = Math.sqrt(d2) - Math.sqrt(d1) < 1.6;
        R(g, x, yy, 1, 1, borda ? '#d58a8a' : (x - sem[k1][0]) + (yy - sem[k1][1]) < -3 ? '#f8e08a' : (x - sem[k1][0]) + (yy - sem[k1][1]) > 4 ? '#d9a94a' : '#f0cf6a');
      }
      R(g, 0, g0 - 2, w, 2, '#d58a8a');
      // músculo (fibras em tubos, estriadas)
      const m0 = g0 + gh;
      R(g, 0, m0, w, h - m0, '#7a2a34');
      for (let yy = m0 + 1, i = 0; yy < h; yy += 7, i++) for (let x = ((i % 2) * -18); x < w; x += 36) {
        R(g, x + 1, yy, 34, 6, '#c5545a'); R(g, x + 1, yy, 34, 1, '#d9737a'); R(g, x + 1, yy + 5, 34, 1, '#a84048');
        for (let s = x + 3; s < x + 34; s += 3) R(g, s, yy + 1, 1, 4, '#b54a52');
      }
    });
    return L;
  };
  // desenha a pele: o: { t, ar (cor do "ar" em cima), coluna(x) → deslocamento vertical (inchar < 0, afundar > 0),
  // fluxo (velocidade do sangue), rubor: { x, r, k } (avermelhado em volta do ponto) }
  A.pele = function (g, SW, SH, o) {
    o = o || {};
    const L = A.camadasPele(SW, SH, o.topo == null ? 0.3 : o.topo);
    R(g, 0, 0, SW, SH, o.ar || '#1b1626');
    // brilhinhos no "ar" escuro
    for (let i = 0; i < 12; i++) { g.globalAlpha = 0.25; R(g, hash(i) * SW, hash(i * 3) * L.y0, 1, 1, '#4a3f66'); } g.globalAlpha = 1;
    if (o.coluna) { for (let x = 0; x < SW; x++) { const d = Math.round(o.coluna(x)); g.drawImage(L.cv, x, 0, 1, L.h, x, L.y0 + d, 1, L.h); } }
    else g.drawImage(L.cv, 0, L.y0);
    // o sangue correndo no vaso: hemácias (discos com o meio mais escuro)
    const [v1, v2] = L.va, vh = v2 - v1, fl = o.fluxo == null ? 1 : o.fluxo;
    for (let i = 0; i < Math.ceil(SW / 9); i++) {
      const x = ((i * 9 + hash(i) * 6 + (o.t || 0) * 14 * fl) % (SW + 10)) - 5, y = v1 + 1 + Math.round(hash(i * 7) * Math.max(0, vh - 4));
      const d = o.coluna ? Math.round(o.coluna(Math.max(0, Math.min(SW - 1, Math.round(x))))) : 0;
      R(g, x, y + d, 4, 3, '#e5505a'); R(g, x + 1, y + 1 + d, 2, 1, '#b8323e'); R(g, x + 1, y + d, 2, 1, '#f08a8a');
    }
    // o avermelhado (rubor) em volta de um ponto
    if (o.rubor && o.rubor.k > 0) {
      const { x, r, k } = o.rubor;
      for (let yy = L.y0; yy < L.de; yy += 1) for (let xx = Math.max(0, Math.round(x - r)); xx < Math.min(SW, Math.round(x + r)); xx++) {
        const d = Math.hypot((xx - x) / r, (yy - L.y0) / (r * 0.8));
        if (d < 1 && ((xx + yy) % 2 === 0 || d < 0.6)) { g.globalAlpha = k * (1 - d) * 0.8; R(g, xx, yy + (o.coluna ? Math.round(o.coluna(xx)) : 0), 1, 1, '#d8233a'); }
      }
      g.globalAlpha = 1;
    }
    return L;
  };
  // um capilar fino (linha ondulada vermelha) na derme; estourou: o meio abre e as hemácias vazam
  A.capilar = function (g, x0, x1, y, t, o) {
    o = o || {};
    const meio = (x0 + x1) / 2;
    for (let x = x0; x < x1; x++) {
      const yy = y + Math.round(Math.sin(x * 0.18 + (o.fase || 0)) * 2);
      if (o.estourou && Math.abs(x - meio) < 3) continue;
      R(g, x, yy, 1, 2, '#a8233a'); R(g, x, yy, 1, 1, '#d8434a');
    }
    if (o.estourou) {
      const v = o.vaza || 0;
      for (let i = 0; i < Math.round(6 + v * 22); i++) { const a = hash(i) * Math.PI * 2, d = Math.min(1, v) * (4 + hash(i * 3) * 14); R(g, meio + Math.cos(a) * d * 1.3, y + Math.sin(a) * d * 0.6, 2, 2, hash(i * 5) > 0.5 ? '#e5505a' : '#b8323e'); }
      if (o.flash) { g.globalAlpha = o.flash; disco(g, meio, y, 6, '#ffffff'); g.globalAlpha = 1; }
    }
  };

  /* ================================================================ PRESAS (vistas no corte) */
  // o maxilar descendo com as 2 presas: (cx, y) = o meio da gengiva; desce = quanto a ponta já entrou
  A.presas = function (g, cx, y, s, gota) {
    const gw = 34 * s;
    // osso (amarelo) e gengiva (rosa)
    poliC(g, [[cx - gw / 2 - 6 * s, y - 16 * s], [cx + gw / 2 + 6 * s, y - 16 * s], [cx + gw / 2 + 2 * s, y - 6 * s], [cx - gw / 2 - 2 * s, y - 6 * s]], '#d8b85a');
    poliC(g, [[cx - gw / 2 - 2 * s, y - 8 * s], [cx + gw / 2 + 2 * s, y - 8 * s], [cx + gw / 2, y], [cx - gw / 2, y]], '#d87a86');
    R(g, cx - gw / 2 + 2 * s, y - 7 * s, gw - 4 * s, Math.max(1, s), '#f0a0aa');
    const pontas = [];
    for (const sx of [-1, 1]) {
      const bx = cx + sx * 11 * s, cmp = 30 * s;
      poliC(g, [[bx - 3.5 * s, y - 1], [bx + 3.5 * s, y - 1], [bx + 0.6 * s + sx * 2 * s, y + cmp]], '#f6f2e6');
      poli(g, [[bx - 2.5 * s, y], [bx - 0.8 * s, y], [bx + sx * 2 * s, y + cmp - 3 * s]], '#ffffff');
      // o canal do veneno (amarelo) por dentro da presa
      if (gota > 0) poli(g, [[bx - 0.6 * s, y + 2], [bx + 0.6 * s, y + 2], [bx + sx * 1.8 * s + 0.4 * s, y + cmp * Math.min(1, gota) - 2]], '#f6c443');
      pontas.push([bx + 0.6 * s + sx * 2 * s, y + cmp]);
    }
    return pontas;
  };

  /* ================================================================ O CAMPO DE FLORES (abelha) */
  A.nuvem = function (g, x, y, w) { const h = Math.round(w * 0.28); R(g, x + 2, y + h - 2, w - 4, 3, '#c9dde6'); R(g, x, y + 3, w, h - 3, '#ffffff'); R(g, x + Math.round(w * 0.2), y, Math.round(w * 0.4), 4, '#ffffff'); R(g, x + Math.round(w * 0.5), y - 2, Math.round(w * 0.3), 5, '#ffffff'); R(g, x, y + h - 1, w, 1, '#c9dde6'); };
  A.montanhas = (h) => guarda('mont' + h, 200, h, (g, w) => { for (let x = 0; x < w; x++) { const y = Math.round(h * 0.35 + Math.sin(x * 0.045) * h * 0.22 + Math.sin(x * 0.13 + 1) * h * 0.08); R(g, x, y, 1, h - y, '#6f9fb0'); R(g, x, y, 1, 1, '#9cc2cc'); } });
  A.colinas = (h) => guarda('col' + h, 220, h, (g, w) => { for (let x = 0; x < w; x++) { const y = Math.round(h * 0.4 + Math.sin(x * 0.03) * h * 0.25 + Math.sin(x * 0.09) * h * 0.06); R(g, x, y, 1, h - y, '#5f9e5a'); R(g, x, y, 1, 2, '#7fbe6a'); for (let yy = y + 3; yy < h; yy += 4) if (hash(x * 3 + yy) > 0.86) R(g, x, yy, 1, 1, '#4f8a4c'); } });
  A.prado = (h) => guarda('prado' + h, 240, h, (g, w) => {
    R(g, 0, 0, w, h, '#58a450');
    for (let i = 0; i < w * h * 0.12; i++) { const x = Math.floor(hash(i * 1.1) * w), y = Math.floor(hash(i * 2.7) * h); R(g, x, y, 1, 2, hash(i * 4) > 0.5 ? '#6fbe5a' : '#4a8f45'); }
    const cores = ['#f2f4f7', '#f6c443', '#ef8a6a', '#e86a8a', '#f2f4f7'];
    for (let i = 0; i < w * h * 0.02; i++) { const x = Math.floor(hash(i * 3.3) * w), y = Math.floor(hash(i * 5.1) * h), c = cores[i % cores.length]; R(g, x - 1, y, 3, 1, c); R(g, x, y - 1, 1, 3, c); R(g, x, y, 1, 1, '#d6812a'); }
  });
  // uma flor grande de primeiro plano (balança)
  A.flor = function (g, x, y, h, cor, t, i) {
    const b = Math.round(Math.sin(t * 2 + i) * 1.5);
    R(g, x, y - h, 1, h, '#3c7a3a'); R(g, x - 2, y - Math.round(h * 0.5), 2, 1, '#4f8f3f');
    const fx = x + b, fy = y - h;
    R(g, fx - 3, fy - 1, 7, 3, K); R(g, fx - 1, fy - 3, 3, 7, K);
    R(g, fx - 2, fy, 5, 1, cor); R(g, fx, fy - 2, 1, 5, cor); R(g, fx - 1, fy - 1, 3, 3, cor); R(g, fx, fy, 1, 1, '#d6812a');
  };

  /* ================================================================ A ABELHA */
  // (x, y) = o centro do tórax. o: { s, dir, t, ferroa (0..1: o abdômen dobra para baixo), voa }
  A.abelha = function (g, x, y, o) {
    o = o || {};
    const s = o.s || 1, dir = o.dir || 1, t = o.t || 0, fe = o.ferroa || 0;
    const T = (lx, ly) => [x + lx * s * dir, y + ly * s];
    // as asas (batem): atrás
    const bate = o.voa !== false ? Math.floor(t * 30) % 2 : 0;
    const asa = (lx, ly, rx, ry) => { const C = T(lx, ly); Rig.elipse(g, C, rx * s + 1, ry * s + 1, dir, null, '#5a6a80'); Rig.elipse(g, C, rx * s, ry * s, dir, (a, b) => (a + b < -0.6 ? '#ffffff' : '#d8eef6')); };
    if (bate) asa(-0.5, -5.2, 3.2, 1.6); else asa(-2.2, -3.6, 3.6, 2);
    // as perninhas
    for (const px of [-1.2, 0.4, 1.8]) linha(g, ...T(px, 1.5), ...T(px + 0.6, 4), K, Math.max(1, Math.round(s * 0.6)));
    // o abdômen listrado (dobra quando ferroa) e o ferrão
    const ab = -0.15 + fe * 1.0, ca = Math.cos(ab), sa = Math.sin(ab);
    const AB = (lx, ly) => T(-2.2 + (lx * ca - ly * sa), 0.2 + (lx * sa + ly * ca));
    const C = AB(-4, 0);
    Rig.elipse(g, C, 4.6 * s + 1, 3.2 * s + 1, dir, null, K);
    Rig.elipse(g, C, 4.6 * s, 3.2 * s, dir, (lx, ly, n) => { const f = Math.floor((lx + 1) * 3.2) % 2; return f ? (n < -0.3 ? '#1c1418' : '#2a2026') : (n < -0.3 ? '#c99a12' : n > 0.4 ? '#ffe680' : '#f6c443'); });
    const [px1, py1] = AB(-8.4, 0), [px2, py2] = AB(-10.6, 0.4);
    linha(g, px1, py1, px2, py2, K, Math.max(1, Math.round(s * 0.7)));
    // o tórax peludo e a cabeça
    const Tc = T(0, 0);
    Rig.elipse(g, Tc, 2.8 * s + 1, 2.6 * s + 1, dir, null, K);
    Rig.elipse(g, Tc, 2.8 * s, 2.6 * s, dir, (lx, ly, n) => (n > 0.3 ? '#d8a84a' : n < -0.3 ? '#6a4a22' : '#a8783a'));
    const H = T(3.4, -0.4);
    Rig.elipse(g, H, 1.9 * s + 1, 2 * s + 1, dir, null, K);
    Rig.elipse(g, H, 1.9 * s, 2 * s, dir, (lx, ly) => (lx > 0.1 && ly < 0.1 && ly > -0.6 ? '#3a2e38' : '#1c1418'));
    linha(g, ...T(4, -2.2), ...T(5.6, -4), K, 1);
    // a asa da frente
    if (bate) asa(0.3, -5.6, 3.6, 1.7); else asa(-1.2, -4, 4, 2.2);
    return { ferrao: [px2, py2] };
  };
  // o ferrão com farpas no corte: de (x, y0) até a ponta (x2, y2), com o estojo de veneno em cima (pulsa)
  A.ferrao = function (g, x0, y0, x1, y1, s, pulsa) {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0)));
    const dx = (x1 - x0) / n, dy = (y1 - y0) / n, px = -dy, py = dx;
    // o fio escuro
    for (let i = 0; i <= n; i++) { const w = Math.max(1, Math.round((1 - i / n) * 2.2 * s + 0.6)); R(g, x0 + dx * i - w / 2, y0 + dy * i - w / 2, w, w, i % 5 < 2 ? '#3a2416' : '#2a1810'); }
    // as farpas (para trás, como anzóis)
    for (let i = Math.round(n * 0.2); i < n - 3; i += Math.max(4, Math.round(5 * s))) for (const lado of [-1, 1]) linha(g, x0 + dx * i, y0 + dy * i, x0 + dx * (i - 3 * s) + px * lado * 3 * s, y0 + dy * (i - 3 * s) + py * lado * 3 * s, '#2a1810', 1);
    // o estojo de veneno (bolsinha clara) em cima, pulsando
    const r = (4.5 + (pulsa || 0) * 1.2) * s;
    disco(g, x0 - dx * r * 0.9, y0 - dy * r * 0.9, r + 1, K); disco(g, x0 - dx * r * 0.9, y0 - dy * r * 0.9, r, '#efe6c8'); disco(g, x0 - dx * r * 0.9 - r * 0.3, y0 - dy * r * 0.9 - r * 0.3, Math.max(1, r * 0.4), '#ffffff');
    disco(g, x0 - dx * r * 0.9 + r * 0.25, y0 - dy * r * 0.9 + r * 0.2, Math.max(1, r * 0.35), '#f6d860');
    return [x0 - dx * r * 0.9, y0 - dy * r * 0.9];
  };

  /* ================================================================ A VIGA DE MADEIRA, AS SETAS, A MANCHA */
  A.viga = function (g, x, y, w, h) {
    R(g, x - 1, y - 1, w + 2, h + 2, K);
    R(g, x, y, w, h, '#d6a050');
    for (let i = 0; i < Math.round(w / 3); i++) { const xx = x + Math.round(hash(i * 3.1) * (w - 2)), yy = y + Math.round(hash(i * 5.7) * h), l = 3 + Math.round(hash(i) * 6); R(g, xx, yy, 1, Math.min(l, y + h - yy), hash(i * 2) > 0.5 ? '#a86f2e' : '#b88040'); }
    R(g, x, y, w, 1, '#f0c878'); R(g, x, y, 1, h, '#f0c878'); R(g, x + w - 2, y, 2, h, '#9a6428'); R(g, x, y + h - 2, w, 2, '#9a6428');
    for (const k of [0.33, 0.66]) R(g, x + Math.round(w * k), y + 1, 1, h - 2, '#b88040');
  };
  A.setaBaixo = function (g, cx, y, s) {
    const lin = ['..kkk..', '..k8k..', '..k8k..', '..k8k..', 'kkk8kkk', 'k88888k', '.k888k.', '..k8k..', '...k...'];
    for (let r = 0; r < lin.length; r++) for (let c = 0; c < 7; c++) { const ch = lin[r][c]; if (ch !== '.') R(g, cx + (c - 3) * s, y + r * s, s, s, ch === 'k' ? K : '#ffffff'); }
  };
  // a mancha roxa (anéis irregulares); fase: 0 vermelho · 1 roxo escuro · 2 roxo · 3 verde · 4 amarelo (interpola)
  const FASES_ROXO = [['#ec9a8a', '#de6a62', '#c8444e'], ['#a874a8', '#7a4690', '#552e70'], ['#b894c8', '#9468b4', '#74489e'], ['#c4c890', '#a0b070', '#86a060'], ['#eedc9e', '#e2cc7c', '#d4bc62']];
  A.mancha = function (g, cx, cy, r, fase, alfa) {
    if (r < 1) return;
    const i = Math.min(3, Math.floor(fase)), k = fase - i, c = [0, 1, 2].map((j) => Rig.mix(FASES_ROXO[i][j], FASES_ROXO[Math.min(4, i + 1)][j], k));
    g.globalAlpha = alfa == null ? 1 : alfa;
    const rr = Math.ceil(r * 1.25);
    for (let yy = -rr; yy <= rr; yy++) {
      let run = null, sx = 0;
      for (let xx = -rr; xx <= rr + 1; xx++) {
        let cor = null;
        if (xx <= rr) {
          const a = Math.atan2(yy, xx), m = r * (1 + 0.14 * Math.sin(3 * a + 1) + 0.08 * Math.sin(5 * a + 2)), d = Math.hypot(xx, yy) / m;
          if (d < 1) cor = d < 0.42 ? c[2] : d < 0.72 ? c[1] : (d < 0.9 || (xx + yy) % 2 === 0) ? c[0] : null;
        }
        if (cor !== run) { if (run) { g.fillStyle = run; g.fillRect(Math.round(cx) + sx, Math.round(cy) + yy, xx - sx, 1); } run = cor; sx = xx; }
      }
    }
    g.globalAlpha = 1;
  };
  // a pele por fora, de perto (para o braço / tornozelo): tom de pele com poros e pelinhos
  A.pelePerto = function (g, x, y, w, h, base, seed) {
    const t3 = Rig.tons(base || '#efbf94');
    R(g, x, y, w, h, t3[1]);
    for (let i = 0; i < w * h * 0.015; i++) R(g, x + hash(i * 1.7 + (seed || 0)) * w, y + hash(i * 2.9 + (seed || 0)) * h, 1, 1, hash(i) > 0.5 ? t3[0] : t3[2]);
  };

  /* ================================================================ A AMBULÂNCIA, A MACA, A CIDADE, O HOSPITAL */
  // a maca com rodinhas: (x, y) = o canto de cima-esquerda do colchão; devolve as alças e o ponto do paciente
  A.maca = function (g, x, y, w, s) {
    s = s || 1;
    const h = Math.max(2, Math.round(2 * s)), pe = Math.round(8 * s);
    for (const px of [x + 3 * s, x + w - 4 * s]) { R(g, px - 1, y + h, Math.max(2, s) + 2, pe + 1, K); R(g, px, y + h, Math.max(1, s), pe, '#9ca6b8'); Bio.disco(g, Math.round(px + s / 2), Math.round(y + h + pe + 1), Math.max(1, Math.round(1.5 * s)), K); }
    R(g, x - 1, y + h - 1, w + 2, Math.max(2, s) + 2, K); R(g, x, y + h, w, Math.max(1, s), '#c3ccd6');
    R(g, x - 1, y - 1, w + 2, h + 2, K); R(g, x, y, w, h, '#4ea2e3'); R(g, x, y, w, 1, '#aee3f7');
    return { alcas: [[x - 3 * s, y + h], [x + w + 3 * s, y + h]], deita: [x + w / 2, y], topo: y };
  };
  A.ambulancia = function (g, x, chao, o) {
    o = o || {};
    const s = o.s || 1, t = o.t || 0, L = Math.round(70 * s), H = Math.round(30 * s), y = chao - H - Math.round(5 * s);
    const cab = Math.round(18 * s), roda = o.anda ? Math.floor(t * 14) % 3 : 0;
    // a sombra no chão
    g.fillStyle = 'rgba(20,16,24,0.35)'; g.fillRect(x + 2, chao - 1, L, 3);
    // a carroceria (baú) e a cabine (à direita, olhando para a direita)
    R(g, x - 1, y - 1, L - cab + 2, H + 2, K);
    R(g, x, y, L - cab, H, '#f2f4f7'); R(g, x, y + H - 4 * s, L - cab, 4 * s, '#c9d0dc'); R(g, x, y, L - cab, 1, '#ffffff');
    R(g, x + L - cab - 1, y + 8 * s - 1, cab + 2, H - 8 * s + 2, K);
    R(g, x + L - cab, y + 8 * s, cab, H - 8 * s, '#f2f4f7'); R(g, x + L - cab, y + H - 4 * s, cab, 4 * s, '#c9d0dc');
    // o vidro da cabine (com reflexo) e o farol
    R(g, x + L - cab + 3 * s, y + 10 * s, cab - 6 * s, 7 * s, K); R(g, x + L - cab + 4 * s, y + 11 * s, cab - 8 * s, 5 * s, '#aee3f7'); R(g, x + L - cab + 5 * s, y + 11 * s, 2 * s, 5 * s, '#ffffff');
    R(g, x + L - 2 * s, y + H - 8 * s, 2 * s, 2 * s, '#ffe38a');
    if (o.farol) { g.globalAlpha = 0.22; for (let i = 0; i < 14 * s; i++) R(g, x + L + i, y + H - 9 * s - i * 0.25, 1, 4 * s + i * 0.5, '#ffe38a'); g.globalAlpha = 1; }
    // a faixa vermelha e a cruz (sem marca nenhuma)
    R(g, x, y + H - 11 * s, L, 3 * s, '#e04a3f');
    const cx = x + Math.round((L - cab) * 0.55), cy = y + Math.round(8 * s);
    R(g, cx - 4 * s, cy - 1 * s, 8 * s, 3 * s, '#e04a3f'); R(g, cx - 1 * s, cy - 4 * s, 3 * s, 9 * s, '#e04a3f');
    // as portas de trás (na esquerda): abrem (as folhas encolhem)
    const ab = o.portas || 0;
    if (ab > 0) {
      R(g, x, y + 2 * s, Math.round(10 * s), H - 5 * s, '#2b2f3e');
      R(g, x + 2 * s, y + H - 9 * s, Math.round(8 * s), 2 * s, '#596278');
      const fw = Math.max(1, Math.round(10 * s * (1 - ab)));
      R(g, x - fw - 1, y + 1, fw + 1, H - 2, K); R(g, x - fw, y + 2, fw, H - 4, '#e3e8ee');
    } else { R(g, x + Math.round(10 * s), y + 2 * s, 1, H - 5 * s, '#9ca6b8'); }
    // as luzes do teto (piscam vermelho / azul) com o brilho
    const on = Math.floor(t * 6) % 2;
    R(g, x + 4 * s - 1, y - 4 * s - 1, 16 * s + 2, 4 * s + 1, K);
    R(g, x + 4 * s, y - 4 * s, 8 * s, 3 * s, on ? '#ff5a4a' : '#7a1f2e'); R(g, x + 12 * s, y - 4 * s, 8 * s, 3 * s, on ? '#2c3a7a' : '#4ea2e3');
    g.globalAlpha = 0.28; disco(g, on ? x + 8 * s : x + 16 * s, y - 3 * s, 10 * s, on ? '#ff5a4a' : '#4ea2e3'); g.globalAlpha = 1;
    // as rodas (com os raios girando)
    for (const rx of [x + Math.round(13 * s), x + L - Math.round(12 * s)]) {
      disco(g, rx, chao - 4 * s, 5 * s, K); disco(g, rx, chao - 4 * s, 3 * s, '#596278'); disco(g, rx, chao - 4 * s, Math.max(1, s), '#c3ccd6');
      const a = roda * 2.1; R(g, rx + Math.cos(a) * 2.5 * s, chao - 4 * s + Math.sin(a) * 2.5 * s, 1, 1, K);
    }
    return { traseira: [x, y + H - 6 * s], L, H, y };
  };
  A.casas = (h) => guarda('casas' + h, 220, h, (g, w) => {
    const cores = ['#e8746a', '#f6c443', '#4ea2e3', '#3fae5a', '#e3bb88', '#a982e3', '#f0832a'];
    let x = 0, i = 0;
    while (x < w) {
      const cw = 24 + Math.round(hash(i) * 16), ch = Math.round(h * 0.45 + hash(i * 3) * h * 0.25), cor = cores[i % cores.length], y = h - ch;
      if (hash(i * 7) > 0.72) { // açaizeiro entre as casas
        R(g, x + 5, h - Math.round(h * 0.85), 1, Math.round(h * 0.85), '#3a2a1e'); for (let j = -6; j <= 6; j++) R(g, x + 5 + j, h - Math.round(h * 0.85) + Math.abs(j) / 2, 1, 2, '#2f5a2a');
        x += 14; i++; continue;
      }
      const t3 = Rig.tons(cor);
      R(g, x, y, cw, ch, K); R(g, x + 1, y + 1, cw - 2, ch - 1, t3[1]); R(g, x + cw - 4, y + 1, 3, ch - 1, t3[0]); R(g, x + 1, y + 1, cw - 2, 1, t3[2]);
      R(g, x - 2, y - 4, cw + 4, 5, '#6a3a2a'); for (let k = x - 1; k < x + cw + 2; k += 3) R(g, k, y - 4, 2, 1, '#a86c5a'); // telhado de telha
      R(g, x + 4, y + ch - 11, 6, 11, '#5e3a24'); R(g, x + 8, y + ch - 6, 1, 1, '#f6c443'); // porta
      R(g, x + cw - 12, y + 5, 7, 6, K); R(g, x + cw - 11, y + 6, 5, 4, hash(i * 5) > 0.3 ? '#ffe38a' : '#3b4250'); R(g, x + cw - 9, y + 6, 1, 4, K); // janela
      x += cw + 3; i++;
    }
  });
  A.hospital = function (g, SW, hor, t, portas) {
    const pw = Math.min(SW - 12, 210), px = Math.round((SW - pw) / 2), ph = Math.round(hor * 0.78), py = hor - ph;
    R(g, px - 1, py - 1, pw + 2, ph + 1, K); R(g, px, py, pw, ph, '#e3eef2'); R(g, px, py, pw, 2, '#f2f4f7'); R(g, px + pw - 4, py, 4, ph, '#c3d4dc');
    for (let yy = py + 24; yy < hor - 26; yy += 13) for (let xx = px + 8; xx < px + pw - 12; xx += 15) { R(g, xx, yy, 9, 8, K); R(g, xx + 1, yy + 1, 7, 6, hash(xx * 3 + yy) > 0.35 ? '#ffe38a' : '#5b6a86'); R(g, xx + 1, yy + 4, 7, 1, K); }
    // a placa: só o nome (sem logos)
    const nome = pw > 160 ? ['HOSPITAL 5 DE OUTUBRO'] : ['HOSPITAL', '5 DE OUTUBRO'];
    const plh = nome.length * 10 + 6, plw = Math.max(...nome.map((s) => Bio.larg(s, 1))) + 12, plx = Math.round(SW / 2 - plw / 2), ply = py + 4;
    R(g, plx - 1, ply - 1, plw + 2, plh + 2, K); R(g, plx, ply, plw, plh, '#2c5aa8'); R(g, plx, ply, plw, 1, '#4ea2e3');
    nome.forEach((s, i) => Bio.escreve(g, s, SW / 2, ply + 4 + i * 10, '#f2f4f7', { alinha: 'c' }));
    // a marquise vermelha com a cruz e a porta automática (abre)
    const ex = Math.round(SW / 2 - 18), ey = hor - 22;
    R(g, ex - 6, ey - 10, 48, 8, K); R(g, ex - 5, ey - 9, 46, 6, '#e04a3f'); R(g, ex + 15, ey - 9, 6, 6, '#f2f4f7'); R(g, ex + 17, ey - 9, 2, 6, '#e04a3f'); R(g, ex + 15, ey - 7, 6, 2, '#e04a3f');
    R(g, ex - 1, ey - 1, 38, 23, K); R(g, ex, ey, 36, 22, '#2b2f3e');
    const ab = Math.round((portas || 0) * 16);
    R(g, ex - ab, ey, 18, 22, '#aee3f7'); R(g, ex + 18 + ab, ey, 18, 22, '#aee3f7'); R(g, ex + 17 - ab, ey, 1, 22, K); R(g, ex + 18 + ab, ey, 1, 22, K);
    R(g, ex - ab + 2, ey + 2, 2, 18, '#ffffff'); R(g, ex + 20 + ab, ey + 2, 2, 18, '#ffffff');
    return { porta: [ex + 18, hor] };
  };
})();
