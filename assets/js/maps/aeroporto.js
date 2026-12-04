/* Venti Experience — o AEROPORTO (o novo começo do jogo), à tarde. Só o saguão: fora dele, o céu da tarde
   (como a faculdade, que flutua no escuro).
   O jogador anda pelo saguão (parte jogável), faz o check-in no balcão da Trivento Educação, escolhe o
   destino num mapa do Brasil (acendem as unidades liberadas em DL.Progresso: no começo só Canaã dos
   Carajás) e compra a passagem. Toca o aviso de embarque; ele vai ao Portão 1 e aperta E: cena curta de
   perto (barras de cinema, sem controle), ele passa pela porta de vidro, a tela escurece e vai para a pista.

   O saguão tem vida: o painel de partidas com letras que viram (split-flap) e relógio andando, a fila que
   anda de verdade (quem termina no guichê pega a mala e vai para o portão), alguém atrasado correndo, o
   funcionário da limpeza com o carrinho e uma criança com o balão da Trivento atrás da mãe.

   Como a rua (rua.js): cada peça é pintada UMA vez num sprite isométrico e cada quadro só copia.
   Tudo desenhado por código, sem imagens, no estilo do DataLab. O avião e as peças de pátio (fazAviao,
   fazSombraAviao, fazTrator, fazCone, fazGerador) ficam aqui e saem em DL.Aeroporto para a pista (pista.js).

   Letras do mapa: H saguão · F vidraça · U porta de vidro · Y borda (fora do saguão)
   (letras que nenhum outro mapa usa: DL.FLOORS e DL.SOLID_TILES são de todos os mapas. A borda era
   Z, mas a rua já usa Z; se uma letra daqui já estiver registrada, aparece um aviso no console.)

   A sequência: aeroporto → pista.js (taxiamento e decolagem) → cabine.js (dentro do avião) → voo.js (do
   Thiago) → lago.js. Cada um só chama game.goTo do próximo. O número do voo fica em DL.Viagem. */
(function () {
  'use strict';
  const DL = window.DL, T = DL.T, R = DL.R, hash = DL.hash, K = DL.isoKit, A = DL.Arte;
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const span = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  const smooth = (a, b, x) => { const k = span(x, a, b); return k * k * (3 - 2 * k); };
  const easeIO = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const IX = (x, y) => x - y, IY = (x, y, z) => (x + y) / 2 - (z || 0);
  const rgbOf = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

  // a cor da Trivento Educação (tirada do logo)
  const ROSA = '#fe0178', ROSA_ESC = '#b3004f', ROSA_CLARO = '#ff7ab8';

  /* ------------------------------------------------------------------ */
  /* PLACEHOLDERS — troque aqui (valem para o painel de partidas, o check-in,   */
  /* o cartão de embarque, a legenda da cena e a legenda do voo)               */
  /* ------------------------------------------------------------------ */
  const NUMERO_VOO = 'TE 2026';                                    // o número do voo
  const UNIDADE_4 = { cidade: 'Unidade 4', uf: '--', nome: 'a definir' }; // a 4ª unidade (ainda sem nome)
  DL.Viagem = { voo: NUMERO_VOO, destino: 'Canaã dos Carajás' };

  /* ------------------------------------------------------------------ */
  /* Layout (tiles de 16 px)                                             */
  /* ------------------------------------------------------------------ */
  const W = 30, H = 19;                            // só o saguão (e as vidraças da frente e da direita)
  const SALAO = { x0: 1, y0: 2, x1: 29, y1: 18 };  // o saguão: x 1..28, y 2..17
  const PORTAO = { x0: 24, x1: 26 };               // o vão do Portão 1 na vidraça de baixo (tiles 24 e 25)
  const ENTRADA = { x0: 4, x1: 6 };                // a porta de entrada do saguão (tiles 4 e 5), por onde chega gente
  const VY = SALAO.y1 * T, VX = SALAO.x1 * T;      // a linha da vidraça de baixo (y) e a da direita (x)
  const HP = 76;                                   // a altura das paredes do fundo (o saguão é alto)
  const HV = 34;                                   // a altura da vidraça da frente (cortada, como na faculdade)
  const PORTA_X = { portao: PORTAO.x0 * T, entrada: ENTRADA.x0 * T }; // onde começa cada porta de vidro (px)
  function letra(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= W || ty >= H) return 'Y';
    if (tx >= SALAO.x0 && tx < SALAO.x1 && ty >= SALAO.y0 && ty < SALAO.y1) return 'H';
    const porta = (tx >= PORTAO.x0 && tx < PORTAO.x1) || (tx >= ENTRADA.x0 && tx < ENTRADA.x1);
    if (ty === SALAO.y1 && tx >= SALAO.x0 && tx <= SALAO.x1) return porta ? 'U' : 'F';
    if (tx === SALAO.x1 && ty >= SALAO.y0 && ty < SALAO.y1) return 'F';
    return 'Y';
  }
  const ROWS = [];
  for (let y = 0; y < H; y++) { let s = ''; for (let x = 0; x < W; x++) s += letra(x, y); ROWS.push(s); }
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 'Y' : ROWS[y][x]);
  const LETRAS = ['H', 'F', 'U', 'Y'];
  for (const k of LETRAS) if (DL.FLOORS[k] || DL.SOLID_TILES[k]) console.warn('aeroporto.js: a letra "' + k + '" já é usada por outro mapa (DL.FLOORS / DL.SOLID_TILES)');
  Object.assign(DL.SOLID_TILES, { F: 1, U: 1, Y: 1 });
  for (const k of LETRAS) DL.FLOORS[k] = (g, px, py) => R(g, px, py, T, T, '#cfc8bb'); // (só até pintaChao pintar o chão de verdade)

  // o avião (px do mundo, como ele era desenhado ao lado do saguão): cauda em -x, nariz em +x.
  // Não aparece mais aqui; a pista (pista.js) usa o sprite pronto e o desloca (DL.Aeroporto.poe).
  const AV = { xt: 36, x0: 80, x1: 410, xn: 456, yc: 496, hw: 20, zb: 22, zt: 68 };

  /* ------------------------------------------------------------------ */
  /* Ajudas de desenho                                                   */
  /* ------------------------------------------------------------------ */
  // um sprite isométrico pintado uma vez (igual ao da rua): região do chão (x0, y0)–(x1, y1) e a altura
  function isoSpr(x0, y0, x1, y1, alt, pad, fn) {
    const X0 = Math.floor(x0 - y1) - pad, X1 = Math.ceil(x1 - y0) + pad, Y0 = Math.floor((x0 + y0) / 2 - alt) - pad, Y1 = Math.ceil((x1 + y1) / 2) + pad;
    const c = DL.mk(X1 - X0, Y1 - Y0), g = c.getContext('2d'), fsc = { S: 1, ox: X0, oy: Y0 };
    g.imageSmoothingEnabled = false; g.lineWidth = 1; g.lineJoin = 'round';
    const o = { c, g, fsc, X0, Y0,
      iso() { K.isoT(g, fsc); },
      // cola uma imagem plana numa face: O = canto de cima (x, y, z), U = para onde a imagem anda, V = para baixo
      parede(img, O, U, V, alpha) { K.setMap(g, fsc, O, U, V || [0, 0, -1]); g.globalAlpha = alpha == null ? 1 : alpha; g.drawImage(img, 0, 0); g.globalAlpha = 1; K.isoT(g, fsc); },
    };
    K.isoT(g, fsc);
    fn(o, g);
    return o;
  }
  const blit = (nome) => (g, sc, e) => { const s = PR[nome]; if (!s) return; K.isoT(g, sc); g.drawImage(s.c, s.X0 + (e.dx || 0), s.Y0 + (e.dx || 0) / 2); };
  function plana(w, h, fn) { const c = DL.mk(w, h), g = c.getContext('2d'); g.imageSmoothingEnabled = false; fn(g); return c; }
  // texto 3 × 5 (arte.js), com acentos
  const txt = (g, s, x, y, k, cor) => A.text(g, s, x, y, k, cor);
  const txtW = (s, k) => A.textW(s, k);
  const disc = A.disc;
  // cor com luz: base × k (0..1+), puxando para o quente
  function luz(hex, k) {
    const c = rgbOf(hex);
    return 'rgb(' + c.map((v, i) => Math.round(clamp(v * k + (i === 0 ? 6 : i === 1 ? 2 : -4) * (k - 0.7), 0, 255))).join(',') + ')';
  }

  /* O logo da Trivento Educação: círculo rosa com três triângulos brancos (contorno), um atrás do outro */
  const TRI = [
    [[-0.25, -0.34], [0.63, -0.34], [0.19, 0.28]],
    [[-0.49, -0.22], [0.38, -0.22], [-0.05, 0.40]],
    [[-0.74, -0.10], [0.03, -0.10], [-0.30, 0.52]],
  ];
  function dentroTri(t, x, y) {
    const s = (a, b) => (x - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (y - b[1]);
    const d1 = s(t[0], t[1]), d2 = s(t[1], t[2]), d3 = s(t[2], t[0]);
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
  }
  function distSeg(px, py, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], k = clamp(((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy), 0, 1);
    return Math.hypot(px - a[0] - k * dx, py - a[1] - k * dy);
  }
  // r = raio em px; anel = cor de um anel fino em volta (para o logo sobre fundo rosa)
  function logo(g, cx, cy, r, anel) {
    if (anel) disc(g, cx, cy, r + 1, anel);
    disc(g, cx, cy, r, ROSA);
    if (r <= 6) { // pequeno: só o triângulo da frente, em contorno
      const h = Math.max(2, r - 2);
      for (let j = 0; j <= h; j++) {
        const m = Math.round(h * (1 - j / h)), y = cy - Math.ceil(h / 2) + j;
        if (j === 0) R(g, cx - m - 1, y, 2 * m + 1, 1, '#ffffff');
        else { R(g, cx - m - 1, y, 1, 1, '#ffffff'); R(g, cx + m - 1, y, 1, 1, '#ffffff'); }
      }
      R(g, cx - h + 1, cy - Math.ceil(h / 2) - 1, 2 * h, 1, 'rgba(255,255,255,0.5)');
      return;
    }
    const esp = Math.max(0.9, r * 0.1) / r;
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      if (i * i + j * j > r * r) continue;
      const x = (i + 0.5) / r, y = (j + 0.5) / r;
      for (let n = 0; n < 3; n++) {
        const t = TRI[2 - n]; // da frente para trás
        const borda = Math.min(distSeg(x, y, t[0], t[1]), distSeg(x, y, t[1], t[2]), distSeg(x, y, t[2], t[0])) < esp;
        if (borda) { R(g, cx + i, cy + j, 1, 1, '#ffffff'); break; }
        if (dentroTri(t, x, y)) break; // tampado pelo triângulo da frente
      }
    }
  }
  DL.logoTrivento = logo;

  /* ------------------------------------------------------------------ */
  /* O chão: só o saguão (pedra polida); fora dele fica transparente e aparece o céu da tarde (background) */
  /* ------------------------------------------------------------------ */
  const PISO = ['#ddd6ca', '#d7d0c3', '#e1dacf', '#d3ccbf'];
  function pintaChao(c) {
    const g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, c.width, c.height);
    // o piso vai até a linha das vidraças (por baixo delas), nem um pixel para fora
    g.save();
    g.beginPath(); g.rect(SALAO.x0 * T, SALAO.y0 * T, VX + 3 - SALAO.x0 * T, VY + 3 - SALAO.y0 * T); g.clip();
    // pedra polida em placas de 32 px
    for (let by = SALAO.y0 * T; by < (SALAO.y1 + 1) * T; by += 32) for (let bx = SALAO.x0 * T; bx < (SALAO.x1 + 1) * T; bx += 32) {
      const cor = PISO[Math.floor(hash(bx * 31 + by * 17) * PISO.length)];
      R(g, bx, by, 32, 32, cor);
      R(g, bx, by, 32, 1, '#bfb6a8'); R(g, bx, by, 1, 32, '#bfb6a8');
      R(g, bx + 1, by + 1, 31, 1, DL.shade(cor, 0.08));
      for (let i = 0; i < 9; i++) { const a = hash(bx * 3 + by * 7 + i * 13), b = hash(bx * 11 + by * 5 + i * 7); R(g, bx + 1 + Math.floor(a * 30), by + 1 + Math.floor(b * 30), 1, 1, i % 2 ? DL.shade(cor, -0.05) : DL.shade(cor, 0.05)); }
    }
    // reflexo das luzes do teto (poças claras) — o piso é polido
    g.globalCompositeOperation = 'lighter';
    for (let y = SALAO.y0 * T + 40; y < VY; y += 64) for (let x = SALAO.x0 * T + 40; x < VX; x += 64) DL.pool(g, x, y, 30, 'rgba(255,240,215,0.05)');
    g.globalCompositeOperation = 'source-over';
    // o sol da tarde entra pela vidraça (de baixo e da direita): faixas inclinadas, com a sombra dos montantes
    for (let y = VY - 76; y < VY; y++) for (let x = SALAO.x0 * T; x < VX; x++) {
      const d = VY - y, src = x + d * 0.9, k = ((src % 32) + 32) % 32;
      if (k < 3) continue;
      const q = Math.max(0, 1 - d / 76), a = 0.3 * q * q;
      if (a > 0.01) R(g, x, y, 1, 1, 'rgba(255,198,120,' + a.toFixed(3) + ')');
    }
    for (let x = VX - 60; x < VX; x++) for (let y = SALAO.y0 * T; y < VY; y++) {
      const d = VX - x, src = y + d * 0.9, k = ((src % 32) + 32) % 32;
      if (k < 3) continue;
      const q = Math.max(0, 1 - d / 60), a = 0.22 * q * q;
      if (a > 0.01) R(g, x, y, 1, 1, 'rgba(255,198,120,' + a.toFixed(3) + ')');
    }
    // a sombra das paredes altas no chão, junto delas
    for (let i = 0; i < 10; i++) { R(g, SALAO.x0 * T, SALAO.y0 * T + i, VX - SALAO.x0 * T, 1, 'rgba(60,40,30,' + (0.18 - i * 0.018).toFixed(3) + ')'); R(g, SALAO.x0 * T + i, SALAO.y0 * T, 1, VY - SALAO.y0 * T, 'rgba(60,40,30,' + (0.18 - i * 0.018).toFixed(3) + ')'); }
    g.restore();
  }

  /* ------------------------------------------------------------------ */
  /* As paredes do fundo, com o painel de partidas e o letreiro           */
  /* ------------------------------------------------------------------ */
  const PAREDE = '#e4ded3';
  function forro(g, w) {
    R(g, 0, 0, w, HP, PAREDE);
    R(g, 0, 0, w, 1, '#fbf8f2');
    R(g, 0, 1, w, 4, '#f3efe8'); for (let i = 0; i < w; i += 8) R(g, i, 1, 1, 4, '#ddd7cc');
    R(g, 0, 5, w, 1, '#c9c2b6');
    // spots no trilho e o facho de luz quente na parede
    R(g, 0, 6, w, 1, '#5a5d62');
    for (let i = 8; i < w; i += 32) {
      R(g, i + 6, 7, 3, 2, '#2e3034'); R(g, i + 7, 9, 1, 1, '#ffe2a8');
      for (let k = 0; k < 18; k++) R(g, i + 7 - (k >> 1), 10 + k, 1 + (k >> 1) * 2, 1, 'rgba(255,226,170,' + (0.14 - k * 0.0075).toFixed(3) + ')');
    }
    // rodapé de aço escovado
    R(g, 0, HP - 6, w, 1, '#ffffff'); R(g, 0, HP - 5, w, 4, '#a9afb8'); R(g, 0, HP - 1, w, 1, '#7d8590');
  }
  /* O painel de partidas, com letras que viram (split-flap). Não fica pintado na parede: é um objeto à
     parte (PAINEL), redesenhado numa imagem pequena só quando alguma letra vira, e colado na parede. */
  const FLAP = ' ABCDEFGHIJKLMNOPQRSTUVWXYZÁÃÇ0123456789:-'; // a ordem das plaquinhas no tambor
  const PW = 132, PH = 50, CEL = 4, PASSO_FLAP = 0.045;
  const COR = { amarelo: '#ffd27a', verde: '#7ee0a1', apagado: '#58627a', destino: '#ffd27a', titulo: '#ffc285' };
  const PAINEL = { c: null, g: null, fil: [], relogio: null, status: null, suja: true, min: 16 * 60 + 40, tMin: 0 };
  // uma fileira de plaquinhas: x, y (px no painel), quantas letras, cor, alinhamento
  function fileira(x, y, n, cor, dir) { return { x, y, n, cor, dir, cel: Array.from({ length: n }, () => ({ cur: 0, tgt: 0, w: 0, acc: 0, vira: 0 })) }; }
  // muda o texto da fileira: só as letras que mudam viram, em cascata da esquerda para a direita
  function escreve(f, s, atraso) {
    s = s.toUpperCase().slice(0, f.n);
    s = f.dir ? s.padStart(f.n) : s.padEnd(f.n);
    f.cel.forEach((c, i) => {
      const k = Math.max(0, FLAP.indexOf(s[i]));
      if (k !== c.tgt || atraso != null) { c.tgt = k; c.w = (atraso || 0) + i * 0.035; c.acc = 0; }
    });
  }
  const hora = (m) => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  function montaPainel() {
    if (!PAINEL.c) { PAINEL.c = DL.mk(PW + 4, PH + 5); PAINEL.g = PAINEL.c.getContext('2d'); }
    const fil = [], lib = DL.Progresso ? DL.Progresso.liberadas() : ['canaa'];
    UNIDADES.forEach((u, i) => {
      const y = 15 + i * 9, ativa = u.id === 'canaa';
      const dest = fileira(4, y, 18, ativa || lib.includes(u.id) ? COR.destino : COR.apagado);
      const st = fileira(PW - 4 - 8 * CEL, y, 8, ativa ? COR.amarelo : COR.apagado, true);
      dest.txt = u.cidade; st.txt = ativa ? (DL.Aeroporto && DL.Aeroporto.st.passagem ? 'EMBARQUE' : 'CHECK-IN') : 'EM BREVE';
      if (ativa) PAINEL.status = st;
      fil.push(dest, st);
    });
    PAINEL.relogio = fileira(PW - 4 - 5 * CEL, 3, 5, COR.titulo);
    PAINEL.relogio.txt = hora(PAINEL.min);
    fil.push(PAINEL.relogio);
    PAINEL.fil = fil;
    // ao entrar, todas as plaquinhas começam em branco e viram uma vez até o texto
    fil.forEach((f, i) => escreve(f, f.txt, 0.5 + Math.floor(i / 2) * 0.22));
    PAINEL.suja = true;
  }
  function viraPainel(dt) {
    PAINEL.tMin += dt;
    if (PAINEL.tMin >= 6) { PAINEL.tMin -= 6; PAINEL.min++; escreve(PAINEL.relogio, hora(PAINEL.min)); } // o relógio anda (1 min a cada 6 s)
    for (const f of PAINEL.fil) for (const c of f.cel) {
      if (c.vira > 0) { c.vira -= dt; if (c.vira <= 0) PAINEL.suja = true; }
      if (c.cur === c.tgt) continue;
      if (c.w > 0) { c.w -= dt; continue; }
      c.acc += dt;
      while (c.acc >= PASSO_FLAP && c.cur !== c.tgt) { c.cur = (c.cur + 1) % FLAP.length; c.acc -= PASSO_FLAP; c.vira = PASSO_FLAP * 0.8; PAINEL.suja = true; }
    }
  }
  function pintaPainel() {
    const g = PAINEL.g, x = 2, y = 2;
    R(g, 0, 0, PW + 4, PH + 4, '#2a2f38'); R(g, 0, PH + 4, PW + 4, 1, '#151820');
    R(g, x, y, PW, PH, '#0d1320');
    R(g, x, y, PW, 10, '#15203a');
    txt(g, 'PARTIDAS', x + 4, y + 3, 1, COR.titulo);
    R(g, x + 1, y + 12, PW - 2, 9, '#2a1430'); // a linha de Canaã dos Carajás, destacada
    for (const f of PAINEL.fil) f.cel.forEach((c, i) => {
      const cx = x + f.x + i * CEL, cy = y + f.y;
      R(g, cx, cy - 1, 3, 7, '#141b2b');                            // a plaquinha
      const ch = FLAP[c.cur];
      if (ch !== ' ') txt(g, ch, cx, cy, 1, f.cor);
      R(g, cx, cy + 2, 3, 1, 'rgba(0,0,0,0.45)');                   // o corte no meio (onde a plaquinha dobra)
      if (c.vira > 0) R(g, cx, cy - 1, 3, 3, 'rgba(255,255,255,0.22)'); // virando: a metade de cima brilha
    });
    for (let j = y + 11; j < y + PH; j += 2) R(g, x, j, PW, 1, 'rgba(255,255,255,0.025)'); // linhas de tela
    PAINEL.suja = false;
  }
  function desenhaPainel(g, sc) {
    if (!PAINEL.c) return null;
    if (PAINEL.suja) pintaPainel();
    // na parede de trás (y = 32), onde a imagem da parede tinha o painel (imagem x 16.., y 14..)
    K.setMap(g, sc, [SALAO.x0 * T + 16, 32.1, HP - 14], [1, 0, 0], [0, 0, -1]);
    g.drawImage(PAINEL.c, 0, 0);
    K.isoT(g, sc);
    return null;
  }
  function posterCanaa(g, x, y) {
    const w = 84, h = 46;
    R(g, x - 2, y - 2, w + 4, h + 4, '#2a2f38');
    // o pôr do sol de Canaã, com o lago (a próxima parada da viagem)
    const ceu = ['#3a1e48', '#682a52', '#a8323e', '#d8502e', '#f07a2a', '#f9a83a', '#fdd46a'];
    for (let j = 0; j < 30; j++) R(g, x, y + j, w, 1, ceu[Math.min(6, Math.floor((j / 30) * 7))]);
    disc(g, x + 56, y + 27, 7, '#fff3c0');
    R(g, x, y + 26, w, 4, '#5a3a5c'); for (let i = 0; i < w; i += 6) R(g, x + i, y + 24 - (i % 4), 4, 3 + (i % 4), '#3e2a48');
    for (let j = 30; j < h - 10; j++) R(g, x, y + j, w, 1, j % 2 ? '#2a3a6a' : '#31437a');
    for (let j = 30; j < h - 10; j += 2) R(g, x + 52 + ((j * 3) % 5), y + j, 6 - ((j * 3) % 5), 1, '#f9c670');
    R(g, x, y + h - 10, w, 10, '#141826');
    txt(g, 'CANAÃ DOS CARAJÁS', x + Math.round((w - txtW('CANAÃ DOS CARAJÁS', 1)) / 2), y + h - 7, 1, '#ffffff');
  }
  function fazParedeN() {
    const w = VX - SALAO.x0 * T; // 448
    const img = plana(w, HP, (g) => {
      forro(g, w);
      // (o painel de partidas fica em x 16..152, y 14..69: é o objeto PAINEL, com letras que viram)
      // o letreiro da Trivento Educação em cima do balcão do check-in (balcão: x 176..320 → imagem 160..304)
      const bx = 150, bw = 164;
      R(g, bx, 14, bw, 18, ROSA); R(g, bx, 14, bw, 1, ROSA_CLARO); R(g, bx, 31, bw, 1, ROSA_ESC);
      logo(g, bx + 11, 23, 7, '#ffffff');
      txt(g, 'TRIVENTO EDUCAÇÃO', bx + 24, 21, 2, '#ffffff');
      // check-in e as plaquinhas dos guichês
      txt(g, 'CHECK-IN', bx + Math.round((bw - txtW('CHECK-IN', 1)) / 2), 37, 1, '#5d6573');
      [184, 232, 280].forEach((gx, i) => {
        const x = gx - 16 + 6;
        R(g, x, 45, 20, 10, '#1b2230'); R(g, x, 54, 20, 1, ROSA);
        txt(g, String(i + 1), x + 8, 47, 1, '#ffffff');
      });
      posterCanaa(g, 344, 14);
    });
    return isoSpr(8, 24, VX, 32, HP + 2, 2, (o, g) => {
      K.box(g, 8, 24, VX, 32, 0, HP, { s: '#d9d2c6', e: '#b8b0a3', t: '#f4f1ea' });
      o.parede(img, [SALAO.x0 * T, 32, HP], [1, 0, 0]);
      K.line(g, [8, 32, HP], [VX, 32, HP], 'rgba(255,255,255,0.4)');
    });
  }
  function fazParedeO() {
    const w = VY - SALAO.y0 * T; // 256 (a imagem anda de y = 288 para y = 32)
    const img = plana(w, HP, (g) => {
      forro(g, w);
      R(g, 0, 0, w, HP, 'rgba(0,0,0,0.06)'); // esta parede fica um pouco mais na sombra
      txt(g, 'AEROPORTO', 18, 18, 3, '#2a3550');
      R(g, 18, 38, 105, 1, '#c9c2b6');
      txt(g, 'BOA VIAGEM', 18, 43, 1, '#7d8590');
      // placa amarela de direção (padrão de aeroporto)
      const px = 150, py = 16;
      R(g, px, py, 92, 24, '#22262e'); R(g, px, py + 23, 92, 1, '#0f1116');
      txt(g, 'EMBARQUE', px + 24, py + 4, 1, '#f7c843');
      txt(g, 'PORTÃO 1', px + 24, py + 14, 1, '#f7c843');
      // a seta ← (a imagem desta parede anda de sul para norte: a esquerda dela aponta para o Portão 1, ao sul;
      // com haste, porque um "<" sozinho, inclinado na parede isométrica, parece um "?")
      R(g, px + 6, py + 11, 10, 2, '#f7c843');
      for (let j = 0; j < 4; j++) { R(g, px + 9 - j, py + 8 + j, 2, 1, '#f7c843'); R(g, px + 9 - j, py + 15 - j, 2, 1, '#f7c843'); }
      // a propaganda da Trivento: o avião rosa num quadro de luz
      R(g, 150, 46, 92, 2, '#c9c2b6');
    });
    return isoSpr(8, 32, 16, VY, HP + 2, 2, (o, g) => {
      K.box(g, 8, 32, 16, VY, 0, HP, { s: '#b8b0a3', e: '#cfc8bb', t: '#f4f1ea' });
      o.parede(img, [16, VY, HP], [0, -1, 0]);
      K.line(g, [16, 32, HP], [16, VY, HP], 'rgba(255,255,255,0.35)');
    });
  }

  /* ------------------------------------------------------------------ */
  /* A vidraça da frente (baixa, para ver o saguão por cima, como na faculdade) */
  /* ------------------------------------------------------------------ */
  const ALU = { s: '#c8ccd2', e: '#9aa3b0', t: '#e9ecef' };
  const PILAR = { s: '#f1eee8', e: '#cbc5b9', t: '#ffffff' };
  function fazVidracaS() {
    return isoSpr(SALAO.x0 * T, VY - 2, VX + 4, VY + 4, HV + 2, 2, (o, g) => {
      const y0 = VY - 2, y1 = VY + 2;
      const vao = (x) => x === PORTA_X.portao || x === PORTA_X.entrada; // os vãos das portas (cada porta é outro objeto)
      for (let x = SALAO.x0 * T; x < VX; x += 32) {
        if (vao(x)) continue;
        K.poly(g, [[x, y1, 3], [x + 32, y1, 3], [x + 32, y1, HV - 3], [x, y1, HV - 3]], 'rgba(176,208,238,0.16)', false);
        K.line(g, [x + 6, y1, HV - 6], [x + 11, y1, HV - 16], 'rgba(255,255,255,0.38)');
        K.line(g, [x + 9, y1, HV - 6], [x + 12, y1, HV - 12], 'rgba(255,255,255,0.22)');
      }
      for (let x = SALAO.x0 * T; x <= VX; x += 32) {
        const pilar = (x - SALAO.x0 * T) % 128 === 0;
        K.box(g, x - (pilar ? 2 : 1), y0, x + (pilar ? 2 : 1), y1, 0, HV, pilar ? PILAR : ALU);
      }
      // a soleira escura, interrompida nas portas
      const cortes = [SALAO.x0 * T, PORTA_X.entrada, PORTA_X.entrada + 32, PORTA_X.portao, PORTA_X.portao + 32, VX];
      for (let i = 0; i < cortes.length; i += 2) K.box(g, cortes[i], y0, cortes[i + 1], y1, 0, 3, { s: '#4a505b', e: '#353a43', t: '#6b717b' });
      K.box(g, SALAO.x0 * T, y0, VX + 2, y1, HV - 3, HV, { s: '#e9ecef', e: '#b9c0c9', t: '#ffffff' });
    });
  }
  function fazVidracaL() {
    return isoSpr(VX - 2, SALAO.y0 * T, VX + 2, VY, HV + 2, 2, (o, g) => {
      const x0 = VX - 2, x1 = VX + 2;
      for (let y = SALAO.y0 * T; y < VY; y += 32) {
        K.poly(g, [[x1, y + 32, 3], [x1, y, 3], [x1, y, HV - 3], [x1, y + 32, HV - 3]], 'rgba(160,196,232,0.14)', false);
        K.line(g, [x1, y + 26, HV - 6], [x1, y + 21, HV - 16], 'rgba(255,255,255,0.32)');
      }
      for (let y = SALAO.y0 * T; y <= VY; y += 32) {
        const pilar = (y - SALAO.y0 * T) % 128 === 0;
        K.box(g, x0, y - (pilar ? 2 : 1), x1, y + (pilar ? 2 : 1), 0, HV, pilar ? PILAR : ALU);
      }
      K.box(g, x0, SALAO.y0 * T, x1, VY, 0, 3, { s: '#4a505b', e: '#353a43', t: '#6b717b' });
      K.box(g, x0, SALAO.y0 * T, x1, VY, HV - 3, HV, { s: '#e9ecef', e: '#b9c0c9', t: '#ffffff' });
    });
  }
  // uma porta de vidro de correr (e.open de 0 a 1) num vão da vidraça da frente (e.x0); a do Portão 1
  // tem a placa rosa com o "1" em cima, a da entrada uma placa escura
  function desenhaPorta(g, sc, e) {
    K.isoT(g, sc);
    const y1 = VY + 2, x0 = e.x0, L = 32, Hd = 30, d = clamp(e.open || 0, 0, 1) * 13;
    const P = (u, z) => [x0 + u, y1, z];
    for (const [a, b] of [[2 - d, 16 - d], [16 + d, L - 2 + d]]) {
      K.poly(g, [P(a, 1), P(b, 1), P(b, Hd), P(a, Hd)], 'rgba(176,208,238,0.22)', false);
      K.line(g, P(a, 1), P(a, Hd), '#b9c0c9'); K.line(g, P(b, 1), P(b, Hd), '#b9c0c9');
      K.line(g, P(a + 3, Hd - 4), P(a + 7, Hd - 12), 'rgba(255,255,255,0.45)');
    }
    K.box(g, x0, VY - 2, x0 + 2, y1, 0, HV, ALU);
    K.box(g, x0 + L - 2, VY - 2, x0 + L, y1, 0, HV, ALU);
    K.box(g, x0, VY - 2, x0 + L, y1, Hd, HV, ALU);
    if (e.id === 'PORTAO') {
      K.box(g, x0 + 10, VY - 1, x0 + 22, y1, HV + 1, HV + 8, { s: ROSA, e: ROSA_ESC, t: ROSA_CLARO });
      K.line(g, [x0 + 15, y1 + 0.1, HV + 6], [x0 + 15, y1 + 0.1, HV + 3], '#ffffff');
      K.line(g, [x0 + 16, y1 + 0.1, HV + 6], [x0 + 16, y1 + 0.1, HV + 3], '#ffffff');
    } else {
      K.box(g, x0 + 6, VY - 1, x0 + 26, y1, HV + 1, HV + 6, { s: '#2a2f38', e: '#1d2026', t: '#3a3f47' });
      K.line(g, [x0 + 9, y1 + 0.1, HV + 4], [x0 + 23, y1 + 0.1, HV + 4], '#f7c843'); // "ENTRADA", em traço
    }
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* Móveis do saguão                                                    */
  /* ------------------------------------------------------------------ */
  // o balcão do check-in: 3 guichês (x 176..320, y 48..64) com as esteiras de bagagem entre eles
  function fazBalcao() {
    return isoSpr(170, 40, 326, 66, 34, 3, (o, g) => {
      const y0 = 50, y1 = 64;
      K.box(g, 176, y0, 320, y1, 0, 2, { s: '#6b717b', e: '#4a505b', t: '#8a919c' });
      [184, 232, 280].forEach((x, i) => {
        // as esteiras de bagagem (borracha escura) entre os guichês
        if (i < 2) { K.box(g, x + 32, y0 + 2, x + 48, y1, 0, 7, { s: '#3a3f47', e: '#2a2e35', t: '#22252b' }); for (let k = x + 34; k < x + 48; k += 3) K.line(g, [k, y0 + 2, 7.05], [k, y1, 7.05], '#2f3339'); }
        K.box(g, x, y0, x + 32, y1, 0, 16, { s: '#f2efe9', e: '#d6d0c5', t: '#cfc6b6' });
        K.box(g, x, y0 - 2, x + 32, y0 + 1, 16, 21, { s: '#ece8e1', e: '#cbc5b9', t: '#f7f5f0' }); // o anteparo de trás
        // faixa rosa e o logo na frente
        K.poly(g, [[x, y1, 11], [x + 32, y1, 11], [x + 32, y1, 9], [x, y1, 9]], ROSA);
        K.poly(g, [[x, y1, 9], [x + 32, y1, 9], [x + 32, y1, 8], [x, y1, 8]], ROSA_ESC);
        // o monitor do atendente (de costas para nós) e o leitor do cartão
        K.box(g, x + 8, y0 + 1, x + 20, y0 + 3, 21, 29, { s: '#2a2e35', e: '#1d2026', t: '#3a3f47' });
        K.box(g, x + 22, y0 + 5, x + 27, y0 + 9, 16, 18, { s: '#3a3f47', e: '#2a2e35', t: '#5d6573' });
      });
      // as divisórias nas pontas
      K.box(g, 172, 40, 176, y1, 0, 22, { s: '#d6d0c5', e: '#c0b9ad', t: '#ece8e1' });
      K.box(g, 320, 40, 324, y1, 0, 22, { s: '#d6d0c5', e: '#c0b9ad', t: '#ece8e1' });
    });
  }
  // o logo pintado na frente de cada guichê (por cima do sprite, numa face)
  function fazLogosBalcao() {
    const img = plana(12, 12, (g) => logo(g, 6, 6, 5));
    return isoSpr(170, 40, 326, 66, 34, 3, (o) => { for (const x of [184, 232, 280]) o.parede(img, [x + 10, 64, 21], [1, 0, 0], [0, 0, -1]); });
  }
  // a fila: postes cromados com fita rosa (y 104)
  function fazFila() {
    return isoSpr(170, 96, 312, 112, 20, 3, (o, g) => {
      const y = 104, xs = [];
      for (let x = 180; x <= 304; x += 16) xs.push(x);
      for (let i = 0; i < xs.length - 1; i++) {
        K.line(g, [xs[i], y, 12], [xs[i + 1], y, 12], ROSA);
        K.line(g, [xs[i], y, 11], [xs[i + 1], y, 11], ROSA_ESC);
      }
      for (const x of xs) {
        K.box(g, x - 2, y - 2, x + 2, y + 2, 0, 1, { s: '#3a3f47', e: '#2a2e35', t: '#5d6573' });
        K.box(g, x - 0.5, y - 0.5, x + 0.5, y + 0.5, 1, 13, { s: '#d8dde3', e: '#9aa3b0', t: '#ffffff' });
        K.box(g, x - 1, y - 1, x + 1, y + 1, 13, 14, { s: '#e9ecef', e: '#b9c0c9', t: '#ffffff' });
      }
    });
  }
  // uma fileira de cadeiras de aeroporto, viradas para a vidraça (para +y); n lugares a partir de (tx, ty)
  const ESTOFADO = { s: '#2f4f7e', e: '#25406a', t: '#3c6096' };
  function fazCadeiras(tx, ty, n) {
    const x0 = tx * T, y0 = ty * T, x1 = x0 + n * T;
    return isoSpr(x0 - 2, y0, x1 + 2, y0 + T, 24, 3, (o, g) => {
      K.box(g, x0 + 2, y0 + 7, x0 + 4, y0 + 10, 0, 6, { s: '#5d6573', e: '#454b55', t: '#7d8590' });
      K.box(g, x1 - 4, y0 + 7, x1 - 2, y0 + 10, 0, 6, { s: '#5d6573', e: '#454b55', t: '#7d8590' });
      K.box(g, x0 + 1, y0 + 7, x1 - 1, y0 + 10, 5, 7, { s: '#9aa3b0', e: '#7d8590', t: '#c8ccd2' });
      for (let i = 0; i < n; i++) {
        const x = x0 + i * T;
        K.box(g, x + 2, y0 + 4, x + 14, y0 + 6, 8, 21, ESTOFADO);          // encosto
        K.box(g, x + 2, y0 + 6, x + 14, y0 + 14, 7, 10, ESTOFADO);          // assento
        K.box(g, x, y0 + 5, x + 2, y0 + 13, 7, 14, { s: '#b9c0c9', e: '#8a929c', t: '#e9ecef' }); // braço
      }
      K.box(g, x1 - 2, y0 + 5, x1, y0 + 13, 7, 14, { s: '#b9c0c9', e: '#8a929c', t: '#e9ecef' });
    });
  }
  // coluna redonda branca (do chão ao alto)
  function fazPilar(tx, ty) {
    const cx = tx * T + 8, cy = ty * T + 8, r = 6;
    return isoSpr(cx - r, cy - r, cx + r, cy + r, HP + 2, 2, (o, g) => {
      const n = 12, pts = [];
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
      for (let i = 0; i < n; i++) {
        const p = pts[i], q = pts[(i + 1) % n], nx = (p[0] + q[0]) / 2 - cx, ny = (p[1] + q[1]) / 2 - cy;
        if (nx + ny < -1) continue; // as de trás não aparecem
        const k = 0.78 + 0.22 * clamp((nx * 0.55 + ny * 0.8) / r, -1, 1);
        K.poly(g, [[p[0], p[1], 0], [q[0], q[1], 0], [q[0], q[1], HP], [p[0], p[1], HP]], luz('#f3efe8', k));
      }
      K.poly(g, pts.map((p) => [p[0], p[1], HP]), '#ffffff');
      K.poly(g, pts.map((p) => [p[0], p[1], 4]), 'rgba(0,0,0,0)');
      for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; if ((p[0] + q[0]) / 2 - cx + (p[1] + q[1]) / 2 - cy > -1) K.line(g, [p[0], p[1], 4], [q[0], q[1], 4], '#a9afb8'); }
    });
  }
  // planta grande (palmeira-de-salão) num vaso cinza
  function fazPlanta(tx, ty, seed) {
    const cx = tx * T + 8, cy = ty * T + 8;
    return isoSpr(cx - 8, cy - 8, cx + 8, cy + 8, 46, 14, (o, g) => {
      K.box(g, cx - 6, cy - 6, cx + 6, cy + 6, 0, 11, { s: '#5a606b', e: '#454b55', t: '#3a3326' });
      K.box(g, cx - 6, cy - 6, cx + 6, cy + 6, 10, 11, { s: '#6b717b', e: '#545a64', t: '#3a3326' });
      const X = IX(cx, cy), Y = IY(cx, cy, 11);
      const folhas = ['#2f6b3e', '#3c8a4c', '#4fa35c', '#275a34', '#5cb86a'];
      for (let i = 0; i < 14; i++) {
        const a = -Math.PI / 2 + (hash(seed * 31 + i * 7) - 0.5) * 2.6, L = 14 + hash(seed + i * 13) * 16;
        const c = folhas[i % folhas.length];
        for (let s = 0; s < L; s++) {
          const k = s / L, x = X + Math.cos(a) * s * 0.9, y = Y + Math.sin(a) * s + k * k * L * 0.55;
          R(g, Math.round(x), Math.round(y), 1, 1, c);
          if (s > 3 && s % 2 === 0) { R(g, Math.round(x - 1 - k), Math.round(y + 1), 1, 1, c); R(g, Math.round(x + 1 + k), Math.round(y + 1), 1, 1, DL.shade(c, -0.1)); }
        }
      }
      R(g, X, Y - 2, 1, 3, '#5a4630');
    });
  }
  // lixeira de aço
  function fazLixeira(tx, ty) {
    const cx = tx * T + 8, cy = ty * T + 8;
    return isoSpr(cx - 4, cy - 4, cx + 4, cy + 4, 16, 2, (o, g) => {
      K.box(g, cx - 3, cy - 3, cx + 3, cy + 3, 0, 12, { s: '#a9afb8', e: '#7d8590', t: '#c8ccd2' });
      K.box(g, cx - 3, cy - 3, cx + 3, cy + 3, 12, 13, { s: '#5d6573', e: '#454b55', t: '#2a2e35' });
    });
  }
  // totem de informações (tela de pé)
  function fazTotem(tx, ty) {
    const cx = tx * T + 8, cy = ty * T + 8;
    const tela = plana(14, 22, (g) => {
      R(g, 0, 0, 14, 22, '#0d1320'); R(g, 0, 0, 14, 4, ROSA);
      for (let i = 0; i < 4; i++) { R(g, 2, 6 + i * 4, i === 0 ? 9 : 7, 1, i === 0 ? '#ffd27a' : '#58627a'); R(g, 11, 6 + i * 4, 1, 1, i === 0 ? '#7ee0a1' : '#58627a'); }
    });
    return isoSpr(cx - 6, cy - 4, cx + 6, cy + 4, 40, 3, (o, g) => {
      K.box(g, cx - 5, cy - 3, cx + 5, cy + 3, 0, 2, { s: '#3a3f47', e: '#2a2e35', t: '#5d6573' });
      K.box(g, cx - 7, cy - 1, cx + 7, cy + 1, 2, 34, { s: '#e9ecef', e: '#b9c0c9', t: '#ffffff' });
      o.parede(tela, [cx - 7, cy + 1.05, 32], [1, 0, 0]);
    });
  }
  // máquina de café / lanche encostada na parede da esquerda (a frente olha para +x)
  function fazMaquina(tx, ty, cor) {
    const x0 = tx * T + 2, y0 = ty * T + 1, x1 = x0 + 11, y1 = y0 + 14;
    const frente = plana(14, 30, (g) => {
      R(g, 0, 0, 14, 30, cor); R(g, 0, 0, 14, 5, DL.shade(cor, 0.25));
      txt(g, 'CAFE', 1, 0, 1, '#ffffff');
      R(g, 1, 7, 9, 14, '#1b2230');
      for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) R(g, 2 + i * 3, 8 + j * 3, 2, 2, ['#f2c14e', '#e86a5a', '#7ee0a1', '#a0c3ec'][(i + j) % 4]);
      R(g, 11, 9, 2, 6, '#c8ccd2'); R(g, 2, 24, 8, 3, '#0d1016');
    });
    return isoSpr(x0, y0, x1, y1, 34, 3, (o, g) => {
      K.box(g, x0, y0, x1, y1, 0, 30, { s: DL.shade(cor, -0.25), e: cor, t: DL.shade(cor, 0.2) });
      o.parede(frente, [x1 + 0.05, y1, 30], [0, -1, 0]);
    });
  }
  // o balcão do Portão 1 com a tela "PORTÃO 1 · CANAÃ DOS CARAJÁS" num poste
  function fazPortaoBalcao() {
    const x0 = 21 * T, y0 = 16 * T + 4, x1 = x0 + 2 * T, y1 = y0 + 10;
    const tela = plana(76, 20, (g) => {
      R(g, 0, 0, 76, 20, '#0d1320'); R(g, 0, 0, 76, 1, '#2a2f38');
      txt(g, 'PORTÃO 1', 4, 4, 1, '#ffd27a');
      logo(g, 68, 6, 4);
      txt(g, 'CANAÃ DOS CARAJÁS', 4, 13, 1, '#ffffff');
    });
    return isoSpr(x0 - 24, y0 - 4, x1 + 26, y1, 60, 3, (o, g) => {
      K.box(g, x0, y0, x1, y1, 0, 15, { s: '#f2efe9', e: '#d6d0c5', t: '#cfc6b6' });
      K.poly(g, [[x0, y1, 10], [x1, y1, 10], [x1, y1, 8], [x0, y1, 8]], ROSA);
      K.box(g, x0 + 14, y0 + 2, x0 + 16, y0 + 4, 15, 38, { s: '#c8ccd2', e: '#9aa3b0', t: '#ffffff' });
      K.box(g, x0 - 22, y0, x0 + 54, y0 + 2, 38, 58, { s: '#2a2f38', e: '#1d2026', t: '#3a3f47' });
      o.parede(tela, [x0 - 22, y0 + 2.05, 58], [1, 0, 0]);
    });
  }

  /* ------------------------------------------------------------------ */
  /* O avião da Trivento Educação (branco, nome rosa, logo na cauda)       */
  /* ------------------------------------------------------------------ */
  const SOL = (() => { const v = [0.42, 0.62, 0.66], l = Math.hypot(...v); return v.map((x) => x / l); })();
  // seção de um tubo: 8 pontos [y, z] em volta do eixo (octógono achatado), de baixo-norte, no sentido do relógio visto de -x
  function secao(yc, hw, zb, zt, k) {
    const by = 6 * (k || 1), bz = 12 * (k || 1);
    return [[yc - hw, zb + bz], [yc - hw + by, zb], [yc + hw - by, zb], [yc + hw, zb + bz], [yc + hw, zt - bz], [yc + hw - by, zt], [yc - hw + by, zt], [yc - hw, zt - bz]];
  }
  const areaTela = (q) => { let s = 0; for (let k = 0; k < q.length; k++) { const a = q[k], b = q[(k + 1) % q.length]; s += IX(a[0], a[1]) * IY(b[0], b[1], b[2]) - IX(b[0], b[1]) * IY(a[0], a[1], a[2]); } return s; };
  function normal(q, centro) {
    const u = [q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]], v = [q[3][0] - q[0][0], q[3][1] - q[0][1], q[3][2] - q[0][2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const m = [(q[0][0] + q[2][0]) / 2 - centro[0], (q[0][1] + q[2][1]) / 2 - centro[1], (q[0][2] + q[2][2]) / 2 - centro[2]];
    if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) n = n.map((x) => -x);
    const l = Math.hypot(...n) || 1;
    return n.map((x) => x / l);
  }
  // pinta um pedaço de tubo entre duas seções (xa < xb); só as faces que olham para a câmera
  function tubo(g, xa, A, xb, B, cor, centro) {
    const n = A.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const q = [[xa, A[i][0], A[i][1]], [xa, A[j][0], A[j][1]], [xb, B[j][0], B[j][1]], [xb, B[i][0], B[i][1]]];
      const nn = normal(q, centro);
      // a face olha para a câmera quando a normal aponta para +x, +y ou para cima (a câmera vê de (1, 1, √2))
      if (nn[0] + nn[1] + nn[2] * 1.41 <= 0.02) continue;
      const k = 0.7 + 0.36 * Math.max(0, nn[0] * SOL[0] + nn[1] * SOL[1] + nn[2] * SOL[2]) - (nn[2] < -0.3 ? 0.12 : 0);
      K.poly(g, q, luz(cor, k));
    }
  }
  function tampa(g, x, S, cor) { K.poly(g, S.map((p) => [x, p[0], p[1]]), cor); }
  // a lateral do avião (face sul, z 34..56): nome em rosa, portas e a faixa rosa embaixo
  function fazLateral() {
    const w = AV.x1 - AV.x0, h = AV.zt - 12 - (AV.zb + 12); // 330 × 22
    return plana(w, h, (g) => {
      txt(g, 'TRIVENTO EDUCAÇÃO', 128, 6, 2, ROSA);
      // portas (contorno cinza fino) e o porão de carga
      const porta = (x, y, pw, ph) => { R(g, x, y, pw, 1, '#c3c8d1'); R(g, x, y + ph - 1, pw, 1, '#c3c8d1'); R(g, x, y, 1, ph, '#c3c8d1'); R(g, x + pw - 1, y, 1, ph, '#c3c8d1'); };
      porta(304, 0, 10, 20); porta(16, 0, 10, 20); porta(262, 13, 14, 7);
      R(g, 0, h - 2, w, 2, ROSA);
    });
  }
  // a faixa das janelas (na quina de cima do lado sul, que fica inclinada)
  function fazJanelas() {
    const w = AV.x1 - AV.x0;
    return plana(w, 12, (g) => {
      for (let x = 34; x < w - 34; x += 5) { if ((x > 296 && x < 318) || (x > 10 && x < 30)) continue; R(g, x, 6, 2, 3, '#2b3446'); R(g, x, 6, 1, 1, '#56627a'); }
    });
  }
  function fazCauda() {
    return plana(30, 30, (g) => logo(g, 15, 15, 13));
  }
  function fazAviao() {
    const yc = AV.yc, hw = AV.hw, zb = AV.zb, zt = AV.zt, cz = (zb + zt) / 2;
    const corpo = secao(yc, hw, zb, zt), lado = fazLateral(), jan = fazJanelas(), cauda = fazCauda();
    const BR = '#f4f5f8', CINZA = '#d7dbe3';
    return isoSpr(AV.xt - 26, yc - 150, AV.xn + 6, yc + 150, 140, 4, (o, g) => {
      const C = (x) => [x, yc, cz];
      // asa: polígono (topo) com uma espessura de 2 px no bordo de ataque
      const asa = (lado) => {
        const s = lado, yr = yc + s * hw, yt = yc + s * (hw + 118);
        const top = [[300, yr, 25], [238, yr, 25], [206, yt, 33], [232, yt, 33]];
        K.poly(g, [[300, yr, 23], [300, yr, 25], [232, yt, 33], [232, yt, 31]], '#c3c9d3');
        K.poly(g, top, s > 0 ? '#e3e7ee' : '#d5dae2');
        K.line(g, [262, yr + s * 4, 25.1], [222, yt - s * 4, 33.1], 'rgba(150,160,175,0.6)'); // os flaps
        // winglet rosa
        K.poly(g, [[206, yt, 33], [226, yt, 33], [218, yt, 47], [210, yt, 47]], s > 0 ? ROSA : ROSA_ESC);
      };
      const motor = (lado) => {
        const ym = yc + lado * 64, S1 = secao(ym, 10, 3, 23, 0.6), S2 = secao(ym, 8, 5, 21, 0.6);
        tubo(g, 262, S2, 270, S1, '#e2e6ec', [266, ym, 13]);
        tubo(g, 270, S1, 308, S1, '#e9ecf1', [289, ym, 13]);
        tampa(g, 308, S1, '#c8ced6');
        tampa(g, 308.1, secao(ym, 7, 6, 20, 0.45), '#23272e');
        K.box(g, 306, ym - 1, 309, ym + 1, 12, 14, { s: '#9aa3b0', e: '#7d8590', t: '#c8ccd2' });
        K.box(g, 272, ym - 1, 300, ym + 1, 22, 26, { s: '#cfd4dc', e: '#b9c0c9', t: '#e9ecef' }); // o pilone
        K.poly(g, [[270, ym + 10, 12], [290, ym + 10, 12], [290, ym + 10, 14], [270, ym + 10, 14]], lado > 0 ? ROSA : 'rgba(0,0,0,0)');
      };
      const estab = (lado) => {
        const yr = yc + lado * 8, yt = yc + lado * 60;
        K.poly(g, [[76, yr, 60], [34, yr, 60], [20, yt, 64], [36, yt, 64]], lado > 0 ? '#e3e7ee' : '#d5dae2');
        K.poly(g, [[76, yr, 58], [76, yr, 60], [36, yt, 64], [36, yt, 62]], '#c3c9d3');
      };
      const trem = (x, y, alt) => {
        K.box(g, x - 1.5, y - 1.5, x + 1.5, y + 1.5, 6, alt, { s: '#6b717b', e: '#4a505b', t: '#8a919c' });
        K.box(g, x - 6, y - 4, x + 6, y + 4, 0, 8, { s: '#202329', e: '#16181d', t: '#2e3239' });
        K.box(g, x - 2, y - 4.2, x + 2, y + 4.2, 3, 5, { s: '#9aa3b0', e: '#7d8590', t: '#9aa3b0' });
      };
      // de trás para a frente
      estab(-1);
      motor(-1);
      asa(-1);
      trem(256, yc - 13, zb + 2);
      // a cauda (sobe), o corpo e o nariz
      const T3 = secao(yc, 5, zt - 12, zt - 2, 0.25), T2 = secao(yc, 14, zb + 16, zt, 0.75);
      tubo(g, AV.xt, T3, 56, T2, BR, C(56));
      tubo(g, 56, T2, AV.x0, corpo, BR, C(AV.x0));
      tubo(g, AV.x0, corpo, AV.x1, corpo, BR, C(240));
      const N2 = secao(yc, 17, zb + 3, zt - 4, 0.85), N3 = secao(yc, 11, zb + 9, zt - 14, 0.6), N4 = secao(yc, 3, zb + 18, zt - 26, 0.2);
      tubo(g, AV.x1, corpo, 432, N2, BR, C(420));
      tubo(g, 432, N2, 448, N3, BR, C(440));
      tubo(g, 448, N3, AV.xn, N4, BR, C(452));
      tampa(g, AV.xn, N4, '#e9ecf1');
      // a barriga (sombra) e a faixa rosa que segue até o nariz
      K.line(g, [AV.x0, yc + hw, zb + 12], [AV.x1, yc + hw, zb + 12], ROSA);
      K.line(g, [AV.x1, yc + hw, zb + 12], [432, yc + 17, zb + 3 + 10.2], ROSA);
      // a lateral (nome, portas) e as janelas
      o.parede(lado, [AV.x0, yc + hw + 0.05, zt - 12], [1, 0, 0]);
      o.parede(jan, [AV.x0, yc + hw - 6 + 0.05, zt], [1, 0, 0], [0, 0.5, -1]);
      // o para-brisa: duas faixas escuras na quina de cima do nariz
      K.poly(g, [[418, yc + 10, zt - 3], [432, yc + 9, zt - 7], [434, yc + 12, zt - 11], [420, yc + 15, zt - 7]], '#2b3446');
      K.poly(g, [[418, yc - 8, zt - 1], [432, yc - 7, zt - 5], [432, yc + 8, zt - 6], [418, yc + 9, zt - 2]], '#36415a');
      K.line(g, [425, yc + 9.5, zt - 4], [427, yc + 13.5, zt - 9], '#8fa0bd');
      // a deriva (vertical) com o logo
      const yd = yc + 1.2;
      K.poly(g, [[112, yc - 1, zt - 2], [66, yc - 1, 128], [66, yd, 128], [112, yd, zt - 2]], '#d7dbe3');
      K.poly(g, [[42, yd, zt - 4], [112, yd, zt - 2], [66, yd, 128], [42, yd, 128]], '#f2f3f6');
      K.poly(g, [[42, yc - 1, 128], [66, yc - 1, 128], [66, yd, 128], [42, yd, 128]], '#ffffff');
      K.line(g, [52, yd + 0.05, zt - 2], [50, yd + 0.05, 127], '#cfd4dc');
      o.parede(cauda, [47, yd + 0.1, 112], [1, 0, 0]);
      K.poly(g, [[42, yd + 0.1, 128], [66, yd + 0.1, 128], [66, yd + 0.1, 124], [42, yd + 0.1, 124]], ROSA);
      // a frente: trem, motor, asa e estabilizador do lado sul
      trem(256, yc + 13, zb + 2);
      trem(432, yc, zb + 4);
      motor(1);
      asa(1);
      estab(1);
    });
  }
  // a sombra do avião no chão (o sol vem do sudeste: a sombra cai para o noroeste), uma imagem só
  function fazSombraAviao() {
    const yc = AV.yc, d = 16;
    return isoSpr(AV.xt - 60, yc - 170, AV.xn + 6, yc + 140, 0, 4, (o, g) => {
      const S = (x, y, z) => [x - z * 0.45, y - z * 0.45, 0];
      const p = (pts) => K.poly(g, pts.map((q) => S(q[0], q[1], q[2])), '#000');
      p([[AV.xt, yc - 4, 60], [AV.xn, yc - 4, 40], [AV.xn, yc + 4, 40], [AV.xt, yc + 4, 60]]);
      p([[AV.x0, yc - AV.hw, 45], [AV.x1, yc - AV.hw, 45], [AV.x1, yc + AV.hw, 45], [AV.x0, yc + AV.hw, 45]]);
      p([[AV.x1, yc - 17, 45], [AV.xn, yc - 4, 40], [AV.xn, yc + 4, 40], [AV.x1, yc + 17, 45]]);
      for (const s of [-1, 1]) {
        p([[300, yc + s * hwS(), 25], [238, yc + s * hwS(), 25], [206, yc + s * 138, 33], [232, yc + s * 138, 33]]);
        p([[76, yc + s * 8, 60], [34, yc + s * 8, 60], [20, yc + s * 60, 64], [36, yc + s * 60, 64]]);
      }
      p([[112, yc, 66], [66, yc, 128], [42, yc, 128], [42, yc, 64]]);
      void d;
    });
  }
  const hwS = () => AV.hw;

  /* ------------------------------------------------------------------ */
  /* Equipamentos de pátio                                               */
  /* ------------------------------------------------------------------ */
  function fazTrator() {
    // o trator de bagagem (amarelo) puxando 2 carrinhos com malas
    return isoSpr(96, 560, 214, 584, 22, 3, (o, g) => {
      const y0 = 566, y1 = 578;
      const mala = (x, y, z, c) => K.box(g, x, y, x + 6, y + 4, z, z + 5, { s: c, e: DL.shade(c, -0.2), t: DL.shade(c, 0.15) });
      for (const [x0, cor] of [[100, '#4a7ac8'], [134, '#e86a5a']]) {
        K.box(g, x0, y0, x0 + 28, y1, 3, 5, { s: '#5d6573', e: '#454b55', t: '#7d8590' });
        for (const wx of [x0 + 3, x0 + 23]) K.box(g, wx, y0 - 0.5, wx + 3, y1 + 0.5, 0, 3, { s: '#202329', e: '#16181d', t: '#2e3239' });
        mala(x0 + 2, y0 + 2, 5, cor); mala(x0 + 10, y0 + 6, 5, '#f2c14e'); mala(x0 + 18, y0 + 1, 5, '#2f6a4a'); mala(x0 + 6, y0 + 3, 10, '#c4b5fd');
        K.line(g, [x0 + 28, (y0 + y1) / 2, 4], [x0 + 34, (y0 + y1) / 2, 4], '#3a3f47');
      }
      const x0 = 168;
      K.box(g, x0, y0, x0 + 24, y1, 2, 10, { s: '#f2c14e', e: '#c9982a', t: '#ffd76a' });
      K.box(g, x0 + 4, y0 + 2, x0 + 12, y1 - 2, 10, 16, { s: '#2a2e35', e: '#1d2026', t: '#3a3f47' });
      K.box(g, x0 + 3, y0 + 1, x0 + 13, y1 - 1, 22, 23, { s: '#f2c14e', e: '#c9982a', t: '#ffd76a' });
      for (const px of [x0 + 3, x0 + 12]) K.box(g, px, y0 + 1, px + 1, y0 + 2, 10, 22, { s: '#3a3f47', e: '#2a2e35', t: '#5d6573' });
      for (const wx of [x0 + 2, x0 + 18]) K.box(g, wx, y0 - 1, wx + 5, y1 + 1, 0, 5, { s: '#202329', e: '#16181d', t: '#2e3239' });
      K.box(g, x0 + 22, y0 + 3, x0 + 24, y0 + 5, 7, 9, { s: '#ffe2a8', e: '#ffcf70', t: '#fff3c0' });
    });
  }
  function fazCone(x, y) {
    return isoSpr(x - 3, y - 3, x + 3, y + 3, 10, 2, (o, g) => {
      K.box(g, x - 3, y - 3, x + 3, y + 3, 0, 1, { s: '#c8501e', e: '#a03e16', t: '#f07a2a' });
      const X = IX(x, y), Y = IY(x, y, 1);
      for (let j = 0; j < 8; j++) { const w = Math.max(1, 3 - Math.floor(j / 3)); R(g, X - w, Y - j - 1, 2 * w + 1, 1, j === 3 || j === 4 ? '#ffffff' : j < 3 ? '#e2672a' : '#f07a2a'); }
    });
  }
  function fazGerador() {
    const x0 = 430, y0 = 536, x1 = 450, y1 = 548;
    return isoSpr(x0, y0, x1, y1, 16, 2, (o, g) => {
      K.box(g, x0, y0, x1, y1, 0, 12, { s: '#d8dde3', e: '#aeb5bf', t: '#eef1f4' });
      K.poly(g, [[x0, y1, 6], [x1, y1, 6], [x1, y1, 4], [x0, y1, 4]], '#f2c14e');
      for (const wx of [x0 + 2, x1 - 5]) K.box(g, wx, y0 - 0.5, wx + 3, y1 + 0.5, 0, 3, { s: '#202329', e: '#16181d', t: '#2e3239' });
      K.line(g, [x0, (y0 + y1) / 2, 8], [AV.xn - 30, AV.yc + 8, 20], '#2a2e35');
    });
  }

  /* ------------------------------------------------------------------ */
  /* Os objetos do mapa                                                  */
  /* ------------------------------------------------------------------ */
  const items = [];
  const add = (o) => { items.push(Object.assign({ tw: 1, th: 1, solid: false, isoH: 80 }, o)); return o; };
  const semSombra = {}; // (host vazio: o motor não pinta a sombra quadrada embaixo; cada peça traz a sua)
  add({ id: 'PAREDE-N', kind: 'ap', tx: 0, ty: 1, tw: 29, th: 1, isoRect: [8, 24, VX, 32], isoH: HP + 10, host: semSombra, drawIso: blit('paredeN') });
  add({ id: 'PAREDE-O', kind: 'ap', tx: 0, ty: 2, tw: 1, th: 16, isoRect: [8, 32, 16, VY], isoH: HP + 10, host: semSombra, drawIso: blit('paredeO') });
  add({ id: 'PAINEL', kind: 'ap', tx: 2, ty: 2, tw: 9, th: 1, isoRect: [SALAO.x0 * T + 16, 32, SALAO.x0 * T + 16 + PW + 4, 33], isoH: HP, host: semSombra, drawIso: desenhaPainel });
  add({ id: 'VIDRO-S', kind: 'ap', tx: 1, ty: 18, tw: 28, th: 1, isoRect: [16, VY - 2, VX, VY + 2], isoH: HV + 6, host: semSombra, drawIso: blit('vidroS') });
  add({ id: 'VIDRO-L', kind: 'ap', tx: 29, ty: 2, tw: 1, th: 16, isoRect: [VX - 2, 32, VX + 2, VY], isoH: HV + 6, host: semSombra, drawIso: blit('vidroL') });
  add({ id: 'PORTAO', kind: 'ap', x0: PORTA_X.portao, tx: PORTAO.x0, ty: 18, tw: 2, th: 1, isoRect: [PORTA_X.portao, VY - 2, PORTA_X.portao + 32, VY + 2], isoH: HV + 10, host: semSombra, open: 0, drawIso: desenhaPorta });
  add({ id: 'ENTRADA', kind: 'ap', x0: PORTA_X.entrada, tx: ENTRADA.x0, ty: 18, tw: 2, th: 1, isoRect: [PORTA_X.entrada, VY - 2, PORTA_X.entrada + 32, VY + 2], isoH: HV + 10, host: semSombra, open: 0, drawIso: desenhaPorta });
  add({ id: 'BALCAO', kind: 'ap', tx: 11, ty: 3, tw: 9, th: 1, solid: true, isoRect: [172, 40, 324, 64], isoH: 40, drawIso: (g, sc, e) => { blit('balcao')(g, sc, e); blit('logosBalcao')(g, sc, e); } });
  for (const [tx, ty] of [[10, 2], [10, 3], [20, 2], [20, 3]]) add({ kind: 'ap-bloq', tx, ty, solid: true, host: semSombra, isoRect: [tx * T, ty * T, tx * T + 1, ty * T + 1], drawIso: () => null });
  add({ id: 'FILA', kind: 'ap', tx: 11, ty: 6, tw: 8, th: 1, solid: true, isoRect: [176, 100, 308, 108], isoH: 20, host: semSombra, drawIso: blit('fila') });
  const CADEIRAS = [[3, 11, 6], [12, 11, 6], [3, 14, 6], [12, 14, 6], [19, 12, 4]];
  CADEIRAS.forEach(([tx, ty, n], i) => add({ id: 'CAD-' + i, kind: 'ap', tx, ty, tw: n, th: 1, solid: true, isoH: 30, drawIso: blit('cad' + i) }));
  add({ id: 'PILAR-0', kind: 'ap', tx: 10, ty: 8, solid: true, isoH: HP + 6, drawIso: blit('pilar0') });
  add({ id: 'PILAR-1', kind: 'ap', tx: 21, ty: 8, solid: true, isoH: HP + 6, drawIso: blit('pilar1') });
  const PLANTAS = [[2, 3], [27, 3], [2, 17], [27, 16]];
  PLANTAS.forEach(([tx, ty], i) => add({ id: 'PLANTA-' + i, kind: 'ap', tx, ty, solid: true, isoH: 60, drawIso: blit('planta' + i) }));
  add({ id: 'LIXO-0', kind: 'ap', tx: 9, ty: 14, solid: true, isoH: 20, drawIso: blit('lixo0') });
  add({ id: 'LIXO-1', kind: 'ap', tx: 18, ty: 11, solid: true, isoH: 20, drawIso: blit('lixo1') });
  add({ id: 'TOTEM', kind: 'ap', tx: 6, ty: 7, solid: true, isoH: 44, drawIso: blit('totem') });
  add({ id: 'MAQ-0', kind: 'ap', tx: 1, ty: 6, solid: true, isoH: 40, drawIso: blit('maq0') });
  add({ id: 'MAQ-1', kind: 'ap', tx: 1, ty: 7, solid: true, isoH: 40, drawIso: blit('maq1') });
  add({ id: 'PORTAO-BALCAO', kind: 'ap', tx: 21, ty: 16, tw: 2, th: 1, solid: true, isoH: 64, drawIso: blit('portaoBalcao') });

  /* ------------------------------------------------------------------ */
  /* Gente: o saguão tem vida                                            */
  /*   a fila anda de verdade (guichê → mala → portão), alguém atrasado   */
  /*   corre, a limpeza passa devagar, a criança com o balão segue a mãe   */
  /* ------------------------------------------------------------------ */
  const ATENDENTE = { skin: '#e0ac7e', hair: '#2a1c16', hairStyle: 'bun', shirt: ROSA, pants: '#232a36', shoes: '#16181d' };
  // quem passa de um lado para o outro (sempre o mesmo caminho)
  const PASSANTES = [
    { look: { skin: '#c98e66', hair: '#1a1210', hairStyle: 'ponytail', shirt: '#e86a5a', pants: '#2b2f3a', shoes: '#eceff3' }, eixo: 'x', y: 9.45, a: 3, b: 26, v: 17, x: 8, mala: '#4a7ac8' },
    { look: { skin: '#8d5a3b', hair: '#0f0b0a', hairStyle: 'buzz', shirt: '#2f6a4a', pants: '#3b4250', shoes: '#16181d' }, eixo: 'y', x: 26.4, a: 5, b: 12.5, v: -14, y: 9, mala: '#2a2f38' },
    { look: { skin: '#f2c8a0', hair: '#6b4a2a', hairStyle: 'long', shirt: '#c4b5fd', pants: '#2a3140', shoes: '#eceff3' }, eixo: 'x', y: 16.7, a: 3.5, b: 19.5, v: 15, x: 14, mala: '#f2c14e' },
  ];
  const SENTADOS = [
    { look: { skin: '#f2c8a0', hair: '#c98a3c', hairStyle: 'bob', shirt: '#7ee0a1', pants: '#2a3140', shoes: '#eceff3' }, x: 5 * T + 8, y: 11 * T + 12 },
    { look: { skin: '#8d5a3b', hair: '#0f0b0a', hairStyle: 'afro', shirt: '#ff7a17', pants: '#232a36', shoes: '#16181d' }, x: 14 * T + 8, y: 14 * T + 12 },
    { look: { skin: '#c98e66', hair: '#2a1c16', hairStyle: 'short', shirt: '#a0c3ec', pants: '#3b4250', shoes: '#16181d' }, x: 20 * T + 8, y: 12 * T + 12 },
  ];
  // os passageiros da fila (um visual para cada um, em rodízio)
  const VISUAIS = [
    { skin: '#e0ac7e', hair: '#2a1c16', hairStyle: 'curly', shirt: '#f2c14e', pants: '#1f2430', shoes: '#c8262e' },
    { skin: '#a86f4c', hair: '#1a1210', hairStyle: 'short', shirt: '#4a7ac8', pants: '#2a2f38', shoes: '#eceff3' },
    { skin: '#f2c8a0', hair: '#3a2a1c', hairStyle: 'long', shirt: '#e86a5a', pants: '#2a3140', shoes: '#16181d' },
    { skin: '#6b4430', hair: '#0f0b0a', hairStyle: 'afro', shirt: '#7ee0a1', pants: '#3b4250', shoes: '#eceff3' },
    { skin: '#d9a37a', hair: '#8a5a2a', hairStyle: 'bob', shirt: '#2f6a4a', pants: '#232a36', shoes: '#16181d' },
    { skin: '#c98e66', hair: '#2a1c16', hairStyle: 'buzz', shirt: '#c4b5fd', pants: '#1f2430', shoes: '#eceff3' },
    { skin: '#f0c49a', hair: '#c98a3c', hairStyle: 'ponytail', shirt: '#a0c3ec', pants: '#2a2f38', shoes: '#c8262e' },
    { skin: '#8d5a3b', hair: '#1a1210', hairStyle: 'short', shirt: '#ff7a17', pants: '#3b4250', shoes: '#16181d' },
  ];
  const CORES_MALA = ['#e86a5a', '#2f6a4a', '#4a7ac8', '#f2c14e', '#2a2f38', '#c4b5fd', '#ff7a17', '#7d8590'];
  const ATRASADO = { skin: '#c98e66', hair: '#1a1210', hairStyle: 'short', shirt: '#2a5a9a', pants: '#1f2430', shoes: '#eceff3' };
  const LIMPEZA = { skin: '#a86f4c', hair: '#1a1210', hairStyle: 'cap', cap: '#3a6a8a', shirt: '#5d8aa8', pants: '#2f4f7e', shoes: '#16181d' };
  const MAE = { skin: '#e0ac7e', hair: '#5a3a24', hairStyle: 'long', shirt: '#2f9e8f', pants: '#2a3140', shoes: '#eceff3' };
  const CRIANCA = { skin: '#e8b48a', hair: '#5a3a24', hairStyle: 'bun', shirt: '#ffd27a', pants: '#4a7ac8', shoes: '#e86a5a' };

  // os lugares (px do chão). O guichê do meio (x 248) é o do jogador.
  const GUICHES = [{ x: 200, y: 78 }, { x: 296, y: 78 }];
  const FILA_POS = [[324, 90], [342, 90], [360, 90], [378, 90]];                         // a fila, à direita da fita
  const ESPERA = [[372, 238], [392, 228], [412, 240], [432, 230], [356, 226], [420, 216]]; // perto do Portão 1
  const PORTA_EM = { portao: PORTA_X.portao + 16, entrada: PORTA_X.entrada + 16 };        // o meio de cada porta (x)
  const DENTRO_Y = VY - 18, FORA_Y = VY + 16;                                              // um passo para dentro e para fora

  // a mala de rodinhas (um sprite em volta da origem; a mala anda junto com o dono)
  const MALAS = {};
  function fazMala(cor) {
    if (MALAS[cor]) return MALAS[cor];
    return (MALAS[cor] = isoSpr(-4, -3, 4, 3, 22, 2, (o, g) => {
      K.box(g, -3, -2, 3, 2, 1, 13, { s: cor, e: DL.shade(cor, -0.22), t: DL.shade(cor, 0.18) });
      K.line(g, [-3, 2.05, 7], [3, 2.05, 7], DL.shade(cor, -0.3));
      K.box(g, -2.5, -1.8, -1.5, -0.8, 0, 1, { s: '#16181d', e: '#16181d', t: '#16181d' });
      K.box(g, 1.5, -1.8, 2.5, -0.8, 0, 1, { s: '#16181d', e: '#16181d', t: '#16181d' });
      K.line(g, [-1.5, 0, 13], [-1.5, 0, 19], '#9aa3b0'); K.line(g, [1.5, 0, 13], [1.5, 0, 19], '#9aa3b0');
      K.line(g, [-1.5, 0, 19], [1.5, 0, 19], '#3a3f47');
    }));
  }
  // (e.pulo: a mala do atrasado vai pulando)
  function itemMala(dono, cor, ox, oy) {
    return { kind: 'ap-mala', tx: 0, ty: 0, tw: 1, th: 1, px: 0, py: 0, isoH: 24, host: semSombra, dono, ox, oy, pulo: 0, isoRect: [0, 0, 1, 1],
      drawIso: (g, sc, e) => { const s = fazMala(cor), x = e.dono.x + e.ox, y = e.dono.y + e.oy; K.isoT(g, sc); g.globalAlpha = e.dono.alpha == null ? 1 : e.dono.alpha; g.drawImage(s.c, s.X0 + IX(x, y), s.Y0 + IY(x, y, e.pulo || 0)); g.globalAlpha = 1; } };
  }
  // o carrinho da limpeza: balde amarelo com água, rodo, vassoura e o saco amarelo pendurado
  function fazCarrinho() {
    return isoSpr(-9, -5, 9, 5, 30, 3, (o, g) => {
      const roda = (x, y) => K.box(g, x - 1, y - 1, x + 1, y + 1, 0, 2, { s: '#202329', e: '#16181d', t: '#2e3239' });
      for (const [x, y] of [[-7, -4], [7, -4], [-7, 4], [7, 4]]) roda(x, y);
      K.box(g, -8, -4.5, 8, 4.5, 2, 4, { s: '#5d6573', e: '#454b55', t: '#7d8590' });                       // a base
      K.box(g, 3, -4, 4, 4, 4, 20, { s: '#9aa3b0', e: '#7d8590', t: '#c8ccd2' });                          // o suporte
      K.box(g, -7, -3.5, 2, 3.5, 4, 11, { s: '#f2c14e', e: '#c9982a', t: '#ffd76a' });                     // o balde
      K.poly(g, [[-6, -2.5, 11.05], [1, -2.5, 11.05], [1, 2.5, 11.05], [-6, 2.5, 11.05]], '#5a8ab8');      // a água
      K.box(g, -6.5, -0.5, 1.5, 0.5, 11, 12, { s: '#3a3f47', e: '#2a2e35', t: '#c8ccd2' });                // a alça
      K.line(g, [-3, 0, 11], [-3, 0, 30], '#c8a06a'); K.box(g, -5, -3, -1, 3, 9.5, 11, { s: '#2a2e35', e: '#1d2026', t: '#3a3f47' }); // o rodo
      K.line(g, [6, -2, 4], [7, -2, 30], '#8a6a4a');                                                     // a vassoura
      K.box(g, 4, -4, 8, 4, 8, 20, { s: '#f2d23a', e: '#c9a82a', t: '#ffe86a' });                         // o saco amarelo
      K.line(g, [4, 4.05, 18], [8, 4.05, 18], '#c9a82a');
    });
  }
  // o balão rosa da Trivento (com o logo pequeno), visto de frente
  let BALAO = null;
  function fazBalao() {
    if (BALAO) return BALAO;
    return (BALAO = plana(13, 16, (g) => {
      disc(g, 6, 6, 6, ROSA_ESC); disc(g, 6, 5, 5, ROSA);
      logo(g, 6, 6, 4);
      R(g, 3, 2, 2, 1, ROSA_CLARO); R(g, 2, 3, 1, 2, ROSA_CLARO);
      R(g, 5, 12, 3, 1, ROSA_ESC); R(g, 6, 13, 1, 1, ROSA_ESC);
    }));
  }
  // a criança: o mesmo boneco, reduzido (com uma sombra pequena no próprio quadro)
  const MINI = new WeakMap(), K_MINI = 0.7;
  function mini(src) {
    let c = MINI.get(src);
    if (c) return c;
    const C = DL.CHAR, w = src.width, h = src.height;
    c = DL.mk(w, h);
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.ellipse(C.AX, C.AY + 0.5, 4.5, 2.2, 0, 0, Math.PI * 2); g.fill();
    g.drawImage(src, Math.round(C.AX - C.AX * K_MINI), Math.round(C.AY - C.AY * K_MINI), Math.round(w * K_MINI), Math.round(h * K_MINI));
    MINI.set(src, c);
    return c;
  }

  // alguém do saguão que anda por uma lista de pontos (px do chão), com a mala de rodinhas atrás
  const V = { gente: [], fila: [], guiche: [null, null], espera: [], embarcando: false, tEmb: 0, tNovo: 0, nVis: 0, atrasado: null, limpeza: null, mae: null, passantes: [] };
  function pessoa(sc, look, x, y, dir, corMala) {
    const a = new DL.Actor(look, x, y, dir);
    sc.drawables.push(a);
    const p = { a, rota: [], v: 22, fim: null, mala: null, ux: 1, uy: 0, some: false };
    if (corMala) { p.mala = itemMala(a, corMala, 9, 1); sc.drawables.push(p.mala); }
    V.gente.push(p);
    return p;
  }
  function vai(p, pts, v, fim) { p.rota = pts.map((q) => ({ x: q[0], y: q[1] })); if (v) p.v = v; p.fim = fim || null; }
  // troca só o último ponto do caminho (quem está chegando na fila e a fila andou)
  function destino(p, q) { if (p.rota.length) { p.rota[p.rota.length - 1] = { x: q[0], y: q[1] }; } else vai(p, [q], p.v, p.fim); }
  function tira(sc, p) {
    const i = V.gente.indexOf(p); if (i >= 0) V.gente.splice(i, 1);
    for (const d of [p.a, p.mala]) { const k = d ? sc.drawables.indexOf(d) : -1; if (k >= 0) sc.drawables.splice(k, 1); }
  }
  function passo(p, dt) {
    const a = p.a;
    if (p.rota.length) {
      const q = p.rota[0], dx = q.x - a.x, dy = q.y - a.y, d = Math.hypot(dx, dy), s = p.v * dt;
      if (d > 0.01) { p.ux = dx / d; p.uy = dy / d; a.dir = DL.dirOf(dx, dy); }
      if (d <= s) {
        a.x = q.x; a.y = q.y; a.dist += d; p.rota.shift();
        if (!p.rota.length) { a.moving = false; const f = p.fim; p.fim = null; if (f) f(p); }
      } else { a.x += p.ux * s; a.y += p.uy * s; a.dist += s; a.moving = true; }
    } else a.moving = false;
    a.tick(dt);
    // correndo: o corpo sobe e desce
    a.z = p.corre && a.moving ? Math.abs(Math.sin(a.dist * 0.42)) * 1.5 : 0;
    // a mala vai atrás, puxada (parada, fica do lado)
    if (p.mala) {
      if (a.moving) { p.mala.ox = -p.ux * 9 + p.uy * 2; p.mala.oy = -p.uy * 9 + 2; }
      p.mala.pulo = p.corre && a.moving ? Math.abs(Math.sin(a.dist * 0.6)) * 4 : 0;
      const x = a.x + p.mala.ox, y = a.y + p.mala.oy;
      p.mala.isoRect = [x - 3, y - 2, x + 3, y + 2];
    }
    // atravessando uma porta da vidraça: some (ou aparece) aos poucos do lado de fora
    a.alpha = clamp((FORA_Y - a.y) / (FORA_Y - VY + 2), 0, 1);
  }
  const visual = () => VISUAIS[V.nVis++ % VISUAIS.length];
  const corMala = () => CORES_MALA[(V.nVis * 3) % CORES_MALA.length];
  const naFila = (i) => FILA_POS[Math.min(i, FILA_POS.length - 1)];
  // o caminho da entrada até o fim da fila (pelo corredor entre os blocos de cadeiras, sem atravessar nada)
  const DA_ENTRADA = [[PORTA_EM.entrada, DENTRO_Y], [PORTA_EM.entrada, 258], [184, 258], [184, 124], [400, 124], [400, 90]];
  // do guichê até o Portão 1 (dá a volta na fita, pelo lado mais perto)
  const caminhoPortao = (gx, alvo) => { const lado = gx < 250 ? 168 : 316; return [[gx, 84], [lado, 84], [lado, 124], [384, 124], [384, 200], alvo]; };

  function chegaGente(sc) {
    // entra pela porta da entrada (a porta abre sozinha) e vai para o fim da fila
    const p = pessoa(sc, visual(), PORTA_EM.entrada, FORA_Y, 'up', corMala());
    const i = V.fila.length;
    V.fila.push(p);
    vai(p, DA_ENTRADA.concat([naFila(i)]), 24, (q) => { q.a.dir = 'left'; });
  }
  function andaFila() {
    V.fila.forEach((q, i) => destino(q, naFila(i)));
  }
  function vaiAoGuiche(k) {
    const p = V.fila.shift();
    if (!p) return;
    andaFila();
    V.guiche[k] = { p, t: 9 + Math.random() * 6, pronto: false };
    const g = GUICHES[k];
    vai(p, [[p.a.x, 86], [g.x, 86], [g.x, g.y]], 22, (q) => { q.a.dir = 'up'; q.mala.ox = 9; q.mala.oy = 1; V.guiche[k].pronto = true; });
  }
  function terminaGuiche(k) {
    const gq = V.guiche[k], livre = ESPERA.findIndex((e, i) => !V.espera.some((q) => q.vaga === i));
    if (livre < 0) { gq.t = 3; return; } // o portão está cheio: espera mais um pouco no guichê
    const p = gq.p;
    V.guiche[k] = null;
    p.vaga = livre;
    V.espera.push(p);
    vai(p, caminhoPortao(GUICHES[k].x, ESPERA[livre]), 22, (q) => { q.a.dir = 'down'; });
  }
  // o embarque (depois do aviso): um por vez, quem espera passa pela porta do Portão 1 e some
  function embarcaUm(sc) {
    const p = V.espera.find((q) => !q.rota.length && !q.embarca);
    if (!p) return;
    p.embarca = true;
    vai(p, [[PORTA_EM.portao, DENTRO_Y], [PORTA_EM.portao, FORA_Y]], 22, (q) => { V.espera.splice(V.espera.indexOf(q), 1); tira(sc, q); });
  }
  function correAtrasado(sc) {
    // entra correndo com a mala pulando e vai direto ao portão (e embarca, se o embarque já começou)
    const p = pessoa(sc, ATRASADO, PORTA_EM.entrada, FORA_Y, 'up', '#e86a5a');
    p.corre = true;
    V.atrasado = p;
    const fim = V.embarcando ? [[PORTA_EM.portao, DENTRO_Y], [PORTA_EM.portao, FORA_Y]] : [[396, 252]];
    vai(p, [[PORTA_EM.entrada, DENTRO_Y], [PORTA_EM.entrada, 250], [372, 250]].concat(fim), 66, (q) => {
      if (q.a.y >= FORA_Y - 1) tira(sc, q);
      else { q.corre = false; q.a.dir = 'down'; q.vaga = -1; V.espera.unshift(q); } // espera no portão, ofegante, e é o primeiro a embarcar
    });
  }

  function vidaInicia(game) {
    const sc = game.scene;
    Object.assign(V, { gente: [], fila: [], guiche: [null, null], espera: [], embarcando: false, tEmb: 0, tNovo: 4, nVis: 0, atrasado: null, tAtrasado: 45, limpeza: null, mae: null, passantes: [] });
    // atendentes e quem está sentado (parados)
    for (const x of [200, 248, 296]) sc.drawables.push(new DL.Actor(ATENDENTE, x, 44, 'down'));
    for (const p of SENTADOS) { const a = new DL.Actor(p.look, p.x, p.y, 'down'); const f = DL.charFrame(p.look, 'down', 'sitR', false); a.frame = () => f; sc.drawables.push(a); }
    // quem passa de um lado para o outro
    for (const q of PASSANTES) {
      const a = new DL.Actor(q.look, q.x * T, q.y * T, 'down');
      a.moving = true; sc.drawables.push(a);
      const m = itemMala(a, q.mala, 0, 0); sc.drawables.push(m);
      V.passantes.push({ a, q, v: q.v, m });
    }
    // a fila: dois nos guichês (com a mala do lado), três esperando
    GUICHES.forEach((g, k) => { const p = pessoa(sc, visual(), g.x, g.y, 'up', corMala()); V.guiche[k] = { p, t: 4 + k * 5, pronto: true }; });
    for (let i = 0; i < 3; i++) { const p = pessoa(sc, visual(), FILA_POS[i][0], FILA_POS[i][1], 'left', corMala()); V.fila.push(p); }
    // um já esperando no portão
    { const p = pessoa(sc, visual(), ESPERA[0][0], ESPERA[0][1], 'down', corMala()); p.vaga = 0; V.espera.push(p); }
    // a limpeza: empurra o carrinho devagar no corredor entre as fileiras de cadeiras
    {
      const p = pessoa(sc, LIMPEZA, 60, 210, 'right', null);
      const car = fazCarrinho();
      p.carro = { kind: 'ap-carro', tx: 0, ty: 0, tw: 1, th: 1, isoH: 30, host: semSombra, x: 0, y: 0, isoRect: [0, 0, 1, 1],
        drawIso: (g, sc2, e) => { K.isoT(g, sc2); g.drawImage(car.c, car.X0 + IX(e.x, e.y), car.Y0 + IY(e.x, e.y, 0)); } };
      sc.drawables.push(p.carro);
      p.ida = 1; p.pausa = 0;
      V.limpeza = p;
    }
    // a mãe e a criança com o balão rosa
    {
      const m = pessoa(sc, MAE, 4 * T, 252, 'right', null);
      const c = pessoa(sc, CRIANCA, 3 * T, 257, 'right', null);
      const base = c.a.frame.bind(c.a);
      c.a.frame = () => mini(base());
      c.a.noShadow = true;
      const balao = fazBalao();
      c.balao = { kind: 'ap-balao', tx: 0, ty: 0, tw: 1, th: 1, isoH: 48, host: semSombra, isoRect: [0, 0, 1, 1], drawIso: (g, sc2) => {
        const a = c.a, t = st.t, lado = a.dir === 'left' ? -1 : 1;
        const hx = IX(a.x, a.y) + 3 * lado, hy = IY(a.x, a.y, 11);                        // a mão
        const bx = Math.round(hx + Math.sin(t * 1.3) * 2 - lado * 3), by = Math.round(IY(a.x, a.y, 40) + Math.sin(t * 2.1) * 1.5);
        K.isoT(g, sc2);
        for (let k = 0; k <= 12; k++) { const u = k / 12; g.fillStyle = 'rgba(240,240,240,0.8)'; g.fillRect(Math.round(lerp(hx, bx + 6, u) + Math.sin(u * 3 + t * 3) * 0.8), Math.round(lerp(hy, by + 14, u)), 1, 1); }
        g.drawImage(balao, bx, by);
      } };
      sc.drawables.push(c.balao);
      m.ida = 1; V.mae = m; V.crianca = c;
    }
  }

  function vidaPasso(game, dt) {
    const sc = game.scene;
    // os passantes (vão e voltam)
    for (const q of V.passantes) {
      const a = q.a, p = q.q, eixo = p.eixo;
      a[eixo] += q.v * dt;
      if (a[eixo] > p.b * T) q.v = -Math.abs(q.v); else if (a[eixo] < p.a * T) q.v = Math.abs(q.v);
      a.dir = eixo === 'y' ? (q.v > 0 ? 'down' : 'up') : q.v > 0 ? 'right' : 'left';
      a.moving = true; a.dist += Math.abs(q.v) * dt; a.tick(dt);
      const s = Math.sign(q.v);
      q.m.ox = eixo === 'x' ? -9 * s : 3; q.m.oy = eixo === 'y' ? -9 * s : 2;
      const x = a.x + q.m.ox, y = a.y + q.m.oy; q.m.isoRect = [x - 3, y - 2, x + 3, y + 2];
    }
    // os guichês: quem termina vai ao portão; o próximo da fila vem
    V.guiche.forEach((gq, k) => {
      if (!gq) { if (V.fila.length && !V.fila[0].rota.length) vaiAoGuiche(k); return; }
      if (!gq.pronto) return;
      gq.t -= dt;
      if (gq.t <= 0) terminaGuiche(k);
    });
    // chega mais gente pela entrada quando a fila fica curta
    V.tNovo -= dt;
    if (V.tNovo <= 0 && V.fila.length < 3 && V.gente.length < 16) { chegaGente(sc); V.tNovo = 7 + Math.random() * 5; }
    // o embarque, depois do aviso
    if (V.embarcando) { V.tEmb -= dt; if (V.tEmb <= 0) { embarcaUm(sc); V.tEmb = 2.4; } }
    // o atrasado
    if (!V.atrasado && st.t >= V.tAtrasado) correAtrasado(sc);
    // a limpeza: devagar, para um pouco em cada ponta e volta
    const L = V.limpeza;
    if (L) {
      if (L.pausa > 0) { L.pausa -= dt; L.a.moving = false; L.a.tick(dt); }
      else if (!L.rota.length) vai(L, [[L.ida > 0 ? 292 : 52, 210]], 8, (q) => { q.ida = -q.ida; q.pausa = 2.5; q.a.dir = 'down'; });
      const lado = L.ida > 0 ? 1 : -1;
      L.carro.x = L.a.x + 13 * lado; L.carro.y = L.a.y + 1;
      L.carro.isoRect = [L.carro.x - 9, L.carro.y - 5, L.carro.x + 9, L.carro.y + 5];
    }
    // a mãe vai e volta; a criança segue atrás (um pouco mais devagar quando está perto)
    const M = V.mae, C = V.crianca;
    if (M) {
      if (!M.rota.length) vai(M, [[M.ida > 0 ? 18 * T : 4 * T, 252]], 14, (q) => { q.ida = -q.ida; });
      const lado = M.ida > 0 ? 1 : -1, ax = M.a.x - 13 * lado, ay = M.a.y + 5, d = Math.hypot(ax - C.a.x, ay - C.a.y);
      if (d > 1.5) vai(C, [[ax, ay]], Math.min(22, 8 + d * 1.2)); else C.rota.length = 0;
      if (!C.a.moving) C.a.dir = M.a.dir;
      C.balao.isoRect = [C.a.x - 2, C.a.y - 2, C.a.x + 2, C.a.y + 2];
    }
    for (const p of V.gente.slice()) passo(p, dt);
    // as portas abrem quando alguém passa por elas
    const perto = (x) => V.gente.some((p) => Math.abs(p.a.x - x) < 18 && p.a.y > VY - 26 && p.a.y < FORA_Y + 4);
    const w = game.world.byId;
    w.ENTRADA.open = clamp(w.ENTRADA.open + (perto(PORTA_EM.entrada) ? 3 : -2) * dt, 0, 1);
    if (st.fase === 'jogo') w.PORTAO.open = clamp(w.PORTAO.open + (perto(PORTA_EM.portao) ? 3 : -2) * dt, 0, 1);
  }

  /* ------------------------------------------------------------------ */
  /* Preparo (uma vez)                                                   */
  /* ------------------------------------------------------------------ */
  let PR = null;
  function prepara() {
    if (PR) return PR;
    PR = {
      paredeN: fazParedeN(), paredeO: fazParedeO(), vidroS: fazVidracaS(), vidroL: fazVidracaL(),
      balcao: fazBalcao(), logosBalcao: fazLogosBalcao(), fila: fazFila(),
      pilar0: fazPilar(10, 8), pilar1: fazPilar(21, 8),
      lixo0: fazLixeira(9, 14), lixo1: fazLixeira(18, 11), totem: fazTotem(6, 7),
      maq0: fazMaquina(1, 6, '#c8262e'), maq1: fazMaquina(1, 7, '#2a5a9a'),
      portaoBalcao: fazPortaoBalcao(),
    };
    CADEIRAS.forEach(([tx, ty, n], i) => (PR['cad' + i] = fazCadeiras(tx, ty, n)));
    PLANTAS.forEach(([tx, ty], i) => (PR['planta' + i] = fazPlanta(tx, ty, i * 7 + 3)));
    return PR;
  }

  /* ------------------------------------------------------------------ */
  /* O painel das passagens (check-in)                                   */
  /* ------------------------------------------------------------------ */
  const UNIDADES = [
    { id: 'canaa', cidade: 'Canaã dos Carajás', uf: 'PA', nome: 'Faculdade Serra Dourada', lon: -49.88, lat: -6.5, ativa: true },
    { id: 'altamira', cidade: 'Altamira', uf: 'PA', nome: 'Faculdade Serra Dourada', lon: -52.21, lat: -3.2 },
    { id: 'lorena', cidade: 'Lorena', uf: 'SP', nome: 'Unidade Lorena', lon: -45.12, lat: -22.73 },
    Object.assign({ id: 'u4', lon: null, lat: null }, UNIDADE_4), // placeholder: veja UNIDADE_4 no começo do arquivo (com lon/lat, vira um ponto no mapa)
  ];
  // o contorno do Brasil (simplificado), em graus [lon, lat]
  const BRASIL = [[-73.9, -7.3], [-72.9, -5.2], [-70.0, -4.3], [-69.5, -1.0], [-69.9, 1.0], [-67.9, 1.7], [-66.9, 1.2], [-64.9, 1.9], [-64.0, 2.4], [-64.6, 4.0], [-62.8, 4.0], [-61.2, 4.5], [-60.2, 5.2], [-59.6, 4.2], [-59.8, 2.2], [-58.0, 1.5], [-56.2, 1.9], [-54.6, 2.3], [-52.9, 2.2], [-51.6, 4.2], [-50.5, 1.8], [-49.9, 0.9], [-50.4, -0.2], [-48.5, -1.0], [-46.9, -0.9], [-44.6, -2.4], [-42.0, -2.7], [-40.0, -2.8], [-38.5, -3.7], [-36.5, -5.0], [-35.2, -5.5], [-34.8, -7.6], [-35.1, -9.0], [-36.4, -10.5], [-37.7, -12.0], [-38.9, -13.6], [-39.0, -15.5], [-39.2, -17.7], [-40.0, -19.8], [-41.0, -21.6], [-42.0, -22.9], [-44.6, -23.3], [-46.4, -24.0], [-48.0, -25.4], [-48.6, -26.8], [-48.7, -28.4], [-49.8, -29.4], [-50.8, -30.9], [-52.1, -32.2], [-53.4, -33.7], [-53.5, -32.5], [-55.6, -30.9], [-57.6, -30.2], [-55.9, -28.1], [-53.8, -27.1], [-54.6, -25.6], [-54.3, -24.1], [-55.6, -22.6], [-57.9, -22.1], [-57.9, -20.0], [-58.2, -17.3], [-60.2, -16.3], [-60.4, -13.6], [-62.4, -13.2], [-65.3, -11.0], [-66.6, -9.9], [-68.6, -11.0], [-70.5, -11.0], [-70.6, -9.5], [-72.4, -9.8], [-73.2, -9.4], [-73.9, -7.3]];
  const MAPA = { w: 128, h: 128, lon0: -74.5, lon1: -34.2, lat0: 5.6, lat1: -34.2 };
  const projeta = (lon, lat) => [((lon - MAPA.lon0) / (MAPA.lon1 - MAPA.lon0)) * (MAPA.w - 8) + 4, ((lat - MAPA.lat0) / (MAPA.lat1 - MAPA.lat0)) * (MAPA.h - 8) + 4];
  function pintaMapa(c) {
    const g = c.getContext('2d'), pts = BRASIL.map((p) => projeta(p[0], p[1])), w = MAPA.w, h = MAPA.h;
    const dentro = (x, y) => { let d = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) d = !d; } return d; };
    const m = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m[y * w + x] = dentro(x + 0.5, y + 0.5) ? 1 : 0;
    R(g, 0, 0, w, h, '#0b0d11');
    for (let y = 0; y < h; y += 4) for (let x = (y / 4) % 2 ? 2 : 0; x < w; x += 4) R(g, x, y, 1, 1, '#151922');
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!m[y * w + x]) continue;
      const borda = !m[(y - 1) * w + x] || !m[(y + 1) * w + x] || !m[y * w + x - 1] || !m[y * w + x + 1];
      R(g, x, y, 1, 1, borda ? '#4a5a7a' : (x + y) % 2 ? '#1e2638' : '#212a3e');
    }
  }
  let TK = null;
  function painel() {
    if (TK) return TK;
    const el = document.createElement('div');
    el.id = 'tkPanel';
    el.className = 'panel tk';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Check-in da Trivento Educação');
    el.innerHTML =
      '<div class="panel__box tk__box">' +
      '<header class="panel__head"><b class="tk__marca"><canvas class="tk__logo" width="16" height="16"></canvas>Trivento Educação · Check-in</b><button id="tkFechar" data-a="fechar" class="btn btn--ghost" type="button">Fechar <kbd>Esc</kbd></button></header>' +
      '<div class="tk__corpo">' +
      '<div class="tk__mapa"><canvas width="' + MAPA.w + '" height="' + MAPA.h + '"></canvas><div class="tk__pontos"></div></div>' +
      '<div class="tk__lado"><div class="tk__titulo">Escolha o destino</div><ol class="tk__lista"></ol></div>' +
      '</div>' +
      '<div class="tk__cartao" hidden>' +
      '<div class="tk__cartaoTopo"><canvas class="tk__logo" width="16" height="16"></canvas><b>TRIVENTO EDUCAÇÃO</b><span>Cartão de embarque</span></div>' +
      '<div class="tk__cartaoCorpo"><div><small>Passageiro</small><b>Você</b></div><div><small>Destino</small><b>Canaã dos Carajás · PA</b></div><div><small>Voo</small><b>' + NUMERO_VOO + '</b></div><div><small>Portão</small><b>1</b></div><div><small>Embarque</small><b>Agora</b></div></div>' +
      '</div>' +
      '<footer class="panel__foot"><div id="tkMsg" class="panel__msg"></div><button id="tkComprar" class="btn tk__btn" type="button">Comprar passagem <kbd>Enter</kbd></button></footer>' +
      '</div>';
    document.body.appendChild(el);
    for (const cv of el.querySelectorAll('.tk__logo')) { const g = cv.getContext('2d'); logo(g, 8, 8, 7); }
    pintaMapa(el.querySelector('.tk__mapa canvas'));
    const pontos = el.querySelector('.tk__pontos'), lista = el.querySelector('.tk__lista');
    const refs = [];
    for (const u of UNIDADES) {
      let d = null;
      if (u.lon != null) {
        const [x, y] = projeta(u.lon, u.lat);
        d = document.createElement('i');
        d.style.left = (x / MAPA.w) * 100 + '%'; d.style.top = (y / MAPA.h) * 100 + '%';
        d.innerHTML = '<span>' + u.cidade + '</span>';
        pontos.appendChild(d);
      }
      const li = document.createElement('li');
      li.innerHTML = '<span class="tk__dot"></span><span class="tk__nome"><b>' + u.cidade + '</b><small>' + u.nome + (u.uf !== '--' ? ' · ' + u.uf : '') + '</small></span><span class="tk__status"></span>';
      lista.appendChild(li);
      refs.push({ u, d, li, status: li.querySelector('.tk__status') });
    }
    TK = { el, refs, msg: el.querySelector('#tkMsg'), btn: el.querySelector('#tkComprar'), cartao: el.querySelector('.tk__cartao'), fechar: el.querySelector('#tkFechar'), aberto: false };
    return TK;
  }
  // acende no mapa e na lista as unidades liberadas (DL.Progresso); só Canaã dos Carajás tem voo agora
  function acendeUnidades() {
    const lib = DL.Progresso ? DL.Progresso.liberadas() : ['canaa'];
    for (const r of TK.refs) {
      const on = lib.includes(r.u.id), voo = !!r.u.ativa;
      if (r.d) r.d.className = 'tk__ponto' + (on ? ' is-on' : '');
      r.li.className = 'tk__item' + (on ? ' is-on' : ' is-off') + (voo ? ' is-sel' : '');
      r.status.textContent = voo ? 'Embarque agora' : on ? 'Liberada' : 'Em breve';
    }
  }

  /* ------------------------------------------------------------------ */
  /* Estado, missão e o check-in                                         */
  /* ------------------------------------------------------------------ */
  const st = { t: 0, fase: 'jogo', passagem: false, checkin: false, tc: 0 };
  let missaoAntes = null;
  const PASSOS = [
    ['Fazer o check-in da Trivento Educação (E)', () => st.checkin],
    ['Comprar a passagem para Canaã dos Carajás', () => st.passagem],
    ['Embarcar pelo Portão 1 (E)', () => st.fase !== 'jogo'],
  ];
  function missao() {
    $('missionSteps').innerHTML = PASSOS.map(([s, ok]) => '<li class="' + (ok() ? 'is-ok' : '') + '">' + s + '</li>').join('');
  }
  function abrePainel(game) {
    const p = painel();
    acendeUnidades();
    st.checkin = true; missao();
    p.aberto = true; game.locked = true;
    p.el.classList.add('is-open');
    p.cartao.hidden = !st.passagem;
    p.msg.innerHTML = st.passagem ? 'Passagem comprada. Boa viagem!' : 'Só <b class="tk__rosa">Canaã dos Carajás</b> tem voo agora. As outras unidades chegam nas próximas versões.';
    p.btn.innerHTML = st.passagem ? 'Ir para o embarque <kbd>Enter</kbd>' : 'Comprar passagem <kbd>Enter</kbd>';
    p.btn.onclick = () => (st.passagem ? fechaPainel(game) : compra(game));
    p.fechar.onclick = () => fechaPainel(game);
  }
  function compra(game) {
    const p = painel();
    st.passagem = true; missao();
    if (DL.Progresso) DL.Progresso.libera('canaa');
    p.cartao.hidden = false;
    p.msg.innerHTML = '<span class="ok">Passagem comprada!</span> Embarque no Portão 1.';
    p.btn.innerHTML = 'Ir para o embarque <kbd>Enter</kbd>';
    p.btn.onclick = () => fechaPainel(game);
    // o painel de partidas: Canaã dos Carajás vira de CHECK-IN para EMBARQUE (verde)
    if (PAINEL.status) { PAINEL.status.cor = COR.verde; escreve(PAINEL.status, 'EMBARQUE', 0.2); PAINEL.suja = true; }
  }
  function fechaPainel(game) {
    const p = painel();
    p.aberto = false; game.locked = false;
    p.el.classList.remove('is-open');
    if (st.passagem && st.avisoEm == null) st.avisoEm = st.t + 0.8; // o aviso de embarque, logo depois
  }

  /* ------------------------------------------------------------------ */
  /* O aviso de embarque: "dim-dom" (Web Audio), a voz (speechSynthesis) */
  /* e o texto na tela. Sem som se o botão de som do jogo estiver mudo.   */
  /* ------------------------------------------------------------------ */
  const AVISO = 'Atenção, passageiros do voo ' + NUMERO_VOO + ' da Trivento Educação, com destino a Canaã dos Carajás: embarque imediato no Portão 1.';
  const somLigado = () => { try { return localStorage.getItem('venti-som') !== '0'; } catch (e) { return true; } };
  let actx = null;
  function dimDom() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { actx = actx || new AC(); } catch (e) { return; }
    if (actx.state === 'suspended') actx.resume().catch(() => {});
    const t0 = actx.currentTime + 0.05;
    [[659.3, 0], [523.3, 0.55]].forEach(([f, d]) => { // mi e dó, com um harmônico suave (som de aeroporto)
      for (const [m, a] of [[1, 0.16], [2, 0.04], [3, 0.015]]) {
        const o = actx.createOscillator(), g = actx.createGain(), s = t0 + d;
        o.type = 'sine'; o.frequency.value = f * m;
        g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(a, s + 0.02); g.gain.exponentialRampToValueAtTime(0.0005, s + 1.6);
        o.connect(g); g.connect(actx.destination); o.start(s); o.stop(s + 1.7);
      }
    });
  }
  function fala(texto) {
    const S = window.speechSynthesis;
    if (!S || !window.SpeechSynthesisUtterance) return;
    try {
      S.cancel();
      const u = new SpeechSynthesisUtterance(texto);
      u.lang = 'pt-BR'; u.rate = 0.98; u.pitch = 1.05;
      const voz = (S.getVoices() || []).find((v) => /^pt[-_]BR/i.test(v.lang)) || (S.getVoices() || []).find((v) => /^pt/i.test(v.lang));
      if (voz) u.voice = voz;
      S.speak(u);
    } catch (e) { /* sem voz: fica o texto */ }
  }
  function avisoNaTela(on) {
    let el = $('apAviso');
    if (!el && on) {
      el = document.createElement('div');
      el.id = 'apAviso'; el.className = 'ap-aviso'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
      el.innerHTML = '<span class="ap-aviso__icone" aria-hidden="true"></span><p></p>';
      document.body.appendChild(el);
    }
    if (!el) return;
    if (on) { el.querySelector('p').textContent = AVISO; el.classList.remove('is-on'); void el.offsetWidth; el.classList.add('is-on'); }
    else el.classList.remove('is-on');
  }
  function tocaAviso() {
    avisoNaTela(true);
    st.avisoAte = st.t + 10;
    if (somLigado()) { dimDom(); st.falaEm = st.t + 1.3; }
    // o embarque começa: quem espera no portão vai entrando; e o atrasado aparece correndo logo depois
    V.embarcando = true; V.tEmb = 3;
    V.tAtrasado = Math.min(V.tAtrasado, st.t + 6);
  }

  /* ------------------------------------------------------------------ */
  /* A cena do Portão 1: de perto (zoom 2×), ele passa pela porta de     */
  /* vidro e some; a tela escurece e vai para a pista (pista.js)          */
  /* ------------------------------------------------------------------ */
  const CENA = { abre: [0.35, 0.8], ate: [0.3, 1.6], entra: [1.6, 2.6], fecha: [2.8, 3.2], fim: 3.6 };
  const NA_PORTA = { x: PORTA_EM.portao, y: VY - 6 }, LA_FORA = { x: PORTA_EM.portao, y: VY + 16 };
  function anda(pl, x, y, dir) {
    const dx = x - pl.x, dy = y - pl.y, d = Math.hypot(dx, dy);
    pl.x = x; pl.y = y; pl.vx = pl.vy = 0;
    pl.moving = d > 0.005;
    if (!pl.moving) return;
    pl.dir = dir || (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
    pl.dist = (pl.dist || 0) + d;
  }
  function mira(sc, X, Y) { sc.cam.x = Y + X / 2; sc.cam.y = Y - X / 2; }
  function embarca(game) {
    st.fase = 'embarque'; st.tc = 0;
    const pl = game.player;
    st.de = { x: pl.x, y: pl.y };
    st.cam0 = { X: pl.x - pl.y, Y: (pl.x + pl.y) / 2 - 12 };
    game.locked = true;
    missao();
    document.body.classList.add('in-cutscene');
    $('cutscene').hidden = false;
    $('cutSkip').onclick = () => pula(game);
    avisoNaTela(false);
    const el = $('cutCaption');
    el.classList.remove('is-on');
    el.innerHTML = '<b>Portão 1 · Voo ' + NUMERO_VOO + '</b><span>Trivento Educação · destino Canaã dos Carajás</span>';
    void el.offsetWidth;
    el.classList.add('is-on');
  }
  // o preto da cena (o fim)
  const pretoCena = () => smooth(CENA.fim - 0.6, CENA.fim, st.tc);
  // a ligação com a pista (pista.js): só isto. Sem a pista, vai direto ao voo (ou ao filme do lago).
  function pula(game) {
    if (st.fase !== 'embarque') return;
    st.pretoSai = pretoCena(); // segura o preto da cena até a troca de mapa (senão pisca um quadro claro)
    st.fase = 'saindo';
    game.goTo(DL.MAPS.pista ? 'pista' : DL.MAPS.voo ? 'voo' : 'lago');
  }
  function cena(game, dt) {
    st.tc += dt;
    const t = st.tc, E = CENA, pl = game.player, sc = game.scene;
    game.world.byId.PORTAO.open = smooth(E.abre[0], E.abre[1], t) * (1 - smooth(E.fecha[0], E.fecha[1], t));
    if (t < E.ate[1]) { const k = easeIO(span(t, E.ate[0], E.ate[1])); anda(pl, lerp(st.de.x, NA_PORTA.x, k), lerp(st.de.y, NA_PORTA.y, k)); }
    else if (t < E.entra[1]) anda(pl, NA_PORTA.x, lerp(NA_PORTA.y, LA_FORA.y, span(t, E.entra[0], E.entra[1])), 'down');
    else pl.moving = false;
    pl.alpha = 1 - smooth(E.entra[0] + 0.35, E.entra[1], t);
    if (t > E.entra[1]) pl.hidden = true;
    // a câmera, de perto (2×), vai até a porta
    sc.S = (sc.autoS || 1) * 2;
    const k = easeIO(span(t, 0, 1.2));
    mira(sc, lerp(st.cam0.X, NA_PORTA.x - NA_PORTA.y, k), lerp(st.cam0.Y, (NA_PORTA.x + NA_PORTA.y) / 2 - 20, k));
    if (t >= E.fim) pula(game);
  }

  /* ------------------------------------------------------------------ */
  /* O mapa                                                              */
  /* ------------------------------------------------------------------ */
  DL.registerMap({
    id: 'aeroporto',
    name: 'Aeroporto',
    tiles: ROWS,
    items,
    spawn: [6, 15],
    spawnDir: 'up',
    rooms: [],
    camera: { tilesWide: 26, minTilesHigh: 11, noBase: true, pixelH: 360, minS: 1 },

    enter(game) {
      const sc = game.scene, w = game.world;
      prepara();
      Object.assign(st, { t: 0, fase: 'jogo', passagem: false, checkin: false, tc: 0, pretoSai: 0, avisoEm: null, avisoAte: null, falaEm: null });
      pintaChao(sc.floor);
      sc.camFree = false;
      sc.background = (g) => {
        // fora do saguão: o céu da tarde
        const cw = sc.canvas.width, ch = sc.canvas.height, gr = g.createLinearGradient(0, 0, 0, ch);
        gr.addColorStop(0, '#3a1e48'); gr.addColorStop(0.5, '#a8323e'); gr.addColorStop(1, '#f07a2a');
        g.fillStyle = gr; g.fillRect(0, 0, cw, ch);
      };
      w.byId.BALCAO.ix = 248; w.byId.BALCAO.iy = 70;
      w.byId.PORTAO.ix = PORTA_EM.portao; w.byId.PORTAO.iy = VY - 8;
      w.byId.PORTAO.open = 0; w.byId.ENTRADA.open = 0;
      montaPainel();
      vidaInicia(game);
      // a missão
      const box = $('mission'), tx = box.querySelector('p');
      if (missaoAntes == null) missaoAntes = tx.textContent;
      tx.textContent = 'Aeroporto, à tarde. Sua viagem até a faculdade começa aqui.';
      box.classList.remove('is-done');
      $('carry').classList.remove('is-on');
      missao();
      const pl = game.player;
      sc.cam.x = pl.x; sc.cam.y = pl.y;
    },

    update(game, dt) {
      st.t += dt;
      viraPainel(dt);
      vidaPasso(game, dt);
      if (st.avisoEm != null && st.t >= st.avisoEm) { st.avisoEm = Infinity; tocaAviso(); }
      if (st.falaEm != null && st.t >= st.falaEm) { st.falaEm = null; fala(AVISO); }
      if (st.avisoAte != null && st.t >= st.avisoAte) { st.avisoAte = null; avisoNaTela(false); }
      if (st.fase === 'embarque') cena(game, dt);
    },

    key(game, ev) {
      const p = TK;
      if (p && p.aberto) {
        if (ev.type === 'keydown' && !ev.repeat) {
          if (ev.code === 'Escape') fechaPainel(game);
          else if (ev.code === 'Enter' || ev.code === 'NumpadEnter' || ev.code === 'Space') p.btn.click();
        }
        ev.preventDefault();
        return true;
      }
      if (st.fase === 'embarque') {
        if (ev.type === 'keydown' && !ev.repeat && (ev.code === 'Escape' || ev.code === 'Enter' || ev.code === 'Space')) pula(game);
        ev.preventDefault();
        return true;
      }
      return false;
    },

    useLabel(game, e) {
      if (st.fase !== 'jogo') return null;
      if (e.id === 'BALCAO') return st.passagem ? 'Ver a passagem' : 'Fazer o check-in · Trivento Educação';
      if (e.id === 'PORTAO') return st.passagem ? 'Embarcar · Portão 1' : 'Portão 1 · compre a passagem no check-in';
      return null;
    },
    use(game, e) {
      if (e.id === 'BALCAO') return abrePainel(game);
      if (e.id === 'PORTAO') {
        if (!st.passagem) return game.toast('Primeiro compre a passagem no check-in da Trivento Educação.');
        embarca(game);
      }
    },

    overlay(g, sc) {
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      const cw = sc.canvas.width, ch = sc.canvas.height;
      // a luz dourada da tarde e os cantos um pouco mais escuros
      const v = g.createRadialGradient(cw * 0.6, ch * 0.55, Math.min(cw, ch) * 0.3, cw / 2, ch / 2, Math.hypot(cw, ch) * 0.6);
      v.addColorStop(0, 'rgba(255,190,110,0.03)'); v.addColorStop(1, 'rgba(40,10,30,0.32)');
      g.fillStyle = v; g.fillRect(0, 0, cw, ch);
      // entra do preto; sai no preto
      const preto = 1 - smooth(0, 0.8, st.t);
      const sai = st.fase === 'embarque' ? pretoCena() : st.fase === 'saindo' ? st.pretoSai || 0 : 0;
      const a = Math.max(preto, sai);
      if (a > 0.003) { g.fillStyle = 'rgba(0,0,0,' + a.toFixed(3) + ')'; g.fillRect(0, 0, cw, ch); }
      g.restore();
    },

    leave(game) {
      document.body.classList.remove('in-cutscene');
      $('cutscene').hidden = true;
      $('cutCaption').classList.remove('is-on');
      avisoNaTela(false);
      if (window.speechSynthesis) try { window.speechSynthesis.cancel(); } catch (e) { /* tudo bem */ }
      if (TK) { TK.aberto = false; TK.el.classList.remove('is-open'); }
      if (missaoAntes != null) { $('mission').querySelector('p').textContent = missaoAntes; $('missionSteps').innerHTML = ''; }
      game.scene.background = null;
      game.scene.S = game.scene.autoS || game.scene.S;
      V.gente = []; V.passantes = [];
    },
  });

  // para a pista (pista.js) reaproveitar o avião e as peças de pátio: cada fazX() pinta um sprite uma vez
  // ({ c, X0, Y0 } no lugar em que ele era desenhado aqui); poe() o cola deslocado (dx, dy, dz) em px do mundo
  function poe(g, sc, s, dx, dy, dz, alpha) {
    K.isoT(g, sc);
    if (alpha != null) g.globalAlpha = alpha;
    g.drawImage(s.c, Math.round(s.X0 + (dx || 0) - (dy || 0)), Math.round(s.Y0 + ((dx || 0) + (dy || 0)) / 2 - (dz || 0)));
    g.globalAlpha = 1;
  }
  DL.Aeroporto = { st, ROWS, AV, ROSA, ROSA_ESC, ROSA_CLARO, NUMERO_VOO, isoSpr, plana, logo, luz, poe, fazAviao, fazSombraAviao, fazTrator, fazCone, fazGerador };
})();
