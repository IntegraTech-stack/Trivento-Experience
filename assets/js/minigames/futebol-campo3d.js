/* Trivento Experience — Câmera e renderização 2.5D/3D do campo de futebol.
   Módulo puro de Canvas 2D (sem estado global obrigatório além de suavização de câmera),
   projetando a quadra na horizontal (eixo y do motor = esquerda -> direita; x = fundo -> frente)
   com perspectiva leve (~0.40 rad do zênite) inspirada na câmera da referência.

   Contrato (DL.FutebolCampo3D):
     camera(cw, ch, focoX, focoY, quadra) -> cam { toS(x, y, z=0) -> {x, y, s}, escala, quadra }
     desenharCampo(g, cam, quadra, t)
     desenharGol(g, cam, lado, quadra) */
(function (root) {
  'use strict';

  const DL = (root.DL = root.DL || {});

  const QUADRA_PADRAO = Object.freeze({
    w: 112,
    h: 208,
    gol: Object.freeze({ x: 56, meia: 19, altura: 12, fundo: 10 }),
    area: Object.freeze({ meia: 34, prof: 26 }),
  });

  // Inclinação leve a partir do zênite (~23 graus = 0.40 rad)
  const PITCH = 0.40;
  const COS_P = Math.cos(PITCH);
  const SIN_P = Math.sin(PITCH);
  const DIST_CAM = 260;
  const ALTURA_FATOR = SIN_P * 1.42;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;

  let camSuave = null;

  function normalizarQuadra(quadra) {
    const q = quadra || QUADRA_PADRAO;
    const gol = q.gol || QUADRA_PADRAO.gol;
    const area = q.area || QUADRA_PADRAO.area;
    return {
      w: Number.isFinite(q.w) ? q.w : QUADRA_PADRAO.w,
      h: Number.isFinite(q.h) ? q.h : QUADRA_PADRAO.h,
      gol: {
        x: Number.isFinite(gol.x) ? gol.x : (Number.isFinite(q.w) ? q.w / 2 : QUADRA_PADRAO.gol.x),
        meia: Number.isFinite(gol.meia) ? gol.meia : QUADRA_PADRAO.gol.meia,
        altura: Number.isFinite(gol.altura) ? gol.altura : QUADRA_PADRAO.gol.altura,
        fundo: Number.isFinite(gol.fundo) ? gol.fundo : QUADRA_PADRAO.gol.fundo,
      },
      area: {
        meia: Number.isFinite(area.meia) ? area.meia : QUADRA_PADRAO.area.meia,
        prof: Number.isFinite(area.prof) ? area.prof : QUADRA_PADRAO.area.prof,
      },
    };
  }

  function resetCamera() {
    camSuave = null;
  }

  /**
   * Cria a projeção de câmera 3D leve seguindo (focoX, focoY) no campo horizontal.
   * @param {number} cw Largura do canvas em px
   * @param {number} ch Altura do canvas em px
   * @param {number} focoX Coordenada X do motor (0..quadra.w, vertical na tela)
   * @param {number} focoY Coordenada Y do motor (0..quadra.h, horizontal na tela)
   * @param {object} [quadra] Dimensões da quadra
   */
  function camera(cw, ch, focoX, focoY, quadra) {
    const W = Math.max(1, Number(cw) || 800);
    const H = Math.max(1, Number(ch) || 600);
    const q = normalizarQuadra(quadra);
    const fundo = q.gol.fundo;

    // Zoom tipo referência (~1/3 a ~45% do comprimento do campo visível na horizontal)
    const spanYVisivel = clamp(q.h * 0.44, 72, 108);
    const escalaH = W / spanYVisivel;
    const escalaV = H / (q.w * 0.86);
    const escala = Math.max(escalaH, escalaV * 0.72);

    const alvoX = Number.isFinite(focoX) ? focoX : q.w * 0.5;
    const alvoY = Number.isFinite(focoY) ? focoY : q.h * 0.5;

    // Limites de câmera para não expor vazio excessivo fora das bordas
    const meiaJanelaY = (W * 0.5) / escala;
    const minY = -fundo - 12 + meiaJanelaY;
    const maxY = q.h + fundo + 12 - meiaJanelaY;
    const clampedY = minY <= maxY ? clamp(alvoY, minY, maxY) : q.h * 0.5;

    const meiaJanelaX = (H * 0.5) / (escala * COS_P);
    const minX = -10 + meiaJanelaX;
    const maxX = q.w + 10 - meiaJanelaX;
    const clampedX = minX <= maxX ? clamp(alvoX, minX, maxX) : q.w * 0.5;

    if (!camSuave || Math.hypot(clampedX - camSuave.x, clampedY - camSuave.y) > 90) {
      camSuave = { x: clampedX, y: clampedY };
    } else {
      camSuave.x = lerp(camSuave.x, clampedX, 0.16);
      camSuave.y = lerp(camSuave.y, clampedY, 0.16);
    }

    const camX = camSuave.x;
    const camY = camSuave.y;
    const centroTelaX = W * 0.5;
    const centroTelaY = H * 0.52;

    function toS(x, y, z) {
      const zz = Number.isFinite(z) ? z : 0;
      const du = y - camY;
      const dv = x - camX;
      const prof = Math.max(42, DIST_CAM - dv * SIN_P - zz * 0.35);
      const persp = DIST_CAM / prof;
      const s = escala * persp;
      return {
        x: centroTelaX + du * s,
        y: centroTelaY + dv * COS_P * s - zz * ALTURA_FATOR * s,
        s,
      };
    }

    return {
      cw: W,
      ch: H,
      escala,
      camX,
      camY,
      quadra: q,
      toS,
    };
  }

  /* ------------------------------------------------------------------ */
  /* Primitivas em perspectiva                                          */
  /* ------------------------------------------------------------------ */
  function poly(g, pts, fill, stroke, lineWidth) {
    if (!pts || pts.length < 3) return;
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
    g.closePath();
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    if (stroke) {
      g.strokeStyle = stroke;
      if (lineWidth) g.lineWidth = lineWidth;
      g.stroke();
    }
  }

  function quadChao(g, cam, x0, y0, x1, y1, fill, stroke, lw) {
    const p0 = cam.toS(x0, y0, 0);
    const p1 = cam.toS(x0, y1, 0);
    const p2 = cam.toS(x1, y1, 0);
    const p3 = cam.toS(x1, y0, 0);
    poly(g, [p0, p1, p2, p3], fill, stroke, lw);
  }

  function linhaChao(g, cam, x0, y0, x1, y1, z0, z1) {
    const a = cam.toS(x0, y0, z0 || 0);
    const b = cam.toS(x1, y1, z1 || 0);
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.lineTo(b.x, b.y);
    g.stroke();
  }

  function arcoChao(g, cam, cx, cy, r, angIni, angFim, passos) {
    const n = passos || 28;
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = angIni + ((angFim - angIni) * i) / n;
      // Nota: x é eixo vertical (0..w), y é eixo horizontal (0..h)
      const px = cx + Math.sin(a) * r;
      const py = cy + Math.cos(a) * r;
      const p = cam.toS(px, py, 0);
      if (i === 0) g.moveTo(p.x, p.y);
      else g.lineTo(p.x, p.y);
    }
    g.stroke();
  }

  /* ------------------------------------------------------------------ */
  /* Desenho do campo                                                   */
  /* ------------------------------------------------------------------ */
  function desenharCampo(g, cam, quadra, t) {
    if (!g || !cam) return;
    const q = normalizarQuadra(quadra || cam.quadra);
    const s = cam.escala;
    const tempo = Number.isFinite(t) ? t : 0;

    // Fundo externo escuro/gramado noturno ao redor do society
    if (g.createLinearGradient) {
      const bg = g.createLinearGradient(0, 0, 0, cam.ch);
      bg.addColorStop(0, '#091f11');
      bg.addColorStop(0.5, '#0d2b18');
      bg.addColorStop(1, '#081b0f');
      g.fillStyle = bg;
    } else {
      g.fillStyle = '#0b2414';
    }
    g.fillRect(0, 0, cam.cw, cam.ch);

    // Calçada / entorno do alambrado em perspectiva
    const margem = 10;
    quadChao(g, cam, -margem - 4, -q.gol.fundo - margem, q.w + margem + 4, q.h + q.gol.fundo + margem, '#0f2317');
    quadChao(g, cam, -margem, -q.gol.fundo - margem + 3, q.w + margem, q.h + q.gol.fundo + margem - 3, '#143320');

    // Gramado principal listrado em faixas verticais (no eixo Y do motor = esquerda->direita)
    // Igual à foto referência: faixas verdes vibrantes alternadas em perspectiva trapezoidal
    const numFaixas = 14;
    const passoY = q.h / numFaixas;
    for (let i = 0; i < numFaixas; i++) {
      const y0 = i * passoY;
      const y1 = (i + 1) * passoY;
      const cor = i % 2 === 0 ? '#18a832' : '#138d29';
      quadChao(g, cam, 0, y0, q.w, y1, cor);
    }

    // Brilhos sutis na grama (pixel sparkles como na foto referência)
    g.fillStyle = 'rgba(220, 252, 231, 0.35)';
    for (let i = 0; i < 18; i++) {
      const sx = ((i * 37 + 13) % 98) + 7;
      const sy = ((i * 53 + 19) % 192) + 8;
      const p = cam.toS(sx, sy, 0);
      const sz = Math.max(1.5, p.s * 0.42);
      const pisca = 0.45 + 0.55 * Math.sin(tempo * 2.2 + i * 1.7);
      g.globalAlpha = 0.25 * pisca;
      g.fillRect(Math.round(p.x), Math.round(p.y), Math.round(sz), Math.round(sz));
    }
    g.globalAlpha = 1;

    // Linhas brancas do campo em perspectiva
    const lwLinha = Math.max(1.5, s * 0.36);
    g.strokeStyle = 'rgba(248, 250, 252, 0.94)';
    g.lineWidth = lwLinha;

    // Contorno externo
    quadChao(g, cam, 0, 0, q.w, q.h, null, 'rgba(248, 250, 252, 0.94)', lwLinha);

    // Linha de meio-campo (y = q.h / 2)
    linhaChao(g, cam, 0, q.h / 2, q.w, q.h / 2);

    // Círculo central (vira elipse em perspectiva!)
    arcoChao(g, cam, q.w / 2, q.h / 2, 18, 0, Math.PI * 2, 36);

    // Ponto central
    const centro = cam.toS(q.w / 2, q.h / 2, 0);
    g.fillStyle = 'rgba(248, 250, 252, 0.95)';
    g.beginPath();
    g.ellipse(centro.x, centro.y, Math.max(2, centro.s * 0.7), Math.max(1.4, centro.s * 0.55), 0, 0, Math.PI * 2);
    g.fill();

    // Grandes áreas (Norte = esquerda y=0, Sul = direita y=q.h)
    const G = q.gol;
    const area = q.area;
    quadChao(g, cam, G.x - area.meia, 0, G.x + area.meia, area.prof, null, 'rgba(248, 250, 252, 0.94)', lwLinha);
    quadChao(g, cam, G.x - area.meia, q.h - area.prof, G.x + area.meia, q.h, null, 'rgba(248, 250, 252, 0.94)', lwLinha);

    // Pequenas áreas
    quadChao(g, cam, G.x - 18, 0, G.x + 18, 12, null, 'rgba(248, 250, 252, 0.94)', lwLinha);
    quadChao(g, cam, G.x - 18, q.h - 12, G.x + 18, q.h, null, 'rgba(248, 250, 252, 0.94)', lwLinha);

    // Marcas do pênalti
    for (const py of [14, q.h - 14]) {
      const p = cam.toS(G.x, py, 0);
      g.beginPath();
      g.ellipse(p.x, p.y, Math.max(1.5, p.s * 0.55), Math.max(1.1, p.s * 0.42), 0, 0, Math.PI * 2);
      g.fill();
    }

    // Semicírculos das grandes áreas
    arcoChao(g, cam, G.x, area.prof, 10, -Math.PI * 0.45, Math.PI * 0.45, 18);
    arcoChao(g, cam, G.x, q.h - area.prof, 10, Math.PI * 0.55, Math.PI * 1.45, 18);

    // Postes 3D do alambrado na borda superior e laterais
    const altPoste = 9;
    g.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    g.lineWidth = Math.max(1.2, s * 0.28);
    for (let y = 0; y <= q.h; y += 26) {
      linhaChao(g, cam, -margem + 2, y, -margem + 2, y, 0, altPoste);
      linhaChao(g, cam, q.w + margem - 2, y, q.w + margem - 2, y, 0, altPoste);
    }
    // Fio superior do alambrado no fundo (x = -margem + 2)
    g.strokeStyle = 'rgba(148, 163, 184, 0.32)';
    g.lineWidth = Math.max(1, s * 0.18);
    linhaChao(g, cam, -margem + 2, 0, -margem + 2, q.h, altPoste, altPoste);

    // Gols 3D (esquerdo = Azul defende, direito = Vermelho defende)
    desenharGol(g, cam, 'N', q);
    desenharGol(g, cam, 'S', q);
  }

  /* ------------------------------------------------------------------ */
  /* Gols 3D com traves, travessão e rede                               */
  /* ------------------------------------------------------------------ */
  function desenharGol(g, cam, lado, quadra) {
    if (!g || !cam) return;
    const q = normalizarQuadra(quadra || cam.quadra);
    const G = q.gol;
    const ehEsquerda = lado === 'N' || lado === 'A' || lado === 'esq';
    const yBoca = ehEsquerda ? 0 : q.h;
    const yFundo = ehEsquerda ? -G.fundo : q.h + G.fundo;
    const xTop = G.x - G.meia;
    const xBot = G.x + G.meia;
    const alt = G.altura;

    // Pontos 3D do gol (8 vértices)
    const bTop = cam.toS(xTop, yBoca, 0);
    const bBot = cam.toS(xBot, yBoca, 0);
    const tTop = cam.toS(xTop, yBoca, alt);
    const tBot = cam.toS(xBot, yBoca, alt);

    const fBTop = cam.toS(xTop, yFundo, 0);
    const fBBot = cam.toS(xBot, yFundo, 0);
    const fTTop = cam.toS(xTop, yFundo, alt * 0.85);
    const fTBot = cam.toS(xBot, yFundo, alt * 0.85);

    const corTime = ehEsquerda ? 'rgba(59, 130, 246, 0.18)' : 'rgba(239, 68, 68, 0.18)';

    // Chão interno do gol
    poly(g, [bTop, fBTop, fBBot, bBot], corTime);

    // Faces translúcidas da rede (fundo, lateral superior, teto, lateral inferior)
    poly(g, [fBTop, fTTop, fTBot, fBBot], 'rgba(241, 245, 249, 0.12)');
    poly(g, [bTop, tTop, fTTop, fBTop], 'rgba(241, 245, 249, 0.10)');
    poly(g, [tTop, tBot, fTBot, fTTop], 'rgba(241, 245, 249, 0.14)');
    poly(g, [bBot, tBot, fTBot, fBBot], 'rgba(241, 245, 249, 0.08)');

    // Malha da rede
    g.strokeStyle = 'rgba(226, 232, 240, 0.30)';
    g.lineWidth = Math.max(0.8, cam.escala * 0.12);
    for (let i = 1; i <= 4; i++) {
      const k = i / 5;
      const xM = lerp(xTop, xBot, k);
      linhaChao(g, cam, xM, yFundo, xM, yFundo, 0, alt * 0.85);
      linhaChao(g, cam, xM, yBoca, xM, yFundo, alt, alt * 0.85);
    }
    for (let i = 1; i <= 3; i++) {
      const zM = (alt * 0.85 * i) / 4;
      linhaChao(g, cam, xTop, yFundo, xBot, yFundo, zM, zM);
    }

    // Armação traseira
    g.strokeStyle = 'rgba(226, 232, 240, 0.72)';
    g.lineWidth = Math.max(1.2, cam.escala * 0.22);
    g.beginPath();
    g.moveTo(fBTop.x, fBTop.y); g.lineTo(fTTop.x, fTTop.y);
    g.lineTo(fTBot.x, fTBot.y); g.lineTo(fBBot.x, fBBot.y);
    g.moveTo(tTop.x, tTop.y); g.lineTo(fTTop.x, fTTop.y);
    g.moveTo(tBot.x, tBot.y); g.lineTo(fTBot.x, fTBot.y);
    g.stroke();

    // Traves e travessão frontais (branco sólido)
    g.strokeStyle = '#f8fafc';
    g.lineWidth = Math.max(2.2, cam.escala * 0.42);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(bTop.x, bTop.y);
    g.lineTo(tTop.x, tTop.y);
    g.lineTo(tBot.x, tBot.y);
    g.lineTo(bBot.x, bBot.y);
    g.stroke();
  }

  const API = {
    camera,
    desenharCampo,
    desenharGol,
    resetCamera,
    QUADRA_PADRAO,
  };

  DL.FutebolCampo3D = API;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = API;
  }
})(typeof window !== 'undefined' ? window : globalThis);
