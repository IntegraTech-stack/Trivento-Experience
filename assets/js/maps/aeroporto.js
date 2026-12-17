/* Venti Experience — o AEROPORTO (o novo começo do jogo), à tarde.
   Duas salas: a SALA DE LAZER (a entrada, à direita: porta automática com a marquise AEROPORTO, café,
   lanchonete, mesinhas e sofás; aeroporto-lazer.js) e, pela passagem larga na parede de vidro, a SALA DO
   CHECK-IN (o saguão de sempre). Fora das salas, o céu da tarde em degradê. O jogador começa na calçada, entra, anda pelas salas (parte jogável), faz o check-in no balcão da Trivento Educação (ou num totem),
   escolhe o destino no painel de passagens (aeroporto-passagens.js: a rota com todas as unidades; acendem
   as liberadas em DL.Progresso que têm voo, no começo só Canaã dos Carajás), o assento, e compra a passagem. Toca o aviso de embarque; ele vai ao Portão 1 e aperta E: cena curta de
   perto (barras de cinema, sem controle), ele passa pela porta de vidro, a tela escurece e vai para a pista.

   O saguão tem vida: o painel de partidas com letras que viram (split-flap) e relógio andando, a fila que
   anda de verdade (quem termina no guichê pega a mala e vai para o portão), alguém atrasado correndo, o
   funcionário da limpeza com o carrinho e uma criança com o balão da Trivento atrás da mãe.

   Como a rua (rua.js): cada peça é pintada UMA vez num sprite isométrico e cada quadro só copia.
   Tudo desenhado por código, sem imagens, no estilo do DataLab. O avião e as peças de pátio (fazAviao,
   fazSombraAviao, fazTrator, fazCone, fazGerador) ficam aqui e saem em DL.Aeroporto para a pista (pista.js).

   Letras do mapa: H chão (saguão, sala de lazer, passagem, porta de entrada e calçada) · F vidraça ·
   U porta de vidro (Portão 1) · Y borda (fora)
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
  /* OS PORTÕES do saguão. O Portão 1 (Canaã) é o de sempre, desenhado à parte (PORTAO, mais abaixo).   */
  /* Cada portão "em-breve" desta lista ganha sozinho, na vidraça de baixo, a porta fechada com a fita,  */
  /* a placa padrão com o painel de status e o cartão-postal no E (a fachada só aparece no cartão)          */
  /* (aeroporto-portoes.js). Para pôr a 4ª unidade: copie o item, troque o número, os textos e pos       */
  /* (em tiles: a porta na vidraça de baixo e o balcão da placa na linha 16, 2 tiles à esquerda dela).     */
  /* O PADRÃO: as portas ficam a cada 9 tiles (6, 15, 24) e cada portão tem a mesma placa, o mesmo painel */
  /* de status e os mesmos bancos à esquerda (CADEIRAS). cursos: [] → a seção do cartão só com itens.   */
  /* ------------------------------------------------------------------ */
  const PORTOES = [
    {
      // o Portão 1: a porta de sempre (abre e leva ao embarque → voo → lago), sem fita; o status é EMBARQUE
      id: 'canaa', unidade: 'canaa', numero: 1, faculdade: 'Faculdade Serra Dourada', cidade: 'Canaã dos Carajás', uf: 'PA', status: 'ativo', arte: 'trivento',
      cores: { principal: ROSA, destaque: ROSA_CLARO },
      pos: { porta: 24, balcao: 22 },
    },
    {
      id: 'serra-dourada', unidade: 'lorena', numero: 2, faculdade: 'Faculdade Serra Dourada', cidade: 'Lorena', uf: 'SP', status: 'em-breve', arte: 'lorena',
      cores: { principal: '#4a9a9f', destaque: '#d9a82b', parede: '#8a8f93' }, // azul-petróleo, dourado e o cinza da fachada
      descricao: 'Uma nova unidade da rede está te esperando. Os voos para Lorena começam em breve.',
      cursos: [],
      fala: 'Um dia eu vou conhecer Lorena!', // o balão do personagem na primeira visita
      pos: { porta: 15, balcao: 13 },
    },
    {
      id: 'serra-dourada-altamira', unidade: 'altamira', numero: 3, faculdade: 'Faculdade Serra Dourada', cidade: 'Altamira', uf: 'PA', status: 'em-breve', arte: 'altamira',
      cores: { principal: '#0f4d34', destaque: '#d4a82b', predio: '#3f9a9c' }, // verde-escuro do escudo, dourado e o azul-petróleo da fachada
      descricao: 'Às margens do Rio Xingu, uma nova unidade da rede está te esperando. Os voos para Altamira começam em breve.',
      cursos: [],
      fala: 'Altamira, no coração do Xingu!',
      pos: { porta: 6, balcao: 4 },
    },
  ];
  const EM_BREVE = PORTOES.filter((p) => p.status === 'em-breve' && p.pos);
  const COM_PLACA = PORTOES.filter((p) => p.pos); // (os três: a placa padrão vem de montarPortao)

  /* ------------------------------------------------------------------ */
  /* Layout (tiles de 16 px)                                             */
  /* ------------------------------------------------------------------ */
  /* As salas ficaram mais largas (2026-12-11): o check-in ganhou DX1 colunas no lado leste (o lugar de um
     4º portão: as portas dos portões ficam a cada 9 tiles, 6 · 15 · 24 · 33) e a sala de lazer ganhou DX2
     colunas no lado leste, entre a lanchonete e a porta da entrada (lá fica o ESPAÇO DA LOJA, abaixo).
     Tudo o que era da sala de lazer andou OX px para a direita (as posições abaixo são "OX + o x antigo"). */
  const DX1 = 9, DX2 = 10, OX = DX1 * T;
  const SALAO = { x0: 1, y0: 2, x1: 29 + DX1, y1: 18 };  // a sala do check-in (o saguão de sempre): x 1..37, y 2..17
  const LAZER = { x0: SALAO.x1 + 1, x1: 48 + DX1 + DX2 }; // a sala de lazer: x 39..66 (a parede de vidro entre as salas é a coluna 38)
  const PASSA = { y0: 7, y1: 12 };                 // a passagem larga entre as salas (linhas 7..11 da coluna SALAO.x1)
  const PORTA_L = { y0: 9, y1: 11 };               // a porta automática da entrada, na vidraça da direita (coluna LAZER.x1)
  const CALCADA = { x0: LAZER.x1 + 1, x1: LAZER.x1 + 4, y0: 3, y1: 17 }; // a calçada lá fora (dá para andar), embaixo da marquise
  const W = CALCADA.x1, H = 19;                    // as duas salas, a calçada da entrada e as vidraças
  /* ===== ESPAÇO DA LOJA: a TRIVENTO SHOP =====
     No fundo da sala de lazer, encostado na parede, logo à direita da lanchonete (x 57..65, y 2..6, em
     tiles; LOJA.px em px do chão). Os móveis, o letreiro e a janela de compras são de aeroporto-shop.js
     (DL.AeroShop); aqui ficam só os itens do mapa, o piso e a vendedora. Nenhum NPC ou caminho de NPC passa
     por aqui. Quem entra pela porta passa embaixo dele (linhas 9 e 10). */
  const LOJA = { x0: 48 + DX1, x1: LAZER.x1 - 1, y0: 2, y1: 7 };
  LOJA.px = { x0: LOJA.x0 * T, x1: LOJA.x1 * T, y0: LOJA.y0 * T, y1: LOJA.y1 * T };
  const PORTAO = { x0: 24, x1: 26 };               // o vão do Portão 1 na vidraça de baixo (tiles 24 e 25)
  const VY = SALAO.y1 * T, VX = SALAO.x1 * T;      // a linha da vidraça de baixo (y) e a da parede de vidro entre as salas (x)
  const VX2 = LAZER.x1 * T;                        // a vidraça da frente da sala de lazer (a da entrada)
  const HP = 76;                                   // a altura das paredes do fundo (o saguão é alto)
  const HV = 34;                                   // a altura da vidraça da frente (cortada, como na faculdade)
  const PORTA_X = { portao: PORTAO.x0 * T };       // onde começa a porta de vidro do Portão 1 (px)
  const LZ = { x0: VX, x1: VX2, y0: SALAO.y0 * T, y1: VY, passa: [PASSA.y0 * T, PASSA.y1 * T], porta: [PORTA_L.y0 * T, PORTA_L.y1 * T] };
  function letra(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= W || ty >= H) return 'Y';
    if (ty >= SALAO.y0 && ty < SALAO.y1) {
      if (tx >= SALAO.x0 && tx < SALAO.x1) return 'H';
      if (tx === SALAO.x1) return ty >= PASSA.y0 && ty < PASSA.y1 ? 'H' : 'F';
      if (tx >= LAZER.x0 && tx < LAZER.x1) return 'H';
      if (tx === LAZER.x1) return ty >= PORTA_L.y0 && ty < PORTA_L.y1 ? 'H' : 'F';
      if (tx >= CALCADA.x0 && tx < CALCADA.x1 && ty >= CALCADA.y0 && ty < CALCADA.y1) return 'H';
      return 'Y';
    }
    if (ty === SALAO.y1 && tx >= SALAO.x0 && tx <= LAZER.x1) return tx >= PORTAO.x0 && tx < PORTAO.x1 ? 'U' : 'F';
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
    // a sala de lazer: tábuas de madeira clara (mais aconchego), o tapete dos sofás e o capacho da entrada
    g.save();
    g.beginPath(); g.rect(VX, SALAO.y0 * T, VX2 + 3 - VX, VY + 3 - SALAO.y0 * T); g.clip();
    const TAB = ['#c9a27a', '#c29a70', '#cfa982', '#bf966c'];
    for (let by = SALAO.y0 * T; by < VY + 3; by += 8) {
      const des = (by / 8) % 2 ? 0 : 24;
      for (let bx = VX - 48 + des; bx < VX2 + 3; bx += 48) {
        const cor = TAB[Math.floor(hash(bx * 13 + by * 7) * TAB.length)];
        R(g, bx, by, 48, 8, cor); R(g, bx, by, 48, 1, DL.shade(cor, -0.1)); R(g, bx, by, 1, 8, DL.shade(cor, -0.14));
        for (let i = 0; i < 5; i++) R(g, bx + 2 + Math.floor(hash(bx + by * 3 + i) * 44), by + 2 + (i % 5), 3, 1, DL.shade(cor, -0.05));
      }
    }
    // o tapete dos sofás (vinho com borda dourada) e o capacho cinza da porta
    const TX0 = OX + 488, TW = SOFAS[SOFAS.length - 1][0] + 56 - TX0; // (o tapete vai do 1º ao último sofá)
    R(g, TX0, 220, TW, 40, '#7a2e40'); R(g, TX0 + 2, 222, TW - 4, 36, '#8a3a4c');
    for (let x = TX0 + 2; x < TX0 + TW - 2; x += 6) { R(g, x, 222, 3, 1, '#d8a84a'); R(g, x, 257, 3, 1, '#d8a84a'); }
    if (DL.AeroShop) DL.AeroShop.chao(g, LOJA); // o piso da Trivento Shop
    R(g, VX2 - 28, LZ.porta[0] - 6, 28, LZ.porta[1] - LZ.porta[0] + 12, '#4a4f58');
    for (let y = LZ.porta[0] - 4; y < LZ.porta[1] + 6; y += 3) R(g, VX2 - 26, y, 24, 1, '#5d6573');
    // a soleira de pedra da passagem entre as salas
    R(g, VX, LZ.passa[0], 16, LZ.passa[1] - LZ.passa[0], '#d3ccbf'); R(g, VX, LZ.passa[0], 16, 1, '#bfb6a8'); R(g, VX, LZ.passa[1] - 1, 16, 1, '#bfb6a8');
    // as setas no chão apontando para o check-in (em vez de placa pendurada)
    for (const yc of [LZ.passa[0] + 22, (LZ.passa[0] + LZ.passa[1]) / 2, LZ.passa[1] - 22]) for (let i = 0; i < 5; i++) { R(g, VX + 4 + i, yc - i, 1, 1, '#f2c14e'); R(g, VX + 4 + i, yc + i, 1, 1, '#f2c14e'); R(g, VX + 5 + i, yc - i, 1, 1, '#f2c14e'); R(g, VX + 5 + i, yc + i, 1, 1, '#f2c14e'); }
    // o sol da tarde pela vidraça de baixo e pela da direita (a da entrada)
    for (let y = VY - 76; y < VY; y++) for (let x = VX; x < VX2; x++) {
      const d = VY - y, k = (((x + d * 0.9) % 32) + 32) % 32;
      if (k < 3) continue;
      const q = Math.max(0, 1 - d / 76), a = 0.26 * q * q;
      if (a > 0.01) R(g, x, y, 1, 1, 'rgba(255,198,120,' + a.toFixed(3) + ')');
    }
    for (let x = VX2 - 60; x < VX2; x++) for (let y = SALAO.y0 * T; y < VY; y++) {
      const d = VX2 - x, k = (((y + d * 0.9) % 32) + 32) % 32;
      if (k < 3) continue;
      const q = Math.max(0, 1 - d / 60), a = 0.22 * q * q;
      if (a > 0.01) R(g, x, y, 1, 1, 'rgba(255,198,120,' + a.toFixed(3) + ')');
    }
    for (let i = 0; i < 10; i++) R(g, VX, SALAO.y0 * T + i, VX2 - VX, 1, 'rgba(60,40,30,' + (0.18 - i * 0.018).toFixed(3) + ')');
    g.restore();
    // a calçada lá fora, embaixo da marquise (placas claras) e o meio-fio
    R(g, VX2 + 3, SALAO.y0 * T, W * T - VX2 - 3, VY - SALAO.y0 * T + 3, '#d3ccbf');
    for (let y = SALAO.y0 * T; y < VY + 3; y += 16) R(g, VX2 + 3, y, W * T - VX2 - 3, 1, '#bfb6a8');
    for (let x = VX2 + 16; x < W * T; x += 16) R(g, x, SALAO.y0 * T, 1, VY - SALAO.y0 * T + 3, '#c8c0b2');
    R(g, W * T - 3, SALAO.y0 * T, 3, VY - SALAO.y0 * T + 3, '#8a8f98');
    // o piso do saguão vai até a linha das vidraças (por baixo delas), nem um pixel para fora
    g.save();
    g.beginPath(); g.rect(SALAO.x0 * T, SALAO.y0 * T, VX - SALAO.x0 * T, VY + 3 - SALAO.y0 * T); g.clip();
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
      const pt = EM_BREVE.find((p) => p.unidade === u.id);
      // (a linha tem 18 letras: "LORENA-SP PORTÃO 2"; se não couber com a UF, vai sem: "ALTAMIRA PORTÃO 3")
      const comUf = pt && u.cidade + '-' + u.uf + ' PORTÃO ' + pt.numero;
      dest.txt = pt ? (comUf.length <= 18 ? comUf : u.cidade + ' PORTÃO ' + pt.numero) : u.cidade; st.txt = ativa ? (DL.Aeroporto && DL.Aeroporto.st.passagem ? 'EMBARQUE' : 'CHECK-IN') : 'EM BREVE';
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
    return isoSpr(SALAO.x0 * T, VY - 2, VX2 + 4, VY + 4, HV + 2, 2, (o, g) => {
      const y0 = VY - 2, y1 = VY + 2;
      const PORTAS = [PORTA_X.portao].concat(EM_BREVE.map((p) => p.pos.porta * T)).sort((a, b) => a - b);
      const vao = (x) => PORTAS.includes(x); // os vãos das portas dos portões (cada porta é outro objeto)
      for (let x = SALAO.x0 * T; x < VX2; x += 32) {
        if (vao(x)) continue;
        K.poly(g, [[x, y1, 3], [x + 32, y1, 3], [x + 32, y1, HV - 3], [x, y1, HV - 3]], 'rgba(176,208,238,0.16)', false);
        K.line(g, [x + 6, y1, HV - 6], [x + 11, y1, HV - 16], 'rgba(255,255,255,0.38)');
        K.line(g, [x + 9, y1, HV - 6], [x + 12, y1, HV - 12], 'rgba(255,255,255,0.22)');
      }
      for (let x = SALAO.x0 * T; x <= VX2; x += 32) {
        const pilar = (x - SALAO.x0 * T) % 128 === 0 || x === VX;
        K.box(g, x - (pilar ? 2 : 1), y0, x + (pilar ? 2 : 1), y1, 0, HV, pilar ? PILAR : ALU);
      }
      // a soleira escura, interrompida na porta
      const cortes = [SALAO.x0 * T].concat(...PORTAS.map((x) => [x, x + 32]), [VX2]);
      for (let i = 0; i < cortes.length; i += 2) K.box(g, cortes[i], y0, cortes[i + 1], y1, 0, 3, { s: '#4a505b', e: '#353a43', t: '#6b717b' });
      K.box(g, SALAO.x0 * T, y0, VX2 + 2, y1, HV - 3, HV, { s: '#e9ecef', e: '#b9c0c9', t: '#ffffff' });
    });
  }
  // a parede de vidro entre as salas (com a passagem larga) e a vidraça da entrada (com o vão da porta automática)
  const fazVidracaL = () => DL.AeroLazer.vidroY(VX, SALAO.y0 * T, VY, [LZ.passa]);
  const fazVidracaL2 = () => DL.AeroLazer.vidroY(VX2, SALAO.y0 * T, VY, [LZ.porta]);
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

  /* ------------------------------------------------------------------ */
  /* O avião da Trivento Educação (aeroporto-aviao.js)                   */
  /* ------------------------------------------------------------------ */
  // (o modelo agora mora em aeroporto-aviao.js: DL.AviaoModelo, um só para o saguão, a pista e o voo.
  //  Com rumo E e o centro em x 246, y AV.yc, ele cai no mesmo lugar do avião antigo: a pista não muda.)
  // trem: 1 baixado (padrão), 0 recolhido
  function fazAviao(o) { return DL.AviaoModelo.iso(Object.assign({ rumo: 'E', centro: [246, AV.yc, 0], trem: 1 }, o || {})); }
  function fazSombraAviao(o) { return DL.AviaoModelo.sombra(Object.assign({ rumo: 'E', centro: [246, AV.yc, 0], trem: 1 }, o || {})); }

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
  add({ id: 'PAREDE-N', kind: 'ap', tx: 0, ty: 1, tw: SALAO.x1, th: 1, isoRect: [8, 24, VX, 32], isoH: HP + 10, host: semSombra, drawIso: blit('paredeN') });
  add({ id: 'PAREDE-O', kind: 'ap', tx: 0, ty: 2, tw: 1, th: 16, isoRect: [8, 32, 16, VY], isoH: HP + 10, host: semSombra, drawIso: blit('paredeO') });
  add({ id: 'PAINEL', kind: 'ap', tx: 2, ty: 2, tw: 9, th: 1, isoRect: [SALAO.x0 * T + 16, 32, SALAO.x0 * T + 16 + PW + 4, 33], isoH: HP, host: semSombra, drawIso: desenhaPainel });
  add({ id: 'VIDRO-S', kind: 'ap', tx: 1, ty: 18, tw: LAZER.x1 - 1, th: 1, isoRect: [16, VY - 2, VX2, VY + 2], isoH: HV + 6, host: semSombra, drawIso: blit('vidroS') });
  add({ id: 'VIDRO-L', kind: 'ap', tx: SALAO.x1, ty: 2, tw: 1, th: 16, isoRect: [VX - 2, 32, VX + 2, VY], isoH: HV + 6, host: semSombra, drawIso: blit('vidroL') });
  add({ id: 'PORTAO', kind: 'ap', x0: PORTA_X.portao, tx: PORTAO.x0, ty: 18, tw: 2, th: 1, isoRect: [PORTA_X.portao, VY - 2, PORTA_X.portao + 32, VY + 2], isoH: HV + 10, host: semSombra, open: 0, drawIso: desenhaPorta });

  /* ---- a sala de lazer (aeroporto-lazer.js e o café de aeroporto-lojas.js) ---- */
  add({ id: 'PAREDE-N2', kind: 'ap', tx: SALAO.x1, ty: 1, tw: LAZER.x1 - SALAO.x1, th: 1, isoRect: [VX, 24, VX2, 32], isoH: HP + 10, host: semSombra, drawIso: blit('paredeN2') });
  add({ id: 'VIDRO-L2', kind: 'ap', tx: LAZER.x1, ty: 2, tw: 1, th: 16, isoRect: [VX2 - 2, 32, VX2 + 2, VY], isoH: HV + 6, host: semSombra, drawIso: blit('vidroL2') });
  add({ id: 'ENTRADA', kind: 'ap', xv: VX2, a: LZ.porta[0], b: LZ.porta[1], tx: LAZER.x1, ty: PORTA_L.y0, tw: 1, th: 2, isoRect: [VX2 - 2, LZ.porta[0], VX2 + 2, LZ.porta[1]], isoH: HV + 10, host: semSombra, open: 0, drawIso: (g, sc, e) => DL.AeroLazer.desenhaPortaLeste(g, sc, e) });
  // a marquise: os pilares entram na ordem de profundidade; a laje e o letreiro AEROPORTO vão no overlay (por cima de tudo)
  [LZ.porta[0] - 46, LZ.porta[1] + 46].forEach((y, i) => add({ id: 'MARQUISE-P' + i, kind: 'ap', tx: CALCADA.x0 + 2, ty: Math.floor(y / T), solid: true, isoRect: [VX2 + 49, y - 2, VX2 + 53, y + 2], isoH: 70, host: semSombra, drawIso: (g, sc, e) => { const s = PR && PR.marquiseP && PR.marquiseP[i]; if (s) { K.isoT(g, sc); g.drawImage(s.c, s.X0, s.Y0); } } }));
  add({ id: 'JARD-0', kind: 'ap', tx: SALAO.x1, ty: 5, tw: 1, th: 2, isoRect: [VX + 2, 80, VX + 14, LZ.passa[0] - 2], isoH: 26, host: semSombra, drawIso: blit('jard0') });
  add({ id: 'JARD-1', kind: 'ap', tx: SALAO.x1, ty: 12, tw: 1, th: 6, isoRect: [VX + 2, LZ.passa[1] + 2, VX + 14, VY - 2], isoH: 26, host: semSombra, drawIso: blit('jard1') });
  // o café e a lanchonete no fundo (o balcão da frente é onde se pede)
  add({ id: 'CAFE-FUNDO', kind: 'ap', tx: 31 + DX1, ty: 2, tw: 7, th: 1, solid: true, isoRect: [OX + 496, 32, OX + 608, 44], isoH: 44, host: semSombra, drawIso: blit('cafeFundo') });
  add({ id: 'CAFE', kind: 'ap', tx: 31 + DX1, ty: 3, tw: 7, th: 2, solid: true, isoRect: [OX + 496, 58, OX + 608, 70], isoH: 40, host: semSombra, ix: OX + 552, iy: 88, drawIso: (g, sc, e) => { blit('cafeFrente')(g, sc, e); vapor(g, sc, OX + 534, 41, 38, 1); } });
  add({ id: 'LANCH-FUNDO', kind: 'ap', tx: 40 + DX1, ty: 2, tw: 7, th: 1, solid: true, isoRect: [OX + 640, 32, OX + 752, 46], isoH: 56, host: semSombra, drawIso: (g, sc, e) => { blit('lanchFundo')(g, sc, e); for (const x of [652, 668]) vapor(g, sc, OX + x, 40, 21, 0.6); } });
  add({ id: 'LANCH', kind: 'ap', tx: 40 + DX1, ty: 3, tw: 7, th: 2, solid: true, isoRect: [OX + 640, 58, OX + 752, 70], isoH: 40, host: semSombra, ix: OX + 696, iy: 88, drawIso: blit('lanchFrente') });
  // a TRIVENTO SHOP (aeroporto-shop.js): o letreiro na parede, a prateleira, o canto do som, a vitrine dos
  // celulares e o balcão onde se compra (com XP: ui/carteira.js)
  const SHOP = DL.AeroShop ? DL.AeroShop.geo(LOJA) : null;
  if (SHOP) {
    const caixa = (b) => ({ tx: Math.floor(b.x0 / T), ty: Math.floor(b.y0 / T), tw: Math.ceil(b.x1 / T) - Math.floor(b.x0 / T), th: Math.ceil(b.y1 / T) - Math.floor(b.y0 / T), isoRect: [b.x0, b.y0, b.x1, b.y1] });
    add({ id: 'SHOP-PAREDE', kind: 'ap', tx: LOJA.x0, ty: 1, tw: LOJA.x1 - LOJA.x0, th: 1, isoRect: [LOJA.px.x0 + 2, 32, LOJA.px.x1 - 2, 33], isoH: HP, host: semSombra, drawIso: blit('shopParede') });
    add(Object.assign({ id: 'SHOP-PRAT', kind: 'ap', solid: true, isoH: 44, host: semSombra, drawIso: blit('shopPrat') }, caixa(SHOP.PRAT)));
    add(Object.assign({ id: 'SHOP-SOM', kind: 'ap', solid: true, isoH: 34, host: semSombra, drawIso: blit('shopSom') }, caixa(SHOP.SOM)));
    add(Object.assign({ id: 'SHOP-VITRINE', kind: 'ap', solid: true, isoH: 30, host: semSombra, ix: (SHOP.VITRINE.x0 + SHOP.VITRINE.x1) / 2, iy: SHOP.VITRINE.y1 + 14, useDist: 22, drawIso: blit('shopVitrine') }, caixa(SHOP.VITRINE)));
    // (os vãos que levam para trás do balcão, onde a vendedora anda: na ponta da lanchonete e junto da vidraça)
    for (const [tx, ty] of [[LOJA.x0 - 1, 3], [LOJA.x1 - 1, 4], [LOJA.x1, 3]]) add({ kind: 'ap-bloq', tx, ty, solid: true, host: semSombra, isoRect: [tx * T, ty * T, tx * T + 1, ty * T + 1], drawIso: () => null });
    add(Object.assign({ id: 'SHOP', kind: 'ap', solid: true, isoH: 34, host: semSombra, ix: (SHOP.BALCAO.x0 + SHOP.BALCAO.x1) / 2, iy: SHOP.BALCAO.y1 + 16, useDist: 24, drawIso: blit('shopBalcao') }, caixa(SHOP.BALCAO)));
  }
  // as mesinhas com as cadeiras (dá para sentar e tomar o café)
  const MESAS = [[33, 7], [37, 7], [42, 7], [46, 7], [33, 12], [37, 12], [42, 12], [50, 12]].map(([tx, ty]) => [tx + DX1, ty]);
  MESAS.forEach(([tx, ty], i) => {
    add({ id: 'MESA-' + i, kind: 'ap', tx, ty, solid: true, isoH: 18, host: semSombra, drawIso: (g, sc, e) => { blit('mesa' + i)(g, sc, e); xicara(g, sc, i); } });
    for (const [dx, face] of [[-1, 'L'], [1, 'O']]) add({ id: 'CADEIRA-' + i + face, kind: 'ap-cadeira', face, tuck: 0, tx: tx + dx, ty, solid: true, isoH: 22, host: semSombra, drawIso: blit('cad' + face + i), ix: (tx + dx) * T + 8, iy: ty * T + 14, useDist: 14 });
  });
  // os sofás virados para o pátio (dá para ver o avião e a pista), a mesinha entre eles e as plantas
  const SOFAS = [[500, 232], [584, 232], [668, 232], [752, 232]].map(([x, y]) => [OX + x, y]); // (longe da vidraça de baixo: os montantes não cruzam o sofá)
  SOFAS.forEach(([x, y], i) => add({ id: 'SOFA-' + i, kind: 'ap', tx: Math.floor(x / T), ty: 14, tw: 3, th: 2, solid: true, isoRect: [x, y, x + 48, y + 14], isoH: 24, host: semSombra, ix: x + 24, iy: y + 24, useDist: 20, drawIso: blit('sofa' + i) }));
  add({ id: 'MESINHA', kind: 'ap', tx: 35 + DX1, ty: 14, th: 2, solid: true, isoRect: [OX + 554, 234, OX + 578, 246], isoH: 16, host: semSombra, drawIso: blit('mesinha') });
  const PLANTAS_L = []; // (sem vasos soltos: os dos cantos encostavam nas vidraças e nos balcões; o verde fica nas jardineiras)
  PLANTAS_L.forEach(([tx, ty], i) => add({ id: 'PLANTA-L' + i, kind: 'ap', tx, ty, solid: true, isoH: 60, drawIso: blit('plantaL' + i) }));
  add({ id: 'LIXO-2', kind: 'ap', tx: 39 + DX1, ty: 5, solid: true, isoH: 20, drawIso: blit('lixo2') });
  add({ id: 'BALCAO', kind: 'ap', tx: 11, ty: 3, tw: 9, th: 1, solid: true, isoRect: [172, 40, 324, 64], isoH: 40, drawIso: (g, sc, e) => { blit('balcao')(g, sc, e); blit('logosBalcao')(g, sc, e); } });
  for (const [tx, ty] of [[10, 2], [10, 3], [20, 2], [20, 3]]) add({ kind: 'ap-bloq', tx, ty, solid: true, host: semSombra, isoRect: [tx * T, ty * T, tx * T + 1, ty * T + 1], drawIso: () => null });
  add({ id: 'FILA', kind: 'ap', tx: 11, ty: 6, tw: 8, th: 1, solid: true, isoRect: [176, 100, 308, 108], isoH: 20, host: semSombra, drawIso: blit('fila') });
  // os bancos: o mesmo par de fileiras de 5 lugares (linhas 11 e 14) à esquerda de cada portão (tiles d-5..d-1)
  // (os do Portão 1 param antes da fila dele, em x 400)
  // (a parte nova do leste ganhou o mesmo par de fileiras, à esquerda de onde ficaria a porta de um 4º portão, na coluna 33)
  const CADEIRAS = [[1, 11, 5], [10, 11, 5], [1, 14, 5], [10, 14, 5], [19, 11, 5], [19, 14, 5], [28, 11, 5], [28, 14, 5]];
  CADEIRAS.forEach(([tx, ty, n], i) => add({ id: 'CAD-' + i, kind: 'ap', tx, ty, tw: n, th: 1, solid: true, isoH: 30, drawIso: blit('cad' + i) }));
  add({ id: 'PILAR-0', kind: 'ap', tx: 10, ty: 8, solid: true, isoH: HP + 6, drawIso: blit('pilar0') });
  add({ id: 'PILAR-1', kind: 'ap', tx: 21, ty: 8, solid: true, isoH: HP + 6, drawIso: blit('pilar1') });
  const PLANTAS = [[2, 3], [SALAO.x1 - 2, 3], [1, 9], [SALAO.x1 - 2, 16], [27, 3]]; // (a do canto de baixo à esquerda subiu: ali fica a placa do Portão 3)
  PLANTAS.forEach(([tx, ty], i) => add({ id: 'PLANTA-' + i, kind: 'ap', tx, ty, solid: false, isoH: 60, drawIso: blit('planta' + i) }));
  add({ id: 'LIXO-0', kind: 'ap', tx: 9, ty: 14, solid: true, isoH: 20, drawIso: blit('lixo0') });
  add({ id: 'LIXO-1', kind: 'ap', tx: 18, ty: 11, solid: true, isoH: 20, drawIso: blit('lixo1') });
  add({ id: 'TOTEM', kind: 'ap', tx: 6, ty: 7, solid: true, isoH: 44, drawIso: blit('totem') });
  add({ id: 'MAQ-0', kind: 'ap', tx: 1, ty: 6, solid: true, isoH: 40, drawIso: blit('maq0') });
  add({ id: 'MAQ-1', kind: 'ap', tx: 1, ty: 7, solid: true, isoH: 40, drawIso: blit('maq1') });
  // os portões "em breve" (PORTOES): a arte é de aeroporto-portoes.js, pintada uma vez em prepara()
  const spr = (g, sc, s) => { if (!s) return; K.isoT(g, sc); g.drawImage(s.c, s.X0, s.Y0); };
  const doPortao = (p, nome) => (g, sc) => { const S = PR && PR['portao' + p.numero]; if (S) spr(g, sc, S[nome]); };
  // montarPortao: a mesma montagem para os três portões da lista (a placa com o painel de status em cima;
  // nos "em breve", a porta fechada e a fita). O Portão 1 usa a porta de sempre (PORTAO, acima), que abre.
  function montarPortao(p) {
    const n = p.numero, PXp = p.pos.porta * T, cx = p.pos.balcao * T + T, emBreve = p.status === 'em-breve';
    const base = emBreve ? { kind: 'ap-portao', portao: p, host: semSombra } : { kind: 'ap', host: semSombra };
    // (isoRect da placa inteira: quem senta nos bancos de trás fica atrás dela, não na frente)
    add(Object.assign({ id: 'PORTAO-' + n + '-BALCAO', tx: p.pos.balcao, ty: 16, tw: 2, th: 1, solid: true, isoH: 78, isoRect: [cx - 58, 16 * T + 4, cx + 58, 16 * T + 14],
      drawIso: (g, sc) => {
        const S = PR && PR['portao' + n];
        if (!S) return;
        spr(g, sc, S.placa); spr(g, sc, S.status[0]);
        // o status: EM BREVE pisca devagar; EMBARQUE fica aceso (e pisca devagar quando o jogador já tem a passagem)
        const k = 0.5 + 0.5 * Math.sin(st.t * 2.2), pisca = emBreve || st.passagem;
        g.globalAlpha = pisca ? 0.25 + 0.75 * k * k : 1; spr(g, sc, S.status[1]); g.globalAlpha = 1;
      } }, base));
    if (!emBreve) return;
    add(Object.assign({ id: 'PORTAO-' + n, tx: p.pos.porta, ty: 18, tw: 2, th: 1, isoRect: [PXp, VY - 2, PXp + 32, VY + 2], isoH: HV + 12, ix: PXp + 16, iy: VY - 26, drawIso: doPortao(p, 'porta') }, base));
    add(Object.assign({ id: 'PORTAO-' + n + '-FITA', tx: p.pos.porta - 1, ty: 17, tw: 4, th: 1, solid: true, isoRect: [PXp - 24, VY - 16, PXp + 48, VY - 10], isoH: 20, ix: PXp + 16, iy: VY - 26, drawIso: doPortao(p, 'fita') }, base));
  }
  COM_PLACA.forEach(montarPortao);

  /* ------------------------------------------------------------------ */
  /* Gente: o saguão tem vida                                            */
  /*   a fila anda de verdade (guichê → mala → portão), alguém atrasado   */
  /*   corre, a limpeza passa devagar, a criança com o balão segue a mãe   */
  /* ------------------------------------------------------------------ */
  const ATENDENTE = { skin: '#e0ac7e', hair: '#2a1c16', hairStyle: 'bun', shirt: ROSA, pants: '#232a36', shoes: '#16181d' };
  // a sala de lazer: a barista do café, o chapeiro da lanchonete, quem lancha nas mesinhas e quem olha os aviões no sofá
  const BARISTA = { skin: '#c98e66', hair: '#1a1210', hairStyle: 'bun', shirt: '#6e4628', pants: '#2a2f38', shoes: '#16181d' };
  const VENDEDORA = { skin: '#8a5a3c', hair: '#2a1410', hairStyle: 'long', shirt: '#fe0178', pants: '#2a2f38', shoes: '#f4f1ea' };
  const CHAPEIRO = { skin: '#e0ac7e', hair: '#3a2a1c', hairStyle: 'cap', cap: '#c8262e', shirt: '#ffffff', pants: '#2a2f38', shoes: '#16181d' };
  const NO_CAFE = [
    { look: { skin: '#6b4430', hair: '#0f0b0a', hairStyle: 'afro', shirt: '#f2c14e', pants: '#2a2f38', shoes: '#eceff3' }, mesa: 0, face: 'L', faz: 'cafe' },
    { look: { skin: '#f0c49a', hair: '#8a5a2a', hairStyle: 'long', shirt: '#4a7ac8', pants: '#232a36', shoes: '#16181d' }, mesa: 2, face: 'O', faz: 'conversa', lado: 0, par: 2.2 },
    { look: { skin: '#a86f4c', hair: '#1a1210', hairStyle: 'short', shirt: '#e86a5a', pants: '#3b4250', shoes: '#16181d' }, mesa: 2, face: 'L', faz: 'conversa', lado: 1, par: 2.2 },
    { look: { skin: '#e8b48a', hair: '#c98a3c', hairStyle: 'ponytail', shirt: '#7ee0a1', pants: '#2a3140', shoes: '#eceff3' }, mesa: 5, face: 'O', faz: 'celular' },
  ];
  // (k = a almofada: SOFAS[s] + 10 + 14·k; o casal do sofá amarelo conversa, um pouco afastado para as cabeças não se sobreporem)
  const NO_SOFA = [
    { look: { skin: '#d9a37a', hair: '#5a3a24', hairStyle: 'curly', shirt: '#c4b5fd', pants: '#232a36', shoes: '#16181d' }, sofa: 0, k: 0, faz: 'olha' },
    { look: { skin: '#f0c49a', hair: '#2a1c16', hairStyle: 'bob', shirt: '#e86a5a', pants: '#2a3140', shoes: '#eceff3' }, sofa: 1, k: 0.4, faz: 'conversa', lado: 0, par: 1.3 },
    { look: { skin: '#a86f4c', hair: '#1a1210', hairStyle: 'short', shirt: '#f2c14e', pants: '#232a36', shoes: '#16181d' }, sofa: 1, k: 1.9, faz: 'conversa', lado: 1, par: 1.3 },
    { look: { skin: '#8d5a3b', hair: '#0f0b0a', hairStyle: 'buzz', shirt: '#2f6a4a', pants: '#2a3140', shoes: '#eceff3' }, sofa: 2, k: 2, faz: 'celular' },
  ];
  // quem passa de um lado para o outro (sempre o mesmo caminho)
  const PASSANTES = [
    { look: { skin: '#c98e66', hair: '#1a1210', hairStyle: 'ponytail', shirt: '#e86a5a', pants: '#2b2f3a', shoes: '#eceff3' }, eixo: 'x', y: 9.45, a: 3, b: 26 + DX1, v: 17, x: 8, mala: '#4a7ac8' },
    { look: { skin: '#8d5a3b', hair: '#0f0b0a', hairStyle: 'buzz', shirt: '#2f6a4a', pants: '#3b4250', shoes: '#16181d' }, eixo: 'y', x: 26.4, a: 5, b: 12.5, v: -14, y: 9, mala: '#2a2f38' },
    { look: { skin: '#f2c8a0', hair: '#6b4a2a', hairStyle: 'long', shirt: '#c4b5fd', pants: '#2a3140', shoes: '#eceff3' }, eixo: 'x', y: 15.4, a: 3.5, b: 19.5, v: 15, x: 14, mala: '#f2c14e' },
  ];
  // quem espera sentado nas longarinas (CADEIRAS): cad = a fileira, k = o assento (0 = o da ponta oeste).
  // faz: 'olha' (olha em volta), 'celular' (mexe no celular), 'cochila' (cochila e acorda), 'conversa' (em dupla)
  const SENTADOS = [
    { look: { skin: '#f2c8a0', hair: '#c98a3c', hairStyle: 'bob', shirt: '#7ee0a1', pants: '#2a3140', shoes: '#eceff3' }, cad: 0, k: 2, faz: 'celular' },
    { look: { skin: '#8d5a3b', hair: '#0f0b0a', hairStyle: 'afro', shirt: '#ff7a17', pants: '#232a36', shoes: '#16181d' }, cad: 3, k: 2, faz: 'cochila' },
    { look: { skin: '#c98e66', hair: '#2a1c16', hairStyle: 'short', shirt: '#a0c3ec', pants: '#3b4250', shoes: '#16181d' }, cad: 4, k: 1, faz: 'conversa', lado: 0, par: 0.4 },
    { look: { skin: '#e8b48a', hair: '#6b4a2a', hairStyle: 'long', shirt: '#2f9e8f', pants: '#232a36', shoes: '#16181d' }, cad: 4, k: 2, faz: 'conversa', lado: 1, par: 0.4 },
    { look: { skin: '#6b4430', hair: '#0f0b0a', hairStyle: 'buzz', shirt: '#c8262e', pants: '#2a2f38', shoes: '#eceff3' }, cad: 1, k: 4, faz: 'olha' },
    { look: { skin: '#f0c49a', hair: '#3a2a1c', hairStyle: 'ponytail', shirt: '#4a7ac8', pants: '#2a3140', shoes: '#16181d' }, cad: 2, k: 1, faz: 'celular' },
  ];
  // o meio do assento k de uma fileira de CADEIRAS (o assento vai de y0 + 6 a y0 + 14; o encosto fica ao norte)
  const assento = (c, k) => { const [tx, ty] = CADEIRAS[c]; return [(tx + k) * T + 8, ty * T + 9]; };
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
  // quem espera no balcão do café e da lanchonete (visuais próprios: não repetem os da fila)
  const CLIENTES = [
    { skin: '#e8b48a', hair: '#1a1210', hairStyle: 'long', shirt: '#ff7ab8', pants: '#2a3140', shoes: '#eceff3' },
    { skin: '#a86f4c', hair: '#3a2a1c', hairStyle: 'cap', cap: '#2a5a9a', shirt: '#eceff3', pants: '#3b4250', shoes: '#16181d' },
  ];
  const CORES_MALA = ['#e86a5a', '#2f6a4a', '#4a7ac8', '#f2c14e', '#2a2f38', '#c4b5fd', '#ff7a17', '#7d8590'];
  const ATRASADO = { skin: '#c98e66', hair: '#1a1210', hairStyle: 'short', shirt: '#2a5a9a', pants: '#1f2430', shoes: '#eceff3' };
  const LIMPEZA = { skin: '#a86f4c', hair: '#1a1210', hairStyle: 'cap', cap: '#3a6a8a', shirt: '#5d8aa8', pants: '#2f4f7e', shoes: '#16181d' };
  const MAE = { skin: '#e0ac7e', hair: '#5a3a24', hairStyle: 'long', shirt: '#2f9e8f', pants: '#2a3140', shoes: '#eceff3' };
  const CRIANCA = { skin: '#e8b48a', hair: '#5a3a24', hairStyle: 'bun', shirt: '#ffd27a', pants: '#4a7ac8', shoes: '#e86a5a' };

  // os lugares (px do chão). O guichê do meio (x 248) é o do jogador.
  const GUICHES = [{ x: 200, y: 78 }, { x: 296, y: 78 }];
  const FILA_POS = [[324, 90], [342, 90], [360, 90], [378, 90]];                         // a fila, à direita da fita
  // a fila do Portão 1: em linha reta, de frente para a porta de vidro (x = o meio da porta), um atrás do outro.
  // Quem chega entra pelo topo da fila (FILA_TOPO), sem cortar ninguém; quando o da frente embarca, a fila anda.
  const PORTAO_FX = PORTAO.x0 * T + 16;
  const ESPERA = [258, 239, 220, 201, 182].map((y) => [PORTAO_FX, y]); // (19 px: um passo, com a mala atrás, sem encostar no da frente)
  const FILA_TOPO = [PORTAO_FX, 166];
  const naEspera = (i) => ESPERA[Math.min(i, ESPERA.length - 1)];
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

  // o vapor subindo (do café, da chapa, da xícara na mesa)
  function vapor(g, sc, x, y, z, forca) {
    K.isoT(g, sc);
    const X = IX(x, y), Y = IY(x, y, z), t = st.t;
    for (let i = 0; i < 6 * forca; i++) {
      const f = ((t * 0.6 + i / (6 * forca)) % 1), a = (1 - f) * 0.55;
      g.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')';
      g.fillRect(Math.round(X + Math.sin(f * 7 + i * 1.7) * (1 + f * 2) + (i % 3) - 1), Math.round(Y - f * 16), 1, 1);
    }
    return null;
  }
  // a xícara numa mesinha (de quem está sentado com um café), com o vapor
  let GAME = null;
  const mesaTemCafe = (i) => (V.cafeMesas || []).includes(i) || (st.cafe && GAME && GAME.player.sitting && GAME.player.sitting.id && GAME.player.sitting.id.indexOf('CADEIRA-' + i) === 0);
  function xicara(g, sc, i) {
    if (!mesaTemCafe(i)) return null;
    const [tx, ty] = MESAS[i], x = tx * T + 8, y = ty * T + 9;
    K.isoT(g, sc);
    K.box(g, x - 1.5, y - 1.5, x + 1.5, y + 1.5, 12, 15, { s: '#f4f1ea', e: '#d6d0c5', t: '#6a4428' });
    K.line(g, [x + 1.5, y + 0.5, 14], [x + 2.5, y + 0.5, 13.5], '#d6d0c5');
    vapor(g, sc, x, y, 16, 0.7);
    return null;
  }
  // alguém do saguão que anda por uma lista de pontos (px do chão), com a mala de rodinhas atrás
  const V = { gente: [], fila: [], guiche: [null, null], espera: [], embarcando: false, tEmb: 0, tNovo: 0, nVis: 0, atrasado: null, limpeza: null, mae: null, passantes: [], vivos: [] };
  function pessoa(sc, look, x, y, dir, corMala) {
    const a = new DL.Actor(look, x, y, dir);
    sc.drawables.push(a);
    // olha: parado (na fila, no guichê, no portão), de vez em quando vira a cabeça para os lados e volta
    const p = { a, rota: [], v: 22, fim: null, mala: null, ux: 1, uy: 0, some: false, olha: true, dir0: dir, prox: 2 + Math.random() * 5, ev: 0 };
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
        if (!p.rota.length) { a.moving = false; const f = p.fim; p.fim = null; if (f) f(p); p.dir0 = a.dir; p.ev = 0; p.prox = 2 + Math.random() * 4; }
      } else { a.x += p.ux * s; a.y += p.uy * s; a.dist += s; a.moving = true; }
    } else {
      a.moving = false;
      // parado: olha para um lado, depois volta para onde estava virado
      if (p.olha && !p.corre) {
        if (p.ev > 0) { p.ev -= dt; if (p.ev <= 0) a.dir = p.dir0; }
        else if ((p.prox -= dt) <= 0) { const op = OLHA[p.dir0] || OLHA.down; a.dir = op[(Math.random() * op.length) | 0]; p.ev = 0.9 + Math.random() * 1.3; p.prox = 3 + Math.random() * 6; }
      }
    }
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
  // o caminho da porta da entrada até o fim da fila: pelo corredor da sala de lazer (entre as mesinhas),
  // pela passagem larga e pela sala do check-in, sem atravessar nada
  const PORTA_EM = { portao: PORTA_X.portao + 16 };
  const NA_ENTRADA = { x: VX2, y: (LZ.porta[0] + LZ.porta[1]) / 2 };                    // o meio da porta automática
  const DA_ENTRADA = [[NA_ENTRADA.x + 16, NA_ENTRADA.y], [NA_ENTRADA.x - 24, NA_ENTRADA.y], [VX + 6, NA_ENTRADA.y], [440, 152], [400, 152], [400, 90]];
  const CALC_X = (CALCADA.x0 + 1) * T + 4, CALC_Y = [CALCADA.y0 * T + 8, CALCADA.y1 * T - 10]; // as pontas da calçada
  // do guichê até o Portão 1 (dá a volta na fita, pelo lado mais perto)
  // (desce pelo corredor a oeste da fila do portão e entra nela pelo topo, sem passar por quem já está na fila)
  const caminhoPortao = (gx, alvo) => { const lado = gx < 250 ? 168 : 316; return [[gx, 84], [lado, 84], [lado, 124], [384, 124], [384, FILA_TOPO[1]], FILA_TOPO, alvo]; };
  const OLHA = { down: ['left', 'right'], up: ['left', 'right'], left: ['up', 'down'], right: ['up', 'down'] };

  function chegaGente(sc, x, y) {
    // chega pela calçada , entra pela porta automática e vai para o fim da fila
    if (x == null) { x = CALC_X; y = CALC_Y[Math.random() < 0.5 ? 0 : 1]; }
    const p = pessoa(sc, visual(), x, y, 'left', corMala());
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
    const gq = V.guiche[k];
    if (V.espera.length >= ESPERA.length - 1) { gq.t = 3; return; } // a fila do portão está cheia: espera mais um pouco no guichê (fica uma vaga para o atrasado)
    const p = gq.p;
    V.guiche[k] = null;
    p.a.pose = null; p.olha = true;
    V.espera.push(p);
    vai(p, caminhoPortao(GUICHES[k].x, naEspera(V.espera.length - 1)), 22, (q) => { q.a.dir = 'down'; });
  }
  // a fila do portão anda: cada um vai para a vaga da sua posição (quem ainda está chegando só troca o destino)
  function andaEspera() { V.espera.forEach((q, i) => { if (!q.embarca) destino(q, naEspera(i)); }); }
  // o embarque (depois do aviso): um por vez, o primeiro da fila passa pela porta do Portão 1 e some; a fila anda
  function embarcaUm(sc) {
    const p = V.espera[0];
    if (!p || p.rota.length || p.embarca) return;
    p.embarca = true;
    V.espera.shift();
    andaEspera();
    vai(p, [[PORTA_EM.portao, DENTRO_Y], [PORTA_EM.portao, FORA_Y]], 22, (q) => tira(sc, q));
  }
  function correAtrasado(sc) {
    // entra correndo com a mala pulando e vai direto ao portão (e embarca, se o embarque já começou)
    const p = pessoa(sc, ATRASADO, CALC_X, CALC_Y[1], 'up', '#e86a5a');
    p.corre = true;
    V.atrasado = p;
    const caminho = [[NA_ENTRADA.x + 16, NA_ENTRADA.y + 4], [NA_ENTRADA.x - 24, NA_ENTRADA.y + 4], [VX + 6, 170], [440, 172]];
    if (V.embarcando) {
      // o embarque já começou: passa correndo pelo lado leste da fila e entra direto pela porta
      p.embarca = true;
      vai(p, caminho.concat([[426, 176], [426, DENTRO_Y - 6], [PORTA_EM.portao, DENTRO_Y], [PORTA_EM.portao, FORA_Y]]), 66, (q) => tira(sc, q));
    } else {
      // ainda dá tempo: entra no fim da fila do portão, ofegante
      V.espera.push(p);
      vai(p, caminho.concat([FILA_TOPO, naEspera(V.espera.length - 1)]), 66, (q) => { q.corre = false; q.a.dir = 'down'; });
    }
  }

  /* ---- micro-animações de quem fica parado (sentado ou atrás do balcão) ---- */
  // faz: 'olha' · 'celular' · 'cochila' · 'conversa' (par = o relógio da dupla, lado = 0 / 1) · 'cafe' (gole) · 'trabalha'
  function vivo(a, faz, o) {
    a.vivo = Object.assign({ faz, sit: !!a.pose, dir0: a.dir, z0: a.z, prox: 1.5 + Math.random() * 5, ev: 0, fase: Math.random() * 10 }, o || {});
    V.vivos.push(a);
    return a;
  }
  function vivoPasso(a, dt, t) {
    const v = a.vivo, P = v.sit ? { T: 'sitT', R: 'sitR', L: 'sitL', A: 'sitA', B: 'sitB' } : { T: 'talk', R: null, L: null, A: null, B: null };
    a.tick(dt);
    const c = (t + v.fase) % 1e4;
    switch (v.faz) {
      case 'cochila': {
        // olhos fechados e a cabeça caindo devagar; de vez em quando acorda num susto, olha em volta e volta a cochilar
        const k = c % 15;
        if (k < 1.6) { a.blinkT = 0; a.pose = k < 0.8 ? P.L : P.R; a.z = v.z0; }
        else { a.blinkT = 1; a.pose = P.R; a.z = v.z0 - (k % 5 > 3.8 ? 1 : 0); }
        return;
      }
      case 'conversa': {
        // a dupla fala em turnos (a boca abre e fecha); quem escuta às vezes desvia o olhar
        const fala = Math.floor((t + v.par) / 3.1) % 2 === v.lado;
        if (fala) a.pose = Math.floor(t * 5 + v.lado) % 2 ? P.T : P.R;
        else a.pose = c % 7 < 1.1 ? P.L : P.R;
        return;
      }
      case 'celular': {
        // digita no celular (os polegares), para, olha em volta e volta
        const k = c % 9;
        a.pose = k < 6.2 ? (Math.floor(t * 3.2 + v.fase) % 2 ? P.A : P.B) : k < 7.4 ? P.L : P.R;
        return;
      }
      case 'cafe': {
        // leva a xícara à boca a cada tanto
        const k = c % 7;
        a.pose = k < 0.9 ? P.A : k > 4 && k < 5.2 ? P.L : P.R;
        return;
      }
      case 'trabalha': {
        // anda devagar atrás do balcão, para, mexe nas coisas (perfil, braço estendido) e anda de novo
        if (v.ev > 0) {
          v.ev -= dt; a.moving = false; a.dir = v.olhar;
          a.pose = v.olhar !== 'down' && Math.floor(t * 1.7 + v.fase) % 2 ? 'reach' : null;
          if (v.ev <= 0) { v.alvo = lerp(v.xa, v.xb, Math.random()); a.pose = null; }
          return;
        }
        if (v.alvo == null) v.alvo = a.x;
        const dx = v.alvo - a.x, s = 13 * dt;
        if (Math.abs(dx) <= s) { a.x = v.alvo; a.moving = false; v.ev = 2 + Math.random() * 3; v.olhar = ['up', 'left', 'right', 'down'][(Math.random() * 4) | 0]; }
        else { a.x += Math.sign(dx) * s; a.dist += s; a.moving = true; a.dir = dx < 0 ? 'left' : 'right'; a.pose = null; }
        return;
      }
      default: {
        // 'olha': sentado, desvia o olhar; em pé, vira para um lado e volta
        if (v.ev > 0) { v.ev -= dt; if (v.ev <= 0) { a.dir = v.dir0; a.pose = P.R; } }
        else if ((v.prox -= dt) <= 0) {
          v.prox = 3 + Math.random() * 6; v.ev = 1 + Math.random() * 1.4;
          if (v.sit) a.pose = P.L; else { const op = OLHA[v.dir0] || OLHA.down; a.dir = op[(Math.random() * op.length) | 0]; }
        }
      }
    }
  }
  // sentado parado (pose 'sitR'), na altura do assento
  function sentado(sc, look, x, y, dir, z) {
    const a = new DL.Actor(look, x, y, dir);
    a.pose = 'sitR'; a.z = z;
    sc.drawables.push(a);
    return a;
  }

  function vidaInicia(game) {
    const sc = game.scene;
    Object.assign(V, { gente: [], fila: [], guiche: [null, null], espera: [], embarcando: false, tEmb: 0, tNovo: 4, nVis: 0, atrasado: null, tAtrasado: 45, limpeza: null, mae: null, passantes: [], vivos: [] });
    // as atendentes (piscam, olham em volta e falam com quem está no guichê delas)
    V.atendentes = [200, 248, 296].map((x) => { const a = new DL.Actor(ATENDENTE, x, 44, 'down'); sc.drawables.push(a); return vivo(a, 'olha'); });
    // quem espera sentado nas longarinas: no meio do assento, na altura dele (z), virado para a frente da cadeira
    for (const p of SENTADOS) { const [x, y] = assento(p.cad, p.k); vivo(sentado(sc, p.look, x, y, 'down', 7), p.faz, { lado: p.lado, par: p.par }); }
    // quem passa de um lado para o outro
    for (const q of PASSANTES) {
      const a = new DL.Actor(q.look, q.x * T, q.y * T, 'down');
      a.moving = true; sc.drawables.push(a);
      const m = itemMala(a, q.mala, 0, 0); sc.drawables.push(m);
      V.passantes.push({ a, q, v: q.v, m });
    }
    // a sala de lazer: a barista e o chapeiro atrás dos balcões, quem toma café nas mesinhas, quem olha os aviões do sofá
    V.barista = new DL.Actor(BARISTA, OX + 552, 50, 'down'); sc.drawables.push(V.barista); vivo(V.barista, 'trabalha', { xa: OX + 516, xb: OX + 588 });
    V.chapeiro = new DL.Actor(CHAPEIRO, OX + 668, 50, 'down'); sc.drawables.push(V.chapeiro); vivo(V.chapeiro, 'trabalha', { xa: OX + 656, xb: OX + 736 });
    // a vendedora da Trivento Shop, atrás do balcão
    if (SHOP) { const b = SHOP.BALCAO, y = b.y0 - 10; V.vendedora = new DL.Actor(VENDEDORA, (b.x0 + b.x1) / 2, y, 'down'); sc.drawables.push(V.vendedora); vivo(V.vendedora, 'trabalha', { xa: b.x0 + 8, xb: b.x1 - 8 }); }
    V.cafeMesas = [];
    for (const p of NO_CAFE) {
      const [tx, ty] = MESAS[p.mesa], x = (tx + (p.face === 'L' ? -1 : 1)) * T + 8, y = ty * T + 8, dir = p.face === 'L' ? 'right' : 'left';
      // (mesma altura do jogador sentado nessas cadeiras: game.sit usa z = 8)
      vivo(sentado(sc, p.look, x, y, dir, 8), p.faz, { lado: p.lado, par: p.par });
      V.cafeMesas.push(p.mesa);
      const cad = game.world.byId['CADEIRA-' + p.mesa + p.face]; if (cad) cad.ocupada = true;
    }
    // no sofá: no meio da almofada (SOFAS[s] + 10 + 14·k), afundado nela, virado para a vidraça (o pátio)
    for (const p of NO_SOFA) { const [sx, sy] = SOFAS[p.sofa]; vivo(sentado(sc, p.look, sx + 10 + 14 * p.k, sy + 8, 'down', 6), p.faz, { lado: p.lado, par: p.par }); }
    { const a = new DL.Actor(CLIENTES[0], OX + 528, 88, 'up'); sc.drawables.push(a); vivo(a, 'olha'); }   // esperando o café
    { const a = new DL.Actor(CLIENTES[1], OX + 716, 88, 'up'); sc.drawables.push(a); vivo(a, 'olha'); }   // pedindo um lanche
    // a fila: dois nos guichês (com a mala do lado), três esperando
    GUICHES.forEach((g, k) => { const p = pessoa(sc, visual(), g.x, g.y, 'up', corMala()); V.guiche[k] = { p, t: 4 + k * 5, pronto: true }; });
    for (let i = 0; i < 3; i++) { const p = pessoa(sc, visual(), FILA_POS[i][0], FILA_POS[i][1], 'left', corMala()); V.fila.push(p); }
    // a fila do portão já começou: três em linha, de frente para a porta
    for (let i = 0; i < 3; i++) { const p = pessoa(sc, visual(), ESPERA[i][0], ESPERA[i][1], 'down', corMala()); V.espera.push(p); }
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
      c.a.noShadow = true; c.olha = false;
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
    if (V.tNovo <= 0 && V.fila.length < 3 && V.gente.length < 16) { chegaGente(sc); V.tNovo = 12 + Math.random() * 8; }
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
    // quem está parado (sentados, atendentes, balconistas): micro-animações
    for (const a of V.vivos) vivoPasso(a, dt, st.t);
    // no guichê: a atendente e o passageiro conversam em turnos (o passageiro de frente para ela)
    V.guiche.forEach((gq, k) => {
      const at = V.atendentes[k === 0 ? 0 : 2], ok = gq && gq.pronto && !gq.p.a.moving;
      at.vivo.faz = ok ? 'conversa' : 'olha'; at.vivo.par = k * 1.7; at.vivo.lado = 0;
      if (gq) gq.p.olha = !ok;
      if (!ok) { if (at.pose) { at.pose = null; at.dir = 'down'; } if (gq) gq.p.a.pose = null; return; }
      gq.p.a.dir = 'up';
      at.dir = 'down';
      const pa = gq.p.a, fala = Math.floor((st.t + k * 1.7) / 3.1) % 2 === 1;
      pa.pose = fala && Math.floor(st.t * 5) % 2 ? 'talk' : null;
    });
    // as portas abrem quando alguém passa por elas
    const perto = (x) => V.gente.some((p) => Math.abs(p.a.x - x) < 18 && p.a.y > VY - 26 && p.a.y < FORA_Y + 4);
    const w = game.world.byId, pl = game.player;
    const naPorta = (a) => Math.abs(a.x - NA_ENTRADA.x) < 26 && Math.abs(a.y - NA_ENTRADA.y) < 24;
    w.ENTRADA.open = clamp(w.ENTRADA.open + (V.gente.some((p) => naPorta(p.a)) || naPorta(pl) ? 3 : -2) * dt, 0, 1);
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
      ...Object.fromEntries(COM_PLACA.map((p) => ['portao' + p.numero, DL.AeroPortoes.sprites(p, { VY, HV, ALU })])),
      // a sala de lazer
      paredeN2: DL.AeroLazer.paredeN(LZ, HP), vidroL2: fazVidracaL2(),
      marquise: DL.AeroLazer.marquise(VX2, LZ.porta[0], LZ.porta[1], 'teto'), marquiseP: DL.AeroLazer.marquise(VX2, LZ.porta[0], LZ.porta[1], 'pilares'),
      jard0: DL.AeroLazer.jardineira(VX + 2, VX + 14, 80, LZ.passa[0] - 2, 3), jard1: DL.AeroLazer.jardineira(VX + 2, VX + 14, LZ.passa[1] + 2, VY - 2, 9),
      cafeFundo: DL.AeroLojas.cafeFundo(OX + 496, OX + 608, 34), cafeFrente: DL.AeroLojas.cafeFrente(OX + 496, OX + 608, 58),
      lanchFundo: DL.AeroLazer.lanchFundo(OX + 640, OX + 752, 34), lanchFrente: DL.AeroLazer.lanchFrente(OX + 640, OX + 752, 58),
      mesinha: DL.AeroLazer.mesaCentro(OX + 554, 234, OX + 578, 246), lixo2: fazLixeira(39 + DX1, 5),
    };
    if (SHOP) {
      const p = DL.AeroShop.pecas(LOJA, HP);
      Object.assign(PR, { shopParede: p.parede, shopPrat: p.prateleira, shopSom: p.cantoSom, shopVitrine: p.vitrine, shopBalcao: p.balcao });
    }
    MESAS.forEach(([tx, ty], i) => {
      PR['mesa' + i] = DL.AeroLojas.mesaCafe(tx * T + 8, ty * T + 8);
      PR['cadL' + i] = DL.AeroLojas.cadeiraCafe((tx - 1) * T + 8, ty * T + 8, 'L');
      PR['cadO' + i] = DL.AeroLojas.cadeiraCafe((tx + 1) * T + 8, ty * T + 8, 'O');
    });
    SOFAS.forEach(([x, y], i) => (PR['sofa' + i] = DL.AeroLazer.sofa(x, y, 3, ['#2f9e8f', '#d8a048', '#2f6a8a', '#8a4a6a'][i])));
    PLANTAS_L.forEach(([tx, ty], i) => (PR['plantaL' + i] = fazPlanta(tx, ty, i * 11 + 5)));
    CADEIRAS.forEach(([tx, ty, n], i) => (PR['cad' + i] = fazCadeiras(tx, ty, n)));
    PLANTAS.forEach(([tx, ty], i) => (PR['planta' + i] = fazPlanta(tx, ty, i * 7 + 3)));
    return PR;
  }

  /* ------------------------------------------------------------------ */
  /* As unidades da Trivento Educação (o painel de passagens: aeroporto-passagens.js) */
  /* Uma unidade aparece acesa, com voo, quando está liberada (DL.Progresso) E tem "voo" aqui. Para abrir  */
  /* outra no futuro: dê a ela um voo (e logo, se tiver) e libere-a no progresso. O painel se monta sozinho. */
  /* ------------------------------------------------------------------ */
  const UNIDADES = [
    // lon/lat: onde fica no mapa do Brasil (sem lon/lat, vira o terreno misterioso com "?" no meio do Brasil); regiao: a miniatura (aeroporto-mapa.js)
    { id: 'canaa', cidade: 'Canaã dos Carajás', uf: 'PA', estado: 'Pará', nome: 'Faculdade Serra Dourada', ativa: true, logo: 'serra-dourada', lon: -49.88, lat: -6.5, regiao: 'carajas',
      voo: { numero: NUMERO_VOO, portao: '1', partida: '17:10', embarque: '16:50', duracao: '1h05' } },
    { id: 'altamira', cidade: 'Altamira', uf: 'PA', estado: 'Pará', nome: 'Faculdade Serra Dourada', lon: -52.21, lat: -3.2, regiao: 'xingu' },
    { id: 'lorena', cidade: 'Lorena', uf: 'SP', estado: 'São Paulo', nome: 'Faculdade Serra Dourada', lon: -45.12, lat: -22.73, regiao: 'mantiqueira' },
    Object.assign({ id: 'u4', estado: 'local a definir', regiao: 'misterio' }, UNIDADE_4), // placeholder: veja UNIDADE_4 no começo do arquivo
  ];
  // a primeira vez que o jogador chega perto de um portão "em breve", ele fala sozinho (uma vez só, guardado no navegador)
  const chaveVisto = (p) => 'trivento-portao-visto-' + p.id;
  function primeiraVisita(game) {
    if (st.fase !== 'jogo' || !game.player) return;
    for (const p of EM_BREVE) {
      if (st.visto && st.visto[p.id]) continue;
      const pl = game.player, dx = pl.x - (p.pos.porta * T + 16), dy = pl.y - (VY - 24);
      if (Math.hypot(dx, dy) > 46) continue;
      st.visto = st.visto || {};
      st.visto[p.id] = true;
      let ja = false;
      try { ja = localStorage.getItem(chaveVisto(p)) === '1'; localStorage.setItem(chaveVisto(p), '1'); } catch (e) { /* sem armazenamento: fala nesta visita */ }
      if (!ja && p.fala) st.falaJog = { texto: p.fala, ate: st.t + 3.4 };
    }
  }
  // o nome de quem viaja (o perfil do jogador), para o cartão de embarque
  function passageiro() {
    const p = DL.Perfil && DL.Perfil.atual ? DL.Perfil.atual() : null;
    return (p && (p.nome || p.apelido)) || 'Passageiro(a)';
  }

  /* ------------------------------------------------------------------ */
  /* Estado, missão e o check-in                                         */
  /* ------------------------------------------------------------------ */
  const st = { t: 0, fase: 'jogo', passagem: false, checkin: false, tc: 0, assento: null, cafe: false, pedido: null, fala: null };
  // quem atende fala num balão (DL.Baloes)
  function diz(ator, texto, dur) { st.fala = { ator, texto, ate: st.t + (dur || 3) }; }

  /* A CAFETERIA (o cardápio é de aeroporto-cafe.js): pediu → a barista prepara → o pedido vai para a mão →
     uns goles (ou mordidas) → acabou. st.pedido = { item, fase: 'prepara' | 'segura' | 'usa', t, k, resta }.
     Sentado numa mesinha, a bebida fica na mesa (xicara) e os goles esperam ele levantar. */
  const CAFE_T = { prepara: 1.6, antes: 0.6, gole: 0.8, entre: 0.4, goles: 3 };
  const FIM_PEDIDO = { cafezinho: 'Hum, que cafezinho bom!', cappuccino: 'Que cappuccino cremoso!', paoqueijo: 'Pão de queijo mineiro é outro nível!', suco: 'Suco geladinho, que delícia!' };
  function pedeNoCafe(game, it) {
    st.pedido = { item: it, fase: 'prepara', t: 0, k: 0, resta: CAFE_T.goles };
    st.cafe = false;
    game.player.dir = 'up';
    game.toast('Você pediu ' + it.artigo + ' ' + it.nome.toLowerCase() + '!', 'ok');
    diz(V.barista, 'Saindo ' + it.artigo + ' ' + it.nome.toLowerCase() + '!', CAFE_T.prepara);
  }
  function pedidoPasso(game, dt) {
    const P = st.pedido, pl = game.player;
    if (!P) return;
    P.t += dt;
    if (P.fase === 'prepara') {
      if (P.t >= CAFE_T.prepara) {
        P.fase = 'segura'; P.t = CAFE_T.entre - CAFE_T.antes; st.cafe = P.item.tipo === 'bebe';
        diz(V.barista, 'Prontinho! Bom proveito.', 2.4);
        // (vira de frente para a câmera com o pedido, para os goles aparecerem; de costas o copo some atrás da cabeça)
        if (!pl.sitting && !pl.moving && pl.dir === 'up') pl.dir = 'down';
        if (DL.sfx) DL.sfx.blip();
      }
      return;
    }
    if (pl.sitting) { P.t = Math.min(P.t, CAFE_T.entre); return; } // (na mesa: espera levantar)
    if (P.fase === 'segura' && P.t >= CAFE_T.entre) { P.fase = 'usa'; P.t = 0; P.k = 0; }
    if (P.fase === 'usa') {
      P.k = P.t / CAFE_T.gole;
      const meio = P.k > 0.35 && P.k < 0.8;
      if (!pl.anim) pl.pose = meio ? (Math.floor(P.t * 9) % 2 ? 'talk' : null) : null;
      if (P.k >= 0.55 && !P.som) { P.som = true; if (DL.sfx) (P.item.tipo === 'come' ? DL.sfx.crunch() : DL.sfx.water()); }
      if (P.k >= 1) {
        P.resta--; P.som = false; P.fase = 'segura'; P.t = 0; P.k = 0;
        if (!pl.anim) pl.pose = null;
        if (P.resta <= 0) { st.pedido = null; st.cafe = false; game.toast(FIM_PEDIDO[P.item.id] || 'Que delícia!', 'ok'); }
      }
    }
  }
  const LANCHES = ['Saindo uma coxinha quentinha!', 'Pão de queijo fresquinho, acabou de sair do forno!', 'Hoje o suco de cupuaçu está uma delícia.', 'Um pastel de queijo? É para a viagem!'];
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
    st.checkin = true; missao();
    game.locked = true;
    DL.Passagens.abre({
      unidades: UNIDADES, voo: 'Voo ' + NUMERO_VOO,
      liberadas: () => (DL.Progresso ? DL.Progresso.liberadas() : ['canaa']),
      hora: () => hora(PAINEL.min),
      passageiro, jaComprou: st.passagem, assento: st.assento,
      aoComprar: (d) => compra(d),
      aoFechar: () => fechaPainel(game),
    });
  }
  function compra(d) {
    st.passagem = true; st.assento = d.assento;
    DL.Viagem.assento = d.assento;
    missao();
    if (DL.Progresso) DL.Progresso.libera(d.unidade);
    if (DL.Objetivos) DL.Objetivos.comprouPassagem(d.assento);
    // o painel de partidas: Canaã dos Carajás vira de CHECK-IN para EMBARQUE (verde)
    if (PAINEL.status) { PAINEL.status.cor = COR.verde; escreve(PAINEL.status, 'EMBARQUE', 0.2); PAINEL.suja = true; }
  }
  function fechaPainel(game) {
    game.locked = false;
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
  // (encurtada para metade, era 3,6 s: ele já está do lado da porta ao apertar E, então chega e passa no passo
  //  normal; a câmera aproxima mais depressa; a porta fecha e corta)
  const CENA = { abre: [0.1, 0.5], ate: [0, 0.6], entra: [0.6, 1.3], fecha: [1.35, 1.6], fim: 1.8, zoom: 0.7 };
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
    pl.alpha = 1 - smooth(E.entra[0] + 0.25, E.entra[1], t);
    if (t > E.entra[1]) pl.hidden = true;
    // a câmera, de perto (2×), vai até a porta
    sc.S = (sc.autoS || 1) * 2;
    const k = easeIO(span(t, 0, E.zoom));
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
    spawn: [CALCADA.x0 + 1, 9],
    spawnDir: 'left',
    rooms: [],
    camera: { tilesWide: 26, minTilesHigh: 11, noBase: true, pixelH: 360, minS: 1 },

    enter(game) {
      const sc = game.scene, w = game.world;
      prepara();
      GAME = game;
      Object.assign(st, { t: 0, fase: 'jogo', passagem: false, checkin: false, tc: 0, assento: null, pretoSai: 0, avisoEm: null, avisoAte: null, falaEm: null, cafe: false, pedido: null, fala: null });
      // a passagem já comprada continua valendo (recarregou a página antes de chegar à faculdade)
      const guardada = DL.Objetivos && DL.Objetivos.passagem();
      if (guardada) { st.checkin = st.passagem = true; st.assento = DL.Viagem.assento = guardada.assento; }
      pintaChao(sc.floor);
      sc.camFree = false;
      sc.background = (g) => {
        // fora das salas: o céu da tarde
        const cw = sc.canvas.width, ch = sc.canvas.height, gr = g.createLinearGradient(0, 0, 0, ch);
        gr.addColorStop(0, '#3a1e48'); gr.addColorStop(0.5, '#a8323e'); gr.addColorStop(1, '#f07a2a');
        g.fillStyle = gr; g.fillRect(0, 0, cw, ch);
      };
      w.byId.BALCAO.ix = 248; w.byId.BALCAO.iy = 70;
      w.byId.TOTEM.ix = 6 * T + 8; w.byId.TOTEM.iy = 7 * T + 16;
      w.byId.PORTAO.ix = PORTA_EM.portao; w.byId.PORTAO.iy = VY - 8;
      // os portões "em breve": de onde se aperta E (a fita e a porta pela frente da fita; o balcão pela frente dele)
      for (const p of EM_BREVE) {
        const n = p.numero, PXp = p.pos.porta * T, pe = (id, x, y) => { const it = w.byId[id]; if (it) { it.ix = x; it.iy = y; it.useDist = 22; } };
        pe('PORTAO-' + n, PXp + 16, VY - 26); pe('PORTAO-' + n + '-FITA', PXp + 16, VY - 26);
        pe('PORTAO-' + n + '-BALCAO', p.pos.balcao * T + 16, 16 * T + 22);
      }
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
      // (save antigo: as salas ficaram mais largas; se a posição guardada caiu dentro de um móvel ou parede,
      //  o jogador volta para logo depois da porta da entrada)
      if (game._restoringSave && sc.hits && sc.hits(pl.x, pl.y)) { pl.x = (LAZER.x1 - 4) * T + 4; pl.y = 10 * T + 1; pl.dir = 'left'; }
      sc.cam.x = pl.x; sc.cam.y = pl.y;
    },

    update(game, dt) {
      st.t += dt;
      viraPainel(dt);
      vidaPasso(game, dt);
      // o café pedido fica pronto em 2 s
      pedidoPasso(game, dt);
      if (st.avisoEm != null && st.t >= st.avisoEm) { st.avisoEm = Infinity; tocaAviso(); }
      if (st.falaEm != null && st.t >= st.falaEm) { st.falaEm = null; fala(AVISO); }
      if (st.avisoAte != null && st.t >= st.avisoAte) { st.avisoAte = null; avisoNaTela(false); }
      if (st.fase === 'embarque') cena(game, dt);
      primeiraVisita(game);
    },

    key(game, ev) {
      if (DL.Passagens && DL.Passagens.aberto()) return DL.Passagens.tecla(ev);
      if (DL.AeroPortoes && DL.AeroPortoes.cartaoAberto()) return true; // (o cartão trata o Esc)
      if (DL.AeroCafe && DL.AeroCafe.aberto()) return true; // (o cardápio trata as teclas)
      if (DL.AeroShop && DL.AeroShop.aberto()) return true; // (a loja trata as teclas)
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
      if (e.id === 'TOTEM') return st.passagem ? 'Totem · ver a passagem' : 'Totem · escolher o destino';
      if (e.id === 'PORTAO') return st.passagem ? 'Embarcar · Portão 1' : 'Portão 1 · compre a passagem no check-in';
      if (e.kind === 'ap-portao') return 'Portão ' + e.portao.numero + ' – ' + e.portao.faculdade.replace(/^Faculdade /, '') + ' · ' + e.portao.cidade;
      if (e.id === 'SHOP') return 'Trivento Shop · comprar com XP';
      if (e.id === 'SHOP-VITRINE') return 'Trivento Shop · ver os papéis de parede';
      if (e.id === 'CAFE') return st.pedido ? (st.pedido.fase === 'prepara' ? 'Café · o seu pedido está saindo' : null) : 'Pedir no café';
      if (e.id === 'LANCH') return 'Lanchonete · pedir um lanche';
      if (e.id && e.id.indexOf('SOFA-') === 0) return 'Olhar os aviões pela vidraça';
      if (e.kind === 'ap-cadeira') { const sentado = game.player.sitting; return sentado === e ? 'Levantar' : e.ocupada ? null : st.cafe ? 'Sentar e tomar o café' : 'Sentar'; }
      return null;
    },
    use(game, e) {
      if (e.id === 'BALCAO' || e.id === 'TOTEM') return abrePainel(game);
      if (e.kind === 'ap-portao') return DL.AeroPortoes.abreCartao(game, e.portao); // (só vitrine da unidade: sem XP)
      if (e.id === 'SHOP' || e.id === 'SHOP-VITRINE') {
        if (!DL.AeroShop) return;
        const C = DL.Carteira, novo = C && !Object.keys(C.compras()).length;
        diz(V.vendedora, novo ? 'Bem-vindo à Trivento Shop! Aqui você paga com XP.' : 'Oi de novo! Dá uma olhada nas novidades.', 3.5);
        DL.AeroShop.abre(game, { aoComprar: (f) => diz(V.vendedora, 'Ótima escolha! "' + f.nome + '" já está no seu celular.', 3.5) });
        return;
      }
      if (e.id === 'CAFE') {
        if (st.pedido) return game.toast('Já está saindo! Só um instante.');
        if (!DL.AeroCafe) return;
        diz(V.barista, DL.AeroCafe.BOAS_VINDAS, 4);
        DL.AeroCafe.abre(game, (it) => pedeNoCafe(game, it));
        return;
      }
      if (e.id === 'LANCH') { diz(V.chapeiro, LANCHES[Math.floor(st.t) % LANCHES.length], 3); return; }
      if (e.id && e.id.indexOf('SOFA-') === 0) { game.player.dir = 'down'; return game.toast('Lá fora: o avião da Trivento Educação espera no Portão 1. Lá no fundo, os aviões pousam e decolam na pista.'); }
      if (e.kind === 'ap-cadeira') {
        if (game.player.sitting === e) return game.stand();
        if (e.ocupada) return;
        game.sit(e);
        if (st.cafe) game.toast('Hum, que cheirinho de café! Bom para começar a viagem.');
        return;
      }
      if (e.id === 'PORTAO') {
        if (!st.passagem) return game.toast('Primeiro compre a passagem no check-in da Trivento Educação.');
        embarca(game);
      }
    },

    overlay(g, sc) {
      // o balão de fala de quem está atendendo
      if (st.fala && st.t < st.fala.ate && st.fala.ator && DL.Baloes) DL.Baloes.dizer('ap-fala', sc, st.fala.ator, st.fala.texto, { alto: 34, prioridade: 2 });
      // o que o jogador pensa alto (a primeira visita a um portão "em breve")
      if (st.falaJog && st.t < st.falaJog.ate && GAME && GAME.player && DL.Baloes) DL.Baloes.dizer('ap-jog', sc, GAME.player, st.falaJog.texto, { alto: 34, prioridade: 3 });
      // a laje da marquise com o letreiro AEROPORTO: bem acima da cabeça de todos, sempre por cima
      if (PR.marquise) { g.save(); K.isoT(g, sc); g.drawImage(PR.marquise.c, PR.marquise.X0, PR.marquise.Y0); g.restore(); }
      // o pedido do café na mão do jogador (por cima, como o lanche da rua)
      if (st.pedido && st.pedido.fase !== 'prepara' && GAME && DL.AeroCafe) { g.save(); DL.AeroCafe.naMao(g, sc, GAME.player, st.pedido); g.restore(); }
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
      if (DL.Passagens && DL.Passagens.aberto()) DL.Passagens.fecha();
      if (DL.AeroPortoes) DL.AeroPortoes.fechaCartao();
      if (DL.AeroCafe) DL.AeroCafe.fecha();
      if (DL.AeroShop) DL.AeroShop.fecha();
      if (st.pedido && game.player && !game.player.anim) game.player.pose = null;
      st.pedido = null; st.cafe = false;
      if (missaoAntes != null) { $('mission').querySelector('p').textContent = missaoAntes; $('missionSteps').innerHTML = ''; }
      if (game.player.sitting) game.stand();
      game.scene.background = null;
      game.scene.S = game.scene.autoS || game.scene.S;
      V.gente = []; V.passantes = [];
      GAME = null;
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
  // vivo(g, s, X, Y, t): as pás dos motores girando por cima do sprite do avião
  DL.Aeroporto = { st, ROWS, SALAO, LAZER, CALCADA, PORTA_L, LOJA, AV, ROSA, ROSA_ESC, ROSA_CLARO, NUMERO_VOO, isoSpr, plana, logo, luz, poe, forro, VY, VX, VX2, LZ, fazAviao, fazSombraAviao, fazTrator, fazCone, fazGerador, vivo: (g, s, X, Y, t) => DL.AviaoModelo.vivo(g, s, X, Y, t), UNIDADES, hora: () => hora(PAINEL.min) };
})();
