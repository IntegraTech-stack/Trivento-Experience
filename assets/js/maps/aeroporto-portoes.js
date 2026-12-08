/* Trivento Experience — os PORTÕES das próximas unidades no saguão do aeroporto (aeroporto.js).

   A lista de portões fica no topo de aeroporto.js (PORTOES). O Portão 1 (Canaã dos Carajás) continua lá,
   como sempre foi. Cada portão "em breve" da lista ganha, sozinho, tudo o que está aqui:
     · o balcão com a placa padrão "PORTÃO n" + cidade e o logo, e o painel de status em cima (o Portão 1 também);
     · a porta de vidro fechada, com a fita retrátil entre dois pedestais, o cone e a plaquinha;
     · o cartão-postal (painel) que abre no E: a fachada animada, o carimbo EM BREVE e o "Me avise".
   Tudo é pintado UMA vez em sprite (DL.AeroPortoes.sprites); cada quadro só copia. A fachada do cartão
   anda (nuvens e palmeiras) só enquanto o cartão está aberto, num canvas de 160 × 100.

     DL.AeroPortoes.sprites(p, geo)        → { placa, status: [apagado, aceso], porta, fita } (o Portão 1: só placa e status)
     DL.AeroPortoes.desenhaFachada(g, t, arte)  a fachada (320 × 180) da unidade ('lorena', 'altamira') no instante t
     DL.AeroPortoes.abreCartao(game, p)    o cartão-postal; DL.AeroPortoes.cartaoAberto() / fechaCartao()
     DL.AeroPortoes.logo(g, x, y, k)       o triangulinho do logo da Lorena (13 × 9); o escudo de Altamira: escudo()

   Cada unidade escolhe a arte pelo campo p.arte ('lorena', 'altamira'): a fachada, a miniatura do totem e o
   logo (veja ARTES). Uma unidade nova sem arte própria usa a da Lorena até ganhar a sua. */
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
  function fazNuvem(seed, w, pal) {
    const P = pal || COR.nuvem;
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
        let cor = P[1];
        if (!tem(x, y + 1) || !tem(x + 1, y)) cor = P[3];                     // o contorno de baixo e da direita
        else if (!tem(x, y - 1) || !tem(x - 1, y)) cor = P[0];                // a borda iluminada (em cima e à esquerda)
        else if (y >= base - 2) cor = P[2];                                     // a barriga
        else if (y === base - 3 && (x & 1)) cor = P[2];                          // a transição da barriga (1 linha pontilhada)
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
  function fachadaLorena(g, t) {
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


  /* ------------------------------------------------------------------ */
  /* ALTAMIRA (PA): o escudo e a fachada (mesmas regras: 320 × 180, poucos */
  /* tons por material, fonte bitmap). Céu nublado, luz mais suave.        */
  /* ------------------------------------------------------------------ */
  // o escudo, pixel por pixel (15 × 15): V = contorno verde-escuro, G = dourado, W = branco.
  // Esquerda: o grafismo de losangos em zigue-zague; direita: a cabeça da ave de rapina de perfil,
  // olhando para a direita (bico curvo, o olho) e as listras do peito embaixo.
  const ESCUDO = [
    'VVVVVVVVVVVVVVV',
    'VG...GGWWWWWWWV',
    'V.G.G.GWWGGGWWV',
    'V..G..GWGGWGGWV',
    'V.G.G.GWGGGGGGV',
    'VG...GGWWGGGWGV',
    'V.G.G.GWGGGWWWV',
    'V..G..GGGGWWWWV',
    'V.G.G.GGWGWGWWV',
    'VG...GGGWGWGWWV',
    'V.G.G.GGWGWGWWV',
    '.V.G..GGWGWGWV.',
    '.VG.G.GGWGWGWV.',
    '..VG..GGWGWWV..',
    '...VVVVVVVVV...',
  ];
  function escudo(g, x, y, k, cores) {
    const c = cores || {}, VD = c.principal || '#0f4d34', OU = c.destaque || '#d4a82b', Kp = k || 1;
    ESCUDO.forEach((l, j) => { for (let i = 0; i < l.length; i++) { const ch = l[i]; if (ch === '.') continue; R(g, x + i * Kp, y + j * Kp, Kp, Kp, ch === 'V' ? VD : ch === 'G' ? OU : '#fbfaf5'); } });
  }
  // o escudo pequeno, em branco, para as placas da fachada (7 × 8)
  function escudoBranco(g, x, y, cor) {
    const E = ['#######', '#.#.#.#', '##.#..#', '#.#.#.#', '##.##.#', '.#.#.#.', '.##.##.', '..###..'];
    E.forEach((l, j) => { for (let i = 0; i < 7; i++) if (l[i] === '#') R(g, x + i, y + j, 1, 1, cor); });
  }

  const COR_A = {
    ceu: ['#56667a', '#6b7b8f', '#8492a3', '#a3afbd'],
    nuvem: ['#c6cdd5', '#a0aab6', '#838f9c', '#5f6b79'],      // nuvens de chuva: topo claro, corpo cinza
    nuvemB: ['#e9edf1', '#c8cfd7', '#a4aeba', '#7a8794'],     // e as mais claras, iluminadas por cima
    cinza: ['#9ea3a7', '#92979b', '#8a8f93', '#7a7f83'],
    branco: ['#f4f5f6', '#e3e6e8', '#cfd3d6', '#b6bbbf'],
    azul: ['#56aeb0', '#3f9a9c', '#348587', '#286a6c'],
    vidro: ['#c9dbe4', '#8fb1c1', '#5d8193', '#34505d'],
    preto: ['#2a2e33', '#16191d'],
    grama: ['#86b763', '#6fa04f', '#5a8740'],
    folha: ['#7fb85a', '#5a9a40', '#3d7330'],
    tronco: ['#8a7658', '#6b5a42'],
    chao: ['#a2a6aa', '#8e9296', '#7c8084'],
    calcada: ['#c6c9cb', '#b1b5b8', '#9b9fa2'],
  };

  let CAMADAS_A = null;
  function camadasAltamira() {
    if (CAMADAS_A) return CAMADAS_A;
    const C = COR_A;
    /* o céu nublado: 4 faixas sólidas, 1 linha pontilhada entre elas */
    const ceu = plana(FW, FH, (g) => {
      const faixas = [0, 30, 62, 98, 160];
      for (let i = 0; i < 4; i++) R(g, 0, faixas[i], FW, faixas[i + 1] - faixas[i], C.ceu[i]);
      for (let i = 1; i < 4; i++) for (let x = 0; x < FW; x += 2) R(g, x + (faixas[i] & 1), faixas[i], 1, 1, C.ceu[i - 1]);
    });
    /* as árvores lá atrás, na linha do horizonte */
    const fundo = plana(FW, FH, (g) => {
      for (let x = 0; x < FW; x++) { const h = Math.round(128 + 2 * Math.sin(x / 9) + 1.5 * Math.sin(x / 4 + 1)); R(g, x, h, 1, 150 - h, C.folha[2]); if (H(x, 1) > 0.6) R(g, x, h, 1, 1, C.folha[1]); }
    });
    /* os prédios, o chão e a grama */
    const predio = plana(FW, FH, (g) => {
      const GY = 150;
      /* o chão: grama à direita, calçada e asfalto na frente */
      R(g, 0, GY, FW, FH - GY, C.grama[1]);
      for (let y = GY; y < 168; y += 2) for (let x = (y * 3) % 4; x < FW; x += 4 + Math.floor(H(x, y) * 3)) R(g, x, y, 1, 1, H(y, x) > 0.5 ? C.grama[0] : C.grama[2]);
      R(g, 0, 160, 200, 20, C.calcada[1]); R(g, 0, 160, 200, 1, C.calcada[0]);
      for (let x = 6; x < 200; x += 14) R(g, x, 161, 1, 19, C.calcada[2]);
      R(g, 0, 168, FW, 12, C.chao[1]); R(g, 0, 168, FW, 1, C.calcada[2]);
      for (let y = 170; y < FH; y += 3) for (let x = (y * 7) % 5; x < FW; x += 6 + Math.floor(H(x, y) * 4)) R(g, x, y, 1, 1, H(y, x) > 0.5 ? C.chao[2] : C.chao[0]);
      // a mureta bege na ponta esquerda
      R(g, 0, 146, 30, 14, '#cfc3a6'); R(g, 0, 146, 30, 1, '#e2d8bf'); R(g, 0, 159, 30, 1, '#b3a789');

      /* bem à direita, ao fundo: a caixa d'água alta, branca, com a escada e a estrutura metálica */
      const cx = 304;
      R(g, cx, 54, 11, GY - 54, C.branco[1]); R(g, cx, 54, 2, GY - 54, C.branco[0]); R(g, cx + 9, 54, 2, GY - 54, C.branco[3]);
      R(g, cx - 1, 52, 13, 3, C.branco[0]); R(g, cx - 1, 55, 13, 1, C.branco[3]);
      for (let y = 60; y < GY; y += 14) R(g, cx, y, 11, 1, C.branco[2]);
      for (let y = 58; y < GY; y += 3) R(g, cx + 12, y, 2, 1, '#9aa1a8');                // a escada
      R(g, cx + 12, 56, 1, GY - 56, '#9aa1a8'); R(g, cx + 14, 56, 1, GY - 56, '#9aa1a8');
      for (let y = 70; y < GY; y += 10) { linha(g, cx - 6, y, cx - 1, y + 10, '#a7aeb5'); linha(g, cx - 1, y, cx - 6, y + 10, '#a7aeb5'); } // a treliça
      R(g, cx - 6, 70, 1, GY - 70, '#8f979f'); R(g, cx - 1, 70, 1, GY - 70, '#8f979f');

      /* à direita: a ala longa de 3 andares, branca, com painéis azul-petróleo e brises horizontais */
      const ax0 = 226, ax1 = 302;
      for (let x = ax0; x < ax1; x++) {
        const topo = Math.round(57 + (x - ax0) * 0.12);
        R(g, x, topo, 1, GY - topo, C.branco[1]);
        R(g, x, topo, 1, 2, C.branco[0]);
      }
      const andares = [[64, 90], [94, 120], [124, 146]];
      for (const [y0, y1] of andares) {
        for (let x = ax0 + 3, m = 0; x < ax1 - 4; m++) {
          const w = Math.max(4, 7 - Math.floor((x - ax0) / 30)), dy = Math.round((x - ax0) * 0.12);
          if (m % 2 === 0) { R(g, x, y0 + dy, w, y1 - y0, C.azul[1]); R(g, x, y0 + dy, 1, y1 - y0, C.azul[0]); R(g, x + w - 1, y0 + dy, 1, y1 - y0, C.azul[2]); }
          else { R(g, x, y0 + dy, w, y1 - y0, C.branco[0]); for (let yy = y0 + dy + 1; yy < y1 + dy; yy += 2) R(g, x, yy, w, 1, C.branco[2]); } // os brises
          R(g, x + w, y0 + dy, 1, y1 - y0, C.branco[2]);
          x += w + 1;
        }
      }
      R(g, ax1 - 2, 66, 2, GY - 66, C.branco[3]); // a quina da direita, na sombra suave

      /* na ponta esquerda: a torre branca com a faixa diagonal azul-petróleo e o letreiro vertical */
      const wx0 = 18, wx1 = 66, wy0 = 46;
      for (let y = wy0; y < GY; y++) for (let x = wx0; x < wx1; x++) {
        const lado = x < wx0 + 5, painel = x >= 47;
        const a = (x - wx0) * 1.9, faixa = !painel && y > 132 - a && y < 156 - a;
        let cor = painel ? C.azul[1] : faixa ? C.azul[1] : lado ? C.branco[0] : C.branco[1];
        if (painel && x === 47) cor = C.azul[0];
        if (painel && x >= wx1 - 2) cor = C.azul[2];
        R(g, x, y, 1, 1, cor);
      }
      R(g, wx0, wy0, wx1 - wx0, 2, C.branco[0]);
      for (let y = wy0 + 16; y < GY; y += 16) R(g, wx0, y, 29, 1, C.branco[2]);
      // o letreiro vertical (linhas claras, sem texto legível) e o símbolo em cima
      R(g, 54, 54, 5, 3, '#f4f5f6'); R(g, 55, 52, 3, 2, '#f4f5f6'); R(g, 53, 58, 7, 1, '#d9ecec');
      for (let y = 64; y < 140; y += 5) { R(g, 55, y, 4, 3, '#d9ecec'); R(g, 56, y + 1, 2, 1, C.azul[2]); }
      R(g, 50, 120, 4, 1, '#d9ecec'); R(g, 51, 117, 2, 3, '#d9ecec');

      /* o bloco cinza alto, com o escudo e "Faculdade Serra Dourada" em branco */
      const gx0 = 66, gx1 = 125;
      for (let x = gx0; x < gx1; x++) {
        const topo = Math.round(47 - (x - gx0) * 0.4);
        for (let y = topo; y < GY; y++) {
          const px = Math.floor((x - gx0) / 15), py = Math.floor((y - 20) / 16), v = H(px + 11, py + 3);
          R(g, x, y, 1, 1, v > 0.75 ? C.cinza[0] : v < 0.2 ? C.cinza[2] : C.cinza[1]);
        }
        R(g, x, topo, 1, 1, C.cinza[0]);
      }
      for (let y = 36; y < GY; y += 16) for (let x = gx0; x < gx1; x++) if (y > 47 - (x - gx0) * 0.4) R(g, x, y, 1, 1, C.cinza[3]);
      for (let x = gx0 + 15; x < gx1; x += 15) R(g, x, Math.round(47 - (x - gx0) * 0.4) + 1, 1, GY, C.cinza[3]);
      R(g, 74, 40, 6, 1, C.cinza[3]); linha(g, 74, 40, 79, 37, C.cinza[3]); // o poste da luz no telhado
      escudoBranco(g, 70, 60, '#ffffff');
      A.text(g, 'FACULDADE', 80, 57, 1, '#ffffff');
      bitmap(g, 'SERRA', 80, 64, '#ffffff', C.cinza[3]);
      bitmap(g, 'DOURADA', 80, 73, '#ffffff', C.cinza[3]);

      /* no centro: a torre azul-petróleo, com 2 sacadas abertas, o térreo de vidro e a placa preta no topo */
      const tx0 = 125, tx1 = 226, ty0 = 7, TB = 160;
      R(g, tx0, ty0, tx1 - tx0, TB - ty0, C.azul[1]);
      R(g, tx0, ty0, tx1 - tx0, 2, C.azul[0]);
      R(g, tx0, ty0, 3, TB - ty0, C.azul[0]);                                   // a quina da esquerda, na luz
      R(g, tx1 - 3, ty0, 3, TB - ty0, C.azul[2]);                               // a da direita, na sombra suave
      // as sacadas (aberturas escuras), com o teto, o guarda-corpo de vidro e a laje
      for (const [y0, y1] of [[29, 62], [70, 97]]) {
        R(g, 146, y0, 72, y1 - y0, C.vidro[3]);
        R(g, 146, y0, 72, 3, C.preto[0]);                                       // o teto da sacada
        for (let x = 150; x < 216; x += 9) R(g, x, y0 + 5, 7, y1 - y0 - 10, C.vidro[2]); // as janelas do fundo
        const ry = y1 - 16;
        R(g, 146, ry, 72, 12, C.vidro[1]); R(g, 146, ry, 72, 1, '#f4fbff');    // o guarda-corpo de vidro
        for (let x = 146; x < 218; x += 8) R(g, x, ry + 1, 1, 11, C.vidro[0]);
        for (let i = 0; i < 6; i++) { R(g, 156 + i, ry + 9 - i, 1, 1, C.vidro[0]); R(g, 190 + i, ry + 9 - i, 1, 1, C.vidro[0]); } // o brilho
        R(g, 144, y1, 76, 3, C.azul[0]); R(g, 144, y1 + 3, 76, 2, C.azul[2]);  // a laje
      }
      // o térreo: a fachada de vidro em grade, com as portas
      R(g, 128, 106, 62, TB - 106, C.vidro[2]);
      for (let x = 128; x <= 190; x += 8) R(g, x, 106, 1, TB - 106, '#e9eef1');
      for (let y = 106; y < TB; y += 13) R(g, 128, y, 62, 1, '#e9eef1');
      for (let i = 0; i < 8; i++) { R(g, 134 + i, 140 - i * 2, 1, 2, C.vidro[1]); R(g, 166 + i, 140 - i * 2, 1, 2, C.vidro[1]); } // reflexo do céu
      R(g, 140, 136, 14, TB - 136, C.vidro[3]); R(g, 140, 136, 14, 1, '#f4f5f6'); R(g, 147, 136, 1, TB - 136, '#f4f5f6'); // a porta
      R(g, 190, 106, 28, TB - 106, C.azul[1]); R(g, 190, 106, 1, TB - 106, C.azul[3]);
      R(g, 125, 104, 101, 2, C.azul[2]);
      // os pilares (o do meio na frente das sacadas)
      for (const x of [144, 216]) { R(g, x, ty0 + 20, 4, TB - ty0 - 20, C.azul[1]); R(g, x, ty0 + 20, 1, TB - ty0 - 20, C.azul[0]); R(g, x + 3, ty0 + 20, 1, TB - ty0 - 20, C.azul[2]); }
      // a placa preta no topo, com o escudo e o nome em branco
      R(g, 172, 13, 36, 32, C.preto[1]); R(g, 172, 13, 36, 1, C.preto[0]); R(g, 207, 13, 1, 32, '#0c0e10');
      escudoBranco(g, 186, 16, '#ffffff');
      A.text(g, 'SERRA', 180, 27, 1, '#ffffff'); A.text(g, 'DOURADA', 176, 35, 1, '#ffffff');
      R(g, 180, 10, 1, 3, '#55595e'); R(g, 200, 10, 1, 3, '#55595e');           // os suportes da placa
    });
    /* a frente: a cerca e os portões brancos, as placas de proibido estacionar, a cancela, os postes */
    const frente = plana(FW, FH, (g) => {
      const BR = '#f2f4f5', BS = '#c9cdd1';
      // a cerca (postes, travessas e a tela)
      for (let x = 0; x < FW; x++) {
        if (x > 126 && x < 186) continue; // (a entrada fica aberta, com os portões)
        const y0 = x < 126 ? 136 : 140, y1 = x < 126 ? 160 : 166;
        if (x % 3 === 0) R(g, x, y0 + 2, 1, y1 - y0 - 2, 'rgba(240,243,245,0.45)');
        R(g, x, y0, 1, 1, BR); R(g, x, y1 - 1, 1, 1, BS);
      }
      for (let x = 2; x < FW; x += 18) { if (x > 126 && x < 186) continue; const y0 = x < 126 ? 133 : 137, y1 = x < 126 ? 161 : 167; R(g, x, y0, 2, y1 - y0, BR); R(g, x + 1, y0, 1, y1 - y0, BS); }
      // os portões de metal (abertos, um de cada lado da entrada)
      const portao = (x, y, w) => { R(g, x, y, w, 1, BR); R(g, x, y + 22, w, 1, BR); R(g, x, y, 1, 23, BR); R(g, x + w - 1, y, 1, 23, BS); for (let i = 3; i < w - 1; i += 3) R(g, x + i, y + 1, 1, 21, 'rgba(240,243,245,0.7)'); linha(g, x, y + 22, x + w - 1, y, BS); };
      portao(127, 138, 14); portao(171, 140, 14);
      // as duas placas de "proibido estacionar": poste, a placa branca e o círculo azul com borda vermelha e o E cortado
      const placaE = (x, y) => {
        R(g, x + 3, y + 9, 1, 166 - y - 9, '#d5d9dc');
        R(g, x, y, 8, 10, '#fbfbfb'); R(g, x, y + 9, 8, 1, '#c9cdd1');
        const cxp = x + 4, cyp = y + 4;
        for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const d = i * i + j * j; if (d <= 10) R(g, cxp + i, cyp + j, 1, 1, d >= 6 ? '#d0302f' : '#2a5fb0'); }
        R(g, cxp - 1, cyp - 2, 2, 1, '#ffffff'); R(g, cxp - 1, cyp - 2, 1, 5, '#ffffff'); R(g, cxp - 1, cyp, 2, 1, '#ffffff'); R(g, cxp - 1, cyp + 2, 2, 1, '#ffffff');
        linha(g, cxp - 2, cyp - 2, cxp + 2, cyp + 2, '#d0302f');
      };
      placaE(176, 126); placaE(214, 124);
      // a cancela amarela e preta no canto direito
      R(g, 298, 146, 3, 14, '#2a2e33'); R(g, 297, 145, 5, 2, '#3a3f45');
      for (let x = 262; x < 298; x++) R(g, x, 149, 1, 2, Math.floor((x - 262) / 4) % 2 ? '#1d2025' : '#f2c230');
      R(g, 262, 151, 36, 1, 'rgba(30,34,40,0.35)');
      // os postes de luz (de dois braços) à esquerda
      const poste = (x, y0) => { R(g, x, y0, 2, 160 - y0, '#9aa1a8'); R(g, x, y0, 1, 160 - y0, '#c3c8cd'); R(g, x - 7, y0, 16, 1, '#7f868d'); R(g, x - 8, y0 - 1, 3, 2, '#3a3f45'); R(g, x + 7, y0 - 1, 3, 2, '#3a3f45'); };
      poste(30, 68); poste(78, 58);
    });
    const NUV = [[11, 130, -30, -14, 0.9, 'nuvem'], [12, 96, 100, -8, 0.6, 'nuvemB'], [13, 120, 214, -16, 0.8, 'nuvem'], [14, 64, 30, 22, 1.1, 'nuvemB'], [15, 80, 170, 18, 0.7, 'nuvem'], [16, 56, 290, 26, 1.0, 'nuvemB']]
      .map(([s, w, x, y, v, pal]) => ({ c: fazNuvem(s * 2.7, w, COR_A[pal]), x, y, v }));
    CAMADAS_A = { ceu, fundo, predio, frente, NUV };
    return CAMADAS_A;
  }
  // as árvores jovens de copa redonda: o tronco parado, a copa balança um pouquinho
  function arvoreJovem(g, x, base, alto, r, fase, t) {
    const C = COR_A, b = calmo() ? 0 : Math.sin(t * 1.1 + fase);
    R(g, x, base - alto, 2, alto, C.tronco[0]); R(g, x + 1, base - alto, 1, alto, C.tronco[1]);
    linha(g, x + 1, base - alto + 6, x + 6, base - alto, C.tronco[1]);
    const cx = x + 1 + Math.round(b * 0.8), cy = base - alto - r + 3;
    for (let j = -r; j <= r; j++) {
      const w = Math.floor(Math.sqrt(r * r - j * j) * (1 + 0.1 * Math.sin(j + fase)));
      for (let i = -w; i <= w; i++) {
        const luz = (i + j) / (r * 1.4), cor = luz < -0.35 ? C.folha[0] : luz > 0.35 ? C.folha[2] : C.folha[1];
        if (H(i + x, j + fase * 10) > 0.93 && Math.abs(i) === w) continue; // a borda recortada (folhas)
        R(g, cx + i + Math.round(b * (j < 0 ? 0.6 : 0.2)), cy + j, 1, 1, cor);
      }
    }
  }
  // as palmeiras baixas atrás da cerca, à direita
  function palmeiraBaixa(g, x, base, alto, fase, t) {
    const C = COR_A, b = calmo() ? 0 : Math.sin(t * 1.3 + fase);
    R(g, x, base - alto, 2, alto, C.tronco[0]); R(g, x + 1, base - alto, 1, alto, C.tronco[1]);
    const tx = x + 1, ty = base - alto;
    for (const [a, c, i] of [[-2.9, 9, 1], [-2.3, 7, 0], [-1.6, 5, 0], [-0.9, 7, 0], [-0.25, 9, 1], [-2.6, 6, 2], [-0.5, 6, 2]]) {
      for (let k = 1; k <= c; k++) { const fx = Math.round(tx + Math.cos(a) * k + (k / c) * b), fy = Math.round(ty + Math.sin(a) * k + (k * k) / (c * 1.3)); R(g, fx, fy, 1, 1, C.folha[i]); if (k > 2) R(g, fx, fy + 1, 1, 1, C.folha[2]); }
    }
  }
  function fachadaAltamira(g, t) {
    const L = camadasAltamira();
    g.imageSmoothingEnabled = false;
    g.drawImage(L.ceu, 0, 0);
    for (const n of L.NUV) { const w = FW + n.c.width, x = ((n.x + (calmo() ? 0 : t * n.v)) % w + w) % w - n.c.width; g.drawImage(n.c, Math.round(x), n.y); }
    g.drawImage(L.fundo, 0, 0);
    g.drawImage(L.predio, 0, 0);
    // as palmeiras baixas atrás da cerca (direita) e as árvores jovens da frente (esquerda)
    palmeiraBaixa(g, 240, 150, 13, 0.4, t); palmeiraBaixa(g, 258, 151, 10, 1.9, t); palmeiraBaixa(g, 284, 150, 12, 3.3, t);
    g.drawImage(L.frente, 0, 0);
    arvoreJovem(g, 8, 156, 18, 12, 0, t); arvoreJovem(g, 52, 158, 22, 16, 2.2, t); arvoreJovem(g, 98, 158, 18, 12, 4.1, t);
  }

  const PLACA_W = 116; // a largura da placa dos portões (a mesma nos três)
  /* cada unidade: a fachada do cartão e o logo (com o tamanho em pixels) */
  const ARTES = {
    lorena: { fachada: fachadaLorena, logo: (g, x, y, k, c) => logo(g, x, y, k, c), lw: 13, lh: 9 },
    altamira: { fachada: fachadaAltamira, logo: escudo, lw: 15, lh: 15 },
    // o Portão 1 (Canaã): o logo da Trivento (círculo rosa com os triângulos brancos), de aeroporto.js; sem cartão
    trivento: { fachada: null, logo: (g, x, y) => AP().logo(g, x + 6, y + 6, 6), lw: 13, lh: 13 },
  };
  const arteDe = (p) => ARTES[(p && p.arte) || 'lorena'] || ARTES.lorena;
  function desenhaFachada(g, t, arte) { ((ARTES[arte] && ARTES[arte].fachada) || fachadaLorena)(g, t || 0); }

  /* ------------------------------------------------------------------ */
  /* As peças do saguão (isométricas, pintadas uma vez)                 */
  /* geo = { VY, HV, ALU }: a linha da vidraça de baixo e a altura dela    */
  /* ------------------------------------------------------------------ */
  function sprites(p, geo) {
    const { isoSpr } = AP(), VY = geo.VY, HV = geo.HV, ALU = geo.ALU;
    const cor = p.cores, AZ = cor.principal, OU = cor.destaque, PA = cor.parede;
    const AZB = { s: DL.shade(AZ, -0.15), e: DL.shade(AZ, -0.35), t: DL.shade(AZ, 0.18) };
    const PX = p.pos.porta * T, BX = p.pos.balcao * T;
    const ART = arteDe(p);
    const ativo = p.status === 'ativo';

    /* O PADRÃO DOS PORTÕES: o balcão com o poste, a placa grande (116 × 22) centrada nele e, em cima, o
       painel de status (56 × 14). Placa: "PORTÃO N" na fonte bitmap 5 × 7 (dourado), "CIDADE - UF" na fonte
       3 × 5 do jogo (cabe "CANAÃ DOS CARAJÁS - PA") e o logo da unidade à direita; embaixo, as cores dela. */
    const x0 = BX, y0 = 16 * T + 4, x1 = x0 + 2 * T, y1 = y0 + 10, cx = x0 + T;
    const PW = PLACA_W, PH = 22, px0 = cx - PW / 2;
    const cidade = (p.cidade + ' - ' + p.uf).toUpperCase();
    const telaPlaca = plana(PW, PH, (g) => {
      R(g, 0, 0, PW, PH, '#0d1320'); R(g, 0, 0, PW, 1, '#2a2f38'); R(g, 0, PH - 2, PW, 2, AZ); R(g, 0, PH - 1, PW, 1, OU);
      bitmap(g, 'PORTÃO ' + p.numero, 5, 4, '#ffd27a', '#7a5a18');
      A.text(g, cidade, 6, 14, 1, '#3a4250'); A.text(g, cidade, 5, 13, 1, '#ffffff');
      ART.logo(g, PW - ART.lw - 4, Math.round((PH - 2 - ART.lh) / 2), 1, cor);
    });
    const placa = isoSpr(px0 - 2, y0 - 4, px0 + PW + 2, y1, 78, 3, (o, g) => {
      K.box(g, x0, y0, x1, y1, 0, 15, { s: '#f2efe9', e: '#d6d0c5', t: '#cfc6b6' });
      K.poly(g, [[x0, y1, 10], [x1, y1, 10], [x1, y1, 8], [x0, y1, 8]], AZ);
      K.poly(g, [[x0, y1, 8], [x1, y1, 8], [x1, y1, 7], [x0, y1, 7]], OU);
      K.box(g, cx - 1, y0 + 2, cx + 1, y0 + 4, 15, 38, { s: '#c8ccd2', e: '#9aa3b0', t: '#ffffff' });
      K.box(g, px0, y0, px0 + PW, y0 + 2, 38, 60, { s: '#2a2f38', e: '#1d2026', t: '#3a3f47' });
      o.parede(telaPlaca, [px0, y0 + 2.05, 60], [1, 0, 0]);
      // o painel de status em cima da placa, no mesmo poste (a moldura; a face acende à parte)
      K.box(g, cx - 20, y0 + 0.5, cx - 18, y0 + 1.5, 60, 62, { s: '#9aa3b0', e: '#7d8590', t: '#c8ccd2' });
      K.box(g, cx + 18, y0 + 0.5, cx + 20, y0 + 1.5, 60, 62, { s: '#9aa3b0', e: '#7d8590', t: '#c8ccd2' });
      K.box(g, cx - 28, y0, cx + 28, y0 + 2, 62, 76, { s: '#1d2026', e: '#15171b', t: '#2a2f38' });
    });
    // o painel de status (56 × 14): apagado e aceso. EM BREVE em âmbar; EMBARQUE (o Portão 1) em verde.
    const EW = 56, EH = 14, rotulo = ativo ? 'EMBARQUE' : 'EM BREVE';
    const TONS = ativo ? { on: '#3ee07f', off: '#1d3f2a', sombra: '#14532f', led: ['#0d2a1a', '#0d1611'] } : { on: '#ffb627', off: '#4a3a1a', sombra: '#7a4f06', led: ['#2a1d06', '#14110b'] };
    const fazStatus = (aceso) => {
      const face = plana(EW, EH, (g) => {
        R(g, 0, 0, EW, EH, '#0a0c10');
        for (let x = 1; x < EW; x += 2) for (let y = 1; y < EH; y += 2) R(g, x, y, 1, 1, TONS.led[aceso ? 0 : 1]); // os pontinhos de LED
        const w = bitW(rotulo), tx = (EW - w) >> 1;
        bitmap(g, rotulo, tx, 3, aceso ? TONS.on : TONS.off, aceso ? TONS.sombra : null);
      });
      return isoSpr(cx - 28, y0, cx + 28, y0 + 3, 76, 2, (o) => o.parede(face, [cx - 28, y0 + 2.08, 76], [1, 0, 0]));
    };
    const status = [fazStatus(false), fazStatus(true)];
    if (ativo) return { placa, status }; // (o Portão 1 tem a porta de sempre, que abre; sem fita)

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

    return { placa, status, porta, fita };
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
    desenhaFachada(cv.getContext('2d'), (performance.now() - t0) / 1000, P && P.arte);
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
    // o logo da unidade no cabeçalho, em escala inteira (4× o pequeno da Lorena, 3× o escudo de Altamira)
    const ART = arteDe(p), lc = painel.querySelector('.ptc__logo'), lk = ART.lh > 10 ? 3 : 4;
    lc.width = ART.lw; lc.height = ART.lh; lc.style.width = ART.lw * lk + 'px'; lc.style.height = ART.lh * lk + 'px';
    const lg = lc.getContext('2d');
    lg.clearRect(0, 0, ART.lw, ART.lh); ART.logo(lg, 0, 0, 1, p.cores);
    painel.style.setProperty('--ptc-azul', p.cores.principal);
    painel.style.setProperty('--ptc-ouro', p.cores.destaque);
    painel.style.setProperty('--ptc-sub', p.cores.predio || p.cores.principal);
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

  DL.AeroPortoes = { sprites, desenhaFachada, logo, escudo, bitmap, bitW, abreCartao, fechaCartao, cartaoAberto: () => !!(painel && painel.classList.contains('is-open')), FW, FH };
})();
