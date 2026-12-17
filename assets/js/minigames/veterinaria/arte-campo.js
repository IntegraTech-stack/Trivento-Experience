/* Trivento Experience — VETERINÁRIA · a arte do CAMPO CIRÚRGICO (DL.Vet.Campo): o pano estéril com a janela, a pele, a linha
   de corte e as ferramentas na mão. Interior estilizado e amigável: cores macias, nada de sangue.
   As medidas são as unidades do cachorro deitado (arte-cao.js); cam = { Z, ox, oy } leva para os px da cena. */
(function () {
  'use strict';
  const DL = window.DL, Vet = DL.Vet, Cao = Vet.Cao, Tinta = Vet.Tinta, F = Tinta.F, CFG = Vet.CFG, R = DL.Bio ? DL.Bio.R : null;
  const Campo = (Vet.Campo = {});
  const caixa = (x, y, w, h, r) => (px, py) => { const dx = Math.abs(px - x - w / 2) - w / 2 + r, dy = Math.abs(py - y - h / 2) - h / 2 + r; return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r; };
  Campo.caixa = caixa;
  const PANO = ['#1f6f78', '#2f939a', '#4db3b5', '#86d6d2'];

  // roda fn com um desenho novo do tamanho da cena, na escala da câmera; devolve o canvas
  function pinta(w, h, cam, fn) { const T = new Tinta(w, h); T.em(-cam.ox * cam.Z, -cam.oy * cam.Z, 0, cam.Z, cam.Z, () => fn(T)); return T.canvas(); }
  Campo.pinta = pinta;

  // a pele tosada que aparece na janela, com as costelas marcando de leve
  Campo.pele = (w, h, cam) => pinta(w, h, cam, (T) => {
    const J = CFG.CAMPO, P = Cao.PELE;
    T.forma(caixa(J.x, J.y, J.w, J.h, 7), [J.x - 1, J.y - 1, J.x + J.w + 1, J.y + J.h + 1], P[1], { id: 1 });
    T.el(J.x + J.w * 0.42, J.y + J.h * 0.3, J.w * 0.52, J.h * 0.42, P[2], { so: 1 });
    for (let i = 0; i < 5; i++) { const x = J.x + 14 + i * 23; T.traco([[x + 9, J.y - 4], [x + 2, J.y + J.h * 0.45], [x - 9, J.y + J.h + 4]], 5, '#f7c8b2', { so: 1 }); T.traco([[x + 13, J.y - 4], [x + 6, J.y + J.h * 0.45], [x - 5, J.y + J.h + 4]], 1.3, '#e8ac96', { so: 1 }); }
  });
  // o pano por cima do barrigão, com a janela vazada (a borda branca adesiva)
  Campo.pano = (w, h, cam, raca) => pinta(w, h, cam, (T) => {
    const J = CFG.CAMPO, tr = Cao.tronco(raca, 3), liso = tr.liso, furo = caixa(J.x, J.y, J.w, J.h, 7), lado = (x) => Math.abs(x - 157) - 76;
    const corpo = (x, y) => Math.min(Math.max(tr(x, y) - 3, lado(x)), caixa(82, 104, 150, 47, 5)(x, y));
    const f = (x, y) => Math.max(corpo(x, y), -furo(x, y)); f.liso = (x, y) => liso(x, y) - 10;
    T.forma(f, [76, 20, 240, 156], PANO, { R: 46, linha: '#17505a', id: 1 });
    // as dobras caindo
    for (const [x, a, b] of [[92, 120, 149], [118, 132, 150], [147, 131, 150], [178, 133, 150], [206, 130, 150], [222, 112, 149]]) { T.traco([[x, a], [x + 2, (a + b) / 2], [x - 1, b]], 2, PANO[0], { so: 1 }); T.traco([[x + 3, a + 3], [x + 5, (a + b) / 2], [x + 2, b]], 1.3, PANO[2], { so: 1 }); }
    T.forma((x, y) => Math.max(furo(x, y) - 4.5, -furo(x, y)), [J.x - 6, J.y - 6, J.x + J.w + 6, J.y + J.h + 6], '#eef6f4', { so: 1 });
    T.forma((x, y) => Math.max(furo(x, y) - 1.2, -furo(x, y)), [J.x - 3, J.y - 3, J.x + J.w + 3, J.y + J.h + 3], '#17505a', { so: 1 });
    T.contorno('#123f48');
  });

  /* ================================================================ a linha de corte */
  // acompanha as costelas, com uma curvinha; devolve pontos a cada ~1 unidade: [x, y]
  Campo.linha = (function () {
    const J = CFG.CAMPO, a = [J.x + 22, J.y + 52], c = [J.x + 56, J.y + 18], d = [J.x + 74, J.y + 62], b = [J.x + 103, J.y + 27], L = [];
    let ult = null;
    for (let i = 0; i <= 600; i++) {
      const t = i / 600, u = 1 - t, p = [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * c[k] + 3 * u * t * t * d[k] + t * t * t * b[k]);
      if (!ult || Math.hypot(p[0] - ult[0], p[1] - ult[1]) >= 1) { L.push(p); ult = p; }
    }
    return L;
  })();

  /* ================================================================ as ferramentas na mão: a ponta fica em (0, 0) */
  const ACO = ['#5f7480', '#a9bcc6', '#dbe7ec', '#ffffff'];
  const FERR = {
    bisturi(T) {
      T.em(0, 0, -0.85, 1, 1, () => {
        T.forma(F.tubo(17, 0, 52, 0, 3.6, 3), [12, -6, 58, 6], ['#2f6f86', '#4f9fb8', '#86cbe0', '#d5f3fb'], { R: 4, linha: '#234a5c' });
        for (let i = 0; i < 4; i++) T.traco([[24 + i * 4, -2.4], [24 + i * 4, 2.4]], 1.2, '#234a5c');
        // a lâmina: reta em cima, barriguda embaixo
        T.forma(F.cruza(F.el(10, -3.2, 12, 7), (x, y) => -y - 3.4), [-4, -5, 24, 6], ACO, { R: 4, linha: '#4a5f6b' });
        T.traco([[4, 1.4], [14, 2.6]], 1, '#ffffff');
      });
    },
  };
  const MAO = new Map();
  // desenha a ferramenta com a ponta no ponto (x, y) da cena
  Campo.ferramenta = function (g, nome, x, y, Z) {
    const e = Math.round(Math.max(0.9, Math.min(1.5, Z)) * 10) / 10, ch = nome + e;
    let c = MAO.get(ch);
    if (!c) { const n = Math.ceil(64 * e), T = new Tinta(n * 2, n * 2); T.em(n, n, 0, e, e, () => FERR[nome](T)); T.contorno('#1b2730'); c = T.canvas(); MAO.set(ch, c); }
    g.drawImage(c, Math.round(x - c.width / 2), Math.round(y - c.height / 2));
  };
  Campo.FERR = FERR;

  /* ================================================================ o CAMPO ABERTO: gordura, músculo, pulmão e costelas */
  // a abertura é uma amêndoa que nasce do próprio corte: a = quanto a pele abriu, b = quanto o músculo abriu (0 a 1)
  const J = CFG.CAMPO, AB = (Campo.AB = { cx: J.x + J.w / 2, cy: J.y + J.h / 2, rx: 54, ry: 34 });
  const OSSO = ['#c4a07e', '#ead3b2', '#f9edd6', '#fffbf2'], MUSC = ['#a8444f', '#c9646a', '#dd8582', '#efaaa2'], TIT = ['#5b6f86', '#9db2c8', '#d3e0ec', '#ffffff'];
  // as duas costelas quebradas: i = 0 (cima) e 1 (baixo); o pedaço solto vai de x = 136 a 172
  Campo.costelaY = (i, x) => (i ? 100 : 74) + Math.pow((x - AB.cx) / AB.rx, 2) * 4;
  Campo.SOLTO = { x: AB.cx, meio: 17, r: 5.6 };
  const linhaY = (x) => { const L = Campo.linha; if (x <= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (L[i][0] >= x) return L[i][1]; return L[L.length - 1][1]; };
  // metade da altura da abertura em x
  Campo.meia = (x, a) => { const u = (x - AB.cx) / (AB.rx * Math.min(1, 0.8 + a * 0.2)); return Math.abs(u) >= 1 ? 0 : AB.ry * a * Math.sqrt(1 - u * u); };
  Campo.dentro = (x, y, a) => Math.abs(y - AB.cy) < Campo.meia(x, a) - 6;

  // (feitas em partes, para a fila gastar um pouco por vez: 'musculo' e o fundo nos três quadros da respiração)
  Campo.camadas = (w, h, cam) => ({
    musculo: () => pinta(w, h, cam, (T) => {
      T.forma(caixa(J.x, J.y, J.w, J.h, 7), [J.x - 1, J.y - 1, J.x + J.w + 1, J.y + J.h + 1], MUSC[1], { id: 1 });
      for (let i = -6; i < 14; i++) { const x = J.x + i * 11; T.traco([[x, J.y + J.h], [x + 34, J.y + J.h / 2], [x + 52, J.y]], 4.5, MUSC[2], { so: 1 }); T.traco([[x + 5, J.y + J.h], [x + 39, J.y + J.h / 2], [x + 57, J.y]], 1.4, MUSC[0], { so: 1 }); T.traco([[x - 1, J.y + J.h], [x + 33, J.y + J.h / 2], [x + 51, J.y]], 1.2, MUSC[3], { so: 1 }); }
    }),
    // o pulmão respira: 3 quadros
    fundo: [0, 1, 2].map((k) => () => pinta(w, h, cam, (T) => {
      T.forma(caixa(J.x - 4, J.y - 4, J.w + 8, J.h + 8, 7), [J.x - 5, J.y - 5, J.x + J.w + 5, J.y + J.h + 5], '#7c3449', { id: 1 });
      T.forma(F.une(14, F.el(134, 92 - k, 38, 27 + k * 2), F.el(180, 90 - k, 32, 29 + k * 2)), [92, 54, 216, 126], ['#b9647c', '#e08c9b', '#f2b0b4', '#fcd6d2'], { R: 26, so: 1, linha: '#9a4a63' });
      T.traco([[158, 70], [162, 88], [157, 108]], 1.6, '#c9748a', { so: 1 });
      for (const i of [0, 1]) for (const [a, b] of [[J.x - 6, AB.cx - 19], [AB.cx + 19, J.x + J.w + 6]]) {
        const pts = []; for (let n = 0; n <= 6; n++) { const x = a + ((b - a) * n) / 6; pts.push([x, Campo.costelaY(i, x)]); }
        T.forma(F.fio(pts.map(([x, y]) => [x + 0.5, y + 3]), 5.6, 5.6), [J.x - 14, 60, J.x + J.w + 14, 122], '#8d3f55', { alfa: 0.55 });
        // a ponta quebrada é serrilhada
        const dir = a < AB.cx ? 1 : -1, q = AB.cx - dir * 18.5, f = F.fio(pts, 5.6, 5.6), corte = (x, y) => dir * (x - q) + Math.abs(((y * 0.45) % 2) - 1) * 2.4 - 1.5, s = (x, y) => Math.max(f(x, y), corte(x, y)); s.liso = f;
        T.forma(s, [J.x - 14, 60, J.x + J.w + 14, 120], OSSO, { R: 6, linha: '#8a6549' });
      }
    })),
  });

  // junta tudo, coluna por coluna (a amêndoa acompanha a curva do corte e vai endireitando enquanto abre)
  Campo.aberto = function (g, cam, cm, a, b, ar) {
    if (a <= 0.01) return;
    const Z = cam.Z, x0 = Math.round((AB.cx - AB.rx - cam.ox) * Z), x1 = Math.round((AB.cx + AB.rx - cam.ox) * Z), fundo = cm.fundo[Math.max(0, Math.min(2, Math.round(ar * 2)))], k = Math.min(1, a * 1.5);
    for (let X = x0; X <= x1; X++) {
      const x = X / Z + cam.ox, h = Campo.meia(x, a); if (h <= 0.4 || X < 0 || X >= cm.musculo.width) continue;
      const c = linhaY(x) * (1 - k) + AB.cy * k, y = (v) => Math.round((v - cam.oy) * Z), faixa = (cor, m) => { const p = y(c - m); R(g, X, p, 1, y(c + m) - p, cor); }, tira = (im, m) => { const p = y(c - m), n = y(c + m) - p; if (n > 0) g.drawImage(im, X, p, 1, n, X, p, 1, n); };
      faixa('#e79a86', h + 1.2); faixa('#fde3d6', h + 0.2); faixa('#f3c87e', h - 1.2); faixa('#ffe3a6', h - 1.6); faixa('#8f3a48', h - 3.2);
      tira(cm.musculo, Math.max(0, h - 3.8));
      if (b > 0.01) { const m = Math.max(0, (h - 6.5) * b); if (m > 0.5) { faixa('#8a2f40', m + 1.2); tira(fundo, m); } }
    }
  };

  /* ================================================================ as PEÇAS soltas (guardadas por escala e giro) */
  const PECAS = new Map(), PECA = {
    // o pedaço solto da costela
    solto: [52, (T) => { const f = F.tubo(-17, 0.3, 17, 0.3, 5.6), s = (x, y) => Math.max(f(x, y), Math.abs(x) - 17.5 + Math.abs(((y * 0.45 + 9) % 2) - 1) * 2.2); s.liso = f; T.forma(s, [-22, -8, 22, 8], OSSO, { R: 6, linha: '#8a6549' }); }],
    lasca0: [14, (T) => T.forma(F.une(2, F.el(-1, 0, 4, 2.4, 0.5), F.el(2, 1, 2.6, 1.6)), [-7, -6, 7, 6], OSSO, { R: 3, linha: '#7a5540' })],
    lasca1: [14, (T) => T.forma(F.tubo(-3, -2, 3, 2, 2.6, 1.2), [-7, -6, 7, 6], OSSO, { R: 3, linha: '#7a5540' })],
    placa: [72, (T) => { T.forma(caixa(-31, -4.2, 62, 8.4, 4), [-33, -6, 33, 6], TIT, { R: 4, linha: '#33455a' }); for (const x of [-24, 24]) { T.el(x, 0, 3.4, 3.4, '#33455a'); T.el(x, 0.5, 2.3, 2.2, '#1b2730'); } for (const x of [-10, 0, 10]) T.el(x, 0, 1.6, 1.6, '#7d93aa'); T.traco([[-26, -2.8], [26, -2.8]], 1, '#ffffff'); }],
    parafuso: [12, (T) => { T.el(0, 0, 4.2, 4.2, TIT, { R: 4, linha: '#33455a' }); T.traco([[-2, 0], [2, 0]], 1.3, '#33455a'); T.traco([[0, -2], [0, 2]], 1.3, '#33455a'); }],
    // a cubinha de inox das lascas
    cuba: [52, (T) => { T.el(0, 2, 20, 8.5, ['#4d626d', '#8da2ad', '#c6d5dc', '#ffffff'], { R: 8, linha: '#2a3c46' }); T.el(0, 0, 16.5, 5.6, '#6f8590'); T.el(0, 1.4, 14.5, 3.8, '#a6bac3'); }],
    curativo: [108, (T) => {
      T.forma(caixa(-48, -24, 96, 48, 13), [-50, -26, 50, 26], ['#d58a78', '#f2b59c', '#fbd0ba', '#ffe8da'], { R: 14, linha: '#a85f50' }); T.forma(caixa(-27, -15, 54, 30, 6), [-28, -16, 28, 16], ['#d9e2e4', '#f4f8f8', '#ffffff', '#ffffff'], { R: 8, linha: '#b5c4c8' });
      const pe = (x, y, e, c) => { T.el(x, y + 1.5 * e, 3 * e, 2.4 * e, c); for (const [dx, dy] of [[-3.2, -1.4], [-1.1, -3.2], [1.2, -3.2], [3.3, -1.4]]) T.el(x + dx * e, y + dy * e, 1.1 * e, 1.2 * e, c); };
      pe(0, 0, 2.3, '#e8707a'); for (const [x, y] of [[-38, -12], [-37, 11], [38, -11], [37, 12]]) pe(x, y, 1, '#e58f7a');
    }],
// o dreno: o bocal, o tubo e a garrafinha que recebe o ar
    dreno: [92, (T) => { const L = [[0, 0], [5, 12], [15, 17], [18, 24]]; T.traco(L, 6.4, '#3d7f97'); T.traco(L, 4, '#bfe9f5'); T.traco([[-1, 3], [4, 12], [14, 18]], 1.2, '#ffffff'); T.forma(caixa(9, 24, 19, 17, 4), [7, 22, 30, 43], ['#5fa5bd', '#a8e0f0', '#d6f5fc', '#ffffff'], { R: 7, linha: '#234a5c', id: 2 }); T.forma(caixa(10, 33, 17, 7, 2), [9, 32, 28, 41], '#6cc0e0', { so: 2 }); T.forma(caixa(13, 20, 11, 5, 1.5), [12, 18, 26, 27], ['#2c5f76', '#4f9fb8', '#86cbe0', '#d5f3fb'], { R: 3, linha: '#234a5c' }); T.el(0, 0, 4.4, 4.4, ['#2c5f76', '#4f9fb8', '#86cbe0', '#d5f3fb'], { R: 4, linha: '#234a5c' }); }],
  };
  function peca(nome, Z, giro) {
    const e = Math.round(Z * 20) / 20, q = Math.round((giro || 0) * 32) / 32, ch = nome + e + '|' + q;
    let c = PECAS.get(ch);
    if (!c) { const [n, fn] = PECA[nome], w = Math.ceil(n * e) + 4, T = new Tinta(w, w); T.em(w / 2, w / 2, q, e, e, () => fn(T)); T.contorno('#2a1a20'); c = T.canvas(); if (PECAS.size > 160) PECAS.delete(PECAS.keys().next().value); PECAS.set(ch, c); }
    return c;
  }
  // desenha a peça com o meio em (x, y) da cena
  Campo.peca = function (g, nome, x, y, Z, giro, o) { const c = peca(nome, Z, giro), x0 = Math.round(x - c.width / 2), y0 = Math.round(y - c.height / 2); if (o && o.sombra) { g.globalAlpha = 0.28; g.drawImage(sombra(nome, Z, giro), x0 + o.sombra, y0 + o.sombra + 1); g.globalAlpha = 1; } g.drawImage(c, x0, y0); };
  function sombra(nome, Z, giro) { const c = peca(nome, Z, giro), ch = 's' + nome + Math.round(Z * 20) + '|' + Math.round((giro || 0) * 32); let s = PECAS.get(ch); if (!s) { s = DL.Bio.mk(c.width, c.height); const g = s.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; R(g, 0, 0, c.width, c.height, '#1a0c14'); PECAS.set(ch, s); } return s; }
  // o afastador: duas garras que abrem (v de 0 a 1) numa cremalheira
  Campo.afastador = function (g, cam, x, y, v) {
    const ch = 'af' + cam.Z.toFixed(2) + Math.round(v * 10), n = Math.ceil(130 * cam.Z); let c = PECAS.get(ch);
    if (!c) {
      const T = new Tinta(n, n), h = 5 + 27 * Math.round(v * 10) / 10;
      T.em(n / 2, n / 2, 0, cam.Z, cam.Z, () => {
        T.forma(caixa(47, -h - 5, 7, h * 2 + 10, 2), [45, -h - 7, 56, h + 7], ACO, { R: 4, linha: '#33455a' }); for (let i = -h; i < h; i += 4) T.traco([[49, i], [52, i]], 1.2, '#5f7480');
        for (const s of [-1, 1]) { T.forma(F.fio([[50, s * h], [18, s * h], [-16, s * h]], 3.2, 2.6), [-22, -h - 6, 56, h + 6], ACO, { R: 3.4, linha: '#33455a' }); for (const gx of [-14, 2, 18]) T.forma(F.tubo(gx, s * h, gx, s * (h - 6), 2.6, 2), [gx - 5, -h - 4, gx + 5, h + 4], ACO, { R: 3, linha: '#33455a' }); }
        T.el(50.5, -h - 4, 5, 5, ['#8a5a10', '#f6c443', '#ffe27a', '#fff6c8'], { R: 5, linha: '#5a3a08' });
      });
      T.contorno('#1b2730'); c = T.canvas(); PECAS.set(ch, c);
    }
    g.drawImage(c, Math.round((x - cam.ox) * cam.Z - n / 2), Math.round((y - cam.oy) * cam.Z - n / 2));
  };
  // linhas e pontos de costura, em px da cena
  Campo.risco = function (g, a, b, cor, e) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])))); g.fillStyle = cor; for (let i = 0; i <= n; i++) g.fillRect(Math.round(a[0] + ((b[0] - a[0]) * i) / n - e / 2), Math.round(a[1] + ((b[1] - a[1]) * i) / n - e / 2), e, e); };
  // carimba um círculo de uma imagem em outra (pixel a pixel, sem borda borrada)
  Campo.carimbo = function (g, im, x, y, r, cor) {
    for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j)), Y = Math.round(y + j), X = Math.round(x - w); if (Y < 0 || w < 1) continue; if (im) { const x0 = Math.max(0, X), n = X + 2 * w - x0; if (n > 0 && Y < im.height) g.drawImage(im, x0, Y, n, 1, x0, Y, n, 1); } else R(g, X, Y, 2 * w, 1, cor); }
  };
  // a área que vai ser tosada (só em cima do tronco): a pele pronta, para carimbar por onde a máquina passa
  Campo.AREA = { x: 147, y: 85, rx: 53, ry: 37 };
  Campo.peleTosada = (w, h, cam, raca) => pinta(w, h, cam, (T) => {
    const A = Campo.AREA, P = Cao.PELE, tr = Cao.tronco(raca, 0), f = F.cruza(F.tufos(F.el(A.x, A.y, A.rx + 3, A.ry + 3), A.x, A.y, 40, 1.6), (x, y) => tr(x, y) + 3); f.liso = tr.liso;
    T.forma(f, [A.x - 60, A.y - 44, A.x + 60, A.y + 44], P, { R: 44, id: 1, luz: 0.05 });
    for (let i = 0; i < 5; i++) { const x = A.x - 44 + i * 22; T.traco([[x + 9, A.y - 40], [x + 2, A.y], [x - 9, A.y + 40]], 1.4, '#e3a592', { so: 1 }); }
  });

  /* ================================================================ as outras ferramentas (a ponta em 0, 0; o cabo para cima e para a direita) */
  const cabo = (T, cor, a, b, r) => T.forma(F.tubo(a, 0, b, 0, r, r * 0.92), [a - r - 2, -r - 2, b + r + 2, r + 2], cor, { R: r, linha: '#1f2f44' });
  Object.assign(FERR, {
    maquina(T) { T.em(0, 0, -0.95, 1, 1, () => { T.forma(caixa(0, -9, 10, 18, 2), [-2, -11, 12, 11], ACO, { R: 5, linha: '#33455a' }); for (let i = -7; i <= 7; i += 3.5) T.traco([[-2.5, i], [2, i]], 1.6, '#dbe7ec'); T.forma(F.tubo(17, 0, 46, 0, 9.5, 8), [5, -12, 57, 12], ['#1f4a8f', '#3d7fd6', '#6aa5ee', '#b4d6ff'], { R: 9, linha: '#16305c' }); T.el(26, -1, 3.2, 3.2, '#f6c443'); T.traco([[36, -4], [36, 4]], 1.6, '#16305c'); T.traco([[41, -4], [41, 4]], 1.6, '#16305c'); }); },
    gaze(T) { T.em(0, 0, -0.95, 1, 1, () => { T.forma(F.tubo(8, -2, 52, -5, 1.8, 2.2), [4, -10, 58, 2], ACO, { R: 2, linha: '#33455a' }); T.forma(F.tubo(8, 2, 52, 5, 1.8, 2.2), [4, -2, 58, 10], ACO, { R: 2, linha: '#33455a' }); T.forma(F.une(5, F.el(0, -3, 8, 7), F.el(3, 4, 8, 7)), [-11, -13, 14, 14], ['#d7a0b0', '#f5d3dc', '#ffffff', '#ffffff'], { R: 8, linha: '#a8667c' }); T.traco([[-3, -5], [4, 5]], 1, '#eab6c4'); T.traco([[4, -6], [-2, 5]], 1, '#eab6c4'); }); },
    caneta(T) { T.em(0, 0, -0.9, 1, 1, () => { T.forma(F.tubo(2, 0, 8, 0, 1.2, 3), [-1, -4, 12, 4], ['#3a2d52', '#6a4fb0', '#8f78cf', '#c9b9f2'], { R: 3, linha: '#2a1748' }); cabo(T, ['#b9c6d8', '#eef3fa', '#ffffff', '#ffffff'], 13, 44, 4); cabo(T, ['#3f2c78', '#6a4fb0', '#9a82dc', '#d9ccff'], 44, 54, 4.4); }); },
    pinca(T) { T.em(0, 0, -0.9, 1, 1, () => { for (const s of [-1, 1]) T.forma(F.fio([[0, s * 0.8], [22, s * 5.5], [50, s * 2]], 1.4, 2.6), [-3, -10, 56, 10], ACO, { R: 2.6, linha: '#33455a' }); }); },
    seringa(T) { T.em(0, 0, -0.9, 1, 1, () => { T.traco([[0, 0], [12, 0]], 2, '#a9bcc6'); T.forma(caixa(11, -6.5, 30, 13, 2), [10, -8, 43, 8], ['#5fa5bd', '#a8e0f0', '#d6f5fc', '#ffffff'], { R: 6, linha: '#234a5c' }); T.forma(caixa(13, -4.5, 17, 9, 1), [12, -6, 31, 6], '#6cc0e0'); T.forma(caixa(41, -2, 12, 4, 1), [40, -3, 54, 3], ACO, { R: 2, linha: '#33455a' }); T.forma(caixa(52, -7, 4, 14, 1), [51, -8, 57, 8], ['#2f6f86', '#4f9fb8', '#86cbe0', '#d5f3fb'], { R: 3, linha: '#234a5c' }); }); },
    furadeira(T) { T.em(0, 0, -0.9, 1, 1, () => { T.traco([[0, 0], [14, 0]], 2.6, '#dbe7ec'); cabo(T, ACO, 14, 20, 4); T.forma(F.tubo(26, 0, 46, 0, 7.5, 8.5), [17, -10, 56, 10], ['#1f6f5a', '#35a585', '#74d3b2', '#c9f5e2'], { R: 8, linha: '#124336' }); T.forma(F.tubo(44, 6, 38, 24, 5.5, 6), [28, 0, 54, 32], ['#1f6f5a', '#35a585', '#74d3b2', '#c9f5e2'], { R: 6, linha: '#124336' }); T.el(36, 12, 2.4, 3, '#f6c443'); }); },
    agulha(T) { T.em(0, 0, -0.9, 1, 1, () => { T.traco([[0, 0], [4, 5], [11, 6], [15, 2]], 1.8, '#e6eef2'); for (const s of [-1, 1]) T.forma(F.fio([[13, 1], [28, s * 1.5], [46, s * 5]], 2.2, 1.8), [8, -10, 52, 10], ACO, { R: 2.4, linha: '#33455a' }); for (const s of [-1, 1]) T.forma(F.corta(F.el(51, s * 6, 5.5, 4.6), F.el(51, s * 6, 3, 2.4)), [44, -12, 58, 12], ACO, { R: 2, linha: '#33455a' }); }); },
    // a mão de luva, para arrastar
    mao(T) { const L = ['#5fa5bd', '#a6d8ea', '#d2f0f8', '#ffffff'], o = { R: 5, linha: '#2c5f76' }; T.em(0, 0, -0.5, 1, 1, () => { T.forma(F.tubo(26, 8, 46, 14, 9, 10), [14, -4, 60, 28], L, o); T.forma(F.une(5, F.el(17, 4, 11, 10), F.tubo(10, -2, 0, -3, 4.2, 3.4), F.tubo(10, 5, -1, 5, 4, 3.2), F.tubo(12, 11, 3, 13, 3.8, 3)), [-8, -10, 32, 20], L, o); }); },
  });

  /* ================================================================ O QUE JÁ ACONTECEU (m.mundo), desenhado a cada quadro */
  Campo.mundo = () => ({
    tosas: [], molhas: [], tosado: false, molhado: false, pano: null, semPano: false, linha: false, tinta: [], corte: [], a: 0, b: 0, costurado: false,
    pecas: [{ dx: -9, dy: -9, giro: -0.5, ok: false }, { dx: 10, dy: 8, giro: 0.45, ok: false }], lascas: [], sujo: [], cuba: null, choque: 0,
    afast: null, afastSolto: null, placas: [false, false], placaSolta: null, paraf: [0, 0, 0, 0], pontosM: [], pontosP: [], dreno: null, drenoSolto: null, curativo: null, curativoSolto: null, tirando: [0, 0],
  });
  Campo.furo = (k) => { const i = k === 0 || k === 3 ? 0 : 1; return [AB.cx + (k % 2 ? 24 : -24), Campo.costelaY(i, AB.cx), i]; };
  const fio = (g, px, L, cor) => { for (let i = 0; i < L.length; i++) { const p = px(...L[i]); if (i) { const o = px(...L[i - 1]); Campo.risco(g, [o[0] + 1, o[1] + 1], [p[0] + 1, p[1] + 1], '#2a1a3a', 2); Campo.risco(g, o, p, cor, 2); } } for (const q of L) { const p = px(...q); R(g, p[0] - 2, p[1] - 2, 4, 4, '#2a1a3a'); R(g, p[0] - 1, p[1] - 1, 2, 2, '#b9ccff'); } };
  // embaixo do pano: a pele, a abertura e o que há dentro dela. arte(nome): as imagens prontas (fluxo.js)
  Campo.dentroDoCampo = function (g, cam, M, arte, ar, t) {
    const Z = cam.Z, px = (x, y) => [Math.round((x - cam.ox) * Z), Math.round((y - cam.oy) * Z)];
    g.drawImage(arte('pele'), 0, 0);
    if (M.linha && !M.corte.length) for (let i = 0; i < Campo.linha.length; i += 5) { const [x, y] = px(...Campo.linha[i]); R(g, x - 1, y - 1, 3, 3, '#6a4fb0'); }
    if (M.costurado && M.a < 0.05) for (let i = 2; i < Campo.linha.length; i += 2) Campo.risco(g, px(...Campo.linha[i - 2]), px(...Campo.linha[i]), '#c9566a', 2);
    if (M.a > 0.01) {
      // parado (quase sempre), a abertura pronta fica guardada: só muda quando abre, fecha ou respira
      const k = Math.max(0, Math.min(2, Math.round(ar * 2))), ch = M.a + '|' + M.b, Q = arte.abertura || (arte.abertura = { ch: '', q: [] });
      if (Q.ch !== ch) { Q.ch = ch; Q.q = []; Campo.aberto(g, cam, arte('camadas'), M.a, M.b, ar); }
      else { if (!Q.q[k]) { const p = arte('pele'); Q.q[k] = DL.Bio.mk(p.width, p.height); Campo.aberto(Q.q[k].getContext('2d'), cam, arte('camadas'), M.a, M.b, k / 2); } g.drawImage(Q.q[k], 0, 0); }
      if (M.b > 0.05) {
        // só o que cabe no buraco do músculo
        g.save(); g.beginPath();
        const m = (x) => Math.max(0, (Campo.meia(x, M.a) - 6.5) * M.b), x0 = AB.cx - AB.rx, x1 = AB.cx + AB.rx;
        for (let x = x0; x <= x1; x += 2) { const p = px(x, AB.cy - m(x)); g.lineTo(p[0], p[1]); } for (let x = x1; x >= x0; x -= 2) { const p = px(x, AB.cy + m(x)); g.lineTo(p[0], p[1]); }
        g.clip();
        for (const s of M.sujo) if (s.v > 0) { const [x, y] = px(s.x, s.y), z = Math.max(1, Math.round(Z * 1.3 * s.v)); R(g, x, y, z * 2, z, '#8f4a3f'); R(g, x + z, y + z, z, z, '#c98a5a'); }
        const tr = M.choque > 0 ? (Math.floor(t * 30) % 2 ? 1 : -1) : 0;
        M.pecas.forEach((p, i) => { const [x, y] = px(AB.cx + p.dx, Campo.costelaY(i, AB.cx) + p.dy); Campo.peca(g, 'solto', x + tr, y, Z, p.giro, { sombra: p.ok ? 0 : 2 }); });
        M.placas.forEach((v, i) => { if (v) { const [x, y] = px(AB.cx, Campo.costelaY(i, AB.cx)); Campo.peca(g, 'placa', x, y, Z, 0, { sombra: 1 }); } });
        M.paraf.forEach((v, k) => { if (!v) return; const f = Campo.furo(k), [x, y] = px(f[0], f[1]); Campo.peca(g, 'parafuso', x, y - (v < 1 ? Math.round(Z) : 0), Z, v < 1 ? Math.floor(t * 16) / 16 * 6 % 1.5 : 0.4, { sombra: v < 1 ? 2 : 0 }); });
        for (const l of M.lascas) if (!l.fora && l.x === l.cx && l.y === l.cy) { const [x, y] = px(l.x, l.y); Campo.peca(g, 'lasca' + l.k, x + (l.treme > 0 ? tr : 0), y, Z, 0, { sombra: 1 }); }
        g.restore();
      }
    }
    if (M.pontosM.length && M.a > 0.52) fio(g, px, M.pontosM, '#6f9cf0');
    if (M.pontosP.length) fio(g, px, M.pontosP, '#4a6fd8');
  };
  // em cima do pano: o afastador, a cuba, o dreno, o curativo e o que está sendo arrastado
  Campo.porCima = function (g, cam, M, t) {
    const Z = cam.Z, px = (x, y) => [Math.round((x - cam.ox) * Z), Math.round((y - cam.oy) * Z)], solta = (nome, a) => { if (!a || a.ok) return; const [x, y] = px(a.x, a.y); Campo.peca(g, nome, x, y + (a.na ? 0 : Math.round(Math.sin(t * 4) * 1.5)), Z, 0, { sombra: a.na ? 4 : 2 }); };
    if (M.afast != null) Campo.afastador(g, cam, AB.cx, AB.cy, M.afast); else if (M.afastSolto) Campo.afastador(g, cam, M.afastSolto.x, M.afastSolto.y, 0);
    if (M.cuba) { Campo.peca(g, 'cuba', ...px(...M.cuba), Z, 0, { sombra: 2 }); for (const l of M.lascas) if (l.fora) Campo.peca(g, 'lasca' + l.k, ...px(l.x, l.y), Z, 0); }
    for (const l of M.lascas) if (!l.fora && (l.x !== l.cx || l.y !== l.cy)) Campo.peca(g, 'lasca' + l.k, ...px(l.x, l.y), Z, 0, { sombra: 3 });
    if (M.dreno) Campo.peca(g, 'dreno', ...px(...M.dreno), Z, 0, { sombra: 1 });
    if (M.curativo) Campo.peca(g, 'curativo', ...px(...M.curativo), Z, 0, { sombra: 1 });
    solta('placa', M.placaSolta); solta('dreno', M.drenoSolto); solta('curativo', M.curativoSolto);
  };
})();
