/* Trivento Experience — os PORTÕES das próximas unidades no saguão do aeroporto (aeroporto.js).

   A lista de portões fica no topo de aeroporto.js (PORTOES). O Portão 1 (Canaã dos Carajás) continua lá,
   como sempre foi. Cada portão "em breve" da lista ganha, sozinho, tudo o que está aqui:
     · o balcão com a placa suspensa "PORTÃO n" + cidade e o logo, e o painel EM BREVE piscando em âmbar;
     · a porta de vidro fechada, com a fita retrátil entre dois pedestais, o cone e a plaquinha;
     · a vitrine iluminada com a fachada da faculdade em pixel art;
     · o cartão-postal (painel) que abre no E: a fachada animada, o carimbo EM BREVE e o "Me avise".
   Tudo é pintado UMA vez em sprite (DL.AeroPortoes.sprites); cada quadro só copia. A fachada do cartão
   anda (nuvens e palmeiras) só enquanto o cartão está aberto, num canvas de 160 × 100.

     DL.AeroPortoes.sprites(p, geo)        → { placa, emBreve: [apagado, aceso], porta, fita, vitrine }
     DL.AeroPortoes.desenhaFachada(g, t)   a fachada (160 × 100) no instante t (segundos)
     DL.AeroPortoes.abreCartao(game, p)    o cartão-postal; DL.AeroPortoes.cartaoAberto() / fechaCartao()
     DL.AeroPortoes.logo(g, x, y, k)       o triangulinho do logo (10 × 9 pixels de k px)

   Hoje só existe a fachada da Serra Dourada de Lorena (p.fachada = 'lorena'); outra unidade sem fachada
   própria usa a mesma moldura com um céu e o logo (veja FACHADAS). */
(function () {
  'use strict';
  const DL = window.DL, T = DL.T, R = DL.R, K = DL.isoKit, A = DL.Arte;
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const IX = (x, y) => x - y, IY = (x, y, z) => (x + y) / 2 - (z || 0);
  const txt = (g, s, x, y, k, cor) => A.text(g, s, x, y, k, cor);
  const txtW = (s, k) => A.textW(s, k);
  const calmo = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const AP = () => DL.Aeroporto;
  const plana = (w, h, fn) => { const c = DL.mk(w, h), g = c.getContext('2d'); g.imageSmoothingEnabled = false; fn(g); return c; };

  /* ------------------------------------------------------------------ */
  /* A FONTE BITMAP (5 × 7, em negrito, feita à mão) para os letreiros   */
  /* da Serra Dourada: o da fachada, a placa do portão, o totem e o carimbo */
  /* ------------------------------------------------------------------ */
  const F57 = {
    A: ['.###.', '##.##', '##.##', '#####', '##.##', '##.##', '##.##'],
    B: ['####.', '##.##', '##.##', '####.', '##.##', '##.##', '####.'],
    C: ['.####', '##...', '##...', '##...', '##...', '##...', '.####'],
    D: ['####.', '##.##', '##.##', '##.##', '##.##', '##.##', '####.'],
    E: ['#####', '##...', '##...', '####.', '##...', '##...', '#####'],
    G: ['.####', '##...', '##...', '##.##', '##.##', '##.##', '.####'],
    H: ['##.##', '##.##', '##.##', '#####', '##.##', '##.##', '##.##'],
    I: ['####.', '.##..', '.##..', '.##..', '.##..', '.##..', '####.'],
    L: ['##...', '##...', '##...', '##...', '##...', '##...', '#####'],
    M: ['##.##', '#####', '#####', '#.#.#', '##.##', '##.##', '##.##'],
    N: ['##..#', '###.#', '#####', '##.##', '##.##', '##.##', '##.##'],
    O: ['.###.', '##.##', '##.##', '##.##', '##.##', '##.##', '.###.'],
    P: ['####.', '##.##', '##.##', '####.', '##...', '##...', '##...'],
    Q: ['.###.', '##.##', '##.##', '##.##', '##.##', '##.#.', '.##.#'],
    R: ['####.', '##.##', '##.##', '####.', '##.#.', '##.##', '##.##'],
    S: ['.####', '##...', '##...', '.###.', '...##', '...##', '####.'],
    T: ['#####', '.##..', '.##..', '.##..', '.##..', '.##..', '.##..'],
    U: ['##.##', '##.##', '##.##', '##.##', '##.##', '##.##', '.###.'],
    V: ['##.##', '##.##', '##.##', '##.##', '##.##', '.###.', '..#..'],
    1: ['.##..', '###..', '.##..', '.##..', '.##..', '.##..', '####.'],
    2: ['.###.', '##.##', '...##', '..##.', '.##..', '##...', '#####'],
    3: ['####.', '...##', '...##', '.###.', '...##', '...##', '####.'],
    4: ['##.##', '##.##', '##.##', '#####', '...##', '...##', '...##'],
    '-': ['.....', '.....', '.....', '####.', '.....', '.....', '.....'],
  };
  const TIL = ['.##.#', '#.##.']; // o til do Ã, nas 2 linhas de cima (fica fora da célula de 7)
  const ACENTO = { 'Ã': 'A' };
  const letraW = (ch) => (ch === ' ' ? 3 : 5);
  // a largura de um texto em pixels (1 de espaço entre as letras)
  const bitW = (s) => { let w = 0; for (const ch of s) w += letraW(ch) + 1; return Math.max(0, w - 1); };
  // escreve com a fonte bitmap; sombra: 1 pixel mais escuro embaixo e à direita (desenhada antes)
  function bitmap(g, s, x, y, cor, sombra) {
    const passa = (dx, dy, c) => {
      let cx = x + dx;
      for (const ch of s.toUpperCase()) {
        const base = ACENTO[ch] || ch, gl = F57[base];
        if (gl) {
          for (let r = 0; r < 7; r++) for (let i = 0; i < 5; i++) if (gl[r][i] === '#') R(g, cx + i, y + dy + r, 1, 1, c);
          if (ch === 'Ã') for (let r = 0; r < 2; r++) for (let i = 0; i < 5; i++) if (TIL[r][i] === '#') R(g, cx + i, y + dy + r - 3, 1, 1, c);
        }
        cx += letraW(ch) + 1;
      }
    };
    if (sombra) passa(1, 1, sombra);
    passa(0, 0, cor);
  }

  /* ------------------------------------------------------------------ */
  /* O LOGO da Serra Dourada, pixel por pixel                            */
  /* Desenhado à mão em grade: T = azul-petróleo, G = dourado, o = bolinha. */
  /* O triângulo azul aberto em cima; o dourado é um triângulo menor feito */
  /* por dois traços que se cruzam e continuam para cima (a pessoa de braços */
  /* abertos), e a bolinha azul entre eles.                               */
  /* ------------------------------------------------------------------ */
  const LOGO_G = [ // 22 × 16
    '........G.............',
    '........GG............',
    '.........G..oo..G.....',
    '.......T.GG.oo.GG.....',
    '......TT..G...GG......',
    '......T...GG.GG.......',
    '.....TT....GGG........',
    '.....T.....GGG...T....',
    '....TT....GG.GG..TT...',
    '....T....GG...GG..T...',
    '...TT...GG.....GG.TT..',
    '...T....GGGGGGGGGG.T..',
    '..TT................T.',
    '..T.................TT',
    '.TTTTTTTTTTTTTTTTTTTTT',
    'TTTTTTTTTTTTTTTTTTTTTT',
  ];
  const LOGO_P = [ // 13 × 9 (placas, totem e o cabeçalho do cartão), a mesma figura do grande, reduzida
    '.....G.......',
    '.....G.o..G..',
    '....T.G..G...',
    '...T...G.....',
    '...T..G.G....',
    '..T..G...G.T.',
    '..T..GGGGG.T.',
    '.T..........T',
    'TTTTTTTTTTTTT',
  ];
  function logoGrade(g, grade, x, y, cores, k) {
    const c = cores || {}, AZ = c.principal || '#4a9a9f', OU = c.destaque || '#d9a82b', Kp = k || 1;
    grade.forEach((linha, j) => { for (let i = 0; i < linha.length; i++) { const ch = linha[i]; if (ch !== '.') R(g, x + i * Kp, y + j * Kp, Kp, Kp, ch === 'G' ? OU : AZ); } });
  }
  // logo(g, x, y, k, cores): o pequeno (13 × 9 pixels de k px); logoGrande: 22 × 16
  const logo = (g, x, y, k, cores) => logoGrade(g, LOGO_P, x, y, cores, k);
  const logoGrande = (g, x, y, cores) => logoGrade(g, LOGO_G, x, y, cores, 1);

  /* ------------------------------------------------------------------ */
  /* A FACHADA (320 × 180), fiel à foto da Serra Dourada de Lorena       */
  /* Pintada uma vez em camadas: céu, morros, prédio + chão, a frente     */
  /* (carros e postes). Por quadro: nuvens andando e as folhas das palmeiras. */
  /* Luz da esquerda: faces da direita mais escuras; sombra no chão à direita. */
  /* ------------------------------------------------------------------ */
  const FW = 320, FH = 180, CHAO = 132;
  // no máximo 3 ou 4 tons por material (claro, base, sombra, junta)
  const COR = {
    ceu: ['#5c9fd8', '#78b3e3', '#97c6ec', '#b8daf3'],
    nuvem: ['#ffffff', '#eef4fa', '#cddcea', '#9fb7cf'],
    morroL: ['#a9cb95', '#8fb87c', '#78a568'],
    morroP: ['#79a865', '#5f9150', '#4a7a40'],
    cinza: ['#9da2a6', '#8f9498', '#868b8f', '#74797d'],
    claro: ['#eef0f2', '#dfe2e5', '#c9cdd1', '#aeb3b8'],
    azul: ['#6cbcc1', '#4a9a9f', '#3a8085', '#2b6266'],
    branco: ['#fafbfc', '#e7eaed', '#cdd2d6'],
    vidro: ['#d6eef8', '#9fcde3', '#6aa3bd', '#3e6b80'],
    escuro: ['#5a7f8e', '#35525e', '#22363f'],
    ouro: ['#f6cd55', '#d9a82b', '#9c7414'],
    asfalto: ['#9a9ea2', '#8a8e92', '#7c8084', '#6c7074'],
    folha: ['#7cc062', '#4f9a44', '#2f6b2b'],
    tronco: ['#a8946c', '#7f6e4f'],
    calcada: ['#c9ccce', '#b3b7ba', '#9a9ea2'],
  };
  const H = (x, y) => { const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return n - Math.floor(n); };
  // uma linha limpa (Bresenham), de 1 pixel
  function linha(g, x0, y0, x1, y1, cor) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) { R(g, x0, y0, 1, 1, cor); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  }

  // uma nuvem fofa no estilo do menu: bolas apoiadas numa base reta, topo claro, barriga sombreada, contorno
  function fazNuvem(seed, w) {
    const h = Math.round(w * 0.46), cw = w + 4, ch = h + 4, m = new Uint8Array(cw * ch), base = h + 1;
    for (let x = 4, i = 0; x < w - 2; i++) {
      const meio = 1 - Math.abs(x / w - 0.5) * 1.3, r = Math.max(4, Math.round((4 + H(seed, i) * h * 0.6) * meio + 3));
      for (let yy = -r; yy <= r; yy++) { const half = Math.floor(Math.sqrt(r * r - yy * yy)), py = base - r + yy; if (py > base || py < 1) continue; for (let xx = x - half; xx <= x + half; xx++) if (xx >= 1 && xx < cw - 1) m[py * cw + xx] = 1; }
      x += Math.max(3, Math.round(r * 0.85));
    }
    return plana(cw, ch, (g) => {
      const tem = (x, y) => x >= 0 && y >= 0 && x < cw && y < ch && m[y * cw + x];
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
        if (!tem(x, y)) continue;
        let cor = COR.nuvem[1];
        if (!tem(x, y + 1) || !tem(x + 1, y)) cor = COR.nuvem[3];                     // o contorno de baixo e da direita
        else if (!tem(x, y - 1) || !tem(x - 1, y)) cor = COR.nuvem[0];                // a borda iluminada (em cima e à esquerda)
        else if (y >= base - 2) cor = COR.nuvem[2];                                     // a barriga
        else if (y === base - 3 && (x & 1)) cor = COR.nuvem[2];                          // a transição da barriga (1 linha pontilhada)
        R(g, x, y, 1, 1, cor);
      }
    });
  }

  let CAMADAS = null;
  function camadas() {
    if (CAMADAS) return CAMADAS;
    const C = COR;
    /* o céu: 4 faixas de cor sólida, com 1 linha de pontilhado entre elas */
    const ceu = plana(FW, FH, (g) => {
      const faixas = [0, 34, 64, 90, 140];
      for (let i = 0; i < 4; i++) R(g, 0, faixas[i], FW, faixas[i + 1] - faixas[i], C.ceu[i]);
      for (let i = 1; i < 4; i++) for (let x = 0; x < FW; x += 2) R(g, x + ((faixas[i]) & 1), faixas[i], 1, 1, C.ceu[i - 1]);
    });
    /* os morros verdes ao fundo, em 2 camadas, com árvores na linha de cima */
    const morros = plana(FW, FH, (g) => {
      for (let x = 0; x < FW; x++) {
        const a = Math.round(104 + 4 * Math.sin(x / 23) + 2 * Math.sin(x / 9 + 1));
        R(g, x, a, 1, CHAO - a, C.morroL[1]); R(g, x, a, 1, 1, C.morroL[0]);
        if (H(x, 3) > 0.8) R(g, x, a + 1 + Math.floor(H(x, 5) * 3), 1, 1, C.morroL[2]);
      }
      for (let x = 0; x < FW; x++) {
        const b = Math.round(114 + 2 * Math.sin(x / 15 + 2) + (x > 250 ? 1 : 0));
        R(g, x, b, 1, CHAO - b, C.morroP[1]); R(g, x, b, 1, 1, C.morroP[0]);
      }
      // as árvores de copa redonda à esquerda e à direita (atrás do prédio)
      const arvore = (x, y, r) => {
        for (let j = -r; j <= r; j++) { const w = Math.floor(Math.sqrt(r * r - j * j)); R(g, x - w, y + j, 2 * w + 1, 1, j < -r / 3 ? C.morroP[0] : j > r / 3 ? C.morroP[2] : C.morroP[1]); }
        R(g, x, y + r, 1, 4, C.tronco[1]);
      };
      [[14, 116, 4], [24, 113, 5], [66, 108, 6], [78, 114, 4], [306, 116, 4], [316, 114, 3]].forEach(([x, y, r]) => arvore(x, y, r));
      // a cerca branca baixa
      for (const [x0, x1] of [[0, 74], [300, 320]]) { R(g, x0, 124, x1 - x0, 1, '#f2f4f6'); for (let x = x0; x < x1; x += 4) R(g, x, 124, 1, 5, '#e3e6e9'); }
    });

    /* o prédio e o estacionamento */
    const predio = plana(FW, FH, (g) => {
      /* o chão: asfalto liso com pontinhos espaçados (textura sutil), as juntas escuras e a calçada */
      R(g, 0, CHAO, FW, FH - CHAO, C.asfalto[1]);
      for (let y = CHAO + 4; y < FH; y += 3) for (let x = (y * 7) % 5; x < FW; x += 5 + Math.floor(H(x, y) * 4)) R(g, x, y, 1, 1, H(y, x) > 0.5 ? C.asfalto[2] : C.asfalto[0]);
      // as juntas do concreto (linhas escuras em diagonal, como na foto)
      linha(g, 0, 168, 120, 152, C.asfalto[3]); linha(g, 40, 180, 110, 140, C.asfalto[3]); linha(g, 150, 180, 196, 150, C.asfalto[3]);
      linha(g, 0, 150, 60, 140, C.asfalto[3]);
      // a calçada e o meio-fio na frente do prédio
      R(g, 40, CHAO, 270, 2, C.calcada[0]); R(g, 40, CHAO + 2, 270, 1, C.calcada[1]); R(g, 40, CHAO + 3, 270, 1, C.calcada[2]);
      // as faixas amarelas (nítidas, 1 px) e as setas brancas pintadas no chão
      const AM = '#e9bb32';
      linha(g, 168, 146, 250, 152, AM); linha(g, 196, 158, 250, 162, AM);
      linha(g, 210, 147, 206, 160, AM); linha(g, 238, 149, 234, 162, AM);
      const seta = (x, y, dir) => { R(g, x, y, 14, 2, '#eef0f2'); for (let i = 0; i < 4; i++) R(g, dir > 0 ? x + 14 + i : x - 1 - i, y - 3 + i, 1, 8 - 2 * i, '#eef0f2'); };
      seta(96, 164, 1); seta(128, 164, 1);

      /* a sombra do prédio no chão (a luz vem da esquerda: a sombra cai para a direita) */
      for (let y = CHAO; y < CHAO + 5; y++) R(g, 300, y, 14 - (y - CHAO) * 2, 1, C.asfalto[3]);

      /* atrás, à esquerda: a lateral branca com frisos verticais (vista de lado, fugindo para a esquerda) */
      const lx0 = 74, lx1 = 94;
      for (let x = lx0; x < lx1; x++) {
        const topo = Math.round(62 - (x - lx0) * 0.3); // o topo desce um pouco para o fundo
        const k = (x - lx0) % 4, cor = k === 0 ? C.branco[0] : k === 3 ? C.branco[2] : C.branco[1];
        R(g, x, topo, 1, CHAO - topo, cor);
        R(g, x, topo, 1, 1, C.branco[0]);
      }
      R(g, lx0 - 2, 60, 2, CHAO - 60, C.branco[2]);

      /* o bloco principal cinza (3 andares), com as placas de revestimento */
      const mx0 = 150, mx1 = 246, my0 = 16;
      for (let y = my0; y < CHAO; y++) for (let x = mx0; x < mx1; x++) {
        const px = Math.floor((x - mx0) / 24), py = Math.floor((y - my0) / 17), v = H(px + 3, py + 7);
        R(g, x, y, 1, 1, v > 0.72 ? C.cinza[0] : v < 0.22 ? C.cinza[2] : C.cinza[1]);
      }
      for (let y = my0 + 17; y < CHAO; y += 17) R(g, mx0, y, mx1 - mx0, 1, C.cinza[3]);       // as juntas finas
      for (let x = mx0 + 24; x < mx1; x += 24) R(g, x, my0 + 1, 1, CHAO - my0 - 1, C.cinza[3]);
      R(g, mx0, my0, mx1 - mx0, 2, C.cinza[0]); R(g, mx0, my0 + 2, mx1 - mx0, 1, C.cinza[3]);  // a borda de cima
      R(g, 210, 8, 1, 8, C.cinza[3]); R(g, 209, 8, 3, 1, C.cinza[3]);                           // a antena
      // os arbustos na base
      for (let x = 152; x < 244; x += 7) { const r = 3 + Math.floor(H(x, 9) * 2); for (let j = -r; j <= 0; j++) { const w = Math.floor(Math.sqrt(r * r - j * j)); R(g, x - w, CHAO + j - 1, 2 * w + 1, 1, j < -r + 2 ? C.folha[0] : j > -2 ? C.folha[2] : C.folha[1]); } }
      // o logo dourado e SERRA DOURADA (fonte bitmap com sombra), e "Unidade de Ensino" em traço
      logoGrande(g, 165, 35, { principal: C.ouro[2], destaque: C.ouro[2] }); // (a sombra de 1 pixel)
      logoGrande(g, 164, 34, { principal: C.ouro[1], destaque: C.ouro[0] });
      bitmap(g, 'SERRA', 190, 34, C.ouro[1], C.ouro[2]);
      bitmap(g, 'DOURADA', 190, 43, C.ouro[1], C.ouro[2]);
      for (let x = 190; x < 228; x += 3) R(g, x, 53, 2, 1, C.ouro[2]);

      /* à direita: o bloco claro, com a grande diagonal azul-petróleo subindo da esquerda para a direita */
      const cx0 = 246, cx1 = 294, cy0 = 23;
      for (let y = cy0; y < CHAO; y++) for (let x = cx0; x < cx1; x++) {
        // a faixa: entre duas retas paralelas que sobem para a direita
        const a = (x - cx0) * 2.15, faixa = y > 118 - a && y < 158 - a;
        let cor = faixa ? C.azul[1] : C.claro[1];
        if (faixa && y < 120 - a) cor = C.azul[0];          // a borda de cima da faixa, iluminada
        if (!faixa && x < cx0 + 2) cor = C.claro[0];         // a quina da esquerda, na luz
        R(g, x, y, 1, 1, cor);
      }
      for (let y = cy0 + 17; y < CHAO; y += 17) for (let x = cx0; x < cx1; x++) { const a = (x - cx0) * 2.15, faixa = y > 118 - a && y < 158 - a; R(g, x, y, 1, 1, faixa ? C.azul[2] : C.claro[2]); }
      R(g, cx0, cy0, cx1 - cx0, 2, C.claro[0]); R(g, cx0, cy0 + 2, cx1 - cx0, 1, C.claro[3]);
      R(g, 262, 31, 4, 1, C.claro[3]); R(g, 274, 31, 4, 1, C.claro[3]);
      // a lateral direita (em 3/4), mais escura: fugindo um pouco para cima
      for (let x = cx1; x < cx1 + 6; x++) {
        const topo = cy0 + 1 + Math.round((x - cx1) * 0.4), a = (x - cx0) * 2.15;
        for (let y = topo; y < CHAO; y++) { const faixa = y > 118 - a && y < 158 - a; R(g, x, y, 1, 1, faixa ? C.azul[3] : C.claro[3]); }
        R(g, x, topo, 1, 1, C.claro[2]);
      }
      // a quina entre o bloco principal e o bloco claro (sombra fina)
      R(g, cx0 - 1, cy0, 1, CHAO - cy0, C.cinza[3]);

      /* à esquerda: a torre azul-petróleo, com as sacadas ABERTAS nos 3 andares */
      const tx0 = 94, tx1 = 150, ty0 = 9;
      // o fundo das sacadas (dentro, na sombra) e as janelas do fundo
      R(g, tx0 + 2, ty0 + 30, tx1 - tx0 - 4, CHAO - ty0 - 30, C.escuro[1]);
      for (let x = tx0 + 6; x < tx1 - 4; x += 7) for (const y of [44, 72]) { R(g, x, y, 5, 12, C.escuro[0]); R(g, x, y, 5, 1, C.vidro[2]); }
      // a estrutura do telhado aparecendo no topo (treliça) embaixo da marquise
      R(g, tx0 + 2, ty0 + 15, tx1 - tx0 - 4, 2, C.escuro[2]);
      for (let x = tx0 + 3; x < tx1 - 3; x += 6) { linha(g, x, ty0 + 17, x + 3, ty0 + 27, C.vidro[2]); linha(g, x + 6, ty0 + 17, x + 3, ty0 + 27, C.vidro[2]); }
      R(g, tx0 + 2, ty0 + 27, tx1 - tx0 - 4, 1, C.vidro[2]);
      R(g, tx0 + 2, ty0 + 17, tx1 - tx0 - 4, 1, C.vidro[3]);
      // as 3 lajes com o guarda-corpo de vidro (linha clara fina em cima, vidro refletindo o céu)
      for (const y of [56, 84, 110]) {
        R(g, tx0, y, tx1 - tx0, 3, C.azul[1]); R(g, tx0, y, tx1 - tx0, 1, C.azul[0]); R(g, tx0, y + 3, tx1 - tx0, 1, C.azul[3]);
        if (y < 110) {
          R(g, tx0 + 3, y - 9, tx1 - tx0 - 6, 9, C.vidro[1]);
          R(g, tx0 + 3, y - 9, tx1 - tx0 - 6, 1, '#f4fbff');
          for (let i = 0; i < 5; i++) R(g, tx0 + 10 + i, y - 2 - i, 1, 1, C.vidro[0]); // o brilho diagonal
          for (let i = 0; i < 5; i++) R(g, tx0 + 36 + i, y - 2 - i, 1, 1, C.vidro[0]);
          for (let x = tx0 + 3; x < tx1 - 3; x += 9) R(g, x, y - 8, 1, 8, C.vidro[2]);
        }
      }
      // o térreo: portas de vidro escuras, com o céu refletido em diagonal
      R(g, tx0 + 3, 114, tx1 - tx0 - 6, CHAO - 114, C.escuro[2]);
      for (let x = tx0 + 3; x < tx1 - 3; x += 8) { R(g, x, 114, 1, CHAO - 114, C.vidro[3]); for (let i = 0; i < 6; i++) R(g, x + 2 + (i >> 1), 128 - i * 2, 1, 2, C.escuro[0]); }
      R(g, tx0 + 3, 114, tx1 - tx0 - 6, 1, C.vidro[2]);
      // os pilares (claro à esquerda, sombra à direita) e a marquise com o logo pequeno
      for (const [x, w] of [[tx0, 4], [tx0 + 26, 5], [tx1 - 4, 4]]) { R(g, x, ty0, w, CHAO - ty0, C.azul[1]); R(g, x, ty0, 1, CHAO - ty0, C.azul[0]); R(g, x + w - 1, ty0, 1, CHAO - ty0, C.azul[2]); }
      R(g, tx0 - 1, ty0, tx1 - tx0 + 2, 15, C.azul[1]); R(g, tx0 - 1, ty0, tx1 - tx0 + 2, 1, C.azul[0]);
      R(g, tx0 - 1, ty0 + 13, tx1 - tx0 + 2, 1, C.azul[2]); R(g, tx0 - 1, ty0 + 14, tx1 - tx0 + 2, 1, C.azul[3]);
      logo(g, tx0 + 4, ty0 + 3, 1, { principal: C.ouro[0], destaque: C.ouro[1] });
      // a lateral direita da torre (3/4), mais escura, encostando no bloco cinza
      for (let x = tx1; x < tx1 + 3; x++) R(g, x, ty0 + 1 + (x - tx1), 1, CHAO - ty0 - 1 - (x - tx1), C.azul[3]);
    });

    /* a frente: os postes de luz altos e os carros (com sombra no chão para não flutuarem) */
    const frente = plana(FW, FH, (g) => {
      const poste = (x, y0, y1) => {
        R(g, x, y0, 1, y1 - y0, '#b4bac0'); R(g, x + 1, y0, 1, y1 - y0, '#80878e');
        R(g, x - 2, y0 - 2, 6, 2, '#d5dade'); R(g, x - 1, y0, 4, 1, '#fff6d8');
        R(g, x - 1, y1, 4, 1, 'rgba(50,54,60,0.35)');
      };
      poste(8, 28, 150); poste(51, 82, 136); poste(34, 93, 134); poste(258, 76, 135);
      // carro visto de trás: 2 tons de lataria, vidro escuro, lanternas, rodas e a sombra (elipse escura)
      const carro = (x, y, w, h, tons) => {
        const [cl, cs] = tons;
        for (let i = -2; i <= w + 1; i++) { const k = Math.abs(i - (w - 1) / 2) / ((w + 4) / 2); if (k < 0.98) R(g, x + i, y + h, 1, k < 0.75 ? 2 : 1, 'rgba(30,34,40,0.6)'); } // a sombra
        R(g, x + 1, y + h - 3, 4, 4, '#1b1e23'); R(g, x + w - 5, y + h - 3, 4, 4, '#1b1e23');                // as rodas
        R(g, x, y + 5, w, h - 7, cl); R(g, x + w - 2, y + 5, 2, h - 7, cs);                                  // a carroceria
        R(g, x, y + h - 4, w, 2, '#5a6068'); R(g, x + 1, y + h - 4, w - 2, 1, '#6e757d');                     // o para-choque escuro
        R(g, x + 2, y, w - 4, 6, cl); R(g, x + 2, y, w - 4, 1, '#ffffff'); R(g, x + w - 4, y + 1, 2, 5, cs); // a cabine, com o brilho do teto
        R(g, x + 3, y + 1, w - 6, 4, '#27303a'); for (let i = 0; i < 3; i++) R(g, x + 5 + i, y + 4 - i, 1, 1, '#5c6b7a'); // o vidro, com reflexo
        R(g, x, y + 6, 3, 2, '#d0302f'); R(g, x + w - 3, y + 6, 3, 2, '#d0302f');                            // as lanternas
        R(g, x + (w >> 1) - 3, y + h - 8, 6, 2, '#f4f6f8'); R(g, x + (w >> 1) - 2, y + h - 8, 4, 1, '#3a414a'); // a placa
      };
      const BR = ['#f4f5f7', '#c7ccd2'], PR = ['#d2d6db', '#9aa1a9'];
      carro(172, 120, 14, 12, PR);           // o prata de trás (meio escondido)
      carro(102, 118, 32, 20, BR); carro(135, 118, 28, 20, BR); carro(178, 121, 36, 19, PR);
      carro(262, 122, 26, 12, BR);
    });
    const NUV = [[1, 96, -10, 2, 1.6], [2, 64, 96, 26, 1.1], [3, 120, 180, -6, 0.9], [4, 70, 290, 22, 1.3], [5, 48, 40, 52, 0.7], [6, 56, 236, 58, 1.0]].map(([s, w, x, y, v]) => ({ c: fazNuvem(s * 3.1, w), x, y, v }));
    CAMADAS = { ceu, morros, predio, frente, NUV };
    return CAMADAS;
  }
  // uma palmeira: tronco de 2 pixels (com os anéis) parado; só as folhas balançam
  function palmeira(g, x, base, alto, fase, t) {
    const C = COR;
    for (let j = 0; j < alto; j++) {
      const ox = Math.round(Math.sin((j / alto) * 1.3) * 2);
      R(g, x + ox, base - j, 1, 1, C.tronco[0]); R(g, x + ox + 1, base - j, 1, 1, C.tronco[1]);
      if (j % 3 === 0) R(g, x + ox, base - j, 2, 1, C.tronco[1]);
    }
    const b = calmo() ? 0 : Math.sin(t * 1.3 + fase), tx = x + 3, ty = base - alto;
    // as folhas: arcos que caem, 3 tons (claro em cima, escuro embaixo); a ponta balança
    const folha = (ang, comp, i) => {
      for (let k = 1; k <= comp; k++) {
        const bal = (k / comp) * b * 1.6, fx = Math.round(tx + Math.cos(ang) * k + bal), fy = Math.round(ty + Math.sin(ang) * k + (k * k) / (comp * 1.25));
        R(g, fx, fy, 1, 1, C.folha[i]);
        if (k > 2 && k < comp) R(g, fx, fy + 1, 1, 1, C.folha[2]);
        if (k > 3 && k % 2 === 0) R(g, fx, fy + 2, 1, 1, C.folha[2]);
      }
    };
    [[-3.05, 17, 1], [-2.7, 18, 0], [-2.3, 14, 0], [-1.9, 10, 0], [-1.55, 8, 0], [-1.2, 10, 0], [-0.8, 14, 0], [-0.4, 18, 0], [-0.05, 17, 1], [-2.9, 13, 2], [-0.2, 13, 2], [-2.5, 11, 1], [-0.6, 11, 1]].forEach(([a, c, i]) => folha(a, c, i));
    R(g, tx - 1, ty - 1, 3, 3, C.folha[1]); R(g, tx - 1, ty - 1, 2, 1, C.folha[0]);
  }
  function desenhaFachada(g, t) {
    const L = camadas();
    g.imageSmoothingEnabled = false;
    g.drawImage(L.ceu, 0, 0);
    for (const n of L.NUV) { const w = FW + n.c.width, x = ((n.x + (calmo() ? 0 : t * n.v)) % w + w) % w - n.c.width; g.drawImage(n.c, Math.round(x), n.y); }
    g.drawImage(L.morros, 0, 0);
    g.drawImage(L.predio, 0, 0);
    palmeira(g, 174, CHAO - 1, 46, 0, t); palmeira(g, 201, CHAO - 1, 40, 1.7, t); palmeira(g, 226, CHAO - 1, 43, 3.1, t);
    g.drawImage(L.frente, 0, 0);
  }

  /* o carimbo EM BREVE em pixel art: borda dupla, tinta falhada (pixels faltando) */
  let CARIMBO = null;
  function carimbo() {
    if (CARIMBO) return CARIMBO;
    const tw = bitW('EM BREVE'), w = tw + 12, h = 17;
    CARIMBO = plana(w, h, (g) => {
      const V = '#c4362c';
      R(g, 0, 0, w, 1, V); R(g, 0, h - 1, w, 1, V); R(g, 0, 0, 1, h, V); R(g, w - 1, 0, 1, h, V);
      R(g, 2, 2, w - 4, 1, V); R(g, 2, h - 3, w - 4, 1, V); R(g, 2, 2, 1, h - 4, V); R(g, w - 3, 2, 1, h - 4, V);
      bitmap(g, 'EM BREVE', 6, 5, V);
      // a tinta falhada: alguns pixels somem (e umas manchas maiores), como carimbo de borracha
      const d = g.getImageData(0, 0, w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (!d.data[i + 3]) continue;
        const falha = H(x * 1.7, y * 2.3) < 0.13 || (H(Math.floor(x / 3), Math.floor(y / 3) + 40) < 0.1);
        if (falha) d.data[i + 3] = 0; else if (H(x, y + 9) < 0.25) { d.data[i] = 0x9e; d.data[i + 1] = 0x26; d.data[i + 2] = 0x1f; }
      }
      g.putImageData(d, 0, 0);
    });
    return CARIMBO;
  }

  /* a miniatura da fachada para o totem do saguão (pintada à mão nessa escala: 48 × 28) */
  let MINI = null;
  function miniFachada() {
    if (MINI) return MINI;
    const C = COR;
    MINI = plana(48, 28, (g) => {
      R(g, 0, 0, 48, 10, C.ceu[1]); R(g, 0, 10, 48, 8, C.ceu[2]); for (let x = 0; x < 48; x += 2) R(g, x, 10, 1, 1, C.ceu[1]);
      R(g, 4, 3, 7, 2, C.nuvem[0]); R(g, 3, 5, 10, 1, C.nuvem[2]); R(g, 34, 5, 8, 2, C.nuvem[0]); R(g, 33, 7, 10, 1, C.nuvem[2]);
      R(g, 0, 17, 48, 3, C.morroP[1]); R(g, 0, 17, 48, 1, C.morroP[0]);
      R(g, 0, 22, 48, 6, C.asfalto[1]); R(g, 0, 22, 48, 1, C.calcada[0]);
      R(g, 8, 13, 5, 9, C.branco[1]); R(g, 9, 13, 1, 9, C.branco[0]);                          // a lateral branca
      R(g, 13, 6, 9, 16, C.escuro[1]); R(g, 13, 6, 9, 2, C.azul[1]);                            // a torre
      for (const y of [11, 15]) { R(g, 13, y, 9, 1, C.azul[1]); R(g, 14, y - 1, 7, 1, C.vidro[0]); }
      R(g, 13, 6, 1, 16, C.azul[0]); R(g, 21, 6, 1, 16, C.azul[2]);
      R(g, 22, 7, 15, 15, C.cinza[1]); R(g, 22, 7, 15, 1, C.cinza[0]); R(g, 36, 7, 1, 15, C.cinza[3]); // o bloco cinza
      R(g, 24, 10, 3, 2, C.ouro[1]); R(g, 28, 10, 6, 1, C.ouro[1]); R(g, 28, 12, 7, 1, C.ouro[1]);       // o letreiro (miniatura)
      for (let y = 8; y < 22; y++) for (let x = 37; x < 44; x++) R(g, x, y, 1, 1, y > 26 - (x - 37) * 2.2 && y < 33 - (x - 37) * 2.2 ? C.azul[1] : C.claro[1]);
      R(g, 44, 9, 1, 13, C.claro[3]);
      for (const x of [27, 31, 35]) { R(g, x, 16, 1, 6, C.tronco[1]); R(g, x - 1, 15, 3, 1, C.folha[1]); R(g, x - 2, 16, 1, 1, C.folha[2]); R(g, x + 2, 16, 1, 1, C.folha[2]); }
      for (const [x, c] of [[15, '#f4f5f7'], [20, '#f4f5f7'], [26, '#c7ccd2']]) { R(g, x, 21, 4, 2, c); R(g, x, 23, 4, 1, 'rgba(36,40,46,0.5)'); }
    });
    return MINI;
  }

  /* ------------------------------------------------------------------ */
  /* As peças do saguão (isométricas, pintadas uma vez)                 */
  /* geo = { VY, HV, ALU }: a linha da vidraça de baixo e a altura dela    */
  /* ------------------------------------------------------------------ */
  function sprites(p, geo) {
    const { isoSpr } = AP(), VY = geo.VY, HV = geo.HV, ALU = geo.ALU;
    const cor = p.cores, AZ = cor.principal, OU = cor.destaque, PA = cor.parede;
    const AZB = { s: DL.shade(AZ, -0.15), e: DL.shade(AZ, -0.35), t: DL.shade(AZ, 0.18) };
    const PX = p.pos.porta * T, BX = p.pos.balcao * T, VXa = p.pos.vitrine * T;
    const cidade = (p.cidade + ' - ' + p.uf).toUpperCase();

    /* o balcão com a placa suspensa (o mesmo formato da do Portão 1) e o painel EM BREVE */
    const x0 = BX, y0 = 16 * T + 4, x1 = x0 + 2 * T, y1 = y0 + 10;
    // a placa (92 × 22): PORTÃO 2 em dourado e a cidade em branco, na fonte bitmap, e o logo limpo à direita
    const PW = 92, PH = 22;
    const telaPlaca = plana(PW, PH, (g) => {
      R(g, 0, 0, PW, PH, '#0d1320'); R(g, 0, 0, PW, 1, '#2a2f38'); R(g, 0, PH - 2, PW, 2, AZ); R(g, 0, PH - 1, PW, 1, OU);
      bitmap(g, 'PORTÃO ' + p.numero, 4, 4, '#ffd27a', '#7a5a18');
      bitmap(g, cidade, 4, 12, '#ffffff', '#3a4250');
      logo(g, PW - 16, 5, 1, cor);
    });
    const placa = isoSpr(x0 - 32, y0 - 4, x0 + 64, y1, 76, 3, (o, g) => {
      K.box(g, x0, y0, x1, y1, 0, 15, { s: '#f2efe9', e: '#d6d0c5', t: '#cfc6b6' });
      K.poly(g, [[x0, y1, 10], [x1, y1, 10], [x1, y1, 8], [x0, y1, 8]], AZ);
      K.poly(g, [[x0, y1, 8], [x1, y1, 8], [x1, y1, 7], [x0, y1, 7]], OU);
      K.box(g, x0 + 14, y0 + 2, x0 + 16, y0 + 4, 15, 38, { s: '#c8ccd2', e: '#9aa3b0', t: '#ffffff' });
      K.box(g, x0 - 30, y0, x0 + 62, y0 + 2, 38, 60, { s: '#2a2f38', e: '#1d2026', t: '#3a3f47' });
      o.parede(telaPlaca, [x0 - 30, y0 + 2.05, 60], [1, 0, 0]);
      // o painel EM BREVE fica em cima da placa, no mesmo poste (a moldura; a face acende à parte)
      K.box(g, x0 + 4, y0 + 0.5, x0 + 6, y0 + 1.5, 60, 62, { s: '#9aa3b0', e: '#7d8590', t: '#c8ccd2' });
      K.box(g, x0 + 24, y0 + 0.5, x0 + 26, y0 + 1.5, 60, 62, { s: '#9aa3b0', e: '#7d8590', t: '#c8ccd2' });
      K.box(g, x0 - 12, y0, x0 + 44, y0 + 2, 62, 76, { s: '#1d2026', e: '#15171b', t: '#2a2f38' });
    });
    // o painel EM BREVE (56 × 14): apagado e aceso (o aceso entra por cima com transparência, piscando devagar)
    const EW = 56, EH = 14;
    const fazEmBreve = (aceso) => {
      const face = plana(EW, EH, (g) => {
        R(g, 0, 0, EW, EH, '#0a0c10');
        for (let x = 1; x < EW; x += 2) for (let y = 1; y < EH; y += 2) R(g, x, y, 1, 1, aceso ? '#2a1d06' : '#14110b'); // os pontinhos de LED
        const w = bitW('EM BREVE'), tx = (EW - w) >> 1;
        bitmap(g, 'EM BREVE', tx, 3, aceso ? '#ffb627' : '#4a3a1a', aceso ? '#7a4f06' : null);
      });
      return isoSpr(x0 - 12, y0, x0 + 44, y0 + 3, 76, 2, (o) => o.parede(face, [x0 - 12, y0 + 2.08, 76], [1, 0, 0]));
    };
    const emBreve = [fazEmBreve(false), fazEmBreve(true)];

    /* a porta de vidro, fechada, com a placa azul-petróleo do número em cima */
    const porta = isoSpr(PX - 2, VY - 3, PX + 34, VY + 3, HV + 12, 2, (o, g) => {
      const yy = VY + 2, L = 32, Hd = 30, P = (u, z) => [PX + u, yy, z];
      for (const [a, b] of [[2, 16], [16, L - 2]]) {
        K.poly(g, [P(a, 1), P(b, 1), P(b, Hd), P(a, Hd)], 'rgba(176,208,238,0.24)', false);
        K.line(g, P(a, 1), P(a, Hd), '#b9c0c9'); K.line(g, P(b, 1), P(b, Hd), '#b9c0c9');
        K.line(g, P(a + 3, Hd - 4), P(a + 7, Hd - 12), 'rgba(255,255,255,0.45)');
      }
      // os puxadores travados (a porta não abre: ninguém embarca por aqui ainda)
      K.line(g, P(14, 12), P(14, 18), '#7d8590'); K.line(g, P(18, 12), P(18, 18), '#7d8590');
      K.box(g, PX + 13, VY + 1, PX + 19, yy, 14, 16, { s: '#d9a82b', e: '#a77c17', t: '#f2c64c' }); // o cadeado (a trava dourada)
      K.box(g, PX, VY - 2, PX + 2, yy, 0, HV, ALU);
      K.box(g, PX + L - 2, VY - 2, PX + L, yy, 0, HV, ALU);
      K.box(g, PX, VY - 2, PX + L, yy, Hd, HV, ALU);
      K.box(g, PX + 8, VY - 1, PX + 24, yy, HV + 1, HV + 9, AZB);
      K.line(g, [PX + 8, yy + 0.1, HV + 1.5], [PX + 24, yy + 0.1, HV + 1.5], OU);
      // o "2" em branco
      const n = plana(5, 7, (q) => bitmap(q, String(p.numero), 0, 0, '#ffffff'));
      o.parede(n, [PX + 13.5, yy + 0.12, HV + 8.5], [1, 0, 0]);
    });

    /* a fita retrátil entre dois pedestais, o cone e a plaquinha EMBARQUE EM BREVE */
    const pa = [PX - 3, VY - 13], pb = [PX + 35, VY - 13];
    const placaChao = plana(28, 16, (g) => {
      R(g, 0, 0, 28, 16, '#fbfaf6'); R(g, 0, 0, 28, 2, AZ); R(g, 0, 14, 28, 2, OU);
      txt(g, 'EMBARQUE', 2, 3, 1, '#1d2b33'); txt(g, 'EM BREVE', 2, 9, 1, DL.shade(AZ, -0.3));
    });
    const fita = isoSpr(PX - 26, VY - 20, PX + 52, VY - 6, 34, 3, (o, g) => {
      const ped = ([x, y]) => {
        K.box(g, x - 3, y - 3, x + 3, y + 3, 0, 1.5, { s: '#2a2e35', e: '#1d2026', t: '#3a3f47' });
        K.box(g, x - 0.8, y - 0.8, x + 0.8, y + 0.8, 1.5, 15, { s: '#d5dae0', e: '#9aa3b0', t: '#ffffff' });
        K.box(g, x - 1.6, y - 1.6, x + 1.6, y + 1.6, 15, 17, { s: '#c8ccd2', e: '#9aa3b0', t: '#eef1f4' });
      };
      ped(pa);
      // a fita (azul-petróleo com a borda dourada), um pouco caída no meio
      for (let i = 0; i < 38; i++) {
        const x = pa[0] + i, z = 14.5 - Math.sin((i / 38) * Math.PI) * 1.2;
        K.poly(g, [[x, pa[1], z + 1.6], [x + 1.05, pa[1], z + 1.6], [x + 1.05, pa[1], z - 0.6], [x, pa[1], z - 0.6]], AZ);
        K.poly(g, [[x, pa[1] + 0.02, z - 0.4], [x + 1.05, pa[1] + 0.02, z - 0.4], [x + 1.05, pa[1] + 0.02, z - 0.7], [x, pa[1] + 0.02, z - 0.7]], OU);
      }
      ped(pb);
      // a plaquinha de chão (cavalete) à esquerda
      const sx = PX - 22, sy = VY - 12;
      K.box(g, sx, sy - 2, sx + 1, sy - 1, 0, 16, { s: '#9aa3b0', e: '#7d8590', t: '#c8ccd2' });
      K.box(g, sx + 15, sy - 2, sx + 16, sy - 1, 0, 16, { s: '#9aa3b0', e: '#7d8590', t: '#c8ccd2' });
      K.box(g, sx - 1, sy - 1, sx + 17, sy, 2, 18, { s: '#fbfaf6', e: '#d6d0c5', t: '#ffffff' });
      o.parede(placaChao, [sx - 1, sy + 0.05, 18.5], [16 / 28, 0, 0], [0, 0, -1]);
      // o cone, do lado direito da fita
      const cx = PX + 44, cy = VY - 10, X = IX(cx, cy), Y = IY(cx, cy, 1);
      K.box(g, cx - 3, cy - 3, cx + 3, cy + 3, 0, 1, { s: '#c8501e', e: '#a03e16', t: '#f07a2a' });
      K.isoT(g, o.fsc);
      for (let j = 0; j < 8; j++) { const w = Math.max(1, 3 - Math.floor(j / 3)); R(g, X - w, Y - j - 1, 2 * w + 1, 1, j === 3 || j === 4 ? '#ffffff' : j < 3 ? '#e2672a' : '#f07a2a'); }
    });

    /* a vitrine (totem) iluminada: a fachada em miniatura (pintada nessa escala) e, embaixo, o logo e a cidade */
    const vx0 = VXa, vx1 = VXa + 54, vy = 16 * T + 8;
    const faixa = plana(54, 11, (g) => {
      R(g, 0, 0, 54, 11, '#0d1320'); R(g, 0, 10, 54, 1, OU);
      logo(g, 1, 1, 1, cor);
      const nome = (p.cidade).toUpperCase();
      bitmap(g, nome, 15 + Math.max(0, (38 - bitW(nome)) >> 1), 2, '#ffffff', '#3a4250');
    });
    const vitrine = isoSpr(vx0 - 4, vy - 6, vx1 + 4, vy + 4, 54, 3, (o, g) => {
      // o brilho no chão, na frente
      K.poly(g, [[vx0 - 2, vy + 2, 0], [vx1 + 2, vy + 2, 0], [vx1 + 6, vy + 14, 0], [vx0 - 6, vy + 14, 0]], 'rgba(255,214,120,0.10)', false);
      K.box(g, vx0 + 2, vy - 4, vx1 - 2, vy + 2, 0, 4, AZB);
      K.line(g, [vx0 + 2, vy + 2.05, 3.2], [vx1 - 2, vy + 2.05, 3.2], OU);
      for (const x of [vx0 + 8, vx1 - 10]) K.box(g, x, vy - 2, x + 2, vy, 4, 8, { s: '#c8ccd2', e: '#9aa3b0', t: '#eef1f4' });
      K.box(g, vx0 - 1, vy - 2, vx1 + 1, vy + 1, 8, 50, { s: '#d9a82b', e: '#a77c17', t: '#f2c64c' }); // a moldura dourada
      o.parede(miniFachada(), [vx0 + 3, vy + 1.06, 49], [1, 0, 0]);
      o.parede(faixa, [vx0, vy + 1.06, 20], [1, 0, 0]);
      // a luz da moldura (contorno claro por dentro) e os dois spots em cima
      K.line(g, [vx0, vy + 1.1, 49.4], [vx1, vy + 1.1, 49.4], '#fff3c4');
      for (const x of [vx0 + 6, vx1 - 9]) { K.box(g, x, vy - 1, x + 3, vy + 2, 50, 52, { s: '#2a2f38', e: '#1d2026', t: '#3a3f47' }); K.box(g, x + 0.5, vy + 1, x + 2.5, vy + 2.2, 49.5, 50, { s: '#fff6d8', e: '#fff6d8', t: '#fff6d8' }); }
    });

    return { placa, emBreve, porta, fita, vitrine };
  }

  /* ------------------------------------------------------------------ */
  /* O CARTÃO-POSTAL (o painel que abre no E)                            */
  /* ------------------------------------------------------------------ */
  let painel = null, P = null, GAME = null, raf = 0, t0 = 0;
  const chaveAviso = (p) => 'trivento-portao-aviso-' + p.id;
  const querAviso = (p) => { try { return localStorage.getItem(chaveAviso(p)) === '1'; } catch (e) { return false; } };

  function monta() {
    if (painel) return;
    painel = document.createElement('div');
    painel.id = 'portaoPanel';
    painel.className = 'panel ptc';
    painel.setAttribute('role', 'dialog');
    painel.setAttribute('aria-modal', 'true');
    painel.setAttribute('aria-labelledby', 'ptcTitulo');
    painel.innerHTML =
      '<section class="ptc__box">' +
        '<div class="ptc__foto"><canvas class="ptc__tela" width="' + FW + '" height="' + FH + '" role="img"></canvas>' +
          '<canvas class="ptc__carimbo" aria-hidden="true"></canvas></div>' +
        '<div class="ptc__corpo">' +
          '<header class="ptc__topo"><canvas class="ptc__logo" width="13" height="9" aria-hidden="true"></canvas>' +
            '<div><span class="ptc__marca"></span><h2 id="ptcTitulo"></h2><p class="ptc__sub"></p></div></header>' +
          '<p class="ptc__texto"></p>' +
          '<section class="ptc__cursos" hidden><h3>Cursos</h3><ul></ul></section>' +
          '<div class="ptc__acoes">' +
            '<button type="button" class="ptc__btn" data-ptc="avisar"></button>' +
            '<button type="button" class="ptc__btn ptc__btn--ghost" data-ptc="fechar">Fechar <kbd>Esc</kbd></button>' +
          '</div>' +
        '</div>' +
      '</section>';
    document.body.appendChild(painel);
    painel.addEventListener('click', (ev) => {
      if (ev.target === painel) return fechaCartao();
      const b = ev.target.closest('[data-ptc]');
      if (!b) return;
      if (b.dataset.ptc === 'fechar') fechaCartao();
      else if (b.dataset.ptc === 'avisar') avisar();
    });
  }
  // a fachada sempre em escala inteira (2× no computador, 1× no celular), e o carimbo na mesma escala de pixel
  function escala() {
    if (!painel) return;
    const fino = window.innerWidth <= 480, borda = fino ? 26 : 32;
    const k = Math.max(1, Math.min(Math.floor((Math.min(window.innerWidth - 24, 760) - borda) / FW), Math.floor((window.innerHeight - 250) / FH)));
    painel.style.setProperty('--ptc-k', k);
    painel.style.setProperty('--ptc-w', FW * k + 'px');
    const tela = painel.querySelector('.ptc__tela');
    tela.style.width = FW * k + 'px'; tela.style.height = FH * k + 'px';
    const car = painel.querySelector('.ptc__carimbo'), c = carimbo();
    car.style.width = c.width * k + 'px'; car.style.height = c.height * k + 'px';
  }
  function botaoAviso() {
    const b = painel.querySelector('[data-ptc="avisar"]'), ok = querAviso(P);
    b.textContent = ok ? 'Você será avisado ✓' : 'Me avise quando abrir';
    b.classList.toggle('is-ok', ok);
    b.setAttribute('aria-pressed', ok ? 'true' : 'false');
  }
  function avisar() {
    if (!P || querAviso(P)) return;
    try { localStorage.setItem(chaveAviso(P), '1'); } catch (e) { /* sem armazenamento: só muda o botão */ }
    // TODO(Supabase): guardar o interesse no perfil do jogador (tabela de avisos por unidade), para a
    // equipe avisar quando os voos para esta unidade abrirem. Por enquanto fica só no navegador.
    if (DL.sfx) DL.sfx.chord(2);
    botaoAviso();
  }
  function tecla(ev) {
    if (!painel || !painel.classList.contains('is-open')) return;
    if (ev.key === 'Escape') { ev.preventDefault(); ev.stopImmediatePropagation(); fechaCartao(); }
  }
  function quadro() {
    if (!painel || !painel.classList.contains('is-open')) return;
    const cv = painel.querySelector('.ptc__tela');
    desenhaFachada(cv.getContext('2d'), (performance.now() - t0) / 1000);
    raf = requestAnimationFrame(quadro);
  }
  function abreCartao(game, p) {
    monta();
    GAME = game; P = p;
    if (game) { game.locked = true; if (game.keys) game.keys.clear(); }
    painel.querySelector('.ptc__marca').textContent = 'Portão ' + p.numero + ' · próxima unidade';
    painel.querySelector('#ptcTitulo').textContent = p.faculdade;
    painel.querySelector('.ptc__sub').textContent = p.cidade + ' – ' + p.uf;
    painel.querySelector('.ptc__texto').textContent = p.descricao;
    painel.querySelector('.ptc__tela').setAttribute('aria-label', 'Fachada da ' + p.faculdade + ' em ' + p.cidade + ', em pixel art');
    const cursos = painel.querySelector('.ptc__cursos'), lista = p.cursos || [];
    cursos.hidden = !lista.length;
    cursos.querySelector('ul').innerHTML = '';
    for (const c of lista) { const li = document.createElement('li'); li.textContent = c; cursos.querySelector('ul').appendChild(li); }
    const lg = painel.querySelector('.ptc__logo').getContext('2d');
    lg.clearRect(0, 0, 13, 9); logo(lg, 0, 0, 1, p.cores);
    painel.style.setProperty('--ptc-azul', p.cores.principal);
    painel.style.setProperty('--ptc-ouro', p.cores.destaque);
    botaoAviso();
    // o carimbo "bate" de novo a cada vez que o cartão abre
    const car = painel.querySelector('.ptc__carimbo'), cc = carimbo();
    if (car.width !== cc.width) { car.width = cc.width; car.height = cc.height; }
    car.getContext('2d').drawImage(cc, 0, 0);
    escala();
    car.classList.remove('is-bate'); void car.offsetWidth; car.classList.add('is-bate');
    setTimeout(() => { if (painel.classList.contains('is-open') && DL.sfx) DL.sfx.door(); }, calmo() ? 0 : 380);
    painel.classList.add('is-open');
    t0 = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(quadro);
    window.addEventListener('keydown', tecla, true);
    window.addEventListener('resize', escala);
    requestAnimationFrame(() => { const b = painel.querySelector('[data-ptc="avisar"]'); if (b) b.focus({ preventScroll: true }); });
  }
  function fechaCartao() {
    if (!painel || !painel.classList.contains('is-open')) return;
    painel.classList.remove('is-open');
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', tecla, true);
    window.removeEventListener('resize', escala);
    if (GAME) GAME.locked = false;
    GAME = null;
  }

  DL.AeroPortoes = { sprites, desenhaFachada, logo, abreCartao, fechaCartao, cartaoAberto: () => !!(painel && painel.classList.contains('is-open')), FW, FH };
})();
