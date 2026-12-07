/* Venti Experience — câmera no celular/tablet (toque).
   No desktop nada muda. Com toque (pointer: coarse), fora dos filmes e do menu, a escala da cena passa a
   ser escolhida pela quantidade de MUNDO visível (e não pela altura da tela, que no celular em pé dava
   zoom demais e mostrava ~6 tiles de largura). A projeção isométrica e a pixel art nítida continuam:
   P (px CSS por px do mundo) é inteiro nos mapas pixelH e S é inteiro nos mapas em resolução do aparelho.
   Funções puras (testadas em tests/camera-mobile.test.cjs) + aplicar(sc), usado por Scene.resize (iso.js)
   e pelo resize próprio da faculdade (faculdade.js, afastarCamera). */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const CM = {
    // quanto mundo (px do mundo) mostrar: celular ~13 tiles de largura em pé; tablet bem mais
    alvo(w, h) {
      return Math.min(w, h) >= 600 ? { w: 320, h: 280 } : { w: 210, h: 200 };
    },
    // escala ideal (px CSS por px do mundo), antes de arredondar
    escala(w, h) {
      const a = CM.alvo(w, h);
      return Math.min(w / a.w, h / a.h);
    },
    // mapas pixelH (tela interna ampliada pelo CSS): P inteiro, S ≥ minS divide P, k = P / S inteiro
    planoPixel(w, h, minS) {
      const m = Math.max(1, minS || 1);
      const P = Math.max(m, Math.round(CM.escala(w, h)));
      let S = m;
      while (P % S) S++;
      const k = P / S;
      return { P, S, k, cw: Math.max(1, Math.ceil(w / k)), ch: Math.max(1, Math.ceil(h / k)) };
    },
    // mapas na resolução do aparelho: S em px do aparelho (inteiro)
    planoAparelho(w, h, dpr, minS) {
      const S = Math.max(minS || 2, Math.round(CM.escala(w, h) * dpr));
      return { S, cw: Math.max(1, Math.round(w * dpr)), ch: Math.max(1, Math.round(h * dpr)) };
    },
    // camera.lead do mapa (ex.: faculdade, 96 px do mundo para o lado) só cabe em vista larga:
    // some numa vista de ≤ 160 px do mundo e volta inteiro a partir de 360 (a largura do desktop)
    fatorLead(larguraMundo) {
      return clamp((larguraMundo - 160) / 200, 0, 1);
    },
    toque() {
      return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    },
    // vale fora dos filmes (camFree, in-cutscene) e do menu; senão a cena usa a conta de sempre
    ativo(sc) {
      return !sc.camFree && CM.toque() && (!DL.zoomAtivo || DL.zoomAtivo());
    },
    // refaz o tamanho da tela e a escala; devolve false quando não vale (o resize de sempre continua)
    aplicar(sc) {
      if (!CM.ativo(sc)) { sc._camMobile = false; return false; }
      const r = sc.canvas.getBoundingClientRect(), cv = sc.canvas;
      if (sc.o.pixelH) {
        const p = CM.planoPixel(r.width, r.height, sc.o.minS || 2);
        cv.width = p.cw; cv.height = p.ch;
        sc.dpr = cv.width / Math.max(1, r.width);
        cv.classList.add('is-pixel');
        sc.autoS = sc.S = p.S;
        if (DL.zoomAplicar) DL.zoomAplicar(sc, r, p.k, p.S, true);
      } else {
        const dpr = Math.min(window.devicePixelRatio || 1, 2), p = CM.planoAparelho(r.width, r.height, dpr, sc.o.minS || 2);
        cv.width = p.cw; cv.height = p.ch;
        sc.dpr = dpr;
        cv.classList.remove('is-pixel');
        sc.autoS = sc.S = p.S;
        if (DL.zoomAplicar) DL.zoomAplicar(sc, r, 1, p.S, false);
      }
      sc._camMobile = true;
      return true;
    },
    // lead do mapa já ajustado à largura da vista (1 no desktop)
    // vetor normalizado do joystick virtual [-1..1] com deadzone configurável (padrão 0.15)
    joystickVetor(dx, dy, radius, deadzone) {
      const r = Math.max(1, radius || 1);
      const dz = deadzone == null ? 0.15 : deadzone;
      const dist = Math.hypot(dx, dy);
      if (!dist) return { x: 0, y: 0, kx: 0, ky: 0, mag: 0 };
      const scale = dist > r ? r / dist : 1;
      const kx = dx * scale, ky = dy * scale;
      const mag = Math.min(1, dist / r);
      if (mag <= dz) return { x: 0, y: 0, kx, ky, mag: 0 };
      const strength = (mag - dz) / (1 - dz);
      return { x: (dx / dist) * strength, y: (dy / dist) * strength, kx, ky, mag: strength };
    },
    // mobileLead é o enquadramento explícito do mapa no toque; sem ele mantém a adaptação por largura.
    lead(sc, lead, mobileLead) {
      if (sc && sc._camMobile && mobileLead) return [mobileLead[0], mobileLead[1]];
      if (!lead) return [0, 0];
      const f = sc && sc._camMobile ? CM.fatorLead(sc.canvas.width / sc.S) : 1;
      return [lead[0] * f, lead[1] * f];
    },
  };
  DL.CamMobile = CM;
  // trocou o ponteiro principal (ex.: tablet com teclado/mouse): refaz a escala da cena atual
  if (window.matchMedia) {
    const mq = window.matchMedia('(pointer: coarse)'), refaz = () => { const g = DL.game; if (g && g.scene) g.scene.resize(); };
    if (mq.addEventListener) mq.addEventListener('change', refaz); else if (mq.addListener) mq.addListener(refaz);
  }
})();
