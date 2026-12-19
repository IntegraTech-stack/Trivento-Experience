/* Trivento Experience — DRONE DE PRECISÃO · o CENÁRIO do campo experimental, as PARTÍCULAS e os ícones do HUD (DL.Drone.Cenario).
   Mesmo pincel (Vet.Tinta). O cenário fica dessaturado (fundo calmo), para o mapa e o drone serem as coisas fortes (moodboard D5).

     Cenario.heliponto()           40 × 40: a lona da base com o H e as estacas
     Cenario.estacao(f, carga)     28 × 20: a estação de bateria (3 baterias, LEDs de carga andando) · carga 0..3 baterias cheias
     Cenario.galao(carga)          12 × 14: o galão de recarga, com a cor do produto no rótulo
     Cenario.arvore(v)             36 × 36: a copa vista de cima (2 variantes)
     Cenario.poste()               14 × 14: o poste com a cruzeta (os fios o jogo puxa com Cenario.fio)
     Cenario.fio(g, x0, y0, x1, y1)  o fio entre dois postes (1 px, com a barriga caída)
     Cenario.meteo(f)              22 × 22: a estação meteorológica (anemômetro de 3 conchas girando e painel solar)
     Cenario.pluviometro()         8 × 8
     Cenario.placa(n)              18 × 14: a placa da parcela na estaca (n = número da parcela, 1..9)
     Cenario.galpao(w, h)          o telhado de zinco visto de cima · Cenario.estufa(w, h) a estufa (plástico com reflexo)
     Cenario.biruta(forca, f, lado)  a biruta da fase 1 (Agro.Lavoura.biruta, já aprovada)
     Cenario.particula(tipo, f, carga)  gota · nevoa (3) · deriva (3) · poeira (3) · brilho (2)
   HUD: os ícones 12 × 12 do jogo (MG.registraIcones): dr_drone, dr_subir, dr_descer, dr_gota, dr_bateria, dr_tanque, dr_vento,
        dr_mapa, dr_base; e Cenario.pilha(g, x, y, w, h, frac, cor) (o medidor em blocos de 6 px com vão de 1 px) e
        Cenario.altimetro(g, x, y, alt) (3 degraus, o ativo aceso). */
(function () {
  'use strict';
  const DL = window.DL, Dr = (DL.Drone = DL.Drone || {}), Tinta = DL.Vet.Tinta, F = Tinta.F;
  const GUARDA = new Map();
  function guarda(k, fazer) { let c = GUARDA.get(k); if (!c) { c = fazer(); if (GUARDA.size > 200) GUARDA.delete(GUARDA.keys().next().value); GUARDA.set(k, c); } return c; }
  const rnd = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const CARGAS = () => Dr.Arte.CARGAS;

  const P = {
    lona: ['#2a3a34', '#3a4e46', '#4c645a', '#68827a'], lonaL: '#18221e', faixa: '#e8b830', branco: ['#b8bcc0', '#dfe2e4', '#f6f7f8', '#ffffff'],
    caixa: ['#3a3e48', '#555b68', '#737a88', '#9aa2b0'], caixaL: '#1e2028', bat: ['#26282e', '#3a3e46', '#565c66', '#7a808a'],
    led: ['#3dff8a', '#ffd166', '#ff3b4a', '#2a3a30'],
    copa: ['#1e4a2c', '#2e6a3a', '#4a8c46', '#7ab460'], copaL: '#12301c', fruto: '#e8603a',
    madeira: ['#4a3020', '#6e4a30', '#94683e', '#b88a58'], madeiraL: '#2a1a10', metal: ['#5a606a', '#868d98', '#b4bac4', '#e0e4ea'], metalL: '#2e3238',
    painel: ['#1c2c5a', '#2c4a8a', '#4a72b8', '#8ab0e8'], zinco: ['#7c848c', '#9aa2aa', '#b8c0c6', '#d8dde2'], zincoL: '#4a5058',
    estufa: ['#c8d8dc', '#dfecee', '#eef6f8', '#ffffff'], estufaL: '#7e9298', placa: ['#c8c4b8', '#ece8dc', '#ffffff', '#ffffff'],
  };

  /* ================================================================ a BASE */
  function heliponto() {
    return guarda('hp', () => {
      const T = new Tinta(40, 40);
      T.forma((x, y) => Math.max(Math.abs(x - 20) - 17, Math.abs(y - 20) - 17) - 0.5, [1, 1, 39, 39], P.lona, { R: 3 });
      T.contorno(P.lonaL);
      // a borda amarela tracejada, o H branco e as 4 estacas nos cantos
      for (let i = 4; i < 36; i++) if (Math.floor(i / 3) % 2 === 0) { T.ponto(i, 5, P.faixa); T.ponto(i, 34, P.faixa); T.ponto(5, i, P.faixa); T.ponto(34, i, P.faixa); }
      for (let y = 12; y <= 27; y++) for (const x of [13, 14, 15, 24, 25, 26]) T.ponto(x, y, x === 13 || x === 24 ? P.branco[1] : P.branco[2]);
      for (let x = 16; x <= 23; x++) for (const y of [19, 20]) T.ponto(x, y, y === 19 ? P.branco[2] : P.branco[1]);
      for (const [x, y] of [[2, 2], [37, 2], [2, 37], [37, 37]]) { T.ponto(x, y, P.madeira[2]); T.ponto(x + (x < 20 ? 1 : -1), y + (y < 20 ? 1 : -1), P.madeira[0]); }
      return T.canvas();
    });
  }
  function estacao(f, cheias) {
    f = (f | 0) % 4; cheias = Math.max(0, Math.min(3, cheias == null ? 3 : cheias | 0));
    return guarda('es|' + f + cheias, () => {
      const T = new Tinta(28, 20);
      T.forma((x, y) => Math.max(Math.abs(x - 14) - 12, Math.abs(y - 10) - 7.5), [1, 1, 27, 19], P.caixa, { R: 3 });
      for (let i = 0; i < 3; i++) T.forma((x, y) => Math.max(Math.abs(x - (7 + i * 7)) - 2.4, Math.abs(y - 9) - 4.6), [3 + i * 7, 3, 11 + i * 7, 15], P.bat, { R: 2 });
      T.contorno(P.caixaL);
      // os LEDs embaixo de cada bateria: verde cheia; a que está carregando anda (amarelo)
      for (let i = 0; i < 3; i++) { const cheia = i < cheias, carrega = i === cheias; T.ponto(7 + i * 7, 16, cheia ? P.led[0] : carrega ? (f % 2 ? P.led[1] : P.led[3]) : P.led[3]); T.ponto(6 + i * 7, 5, P.rosa || '#fe0178'); }
      // o raio na tampa
      for (const [x, y] of [[24, 5], [23, 6], [24, 6], [25, 6], [24, 7]]) T.ponto(x, y, P.faixa);
      return T.canvas();
    });
  }
  function galao(carga) {
    return guarda('ga|' + (carga || ''), () => {
      const T = new Tinta(12, 14), rot = carga ? CARGAS()[carga] : P.branco;
      T.forma((x, y) => Math.max(Math.abs(x - 6) - 4.4, Math.abs(y - 8) - 5), [1, 2, 11, 13], P.branco, { R: 3 });
      T.el(8, 3, 1.6, 1.4, P.bat, { R: 1 });
      T.contorno('#4a4e56');
      for (let y = 7; y <= 10; y++) for (let x = 3; x <= 8; x++) T.ponto(x, y, y === 7 ? rot[3] : y === 10 ? rot[1] : rot[2]);
      return T.canvas();
    });
  }

  /* ================================================================ os OBSTÁCULOS */
  function arvore(v) {
    v = (v | 0) & 1;
    return guarda('ar|' + v, () => {
      const T = new Tinta(36, 36);
      const bolhas = [[18, 18, 10], [11 + v * 2, 14, 7], [25, 13 + v, 6.5], [24, 24, 7], [12, 24 - v, 6.5]];
      T.forma(F.une(3, ...bolhas.map(([x, y, r]) => F.el(x, y, r, r * 0.95))), [1, 1, 35, 35], P.copa, { R: 9 });
      // os tufos de folha de cima (mais claros) dão a textura da copa
      for (let i = 0; i < 7; i++) { const a = rnd(i + v * 9) * 6.28, d = 4 + rnd(i * 3) * 6, x = 16 + Math.cos(a) * d, y = 16 + Math.sin(a) * d; T.forma(F.el(x, y, 3, 2.6), [x - 4, y - 4, x + 4, y + 4], P.copa, { R: 3.4, luz: 0.12 }); }
      T.contorno(P.copaL);
      for (let i = 0; i < 4; i++) { const x = 10 + Math.floor(rnd(i * 5 + v) * 16), y = 9 + Math.floor(rnd(i * 7 + v) * 16); if (T.px[y * 36 + x]) T.ponto(x, y, P.fruto); }
      return T.canvas();
    });
  }
  function poste() {
    return guarda('po', () => {
      const T = new Tinta(14, 14);
      T.forma(F.tubo(2, 7, 12, 7, 1, 1), [0, 4, 14, 10], P.madeira, { R: 1 });
      T.el(7, 7, 2.6, 2.6, P.madeira, { R: 2.6 });
      T.contorno(P.madeiraL);
      for (const x of [2, 7, 12]) T.ponto(x, 6, '#e0e4ea');
      return T.canvas();
    });
  }
  // o fio: 1 px escuro, com uma barriga caída no meio (vista de cima, a sombra dele fica ao lado)
  function fio(g, x0, y0, x1, y1) {
    const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0)));
    for (let i = 0; i <= n; i++) {
      const u = i / n, b = Math.sin(u * Math.PI) * 3, x = Math.round(x0 + (x1 - x0) * u), y = Math.round(y0 + (y1 - y0) * u + b);
      g.fillStyle = '#26222a'; g.fillRect(x, y, 1, 1);
      g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x + 3, y + 5, 1, 1);
    }
  }
  function meteo(f) {
    f = (f | 0) % 3;
    return guarda('me|' + f, () => {
      const T = new Tinta(22, 22);
      // o painel solar (inclinado para o norte: aparece como retângulo azul com as células)
      T.forma((x, y) => Math.max(Math.abs(x - 15) - 4.5, Math.abs(y - 16) - 3), [9, 11, 21, 21], P.painel, { R: 2 });
      // o mastro e o anemômetro: 3 braços com conchas, girando
      T.el(9, 9, 1.4, 1.4, P.metal, { R: 1.4 });
      for (let i = 0; i < 3; i++) { const a = f * 0.7 + i * 2.094, x = 9 + Math.cos(a) * 5.2, y = 9 + Math.sin(a) * 5.2; T.forma(F.tubo(9, 9, x, y, 0.5, 0.5), [2, 2, 16, 16], P.metal, { R: 1 }); T.el(x, y, 1.6, 1.6, P.branco, { R: 1.6 }); }
      T.contorno(P.metalL);
      for (const x of [12, 15, 18]) for (let y = 14; y <= 18; y++) T.ponto(x, y, P.painel[0]);
      return T.canvas();
    });
  }
  function pluviometro() {
    return guarda('pl', () => { const T = new Tinta(8, 8); T.el(4, 4, 2.6, 2.6, P.metal, { R: 2.6 }); T.el(4, 4, 1.3, 1.3, P.bat, { R: 1 }); T.contorno(P.metalL); return T.canvas(); });
  }
  function placa(n) {
    return guarda('pc|' + n, () => {
      const T = new Tinta(18, 14);
      T.forma(F.tubo(9, 9, 9, 13, 0.8, 0.8), [7, 8, 11, 14], P.madeira, { R: 1 });
      T.forma((x, y) => Math.max(Math.abs(x - 9) - 7, Math.abs(y - 5.5) - 4), [1, 1, 17, 10], P.placa, { R: 2 });
      T.contorno('#3a3e48');
      // a faixa verde da faculdade e o número em 3 × 5
      for (let x = 3; x <= 15; x++) T.ponto(x, 3, '#0f7a50');
      const DIG = { 1: ['.k.', 'kk.', '.k.', '.k.', 'kkk'], 2: ['kk.', '..k', '.k.', 'k..', 'kkk'], 3: ['kk.', '..k', '.k.', '..k', 'kk.'], 4: ['k.k', 'k.k', 'kkk', '..k', '..k'], 5: ['kkk', 'k..', 'kk.', '..k', 'kk.'], 6: ['.kk', 'k..', 'kkk', 'k.k', 'kkk'], 7: ['kkk', '..k', '.k.', '.k.', '.k.'], 8: ['kkk', 'k.k', 'kkk', 'k.k', 'kkk'], 9: ['kkk', 'k.k', 'kkk', '..k', 'kk.'] };
      (DIG[n] || DIG[1]).forEach((l, y) => [...l].forEach((c, x) => { if (c === 'k') T.ponto(8 + x, 4 + y, '#2b2231'); }));
      T.ponto(4, 5, '#0f7a50'); T.ponto(5, 6, '#0f7a50'); T.ponto(4, 7, '#0f7a50');
      return T.canvas();
    });
  }
  function galpao(w, h) {
    return guarda('gp|' + w + 'x' + h, () => {
      const T = new Tinta(w, h);
      T.forma((x, y) => Math.max(Math.abs(x - w / 2) - (w / 2 - 1.5), Math.abs(y - h / 2) - (h / 2 - 1.5)), [0, 0, w, h], P.zinco, { R: 4 });
      T.contorno(P.zincoL);
      // as ondas do zinco (a cada 3 px) e a cumeeira no meio
      for (let x = 3; x < w - 2; x += 3) for (let y = 2; y < h - 2; y++) T.ponto(x, y, P.zinco[0]);
      for (let x = 2; x < w - 2; x++) { T.ponto(x, Math.floor(h / 2), P.zinco[3]); T.ponto(x, Math.floor(h / 2) + 1, P.zinco[0]); }
      return T.canvas();
    });
  }
  function estufa(w, h) {
    return guarda('et|' + w + 'x' + h, () => {
      const T = new Tinta(w, h);
      T.forma((x, y) => Math.max(Math.abs(x - w / 2) - (w / 2 - 1.5), Math.abs(y - h / 2) - (h / 2 - 1.5)), [0, 0, w, h], P.estufa, { R: 3 });
      T.contorno(P.estufaL);
      for (let x = 6; x < w - 2; x += 6) for (let y = 2; y < h - 2; y++) T.ponto(x, y, P.estufaL);
      // o reflexo branco em diagonal
      for (let i = 0; i < Math.min(w, h); i++) for (const o of [0, 1, 7]) { const x = Math.floor(w * 0.18) + i + o, y = 2 + i; if (x < w - 2 && y < h - 2) T.ponto(x, y, '#ffffff'); }
      return T.canvas();
    });
  }

  /* ================================================================ as PARTÍCULAS */
  function particula(tipo, f, carga) {
    f = f | 0;
    return guarda('pt|' + tipo + f + (carga || ''), () => {
      const cor = carga ? CARGAS()[carga] : ['#9fc8e8', '#c8ecff', '#e6f8ff', '#ffffff'];
      const c = document.createElement('canvas'), n = tipo === 'deriva' ? 9 : tipo === 'poeira' ? 13 : 5; c.width = c.height = n;
      const g = c.getContext('2d'), p = (x, y, k) => { g.fillStyle = k; g.fillRect(x, y, 1, 1); }, m = (n - 1) / 2;
      if (tipo === 'gota') { p(2, 1, cor[3]); p(2, 2, cor[2]); p(1, 2, cor[1]); p(2, 3, cor[1]); }
      else if (tipo === 'nevoa') { const r = [1, 1.6, 2][f % 3]; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (Math.hypot(x - m, y - m) <= r && (x + y + f) % 2 === 0) p(x, y, cor[2]); }
      else if (tipo === 'deriva') { const r = [2.2, 3.2, 4][f % 3]; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.hypot(x - m, y - m); if (d <= r && ((x + y) % 2 === 0 || d < r * 0.4)) p(x, y, d < r * 0.5 ? cor[2] : cor[1]); } }
      else if (tipo === 'poeira') { const r = [2.5, 4, 5.5][f % 3]; for (let a = 0; a < 16; a++) { const x = Math.round(m + Math.cos(a * 0.39) * r), y = Math.round(m + Math.sin(a * 0.39) * r * 0.8); if ((a + f) % 2 === 0) p(x, y, ['#d8c8a0', '#c0aa80', '#a89068'][f % 3]); } }
      else if (tipo === 'brilho') { const k = f % 2 ? '#ffe8a3' : '#ffffff'; p(2, 0, k); p(2, 4, k); p(0, 2, k); p(4, 2, k); p(2, 2, '#ffffff'); if (f % 2 === 0) { p(2, 1, k); p(1, 2, k); p(3, 2, k); p(2, 3, k); } }
      return c;
    });
  }

  /* ================================================================ HUD */
  // os ícones 12 × 12 (letras da paleta comum: k contorno, w branco, y amarelo, a azul-claro, b azul, l verde-claro, g verde,
  // r vermelho, z cinza, x cinza-claro, o laranja, p vermelho-claro, c creme)
  const ICONES = {
    dr_drone: ['.kk......kk.', 'kxxk....kxxk', 'kxxkk..kkxxk', '.kk.kkkk.kk.', '....kccck...', '...kcbbck...', '...kcbbck...', '....kccck...', '.kk.kkkk.kk.', 'kxxkk..kkxxk', 'kxxk....kxxk', '.kk......kk.'],
    dr_subir: ['.....kk.....', '....kyyk....', '...kyyyyk...', '..kyyyyyyk..', '.kyyyyyyyyk.', 'kkkkyyyykkkk', '...kyyyyk...', '...kyyyyk...', '...kyyyyk...', '...kyyyyk...', '...kkkkkk...', '............'],
    dr_descer: ['............', '...kkkkkk...', '...kyyyyk...', '...kyyyyk...', '...kyyyyk...', '...kyyyyk...', 'kkkkyyyykkkk', '.kyyyyyyyyk.', '..kyyyyyyk..', '...kyyyyk...', '....kyyk....', '.....kk.....'],
    dr_gota: ['.....kk.....', '.....kk.....', '....kaak....', '....kaak....', '...kaaaak...', '..kawaaaak..', '..kwaaaaak..', '.kawaaaaabk.', '.kaaaaaaabk.', '.kaaaaaabbk.', '..kabbbbbk..', '...kkkkkk...'],
    dr_bateria: ['....kkkk....', '...kzzzzk...', '.kkkkkkkkkk.', '.kxxxxxxxxk.', '.kllllllllk.', '.kllllllllk.', '.kllllllllk.', '.kggggggggk.', '.kllllllllk.', '.kggggggggk.', '.kkkkkkkkkk.', '............'],
    dr_tanque: ['....kkkk....', '...kzzzzk...', '..kkkkkkkk..', '.kxxxxxxxxk.', 'kxxxxxxxxxxk', 'kaaaaaaaaaak', 'kaawaaaaaaak', 'kaaaaaaaaaak', 'kbbbbbbbbbbk', '.kbbbbbbbbk.', '..kkkkkkkk..', '............'],
    dr_vento: ['............', '.kkkkkk.....', 'kwwwwwwk....', '.kkkkkkwk...', '.......kk...', 'kkkkkkkkkk..', 'kwwwwwwwwwk.', '.kkkkkkkkwk.', '........kk..', '.kkkk.......', 'kwwwwk......', '.kkkk.......'],
    dr_mapa: ['............', 'kkkkkkkkkkkk', 'kgglllyyook.', 'kgglllyyook.', 'kggglllyyrk.', 'kggglllyyrk.', 'kgggglllyyk.', 'kgggglllyyk.', 'kggggglllyk.', 'kkkkkkkkkkkk', '............', '............'],
    dr_base: ['............', '.kkkkkkkkkk.', '.kzzzzzzzzk.', '.kzwzzzzwzk.', '.kzwzzzzwzk.', '.kzwwwwwwzk.', '.kzwzzzzwzk.', '.kzwzzzzwzk.', '.kzzzzzzzzk.', '.kkkkkkkkkk.', '............', '............'],
  };
  if (DL.MG && DL.MG.registraIcones) DL.MG.registraIcones(ICONES);
  // o medidor em blocos (6 px com 1 px de vão): frac 0..1, cor do cheio
  function pilha(g, x, y, w, h, frac, cor, corVazio) {
    const n = Math.max(1, Math.floor((w + 1) / 7)), cheios = frac * n;
    g.fillStyle = '#1b1422'; g.fillRect(x - 1, y - 1, n * 7 + 1, h + 2);
    for (let i = 0; i < n; i++) {
      const bx = x + i * 7, k = cheios - i;
      g.fillStyle = corVazio || '#3a3346'; g.fillRect(bx, y, 6, h);
      if (k > 0) { g.fillStyle = cor; g.fillRect(bx, y + (k < 0.5 ? Math.ceil(h / 2) : 0), 6, k < 0.5 ? Math.floor(h / 2) : h); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(bx, y, 6, 1); }
    }
    return n * 7;
  }
  // o altímetro: 3 degraus de largura crescente, o da altura atual aceso (o drone pequeno ao lado é o ícone)
  function altimetro(g, x, y, alt) {
    const a = Math.round(alt);
    for (let i = 0; i < 3; i++) {
      const w = 6 + i * 3, yy = y + (2 - i) * 5, on = a === i + 1;
      g.fillStyle = '#1b1422'; g.fillRect(x - 1, yy - 1, w + 2, 5);
      g.fillStyle = on ? ['#ff6fb3', '#ffd166', '#7cc0f4'][i] : '#3a3346'; g.fillRect(x, yy, w, 3);
      if (on) { g.fillStyle = '#ffffff'; g.fillRect(x, yy, w, 1); }
    }
  }

  const biruta = (forca, f, lado) => DL.Agro.Lavoura.biruta(forca, f, lado);
  Dr.Cenario = { heliponto, estacao, galao, arvore, poste, fio, meteo, pluviometro, placa, galpao, estufa, biruta, particula, pilha, altimetro, ICONES, PALETA: P, solta: () => GUARDA.clear() };
})();
