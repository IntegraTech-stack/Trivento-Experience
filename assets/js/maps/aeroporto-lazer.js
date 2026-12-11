/* Venti Experience — a SALA DE LAZER do aeroporto (a entrada): colada à direita da sala do check-in
   (aeroporto.js monta o mapa com estas peças).

   Quem chega pela rua passa pela porta automática (com a marquise e o letreiro AEROPORTO por fora), entra
   na sala de lazer (o café e a lanchonete no fundo, as mesinhas, os sofás virados para o pátio) e segue
   pela passagem larga da parede de vidro até a sala do check-in.

   Cada função pinta UMA vez um sprite isométrico (DL.Aeroporto.isoSpr: { c, X0, Y0 }) no lugar do mundo
   que recebe (px de chão); o mapa só copia o sprite a cada quadro. O balcão do café e as mesinhas vêm de
   aeroporto-lojas.js (DL.AeroLojas). */
(function () {
  'use strict';
  const DL = window.DL, R = DL.R, K = DL.isoKit, A = DL.Arte, hash = DL.hash, shade = DL.shade;
  const AP = () => DL.Aeroporto;
  const iso = (x0, y0, x1, y1, alt, pad, fn) => AP().isoSpr(x0, y0, x1, y1, alt, pad, fn);
  const plana = (w, h, fn) => AP().plana(w, h, fn);
  const txt = (g, s, x, y, k, cor) => A.text(g, s, x, y, k, cor);
  const txtW = (s, k) => A.textW(s, k);
  const IX = (x, y) => x - y, IY = (x, y, z) => (x + y) / 2 - (z || 0);
  const cx3 = (c, k) => ({ s: c, e: shade(c, -(k || 0.18)), t: shade(c, 0.16) });
  const ALU = { s: '#c8ccd2', e: '#9aa3b0', t: '#e9ecef' };
  const PILAR = { s: '#f1eee8', e: '#cbc5b9', t: '#ffffff' };
  const INOX = { s: '#d8dde3', e: '#a9afb8', t: '#eef1f4' };
  const ESC = { s: '#3a3f47', e: '#2a2e35', t: '#5d6573' };
  const HV = 34; // a altura das vidraças baixas (como as do saguão)

  /* ------------------------------------------------------------------ */
  /* A parede do fundo, com os letreiros e os cardápios                  */
  /* ------------------------------------------------------------------ */
  // (L = { x0, x1, y0, y1 }: a sala de lazer em px; HP = a altura das paredes)
  function paredeN(L, HP) {
    const w = L.x1 - L.x0;
    const img = plana(w, HP, (g) => {
      AP().forro(g, w);
      // (os letreiros e os cardápios ficam no alto da parede, acima das máquinas dos balcões)
      // CAFÉ: o letreiro de madeira com a xícara e, embaixo, o quadro-negro do cardápio
      const cx = 28;
      R(g, cx, 3, 104, 17, '#6e4628'); R(g, cx, 3, 104, 1, '#a8743e'); R(g, cx, 19, 104, 1, '#3a2414');
      const tw = txtW('CAFÉ', 2), tx0 = cx + Math.round((104 - tw) / 2) + 6;
      R(g, tx0 - 14, 9, 8, 6, '#f4f1ea'); R(g, tx0 - 6, 10, 2, 3, '#f4f1ea'); R(g, tx0 - 15, 15, 10, 1, '#d6d0c5');
      for (const sx of [tx0 - 12, tx0 - 9]) { R(g, sx, 6, 1, 2, '#f4f1ea'); R(g, sx + 1, 4, 1, 2, '#f4f1ea'); }
      txt(g, 'CAFÉ', tx0, 7, 2, '#ffe2a8');
      R(g, cx + 2, 22, 100, 24, '#24302a'); R(g, cx + 1, 21, 102, 1, '#8a5a34'); R(g, cx + 1, 46, 102, 1, '#8a5a34');
      // (o mesmo cardápio do balcão, aeroporto-cafe.js: sem preço, é cortesia da casa; um pontinho verde em cada)
      [['CAFEZINHO'], ['CAPPUCCINO'], ['PÃO DE QUEIJO']].forEach(([s], i) => {
        txt(g, s, cx + 7, 25 + i * 7, 1, i % 2 ? '#f4f1ea' : '#ffe2a8');
        R(g, cx + 93, 27 + i * 7, 2, 2, '#7ee0a1');
      });
      // o relógio redondo entre as duas lojas
      const rx = 154, ry = 22;
      for (let r = 0; r < 8; r++) for (let a = 0; a < 40; a++) { const t = (a / 40) * Math.PI * 2; R(g, Math.round(rx + Math.cos(t) * r), Math.round(ry + Math.sin(t) * r), 1, 1, '#fbf8f2'); }
      for (let a = 0; a < 40; a++) { const t = (a / 40) * Math.PI * 2; R(g, Math.round(rx + Math.cos(t) * 8), Math.round(ry + Math.sin(t) * 8), 1, 1, '#2a2f38'); }
      R(g, rx, ry - 6, 1, 6, '#2a2f38'); R(g, rx, ry, 4, 1, '#2a2f38'); R(g, rx, ry, 1, 1, '#c8262e');
      // LANCHONETE: o letreiro vermelho com a faixa amarela e, embaixo, o cardápio iluminado em duas colunas
      const lx = 176;
      R(g, lx, 3, 124, 17, '#c8262e'); R(g, lx, 3, 124, 1, '#ff6a6a'); R(g, lx, 16, 124, 3, '#f2c14e'); R(g, lx, 19, 124, 1, '#c9982a');
      txt(g, 'LANCHONETE', lx + Math.round((124 - txtW('LANCHONETE', 2)) / 2), 5, 2, '#ffffff');
      R(g, lx + 2, 22, 120, 24, '#1b2230'); R(g, lx + 1, 21, 122, 1, '#5d6573'); R(g, lx + 1, 46, 122, 1, '#5d6573');
      [['X-BURGUER', '18'], ['COXINHA', '7'], ['PASTEL', '8'], ['SUCO', '9'], ['PÃO DE QUEIJO', '5'], ['REFRI', '6']].forEach(([s, p], i) => {
        const c = i < 3 ? 0 : 1, x = lx + 6 + c * 60, y = 25 + (i % 3) * 7;
        R(g, x, y + 1, 2, 2, ['#e8a048', '#d87a30', '#f2c14e', '#ff8a2a', '#e8c060', '#c8262e'][i]);
        txt(g, s.length > 9 ? 'PÃO QUEIJO' : s, x + 4, y, 1, '#ffffff');
        txt(g, p, x + 56 - txtW(p, 1), y, 1, '#f2c14e');
      });
    });
    return iso(L.x0, L.y0 - 8, L.x1, L.y0, HP + 2, 2, (o, g) => {
      K.box(g, L.x0, L.y0 - 8, L.x1, L.y0, 0, HP, { s: '#d9d2c6', e: '#b8b0a3', t: '#f4f1ea' });
      o.parede(img, [L.x0, L.y0, HP], [1, 0, 0]);
      K.line(g, [L.x0, L.y0, HP], [L.x1, L.y0, HP], 'rgba(255,255,255,0.4)');
    });
  }

  /* ------------------------------------------------------------------ */
  /* LANCHONETE: a chapa, a fritadeira, a coifa e a geladeira no fundo;   */
  /* na frente, a vitrine dos salgados, o caixa e os molhos              */
  /* ------------------------------------------------------------------ */
  function lanchFundo(x0, x1, y0) {
    return iso(x0, y0, x1, y0 + 12, 70, 3, (o, g) => {
      K.box(g, x0, y0, x1 - 26, y0 + 10, 0, 16, INOX);
      for (let x = x0 + 8; x < x1 - 26; x += 14) K.line(g, [x, y0 + 10.05, 3], [x, y0 + 10.05, 14], '#a9afb8');
      K.box(g, x0, y0, x1 - 26, y0 + 11, 16, 17, { s: '#9aa3b0', e: '#7d8590', t: '#c8ccd2' });
      // a chapa (preta, com os hambúrgueres e o queijo derretendo)
      K.box(g, x0 + 6, y0 + 2, x0 + 40, y0 + 9, 17, 18, { s: '#2a2e35', e: '#1d2026', t: '#1b1d22' });
      for (let i = 0; i < 4; i++) {
        const bx = x0 + 9 + i * 8;
        K.box(g, bx, y0 + 3, bx + 5, y0 + 7, 18, 19.5, { s: '#6a3a20', e: '#4a2814', t: '#7a4428' });
        if (i % 2) K.box(g, bx, y0 + 3, bx + 5, y0 + 7, 19.5, 20, { s: '#f2c14e', e: '#c9982a', t: '#ffd76a' });
      }
      // a fritadeira (cestos) e os pães
      K.box(g, x0 + 46, y0 + 2, x0 + 62, y0 + 9, 17, 22, INOX);
      K.box(g, x0 + 48, y0 + 3, x0 + 54, y0 + 8, 22, 23, { s: '#d8a030', e: '#b88020', t: '#e8b848' });
      K.box(g, x0 + 55, y0 + 3, x0 + 61, y0 + 8, 22, 23, { s: '#d8a030', e: '#b88020', t: '#e8b848' });
      for (let i = 0; i < 4; i++) K.box(g, x0 + 66 + i * 5, y0 + 3, x0 + 70 + i * 5, y0 + 7, 17, 20, { s: '#e8b060', e: '#c88a3c', t: '#f2c878' });
      // a coifa de inox presa na parede, em cima da chapa
      K.box(g, x0 + 2, y0, x0 + 44, y0 + 7, 30, 35, INOX);
      K.line(g, [x0 + 2, y0 + 7.05, 31], [x0 + 44, y0 + 7.05, 31], '#7d8590');
      // a geladeira de bebidas (porta de vidro, garrafas coloridas, luz)
      const fx = x1 - 24;
      K.box(g, fx, y0, x1, y0 + 11, 0, 38, { s: '#c8262e', e: '#a81a22', t: '#e83a42' });
      K.poly(g, [[fx + 2, y0 + 11.05, 34], [x1 - 2, y0 + 11.05, 34], [x1 - 2, y0 + 11.05, 6], [fx + 2, y0 + 11.05, 6]], '#e8f4fa', false);
      for (let z = 9; z < 31; z += 8) for (let i = 0; i < 6; i++) {
        const c = ['#ff7a17', '#7ee0a1', '#c8262e', '#f2c14e', '#4a7ac8', '#2f8a44'][(i + z) % 6];
        K.poly(g, [[fx + 4 + i * 3, y0 + 11.1, z + 6], [fx + 6 + i * 3, y0 + 11.1, z + 6], [fx + 6 + i * 3, y0 + 11.1, z], [fx + 4 + i * 3, y0 + 11.1, z]], c, false);
      }
      for (let z = 8; z < 34; z += 8) K.line(g, [fx + 2, y0 + 11.12, z], [x1 - 2, y0 + 11.12, z], '#9aa3b0');
      K.line(g, [fx + 3, y0 + 11.15, 32], [fx + 7, y0 + 11.15, 24], 'rgba(255,255,255,0.7)');
      K.poly(g, [[fx + 4, y0 + 11.1, 37], [x1 - 4, y0 + 11.1, 37], [x1 - 4, y0 + 11.1, 35.5], [fx + 4, y0 + 11.1, 35.5]], '#ffffff', false);
    });
  }
  function lanchFrente(x0, x1, y0) {
    const y1 = y0 + 12, vx0 = x0 + 6, vx1 = x0 + 58;
    return iso(x0 - 2, y0 - 2, x1 + 2, y1 + 2, 40, 3, (o, g) => {
      K.box(g, x0, y0, x1, y1, 0, 16, { s: '#c8262e', e: '#a81a22', t: '#e83a42' });
      K.poly(g, [[x0, y1 + 0.05, 13], [x1, y1 + 0.05, 13], [x1, y1 + 0.05, 10], [x0, y1 + 0.05, 10]], '#f2c14e', false);
      K.box(g, x0, y0, x1, y1, 16, 17, { s: '#3a3f47', e: '#2a2e35', t: '#4a505b' });
      // a vitrine aquecida dos salgados: coxinhas (gotas douradas), pastéis e pães de queijo
      K.box(g, vx0, y0 + 1, vx1, y1 - 1, 17, 18, INOX);
      for (let i = 0; i < 7; i++) {
        const px = vx0 + 3 + i * 7, py = y0 + 3;
        K.box(g, px, py, px + 4, py + 3, 18, 20, { s: '#d0782c', e: '#a85a1c', t: '#e8984a' });
        K.box(g, px + 1, py + 1, px + 3, py + 2, 20, 22, { s: '#d0782c', e: '#a85a1c', t: '#e8984a' });
      }
      for (let i = 0; i < 5; i++) { const px = vx0 + 4 + i * 10; K.box(g, px, y0 + 7, px + 7, y0 + 10, 18, 19.5, { s: '#e8c060', e: '#c8a040', t: '#f8d878' }); }
      K.box(g, vx0, y0 + 1, vx1, y0 + 2, 17, 30, { s: 'rgba(176,208,238,0.30)', e: 'rgba(150,186,222,0.30)', t: 'rgba(220,236,250,0.35)' });
      K.box(g, vx0, y1 - 2, vx1, y1 - 1, 17, 30, { s: 'rgba(176,208,238,0.30)', e: 'rgba(150,186,222,0.30)', t: 'rgba(220,236,250,0.35)' });
      K.box(g, vx1 - 1, y0 + 1, vx1, y1 - 1, 17, 30, { s: 'rgba(176,208,238,0.30)', e: 'rgba(150,186,222,0.30)', t: 'rgba(220,236,250,0.35)' });
      K.box(g, vx0, y0 + 1, vx1, y1 - 1, 30, 31, { s: 'rgba(255,200,120,0.45)', e: 'rgba(230,170,100,0.45)', t: 'rgba(255,220,160,0.4)' }); // a luz quente
      // os molhos (ketchup e mostarda) e o porta-guardanapo
      K.box(g, vx1 + 6, y0 + 4, vx1 + 9, y0 + 7, 17, 25, { s: '#d8262e', e: '#a81a22', t: '#ff4a52' });
      K.box(g, vx1 + 11, y0 + 4, vx1 + 14, y0 + 7, 17, 25, { s: '#f2c14e', e: '#c9982a', t: '#ffd76a' });
      K.box(g, vx1 + 17, y0 + 4, vx1 + 23, y0 + 7, 17, 21, ALU);
      K.box(g, vx1 + 18, y0 + 5, vx1 + 22, y0 + 6, 21, 24, { s: '#ffffff', e: '#e8e8e8', t: '#ffffff' });
      // o caixa
      K.box(g, x1 - 22, y0 + 2, x1 - 12, y0 + 8, 17, 21, ESC);
      K.box(g, x1 - 21, y0 + 2, x1 - 13, y0 + 3, 21, 27, { s: '#1b2230', e: '#15181f', t: '#2a2e35' });
      K.line(g, [x1 - 20, y0 + 3.05, 25], [x1 - 15, y0 + 3.05, 25], '#7ee0a1');
    });
  }

  /* ------------------------------------------------------------------ */
  /* O conforto: sofás virados para o pátio, a mesa de centro, a        */
  /* jardineira comprida junto da parede de vidro                       */
  /* ------------------------------------------------------------------ */
  // um sofá de n lugares (frente para +y), na cor dada
  function sofa(x0, y0, n, cor) {
    const x1 = x0 + n * 14 + 6, y1 = y0 + 14, c = cx3(cor, 0.2);
    return iso(x0, y0, x1, y1, 24, 3, (o, g) => {
      for (const [x, y] of [[x0 + 2, y0 + 2], [x1 - 3, y0 + 2], [x0 + 2, y1 - 2], [x1 - 3, y1 - 2]]) K.box(g, x - 0.8, y - 0.8, x + 0.8, y + 0.8, 0, 3, ESC);
      K.box(g, x0, y0, x1, y1, 3, 8, c);                                 // a base
      K.box(g, x0, y0, x1, y0 + 4, 8, 19, c);                            // o encosto
      K.box(g, x0, y0, x0 + 3, y1, 8, 13, c); K.box(g, x1 - 3, y0, x1, y1, 8, 13, c); // os braços
      for (let i = 0; i < n; i++) {
        const x = x0 + 3 + i * 14;
        K.box(g, x + 0.5, y0 + 4, x + 13.5, y1 - 0.5, 8, 10, cx3(shade(cor, 0.06), 0.2)); // as almofadas do assento
      }
      // uma almofada solta (listrada) num canto
      K.box(g, x0 + 4, y0 + 4, x0 + 10, y0 + 6, 10, 16, { s: '#f2c14e', e: '#c9982a', t: '#ffd76a' });
    });
  }
  // a mesa de centro baixa, com revistas e um vasinho
  function mesaCentro(x0, y0, x1, y1) {
    return iso(x0, y0, x1, y1, 16, 3, (o, g) => {
      for (const [x, y] of [[x0 + 1, y0 + 1], [x1 - 2, y0 + 1], [x0 + 1, y1 - 2], [x1 - 2, y1 - 2]]) K.box(g, x, y, x + 1, y + 1, 0, 7, { s: '#6e4628', e: '#55341c', t: '#8a5a34' });
      K.box(g, x0, y0, x1, y1, 7, 9, { s: '#a8743e', e: '#84562c', t: '#c48c54' });
      K.box(g, x0 + 3, y0 + 2, x0 + 10, y0 + 7, 9, 9.6, { s: '#4a7ac8', e: '#3a5aa0', t: '#a0c3ec' });
      K.box(g, x0 + 5, y0 + 3, x0 + 12, y0 + 8, 9.6, 10.2, { s: '#e86a5a', e: '#c04a3a', t: '#ffb0a0' });
      K.box(g, x1 - 7, y0 + 3, x1 - 3, y0 + 7, 9, 13, { s: '#f4f1ea', e: '#d6d0c5', t: '#2f6a4a' });
      const X = IX(x1 - 5, y0 + 5), Y = IY(x1 - 5, y0 + 5, 13);
      R(g, X - 1, Y - 3, 3, 2, '#ff7ab8'); R(g, X, Y - 4, 1, 1, '#ffd27a'); R(g, X, Y - 1, 1, 2, '#2f8a44');
    });
  }
  // a jardineira comprida (madeira, com plantas baixas) colada na parede de vidro entre as salas
  function jardineira(x0, x1, y0, y1, seed) {
    return iso(x0, y0, x1, y1, 26, 6, (o, g) => {
      K.box(g, x0, y0, x1, y1, 0, 9, { s: '#a8743e', e: '#84562c', t: '#3a2a1c' });
      K.box(g, x0, y0, x1, y1, 8.6, 9, { s: '#c48c54', e: '#a8743e', t: '#3a2a1c' });
      const cores = ['#2f6b3e', '#3c8a4c', '#4fa35c', '#275a34', '#5cb86a'];
      for (let y = y0 + 3; y < y1 - 2; y += 3) for (let k = 0; k < 4; k++) {
        const x = x0 + 2 + hash(seed + y * 3 + k) * (x1 - x0 - 4), h = 3 + hash(seed + y + k * 7) * 9;
        const X = Math.round(IX(x, y)), Y = Math.round(IY(x, y, 9));
        for (let j = 0; j < h; j++) R(g, X + Math.round(Math.sin(j * 0.5 + k) * 1.2), Y - j, 1, 1, cores[(k + j) % cores.length]);
        if (hash(seed * 3 + y + k) < 0.12) R(g, X - 1, Y - h - 1, 3, 2, ['#ff7ab8', '#ffd27a', '#ffffff'][k % 3]); // uma flor
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* As vidraças: a parede de vidro entre as salas (com a passagem      */
  /* larga) e a da frente da sala de lazer (com a porta automática)     */
  /* ------------------------------------------------------------------ */
  // vidraça baixa ao longo de y, na linha x, de y0 a y1, com os vãos [[a, b], ...]
  function vidroY(x, y0, y1, vaos) {
    const dentro = (y) => vaos.some(([a, b]) => y >= a && y < b);
    return iso(x - 2, y0, x + 2, y1, HV + 2, 2, (o, g) => {
      const x0 = x - 2, x1 = x + 2;
      for (let y = y0; y < y1; y += 16) {
        if (dentro(y)) continue;
        K.poly(g, [[x1, y + 16, 3], [x1, y, 3], [x1, y, HV - 3], [x1, y + 16, HV - 3]], 'rgba(160,196,232,0.14)', false);
        if ((y / 16) % 2 === 0) K.line(g, [x1, y + 13, HV - 6], [x1, y + 9, HV - 16], 'rgba(255,255,255,0.32)');
      }
      for (let y = y0; y <= y1; y += 32) {
        if (dentro(y) && dentro(y - 1)) continue;
        const pilar = (y - y0) % 128 === 0;
        K.box(g, x0, y - (pilar ? 2 : 1), x1, y + (pilar ? 2 : 1), 0, HV, pilar ? PILAR : ALU);
      }
      // os batentes dos vãos e a soleira/viga, interrompidas nos vãos
      const cortes = [y0];
      for (const [a, b] of vaos) { K.box(g, x0, a - 2, x1, a, 0, HV, ALU); K.box(g, x0, b, x1, b + 2, 0, HV, ALU); cortes.push(a, b); }
      cortes.push(y1);
      for (let i = 0; i < cortes.length; i += 2) {
        K.box(g, x0, cortes[i], x1, cortes[i + 1], 0, 3, { s: '#4a505b', e: '#353a43', t: '#6b717b' });
        K.box(g, x0, cortes[i], x1, cortes[i + 1], HV - 3, HV, { s: '#e9ecef', e: '#b9c0c9', t: '#ffffff' });
      }
    });
  }
  // a viga com a placa em cima da passagem entre as salas (de quem vem da entrada, lê-se no lado leste)
  function placaPassagem(x, a, b) {
    const w = b - a, img = plana(w, 12, (g) => {
      R(g, 0, 0, w, 12, '#22262e'); R(g, 0, 11, w, 1, '#0f1116');
      const s = 'CHECK-IN · EMBARQUE', tw = txtW(s, 1);
      txt(g, s, Math.round((w - tw) / 2) + 4, 4, 1, '#f7c843');
      // a seta ← (para dentro, rumo ao check-in): na face leste, a esquerda da imagem fica ao sul
      const sx = Math.round((w - tw) / 2) - 6;
      R(g, sx, 5, 6, 2, '#f7c843'); for (let j = 0; j < 3; j++) { R(g, sx + 1 + j, 4 - j, 1, 1, '#f7c843'); R(g, sx + 1 + j, 7 + j, 1, 1, '#f7c843'); }
    });
    return iso(x - 3, a, x + 3, b, HV + 18, 2, (o, g) => {
      K.box(g, x - 2, a - 2, x + 2, b + 2, HV, HV + 3, ALU);
      K.box(g, x - 1, a, x + 1, b, HV + 3, HV + 15, { s: '#2a2f38', e: '#1d2026', t: '#3a3f47' });
      o.parede(img, [x + 1.05, b, HV + 15], [0, -1, 0]);
    });
  }
  // a porta automática de correr na vidraça leste (e.open de 0 a 1), com a placa ENTRADA em cima
  function desenhaPortaLeste(g, sc, e) {
    K.isoT(g, sc);
    const x = e.xv + 2, a = e.a, b = e.b, L = b - a, Hd = 30, d = Math.max(0, Math.min(1, e.open || 0)) * (L / 2 - 3);
    const P = (u, z) => [x, b - u, z];
    for (const [u0, u1] of [[2 - d, L / 2 - d], [L / 2 + d, L - 2 + d]]) {
      K.poly(g, [P(u0, 1), P(u1, 1), P(u1, Hd), P(u0, Hd)], 'rgba(176,208,238,0.24)', false);
      K.line(g, P(u0, 1), P(u0, Hd), '#b9c0c9'); K.line(g, P(u1, 1), P(u1, Hd), '#b9c0c9');
      K.line(g, P(u0 + 3, Hd - 4), P(u0 + 7, Hd - 12), 'rgba(255,255,255,0.45)');
    }
    K.box(g, x - 4, a, x, b, Hd, HV, ALU);
    if (!e.placa) e.placa = plana(30, 8, (gg) => { R(gg, 0, 0, 30, 8, '#22262e'); txt(gg, 'ENTRADA', 1, 2, 1, '#f7c843'); });
    K.box(g, x - 3, a + 1, x, b - 1, HV + 1, HV + 9, { s: '#2a2f38', e: '#1d2026', t: '#3a3f47' });
    K.setMap(g, sc, [x + 0.05, b - 1, HV + 9], [0, -1, 0], [0, 0, -1]); g.drawImage(e.placa, 0, 0); K.isoT(g, sc);
    return null;
  }
  // a marquise lá fora: a laje fina sobre a calçada, dois pilares e o letreiro AEROPORTO.
  // Vem em duas peças: parte 'pilares' (entra na ordem de profundidade como qualquer móvel) e parte 'teto'
  // (a laje e o letreiro, pintados por cima de tudo: ficam bem acima da cabeça de quem anda na calçada,
  // então ninguém aparece "na frente" da placa por engano).
  const MQ = { z0: 66, z1: 70 };
  function marquise(xv, a, b, parte) {
    const x0 = xv + 2, x1 = xv + 54, y0 = a - 52, y1 = b + 52, z0 = MQ.z0, z1 = MQ.z1;
    if (parte === 'pilares') {
      return [y0 + 6, y1 - 6].map((y) => iso(x1 - 5, y - 2, x1 - 1, y + 2, z0 + 4, 2, (o, g) => K.box(g, x1 - 5, y - 2, x1 - 1, y + 2, 0, z0, PILAR)));
    }
    // o letreiro (de frente para a rua): a faixa azul "AEROPORTO", o aviãozinho rosa com CONFINS embaixo e
    // o friso rosa (as cores da Trivento). Só letra de 2 px: a placa fica de lado, e a letra de 1 px se
    // desmancha na diagonal. Baixo de propósito, para não tampar a loja lá dentro.
    const LH = 33;
    const letreiro = plana(y1 - y0 - 8, LH, (g) => {
      const w = y1 - y0 - 8, mid = Math.round(w / 2);
      R(g, 0, 0, w, LH, '#f4f1ea');
      R(g, 0, 0, w, 12, '#2a3550'); R(g, 0, 12, w, 1, '#1b2338');
      for (const x of [6, w - 9]) { R(g, x, 4, 3, 3, '#f2c14e'); R(g, x + 1, 5, 1, 1, '#fff3c0'); } // as estrelinhas da faixa
      const t1 = 'AEROPORTO';
      txt(g, t1, mid - Math.round(txtW(t1, 2) / 2), 1, 2, '#ffffff');
      const t2 = 'CONFINS', w2 = txtW(t2, 3), x2 = mid - Math.round((w2 + 18) / 2) + 18;
      txt(g, t2, x2, 15, 3, '#2a3550');
      // o aviãozinho decolando (rosa), antes do nome
      const ax = x2 - 18, ay = 17;
      R(g, ax, ay + 5, 11, 2, '#fe0178'); R(g, ax + 9, ay + 4, 3, 2, '#fe0178');  // a fuselagem subindo
      R(g, ax + 4, ay + 1, 2, 4, '#fe0178');                                       // a asa
      R(g, ax + 3, ay + 7, 3, 2, '#b3004f');                                       // a asa de baixo
      R(g, ax, ay + 2, 2, 3, '#fe0178');                                           // a cauda
      R(g, 0, LH - 2, w, 2, '#fe0178');
    });
    return iso(x0, y0, x1 + 2, y1, z1 + LH + 12, 3, (o, g) => {
      K.box(g, x0, y0, x1, y1, z0, z1, { s: '#e9ecef', e: '#c8ccd2', t: '#f7f8fa' });
      // o friso rosa na borda da laje, do lado da rua e do lado de baixo
      K.box(g, x1 - 0.6, y0, x1, y1, z0 + 1.2, z0 + 2.2, { e: '#fe0178' });
      K.box(g, x0, y1 - 0.6, x1, y1, z0 + 1.2, z0 + 2.2, { s: '#fe0178' });
      // a luz embaixo da laje (spots)
      for (let y = y0 + 12; y < y1 - 8; y += 18) K.box(g, x1 - 22, y - 1, x1 - 20, y + 1, z0 - 0.6, z0, { s: '#fff3c0', e: '#fff3c0', t: '#fff3c0' });
      // o letreiro em cima da laje, de frente para a rua, com a moldura escura
      K.box(g, x1 - 5, y0 + 3, x1 - 1, y1 - 3, z1, z1 + LH + 2, { s: '#3a3f47', e: '#2a2e35', t: '#5d6573' });
      o.parede(letreiro, [x1 - 0.95, y1 - 4, z1 + LH + 1], [0, -1, 0]);
      // dois refletores no alto, apontados para o letreiro
      for (const y of [y0 + 18, y1 - 18]) {
        K.box(g, x1 - 3, y - 0.5, x1 + 1, y + 0.5, z1 + LH + 2, z1 + LH + 3, { s: '#5d6573', e: '#3a3f47', t: '#8a929c' });
        K.box(g, x1 + 0.5, y - 1.5, x1 + 2, y + 1.5, z1 + LH + 1, z1 + LH + 4, { s: '#2a2e35', e: '#fff3c0', t: '#3a3f47' });
      }
    });
  }

  DL.AeroLazer = { paredeN, lanchFundo, lanchFrente, sofa, mesaCentro, jardineira, vidroY, placaPassagem, desenhaPortaLeste, marquise };
})();
