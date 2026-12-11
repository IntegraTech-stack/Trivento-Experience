/* Trivento Experience — AGRONOMIA · a ARTE em pixel (DL.AgroArte).

   No padrão de qualidade da cobra da Biomedicina: contorno escuro de 1 pixel, 3 a 4 tons por cor, luz de cima
   à esquerda, tudo montado por partes para animar, sem nada borrado.

     cena(g, x, y, w, h, t, e)   a lavoura vista de lado: o CÉU (sol, nuvem ou chuva), a lavoura ao fundo em
         PERSPECTIVA (as fileiras indo para o horizonte), a linha de plantas da frente e o SOLO em camadas (terra,
         subsolo, raízes e minhocas). e: { cultura, estagio 0 semente · 1 broto · 2 planta · 3 fruto, saude
         'ok' | 'murcha' | 'daninha', ceu 'sol' | 'nuvem' | 'chuva', balanca (s), cresce (0..1) }
         As REAÇÕES: no erro a planta murcha e amarela; no acerto ela brota (o estágio sobe) e balança.
     planta(g, x, base, cultura, estagio, saude, quadro)   uma planta (soja, milho ou capim), 4 tons de verde
     fazenda(alvos, capa) → canvas 480 × 300   a fazenda vista de cima (talhões, estradas, córrego, mata, sede)
     drone(g, x, y, ang, t, bico, nivel)        o drone de pulverização visto de cima
   e as figurinhas da Agronomia (MG.figuras: agro_*). */
(function () {
  'use strict';
  const DL = window.DL, MG = DL.MG;
  const R = MG.R, K = '#1b1422';
  const contorno = (c) => (DL.Bio && DL.Bio.contorno ? DL.Bio.contorno(c, K) : c);
  const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  /* ================================================================ as cores (4 tons por cor) */
  const VERDE = { e: '#2f5a2e', m: '#3f7a3a', c: '#5b9a4c', l: '#8cc95a', haste: '#4f7a2a' };
  const AMARELO = { e: '#7a6a26', m: '#a8933a', c: '#cdb75a', l: '#e8d98a', haste: '#8a7430' };
  const TERRA = { topo: '#7a5233', meio: '#634229', fundo: '#4c3220', pedra: '#9a8a78', raiz: '#d9c79a', minhoca: '#e8908a' };

  /* ================================================================ a PLANTA (sprite com contorno, guardado) */
  const CACHE = new Map();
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
  // uma folha oval (centro cx, cy), virada para dir (-1 esquerda, 1 direita), caindo (murcha) ou não
  function folha(g, cx, cy, dir, tam, P, cai) {
    const dy = cai ? 2 : -1;
    poli(g, [[cx, cy], [cx + dir * tam * 0.5, cy - 2 + dy], [cx + dir * tam, cy + dy + (cai ? 2 : 0)], [cx + dir * tam * 0.5, cy + 2 + dy]], P.m);
    poli(g, [[cx, cy], [cx + dir * tam * 0.5, cy - 2 + dy], [cx + dir * tam * 0.9, cy + dy]], P.c);
    R(g, cx + dir * Math.round(tam * 0.3), cy - 1 + Math.min(0, dy), 1, 1, P.l);
  }
  function spritePlanta(cultura, estagio, saude, quadro) {
    const ch = cultura + estagio + saude + quadro;
    if (CACHE.has(ch)) return CACHE.get(ch);
    const c = MG.mk(22, 30), g = c.getContext('2d');
    const P = saude === 'murcha' ? AMARELO : VERDE, cai = saude === 'murcha', bx = 11, by = 29, s = quadro - 1; // s: o balanço (-1, 0, 1)
    if (estagio === 0) {
      // a semente no chão, com a pontinha do broto
      R(g, bx - 2, by - 3, 5, 3, '#8a5a35'); R(g, bx - 1, by - 3, 3, 1, '#b07a48'); R(g, bx, by - 5, 1, 2, P.c);
    } else if (cultura === 'milho') {
      const alt = [0, 8, 20, 26][estagio];
      R(g, bx, by - alt, 2, alt, P.haste); R(g, bx, by - alt, 1, alt, P.c);
      const topo = by - alt;
      for (let i = 0; i < (estagio > 1 ? 4 : 1); i++) { const y = by - 5 - i * 5, d = i % 2 ? 1 : -1; poli(g, [[bx + 1, y], [bx + 1 + d * 9 + (i === 0 ? s : 0), y - 6 + (cai ? 7 : 0) + s * d], [bx + 1 + d * 3, y + 1]], P.m); R(g, bx + 1 + d * 3, y - 2 + (cai ? 2 : 0), 1, 1, P.l); }
      if (estagio >= 2) { R(g, bx - 1 + s, topo - 4, 4, 5, P.l); R(g, bx + s, topo - 6, 2, 2, '#d6c45a'); }
      if (estagio === 3) { R(g, bx + 3, by - 15, 3, 7, '#e9d36a'); R(g, bx + 3, by - 15, 3, 1, '#f6ecb0'); R(g, bx + 4, by - 17, 1, 2, '#c99a12'); }
    } else if (cultura === 'pastagem') {
      const n = [0, 3, 6, 8][estagio];
      for (let i = 0; i < n; i++) { const x = bx - 6 + i * 2 + (i % 2), alt = 6 + ((i * 7) % 5) + estagio * 2; R(g, x + (i > n / 2 ? s : 0), by - alt, 1, alt, i % 2 ? P.m : P.c); R(g, x + (i > n / 2 ? s : 0), by - alt, 1, 2, P.l); }
      if (estagio === 3) for (const [dx, dy] of [[-5, 14], [3, 16], [6, 12]]) { R(g, bx + dx + s, by - dy, 2, 2, '#f6f2e6'); R(g, bx + dx + s, by - dy, 1, 1, '#ffd23a'); }
    } else {
      // soja: a haste e os trifólios
      const alt = [0, 7, 17, 20][estagio];
      R(g, bx, by - alt, 1, alt, P.haste);
      if (estagio === 1) { folha(g, bx, by - 6, -1, 5, P, cai); folha(g, bx + 1, by - 6, 1, 5, P, cai); }
      else {
        for (let i = 0; i < 3; i++) { const y = by - 5 - i * 5, sw = i === 2 ? s : 0; folha(g, bx + sw, y, -1, 7 - i, P, cai); folha(g, bx + 1 + sw, y, 1, 7 - i, P, cai); }
        poli(g, [[bx - 2 + s, by - alt], [bx + s, by - alt - 6], [bx + 3 + s, by - alt]], P.c);
        if (estagio === 3) for (const [dx, dy] of [[-4, 9], [3, 12], [-3, 15], [4, 7]]) { R(g, bx + dx, by - dy, 2, 4, '#a7c757'); R(g, bx + dx, by - dy, 1, 1, '#d7e89a'); }
      }
    }
    const pronto = contorno(c);
    CACHE.set(ch, pronto);
    return pronto;
  }
  function planta(g, x, base, cultura, estagio, saude, quadro, esc) {
    const sp = spritePlanta(cultura || 'soja', Math.max(0, Math.min(3, estagio)), saude === 'murcha' ? 'murcha' : 'ok', quadro == null ? 1 : quadro), k = esc || 1;
    g.imageSmoothingEnabled = false;
    g.drawImage(sp, Math.round(x - (sp.width * k) / 2), Math.round(base - sp.height * k + k), sp.width * k, sp.height * k);
  }
  // a planta daninha (picão-preto: flores brancas com miolo amarelo)
  function daninha(g, x, base, t) {
    const s = Math.floor(t * 2 + x) % 2;
    R(g, x - 1, base - 10, 1, 10, '#4a6a2a'); R(g, x + 2, base - 7, 1, 7, '#4a6a2a');
    for (const [dx, dy] of [[-1, 11], [2, 8]]) { R(g, x + dx - 1 + s, base - dy - 1, 3, 3, K); R(g, x + dx + s, base - dy, 1, 1, '#ffd23a'); R(g, x + dx - 1 + s, base - dy, 1, 1, '#f6f2e6'); R(g, x + dx + 1 + s, base - dy, 1, 1, '#f6f2e6'); }
  }

  /* ================================================================ a CENA da lavoura (vista de lado) */
  function cena(g, x, y, w, h, t, e) {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    const ceu = e.ceu || 'sol', horiz = y + Math.round(h * 0.42), chao = y + Math.round(h * 0.66);
    // o céu em faixas (com transição em xadrez, no jeito da Biomedicina)
    const faixas = ceu === 'chuva' ? ['#5d6f86', '#6e8198', '#8394aa'] : ceu === 'nuvem' ? ['#7ea9cc', '#98bcd8', '#b4d0e3'] : ['#5fb6d4', '#7cc6dc', '#a6dbe6'];
    const fh = Math.ceil((horiz - y) / 3);
    faixas.forEach((c, i) => { R(g, x, y + i * fh, w, fh + 1, c); if (i) for (let xx = x; xx < x + w; xx += 2) R(g, xx + (i % 2), y + i * fh, 1, 1, faixas[i - 1]); });
    // o sol (com raios piscando) ou as nuvens
    if (ceu === 'sol') {
      const sx = x + w - 34, sy = y + 22;
      MG.disco(g, sx, sy, 11, '#ffd23a'); MG.disco(g, sx, sy, 9, '#ffe27a'); MG.disco(g, sx - 3, sy - 3, 3, '#fff6c8');
      if (Math.floor(t * 2) % 2) for (const [dx, dy] of [[0, -15], [0, 15], [-15, 0], [15, 0], [-11, -11], [11, -11], [-11, 11], [11, 11]]) R(g, sx + dx, sy + dy, 2, 2, '#ffd23a');
    }
    const nuvem = (nx, ny, cor, esc) => { MG.disco(g, nx, ny, 7 * esc, cor); MG.disco(g, nx + 9 * esc, ny - 3 * esc, 9 * esc, cor); MG.disco(g, nx + 19 * esc, ny, 7 * esc, cor); R(g, nx - 7 * esc, ny, 33 * esc, 7 * esc, cor); };
    const nc = ceu === 'chuva' ? '#8f9aab' : '#ffffff';
    nuvem(x + 20 + ((t * 4) % (w + 60)) - 40, y + 18, nc, 1);
    if (ceu !== 'sol') { nuvem(x + w * 0.55, y + 26, nc, 1.2); nuvem(x + w * 0.2, y + 34, ceu === 'chuva' ? '#7a8597' : '#eef4f8', 0.9); }
    // a lavoura ao fundo, em perspectiva (as fileiras convergem para o ponto de fuga)
    R(g, x, horiz, w, chao - horiz, '#7aa556');
    const fx = x + w / 2;
    for (let i = -12; i <= 12; i++) {
      const xb = fx + i * (w / 9), n = chao - horiz;
      for (let k = 0; k < n; k += 1) { const f = k / n, xx = Math.round(fx + (xb - fx) * f); R(g, xx, horiz + k, Math.max(1, Math.round(2 * f + 1)), 1, k % 3 ? '#5b8a3a' : '#4f7a32'); }
    }
    R(g, x, horiz, w, 2, '#6b9649'); for (let xx = x; xx < x + w; xx += 7) R(g, xx, horiz - 2, 4, 2, '#4f8c45'); // a mata no horizonte
    // o solo em camadas: terra de cima, subsolo, a camada funda com pedrinhas; raízes e minhocas
    R(g, x, chao, w, h, TERRA.topo);
    R(g, x, chao + Math.round((y + h - chao) * 0.38), w, h, TERRA.meio);
    R(g, x, chao + Math.round((y + h - chao) * 0.72), w, h, TERRA.fundo);
    R(g, x, chao, w, 2, '#5d8a3a'); R(g, x, chao + 2, w, 1, '#8a6040');
    for (let i = 0; i < 40; i++) R(g, x + hash(i * 3.3) * w, chao + 6 + hash(i * 7.1) * (y + h - chao - 8), 2, 1, i % 3 ? '#6a4a2e' : TERRA.pedra);
    for (let i = 0; i < 2; i++) { // as minhocas (andando devagar)
      const mx = x + ((t * (6 + i * 3) + i * w * 0.5) % (w + 20)) - 10, my = chao + Math.round((y + h - chao) * (0.5 + i * 0.25));
      for (let k = 0; k < 7; k++) R(g, mx + k, my + Math.round(Math.sin(t * 6 + k) * 1), 1, 2, k ? TERRA.minhoca : '#c86a66');
      R(g, mx + 7, my, 1, 1, K);
    }
    // a linha de plantas da frente (com as raízes descendo no solo)
    const pe = h >= 200 && w >= 200 ? 2 : 1, n = Math.max(4, Math.floor(w / (34 * pe))), passo = w / n, estagio = e.estagio == null ? 2 : e.estagio;
    const balanca = e.balanca > 0 ? Math.floor(t * 8) % 3 : 1;
    for (let i = 0; i < n; i++) {
      const px = Math.round(x + passo * (i + 0.5)), cresce = e.cresce == null ? 1 : Math.max(0, Math.min(1, e.cresce - (i % 3) * 0.06));
      const est = cresce >= 1 ? estagio : Math.min(estagio, Math.floor(cresce * (estagio + 1)));
      if (estagio > 0) { const rz = (4 + est * 3) * pe; for (let k = 0; k < rz; k++) { R(g, px + Math.round(Math.sin(k * 0.45 + i) * 2 * pe), chao + 3 + k, 1, 1, TERRA.raiz); if (k > rz / 2) R(g, px + (k % 2 ? 2 : -2) * pe, chao + 3 + k, 1, 1, TERRA.raiz); } }
      planta(g, px, chao + 1, e.cultura, est, e.saude === 'murcha' ? 'murcha' : 'ok', e.balanca > 0 ? (balanca + i) % 3 : 1, pe);
      if (e.saude === 'daninha' && i % 2 === 0) { g.save(); g.translate(px + Math.round(passo / 2), chao + 1); g.scale(pe, pe); daninha(g, 0, 0, t); g.restore(); }
    }
    // a chuva (gotas caindo em diagonal)
    if (ceu === 'chuva') for (let i = 0; i < 40; i++) { const gx = x + ((hash(i) * w + t * 30) % w), gy = y + ((hash(i * 2.7) * h + t * 140) % (chao - y)); R(g, gx, gy, 1, 3, '#cfe6ff'); }
    g.restore();
  }

  /* ================================================================ a FAZENDA vista de cima (480 × 300) */
  const FAZ = new Map();
  function fazenda(alvos, capa) {
    const L = DL.AgroDrone, C = L.C, W = C.LARGURA, H = C.ALTURA, ch = (alvos || []).join(',') + (capa ? '+' : '');
    if (FAZ.has(ch)) return FAZ.get(ch);
    const c = MG.mk(W, H), g = c.getContext('2d');
    // a grama com pontinhos
    R(g, 0, 0, W, H, '#7aa556');
    for (let i = 0; i < 2400; i++) R(g, Math.floor(hash(i + 0.37) * W), Math.floor(hash(i + 0.71) * H), 1, 1, hash(i) > 0.5 ? '#6b9649' : '#8db866');
    // as estradas de terra (com as trilhas dos pneus)
    const E = L.ESTRADA;
    R(g, 0, E.y0, E.x1, E.y1 - E.y0, '#cdb98d'); R(g, 126, E.y1, 16, H - E.y1, '#cdb98d'); R(g, 126, 268, 40, 14, '#cdb98d');
    R(g, 0, E.y0 + 4, E.x1, 1, '#bba679'); R(g, 0, E.y1 - 5, E.x1, 1, '#bba679'); R(g, 130, E.y1, 1, H - E.y1, '#bba679'); R(g, 137, E.y1, 1, H - E.y1, '#bba679');
    R(g, 0, E.y0, E.x1, 1, '#b39d6e'); R(g, 0, E.y1 - 1, E.x1, 1, '#b39d6e');
    // a mata ciliar (copas com contorno, luz e sombra) e o córrego (água em 3 tons)
    R(g, L.APP_X, 0, W - L.APP_X, H, '#3b6a39');
    const xc = (y) => 428 + Math.sin(y / 28) * 13 + Math.sin(y / 9) * 2.5;
    const copas = ['#2f5a2e', '#3f7a3a', '#4f8c45', '#5b9a4c'];
    for (let i = 0; i < 170; i++) {
      const x = L.APP_X + 4 + hash(i * 3.1) * (W - L.APP_X - 6), y = hash(i * 7.3) * H;
      if (Math.abs(x - xc(y)) < 11) continue;
      const r = Math.round(4 + hash(i * 1.7) * 5);
      MG.disco(g, Math.round(x + 1), Math.round(y + 2), r + 1, '#24401f'); MG.disco(g, Math.round(x), Math.round(y), r, copas[Math.floor(hash(i * 5.9) * 4)]); MG.disco(g, Math.round(x - r * 0.3), Math.round(y - r * 0.3), Math.max(1, Math.round(r * 0.4)), '#6fae5a');
    }
    for (let y = 0; y < H; y++) { const x = Math.round(xc(y)); R(g, x - 6, y, 13, 1, '#2f6f9c'); R(g, x - 5, y, 10, 1, '#3f86b8'); R(g, x - 2, y, 5, 1, '#62acd9'); if (y % 9 < 3) R(g, x - 1, y, 1, 1, '#bfe4f5'); }
    etiqueta(g, 'Córrego · APP', 430, 290, '#044C34', '#ffffff', true);
    // a sede: o pátio, os telhados (com a sombra), a caixa d'água e o heliponto
    R(g, 150, 218, 124, 80, '#c9b383'); R(g, 150, 218, 124, 2, '#dccaa0');
    const telhado = (x, y, w, h, cor, s) => { R(g, x + 2, y + 3, w, h, 'rgba(0,0,0,0.25)'); R(g, x, y, w, h, cor); R(g, x, y + Math.floor(h / 2), w, Math.ceil(h / 2), s); R(g, x, y + Math.floor(h / 2), w, 1, '#f0c0a0'); };
    telhado(158, 226, 36, 26, '#a3412c', '#7f2f1f'); telhado(236, 228, 30, 22, '#d06b3a', '#a8522a');
    MG.disco(g, 205, 236, 5, '#b8b09a'); MG.disco(g, 205, 236, 4, '#e9e3d0');
    const [hx, hy] = C.INICIO;
    MG.disco(g, hx, hy, 13, '#6b717b'); MG.disco(g, hx, hy, 12, '#8f989b'); MG.disco(g, hx, hy, 11, '#ED721B'); MG.disco(g, hx, hy, 10, '#8f989b');
    MG.escreve(g, 'H', hx, hy - 3, '#ffffff', { alinha: 'c' });
    // os talhões
    for (const t of L.TALHOES) talhao(g, t, (alvos || []).includes(t.id), (alvos || []).length > 0);
    if (capa) for (const id of alvos || []) contornoAlvo(g, L.talhao(id), 0);
    FAZ.set(ch, c);
    return c;
  }
  function talhao(g, t, alvo, temMissao) {
    const { px: x, py: y, pw: w, ph: h } = t;
    R(g, x + 2, y + 2, w, h, 'rgba(0,0,0,0.25)');
    if (t.cultura === 'soja') {
      R(g, x, y, w, h, '#3d7d33');
      for (let yy = y + 2; yy < y + h; yy += 5) { R(g, x, yy, w, 2, '#5aa244'); for (let xx = x + (yy % 3); xx < x + w; xx += 3) R(g, xx, yy, 1, 1, hash(xx * 13 + yy) > 0.5 ? '#6db552' : '#4a8f3a'); }
    } else if (t.cultura === 'milho') {
      R(g, x, y, w, h, '#6c8a2a');
      for (let xx = x + 1; xx < x + w; xx += 5) { R(g, xx, y, 3, h, '#86a63a'); for (let yy = y + 1; yy < y + h; yy += 3) R(g, xx + 1, yy, 2, 1, hash(xx * 7 + yy * 3) > 0.6 ? '#a9c757' : '#97b748'); }
    } else {
      R(g, x, y, w, h, '#94bf5e');
      for (let i = 0; i < (w * h) / 9; i++) R(g, x + Math.floor(hash(i * 2.3 + x) * w), y + Math.floor(hash(i * 4.1 + y) * h), 2, 1, hash(i * 9.7 + x + y) > 0.5 ? '#7ead4f' : '#acd174');
      if (alvo || !temMissao) for (let i = 0; i < (w * h) / 70; i++) { const xx = x + 3 + Math.floor(hash(i * 6.1 + x * 3) * (w - 6)), yy = y + 3 + Math.floor(hash(i * 3.7 + y * 5) * (h - 6)); R(g, xx - 1, yy, 3, 1, '#fbfbf2'); R(g, xx, yy - 1, 1, 3, '#fbfbf2'); R(g, xx, yy, 1, 1, '#f2c230'); }
    }
    R(g, x, y, w, 1, 'rgba(255,255,255,0.25)'); R(g, x, y, 1, h, 'rgba(255,255,255,0.15)');
    R(g, x, y + h - 1, w, 1, '#24401f'); R(g, x + w - 1, y, 1, h, '#24401f');
    const nome = { soja: 'Soja', milho: 'Milho', pastagem: 'Pasto' }[t.cultura];
    etiqueta(g, alvo ? t.id + ' · ALVO · ' + t.ha + ' ha' : t.id + ' · ' + nome + ' · ' + t.ha + ' ha', x + 3, y + 3, alvo ? '#ED721B' : '#e9f2ee', alvo ? '#ffffff' : '#044C34', false);
    if (!alvo && temMissao && t.cultura === 'pastagem') etiqueta(g, 'já aplicado', x + 3, y + 13, '#044C34', '#ffffff', false);
  }
  // a etiqueta (a fonte pequena do jogo numa plaquinha com contorno)
  function etiqueta(g, texto, x, y, fundo, cor, centro) {
    const f = DL.MapaBrasil && DL.MapaBrasil.fonte, s = MG.limpaTexto(texto).toUpperCase(), w = (f ? f.largura(s, 0) : s.length * 4) + 5, h = 9;
    const x0 = Math.round(centro ? x - w / 2 : x), y0 = Math.round(centro ? y - h / 2 : y);
    R(g, x0 - 1, y0 - 1, w + 2, h + 2, K); R(g, x0, y0, w, h, fundo);
    if (f) f.texto(g, s, x0 + 3, y0 + 2, cor, 0);
  }
  function contornoAlvo(g, t, tempo) {
    const d = Math.floor(tempo * 14) % 9, x0 = t.px - 2, y0 = t.py - 2, w = t.pw + 4, h = t.ph + 4, per = 2 * (w + h);
    for (let i = 0; i < per; i++) {
      if ((i + d) % 9 >= 5) continue;
      const p = i < w ? [x0 + i, y0] : i < w + h ? [x0 + w - 1, y0 + i - w] : i < 2 * w + h ? [x0 + w - 1 - (i - w - h), y0 + h - 1] : [x0, y0 + h - 1 - (i - 2 * w - h)];
      R(g, p[0], p[1], 2, 2, '#ED721B');
    }
  }

  /* ================================================================ o DRONE (visto de cima, 22 × 22) */
  function drone(g, x, y, ang, t, bico, nivel) {
    // a sombra no chão (deslocada) e o drone girando na direção do voo
    g.globalAlpha = 0.28; MG.disco(g, Math.round(x + 5), Math.round(y + 8), 8, '#000000'); g.globalAlpha = 1;
    const c = MG.mk(23, 23), d = c.getContext('2d'), m = 11;
    // os braços em X
    for (let i = -7; i <= 7; i++) { R(d, m + i, m + i, 2, 2, '#2a2f37'); R(d, m + i, m - i, 2, 2, '#2a2f37'); }
    // as hélices (girando: o traço troca de direção)
    const q = Math.floor(t * 30) % 2;
    for (const [rx, ry] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) {
      MG.disco(d, m + rx, m + ry, 4, 'rgba(210,220,230,0.55)');
      if (q) R(d, m + rx - 4, m + ry, 9, 1, '#2a2f37'); else R(d, m + rx, m + ry - 4, 1, 9, '#2a2f37');
      R(d, m + rx, m + ry, 1, 1, '#1d2026');
    }
    // o corpo, a faixa laranja, o tanque (mostra o nível de calda) e a luz da frente
    R(d, m - 4, m - 5, 9, 11, '#1b1422'); R(d, m - 3, m - 4, 7, 9, '#23272e'); R(d, m - 3, m - 1, 7, 2, '#ED721B');
    MG.disco(d, m, m + 3, 2, '#0e3b52'); if (nivel > 0.05) MG.disco(d, m, m + 3, Math.max(1, Math.round(2 * Math.sqrt(nivel))), '#7fd0f5');
    R(d, m, m - 4, 1, 1, bico ? (Math.floor(t * 6) % 2 ? '#7fd8ff' : '#e6f8ff') : '#62f29b');
    g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(Math.round(ang / (Math.PI / 4)) * (Math.PI / 4)); g.imageSmoothingEnabled = false; g.drawImage(c, -m, -m); g.restore();
  }

  /* ================================================================ as FIGURINHAS da Agronomia */
  const f16 = MG.fig16;
  Object.assign(MG.figuras, {
    agro_broto: f16((r, ln, t) => { r(0, 12, 16, 4, '#7a5233'); r(0, 12, 16, 1, '#5d8a3a'); r(3, 14, 3, 2, '#8a5a35'); r(7, 7, 1, 5, '#4f7a2a'); const s = Math.floor(t * 2) % 2; r(3 + s, 6, 4, 2, '#5b9a4c'); r(8 + s, 5, 4, 2, '#5b9a4c'); r(4 + s, 6, 2, 1, '#8cc95a'); r(9 + s, 5, 2, 1, '#8cc95a'); r(8, 13, 1, 2, '#d9c79a'); r(6, 14, 1, 1, '#d9c79a'); }),
    agro_gota: f16((r) => { r(7, 1, 2, 2, '#3d7fd6'); r(6, 3, 4, 2, '#3d7fd6'); r(5, 5, 6, 3, '#3d7fd6'); r(4, 8, 8, 4, '#3d7fd6'); r(5, 12, 6, 2, '#3d7fd6'); r(6, 5, 2, 4, '#9cc6ff'); r(5, 9, 1, 2, '#ffffff'); r(2, 14, 12, 2, '#3fae5a'); r(7, 14, 2, 1, '#8cc95a'); }),
    agro_drone: f16((r, ln, t) => { const q = Math.floor(t * 8) % 2; for (const [x, y] of [[1, 1], [11, 1], [1, 11], [11, 11]]) { r(x, y + 1, 4, 2, '#c9ccd3'); if (q) r(x, y + 1, 4, 1, '#2a2f37'); else r(x + 1, y, 2, 4, '#2a2f37'); } ln(3, 3, 12, 12, '#2a2f37'); ln(12, 3, 3, 12, '#2a2f37'); r(5, 5, 6, 6, '#23272e'); r(5, 7, 6, 2, '#ED721B'); r(7, 10, 2, 1, '#7fd0f5'); r(4, 14, 1, 2, '#9cc6ff'); r(11, 14, 1, 2, '#9cc6ff'); }),
    agro_trator: f16((r) => { r(2, 6, 9, 5, '#3fae5a'); r(2, 6, 9, 1, '#9ee6a6'); r(7, 2, 4, 5, '#3fae5a'); r(8, 3, 2, 3, '#9cc6ff'); r(11, 7, 3, 3, '#257a3b'); r(12, 4, 1, 3, '#4d5160'); r(2, 10, 5, 5, '#1b1422'); r(3, 11, 3, 3, '#ffd23a'); r(10, 11, 4, 4, '#1b1422'); r(11, 12, 2, 2, '#ffd23a'); r(0, 15, 16, 1, '#7a5233'); }),
    agro_safra: f16((r, ln, t) => { r(1, 13, 14, 3, '#7a5233'); for (const x of [3, 7, 11]) { r(x, 4, 2, 9, '#c99a12'); r(x - 1, 2, 4, 4, '#ffd23a'); r(x, 2, 1, 2, '#fff6c8'); r(x - 2, 7, 2, 1, '#e8c860'); r(x + 2, 9, 2, 1, '#e8c860'); } if (Math.floor(t * 3) % 2) { r(1, 1, 1, 1, '#ffffff'); r(14, 3, 1, 1, '#ffffff'); } }),
  });

  DL.AgroArte = { cena, planta, daninha, fazenda, drone, etiqueta, contornoAlvo, VERDE, AMARELO };
})();
