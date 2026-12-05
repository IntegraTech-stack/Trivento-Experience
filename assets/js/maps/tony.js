/* Venti Experience — o TONY, o comandante (copiloto do jogador), em pixel art. Usado pelo cockpit (cockpit.js).
   É o mesmo Tony da primeira versão (o boneco do jogo com topete castanho, óculos redondos pretos e a polo laranja
   de gola branca) com mais resolução: desenhado em BLOCOS de 3 px da tela do cockpit (o mesmo tamanho das mãos do
   piloto, cockpit-arte.js), com contorno escuro de 1 bloco, 3 tons por material e a luz vindo da esquerda (o sol).
   Agora ele usa o fone de aviador (arco, conchas com o miolo rosa e o microfone).

   Sentado na cadeira do copiloto, de PERFIL virado para a esquerda (para o painel). A cabeça pode virar para o
   jogador ('frente'). Desenho em três camadas guardadas (corpo, cabeça, braço da frente) para mexer a cabeça
   separada do corpo (respirar, balançar com o avião) sem refazer nada:
     DL.Tony.desenha(g, x, y, e)       x, y = o ponto do quadril (atrás, no assento), em px da tela do cockpit
       e = { expr, cabeca: 'perfil'|'frente', boca: 0..3 (falando), pisca, gesto, quadro (0/1, para acenar),
             inclina (rad, o avião), respira (0..1), t }
     expressões: normal, feliz, focado, surpreso, assustado, preocupado, tonto, comemorando, orgulhoso,
                 relaxado, calmo, animado, semGraca
     gestos: nada, aponta, joinha, segura, comemora, acena
       vira (0..1, opcional): a cadeira girando (o corpo afina e volta)
   DL.Tony.rosto(g, x, y, quem, e)   só a cabeça e os ombros, de frente (a comissária espiando pela porta, o close
                                     da cutscene); e.escala muda o tamanho do bloco (1 = 3 px)
   DL.Tony.boca(texto, u)            a boca falando um texto digitado: abre nas vogais (0..3)
   DL.Tony.boneco(fechado)           o Tony pequeno (o boneco do motor, 22 × 31), para as cenas (cutscene) */
(function () {
  'use strict';
  const DL = window.DL, R = DL.R;
  const MB = 3;                         // px da tela do cockpit por bloco
  const GW = 40, GH = 74;               // a folha do Tony, em blocos
  const AX = 27, AY = 50;               // o quadril (atrás, no assento), em blocos
  const ROSA = '#fe0178';

  // as cores (a luz vem da esquerda: o lado esquerdo de tudo é o claro)
  const COR = {
    cont: '#06070a',
    pele: '#f2c09a', peleL: '#ffdcbc', peleS: '#d9996f', peleE: '#b4744f', rubor: '#ff8f86',
    cab: '#6b3e22', cabL: '#9a5c32', cabJ: '#c07a44', cabE: '#46260f',
    polo: '#f07a2a', poloL: '#ff9e52', poloS: '#c65a18', poloE: '#93400c',
    gola: '#f4f1ea', golaS: '#cfc7b8',
    calca: '#3b4250', calcaL: '#525b6d', calcaS: '#272c36',
    tenis: '#2a2f38', sola: '#e8ecf2',
    oculos: '#141418', lente: 'rgba(170,205,240,0.38)', brilhoLente: 'rgba(255,255,255,0.75)',
    fone: '#2a2c33', foneL: '#4a4d59', foneE: '#15161b',
    olho: '#1e1416', boca: '#6b2430', bocaE: '#3a0f18', lingua: '#e0707a', dente: '#ffffff',
    suor: '#9ed6f0', estrela: '#ffd26a',
  };
  const PESSOAS = {
    tony: { pele: COR.pele, peleL: COR.peleL, peleS: COR.peleS, peleE: COR.peleE, cab: COR.cab, cabL: COR.cabL, cabJ: COR.cabJ, cabE: COR.cabE, penteado: 'topete', oculos: true, fone: true,
      roupa: COR.polo, roupaL: COR.poloL, roupaS: COR.poloS, gola: COR.gola },
    comissaria: { pele: '#d9a37a', peleL: '#ecbf98', peleS: '#b98058', peleE: '#94603e', cab: '#2a1c16', cabL: '#4a3226', cabJ: '#6a4a38', cabE: '#140c08', penteado: 'coque', oculos: false, fone: false,
      roupa: ROSA, roupaL: '#ff4f9e', roupaS: '#b3004f', gola: '#ffffff', batom: '#c8204a', cracha: true },
  };

  /* ------------------------------------------------------------------ */
  /* Ferramentas de bloco                                                */
  /* ------------------------------------------------------------------ */
  const B = (g, x, y, w, h, c) => R(g, Math.round(x), Math.round(y), w, h, c);
  // elipse cheia (pelo centro dos blocos)
  function E(g, cx, cy, rx, ry, c) {
    g.fillStyle = c;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) g.fillRect(x, y, 1, 1);
    }
  }
  // um membro: uma "cápsula" de raio r de (x0, y0) a (x1, y1)
  function M(g, x0, y0, x1, y1, r, c) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    for (let i = 0; i <= n; i++) E(g, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, r, r, c);
  }
  function L(g, x0, y0, x1, y1, c) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    g.fillStyle = c;
    for (let i = 0; i < 200; i++) { g.fillRect(x0, y0, 1, 1); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  }
  const folha = () => { const c = DL.mk(GW, GH); return [c, c.getContext('2d')]; };
  // pinta de novo, com a cor c, os blocos já pintados que passam no teste f(x, y) (para sombrear uma forma pronta)
  function tinge(c, f, cor) {
    const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data;
    g.fillStyle = cor;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 0 && f(x, y)) g.fillRect(x, y, 1, 1);
  }
  // o contorno de 1 bloco em volta do que está pintado (como o motor faz nos bonecos)
  function contorno(c, cor) {
    const o = DL.mk(c.width, c.height), g = o.getContext('2d');
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.drawImage(c, dx, dy);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = cor || COR.cont; g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-over'; g.drawImage(c, 0, 0);
    return o;
  }

  /* ------------------------------------------------------------------ */
  /* As expressões                                                       */
  /* ------------------------------------------------------------------ */
  const EXPR = {
    normal: { olho: 'aberto', sob: 'reta', boca: 'sorriso' },
    feliz: { olho: 'feliz', sob: 'alta', boca: 'aberta', rubor: 1 },
    focado: { olho: 'estreito', sob: 'brava', boca: 'reta' },
    surpreso: { olho: 'arregalado', sob: 'alta', boca: 'o' },
    assustado: { olho: 'arregalado', sob: 'preocupada', boca: 'grito', suor: 1 },
    preocupado: { olho: 'aberto', sob: 'preocupada', boca: 'ondulada', suor: 1 },
    tonto: { olho: 'espiral', sob: 'preocupada', boca: 'ondulada', estrelas: 1 },
    comemorando: { olho: 'feliz', sob: 'alta', boca: 'grito', brilho: 1, rubor: 1 },
    orgulhoso: { olho: 'fechado', sob: 'reta', boca: 'sorriso', rubor: 1, queixo: 1 },
    relaxado: { olho: 'sono', sob: 'reta', boca: 'sorriso', zz: 1 },
    calmo: { olho: 'fechado', sob: 'reta', boca: 'sorriso' },
    animado: { olho: 'arregalado', sob: 'alta', boca: 'aberta', brilho: 1 },
    semGraca: { olho: 'lado', sob: 'preocupada', boca: 'ondulada', rubor: 1, suor: 1 },
  };

  /* ------------------------------------------------------------------ */
  /* A cabeça de PERFIL (virada para a esquerda): caixa de 22 × 23 blocos */
  /* ------------------------------------------------------------------ */
  function cabecaPerfil(p, ex, boca, pisca, fase) {
    const [c, g] = folha();
    // o crânio, a bochecha e o queixo, e o nariz (pele)
    E(g, 12, 11, 9, 9.5, p.pele);
    E(g, 7.5, 14.5, 5.6, 5.2, p.pele);
    B(g, 1, 11, 2, 2, p.pele); B(g, 2, 10, 1, 1, p.pele);
    // o pescoço
    B(g, 9, 19, 5, 4, p.peleS); B(g, 9, 19, 1, 4, p.pele);
    // a luz e a sombra da pele: o rosto (esquerda) mais claro, embaixo do queixo e atrás mais escuro
    tinge(c, (x, y) => y >= 18 && x > 4 && y < 19, p.peleS);
    tinge(c, (x, y) => x <= 5 && y >= 7 && y <= 10, p.peleL);
    // o cabelo: atrás da cabeça, no alto e a costeleta; o topete subindo para a frente
    const cab = DL.mk(GW, GH), cg = cab.getContext('2d');
    E(cg, 12, 11, 9.2, 9.7, p.cab);
    const mascara = (x, y) => y < 6.6 || (x >= 12 && y < 16 - (x - 12) * 0.1) || (x >= 10 && y < 10);
    const im = cg.getImageData(0, 0, GW, GH), d = im.data;
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (!mascara(x, y)) d[(y * GW + x) * 4 + 3] = 0;
    cg.putImageData(im, 0, 0);
    if (p.penteado === 'topete') {
      // o topete: uma onda grande que sobe e cai para a frente
      E(cg, 8, 3.6, 6.2, 3.4, p.cab); E(cg, 4.6, 2.6, 3.4, 2.3, p.cab); E(cg, 2.4, 3.8, 1.6, 1.4, p.cab);
      tinge(cab, (x, y) => y <= 2 && x < 13, p.cabJ);
      tinge(cab, (x, y) => (y === 3 || y === 4) && x < 11 && x > 2, p.cabL);
      // os fios (traços escuros) e a sombra atrás e embaixo
      for (const [x0, y0, x1, y1] of [[5, 5, 9, 3], [9, 5, 13, 3], [14, 6, 17, 4], [16, 9, 19, 7], [18, 12, 20, 10]]) L(cg, x0, y0, x1, y1, p.cabE);
      tinge(cab, (x, y) => x >= 18 && y >= 8, p.cabE);
    } else {
      // o coque (a comissária)
      E(cg, 17, 3, 3.4, 3, p.cab); tinge(cab, (x, y) => y <= 2 && x > 14, p.cabL);
      L(cg, 6, 4, 12, 2, p.cabE); L(cg, 13, 5, 17, 6, p.cabE);
    }
    g.drawImage(cab, 0, 0);
    // o fone: o arco por cima, a concha (com o miolo rosa) sobre a orelha, o microfone até a boca
    if (p.fone) {
      B(g, 13, 0, 3, 1, COR.foneE); B(g, 13, 1, 2, 9, COR.fone); B(g, 13, 1, 1, 9, COR.foneL);
      E(g, 14.6, 12, 3.8, 4.4, COR.foneE); E(g, 14.3, 11.8, 3.1, 3.7, COR.fone); E(g, 14, 11.8, 2, 2.6, ROSA); B(g, 13, 10, 1, 2, '#ff7ab8'); B(g, 12, 9, 1, 1, COR.foneL);
      L(g, 12, 15, 5, 17, COR.foneE); L(g, 12, 14, 6, 16, COR.fone);
      E(g, 3.6, 17, 1.5, 1.3, '#141418'); B(g, 3, 16, 1, 1, '#4a4d59');
    } else {
      // a orelha (sem fone)
      E(g, 14, 12, 1.8, 2.4, p.pele); B(g, 14, 11, 1, 2, p.peleS);
      if (p.brinco) B(g, 14, 14, 1, 1, '#ffd26a');
    }
    // os óculos de perfil: o aro (oval) na frente do olho e a haste até o fone
    if (p.oculos) {
      E(g, 4, 11.2, 2.6, 3, COR.oculos); E(g, 4, 11.2, 1.6, 2, p.peleL);
      B(g, 6, 10, 7, 1, COR.oculos);
    }
    // o rosto (olho, sobrancelha, boca e os extras)
    olhoPerfil(g, p, ex, pisca, fase);
    sobPerfil(g, p, ex.sob);
    bocaPerfil(g, p, boca ? ['fala1', 'fala2', 'o'][boca - 1] : ex.boca);
    if (ex.rubor) B(g, 6, 14, 2, 1, COR.rubor);
    if (p.oculos) B(g, 2, 9, 1, 1, '#ffffff');
    const out = contorno(c);
    return out;
  }
  function olhoPerfil(g, p, ex, pisca, fase) {
    const t = pisca && ex.olho !== 'espiral' ? (ex.olho === 'arregalado' ? 'fechado' : 'fechado') : ex.olho;
    switch (t) {
      case 'aberto': B(g, 3, 10, 2, 2, COR.olho); B(g, 3, 10, 1, 1, '#ffffff'); break;
      case 'fechado': B(g, 2, 11, 3, 1, COR.olho); B(g, 4, 10, 1, 1, COR.olho); break;
      case 'feliz': B(g, 2, 11, 1, 1, COR.olho); B(g, 3, 10, 2, 1, COR.olho); B(g, 5, 11, 1, 1, COR.olho); break;
      case 'estreito': B(g, 3, 11, 2, 1, COR.olho); B(g, 2, 10, 4, 1, p.peleS); break;
      case 'arregalado': B(g, 2, 9, 3, 4, '#ffffff'); B(g, 3, 10, 1, 2, COR.olho); break;
      case 'sono': B(g, 2, 11, 3, 1, COR.olho); B(g, 2, 10, 3, 1, p.peleS); break;
      case 'lado': B(g, 4, 10, 1, 2, COR.olho); break;
      case 'espiral': espiral(g, 3.5, 11, fase); break;
    }
  }
  // o olho de tonto: um redemoinho de 3 × 3 que gira (4 quadros)
  function espiral(g, cx, cy, fase) {
    const pts = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
    for (let i = 0; i < 6; i++) { const [dx, dy] = pts[(i + fase * 2) % 8]; B(g, Math.floor(cx) + dx, Math.floor(cy) + dy, 1, 1, COR.olho); }
    B(g, Math.floor(cx), Math.floor(cy), 1, 1, '#ffffff');
  }
  function sobPerfil(g, p, t) {
    const c = p.cabE;
    if (t === 'alta') { B(g, 2, 6, 4, 1, c); }
    else if (t === 'brava') { B(g, 2, 8, 2, 1, c); B(g, 4, 7, 2, 1, c); }
    else if (t === 'preocupada') { B(g, 2, 7, 2, 1, c); B(g, 4, 8, 2, 1, c); }
    else B(g, 2, 7, 4, 1, c);
  }
  function bocaPerfil(g, p, t) {
    const b = p.batom || COR.boca;
    switch (t) {
      case 'sorriso': B(g, 3, 16, 3, 1, b); B(g, 6, 15, 1, 1, b); break;
      case 'aberta': B(g, 2, 16, 4, 2, COR.bocaE); B(g, 2, 16, 4, 1, COR.dente); B(g, 3, 17, 2, 1, COR.lingua); B(g, 6, 15, 1, 1, b); break;
      case 'reta': B(g, 3, 16, 3, 1, b); break;
      case 'o': B(g, 2, 15, 2, 3, COR.bocaE); B(g, 2, 15, 2, 1, b); break;
      case 'grito': B(g, 1, 15, 4, 4, COR.bocaE); B(g, 1, 15, 4, 1, COR.dente); B(g, 2, 17, 2, 2, COR.lingua); break;
      case 'ondulada': B(g, 2, 16, 1, 1, b); B(g, 3, 17, 1, 1, b); B(g, 4, 16, 1, 1, b); B(g, 5, 17, 1, 1, b); break;
      case 'fala1': B(g, 2, 16, 4, 1, COR.bocaE); B(g, 2, 17, 3, 1, b); break;
      case 'fala2': B(g, 2, 15, 4, 3, COR.bocaE); B(g, 2, 15, 4, 1, COR.dente); B(g, 3, 17, 2, 1, COR.lingua); break;
    }
  }

  /* ------------------------------------------------------------------ */
  /* A cabeça de FRENTE (olhando para o jogador): caixa de 23 × 23 blocos */
  /* ------------------------------------------------------------------ */
  function cabecaFrente(p, ex, boca, pisca, fase) {
    const [c, g] = folha();
    E(g, 11.5, 11, 9.4, 9.6, p.pele);
    E(g, 11.5, 14, 8.2, 6.4, p.pele);
    B(g, 9, 19, 6, 4, p.peleS);
    tinge(c, (x, y) => x >= 18 && y > 8, p.peleS);
    tinge(c, (x, y) => y >= 19 && y < 20 && x > 8 && x < 15, p.peleS);
    tinge(c, (x, y) => x <= 5 && y >= 8 && y <= 15, p.peleL);
    // as orelhas (por baixo do fone)
    E(g, 2, 12.5, 1.8, 2.4, p.pele); E(g, 21, 12.5, 1.8, 2.4, p.peleS);
    // o cabelo: a calota, as laterais e o topete (virando para o lado, como na foto)
    const cab = DL.mk(GW, GH), cg = cab.getContext('2d');
    E(cg, 11.5, 10.5, 9.8, 9.8, p.cab);
    const im = cg.getImageData(0, 0, GW, GH), d = im.data;
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const dentro = y < 6.4 || ((x < 3.5 || x > 19.5) && y < 11); if (!dentro) d[(y * GW + x) * 4 + 3] = 0; }
    cg.putImageData(im, 0, 0);
    if (p.penteado === 'topete') {
      E(cg, 13, 3.2, 7, 3.4, p.cab); E(cg, 17, 2, 3.6, 2.2, p.cab); E(cg, 20, 3.2, 1.6, 1.4, p.cab); E(cg, 7, 4.4, 4, 2.2, p.cab);
      tinge(cab, (x, y) => y <= 2 && x < 18, p.cabJ);
      tinge(cab, (x, y) => (y === 3 || y === 4) && x > 4 && x < 15, p.cabL);
      for (const [x0, y0, x1, y1] of [[6, 6, 10, 3], [10, 6, 14, 3], [14, 5, 18, 3], [3, 8, 5, 5], [19, 8, 18, 5]]) L(cg, x0, y0, x1, y1, p.cabE);
      tinge(cab, (x, y) => x >= 19 && y >= 5, p.cabE);
    } else {
      E(cg, 11.5, 1.2, 3.6, 2.6, p.cab); tinge(cab, (x, y) => y <= 0, p.cabL);
      L(cg, 6, 5, 11, 2, p.cabE); L(cg, 17, 5, 12, 2, p.cabE);
    }
    g.drawImage(cab, 0, 0);
    if (p.fone) {
      // o arco por cima da cabeça e as duas conchas; o microfone sai da concha da esquerda até o canto da boca
      for (let a = -1.45; a <= 1.45; a += 0.08) { const x = Math.round(11.5 + Math.sin(a) * 10.3), y = Math.round(10 - Math.cos(a) * 10.6); B(g, x, y, 1, 1, COR.fone); }
      B(g, 9, -1 + 1, 5, 1, COR.foneL);
      for (const [cx, claro] of [[1.4, true], [21.6, false]]) { E(g, cx, 12.5, 2.6, 3.8, COR.foneE); E(g, cx, 12.4, 2, 3.1, claro ? COR.foneL : COR.fone); E(g, cx, 12.4, 1, 1.8, ROSA); }
      L(g, 2, 16, 6, 18, COR.foneE); E(g, 7, 18, 1.3, 1.1, '#141418');
    }
    // os óculos redondos: os dois aros, a ponte e o brilho
    if (p.oculos) for (const ox of [7, 16]) { E(g, ox, 12, 3.4, 3.2, COR.oculos); E(g, ox, 12, 2.4, 2.2, p.peleL); }
    olhoFrente(g, p, ex, pisca, fase);
    sobFrente(g, p, ex.sob);
    if (p.oculos) { B(g, 10, 11, 3, 1, COR.oculos); for (const ox of [7, 16]) B(g, ox - 2, 10, 1, 1, '#ffffff'); }
    B(g, 11, 14, 2, 1, p.peleS); B(g, 11, 15, 1, 1, p.peleE); // o nariz
    bocaFrente(g, p, boca ? ['fala1', 'fala2', 'o'][boca - 1] : ex.boca);
    if (ex.rubor) { B(g, 4, 15, 2, 1, COR.rubor); B(g, 18, 15, 2, 1, COR.rubor); }
    return contorno(c);
  }
  function olhoFrente(g, p, ex, pisca, fase) {
    const t = pisca && ex.olho !== 'espiral' ? 'fechado' : ex.olho;
    for (const ox of [7, 16]) {
      switch (t) {
        case 'aberto': B(g, ox - 1, 11, 2, 2, COR.olho); B(g, ox - 1, 11, 1, 1, '#ffffff'); break;
        case 'fechado': B(g, ox - 1, 12, 3, 1, COR.olho); break;
        case 'feliz': B(g, ox - 1, 12, 1, 1, COR.olho); B(g, ox, 11, 1, 1, COR.olho); B(g, ox + 1, 12, 1, 1, COR.olho); break;
        case 'estreito': B(g, ox - 1, 12, 3, 1, COR.olho); B(g, ox - 1, 11, 3, 1, p.peleS); break;
        case 'arregalado': E(g, ox, 12, 1.7, 1.9, '#ffffff'); B(g, ox, 12, 1, 1, COR.olho); break;
        case 'sono': B(g, ox - 1, 12, 3, 1, COR.olho); B(g, ox - 1, 11, 3, 1, p.peleS); break;
        case 'lado': B(g, ox + 1, 11, 1, 2, COR.olho); break;
        case 'espiral': espiral(g, ox, 12, fase + (ox > 10 ? 1 : 0)); break;
      }
    }
  }
  function sobFrente(g, p, t) {
    const c = p.cabE;
    for (const [ox, lado] of [[7, -1], [16, 1]]) {
      if (t === 'alta') B(g, ox - 2, 7, 4, 1, c);
      else if (t === 'brava') { B(g, ox - 2 + (lado < 0 ? 0 : 2), 8, 2, 1, c); B(g, ox - 2 + (lado < 0 ? 2 : 0), 9, 2, 1, c); }
      else if (t === 'preocupada') { B(g, ox - 2 + (lado < 0 ? 0 : 2), 9, 2, 1, c); B(g, ox - 2 + (lado < 0 ? 2 : 0), 8, 2, 1, c); }
      else B(g, ox - 2, 8, 4, 1, c);
    }
  }
  function bocaFrente(g, p, t) {
    const b = p.batom || COR.boca, x = 10, y = 17;
    switch (t) {
      case 'sorriso': B(g, x, y, 4, 1, b); B(g, x - 1, y - 1, 1, 1, b); B(g, x + 4, y - 1, 1, 1, b); break;
      case 'aberta': B(g, x - 1, y - 1, 6, 3, COR.bocaE); B(g, x - 1, y - 1, 6, 1, COR.dente); B(g, x + 1, y + 1, 2, 1, COR.lingua); break;
      case 'reta': B(g, x, y, 4, 1, b); break;
      case 'o': B(g, x + 1, y - 1, 2, 3, COR.bocaE); break;
      case 'grito': B(g, x - 1, y - 2, 6, 5, COR.bocaE); B(g, x - 1, y - 2, 6, 1, COR.dente); B(g, x + 1, y + 1, 2, 2, COR.lingua); break;
      case 'ondulada': for (let i = 0; i < 5; i++) B(g, x - 1 + i, y - (i % 2), 1, 1, b); break;
      case 'fala1': B(g, x, y - 1, 4, 2, COR.bocaE); B(g, x, y, 4, 1, b); break;
      case 'fala2': B(g, x - 1, y - 1, 6, 3, COR.bocaE); B(g, x - 1, y - 1, 6, 1, COR.dente); B(g, x + 1, y + 1, 2, 1, COR.lingua); break;
    }
  }

  /* ------------------------------------------------------------------ */
  /* O corpo (sentado, de perfil) e os braços                            */
  /* ------------------------------------------------------------------ */
  // os pontos do braço da frente em cada gesto: ombro, cotovelo, mão (em blocos, com o quadril em AX, AY)
  const OMBRO = [22, 29];
  const GESTOS = {
    nada: { cot: [21, 39], mao: [13, 43], tipo: 'apoiada' },
    aponta: { cot: [15, 32], mao: [8, 28], tipo: 'aponta' },
    joinha: { cot: [20, 39], mao: [15, 32], tipo: 'joinha' },
    segura: { cot: [25, 40], mao: [26, 46], tipo: 'fechada' },
    comemora: { cot: [27, 21], mao: [29, 11], tipo: 'fechada', outro: { cot: [12, 22], mao: [7, 14] } },
    acena: { cot: [18, 34], mao: [12, 26], tipo: 'aberta' },
  };
  function corpo(p, gesto) {
    const [c, g] = folha();
    const ge = GESTOS[gesto] || GESTOS.nada;
    // o braço de trás (só aparece comemorando: levantado atrás da cabeça), mais escuro
    if (ge.outro) {
      const o = ge.outro;
      M(g, OMBRO[0] + 2, OMBRO[1] - 1, o.cot[0], o.cot[1], 2.2, p.roupaS);
      M(g, o.cot[0], o.cot[1], o.mao[0], o.mao[1], 1.8, p.peleS);
      E(g, o.mao[0], o.mao[1] - 1, 2.2, 2.4, p.peleS);
    }
    // a perna de trás (mais escura, um pouco à direita) e a da frente: a coxa no assento, a canela descendo
    for (const [dx, cor, corS, tenis] of [[2, COR.calcaS, '#1d2129', '#1d2129'], [0, COR.calca, COR.calcaS, COR.tenis]]) {
      const pts = [[AX, AY - 6], [AX, AY], [6 + dx, AY], [3 + dx, AY - 2], [3 + dx, AY - 5], [6 + dx, AY - 6]];
      g.fillStyle = cor; poly(g, pts);
      M(g, 5 + dx, AY - 3, 4 + dx, AY + 15, 2.6, cor);                  // a canela
      B(g, 1 + dx, AY + 16, 8, 3, tenis); B(g, 1 + dx, AY + 19, 8, 1, COR.sola); B(g, 2 + dx, AY + 16, 3, 1, dx ? '#2a2f38' : '#4a5263'); // o tênis
      if (!dx) { B(g, 6, AY - 6, AX - 8, 1, COR.calcaL); B(g, 3, AY - 4, 1, 3, COR.calcaL); B(g, 3, AY + 1, 1, 12, COR.calcaL); B(g, 7, AY + 2, 1, 11, corS); }
    }
    // o tronco: a polo (luz à esquerda, sombra nas costas), a gola branca, a carcela com os botões e o logo
    g.fillStyle = p.roupa;
    poly(g, [[15, 26], [24, 26], [27, 29], [28, 36], [28, AY - 4], [AX, AY - 3], [14, AY - 3], [12, 40], [12, 33], [13, 28]]);
    tinge(c, (x, y) => y >= 26 && y < AY - 3 && x >= 12 && x <= 14, p.roupaL);
    tinge(c, (x, y) => y >= 27 && y < AY - 3 && x >= 25 && x <= 28, p.roupaS);
    tinge(c, (x, y) => y >= AY - 5 && y < AY - 3 && x > 13 && x < 28, p.roupaS);
    B(g, 12, 40, 16, 1, p.roupaS); // a barra da camisa
    B(g, 14, 24, 6, 3, p.gola); B(g, 13, 26, 3, 3, p.gola); B(g, 18, 26, 2, 2, p.gola); B(g, 13, 28, 2, 1, COR.golaS);
    B(g, 15, 28, 1, 5, p.roupaS); B(g, 15, 29, 1, 1, p.gola); B(g, 15, 31, 1, 1, p.gola);
    if (p.cracha) { B(g, 16, 31, 4, 3, '#ffffff'); B(g, 16, 31, 4, 1, '#c8cdd6'); B(g, 17, 32, 2, 1, ROSA); }
    else { B(g, 17, 32, 3, 1, '#ffffff'); B(g, 18, 31, 1, 1, '#ffffff'); B(g, 19, 31, 1, 1, '#ffffff'); } // o logo da Serra Dourada (a setinha)
    const o = contorno(c);
    return o;
  }
  // o braço da frente (manga curta da polo, o braço e a mão) — numa camada por cima da cabeça
  function bracoFrente(p, gesto, quadro) {
    const [c, g] = folha();
    const ge = GESTOS[gesto] || GESTOS.nada, [sx, sy] = OMBRO;
    let [ex, ey] = ge.cot, [hx, hy] = ge.mao;
    if (gesto === 'acena') { hx += quadro ? 1 : -1; ex += quadro ? 0 : -1; }
    // o braço (pele) e a manga (laranja, até a metade do braço)
    M(g, sx, sy, ex, ey, 2.2, p.pele);
    M(g, ex, ey, hx, hy, 1.9, p.pele);
    const mx = sx + (ex - sx) * 0.45, my = sy + (ey - sy) * 0.45;
    M(g, sx, sy - 0.5, mx, my, 2.9, p.roupa);
    E(g, sx - 0.5, sy - 0.5, 2.6, 2.4, p.roupaL);
    // a mão
    mao(g, p, hx, hy, ge.tipo, quadro);
    const sombraBraco = (x, y) => { const d = (x - sx) * (ey - sy) - (y - sy) * (ex - sx); return d > 8; }; // o lado de baixo/de trás do braço
    tinge(c, (x, y) => sombraBraco(x, y) && y > sy + 1, p.peleS);
    return contorno(c);
  }
  function mao(g, p, x, y, tipo, quadro) {
    const pl = p.pele, ps = p.peleS;
    if (tipo === 'aponta') { E(g, x, y, 2.2, 1.9, pl); B(g, x - 5, y - 1, 4, 1, pl); B(g, x - 2, y + 1, 2, 1, ps); B(g, x - 1, y - 2, 2, 1, ps); }
    else if (tipo === 'joinha') { E(g, x, y + 0.5, 2.2, 2.2, pl); B(g, x - 1, y - 4, 2, 3, pl); B(g, x - 1, y - 4, 1, 3, p.peleL); for (let i = 0; i < 3; i++) B(g, x - 2, y + i - 0, 1, 1, ps); }
    else if (tipo === 'aberta') { E(g, x, y, 2.4, 2.6, pl); for (let i = 0; i < 4; i++) B(g, x - 2 + i, y - 4 + (i === 0 || i === 3 ? 1 : 0), 1, 2, pl); B(g, x + 2, y, 2, 1, pl); B(g, x - 1, y + 1, 2, 1, ps); }
    else if (tipo === 'apoiada') { E(g, x, y, 2.4, 1.6, pl); B(g, x - 3, y, 2, 1, pl); B(g, x - 1, y + 1, 3, 1, ps); }
    else { E(g, x, y, 2.2, 2.1, pl); B(g, x - 1, y + 1, 3, 1, ps); B(g, x - 2, y - 1, 1, 2, ps); }
  }
  function poly(g, pts) {
    let y0 = 1e9, y1 = -1e9;
    for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    for (let y = Math.floor(y0); y < Math.ceil(y1); y++) {
      const yc = y + 0.5, xs = [];
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + ((yc - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) { const xa = Math.round(xs[k]), xb = Math.round(xs[k + 1]); if (xb > xa) g.fillRect(xa, y, xb - xa, 1); }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Os extras em volta da cabeça (suor, estrelas, brilhos, "z")          */
  /* ------------------------------------------------------------------ */
  function extras(g, x, y, ex, t, frente, mb) {
    mb = mb || MB;
    // x, y = o canto de cima da caixa da cabeça, em px da tela
    const b = (bx, by, w, h, c) => R(g, Math.round(x + bx * mb), Math.round(y + by * mb), Math.round(w * mb), Math.round(h * mb), c);
    if (ex.suor) { const u = (t * 0.8) % 1, sy = 6 + u * 6; g.globalAlpha = 1 - u * 0.6; b(frente ? 3 : 7, sy - 1, 1, 1, '#ffffff'); b(frente ? 3 : 7, sy, 1, 2, COR.suor); b(frente ? 2 : 6, sy + 1, 1, 1, COR.suor); g.globalAlpha = 1; }
    if (ex.estrelas) for (let i = 0; i < 3; i++) {
      const a = t * 3 + (i * Math.PI * 2) / 3, sx = 11 + Math.cos(a) * 10, sy = 1 + Math.sin(a) * 2.4;
      b(sx, sy - 1, 1, 3, COR.estrela); b(sx - 1, sy, 3, 1, COR.estrela);
    }
    if (ex.brilho) for (let i = 0; i < 3; i++) {
      const u = (t * 1.4 + i / 3) % 1, k = Math.sin(u * Math.PI), sx = [-3, 23, 20][i], sy = [4, 2, 14][i];
      if (k > 0.3) { b(sx, sy - 1, 1, 3, '#fff6c8'); b(sx - 1, sy, 3, 1, '#fff6c8'); }
      if (k > 0.8) b(sx, sy, 1, 1, '#ffffff');
    }
    if (ex.zz) for (let k = 0; k < 2; k++) { const u = (t * 0.4 + k * 0.5) % 1; g.globalAlpha = Math.sin(u * Math.PI); const zx = 20 + u * 4, zy = 2 - u * 6; b(zx, zy, 3, 1, '#c4d0f0'); b(zx + 2, zy + 1, 1, 1, '#c4d0f0'); b(zx + 1, zy + 2, 1, 1, '#c4d0f0'); b(zx, zy + 3, 3, 1, '#c4d0f0'); g.globalAlpha = 1; }
  }


  /* ------------------------------------------------------------------ */
  /* O TONY EM ALTA (a versão escolhida, "B · Expressivo"): sempre de    */
  /* perfil, com volume (cada parte pintada com a luz do pôr do sol).    */
  /* ------------------------------------------------------------------ */
  const HD = (function () {
    const RAMPA = {
      pele: ['#ffe6cc', '#ffd2ac', '#f2b88e', '#d8956c', '#b0704e', '#7a4630'],
      cab: ['#c8884e', '#a2663a', '#82502a', '#643a1c', '#462612', '#2a1508'],
      polo: ['#ffbe78', '#ff9a44', '#f07a2a', '#c95c16', '#963e0c', '#5e2406'],
      gola: ['#ffffff', '#f7f3ea', '#e2dacb', '#c4b9a6', '#9e917d', '#6e624f'],
      fone: ['#80849a', '#5c6074', '#434657', '#2e303c', '#1d1e26', '#0d0e12'],
      rosa: ['#ffb6d8', '#ff70b2', '#fe0178', '#c4005c', '#880040', '#52002a'],
      cadeira: ['#606578', '#4a4e5e', '#393c49', '#2b2d38', '#1e2028', '#121318'],
      calca: ['#76809a', '#5a6378', '#454d60', '#353b4b', '#262a36', '#161920'],
      tenis: ['#5a6070', '#424756', '#2e323e', '#22252e', '#17191f', '#0c0d11'],
    };
    const LUZ = (() => { const v = [-0.7, -0.45, 0.55], n = Math.hypot(...v); return v.map((a) => a / n); })();
    // os limites de tom (do claro ao escuro) para 3, 4 e 5 tons
    const CORTE = { 3: [0.62, 0.3], 4: [0.74, 0.5, 0.26], 5: [0.8, 0.6, 0.42, 0.22] };
    const BASE = { 3: 1, 4: 1, 5: 0 };

    const OPCOES = {
      A: { nome: 'A · Fiel (a 1ª versão, com mais pixels)', r: 16, olho: 2.6, tons: 3, contorno: 'preto', aro: 0, corpo: 1.0, oculos: 1.0, bayer: false, linhaOculos: 1 },
      B: { nome: 'B · Expressivo (cabeça e olhos maiores)', r: 19, olho: 3.8, tons: 4, contorno: 'preto', aro: 1, corpo: 0.86, oculos: 1.0, bayer: false, linhaOculos: 1 },
      C: { nome: 'C · Cinema (sombras suaves, luz do pôr do sol)', r: 15, olho: 2.3, tons: 5, contorno: 'cor', aro: 2, corpo: 1.06, oculos: 0.95, bayer: true, linhaOculos: 1 },
    };
    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

    function dentroPoly(pts, x, y) {
      let d = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d;
      }
      return d;
    }
    const capsula = (x0, y0, x1, y1, rr) => (x, y) => {
      const vx = x1 - x0, vy = y1 - y0, t = Math.max(0, Math.min(1, ((x - x0) * vx + (y - y0) * vy) / (vx * vx + vy * vy || 1)));
      return Math.hypot(x - x0 - vx * t, y - y0 - vy * t) <= rr;
    };
    const elip = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

    const RGBA = new Map();
    const MATS = Object.keys(RAMPA);
    const RGB = {}; for (const m of MATS) RGB[m] = RAMPA[m].map((h) => rgba(h));
    // as ferramentas de pintar numa folha (mat = o material de cada pixel, tom = a luz, cor = uma cor por cima)
    function ferramentas(W, H, mat, tom, cor, tapa, marca) {
      const idx = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? (y | 0) * W + (x | 0) : -1);
      function parte(m, dentro, cx, cy, rx, ry, extra) {
        const mi = MATS.indexOf(m);
        // (só varre a região da parte: 2,5 vezes o volume dela para cada lado)
        const ya = Math.max(0, Math.floor(cy - ry * 2.5)), yb = Math.min(H, Math.ceil(cy + ry * 2.5)), xa = Math.max(0, Math.floor(cx - rx * 2.5)), xb = Math.min(W, Math.ceil(cx + rx * 2.5));
        for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) {
          const X = x + 0.5, Y = y + 0.5;
          if (!dentro(X, Y)) continue;
          let nx = (X - cx) / rx, ny = (Y - cy) / ry;
          const q = nx * nx + ny * ny; if (q > 1) { const s = 1 / Math.sqrt(q); nx *= s; ny *= s; }
          const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
          let l = nx * LUZ[0] + ny * LUZ[1] + nz * LUZ[2];
          if (extra) l += extra(X, Y);
          const i = y * W + x; mat[i] = mi; tom[i] = l; cor[i] = null;
          if (marca.on) tapa[i] = 1;
        }
      }
      // (o que o braço tapa não recebe o rosto nem os óculos por cima)
      const pinta = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = idx(Math.round(x) + i, Math.round(y) + j); if (k >= 0 && !tapa[k]) { cor[k] = c; if (mat[k] < 0) mat[k] = 99; } } };
      const ponto = (x, y, c) => pinta(Math.round(x), Math.round(y), 1, 1, c);
      const elC = (cx, cy, rx, ry, c) => { for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) pinta(x, y, 1, 1, c); };
      const linha = (x0, y0, x1, y1, c, w) => { w = w || 1; const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) || 1; for (let i = 0; i <= n; i++) pinta(Math.floor(x0 + ((x1 - x0) * i) / n - (w - 1) / 2), Math.floor(y0 + ((y1 - y0) * i) / n - (w - 1) / 2), w, w, c); };
      return { idx, parte, pinta, ponto, elC, linha };
    }
    // o corpo, a cabeça, o cabelo, o fone e o braço (sem o rosto): muda pouco (gesto, respiração), fica guardado
    const BASES = new Map();
    function base(op, e, W, H) {
      const ex = e.expr || 'normal', resp = e.respira || 0;
      const k = [e.gesto || 'nada', e.quadro | 0, resp, ex === 'orgulhoso' ? 1 : 0, H].join();
      let b = BASES.get(k);
      if (b) return b;
      const mat = new Int8Array(W * H).fill(-1), tom = new Float32Array(W * H), cor = new Array(W * H).fill(null), tapa = new Uint8Array(W * H), marca = { on: false };
      const { parte, pinta, ponto, elC, linha } = ferramentas(W, H, mat, tom, cor, tapa, marca);
      const r = op.r, Bc = op.corpo * 13;
      const cx = 58, cy = 6 + r * 1.2 + (ex === 'orgulhoso' ? -1 : 0);
      const P = (u, v) => [cx + u * r, cy + v * r];                // um ponto da cabeça (em r)
      const neckY = cy + r * 0.95, ty = neckY + Bc * 0.15 + resp;  // o alto dos ombros
      const Q = (u, v) => [cx + 0.05 * r + u * Bc, ty + v * Bc];   // um ponto do corpo (em Bc)
      /* ---------- o encosto da cadeira, atrás ---------- */
      const enc = [Q(0.75, -0.7), Q(1.35, -0.75), Q(1.45, 0), Q(1.5, 6), Q(0.8, 6), Q(0.85, 0)];
      if (!op.semCadeira) parte('cadeira', (x, y) => dentroPoly(enc, x, y), ...Q(1.1, 1.2), Bc * 0.6, Bc * 3);
      /* ---------- as pernas (sentado): a coxa no assento, para a frente; a canela descendo; o tênis ---------- */
      if (op.pernas) {
        const [qx, qy] = Q(0.25, 2.45), [jx, jy] = Q(-1.25, 2.6), [px2, py2] = Q(-1.3, 4.35);
        parte('calca', capsula(qx, qy, jx, jy, 0.5 * Bc), (qx + jx) / 2, qy - Bc * 0.3, Bc * 1.6, Bc * 0.8);
        parte('calca', capsula(jx, jy, px2, py2, 0.38 * Bc), jx - Bc * 0.2, (jy + py2) / 2, Bc * 0.7, Bc * 1.5, () => -0.08);
        parte('tenis', elip(px2 - 0.25 * Bc, py2 + 0.18 * Bc, 0.55 * Bc, 0.24 * Bc), px2 - 0.4 * Bc, py2, Bc * 0.8, Bc * 0.4);
        parte('gola', (x, y) => elip(px2 - 0.25 * Bc, py2 + 0.18 * Bc, 0.56 * Bc, 0.25 * Bc)(x, y) && y > py2 + 0.3 * Bc, px2, py2, Bc, Bc, () => 0.3); // a sola branca
      }
      /* ---------- o tronco (polo): ombros caídos, as costas, o peito ---------- */
      const fim = op.pernas ? 2.75 : 6, tronco = [Q(-0.42, 0), Q(0.42, 0), Q(0.78, 0.25), Q(0.92, 0.9), Q(0.98, fim), Q(-0.8, fim), Q(-0.88, 1.6), Q(-0.8, 0.7), Q(-0.65, 0.18)];
      parte('polo', (x, y) => dentroPoly(tronco, x, y), ...Q(0.25, 1.4), Bc * 1.5, Bc * 2.2, (x, y) => (y > Q(0, 2.6)[1] ? -0.05 : 0));
      /* ---------- o pescoço ---------- */
      parte('pele', (x, y) => dentroPoly([P(-0.32, 0.55), P(0.2, 0.55), P(0.26, 1.02), Q(0.3, 0.12), Q(-0.4, 0.12), P(-0.42, 0.98)], x, y), ...P(0.3, 0.6), r * 0.9, r * 0.8, () => -0.28);
      /* ---------- a gola da polo (branca, dobrada para fora) e a carcela ---------- */
      parte('gola', (x, y) => dentroPoly([Q(-0.5, -0.06), Q(-0.1, 0.05), Q(0.38, -0.02), Q(0.44, 0.14), Q(-0.1, 0.22), Q(-0.58, 0.14)], x, y), ...Q(-0.3, 0), Bc * 0.9, Bc * 0.4);
      parte('gola', (x, y) => dentroPoly([Q(-0.6, 0.1), Q(-0.3, 0.2), Q(-0.52, 0.5)], x, y), ...Q(-0.5, 0.2), Bc * 0.5, Bc * 0.5, () => 0.1);
      /* ---------- a cabeça: o crânio e o perfil do rosto (testa, nariz, boca, queixo) ---------- */
      const rosto = [P(-0.82, -0.5), P(-0.94, -0.18), P(-0.95, -0.02), P(-1.08, 0.12), P(-1.18, 0.21), P(-1.21, 0.29), P(-1.14, 0.36), P(-1.0, 0.37), P(-0.99, 0.43), P(-0.95, 0.52), P(-0.98, 0.62), P(-0.9, 0.8), P(-0.66, 0.93), P(-0.3, 0.9), P(0.0, 0.7), P(0.1, 0.0)];
      const cranio = elip(cx + 0.06 * r, cy - 0.06 * r, r * 1.0, r * 1.02);
      const ponta = elip(...P(-1.11, 0.27), r * 0.12, r * 0.1);
      parte('pele', (x, y) => cranio(x, y) || ponta(x, y) || dentroPoly(rosto, x, y), ...P(-0.25, -0.05), r * 1.35, r * 1.2, (x, y) => {
        const u = (x - cx) / r, v = (y - cy) / r;
        let a = 0;
        if (u < -0.98 && v > 0.05 && v < 0.38) a += 0.15;          // o nariz pega luz
        if (v > 0.8) a -= 0.25;                                     // embaixo do queixo
        if (u > 0.15) a -= 0.12;                                    // atrás da orelha
        if (u > -0.86 && u < -0.6 && v > 0.12 && v < 0.3) a -= 0.08; // a cavidade do olho
        return a;
      });
      /* ---------- o cabelo: o alto, a nuca, a costeleta e o topete (uma onda para a frente) ---------- */
      const cabeloDentro = (x, y) => {
        const u = (x - cx) / r, v = (y - cy) / r;
        if (!elip(cx + 0.06 * r, cy - 0.06 * r, r * 1.07, r * 1.09)(x, y)) return false;
        if (v < -0.42 + Math.max(0, u + 0.2) * 0.25) return true;  // o alto
        if (u > 0.2 && v < 0.62 - (u - 0.2) * 0.25) return true;     // a nuca
        if (u > -0.12 && u < 0.24 && v < 0.24) return true;          // a costeleta
        return false;
      };
      const topete = (x, y) => elip(...P(-0.5, -0.98), r * 0.72, r * 0.4)(x, y) || elip(...P(-1.06, -0.8), r * 0.3, r * 0.26)(x, y) || elip(...P(0.15, -1.0), r * 0.66, r * 0.34)(x, y) || elip(...P(-0.85, -1.12), r * 0.34, r * 0.2)(x, y);
      parte('cab', (x, y) => cabeloDentro(x, y) || topete(x, y), ...P(-0.2, -0.45), r * 1.25, r * 1.0, (x, y) => {
        const u = (x - cx) / r, v = (y - cy) / r;
        // as mechas (ondas que correm da testa para trás) e o brilho do topete
        return Math.sin((u * 1.6 - v * 4.0) * 2.0) * 0.07 + (v < -1.0 && u < 0 ? 0.14 : 0);
      });
      // os fios: traços escuros curvando para trás
      // (os fios: poucas curvas escuras, curtas, só para dar o desenho da onda)
      for (const [u0, v0, u1, v1, u2, v2] of [[-1.15, -0.72, -0.85, -1.05, -0.45, -1.2], [-0.7, -0.62, -0.35, -0.9, 0.1, -1.02], [0.15, -0.6, 0.5, -0.65, 0.78, -0.4]]) { linha(...P(u0, v0), ...P(u1, v1), RAMPA.cab[3]); linha(...P(u1, v1), ...P(u2, v2), RAMPA.cab[3]); }
      /* ---------- o fone: o arco, a concha (sobre a orelha) e o microfone até a boca ---------- */
      const [fx, fy] = P(0.2, 0.1);
      parte('fone', (x, y) => Math.abs(x - fx - 0.1 * r) < Math.max(1.3, r * 0.1) && y > cy - r * 1.18 && y < fy, fx, cy - r * 0.5, r * 0.3, r);
      parte('fone', elip(fx, fy, r * 0.32, r * 0.42), fx, fy, r * 0.36, r * 0.46);
      parte('rosa', elip(fx - r * 0.03, fy, r * 0.18, r * 0.26), fx - r * 0.03, fy, r * 0.22, r * 0.3);
      const [mx, my] = P(-0.86, 0.62);
      linha(fx - r * 0.18, fy + r * 0.32, mx + r * 0.12, my + r * 0.04, RAMPA.fone[3], Math.max(1, Math.round(r / 12)));
      elC(mx, my, r * 0.11, r * 0.09, RAMPA.fone[4]); ponto(mx - r * 0.06, my - r * 0.04, RAMPA.fone[1]);
      /* ---------- o braço da frente (com o gesto) ---------- */
      marca.on = true; braco({ e, Q, Bc, parte, pinta }); marca.on = false;

      b = { mat, tom, cor, tapa, cx, cy, r, P, fx, fy, quadril: Q(0.25, 2.6) };
      if (BASES.size > 40) BASES.clear();
      BASES.set(k, b);
      return b;
    }
    function figura(op, e) {
      e = e || {};
      const W = 112, H = e.H || 118, ex = e.expr || 'normal';
      const b = base(op, e, W, H);
      const mat = b.mat.slice(), tom = b.tom, cor = b.cor.slice(), { cx, cy, r, P, fx, fy } = b;
      const { idx, pinta, ponto, elC, linha } = ferramentas(W, H, mat, tom, cor, b.tapa, { on: false });
      /* ---------- o rosto ---------- */
      const [olX, olY] = P(-0.46, 0.0);
      rostoPerfil({ ex, es: op.olho, olX, olY, cx, cy, r, e, P, pinta, ponto, elC, linha });
      /* ---------- os óculos redondos ---------- */
      const orx = r * 0.27 * op.oculos, ory = orx * 1.04;
      for (let a = 0; a < Math.PI * 2; a += 0.04) for (let w = 0; w < op.linhaOculos; w++) ponto(olX - 0.1 * r + Math.cos(a) * (orx + w) - 0.5, olY + Math.sin(a) * (ory + w) - 0.5, '#16161c');
      linha(olX - 0.1 * r + orx, olY - ory * 0.3, fx - r * 0.3, fy - r * 0.15, '#16161c');
      linha(olX - 0.1 * r - orx * 0.6, olY - ory * 0.15, olX - 0.1 * r - orx * 0.2, olY - ory * 0.6, 'rgba(255,255,255,0.8)');

      /* ---------- pinta os tons, a luz de borda e o contorno ---------- */
      const n = op.tons, corte = CORTE[n], bt = BASE[n];
      const c = DL.mk(W, H), g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data;
      const cheio = new Uint8Array(W * H), luz = op.aro ? new Uint8Array(W * H) : null;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const k = y * W + x, mi = mat[k];
        if (mi < 0 && !cor[k]) continue;
        const m = MATS[mi];
        let R, G, Bb, A = 255;
        if (m) {
          let l = (tom[k] + 0.3) / 1.3;
          if (op.bayer) l += (BAYER[(y % 4) * 4 + (x % 4)] / 16 - 0.5) * 0.12;
          let t = 0; while (t < corte.length && l < corte[t]) t++;
          [R, G, Bb] = RGB[m][bt + t];
          if (cor[k]) { const a = rgba(cor[k]), f = a[3] / 255; R += (a[0] - R) * f; G += (a[1] - G) * f; Bb += (a[2] - Bb) * f; if (luz && a[3] === 255) luz[k] = 2; }
        } else { [R, G, Bb, A] = rgba(cor[k]); if (luz) luz[k] = 2; }
        d[k * 4] = R; d[k * 4 + 1] = G; d[k * 4 + 2] = Bb; d[k * 4 + 3] = A; cheio[k] = 1;
      }
      // a luz de borda: a frente (esquerda) de tudo pega o pôr do sol
      if (luz) {
        const [lr, lg, lb] = rgba('#ffd89a'), f = op.aro === 2 ? 0.85 : 0.7;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const k = y * W + x; if (!cheio[k] || luz[k] === 2) continue;
          const fora = (dx, dy) => { const kk = idx(x + dx, y + dy); return kk < 0 || !cheio[kk]; };
          if (fora(-1, 0) || (fora(0, -1) && fora(-1, -1))) { d[k * 4] += (lr - d[k * 4]) * f; d[k * 4 + 1] += (lg - d[k * 4 + 1]) * f; d[k * 4 + 2] += (lb - d[k * 4 + 2]) * f; }
        }
      }
      // o contorno: preto (como os bonecos do jogo) ou da cor da parte, bem escura
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const k = y * W + x; if (cheio[k]) continue;
        let viz = -1;
        if (x + 1 < W && cheio[k + 1]) viz = k + 1; else if (x > 0 && cheio[k - 1]) viz = k - 1; else if (y + 1 < H && cheio[k + W]) viz = k + W; else if (y > 0 && cheio[k - W]) viz = k - W;
        if (viz < 0) continue;
        const [R, G, Bb] = op.contorno === 'cor' && MATS[mat[viz]] ? RGB[MATS[mat[viz]]][5] : [6, 7, 10];
        d[k * 4] = R; d[k * 4 + 1] = G; d[k * 4 + 2] = Bb; d[k * 4 + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      c.quadril = b.quadril; c.cabeca = [cx, cy, r];
      return c;
    }

    /* o olho, a sobrancelha, a boca e a bochecha, de perfil */
    function rostoPerfil(o) {
      const { ex, es, olX, olY, cx, cy, r, e, P, pinta, ponto, elC, linha } = o;
      const cab = RAMPA.cab[5], escuro = '#24140c', iris = '#5e3a20';
      const tipo = e.pisca ? 'fechado' : ({ normal: 'aberto', feliz: 'feliz', assustado: 'arregalado', preocupado: 'aberto', focado: 'estreito', orgulhoso: 'fechado', semGraca: 'lado', surpreso: 'arregalado', comemorando: 'feliz', animado: 'arregalado', tonto: 'tonto', calmo: 'fechado', relaxado: 'estreito' }[ex] || 'aberto');
      const w = es * 0.9, h = es * 1.2, X = olX - 0.1 * r;
      if (tipo === 'aberto' || tipo === 'arregalado' || tipo === 'lado' || tipo === 'estreito') {
        const k = tipo === 'arregalado' ? 1.2 : 1;
        elC(X, olY, w * k, h * k, '#ffffff');
        const ix = tipo === 'lado' ? X + w * 0.3 : X - w * 0.3, ir = tipo === 'arregalado' ? 0.48 : 0.7;
        elC(ix, olY + h * 0.05, w * ir, h * ir * 0.92, iris);
        elC(ix - 0.15, olY + h * 0.1, w * ir * 0.55, h * ir * 0.55, escuro);
        ponto(ix - w * 0.3, olY - h * 0.3, '#ffffff');
        if (es >= 3) ponto(ix + w * 0.2, olY + h * 0.35, 'rgba(255,255,255,0.7)');
        // a pálpebra de cima (linha grossa) e o cílio no canto
        for (let a = Math.PI * 1.0; a < Math.PI * 1.98; a += 0.05) ponto(X + Math.cos(a) * w * k - 0.5, olY + Math.sin(a) * h * k - 0.5, escuro);
        ponto(X - w * k - 1, olY - h * k * 0.4, escuro);
        if (tipo === 'estreito') for (let y = Math.floor(olY - h - 1); y < olY - h * 0.15; y++) for (let x = Math.floor(X - w - 1); x <= X + w + 1; x++) if (((x + 0.5 - X) / w) ** 2 + ((y + 0.5 - olY) / h) ** 2 <= 1.05) pinta(x, y, 1, 1, RAMPA.pele[3]);
      } else if (tipo === 'feliz') {
        for (let a = Math.PI * 1.08; a < Math.PI * 1.92; a += 0.05) for (const dy of [0, 0.6]) ponto(X + Math.cos(a) * w - 0.5, olY + h * 0.35 + Math.sin(a) * h * 0.85 - 0.5 + dy, escuro);
      } else if (tipo === 'fechado') {
        for (let a = Math.PI * 0.08; a < Math.PI * 0.92; a += 0.05) ponto(X + Math.cos(a) * w - 0.5, olY - h * 0.05 + Math.sin(a) * h * 0.45 - 0.5, escuro);
        ponto(X - w - 1, olY, escuro);
      } else if (tipo === 'tonto') {
        const f = (e.t || 0) * 6;
        for (let a = 0; a < 10; a += 0.2) { const rr = a * w * 0.11; ponto(X + Math.cos(a + f) * rr, olY + Math.sin(a + f) * rr, escuro); }
      }
      // a sobrancelha
      const sy = olY - h * 1.6 - (tipo === 'arregalado' ? 1.2 : 0) - (ex === 'feliz' || ex === 'comemorando' ? 0.7 : 0);
      const inc = { focado: 1.5, preocupado: -1.5, assustado: -1.3, semGraca: -1.3 }[ex] || 0;
      linha(X - w * 1.1, sy + inc * 0.5, X + w * 1.15, sy - inc * 0.5 - 0.5, cab, Math.max(1, Math.round(es * 0.55)));
      // a bochecha corada
      if (['feliz', 'comemorando', 'semGraca', 'orgulhoso'].includes(ex)) elC(...P(-0.5, 0.4), r * 0.14, r * 0.07, 'rgba(255,110,110,0.55)');
      // a boca (entre o nariz e o queixo); o canto vai para trás, à direita
      const [bx, by] = P(-0.93, 0.5), s = r / 13, boca = e.boca | 0;
      const aberta = boca || ['assustado', 'surpreso', 'comemorando', 'animado'].includes(ex);
      if (aberta) {
        const ab = boca === 1 ? 0.7 : boca === 2 ? 1.25 : boca === 3 ? 1.1 : ex === 'assustado' ? 2.0 : ex === 'surpreso' ? 1.6 : 1.4;
        const redonda = boca === 3 || ex === 'surpreso';
        const bw = (redonda ? 1.3 : 2.5) * s, bh = ab * s * 1.5;
        // a boca abre para baixo (o queixo desce) a partir do lábio de cima
        elC(bx + bw * 0.55, by + bh * 0.55, bw, bh, '#3a0f18');
        if (ab > 1 && !redonda) pinta(bx - bw * 0.3, by - 0.2, Math.ceil(bw * 1.6), Math.max(1, Math.round(s * 0.9)), '#ffffff');
        if (ab > 1.05) elC(bx + bw * 0.6, by + bh * 1.0, bw * 0.6, bh * 0.35, '#e0707a');
      } else if (['preocupado', 'semGraca', 'tonto'].includes(ex)) {
        for (let i = 0; i < 3.5 * s; i++) ponto(bx - 0.3 * s + i, by + 0.6 + (Math.floor(i / Math.max(1, s)) % 2), '#6b2430');
      } else if (ex === 'focado') {
        linha(bx - 0.3 * s, by + 0.8, bx + 2.2 * s, by + 0.8, '#6b2430');
      } else {
        linha(bx - 0.3 * s, by + 0.6, bx + 1.4 * s, by + 1.2, '#6b2430'); linha(bx + 1.4 * s, by + 1.2, bx + 2.4 * s, by - 0.2, '#6b2430');
      }
      if (['assustado', 'preocupado', 'semGraca'].includes(ex)) { const u = ((e.t || 0) * 0.8) % 1; const [sx, sy2] = P(-0.25, -0.35 + u * 0.4); elC(sx, sy2, r * 0.07, r * 0.11, '#9ed6f0'); ponto(sx - 0.5, sy2 - r * 0.08, '#ffffff'); }
    }

    /* o braço da frente: a manga, o braço, o antebraço e a mão no gesto */
    function braco(o) {
      const { e, Q, Bc, parte } = o;
      const g = e.gesto || 'nada';
      const [sx, sy] = Q(-0.05, 0.45);
      const P2 = { // cotovelo e mão (em Bc, a partir do ombro)
        nada: [[-0.12, 1.25], [-1.0, 1.7]],
        aponta: [[-0.75, 0.75], [-1.8, 0.25]],
        joinha: [[-0.2, 1.15], [-0.85, 0.5]],
        acena: [[-0.55, 0.9], [-0.8, -0.2]],
        comemora: [[-0.45, -0.3], [-0.6, -1.25]],
        segura: [[0.25, 1.15], [-0.55, 1.4]],
      }[g] || [[-0.12, 1.25], [-1.0, 1.7]];
      const q = (g === 'acena' || g === 'comemora') && e.quadro ? 0.12 : 0;
      const [ex, ey] = [sx + P2[0][0] * Bc, sy + P2[0][1] * Bc], [hx, hy] = [sx + (P2[1][0] + q) * Bc, sy + P2[1][1] * Bc];
      const rb = 0.21 * Bc;
      parte('pele', capsula(sx, sy, ex, ey, rb), (sx + ex) / 2 - rb, (sy + ey) / 2 - rb, rb * 3, rb * 4, () => -0.05);
      parte('pele', capsula(ex, ey, hx, hy, rb * 0.88), (ex + hx) / 2 - rb, (ey + hy) / 2 - rb, rb * 3, rb * 3);
      const mr = rb * 1.18;
      parte('pele', elip(hx, hy, mr, mr * 0.95), hx - mr * 0.4, hy - mr * 0.4, mr * 1.4, mr * 1.4, () => 0.08);
      if (g === 'aponta') parte('pele', capsula(hx, hy, hx - 0.38 * Bc, hy - 0.08 * Bc, 0.07 * Bc), hx - 3, hy - 1, 4, 3, () => 0.15);
      if (g === 'joinha') parte('pele', capsula(hx - 0.02 * Bc, hy, hx - 0.04 * Bc, hy - 0.36 * Bc, 0.075 * Bc), hx - 1, hy - 4, 3, 4, () => 0.15);
      if (g === 'acena' || g === 'comemora') for (let i = 0; i < 4; i++) parte('pele', capsula(hx - mr * 0.6 + i * mr * 0.45, hy - mr * 0.3, hx - mr * 0.9 + i * mr * 0.62, hy - mr * 1.9, 0.055 * Bc), hx - 2, hy - 4, 4, 4, () => 0.12);
      // a manga curta (laranja), cobrindo o ombro e metade do braço
      const mx = sx + (ex - sx) * 0.45, my = sy + (ey - sy) * 0.45;
      parte('polo', capsula(sx + 0.05 * Bc, sy - 0.12 * Bc, mx, my, rb * 1.35), sx - rb, sy - rb, rb * 3.5, rb * 4);
    }

    function rgba(c) {
      if (Array.isArray(c)) return c;
      let v = RGBA.get(c); if (!v) { v = rgbaLe(c); RGBA.set(c, v); } return v;
    }
    function rgbaLe(c) {
      if (c[0] === '#') return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16), 255];
      const m = c.match(/[\d.]+/g).map(Number); return [m[0], m[1], m[2], Math.round((m[3] == null ? 1 : m[3]) * 255)];
    }
    function mistura(a, b, k) { const A = rgba(a), Bb = rgba(b); return '#' + [0, 1, 2].map((i) => Math.round(A[i] + (Bb[i] - A[i]) * k).toString(16).padStart(2, '0')).join(''); }

    return { figura, OPCOES };
  })();
  const OP_HD = Object.assign({}, HD.OPCOES.B, { semCadeira: true, pernas: true });
  const MB_HD = 2;                      // px da tela do cockpit por bloco (a cabeça fica maior que a da 1ª versão)
  // troca de expressão suave: a imagem anterior some em 0,14 s por cima da nova (e o corpo dá um "pulinho" de 1 px)
  const TROCA = { k: null, img: null, antes: null, t0: -9 };
  function desenhaHD(g, x, y, e) {
    const t = e.t || 0, expr = e.expr || 'normal', gesto = e.gesto || (expr === 'comemorando' ? 'comemora' : 'nada');
    const resp = (e.respira || 0) > 0.5 ? 1 : 0, quadro = gesto === 'acena' || gesto === 'comemora' ? e.quadro | 0 : 0;
    const est = { expr, boca: e.boca | 0, pisca: !!e.pisca && expr !== 'tonto', gesto, respira: resp, quadro, t: expr === 'tonto' ? Math.floor(t * 8) / 8 : (expr === 'assustado' || expr === 'preocupado' || expr === 'semGraca') ? Math.floor(t * 6) / 6 : 0 };
    const k = 'hd' + expr + est.boca + (est.pisca ? 1 : 0) + gesto + resp + quadro + est.t;
    const img = guardado(k, () => HD.figura(OP_HD, est));
    // (só conta como troca de expressão quando muda a cara ou o gesto, não a boca falando nem a piscada)
    const kCara = expr + gesto;
    if (kCara !== TROCA.k) { if (TROCA.k != null) { TROCA.antes = TROCA.img; TROCA.t0 = t; } TROCA.k = kCara; }
    TROCA.img = img;
    const mb = MB_HD * (e.escala || 1), [qx, qy] = img.quadril;
    const inc = Math.max(-0.6, Math.min(0.6, e.inclina || 0)), u = t - TROCA.t0;
    const pulo = u >= 0 && u < 0.14 ? -1 : 0;
    const ox = Math.round(x - qx * mb - inc * 6), oy = Math.round(y - qy * mb + pulo);
    const liso = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
    const vira = e.vira != null ? Math.max(0.15, Math.abs(Math.cos(e.vira * Math.PI))) : 1;
    if (vira < 1) { g.save(); g.translate(Math.round(x), 0); g.scale(Math.round(vira * 8) / 8, 1); g.translate(-Math.round(x), 0); }
    g.drawImage(img, ox, oy, img.width * mb, img.height * mb);
    if (TROCA.antes && u >= 0 && u < 0.14) { g.globalAlpha = 1 - u / 0.14; g.drawImage(TROCA.antes, ox, oy, img.width * mb, img.height * mb); g.globalAlpha = 1; }
    if (vira < 1) g.restore();
    g.imageSmoothingEnabled = liso;
    // os extras (estrelas, brilhos, "zz", suor) numa caixa de 22 blocos em volta da cabeça
    const [hcx, hcy, hr] = img.cabeca, mbx = (hr * 2.1 / 22) * mb;
    extras(g, ox + hcx * mb - 11.5 * mbx, oy + hcy * mb - 11 * mbx, Object.assign({}, EXPR[expr] || {}, { suor: 0 }), t, false, mbx);
  }
  // as poses mais usadas ficam prontas antes (uma por vez, com folga entre elas), para não engasgar na primeira vez:
  // começa já na cabine dos passageiros, bem antes de o Tony aparecer
  const FALSO = { drawImage() {}, save() {}, restore() {}, translate() {}, scale() {}, imageSmoothingEnabled: false, globalAlpha: 1 };
  let preparou = false;
  function prepara() {
    if (preparou) return; preparou = true;
    const lista = [];
    for (const gesto of ['nada', 'joinha', 'aponta', 'acena', 'segura', 'comemora']) for (const resp of [0, 0.9]) lista.push({ expr: 'feliz', gesto, respira: resp });
    for (const expr of ['normal', 'feliz', 'focado']) for (const boca of [0, 1, 2, 3]) for (const resp of [0, 0.9]) lista.push({ expr, boca, respira: resp });
    for (const expr of ['normal', 'feliz', 'focado']) for (const resp of [0, 0.9]) lista.push({ expr, pisca: 1, respira: resp });
    let i = 0;
    const passo = () => { if (i < lista.length) { desenhaHD(FALSO, 0, 0, Object.assign({ t: 0 }, lista[i++])); setTimeout(passo, 90); } else TROCA.k = null; };
    setTimeout(passo, 400);
  }
  /* ------------------------------------------------------------------ */
  /* Guardar e desenhar                                                  */
  /* ------------------------------------------------------------------ */
  const CACHE = new Map();
  const guardado = (k, f) => { let v = CACHE.get(k); if (!v) { if (CACHE.size > 260) CACHE.clear(); v = f(); CACHE.set(k, v); } return v; };
  // a caixa da cabeça fica com o pescoço em cima do tronco
  const CAB = { perfil: [7, 6], frente: [7, 6] };
  function desenha(g, x, y, e) {
    e = e || {};
    if ((e.quem || 'tony') === 'tony') return desenhaHD(g, x, y, e);
    const p = PESSOAS[e.quem || 'tony'], ex = EXPR[e.expr] || EXPR.normal, cab = e.cabeca === 'frente' ? 'frente' : 'perfil';
    const gesto = e.gesto || (e.expr === 'comemorando' ? 'comemora' : 'nada'), t = e.t || 0, fase = Math.floor(t * 8) % 4;
    const boca = e.boca | 0, pisca = !!e.pisca, quadro = e.quadro | 0;
    const kc = (e.quem || 'tony') + cab + (e.expr || 'normal') + boca + (pisca ? 1 : 0) + (ex.olho === 'espiral' ? fase : '');
    const imgCab = guardado('c' + kc, () => (cab === 'frente' ? cabecaFrente : cabecaPerfil)(p, ex, boca, pisca, fase));
    const imgCorpo = guardado('b' + (e.quem || 'tony') + gesto, () => corpo(p, gesto));
    const imgBraco = guardado('a' + (e.quem || 'tony') + gesto + quadro, () => bracoFrente(p, gesto, quadro));
    // o ponto do quadril (AX, AY) fica em (x, y); respirar sobe os ombros 1 px, o avião inclinando balança o corpo
    // (a cabeça atrasa um pouco: vai mais longe que o tronco); orgulhoso, o queixo sobe
    const mb = MB * (e.escala || 1), ox = Math.round(x - AX * mb), oy = Math.round(y - AY * mb);
    const resp = (e.respira || 0) > 0.5 ? -1 : 0, inc = Math.max(-0.6, Math.min(0.6, e.inclina || 0));
    const dxC = Math.round(-inc * 5), dxH = Math.round(-inc * 9), dyH = (ex.queixo ? -2 : 0) + resp;
    const liso = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
    // a cadeira girando (vira: 0..1): o corpo todo afina e volta, em volta do quadril
    const vira = e.vira != null ? Math.max(0.15, Math.abs(Math.cos(e.vira * Math.PI))) : 1;
    if (vira < 1) { g.save(); g.translate(Math.round(x), 0); g.scale(Math.round(vira * 8) / 8, 1); g.translate(-Math.round(x), 0); }
    g.drawImage(imgCorpo, ox + dxC, oy + resp, GW * mb, GH * mb);
    const hx = ox + Math.round(CAB[cab][0] * mb) + dxH, hy = oy + Math.round(CAB[cab][1] * mb) + dyH;
    g.drawImage(imgCab, hx, hy, GW * mb, GH * mb);
    g.drawImage(imgBraco, ox + dxC, oy + resp, GW * mb, GH * mb);
    if (vira < 1) g.restore();
    g.imageSmoothingEnabled = liso;
    extras(g, hx, hy, ex, t, cab === 'frente', mb);
  }
  // só a cabeça e os ombros, de frente (quem espia pela porta): x, y = o meio do queixo; e = { expr, boca, pisca, t, acena }
  function rosto(g, x, y, quem, e) {
    e = e || {};
    const p = PESSOAS[quem] || PESSOAS.comissaria, ex = EXPR[e.expr] || EXPR.normal, boca = e.boca | 0, pisca = !!e.pisca;
    const img = guardado('r' + quem + (e.expr || 'normal') + boca + (pisca ? 1 : 0), () => {
      const [c, g2] = folha();
      // os ombros (o uniforme) com a gola e o crachá, embaixo da cabeça
      g2.fillStyle = p.roupa; poly(g2, [[3, 30], [8, 25], [16, 25], [21, 30], [22, 60], [2, 60]]); B(g2, 2, 44, 20, 1, p.roupaS); B(g2, 11, 45, 2, 15, p.roupaS);
      tinge(c, (x2, y2) => x2 <= 5 && y2 >= 26, p.roupaL); tinge(c, (x2, y2) => x2 >= 18 && y2 >= 26, p.roupaS);
      B(g2, 9, 25, 6, 2, p.gola); B(g2, 10, 27, 4, 2, p.gola); B(g2, 11, 29, 2, 2, ROSA);
      if (p.cracha) { B(g2, 16, 31, 4, 3, '#ffffff'); B(g2, 16, 31, 4, 1, '#c8cdd6'); B(g2, 17, 32, 2, 1, ROSA); }
      const ombros = contorno(c);
      const cab = cabecaFrente(p, ex, boca, pisca, 0);
      const o = DL.mk(GW, GH), og = o.getContext('2d');
      og.drawImage(ombros, 0, 0); og.drawImage(cab, 0, 4);
      return o;
    });
    const mb = MB * (e.escala || 1), liso = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
    g.drawImage(img, Math.round(x - 11.5 * mb), Math.round(y - 24 * mb), GW * mb, GH * mb);
    g.imageSmoothingEnabled = liso;
    // a mão acenando (à esquerda do rosto, dentro da fresta da porta)
    if (e.acena) {
      const q = Math.sin((e.t || 0) * 9) > 0 ? 1 : 0, mx = x + (-15 + q) * mb, my = y - 8 * mb;
      const m = guardado('m' + quem + q, () => { const [c, g2] = folha(); mao(g2, p, 4, 6, 'aberta', q); M(g2, 4, 8, 5, 14, 1.8, p.pele); B(g2, 2, 12, 6, 3, p.roupa); return contorno(c); });
      g.imageSmoothingEnabled = false; g.drawImage(m, Math.round(mx - 4 * mb), Math.round(my - 6 * mb), GW * mb, GH * mb); g.imageSmoothingEnabled = liso;
    }
  }
  // a boca falando um texto que vai sendo digitado: abre nas vogais (2 ou 3), meio aberta nas consoantes, fecha no espaço
  function boca(texto, n) {
    const ch = (texto || '').charAt(Math.max(0, Math.floor(n) - 1)).toLowerCase();
    if (!ch || ' .,!?…-'.includes(ch)) return 0;
    if ('oóôu'.includes(ch)) return 3;
    if ('aáãâeéêiíy'.includes(ch)) return 2;
    return 1;
  }

  /* ------------------------------------------------------------------ */
  /* O Tony pequeno (o boneco do motor), para as cenas: da primeira versão */
  /* ------------------------------------------------------------------ */
  const LOOK = { skin: '#f2c09a', hair: '#6b3e22', hairStyle: 'short', shirt: '#f07a2a', pants: '#3b4250', shoes: '#2a2f38' };
  const QP = {};
  function bonecoPequeno(fechado) {
    const k = fechado ? 'f' : 'a';
    if (QP[k]) return QP[k];
    const AXp = DL.CHAR.AX, HY = DL.CHAR.AY - 23, TY = DL.CHAR.AY - 13, W = DL.CHAR.FW, H = DL.CHAR.FH;
    const c = DL.mk(W, H), g = c.getContext('2d');
    const hairL = DL.shade(LOOK.hair, 0.22), hairD = DL.shade(LOOK.hair, -0.35);
    const q = DL.mk(W, H), qg = q.getContext('2d');
    R(qg, AXp - 4, HY - 2, 8, 1, LOOK.hair); R(qg, AXp - 1, HY - 3, 5, 1, LOOK.hair); R(qg, AXp - 3, HY - 2, 3, 1, hairL); R(qg, AXp, HY - 3, 2, 1, hairL); R(qg, AXp + 3, HY - 2, 1, 1, hairD);
    const cont = DL.mk(W, H), cg = cont.getContext('2d');
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) cg.drawImage(q, dx, dy);
    cg.globalCompositeOperation = 'source-in'; cg.fillStyle = DL.charOutline(); cg.fillRect(0, 0, W, H);
    g.drawImage(cont, 0, 0); g.drawImage(DL.charFrame(LOOK, 'down', 'idle', fechado), 0, 0); g.drawImage(q, 0, 0);
    for (const x of [AXp - 4, AXp + 1]) { R(g, x + 1, HY + 4, 2, 1, COR.oculos); R(g, x + 1, HY + 7, 2, 1, COR.oculos); R(g, x, HY + 5, 1, 2, COR.oculos); R(g, x + 3, HY + 5, 1, 2, COR.oculos); R(g, x + 2, HY + 5, 1, 1, COR.lente); }
    R(g, AXp, HY + 5, 1, 1, COR.oculos);
    R(g, AXp - 3, TY, 2, 1, COR.gola); R(g, AXp + 1, TY, 2, 1, COR.gola); R(g, AXp - 2, TY + 1, 1, 1, COR.gola); R(g, AXp + 1, TY + 1, 1, 1, COR.gola);
    return (QP[k] = c);
  }

  DL.Tony = { desenha, rosto, boca, EXPR, GESTOS, MB, AX, AY, LOOK, boneco: bonecoPequeno, prepara };
})();
