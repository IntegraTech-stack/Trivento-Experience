/* Trivento Experience — Cenário 3D / 2.5D do Bowl de Skate (Praça Jovem).
   Usa a API DL.SB3D (streetball-3d.js) em coordenadas do mundo da praça (px, T = 16).
   Desenha a malha 3D do bowl (duas bacias, fundo chato -BOWL_D, parede curva sombreada,
   faixa de azulejo azul, coping claro com contorno cartoon e coroa amarela no fundo),
   além da pista de skate em volta (quarter, funbox, corrimão, arquibancada) e delega o
   restante da praça para DL.SB3DCenario.desenhar(cena, t, game, { quadra: 'skate' }).
   NÃO desenha o jogador (responsabilidade de skate-bowl.js). */
(function () {
  'use strict';

  const root = typeof window !== 'undefined' ? window : globalThis;
  const DL = (root.DL = root.DL || {});
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const PX = 4;
  const PY = 1;
  const COROA = ['#..#..#', '##.#.##', '#######', '#######'];

  let CACHE_PISTA = null;
  let CACHE_BOWL = null;

  function obterContrato() {
    const ps = DL.PracaSkate || {};
    const T = ps.T || DL.T || 16;
    const BOWL = ps.BOWL || [
      { cx: (16 + PX) * T, cy: (21.6 + PY) * T, rx: 2.5 * T, ry: 3.3 * T },
      { cx: (16.1 + PX) * T, cy: (27.2 + PY) * T, rx: 2.6 * T, ry: 3.4 * T },
    ];
    const BOWL_D = ps.BOWL_D != null ? ps.BOWL_D : 18;
    const PISTA = ps.PISTA || {
      x0: (12 + PX) * T,
      y0: (3 + PY) * T,
      x1: (20 + PX) * T,
      y1: (31 + PY) * T,
    };
    const bowlR = ps.bowlR || function (x, y) {
      let r = 9;
      for (let i = 0; i < BOWL.length; i++) {
        const e = BOWL[i];
        r = Math.min(r, Math.hypot((x - e.cx) / e.rx, (y - e.cy) / e.ry));
      }
      return r;
    };
    const bowlZ = ps.bowlZ || function (x, y) {
      const r = bowlR(x, y);
      if (r >= 1) return 0;
      if (r <= 0.4) return -BOWL_D;
      return -BOWL_D * Math.cos(((r - 0.4) / 0.6) * Math.PI / 2);
    };
    return { T, BOWL, BOWL_D, PISTA, bowlR, bowlZ };
  }

  function criaTexturaPista() {
    if (CACHE_PISTA) return CACHE_PISTA;
    if (typeof document === 'undefined' || !document.createElement) return null;
    const w = 64;
    const h = 64;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (!g) return null;
    g.fillStyle = '#565b68';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(15, 23, 42, 0.16)';
    for (let i = 0; i < w; i += 32) {
      g.fillRect(i, 0, 1, h);
      g.fillRect(0, i, w, 1);
    }
    g.fillStyle = 'rgba(255, 255, 255, 0.05)';
    g.fillRect(6, 10, 10, 2);
    g.fillRect(38, 44, 12, 2);
    CACHE_PISTA = c;
    return c;
  }

  function rgb(r, g, b) {
    return 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ')';
  }

  function buildBowlCache(cfg) {
    if (CACHE_BOWL) return CACHE_BOWL;
    const { BOWL, BOWL_D, bowlR, bowlZ } = cfg;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const e of BOWL) {
      minX = Math.min(minX, e.cx - e.rx - 4);
      minY = Math.min(minY, e.cy - e.ry - 4);
      maxX = Math.max(maxX, e.cx + e.rx + 4);
      maxY = Math.max(maxY, e.cy + e.ry + 4);
    }

    const dx = 6;
    const dy = 8;
    const L = [0.35, 0.55, 0.76];
    const celulas = [];

    for (let y = minY; y < maxY; y += dy) {
      const y1 = Math.min(maxY, y + dy);
      for (let x = minX; x < maxX; x += dx) {
        const x1 = Math.min(maxX, x + dx);
        const cx = (x + x1) * 0.5;
        const cy = (y + y1) * 0.5;
        const r = bowlR(cx, cy);
        const r00 = bowlR(x, y);
        const r10 = bowlR(x1, y);
        const r11 = bowlR(x1, y1);
        const r01 = bowlR(x, y1);
        if (r >= 1.05 && r00 >= 1 && r10 >= 1 && r11 >= 1 && r01 >= 1) continue;

        const z00 = bowlZ(x, y);
        const z10 = bowlZ(x1, y);
        const z11 = bowlZ(x1, y1);
        const z01 = bowlZ(x, y1);
        const z = bowlZ(cx, cy);
        const zx = bowlZ(cx + 1, cy) - z;
        const zy = bowlZ(cx, cy + 1) - z;
        const n = Math.hypot(zx, zy, 1);
        const luz = clamp((-zx * L[0] - zy * L[1] + L[2]) / n, 0, 1);
        const fundo = 1 - 0.22 * (-z / Math.max(1, BOWL_D));

        let cor;
        let contorno = null;
        if (r > 0.945) {
          cor = '#dce3ee';
          contorno = '#1e293b';
        } else if (r > 0.84) {
          cor = r > 0.905 ? '#6ba7df' : '#3268a8';
          contorno = 'rgba(15, 23, 42, 0.25)';
        } else {
          const b = (0.64 + 0.42 * luz) * fundo;
          cor = rgb(168 * b, 174 * b, 188 * b);
        }

        celulas.push({
          pts: [[x, y, z00], [x1, y, z10], [x1, y1, z11], [x, y1, z01]],
          estilo: contorno ? { cor, contorno, lw: 0.7 } : cor,
        });
      }
    }

    // Coroa amarela pintada no fundo da bacia norte (BOWL[0])
    const e0 = BOWL[0];
    const coroaQuads = [];
    const cw = 3.2;
    const ch = 2.8;
    const ox = e0.cx - (7 * cw) / 2;
    const oy = e0.cy - (4 * ch) / 2;
    const zCoroa = -BOWL_D + 0.12;
    for (let j = 0; j < COROA.length; j++) {
      for (let i = 0; i < COROA[j].length; i++) {
        if (COROA[j][i] !== '#') continue;
        const qx = ox + i * cw;
        const qy = oy + j * ch;
        coroaQuads.push([
          [qx, qy, zCoroa],
          [qx + cw, qy, zCoroa],
          [qx + cw, qy + ch, zCoroa],
          [qx, qy + ch, zCoroa],
        ]);
      }
    }

    // Pontos do coping externo (contorno do bowl)
    const copingAnel = [];
    for (let i = 0; i < BOWL.length; i++) {
      const e = BOWL[i];
      const outra = BOWL[1 - i];
      const passos = 42;
      let seg = [];
      for (let k = 0; k <= passos; k++) {
        const a = (k / passos) * Math.PI * 2;
        const px = e.cx + Math.cos(a) * e.rx;
        const py = e.cy + Math.sin(a) * e.ry;
        const rOutra = Math.hypot((px - outra.cx) / outra.rx, (py - outra.cy) / outra.ry);
        if (rOutra >= 0.98) {
          seg.push([px, py, 0.25]);
        } else if (seg.length > 1) {
          copingAnel.push(seg);
          seg = [];
        } else {
          seg = [];
        }
      }
      if (seg.length > 1) copingAnel.push(seg);
    }

    CACHE_BOWL = { celulas, coroaQuads, copingAnel };
    return CACHE_BOWL;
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

  function desenharBowl(cena, cfg) {
    const bowl = buildBowlCache(cfg);
    for (let i = 0; i < bowl.celulas.length; i++) {
      const c = bowl.celulas[i];
      cena.chao(c.pts, c.estilo);
    }
    for (let i = 0; i < bowl.coroaQuads.length; i++) {
      cena.chao(bowl.coroaQuads[i], { cor: '#eab308', contorno: '#854d0e', lw: 0.6 });
    }
    for (let i = 0; i < bowl.copingAnel.length; i++) {
      const seg = bowl.copingAnel[i];
      for (let k = 0; k < seg.length - 1; k++) {
        cena.linha(seg[k], seg[k + 1], '#0f172a', 3.4, { chao: true });
        cena.linha(seg[k], seg[k + 1], '#e2e8f0', 1.8, { chao: true });
      }
    }
  }

  function desenharPistaEntorno(cena, cfg) {
    const { T, PISTA } = cfg;
    const texPista = criaTexturaPista();
    const estPista = texPista ? { img: texPista, div: 4 } : '#565b68';

    // Chão da pista de skate (pintado antes do bowl para o bowl ficar por cima)
    cena.chao(
      [
        [PISTA.x0, PISTA.y0, -0.08],
        [PISTA.x1, PISTA.y0, -0.08],
        [PISTA.x1, PISTA.y1, -0.08],
        [PISTA.x0, PISTA.y1, -0.08],
      ],
      estPista
    );
    // Borda cartoon da pista
    const bz = -0.02;
    cena.linha([PISTA.x0, PISTA.y0, bz], [PISTA.x1, PISTA.y0, bz], '#0f172a', 1.8, { chao: true });
    cena.linha([PISTA.x1, PISTA.y0, bz], [PISTA.x1, PISTA.y1, bz], '#0f172a', 1.8, { chao: true });
    cena.linha([PISTA.x1, PISTA.y1, bz], [PISTA.x0, PISTA.y1, bz], '#0f172a', 1.8, { chao: true });
    cena.linha([PISTA.x0, PISTA.y1, bz], [PISTA.x0, PISTA.y0, bz], '#0f172a', 1.8, { chao: true });

    // Quarter pipe oeste (com face inclinada e coping)
    const qx0 = (12 + PX) * T;
    const qx1 = (13.6 + PX) * T;
    const qx2 = (14.4 + PX) * T;
    const qy0 = (4.2 + PY) * T;
    const qy1 = (11.8 + PY) * T;
    const qh = 18;
    cena.caixa(qx0, qy0, 0, qx1, qy1, qh, {
      topo: '#7b808e',
      lado: '#4d525e',
      frente: '#5c6270',
      contorno: '#0f172a',
      lw: 1.6,
    });
    // Rampa do quarter
    cena.poligono([[qx1, qy0, qh], [qx2, qy0, 0], [qx2, qy1, 0], [qx1, qy1, qh]], {
      cor: '#6e7482',
      contorno: '#0f172a',
      lw: 1.5,
    });
    cena.linha([qx1, qy0, qh], [qx1, qy1, qh], '#0f172a', 3.4);
    cena.linha([qx1, qy0, qh], [qx1, qy1, qh], '#e2e8f0', 1.8);

    // Funbox central com rampa suave
    const fx0 = (15.5 + PX) * T;
    const fx1 = (18.5 + PX) * T;
    const fy0 = (6.2 + PY) * T;
    const fy1 = (7.8 + PY) * T;
    const fh = 7;
    cena.caixa(fx0, fy0, 0, fx1, fy1, fh, {
      topo: '#868b98',
      lado: '#555a66',
      frente: '#646a78',
      contorno: '#0f172a',
      lw: 1.5,
    });
    cena.poligono([[fx0, fy1, fh], [fx1, fy1, fh], [fx1, fy1 + 8, 0], [fx0, fy1 + 8, 0]], {
      cor: '#747987',
      contorno: '#0f172a',
      lw: 1.3,
    });

    // Corrimão arredondado
    const rx0 = (15.2 + PX) * T;
    const rx1 = (19.4 + PX) * T;
    const ry = (10.4 + PY) * T;
    posteRedondo(cena, rx0 + 3, ry, 0, 6, 0.7, { cor: '#94a3b8', contorno: '#0f172a', lw: 1.2 });
    posteRedondo(cena, rx1 - 3, ry, 0, 6, 0.7, { cor: '#94a3b8', contorno: '#0f172a', lw: 1.2 });
    cena.linha([rx0, ry, 6], [rx1, ry, 6], '#0f172a', 3.6);
    cena.linha([rx0, ry, 6], [rx1, ry, 6], '#e2e8f0', 1.8);

    // Arquibancada da pista (degraus)
    const ax0 = (11.5 + PX) * T;
    const ax1 = (13.2 + PX) * T;
    const ay0 = (30 + PY) * T;
    const ay1 = (35 + PY) * T;
    cena.caixa(ax0, ay0, 0, ax1, ay1, 6, {
      topo: '#646872',
      lado: '#525660',
      frente: '#7a7e8a',
      contorno: '#0f172a',
      lw: 1.5,
    });
    cena.caixa(ax0, ay0, 6, ax0 + (ax1 - ax0) * 0.58, ay1, 12, {
      topo: '#2f6fd0',
      lado: '#1e40af',
      frente: '#2563eb',
      contorno: '#0f172a',
      lw: 1.5,
    });

    // Lixeira cilíndrica perto da pista
    posteRedondo(cena, (12.3 + PX) * T, (17.3 + PY) * T, 0, 9.5, 3.2, {
      cor: '#eab308',
      contorno: '#0f172a',
      lw: 1.6,
    });
  }

  function desenhar(cena, t, game) {
    if (!cena) return;
    const cfg = obterContrato();

    if (DL.SB3DCenario && typeof DL.SB3DCenario.desenhar === 'function') {
      DL.SB3DCenario.desenhar(cena, t, game, { quadra: 'skate' });
    }

    desenharPistaEntorno(cena, cfg);
    desenharBowl(cena, cfg);
  }

  const api = { desenhar };
  DL.SkateBowlCenario = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
