/* Venti Experience — o AVIÃO da Trivento Educação: um modelo só para o saguão, a pista e o voo de lado.

   O avião é montado como um modelo 3D pequeno (fuselagem em seções arredondadas, asas com espessura,
   estabilizadores, deriva, motores com pilone, trem de pouso com rodas duplas e portas) e pintado UMA vez
   num sprite, pixel a pixel, com profundidade (cada pixel guarda o que está mais perto da câmera). Assim
   nenhuma peça atravessa outra, as raízes da asa, dos estabilizadores e dos pilones ficam DENTRO do corpo
   (sem vão) e não há borda borrada: é pixel art quadradinha.

   Depois da pintura vêm os detalhes carimbados no pixel certo: janelas do mesmo tamanho e espaçamento
   (com moldura, reflexo e alguns passageiros), portas, porão de carga, flaps e ailerons, e o contorno.

     DL.AviaoModelo.iso({ rumo, trem, centro, pintura, k })  → { c, X0, Y0, pas }   (isométrico; rumo E, W, N, S, NE, SW; k = tamanho, 1 = o de sempre)
     DL.AviaoModelo.sombra({ rumo, trem, centro })        → { c, X0, Y0 }        (a sombra no chão)
     DL.AviaoModelo.lado({ pintura, trem, k })            → canvas 186 × 72 (k 0.36) (de lado, nariz para a direita)
     DL.AviaoModelo.vivo(g, s, X, Y, t)                    as pás dos motores girando (s desenhado em X, Y)

   Coordenadas do modelo: u para o nariz, v para a esquerda do avião, w para cima (= z do mundo). Com rumo E
   e centro [246, 496, 0] ele cai exatamente onde o avião antigo do aeroporto ficava (DL.Aeroporto.AV). */
(function () {
  'use strict';
  const DL = window.DL;
  const ROSA = '#fe0178', ROSA_ESC = '#b3004f';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

  /* ------------------------------------------------------------------ */
  /* A forma                                                             */
  /* ------------------------------------------------------------------ */
  const NARIZ = 210, CORPO1 = 154, CORPO0 = -126, CAUDA = -210;
  const EXP = 2 / 2.3; // seção um pouco "quadrada" (superelipse), como a de um avião de verdade
  // topo, base e meia-largura da fuselagem em cada u
  function perfil(u) {
    if (u > CORPO1) {
      const t = clamp((u - CORPO1) / (NARIZ - CORPO1), 0, 1);
      return { top: 38 + 30 * Math.pow(1 - Math.pow(t, 1.6), 0.55), bot: 38 - 16 * Math.pow(1 - Math.pow(t, 2.6), 0.5), hw: 20 * Math.pow(Math.max(0, 1 - Math.pow(t, 2.2)), 0.5) };
    }
    if (u < CORPO0) {
      const t = clamp((CORPO0 - u) / (CORPO0 - CAUDA), 0, 1);
      return { top: 68 - 5 * t * t, bot: 22 + 38 * Math.pow(t, 1.35), hw: 20 * (1 - 0.82 * Math.pow(t, 1.15)) };
    }
    return { top: 68, bot: 22, hw: 20 };
  }
  // a meia-largura da fuselagem na altura w (para pôr janelas e portas na superfície)
  function larguraEm(u, w) {
    const p = perfil(u), cz = (p.top + p.bot) / 2, rv = (p.top - p.bot) / 2;
    const c = Math.pow(clamp(Math.abs(w - cz) / Math.max(rv, 0.01), 0, 1), 1 / EXP);
    return p.hw * Math.pow(Math.max(0, 1 - c * c), EXP / 2);
  }
  // a carenagem da asa (a barriga mais funda no meio)
  const CAR = { u0: -22, u1: 88, cz: 27.5, rv: 8.5, hw: 22.5 };

  /* uma malha de triângulos: cada um com a peça (para a pintura) e dados extras */
  function Malha() { this.t = []; }
  Malha.prototype.tri = function (a, b, c, p, m) { this.t.push({ p: [a, b, c], part: p, m: m || null }); };
  Malha.prototype.quad = function (a, b, c, d, p, m) { this.tri(a, b, c, p, m); this.tri(a, c, d, p, m); };
  // liga dois anéis fechados (mesmo número de pontos)
  Malha.prototype.liga = function (A, B, p, m) { const n = A.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.quad(A[i], A[j], B[j], B[i], p, m); } };
  // tampa um anel (leque a partir do centro)
  Malha.prototype.tampa = function (A, p, m) {
    const c = [0, 0, 0]; for (const q of A) { c[0] += q[0] / A.length; c[1] += q[1] / A.length; c[2] += q[2] / A.length; }
    for (let i = 0; i < A.length; i++) this.tri(c, A[i], A[(i + 1) % A.length], p, m);
  };
  // uma placa: polígono plano (pontos 3D) com espessura ao longo de n
  Malha.prototype.placa = function (pts, n, th, p, m, centro) {
    const h = th / 2, F = pts.map((q) => [q[0] + n[0] * h, q[1] + n[1] * h, q[2] + n[2] * h]), B = pts.map((q) => [q[0] - n[0] * h, q[1] - n[1] * h, q[2] - n[2] * h]);
    const leque = (P) => { let c = centro; if (!c) { c = [0, 0, 0]; for (const q of P) { c[0] += q[0] / P.length; c[1] += q[1] / P.length; c[2] += q[2] / P.length; } } else c = [c[0], c[1], c[2]]; return c; };
    const cf = leque(pts), cF = [cf[0] + n[0] * h, cf[1] + n[1] * h, cf[2] + n[2] * h], cB = [cf[0] - n[0] * h, cf[1] - n[1] * h, cf[2] - n[2] * h];
    for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; this.tri(cF, F[i], F[j], p, m); this.tri(cB, B[j], B[i], p, m); this.quad(F[i], F[j], B[j], B[i], p, m); }
  };
  Malha.prototype.caixa = function (u0, u1, v0, v1, w0, w1, p, m) {
    const P = (u, v, w) => [u, v, w];
    const a = P(u0, v0, w0), b = P(u1, v0, w0), c = P(u1, v1, w0), d = P(u0, v1, w0), e = P(u0, v0, w1), f = P(u1, v0, w1), g = P(u1, v1, w1), h = P(u0, v1, w1);
    this.quad(a, b, c, d, p, m); this.quad(e, f, g, h, p, m); this.quad(a, b, f, e, p, m); this.quad(b, c, g, f, p, m); this.quad(c, d, h, g, p, m); this.quad(d, a, e, h, p, m);
  };
  // cilindro com o eixo em v (roda) ou em u (motor)
  function anelV(uc, wc, r, v, n) { const o = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; o.push([uc + Math.cos(a) * r, v, wc + Math.sin(a) * r]); } return o; }
  function anelU(u, vc, wc, r, n) { const o = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; o.push([u, vc + Math.cos(a) * r, wc + Math.sin(a) * r]); } return o; }

  /* uma superfície de sustentação (asa, estabilizador): perfil com bordo de ataque grosso e fuga fino */
  const PERFIL_ASA = [[0, -0.42], [0.06, -0.08], [0.3, 0], [1, -0.82], [0.3, -1], [0.06, -0.86]]; // [corda, fração da espessura (0 = topo)]
  function superficie(M, o, s) {
    const anel = (le, te, v, z, th) => PERFIL_ASA.map(([f, k]) => [lerp(le, te, f), s * v, z + 0.4 * th + k * th]);
    const R = anel(o.rootLE, o.rootTE, o.vRoot, o.zRoot, o.tRoot), T = anel(o.tipLE, o.tipTE, o.vTip, o.zTip, o.tTip);
    M.liga(R, T, o.part, { s, asa: o });
    M.tampa(T, o.part, { s, asa: o });
  }
  const ASA = { rootLE: 58, rootTE: -12, vRoot: 6, zRoot: 25.5, tRoot: 5, tipLE: -14, tipTE: -40, vTip: 138, zTip: 35, tTip: 1.4, part: 'asa' };
  const ESTAB = { rootLE: -148, rootTE: -198, vRoot: 3, zRoot: 58.5, tRoot: 3.2, tipLE: -186, tipTE: -207, vTip: 62, zTip: 62, tTip: 1, part: 'estab' };
  // um ponto no topo da asa: f = fração da corda (0 bordo de ataque, 1 fuga), a = |v|
  function topoAsa(o, f, a, s) {
    const k = clamp((a - o.vRoot) / (o.vTip - o.vRoot), 0, 1);
    const le = lerp(o.rootLE, o.tipLE, k), te = lerp(o.rootTE, o.tipTE, k), z = lerp(o.zRoot, o.zTip, k), th = lerp(o.tRoot, o.tTip, k);
    // o topo do perfil são os pontos 0..3 de PERFIL_ASA
    const j = f < PERFIL_ASA[1][0] ? 0 : f < PERFIL_ASA[2][0] ? 1 : 2, q = PERFIL_ASA[j], r = PERFIL_ASA[j + 1];
    const dz = lerp(q[1], r[1], (f - q[0]) / (r[0] - q[0]));
    return [lerp(le, te, f), s * a, z + 0.4 * th + dz * th + 0.15];
  }
  const MOTOR = { v: 64, w: 14 };
  const NAC = [[63, 9.4], [61, 10.3], [50, 10.7], [36, 10.3], [24, 8.9], [16, 7.4]];
  const TREM = { mu: 10, mv: 16, nu: 180 };

  function monta(trem) {
    const M = new Malha();
    // a fuselagem
    const US = [];
    for (let u = CAUDA; u < CORPO0; u += 6) US.push(u);
    for (let u = CORPO0; u < CORPO1; u += 20) US.push(u);
    for (let u = CORPO1; u < NARIZ - 0.5; u += 3) US.push(u);
    US.push(NARIZ - 0.6);
    const N = 22;
    const anelCorpo = (u) => {
      const p = perfil(u), cz = (p.top + p.bot) / 2, rv = (p.top - p.bot) / 2, o = [];
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        o.push([u, p.hw * Math.sign(s) * Math.pow(Math.abs(s), EXP), cz + rv * Math.sign(c) * Math.pow(Math.abs(c), EXP)]);
      }
      return o;
    };
    let ant = anelCorpo(US[0]);
    M.tampa(ant, 'corpo');
    for (let i = 1; i < US.length; i++) { const a = anelCorpo(US[i]); M.liga(ant, a, 'corpo'); ant = a; }
    M.tampa(ant, 'corpo');
    // a carenagem asa-fuselagem (a barriga mais funda entre as asas)
    {
      let pa = null;
      for (let u = CAR.u0; u <= CAR.u1 + 0.01; u += (CAR.u1 - CAR.u0) / 14) {
        const k = Math.sqrt(Math.max(0, 1 - Math.pow((u - (CAR.u0 + CAR.u1) / 2) / ((CAR.u1 - CAR.u0) / 2), 2)));
        const a = []; for (let i = 0; i < 16; i++) { const t = (i / 16) * Math.PI * 2; a.push([u, Math.cos(t) * CAR.hw * Math.max(0.15, k), CAR.cz + Math.sin(t) * CAR.rv * Math.max(0.15, k)]); }
        if (pa) M.liga(pa, a, 'carenagem'); else M.tampa(a, 'carenagem');
        pa = a;
      }
      M.tampa(pa, 'carenagem');
    }
    // asas (raiz dentro do corpo), winglets e luzes de navegação
    for (const s of [-1, 1]) {
      superficie(M, ASA, s);
      M.placa([[-15, s * 137.6, 34.6], [-40, s * 137.6, 34.8], [-46, s * 141, 50], [-36, s * 141, 50]], norm([0, s, -0.2]), 1.2, 'winglet', { s });
      M.caixa(-19, -15, s * 137 - 1, s * 137 + 1, 34.2, 36.4, s > 0 ? 'luzR' : 'luzG');
      M.caixa(-41, -38, s * 137 - 1, s * 137 + 1, 34.4, 36.2, 'luzB');
      superficie(M, ESTAB, s);
    }
    // a deriva, com o filete do dorso (o pé fica dentro do corpo)
    M.placa([[-104, 0, 64], [-140, 0, 77], [-184, 0, 126], [-215, 0, 126], [-211, 0, 58], [-120, 0, 58]], [0, 1, 0], 3.2, 'deriva', null, [-182, 0, 88]);
    M.caixa(-215.5, -211, -1, 1, 117, 121, 'luzB'); // a luz da cauda (no topo da deriva, atrás)
    // os motores: nacele, boca (o fan) e o escapamento, presos pelo pilone que entra na asa e na nacele
    for (const s of [-1, 1]) {
      const vc = s * MOTOR.v, wc = MOTOR.w;
      let pa = null;
      for (const [u, r] of NAC) { const a = anelU(u, vc, wc, r, 18); if (pa) M.liga(pa, a, 'motor', { s }); pa = a; }
      const bocaR = anelU(63, vc, wc, NAC[0][1], 18);
      M.tampa(bocaR, 'boca', { s, vc, wc });
      const e1 = anelU(16, vc, wc, 5.6, 12), e2 = anelU(5, vc, wc, 2.2, 12);
      M.liga(e1, e2, 'escape'); M.tampa(e2, 'escape');
      M.placa([[52, vc, 20.5], [12, vc, 20.5], [-6, vc, 26], [-6, vc, 30], [26, vc, 30], [46, vc, 25]], [0, 1, 0], 3.2, 'pilone');
    }
    // antenas e o beacon (vermelho) em cima e embaixo
    M.placa([[122, 0, 67], [114, 0, 67], [117, 0, 72.5], [120, 0, 72.5]], [0, 1, 0], 1.4, 'antena');
    M.placa([[96, 0, 22.8], [90, 0, 22.8], [92, 0, 17.5], [94, 0, 17.5]], [0, 1, 0], 1.4, 'antena');
    M.caixa(2, 6, -1.4, 1.4, 67.3, 69.6, 'beacon');
    M.caixa(2, 6, -1.4, 1.4, 17.4, 19.4, 'beacon');
    // o trem de pouso: pernas, rodas duplas e as portas abertas ao lado do compartimento
    if (trem) {
      const roda = (uc, v0, v1, r, nome) => { const a = anelV(uc, r + 0.2, r, v0, 14), b = anelV(uc, r + 0.2, r, v1, 14); M.liga(a, b, 'roda', { uc, wc: r + 0.2, r }); M.tampa(a, 'roda', { uc, wc: r + 0.2, r }); M.tampa(b, 'roda', { uc, wc: r + 0.2, r }); void nome; };
      for (const s of [-1, 1]) {
        const v = s * TREM.mv;
        M.caixa(TREM.mu - 1.3, TREM.mu + 1.3, v - 1.3, v + 1.3, 5, 22, 'perna');
        M.caixa(TREM.mu - 7, TREM.mu + 7, v - 0.8, v + 0.8, 4.2, 6, 'perna'); // o truque (bogie)
        for (const du of [-5, 5]) { roda(TREM.mu + du, v + 1.4, v + 4.4, 5, 'm'); roda(TREM.mu + du, v - 4.4, v - 1.4, 5, 'm'); }
        M.placa([[TREM.mu - 9, s * 24, 20.5], [TREM.mu + 11, s * 24, 20.5], [TREM.mu + 11, s * 25, 10], [TREM.mu - 9, s * 25, 10]], [0, 1, 0], 0.9, 'porta');
      }
      M.caixa(TREM.nu - 1.1, TREM.nu + 1.1, -1.1, 1.1, 4.5, 24, 'perna');
      roda(TREM.nu, 1.2, 3.6, 4.4, 'n'); roda(TREM.nu, -3.6, -1.2, 4.4, 'n');
      for (const s of [-1, 1]) M.placa([[TREM.nu - 9, s * 4.6, 24], [TREM.nu + 9, s * 4.6, 24.5], [TREM.nu + 9, s * 5.2, 16], [TREM.nu - 9, s * 5.2, 16]], [0, 1, 0], 0.8, 'porta');
    }
    return M;
  }

  /* ------------------------------------------------------------------ */
  /* As vistas: isométrica (4 rumos) e de lado                          */
  /* ------------------------------------------------------------------ */
  const ROT = {
    E: { f: (u, v) => [u, v], i: (x, y) => [x, y], du: 1 },
    W: { f: (u, v) => [-u, -v], i: (x, y) => [-x, -y], du: -1 },
    N: { f: (u, v) => [v, -u], i: (x, y) => [-y, x], du: 1 },
    S: { f: (u, v) => [-v, u], i: (x, y) => [y, -x], du: -1 },
    // na diagonal (de perfil na tela): NE anda para a direita da tela, SW para a esquerda (o cenário: pista ao fundo)
    NE: { f: (u, v) => [(u - v) * Math.SQRT1_2, (-u - v) * Math.SQRT1_2], i: (x, y) => [(x - y) * Math.SQRT1_2, (-x - y) * Math.SQRT1_2], du: 1, decal: Math.SQRT2 },
    SW: { f: (u, v) => [(-u + v) * Math.SQRT1_2, (u + v) * Math.SQRT1_2], i: (x, y) => [(y - x) * Math.SQRT1_2, (x + y) * Math.SQRT1_2], du: -1, decal: Math.SQRT2 },
  };
  const SOL_ISO = norm([0.42, 0.62, 0.66]);
  // (k: o tamanho; 1 = o avião de sempre. Menor que 1 = um avião menor, lá no pátio de Confins)
  function vistaIso(rumo, centro, k) {
    const r = ROT[rumo] || ROT.E, C = centro || [0, 0, 0], E = k || 1;
    return {
      iso: true, decal: (r.decal || 1) * E, du: r.du, passoJanela: 6 / E, k: E,
      // modelo → mundo
      mundo: (p) => { const q = r.f(p[0], p[1]); return [q[0] * E + C[0], q[1] * E + C[1], p[2] * E + C[2]]; },
      vetor: (n) => { const q = r.f(n[0], n[1]); return [q[0], q[1], n[2]]; },
      proj: (P) => [P[0] - P[1], (P[0] + P[1]) / 2 - P[2], P[0] + P[1] + P[2]],
      // tela + profundidade → modelo
      volta: (X, Y, D, o) => { const s = (Y + D) / 1.5, z = D - s, x = (s + X) / 2, y = (s - X) / 2, q = r.i((x - C[0]) / E, (y - C[1]) / E); o = o || [0, 0, 0]; o[0] = q[0]; o[1] = q[1]; o[2] = (z - C[2]) / E; return o; },
      cam: norm([1, 1, 1]), sol: SOL_ISO,
    };
  }
  const K_LADO = 0.36, ELEV = 0.24; // (um pouco de cima: aparece o topo das asas)
  function vistaLado(kk) {
    const c = Math.cos(ELEV), s = Math.sin(ELEV), k = kk || K_LADO;
    return {
      iso: false, decal: k, du: 1, passoJanela: 4 / k,
      mundo: (p) => p, vetor: (n) => n,
      proj: (P) => [P[0] * k, -(P[2] * c + P[1] * s) * k, (-P[1] * c + P[2] * s) * k],
      volta: (X, Y, D, o) => { const Yp = -Y / k, Dp = D / k; o = o || [0, 0, 0]; o[0] = X / k; o[1] = Yp * s - Dp * c; o[2] = Yp * c + Dp * s; return o; },
      cam: [0, -c, s], sol: norm([0.3, -0.62, 0.72]),
    };
  }

  /* ------------------------------------------------------------------ */
  /* A pintura (Trivento Educação, ou outra companhia ao fundo)          */
  /* ------------------------------------------------------------------ */
  const PINTURA_TRIVENTO = { nome: 'TRIVENTO EDUCAÇÃO', faixa: ROSA, faixa2: ROSA_ESC, cauda: ROSA, winglet: ROSA, motor: ROSA, logo: true };
  const BRANCO = hex('#f6f7fa'), BARRIGA = hex('#e0e4eb');
  const C = (h) => hex(h);
  const COR = {
    asa: C('#e4e8ee'), asaBaixo: C('#cdd3dc'), asaBordo: C('#c3c9d3'), estab: C('#e6e9ef'), motor: C('#f1f3f6'), lip: C('#cfd4dc'), lipEsc: C('#9aa3b0'),
    fan: C('#1b1e24'), pa: C('#5d6573'), cone: C('#d5dae2'), escape: C('#7d8590'), escapeIn: C('#3a3f47'), pilone: C('#e3e7ec'), perna: C('#aab1bb'),
    pneu: C('#24272d'), cubo: C('#b4bbc5'), porta: C('#eceef2'), antena: C('#b8bec8'), baia: C('#30343c'),
    vidro: C('#26304a'), vidroBrilho: C('#6b7da3'), moldura: C('#d2d7df'), luzR: C('#ff3b4a'), luzG: C('#38f08a'), luzB: C('#ffffff'), beacon: C('#ff3030'),
  };
  function prepPintura(P, vista) {
    const k = vista.decal, o = Object.assign({}, PINTURA_TRIVENTO, P || {});
    o.cFaixa = C(o.faixa); o.cFaixa2 = C(o.faixa2 || o.faixa); o.cCauda = C(o.cauda); o.cWinglet = C(o.winglet); o.cMotor = o.motor ? C(o.motor) : null;
    // o nome (fonte 3 × 5 ampliada): máscara de pixels, centrada em u = 30
    if (o.nome) {
      // (com margem em cima e embaixo para os acentos e a cedilha, que saem da célula 3 × 5)
      const fk = vista.iso && (vista.k || 1) > 0.8 ? 2 : 1, tw = DL.Arte.textW(o.nome, fk), mg = 3 * fk, th = 5 * fk + 2 * mg, cv = DL.mk(tw, th), g = cv.getContext('2d');
      DL.Arte.text(g, o.nome, 0, mg, fk, '#000');
      const d = g.getImageData(0, 0, tw, th).data, m = new Uint8Array(tw * th);
      for (let i = 0; i < tw * th; i++) m[i] = d[i * 4 + 3] > 100 ? 1 : 0;
      o.txt = { m, w: tw, h: th, u0: 30 - tw / (2 * k), topo: (vista.iso ? 46.5 : 44.5) + mg / k };
    }
    // o logo na deriva
    if (o.logo && DL.logoTrivento) {
      const r = vista.iso ? Math.max(6, Math.round(15 * (vista.k || 1))) : 7, cv = DL.mk(2 * r + 3, 2 * r + 3), g = cv.getContext('2d');
      DL.logoTrivento(g, r + 1, r + 1, r, '#ffffff');
      o.lg = { d: g.getImageData(0, 0, cv.width, cv.height).data, w: cv.width, h: cv.height, r: r + 1, u: -186, w0: 98 };
    }
    return o;
  }

  /* ------------------------------------------------------------------ */
  /* O pintor de pixels (com profundidade)                               */
  /* ------------------------------------------------------------------ */
  function renderiza(M, vista, P, trem) {
    const T = M.t, nT = T.length;
    // projeta tudo e acha o tamanho
    const pr = new Float64Array(nT * 9), nw = new Float32Array(nT * 3), nl = new Float32Array(nT * 3);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < nT; i++) {
      const t = T[i];
      for (let j = 0; j < 3; j++) { const q = vista.proj(vista.mundo(t.p[j])); pr[i * 9 + j * 3] = q[0]; pr[i * 9 + j * 3 + 1] = q[1]; pr[i * 9 + j * 3 + 2] = q[2]; x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
      const a = t.p[0], b = t.p[1], c = t.p[2], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      let n = norm([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]), w = vista.vetor(n);
      // num sólido fechado, toda face que aparece olha para a câmera: vira a normal para ela
      if (w[0] * vista.cam[0] + w[1] * vista.cam[1] + w[2] * vista.cam[2] < 0) { n = [-n[0], -n[1], -n[2]]; w = [-w[0], -w[1], -w[2]]; }
      nl[i * 3] = n[0]; nl[i * 3 + 1] = n[1]; nl[i * 3 + 2] = n[2]; nw[i * 3] = w[0]; nw[i * 3 + 1] = w[1]; nw[i * 3 + 2] = w[2];
    }
    const X0 = Math.floor(x0) - 2, Y0 = Math.floor(y0) - 2, W = Math.ceil(x1) - X0 + 3, H = Math.ceil(y1) - Y0 + 3;
    const zb = new Float32Array(W * H).fill(-1e9), id = new Int32Array(W * H).fill(-1);
    for (let i = 0; i < nT; i++) {
      const o = i * 9, ax = pr[o] - X0, ay = pr[o + 1] - Y0, ad = pr[o + 2], bx = pr[o + 3] - X0, by = pr[o + 4] - Y0, bd = pr[o + 5], cx = pr[o + 6] - X0, cy = pr[o + 7] - Y0, cd = pr[o + 8];
      const ar = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (Math.abs(ar) < 1e-9) continue;
      const mx = Math.max(0, Math.floor(Math.min(ax, bx, cx))), Mx = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
      const my = Math.max(0, Math.floor(Math.min(ay, by, cy))), My = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
      for (let py = my; py <= My; py++) {
        const y = py + 0.5;
        for (let px = mx; px <= Mx; px++) {
          const x = px + 0.5;
          const w0 = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / ar;
          if (w0 < -1e-4) continue;
          const w1 = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / ar;
          if (w1 < -1e-4) continue;
          const w2 = 1 - w0 - w1;
          if (w2 < -1e-4) continue;
          const d = w0 * ad + w1 * bd + w2 * cd, k = py * W + px;
          if (d > zb[k]) { zb[k] = d; id[k] = i; }
        }
      }
    }
    // a pintura de cada pixel
    const img = new Uint8ClampedArray(W * H * 4), fans = [];
    const L = vista.sol, q = [0, 0, 0], n = [0, 0, 0]; // (reaproveitados: nada de lixo por pixel)
    for (let k = 0; k < W * H; k++) {
      const i = id[k];
      if (i < 0) continue;
      const t = T[i], X = (k % W) + X0 + 0.5, Y = Math.floor(k / W) + Y0 + 0.5;
      vista.volta(X, Y, zb[k], q);
      n[0] = nl[i * 3]; n[1] = nl[i * 3 + 1]; n[2] = nl[i * 3 + 2];
      const r = tinta(t.part, q, n, t.m, P, vista, trem), o = k * 4;
      if (!EMITE) {
        // luz em faixas: poucos tons, sem degradê
        const m0 = nw[i * 3], m1 = nw[i * 3 + 1], m2 = nw[i * 3 + 2];
        let l = 0.66 + 0.4 * Math.max(0, m0 * L[0] + m1 * L[1] + m2 * L[2]) - (m2 < -0.45 ? 0.1 : 0);
        l = Math.round(l / 0.065) * 0.065;
        img[o] = r[0] * l + 8 * (l - 0.72); img[o + 1] = r[1] * l + 3 * (l - 0.72); img[o + 2] = r[2] * l - 5 * (l - 0.72);
      } else { img[o] = r[0]; img[o + 1] = r[1]; img[o + 2] = r[2]; }
      img[o + 3] = 255;
      if (FAN) { fans.push({ k, a: FAN.a, r: FAN.r, s: FAN.s }); FAN = null; }
    }
    return { W, H, X0, Y0, zb, id, img, fans, T };
  }

  /* a tinta de cada peça (devolve [r, g, b]; EMITE = luz própria; FAN = pixel da boca do motor) */
  let EMITE = false, FAN = null;
  function tinta(part, q, n, m, P, vista, trem) {
    EMITE = false; FAN = null;
    const u = q[0], v = q[1], w = q[2];
    switch (part) {
      case 'corpo': {
        const pf = perfil(u);
        // o para-brisa: painéis definidos que acompanham o nariz (montantes claros entre eles)
        if (u > 180 && u < 201.5) {
          // o para-brisa: na FRENTE do nariz, onde o teto desce (os painéis da frente olham para a frente)
          // e dando a volta para os lados; peitoril reto que desce um pouco para o nariz
          const sill = 47 - (u - 180) * 0.2, topo = Math.min(sill + 7, pf.top - 1.6);
          if (w > sill && w < topo) {
            const av = Math.abs(v);
            // os montantes: dois de cada lado (entre os painéis) e um no meio da frente
            if (Math.abs(u - 187.5) < 0.9 || Math.abs(u - 195) < 0.8 || av < 0.9) return COR.moldura;
            EMITE = true;
            return (w > topo - 1.4 && ((u > 189 && u < 192) || (u > 196.5 && u < 198.5))) ? COR.vidroBrilho : COR.vidro;
          }
          if (w > sill - 0.9 && w <= sill) return COR.moldura;
        }
        // a faixa rosa que segue até o nariz e a barriga cinza
        if (u > -158 && w >= 31 && w < 33.6) return P.cFaixa;
        if (u > -150 && w >= 30 && w < 31) return P.cFaixa2;
        if (w < 29.8) return BARRIGA;
        return BRANCO;
      }
      case 'carenagem': {
        // o compartimento do trem (aberto: escuro)
        if (trem && n[2] < -0.3 && Math.abs(u - TREM.mu) < 9 && Math.abs(v) > 7 && Math.abs(v) < 23) return COR.baia;
        return BARRIGA;
      }
      case 'asa': case 'estab': {
        const o = m.asa, s = m.s, a = Math.abs(v), kk = clamp((a - o.vRoot) / (o.vTip - o.vRoot), 0, 1);
        const le = lerp(o.rootLE, o.tipLE, kk), te = lerp(o.rootTE, o.tipTE, kk), f = (le - u) / (le - te);
        void s;
        if (n[2] < -0.2) return COR.asaBaixo;
        if (f < 0.05) return COR.asaBordo;
        return part === 'asa' ? COR.asa : COR.estab;
      }
      case 'winglet': return P.cWinglet;
      case 'deriva': {
        // a ponta de cima mais escura (acabamento)
        if (w > 122) return P.cFaixa2;
        return P.cCauda;
      }
      case 'motor': {
        if (P.cMotor && u > 31 && u < 35) return P.cMotor;
        return COR.motor;
      }
      case 'boca': {
        const dv = v - m.vc, dw = w - m.wc, r = Math.hypot(dv, dw);
        if (r > 8.2) return COR.lip;
        if (r > 7.3) return COR.lipEsc;
        EMITE = true;
        if (r < 1.9) return COR.cone;
        const a = Math.atan2(dw, dv * m.s);
        FAN = { a, r, s: m.s };
        return pa(a, r, 0);
      }
      case 'escape': return u < 8 ? COR.escapeIn : COR.escape;
      case 'pilone': return COR.pilone;
      case 'perna': return COR.perna;
      case 'roda': {
        if (Math.abs(n[1]) > 0.7 && Math.hypot(u - m.uc, w - m.wc) < m.r * 0.45) return COR.cubo;
        return COR.pneu;
      }
      case 'porta': return COR.porta;
      case 'antena': return COR.antena;
      case 'luzR': EMITE = true; return COR.luzR;
      case 'luzG': EMITE = true; return COR.luzG;
      case 'luzB': EMITE = true; return COR.luzB;
      case 'beacon': EMITE = true; return COR.beacon;
    }
    return BRANCO;
  }
  // as pás do fan: 9 pás; f (0..3) gira um quarto do espaço entre elas
  function pa(a, r, f) {
    const x = ((a / (Math.PI * 2)) * 9 + f / 4 + r * 0.05) % 1, y = (x + 1) % 1;
    return y < 0.5 ? (r > 5.5 ? COR.pa : [70, 77, 88]) : COR.fan;
  }

  /* ------------------------------------------------------------------ */
  /* Os detalhes carimbados (janelas, portas, flaps) e o contorno         */
  /* ------------------------------------------------------------------ */
  function detalhes(R, M, vista, P, trem) {
    const { W, H, X0, Y0, zb, id, img, T } = R;
    const ve = (p) => vista.proj(vista.mundo(p));
    const parte = (k) => (id[k] >= 0 ? T[id[k]].part : null);
    const poe = (x, y, c) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const k = y * W + x; img[k * 4] = c[0]; img[k * 4 + 1] = c[1]; img[k * 4 + 2] = c[2]; img[k * 4 + 3] = 255; };
    // um ponto 3D está à vista? (o pixel dele mostra aquela peça, na mesma profundidade)
    const visivel = (p, partes, tol) => {
      const s = ve(p), x = Math.floor(s[0] - X0), y = Math.floor(s[1] - Y0);
      if (x < 0 || y < 0 || x >= W || y >= H) return null;
      const k = y * W + x;
      if (id[k] < 0 || !partes.includes(parte(k)) || Math.abs(zb[k] - s[2]) > (tol || 1.6)) return null;
      return [x, y];
    };
    // um risco sobre a superfície (portas, flaps): amostra fina e só onde aparece
    const risco = (a, b, cor, partes) => {
      const sa = ve(a), sb = ve(b), n = Math.ceil(Math.hypot(sb[0] - sa[0], sb[1] - sa[1]) * 2) + 1;
      for (let i = 0; i <= n; i++) { const k = i / n, p = [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)], q = visivel(p, partes, 2.2); if (q) poe(q[0], q[1], cor); }
    };
    const naPele = (u, w, s) => [u, s * (larguraEm(u, w) + 0.05), w];
    const PORTAS = [[136, 146, 33.5, 57], [-118, -109, 34, 56.5]], SAIDAS = [[13, 19, 47.5, 57], [35, 41, 47.5, 57]], PORAO = [[98, 113, 23.5, 30]];
    const linhaPorta = C(vista.iso ? '#c1c7d0' : '#dfe2e8');
    for (const s of [-1, 1]) {
      // (de lado, pequeno, só as duas portas e num tom mais leve)
      for (const [ua, ub, wa, wb] of vista.iso ? PORTAS.concat(SAIDAS, PORAO) : PORTAS) {
        risco(naPele(ua, wa, s), naPele(ub, wa, s), linhaPorta, ['corpo']); risco(naPele(ua, wb, s), naPele(ub, wb, s), linhaPorta, ['corpo']);
        risco(naPele(ua, wa, s), naPele(ua, wb, s), linhaPorta, ['corpo']); risco(naPele(ub, wa, s), naPele(ub, wb, s), linhaPorta, ['corpo']);
      }
      // flaps e ailerons (no topo da asa), com os cortes entre eles
      const fl = C('#aab2be');
      risco(topoAsa(ASA, 0.74, 14, s), topoAsa(ASA, 0.74, 98, s), fl, ['asa']);
      risco(topoAsa(ASA, 0.72, 101, s), topoAsa(ASA, 0.72, 128, s), fl, ['asa']);
      for (const a of [14, 56, 98, 101, 128]) risco(topoAsa(ASA, a > 99 ? 0.72 : 0.74, a, s), topoAsa(ASA, 0.99, a, s), fl, ['asa']);
      risco(topoAsa(ESTAB, 0.7, 8, s), topoAsa(ESTAB, 0.7, 58, s), fl, ['estab']);
    }
    // as portas do trem fechadas (recolhido): só a emenda na barriga
    if (!trem) for (const s of [-1, 1]) { const c = C('#b9c0ca'); risco([TREM.mu - 9, s * 8, 19.6], [TREM.mu + 9, s * 8, 19.6], c, ['carenagem']); risco([TREM.mu - 9, s * 21, 21.6], [TREM.mu + 9, s * 21, 21.6], c, ['carenagem']); }
    // as janelas: mesmo tamanho, mesmo espaçamento (passo par: na tela elas andam um número inteiro de pixels)
    const pula = (u) => PORTAS.concat(SAIDAS).some(([a, b]) => u > a - 3.5 && u < b + 3.5);
    const vidro = COR.vidro, vidroAlto = C('#3a4766'), brilho = C('#a3b3d3'), mold = C('#d9dde4');
    const cabelo = [C('#1a1210'), C('#5a3a24'), C('#c98a3c'), C('#2a1c16')];
    const gente = [C('#c98e66'), C('#3a2a1c'), C('#e0ac7e'), C('#8d5a3b'), C('#f2c8a0')];
    const passo = vista.passoJanela, iso = vista.iso;
    for (const s of [-1, 1]) {
      for (let i = 0, u = -104; u < 132; i++, u = -104 + i * passo) {
        if (pula(u)) continue;
        const q = visivel(naPele(u, 52.5, s), ['corpo'], 2.5);
        if (!q) continue;
        const [x, y] = q;
        if (iso) {
          // moldura clara, vidro 2 × 3, reflexo no canto e, em algumas, alguém sentado
          // moldura (só em cima e embaixo, discreta), vidro 2 × 3 com reflexo no canto e, em algumas, alguém sentado
          poe(x, y - 2, mold); poe(x + 1, y - 2, mold); poe(x, y + 2, mold); poe(x + 1, y + 2, mold);
          poe(x, y - 1, brilho); poe(x + 1, y - 1, vidroAlto);
          poe(x, y, vidro); poe(x + 1, y, vidro); poe(x, y + 1, vidro); poe(x + 1, y + 1, vidro);
          const h = Math.abs(Math.sin(i * 12.9898 + s * 78.233) * 43758.5453) % 1;
          if (h < 0.5) { poe(x + (h < 0.25 ? 0 : 1), y + 1, gente[Math.floor(h * 13) % gente.length]); poe(x + (h < 0.25 ? 0 : 1), y, cabelo[Math.floor(h * 7) % cabelo.length]); }
        } else {
          poe(x, y, vidro); poe(x + 1, y, vidro); poe(x, y - 1, brilho); poe(x + 1, y - 1, vidro);
        }
      }
    }
    // o nome e o logo: carimbados em pixels inteiros, na inclinação da tela (um degrau a cada 2 colunas no
    // isométrico), sempre lidos da esquerda para a direita
    const inclina = (() => { const a = ve([0, 0, 45]), b = ve([10, 0, 45]); return Math.abs(b[0] - a[0]) < 1e-6 ? 0 : (b[1] - a[1]) / (b[0] - a[0]); })();
    const desce = (tx) => (inclina > 0.1 ? Math.floor(tx / 2) : inclina < -0.1 ? -Math.floor(tx / 2) : 0);
    const carimbo = (larg, alt, pega, uIni, uFim, wTopo, vDe, partes, cor) => {
      const u0 = vista.du > 0 ? uIni : uFim;
      for (const s of [-1, 1]) {
        const a = ve([u0, vDe(u0, wTopo, s), wTopo]), XA = Math.round(a[0] - X0), YA = Math.round(a[1] - Y0);
        for (let ty = 0; ty < alt; ty++) for (let tx = 0; tx < larg; tx++) {
          const c = pega(tx, ty); if (!c) continue;
          const x = XA + tx, y = YA + ty + desce(tx);
          if (x < 0 || y < 0 || x >= W || y >= H) continue;
          const k = y * W + x;
          if (id[k] < 0 || !partes.includes(parte(k))) continue;
          const q = vista.volta(x + X0 + 0.5, y + Y0 + 0.5, zb[k]);
          if (q[1] * s <= 0) continue; // (só do lado que aparece)
          poe(x, y, c === true ? cor : c);
        }
      }
    };
    if (P.txt) {
      const t = P.txt, L = t.w / vista.decal;
      carimbo(t.w, t.h, (tx, ty) => t.m[ty * t.w + tx] === 1, t.u0, t.u0 + L, t.topo, (u, w, s) => s * larguraEm(u, w), ['corpo'], P.cFaixa);
    }
    if (P.lg) {
      const l = P.lg, L = l.w / vista.decal, uI = l.u - l.r / vista.decal;
      carimbo(l.w, l.h, (tx, ty) => { const o = (ty * l.w + (vista.du > 0 ? tx : l.w - 1 - tx)) * 4; return l.d[o + 3] > 100 ? [l.d[o], l.d[o + 1], l.d[o + 2]] : null; }, uI, uI + L, l.w0 + l.r / vista.decal, (u, w, s) => s * 1.6, ['deriva'], null);
    }
    // o contorno: a borda de dentro da silhueta escurece; e onde uma peça passa na frente de outra, um traço fino
    const base = new Uint8ClampedArray(img);
    const cheio = (x, y) => x >= 0 && y >= 0 && x < W && y < H && base[(y * W + x) * 4 + 3] > 0;
    const CONT = [44, 36, 66], VIZ = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = y * W + x;
      if (!base[k * 4 + 3]) continue;
      let borda = !cheio(x - 1, y) || !cheio(x + 1, y) || !cheio(x, y - 1) || !cheio(x, y + 1), mix = 0.5;
      if (!borda) {
        // atrás de uma peça bem mais perto (salto de profundidade): traço mais leve
        for (let d = 0; d < 4; d++) {
          const j = (y + VIZ[d][1]) * W + x + VIZ[d][0];
          if (zb[j] - zb[k] > (vista.iso ? 7 * (vista.k || 1) : 3) && T[id[j]].part !== T[id[k]].part) { borda = true; mix = 0.28; break; }
        }
      }
      if (borda) for (let c = 0; c < 3; c++) img[k * 4 + c] = lerp(base[k * 4 + c], CONT[c], mix);
    }
  }

  /* as pás girando: para cada motor, 4 quadros pequenos só com os pixels do fan */
  function pas(R) {
    const { W, fans } = R, out = [];
    for (const s of [-1, 1]) {
      const px = fans.filter((f) => f.s === s);
      if (!px.length) continue;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const f of px) { const x = f.k % W, y = Math.floor(f.k / W); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const w = x1 - x0 + 1, h = y1 - y0 + 1, quadros = [];
      for (let q = 0; q < 4; q++) {
        const cv = DL.mk(w, h), g = cv.getContext('2d'), d = g.createImageData(w, h);
        for (const f of px) { const x = (f.k % W) - x0, y = Math.floor(f.k / W) - y0, c = pa(f.a, f.r, q), o = (y * w + x) * 4; d.data[o] = c[0]; d.data[o + 1] = c[1]; d.data[o + 2] = c[2]; d.data[o + 3] = 255; }
        g.putImageData(d, 0, 0); quadros.push(cv);
      }
      out.push({ x: x0, y: y0, q: quadros });
    }
    return out;
  }

  const CACHE = {};
  function iso(o) {
    o = o || {};
    const rumo = o.rumo || 'E', trem = o.trem == null ? 1 : o.trem ? 1 : 0, centro = o.centro || [0, 0, 0];
    const chave = ['iso', rumo, trem, centro.join(','), JSON.stringify(o.pintura || null)].concat(o.k && o.k !== 1 ? [o.k] : []).join('|');
    if (CACHE[chave]) return CACHE[chave];
    const vista = vistaIso(rumo, centro, o.k), P = prepPintura(o.pintura, vista), M = monta(trem), R = renderiza(M, vista, P, trem);
    detalhes(R, M, vista, P, trem);
    const c = DL.mk(R.W, R.H), g = c.getContext('2d');
    g.putImageData(new ImageData(R.img, R.W, R.H), 0, 0);
    return (CACHE[chave] = { c, X0: R.X0, Y0: R.Y0, pas: pas(R) });
  }
  // a sombra: o modelo achatado no chão na direção do sol (cai para o noroeste), uma silhueta só
  function sombra(o) {
    o = o || {};
    const rumo = o.rumo || 'E', trem = o.trem == null ? 1 : o.trem ? 1 : 0, centro = o.centro || [0, 0, 0];
    const chave = ['sombra', rumo, trem, centro.join(',')].concat(o.k && o.k !== 1 ? [o.k] : []).join('|');
    if (CACHE[chave]) return CACHE[chave];
    const base = vistaIso(rumo, centro, o.k), M = monta(trem);
    const vista = Object.assign({}, base, { mundo: (p) => { const q = base.mundo(p); return [q[0] - q[2] * 0.45, q[1] - q[2] * 0.45, 0]; } });
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const pr = M.t.map((t) => t.p.map((p) => { const s = vista.proj(vista.mundo(p)); x0 = Math.min(x0, s[0]); x1 = Math.max(x1, s[0]); y0 = Math.min(y0, s[1]); y1 = Math.max(y1, s[1]); return s; }));
    const X0 = Math.floor(x0) - 2, Y0 = Math.floor(y0) - 2, W = Math.ceil(x1) - X0 + 3, H = Math.ceil(y1) - Y0 + 3;
    const d = new Uint8ClampedArray(W * H * 4);
    for (const [a, b, c] of pr) {
      const ax = a[0] - X0, ay = a[1] - Y0, bx = b[0] - X0, by = b[1] - Y0, cx = c[0] - X0, cy = c[1] - Y0, ar = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (Math.abs(ar) < 1e-9) continue;
      const mx = Math.max(0, Math.floor(Math.min(ax, bx, cx))), Mx = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
      const my = Math.max(0, Math.floor(Math.min(ay, by, cy))), My = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
      for (let py = my; py <= My; py++) for (let px = mx; px <= Mx; px++) {
        const o = (py * W + px) * 4 + 3;
        if (d[o]) continue;
        const x = px + 0.5, y = py + 0.5, w0 = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / ar, w1 = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / ar;
        if (w0 >= -1e-4 && w1 >= -1e-4 && 1 - w0 - w1 >= -1e-4) d[o] = 255;
      }
    }
    const c = DL.mk(W, H);
    c.getContext('2d').putImageData(new ImageData(d, W, H), 0, 0);
    return (CACHE[chave] = { c, X0, Y0 });
  }
  // de lado (o voo): 186 × 72, o eixo do corpo em y = 40 e o meio em x = 93 (como o avião antigo do voo.js)
  function lado(o) {
    o = o || {};
    const kk = o.k || K_LADO, f = kk / K_LADO; // (k: o tamanho; o cenário usa aviões pequenos, lá longe)
    const chave = 'lado|' + JSON.stringify(o.pintura || null) + '|' + (o.trem ? 1 : 0) + '|' + kk;
    if (CACHE[chave]) return CACHE[chave];
    const vista = vistaLado(kk), P = prepPintura(o.pintura, vista), M = monta(o.trem ? 1 : 0), R = renderiza(M, vista, P, o.trem ? 1 : 0);
    detalhes(R, M, vista, P, o.trem ? 1 : 0);
    const cw = Math.ceil(186 * f), ch = Math.ceil(72 * f), c = DL.mk(cw, ch), g = c.getContext('2d'), tmp = DL.mk(R.W, R.H);
    tmp.getContext('2d').putImageData(new ImageData(R.img, R.W, R.H), 0, 0);
    const eixo = vista.proj([0, 0, 45]);
    g.drawImage(tmp, Math.round(cw / 2 + R.X0 - eixo[0]), Math.round(40 * f + R.Y0 - eixo[1]));
    c.ancora = [Math.round(cw / 2), Math.round(40 * f)]; c.k = kk; // (onde fica o meio do avião, z 45)
    // onde ficam as luzes (em relação ao meio do avião, para o voo piscar o beacon e o strobe)
    const pt = (p) => { const s = vista.proj(p); return [Math.round(s[0] - eixo[0]), Math.round(s[1] - eixo[1])]; };
    c.luzes = { beacon: pt([4, 0, 69]), strobe: pt([-40, -137, 35.5]) };
    return (CACHE[chave] = c);
  }
  // as pás girando por cima do sprite (s desenhado em X, Y)
  function vivo(g, s, X, Y, t) {
    if (!s || !s.pas) return;
    const q = Math.floor((t || 0) * 16) & 3;
    for (const p of s.pas) g.drawImage(p.q[q], X + p.x, Y + p.y);
  }

  DL.AviaoModelo = { iso, sombra, lado, vivo, perfil, PINTURA_TRIVENTO };
})();
