/* Trivento Experience — AGRONOMIA · os OBJETOS (DL.Agro.Objetos): as 6 peças de EPI (soltas, para arrastar, e vestidas
   no boneco padrão do jogo), a proveta, o tanque de mistura e as 3 embalagens fictícias. Mesma grade de 1 px.

     Objetos.peca(nome)                    canvas 28 × 28 da peça solta (macacao, luvas, botas, respirador, viseira, bone)
     Objetos.boneco(g, look, x, y, epi, o) o boneco padrão (Px.boneco, pés em x, y) com as peças vestidas por cima, pixel a pixel
     Objetos.proveta(g, x, y, nivel, o)    a proveta de 60 px (x, y = o pé). nivel 0..1; o: { cor, zona: [a, b], derrama }
     Objetos.tanque(g, x, y, agua, o)      o tanque de mistura 56 × 48 (x, y = o pé). o: { produto 0..1, cor, mexe, espuma }
     Objetos.embalagem(tipo, o)            canvas 40 × 44: 'galao' · 'frasco' · 'bombona'. o: { cor, faixa }
   Produtos e rótulos são FICTÍCIOS (sem marca, sem dose real). */
(function () {
  'use strict';
  const DL = window.DL, Agro = (DL.Agro = DL.Agro || {}), Tinta = DL.Vet.Tinta, F = Tinta.F;

  const P = {
    macacao: ['#8ea0aa', '#cfdbe0', '#eef4f6', '#ffffff'], macacaoL: '#4e606a', ziper: '#9fb0b8',
    luva: ['#1c6e44', '#2f9c62', '#5cc88a', '#aef0c8'], luvaL: '#0f4029',
    bota: ['#5e7a8a', '#8eacbc', '#bcd4e0', '#e8f4fa'], botaL: '#2e4450', sola: '#2c3036',
    mascara: ['#33383f', '#525a64', '#7c8692', '#b6c0ca'], mascaraL: '#1c1f24', filtro: ['#8a6a12', '#c89a22', '#eec450', '#fff0a8'],
    visor: ['#7ab8d8', '#bfe4f6', '#e4f6ff', '#ffffff'], visorL: '#3e6a84', faixa: ['#2a2e36', '#454a54', '#6a707a', '#9aa0aa'],
    bone: ['#8a7650', '#c8b48a', '#e8dab8', '#fff8e6'], boneL: '#56482c',
    vidro: '#d8eef8', vidroE: '#9cc4d8', vidroL: '#4a6a7c', marca: '#4a6a7c', zona: '#4fd07a', zonaE: '#1f8a4a',
    tanque: ['#9aa6b0', '#d0d8de', '#eef2f4', '#ffffff'], tanqueL: '#56626e', agua: ['#3d7ab8', '#69a8e0', '#a8d4f4'], tampa: ['#a8760e', '#e0a41c', '#ffd04a', '#fff0a0'],
  };
  Agro.CORES_OBJETOS = P;
  const GUARDA = new Map();
  function guarda(k, fazer) { let c = GUARDA.get(k); if (!c) { c = fazer(); GUARDA.set(k, c); } return c; }
  const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };

  /* ================================================================ as PEÇAS soltas (de frente) */
  const PECAS = ['macacao', 'luvas', 'botas', 'respirador', 'viseira', 'bone'];
  const NOME = { macacao: 'Macacão', luvas: 'Luvas', botas: 'Botas', respirador: 'Respirador', viseira: 'Viseira', bone: 'Boné árabe' };
  function peca(nome) {
    return guarda('peca|' + nome, () => {
      const T = new Tinta(28, 28); let linha = '#333';
      T.em(14, 14, 0, 1, 1, () => {
        if (nome === 'macacao') {
          linha = P.macacaoL;
          // o macacão inteiro: tronco, mangas abertas e as duas pernas
          const corpo = F.une(1.2, F.el(0, -4, 5.6, 6), F.tubo(-3, 1, -3.4, 11, 2.6, 2.4), F.tubo(3, 1, 3.4, 11, 2.6, 2.4), F.tubo(-4.5, -8, -10, -1, 2.2, 2), F.tubo(4.5, -8, 10, -1, 2.2, 2));
          T.forma(corpo, [-13, -12, 13, 14], P.macacao, { R: 4 });
          T.forma(F.el(0, -10, 3, 1.6), [-4, -12, 4, -8], P.macacao, { R: 1.6 });
        } else if (nome === 'luvas') {
          linha = P.luvaL;
          for (const s of [-1, 1]) {
            T.em(s * 5.5, 1, s * 0.18, 1, 1, () => {
              T.forma(F.une(1, F.el(0, 0, 3.8, 4.6), F.tubo(0, 3, 0, 8, 2.8, 3.2)), [-5, -6, 5, 12], P.luva, { R: 3.4 });
              for (const d of [-2.4, -0.8, 0.8, 2.4]) T.forma(F.tubo(d, -3, d * 1.1, -7.5 + Math.abs(d) * 0.6, 0.9, 0.9), [-5, -10, 5, -1], P.luva, { R: 1 });
              T.forma(F.tubo(s * 3.4, 0, s * 5.6, -3, 1, 1), [-7, -5, 7, 2], P.luva, { R: 1 });
            });
          }
        } else if (nome === 'botas') {
          linha = P.botaL;
          for (const s of [-1, 1]) T.forma(F.une(1.4, F.tubo(s * 4.6, -9, s * 4.6, 5, 2.9, 3), F.el(s * 4.6 + 2.2, 7, 4.6, 2.6)), [-12, -12, 12, 11], P.bota, { R: 3 });
        } else if (nome === 'respirador') {
          linha = P.mascaraL;
          T.forma(F.une(1.5, F.el(0, 0, 5.4, 5.6), F.el(0, 4, 3.6, 3)), [-7, -7, 7, 9], P.mascara, { R: 4.4 });
          for (const s of [-1, 1]) T.el(s * 6.2, 2, 3.2, 3.4, P.filtro, { R: 3 });
          // as tiras elásticas
          T.forma(F.tubo(-3, -4.6, 3, -4.6, 0.8, 0.8), [-5, -7, 5, -2], P.faixa, { R: 1 });
        } else if (nome === 'viseira') {
          linha = P.visorL;
          // o visor transparente (em xadrez para o fundo aparecer) e a faixa da cabeça
          T.forma(F.une(1, F.el(0, 2, 8, 8.4), F.tubo(-7, -4, 7, -4, 1.6, 1.6)), [-10, -7, 10, 11], P.visor, { R: 5, alfa: 0.62 });
          T.forma(F.tubo(-8, -6, 8, -6, 1.5, 1.5), [-10, -8, 10, -4], P.faixa, { R: 1.5 });
        } else if (nome === 'bone') {
          linha = P.boneL;
          // a copa, a aba para a frente e a capa da nuca caindo dos lados
          T.forma(F.une(1.2, F.el(0, -3, 6.4, 4.6), F.el(0, -0.6, 7.2, 2)), [-9, -9, 9, 3], P.bone, { R: 4 });
          T.forma(F.el(3.6, 1, 6, 1.6), [-3, -1, 11, 3], P.bone, { R: 1.6 });
          for (const s of [-1, 1]) T.forma(F.tubo(s * 6, 1, s * 6.6, 9, 1.8, 2.4), [-10, -1, 10, 12], P.bone, { R: 2 });
        }
      });
      T.contorno(linha);
      // os detalhes de 1 px
      const pp = (x, y, c) => T.ponto(14 + x, 14 + y, c);
      if (nome === 'macacao') { for (let y = -8; y <= 1; y++) pp(0, y, P.ziper); pp(-3, -2, P.macacao[0]); pp(3, -2, P.macacao[0]); }
      if (nome === 'botas') for (const s of [-1, 1]) for (let x = -2; x <= 6; x++) pp(s * 4.6 + x - (s < 0 ? 0 : 0), 9, P.sola);
      if (nome === 'respirador') { pp(-1, 1, P.mascara[0]); pp(1, 1, P.mascara[0]); pp(0, 2, P.mascara[0]); for (const s of [-1, 1]) pp(s * 6, 2, P.filtro[0]); }
      if (nome === 'viseira') for (let y = -2; y <= 5; y++) pp(-5, y, '#ffffff');
      return T.canvas();
    });
  }

  /* ================================================================ o BONECO vestido (o boneco padrão do jogo, 22 × 31)
     O quadro de frente: cabelo da linha 4 à 9, rosto de 9 a 15 (olhos na 11, boca na 14), tronco de 16 a 23 (braços nas
     colunas 5–6 e 15–16, mãos na linha 22), pernas de 24 a 26, sapato na 27 e sola na 28. Cada peça é desenhada por cima,
     pixel a pixel, nas cores das peças soltas. */
  const VESTE = new Map();
  function vestido(L, epi) {
    const k = (epi.macacao ? 1 : 0) + '' + (epi.botas ? 1 : 0);
    let m = VESTE.get(L); if (!m) { m = new Map(); VESTE.set(L, m); }
    let v = m.get(k);
    if (!v) {
      v = Object.assign({}, L);
      if (epi.macacao) { v.shirt = P.macacao[2]; v.pants = P.macacao[2]; v.outerwear = undefined; v.topStyle = undefined; v.bottomStyle = undefined; v.shirtAccent = undefined; v.badge = undefined; v.lanyard = undefined; }
      if (epi.botas) v.shoes = P.bota[2];
      m.set(k, v);
    }
    return v;
  }
  function boneco(g, L, x, y, epi, o) {
    o = o || {}; epi = epi || {};
    const Px = DL.Bio && DL.Bio.Px; if (!Px || !Px.boneco) return null;
    const look = L || (DL.meuLook && DL.meuLook()) || (DL.LOOKS && DL.LOOKS.player) || { skin: '#f2c8a0', hair: '#2a1c16', hairStyle: 'short', shirt: '#7c3aed', pants: '#232a36', shoes: '#eceff3' };
    Px.boneco(g, vestido(look, epi), x, y, { dir: 'down', estado: o.estado || 'parado', t: o.t || 0, sombra: o.sombra });
    // (o boneco é desenhado com o pé na linha 29 do quadro, centrado em x)
    const bx = Math.round(x - 11), by = Math.round(y - 29) + (o.estado === 'comemora' ? -Math.round(Math.abs(Math.sin((o.t || 0) * 8)) * 2) : 0);
    const q = (px, py, w, h, c) => R(g, bx + px, by + py, w, h, c);
    if (epi.macacao) { for (let yy = 17; yy <= 22; yy++) q(10, yy, 1, 1, P.ziper); q(9, 16, 4, 1, P.macacao[1]); q(5, 21, 2, 1, P.macacao[1]); q(15, 21, 2, 1, P.macacao[1]); }
    if (epi.botas) { q(8, 25, 2, 3, P.bota[1]); q(11, 25, 3, 3, P.bota[1]); q(8, 25, 2, 1, P.bota[3]); q(11, 25, 3, 1, P.bota[3]); q(8, 27, 2, 1, P.bota[0]); q(11, 27, 3, 1, P.bota[0]); q(8, 28, 6, 1, P.sola); }
    if (epi.luvas) for (const cx of [5, 15]) { q(cx, 21, 2, 1, P.luva[3]); q(cx, 22, 2, 1, P.luva[2]); q(cx, 23, 2, 1, P.luva[1]); }
    if (epi.respirador) {
      q(8, 13, 6, 3, P.mascara[1]); q(9, 13, 4, 1, P.mascara[2]); q(10, 15, 2, 1, P.mascara[0]);
      q(6, 13, 2, 2, P.filtro[1]); q(14, 13, 2, 2, P.filtro[1]); q(6, 13, 1, 1, P.filtro[3]); q(14, 13, 1, 1, P.filtro[3]);
      q(5, 12, 1, 1, P.faixa[1]); q(16, 12, 1, 1, P.faixa[1]);
    }
    if (epi.viseira) {
      // o visor clareia o rosto em xadrez (dá para ver a pessoa por trás) e tem um reflexo
      q(6, 9, 10, 7, 'rgba(190,232,255,0.38)'); q(15, 9, 1, 7, 'rgba(120,180,214,0.6)');
      q(5, 8, 12, 1, P.faixa[1]); q(6, 16, 10, 1, P.visor[1]); q(7, 10, 1, 3, '#ffffff');
    }
    if (epi.bone) {
      q(6, 4, 10, 4, P.bone[1]); q(7, 4, 6, 1, P.bone[3]); q(6, 7, 10, 1, P.bone[0]); q(5, 8, 12, 1, P.bone[2]);
      // a capa da nuca caindo dos dois lados do rosto
      q(4, 8, 2, 8, P.bone[1]); q(16, 8, 2, 8, P.bone[1]); q(4, 15, 2, 1, P.bone[0]); q(16, 15, 2, 1, P.bone[0]); q(4, 8, 1, 8, P.boneL); q(17, 8, 1, 8, P.boneL);
    }
    return [bx, by];
  }

  /* ================================================================ a PROVETA (de lado, 14 × 60) */
  function proveta(g, x, y, nivel, o) {
    o = o || {};
    const w = 14, h = 56, x0 = Math.round(x - w / 2), y0 = Math.round(y - h - 4), cor = o.cor || '#e0a41c';
    // o pé
    R(g, x0 - 4, y - 4, w + 8, 4, P.vidroL); R(g, x0 - 3, y - 4, w + 6, 1, P.vidroE);
    // o tubo de vidro
    R(g, x0, y0, w, h, P.vidroL); R(g, x0 + 1, y0, w - 2, h - 1, P.vidro); R(g, x0 + w - 3, y0, 2, h - 1, P.vidroE);
    R(g, x0 - 1, y0, w + 2, 1, P.vidroL); R(g, x0 + w, y0 - 1, 3, 1, P.vidroL);   // a boca e o biquinho
    // a zona verde do rótulo
    if (o.zona) { const a = Math.round(y0 + h - 1 - o.zona[1] * (h - 2)), b = Math.round(y0 + h - 1 - o.zona[0] * (h - 2)); R(g, x0 + 1, a, w - 2, b - a, P.zona); R(g, x0 + 1, a, w - 2, 1, P.zonaE); R(g, x0 + 1, b, w - 2, 1, P.zonaE); }
    // o líquido (com o menisco claro em cima)
    const lv = Math.round(Math.max(0, Math.min(1, nivel)) * (h - 2));
    if (lv > 0) { R(g, x0 + 1, y0 + h - 1 - lv, w - 2, lv, cor); R(g, x0 + 1, y0 + h - 1 - lv, w - 2, 1, '#ffffff'); R(g, x0 + w - 3, y0 + h - 1 - lv, 2, lv, 'rgba(255,255,255,0.35)'); }
    // a zona verde continua visível por cima do líquido: as duas bordas atravessam o vidro e uma régua verde fica do lado de fora
    if (o.zona) { const a = Math.round(y0 + h - 1 - o.zona[1] * (h - 2)), b = Math.round(y0 + h - 1 - o.zona[0] * (h - 2)); R(g, x0 + 1, a, w - 2, 1, P.zonaE); R(g, x0 + 1, b, w - 2, 1, P.zonaE); R(g, x0 - 4, a, 3, b - a + 1, P.zonaE); R(g, x0 - 3, a + 1, 1, b - a - 1, P.zona); }
    // as marcas: grandes a cada 10, pequenas a cada 5
    for (let k = 1; k < 10; k++) { const yy = Math.round(y0 + h - 1 - (k / 10) * (h - 2)); R(g, x0 + 1, yy, k % 2 ? 3 : 5, 1, P.marca); }
    R(g, x0 + 2, y0 + 3, 1, h - 8, 'rgba(255,255,255,0.8)');
    // derramou: a poça na mesa
    if (o.derrama) { const d = Math.min(1, o.derrama); R(g, x0 + w, y - 1, Math.round(4 + d * 14), 1, cor); R(g, x0 + w + 2, y - 2, Math.round(2 + d * 8), 1, cor); }
  }

  /* ================================================================ o TANQUE de mistura (de lado, 56 × 48) */
  function tanque(g, x, y, agua, o) {
    o = o || {};
    const k = 'tq', w = 56, h = 44, x0 = Math.round(x - w / 2), y0 = Math.round(y - h);
    const casco = guarda(k, () => {
      const T = new Tinta(w + 2, h + 2);
      T.forma((px, py) => { const dx = Math.max(Math.abs(px - (w / 2 + 1)) - (w / 2 - 7), 0), dy = Math.max(Math.abs(py - (h / 2 + 1)) - (h / 2 - 7), 0); return Math.hypot(dx, dy) - 6; }, [0, 0, w + 2, h + 2], P.tanque, { R: 8 });
      T.contorno(P.tanqueL);
      return T.canvas();
    });
    g.drawImage(casco, x0 - 1, y0 - 1);
    // o visor de nível (a janelinha que mostra a água por dentro)
    const vx = x0 + 6, vw = w - 12, vy = y0 + 8, vh = h - 14;
    R(g, vx - 1, vy - 1, vw + 2, vh + 2, P.tanqueL); R(g, vx, vy, vw, vh, '#eaf2f6');
    const nv = Math.round(Math.max(0, Math.min(1, agua)) * vh);
    if (nv > 0) {
      const cor = o.produto ? o.cor || '#a8d050' : P.agua[1];
      R(g, vx, vy + vh - nv, vw, nv, cor); R(g, vx, vy + vh - nv, vw, 1, '#ffffff');
      // mexendo: o redemoinho em 2 tons
      if (o.mexe) for (let i = 0; i < 6; i++) { const a = o.mexe * 6 + i * 1.05, rx = Math.round(vx + vw / 2 + Math.cos(a) * vw * 0.3), ry = Math.round(vy + vh - nv / 2 + Math.sin(a) * nv * 0.25); if (ry > vy + vh - nv) R(g, rx, ry, 2, 1, 'rgba(255,255,255,0.6)'); }
      // espuma: bolhas brancas em cima
      if (o.espuma) for (let i = 0; i < Math.round(o.espuma * 10); i++) R(g, vx + 2 + ((i * 7) % (vw - 4)), vy + vh - nv - 1 - (i % 3), 2, 2, '#ffffff');
    }
    for (let k2 = 1; k2 < 4; k2++) R(g, vx, Math.round(vy + vh - (k2 / 4) * vh), 3, 1, P.tanqueL);
    // a tampa amarela em cima
    R(g, x0 + w / 2 - 6, y0 - 4, 12, 4, P.tampa[1]); R(g, x0 + w / 2 - 6, y0 - 4, 12, 1, P.tampa[3]); R(g, x0 + w / 2 - 7, y0 - 1, 14, 1, P.tampa[0]);
  }

  /* ================================================================ as EMBALAGENS fictícias (de frente, 40 × 44) */
  const EMB = {
    galao: { cor: ['#1f6a3a', '#2f9a52', '#58c47a', '#a8eebc'], linha: '#123e22' },
    frasco: { cor: ['#1f4f8a', '#2f74c4', '#5aa0ea', '#b4dcff'], linha: '#12305a' },
    bombona: { cor: ['#a8501a', '#e07a2a', '#ffa85a', '#ffe0b8'], linha: '#5a2a0c' },
  };
  function embalagem(tipo, o) {
    o = o || {};
    return guarda('e|' + tipo + (o.faixa || ''), () => {
      const E = EMB[tipo], T = new Tinta(40, 44);
      T.em(20, 22, 0, 1, 1, () => {
        if (tipo === 'galao') {
          // galão retangular com alça vazada e o gargalo de lado
          T.forma((x, y) => Math.max(Math.abs(x) - 10, Math.abs(y - 3) - 15) , [-12, -14, 12, 20], E.cor, { R: 6, id: 1 });
          T.forma(F.corta(F.tubo(-1, -14, 9, -14, 3.2, 3.2), F.tubo(0, -14, 8, -14, 1.3, 1.3)), [-5, -19, 13, -9], E.cor, { R: 2 });
          T.forma(F.tubo(-7, -14, -7, -18, 2.4, 2.4), [-10, -21, -4, -11], ['#c8c8c8', '#ececec', '#ffffff', '#ffffff'], { R: 2 });
        } else if (tipo === 'frasco') {
          // frasco redondo, de ombro largo e tampa alta
          T.forma(F.une(3, F.el(0, 6, 10.5, 12), F.el(0, -6, 7, 4)), [-12, -11, 12, 19], E.cor, { R: 8, id: 1 });
          T.forma(F.tubo(0, -10, 0, -16, 3.6, 3.6), [-5, -21, 5, -8], ['#c8c8c8', '#ececec', '#ffffff', '#ffffff'], { R: 3 });
        } else {
          // bombona gorda com as duas alças em cima
          T.forma(F.une(2, F.el(0, 5, 12.5, 13), F.el(0, -6, 10, 5)), [-14, -12, 14, 19], E.cor, { R: 9, id: 1 });
          for (const s of [-1, 1]) T.forma(F.corta(F.el(s * 6, -12, 4, 3), F.el(s * 6, -12, 2.2, 1.4)), [s * 6 - 5, -16, s * 6 + 5, -8], E.cor, { R: 2 });
          T.forma(F.tubo(0, -10, 0, -14, 2.8, 2.8), [-4, -18, 4, -8], ['#c8c8c8', '#ececec', '#ffffff', '#ffffff'], { R: 2 });
        }
        // o rótulo branco (o jogo põe os ícones em cima) e a faixa colorida embaixo
        T.forma((x, y) => Math.max(Math.abs(x) - 7.5, Math.abs(y - 4) - 7), [-9, -4, 9, 12], ['#d8dcd8', '#f4f6f2', '#ffffff', '#ffffff'], { so: 1, R: 1 });
        if (o.faixa) T.forma((x, y) => Math.max(Math.abs(x) - 9, Math.abs(y - 14) - 1.6), [-11, 11, 11, 17], [o.faixa, o.faixa, o.faixa, o.faixa], { so: 1 });
      });
      T.contorno(E.linha);
      return T.canvas();
    });
  }

  Agro.Objetos = { peca, boneco, proveta, tanque, embalagem, PECAS, NOME, PALETA: P, solta: () => { GUARDA.clear(); VESTE.clear(); } };
})();
