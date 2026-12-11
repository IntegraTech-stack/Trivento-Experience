/* Trivento Experience — BIOMEDICINA · A CUTSCENE DA AMBULÂNCIA (refeita por completo)

   O filme que leva o paciente do local do acidente até o HOSPITAL MUNICIPAL DANIEL GONÇALVES e entrega a vez
   para a sala jogável (EMERGÊNCIA!, sala.js). Substitui E.ambulancia (o filme antigo de cenas.js).

   COMO FUNCIONA
     • O filme é uma lista de TOMADAS (planos). Cada tomada desenha um MUNDO em pixels (coordenadas próprias) e
       tem uma CÂMERA (centro x, y, que se move suave). O mundo é desenhado num canvas pequeno do tamanho da
       vista e ampliado por um número INTEIRO (zoom 1 ou 2): pixel quadrado, sem borrão.
     • A troca entre tomadas é um DISSOLVE em xadrez (pixel), nunca um corte seco.
     • A luz: o giroflex soma brilho (halo e mancha no chão); o fim de tarde escurece o mundo um pouco antes.
     • As falas vêm de dados-cenas.js (ambulancia.falas) e aparecem numa CAIXA DE DIÁLOGO com o retrato de quem
       fala, no tamanho de letra escolhido nas Configurações (DL.Prefs).
     • O botão "Pular cutscene" fica sempre visível (toque, clique, Enter ou Espaço).
     • Os sons: ambulancia-som.js (sirene com Doppler, motor, portas, rádio, monitor, música tensa).

   TOMADAS (tempo do filme)
     resgate   0.0 – 4.8   de lado: a ambulância chega freando, para, a porta de trás começa a abrir
     maca      4.8 – 16.0  de trás (3/4): as portas abrem, a maca desce, os socorristas põem o paciente nela e voltam
     saida     15.6 – 19.4 de lado: a ambulância sai com a sirene

   TESTE: ?biodebug=1 (ou tecla D) mostra o tempo e a tomada; P pausa, ← → anda quadro a quadro. */
(function () {
  'use strict';
  const DL = window.DL, Bio = DL.Bio, R = Bio.R, AA = Bio.AmbArte, Som = Bio.AmbSom, CA = Bio.CArte, E = Bio.Emergencia;
  const K = '#141018';
  const cl = Bio.clamp, kf = Bio.Cine.kf, EZ = Bio.Cine.ease;
  const D = () => DL.BioDados.cenas.ambulancia;
  const hash = AA.hash;

  /* ================================================================ O DISSOLVE EM XADREZ (Bayer 4 × 4) */
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const PADROES = [];
  function padrao(g, n) {
    if (!PADROES[n]) { const c = Bio.mk(4, 4), x = c.getContext('2d'); x.fillStyle = '#000'; for (let i = 0; i < 16; i++) if (BAYER[i] < n) x.fillRect(i % 4, Math.floor(i / 4), 1, 1); PADROES[n] = c; }
    return g.createPattern(PADROES[n], 'repeat');
  }

  /* ================================================================ AS PREFERÊNCIAS (letra, interface, contraste) */
  function prefs() {
    const P = DL.Prefs && DL.Prefs.ler ? DL.Prefs.ler() : null;
    return { letra: (P && P.letra) || 'm', ui: (P && P.ui) || 'm', contraste: !!(P && P.contraste) };
  }

  /* ================================================================ O FILME */
  function filme(cen, fim) {
    const dados = D(), NOMES = dados.nomes || {};
    const noRio = cen.id === 'cobra';
    const LP = Bio.Cenas && Bio.Cenas.LOOK;
    const pac = noRio && LP ? LP.pescador : (Bio.Cenas ? Bio.Cenas.lookPaciente(cen, { calca: cen.id === 'abelha' ? 'bermuda' : 'longa' }) : Bio.Px.LOOKS.paciente);
    const RETRATO = { davi: AA.LOOKS.socorrista, ana: AA.LOOKS.socorrista2, radio: AA.LOOKS.socorrista, medica: AA.LOOKS.medica, enfermeiro: AA.LOOKS.enfermeiro, recepcao: AA.LOOKS.recepcionista };

    let ts = 0, foi = false;
    // o fim: as nuvens fecham sobre o filme (fecha) e, já na sala, se abrem (abreNaProxima)
    let fechaDe = -1;
    const FECHA = 1.0;
    const fechar = () => { if (fechaDe < 0 && !foi) fechaDe = ts; };
    function abreNaProxima(prox) {
      if (!prox || typeof prox.draw !== 'function') return;
      const d0 = prox.draw; let t0 = -1;
      prox.draw = function (g, T) {
        const r = d0.apply(this, arguments);
        if (t0 < 0) t0 = T;
        const k = (T - t0) / 1.0;
        if (k >= 1) { prox.draw = d0; return r; }
        g.save(); g.setTransform(1, 0, 0, 1, 0, 0); AA.nuvensTela(g, Bio.W, Bio.H, 1 - k, T); g.restore();
        return r;
      };
    }
    const vai = () => {
      if (foi) return; foi = true; Som.desliga();
      const ir0 = Bio.ir;
      Bio.ir = function (prox) { Bio.ir = ir0; abreNaProxima(prox); return ir0.call(this, prox, { semFade: true }); };
      try { fim(); } finally { Bio.ir = ir0; }
    };

    /* ---------------------------------------------------------------- ajudantes de tempo */
    const k01 = (tl, a, b, ez) => (EZ[ez || 'suave'] || EZ.suave)(cl((tl - a) / (b - a || 1), 0, 1));

    /* ---------------------------------------------------------------- O CENÁRIO DO RESGATE (de lado) */
    // y = 0 é a trilha de terra (rodas da ambulância); o paciente fica na grama da frente (y = +20)
    const HOR = -46; // a linha do horizonte (mundo)
    function fundoLado(c) {
      const { g, t } = c;
      c.tela((gv, W, H, ox, oy) => {
        const hz = Math.round(HOR - oy), camx = ox;
        if (noRio) {
          CA.ceu(gv, W, hz + 2, CA.CEUS.tarde);
          CA.sol(gv, Math.round(W * 0.78 - camx * 0.03), hz - 10, 7);
          CA.faixa(gv, CA.silhueta('#2b2440', 1, 36), camx * 0.12, hz - 34, W);
          CA.faixa(gv, CA.silhueta('#3a2c52', 4, 26), camx * 0.25, hz - 22, W);
          CA.rio(gv, W, hz + 2, Math.round(-14 - oy) - hz - 2, t, camx * 0.6);
        } else {
          CA.ceu(gv, W, hz + 2, CA.CEUS.campo);
          for (let i = 0; i < 4; i++) CA.nuvem(gv, Math.round(((i * 97 - camx * 0.06 + t * 3) % (W + 60) + W + 60) % (W + 60) - 50), 6 + i * 9 % 22, 26 + (i % 2) * 10);
          const hm = 30, hc = 22;
          CA.faixa(gv, CA.montanhas(hm), camx * 0.1, hz - hm + 2, W);
          CA.faixa(gv, CA.colinas(hc), camx * 0.25, hz - hc + 4, W);
          R(gv, 0, hz + 2, W, Math.round(-14 - oy) - hz, '#6fbe5a');
          CA.faixa(gv, CA.prado(Math.max(4, Math.round(-14 - oy) - hz - 2)), camx * 0.6, hz + 4, W);
        }
      });
      // a margem / o barranco e a trilha (mundo)
      const x0 = Math.floor(c.vx) - 2, w = Math.ceil(c.VW) + 4;
      R(g, x0, -14, w, 8, noRio ? '#4f7a3a' : '#5aa04e');
      for (let x = x0 - (x0 % 3); x < x0 + w; x += 3) { const h = 2 + Math.round(hash(x * 0.37) * 4); R(g, x, -14 - h, 1, h, hash(x) > 0.5 ? '#3f6b33' : '#57914a'); }
      R(g, x0, -6, w, 12, '#8a6a4a'); R(g, x0, -6, w, 1, '#6b4f36'); R(g, x0, 5, w, 1, '#6b4f36');
      for (let x = x0 - (x0 % 2); x < x0 + w; x += 2) { if (hash(x * 1.7) > 0.7) R(g, x, -4 + Math.floor(hash(x * 2.3) * 8), 1, 1, '#6e543a'); if (hash(x * 3.1) > 0.85) R(g, x, -3 + Math.floor(hash(x * 0.9) * 6), 1, 1, '#a88a66'); }
      // as marcas de pneu
      R(g, x0, -2, w, 1, '#7a5c40'); R(g, x0, 2, w, 1, '#7a5c40');
      // a grama da frente
      R(g, x0, 6, w, 260, noRio ? '#4a7a36' : '#58a450');
      for (let i = 0; i < w * 0.9; i++) { const x = x0 + Math.floor(hash(i * 1.3 + x0 * 0.01) * w), xx = x - (x % 1), y = 8 + Math.floor(hash(xx * 2.1 + 3) * 70); R(g, xx, y, 1, 2, hash(xx * 4.7) > 0.5 ? (noRio ? '#5c8f42' : '#6fbe5a') : (noRio ? '#3c6630' : '#4a8f45')); }
      for (let x = x0 - (x0 % 4); x < x0 + w; x += 4) { const h = 2 + Math.round(hash(x * 0.71) * 3), b = Math.round(Math.sin(t * 2 + x * 0.3) * 0.6); R(g, x + b, 6 - h + 1, 1, h, noRio ? '#5c8f42' : '#6fbe5a'); }
      if (!noRio) for (let i = 0; i < 40; i++) { const x = Math.floor(hash(i * 5.3) * 520) - 120, y = 12 + Math.floor(hash(i * 7.1) * 60), cor = ['#f2f4f7', '#f6c443', '#ef8a6a', '#e86a8a'][i % 4]; R(g, x - 1, y, 3, 1, cor); R(g, x, y - 1, 1, 3, cor); R(g, x, y, 1, 1, '#d6812a'); }
    }
    // os objetos do resgate (de lado): o balde e a vara (rio) ou a mochila (campo)
    function objetosLado(g, t) {
      if (noRio) {
        R(g, 86, 16, 7, 6, K); R(g, 87, 17, 5, 4, '#4ea2e3'); R(g, 87, 17, 5, 1, '#aee3f7'); // o balde
        for (let i = 0; i < 34; i++) R(g, 70 + i, 24 - Math.round(i * 0.35), 1, 1, '#6b4a2a'); // a vara caída
        R(g, 68, 23, 4, 3, '#3a2a1e');
      } else {
        R(g, 84, 17, 9, 7, K); R(g, 85, 18, 7, 5, '#e8572e'); R(g, 85, 18, 7, 1, '#ff8a5a'); R(g, 87, 20, 3, 1, '#c4441e'); // a mochila
      }
    }

    /* ---------------------------------------------------------------- A AMBULÂNCIA NA TOMADA DE LADO */
    function luzesDaAmbLado(c, x, o) {
      const L = AA.luzesLado(x, 0, c.t, o), dia = !noRio;
      for (const l of L) { c.luz(l.x, l.y, l.cor, l.k * (dia ? 0.7 : 1), 30); }
      // a mancha de luz no chão: vermelho na frente, azul atrás (alternando)
      c.luzChao(x + 78, 2, 56, 6, AA.COR.giroV, L[0].k * (dia ? 0.6 : 1));
      c.luzChao(x + 30, 2, 50, 6, AA.COR.giroA, L[1].k * (dia ? 0.6 : 1));
    }
    // a poeira levantada pelas rodas (partículas que nascem em instantes fixos: nada de estado)
    function poeira(g, tl, de, ate, posRoda, dir) {
      for (let i = 0; i < 40; i++) {
        const nasc = de + i * ((ate - de) / 40), age = tl - nasc;
        if (age < 0 || age > 0.9) continue;
        const p = posRoda(nasc), k = age / 0.9, r = Math.round(1 + k * 4);
        g.globalAlpha = 0.45 * (1 - k);
        AA.disco(g, Math.round(p - dir * age * 14 + (hash(i) - 0.5) * 6), Math.round(-2 - age * 7 - hash(i * 3) * 3), r, '#c9ae8a');
      }
      g.globalAlpha = 1;
    }

    /* ---------------------------------------------------------------- TOMADA 1: A CHEGADA (de lado) */
    const ambX1 = (tl) => kf([[0, -230], [3.3, 150, 'sai']], tl);
    const T1 = {
      id: 'resgate', de: 0, ate: 4.8, zoom: 'longe',
      cam: (tl) => [kf([[0, 90], [3.4, 175, 'suave']], tl), -12],
      desenha(c) {
        const { g, tl, t } = c;
        fundoLado(c);
        objetosLado(g, t);
        // o paciente caído na grama (gemendo: o peito sobe e desce)
        AA.pacienteLado(g, pac, 108, 20 + (Math.floor(t * 1.6) % 2));
        const x = ambX1(tl), freando = tl > 2.0 && tl < 3.9;
        const pitch = kf([[2.0, 0], [2.9, 2], [3.3, 2], [3.5, -1], [3.8, 0]], tl);
        poeira(g, tl, 2.1, 3.3, (n) => ambX1(n) + 22, 1);
        AA.lado(g, x, 0, { t, roda: x / 7, pitch, freio: freando, portas: k01(tl, 4.1, 4.9) * 0.35, farol: true, balanco: tl < 3.3 ? Math.round(Math.sin(t * 13) * 0.6) : 0, reflexo: x });
        luzesDaAmbLado(c, x, {});
        c.escurece(noRio ? 0.82 : 0.95);
      },
      som(tl) {
        const x = ambX1(tl), v = tl < 3.3 ? (ambX1(tl + 0.05) - x) / 0.05 : 0;
        return {
          sirene: { vol: tl < 3.6 ? 1 : Math.max(0, 1 - (tl - 3.6) * 3), modo: 'wail', tom: 1 + v / 2600, pan: cl((x + 60 - 175) / 200, -1, 1) },
          motor: { vol: 0.9, rpm: cl(v / 180, 0.12, 0.8) },
        };
      },
      eventos: [{ em: 2.1, faz: () => Som.efeito('freio') }, { em: 3.5, faz: () => Som.efeito('radio') }, { em: 4.15, faz: () => Som.efeito('porta') }],
    };

    /* ---------------------------------------------------------------- TOMADA 2: A MACA (de trás, 3/4) */
    // mundo: a ambulância de trás com o chão (rodas) em y = 0 e o meio em x = 0; o paciente deitado em (-26, 58)
    const PX = 0, PY = 54; // o paciente deitado (de lado a lado, cabeça à esquerda)
    // a posição da maca (cabeceira) no tempo local: dentro → sai → desce → (o paciente sobe) → volta → entra
    const MACA = [[0, -40], [1.8, -40], [3.0, 2, 'sai'], [4.4, 10, 'suave'], [8.8, 10], [10.0, 2, 'suave'], [10.7, -40, 'entra']];
    // a maca gira para ficar deitada ao lado do paciente (e volta antes de subir)
    const macaAng = (tl) => kf([[4.4, 0], [5.1, -Math.PI / 2, 'suave'], [8.6, -Math.PI / 2], [9.2, 0, 'suave']], tl);
    const macaY = (tl) => kf(MACA, tl);
    const macaPernas = (tl) => (tl < 2.6 ? 0 : tl < 3.0 ? k01(tl, 2.6, 3.0) : tl < 9.7 ? 1 : 1 - k01(tl, 9.7, 10.0));
    const macaPac = (tl) => tl >= 8.2;
    const PISO = -10; // onde termina o piso da ambulância (o vão das portas, de trás)
    function chaoTras(c) {
      const { g } = c, x0 = Math.floor(c.vx) - 2, y0 = Math.floor(c.vy) - 2, w = Math.ceil(c.VW) + 4, h = Math.ceil(c.VH) + 4;
      R(g, x0, y0, w, h, noRio ? '#4a7a36' : '#58a450');
      for (let yy = y0 - (y0 % 3); yy < y0 + h; yy += 3) for (let xx = x0 - (x0 % 3); xx < x0 + w; xx += 3) {
        const v = hash(xx * 0.31 + yy * 1.7);
        if (v > 0.8) R(g, xx, yy, 1, 2, noRio ? '#5c8f42' : '#6fbe5a'); else if (v < 0.12) R(g, xx, yy, 1, 1, noRio ? '#3c6630' : '#4a8f45');
      }
      // a trilha de terra (vertical, por baixo da ambulância) com as marcas dos pneus
      R(g, -46, y0, 92, h, '#8a6a4a'); R(g, -47, y0, 1, h, '#6b4f36'); R(g, 46, y0, 1, h, '#6b4f36');
      for (let yy = y0 - (y0 % 2); yy < y0 + h; yy += 2) { if (hash(yy * 1.3) > 0.6) R(g, -44 + Math.floor(hash(yy * 2.9) * 88), yy, 1, 1, '#6e543a'); if (hash(yy * 0.7) > 0.8) R(g, -44 + Math.floor(hash(yy * 5.1) * 88), yy, 1, 1, '#a88a66'); }
      R(g, -30, y0, 6, h, '#7a5c40'); R(g, 24, y0, 6, h, '#7a5c40');
      // as bordas com tufos
      for (let yy = y0 - (y0 % 4); yy < y0 + h; yy += 4) { R(g, -48 - Math.round(hash(yy) * 3), yy, 3, 2, noRio ? '#3f6b33' : '#4a8f45'); R(g, 46 + Math.round(hash(yy * 3) * 2), yy + 1, 3, 2, noRio ? '#3f6b33' : '#4a8f45'); }
      // as coisas do lugar
      if (noRio) {
        R(g, PX - 40, PY + 4, 7, 6, K); R(g, PX - 39, PY + 5, 5, 4, '#4ea2e3'); R(g, PX - 39, PY + 5, 5, 1, '#aee3f7');
        for (let i = 0; i < 30; i++) R(g, PX - 56 + i, PY + 18 - Math.round(i * 0.25), 1, 1, '#6b4a2a');
      } else {
        for (let i = 0; i < 60; i++) { const x = -150 + Math.floor(hash(i * 5.3) * 300), y = -60 + Math.floor(hash(i * 7.1) * 200); if (Math.abs(x) < 50) continue; const cor = ['#f2f4f7', '#f6c443', '#ef8a6a', '#e86a8a'][i % 4]; R(g, x - 1, y, 3, 1, cor); R(g, x, y - 1, 1, 3, cor); R(g, x, y, 1, 1, '#d6812a'); }
        R(g, PX - 40, PY + 2, 9, 7, K); R(g, PX - 39, PY + 3, 7, 5, '#e8572e'); R(g, PX - 39, PY + 3, 7, 1, '#ff8a5a');
      }
    }
    // a posição de cada socorrista (Davi à esquerda, Ana à direita) no tempo local
    function socorristas(tl) {
      const my = macaY(tl);
      const andando = (a, b) => tl > a && tl < b;
      let d, a;
      if (tl < 1.6) { // chegam pelos lados da ambulância
        d = { x: kf([[0.3, -70], [1.5, -14, 'sai']], tl), y: 6, dir: tl < 1.5 ? 'right' : 'up', estado: andando(0.3, 1.5) ? 'anda' : 'parado' };
        a = { x: kf([[0.4, 70], [1.6, 14, 'sai']], tl), y: 6, dir: tl < 1.6 ? 'left' : 'up', estado: andando(0.4, 1.6) ? 'anda' : 'parado' };
      } else if (tl < 4.6) { // puxam a maca e descem com ela (Davi na cabeceira, Ana nos pés)
        d = { x: -12, y: Math.max(6, my - 2), dir: tl < 3.0 ? 'up' : 'down', estado: tl < 3.0 ? 'pega' : andando(3.0, 4.4) ? 'anda' : 'parado' };
        a = { x: 12, y: Math.max(8, my + 30), dir: tl < 3.0 ? 'up' : 'down', estado: tl < 3.0 ? 'pega' : andando(3.0, 4.4) ? 'anda' : 'parado' };
      } else if (tl < 8.6) { // vão para os lados do paciente e da maca e levantam
        d = { x: kf([[4.6, -12], [5.4, -30, 'suave']], tl), y: kf([[4.6, 16], [5.4, 46, 'suave']], tl), dir: tl < 5.4 ? 'down' : 'right', estado: andando(4.6, 5.4) ? 'anda' : tl > 7.4 && tl < 8.2 ? 'pega' : 'parado' };
        a = { x: kf([[4.6, 12], [5.4, 30, 'suave']], tl), y: kf([[4.6, 48], [5.4, 46, 'suave']], tl), dir: tl < 5.4 ? 'up' : 'left', estado: andando(4.6, 5.4) ? 'anda' : tl > 7.4 && tl < 8.2 ? 'pega' : 'parado' };
        if (tl > 6.0 && tl < 7.4) d.estado = 'fala';
      } else { // levam a maca de volta: Davi sobe na ambulância, Ana empurra e fecha as portas
        d = { x: kf([[8.6, -30], [9.2, -12, 'suave']], tl), y: kf([[8.6, 46], [9.2, my + 2], [10.5, -22, 'entra']], tl), dir: 'up', estado: tl < 10.5 ? 'anda' : 'parado', dentro: tl > 10.1 };
        a = { x: kf([[8.6, 30], [9.2, 10, 'suave']], tl), y: kf([[8.6, 46], [9.2, my + 38], [10.0, 40], [10.6, 14, 'suave']], tl), dir: 'up', estado: tl < 10.6 ? 'anda' : tl < 11.0 ? 'pega' : 'parado' };
      }
      return { d, a };
    }
    // a maca de cima, girada (a cabeceira aponta para cima em 0; -90° = cabeça à esquerda). (cx, cy) = o meio
    const MG = Bio.mk(48, 60);
    function macaGirada(g, cx, cy, ang, o) {
      const gm = MG.getContext('2d'); gm.setTransform(1, 0, 0, 1, 0, 0); gm.clearRect(0, 0, 48, 60); gm.imageSmoothingEnabled = false;
      AA.macaCima(gm, 24, 14, o);
      // (gira em passos de 15°: pixel mais limpo durante o giro)
      const a = Math.round(ang / (Math.PI / 12)) * (Math.PI / 12);
      g.save(); g.translate(Math.round(cx), Math.round(cy)); g.rotate(a); g.imageSmoothingEnabled = false; g.drawImage(MG, -24, -30); g.restore();
    }
    const T2 = {
      id: 'maca', de: 4.8, ate: 16.0, zoom: 'perto', entra: 0.6,
      cam: (tl, c) => {
        const alvo = kf([[0, -26], [1.8, -20], [3.0, -4], [4.4, 4], [8.6, 4], [9.8, 0], [11.2, -16]], tl);
        return [-6, alvo + Math.min(0, c.VH / 2 - 120) * 0];
      },
      desenha(c) {
        const { g, tl, t } = c;
        chaoTras(c);
        const ab = tl < 10.4 ? k01(tl, 0.05, 1.0, 'sai') : 1 - k01(tl, 10.4, 11.0, 'entra');
        const luz = tl > 0.6 && !(tl > 0.62 && tl < 0.7) && !(tl > 0.78 && tl < 0.82);
        const my = macaY(tl), pern = macaPernas(tl), comPac = macaPac(tl);
        const S = socorristas(tl);
        // a maca e as pessoas: o que está dentro da ambulância é desenhado no vão (recortado)
        const desenhaMaca = (gg) => macaGirada(gg, 0, Math.round(my) + 16, macaAng(tl), { pernas: pern, paciente: comPac ? pac : null, sombra: my > PISO });
        const pessoa = (gg, p, tipo) => AA.pessoa(gg, tipo, Math.round(p.x), Math.round(p.y), { dir: p.dir, estado: p.estado, t: t + (tipo === 'socorrista2' ? 0.3 : 0) });
        const r = AA.tras(g, 0, 0, {
          t, portas: ab, luz, fase: 0.1,
          dentro: (gg) => { if (my < PISO + 2) desenhaMaca(gg); if (S.d.dentro) pessoa(gg, S.d, 'socorrista'); },
        });
        // a luz de dentro derrama no chão
        if (ab > 0.3 && luz) { g.save(); g.globalAlpha = 0.16 * ab; R(g, -28, PISO + 2, 56, 10, '#eaf6ff'); R(g, -22, PISO + 12, 44, 6, '#eaf6ff'); g.restore(); }
        // o paciente no chão (até subir para a maca): a mão no machucado, respirando
        const subir = k01(tl, 7.6, 8.2);
        if (!comPac) {
          const py = PY + (my + 16 - PY) * subir - Math.sin(subir * Math.PI) * 7;
          AA.sombra(g, PX, PY + 5, 17, 3, 0.32 * (1 - subir));
          AA.pacienteLado(g, pac, PX, py + (subir === 0 && Math.floor(t * 1.6) % 2 ? 1 : 0));
        }
        // a maca fora da ambulância e as pessoas, em ordem de profundidade (y)
        const lista = [];
        if (my >= PISO - 34) lista.push({ y: my + 20, f: () => { g.save(); g.beginPath(); g.rect(-60, PISO, 120, 400); g.clip(); desenhaMaca(g); g.restore(); } });
        if (!S.d.dentro) lista.push({ y: S.d.y, f: () => pessoa(g, S.d, 'socorrista') });
        lista.push({ y: S.a.y, f: () => pessoa(g, S.a, 'socorrista2') });
        lista.sort((p, q) => p.y - q.y).forEach((o) => o.f());
        // o giroflex de trás: brilho no teto e a luz no chão em volta
        for (const l of AA.luzesTras(0, 0, t, { fase: 0.1 })) { c.luz(l.x, l.y, l.cor, l.k * (noRio ? 1 : 0.7), 34); c.luzChao(l.x, 4, 30, 8, l.cor, l.k * (noRio ? 0.6 : 0.4)); }
        c.escurece(noRio ? 0.8 : 0.94);
        void r;
      },
      som(tl) { return { sirene: { vol: 0 }, motor: { vol: 0.35, rpm: 0.1 } }; },
      eventos: [
        { em: 0.05, faz: () => Som.efeito('porta') }, { em: 1.8, faz: () => Som.efeito('rodinhas') }, { em: 3.0, faz: () => Som.efeito('trava') },
        { em: 3.1, faz: () => Som.efeito('rodinhas') }, { em: 7.9, faz: () => Som.efeito('batida') }, { em: 8.3, faz: () => Som.efeito('trava') },
        { em: 8.9, faz: () => Som.efeito('rodinhas') }, { em: 9.8, faz: () => Som.efeito('trava') }, { em: 10.95, faz: () => Som.efeito('bate') },
      ],
    };

    /* ---------------------------------------------------------------- TOMADA 3: A SAÍDA (de lado) */
    const ambX3 = (tl) => kf([[0, 150], [0.5, 150], [3.8, 560, 'entra']], tl);
    const T3 = {
      id: 'saida', de: 15.6, ate: 19.4, zoom: 'longe', entra: 0.6,
      cam: (tl) => [kf([[0, 175], [0.6, 175], [3.8, 330, 'entra']], tl), -12],
      desenha(c) {
        const { g, tl, t } = c;
        fundoLado(c);
        objetosLado(g, t);
        const x = ambX3(tl), pitch = kf([[0.5, 0], [0.9, -1.5], [1.6, 0]], tl);
        poeira(g, tl, 0.6, 2.4, (n) => ambX3(n) + 22, -1);
        AA.lado(g, x, 0, { t, roda: x / 7, pitch, farol: true, balanco: tl > 0.5 ? Math.round(Math.sin(t * 13) * 0.6) : 0, reflexo: x });
        luzesDaAmbLado(c, x, {});
        c.escurece(noRio ? 0.82 : 0.95);
      },
      som(tl) {
        const x = ambX3(tl), v = (ambX3(tl + 0.05) - x) / 0.05;
        return {
          sirene: { vol: tl < 0.3 ? 0 : Math.min(1, (tl - 0.3) * 3), modo: tl < 1.4 ? 'yelp' : 'wail', tom: 1 - v / 3000, pan: cl((x + 60 - 330) / 200, -1, 1) },
          motor: { vol: 1, rpm: cl(0.2 + v / 160, 0.2, 0.95) },
        };
      },
      eventos: [],
    };

    /* ================================================================ PARTE 2: O TRAJETO */
    const NOITE = ['#0e1230', '#141a3e', '#1c2450', '#27305e', '#3a3a6a', '#5a3f6e', '#8a4a6a', '#c0606a'];
    // a rua montada uma vez: os prédios (x, i) lado a lado
    const RUA = (() => {
      const L = []; let x = -420, i = 7;
      while (x < 1300) { const p = AA.predio(i); L.push({ x, i, w: p.w }); x += p.w + 2 + Math.round(hash(i * 1.9) * 6); i++; }
      return L;
    })();
    const SEMAF = 392, FAIXA = [404, 432];
    // o céu da noite, as estrelas, a lua e o horizonte de prédios ao longe (paralaxe)
    function ceuCidade(c, base) {
      c.tela((gv, W, H, ox, oy) => {
        const hz = Math.round(base - oy);
        CA.ceu(gv, W, Math.max(8, hz), NOITE);
        for (let i = 0; i < 40; i++) { const x = Math.floor(((hash(i * 3.3) * 900 - ox * 0.05) % W + W) % W), y = Math.floor(hash(i * 5.9) * Math.max(4, hz - 40)); if (Math.sin(c.t * 2 + i) > -0.6) R(gv, x, y, 1, 1, hash(i) > 0.7 ? '#ffffff' : '#9aa8d8'); }
        const lx = Math.round(W * 0.8 - ox * 0.04); AA.disco(gv, lx, 18, 7, '#e8e4c8'); AA.disco(gv, lx + 3, 16, 6, NOITE[1]);
        // o horizonte: prédios recortados com janelinhas
        const off = ox * 0.35;
        for (let k = 0; k < 40; k++) {
          const bw = 16 + Math.floor(hash(k * 2.1) * 22), bh = 24 + Math.floor(hash(k * 4.3) * 50), bx = Math.round(((k * 30 - off) % 1200 + 1200) % 1200 - 60);
          if (bx > W || bx + bw < 0) continue;
          R(gv, bx, hz - bh, bw, bh, '#232a4e'); R(gv, bx, hz - bh, bw, 1, '#2e3866');
          for (let yy = hz - bh + 4; yy < hz - 4; yy += 5) for (let xx = bx + 2; xx < bx + bw - 2; xx += 4) if (hash(xx * 1.3 + yy * 7.1 + k) > 0.72) R(gv, xx, yy, 2, 2, '#f6d27a');
        }
      });
    }
    // um pedestre no mundo, que vira para olhar a ambulância quando ela chega perto
    function pedestre(g, i, x, y, ambX, t, o) {
      o = o || {};
      const L = AA.lookPedestre(i), meio = ambX + 60, perto = Math.abs(meio - x) < 150;
      let dir = o.dir || 'down', estado = 'parado';
      if (o.anda && !perto) { estado = 'anda'; }
      if (perto) { dir = meio < x ? 'left' : 'right'; estado = o.acena ? 'acena' : 'parado'; if (Math.abs(meio - x) < 50) dir = 'down'; }
      AA.pessoa(g, L, Math.round(x), Math.round(y), { dir, estado, t: t + i * 0.37 });
    }
    // o rastro de velocidade (linhas brancas atrás de quem corre)
    function rastro(g, x, y, v, t) {
      if (v < 40) return;
      g.globalAlpha = Math.min(0.5, (v - 40) / 80);
      for (let i = 0; i < 5; i++) { const yy = y - 6 - i * 7, len = 8 + Math.round(hash(i * 3) * 10), xx = Math.round(x - 6 - ((t * 140 + i * 23) % 26)); R(g, xx - len, yy, len, 1, '#e8eef4'); }
      g.globalAlpha = 1;
    }

    /* ---------------------------------------------------------------- TOMADA 4: A RUA (de lado, à noite) */
    const ambX4 = (tl) => kf([[0, -60], [2.6, 140, 'lin'], [4.4, 252, 'sai'], [5.0, 290, 'lin'], [7.4, 560, 'entra']], tl);
    const carroA = (tl) => ({ x: kf([[0, 120], [1.8, 200, 'lin'], [3.6, 262, 'sai']], tl), y: kf([[0.5, 0], [1.3, -10, 'suave']], tl), seta: tl > 0.2 && tl < 1.6, freio: tl > 1.8 });
    const T4 = {
      id: 'rua', de: 18.8, ate: 26.2, zoom: 'longe', entra: 0.6,
      cam: (tl, c) => [ambX4(tl) + 60 + cl((c.VW - 200) / 8, 0, 24), -40],
      desenha(c) {
        const { g, tl, t } = c, x0 = Math.floor(c.vx) - 2, w = Math.ceil(c.VW) + 4, ax = ambX4(tl), v = (ambX4(tl + 0.05) - ax) / 0.05;
        ceuCidade(c, -32);
        // os prédios (na calçada de trás)
        for (const p of RUA) { if (p.x > x0 + w || p.x + p.w < x0 - 4) continue; const P = AA.predio(p.i); g.drawImage(P.cv, p.x - 2, -32 - P.h); }
        // a calçada de trás, o meio-fio, a rua (asfalto) com as faixas, a calçada da frente
        R(g, x0, -34, w, 14, '#8f8a86'); for (let x = x0 - (x0 % 8); x < x0 + w; x += 8) R(g, x, -34, 1, 14, '#7d7874');
        R(g, x0, -21, w, 2, '#c9c4bc');
        R(g, x0, -19, w, 26, '#3a3d48');
        for (let i = 0; i < w * 0.5; i++) { const xx = x0 + Math.floor(hash(i * 1.7 + x0 * 0.003) * w), yy = -18 + Math.floor(hash(i * 2.3) * 24); R(g, xx, yy, 1, 1, hash(i) > 0.5 ? '#454956' : '#32353f'); }
        for (let x = x0 - (((x0 % 24) + 24) % 24); x < x0 + w; x += 24) R(g, x, -6, 12, 1, '#f6c443');
        R(g, x0, -18, w, 1, '#d8d4cc'); R(g, x0, 5, w, 1, '#d8d4cc');
        for (let k = 0; k < 7; k++) R(g, FAIXA[0], -17 + k * 3, FAIXA[1] - FAIXA[0], 2, '#e8e4dc'); // a faixa de pedestres
        R(g, FAIXA[0] - 4, -17, 1, 22, '#e8e4dc');
        // as árvores e os pedestres da calçada de trás
        for (let k = 0; k < 10; k++) { const tx = -300 + k * 150 + Math.round(hash(k) * 30); if (tx > x0 - 20 && tx < x0 + w + 20) AA.arvore(g, tx, -22, k, t); }
        const PT = [[31, 40, true], [32, 176, false], [33, 238, false, true], [34, 478, true], [35, 590, false], [36, -20, true]];
        for (const [i, px, anda, acena] of PT) { const xx = px + (anda ? Math.min(tl, 2) * 8 : 0); if (xx > x0 - 20 && xx < x0 + w + 20) pedestre(g, i, xx, -24, ax, t, { anda, acena, dir: 'right' }); }
        // os carros da pista de trás: o táxi parado no sinal e o carro azul que abre caminho
        AA.carro(g, 336, -10, { cor: '#f6c443', freio: true, t });
        const cA = carroA(tl);
        if (cA.y < -5) AA.carro(g, cA.x, cA.y, { cor: '#3f7fd0', seta: cA.seta, freio: cA.freio, t, roda: cA.x / 4, farol: true });
        // a ambulância
        rastro(g, ax, 0, v, t);
        AA.lado(g, ax, 0, { t, roda: ax / 7, farol: true, balanco: Math.round(Math.sin(t * 14) * 0.6), reflexo: ax, freio: tl > 3.4 && tl < 4.6, pitch: kf([[3.4, 0], [4.0, 1.5], [4.6, 0]], tl) });
        if (cA.y >= -5) AA.carro(g, cA.x, cA.y, { cor: '#3f7fd0', seta: cA.seta, freio: cA.freio, t, roda: cA.x / 4, farol: true });
        // a calçada da frente com os postes, o semáforo e quem espera para atravessar
        R(g, x0, 6, w, 2, '#c9c4bc'); R(g, x0, 8, w, 14, '#8f8a86'); for (let x = x0 - (x0 % 8); x < x0 + w; x += 8) R(g, x, 8, 1, 14, '#7d7874');
        R(g, x0, 22, w, 300, '#2a3a2a'); for (let x = x0 - (x0 % 5); x < x0 + w; x += 5) { const h = 2 + Math.round(hash(x * 0.7) * 3); R(g, x, 22 - h + 1, 2, h, '#3a5a34'); }
        for (const [i, px] of [[41, 440], [42, 452], [43, 120]]) pedestre(g, i, px, 16, ax, t, { dir: 'left' });
        for (let k = -3; k < 12; k++) {
          const px = k * 110 + 40; if (px < x0 - 30 || px > x0 + w + 10 || Math.abs(px - SEMAF) < 30) continue;
          const lp = AA.poste(g, px, 18); c.luz(lp[0], lp[1] + 2, '#ffd88a', 0.8, 22); c.luzChao(lp[0], -4, 22, 6, '#ffd88a', 0.6);
        }
        const sl = AA.semaforo(g, SEMAF, 18, 'v'); c.luz(sl[0], sl[1], sl[2], 0.9, 10); c.luzChao(SEMAF + 18, -2, 14, 3, sl[2], 0.35);
        // a luz da ambulância nos prédios e no chão
        for (const l of AA.luzesLado(ax, 0, t, {})) c.luz(l.x, l.y - 10, l.cor, l.k * 0.55, 56);
        luzesDaAmbLado(c, ax, {});
        for (const p of RUA) if (Math.abs(p.x + p.w / 2 - ax - 60) < 200) { /* (os halos grandes já pintam as fachadas) */ }
        c.escurece(0.72);
      },
      som(tl) {
        const x = ambX4(tl), v = (ambX4(tl + 0.05) - x) / 0.05;
        return { sirene: { vol: 0.85, modo: tl > 3.6 && tl < 4.8 ? 'yelp' : 'wail', tom: 1 }, motor: { vol: 0.9, rpm: cl(v / 160, 0.2, 0.9) }, musica: { vol: cl(tl / 2, 0, 1), tensao: 0.35 + tl * 0.04 } };
      },
      eventos: [{ em: 1.0, faz: () => Som.efeito('buzina') }, { em: 4.1, faz: () => Som.efeito('buzina') }, { em: 4.35, faz: () => Som.efeito('buzina') }],
    };

    /* ---------------------------------------------------------------- TOMADA 6: DENTRO DA AMBULÂNCIA (o monitor) */
    const FC = 124; // a frequência do coração no monitor (bpm)
    const T6 = {
      id: 'dentro', de: 25.8, ate: 31.0, zoom: 'close', entra: 0.4,
      cam: (tl) => [kf([[0, 64], [4.8, 86, 'suave']], tl), -26],
      desenha(c) {
        const { g, tl, t } = c, sac = Math.round(Math.sin(t * 17) * 0.7 + Math.sin(t * 5.3) * 0.5), x0 = Math.floor(c.vx) - 2, w = Math.ceil(c.VW) + 4;
        g.save(); g.translate(0, sac);
        // a caixa por dentro: parede, chão, teto com LED, armários
        R(g, x0, -120, w, 240, '#c8d3de');
        R(g, x0, -82, w, 12, '#eef3f7'); for (let x = 10; x < 220; x += 40) { R(g, x, -76, 26, 2, '#ffffff'); c.luz(x + 13, -74, '#eaf6ff', 0.3, 9); }
        R(g, x0, -70, w, 1, '#9aa9b8');
        for (let x = 0; x < 120; x += 20) { R(g, x, -69, 19, 14, K); R(g, x + 1, -68, 17, 12, '#f2f6fa'); R(g, x + 1, -68, 17, 1, '#ffffff'); R(g, x + 7, -60, 5, 1, '#4ea2e3'); }
        R(g, x0, 0, w, 60, '#8b96a6'); R(g, x0, 0, w, 1, '#6f7a8a'); for (let x = x0 - (x0 % 12); x < x0 + w; x += 12) R(g, x, 4, 6, 1, '#7d8898');
        R(g, x0, -4, w, 4, '#b4c0cc');
        // a janela: a cidade passando rápido (luzes esticadas) e o giroflex batendo
        const jx = 124, jy = -54, jw = 52, jh = 22;
        R(g, jx - 2, jy - 2, jw + 4, jh + 4, K); R(g, jx, jy, jw, jh, '#121838');
        g.save(); g.beginPath(); g.rect(jx, jy, jw, jh); g.clip();
        for (let i = 0; i < 14; i++) { const yy = jy + 2 + Math.floor(hash(i * 3.7) * (jh - 4)), len = 6 + Math.floor(hash(i * 1.3) * 18), xx = jx + jw - ((t * 260 + i * 41) % (jw + 40)); R(g, Math.round(xx), yy, len, 1, ['#ffd88a', '#fff3c4', '#8ab8ff', '#ff9a78'][i % 4]); }
        const gi = AA.giro(t); g.globalAlpha = 0.25; if (gi.v) R(g, jx, jy, jw, jh, AA.COR.giroV); if (gi.a) R(g, jx, jy, jw, jh, AA.COR.giroA); g.globalAlpha = 1;
        g.restore();
        R(g, jx, jy, jw, 2, 'rgba(255,255,255,0.25)'); R(g, jx + jw / 2, jy, 1, jh, '#2a2f3a');
        // o monitor cardíaco na parede (linha do coração rolando, FC, SpO2, pressão)
        const mx = 6, my = -52, mw = 46, mh = 30, alarme = tl > 0.5 && tl < 2.6;
        R(g, mx - 2, my - 2, mw + 4, mh + 4, K); R(g, mx - 1, my - 1, mw + 2, mh + 2, '#3a404c'); R(g, mx, my, mw, mh, '#06140e');
        const per = 60 / FC;
        let ant = null;
        for (let i = 0; i < 30; i++) {
          const ts2 = t - (30 - i) * 0.03, ph = ((ts2 % per) + per) % per / per;
          const yv = ph < 0.1 ? 0 : ph < 0.14 ? -8 : ph < 0.18 ? 4 : ph < 0.22 ? 0 : ph > 0.45 && ph < 0.6 ? -1 : 0;
          const a0 = ant == null ? yv : ant, y0 = Math.min(a0, yv), y1 = Math.max(a0, yv);
          R(g, mx + 2 + i, my + 12 + y0, 1, y1 - y0 + 1, i > 26 ? '#d8ffe4' : '#5cff8a');
          ant = yv;
        }
        R(g, mx + 2 + 30, my + 4, 1, 16, '#0d3a24');
        AA.mini(g, 'FC', mx + 34, my + 3, '#5cff8a'); AA.mini(g, String(FC + (Math.floor(t) % 3)), mx + 34, my + 9, '#5cff8a');
        AA.mini(g, 'SPO2 91', mx + 2, my + 19, '#5ad6ff');
        AA.mini(g, 'PA 9X6', mx + 2, my + 25 - 1, alarme && Math.floor(t * 4) % 2 ? '#ff5a4a' : '#ffd23a');
        if (alarme && Math.floor(t * 4) % 2) { R(g, mx + mw - 6, my + 2, 4, 4, '#ff3b30'); c.luz(mx + mw - 4, my + 4, '#ff3b30', 0.8, 10); }
        c.luz(mx + mw / 2, my + mh / 2, '#5cff8a', 0.35, 26);
        // o cilindro de oxigênio e a mangueira
        R(g, 58, -40, 8, 40, K); R(g, 59, -39, 6, 38, '#3fae5a'); R(g, 59, -39, 2, 38, '#6fd08a'); R(g, 60, -44, 4, 5, '#c3ccd6');
        // a maca presa no trilho com o paciente (máscara de oxigênio) e o soro balançando
        const m = AA.macaLado(g, 70, 0, { pernas: 0.35, paciente: pac });
        const hx = 70 + 8, hy2 = m.topo - 4;
        R(g, hx, hy2 - 1, 4, 4, '#bfe6f5'); R(g, hx + 1, hy2, 2, 2, '#e8f8ff'); // a máscara
        for (let i = 0; i < 18; i++) R(g, 64 - Math.round(i * 0.1) + Math.round(Math.sin(i * 0.5) * 2), hy2 + 2 - Math.round(i * 0.4) + 18 - i, 1, 1, '#9fd0e8');
        const sw = Math.sin(t * 2.4) * 2, px = 74;
        R(g, px, -64, 1, 30, '#9aa3b2'); R(g, px - 4, -64, 9, 1, '#9aa3b2');
        R(g, Math.round(px - 2 + sw), -62, 5, 8, K); R(g, Math.round(px - 1 + sw), -61, 3, 6, '#cfeaf5'); R(g, Math.round(px - 1 + sw), -58, 3, 3, '#a8d8f0');
        for (let i = 0; i < 12; i++) R(g, Math.round(px + sw * (1 - i / 12)), -53 + i * 3, 1, 3, '#cfeaf5');
        // a Ana ao lado (ajusta o oxigênio, fala com o paciente)
        const fala = (ts > 26.3 && ts < 28.3) || (ts > 28.5 && ts < 30.6), ajusta = tl > 1.4 && tl < 2.4;
        AA.pessoa(g, 'socorrista2', 124, 2, { dir: ajusta ? 'left' : 'left', estado: ajusta ? 'pega' : fala ? 'fala' : 'parado', t });
        // o banco (atrás da Ana)
        R(g, 138, -14, 50, 14, K); R(g, 139, -13, 48, 6, '#e8572e'); R(g, 139, -7, 48, 6, '#3a404c');
        g.restore();
        c.escurece(0.92);
      },
      som() { return { sirene: { vol: 0.3, modo: 'wail', tom: 1 }, motor: { vol: 0.7, rpm: 0.6 }, musica: { vol: 0.8, tensao: 0.85 } }; },
      eventos: (() => { const L = []; for (let k = 0; k * 60 / FC < 5.2; k++) L.push({ em: k * 60 / FC, faz: () => Som.efeito('bip') }); L.push({ em: 0.6, faz: () => Som.efeito('alarme') }, { em: 1.3, faz: () => Som.efeito('alarme') }); return L; })(),
    };

    /* ================================================================ PARTE 3: O HOSPITAL MUNICIPAL DANIEL GONÇALVES */
    const HB = -32; // o chão da fachada (a calçada do hospital) na tomada de lado
    const HX = 0, PORTA_E = [250, 300]; // a fachada começa em x = 0; a porta da emergência
    function boneco(g, tipo, x, y, dir, estado, t) { AA.pessoa(g, tipo, Math.round(x), Math.round(y), { dir, estado, t }); }

    /* ---------------------------------------------------------------- TOMADA 7: A CHEGADA (de lado) */
    const ambX7 = (tl) => kf([[0, -190], [3.4, 305, 'sai']], tl);
    const T7 = {
      id: 'chegada', de: 30.6, ate: 37.4, zoom: 'longe', entra: 0.6,
      cam: (tl) => [kf([[0, 200], [3.6, 290, 'suave']], tl), kf([[0, -150], [2.6, -84, 'suave'], [4.2, -84], [5.4, -62, 'suave']], tl)],
      desenha(c) {
        const { g, tl, t } = c, x0 = Math.floor(c.vx) - 2, w = Math.ceil(c.VW) + 4, ax = ambX7(tl);
        ceuCidade(c, HB);
        // a fachada com a placa, a cruz e as entradas
        const F = AA.fachadaHospital();
        g.drawImage(F, HX - 2, HB - AA.HOSP.base - 2);
        const ab = k01(tl, 3.9, 4.5) * (1 - k01(tl, 6.2, 6.7));
        AA.portaVidro(g, HX + PORTA_E[0], HB - 30, 50, 30, ab, true);
        // o jardim: grama, sebes, flores, as duas árvores; o caminho de concreto na frente das portas
        R(g, x0, HB, w, 10, '#3f7a3a');
        for (let x = x0 - (x0 % 6); x < x0 + w; x += 6) { if (x > 236 && x < 312) continue; R(g, x, HB - 4, 6, 5, '#2f6a32'); R(g, x + 1, HB - 4, 4, 1, '#4f9a4a'); if (hash(x * 0.3) > 0.6) R(g, x + 2, HB - 3, 1, 1, ['#f6c443', '#e86a8a', '#f2f4f7'][Math.floor(hash(x) * 3)]); }
        R(g, 240, HB, 72, 10, '#b8b4ac'); for (let x = 242; x < 312; x += 6) R(g, x, HB, 1, 10, '#a29e96');
        R(g, 56, HB, 48, 10, '#b8b4ac');
        // a pista das ambulâncias: asfalto, as vagas pintadas, o letreiro AMBULÂNCIA no chão e os frades
        R(g, x0, HB + 10, w, 2, '#d8d4cc');
        R(g, x0, HB + 12, w, 26, '#3a3d48');
        for (let i = 0; i < w * 0.4; i++) R(g, x0 + Math.floor(hash(i * 1.7 + 0.3) * w), HB + 13 + Math.floor(hash(i * 2.3) * 24), 1, 1, hash(i) > 0.5 ? '#454956' : '#32353f');
        for (const vx2 of [300, 432, 564]) { R(g, vx2, HB + 14, 2, 22, '#f6c443'); }
        for (const vx2 of [304, 436]) AA.mini(g, 'AMBULÂNCIA', vx2 + 64, 4, '#f6c443', { alinha: 'c' });
        // a outra ambulância estacionada (giroflex apagado)
        AA.lado(g, 440, 0, { t, giro: false, motorista: false });
        AA.mini(g, 'PRONTO-SOCORRO', 180, HB + 15, '#e8e4dc');
        // a equipe do hospital sai pela porta e vem até a traseira
        if (tl > 4.0) {
          const k = k01(tl, 4.2, 5.8);
          boneco(g, 'medica', 268 - 8 * k, HB + 4 + 26 * k, k < 1 ? 'down' : 'right', k < 1 ? 'anda' : (ts > 34.8 && ts < 37.2 ? 'fala' : 'parado'), t);
          boneco(g, 'enfermeiro', 284 - 4 * k, HB + 2 + 30 * k, k < 1 ? 'down' : 'right', k < 1 ? 'anda' : 'parado', t + 0.4);
        }
        // a ambulância chega e para na vaga
        const pitch = kf([[2.2, 0], [3.0, 2], [3.4, 2], [3.6, -1], [3.9, 0]], tl);
        AA.lado(g, ax, 0, { t, roda: ax / 7, pitch, farol: true, freio: tl > 2.2 && tl < 4.2, portas: k01(tl, 5.2, 6.2) * 0.85, balanco: tl < 3.4 ? Math.round(Math.sin(t * 13) * 0.6) : 0, reflexo: ax, giro: true });
        // a calçada da frente, os postes
        R(g, x0, 6, w, 2, '#c9c4bc'); R(g, x0, 8, w, 14, '#8f8a86'); for (let x = x0 - (x0 % 8); x < x0 + w; x += 8) R(g, x, 8, 1, 14, '#7d7874');
        R(g, x0, 22, w, 300, '#2a3a2a');
        for (let k = -2; k < 8; k++) { const px = k * 120 + 30; if (px < x0 - 30 || px > x0 + w + 10) continue; const lp = AA.poste(g, px, 18); c.luz(lp[0], lp[1] + 2, '#ffd88a', 0.8, 22); c.luzChao(lp[0], -6, 22, 6, '#ffd88a', 0.5); }
        // as luzes: a placa azul, a cruz, a marquise vermelha, a porta aberta, o giroflex
        c.luz(HX + 230, HB - 170 + 70, '#6ab8ff', 0.6, 70); c.luz(HX + 230, HB - 170 + 4, '#ff5a4a', 0.8, 26);
        c.luz(HX + 275, HB - 40, '#ff5a4a', 0.6, 30); c.luzChao(HX + 275, HB + 6, 40, 6, '#fff3d6', 0.3 + ab * 0.6);
        for (const l of AA.luzesLado(ax, 0, t, {})) c.luz(l.x, l.y - 10, l.cor, l.k * 0.5, 50);
        luzesDaAmbLado(c, ax, {});
        c.escurece(0.74);
      },
      som(tl) {
        const x = ambX7(tl), v = tl < 3.4 ? (ambX7(tl + 0.05) - x) / 0.05 : 0;
        return { sirene: { vol: tl < 3.0 ? 1 : Math.max(0, 1 - (tl - 3.0) * 2.5), modo: 'wail', tom: 1 + v / 2600, pan: cl((x + 60 - 300) / 200, -1, 1) }, motor: { vol: 0.9, rpm: cl(v / 170, 0.12, 0.8) }, musica: { vol: 0.75, tensao: 0.55 } };
      },
      eventos: [{ em: 0.4, faz: () => Som.efeito('radio') }, { em: 2.2, faz: () => Som.efeito('freio') }, { em: 3.9, faz: () => Som.efeito('portaAuto') }, { em: 5.2, faz: () => Som.efeito('porta') }],
    };

    /* ---------------------------------------------------------------- TOMADA 8: A ENTRADA DA EMERGÊNCIA (de trás da maca, 3/4) */
    // mundo: a parede do hospital com o chão em y = 0 e a porta no meio (x -20..20); a ambulância de ré na vaga
    const MACA8 = [[0, [46, 70]], [1.4, [14, 44], 'suave'], [2.4, [0, 24], 'suave'], [3.4, [0, 22]], [5.4, [0, -34], 'entra']];
    const T8 = {
      id: 'entrada', de: 37.0, ate: 43.0, zoom: 'perto', entra: 0.5,
      cam: (tl) => [kf([[0, 26], [2.4, 6, 'suave'], [5.4, 0]], tl), kf([[0, 34], [2.4, 8, 'suave'], [5.4, -8, 'suave']], tl)],
      desenha(c) {
        const { g, tl, t } = c, x0 = Math.floor(c.vx) - 2, y0 = Math.floor(c.vy) - 2, w = Math.ceil(c.VW) + 4, h = Math.ceil(c.VH) + 4;
        // o chão: calçada clara com o piso tátil, depois o asfalto com a vaga
        R(g, x0, y0, w, h, '#3a3d48');
        R(g, x0, 0, w, 30, '#b8b4ac'); for (let x = x0 - (((x0 % 10) + 10) % 10); x < x0 + w; x += 10) R(g, x, 0, 1, 30, '#a29e96'); for (let y = 0; y < 30; y += 10) R(g, x0, y, w, 1, '#a29e96');
        R(g, -14, 2, 28, 4, '#f6c443'); for (let x = -13; x < 14; x += 3) R(g, x, 3, 1, 2, '#c9a02a');
        R(g, x0, 30, w, 2, '#d8d4cc');
        R(g, 12, 34, 2, 90, '#f6c443'); R(g, 84, 34, 2, 90, '#f6c443');
        AA.mini(g, 'AMBULÂNCIA', 48, 40, '#f6c443', { alinha: 'c' });
        // a parede com a marquise, o letreiro e a porta automática
        R(g, x0, y0, w, -y0, '#e9eef3'); R(g, x0, -80, w, 1, '#ffffff');
        for (let yy = -104; yy > y0 - 24; yy -= 24) { R(g, x0, yy + 18, w, 2, '#3fae9a'); for (let x = -150; x < 150; x += 26) { R(g, x, yy, 18, 16, '#5a6a7a'); R(g, x + 1, yy + 1, 16, 14, hash(x + yy) > 0.4 ? '#ffe8b0' : '#4a5f86'); } }
        R(g, x0, -66, w, 2, '#3fae9a'); R(g, x0, -64, w, 1, '#2a7f70');
        for (let x = -150; x < 150; x += 26) { if (Math.abs(x + 9) < 40) continue; R(g, x, -30, 18, 26, '#5a6a7a'); R(g, x + 1, -29, 16, 24, '#bfe0ee'); R(g, x + 1, -29, 16, 6, '#e6f4fa'); R(g, x, -60, 18, 16, '#5a6a7a'); R(g, x + 1, -59, 16, 14, hash(x) > 0.4 ? '#ffe8b0' : '#4a5f86'); }
        R(g, x0, -4, w, 4, '#c3ccd6');
        // a placa com o nome em cima
        R(g, -62, -80, 124, 12, K); R(g, -61, -79, 122, 10, '#2c5aa8'); R(g, -61, -79, 122, 1, '#4ea2e3');
        AA.mini(g, 'HOSPITAL MUNICIPAL DANIEL GONÇALVES', 0, -77, '#ffffff', { alinha: 'c' });
        // a porta (o vão com a luz de dentro) e o corredor visto lá dentro
        const ab = k01(tl, 2.2, 2.8, 'sai');
        R(g, -22, -38, 44, 38, K);
        AA.portaVidro(g, -20, -36, 40, 36, ab, true);
        if (ab > 0.05) { const o = Math.round(18 * ab); R(g, -o, -36, o * 2, 36, '#fff3d6'); R(g, -o, -12, o * 2, 12, '#e8dcc0'); R(g, -Math.round(o * 0.5), -30, Math.round(o), 2, '#ffffff'); for (let y = -10; y < 0; y += 3) R(g, -o, y, o * 2, 1, '#d8ccb0'); }
        // a marquise vermelha: o tampo (visto de cima), a frente com EMERGÊNCIA, a sombra no chão
        g.globalAlpha = 0.25; R(g, -46, 0, 92, 12, '#141018'); g.globalAlpha = 1;
        R(g, -48, -52, 96, 14, K); R(g, -47, -51, 94, 4, '#ff6a5a'); R(g, -47, -47, 94, 8, '#d8322e');
        AA.mini(g, 'EMERGÊNCIA', 4, -46, '#ffffff', { alinha: 'c' });
        R(g, -30, -47, 2, 7, '#ffffff'); R(g, -32, -45, 6, 3, '#ffffff'); R(g, -30, -46, 2, 5, '#d8322e'); R(g, -31, -44, 4, 1, '#d8322e');
        // as plantas, o banco, a cadeira de rodas, a placa PRONTO-SOCORRO
        for (const px of [-62, 62]) { R(g, px - 9, -8, 18, 12, K); R(g, px - 8, -7, 16, 10, '#8a6a4a'); R(g, px - 8, -7, 16, 2, '#a88a66'); for (let i = 0; i < 9; i++) AA.disco(g, px - 6 + (i % 3) * 6, -10 - Math.floor(i / 3) * 3, 3, ['#2f6a3a', '#3f8a4a', '#4f9a4a'][i % 3]); for (let i = 0; i < 4; i++) R(g, px - 5 + i * 3, -14 + (i % 2) * 3, 1, 1, '#f6c443'); }
        R(g, -118, -6, 30, 4, K); R(g, -117, -5, 28, 2, '#8a6a4a'); R(g, -116, -2, 2, 5, K); R(g, -92, -2, 2, 5, K);
        R(g, 96, -10, 12, 2, K); R(g, 96, -18, 2, 10, K); R(g, 97, -9, 10, 1, '#2c5aa8'); AA.disco(g, 99, -2, 4, K); AA.disco(g, 99, -2, 3, '#5a6272'); AA.disco(g, 106, 0, 2, K);
        R(g, -104, -40, 2, 40, '#5a6272'); R(g, -122, -42, 38, 9, K); R(g, -121, -41, 36, 7, '#2f9a5a'); AA.mini(g, 'P-SOCORRO', -103, -40, '#ffffff', { alinha: 'c' });
        // a ambulância de ré na vaga, portas abertas
        AA.tras(g, 48, 122, { t, portas: 1, luz: true, fase: 0.2 });
        for (const l of AA.luzesTras(48, 122, t, { fase: 0.2 })) { c.luz(l.x, l.y, l.cor, l.k * 0.9, 34); c.luzChao(l.x, 118, 30, 8, l.cor, l.k * 0.5); }
        // a maca e a equipe (o que passa da porta fica recortado no vão)
        const [sx, sy] = kf(MACA8, tl), ang = 0, fala = (ts > 37.6 && ts < 40.0);
        const lista = [
          { y: sy + 16, f: () => macaGirada(g, sx, sy, ang, { pernas: 1, paciente: pac }) },
          { y: sy - 16, f: () => boneco(g, 'socorrista', sx, sy - 16, 'up', 'anda', t) },
          { y: sy + 26, f: () => boneco(g, 'socorrista2', sx, sy + 26, 'up', 'anda', t + 0.3) },
          { y: sy + 2, f: () => boneco(g, 'medica', sx - 17, sy + 2, fala ? 'right' : 'up', fala ? 'fala' : 'anda', t + 0.1) },
          { y: sy + 8, f: () => boneco(g, 'enfermeiro', sx + 17, sy + 8, 'up', 'anda', t + 0.6) },
        ];
        if (tl > 2.4 && tl < 3.4) { lista[1].f = () => boneco(g, 'socorrista', sx, sy - 16, 'up', 'parado', t); lista[2].f = () => boneco(g, 'socorrista2', sx, sy + 26, 'up', 'parado', t); lista[4].f = () => boneco(g, 'enfermeiro', sx + 17, sy + 8, 'up', 'parado', t); if (!fala) lista[3].f = () => boneco(g, 'medica', sx - 17, sy + 2, 'up', 'parado', t); }
        lista.sort((a, b) => a.y - b.y).forEach((o) => {
          if (o.y < 6) { g.save(); g.beginPath(); g.rect(-20, -36, 40, 40); g.rect(x0, 0, w, 400); g.clip(); o.f(); g.restore(); }
          else o.f();
        });
        c.luz(0, -48, '#ff5a4a', 0.6, 40); c.luz(0, -20, '#fff3d6', 0.4 + ab * 0.6, 34); c.luzChao(0, 6, 34, 8, '#fff3d6', 0.4 + ab * 0.5);
        c.escurece(0.8);
      },
      som() { return { sirene: { vol: 0 }, motor: { vol: 0.3, rpm: 0.1 }, musica: { vol: 0.7, tensao: 0.5 } }; },
      eventos: [{ em: 0.1, faz: () => Som.efeito('rodinhas') }, { em: 1.5, faz: () => Som.efeito('rodinhas') }, { em: 2.2, faz: () => Som.efeito('portaAuto') }, { em: 3.5, faz: () => Som.efeito('rodinhas') }, { em: 4.4, faz: () => Som.efeito('rodinhas') }],
    };

    /* ---------------------------------------------------------------- TOMADA 9: DENTRO DO HOSPITAL (recepção, triagem, corredor) */
    const SENTA = new Map();
    function sentado(g, L, x, y) {
      let q = SENTA.get(L); if (!q && DL.charFrame) { q = DL.charFrame(L, 'down', 'sitA'); SENTA.set(L, q); }
      if (q) g.drawImage(q, Math.round(x - q.width / 2), Math.round(y - 29));
    }
    function placa(g, txt, x, y, cor, seta) {
      const w = AA.miniLarg(txt) + 8 + (seta ? 6 : 0);
      R(g, Math.round(x - w / 2) - 1, y - 1, w + 2, 10, K); R(g, Math.round(x - w / 2), y, w, 8, cor); R(g, Math.round(x - w / 2), y, w, 1, 'rgba(255,255,255,0.35)');
      AA.mini(g, txt, x - (seta ? 3 : 0), y + 2, '#ffffff', { alinha: 'c' });
      if (seta) { const ax = Math.round(x + w / 2 - 6); R(g, ax, y + 4, 3, 1, '#ffffff'); R(g, ax + 2, y + 3, 1, 3, '#ffffff'); }
    }
    const macaX9 = (tl) => kf([[0, -10], [7.8, 650, 'suave']], tl);
    const T9 = {
      id: 'hospital', de: 42.6, ate: 51.2, zoom: 'longe', entra: 0.5,
      cam: (tl, c) => [cl(macaX9(tl) + 34, -40 + c.VW / 2 - 40, 700 - c.VW / 2), -40],
      desenha(c) {
        const { g, tl, t } = c, x0 = Math.floor(c.vx) - 2, w = Math.ceil(c.VW) + 4, mx = macaX9(tl);
        // o teto com as luminárias, a parede (barra verde embaixo), o piso brilhante
        R(g, x0, -400, w, 304, '#eef3f7'); R(g, x0, -96, w, 2, '#c3ccd6');
        for (let x = x0 - (((x0 % 60) + 60) % 60); x < x0 + w; x += 60) { R(g, x + 10, -98, 34, 3, '#ffffff'); c.luz(x + 27, -95, '#fff8e8', 0.25, 10); }
        R(g, x0, -94, w, 94, '#e4ecef'); R(g, x0, -24, w, 24, '#bfe0d8'); R(g, x0, -24, w, 2, '#3fae9a'); R(g, x0, -2, w, 2, '#2a7f70');
        R(g, x0, 0, w, 300, '#d8dee4');
        for (let x = x0 - (((x0 % 16) + 16) % 16); x < x0 + w; x += 16) R(g, x, 0, 1, 40, '#c3ccd6');
        for (let y = 0; y < 40; y += 8) R(g, x0, y, w, 1, '#c3ccd6');
        // as faixas-guia no chão (vermelha: emergência)
        R(g, x0, 10, w, 2, '#e8322e'); R(g, x0, 14, w, 2, '#3fae5a'); R(g, x0, 18, w, 2, '#4ea2e3');
        // o reflexo das luminárias no piso
        g.globalAlpha = 0.35; for (let x = x0 - (((x0 % 60) + 60) % 60); x < x0 + w; x += 60) R(g, x + 14, 4, 26, 2, '#ffffff'); g.globalAlpha = 1;
        // 1) a RECEPÇÃO: placa, balcão, a recepcionista, o computador
        placa(g, 'RECEPÇÃO', 95, -88, '#2c5aa8');
        const rec = mx > 40 && mx < 170;
        boneco(g, 'recepcionista', 100, -8, rec ? (mx < 100 ? 'left' : 'right') : 'down', ts > 43.4 && ts < 45.4 ? 'fala' : 'parado', t);
        R(g, 56, -24, 90, 24, K); R(g, 57, -23, 88, 4, '#f2f6fa'); R(g, 57, -19, 88, 19, '#4ea2e3'); R(g, 57, -19, 88, 1, '#7ec4f2'); for (let x = 62; x < 140; x += 14) R(g, x, -15, 10, 12, '#3a8ad0');
        R(g, 112, -34, 14, 10, K); R(g, 113, -33, 12, 8, '#5ad6ff'); R(g, 118, -24, 2, 1, K);
        AA.mini(g, 'SUS', 70, -12, '#ffffff');
        // 2) a ESPERA: cadeiras, gente sentada (uma olha), a TV, o relógio, o cartaz
        R(g, 166, -52, 40, 24, K); R(g, 167, -51, 38, 22, '#1c2a4a'); R(g, 169, -49, 34, 9, '#4ea2e3'); AA.mini(g, 'SENHA 042', 186, -38, '#ffd23a', { alinha: 'c' });
        AA.disco(g, 236, -64, 7, K); AA.disco(g, 236, -64, 6, '#ffffff'); R(g, 236, -68, 1, 4, K); R(g, 236, -64, 3, 1, K);
        R(g, 256, -70, 22, 28, K); R(g, 257, -69, 20, 26, '#fff6dc'); AA.mini(g, 'LAVE', 267, -66, '#2c5aa8', { alinha: 'c' }); AA.mini(g, 'AS', 267, -59, '#2c5aa8', { alinha: 'c' }); AA.mini(g, 'MÃOS', 267, -52, '#2c5aa8', { alinha: 'c' });
        for (let k = 0; k < 4; k++) { const cx = 168 + k * 18; R(g, cx - 7, -16, 14, 12, K); R(g, cx - 6, -15, 12, 6, '#2c5aa8'); R(g, cx - 6, -9, 12, 3, '#1e3f7a'); }
        sentado(g, AA.lookPedestre(51), 168, -6); sentado(g, AA.lookPedestre(52), 204, -6);
        boneco(g, AA.lookPedestre(53), 226, -4, mx < 226 ? 'left' : 'right', 'parado', t);
        // 3) a TRIAGEM: divisória de vidro, mesa, a enfermeira e o monitor de sinais
        placa(g, 'TRIAGEM', 320, -88, '#2f9a5a');
        R(g, 290, -70, 2, 70, '#9aa9b8'); R(g, 352, -70, 2, 70, '#9aa9b8'); R(g, 292, -70, 60, 1, '#9aa9b8');
        boneco(g, 'enfermeira', 330, -10, Math.abs(mx - 320) < 80 ? (mx < 330 ? 'left' : 'right') : 'down', 'parado', t);
        R(g, 300, -22, 44, 22, K); R(g, 301, -21, 42, 3, '#f2f6fa'); R(g, 301, -18, 42, 18, '#c8d3dc');
        R(g, 304, -32, 12, 10, K); R(g, 305, -31, 10, 8, '#06140e'); for (let i = 0; i < 9; i++) R(g, 305 + i, -27 + ((Math.floor(t * 8) + i) % 6 === 0 ? -2 : 0), 1, 1, '#5cff8a');
        g.globalAlpha = 0.18; R(g, 292, -69, 60, 69, '#bfe6f5'); g.globalAlpha = 1;
        // 4) o CORREDOR: corrimão, portas numeradas, álcool em gel, extintor, monitor de senha
        R(g, 360, -30, 300, 2, '#9aa9b8'); for (let x = 366; x < 660; x += 40) R(g, x, -28, 1, 4, '#9aa9b8');
        for (const [dx, nome] of [[392, 'SALA 2'], [462, 'RAIO-X'], [532, 'LABORATÓRIO']]) { R(g, dx - 13, -56, 26, 56, K); R(g, dx - 12, -55, 24, 55, '#b8cfe0'); R(g, dx - 12, -55, 24, 1, '#dbe8f2'); R(g, dx - 9, -48, 8, 10, '#e6f4fa'); R(g, dx + 6, -28, 3, 2, '#5a6272'); placa(g, nome, dx, -70, '#5a6a7a'); }
        R(g, 428, -50, 6, 10, K); R(g, 429, -49, 4, 8, '#e8f2f8'); R(g, 430, -46, 2, 2, '#4ea2e3');
        R(g, 498, -26, 6, 12, K); R(g, 499, -25, 4, 10, '#d8322e'); R(g, 499, -27, 3, 2, '#2a2f3a');
        // 5) a SALA DE EMERGÊNCIA: o letreiro aceso e as portas vaivém que se abrem
        const abre = k01(tl, 6.2, 6.9);
        placa(g, 'SALA DE EMERGÊNCIA', 620, -88, '#d8322e');
        c.luz(620, -84, '#ff5a4a', 0.6, 30);
        R(g, 596, -62, 50, 62, K); R(g, 597, -61, 48, 61, '#fff3d6');
        const fw = Math.max(2, Math.round(24 * (1 - abre)));
        for (const [fx, d] of [[597, 1], [645 - fw, -1]]) { R(g, fx, -61, fw, 61, '#c8d3dc'); R(g, fx, -61, fw, 1, '#e8eef4'); if (fw > 8) { R(g, fx + 4, -50, fw - 8, 10, '#e6f4fa'); R(g, fx + 2, -24, fw - 4, 2, '#d8322e'); } void d; }
        // a maca (cabeça para a frente) e a equipe passando
        const anda = tl < 7.6, pe = (dx, dy, tipo, dir, fase) => ({ y: dy, f: () => boneco(g, tipo, mx + dx, dy, dir, anda ? 'anda' : 'parado', t + fase) });
        const helena = ts > 48.0 && ts < 50.8;
        const lista = [
          pe(30, -4, 'medica', helena ? 'left' : 'right', 0.1),
          { y: 0, f: () => { g.save(); g.translate(Math.round(mx), 0); g.scale(-1, 1); AA.macaLado(g, -20, 2, { pernas: 1, paciente: pac, soro: true }); g.restore(); } },
          pe(26, 4, 'socorrista', 'right', 0), pe(-26, 3, 'socorrista2', 'right', 0.3), pe(4, 10, 'enfermeiro', 'right', 0.6),
        ];
        lista.sort((a, b) => a.y - b.y).forEach((o) => o.f());
        c.escurece(1);
      },
      som(tl) { return { sirene: { vol: 0 }, motor: { vol: 0 }, musica: { vol: tl < 7.6 ? 0.7 : Math.max(0, 0.7 - (tl - 7.6) * 0.8), tensao: 0.4 } }; },
      eventos: (() => { const L = [{ em: 0.2, faz: () => Som.efeito('portaAuto') }, { em: 6.2, faz: () => Som.efeito('porta') }, { em: 7.7, faz: () => Som.efeito('acorde') }]; for (let k = 0; k < 12; k++) L.push({ em: 0.3 + k * 0.6, faz: () => Som.efeito('rodinhas') }); return L; })(),
    };

    const TOMADAS = [T1, T2, T3, T4, T6, T7, T8, T9];
    const DUR = 51.2;
    const EVENTOS = [];
    for (const tm of TOMADAS) for (const ev of tm.eventos || []) EVENTOS.push({ em: tm.de + ev.em, faz: ev.faz });
    const disparou = new Set();

    /* ---------------------------------------------------------------- O TEMPO */
    const debug = Bio.Cine.debug;
    function avanca(dt) {
      const t0 = ts; ts = Math.min(DUR, ts + dt);
      for (const ev of EVENTOS) if (!disparou.has(ev) && ev.em <= ts && ev.em >= t0 - 1e-6) { disparou.add(ev); try { ev.faz(); } catch (e) { console.warn('[Ambulância] evento', e); } }
      if (fechaDe < 0 && ts >= DUR - FECHA) fechaDe = DUR - FECHA;
      if (fechaDe >= 0 && (ts - fechaDe >= FECHA || ts >= DUR)) vai();
    }
    function pula(t) { ts = cl(t, 0, DUR - 0.001); for (const ev of EVENTOS) if (ev.em < ts) disparou.add(ev); else disparou.delete(ev); }
    // as tomadas ativas agora (a de baixo e, durante o dissolve, a que entra por cima)
    function ativas() {
      let atual = TOMADAS[0];
      for (const tm of TOMADAS) if (ts >= tm.de) atual = tm;
      const i = TOMADAS.indexOf(atual), ant = TOMADAS[i - 1];
      const mix = atual.entra && ant ? cl((ts - atual.de) / atual.entra, 0, 1) : 1;
      return mix < 1 ? { baixo: ant, cima: atual, mix } : { baixo: atual, cima: null, mix: 1 };
    }

    /* ---------------------------------------------------------------- O LAYOUT */
    function layout() {
      const W = Bio.W, H = Bio.H, top = Bio.ALT_BARRA + 3, P = prefs();
      const area = [0, top, W, H - top];
      // o zoom: perto (o maior inteiro que ainda mostra ~170 × 120 de mundo) e longe (um a menos)
      const zp = Math.max(1, Math.min(3, Math.floor(Math.min(area[2] / 190, area[3] / 150))));
      const reserva = (P.ui === 'g' ? 48 : 32) + (P.letra === 'g' ? 14 : 0) + 8;
      return { W, H, top, area, zp, zl: Math.max(1, zp - 1), P, reserva };
    }

    /* ---------------------------------------------------------------- DESENHAR UMA TOMADA */
    const CV = { mundo: [null, null], cena: [null, null] };
    function canvasDe(lista, i, w, h) {
      let c = lista[i];
      if (!c || c.width !== w || c.height !== h) { c = lista[i] = Bio.mk(w, h); }
      const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, w, h);
      return c;
    }
    function desenhaTomada(tm, L, slot) {
      const aw = L.area[2], ah = L.area[3], z = tm.zoom === 'close' ? (ah / (L.zp + 1) >= 84 ? L.zp + 1 : L.zp) : tm.zoom === 'perto' ? L.zp : L.zl;
      const VW = aw / z, VH = ah / z, tl = ts - tm.de;
      const c = { t: ts, tl, VW, VH, z };
      let [cx, cy] = tm.cam(tl, c);
      // a caixa de diálogo cobre a parte de baixo: a ação sobe para o meio do que sobra
      cy += L.reserva / (2 * z);
      // a câmera anda de 1 pixel da tela (1/z do mundo): o canvas do mundo começa no pixel inteiro e o resto vira deslocamento
      const vx = Math.round((cx - VW / 2) * z) / z, vy = Math.round((cy - VH / 2) * z) / z;
      const ix = Math.floor(vx), iy = Math.floor(vy), fx = vx - ix, fy = vy - iy;
      const mw = Math.ceil(VW) + 2, mh = Math.ceil(VH) + 2;
      const mc = canvasDe(CV.mundo, slot, mw, mh), g = mc.getContext('2d');
      g.fillStyle = '#07060a'; g.fillRect(0, 0, mw, mh);
      g.translate(-ix, -iy);
      const luzes = [], chaos = [];
      Object.assign(c, {
        g, vx, vy, ix, iy,
        tela(fn) { g.save(); g.translate(ix, iy); fn(g, mw, mh, ix, iy); g.restore(); },
        luz(x, y, cor, k, r) { if (k > 0) luzes.push([x, y, cor, k, r || 30]); },
        luzChao(x, y, rx, ry, cor, k) { if (k > 0) chaos.push([x, y, rx, ry, cor, k]); },
        escurece(v) { c._esc = v; },
      });
      tm.desenha(c);
      // o fim de tarde (escurece por multiplicação) e depois a luz do giroflex somando
      if (c._esc && c._esc < 1) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'multiply'; const v = Math.round(255 * c._esc); g.fillStyle = 'rgb(' + v + ',' + Math.round(v * 0.94) + ',' + Math.min(255, Math.round(v * 1.08)) + ')'; g.fillRect(0, 0, mw, mh); g.restore(); }
      for (const l of chaos) AA.luzChao(g, l[0], l[1], l[2], l[3], l[4], l[5]);
      for (const l of luzes) AA.halo(g, l[0], l[1], l[4], l[2], l[3]);
      // o mundo ampliado (inteiro) na cena
      const sc = canvasDe(CV.cena, slot, aw, ah), gs = sc.getContext('2d');
      gs.drawImage(mc, -Math.round(fx * z), -Math.round(fy * z), mw * z, mh * z);
      return sc;
    }

    /* ---------------------------------------------------------------- A CAIXA DE DIÁLOGO */
    // o tamanho da letra segue as Configurações: pequeno 1, médio 1 (2 se a tela for larga), grande +1
    function escTexto(L) {
      // (a tela do minigame já é ampliada pelo navegador: 1 = letra normal; 2 = letra grande)
      return L.P.letra === 'g' ? 2 : 1;
    }
    function caixaFala(g, L) {
      const f = (dados.falas || []).find((x) => ts >= x.de && ts < x.ate);
      if (!f) return;
      const esc = escTexto(L), escR = L.P.ui === 'g' ? 3 : 2, alto = L.P.contraste;
      const ret = 16 * escR, pad = L.P.ui === 'p' ? 3 : 4 + escR, W = L.W;
      const bx = 4, bw = W - 8, txW = bw - ret - pad * 3;
      const texto = (f.por && f.por[cen.id]) || f.texto, linhas = Bio.quebra(texto, txW, esc), lh = 11 * esc;
      const nomeH = 11 * Math.max(1, esc - (esc > 1 ? 1 : 0));
      const bh = Math.max(ret + pad * 2, nomeH + linhas.length * lh + pad * 2 + 2);
      const by = L.H - bh - 4;
      const ent = cl((ts - f.de) / 0.18, 0, 1), sai = cl((f.ate - ts) / 0.15, 0, 1), k = Math.min(ent, sai);
      const dy = Math.round((1 - EZ.sai(ent)) * 8);
      g.globalAlpha = k;
      // a caixa (moldura de pixel com sombra)
      R(g, bx + 2, by + 2 + dy, bw, bh, 'rgba(0,0,0,0.45)');
      R(g, bx, by + dy, bw, bh, alto ? '#ffffff' : K);
      R(g, bx + 1, by + 1 + dy, bw - 2, bh - 2, alto ? '#000000' : '#1d1a2e');
      R(g, bx + 1, by + 1 + dy, bw - 2, 1, alto ? '#000000' : '#3a3560');
      // o retrato (o rosto do boneco ampliado) com a moldura
      const rx = bx + pad, ry = by + pad + dy, Lr = RETRATO[f.quem] || AA.LOOKS.socorrista;
      R(g, rx - 1, ry - 1, ret + 2, ret + 2, alto ? '#ffffff' : '#5a5490');
      R(g, rx, ry, ret, ret, f.radio ? '#20304a' : '#2c2a48');
      Bio.Px.rosto(g, Lr, rx, ry + Math.round(escR / 2), escR, 'fala', ts);
      if (f.radio) { // o rádio na mão: o aparelho e as ondinhas
        R(g, rx + ret - 4 * escR, ry + ret - 7 * escR, 3 * escR, 6 * escR, '#1c1820'); R(g, rx + ret - 3 * escR, ry + ret - 9 * escR, escR, 2 * escR, '#1c1820');
        if (Math.floor(ts * 4) % 2) R(g, rx + ret - 4 * escR, ry + ret - 6 * escR, escR, escR, '#ff5a4a');
      }
      // o nome e o texto (letra por letra)
      const tx = rx + ret + pad, ty = by + pad + dy;
      const nome = (NOMES[f.quem] || '') + (f.radio ? ' (rádio)' : '');
      Bio.escreve(g, nome, tx, ty, alto ? '#ffff00' : '#ffd23a', { esc: Math.max(1, esc - (esc > 1 ? 1 : 0)) });
      let resta = Math.floor((ts - f.de) * 45);
      linhas.forEach((l, i) => {
        if (resta <= 0) return;
        const s = l.slice(0, resta); resta -= l.length;
        Bio.escreve(g, s, tx, ty + nomeH + 2 + i * lh, '#ffffff', { esc });
      });
      g.globalAlpha = 1;
    }

    /* ---------------------------------------------------------------- O BOTÃO PULAR */
    const pular = new Bio.Botao({
      rotulo: 'Pular cutscene', icone: 'play', cor: Bio.COR.creme, principal: true,
      r: () => { const w = Bio.larg('Pular cutscene', 1) + 22; return [Bio.W - w - 4, Bio.ALT_BARRA + 6, w, 16]; },
      acao: () => fechar(),
    });

    /* ---------------------------------------------------------------- A TELA (para o molde) */
    let ultimoSom = -1;
    const tela = {
      titulo: 'Emergência · a caminho do hospital',
      get botoes() { pular.visivel = fechaDe < 0; return [pular]; },
      entrar() { ts = 0; foi = false; fechaDe = -1; disparou.clear(); Som.liga(); },
      sair() { Som.desliga(); },
      update(dt) {
        // depois do Pular, o tempo segue só para as nuvens fecharem
        if (fechaDe >= 0) { ts = Math.min(DUR, ts + dt); if (ts - fechaDe >= FECHA || ts >= DUR) vai(); return; }
        if (debug.ligado && debug.pausa) return;
        avanca(dt * (debug.ligado ? debug.vel : 1));
      },
      tecla(ev) {
        const k = ev.key;
        if (k === 'd' || k === 'D') { debug.ligado = !debug.ligado; debug.pausa = false; return true; }
        if (!debug.ligado) return false;
        if (k === 'p' || k === 'P') { debug.pausa = !debug.pausa; return true; }
        if (k === 'ArrowRight') { debug.pausa = true; avanca(1 / 60); return true; }
        if (k === 'ArrowLeft') { debug.pausa = true; pula(ts - 1 / 60); return true; }
        if (k === '-') { debug.vel = Math.max(0.1, debug.vel / 2); return true; }
        if (k === '+' || k === '=') { debug.vel = Math.min(4, debug.vel * 2); return true; }
        return false;
      },
      draw(g) {
        const L = layout();
        R(g, 0, 0, L.W, L.H, '#07060a');
        const A = ativas();
        const sb = desenhaTomada(A.baixo, L, 0);
        g.drawImage(sb, L.area[0], L.area[1]);
        if (A.cima) {
          const sc = desenhaTomada(A.cima, L, 1), gs = sc.getContext('2d');
          gs.globalCompositeOperation = 'destination-in'; gs.fillStyle = padrao(gs, Math.round(A.mix * 16)); gs.fillRect(0, 0, sc.width, sc.height); gs.globalCompositeOperation = 'source-over';
          g.drawImage(sc, L.area[0], L.area[1]);
        }
        // o som acompanha a tomada que domina a tela
        if (ts !== ultimoSom) {
          ultimoSom = ts;
          const tm = A.cima && A.mix > 0.5 ? A.cima : A.baixo, s = tm.som ? tm.som(ts - tm.de) : {};
          Som.mix(Object.assign({ t: ts }, s));
        }
        // abre do preto e fecha no preto
        const ab = Math.max(0, 1 - ts / 0.4);
        if (ab > 0) { g.globalAlpha = ab; R(g, L.area[0], L.area[1], L.area[2], L.area[3], '#000'); g.globalAlpha = 1; }
        caixaFala(g, L);
        // as nuvens fechando (no fim do filme ou depois do Pular)
        if (fechaDe >= 0) { const k = cl((ts - fechaDe) / FECHA, 0, 1); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); AA.nuvensTela(g, Bio.W, Bio.H, k, ts); g.restore(); }
        if (debug.ligado) {
          const s = 't=' + ts.toFixed(2) + ' ' + (A.cima || A.baixo).id + ' x' + debug.vel + (debug.pausa ? ' PAUSA' : '');
          R(g, 2, Bio.ALT_BARRA + 6, Bio.larg(s, 1) + 6, 13, '#000'); Bio.escreve(g, s, 5, Bio.ALT_BARRA + 9, '#7CFF7C');
        }
      },
      _teste: { pula, get t() { return ts; }, tomada: () => { const A = ativas(); return (A.cima || A.baixo).id; }, DUR },
    };
    return tela;
  }

  Bio.AmbFilme = { filme };
  if (E) E.ambulancia = filme;
})();
