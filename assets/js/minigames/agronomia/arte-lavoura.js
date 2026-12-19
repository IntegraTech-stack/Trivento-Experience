/* Trivento Experience — AGRONOMIA · a LAVOURA vista de cima (DL.Agro.Lavoura): as 3 plantações em 3 estágios, o chão de
   cada uma, o trator pulverizador, os obstáculos, a colmeia, a biruta e as partículas. Mesmo pincel e mesma grade dos
   insetos (Vet.Tinta, 1 px de tela, luz de cima-esquerda, contorno colorido de 1 px).

   Cada plantação tem a SUA paleta e a sua luz, para ninguém confundir:
     soja   manhã fresca: verde-azulado, palhada clara sobre terra escura (plantio direto), flor roxinha
     milho  tarde dourada: verde-amarelado, folhas compridas em estrela, pendão cor de palha, terra ocre
     caupi  sertão: verde-oliva, terra vermelha, vagem comprida e flor lilás

     Lavoura.planta(cult, estagio, variante, molhada)   canvas 40 × 40 (centro no meio). estagio 0 muda · 1 crescendo · 2 adulta
     Lavoura.chao(cult)                                  ladrilho 32 × 32 que se repete
     Lavoura.trator(dir, roda, barra, o)                 canvas 96 × 96 (centro no meio). barra 0 fechada · 1 aberta
     Lavoura.obstaculo(tipo, f)                          pedra · poca (2 quadros) · toco · cerca_h · cerca_v · colmeia
     Lavoura.biruta(forca, f, lado)                      canvas 28 × 30. forca 0..3, f 0..3, lado 1 | -1
     Lavoura.particula(tipo, f)                          gota · nevoa (3) · arco · poeira (3) · brilho (2)
   Tudo guardado: cada quadro é pintado uma vez só. */
(function () {
  'use strict';
  const DL = window.DL, Agro = (DL.Agro = DL.Agro || {}), Tinta = DL.Vet.Tinta, F = Tinta.F;

  /* ================================================================ as paletas */
  const P = {
    soja: { folha: ['#245a35', '#3c8a45', '#68b852', '#b2e27c'], linha: '#163d24', flor: ['#6a3a9a', '#9a64d0', '#c8a0f0', '#f0e0ff'],
      chao: ['#3a281c', '#4e3624', '#644630'], palha: ['#a8874a', '#c8a868', '#e6cf96'] },
    milho: { folha: ['#4c6a1c', '#78a02a', '#a8c84a', '#e4ec8c'], linha: '#2c3e10', flor: ['#a8823a', '#d8b45a', '#f0d888', '#fff4c4'],
      chao: ['#6a4a26', '#86602f', '#a07a40'], palha: ['#b0904a', '#cdb06a', '#e8d498'] },
    caupi: { folha: ['#3a5420', '#5f8236', '#90b054', '#cde08c'], linha: '#22361a', flor: ['#8a5aa8', '#b88ad0', '#dcbcef', '#f8ecff'],
      vagem: ['#8a8a3a', '#c4c058', '#e4dc84', '#fff8c8'], chao: ['#7a3420', '#9a4428', '#b85a34'], palha: ['#c86a3c', '#e0885a', '#f0aa80'] },
    pedra: ['#454a55', '#6f7682', '#9ca3ae', '#d2d7dd'], pedraL: '#2a2d34', musgo: '#6a8a3a',
    agua: ['#2a5a8a', '#3d7ab8', '#69a8e0', '#bfe4ff'], aguaL: '#1c3c60',
    madeira: ['#5a361a', '#8a5428', '#b4783a', '#e0aa66'], madeiraL: '#3a2010', arame: '#9aa0a8',
    trator: ['#1d5860', '#2c868c', '#48b6b0', '#9ae8dc'], tratorL: '#10363c', pneu: ['#19171d', '#28262e', '#403d48', '#605c68'], pneuL: '#0c0a0f',
    tanque: ['#8e9aa6', '#c6d0d8', '#e8eef2', '#ffffff'], tanqueL: '#4e5a66', tampa: ['#a8760e', '#e0a41c', '#ffd04a', '#fff0a0'],
    barra: ['#5e5a40', '#9c9466', '#cbc28a', '#f0e8b4'], barraL: '#36321e', bico: '#26242c', bone: ['#8c7a52', '#c8b48a', '#e8dab8', '#fff8e6'],
    biruta: ['#c8401a', '#f06a2a', '#ff9a5a'], branco: ['#c8ccd0', '#eef0f2', '#ffffff'], poste: ['#5a5e66', '#8a8f98', '#b8bdc4'],
  };
  Agro.CORES_LAVOURA = P;

  /* ================================================================ guardar */
  const GUARDA = new Map();
  function guarda(k, fazer) { let c = GUARDA.get(k); if (!c) { c = fazer(); if (GUARDA.size > 700) GUARDA.delete(GUARDA.keys().next().value); GUARDA.set(k, c); } return c; }
  // sorteio fixo (a mesma variante sai sempre igual)
  const rnd = (s) => { let x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  // mistura uma cor (#rrggbb) em todos os pixels pintados (a lavoura molhada fica levemente azulada)
  function tinge(T, hex, k) {
    const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, px = T.px;
    for (let i = 0; i < px.length; i++) {
      const v = px[i]; if (!v) continue;
      const R = v & 255, G = (v >> 8) & 255, B = (v >> 16) & 255;
      px[i] = ((255 << 24) | (Math.round(B + (b - B) * k) << 16) | (Math.round(G + (g - G) * k) << 8) | Math.round(R + (r - R) * k)) >>> 0;
    }
  }
  // um pixel no lugar certo depois de pintar (a gotinha, a flor miúda)
  function px(T, x, y, c) { const [a, b] = T.onde(x, y); T.ponto(a, b, c); }

  /* ================================================================ as PLANTAS */
  // um folíolo oval: a base no ponto (x, y), apontando para o ângulo a
  function foliolo(T, x, y, a, comp, larg, rampa, ponta) {
    const cx = x + Math.cos(a) * comp * 0.5, cy = y + Math.sin(a) * comp * 0.5, r = comp * 0.5 + 1;
    const f = ponta ? F.une(0.8, F.el(cx - Math.cos(a) * comp * 0.08, cy - Math.sin(a) * comp * 0.08, comp * 0.44, larg * 0.5, a), F.el(cx + Math.cos(a) * comp * 0.22, cy + Math.sin(a) * comp * 0.22, comp * 0.3, larg * 0.3, a))
      : F.el(cx, cy, comp * 0.5, larg * 0.5, a);
    T.forma(f, [cx - r, cy - r, cx + r, cy + r], rampa, { R: larg * 0.55 });
  }
  // a folha de 3 folíolos (soja, caupi)
  function trifolio(T, x, y, a, comp, larg, rampa, ponta) {
    const bx = x + Math.cos(a) * 2.2, by = y + Math.sin(a) * 2.2;
    foliolo(T, bx, by, a - 0.85, comp * 0.86, larg, rampa, ponta);
    foliolo(T, bx, by, a + 0.85, comp * 0.86, larg, rampa, ponta);
    foliolo(T, bx, by, a, comp, larg, rampa, ponta);
  }
  function soja(T, est, v, C) {
    const n = [2, 4, 6][est], tam = [4.6, 6, 6.8][est], giro = rnd(v + 1) * 6.28;
    if (est === 0) { for (const s of [-1, 1]) T.el(s * 2.6, 0, 2.6, 1.9, C.folha, { R: 2 }); trifolio(T, 0, 0, giro, 4.2, 3.2, C.folha); return; }
    for (let i = 0; i < n; i++) { const a = giro + (i / n) * 6.28 + rnd(v * 7 + i) * 0.4, d = est === 2 ? 3.2 + (i % 2) * 2.4 : 2; trifolio(T, Math.cos(a) * d * 0.4, Math.sin(a) * d * 0.4, a, tam + (i % 2) * 0.8, tam * 0.66, C.folha); }
    // o miolo mais claro (o broto)
    T.el(0, 0, 1.6, 1.6, C.folha.slice(1).concat(['#e8ffc0']), { R: 1.6 });
  }
  function milho(T, est, v, C) {
    const n = [3, 6, 7][est], comp = [6, 12, 13.5][est], giro = rnd(v + 3) * 6.28;
    for (let i = 0; i < n; i++) {
      const a = giro + (i / n) * 6.28 + rnd(v * 5 + i) * 0.3, cv = (i % 2 ? 1 : -1) * 0.35, L = comp - (i % 3) * 1.2;
      const p1 = [Math.cos(a) * L * 0.45, Math.sin(a) * L * 0.45], p2 = [Math.cos(a + cv) * L, Math.sin(a + cv) * L];
      const f = F.fio([[0, 0], p1, p2], est ? 1.6 : 1.1, 0.45);
      T.forma(f, [-L - 2, -L - 2, L + 2, L + 2], C.folha, { R: 1.4 });
      // a nervura clara do meio da folha
      if (est) T.traco([p1, p2], 0.7, C.folha[3], { alfa: 0.55 });
    }
    T.el(0, 0, est ? 2.4 : 1.4, est ? 2.4 : 1.4, C.folha, { R: 2.4 });
    // o pendão (a flor do milho): raminhos cor de palha saindo do meio
    if (est === 2) for (let i = 0; i < 6; i++) { const a = giro + i * 1.05; T.traco([[0, 0], [Math.cos(a) * 4.2, Math.sin(a) * 4.2]], 1, C.flor[1]); }
    if (est === 2) T.el(0, 0, 1.4, 1.4, C.flor, { R: 1.4 });
  }
  function caupi(T, est, v, C) {
    const n = [2, 4, 5][est], tam = [5, 6.6, 7.2][est], giro = rnd(v + 5) * 6.28;
    // as vagens compridas (adulta), embaixo das folhas, saindo para fora
    if (est === 2) for (let i = 0; i < 3; i++) { const a = giro + 0.5 + i * 2.1, L = 14 + (i % 2) * 2; T.forma(F.fio([[Math.cos(a) * 3, Math.sin(a) * 3], [Math.cos(a + 0.15) * L * 0.6, Math.sin(a + 0.15) * L * 0.6], [Math.cos(a + 0.1) * L, Math.sin(a + 0.1) * L]], 1.3, 0.7), [-L - 2, -L - 2, L + 2, L + 2], C.vagem, { R: 1 }); }
    if (est === 0) { for (const s of [-1, 1]) foliolo(T, 0, 0, giro + s * 0.75, 5.4, 3.4, C.folha, true); return; }
    for (let i = 0; i < n; i++) { const a = giro + (i / n) * 6.28 + rnd(v * 3 + i) * 0.35; trifolio(T, Math.cos(a) * 1.2, Math.sin(a) * 1.2, a, tam, tam * 0.5, C.folha, true); }
    T.el(0, 0, 1.5, 1.5, C.folha.slice(1).concat(['#f0ffc8']), { R: 1.5 });
  }
  const PLANTA = { soja, milho, caupi };
  // as florzinhas (soja roxa, caupi lilás) depois do contorno: pixels exatos
  function flores(T, cult, v) {
    if (cult === 'milho') return;
    const C = P[cult], k = cult === 'soja' ? 4 : 3;
    for (let i = 0; i < k; i++) {
      const a = rnd(v * 11 + i) * 6.28, d = 3 + rnd(v * 13 + i) * 5, x = Math.round(Math.cos(a) * d), y = Math.round(Math.sin(a) * d);
      px(T, x, y, C.flor[1]); px(T, x + 1, y, C.flor[2]); px(T, x, y + 1, C.flor[0]); px(T, x + 1, y + 1, C.flor[1]); px(T, x, y - 1, C.flor[3]);
    }
  }
  function planta(cult, est, v, molhada) {
    est = Math.max(0, Math.min(2, est | 0)); v = (v | 0) % 4;
    return guarda('p|' + cult + est + v + (molhada ? 1 : 0), () => {
      const T = new Tinta(40, 40), C = P[cult];
      T.em(20, 20, 0, 1, 1, () => PLANTA[cult](T, est, v, C));
      T.contorno(C.linha);
      if (est === 2) T.em(20, 20, 0, 1, 1, () => flores(T, cult, v));
      if (molhada) {
        tinge(T, '#3f8fd8', 0.26);
        // as gotinhas brilhando nas folhas (sempre nos mesmos lugares)
        for (let i = 0; i < 11; i++) { const x = 10 + Math.floor(rnd(v * 17 + i + cult.length) * 20), y = 10 + Math.floor(rnd(v * 19 + i * 3) * 20), k = y * 40 + x; if (T.px[k] && T.px[k] !== Tinta.cor(C.linha)) { T.ponto(x, y, '#eaf8ff'); if (T.px[k + 1]) T.ponto(x + 1, y, '#9fd4ff'); } }
      }
      return T.canvas();
    });
  }

  /* ================================================================ o CHÃO (ladrilho que se repete) */
  function chao(cult) {
    return guarda('c|' + cult, () => {
      const T = new Tinta(32, 32), C = P[cult];
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        const r = rnd(x * 31 + y * 57 + cult.length), c = r < 0.18 ? C.chao[0] : r > 0.86 ? C.chao[2] : C.chao[1];
        T.ponto(x, y, c);
      }
      // os torrões (milho, caupi) ou a palhada (soja: plantio direto), em traços de 1 px sem ruído solto
      for (let i = 0; i < 9; i++) {
        const x = Math.floor(rnd(i * 7 + 3) * 30), y = Math.floor(rnd(i * 13 + 1) * 30), c = C.palha[i % 3];
        if (cult === 'soja') { const d = i % 2 ? [1, 0] : [1, 1]; for (let k = 0; k < 4; k++) T.ponto((x + d[0] * k) % 32, (y + d[1] * k) % 32, c); }
        else { T.ponto(x, y, C.chao[2]); T.ponto(x + 1, y, C.chao[2]); T.ponto(x, y + 1, C.chao[0]); T.ponto(x + 1, y + 1, C.chao[0]); if (cult === 'caupi' && i % 3 === 0) T.ponto(x + 2, y, '#d8c8b0'); }
      }
      return T.canvas();
    });
  }

  /* ================================================================ o TRATOR pulverizador (de cima, de frente para a direita) */
  const BARRA = 30;   // a barra aberta vai de -30 a +30 (a faixa pintada tem 61 px)
  function trator(dir, roda, barra, o) {
    o = o || {};
    return guarda('t|' + (dir & 15) + '|' + (roda & 3) + '|' + (barra ? 1 : 0) + '|' + (o.cor || ''), () => {
      const T = new Tinta(96, 96), cor = P.trator;
      T._fios = [];
      T.em(48, 48, (dir & 15) * (Math.PI / 8), 1, 1, () => {
        // a barra de pulverização atrás (aberta: atravessa; fechada: dobrada do lado do tanque)
        if (barra) {
          T.forma(F.tubo(-21, -BARRA, -21, BARRA, 1.1, 1.1), [-23, -BARRA - 2, -19, BARRA + 2], P.barra, { R: 1.4 });
          for (const s of [-1, 1]) T.forma(F.tubo(-21, s * 3, -15, s * 12, 0.7, 0.7), [-23, -14, -13, 14], P.barra, { R: 1 });
        } else for (const s of [-1, 1]) T.forma(F.tubo(-23, s * 8.5, -4, s * 8.5, 1.1, 1.1), [-25, -11, -2, 11], P.barra, { R: 1.4 });
        // o tanque branco com a tampa amarela
        T.forma(F.une(1.5, F.el(-15, 0, 6, 6.6), F.el(-11, 0, 4, 5)), [-22, -8, -6, 8], P.tanque, { R: 6 });
        T.el(-15.5, 0, 2, 2, P.tampa, { R: 2 });
        // as rodas: atrás grandes, na frente pequenas, com as garras do pneu andando
        const pneu = (x, y, c, l) => T.forma(F.tubo(x - c / 2 + l / 2, y, x + c / 2 - l / 2, y, l / 2, l / 2), [x - c / 2 - 1, y - l / 2 - 1, x + c / 2 + 1, y + l / 2 + 1], P.pneu, { R: l / 2 });
        for (const s of [-1, 1]) { pneu(-5, s * 9.5, 13, 5); pneu(12, s * 7.5, 7, 3.4); }
        // o capô comprido e a grade
        T.forma(F.une(1.6, F.el(8, 0, 9.5, 4.2), F.el(-1, 0, 5, 5.5)), [-7, -7, 19, 7], cor, { R: 4.4 });
        T.traco([[16.6, -2.2], [16.6, 2.2]], 1, cor[0]);
        // os para-lamas em cima das rodas de trás
        for (const s of [-1, 1]) T.forma(F.el(-5, s * 8.4, 6.8, 2.6), [-12, s * 8.4 - 3.5, 2, s * 8.4 + 3.5], cor, { R: 2.4 });
        // o escapamento e o tratorista com o boné árabe (o EPI aparece até no trator)
        T.el(5, -3.2, 1, 1, P.pneu, { R: 1 });
        T.forma(F.une(1.2, F.el(-4, 0, 3.3, 3.5), F.el(-6.4, 0, 2.2, 3.6)), [-9.5, -4.5, -0.5, 4.5], P.bone, { R: 3.4 });
        // os bicos na barra (fios de 1 px depois do contorno) e as garras dos pneus
        if (barra) for (let y = -BARRA + 2; y <= BARRA - 2; y += 5) T._fios.push(T.onde(-22.4, y));
        for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const x = -10 + ((k * 4 + (roda & 3)) % 12); T._fios.push(T.onde(x, s * 11.2), T.onde(x + 6, s * 11.2), T.onde(x - 6, s * 11.2)); }
      });
      T.contorno(P.tratorL);
      const nb = barra ? Math.floor((BARRA * 2 - 4) / 5) + 1 : 0;
      const escuro = (x, y) => { const v = T.px[Math.round(y) * T.w + Math.round(x)]; return v && (v & 255) + ((v >> 8) & 255) + ((v >> 16) & 255) < 160; };
      T._fios.forEach(([x, y], i) => { if (i < nb) T.ponto(x, y, P.bico); else if (escuro(x, y)) T.ponto(x, y, P.pneu[3]); });
      return T.canvas();
    });
  }

  /* ================================================================ os OBSTÁCULOS */
  function obstaculo(tipo, f) {
    f = (f | 0) % 2;
    return guarda('o|' + tipo + f, () => {
      const T = new Tinta(32, 32);
      T.em(16, 16, 0, 1, 1, () => {
        if (tipo === 'pedra') {
          T.forma(F.une(2, F.el(-1, 1, 7, 5.2), F.el(3, -1.5, 4.4, 3.8), F.el(-4.5, -1, 3.4, 3)), [-9, -7, 9, 7], P.pedra, { R: 4.5 });
        } else if (tipo === 'poca') {
          T.forma(F.une(3, F.el(-2, 0, 9, 4.6), F.el(4, 1, 6, 3.6)), [-12, -6, 11, 6], P.agua[1]);
          T.forma(F.une(3, F.el(-2, -0.6, 7.6, 3.4), F.el(4, 0.4, 4.8, 2.6)), [-11, -5, 10, 5], P.agua[2]);
        } else if (tipo === 'toco') {
          T.el(0, 0, 5.4, 5, P.madeira, { R: 5 });
        } else if (tipo === 'colmeia') {
          // a caixa de madeira vista de cima: tampa com ripas e a alça
          T.forma((x, y) => Math.max(Math.abs(x) - 7.6, Math.abs(y) - 6), [-9, -8, 9, 8], ['#b8862a', '#e0b04a', '#f6d478', '#fff0b8'], { R: 3 });
        }
      });
      if (tipo === 'colmeia') T.contorno('#6a4410'); else if (tipo === 'pedra') T.contorno(P.pedraL); else if (tipo === 'toco') T.contorno(P.madeiraL); else T.contorno(P.aguaL);
      // os detalhes em pixel exato
      const pp = (x, y, c) => T.ponto(16 + x, 16 + y, c);
      if (tipo === 'pedra') { pp(-3, -3, P.pedra[3]); pp(-2, -3, P.pedra[3]); pp(2, 2, P.musgo); pp(3, 2, P.musgo); pp(3, 3, '#4f6a2a'); pp(-5, 2, P.pedra[0]); }
      if (tipo === 'poca') { const dx = f ? 1 : 0; for (let i = -3; i <= 0; i++) pp(i - 2 + dx, -2, P.agua[3]); pp(4 - dx, 1, P.agua[3]); pp(5 - dx, 1, P.agua[3]); pp(-6 + dx, 2, P.agua[0]); }
      if (tipo === 'toco') { for (const [r, c] of [[3, P.madeira[2]], [1.5, P.madeira[1]]]) for (let a = 0; a < 6.28; a += 0.35) pp(Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r * 0.9), c); pp(0, 0, P.madeira[0]); }
      if (tipo === 'colmeia') { for (const y of [-2, 2]) for (let x = -6; x <= 6; x++) pp(x, y, '#a8761e'); for (let x = -2; x <= 2; x++) { pp(x, -5, '#5a3a10'); pp(x, -4, '#fff0b8'); } for (let y = 3; y <= 5; y++) pp(-8, y, '#2a1a10'); }
      return T.canvas();
    });
  }
  // a cerca: um lance de 32 px (postes e dois fios de arame), em pé (_v) ou deitado (_h)
  function cerca(vertical) {
    return guarda('cerca|' + (vertical ? 1 : 0), () => {
      const T = new Tinta(vertical ? 10 : 32, vertical ? 32 : 10);
      const poste = (x, y) => T.el(x, y, 2.2, 2.2, P.madeira, { R: 2.2 });
      if (vertical) { poste(5, 3); poste(5, 19); } else { poste(3, 5); poste(19, 5); }
      T.contorno(P.madeiraL);
      for (let k = 0; k < 32; k++) for (const d of [-2, 2]) { const x = vertical ? 5 + d : k, y = vertical ? k : 5 + d; if (!T.px[y * T.w + x]) T.ponto(x, y, P.arame); }
      return T.canvas();
    });
  }

  /* ================================================================ a BIRUTA (de lado, num poste) */
  function biruta(forca, f, lado) {
    forca = Math.max(0, Math.min(3, forca | 0)); f = (f | 0) % 4; lado = lado < 0 ? -1 : 1;
    return guarda('b|' + forca + f + lado, () => {
      const T = new Tinta(28, 30), x0 = lado > 0 ? 6 : 21;
      // o poste
      T.forma(F.tubo(x0, 6, x0, 29, 0.9, 0.9), [x0 - 2, 4, x0 + 2, 30], P.poste, { R: 1 });
      // o cone listrado: cai sem vento, estica com vento forte, ondula
      const queda = [1.25, 0.75, 0.35, 0.05][forca], onda = [0, 0.6, 1, 1.2][forca] * Math.sin(f * 1.57), comp = [9, 13, 16, 18][forca];
      const pts = []; for (let i = 0; i <= 4; i++) { const k = i / 4, a = queda * k + onda * k * 0.3 * (i % 2 ? 1 : -1); pts.push([x0 + lado * Math.cos(a) * comp * k, 7 + Math.sin(a) * comp * k]); }
      for (let i = 0; i < 4; i++) T.forma(F.tubo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 2.6 - i * 0.45, 2.6 - (i + 1) * 0.45), [0, 0, 28, 30], i % 2 ? P.branco : P.biruta, { R: 2 });
      T.contorno('#3a2a2a');
      return T.canvas();
    });
  }

  /* ================================================================ as PARTÍCULAS (em pixel, transparência por xadrez) */
  function particula(tipo, f) {
    f = f | 0;
    return guarda('x|' + tipo + f, () => {
      const c = document.createElement('canvas'); c.width = c.height = 9; const g = c.getContext('2d');
      const p = (x, y, cor) => { g.fillStyle = cor; g.fillRect(x, y, 1, 1); };
      if (tipo === 'gota') { p(4, 3, '#e8f6ff'); p(4, 4, '#8cc8f4'); if (f % 2) p(4, 5, '#5a9ad8'); }
      if (tipo === 'brilho') { const k = f % 2 ? 1 : 2; p(4, 4, '#ffffff'); for (let i = 1; i <= k; i++) { p(4 - i, 4, '#e8f6ff'); p(4 + i, 4, '#e8f6ff'); p(4, 4 - i, '#e8f6ff'); p(4, 4 + i, '#e8f6ff'); } }
      if (tipo === 'nevoa' || tipo === 'poeira') {
        const r = [1.6, 2.6, 3.6][f % 3], cor = tipo === 'nevoa' ? ['#dff2ff', '#b8dcf4'] : ['#e4d2a8', '#c4ab78'];
        for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) { const d = Math.hypot(x - 4, y - 4); if (d <= r && ((x + y) % 2 === 0 || d < r * 0.5)) p(x, y, d < r * 0.55 ? cor[0] : cor[1]); }
      }
      if (tipo === 'arco') { const C = ['#ff6a5a', '#ffd04a', '#6ad86a', '#5aa8ff']; C.forEach((cor, i) => { for (let x = -3 + i; x <= 3 - i; x++) { const y = Math.round(5 - Math.sqrt(Math.max(0, 16 - i * 4 - x * x)) * 0.7) + i; p(4 + x, y, cor); } }); }
      return c;
    });
  }

  Agro.Lavoura = { planta, chao, trator, obstaculo, cerca, biruta, particula, BARRA, PALETA: P, solta: () => GUARDA.clear() };
})();
