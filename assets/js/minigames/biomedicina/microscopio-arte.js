/* Trivento Experience — BIOMEDICINA · a ARTE do "CAÇA NO MICROSCÓPIO": o microscópio da bancada,
   as células e os micro-organismos da lâmina (e as figurinhas deles no Livro de descobertas).
   Formas ilustrativas, simplificadas para o jogo (CONFERIR COM O PROFESSOR). */
(function () {
  'use strict';
  const DL = window.DL, Bio = DL.Bio, C = Bio.COR, R = Bio.R, A = Bio.Arte;

  /* ================================================================ o microscópio grande (bancada) */
  // desenhado uma vez em 1× (30 × 46) com contorno, e ampliado por esc. (cx, base) = o meio do pé, no tampo da bancada
  function fazMicroscopio(cor) {
    return Bio.spr('microscopio:' + cor, 30, 46, (g) => {
      const z = '#c7ccd6', Z = '#8b93a3', E = '#5d6474', w = '#f4f6fa', p = '#2d3340';
      // o pé
      R(g, 3, 41, 24, 5, Z); R(g, 3, 41, 24, 1, z); R(g, 4, 45, 22, 1, E);
      // o braço (curva atrás)
      R(g, 19, 14, 5, 27, Z); R(g, 19, 14, 2, 27, z); R(g, 17, 10, 6, 5, Z); R(g, 15, 8, 5, 4, Z); R(g, 15, 8, 3, 1, z);
      // a platina (mesinha) e a lâmina de vidro em cima
      R(g, 4, 28, 20, 3, p); R(g, 4, 28, 20, 1, E);
      R(g, 6, 27, 13, 1, '#cfe7f2'); R(g, 10, 27, 5, 1, cor);
      R(g, 5, 26, 2, 2, Z); R(g, 17, 26, 2, 2, Z); // as presilhas
      // a luz embaixo da platina
      R(g, 9, 32, 6, 2, E); R(g, 10, 31, 4, 1, '#fff2a8');
      // o revólver com as objetivas
      R(g, 7, 17, 11, 3, Z); R(g, 7, 17, 11, 1, z);
      R(g, 8, 20, 2, 4, E); R(g, 11, 20, 3, 6, p); R(g, 11, 20, 1, 6, Z); R(g, 15, 20, 2, 3, E);
      R(g, 11, 25, 3, 1, '#d8433b'); // o anel colorido da objetiva
      // o tubo e a ocular (inclinada para o olho)
      R(g, 10, 9, 5, 8, z); R(g, 10, 9, 1, 8, w); R(g, 14, 9, 1, 8, Z);
      R(g, 8, 5, 5, 4, z); R(g, 6, 2, 5, 4, z); R(g, 5, 0, 5, 2, p); R(g, 6, 2, 1, 4, w);
      // os botões de foco
      R(g, 23, 30, 4, 4, p); R(g, 24, 31, 2, 2, Z); R(g, 24, 31, 1, 1, w);
      R(g, 24, 36, 3, 3, p); R(g, 25, 37, 1, 1, Z);
    }, true);
  }
  /* ================================================================ as CÉLULAS e os MICRO-ORGANISMOS */
  // Cada tipo é um sprite pequeno (feito uma vez, por variante) centrado no ponto do elemento.
  // Os que se mexem (trypanosoma, espirilos) são desenhados a cada quadro, com a onda.
  const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const disco = (g, cx, cy, r, c) => Bio.disco(g, cx, cy, r, c);
  function hemacia(g, c, o) {
    // disco vermelho com o centro mais claro (o "umbigo" da hemácia)
    disco(g, c, c, 5, '#b8404d'); disco(g, c, c, 4, '#d9606b'); disco(g, c, c, 2, '#eb9aa1');
    R(g, c - 3, c - 4, 2, 1, '#f2b5ba');
    if (o && o.anel) { // o Plasmodium: um anelzinho roxo com um ponto (anel de sinete)
      R(g, c, c - 2, 2, 1, '#4a1f86'); R(g, c - 1, c - 1, 1, 2, '#4a1f86'); R(g, c + 2, c - 1, 1, 2, '#4a1f86'); R(g, c, c + 1, 2, 1, '#4a1f86');
      R(g, c + 2, c - 2, 1, 1, '#2a0d5a');
    }
  }
  const TIPOS = {
    hemacia: { tam: 13, r: 5, faz: (g) => hemacia(g, 6) },
    plasmodium: { tam: 13, r: 6, faz: (g) => hemacia(g, 6, { anel: true }) },
    leucocito: { tam: 19, r: 8, faz: (g) => {
      disco(g, 9, 9, 8, '#c9b2e0'); disco(g, 9, 9, 7, '#dcc9ee');
      // o núcleo em 3 lobos, roxo escuro
      disco(g, 6, 8, 3, '#5e2f99'); disco(g, 11, 6, 3, '#5e2f99'); disco(g, 12, 11, 3, '#5e2f99');
      R(g, 7, 8, 5, 2, '#5e2f99'); R(g, 6, 7, 1, 1, '#8a5ac4'); R(g, 11, 5, 1, 1, '#8a5ac4');
    } },
    plaqueta: { tam: 4, r: 2, faz: (g) => { R(g, 1, 0, 2, 1, '#8a5ab8'); R(g, 0, 1, 4, 2, '#7a4aa8'); R(g, 1, 3, 2, 1, '#6a3a98'); } },
    falciforme: { tam: 15, r: 6, faz: (g) => {
      // a hemácia em forma de foice (lua crescente alongada)
      const pts = [[1, 9], [2, 7], [3, 6], [4, 5], [5, 4], [6, 4], [7, 3], [8, 3], [9, 3], [10, 4], [11, 4], [12, 5], [13, 7]];
      pts.forEach(([x, y]) => { R(g, x, y, 1, 3, '#b8404d'); R(g, x, y + 1, 1, 1, '#d9606b'); });
      R(g, 0, 10, 1, 2, '#b8404d'); R(g, 14, 8, 1, 2, '#b8404d'); R(g, 6, 5, 3, 1, '#eb9aa1');
    } },
    cocos: { tam: 15, r: 7, faz: (g) => {
      // cachos de bolinhas roxas (como cachos de uva)
      const bs = [[4, 4], [7, 3], [10, 4], [3, 7], [6, 6], [9, 7], [12, 7], [5, 9], [8, 10], [11, 10], [7, 12]];
      bs.forEach(([x, y]) => { disco(g, x, y, 1, '#3d1470'); R(g, x - 1, y - 1, 1, 1, '#7a4ab8'); });
    } },
    bacilos: { tam: 15, r: 7, faz: (g) => {
      // bastões (com as pontas arredondadas)
      const bs = [[1, 1, 1], [6, 2, 0], [10, 7, 1], [2, 11, 0]];
      bs.forEach(([x, y, v]) => {
        if (v) { R(g, x, y + 1, 1, 5, '#6a2a98'); R(g, x + 1, y, 1, 7, '#8a3ab8'); R(g, x + 2, y + 1, 1, 5, '#6a2a98'); }
        else { R(g, x + 1, y, 5, 1, '#6a2a98'); R(g, x, y + 1, 7, 1, '#8a3ab8'); R(g, x + 1, y + 2, 5, 1, '#6a2a98'); }
      });
    } },
    bolha: { tam: 17, r: 7, faz: (g) => {
      Bio.anel(g, 8, 8, 7, '#7c6a7a'); Bio.anel(g, 8, 8, 6, '#a8949f'); R(g, 5, 4, 3, 1, '#ffffff'); R(g, 4, 5, 1, 2, '#ffffff');
    } },
    poeira: { tam: 7, r: 3, faz: (g, v) => {
      const n = 3 + Math.floor(hash(v) * 4);
      for (let i = 0; i < n; i++) R(g, Math.floor(hash(v * 7 + i) * 6), Math.floor(hash(v * 13 + i) * 6), 1 + (i % 2), 1, i % 2 ? '#6b5e62' : '#8a7c80');
    } },
    giardia: { tam: 19, r: 8, faz: (g) => {
      // a Giardia: corpo em forma de pera, dois núcleos parecendo "olhos" e os flagelos
      const lin = [[3, 5], [2, 7], [1, 9], [1, 10], [1, 11], [1, 11], [2, 11], [2, 10], [3, 9], [4, 7], [5, 5], [6, 3]]; // [y0 do meio, meia-largura]
      for (let y = 0; y < lin.length; y++) { const w = lin[y][1]; R(g, 9 - Math.floor(w / 2), 2 + y, w, 1, y < 2 ? '#b98ad8' : '#c9a0e4'); }
      for (let y = 0; y < lin.length; y++) { const w = lin[y][1]; R(g, 9 - Math.floor(w / 2), 2 + y, 1, 1, '#8a5ab8'); R(g, 9 - Math.floor(w / 2) + w - 1, 2 + y, 1, 1, '#8a5ab8'); }
      R(g, 6, 5, 2, 2, '#4a1f86'); R(g, 11, 5, 2, 2, '#4a1f86'); R(g, 9, 8, 1, 5, '#8a5ab8');
      R(g, 7, 14, 1, 3, '#8a5ab8'); R(g, 11, 14, 1, 3, '#8a5ab8'); R(g, 6, 17, 1, 2, '#8a5ab8'); R(g, 12, 17, 1, 2, '#8a5ab8');
    } },
  };
  const SPR_CEL = new Map();
  function sprCel(tipo, v) {
    const T = TIPOS[tipo], ch = tipo + ':' + (tipo === 'poeira' ? v % 5 : 0);
    let c = SPR_CEL.get(ch);
    if (!c) { c = Bio.mk(T.tam, T.tam); T.faz(c.getContext('2d'), v % 5); SPR_CEL.set(ch, c); }
    return c;
  }
  // o raio de toque de cada tipo
  A.raioCel = (tipo) => (TIPOS[tipo] ? TIPOS[tipo].r : 8);
  // desenha um elemento centrado em (x, y). t = o tempo (para os que se mexem), v = a variante/semente
  A.celula = function (g, tipo, x, y, t, v) {
    if (tipo === 'trypanosoma') return trypanosoma(g, x, y, t, v);
    if (tipo === 'espirilos') return espirilos(g, x, y, t, v);
    const T = TIPOS[tipo];
    if (!T) return;
    const c = sprCel(tipo, v || 0);
    // 2 quadros de "respiração" (os vivos se esticam 1 px e voltam, cada um no seu ritmo)
    const vivo = !PARADOS[tipo], q = vivo ? Math.floor((t || 0) * 2.2 + (v || 0) * 0.37) % 2 : 0;
    if (q) g.drawImage(c, Math.round(x - T.tam / 2) - 1, Math.round(y - T.tam / 2) + 1, T.tam + 2, T.tam - 1);
    else g.drawImage(c, Math.round(x - T.tam / 2), Math.round(y - T.tam / 2));
    // a Giardia mexe os flagelos (2 fiozinhos embaixo)
    if (tipo === 'giardia') { const f = Math.floor((t || 0) * 6 + (v || 0)) % 3 - 1; R(g, Math.round(x - 2 + f), Math.round(y + T.tam / 2 - 1), 1, 3, '#6a3aa8'); R(g, Math.round(x + 2 - f), Math.round(y + T.tam / 2 - 1), 1, 3, '#6a3aa8'); }
  };
  const PARADOS = { hemacia: 1, plaqueta: 1, poeira: 1, bolha: 1 };
  // o Trypanosoma: corpo comprido e ondulado, com o núcleo e o flagelo (a "cauda") — se mexe
  function trypanosoma(g, x, y, t, v) {
    const n = 16, dir = (v || 0) % 2 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const xx = x + (i - n / 2) * dir, yy = y + Math.round(Math.sin(t * 6 + i * 0.6 + (v || 0)) * 1.6);
      const corpo = i > 2 && i < n - 3;
      R(g, Math.round(xx), Math.round(yy) - (corpo ? 1 : 0), 1, corpo ? 2 : 1, corpo ? '#6a3aa8' : '#8a5ac4');
      if (i === 7) R(g, Math.round(xx), Math.round(yy) - 1, 2, 2, '#3a1470');
    }
    // o flagelo: um fiozinho na ponta
    for (let i = 0; i < 5; i++) R(g, Math.round(x + (n / 2 + i) * dir), Math.round(y + Math.sin(t * 9 + i) * 1.5), 1, 1, '#a07ad0');
  }
  // os espirilos: espirais (a onda anda)
  function espirilos(g, x, y, t, v) {
    for (let k = 0; k < 2; k++) {
      const oy = k ? 4 : -3, ox = k ? 3 : -2;
      for (let i = 0; i < 12; i++) R(g, Math.round(x + ox - 6 + i), Math.round(y + oy + Math.sin(i * 1.1 + t * 5 + (v || 0) + k) * 2), 1, 1, k ? '#6a2a98' : '#8a3ab8');
    }
  }

  /* ---------------------------------------------------------------- a máscara do microscópio (círculo nítido) */
  // um quadrado preto com um furo redondo (em pixels, sem borrar), mais a sombra na beirada do furo
  const MASCARAS = new Map();
  A.mascara = function (r) {
    let c = MASCARAS.get(r);
    if (c) return c;
    const s = 2 * r + 2;
    c = Bio.mk(s, s);
    const g = c.getContext('2d'), d = g.createImageData(s, s), p = d.data;
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const dx = x - r - 0.5, dy = y - r - 0.5, dd = Math.sqrt(dx * dx + dy * dy), i = (y * s + x) * 4;
      let a = dd > r ? 255 : dd > r - 2 ? 210 : dd > r - 5 ? 120 : dd > r - 9 ? 55 : 0;
      p[i] = 28; p[i + 1] = 26; p[i + 2] = 38; p[i + 3] = a; // (a cor do fundo da tela)
    }
    g.putImageData(d, 0, 0);
    MASCARAS.set(r, c);
    return c;
  };

  /* ---------------------------------------------------------------- as figurinhas (Livro de descobertas) */
  const F = A.figuras;
  const fundoLam = (g, cx, cy, tam) => { R(g, cx - tam / 2, cy - tam / 2, tam, tam, '#f7dde3'); for (let i = 0; i < 10; i++) R(g, cx - tam / 2 + hash(i) * tam, cy - tam / 2 + hash(i + 9) * tam, 1, 1, '#efc9d2'); };
  const fig = (tipo, k0) => (g, cx, cy, tam, t) => {
    fundoLam(g, cx, cy, tam);
    const k = Math.max(1, Math.floor(tam / (k0 || 14)));
    g.save(); g.translate(Math.round(cx), Math.round(cy)); g.scale(k, k); A.celula(g, tipo, 0, 0, t || 0, 1); g.restore();
  };
  F.plasmodium = fig('plasmodium', 13); F.trypanosoma = fig('trypanosoma', 22); F.falciforme = fig('falciforme', 15);
  F.cocos = fig('cocos', 15); F.bacilos = fig('bacilos', 15); F.espirilos = fig('espirilos', 15); F.giardia = fig('giardia', 19);

  A.microscopioGrande = function (g, cx, base, esc, t, lam) {
    const s = fazMicroscopio(lam ? lam.cor : '#f7d9df'), k = esc || 2;
    // sombra no tampo
    g.globalAlpha = 0.25; R(g, cx - 13 * k, base - k, 28 * k, 2 * k, '#000'); g.globalAlpha = 1;
    g.drawImage(s, Math.round(cx - 16 * k), Math.round(base - 47 * k), s.width * k, s.height * k);
    // o brilhinho da luz piscando de leve
    const a = 0.25 + 0.15 * Math.sin(t * 3);
    g.globalAlpha = a; R(g, cx - 6 * k, base - 16 * k, 6 * k, k, '#fff6c0'); g.globalAlpha = 1;
  };
})();
