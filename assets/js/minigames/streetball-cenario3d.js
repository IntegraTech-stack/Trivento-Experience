/* Trivento Experience — Cenário 3D / 2.5D da Praça Jovem ao redor da quadra de Streetball.
   Usa a API DL.SB3D (streetball-3d.js) em coordenadas do mundo da praça (px, T = 16).
   Desenha calçada, muros com grafites ("TRIVENTO VIBE / ESPORTE AMIGOS"), alambrado com portão,
   postes de luz noturnos com poças de luz, pista de skate, quadra de vôlei e mobiliário. */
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
  const BASQ = { x0: 2 * T, y0: 3 * T, x1: 11 * T, y1: 13 * T };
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

    // Concreto noturno com textura sutil e rodapé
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

    // Manchas de spray e grafites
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

    // Estrelas e tags decorativas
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

    g.strokeStyle = 'rgba(203, 213, 225, 0.55)';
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
    // Barra superior e inferior
    g.fillStyle = '#94a3b8';
    g.fillRect(0, 0, w, 2);
    g.fillStyle = 'rgba(148, 163, 184, 0.65)';
    g.fillRect(0, h - 1, w, 1);

    return c;
  }

  function initCache() {
    if (CACHE) return CACHE;
    CACHE = {
      muroN: criaTexturaMuroNorte(),
      muroO: criaTexturaMuroOeste(),
      tela: criaTexturaAlambrado(),
    };
    return CACHE;
  }

  function desenharChaoPraca(cena) {
    // Piso geral da praça ao redor (calçada noturna)
    cena.chao([[1 * T, 2 * T, -0.15], [30 * T, 2 * T, -0.15], [30 * T, 34 * T, -0.15], [1 * T, 34 * T, -0.15]], '#3c404e');

    // Calçada ao redor da quadra de basquete (corredor leste e sul)
    cena.chao([[2 * T, 3 * T, -0.08], [15.5 * T, 3 * T, -0.08], [15.5 * T, 16 * T, -0.08], [2 * T, 16 * T, -0.08]], '#4a4d5b');

    // Linhas sutis das lajotas da calçada leste (onde ficam os spots Got Next)
    for (let y = 4; y <= 14; y += 2) {
      cena.linha([11.2 * T, y * T, -0.02], [15.5 * T, y * T, -0.02], 'rgba(255,255,255,0.06)', 1, { chao: true });
    }
    for (let x = 12; x <= 15; x += 1.5) {
      cena.linha([x * T, 3 * T, -0.02], [x * T, 16 * T, -0.02], 'rgba(255,255,255,0.06)', 1, { chao: true });
    }

    // Quadra de Vôlei de Areia (ao sul da quadra de basquete)
    cena.chao([[VOLEI.x0, VOLEI.y0, -0.05], [VOLEI.x1, VOLEI.y0, -0.05], [VOLEI.x1, VOLEI.y1, -0.05], [VOLEI.x0, VOLEI.y1, -0.05]], '#7d6e52');
    const lv0x = 3.5 * T, lv1x = 9.5 * T, lv0y = (14 + OV) * T, lv1y = (20 + OV) * T, redeY = (17 + OV) * T;
    cena.linha([lv0x, lv0y, 0], [lv1x, lv0y, 0], 'rgba(241,245,249,0.55)', 1, { chao: true });
    cena.linha([lv1x, lv0y, 0], [lv1x, lv1y, 0], 'rgba(241,245,249,0.55)', 1, { chao: true });
    cena.linha([lv1x, lv1y, 0], [lv0x, lv1y, 0], 'rgba(241,245,249,0.55)', 1, { chao: true });
    cena.linha([lv0x, lv1y, 0], [lv0x, lv0y, 0], 'rgba(241,245,249,0.55)', 1, { chao: true });
    cena.linha([lv0x, redeY, 0], [lv1x, redeY, 0], 'rgba(241,245,249,0.35)', 1, { chao: true });

    // Pista de Skate (ao leste)
    cena.chao([[PISTA.x0, PISTA.y0, -0.05], [PISTA.x1, PISTA.y0, -0.05], [PISTA.x1, PISTA.y1, -0.05], [PISTA.x0, PISTA.y1, -0.05]], '#565b68');
    // Borda do bowl (elipse escura no fundo da pista)
    cena.discoChao((16 + PX) * T, (21.6 + PY) * T, 2.5 * T, 3.3 * T, { cor: '#3c414d', contorno: '#94a3b8', lw: 1 });
  }

  function desenharMuros(cena, tex) {
    // Muro Norte (atrás da cesta Norte, y = MURO_N.y1)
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

    // Muro Oeste (atrás do lado esquerdo da quadra, x = MURO_O.x1)
    cena.caixa(MURO_O.x0, MURO_O.y0, 0, MURO_O.x1, MURO_O.y1, MURO_O.h, {
      topo: '#7b7f8a',
      lado: '#505460',
      frente: '#595d6a',
    });
    if (tex.muroO) {
      // Divide em 2 segmentos para ordenação de profundidade mais precisa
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
    // Tela transparente em losangos
    cena.parede(x0, y0, x1, y1, 0, H, tex.tela
      ? { img: tex.tela, alpha: 0.58, div: 4 }
      : { cor: 'rgba(148,163,184,0.22)', contorno: '#94a3b8', lw: 1 });

    // Barra superior metálica
    cena.linha([x0, y0, H], [x1, y1, H], '#94a3b8', 1.6);

    // Postes verticais a cada 2 tiles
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

    // Alambrado Norte da quadra de vôlei (visível ao fundo esquerdo)
    desenharTrechoAlambrado(cena, tex, 2 * T, (VOLEI.y0 + 0.1 * T), CERCA_X, (VOLEI.y0 + 0.1 * T));
  }

  function desenharPosteRefletor(cena, x, y, miraX, miraY, t) {
    const H = 56;
    // Poste metálico
    cena.caixa(x - 1.2, y - 1.2, 0, x + 1.2, y + 1.2, H, {
      topo: '#64748b',
      lado: '#2a303c',
      frente: '#333b48',
    });
    // Cabeça do refletor apontada para a quadra
    const dx = miraX - x, dy = miraY - y;
    const len = Math.hypot(dx, dy) || 1;
    const bx = x + (dx / len) * 4, by = y + (dy / len) * 4;
    cena.caixa(bx - 2.4, by - 2.4, H - 2, bx + 2.4, by + 2.4, H + 2, {
      topo: '#fef08a',
      lado: '#fde047',
      frente: '#facc15',
    });

    // Pulso suave de iluminação noturna no chão
    const pulso = 0.24 + 0.03 * Math.sin((t || 0) * 1.6 + x * 0.05);
    cena.luz(miraX, miraY, 58, '#ffc478', pulso);
    cena.luz(x, y, 24, '#ffd696', 0.16);
  }

  function desenharPistaSkate(cena) {
    // Quarter pipe
    cena.caixa((12 + PX) * T, (4.2 + PY) * T, 0, (14 + PX) * T, (11.8 + PY) * T, 18, {
      topo: '#7b808e',
      lado: '#4d525e',
      frente: '#5c6270',
    });
    // Funbox central
    cena.caixa((15.5 + PX) * T, (6.2 + PY) * T, 0, (18.5 + PX) * T, (7.8 + PY) * T, 7, {
      topo: '#868b98',
      lado: '#555a66',
      frente: '#646a78',
    });
    // Corrimão (rail)
    cena.caixa((15.2 + PX) * T, (10.3 + PY) * T, 0, (19.4 + PX) * T, (10.5 + PY) * T, 6, {
      topo: '#cbd5e1',
      lado: '#64748b',
      frente: '#94a3b8',
    });
    // Arquibancada da pista
    cena.caixa((11.5 + PX) * T, (30 + PY) * T, 0, (13.2 + PX) * T, (35 + PY) * T, 12, {
      topo: '#2f6fd0',
      lado: '#646872',
      frente: '#7a7e8a',
    });
  }

  function desenharMobiliario(cena) {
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
  }

  function desenhar(cena, t) {
    if (!cena) return;
    const tex = initCache();

    desenharChaoPraca(cena);
    desenharMuros(cena, tex);
    desenharAlambrados(cena, tex);
    desenharPistaSkate(cena);
    desenharMobiliario(cena);

    // Postes de iluminação noturna da Praça Jovem
    desenharPosteRefletor(cena, 11.4 * T, 5.2 * T, 6.5 * T, 6.2 * T, t);
    desenharPosteRefletor(cena, 11.4 * T, 11.4 * T, 6.5 * T, 9.8 * T, t);
    desenharPosteRefletor(cena, 11.4 * T, (18 + OV) * T, 6.5 * T, (17 + OV) * T, t);
    desenharPosteRefletor(cena, (19 + PX) * T, (3 + PY) * T, (16 + PX) * T, (9 + PY) * T, t);
  }

  const api = { desenhar };
  DL.SB3DCenario = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
