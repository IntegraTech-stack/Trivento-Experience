/* Trivento Experience — Cenário 3D / 2.5D da Praça Jovem ao redor da quadra de Streetball.
   Usa a API DL.SB3D (streetball-3d.js) em coordenadas do mundo da praça (px, T = 16).
   Desenha APENAS o entorno (a quadra e as cestas são desenhadas pelo streetball.js):
   calçada cinza-azulada da praça, muros com as texturas exatas da praça (DL.Praca.arte.muroTextura),
   alambrado azul-escuro em losango com portão leste aberto, postes de luz com lanterna,
   pista de skate e quadra de vôlei. Sem bancos nem árvores fora da quadra. */
(function () {
  'use strict';

  const root = typeof window !== 'undefined' ? window : globalThis;
  const DL = (root.DL = root.DL || {});
  const T = (DL && DL.T) || 16;

  // Coordenadas da Praça Jovem (mesmas constantes de maps/praca.js e quadra-igual-divisao)
  const OV = 3;
  const PX = 4, PY = 1;
  const MURO_N = { x0: 1 * T, y0: 2 * T, x1: 30 * T, y1: 3 * T, h: 46 };
  const MURO_O = { x0: 1 * T, y0: 3 * T, x1: 2 * T, y1: 43 * T, h: 46 };
  const BASQ = { x0: 2 * T, y0: 3 * T, x1: 11 * T, y1: 15.6 * T };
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

  function criaFallbackMuro(w, h, corBase) {
    const c = criaCanvas(w, h);
    if (!c) return null;
    const g = c.getContext('2d');
    g.fillStyle = corBase || '#5a5d66';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#7b7e86';
    g.fillRect(0, 0, w, 3);
    g.fillStyle = '#43464f';
    g.fillRect(0, h - 4, w, 4);
    return c;
  }

  // Tela do alambrado no estilo da praça (losangos em tom cinza/azul-escuro, bem transparente)
  function criaTexturaAlambrado() {
    const w = 64, h = 24;
    const c = criaCanvas(w, h);
    if (!c) return null;
    const g = c.getContext('2d');

    g.strokeStyle = 'rgba(148, 163, 184, 0.34)';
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
    g.fillStyle = '#9aa3ad';
    g.fillRect(0, 0, w, 1.5);
    g.fillStyle = 'rgba(100, 116, 139, 0.55)';
    g.fillRect(0, h - 1, w, 1);

    return c;
  }

  function initCache() {
    if (CACHE) return CACHE;
    CACHE = {
      tela: criaTexturaAlambrado(),
      fallbackN: criaFallbackMuro((MURO_N.x1 - MURO_N.x0), MURO_N.h, '#585c66'),
      fallbackO: criaFallbackMuro((MURO_O.y1 - MURO_O.y0), MURO_O.h, '#50545e'),
    };
    return CACHE;
  }

  function obterMuroTextura(lado, fallback) {
    const arte = DL.Praca && DL.Praca.arte;
    if (arte && typeof arte.muroTextura === 'function') {
      const tex = arte.muroTextura(lado);
      if (tex) return tex;
    }
    return fallback;
  }

  function desenharChaoPraca(cena) {
    // Calçada cinza-azulada da praça (mesma cor '#4a4d5b' de praca.js)
    cena.chao([[1 * T, 2 * T, -0.18], [30 * T, 2 * T, -0.18], [30 * T, 34 * T, -0.18], [1 * T, 34 * T, -0.18]], '#4a4d5b');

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
    const imgN = obterMuroTextura('N', tex.fallbackN);
    const imgO = obterMuroTextura('O', tex.fallbackO);

    // Muro Norte (oeste -> leste, mesmo acabamento e grafite da praça)
    cena.caixa(MURO_N.x0, MURO_N.y0, 0, MURO_N.x1, MURO_N.y1, MURO_N.h, {
      topo: '#9a9da5',
      lado: '#6c6f77',
      frente: '#7b7e86',
    });
    cena.caixa(MURO_N.x0 - 1, MURO_N.y0 - 1, MURO_N.h, MURO_N.x1 + 1, MURO_N.y1 + 1, MURO_N.h + 2, {
      topo: '#b8bbc2',
      lado: '#7c7f87',
      frente: '#8e9199',
    });
    if (imgN) {
      cena.parede(MURO_N.x0, MURO_N.y1 + 0.15, MURO_N.x1, MURO_N.y1 + 0.15, 0, MURO_N.h, {
        img: imgN,
        div: 10,
        bias: -0.2,
      });
    }

    // Muro Oeste (sul -> norte, mesma orientação de praca.js para alinhar AMIGOS/rostos/GOL)
    cena.caixa(MURO_O.x0, MURO_O.y0, 0, MURO_O.x1, MURO_O.y1, MURO_O.h, {
      topo: '#9a9da5',
      lado: '#6c6f77',
      frente: '#7b7e86',
    });
    cena.caixa(MURO_O.x0 - 1, MURO_O.y0 - 1, MURO_O.h, MURO_O.x1 + 1, MURO_O.y1 + 1, MURO_O.h + 2, {
      topo: '#b8bbc2',
      lado: '#7c7f87',
      frente: '#8e9199',
    });
    if (imgO) {
      cena.parede(MURO_O.x1 + 0.15, MURO_O.y1, MURO_O.x1 + 0.15, MURO_O.y0, 0, MURO_O.h, {
        img: imgO,
        div: 12,
        bias: -0.2,
      });
    }
  }

  function desenharTrechoAlambrado(cena, tex, x0, y0, x1, y1) {
    const H = 22;
    const vert = Math.abs(x0 - x1) < 0.1;
    cena.parede(x0, y0, x1, y1, 0, H, tex.tela
      ? { img: tex.tela, alpha: 0.62, div: 4 }
      : { cor: 'rgba(100,116,139,0.22)', contorno: '#9aa3ad', lw: 1 });

    cena.linha([x0, y0, H], [x1, y1, H], '#9aa3ad', 1.4);

    const len = vert ? Math.abs(y1 - y0) : Math.abs(x1 - x0);
    const passos = Math.max(1, Math.round(len / T));
    for (let i = 0; i <= passos; i++) {
      const k = i / passos;
      const px = x0 + (x1 - x0) * k;
      const py = y0 + (y1 - y0) * k;
      cena.caixa(px - 0.7, py - 0.7, 0, px + 0.7, py + 0.7, H + 1.2, {
        topo: '#6a707c',
        lado: '#3a3f4a',
        frente: '#4a505c',
      });
    }
  }

  function desenharAlambrados(cena, tex) {
    // Alambrado Leste da quadra de basquete (BASQ y: 3..15.6 tiles, portão aberto y: 7..9)
    desenharTrechoAlambrado(cena, tex, CERCA_X, 3.1 * T, CERCA_X, 7 * T);
    desenharTrechoAlambrado(cena, tex, CERCA_X, 9 * T, CERCA_X, BASQ.y1);
    // Alambrado Sul da quadra de basquete
    desenharTrechoAlambrado(cena, tex, BASQ.x0, BASQ.y1, CERCA_X, BASQ.y1);
    // Alambrado Norte da quadra de vôlei
    desenharTrechoAlambrado(cena, tex, BASQ.x0, VOLEI.y0 + 0.1 * T, CERCA_X, VOLEI.y0 + 0.1 * T);
  }

  function desenharPosteRefletor(cena, x, y, miraX, miraY, t) {
    const H = 56;
    cena.discoChao(x, y, 2.4, 1.5, { cor: 'rgba(0,0,0,0.36)' });
    // Poste escuro fino (estilo da praça)
    cena.caixa(x - 0.9, y - 0.9, 0, x + 0.9, y + 0.9, H, {
      topo: '#4b5563',
      lado: '#242933',
      frente: '#2e3440',
    });
    const dx = miraX - x, dy = miraY - y;
    const len = Math.hypot(dx, dy) || 1;
    const bx = x + (dx / len) * 3.2, by = y + (dy / len) * 3.2;
    // Cabeça escura com lanterna quente voltada para a quadra
    cena.caixa(bx - 2, by - 2, H - 1.5, bx + 2, by + 2, H + 1.5, {
      topo: '#334155',
      lado: '#1e293b',
      frente: '#fef08a',
    });

    const pulso = 0.22 + 0.025 * Math.sin((t || 0) * 1.6 + x * 0.05);
    cena.luz(miraX, miraY, 64, '#ffd28a', pulso);
    cena.luz(x, y, 22, '#ffe0a6', 0.14);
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

  function desenhar(cena, t) {
    if (!cena) return;
    const tex = initCache();

    desenharChaoPraca(cena);
    desenharMuros(cena, tex);
    desenharAlambrados(cena, tex);
    desenharPistaSkate(cena);

    // Postes de luz da praça (sem bancos nem árvores do lado de fora)
    desenharPosteRefletor(cena, 11.4 * T, 5.2 * T, 6.5 * T, 6.8 * T, t);
    desenharPosteRefletor(cena, 11.4 * T, 12.2 * T, 6.5 * T, 11.5 * T, t);
    desenharPosteRefletor(cena, 11.4 * T, (19 + OV) * T, 6.5 * T, (18 + OV) * T, t);
    desenharPosteRefletor(cena, (19 + PX) * T, (3 + PY) * T, (16 + PX) * T, (9 + PY) * T, t);
  }

  const api = { desenhar };
  DL.SB3DCenario = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
