/* Trivento Experience — DRONE DE PRECISÃO · a LAVOURA vista do drone e o MAPA DE SAÚDE (DL.Drone.Campo).

   A lavoura aqui é a mesma da fase 1 (as paletas de Agro.CORES_LAVOURA: soja manhã fresca, milho tarde dourada, caupi do
   sertão), só que vista de bem mais alto: cada planta tem 3 a 6 px e as fileiras correm na vertical, a cada 8 px.

     Campo.ladrilho(cult, est, v)     canvas 32 × 32 que se repete (est 0 muda · 1 crescendo · 2 fechada; v 0..1 variante)
     Campo.lavoura(cult, est, w, h)   a lavoura inteira num canvas (as variantes misturadas, sem repetição visível)

   O MAPA DE SAÚDE (estilo NDVI, moodboard D2): 7 classes em degraus, do pior (0) ao melhor (6), mais a classe 7 (daninha,
   "verde demais"). A lavoura vira uma grade de células de 4 px; a altura do voo decide o tamanho da célula que aparece:
   BAIXA 4 px (o formato da mancha), MÉDIA 8 px, ALTA 16 px (só a cor).
     const m = Campo.mapa(w, h, vigor)   vigor(x, y) → 0..1 (ou 'daninha'); calcula as 3 resoluções uma vez
     m.canvas(res)                       o mapa pronto (res 4 | 8 | 16), com dither de xadrez nas bordas e as fileiras
     m.classe(x, y, res)                 a classe numa posição
   Campo.CLASSES, Campo.DANINHA, Campo.VEU (a película do que ainda não foi mapeado) */
(function () {
  'use strict';
  const DL = window.DL, Dr = (DL.Drone = DL.Drone || {}), Tinta = DL.Vet.Tinta, F = Tinta.F;
  const L = () => (DL.Agro && DL.Agro.CORES_LAVOURA) || null;

  const GUARDA = new Map();
  function guarda(k, fazer) { let c = GUARDA.get(k); if (!c) { c = fazer(); if (GUARDA.size > 120) GUARDA.delete(GUARDA.keys().next().value); GUARDA.set(k, c); } return c; }
  const rnd = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  /* ================================================================ a LAVOURA de cima */
  const FILEIRA = 8;              // px entre as fileiras (verticais)
  // uma planta pequena de cada cultura, centrada em (x, y), num tamanho s (0..1)
  function plantinha(T, cult, x, y, s, C, sem) {
    if (cult === 'milho') {
      // estrela de 4 ou 5 folhas compridas e finas
      // estrela de 4 folhas compridas, mais ou menos em X (as folhas do milho saem para os 2 lados da fileira)
      const r = 1.2 + s * 3, a0 = 0.5 + (rnd(sem) - 0.5) * 0.5;
      for (let i = 0; i < 4; i++) {
        const a = a0 + i * (Math.PI / 2) + (rnd(sem + i) - 0.5) * 0.3, rr = r * (0.8 + rnd(sem + i * 3) * 0.3);
        T.forma(F.tubo(x, y, x + Math.cos(a) * rr, y + Math.sin(a) * rr, 0.8 + s * 0.2, 0.45), [x - rr - 2, y - rr - 2, x + rr + 2, y + rr + 2], C.folha, { R: 1 });
      }
      T.el(x, y, 0.8 + s * 0.5, 0.8 + s * 0.5, C.folha, { R: 1 });
    } else if (cult === 'soja') {
      // 3 folíolos redondos que se juntam numa moita
      const r = 0.9 + s * 1.5, a0 = rnd(sem) * 6.28, d = 0.6 + s * 1.3;
      T.forma(F.une(0.9, F.el(x + Math.cos(a0) * d, y + Math.sin(a0) * d, r, r * 0.9), F.el(x + Math.cos(a0 + 2.1) * d, y + Math.sin(a0 + 2.1) * d, r, r * 0.9), F.el(x + Math.cos(a0 + 4.2) * d, y + Math.sin(a0 + 4.2) * d, r, r * 0.9)),
        [x - 5, y - 5, x + 5, y + 5], C.folha, { R: 2.4 });
    } else {
      // caupi: folhas maiores e pontudas, a moita espalhada e baixa
      const r = 1 + s * 2.1, a0 = rnd(sem) * 6.28;
      T.forma(F.une(1.1, F.el(x, y, r, r * 0.8, a0), F.el(x + Math.cos(a0) * r, y + Math.sin(a0) * r, r * 0.8, r * 0.5, a0), F.el(x - Math.cos(a0 + 1) * r, y - Math.sin(a0 + 1) * r, r * 0.75, r * 0.5, a0 + 1)),
        [x - 6, y - 6, x + 6, y + 6], C.folha, { R: 2.6 });
    }
  }
  // o ladrilho: desenhado num quadro 3 × 3 vezes maior e recortado no meio, para as plantas e o contorno emendarem sem costura
  function ladrilho(cult, est, v) {
    est = Math.max(0, Math.min(2, est | 0)); v = (v | 0) & 1;
    return guarda('l|' + cult + est + v, () => {
      const C = L()[cult], T = new Tinta(96, 96), S = [0.12, 0.55, 1][est], passo = (cult === 'milho' ? [5.33, 6.4, 6.4] : cult === 'caupi' ? [4, 5.33, 4] : [4, 4, 3.4])[est];
      // o chão: 3 tons em xadrez irregular, sem pixel solto
      for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) {
        const xx = x & 31, yy = y & 31, r = rnd(xx * 31 + yy * 57 + cult.length * 7 + v * 3);
        T.ponto(x, y, r < 0.16 ? C.chao[0] : r > 0.88 ? C.chao[2] : C.chao[1]);
      }
      if (cult === 'soja') for (let i = 0; i < 6; i++) { const x0 = Math.floor(rnd(i * 7 + 3 + v) * 30), y0 = Math.floor(rnd(i * 13 + 1 + v) * 30); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) for (let kk = 0; kk < 3; kk++) T.ponto(a * 32 + (x0 + kk) % 32, b * 32 + y0, C.palha[i % 3]); }
      // as fileiras: plantas a cada 'passo' px ao longo da fileira, com um tremidinho
      const P2 = new Tinta(96, 96);
      for (let fx = FILEIRA / 2; fx < 96; fx += FILEIRA) {
        let n = 0;
        for (let fy = 1; fy < 96; fy += passo, n++) {
          const sem = Math.floor(fx * 13 + (fy % 32) * 7 + v * 5), jx = (rnd(sem) - 0.5) * 1.2, jy = (rnd(sem + 9) - 0.5) * 1.6;
          const s = S * (0.82 + rnd(sem + 4) * 0.3);
          plantinha(P2, cult, fx + jx, fy + jy, s, C, sem);
        }
      }
      P2.contorno(C.linha);
      // a planta por cima do chão
      for (let i = 0; i < P2.px.length; i++) if (P2.px[i]) T.px[i] = P2.px[i];
      // flores miúdas na fechada (soja roxa, caupi lilás), 1 px exato
      if (est === 2 && cult !== 'milho') for (let i = 0; i < 10; i++) { const x = 32 + Math.floor(rnd(i * 5 + v) * 32), y = 32 + Math.floor(rnd(i * 9 + 2 + v) * 32); if (P2.px[y * 96 + x] && P2.px[y * 96 + x] !== Tinta.cor(C.linha)) T.ponto(x, y, C.flor[2]); }
      // recorta o meio
      const c = document.createElement('canvas'); c.width = c.height = 32;
      c.getContext('2d').drawImage(T.canvas(), 32, 32, 32, 32, 0, 0, 32, 32);
      return c;
    });
  }
  function lavoura(cult, est, w, h) {
    return guarda('lv|' + cult + est + w + 'x' + h, () => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d');
      for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) g.drawImage(ladrilho(cult, est, rnd(x * 3 + y * 7) < 0.5 ? 0 : 1), x, y);
      return c;
    });
  }

  /* ================================================================ o MAPA DE SAÚDE */
  // do pior (0) ao melhor (6); o vermelho é tijolo, nunca o rosa da marca
  const CLASSES = ['#8e2433', '#c8432f', '#ec7a2c', '#f4c542', '#b9d24a', '#6fb143', '#2f7d3a'];
  const DANINHA = ['#1f5e3a', '#3f8f4a'];
  const FILEIRA_ESC = 0.84;        // a fileira aparece no mapa: 1 px mais escuro
  const VEU = { cor: '#24304e', alfa: 0.35 };
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const RGB = CLASSES.map(hex), RGB_D = DANINHA.map(hex);

  function mapa(w, h, vigor) {
    const CW = Math.ceil(w / 4), CH = Math.ceil(h / 4);
    // o vigor de cada célula de 4 px (média de 4 amostras), suavizado uma vez para não pular 2 classes de uma vez
    const v0 = new Float32Array(CW * CH), dan = new Uint8Array(CW * CH);
    for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) {
      let s = 0, d = 0;
      for (const [a, b] of [[1, 1], [3, 1], [1, 3], [3, 3]]) { const r = vigor(i * 4 + a, j * 4 + b); if (r === 'daninha') { d++; s += 0.9; } else s += r; }
      v0[j * CW + i] = s / 4; dan[j * CW + i] = d >= 2 ? 1 : 0;
    }
    const v = new Float32Array(CW * CH);
    for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) {
      let s = 0, n = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= CW || y >= CH) continue; const k = a === 0 && b === 0 ? 4 : 1; s += v0[y * CW + x] * k; n += k; }
      v[j * CW + i] = s / n;
    }
    const cls = (val) => Math.max(0, Math.min(6, Math.floor(val * 7)));
    // a classe numa resolução: a média do bloco (res 4 = a própria célula)
    const grade = {};
    for (const res of [4, 8, 16]) {
      const n = res / 4, GW = Math.ceil(CW / n), GH = Math.ceil(CH / n), g = new Uint8Array(GW * GH);
      for (let J = 0; J < GH; J++) for (let I = 0; I < GW; I++) {
        let s = 0, c = 0, d = 0;
        for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const x = I * n + a, y = J * n + b; if (x >= CW || y >= CH) continue; s += v[y * CW + x]; d += dan[y * CW + x]; c++; }
        g[J * GW + I] = d * 2 >= c ? 7 : cls(s / c);
      }
      grade[res] = { GW, GH, g };
    }
    const telas = {};
    function canvas(res) {
      if (telas[res]) return telas[res];
      const { GW, GH, g } = grade[res], c = document.createElement('canvas'); c.width = w; c.height = h;
      const ctx = c.getContext('2d'), im = ctx.createImageData(w, h), D = im.data;
      const at = (I, J) => (I < 0 || J < 0 || I >= GW || J >= GH ? -1 : g[J * GW + I]);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const I = Math.floor(x / res), J = Math.floor(y / res), k = at(I, J);
        let rgb;
        if (k === 7) rgb = RGB_D[((x >> 1) + (y >> 1)) % 3 === 0 ? 1 : 0];          // a daninha: verde-escuro com pontilhado
        else {
          rgb = RGB[k];
          // a borda: o xadrez com a classe vizinha (só na faixa de 2 px junto da divisa, e só entre classes vizinhas)
          const lx = x - I * res, ly = y - J * res, borda = Math.max(1, res >> 2);
          let viz = -1;
          if (lx < borda) viz = at(I - 1, J); else if (lx >= res - borda) viz = at(I + 1, J);
          if (viz < 0 || viz === 7 || viz === k) { viz = -1; if (ly < borda) viz = at(I, J - 1); else if (ly >= res - borda) viz = at(I, J + 1); }
          if (viz >= 0 && viz !== 7 && viz !== k && (x + y) & 1) rgb = RGB[k + Math.sign(viz - k)];
        }
        // as fileiras (verticais, a cada 8 px): aparecem na resolução fina, somem na grossa
        const esc = res === 4 && x % FILEIRA === 0 ? FILEIRA_ESC : res === 8 && x % FILEIRA === 0 && y % 2 === 0 ? 0.9 : 1;
        const o = (y * w + x) * 4;
        D[o] = rgb[0] * esc; D[o + 1] = rgb[1] * esc; D[o + 2] = rgb[2] * esc; D[o + 3] = 255;
      }
      ctx.putImageData(im, 0, 0);
      telas[res] = c;
      return c;
    }
    function classe(x, y, res) { const { GW, GH, g } = grade[res || 4], I = Math.floor(x / (res || 4)), J = Math.floor(y / (res || 4)); return I < 0 || J < 0 || I >= GW || J >= GH ? -1 : g[J * GW + I]; }
    return { w, h, canvas, classe, vigor: v, CW, CH };
  }
  // a cor de uma classe (para partículas e brilhos)
  const corClasse = (k) => (k === 7 ? DANINHA[1] : CLASSES[Math.max(0, Math.min(6, k))]);

  Dr.Campo = { ladrilho, lavoura, mapa, plantinha, corClasse, CLASSES, DANINHA, VEU, FILEIRA, solta: () => GUARDA.clear() };
})();
