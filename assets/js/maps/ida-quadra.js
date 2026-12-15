/* Trivento Experience — a IDA PARA A QUADRA (cutscene de ~17 s, só se assiste, botão "Pular").
   Toca quando o jogador entra na quadra pela bola da Aula 4 (faculdade-salas.js) e termina no mapa
   quadra-futsal, onde ficam os minigames de Educação Física (vôlei e xadrez).
     1 Saída    (0–4 s)   o jogador e três alunos saem pela porta da Serra Dourada; a câmera desce da fachada até eles
     2 Embarque (4–8 s)   a Kombi da Trivento parada na frente: a porta abre, todos entram, a porta fecha, ela parte
     3 Chegada  (8–12 s)  plano aberto do Ginásio Poliesportivo de Canaã dos Carajás; a Kombi chega e para
     4 Entrada  (12–17 s) descem, passam pelo portão da grade e entram pela porta; escurece e abre a quadra
   O ginásio é a FOTO REAL (o print do usuário) endireitada, reduzida para o pixel do jogo, com a paleta
   fechada e redesenhada por cima (venezianas, faixa e letreiro, janelas, pavilhão, cobogó, postes):
   assets/img/ginasio.png. As camadas da frente (palmeiras, pátio, grade com portão, canteiro, calçada,
   rua) são desenhadas aqui, para alunos, carros e a Kombi passarem na frente ou atrás de cada uma.
   Tudo é desenhado num buffer em pixels do mundo e ampliado por um número INTEIRO (k): pixel art nítida. */
(function () {
  'use strict';
  const DL = window.DL, R = DL.R;
  const $ = (id) => document.getElementById(id);
  const A = () => DL.Arte;
  const DESTINO = 'quadra-futsal', SPAWN = [4, 9];
  const TL = { c2: 4, c3: 8, c4: 12, escurece: 15.9, fim: 17 };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, t) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  /* ------------------------------------------------------------------ */
  /* A foto do ginásio (pixel art pronta) e as cores                    */
  /* ------------------------------------------------------------------ */
  const GIN = new Image();
  let ginPronto = false;
  GIN.onload = () => { ginPronto = true; };
  GIN.src = 'assets/img/ginasio.png';
  const GW = 510, GH = 179;                       // o tamanho da imagem: o chão do prédio fica em y 172..179
  const PORTA_G = { x: 159, a: 151, b: 167, y0: 134, y1: 178 }; // a porta de vidro do pavilhão (onde entram)

  const C = {
    ceu: ['#5fa6e3', '#76b4e9', '#8dc2ee', '#a6d0f2', '#c0def5'], nuvem: '#ffffff', nuvem2: '#e3eef8', nuvem3: '#c9dcee',
    serra1: '#7f9fb4', serra2: '#97b5c4', mato: '#4f8a3a', mato2: '#3f7330', mato3: '#6aa346',
    asfalto: '#4a4d55', asfalto2: '#53565e', faixa: '#ece4c6', meiofio: '#d8d2c4', meiofio2: '#a49e92',
    calcada: '#d9d3c5', calcada2: '#c6bfb0', tatil: '#d8b84a', piso: '#c8c3b6', piso2: '#b4aea0',
    grama: '#5d9a3e', grama2: '#4b8232', grade: '#2f5a3e', grade2: '#477a59', flor: ['#e2552e', '#f08a3c', '#d93a4a', '#f3c24a'],
    tronco: '#8a7a5c', tronco2: '#6e6048', folha: '#4f8a3a', folha2: '#3a6b2c', folha3: '#78b24f',
    rosa: '#fe0178', rosaE: '#b3004f', branco: '#f6f7fa', branco2: '#d9dde4', vidro: '#26304a', vidro2: '#6b7da3', k: '#1d1e24',
    pneu: '#22242a', aro: '#b4bbc5', poeira: ['#d9c7a0', '#c8b28a', '#b39d77'],
  };
  const OLHOS = [
    { skin: '#8d5a3b', hair: '#0f0b0a', hairStyle: 'buzz', shirt: '#2f6a4a', pants: '#3b4250', shoes: '#16181d' },
    { skin: '#f2c8a0', hair: '#6b4a2a', hairStyle: 'long', shirt: '#c4b5fd', pants: '#2a3140', shoes: '#eceff3' },
    { skin: '#e0ac7e', hair: '#2a1c16', hairStyle: 'curly', shirt: '#f2c14e', pants: '#1f2430', shoes: '#c8262e' },
  ];

  /* ------------------------------------------------------------------ */
  /* Estado                                                              */
  /* ------------------------------------------------------------------ */
  const S = { t: 0, done: false, skipAt: null, folhas: null, buf: null, bg: null, mos: null, tmp: null, disparou: {}, som: null };
  function folhas() {
    const eu = DL.meuLook ? DL.meuLook() : DL.LOOKS && DL.LOOKS.player;
    if (!S.folhas || S.folhas.eu !== eu) S.folhas = { eu, f: [eu, ...OLHOS].map((l) => DL.makeSheet(l)) };
    return S.folhas.f;
  }

  /* ------------------------------------------------------------------ */
  /* Peças desenhadas (cacheadas)                                        */
  /* ------------------------------------------------------------------ */
  const CACHE = {};
  function feito(nome, w, h, fn) { if (!CACHE[nome]) { const c = DL.mk(w, h); fn(c.getContext('2d')); CACHE[nome] = c; } return CACHE[nome]; }
  // a grade do ginásio: um módulo de 40 px (poste + tela em losango, transparente nos furos)
  const GRADE_H = 26;
  function moduloGrade() {
    return feito('grade', 40, GRADE_H, (g) => {
      for (let y = 2; y < GRADE_H; y++) for (let x = 0; x < 40; x++) if ((x + y) % 4 === 0 || (x - y + 400) % 4 === 0) R(g, x, y, 1, 1, (x + y) % 8 === 0 ? C.grade2 : 'rgba(47,90,62,0.75)');
      R(g, 0, 0, 40, 2, C.grade); R(g, 0, 2, 40, 1, C.grade2);
      R(g, 0, 0, 2, GRADE_H, C.grade); R(g, 1, 0, 1, GRADE_H, C.grade2);
    });
  }
  // o canteiro (flores vermelhas e laranja da foto) na frente da grade
  function moduloCanteiro() {
    return feito('canteiro', 64, 7, (g) => {
      R(g, 0, 0, 64, 7, C.grama2);
      for (let i = 0; i < 64; i++) { const h = hash(i * 3.1); R(g, i, Math.floor(h * 2), 1, 2, h > 0.5 ? C.grama : C.mato2); }
      for (let i = 0; i < 26; i++) { const x = Math.floor(hash(i + 7) * 62), y = Math.floor(hash(i + 31) * 4); R(g, x, y, 2, 2, C.flor[i % 4]); R(g, x, y, 1, 1, '#ffd3a8'); }
      R(g, 0, 6, 64, 1, C.meiofio2);
    });
  }
  // a Kombi da Trivento (de lado, frente para a direita): 76 x 38 (um pouco mais alta que um aluno)
  const KW = 76, KH = 38, PORTA_K = { a: 27, b: 43, y0: 9, y1: 33 }; // a porta de correr
  function kombiCorpo() {
    return feito('kombi', KW, KH, (g) => {
      // 1) a silhueta: teto bem arredondado na frente (o "nariz" da Kombi), traseira reta com canto redondo
      const BASE = 33, CINTA = 19;
      const faixa = (y) => {
        const tras = y < 6 ? 6 - Math.round(Math.sqrt(36 - (6 - y) * (6 - y))) : y > BASE - 2 ? 1 : 0;
        const fr = y < 10 ? 10 - Math.round(Math.sqrt(100 - (10 - y) * (10 - y))) : y > BASE - 2 ? 1 : y > 24 ? 0 : 0;
        return [tras, KW - fr];
      };
      const forma = (x, y) => { if (y < 1 || y > BASE) return false; const [a, b] = faixa(y); return x >= a && x < b; };
      for (let y = 1; y <= BASE; y++) {
        const [a, b] = faixa(y);
        const cor = y < 3 ? '#ffffff' : y < CINTA - 1 ? (y > CINTA - 4 ? '#e4e7ed' : '#f4f5f8') : y === CINTA - 1 ? '#c9ced6' : y === CINTA ? '#ffffff' : y < 28 ? C.rosa : y < 32 ? '#de006b' : C.rosaE;
        R(g, a, y, b - a, 1, cor);
      }
      // a calha do teto e o friso cromado da cintura
      R(g, 7, 4, KW - 18, 1, '#d4d8df');
      // 2) as janelas: cantos cortados, vidro com degradê em faixas e o reflexo em diagonal
      const jan = (x0, x1, y0, y1) => {
        R(g, x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2, '#aeb5c1');
        for (let y = y0; y < y1; y++) {
          const k = (y - y0) / (y1 - y0), c = k < 0.18 ? '#7f93b8' : k < 0.45 ? '#4c5d82' : '#2b3550';
          const corte = (y === y0 || y === y1 - 1) ? 1 : 0;
          R(g, x0 + corte, y, x1 - x0 - 2 * corte, 1, c);
        }
        for (let i = 0; i < y1 - y0 - 1; i++) { const x = x0 + 2 + Math.floor((y1 - y0 - 1 - i) * 0.6) + Math.floor((x1 - x0) * 0.25); if (x < x1 - 1) R(g, x, y0 + i, 1, 1, '#9fb2d4'); }
      };
      jan(4, 13, 6, 16); jan(15, 25, 6, 16); jan(PORTA_K.a + 2, PORTA_K.b - 2, 6, 16); jan(46, 57, 6, 16); jan(60, 70, 6, 16);
      for (let y = 7; y < 16; y++) { const [, b] = faixa(y); R(g, b - 3, y, 2, 1, y < 9 ? '#7f93b8' : '#3c4a6a'); } // o para-brisa, de lado
      // 3) as portas: a de correr (dois frisos e a maçaneta) e a da cabine com o espelho
      for (const x of [PORTA_K.a, PORTA_K.b]) { R(g, x, 5, 1, CINTA - 6, '#c3c8d1'); R(g, x, CINTA + 1, 1, BASE - CINTA - 2, '#c40061'); }
      R(g, PORTA_K.a + 2, 22, 3, 1, '#7a0036'); R(g, PORTA_K.a + 2, 21, 3, 1, '#ff5aa8');
      R(g, 58, 5, 1, CINTA - 6, '#c3c8d1'); R(g, 58, CINTA + 1, 1, BASE - CINTA - 2, '#c40061'); R(g, 68, 22, 3, 1, '#7a0036');
      R(g, KW - 3, 12, 3, 3, '#2b2c33'); R(g, KW - 2, 12, 1, 1, '#9aa1ab');
      // 4) a traseira: as grades do motor; a frente: farol redondo, pisca e para-choques cromados
      for (let y = 22; y <= 27; y += 2) R(g, 2, y, 7, 1, '#a3004c');
      R(g, KW - 3, 21, 3, 4, '#fff6c8'); R(g, KW - 2, 22, 1, 1, '#ffffff'); R(g, KW - 3, 25, 2, 1, '#ffb43a');
      R(g, 0, 21, 2, 4, '#d3283a'); R(g, 0, 22, 1, 1, '#ff7a7a');
      for (const [x0, w] of [[KW - 6, 6], [0, 6]]) { R(g, x0, 29, w, 3, '#d9dde4'); R(g, x0, 29, w, 1, '#ffffff'); R(g, x0, 31, w, 1, '#9aa1ab'); }
      // 5) o nome da Trivento (fonte do jogo, com sombra) e o logo na porta da cabine
      if (A() && A().text) { A().text(g, 'TRIVENTO', 22, 25, 1, '#9d0048'); A().text(g, 'TRIVENTO', 21, 24, 1, '#ffffff'); }
      if (DL.logoTrivento) DL.logoTrivento(g, 64, 26, 3, '#ffffff');
      // 6) as caixas de roda
      for (const cx of [12, 62]) for (let dy = -7; dy <= 0; dy++) { const w = Math.round(Math.sqrt(49 - dy * dy)); R(g, cx - w, BASE + dy, 2 * w + 1, 1, dy === -7 ? '#8a0040' : '#25262d'); }
      // 7) o contorno: cada borda ganha a versão escura da própria cor (sem preto chapado)
      const img = g.getImageData(0, 0, KW, KH), d = img.data, aqui = (x, y) => x >= 0 && y >= 0 && x < KW && y < KH && d[(y * KW + x) * 4 + 3] > 0;
      const borda = [];
      for (let y = 0; y < KH; y++) for (let x = 0; x < KW; x++) if (aqui(x, y) && forma(x, y) && (!aqui(x - 1, y) || !aqui(x + 1, y) || !aqui(x, y - 1) || !aqui(x, y + 1))) borda.push([x, y]);
      for (const [x, y] of borda) R(g, x, y, 1, 1, y < CINTA ? '#7d8594' : '#7a0036');
    });
  }
  function roda(g, cx, cy, fase) {
    for (let dy = -5; dy <= 5; dy++) { const w = Math.round(Math.sqrt(25.5 - dy * dy)); R(g, cx - w, cy + dy, 2 * w + 1, 1, '#1b1c22'); }
    for (let dy = -4; dy <= 4; dy++) { const w = Math.round(Math.sqrt(16.5 - dy * dy)); R(g, cx - w, cy + dy, 2 * w + 1, 1, dy < -2 ? '#3a3c45' : '#2a2c33'); }
    for (let dy = -2; dy <= 2; dy++) { const w = Math.round(Math.sqrt(5 - dy * dy)); R(g, cx - w, cy + dy, 2 * w + 1, 1, dy < 0 ? '#ffffff' : '#dfe3e9'); }
    R(g, cx, cy, 1, 1, '#8b929c');
    const a = fase; R(g, Math.round(cx + Math.cos(a) * 3.4), Math.round(cy + Math.sin(a) * 3.4), 1, 1, '#555864');
  }
  // um carro comum de lado (frente para a direita), 46 x 20
  function carro(cor) {
    return feito('carro' + cor, 46, 20, (g) => {
      R(g, 2, 9, 42, 7, cor); R(g, 0, 11, 46, 5, cor); R(g, 11, 3, 22, 7, cor); R(g, 12, 2, 20, 1, cor);
      R(g, 13, 4, 8, 5, C.vidro); R(g, 23, 4, 8, 5, C.vidro); R(g, 13, 4, 8, 1, C.vidro2); R(g, 23, 4, 8, 1, C.vidro2);
      R(g, 0, 15, 46, 1, 'rgba(0,0,0,0.25)'); R(g, 44, 11, 2, 2, '#fff3b0'); R(g, 0, 11, 1, 2, '#d3283a');
      R(g, 22, 9, 1, 6, 'rgba(0,0,0,0.25)');
    });
  }

  /* ------------------------------------------------------------------ */
  /* Pessoas                                                             */
  /* ------------------------------------------------------------------ */
  const V_ANDA = 32;
  // um caminho com horários: [[t, x, y], ...] → posição, direção e distância andada no instante t
  function noCaminho(pts, t) {
    if (t <= pts[0][0]) return { x: pts[0][1], y: pts[0][2], dir: 'down', d: 0, anda: false };
    let d = 0;
    for (let i = 1; i < pts.length; i++) {
      const [t0, x0, y0] = pts[i - 1], [t1, x1, y1] = pts[i], seg = Math.hypot(x1 - x0, y1 - y0);
      if (t < t1 || i === pts.length - 1) {
        const k = clamp((t - t0) / Math.max(0.001, t1 - t0), 0, 1), anda = seg > 0.5 && k < 1;
        const dir = Math.abs(x1 - x0) > Math.abs(y1 - y0) ? (x1 > x0 ? 'right' : 'left') : (y1 > y0 ? 'down' : 'up');
        return { x: lerp(x0, x1, k), y: lerp(y0, y1, k), dir: seg > 0.5 ? dir : pts[i].dir || 'right', d: d + seg * k, anda };
      }
      d += seg;
    }
  }
  // monta um caminho a velocidade constante: começa em t0 e passa pelos pontos [x, y] (ou [x, y, esperaAté])
  function caminho(t0, x, y, pontos) {
    const pts = [[t0, x, y]];
    let t = t0;
    for (const p of pontos) {
      const d = Math.hypot(p[0] - x, p[1] - y);
      t += d / V_ANDA; pts.push([t, p[0], p[1]]);
      x = p[0]; y = p[1];
      if (p[2] != null && p[2] > t) { t = p[2]; pts.push([t, x, y]); }
    }
    return pts;
  }
  function boneco(g, i, x, y, dir, d, anda, escuro) {
    const sh = folhas()[i], f = anda ? sh[dir].walk[Math.floor(d / 6.5) % 4] : sh[dir].idle;
    const ax = Math.round(x) - DL.CHAR.AX, ay = Math.round(y) - DL.CHAR.AY;
    if (!escuro) { R(g, Math.round(x) - 4, Math.round(y), 9, 1, 'rgba(0,0,0,0.22)'); g.drawImage(f, ax, ay); return; }
    // entrando no escuro: o boneco escurece até sumir (sem transparência: tons cada vez mais escuros)
    const c = S.tmp || (S.tmp = DL.mk(DL.CHAR.FW, DL.CHAR.FH)), q = c.getContext('2d');
    q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, c.width, c.height); q.drawImage(f, 0, 0);
    q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(16,18,26,' + (Math.round(escuro * 4) / 4).toFixed(2) + ')'; q.fillRect(0, 0, c.width, c.height);
    q.globalCompositeOperation = 'source-over';
    g.drawImage(c, ax, ay);
  }

  /* ------------------------------------------------------------------ */
  /* CENÁRIO A — a frente da Serra Dourada (cenas 1 e 2)                 */
  /* ------------------------------------------------------------------ */
  const SA = { SX: 120, SY: 58 };
  const A_CHAO = 176, A_CALC = 194, A_RUA = 196, A_RUA1 = 236, KA = { x: 236, base: 212 };
  const PORTA_A = () => SA.SX + ((A().serra && A().serra().porta) || 80);
  // os quatro alunos (0 = o jogador): saem pela porta, vão até a Kombi e entram, um de cada vez
  const EMB = [4.7, 5.15, 5.6, 6.05], PORTA_KA = KA.x + (PORTA_K.a + PORTA_K.b) / 2;
  function rotasA() {
    if (S.rotasA) return S.rotasA;
    const px = PORTA_A();
    S.rotasA = [0, 1, 2, 3].map((i) => {
      const fila = PORTA_KA - 12 * i, t0 = 0.6 + i * 0.55, sx = px + (i % 2 ? 4 : -4);
      const pts = caminho(t0, sx, A_CHAO - 3, [[sx, A_CHAO + 10], [fila, A_CHAO + 10, EMB[i] - (12 * i) / V_ANDA], [PORTA_KA, A_CHAO + 10]]);
      pts[pts.length - 1][0] = EMB[i];
      pts[pts.length - 1].dir = 'down';
      return pts;
    });
    return S.rotasA;
  }
  const kombiAx = (t) => KA.x + (t > 7 ? 0.5 * 110 * (t - 7) * (t - 7) : 0);
  function portaKombiA(t) { return smooth(4.25, 4.55, t) * (1 - smooth(6.45, 6.75, t)); }

  function ceu(g, x0, y0, w, h, horiz, t) {
    const n = C.ceu.length;
    for (let i = 0; i < n; i++) { const ya = Math.round(lerp(horiz - 200, horiz, i / n)), yb = Math.round(lerp(horiz - 200, horiz, (i + 1) / n)); R(g, x0, i === 0 ? y0 : ya, w, (i === n - 1 ? y0 + h : yb) - (i === 0 ? y0 : ya), C.ceu[i]); }
    // nuvens (andam devagar para a direita)
    for (let i = 0; i < 7; i++) {
      const L = 900, cx = ((hash(i) * L + t * (3 + i % 3)) % L) - 150, cy = horiz - 170 + hash(i + 9) * 90, s = 0.7 + hash(i + 4) * 0.8;
      nuvem(g, Math.round(cx), Math.round(cy), s);
    }
  }
  function nuvem(g, x, y, s) {
    const bolas = [[0, 0, 12], [12, -5, 10], [24, 0, 11], [9, 3, 9], [-9, 3, 7], [34, 3, 7]];
    for (const [layer, cor, dy] of [[0, C.nuvem3, 2], [1, C.nuvem2, 1], [2, C.nuvem, 0]])
      for (const [bx, by, r0] of bolas) {
        const r = Math.round(r0 * s) - layer;
        if (r < 2) continue;
        const cx = x + Math.round(bx * s), cy = y + Math.round(by * s) - dy;
        for (let j = -r; j <= 0; j++) { const w = Math.round(Math.sqrt(r * r - j * j) * 1.4); R(g, cx - w, cy + j, 2 * w + 1, 1, cor); }
      }
  }
  function passaros(g, t, x0, y0, vx) {
    for (let i = 0; i < 3; i++) {
      const x = Math.round(x0 + vx * t + i * 11 - (i === 1 ? 4 : 0)), y = Math.round(y0 + (i === 1 ? -5 : i * 2) + Math.sin(t * 2 + i) * 2), asa = Math.floor(t * 8 + i) % 2;
      R(g, x, y, 1, 1, '#2f3440'); R(g, x - 2, y - 1 + asa, 2, 1, '#2f3440'); R(g, x + 1, y - 1 + asa, 2, 1, '#2f3440');
    }
  }
  function arvore(g, x, base, h, s) {
    R(g, x - 1, base - h * 0.4, 3, h * 0.4, C.tronco2);
    const r = Math.round(h * 0.38 * s);
    for (const [dx, dy, rr, c] of [[0, -h * 0.62, r, C.mato2], [-r * 0.6, -h * 0.5, r * 0.75, C.mato2], [r * 0.6, -h * 0.52, r * 0.8, C.mato2], [-2, -h * 0.66, r * 0.75, C.mato], [r * 0.3, -h * 0.72, r * 0.45, C.mato3]]) {
      const R0 = Math.round(rr), cx = Math.round(x + dx), cy = Math.round(base + dy);
      for (let j = -R0; j <= R0; j++) { const w = Math.round(Math.sqrt(R0 * R0 - j * j)); R(g, cx - w, cy + j, 2 * w + 1, 1, c); }
    }
  }
  function serras(g, x0, w, horiz) {
    for (const [cor, amp, per, dy] of [[C.serra2, 22, 170, 0], [C.serra1, 14, 110, 6]]) {
      for (let x = x0; x < x0 + w; x += 2) {
        const h = Math.round(amp * (0.55 + 0.45 * Math.sin(x / per * 2.1 + dy) * Math.cos(x / per * 0.7)));
        R(g, x, horiz - h - dy, 2, h + dy + 2, cor);
      }
    }
  }
  function ruaBase(g, x0, w, yCalc0, yCalc1, yRua1, yFundo, t, tatil) {
    // calçada (placas), faixa tátil, meio-fio, asfalto com a faixa tracejada, o outro lado
    R(g, x0, yCalc0, w, yCalc1 - yCalc0, C.calcada);
    for (let x = Math.floor(x0 / 12) * 12; x < x0 + w; x += 12) R(g, x, yCalc0, 1, yCalc1 - yCalc0, C.calcada2);
    R(g, x0, yCalc0 + Math.floor((yCalc1 - yCalc0) / 2), w, 1, C.calcada2);
    if (tatil) R(g, x0, yCalc0 + 3, w, 2, C.tatil);
    R(g, x0, yCalc1, w, 2, C.meiofio); R(g, x0, yCalc1 + 2, w, 1, C.meiofio2);
    R(g, x0, yCalc1 + 3, w, yRua1 - yCalc1 - 3, C.asfalto);
    for (let i = 0; i < 40; i++) { const x = Math.floor(x0 / 7) * 7 + Math.floor(hash(i + Math.floor(x0 / 7)) * w), y = yCalc1 + 4 + Math.floor(hash(i * 3.3) * (yRua1 - yCalc1 - 6)); R(g, x, y, 2, 1, C.asfalto2); }
    const ym = Math.round((yCalc1 + yRua1) / 2);
    for (let x = Math.floor(x0 / 24) * 24; x < x0 + w; x += 24) R(g, x, ym, 12, 1, C.faixa);
    R(g, x0, yRua1, w, 2, C.meiofio2); R(g, x0, yRua1 + 2, w, 10, C.calcada);
    for (let x = Math.floor(x0 / 12) * 12; x < x0 + w; x += 12) R(g, x, yRua1 + 2, 1, 10, C.calcada2);
    R(g, x0, yRua1 + 12, w, yFundo - yRua1 - 12, C.grama);
    for (let i = 0; i < 60; i++) { const x = Math.floor(x0) + Math.floor(hash(i * 1.7 + 3) * w), y = yRua1 + 14 + Math.floor(hash(i * 2.9) * Math.max(1, yFundo - yRua1 - 16)); R(g, x, y, 1, 2, C.grama2); }
  }
  function cenarioA(g, x0, y0, w, h, t) {
    ceu(g, x0, y0, w, h, A_CHAO - 10, t);
    serras(g, x0, w, A_CHAO - 30);
    passaros(g, t, -60, 70, 34);
    // as árvores e muros dos vizinhos (a fachada fica sozinha no meio)
    R(g, x0, A_CHAO - 30, w, 30, C.mato2);
    for (let i = -6; i < 14; i++) { const x = i * 46 + 10; if (x > SA.SX - 30 && x < SA.SX + 246) continue; arvore(g, x, A_CHAO, 48 + hash(i) * 22, 1); }
    R(g, x0, A_CHAO - 8, SA.SX - x0, 8, '#cfc8b8'); R(g, SA.SX + 216, A_CHAO - 8, x0 + w - SA.SX - 216, 8, '#cfc8b8');
    const sp = A().serra();
    g.drawImage(sp.base, SA.SX, SA.SY);
    ruaBase(g, x0, w, A_CHAO, A_CALC, A_RUA1, y0 + h, t, false);
    // um ciclista do outro lado da rua (vai para a esquerda)
    bicicleta(g, 560 - t * 46, A_RUA1 + 10, t, 'left', 1);
    // os alunos na calçada (atrás da Kombi) e os que estão entrando nela
    const kx = Math.round(kombiAx(t)), porta = portaKombiA(t), emb = [];
    rotasA().forEach((pts, i) => {
      if (t < pts[0][0]) return;
      if (t >= EMB[i]) { if (t < EMB[i] + 0.45) emb.push([i, t - EMB[i]]); return; }
      const p = noCaminho(pts, t);
      boneco(g, i, p.x, p.y, p.dir, p.d, p.anda);
    });
    kombi(g, kx, KA.base, t, porta, emb, t > 7 ? 'parte' : t > 3.6 ? 'liga' : 'parada');
    if (t > 7) poeira(g, (tt) => kombiAx(tt) + 12, KA.base, 7, t, 80);
    // os carros da rua (faixa de baixo, para a esquerda)
    carroPassa(g, 'cinza', 700 - (t - 0.8) * 170, A_RUA1 - 4, 'left');
    carroPassa(g, 'azul', 760 - (t - 7.1) * 170, A_RUA1 - 4, 'left');
  }
  function carroPassa(g, qual, x, base, dir) {
    if (x < -200 || x > 1200) return;
    const c = carro(qual === 'azul' ? '#3d6fb6' : qual === 'vermelho' ? '#c8323a' : '#9aa1ab'), X = Math.round(x), Y = Math.round(base - 20 + (Math.floor(x / 9) % 2));
    if (dir === 'left') { g.save(); g.translate(X + 46, Y); g.scale(-1, 1); g.drawImage(c, 0, 0); g.restore(); } else g.drawImage(c, X, Y);
    roda(g, X + 10, Math.round(base) - 4, -x / 4); roda(g, X + 36, Math.round(base) - 4, -x / 4);
  }
  function bicicleta(g, x, base, t, dir, i) {
    if (x < -80 || x > 1200) return;
    const X = Math.round(x), Y = Math.round(base);
    for (const dx of [-7, 7]) { for (let a = 0; a < 28; a++) { const an = (a / 28) * Math.PI * 2; R(g, Math.round(X + dx + Math.cos(an) * 4), Math.round(Y - 4 + Math.sin(an) * 4), 1, 1, C.k); } R(g, X + dx, Y - 4, 1, 1, '#9aa1ab'); }
    R(g, X - 7, Y - 4, 14, 1, '#c8323a'); R(g, X - 2, Y - 9, 1, 6, '#c8323a'); R(g, X + 5, Y - 10, 1, 6, '#9aa1ab');
    const f = DL.charFrame ? (S['bike' + i] || (S['bike' + i] = DL.charFrame(OLHOS[i % 3], dir === 'left' ? 'left' : 'right', 'sitR'))) : null;
    if (f) g.drawImage(f, X - DL.CHAR.AX, Y - 4 - DL.CHAR.AY + 6 + (Math.floor(t * 6) % 2));
  }
  function poeira(g, xRoda, base, t0, t, vel) {
    // a poeira saindo das rodas: pixels quadrados que sobem e somem (tamanhos em degraus, sem borrão)
    for (let n = 0; n < 14; n++) {
      const tb = t0 + n * 0.07, age = t - tb;
      if (age < 0 || age > 0.8) continue;
      const x = xRoda(tb) - 4 - age * (12 + vel * 0.08) - hash(n) * 6, y = base - 1 - age * (10 + hash(n + 3) * 8), s = age < 0.3 ? 3 : age < 0.55 ? 2 : 1;
      R(g, Math.round(x), Math.round(y), s, s, C.poeira[n % 3]);
    }
  }
  // a Kombi: modo 'parada' (motor desligado), 'liga' (parada, ligada), 'parte' / 'chega' (andando)
  function kombi(g, x, base, t, porta, emb, modo) {
    const andando = modo === 'parte' || modo === 'chega';
    const bal = andando ? (Math.floor(t * 9) % 2) : modo === 'liga' ? (Math.floor(t * 14) % 2) : 0;
    const y = base - KH + bal, corpo = kombiCorpo();
    const fase = andando ? -(x / 6) : 0;
    R(g, x + 3, base - 1, KW - 6, 2, 'rgba(20,20,28,0.32)'); // (a sombra no chão)
    g.drawImage(corpo, x, y);
    // a porta de correr aberta: o escuro de dentro, quem está subindo, e a porta deslizada para trás
    if (porta > 0) {
      const a = x + PORTA_K.a + 1, b = x + PORTA_K.b, ya = y + PORTA_K.y0 - 4, yb = y + 33;
      R(g, a, ya, b - a, yb - ya, '#15171d'); R(g, a, ya, b - a, 2, '#2a2d36');
      for (const [i, k] of emb) {
        g.save(); g.beginPath(); g.rect(a, ya, b - a, yb - ya + 6); g.clip();
        boneco(g, i, (a + b) / 2, yb + 4 - k * 14, 'up', k * 40, true, smooth(0.1, 0.42, k));
        g.restore();
      }
      const dx = Math.round(-porta * 15);
      g.drawImage(corpo, PORTA_K.a, PORTA_K.y0 - 4, PORTA_K.b - PORTA_K.a + 1, 29, a - 1 + dx, ya, PORTA_K.b - PORTA_K.a + 1, 29);
      R(g, a - 1 + dx, ya, 1, 29, C.k);
    }
    roda(g, x + 12, base - 5, fase); roda(g, x + 62, base - 5, fase);
    if (modo !== 'parada') { const p = (t * 3) % 1; if (!andando || modo === 'chega') { R(g, x - 3 - Math.round(p * 6), base - 6 - Math.round(p * 4), p < 0.5 ? 2 : 1, p < 0.5 ? 2 : 1, '#b8bcc4'); } }
  }

  /* ------------------------------------------------------------------ */
  /* CENÁRIO B — o Ginásio Poliesportivo de Canaã dos Carajás (cenas 3, 4) */
  /* ------------------------------------------------------------------ */
  const B_PATIO = 179, B_GRADE = 201, B_CALC = 208, B_RUA = 223, B_RUA1 = 262, KB = { x: 118, base: 238 };
  const PALMAS = [[48, 174, 72, 1], [214, 177, 66, 2], [262, 177, 78, 3], [372, 174, 80, 4], [428, 174, 70, 5], [494, 176, 76, 6], [-40, 176, 64, 7], [566, 176, 70, 8]];
  const PORTAO = { x0: 145, x1: 173 };
  const kombiBx = (t) => { const t0 = 8.2, t1 = 11.2, d = KB.x + 150; if (t >= t1) return KB.x; const k = clamp((t - t0) / (t1 - t0), 0, 1); return KB.x - d * (1 - k) * (1 - k); };
  const SAI_B = [12.15, 12.55, 12.95, 13.35], PORTA_KB = KB.x + (PORTA_K.a + PORTA_K.b) / 2;
  function rotasB() {
    if (S.rotasB) return S.rotasB;
    S.rotasB = [0, 1, 2, 3].map((i) => {
      const t0 = SAI_B[i] + 0.4, x = PORTA_KB, ox = i % 2 ? 3 : -3;
      return caminho(t0, x, B_CALC + 7, [[PORTA_G.x + ox, B_CALC + 7], [PORTA_G.x + ox, B_PATIO + 8], [PORTA_G.x, PORTA_G.y1]]);
    });
    return S.rotasB;
  }
  const portaoAberto = (t) => smooth(12.45, 12.95, t);
  const portaVidro = (t) => smooth(13.75, 14.15, t);
  function palmeira(g, x, base, h, t, seed) {
    // o tronco (anéis), levemente curvo, e a copa: folhas compridas que caem nas pontas e balançam com o vento
    const curva = (seed % 2 ? 1 : -1) * 3, topo = base - h;
    for (let y = base; y > topo; y--) { const k = (base - y) / h, xx = Math.round(x + curva * k * k); R(g, xx - 1, y, 3, 1, (y % 3) ? C.tronco : C.tronco2); }
    const cx = Math.round(x + curva), cy = topo, vento = Math.sin(t * 1.4 + seed * 1.7);
    const folhas = 9;
    for (let f = 0; f < folhas; f++) {
      const a = -Math.PI + (f / (folhas - 1)) * Math.PI, L = 16 + (f % 3) * 4, cor = f % 3 === 0 ? C.folha3 : f % 2 ? C.folha : C.folha2;
      for (let s = 0; s <= L; s++) {
        const k = s / L, xx = cx + Math.cos(a) * s * 1.1 + vento * k * k * 2.2, yy = cy + Math.sin(a) * s * 0.55 + k * k * L * 0.75;
        R(g, Math.round(xx), Math.round(yy), 2, 1, cor);
        if (s % 2 === 0 && s > 2) R(g, Math.round(xx), Math.round(yy) + 1, 1, 2, C.folha2);
      }
    }
    R(g, cx - 2, cy - 1, 5, 3, C.folha2); R(g, cx - 1, cy - 2, 3, 1, C.folha3);
  }
  function cenarioB(g, x0, y0, w, h, t) {
    ceu(g, x0, y0, w, h, 130, t + 40);
    passaros(g, t - 8, -80, 40, 30);
    // o que fica dos lados do prédio: árvores e o céu
    for (let i = -8; i < 20; i++) { const x = i * 38 + 6; if (x > -10 && x < GW + 10) continue; arvore(g, x, B_PATIO - 2, 52 + hash(i + 3) * 24, 1.1); }
    R(g, x0, B_PATIO - 8, w, 8, C.mato2);
    if (ginPronto) g.drawImage(GIN, 0, 0);
    // a porta de vidro do pavilhão abre para os alunos
    const pv = portaVidro(t);
    if (pv > 0) { const m = Math.round(pv * 7), cx = PORTA_G.x; R(g, cx - m, PORTA_G.y0 + 1, 2 * m, PORTA_G.y1 - PORTA_G.y0 - 1, '#121419'); }
    // o pátio entre o prédio e a grade: piso claro, o caminho do portão até a porta
    R(g, x0, B_PATIO, w, B_GRADE - B_PATIO, C.piso);
    for (let x = Math.floor(x0 / 16) * 16; x < x0 + w; x += 16) R(g, x, B_PATIO, 1, B_GRADE - B_PATIO, C.piso2);
    R(g, x0, B_PATIO + 9, w, 1, C.piso2);
    R(g, 172, B_PATIO + 1, 170, 6, C.grama); R(g, 172, B_PATIO + 6, 170, 1, C.grama2);
    for (let x = 0; x < 140; x += 1) if (hash(x) > 0.55) R(g, x + 30, B_PATIO, 1, 1, C.grama);
    // as palmeiras (no pátio, na frente do prédio, atrás da grade)
    for (const [px, pb, ph, s] of PALMAS) palmeira(g, px, pb, ph, t, s);
    // alunos no pátio (atrás da grade) e entrando na porta
    const fora = [];
    rotasB().forEach((pts, i) => {
      if (t < pts[0][0]) return;
      const fim = pts[pts.length - 1][0];
      if (t > fim + 0.5) return;
      const p = noCaminho(pts, t);
      if (p.y < B_GRADE) boneco(g, i, p.x, Math.min(p.y, PORTA_G.y1 + 1), p.dir, p.d, p.anda, t > fim ? smooth(fim, fim + 0.45, t) : 0);
      else fora.push([i, p]);
    });
    // a grade com o portão (abre para dentro: as folhas giram e ficam estreitas)
    const mod = moduloGrade();
    for (let x = Math.floor(x0 / 40) * 40; x < x0 + w; x += 40) {
      if (x + 40 <= PORTAO.x0 || x >= PORTAO.x1) { g.drawImage(mod, x, B_GRADE - GRADE_H); continue; }
      if (x < PORTAO.x0) g.drawImage(mod, 0, 0, PORTAO.x0 - x, GRADE_H, x, B_GRADE - GRADE_H, PORTAO.x0 - x, GRADE_H);
      if (x + 40 > PORTAO.x1) g.drawImage(mod, PORTAO.x1 - x, 0, x + 40 - PORTAO.x1, GRADE_H, PORTAO.x1, B_GRADE - GRADE_H, x + 40 - PORTAO.x1, GRADE_H);
    }
    const ab = portaoAberto(t), folha = Math.max(2, Math.round(14 * Math.cos(ab * Math.PI * 0.45)));
    R(g, PORTAO.x0 - 2, B_GRADE - GRADE_H - 2, 3, GRADE_H + 2, C.grade); R(g, PORTAO.x1 - 1, B_GRADE - GRADE_H - 2, 3, GRADE_H + 2, C.grade);
    for (const [hx, s] of [[PORTAO.x0 + 1, 1], [PORTAO.x1 - 1, -1]]) {
      const a = s > 0 ? hx : hx - folha;
      g.drawImage(mod, 3, 0, 14, GRADE_H, a, B_GRADE - GRADE_H + 1, folha, GRADE_H - 2);
      R(g, a, B_GRADE - GRADE_H + 1, folha, 1, C.grade); R(g, a, B_GRADE - 2, folha, 1, C.grade); R(g, s > 0 ? a + folha - 1 : a, B_GRADE - GRADE_H + 1, 1, GRADE_H - 2, C.grade2);
    }
    // o canteiro (interrompido no portão) e a calçada
    const can = moduloCanteiro();
    for (let x = Math.floor(x0 / 64) * 64; x < x0 + w; x += 64) {
      for (const [a, b] of [[x, Math.min(x + 64, PORTAO.x0)], [Math.max(x, PORTAO.x1), x + 64]]) if (b > a) g.drawImage(can, a - x, 0, b - a, 7, a, B_GRADE, b - a, 7);
    }
    R(g, PORTAO.x0, B_GRADE, PORTAO.x1 - PORTAO.x0, 7, C.calcada); R(g, PORTAO.x0, B_GRADE + 6, PORTAO.x1 - PORTAO.x0, 1, C.calcada2);
    ruaBase(g, x0, w, B_CALC, B_RUA, B_RUA1, y0 + h, t, true);
    // alunos na calçada (atrás da Kombi) e descendo dela
    for (const [i, p] of fora) boneco(g, i, p.x, p.y, p.dir, p.d, p.anda);
    const sai = [];
    SAI_B.forEach((ts, i) => { if (t >= ts && t < ts + 0.42) sai.push([i, 0.42 - (t - ts)]); });
    const kx = Math.round(kombiBx(t)), chegando = t < 11.2;
    kombi(g, kx, KB.base, t, smooth(11.75, 12.05, t), sai, chegando ? 'chega' : 'liga');
    if (chegando) poeira(g, (tt) => kombiBx(tt) + 62, KB.base, 10.2, t, 60);
    // a vida na rua: um carro, um ciclista (faixa de baixo), outro carro depois
    carroPassa(g, 'vermelho', -120 + (t - 8.1) * 190, B_RUA1 - 3, 'right');
    bicicleta(g, 620 - (t - 8.6) * 52, B_RUA1 - 4, t, 'left', 2);
    carroPassa(g, 'azul', 720 - (t - 14.1) * 180, B_RUA1 - 2, 'left');
  }

  /* ------------------------------------------------------------------ */
  /* Câmera de cada plano (centro no mundo e aproximação)                */
  /* ------------------------------------------------------------------ */
  function camera(t) {
    if (t < TL.c2) { // 1: começa na fachada (letreiro) e desce até os alunos saindo da porta
      const k = smooth(0.2, 3.4, t), px = PORTA_A();
      return { set: 'A', x: lerp(SA.SX + 110, px + 26, k), y: lerp(SA.SY + 30, A_CHAO - 4, k), z: lerp(1.15, 1.45, k) };
    }
    if (t < TL.c3) { // 2: na Kombi; aproxima enquanto entram; acompanha um pouco quando ela parte
      const k = smooth(4.1, 6.2, t), seg = smooth(6.9, 8, t);
      return { set: 'A', x: lerp(PORTA_KA + 6, kombiAx(t) + KW / 2, seg), y: lerp(A_CHAO + 4, A_CHAO + 8, k), z: lerp(1.5, 2.05, k) - 0.35 * seg };
    }
    if (t < TL.c4) { // 3: plano aberto que revela o ginásio; desce e chega um pouco mais perto quando a Kombi para
      const k = smooth(8.1, 11.6, t);
      return { set: 'B', x: lerp(GW / 2, 205, k), y: lerp(120, 170, k), z: lerp(0.62, 0.8, k) };
    }
    // 4: no grupo, depois aproxima na porta do pavilhão
    const k = smooth(12.6, 15.4, t);
    return { set: 'B', x: lerp(150, PORTA_G.x, k), y: lerp(205, 172, k), z: lerp(1.3, 1.9, k) };
  }

  /* ------------------------------------------------------------------ */
  /* O quadro: buffer em pixels do mundo, ampliado por um inteiro         */
  /* ------------------------------------------------------------------ */
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  function padraoEscuro(g, n) {
    const nome = 'esc' + n;
    if (!CACHE[nome]) feito(nome, 4, 4, (q) => { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (BAYER[j][i] < n) R(q, i, j, 1, 1, '#000'); });
    return g.createPattern(CACHE[nome], 'repeat');
  }
  function escala(cw, ch) { return Math.max(1, Math.round(Math.min(cw, ch) / 190)); }
  function quadro(sc) {
    const cw = sc.canvas.width, ch = sc.canvas.height, out = sc.ctx || sc.canvas.getContext('2d'), t = S.t;
    const cam = camera(t), K = escala(cw, ch), kz = Math.max(1, Math.round(K * cam.z));
    const bw = Math.ceil(cw / kz) + 1, bh = Math.ceil(ch / kz) + 1;
    if (!S.buf || S.buf.width !== bw || S.buf.height !== bh) S.buf = DL.mk(bw, bh);
    const g = S.buf.getContext('2d');
    const x0 = Math.round(cam.x - bw / 2), y0 = Math.round(cam.y - bh / 2);
    g.setTransform(1, 0, 0, 1, -x0, -y0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (cam.set === 'A') cenarioA(g, x0, y0, bw, bh, t); else cenarioB(g, x0, y0, bw, bh, t);
    g.setTransform(1, 0, 0, 1, 0, 0);
    // o escuro: entrada (do preto), o fim (escurece) e o Pular — em pontilhado de 4 x 4 pixels do mundo
    let preto = 1 - smooth(0, 0.45, t);
    preto = Math.max(preto, smooth(TL.escurece, TL.fim - 0.1, t));
    if (S.skipAt != null) preto = Math.max(preto, smooth(S.skipAt, S.skipAt + 0.3, t));
    const n = Math.round(preto * 16);
    if (n >= 16) { g.fillStyle = '#000'; g.fillRect(0, 0, bw, bh); } else if (n > 0) { g.fillStyle = padraoEscuro(g, n); g.fillRect(0, 0, bw, bh); }
    // a transição de corte: mosaico (blocos de pixels) que cresce até o corte e volta
    let src = S.buf, sw = bw, sh = bh, bloco = 1;
    for (const c of [TL.c2, TL.c3, TL.c4]) { const d = Math.abs(t - c); if (d < 0.2) bloco = Math.max(bloco, Math.round(lerp(8, 1, d / 0.2))); }
    if (bloco > 1) {
      sw = Math.ceil(bw / bloco); sh = Math.ceil(bh / bloco);
      if (!S.mos || S.mos.width !== sw || S.mos.height !== sh) S.mos = DL.mk(sw, sh);
      const m = S.mos.getContext('2d'); m.imageSmoothingEnabled = false; m.clearRect(0, 0, sw, sh);
      m.drawImage(S.buf, 0, 0, sw * bloco, sh * bloco, 0, 0, sw, sh);
      src = S.mos;
    }
    out.setTransform(1, 0, 0, 1, 0, 0); out.globalAlpha = 1; out.globalCompositeOperation = 'source-over';
    out.imageSmoothingEnabled = false;
    out.fillStyle = '#000'; out.fillRect(0, 0, cw, ch);
    const ox = Math.round(cw / 2 - (cam.x - x0) * kz), oy = Math.round(ch / 2 - (cam.y - y0) * kz);
    out.drawImage(src, 0, 0, sw, sh, ox, oy, sw * kz * (bw / sw), sh * kz * (bh / sh));
  }

  /* ------------------------------------------------------------------ */
  /* Som: motor da Kombi (gerado), portas e portão, passarinhos e vento   */
  /* Usa o AudioContext do jogo: o volume das Configurações já vale aqui. */
  /* ------------------------------------------------------------------ */
  function ctxSom() { try { return DL.sfx && DL.sfx.contexto ? DL.sfx.contexto() : null; } catch (_) { return null; } }
  function somLiga() {
    somDesliga();
    const c = ctxSom(); if (!c) return;
    try {
      const mot = c.createOscillator(), mot2 = c.createOscillator(), filtro = c.createBiquadFilter(), gm = c.createGain();
      mot.type = 'sawtooth'; mot2.type = 'square'; mot.frequency.value = 38; mot2.frequency.value = 19;
      filtro.type = 'lowpass'; filtro.frequency.value = 240; gm.gain.value = 0;
      const g2 = c.createGain(); g2.gain.value = 0.35;
      mot.connect(filtro); mot2.connect(g2); g2.connect(filtro); filtro.connect(gm); gm.connect(c.destination);
      // vento: ruído filtrado bem baixinho
      const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const ruido = c.createBufferSource(), fr = c.createBiquadFilter(), gv = c.createGain();
      ruido.buffer = buf; ruido.loop = true; fr.type = 'bandpass'; fr.frequency.value = 500; fr.Q.value = 0.6; gv.gain.value = 0;
      ruido.connect(fr); fr.connect(gv); gv.connect(c.destination);
      const t0 = c.currentTime;
      gv.gain.setValueAtTime(0, t0); gv.gain.linearRampToValueAtTime(0.012, t0 + 0.8);
      mot.start(); mot2.start(); ruido.start();
      S.som = { c, mot, mot2, filtro, gm, ruido, gv, nos: [mot, mot2, ruido] };
    } catch (_) { S.som = null; }
  }
  function motor(t) {
    const s = S.som; if (!s) return;
    // volume e rotação do motor conforme a cena
    let v = 0, f = 38;
    if (t >= 3.6 && t < 7) v = 0.03 * smooth(3.6, 4.2, t);
    else if (t >= 7 && t < TL.c3) { v = 0.05; f = lerp(42, 82, smooth(7, 8, t)); }
    else if (t >= TL.c3 && t < 11.2) { v = 0.05; f = lerp(78, 40, smooth(9.6, 11.2, t)); }
    else if (t >= 11.2 && t < TL.escurece) v = 0.025;
    if (t < TL.c3) v *= 1; else v *= 0.9;
    if (S.skipAt != null) v = 0;
    try {
      const now = s.c.currentTime;
      s.gm.gain.setTargetAtTime(v, now, 0.08);
      s.mot.frequency.setTargetAtTime(f, now, 0.12); s.mot2.frequency.setTargetAtTime(f / 2, now, 0.12);
      s.filtro.frequency.setTargetAtTime(200 + f * 3, now, 0.12);
      if (t > TL.escurece || S.skipAt != null) s.gv.gain.setTargetAtTime(0, now, 0.2);
    } catch (_) { /* sem som */ }
  }
  function bip(f0, f1, dur, tipo, vol, atraso) {
    const c = ctxSom(); if (!c) return;
    try {
      const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + (atraso || 0);
      o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch (_) { /* sem som */ }
  }
  const EVENTOS = [
    [0.7, () => { bip(2600, 3400, 0.08, 'sine', 0.02); bip(3000, 3800, 0.07, 'sine', 0.018, 0.12); }],
    [4.3, () => DL.sfx && DL.sfx.door()],
    [6.5, () => DL.sfx && DL.sfx.door()],
    [9.2, () => { bip(2800, 3600, 0.07, 'sine', 0.02); bip(3200, 4000, 0.06, 'sine', 0.016, 0.1); }],
    [11.0, () => { bip(420, 410, 0.12, 'square', 0.03); bip(420, 410, 0.14, 'square', 0.03, 0.18); }], // a buzininha da Kombi
    [11.8, () => DL.sfx && DL.sfx.door()],
    [12.45, () => bip(240, 160, 0.35, 'triangle', 0.03)], // o portão rangendo
    [13.75, () => DL.sfx && DL.sfx.door()],
  ];
  function eventos(t0, t1) {
    if (S.skipAt != null) return;
    for (const [te, fn] of EVENTOS) if (te > t0 && te <= t1 && !S.disparou[te]) { S.disparou[te] = true; try { fn(); } catch (_) { /* sem som */ } }
  }
  function somDesliga() {
    const s = S.som; S.som = null;
    if (!s) return;
    try { s.gm.gain.cancelScheduledValues(0); s.gm.gain.value = 0; s.gv.gain.cancelScheduledValues(0); s.gv.gain.value = 0; } catch (_) { /* nada */ }
    for (const n of s.nos) { try { n.stop(); } catch (_) { /* já parou */ } try { n.disconnect(); } catch (_) { /* nada */ } }
    try { s.gm.disconnect(); s.gv.disconnect(); } catch (_) { /* nada */ }
  }

  /* ------------------------------------------------------------------ */
  /* O mapa (só a cutscene)                                              */
  /* ------------------------------------------------------------------ */
  function pular() {
    if (S.skipAt != null || S.done) return;
    S.skipAt = S.t;
    somDesliga();
  }
  function termina(game) {
    if (S.done) return;
    S.done = true;
    somDesliga();
    game.goTo(DESTINO, SPAWN);
  }

  DL.registerMap({
    id: 'ida-quadra',
    name: 'Ida para a quadra',
    tiles: ['###', '#.#', '###'],
    items: [],
    spawn: [1, 1],
    enter(game) {
      Object.assign(S, { t: 0, done: false, skipAt: null, disparou: {}, rotasA: null, rotasB: null });
      const q = new URLSearchParams(location.search), t0 = q.get('mapa') === 'ida-quadra' ? parseFloat(q.get('t')) : 0;
      if (t0 > 0) S.t = Math.min(t0, TL.fim - 0.2);
      game.locked = true;
      game.player.hidden = true;
      document.body.classList.add('in-cutscene');
      $('cutscene').hidden = false;
      $('cutCaption').textContent = '';
      $('cutSkip').onclick = pular;
      // (área de toque de 44 px no celular, só nesta cena; as outras cutscenes ficam como estão)
      Object.assign($('cutSkip').style, { minHeight: '44px', minWidth: '64px' });
      game.scene.drawInstead = () => { quadro(game.scene); return true; };
      somLiga();
    },
    update(game, dt) {
      if (S.done) return;
      const t0 = S.t;
      S.t += Math.min(dt, 0.05);
      eventos(t0, S.t);
      motor(S.t);
      if (S.t >= TL.fim) termina(game);
      if (S.skipAt != null && S.t >= S.skipAt + 0.32) termina(game);
    },
    key(game, ev) {
      if (ev.type === 'keydown' && (ev.code === 'Escape' || ev.code === 'Enter' || ev.code === 'Space')) pular();
      ev.preventDefault();
      return true;
    },
    leave(game) {
      somDesliga();
      S.done = true;
      game.scene.drawInstead = null;
      game.player.hidden = false;
      document.body.classList.remove('in-cutscene');
      $('cutscene').hidden = true;
      $('cutSkip').onclick = null;
      Object.assign($('cutSkip').style, { minHeight: '', minWidth: '' });
    },
  });

  // (para testes) DL.IdaQuadra._teste.vai(t) põe a cena no instante t
  DL.IdaQuadra = { TL, _teste: { S, vai(t) { S.t = t; S.disparou = {}; }, camera, kombi: (g, x, base, t, porta, modo) => kombi(g, x, base, t, porta || 0, [], modo || 'parada') } };
})();
