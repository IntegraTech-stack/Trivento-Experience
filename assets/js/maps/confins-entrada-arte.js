/* Trivento Experience — a ENTRADA DO AEROPORTO DE CONFINS (o lado de fora): o desenho.
   Este arquivo só desenha (chão, prédios, peças, veículos). O mapa jogável, a colisão e a vida (trânsito,
   pessoas, o avião decolando) ficam em confins-entrada.js, que usa DL.CEArte.

   As ruas correm na diagonal da tela, do alto à esquerda para baixo à direita (o eixo x do mundo), como na
   rua do DataLab. De cima para baixo na tela (y do mundo crescendo):
     pátio com 3 aviões atrás da cerca · terminal (telhado branco, faixa azul-escura, vidro, letreiro
     AEROPORTO DE CONFINS, porta principal; duas torres brancas na ponta esquerda) · calçada larga do
     terminal com a cobertura de vidro · pista de embarque e desembarque (mão única) · canteiro estreito ·
     avenida de mão dupla com faixa amarela · calçada de baixo, com a praça à esquerda e o estacionamento
     à direita. Uma faixa de pedestres alinhada com a porta atravessa tudo.

   Como a rua (rua.js): cada peça é pintada UMA vez num sprite isométrico e cada quadro só copia. As sombras
   das peças paradas e as poças de luz dos postes são pintadas no próprio chão (debaixo de tudo que fica em
   pé: nenhuma luz por cima de telhado). Fim de tarde: o sol vem da frente (o lado da câmera), baixo, e as
   sombras compridas caem para trás (para o alto da tela). */
(function () {
  'use strict';
  const DL = window.DL, T = DL.T, R = DL.R, hash = DL.hash, K = DL.isoKit, A = DL.Arte;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const IX = (x, y) => x - y, IY = (x, y, z) => (x + y) / 2 - (z || 0);
  const shade = DL.shade;

  /* ------------------------------------------------------------------ */
  /* O mapa (em tiles de 16 px)                                          */
  /* ------------------------------------------------------------------ */
  const L = {
    W: 140, H: 62,
    DY: 2,                         // (a calçada do terminal ganhou 2 linhas: tudo da pista para baixo desceu DY tiles)
    PATIO: [0, 14], CERCA: 14,
    TERM: { x0: 40, x1: 100, y0: 15, y1: 22, h: 66 },          // o terminal (h em px)
    TORRES: [{ x0: 32, x1: 34.5, y0: 16, y1: 18.5, h: 128 }, { x0: 35.5, x1: 38, y0: 18, y1: 20.5, h: 128 }],
    ANEXO: { x0: 100, x1: 107, y0: 17, y1: 22, h: 40 },
    CT: [22, 28],                  // a calçada do terminal (linhas): 22..25 debaixo da cobertura, 26 a faixa dos postes e bancos, 27 a beira com o piso tátil
    CT_COB: 26,                    // até onde vai a cobertura de vidro (linha)
    PISTA: [28, 32],               // embarque e desembarque, mão única (para a esquerda da tela)
    CANT: [32, 34],                // o canteiro
    AV: [34, 42],                  // a avenida (2 faixas para cada lado)
    CB: [42, 45],                  // a calçada de baixo
    XA: 36, XB: 104,               // até onde vão as calçadas (depois, mata)
    FAIXA: [68, 72],               // a faixa de pedestres (colunas)
    PORTA: [69, 71],               // a porta principal (colunas, na fachada)
    PORTA_D: [55, 57],             // a porta do desembarque (só para quem sai)
    ILHA: [68, 84],                // a ilha do canteiro (com a parada de ônibus)
    PRACA: { x0: 38, x1: 64, y0: 45, y1: 58 },
    EST: { x0: 68, x1: 104, y0: 45, y1: 58 },
    ENTRA: [75, 78], SAI: [95, 98], // a entrada e a saída de carros do estacionamento (colunas)
  };
  // em px do mundo
  const P = {
    fachada: L.TERM.y1 * T, porta: (L.PORTA[0] + L.PORTA[1]) / 2 * T, portaD: (L.PORTA_D[0] + L.PORTA_D[1]) / 2 * T,
    meioFio: L.PISTA[0] * T,
    // as faixas de rolamento (o y do meio de cada uma) e o sentido (−1 = para a esquerda da tela)
    pista: [L.PISTA[0] * T + 16, L.PISTA[0] * T + 48],
    avO: [L.AV[0] * T + 16, L.AV[0] * T + 48], avL: [L.AV[0] * T + 80, L.AV[0] * T + 112], amarela: L.AV[0] * T + 64,
    faixa: [L.FAIXA[0] * T, L.FAIXA[1] * T],
    portaoPe: 86 * T + 8,          // o portãozinho de pedestres do estacionamento (na sebe)
  };
  // a praça: o anel em volta da fonte e os caminhos (tiles andáveis)
  const FONTE = { x: 51, y: 49.5 + L.DY, r: 2.3, anel: 4.6 };
  function pracaAnda(x, y) { // x, y = centro do tile
    const d = Math.hypot(x - FONTE.x, y - FONTE.y);
    if (d < FONTE.r + 0.4) return false;          // a fonte
    if (d < FONTE.anel) return true;              // o anel de pedra
    if (y < 44.5 + L.DY) return true;                    // a borda de cima (colada na calçada)
    if (Math.abs(x - FONTE.x) < 1.2) return true;  // o caminho do meio (norte–sul)
    if (Math.abs(y - FONTE.y) < 1.0) return x > 39 && x < 63.5; // o caminho leste–oeste
    if (y > 53.5 + L.DY && y < 55 + L.DY) return x > 39.5 && x < 62.5; // o caminho de baixo
    if ((x > 39.5 && x < 41) || (x > 61 && x < 62.5)) return y < 55;  // os dois caminhos das pontas
    return false;
  }
  function letra(tx, ty) {
    const x = tx + 0.5, y = ty + 0.5, f = tx >= L.FAIXA[0] && tx < L.FAIXA[1];
    if (ty < L.CERCA) return 'ǰ';
    if (ty === L.CERCA) return 'ȟ';
    if (ty < L.TERM.y1) {
      if (ty === L.TERM.y1 - 1 && tx >= L.PORTA[0] && tx < L.PORTA[1]) return 'ň';
      const dentro = (b) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1;
      if (dentro(L.TERM) || dentro(L.ANEXO) || L.TORRES.some(dentro)) return 'ě';
      return 'ǔ';
    }
    if (ty < L.CT[1]) return tx >= L.XA && tx < L.XB ? 'ǐ' : 'ǔ';
    if (ty < L.PISTA[1]) return f ? 'ǒ' : 'ǎ';
    if (ty < L.CANT[1]) return f ? 'ǒ' : tx >= L.ILHA[0] && tx < L.ILHA[1] ? 'ǩ' : 'ǔ';
    if (ty < L.AV[1]) return f ? 'ǒ' : 'ǎ';
    if (ty < L.CB[1]) {
      if (tx < L.XA || tx >= L.XB) return 'ǔ';
      if ((tx >= L.ENTRA[0] && tx < L.ENTRA[1]) || (tx >= L.SAI[0] && tx < L.SAI[1])) return 'ǜ';
      return 'ǐ';
    }
    const pr = L.PRACA, es = L.EST;
    if (tx >= pr.x0 && tx < pr.x1 && ty >= pr.y0 && ty < pr.y1) return pracaAnda(x, y) ? 'ǖ' : 'ǔ';
    if (tx >= es.x0 && tx < es.x1 && ty >= es.y0 && ty < es.y1) return 'ǚ';
    return 'ǔ';
  }
  const ROWS = [];
  for (let y = 0; y < L.H; y++) { let s = ''; for (let x = 0; x < L.W; x++) s += letra(x, y); ROWS.push(s); }
  const at = (tx, ty) => (tx < 0 || ty < 0 || tx >= L.W || ty >= L.H ? 'ǔ' : ROWS[ty][tx]);
  // o que bloqueia o passo (só neste mapa: def.solidTiles)
  const SOLIDOS = { 'ǰ': 1, 'ȟ': 1, 'ě': 1, 'ǔ': 1, 'ǎ': 1, 'ǚ': 1 };

  /* ------------------------------------------------------------------ */
  /* Cores (fim de tarde: tudo um pouco mais quente)                      */
  /* ------------------------------------------------------------------ */
  const C = {
    asf: '#4c4b52', asf2: '#47464d', asf3: '#53525a', asfJ: '#3f3e45',
    branco: '#ece6da', amarelo: '#e6b13a',
    calc: '#d3c8b3', calc2: '#c9bea9', calcJ: '#b5aa95', guia: '#efe8d9', guiaF: '#9c927f',
    grama: '#6f9a40', grama2: '#638e39', grama3: '#7ea84b', gramaE: '#557f31', mato: '#46702c', mato2: '#3d6427',
    patio: '#bdbab0', patio2: '#b3b0a6', patioJ: '#a6a399', patioL: '#e3b23c',
    praca: '#dfcba3', praca2: '#d2bc92', pracaJ: '#c2ab80', anel: '#e8d8b6',
    est: '#58575d', est2: '#535258',
    ilha: '#cdc2ad',
  };

  /* ------------------------------------------------------------------ */
  /* O chão (pintado uma vez no canvas do piso da cena)                   */
  /* ------------------------------------------------------------------ */
  function pintaChao(c) {
    const g = c.getContext('2d'), W = L.W, H = L.H;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, c.width, c.height);
    const h = (x, y, k) => hash(x * 131 + y * 977 + (k || 0) * 7919);
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
      const ch = ROWS[ty][tx], px = tx * T, py = ty * T;
      switch (ch) {
        case 'ǎ': case 'ǒ': asfalto(g, px, py, tx, ty); break;
        case 'ǐ': case 'ǜ': if (ty >= L.CT[0] && ty < L.CT[1]) calcadaTerminal(g, px, py, tx, ty); else calcada(g, px, py, tx, ty); break;
        case 'ǩ': R(g, px, py, T, T, C.ilha); R(g, px, py + T - 1, T, 1, C.calcJ); R(g, px + T - 1, py, 1, T, C.calcJ); break;
        case 'ǖ': praca(g, px, py, tx, ty); break;
        case 'ǚ': R(g, px, py, T, T, h(tx, ty) < 0.5 ? C.est : C.est2); break;
        case 'ǰ': case 'ȟ': patio(g, px, py, tx, ty); break;
        case 'ě': R(g, px, py, T, T, '#8d8a84'); break;
        default: grama(g, px, py, tx, ty);
      }
    }
    // pedrinhas e manchas no asfalto (soltas, para não ficar liso)
    for (let i = 0; i < 2600; i++) {
      const x = Math.floor(h(i, 1, 3) * W * T), y = Math.floor(h(i, 2, 5) * H * T), ch = at(Math.floor(x / T), Math.floor(y / T));
      if (ch === 'ǎ' || ch === 'ǚ') R(g, x, y, 1, 1, h(i, 4) < 0.5 ? C.asf3 : C.asfJ);
    }
    marcas(g);
    meiosFios(g);
    return c;
  }
  function asfalto(g, px, py, tx, ty) {
    R(g, px, py, T, T, hash(tx * 31 + ty * 17) < 0.5 ? C.asf : C.asf2);
  }
  function calcada(g, px, py, tx, ty) {
    // placas de concreto de 16 × 16 com a junta clara, uma ou outra mais clara
    R(g, px, py, T, T, hash(tx * 7 + ty * 13) < 0.82 ? C.calc : C.calc2);
    R(g, px, py, T, 1, C.calcJ); R(g, px, py, 1, T, C.calcJ);
    if (hash(tx * 3 + ty * 29) < 0.3) R(g, px + 4 + Math.floor(hash(tx + ty) * 8), py + 5 + Math.floor(hash(tx * 5 + ty) * 6), 1, 1, C.calcJ);
  }
  /* A calçada do terminal (CT): três faixas, como numa calçada de aeroporto de verdade
       · debaixo da cobertura: placas grandes de granito claro (32 × 16, assentadas em amarração)
       · a faixa de serviço (linha CT_COB): mosaico escuro de pedrinhas, onde ficam postes, bancos e canteiros
       · a beira (última linha): placas claras com o piso tátil amarelo correndo ao lado do meio-fio
     Na faixa de pedestres a calçada desce em rampa (piso de alerta amarelo, sem degrau). */
  const CT_COR = {
    gran: ['#ddd6c9', '#d6cfc1', '#e1dbcf', '#d2cabb'], granJ: '#bfb5a3', granL: '#ebe6dc',
    pedra: ['#8f8a82', '#98938a', '#87827a', '#a09a90'], pedraJ: '#77726b',
    tatil: '#d9a92e', tatilL: '#f0c654', tatilE: '#b88a1c',
    rampa: '#cfc6b4', rampaJ: '#b8ae9b',
  };
  const naRampa = (tx) => tx >= L.FAIXA[0] - 1 && tx < L.FAIXA[1] + 1;
  function calcadaTerminal(g, px, py, tx, ty) {
    const C2 = CT_COR, beira = ty === L.CT[1] - 1, servico = ty === L.CT_COB;
    if ((beira || servico) && naRampa(tx)) {
      // a rampa da faixa: concreto liso com junta; na beira, o piso de alerta (bolinhas)
      R(g, px, py, T, T, C2.rampa);
      R(g, px, py, T, 1, C2.rampaJ);
      if (beira) {
        R(g, px, py + 2, T, T - 4, C2.tatil);
        for (let y = 3; y < T - 3; y += 3) for (let x = (y % 2) + 1; x < T; x += 3) { R(g, px + x, py + y, 1, 1, C2.tatilL); R(g, px + x, py + y + 1, 1, 1, C2.tatilE); }
      }
      return;
    }
    if (servico) {
      // mosaico de pedrinhas escuras (8 × 8, com a junta), e a borda clara dos dois lados
      for (let y = 0; y < T; y += 8) for (let x = 0; x < T; x += 8) {
        const k = hash((px + x) * 3 + (py + y) * 7);
        R(g, px + x, py + y, 8, 8, C2.pedra[Math.floor(k * 4)]);
        R(g, px + x, py + y, 8, 1, C2.pedraJ); R(g, px + x, py + y, 1, 8, C2.pedraJ);
        if (k > 0.7) R(g, px + x + 2 + Math.floor(k * 4), py + y + 3, 1, 1, '#a8a297');
      }
      R(g, px, py, T, 1, C2.granL); R(g, px, py + T - 1, T, 1, C2.granJ);
      return;
    }
    // granito: placas de 32 × 16 em amarração (uma linha deslocada meia placa)
    const off = (ty % 2) * 16, i = Math.floor((px + off) / 32), k = hash(i * 17 + ty * 101);
    R(g, px, py, T, T, C2.gran[Math.floor(k * 4)]);
    R(g, px, py, T, 1, C2.granJ);
    if ((px + off) % 32 === 0) R(g, px, py, 1, T, C2.granJ);
    // um brilho do granito aqui e ali
    for (let n = 0; n < 3; n++) { const q = hash(tx * 13 + ty * 29 + n * 5); if (q < 0.55) R(g, px + 1 + Math.floor(q * 26) % 14, py + 2 + Math.floor(hash(q * 99 + n) * 12), 1, 1, q < 0.25 ? C2.granL : C2.granJ); }
    if (beira) {
      // o piso tátil direcional (as frisas correm junto ao meio-fio)
      R(g, px, py + 5, T, 6, C2.tatil);
      R(g, px, py + 6, T, 1, C2.tatilL); R(g, px, py + 9, T, 1, C2.tatilL);
      R(g, px, py + 10, T, 1, C2.tatilE);
      if (tx % 2 === 0) R(g, px, py + 5, 1, 6, C2.tatilE);
    }
  }
  function praca(g, px, py, tx, ty) {
    const d = Math.hypot(tx + 0.5 - FONTE.x, ty + 0.5 - FONTE.y);
    // pedra portuguesa: losangos claros e escuros (ondas no anel da fonte)
    R(g, px, py, T, T, d < FONTE.anel ? C.anel : C.praca);
    for (let y = 0; y < T; y += 4) for (let x = 0; x < T; x += 4) {
      const X = px + x, Y = py + y, onda = d < FONTE.anel ? Math.sin((X + Y * 0.5) * 0.12 + Math.sin(Y * 0.05) * 2) > 0.55 : (Math.floor(X / 8) + Math.floor(Y / 8)) % 2 === 0;
      if (onda) R(g, X, Y, 3, 3, d < FONTE.anel ? C.praca2 : C.praca2);
      else if (hash(X * 3 + Y * 7) < 0.12) R(g, X + 1, Y + 1, 1, 1, C.pracaJ);
    }
  }
  function patio(g, px, py, tx, ty) {
    // placas de concreto do pátio (grandes, 32 × 32) com juntas
    R(g, px, py, T, T, hash(Math.floor(tx / 2) * 7 + Math.floor(ty / 2) * 13) < 0.6 ? C.patio : C.patio2);
    if (tx % 2 === 0) R(g, px, py, 1, T, C.patioJ);
    if (ty % 2 === 0) R(g, px, py, T, 1, C.patioJ);
  }
  function grama(g, px, py, tx, ty) {
    const longe = tx < L.XA - 1 || tx >= L.XB + 1 || ty >= L.PRACA.y1 || (ty < L.CT[0] && (tx < L.TORRES[0].x0 - 1 || tx >= L.ANEXO.x1 + 1));
    R(g, px, py, T, T, longe ? C.mato : C.grama);
    for (let i = 0; i < 7; i++) {
      const x = px + Math.floor(hash(tx * 17 + ty * 31 + i * 3) * T), y = py + Math.floor(hash(tx * 23 + ty * 7 + i * 5) * T);
      R(g, x, y, 1, 2, longe ? C.mato2 : (i % 2 ? C.grama2 : C.grama3));
    }
  }
  // faixas pintadas: tracejadas entre as faixas de rolamento, a amarela dupla no meio da avenida, as bordas,
  // as linhas de parada antes da faixa de pedestres e a própria faixa (zebrada)
  function marcas(g) {
    const W = L.W * T, f0 = P.faixa[0], f1 = P.faixa[1];
    const tracejado = (y, cor) => { for (let x = 4; x < W; x += 24) if (x + 12 < f0 - 14 || x > f1 + 14) R(g, x, y - 1, 12, 2, cor); };
    const continua = (y, cor, h) => { R(g, 0, y, f0 - 2, h || 1, cor); R(g, f1 + 2, y, W - f1 - 2, h || 1, cor); };
    // pista de embarque: borda junto ao canteiro e o tracejado entre as duas faixas
    tracejado(L.PISTA[0] * T + 32, C.branco);
    continua(L.PISTA[1] * T - 3, C.branco);
    // a área do táxi (zebrado amarelo no meio-fio, à direita da porta) e o "TÁXI" no chão
    for (let x = 76 * T; x < 92 * T; x += 6) R(g, x, L.PISTA[0] * T + 2, 3, 1, C.amarelo);
    R(g, 76 * T, L.PISTA[0] * T + 30, 16 * T, 1, C.amarelo);
    A.text(g, 'TAXI', 79 * T, L.PISTA[0] * T + 13, 2, C.amarelo);
    A.text(g, 'TAXI', 87 * T, L.PISTA[0] * T + 13, 2, C.amarelo);
    // avenida: bordas brancas, tracejados e a amarela dupla
    continua(L.AV[0] * T + 2, C.branco);
    continua(L.AV[1] * T - 3, C.branco);
    tracejado(L.AV[0] * T + 32, C.branco);
    tracejado(L.AV[0] * T + 96, C.branco);
    continua(P.amarela - 2, C.amarelo); continua(P.amarela + 1, C.amarelo);
    // a parada de ônibus (as duas) marcada no chão
    const onibus = (x0, x1, y) => { for (let x = x0; x < x1; x += 8) R(g, x, y, 4, 1, C.amarelo); A.text(g, 'ONIBUS', Math.round((x0 + x1) / 2 - 22), y + (y < P.amarela ? 6 : -11), 2, C.amarelo); };
    onibus(75 * T, 87 * T, L.AV[0] * T + 2);
    onibus(54 * T, 66 * T, L.AV[1] * T - 3);
    // linhas de parada (uma por pista, antes da faixa, do lado de quem chega)
    R(g, f1 + 8, L.PISTA[0] * T + 2, 3, 60, C.branco);              // pista de embarque: carros vêm da direita
    R(g, f1 + 8, L.AV[0] * T + 3, 3, 61, C.branco);                 // avenida, sentido esquerda: vêm da direita
    R(g, f0 - 11, P.amarela + 3, 3, 61, C.branco);                  // avenida, sentido direita: vêm da esquerda
    // a faixa de pedestres: listras compridas no sentido de quem atravessa
    for (const [a, b] of [[L.PISTA[0] * T + 2, L.PISTA[1] * T - 2], [L.AV[0] * T + 2, L.AV[1] * T - 2]]) {
      for (let x = f0 + 3; x < f1 - 3; x += 9) R(g, x, a, 5, b - a, C.branco);
      // um pouco de desgaste nas listras
      for (let i = 0; i < 60; i++) { const x = f0 + 3 + Math.floor(hash(i * 3 + a) * (f1 - f0 - 6)), y = a + Math.floor(hash(i * 7 + b) * (b - a)); R(g, x, y, 1, 1, C.asf); }
    }
    // a faixa passa pelo canteiro: piso de concreto com piso tátil amarelo nas pontas
    R(g, f0, L.CANT[0] * T, f1 - f0, (L.CANT[1] - L.CANT[0]) * T, C.ilha);
    for (const y of [L.CANT[0] * T + 1, L.CANT[1] * T - 5]) for (let x = f0 + 4; x < f1 - 4; x += 3) for (let k = 0; k < 4; k += 2) R(g, x, y + k, 1, 1, C.amarelo);
    // pátio: linhas amarelas das posições dos aviões e a linha vermelha de segurança junto à cerca
    for (const cx of [52, 72, 92]) { R(g, (cx - 8) * T, 8 * T, 16 * T, 2, C.patioL); R(g, cx * T - 1, 3 * T, 2, 10 * T, C.patioL); }
    R(g, 0, L.CERCA * T - 6, L.W * T, 2, '#c84a3a');
    // estacionamento: corredor e vagas
    const es = L.EST, ex0 = es.x0 * T, ex1 = es.x1 * T;
    for (let x = ex0 + 8; x < ex1 - 8; x += 40) R(g, x, 776 + L.DY * T - 16, 1, 32, C.branco);
    for (let x = ex0 + 4; x < ex1 - 4; x += 12) R(g, x, 744 + L.DY * T, 6, 1, C.branco);
    for (let k = 0; k < 2; k++) for (let x = ex0 + 8; x < ex1 - 8; x += 36) R(g, x, 800 + L.DY * T + k * 48, 1, 30, C.branco);
    // a seta de entrada e de saída pintadas
    seta(g, (L.ENTRA[0] + 1.5) * T, 705 + L.DY * T, 1); seta(g, (L.SAI[0] + 1.5) * T, 705 + L.DY * T, -1);
  }
  function seta(g, x, y, d) {
    R(g, x - 1, y - 8, 3, 16, C.branco);
    for (let k = 0; k < 4; k++) R(g, x - k, y + d * (8 + k) - (d < 0 ? 0 : 0) - (d > 0 ? 0 : 0), 2 * k + 3, 1, C.branco);
  }
  // os meios-fios: a borda clara da calçada (e da ilha, do canteiro) e a sombrinha no asfalto
  function meiosFios(g) {
    const W = L.W, H = L.H;
    const rua = (ch) => ch === 'ǎ' || ch === 'ǒ';
    const alto = (ch) => ch === 'ǐ' || ch === 'ǜ' || ch === 'ǩ' || ch === 'ǔ';
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
      const ch = ROWS[ty][tx];
      if (!rua(ch)) continue;
      const px = tx * T, py = ty * T;
      // o meio-fio do lado de cima (o asfalto encosta numa calçada ao norte): a face do meio-fio aparece
      if (alto(at(tx, ty - 1))) {
        if (ty === L.CT[1] && tx >= L.XA && tx < L.XB) {
          // o meio-fio da calçada do terminal: mais alto (face de 3 px e sombra); na rampa da faixa, rebaixado
          if (naRampa(tx)) { R(g, px, py, T, 1, CT_COR.rampaJ); R(g, px, py + 1, T, 1, 'rgba(20,16,30,0.18)'); }
          else { R(g, px, py, T, 3, C.guiaF); R(g, px, py, T, 1, '#b3a994'); R(g, px, py + 3, T, 3, 'rgba(20,16,30,0.3)'); }
        } else { R(g, px, py, T, 2, C.guiaF); R(g, px, py + 2, T, 2, 'rgba(20,16,30,0.28)'); }
      }
      // do lado de baixo: só a borda clara (o topo do meio-fio fica na calçada)
      if (alto(at(tx, ty + 1))) { R(g, px, py + T - 1, T, 1, C.guia); }
    }
    // a borda clara de cima das calçadas que encostam no asfalto ao sul
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
      const ch = ROWS[ty][tx];
      if (!alto(ch) || !rua(at(tx, ty + 1))) continue;
      if (ty === L.CT[1] - 1 && tx >= L.XA && tx < L.XB) {
        // a pedra do meio-fio (o topo, clara, com a quina) — menos na rampa
        if (!naRampa(tx)) { R(g, tx * T, ty * T + T - 3, T, 3, C.guia); R(g, tx * T, ty * T + T - 3, T, 1, '#fffaf0'); if (tx % 3 === 0) R(g, tx * T, ty * T + T - 3, 1, 3, C.guiaF); }
        continue;
      }
      R(g, tx * T, ty * T + T - 2, T, 2, ch === 'ǔ' ? '#b9b19f' : C.guia);
    }
    // a guia baixa do canteiro (grama) contra o asfalto e a da calçada contra a grama
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
      const ch = ROWS[ty][tx];
      if (ch !== 'ǐ' && ch !== 'ǖ' && ch !== 'ǜ') continue;
      if (at(tx, ty + 1) === 'ǔ') R(g, tx * T, ty * T + T - 1, T, 1, C.calcJ);
      if (at(tx + 1, ty) === 'ǔ') R(g, tx * T + T - 1, ty * T, 1, T, C.calcJ);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Sombras e luzes no chão (depois de saber onde está cada peça)       */
  /* ------------------------------------------------------------------ */
  // o sol: baixo, na frente da câmera; a sombra de um ponto na altura z cai em (x + SX·z, y + SY·z)
  const SOL = { SX: -0.42, SY: -1.05, a: 0.3 };
  // peças: { caixa: [x0, y0, x1, y1, z] } (uma caixa), { poste: [x, y, z, r] }, { copa: [x, y, z, r] } (árvore)
  function pintaSombras(c, pecas) {
    const m = DL.mk(c.width, c.height), g = m.getContext('2d');
    g.fillStyle = '#000';
    const p = (x, y, z) => [x + SOL.SX * z, y + SOL.SY * z];
    for (const s of pecas) {
      if (s.caixa) {
        const [x0, y0, x1, y1, z] = s.caixa;
        // a sombra de uma caixa: o casco convexo da base e do topo projetado
        const pts = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], p(x0, y0, z), p(x1, y0, z), p(x1, y1, z), p(x0, y1, z)];
        poligono(g, casco(pts));
      } else if (s.laje) {
        // uma laje no alto (teto de parada, cobertura do estacionamento): só a laje projetada no chão
        const [x0, y0, x1, y1, z] = s.laje, a = p(x0, y0, z), b = p(x1, y1, z);
        g.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
      } else if (s.poste) {
        const [x, y, z, r] = s.poste, q = p(x, y, z);
        g.beginPath(); g.moveTo(x - 1, y); g.lineTo(q[0] - 1, q[1]); g.lineTo(q[0] + 1, q[1]); g.lineTo(x + 1, y); g.fill();
        if (r) { g.beginPath(); g.ellipse(q[0], q[1], r, r * 0.6, 0, 0, Math.PI * 2); g.fill(); }
      } else if (s.copa) {
        const [x, y, z, r] = s.copa, q = p(x, y, z * 0.62);
        g.beginPath(); g.moveTo(x - 1.5, y); g.lineTo(q[0] - 1.5, q[1]); g.lineTo(q[0] + 1.5, q[1]); g.lineTo(x + 1.5, y); g.fill();
        // a copa: uma mancha irregular
        for (let i = 0; i < 7; i++) { const a = i * 0.9, rr = r * (0.55 + 0.25 * hash(i * 13 + x)); g.beginPath(); g.ellipse(q[0] + Math.cos(a) * r * 0.45, q[1] + Math.sin(a) * r * 0.35, rr, rr * 0.75, 0, 0, Math.PI * 2); g.fill(); }
      }
    }
    // tudo de uma vez, com a mesma força (sombras que se cruzam não somam)
    const gc = c.getContext('2d');
    gc.save(); gc.globalAlpha = SOL.a; gc.globalCompositeOperation = 'source-atop';
    // (cor da sombra do fim de tarde: azul-arroxeada)
    const tint = DL.mk(c.width, c.height), tg = tint.getContext('2d');
    tg.drawImage(m, 0, 0); tg.globalCompositeOperation = 'source-in'; tg.fillStyle = '#2a2140'; tg.fillRect(0, 0, c.width, c.height);
    gc.drawImage(tint, 0, 0);
    gc.restore();
  }
  function poligono(g, pts) { g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); g.fill(); }
  function casco(pts) {
    const s = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], hi = [];
    for (const q of s) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (let i = s.length - 1; i >= 0; i--) { const q = s[i]; while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
    return lo.slice(0, -1).concat(hi.slice(0, -1));
  }
  // poças de luz quente dos postes (acabaram de acender) — no chão, debaixo de tudo
  function pintaLuzes(c, luzes) {
    const g = c.getContext('2d');
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const [x, y, r, a] of luzes) {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,196,120,' + a + ')'); gr.addColorStop(0.6, 'rgba(255,170,90,' + (a * 0.35).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,160,80,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.restore();
  }

  /* ------------------------------------------------------------------ */
  /* Ferramentas (como em rua.js)                                         */
  /* ------------------------------------------------------------------ */
  // um sprite em espaço isométrico: fn desenha com K.box / K.poly como se fosse a cena
  function isoSpr(x0, y0, x1, y1, alt, pad, fn) {
    const X0 = Math.floor(x0 - y1) - pad, X1 = Math.ceil(x1 - y0) + pad, Y0 = Math.floor((x0 + y0) / 2 - alt) - pad, Y1 = Math.ceil((x1 + y1) / 2) + pad;
    const c = DL.mk(X1 - X0, Y1 - Y0), g = c.getContext('2d'), fsc = { S: 1, ox: X0, oy: Y0 };
    g.imageSmoothingEnabled = false; g.lineWidth = 1; g.lineJoin = 'round';
    const o = { c, g, fsc, X0, Y0, iso() { K.isoT(g, fsc); },
      // cola uma imagem plana numa parede: O = canto de cima (x, y, z) e U = para onde a imagem anda
      parede(img, O, U, alpha) { K.setMap(g, fsc, O, U, [0, 0, -1]); g.globalAlpha = alpha == null ? 1 : alpha; g.drawImage(img, 0, 0); g.globalAlpha = 1; K.isoT(g, fsc); },
      // uma imagem "de pé" virada para a câmera (árvore, pessoa): base no ponto (x, y, z)
      bill(img, x, y, z, ax) { g.drawImage(img, Math.round(IX(x, y) - (ax == null ? img.width / 2 : ax)), Math.round(IY(x, y, z || 0) - img.height)); },
    };
    K.isoT(g, fsc);
    fn(o, g);
    return o;
  }
  function plana(w, h, fn) { const c = DL.mk(w, h), g = c.getContext('2d'); g.imageSmoothingEnabled = false; fn(g); return c; }
  // texto com acentos (a fonte 5 × 7 do painel de passagens; tam 2 = a fonte 3 × 5)
  const letras = () => DL.MapaBrasil && DL.MapaBrasil.fonte;
  function escreve(g, s, x, y, cor, tam) { const F = letras(); if (F) return F.texto(g, s, x, y, cor, tam); A.text(g, s.toUpperCase(), x, y + (tam === 2 ? 0 : 1), 1, cor); return x + s.length * 4; }
  function largura(s, tam) { const F = letras(); return F ? F.largura(s, tam) : A.textW(s.toUpperCase(), 1); }
  // desenha um sprite pronto ({ c, X0, Y0 }) na cena
  const blit = (g, sc, s, dx, dy, dz) => { K.isoT(g, sc); g.drawImage(s.c, s.X0 + Math.round((dx || 0) - (dy || 0)), s.Y0 + Math.round(((dx || 0) + (dy || 0)) / 2 - (dz || 0))); };

  /* ------------------------------------------------------------------ */
  /* O terminal                                                           */
  /* ------------------------------------------------------------------ */
  const AZUL = '#1d2b4f', AZUL2 = '#26365e', BR = '#eef0f1', BR2 = '#d7dbe0', BR3 = '#b9bfc7';
  // uma fachada de vidro (imagem plana, z de cima para baixo): w de largura; portas = [{ u, w, placa }]
  function fachada(w, H, portas, letreiro) {
    return plana(w, H, (g) => {
      const z = (zz) => H - zz; // linha da imagem para a altura zz
      // a laje do topo (branca) e a faixa azul-escura com o letreiro
      R(g, 0, z(H), w, 4, BR); R(g, 0, z(H - 4), w, 1, BR3);
      R(g, 0, z(H - 5), w, 13, AZUL); R(g, 0, z(H - 5), w, 1, AZUL2); R(g, 0, z(H - 17), w, 1, '#141d36');
      // o andar de cima: vidro que reflete o céu do fim de tarde (laranja em cima, lilás embaixo)
      const v1 = z(H - 18), v2 = z(34);
      const ceu = ['#f0b07a', '#e59a6e', '#c98476', '#9c7b93', '#6f7099', '#4f5f86'];
      for (let y = v1; y < v2; y++) R(g, 0, y, w, 1, ceu[Math.min(ceu.length - 1, Math.floor((y - v1) / (v2 - v1) * ceu.length))]);
      // a laje do meio (branca)
      R(g, 0, z(34), w, 4, BR); R(g, 0, z(30) - 1, w, 1, BR3);
      // o térreo: vidro com o saguão aceso lá dentro (quente), pessoas e balcões em silhueta
      const t1 = z(30), t2 = z(3);
      for (let y = t1; y < t2; y++) R(g, 0, y, w, 1, y < t1 + 6 ? '#8a7f86' : y < t1 + 9 ? '#c9a47a' : '#eac692');
      for (let x = 6; x < w; x += 23) { const hh = 7 + Math.floor(hash(x) * 4); if (hash(x * 3) < 0.55) { R(g, x, t2 - hh, 3, hh, '#7a5a48'); R(g, x, t2 - hh - 3, 3, 3, '#5a3f33'); } }
      for (let x = 30; x < w; x += 140) R(g, x, t2 - 6, 40, 6, '#b9926a');
      // a base (rodapé cinza)
      R(g, 0, z(3), w, 3, '#8d8880');
      // os montantes do vidro (brancos) e os pilares a cada 80 px
      for (let x = 0; x < w; x += 20) { R(g, x, v1, 1, v2 - v1, '#e7d6c6'); R(g, x, t1, 1, t2 - t1, '#d9cbbb'); }
      for (let x = 0; x <= w; x += 80) { R(g, x - 1, z(H - 17), 4, z(3) - z(H - 17), BR); R(g, x + 2, z(H - 17), 1, z(3) - z(H - 17), BR3); }
      // reflexos diagonais no vidro de cima (o sol batendo)
      for (let x = 10; x < w; x += 57) for (let k = 0; k < v2 - v1; k++) { const px = x + k * 0.6; R(g, Math.round(px), v1 + k, 2, 1, 'rgba(255,236,200,0.35)'); }
      // as portas
      for (const p of portas) {
        const u = p.u, pw = p.w, top = z(24);
        R(g, u - 3, top - 2, pw + 6, z(3) - top + 2, BR);                       // o batente
        R(g, u, top, pw, z(3) - top, '#f6dcaa');                                // o vão aceso
        R(g, u + pw / 2 - 1, top, 2, z(3) - top, '#c8ccd2');                    // o meio das folhas
        R(g, u, top, pw, 1, '#a9adb4');
        if (p.placa) {
          // a placa por cima da porta: azul com o texto branco e o avião (subindo ou descendo)
          const tw = largura(p.placa, 1), bw = tw + 18, bx = Math.round(u + pw / 2 - bw / 2), by = z(33) + 1;
          R(g, bx - 1, by - 1, bw + 2, 13, BR); R(g, bx, by, bw, 11, p.cor || '#1f4fa0');
          escreve(g, p.placa, bx + 14, by + 2, '#ffffff', 1);
          aviaozinho(g, bx + 3, by + 3, p.sobe, '#ffffff');
        }
      }
      if (letreiro) {
        // AEROPORTO DE CONFINS em letras brancas grandes (2 px), centrado na faixa azul
        const s = 'AEROPORTO DE CONFINS', tw = A.textW(s, 2), x = Math.round(letreiro.u - tw / 2), y = z(H - 7) ;
        A.text(g, s, x + 1, y + 1, 2, '#0e1530');
        A.text(g, s, x, y, 2, '#ffffff');
      }
    });
  }
  // o pictograma do avião (9 × 6): sobe (embarque) ou desce (desembarque)
  function aviaozinho(g, x, y, sobe, cor) {
    const pts = sobe ? ['......#..', '.....##..', '########.', '..##.....', '.##......', '.........'] : ['.........', '.##......', '..##.....', '########.', '.....##..', '......#..'];
    pts.forEach((r, j) => { for (let i = 0; i < 9; i++) if (r[i] === '#') R(g, x + i, y + j, 1, 1, cor); });
  }
  function terminal() {
    const b = L.TERM, x0 = b.x0 * T, x1 = b.x1 * T, y0 = b.y0 * T, y1 = b.y1 * T, h = b.h;
    const sul = fachada(x1 - x0, h, [
      { u: P.porta - 16 - x0, w: 32, placa: 'Embarque', sobe: true, cor: '#1f4fa0' },
      { u: P.portaD - 16 - x0, w: 32, placa: 'Desembarque', sobe: false, cor: '#c9851e' },
    ], { u: P.porta - x0 });
    const leste = fachada(y1 - y0, h, [], null);
    return isoSpr(x0, y0, x1, y1, h + 14, 6, (o, g) => {
      // o telhado branco: placas, claraboias e as máquinas
      K.poly(g, [[x0, y0, h], [x1, y0, h], [x1, y1, h], [x0, y1, h]], '#e4e6e8');
      for (let x = x0 + 40; x < x1 - 40; x += 64) K.poly(g, [[x, y0 + 14, h + 0.2], [x + 36, y0 + 14, h + 0.2], [x + 36, y1 - 18, h + 0.2], [x, y1 - 18, h + 0.2]], '#d6dadf');
      for (let x = x0 + 50; x < x1 - 60; x += 128) { K.box(g, x, y0 + 30, x + 16, y1 - 34, h, h + 3, { s: '#9fb0c4', e: '#8597ad', t: '#b9c8d8' }); }
      for (const [mx, my] of [[x0 + 120, y0 + 20], [x0 + 300, y0 + 24], [x0 + 560, y0 + 18], [x0 + 760, y0 + 26], [x0 + 860, y0 + 60]]) {
        K.box(g, mx, my, mx + 22, my + 14, h, h + 8, { s: '#bfc4ca', e: '#a7adb5', t: '#d5d9de' });
        K.box(g, mx + 4, my + 3, mx + 18, my + 11, h + 8, h + 9, { t: '#8a9099' });
      }
      // a platibanda (a borda do telhado, um pouco mais alta) — só do lado que aparece
      K.box(g, x0, y1 - 3, x1, y1, h, h + 3, { s: BR, e: BR2, t: '#f7f8f9' });
      K.box(g, x1 - 3, y0, x1, y1, h, h + 3, { s: BR, e: BR2, t: '#f7f8f9' });
      // as paredes que aparecem: a frente (sul) e a lateral (leste)
      o.parede(sul, [x0, y1, h], [1, 0, 0]);
      o.parede(leste, [x1, y1, h], [0, -1, 0], 1);
      // a lateral um pouco mais escura (o sol vem da frente)
      K.poly(g, [[x1, y1, 0], [x1, y0, 0], [x1, y0, h], [x1, y1, h]], 'rgba(40,30,70,0.22)', false);
    });
  }
  // as duas torres brancas da ponta esquerda (com a passarela entre elas)
  function torres() {
    const [a, b] = L.TORRES, xa0 = a.x0 * T, xa1 = a.x1 * T, ya0 = a.y0 * T, ya1 = a.y1 * T, xb0 = b.x0 * T, xb1 = b.x1 * T, yb0 = b.y0 * T, yb1 = b.y1 * T, h = a.h;
    const torre = (o, g, X0, Y0, X1, Y1) => {
      K.box(g, X0, Y0, X1, Y1, 0, h, { s: '#f1f2f3', e: '#d3d7dc', t: '#fafafa' });
      // as janelas: frestas verticais escuras
      for (let k = 0; k < 3; k++) {
        const u = X0 + 7 + k * 11;
        for (let zz = 14; zz < h - 18; zz += 22) K.poly(g, [[u, Y1 + 0.05, zz], [u + 3, Y1 + 0.05, zz], [u + 3, Y1 + 0.05, zz + 14], [u, Y1 + 0.05, zz + 14]], '#3a4a66');
      }
      for (let k = 0; k < 3; k++) {
        const v = Y1 - 7 - k * 11;
        for (let zz = 14; zz < h - 18; zz += 22) K.poly(g, [[X1 + 0.05, v, zz], [X1 + 0.05, v - 3, zz], [X1 + 0.05, v - 3, zz + 14], [X1 + 0.05, v, zz + 14]], '#2e3c55');
      }
      // o topo: faixa azul e a borda
      K.box(g, X0, Y0, X1, Y1, h - 12, h - 4, { s: AZUL, e: '#16223f' });
      K.box(g, X0 - 1, Y0 - 1, X1 + 1, Y1 + 1, h, h + 3, { s: BR, e: BR2, t: '#ffffff' });
    };
    return isoSpr(xa0, ya0, xb1, yb1, h + 6, 6, (o, g) => {
      torre(o, g, xa0, ya0, xa1, ya1);
      // a passarela entre as duas (alta)
      K.box(g, xa1 - 4, ya1 - 14, xb0 + 4, yb0 + 12, 78, 90, { s: '#e4e7ea', e: '#c9ced4', t: '#f4f5f6' });
      K.poly(g, [[xa1, yb0 + 12.05, 81], [xb0, yb0 + 12.05, 81], [xb0, yb0 + 12.05, 87], [xa1, yb0 + 12.05, 87]], '#4a5a78');
      torre(o, g, xb0, yb0, xb1, yb1);
    });
  }
  // o anexo cinza à direita (mais baixo), com o portão de serviço
  function anexo() {
    const b = L.ANEXO, x0 = b.x0 * T, x1 = b.x1 * T, y0 = b.y0 * T, y1 = b.y1 * T, h = b.h;
    return isoSpr(x0, y0, x1, y1, h + 4, 4, (o, g) => {
      K.box(g, x0, y0, x1, y1, 0, h, { s: '#a9aeb5', e: '#8f959d', t: '#d3d6da' });
      for (let x = x0 + 6; x < x1; x += 8) K.line(g, [x, y1 + 0.05, 2], [x, y1 + 0.05, h - 6], '#9aa0a8');
      K.box(g, x0, y0, x1, y1, h - 6, h, { s: AZUL, e: '#16223f' });
      K.box(g, x0 + 30, y1 - 1, x0 + 62, y1 + 0.5, 0, 22, { s: '#6d737c' });
      for (let z = 3; z < 22; z += 3) K.line(g, [x0 + 30, y1 + 0.6, z], [x0 + 62, y1 + 0.6, z], '#5d636c');
      K.box(g, x0 - 1, y0 - 1, x1 + 1, y1 + 1, h, h + 2, { s: BR, e: BR2, t: '#eceef0' });
    });
  }
  // a porta principal (de correr): duas folhas que abrem para os lados (k de 0 a 1)
  function portaPrincipal(g, sc, k) {
    K.isoT(g, sc);
    const y = P.fachada + 0.6, x0 = P.porta - 16, x1 = P.porta + 16, ab = Math.round(14 * clamp(k, 0, 1));
    const folha = (a, b) => { if (b - a < 0.5) return; K.poly(g, [[a, y, 0], [b, y, 0], [b, y, 24], [a, y, 24]], 'rgba(160,200,225,0.55)'); K.line(g, [a, y, 0], [a, y, 24], '#c8ccd2'); K.line(g, [b, y, 0], [b, y, 24], '#c8ccd2'); };
    folha(x0, P.porta - ab); folha(P.porta + ab, x1);
    // o tapete na frente
    K.poly(g, [[x0 + 2, y + 1, 0.1], [x1 - 2, y + 1, 0.1], [x1 - 2, y + 9, 0.1], [x0 + 2, y + 9, 0.1]], '#4a4f5a');
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* A calçada do terminal                                                */
  /* ------------------------------------------------------------------ */
  // a cobertura de vidro (alta, transparente: não esconde quem está embaixo) — só o teto; as colunas à parte
  const COB = { x0: 44 * T, x1: 96 * T, y0: L.TERM.y1 * T, y1: L.CT_COB * T - 10, z: 46, colunas: [] };
  for (let x = COB.x0 + 40; x < COB.x1; x += 112) if (x < P.faixa[0] - 20 || x > P.faixa[1] + 20) COB.colunas.push(x);
  function cobertura() {
    const { x0, x1, y0, y1, z } = COB;
    return isoSpr(x0, y0, x1, y1, z + 8, 4, (o, g) => {
      // o vidro (transparente) em placas, com as vigas brancas
      K.poly(g, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], 'rgba(205,228,240,0.22)', false);
      for (let x = x0; x <= x1; x += 32) K.line(g, [x, y0, z], [x, y1, z], 'rgba(255,255,255,0.75)');
      K.line(g, [x0, (y0 + y1) / 2, z], [x1, (y0 + y1) / 2, z], 'rgba(255,255,255,0.6)');
      // a viga da frente (branca com o friso azul) e a da ponta
      K.box(g, x0, y1 - 3, x1, y1, z - 5, z + 1, { s: BR, e: BR2, t: '#f7f8f9' });
      K.poly(g, [[x0, y1 + 0.05, z - 3], [x1, y1 + 0.05, z - 3], [x1, y1 + 0.05, z - 2], [x0, y1 + 0.05, z - 2]], AZUL);
      K.box(g, x1 - 3, y0, x1, y1, z - 5, z + 1, { s: BR, e: BR2, t: '#f7f8f9' });
    });
  }
  function coluna() {
    return isoSpr(-3, -3, 3, 3, COB.z + 2, 2, (o, g) => { K.box(g, -2, -2, 2, 2, 0, COB.z - 4, { s: BR, e: BR2, t: BR }); K.box(g, -3, -3, 3, 3, 0, 2, { s: BR3, e: '#9aa0a8', t: BR2 }); });
  }
  // banco de metal (comprido, 2 tiles): encosto do lado da parede
  function banco(comp) {
    const L2 = (comp || 2) * T;
    return isoSpr(0, 0, L2, 10, 14, 2, (o, g) => {
      for (const x of [3, L2 - 5]) K.box(g, x, 2, x + 2, 9, 0, 6, { s: '#5d636c', e: '#4a4f57', t: '#6d737c' });
      K.box(g, 1, 2, L2 - 1, 9, 6, 7.5, { s: '#7d8590', e: '#646b75', t: '#a9b0b9' });
      K.box(g, 1, 1, L2 - 1, 2.5, 7.5, 13, { s: '#8a929d', e: '#6d747e', t: '#b4bbc4' });
    });
  }
  function lixeira() {
    return isoSpr(-4, -4, 4, 4, 16, 2, (o, g) => {
      K.box(g, -3.5, -3.5, 3.5, 3.5, 0, 12, { s: '#3f7a4e', e: '#326240', t: '#2a2e35' });
      K.box(g, -4, -4, 4, 4, 12, 14, { s: '#c8ccd2', e: '#a9adb4', t: '#dfe2e6' });
      K.poly(g, [[-2, 4.05, 6], [2, 4.05, 6], [2, 4.05, 9], [-2, 4.05, 9]], '#e8ecef');
    });
  }
  // a fileira de carrinhos de bagagem encaixados
  function carrinhos(n) {
    const W2 = n * 5 + 14;
    return isoSpr(0, 0, W2, 12, 18, 2, (o, g) => {
      for (let i = n - 1; i >= 0; i--) {
        const x = 4 + i * 5;
        K.box(g, x, 2, x + 12, 10, 3, 4, { s: '#9aa3b0', e: '#7d8590', t: '#c8ccd2' });
        K.line(g, [x + 12, 2, 4], [x + 13, 2, 15], '#c8ccd2'); K.line(g, [x + 12, 10, 4], [x + 13, 10, 15], '#c8ccd2');
        K.line(g, [x + 13, 2, 15], [x + 13, 10, 15], '#1f4fa0', 1.5);
        for (const [a, b] of [[x + 1, 2], [x + 11, 2], [x + 1, 10], [x + 11, 10]]) K.box(g, a - 0.8, b - 0.8, a + 0.8, b + 0.8, 0, 2, { s: '#202329', e: '#16181d', t: '#2e3239' });
      }
    });
  }
  // vaso com uma palmeirinha (junto à fachada)
  function vaso(seed) {
    const s = isoSpr(-8, -8, 8, 8, 12, 2, (o, g) => { K.box(g, -7, -7, 7, 7, 0, 9, { s: '#d8d2c6', e: '#bdb6a8', t: '#efeae1' }); K.poly(g, [[-6, -6, 9.1], [6, -6, 9.1], [6, 6, 9.1], [-6, 6, 9.1]], '#5a4632'); });
    const pl = DL.Pecas && DL.Pecas.palmeira ? DL.Pecas.palmeira(seed, 18, 0.55) : null;
    return { s, pl };
  }

  /* ------------------------------------------------------------------ */
  /* Postes, placas, paradas de ônibus                                    */
  /* ------------------------------------------------------------------ */
  // poste: braço para um lado (lado = −1 para o norte, +1 para o sul) ou dois braços (lado = 0)
  function poste(lado, alto) {
    const h = alto || 58;
    return isoSpr(-14, -16, 14, 16, h + 6, 4, (o, g) => {
      K.box(g, -2, -2, 2, 2, 0, 3, { s: '#5d636c', e: '#4a4f57', t: '#6d737c' });
      K.box(g, -1, -1, 1, 1, 0, h, { s: '#8a919b', e: '#6d747e', t: '#a9b0b9' });
      const braco = (s) => {
        K.box(g, -1, s > 0 ? 0 : -11, 1, s > 0 ? 11 : 0, h - 2, h, { s: '#8a919b', e: '#6d747e', t: '#a9b0b9' });
        const y = s * 11;
        K.box(g, -2.5, y - 2.5, 2.5, y + 2.5, h - 4, h - 1, { s: '#5d636c', e: '#4a4f57', t: '#7d8590' });
        K.poly(g, [[-2, y - 2, h - 4.05], [2, y - 2, h - 4.05], [2, y + 2, h - 4.05], [-2, y + 2, h - 4.05]], '#ffe6a8'); // a lâmpada (acesa)
      };
      if (lado <= 0) braco(-1);
      if (lado >= 0) braco(1);
    });
  }
  // uma placa de rua (azul, branca ou verde) num poste, virada para a rua (sul): linhas de texto
  function placa(linhas, cor, alto, letra) {
    const tam = 1, lh = 9, w = Math.max(...linhas.map((s) => largura(s, tam))) + 10 + (letra ? 12 : 0), hh = linhas.length * lh + 5, z0 = alto || 34;
    const img = plana(w, hh, (g) => {
      R(g, 0, 0, w, hh, '#f4f6fa'); R(g, 1, 1, w - 2, hh - 2, cor);
      let x = 5;
      if (letra) { R(g, 4, 3, 10, hh - 6, '#ffffff'); escreve(g, letra, 7, Math.round(hh / 2 - 3), cor, 1); x = 18; }
      linhas.forEach((s, i) => escreve(g, s, x, 3 + i * lh, '#ffffff', tam));
    });
    return isoSpr(-2, -2, w + 2, 2, z0 + 4, 2, (o, g) => {
      K.box(g, 3, -1, 5, 1, 0, z0 - hh, { s: '#9aa3b0', e: '#7d8590', t: '#c8ccd2' });
      K.box(g, w - 5, -1, w - 3, 1, 0, z0 - hh, { s: '#9aa3b0', e: '#7d8590', t: '#c8ccd2' });
      o.parede(img, [0, 0.6, z0], [1, 0, 0]);
      K.box(g, 0, -0.6, w, 0.6, z0 - hh, z0, { e: '#8a919b', t: '#c8ccd2' });
    });
  }
  // a parada de ônibus coberta: teto, fundo de vidro com o cartaz e o banco; aberta = lado da rua (−1 norte, +1 sul)
  function parada(aberta) {
    const w = 72, d = 18, h = 30;
    return isoSpr(0, 0, w, d, h + 4, 3, (o, g) => {
      const fundo = aberta > 0 ? 1 : d - 1;      // o vidro do fundo fica do lado da calçada
      for (const x of [2, w - 4]) K.box(g, x, 1, x + 2, d - 1, 0, h, { s: '#7d8590', e: '#5d636c', t: '#9aa3b0' });
      K.box(g, 2, fundo - 0.5, w - 2, fundo + 0.5, 3, h - 2, { s: 'rgba(175,210,230,0.35)', e: 'rgba(150,190,215,0.35)', t: '#c8ccd2' });
      // o cartaz (no vidro do fundo)
      K.box(g, w - 26, fundo - 0.6, w - 8, fundo + 0.6, 6, 24, { s: '#e86a2a', e: '#b9521f', t: '#c8ccd2' });
      K.poly(g, [[w - 24, fundo + 0.7, 20], [w - 10, fundo + 0.7, 20], [w - 10, fundo + 0.7, 12], [w - 24, fundo + 0.7, 12]], '#ffd58a');
      // o banco
      const by = aberta > 0 ? 3 : d - 9;
      K.box(g, 8, by, w - 30, by + 6, 6, 7.5, { s: '#8a6442', e: '#6b4a30', t: '#a57a52' });
      for (const x of [10, w - 33]) K.box(g, x, by + 1, x + 1.5, by + 5, 0, 6, { s: '#3a3f4a', e: '#2a2e35' });
      // o teto
      K.box(g, 0, 0, w, d, h, h + 2.5, { s: '#5d6573', e: '#4a515d', t: '#9aa3b0' });
      K.poly(g, [[0, d + 0.05, h + 0.6], [w, d + 0.05, h + 0.6], [w, d + 0.05, h + 1.6], [0, d + 0.05, h + 1.6]], '#1f4fa0');
    });
  }
  // o canteiro da calçada do terminal: caixa baixa de granito com terra, um arbusto redondo e flores
  function canteiro(w, seed) {
    const d = 10;
    return isoSpr(0, 0, w, d, 22, 2, (o, g) => {
      K.box(g, 0, 0, w, d, 0, 6, { s: '#cfc7b8', e: '#b3aa98', t: '#e6e0d4' });
      K.poly(g, [[1.5, 1.5, 6.05], [w - 1.5, 1.5, 6.05], [w - 1.5, d - 1.5, 6.05], [1.5, d - 1.5, 6.05]], '#5a4632');
      // os arbustos (bolas de folha, com a luz da tarde de um lado)
      const n = Math.max(1, Math.round(w / 14));
      for (let i = 0; i < n; i++) {
        const cx = (w / n) * (i + 0.5), cy = d / 2, r = 4.2 + hash(seed + i * 7) * 1.2;
        K.box(g, cx - r, cy - r * 0.8, cx + r, cy + r * 0.8, 6, 6 + r * 2.2, { s: '#4f7f34', e: '#3f6a2a', t: '#6ea34a' });
        K.box(g, cx - r * 0.6, cy - r * 0.5, cx + r * 0.6, cy + r * 0.5, 6 + r * 2.2, 7.5 + r * 2.4, { s: '#5e9440', e: '#4f7f34', t: '#7db556' });
      }
      // flores na frente
      for (let i = 0; i < w / 3; i++) {
        const x = 2 + hash(i * 3 + seed) * (w - 4), y = d - 3 + hash(i * 5 + seed) * 1.5, c = ['#f2c14e', '#e86a5a', '#ffffff', '#ff7ab8'][Math.floor(hash(i + seed * 3) * 4)];
        K.box(g, x - 0.8, y - 0.8, x + 0.8, y + 0.8, 6, 8, { s: '#3f7a3a', e: '#356a30', t: c });
      }
    });
  }
  // a placa de travessia de pedestres (o bonequinho andando no quadrado azul, numa haste)
  function placaPedestre() {
    const img = plana(14, 14, (g) => {
      R(g, 0, 0, 14, 14, '#f4f6fa'); R(g, 1, 1, 12, 12, '#1f4fa0');
      // o triângulo branco e o bonequinho preto
      for (let y = 0; y < 9; y++) { const w = Math.round(y * 1.1) + 1; R(g, 7 - Math.floor(w / 2), 3 + y, w, 1, '#ffffff'); }
      R(g, 7, 5, 1, 1, '#16181d'); R(g, 6, 7, 2, 3, '#16181d'); R(g, 5, 10, 1, 2, '#16181d'); R(g, 8, 10, 1, 2, '#16181d'); R(g, 8, 8, 1, 1, '#16181d'); R(g, 5, 8, 1, 1, '#16181d');
    });
    return isoSpr(-2, -2, 16, 2, 44, 2, (o, g) => { K.box(g, 6, -1, 8, 1, 0, 30, { s: '#9aa3b0', e: '#7d8590' }); o.parede(img, [0, 0.6, 44], [1, 0, 0]); });
  }
  // a placa de ponto de ônibus (o "P" azul numa haste)
  function placaOnibus() {
    const img = plana(14, 22, (g) => { R(g, 0, 0, 14, 22, '#f4f6fa'); R(g, 1, 1, 12, 20, '#1f4fa0'); escreve(g, 'P', 5, 3, '#ffffff', 1); R(g, 3, 12, 8, 6, '#ffffff'); R(g, 4, 13, 6, 3, '#1f4fa0'); R(g, 4, 17, 1, 1, '#1f4fa0'); R(g, 9, 17, 1, 1, '#1f4fa0'); });
    return isoSpr(-2, -2, 16, 2, 44, 2, (o, g) => { K.box(g, 6, -1, 8, 1, 0, 30, { s: '#9aa3b0', e: '#7d8590' }); o.parede(img, [0, 0.6, 44], [1, 0, 0]); });
  }

  /* ------------------------------------------------------------------ */
  /* A praça e o verde                                                    */
  /* ------------------------------------------------------------------ */
  // o tom do fim de tarde nas árvores: um pouco de laranja por cima
  const QUENTE = new Map();
  function quente(img, a) {
    let c = QUENTE.get(img);
    if (c) return c;
    c = DL.mk(img.width, img.height);
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,150,70,' + (a || 0.12) + ')'; g.fillRect(0, 0, c.width, c.height);
    QUENTE.set(img, c);
    return c;
  }
  const arvore = (seed, H) => quente(DL.Pecas.arvoreG(seed, H));
  // a mata das bordas: um sprite grande com muitas árvores (atrás para a frente)
  function mata(x0, y0, x1, y1, densidade, seed) {
    const pts = [];
    for (let y = y0 + 6; y < y1; y += 13) for (let x = x0 + 6; x < x1; x += 14) {
      const k = hash(x * 3 + y * 7 + seed);
      if (k > densidade) continue;
      pts.push([x + (hash(x + y * 5 + seed) - 0.5) * 10, y + (hash(x * 9 + y + seed) - 0.5) * 8, 30 + Math.floor(hash(x * 11 + y * 13 + seed) * 26), Math.floor(hash(x * 5 + y * 3) * 997)]);
    }
    pts.sort((a, b) => a[0] + a[1] - b[0] - b[1]);
    return { s: isoSpr(x0, y0, x1, y1, 64, 30, (o, g) => { for (const [x, y, H, sd] of pts) o.bill(arvore(sd, H), x, y, 0); }), pts };
  }
  // a fonte da praça: bacia de pedra redonda, a água e o jato no meio
  function fonte() {
    const cx = FONTE.x * T, cy = FONTE.y * T, r = FONTE.r * T;
    return isoSpr(cx - r - 4, cy - r - 4, cx + r + 4, cy + r + 4, 30, 4, (o, g) => {
      const n = 28, anel = (rr, z) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * rr, cy + Math.sin((i / n) * Math.PI * 2) * rr, z]);
      // a borda de fora (as faces que aparecem)
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, nx = Math.cos((a0 + a1) / 2), ny = Math.sin((a0 + a1) / 2);
        if (nx + ny < -0.2) continue;
        const p0 = [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r], p1 = [cx + Math.cos(a1) * r, cy + Math.sin(a1) * r];
        K.poly(g, [[p0[0], p0[1], 0], [p1[0], p1[1], 0], [p1[0], p1[1], 7], [p0[0], p0[1], 7]], nx > ny ? '#cbbd9f' : '#d9cdb2');
      }
      K.poly(g, anel(r, 7), '#e6dcc6');
      K.poly(g, anel(r - 3, 7.05), '#3f8fb0');
      K.poly(g, anel(r - 6, 7.1), '#4aa0c0');
      // o pedestal e a taça do meio
      K.box(g, cx - 3, cy - 3, cx + 3, cy + 3, 7, 14, { s: '#d9cdb2', e: '#c2b394', t: '#e6dcc6' });
      K.poly(g, anel(8, 14), '#e6dcc6');
      K.poly(g, anel(6.5, 14.1), '#58b0d0');
    });
  }
  // a água da fonte: o jato subindo e caindo (pingos claros), por cima do sprite
  function aguaFonte(g, sc, t) {
    K.isoT(g, sc);
    const cx = FONTE.x * T, cy = FONTE.y * T, X = IX(cx, cy), Y = IY(cx, cy, 14);
    g.fillStyle = 'rgba(220,240,255,0.85)';
    for (let i = 0; i < 26; i++) {
      const f = (t * 0.9 + i / 26) % 1, a = i * 2.39996, r = f * 9, z = 4 + 22 * f - 28 * f * f;
      g.fillRect(Math.round(X + Math.cos(a) * r - Math.sin(a) * r * 0.2), Math.round(Y - z * 1.2 + Math.sin(a) * r * 0.5), 1, 1);
    }
    g.fillStyle = 'rgba(235,248,255,0.7)'; g.fillRect(Math.round(X), Math.round(Y - 22), 1, 18);
    // os anéis na bacia
    const k = (t * 0.6) % 1, rr = FONTE.r * T - 8;
    g.strokeStyle = 'rgba(230,245,255,' + (0.5 * (1 - k)).toFixed(2) + ')'; g.lineWidth = 1;
    g.beginPath(); g.ellipse(IX(cx, cy), IY(cx, cy, 7), rr * k * 1.41, rr * k * 0.71, 0, 0, Math.PI * 2); g.stroke();
    return null;
  }
  // banco de praça (madeira, pés de ferro)
  function bancoPraca() {
    return isoSpr(0, 0, 26, 9, 14, 2, (o, g) => {
      for (const x of [3, 21]) K.box(g, x, 1, x + 2, 8, 0, 6, { s: '#2f3238', e: '#24272c' });
      K.box(g, 1, 2, 25, 8, 6, 7.5, { s: '#9a6a3e', e: '#7a5230', t: '#b98250' });
      K.box(g, 1, 0.5, 25, 2, 7.5, 13, { s: '#8a5e36', e: '#6b4628', t: '#a8744a' });
    });
  }
  // canteiro de flores (borda de pedra e flores)
  function flores(w, d, seed) {
    return isoSpr(0, 0, w, d, 10, 2, (o, g) => {
      K.box(g, 0, 0, w, d, 0, 4, { s: '#d9cdb2', e: '#c2b394', t: '#5a4632' });
      for (let i = 0; i < w * d / 10; i++) {
        const x = 2 + hash(i * 3 + seed) * (w - 4), y = 2 + hash(i * 7 + seed) * (d - 4), c = ['#f2c14e', '#e86a5a', '#ffffff', '#c4b5fd', '#ff7ab8'][Math.floor(hash(i + seed) * 5)];
        K.box(g, x - 1.2, y - 1.2, x + 1.2, y + 1.2, 4, 6.5, { s: '#3f7a3a', e: '#356a30', t: c });
      }
    });
  }
  // a cerca do pátio (alambrado com postes), um trecho de x0 a x1
  function cerca(x0, x1) {
    const y = L.CERCA * T + 8, h = 24;
    return isoSpr(x0, y - 2, x1, y + 2, h + 4, 2, (o, g) => {
      K.poly(g, [[x0, y, 0], [x1, y, 0], [x1, y, h], [x0, y, h]], 'rgba(150,160,170,0.28)', false);
      for (let x = x0; x < x1; x += 4) K.line(g, [x, y, 0], [x + 4, y, h], 'rgba(120,130,140,0.35)');
      for (let x = x0; x <= x1; x += 32) K.box(g, x - 1, y - 1, x + 1, y + 1, 0, h + 2, { s: '#8a919b', e: '#6d747e', t: '#a9b0b9' });
      K.line(g, [x0, y, h], [x1, y, h], '#9aa3b0', 1.2);
      K.line(g, [x0, y, h + 2], [x1, y, h + 2], '#b9bfc7', 0.8);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Os aviões do pátio (o modelo do jogo, menor) e as pontes de embarque  */
  /* ------------------------------------------------------------------ */
  const AVIAO_K = 0.5;
  function aviaoParado(cx, cy, pintura) {
    const M = DL.AviaoModelo;
    const s = M.iso({ rumo: 'E', trem: 1, centro: [cx, cy, 0], k: AVIAO_K, pintura }), sb = M.sombra({ rumo: 'E', trem: 1, centro: [cx, cy, 0], k: AVIAO_K });
    // a ponte de embarque: da parede de trás do terminal até a porta da frente do avião (lado esquerdo, virado para cá)
    const px = cx + 141 * AVIAO_K, y0 = cy + 12, y1 = L.TERM.y0 * T;
    const ponte = isoSpr(px - 8, y0, px + 8, y1, 34, 4, (o, g) => {
      K.box(g, px - 2, (y0 + y1) / 2 - 2, px + 2, (y0 + y1) / 2 + 2, 0, 12, { s: '#6d747e', e: '#5d636c' });
      K.box(g, px - 5, (y0 + y1) / 2 - 4, px + 5, (y0 + y1) / 2 + 4, 0, 3, { s: '#3a3f47', e: '#2a2e35', t: '#4a4f57' });
      K.box(g, px - 6, y0, px + 6, y1, 14, 28, { s: '#d9dde2', e: '#b9bfc7', t: '#eceef0' });
      for (let y = y0 + 6; y < y1; y += 10) K.line(g, [px + 6.05, y, 15], [px + 6.05, y, 27], '#aab1bb');
      K.box(g, px - 7, y0 - 4, px + 7, y0 + 4, 13, 29, { s: '#cfd4da', e: '#aeb5be', t: '#e4e7ea' });
    });
    return { s, sb, ponte };
  }

  /* ------------------------------------------------------------------ */
  /* O estacionamento                                                     */
  /* ------------------------------------------------------------------ */
  const CORES_CARRO = ['#c8262e', '#eceff3', '#2a3a5a', '#8a8f98', '#1f2328', '#3f6fae', '#d8d3c6', '#5a6a3a', '#b8b0a0', '#6a2a3a'];
  // uma fileira de vagas com a cobertura cinza (os carros parados vão juntos, debaixo dela)
  function coberturaVagas(x0, x1, y0, seed) {
    const d = 34, h = 26, Lg = DL.Lago && DL.Lago.L;
    return isoSpr(x0, y0, x1, y0 + d, h + 6, 30, (o, g) => {
      // os carros (de frente para o sul, alguns lugares vazios)
      for (let x = x0 + 18, i = 0; x < x1 - 14; x += 36, i++) {
        if (hash(i * 7 + seed) < 0.22 || !Lg) continue;
        Lg.drawCarAt(g, x, y0 + d / 2, Math.PI / 2, CORES_CARRO[Math.floor(hash(i * 13 + seed) * CORES_CARRO.length)], { tipo: Math.floor(hash(i * 5 + seed) * 3) });
      }
      // os pilares e o teto de chapa cinza (levemente inclinado)
      for (let x = x0 + 4; x < x1; x += 72) K.box(g, x, y0 + d - 3, x + 2, y0 + d - 1, 0, h, { s: '#8a919b', e: '#6d747e' });
      K.poly(g, [[x0, y0 - 2, h + 3], [x1, y0 - 2, h + 3], [x1, y0 + d + 2, h], [x0, y0 + d + 2, h]], '#9aa1aa');
      for (let x = x0; x < x1; x += 6) K.line(g, [x, y0 - 2, h + 3], [x, y0 + d + 2, h], '#8a919b', 0.8);
      K.poly(g, [[x0, y0 + d + 2, h], [x1, y0 + d + 2, h], [x1, y0 + d + 2, h - 2], [x0, y0 + d + 2, h - 2]], '#6d747e');
      K.poly(g, [[x1, y0 - 2, h + 3], [x1, y0 + d + 2, h], [x1, y0 + d + 2, h - 2], [x1, y0 - 2, h + 1]], '#7d848e');
    });
  }
  // a guarita com a cancela (aberta: k de 0 a 1)
  function guarita() {
    return isoSpr(-12, -10, 12, 10, 34, 4, (o, g) => {
      K.box(g, -10, -8, 10, 8, 0, 24, { s: '#e4e6e8', e: '#c9ced4', t: '#f4f5f6' });
      K.poly(g, [[-7, 8.05, 9], [7, 8.05, 9], [7, 8.05, 19], [-7, 8.05, 19]], '#3a5a7a');
      K.box(g, -12, -10, 12, 10, 24, 27, { s: AZUL, e: '#16223f', t: '#c8ccd2' });
    });
  }
  function cancela(g, sc, x, y, k, lado) {
    K.isoT(g, sc);
    K.box(g, x - 2, y - 2, x + 2, y + 2, 0, 12, { s: '#f2c14e', e: '#c9982a', t: '#2a2e35' });
    const a = clamp(k, 0, 1) * Math.PI / 2, L2 = 40, ex = x + lado * Math.cos(a) * L2, ez = 11 + Math.sin(a) * L2;
    for (let i = 0; i < 8; i++) { const f0 = i / 8, f1 = (i + 1) / 8; K.line(g, [x + (ex - x) * f0, y, 11 + (ez - 11) * f0], [x + (ex - x) * f1, y, 11 + (ez - 11) * f1], i % 2 ? '#e84a3a' : '#ffffff', 2); }
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* Os veículos                                                          */
  /* ------------------------------------------------------------------ */
  // carro (sedã, hatch, SUV; tipo 5 = táxi branco com a placa no teto) virado para o ângulo ang (16 direções)
  const CARROS = new Map();
  function carro(tipo, cor, i16) {
    const k = tipo + '|' + cor + '|' + i16;
    let s = CARROS.get(k);
    if (s) return s;
    const ang = (i16 / 16) * Math.PI * 2, Lg = DL.Lago && DL.Lago.L, taxi = tipo === 5;
    s = isoSpr(-36, -36, 36, 36, 34, 4, (o, g) => {
      if (Lg) Lg.drawCarAt(g, 0, 0, ang, taxi ? '#f1f1ee' : cor, { tipo: taxi ? 0 : tipo });
      if (taxi) {
        const ca = Math.cos(ang), sa = Math.sin(ang), p = (u, v, z) => [u * ca - v * sa, u * sa + v * ca, z];
        const q = [p(-8, -4, 23.2), p(-1, -4, 23.2), p(-1, 4, 23.2), p(-8, 4, 23.2)];
        K.poly(g, q, '#f2c14e');
        K.poly(g, q.map((v) => [v[0], v[1], v[2] + 3]), '#ffd76a');
        K.line(g, p(-4.5, -4, 26.3), p(-4.5, 4, 26.3), '#2a2e35');
      }
    });
    CARROS.set(k, s);
    return s;
  }
  // o ônibus (só anda no eixo x): d = +1 para a direita da tela, −1 para a esquerda
  const ONIBUS = {};
  function onibus(d, cor) {
    const k = d + cor;
    if (ONIBUS[k]) return ONIBUS[k];
    const Lb = 74, Wb = 15, h = 36;
    return (ONIBUS[k] = isoSpr(-Lb - 4, -Wb - 4, Lb + 4, Wb + 4, h + 4, 4, (o, g) => {
      K.poly(g, [[-Lb + 1, -Wb + 1, 0], [Lb + 1, -Wb + 1, 0], [Lb + 1, Wb + 2, 0], [-Lb + 1, Wb + 2, 0]], 'rgba(0,0,0,0.3)', false);
      for (const u of [-Lb + 18, Lb - 22]) for (const v of [-Wb + 1, Wb - 1]) K.box(g, u - 5, v - 1, u + 5, v + 1, 0, 9, { s: '#16181d', e: '#16181d', t: '#2a2e35' });
      K.box(g, -Lb, -Wb, Lb, Wb, 4, h, { s: cor, e: shade(cor, -0.25), t: '#e4e6e8' });
      // as janelas (dos dois lados que podem aparecer: o sul e a ponta)
      K.poly(g, [[-Lb + 6, Wb + 0.05, 18], [Lb - 14, Wb + 0.05, 18], [Lb - 14, Wb + 0.05, 31], [-Lb + 6, Wb + 0.05, 31]], '#23314a');
      for (let u = -Lb + 6; u < Lb - 14; u += 14) K.line(g, [u, Wb + 0.1, 18], [u, Wb + 0.1, 31], shade(cor, -0.1));
      K.poly(g, [[-Lb + 6, Wb + 0.1, 28], [Lb - 14, Wb + 0.1, 28], [Lb - 14, Wb + 0.1, 30], [-Lb + 6, Wb + 0.1, 30]], 'rgba(170,200,230,0.35)');
      // a faixa colorida, a porta e a ponta da frente (o para-brisa e o letreiro)
      K.poly(g, [[-Lb, Wb + 0.05, 9], [Lb, Wb + 0.05, 9], [Lb, Wb + 0.05, 13], [-Lb, Wb + 0.05, 13]], '#f2c14e');
      const fr = d > 0 ? Lb : -Lb;
      if (d > 0) {
        K.poly(g, [[fr + 0.05, -Wb + 2, 14], [fr + 0.05, Wb - 2, 14], [fr + 0.05, Wb - 2, 32], [fr + 0.05, -Wb + 2, 32]], '#2a3a55');
        K.poly(g, [[fr + 0.1, -Wb + 3, 32.5], [fr + 0.1, Wb - 3, 32.5], [fr + 0.1, Wb - 3, 35], [fr + 0.1, -Wb + 3, 35]], '#ff9a3a');
        for (const v of [-Wb + 3, Wb - 6]) K.poly(g, [[fr + 0.1, v, 7], [fr + 0.1, v + 3, 7], [fr + 0.1, v + 3, 9], [fr + 0.1, v, 9]], '#fff1b0');
      } else {
        K.poly(g, [[Lb + 0.05, -Wb + 2, 20], [Lb + 0.05, Wb - 2, 20], [Lb + 0.05, Wb - 2, 30], [Lb + 0.05, -Wb + 2, 30]], '#23314a');
        for (const v of [-Wb + 3, Wb - 6]) K.poly(g, [[Lb + 0.1, v, 8], [Lb + 0.1, v + 3, 8], [Lb + 0.1, v + 3, 11], [Lb + 0.1, v, 11]], '#c8262e');
      }
      const pu = d > 0 ? Lb - 30 : -Lb + 14; // a porta (na frente, do lado direito do motorista: o sul quando vai para a direita)
      if (d > 0) K.poly(g, [[pu, Wb + 0.15, 4], [pu + 12, Wb + 0.15, 4], [pu + 12, Wb + 0.15, 31], [pu, Wb + 0.15, 31]], '#3a4a66');
      K.poly(g, [[-Lb + 4, -Wb + 3, h + 0.1], [Lb - 4, -Wb + 3, h + 0.1], [Lb - 4, Wb - 3, h + 0.1], [-Lb + 4, Wb - 3, h + 0.1]], '#c8ccd2');
    }));
  }

  /* ------------------------------------------------------------------ */
  /* Pessoas: a mala de rodinhas (como no saguão)                         */
  /* ------------------------------------------------------------------ */
  const MALAS = {};
  function mala(cor) {
    if (MALAS[cor]) return MALAS[cor];
    return (MALAS[cor] = isoSpr(-4, -3, 4, 3, 22, 2, (o, g) => {
      K.box(g, -3, -2, 3, 2, 1, 13, { s: cor, e: shade(cor, -0.22), t: shade(cor, 0.18) });
      K.line(g, [-3, 2.05, 7], [3, 2.05, 7], shade(cor, -0.3));
      K.box(g, -2.5, -1.8, -1.5, -0.8, 0, 1, { s: '#16181d', e: '#16181d', t: '#16181d' });
      K.box(g, 1.5, -1.8, 2.5, -0.8, 0, 1, { s: '#16181d', e: '#16181d', t: '#16181d' });
      K.line(g, [-1.5, 0, 13], [-1.5, 0, 19], '#9aa3b0'); K.line(g, [1.5, 0, 13], [1.5, 0, 19], '#9aa3b0');
      K.line(g, [-1.5, 0, 19], [1.5, 0, 19], '#3a3f47');
    }));
  }

  /* ------------------------------------------------------------------ */
  /* Além das bordas do mapa (só aparece nos cantos da tela): as ruas     */
  /* continuam, a mata fecha tudo e, lá atrás do pátio, a pista de pouso   */
  /* (onde o avião decola). Pintado no chão, debaixo de tudo: nunca vazio. */
  /* ------------------------------------------------------------------ */
  const FORA = { pistaY: [-104, -48], copaY: -140, padX: 1100, padT: 460, padB: 520 };
  FORA.pistaMeio = (FORA.pistaY[0] + FORA.pistaY[1]) / 2;
  // a copa das árvores vista de cima: manchas verdes com luz quente de um lado (64 × 64, repete)
  function copaTile() {
    return plana(64, 64, (g) => {
      R(g, 0, 0, 64, 64, '#2f5220');
      for (let i = 0; i < 46; i++) {
        const x = hash(i * 3 + 1) * 64, y = hash(i * 7 + 2) * 64, r = 4 + hash(i * 11 + 3) * 6;
        for (const [ox, oy] of [[0, 0], [-64, 0], [64, 0], [0, -64], [0, 64]]) {
          const cx = x + ox, cy = y + oy;
          g.fillStyle = '#3d6427'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
          g.fillStyle = hash(i * 5) < 0.5 ? '#4f7f34' : '#467530'; g.beginPath(); g.arc(cx - r * 0.25, cy - r * 0.25, r * 0.72, 0, Math.PI * 2); g.fill();
          g.fillStyle = 'rgba(214,170,90,0.22)'; g.beginPath(); g.arc(cx - r * 0.4, cy - r * 0.45, r * 0.35, 0, Math.PI * 2); g.fill();
        }
      }
      // (sem serrilhado: pixels cheios)
      const d = g.getImageData(0, 0, 64, 64), a = d.data;
      for (let k = 3; k < a.length; k += 4) a[k] = 255;
      g.putImageData(d, 0, 0);
    });
  }
  // a faixa de cima (y < 0), de baixo para cima: pátio, grama, a pista de pouso, grama e a mata (48 px de largura, repete)
  function topoTile() {
    const H = FORA.padT, y0 = -H;
    return plana(48, H, (g) => {
      const Y = (y) => y - y0;
      // (acima da grama fica transparente: a copa da mata, pintada antes, aparece)
      // pátio (continua o de dentro)
      R(g, 0, Y(-24), 48, 24, C.patio); R(g, 0, Y(-24), 48, 1, C.patioJ); R(g, 0, Y(-24), 1, 24, C.patioJ); R(g, 32, Y(-24), 1, 24, C.patioJ);
      // grama entre o pátio e a pista
      R(g, 0, Y(-48), 48, 24, C.grama2);
      for (let i = 0; i < 20; i++) R(g, Math.floor(hash(i * 5 + 1) * 48), Y(-48) + Math.floor(hash(i * 9 + 2) * 24), 1, 2, i % 2 ? C.grama : C.grama3);
      // a pista de pouso: asfalto, bordas brancas, a linha do meio tracejada
      const [p0, p1] = FORA.pistaY;
      R(g, 0, Y(p0), 48, p1 - p0, '#55545a');
      for (let i = 0; i < 30; i++) R(g, Math.floor(hash(i * 13 + 4) * 48), Y(p0) + Math.floor(hash(i * 17 + 5) * (p1 - p0)), 1, 1, i % 2 ? '#5d5c63' : '#4b4a50');
      R(g, 0, Y(p0) + 2, 48, 2, C.branco); R(g, 0, Y(p1) - 4, 48, 2, C.branco);
      R(g, 4, Y(FORA.pistaMeio) - 1, 22, 2, C.branco);
      // as luzes da beira da pista (amarelas, acesas no fim da tarde)
      R(g, 10, Y(p0) - 2, 2, 2, '#ffd27a'); R(g, 10, Y(p1) + 1, 2, 2, '#ffd27a');
      // grama até a mata
      R(g, 0, Y(p0) - 36, 48, 36, C.grama2);
      for (let i = 0; i < 26; i++) R(g, Math.floor(hash(i * 7 + 6) * 48), Y(p0) - 36 + Math.floor(hash(i * 3 + 7) * 36), 1, 2, i % 2 ? C.grama : C.gramaE);
    });
  }
  let FT_ = null;
  function preparaFora() {
    if (FT_) return FT_;
    FT_ = { copa: copaTile(), topo: topoTile() };
    return FT_;
  }
  // pinta (no transform do chão) tudo o que fica fora do retângulo do mapa e aparece na tela
  function pintaFora(g, sc, floor) {
    const F = preparaFora(), S = sc.S, cw = sc.canvas.width, ch = sc.canvas.height, Wm = L.W * T, Hm = L.H * T;
    // o pedaço do mundo que a tela mostra
    const pts = [[0, 0], [cw, 0], [0, ch], [cw, ch]].map(([sx, sy]) => { const X = (sx + sc.ox) / S, Y = (sy + sc.oy) / S; return [Y + X / 2, Y - X / 2]; });
    const x0 = Math.min(...pts.map((p) => p[0])) - 8, x1 = Math.max(...pts.map((p) => p[0])) + 8, y0 = Math.min(...pts.map((p) => p[1])) - 8, y1 = Math.max(...pts.map((p) => p[1])) + 8;
    if (x0 >= 0 && y0 >= 0 && x1 <= Wm && y1 <= Hm) return;
    g.setTransform(S, S / 2, -S, S / 2, -sc.ox, -sc.oy);
    g.imageSmoothingEnabled = false;
    const copa = g.createPattern(F.copa, 'repeat');
    // tudo começa como mata
    g.fillStyle = copa; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    // dos lados: as faixas da borda do chão repetidas (as ruas, o pátio e as calçadas continuam)
    const lado = (sx, dx0, dx1) => {
      const a = Math.max(dx0, Math.floor(x0 / 48) * 48), b = Math.min(dx1, x1);
      for (let x = a; x < b; x += 48) if (x + 48 > x0) g.drawImage(floor, sx, 0, 48, Hm, x, 0, 48, Hm);
    };
    if (x0 < 0) lado(0, -FORA.padX - 48, 0);
    if (x1 > Wm) lado(Wm - 48, Wm, Wm + FORA.padX + 48);
    // nas linhas de mata do mapa (fora da calçada), a copa por cima do chão repetido
    g.fillStyle = copa;
    for (const [ya, yb] of [[(L.CERCA + 1) * T, L.PISTA[0] * T], [L.CB[1] * T, Hm]]) {
      if (x0 < 0) g.fillRect(x0, ya, -x0, yb - ya);
      if (x1 > Wm) g.fillRect(Wm, ya, x1 - Wm, yb - ya);
    }
    // em cima: o pátio, a pista de pouso e a mata
    if (y0 < 0) {
      const a = Math.floor(x0 / 48) * 48;
      for (let x = a; x < x1; x += 48) g.drawImage(F.topo, x, -FORA.padT);
      if (y0 < -FORA.padT) { g.fillStyle = copa; g.fillRect(x0, y0, x1 - x0, -FORA.padT - y0); }
    }
  }

  DL.CEArte = { L, P, ROWS, at, SOLIDOS, FONTE, C, SOL, COB, AVIAO_K, CORES_CARRO, FORA, pintaFora, preparaFora, pintaChao, pintaSombras, pintaLuzes, casco, isoSpr, plana, blit, escreve, largura,
    terminal, torres, anexo, portaPrincipal, cobertura, coluna, banco, lixeira, carrinhos, vaso, poste, placa, parada, placaOnibus,
    canteiro, placaPedestre, arvore, quente, mata, fonte, aguaFonte, bancoPraca, flores, cerca, aviaoParado, coberturaVagas, guarita, cancela, carro, onibus, mala };
})();
