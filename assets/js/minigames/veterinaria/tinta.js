/* Trivento Experience — VETERINÁRIA · a TINTA: o pincel de volumes em pixel art (DL.Vet.Tinta).

   Os cachorros são gordinhos: formas redondas que se fundem. Em vez de retângulos, cada parte é uma FORMA (elipse,
   tubo, união macia de várias) pintada pixel a pixel, sem suavizar, com luz de cima-esquerda em 4 tons fixos
   (sombra → base → luz → brilho). O resultado é pixel art nítida que pode esticar, girar e amassar sem borrar.

     const T = new Tinta(w, h)
     T.em(x, y, giro, sx, sy, fn)        desenha fn() com outra origem/escala (empilha)
     T.forma(sdf, caixa, rampa, o)       pinta; o: { R (volume), linha (cor da borda de dentro), id, so, tinge, chapa, alfa }
        id / so    marca os pixels / só pinta onde a marca é essa (manchas que não saem da cabeça)
        tinge      troca a rampa mantendo a sombra que já existe (manchas, pele tosada)
     T.contorno(cor)                     1 px em volta de tudo
     T.canvas()                          o canvas pronto (reaproveitado)
   As formas (distância com sinal, negativa dentro): F.el, F.tubo, F.une, F.corta, F.tufos; F.malha acelera as
   grandes. Não usa DOM até canvas(). */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {}), Vet = (DL.Vet = DL.Vet || {});

  /* ================================================================ as formas */
  const F = {
    el(cx, cy, rx, ry, giro) {
      const c = Math.cos(giro || 0), s = Math.sin(giro || 0);
      return (x, y) => {
        const dx = x - cx, dy = y - cy, a = (dx * c + dy * s) / rx, b = (-dx * s + dy * c) / ry, k0 = Math.hypot(a, b);
        if (k0 < 1e-4) return -Math.min(rx, ry);
        return (k0 * (k0 - 1)) / Math.hypot(a / rx, b / ry);
      };
    },
    // tubo de raio ra → rb entre dois pontos
    tubo(ax, ay, bx, by, ra, rb) {
      const ux = bx - ax, uy = by - ay, l2 = ux * ux + uy * uy || 1;
      if (rb == null) rb = ra;
      return (x, y) => { let t = ((x - ax) * ux + (y - ay) * uy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(x - ax - ux * t, y - ay - uy * t) - (ra + (rb - ra) * t); };
    },
    // vários tubos seguidos (rabo, orelha, fio)
    fio(pts, ra, rb) {
      const n = pts.length - 1, L = [];
      for (let i = 0; i < n; i++) L.push(F.tubo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], ra + (rb - ra) * (i / n), ra + (rb - ra) * ((i + 1) / n)));
      return (x, y) => { let m = 1e9; for (const f of L) { const d = f(x, y); if (d < m) m = d; } return m; };
    },
    // união macia: as formas se fundem como massinha (k = quanto)
    une(k, ...L) {
      return (x, y) => {
        let d = L[0](x, y);
        for (let i = 1; i < L.length; i++) { const e = L[i](x, y), h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - (h * h * k) / 4; }
        return d;
      };
    },
    // forma grande e lisa: a distância é calculada numa malha de N em N (só onde precisa) e interpolada no meio
    malha(f, cx, N) {
      const x0 = cx[0] - 2, y0 = cx[1] - 2, w = Math.ceil((cx[2] + 2 - x0) / N) + 3, h = Math.ceil((cx[3] + 2 - y0) / N) + 3, M = new Float32Array(w * h).fill(1e9);
      const v = (i, j) => { const k = j * w + i; let d = M[k]; if (d === M0) d = M[k] = f(x0 + i * N, y0 + j * N); return d; }, M0 = M[0];
      return (x, y) => {
        const a = (x - x0) / N, b = (y - y0) / N, i = Math.floor(a), j = Math.floor(b);
        if (i < 0 || j < 0 || i >= w - 1 || j >= h - 1) return f(x, y);
        const u = a - i, q = b - j; return (v(i, j) * (1 - u) + v(i + 1, j) * u) * (1 - q) + (v(i, j + 1) * (1 - u) + v(i + 1, j + 1) * u) * q;
      };
    },
    corta: (a, b) => (x, y) => Math.max(a(x, y), -b(x, y)),
    cruza: (a, b) => (x, y) => Math.max(a(x, y), b(x, y)),
    // pelo fofo: a borda fica com tufos (n por volta, amp em px) em torno de (cx, cy)
    // (a luz usa a forma lisa, sem os tufos: senão o pelo fica todo riscado)
    tufos(a, cx, cy, n, amp) {
      const f = (x, y) => { const g = Math.atan2(y - cy, x - cx) * n / (Math.PI * 2), q = g - Math.floor(g); return a(x, y) - amp * (1 - q) * (q < 0.15 ? q / 0.15 : 1); };
      f.liso = a; return f;
    },
  };

  /* ================================================================ as cores */
  const CORES = new Map();
  function cor(h) {
    let v = CORES.get(h);
    if (v == null) { const n = parseInt(h.slice(1), 16); v = ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; CORES.set(h, v); }
    return v;
  }
  function mistura(a, b, k) {
    const f = (s) => Math.round(((a >>> s) & 255) * (1 - k) + ((b >>> s) & 255) * k);
    return ((255 << 24) | (f(16) << 16) | (f(8) << 8) | f(0)) >>> 0;
  }
  // a luz: de cima e da esquerda
  const LX = -0.42, LY = -0.68, LZ = 0.6;

  const GUARDA = new Map();
  class Tinta {
    constructor(w, h) {
      this.w = w; this.h = h; this.px = new Uint32Array(w * h); this.tom = new Uint8Array(w * h); this.ids = new Uint8Array(w * h);
      this.m = [1, 0, 0, 1, 0, 0]; this._c = null; this._im = null;
    }
    limpa() { this.px.fill(0); this.tom.fill(0); this.ids.fill(0); this.m = [1, 0, 0, 1, 0, 0]; return this; }
    em(x, y, giro, sx, sy, fn) {
      const o = this.m, [a, b, c, d, e, f] = o, co = Math.cos(giro || 0), si = Math.sin(giro || 0);
      if (sx == null) sx = 1; if (sy == null) sy = sx;
      const A = co * sx, B = si * sx, C = -si * sy, D = co * sy;
      this.m = [a * A + c * B, b * A + d * B, a * C + c * D, b * C + d * D, a * x + c * y + e, b * x + d * y + f];
      fn(this); this.m = o;
    }
    forma(sdf, caixa, rampa, o) {
      o = o || {};
      const [a, b, c, d, e, f] = this.m, det = a * d - b * c;
      if (Math.abs(det) < 1e-6) return;
      const w = this.w, h = this.h, esc = Math.sqrt(Math.abs(det)), Rv = o.R || 12;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const [qx, qy] of [[caixa[0], caixa[1]], [caixa[2], caixa[1]], [caixa[0], caixa[3]], [caixa[2], caixa[3]]]) {
        const X = a * qx + c * qy + e, Y = b * qx + d * qy + f;
        x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y);
      }
      x0 = Math.max(0, Math.floor(x0) - 1); y0 = Math.max(0, Math.floor(y0) - 1); x1 = Math.min(w - 1, Math.ceil(x1) + 1); y1 = Math.min(h - 1, Math.ceil(y1) + 1);
      const chapa = typeof rampa === 'string', R = chapa ? null : rampa.map(cor), C = chapa ? cor(rampa) : 0, linha = o.linha ? cor(o.linha) : 0, ga = o.luz || 0, liso = sdf.liso || sdf;
      const so = o.so || 0, soL = Array.isArray(so) ? so : null, px = this.px, ids = this.ids, tom = this.tom;
      const A = d / det, B = -c / det, C2 = -b / det, D = a / det, fundo = Rv * esc, q = 0.6, N = 8, longe = N * 0.75 + 4;
      // em blocos de 8 × 8: se o centro do bloco está longe da forma, o bloco inteiro é pulado
      for (let by = y0; by <= y1; by += N) for (let bx = x0; bx <= x1; bx += N) {
        const ux0 = bx + N / 2 - e, uy0 = by + N / 2 - f;
        if (sdf(A * ux0 + B * uy0, C2 * ux0 + D * uy0) * esc > longe) continue;
        const ey = Math.min(y1, by + N - 1), ex = Math.min(x1, bx + N - 1);
        for (let Y = by; Y <= ey; Y++) for (let X = bx; X <= ex; X++) {
          const i = Y * w + X;
          if (so && (soL ? !soL.includes(ids[i]) : ids[i] !== so)) continue;
          const ux = X + 0.5 - e, uy = Y + 0.5 - f, x = A * ux + B * uy, y = C2 * ux + D * uy, s = sdf(x, y) * esc;
          if (s >= 0) continue;
          let v, tn = 1;
          if (o.tinge) { tn = tom[i]; v = R[tn]; }
          else if (chapa) v = C;
          else {
            // a normal: a inclinação perto da borda vira volume
            const prof = liso !== sdf ? -liso(x, y) * esc + 1 : -s;
            let l = LZ + ga;
            if (prof < fundo) {
              const gx = liso(x + q, y) - liso(x - q, y), gy = liso(x, y + q) - liso(x, y - q);
              let nx = A * gx + C2 * gy, ny = B * gx + D * gy; const nn = Math.hypot(nx, ny) || 1, incl = 1 - (prof > 0 ? prof / fundo : 0);
              l = (nx / nn) * incl * LX + (ny / nn) * incl * LY + Math.sqrt(Math.max(0, 1 - incl * incl)) * LZ + ga;
            }
            tn = l < 0.1 ? 0 : l < 0.62 ? 1 : l < 0.9 ? 2 : 3;
            v = R[tn];
            if (linha && s > -1.05) v = l > 0.5 ? R[0] : linha;
          }
          if (o.alfa != null && o.alfa < 1) { if (!px[i]) { if (o.alfa < 0.5) continue; } else v = mistura(px[i], v, o.alfa); }
          px[i] = v >>> 0;
          if (!o.tinge) tom[i] = tn;
          if (o.id) ids[i] = o.id;
        }
      }
    }
    // PEDAÇO GUARDADO: desenha fn uma vez (com a transformação atual) e depois só carimba os pixels. com contorno próprio
    guardado(chave, fn, contorno) {
      const m = this.m, ch = chave + '|' + this.w + 'x' + this.h + '|' + m.map((v) => Math.round(v * 200)).join(',');
      let p = GUARDA.get(ch);
      if (!p) {
        const T = new Tinta(this.w, this.h); T.m = m; fn(T); if (contorno) T.contorno(contorno);
        const q = T.px; let n = 0; for (let i = 0; i < q.length; i++) if (q[i]) n++;
        p = { i: new Uint32Array(n), px: new Uint32Array(n), tom: new Uint8Array(n), ids: new Uint8Array(n) };
        for (let i = 0, k = 0; k < n; i++) if (q[i]) { p.i[k] = i; p.px[k] = q[i]; p.tom[k] = T.tom[i]; p.ids[k++] = T.ids[i]; }
        if (GUARDA.size > 220) GUARDA.delete(GUARDA.keys().next().value);
        GUARDA.set(ch, p);
      }
      for (let k = 0; k < p.i.length; k++) { const i = p.i[k]; this.px[i] = p.px[k]; this.tom[i] = p.tom[k]; this.ids[i] = p.ids[k]; }
    }
    // atalhos
    el(cx, cy, rx, ry, rampa, o) { const g = o && o.giro, r = Math.max(rx, ry) + 2; this.forma(F.el(cx, cy, rx, ry, g), g ? [cx - r, cy - r, cx + r, cy + r] : [cx - rx - 1, cy - ry - 1, cx + rx + 1, cy + ry + 1], rampa, o); }
    traco(pts, esp, c, o) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const r = esp / 2 + 1;
      for (const [x, y] of pts) { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); }
      this.forma(F.fio(pts, esp / 2, esp / 2), [x0, y0, x1, y1], c, o);
    }
    ponto(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = cor(c); }
    // onde (x, y) do desenho cai na tela
    onde(x, y) { const [a, b, c, d, e, f] = this.m; return [a * x + c * y + e, b * x + d * y + f]; }
    contorno(c) {
      const { w, h, px } = this, v = cor(c), q = px.slice();
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (q[i]) continue;
        if ((x > 0 && q[i - 1]) || (x < w - 1 && q[i + 1]) || (y > 0 && q[i - w]) || (y < h - 1 && q[i + w])) px[i] = v;
      }
    }
    // o canvas de um desenho que não muda mais (só envia os pixels uma vez)
    pronto() { if (!this._pronto) { this.canvas(); this._pronto = true; } return this._c; }
    canvas() {
      if (!this._c) { this._c = document.createElement('canvas'); this._c.width = this.w; this._c.height = this.h; this._g = this._c.getContext('2d'); this._im = this._g.createImageData(this.w, this.h); this._v = new Uint32Array(this._im.data.buffer); }
      this._v.set(this.px); this._g.putImageData(this._im, 0, 0);
      return this._c;
    }
  }
  Tinta.solta = () => GUARDA.clear();   // (ao sair do minigame)
  Tinta.F = F; Tinta.cor = cor;
  Vet.Tinta = Tinta;
})();
