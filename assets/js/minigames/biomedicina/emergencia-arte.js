/* Trivento Experience — BIOMEDICINA · a ARTE do "EMERGÊNCIA!" (Bio.EArte).
   Pixel art desenhado por código, no estilo dos bonecos do jogo (blocos nítidos, contorno escuro, paleta curta).
   As cenas de filme (aberturas) são desenhadas num canvas pequeno do tamanho da "cena" (SW × SH) e ampliadas
   em escala inteira (Bio.EArte.filme). As telas das fases desenham direto no canvas do minigame. */
(function () {
  'use strict';
  const DL = window.DL, Bio = DL.Bio, C = Bio.COR, R = Bio.R;
  const EA = (Bio.EArte = Bio.EArte || {});
  const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  EA.hash = hash;
  // as cores do boneco do jogador (DL.LOOKS.player) e das roupas
  const LOOK = () => (DL.meuLook && DL.meuLook()) || (DL.LOOKS && DL.LOOKS.player) || { skin: '#f2c8a0', hair: '#2a1c16', shirt: '#7c3aed', pants: '#232a36', shoes: '#eceff3' };
  const escurece = (c, k) => { const [r, g, b] = Bio.hex(c); const f = (v) => Math.max(0, Math.min(255, Math.round(v * (1 - k)))); return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')'; };
  EA.escurece = escurece;

  /* ================================================================ o FILME: cena pequena ampliada */
  // escolhe a escala u e o tamanho da cena (SW × SH) para encher a tela; desenha(gc, SW, SH, t) pinta a cena
  let filmeCv = null;
  EA.filme = function (g, t, desenha) {
    // (celular em pé: escala 2 e a cena estreita, mais perto)
    const W = Bio.W, H = Bio.H, u = Bio.emPe() ? (W >= 180 ? 2 : 1) : Math.max(1, Math.round(Math.min(W, H * 1.6) / 200));
    const SW = Math.ceil(W / u), SH = Math.ceil(H / u);
    if (!filmeCv || filmeCv.width !== SW || filmeCv.height !== SH) filmeCv = Bio.mk(SW, SH);
    const gc = filmeCv.getContext('2d');
    gc.setTransform(1, 0, 0, 1, 0, 0);
    gc.imageSmoothingEnabled = false;
    gc.clearRect(0, 0, SW, SH);
    const info = desenha(gc, SW, SH, t) || {};
    g.drawImage(filmeCv, 0, 0, SW * u, SH * u);
    return Object.assign({ u, SW, SH }, info);
  };

  /* ================================================================ CENA DA PESCARIA (abertura da cobra) */
  // céu, floresta em camadas, rio com ondinhas, margem de terra, vara com a boia, o pescador da cintura para baixo
  EA.pescaria = function (g, SW, SH, t, o) {
    o = o || {};
    const chao = Math.round(SH * 0.62);
    // céu
    const ceu = ['#8fd3f0', '#a3dcf2', '#b8e5f4', '#cdeef5'];
    for (let i = 0; i < ceu.length; i++) R(g, 0, Math.floor(i * SH * 0.3 / ceu.length), SW, Math.ceil(SH * 0.3 / ceu.length) + 1, ceu[i]);
    R(g, 0, Math.round(SH * 0.3), SW, SH, '#cdeef5');
    // nuvenzinhas
    for (let i = 0; i < 3; i++) { const x = ((i * 71 + t * 4) % (SW + 40)) - 20, y = 6 + i * 7; R(g, x, y, 16, 3, '#ffffff'); R(g, x + 3, y - 2, 8, 2, '#ffffff'); }
    // floresta: 3 camadas de copas (do fundo para a frente)
    const camadas = [['#5f9e6e', 0.30, 9, 0.3], ['#3f7f4f', 0.38, 11, 0.6], ['#2a6338', 0.46, 13, 1]];
    camadas.forEach(([cor, base, alt, par], k) => {
      const y0 = Math.round(SH * base);
      for (let x = 0; x < SW; x++) {
        const xx = x + Math.round(t * 2 * par);
        const h = Math.round(alt * (0.55 + 0.45 * Math.abs(Math.sin(xx * 0.09 + k * 2.1)) + 0.25 * hash(Math.floor(xx / 3) + k * 99)));
        R(g, x, y0 - h, 1, SH, cor);
      }
      // brilhinhos nas copas
      for (let x = 2; x < SW; x += 7) if (hash(x + k * 31) > 0.6) R(g, x, y0 - alt + 2, 1, 1, escurece(cor, -0.25));
    });
    // o rio (no meio, atrás) e a margem de terra (na frente, de ponta a ponta)
    const rioY = Math.round(SH * 0.47);
    R(g, 0, rioY, SW, chao - rioY + 4, '#3a8fd0');
    for (let y = rioY; y < chao + 4; y += 3) R(g, 0, y, SW, 1, y % 2 ? '#3584c4' : '#4096d6');
    R(g, 0, rioY, SW, 1, '#7cc4f0');
    // ondinhas animadas
    for (let i = 0; i < 22; i++) {
      const y = rioY + 2 + Math.floor(hash(i) * (chao - rioY - 2)), x = ((hash(i + 50) * SW + t * (5 + (i % 3) * 3)) % (SW + 10)) - 6;
      R(g, x, y, 4, 1, '#bfe6ff'); R(g, x + 1, y - 1, 2, 1, '#e8f6ff');
    }
    // a margem (terra com a grama na beirada)
    R(g, 0, chao, SW, SH - chao, '#7a5232');
    R(g, 0, chao - 2, SW, 3, '#5fa648'); R(g, 0, chao - 2, SW, 1, '#8ccf5f');
    for (let x = 0; x < SW; x += 3) if (hash(x) > 0.45) R(g, x, chao - 4, 1, 2, '#5fa648');
    for (let i = 0; i < 26; i++) { const x = Math.floor(hash(i + 9) * SW), y = chao + 4 + Math.floor(hash(i + 19) * (SH - chao - 5)); R(g, x, y, 2, 1, '#6a4428'); }
    for (let i = 0; i < 6; i++) { const x = Math.floor(hash(i + 70) * SW), y = chao + 6 + Math.floor(hash(i + 80) * (SH - chao - 10)); R(g, x, y, 3, 2, '#9b7a5a'); R(g, x, y, 3, 1, '#b8987a'); }
    // tufos de grama e florzinhas no barranco
    for (let i = 0; i < 14; i++) {
      const x = Math.floor(hash(i + 300) * SW), y = chao + 10 + Math.floor(hash(i + 310) * (SH - chao - 14));
      R(g, x, y - 3, 1, 3, '#4f8f3c'); R(g, x + 2, y - 4, 1, 4, '#5fa648'); R(g, x + 4, y - 2, 1, 2, '#4f8f3c');
      if (i % 4 === 0) { R(g, x + 1, y - 6, 2, 2, i % 8 ? '#ffd23a' : '#ffffff'); }
    }
    // a caixa de pesca vermelha e o balde, na frente
    const cxp = Math.round(SW * 0.86), cyp = Math.min(SH - 8, chao + 22);
    R(g, cxp - 1, cyp - 1, 16, 10, C.contorno); R(g, cxp, cyp, 14, 8, '#c8322c'); R(g, cxp, cyp, 14, 2, '#e8564a'); R(g, cxp + 5, cyp - 3, 4, 3, C.contorno); R(g, cxp + 6, cyp - 2, 2, 1, '#9aa1ad');
    const bx = Math.round(SW * 0.5), by = Math.min(SH - 9, chao + 16);
    R(g, bx - 1, by - 1, 12, 11, C.contorno); R(g, bx, by, 10, 9, '#3d7fd6'); R(g, bx, by, 10, 2, '#7fb2f0'); R(g, bx + 1, by - 3, 8, 1, C.contorno);
    R(g, bx + 2, by + 1, 6, 1, '#bfe6ff');
    // a vara de pescar (vem de cima, das mãos do pescador) e a linha até a boia vermelha
    const pe = { x: Math.round(SW * (SW < 130 ? 0.64 : 0.72)), y: chao + 6 };
    const ponta = [Math.round(SW * 0.16), Math.round(SH * 0.12)], cabo = [pe.x - 4, pe.y - 50];
    linha(g, cabo[0], cabo[1], ponta[0], ponta[1], '#5c3a24', 2);
    const boia = [Math.round(SW * 0.22), Math.round((rioY + chao) / 2) + Math.round(Math.sin(t * 3) * 1)];
    linha(g, ponta[0], ponta[1], boia[0], boia[1] - 3, 'rgba(255,255,255,0.7)', 1);
    R(g, boia[0] - 2, boia[1] - 3, 5, 3, '#e23b3b'); R(g, boia[0] - 2, boia[1], 5, 2, '#ffffff'); R(g, boia[0], boia[1] - 5, 1, 2, '#1b1422');
    R(g, boia[0] - 4, boia[1] + 2, 9, 1, '#bfe6ff');
    // o pescador, da cintura para baixo
    pescador(g, pe.x, pe.y, o.marcas || 0, o.inchado || 0, o.treme || 0);
    return { pe };
  };
  // as pernas do pescador (estilo boneco: bloco = 3 px), com a barra da calça dobrada e o tornozelo à mostra
  function pescador(g, cx, chao, marcas, inchado, treme) {
    const L = LOOK(), b = 3, dx = treme ? Math.round(Math.sin(treme * 50) * 1) : 0;
    const s = Bio.spr('pescador:' + L.pants + L.skin, 16, 19, (gg) => {
      const calca = L.pants, calcaC = escurece(L.pants, -0.45), calcaE = escurece(L.pants, 0.3), cinto = '#5c3a24', tenis = L.shoes || '#eceff3';
      R(gg, 1, 0, 14, 2, L.shirt || '#7c3aed'); R(gg, 1, 0, 14, 1, escurece(L.shirt || '#7c3aed', -0.3));  // a barra da camiseta
      R(gg, 1, 2, 14, 1, cinto); R(gg, 7, 2, 2, 1, '#d8b04a');
      R(gg, 1, 3, 14, 3, calca); R(gg, 7, 4, 2, 2, calcaE);  // o quadril
      R(gg, 1, 6, 5, 7, calca); R(gg, 10, 6, 5, 7, calca);  // as duas pernas, separadas
      R(gg, 2, 6, 1, 6, calcaC); R(gg, 11, 6, 1, 6, calcaC); R(gg, 5, 6, 1, 7, calcaE); R(gg, 14, 6, 1, 7, calcaE);
      R(gg, 2, 9, 3, 1, calcaE); R(gg, 11, 9, 3, 1, calcaE);  // o joelho
      R(gg, 1, 12, 5, 1, calcaC); R(gg, 10, 12, 5, 1, calcaC);  // a barra dobrada
      R(gg, 2, 13, 3, 2, L.skin); R(gg, 11, 13, 3, 2, L.skin);  // os tornozelos
      R(gg, 0, 15, 6, 3, tenis); R(gg, 10, 15, 6, 3, tenis);  // os tênis
      R(gg, 0, 15, 6, 1, '#ffffff'); R(gg, 10, 15, 6, 1, '#ffffff'); R(gg, 2, 16, 2, 1, '#9aa1ad'); R(gg, 12, 16, 2, 1, '#9aa1ad');
      R(gg, 0, 18, 6, 1, '#7d8796'); R(gg, 10, 18, 6, 1, '#7d8796');
    }, true);
    const x = cx - 24 + dx, y = chao - s.height * b + b;
    g.drawImage(s, x, y, s.width * b, s.height * b);
    // a perna da frente (a esquerda da tela) recebe a picada: o tornozelo incha e fica vermelho
    const ax = x + 3 * b, ay = y + 14 * b;
    if (inchado > 0) { g.globalAlpha = Math.min(1, inchado); R(g, ax - 2, ay - 1, 3 * b + 4, 2 * b + 2, '#e0806a'); R(g, ax - 1, ay, 3 * b + 2, 2 * b, '#ef9a84'); g.globalAlpha = 1; }
    if (marcas > 0) { g.globalAlpha = Math.min(1, marcas); R(g, ax + 1, ay + 2, 2, 2, '#b3121c'); R(g, ax + 5, ay + 2, 2, 2, '#b3121c'); g.globalAlpha = 1; }
  }
  EA.pescador = pescador;
  function linha(g, x0, y0, x1, y1, cor, w) {
    g.fillStyle = cor;
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0;
    for (let i = 0; i <= n; i++) { const k = n ? i / n : 0; g.fillRect(Math.round(x0 + (x1 - x0) * k), Math.round(y0 + (y1 - y0) * k), w || 1, w || 1); }
  }
  EA.linha = linha;

  /* ================================================================ A COBRA (jararaca: olivácea, cabeça triangular) */
  // (hx, hy) = o focinho; ergue 0..1 levanta a cabeça; fase = a onda do corpo; dir 1 = olha para a direita
  EA.cobra = function (g, hx, hy, t, o) {
    o = o || {};
    const ergue = o.ergue || 0, n = 18, passo = 2.6, dir = o.dir || 1;
    const cor = '#7d8a3a', corE = '#5a6426', corC = '#a3ae5a', mancha = '#3b4318', barriga = '#d8cf8a';
    // os pontos do corpo (do pescoço ao rabo): onda de lado a lado e o pescoço levantado
    const P = [];
    for (let i = 1; i <= n; i++) {
      const lev = ergue * Math.max(0, 1 - i / 7) * 13;
      P.push([hx - dir * (i * passo + 4), hy + Math.sin(t * 9 - i * 0.65) * (i > 3 ? 1.5 : 0.5) - lev, i > n - 5 ? 1 + (n - i) * 0.35 : 2.5]);
    }
    for (const [x, y, r] of P) Bio.disco(g, Math.round(x), Math.round(y), Math.round(r + 1), C.contorno);
    for (const [x, y, r] of P) Bio.disco(g, Math.round(x), Math.round(y), Math.round(r), cor);
    P.forEach(([x, y, r], i) => {
      R(g, Math.round(x - 1), Math.round(y + r - 1), 2, 1, barriga);
      if (i % 3 === 1 && r > 2) { R(g, Math.round(x - 1), Math.round(y - 2), 3, 1, mancha); R(g, Math.round(x), Math.round(y - 1), 1, 1, mancha); } // as marcas em "V"
      if (i % 3 === 0) R(g, Math.round(x), Math.round(y - r + 1), 1, 1, corC);
    });
    // a cabeça triangular (larga atrás, fina no focinho)
    const cy = Math.round(hy - ergue * 13), cx = Math.round(hx);
    const lin = [[0, 2], [-1, 3], [-2, 4], [-3, 5], [-4, 6], [-5, 7], [-6, 8], [-7, 8], [-8, 7], [-9, 5]]; // [dx, altura]
    for (const [dxi, h] of lin) R(g, cx + dxi * dir, cy - Math.ceil(h / 2) - 1, 1, h + 2, C.contorno);
    R(g, cx + dir, cy - 1, 1, 2, C.contorno);
    for (const [dxi, h] of lin) R(g, cx + dxi * dir, cy - Math.ceil(h / 2), 1, h, cor);
    for (let i = -8; i <= -2; i++) R(g, cx + i * dir, cy - Math.ceil((lin[-i] ? lin[-i][1] : 6) / 2), 1, 1, corC);
    R(g, cx - 7 * dir, cy - 1, 1, 2, corE); R(g, cx - 6 * dir, cy + 2, 3 * dir, 1, barriga);
    // o olho e a língua
    R(g, cx - 4 * dir, cy - 2, 2 * dir, 2, '#ffe14a'); R(g, cx - 3 * dir - (dir < 0 ? 1 : 0), cy - 1, 1, 1, '#1b1422');
    if (o.lingua || Math.floor(t * 3) % 3 === 0) { R(g, cx + 2 * dir - (dir < 0 ? 1 : 0), cy, 2, 1, '#e23b3b'); R(g, cx + 4 * dir, cy - 1, 1, 1, '#e23b3b'); R(g, cx + 4 * dir, cy + 1, 1, 1, '#e23b3b'); }
    if (o.boca) { R(g, cx - 1 * dir, cy + 1, 1, 2, '#ffffff'); R(g, cx - 3 * dir, cy + 1, 1, 2, '#ffffff'); }
  };

  /* ================================================================ O PACIENTE NA MACA */
  // estado: { pe: 0..1 inchado/vermelho, marcas: true, braco: 0..1 (picada de abelha), roxo: 0..1, rosto: 0..1 }
  // o paciente deitado de lado (cabeça à esquerda) em blocos de 1 px, ampliado por u
  EA.maca = function (g, x, y, u, est, t) {
    est = est || {};
    const L = LOOK();
    // a maca: colchão claro, estrutura de metal e rodinhas
    const W = 64, mx = x, my = y;
    R(g, mx, my + 12 * u, W * u, 3 * u, C.contorno);
    R(g, mx + u, my + 12 * u, (W - 2) * u, 2 * u, '#c9d4de');
    R(g, mx + u, my + 12 * u, (W - 2) * u, u, '#e9f0f6');
    R(g, mx + 2 * u, my + 15 * u, (W - 4) * u, u, '#7d8796');
    for (const px of [5, W - 7]) {
      R(g, mx + px * u, my + 15 * u, 2 * u, 7 * u, '#7d8796'); R(g, mx + px * u, my + 15 * u, u, 7 * u, '#a9b2bf');
      R(g, mx + (px - 1) * u, my + 21 * u, 4 * u, 3 * u, C.contorno); R(g, mx + px * u, my + 22 * u, 2 * u, u, '#4d5160');
    }
    // o travesseiro
    R(g, mx + 2 * u, my + 9 * u, 11 * u, 3 * u, C.contorno); R(g, mx + 3 * u, my + 9 * u, 9 * u, 2 * u, '#ffffff');
    // o corpo (sprite com contorno, guardado)
    const s = Bio.spr('deitado:' + L.skin + L.shirt + L.pants, 54, 12, (gg) => {
      const pele = L.skin, cab = L.hair || '#2a1c16', cam = L.shirt || '#7c3aed', cal = L.pants || '#232a36';
      // cabeça (de perfil, olhando para cima)
      R(gg, 2, 1, 8, 8, pele); R(gg, 1, 0, 6, 4, cab); R(gg, 1, 4, 2, 4, cab);
      R(gg, 7, 3, 1, 1, '#1b1422'); R(gg, 9, 5, 1, 1, escurece(pele, 0.15));
      // o pescoço e a camiseta
      R(gg, 10, 6, 2, 3, pele);
      R(gg, 12, 3, 16, 7, cam); R(gg, 12, 3, 16, 1, escurece(cam, -0.3)); R(gg, 13, 9, 14, 1, escurece(cam, 0.25));
      // o braço por cima do corpo e a mão
      R(gg, 15, 6, 11, 2, escurece(cam, 0.12)); R(gg, 26, 6, 3, 2, pele);
      // a calça
      R(gg, 28, 4, 20, 6, cal); R(gg, 28, 4, 20, 1, escurece(cal, -0.35)); R(gg, 38, 7, 10, 1, escurece(cal, -0.2));
      // o pé descalço, para cima
      R(gg, 48, 5, 3, 5, pele); R(gg, 50, 1, 3, 5, pele); R(gg, 52, 1, 1, 2, escurece(pele, 0.12));
    }, true);
    const bx = mx + 4 * u, by = my + 2 * u;
    g.drawImage(s, bx, by, s.width * u, s.height * u);
    // o pé inchado e vermelho, com as duas marcas
    const pe = est.pe || 0;
    if (pe > 0.02) {
      const px = bx + 49 * u, py = by + 1 * u, k = pe, pulsa = 1 + Math.round(Math.sin((t || 0) * 4) * 0.5 * k);
      g.globalAlpha = Math.min(1, k * 1.2);
      R(g, px - u * pulsa, py - u, (5 + 2 * pulsa) * u, 10 * u, C.contorno);
      R(g, px - u * pulsa + u, py, (5 + 2 * pulsa - 2) * u, 8 * u, '#ef8f78');
      R(g, px, py + u, 2 * u, 3 * u, '#f7b3a0');
      g.globalAlpha = 1;
    }
    if (est.marcas) { const px = bx + 50 * u, py = by + 6 * u; R(g, px, py, u, u, '#b3121c'); R(g, px + 2 * u, py, u, u, '#b3121c'); }
    // o braço com a picada (abelha): vermelho e um pontinho
    const br = est.braco || 0;
    if (br > 0.02) { g.globalAlpha = Math.min(1, br); R(g, bx + 22 * u, by + 5 * u, 5 * u, 4 * u, '#ef8f78'); g.globalAlpha = 1; R(g, bx + 24 * u, by + 6 * u, u, u, '#1b1422'); }
    // o rosto inchado (alergia grave)
    const ro = est.rosto || 0;
    if (ro > 0.02) { g.globalAlpha = Math.min(0.85, ro); R(g, bx + 3 * u, by + 2 * u, 8 * u, 8 * u, '#ef8f78'); g.globalAlpha = 1; }
    // manchas pelo corpo (alergia grave) e a falta de ar (bolinhas saindo da boca, ofegante)
    if (est.manchas) for (let i = 0; i < 9; i++) R(g, bx + (13 + Math.floor(hash(i + 60) * 30)) * u, by + (3 + Math.floor(hash(i + 70) * 6)) * u, u, u, '#d8433b');
    if (est.ar) { const k = Math.floor((t || 0) * 3) % 3; for (let i = 0; i <= k; i++) R(g, bx + (5 + i * 2) * u, by - (2 + i * 2) * u, u, u, '#7fb2f0'); }
    // o roxo no braço (hematoma)
    const rx = est.roxo || 0;
    if (rx > 0.02) { g.globalAlpha = Math.min(1, rx); R(g, bx + 20 * u, by + 5 * u, 5 * u, 3 * u, '#7b4bc4'); R(g, bx + 21 * u, by + 6 * u, 3 * u, u, '#9a6ad8'); g.globalAlpha = 1; }
    return { w: W * u, h: 24 * u, pe: [bx + 51 * u, by + 5 * u], peito: [bx + 20 * u, by + 5 * u] };
  };
  EA.MACA_W = 64; EA.MACA_H = 24;

  /* ================================================================ FUNDOS DAS FASES */
  // pronto-socorro: parede verde-água, faixa, piso xadrez e uma janelinha
  EA.fundoHospital = function (g, W, H, t) {
    R(g, 0, 0, W, H, '#cfe9e4');
    for (let x = 0; x < W; x += 24) R(g, x, 0, 1, H, 'rgba(120,170,160,0.18)');
    const faixa = Math.round(H * 0.58);
    R(g, 0, faixa, W, 4, '#58a99a'); R(g, 0, faixa + 4, W, 1, '#3f8577');
    const piso = Math.round(H * 0.78);
    for (let y = piso; y < H; y += 8) for (let x = ((y / 8) % 2) * 8; x < W; x += 16) R(g, x, y, 8, 8, '#e2ece9');
    R(g, 0, piso, W, H - piso, 'rgba(160,190,185,0.35)');
    R(g, 0, piso, W, 1, '#8fb4ad');
    // a janela com o céu
    const jw = 36, jx = 14, jy = Bio.ALT_BARRA + 26;
    if (W > 230) { Bio.caixa(g, jx, jy, jw, 28, '#9fd8f5', { sombra: false }); R(g, jx + jw / 2 - 1, jy + 2, 2, 24, C.contorno); R(g, jx + 2, jy + 13, jw - 4, 2, C.contorno); R(g, jx + 5, jy + 5, 6, 2, '#ffffff'); }
  };
  // laboratório: parede clara com azulejos, bancada marrom
  EA.fundoLab = function (g, W, H, t) {
    R(g, 0, 0, W, H, '#eef1f3');
    for (let y = Bio.ALT_BARRA; y < H; y += 10) R(g, 0, y, W, 1, '#dfe4e8');
    for (let y = Bio.ALT_BARRA; y < H; y += 10) for (let x = ((y / 10) % 2) * 10; x < W; x += 20) R(g, x, y, 1, 10, '#dfe4e8');
    const by = Math.round(H * 0.7);
    R(g, 0, by, W, H - by, '#8a5a3a'); R(g, 0, by, W, 3, '#b07a50'); R(g, 0, by + 3, W, 1, '#5c3a24');
    for (let x = 4; x < W; x += 26) R(g, x, by + 9, 14, 1, 'rgba(0,0,0,0.12)');
    return by;
  };

  /* ================================================================ O ANALISADOR e os TUBOS */
  // a máquina: caixa cinza com a tela, o nome e a fenda do tubo em cima. (x, base) = canto esquerdo no tampo
  EA.analisador = function (g, x, base, w, h, t, o) {
    o = o || {};
    const y = base - h;
    Bio.caixa(g, x, y, w, h, '#c7ccd6');
    R(g, x + 2, y + h - 12, w - 4, 10, '#a9b0bd'); R(g, x + 2, y + h - 12, w - 4, 1, '#8b93a3');
    // a fenda (o tubo entra aqui) piscando quando é a hora
    const fx = x + 10, fy = y - 2;
    R(g, fx - 2, fy - 2, 14, 6, C.contorno); R(g, fx, fy, 10, 2, '#1b1422');
    if (o.chama && Math.floor(t * 3) % 2) { R(g, fx - 3, fy - 3, 16, 1, C.amarelo); R(g, fx - 3, fy + 4, 16, 1, C.amarelo); }
    // a tela
    const tx = x + 26, ty = y + 6, tw = w - 32, th = h - 22;
    Bio.caixa(g, tx, ty, tw, th, o.tela || '#173a2e', { sombra: false, luz: 'rgba(255,255,255,0.15)' });
    // o nome
    Bio.escreve(g, o.nome || 'ANALISADOR', x + w / 2, y + h - 10, C.tinta, { alinha: 'c' });
    // luzinhas
    R(g, x + 6, y + 8, 3, 3, Math.floor(t * 2) % 2 ? C.verde : '#1f5a2f'); R(g, x + 6, y + 14, 3, 3, o.ocupado && Math.floor(t * 6) % 2 ? C.amarelo : '#5a4a12');
    return { fenda: [fx + 5, fy], tela: [tx, ty, tw, th] };
  };
  // um tubo de ensaio com sangue. estado: 'liquido' | 'coagulado' | 'escorre'. k = quanto já coagulou (0..1)
  EA.tubo = function (g, x, y, t, o) {
    o = o || {};
    const w = 8, h = 26;
    R(g, x, y, w, h, C.contorno);
    R(g, x + 1, y + 6, w - 2, h - 8, '#e8f4fa');
    R(g, x + 1, y + h - 2, w - 2, 1, C.contorno);
    // a tampa roxa
    R(g, x - 1, y, w + 2, 6, C.contorno); R(g, x, y + 1, w, 4, o.tampa || '#7b4bc4'); R(g, x, y + 1, w, 1, '#a982e3');
    // o sangue
    const k = o.coagula || 0, sy = y + 10, sh = h - 12;
    const cor = k > 0 ? mistura('#c4202a', '#5e0d12', k) : '#c4202a';
    R(g, x + 1, sy, w - 2, sh, cor);
    R(g, x + 1, sy, 1, sh, 'rgba(255,255,255,0.35)');
    if (k > 0.3) { // a "rede" que fecha (coagulou)
      g.globalAlpha = Math.min(1, (k - 0.3) * 1.6);
      for (let j = 0; j < sh; j += 3) for (let i = (j / 3) % 2; i < w - 2; i += 2) R(g, x + 1 + i, sy + j, 1, 1, '#2d0508');
      g.globalAlpha = 1;
    }
    if (o.escorre) { // gotinhas descendo (continua líquido)
      for (let i = 0; i < 3; i++) { const yy = sy + ((t * 14 + i * 7) % sh); R(g, x + 2 + i * 2, yy, 1, 2, '#ff6a6a'); }
    }
    R(g, x + w - 2, y + 7, 1, h - 10, 'rgba(255,255,255,0.6)');
  };
  /* ================================================================ CAMPO DE FLORES (abertura da abelha) */
  // céu, sol, morros, o gramado cheio de flores. Devolve a linha do chão (onde a pessoa pisa)
  EA.campo = function (g, SW, SH, t) {
    const chao = Math.round(SH * 0.8);
    const ceu = ['#7fcbf0', '#95d5f2', '#acdff4', '#c4e9f6'];
    for (let i = 0; i < ceu.length; i++) R(g, 0, Math.floor(i * SH * 0.4 / ceu.length), SW, Math.ceil(SH * 0.4 / ceu.length) + 1, ceu[i]);
    R(g, 0, Math.round(SH * 0.4), SW, SH, '#c4e9f6');
    // o sol
    const sx = Math.round(SW * 0.82), sy = Math.round(SH * 0.14);
    Bio.disco(g, sx, sy, 7, '#ffe680'); Bio.disco(g, sx, sy, 5, '#fff3b0');
    for (let i = 0; i < 3; i++) { const x = ((i * 83 + t * 3) % (SW + 40)) - 20, y = 8 + i * 9; R(g, x, y, 18, 3, '#ffffff'); R(g, x + 4, y - 2, 9, 2, '#ffffff'); }
    // dois morros ao fundo
    const morro = (cor, base, alt, fase) => { for (let x = 0; x < SW; x++) { const h = Math.round(alt * (0.6 + 0.4 * Math.sin(x * 0.035 + fase))); R(g, x, base - h, 1, SH, cor); } };
    morro('#8ccf8a', Math.round(SH * 0.5), 14, 0.5); morro('#6fbf6a', Math.round(SH * 0.58), 12, 2.4);
    // o gramado
    R(g, 0, Math.round(SH * 0.58), SW, SH, '#5fb34f');
    for (let y = Math.round(SH * 0.58); y < SH; y += 4) for (let x = (y % 8); x < SW; x += 9) if (hash(x * 3 + y) > 0.55) R(g, x, y, 1, 2, '#4f9e41');
    // as flores (mais miúdas longe, maiores perto)
    const cores = ['#ffffff', '#ffd23a', '#ff7aa8', '#c77dff', '#ff9b3d'];
    for (let i = 0; i < 70; i++) {
      const y = Math.round(SH * 0.6) + Math.floor(hash(i + 400) * (SH * 0.4)), x = Math.floor(hash(i + 500) * SW), perto = y > chao;
      const c = cores[i % cores.length];
      if (perto) { R(g, x, y - 3, 1, 3, '#3f8a34'); R(g, x - 1, y - 5, 3, 1, c); R(g, x, y - 6, 1, 3, c); R(g, x, y - 5, 1, 1, '#ffd23a'); }
      else R(g, x, y, 1, 1, c);
    }
    // a trilha de terra onde a pessoa anda
    R(g, 0, chao - 1, SW, 4, '#c9a46a'); R(g, 0, chao - 1, SW, 1, '#ddbf86'); R(g, 0, chao + 3, SW, 1, '#a8854f');
    return chao;
  };

  /* ---------------------------------------------------------------- uma pessoa em pé, de lado (olhando para a direita) */
  // 14 × 27 com contorno, 2 quadros de caminhada. Devolve o ponto do antebraço (onde a abelha pica)
  function sprPessoa(q) {
    const L = LOOK();
    return Bio.spr('pessoa:' + q + L.skin + L.shirt + L.pants + (L.hair || ''), 14, 27, (gg) => {
      const pele = L.skin, cab = L.hair || '#2a1c16', cam = L.shirt || '#7c3aed', cal = L.pants || '#232a36', ten = L.shoes || '#eceff3';
      R(gg, 4, 1, 7, 3, cab); R(gg, 4, 3, 7, 6, pele); R(gg, 4, 3, 2, 4, cab); R(gg, 9, 5, 1, 1, '#1b1422'); R(gg, 10, 7, 1, 1, escurece(pele, 0.15));
      R(gg, 6, 9, 3, 1, pele);
      R(gg, 3, 10, 8, 7, cam); R(gg, 3, 10, 8, 1, escurece(cam, -0.3)); R(gg, 3, 16, 8, 1, escurece(cam, 0.25));
      // o braço (a manga e o antebraço à mostra)
      const bx = q ? 8 : 7;
      R(gg, bx, 11, 2, 3, escurece(cam, 0.15)); R(gg, bx, 14, 2, 3, pele); R(gg, bx, 17, 2, 1, escurece(pele, 0.1));
      R(gg, 4, 17, 6, 3, cal);
      if (q) { R(gg, 3, 20, 3, 4, cal); R(gg, 8, 20, 3, 4, cal); R(gg, 2, 24, 4, 2, ten); R(gg, 8, 24, 4, 2, ten); }
      else { R(gg, 4, 20, 3, 4, cal); R(gg, 7, 20, 3, 4, cal); R(gg, 4, 24, 4, 2, ten); R(gg, 7, 24, 4, 2, ten); }
    }, true);
  }
  EA.pessoa = function (g, x, chao, t, o) {
    o = o || {};
    const q = o.anda ? Math.floor(t * 6) % 2 : 0, pulo = o.pulo ? 2 : 0, s = sprPessoa(q);
    const px = Math.round(x - 7), py = chao - 26 - pulo;
    g.drawImage(s, px, py);
    const braco = [px + (q ? 9 : 8), py + 15];
    if (o.roxo > 0) { g.globalAlpha = Math.min(1, o.roxo); R(g, braco[0] - 1, braco[1] - 2, 3, 4, '#7b4bc4'); g.globalAlpha = 1; }
    if (o.picada > 0) { g.globalAlpha = Math.min(1, o.picada); R(g, braco[0] - 1, braco[1] - 1, 3, 3, '#ef6f5a'); g.globalAlpha = 1; R(g, braco[0], braco[1], 1, 1, '#1b1422'); }
    return { braco };
  };

  /* ---------------------------------------------------------------- a abelha voando */
  EA.abelhaVoa = function (g, x, y, t, k) {
    k = k || 1;
    x = Math.round(x); y = Math.round(y);
    const asa = Math.floor(t * 20) % 2;
    // as asas (batendo)
    R(g, x - k, y - (asa ? 3 : 2) * k, 3 * k, (asa ? 2 : 1) * k, 'rgba(255,255,255,0.9)'); R(g, x + 2 * k, y - (asa ? 3 : 2) * k, 2 * k, (asa ? 2 : 1) * k, 'rgba(220,240,255,0.9)');
    // o corpo listrado
    R(g, x - 3 * k, y - k, 7 * k, 4 * k, C.contorno);
    R(g, x - 2 * k, y, 5 * k, 2 * k, '#ffd23a'); R(g, x - k, y, k, 2 * k, C.contorno); R(g, x + k, y, k, 2 * k, C.contorno);
    R(g, x + 3 * k, y, k, k, C.contorno); // a cabeça
    R(g, x - 4 * k, y + k, k, k, C.contorno); // o ferrão
  };

  /* ================================================================ CORTE DA PELE (por dentro) */
  // camadas: ar, epiderme, derme (com capilares), hipoderme (gordura). Devolve as alturas das camadas.
  // o.capilares: [{ x, estourou }] para o roxo
  EA.cortePele = function (g, SW, SH, t, o) {
    o = o || {};
    const y0 = Math.round(SH * (o.topo || 0.4)), ep = y0 + 6, de = Math.round(SH * 0.78);
    R(g, 0, 0, SW, y0, '#dff3ff');
    for (let i = 0; i < 12; i++) R(g, Math.floor(hash(i + 900) * SW), Math.floor(hash(i + 910) * (y0 - 4)), 1, 1, '#ffffff');
    // epiderme (camada de cima, fina)
    R(g, 0, y0, SW, ep - y0, '#f6c9b0'); R(g, 0, y0, SW, 1, '#d99a80');
    for (let x = 0; x < SW; x += 6) R(g, x, y0 + 2 + (x % 12 ? 1 : 0), 4, 1, '#efb79c');
    // derme (o meio, rosado, com fibras)
    R(g, 0, ep, SW, de - ep, '#ef9f94');
    for (let i = 0; i < 40; i++) { const x = Math.floor(hash(i + 700) * SW), y = ep + 3 + Math.floor(hash(i + 710) * (de - ep - 6)); R(g, x, y, 5, 1, '#e38b80'); }
    // hipoderme (gordura: bolinhas amarelas)
    R(g, 0, de, SW, SH - de, '#f6dc94');
    for (let x = 3; x < SW; x += 9) for (let y = de + 4; y < SH; y += 8) { Bio.anel(g, x + ((y / 8) % 2) * 4, y, 3, '#e3c070'); }
    R(g, 0, de, SW, 1, '#d4a86a');
    // os capilares: tubinhos vermelhos que atravessam a derme
    const caps = o.capilares || [{ x: 0.2 }, { x: 0.5 }, { x: 0.8 }];
    const cy0 = Math.round((ep + de) / 2);
    // o sangue que vazou (por baixo dos tubinhos): mancha vermelha que vai ficando roxa
    caps.forEach((c) => {
      if (!c.vaza) return;
      const cx = Math.round(SW * c.x), cy = c.y != null ? Math.round(ep + (de - ep) * c.y) : cy0, k = Math.min(1, c.vaza);
      Bio.disco(g, cx, cy, Math.round(4 + 10 * k), k > 0.6 ? '#8a3a8a' : '#b0303a'); Bio.disco(g, cx, cy, Math.round(2 + 7 * k), '#a02838');
      for (let i = 0; i < 10; i++) { const a = i * 0.63 + t, rr = 4 + 12 * k * hash(i + 40); R(g, Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr * 0.7), 1, 1, '#c83a44'); }
    });
    caps.forEach((c, i) => {
      const cx = Math.round(SW * c.x), cy = c.y != null ? Math.round(ep + (de - ep) * c.y) : cy0;
      for (let x = -14; x <= 14; x++) {
        if (c.estourou && Math.abs(x) < 2 && !c.vaza) { R(g, cx + x, cy + Math.round(Math.sin((x + i * 5) * 0.25) * 3), 1, 1, '#6b0f18'); continue; } // o furo no meio
        const yy = cy + Math.round(Math.sin((x + i * 5) * 0.25) * 3);
        R(g, cx + x, yy - 1, 1, 3, '#a8222c'); R(g, cx + x, yy, 1, 1, '#d8434b');
      }
      // estourado: gotinhas saindo pelo furo
      if (c.estourou && !c.vaza) {
        const yy = cy + Math.round(Math.sin(i * 1.25) * 3);
        Bio.disco(g, cx, yy + 4, 3, '#b0303a'); Bio.disco(g, cx, yy + 4, 2, '#8a1a26');
        for (let k = 0; k < 3; k++) { const f = (t * 1.5 + k / 3) % 1; R(g, cx - 1 + k, yy + 1 + Math.round(f * 7), 1, 2, '#c8323c'); }
      }
      // o sangue andando dentro (pontinhos)
      if (!c.estourou) for (let k = 0; k < 3; k++) { const x = ((t * 14 + k * 10) % 29) - 14; R(g, cx + Math.round(x), cy + Math.round(Math.sin((x + i * 5) * 0.25) * 3), 1, 1, '#ffb0b0'); }
      c._y = cy; c._x = cx;
    });
    return { y0, ep, de, cy: cy0 };
  };

  /* ================================================================ A SALA DE CASA (abertura e cartões do roxo) */
  // parede com papel listrado, rodapé, piso de tábuas, janela, quadro e a mesa de madeira (com a quina!)
  EA.fundoCasa = function (g, SW, SH, t) {
    const chao = Math.round(SH * 0.8);
    R(g, 0, 0, SW, chao, '#f1dfc0');
    for (let x = 0; x < SW; x += 8) R(g, x, 0, 3, chao, '#ead3ae');
    R(g, 0, chao - 6, SW, 6, '#ffffff'); R(g, 0, chao - 6, SW, 1, '#d8c8b0');
    // o piso
    R(g, 0, chao, SW, SH - chao, '#b07a4a');
    for (let y = chao + 4; y < SH; y += 5) R(g, 0, y, SW, 1, '#94643a');
    for (let y = chao; y < SH; y += 5) for (let x = ((y / 5) % 2) * 14; x < SW; x += 28) R(g, x, y, 1, 5, '#94643a');
    // a janela (céu) e o quadro
    const jx = Math.round(SW * 0.12), jy = Math.round(SH * 0.2);
    R(g, jx - 1, jy - 1, 26, 22, C.contorno); R(g, jx, jy, 24, 20, '#9fd8f5'); R(g, jx + 11, jy, 2, 20, '#ffffff'); R(g, jx, jy + 9, 24, 2, '#ffffff'); R(g, jx + 3, jy + 3, 5, 1, '#ffffff');
    const qx = Math.round(SW * 0.5), qy = Math.round(SH * 0.22);
    R(g, qx - 1, qy - 1, 18, 14, C.contorno); R(g, qx, qy, 16, 12, '#e8b04a'); R(g, qx + 2, qy + 2, 12, 8, '#7fc4e0'); R(g, qx + 2, qy + 7, 12, 3, '#5fa648'); Bio.disco(g, qx + 11, qy + 4, 1, '#fff3a8');
    // a mesa de madeira à direita
    const mx = Math.round(SW * 0.72), my = chao - 18;
    R(g, mx - 1, my - 1, SW - mx + 2, 5, C.contorno); R(g, mx, my, SW - mx, 3, '#a0602e'); R(g, mx, my, SW - mx, 1, '#c8844a');
    R(g, mx + 2, my + 3, 3, 15, C.contorno); R(g, mx + 3, my + 3, 1, 15, '#7a4422');
    return { chao, quina: [mx, my] };
  };

  /* ---------------------------------------------------------------- o braço de perto (cartões da abelha e do roxo) */
  // 64 × 24 (o mesmo espaço da maca). est: { picada, ferrao, roxo }
  EA.bracoPerto = function (g, x, y, u, est, t) {
    est = est || {};
    const L = LOOK();
    const s = Bio.spr('braco:' + L.skin + L.shirt, 64, 24, (gg) => {
      const pele = L.skin, cam = L.shirt || '#7c3aed';
      // a manga
      R(gg, 1, 5, 12, 14, cam); R(gg, 1, 5, 12, 2, escurece(cam, -0.3)); R(gg, 1, 17, 12, 2, escurece(cam, 0.25)); R(gg, 11, 5, 2, 14, escurece(cam, 0.15));
      // o antebraço
      R(gg, 13, 7, 36, 10, pele); R(gg, 13, 7, 36, 2, escurece(pele, -0.12)); R(gg, 13, 15, 36, 2, escurece(pele, 0.12));
      // a mão: palma e os dedos
      R(gg, 49, 6, 8, 12, pele); R(gg, 57, 7, 5, 2, pele); R(gg, 57, 10, 6, 2, pele); R(gg, 57, 13, 5, 2, pele); R(gg, 50, 3, 3, 4, pele);
      R(gg, 49, 16, 8, 2, escurece(pele, 0.12)); R(gg, 57, 9, 5, 1, escurece(pele, 0.2)); R(gg, 57, 12, 5, 1, escurece(pele, 0.2));
    }, true);
    g.drawImage(s, x, y, s.width * u, s.height * u);
    const px = x + 30 * u, py = y + 11 * u;
    if (est.picada) {
      const k = 1 + Math.round(Math.sin((t || 0) * 4) * 0.5);
      g.globalAlpha = 0.85; Bio.disco(g, px, py, 4 * u + k, '#ef8f78'); g.globalAlpha = 1;
      Bio.disco(g, px, py, 2 * u, '#e0604a');
      if (est.ferrao) { R(g, px, py - 4 * u, u, 4 * u, '#2a1810'); R(g, px - u, py - 6 * u, 3 * u, 2 * u, '#c9b04a'); }
    }
    if (est.roxo) {
      g.globalAlpha = 0.9; Bio.disco(g, px, py, 5 * u, '#9a7ad0'); g.globalAlpha = 1;
      Bio.disco(g, px, py, 4 * u, '#7b4bc4'); Bio.disco(g, px - u, py - u, 2 * u, '#5e2f99');
    }
    return { w: 64 * u, h: 24 * u, ponto: [px, py] };
  };

  // o béquer com líquido azul borbulhando (enfeite da bancada). (x, base) = o meio do fundo
  EA.bequer = function (g, x, base, t, e) {
    e = e || 1;
    const w = 14 * e, h = 18 * e, x0 = Math.round(x - w / 2), y0 = base - h;
    R(g, x0 - 1, y0, w + 2, h, C.contorno); R(g, x0, y0, w, h - 1, '#e8f4fa');
    R(g, x0, y0 + Math.round(h * 0.4), w, Math.round(h * 0.6) - 1, '#5fb6e8'); R(g, x0, y0 + Math.round(h * 0.4), w, e, '#9ad6f6');
    R(g, x0 - 2, y0, 3, e, C.contorno); R(g, x0 + w - 1, y0, 3, e, C.contorno);
    for (let i = 0; i < 3; i++) R(g, x0 + w - 3 * e, y0 + 4 * e + i * 3 * e, 2 * e, e, '#8b93a3');
    for (let i = 0; i < 4; i++) { const yy = base - 3 * e - ((t * 9 * e + i * 5 * e) % (h * 0.55)); R(g, x0 + (2 + (i * 3) % 8) * e, Math.round(yy), e, e, '#ffffff'); }
    R(g, x0 + e, y0 + 2 * e, e, h - 5 * e, 'rgba(255,255,255,0.6)');
  };
  // a estante de tubos coloridos (enfeite). (x, base) = canto esquerdo no tampo
  EA.estante = function (g, x, base, e) {
    e = e || 1;
    const cores = ['#3fae5a', '#e0a33a', '#3d7fd6'];
    cores.forEach((c, i) => {
      const tx = x - (i + 1) * 9 * e - 6 * e;
      R(g, tx - 1, base - 20 * e, 6 * e + 2, 20 * e, C.contorno); R(g, tx, base - 19 * e, 6 * e, 18 * e, '#e8f4fa'); R(g, tx, base - 12 * e, 6 * e, 11 * e, c);
      R(g, tx - 1, base - 22 * e, 6 * e + 2, 3 * e, C.contorno); R(g, tx, base - 21 * e, 6 * e, 2 * e, '#d8433b');
    });
    R(g, x - 3 * 9 * e - 9 * e, base - 8 * e, 3 * 9 * e + 6 * e, 3 * e, C.contorno); R(g, x - 3 * 9 * e - 8 * e, base - 7 * e, 3 * 9 * e + 4 * e, e, '#b8bec9');
  };
  function mistura(a, b, k) { const A = Bio.hex(a), B = Bio.hex(b); return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * Bio.clamp(k, 0, 1))).join(',') + ')'; }
  EA.mistura = mistura;

  /* ================================================================ O FRASCO (soro / remédio) */
  EA.frasco = function (g, x, y, cor, t, o) {
    o = o || {};
    // 16 × 26: tampa metálica, gargalo, corpo de vidro com o líquido colorido e o rótulo
    R(g, x + 4, y, 8, 5, C.contorno); R(g, x + 5, y + 1, 6, 3, '#c7ccd6'); R(g, x + 5, y + 1, 6, 1, '#ffffff');
    R(g, x + 5, y + 5, 6, 3, C.contorno); R(g, x + 6, y + 5, 4, 3, '#dfeef5');
    R(g, x, y + 8, 16, 18, C.contorno);
    R(g, x + 1, y + 9, 14, 16, '#dfeef5');
    R(g, x + 1, y + 13, 14, 12, cor);
    R(g, x + 1, y + 13, 14, 1, 'rgba(255,255,255,0.45)');
    R(g, x + 3, y + 16, 10, 6, '#fffaf0'); R(g, x + 4, y + 18, 8, 1, cor); R(g, x + 4, y + 20, 5, 1, '#8a8f99');
    R(g, x + 2, y + 10, 1, 12, 'rgba(255,255,255,0.7)');
    if (o.brilho) { g.globalAlpha = o.brilho; R(g, x + 1, y + 9, 14, 16, '#ffffff'); g.globalAlpha = 1; }
  };

  /* ================================================================ figurinhas do álbum (emergência) */
  const F = Bio.Arte.figuras;
  F.soro = (g, cx, cy, tam, t) => {
    R(g, cx - tam / 2, cy - tam / 2, tam, tam, '#d7f0de');
    const k = Math.max(1, Math.floor(tam / 28));
    g.save(); g.translate(Math.round(cx - 8 * k), Math.round(cy - 13 * k)); g.scale(k, k); EA.frasco(g, 0, 0, '#3fae5a', t); g.restore();
  };
  F.adrenalina = (g, cx, cy, tam, t) => {
    R(g, cx - tam / 2, cy - tam / 2, tam, tam, '#d8e8fb');
    const k = Math.max(1, Math.floor(tam / 28));
    g.save(); g.translate(Math.round(cx - 8 * k), Math.round(cy - 13 * k)); g.scale(k, k); EA.frasco(g, 0, 0, '#3d7fd6', t); g.restore();
  };
  F.hematoma = (g, cx, cy, tam, t) => {
    R(g, cx - tam / 2, cy - tam / 2, tam, tam, '#f3e2f5');
    const k = Math.max(1, Math.floor(tam / 20)), s = '#f2c8a0';
    // um braço com o roxo
    R(g, cx - 9 * k, cy - 3 * k, 18 * k, 7 * k, C.contorno); R(g, cx - 8 * k, cy - 2 * k, 16 * k, 5 * k, s);
    R(g, cx - 3 * k, cy - 2 * k, 6 * k, 4 * k, '#7b4bc4'); R(g, cx - 2 * k, cy - k, 3 * k, 2 * k, '#a37be0'); R(g, cx + 3 * k, cy, k, 2 * k, '#5fae4a');
  };
})();
