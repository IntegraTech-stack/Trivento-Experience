/* Trivento Experience — MEDICINA VETERINÁRIA · a ARTE em pixel (DL.VetArte).

   No padrão de qualidade da cobra da Biomedicina: contorno escuro de 1 pixel em volta de tudo, 3 a 4 tons por
   cor (escuro, médio, claro e o caramelo do realce), luz de cima à esquerda, e o desenho montado por PARTES
   para animar (peito, orelha, olhos, rabo), sem nada borrado.

     paciente(g, chave, rect, estado, sessao, t, modo)   o cachorro (ou o gato) DEITADO DE LADO na mesa, com o
         lençol verde cirúrgico por cima e o rabo de fora; respira (o peito sobe e desce em 3 quadros), olhos
         sonolentos (anestesiado) e as reações: orelha que mexe e "?" (erro leve), olhos ARREGALADOS (erro grave),
         rabo que abana (acerto) e, no fim, olhos tranquilos e um CURATIVO estampado. No modo Grandes, o cavalo.
     monitor(g, rect, o)        o monitor cardíaco: a linha verde do batimento, a FC e a barra (estabilidade /
                                agitação); acelera e fica VERMELHO no alarme
     instrumento(g, id, x, y)   os ícones 12 × 12 da bandeja
     capa(g, chave, x, y, w, h, t)   as capas dos modos (a mesa com o foco de luz, o cavalo)
   e as figurinhas da Veterinária (MG.figuras: vet_*).

   Nada de sangue nem nada gráfico: o corte e os pontos são linhas simples. O jogo é para todas as idades. */
(function () {
  'use strict';
  const DL = window.DL, MG = DL.MG;
  const R = MG.R, K = '#1b1422';
  const contorno = (c) => (DL.Bio && DL.Bio.contorno ? DL.Bio.contorno(c, K) : c);

  /* ================================================================ as cores (3–4 tons por cor) */
  const PELAGEM = {
    cao: { e: '#5a3a22', m: '#8b5a33', c: '#a87447', a: '#c98a4b', b: '#ecd2a0', bs: '#d9b47c' },     // marrom com peito e focinho bege
    gato: { e: '#5d6573', m: '#8a919c', c: '#b5bcc6', a: '#d79a52', b: '#f1ece2', bs: '#d8d2c6' },    // cinza rajado com bege claro
  };
  const LENCOL = { e: '#1f6b52', m: '#2f8f6f', c: '#4fb08a', l: '#7fd0ad' };
  const PELE = { m: '#f0c9b0', e: '#d9a58c' };

  /* ================================================================ o cachorro deitado de lado (84 × 36) */
  // e: { olhos: 'sono' | 'tranquilo' | 'arregalado', orelha (s), rabo (s), resp (0..2), fim, ferida: 0 nada · 1 aberta · 2 pontos }
  const CANV = new Map();
  function tela(ch, w, h) { let c = CANV.get(ch); if (!c) { c = MG.mk(w, h); CANV.set(ch, c); } const g = c.getContext('2d'); g.clearRect(0, 0, w, h); g.imageSmoothingEnabled = false; return [c, g]; }
  function elip(g, cx, cy, rx, ry, cor) { g.fillStyle = cor; for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.25)))); g.fillRect(cx - w, cy + y, 2 * w + 1, 1); } }
  function poli(g, pts, cor) {
    let y0 = Infinity, y1 = -Infinity;
    for (const [, py] of pts) { y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
    g.fillStyle = cor;
    for (let py = Math.floor(y0); py <= Math.ceil(y1); py++) {
      const xs = [], cy = py + 0.5;
      for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length]; if ((ay <= cy && by > cy) || (by <= cy && ay > cy)) xs.push(ax + ((cy - ay) / (by - ay)) * (bx - ax)); }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) { const a = Math.round(xs[i]), b = Math.round(xs[i + 1]); if (b > a) g.fillRect(a, py, b - a, 1); }
    }
  }
  function traco(g, pts, esp, cor) {
    g.fillStyle = cor;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay)));
      for (let k = 0; k <= n; k++) { const x = Math.round(ax + ((bx - ax) * k) / n), y = Math.round(ay + ((by - ay) * k) / n); g.fillRect(x - Math.floor(esp / 2), y - Math.floor(esp / 2), esp, esp); }
    }
  }
  function cao(e, especie) {
    const P = PELAGEM[especie] || PELAGEM.cao, gato = especie === 'gato';
    const [cv, g] = tela('cao', 86, 38);
    const sobe = e.resp; // o peito sobe e desce (0, 1 ou 2 px)
    // o rabo (atrás de tudo): parado, ou abanando (para cima e para baixo)
    const abana = e.rabo > 0 ? (Math.floor(e.t * 10) % 2 ? -4 : 3) : 0;
    traco(g, [[66, 21], [73, 17], [79, 12 + abana], [82, 9 + abana * 1.3]], 3, P.m);
    traco(g, [[74, 16], [79, 12 + abana]], 1, P.c);
    traco(g, [[80, 10 + abana], [82, 9 + abana * 1.3]], 2, gato ? P.e : P.a);
    // a pata de trás
    poli(g, [[58, 24], [66, 24], [72, 31], [67, 33]], P.m); R(g, 67, 31, 6, 3, P.b); R(g, 66, 26, 3, 3, P.e);
    // o tronco: claro em cima (a luz vem de cima), escuro embaixo, a barriga bege
    elip(g, 46, 22 - (sobe ? 1 : 0), 22, 9 + (sobe > 1 ? 1 : 0), P.m);
    elip(g, 45, 18 - sobe, 18, 4, P.c);
    R(g, 32, 27, 26, 3, P.e); R(g, 34, 26, 16, 2, P.bs);
    // as patas da frente (esticadas para a frente)
    poli(g, [[28, 25], [35, 26], [29, 33], [22, 32]], P.m); R(g, 21, 31, 6, 3, P.b);
    poli(g, [[34, 27], [40, 27], [36, 34], [30, 34]], P.c); R(g, 29, 33, 6, 2, P.b);
    // a cabeça grande (proporção fofa): base, luz no alto à esquerda, bochecha
    elip(g, 17, 16, 11, 10, P.m);
    elip(g, 15, 12, 7, 5, P.c);
    R(g, 9, 9, 3, 2, P.a);
    // o focinho e o peito bege
    elip(g, 8, 20, 7, 5, P.b); R(g, 3, 22, 9, 2, P.bs);
    elip(g, 24, 25, 5, 4, P.b);
    // o nariz (com brilho) e a boca
    R(g, 1, 18, 4, 3, K); R(g, 2, 18, 1, 1, '#6d6470');
    R(g, 5, 23, 5, 1, P.e);
    // a orelha (caída no cão, em pé no gato); mexe no erro leve
    const mexe = e.orelha > 0 && Math.floor(e.t * 14) % 2 ? -3 : 0;
    if (gato) { poli(g, [[19, 8 + mexe], [23, 0 + mexe], [27, 9]], P.m); poli(g, [[21, 8 + mexe], [23, 3 + mexe], [25, 8]], '#e8a3a0'); poli(g, [[11, 8], [12, 1], [16, 7]], P.m); }
    else { poli(g, [[18, 6 + mexe], [26, 7 + mexe], [28, 18 + mexe / 2], [23, 22 + mexe / 2], [19, 14]], P.e); poli(g, [[20, 8 + mexe], [25, 9 + mexe], [26, 16 + mexe / 2], [22, 18]], P.m); }
    if (gato) { R(g, 30, 16, 6, 1, P.e); R(g, 38, 15, 6, 1, P.e); R(g, 47, 15, 6, 1, P.e); R(g, 56, 16, 5, 1, P.e); }
    // o LENÇOL verde cirúrgico por cima do tronco (com dobras), e a janela da cirurgia
    poli(g, [[30, 9 - sobe], [37, 8 - sobe], [44, 9 - sobe], [52, 8 - sobe], [60, 10 - sobe], [63, 29], [29, 29]], LENCOL.m);
    poli(g, [[30, 9 - sobe], [37, 8 - sobe], [44, 9 - sobe], [52, 8 - sobe], [60, 10 - sobe], [60, 12 - sobe], [30, 12 - sobe]], LENCOL.c);
    R(g, 31, 9 - sobe, 5, 1, LENCOL.l); R(g, 46, 9 - sobe, 4, 1, LENCOL.l);
    for (const x of [35, 41, 56]) R(g, x, 13 - sobe, 1, 15 + sobe, LENCOL.e);
    R(g, 29, 27, 35, 2, LENCOL.e);
    // a janela (pele): fechada, aberta (uma linha), com pontos, ou o CURATIVO estampado no fim
    const jx = 44, jy = 15 - sobe;
    R(g, jx - 1, jy - 1, 12, 8, LENCOL.e); R(g, jx, jy, 10, 6, PELE.m); R(g, jx, jy + 5, 10, 1, PELE.e);
    if (e.fim) {
      R(g, jx - 2, jy - 1, 14, 8, '#4ea2e3'); R(g, jx - 2, jy - 1, 14, 1, '#9cd2ff'); R(g, jx - 2, jy + 6, 14, 1, '#2c5aa8');
      for (const [dx, dy, c] of [[0, 1, '#ffd23a'], [4, 3, '#fe6fae'], [8, 1, '#ffd23a'], [2, 4, '#ffffff'], [10, 4, '#fe6fae'], [6, 0, '#ffffff']]) R(g, jx - 1 + dx, jy + dy, 1, 1, c);
    } else if (e.ferida === 1) { R(g, jx + 1, jy + 3, 8, 1, '#b5524f'); }
    else if (e.ferida === 2) { R(g, jx + 1, jy + 3, 8, 1, '#b5524f'); for (let i = 0; i < 4; i++) R(g, jx + 1 + i * 2, jy + 2, 1, 3, '#2b2440'); }
    // o olho: sonolento (anestesiado), tranquilo, ou ARREGALADO (pupila pequena com brilho)
    const ox = 12, oy = 13;
    if (e.olhos === 'arregalado') {
      elip(g, ox + 1, oy, 3, 3, '#ffffff'); R(g, ox - 2, oy - 3, 7, 1, K); R(g, ox - 3, oy - 2, 1, 5, K); R(g, ox + 4, oy - 2, 1, 5, K); R(g, ox - 2, oy + 3, 7, 1, K);
      R(g, ox + 1, oy, 2, 2, K); R(g, ox + 1, oy, 1, 1, '#ffffff');
      R(g, ox - 2, oy - 6, 6, 1, P.e); // a sobrancelha lá em cima
    } else if (e.olhos === 'tranquilo') {
      R(g, ox - 1, oy - 1, 4, 4, K); R(g, ox, oy - 1, 1, 1, '#ffffff'); R(g, ox + 2, oy + 1, 1, 1, '#4d3a30');
      R(g, ox - 2, oy - 2, 6, 1, P.e);
    } else {
      // pálpebra quase fechada: um risquinho com o cílio, e a pálpebra cobrindo
      R(g, ox - 2, oy - 1, 6, 2, P.c); R(g, ox - 2, oy + 1, 6, 1, K); R(g, ox - 1, oy + 2, 4, 1, '#4d3a30'); R(g, ox + 4, oy + 1, 1, 1, K);
    }
    return contorno(cv);
  }

  /* ================================================================ o cavalo (perfil da cabeça) */
  function cavalo(e) {
    const [cv, g] = tela('cavalo', 86, 38);
    const P = { e: '#5c3a24', m: '#8a5a3a', c: '#b07a4e', a: '#d1a06a', b: '#efd9b4' };
    const agitado = e.olhos === 'arregalado';
    // o pescoço e a crina
    poli(g, [[50, 36], [56, 10], [70, 6], [84, 36]], P.m); poli(g, [[56, 10], [70, 5], [72, 9], [58, 15]], P.c);
    for (let i = 0; i < 6; i++) R(g, 60 + i * 4, 4 + (i % 2), 3, 12, '#2e1d14');
    // a cabeça comprida, o focinho claro
    poli(g, [[56, 8], [24, 10], [6, 20], [4, 28], [14, 31], [40, 28], [60, 24]], P.m);
    poli(g, [[54, 9], [26, 11], [18, 14], [44, 14]], P.c);
    elip(g, 9, 25, 7, 6, P.b); R(g, 3, 24, 3, 2, P.e);
    R(g, 5, 29, 10, 1, P.e); // a boca (o espéculo não aparece aqui: é o retrato)
    // as orelhas: em pé (calmo) ou para trás (agitado)
    const or = agitado ? [[58, 6], [64, 2], [62, 9]] : [[52, 6], [54, -2], [58, 6]];
    poli(g, or, P.m); poli(g, or.map(([x, y]) => [x + 1, y + 1]), P.e);
    // o olho
    const ox = 38, oy = 15;
    if (agitado) { elip(g, ox, oy, 3, 3, '#ffffff'); R(g, ox, oy, 2, 2, K); R(g, ox, oy, 1, 1, '#ffffff'); R(g, ox - 3, oy - 4, 7, 1, P.e); }
    else if (e.olhos === 'tranquilo') { R(g, ox - 1, oy - 1, 3, 3, K); R(g, ox - 1, oy - 1, 1, 1, '#ffffff'); }
    else { R(g, ox - 2, oy, 5, 1, K); R(g, ox - 2, oy - 1, 5, 1, P.c); }
    // a narina e a mancha branca da testa
    R(g, 6, 21, 2, 2, P.e); R(g, 30, 11, 6, 2, '#f4ecdc');
    return contorno(cv);
  }

  /* ================================================================ o PACIENTE no painel de baixo */
  function paciente(g, chave, rect, est, sessao, t, s) {
    const [x, y, w, h] = rect;
    // a mesa cirúrgica (aço com volume e sombra) e o foco de luz em cima
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.globalAlpha = 0.16; MG.disco(g, Math.round(x + w * 0.42), Math.round(y + h * 0.55), Math.round(h * 0.7), '#fff6c8'); g.globalAlpha = 1;
    const mesaY = y + h - 9;
    R(g, x + 6, mesaY, w - 12, 4, '#c9ccd3'); R(g, x + 6, mesaY, w - 12, 1, '#eef1f4'); R(g, x + 6, mesaY + 4, w - 12, 2, '#6b717b');
    R(g, x + 20, mesaY + 6, 4, h, '#4d5160'); R(g, x + w - 24, mesaY + 6, 4, h, '#4d5160');
    // a bandeja de instrumentos no canto
    R(g, x + w - 40, y + 6, 34, 3, '#aab1bb'); R(g, x + w - 40, y + 9, 34, 1, '#6b717b');
    R(g, x + w - 37, y + 4, 8, 1, '#e9ecef'); R(g, x + w - 27, y + 3, 1, 3, '#e9ecef'); R(g, x + w - 22, y + 4, 10, 1, '#c9ccd3');
    // o animal (2× quando cabe), respirando
    const fase = (t % 2.6) / 2.6, resp = fase < 0.35 ? 0 : fase < 0.5 ? 1 : fase < 0.8 ? 2 : 1;
    const especie = s && s.chaveCaso === 'gato' ? 'gato' : 'cao';
    const fer = s ? (s.proc && s.proc.etapas && s.proc.etapas[3] && s.proc.etapas[3].concluida ? 2 : s.aberto ? 1 : 0) : 0;
    const e = { olhos: est.olhos, orelha: est.orelha, rabo: est.rabo, resp, fim: est.fim && chave === 'pequenos', ferida: fer, t };
    const spr = chave === 'grandes' ? cavalo(e) : cao(e, especie);
    const esc = Math.max(1, Math.min(2, Math.floor(Math.min((w - 8) / spr.width, (h - 10) / spr.height))));
    const sx = Math.round(x + (w - spr.width * esc) / 2), sy = mesaY - spr.height * esc + (chave === 'grandes' ? 9 : 3);
    g.imageSmoothingEnabled = false;
    if (chave !== 'grandes' || s) g.drawImage(spr, sx, sy, spr.width * esc, spr.height * esc);
    // o "?" do erro leve e os "z" do sono
    if (est.duvida > 0) { const by = sy - 4 - Math.round(Math.sin(t * 6)); MG.caixa(g, sx + 26 * esc, by - 4, 13, 14, '#fffaf0', { sombra: false }); MG.escreve(g, '?', sx + 26 * esc + 7, by - 1, K, { alinha: 'c' }); }
    else if (est.olhos === 'sono' && !est.fim) { const z = (t * 0.6) % 1; g.globalAlpha = 1 - z; MG.escreve(g, 'z', sx + 22 * esc + Math.round(z * 8), sy + 6 - Math.round(z * 12), '#cfe2f3'); g.globalAlpha = 1; }
    if (est.fim && Math.floor(t * 2) % 2) { const hx = sx + 22 * esc, hy = sy - 6; for (const [dx, dy, w] of [[0, 0, 2], [3, 0, 2], [0, 1, 5], [1, 2, 3], [2, 3, 1]]) R(g, hx + dx, hy + dy, w, 1, '#fe6fae'); }
    g.restore();
    MG.escreve(g, chave === 'grandes' ? 'PACIENTE · CAVALO' : 'PACIENTE', x + 4, y + 3, '#8a93ad');
    void sessao;
  }

  /* ================================================================ o MONITOR cardíaco */
  function monitor(g, rect, o) {
    const [x, y, w, h] = rect, cor = o.alarme ? '#ff5a4f' : '#4be08a', esc = '#103a26';
    R(g, x + 2, y + 2, w - 4, h - 4, '#0b1714');
    for (let i = x + 4; i < x + w - 4; i += 6) R(g, i, y + 4, 1, h - 22, '#13241f');
    // a linha do batimento (desenhada da esquerda para a direita, com o "pico")
    const base = y + Math.round((h - 18) / 2) + 2, larg = w - 10, fc = o.fc || 80;
    let ant = null;
    for (let i = 0; i <= larg; i++) {
      const fase = ((i / larg) * 2.4 + o.t * fc / 60) % 1;
      const pico = fase > 0.42 && fase < 0.5 ? (fase < 0.46 ? -9 : 5) : fase > 0.6 && fase < 0.7 ? -2 : 0;
      const yy = base + (o.fim ? 0 : pico);
      if (ant != null && Math.abs(yy - ant) > 1) R(g, x + 5 + i, Math.min(yy, ant), 1, Math.abs(yy - ant), cor);
      R(g, x + 5 + i, yy, 1, 1, cor); ant = yy;
    }
    // a FC e o coraçãozinho piscando
    MG.escreve(g, 'FC ' + fc, x + w - 5, y + 4, cor, { alinha: 'd' });
    if (Math.floor(o.t * fc / 30) % 2) { R(g, x + 5, y + 5, 2, 2, cor); R(g, x + 8, y + 5, 2, 2, cor); R(g, x + 5, y + 7, 5, 1, cor); R(g, x + 6, y + 8, 3, 1, cor); R(g, x + 7, y + 9, 1, 1, cor); }
    // a barra do medidor (estabilidade do paciente / agitação do cavalo)
    const m = o.medidor || { nome: '', valor: 0 }, v = Math.max(0, Math.min(100, m.valor)), by = y + h - 13;
    const rot = MG.limpaTexto(m.nome).replace(' do paciente', '').replace(' do cavalo', '').trim(), cabeRot = MG.larg(rot, 1) <= w - 40;
    MG.escreve(g, cabeRot ? rot : rot.split(' ')[0].slice(0, 5) + '.', x + 4, by - 1, '#cfe9de');
    R(g, x + 4, by + 8, w - 8, 3, '#20302b');
    R(g, x + 4, by + 8, Math.round((w - 8) * v / 100), 3, m.nivel === 'perigo' ? '#ff5a4f' : m.nivel === 'alerta' ? '#f3c86a' : '#4be08a');
    MG.escreve(g, Math.round(v) + '%', x + w - 5, by - 1, '#cfe9de', { alinha: 'd' });
    void esc;
  }

  /* ================================================================ os INSTRUMENTOS (12 × 12) */
  const ICO = {
    tricotomo: (g, x, y) => { R(g, x + 2, y + 3, 8, 7, '#5d6573'); R(g, x + 3, y + 4, 6, 2, '#aab1bb'); R(g, x + 2, y + 1, 8, 2, '#c9ccd3'); for (let i = 0; i < 4; i++) R(g, x + 2 + i * 2, y, 1, 1, '#c9ccd3'); },
    antisseptico: (g, x, y) => { R(g, x + 4, y, 4, 2, '#e9ecef'); R(g, x + 3, y + 2, 6, 9, '#c96a2e'); R(g, x + 4, y + 3, 2, 6, '#e8955a'); R(g, x + 3, y + 6, 6, 2, '#f6ecd2'); },
    bisturi: (g, x, y) => { R(g, x + 1, y + 9, 6, 2, '#4d5160'); R(g, x + 6, y + 7, 2, 2, '#4d5160'); R(g, x + 7, y + 4, 2, 3, '#c9ccd3'); R(g, x + 9, y + 2, 2, 2, '#e9ecef'); R(g, x + 8, y + 3, 1, 1, '#ffffff'); },
    compressa: (g, x, y) => { R(g, x + 1, y + 2, 10, 8, '#f6f2e6'); for (let i = 0; i < 4; i++) R(g, x + 2, y + 3 + i * 2, 8, 1, '#d8d2c6'); },
    hemostatica: (g, x, y) => { MG.disco(g, x + 3, y + 9, 2, '#c9ccd3'); MG.disco(g, x + 8, y + 9, 2, '#c9ccd3'); R(g, x + 3, y + 9, 1, 1, '#16212e'); R(g, x + 8, y + 9, 1, 1, '#16212e'); R(g, x + 4, y + 2, 1, 6, '#e9ecef'); R(g, x + 7, y + 2, 1, 6, '#e9ecef'); R(g, x + 5, y + 1, 2, 2, '#e9ecef'); },
    anatomica: (g, x, y) => { R(g, x + 3, y + 1, 1, 10, '#e9ecef'); R(g, x + 8, y + 1, 1, 10, '#e9ecef'); R(g, x + 4, y + 10, 4, 1, '#aab1bb'); R(g, x + 4, y + 0, 1, 2, '#aab1bb'); R(g, x + 7, y + 0, 1, 2, '#aab1bb'); },
    clamp: (g, x, y) => { R(g, x + 2, y + 1, 2, 10, '#aab1bb'); R(g, x + 2, y + 1, 8, 2, '#aab1bb'); R(g, x + 8, y + 3, 2, 3, '#aab1bb'); R(g, x + 5, y + 6, 2, 5, '#e9ecef'); },
    portaAgulha: (g, x, y) => { MG.disco(g, x + 3, y + 9, 2, '#c9ccd3'); MG.disco(g, x + 8, y + 9, 2, '#c9ccd3'); R(g, x + 5, y + 2, 2, 6, '#e9ecef'); R(g, x + 6, y + 0, 4, 1, '#3d7fd6'); R(g, x + 9, y + 1, 1, 2, '#3d7fd6'); },
    tesoura: (g, x, y) => { MG.disco(g, x + 3, y + 9, 2, '#f0832a'); MG.disco(g, x + 8, y + 9, 2, '#f0832a'); R(g, x + 3, y + 9, 1, 1, '#16212e'); R(g, x + 8, y + 9, 1, 1, '#16212e'); for (let i = 0; i < 6; i++) { R(g, x + 3 + i, y + 6 - i, 1, 1, '#e9ecef'); R(g, x + 8 - i, y + 6 - i, 1, 1, '#c9ccd3'); } },
    seringa: (g, x, y) => { R(g, x + 1, y + 5, 7, 3, '#cfe8f5'); R(g, x + 1, y + 5, 7, 1, '#ffffff'); R(g, x + 8, y + 6, 3, 1, '#aab1bb'); R(g, x, y + 4, 1, 5, '#4d5160'); for (let i = 0; i < 3; i++) R(g, x + 2 + i * 2, y + 7, 1, 1, '#3d7fd6'); },
    especulo: (g, x, y) => { R(g, x + 1, y + 2, 10, 2, '#aab1bb'); R(g, x + 1, y + 8, 10, 2, '#aab1bb'); R(g, x + 1, y + 2, 2, 8, '#6b717b'); R(g, x + 9, y + 2, 2, 8, '#6b717b'); },
    raspador: (g, x, y) => { R(g, x + 1, y + 8, 7, 2, '#8a5a3a'); R(g, x + 7, y + 4, 2, 5, '#c9ccd3'); R(g, x + 8, y + 2, 3, 2, '#e9ecef'); },
    escova: (g, x, y) => { R(g, x + 1, y + 7, 6, 3, '#3d7fd6'); MG.disco(g, x + 8, y + 5, 3, '#e9ecef'); R(g, x + 8, y + 5, 1, 1, '#aab1bb'); },
    grosa: (g, x, y) => { R(g, x + 1, y + 4, 10, 4, '#aab1bb'); for (let i = 0; i < 5; i++) R(g, x + 2 + i * 2, y + 5, 1, 2, '#6b717b'); R(g, x + 1, y + 8, 4, 3, '#8a5a3a'); },
    clorexidina: (g, x, y) => { R(g, x + 4, y, 4, 2, '#e9ecef'); R(g, x + 3, y + 2, 6, 9, '#c8a8f5'); R(g, x + 4, y + 3, 2, 6, '#e7d8ff'); R(g, x + 3, y + 6, 6, 2, '#f6ecd2'); },
    pomada: (g, x, y) => { R(g, x + 1, y + 4, 8, 5, '#f6ecd2'); R(g, x + 9, y + 5, 2, 3, '#d8433b'); R(g, x + 2, y + 5, 5, 1, '#3fae5a'); },
    cureta: (g, x, y) => { R(g, x + 1, y + 9, 7, 2, '#4d5160'); R(g, x + 7, y + 3, 1, 6, '#c9ccd3'); MG.disco(g, x + 8, y + 2, 1, '#e9ecef'); },
    restaurador: (g, x, y) => { R(g, x + 3, y + 1, 6, 10, '#e9ecef'); R(g, x + 4, y + 2, 4, 3, '#ffd23a'); R(g, x + 4, y + 7, 4, 3, '#9cc6ff'); },
    antibiotico: (g, x, y) => { R(g, x + 2, y + 3, 8, 6, '#ffffff'); R(g, x + 2, y + 3, 4, 6, '#d8433b'); R(g, x + 2, y + 3, 8, 1, '#ffd0d0'); },
  };
  function instrumento(g, id, x, y) {
    R(g, x - 1, y - 1, 14, 14, 'rgba(22,33,46,0.12)');
    if (ICO[id]) ICO[id](g, x, y);
    else { MG.disco(g, x + 6, y + 6, 5, '#8a919c'); MG.escreve(g, String(id || '?')[0].toUpperCase(), x + 6, y + 3, '#ffffff', { alinha: 'c' }); }
  }

  /* ================================================================ as CAPAS dos modos */
  function capa(g, chave, x, y, w, h, t) {
    // a sala: parede verde com azulejos e o foco de luz
    R(g, x, y, w, h, chave === 'pequenos' ? '#0f3a2e' : '#3d6a35');
    if (chave === 'pequenos') {
      for (let i = x; i < x + w; i += 8) R(g, i, y, 1, h, 'rgba(255,255,255,0.05)');
      g.globalAlpha = 0.18; MG.disco(g, Math.round(x + w / 2), Math.round(y + h * 0.62), Math.round(Math.min(w, h * 2) * 0.42), '#fff6c8'); g.globalAlpha = 1;
      R(g, Math.round(x + w / 2 - 16), y, 32, 5, '#c9ccd3'); R(g, Math.round(x + w / 2 - 12), y + 5, 24, 2, '#fff6c8');
      const e = { olhos: 'sono', orelha: 0, rabo: Math.floor(t) % 3 === 0 ? 1 : 0, resp: Math.floor(t * 1.2) % 3, fim: false, ferida: 0, t };
      const spr = cao(e, 'cao'), esc = Math.max(1, Math.min(2, Math.floor(Math.min((w - 8) / spr.width, (h - 18) / spr.height))));
      const mx = Math.round(x + (w - spr.width * esc) / 2), my = Math.round(y + h - 12);
      R(g, x + 8, my, w - 16, 4, '#c9ccd3'); R(g, x + 8, my, w - 16, 1, '#eef1f4'); R(g, x + 8, my + 4, w - 16, 2, '#6b717b');
      g.drawImage(spr, mx, my - spr.height * esc + 3, spr.width * esc, spr.height * esc);
    } else {
      R(g, x, y + h - 14, w, 14, '#7aa556'); R(g, x, y + h - 14, w, 1, '#a6cf7e');
      for (let i = 0; i < 6; i++) R(g, x + 6 + i * 22, y + h - 18, 2, 4, '#5d8a3a');
      const e = { olhos: 'tranquilo', orelha: 0, rabo: 0, resp: 0, t };
      const spr = cavalo(e), esc = Math.max(1, Math.min(2, Math.floor(Math.min((w - 8) / spr.width, (h - 10) / spr.height))));
      g.drawImage(spr, Math.round(x + (w - spr.width * esc) / 2), Math.round(y + h - 8 - spr.height * esc), spr.width * esc, spr.height * esc);
    }
  }

  /* ================================================================ as FIGURINHAS da Veterinária */
  const f16 = MG.fig16;
  Object.assign(MG.figuras, {
    vet_estetoscopio: f16((r, ln) => { ln(4, 1, 4, 7, '#4d5160'); ln(11, 1, 11, 7, '#4d5160'); ln(4, 7, 7, 11, '#4d5160'); ln(11, 7, 8, 11, '#4d5160'); ln(8, 11, 8, 13, '#4d5160'); r(6, 13, 5, 3, '#aab1bb'); r(7, 14, 3, 1, '#e9ecef'); r(3, 0, 2, 2, '#1b1422'); r(10, 0, 2, 2, '#1b1422'); }),
    vet_paciente_feliz: f16((r, ln, t) => {
      const P = PELAGEM.cao;
      r(3, 4, 10, 9, P.m); r(4, 4, 8, 3, P.c); r(2, 5, 2, 6, P.e); r(12, 5, 2, 6, P.e); r(5, 9, 6, 4, P.b); r(7, 9, 2, 2, '#1b1422'); r(6, 12, 4, 1, '#d8433b');
      r(5, 7, 1, 1, '#1b1422'); r(10, 7, 1, 1, '#1b1422'); r(5, 6, 1, 1, '#ffffff');
      r(4, 13, 8, 2, '#4ea2e3'); r(5, 13, 1, 1, '#ffd23a'); r(8, 14, 1, 1, '#fe6fae'); r(10, 13, 1, 1, '#ffd23a');
      if (Math.floor(t * 2) % 2) r(13, 1, 2, 2, '#fe6fae');
    }),
    vet_gatinho: f16((r) => { const P = PELAGEM.gato; r(3, 5, 10, 8, P.m); r(3, 2, 3, 3, P.m); r(10, 2, 3, 3, P.m); r(4, 3, 1, 2, '#e8a3a0'); r(11, 3, 1, 2, '#e8a3a0'); r(5, 9, 6, 4, P.b); r(5, 7, 2, 1, '#3fae5a'); r(9, 7, 2, 1, '#3fae5a'); r(7, 10, 2, 1, '#e86a8a'); r(1, 10, 3, 1, P.e); r(12, 10, 3, 1, P.e); r(4, 5, 8, 1, P.e); r(6, 13, 4, 2, '#4ea2e3'); }),
    vet_bisturi: f16((r, ln) => { r(1, 11, 8, 3, '#4d5160'); r(2, 11, 6, 1, '#8a8f99'); ln(8, 11, 12, 5, '#c9ccd3'); ln(9, 11, 13, 5, '#e9ecef'); r(13, 3, 2, 2, '#ffffff'); }),
    vet_ferradura: f16((r) => { for (let y = 3; y < 14; y++) { r(3, y, 2, 1, '#8a919c'); r(11, y, 2, 1, '#8a919c'); } r(4, 2, 8, 2, '#aab1bb'); r(5, 1, 6, 1, '#c9ccd3'); for (const y of [5, 8, 11]) { r(3, y, 1, 1, '#1b1422'); r(12, y, 1, 1, '#1b1422'); } r(2, 13, 3, 1, '#6b717b'); r(11, 13, 3, 1, '#6b717b'); }),
    vet_lima: f16((r) => { r(2, 6, 12, 4, '#aab1bb'); for (let i = 0; i < 6; i++) r(3 + i * 2, 7, 1, 2, '#6b717b'); r(2, 6, 12, 1, '#e9ecef'); r(10, 10, 5, 3, '#8a5a3a'); r(1, 3, 3, 2, '#f6f2e6'); r(5, 2, 3, 3, '#f6f2e6'); }),
    vet_cavalo: f16((r) => { r(9, 1, 5, 6, '#8a5a3a'); r(3, 4, 9, 5, '#8a5a3a'); r(1, 7, 5, 4, '#efd9b4'); r(10, 0, 2, 2, '#5c3a24'); r(12, 2, 3, 9, '#2e1d14'); r(7, 5, 1, 1, '#1b1422'); r(2, 10, 4, 1, '#1b1422'); r(3, 9, 2, 1, '#ffffff'); r(9, 8, 4, 7, '#8a5a3a'); }),
    vet_ouro: f16((r, ln, t) => {
      r(4, 6, 8, 8, '#f6c443'); r(5, 7, 6, 6, '#ffe27a'); r(6, 8, 4, 4, '#f6c443'); r(7, 9, 2, 1, '#c99a12'); r(7, 10, 2, 1, '#c99a12');
      r(5, 1, 2, 5, '#d8433b'); r(9, 1, 2, 5, '#3d7fd6'); r(4, 13, 8, 1, '#d6812a');
      r(7, 8, 2, 4, '#ffffff'); r(6, 9, 4, 2, '#ffffff');
      if (Math.floor(t * 3) % 2) { r(1, 2, 1, 1, '#ffffff'); r(14, 4, 1, 1, '#ffffff'); }
    }),
  });

  DL.VetArte = { paciente, monitor, instrumento, capa, cao, cavalo, PELAGEM };
})();
