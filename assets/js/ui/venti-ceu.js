/* Venti Experience — o céu de pôr do sol, as nuvens e o bonequinho da Trivento das telas de fora do jogo
   (carregamento e instalação do app). Roda ANTES dos scripts do jogo (está no <head>), por isso é
   independente do DL.CeuMenu — mas usa as mesmas cores do menu, para a passagem ficar sem emenda.

   VentiCeu.ceu(canvas)      céu + nuvens andando, em pixel art, cobrindo o canvas inteiro → { stop() }
   VentiCeu.mascote(canvas)  o bonequinho (camisa rosa da Trivento) acenando e dançando numa nuvem → { stop() }
   Os dois param sozinhos com a aba escondida e ficam parados com prefers-reduced-motion. */
(function () {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const rng = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const calmo = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // as cores do céu e das nuvens do menu (assets/js/ui/menu.js)
  const CEU = ['#1e1630', '#3a1e48', '#682a52', '#a8323e', '#d8502e', '#f07a2a', '#f9a83a', '#fdd46a', '#fff3c0'].map(rgb);
  const PALETAS = [
    ['#fdeab0', '#f9c670', '#f2a04c', '#e2763a', '#c4503c'],
    ['#fff3c0', '#fdd46a', '#f6a060', '#e06a6a', '#a83a54'],
    ['#fff6d2', '#f8d8a8', '#f09a7a', '#c8546e', '#74305c'],
  ].map((p) => p.map(rgb));

  // um laço de animação que dorme com a aba escondida
  function laco(desenha) {
    let raf = 0, vivo = true, t0 = performance.now();
    const quadro = (agora) => { if (!vivo) return; desenha((agora - t0) / 1000); raf = requestAnimationFrame(quadro); };
    const vis = () => { cancelAnimationFrame(raf); if (vivo && !document.hidden && !calmo()) raf = requestAnimationFrame(quadro); };
    document.addEventListener('visibilitychange', vis);
    desenha(0);
    if (!calmo()) raf = requestAnimationFrame(quadro);
    return { stop() { vivo = false; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); } };
  }

  /* ------------------------------------------------------------------ */
  /* Nuvem: bolas apoiadas numa base reta, sombreada em faixas           */
  /* ------------------------------------------------------------------ */
  function fazNuvem(seed, w, h, pal) {
    const r = rng(seed), base = h * 0.78, cs = [];
    const n = 4 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, meio = 1 - Math.abs(u - 0.5) * 2;
      const cx = w * (0.12 + u * 0.76);
      let rad = h * (0.2 + 0.26 * meio * (0.6 + 0.4 * r()));
      rad = Math.min(rad, cx - 1, w - 1 - cx, base - 1);
      cs.push([cx, base - rad * (0.3 + 0.5 * r() * meio), rad]);
    }
    const c = mk(w, h), g = c.getContext('2d'), img = g.createImageData(w, h), d = img.data;
    const dentro = (x, y) => { if (y > base) return -1; let t = -1; for (const k of cs) { const dx = x - k[0], dy = y - k[1]; if (dx * dx + dy * dy <= k[2] * k[2]) t = (y - (k[1] - k[2])) / (2 * k[2]); } return t; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t = dentro(x, y);
      if (t < 0) continue;
      const f = 0.55 * t + 0.45 * (y / base) + (BAYER[(x & 3) + (y & 3) * 4] / 16 - 0.5) * 0.1;
      let k = f < 0.25 ? 0 : f < 0.47 ? 1 : f < 0.67 ? 2 : f < 0.85 ? 3 : 4;
      if (dentro(x, y - 1) < 0) k = 0; // o fio de luz no topo
      const col = pal[k], o = (y * w + x) * 4;
      d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  function fazCeu(W, H) {
    const c = mk(W, H), g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data;
    const sx = W * 0.5, sy = H * 0.5;
    for (let y = 0, o = 0; y < H; y++) {
      const yn = y / H, base = yn < 0.55 ? 1.6 + 3.4 * (yn / 0.55) : 5 - 2.6 * ((yn - 0.55) / 0.45);
      for (let x = 0; x < W; x++, o += 4) {
        const dx = (x - sx) / (H * 0.95), dy = (y - sy) / (H * 0.6);
        const v = base + 3.4 * Math.exp(-(dx * dx + dy * dy) * 2.4);
        const col = CEU[clamp(Math.floor(v + 0.5 + (BAYER[(x & 3) + (y & 3) * 4] / 16 - 0.5) * 0.6), 0, 8)];
        d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  // 3 camadas: longe (douradas, devagar) → perto (rosadas, rápidas)
  let NUVENS = null;
  function nuvens() {
    if (NUVENS) return NUVENS;
    NUVENS = [];
    const r = rng(77);
    const camadas = [{ n: 6, w: [44, 70], v: 3 }, { n: 5, w: [70, 104], v: 6 }, { n: 4, w: [110, 150], v: 11 }];
    camadas.forEach((c, l) => {
      for (let i = 0; i < c.n; i++) {
        const w = Math.round(c.w[0] + r() * (c.w[1] - c.w[0])), h = Math.round(w * 0.38);
        NUVENS.push({ img: fazNuvem(500 + l * 40 + i * 7, w, h, PALETAS[l]), l, v: c.v * (0.8 + r() * 0.4), x: r(), y: r(), ph: r() * 6.28 });
      }
    });
    return NUVENS;
  }

  function ceu(canvas) {
    const g = canvas.getContext('2d');
    let W = 0, H = 0, fundo = null;
    function medir() {
      const cw = canvas.clientWidth || innerWidth, ch = canvas.clientHeight || innerHeight;
      const px = Math.max(2, Math.round(ch / 180)); // ~180 pixels de altura, como o menu
      W = Math.ceil(cw / px); H = Math.ceil(ch / px);
      canvas.width = W; canvas.height = H;
      fundo = fazCeu(W, H);
      g.imageSmoothingEnabled = false;
    }
    medir();
    const lista = nuvens();
    const anda = laco((t) => {
      g.drawImage(fundo, 0, 0);
      for (const n of lista) {
        const iw = n.img.width, faixa = W + iw;
        const x = Math.round(((n.x * faixa + t * n.v) % faixa) - iw);
        // longe fica perto do horizonte (meio), perto se espalha mais para baixo
        const y = Math.round(H * (0.18 + n.l * 0.16 + n.y * 0.42) + Math.sin(t * 0.6 + n.ph) * 1.2);
        g.drawImage(n.img, x, y);
      }
    });
    addEventListener('resize', medir);
    return { stop() { anda.stop(); removeEventListener('resize', medir); } };
  }

  /* ------------------------------------------------------------------ */
  /* O bonequinho da Trivento: boné e camisa rosa, logo branco no peito  */
  /* ------------------------------------------------------------------ */
  const COR = {
    contorno: '#2a0f2e', rosa: '#fe0178', rosaEsc: '#b3004f', rosaClaro: '#ff7ab8', pele: '#f2c29a', peleEsc: '#d89a72',
    cabelo: '#3a2418', calca: '#2b2d5a', calcaEsc: '#1d1e40', tenis: '#f4f4f4', branco: '#ffffff',
  };
  const MW = 56, MH = 52, CX = 28, CHAO = 40;
  const NUVEM_PE = [];
  // a nuvenzinha embaixo dos pés (fixa)
  (function () { const r = rng(9); for (let i = 0; i < 7; i++) NUVEM_PE.push([10 + i * 6 + r() * 2, 3 + r() * 3]); })();

  function braco(g, ox, oy, lado, ang, len) {
    // ang em graus: 0 = para baixo, 90 = para o lado, 180 = para cima
    const a = (ang * Math.PI) / 180, sx = Math.sin(a) * lado, sy = Math.cos(a);
    for (let k = 0; k <= len; k++) {
      const x = Math.round(ox + sx * k), y = Math.round(oy + sy * k);
      g.fillStyle = k < 3 ? COR.rosa : COR.pele;
      g.fillRect(x, y, 2, 2);
    }
    // a mão um pouco maior
    g.fillStyle = COR.pele;
    g.fillRect(Math.round(ox + sx * len) - 1 + (lado > 0 ? 1 : 0), Math.round(oy + sy * len) - 1, 3, 3);
  }

  function desenhaMascote(g, t, calado) {
    g.clearRect(0, 0, MW, MH);
    // ciclo de 6 s: acena 2,6 s → dança 3,4 s
    const ciclo = calado ? 0 : t % 6, dancando = ciclo > 2.6;
    const batida = Math.floor((ciclo - 2.6) / 0.32), par = batida % 2 === 0;
    const ginga = dancando ? (par ? -1 : 1) : 0;
    const b = dancando ? (par ? 1 : -1) : 0; // o corpo sobe e desce na batida
    const x0 = CX + ginga;

    // pernas (do quadril ao chão) e tênis; dançando, uma perna levanta de cada vez
    const ergueE = dancando && par ? 2 : 0, ergueD = dancando && !par ? 2 : 0;
    const quadril = 26 + b;
    g.fillStyle = COR.calca;
    g.fillRect(x0 - 3, quadril, 3, CHAO - 2 - quadril - ergueE);
    g.fillRect(x0 + 1, quadril, 3, CHAO - 2 - quadril - ergueD);
    g.fillStyle = COR.calcaEsc;
    g.fillRect(x0 + 3, quadril, 1, CHAO - 2 - quadril - ergueD);
    g.fillStyle = COR.tenis;
    g.fillRect(x0 - 5, CHAO - 2 - ergueE, 5, 2);
    g.fillRect(x0 + 1, CHAO - 2 - ergueD, 5, 2);

    // tronco: camisa rosa com sombra e o logo da Trivento (triângulo branco) no peito
    const topo = 17 + b;
    g.fillStyle = COR.rosa; g.fillRect(x0 - 5, topo, 10, 10);
    g.fillStyle = COR.rosaEsc; g.fillRect(x0 + 3, topo + 1, 2, 9); g.fillRect(x0 - 5, topo + 9, 10, 1);
    g.fillStyle = COR.branco;
    g.fillRect(x0 - 2, topo + 3, 5, 1); g.fillRect(x0 - 1, topo + 4, 1, 1); g.fillRect(x0 + 1, topo + 4, 1, 1); g.fillRect(x0, topo + 5, 1, 1);

    // braços
    let angE, angD;
    if (!dancando) { // acenando: braço direito no alto, a mão vai e volta
      angD = 150 + Math.sin(t * 11) * 22;
      angE = 12;
    } else { // dançando: os braços se alternam lá em cima / cá embaixo
      const k = (Math.sin((ciclo - 2.6) * (Math.PI / 0.32)) + 1) / 2;
      angE = 30 + 130 * k; angD = 160 - 130 * k;
    }
    braco(g, x0 - 6, topo + 1, -1, angE, 8);
    braco(g, x0 + 4, topo + 1, 1, angD, 8);

    // cabeça
    const cy = 7 + b, hx = x0 - 4;
    g.fillStyle = COR.pele; g.fillRect(hx, cy + 2, 8, 8);
    g.fillStyle = COR.peleEsc; g.fillRect(hx + 7, cy + 3, 1, 7);
    g.fillStyle = COR.cabelo; g.fillRect(hx - 1, cy + 3, 1, 4); g.fillRect(hx + 8, cy + 3, 1, 3);
    // boné rosa com aba e bolinha branca (o logo)
    g.fillStyle = COR.rosa; g.fillRect(hx - 1, cy - 1, 10, 4);
    g.fillStyle = COR.rosaClaro; g.fillRect(hx, cy - 1, 4, 1);
    g.fillStyle = COR.rosaEsc; g.fillRect(hx - 2, cy + 2, 12, 1);
    g.fillStyle = COR.branco; g.fillRect(hx + 3, cy, 2, 1);
    // olhos (piscam de vez em quando), bochechas e sorriso (boca aberta dançando)
    const pisca = !calado && t % 3.2 > 3.08;
    g.fillStyle = COR.contorno;
    if (pisca) { g.fillRect(hx + 2, cy + 5, 1, 1); g.fillRect(hx + 5, cy + 5, 1, 1); }
    else { g.fillRect(hx + 2, cy + 4, 1, 2); g.fillRect(hx + 5, cy + 4, 1, 2); }
    g.fillStyle = COR.rosaClaro; g.fillRect(hx + 1, cy + 6, 1, 1); g.fillRect(hx + 6, cy + 6, 1, 1);
    g.fillStyle = COR.contorno;
    if (dancando) { g.fillRect(hx + 3, cy + 7, 2, 2); }
    else { g.fillRect(hx + 2, cy + 7, 1, 1); g.fillRect(hx + 3, cy + 8, 2, 1); g.fillRect(hx + 5, cy + 7, 1, 1); }

    contorno(g);
    cenario(g, t, calado, x0);
  }

  /* O jogador do jogo (DL.charFrame, assets/js/engine/sprites.js) com a roupa da Trivento: as poses
     'wave'/'waveB' e 'danceA'/'danceB' já existem na folha do personagem. Só fica disponível depois que
     os scripts do jogo carregaram (a tela de instalação abre depois disso); antes, vale o desenho acima. */
  const ROUPA_TRIVENTO = { shirt: '#fe0178', badge: '#ffffff', lanyard: '#ff7ab8' };
  let QUADROS = null;
  function quadrosJogador() {
    if (QUADROS) return QUADROS;
    const DL = window.DL;
    if (!DL || !DL.charFrame || !DL.LOOKS || !DL.LOOKS.player) return null;
    const L = Object.assign({}, DL.LOOKS.player, ROUPA_TRIVENTO);
    QUADROS = {};
    for (const p of ['idle', 'wave', 'waveB', 'danceA', 'danceB']) {
      QUADROS[p] = DL.charFrame(L, 'down', p, false);
      QUADROS[p + '-pisca'] = DL.charFrame(L, 'down', p, true);
    }
    return QUADROS;
  }
  function desenhaJogador(g, t, calado, Q) {
    g.clearRect(0, 0, MW, MH);
    const ciclo = calado ? 0 : t % 6, dancando = ciclo > 2.6;
    const pose = calado ? 'idle' : dancando ? (Math.floor((ciclo - 2.6) / 0.32) % 2 ? 'danceB' : 'danceA') : (Math.floor(t / 0.22) % 2 ? 'waveB' : 'wave');
    const pisca = !calado && t % 3.2 > 3.06;
    const img = Q[pose + (pisca ? '-pisca' : '')];
    // o sprite tem 22x31 com os pés em y=29 (DL.CHAR.AY): os pés ficam em cima da nuvenzinha
    const ax = (window.DL.CHAR && window.DL.CHAR.AX) || 11, ay = (window.DL.CHAR && window.DL.CHAR.AY) || 29;
    g.drawImage(img, CX - ax, CHAO - ay - 1);
    cenario(g, t, calado, CX);
  }

  // nuvenzinha embaixo dos pés + notinhas da dança / brilhinho do aceno
  function cenario(g, t, calado, x0) {
    const ciclo = calado ? 0 : t % 6, dancando = ciclo > 2.6, par = Math.floor((ciclo - 2.6) / 0.32) % 2 === 0;
    for (const [x, r] of NUVEM_PE) {
      g.fillStyle = '#f9c670'; disco(g, x, CHAO + 4, r + 1);
      g.fillStyle = '#fff3c0'; disco(g, x, CHAO + 3, r);
    }
    g.fillStyle = '#e2763a'; g.fillRect(9, CHAO + 7, 39, 1);
    if (dancando) {
      const s = (ciclo - 2.6) % 1.2, y = Math.round(14 - s * 8);
      nota(g, par ? 8 : 44, y, '#fff3c0');
      nota(g, par ? 46 : 6, Math.round(y + 6), '#ff7ab8');
    } else if (!calado) {
      if (Math.sin(t * 11) > 0.7) { g.fillStyle = '#fff3c0'; g.fillRect(x0 + 13, 6, 1, 3); g.fillRect(x0 + 12, 7, 3, 1); }
    }
  }
  function disco(g, cx, cy, r) {
    for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j)); g.fillRect(Math.round(cx - w), Math.round(cy + j), 2 * w + 1, 1); }
  }
  function nota(g, x, y, cor) {
    g.fillStyle = cor;
    g.fillRect(x, y + 3, 2, 2); g.fillRect(x + 1, y, 1, 4); g.fillRect(x + 2, y, 2, 1);
  }
  // contorno escuro de 1 px em volta de tudo que já foi desenhado (o estilo dos sprites do jogo)
  function contorno(g) {
    const img = g.getImageData(0, 0, MW, MH), d = img.data, sol = new Uint8Array(MW * MH);
    for (let i = 0; i < MW * MH; i++) sol[i] = d[i * 4 + 3] > 0 ? 1 : 0;
    const c = rgb(COR.contorno);
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const i = y * MW + x;
      if (sol[i]) continue;
      if ((x > 0 && sol[i - 1]) || (x < MW - 1 && sol[i + 1]) || (y > 0 && sol[i - MW]) || (y < MH - 1 && sol[i + MW])) {
        d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  }

  function mascote(canvas) {
    canvas.width = MW; canvas.height = MH;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    const parado = calmo();
    return laco((t) => { const Q = quadrosJogador(); if (Q) desenhaJogador(g, t, parado, Q); else desenhaMascote(g, t, parado); });
  }

  window.VentiCeu = { ceu, mascote };
})();
