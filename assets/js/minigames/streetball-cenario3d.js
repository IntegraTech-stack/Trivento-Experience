/* Trivento Experience — Cenário 3D / 2.5D da Praça Jovem ao redor da quadra de Streetball.
   Usa a API DL.SB3D (streetball-3d.js) em coordenadas do mundo da praça (px, T = 16).
   Desenha APENAS o entorno (a quadra e as cestas são desenhadas pelo streetball.js):
   calçada texturizada da praça, muros com as texturas exatas da praça (DL.Praca.arte.muroTextura),
   alambrado azul-escuro em losango com postes arredondados, postes de luz com lanterna redonda,
   pista de skate e quadra de vôlei em estética cartunesca com contornos escuros. */
(function () {
  'use strict';

  const root = typeof window !== 'undefined' ? window : globalThis;
  const DL = (root.DL = root.DL || {});
  const T = (DL && DL.T) || 16;

  // Coordenadas da Praça Jovem (mesmas constantes de maps/praca.js e quadra-igual-divisao)
  const OV = 3, OC = 6;
  const PX = 4, PY = 1;
  const MURO_N = { x0: 1 * T, y0: 2 * T, x1: 30 * T, y1: 3 * T, h: 46 };
  const MURO_O = { x0: 1 * T, y0: 3 * T, x1: 2 * T, y1: 43 * T, h: 46 };
  const BASQ = { x0: 2 * T, y0: 3 * T, x1: 11 * T, y1: 15.6 * T };
  const LBASQ = { x0: 2.5 * T, y0: 4 * T, x1: 10.5 * T, y1: 14.8 * T };
  const BASQ_CX = 6.5 * T;
  const VOLEI = { x0: 2 * T, y0: (13 + OV) * T, x1: 11 * T, y1: (21 + OV) * T };
  const CAMPO = { x0: 2 * T, y0: (21 + OC) * T, x1: 11 * T, y1: (36 + OC) * T };
  const LCAMPO = { x0: 3 * T, y0: (22 + OC) * T, x1: 10 * T, y1: (35 + OC) * T };
  const PISTA = { x0: (12 + PX) * T, y0: (3 + PY) * T, x1: 25 * T, y1: (31 + PY) * T };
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

  function criaTexturaAlambrado() {
    const w = 64, h = 24;
    const c = criaCanvas(w, h);
    if (!c) return null;
    const g = c.getContext('2d');

    g.strokeStyle = 'rgba(148, 163, 184, 0.36)';
    g.lineWidth = 1.2;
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
    g.fillRect(0, 0, w, 2);
    g.fillStyle = 'rgba(15, 23, 42, 0.55)';
    g.fillRect(0, h - 1.5, w, 1.5);

    return c;
  }

  // Textura sutil de lajotas pixel art para a calçada cinza-azulada da praça
  function criaTexturaCalcada() {
    const w = 96, h = 96;
    const c = criaCanvas(w, h);
    if (!c) return null;
    const g = c.getContext('2d');

    g.fillStyle = '#4a4d5b';
    g.fillRect(0, 0, w, h);
    const passo = 16;
    for (let y = 0; y < h; y += passo) {
      for (let x = 0; x < w; x += passo) {
        const hash = ((x * 7 + y * 13) % 11);
        if (hash < 3) {
          g.fillStyle = 'rgba(255,255,255,0.035)';
          g.fillRect(x + 1, y + 1, passo - 2, passo - 2);
        } else if (hash > 8) {
          g.fillStyle = 'rgba(15,23,42,0.07)';
          g.fillRect(x + 1, y + 1, passo - 2, passo - 2);
        }
        g.fillStyle = 'rgba(15,23,42,0.16)';
        g.fillRect(x, y, passo, 1);
        g.fillRect(x, y, 1, passo);
        // Pontinhos sutis de grão de asfalto/concreto
        if ((hash % 2) === 0) {
          g.fillStyle = 'rgba(255,255,255,0.04)';
          g.fillRect(x + 4 + (hash % 5), y + 5 + (hash % 4), 2, 2);
        }
      }
    }
    return c;
  }

  // Textura sutil de areia para a quadra de vôlei
  function criaTexturaAreia() {
    const w = 64, h = 64;
    const c = criaCanvas(w, h);
    if (!c) return null;
    const g = c.getContext('2d');

    g.fillStyle = '#7d6e52';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) {
      for (let x = 0; x < w; x += 4) {
        const v = (x * 11 + y * 17) % 13;
        if (v < 3) {
          g.fillStyle = 'rgba(255, 236, 195, 0.08)';
          g.fillRect(x, y, 2, 1);
        } else if (v > 10) {
          g.fillStyle = 'rgba(45, 34, 18, 0.1)';
          g.fillRect(x + 1, y + 1, 2, 1);
        }
      }
    }
    return c;
  }

  // Textura sutil de concreto para a pista de skate
  function criaTexturaPista() {
    const w = 64, h = 64;
    const c = criaCanvas(w, h);
    if (!c) return null;
    const g = c.getContext('2d');

    g.fillStyle = '#565b68';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(15, 23, 42, 0.14)';
    for (let i = 0; i < w; i += 32) {
      g.fillRect(i, 0, 1, h);
      g.fillRect(0, i, w, 1);
    }
    g.fillStyle = 'rgba(255, 255, 255, 0.04)';
    g.fillRect(6, 10, 10, 2);
    g.fillRect(38, 44, 12, 2);
    return c;
  }

  function initCache() {
    if (CACHE) return CACHE;
    CACHE = {
      tela: criaTexturaAlambrado(),
      calcada: criaTexturaCalcada(),
      areia: criaTexturaAreia(),
      pista: criaTexturaPista(),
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

  function posteRedondo(cena, x, y, z0, z1, raio, opts) {
    if (typeof cena.cilindro === 'function') {
      cena.cilindro(x, y, z0, z1, raio, opts);
    } else {
      cena.caixa(x - raio, y - raio, z0, x + raio, y + raio, z1, {
        topo: opts.cor,
        lado: opts.cor,
        frente: opts.cor,
        contorno: opts.contorno,
        lw: opts.lw,
      });
    }
  }

  function desenharBasqueteFundo(cena) {
    const x0 = LBASQ.x0, y0 = LBASQ.y0, x1 = LBASQ.x1, y1 = LBASQ.y1;
    const ym = (y0 + y1) / 2, ax = BASQ_CX, gw = 18, gh = 38;
    const L1 = '#d4d9e2', lw = 1.4;

    cena.chao([[BASQ.x0, BASQ.y0, -0.1], [BASQ.x1, BASQ.y0, -0.1], [BASQ.x1, BASQ.y1, -0.1], [BASQ.x0, BASQ.y1, -0.1]], '#33496b');
    cena.chao([[x0, y0, -0.06], [x1, y0, -0.06], [x1, y1, -0.06], [x0, y1, -0.06]], '#8d5846');
    const seg = (a, b) => cena.linha([a[0], a[1], -0.02], [b[0], b[1], -0.02], L1, lw, { chao: true });
    seg([x0, y0], [x1, y0]); seg([x0, y1], [x1, y1]); seg([x0, y0], [x0, y1]); seg([x1, y0], [x1, y1]);
    seg([x0, ym], [x1, ym]);
    if (typeof cena.arcoChao === 'function') {
      cena.arcoChao(ax, ym, 18, 0, Math.PI * 2, L1, lw);
    }
    for (const s of [1, -1]) {
      const by = s > 0 ? y0 : y1, ky = by + s * gh, ay = by + s * 6.4;
      cena.chao([[ax - gw, by, -0.04], [ax + gw, by, -0.04], [ax + gw, ky, -0.04], [ax - gw, ky, -0.04]], '#9b6248');
      seg([ax - gw, by], [ax - gw, ky]); seg([ax + gw, by], [ax + gw, ky]); seg([ax - gw, ky], [ax + gw, ky]);
      if (typeof cena.arcoChao === 'function') {
        cena.arcoChao(ax, ky, gw, s > 0 ? 0 : Math.PI, s > 0 ? Math.PI : Math.PI * 2, L1, lw);
        cena.arcoChao(ax, ay, 46, s > 0 ? 0 : Math.PI, s > 0 ? Math.PI : Math.PI * 2, L1, lw);
        cena.arcoChao(ax, by, 26, s > 0 ? 0 : Math.PI, s > 0 ? Math.PI : Math.PI * 2, 'rgba(240,200,70,0.6)', lw);
      }
      seg([ax - 46, by], [ax - 46, ay]); seg([ax + 46, by], [ax + 46, ay]);

      // Cesta e trave simplificadas ao fundo
      const out = s > 0 ? -1 : 1;
      const uPoste = 0.75 * T;
      const py = by + out * uPoste, tabY = ay - out * (-3);
      for (const v of [-16, 16]) {
        posteRedondo(cena, ax + v, by, 0, 15, 0.9, { cor: '#eef1f5', contorno: '#2b3442', lw: 1 });
      }
      cena.caixa(ax - 16, by - 0.8, 13.4, ax + 16, by + 0.8, 15, {
        topo: '#ffffff', lado: '#c9ced6', frente: '#e9edf2', contorno: '#2b3442', lw: 1,
      });
      posteRedondo(cena, ax, py, 0, 40, 1.8, { cor: '#3d5f8a', contorno: '#1b2a40', lw: 1 });
      cena.caixa(ax - 1, Math.min(py, tabY), 36, ax + 1, Math.max(py, tabY), 38, {
        topo: '#5a7eaa', lado: '#2e4a6e', frente: '#3d5f8a', contorno: '#1b2a40', lw: 1,
      });
      if (typeof cena.placa === 'function') {
        cena.placa(ax - 8, ax + 8, tabY, 27, 40, { cor: '#ffffff', contorno: '#2b3442', lw: 1 }, 2);
      } else {
        cena.caixa(ax - 8, tabY - 0.6, 27, ax + 8, tabY + 0.6, 40, {
          topo: '#ffffff', lado: '#c9ced6', frente: '#e9edf2', contorno: '#2b3442', lw: 1,
        });
      }
      cena.linha([ax - 3.2, ay, 30], [ax + 3.2, ay, 30], '#f97316', 2);
    }
  }

  function desenharCampoSociety(cena) {
    const x0 = LCAMPO.x0, y0 = LCAMPO.y0, x1 = LCAMPO.x1, y1 = LCAMPO.y1;
    const ym = (y0 + y1) / 2, cx = (x0 + x1) / 2;
    const L1 = 'rgba(241,245,249,0.6)', lw = 1.3;
    cena.chao([[CAMPO.x0, CAMPO.y0, -0.1], [CAMPO.x1, CAMPO.y0, -0.1], [CAMPO.x1, CAMPO.y1, -0.1], [CAMPO.x0, CAMPO.y1, -0.1]], '#2b6138');
    cena.chao([[x0, y0, -0.06], [x1, y0, -0.06], [x1, y1, -0.06], [x0, y1, -0.06]], '#347744');
    const seg = (a, b) => cena.linha([a[0], a[1], -0.02], [b[0], b[1], -0.02], L1, lw, { chao: true });
    seg([x0, y0], [x1, y0]); seg([x0, y1], [x1, y1]); seg([x0, y0], [x0, y1]); seg([x1, y0], [x1, y1]);
    seg([x0, ym], [x1, ym]);
    if (typeof cena.arcoChao === 'function') {
      cena.arcoChao(cx, ym, 16, 0, Math.PI * 2, L1, lw);
    }
  }

  function desenharChaoPraca(cena, tex, modoVolei) {
    const estCalcada = tex.calcada ? { img: tex.calcada, div: 4 } : '#4a4d5b';
    const estAreia = tex.areia ? { img: tex.areia, div: 4 } : '#7d6e52';
    const estPista = tex.pista ? { img: tex.pista, div: 4 } : '#565b68';

    // Calçada cinza-azulada da praça APENAS fora das quadras (para não competir no sort de _chao)
    cena.chao([[1 * T, 2 * T, -0.18], [30 * T, 2 * T, -0.18], [30 * T, BASQ.y0, -0.18], [1 * T, BASQ.y0, -0.18]], estCalcada);
    const sulMax = modoVolei ? 43 * T : 34 * T;
    cena.chao([[1 * T, BASQ.y0, -0.18], [BASQ.x0, BASQ.y0, -0.18], [BASQ.x0, sulMax, -0.18], [1 * T, sulMax, -0.18]], estCalcada);
    cena.chao([[BASQ.x1, BASQ.y0, -0.18], [30 * T, BASQ.y0, -0.18], [30 * T, sulMax, -0.18], [BASQ.x1, sulMax, -0.18]], estCalcada);
    cena.chao([[BASQ.x0, BASQ.y1, -0.18], [BASQ.x1, BASQ.y1, -0.18], [BASQ.x1, VOLEI.y0, -0.18], [BASQ.x0, VOLEI.y0, -0.18]], estCalcada);

    if (modoVolei) {
      cena.chao([[BASQ.x0, VOLEI.y1, -0.18], [BASQ.x1, VOLEI.y1, -0.18], [BASQ.x1, CAMPO.y0, -0.18], [BASQ.x0, CAMPO.y0, -0.18]], estCalcada);
      cena.chao([[BASQ.x0, CAMPO.y1, -0.18], [BASQ.x1, CAMPO.y1, -0.18], [BASQ.x1, 43 * T, -0.18], [BASQ.x0, 43 * T, -0.18]], estCalcada);
      // No modo vôlei: NÃO desenha o chão/linhas/rede do VOLEI (desenhado por quadra-volei.js);
      // desenha a quadra de basquete simplificada ao fundo e o campo society ao sul.
      desenharBasqueteFundo(cena);
      desenharCampoSociety(cena);
    } else {
      cena.chao([[BASQ.x0, VOLEI.y1, -0.18], [BASQ.x1, VOLEI.y1, -0.18], [BASQ.x1, 34 * T, -0.18], [BASQ.x0, 34 * T, -0.18]], estCalcada);
      // Quadra de Vôlei de Areia (ao sul da quadra de basquete)
      cena.chao([[VOLEI.x0, VOLEI.y0, -0.08], [VOLEI.x1, VOLEI.y0, -0.08], [VOLEI.x1, VOLEI.y1, -0.08], [VOLEI.x0, VOLEI.y1, -0.08]], estAreia);
      const lv0x = 3.5 * T, lv1x = 9.5 * T, lv0y = (14 + OV) * T, lv1y = (20 + OV) * T, redeY = (17 + OV) * T;
      cena.linha([lv0x, lv0y, -0.04], [lv1x, lv0y, -0.04], 'rgba(241,245,249,0.55)', 1.2, { chao: true });
      cena.linha([lv1x, lv0y, -0.04], [lv1x, lv1y, -0.04], 'rgba(241,245,249,0.55)', 1.2, { chao: true });
      cena.linha([lv1x, lv1y, -0.04], [lv0x, lv1y, -0.04], 'rgba(241,245,249,0.55)', 1.2, { chao: true });
      cena.linha([lv0x, lv1y, -0.04], [lv0x, lv0y, -0.04], 'rgba(241,245,249,0.55)', 1.2, { chao: true });
      cena.linha([lv0x, redeY, -0.04], [lv1x, redeY, -0.04], 'rgba(241,245,249,0.35)', 1.2, { chao: true });
    }

    // Pista ampliada e piso de borracha da academia, sem a antiga bacia.
    cena.chao([[PISTA.x0, PISTA.y0, -0.08], [PISTA.x1, PISTA.y0, -0.08], [PISTA.x1, PISTA.y1, -0.08], [PISTA.x0, PISTA.y1, -0.08]], estPista);
    cena.chao([[19 * T, 32 * T, -0.04], [26 * T, 32 * T, -0.04], [26 * T, 37 * T, -0.04], [19 * T, 37 * T, -0.04]], '#355b54');
  }

  function desenharMuros(cena, tex) {
    const imgN = obterMuroTextura('N', tex.fallbackN);
    const imgO = obterMuroTextura('O', tex.fallbackO);

    // Muro Norte com contorno cartoon escuro
    cena.caixa(MURO_N.x0, MURO_N.y0, 0, MURO_N.x1, MURO_N.y1, MURO_N.h, {
      topo: '#9a9da5',
      lado: '#6c6f77',
      frente: '#7b7e86',
      contorno: '#111827',
      lw: 1.6,
    });
    cena.caixa(MURO_N.x0 - 1, MURO_N.y0 - 1, MURO_N.h, MURO_N.x1 + 1, MURO_N.y1 + 1, MURO_N.h + 2.5, {
      topo: '#b8bbc2',
      lado: '#7c7f87',
      frente: '#8e9199',
      contorno: '#111827',
      lw: 1.6,
    });
    if (imgN) {
      cena.parede(MURO_N.x0, MURO_N.y1 + 0.15, MURO_N.x1, MURO_N.y1 + 0.15, 0, MURO_N.h, {
        img: imgN,
        div: 14,
        bias: -0.2,
      });
    }

    // Muro Oeste (sul -> norte) com contorno cartoon escuro
    cena.caixa(MURO_O.x0, MURO_O.y0, 0, MURO_O.x1, MURO_O.y1, MURO_O.h, {
      topo: '#9a9da5',
      lado: '#6c6f77',
      frente: '#7b7e86',
      contorno: '#111827',
      lw: 1.6,
    });
    cena.caixa(MURO_O.x0 - 1, MURO_O.y0 - 1, MURO_O.h, MURO_O.x1 + 1, MURO_O.y1 + 1, MURO_O.h + 2.5, {
      topo: '#b8bbc2',
      lado: '#7c7f87',
      frente: '#8e9199',
      contorno: '#111827',
      lw: 1.6,
    });
    if (imgO) {
      cena.parede(MURO_O.x1 + 0.15, MURO_O.y1, MURO_O.x1 + 0.15, MURO_O.y0, 0, MURO_O.h, {
        img: imgO,
        div: 28,
        bias: -0.2,
      });
    }

    // Pilar arredondado suavizando o encontro dos muros N e O
    posteRedondo(cena, MURO_O.x1, MURO_N.y1, 0, MURO_N.h + 3, 2, {
      cor: '#8e9199',
      contorno: '#111827',
      lw: 1.8,
    });
  }

  function desenharTrechoAlambrado(cena, tex, x0, y0, x1, y1, opts) {
    const H = 22;
    const vert = Math.abs(x0 - x1) < 0.1;
    const alpha = opts && opts.alpha != null ? opts.alpha : 0.62;
    const sutil = alpha < 0.25;
    cena.parede(x0, y0, x1, y1, 0, H, tex.tela
      ? { img: tex.tela, alpha, div: 4 }
      : { cor: `rgba(100,116,139,${(alpha * 0.35).toFixed(2)})`, contorno: sutil ? 'rgba(30,41,59,0.22)' : '#1e293b', lw: 1.4, alpha });

    // Barra superior com contorno escuro + tubo metálico (sutil quando entre a câmera e a quadra)
    if (sutil) {
      cena.linha([x0, y0, H], [x1, y1, H], 'rgba(203,213,225,0.2)', 1.4);
      return;
    }
    cena.linha([x0, y0, H], [x1, y1, H], '#0f172a', 3.2);
    cena.linha([x0, y0, H], [x1, y1, H], '#cbd5e1', 1.6);

    const len = vert ? Math.abs(y1 - y0) : Math.abs(x1 - x0);
    const passos = Math.max(1, Math.round(len / T));
    for (let i = 0; i <= passos; i++) {
      const k = i / passos;
      const px = x0 + (x1 - x0) * k;
      const py = y0 + (y1 - y0) * k;
      posteRedondo(cena, px, py, 0, H + 1.5, 0.9, {
        cor: '#525b6b',
        contorno: '#0f172a',
        lw: 1.4,
      });
    }
  }

  function desenharAlambrados(cena, tex, modoVolei) {
    // Alambrado Leste da quadra de basquete (BASQ y: 3..15.6 tiles, portão aberto y: 7..9)
    desenharTrechoAlambrado(cena, tex, CERCA_X, 3.1 * T, CERCA_X, 7 * T);
    desenharTrechoAlambrado(cena, tex, CERCA_X, 9 * T, CERCA_X, BASQ.y1);
    // Balizadores arredondados no portão de entrada
    posteRedondo(cena, CERCA_X + 0.5, 7 * T, 0, 23.5, 1.15, { cor: '#64748b', contorno: '#0f172a', lw: 1.5 });
    posteRedondo(cena, CERCA_X + 0.5, 9 * T, 0, 23.5, 1.15, { cor: '#64748b', contorno: '#0f172a', lw: 1.5 });

    // Alambrado Sul da quadra de basquete
    desenharTrechoAlambrado(cena, tex, BASQ.x0, BASQ.y1, CERCA_X, BASQ.y1);
    // Alambrado Norte da quadra de vôlei
    desenharTrechoAlambrado(cena, tex, BASQ.x0, VOLEI.y0 + 0.1 * T, CERCA_X, VOLEI.y0 + 0.1 * T);

    if (modoVolei) {
      // Alambrado Leste da quadra de vôlei com portão aberto em y = (VOLEI.y0+2T)..(VOLEI.y0+4T)
      const g0 = VOLEI.y0 + 2 * T, g1 = VOLEI.y0 + 4 * T;
      desenharTrechoAlambrado(cena, tex, CERCA_X, VOLEI.y0 + 0.1 * T, CERCA_X, g0);
      desenharTrechoAlambrado(cena, tex, CERCA_X, g1, CERCA_X, VOLEI.y1 - 0.1 * T);
      posteRedondo(cena, CERCA_X + 0.5, g0, 0, 23.5, 1.15, { cor: '#64748b', contorno: '#0f172a', lw: 1.5 });
      posteRedondo(cena, CERCA_X + 0.5, g1, 0, 23.5, 1.15, { cor: '#64748b', contorno: '#0f172a', lw: 1.5 });
      // Trecho SUL (y=384) fica entre a câmera e a quadra de vôlei -> translúcido (alpha ~0.12)
      desenharTrechoAlambrado(cena, tex, VOLEI.x0, VOLEI.y1 - 0.1 * T, CERCA_X, VOLEI.y1 - 0.1 * T, { alpha: 0.12 });
      // Alambrado Norte do campo society
      desenharTrechoAlambrado(cena, tex, CAMPO.x0, CAMPO.y0 + 0.1 * T, CERCA_X, CAMPO.y0 + 0.1 * T, { alpha: 0.35 });
    }
  }

  function desenharPosteRefletor(cena, x, y, miraX, miraY, t) {
    const H = 56;
    cena.discoChao(x, y, 2.8, 1.8, { cor: 'rgba(0,0,0,0.42)' });

    // Base arredondada do poste
    posteRedondo(cena, x, y, 0, 3, 2, {
      cor: '#475569',
      contorno: '#0f172a',
      lw: 1.6,
    });
    // Poste cilíndrico arredondado com contorno cartoon escuro
    posteRedondo(cena, x, y, 0, H, 1.2, {
      cor: '#3b4252',
      contorno: '#0f172a',
      lw: 1.8,
    });

    const dx = miraX - x, dy = miraY - y;
    const len = Math.hypot(dx, dy) || 1;
    const bx = x + (dx / len) * 3.5, by = y + (dy / len) * 3.5;

    // Braço do poste e lanterna arredondada
    cena.linha([x, y, H - 1], [bx, by, H], '#0f172a', 3);
    cena.linha([x, y, H - 1], [bx, by, H], '#475569', 1.6);

    posteRedondo(cena, bx, by, H - 2.2, H + 0.4, 2.2, {
      cor: '#fef08a',
      contorno: '#0f172a',
      lw: 1.4,
      sombra: false,
      brilho: true,
    });
    posteRedondo(cena, bx, by, H + 0.2, H + 2.6, 2.6, {
      cor: '#1e293b',
      contorno: '#090d16',
      lw: 1.6,
    });

    const pulso = 0.24 + 0.025 * Math.sin((t || 0) * 1.6 + x * 0.05);
    cena.luz(miraX, miraY, 64, '#ffd28a', pulso);
    cena.luz(x, y, 24, '#ffe0a6', 0.15);
  }

  function desenharPistaSkate(cena) {
    // Quarter pipe com bordas arredondadas no topo (coping)
    cena.caixa((12 + PX) * T, (4.2 + PY) * T, 0, (14 + PX) * T, (11.8 + PY) * T, 18, {
      topo: '#7b808e',
      lado: '#4d525e',
      frente: '#5c6270',
      contorno: '#111827',
      lw: 1.5,
    });
    cena.linha([(14 + PX) * T, (4.2 + PY) * T, 18], [(14 + PX) * T, (11.8 + PY) * T, 18], '#0f172a', 3.4);
    cena.linha([(14 + PX) * T, (4.2 + PY) * T, 18], [(14 + PX) * T, (11.8 + PY) * T, 18], '#cbd5e1', 1.6);

    // Funbox com cantos arredondados
    cena.caixa((15.5 + PX) * T, (6.2 + PY) * T, 0, (18.5 + PX) * T, (7.8 + PY) * T, 7, {
      topo: '#868b98',
      lado: '#555a66',
      frente: '#646a78',
      contorno: '#111827',
      lw: 1.4,
    });
    // Corrimão arredondado com postes cilíndricos
    posteRedondo(cena, (15.4 + PX) * T, (10.4 + PY) * T, 0, 6, 0.7, { cor: '#94a3b8', contorno: '#0f172a', lw: 1.2 });
    posteRedondo(cena, (19.2 + PX) * T, (10.4 + PY) * T, 0, 6, 0.7, { cor: '#94a3b8', contorno: '#0f172a', lw: 1.2 });
    cena.linha([(15.2 + PX) * T, (10.4 + PY) * T, 6], [(19.4 + PX) * T, (10.4 + PY) * T, 6], '#0f172a', 3.4);
    cena.linha([(15.2 + PX) * T, (10.4 + PY) * T, 6], [(19.4 + PX) * T, (10.4 + PY) * T, 6], '#e2e8f0', 1.8);

    // Arquibancada da pista
    cena.caixa((11.5 + PX) * T, (30 + PY) * T, 0, (13.2 + PX) * T, (35 + PY) * T, 12, {
      topo: '#2f6fd0',
      lado: '#646872',
      frente: '#7a7e8a',
      contorno: '#111827',
      lw: 1.5,
    });

    // Lixeira cilíndrica arredondada perto da pista
    posteRedondo(cena, (12.3 + PX) * T, (17.3 + PY) * T, 0, 9.5, 3.2, {
      cor: '#eab308',
      contorno: '#0f172a',
      lw: 1.6,
    });
  }

  function desenhar(cena, t, game, opcoes) {
    if (!cena) return;
    const tex = initCache();
    const quadra = (opcoes && opcoes.quadra) || 'basquete';
    const modoVolei = quadra === 'volei';

    desenharChaoPraca(cena, tex, modoVolei);
    desenharMuros(cena, tex);
    desenharAlambrados(cena, tex, modoVolei);
    desenharPistaSkate(cena);
    // Academia ao sul da pista, cercada em azul com os três acessos abertos (borda oeste em x=16, como praca.js ACAD).
    for (const [x0, y0, x1, y1] of [[16,32,22,32],[23,32,26,32],[16,37,26,37],
      [16,32,16,34],[16,35,16,37],[26,32,26,34],[26,35,26,37]]) {
      for (const z of [4, 10]) cena.linha([x0*T,y0*T,z],[x1*T,y1*T,z],'#2785c7',2);
      const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0));
      for(let i=0;i<=n;i++) posteRedondo(cena,(x0+(x1-x0)*i/n)*T,(y0+(y1-y0)*i/n)*T,0,12,0.8,
        {cor:'#2785c7',contorno:'#153b60',lw:1});
    }

    // Postes de luz da praça (sem bancos nem árvores do lado de fora)
    desenharPosteRefletor(cena, 11.4 * T, 5.2 * T, 6.5 * T, 6.8 * T, t);
    desenharPosteRefletor(cena, 11.4 * T, 12.2 * T, 6.5 * T, 11.5 * T, t);
    desenharPosteRefletor(cena, 11.4 * T, (19 + OV) * T, 6.5 * T, (18 + OV) * T, t);
    if (modoVolei) {
      desenharPosteRefletor(cena, 11.4 * T, (21.5 + OV) * T, 6.5 * T, (19.5 + OV) * T, t);
    }
    desenharPosteRefletor(cena, (19 + PX) * T, (3 + PY) * T, (16 + PX) * T, (9 + PY) * T, t);
  }

  const api = { desenhar };
  DL.SB3DCenario = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
