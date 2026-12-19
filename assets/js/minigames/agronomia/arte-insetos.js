/* Trivento Experience — AGRONOMIA · os INSETOS (DL.Agro.Insetos), vistos de CIMA, desenhados do zero com o pincel do cachorro
   (Vet.Tinta: volumes em 4 tons, luz de cima-esquerda, borda de dentro escura e contorno colorido, nunca preto puro).

   7 pragas (cores de terra e de folha, olho amarelado de pálpebra caída: "fofas e levemente nojentas") e 4 amigos (cores
   vivas, olho branco enorme com dois brilhos e bochecha rosada). Dá para separar praga de amigo só pela cor e pela forma.

     Insetos.quadro(tipo, pose)        o canvas (guardado) do inseto: QUADRO × QUADRO px, o centro do bicho no meio
     Insetos.desenha(g, tipo, pose, x, y)  carimba centrado em (x, y), sempre em pixel inteiro (nunca escala: grade única)
     pose = { estado, f, nivel, dir }
        estado  'parado' (4 quadros) · 'anda' (6) · 'voa' (4) · 'susto' (3: antecipa, estica, assenta) · 'ofendida' (2) · 'pego' (2)
        nivel   0 tranquilo · 1 desconfiado · 2 assustado (olho arregalado, estica e amassa) · 3 pânico (suor, corre)
        dir     0..15 (0 = para a direita, sentido horário de 22,5° em 22,5°)
   As medidas são em pixel da tela do jogo (1x). */
(function () {
  'use strict';
  const DL = window.DL, Agro = (DL.Agro = DL.Agro || {}), Tinta = DL.Vet.Tinta, F = Tinta.F;
  const QUADRO = 48, MEIO = 24;
  const FRAMES = { parado: 4, anda: 6, voa: 4, susto: 3, ofendida: 2, pego: 2 };

  /* ================================================================ as paletas (sombra → base → luz → brilho) e a linha */
  const P = {
    // pragas: verdes de folha, marrons de terra, palha
    soja: ['#3d6a1f', '#68a12f', '#9ccb45', '#d6f08a'], sojaL: '#223f14', listra: ['#cfd9a0', '#eef2c4', '#fbfbe0', '#ffffff'],
    cart: ['#5b4334', '#866650', '#ac8b6c', '#d3b796'], cartL: '#2e1f19', cartCab: ['#2f201a', '#4d362a', '#6c4c3a', '#8f6a52'],
    perc: ['#4b2c19', '#7b4c2a', '#a9733f', '#d29f66'], percL: '#2b180c', percEsc: ['#6a4a22', '#9a7238', '#c49a52', '#e6c27e'],
    mbAsa: ['#c8cfc0', '#e9eee0', '#fbfdf5', '#ffffff'], mbL: '#7d7d62', mbCorpo: ['#b39b2c', '#dcc44a', '#f0dc72', '#fff2a8'],
    cig: ['#a08a3a', '#cdb65a', '#e6d47e', '#fbf0b6'], cigL: '#5e4c1a', cigAsa: ['#c9c08a', '#e4dcaa', '#f3eccb', '#fffbe8'],
    vaq: ['#2f6a2a', '#4f9a3c', '#7cc455', '#b6ea8a'], vaqL: '#173d17', vaqCab: ['#6a2a1a', '#9a4426', '#c46a3a', '#e69a66'], vaqPinta: ['#c9a21a', '#f0cc2e', '#ffe46a', '#fff6b8'],
    pul: ['#1f1826', '#3a2f45', '#5a4c6a', '#8a7aa0'], pulL: '#120c18',
    // amigos: vermelho, laranja, ouro, verde-água
    joa: ['#9a1b24', '#de3a2e', '#ff6c4a', '#ffb38a'], joaL: '#4f0d14', preto: ['#17101c', '#251a2c', '#3d3048', '#5e5070'],
    vesp: ['#b2650e', '#e89a22', '#ffc847', '#fff0a0'], vespL: '#5c3208', vespOlho: ['#8a1410', '#d8301f', '#ff6a4c', '#ffb2a0'],
    abe: ['#a8670f', '#e09f1d', '#ffcb45', '#fff0a0'], abeL: '#3d2410', faixa: ['#1d130c', '#2e1f14', '#4a3524', '#6c523a'], peludo: ['#6a4a2a', '#8f6a3e', '#b58f58', '#d8b884'],
    cris: ['#3f8a52', '#62b874', '#93dc9c', '#d2f7d0'], crisL: '#1f5233', crisOlho: ['#a8740c', '#e4a81e', '#ffd34e', '#fff2b0'],
    asa: ['#b8d6e6', '#dff1fb', '#f4fbff', '#ffffff'], asaL: '#7ea2b6', asaCris: ['#a9d9b4', '#d8f4dc', '#effcf0', '#ffffff'],
    // olhos
    clara: ['#c9d1df', '#ffffff', '#ffffff', '#ffffff'], claraPraga: ['#bdb27a', '#ece2a8', '#f8f1c8', '#fffbe6'], pupila: '#1c1424',
    suor: ['#4a8ad0', '#7fb8f0', '#b8dcff', '#ffffff'], rosa: '#ff8fa0', dente: '#fffbe6', raiva: '#e0303a',
  };

  /* ================================================================ as fichas (sem texto no desenho: o jogo usa estes dados) */
  const INFO = {
    lagarta_soja: { praga: true, voa: false, linha: P.sojaL, tam: 30 },
    lagarta_cartucho: { praga: true, voa: false, linha: P.cartL, tam: 30 },
    percevejo: { praga: true, voa: false, linha: P.percL, tam: 24 },
    mosca_branca: { praga: true, voa: true, linha: P.mbL, tam: 15 },
    cigarrinha: { praga: true, voa: false, pula: true, linha: P.cigL, tam: 20 },
    vaquinha: { praga: true, voa: false, linha: P.vaqL, tam: 20 },
    pulgao: { praga: true, voa: false, linha: P.pulL, tam: 14 },
    joaninha: { praga: false, voa: true, linha: P.joaL, tam: 20 },
    vespinha: { praga: false, voa: true, linha: P.vespL, tam: 20 },
    abelha: { praga: false, voa: true, linha: P.abeL, tam: 22 },
    crisopa: { praga: false, voa: true, linha: P.crisL, tam: 26 },
  };
  const ORDEM = ['lagarta_soja', 'lagarta_cartucho', 'percevejo', 'mosca_branca', 'cigarrinha', 'vaquinha', 'pulgao', 'joaninha', 'vespinha', 'abelha', 'crisopa'];

  /* ================================================================ os fios de 1 px (depois do contorno: nunca engrossam) */
  function fio(T, pts, cor) { T._fios.push({ p: pts.map(([x, y]) => T.onde(x, y)), cor }); }
  function pixel(T, x, y, cor) { T._fios.push({ p: [T.onde(x, y)], cor }); }
  function riscaFios(T) {
    for (const { p, cor, fn } of T._fios) {
      if (fn) { fn(); continue; }
      if (p.length === 1) { T.ponto(p[0][0], p[0][1], cor); continue; }
      for (let i = 0; i < p.length - 1; i++) {
        let x0 = Math.round(p[i][0]), y0 = Math.round(p[i][1]); const x1 = Math.round(p[i + 1][0]), y1 = Math.round(p[i + 1][1]);
        const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
        for (let k = 0; k < 64; k++) { T.ponto(x0, y0, cor); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
      }
    }
  }

  function poligono(pts) {
    // o sentido dos vértices não importa: a área diz para que lado fica o "fora"
    let area = 0; pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; });
    const k = area > 0 ? 1 : -1;
    const E = pts.map((a, i) => { const b = pts[(i + 1) % pts.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [a[0], a[1], (k * dy) / l, (-k * dx) / l]; });
    return (x, y) => { let d = -1e9; for (const [ax, ay, nx, ny] of E) { const v = (x - ax) * nx + (y - ay) * ny; if (v > d) d = v; } return d; };
  }

  /* ================================================================ o ROSTO: carimbo de pixel sempre em pé
     O corpo gira; o rosto não: ele olha para o jogador e as pupilas apontam para onde o bicho anda. Cada pixel é colocado à
     mão (branco do olho, pupila, um brilho no alto à esquerda, a luz do jogo), então nada vira ruído em 1x. */
  function rosto(T, o, p) {
    const [cx, cy] = T.onde(0, 0), m = T.m, n = Math.hypot(m[0], m[1]) || 1;
    T._fios.push({ fn: () => carimba(T, Math.round(cx), Math.round(cy), m[0] / n, m[1] / n, o, p) });
  }
  function carimba(T, cx, cy, fx, fy, o, p) {
    const nv = p.nivel || 0, est = p.estado, amigo = o.amigo, L = o.linha, pp = (x, y, c) => T.ponto(x, y, c);
    const grande = nv >= 2 || est === 'susto' ? 0.7 : 0, rx = o.rx + grande, ry = o.ry + grande, ey = cy + (o.y || -1);
    for (const s of [-1, 1]) {
      const ex = cx + s * o.sep;
      if (est === 'pego') { for (const [i, j] of [[-1, -1], [0, 0], [-1, 1]]) pp(ex + i * -s, ey + j, P.pupila); continue; }
      if (p.piscar) { for (let i = -1; i <= 1; i++) pp(ex + i, ey, L); continue; }
      // o branco do olho (oval em pixel) com a borda de 1 px
      const cheio = new Set(), R = Math.ceil(Math.max(rx, ry)) + 1;
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if ((i * i) / (rx * rx) + (j * j) / (ry * ry) <= 1) cheio.add(i + ',' + j);
      const tem = (i, j) => cheio.has(i + ',' + j);
      for (let j = -R - 1; j <= R + 1; j++) for (let i = -R - 1; i <= R + 1; i++) {
        if (tem(i, j)) pp(ex + i, ey + j, (tem(i + 1, j) && tem(i, j + 1)) ? o.clara[1] : o.clara[0]);
        else if (tem(i + 1, j) || tem(i - 1, j) || tem(i, j + 1) || tem(i, j - 1)) pp(ex + i, ey + j, L);
      }
      // a pupila: amigo 2×2, praga 1×2 (olhar de lado), assustado 1 px. desconfiado: as duas olham para o mesmo lado
      let dx = Math.round(fx * 1.1), dy = Math.round(fy * 1.1);
      if (nv === 1) { dx = 1; dy = 0; }
      if (nv >= 2 || est === 'susto') { dx = 0; dy = 0; }
      const pupila = nv >= 2 || est === 'susto' || est === 'ofendida' ? [[0, 0]] : amigo ? [[-1, -1], [0, -1], [-1, 0], [0, 0]] : [[0, -1], [0, 0]];
      const sx0 = amigo && !(nv >= 2) ? 1 : 0;
      pupila.forEach(([i, j]) => pp(ex + i + dx + sx0 * (dx >= 0 ? 0 : 0), ey + j + dy + (amigo ? 1 : 0), P.pupila));
      if (amigo && nv < 2 && est !== 'susto' && est !== 'ofendida') pp(ex - 1 + dx, ey + dy, '#ffffff');
      // a pálpebra: praga com cara de sonsa; amigo desconfiado ergue uma; ofendida franze por dentro
      let corta = null;
      if (est === 'ofendida') corta = (i, j) => j <= -Math.ceil(ry) + 1 + Math.max(0, Math.round((-s * i + rx) * 0.45));
      else if (!amigo && nv < 2 && est !== 'susto') corta = (i, j) => j <= (nv === 1 ? 0 : -1);
      else if (amigo && nv === 1 && s > 0) corta = (i, j) => j <= -1;
      if (corta) for (const k of cheio) { const [i, j] = k.split(',').map(Number); if (corta(i, j)) pp(ex + i, ey + j, tem(i, j + 1) && !corta(i, j + 1) ? L : o.palp); }
    }
    // a boca, embaixo dos olhos
    const my = ey + Math.ceil(ry) + 1;
    if (o.semBoca) return;
    const boca = est === 'pego' ? [[-1, 1], [0, 0], [1, 1]] : nv >= 3 ? [[-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]] : nv >= 2 || est === 'susto' ? [[0, 0], [0, 1]] :
      est === 'ofendida' ? [[-1, 1], [0, 0], [1, 1]] : amigo ? [[-1, 0], [0, 1], [1, 0]] : [[-1, 1], [0, 1], [1, 0]];
    boca.forEach(([i, j]) => pp(cx + i, my + j, nv >= 2 && est !== 'pego' ? (o.bocaCor ? '#ff8f9a' : '#5a1a2a') : (o.bocaCor || P.pupila)));
    if (!amigo && nv < 2 && est !== 'pego' && est !== 'susto') pp(cx - 1, my + 2, P.dente);
    // bochechas rosadas (amigos), a raiva da ofendida, o suor do pânico
    if (amigo && nv < 2 && est !== 'ofendida') for (const s of [-1, 1]) { pp(cx + s * (o.sep + 2), my - 1, P.rosa); pp(cx + s * (o.sep + 1), my - 1, P.rosa); }
    if (est === 'ofendida') {
      for (const s of [-1, 1]) pp(cx + s * (o.sep + 1), my - 1, '#ff5a6a');
      const ax = cx + o.sep + 4, ay = ey - Math.ceil(ry) - 3;
      for (const [i, j] of [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]) pp(ax + i, ay + j, P.raiva);
    }
    if (nv >= 3) {
      const k = (p.f || 0) % 2, ax = cx + (k ? -1 : 1) * (o.sep + Math.ceil(rx) + 1), ay = ey - Math.ceil(ry) - 3 + k;
      pp(ax, ay - 1, P.suor[2]); pp(ax, ay, P.suor[1]); pp(ax - 1, ay + 1, P.suor[0]); pp(ax, ay + 1, P.suor[1]); pp(ax + 1, ay + 1, P.suor[0]); pp(ax, ay + 2, P.suor[0]);
    }
  }
  const CLARA = ['#d9d4c4', '#ffffff'], CLARA_P = ['#d8cc8a', '#f6eec0'];

  /* ================================================================ as peças comuns */
  // as pernas: 3 pares saindo dos lados. tripé: (frente-esq, meio-dir, trás-esq) andam juntas
  function pernas(T, xs, larg, cor, fase, comp) {
    comp = comp || 1;
    xs.forEach((x, i) => {
      for (const s of [-1, 1]) {
        const lado = (i + (s > 0 ? 1 : 0)) % 2 ? 1 : -1, a = lado * fase, inc = (i - 1) * 1.6, w = larg[i];
        fio(T, [[x, s * (w - 0.5)], [x + inc + a * 1.1, s * (w + 2.6 * comp)], [x + inc * 1.9 + a * 2.2, s * (w + 4.6 * comp)]], cor);
      }
    });
  }
  // as antenas: dois fios para a frente que balançam
  function antenas(T, x, y0, abre, comp, cor, onda, cotovelo) {
    for (const s of [-1, 1]) {
      const m = [x + comp * 0.5, s * (y0 + abre * 0.45) + s * onda * 0.6], p = cotovelo ? [x + comp * 0.75, s * (y0 + abre * 1.25) + s * onda] : [x + comp, s * (y0 + abre) + s * onda];
      fio(T, [[x, s * y0], m, p], cor);
    }
  }
  // a asa: um oval transparente (o corpo aparece por baixo) com as nervuras
  function asa(T, cx, cy, rx, ry, giro, rampa, linha, nerv) {
    T.forma(F.el(cx, cy, rx, ry, giro), [cx - rx - ry - 1, cy - rx - ry - 1, cx + rx + ry + 1, cy + rx + ry + 1], rampa, { R: ry * 0.8, linha, alfa: 0.62 });
    if (nerv) {
      const c = Math.cos(giro), s = Math.sin(giro);
      T.traco([[cx - c * rx * 0.7, cy - s * rx * 0.7], [cx + c * rx * 0.55, cy + s * rx * 0.55]], 0.9, nerv, { alfa: 0.6 });
    }
  }

  /* ================================================================ as fases da animação */
  function ritmo(p) {
    const f = p.f || 0, e = p.estado || 'parado';
    return {
      perna: e === 'anda' ? Math.sin((f / 6) * Math.PI * 2) : e === 'susto' || (p.nivel || 0) >= 3 ? Math.sin(f * 2.1) : 0,
      resp: e === 'parado' ? [0, 0.5, 1, 0.5][f % 4] : 0,
      onda: e === 'anda' ? Math.sin((f / 6) * Math.PI * 2) : e === 'parado' ? [0, 0.6, 1, 0.6][f % 4] * 0.8 : 0,
      asa: e === 'voa' ? [1, 0.35, -0.6, 0.35][f % 4] : 0,
      piscar: e === 'parado' && f % 4 === 3 && !(p.nivel >= 2),
    };
  }
  // amassa e estica: o susto antecipa (amassa), passa do ponto (estica) e assenta
  function escala(p) {
    const n = p.nivel || 0;
    if (p.estado === 'susto') return [[0.84, 1.16], [1.18, 0.86], [1.04, 0.97]][p.f % 3];
    if (p.estado === 'ofendida') return [[1, 1.08], [1.02, 1.12]][p.f % 2];
    if (p.estado === 'pego') return [[0.88, 1.1], [0.94, 1.05]][p.f % 2];
    if (n === 3) return [1.08, 0.94];
    if (n === 2) return [1.03, 0.98];
    if (p.estado === 'parado') return [1 - [0, 0.02, 0.04, 0.02][p.f % 4], 1 + [0, 0.02, 0.04, 0.02][p.f % 4]];
    return [1, 1];
  }

  /* ================================================================ as PRAGAS */
  // lagarta: gomos redondos em fila (a onda corre de trás para a frente), falsas pernas dos lados e a cabeça grande
  function lagarta(T, p, r, cart) {
    const L = cart ? P.cartL : P.sojaL, corpo = cart ? P.cart : P.soja, cab = cart ? P.cartCab : P.soja, n = 6, gomos = [];
    for (let i = 0; i < n; i++) {
      const fase = (p.estado === 'anda' || (p.nivel || 0) >= 3 ? (p.f / 6) * Math.PI * 2 : 0) - i * 1.05;
      gomos.push([-16 + i * 4.5 + Math.sin(fase) * 0.9, p.estado === 'anda' ? Math.sin(fase * 0.5) * 0.4 : 0, i === 0 ? 3.2 : 3.9 + (i > 1 && i < n - 1 ? 0.2 : 0)]);
    }
    T.forma(F.une(0.5, ...gomos.map(([x, y, rr]) => F.el(x, y, rr * 0.98, rr))), [-21, -6, 10, 6], corpo, { R: 4.2, id: 3 });
    if (!cart) for (const s of [-1, 1]) T.traco(gomos.map(([x, y]) => [x, y + s * 2.1]), 1, P.listra[1], { so: 3 });
    else gomos.forEach(([x, y], i) => { if (i > 0) for (const s of [-1, 1]) pixel(T, x, y + s * 1.6, P.cartL); });
    // as falsas pernas: dois pixels escuros saindo de cada gomo do meio
    gomos.forEach(([x, y, rr], i) => { if (i > 0 && i !== 3) for (const s of [-1, 1]) fio(T, [[x - 0.6, y + s * (rr + 1)], [x + 0.6, y + s * (rr + 1)]], L); });
    const hx = gomos[n - 1][0] + 6.4, hy = gomos[n - 1][1];
    T.em(hx, hy, 0, 1, 1, () => {
      T.el(0, 0, 5.8, 5.8, cab, { R: 5.8 });
      // cartucho: o "Y" claro de cabeça para baixo na testa
      if (cart) { T.traco([[-4.2, 0], [-1.4, 0]], 1.1, '#f4ead0'); T.traco([[-1.4, 0], [0.2, -1.6]], 1.1, '#f4ead0'); T.traco([[-1.4, 0], [0.2, 1.6]], 1.1, '#f4ead0'); }
      rosto(T, { sep: 3, rx: 1.5, ry: 2, amigo: false, linha: L, palp: cab[2], clara: CLARA_P }, p);
    });
  }
  function percevejo(T, p, r) {
    const L = P.percL;
    pernas(T, [-4, 0.5, 4.5], [5.6, 6.6, 6], L, r.perna);
    // o escudo: largo no ombro (com os dois espinhos) e arredondado atrás
    // o escudo de 5 lados, com um espinho em cada ombro (sentido horário: a ponta de trás fica em x = -11)
    const corpo = poligono([[6.5, 4.4], [2, 7.2], [-7, 4.8], [-11, 0], [-7, -4.8], [2, -7.2], [6.5, -4.4]]);
    const esp = (s) => poligono(s < 0 ? [[4.6, -5.2], [6.2, -10.4], [0.6, -6.6]] : [[0.6, 6.6], [6.2, 10.4], [4.6, 5.2]]);
    T.forma(F.une(0.35, corpo, esp(-1), esp(1)), [-12, -11, 8, 11], P.perc, { R: 5, id: 4 });
    // o escutelo: o triângulo claro do meio, de ponta para trás
    T.forma(poligono([[3, 3.2], [-6.5, 0], [3, -3.2]]), [-7, -4, 4, 4], P.percEsc, { R: 2.4, so: 4 });
    fio(T, [[-10, -2], [-11, 0], [-10, 2]], P.perc[0]);
    T.em(9.4, 0, 0, 1, 1, () => {
      T.el(0.4, 0, 4.6, 4.8, P.perc, { R: 4.6 });
      rosto(T, { sep: 3, rx: 1.4, ry: 1.9, amigo: false, linha: L, palp: P.perc[2], clara: CLARA_P }, p);
      antenas(T, 3.2, 1.2, 3.5, 7, L, r.onda * 0.7);
    });
  }
  function moscaBranca(T, p, r) {
    const L = P.mbL, bate = p.estado === 'voa' ? r.asa : 0;
    T.el(0, 0, 4.6, 2.6, P.mbCorpo, { R: 3 });
    // as asas brancas em telhado (abrem e fecham no voo)
    for (const s of [-1, 1]) T.forma(F.el(-1.6, s * (2.4 + bate * 1.6), 5.6, 3.3, s * (0.3 + bate * 0.5)), [-9, -8, 6, 8], P.mbAsa, { R: 3.3 });
    T.em(4.4, 0, 0, 1, 1, () => {
      T.el(0, 0, 3.6, 3.8, P.mbCorpo, { R: 3.6 });
      // os olhos VERMELHOS (a mosca-branca tem mesmo)
      rosto(T, { sep: 2, rx: 1.1, ry: 1.3, amigo: false, linha: '#6a1010', palp: P.mbCorpo[2], clara: ['#c83a2a', '#ef6a52'], y: 0, semBoca: (p.nivel || 0) < 2 && p.estado !== 'pego' }, p);
      antenas(T, 2.6, 0.8, 2, 3.5, L, r.onda * 0.4);
    });
  }
  function cigarrinha(T, p, r) {
    const L = P.cigL;
    pernas(T, [-2.5, 1.5, 4.5], [2.6, 3, 2.8], L, r.perna, 0.8);
    // a cunha comprida (as asas fechadas passam do corpo)
    T.forma(F.une(2, F.el(-2, 0, 9.5, 3.1), F.el(-7, 0, 5, 2.1)), [-14, -5, 9, 5], P.cigAsa, { R: 3.4, id: 5 });
    T.traco([[-14, 0], [3, 0]], 1, P.cig[0], { so: 5 });
    // a cabeça larga com as DUAS PINTAS pretas (a marca da cigarrinha-do-milho)
    T.em(7.4, 0, 0, 1, 1, () => {
      T.el(0.4, 0, 4.2, 5.2, P.cig, { R: 4.4 });
      for (const s of [-1, 1]) T.el(-1.3, s * 1.2, 0.9, 0.9, P.pupila);
      rosto(T, { sep: 3, rx: 1.4, ry: 1.9, amigo: false, linha: L, palp: P.cig[2], clara: CLARA_P }, p);
    });
  }
  function vaquinha(T, p, r) {
    const L = P.vaqL;
    pernas(T, [-3.5, 0.5, 4], [4.6, 5.2, 4.8], L, r.perna);
    T.forma(F.el(-2, 0, 7.6, 5.6), [-10, -7, 6, 7], P.vaq, { R: 6, id: 7 });
    T.traco([[-9.5, 0], [5, 0]], 1, P.vaq[0], { so: 7 });
    // as SEIS pintas amarelas (3 de cada lado)
    for (const s of [-1, 1]) for (const x of [-6.4, -2.4, 1.8]) T.el(x, s * 2.7, 1.5, 1.4, P.vaqPinta[1], { so: 7 });
    T.forma(F.el(5.6, 0, 2, 3.6), [3.4, -4, 7.8, 4], P.vaq, { R: 3 });
    T.em(8.8, 0, 0, 1, 1, () => {
      T.el(0.6, 0, 4.2, 4.6, P.vaqCab, { R: 4.4 });
      rosto(T, { sep: 3, rx: 1.3, ry: 1.8, amigo: false, linha: L, palp: P.vaqCab[2], clara: CLARA_P }, p);
      antenas(T, 2.4, 1.6, 4.5, 8, L, r.onda * 0.9);
    });
  }
  function pulgao(T, p, r) {
    const L = P.pulL;
    pernas(T, [-2.5, 0, 2.5], [3.2, 3.8, 3.4], L, r.perna * 0.7, 0.9);
    // os dois "canudinhos" (sifúnculos) atrás e a pera brilhante
    for (const s of [-1, 1]) T.traco([[-3.5, s * 2.2], [-7, s * 3.4]], 1.6, P.pul[1]);
    T.forma(F.une(2, F.el(-1.4, 0, 5.2, 4.4), F.el(3, 0, 3, 3.2)), [-7, -5, 6.5, 5], P.pul, { R: 5 });
    T.el(4.2, 0, 3.6, 3.8, P.pul, { R: 3.6 });
    T.em(4.4, 0, 0, 1, 1, () => {
      rosto(T, { sep: 2, rx: 1.1, ry: 1.3, amigo: false, linha: L, palp: P.pul[2], clara: CLARA_P, y: 0 }, p);
      antenas(T, 2.4, 1, 4, 6, P.pul[2], r.onda * 0.5);
    });
  }

  /* ================================================================ os AMIGOS */
  function joaninha(T, p, r) {
    const L = P.joaL, voa = p.estado === 'voa';
    pernas(T, [-3, 1, 4.5], [5.6, 6.4, 6], P.preto[1], r.perna);
    if (voa) for (const s of [-1, 1]) asa(T, -3, s * (7 + r.asa * 1.5), 8, 3.4, s * (0.5 + r.asa * 0.25), P.asa, P.asaL, P.asaL);
    // o casco (os dois élitros): abrem um pouco no voo
    const abre = voa ? 1.4 : 0;
    for (const s of [-1, 1]) {
      T.forma(F.cruza(F.el(-1.5, s * abre, 8, 7.4, s * abre * 0.06), (X, Y) => -s * (Y - s * abre)), [-10, -9, 7.5, 9], P.joa, { R: 7, id: 8 + (s > 0 ? 1 : 0) });
      for (const [x, y, rr] of [[-5, 3.6, 1.6], [0, 4.6, 1.5], [-1.2, 1.7, 1.2]]) T.el(x, s * (y + abre), rr, rr, P.preto[1], { so: 8 + (s > 0 ? 1 : 0) });
    }
    T.el(4.6, 0, 1.4, 1.4, P.preto[1], { so: [8, 9] });
    // o pronoto preto com as manchas brancas, e a cabeça
    T.forma(F.el(6, 0, 2.6, 5), [3, -5.5, 9, 5.5], P.preto, { R: 3 });
    for (const s of [-1, 1]) T.el(6.2, s * 3, 1, 1.2, '#f4f0ff');
    T.em(9, 0, 0, 1, 1, () => {
      T.el(0.8, 0, 4.6, 4.9, P.preto, { R: 4.6 });
      rosto(T, { sep: 3, rx: 1.6, ry: 2.1, amigo: true, linha: L, palp: P.preto[2], clara: CLARA, bocaCor: '#ffd6dc' }, p);
    });
  }
  function vespinha(T, p, r) {
    const L = P.vespL, voa = p.estado === 'voa';
    pernas(T, [-1, 2, 4.5], [2.4, 2.8, 2.6], L, r.perna, 1.1);
    // as asas: abertas e batendo no voo, deitadas para trás parada
    const asas = () => { for (const s of [-1, 1]) { const g = voa ? s * (1.1 + r.asa * 0.35) : s * 2.55; asa(T, 2 + Math.cos(g) * 5, Math.sin(g) * 5, 5.4, 2.1, g, P.asa, P.asaL, P.asaL); } };
    if (!voa) asas();
    // o abdômen (gota amarela com faixa e ponta escuras), a cintura fininha, o tórax e a cabeça
    T.forma(F.el(-5.2, 0, 4.8, 3.2), [-11, -4, 0.5, 4], P.vesp, { R: 3.4, id: 10 });
    T.forma(F.tubo(-5.5, -4, -5.5, 4, 0.9, 0.9), [-7, -5, -4, 5], P.faixa, { so: 10, tinge: true });
    T.el(-9.2, 0, 1.5, 1.8, P.faixa, { R: 2, so: 10 });
    T.forma(F.tubo(-0.8, 0, 0.8, 0, 0.7, 0.7), [-2, -1, 2, 1], P.vesp[0]);
    T.el(2.8, 0, 2.6, 2.4, P.vesp, { R: 2.6 });
    if (voa) asas();
    T.em(6.6, 0, 0, 1, 1, () => {
      T.el(0.6, 0, 4.2, 4.6, P.vesp, { R: 4.2 });
      // os olhos VERMELHOS (a vespinha Trichogramma tem olho vermelho)
      rosto(T, { sep: 3, rx: 1.4, ry: 1.9, amigo: true, linha: '#8a1410', palp: P.vespOlho[1], clara: CLARA }, p);
      antenas(T, 2.4, 1.2, 4, 6.5, L, r.onda, true);
    });
  }
  function abelha(T, p, r) {
    const L = P.abeL, voa = p.estado === 'voa';
    pernas(T, [-1, 2, 5], [4.4, 4.8, 4.4], L, r.perna, 0.9);
    const asas = () => { for (const s of [-1, 1]) for (const k of [0, 1]) {
      const g = voa ? s * (1.35 + k * 0.4 + r.asa * 0.45) : s * (2.3 + k * 0.32);
      asa(T, 2.4 + Math.cos(g) * (4.6 - k), Math.sin(g) * (4.6 - k), 4.8 - k * 1.2, 2.2 - k * 0.4, g, P.asa, P.asaL, k ? null : P.asaL);
    } };
    if (!voa) asas();
    // o abdômen listrado, redondo e gordinho, com o ferrão
    T.forma(F.el(-4.4, 0, 6.6, 5.4), [-11.5, -6, 2.5, 6], P.abe, { R: 5.4, id: 11 });
    for (const x of [-7.6, -4.4, -1.2]) T.forma(F.tubo(x, -6, x, 6, 1.05, 1.05), [x - 2, -7, x + 2, 7], P.faixa, { so: 11, tinge: true });
    fio(T, [[-11.6, 0], [-12.6, 0]], L);
    // o tórax peludo
    T.forma(F.tufos(F.el(3, 0, 3.6, 4.2), 3, 0, 12, 0.7), [-1, -5, 7, 5], P.peludo, { R: 3.6 });
    if (voa) asas();
    T.em(7.8, 0, 0, 1, 1, () => {
      T.el(0.8, 0, 4.6, 4.9, P.faixa, { R: 4.6 });
      rosto(T, { sep: 3, rx: 1.6, ry: 2.1, amigo: true, linha: L, palp: P.faixa[2], clara: CLARA, bocaCor: '#ffd6dc' }, p);
      antenas(T, 2.6, 1.2, 3, 4.5, L, r.onda * 0.6, true);
    });
  }
  function crisopa(T, p, r) {
    const L = P.crisL, voa = p.estado === 'voa';
    pernas(T, [0, 2.5, 5], [1.8, 2.1, 1.9], L, r.perna, 1.1);
    // as asas de RENDA: grandes, maiores que o corpo, com as nervuras verdes
    for (const s of [-1, 1]) for (const k of [0, 1]) {
      const g = voa ? s * (0.8 + k * 0.5 + r.asa * 0.35) : s * (2.85 - k * 0.14);
      const cx = 1 + Math.cos(g) * 6.6, cy = Math.sin(g) * 6.6;
      T.forma(F.el(cx, cy, 8, 2.6, g), [cx - 11, cy - 11, cx + 11, cy + 11], P.asaCris, { R: 2.4, alfa: 0.6, id: 12 });
    }
    // o corpo fininho verde-claro, por cima das asas
    T.forma(F.une(1.5, F.el(-3.5, 0, 7.6, 1.9), F.el(4, 0, 2.6, 2.3)), [-12, -3, 7, 3], P.cris, { R: 2.4 });
    T.em(7.4, 0, 0, 1, 1, () => {
      T.el(0.6, 0, 4.2, 4.5, P.cris, { R: 4.2 });
      // os olhos DOURADOS da crisopa
      rosto(T, { sep: 3, rx: 1.4, ry: 1.8, amigo: true, linha: '#a8740c', palp: P.crisOlho[1], clara: ['#f0d890', '#fff8dc'] }, p);
      antenas(T, 2.2, 1, 5.5, 12, P.cris[0], r.onda * 1.2);
    });
  }

  const PINTA = {
    lagarta_soja: (T, p, r) => lagarta(T, p, r, false), lagarta_cartucho: (T, p, r) => lagarta(T, p, r, true),
    percevejo, mosca_branca: moscaBranca, cigarrinha, vaquinha, pulgao, joaninha, vespinha, abelha, crisopa,
  };

  /* ================================================================ o quadro pronto (guardado) */
  const GUARDA = new Map();
  function chave(tipo, p) { return tipo + '|' + (p.estado || 'parado') + '|' + (p.f || 0) + '|' + (p.nivel || 0) + '|' + ((p.dir || 0) & 15) + '|' + (p.olhar || 0); }
  function quadro(tipo, p) {
    p = Object.assign({ estado: 'parado', nivel: 0, dir: 0 }, p);
    p.f = Number.isFinite(p.f) ? Math.max(0, Math.floor(p.f)) % (FRAMES[p.estado] || 1) : 0;
    const k = chave(tipo, p);
    let c = GUARDA.get(k);
    if (c) return c;
    const T = new Tinta(QUADRO, QUADRO), r = ritmo(p), [sx, sy] = escala(p), ang = ((p.dir || 0) & 15) * (Math.PI / 8);
    const q = Object.assign({ estado: 'parado', f: 0, nivel: 0 }, p, { piscar: r.piscar });
    // quem pula (a cigarrinha) sobe um pouco no meio do pulo: aqui só o corpo, a sombra o jogo desenha no chão
    T._fios = [];
    T.em(MEIO, MEIO, ang, sx, sy, () => PINTA[tipo](T, q, r));
    T.contorno(INFO[tipo].linha);
    riscaFios(T);
    c = T.canvas();
    if (GUARDA.size > 2400) GUARDA.delete(GUARDA.keys().next().value);
    GUARDA.set(k, c);
    return c;
  }
  function desenha(g, tipo, p, x, y) { g.drawImage(quadro(tipo, p), Math.round(x) - MEIO, Math.round(y) - MEIO); }

  Agro.Insetos = { quadro, desenha, INFO, ORDEM, FRAMES, QUADRO, MEIO, PALETA: P, solta: () => GUARDA.clear() };
})();
