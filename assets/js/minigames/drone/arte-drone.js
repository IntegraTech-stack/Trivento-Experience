/* Trivento Experience — DRONE DE PRECISÃO · o DRONE TRIVENTO em pixel art (DL.Drone.Arte).

   Hexacóptero agrícola visto de cima, de frente para cima da tela, no mesmo pincel do cachorro e da agronomia (Vet.Tinta:
   volumes com 4 tons, luz de cima-esquerda, contorno colorido de 1 px). A pintura é a da Trivento que já existe no jogo:
   rosa #fe0178 / #b3004f e o logo (o círculo rosa com o triângulo branco, o mesmo de DL.logoTrivento em pequeno).

     Arte.drone(g, x, y, o)    desenha o drone inteiro com o centro em (x, y), em px da arte
        o = { cor: 'trivento'|'serra', alt: 0..3 (0 pousado · 1 BAIXA · 2 MÉDIA · 3 ALTA, pode ser fracionário),
              t (s), lx, ly (-1..1: inclinação para onde acelera), carga: null|'inseticida'|'herbicida'|'agua'|'fertilizante',
              nivel (0..1, o tanque), gira (0..1: hélices paradas → girando) }
     Arte.sombra(g, x, y, o)   a sombra no chão (borda dura, encolhe, se afasta e clareia com a altura): desenhe ANTES do drone
     Arte.corpo(cor, k, lx, ly, carga, nivel)   o corpo guardado (canvas 64 × 64, centro no meio), sem hélices
     Arte.escala(alt)          o tamanho do sprite em cada altura (troca de desenho, nunca escala fracionária)
     Arte.CORES, Arte.CARGAS, Arte.PALETA, Arte.solta()
   Tudo é guardado: cada combinação é pintada uma vez só. */
(function () {
  'use strict';
  const DL = window.DL, Dr = (DL.Drone = DL.Drone || {}), Tinta = DL.Vet.Tinta, F = Tinta.F;

  /* ================================================================ as paletas (moodboard, parte 2, D1) */
  const P = {
    rosa: ['#6e0032', '#b3004f', '#fe0178', '#ff6fb3'], rosaL: '#3e0820',
    casco: ['#8f8794', '#c9c2c9', '#eeeaee', '#ffffff'], cascoL: '#3a2440',
    vinho: ['#2b1429', '#4a2545', '#5d2e46', '#8a4a6a'], vinhoL: '#1a0b19',
    ouro: ['#a8641e', '#f4a261', '#ffd166', '#ffe8a3'],
    carbono: ['#1e2029', '#2f333f', '#4a5060', '#7a8396'], carbonoL: '#14151b',
    tanque: ['#9fb3b8', '#cfe0e3', '#eef7f8', '#ffffff'],
    pa: '#c9ccd3', paE: '#5d6573', paL: '#eef0f4', paV: '#a7aebb', cubo: '#2f333f',
    led: { frente: '#3dff8a', tras: '#ff3b4a', status: '#ffd166', pisca: '#ffffff' },
    sombra: '#1a1f16',
    // as cores da Faculdade Serra Dourada (verde e âmbar, as do escudo)
    verde: ['#063a26', '#0b5a3c', '#1f7a52', '#4fae7c'], verdeL: '#03241a',
    ambar: ['#8f440c', '#c96d1c', '#ec7a1c', '#ffb066'],
  };
  // as 2 pinturas da tela de início: o casco, as faixas, o contorno, os bicos, a marca em cima do tanque e a cor do tanque
  //   Trivento: o rosa da marca, com o triângulo ROXO grande e de contorno branco em cima (bem destacado)
  //   Serra Dourada: só as cores da faculdade (verde e âmbar), sem marca
  const CORES = {
    trivento: { nome: 'Trivento', casco: P.rosa, faixa: P.casco, cont: P.rosaL, bico: '#ffffff', marca: 'triangulo', listra: P.casco, tanque: ['#c2306e', '#f07aae', '#ffc2dc', '#ffffff'] },
    serra: { nome: 'Serra Dourada', casco: P.verde, faixa: P.ambar, cont: P.verdeL, bico: P.ambar[3], marca: null, listra: P.ambar, tanque: ['#2f6a44', '#5ea876', '#a8dcb4', '#e8fff0'] },
  };
  CORES.rosa = CORES.branco = CORES.noite = CORES.trivento;   // (os nomes antigos, de quem já tinha escolhido)
  // o que vai no tanque (produtos fictícios): a cor aparece pela tampa transparente
  const CARGAS = {
    inseticida: ['#4a2a7a', '#7a4ac0', '#a882e8', '#e0d0ff'],
    herbicida: ['#7a4a10', '#c0801c', '#eab04a', '#fff0b0'],
    agua: ['#1c4c88', '#3d84d0', '#7cc0f4', '#d8f0ff'],
    fertilizante: ['#14604a', '#22977a', '#56cca4', '#c0f4de'],
  };

  /* ================================================================ a geometria (em unidades; k = escala) */
  const Q = 64, M = 32;                       // o quadro e o meio
  const BRACO = 17, ROTOR = 7;                // braço do centro ao motor, raio da hélice (envergadura 48 em k = 1)
  // os 6 braços em X, com o nariz para cima: frente (−120°, −60°), lados (180°, 0°), trás (120°, 60°)
  const ANG = [-120, -60, 0, 60, 120, 180].map((d) => (d * Math.PI) / 180);
  const FRENTE = [0, 1], TRAS = [3, 4];
  // o tamanho do desenho em cada altura: o drone mais alto fica mais perto da câmera e um pouco maior
  const escala = (alt) => (alt < 1.5 ? 0.88 : alt < 2.5 ? 1 : 1.12);

  const GUARDA = new Map();
  function guarda(k, fazer) { let c = GUARDA.get(k); if (!c) { c = fazer(); if (GUARDA.size > 400) GUARDA.delete(GUARDA.keys().next().value); GUARDA.set(k, c); } return c; }

  /* ================================================================ o logo da Trivento (pequeno: o círculo e o triângulo) */
  // o mesmo desenho de DL.logoTrivento (maps/aeroporto.js) para r ≤ 6, pintado direto nos pixels da Tinta
  function logo(T, cx, cy, r) {
    cx = Math.round(cx); cy = Math.round(cy);
    for (let y = -r - 1; y <= r + 1; y++) for (let x = -r - 1; x <= r + 1; x++) {
      const d = Math.hypot(x, y);
      if (d <= r + 0.5) T.ponto(cx + x, cy + y, P.rosa[2]);
      else if (d <= r + 1.4) T.ponto(cx + x, cy + y, '#ffffff');
    }
    // 1 px de brilho rosa-claro em cima à esquerda (a luz do jogo)
    T.ponto(cx - r + 1, cy - r + 1, P.rosa[3]);
    const h = Math.max(2, r - 1);
    for (let j = 0; j <= h; j++) {
      const m = Math.round(h * (1 - j / h)), y = cy - Math.ceil(h / 2) + j;
      if (j === 0) for (let x = cx - m; x <= cx + m; x++) T.ponto(x, y, '#ffffff');
      else { T.ponto(cx - m, y, '#ffffff'); T.ponto(cx + m, y, '#ffffff'); }
    }
  }

  // o triângulo da Trivento, grande e roxo (de ponta para baixo, como no logo), com contorno branco e sombra escura
  const ROXO = ['#3a0f6e', '#5a1fa8', '#7c3aed', '#a78bfa'];
  function triangulo(T, cx, cy) {
    cx = Math.round(cx); cy = Math.round(cy);
    const h = 8, w = 6;                                   // 13 px de largura, 9 de altura
    for (let j = -1; j <= h + 1; j++) for (let x = -w - 2; x <= w + 2; x++) {
      const m = w * (1 - j / h);                          // a meia-largura nessa linha
      const dentro = j >= 0 && j <= h && Math.abs(x) <= m + 0.3;
      const borda = !dentro && j >= -1 && j <= h + 1 && Math.abs(x) <= w * (1 - (j - 1) / h) + 1.3 && Math.abs(x) <= w + 1;
      const y = cy - 5 + j;
      if (dentro) T.ponto(cx + x, y, j <= 1 && x < 0 ? ROXO[3] : j >= h - 2 || x > m - 1.5 ? ROXO[1] : ROXO[2]);
      else if (borda) T.ponto(cx + x, y, '#ffffff');
    }
    // a sombra embaixo da ponta (o triângulo "salta" do tanque)
    T.ponto(cx, cy - 5 + h + 2, ROXO[0]); T.ponto(cx + 1, cy - 5 + h + 1, ROXO[0]);
  }

  /* ================================================================ o CORPO (sem as hélices) */
  function corpo(cor, k, lx, ly, carga, nivel) {
    const C = CORES[cor] || CORES.trivento, nv = carga ? Math.max(0, Math.min(3, Math.round((nivel == null ? 1 : nivel) * 3))) : 0;
    return guarda('c|' + cor + k + '|' + lx + ly + '|' + (carga || '') + nv, () => {
      const T = new Tinta(Q, Q), ox = M + lx, oy = M + ly;
      const fios = [];
      T.em(ox, oy, 0, k, k, () => {
        // o trem de pouso: só os pés dos 2 esquis aparecem, na frente e atrás do casco
        for (const s of [-1, 1]) for (const y of [-5.5, 6.5]) T.forma(F.tubo(s * 6.2, y, s * 8.6, y, 0.8, 0.8), [s * 7.4 - 3, y - 2, s * 7.4 + 3, y + 2], P.carbono, { R: 1 });
        // a barra de bicos atrás, entre os braços de trás
        T.forma(F.tubo(-8.5, 10.5, 8.5, 10.5, 0.8, 0.8), [-11, 8, 11, 13], P.carbono, { R: 1 });
        for (let i = -3; i <= 3; i += 2) fios.push([i * 2.6, 11.5]);
        // os 6 braços (carbono, finos) com a faixa da pintura perto do corpo, e os motores
        ANG.forEach((a) => {
          const c = Math.cos(a), s = Math.sin(a);
          T.forma(F.tubo(c * 5, s * 5, c * (BRACO - 1.5), s * (BRACO - 1.5), 1.15, 1), [-BRACO - 3, -BRACO - 3, BRACO + 3, BRACO + 3], P.carbono, { R: 1.2 });
          T.forma(F.tubo(c * 7, s * 7, c * 9.6, s * 9.6, 1.35, 1.3), [-12, -12, 12, 12], C.faixa, { R: 1.3 });
          T.el(c * BRACO, s * BRACO, 2.5, 2.5, P.carbono, { R: 2.5 });
        });
        // o casco: compacto, quadrado de cantos redondos, com o nariz (a câmera) na frente
        T.forma(F.une(1.6, F.el(0, 1, 7, 7.6), F.el(0, -6.2, 3.8, 3)), [-9, -10.5, 9, 10], C.casco, { R: 6 });
        T.forma(F.el(0, -7.4, 2.6, 1.4), [-4, -10, 4, -5], C.faixa, { R: 1.4 });
        // as listras da pintura nos dois lados do casco (a marca aparece mesmo de longe)
        for (const s of [-1, 1]) T.forma(F.tubo(s * 5.6, -3, s * 5.6, 5.5, 0.9, 0.9), [s * 5.6 - 2, -5, s * 5.6 + 2, 8], C.listra, { R: 1 });
        // o tanque redondo no meio (tampa transparente: a carga aparece em volta do logo)
        T.el(0, 1.4, 5.4, 5.4, C.tanque, { R: 5 });
        // o nível: a carga enche o tanque de baixo para cima (o logo fica por cima)
        if (nv) { const topo = 1.4 + 4.6 - nv * 3.1; T.forma(F.cruza(F.el(0, 1.4, 4.6, 4.6), (x, y) => topo - y), [-5, -4, 5, 7], CARGAS[carga], { R: 3 }); }
      });
      T.contorno(C.cont);
      // o logo em cima do tanque, os bicos (1 px rosa)
      if (C.marca === 'triangulo') triangulo(T, ox, oy + 1.4 * k);
      fios.forEach(([x, y]) => T.ponto(ox + x * k, oy + y * k, C.bico));
      return T.canvas();
    });
  }

  /* ================================================================ as HÉLICES */
  // um rotor: 3 quadros de pá (60° um do outro) e o disco pontilhado do giro por baixo; r em px de tela
  function rotor(r, quadro, rapido) {
    return guarda('r|' + r + '|' + quadro + (rapido ? 'd' : ''), () => {
      const n = r * 2 + 3, c = document.createElement('canvas'); c.width = c.height = n;
      const g = c.getContext('2d'), m = r + 1;
      const p = (x, y, cor) => { g.fillStyle = cor; g.fillRect(m + x, m + y, 1, 1); };
      // o disco do giro: um véu claro de bordas duras e 2 arcos de rastro que andam com o quadro
      g.globalAlpha = rapido ? 0.24 : 0.12;
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.hypot(x, y) <= r + 0.3) p(x, y, P.paV);
      g.globalAlpha = 1;
      const a0 = 0.35 + quadro * (Math.PI / 3);
      for (let s = 0; s < 2; s++) for (let i = 0; i < 7; i++) {
        const a = a0 + s * Math.PI + i * 0.13, x = Math.round(Math.cos(a) * (r - 0.4)), y = Math.round(Math.sin(a) * (r - 0.4));
        p(x, y, i < 4 ? P.pa : P.paE);
      }
      if (!rapido) {
        // a pá (2 lâminas), clara com a ponta escura
        const ca = Math.cos(a0 + 0.9), sa = Math.sin(a0 + 0.9);
        for (let i = -r + 1; i <= r - 1; i++) {
          const x = Math.round(ca * i), y = Math.round(sa * i);
          p(x, y, Math.abs(i) >= r - 2 ? P.paE : P.pa);
        }
      }
      p(0, 0, P.cubo);
      return c;
    });
  }

  /* ================================================================ a SOMBRA */
  // a silhueta do drone em dither: perto do chão é escura e grande, no alto é rala, menor e afastada (luz de cima-esquerda)
  function sombraQuadro(k, passo) {
    return guarda('s|' + k + '|' + passo, () => {
      const T = new Tinta(Q, Q), enc = 1 - passo * 0.035;
      T.em(M, M, 0, k * enc, k * enc, () => {
        ANG.forEach((a) => { const c = Math.cos(a), s = Math.sin(a); T.forma(F.tubo(0, 0, c * BRACO, s * BRACO, 1.3, 1.3), [-20, -20, 20, 20], P.sombra); T.el(c * BRACO, s * BRACO, ROTOR - 0.5, ROTOR - 0.5, P.sombra); });
        T.forma(F.une(1.6, F.el(0, 1, 7.4, 8), F.el(0, -6.2, 3.8, 3)), [-9, -11, 9, 10], P.sombra);
      });
      return T.canvas();
    });
  }
  // a força da sombra: borda dura, e mais fraca quanto mais alto (no chão 0,42, no alto 0,16)
  const forcaSombra = (ps) => 0.42 - ps * 0.022;
  // o passo da altura (0..12) e o deslocamento da sombra
  const passoAlt = (alt) => Math.max(0, Math.min(12, Math.round(alt * 4)));
  function sombra(g, x, y, o) {
    o = o || {};
    const alt = o.alt || 0, k = escala(alt), ps = passoAlt(alt), d = Math.round(1 + ps * 1.1);
    const a = g.globalAlpha; g.globalAlpha = a * forcaSombra(ps);
    g.drawImage(sombraQuadro(k, ps), Math.round(x - M + d * 0.7), Math.round(y - M + d));
    g.globalAlpha = a;
  }

  /* ================================================================ o DRONE inteiro */
  function drone(g, x, y, o) {
    o = o || {};
    const alt = o.alt == null ? 2 : o.alt, k = escala(alt), t = o.t || 0;
    const lx = Math.max(-1, Math.min(1, Math.round(o.lx || 0))), ly = Math.max(-1, Math.min(1, Math.round(o.ly || 0)));
    const X = Math.round(x), Y = Math.round(y);
    g.drawImage(corpo(o.cor || 'trivento', k, lx, ly, o.carga || null, o.nivel), X - M, Y - M);
    // as hélices: cada uma num quadro diferente; girando rápido viram o disco. Do lado para onde ele inclina, ficam 1 px menores
    const gira = o.gira == null ? 1 : o.gira, r0 = Math.round(ROTOR * k);
    ANG.forEach((a, i) => {
      const c = Math.cos(a), s = Math.sin(a), frente = c * lx + s * ly > 0.4;
      const r = frente ? r0 - 1 : r0;
      const qd = gira <= 0 ? 0 : Math.floor(t * (8 + gira * 22) + i * 1.7) % 3;
      const cnv = rotor(r, gira <= 0 ? i % 3 : qd, gira > 0.6);
      g.drawImage(cnv, Math.round(X + lx + c * BRACO * k) - r - 1, Math.round(Y + ly + s * BRACO * k) - r - 1);
    });
    // os LEDs de navegação na ponta dos braços (verde na frente, vermelho atrás) e o pisca branco atrás
    const pisca = gira > 0 && (t % 1.2) < 0.08;
    const ponta = (i, cor) => { const a = ANG[i], px = Math.round(X + lx + Math.cos(a) * (BRACO + 3.4) * k), py = Math.round(Y + ly + Math.sin(a) * (BRACO + 3.4) * k); g.fillStyle = cor; g.fillRect(px, py, 1, 1); };
    FRENTE.forEach((i) => ponta(i, P.led.frente));
    TRAS.forEach((i) => ponta(i, pisca ? P.led.pisca : P.led.tras));
    // o LED de status no nariz: amarelo piscando devagar quando está ligado
    if (gira > 0 && (t % 0.9) < 0.45) { g.fillStyle = P.led.status; g.fillRect(X + lx, Math.round(Y + ly - 9 * k), 1, 1); }
  }

  Dr.Arte = { drone, sombra, corpo, rotor, escala, logo, CORES, CARGAS, PALETA: P, ANG, BRACO, ROTOR, QUADRO: Q, solta: () => GUARDA.clear() };
})();
