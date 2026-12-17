/* Trivento Experience — VETERINÁRIA · a CENA (DL.Vet.Cena): a sala de cirurgia, a mesa, os painéis e os ícones das
   ferramentas. Só desenho: não sabe nada das regras. */
(function () {
  'use strict';
  const DL = window.DL, Vet = DL.Vet, Bio = DL.Bio, R = Bio.R, A = Bio.Arte;
  const Cena = (Vet.Cena = {});

  /* ================================================================ os ícones das ferramentas (12 × 12) */
  const IC = {
    vt_maquina: ['............', '.kkkkkkk....', '.kxkxkxk....', '.kzzzzzk....', '..kZZZk.....', '..kbbbk.....', '..kabbk.....', '..kabyk.....', '..kabbk.....', '..kabbk.....', '..kbBBk.....', '...kkk......'],
    vt_gaze: ['............', '........kkk.', '.......kZk..', '......kZk...', '.....kZk....', '..kkkzk.....', '.kwwwwwk....', 'kwwtwwwwk...', 'kwwwwtwwk...', 'kwtwwwwwk...', '.kwwwwwk....', '..kkkkk.....'],
    vt_pano: ['............', '.kkkkkkkkkk.', 'ktttttttttTk', 'kttkkkkkttTk', 'kttkssskttTk', 'kttkssskttTk', 'kttkkkkkttTk', 'ktttttttttTk', 'ktTttTttTtTk', '.kkTkkTkkkk.', '...k..k.....', '............'],
    vt_caneta: ['.........kk.', '........kVvk', '.......kVvvk', '......kVvvk.', '.....kVvvk..', '....kVvvk...', '...kVvvk....', '..kwvvk.....', '..kwwk......', '.kvkk.......', '.kk.........', '............'],
    vt_bisturi: ['..........k.', '.........kwk', '........kwxk', '.......kwxk.', '......kwxk..', '.....kkxk...', '....kzkk....', '...kzZk.....', '..kzZk......', '.kzZk.......', 'kzZk........', '.kk.........'],
    vt_afastador: ['.kk......kk.', 'kzzk....kzzk', 'kzkk....kkzk', 'kzk......kzk', '.kzk....kzk.', '..kzk..kzk..', '...kzkkzk...', '....kyyk....', '...kzkkzk...', '..kzk..kzk..', '.kzzk..kzzk.', '..kk....kk..'],
    vt_pinca: ['.....kk.....', '....kzzk....', '....kzzk....', '...kzkkzk...', '...kzkkzk...', '..kzk..kzk..', '..kzk..kzk..', '..kzk..kzk..', '..kzk..kzk..', '...kzkkzk...', '...kZkkZk...', '....k..k....'],
    vt_osso: ['........kkk.', '.......kcck.', '.......kcckk', '......kccccc', '.....kcccckk', '....kcecck..', '...kcecck...', 'kkkcecck....', 'ccccecck....', 'kkccck......', '.kcck.......', '.kkk........'],
    vt_furadeira: ['............', '............', 'kkkkkkk.....', 'kbbbbbbkkkkk', 'kbaabbbzzxxk', 'kbbbbbbkkkkk', 'kkBBkkk.....', '.kBBk.......', '.kBBk.......', '.kyyyk......', '.kyyyk......', '..kkk.......'],
    vt_sutura: ['..........k.', '.kkk.....kxk', 'krrrk...kxk.', 'krkrk..kxk..', '.k.krkkxk...', '....krxk....', '....kxkrk...', '...kxk.krkk.', '..kxk...krrk', '.kxk.....kk.', '.kk.........', '............'],
    vt_curativo: ['.......kkk..', '......kSssk.', '.....kSsssk.', '....kwwSssk.', '...kwrwwSk..', '..kwrrrwk...', '.kSwwrwk....', 'ksSSwwk.....', 'kssssk......', '.kssk.......', '..kk........', '............'],
    vt_pausa: ['............', '............', '..kkk.kkk...', '..kwk.kwk...', '..kwk.kwk...', '..kwk.kwk...', '..kwk.kwk...', '..kwk.kwk...', '..kkk.kkk...', '............', '............', '............'],
    vt_som: ['............', '.....kk...k.', '....kwk.k..k', '.kkkwwk..k.k', '.kwwwwk..k.k', '.kwwwwk..k.k', '.kkkwwk..k.k', '....kwk.k..k', '.....kk...k.', '............', '............', '............'],
    vt_mudo: ['............', '.....kk.....', '....kwk.r..r', '.kkkwwk..rr.', '.kwwwwk..rr.', '.kwwwwk.r..r', '.kkkwwk.....', '....kwk.....', '.....kk.....', '............', '............', '............'],
    vt_cavalo: ['....kk.k....', '....kmkmk...', '...kmmmmmk..', '..kMmmmmmmk.', '.kMmmkwmmmmk', '.kMmmmmmmsSk', 'kMMmmmkkssk.', 'kMmmmmk.kk..', 'kMmmmmk.....', 'kMmmmmmk....', '.kkkkkkk....', '............'],
  };
  for (const k in IC) A.novoIcone(k, IC[k]);

  /* ================================================================ a sala e a mesa (pintadas uma vez por tamanho) */
  // w × h; mesaY = onde começa o tampo (em px)
  Cena.sala = function (w, h, mesaY) {
    const c = Bio.mk(w, h), g = c.getContext('2d');
    // a parede de azulejos verde-água
    R(g, 0, 0, w, mesaY, '#5fa3a0');
    for (let y = 0; y < mesaY; y += 14) for (let x = -((y / 14) % 2) * 9; x < w; x += 18) { R(g, x, y, 17, 13, ((x * 7 + y * 3) & 63) < 9 ? '#76b5b0' : '#6caca8'); R(g, x, y, 17, 1, '#8cc6c0'); }
    // o foco cirúrgico e o cone de luz (em degraus, sem degradê)
    const cx = Math.round(w * 0.56);
    g.fillStyle = 'rgba(255,246,200,0.16)';
    for (let y = 0; y < mesaY; y++) { const m = 24 + y * 0.75; g.fillRect(Math.round(cx - m), y, Math.round(m * 2), 1); }
    Bio.disco(g, cx, -10, 24, '#2b4a55'); Bio.disco(g, cx, -11, 22, '#c9d6da'); Bio.disco(g, cx, -8, 15, '#fff6cf');
    // o tampo de inox com o colchonete azul
    R(g, 0, mesaY, w, h - mesaY, '#8fa4ad'); R(g, 0, mesaY, w, 2, '#d7e3e6'); R(g, 0, mesaY - 1, w, 1, '#2d444d');
    const py = mesaY + 7, ph = h - py - 11;
    R(g, 5, py, w - 10, ph, '#24506b'); R(g, 6, py + 1, w - 12, ph - 2, '#4a8fb4'); R(g, 6, py + 1, w - 12, 2, '#7dbcd8'); R(g, 6, py + ph - 4, w - 12, 3, '#35708f');
    for (let x = 30; x < w - 12; x += 34) R(g, x, py + 4, 1, ph - 9, '#3f7fa1');
    R(g, 0, h - 8, w, 8, '#5d717b'); R(g, 0, h - 8, w, 1, '#c3d2d7'); R(g, 0, h - 7, w, 1, '#2d444d');
    return c;
  };
  // a sombra do paciente no colchonete (k: menor quando ele está no ar)
  Cena.sombra = function (g, cx, cy, rx, ry, k) {
    g.fillStyle = 'rgba(16,36,56,0.38)';
    for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * k * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry)))); g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2, 1); }
  };

  /* ================================================================ os painéis do lado */
  // a moldura de um aparelho, com a tela escura por dentro; devolve [x, y, w, h] da tela
  Cena.aparelho = function (g, x, y, w, h, tela) {
    R(g, x + 1, y, w - 2, h, '#141018'); R(g, x, y + 1, w, h - 2, '#141018');
    R(g, x + 1, y + 1, w - 2, h - 2, '#d9e2e4'); R(g, x + 1, y + h - 3, w - 2, 2, '#93a5ab'); R(g, x + 1, y + 1, w - 2, 1, '#ffffff');
    R(g, x + 3, y + 3, w - 6, h - 6, '#141018'); R(g, x + 4, y + 4, w - 8, h - 8, tela || '#0f2a30');
    return [x + 4, y + 4, w - 8, h - 8];
  };
  // o eletro: e = { x: a coluna da varredura, dados: a altura de cada coluna }
  Cena.ecg = function (g, r, e, bpm, alerta) {
    const [x, y, w, h] = r, cor = alerta ? '#ff6b5e' : '#5dffa0', m = y + Math.round(h * 0.68), amp = h * 0.5;
    g.fillStyle = 'rgba(93,255,160,0.1)';
    for (let i = 8; i < w; i += 8) g.fillRect(x + i, y, 1, h);
    for (let j = 6; j < h; j += 6) g.fillRect(x, y + j, w, 1);
    let ant = null;
    for (let i = 0; i < w; i++) {
      const d = (Math.floor(e.x) - i + w) % w;
      if (d > w - 7) { ant = null; continue; }
      const v = m - Math.round((e.dados[i] || 0) * amp), y0 = ant == null ? v : Math.min(v, ant), y1 = ant == null ? v : Math.max(v, ant);
      g.globalAlpha = d > w * 0.6 ? 0.45 : 1; g.fillStyle = d < 2 ? '#ffffff' : cor; g.fillRect(x + i, y0, 1, y1 - y0 + 1); ant = v;
    }
    g.globalAlpha = 1;
    DL.MG.escreve(g, String(Math.round(bpm)), x + w - 2, y + 2, cor, { alinha: 'd', contorno: '#0f2a30' });
  };
  // a forma de uma batida (f de 0 a 1): P, QRS, T
  Cena.onda = (f) => (f < 0.06 ? 0 : f < 0.14 ? 0.14 * Math.sin(((f - 0.06) / 0.08) * Math.PI) : f < 0.2 ? 0 : f < 0.225 ? -0.15 : f < 0.26 ? 1 : f < 0.29 ? -0.32 : f < 0.42 ? 0 : f < 0.58 ? 0.24 * Math.sin(((f - 0.42) / 0.16) * Math.PI) : 0);
  // o conforto do paciente: dez gominhos
  Cena.conforto = function (g, x, y, w, v, t) {
    const cor = v > 60 ? ['#25744c', '#55b552', '#b2e878'] : v > 30 ? ['#d6812a', '#f6c443', '#fff0a6'] : ['#a8233a', '#e04a3f', '#ff9a78'];
    A.icone(g, 'coracao', x, y - 1 - (v <= 30 && Math.floor(t * 4) % 2 ? 1 : 0));
    const bx = x + 14, bw = w - 14, n = 10, p = (bw - 2) / n;
    R(g, bx, y, bw, 9, '#141018'); R(g, bx + 1, y + 1, bw - 2, 7, '#2b2f3e');
    for (let i = 0; i < n; i++) {
      const cheio = Math.max(0, Math.min(1, (v - i * 10) / 10)), x0 = Math.round(bx + 1 + i * p), x1 = Math.round(bx + 1 + (i + 1) * p) - 1, ww = Math.round((x1 - x0) * cheio);
      if (ww > 0) { R(g, x0, y + 1, ww, 7, cor[1]); R(g, x0, y + 1, ww, 2, cor[2]); R(g, x0, y + 7, ww, 1, cor[0]); }
    }
  };

  /* ================================================================ a LAMBIDA na tela (k: 0 sobe … 1 some; s: lado) e a baba que fica */
  Cena.lambida = function (g, W, H, k, s) {
    const v = Math.sin(k * Math.PI), hw = Math.round(Math.min(W * 0.2, 62)), topo = Math.round(H * (1 - 0.88 * v));
    for (let y = topo; y < H; y++) {
      const d = y - topo, w = Math.round(d < hw ? Math.sqrt(hw * hw - (hw - d) * (hw - d)) : hw + Math.min(10, (d - hw) * 0.06)), x = Math.round(W / 2 + s * (W * 0.16 * (k - 0.5)) * (1 - d / H) + s * 8);
      R(g, x - w - 2, y, 2 * w + 4, 1, '#7a2a44'); if (d < 2) continue;
      R(g, x - w, y, 2 * w, 1, '#f08a94'); R(g, x - w, y, Math.round(w * 0.3), 1, '#d96a7c'); R(g, x + Math.round(w * 0.25), y, Math.round(w * 0.38), 1, '#ffb0b4'); if (d > hw * 0.5) R(g, x - 2, y, 3, 1, '#c9566a');
    }
  };
  // a marca molhada: uma faixa larga e macia, com brilhos e gotas escorrendo (b.v: 4 segundos até secar)
  Cena.baba = function (g, W, H, b) {
    const hw = Math.round(Math.min(W * 0.2, 62) * 0.86), y0 = Math.round(H * 0.15), y1 = Math.round(H * 0.94), v = Math.min(1, b.v), meio = (y) => Math.round(W / 2 + b.s * 8 + Math.sin(y * 0.021 + b.s) * 5);
    const faixa = (k, alfa) => { g.globalAlpha = alfa * v; for (let y = y0; y < y1; y++) { const d = y - y0, e = y1 - y, r = hw * k, w = Math.round(d < r ? Math.sqrt(r * r - (r - d) * (r - d)) : e < 14 ? r * (0.75 + e / 56) : r); R(g, meio(y) - w, y, 2 * w, 1, '#dff6ff'); } };
    faixa(1, 0.17); faixa(0.84, 0.12);
    g.globalAlpha = 0.5 * v; for (const [o, a, c] of [[-0.62, 0.1, 0.34], [-0.5, 0.06, 0.12], [0.58, 0.4, 0.62]]) for (let y = Math.round(y0 + (y1 - y0) * a); y < y0 + (y1 - y0) * c; y++) R(g, meio(y) + Math.round(hw * o), y, 2, 1, '#ffffff');
    g.globalAlpha = 0.75 * v; for (let i = 0; i < 6; i++) { const n = (i * 0.37 + 0.13) % 1, x = Math.round(W / 2 + b.s * 8 + (n * 2 - 1) * hw * 0.9), y = Math.round(y0 + (y1 - y0) * (0.3 + 0.5 * ((i * 0.61) % 1)) + (4 - b.v) * (5 + 9 * n)), r = 2 + (i % 3); Bio.disco(g, x, y, r + 1, '#8fc9e0'); Bio.disco(g, x, y, r, '#e9fbff'); R(g, x - 1, y - r + 1, 1, 1, '#ffffff'); }
    g.globalAlpha = 1;
  };
})();
