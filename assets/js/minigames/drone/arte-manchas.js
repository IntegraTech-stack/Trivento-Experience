/* Trivento Experience — DRONE DE PRECISÃO · as MANCHAS da lavoura (DL.Drone.Manchas): de longe (no campo e no mapa) e de
   perto (a foto do drone). As 5 causas da tabela do jogo, cada uma com forma e textura próprias (moodboard D3):

     praga      reboleira redonda de borda mordida; plantas menores e furadas · de perto: lagartas e folhas roídas
     daninha    forma irregular e espalhada; plantas mais altas e de outra folha · de perto: plantas estranhas na fileira
     seca       na borda do talhão; solo claro e rachado, plantas pequenas e acinzentadas · de perto: folha murcha, chão seco
     nutriente  faixas amarelas retas, uma fileira sim, outra não · de perto: folha amarela por igual (sem furo, sem murcha)
     alarme     pequena: sombra de árvore ('sombra') ou terra sem planta ('terra') · de perto: a planta está saudável

   Uma mancha é { tipo, x, y, r, sutil (0..1: nas missões difíceis a borda e a cor ficam mais suaves), var }.
     Manchas.campo(cult, est, w, h, lista)   a lavoura com as manchas pintadas (canvas guardado)
     Manchas.vigor(lista, w, h)              vigor(x, y) para o mapa de saúde (Campo.mapa): o mapa casa com o campo
     Manchas.dentro(m, x, y)                 0..1: quanto o ponto está dentro da mancha
     Manchas.foto(g, x, y, w, h, cult, tipo, o)   a foto de perto (o = { t, var, nivel (careta da planta 0..3) })
     Manchas.careta(g, x, y, nivel, f)       o rostinho da planta (careta quando recebe a carga errada) */
(function () {
  'use strict';
  const DL = window.DL, Dr = (DL.Drone = DL.Drone || {}), Tinta = DL.Vet.Tinta, F = Tinta.F;
  const L = () => DL.Agro.CORES_LAVOURA, La = () => DL.Agro.Lavoura, I = () => DL.Agro.Insetos;

  const GUARDA = new Map();
  function guarda(k, fazer) { let c = GUARDA.get(k); if (!c) { c = fazer(); if (GUARDA.size > 160) GUARDA.delete(GUARDA.keys().next().value); GUARDA.set(k, c); } return c; }
  const rnd = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, k) => a + (b - a) * k;

  /* ================================================================ as rampas dos sintomas */
  const RAMPA = {
    daninha: ['#163f26', '#28603a', '#4a9050', '#94cc76'], daninhaL: '#0e2a18',
    capim: ['#46601a', '#74922a', '#a4c040', '#d8ea7a'], capimL: '#26360e',
    murcha: ['#5a5e40', '#7d8456', '#a3a878', '#cfd0a4'],
    amarela: ['#a08a30', '#d4c050', '#f0e070', '#fffac0'],
    roidaF: ['#5e6e34', '#8c9a4a', '#bcc272', '#e6e4b0'],
    seco: ['#9c7c50', '#c0a070', '#dcc294'], racha: '#6e5232',
    roida: '#d8d0a0',
  };

  /* ================================================================ a forma de cada mancha */
  // 0..1: quanto (x, y) está dentro (1 = no miolo; a borda tem ~3 px de transição)
  function dentro(m, x, y) {
    const dx = x - m.x, dy = y - m.y, a = Math.atan2(dy, dx), s = (m.var || 0) * 1.7 + m.x * 0.01, r = m.r;
    let d, rr;
    if (m.tipo === 'praga') { rr = r * (1 + Math.sin(a * 5 + s) * 0.1 + Math.sin(a * 11 + s * 2) * 0.06); d = Math.hypot(dx, dy); }
    else if (m.tipo === 'daninha') {
      // 3 bolhas juntas, com a borda tremida: espalhada
      const b = [[0, 0, 1], [0.7, -0.35, 0.65], [-0.55, 0.45, 0.6]].map(([ox, oy, k]) => Math.hypot(dx - ox * r, dy - oy * r) / k);
      d = Math.min(...b) + Math.sin(x * 0.45 + s) * 1.6 + Math.cos(y * 0.5 - s) * 1.6; rr = r * 0.85;
    } else if (m.tipo === 'seca') { d = Math.hypot(dx / 1.35, dy); rr = r * (1 + Math.sin(a * 3 + s) * 0.12); }
    else if (m.tipo === 'nutriente') { d = Math.max(Math.abs(dx) / 1.25, Math.abs(dy) / 0.9) + Math.hypot(dx, dy) * 0.12; rr = r; }
    else { d = Math.hypot(dx / (m.var === 'sombra' ? 1.25 : 1), dy); rr = r; }
    return clamp((rr - d) / 3 + 0.5, 0, 1);
  }
  // a fileira (vertical, a cada 8 px) que a deficiência pinta: uma sim, uma não
  const fileiraAmarela = (x) => Math.floor(x / Dr.Campo.FILEIRA) % 2 === 0;

  /* ================================================================ o VIGOR (para o mapa) */
  function vigor(lista, w, h) {
    return (x, y) => {
      let v = 0.9 + (Math.sin(x * 0.05 + y * 0.03) + Math.sin(x * 0.021 - y * 0.047)) * 0.017;
      // a borda do talhão é um pouco mais fraca (como na vida real), sem virar mancha
      const borda = Math.min(x, y, w - 1 - x, h - 1 - y); if (borda < 3) v -= 0.03;
      for (const m of lista) {
        const q = dentro(m, x, y); if (q <= 0) continue;
        const su = m.sutil || 0;
        if (m.tipo === 'daninha') { if (q > 0.5) return 'daninha'; continue; }
        if (m.tipo === 'praga') { const cen = 1 - Math.hypot(x - m.x, y - m.y) / (m.r * 1.15); v = Math.min(v, lerp(0.9, lerp(0.34, 0.05, clamp(cen, 0, 1)), q * (1 - su * 0.45))); }
        else if (m.tipo === 'seca') v = Math.min(v, lerp(0.9, 0.2 + su * 0.2, q));
        else if (m.tipo === 'nutriente') { if (fileiraAmarela(x)) v = Math.min(v, lerp(0.9, 0.5 + su * 0.1, q)); else v = Math.min(v, lerp(0.9, 0.78, q)); }
        else v = Math.min(v, lerp(0.9, 0.42 + su * 0.06, q));
      }
      return v;
    };
  }

  /* ================================================================ de LONGE: os ladrilhos doentes */
  // a mesma lavoura do Campo, com o sintoma; desenhado em 96 × 96 e recortado no meio (sem costura)
  function plantas(T, cult, est, C, folha, k, pula) {
    const S = [0.12, 0.55, 1][est], passo = (cult === 'milho' ? [5.33, 6.4, 6.4] : cult === 'caupi' ? [4, 5.33, 4] : [4, 4, 3.4])[est];
    const P2 = new Tinta(96, 96), CC = Object.assign({}, C, { folha: folha || C.folha });
    for (let fx = 4; fx < 96; fx += 8) for (let fy = 1, n = 0; fy < 96; fy += passo, n++) {
      const sem = Math.floor(fx * 13 + (fy % 32) * 7), jx = (rnd(sem) - 0.5) * 1.2, jy = (rnd(sem + 9) - 0.5) * 1.6;
      if (pula && pula(fx, fy, sem)) continue;
      const f2 = typeof folha === 'function' ? folha(fx) : CC.folha;
      Dr.Campo.plantinha(P2, cult, fx + jx, fy + jy, S * (0.82 + rnd(sem + 4) * 0.3) * (k || 1), Object.assign({}, C, { folha: f2 }), sem);
    }
    P2.contorno(C.linha);
    return P2;
  }
  function chao(T, cores, seed) {
    for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) {
      const r = rnd((x & 31) * 31 + (y & 31) * 57 + seed);
      T.ponto(x, y, r < 0.16 ? cores[0] : r > 0.88 ? cores[2] : cores[1]);
    }
  }
  function cola(T, P2) { for (let i = 0; i < P2.px.length; i++) if (P2.px[i]) T.px[i] = P2.px[i]; }
  function recorta(T) { const c = document.createElement('canvas'); c.width = c.height = 32; c.getContext('2d').drawImage(T.canvas(), 32, 32, 32, 32, 0, 0, 32, 32); return c; }
  function ladrilhoDoente(cult, est, tipo, v) {
    return guarda('ld|' + cult + est + tipo + (v || ''), () => {
      const C = L()[cult], T = new Tinta(96, 96);
      if (tipo === 'seca') {
        chao(T, RAMPA.seco, 11);
        // as rachaduras: um desenho de lajotas tortas, linhas de 1 px
        for (let i = 0; i < 7; i++) { let x = 32 + rnd(i * 3) * 32, y = 32 + rnd(i * 5 + 1) * 32; for (let s = 0; s < 9; s++) { for (const [a, b] of [[0, 0], [32, 0], [-32, 0], [0, 32], [0, -32], [32, 32], [-32, -32], [32, -32], [-32, 32]]) T.ponto(x + a, y + b, RAMPA.racha); x += Math.round(rnd(i * 7 + s) * 2 - 0.5); y += Math.round(rnd(i * 11 + s * 3) * 2 - 0.5); } }
        cola(T, plantas(T, cult, Math.max(0, est - 1), C, RAMPA.murcha, 0.8, (fx, fy, sem) => rnd(sem + 2) < 0.3));
      } else if (tipo === 'praga') {
        chao(T, C.chao, cult.length * 7);
        // a reboleira: as plantas comidas ficam menores, pálidas (folha roída) e falhadas
        const P2 = plantas(T, cult, est, C, RAMPA.roidaF, 0.85, (fx, fy, sem) => rnd(sem + 5) < 0.12);
        // as mordidas: pixels da folha viram bege de folha roída (nunca na borda)
        for (let i = 0; i < P2.px.length; i++) if (P2.px[i] && P2.px[i] !== Tinta.cor(C.linha) && rnd(i * 0.37) < 0.1) P2.px[i] = Tinta.cor(RAMPA.roida);
        cola(T, P2);
      } else if (tipo === 'daninha') {
        chao(T, C.chao, cult.length * 7);
        cola(T, plantas(T, cult, est, C));
        // as daninhas entre as fileiras: maiores, de outra folha, com sombra própria (são mais altas)
        const D = new Tinta(96, 96), S2 = new Tinta(96, 96);
        for (let i = 0; i < 44; i++) {
          const x = Math.floor(rnd(i * 4.1 + (v || 0)) * 12) * 8 + 8 + (rnd(i) - 0.5) * 2, y = rnd(i * 7.3 + 1) * 96, r = 2.8 + rnd(i * 2.2) * 1.8;
          if (cult === 'milho') {
            // folha larga (corda-de-viola) no meio do milho
            for (const T2 of [S2, D]) { const o = T2 === S2 ? 1.5 : 0; T2.forma(F.une(1, F.el(x + o - r * 0.5, y + o, r, r * 0.8), F.el(x + o + r * 0.5, y + o - 0.5, r, r * 0.8)), [x - 6, y - 6, x + 8, y + 8], T2 === S2 ? '#000000' : RAMPA.daninha, { R: 2 }); }
          } else {
            // capim no meio da soja e do caupi: folhas finas em leque
            for (const T2 of [S2, D]) { const o = T2 === S2 ? 1.5 : 0; for (let b = 0; b < 7; b++) { const a = -Math.PI + b * 0.9 + rnd(i + b) * 0.3; T2.forma(F.tubo(x + o, y + o, x + o + Math.cos(a) * r * 1.9, y + o + Math.sin(a) * r * 1.9, 0.8, 0.35), [x - 8, y - 8, x + 9, y + 9], T2 === S2 ? '#000000' : RAMPA.capim, { R: 1 }); } }
          }
        }
        D.contorno(cult === 'milho' ? RAMPA.daninhaL : RAMPA.capimL);
        for (let i = 0; i < S2.px.length; i++) if (S2.px[i] && !D.px[i]) { const c = T.px[i]; T.px[i] = ((c & 0xff000000) | (((c >> 16) & 255) * 0.62) << 16 | (((c >> 8) & 255) * 0.62) << 8 | ((c & 255) * 0.62)) >>> 0; }
        cola(T, D);
      } else if (tipo === 'nutriente') {
        chao(T, C.chao, cult.length * 7);
        cola(T, plantas(T, cult, est, C, (fx) => (Math.floor((fx + 32) / 8) % 2 === 0 ? RAMPA.amarela : C.folha)));
      } else if (tipo === 'terra') {
        chao(T, C.chao, cult.length * 7 + 3);
        for (let i = 0; i < 10; i++) { const x = rnd(i * 3.3) * 96, y = rnd(i * 5.1) * 96; T.ponto(x, y, '#9a9488'); T.ponto(x + 1, y, '#c8c0b0'); }
      }
      return recorta(T);
    });
  }

  /* ================================================================ a lavoura com as manchas */
  function campo(cult, est, w, h, lista) {
    const chave = 'cp|' + cult + est + w + 'x' + h + '|' + lista.map((m) => [m.tipo, m.x | 0, m.y | 0, m.r | 0, m.sutil || 0, m.var || ''].join(',')).join(';');
    return guarda(chave, () => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d');
      g.drawImage(Dr.Campo.lavoura(cult, est, w, h), 0, 0);
      const im = g.getImageData(0, 0, w, h), D = im.data;
      const tiles = {};
      const tile = (k) => tiles[k] || (tiles[k] = ladrilhoDoente(cult, est, k).getContext('2d').getImageData(0, 0, 32, 32).data);
      for (const m of lista) {
        const tipo = m.tipo === 'alarme' ? (m.var === 'sombra' ? null : 'terra') : m.tipo, su = m.sutil || 0;
        const x0 = Math.max(0, Math.floor(m.x - m.r * 2 - 4)), x1 = Math.min(w - 1, Math.ceil(m.x + m.r * 2 + 4));
        const y0 = Math.max(0, Math.floor(m.y - m.r * 2 - 4)), y1 = Math.min(h - 1, Math.ceil(m.y + m.r * 2 + 4));
        const tp = tipo ? tile(tipo) : null;
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const q = dentro(m, x, y); if (q <= 0) continue;
          const o = (y * w + x) * 4;
          if (!tp) {
            // a sombra de árvore: escurece o que já está ali, em 2 degraus (miolo e borda pontilhada)
            const k = q > 0.75 ? 0.62 : (x + y) & 1 ? 0.78 : 1;
            D[o] *= k; D[o + 1] *= k * 1.02; D[o + 2] *= k * 1.08;
            continue;
          }
          // a borda: xadrez entre o campo e a mancha; sutil = menos pixels da mancha (fica mais difícil de ver de longe)
          const lim = q > 0.85 ? (su > 0.5 && (x * 3 + y) % 4 === 0 ? 0 : 1) : q > 0.4 ? ((x + y) & 1 ? 1 : 0) : 0;
          if (!lim) continue;
          if (su > 0 && rnd(x * 7.7 + y * 3.1) < su * 0.35) continue;
          const t = ((y & 31) * 32 + (x & 31)) * 4;
          D[o] = tp[t]; D[o + 1] = tp[t + 1]; D[o + 2] = tp[t + 2];
        }
      }
      g.putImageData(im, 0, 0);
      return c;
    });
  }

  /* ================================================================ de PERTO: a foto do drone */
  // recolore um canvas em direção a uma cor (a planta amarelada, a murcha)
  function tingido(cv, hex, k, chave) {
    return guarda('tg|' + chave + hex + k, () => {
      const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
      const g = c.getContext('2d'); g.drawImage(cv, 0, 0);
      const im = g.getImageData(0, 0, c.width, c.height), D = im.data, n = parseInt(hex.slice(1), 16), r = n >> 16, gg = (n >> 8) & 255, b = n & 255;
      for (let i = 0; i < D.length; i += 4) if (D[i + 3]) { const l = (D[i] + D[i + 1] + D[i + 2]) / 765; D[i] = lerp(D[i], r * (0.45 + l), k); D[i + 1] = lerp(D[i + 1], gg * (0.45 + l), k); D[i + 2] = lerp(D[i + 2], b * (0.45 + l), k); }
      g.putImageData(im, 0, 0);
      return c;
    });
  }
  // a planta roída: furos de 1 a 2 px que deixam ver o chão (nunca no contorno)
  function roida(cv, chave) {
    return guarda('ro|' + chave, () => {
      const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
      const g = c.getContext('2d'); g.drawImage(cv, 0, 0);
      const im = g.getImageData(0, 0, c.width, c.height), D = im.data, W = c.width;
      for (let i = 0; i < 24; i++) {
        const x = 8 + Math.floor(rnd(i * 3.7 + chave.length) * 24), y = 8 + Math.floor(rnd(i * 5.3) * 24), s = rnd(i) < 0.5 ? 1 : 2;
        let ok = true;
        for (let b = -1; b <= s; b++) for (let a = -1; a <= s; a++) if (!D[((y + b) * W + x + a) * 4 + 3]) ok = false;
        if (!ok) continue;
        for (let b = 0; b < s; b++) for (let a = 0; a < s; a++) D[((y + b) * W + x + a) * 4 + 3] = 0;
        // a borda bege da mordida embaixo à direita do furo
        const o = ((y + s) * W + x + s) * 4; D[o] = 216; D[o + 1] = 208; D[o + 2] = 160;
      }
      g.putImageData(im, 0, 0);
      return c;
    });
  }
  // uma daninha grande para a foto (40 × 40, a escala da fase 1)
  function daninhaGrande(cult, v) {
    return guarda('dg|' + cult + v, () => {
      const T = new Tinta(40, 40);
      T.em(20, 20, 0, 1, 1, () => {
        if (cult === 'milho') {
          // corda-de-viola: folhas em coração, cipó enrolando
          for (let i = 0; i < 5; i++) { const a = i * 1.26 + v, x = Math.cos(a) * 8, y = Math.sin(a) * 8; T.forma(F.une(1.4, F.el(x - 2.4, y, 3.6, 3.4), F.el(x + 2.4, y, 3.6, 3.4), F.el(x, y + 3, 2.6, 2.4)), [x - 8, y - 6, x + 8, y + 8], RAMPA.daninha, { R: 4 }); }
          T.traco([[-9, 6], [-3, 2], [2, 5], [8, -2]], 1.2, RAMPA.daninha[1]);
        } else {
          // capim: lâminas finas e compridas em leque, bem mais altas que a cultura
          for (let i = 0; i < 9; i++) { const a = -Math.PI + (i / 8) * Math.PI * 2 + v * 0.3, c = 15 + (i % 3) * 2; T.forma(F.tubo(0, 0, Math.cos(a) * c, Math.sin(a) * c, 1.6, 0.4), [-19, -19, 19, 19], RAMPA.daninha, { R: 1.6 }); }
        }
      });
      T.contorno(RAMPA.daninhaL);
      return T.canvas();
    });
  }
  // o chão da foto (o chão da fase 1; seco: claro e rachado)
  function chaoFoto(cult, seco, w, h) {
    return guarda('cf|' + cult + (seco ? 1 : 0) + w + 'x' + h, () => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d'), tl = La().chao(cult);
      for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) g.drawImage(tl, x, y);
      if (seco) {
        const im = g.getImageData(0, 0, w, h), D = im.data;
        for (let i = 0; i < D.length; i += 4) { const l = (D[i] + D[i + 1] + D[i + 2]) / 3; D[i] = 150 + l * 0.42; D[i + 1] = 120 + l * 0.38; D[i + 2] = 80 + l * 0.3; }
        g.putImageData(im, 0, 0);
        // rachaduras de 1 px, em zigue-zague, formando lajotas
        g.fillStyle = RAMPA.racha;
        for (let i = 0; i < 14; i++) { let x = rnd(i * 3.1) * w, y = rnd(i * 4.7 + 2) * h; for (let s = 0; s < 22; s++) { g.fillRect(Math.round(x), Math.round(y), 1, 1); x += rnd(i * 9 + s) < 0.5 ? 1 : 0; y += rnd(i * 13 + s * 2) < 0.6 ? 1 : -0; if (rnd(i + s * 7) < 0.3) x -= 1; } }
      }
      return c;
    });
  }
  const PRAGA = { soja: 'lagarta_soja', milho: 'lagarta_cartucho', caupi: 'vaquinha' };
  // a foto: w × h px (sugestão 112 × 80), as plantas da fase 1 (40 px), o sintoma e a moldura da câmera
  function foto(g, x0, y0, w, h, cult, tipo, o) {
    o = o || {};
    const t = o.t || 0, v = (o.var | 0) % 4, seca = tipo === 'seca';
    g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
    g.drawImage(chaoFoto(cult, seca, w, h), x0, y0);
    if (tipo === 'alarme' && o.var !== 'sombra') {
      // terra exposta: um trecho sem planta (falha de plantio), com 2 pedrinhas
      const P = La().obstaculo('pedra'); g.drawImage(P, x0 + w * 0.42 - 16, y0 + h * 0.45 - 16);
    }
    // 2 fileiras de 3 plantas (40 px cada), balançando de leve
    const pos = [];
    for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) pos.push([x0 + 18 + i * (w - 36) / 2 + (j ? 8 : 0), y0 + 18 + j * (h - 32), i + j * 3]);
    pos.forEach(([px, py, n]) => {
      if (tipo === 'alarme' && o.var !== 'sombra' && n === 1) return;     // a falha
      let cv = La().planta(cult, seca ? 1 : 2, (n + v) % 4, false), ch = cult + (seca ? 1 : 2) + ((n + v) % 4);
      if (tipo === 'praga') cv = roida(cv, ch);
      else if (tipo === 'nutriente') cv = tingido(cv, '#e8d860', 0.62, ch);
      else if (seca) cv = tingido(cv, '#a8a878', 0.58, ch);
      const bal = Math.round(Math.sin(t * (seca ? 0.8 : 1.6) + n) * (seca ? 0 : 1));
      g.drawImage(cv, Math.round(px - 20 + bal), Math.round(py - 20 + (seca ? 2 : 0)));
    });
    if (tipo === 'daninha') { [[0.5, 0.5, 0], [0.86, 0.22, 1]].forEach(([fx, fy, k]) => { const c = daninhaGrande(cult, k + v); g.globalAlpha = 0.3; g.fillStyle = '#000'; g.drawImage(c, Math.round(x0 + fx * w - 18), Math.round(y0 + fy * h - 17)); g.globalAlpha = 1; g.drawImage(c, Math.round(x0 + fx * w - 20), Math.round(y0 + fy * h - 20)); }); }
    if (tipo === 'praga') {
      // 3 bichos da praga principal andando devagar pelas folhas
      for (let i = 0; i < 3; i++) { const q = (t * 0.05 + i * 0.33) % 1, bx = x0 + 10 + ((q + i * 0.21) % 1) * (w - 20), by = y0 + 14 + ((i * 0.37 + 0.2) % 1) * (h - 28); I().desenha(g, PRAGA[cult], { estado: 'anda', f: Math.floor(t * 8 + i * 2), dir: (i * 5) % 16, nivel: 0 }, bx, by); }
    }
    if (tipo === 'alarme' && o.var === 'sombra') {
      // a sombra de uma árvore fora da foto: escurece metade, borda em dither
      g.fillStyle = 'rgba(10,20,40,0.34)';
      for (let y = 0; y < h; y++) { const lim = Math.round(w * 0.55 + Math.sin(y * 0.18) * 6); g.fillRect(x0 + lim, y0 + y, w - lim, 1); if ((y & 1) === 0) g.fillRect(x0 + lim - 2, y0 + y, 1, 1); }
    }
    if (o.nivel != null && o.nivel >= 0) careta(g, Math.round(x0 + w * 0.5), Math.round(y0 + h * 0.35), o.nivel, Math.floor(t * 8));
    g.restore();
    // a moldura da câmera: cantos brancos, a mira no meio e o ponto de gravação piscando
    const c1 = '#ffffff', c0 = 'rgba(20,12,24,0.75)';
    const canto = (x, y, sx, sy) => { g.fillStyle = c0; g.fillRect(x + (sx > 0 ? 1 : -6), y + (sy > 0 ? 1 : 0), 6, 1); g.fillRect(x + (sx > 0 ? 1 : 0), y + (sy > 0 ? 1 : -6), 1, 6); g.fillStyle = c1; g.fillRect(x + (sx > 0 ? 0 : -6), y, 7, 1); g.fillRect(x, y + (sy > 0 ? 0 : -6), 1, 7); };
    canto(x0 + 3, y0 + 3, 1, 1); canto(x0 + w - 4, y0 + 3, -1, 1); canto(x0 + 3, y0 + h - 4, 1, -1); canto(x0 + w - 4, y0 + h - 4, -1, -1);
    const mx = Math.round(x0 + w / 2), my = Math.round(y0 + h / 2);
    g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(mx - 4, my, 3, 1); g.fillRect(mx + 2, my, 3, 1); g.fillRect(mx, my - 4, 1, 3); g.fillRect(mx, my + 2, 1, 3);
    if ((t % 1) < 0.6) { g.fillStyle = '#ff3b4a'; g.fillRect(x0 + w - 10, y0 + 7, 3, 3); g.fillStyle = '#ffb0b6'; g.fillRect(x0 + w - 10, y0 + 7, 1, 1); }
  }

  /* ================================================================ a CARETA da planta */
  // um rostinho pequeno numa folha: 0 tranquila · 1 desconfiada · 2 assustada (olhos arregalados) · 3 pânico (suor, boca tremendo)
  function careta(g, x, y, nivel, f) {
    const k = '#1b1422', w = '#ffffff', p = (a, b, c) => { g.fillStyle = c; g.fillRect(x + a, y + b, 1, 1); };
    const blush = '#ff8f9a';
    // um pedaço de folha lisa e clara atrás do rosto (para ler em cima de qualquer textura)
    for (let b = -3; b <= 6; b++) { const m = Math.round(Math.sqrt(Math.max(0, 1 - Math.pow((b - 1.5) / 5.2, 2))) * 7); for (let a = -m; a <= m; a++) p(a, b, Math.abs(a) === m || b === -3 || b === 6 ? '#3c8a45' : b < 0 ? '#9ad65e' : '#7cc04e'); }
    if (nivel <= 0) { p(-3, 0, k); p(-2, -1, k); p(-4, -1, k); p(3, 0, k); p(2, -1, k); p(4, -1, k); p(-1, 2, k); p(0, 3, k); p(1, 2, k); p(-5, 2, blush); p(5, 2, blush); return; }
    if (nivel === 1) { // olhos de lado, boca reta
      p(-3, 0, w); p(-2, 0, k); p(3, 0, w); p(4, 0, k); p(-4, -2, k); p(-3, -2, k); p(3, -1, k); p(4, -2, k); p(-1, 3, k); p(0, 3, k); p(1, 3, k); return;
    }
    // olhos arregalados (3 × 3 brancos com a pupila pequena)
    for (const s of [-1, 1]) { const ox = s * 3; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) p(ox + a, b, w); p(ox, 0, k); p(ox - 2, 0, k); p(ox + 2, 0, k); p(ox, -2, k); p(ox, 2, k); }
    if (nivel === 2) { for (let b = 3; b <= 5; b++) { p(-1, b, k); p(1, b, k); } p(0, 3, k); p(0, 5, k); p(0, 4, '#6b2430'); return; }
    // pânico: boca em zigue-zague tremendo e a gota de suor
    const tr = f & 1;
    for (let a = -3; a <= 3; a++) p(a, 4 + ((a + tr) & 1), k);
    p(6, -3, '#9fd8ff'); p(6, -2, '#9fd8ff'); p(7, -2, '#5aa8e8'); p(6, -1, '#5aa8e8');
  }

  Dr.Manchas = { campo, vigor, dentro, foto, careta, ladrilhoDoente, TIPOS: ['praga', 'daninha', 'seca', 'nutriente', 'alarme'], RAMPA, solta: () => GUARDA.clear() };
})();
