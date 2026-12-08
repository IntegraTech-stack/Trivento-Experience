/* Trivento Experience — Cenário 3D / 2.5D da Praça Jovem ao redor da quadra de Streetball.
   Usa a API DL.SB3D (streetball-3d.js) em coordenadas do mundo da praça (px, T = 16).
   Desenha APENAS o entorno (a quadra em si é desenhada pelo streetball.js):
   calçada, muros com grafites ("TRIVENTO VIBE / ESPORTE AMIGOS"), alambrado com portão,
   banners de streetball, cones, bancos, pista de skate, quadra de vôlei e iluminação noturna. */
(function () {
  'use strict';

  const root = typeof window !== 'undefined' ? window : globalThis;
  const DL = (root.DL = root.DL || {});
  const T = (DL && DL.T) || 16;

  // Coordenadas da Praça Jovem (mesmas constantes de maps/praca.js)
  const OV = 3;
  const PX = 4, PY = 1;
  const MURO_N = { x0: 1 * T, y0: 2 * T, x1: 30 * T, y1: 3 * T, h: 46 };
  const MURO_O = { x0: 1 * T, y0: 3 * T, x1: 2 * T, y1: 32 * T, h: 46 };
  const VOLEI = { x0: 2 * T, y0: (13 + OV) * T, x1: 11 * T, y1: (21 + OV) * T };
  const PISTA = { x0: (12 + PX) * T, y0: (3 + PY) * T, x1: (20 + PX) * T, y1: (31 + PY) * T };
  const CERCA_X = 11.15 * T;

  let CACHE = null;

  function criaCanvas(w, h) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (g) g.imageSmoothingEnabled = false;
    return c;
  }

  function desenhaTextoGrafite(g, texto, x, y, corPrincipal, corContorno, corSombra, tam) {
    g.save();
    g.font = 'bold ' + (tam || 18) + 'px monospace';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.fillStyle = corSombra || '#0b1024';
    g.fillText(texto, x + 2, y + 2);
    g.strokeStyle = corContorno || '#15151b';
    g.lineWidth = 4;
    g.strokeText(texto, x, y);
    g.fillStyle = corPrincipal || '#ffd23f';
    g.fillText(texto, x, y);
    g.restore();
  }

  function criaTexturaMuroNorte() {
    const w = 448, h = 46;
    const c = criaCanvas(w, h);
    if (!c) return null;
    const g = c.getContext('2d');

    g.fillStyle = '#4f5360';
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 24) {
      g.fillStyle = (x / 24) % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
      g.fillRect(x, 0, 24, h);
    }
    g.fillStyle = '#686c78';
    g.fillRect(0, 0, w, 3);
    g.fillStyle = '#3b3e48';
    g.fillRect(0, h - 5, w, 5);

    const manchas = [
      [56, 23, 38, 15, 'rgba(194,53,122,0.75)'],
      [182, 23, 54, 16, 'rgba(31,167,196,0.75)'],
      [290, 23, 36, 15, 'rgba(106,63,209,0.75)'],
      [392, 23, 42, 15, 'rgba(255,107,53,0.72)'],
    ];
    for (const [cx, cy, rx, ry, cor] of manchas) {
      g.fillStyle = cor;
      g.beginPath();
      g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
    }

    desenhaTextoGrafite(g, 'SKATE', 22, 24, '#ffffff', '#ffe14a', '#5a1238', 17);
    desenhaTextoGrafite(g, 'TRIVENTO', 124, 23, '#ffd23f', '#1b2f8f', '#0b1a4a', 19);
    desenhaTextoGrafite(g, 'VIBE', 258, 24, '#b6ff3b', '#ff3fa4', '#14401f', 18);
    desenhaTextoGrafite(g, 'ROLE', 360, 24, '#7df9ff', '#15151b', '#0b1a4a', 17);

    return c;
  }

  function criaTexturaMuroOeste() {
    const w = 464, h = 46;
    const c = criaCanvas(w, h);
    if (!c) return null;
    const g = c.getContext('2d');

    g.fillStyle = '#484c58';
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 24) {
      g.fillStyle = (x / 24) % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
      g.fillRect(x, 0, 24, h);
    }
    g.fillStyle = '#626672';
    g.fillRect(0, 0, w, 3);
    g.fillStyle = '#363942';
    g.fillRect(0, h - 5, w, 5);

    const manchas = [
      [58, 23, 44, 15, 'rgba(63,209,106,0.75)'],
      [164, 23, 46, 15, 'rgba(47,111,208,0.78)'],
      [274, 23, 48, 15, 'rgba(255,107,53,0.75)'],
      [388, 23, 46, 15, 'rgba(42,157,143,0.75)'],
    ];
    for (const [cx, cy, rx, ry, cor] of manchas) {
      g.fillStyle = cor;
      g.beginPath();
      g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
    }

    desenhaTextoGrafite(g, 'ESPORTE', 16, 24, '#ffe14a', '#15151b', '#3a2a0a', 18);
    desenhaTextoGrafite(g, 'AMIGOS', 124, 24, '#ffffff', '#ffe14a', '#0b1a4a', 18);
    desenhaTextoGrafite(g, 'JUNTOS', 232, 24, '#c77dff', '#00e5ff', '#2b0a4a', 18);
    desenhaTextoGrafite(g, 'PAZ', 358, 24, '#7df9ff', '#2f7cf6', '#0b1a4a', 18);

    g.fillStyle = '#ffe14a';
    g.fillRect(108, 9, 4, 4);
    g.fillRect(216, 11, 4, 4);
    g.fillStyle = '#ff3fa4';
    g.fillRect(334, 10, 4, 4);

    return c;
  }

  function criaTexturaAlambrado() {
    const w = 64, h = 24;
    const c = criaCanvas(w, h);
    if (!c) return null;
    const g = c.getContext('2d');

    g.strokeStyle = 'rgba(203, 213, 225, 0.58)';
    g.lineWidth = 1;
    for (let x = -h; x < w + h; x += 6) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + h, h);
      g.stroke();
      g.beginPath();
      g.moveTo(x + h, 0);
      g.lineTo(x, h);
      g.stroke();
    }
    g.fillStyle = '#94a3b8';
    g.fillRect(0, 0, w, 2);
    g.fillStyle = 'rgba(148, 163, 184, 0.65)';
    g.fillRect(0, h - 1, w, 1);

    return c;
  }

  function criaBanner(texto, fundo, faixa, corTexto) {
    const w = 128, h = 24;
    const c = criaCanvas(w, h);
    if (!c) return null;
    const g = c.getContext('2d');

    g.fillStyle = fundo;
    g.fillRect(0, 0, w, h);
    g.fillStyle = faixa;
    g.fillRect(0, 0, w, 4);
    g.fillRect(0, h - 4, w, 4);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(0, 4, w, 2);
    g.font = 'bold 11px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillText(texto, w / 2 + 1, h / 2 + 1);
    g.fillStyle = corTexto || '#ffffff';
    g.fillText(texto, w / 2, h / 2);

    return c;
  }

  function initCache() {
    if (CACHE) return CACHE;
    CACHE = {
      muroN: criaTexturaMuroNorte(),
      muroO: criaTexturaMuroOeste(),
      tela: criaTexturaAlambrado(),
      bannerTrivento: criaBanner('TRIVENTO 3X3', '#1e3a8a', '#facc15', '#ffffff'),
      bannerStreet: criaBanner('PRACA JOVEM', '#ea580c', '#ffffff', '#fef08a'),
      bannerPark: criaBanner('STREETBALL', '#0f766e', '#fb923c', '#ffffff'),
    };
    return CACHE;
  }

  function desenharChaoPraca(cena) {
    // Piso geral da praça ao redor (calçada noturna)
    cena.chao([[1 * T, 2 * T, -0.18], [30 * T, 2 * T, -0.18], [30 * T, 34 * T, -0.18], [1 * T, 34 * T, -0.18]], '#3b3f4d');

    // Calçada ao redor da quadra de basquete (corredor leste e sul)
    cena.chao([[2 * T, 3 * T, -0.12], [15.5 * T, 3 * T, -0.12], [15.5 * T, 16 * T, -0.12], [2 * T, 16 * T, -0.12]], '#4a4e5d');

    // Faixa de entrada/zebrado ao lado do portão (estilo arena de rua da referência)
    for (let i = 0; i < 4; i++) {
      const y0 = (7 + i * 0.5) * T;
      if (i % 2 === 0) {
        cena.chao([[11.3 * T, y0, -0.09], [12.4 * T, y0, -0.09], [12.4 * T, y0 + 0.5 * T, -0.09], [11.3 * T, y0 + 0.5 * T, -0.09]], 'rgba(248, 250, 252, 0.22)');
      }
    }

    // Linhas sutis das lajotas da calçada leste
    for (let y = 4; y <= 14; y += 2) {
      cena.linha([11.2 * T, y * T, -0.06], [15.5 * T, y * T, -0.06], 'rgba(255,255,255,0.06)', 1, { chao: true });
    }
    for (let x = 12; x <= 15; x += 1.5) {
      cena.linha([x * T, 3 * T, -0.06], [x * T, 16 * T, -0.06], 'rgba(255,255,255,0.06)', 1, { chao: true });
    }

    // Quadra de Vôlei de Areia (ao sul da quadra de basquete)
    cena.chao([[VOLEI.x0, VOLEI.y0, -0.08], [VOLEI.x1, VOLEI.y0, -0.08], [VOLEI.x1, VOLEI.y1, -0.08], [VOLEI.x0, VOLEI.y1, -0.08]], '#7d6e52');
    const lv0x = 3.5 * T, lv1x = 9.5 * T, lv0y = (14 + OV) * T, lv1y = (20 + OV) * T, redeY = (17 + OV) * T;
    cena.linha([lv0x, lv0y, -0.04], [lv1x, lv0y, -0.04], 'rgba(241,245,249,0.55)', 1, { chao: true });
    cena.linha([lv1x, lv0y, -0.04], [lv1x, lv1y, -0.04], 'rgba(241,245,249,0.55)', 1, { chao: true });
    cena.linha([lv1x, lv1y, -0.04], [lv0x, lv1y, -0.04], 'rgba(241,245,249,0.55)', 1, { chao: true });
    cena.linha([lv0x, lv1y, -0.04], [lv0x, lv0y, -0.04], 'rgba(241,245,249,0.55)', 1, { chao: true });
    cena.linha([lv0x, redeY, -0.04], [lv1x, redeY, -0.04], 'rgba(241,245,249,0.35)', 1, { chao: true });

    // Pista de Skate (ao leste)
    cena.chao([[PISTA.x0, PISTA.y0, -0.08], [PISTA.x1, PISTA.y0, -0.08], [PISTA.x1, PISTA.y1, -0.08], [PISTA.x0, PISTA.y1, -0.08]], '#565b68');
    cena.discoChao((16 + PX) * T, (21.6 + PY) * T, 2.5 * T, 3.3 * T, { cor: '#3c414d', contorno: '#94a3b8', lw: 1 });
  }

  function desenharMuros(cena, tex) {
    // Muro Norte
    cena.caixa(MURO_N.x0, MURO_N.y0, 0, MURO_N.x1, MURO_N.y1, MURO_N.h, {
      topo: '#7b7f8a',
      lado: '#505460',
      frente: '#595d6a',
    });
    if (tex.muroN) {
      cena.parede(MURO_N.x0 + T, MURO_N.y1 + 0.15, MURO_N.x1, MURO_N.y1 + 0.15, 0, MURO_N.h, {
        img: tex.muroN,
        div: 8,
        bias: -0.2,
      });
    }

    // Muro Oeste
    cena.caixa(MURO_O.x0, MURO_O.y0, 0, MURO_O.x1, MURO_O.y1, MURO_O.h, {
      topo: '#7b7f8a',
      lado: '#505460',
      frente: '#595d6a',
    });
    if (tex.muroO) {
      const yMid = (MURO_O.y0 + MURO_O.y1) / 2;
      cena.parede(MURO_O.x1 + 0.15, MURO_O.y0, MURO_O.x1 + 0.15, yMid, 0, MURO_O.h, {
        img: tex.muroO,
        div: 6,
        bias: -0.2,
      });
      cena.parede(MURO_O.x1 + 0.15, yMid, MURO_O.x1 + 0.15, MURO_O.y1, 0, MURO_O.h, {
        img: tex.muroO,
        div: 6,
        bias: -0.2,
      });
    }
  }

  function desenharTrechoAlambrado(cena, tex, x0, y0, x1, y1) {
    const H = 22;
    const vert = Math.abs(x0 - x1) < 0.1;
    cena.parede(x0, y0, x1, y1, 0, H, tex.tela
      ? { img: tex.tela, alpha: 0.56, div: 4 }
      : { cor: 'rgba(148,163,184,0.22)', contorno: '#94a3b8', lw: 1 });

    cena.linha([x0, y0, H], [x1, y1, H], '#94a3b8', 1.6);

    const len = vert ? Math.abs(y1 - y0) : Math.abs(x1 - x0);
    const passos = Math.max(1, Math.round(len / (2 * T)));
    for (let i = 0; i <= passos; i++) {
      const k = i / passos;
      const px = x0 + (x1 - x0) * k;
      const py = y0 + (y1 - y0) * k;
      cena.caixa(px - 0.7, py - 0.7, 0, px + 0.7, py + 0.7, H + 1.5, {
        topo: '#94a3b8',
        lado: '#475569',
        frente: '#334155',
      });
    }
  }

  function desenharAlambrados(cena, tex) {
    // Alambrado Leste da quadra de basquete (com portão aberto entre y = 7*T e y = 9*T)
    desenharTrechoAlambrado(cena, tex, CERCA_X, 3.1 * T, CERCA_X, 7 * T);
    desenharTrechoAlambrado(cena, tex, CERCA_X, 9 * T, CERCA_X, 13.1 * T);
    // Alambrado Sul da quadra de basquete
    desenharTrechoAlambrado(cena, tex, 2 * T, 13.1 * T, CERCA_X, 13.1 * T);
    // Alambrado Norte da quadra de vôlei
    desenharTrechoAlambrado(cena, tex, 2 * T, (VOLEI.y0 + 0.1 * T), CERCA_X, (VOLEI.y0 + 0.1 * T));
  }

  function desenharBannersECones(cena, tex) {
    // Cones laranjas perto da linha de fundo norte e do portão (como na referência)
    const cones = [
      [2.6 * T, 3.6 * T],
      [10.4 * T, 3.6 * T],
      [11.35 * T, 6.9 * T],
      [11.35 * T, 9.1 * T],
    ];
    for (const [cx, cy] of cones) {
      cena.discoChao(cx, cy, 2.2, 1.4, { cor: 'rgba(0,0,0,0.42)' });
      cena.caixa(cx - 1.4, cy - 1.4, 0, cx + 1.4, cy + 1.4, 1.2, { topo: '#c2410c', lado: '#9a3412', frente: '#ea580c' });
      cena.caixa(cx - 1.0, cy - 1.0, 1.2, cx + 1.0, cy + 1.0, 3.2, { topo: '#f8fafc', lado: '#e2e8f0', frente: '#f1f5f9' });
      cena.caixa(cx - 0.65, cy - 0.65, 3.2, cx + 0.65, cy + 0.65, 5.2, { topo: '#fb923c', lado: '#f97316', frente: '#ea580c' });
    }

    // Banners baixos de streetball presos na parte externa do alambrado e ladeando a cesta norte
    if (tex.bannerTrivento) {
      cena.parede(CERCA_X + 0.4, 3.5 * T, CERCA_X + 0.4, 6.6 * T, 2, 12, { img: tex.bannerTrivento, div: 2, bias: -0.1 });
      cena.parede(2.4 * T, 3.18 * T, 5.1 * T, 3.18 * T, 2, 12, { img: tex.bannerTrivento, div: 2, bias: -0.1 });
    }
    if (tex.bannerStreet) {
      cena.parede(CERCA_X + 0.4, 9.4 * T, CERCA_X + 0.4, 12.6 * T, 2, 12, { img: tex.bannerStreet, div: 2, bias: -0.1 });
    }
    if (tex.bannerPark) {
      cena.parede(7.9 * T, 3.18 * T, 10.6 * T, 3.18 * T, 2, 12, { img: tex.bannerPark, div: 2, bias: -0.1 });
    }
  }

  function desenharPosteRefletor(cena, x, y, miraX, miraY, t) {
    const H = 58;
    cena.discoChao(x, y, 2.8, 1.8, { cor: 'rgba(0,0,0,0.38)' });
    cena.caixa(x - 1.2, y - 1.2, 0, x + 1.2, y + 1.2, H, {
      topo: '#64748b',
      lado: '#2a303c',
      frente: '#333b48',
    });
    const dx = miraX - x, dy = miraY - y;
    const len = Math.hypot(dx, dy) || 1;
    const bx = x + (dx / len) * 4, by = y + (dy / len) * 4;
    cena.caixa(bx - 2.4, by - 2.4, H - 2, bx + 2.4, by + 2.4, H + 2, {
      topo: '#fef08a',
      lado: '#fde047',
      frente: '#facc15',
    });

    const pulso = 0.25 + 0.03 * Math.sin((t || 0) * 1.6 + x * 0.05);
    cena.luz(miraX, miraY, 68, '#ffd28a', pulso);
    cena.luz(x, y, 26, '#ffe0a6', 0.16);
  }

  function desenharPistaSkate(cena) {
    cena.caixa((12 + PX) * T, (4.2 + PY) * T, 0, (14 + PX) * T, (11.8 + PY) * T, 18, {
      topo: '#7b808e',
      lado: '#4d525e',
      frente: '#5c6270',
    });
    cena.caixa((15.5 + PX) * T, (6.2 + PY) * T, 0, (18.5 + PX) * T, (7.8 + PY) * T, 7, {
      topo: '#868b98',
      lado: '#555a66',
      frente: '#646a78',
    });
    cena.caixa((15.2 + PX) * T, (10.3 + PY) * T, 0, (19.4 + PX) * T, (10.5 + PY) * T, 6, {
      topo: '#cbd5e1',
      lado: '#64748b',
      frente: '#94a3b8',
    });
    cena.caixa((11.5 + PX) * T, (30 + PY) * T, 0, (13.2 + PX) * T, (35 + PY) * T, 12, {
      topo: '#2f6fd0',
      lado: '#646872',
      frente: '#7a7e8a',
    });
  }

  function desenharMobiliario(cena) {
    // Bancos de descanso fora do alambrado (lado leste)
    for (const by of [4.8 * T, 11.2 * T]) {
      const bx = 13.8 * T;
      cena.discoChao(bx, by, 5, 2.5, { cor: 'rgba(0,0,0,0.34)' });
      cena.caixa(bx - 2, by - 6, 0, bx + 2, by + 6, 4.5, { topo: '#8a6442', lado: '#5a3e28', frente: '#6b4a30' });
      cena.caixa(bx + 1.2, by - 6, 4.5, bx + 2.2, by + 6, 9, { topo: '#7a5638', lado: '#4a3220', frente: '#5a3e28' });
    }

    // Rede da quadra de vôlei ao sul
    const redeY = (17 + OV) * T;
    cena.caixa(3.2 * T, redeY - 0.8, 0, 3.4 * T, redeY + 0.8, 22, { topo: '#94a3b8', lado: '#475569' });
    cena.caixa(9.6 * T, redeY - 0.8, 0, 9.8 * T, redeY + 0.8, 22, { topo: '#94a3b8', lado: '#475569' });
    cena.parede(3.4 * T, redeY, 9.6 * T, redeY, 12, 21, { cor: 'rgba(226,232,240,0.45)', contorno: '#f8fafc', lw: 1 });

    // Caixa de som perto da pista de skate
    cena.caixa((15 + PX) * T, (3 + PY) * T, 0, (15.8 + PX) * T, (3.8 + PY) * T, 10, {
      topo: '#334155',
      lado: '#0f172a',
      frente: '#1e293b',
    });

    // Lixeira amarela perto do corredor
    cena.caixa((12 + PX) * T, (17 + PY) * T, 0, (12.6 + PX) * T, (17.6 + PY) * T, 10, {
      topo: '#facc15',
      lado: '#ca8a04',
      frente: '#eab308',
    });

    // Árvores noturnas estilizadas ao fundo leste/norte para compor o horizonte da câmera sul->norte
    for (const [ax, ay] of [[13.8 * T, 3.8 * T], [16.8 * T, 3.8 * T]]) {
      cena.discoChao(ax, ay, 8, 5, { cor: 'rgba(0,0,0,0.34)' });
      cena.caixa(ax - 1.5, ay - 1.5, 0, ax + 1.5, ay + 1.5, 14, { topo: '#5a3e28', lado: '#3f2a1b', frente: '#4d3422' });
      cena.caixa(ax - 7, ay - 7, 14, ax + 7, ay + 7, 26, { topo: '#214e36', lado: '#163625', frente: '#1b422d' });
      cena.caixa(ax - 5, ay - 5, 26, ax + 5, ay + 5, 33, { topo: '#295e41', lado: '#1c442f', frente: '#214e36' });
    }
  }

  function desenhar(cena, t) {
    if (!cena) return;
    const tex = initCache();

    desenharChaoPraca(cena);
    desenharMuros(cena, tex);
    desenharAlambrados(cena, tex);
    desenharBannersECones(cena, tex);
    desenharPistaSkate(cena);
    desenharMobiliario(cena);

    // Iluminação noturna distribuída ao redor da quadra maior (40..168 x 64..160)
    desenharPosteRefletor(cena, 11.4 * T, 4.5 * T, 6.5 * T, 6.0 * T, t);
    desenharPosteRefletor(cena, 11.4 * T, 11.8 * T, 6.5 * T, 9.5 * T, t);
    desenharPosteRefletor(cena, 2.2 * T, 4.5 * T, 5.2 * T, 6.2 * T, t);
    desenharPosteRefletor(cena, 11.4 * T, (18 + OV) * T, 6.5 * T, (17 + OV) * T, t);
    desenharPosteRefletor(cena, (19 + PX) * T, (3 + PY) * T, (16 + PX) * T, (9 + PY) * T, t);
  }

  const api = { desenhar };
  DL.SB3DCenario = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
