/* Trivento Experience — os PAPÉIS DE PAREDE da Trivento Shop (pixel art desenhada por código).

   Cada fundo é desenhado uma vez num quadro pequeno (90 × 180 px, celular em pé), aumentado 4× sem
   borrar e guardado como imagem (data URL); o celular usa como papel de parede (celular-temas.js).

   DL.ShopFundos = {
     LISTA                     [{ id, nome, colecao: 'trivento' | 'serra', preco, desc }]
     imagem(id)                'url("data:image/png...")' pronto para o CSS (desenha na 1ª vez), ou '' se não der
     quadro(id)                o canvas pequeno (90 × 180), para as prévias da loja
   } */
(function () {
  'use strict';
  const DL = window.DL;
  const W = 90, H = 180, K = 4;

  const LISTA = [
    { id: 'tv-neon', nome: 'Trivento Neon', colecao: 'trivento', preco: 300, desc: 'O logo rosa brilhando na noite.' },
    { id: 'tv-logos', nome: 'Trivento Pixel', colecao: 'trivento', preco: 400, desc: 'Logos da Trivento lado a lado.' },
    { id: 'tv-voo', nome: 'Voo Trivento', colecao: 'trivento', preco: 600, desc: 'O avião da Trivento entre as nuvens.' },
    { id: 'sd-brasao', nome: 'Brasão Serra', colecao: 'serra', preco: 300, desc: 'O escudo com a folha, no verde da Serra.' },
    { id: 'sd-por-do-sol', nome: 'Serra ao pôr do sol', colecao: 'serra', preco: 500, desc: 'Os morros dourados de Canaã.' },
    { id: 'sd-noite', nome: 'Serra à noite', colecao: 'serra', preco: 700, desc: 'A faculdade acesa sob as estrelas.' },
  ];

  /* ---------------- ajudantes ---------------- */
  const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w | 0, h | 0); };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  // céu em faixas com pontilhado (dither) entre as cores: stops = [[t, cor], ...] de cima (0) para baixo (1)
  function ceu(g, y0, y1, stops) {
    for (let y = y0; y < y1; y++) {
      const t = (y - y0) / Math.max(1, y1 - y0 - 1);
      let i = 0; while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
      const [ta, ca] = stops[i], [tb, cb] = stops[i + 1], f = Math.min(1, Math.max(0, (t - ta) / Math.max(0.0001, tb - ta)));
      for (let x = 0; x < W; x++) R(g, x, y, 1, 1, f * 16 > BAYER[(y % 4) * 4 + (x % 4)] + 0.5 ? cb : ca);
    }
  }
  function rnd(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function estrelas(g, n, y1, seed, cores) {
    const r = rnd(seed);
    for (let i = 0; i < n; i++) {
      const x = Math.floor(r() * W), y = Math.floor(r() * y1), c = cores[i % cores.length];
      R(g, x, y, 1, 1, c);
      if (i % 9 === 0) { R(g, x - 1, y, 1, 1, c + '88'); R(g, x + 1, y, 1, 1, c + '88'); R(g, x, y - 1, 1, 1, c + '88'); R(g, x, y + 1, 1, 1, c + '88'); }
    }
  }
  function disc(g, cx, cy, r, c) { for (let dy = -r; dy <= r; dy++) { const w = Math.round(Math.sqrt(r * r - dy * dy)); R(g, cx - w, cy + dy, 2 * w + 1, 1, c); } }
  function nuvem(g, x, y, w, cor, sombra) {
    const h = Math.max(3, Math.round(w / 4));
    for (let i = 0; i < w; i++) {
      const top = Math.round(h * (0.55 + 0.45 * Math.abs(Math.sin(i * 0.33 + w))) * Math.sin(Math.PI * (i + 0.5) / w));
      R(g, x + i, y - top, 1, top + 2, cor);
      R(g, x + i, y + 1, 1, 1, sombra);
    }
  }
  const texto = (g, s, x, y, k, c) => DL.Arte && DL.Arte.text(g, s, x, y, k, c);
  const textoW = (s, k) => (DL.Arte ? DL.Arte.textW(s, k) : 0);
  const centro = (g, s, y, k, c) => texto(g, s, Math.round((W - textoW(s, k)) / 2), y, k, c);
  function logo(g, cx, cy, r, anel) {
    const f = (DL.Credencial && DL.Credencial.logo) || DL.logoTrivento;
    if (f) f(g, cx, cy, r, anel);
    else disc(g, cx, cy, r, '#fe0178');
  }

  /* ---------------- os 6 fundos ---------------- */
  const ARTE = {
    'tv-neon'(g) {
      ceu(g, 0, H, [[0, '#0d0618'], [0.45, '#2a0c3a'], [0.8, '#5a0f4a'], [1, '#b3004f']]);
      estrelas(g, 70, 120, 7, ['#ffd1ea', '#ffffff', '#c9a0ff']);
      // o brilho em volta do logo (aros de cor cada vez mais fracos)
      for (const [r, c] of [[34, '#fe017814'], [30, '#fe017822'], [26, '#fe017833']]) disc(g, 45, 70, r, c);
      logo(g, 45, 70, 22, '#ffd1ea');
      // o chão quadriculado em perspectiva (estilo neon)
      for (let y = 130; y < H; y += Math.max(2, Math.round((y - 124) / 4))) R(g, 0, y, W, 1, '#fe017866');
      for (let i = -8; i <= 8; i++) { for (let y = 130; y < H; y++) { const x = Math.round(45 + i * (y - 122) * 0.9); if (x >= 0 && x < W) R(g, x, y, 1, 1, '#fe017855'); } }
      R(g, 0, 129, W, 1, '#ff7ac0');
      centro(g, 'TRIVENTO', 104, 2, '#ffffff');
      centro(g, 'EDUCAÇÃO', 118, 1, '#ffd1ea');
    },
    'tv-logos'(g) {
      R(g, 0, 0, W, H, '#c8005e');
      for (let i = -H; i < W; i += 12) for (let y = 0; y < H; y++) { const x = i + y; if (x >= 0 && x < W) R(g, x, y, 4, 1, '#d4086a'); }
      for (let j = 0, y = 10; y < H + 10; y += 22, j++) for (let x = (j % 2 ? 22 : 0); x < W + 22; x += 44) logo(g, x, y, 8, j % 2 ? '#ffffff' : '#ff9ccb');
      R(g, 0, 76, W, 28, '#3a0a24ee'); R(g, 0, 76, W, 1, '#ff9ccb'); R(g, 0, 103, W, 1, '#ff9ccb');
      centro(g, 'TRIVENTO', 82, 2, '#ffffff');
      centro(g, 'EDUCAÇÃO', 95, 1, '#ff9ccb');
    },
    'tv-voo'(g) {
      ceu(g, 0, H, [[0, '#3b2a6e'], [0.35, '#b04a8a'], [0.62, '#ff8a5a'], [0.8, '#ffc56e'], [1, '#ffe6a8']]);
      disc(g, 64, 118, 14, '#ffe7a0'); disc(g, 64, 118, 11, '#fff3c8');
      nuvem(g, -6, 150, 40, '#ffd9c4', '#e8a08a'); nuvem(g, 40, 160, 56, '#ffe3d2', '#eaa894'); nuvem(g, 10, 172, 70, '#fff0e4', '#f0b8a0');
      nuvem(g, 50, 40, 30, '#f4b6d4', '#c47aa6'); nuvem(g, -4, 58, 24, '#e9a6c8', '#b46e98');
      // o rastro do avião
      for (let i = 0; i < 40; i++) { R(g, 2 + i, 84, 1, 1, i % 3 ? '#ffffffaa' : '#ffffff55'); R(g, 4 + i, 87, 1, 1, i % 4 ? '#ffffff88' : '#ffffff44'); }
      // o avião de lado, indo para a direita: fuselagem branca, cauda rosa com o logo, asa e motor
      const ax = 40, ay = 80;
      R(g, ax, ay, 36, 7, '#f4f6fa'); R(g, ax, ay + 6, 36, 1, '#c9ced8'); R(g, ax + 2, ay - 1, 32, 1, '#ffffff');
      R(g, ax + 36, ay + 1, 3, 6, '#f4f6fa'); R(g, ax + 39, ay + 2, 2, 4, '#e6eaf0'); R(g, ax + 41, ay + 3, 1, 3, '#d4d9e2'); // o nariz
      R(g, ax + 35, ay + 1, 4, 2, '#2a3a5a'); // a cabine
      for (let i = 0; i < 9; i++) R(g, ax + 6 + i * 3, ay + 2, 2, 2, '#4a6a9a'); // as janelas
      R(g, ax, ay + 4, 36, 1, '#fe0178'); // a faixa rosa
      for (let j = 0; j < 11; j++) R(g, ax + Math.round(j * 0.5), ay - 1 - j, 8 - Math.round(j * 0.4), 1, '#fe0178'); // a cauda
      R(g, ax - 3, ay + 1, 9, 2, '#e6eaf0'); // o estabilizador
      logo(g, ax + 5, ay - 6, 3, '#ffffff');
      for (let i = 0; i < 6; i++) R(g, ax + 14 + i, ay + 6 + i, 10 - i, 1, '#d9dee8'); // a asa
      R(g, ax + 18, ay + 9, 7, 3, '#b8bec8'); R(g, ax + 24, ay + 9, 1, 3, '#8a909c'); // o motor
      centro(g, 'TRIVENTO', 18, 2, '#ffffff');
    },
    'sd-brasao'(g) {
      R(g, 0, 0, W, H, '#0b5a3c');
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if ((x + y) % 6 === 0) R(g, x, y, 1, 1, '#0e6644');
      for (let y = 0; y < H; y++) { const x = Math.round(W - y * 0.7); R(g, x - 14, y, 14, 1, '#ec7a1c'); R(g, x - 18, y, 3, 1, '#ec7a1c88'); }
      // o miolo do escudo liso (senão o listrado do fundo aparece dentro da folha)
      for (let j = 0; j < 19; j++) { const m = j < 12 ? 0 : Math.round(((j - 12) * 7) / 6); R(g, 23 + m * 3, 40 + j * 3, (15 - 2 * m) * 3, 3, '#0b5a3c'); }
      if (DL.Arte) DL.Arte.brasao(g, 23, 40, 3, '#f4efe6');
      centro(g, 'FACULDADE', 112, 1, '#f4efe6');
      centro(g, 'SERRA', 122, 2, '#ffffff');
      centro(g, 'DOURADA', 136, 2, '#ffffff');
      centro(g, 'CANAÃ DOS CARAJÁS', 154, 1, '#ffd27a');
    },
    'sd-por-do-sol'(g) {
      ceu(g, 0, 120, [[0, '#2a1a4a'], [0.35, '#a8323e'], [0.7, '#ec7a1c'], [1, '#ffd27a']]);
      estrelas(g, 14, 30, 3, ['#ffe6c8']);
      // o sol, cortado em faixas
      disc(g, 45, 96, 22, '#ffe08a'); disc(g, 45, 96, 18, '#fff0b8');
      for (let y = 100; y < 120; y += 4) R(g, 23, y, 45, 1 + Math.floor((y - 100) / 6), '#ec7a1c');
      // três camadas de morros, do mais longe (mais claro) ao mais perto
      const morro = (base, amp, fr, fase, c) => { for (let x = 0; x < W; x++) { const y = Math.round(base - amp * (0.6 * Math.sin(x * fr + fase) + 0.4 * Math.sin(x * fr * 2.3 + fase * 2))); R(g, x, y, 1, H - y, c); } };
      morro(116, 8, 0.07, 1, '#b8583a'); morro(128, 9, 0.09, 3, '#6a3a2a'); morro(144, 10, 0.06, 5, '#0b5a3c'); morro(160, 6, 0.11, 2, '#073d29');
      if (DL.Arte) DL.Arte.brasao(g, 38, 150, 1, '#ffd27a');
      centro(g, 'SERRA DOURADA', 12, 1, '#ffe6c8');
    },
    'sd-noite'(g) {
      ceu(g, 0, 140, [[0, '#050a18'], [0.6, '#0e1a3a'], [1, '#2a2a5a']]);
      estrelas(g, 90, 120, 11, ['#ffffff', '#cfe0ff', '#ffe6a8']);
      disc(g, 70, 24, 8, '#f4efe0'); disc(g, 73, 22, 7, '#0a1226'); // a lua
      // o prédio: bloco largo com janelas acesas e o letreiro
      R(g, 6, 98, 78, 50, '#1e2a3e'); R(g, 6, 98, 78, 2, '#3a4a64');
      R(g, 30, 88, 30, 12, '#24324a'); R(g, 30, 88, 30, 1, '#4a5a78');
      const r = rnd(5);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) {
        const acesa = r() > 0.3;
        R(g, 10 + i * 8, 106 + j * 9, 5, 5, acesa ? (r() > 0.5 ? '#ffd27a' : '#ffe9b0') : '#2e3c56');
      }
      R(g, 36, 136, 18, 12, '#ffd27a'); R(g, 44, 136, 1, 12, '#b8862a'); // a porta acesa
      texto(g, 'SERRA', 33, 91, 1, '#ffd27a');
      // o gramado e o caminho
      R(g, 0, 148, W, H - 148, '#073d29');
      for (let y = 148; y < H; y++) { const w = 18 + Math.round((y - 148) * 0.9); R(g, 45 - w / 2, y, w, 1, '#3a3a4a'); }
      for (let x = 2; x < W; x += 7) { R(g, x, 146, 1, 2, '#0b5a3c'); R(g, x + 3, 147, 1, 1, '#0b5a3c'); }
      // os postes
      for (const x of [14, 76]) { R(g, x, 128, 1, 20, '#5a6a80'); R(g, x - 1, 127, 3, 2, '#ffe9b0'); disc(g, x, 128, 4, '#ffe9b022'); }
      centro(g, 'SERRA DOURADA', 166, 1, '#ffd27a');
    },
  };

  const cache = {}, quadros = {};
  function quadro(id) {
    if (quadros[id]) return quadros[id];
    if (!ARTE[id] || !DL.Arte) return null; // (a fonte e o brasão vêm de maps/arte.js)
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    ARTE[id](c.getContext('2d'));
    return (quadros[id] = c);
  }
  function imagem(id) {
    if (cache[id]) return cache[id];
    const q = quadro(id);
    if (!q) return '';
    const c = document.createElement('canvas'); c.width = W * K; c.height = H * K;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(q, 0, 0, W * K, H * K);
    try { return (cache[id] = 'url("' + c.toDataURL('image/png') + '")'); } catch (e) { return ''; }
  }

  DL.ShopFundos = { LISTA: LISTA.map((f) => ({ ...f })), imagem, quadro, W, H };
})();
