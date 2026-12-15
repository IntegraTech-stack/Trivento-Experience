/* Trivento Experience — a CREDENCIAL dos funcionários (a lista fica em data/equipe.js).

   Perto de um NPC que está na lista, a tecla E (ou tocar nele, no celular) abre o crachá: ele desce do topo
   da tela pendurado no cordão rosa, balançando um pouco até parar. Enquanto está aberto, o NPC para de andar
   e fica de frente para o jogador (faculdade-alunos.js olha a marca a.credencial).

   NITIDEZ: o crachá é pintado numa tela-base pequena (176 × 238 pixels de arte) e copiado para o canvas que
   aparece SEM suavizar, numa escala inteira de pixels FÍSICOS da tela (k × devicePixelRatio, arredondado):
   cada pixel de arte vira um quadrado exato, também em tela Retina. Nada de texto do sistema: as letras são
   fontes bitmap feitas à mão (com Ç, Ã, Á, É, Í, Ó, Ô, Ú), e o retrato já vem em pixel art (equipe.js).

     faixa rosa: o logo da Trivento (círculo rosa com os 3 triângulos brancos), TRIVENTO e EDUCAÇÃO ·
     o retrato 96 × 96 na moldura de 2 tons · NO JOGO: o boneco dele (2×) no piso do escritório ·
     o NOME · o CARGO numa etiqueta colorida · a unidade (se houver) · ID TRV-0001 e o código de barras ·
     um brilho de holograma que passa na diagonal a cada poucos segundos.

     DL.Credencial.abrir(game, pessoa, ator)   pessoa = item de DL.Equipe; ator = o NPC (para parar e virar)
     DL.Credencial.fechar() / aberta() */
(function () {
  'use strict';
  const DL = window.DL;
  const CW = 176, CH = 238;
  const ROSA = '#fe0178', ROSA_ESC = '#b3004f', ROSA_CL = '#ff5aa5';
  const TINTA = '#14171c';
  const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const hash = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  /* ------------------------------------------------------------------ */
  /* As FONTES bitmap (feitas à mão), com os acentos do português        */
  /* G: 5 × 7, em negrito (nome, cargo, TRIVENTO, o botão)               */
  /* P: 4 × 5, fina (EDUCAÇÃO, NO JOGO, ID, unidade)                     */
  /* Acentos: 2 linhas em cima (agudo, til, circunflexo); cedilha embaixo. */
  /* ------------------------------------------------------------------ */
  const G = {
    A: ['.###.', '##.##', '##.##', '#####', '##.##', '##.##', '##.##'], B: ['####.', '##.##', '##.##', '####.', '##.##', '##.##', '####.'],
    C: ['.####', '##...', '##...', '##...', '##...', '##...', '.####'], D: ['####.', '##.##', '##.##', '##.##', '##.##', '##.##', '####.'],
    E: ['#####', '##...', '##...', '####.', '##...', '##...', '#####'], F: ['#####', '##...', '##...', '####.', '##...', '##...', '##...'],
    G: ['.####', '##...', '##...', '##.##', '##.##', '##.##', '.####'], H: ['##.##', '##.##', '##.##', '#####', '##.##', '##.##', '##.##'],
    I: ['####.', '.##..', '.##..', '.##..', '.##..', '.##..', '####.'], J: ['...##', '...##', '...##', '...##', '...##', '##.##', '.###.'],
    K: ['##.##', '##.##', '####.', '###..', '####.', '##.##', '##.##'], L: ['##...', '##...', '##...', '##...', '##...', '##...', '#####'],
    M: ['##.##', '#####', '#####', '#.#.#', '##.##', '##.##', '##.##'], N: ['##.##', '###.#', '#####', '#.###', '##.##', '##.##', '##.##'],
    O: ['.###.', '##.##', '##.##', '##.##', '##.##', '##.##', '.###.'], P: ['####.', '##.##', '##.##', '####.', '##...', '##...', '##...'],
    Q: ['.###.', '##.##', '##.##', '##.##', '##.##', '##.#.', '.##.#'], R: ['####.', '##.##', '##.##', '####.', '##.#.', '##.##', '##.##'],
    S: ['.####', '##...', '##...', '.###.', '...##', '...##', '####.'], T: ['#####', '.##..', '.##..', '.##..', '.##..', '.##..', '.##..'],
    U: ['##.##', '##.##', '##.##', '##.##', '##.##', '##.##', '.###.'], V: ['##.##', '##.##', '##.##', '##.##', '##.##', '.###.', '..#..'],
    W: ['##.##', '##.##', '##.##', '#.#.#', '#####', '#####', '##.##'], X: ['##.##', '##.##', '.###.', '..#..', '.###.', '##.##', '##.##'],
    Y: ['##.##', '##.##', '##.##', '.###.', '.##..', '.##..', '.##..'], Z: ['#####', '...##', '..##.', '.##..', '##...', '##...', '#####'],
    0: ['.###.', '##.##', '##.##', '#.#.#', '##.##', '##.##', '.###.'], 1: ['.##..', '###..', '.##..', '.##..', '.##..', '.##..', '####.'],
    2: ['.###.', '##.##', '...##', '..##.', '.##..', '##...', '#####'], 3: ['####.', '...##', '...##', '.###.', '...##', '...##', '####.'],
    4: ['##.##', '##.##', '##.##', '#####', '...##', '...##', '...##'], 5: ['#####', '##...', '####.', '...##', '...##', '##.##', '.###.'],
    6: ['.###.', '##...', '##...', '####.', '##.##', '##.##', '.###.'], 7: ['#####', '...##', '..##.', '.##..', '.##..', '.##..', '.##..'],
    8: ['.###.', '##.##', '##.##', '.###.', '##.##', '##.##', '.###.'], 9: ['.###.', '##.##', '##.##', '.####', '...##', '...##', '.###.'],
    '-': ['.....', '.....', '.....', '####.', '.....', '.....', '.....'], '.': ['.....', '.....', '.....', '.....', '.....', '##...', '##...'],
  };
  const P = {
    A: ['.##.', '#..#', '####', '#..#', '#..#'], B: ['###.', '#..#', '###.', '#..#', '###.'], C: ['.###', '#...', '#...', '#...', '.###'],
    D: ['###.', '#..#', '#..#', '#..#', '###.'], E: ['####', '#...', '###.', '#...', '####'], F: ['####', '#...', '###.', '#...', '#...'],
    G: ['.###', '#...', '#.##', '#..#', '.###'], H: ['#..#', '#..#', '####', '#..#', '#..#'], I: ['###', '.#.', '.#.', '.#.', '###'],
    J: ['..##', '...#', '...#', '#..#', '.##.'], K: ['#..#', '#.#.', '##..', '#.#.', '#..#'], L: ['#...', '#...', '#...', '#...', '####'],
    M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'], N: ['#..#', '##.#', '#.##', '#..#', '#..#'], O: ['.##.', '#..#', '#..#', '#..#', '.##.'],
    P: ['###.', '#..#', '###.', '#...', '#...'], Q: ['.##.', '#..#', '#..#', '#.#.', '.#.#'], R: ['###.', '#..#', '###.', '#.#.', '#..#'],
    S: ['.###', '#...', '.##.', '...#', '###.'], T: ['###', '.#.', '.#.', '.#.', '.#.'], U: ['#..#', '#..#', '#..#', '#..#', '.##.'],
    V: ['#..#', '#..#', '#..#', '.##.', '.##.'], W: ['#...#', '#...#', '#.#.#', '##.##', '#...#'], X: ['#..#', '#..#', '.##.', '#..#', '#..#'],
    Y: ['#.#', '#.#', '.#.', '.#.', '.#.'], Z: ['####', '..#.', '.#..', '#...', '####'],
    0: ['.##.', '#..#', '#..#', '#..#', '.##.'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['###.', '...#', '.##.', '#...', '####'],
    3: ['###.', '...#', '.##.', '...#', '###.'], 4: ['#..#', '#..#', '####', '...#', '...#'], 5: ['####', '#...', '###.', '...#', '###.'],
    6: ['.##.', '#...', '###.', '#..#', '.##.'], 7: ['####', '...#', '..#.', '.#..', '.#..'], 8: ['.##.', '#..#', '.##.', '#..#', '.##.'],
    9: ['.##.', '#..#', '.###', '...#', '.##.'], '-': ['...', '...', '###', '...', '...'], '.': ['.', '.', '.', '.', '#'], ':': ['.', '#', '.', '#', '.'],
  };
  // os acentos: [base, marca em cima, cedilha embaixo]
  const ACENTOS = { 'Á': ['A', 'agudo'], 'Â': ['A', 'circ'], 'Ã': ['A', 'til'], 'É': ['E', 'agudo'], 'Ê': ['E', 'circ'], 'Í': ['I', 'agudo'],
    'Ó': ['O', 'agudo'], 'Ô': ['O', 'circ'], 'Õ': ['O', 'til'], 'Ú': ['U', 'agudo'], 'Ç': ['C', null, true] };
  const MARCAS = {
    G: { agudo: ['...#.', '..#..'], til: ['.##.#', '#.##.'], circ: ['..#..', '.#.#.'], ced: ['..#..', '.##..'] },
    P: { agudo: ['..#.', '.#..'], til: ['.#.#', '#.#.'], circ: ['.##.', '#..#'], ced: ['.#..', '##..'] },
  };
  const FONTES = { G: { gl: G, h: 7, esp: 3 }, P: { gl: P, h: 5, esp: 2 } };
  function largura(s, f) {
    const F = FONTES[f]; let w = 0;
    for (const ch of s.toUpperCase()) { const b = ACENTOS[ch] ? ACENTOS[ch][0] : ch, gl = F.gl[b]; w += (gl ? gl[0].length : F.esp) + 1; }
    return Math.max(0, w - 1);
  }
  // escreve com a fonte f ('G' ou 'P'), em escala inteira k; sombra: 1 pixel (de k) mais escuro embaixo e à direita
  function escreve(g, s, x, y, f, cor, sombra, k) {
    const F = FONTES[f], M = MARCAS[f], K = k || 1;
    const passa = (dx, dy, c) => {
      let cx = x + dx;
      for (const ch of s.toUpperCase()) {
        const ac = ACENTOS[ch], b = ac ? ac[0] : ch, gl = F.gl[b];
        if (!gl) { cx += (F.esp + 1) * K; continue; }
        const w = gl[0].length, pinta = (linhas, oy) => linhas.forEach((l, r) => { for (let i = 0; i < l.length && i < w + 1; i++) if (l[i] === '#') R(g, cx + i * K, y + dy + (oy + r) * K, K, K, c); });
        pinta(gl, 0);
        if (ac && ac[1]) pinta(M[ac[1]].map((l) => l.slice(0, w)), -3);
        if (ac && ac[2]) pinta(M.ced.map((l) => l.slice(0, w)), F.h);
        cx += (w + 1) * K;
      }
    };
    if (sombra) passa(K, K, sombra);
    passa(0, 0, cor);
  }

  /* ------------------------------------------------------------------ */
  /* O LOGO da Trivento, pixel por pixel: círculo rosa com 3 triângulos  */
  /* brancos em contorno, um atrás do outro                              */
  /* ------------------------------------------------------------------ */
  function linha(g, x0, y0, x1, y1, cor) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) { R(g, x0, y0, 1, 1, cor); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  }
  const dentro = (t, x, y) => { const s = (a, b) => (x - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (y - b[1]); const d1 = s(t[0], t[1]), d2 = s(t[1], t[2]), d3 = s(t[2], t[0]); return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)); };
  // r = raio (o logo tem 2r + 1 pixels); anel = um aro claro em volta (sobre o rosa da faixa)
  function logoTrivento(g, cx, cy, r, anel) {
    for (let y = -r - 1; y <= r + 1; y++) for (let x = -r - 1; x <= r + 1; x++) {
      const d = Math.hypot(x, y);
      if (d <= r + 0.5) R(g, cx + x, cy + y, 1, 1, ROSA);
      else if (anel && d <= r + 1.5) R(g, cx + x, cy + y, 1, 1, anel);
    }
    // 3 triângulos apontando para baixo, um atrás do outro (em pixels inteiros, afastados para as linhas não
    // se fundirem): do de trás para o da frente, o miolo de cada um apaga as linhas dos de trás, depois o contorno
    const u = r / 11, BASE = [[-3, -5], [7, -5], [2, 4]], DESL = [[0, 0], [-3, 2], [-6, 4]], ox = 1, oy = -2;
    for (let k = DESL.length - 1; k >= 0; k--) {
      const t = BASE.map(([a, b]) => [cx + Math.round((a + DESL[k][0] + ox) * u), cy + Math.round((b + DESL[k][1] + oy) * u)]);
      for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (dentro(t, x, y)) R(g, x, y, 1, 1, ROSA);
      for (let i = 0; i < 3; i++) linha(g, t[i][0], t[i][1], t[(i + 1) % 3][0], t[(i + 1) % 3][1], '#ffffff');
    }
  }

  /* ------------------------------------------------------------------ */
  /* O crachá na tela-base (176 × 238)                                   */
  /* ------------------------------------------------------------------ */
  const FOTOS = new Map(); // o retrato de cada pessoa (carregado uma vez)
  const C0 = 6, C1 = 166, T0 = 12, T1B = 232; // o cartão (sem a sombra); T1B = a base dele com o nome numa linha só
  function cantos(g, x0, y0, x1, y1, cor) { // um retângulo de cantos arredondados (raio 3, em pixel)
    R(g, x0 + 3, y0, x1 - x0 - 6, y1 - y0, cor); R(g, x0 + 1, y0 + 1, x1 - x0 - 2, y1 - y0 - 2, cor); R(g, x0, y0 + 3, x1 - x0, y1 - y0 - 6, cor);
    R(g, x0 + 2, y0 + 1, 1, 1, cor); R(g, x1 - 3, y0 + 1, 1, 1, cor); R(g, x0 + 2, y1 - 2, 1, 1, cor); R(g, x1 - 3, y1 - 2, 1, 1, cor);
  }
  // o nome: grande (2×) numa linha; se não couber, grande em duas linhas (o crachá cresce); senão, menor
  function linhasDoNome(nome) {
    const caber = C1 - C0 - 12;
    if (largura(nome, 'G') * 2 <= caber) return { k: 2, linhas: [nome] };
    const partes = nome.split(' ');
    for (let i = partes.length - 1; i > 0; i--) {
      const a = partes.slice(0, i).join(' '), b = partes.slice(i).join(' ');
      if (largura(a, 'G') * 2 <= caber && largura(b, 'G') * 2 <= caber) return { k: 2, linhas: [a, b] };
    }
    return { k: 1, linhas: [nome] };
  }
  // o cargo: numa etiqueta só; se não couber (ex.: "Atendimento · Experiência do Aluno"), quebra no "·" em duas linhas
  function linhasDoCargo(cargo) {
    const caber = C1 - C0 - 20;
    if (largura(cargo, 'G') + 12 <= caber) return [cargo];
    const partes = cargo.split('·').map((s) => s.trim()).filter(Boolean);
    return partes.length > 1 ? partes : [cargo];
  }
  const MASCARAS = new Map();
  function pintaBase(p, ator, indice) {
    const N = linhasDoNome(String(p.nome).toUpperCase()), cargos = linhasDoCargo(String(p.cargo || '').toUpperCase());
    const extra = (N.linhas.length - 1) * (7 * N.k + 3) + (cargos.length - 1) * 10;
    const T1 = T1B + extra, c = mk(CW, CH + extra), g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    // a sombra dura de 2 pixels, a borda escura, o cartão e a borda clara (volume)
    cantos(g, C0 + 2, T0 + 2, C1 + 2, T1 + 2, 'rgba(0,0,0,0.55)');
    cantos(g, C0 - 1, T0 - 1, C1 + 1, T1 + 1, '#2a2f38');
    cantos(g, C0, T0, C1, T1, '#fbfaf6');
    R(g, C0 + 3, T0 + 1, C1 - C0 - 6, 1, '#ffffff'); R(g, C0 + 1, T0 + 3, 1, T1 - T0 - 6, '#ffffff');      // a luz em cima e à esquerda
    R(g, C0 + 3, T1 - 2, C1 - C0 - 6, 1, '#dcd8cf'); R(g, C1 - 2, T0 + 3, 1, T1 - T0 - 6, '#dcd8cf');    // a sombra embaixo e à direita
    // o furo do cordão e o prendedor de metal (sai do topo do canvas)
    const fx = CW / 2;
    R(g, fx - 11, T0 + 4, 22, 4, '#2a2f38'); R(g, fx - 10, T0 + 5, 20, 2, TINTA);
    R(g, fx - 4, 0, 8, T0 + 6, '#9aa3b0'); R(g, fx - 4, 0, 2, T0 + 6, '#dfe3e8'); R(g, fx + 3, 0, 1, T0 + 6, '#6c757f');
    R(g, fx - 7, T0 + 3, 14, 3, '#b8bec6'); R(g, fx - 7, T0 + 3, 14, 1, '#eef1f4'); R(g, fx - 7, T0 + 5, 14, 1, '#7d8590');
    // a faixa rosa com o logo, TRIVENTO (grande) e EDUCAÇÃO (menor)
    const fy = T0 + 12;
    R(g, C0, fy, C1 - C0, 32, ROSA); R(g, C0, fy, C1 - C0, 1, ROSA_CL); R(g, C0, fy + 32, C1 - C0, 2, ROSA_ESC);
    logoTrivento(g, C0 + 17, fy + 16, 11, '#ffffff');
    escreve(g, 'TRIVENTO', C0 + 34, fy + 5, 'G', '#ffffff', ROSA_ESC, 2);
    escreve(g, 'EDUCAÇÃO', C0 + 35, fy + 25, 'P', '#ffe0ef', ROSA_ESC);
    // o retrato (96 × 96, pixel art) na moldura de 2 tons: luz em cima e à esquerda, sombra embaixo e à direita
    const px = C0 + 6, py = fy + 41, PS = 96;
    R(g, px - 3, py - 3, PS + 6, PS + 6, '#2a2f38');
    R(g, px - 2, py - 2, PS + 4, PS + 4, '#a57615'); R(g, px - 2, py - 2, PS + 4, 1, '#f2cf6a'); R(g, px - 2, py - 2, 1, PS + 4, '#f2cf6a');
    R(g, px - 1, py - 1, PS + 2, PS + 2, '#d9a82b'); R(g, px - 1, py + PS, PS + 2, 1, '#a57615'); R(g, px + PS, py - 1, 1, PS + 2, '#a57615');
    const foto = FOTOS.get(p.foto);
    if (foto && foto.complete && foto.naturalWidth) g.drawImage(foto, 0, 0, foto.naturalWidth, foto.naturalHeight, px, py, PS, PS);
    else { R(g, px, py, PS, PS, '#d6dbe1'); escreve(g, 'FOTO', px + 39, py + 45, 'P', '#7d8590'); }
    // NO JOGO: o boneco dele (2×, centralizado), com sombra, no piso de madeira do escritório
    const qx = px + PS + 6, qy = py - 3, qw = C1 - 5 - qx, qh = PS + 6;
    R(g, qx, qy, qw, qh, '#2a2f38');
    R(g, qx + 1, qy + 1, qw - 2, qh - 2, '#e9ecef');                                           // a parede clara
    R(g, qx + 1, qy + 1, qw - 2, 12, '#ffffff');
    const piso = qy + 56;
    R(g, qx + 1, piso - 2, qw - 2, 2, '#c8ccd2');                                              // o rodapé
    for (let y = piso; y < qy + qh - 1; y++) for (let x = qx + 1; x < qx + qw - 1; x++) {   // o piso de tábuas
      const tab = Math.floor((x - qx + (Math.floor((y - piso) / 6) % 2) * 9) / 18), j = (y - piso) % 6 === 5;
      R(g, x, y, 1, 1, j ? '#b99a6c' : hash(tab * 7 + Math.floor((y - piso) / 6)) > 0.5 ? '#dcc39a' : '#d2b78c');
    }
    escreve(g, 'NO JOGO', qx + Math.round((qw - largura('NO JOGO', 'P')) / 2), qy + 4, 'P', '#6c7480');
    if (ator && ator.look && DL.makeSheet) {
      const s = DL.makeSheet(ator.look).down.idle, S2 = 2, sw = s.width * S2, sh = s.height * S2;
      const sx = qx + Math.round((qw - sw) / 2), sy = qy + qh - 6 - sh;
      for (let i = -9; i <= 9; i++) { const w = Math.round(Math.sqrt(1 - (i / 10) ** 2) * 3); R(g, sx + sw / 2 + i, sy + sh - 3 - w + 2, 1, w, 'rgba(40,30,20,0.35)'); } // a sombra
      g.drawImage(s, 0, 0, s.width, s.height, sx, sy, sw, sh);
    }
    // o NOME (grande; se não couber, menor) e o CARGO numa etiqueta da cor dele
    let ty = py + PS + 10;
    for (const l of N.linhas) { escreve(g, l, Math.round((CW - largura(l, 'G') * N.k) / 2), ty, 'G', TINTA, '#c9ccd1', N.k); ty += 7 * N.k + 3; }
    ty += 3;
    const cor = DL.Equipe.corDoCargo(p.cargo), cw = Math.max(...cargos.map((l) => largura(l, 'G'))) + 12, cx = Math.round((CW - cw) / 2), eh = 13 + (cargos.length - 1) * 10;
    R(g, cx + 1, ty, cw - 2, eh, cor); R(g, cx, ty + 1, cw, eh - 2, cor); R(g, cx + 1, ty, cw - 2, 1, DL.shade(cor, 0.25)); R(g, cx + 1, ty + eh - 1, cw - 2, 1, DL.shade(cor, -0.35));
    cargos.forEach((l, i) => escreve(g, l, Math.round((CW - largura(l, 'G')) / 2), ty + 3 + i * 10, 'G', '#ffffff', DL.shade(cor, -0.4)));
    ty += eh + 4;
    if (p.unidade) { const u = String(p.unidade).toUpperCase(); escreve(g, u, Math.round((CW - largura(u, 'P')) / 2), ty, 'P', '#4d5563'); }
    // o rodapé: a linha, o ID (pela ordem na lista) e o código de barras (só enfeite, nítido: barras de 1 e 2 px)
    const ry = T1 - 18;
    R(g, C0 + 6, ry - 4, C1 - C0 - 12, 1, '#e1ddd3');
    const id = 'ID TRV-' + String(indice + 1).padStart(4, '0');
    escreve(g, id, C0 + 8, ry + 2, 'P', '#4d5563');
    for (let i = 0, x = C1 - 62; x < C1 - 8; i++) { const w = hash(p.id + ':' + i) > 0.62 ? 2 : 1; R(g, x, ry, w, 10, TINTA); x += w + (hash(i + '/' + p.id) > 0.55 ? 2 : 1); }
    R(g, C0, T1 - 4, C1 - C0, 2, ROSA); R(g, C0 + 2, T1 - 2, C1 - C0 - 4, 1, ROSA_ESC);
    // a máscara do cartão, para o brilho de holograma só passar por cima dele
    if (!MASCARAS.has(c.height)) { const m = mk(CW, c.height); cantos(m.getContext('2d'), C0, T0, C1, T1, '#ffffff'); MASCARAS.set(c.height, m); }
    return c;
  }

  /* ------------------------------------------------------------------ */
  /* A tela: escala inteira de pixels físicos + o brilho de holograma    */
  /* ------------------------------------------------------------------ */
  let painel = null, cv = null, base = null, quadro = null, Pp = null, ATOR = null, GAME = null, abriuEm = 0, raf = 0, M = 1, t0 = 0;
  const calmo = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function escala() {
    if (!painel) return;
    const dpr = window.devicePixelRatio || 1;
    // k: quantos pixels de CSS por pixel de arte (o maior que couber); M: quantos pixels FÍSICOS (inteiro).
    // A escala sai da altura PADRÃO do crachá (CH), a mesma para todos: um crachá mais alto (nome ou cargo em
    // duas linhas) não fica menor que os outros; em troca, o cordão de cima encurta o tanto que ele cresceu.
    const BH = base ? base.height : CH;
    const k = Math.max(1, Math.min(4, Math.floor((window.innerHeight - 150) / CH), Math.floor((window.innerWidth - 6) / CW)));
    painel.style.setProperty('--crd-cresce', Math.max(0, BH - CH) * k + 'px');
    M = Math.max(1, Math.round(k * dpr));
    cv.width = CW * M; cv.height = BH * M;
    cv.style.width = (CW * M) / dpr + 'px'; cv.style.height = (BH * M) / dpr + 'px';
    painel.style.setProperty('--crd-p', (M / dpr) + 'px');
    botao();
    desenha(performance.now());
  }
  function desenha(agora) {
    if (!base) return;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    // o brilho de holograma: uma faixa diagonal clara que atravessa o cartão a cada 5 s (1 s de passagem)
    const ciclo = 5, dur = 1.1, t = ((agora - t0) / 1000) % ciclo, pas = !calmo() && t < dur, BH = base.height;
    if (!pas) { g.drawImage(base, 0, 0, CW, BH, 0, 0, CW * M, BH * M); return; }
    if (!quadro || quadro.height !== BH) quadro = mk(CW, BH);
    const q = quadro.getContext('2d');
    q.imageSmoothingEnabled = false;
    q.clearRect(0, 0, CW, BH); q.drawImage(base, 0, 0);
    const brilho = mk(CW, BH), b = brilho.getContext('2d'), pos = -60 + (t / dur) * (CW + 120);
    for (let y = 0; y < BH; y++) { const x = Math.round(pos - y * 0.55); R(b, x, y, 6, 1, 'rgba(255,255,255,0.16)'); R(b, x + 7, y, 2, 1, 'rgba(190,240,255,0.14)'); }
    b.globalCompositeOperation = 'destination-in'; b.drawImage(MASCARAS.get(BH), 0, 0);
    q.drawImage(brilho, 0, 0);
    g.drawImage(quadro, 0, 0, CW, BH, 0, 0, CW * M, BH * M);
  }
  function anima(agora) { if (!aberta()) return; desenha(agora); raf = requestAnimationFrame(anima); }
  // o botão FECHAR na mesma fonte pixel, em escala inteira (o estilo é o dos botões de pixel do jogo)
  function botao() {
    const b = painel.querySelector('.crd__fechar canvas'), dpr = window.devicePixelRatio || 1, s = 'FECHAR', w = largura(s, 'G') + 1, h = 8;
    b.width = w * M; b.height = h * M; b.style.width = (w * M) / dpr + 'px'; b.style.height = (h * M) / dpr + 'px';
    const g = b.getContext('2d'); g.clearRect(0, 0, b.width, b.height);
    escreve(g, s, 0, 0, 'G', '#ffffff', ROSA_ESC, M);
  }

  function monta() {
    if (painel) return;
    painel = document.createElement('div');
    painel.id = 'credencialPanel';
    painel.className = 'panel crd';
    painel.setAttribute('role', 'dialog');
    painel.setAttribute('aria-modal', 'true');
    painel.innerHTML =
      '<div class="crd__pendurado">' +
        '<div class="crd__cordao" aria-hidden="true"><i></i><i></i></div>' +
        '<canvas class="crd__cracha" role="img"></canvas>' +
        '<p class="crd__sr"></p>' +
        '<button type="button" class="crd__fechar" aria-label="Fechar (Esc)"><canvas aria-hidden="true"></canvas></button>' +
      '</div>';
    document.body.appendChild(painel);
    cv = painel.querySelector('.crd__cracha');
    // (o clique no fundo fecha; mas não o clique que o próprio toque que abriu gera logo em seguida, no celular)
    painel.addEventListener('click', (ev) => {
      if (ev.target.closest('.crd__fechar')) return fechar();
      if (ev.target === painel && performance.now() - abriuEm > 450) fechar();
    });
  }
  function tecla(ev) {
    if (!aberta()) return;
    if (ev.key === 'Escape' || ev.key === 'Enter' || ev.key === 'e' || ev.key === 'E') { ev.preventDefault(); ev.stopImmediatePropagation(); fechar(); }
    else if (!ev.metaKey && !ev.ctrlKey) ev.stopImmediatePropagation();
  }
  function abrir(game, p, ator) {
    if (!p) return;
    monta();
    GAME = game; Pp = p; ATOR = ator || null;
    if (game) { game.locked = true; if (game.keys) game.keys.clear(); }
    // o NPC para e vira de frente para o jogador
    if (ATOR) {
      ATOR.credencial = true; ATOR.moving = false; ATOR.pose = null;
      if (game && game.player && !ATOR.assento) ATOR.dir = DL.dirOf(game.player.x - ATOR.x, game.player.y - ATOR.y);
    }
    const indice = Math.max(0, DL.Equipe.lista.indexOf(p));
    painel.querySelector('.crd__sr').textContent = 'Credencial: ' + p.nome + ', ' + p.cargo + (p.unidade ? ', ' + p.unidade : '') + '. Trivento Educação. ID TRV-' + String(indice + 1).padStart(4, '0') + '.';
    cv.setAttribute('aria-label', 'Crachá de ' + p.nome + ', ' + p.cargo);
    painel.setAttribute('aria-label', 'Credencial de ' + p.nome);
    let foto = FOTOS.get(p.foto);
    if (!foto) { foto = new Image(); foto.src = p.foto; FOTOS.set(p.foto, foto); }
    const pinta = () => { if (Pp === p) { base = pintaBase(p, ATOR, indice); desenha(performance.now()); } };
    if (!foto.complete) foto.addEventListener('load', pinta, { once: true });
    base = pintaBase(p, ATOR, indice);
    painel.classList.add('is-open');
    abriuEm = t0 = performance.now();
    escala();
    // a descida do topo (reinicia a animação a cada abertura)
    const pend = painel.querySelector('.crd__pendurado');
    pend.classList.remove('is-desce'); void pend.offsetWidth; pend.classList.add('is-desce');
    if (DL.sfx) DL.sfx.blip();
    window.addEventListener('keydown', tecla, true);
    window.addEventListener('resize', escala);
    cancelAnimationFrame(raf); raf = requestAnimationFrame(anima);
    requestAnimationFrame(() => { const b = painel.querySelector('.crd__fechar'); if (b) b.focus({ preventScroll: true }); });
  }
  function fechar() {
    if (!aberta()) return;
    painel.classList.remove('is-open');
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', tecla, true);
    window.removeEventListener('resize', escala);
    if (ATOR) { ATOR.credencial = false; if (ATOR.estado === 'para') ATOR.t = Math.max(ATOR.t || 0, 1.2); }
    if (GAME) GAME.locked = false;
    ATOR = null; GAME = null; Pp = null;
  }
  const aberta = () => !!(painel && painel.classList.contains('is-open'));

  /* ------------------------------------------------------------------ */
  /* No celular: tocar no NPC (um toque curto, perto do jogador) abre    */
  /* ------------------------------------------------------------------ */
  let toque = null;
  function noNpc(game, ex, ey) {
    if (!game || !game.map || !game.scene || !DL.Equipe || !DL.FacAlunos || !DL.FacAlunos.atores) return null;
    const sc = game.scene, r = sc.canvas.getBoundingClientRect(), tx = ex - r.left, ty = ey - r.top, k = sc.S / (sc.dpr || 1);
    for (const a of DL.FacAlunos.atores()) {
      if (!a || a.hidden) continue;
      const p = DL.Equipe.doNpc(game.map.id, a.n);
      if (!p) continue;
      if (Math.hypot(a.x - game.player.x, a.y - game.player.y) > 90) continue; // (só quem está perto)
      const pe = sc.worldToScreen(a.x, a.y, a.z || 0), cab = sc.worldToScreen(a.x, a.y, (a.z || 0) + 40);
      if (Math.abs(tx - pe.x) <= 11 * k && ty >= cab.y - 2 * k && ty <= pe.y + 4 * k) return { p, a };
    }
    return null;
  }
  document.addEventListener('pointerdown', (ev) => {
    const game = DL.game;
    if (!game || !game.scene || ev.target !== game.scene.canvas || ev.pointerType === 'mouse') { toque = null; return; }
    toque = { x: ev.clientX, y: ev.clientY, t: performance.now() };
  }, true);
  document.addEventListener('pointerup', (ev) => {
    const game = DL.game, t = toque;
    toque = null;
    if (!t || !game || game.locked || aberta()) return;
    if (Math.hypot(ev.clientX - t.x, ev.clientY - t.y) > 12 || performance.now() - t.t > 450) return; // (arrastar = olhar em volta)
    const achou = noNpc(game, ev.clientX, ev.clientY);
    if (achou) abrir(game, achou.p, achou.a);
  }, true);

  DL.Credencial = { abrir, fechar, aberta, escreve, largura, logo: logoTrivento };
})();
