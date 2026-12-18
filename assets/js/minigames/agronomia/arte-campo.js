/* Trivento Experience — AGRONOMIA · a arte do CAMPO (DL.Agro.Arte): a lavoura no fim da tarde, as plantas, o pano de batida,
   a biruta, a colmeia, o rio, o vizinho, a proveta, o pulverizador (visto de cima, para a aplicação) e o EPI no boneco.
   Paleta e regras: MOODBOARD.md (fundo dessaturado, luz de fim de tarde, contorno na cor mais escura de cada material).

     Arte.paisagem(w, h, talhao)          o fundo parado (céu, morros, a lavoura ao longe, o que tem por perto): canvas guardado
     Arte.planta(tipo, esc, quadro, o)     uma planta (soja | milho | caupi) num quadro do balanço (0..QUADROS-1); o.murcha, o.praga
     Arte.fileira(g, tipo, x0, x1, chao, esc, t, vento, o)  uma fileira de plantas balançando
     Arte.biruta(g, x, y, esc, vento, t)   a biruta: 3 ângulos (parada, ideal 3–10 km/h, forte) e a listra que tremula
     Arte.pano(g, x, y, w, h)              o pano de batida estendido entre as fileiras
     Arte.proveta(g, x, y, w, h, o)        a proveta graduada: o = { nivel 0..1, max, zona [a, b], cor, t }
     Arte.pulverizador(g, x, y, esc, o)    o autopropelido visto de cima: o = { barra 0..1 (altura), liga, t, giro }
     Arte.boneco(g, L, x, y, esc, epi, o)  o boneco padrão do jogador com o EPI que já vestiu (epi = { calca, jaleco, ... }) */
(function () {
  'use strict';
  const DL = window.DL, Agro = (DL.Agro = DL.Agro || {}), Bio = DL.Bio, Tinta = DL.Vet.Tinta, F = Tinta.F;
  const R = Bio.R, mk = Bio.mk;

  /* ================================================================ as rampas (MOODBOARD, item 1 e 6) */
  const P = {
    soja: ['#2f5b2a', '#4d8a35', '#7cb543', '#b8df6a'], sojaL: '#1f3a1d',
    milho: ['#3a5f22', '#5f8f2c', '#8fbf3c', '#cfe57a'], milhoL: '#24401a',
    caupi: ['#2a5540', '#3f7d4e', '#6aa85e', '#a9d683'], caupiL: '#1b3a2b',
    murcha: ['#6a5a22', '#9a8a3a', '#c2b45a', '#e2d68a'],
    solo: ['#4a2c1c', '#6e4428', '#94603a', '#bf8a55'], soloL: '#2e1a10',
    palha: ['#8a6a32', '#b8903f', '#dcb85c', '#f2dc8e'],
    ceu: ['#3d5f9a', '#6f8fc0', '#f2b77a', '#ffd9a0'], sol: '#fff0a6',
    maq: ['#1f6f78', '#2f939a', '#4db3b5', '#86d6d2'], maqL: '#123f45', tanque: ['#9fb0b4', '#d9e2e4', '#f4f8f8', '#ffffff'],
    pneu: ['#141418', '#24242a', '#3a3a44', '#55555f'],
    rio: ['#24508f', '#3d7fd6', '#9cc6ff'], calda: ['#4db3b5', '#86d6d2'], gota: ['#dff6ff', '#bfe8ff'],
    pano: '#f4f0e0', dobra: '#d8d0b8', biruta: '#f0832a',
  };
  Agro.PALETA = P;
  const RAMPA = { soja: P.soja, milho: P.milho, caupi: P.caupi };
  const LINHA = { soja: P.sojaL, milho: P.milhoL, caupi: P.caupiL };
  const QUADROS = 6;

  /* ================================================================ os ícones da barra de ferramentas (12 × 12, paleta da moldura) */
  const A = Bio.Arte;
  A.novoIcone('ag_pano', ['............', '..k.....k...', '.kgk...kgk..', 'kgGgk.kgGgk.', '.kgkkkkkgk..', '..kwwwwwwk..', '.kwwwwwmwwk.', '.kwwmwwwwwk.', '.kwwwwwwwck.', '.kcwwwwwcck.', '..kkkkkkkk..', '............']);
  A.novoIcone('ag_medidor', ['............', '...kkkkkk...', '..kgggyrrk..', '.kgggyyrrrk.', '.kggkyyrrrk.', 'kggggkyrrrrk', 'kgggggkrrrrk', 'kwwwwwwkwwwk', 'kwwwwwwwkwwk', '.kkkkkkkkkk.', '............', '............']);
  A.novoIcone('ag_produto', ['....kkkk....', '....kzzk....', '...kkkkkk...', '..kwwwwwwk..', '..kwwwwwwk..', '..kgggggGk..', '..kwkwkwwk..', '..kwwwwwwk..', '..kwkwwkwk..', '..kwwwwwwk..', '..kkkkkkkk..', '............']);
  A.novoIcone('ag_epi', ['...kkkkkk...', '..kbbbbbbk..', '.kbbtttbbbk.', '.kbtwttbbbk.', '.kbtttttbbk.', '..kbbbbbbk..', '..kzzkkzzk..', '.kzozkkzozk.', '.kzzzkkzzzk.', '..kkk..kkk..', '............', '............']);
  A.novoIcone('ag_bico', ['............', 'kkkkkkkkkkkk', 'kzzzzzzzzzzk', 'kkkkkkkkkkkk', '...kk..kk...', '...kk..kk...', '..ktbk.ktbk.', '.kt.tbkt.tb.', 'kt..t.kt..t.', 't...t.t...t.', '....t.....t.', '............']);
  A.novoIcone('ag_lupa', ['............', '...kkkk.....', '..kttttk....', '.kttwtttk...', '.ktwttttk...', '.kttttttk...', '.kttttttk...', '..kttttkk...', '...kkkkkkk..', '.......kkkk.', '........kkk.', '............']);
  A.novoIcone('ag_abelha', ['............', '....tt.tt...', '...twtktwt..', '....tkkkt...', '..kyykyyk...', '.kyykyykyk..', 'kyykyykyykk.', '.kyykyykyk..', '..kkkkkkk...', '............', '............', '............']);

  /* ================================================================ as plantas */
  const GUARDA = new Map();
  const guarda = (k, faz) => { let c = GUARDA.get(k); if (!c) { c = faz(); GUARDA.set(k, c); if (GUARDA.size > 260) GUARDA.delete(GUARDA.keys().next().value); } return c; };

  // folha: uma gota com a nervura (cx, cy = a base; ang = para onde aponta; c = comprimento; l = largura)
  function folha(T, x, y, ang, c, l, rampa, nerv) {
    const mx = x + Math.cos(ang) * c * 0.5, my = y + Math.sin(ang) * c * 0.5;
    T.el(mx, my, c * 0.5, l * 0.5, rampa, { giro: ang, R: 4 });
    if (nerv) T.traco([[x + Math.cos(ang) * c * 0.12, y + Math.sin(ang) * c * 0.12], [x + Math.cos(ang) * c * 0.84, y + Math.sin(ang) * c * 0.84]], 0.6, nerv, { alfa: 0.7 });
  }
  // a soja: um arbusto de trifólios, com vagens peludas penduradas (40 de altura)
  function soja(T, b, o) {
    const R0 = o.murcha ? P.murcha : P.soja, cai = o.murcha ? 0.5 : 0;
    T.traco([[0, 0], [b * 0.6, -14], [b, -30]], 1.6, '#3a5a24');
    const nos = [[-1, -9, -1], [1, -16, 1], [-1, -22, -1], [1, -27, 1], [0, -33, 0]];
    for (const [s, y, l] of nos) {
      const bx = b * (-y / 30), ang0 = l ? (l < 0 ? Math.PI + 0.45 : -0.45) : -Math.PI / 2;
      T.traco([[bx, y], [bx + Math.cos(ang0) * 6, y + Math.sin(ang0) * 6 + cai * 3]], 1, '#3a5a24');
      const px = bx + Math.cos(ang0) * 6, py = y + Math.sin(ang0) * 6 + cai * 3;
      for (const d of [-0.75, 0, 0.75]) folha(T, px, py, ang0 + d + cai * (l || 1) * 0.6, 10, 6.4, R0, R0[0]);
    }
    if (o.vagens) for (const [x, y] of [[2, -12], [-3, -18], [3, -24]]) { T.el(x + b * 0.5, y + 3, 1.4, 3.6, ['#4d8a35', '#7cb543', '#b8df6a', '#e6f5b0'], { giro: 0.2, R: 2 }); }
  }
  // o milho: alto, folhas compridas em arco, o cartucho no meio
  function milho(T, b, o) {
    const R0 = o.murcha ? P.murcha : P.milho;
    T.forma(F.tubo(0, 0, b, -44, 2.2, 1.4), [-4, -46, 6 + Math.abs(b), 2], R0, { R: 3 });
    for (const [y, s, c] of [[-8, -1, 22], [-15, 1, 24], [-22, -1, 22], [-29, 1, 19], [-35, -1, 15]]) {
      const bx = b * (-y / 44), dobra = o.murcha ? 9 : 4;
      const pts = [[bx, y], [bx + s * c * 0.4, y - 6], [bx + s * c * 0.8, y - 4 + dobra * 0.5], [bx + s * c, y + dobra]];
      T.forma(F.fio(pts, 2.4, 0.5), [bx - c - 3, y - 10, bx + c + 3, y + dobra + 4], R0, { R: 3 });
    }
    T.forma(F.tubo(b, -40, b * 1.2, -52, 2.6, 0.8), [-6, -55, 8, -36], R0, { R: 3 });   // o cartucho
    if (o.praga === 'cartucho') { T.el(b * 1.1 + 1, -44, 2.4, 1.6, ['#3a2418', '#5a3a28', '#7a5a44', '#9a7a60'], { R: 2 }); }
  }
  // o feijão-caupi: rasteiro, trifólios largos e as vagens compridas
  function caupi(T, b, o) {
    const R0 = o.murcha ? P.murcha : P.caupi, cai = o.murcha ? 0.5 : 0;
    T.traco([[0, 0], [b * 0.4, -10], [b, -22]], 1.4, '#355a3a');
    for (const [s, y] of [[-1, -7], [1, -12], [-1, -17], [1, -22]]) {
      const bx = b * (-y / 22), a0 = s < 0 ? Math.PI + 0.35 : -0.35;
      const px = bx + Math.cos(a0) * 5, py = y + Math.sin(a0) * 5 + cai * 3;
      T.traco([[bx, y], [px, py]], 0.9, '#355a3a');
      for (const d of [-0.95, 0, 0.95]) folha(T, px, py, a0 + d + cai * s * 0.6, 12, 5.6, R0, R0[0]);
    }
    if (o.vagens) for (const [x, y, a] of [[4, -6, 1.2], [-5, -10, 1.9]]) T.traco([[x, y], [x + Math.cos(a) * 12, y + Math.sin(a) * 12]], 1.6, '#8fbf6a');
    // a mosca-branca: pontinhos brancos debaixo das folhas
    if (o.praga === 'mosca') for (let i = 0; i < 7; i++) T.ponto(...T.onde(-8 + ((i * 7) % 16), -8 - ((i * 5) % 14)), '#ffffff');
  }
  const PLANTA = { soja, milho, caupi };
  const ALTURA = { soja: 44, milho: 62, caupi: 34 };
  // uma planta num quadro do balanço. esc = px por unidade. A base fica em (lado/2, alto - 2)
  Agro.Arte = {};
  const Arte = Agro.Arte;
  Arte.QUADROS = QUADROS;
  Arte.pintaPlanta = (T, tipo, b, o) => PLANTA[tipo](T, b, o || {});   // (numa Tinta que já existe: o cartão da escolha)
  Arte.LINHA = LINHA;
  Arte.planta = function (tipo, esc, q, o) {
    o = o || {};
    const k = 'pl|' + tipo + '|' + esc + '|' + q + '|' + (o.murcha ? 1 : 0) + (o.praga || '') + (o.vagens ? 1 : 0);
    return guarda(k, () => {
      const H = ALTURA[tipo], w = Math.ceil(60 * esc), h = Math.ceil((H + 6) * esc), T = new Tinta(w, h);
      const b = Math.sin((q / QUADROS) * Math.PI * 2) * 2.2;
      T.em(w / 2, h - 2, 0, esc, esc, () => PLANTA[tipo](T, b, o));
      T.contorno(LINHA[tipo]);
      const c = mk(w, h); c.getContext('2d').drawImage(T.canvas(), 0, 0); return c;
    });
  };
  // uma fileira: as plantas a cada passo, cada uma num quadro do balanço (o vento empurra; a fase anda da esquerda para a direita)
  Arte.fileira = function (g, tipo, x0, x1, chao, esc, t, vento, o) {
    o = o || {};
    const passo = Math.round((tipo === 'milho' ? 22 : 26) * esc), fps = 6 + Math.min(10, vento || 0) * 0.6;
    for (let x = x0, i = 0; x < x1 + passo; x += passo, i++) {
      const q = ((Math.floor(t * fps - x * 0.04) % QUADROS) + QUADROS) % QUADROS, c = Arte.planta(tipo, esc, q, Object.assign({ vagens: i % 2 === 0 }, o.cada ? o.cada(i) : o));
      g.drawImage(c, Math.round(x - c.width / 2 + ((i * 7) % 5) - 2), Math.round(chao - c.height + 2));
    }
  };

  /* ================================================================ a paisagem (o fundo parado) */
  // talhao: { nome, perto: { colmeia, rio, vizinho } }; chave = o tipo de lavoura
  Arte.paisagem = function (w, h, tipo, perto, horizonte) {
    perto = perto || {};
    const k = 'pai|' + w + 'x' + h + '|' + tipo + '|' + (perto.colmeia ? 1 : 0) + (perto.rio ? 1 : 0) + (perto.vizinho ? 1 : 0) + '|' + horizonte;
    return guarda(k, () => {
      const c = mk(w, h), g = c.getContext('2d'), hz = Math.round(h * (horizonte || 0.38));
      // o céu de fim de tarde em faixas (com dither nas emendas)
      const faixas = [[0, P.ceu[0]], [0.34, P.ceu[1]], [0.68, '#c9a2a0'], [0.84, P.ceu[2]], [0.95, P.ceu[3]]];
      for (let i = 0; i < faixas.length; i++) {
        const y0 = Math.round(faixas[i][0] * hz), y1 = i < faixas.length - 1 ? Math.round(faixas[i + 1][0] * hz) : hz;
        R(g, 0, y0, w, y1 - y0, faixas[i][1]);
        if (i) for (let x = 0; x < w; x += 2) R(g, x + ((y0 >> 0) % 2), y0 - 1, 1, 1, faixas[i][1]);
      }
      // o sol baixo, com halo
      const sx = Math.round(w * 0.78), sy = Math.round(hz * 0.74);
      Bio.disco(g, sx, sy, Math.round(hz * 0.2), 'rgba(255,240,166,0.18)'); Bio.disco(g, sx, sy, Math.round(hz * 0.13), 'rgba(255,240,166,0.35)'); Bio.disco(g, sx, sy, Math.max(4, Math.round(hz * 0.075)), P.sol);
      // as nuvens compridas, tingidas de laranja por baixo
      for (const [fx, fy, fw] of [[0.12, 0.22, 0.2], [0.5, 0.14, 0.16], [0.66, 0.36, 0.12]]) { const x = Math.round(w * fx), y = Math.round(hz * fy), ww = Math.round(w * fw); R(g, x, y, ww, 2, '#9fb6dc'); R(g, x + 4, y - 2, ww - 10, 2, '#c4d2ea'); R(g, x + 2, y + 2, ww - 4, 1, '#e6b08a'); }
      // dois morros (o de trás mais azulado)
      const morro = (base, amp, fase, cor) => { for (let x = 0; x < w; x++) { const y = Math.round(base - amp * (0.55 + 0.45 * Math.sin(x / w * 5.3 + fase)) - amp * 0.3 * Math.sin(x / w * 13 + fase * 2)); R(g, x, y, 1, hz - y + 1, cor); } };
      morro(hz, Math.round(hz * 0.2), 0.4, '#6d7fa0'); morro(hz, Math.round(hz * 0.12), 2.1, '#5f7a6a');
      // uma fileira de árvores no horizonte
      for (let x = 3; x < w; x += 7 + ((x * 13) % 5)) { const r = 3 + ((x * 7) % 3); Bio.disco(g, x, hz - r + 1, r, '#4a6650'); R(g, x - r + 1, hz - r + 1, 1, 1, '#6a8a62'); }
      // a lavoura ao longe: faixas que se aproximam (perspectiva)
      const cores = { soja: ['#5f8f45', '#6fa04f'], milho: ['#6e9443', '#7ea84a'], caupi: ['#55875a', '#64976a'] }[tipo] || ['#5f8f45', '#6fa04f'];
      for (let y = hz, i = 0; y < h; i++) { const hh = Math.max(1, Math.round((y - hz) * 0.16) + 1); R(g, 0, y, w, hh, cores[i % 2]); y += hh; }
      // o que tem por perto: a colmeia (à direita, na beira), o rio (uma faixa azul que cruza o fundo), o vizinho (outra lavoura)
      if (perto.rio) {
        const ry = hz + Math.round((h - hz) * 0.1);
        for (let x = 0; x < w; x++) { const y = ry + Math.round(Math.sin(x / 23) * 2); R(g, x, y, 1, 4, P.rio[1]); R(g, x, y, 1, 1, P.rio[2]); R(g, x, y + 4, 1, 1, '#2f5f3a'); }
        for (let x = 5; x < w; x += 17) R(g, x, ry + 1 + Math.round(Math.sin(x / 23) * 2), 4, 1, '#cfe4ff');
      }
      if (perto.vizinho) {
        const vx = Math.round(w * 0.86);
        R(g, vx, hz, w - vx, h - hz, '#9a8a4a');
        for (let y = hz + 2; y < h; y += 4) for (let x = vx + ((y >> 2) % 2) * 3; x < w; x += 6) R(g, x, y, 2, 2, '#c46a3a'); // a horta de tomate do vizinho
        for (let y = hz; y < h; y += 3) R(g, vx, y, 1, 2, '#e8dcc0');                                                     // a cerca
      }
      return c;
    });
  };

  /* ================================================================ a biruta */
  // vento em km/h: 0–2 pendurada; 3–10 meio cheia (ideal); acima, esticada e tremendo. dir = +1 para a direita
  Arte.biruta = function (g, x, y, esc, vento, t, dir) {
    dir = dir || 1; const e = esc;
    R(g, x, y - 30 * e, e, 30 * e, '#6d7a84'); R(g, x - e, y - 31 * e, 3 * e, 2 * e, '#4d5160');
    const k = vento < 3 ? 0 : vento <= 10 ? 0.6 : 1, tremor = vento > 10 ? Math.sin(t * 30) * 0.8 : Math.sin(t * 4) * 0.4;
    const ang = (1 - k) * 1.35 * dir, n = 5;
    for (let i = 0; i < n; i++) {
      const s = i / n, l = 4.5 * e, ax = x + dir * (1 + i * l * Math.cos(ang * (1 + s * 0.4))), ay = y - 29 * e + i * l * Math.sin(Math.abs(ang) * (1 + s * 0.4)) + Math.round(tremor * s * e * 2);
      const r = Math.max(e, Math.round((3.2 - s * 1.4) * e));
      R(g, Math.round(ax), Math.round(ay - r), Math.max(e, Math.round(l)), 2 * r, i % 2 ? '#ffffff' : P.biruta);
      R(g, Math.round(ax), Math.round(ay + r - e), Math.max(e, Math.round(l)), e, i % 2 ? '#c9d6da' : '#b85a1a');
    }
  };

  /* ================================================================ o pano de batida (visto de cima, entre as fileiras) */
  Arte.pano = function (g, x, y, w, h) {
    R(g, x + 2, y + h, w - 2, 2, 'rgba(46,26,16,0.35)');
    R(g, x, y, w, h, P.pano); R(g, x, y, w, 1, '#ffffff');
    for (let i = 1; i < 4; i++) R(g, x + Math.round((w * i) / 4), y + 1, 1, h - 2, P.dobra);   // as dobras
    R(g, x, y + h - 1, w, 1, P.dobra);
    for (const xx of [x - 2, x + w]) { R(g, xx, y - 1, 3, h + 2, '#8a6a32'); R(g, xx + 1, y - 1, 1, h + 2, '#b8903f'); } // as ripas
  };

  /* ================================================================ a proveta */
  // nivel e zona em mL; max = a escala. A leitura é na base do menisco (MOODBOARD, item 6)
  Arte.proveta = function (g, x, y, w, h, o) {
    const max = o.max || 100, nv = Math.max(0, Math.min(max, o.nivel || 0)), base = y + h - 6, topo = y + 8, alt = base - topo;
    const yv = (v) => Math.round(base - (v / max) * alt);
    // a base e o vidro
    R(g, x - 4, y + h - 5, w + 8, 5, '#1b1422'); R(g, x - 3, y + h - 4, w + 6, 3, '#d9e2e4');
    R(g, x - 1, y + 2, w + 2, h - 6, '#1b1422'); R(g, x, y + 3, w, h - 8, 'rgba(223,246,255,0.32)');
    R(g, x - 3, y + 1, 4, 2, '#1b1422');                                                         // o bico
    // a zona certa (verde, atrás do vidro)
    if (o.zona) { const a = yv(o.zona[1]), b = yv(o.zona[0]); R(g, x + 1, a, w - 2, b - a + 1, 'rgba(85,181,82,0.35)'); R(g, x + w - 2, a, 2, b - a + 1, '#55b552'); }
    // o líquido com o menisco
    if (nv > 0) {
      const yl = yv(nv), c = o.cor || P.calda;
      R(g, x, yl, w, base - yl + 1, c[0]); R(g, x + 1, yl - 1, w - 2, 1, c[1]); R(g, x, yl - 2, 1, 2, c[1]); R(g, x + w - 1, yl - 2, 1, 2, c[1]);
      if (o.t != null) for (let i = 0; i < 3; i++) { const bx = x + 2 + ((i * 5 + Math.floor(o.t * 3)) % Math.max(1, w - 4)), by = base - (((o.t * 20 + i * 17) % Math.max(1, base - yl - 2)) | 0); if (by > yl + 1) R(g, bx, by, 1, 1, c[1]); }
    }
    // as marcas: longa a cada 10, curta a cada 5, número a cada 50
    for (let v = 5; v < max; v += 5) { const yy = yv(v), l = v % 10 ? 2 : 4; R(g, x + 1, yy, l, 1, '#1b1422'); if (v % 50 === 0 && w > 14) DL.MG.escreve(g, String(v), x + 6, yy - 3, '#1b1422'); }
    R(g, x + w - 3, y + 4, 1, h - 12, 'rgba(255,255,255,0.8)');                                    // o brilho do vidro
  };

  /* ================================================================ o pulverizador autopropelido, visto de cima */
  // desenhado uma vez (no tamanho esc) e carimbado. A frente aponta para cima. barra: 0 rente … 1 alta (a sombra se afasta).
  function maquina(esc, roda) {
    const k = 'maq|' + esc + '|' + roda;
    return guarda(k, () => {
      const w = Math.ceil(54 * esc), h = Math.ceil(62 * esc), T = new Tinta(w, h);
      T.em(w / 2, h / 2, 0, esc, esc, () => {
        // as rodas altas e finas (vistas de cima: tiras compridas, com a banda girando)
        for (const [x, y] of [[-15, -16], [15, -16], [-15, 15], [15, 15]]) {
          T.forma((a, b) => Math.max(Math.abs(a - x) - 2.4, Math.abs(b - y) - 8), [x - 4, y - 10, x + 4, y + 10], P.pneu, { R: 2 });
          for (let i = -2; i <= 2; i++) T.traco([[x - 2, y + i * 3.4 + roda * 1.7], [x + 2, y + i * 3.4 + roda * 1.7]], 0.6, '#55555f', { alfa: 0.9 });
        }
        // o chassi, os braços das rodas, o tanque branco e a cabine na frente
        T.forma(F.une(2, F.tubo(0, -24, 0, 24, 5.4), F.tubo(-15, -16, 15, -16, 1.6), F.tubo(-15, 15, 15, 15, 1.6)), [-18, -30, 18, 30], P.maq, { R: 4 });
        T.el(0, 6, 9, 13, P.tanque, { R: 9 });
        T.el(0, 2, 3, 2.4, ['#9fb0b4', '#c9d6da', '#e6eef0', '#ffffff'], { R: 2 });           // a tampa do tanque
        T.forma((a, b) => { const dx = Math.abs(a) - 7, dy = Math.abs(b + 20) - 6.5; return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - 1.5; }, [-10, -29, 10, -11], P.maq, { R: 4 });
        T.forma((a, b) => { const dx = Math.abs(a) - 5.4, dy = Math.abs(b + 21.5) - 3.4; return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - 1; }, [-8, -27, 8, -16], ['#2a5a7a', '#5a9ac0', '#9ad0f0', '#dff6ff'], { R: 3 }); // o teto de vidro
        T.traco([[-6, -29], [6, -29]], 1, '#ffd23a');                                                 // os faróis
      });
      T.contorno(P.maqL);
      const c = mk(w, h); c.getContext('2d').drawImage(T.canvas(), 0, 0); return c;
    });
  }
  // a barra: de ponta a ponta (largura total = largura em px), com os bicos; liga = o leque de gotas embaixo de cada bico
  Arte.pulverizador = function (g, x, y, esc, o) {
    o = o || {};
    const sb = o.desce ? -1 : 1, barra = o.barra == null ? 0.5 : o.barra, larg = o.largura || Math.round(120 * esc), meia = Math.round(larg / 2), by = Math.round(y + sb * 26 * esc), som = Math.round((4 + barra * 12) * esc);
    const t = o.t || 0, n = o.bicos || 13;
    // a sombra da barra (mais longe quanto mais alta) e a da máquina
    g.fillStyle = 'rgba(20,24,16,0.28)'; g.fillRect(Math.round(x - meia + som), by + som, larg, Math.max(1, Math.round(2 * esc)));
    g.fillRect(Math.round(x - 18 * esc + som * 0.5), Math.round(y - 28 * esc + som * 0.5), Math.round(36 * esc), Math.round(56 * esc));
    // o leque de cada bico (gotas) — antes da barra, para a barra ficar por cima
    if (o.liga) {
      const aberto = Math.round((6 + barra * 10) * esc), vx = (o.vento || 0) * esc * 0.9;
      for (let i = 0; i < n; i++) {
        const bx = Math.round(x - meia + (i + 0.5) * (larg / n));
        for (let j = 0; j < 7; j++) {
          const f = ((t * 3.2 + j / 7 + i * 0.13) % 1), dx = (j - 3) / 3 * aberto * f + vx * f * f * 4, dy = sb * f * (8 + barra * 8) * esc;
          R(g, Math.round(bx + dx), Math.round(by + dy), Math.max(1, Math.round(esc)), Math.max(1, Math.round(esc)), f > 0.7 ? P.gota[1] : P.gota[0]);
        }
      }
    }
    // a barra: tubo cinza-azulado com os suportes e os bicos
    const e = Math.max(1, Math.round(esc));
    R(g, x - meia - e, by - e, larg + 2 * e, 4 * e, P.maqL); R(g, x - meia, by, larg, 2 * e, '#6d7a84'); R(g, x - meia, by, larg, e, '#a8b4bc');
    for (let i = 0; i < n; i++) { const bx = Math.round(x - meia + (i + 0.5) * (larg / n)); R(g, bx - e, by + 2 * e, 2 * e, 2 * e, o.liga ? '#f0832a' : '#4d5160'); }
    for (const s of [-1, 1]) R(g, Math.round(x + s * meia * 0.5) - e, by - 3 * e, 2 * e, 3 * e, P.maqL);
    // a máquina
    const c = maquina(esc, Math.floor(t * 8) % 2);
    g.save(); g.translate(Math.round(x), Math.round(y)); if (o.giro) g.rotate(o.giro); g.drawImage(c, -Math.round(c.width / 2), -Math.round(c.height / 2)); g.restore();
  };

  /* ================================================================ o boneco com o EPI */
  // a ordem certa de vestir (MOODBOARD, item 5)
  Arte.ORDEM_EPI = ['calca', 'jaleco', 'botas', 'avental', 'respirador', 'viseira', 'bone', 'luvas'];
  Arte.NOME_EPI = { calca: 'Calça', jaleco: 'Jaleco', botas: 'Botas', avental: 'Avental', respirador: 'Respirador', viseira: 'Viseira', bone: 'Boné árabe', luvas: 'Luvas' };
  const LOOK = () => (DL.meuLook && DL.meuLook()) || (DL.LOOKS && DL.LOOKS.player) || { skin: '#f2c8a0', hair: '#2a1c16', hairStyle: 'short', shirt: '#7c3aed', pants: '#232a36', shoes: '#eceff3' };
  Arte.look = LOOK;
  // o visual com as peças de roupa trocadas (calça, jaleco e botas mudam as cores do boneco; o resto é desenhado por cima)
  const VESTE = new Map();
  function vestido(L, epi) {
    const k = (epi.calca ? 1 : 0) + '' + (epi.jaleco ? 1 : 0) + (epi.botas ? 1 : 0);
    let m = VESTE.get(L); if (!m) { m = new Map(); VESTE.set(L, m); }
    let v = m.get(k);
    if (!v) {
      v = Object.assign({}, L);
      if (epi.calca) { v.pants = '#dfe8ea'; v.bottomStyle = undefined; }
      if (epi.jaleco) { v.shirt = '#eef4f5'; v.outerwear = undefined; v.topStyle = undefined; v.shirtAccent = undefined; v.badge = undefined; v.lanyard = undefined; }
      if (epi.botas) v.shoes = '#4d6270';
      m.set(k, v);
    }
    return v;
  }
  // desenha o boneco (pés em x, y) com o EPI. o: { dir, estado, t }
  Arte.boneco = function (g, L, x, y, esc, epi, o) {
    o = o || {}; epi = epi || {};
    const Px = Bio.Px; if (!Px || !Px.boneco) return;
    const r = Px.boneco(g, vestido(L || LOOK(), epi), x, y, { dir: 'down', estado: o.estado || 'parado', t: o.t || 0, esc, sombra: o.sombra });
    if (!r) return;
    const [bx, by] = r, e = esc, q = (px, py, w, h, c) => R(g, bx + px * e, by + py * e, w * e, h * e, c);
    // (o quadro é 22 × 31: o cabelo começa na linha ~4, os olhos na ~13, a boca na ~15, o queixo na ~17; a cara vai da coluna 5 à 17;
    //  o tronco das linhas 18 a 25)
    if (epi.avental) { q(6, 18, 10, 8, '#ffd23a'); q(6, 18, 10, 1, '#fff0a6'); q(6, 25, 10, 1, '#c99a12'); q(7, 17, 1, 1, '#c99a12'); q(14, 17, 1, 1, '#c99a12'); }
    if (epi.respirador) { q(8, 14, 6, 4, '#4d5160'); q(9, 14, 4, 1, '#6d7a84'); q(6, 15, 2, 3, '#d6812a'); q(14, 15, 2, 3, '#d6812a'); q(6, 15, 2, 1, '#f0a04a'); q(14, 15, 2, 1, '#f0a04a'); q(5, 13, 1, 1, '#2b2231'); q(16, 13, 1, 1, '#2b2231'); }
    if (epi.viseira) { g.fillStyle = 'rgba(191,232,255,0.28)'; g.fillRect(bx + 5 * e, by + 9 * e, 12 * e, 9 * e); q(5, 8, 12, 1, '#4d5160'); q(5, 9, 12, 1, '#bfe8ff'); q(6, 10, 1, 4, 'rgba(255,255,255,0.75)'); }
    if (epi.bone) { q(5, 3, 12, 4, '#ddc9a0'); q(5, 3, 12, 1, '#f2e6c8'); q(4, 7, 14, 1, '#b8a27a'); q(3, 7, 2, 11, '#ddc9a0'); q(17, 7, 2, 11, '#ddc9a0'); q(3, 17, 2, 1, '#b8a27a'); q(17, 17, 2, 1, '#b8a27a'); }
    if (epi.luvas) { q(3, 21, 3, 3, '#4fae6a'); q(16, 21, 3, 3, '#4fae6a'); q(3, 21, 3, 1, '#86d6a0'); q(16, 21, 3, 1, '#86d6a0'); }
  };


  /* ================================================================ a lavoura de lado, com profundidade */
  // 4 fileiras: as de trás menores, mais baixas no contraste (névoa de fim de tarde), com o sulco de terra entre elas
  Arte.lavoura = function (g, tipo, w, h, t, vento, o) {
    o = o || {};
    const hz = Math.round(h * (o.horizonte || 0.42)), dy = o.dy || 0, e = o.esc || 1;
    const FILAS = [[0.16, 0.28, 0.55], [0.36, 0.42, 0.38], [0.62, 0.64, 0.2], [1.02, 1, 0]];
    for (const [fy, fe, nevoa] of FILAS) {
      const chao = Math.round(hz + (h - hz) * fy) + dy, ee = Math.max(0.25, Math.round(e * fe * 4) / 4);
      // o sulco: uma faixa de terra que some atrás das plantas
      R(g, 0, chao - Math.round(4 * ee), w, Math.round(6 * ee), P.solo[1]); R(g, 0, chao - Math.round(4 * ee), w, 1, P.solo[2]);
      Arte.fileira(g, tipo, -20 + fy * 13, w + 20, chao + Math.round(2 * ee), ee, t + fy, vento, o);
      if (nevoa) { g.fillStyle = 'rgba(160,170,200,' + nevoa * 0.55 + ')'; g.fillRect(0, chao - Math.round(ALTURA[tipo] * ee) - 2, w, Math.round(ALTURA[tipo] * ee) + 6); }
    }
  };

  /* ================================================================ a lavoura vista de cima */
  // uma moita vista de cima (os trifólios em roseta). guardada por tipo e tamanho
  function moita(tipo, esc, v) {
    return guarda('moi|' + tipo + '|' + esc + '|' + v, () => {
      const s = Math.ceil(22 * esc), T = new Tinta(s, s), Rp = RAMPA[tipo];
      T.em(s / 2, s / 2, v * 1.3, esc, esc, () => {
        if (tipo === 'milho') { for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; T.forma(F.tubo(0, 0, Math.cos(a) * 9.5, Math.sin(a) * 9.5, 1.8, 0.4), [-11, -11, 11, 11], Rp, { R: 3 }); } T.el(0, 0, 2.6, 2.6, Rp, { R: 2 }); }
        else { const n = tipo === 'soja' ? 5 : 4; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + v; T.el(Math.cos(a) * 4.6, Math.sin(a) * 4.6, tipo === 'soja' ? 4.4 : 5, tipo === 'soja' ? 3.4 : 3, Rp, { giro: a, R: 4 }); } T.el(0, 0, 2, 2, Rp, { R: 2 }); }
      });
      T.contorno(LINHA[tipo]);
      const c = mk(s, s); c.getContext('2d').drawImage(T.canvas(), 0, 0); return c;
    });
  }
  // o talhão de cima: terra, os sulcos e as moitas em fileiras (verticais), o rio e a colmeia na beira (perto)
  // onde fica cada coisa na vista de cima (px): x0..x1 = o talhão; beira = começa o capim / mata; rio = começa a água;
  // viz = até onde vai a horta do vizinho (à esquerda)
  Arte.geometria = function (w, h, perto) {
    perto = perto || {};
    const viz = perto.vizinho ? Math.round(w * 0.12) : 0, beira = perto.rio || perto.colmeia ? Math.round(w * 0.78) : w;
    return { x0: viz ? viz + 3 : 0, x1: beira, beira, viz, rio: perto.rio ? Math.round(w * 0.9) : w + 1, w, h };
  };
  Arte.deCima = function (w, h, tipo, perto, esc) {
    return guarda('cima|' + w + 'x' + h + '|' + tipo + '|' + esc + '|' + JSON.stringify(perto || {}), () => {
      const c = mk(w, h), g = c.getContext('2d'), passo = Math.round(16 * esc), G = Arte.geometria(w, h, perto), rio = G.x1;
      R(g, 0, 0, w, h, P.solo[2]);
      for (let y = 0; y < h; y += 3) for (let x = ((y * 7) % 5); x < w; x += 7) R(g, x, y, 1, 1, P.solo[3]);
      for (let x = G.x0 + Math.round(passo / 2); x < rio - 4; x += passo) {
        R(g, x - Math.round(passo * 0.28), 0, Math.round(passo * 0.56), h, P.solo[1]);        // o sulco
        for (let y = -4, i = 0; y < h + 8; y += Math.round(12 * esc), i++) { const m = moita(tipo, esc, (i * 3 + x) % 4); g.drawImage(m, Math.round(x - m.width / 2 + ((i * 5) % 3) - 1), Math.round(y - m.height / 2)); }
      }
      // a beira do talhão: capim e a mata ciliar (a área de preservação) antes do rio
      const beira = perto && (perto.rio || perto.colmeia) ? Math.round(w * 0.78) : w;
      if (beira < w) {
        R(g, beira, 0, w - beira, h, '#5f8f45');
        for (let y = 0; y < h; y += 2) for (let x = beira + ((y * 3) % 4); x < w; x += 5) R(g, x, y, 1, 2, '#7cb543');
        R(g, beira, 0, 2, h, '#3f6b3a');
      }
      // a horta de tomate do vizinho, do outro lado da cerca
      if (G.viz) {
        R(g, 0, 0, G.viz, h, '#9a8a4a');
        for (let y = 3; y < h; y += Math.round(10 * esc)) for (let x = 4; x < G.viz - 3; x += Math.round(9 * esc)) { Bio.disco(g, x, y, Math.max(2, Math.round(3 * esc)), '#3f7d4e'); R(g, x - 1, y - 1, 2, 2, '#e04a3f'); R(g, x, y - 1, 1, 1, '#ff9a78'); }
        for (let y = 0; y < h; y += 4) { R(g, G.viz, y, 2, 3, '#e8dcc0'); R(g, G.viz, y + 3, 2, 1, '#8a6a32'); }
        R(g, G.viz - 1, 0, 1, h, '#8a6a32');
      }
      if (perto && perto.rio) {
        const rx = G.rio;
        for (let y = -6; y < h + 6; y += Math.round(9 * esc)) { const x = Math.round(rx - 7 * esc + Math.sin(y * 0.7) * 2 * esc), r = Math.round((4 + (y % 3)) * esc); Bio.disco(g, x, y + r, r, '#2f5f3a'); Bio.disco(g, x - 1, y + r - 1, Math.max(1, r - 2), '#4a8a46'); }
        for (let y = 0; y < h; y++) { const x = Math.round(rx + Math.sin(y / 19) * 3); R(g, x, y, w - x, 1, P.rio[1]); if (y % 9 === 0) R(g, x + 4 + (y % 5), y, 5, 1, P.rio[2]); }
      }
      return c;
    });
  };

  /* ================================================================ o galpão do EPI: as peças penduradas */
  // cada peça ~14 × 16 unidades, desenhada em px com e = tamanho do pixel
  const PECA = {
    calca(q) { q(2, 0, 10, 3, '#c9d6da'); q(2, 3, 4, 12, '#dfe8ea'); q(8, 3, 4, 12, '#dfe8ea'); q(2, 3, 1, 12, '#fff'); q(6, 5, 2, 1, '#c9d6da'); },
    jaleco(q) { q(1, 1, 12, 13, '#e6eef0'); q(0, 2, 2, 9, '#c9d6da'); q(12, 2, 2, 9, '#c9d6da'); q(6, 1, 2, 13, '#c9d6da'); q(4, 1, 6, 2, '#fff'); q(3, 7, 2, 2, '#9fb0b4'); },
    botas(q) { q(1, 4, 4, 9, '#4d6270'); q(8, 4, 4, 9, '#4d6270'); q(1, 12, 6, 3, '#2c3b46'); q(8, 12, 6, 3, '#2c3b46'); q(1, 4, 4, 1, '#7a8f9c'); q(8, 4, 4, 1, '#7a8f9c'); },
    avental(q) { q(3, 0, 1, 3, '#c99a12'); q(10, 0, 1, 3, '#c99a12'); q(2, 3, 10, 12, '#ffd23a'); q(2, 3, 10, 1, '#fff0a6'); q(2, 14, 10, 1, '#c99a12'); },
    respirador(q) { q(3, 5, 8, 6, '#4d5160'); q(4, 5, 6, 1, '#6d7a84'); q(0, 7, 3, 4, '#d6812a'); q(11, 7, 3, 4, '#d6812a'); q(0, 7, 3, 1, '#f0a04a'); q(11, 7, 3, 1, '#f0a04a'); q(2, 3, 10, 1, '#2b2231'); },
    viseira(q) { q(1, 2, 12, 2, '#4d5160'); q(1, 4, 12, 9, '#cfeeff'); q(2, 5, 1, 6, '#ffffff'); q(1, 12, 12, 1, '#9cc6ff'); },
    bone(q) { q(2, 2, 10, 4, '#ddc9a0'); q(2, 2, 10, 1, '#f2e6c8'); q(1, 6, 12, 1, '#b8a27a'); q(1, 7, 2, 7, '#ddc9a0'); q(11, 7, 2, 7, '#ddc9a0'); q(3, 7, 8, 5, '#ddc9a0'); },
    luvas(q) { q(1, 3, 5, 10, '#4fae6a'); q(8, 3, 5, 10, '#4fae6a'); q(1, 3, 5, 1, '#86d6a0'); q(8, 3, 5, 1, '#86d6a0'); q(0, 5, 1, 4, '#2f7a4a'); q(13, 5, 1, 4, '#2f7a4a'); },
  };
  // a peça com o contorno (o pixel escuro em volta) e um gancho em cima
  Arte.peca = function (g, nome, x, y, e, gancho) {
    const k = 'peca|' + nome + '|' + e;
    const c = guarda(k, () => {
      const cv = mk(16 * e, 17 * e), q0 = cv.getContext('2d'), q = (a, b, w, h, cor) => R(q0, (a + 1) * e, (b + 1) * e, w * e, h * e, cor);
      PECA[nome](q);
      // o contorno de 1 px (na escala do pixel)
      const im = q0.getImageData(0, 0, cv.width, cv.height), d = im.data, W = cv.width, H = cv.height, sai = new Uint8ClampedArray(d);
      for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
        const i = (yy * W + xx) * 4; if (d[i + 3] > 100) continue;
        let viz = false; for (const [ax, ay] of [[e, 0], [-e, 0], [0, e], [0, -e]]) { const X = xx + ax, Y = yy + ay; if (X >= 0 && Y >= 0 && X < W && Y < H && d[(Y * W + X) * 4 + 3] > 100) viz = true; }
        if (viz) { sai[i] = 0x1b; sai[i + 1] = 0x14; sai[i + 2] = 0x22; sai[i + 3] = 255; }
      }
      im.data.set(sai); q0.putImageData(im, 0, 0); return cv;
    });
    if (gancho) { R(g, x + 7 * e, y - 3 * e, 2 * e, 4 * e, '#4d5160'); R(g, x + 7 * e, y - 3 * e, 2 * e, e, '#9fb0b4'); }
    g.drawImage(c, Math.round(x), Math.round(y));
  };
  Arte.galpao = function (w, h) {
    return guarda('galpao|' + w + 'x' + h, () => {
      const c = mk(w, h), g = c.getContext('2d'), chao = Math.round(h * 0.8);
      for (let x = 0; x < w; x += 14) { R(g, x, 0, 14, chao, (x / 14) % 2 ? '#8a5a32' : '#7e5230'); R(g, x, 0, 1, chao, '#5a3418'); for (let y = 9 + (x % 28); y < chao; y += 37) R(g, x + 5, y, 3, 2, '#6a4224'); }
      // a janela com o fim de tarde lá fora
      const jx = Math.round(w * 0.06), jy = Math.round(h * 0.1), jw = Math.round(w * 0.2), jh = Math.round(h * 0.28);
      R(g, jx - 3, jy - 3, jw + 6, jh + 6, '#4a2c1c'); R(g, jx, jy, jw, jh, '#f2b77a'); R(g, jx, jy, jw, Math.round(jh * 0.5), '#6f8fc0'); R(g, jx, jy + Math.round(jh * 0.72), jw, jh - Math.round(jh * 0.72), '#5f8f45');
      R(g, jx + Math.round(jw / 2) - 1, jy, 2, jh, '#4a2c1c'); R(g, jx, jy + Math.round(jh / 2) - 1, jw, 2, '#4a2c1c');
      // a régua de ganchos e a prateleira
      R(g, 0, Math.round(h * 0.16), w, 3, '#5a3418'); R(g, 0, Math.round(h * 0.16), w, 1, '#a8703a');
      // o chão de cimento e o rodapé
      R(g, 0, chao, w, h - chao, '#7a766c'); R(g, 0, chao, w, 2, '#9a968a'); for (let x = 7; x < w; x += 23) R(g, x, chao + 6 + (x % 9), 6, 1, '#6a665c');
      // a placa "USE EPI" (amarela com a faixa preta)
      const px = Math.round(w * 0.8), py = Math.round(h * 0.45), pw = Math.round(w * 0.15), ph = Math.round(pw * 0.6);
      R(g, px - 1, py - 1, pw + 2, ph + 2, '#1b1422'); R(g, px, py, pw, ph, '#ffd23a'); for (let i = 0; i < pw; i += 6) R(g, px + i, py + ph - 4, 3, 3, '#1b1422');
      if (pw >= 40) DL.MG.escreve(g, 'USE EPI', px + pw / 2, py + Math.round(ph / 2) - 6, '#1b1422', { alinha: 'c' });
      return c;
    });
  };

  /* ================================================================ o frasco do produto */
  // um galão com alça, tampa, o rótulo branco com a faixa da classe embaixo
  Arte.frasco = function (g, x, y, w, h, pr, on) {
    const e = Math.max(1, Math.round(w / 24)), k = 'frasco|' + w + 'x' + h + '|' + pr.cor;
    const c = guarda(k, () => {
      const T = new Tinta(w + 4, h + 4), s = w / 24;
      T.em(2, 2, 0, s, s, () => {
        const H2 = h / s, caixa = (a, b, c2, d, r) => (X, Y) => { const dx = Math.abs(X - (a + c2) / 2) - (c2 - a) / 2 + r, dy = Math.abs(Y - (b + d) / 2) - (d - b) / 2 + r; return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r; };
        T.forma(F.corta(caixa(13, H2 * 0.08, 23, H2 * 0.45, 3), caixa(16, H2 * 0.14, 20.5, H2 * 0.38, 1.6)), [12, 0, 24, H2 * 0.5], ['#9fb0b4', '#d9e2e4', '#f4f8f8', '#ffffff'], { R: 3 }); // a alça
        T.forma(caixa(1, H2 * 0.2, 22, H2, 3), [0, H2 * 0.18, 23, H2 + 1], ['#9fb0b4', '#d9e2e4', '#f4f8f8', '#ffffff'], { R: 7 });
        T.forma(caixa(4, H2 * 0.06, 12, H2 * 0.24, 1.4), [3, 0, 13, H2 * 0.26], ['#3a3a44', '#55555f', '#6d7a84', '#9fb0b4'], { R: 2 }); // a tampa
      });
      T.contorno('#1b1422');
      const cv = mk(w + 4, h + 4); cv.getContext('2d').drawImage(T.canvas(), 0, 0); return cv;
    });
    g.drawImage(c, Math.round(x - 2), Math.round(y - 2 - (on ? 2 : 0)));
    // o rótulo
    const ry = Math.round(y + h * 0.36 - (on ? 2 : 0)), rh = Math.round(h * 0.56), rx = Math.round(x + 2 * e), rw = Math.round(w * 0.86 - 2 * e);
    R(g, rx, ry, rw, rh, '#f6f4ec'); R(g, rx, ry, rw, 1, '#ffffff'); R(g, rx, ry + rh - Math.max(3, Math.round(rh * 0.2)), rw, Math.max(3, Math.round(rh * 0.2)), pr.cor);
    return [rx, ry, rw, rh];
  };

  // a etiqueta colorida do produto (faixa de toxicidade embaixo, como no rótulo de verdade)
  Arte.rotulo = function (g, x, y, w, h, pr) {
    R(g, x, y, w, h, '#1b1422'); R(g, x + 1, y + 1, w - 2, h - 2, '#f6f4ec');
    R(g, x + 1, y + h - Math.max(4, Math.round(h * 0.18)) - 1, w - 2, Math.max(4, Math.round(h * 0.18)), pr.cor);
  };

  Arte.solta = () => { GUARDA.clear(); VESTE.clear(); };
})();
