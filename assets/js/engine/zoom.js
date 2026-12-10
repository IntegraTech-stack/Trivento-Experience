/* Venti Experience — zoom do jogador (roda do mouse, touchpad, pinça, + / − / 0 e os botões do toque).
   Vale para todos os mapas; fica desligado nos filmes e com o menu inicial (DL.zoomAtivo).

   A escala é P = pixels da tela por pixel do mundo. Sem zoom, P0 = k0 × S0 (k0 = quanto o CSS amplia a
   tela interna, S0 = escala do desenho; os dois inteiros, vindos do resize da cena).
   - PARADO, P é sempre um inteiro entre P0 e P0 × MAX ("nível"): cada pixel do jogo vira o mesmo número de
     pixels da tela e a pixel art fica nítida. S = o menor inteiro ≥ S0 que divide P; k = P / S.
   - EM MOVIMENTO, P passa pelos valores intermediários (S = S0, k fracionário por alguns quadros): a
     transição entre dois níveis é contínua, sem salto. Quando chega, encaixa de novo num inteiro.
   A suavização é exponencial em escala logarítmica e não depende do fps (2→4 leva o mesmo tempo que 1→2).
   O ponto de foco é o alvo da câmera (o jogador): ele fica parado na tela enquanto a escala muda.

   Entradas:
   - roda do mouse: um clique = um nível; girando rápido os níveis se somam e a câmera desliza até lá;
   - rolagem do touchpad: os deltas pequenos se acumulam (NOTCH px = um nível), então a sensibilidade é a
     mesma da roda em vez de um nível por evento;
   - pinça do touchpad (wheel + ctrl) e pinça no toque: contínuas, seguem os dedos, esticam um pouco além
     dos limites com resistência e, ao soltar, assentam no nível nítido mais perto;
   - + / − / 0 (e os botões do toque, e o toque duplo): um nível, ou volta ao normal, com transição.
   Funções puras testadas em tests/zoom.test.cjs. */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const agora = () => (window.performance && performance.now ? performance.now() : Date.now());

  const CFG = {
    MAX: 3, // até 3× o tamanho normal
    NOTCH: 100, // px de rolagem que valem um nível (um clique da roda ≈ 100 px)
    DISCRETO: 50, // evento com |delta| ≥ isto é um clique de roda: um nível por evento, sem acumular resto
    RODA_PAUSA: 250, // ms sem rolagem: o resto acumulado do touchpad é descartado
    PINCA_K: 0.01, // pinça do touchpad: fator = e^(−deltaY × PINCA_K) (~100 px de gesto ≈ 2,7×)
    TAU: 0.085, // s: constante de tempo da transição (95% em ~0,25 s)
    TAU_GESTO: 0.035, // s: durante a pinça a escala segue os dedos mais de perto
    ASSENTA: 140, // ms sem evento da pinça do touchpad: considera o gesto terminado
    ELASTICO: 0.12, // além dos limites a pinça estica no máximo ~12% (e volta ao soltar)
    FIM: 0.0015, // |ln(z / alvo)| abaixo disto: chegou (encaixa no alvo exato)
  };

  const Z = {
    CFG,
    // níveis possíveis (P inteiro) de uma cena com escala base P0
    limites(P0) {
      return { min: P0, max: Math.max(P0, Math.round(P0 * CFG.MAX)) };
    },
    // o nível nítido mais perto da razão z (z = P / P0)
    nivel(P0, z) {
      const l = Z.limites(P0);
      return clamp(Math.round(P0 * z), l.min, l.max);
    },
    // a razão de alvo depois de um passo: d = +1 aproxima, −1 afasta, 0 volta ao normal
    passoAlvo(P0, alvo, d) {
      if (!d) return 1;
      const l = Z.limites(P0);
      return clamp(Z.nivel(P0, alvo) + d, l.min, l.max) / P0;
    },
    // dentro de [zMin, zMax] devolve z; fora, estica com resistência (nunca passa de ELASTICO além do limite)
    elastico(z, zMin, zMax) {
      const e = CFG.ELASTICO;
      if (z > zMax) return zMax * Math.exp(e * Math.tanh(Math.log(z / zMax) / e));
      if (z < zMin) return zMin / Math.exp(e * Math.tanh(Math.log(zMin / z) / e));
      return z;
    },
    // um quadro da suavização (exponencial, em escala logarítmica, independente do fps)
    suaviza(z, alvo, dt, tau) {
      const lz = Math.log(z), d = Math.log(alvo) - lz;
      if (Math.abs(d) < CFG.FIM) return alvo;
      return Math.exp(lz + d * (1 - Math.exp(-Math.max(0, dt) / tau)));
    },
    // delta da roda em px (o Firefox manda linhas; alguns sistemas, páginas)
    deltaPx(ev) {
      return (ev.deltaY || 0) * (ev.deltaMode === 1 ? 33 : ev.deltaMode === 2 ? 800 : 1);
    },
    // a geometria da tela para uma escala P. b = a base gravada pelo resize da cena (zoomAplicar)
    plano(P, b) {
      if (!b.pixel) return { S: P, cw: b.cw0, ch: b.ch0, dpr: b.dpr0 }; // tela na resolução do aparelho: S = P
      let S = Math.max(1, b.S0);
      if (Number.isInteger(P)) while (P % S) S++; // parado: k inteiro, pixels todos do mesmo tamanho
      const k = P / S, cw = Math.max(1, Math.ceil(b.w / k)), ch = Math.max(1, Math.ceil(b.h / k));
      return { S, cw, ch, dpr: cw / Math.max(1, b.w) };
    },
  };

  /* ---------------- estado (um só para o jogo: o zoom passa de um mapa para o outro) ---------------- */
  // z = razão visível agora (P / P0), alvo = para onde está indo; bruto = a pinça do touchpad sem o elástico
  const st = (DL.zoom = DL.zoom || {});
  if (!(st.z > 0)) st.z = 1;
  if (!(st.alvo > 0)) st.alvo = st.z;
  Object.assign(st, { gesto: false, gestoT: 0, pinca: null, bruto: st.alvo, acum: 0, rodaT: 0 });
  const movendo = () => st.gesto || st.z !== st.alvo;

  // sem zoom durante os filmes (lago, viagem, chegada na rua) e com o menu inicial na tela
  DL.zoomAtivo = () => !document.body.classList.contains('in-cutscene') && !(DL.Menu && DL.Menu.aberto);

  // aplica o zoom de agora à cena (usa a base gravada; não mede a página nem refaz a escala base)
  function aplicar(sc) {
    const b = sc._zoomBase;
    if (!b) return;
    const P0 = b.k0 * b.S0, l = Z.limites(P0), ativo = DL.zoomAtivo(), mov = ativo && movendo();
    let P = P0;
    if (mov) P = clamp(P0 * st.z, l.min / 1.25, l.max * 1.25);
    else if (ativo) {
      P = Z.nivel(P0, st.z);
      st.z = st.alvo = st.bruto = P / P0; // parado: a razão fica num nível desta cena (os mapas têm P0 diferentes)
    }
    sc.baseP = P0;
    sc.zoomP = P;
    sc._zoomAtivo = ativo;
    sc._zoomMovendo = mov; // a câmera (iso.js) não arredonda o deslocamento enquanto a escala anda: sem tremida
    const p = Z.plano(P, b), cv = sc.canvas;
    if (cv.width !== p.cw) cv.width = p.cw; // (só quando muda: trocar o tamanho apaga e realoca a tela)
    if (cv.height !== p.ch) cv.height = p.ch;
    sc.dpr = p.dpr;
    sc.S = p.S;
    if (b.pixel) cv.classList.add('is-pixel');
  }

  // chamado pelos resize das cenas (iso.js, camera-mobile.js, faculdade.js) depois de calcular a escala base:
  // r = retângulo CSS da tela, k0 × S0 = P0, pixel = tela interna ampliada pelo CSS (mapas pixelH)
  DL.zoomAplicar = function (sc, r, k0, S0, pixel) {
    sc._zoomBase = { w: r.width, h: r.height, k0, S0, pixel: !!pixel, cw0: sc.canvas.width, ch0: sc.canvas.height, dpr0: sc.dpr };
    aplicar(sc);
  };

  // fim de um gesto contínuo: o alvo vai para o nível nítido mais perto
  function assentar(sc) {
    st.gesto = false;
    st.pinca = null;
    if (sc && sc.baseP) st.alvo = Z.nivel(sc.baseP, st.alvo) / sc.baseP;
  }
  const limitesZ = (sc) => {
    const l = Z.limites(sc.baseP);
    return [l.min / sc.baseP, l.max / sc.baseP];
  };

  /* ---------------- a cada quadro (game.js → step) ---------------- */
  Z.atualizar = function (sc, dt) {
    if (!sc || !sc._zoomBase) return;
    const ativo = DL.zoomAtivo();
    if (sc._zoomAtivo !== ativo) {
      // entrou num filme / no menu: escala normal na hora (o filme tem enquadramento próprio);
      // saiu: o zoom do jogador volta com transição em vez de pular
      if (ativo) st.z = 1;
      else assentar(sc);
      sc.resize();
      return;
    }
    if (!ativo) return;
    if (st.gesto && !st.pinca && agora() - st.gestoT > CFG.ASSENTA) assentar(sc);
    if (!movendo()) return;
    st.z = Z.suaviza(st.z, st.alvo, dt, st.gesto ? CFG.TAU_GESTO : CFG.TAU);
    aplicar(sc);
  };

  /* ---------------- entradas ---------------- */
  // um nível (d = +1 aproxima, −1 afasta, 0 volta ao normal), a partir de onde o zoom já está indo
  Z.passo = function (sc, d) {
    if (!sc || !sc.baseP) return;
    st.gesto = false;
    st.pinca = null;
    st.alvo = st.bruto = Z.passoAlvo(sc.baseP, st.alvo, d);
  };

  // evento wheel em cima do jogo
  Z.roda = function (sc, ev) {
    const dy = Z.deltaPx(ev);
    if (!dy || !sc || !sc.baseP) return;
    const t = agora();
    if (ev.ctrlKey) {
      // pinça do touchpad (Chrome, Edge e Safari mandam wheel + ctrl): contínua, assenta quando para
      const [zMin, zMax] = limitesZ(sc);
      if (!st.gesto) st.bruto = st.z;
      st.bruto = clamp(st.bruto * Math.exp(-dy * CFG.PINCA_K), zMin / 2, zMax * 2);
      st.alvo = Z.elastico(st.bruto, zMin, zMax);
      st.gesto = true;
      st.gestoT = t;
      return;
    }
    if (Math.abs(dy) >= CFG.DISCRETO) {
      // roda do mouse: um nível por clique (um evento grande, de giro rápido, vale até 3)
      st.acum = 0;
      st.rodaT = t;
      const n = clamp(Math.round(Math.abs(dy) / CFG.NOTCH), 1, 3);
      for (let i = 0; i < n; i++) Z.passo(sc, dy < 0 ? 1 : -1);
      return;
    }
    // rolagem do touchpad: muitos deltas pequenos; acumula e dá um nível a cada NOTCH px
    if (t - st.rodaT > CFG.RODA_PAUSA || Math.sign(dy) !== Math.sign(st.acum)) st.acum = 0;
    st.rodaT = t;
    st.acum += dy;
    while (Math.abs(st.acum) >= CFG.NOTCH) {
      const s = Math.sign(st.acum);
      Z.passo(sc, -s);
      st.acum -= s * CFG.NOTCH;
    }
  };

  // pinça com dois dedos (toque): d = distância entre os dedos em px
  Z.pincaInicio = function (sc, d) {
    if (!sc || !sc.baseP) return;
    st.pinca = { d0: Math.max(1, d), z0: st.z }; // segura o que está na tela agora, mesmo no meio de uma transição
    st.gesto = true;
    st.gestoT = agora();
  };
  Z.pincaMove = function (sc, d) {
    if (!st.pinca || !sc || !sc.baseP) return;
    const [zMin, zMax] = limitesZ(sc);
    st.alvo = Z.elastico((st.pinca.z0 * Math.max(1, d)) / st.pinca.d0, zMin, zMax);
    st.gestoT = agora();
  };
  Z.pincaFim = function (sc) {
    if (st.pinca) assentar(sc);
  };

  DL.Zoom = Z;
})();
