/* Venti Experience — a rua da Faculdade Serra Dourada e da Praça Jovem (mapa jogável, à noite).
   É a rua do DataLab original (referencia/17) ESPELHADA: a rua sobe pela DIREITA da tela e as
   fachadas olham para a direita, para a rua. De baixo para cima:
     1. FACULDADE SERRA DOURADA (fotos 16, 06, 07) — prédio de esquina; a frente é uma parede reta em
        DIAGONAL que corta a esquina, com a porta de vidro. É o centro da cena: luz quente e suave.
     2. PRAÇA JOVEM, colada na faculdade, onde antes ficava o prédio do DataLab: quadra, pista de skate,
        bowl, quadras de basquete, vôlei e society, muro de grafite e convivência (maps/rua-praca.js, carregado
        antes deste arquivo); ela vai até o fim da rua, onde antes ficavam os jardins
   O carro chega pela viagem (abertura.js) e fica parado no meio-fio; o boneco desce e anda pela calçada
   até a porta: "Pressione E para entrar".

   Como é desenhado: cada prédio é pintado UMA vez num sprite (já com a cor da noite e as luzes) e o
   chão também (calçada, rua, faixas e as poças de luz). A cada quadro é só copiar. Sem luz dinâmica.

   Letras do mapa: K calçada · A asfalto · E vaga (junto ao meio-fio) · X prédio/muro · J canteiro · Z borda
                   ρ θ ψ γ σ β os pisos da praça (rua-praca.js) */
(function () {
  'use strict';
  const DL = window.DL, T = DL.T, R = DL.R, hash = DL.hash, K = DL.isoKit, A = DL.Arte, P = DL.Pecas, PR = DL.RuaPraca;
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

  /* ------------------------------------------------------------------ */
  /* Layout (tiles)                                                      */
  /* ------------------------------------------------------------------ */
  const W = 46, H = 72;
  const FRENTE = 22;                         // a linha das fachadas (x); a calçada vai daqui até a vaga
  const VAGA = [27, 29], RUA = [29, 37], CALC2 = [37, 40];
  const TRANSV = [62, 68];                   // a rua transversal (y), ao sul da faculdade
  const SERRA = { x0: 5, y0: 43, x1: 22, y1: 59, c: 7, h: 118 };  // c = o tamanho do corte da esquina
  // colada na Serra Dourada fica a Praça Jovem (y 2–43, rua-praca.js), que tomou o lugar dos jardins
  const JARDINS = [];
  const PREDIOS = [SERRA];
  const noCorte = (x, y) => x + y > SERRA.x1 + SERRA.y1 - SERRA.c; // na frente da parede diagonal (é calçada)
  function letra(tx, ty) {
    if (tx < 1 || ty < 1 || tx >= W - 1 || ty >= H - 1) return 'Z';
    const x = tx + 0.5, y = ty + 0.5;
    for (const b of PREDIOS) if (x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1) return b === SERRA && noCorte(x, y) ? 'K' : 'X';
    const lp = PR.letra(x, y); if (lp) return lp;
    if (y > TRANSV[0] && y < TRANSV[1]) return x < RUA[1] ? 'A' : x < CALC2[1] ? 'K' : 'J';
    if (x > RUA[0] && x < RUA[1]) return 'A';
    if (x > VAGA[0] && x < VAGA[1]) return y < SERRA.y1 + 1 ? 'E' : 'K';
    if (x > FRENTE && x < VAGA[0]) return 'K';
    if (x > CALC2[0] && x < CALC2[1]) return 'K';
    if (y > SERRA.y1 && y < TRANSV[0] && x < VAGA[0]) return 'K';     // calçada ao sul da faculdade
    if (y > TRANSV[1] && y < TRANSV[1] + 2 && x < CALC2[1]) return 'K'; // calçada do outro lado da transversal
    return 'J';
  }
  const ROWS = [];
  for (let y = 0; y < H; y++) { let s = ''; for (let x = 0; x < W; x++) s += letra(x, y); ROWS.push(s); }
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 'Z' : ROWS[Math.floor(y)][Math.floor(x)]);
  Object.assign(DL.SOLID_TILES, { A: 1, E: 1, X: 1, J: 1, Z: 1 });
  for (const k of PR.SOLIDOS) DL.SOLID_TILES[k] = 1; // o bowl (rua-praca.js)

  // as cores da noite
  const C = { asf: '#22252f', asf2: '#272a35', calc: '#474a58', junta: '#3c3f4c', guia: '#6b6f7e', grama: '#1b3327', grama2: '#22402f', vaga: '#292c37', faixa: '#8f93a3', amarelo: '#8a7636', borda: '#10131c' };
  const CHAO = Object.assign({ K: C.calc, A: C.asf, E: C.vaga, X: '#171a22', J: C.grama, Z: C.borda }, PR.CHAO);
  for (const k in CHAO) DL.FLOORS[k] = (g, px, py) => R(g, px, py, T, T, CHAO[k]);

  /* ------------------------------------------------------------------ */
  /* Ferramentas de desenho                                              */
  /* ------------------------------------------------------------------ */
  // um sprite em espaço isométrico: fn desenha com K.box / K.poly como se fosse a cena
  function isoSpr(x0, y0, x1, y1, alt, pad, fn) {
    const X0 = Math.floor(x0 - y1) - pad, X1 = Math.ceil(x1 - y0) + pad, Y0 = Math.floor((x0 + y0) / 2 - alt) - pad, Y1 = Math.ceil((x1 + y1) / 2) + pad;
    const c = DL.mk(X1 - X0, Y1 - Y0), g = c.getContext('2d'), fsc = { S: 1, ox: X0, oy: Y0 };
    g.imageSmoothingEnabled = false; g.lineWidth = 1; g.lineJoin = 'round';
    const o = { c, g, fsc, X0, Y0, iso() { K.isoT(g, fsc); },
      // escurece o que já foi desenhado (a noite); o que vier depois fica aceso
      noite(a) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(10,13,38,' + a + ')'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; K.isoT(g, fsc); },
      // cola uma imagem plana numa parede: O = canto de cima (x, y, z) e U = para onde a imagem anda
      parede(img, O, U, alpha) { K.setMap(g, fsc, O, U, [0, 0, -1]); g.globalAlpha = alpha == null ? 1 : alpha; g.drawImage(img, 0, 0); g.globalAlpha = 1; K.isoT(g, fsc); },
      brilho(x, y, z, r, rgb, a) { g.globalCompositeOperation = 'lighter'; const X = x - y, Y = (x + y) / 2 - z, gr = g.createRadialGradient(X, Y, 0, X, Y, r); gr.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)'); g.fillStyle = gr; g.fillRect(X - r, Y - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over'; },
    };
    K.isoT(g, fsc);
    fn(o, g);
    return o;
  }
  const desenha = (g, sc, e) => { K.isoT(g, sc); g.drawImage(e.spr.c, e.spr.X0, e.spr.Y0); };
  // uma imagem plana (parede vista de frente) com a camada do que acende
  function plana(w, h, fn) {
    const c = DL.mk(w, h), l = DL.mk(w, h);
    fn(c.getContext('2d'), l.getContext('2d'));
    return { c, l };
  }
  // paredes de um bloco: sul (y = y1) e leste (x = x1), com a imagem de cada uma
  const paredeSul = (o, b, img, alpha, x0, x1) => o.parede(img, [(x0 == null ? b.x0 : x0) * T, b.y1 * T, b.h], [1, 0, 0], alpha);
  const paredeLeste = (o, b, img, alpha, y1) => o.parede(img, [b.x1 * T, (y1 == null ? b.y1 : y1) * T, b.h], [0, -1, 0], alpha);

  /* ------------------------------------------------------------------ */
  /* Faculdade Serra Dourada                                             */
  /* ------------------------------------------------------------------ */
  function fazSerra() {
    const b = SERRA, f = A.serra(), cT = b.c * T, alto = f.alto, marq = f.marq, hh = b.h;
    // lateral da rua (leste): metal, a faixa da marquise e a vidraça com plantas (foto 07)
    const wl = (b.y1 - b.c - b.y0) * T;
    const leste = plana(wl, hh, (g, q) => {
      A.metal(g, 0, 0, wl, alto, true);
      R(g, 0, alto, wl, marq, '#b05a2a'); R(g, 0, alto, wl, 2, '#cf7440'); R(g, 0, alto + marq - 3, wl, 3, '#7c3c1c');
      for (let i = 6; i < wl; i += 13) R(g, i, alto + 2, 1, marq - 5, '#9c4e24');
      R(g, 0, alto + marq, wl, hh - alto - marq, '#c4c7cc'); R(g, 0, alto + marq, wl, 3, '#9a9ea6'); R(g, 0, hh - 4, wl, 4, '#a6aab1');
      for (let k = 0; k < 3; k++) {
        const vx = 8 + k * 46, vw = 38, vy = alto + marq + 6, vh = 26;
        R(g, vx - 1, vy - 1, vw + 2, vh + 2, '#9aa3b0'); R(g, vx, vy, vw, vh, '#58606c'); R(g, vx + 19, vy, 1, vh, '#c8ced6');
        q.fillStyle = '#eccf9f'; q.fillRect(vx, vy, vw, vh); R(q, vx + 19, vy, 1, vh, '#e6dccb');
        R(q, vx, vy, vw, 4, '#f6e2bb'); R(q, vx, vy + vh - 5, vw, 5, '#dfbf8e'); R(q, vx, vy + 10, vw, 1, '#e6dccb'); // janela acesa: luz mais clara em cima, travessa no meio
        for (let i = 0; i < 4; i++) { const px = vx + 3 + i * 10, h = 7 + ((i + k) * 5) % 6; for (let j = -2; j <= 2; j++) { R(g, px + j, hh - 4 - h + Math.abs(j) * 2, 1, h - Math.abs(j) * 2, j % 2 ? '#3c7a46' : '#2f6238'); R(q, px + j, hh - 4 - h + Math.abs(j) * 2, 1, h - Math.abs(j) * 2, j % 2 ? '#2a5a34' : '#1f4628'); } }
      }
      for (let i = 14; i < wl; i += 22) R(q, i, alto + marq, 2, 1, '#fff1cf');
    });
    // lateral da transversal (sul): metal, marquise e dois painéis iluminados (foto 07)
    const ws = (b.x1 - b.c - b.x0) * T;
    const sul = plana(ws, hh, (g, q) => {
      A.metal(g, 0, 0, ws, alto, false);
      R(g, 0, alto, ws, marq, '#c9662f'); R(g, 0, alto, ws, 2, '#e58a4e'); R(g, 0, alto + marq - 3, ws, 3, '#8f4520');
      for (let i = 4; i < ws; i += 13) R(g, i, alto + 2, 1, marq - 5, '#b55a28');
      R(g, 0, alto + marq, ws, hh - alto - marq, '#d3d6da'); R(g, 0, alto + marq, ws, 3, '#a9adb4'); R(g, 0, hh - 4, ws, 4, '#b4b8be');
      // dois cartazes simples: o brasão num bloco de cor e UMA palavra grande (letra 2×), para ler de longe
      for (const [px, cor, palavra, tc] of [[12, '#c9662f', 'SERRA', '#3a3f4a'], [82, '#3c8a4a', '2026', '#c8262e']]) {
        const top = alto + marq + 7;
        R(g, px - 1, top - 1, 68, 28, '#7d8590');
        for (const G of [g, q]) { R(G, px, top, 66, 26, '#f4f1e8'); R(G, px + 2, top + 2, 19, 22, cor); A.brasao(G, px + 4, top + 2, 1, '#ffffff'); A.text(G, palavra, px + 24, top + 8, 2, tc); }
      }
      for (let i = 10; i < ws; i += 22) R(q, i, alto + marq, 2, 1, '#fff1cf');
    });
    const x0 = b.x0 * T, y0 = b.y0 * T, x1 = b.x1 * T, y1 = b.y1 * T;
    return isoSpr(x0, y0, x1, y1, hh, 44, (o, g) => {
      // cobertura (um pentágono: a esquina cortada), com platibanda, calha e as máquinas de ar
      const topo = [[x0, y0, hh], [x1, y0, hh], [x1, y1 - cT, hh], [x1 - cT, y1, hh], [x0, y1, hh]];
      K.poly(g, topo, '#5b616d');
      K.poly(g, [[x0 + 5, y0 + 5, hh], [x1 - 5, y0 + 5, hh], [x1 - 5, y1 - cT - 2, hh], [x1 - cT - 2, y1 - 5, hh], [x0 + 5, y1 - 5, hh]], '#4a505b');
      for (let i = 1; i < 8; i++) K.line(g, [x0 + 5, y0 + i * 30, hh], [x1 - 5, y0 + i * 30, hh], '#444a55');
      for (const [ax, ay] of [[x0 + 40, y0 + 40], [x0 + 110, y0 + 60], [x0 + 60, y0 + 150]]) { K.box(g, ax, ay, ax + 26, ay + 18, hh, hh + 10, { s: '#8d95a2', e: '#737b88', t: '#aab1bd' }); K.box(g, ax + 6, ay + 4, ax + 20, ay + 14, hh + 10, hh + 11, { t: '#3a3f4a' }); }
      paredeSul(o, b, sul.c, 1, b.x0, b.x1 - b.c);
      paredeLeste(o, b, leste.c, 1, b.y1 - b.c);
      // a frente, em diagonal: fica de frente para a câmera, é só colar
      const FX = x1 - cT - y1 + 4, FY = (x1 - cT + y1) / 2 - f.chao;
      K.poly(g, [[x1 - cT, y1, 0], [x1, y1 - cT, 0], [x1, y1 - cT, hh - alto - marq], [x1 - cT, y1, hh - alto - marq]], '#d3d6da');
      K.poly(g, [[x1 - cT, y1, hh - alto - marq], [x1, y1 - cT, hh - alto - marq], [x1, y1 - cT, hh], [x1 - cT, y1, hh]], '#b9c1cc');
      g.drawImage(f.base, FX, FY);
      K.line(g, [x1 - cT, y1, 0], [x1 - cT, y1, hh], '#e8ecf1'); K.line(g, [x1, y1 - cT, 0], [x1, y1 - cT, hh], '#8d95a2');
      o.noite(0.5);
      /* aceso: letreiro, recepção, vidraças, painéis e o fio de luz da marquise */
      paredeSul(o, b, sul.l, 0.75, b.x0, b.x1 - b.c);
      paredeLeste(o, b, leste.l, 0.9, b.y1 - b.c);
      g.drawImage(f.luz, FX, FY);
      const px = x1 - cT + (f.porta + 4) / 2, py = y1 - (f.porta + 4) / 2; // a porta, no chão (anda meio pixel do mundo por pixel da tela)
      o.brilho(px, py, 20, 70, '255,196,128', 0.34);          // a recepção
      o.brilho(px + 2, py + 2, 50, 110, '255,200,140', 0.16); // a marquise inteira, bem suave
      o.brilho(x1 - cT / 2, y1 - cT / 2, 88, 80, '225,235,255', 0.12); // o letreiro
      o.brilho(x1, y1 - cT - 70, 22, 46, '255,205,150', 0.2); // a vidraça da lateral
    });
  }

  /* ------------------------------------------------------------------ */
  /* O muro baixo do jardim                                              */
  /* ------------------------------------------------------------------ */
  // muro baixo na beira da calçada (fecha o jardim depois da praça): reboco claro com capa de pedra
  function fazMuro(j) {
    const x0 = (FRENTE - 0.5) * T, x1 = FRENTE * T - 2, y0 = j.y0 * T + 4, y1 = j.y1 * T - 4, h = 11;
    return isoSpr(x0, y0, x1, y1, h + 12, 6, (o, g) => {
      K.box(g, x0, y0, x1, y1, 0, h, { s: '#8f8a80', e: '#a39d91', t: '#b9b3a6' });
      K.box(g, x0 - 1, y0 - 1, x1 + 1, y1 + 1, h, h + 2, { s: '#6f6a62', e: '#857f75', t: '#c9c3b6' });
      for (let y = y0; y <= y1; y += 40) K.box(g, x0 - 1, y - 2, x1 + 1, y + 3, 0, h + 5, { s: '#77726a', e: '#8d877c', t: '#c9c3b6' }); // pilaretes
      for (let y = y0 + 6; y < y1; y += 5) K.line(g, [x1, y, 3 + ((y * 7) % 5)], [x1, y + 2, 3 + ((y * 7) % 5)], '#8a857a');
      o.noite(0.55);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Objetos pequenos (sprites de frente, "em pé" no chão)               */
  /* ------------------------------------------------------------------ */
  // escurece um sprite para a noite
  function daNoite(src, a) {
    const c = DL.mk(src.width, src.height), g = c.getContext('2d');
    g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(10,13,38,' + a + ')'; g.fillRect(0, 0, c.width, c.height);
    return c;
  }
  let HALO = null;
  function halo() { // o brilho de um poste, feito uma vez
    if (HALO) return HALO;
    HALO = DL.mk(64, 64); const g = HALO.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,214,150,0.85)'); gr.addColorStop(0.25, 'rgba(255,196,120,0.3)'); gr.addColorStop(1, 'rgba(255,190,110,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return HALO;
  }
  // um objeto em pé: o sprite fica com a base no centro do tile. Devolve a caixa do desenho (rect, para o motor
  // saber o que está embaixo do mouse) e a base (X, Y), que o poste usa para pôr a luz
  const emPe = (g, sc, e) => {
    K.isoT(g, sc);
    const X = Math.round(e.px + 8 - (e.py + 8)), Y = Math.round((e.px + 8 + e.py + 8) / 2);
    const x0 = X - (e.img.width >> 1), y0 = Y - e.img.height + (e.dy || 0);
    g.drawImage(e.img, x0, y0);
    return { rect: [x0, y0, x0 + e.img.width, y0 + e.img.height], X, Y };
  };
  function fazPoste(lado) {
    const c = DL.mk(26, 62), g = c.getContext('2d'), x = lado > 0 ? 6 : 19;
    R(g, x, 4, 2, 58, '#4a4f5c'); R(g, x, 4, 1, 58, '#6b7080'); R(g, x - 1, 60, 4, 2, '#2a2d37');
    if (lado > 0) { R(g, x, 4, 14, 1, '#6b7080'); R(g, x + 11, 5, 6, 2, '#fff3d6'); } else { R(g, x - 12, 4, 14, 1, '#6b7080'); R(g, x - 15, 5, 6, 2, '#fff3d6'); }
    return c;
  }
  function desenhaPoste(g, sc, e) {
    const h = emPe(g, sc, e), { X, Y } = h;
    g.globalCompositeOperation = 'lighter';
    g.drawImage(halo(), X + e.lado * 8 - 20, Y - 58 - 20, 40, 40);
    g.globalCompositeOperation = 'source-over';
    return h;
  }
  function fazVaso(seed) {
    const c = DL.mk(22, 26), g = c.getContext('2d');
    R(g, 3, 16, 16, 10, '#5a5d6a'); R(g, 3, 16, 16, 2, '#7a7e8c'); R(g, 3, 24, 16, 2, '#3c3f4c');
    for (let i = 0; i < 9; i++) { const px = 4 + i * 2 - (i % 2), h = 7 + Math.round(hash(seed * 5 + i) * 9); R(g, px, 17 - h, 1, h, i % 3 ? '#2f6a40' : '#3f8a50'); if (i % 3 === 0) R(g, px - 1, 17 - h + 2, 3, 2, '#3f8a50'); }
    return daNoite(c, 0.4);
  }
  function fazCamera() { // o poste com as câmeras (foto 06)
    const c = DL.mk(16, 58), g = c.getContext('2d');
    R(g, 7, 6, 2, 52, '#2a2f38'); R(g, 7, 6, 1, 52, '#4a4f5c'); R(g, 2, 10, 5, 3, '#c8ccd2'); R(g, 9, 13, 5, 3, '#c8ccd2'); R(g, 3, 17, 5, 3, '#c8ccd2'); R(g, 7, 24, 2, 2, '#3a6bff');
    return c;
  }
  function fazBanco() {
    const c = DL.mk(26, 14), g = c.getContext('2d');
    R(g, 1, 4, 24, 3, '#6b4a30'); R(g, 1, 4, 24, 1, '#8a6442'); R(g, 1, 0, 24, 3, '#5a3e28'); R(g, 3, 7, 2, 7, '#2a2d37'); R(g, 21, 7, 2, 7, '#2a2d37');
    return daNoite(c, 0.4);
  }
  // moto estacionada em perspectiva (o mesmo desenho do lago, sem piloto), de bico para a rua
  function fazMoto(cor, ty) {
    const L = DL.Lago && DL.Lago.L, x = 28 * T, y = (ty + 0.5) * T;
    return isoSpr(x - 16, y - 8, x + 16, y + 8, 16, 8, (o, g) => { if (L) L.drawCarAt(g, x, y, 0, cor, { tipo: 4, semPiloto: true }); o.noite(0.45); });
  }
  // o carro do jogador (o mesmo desenho do lago), parado de frente para a câmera; 3 estados da porta
  // (no meio da vaga 47–53, entre as duas linhas brancas)
  const CAR = { x: 28 * T, y: 50 * T, ang: Math.PI / 2 };
  function fazCarro(porta) {
    const L = DL.Lago && DL.Lago.L, cor = (DL.Lago && DL.Lago.PAL.wa3) || '#3a6ea5';
    return isoSpr(CAR.x - 34, CAR.y - 44, CAR.x + 34, CAR.y + 44, 34, 20, (o, g) => { if (L) L.drawCarAt(g, CAR.x, CAR.y, CAR.ang, cor, { doorOpen: porta }); o.noite(0.42); });
  }

  /* ------------------------------------------------------------------ */
  /* Trânsito: carros e motos passando pela rua                         */
  /* ------------------------------------------------------------------ */
  // Duas faixas na rua (x 29–37): a da esquerda desce (+y), a da direita sobe (−y). Cada veículo entra por uma
  // ponta, segue reto e sai pela outra; quem vem atrás freia para não encostar no da frente. Mesmo desenho do
  // trânsito do lago (DL.Lago.L.drawCarAt: sedã, hatch, SUV, picape e moto com piloto), pintado UMA vez por
  // tipo/cor/sentido já com a noite e os faróis acesos; a cada quadro é só copiar na posição nova.
  // Sem colisão: o asfalto já é sólido para quem anda (jogador e pedestres nunca pisam na rua).
  const TRANSITO_N = 10;
  const FAIXAS = [{ x: 31 * T, dir: 1 }, { x: 35 * T, dir: -1 }];
  const Y_ENTRA = -3 * T, Y_SAI = (H + 3) * T, ESMAECE = 4 * T; // nascem e somem fora da borda, esmaecendo
  const TIPOS_V = [[0, 22], [1, 20], [2, 14], [3, 10], [4, 34]]; // [tipo, peso]: um terço são motos
  const CORES_CARRO = ['#c8ccd2', '#e9ecef', '#8a3038', '#2a2f38', '#3a6ea5', '#b8333a', '#5a6b3a', '#d9a82b', '#4a4f5c', '#6a4a8a'];
  const CORES_MOTO = ['#c8262e', '#2a2f38', '#3a6ea5', '#e9ecef', '#d9a82b', '#2f7a4a'];
  const FORA = [-1e4, -1e4, -1e4 + 1, -1e4 + 1];
  const SPR_V = {};
  const sorteia = (lista) => lista[Math.floor(Math.random() * lista.length)];
  function sorteiaTipo() {
    let r = Math.random() * 100;
    for (const [tipo, peso] of TIPOS_V) { if ((r -= peso) < 0) return tipo; }
    return 0;
  }
  function spriteVeiculo(tipo, cor, dir) {
    const k = tipo + cor + dir;
    if (SPR_V[k]) return SPR_V[k];
    const L = DL.Lago && DL.Lago.L;
    if (!L) return null;
    const moto = tipo === 4, rx = FAIXAS[dir > 0 ? 0 : 1].x, ry = 20 * T, ang = (dir * Math.PI) / 2;
    const m = moto ? 18 : 34, a = moto ? 18 : 44, fu = moto ? 13 : 30;
    const o = isoSpr(rx - m, ry - a, rx + m, ry + a, moto ? 28 : 34, 24, (o2, g) => {
      L.drawCarAt(g, rx, ry, ang, cor, { tipo });
      o2.noite(0.45);
      // acesos depois da noite: faróis na frente, lanternas atrás
      for (const v of moto ? [0] : [-8, 8]) {
        o2.brilho(rx + v, ry + dir * fu, moto ? 11 : 8, moto ? 6 : 7, '255,236,190', 0.9);
        o2.brilho(rx + v, ry - dir * fu, moto ? 9 : 7, 4, '255,60,50', 0.65);
      }
    });
    return (SPR_V[k] = { o, rx, ry });
  }
  function desenhaVeiculo(g, sc, e) {
    if (!e.ativo || !e.spr) return;
    const s2 = e.spr, dx = e.x - s2.rx, dy = e.y - s2.ry;
    K.isoT(g, sc);
    g.globalAlpha = e.alfa;
    g.drawImage(s2.o.c, Math.round(s2.o.X0 + dx - dy), Math.round(s2.o.Y0 + (dx + dy) / 2));
    g.globalAlpha = 1;
  }
  const progresso = (e) => (e.dir > 0 ? e.y - Y_ENTRA : Y_SAI - e.y); // quanto já andou na faixa
  function guarda(e) { e.ativo = false; e.isoRect = FORA; }
  function solta(e, f) {
    const tipo = sorteiaTipo(), moto = tipo === 4;
    Object.assign(e, { ativo: true, tipo, dir: f.dir, x: f.x, y: f.dir > 0 ? Y_ENTRA : Y_SAI, meio: moto ? 13 : 31, larg: moto ? 3 : 13,
      vMax: moto ? 95 + Math.random() * 30 : 70 + Math.random() * 25, alfa: 0 });
    e.v = e.vMax * 0.85;
    e.spr = spriteVeiculo(tipo, sorteia(moto ? CORES_MOTO : CORES_CARRO), f.dir);
    if (!e.spr) guarda(e);
  }
  function passoTransito(tr, dt) {
    for (let i = 0; i < FAIXAS.length; i++) {
      const f = FAIXAS[i];
      const naFaixa = tr.frota.filter((e) => e.ativo && e.dir === f.dir).sort((a, b) => progresso(b) - progresso(a)); // da frente para trás
      // segue o da frente: freia até parar a 14 px dele, acelera de novo quando abre espaço
      for (let j = 0; j < naFaixa.length; j++) {
        const e = naFaixa[j], frente = naFaixa[j - 1];
        let alvo = e.vMax;
        if (frente) {
          const vao = progresso(frente) - frente.meio - (progresso(e) + e.meio);
          if (vao < 90) alvo = Math.min(e.vMax, Math.max(0, (vao - 14) * 1.4), frente.v + Math.max(0, vao - 30));
        }
        e.v += (alvo - e.v) * Math.min(1, dt * (alvo < e.v ? 5 : 1.6));
        e.y += e.dir * e.v * dt;
        const andou = progresso(e), falta = Y_SAI - Y_ENTRA - andou;
        e.alfa = clamp(Math.min(andou, falta) / ESMAECE, 0, 1);
        e.isoRect = [e.x - e.larg, e.y - e.meio, e.x + e.larg, e.y + e.meio];
        if (falta <= 0) guarda(e);
      }
      // entra outro quando dá a hora e a entrada está livre (intervalo sorteado: ora vazio, ora fila)
      tr.espera[i] -= dt;
      const ultimo = naFaixa[naFaixa.length - 1];
      const livre = !ultimo || progresso(ultimo) - ultimo.meio > 80;
      if (tr.espera[i] <= 0 && livre) {
        const e = tr.frota.find((v) => !v.ativo);
        if (e) solta(e, f);
        tr.espera[i] = 1.6 + Math.random() * 4.5;
      }
    }
  }
  function iniciaTransito(w) {
    const tr = { frota: w.items.filter((e) => e.kind === 'rua-transito'), espera: [Math.random() * 2, Math.random() * 2] };
    for (const e of tr.frota) guarda(e);
    // a rua já está movimentada quando o jogador chega: adianta 40 s de trânsito
    for (let k = 0; k < 400; k++) passoTransito(tr, 0.1);
    return tr;
  }

  /* ------------------------------------------------------------------ */
  /* Os objetos do mapa                                                  */
  /* ------------------------------------------------------------------ */
  const items = [];
  const predio = (id, b, extra) => items.push(Object.assign({ id, kind: 'rua-predio', tx: b.x0, ty: b.y0, tw: b.x1 - b.x0, th: b.y1 - b.y0, isoH: b.h + 40, solid: false, drawIso: desenha }, extra));
  predio('SERRA', SERRA);
  JARDINS.forEach((j, i) => items.push({ id: 'MURO-' + i, kind: 'rua-muro', jardim: j, tx: FRENTE - 1, ty: j.y0, tw: 1, th: j.y1 - j.y0, isoH: 20, solid: false, drawIso: desenha }));
  // postes de luz quente na beira da calçada (dos dois lados), árvores de copa cheia nos canteiros do meio-fio
  const caixa = (tx, ty, w, h, dx, dy) => (DL.Colisao && DL.Colisao.caixaBase ? DL.Colisao.caixaBase(tx, ty, w, h, 1, 1, dx || 0, dy || 0) : undefined);
  const obj = (kind, tx, ty, extra) => items.push(Object.assign({ kind, tx, ty, tw: 1, th: 1, isoH: 70, solid: true, drawIso: emPe }, extra));
  for (const ty of [9, 26, 40, 60]) obj('rua-poste', 26, ty, { lado: 1, drawIso: desenhaPoste, luz: true, hit: caixa(26, ty, 4, 4, -3.5, 3.5) });
  for (const ty of [18, 34, 52]) obj('rua-poste', 37, ty, { lado: -1, drawIso: desenhaPoste, luz: true, hit: caixa(37, ty, 4, 4, 3, -3) });
  obj('rua-poste', 12, 60, { lado: 1, drawIso: desenhaPoste, luz: true, hit: caixa(12, 60, 4, 4, -3.5, 3.5) });
  obj('rua-poste', 27, 69, { lado: 1, drawIso: desenhaPoste, luz: true, hit: caixa(27, 69, 4, 4, -3.5, 3.5) }); // a esquina de baixo, do outro lado da transversal (o canto escuro)
  for (const [tx, ty, r] of [[26, 14, 15], [26, 22, 13], [26, 33, 15], [26, 45, 13], [38, 10, 14], [38, 26, 16], [38, 44, 14], [38, 58, 15], [8, 61, 14], [3, 61, 15]]) obj('rua-arvore', tx, ty, { raio: r, isoH: 90, hit: caixa(tx, ty, 8, 6) });
  // em volta da faculdade: vasos, banco, o poste das câmeras e as motos paradas (foto 07)
  for (const [tx, ty] of [[14, 59], [22, 51], [22, 46], [22, 44], [10, 59], [6, 59]]) obj('rua-vaso', tx, ty, { solid: false, isoH: 30 });
  obj('rua-camera', 26, 57, { isoH: 60, hit: caixa(26, 57, 4, 4) });
  obj('rua-banco', 22, 49, { isoH: 16, hit: caixa(22, 49, 12, 8) });
  // (o banco que ficava na calçada, na frente da entrada da praça, saiu)
  obj('rua-banco', 22, 11, { isoH: 16, hit: caixa(22, 11, 12, 8) }); obj('rua-vaso', 22, 31, { solid: false, isoH: 30 });
  for (const [ty, cor] of [[54, '#b8333a'], [55, '#2a2f38'], [56, '#c8262e']]) obj('rua-moto', 27, ty, { cor, isoH: 18, solid: false, drawIso: desenha });
  // carros parados na vaga (o do jogador é o CARRO)
  items.push({ id: 'CARRO', kind: 'rua-carro', tx: 27, ty: 47, tw: 2, th: 5, isoH: 34, solid: false, drawIso: (g, sc, e) => { K.isoT(g, sc); const s = e.sprs[e.porta >= 1 ? 2 : e.porta > 0 ? 1 : 0]; g.drawImage(s.c, s.X0, s.Y0); if (e.luz > 0) { g.globalCompositeOperation = 'lighter'; const X = CAR.x - CAR.y, Y = (CAR.x + CAR.y) / 2; for (const dx of [-9, 9]) { g.globalAlpha = e.luz; g.drawImage(halo(), X + dx - 2 - 9, Y + 22 - 9, 18, 18); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; } } });
  for (const [ty, cor, tipo] of [[35, '#c8ccd2', 1], [23, '#8a3038', 2], [11, '#e9ecef', 0]]) items.push({ kind: 'rua-parado', tx: 27, ty, tw: 2, th: 5, isoH: 34, solid: false, cor, tipo, drawIso: desenha });
  // trânsito: uma frota FIXA de veículos (ver "Trânsito" abaixo). Fixa porque refreshWorld() refaria a lista de
  // desenho sem a gente das calçadas; quem não está passando fica fora do mapa e não desenha nada.
  for (let i = 0; i < TRANSITO_N; i++) items.push({ id: 'TRANSITO-' + i, kind: 'rua-transito', tx: 30 + (i % 2) * 4, ty: 2 + i * 3, tw: 1, th: 1, isoH: 34, solid: false, semOcupar: true, drawIso: desenhaVeiculo });
  // a porta de vidro (só o ponto de interação)
  const fS = () => A.serra();
  const PORTA = (() => { const k = (80 + 4) / 2 / T; return { x: (SERRA.x1 - SERRA.c + k + 0.55) * T, y: (SERRA.y1 - k + 0.55) * T }; })();
  items.push({ id: 'PORTA', kind: 'rua-porta', tx: Math.floor(PORTA.x / T), ty: Math.floor(PORTA.y / T), tw: 1, th: 1, solid: false, isoH: 2, drawIso: (g, sc) => luzDaPorta(g, sc) });
  // a Praça Jovem, no lugar do antigo prédio do DataLab (rua-praca.js)
  PR.itens(items);
  // Barraca de pastel na calçada em frente à faculdade (mesa arrumada, estufa iluminada, caixa térmica e toldo).
  items.push({ id: 'MESA-PASTEL', kind: 'table', variant: 'office', color: '#f4f1e8', tx: 24, ty: 54, tw: 1, th: 1, solid: true, glow: 'rgba(255,196,110,0.22)' });
  items.push({ id: 'PASTEIS', kind: 'rua-pasteis', host: 'MESA-PASTEL', tx: 24, ty: 54, tw: 1, th: 1, solid: false, isoH: 38, drawIso: (g, sc, e) => {
    const x0 = e.px, y0 = e.py, x1 = x0 + T, y1 = y0 + T;
    K.isoT(g, sc);
    // saia xadrez vermelha e creme em volta da mesa
    K.poly(g, [[x0 + 1, y1 - 1, 2], [x1 - 1, y1 - 1, 2], [x1 - 1, y1 - 1, 10], [x0 + 1, y1 - 1, 10]], '#c8322c');
    K.poly(g, [[x1 - 1, y1 - 1, 2], [x1 - 1, y0 + 1, 2], [x1 - 1, y0 + 1, 10], [x1 - 1, y1 - 1, 10]], '#a42621');
    for (let i = 0; i < 3; i++) {
      K.poly(g, [[x0 + 2 + i * 4, y1 - 1, 3], [x0 + 4 + i * 4, y1 - 1, 3], [x0 + 4 + i * 4, y1 - 1, 9], [x0 + 2 + i * 4, y1 - 1, 9]], '#f4efe2');
    }
    // caixa térmica azul do lado direito da mesa (caldo de cana e refrigerante)
    K.box(g, x1 - 4, y0 + 2, x1 + 2, y0 + 9, 0, 8, { s: '#2962b8', e: '#1e4a8c', t: '#eef3f8' });
    // estufa de vidro iluminada em cima do tampo (pastéis e coxinhas douradas)
    K.box(g, x0 + 2, y0 + 2, x0 + 11, y0 + 10, 12, 18, { s: 'rgba(255,226,155,0.45)', e: 'rgba(220,185,115,0.4)', t: 'rgba(255,245,215,0.65)' });
    K.box(g, x0 + 3, y0 + 4, x0 + 6, y0 + 7, 13, 15, { s: '#d98a36', e: '#b46b22', t: '#f0b654' }); // pastéis
    K.box(g, x0 + 7, y0 + 5, x0 + 10, y0 + 8, 13, 15, { s: '#cf7d2b', e: '#a65d1a', t: '#eab04c' }); // coxinhas
    // frascos de ketchup, mostarda e guardanapo na frente
    K.box(g, x0 + 11, y0 + 9, x0 + 13, y0 + 11, 12, 16, { s: '#d23a32', e: '#9e2620', t: '#ee6a5e' });
    K.box(g, x0 + 13, y0 + 7, x0 + 15, y0 + 9, 12, 16, { s: '#e6b83a', e: '#b88e22', t: '#fae078' });
    // haste e toldo listrado vermelho/creme em cima da barraca
    K.line(g, [x0 + 8, y0 + 4, 12], [x0 + 8, y0 + 4, 32], '#6b7078', 1.4);
    K.box(g, x0 - 1, y0 - 1, x1 + 1, y1 + 1, 31, 34, { s: '#c8322c', e: '#9a221d', t: '#f4efe2' });
    K.poly(g, [[x0 - 1, y0 - 1, 34], [x0 + 7, y0 - 1, 34], [x0 + 7, y1 + 1, 34], [x0 - 1, y1 + 1, 34]], '#d23a32');
    const X = Math.round((x0 + 8) - (y0 + 8));
    const Y = Math.round(((x0 + 8) + (y0 + 8)) / 2);
    return { rect: [X - 16, Y - 38, X + 16, Y + 4] };
  } });
  // Segunda barraca na calçada entre a faculdade e a praça (Tia Rosa · Açaí, Tapioca e Sucos).
  items.push({ id: 'MESA-LANCHE2', kind: 'table', variant: 'office', color: '#f4f1e8', tx: 24, ty: 41, tw: 1, th: 1, solid: true, glow: 'rgba(126,224,161,0.22)' });
  items.push({ id: 'BARRACA-2', kind: 'rua-pasteis', host: 'MESA-LANCHE2', tx: 24, ty: 41, tw: 1, th: 1, solid: false, isoH: 38, drawIso: (g, sc, e) => {
    const x0 = e.px, y0 = e.py, x1 = x0 + T, y1 = y0 + T;
    K.isoT(g, sc);
    // saia listrada verde-água e creme em volta da mesa
    K.poly(g, [[x0 + 1, y1 - 1, 2], [x1 - 1, y1 - 1, 2], [x1 - 1, y1 - 1, 10], [x0 + 1, y1 - 1, 10]], '#1f7f96');
    K.poly(g, [[x1 - 1, y1 - 1, 2], [x1 - 1, y0 + 1, 2], [x1 - 1, y0 + 1, 10], [x1 - 1, y1 - 1, 10]], '#175e70');
    for (let i = 0; i < 3; i++) {
      K.poly(g, [[x0 + 2 + i * 4, y1 - 1, 3], [x0 + 4 + i * 4, y1 - 1, 3], [x0 + 4 + i * 4, y1 - 1, 9], [x0 + 2 + i * 4, y1 - 1, 9]], '#f4efe2');
    }
    // caixa térmica verde ao lado da mesa (sucos naturais)
    K.box(g, x1 - 4, y0 + 2, x1 + 2, y0 + 9, 0, 8, { s: '#2f8a5c', e: '#226844', t: '#eef3f8' });
    // suqueira de açaí roxa + chapa de tapioca em cima do tampo
    K.box(g, x0 + 2, y0 + 2, x0 + 7, y0 + 7, 12, 19, { s: '#7c3aed', e: '#5b21b6', t: '#c4b5fd' });
    K.box(g, x0 + 8, y0 + 4, x0 + 14, y0 + 10, 12, 14, { s: '#3a3f4a', e: '#252932', t: '#525866' });
    K.box(g, x0 + 9, y0 + 5, x0 + 13, y0 + 9, 14, 15, { s: '#f4efe2', e: '#dfd9c8', t: '#ffffff' }); // tapioca
    // copinhos empilhados
    K.box(g, x0 + 3, y0 + 9, x0 + 6, y0 + 12, 12, 16, { s: '#e8c15a', e: '#b89432', t: '#fae08a' });
    // haste e toldo listrado azul-petróleo e creme
    K.line(g, [x0 + 8, y0 + 4, 12], [x0 + 8, y0 + 4, 32], '#6b7078', 1.4);
    K.box(g, x0 - 1, y0 - 1, x1 + 1, y1 + 1, 31, 34, { s: '#1f7f96', e: '#165a6b', t: '#f4efe2' });
    K.poly(g, [[x0 - 1, y0 - 1, 34], [x0 + 7, y0 - 1, 34], [x0 + 7, y1 + 1, 34], [x0 - 1, y1 + 1, 34]], '#2694ad');
    const X = Math.round((x0 + 8) - (y0 + 8));
    const Y = Math.round(((x0 + 8) + (y0 + 8)) / 2);
    return { rect: [X - 16, Y - 38, X + 16, Y + 4] };
  } });

  /* ------------------------------------------------------------------ */
  /* O chão pronto: juntas, guias, faixas, vagas e as poças de luz        */
  /* ------------------------------------------------------------------ */
  function pintaChao(c) {
    const g = c.getContext('2d');
    // o pedaço de calçada na frente da parede diagonal (os tiles dão um serrilhado; aqui fica a linha reta)
    g.fillStyle = C.calc; g.beginPath(); g.moveTo((SERRA.x1 - SERRA.c) * T, SERRA.y1 * T); g.lineTo(SERRA.x1 * T, (SERRA.y1 - SERRA.c) * T); g.lineTo(SERRA.x1 * T, SERRA.y1 * T); g.closePath(); g.fill();
    // calçada: juntas a cada tile e uma variação leve
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = ROWS[y][x], px = x * T, py = y * T;
      if (k === 'K') { R(g, px, py, T, 1, C.junta); R(g, px, py, 1, T, C.junta); if (hash(x * 31 + y * 17) > 0.7) R(g, px + 3, py + 4, 9, 8, 'rgba(255,255,255,0.03)'); }
      else if (k === 'A' || k === 'E') { for (let i = 0; i < 3; i++) R(g, px + Math.floor(hash(x * 7 + y * 13 + i) * 15), py + Math.floor(hash(x * 11 + y * 5 + i) * 15), 1, 1, C.asf2); }
      else if (k === 'J') { for (let i = 0; i < 4; i++) R(g, px + Math.floor(hash(x * 3 + y * 19 + i) * 15), py + Math.floor(hash(x * 23 + y * 7 + i) * 14), 1, 2, C.grama2); }
      // guia (meio-fio) entre a calçada e o asfalto
      if (k === 'K') {
        if ('AE'.includes(at(x + 1, y))) R(g, px + T - 2, py, 2, T, C.guia);
        if ('AE'.includes(at(x - 1, y))) R(g, px, py, 2, T, C.guia);
        if ('AE'.includes(at(x, y + 1))) R(g, px, py + T - 2, T, 2, C.guia);
        if ('AE'.includes(at(x, y - 1))) R(g, px, py, T, 2, C.guia);
        if (at(x - 1, y) === 'J' || at(x + 1, y) === 'J') R(g, at(x - 1, y) === 'J' ? px : px + T - 1, py, 1, T, '#55596a');
      }
    }
    // a rua: linha amarela tracejada no meio, linha da vaga, as vagas, faixa de pedestre
    const mx = ((RUA[0] + RUA[1]) / 2) * T;
    for (let y = T; y < TRANSV[0] * T - 8; y += 30) R(g, mx - 1, y, 2, 16, C.amarelo);
    for (let x = T; x < RUA[0] * T - 10; x += 30) R(g, x, ((TRANSV[0] + TRANSV[1]) / 2) * T - 1, 16, 2, C.amarelo);
    R(g, VAGA[1] * T - 1, 2 * T, 1, (SERRA.y1 - 1) * T, 'rgba(143,147,163,0.5)');
    for (let y = 5; y < SERRA.y1; y += 6) R(g, VAGA[0] * T + 2, y * T, 2 * T - 2, 1, C.faixa);
    // faixas de pedestre: as listras correm no mesmo sentido da rua que atravessam
    for (let y = TRANSV[0] * T + 5; y < TRANSV[1] * T - 9; y += 9) R(g, 23 * T + 3, y, 4 * T - 7, 5, C.faixa);
    for (let x = RUA[0] * T + 5; x < RUA[1] * T - 9; x += 9) R(g, x, 56 * T + 3, 5, 4 * T - 6, C.faixa);
    PR.pintaChao(g, at); // a praça: pedra portuguesa, as linhas da quadra e a pista
    /* poças de luz, somadas (ficam "pintadas" no chão) */
    g.globalCompositeOperation = 'lighter';
    const poca = (x, y, r, rgb, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
    for (const e of items) if (e.luz) poca((e.tx + 0.5 + e.lado * 0.7) * T, (e.ty + 0.5) * T, 62, '255,196,120', 0.2);
    poca(29.5 * T, 67 * T, 120, '255,196,120', 0.14);             // o cruzamento de baixo (o canto que ficava escuro demais)
    poca(PORTA.x + 8, PORTA.y + 8, 120, '255,190,120', 0.3);      // a luz quente da recepção na calçada
    poca(PORTA.x - 4, PORTA.y - 4, 56, '255,214,160', 0.22);
    poca((SERRA.x1 + 1) * T, 47.5 * T, 60, '255,200,140', 0.13);   // a vidraça da lateral
    PR.pocas(poca); // os refletores, o varal de lâmpadas e o néon do letreiro da praça
    g.globalCompositeOperation = 'source-over';
  }

  /* ------------------------------------------------------------------ */
  /* Gente passeando, filas nas barracas, grupos e alunos comendo        */
  /* ------------------------------------------------------------------ */
  const GENTE = [
    { look: { skin: '#c98e66', hair: '#1a1210', hairStyle: 'ponytail', shirt: '#e86a5a', pants: '#2b2f3a', shoes: '#eceff3' }, x: 23.5, a: 4, b: 39, v: 20, y: 30 },
    { look: { skin: '#8d5a3b', hair: '#0f0b0a', hairStyle: 'buzz', shirt: '#2f6a4a', pants: '#3b4250', shoes: '#16181d' }, x: 25.4, a: 6, b: 57, v: -17, y: 14 },
    { look: { skin: '#f2c8a0', hair: '#6b4a2a', hairStyle: 'long', shirt: '#c4b5fd', pants: '#2a3140', shoes: '#eceff3' }, x: 39.5, a: 3, b: 60, v: 18, y: 40 },
    { look: { skin: '#e0ac7e', hair: '#2a1c16', hairStyle: 'cap', cap: '#3a6ea5', shirt: '#e6e7e8', pants: '#1d1f24', shoes: '#eceff3', body: 'm' }, eixo: 'x', y: 61.4, a: 9.5, b: 25.5, v: -19, x: 18 },
  ];
  const st = { t: 0, fase: 'jogo', gente: [], clientes: [], grupos: [], sentados: [], msg: 0, vendedora: null, vendedora2: null, falaT: 0, falaIdx: 0, falaT2: 0, falaIdx2: 0 };
  const VENDEDORA = {
    look: { skin: '#f5d3b3', hair: '#b8864a', hairStyle: 'long', shirt: '#f0a5b8', pants: '#6b5a45', shoes: '#eceff3', body: 'f', apron: '#ffffff' },
    x: 25.35, y: 54.6,
  };
  const VENDEDORA_2 = {
    look: { skin: '#a86b42', hair: '#211613', hairStyle: 'bun', hat: 'headscarf', capColor: '#1f7f96', shirt: '#7ee0a1', pants: '#232a36', shoes: '#eceff3', body: 'f', apron: '#ffffff' },
    x: 25.35, y: 41.6,
  };
  // filas das duas barracas (posição 0 = atendido no balcão; posições 1..2 = aguardando na fila)
  const FILAS_POS = {
    1: [[23.35, 54.6], [23.35, 55.6], [23.35, 56.6]],
    2: [[23.35, 41.6], [23.35, 42.6], [23.35, 43.6]],
  };
  const CLIENTES_CFG = [
    // Barraca 1 (Pastel & Coxinha)
    { loja: 1, look: { skin: '#d8a47f', hair: '#1d1612', hairStyle: 'short', shirt: '#7c3aed', pants: '#232a36', shoes: '#eceff3' }, fora: [23.35, 47.0], fase: 0, lanche: 'pastel' },
    { loja: 1, look: { skin: '#a86f4c', hair: '#2a1c16', hairStyle: 'curly', shirt: '#2f9a5c', pants: '#2b2f3a', shoes: '#eceff3' }, fora: [23.35, 59.4], fase: 2.2, lanche: 'coxinha' },
    // Barraca 2 (Açaí, Tapioca & Sucos)
    { loja: 2, look: { skin: '#c68a5c', hair: '#1d1612', hairStyle: 'buzz', shirt: '#3a6ea5', pants: '#232a36', shoes: '#eceff3' }, fora: [23.35, 36.2], fase: 0.8, lanche: 'acai' },
    { loja: 2, look: { skin: '#f5d3b3', hair: '#b8864a', hairStyle: 'long', shirt: '#d27a3a', pants: '#1d1f24', shoes: '#eceff3', body: 'f' }, fora: [23.35, 46.2], fase: 3.1, lanche: 'tapioca' },
  ];
  // alunos sentados nos bancos da calçada comendo lanche
  const SENTADOS_CFG = [
    { look: { skin: '#e0ac7e', hair: '#2a1c16', hairStyle: 'short', shirt: '#3a6ea5', pants: '#232a36', shoes: '#eceff3', body: 'm' }, x: 22.3, y: 49.3, dir: 'right', lanche: 'pastel' },
    { look: { skin: '#a86b42', hair: '#1d1612', hairStyle: 'curly', shirt: '#2fa65e', pants: '#1d1f24', shoes: '#eceff3', body: 'f' }, x: 22.45, y: 11.3, dir: 'right', lanche: 'acai' },
  ];
  // grupinhos em pé conversando na calçada
  const GRUPOS_RUA_CFG = [
    [
      { look: { skin: '#f2c8a0', hair: '#2a1c16', hairStyle: 'short', shirt: '#c4553c', pants: '#232a36', shoes: '#eceff3' }, x: 22.3, y: 51.6, dir: 'down' },
      { look: { skin: '#c68a5c', hair: '#121014', hairStyle: 'bob', shirt: '#6f8f7c', pants: '#2d3e5c', shoes: '#eceff3', body: 'f' }, x: 23.2, y: 52.4, dir: 'up' },
    ],
    [
      { look: { skin: '#8d5a3b', hair: '#0f0b0a', hairStyle: 'afro', shirt: '#8e5cc4', pants: '#232a36', shoes: '#eceff3', body: 'f' }, x: 23.1, y: 37.8, dir: 'right' },
      { look: { skin: '#f5d3b3', hair: '#4a2f1d', hairStyle: 'short', shirt: '#1f7f96', pants: '#3b4250', shoes: '#eceff3' }, x: 24.2, y: 37.8, dir: 'left' },
    ],
  ];
  // Troca um ponto de retorno permanentemente ocupado por um vizinho livre; o cliente caminha até ele.
  function retornoLivre(game, cliente) {
    const origem = cliente.c.fora, a = cliente.a;
    for (let raio = 1; raio <= 3; raio++) {
      for (const [dx, dy] of [[0, raio], [raio, 0], [0, -raio], [-raio, 0], [raio, raio], [-raio, raio], [raio, -raio], [-raio, -raio]]) {
        const x = (origem[0] + dx) * T, y = (origem[1] + dy) * T;
        if (at(x / T, y / T) !== 'K' || game.scene.hits(x, y) || st.nav.blocks(a, x, y)) continue;
        return [x / T, y / T];
      }
    }
    return cliente.retorno || origem;
  }
  const FALAS_VENDEDORA = ['Pastel quentinho!', 'Coxinha e caldo de cana!', 'Saindo na hora!'];
  const FALAS_VENDEDORA_2 = ['Açaí cremoso e tapioca!', 'Suco natural geladinho!', 'Já sai o seu pedido!'];
  const CARDAPIO_LANCHE = [
    { id: 'pastel', nome: 'Pastel de Carne / Queijo', preco: 'R$ 7,00', desc: 'Crocante e quentinho, frito na hora.' },
    { id: 'coxinha', nome: 'Coxinha de Frango', preco: 'R$ 5,00', desc: 'Clássica da porta da faculdade.' },
    { id: 'caldo', nome: 'Caldo de Cana 300ml', preco: 'R$ 4,00', desc: 'Geladinho com um toque de limão.' },
    { id: 'combo', nome: 'Combo Estudante', preco: 'R$ 10,00', desc: 'Pastel + Caldo de Cana pra aula inteira.' },
  ];
  const CARDAPIO_LANCHE_2 = [
    { id: 'tapioca', nome: 'Tapioca de Queijo Coalho', preco: 'R$ 8,00', desc: 'Feita na chapa na hora, bem recheada.' },
    { id: 'acai', nome: 'Açaí no Copo 300ml', preco: 'R$ 9,00', desc: 'Cremoso com granola e banana.' },
    { id: 'cachorro', nome: 'Cachorro-Quente Prensado', preco: 'R$ 8,00', desc: 'Com purê, milho e batata palha.' },
    { id: 'suco', nome: 'Suco Natural de Laranja', preco: 'R$ 5,00', desc: 'Geladinho para acompanhar o lanche.' },
  ];
  const LOJAS_CFG = {
    1: { titulo: 'Barraca da Tia · Pastéis', sub: '“Pastel feito na hora, coxinha e caldo de cana geladinho!”', nome: 'Tia do Pastel', x: 24 * T + 8, y: 54 * T + 8, cardapio: CARDAPIO_LANCHE },
    2: { titulo: 'Barraca da Tia Rosa · Açaí & Tapioca', sub: '“Açaí cremoso, tapioca na chapa e suco natural!”', nome: 'Tia Rosa', x: 24 * T + 8, y: 41 * T + 8, cardapio: CARDAPIO_LANCHE_2 },
  };
  function desenharComidaCardapio(id) {
    const c = document.createElement('canvas');
    c.width = 24;
    c.height = 22;
    c.className = 'lanche__pic';
    c.setAttribute('aria-hidden', 'true');
    const g = c.getContext && c.getContext('2d');
    if (!g) return c;
    const p = (x, y, w, h, cor) => { g.fillStyle = cor; g.fillRect(x, y, w, h); };
    // Pratinho / sombra
    p(4, 18, 16, 2, 'rgba(20,10,20,0.45)');
    if (id === 'coxinha') {
      p(11, 2, 2, 2, '#b46b22');
      p(10, 4, 4, 2, '#d98a36');
      p(9, 6, 6, 3, '#e8a848');
      p(8, 9, 8, 4, '#f0b654');
      p(7, 13, 10, 4, '#d98a36');
      p(8, 17, 8, 2, '#9e5818');
      p(10, 7, 2, 4, '#ffe08a');
      p(12, 13, 3, 2, '#fff3c0');
    } else if (id === 'pastel') {
      p(4, 6, 16, 11, '#b46b22');
      p(5, 7, 14, 9, '#f0b654');
      p(6, 8, 12, 7, '#ffd26a');
      for (let x = 5; x <= 17; x += 2) { p(x, 6, 1, 1, '#ffe8a3'); p(x, 16, 1, 1, '#9e5818'); }
      p(8, 10, 7, 2, '#e69d38');
    } else if (id === 'caldo') {
      p(14, 1, 2, 5, '#7ee0a1');
      p(12, 3, 2, 3, '#5bc482');
      p(7, 5, 10, 2, '#e6eef5');
      p(8, 7, 8, 11, '#b6d85a');
      p(9, 8, 6, 9, '#d6eb7a');
      p(14, 7, 2, 11, '#8fb83d');
      p(6, 4, 4, 3, '#7ee0a1');
      p(7, 5, 2, 1, '#fff3c0');
    } else if (id === 'combo') {
      // Pastel + Copo
      p(2, 9, 11, 8, '#b46b22');
      p(3, 10, 9, 6, '#f0b654');
      p(4, 11, 7, 4, '#ffd26a');
      p(17, 2, 2, 4, '#7ee0a1');
      p(14, 6, 7, 2, '#e6eef5');
      p(15, 8, 5, 9, '#b6d85a');
      p(16, 9, 3, 7, '#d6eb7a');
    } else if (id === 'tapioca') {
      p(4, 10, 16, 7, '#d9d2c2');
      p(5, 8, 14, 7, '#f4efe2');
      p(6, 7, 12, 6, '#ffffff');
      p(7, 12, 10, 2, '#ffd23a');
      p(9, 13, 6, 2, '#f4a261');
      p(8, 9, 3, 1, '#e8dfd0');
    } else if (id === 'acai') {
      p(13, 1, 2, 5, '#ffd166');
      p(7, 6, 10, 3, '#4c1d95');
      p(8, 4, 8, 3, '#6d28d9');
      p(9, 3, 6, 2, '#f4a261');
      p(10, 5, 4, 1, '#ffe8a3');
      p(8, 9, 8, 9, '#5b21b6');
      p(9, 10, 6, 7, '#7c3aed');
      p(9, 12, 6, 2, '#ede9fe');
    } else if (id === 'cachorro') {
      p(4, 8, 16, 9, '#b46b22');
      p(5, 9, 14, 7, '#e8a848');
      p(6, 10, 12, 5, '#f0b654');
      p(5, 11, 14, 3, '#c8322c');
      p(6, 11, 12, 1, '#e85d4a');
      p(7, 12, 2, 1, '#ffd23a'); p(10, 12, 3, 1, '#ffd23a'); p(14, 12, 3, 1, '#ffd23a');
      p(8, 9, 8, 1, '#ffe8a3');
    } else if (id === 'suco') {
      p(14, 1, 2, 5, '#ffe8a3');
      p(14, 4, 4, 4, '#ff9f1c');
      p(15, 5, 2, 2, '#ffd166');
      p(7, 6, 10, 2, '#eef3f8');
      p(8, 8, 8, 10, '#f48c06');
      p(9, 9, 6, 8, '#ff9f1c');
      p(14, 8, 2, 10, '#d96b00');
      p(9, 10, 2, 4, '#ffd166');
    }
    return c;
  }

  let lancheCloseWired = false;
  function abrirLanche(game, lojaId) {
    const panel = $('lanchePanel'), grid = $('lancheGrid');
    if (!panel || !grid) return;
    const loja = LOJAS_CFG[lojaId || 1];
    const head = panel.querySelector('.panel__head b'), sub = panel.querySelector('.lanche__sub');
    if (head) head.textContent = loja.titulo;
    if (sub) sub.textContent = loja.sub;
    grid.innerHTML = '';
    for (const item of loja.cardapio) {
      const card = document.createElement('div');
      card.className = 'lanche__item';
      const foto = document.createElement('div');
      foto.className = 'lanche__foto';
      foto.appendChild(desenharComidaCardapio(item.id));
      const top = document.createElement('div');
      top.className = 'lanche__top';
      const nome = document.createElement('b');
      nome.textContent = item.nome;
      const preco = document.createElement('span');
      preco.className = 'lanche__price';
      preco.textContent = item.preco;
      top.appendChild(nome);
      top.appendChild(preco);
      const desc = document.createElement('small');
      desc.textContent = item.desc;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn';
      btn.textContent = 'Pedir';
      btn.onclick = () => {
        panel.classList.remove('is-open');
        game.locked = false;
        if (game.giveSnack) game.giveSnack(item.id, item.nome);
        if (DL.sfx) DL.sfx.blip();
        if (DL.fx) DL.fx.burst(loja.x, loja.y, 22, 'spark');
        if (lojaId === 2) { st.falaT2 = 2.6; st.falaIdx2 = 2; }
        else { st.falaT = 2.6; st.falaIdx = 2; }
        game.toast(loja.nome + ': “Saindo ' + item.nome + '!” · Aperte F para comer', 'ok');
      };
      card.appendChild(foto);
      card.appendChild(top);
      card.appendChild(desc);
      card.appendChild(btn);
      grid.appendChild(card);
    }
    if (!lancheCloseWired) {
      lancheCloseWired = true;
      $('lancheClose').onclick = () => { panel.classList.remove('is-open'); game.locked = false; };
    }
    game.locked = true;
    panel.classList.add('is-open');
  }

  /* ------------------------------------------------------------------ */
  /* validarMapa() também vale aqui                                      */
  /* ------------------------------------------------------------------ */
  function validarRua(game) {
    const out = [], err = (o, m, x, y) => out.push({ objeto: o, problema: m, x: +x.toFixed(1), y: +y.toFixed(1) });
    const todos = (e, ok) => { for (let y = e.ty; y < e.ty + e.th; y++) for (let x = e.tx; x < e.tx + e.tw; x++) if (!ok(at(x, y), x + 0.5, y + 0.5)) return [x, y]; return null; };
    const lista = game.world.items;
    for (const e of lista) {
      let r = null, m = '';
      if (e.kind === 'rua-predio') { r = todos(e, (k, x, y) => k === 'X' || (e.id === 'SERRA' && k === 'K' && noCorte(x, y))); m = 'prédio em cima da calçada ou da rua'; }
      else if (e.kind === 'rua-carro' || e.kind === 'rua-parado') { r = todos(e, (k) => k === 'E' || k === 'A'); m = 'carro fora da rua'; }
      else if (e.kind === 'rua-moto') { r = todos(e, (k) => k === 'E'); m = 'moto fora da vaga'; }
      else if (e.kind === 'rua-transito') { r = todos(e, (k) => k === 'A'); m = 'veículo do trânsito fora da rua'; }
      else if (e.kind === 'rua-porta') { r = todos(e, (k) => k === 'K'); m = 'porta fora da calçada'; }
      else if (e.kind === 'praca-muro') { r = todos(e, (k) => k === 'X'); m = 'muro da praça fora do lugar'; }
      else if (e.kind && e.kind.indexOf('praca-') === 0) { r = todos(e, (k) => (PR.ANDA + PR.SOLIDOS + 'J').includes(k)); m = 'objeto fora da praça'; }
      else { r = todos(e, (k) => ('KJ' + PR.ANDA).includes(k)); m = 'objeto fora da calçada / canteiro / praça'; }
      if (r) err(e.id || e.kind, m, r[0], r[1]);
      // a calçada tem de ficar livre: nada sólido no meio dela (só encostado na fachada ou no meio-fio, além das 2 barracas)
      if (e.solid && e.kind !== 'rua-predio' && e.id !== 'MESA-PASTEL' && e.id !== 'MESA-LANCHE2' && e.tx > FRENTE && e.tx < VAGA[0] - 1 && e.ty < SERRA.y1) err(e.kind, 'no meio da calçada', e.tx, e.ty);
    }
    // nada em cima de nada (só o que ocupa lugar)
    const ocupa = lista.filter((e) => e.kind !== 'rua-porta' && e.kind !== 'rua-pasteis' && !e.semOcupar);
    for (let i = 0; i < ocupa.length; i++) for (let j = i + 1; j < ocupa.length; j++) {
      const a = ocupa[i], b = ocupa[j];
      if (a.tx < b.tx + b.tw && b.tx < a.tx + a.tw && a.ty < b.ty + b.th && b.ty < a.ty + a.th) {
        // os vasos e bancos encostados na frente da faculdade ficam no pedaço de calçada do corte (dentro do retângulo do prédio)
        const pr = a.kind === 'rua-predio' ? a : b.kind === 'rua-predio' ? b : null, o = pr === a ? b : a;
        if (pr && pr.id === 'SERRA' && at(o.tx, o.ty) === 'K') continue;
        err((a.id || a.kind) + ' × ' + (b.id || b.kind), 'um em cima do outro', b.tx, b.ty);
      }
    }
    for (const p of st.gente) if (at(p.a.x / T, p.a.y / T) !== 'K') err('pedestre', 'fora da calçada', p.a.x / T, p.a.y / T);
    if (game.player && !game.player.hidden && !('K' + PR.ANDA).includes(at(game.player.x / T, game.player.y / T))) err('jogador', 'fora da calçada / praça', game.player.x / T, game.player.y / T);
    if (out.length) { console.warn('[validarMapa · rua] ' + out.length + ' erro(s):'); console.table(out); }
    else console.log('[validarMapa · rua] 0 erros: tudo no lugar certo.');
    return out;
  }
  const antigo = window.validarMapa;
  window.validarMapa = () => (DL.game.map && DL.game.map.id === 'rua' ? validarRua(DL.game) : antigo ? antigo() : []);

  /* ------------------------------------------------------------------ */
  /* O mapa                                                              */
  /* ------------------------------------------------------------------ */
  let PRONTO = null, missaoAntes = null;
  function prepara() {
    if (PRONTO) return PRONTO;
    PRONTO = { serra: fazSerra(), muro: JARDINS.map(fazMuro),
      poste: { 1: fazPoste(1), '-1': fazPoste(-1) }, vaso: [fazVaso(1), fazVaso(2), fazVaso(3)], camera: fazCamera(), banco: fazBanco(), carro: [fazCarro(0), fazCarro(0.5), fazCarro(1)], arv: {} };
    PR.prepara({ isoSpr, emPe, daNoite, halo, desenhaPoste });
    return PRONTO;
  }
  const NA_PORTA = { x: PORTA.x + 9, y: PORTA.y + 9 }; // na calçada, em frente à porta de vidro (quem sai da faculdade)
  const NA_PRACA = PR.NA_ENTRADA; // na calçada, em frente à praça (quem volta da sala do DataLab)
  const SAIDA = { x: 26.2 * T, y: 50.2 * T };  // onde o boneco fica ao descer do carro
  // a chegada (segundos): tela abre, porta abre em 2 quadros, o boneco aparece em 3, porta fecha, faróis apagam
  const CH = { abre: [0.7, 0.85], sai: [1.15, 1.35, 1.55], fecha: [2.0, 2.15], apaga: 2.5 };
  // e depois, como a abertura do DataLab, em planos de cinema (barras pretas, cortes rápidos no preto):
  //   1 anda pela calçada até a frente da porta (câmera de sempre, seguindo)
  //   2 para e olha para cima: câmera mais perto, nas costas dele, sobe pela fachada da Serra Dourada até o topo
  //   3 de perto, anda até a porta de vidro, a luz da recepção acende na calçada e ele entra; a tela escurece
  //     e o jogo continua lá dentro (mapa da faculdade). Espaço, Enter, Esc ou um clique pulam direto para dentro.
  const CENA = {
    andar: [2.6, 5.4],    // até a frente da porta
    corte: 0.3,           // o mergulho no preto entre dois planos (s)
    olhar: 5.4,           // plano 2 começa
    subir: [5.9, 8.3],    // a câmera sobe pela fachada
    entrar: 9.6,          // plano 3 começa
    aPorta: [9.8, 11.4],  // anda até a porta
    luz: [10.6, 11.3],    // a luz da porta acende
    some: [11.4, 12.2],   // entra e some na luz
    fim: 12.2,            // troca de mapa depois que o boneco some na luz
    barras: 0.7,          // as barras pretas entram (s)
  };
  const OLHA = { x: PORTA.x + 1.9 * T, y: PORTA.y + 1.9 * T }; // na calçada, de frente para a porta (onde ele para e olha)
  const DENTRO = { x: PORTA.x - 6, y: PORTA.y - 6 };            // passando da porta
  const span = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  const easeIO = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  // um passo da cena: põe o boneco em (x, y), virado para onde anda, com a animação de andar
  function anda(pl, x, y, dir) {
    const dx = x - pl.x, dy = y - pl.y, d = Math.hypot(dx, dy);
    pl.x = x; pl.y = y; pl.vx = pl.vy = 0;
    pl.moving = d > 0.005;
    if (!pl.moving) return;
    pl.dir = dir || (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
    pl.dist = (pl.dist || 0) + d;
  }
  // a câmera mirando um ponto da tela (X, Y em pixels isométricos), com zoom S
  function mira(sc, X, Y, S) { sc.S = S; sc.cam.x = Y + X / 2; sc.cam.y = Y - X / 2; }
  // a cena, a cada quadro (t = segundos desde que a rua abriu)
  function cena(game, t) {
    const pl = game.player, sc = game.scene, E = CENA;
    if (t < E.andar[0]) return;
    if (t < E.olhar) {
      // 1 · anda da porta do carro até a frente da porta de vidro (desacelera no fim); a câmera de sempre segue
      const k = easeIO(span(t, E.andar[0], E.andar[1] - 0.2));
      anda(pl, lerp(SAIDA.x, OLHA.x, k), lerp(SAIDA.y, OLHA.y, k));
      if (k >= 1) { pl.moving = false; pl.dir = 'up'; }
      return;
    }
    const S2 = (sc.autoS || 1) * 2, PX = OLHA.x - OLHA.y, PY = (OLHA.x + OLHA.y) / 2;
    if (t < E.entrar) {
      // 2 · parado, olhando para cima; a câmera, perto e nas costas dele, sobe pela fachada até o topo
      pl.x = OLHA.x; pl.y = OLHA.y; pl.moving = false; pl.dir = 'up';
      const topo = (PORTA.x + PORTA.y) / 2 - SERRA.h, vh = sc.canvas.height / S2;
      const y0 = PY - 22, y1 = topo + vh * 0.32;
      mira(sc, PX, lerp(y0, Math.min(y0, y1), easeIO(span(t, E.subir[0], E.subir[1]))), S2);
      return;
    }
    // 3 · de perto, anda até a porta (curva suave), a luz da recepção acende, ele entra e some na luz
    const u = easeIO(span(t, E.aPorta[0], E.aPorta[1]));
    if (t < E.aPorta[1]) anda(pl, lerp(OLHA.x, NA_PORTA.x, u), lerp(OLHA.y, NA_PORTA.y, u), 'up');
    else anda(pl, lerp(NA_PORTA.x, DENTRO.x, span(t, E.aPorta[1], E.some[1])), lerp(NA_PORTA.y, DENTRO.y, span(t, E.aPorta[1], E.some[1])), 'up');
    st.luzPorta = easeIO(span(t, E.luz[0], E.luz[1]));
    pl.alpha = 1 - span(t, E.some[0], E.some[1]);
    const DX = PORTA.x - PORTA.y, DY = (PORTA.x + PORTA.y) / 2;
    mira(sc, lerp(pl.x - pl.y, DX, 0.4), lerp((pl.x + pl.y) / 2, DY, 0.4) - 26, S2);
    if (t >= E.fim) entraNaFaculdade(game);
  }
  function entraNaFaculdade(game) {
    if (st.fase !== 'chegada') return;
    st.fase = 'entrando'; st.entrou = true;
    game.goTo(DL.MAPS.faculdade ? 'faculdade' : 'datalab');
  }
  // pular: a tela escurece e o jogo continua lá dentro (como no DataLab)
  function pulaCena(game) { entraNaFaculdade(game); }
  // um clique na tela também pula
  window.addEventListener('pointerdown', () => { const g = DL.game; if (g && g.map && g.map.id === 'rua' && st.fase === 'chegada' && st.t > 0.4) pulaCena(g); });
  // por cima da cena: os cantos escuros, os cortes no preto entre os planos e as barras de cinema
  function cenaPorCima(g, cw, ch) {
    const t = st.t, E = CENA;
    const v = g.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.35, cw / 2, ch / 2, Math.hypot(cw, ch) * 0.55);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.5)');
    g.fillStyle = v; g.fillRect(0, 0, cw, ch);
    let b = 0;
    for (const c of [E.olhar, E.entrar]) b = Math.max(b, 1 - Math.abs(t - c) / (E.corte / 2));
    if (b > 0) { g.fillStyle = 'rgba(0,0,0,' + clamp(b, 0, 1).toFixed(3) + ')'; g.fillRect(0, 0, cw, ch); }
    const bh = Math.round(ch * 0.11 * easeIO(span(t, 0, E.barras)));
    if (bh > 0) { g.fillStyle = '#000'; g.fillRect(0, 0, cw, bh); g.fillRect(0, ch - bh, cw, bh); }
  }
  // a luz quente que sai da porta de vidro quando ela "abre" (plano 3)
  function luzDaPorta(g, sc) {
    const k = st.luzPorta || 0;
    if (k <= 0.01 || st.fase === 'jogo') return null;
    K.isoT(g, sc);
    const X = PORTA.x - PORTA.y, Y = (PORTA.x + PORTA.y) / 2;
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.55 * k; g.drawImage(halo(), X - 30, Y - 34, 60, 50);  // o vão da porta, claro
    g.globalAlpha = 0.4 * k; g.drawImage(halo(), X - 40, Y - 6, 80, 36);    // e a luz derramando na calçada
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    return null;
  }

  DL.registerMap({
    id: 'rua',
    name: 'Faculdade Serra Dourada',
    tiles: ROWS,
    items,
    spawn: [25, 50],
    spawnDir: 'down',
    rooms: [],
    portals: (PR.PORTAL || []).map((p) => ({ tx: p.tx, ty: p.ty, to: 'praca' })),
    camera: { tilesWide: 26, minTilesHigh: 11, noBase: true, pixelH: 360, minS: 1 },

    enter(game) {
      const sc = game.scene, w = game.world, Pr = prepara(), L = DL.Lago && DL.Lago.L;
      const deDentro = !DL.chegada && st.deDentro;  // voltou da faculdade pela porta de vidro
      const doLab = !DL.chegada && st.doLab;        // voltou da sala do DataLab (aparece em frente à praça)
      const daPraca = !DL.chegada && st.daPraca;    // voltou da Praça Jovem (aparece na calçada em frente ao pórtico)
      Object.assign(st, { t: 0, fase: DL.chegada ? 'chegada' : 'jogo', gente: [], clientes: [], filas: { 1: [], 2: [] }, grupos: [], sentados: [], falaT: 1.5, falaIdx: 0, falaT2: 2.1, falaIdx2: 0, msg: 0, deDentro: false, doLab: false, daPraca: false, luzPorta: 0 });
      DL.chegada = false;
      st.nav = new DL.NpcNavigation(sc, { canWalk: (x, y) => at(x / T, y / T) === 'K' });
      pintaChao(sc.floor);
      let v = 0;
      for (const e of w.items) {
        if (e.kind === 'rua-predio') { e.spr = Pr.serra; e.host = {}; e.isoRect = [e.px, e.py, e.px + e.tw * T, e.py + e.th * T]; } // (host: sem a sombra quadrada do motor embaixo)
        else if (e.kind === 'rua-muro') { e.spr = Pr.muro[JARDINS.indexOf(e.jardim)]; e.host = {}; e.isoRect = [e.px + 8, e.py, e.px + T, e.py + e.th * T]; }
        else if (e.kind === 'rua-poste') e.img = Pr.poste[e.lado];
        else if (e.kind === 'rua-arvore') e.img = Pr.arv[e.raio + ':' + e.tx] || (Pr.arv[e.raio + ':' + e.tx] = daNoite(P.arvore(e.tx * 3 + e.ty, e.raio), 0.5));
        else if (e.kind === 'rua-vaso') e.img = Pr.vaso[v++ % 3];
        else if (e.kind === 'rua-camera') e.img = Pr.camera;
        else if (e.kind === 'rua-banco') e.img = Pr.banco;
        else if (e.kind === 'rua-moto') e.spr = e._spr || (e._spr = fazMoto(e.cor, e.ty));
        else if (e.kind === 'rua-parado') e.spr = e._spr || (e._spr = isoSpr(28 * T - 34, (e.ty + 2.5) * T - 44, 28 * T + 34, (e.ty + 2.5) * T + 44, 34, 20, (o, g) => { if (L) L.drawCarAt(g, 28 * T, (e.ty + 2.5) * T, Math.PI / 2, e.cor, { tipo: e.tipo }); o.noite(0.5); }));
        else if (e.kind === 'rua-carro') { e.sprs = Pr.carro; e.porta = 0; e.luz = st.fase === 'chegada' ? 1 : 0; }
      }
      st.transito = iniciaTransito(w);
      const porta = w.byId.PORTA;
      porta.ix = PORTA.x; porta.iy = PORTA.y;
      const mp = w.byId['MESA-PASTEL'];
      if (mp) { mp.ix = mp.px + 8; mp.iy = mp.py + 8; }
      const ml2 = w.byId['MESA-LANCHE2'];
      if (ml2) { ml2.ix = ml2.px + 8; ml2.iy = ml2.py + 8; }
      // gente passeando pelas calçadas (vai e volta)
      for (const p of GENTE) {
        const a = new DL.Actor(p.look, p.x * T, p.y * T, 'down');
        a.npcRole = 'pedestrian';
        a.moving = false;
        sc.drawables.push(a);
        st.gente.push({ a, p, v: p.v, pausa: 0, bloqueio: 0 });
      }
      const vendedora = new DL.Actor(VENDEDORA.look, VENDEDORA.x * T, VENDEDORA.y * T, 'left');
      vendedora.npcRole = 'vendor';
      vendedora.moving = false;
      sc.drawables.push(vendedora);
      st.vendedora = vendedora;
      const vendedora2 = new DL.Actor(VENDEDORA_2.look, VENDEDORA_2.x * T, VENDEDORA_2.y * T, 'left');
      vendedora2.npcRole = 'vendor';
      vendedora2.moving = false;
      sc.drawables.push(vendedora2);
      st.vendedora2 = vendedora2;
      // clientes que vão até as duas barracas, aguardam na fila FIFO, compram lanche e depois saem
      for (const c of CLIENTES_CFG) {
        const a = new DL.Actor(c.look, c.fora[0] * T, c.fora[1] * T, 'down');
        a.npcRole = 'customer';
        a.moving = false;
        sc.drawables.push(a);
        const cli = { a, c, loja: c.loja, t: c.fase, estado: 'indo', bloqueio: 0 };
        st.clientes.push(cli);
        st.filas[c.loja].push(cli);
      }
      // alunos sentados nos bancos da calçada comendo lanche
      for (const s of SENTADOS_CFG) {
        const a = new DL.Actor(s.look, s.x * T, s.y * T, s.dir);
        a.npcRole = 'seated';
        a.z = 5;
        a.noShadow = true;
        a.pose = 'sitR';
        sc.drawables.push(a);
        st.sentados.push({ a, s });
      }
      // grupinhos em pé conversando na calçada
      for (const cfg of GRUPOS_RUA_CFG) {
        const membros = cfg.map((m) => {
          const a = new DL.Actor(m.look, m.x * T, m.y * T, m.dir);
          a.npcRole = 'conversation';
          sc.drawables.push(a);
          return a;
        });
        st.grupos.push({ membros, fala: 0, t: 1.5 + Math.random() * 2.5, pausa: false });
      }
      // a praça: skatistas, basquete, altinha, pingue-pongue, grafiteiros e quem está sentado
      PR.enter(game, st);
      // a caixa de missão
      const box = $('mission'), txt = box.querySelector('p');
      if (missaoAntes == null) missaoAntes = txt.textContent;
      txt.textContent = 'Noite em Canaã. Você chegou à Faculdade Serra Dourada.';
      $('missionSteps').innerHTML = '<li>Ir pela calçada até a porta de vidro e entrar (E)</li>';
      $('carry').classList.remove('is-on');
      box.classList.remove('is-done');
      const pl = game.player;
      document.body.classList.toggle('in-cutscene', st.fase === 'chegada'); // (a missão e as dicas somem durante a cena, como na viagem)
      if (st.fase === 'chegada') { game.locked = true; pl.hidden = true; pl.x = SAIDA.x; pl.y = SAIDA.y; sc.cam.x = pl.x; sc.cam.y = pl.y; }
      else if (daPraca) { pl.x = NA_PRACA.x; pl.y = NA_PRACA.y; pl.dir = 'right'; sc.cam.x = pl.x; sc.cam.y = pl.y; }
      else if (doLab) { pl.x = NA_PRACA.x; pl.y = NA_PRACA.y; pl.dir = 'left'; sc.cam.x = pl.x; sc.cam.y = pl.y; }
      else if (deDentro) { pl.x = NA_PORTA.x; pl.y = NA_PORTA.y; pl.dir = 'down'; sc.cam.x = pl.x; sc.cam.y = pl.y; }
      else { pl.x = SAIDA.x - 8; pl.y = SAIDA.y + 20; sc.cam.x = pl.x; sc.cam.y = pl.y; }
      // o quadradinho só fica verde se o jogador entrou mesmo pela porta de vidro (E na calçada)
      if (st.entrou) $('missionSteps').innerHTML = '<li class="is-ok">Ir pela calçada até a porta de vidro e entrar (E)</li>';
      if (/[?&]debug=1(&|$)/.test(location.search)) setTimeout(() => validarRua(game), 0);
    },

    update(game, dt) {
      st.t += dt;
      if (st.transito) passoTransito(st.transito, Math.min(dt, 0.1));
      const pl = game.player, car = game.world.byId.CARRO, t = st.t;
      st.nav.begin(dt);
      for (const q of st.gente) {
        const a = q.a, p = q.p, eixo = p.eixo || 'y';
        a.moving = false;
        if (q.pausa > 0) q.pausa -= dt;
        else {
          const dst = { x: p.x * T, y: p.y * T };
          dst[eixo] = (q.v > 0 ? p.b : p.a) * T;
          const estado = st.nav.move(a, dst, Math.abs(q.v), dt);
          q.bloqueio = estado === 'blocked' || estado === 'unreachable' ? q.bloqueio + dt : 0;
          if (estado === 'arrived' || q.bloqueio > 12) {
            // Se um destino estiver fechado, retorna pela rota válida em vez de forçar a passagem.
            q.v = -q.v; q.pausa = 0.8 + Math.random() * 2; q.bloqueio = 0;
          }
        }
        a.tick(dt);
      }
      const atualizaVendedora = (v, lojaId, tKey, idxKey, falas) => {
        if (!v) return;
        v.moving = false;
        v.tick(dt);
        st[tKey] -= dt;
        if (st[tKey] <= 0) { st[tKey] = 4.2; st[idxKey] = (st[idxKey] + 1) % falas.length; }
        const comprando = st.clientes.some((k) => k.loja === lojaId && k.estado === 'comprando');
        const perto = Math.hypot(pl.x - v.x, pl.y - v.y) < 34;
        v.dir = perto ? DL.dirOf(pl.x - v.x, pl.y - v.y) : 'left';
        v.pose = (comprando || perto) && Math.floor(t * 4) % 2 ? 'talk' : null;
      };
      atualizaVendedora(st.vendedora, 1, 'falaT', 'falaIdx', FALAS_VENDEDORA);
      atualizaVendedora(st.vendedora2, 2, 'falaT2', 'falaIdx2', FALAS_VENDEDORA_2);

      // fila FIFO justa por barraca: estritamente 1 cliente em atendimento por vez; os demais aguardam atrás e avançam
      for (const k of st.clientes) {
        const a = k.a, fila = st.filas[k.loja];
        if (k.estado === 'comprando' || k.estado === 'espera_fora') {
          k.t -= dt;
          a.moving = false;
          a.pose = k.estado === 'comprando' && Math.floor(t * 3.5) % 2 ? 'talk' : null;
          if (k.t <= 0) {
            if (k.estado === 'comprando') {
              k.estado = 'saindo';
              const idx = fila.indexOf(k);
              if (idx >= 0) fila.splice(idx, 1);
            } else {
              k.estado = 'indo'; k.retorno = null;
              if (!fila.includes(k)) fila.push(k);
            }
          }
        } else {
          const idx = Math.max(0, fila.indexOf(k));
          const slot = Math.min(idx, FILAS_POS[k.loja].length - 1);
          const dst = k.estado === 'saindo' ? (k.retorno || k.c.fora) : FILAS_POS[k.loja][slot];
          const estado = st.nav.move(a, { x: dst[0] * T, y: dst[1] * T }, 22, dt);
          k.bloqueio = estado === 'blocked' || estado === 'unreachable' ? k.bloqueio + dt : 0;
          if (estado === 'arrived') {
            a.moving = false;
            if (k.estado === 'saindo') {
              k.estado = 'espera_fora'; k.t = 3 + Math.random() * 3;
            } else if (idx === 0 && !st.clientes.some((o) => o !== k && o.loja === k.loja && o.estado === 'comprando')) {
              k.estado = 'comprando'; k.t = 3.8; a.dir = 'right';
            } else {
              k.estado = 'na_fila'; a.dir = 'up'; a.pose = null;
            }
          } else if (k.bloqueio > 12 && k.estado === 'saindo') {
            k.retorno = retornoLivre(game, k); k.bloqueio = 0; st.nav.stop(a);
          } else if (k.bloqueio > 12) {
            // Um cliente impedido de chegar libera sua vaga; os demais continuam sendo atendidos.
            const pos = fila.indexOf(k);
            if (pos >= 0) fila.splice(pos, 1);
            k.estado = 'saindo'; k.bloqueio = 0;
          }
        }
        a.tick(dt);
      }
      for (const s of st.sentados) {
        s.a.tick(dt);
        s.a.pose = Math.floor(t * 1.4 + s.s.x) % 5 === 0 ? 'sitT' : 'sitR';
      }
      for (const gr of st.grupos) {
        gr.t -= dt;
        if (gr.t <= 0) {
          gr.fala = (gr.fala + 1) % gr.membros.length;
          gr.t = 2.2 + Math.random() * 3;
          gr.pausa = Math.random() < 0.2;
        }
        gr.membros.forEach((a, k) => {
          a.tick(dt);
          a.pose = !gr.pausa && k === gr.fala && Math.floor(t * 5 + k) % 2 === 0 ? 'talk' : null;
        });
      }
      PR.update(game, dt);
      if (st.fase === 'chegada') {
        car.porta = t < CH.abre[0] ? 0 : t < CH.abre[1] ? 0.5 : t < CH.fecha[0] ? 1 : t < CH.fecha[1] ? 0.5 : 0;
        const n = CH.sai.filter((x) => t >= x).length;
        if (n > 0) {
          pl.hidden = false;
          const k = [0, 0.35, 0.7, 1][n];
          pl.x = lerp(CAR.x - 6, SAIDA.x, k); pl.y = lerp(CAR.y + 4, SAIDA.y, k);
          pl.alpha = [0, 0.35, 0.7, 1][n]; pl.dir = 'left'; pl.moving = false;
        }
        car.luz = 1 - smooth(CH.apaga, CH.apaga + 0.3, t);
        cena(game, t);
      }
    },

    // durante a cena: Espaço, Enter ou Esc pulam para dentro da faculdade (as outras teclas não fazem nada)
    key(game, ev) {
      const lp = $('lanchePanel');
      if (lp && lp.classList.contains('is-open')) {
        if (ev.key === 'Escape') { lp.classList.remove('is-open'); game.locked = false; ev.preventDefault(); }
        return true;
      }
      if (st.fase !== 'chegada') return false;
      if (ev.type === 'keydown' && !ev.repeat && (ev.code === 'Space' || ev.code === 'Enter' || ev.code === 'NumpadEnter' || ev.code === 'Escape')) pulaCena(game);
      ev.preventDefault();
      return true;
    },

    useLabel(game, e) {
      if (st.fase !== 'jogo') return null;
      if (e.id === 'MESA-PASTEL') return 'Comprar lanche';
      if (e.id === 'MESA-LANCHE2') return 'Comprar açaí e tapioca';
      const praca = PR.useLabel(game, e);
      if (praca !== undefined) return praca;
      return e.id === 'PORTA' ? 'Pressione E para entrar' : null;
    },
    use(game, e) {
      if (e.id === 'MESA-PASTEL') { if (DL.sfx) DL.sfx.blip(); return abrirLanche(game, 1); }
      if (e.id === 'MESA-LANCHE2') { if (DL.sfx) DL.sfx.blip(); return abrirLanche(game, 2); }
      if (PR.use(game, e)) return;
      if (e.id !== 'PORTA') return;
      st.entrou = true;
      game.goTo(DL.MAPS.faculdade ? 'faculdade' : 'datalab'); // transição curta e o jogador aparece lá dentro, perto da porta
    },

    overlay(g, sc) {
      // balões das duas vendedoras: texto nítido em HTML (engine/baloes.js), posição vinda do mundo
      if (DL.Baloes && st.fase === 'jogo') {
        const comprando = (loja) => st.clientes.some((k) => k.loja === loja && k.estado === 'comprando');
        if (st.vendedora && (comprando(1) || st.falaT > 1.8)) DL.Baloes.dizer('rua-vendedora-1', sc, st.vendedora, FALAS_VENDEDORA[st.falaIdx], { alto: 42, prioridade: 1 });
        if (st.vendedora2 && (comprando(2) || st.falaT2 > 1.8)) DL.Baloes.dizer('rua-vendedora-2', sc, st.vendedora2, FALAS_VENDEDORA_2[st.falaIdx2], { alto: 42, prioridade: 1 });
      }
      if (st.fase === 'jogo') {
        K.isoT(g, sc);
        // lanchinhos na mão de quem está sentado comendo ou saindo da barraca
        const desenhaLancheMao = (a, tipo, comendo) => {
          const px = a.x - a.y, py = (a.x + a.y) / 2 - (a.z || 0);
          const lift = comendo ? Math.max(0, Math.sin(st.t * 4.5 + a.x)) : 0;
          const hx = Math.round(px + (a.dir === 'left' ? -5 : 4) * (1 - lift * 0.6));
          const hy = Math.round(py - 12 - lift * 7);
          if (tipo === 'acai' || tipo === 'caldo' || tipo === 'suco') {
            R(g, hx, hy - 3, 3, 5, tipo === 'acai' ? '#7c3aed' : tipo === 'suco' ? '#f59e0b' : '#7ec850');
            R(g, hx + 1, hy - 5, 1, 2, '#ffffff');
          } else {
            R(g, hx - 1, hy - 1, 4, 3, '#e8c477');
            R(g, hx, hy, 2, 1, '#b96d32');
          }
        };
        for (const s of st.sentados) if (s.s.lanche) desenhaLancheMao(s.a, s.s.lanche, true);
        for (const k of st.clientes) if (k.estado === 'saindo') desenhaLancheMao(k.a, k.c.lanche, false);
        // "..." em cima de quem conversa na calçada
        const branco = 'rgba(255,255,255,0.88)';
        for (const gr of st.grupos) {
          if (gr.pausa || !gr.membros[gr.fala]) continue;
          const a = gr.membros[gr.fala];
          const X = Math.round(a.x - a.y), Y = Math.round((a.x + a.y) / 2) - 38;
          R(g, X - 5, Y - 4, 11, 6, branco); R(g, X - 1, Y + 2, 2, 1, branco);
          for (let i = 0; i < 3; i++) R(g, X - 3 + i * 3, Y - 2, 1, 1, Math.floor(st.t * 3) % 3 >= i ? '#3b4250' : '#b8bec7');
        }
        PR.overlay(g, sc); // a praça: as bolas, o varal de lâmpadas e as latas de spray
      }
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      const cw = sc.canvas.width, ch = sc.canvas.height;
      const preto = st.fase === 'chegada' || st.t < 0.7 && !DL.game.fade ? 1 - smooth(0, 0.7, st.t) : 0; // (vindo da faculdade, a transição é a do jogo)
      if (st.fase === 'chegada' || st.fase === 'entrando') cenaPorCima(g, cw, ch);
      if (preto > 0.003) { g.fillStyle = 'rgba(0,0,0,' + preto.toFixed(3) + ')'; g.fillRect(0, 0, cw, ch); }
      g.restore();
    },

    leave(game) {
      PR.leave(game);
      document.body.classList.remove('in-cutscene');
      const lp = $('lanchePanel');
      if (lp) lp.classList.remove('is-open');
      if (missaoAntes != null) { $('mission').querySelector('p').textContent = missaoAntes; $('missionSteps').innerHTML = ''; }
    },
  });
  DL.Rua = { st, ROWS, at, PORTA, SAIDA, NA_PORTA, NA_PRACA, PRACA: PR.PRACA };

  /* ------------------------------------------------------------------ */
  /* Ligação com a faculdade por dentro (maps/faculdade.js, carregado antes) */
  /* A porta de vidro de lá levava ao DataLab (provisório): agora sai aqui,  */
  /* na calçada em frente à porta. Feito daqui para não mexer no mapa dela.  */
  /* ------------------------------------------------------------------ */
  const fac = DL.MAPS.faculdade;
  if (fac) {
    const sair = (game) => { st.deDentro = true; game.goTo('rua'); };
    for (const p of fac.portals || []) if (p.to === 'datalab') p.to = 'rua';
    const usar = fac.use, sairDe = fac.leave;
    fac.use = function (game, e) { return e.id === 'ENTRADA' ? sair(game) : usar.call(this, game, e); };
    fac.leave = function (game) { if (sairDe) sairDe.call(this, game); st.deDentro = true; };
  }

  /* ------------------------------------------------------------------ */
  /* Ligação com o DataLab (a sala beta de maps/datalab.js)              */
  /* A sala ganha uma porta na parede da esquerda; passar por ela (ou     */
  /* apertar E nela) volta para a calçada, em frente à praça. (O prédio   */
  /* virou a Praça Jovem: a sala se abre pelo portal da Sala 1 de ADS.)   */
  /* ------------------------------------------------------------------ */
  const lab = DL.MAPS.datalab;
  if (lab && !lab._rua) {
    lab._rua = true;
    lab.tiles = lab.tiles.map((r, y) => (y === 5 || y === 6 ? '.' + r.slice(1) : r)); // a abertura na parede
    lab.rooms = [{ x: 1, y: 1, w: lab.tiles[0].length - 2, h: lab.tiles.length - 2 }];
    lab.items = lab.items.concat([{ id: 'PORTA-RUA', kind: 'door', axis: 'v', len: 2, rot: 0, tx: 0, ty: 5, solid: false }]);
    lab.portals = (lab.portals || []).concat([{ tx: 0, ty: 5, to: 'rua' }, { tx: 0, ty: 6, to: 'rua' }]);
    const rotulo = lab.useLabel, usar = lab.use, sairDe = lab.leave;
    lab.useLabel = function (game, e) { return e.id === 'PORTA-RUA' ? 'Sair para a rua' : rotulo.call(this, game, e); };
    lab.use = function (game, e) { return e.id === 'PORTA-RUA' ? game.goTo('rua') : usar.call(this, game, e); };
    lab.leave = function (game) { if (sairDe) sairDe.call(this, game); st.doLab = true; };
  }

  /* ------------------------------------------------------------------ */
  /* Ligação com a Praça Jovem (maps/praca.js, carregado antes)          */
  /* Ao sair da praça para a rua, volta na calçada em frente ao pórtico. */
  /* ------------------------------------------------------------------ */
  const prc = DL.MAPS.praca;
  if (prc && !prc._rua) {
    prc._rua = true;
    const sairDe = prc.leave;
    prc.leave = function (game) { if (sairDe) sairDe.call(this, game); st.daPraca = true; };
  }
})();
