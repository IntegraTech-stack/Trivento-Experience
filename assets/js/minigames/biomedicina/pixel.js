/* Trivento Experience — BIOMEDICINA · SISTEMA DE PIXEL ART (rodada 2)

   Tudo o que é desenhado nos minigames de Biomedicina sai daqui:
     PALETA     32 cores fixas, em rampas de 3–4 tons (sombra → base → luz → brilho). Sombras puxam para o
                frio (azul/roxo), luzes para o quente (amarelo). Luz vem de cima-esquerda.
     SPRITES    definidos por DADOS (linhas de texto, 1 letra = 1 cor da paleta, '.' = vazio), com vários
                quadros de animação; o carregador põe o contorno escuro de 1 px, espelha, amplia em escala
                inteira e desenha a sombra no chão. Tudo é guardado em cache (nada é refeito a cada quadro).
     MÓVEIS     Px.movel: caixa em vista 3/4 (tampo claro, frente na cor base, lateral mais escura, contorno,
                sombra em xadrez) — a peça que monta as salas.
     BONECOS    os bonecos padrão do jogo (DL.makeSheet / DL.charFrame, os mesmos do DataLab/Experience)
                com estados: parado, anda, pega, comemora, preocupado, fala, deitado.
     EFEITOS    dither (xadrez), brilho pulsante em itens interativos, seta no chão, balão de fala, sombra.
     GALERIA    ?biomed=galeria abre uma tela que mostra paleta, sprites, bonecos e efeitos.

   A tela do minigame já é pixel art de verdade: resolução lógica baixa (180–400 px) ampliada por um número
   INTEIRO e sem suavização (molde.js, ajustar()). */
(function () {
  'use strict';
  const DL = window.DL, Bio = DL.Bio, R = Bio.R;
  const Px = (Bio.Px = {});

  /* ================================================================ PALETA (32 cores) */
  // cada letra é uma cor; as rampas vão do mais escuro para o mais claro
  const PAL = (Px.PAL = {
    k: '#141018', // contorno
    // pele
    1: '#7a4434', 2: '#c2805c', 3: '#efbf94', 4: '#ffe4c6',
    // vermelho
    q: '#5c1428', w: '#a8233a', e: '#e04a3f', r: '#ff9a78',
    // amarelo / laranja
    a: '#7c3f1c', s: '#d6812a', d: '#f6c443', f: '#fff0a6',
    // verde
    z: '#173d3a', x: '#25744c', c: '#55b552', v: '#b2e878',
    // azul / água
    t: '#1b2650', y: '#2c5aa8', u: '#4ea2e3', i: '#aee3f7',
    // roxo
    g: '#2a1748', h: '#5e2f99', j: '#9a68d8', l: '#d9bdf7',
    // cinza frio (o último é o "branco" da paleta)
    5: '#2b2f3e', 6: '#596278', 7: '#9ca6b8', 8: '#f2f4f7',
    // marrom / madeira
    m: '#4a2a1e', n: '#86512e', o: '#c08552',
  });
  // as rampas por nome (para o código): Px.R.verm[0] = sombra ... [3] = brilho
  Px.R = {
    pele: ['1', '2', '3', '4'], verm: ['q', 'w', 'e', 'r'], amar: ['a', 's', 'd', 'f'], verde: ['z', 'x', 'c', 'v'],
    azul: ['t', 'y', 'u', 'i'], roxo: ['g', 'h', 'j', 'l'], cinza: ['5', '6', '7', '8'], mad: ['m', 'n', 'o', 'o'],
  };
  for (const k in Px.R) Px.R[k] = Px.R[k].map((c) => PAL[c]);
  Px.c = (ch) => PAL[ch];
  Px.K = PAL.k; Px.BRANCO = PAL[8];

  /* ================================================================ SPRITES POR DADOS */
  // Px.def(nome, { q: [quadro1, quadro2, ...], fps, ancora: 'base' | 'centro', sombra: true })
  // cada quadro é uma lista de linhas de mesmo tamanho
  const DEFS = (Px.DEFS = {});
  const CACHE = new Map();
  Px.def = function (nome, o) {
    const q = o.q || [o.linhas];
    const w = q[0][0].length, h = q[0].length;
    for (const f of q) for (const l of f) if (l.length !== w) console.warn('[Biomedicina] sprite com linha de tamanho errado:', nome, l);
    DEFS[nome] = Object.assign({ fps: 4, ancora: 'base', sombra: true, contorno: true }, o, { q, w, h });
  };
  // o canvas de um quadro (1×), com contorno (e espelhado, se pedir)
  function canvasQuadro(nome, i, esp) {
    const ch = nome + ':' + i + (esp ? ':e' : '');
    let c = CACHE.get(ch);
    if (c) return c;
    const d = DEFS[nome], f = d.q[i % d.q.length], b = d.contorno ? 1 : 0;
    c = Bio.mk(d.w + 2 * b, d.h + 2 * b);
    const g = c.getContext('2d');
    for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
      const k = f[y][esp ? d.w - 1 - x : x];
      if (k !== '.' && PAL[k]) { g.fillStyle = PAL[k]; g.fillRect(x + b, y + b, 1, 1); }
    }
    if (b) Bio.contorno(c, PAL.k);
    CACHE.set(ch, c);
    return c;
  }
  // desenha: (x, y) = o meio da base (ancora 'base') ou o centro (ancora 'centro')
  // o: { t, quadro, esc, espelha, sombra, alpha }
  Px.draw = function (g, nome, x, y, o) {
    const d = DEFS[nome];
    if (!d) return;
    o = o || {};
    const i = o.quadro != null ? o.quadro : Math.floor((o.t || 0) * d.fps) % d.q.length;
    const c = canvasQuadro(nome, i, !!o.espelha), e = o.esc || 1;
    const w = c.width * e, h = c.height * e;
    const x0 = Math.round(x - w / 2), y0 = Math.round(d.ancora === 'base' ? y - h + e : y - h / 2);
    if ((o.sombra != null ? o.sombra : d.sombra) && d.ancora === 'base') Px.sombra(g, x, y, Math.round(d.w * e * 0.8));
    if (o.alpha != null) g.globalAlpha = o.alpha;
    g.drawImage(c, x0, y0, w, h);
    g.globalAlpha = 1;
    return [x0, y0, w, h];
  };
  Px.tam = (nome, esc) => { const d = DEFS[nome]; return d ? [(d.w + 2) * (esc || 1), (d.h + 2) * (esc || 1)] : [0, 0]; };

  /* ================================================================ SOMBRA, DITHER, BRILHO */
  // sombra no chão: elipse em xadrez escuro (sem degradê)
  Px.sombra = function (g, cx, by, w) {
    const hw = Math.max(2, Math.round(w / 2)), hh = Math.max(1, Math.round(w / 7));
    g.fillStyle = 'rgba(20,16,24,0.32)';
    for (let yy = -hh; yy <= hh; yy++) {
      const k = Math.sqrt(1 - (yy * yy) / ((hh + 0.5) * (hh + 0.5))), ww = Math.round(hw * k);
      g.fillRect(Math.round(cx - ww), Math.round(by + yy), ww * 2, 1);
    }
  };
  // preenche com um xadrez de duas cores (dithering)
  Px.dither = function (g, x, y, w, h, c1, c2) {
    R(g, x, y, w, h, c1);
    g.fillStyle = c2;
    for (let yy = 0; yy < h; yy++) for (let xx = (yy + x + y) % 2; xx < w; xx += 2) g.fillRect(x + xx, y + yy, 1, 1);
  };
  // faixa de transição em xadrez entre duas cores (o "degradê" de pixel art): metade de cima c1, de baixo c2
  Px.transicao = function (g, x, y, w, h, c1, c2) {
    const m = Math.floor(h / 2);
    R(g, x, y, w, m, c1); R(g, x, y + m, w, h - m, c2);
    g.fillStyle = c2;
    for (let xx = (x + y) % 2; xx < w; xx += 2) g.fillRect(x + xx, y + m - 1, 1, 1);
    g.fillStyle = c1;
    for (let xx = (x + y + 1) % 2; xx < w; xx += 2) g.fillRect(x + xx, y + m, 1, 1);
  };
  // contorno pulsante amarelo em volta de algo interativo (o "pode tocar aqui")
  Px.brilho = function (g, x, y, w, h, t, cor) {
    const k = (Math.sin(t * 5) + 1) / 2, c = cor || PAL.d;
    g.globalAlpha = 0.45 + 0.5 * k;
    R(g, x - 2, y - 2, w + 4, 1, c); R(g, x - 2, y + h + 1, w + 4, 1, c); R(g, x - 2, y - 2, 1, h + 4, c); R(g, x + w + 1, y - 2, 1, h + 4, c);
    // as quinas piscando mais forte
    g.globalAlpha = k;
    for (const [qx, qy] of [[x - 3, y - 3], [x + w, y - 3], [x - 3, y + h], [x + w, y + h]]) R(g, qx, qy, 3, 3, c);
    g.globalAlpha = 1;
  };
  // a SETA que aponta o próximo objetivo (pula; "forte" = maior e mais rápida, depois de muito tempo parado)
  Px.seta = function (g, x, y, t, forte) {
    const e = forte ? 2 : 1, p = Math.round(Math.abs(Math.sin(t * (forte ? 7 : 4))) * -4 * e);
    const yy = Math.round(y + p - 9 * e), xx = Math.round(x);
    const lin = ['.kkkkk.', '.kdddk.', '.kdddk.', 'kkdddkk', 'kdddddk', '.kdddk.', '..kdk..', '...k...'];
    for (let r = 0; r < lin.length; r++) for (let c = 0; c < 7; c++) { const ch = lin[r][c]; if (ch !== '.') R(g, xx + (c - 3) * e, yy + r * e, e, e, ch === 'k' ? PAL.k : r < 2 ? PAL.f : PAL.d); }
    // a marca no chão (anel achatado)
    g.globalAlpha = 0.5 + 0.3 * Math.sin(t * 5);
    const rw = 6 * e + Math.round(Math.sin(t * 5)), rh = 2 * e;
    R(g, xx - rw, y, rw * 2, 1, PAL.d); R(g, xx - rw + 2, y - rh, rw * 2 - 4, 1, PAL.d); R(g, xx - rw + 2, y + rh, rw * 2 - 4, 1, PAL.d);
    g.globalAlpha = 1;
  };
  // balão de fala com rabinho: (x, y) = a ponta do rabinho. Devolve o retângulo.
  Px.balao = function (g, texto, x, y, o) {
    o = o || {};
    const maxW = o.maxW || 130, ls = Bio.quebra(texto, maxW - 10, 1), w = Math.max(...ls.map((l) => Bio.larg(l, 1))) + 12, h = ls.length * 11 + 7;
    let bx = o.x0 != null ? Math.round(o.x0) : Math.round(x - w / 2), by = Math.round(y - h - 5);
    bx = Bio.clamp(bx, 2, Bio.W - w - 2); by = Math.max(Bio.ALT_BARRA + 2, by);
    const k = o.k == null ? 1 : o.k;
    if (k < 1) { g.globalAlpha = k; }
    R(g, bx + 1, by, w - 2, h, PAL.k); R(g, bx, by + 1, w, h - 2, PAL.k);
    R(g, bx + 1, by + 1, w - 2, h - 2, o.cor || PAL[8]);
    R(g, bx + 1, by + h - 3, w - 2, 1, 'rgba(156,166,184,0.5)');
    // o rabinho
    const rx = Bio.clamp(Math.round(x), bx + 4, bx + w - 6);
    R(g, rx - 1, by + h - 1, 5, 1, PAL.k); R(g, rx, by + h - 1, 3, 1, o.cor || PAL[8]); R(g, rx, by + h, 3, 1, PAL.k); R(g, rx + 1, by + h, 1, 1, o.cor || PAL[8]); R(g, rx + 1, by + h + 1, 1, 2, PAL.k);
    ls.forEach((l, i) => Bio.escreve(g, l, bx + w / 2, by + 4 + i * 11, o.tinta || PAL.k, { alinha: 'c' }));
    g.globalAlpha = 1;
    return [bx, by, w, h];
  };

  /* ================================================================ MÓVEIS EM VISTA 3/4 */
  // Px.movel(g, x, y, w, h, prof, rampa, o): (x, y) = canto de cima-esquerda do TAMPO; w = largura; prof = altura
  // do tampo visto de cima; h = altura da frente. rampa = 4 cores (sombra, base, luz, brilho).
  Px.movel = function (g, x, y, w, prof, h, rampa, o) {
    o = o || {};
    const [s, b, l, br] = rampa;
    if (o.sombra !== false) { g.fillStyle = 'rgba(20,16,24,0.28)'; g.fillRect(x + 2, y + prof + h, w, 3); g.fillRect(x + w, y + 3, 2, prof + h); }
    // contorno
    R(g, x - 1, y - 1, w + 2, prof + h + 2, PAL.k);
    // o tampo (luz) com a borda de brilho em cima e à esquerda
    R(g, x, y, w, prof, l); R(g, x, y, w, 1, br); R(g, x, y, 1, prof, br);
    // a quina entre o tampo e a frente
    R(g, x, y + prof, w, 1, PAL.k);
    // a frente (base) com a sombra embaixo e a lateral direita mais escura
    R(g, x, y + prof + 1, w, h - 1, b); R(g, x, y + prof + h - 2, w, 2, s); R(g, x + w - 2, y + prof + 1, 2, h - 1, s);
    if (o.portas) {
      const n = o.portas, pw = Math.floor((w - 4) / n);
      for (let i = 0; i < n; i++) { const px = x + 2 + i * pw; R(g, px, y + prof + 3, pw - 1, h - 6, PAL.k); R(g, px + 1, y + prof + 4, pw - 3, h - 8, b); R(g, px + 1, y + prof + 4, pw - 3, 1, l); R(g, px + pw - 4, y + prof + Math.round(h / 2), 1, 2, br); }
    }
    if (o.gavetas) {
      const n = o.gavetas, gh = Math.floor((h - 4) / n);
      for (let i = 0; i < n; i++) { const gy = y + prof + 2 + i * gh; R(g, x + 2, gy, w - 5, gh - 1, PAL.k); R(g, x + 3, gy + 1, w - 7, gh - 3, b); R(g, x + 3, gy + 1, w - 7, 1, l); R(g, x + Math.round(w / 2) - 2, gy + Math.round(gh / 2) - 1, 4, 1, br); }
    }
  };

  /* ================================================================ BONECOS PADRÃO DO JOGO */
  // os visuais (mesmo modelo de DL.LOOKS.player)
  Px.LOOKS = {
    get jogador() { return (DL.meuLook ? DL.meuLook() : DL.LOOKS.player); },
    enfermeira: { skin: '#c98e66', hair: '#2a1c16', hairStyle: 'bun', shirt: '#eef4f6', pants: '#3fa9a0', shoes: '#ffffff', badge: '#e04a3f', lanyard: '#3fa9a0' },
    medico: { skin: '#efbf94', hair: '#5a3a24', hairStyle: 'short', shirt: '#ffffff', pants: '#2c5aa8', shoes: '#2b2f3e', badge: '#4ea2e3', glasses: true, glassesColor: '#2b2f3e' },
    paramedico: { skin: '#a8704a', hair: '#1b1210', hairStyle: 'buzz', shirt: '#e8572e', pants: '#2b2f3e', shoes: '#2b2f3e', vest: '#ffd23a' },
    paramedica: { skin: '#efbf94', hair: '#7a3a1e', hairStyle: 'ponytail', shirt: '#e8572e', pants: '#2b2f3e', shoes: '#2b2f3e', vest: '#ffd23a' },
    pescador: { skin: '#c2805c', hair: '#2a1c16', hairStyle: 'short', shirt: '#4f8f5a', pants: '#5a6278', shoes: '#86512e', hat: 'cap', capColor: '#e0a33a', beard: '#2a1c16' },
    paciente: { skin: '#efbf94', hair: '#3a2a1e', hairStyle: 'curly', shirt: '#aee3f7', pants: '#aee3f7', shoes: '#efbf94' },
  };
  const FOLHAS = new Map(), POSE = new Map();
  function folha(L) { let f = FOLHAS.get(L); if (!f) { f = DL.makeSheet(L); FOLHAS.set(L, f); } return f; }
  function pose(L, dir, p) {
    const ch = dir + p;
    let m = POSE.get(L); if (!m) { m = new Map(); POSE.set(L, m); }
    let c = m.get(ch); if (!c) { c = DL.charFrame(L, dir, p); m.set(ch, c); }
    return c;
  }
  // o quadro do boneco num estado: 'parado' | 'anda' | 'pega' | 'comemora' | 'preocupado' | 'fala' | 'acena'
  Px.quadroBoneco = function (L, dir, estado, t) {
    dir = dir || 'down'; t = t || 0;
    if (!DL.makeSheet) return null;
    const f = folha(L)[dir];
    if (estado === 'anda') return f.walk[Math.floor(t * 8) % 4];
    if (estado === 'pega') return pose(L, dir === 'up' ? 'down' : dir, 'reach');
    if (estado === 'comemora') return pose(L, 'down', Math.floor(t * 4) % 2 ? 'danceA' : 'danceB');
    if (estado === 'acena') return pose(L, 'down', Math.floor(t * 3) % 2 ? 'wave' : 'waveB');
    if (estado === 'fala') return Math.floor(t * 6) % 2 ? pose(L, dir === 'up' ? 'down' : dir, 'talk') : f.idle;
    // parado / preocupado: pisca de vez em quando
    return (t % 3.2) > 3.05 ? f.blink : f.idle;
  };
  // desenha o boneco com os pés em (x, y). o: { dir, estado, t, esc, sombra }
  Px.boneco = function (g, L, x, y, o) {
    o = o || {};
    const q = Px.quadroBoneco(L, o.dir, o.estado, o.t);
    if (!q) return;
    const e = o.esc || 1, w = q.width * e, h = q.height * e;
    if (o.sombra !== false) Px.sombra(g, x, y, 12 * e);
    // (o pé do boneco fica na linha 29 do quadro de 31)
    const pulo = o.estado === 'comemora' ? -Math.round(Math.abs(Math.sin(o.t * 8)) * 2) * e : 0;
    g.drawImage(q, Math.round(x - w / 2), Math.round(y - 29 * e + pulo), w, h);
    // preocupado: a gotinha de suor
    if (o.estado === 'preocupado') {
      const sx = Math.round(x + 5 * e), sy = Math.round(y - 27 * e + (Math.floor(o.t * 2) % 2) * e);
      R(g, sx, sy, e, e, PAL.i); R(g, sx - e, sy + e, 3 * e, 2 * e, PAL.u); R(g, sx - e, sy + e, e, e, PAL[8]);
    }
    if (o.estado === 'comemora' && Math.floor(o.t * 4) % 2) { R(g, Math.round(x - 9 * e), Math.round(y - 30 * e), e, 3 * e, PAL.d); R(g, Math.round(x + 9 * e), Math.round(y - 28 * e), e, 3 * e, PAL.d); }
    return [Math.round(x - w / 2), Math.round(y - 29 * e), w, h];
  };
  // o boneco DEITADO (na maca): o quadro "de frente" girado. (cx, cy) = o centro; cabeça para a esquerda
  Px.deitado = function (g, L, cx, cy, o) {
    o = o || {};
    const q = (o.olhos === false) ? pose(L, 'down', 'idle') : Px.quadroBoneco(L, 'down', 'parado', o.t);
    if (!q) return;
    const e = o.esc || 1;
    g.save(); g.translate(Math.round(cx), Math.round(cy)); g.rotate(-Math.PI / 2);
    g.drawImage(q, Math.round(-q.width * e / 2), Math.round(-q.height * e / 2), q.width * e, q.height * e);
    g.restore();
  };
  // o rosto do boneco (para o retrato do guia no balão): recorte da cabeça, ampliado
  Px.rosto = function (g, L, x, y, esc, humor, t) {
    const q = Px.quadroBoneco(L, 'down', humor === 'fala' ? 'fala' : 'parado', t);
    if (!q) return;
    const e = esc || 2;
    g.drawImage(q, 3, 2, 16, 15, x, y, 16 * e, 15 * e);
    // o humor por cima: sobrancelhas / boca
    const mx = x + 8 * e, my = y + 13 * e;
    if (humor === 'feliz' || humor === 'comemora') { R(g, mx - 2 * e, my - e, 4 * e, e, '#6b2e2e'); R(g, mx - 3 * e, my - 2 * e, e, e, '#6b2e2e'); R(g, mx + 2 * e, my - 2 * e, e, e, '#6b2e2e'); }
    if (humor === 'preocupada') { R(g, x + 4 * e, y + 6 * e, 3 * e, e, PAL.k); R(g, x + 10 * e, y + 6 * e, 3 * e, e, PAL.k); R(g, mx - e, my - e, 2 * e, 2 * e, '#6b2e2e'); }
    if (humor === 'comemora') { R(g, x + 14 * e, y + e, e, 3 * e, PAL.d); R(g, x + e, y + 2 * e, e, 2 * e, PAL.d); }
  };

  /* ================================================================ SPRITES BASE (por dados) */
  // ícones das 3 cobras (rótulos dos soros: a pista visual)
  Px.def('cobra_jararaca', { sombra: false, ancora: 'centro', q: [[
    '......kkkk..',
    '.....kxccxk.',
    '....kxcvccxk',
    '....kccckcck',
    '.....kxccxk.',
    '......kxk...',
    '..kkk.kxk...',
    '.kxxxkkxk...',
    'kxsxsxxxk...',
    'kxxxxxxk....',
    '.kkkkkk.....',
  ]] });
  Px.def('cobra_cascavel', { sombra: false, ancora: 'centro', q: [[
    '.......kkk..',
    '......kossk.',
    '......ksksk.',
    '.......kssk.',
    '.......ksk..',
    '..kkk..ksk..',
    '.kosk..ksk..',
    'kfkfkkkssk..',
    'kfkfossssk..',
    '.kkkkkkkk...',
    '............',
  ], [
    '.......kkk..',
    '......kossk.',
    '......ksksk.',
    '.......kssk.',
    '.......ksk..',
    '.kkk...ksk..',
    'kosk...ksk..',
    'fkfkkkkssk..',
    'fkfkossssk..',
    '.kkkkkkkk...',
    '............',
  ]], fps: 8 });
  Px.def('cobra_coral', { sombra: false, ancora: 'centro', q: [[
    '.......kkk..',
    '......keeek.',
    '......kekek.',
    '.......keek.',
    '.......kfk..',
    '..kkk..kkk..',
    '.keekk.kek..',
    'kfkkfkkkek..',
    'keekeefkek..',
    '.kkkkkkkk...',
    '............',
  ]] });
  // o frasco de soro grande (o rótulo é desenhado por cima pelo código)
  Px.def('frasco', { q: [[
    '...kkkk...',
    '...k77k...',
    '..kk66kk..',
    '..k8887k..',
    '.k888887k.',
    'k88888887k',
    'k8iiiiii7k',
    'k8iiiiii7k',
    'k8iiiiii7k',
    'k8iiiiii7k',
    'k8iiiiii7k',
    'k8uuuuuu7k',
    'k8uuuuuu7k',
    '.k77777k7.',
    '..kkkkkk..',
  ]] });
  // a lixeira vermelha (dos mitos)
  Px.def('lixeira', { q: [[
    '..kkkkkk..',
    '.krrrrrrk.',
    'kkkkkkkkkk',
    '.keeeeeek.',
    '.kewewewk.',
    '.kewewewk.',
    '.kewewewk.',
    '.kewewewk.',
    '.kwwwwwwk.',
    '..kkkkkk..',
  ], [
    '.kkkkkk...',
    'krrrrrrk..',
    'kkkkkkkkkk',
    '.keeeeeek.',
    '.kewewewk.',
    '.kewewewk.',
    '.kewewewk.',
    '.kewewewk.',
    '.kwwwwwwk.',
    '..kkkkkk..',
  ]], fps: 0 });
  // coração que bate
  Px.def('coracao', { ancora: 'centro', sombra: false, fps: 2, q: [[
    '.kk.kk.',
    'krrkeek',
    'kreeeek',
    'keeeewk',
    '.keewk.',
    '..kwk..',
    '...k...',
  ], [
    '.......',
    '.kk.kk.',
    'kreeeek',
    'keeeewk',
    '.keewk.',
    '..kwk..',
    '...k...',
  ]] });
  // medalhas (ouro, prata, bronze)
  for (const [nome, cs] of [['medalha_ouro', 'sdf'], ['medalha_prata', '678'], ['medalha_bronze', 'ano']]) {
    const [b, l, f] = cs;
    Px.def(nome, { ancora: 'centro', sombra: false, q: [[
      'kk.....kk',
      'kek...kuk',
      '.kek.kuk.',
      '..kkkkk..',
      '.k' + l + l + f + b + b + 'k.',
      'k' + l + f + f + l + l + b + b + 'k',
      'k' + l + f + l + l + l + l + b + 'k',
      'k' + l + l + l + 'k' + l + l + b + 'k',
      'k' + b + l + l + l + l + b + b + 'k',
      '.k' + b + b + b + b + b + 'k.',
      '..kkkkk..',
    ].map((s) => s.slice(0, 9))] });
  }
  // folha caindo e passarinho voando (cutscenes)
  Px.def('folha', { ancora: 'centro', sombra: false, contorno: false, fps: 3, q: [['.cx', 'cxx', 'x..'], ['xc.', 'xxc', '..x']] });
  Px.def('passaro', { ancora: 'centro', sombra: false, contorno: false, fps: 6, q: [['k...k', '.k.k.', '..k..'], ['.....', 'kk.kk', '..k..']] });
  // a cruz vermelha (hospital)
  Px.def('cruz', { ancora: 'centro', sombra: false, q: [[
    '...kkk...',
    '...kek...',
    '...kek...',
    'kkkkekkkk',
    'keeeeeeek',
    'kkkkekkkk',
    '...kek...',
    '...kek...',
    '...kkk...',
  ]] });
  // o tubo de ensaio (sangue)
  Px.def('tubo', { q: [[
    'khhhk',
    'kjjjk',
    'k888k',
    'k8i8k',
    'kwwwk',
    'kweek',
    'kweek',
    'kwwek',
    'kwwek',
    '.kwk.',
    '..k..',
  ]] });

  /* ================================================================ PARALAXE */
  // desenha uma faixa (canvas) repetida na horizontal, deslocada por "x" (o movimento da câmera × fator)
  Px.camada = function (g, cv, x, y) {
    const w = cv.width;
    let ox = -(((Math.round(x) % w) + w) % w);
    for (; ox < Bio.W; ox += w) g.drawImage(cv, ox, y);
  };

  /* ================================================================ GALERIA (modo de teste escondido: ?biomed=galeria) */
  Px.galeria = function () {
    let t = 0, pagina = 0;
    const nomes = () => Object.keys(DEFS);
    const estados = ['parado', 'anda', 'pega', 'comemora', 'preocupado', 'fala', 'acena'];
    const botoes = [
      new Bio.Botao({ rotulo: 'Partículas', cor: PAL.c, r: () => [4, Bio.H - 22, 62, 18], acao: () => { Bio.estoura(Bio.W / 2, Bio.H / 2, [PAL.d, PAL.f, PAL[8]], 20, { forma: 'faisca' }); Bio.estoura(Bio.W / 2, Bio.H / 2, [PAL.c, PAL.v], 10, { forma: 'mais', cima: true }); } }),
      new Bio.Botao({ rotulo: 'Tremor', cor: PAL.r, r: () => [70, Bio.H - 22, 48, 18], acao: () => { Bio.tremer(0.3); Bio.hitstop(3); } }),
      new Bio.Botao({ rotulo: 'Flash', cor: PAL.f, r: () => [122, Bio.H - 22, 42, 18], acao: () => Bio.flash() }),
      new Bio.Botao({ rotulo: '+100', cor: PAL.d, r: () => [168, Bio.H - 22, 40, 18], acao: () => Bio.flutua('+100', Bio.W / 2, Bio.H / 2, PAL.d, 2) }),
      new Bio.Botao({ rotulo: 'Página', cor: PAL[8], principal: true, r: () => [Bio.W - 60, Bio.H - 22, 56, 18], acao: () => { pagina = (pagina + 1) % 2; } }),
    ];
    return {
      titulo: 'Galeria de arte · Biomedicina', botoes,
      update(dt) { t += dt; },
      draw(g) {
        Px.dither(g, 0, 0, Bio.W, Bio.H, '#2b2f3e', '#262a38');
        if (pagina === 0) {
          // a paleta
          const cs = Object.keys(PAL);
          cs.forEach((k, i) => { const x = 4 + (i % 16) * 12, y = Bio.ALT_BARRA + 4 + Math.floor(i / 16) * 12; R(g, x - 1, y - 1, 11, 11, PAL.k); R(g, x, y, 9, 9, PAL[k]); });
          // os sprites
          nomes().forEach((n, i) => {
            const x = 16 + (i % 8) * Math.floor((Bio.W - 20) / 8), y = Bio.ALT_BARRA + 64 + Math.floor(i / 8) * 40;
            Px.draw(g, n, x, y, { t, esc: 2 });
          });
          Px.seta(g, Bio.W - 30, Bio.ALT_BARRA + 30, t, Math.floor(t / 3) % 2);
          Px.brilho(g, Bio.W - 70, Bio.ALT_BARRA + 10, 20, 20, t);
        } else {
          // os bonecos em todos os estados
          const looks = ['jogador', 'enfermeira', 'medico', 'paramedico', 'pescador'];
          looks.forEach((lk, li) => estados.forEach((es, ei) => {
            const x = 16 + ei * Math.floor((Bio.W - 24) / estados.length), y = Bio.ALT_BARRA + 36 + li * 34;
            Px.boneco(g, Px.LOOKS[lk], x, y, { estado: es, t: t + li * 0.3, dir: ei === 1 ? ['down', 'right', 'up', 'left'][Math.floor(t) % 4] : 'down' });
          }));
          Px.deitado(g, Px.LOOKS.paciente, Bio.W - 40, Bio.ALT_BARRA + 20, { t });
          Px.rosto(g, Px.LOOKS.enfermeira, Bio.W - 60, Bio.ALT_BARRA + 40, 2, ['feliz', 'preocupada', 'comemora', 'fala'][Math.floor(t) % 4], t);
          Px.balao(g, 'Oi! Eu sou a enfermeira.', Bio.W - 52, Bio.ALT_BARRA + 100, { maxW: 90 });
        }
      },
    };
  };
})();
