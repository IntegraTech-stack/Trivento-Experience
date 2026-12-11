/* Trivento Experience — BIOMEDICINA · A ARTE DA CUTSCENE DA AMBULÂNCIA (refeita)

   Tudo em pixel art feita por código, no tamanho dos bonecos padrão (um boneco tem ~29 px de altura).
   As partes que não mudam são desenhadas UMA vez num canvas (cache); a cada quadro só entram as partes vivas
   (giroflex, rodas, portas, reflexos).
     Bio.AmbArte.lado(g, x, chao, o)    a ambulância de LADO (olhando para a direita): ~124 × 50
                                        o: { t, giro (luzes), roda (ângulo), pitch (freio: px), balanco (px),
                                             portas (0..1: a folha traseira abre), farol, motorista }
     Bio.AmbArte.frente(g, cx, chao, o) a ambulância de FRENTE (escrita AMBULÂNCIA espelhada no capô): 70 × 56
     Bio.AmbArte.tras(g, cx, chao, o)   a ambulância de TRÁS em 3/4 (portas abrem, o interior aparece): 72 × 64
     Bio.AmbArte.luzes(...)             os pontos de luz do giroflex (para o brilho no chão e nos prédios)
     Bio.AmbArte.macaLado / macaCima    a maca (de lado / de cima), com o paciente e as pernas que dobram
     Bio.AmbArte.pessoa(g, tipo, x, y, o) os bonecos padrão do jogo com o uniforme: 'socorrista', 'socorrista2',
                                        'medico', 'medica', 'enfermeiro', 'enfermeira' (touca e máscara), 'paciente'
     Bio.AmbArte.mini(g, texto, x, y, cor, o) a fonte pequena 3 × 5 (letreiros dos veículos e placas) */
(function () {
  'use strict';
  const DL = window.DL, Bio = DL.Bio, R = Bio.R;
  const K = '#141018';
  const AA = (Bio.AmbArte = {});

  /* ================================================================ AJUDANTES */
  const cache = new Map();
  function guarda(ch, w, h, fazer) {
    let c = cache.get(ch);
    if (!c) { c = Bio.mk(w, h); const g = c.getContext('2d'); g.imageSmoothingEnabled = false; fazer(g, w, h); cache.set(ch, c); }
    return c;
  }
  AA.guarda = guarda;
  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  AA.hash = hash;
  // polígono cheio, pixel a pixel (sem suavização): pts = [[x, y], ...]
  function poli(g, pts, cor) {
    let y0 = Infinity, y1 = -Infinity;
    for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    g.fillStyle = cor;
    for (let y = Math.floor(y0); y < Math.ceil(y1); y++) {
      const yc = y + 0.5, xs = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
      }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) { const xa = Math.round(xs[i]), xb = Math.round(xs[i + 1]); if (xb > xa) g.fillRect(xa, y, xb - xa, 1); }
    }
  }
  AA.poli = poli;
  // disco pixelado
  function disco(g, cx, cy, r, cor) {
    g.fillStyle = cor;
    for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y + r * 0.6)); g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1); }
  }
  AA.disco = disco;
  // contorno escuro de 1 px em volta de tudo o que não é transparente
  function contorna(cv, cor) {
    const w = cv.width, h = cv.height, g = cv.getContext('2d'), d = g.getImageData(0, 0, w, h), a = d.data;
    const cheio = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 40;
    const marca = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!cheio(x, y) && (cheio(x - 1, y) || cheio(x + 1, y) || cheio(x, y - 1) || cheio(x, y + 1))) marca.push(x, y);
    g.fillStyle = cor || K;
    for (let i = 0; i < marca.length; i += 2) g.fillRect(marca[i], marca[i + 1], 1, 1);
    return cv;
  }
  AA.contorna = contorna;
  // pinta só por cima do que já existe (faixas que seguem o recorte da lataria)
  function emCima(g, fn) { g.save(); g.globalCompositeOperation = 'source-atop'; fn(); g.restore(); }
  // sombra em xadrez (pixel) — uma elipse achatada
  AA.sombra = function (g, cx, cy, rx, ry, alfa) {
    g.fillStyle = 'rgba(16,12,24,' + (alfa == null ? 0.38 : alfa) + ')';
    for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(1 - (y * y) / ((ry + 0.5) * (ry + 0.5)))); g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2, 1); }
  };

  /* ================================================================ A FONTE PEQUENA (3 × 5, larguras variáveis) */
  const F = {
    A: ['.#.', '#.#', '###', '#.#', '#.#'], B: ['##.', '#.#', '##.', '#.#', '##.'], C: ['.##', '#..', '#..', '#..', '.##'],
    D: ['##.', '#.#', '#.#', '#.#', '##.'], E: ['###', '#..', '##.', '#..', '###'], F: ['###', '#..', '##.', '#..', '#..'],
    G: ['.##', '#..', '#.#', '#.#', '.##'], H: ['#.#', '#.#', '###', '#.#', '#.#'], I: ['###', '.#.', '.#.', '.#.', '###'],
    J: ['..#', '..#', '..#', '#.#', '.#.'], L: ['#..', '#..', '#..', '#..', '###'], M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'],
    N: ['#..#', '##.#', '#.##', '#..#', '#..#'], O: ['###', '#.#', '#.#', '#.#', '###'], P: ['##.', '#.#', '##.', '#..', '#..'],
    Q: ['###', '#.#', '#.#', '##.', '.##'], R: ['##.', '#.#', '##.', '#.#', '#.#'], S: ['.##', '#..', '.#.', '..#', '##.'],
    T: ['###', '.#.', '.#.', '.#.', '.#.'], U: ['#.#', '#.#', '#.#', '#.#', '###'], V: ['#.#', '#.#', '#.#', '#.#', '.#.'],
    X: ['#.#', '#.#', '.#.', '#.#', '#.#'], Z: ['###', '..#', '.#.', '#..', '###'], W: ['#...#', '#...#', '#.#.#', '##.##', '#...#'],
    Y: ['#.#', '#.#', '.#.', '.#.', '.#.'], K: ['#.#', '##.', '#..', '##.', '#.#'],
    0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['##.', '..#', '.#.', '#..', '###'],
    3: ['##.', '..#', '.#.', '..#', '##.'], 4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '##.', '..#', '##.'],
    6: ['.##', '#..', '###', '#.#', '###'], 7: ['###', '..#', '.#.', '.#.', '.#.'], 8: ['###', '#.#', '###', '#.#', '###'],
    9: ['###', '#.#', '###', '..#', '##.'], '-': ['...', '...', '###', '...', '...'], '.': ['.', '.', '.', '.', '#'],
    ':': ['.', '#', '.', '#', '.'], ' ': ['..', '..', '..', '..', '..'], '/': ['..#', '..#', '.#.', '#..', '#..'],
    '>': ['#..', '.#.', '..#', '.#.', '#..'], '<': ['..#', '.#.', '#..', '.#.', '..#'], '+': ['...', '.#.', '###', '.#.', '...'],
  };
  // os acentos (desenhados acima / abaixo da letra base)
  const ACENTO = { 'Â': ['A', '^'], 'Ê': ['E', '^'], 'Ô': ['O', '^'], 'Ã': ['A', '~'], 'Õ': ['O', '~'], 'Á': ['A', '´'], 'É': ['E', '´'], 'Í': ['I', '´'], 'Ó': ['O', '´'], 'Ú': ['U', '´'], 'Ç': ['C', ','] };
  function glifo(ch) { const a = ACENTO[ch]; return a ? { base: F[a[0]], marca: a[1] } : { base: F[ch] || F[' '], marca: null }; }
  AA.miniLarg = function (s) { let w = 0; for (const ch of String(s).toUpperCase()) w += glifo(ch).base[0].length + 1; return Math.max(0, w - 1); };
  // escreve com a fonte pequena; o: { alinha: 'c' | 'd', esc }
  AA.mini = function (g, s, x, y, cor, o) {
    o = o || {};
    const e = o.esc || 1, txt = String(s).toUpperCase(), w = AA.miniLarg(txt) * e;
    let cx = Math.round(o.alinha === 'c' ? x - w / 2 : o.alinha === 'd' ? x - w : x); y = Math.round(y);
    g.fillStyle = cor;
    for (const ch of txt) {
      const { base, marca } = glifo(ch), gw = base[0].length;
      for (let j = 0; j < 5; j++) for (let i = 0; i < gw; i++) if (base[j][i] === '#') g.fillRect(cx + i * e, y + j * e, e, e);
      const mx = cx + Math.floor((gw - 1) / 2) * e;
      if (marca === '^') { g.fillRect(mx, y - 2 * e, e, e); g.fillRect(mx - e, y - e, e, e); g.fillRect(mx + e, y - e, e, e); }
      else if (marca === '~') { g.fillRect(mx - e, y - 2 * e, 2 * e, e); g.fillRect(mx + e, y - e, e, e); g.fillRect(mx - e, y - e, e, e); }
      else if (marca === '´') { g.fillRect(mx + e, y - 2 * e, e, e); g.fillRect(mx, y - e, e, e); }
      else if (marca === ',') { g.fillRect(mx, y + 5 * e, e, e); g.fillRect(mx - e, y + 6 * e, e, e); }
      cx += (gw + 1) * e;
    }
    return w;
  };

  /* ================================================================ AS CORES */
  const C = (AA.COR = {
    branco: '#f4f6f9', brilho: '#ffffff', cinzaC: '#e1e6ed', cinza: '#c6cdd8', cinzaM: '#9aa3b2', cinzaE: '#5a6272', grafite: '#3a404c',
    vermelho: '#d8322e', vermelhoC: '#f25c4c', vermelhoE: '#8e1c25', azul: '#2c5aa8', azulC: '#4ea2e3',
    vidro: '#5d8fbf', vidroE: '#2f557d', vidroC: '#9cc6e6', pneu: '#22202a', aro: '#b8c0cc', farol: '#fff3c4', ambar: '#f0a030',
    giroV: '#ff3b30', giroVe: '#6e1a22', giroA: '#2f7bff', giroAe: '#1c2a5e',
  });

  /* ================================================================ O GIROFLEX: o padrão de piscar (vermelho / azul, duas piscadas cada) */
  // devolve { v, a } = intensidade 0..1 do vermelho e do azul no tempo t
  AA.giro = function (t, fase) {
    const p = ((t * 1.7 + (fase || 0)) % 1 + 1) % 1;
    const pisca = (a, b) => (p >= a && p < b ? 1 : 0);
    return { v: Math.max(pisca(0, 0.09), pisca(0.14, 0.23)), a: Math.max(pisca(0.5, 0.59), pisca(0.64, 0.73)), r: p };
  };

  /* ================================================================ A AMBULÂNCIA DE LADO */
  // local: chão em y = 48; a frente à direita; caixa 0..86, cabine 86..121
  const LADO = { w: 128, h: 54, ox: 3, oy: 3, rodas: [22, 100], ry: 41, rr: 7, barra: [70, 86, 0], tras: [1, 7, 0] };
  AA.LADO = LADO;
  const CORPO = [[0, 6], [1, 4], [3, 3], [85, 3], [86, 4], [86, 8], [99, 8], [110, 21], [117, 23], [120, 25], [121, 28], [121, 39], [119, 41], [0, 41]];
  function corpoLado() {
    return guarda('amb-lado', LADO.w, LADO.h, (g) => {
      g.translate(LADO.ox, LADO.oy);
      poli(g, CORPO, C.branco);
      emCima(g, () => {
        // o volume: o topo mais claro, a parte de baixo mais escura (luz de cima)
        R(g, 0, 3, 122, 1, C.brilho); R(g, 87, 9, 12, 1, C.brilho);
        R(g, 0, 33, 122, 3, C.cinzaC); R(g, 0, 36, 122, 3, C.cinza); R(g, 0, 39, 122, 2, C.cinzaM);
        R(g, 0, 4, 2, 37, C.cinzaC); // a quina de trás
        // a faixa vermelha (com o brilho) e o filete
        R(g, 0, 26, 122, 4, C.vermelho); R(g, 0, 26, 122, 1, C.vermelhoC); R(g, 0, 29, 122, 1, C.vermelhoE);
        R(g, 0, 31, 122, 1, C.vermelho);
      });
      // as emendas: porta traseira (dobradiça), porta lateral corrediça, a divisa caixa / cabine
      R(g, 4, 6, 1, 35, C.cinza); R(g, 3, 9, 1, 3, C.grafite); R(g, 3, 31, 1, 3, C.grafite);
      R(g, 51, 6, 1, 35, C.cinza); R(g, 74, 6, 1, 35, C.cinza); R(g, 70, 22, 3, 1, C.cinzaE); R(g, 70, 23, 3, 1, C.cinzaM);
      R(g, 50, 5, 26, 1, C.cinza); // o trilho da porta corrediça
      R(g, 86, 9, 1, 32, C.cinza);
      // a janela da porta corrediça (vidro jateado, com a cruz)
      R(g, 61, 6, 16, 8, C.grafite); R(g, 62, 7, 14, 6, '#cfe0ec'); R(g, 62, 7, 14, 1, '#e8f2f8');
      for (let i = 0; i < 3; i++) R(g, 65 + i * 4, 7, 1, 6, '#bed3e3');
      // a CRUZ grande na caixa
      R(g, 8, 8, 13, 13, C.brilho);
      R(g, 12, 9, 5, 11, C.vermelho); R(g, 9, 12, 11, 5, C.vermelho); R(g, 16, 13, 1, 7, C.vermelhoE); R(g, 13, 19, 4, 1, C.vermelhoE); R(g, 12, 9, 5, 1, C.vermelhoC);
      // SAMU 192 (fonte grande do jogo) e o subtítulo pequeno
      Bio.escreve(g, 'SAMU 192', 25, 17, C.vermelho);
      AA.mini(g, 'URGÊNCIA', 25, 9, C.azul);
      AA.mini(g, 'EMERGÊNCIA', 61, 33, C.azul, { alinha: 'c' });
      // a cabine: a janela da porta (vidro com reflexo), o para-brisa inclinado, o retrovisor
      poli(g, [[88, 10], [98, 10], [107, 21], [88, 21]], C.grafite);
      poli(g, [[89, 11], [97.5, 11], [105.2, 20], [89, 20]], C.vidro);
      R(g, 89, 11, 9, 2, C.vidroE);
      poli(g, [[99.4, 9], [101, 9], [111, 21], [109.4, 21]], C.vidroE);
      R(g, 88, 22, 19, 1, C.cinza); R(g, 107, 9, 1, 1, C.cinza);
      R(g, 90, 24, 3, 1, C.cinzaE); R(g, 90, 25, 3, 1, C.cinzaM); // a maçaneta
      R(g, 106, 14, 1, 3, C.grafite); R(g, 107, 13, 2, 5, C.grafite); R(g, 107, 13, 1, 1, C.cinzaE); // o retrovisor
      // o capô, o farol, a seta, a grade e o para-choque
      R(g, 110, 22, 9, 1, C.cinza);
      R(g, 117, 27, 4, 3, '#c9b06a'); R(g, 118, 27, 3, 2, C.farol); R(g, 120, 27, 1, 1, C.brilho);
      R(g, 119, 31, 2, 2, C.ambar);
      R(g, 106, 36, 16, 5, C.grafite); R(g, 106, 36, 16, 1, C.cinzaE); R(g, 112, 38, 6, 1, '#2a2f3a');
      // a traseira: lanterna alta, o estribo (degrau) e o para-choque
      R(g, 0, 22, 2, 8, '#e04a3f'); R(g, 0, 22, 2, 2, C.ambar); R(g, 0, 29, 2, 1, C.brilho);
      R(g, -2, 37, 12, 4, C.grafite); R(g, -2, 37, 12, 1, C.cinzaE); for (let x = -1; x < 9; x += 2) R(g, x, 38, 1, 1, C.cinzaM);
      // as caixas de roda (vão escuro)
      for (const rx of LADO.rodas) {
        g.save(); g.globalCompositeOperation = 'source-atop'; disco(g, rx, LADO.ry, 9, '#1c1820'); g.restore();
        for (let a = Math.PI; a <= Math.PI * 2; a += 0.08) { const x = Math.round(rx + Math.cos(a) * 9.5), y = Math.round(LADO.ry + Math.sin(a) * 9.5); if (y < 41) R(g, x, y, 1, 1, C.grafite); }
      }
      // no teto: o ar-condicionado e a antena; as bases dos giroflex
      R(g, 28, 0, 22, 3, C.cinza); R(g, 28, 0, 22, 1, C.cinzaC); for (let x = 30; x < 48; x += 3) R(g, x, 1, 1, 2, C.cinzaM);
      R(g, 60, -2, 1, 5, C.grafite);
      R(g, 69, 2, 18, 1, C.grafite); R(g, 0, 2, 9, 1, C.grafite);
      g.setTransform(1, 0, 0, 1, 0, 0);
      contorna(g.canvas);
    });
  }
  // uma roda (pneu, aro e 3 raios que giram)
  function roda(g, cx, cy, ang) {
    disco(g, cx, cy, 8, K); disco(g, cx, cy, 7, C.pneu);
    R(g, cx - 4, cy - 7, 8, 1, '#3a3842');
    disco(g, cx, cy, 4, C.aro); disco(g, cx, cy, 3, '#8c95a3'); R(g, cx - 1, cy - 1, 2, 2, '#dfe5ec');
    for (let i = 0; i < 5; i++) { const a = ang + (i * Math.PI * 2) / 5; R(g, Math.round(cx + Math.cos(a) * 3), Math.round(cy + Math.sin(a) * 3), 1, 1, '#4a5260'); }
    // o "borrão" da velocidade: risquinhos no pneu
    const b = ang * 1.0;
    for (let i = 0; i < 3; i++) { const a = b + (i * Math.PI * 2) / 3; R(g, Math.round(cx + Math.cos(a) * 6), Math.round(cy + Math.sin(a) * 6), 1, 1, '#4a4852'); }
  }
  // o motorista visto pela janela da cabine
  function motorista(g, x, y, t) {
    const b = Math.round(Math.sin(t * 9) * 0.4);
    R(g, x + 94, y + 13 + b, 5, 5, '#a8704a'); R(g, x + 94, y + 12 + b, 5, 2, '#1b1210'); R(g, x + 98, y + 15 + b, 1, 1, K);
    R(g, x + 92, y + 18 + b, 9, 3, '#24305e'); R(g, x + 95, y + 18 + b, 2, 1, '#d8e0ea');
  }
  // os pontos do giroflex (no mundo) e a intensidade agora
  AA.luzesLado = function (x, chao, t, o) {
    o = o || {};
    const by = chao - 48 + (o.balanco || 0) - LADO.oy + 3, gi = AA.giro(t, o.fase);
    return [
      { x: x + 74, y: by - 2, cor: C.giroV, k: gi.v }, { x: x + 82, y: by - 2, cor: C.giroA, k: gi.a },
      { x: x + 3, y: by - 2, cor: C.giroV, k: gi.a }, // (atrás, alterna)
    ];
  };
  AA.lado = function (g, x, chao, o) {
    o = o || {};
    const t = o.t || 0, ang = o.roda || 0, pit = o.pitch || 0, bal = Math.round(o.balanco || 0);
    x = Math.round(x); chao = Math.round(chao);
    const cv = corpoLado(), y0 = chao - 48 - LADO.oy;
    // a sombra no chão
    AA.sombra(g, x + 60, chao + 1, 64, 3, 0.4);
    // as rodas (atrás da lataria) — o vão da roda já está pintado
    for (const rx of LADO.rodas) roda(g, x + rx, chao - 7, rx > 60 ? ang : ang + 1);
    // a folha da porta traseira (quando abre, aparece do lado de fora, atrás da ambulância)
    const ab = o.portas || 0;
    if (ab > 0) {
      const th = ab * Math.PI * 0.92, larg = Math.round(15 * Math.sin(th)), dentro = th > Math.PI / 2;
      const yy = y0 + LADO.oy + 6 + bal;
      if (larg > 0) {
        R(g, x - larg - 1 + LADO.ox - 1, yy - 1, larg + 2, 37, K);
        R(g, x - larg + LADO.ox - 1, yy, larg, 35, dentro ? C.cinza : C.branco);
        if (!dentro) { R(g, x - larg + LADO.ox - 1, yy + 20, larg, 4, C.vermelho); }
        else { R(g, x - larg + LADO.ox - 1, yy + 4, larg, 1, C.cinzaM); R(g, x - larg + LADO.ox - 1, yy + 26, larg, 1, C.cinzaM); }
      }
    }
    // a lataria: em fatias de 8 px, para o "mergulho" do freio (a frente desce até pit px)
    const fat = 8;
    for (let sx = 0; sx < cv.width; sx += fat) {
      const dy = Math.round(pit * Math.max(0, (sx - 40) / 84)) + bal;
      g.drawImage(cv, sx, 0, fat, cv.height, x + sx - LADO.ox, y0 + dy, fat, cv.height);
    }
    const yb = y0 + LADO.oy + bal; // o topo local (y = 0 do desenho)
    // a porta traseira aberta: o vão escuro e iluminado
    if (ab > 0) { R(g, x + 0, yb + 6, 3, 31, '#d9e6ee'); R(g, x, yb + 6, 1, 31, '#9fb4c4'); }
    if (o.motorista !== false) motorista(g, x, yb + Math.round(pit * 0.7), t);
    // o reflexo no vidro (desliza com o mundo)
    const rf = ((o.reflexo || 0) % 30 + 30) % 30;
    g.globalAlpha = 0.55;
    for (let i = 0; i < 2; i++) { const rx = x + 88 + Math.round(rf / 3) + i * 5; if (rx < x + 102) { R(g, rx, yb + 11 + Math.round(pit * 0.7), 1, 3, '#ffffff'); R(g, rx + 1, yb + 14 + Math.round(pit * 0.7), 1, 3, '#ffffff'); } }
    g.globalAlpha = 1;
    // o giroflex (barra da frente, em cima da caixa; e a luz de trás)
    const gi = AA.giro(t, o.fase), ligado = o.giro !== false;
    const barra = (bx, by, w, cv1, cv2) => {
      R(g, bx - 1, by - 1, w + 2, 4, K);
      R(g, bx, by, Math.floor(w / 2), 3, cv1); R(g, bx + Math.floor(w / 2) + 1, by, Math.ceil(w / 2) - 1, 3, cv2); R(g, bx + Math.floor(w / 2), by, 1, 3, '#e8ecf0');
      R(g, bx, by, w, 1, 'rgba(255,255,255,0.35)');
    };
    barra(x + 70, yb - 2, 16, ligado && gi.v ? C.giroV : C.giroVe, ligado && gi.a ? C.giroA : C.giroAe);
    barra(x + 1, yb - 2, 7, ligado && gi.a ? C.giroV : C.giroVe, ligado && gi.v ? C.giroA : C.giroAe);
    // o farol aceso (o facho no chão é desenhado pela cena)
    if (o.farol) { R(g, x + 118, yb + 27, 3, 2, '#ffffff'); }
    // as lanternas de freio
    if (o.freio) { R(g, x, yb + 23, 2, 6, '#ff5a4a'); g.globalAlpha = 0.35; disco(g, x - 1, yb + 26, 4, '#ff3b30'); g.globalAlpha = 1; }
    return { y: yb, porta: [x, yb + 6], x0: x, x1: x + 121 };
  };

  /* ================================================================ A AMBULÂNCIA DE FRENTE */
  const FRENTE = { w: 74, h: 62, ox: 2, oy: 3 };
  function corpoFrente() {
    return guarda('amb-frente', FRENTE.w, FRENTE.h, (g) => {
      g.translate(FRENTE.ox, FRENTE.oy);
      // a caixa (aparece por cima da cabine) e a cabine
      R(g, 2, 1, 66, 18, C.branco); R(g, 2, 1, 66, 1, C.brilho); R(g, 2, 15, 66, 4, C.cinzaC);
      R(g, 2, 2, 2, 17, C.cinza); R(g, 66, 2, 2, 17, C.cinza);
      poli(g, [[8, 18], [62, 18], [66, 32], [68, 44], [68, 52], [2, 52], [2, 44], [4, 32]], C.branco);
      // as faixas (laterais da caixa)
      R(g, 2, 11, 66, 3, C.vermelho); R(g, 2, 11, 66, 1, C.vermelhoC);
      // o letreiro da caixa
      AA.mini(g, 'SAMU 192', 35, 4, C.vermelho, { alinha: 'c' });
      // o para-brisa (com as 2 colunas, os limpadores e o reflexo)
      poli(g, [[11, 19], [59, 19], [62, 31], [8, 31]], C.grafite);
      poli(g, [[12, 20], [58, 20], [60.6, 30], [9.4, 30]], C.vidro);
      R(g, 12, 20, 46, 3, C.vidroE);
      R(g, 22, 29, 10, 1, '#2a2f3a'); R(g, 38, 29, 10, 1, '#2a2f3a');
      // o capô e o letreiro AMBULÂNCIA espelhado (para quem olha no retrovisor)
      R(g, 6, 32, 58, 9, C.branco); R(g, 6, 32, 58, 1, C.brilho); R(g, 6, 39, 58, 2, C.cinzaC);
      const txt = Bio.mk(48, 9), gt = txt.getContext('2d');
      AA.mini(gt, 'AMBULÂNCIA', 24, 3, C.vermelho, { alinha: 'c' });
      g.save(); g.translate(35 + 24, 31); g.scale(-1, 1); g.drawImage(txt, 0, 0); g.restore();
      // a grade, os faróis, as setas, o para-choque e a placa
      R(g, 20, 42, 30, 6, '#2a2f3a'); for (let y = 43; y < 47; y += 2) R(g, 21, y, 28, 1, C.cinzaE);
      R(g, 33, 43, 4, 4, C.brilho); R(g, 34, 44, 2, 2, C.vermelho);
      R(g, 6, 42, 12, 5, '#c9b06a'); R(g, 7, 43, 10, 3, C.farol); R(g, 52, 42, 12, 5, '#c9b06a'); R(g, 53, 43, 10, 3, C.farol);
      R(g, 6, 47, 4, 2, C.ambar); R(g, 60, 47, 4, 2, C.ambar);
      R(g, 4, 49, 62, 4, C.grafite); R(g, 4, 49, 62, 1, C.cinzaE);
      R(g, 27, 48, 16, 7, K); R(g, 28, 49, 14, 5, '#eef2f6'); AA.mini(g, 'SUS', 35, 49, '#2c5aa8', { alinha: 'c' });
      // os retrovisores
      R(g, -1, 22, 4, 8, C.grafite); R(g, 2, 25, 4, 1, C.grafite); R(g, 67, 22, 4, 8, C.grafite); R(g, 64, 25, 4, 1, C.grafite);
      // os pneus (aparecem embaixo)
      R(g, 6, 52, 10, 5, C.pneu); R(g, 54, 52, 10, 5, C.pneu);
      g.setTransform(1, 0, 0, 1, 0, 0);
      contorna(g.canvas);
    });
  }
  AA.luzesFrente = function (cx, chao, t, o) {
    const gi = AA.giro(t, o && o.fase), y = chao - 57;
    return [{ x: cx - 18, y, cor: C.giroV, k: gi.v }, { x: cx + 18, y, cor: C.giroA, k: gi.a }];
  };
  AA.frente = function (g, cx, chao, o) {
    o = o || {};
    const t = o.t || 0, bal = Math.round(o.balanco || 0), x = Math.round(cx - 35) - FRENTE.ox, y = Math.round(chao) - 56 - FRENTE.oy + bal;
    AA.sombra(g, cx, chao + 1, 36, 3, 0.45);
    g.drawImage(corpoFrente(), x, y);
    const X = x + FRENTE.ox, Y = y + FRENTE.oy;
    // os dois socorristas no banco da frente (silhuetas atrás do vidro)
    for (const [hx, cor] of [[24, '#a8704a'], [44, '#efbf94']]) { R(g, X + hx, Y + 23, 6, 5, cor); R(g, X + hx, Y + 22, 6, 2, '#1b1210'); R(g, X + hx - 2, Y + 28, 10, 2, '#24305e'); }
    // o reflexo
    g.globalAlpha = 0.45; const rf = Math.round(((o.reflexo || 0) % 40 + 40) % 40);
    for (let i = 0; i < 6; i++) R(g, X + 14 + rf + i, Y + 29 - i * 1.5, 2, 1, '#ffffff');
    g.globalAlpha = 1;
    // a barra do giroflex em cima da caixa
    const gi = AA.giro(t, o.fase);
    R(g, X + 13, Y - 3, 44, 4, K);
    R(g, X + 14, Y - 2, 20, 3, gi.v ? C.giroV : C.giroVe); R(g, X + 36, Y - 2, 20, 3, gi.a ? C.giroA : C.giroAe); R(g, X + 34, Y - 2, 2, 3, '#e8ecf0');
    R(g, X + 14, Y - 2, 42, 1, 'rgba(255,255,255,0.35)');
    // as luzinhas de emergência na grade (piscam ao contrário)
    R(g, X + 22, Y + 44, 3, 2, gi.a ? C.giroV : C.giroVe); R(g, X + 45, Y + 44, 3, 2, gi.v ? C.giroA : C.giroAe);
    if (o.farol) { R(g, X + 7, Y + 43, 10, 3, '#ffffff'); R(g, X + 53, Y + 43, 10, 3, '#ffffff'); }
  };

  /* ================================================================ A AMBULÂNCIA DE TRÁS (3/4) */
  // local: chão em y = 62; o vão das portas: x 6..65, y 14..52
  const TRAS = { w: 78, h: 68, ox: 3, oy: 2, vao: [6, 14, 60, 38] };
  AA.TRAS = TRAS;
  function corpoTras() {
    return guarda('amb-tras', TRAS.w, TRAS.h, (g) => {
      g.translate(TRAS.ox, TRAS.oy);
      // o teto (visto de cima) e a face de trás
      R(g, 1, 0, 70, 11, '#e9edf2'); R(g, 1, 0, 70, 1, C.brilho); R(g, 1, 10, 70, 1, C.cinza);
      R(g, 24, 2, 24, 6, C.cinza); R(g, 24, 2, 24, 1, C.cinzaC); for (let x = 26; x < 46; x += 3) R(g, x, 4, 1, 3, C.cinzaM); // ar-condicionado
      R(g, 1, 11, 70, 45, C.branco); R(g, 1, 11, 70, 1, C.brilho);
      R(g, 1, 46, 70, 6, C.cinzaC); R(g, 1, 50, 70, 3, C.cinza);
      // as faixas laterais (os cantos)
      R(g, 1, 33, 5, 4, C.vermelho); R(g, 66, 33, 5, 4, C.vermelho);
      // as lanternas altas (vermelho, âmbar, ré)
      for (const lx of [1, 67]) { R(g, lx, 15, 4, 9, '#e04a3f'); R(g, lx, 15, 4, 1, '#ff8a7a'); R(g, lx, 24, 4, 4, C.ambar); R(g, lx, 28, 4, 3, '#f2f4f7'); R(g, lx, 31, 4, 1, C.cinzaM); }
      // o para-choque com o degrau
      R(g, 3, 53, 66, 5, C.grafite); R(g, 3, 53, 66, 1, C.cinzaE); for (let x = 8; x < 64; x += 3) R(g, x, 55, 2, 1, C.cinzaM);
      R(g, 28, 52, 16, 7, K); R(g, 29, 53, 14, 5, '#eef2f6'); AA.mini(g, 'SUS', 36, 53, '#2c5aa8', { alinha: 'c' });
      // os pneus
      R(g, 6, 57, 11, 5, C.pneu); R(g, 55, 57, 11, 5, C.pneu);
      g.setTransform(1, 0, 0, 1, 0, 0);
      contorna(g.canvas);
    });
  }
  // uma folha da porta de trás (lado: -1 esquerda, 1 direita), fechada no tamanho cheio
  function folhaTras(g, x, y, w, h, lado, dentro) {
    if (w <= 0) return;
    R(g, x - 1, y - 1, w + 2, h + 2, K);
    if (dentro) {
      R(g, x, y, w, h, '#d5dce5'); R(g, x, y, w, 1, '#eef2f6');
      if (w > 6) { R(g, x + 2, y + 6, w - 4, 1, C.cinzaM); R(g, x + 2, y + h - 10, w - 4, 1, C.cinzaM); R(g, x + Math.round(w / 2) - 1, y + 16, 2, 6, C.cinzaE); }
      return;
    }
    R(g, x, y, w, h, C.branco); R(g, x, y, w, 1, C.brilho); R(g, x, y + h - 5, w, 5, C.cinzaC);
    const j = Math.max(0, Math.round(w * 0.1)), jw = w - 2 * j;
    if (jw > 3) { R(g, x + j, y + 3, jw, 11, C.grafite); R(g, x + j + 1, y + 4, jw - 2, 9, '#cfe0ec'); R(g, x + j + 1, y + 4, jw - 2, 1, '#e8f2f8'); }
    R(g, x, y + 19, w, 4, C.vermelho); R(g, x, y + 19, w, 1, C.vermelhoC);
    // a cruz (porta esquerda) e o SAMU (porta direita)
    if (w >= 20) {
      const cx = x + Math.round(w / 2);
      if (lado < 0) { R(g, cx - 4, y + 25, 9, 3, C.vermelho); R(g, cx - 1, y + 22 + 1, 3, 9, C.vermelho); }
      else AA.mini(g, 'SAMU', cx, y + 26, C.vermelho, { alinha: 'c' });
    }
    // a maçaneta (no meio)
    const mx = lado < 0 ? x + w - 3 : x + 1;
    if (w > 8) { R(g, mx, y + 16, 2, 4, C.cinzaE); R(g, mx, y + 16, 2, 1, C.cinzaC); }
  }
  // o interior (visto pela porta aberta): perspectiva com o fundo, o chão, o teto e as laterais
  function interiorTras(g, X, Y, t, luz) {
    const [vx, vy, vw, vh] = TRAS.vao, x0 = X + vx, y0 = Y + vy, x1 = x0 + vw, y1 = y0 + vh;
    const bx0 = x0 + 17, bx1 = x1 - 17, by0 = y0 + 4, by1 = y0 + 21;
    R(g, x0, y0, vw, vh, '#9aa9b8');
    poli(g, [[x0, y0], [x1, y0], [bx1, by0], [bx0, by0]], '#eef3f7'); // o teto
    for (let i = 0; i < 2; i++) R(g, bx0 + 4 + i * 14, y0 + 1, 10, 2, luz ? '#ffffff' : '#c8d3dc'); // as luzes de LED
    poli(g, [[x0, y1], [x1, y1], [bx1, by1], [bx0, by1]], '#8b96a6'); // o chão
    R(g, Math.round((x0 + x1) / 2) - 9, by1 + 2, 1, y1 - by1 - 2, '#6f7a8a'); R(g, Math.round((x0 + x1) / 2) + 8, by1 + 2, 1, y1 - by1 - 2, '#6f7a8a'); // os trilhos da maca
    poli(g, [[x0, y0], [bx0, by0], [bx0, by1], [x0, y1]], '#dfe6ee'); // a parede esquerda: armários
    for (let i = 0; i < 3; i++) { const yy = y0 + 4 + i * 8; poli(g, [[x0 + 2, yy + 1], [bx0 - 1, yy + 2 - i * 0.6], [bx0 - 1, yy + 7 - i * 0.6], [x0 + 2, yy + 8]], i === 1 ? '#bcd6ea' : '#f2f6fa'); R(g, x0 + 4, yy + 4, 3, 1, '#4ea2e3'); }
    poli(g, [[x1, y0], [bx1, by0], [bx1, by1], [x1, y1]], '#d2dae4'); // a parede direita: banco e cilindros
    poli(g, [[x1 - 1, y0 + 24], [bx1 + 1, by1 - 4], [bx1 + 1, by1], [x1 - 1, y0 + 31]], '#e8572e'); // o banco
    for (let i = 0; i < 2; i++) { const cx = x1 - 5 - i * 5; R(g, cx, y0 + 7 + i, 3, 13 - i * 2, '#3fae5a'); R(g, cx, y0 + 6 + i, 3, 1, '#c3ccd6'); R(g, cx, y0 + 7 + i, 1, 13 - i * 2, '#6fd08a'); }
    // o fundo: a parede da cabine com o monitor (linha do coração andando) e a janelinha
    R(g, bx0, by0, bx1 - bx0, by1 - by0, '#c8d2dd');
    R(g, bx0 + 2, by0 + 2, 10, 7, K); R(g, bx0 + 3, by0 + 3, 8, 5, '#0d1f17');
    const ph = (t * 1.6) % 1;
    for (let i = 0; i < 8; i++) { const u = i / 8, d = Math.abs(u - ph) < 0.08 ? -2 : 0; R(g, bx0 + 3 + i, by0 + 5 + d, 1, 1, '#5cff8a'); }
    R(g, bx1 - 12, by0 + 2, 10, 6, C.grafite); R(g, bx1 - 11, by0 + 3, 8, 4, '#6b8fb3');
    // a luz de dentro
    if (luz) { g.globalAlpha = 0.18; R(g, x0, y0, vw, vh, '#ffffff'); g.globalAlpha = 1; }
  }
  AA.luzesTras = function (cx, chao, t, o) {
    const gi = AA.giro(t, o && o.fase), y = chao - 62;
    return [{ x: cx - 28, y, cor: C.giroV, k: gi.v }, { x: cx + 28, y, cor: C.giroA, k: gi.a }];
  };
  // o: { t, portas 0..1, luz (interior aceso), dentro(g, X, Y) (o que está dentro: maca, pessoas) }
  AA.tras = function (g, cx, chao, o) {
    o = o || {};
    const t = o.t || 0, bal = Math.round(o.balanco || 0), x = Math.round(cx - 36) - TRAS.ox, y = Math.round(chao) - 62 - TRAS.oy + bal;
    AA.sombra(g, cx, chao, 40, 3, 0.45);
    g.drawImage(corpoTras(), x, y);
    const X = x + TRAS.ox, Y = y + TRAS.oy, ab = o.portas || 0;
    const [vx, vy, vw, vh] = TRAS.vao, meia = vw / 2;
    if (ab > 0) {
      interiorTras(g, X, Y, t, o.luz !== false);
      if (o.dentro) { g.save(); g.beginPath(); g.rect(X + vx, Y + vy, vw, vh); g.clip(); o.dentro(g, X, Y); g.restore(); }
    }
    // as duas folhas: abrem girando para fora (a largura vista é cos do ângulo; depois de 90° aparece o lado de dentro)
    const th = Math.min(1, ab) * Math.PI * 0.9, c = Math.cos(th), w = Math.round(meia * Math.abs(c)), dentro = c < 0;
    if (!dentro) {
      folhaTras(g, X + vx, Y + vy, w, vh, -1, false);
      folhaTras(g, X + vx + vw - w, Y + vy, w, vh, 1, false);
      if (ab === 0) R(g, X + vx + meia, Y + vy, 1, vh, C.cinzaM);
    } else {
      folhaTras(g, X + vx - w, Y + vy, w, vh, -1, true);
      folhaTras(g, X + vx + vw, Y + vy, w, vh, 1, true);
    }
    // o giroflex de trás (no teto, nos cantos)
    const gi = AA.giro(t, o.fase), ligado = o.giro !== false;
    R(g, X + 2, Y - 3, 12, 4, K); R(g, X + 3, Y - 2, 10, 3, ligado && gi.v ? C.giroV : C.giroVe);
    R(g, X + 58, Y - 3, 12, 4, K); R(g, X + 59, Y - 2, 10, 3, ligado && gi.a ? C.giroA : C.giroAe);
    if (o.freio) { R(g, X + 1, Y + 15, 4, 9, '#ff5a4a'); R(g, X + 67, Y + 15, 4, 9, '#ff5a4a'); }
    return { X, Y, vao: [X + vx, Y + vy, vw, vh], piso: Y + vy + vh };
  };

  /* ================================================================ AS PESSOAS (bonecos padrão com uniforme) */
  const LOOKS = (AA.LOOKS = {
    socorrista: { skin: '#a8704a', hair: '#1b1210', hairStyle: 'buzz', shirt: '#26345f', pants: '#26345f', shoes: '#1c1820', vest: '#d9f24a', badge: '#e04a3f' },
    socorrista2: { skin: '#efbf94', hair: '#7a3a1e', hairStyle: 'ponytail', body: 'f', shirt: '#26345f', pants: '#26345f', shoes: '#1c1820', vest: '#d9f24a', badge: '#e04a3f' },
    medico: { skin: '#efbf94', hair: '#5a3a24', hairStyle: 'short', shirt: '#7fc4d8', pants: '#3a7fa8', shoes: '#f2f4f7', outerwear: 'jaleco', outerwearColor: '#f4f6f9' },
    medica: { skin: '#8d5a3b', hair: '#1a1210', hairStyle: 'bun', body: 'f', shirt: '#7fc4d8', pants: '#3a7fa8', shoes: '#f2f4f7', outerwear: 'jaleco', outerwearColor: '#f4f6f9', glasses: true, glassesColor: '#2b2f3e' },
    enfermeiro: { skin: '#c98e66', hair: '#2a1c16', hairStyle: 'short', shirt: '#3fae9a', pants: '#3fae9a', shoes: '#f2f4f7', badge: '#4ea2e3', lanyard: '#2c5aa8' },
    enfermeira: { skin: '#f2c8a0', hair: '#6b4f3a', hairStyle: 'bun', body: 'f', shirt: '#3fae9a', pants: '#3fae9a', shoes: '#f2f4f7', badge: '#4ea2e3', lanyard: '#2c5aa8' },
    recepcionista: { skin: '#e0ac7e', hair: '#2a1c16', hairStyle: 'long', body: 'f', shirt: '#4ea2e3', pants: '#2b2f3e', shoes: '#2b2f3e', badge: '#f2f4f7', lanyard: '#2c5aa8' },
  });
  // o que cada uniforme leva por cima do boneco
  const EXTRA = {
    socorrista: { luva: '#7fc8f5', faixa: '#e8eef4', radio: true },
    socorrista2: { luva: '#7fc8f5', faixa: '#e8eef4', radio: true },
    medico: { touca: '#5aa8d8', mascara: '#cfeaf5', esteto: true },
    medica: { touca: '#e86a8a', mascara: '#cfeaf5', esteto: true },
    enfermeiro: { touca: '#2f8a78', mascara: '#cfeaf5', luva: '#bfe6f5' },
    enfermeira: { touca: '#2f8a78', mascara: '#cfeaf5', luva: '#bfe6f5' },
  };
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const perto = (a, i, c, tol) => Math.abs(a[i] - c[0]) <= tol && Math.abs(a[i + 1] - c[1]) <= tol && Math.abs(a[i + 2] - c[2]) <= tol;
  const tom = (c, k) => { const [r, g2, b] = rgb(c); const f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return '#' + [f(r), f(g2), f(b)].map((v) => v.toString(16).padStart(2, '0')).join(''); };
  AA.tom = tom;
  const TOPO = new Map();
  // a primeira linha com pixel (para achar o "pulinho" do quadro de andar)
  function topo(cv) {
    if (TOPO.has(cv)) return TOPO.get(cv);
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    let y = 0; for (; y < cv.height; y++) { let ach = false; for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 40) { ach = true; break; } if (ach) break; }
    TOPO.set(cv, y); return y;
  }
  const PRONTOS = new Map();
  function veste(tipo, L, q, dir) {
    let m = PRONTOS.get(tipo); if (!m) { m = new Map(); PRONTOS.set(tipo, m); }
    let c = m.get(q); if (c) return c;
    const ex = EXTRA[tipo]; c = Bio.mk(q.width, q.height);
    const g = c.getContext('2d'); g.drawImage(q, 0, 0);
    if (ex) {
      const base = Bio.Px.quadroBoneco(L, dir === 'left' ? 'right' : dir, 'parado', 0);
      const bob = topo(q) - topo(base), hy = 6 + bob, W = q.width, esp = dir === 'left';
      const X = (x) => (esp ? W - 1 - x : x);
      const d = g.getImageData(0, 0, q.width, q.height), a = d.data, pele = rgb(L.skin), peleE = rgb(tom(L.skin, -0.16));
      const put = (x, y, cor) => { if (x < 0 || y < 0 || x >= W || y >= q.height) return; const [r, g2, b] = rgb(cor), i = (y * W + x) * 4; a[i] = r; a[i + 1] = g2; a[i + 2] = b; a[i + 3] = 255; };
      const ePele = (x, y) => { const i = (y * W + x) * 4; return a[i + 3] > 200 && (perto(a, i, pele, 10) || perto(a, i, peleE, 10)); };
      // as luvas: a pele das mãos (abaixo da cabeça) vira luva
      if (ex.luva) for (let y = hy + 10; y < q.height; y++) for (let x = 0; x < W; x++) if (ePele(x, y)) put(x, y, ex.luva);
      // a máscara: a parte de baixo do rosto
      if (ex.mascara) {
        if (dir === 'down') { for (let y = hy + 7; y <= hy + 9; y++) for (let x = 7; x <= 14; x++) if (ePele(x, y)) put(x, y, y === hy + 9 ? tom(ex.mascara, -0.15) : ex.mascara); put(6, hy + 6, '#e8eef4'); put(15, hy + 6, '#e8eef4'); }
        else if (dir === 'right' || dir === 'left') { for (let y = hy + 7; y <= hy + 9; y++) for (let x = 12; x <= 16; x++) if (ePele(X(x), y)) put(X(x), y, y === hy + 9 ? tom(ex.mascara, -0.15) : ex.mascara); for (let x = 9; x <= 11; x++) put(X(x), hy + 7, '#e8eef4'); }
        else { for (let x = 7; x <= 14; x++) if (a[((hy + 7) * W + x) * 4 + 3] > 200) put(x, hy + 7, '#e8eef4'); }
      }
      // a touca: o cabelo de cima vira touca (com a borda clara)
      if (ex.touca) {
        const t3 = [tom(ex.touca, -0.25), ex.touca, tom(ex.touca, 0.25)], top = topo(q);
        for (let y = top; y <= hy + 3; y++) for (let x = 0; x < W; x++) {
          const i = (y * W + x) * 4; if (a[i + 3] < 200) continue;
          if (perto(a, i, [20, 16, 24], 12) || ePele(x, y)) continue;
          put(x, y, y === top + 1 ? t3[2] : y >= hy + 3 ? t3[0] : t3[1]);
        }
        // o coque some debaixo da touca: deixa a touca um pouco mais alta e redonda
      }
      g.putImageData(d, 0, 0);
      // as faixas refletivas (braço e perna) e o rádio no peito
      if (ex.faixa) {
        const ty = 16 + bob;
        for (let x = 0; x < W; x++) { const i = ((ty + 4) * W + x) * 4; if (a[i + 3] > 200 && perto(a, i, rgb(L.shirt), 14)) { g.fillStyle = ex.faixa; g.fillRect(x, ty + 4, 1, 1); } }
        for (let x = 0; x < W; x++) { const y = 26 + bob, i = (y * W + x) * 4; if (y < q.height && a[i + 3] > 200 && perto(a, i, rgb(L.pants), 14)) { g.fillStyle = ex.faixa; g.fillRect(x, y, 1, 1); } }
      }
      if (ex.radio && dir === 'down') { g.fillStyle = '#1c1820'; g.fillRect(13, 17 + bob, 2, 3); g.fillStyle = '#ff5a4a'; g.fillRect(13, 17 + bob, 1, 1); }
      if (ex.esteto && dir === 'down') { g.fillStyle = '#2b2f3e'; g.fillRect(8, 17 + bob, 1, 3); g.fillRect(13, 17 + bob, 1, 3); g.fillRect(9, 20 + bob, 4, 1); g.fillStyle = '#c3ccd6'; g.fillRect(10, 21 + bob, 2, 1); }
    }
    m.set(q, c);
    return c;
  }
  // o boneco com o uniforme, os pés em (x, y). o: { dir, estado, t, sombra }
  AA.pessoa = function (g, tipo, x, y, o) {
    o = o || {};
    const L = typeof tipo === 'object' ? tipo : LOOKS[tipo];
    if (!L || !DL.makeSheet) return;
    const dir = o.dir || 'down', q = Bio.Px.quadroBoneco(L, dir, o.estado || 'parado', o.t || 0);
    if (!q) return;
    const c = typeof tipo === 'string' ? veste(tipo, L, q, dir) : q;
    if (o.sombra !== false) AA.sombra(g, x, y, 6, 1, 0.35);
    g.drawImage(c, Math.round(x - c.width / 2), Math.round(y - 29));
  };
  // o paciente deitado de costas, visto de cima (de pé no quadro: cabeça para cima), com olhos fechados
  const DEITADO = new Map();
  AA.pacienteCima = function (g, L, cx, cy, o) {
    o = o || {};
    if (!DL.charFrame) return;
    let q = DEITADO.get(L); if (!q) { q = DL.charFrame(L, 'down', 'idle', true); DEITADO.set(L, q); }
    g.drawImage(q, Math.round(cx - q.width / 2), Math.round(cy - 15));
  };
  // o paciente deitado de lado (para a maca vista de lado): o quadro girado; cabeça à esquerda
  AA.pacienteLado = function (g, L, cx, cy) {
    if (!DL.charFrame) return;
    let q = DEITADO.get(L); if (!q) { q = DL.charFrame(L, 'down', 'idle', true); DEITADO.set(L, q); }
    g.save(); g.translate(Math.round(cx), Math.round(cy)); g.rotate(-Math.PI / 2); g.drawImage(q, -11, -16); g.restore();
  };

  /* ================================================================ A MACA */
  // de lado: (x, chao) = o canto esquerdo embaixo (rodas). w = 40. pernas 0..1 (1 = em pé, 0 = dobrada)
  AA.macaLado = function (g, x, chao, o) {
    o = o || {};
    const w = 40, p = o.pernas == null ? 1 : o.pernas, alt = Math.round(3 + 11 * p), y = chao - 3 - alt; // y = o estrado
    x = Math.round(x); chao = Math.round(chao);
    if (o.sombra !== false) AA.sombra(g, x + w / 2, chao, 22, 1, 0.3);
    // as rodinhas
    for (const rx of [x + 4, x + w - 5]) { R(g, rx - 1, chao - 3, 4, 4, K); R(g, rx, chao - 2, 2, 2, '#4a5260'); }
    // as pernas em X (encolhem)
    const a0 = x + 5, a1 = x + w - 6;
    for (let i = 0; i <= alt; i++) { const k = i / Math.max(1, alt); R(g, Math.round(a0 + (a1 - a0) * 0.35 * k), y + 2 + i, 1, 1, '#9aa3b2'); R(g, Math.round(a1 - (a1 - a0) * 0.35 * k), y + 2 + i, 1, 1, '#7d8796'); }
    R(g, x + 3, chao - 4, w - 6, 1, '#7d8796');
    // o estrado e o colchão, as alças
    R(g, x - 3, y + 1, w + 6, 2, K); R(g, x - 2, y + 1, w + 4, 1, '#c3ccd6');
    R(g, x - 1, y - 3, w + 2, 5, K); R(g, x, y - 2, w, 3, '#e8572e'); R(g, x, y - 2, w, 1, '#ff8a5a');
    R(g, x + 1, y - 4, 7, 2, '#f2f4f7'); // o travesseiro
    if (o.paciente) {
      AA.pacienteLado(g, o.paciente, x + w / 2 + 1, y - 6);
      // o lençol térmico (do peito para baixo) e as cintas
      R(g, x + 15, y - 6, w - 16, 4, K); R(g, x + 16, y - 5, w - 18, 3, '#cfd6e0'); R(g, x + 16, y - 5, w - 18, 1, '#eef2f6');
      R(g, x + 20, y - 7, 2, 6, '#2c5aa8'); R(g, x + 32, y - 7, 2, 6, '#2c5aa8');
    }
    // o suporte de soro (atrás da cabeça)
    if (o.soro) { R(g, x + 2, y - 26, 1, 24, '#9aa3b2'); R(g, x - 1, y - 26, 7, 1, '#9aa3b2'); R(g, x - 1, y - 25, 3, 5, '#cfeaf5'); R(g, x - 1, y - 25, 3, 1, '#ffffff'); }
    return { alcaE: [x - 3, y], alcaD: [x + w + 2, y], topo: y - 3 };
  };
  // de cima (3/4): (cx, y) = o meio da cabeceira. comprimento 34, largura 16. pernas 0..1
  AA.macaCima = function (g, cx, y, o) {
    o = o || {};
    const w = 16, h = 32, p = o.pernas == null ? 1 : o.pernas, alt = Math.round(10 * p), x = Math.round(cx - w / 2);
    y = Math.round(y);
    if (o.sombra !== false) AA.sombra(g, cx, y + h + alt + 1, 10, 2, 0.3);
    // as pernas (aparecem embaixo do estrado, em pé) e as rodinhas
    if (alt > 0) {
      for (const lx of [x + 2, x + w - 3]) { R(g, lx, y + h - 2, 1, alt + 2, '#9aa3b2'); R(g, lx - 1, y + h + alt, 3, 2, K); }
      R(g, x + 2, y + h + Math.round(alt / 2), w - 4, 1, '#7d8796');
    }
    // o estrado e o colchão (laranja), o travesseiro
    R(g, x - 1, y - 1, w + 2, h + 4, K);
    R(g, x, y + h, w, 2, '#c3ccd6');
    R(g, x, y, w, h, '#e8572e'); R(g, x, y, w, 1, '#ff8a5a'); R(g, x + w - 2, y, 2, h, '#c4441e');
    R(g, x + 2, y + 1, w - 4, 5, '#f2f4f7'); R(g, x + 2, y + 5, w - 4, 1, '#c9d0dc');
    // as grades laterais
    R(g, x - 2, y + 8, 1, 18, '#9aa3b2'); R(g, x + w + 1, y + 8, 1, 18, '#9aa3b2');
    if (o.paciente) {
      AA.pacienteCima(g, o.paciente, cx, y + 16);
      R(g, x, y + 17, w, 14, K); R(g, x + 1, y + 17, w - 2, 13, '#cfd6e0'); R(g, x + 1, y + 17, w - 2, 1, '#eef2f6'); R(g, x + 1, y + 24, w - 2, 1, '#b4bfcc');
      R(g, x, y + 20, w, 2, '#2c5aa8'); R(g, x, y + 27, w, 2, '#2c5aa8');
    } else { R(g, x, y + 14, w, 2, '#2c5aa8'); R(g, x, y + 24, w, 2, '#2c5aa8'); }
    return { cab: [cx, y - 1], pe: [cx, y + h + 1] };
  };

  /* ================================================================ A LUZ (o brilho do giroflex) */
  // um halo em anéis (pixel), somando luz ('lighter')
  AA.halo = function (g, x, y, r, cor, k) {
    if (k <= 0) return;
    g.save(); g.globalCompositeOperation = 'lighter';
    const n = 4;
    for (let i = n; i >= 1; i--) { g.globalAlpha = 0.11 * k; disco(g, Math.round(x), Math.round(y), Math.round((r * i) / n), cor); }
    g.restore();
  };
  // a mancha de luz no chão (elipse achatada em anéis)
  AA.luzChao = function (g, x, y, rx, ry, cor, k) {
    if (k <= 0) return;
    g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = cor;
    for (let i = 3; i >= 1; i--) {
      g.globalAlpha = 0.13 * k; const ex = (rx * i) / 3, ey = Math.max(1, Math.round((ry * i) / 3));
      for (let yy = -ey; yy <= ey; yy++) { const w = Math.round(ex * Math.sqrt(1 - (yy * yy) / ((ey + 0.5) * (ey + 0.5)))); g.fillRect(Math.round(x - w), Math.round(y + yy), w * 2, 1); }
    }
    g.restore();
  };
  /* ================================================================ A CIDADE (parte 2: o trajeto) */
  // um carro de passeio de lado (olhando para a direita): 46 × 20. o: { cor, roda, seta, freio, farol, t }
  AA.carro = function (g, x, chao, o) {
    o = o || {};
    const cor = o.cor || '#3f7fd0', cE = tom(cor, -0.3), cC = tom(cor, 0.25);
    x = Math.round(x); chao = Math.round(chao);
    const cv = guarda('carro' + cor, 52, 26, (gc) => {
      gc.translate(2, 2);
      poli(gc, [[0, 10], [2, 8], [10, 7], [16, 1], [31, 1], [37, 7], [44, 9], [46, 12], [46, 17], [0, 17]], cor);
      emCima(gc, () => { R(gc, 0, 13, 47, 4, cE); R(gc, 0, 8, 47, 1, cC); R(gc, 16, 1, 15, 1, cC); });
      poli(gc, [[12, 7], [17, 2.5], [23, 2.5], [23, 7]], '#2f557d'); poli(gc, [[25, 7], [25, 2.5], [30, 2.5], [35, 7]], '#2f557d');
      R(gc, 14, 5, 3, 1, '#9cc6e6'); R(gc, 27, 4, 2, 1, '#9cc6e6');
      R(gc, 24, 7, 1, 9, cE); R(gc, 19, 10, 2, 1, cE); R(gc, 30, 10, 2, 1, cE);
      R(gc, 44, 10, 2, 2, '#fff3c4'); R(gc, 0, 10, 2, 2, '#c0392b'); R(gc, 0, 15, 47, 2, '#2a2f3a');
      gc.save(); gc.globalCompositeOperation = 'destination-out'; disco(gc, 10, 17, 5, '#000'); disco(gc, 37, 17, 5, '#000'); gc.restore();
      gc.setTransform(1, 0, 0, 1, 0, 0); contorna(gc.canvas);
    });
    AA.sombra(g, x + 23, chao + 1, 25, 2, 0.4);
    for (const rx of [10, 37]) { disco(g, x + rx, chao - 4, 5, K); disco(g, x + rx, chao - 4, 4, C.pneu); disco(g, x + rx, chao - 4, 2, C.aro); const a = (o.roda || 0) + rx; R(g, Math.round(x + rx + Math.cos(a) * 2), Math.round(chao - 4 + Math.sin(a) * 2), 1, 1, '#4a5260'); }
    g.drawImage(cv, x - 2, chao - 21 - 2 + 2);
    const y = chao - 19;
    if (o.freio) { R(g, x, y + 10, 2, 2, '#ff5a4a'); }
    if (o.seta && Math.floor((o.t || 0) * 3) % 2) { R(g, x, y + 8, 2, 2, C.ambar); R(g, x + 45, y + 8, 1, 2, C.ambar); }
    if (o.farol) R(g, x + 45, y + 10, 1, 2, '#ffffff');
    return { y };
  };
  const PAL_PREDIO = ['#c7745a', '#d9b36c', '#7fa6b8', '#a8b48a', '#c98fa0', '#e3d3b8', '#8a8fb8', '#b88a6a', '#6fa6a0', '#d0c4a8'];
  const LOJAS = [['FARMÁCIA', '#2f9a5a', 'cruz'], ['PADARIA', '#c0702a', ''], ['MERCADO', '#2c5aa8', ''], ['AÇAÍ', '#7a3a9a', ''], ['LANCHES', '#d8322e', ''], ['ÓTICA', '#3a404c', ''], ['SORVETES', '#e86a8a', ''], ['PAPELARIA', '#2f8a78', '']];
  // um prédio (i = o número dele na rua): devolve { cv, w, h } — o chão do prédio é a base do canvas
  AA.predio = function (i) {
    const k = cache.get('predio' + i);
    if (k) return k;
    const tipo = hash(i * 3.1) < 0.28 ? 'casa' : hash(i * 3.1) < 0.7 ? 'loja' : 'apto';
    const w = tipo === 'casa' ? 44 + Math.round(hash(i) * 12) : 50 + Math.round(hash(i * 1.3) * 30);
    const andares = tipo === 'casa' ? 1 : tipo === 'loja' ? 2 + Math.round(hash(i * 2.2) * 1) : 4 + Math.round(hash(i * 2.7) * 3);
    const ah = 14, h = 18 + andares * ah + (tipo === 'casa' ? 10 : 6);
    const cor = PAL_PREDIO[Math.floor(hash(i * 5.7) * PAL_PREDIO.length)], cE = tom(cor, -0.25), cC = tom(cor, 0.2);
    const cv = Bio.mk(w + 4, h + 4), g = cv.getContext('2d');
    g.translate(2, 2);
    const base = h, terreo = 20;
    if (tipo === 'casa') {
      R(g, 2, base - 30, w - 4, 30, cor); R(g, 2, base - 30, w - 4, 1, cC); R(g, w - 5, base - 30, 3, 30, cE);
      poli(g, [[-1, base - 29], [w / 2, base - 42], [w + 1, base - 29]], '#8e4a32'); for (let x = 2; x < w; x += 3) R(g, x, base - 31, 2, 1, '#b8664a');
      R(g, 8, base - 18, 9, 18, '#5e3a24'); R(g, 15, base - 9, 1, 1, '#f6c443');
      R(g, w - 20, base - 24, 12, 9, K); R(g, w - 19, base - 23, 10, 7, hash(i * 9) > 0.3 ? '#ffd88a' : '#3b4a66'); R(g, w - 14, base - 23, 1, 7, K);
      R(g, 0, base - 6, w, 6, '#7a8a6a'); for (let x = 1; x < w; x += 4) R(g, x, base - 8, 1, 3, '#e8eef4'); // o murinho com grade
    } else {
      R(g, 0, 0, w, base, cor); R(g, 0, 0, w, 2, cC); R(g, w - 3, 2, 3, base - 2, cE); R(g, 0, 0, 1, base, cC);
      R(g, -1, 0, w + 2, 3, tom(cor, -0.4)); // a platibanda
      // as janelas dos andares (acesas ou não; algumas com a luz azul da TV)
      const nj = Math.max(2, Math.floor((w - 8) / 11)), esp = (w - 8 - nj * 7) / Math.max(1, nj - 1);
      for (let a = 0; a < andares - (tipo === 'loja' ? 1 : 0); a++) {
        const y = 6 + a * ah;
        for (let j = 0; j < nj; j++) {
          const x = Math.round(4 + j * (7 + esp)), v = hash(i * 13 + a * 7 + j * 3);
          R(g, x - 1, y - 1, 9, 10, K); R(g, x, y, 7, 8, v > 0.55 ? '#ffd88a' : v > 0.45 ? '#8ab8ff' : '#2a3450');
          if (v > 0.55) R(g, x, y, 7, 2, '#fff0c0');
          R(g, x + 3, y, 1, 8, tom(cor, -0.45));
          if (tipo === 'apto' && a % 2 === 0) { R(g, x - 2, y + 8, 11, 2, '#c3ccd6'); R(g, x - 2, y + 8, 11, 1, '#e8ecf0'); }
        }
      }
      // o térreo: a loja com toldo, vitrine iluminada e o letreiro
      const ly = base - terreo;
      R(g, 0, ly, w, terreo, tom(cor, -0.15));
      if (tipo === 'loja' || hash(i * 4.4) > 0.4) {
        const L = LOJAS[Math.floor(hash(i * 8.8) * LOJAS.length)];
        R(g, 3, ly + 8, w - 6, terreo - 8, K); R(g, 4, ly + 9, w - 8, terreo - 9, '#ffe7a8'); R(g, 4, ly + 9, w - 8, 2, '#fff6d8');
        for (let x = 6; x < w - 6; x += 9) { R(g, x, ly + 13, 5, 4, hash(x + i) > 0.5 ? '#e86a8a' : '#4ea2e3'); }
        R(g, Math.round(w / 2) - 1, ly + 9, 2, terreo - 9, '#c9b06a');
        // o toldo listrado
        for (let x = 0; x < w; x += 4) R(g, x, ly + 4, 2, 4, L[1]), R(g, x + 2, ly + 4, 2, 4, '#f2f4f7');
        R(g, 0, ly + 7, w, 1, tom(L[1], -0.3));
        // o letreiro
        const tw = AA.miniLarg(L[0]) + 6;
        R(g, Math.round(w / 2 - tw / 2) - 1, ly - 7, tw + 2, 9, K); R(g, Math.round(w / 2 - tw / 2), ly - 6, tw, 7, L[1]);
        AA.mini(g, L[0], w / 2, ly - 5, '#ffffff', { alinha: 'c' });
        if (L[2] === 'cruz') { const cx = Math.round(w / 2 + tw / 2 + 5); R(g, cx - 1, ly - 8, 3, 9, '#5cff8a'); R(g, cx - 4, ly - 5, 9, 3, '#5cff8a'); }
      } else {
        R(g, Math.round(w / 2) - 6, ly + 4, 12, terreo - 4, '#3a2a1e'); R(g, Math.round(w / 2) - 5, ly + 5, 10, terreo - 5, '#6b4a2a'); R(g, Math.round(w / 2) - 1, ly + 5, 2, terreo - 5, '#ffd88a');
        AA.mini(g, String(100 + Math.floor(hash(i) * 800)), w / 2, ly - 1, '#f2f4f7', { alinha: 'c' });
      }
    }
    g.setTransform(1, 0, 0, 1, 0, 0); contorna(cv);
    const r = { cv, w, h: h + 2, tipo };
    cache.set('predio' + i, r);
    return r;
  };
  // o poste de luz (o braço sobre a rua para a direita) — devolve a posição da lâmpada
  AA.poste = function (g, x, chao) {
    x = Math.round(x); chao = Math.round(chao);
    R(g, x - 1, chao - 46, 3, 46, K); R(g, x, chao - 46, 1, 46, '#5a6272');
    R(g, x, chao - 47, 14, 2, K); R(g, x + 1, chao - 47, 12, 1, '#5a6272');
    R(g, x + 11, chao - 46, 6, 3, K); R(g, x + 12, chao - 45, 4, 2, '#fff3c4');
    R(g, x - 2, chao - 2, 5, 2, K);
    return [x + 14, chao - 44];
  };
  AA.arvore = function (g, x, chao, i, t) {
    x = Math.round(x); chao = Math.round(chao);
    const b = Math.round(Math.sin((t || 0) * 1.3 + i) * 0.6);
    AA.sombra(g, x, chao, 10, 2, 0.3);
    R(g, x - 2, chao - 22, 4, 22, K); R(g, x - 1, chao - 22, 2, 22, '#5e3a24');
    const v = ['#1f4a2a', '#2f6a3a', '#3f8a4a'];
    for (const [dx, dy, r, c] of [[0, -32, 11, 0], [-7, -26, 8, 0], [7, -27, 8, 0], [-2, -34, 8, 1], [4, -30, 6, 1], [-4, -36, 4, 2], [3, -35, 3, 2]]) disco(g, x + dx + (c ? b : 0), chao + dy, r + (c === 0 ? 1 : 0), c === 0 ? K : v[c]);
    for (const [dx, dy, r] of [[0, -32, 10], [-7, -26, 7], [7, -27, 7]]) disco(g, x + dx, chao + dy, r, v[0]);
    for (const [dx, dy, r, c] of [[-2, -34, 7, 1], [4, -30, 5, 1], [-4, -37, 3, 2], [3, -35, 2, 2]]) disco(g, x + dx + b, chao + dy, r, v[c]);
  };
  // o semáforo (na calçada de perto, o braço sobre a rua). cor: 'v' | 'a' | 'g'. Devolve a posição da luz acesa
  AA.semaforo = function (g, x, chao, cor) {
    x = Math.round(x); chao = Math.round(chao);
    R(g, x - 1, chao - 52, 3, 52, K); R(g, x, chao - 52, 1, 52, '#3a404c');
    R(g, x, chao - 52, 20, 2, K);
    const bx = x + 16, by = chao - 52;
    R(g, bx - 1, by - 1, 7, 18, K); R(g, bx, by, 5, 16, '#2a2f3a');
    const L = [['v', '#ff3b30', '#5a1a1e'], ['a', '#ffc43a', '#5a4a1e'], ['g', '#3aff7a', '#1e4a2a']];
    L.forEach(([k2, on, off], j) => R(g, bx + 1, by + 1 + j * 5, 3, 4, cor === k2 ? on : off));
    // a caixinha do pedestre no poste
    R(g, x + 2, chao - 30, 5, 7, K); R(g, x + 3, chao - 29, 3, 5, '#2a2f3a'); R(g, x + 3, chao - 29, 3, 2, cor === 'v' ? '#3aff7a' : '#5a1a1e');
    const j = cor === 'v' ? 0 : cor === 'a' ? 1 : 2;
    return [bx + 2, by + 3 + j * 5, L[j][1]];
  };
  // um pedestre qualquer (visual sorteado e guardado)
  const PEDS = new Map();
  AA.lookPedestre = function (i) {
    let L = PEDS.get(i);
    if (!L) {
      const pele = ['#f5d3b8', '#f2c8a0', '#e0ac7e', '#c98e66', '#8d5a3b', '#5c3824'], cab = ['#1a1210', '#2a1c16', '#6b4f3a', '#d6a15d', '#b8562c', '#9aa3b2'];
      const roupa = ['#e8572e', '#3f7fd0', '#3fae5a', '#f6c443', '#e86a8a', '#7a5ac8', '#f2f4f7', '#2a2f3a'], calca = ['#2c3a5e', '#3a404c', '#6b4f3a', '#5a7a9a', '#2a2f3a'];
      const est = ['short', 'long', 'curly', 'afro', 'bun', 'ponytail', 'buzz'];
      const p = (lst, s) => lst[Math.floor(hash(i * 7.7 + s) * lst.length)];
      L = { skin: p(pele, 1), hair: p(cab, 2), hairStyle: p(est, 3), shirt: p(roupa, 4), pants: p(calca, 5), shoes: '#2b2f3e', body: hash(i * 9.1) > 0.5 ? 'f' : undefined };
      if (hash(i * 4.2) > 0.8) { L.hat = 'cap'; L.capColor = p(roupa, 6); }
      PEDS.set(i, L);
    }
    return L;
  };
  /* ================================================================ O HOSPITAL MUNICIPAL DANIEL GONÇALVES (parte 3) */
  // a fachada (de frente, como a rua): 460 × 172, a base (chão) em y = 170. A porta da emergência: x 250..300
  AA.HOSP = { w: 464, h: 174, base: 170, porta: [250, 140, 50, 30], principal: [60, 140, 40, 30] };
  AA.fachadaHospital = function () {
    return guarda('hosp-fachada', AA.HOSP.w, AA.HOSP.h, (g) => {
      g.translate(2, 2);
      const B = 170, branco = '#e9eef3', branco2 = '#d3dce6', verde = '#3fae9a', verdeE = '#2a7f70';
      // o bloco principal e a torre do meio
      R(g, 0, 50, 460, 120, branco); R(g, 0, 50, 460, 2, '#ffffff'); R(g, 456, 52, 4, 118, branco2);
      R(g, 150, 14, 160, 40, branco); R(g, 150, 14, 160, 2, '#ffffff'); R(g, 306, 16, 4, 38, branco2);
      R(g, -2, 48, 464, 3, '#9aa9b8'); R(g, 148, 12, 164, 3, '#9aa9b8');
      // as faixas verdes entre os andares
      for (const y of [72, 94, 116]) { R(g, 0, y, 460, 2, verde); R(g, 0, y + 2, 460, 1, verdeE); }
      // as janelas (acesas em parte: é um hospital de noite)
      for (let a = 0; a < 4; a++) for (let x = 8; x < 452; x += 16) {
        if (x > 142 && x < 312 && a === 0) continue;
        const y = 54 + a * 22 + 3, v = hash(x * 0.37 + a * 5.1);
        R(g, x - 1, y - 1, 12, 14, '#5a6a7a'); R(g, x, y, 10, 12, v > 0.35 ? '#ffe8b0' : '#4a5f86'); if (v > 0.35) R(g, x, y, 10, 3, '#fff6dc');
        R(g, x + 4, y, 1, 12, '#8a9aaa');
        if (v > 0.8) { R(g, x + 6, y + 6, 3, 6, '#3fae9a'); } // (a cortina verde)
      }
      for (let x = 158; x < 304; x += 16) { const y = 22 + 3; R(g, x - 1, y - 1, 12, 12, '#5a6a7a'); R(g, x, y, 10, 10, hash(x) > 0.3 ? '#ffe8b0' : '#4a5f86'); }
      // a placa grande com o nome (painel azul iluminado)
      const px = 156, py = 56, pw = 148, ph = 30;
      R(g, px - 2, py - 2, pw + 4, ph + 4, K); R(g, px, py, pw, ph, '#2c5aa8'); R(g, px, py, pw, 2, '#4ea2e3'); R(g, px, py + ph - 2, pw, 2, '#1e3f7a');
      Bio.escreve(g, 'HOSPITAL MUNICIPAL', px + pw / 2, py + 5, '#ffffff', { alinha: 'c' });
      Bio.escreve(g, 'DANIEL GONÇALVES', px + pw / 2, py + 17, '#ffd23a', { alinha: 'c' });
      // a cruz vermelha iluminada no alto da torre
      R(g, 220, -6, 20, 20, K); R(g, 221, -5, 18, 18, '#ffffff'); R(g, 227, -3, 6, 14, '#e8322e'); R(g, 223, 1, 14, 6, '#e8322e');
      R(g, 228, 14, 4, 4, '#9aa9b8');
      // o térreo: vidro, a entrada principal (marquise azul) e a da EMERGÊNCIA (marquise vermelha)
      R(g, 0, 138, 460, 32, '#c3ccd6'); R(g, 0, 138, 460, 1, '#ffffff');
      for (let x = 108; x < 240; x += 22) { R(g, x, 144, 18, 22, '#5a6a7a'); R(g, x + 1, 145, 16, 20, '#bfe0ee'); R(g, x + 1, 145, 16, 5, '#e6f4fa'); }
      for (let x = 312; x < 452; x += 22) { R(g, x, 144, 18, 22, '#5a6a7a'); R(g, x + 1, 145, 16, 20, '#bfe0ee'); R(g, x + 1, 145, 16, 5, '#e6f4fa'); }
      R(g, 4, 144, 44, 22, '#5a6a7a'); R(g, 5, 145, 42, 20, '#bfe0ee');
      // entrada principal
      R(g, 56, 128, 48, 9, K); R(g, 57, 129, 46, 7, '#2c5aa8'); AA.mini(g, 'ENTRADA', 80, 130, '#ffffff', { alinha: 'c' });
      R(g, 59, 140, 42, 30, '#3a4a5a'); R(g, 60, 141, 40, 29, '#ffe9b8'); R(g, 79, 141, 2, 29, '#8a9aaa');
      // emergência (a porta em si é desenhada viva pela cena: abre)
      R(g, 236, 124, 78, 13, K); R(g, 237, 125, 76, 11, '#d8322e'); R(g, 237, 125, 76, 1, '#ff6a5a');
      AA.mini(g, 'EMERGÊNCIA', 281, 128, '#ffffff', { alinha: 'c' }); R(g, 242, 127, 2, 7, '#ffffff'); R(g, 240, 129, 6, 3, '#ffffff'); R(g, 241, 130, 4, 1, '#d8322e'); R(g, 242, 128, 2, 5, '#d8322e');
      R(g, 248, 138, 54, 32, '#3a4a5a');
      // o telhado: caixa d'água, ar-condicionado, antena
      R(g, 30, 40, 30, 10, '#9aa9b8'); R(g, 30, 40, 30, 2, '#c3ccd6'); R(g, 380, 42, 20, 8, '#9aa9b8'); for (let x = 382; x < 398; x += 3) R(g, x, 44, 1, 5, '#6a7888');
      R(g, 290, 0, 1, 14, '#5a6272');
      g.setTransform(1, 0, 0, 1, 0, 0); contorna(g.canvas);
    });
  };
  // a porta automática de vidro (duas folhas que correm). (x, y, w, h) = o vão; ab 0..1
  AA.portaVidro = function (g, x, y, w, h, ab, luz) {
    R(g, x, y, w, h, luz ? '#fff3d6' : '#a8c4d4');
    if (luz) { R(g, x, y + h - 6, w, 6, '#e8dcc0'); }
    const meia = Math.floor(w / 2), d = Math.round(meia * 0.9 * ab);
    for (const [fx, s] of [[x - d, -1], [x + meia + d, 1]]) {
      const lx = Math.max(x - meia, fx), lw = meia;
      R(g, lx, y, lw, h, 'rgba(180,220,240,0.55)'); R(g, lx, y, 1, h, '#5a6a7a'); R(g, lx + lw - 1, y, 1, h, '#5a6a7a'); R(g, lx, y, lw, 1, '#5a6a7a');
      R(g, lx + 3, y + 3, 1, h - 8, 'rgba(255,255,255,0.7)'); R(g, lx + 5, y + 3, 1, Math.round(h / 3), 'rgba(255,255,255,0.5)');
      R(g, lx + Math.floor(lw / 2) - 3, y + Math.round(h * 0.45), 6, 1, '#d8322e');
      void s;
    }
  };
  /* ================================================================ AS NUVENS DA PASSAGEM (fecham no fim do filme, abrem na sala) */
  // cobre: 0 = abertas (fora da tela, pelos lados); 1 = a tela toda coberta. Baratas: discos de pixel, sem cache.
  AA.nuvensTela = function (g, W, H, cobre, t) {
    cobre = Math.max(0, Math.min(1, cobre)); if (cobre <= 0) return;
    const e = cobre * cobre * (3 - 2 * cobre), M = Math.max(W, H), N = 14;
    const CAM = [['#8f9cc0', '#b4bfdc', '#c9d2ea'], ['#b4bfdc', '#dfe5f3', '#f2f5fb'], ['#dfe5f3', '#f6f8fc', '#ffffff']];
    // o fundo (sob as nuvens) só chega no fim: garante a tela inteira coberta
    const f = Math.max(0, (e - 0.72) / 0.28);
    if (f > 0) { g.globalAlpha = f; R(g, 0, 0, W, H, '#dfe5f3'); g.globalAlpha = 1; }
    for (let c = 0; c < 3; c++) {
      const [esc, meio, luz] = CAM[c];
      for (let i = 0; i < N; i++) {
        const h1 = hash(i * 3.1 + c * 17.7), h2 = hash(i * 5.3 + c * 9.1), h3 = hash(i * 7.7 + c * 2.9);
        const lado = i % 2 ? 1 : -1, r = Math.round(M * (0.13 + h1 * 0.11) * (1.15 - c * 0.12));
        const fx = W / 2 + lado * (h2 * W * 0.55 - W * 0.05), fy = H * (h3 * 1.1 - 0.05);
        const ox = W / 2 + lado * (W / 2 + r * 1.3 + h2 * W * 0.5);
        const x = Math.round(ox + (fx - ox) * Math.min(1, e * (1.05 + c * 0.08))), y = Math.round(fy + Math.sin(t * 0.8 + i) * 1.5);
        disco(g, x, y + 2, r, esc); disco(g, x, y, r - 1, meio); disco(g, x - Math.round(r * 0.25), y - Math.round(r * 0.3), Math.round(r * 0.6), luz);
      }
    }
  };
})();
