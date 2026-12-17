/* Trivento Experience — VETERINÁRIA · os CACHORRINHOS (DL.Vet.Cao). Desenho original, feito com a Tinta (tinta.js).

   A mesma CABEÇA serve para tudo (o cartão da escolha, o paciente deitado, a janela do rostinho): muda só a pose.
     Cao.RACAS                    caramelo, golden, pug: cores, orelhas, manchas
     Cao.cabeca(T, raca, pose)    a cabeça, com o centro na origem (uns 80 × 66 px em escala 1)
     Cao.sentado(T, raca, pose)   filhote sentado de frente (cartões); origem = o chão, no meio
     Cao.deitado                  o paciente deitado de lado, em camadas (respira, orelha, patinha, rabo)
   A POSE da cabeça (tudo opcional; ver POSE): olhos (ab = abertura 0..1.6, pup = pupila 0.2..1, ox/oy = para onde olha),
   sobrancelhas, orelhas (0 = caída, 1 = em pé), boca, máscara { v, dx, dy, giro, nevoa }, bolha do nariz, gota. */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {}), Vet = (DL.Vet = DL.Vet || {}), Tinta = Vet.Tinta, F = Tinta.F;
  const Cao = (Vet.Cao = {});
  const PI = Math.PI;

  /* ================================================================ as raças */
  // rampas: [sombra, base, luz, brilho]; a sombra puxa para o vermelho, a luz para o amarelo
  const CREME = ['#dcae85', '#f3d7b0', '#fdeed3', '#fffaee'];
  const NARIZ = ['#1f1519', '#33242a', '#4b3840', '#7d6a72'];
  Cao.PELE = ['#dd9a8c', '#f2bda6', '#fbd5c0', '#ffe8da'];   // a pele tosada
  Cao.RACAS = {
    caramelo: { nome: 'Caramelo', pelo: ['#a85f2f', '#d08a45', '#e9ac62', '#fbd08a'], orelha: ['#7d4022', '#a65f30', '#c27c42', '#dc9c5c'], claro: CREME, linha: '#6b3520', contorno: '#4a2318', focinho: 'claro', iris: '#7a4322' },
    golden: { nome: 'Golden', pelo: ['#c5813a', '#e8b060', '#f8cf84', '#ffe9b4'], orelha: ['#a8662c', '#cf8f45', '#e6ad5e', '#f5c97e'], claro: ['#e8bb7c', '#fadba2', '#fff0cb', '#fffbea'], linha: '#8a4e22', contorno: '#5a2f18', focinho: 'claro', iris: '#6b3a1e', fofo: true },
    pug: { nome: 'Pug', pelo: ['#bd9470', '#e0bd92', '#f2d7b0', '#fdeccd'], orelha: ['#231a20', '#3a2d35', '#50404a', '#6d5b66'], claro: ['#d8b48e', '#f0d6b2', '#fbe9cc', '#fff7e6'], mascara: ['#2a2026', '#43343c', '#594852', '#7b6873'], linha: '#7d5a44', contorno: '#3b2620', focinho: 'mascara', iris: '#5a3018' },
  };
  Cao.ORDEM = ['caramelo', 'golden', 'pug'];

  const OLHO = () => ({ ab: 0, pup: 1, ox: 0, oy: 0, esc: 1, raiva: 0 });
  Cao.POSE = () => ({ olhoE: OLHO(), olhoD: OLHO(), sobE: 0, sobD: 0, orE: 0, orD: 0, boca: 'sono', lingua: 0, mascara: { v: 0, dx: 0, dy: 0, giro: 0, nevoa: 0 }, bolha: 0, gota: 0, blush: 1, bochecha: 0 });

  /* ================================================================ as peças da cabeça */
  function orelha(T, P, R, s, u, raca) {
    // s = -1 esquerda, 1 direita; u = 0 caída … 1 em pé (passa um pouco de 1 no susto)
    const v = Math.max(-0.2, Math.min(1.25, u)), mix = (a, b) => a + (b - a) * v;
    const pug = raca === 'pug', gold = raca === 'golden';
    const base = pug ? [27, -24] : [27, -21];
    let meio, ponta, r0, r1;
    if (pug) { meio = [mix(37, 33), mix(-20, -38)]; ponta = [mix(40, 34), mix(-8, -48)]; r0 = 8.5; r1 = 5; }
    else if (gold) { meio = [mix(43, 38), mix(-10, -36)]; ponta = [mix(45, 45), mix(14, -50)]; r0 = 10; r1 = 10.5; }
    else if (s > 0) { meio = [mix(39, 32), mix(-26, -38)]; ponta = [mix(47, 35), mix(-12, -52)]; r0 = 9.5; r1 = 6.5; }   // a orelhinha "meio em pé" do vira-lata
    else { meio = [mix(42, 34), mix(-12, -37)]; ponta = [mix(44, 37), mix(8, -51)]; r0 = 10; r1 = 8; }
    const pts = [[s * base[0], base[1]], [s * meio[0], meio[1]], [s * ponta[0], ponta[1]]];
    let f = F.une(7, F.tubo(...pts[0], ...pts[1], r0, r0 + 1), F.tubo(...pts[1], ...pts[2], r0 + 1, r1));
    if (gold) f = F.tufos(f, s * ponta[0], ponta[1] - 8, 11, 2.2);
    T.forma(f, s < 0 ? [-60, -62, -12, 30] : [12, -62, 60, 30], R.orelha, { R: 9, linha: P.linha, id: 3 });
    // por dentro, quando está em pé, aparece o rosinha
    if (v > 0.5) T.forma(F.tubo(s * (base[0] + 2), base[1] - 6, s * ponta[0], ponta[1] + 4, 4, 2), s < 0 ? [-60, -62, -12, 30] : [12, -62, 60, 30], pug ? '#8d6a70' : '#f0a99a', { so: 3 });
  }

  function olho(T, R, s, o, pug) {
    const cx = s * (pug ? 19 : 17.5), cy = pug ? -3 : -4, ab = o.ab;
    if (ab < 0.12) {
      // dormindo: a curvinha feliz da pálpebra, grossa, com um cílio
      const L = [];
      for (let i = 0; i <= 8; i++) { const a = PI * (0.08 + 0.84 * (i / 8)); L.push([cx - Math.cos(a) * 8.5, cy + 1 + Math.sin(a) * 4.2]); }
      T.traco(L, 2.3, pug ? '#d9b08e' : R.contorno);
      T.traco([[cx + s * 8, cy + 1.5], [cx + s * 10.5, cy - 0.5]], 1.4, pug ? '#d9b08e' : R.contorno);
      return;
    }
    const e = o.esc || 1, aberto = Math.min(1, ab), rx = 9.2 * e, ry = 10.2 * e * Math.max(1, ab * 0.92);
    const globo = F.el(cx, cy, rx, ry), box = [cx - rx - 3, cy - ry - 3, cx + rx + 3, cy + ry + 3];
    // a pálpebra de cima desce (aberto < 1): a fatia que sobra
    const topo = cy - ry + (1 - aberto) * ry * 2 * 0.86, incl = (o.raiva || 0) * s * 0.25;
    const fenda = (x, y) => topo + (x - cx) * incl - y;
    const borda = F.el(cx, cy, rx + 1.7, ry + 1.7);
    T.forma(F.cruza(borda, (x, y) => fenda(x, y) - 1.8), [box[0] - 1, box[1] - 1, box[2] + 1, box[3] + 1], pug ? '#120c10' : R.contorno);
    const vis = F.cruza(globo, fenda);
    T.forma(vis, box, '#ffffff', { id: 9 });
    T.forma(F.corta(vis, F.el(cx, cy + 2.2, rx + 1, ry + 0.5)), box, '#cfdcf0', { so: 9 });
    // a íris e a pupila: grande = fofo; minúscula = pavor
    const p = o.pup, ix = cx + (o.ox || 0) * rx * 0.45, iy = cy + 0.6 + (o.oy || 0) * ry * 0.4;
    const ri = Math.max(1.5, 8.4 * p * Math.min(1.25, e)), rp = ri * (p > 0.6 ? 0.78 : 0.62);
    T.el(ix, iy, ri, ri * (p > 0.8 ? 1.08 : 1), R.iris, { so: 9 });
    T.el(ix, iy, rp, rp * 1.06, '#1a1014', { so: 9 });
    if (p > 0.5) { T.el(ix, iy + ri * 0.62, ri * 0.5, ri * 0.22, '#b87a45', { so: 9 }); T.el(ix - ri * 0.36, iy - ri * 0.4, ri * 0.34, ri * 0.36, '#ffffff', { so: 9 }); T.el(ix + ri * 0.4, iy + ri * 0.3, ri * 0.16, ri * 0.16, '#ffffff', { so: 9 }); }
    else if (ri > 2) { const [qx, qy] = T.onde(ix - 0.8, iy - 1); T.ponto(qx, qy, '#ffffff'); }
  }

  function boca(T, R, P, pose) {
    const c = P === 'pug' ? '#150f13' : R.contorno, b = pose.boca, y = P === 'pug' ? 12 : 11;
    if (b === 'bocejo' || b === 'oh' || b === 'grito') {
      const k = b === 'bocejo' ? [9, 11] : b === 'oh' ? [4.5, 5] : [12, 8];
      T.el(0, y + k[1] * 0.75 + 1, k[0] + 1.5, k[1] + 1.5, c); T.el(0, y + k[1] * 0.75 + 1, k[0], k[1], '#7a2a38', { id: 8 });
      T.el(0, y + k[1] * 1.35 + 1, k[0] * 0.8, k[1] * 0.6, '#f08a94', { so: 8 });
      if (b !== 'oh') for (const s of [-1, 1]) T.el(s * k[0] * 0.55, y + 2.4, 1.5, 2.4, '#ffffff', { so: 8 });
      return;
    }
    if (b === 'tremida') { const L = []; for (let i = 0; i <= 8; i++) L.push([-9 + i * 2.25, y + 5 + (i % 2 ? -1.5 : 1.5)]); T.traco(L, 1.9, c); return; }
    // o "w" (sono, sorriso) e a linguinha
    const k = b === 'sorriso' ? 1.25 : 1;
    for (const s of [-1, 1]) { const L = []; for (let i = 0; i <= 5; i++) { const a = PI * (i / 5); L.push([s * (4.2 - Math.cos(a) * 4.2) * k, y + Math.sin(a) * 3.6 * k]); } T.traco(L, 1.8, c); }
    if (pose.lingua > 0) { T.forma(F.tubo(1, y + 4, 1, y + 4 + 7 * pose.lingua, 4.4, 3.8), [-8, y, 10, y + 18], ['#c9566a', '#f08a94', '#ffb0b4', '#ffd0d0'], { R: 4, linha: '#a33d55' }); T.traco([[1, y + 5], [1, y + 3 + 6 * pose.lingua]], 1, '#c9566a'); }
  }

  /* ================================================================ A CABEÇA */
  // o crânio com as bochechas, as manchas e o focinho: não muda com a expressão (fica guardado)
  function cranio(T, raca, inc) {
    const R = Cao.RACAS[raca], pug = raca === 'pug', gold = raca === 'golden';
    // o crânio e as bochechas, fundidos (as bochechas são a graça)
    let f = F.une(13, F.el(0, -6, pug ? 37 : 36, pug ? 30 : 30), F.el(-21, 12, 21 + inc, 17 + inc), F.el(21, 12, 21 + inc, 17 + inc), F.el(0, 17, 20, 14));
    if (gold) f = F.tufos(f, 0, 2, 26, 2.4);
    T.forma(f, [-52, -44, 52, 42], R.pelo, { R: 25, linha: R.linha, id: 2 });
    // as manchas
    if (raca === 'caramelo') { T.el(0, 16, 26, 15, R.claro, { so: 2, tinge: true }); T.forma(F.une(6, F.el(0, 0, 5, 12), F.el(0, -22, 3.2, 12)), [-12, -42, 12, 14], R.claro, { so: 2, tinge: true }); }
    if (gold) { T.el(0, 17, 25, 14, R.claro, { so: 2, tinge: true }); T.el(0, -26, 12, 8, ['#e0a552', '#f8cf84', '#ffe6a8', '#fff5d4'], { so: 2, tinge: true }); }
    if (pug) {
      T.forma(F.une(10, F.el(0, 13, 21, 15), F.el(-19, 0, 14, 12.5), F.el(19, 0, 14, 12.5)), [-36, -16, 36, 32], R.mascara, { so: 2, tinge: true });
      // as ruguinhas da testa
      for (const [y, l] of [[-17, 9], [-22, 6]]) { const L = []; for (let i = 0; i <= 6; i++) { const u = i / 6 * 2 - 1; L.push([u * l, y + Math.abs(u) * -2.5 + 2]); } T.traco(L, 1.5, R.pelo[0], { so: 2 }); }
    }
    // o focinho curto: duas bolinhas
    const ramF = R.focinho === 'mascara' ? R.mascara : R.claro;
    T.forma(F.une(5, F.el(-8, 13, 11, 8.5), F.el(8, 13, 11, 8.5)), [-22, 2, 22, 26], ramF, { R: 9, id: 4, luz: 0.06 });
    // as bochechas rosadas
    for (const s of [-1, 1]) T.el(s * 29, 11, 6, 3.6, pug ? ['#c98a78', '#eaa590', '#f6b9a2', '#f9c6ae'] : ['#d97a5c', '#f09a78', '#f8ac8a', '#fbbf9e'], { so: 2, tinge: true });
  }
  Cao.cabeca = function (T, raca, pose) {
    const R = Cao.RACAS[raca], P = { linha: R.linha }, pug = raca === 'pug', inc = Math.round(pose.bochecha || 0);
    const ore = (s, atras) => { const u = Math.round((s < 0 ? pose.orE : pose.orD) * 10) / 10; if ((u > 0.35) === atras) T.guardado(raca + 'o' + s + u, (Q) => orelha(Q, P, R, s, u, raca), R.contorno); };
    // as orelhas em pé ficam atrás; as caídas, na frente
    ore(-1, true); ore(1, true);
    T.guardado(raca + 'c' + inc, (Q) => cranio(Q, raca, inc), R.contorno);
    boca(T, R, raca, pose);
    // o nariz
    T.forma(F.une(4, F.el(0, 5.4, 6.4, 4), F.el(0, 8, 3.4, 3)), [-9, 0, 9, 13], NARIZ, { R: 5, luz: -0.04 }); T.el(-2.2, 3.8, 2, 1, '#b9aab0');
    // os olhos e as sobrancelhas
    olho(T, R, -1, pose.olhoE, pug); olho(T, R, 1, pose.olhoD, pug);
    for (const [s, v] of [[-1, pose.sobE], [1, pose.sobD]]) {
      const y = -18 - v * 8, r = v < 0 ? 0.3 : -0.12;
      T.el(s * 16, y, 5.4, 2.4, pug ? R.mascara : raca === 'golden' ? ['#a8662c', '#cf8f45', '#cf8f45', '#e6ad5e'] : R.orelha, { giro: s * r, so: v > 1.2 ? null : 2, chapa: true, R: 5 });
    }
    ore(-1, false); ore(1, false);
    // o suor
    if (pose.gota > 0) { const y = -24 + pose.gota * 22; T.forma(F.une(3, F.el(33, y, 3.6, 4.4), F.tubo(33, y - 3, 33, y - 9, 2, 0.4)), [26, y - 12, 40, y + 7], ['#4d9bd0', '#8fd0f0', '#c3eafb', '#ffffff'], { R: 4, linha: '#2f6f9f' }); }
  };

  /* ================================================================ A MÁSCARA DE OXIGÊNIO (por cima da cabeça) */
  // m: { dx, dy, giro, nevoa 0..1 }; op.tiras === false: sem o elástico; op.tubo: [x, y] para onde vai a mangueira
  // (o plástico é transparente: mistura com o que já está pintado embaixo)
  Cao.mascaraVidro = function (T, m, op) {
    op = op || {};
    const n = Math.max(0, Math.min(1, m.nevoa || 0));
    if (op.tiras !== false) for (const s of [-1, 1]) T.traco([[s * 18 + m.dx, 11 + m.dy], [s * 44, 0 + m.dy * 0.3]], 2.4, '#2f8f6f', { so: [2, 4, 3] });
    // a mangueira: sai do bocal e cai para o lado (não gira com a máscara; se ela voou para cima, dá a volta por fora do rosto)
    if (op.tubo) {
      const a = m.giro || 0, x0 = m.dx - Math.sin(a) * 31, y0 = m.dy + Math.cos(a) * 31, [tx, ty] = op.tubo, alto = m.dy < -12, s = m.dx < -5 ? -1 : 1, L = [];
      const cx = alto ? s * 84 : x0 * 0.7, cy = alto ? y0 - 10 : (y0 + ty) / 2, fx = alto ? s * 58 : tx;
      for (let i = 0; i <= 14; i++) { const u = i / 14, v = 1 - u; L.push([v * v * x0 + 2 * u * v * cx + u * u * fx, v * v * y0 + 2 * u * v * cy + u * u * ty]); }
      T.traco(L, 9, '#2f6f86'); T.traco(L, 6.2, '#8ec9dc');
      for (let i = 1; i < 14; i++) T.el(L[i][0], L[i][1], 3.1, 0.8, '#5fa5bd', { giro: Math.atan2(L[i + 1][1] - L[i - 1][1], L[i + 1][0] - L[i - 1][0]) - PI / 2 });
    }
    T.em(m.dx, m.dy, m.giro || 0, 1, 1, () => {
      const copo = F.une(6, F.el(0, 14, 19.5, 13.5), F.el(0, 24, 10.5, 8)), dentro = (x, y) => copo(x, y) + 2, box = [-26, -8, 26, 36];
      T.forma(F.corta(copo, dentro), box, '#4f9fb8');
      T.forma(dentro, box, '#c9eef7', { alfa: 0.3 + 0.12 * n });
      // o embaçado: sobe de baixo para cima, com a borda em xadrez
      if (n > 0.04) { const yN = 30 - 34 * n; T.forma(F.cruza(dentro, (x, y) => yN + Math.sin(x * 0.5) * 1.5 - y), box, '#eefaff', { alfa: 0.35 + 0.5 * n }); }
      // os brilhos do plástico e o bocal
      T.traco([[-13, 6], [-15.3, 12], [-14, 18]], 2, '#ffffff', { alfa: 0.85 }); T.traco([[-9, 3.4], [-7.5, 2.6]], 1.6, '#ffffff', { alfa: 0.85 });
      T.forma(F.tubo(-5, 30, 5, 30, 4.2), [-11, 25, 11, 36], ['#2c5f76', '#4f9fb8', '#86cbe0', '#d5f3fb'], { R: 4, linha: '#234a5c' });
    });
  };
  // a bolha de catarro: do nariz, estufando para fora da máscara
  Cao.bolha = function (T, k) {
    if (k <= 0.02) return;
    const r = 2 + 12 * k, cx = 7 + r * 0.75, cy = 5 - r * 0.45;
    T.el(cx, cy, r, r, '#e9fbff', { alfa: 0.42 });
    T.forma(F.corta(F.el(cx, cy, r, r), F.el(cx, cy, r - 1.5, r - 1.5)), [cx - r - 1, cy - r - 1, cx + r + 1, cy + r + 1], '#7fb8cf');
    if (r > 4) { T.el(cx - r * 0.4, cy - r * 0.42, r * 0.22, r * 0.2, '#ffffff'); T.el(cx + r * 0.45, cy + r * 0.45, r * 0.1, r * 0.1, '#ffffff'); }
  };

  // o cone da alta, atrás da cabeça
  Cao.cone = function (T) {
    T.forma(F.el(0, 3, 60, 52), [-62, -51, 62, 57], ['#8fb6c9', '#c3dfe9', '#e6f5f9', '#ffffff'], { R: 14, linha: '#4a7a90' });
    T.el(0, 4, 53, 45, '#a9cbd9');
    for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; T.traco([[Math.cos(a) * 30, 4 + Math.sin(a) * 26], [Math.cos(a) * 52, 4 + Math.sin(a) * 44]], 1.2, '#c9e2ec'); }
  };
  // a lambida: a língua varre o focinho de um lado ao outro. m: { k: 0..1, s: lado }
  Cao.lambe = function (T, m) {
    const v = Math.sin(m.k * PI), x = m.s * (m.k - 0.5) * 34, y = 15 - 20 * v;
    T.forma(F.tubo(0, 17, x, y, 6, 7), [-30, -14, 30, 28], ['#c9566a', '#f08a94', '#ffb0b4', '#ffd0d0'], { R: 6, linha: '#a33d55' });
    T.traco([[0, 17], [x * 0.8, y + 4]], 1.2, '#c9566a');
  };

  // a patinha que sobe para puxar a máscara (coordenadas da cabeça)
  Cao.patinha = function (T, raca, x, y) {
    const R = Cao.RACAS[raca], c = raca === 'pug' ? R.pelo : R.claro;
    T.forma(F.tubo(x + 14, y + 62, x + 3, y + 8, 12, 10), [x - 12, y - 6, x + 30, y + 76], R.pelo, { R: 11, linha: R.contorno });
    T.el(x, y, 13, 11.5, c, { R: 11, linha: R.contorno, id: 7 });
    for (const d of [-4.5, 0.5, 5.5]) T.traco([[x + d, y - 9], [x + d, y - 4]], 1.6, R.linha, { so: 7 });
  };

  /* ================================================================ SENTADO, DE FRENTE (os cartões da escolha) */
  // pose: a da cabeça + { giro (inclina a cabeça), rabo (ângulo), pulo, resp }
  Cao.sentado = function (T, raca, pose) {
    const c = Cao.RACAS[raca].contorno, r = pose.resp || 0;
    T.guardado(raca + 'sr' + (pose.rabo || 0), (Q) => raboSentado(Q, raca, pose.rabo || 0), c);
    T.guardado(raca + 'sc' + r, (Q) => corpoSentado(Q, raca, r), c);
    T.em(0, -62 + (pose.pulo || 0), pose.giro || 0, 1, 1, () => Cao.cabeca(T, raca, pose));
  };
  function raboSentado(T, raca, ang) {
    const R = Cao.RACAS[raca], L = R.linha, pug = raca === 'pug', gold = raca === 'golden';
    T.em(36, -16, ang, 1, 1, () => {
      if (pug) { T.forma(F.fio([[0, 0], [9, -8], [17, -6], [17, 2], [10, 3]], 5, 3.5), [-8, -18, 26, 12], R.pelo, { R: 5, linha: L }); return; }
      let f = F.fio([[0, 0], [12, -6], [20, -18]], gold ? 7 : 5, gold ? 6 : 3.6);
      if (gold) f = F.tufos(f, 14, -10, 14, 2.6);
      T.forma(f, [-10, -32, 34, 12], R.pelo, { R: 6, linha: L });
    });
  }
  function corpoSentado(T, raca, r) {
    const R = Cao.RACAS[raca], L = R.linha, pug = raca === 'pug', gold = raca === 'golden', pata = pug ? R.pelo : R.claro;
    // as coxas redondas, dos lados
    for (const s of [-1, 1]) T.el(s * 32, -10, 13, 12, R.pelo, { R: 11, linha: L });
    // o corpo em pera: a barriga manda
    let f = F.une(16, F.el(0, -21 - r * 0.4, 37 + r * 0.8, 23 + r * 0.6), F.el(0, -41, 24, 15));
    if (gold) f = F.tufos(f, 0, -26, 22, 2.2);
    T.forma(f, [-46, -60, 46, 5], R.pelo, { R: 24, linha: L, id: 1 });
    T.forma(F.une(10, F.el(0, -17, 27 + r * 0.6, 18), F.el(0, -38, 15, 13)), [-32, -56, 32, 4], R.claro, { so: 1, tinge: true });
    // o umbiguinho e as patas de trás, esticadas para a frente, com as almofadinhas
    T.traco([[-1.5, -9], [1.5, -9]], 1.4, R.claro[0]);
    for (const s of [-1, 1]) {
      T.el(s * 31, -5, 10.5, 9, pata, { R: 8, linha: L });
      T.el(s * 31, -3, 4.4, 3.4, '#e58f8f'); for (const d of [-5, 0, 5]) T.el(s * 31 + d, -8.6 + Math.abs(d) * 0.25, 1.7, 1.8, '#e58f8f');
    }
    // as patas da frente, curtinhas e grossas, apoiadas na barriga
    for (const s of [-1, 1]) {
      T.forma(F.tubo(s * 17, -33, s * 12, -20, 7.5, 7.5), [-30, -44, 30, -8], R.pelo, { R: 7, linha: L });
      T.el(s * 11, -18, 8, 6.4, pata, { R: 6, linha: L });
      for (const d of [-2.5, 2]) T.traco([[s * 11 + d, -16.5], [s * 11 + d, -13.5]], 1.2, L);
    }
    // a coleira
    T.forma(F.fio([[-19, -45], [-9, -40], [0, -38.6], [9, -40], [19, -45]], 3, 3), [-25, -50, 25, -32], ({ caramelo: ['#8f1f36', '#d8433b', '#f0665a', '#ff9a8a'], golden: ['#1f4a8f', '#3d7fd6', '#6aa5ee', '#a8d0ff'], pug: ['#6a1a52', '#c23a8a', '#e868ac', '#ffa5d2'] })[raca], { R: 3, linha: '#3a1420' });
    T.el(0, -34, 4, 4, ['#c98a1c', '#f6c443', '#ffe27a', '#fff6c8'], { R: 4, linha: '#8a5a10' });
  }

  /* ================================================================ DEITADO DE LADO (o paciente na mesa) */
  /* Desenhado em unidades próprias (300 × 168) e pintado na escala Z pedida, para o campo cirúrgico ficar grande no PC e
     caber no celular sem borrar. Cada camada guarda os seus quadros: o corpo respira (6), a patinha sonha (3), o rabo (5).
       const D = new Cao.Deitado(raca, w, h, Z, ox, oy)     tela de w × h; (ox, oy) = a unidade que cai no canto
       D.fila()    lista de funções que preparam as camadas (para gastar aos poucos na transição)
       D.desenha(g, { resp, pata, rabo }, dy)                sem a cabeça (a cabeça é desenhada à parte, ela tem expressão) */
  Cao.DW = 300; Cao.DH = 168;
  Cao.CABECA = { x: 60, y: 92, giro: -0.12, esc: 1.06 };
  const PULMAO = [0, 0.8, 1.6, 2.2, 1.5, 0.6];

  function rabo(T, raca, q) {
    const R = Cao.RACAS[raca], a = [-0.12, 0, 0.12, 0.24, 0.34][q];
    T.em(238, 92, -a, 1, 1, () => {
      if (raca === 'pug') { T.forma(F.fio([[0, 0], [13, -9], [24, -14], [33, -7], [30, 4], [20, 3], [20, -4]], 8, 5), [-12, -28, 44, 18], R.pelo, { R: 8, linha: R.linha }); return; }
      const gold = raca === 'golden';
      let f = F.fio([[0, 0], [17, -3], [30, -13], [37, -28]], gold ? 10 : 8, gold ? 9 : 5);
      if (gold) f = F.tufos(f, 24, -12, 18, 3.4);
      T.forma(f, [-14, -48, 54, 16], R.pelo, { R: 8, linha: R.linha, id: 5 });
      T.el(38, -31, 10, 11, R.claro, { so: 5, tinge: true });
    });
  }
  // uma perninha grossa e mole, com a sola virada para nós (as almofadinhas)
  function perna(T, R, claro, x, y, ang, comp, r, longe) {
    const ram = longe ? [R.linha, R.pelo[0], R.pelo[0], R.pelo[1]] : R.pelo, cl = longe ? [R.linha, claro[0], claro[0], claro[1]] : claro;
    T.em(x, y, ang, 1, 1, () => {
      T.forma(F.fio([[0, 0], [comp * 0.5, 1.5], [comp, 0]], r + 2.5, r), [-r - 6, -r - 8, comp + r + 4, r + 10], ram, { R: r + 2, linha: R.linha });
      T.el(comp + 4, 0, r + 1.5, r + 2.6, cl, { R: r + 1, linha: R.linha, id: 7 });
      const al = longe ? '#a5625f' : '#ec9a98';
      T.el(comp + 3, 0.5, r * 0.42, r * 0.52, al, { so: 7 });
      for (const [dx, dy] of [[5.5, -6.6], [9.3, -2.4], [9.3, 2.8], [5.5, 7]]) T.el(comp + 3 + dx * r / 11.5, 0.3 + dy * r / 11, r * 0.17, r * 0.18, al, { so: 7 });
    });
  }
  const patinha = (raca) => (raca === 'pug' ? Cao.RACAS.pug.pelo : Cao.RACAS[raca].claro);
  function longe(T, raca) {
    const R = Cao.RACAS[raca], c = patinha(raca);
    perna(T, R, c, 118, 130, 2.15, 22, 10, true);
    perna(T, R, c, 206, 132, 1.95, 18, 10.5, true);
  }
  // a forma do tronco (também usada pela tosa e pelo campo: só existe onde há corpo)
  Cao.tronco = function (raca, resp) {
    const k = PULMAO[resp || 0];
    let f = F.une(30, F.el(116, 92, 38, 37), F.el(164, 84 - k * 0.5, 58, 50 + k), F.el(168, 102 + k * 0.4, 62, 44 + k), F.el(212, 96, 36, 41));
    if (raca === 'golden') f = F.tufos(f, 168, 94, 46, 2.6);
    f.liso = F.el(166, 92, 92, 57 + k);   // a luz de um barrigão só, redondo
    return f;
  };
  function corpo(T, raca, resp) {
    const R = Cao.RACAS[raca], k = PULMAO[resp], gold = raca === 'golden';
    T.forma(Cao.tronco(raca, resp), [64, 22, 262, 156], R.pelo, { R: 44, linha: R.linha, id: 1, luz: 0.03 });
    let b = F.une(16, F.el(158, 142 + k, 74, 26), F.el(96, 116, 24, 22));
    if (gold) b = F.tufos(b, 160, 136, 30, 2.6);
    T.forma(b, [56, 80, 250, 172], R.claro, { so: 1, tinge: true });
    if (raca === 'caramelo') T.el(206, 47 - k * 0.6, 27, 17, R.orelha, { so: 1, tinge: true });
    // a coxa gorda e a dobrinha
    T.forma(F.el(220, 110, 29, 29), [188, 78, 252, 142], R.pelo, { R: 25, linha: R.pelo[0], id: 1, so: 1 });
    T.traco([[187, 132], [181, 125], [180, 117]], 1.8, R.claro[0], { so: 1 });
  }
  function perto(T, raca, q) {
    const R = Cao.RACAS[raca], c = patinha(raca), g = [0, 0.16, -0.14][q];
    perna(T, R, c, 106, 118, 2.45 + g, 27, 11.5, false);
    perna(T, R, c, 222, 124, 1.55 + g * 0.6, 17, 12, false);
  }
  Cao.Deitado = class {
    constructor(raca, w, h, Z, ox, oy) { Object.assign(this, { raca, w, h, Z, ox, oy }); this.c = {}; }
    camada(ch, fazer, contorno) {
      let T = this.c[ch];
      if (!T) {
        T = this.c[ch] = new Tinta(this.w, this.h);
        T.em(-this.ox * this.Z, -this.oy * this.Z, 0, this.Z, this.Z, () => fazer(T));
        if (contorno !== false) T.contorno(Cao.RACAS[this.raca].contorno);
      }
      return T;
    }
    rabo(q) { return this.camada('r' + q, (T) => rabo(T, this.raca, q)); }
    longe() { return this.camada('l', (T) => longe(T, this.raca)); }
    corpo(q) { return this.camada('c' + q, (T) => corpo(T, this.raca, q)); }
    perto(q) { return this.camada('p' + q, (T) => perto(T, this.raca, q)); }
    fila() {
      const L = [() => this.longe()];
      for (let i = 0; i < 6; i++) L.push(() => this.corpo(i));
      for (let i = 0; i < 5; i++) L.push(() => this.rabo(i));
      for (let i = 0; i < 3; i++) L.push(() => this.perto(i));
      return L;
    }
    desenha(g, e, dy) {
      for (const T of [this.rabo(e.rabo || 0), this.longe(), this.corpo(e.resp || 0), this.perto(e.pata || 0)]) g.drawImage(T.pronto(), 0, dy || 0);
    }
  };
})();
