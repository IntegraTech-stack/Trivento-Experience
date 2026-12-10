/* Trivento Experience — a CHEGADA A CONFINS (BH): o filme curto do começo do jogo (~9 s, botão Pular).
   menu → as nuvens do menu se abrem → ESTE FILME → a entrada do aeroporto, do lado de fora (confins-entrada.js) → o saguão

   É a foto aérea do aeroporto (BH Airport / Google Maps), limpa da interface do Maps e pixelada
   (assets/img/confins-foto.png, 539×360, 56 cores). Nada é redesenhado: a única animação são alguns
   carros passando nas duas pistas da rodovia, cada um na sua faixa e no sentido certo (mão direita).
   As placas que ficam por cima das faixas (pórticos e placas azuis) estão em confins-frente.png e são
   desenhadas depois dos carros.

   Roteiro (segundos depois do Jogar; mude em TL e CAM):
     0,7–4   o filme começa dentro das nuvens do pôr do sol, que se abrem devagar e mostram o aeroporto
     1–8     zoom lento e leve no terminal (1 → 1,32); sombras de nuvem passando, luz de fim de tarde
     7,2–9,4 a câmera mergulha na entrada do terminal (fachada de vidro), os pixels crescem e a luz
             da porta toma a tela
     9,4     o saguão nasce dessa luz, dos pixels grandes até o tamanho normal (~1 s)

   Testar: index.html?mapa=confins               (sem o menu: as nuvens do começo são as de engine/nuvens.js)
           index.html?mapa=confins&t=6&congela=1 congela no segundo 6 (DL.Confins.congela(seg) / (null) solta)

   Pixels sem tremer: a foto é ampliada UMA vez por um número inteiro (vizinho mais próximo, BIG) e cada
   quadro só reduz um pouco essa cópia com suavização ("sharp bilinear"). Com zoom, todo pixel continua do
   mesmo tamanho na tela e o movimento fica liso. Os carros usam o mesmo tamanho de pixel da foto. */
(function () {
  'use strict';
  const DL = window.DL;
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };

  /* ------------------------------------------------------------------ */
  /* A foto                                                              */
  /* ------------------------------------------------------------------ */
  const FOTO = { W: 539, H: 360, img: null, frente: null, ok: 0, erro: false };
  const CREDITO = 'Foto: BH Airport / Google Maps';
  function carrega() {
    if (FOTO.img) return;
    const um = (src, chave) => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => { FOTO.ok++; };
      im.onerror = () => { FOTO.erro = true; console.warn('[Confins] não carregou', src); };
      im.src = src;
      FOTO[chave] = im;
    };
    um('assets/img/confins-foto.png', 'img');
    um('assets/img/confins-frente.png', 'frente');
  }
  const fotoPronta = () => FOTO.ok >= 2;

  /* ------------------------------------------------------------------ */
  /* Roteiro e câmera                                                    */
  /* ------------------------------------------------------------------ */
  const TL = { zoom: [1.0, 8.0], mergulho: [7.2, 9.4], mosaico: [8.45, 9.4], luz: [8.85, 9.4], troca: 9.4, credito: [3.6, 7.9], nuvens: [0.7, 4.0] };
  // centro (pixels da foto) e zoom; zoom 1 = a foto cobrindo a tela
  // (x2, y2, z2): a entrada do terminal, para onde a câmera mergulha no fim
  const CAM = { x0: 269.5, y0: 180, z0: 1, x1: 262, y1: 128, z1: 1.32, x2: 264, y2: 140, z2: 4.4 };
  function camera(t, asp, semMergulho) {
    const e = smooth(TL.zoom[0], TL.zoom[1], t);
    const k = e * e * (3 - 2 * e) * 0.35 + e * 0.65; // começa e termina devagar, sem parar no meio
    let z = lerp(CAM.z0, CAM.z1, k), cx = lerp(CAM.x0, CAM.x1, k), cy = lerp(CAM.y0, CAM.y1, k);
    // o mergulho: começa parado e acelera (zoom multiplicativo); o centro vai até a entrada no ritmo do
    // zoom, então a porta fica no mesmo lugar da tela enquanto cresce
    const m = semMergulho ? 0 : clamp((t - TL.mergulho[0]) / (TL.mergulho[1] - TL.mergulho[0]), 0, 1);
    if (m > 0) {
      const z0 = z;
      z = z0 * Math.pow(CAM.z2 / z0, Math.pow(m, 2.2));
      const p = (1 - z0 / z) / (1 - z0 / CAM.z2);
      cx = lerp(cx, CAM.x2, p); cy = lerp(cy, CAM.y2, p);
    }
    let vw, vh;
    if (asp >= FOTO.W / FOTO.H) { vw = FOTO.W / z; vh = vw / asp; } else { vh = FOTO.H / z; vw = vh * asp; }
    const x = clamp(cx, vw / 2, FOTO.W - vw / 2);
    const y = clamp(cy, vh / 2, FOTO.H - vh / 2);
    return { vx: x - vw / 2, vy: y - vh / 2, vw, vh, z };
  }

  /* ------------------------------------------------------------------ */
  /* As pistas e os carros (tudo em pixels da foto)                       */
  /* ------------------------------------------------------------------ */
  // as quatro linhas brancas de borda da rodovia (retas na foto: y = m·x + b), medidas na foto
  const LIN = { a: [0.3298, 176.4], b: [0.3399, 184.0], c: [0.3491, 201.15], d: [0.3532, 210.65] };
  // 3 faixas em cada pista, entre as linhas tracejadas (medidas na foto: o centro de cada faixa fica a 27%,
  // 53% e 79% da largura entre as duas linhas de borda). Mão direita: na pista de cima os carros vão para a
  // esquerda e na de baixo para a direita (o canteiro central fica à esquerda de quem dirige); a faixa mais
  // rápida é a do lado do canteiro. Carros da mesma faixa têm a mesma velocidade: nunca se encostam.
  const FAIXAS = [
    { de: 'a', ate: 'b', f: 0.27, dir: -1, vel: 17, carros: [[30, 3], [250, 0]] },
    { de: 'a', ate: 'b', f: 0.53, dir: -1, vel: 21, carros: [[120, 1], [395, 4]] },
    { de: 'a', ate: 'b', f: 0.79, dir: -1, vel: 26, carros: [[205, 2], [470, 0]] },
    { de: 'c', ate: 'd', f: 0.27, dir: 1, vel: 26, carros: [[60, 0], [300, 5]] },
    { de: 'c', ate: 'd', f: 0.53, dir: 1, vel: 21, carros: [[170, 1], [380, 3]] },
    { de: 'c', ate: 'd', f: 0.79, dir: 1, vel: 17, carros: [[0, 4], [235, 2]] },
  ];
  for (const fx of FAIXAS) {
    fx.m = lerp(LIN[fx.de][0], LIN[fx.ate][0], fx.f);
    fx.b = lerp(LIN[fx.de][1], LIN[fx.ate][1], fx.f);
    // onde a faixa sai da foto (pela direita ou por baixo), com folga para o carro sumir inteiro
    fx.x0 = -8;
    fx.x1 = Math.min(FOTO.W, (FOTO.H - fx.b) / fx.m) + 8;
    fx.vx = fx.vel / Math.sqrt(1 + fx.m * fx.m); // velocidade ao longo da reta → em x
  }
  // cores tiradas dos carros da própria foto: [carroceria, vidro, teto]
  const CORES = [
    ['#e9e7e2', '#4a5262', '#f7f5f0'], // branco
    ['#b7bbc0', '#454c59', '#cfd2d6'], // prata
    ['#2f3238', '#7d8796', '#44474e'], // preto
    ['#6f747c', '#353b46', '#858a91'], // cinza
    ['#3b4f78', '#9aa6b8', '#4d6390'], // azul
    ['#a5453c', '#3b3f4a', '#bd5a50'], // vermelho
  ];
  // o carro (pixels da foto), do tamanho dos carros da própria foto: 5 × 2, com a linha de baixo um pixel
  // à frente, para seguir a inclinação da pista (desce para a direita). Ao longo do carro:
  // [traseira, teto, vidro da frente, capô] quando vai para a direita; espelhado quando vai para a esquerda.
  // 0 = carroceria, 1 = vidro, 2 = teto
  const SPR = { K: 0, R: 3, mapa: new Map() };
  function desenhoCarro(dir) {
    const tipos = dir > 0 ? [0, 2, 1, 0] : [0, 1, 2, 0], pts = [];
    for (let i = 0; i < 4; i++) {
      pts.push({ x: -2 + i, y: -1, tipo: tipos[i] });
      pts.push({ x: -1 + i, y: 0, tipo: tipos[i] });
    }
    return pts;
  }
  function sprites(K) {
    if (SPR.K === K) return;
    SPR.K = K; SPR.mapa.clear();
    const R = SPR.R, n = 2 * R + 1;
    for (const fx of FAIXAS) {
      const chave = fx.dir > 0 ? 'd' : 'e';
      if (SPR.mapa.has(chave)) { fx.spr = SPR.mapa.get(chave); continue; }
      const pts = desenhoCarro(fx.dir);
      const cores = CORES.map((cor) => {
        const c = mk(n * K, n * K), g = c.getContext('2d');
        for (const p of pts) { g.fillStyle = cor[p.tipo]; g.fillRect((p.x + R) * K, (p.y + R) * K, K, K); }
        return c;
      });
      const sombra = mk(n * K, n * K), sg = sombra.getContext('2d');
      sg.fillStyle = '#10141c';
      for (const p of pts) sg.fillRect((p.x + R) * K, (p.y + R) * K, K, K);
      // (o miolo do desenho fica meio pixel à direita do ponto do carro: desenha com −0,5)
      const s = { cores, sombra, n, R: R + 0.5, Ry: R };
      SPR.mapa.set(chave, s); fx.spr = s;
    }
  }
  // onde está cada carro no instante t (função do tempo: congelar, pular e rever dão sempre o mesmo quadro)
  function carros(t, cb) {
    for (const fx of FAIXAS) {
      const L = fx.x1 - fx.x0;
      for (const [x0, cor] of fx.carros) {
        let x = (x0 + fx.dir * fx.vx * (t + 30)) - fx.x0;
        x = ((x % L) + L) % L + fx.x0;
        cb(fx, x, fx.m * x + fx.b, cor);
      }
    }
  }
  // as placas por cima das faixas (retângulos de confins-frente.png que têm pixel)
  const FRENTE = [[89, 229, 10, 8], [332, 308, 8, 15], [39, 181, 11, 11], [267, 272, 6, 9], [281, 259, 6, 8]];

  /* ------------------------------------------------------------------ */
  /* Desenho                                                             */
  /* ------------------------------------------------------------------ */
  // a foto ampliada por um inteiro (vizinho mais próximo); refeita só quando a tela muda de tamanho
  const BIG = { K: 0, foto: null, frente: null };
  function ampliada(K) {
    if (BIG.K === K) return;
    const fazer = (im) => {
      const c = mk(FOTO.W * K, FOTO.H * K), g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(im, 0, 0, FOTO.W * K, FOTO.H * K);
      return c;
    };
    BIG.foto = fazer(FOTO.img); BIG.frente = fazer(FOTO.frente); BIG.K = K;
    sprites(K);
  }
  function bandaDa(cw, ch) {
    // telas em pé (janela estreita): a foto fica numa faixa de cinema (16:10) no meio
    const asp = cw / ch;
    if (asp >= 1.25) return { x: 0, y: 0, w: cw, h: ch };
    const h = Math.round(cw / 1.6);
    return { x: 0, y: Math.round((ch - h) / 2), w: cw, h };
  }
  /* ------------------------------------------------------------------ */
  /* Ambiente: sombras de nuvem passando devagar, luz de fim de tarde     */
  /* ------------------------------------------------------------------ */
  // a textura das sombras: manchas macias sorteadas sempre iguais (semente fixa), 1 pixel = 4 da foto,
  // e que emenda nas bordas (desenhada repetida enquanto o vento empurra)
  const SOMBRA = { c: null, px: 4, vento: [2.4, 0.9] }; // vento em pixels da foto por segundo
  function texturaSombra() {
    if (SOMBRA.c) return SOMBRA.c;
    const W = 170, H = 120, c = mk(W, H), g = c.getContext('2d');
    let r = 7;
    const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
    for (let i = 0; i < 6; i++) {
      const cx = rnd() * W, cy = rnd() * H, rr = 10 + rnd() * 16;
      for (let j = 0; j < 5; j++) {
        const x = cx + (rnd() - 0.5) * rr * 1.6, y = cy + (rnd() - 0.5) * rr * 0.9, q = rr * (0.5 + rnd() * 0.5);
        for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) {
          const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, q);
          gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = gr; g.fillRect(x + ox - q, y + oy - q, q * 2, q * 2);
        }
      }
    }
    // as manchas somadas viram uma sombra de borda firme mas macia (como sombra de nuvem vista do alto)
    const d = g.getImageData(0, 0, W, H), a = d.data;
    for (let i = 0; i < a.length; i += 4) { const v = a[i + 3] / 255, k = clamp((v - 0.5) / 0.2, 0, 1); a[i] = 26; a[i + 1] = 22; a[i + 2] = 58; a[i + 3] = Math.round(k * k * (3 - 2 * k) * 255); }
    g.putImageData(d, 0, 0);
    return (SOMBRA.c = c);
  }
  function ambiente(o, t, banda, X, Y, s) {
    // sombras de nuvem
    const tx = texturaSombra(), P = SOMBRA.px, TW = tx.width * P, TH = tx.height * P;
    const ox = ((t * SOMBRA.vento[0] - 40) % TW + TW) % TW - TW, oy = ((t * SOMBRA.vento[1] - 25) % TH + TH) % TH - TH;
    o.globalAlpha = 0.12;
    o.imageSmoothingEnabled = true;
    for (let x = ox; x < FOTO.W; x += TW) for (let y = oy; y < FOTO.H; y += TH) o.drawImage(tx, X(x), Y(y), TW * s, TH * s);
    o.globalAlpha = 1;
    // a luz: o sol baixo vem de cima à esquerda (dourado) e os cantos de baixo caem na sombra
    o.imageSmoothingEnabled = true;
    const { x: bx, y: by, w: bw, h: bh } = banda;
    const sol = o.createRadialGradient(bx + bw * 0.08, by - bh * 0.1, 0, bx + bw * 0.08, by - bh * 0.1, bw * 0.75);
    sol.addColorStop(0, 'rgba(255,196,120,0.22)'); sol.addColorStop(0.45, 'rgba(255,170,100,0.07)'); sol.addColorStop(1, 'rgba(255,150,90,0)');
    o.globalCompositeOperation = 'screen'; o.fillStyle = sol; o.fillRect(bx, by, bw, bh);
    o.globalCompositeOperation = 'source-over';
    const vin = o.createRadialGradient(bx + bw * 0.5, by + bh * 0.45, bh * 0.75, bx + bw * 0.5, by + bh * 0.42, bw * 0.78);
    vin.addColorStop(0, 'rgba(60,30,20,0)'); vin.addColorStop(1, 'rgba(60,30,20,0.24)');
    o.fillStyle = vin; o.fillRect(bx, by, bw, bh);
  }

  /* ------------------------------------------------------------------ */
  /* O mergulho na entrada: pixels crescendo em degraus + a luz da porta  */
  /* ------------------------------------------------------------------ */
  const LUZ = 'rgb(255,238,210)';
  const DEGRAUS = [1, 2, 3, 4, 6, 8, 12, 16];
  const MOS = { c: null, g: null };
  // tamanho do bloco (pixels da tela, num degrau fixo) para o progresso p de 0 a 1; escala com a altura
  function bloco(p, h) { const i = Math.min(DEGRAUS.length - 1, Math.floor(p * p * DEGRAUS.length)); return Math.max(1, DEGRAUS[i] * Math.max(1, Math.round(h / 360))); }
  // passa a região da tela por blocos de b×b (a média de cada bloco, desenhada grande)
  function mosaico(o, fonte, x, y, w, h, b) {
    const W = Math.ceil(w / b), H = Math.ceil(h / b);
    if (!MOS.c || MOS.c.width < W || MOS.c.height < H) { MOS.c = mk(Math.max(W, 64), Math.max(H, 64)); MOS.g = MOS.c.getContext('2d'); }
    MOS.g.imageSmoothingEnabled = true; MOS.g.imageSmoothingQuality = 'medium';
    MOS.g.drawImage(fonte, x, y, w, h, 0, 0, W, H);
    o.imageSmoothingEnabled = false;
    o.drawImage(MOS.c, 0, 0, W, H, x, y, W * b, H * b);
  }
  // a foto reduzida por f (cada pixel = a média de f×f da foto), feita uma vez por fator
  const RED = {};
  function fotoReduzida(f) {
    if (RED[f]) return RED[f];
    const W = Math.ceil(FOTO.W / f), H = Math.ceil(FOTO.H / f), c = mk(W, H), g = c.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(FOTO.img, 0, 0, FOTO.W / f, FOTO.H / f);
    return (RED[f] = c);
  }
  const FATORES = [1, 2, 3, 4, 6, 8, 12, 16];
  function fatorMosaico(t) {
    if (semMovimento()) return 1;
    const p = clamp((t - TL.mosaico[0]) / (TL.mosaico[1] - TL.mosaico[0]), 0, 1);
    return FATORES[Math.min(FATORES.length - 1, Math.floor(p * p * FATORES.length))];
  }
  const semMovimento = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function mergulho(o, t, banda, px, py) {
    const pl = smooth(TL.luz[0], TL.luz[1], t);
    if (pl <= 0) return;
    // a luz nasce na porta e se espalha até cobrir tudo
    const R = Math.max(banda.w, banda.h) * (0.15 + pl * 1.3);
    const gr = o.createRadialGradient(px, py, 0, px, py, R);
    gr.addColorStop(0, `rgba(255,238,210,${Math.min(1, pl * 1.3)})`); gr.addColorStop(1, 'rgba(255,238,210,0)');
    o.fillStyle = gr; o.fillRect(banda.x, banda.y, banda.w, banda.h);
    const cheio = smooth(0.6, 1, pl);
    if (cheio > 0) { o.globalAlpha = cheio; o.fillStyle = LUZ; o.fillRect(0, 0, o.canvas.width, o.canvas.height); o.globalAlpha = 1; }
  }

  const NUV = { c: null, g: null };
  function quadro(sc) {
    const o = sc.ctx, cw = sc.canvas.width, ch = sc.canvas.height;
    o.setTransform(1, 0, 0, 1, 0, 0); o.globalAlpha = 1; o.globalCompositeOperation = 'source-over';
    const banda = bandaDa(cw, ch);
    if (banda.y > 0 || !fotoPronta()) { o.fillStyle = '#000'; o.fillRect(0, 0, cw, ch); }
    if (fotoPronta()) {
      const t = S.t, cam = camera(t, banda.w / banda.h), s = banda.w / cam.vw; // pixels da tela por pixel da foto
      // K: o menor inteiro que deixa a redução final ≤ 1 no zoom máximo (máx. 6, para não gastar memória)
      const fim = camera(TL.zoom[1], banda.w / banda.h, true);
      ampliada(clamp(Math.ceil(banda.w / fim.vw - 0.05), 1, 6));
      const K = BIG.K;
      // no mergulho a foto passa do tamanho da cópia ampliada: aí os pixels crescem nítidos (sem borrar)
      const f = fatorMosaico(t);
      o.imageSmoothingQuality = 'low';
      if (f > 1) {
        // os pixels da foto se juntam em blocos de f×f (alinhados à grade da própria foto)
        const m = fotoReduzida(f);
        o.imageSmoothingEnabled = false;
        o.drawImage(m, cam.vx / f, cam.vy / f, cam.vw / f, cam.vh / f, banda.x, banda.y, banda.w, banda.h);
      } else {
        o.imageSmoothingEnabled = s <= K * 1.02;
        o.drawImage(BIG.foto, cam.vx * K, cam.vy * K, cam.vw * K, cam.vh * K, banda.x, banda.y, banda.w, banda.h);
      }
      const X = (x) => banda.x + (x - cam.vx) * s, Y = (y) => banda.y + (y - cam.vy) * s;
      // sombras pequenas (o sol vem de cima à esquerda, como nos aviões da foto), depois os carros
      o.save();
      o.beginPath(); o.rect(banda.x, banda.y, banda.w, banda.h); o.clip();
      if (f === 1) {
      o.globalAlpha = 0.3;
      carros(t, (fx, x, y) => { const sp = fx.spr, n = sp.n; o.drawImage(sp.sombra, X(x - sp.R + 0.6), Y(y - sp.Ry + 0.55), n * s, n * s); });
      o.globalAlpha = 1;
      carros(t, (fx, x, y, cor) => { const sp = fx.spr, n = sp.n; o.drawImage(sp.cores[cor], X(x - sp.R), Y(y - sp.Ry), n * s, n * s); });
      // as placas que passam por cima das faixas
      for (const [x, y, w, h] of FRENTE) o.drawImage(BIG.frente, x * K, y * K, w * K, h * K, X(x), Y(y), w * s, h * s);
      }
      if (S.amb !== false) ambiente(o, t, banda, X, Y, s);
      o.restore();
      mergulho(o, t, banda, X(CAM.x2), Y(CAM.y2));
    }
    // o filme abre dentro das nuvens do pôr do sol (engine/nuvens.js), que se abrem devagar sobre o aeroporto
    // (depois do menu as nuvens dele saem primeiro e estas ficam por baixo: parece descer por duas camadas)
    if (S.t < TL.nuvens[1] + 0.2 && DL.Nuvens) {
      const k = Math.max(1, Math.round(banda.h / 360)), W = Math.ceil(banda.w / k), H = Math.ceil(banda.h / k);
      if (!NUV.c || NUV.c.width !== W || NUV.c.height !== H) { NUV.c = mk(W, H); NUV.g = NUV.c.getContext('2d'); }
      NUV.g.clearRect(0, 0, W, H);
      DL.Nuvens.desenha(NUV.g, W, H, clamp((S.t - TL.nuvens[0]) / (TL.nuvens[1] - TL.nuvens[0]), 0, 1), // linear: nuvens.js já suaviza
         1 + S.t * 0.3, performance.now() / 1000);
      o.imageSmoothingEnabled = false;
      o.drawImage(NUV.c, 0, 0, W, H, banda.x, banda.y, W * k, H * k);
    }
    // o crédito fica no canto de baixo da foto (numa janela estreita a foto é uma faixa no meio da tela)
    if (credito) {
      const r = sc.canvas.getBoundingClientRect(), k = r.height / ch, folga = Math.round((ch - banda.y - banda.h) * k);
      const pos = folga > 0 ? folga + 8 + 'px' : 'calc(7vh + 8px)';
      if (credito.style.bottom !== pos) credito.style.bottom = pos;
    }
    // pular: escurece rápido
    if (S.skipAt != null) { const a = smooth(S.skipAt, S.skipAt + 0.35, S.tReal); if (a > 0) { o.globalAlpha = a; o.fillStyle = '#000'; o.fillRect(0, 0, cw, ch); o.globalAlpha = 1; } }
  }

  /* ------------------------------------------------------------------ */
  /* O crédito da foto                                                    */
  /* ------------------------------------------------------------------ */
  let credito = null;
  function mostraCredito(on) {
    if (on && !credito) {
      credito = document.createElement('div');
      credito.className = 'confins-credito';
      credito.textContent = CREDITO;
      ($('cutscene') || document.body).appendChild(credito);
    } else if (!on && credito) { credito.remove(); credito = null; }
  }

  /* ------------------------------------------------------------------ */
  /* A passagem para o saguão                                             */
  /* ------------------------------------------------------------------ */
  // A tela já está toda na cor da luz. Uma camada dessa cor cobre o jogo enquanto o saguão carrega por
  // baixo; quando ele já desenhou, a camada passa a mostrar o saguão em blocos grandes que diminuem em
  // degraus até o tamanho normal, enquanto a luz se apaga (~1 s).
  // o saguão (fonte) em blocos que diminuem em degraus, sob a luz que se apaga; p de 0 a 1
  function revela(g, fonte, p) {
    const c = g.canvas;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
    const b = semMovimento() ? 1 : bloco(1 - Math.min(1, p / 0.85), c.height);
    if (b > 1) mosaico(g, fonte, 0, 0, c.width, c.height, b);
    else { g.imageSmoothingEnabled = false; g.drawImage(fonte, 0, 0); }
    const q = Math.max(0, 1 - p / 0.6), luz = q * q; // a luz cai rápido no começo: os blocos grandes aparecem
    if (luz > 0) { g.globalAlpha = luz; g.fillStyle = LUZ; g.fillRect(0, 0, c.width, c.height); g.globalAlpha = 1; }
  }
  let saida = null;
  function troca(game) {
    if (S.trocou) return;
    S.trocou = true;
    const fonte = game.scene.canvas, c = mk(fonte.width, fonte.height), g = c.getContext('2d');
    c.className = 'confins-entrada';
    const cola = () => { const r = fonte.getBoundingClientRect(); Object.assign(c.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' }); };
    cola();
    g.fillStyle = LUZ; g.fillRect(0, 0, c.width, c.height);
    if (saida) saida.remove();
    saida = c;
    document.body.appendChild(c);
    const DUR = 1200, inicio = performance.now();
    let r0 = 0, vistos = 0;
    const tira = () => { c.remove(); if (saida === c) saida = null; };
    const passo = (agora) => {
      if (saida !== c) return;
      const m = DL.game && DL.game.map;
      if (!r0) {
        if (m && m.id !== 'confins' && ++vistos >= 3) r0 = agora; // o saguão já desenhou alguns quadros
        else if (agora - inicio > 5000) return tira();
        else return requestAnimationFrame(passo);
      }
      const p = clamp((agora - r0) / DUR, 0, 1);
      if (c.width !== fonte.width || c.height !== fonte.height) { c.width = fonte.width; c.height = fonte.height; }
      cola();
      revela(g, fonte, p);
      if (p >= 1) return tira();
      requestAnimationFrame(passo);
    };
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (S.game === game && game.map && game.map.id === 'confins') game.loadMap(DEPOIS());
      requestAnimationFrame(passo);
    }));
  }

  /* ------------------------------------------------------------------ */
  /* O mapa                                                               */
  /* ------------------------------------------------------------------ */
  const S = { t: 0, tReal: 0, skipAt: null, done: false, trocou: false, game: null, congelado: null, semMenu: false };
  // depois do filme: o lado de fora do aeroporto (confins-entrada.js); sem ele, o saguão como antes
  const DEPOIS = () => (DL.MAPS['confins-entrada'] ? 'confins-entrada' : 'aeroporto');
  const portraitBlocked = () => document.documentElement.classList.contains('is-portrait-blocked');
  function pular() { if (S.skipAt == null && !S.trocou) S.skipAt = S.tReal; }
  carrega();
  DL.registerMap({
    id: 'confins',
    name: 'Aeroporto de Confins',
    tiles: ['###', '#.#', '###'],
    items: [],
    spawn: [1, 1],
    enter(game) {
      carrega();
      const q = new URLSearchParams(location.search), aqui = q.get('mapa') === 'confins';
      Object.assign(S, { t: 0, tReal: 0, skipAt: null, done: false, trocou: false, game, congelado: null });
      S.semMenu = !(DL.Menu && DL.Menu.aberto);
      if (aqui) {
        const t0 = parseFloat(q.get('t'));
        if (t0 > 0) S.t = Math.min(t0, TL.troca - 0.05);
        if (q.get('congela') === '1') S.congelado = S.t;
      }
      game.locked = true;
      game.player.hidden = true;
      document.body.classList.add('in-cutscene');
      $('cutscene').hidden = false;
      $('cutSkip').onclick = pular;
      mostraCredito(true);
      game.scene.drawInstead = () => { quadro(game.scene); return true; };
    },
    update(game, dt) {
      if (S.done) return;
      // o filme espera o Jogar do menu (e o celular deitar, se estiver em pé) e a foto carregar
      // (e a tela de carregamento sair: senão as nuvens se abririam escondidas atrás dela)
      const carregando = window.VentiPreload && !window.VentiPreload.complete;
      const espera = DL.menuEspera || carregando || portraitBlocked() || !fotoPronta();
      const d = Math.min(dt, 0.05);
      S.tReal += d;
      if (S.congelado != null) S.t = S.congelado;
      else if (!espera) S.t += d;
      if (S.skipAt != null && S.tReal >= S.skipAt + 0.38) { S.done = true; game.goTo(DEPOIS()); return; }
      if (FOTO.erro && !fotoPronta()) { S.done = true; game.loadMap(DEPOIS()); return; } // sem a foto: direto à entrada
      if (credito) credito.classList.toggle('is-on', S.t >= TL.credito[0] && S.t < TL.credito[1]);
      if (S.congelado == null && S.t >= TL.troca) { S.done = true; troca(game); }
    },
    key(game, ev) {
      if (ev.type === 'keydown' && (ev.code === 'Escape' || ev.code === 'Enter' || ev.code === 'Space') && !(DL.Menu && DL.Menu.aberto)) pular();
      ev.preventDefault();
      return true;
    },
    leave(game) {
      game.scene.drawInstead = null;
      document.body.classList.remove('in-cutscene');
      $('cutscene').hidden = true;
      $('cutSkip').onclick = null;
      mostraCredito(false);
      S.done = true; S.game = null;
    },
  });

  DL.Confins = {
    S, TL, CAM, FAIXAS, FRENTE, camera,
    // (menu.js) o Jogar só aparece quando a foto já carregou
    pronto: () => fotoPronta() || FOTO.erro,
    congela(t) { S.congelado = t == null ? null : clamp(+t, 0, TL.troca - 0.01); if (t != null) S.t = S.congelado; },
    rever() { if (DL.game) DL.game.loadMap('confins'); },
    // (testes) desenha o instante t já, sem esperar o próximo quadro; e onde cada carro está
    _desenha(t) { if (t != null) { S.congelado = t; S.t = t; } const g = DL.game; if (g && g.scene && g.map && g.map.id === 'confins') quadro(g.scene); if (credito) credito.classList.toggle('is-on', S.t >= TL.credito[0] && S.t < TL.credito[1]); },
    _sombra() { const c = texturaSombra(), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0, m = 0; for (let i = 3; i < d.length; i += 4) { m += d[i]; if (d[i] > 128) n++; } return [n / (d.length / 4), m / 255 / (d.length / 4)]; },
    _revela(p) { const f = DL.game.scene.canvas; let c = document.getElementById('confinsTeste'); if (!c) { c = mk(f.width, f.height); c.id = 'confinsTeste'; c.className = 'confins-entrada'; Object.assign(c.style, { left: 0, top: 0, width: '100%', height: '100%' }); document.body.appendChild(c); } revela(c.getContext('2d'), f, p); },
    _carros(t) { const l = []; carros(t, (fx, x, y, cor) => l.push({ x, y, cor, dir: fx.dir, f: fx.f, de: fx.de })); return l; },
  };
})();
