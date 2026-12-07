/* Trivento Experience — BIOMEDICINA · O PERSONAGEM CONECTADO (rig) — rodada 3

   O boneco das cutscenes visto de LADO, montado por ARTICULAÇÕES:
       quadril → tronco → pescoço → cabeça
       ombro → cotovelo → mão           (braço de trás e da frente)
       quadril → joelho → tornozelo → pé (perna de trás e da frente)
   Cada osso COMEÇA exatamente onde o anterior TERMINA (cinemática direta). Uma pose é só uma lista de
   ÂNGULOS: perna, pé e tronco nunca têm coordenadas próprias, então nenhuma parte pode "soltar" do corpo.
   (Esse era o bug da perna do pescador: ver docs/biomedicina-bugs-cutscenes.md.)

   O tamanho (tam) muda o NÚMERO de pixels, não o tamanho do pixel: um boneco tam 4 tem mais detalhe, com o
   mesmo pixel do cenário. Contorno escuro de 1 px por grupo (braço, perna, tronco, cabeça), luz de cima-
   esquerda (sombra fria, luz quente) e "pixel inteiro" (tudo arredondado para a grade).

   API (Bio.Rig):
     Rig.pose(nome, t)             a pose pronta no tempo t: parado | anda | pesca | assustado | caido |
                                   deitado | comemora | carrega | aponta (ângulos em graus)
     Rig.mistura(a, b, k)          mistura duas poses (0..1) — para transições suaves
     Rig.juntas(pose, x, y, o)     só as posições das articulações (sem desenhar)
     Rig.desenha(g, look, x, y, pose, o)  desenha; (x, y) = o PONTO DE APOIO (chão sob o quadril);
                                   o: { dir: 1 | -1, tam, rosto, quadril: [x, y] (fixa o quadril), maoF/maoT: [x, y]
                                   (a mão alcança o ponto: IK de 2 ossos) }. Devolve as juntas (mão, tornozelo...). */
(function () {
  'use strict';
  const DL = window.DL, Bio = DL.Bio;
  const Rig = (Bio.Rig = {});
  const K = '#141018';
  const RAD = Math.PI / 180;

  /* ================================================================ MEDIDAS */
  // MC: proporções "cabeçudas", as mesmas dos bonecos do jogo (Bio.Px): cabeça ~40% da altura (tam 1 ≈ 38 px).
  // MR: proporções longas, só para os CLOSES de perna/pé/braço (o: { real: true }), onde a cabeça nem aparece.
  const MC = {
    tronco: 9, rTronco: 4.8, pescoco: 0.5, rCab: 8,
    braco: 5, rBraco: 2.1, ante: 4.5, rAnte: 1.9, rMao: 2.1,
    coxa: 6, rCoxa: 3, canela: 5.5, rCanela: 2.6, pe: 3.6, rPe: 1.8,
  };
  const MR = {
    tronco: 13, rTronco: 4.2, pescoco: 2, rCab: 5.4,
    braco: 7.5, rBraco: 1.9, ante: 7, rAnte: 1.6, rMao: 1.8,
    coxa: 11, rCoxa: 2.8, canela: 10, rCanela: 2.2, pe: 5, rPe: 1.4,
  };
  let M = MC; // as medidas do boneco em uso (Rig.juntas troca conforme o.real)
  Object.defineProperty(Rig, 'M', { get: () => M });
  Rig.MC = MC; Rig.MR = MR;
  Rig.alturaQuadril = (tam, real) => { const m = real ? MR : MC; return (m.coxa + m.canela + m.rPe) * (tam || 1); };

  /* ================================================================ AS POSES (graus) */
  // tronco: inclina para a frente (+). bT/bF: braço de trás/da frente [ombro, cotovelo] (0 = para baixo, + = para a
  // frente/cima; cotovelo + = dobra para a frente). pT/pF: perna [quadril, joelho, tornozelo] (quadril + = coxa para a
  // frente; joelho + = canela dobra para trás). dy: o quadril desce (unidades). rosto: normal | susto | dor | feliz
  const P = {
    parado: { tronco: 0, cab: 0, bT: [6, 14], bF: [-4, 12], pT: [-3, 0, 0], pF: [4, 2, 0], dy: 0, rosto: 'normal' },
    pesca: { tronco: 4, cab: 6, bT: [58, 38], bF: [70, 24], pT: [-6, 0, 0], pF: [8, 4, 0], dy: 0, rosto: 'normal' },
    assustado: { tronco: -12, cab: -10, bT: [150, 30], bF: [130, 40], pT: [-8, 4, 0], pF: [48, 70, -10], dy: -1, rosto: 'susto' },
    caido: { tronco: -28, cab: 8, bT: [-48, -6], bF: [-30, 4], pT: [84, 16, 10], pF: [70, 40, 0], dy: 0, sentado: true, rosto: 'dor' },
    deitado: { tronco: -90, cab: 0, bT: [4, 6], bF: [10, 8], pT: [90, 0, 10], pF: [88, 4, 10], dy: 0, deitado: true, rosto: 'dor' },
    comemora: { tronco: 0, cab: -6, bT: [160, 6], bF: [168, -4], pT: [-6, 4, 0], pF: [8, 6, 0], dy: 0, rosto: 'feliz' },
    carrega: { tronco: 6, cab: 0, bT: [34, 30], bF: [40, 24], pT: [-4, 2, 0], pF: [6, 4, 0], dy: 0, rosto: 'normal' },
    aponta: { tronco: 2, cab: 0, bT: [8, 14], bF: [86, 4], pT: [-3, 0, 0], pF: [4, 2, 0], dy: 0, rosto: 'normal' },
  };
  Rig.POSES = P;
  const copia = (p) => JSON.parse(JSON.stringify(p));
  // a pose no tempo t (as animadas: anda, comemora, assustado tremendo, respirar)
  Rig.pose = function (nome, t) {
    t = t || 0;
    if (nome === 'anda' || nome === 'corre') {
      const corre = nome === 'corre', f = t * (corre ? 11 : 7.5), s = Math.sin(f), a = corre ? 34 : 24;
      const p = copia(P.parado);
      p.tronco = corre ? 10 : 3;
      p.pF = [a * s, Math.max(0, 40 * Math.sin(f + 1.3)) + 4, 0];
      p.pT = [-a * s, Math.max(0, 40 * Math.sin(f + 1.3 + Math.PI)) + 4, 0];
      p.bF = [-a * 0.9 * s, 18 + (corre ? 50 : 8)];
      p.bT = [a * 0.9 * s, 18 + (corre ? 50 : 8)];
      p.dy = -Math.abs(Math.cos(f)) * (corre ? 1.6 : 0.9) + 0.9;
      return p;
    }
    const p = copia(P[nome] || P.parado);
    if (nome === 'comemora') { const s = Math.abs(Math.sin(t * 8)); p.dy = -s * 2.2; p.bF[0] = 150 + s * 22; p.bT[0] = 142 + s * 22; }
    if (nome === 'assustado') { p.tronco += Math.sin(t * 40) * 1.5; p.bF[1] += Math.sin(t * 33) * 6; }
    if (nome === 'parado' || nome === 'pesca' || nome === 'carrega' || nome === 'aponta') { p.tronco += Math.sin(t * 2.2) * 1.2; p.bT[1] += Math.sin(t * 2.2) * 2; }
    if (nome === 'caido') { p.tronco += Math.sin(t * 3) * 2; }
    return p;
  };
  const mixA = (a, b, k) => a + (b - a) * k;
  Rig.mistura = function (a, b, k) {
    k = Bio.clamp(k, 0, 1);
    const p = copia(a);
    for (const ch of ['tronco', 'cab', 'dy']) p[ch] = mixA(a[ch] || 0, b[ch] || 0, k);
    for (const ch of ['bT', 'bF', 'pT', 'pF']) p[ch] = a[ch].map((v, i) => mixA(v, b[ch][i], k));
    p.rosto = k < 0.5 ? a.rosto : b.rosto;
    p.sentado = k < 0.5 ? a.sentado : b.sentado;
    p.deitado = k < 0.5 ? a.deitado : b.deitado;
    return p;
  };

  /* ================================================================ AS JUNTAS (cinemática direta) */
  // vetor de um osso que "pende": ang 0 = para baixo, + = para a frente (no sentido de dir)
  const desce = (len, ang, dir) => [Math.sin(ang * RAD) * len * dir, Math.cos(ang * RAD) * len];
  const soma = (a, b) => [a[0] + b[0], a[1] + b[1]];
  // IK de 2 ossos: devolve [ombro, cotovelo] (em graus, no mesmo sistema das poses) para a mão chegar em alvo
  function ik(raiz, alvo, l1, l2, dir, tronco) {
    const dx = (alvo[0] - raiz[0]) * dir, dy = alvo[1] - raiz[1];
    const d = Math.min(l1 + l2 - 0.01, Math.max(0.01, Math.hypot(dx, dy)));
    const base = Math.atan2(dx, dy) / RAD; // 0 = para baixo
    const c = Math.acos(Bio.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)) / RAD;
    const ombro = base - c, cot = 180 - Math.acos(Bio.clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1)) / RAD;
    return [ombro - tronco, cot];
  }
  Rig.juntas = function (pose, x, y, o) {
    M = o && o.real ? MR : MC;
    o = o || {};
    const dir = o.dir || 1, s = o.tam || 1;
    const p = pose;
    // o quadril: fixo (o.quadril) ou em cima do ponto de apoio
    let H;
    if (o.quadril) H = [o.quadril[0], o.quadril[1]];
    else if (p.sentado) H = [x, y - M.rCoxa * s];
    else H = [x, y - Rig.alturaQuadril(s) + (p.dy || 0) * s];
    const tr = p.tronco || 0;
    const topo = soma(H, [Math.sin(tr * RAD) * M.tronco * s * dir, -Math.cos(tr * RAD) * M.tronco * s]);
    const pesc = soma(topo, [Math.sin((tr + (p.cab || 0)) * RAD) * M.pescoco * s * dir, -Math.cos((tr + (p.cab || 0)) * RAD) * M.pescoco * s]);
    const cab = soma(pesc, [Math.sin((tr + (p.cab || 0)) * RAD) * M.rCab * s * dir, -Math.cos((tr + (p.cab || 0)) * RAD) * M.rCab * s]);
    // o ombro fica 1,6 un. abaixo do topo, ao longo do tronco
    const ombro = soma(topo, [-Math.sin(tr * RAD) * 1.6 * s * dir, Math.cos(tr * RAD) * 1.6 * s]);
    const J = { dir, tam: s, quadril: H, topo, pescoco: pesc, cabeca: cab, ombro, angTronco: tr, angCab: tr + (p.cab || 0) };
    for (const lado of ['T', 'F']) {
      // braço
      let [a1, a2] = p['b' + lado];
      if (o['mao' + lado]) [a1, a2] = ik(ombro, o['mao' + lado], M.braco * s, M.ante * s, dir, tr);
      const cot = soma(ombro, desce(M.braco * s, a1 + tr, dir));
      const mao = soma(cot, desce(M.ante * s, a1 + a2 + tr, dir));
      J['cotovelo' + lado] = cot; J['mao' + lado] = mao; J['angBraco' + lado] = [a1 + tr, a1 + a2 + tr];
      // perna
      const [q, j, tz] = p['p' + lado];
      const joe = soma(H, desce(M.coxa * s, q, dir));
      const angCan = q - j, tor = soma(joe, desce(M.canela * s, angCan, dir));
      const angPe = angCan + 90 - tz, ponta = soma(tor, desce(M.pe * s, angPe, dir));
      const calc = soma(tor, desce(1.2 * s, angCan - 90, dir));
      J['joelho' + lado] = joe; J['tornozelo' + lado] = tor; J['pe' + lado] = ponta; J['calcanhar' + lado] = calc;
      J['angPerna' + lado] = [q, angCan, angPe];
    }
    return J;
  };

  /* ================================================================ AS CORES (rampa por cor: sombra fria, luz quente) */
  const TONS = new Map();
  const hex = (c) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const paraHex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  function mix(c1, c2, k) { const a = hex(c1), b = hex(c2); return paraHex(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k); }
  // [sombra, base, luz]
  function tons(c) {
    let t = TONS.get(c);
    if (!t) { t = [mix(c, '#2a1748', 0.34), c, mix(c, '#fff0a6', 0.3)]; TONS.set(c, t); }
    return t;
  }
  Rig.tons = tons; Rig.mix = mix;

  /* ================================================================ O RASTERIZADOR (cápsulas em pixel inteiro) */
  // cada peça é uma cápsula de A até B com raio r (em px). cor(u, n) devolve a cor: u = 0..1 ao longo do osso,
  // n = o "quanto está virado para a luz" (-1 sombra ... 1 luz). Pinta em faixas (uma fillRect por trecho igual).
  const LUZ = [-0.62, -0.78]; // de cima-esquerda
  function capsula(g, A, B, r, cor, borda) {
    const x0 = Math.floor(Math.min(A[0], B[0]) - r - 1), x1 = Math.ceil(Math.max(A[0], B[0]) + r + 1);
    const y0 = Math.floor(Math.min(A[1], B[1]) - r - 1), y1 = Math.ceil(Math.max(A[1], B[1]) + r + 1);
    const vx = B[0] - A[0], vy = B[1] - A[1], L2 = vx * vx + vy * vy || 1e-6;
    const rr = r * r;
    for (let py = y0; py <= y1; py++) {
      let run = null, rx = 0;
      for (let px = x0; px <= x1 + 1; px++) {
        let c = null;
        if (px <= x1) {
          const cx = px + 0.5, cy = py + 0.5;
          let u = ((cx - A[0]) * vx + (cy - A[1]) * vy) / L2; u = u < 0 ? 0 : u > 1 ? 1 : u;
          const qx = cx - (A[0] + vx * u), qy = cy - (A[1] + vy * u), d2 = qx * qx + qy * qy;
          if (d2 <= rr) {
            if (borda) c = borda;
            else { const d = Math.sqrt(d2) || 1e-6, n = ((qx / d) * LUZ[0] + (qy / d) * LUZ[1]) * Math.min(1, d / (r * 0.85)); c = cor(u, n, d / r); }
          }
        }
        if (c !== run) {
          if (run) { g.fillStyle = run; g.fillRect(rx, py, px - rx, 1); }
          run = c; rx = px;
        }
      }
    }
  }
  // a elipse (cabeça): cor(lx, ly, n) com lx/ly locais (já no sentido do olhar: lx > 0 = para a frente)
  function elipse(g, C, rx, ry, dir, cor, borda) {
    const x0 = Math.floor(C[0] - rx - 1), x1 = Math.ceil(C[0] + rx + 1), y0 = Math.floor(C[1] - ry - 1), y1 = Math.ceil(C[1] + ry + 1);
    for (let py = y0; py <= y1; py++) {
      let run = null, sx = 0;
      for (let px = x0; px <= x1 + 1; px++) {
        let c = null;
        if (px <= x1) {
          const lx = (px + 0.5 - C[0]) / rx, ly = (py + 0.5 - C[1]) / ry, d2 = lx * lx + ly * ly;
          if (d2 <= 1) {
            if (borda) c = borda;
            else { const d = Math.sqrt(d2) || 1e-6, n = ((lx / d) * LUZ[0] + (ly / d) * LUZ[1]) * Math.min(1, d / 0.85); c = cor(lx * dir, ly, n, d); }
          }
        }
        if (c !== run) { if (run) { g.fillStyle = run; g.fillRect(sx, py, px - sx, 1); } run = c; sx = px; }
      }
    }
  }
  const tom = (t3, n) => (n < -0.34 ? t3[0] : n > 0.42 ? t3[2] : t3[1]);
  Rig.capsula = capsula; Rig.elipse = elipse; Rig.tom = tom; // (a cobra e os objetos das cenas usam o mesmo rasterizador)
  const R =(g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); };

  /* ================================================================ O DESENHO */
  // o look (as mesmas chaves de Bio.Px.LOOKS, mais): calca: 'longa' | 'arregacada' | 'bermuda',
  // pes: 'sapato' | 'chinelo' | 'descalco', manga: 'curta' | 'longa', colete (cor), chapeu: 'cap' | null
  Rig.desenha = function (g, look, x, y, pose, o) {
    o = o || {};
    const J = Rig.juntas(pose, x, y, o), s = J.tam, dir = J.dir;
    const L = look || {};
    const pele = tons(L.skin || '#efbf94'), camisa = tons(L.shirt || '#4f8f5a'), calca = tons(L.pants || '#5a6278');
    const sapato = tons(L.shoes || '#3a2a1e'), cabelo = tons(L.hair || '#2a1c16');
    const colete = L.vest ? tons(L.vest) : null;
    const tipoCalca = L.calca || 'longa', pes = L.pes || 'sapato', manga = L.manga || 'curta';
    const r = (v) => Math.max(1, v * s);
    // as peças de cada grupo (A, B, raio, cor)
    function braco(lado) {
      const cot = J['cotovelo' + lado], mao = J['mao' + lado], longa = manga === 'longa';
      return [
        [J.ombro, cot, r(M.rBraco), (u, n) => tom(longa || u < 0.55 ? camisa : pele, n)],
        [cot, mao, r(M.rAnte), (u, n) => tom(longa && u < 0.8 ? camisa : pele, n)],
        [mao, mao, r(M.rMao), (u, n) => tom(pele, n)],
      ];
    }
    function perna(lado) {
      const joe = J['joelho' + lado], tor = J['tornozelo' + lado], pe = J['pe' + lado], calc = J['calcanhar' + lado];
      const corCan = (u, n) => {
        if (tipoCalca === 'bermuda') return tom(pele, n);
        if (tipoCalca === 'arregacada') return u < 0.42 ? tom(calca, n) : u < 0.52 ? tom(calca, n - 0.5) : tom(pele, n);
        return tom(calca, n);
      };
      const corCoxa = (u, n) => (tipoCalca === 'bermuda' && u > 0.72 ? tom(pele, n) : tom(calca, n));
      const corPe = pes === 'descalco' ? (u, n) => tom(pele, n) : pes === 'chinelo' ? (u, n, d) => (d > 0.72 && n < 0 ? sapato[1] : tom(pele, n)) : (u, n) => tom(sapato, n);
      return [
        [J.quadril, joe, r(M.rCoxa), corCoxa],
        [joe, tor, r(M.rCanela), corCan, 'canela'],
        [calc, pe, r(M.rPe), corPe, 'pe'],
      ];
    }
    function tronco() {
      const corT = (u, n) => {
        if (u < 0.16) return tom(calca, n); // a cintura (cós da calça)
        if (colete) return u > 0.42 && u < 0.52 ? '#f2f4f7' : tom(colete, n);
        return tom(camisa, n);
      };
      return [[J.quadril, J.topo, r(M.rTronco), corT], [J.topo, J.pescoco, r(1.5), (u, n) => tom(pele, n)]];
    }
    // contorno do grupo e depois o recheio (separa braço da frente do tronco, perna da frente da de trás)
    function grupo(pecas) {
      for (const [A, B, rr] of pecas) capsula(g, A, B, rr + 1, null, K);
      for (const [A, B, rr, cor] of pecas) capsula(g, A, B, rr, cor);
    }
    const ordem = pose.deitado ? ['pT', 'bT', 't', 'pF', 'c', 'bF'] : ['bT', 'pT', 't', 'pF', 'c', 'bF'];
    for (const q of ordem) {
      if (q === 'bT') grupo(braco('T'));
      else if (q === 'bF') grupo(braco('F'));
      else if (q === 'pT') grupo(perna('T'));
      else if (q === 'pF') grupo(perna('F'));
      else if (q === 't') grupo(tronco());
      else cabeca(g, J, L, pele, cabelo, pose.rosto || o.rosto || 'normal', o);
    }
    // detalhes de quem tem mais pixels (tam ≥ 2): dedos, unhas, a tira do chinelo, a barra dobrada, as dobras da calça
    if (s >= 2) detalhes(g, J, L, pele, calca, sapato, tipoCalca, pes);
    return J;
  };

  function cabeca(g, J, L, pele, cabelo, rosto, o) {
    const s = J.tam, dir = J.dir, C = J.cabeca, rx = M.rCab * s * 0.94, ry = M.rCab * s;
    const temBone = L.hat === 'cap', bone = temBone ? tons(L.capColor || '#e0a33a') : null, barba = L.beard ? tons(L.beard) : null;
    const estilo = L.hairStyle || 'short';
    elipse(g, C, rx + 1, ry + 1, dir, null, K);
    // o cabelo comprido (rabo de cavalo / coque) atrás da cabeça
    if (estilo === 'ponytail' || estilo === 'bun') { const a0 = (J.angCab || 0) * RAD, bl = -0.95, bt = estilo === 'bun' ? -0.55 : -0.1; const B = [C[0] + rx * dir * (bl * Math.cos(a0) - bt * Math.sin(a0)), C[1] + ry * (bl * Math.sin(a0) + bt * Math.cos(a0))]; capsula(g, B, [B[0] - dir * s * (estilo === 'bun' ? 0.5 : 1.5), B[1] + s * (estilo === 'bun' ? 0 : 3)], Math.max(1, 1.8 * s) + 1, null, K); capsula(g, B, [B[0] - dir * s * (estilo === 'bun' ? 0.5 : 1.5), B[1] + s * (estilo === 'bun' ? 0 : 3)], Math.max(1, 1.8 * s), (u, n) => tom(cabelo, n)); }
    // a cabeça gira com o tronco (deitado: o rosto olha para cima). ca/sa: o ângulo da cabeça
    const ang = (J.angCab || 0) * RAD, ca = Math.cos(ang), sa = Math.sin(ang);
    elipse(g, C, rx, ry, dir, (lx0, ly0, n) => {
      const lx = lx0 * ca + ly0 * sa, ly = -lx0 * sa + ly0 * ca;
      // boné: a copa em cima
      if (temBone && ly < -0.28) return tom(bone, n);
      // cabelo: atrás e em cima (o rosto fica para a frente)
      const cab = estilo === 'buzz' ? ly < -0.62 || (lx < -0.55 && ly < 0.2) : estilo === 'curly' ? ly < -0.4 || (lx < -0.3 && ly < 0.45) : ly < -0.5 || (lx < -0.35 && ly < 0.35);
      if (cab) return tom(cabelo, n);
      if (barba && ly > 0.38 && lx > -0.5) return tom(barba, n + 0.2);
      return tom(pele, n);
    });
    const P = (lx, ly) => [Math.round(C[0] + rx * dir * (lx * ca - ly * sa)), Math.round(C[1] + ry * (lx * sa + ly * ca))];
    const px = Math.max(1, Math.round(s * 0.9));
    // a aba do boné (para a frente)
    if (temBone && Math.abs(J.angCab || 0) < 30) { const [bx, by] = P(0.35, -0.3); R(g, dir > 0 ? bx : bx - Math.round(5 * s), by - 1, Math.round(5 * s), Math.max(1, Math.round(1.4 * s)) + 1, K); R(g, dir > 0 ? bx : bx - Math.round(5 * s) + 1, by, Math.round(5 * s) - 1, Math.max(1, Math.round(1.4 * s)) - 1 || 1, bone[0]); }
    // a orelha
    { const [ex, ey] = P(-0.12, 0.1); R(g, ex - (dir > 0 ? 0 : px), ey - px, px + (s >= 2 ? 1 : 0), px * 2, pele[0]); }
    // o olho (e a sobrancelha) — susto: olho branco grande; dor: fechado apertado; feliz: arquinho
    const [ox, oy] = P(0.5, -0.08);
    if (rosto === 'susto') { R(g, ox - px, oy - px, px * 2 + 1, px * 2 + 1, '#f2f4f7'); R(g, ox, oy, px, px, K); R(g, ox - px, oy - px * 2 - 1, px * 2 + 1, Math.max(1, Math.round(s * 0.5)), cabelo[0]); }
    else if (rosto === 'dor') { R(g, ox - px, oy, px * 2, Math.max(1, Math.round(px / 2)), K); R(g, ox - px, oy - px - 1, px * 2, Math.max(1, Math.round(s * 0.5)), cabelo[0]); }
    else if (rosto === 'feliz') { R(g, ox - px, oy, px, Math.max(1, Math.round(px / 2)), K); R(g, ox, oy - Math.max(1, Math.round(px / 2)), px, Math.max(1, Math.round(px / 2)), K); }
    else { R(g, ox, oy - (s >= 2 ? px : 0), px, px * (s >= 2 ? 2 : 1), K); if (s >= 2) R(g, ox, oy - px, Math.max(1, Math.round(px / 2)), Math.max(1, Math.round(px / 2)), '#f2f4f7'); }
    // o nariz (um pixel para fora)
    { const [nx, ny] = P(1.0, 0.18); R(g, nx - (dir > 0 ? 0 : px), ny, px + (s >= 2 ? 1 : 0), px, pele[1]); R(g, nx - (dir > 0 ? 0 : px), ny + px, px, Math.max(1, Math.round(px / 2)), pele[0]); }
    // a boca
    const [mx, my] = P(0.62, 0.52);
    if (rosto === 'susto' || rosto === 'dor') { R(g, mx - px, my - px / 2, px * 2, px * 2, '#5c1428'); }
    else if (rosto === 'feliz') { R(g, mx - px, my, px * 2, px, '#5c1428'); R(g, mx - px * 2, my - px, px, px, '#5c1428'); }
    else if (s >= 2) R(g, mx - px, my, px * 2, Math.max(1, Math.round(px / 2)), pele[0]);
    // gotinha de suor (susto / dor)
    if ((rosto === 'susto' || rosto === 'dor') && o.t != null && Math.floor(o.t * 2) % 2) { const [sx, sy] = P(-0.4, -0.75); R(g, sx, sy, px, px * 2, '#aee3f7'); }
  }

  function detalhes(g, J, L, pele, calca, sapato, tipoCalca, pes) {
    const s = J.tam, dir = J.dir;
    for (const lado of ['T', 'F']) {
      const tor = J['tornozelo' + lado], pe = J['pe' + lado], ang = J['angPerna' + lado];
      // a barra dobrada (arregaçada): uma faixa mais clara atravessando a canela
      if (tipoCalca === 'arregacada') {
        const joe = J['joelho' + lado], u = 0.47, cx = joe[0] + (tor[0] - joe[0]) * u, cy = joe[1] + (tor[1] - joe[1]) * u;
        const rr = M.rCanela * s + Math.max(1, s * 0.5), a = ang[1] * RAD, nx = Math.cos(a), ny = -Math.sin(a) * dir;
        for (let k = -rr; k <= rr; k += 0.5) R(g, cx + nx * k * dir, cy + ny * k * dir, 1, 1, calca[2]);
      }
      // os dedos (descalço / chinelo): 4 risquinhos na ponta do pé; a tira do chinelo
      if (pes !== 'sapato') {
        const a = ang[2] * RAD, fx = Math.sin(a) * dir, fy = Math.cos(a);
        for (let i = 0; i < 4; i++) { const k = 0.55 + i * 0.12, x = tor[0] + (pe[0] - tor[0]) * k, y = tor[1] + (pe[1] - tor[1]) * k + M.rPe * s * 0.6; R(g, x, y, 1, Math.max(1, Math.round(s * 0.6)), pele[0]); }
        R(g, pe[0] + fx * s * 0.6 - (dir > 0 ? 1 : 0), pe[1] + fy * s * 0.6 - Math.round(s * 0.5), Math.max(1, Math.round(s * 0.7)), Math.max(1, Math.round(s * 0.5)), '#f2e6e0');
        if (pes === 'chinelo') { const x = tor[0] + (pe[0] - tor[0]) * 0.45, y = tor[1] + (pe[1] - tor[1]) * 0.45; R(g, x - s * 0.5, y - M.rPe * s, Math.max(1, s), M.rPe * s * 1.6, sapato[1]); }
        // o osso do tornozelo (a bolinha), um tom mais claro
        R(g, tor[0] - Math.round(s * 0.5), tor[1] - Math.round(s * 0.9), Math.max(1, Math.round(s * 0.9)), Math.max(1, Math.round(s * 0.7)), pele[2]);
      }
    }
  }
})();
