/* Trivento Experience — Streetball 2.5D (HD-2D): cenário 3D em perspectiva desenhado no Canvas 2D,
   com os sprites pixel art em pé (billboards) virados para a câmera.
   Coordenadas = MUNDO da Praça Jovem em px: x leste, y sul, z altura (para cima). T = 16.
   Uso por quadro: cena.comecar(dt); ...primitivas...; cena.terminar().
   Contrato completo na nota "streetball-3d-divisao". Sem rede, sem DOM além do canvas recebido. */
(function () {
  'use strict';

  const root = typeof window !== 'undefined' ? window : globalThis;
  const DL = (root.DL = root.DL || {});
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const NEAR = 4;
  const CAM_PADRAO = { alvo: [104, 104, 0], dist: 170, pitch: 0.62, yaw: 0, fov: 0.95 };

  function copiaCam(c) {
    return { alvo: [c.alvo[0], c.alvo[1], c.alvo[2] || 0], dist: c.dist, pitch: c.pitch, yaw: c.yaw, fov: c.fov };
  }
  const suave = (t) => t * t * (3 - 2 * t);

  /* Base da câmera: f = para onde olha, r = direita, u = para cima; olho = alvo - f*dist */
  function base(cam) {
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    const f = [sy * cp, -cy * cp, -sp];
    const r = [cy, sy, 0];
    const u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
    const olho = [cam.alvo[0] - f[0] * cam.dist, cam.alvo[1] - f[1] * cam.dist, (cam.alvo[2] || 0) - f[2] * cam.dist];
    return { f, r, u, olho };
  }

  // silhueta de uma imagem numa cor (para o contorno cartoon dos sprites), guardada por imagem
  const silhuetas = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  function silhueta(img, cor) {
    let m = silhuetas && silhuetas.get(img);
    if (m && m[cor]) return m[cor];
    if (typeof document === 'undefined' || !document.createElement) return img;
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d');
    if (!g) return img;
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = cor; g.fillRect(0, 0, c.width, c.height);
    if (!m) { m = {}; if (silhuetas) silhuetas.set(img, m); }
    m[cor] = c;
    return c;
  }

  function criar(canvas) {
    const g = canvas && canvas.getContext ? canvas.getContext('2d') : null;
    if (g) g.imageSmoothingEnabled = false;
    const cena = {
      canvas, g,
      camera: copiaCam(CAM_PADRAO),
      t: 0,
      _trans: null,
      _b: null, _focal: 1,
      _chao: [], _luzes: [], _obj: [], _hud: [],
    };

    /* ---------------- câmera ---------------- */
    cena.transicao = function (destino, segundos) {
      const de = copiaCam(cena.camera);
      const para = copiaCam(Object.assign({}, de, destino, { alvo: destino.alvo || de.alvo }));
      // yaw pelo caminho mais curto
      while (para.yaw - de.yaw > Math.PI) para.yaw -= Math.PI * 2;
      while (para.yaw - de.yaw < -Math.PI) para.yaw += Math.PI * 2;
      if (!(segundos > 0)) { cena.camera = para; cena._trans = null; return; }
      cena._trans = { de, para, t: 0, dur: segundos };
    };
    cena.emTransicao = () => !!cena._trans;
    /* segue um alvo sem quebrar a transição: durante a transição muda só o destino */
    cena.seguir = function (alvo, k) {
      if (cena._trans) { cena._trans.para.alvo = alvo.slice(); return; }
      const a = cena.camera.alvo;
      a[0] = lerp(a[0], alvo[0], k); a[1] = lerp(a[1], alvo[1], k); a[2] = lerp(a[2] || 0, alvo[2] || 0, k);
    };

    function atualizarCamera(dt) {
      const tr = cena._trans;
      if (tr) {
        tr.t = Math.min(tr.dur, tr.t + dt);
        const k = suave(tr.t / tr.dur);
        const c = cena.camera;
        for (let i = 0; i < 3; i++) c.alvo[i] = lerp(tr.de.alvo[i], tr.para.alvo[i], k);
        c.dist = lerp(tr.de.dist, tr.para.dist, k);
        c.pitch = lerp(tr.de.pitch, tr.para.pitch, k);
        c.yaw = lerp(tr.de.yaw, tr.para.yaw, k);
        c.fov = lerp(tr.de.fov, tr.para.fov, k);
        if (tr.t >= tr.dur) cena._trans = null;
      }
      cena._b = base(cena.camera);
      const h = canvas ? canvas.height : 360;
      cena._focal = (h / 2) / Math.tan(cena.camera.fov / 2);
    }

    /* ---------------- projeção ---------------- */
    function paraCamera(p) {
      const b = cena._b;
      const vx = p[0] - b.olho[0], vy = p[1] - b.olho[1], vz = (p[2] || 0) - b.olho[2];
      return [vx * b.r[0] + vy * b.r[1] + vz * b.r[2], vx * b.u[0] + vy * b.u[1] + vz * b.u[2], vx * b.f[0] + vy * b.f[1] + vz * b.f[2]];
    }
    function tela(c) {
      const w = canvas ? canvas.width : 640, h = canvas ? canvas.height : 360, k = cena._focal / c[2];
      return { sx: w / 2 + c[0] * k, sy: h / 2 - c[1] * k, k, d: c[2] };
    }
    cena.projetar = function (x, y, z) {
      if (!cena._b) atualizarCamera(0);
      const c = paraCamera([x, y, z || 0]);
      return c[2] < NEAR ? null : tela(c);
    };
    // recorta o polígono (espaço da câmera) no plano próximo e projeta
    function projetarPoligono(pts) {
      const cs = pts.map(paraCamera), out = [];
      for (let i = 0; i < cs.length; i++) {
        const a = cs[i], b = cs[(i + 1) % cs.length], ina = a[2] >= NEAR, inb = b[2] >= NEAR;
        if (ina) out.push(a);
        if (ina !== inb) {
          const t = (NEAR - a[2]) / (b[2] - a[2]);
          out.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t), NEAR]);
        }
      }
      if (out.length < 3) return null;
      let d = 0;
      for (const c of out) d += c[2];
      return { pts: out.map(tela), d: d / out.length };
    }

    /* ---------------- primitivas ---------------- */
    const estiloDe = (e) => (typeof e === 'string' ? { cor: e } : (e || { cor: '#888' }));

    function caminho(pts) {
      g.beginPath();
      g.moveTo(pts[0].sx, pts[0].sy);
      for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].sx, pts[i].sy);
      g.closePath();
    }
    function pintarPoligono(pp, est) {
      g.globalAlpha = est.alpha == null ? 1 : est.alpha;
      caminho(pp.pts);
      if (est.cor) { g.fillStyle = est.cor; g.fill(); }
      if (est.contorno) { g.strokeStyle = est.contorno; g.lineWidth = est.lw || 1; g.stroke(); }
      g.globalAlpha = 1;
    }

    // imagem num quadrilátero (p0 p1 p2 p3 = topo-esq, topo-dir, base-dir, base-esq) em grade de triângulos afins
    function recortaPertoUV(verts) {
      const out = [];
      for (let i = 0; i < verts.length; i++) {
        const a = verts[i], b = verts[(i + 1) % verts.length];
        const ina = a.c[2] >= NEAR, inb = b.c[2] >= NEAR;
        if (ina) out.push(a);
        if (ina !== inb) {
          const t = (NEAR - a.c[2]) / (b.c[2] - a.c[2]);
          out.push({
            c: [lerp(a.c[0], b.c[0], t), lerp(a.c[1], b.c[1], t), NEAR],
            u: lerp(a.u, b.u, t),
            v: lerp(a.v, b.v, t),
          });
        }
      }
      return out;
    }
    function pintarTextura(img, quad, alpha, div) {
      const n = div || 6;
      const iw = img.width, ih = img.height;
      g.globalAlpha = alpha == null ? 1 : alpha;
      const P = (u, v) => {
        const top = [lerp(quad[0][0], quad[1][0], u), lerp(quad[0][1], quad[1][1], u), lerp(quad[0][2] || 0, quad[1][2] || 0, u)];
        const bot = [lerp(quad[3][0], quad[2][0], u), lerp(quad[3][1], quad[2][1], u), lerp(quad[3][2] || 0, quad[2][2] || 0, u)];
        return [lerp(top[0], bot[0], v), lerp(top[1], bot[1], v), lerp(top[2], bot[2], v)];
      };
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const u0 = i / n, u1 = (i + 1) / n, v0 = j / n, v1 = (j + 1) / n;
          const verts = [
            { c: paraCamera(P(u0, v0)), u: u0, v: v0 },
            { c: paraCamera(P(u1, v0)), u: u1, v: v0 },
            { c: paraCamera(P(u1, v1)), u: u1, v: v1 },
            { c: paraCamera(P(u0, v1)), u: u0, v: v1 },
          ];
          if (verts.every((q) => q.c[2] < NEAR)) continue;
          const clip = verts.some((q) => q.c[2] < NEAR) ? recortaPertoUV(verts) : verts;
          if (clip.length < 3) continue;
          const s = clip.map((q) => tela(q.c));
          for (let k = 1; k < clip.length - 1; k++) {
            tri(img, s[0], s[k], s[k + 1],
              clip[0].u * iw, clip[0].v * ih,
              clip[k].u * iw, clip[k].v * ih,
              clip[k + 1].u * iw, clip[k + 1].v * ih);
          }
        }
      }
      g.globalAlpha = 1;
    }
    function tri(img, a, b, c, u0, v0, u1, v1, u2, v2) {
      // expande um pouco o triângulo para esconder as costuras
      const cx = (a.sx + b.sx + c.sx) / 3, cy = (a.sy + b.sy + c.sy) / 3;
      const ex = (p) => { const dx = p.sx - cx, dy = p.sy - cy, l = Math.hypot(dx, dy) || 1; return [p.sx + dx / l * 0.6, p.sy + dy / l * 0.6]; };
      const A = ex(a), B = ex(b), Cc = ex(c);
      const det = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0);
      if (!det) return;
      const ma = ((B[0] - A[0]) * (v2 - v0) - (Cc[0] - A[0]) * (v1 - v0)) / det;
      const mb = ((B[1] - A[1]) * (v2 - v0) - (Cc[1] - A[1]) * (v1 - v0)) / det;
      const mc = ((Cc[0] - A[0]) * (u1 - u0) - (B[0] - A[0]) * (u2 - u0)) / det;
      const md = ((Cc[1] - A[1]) * (u1 - u0) - (B[1] - A[1]) * (u2 - u0)) / det;
      const me = A[0] - ma * u0 - mc * v0;
      const mf = A[1] - mb * u0 - md * v0;
      g.save();
      g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.lineTo(Cc[0], Cc[1]); g.closePath(); g.clip();
      g.setTransform(ma, mb, mc, md, me, mf);
      const su = Math.max(0, Math.floor(Math.min(u0, u1, u2)) - 1), sv = Math.max(0, Math.floor(Math.min(v0, v1, v2)) - 1);
      const sw = Math.min(img.width, Math.ceil(Math.max(u0, u1, u2)) + 1) - su, sh = Math.min(img.height, Math.ceil(Math.max(v0, v1, v2)) + 1) - sv;
      if (sw > 0 && sh > 0) g.drawImage(img, su, sv, sw, sh, su, sv, sw, sh);
      g.restore();
    }

    cena.chao = function (pts, estilo) {
      const est = estiloDe(estilo);
      if (est.img) { cena._chao.push({ d: 0, fn: () => pintarTextura(est.img, pts, est.alpha, est.div) }); return; }
      const pp = projetarPoligono(pts);
      if (pp) cena._chao.push({ d: pp.d, fn: () => pintarPoligono(pp, est) });
    };
    cena.poligono = function (pts, estilo) {
      const est = estiloDe(estilo);
      const pp = projetarPoligono(pts);
      if (pp) cena._obj.push({ d: pp.d + (est.bias || 0), fn: () => pintarPoligono(pp, est) });
    };
    cena.parede = function (x0, y0, x1, y1, z0, z1, estilo) {
      const est = estiloDe(estilo);
      const quad = [[x0, y0, z1], [x1, y1, z1], [x1, y1, z0], [x0, y0, z0]];
      if (est.img) {
        const cc = paraCamera([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]);
        cena._obj.push({ d: cc[2] + (est.bias || 0), fn: () => pintarTextura(est.img, quad, est.alpha, est.div) });
      } else cena.poligono(quad, est);
    };
    cena.caixa = function (x0, y0, z0, x1, y1, z1, cores) {
      const c = cores || {};
      const topo = c.topo || '#888', lado = c.lado || topo, frente = c.frente || lado;
      const b = cena._b || base(cena.camera), olho = b.olho;
      const pc = paraCamera([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]);
      const faces = [];
      const borda = c.contorno ? { contorno: c.contorno, lw: c.lw || 1 } : {};
      const est = (cor) => Object.assign({ cor }, borda);
      if (olho[2] > z1) faces.push([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], est(topo));
      if (olho[1] > y1) faces.push([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], est(frente));
      if (olho[1] < y0) faces.push([[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]], est(frente));
      if (olho[0] > x1) faces.push([[x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [x1, y0, z0]], est(lado));
      if (olho[0] < x0) faces.push([[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0]], est(lado));
      const proj = [];
      for (let i = 0; i < faces.length; i += 2) {
        const pp = projetarPoligono(faces[i]);
        if (pp) proj.push([pp, estiloDe(faces[i + 1])]);
      }
      if (proj.length) cena._obj.push({ d: pc[2] + (c.bias || 0), fn: () => { for (const [pp, e] of proj) pintarPoligono(pp, e); } });
    };
    cena.linha = function (p0, p1, cor, largura, opts) {
      const a = paraCamera(p0), b = paraCamera(p1);
      if (a[2] < NEAR && b[2] < NEAR) return;
      const cl = (p, q) => (p[2] >= NEAR ? p : (() => { const t = (NEAR - p[2]) / (q[2] - p[2]); return [lerp(p[0], q[0], t), lerp(p[1], q[1], t), NEAR]; })());
      const A = tela(cl(a, b)), B = tela(cl(b, a));
      const noChao = opts && opts.chao;
      const item = {
        d: (a[2] + b[2]) / 2 + ((opts && opts.bias) || 0),
        fn: () => {
          g.strokeStyle = cor; g.lineWidth = Math.max(1, largura || 1);
          g.beginPath(); g.moveTo(A.sx, A.sy); g.lineTo(B.sx, B.sy); g.stroke();
        },
      };
      (noChao ? cena._chao : cena._obj).push(item);
    };
    // círculo/elipse deitado no chão (sombras, anéis, garrafão) — pontos projetados
    function aneis(x, y, rx, ry, z, n) {
      const pts = [];
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; pts.push([x + Math.cos(a) * rx, y + Math.sin(a) * ry, z || 0]); }
      return pts;
    }
    cena.arcoChao = function (x, y, raio, a0, a1, cor, largura) {
      const n = 24, pts = [];
      for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); pts.push([x + Math.cos(a) * raio, y + Math.sin(a) * raio, 0.1]); }
      const proj = pts.map(paraCamera);
      if (proj.some((c) => c[2] < NEAR)) return;
      const s = proj.map(tela);
      cena._chao.push({ d: 0, camada: 1, fn: () => {
        g.strokeStyle = cor; g.lineWidth = Math.max(1, largura || 1);
        g.beginPath(); g.moveTo(s[0].sx, s[0].sy); for (let i = 1; i < s.length; i++) g.lineTo(s[i].sx, s[i].sy); g.stroke();
      } });
    };
    cena.discoChao = function (x, y, rx, ry, estilo) {
      const pp = projetarPoligono(aneis(x, y, rx, ry, 0.15, 16));
      if (pp) cena._chao.push({ d: 0, camada: 1, fn: () => pintarPoligono(pp, estiloDe(estilo)) });
    };
    cena.luz = function (x, y, raio, cor, intensidade) {
      const c = cena.projetar(x, y, 0);
      if (!c) return;
      const e = cena.projetar(x + raio, y, 0);
      const rr = e ? Math.hypot(e.sx - c.sx, e.sy - c.sy) : raio * c.k;
      const ry = rr * clamp(Math.sin(cena.camera.pitch) * 1.1, 0.25, 1);
      cena._luzes.push(() => {
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = clamp(intensidade == null ? 0.35 : intensidade, 0, 1);
        g.translate(c.sx, c.sy); g.scale(1, ry / Math.max(1, rr));
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, rr);
        gr.addColorStop(0, cor); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rr, 0, Math.PI * 2); g.fill();
        g.restore();
      });
    };
    /* sprite em pé (billboard): a base do sprite (ancoraY) fica no ponto (x,y,z) */
    cena.billboard = function (img, x, y, z, opts) {
      const o = opts || {};
      const pe = cena.projetar(x, y, z || 0);
      if (!pe) return null;
      const chao = cena.projetar(x, y, 0);
      // de perto (2,5x ou mais) a escala do sprite é inteira: cada pixel do desenho vira um bloco igual, sem
      // pixels tortos; abaixo disso fica a escala exata (a perspectiva continua contínua entre perto e longe)
      const bruto = (o.escala || 1) * pe.k;
      const esc = o.nitido !== false && bruto >= 2.5 ? Math.round(bruto) : bruto;
      const w = img ? img.width * esc : 10 * esc, h = img ? img.height * esc : 18 * esc;
      const ancY = o.ancoraY == null ? 1 : o.ancoraY;
      const sx = pe.sx - w / 2 + (o.dx || 0) * pe.k, sy = pe.sy - h * ancY;
      if (chao && o.sombra !== false) {
        const r = (o.raioSombra || 6) * (1 - clamp((z || 0) / 120, 0, 0.6));
        cena.discoChao(x, y, r, r * 0.55, { cor: 'rgba(0,0,0,0.42)' });
      }
      if (chao && o.anel) {
        const ar = o.raioAnel || 8;
        const pts = aneis(x, y, ar, ar * 0.6, 0.2, 18).map(paraCamera);
        if (!pts.some((c) => c[2] < NEAR)) {
          const s = pts.map(tela);
          cena._chao.push({ d: 0, camada: 1, fn: () => {
            g.strokeStyle = o.anel; g.lineWidth = Math.max(1, (o.larguraAnel || 1.5) * pe.k * 0.5);
            caminho(s); g.stroke();
          } });
        }
      }
      cena._obj.push({ d: pe.d + (o.bias || 0), fn: () => {
        g.globalAlpha = o.alpha == null ? 1 : o.alpha;
        if (img && o.contorno) { // contorno escuro do sprite (cartoon): a silhueta deslocada para os 4 lados
          const sil = silhueta(img, o.contorno), ox = Math.max(1, Math.round(w / img.width));
          for (const [dx, dy] of [[-ox, 0], [ox, 0], [0, -ox], [0, ox]]) g.drawImage(sil, Math.round(sx) + dx, Math.round(sy) + dy, Math.round(w), Math.round(h));
        }
        if (img) g.drawImage(img, Math.round(sx), Math.round(sy), Math.round(w), Math.round(h));
        else { g.fillStyle = o.cor || '#94a3b8'; g.fillRect(Math.round(sx), Math.round(sy), Math.round(w), Math.round(h)); }
        g.globalAlpha = 1;
        if (o.depois) o.depois(g, { sx: pe.sx, sy: pe.sy, topo: sy, k: pe.k, w, h });
      } });
      return { sx: pe.sx, sy: pe.sy, topo: sy, k: pe.k, w, h };
    };
    /* placa vertical de cantos arredondados no plano y (tabelas): os 4 cantos projetados e arredondados */
    cena.placa = function (x0, x1, y, z0, z1, estilo, raio) {
      const e = estiloDe(estilo);
      const cs = [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]].map(paraCamera);
      if (cs.some((q) => q[2] < NEAR)) return;
      const s = cs.map(tela), d = (cs[0][2] + cs[2][2]) / 2, r = Math.max(1, (raio || 2) * s[0].k);
      cena._obj.push({ d: d + (e.bias || 0), fn: () => {
        g.globalAlpha = e.alpha == null ? 1 : e.alpha;
        g.beginPath();
        const n = s.length;
        const meio = (a, b) => ({ sx: (a.sx + b.sx) / 2, sy: (a.sy + b.sy) / 2 });
        const m0 = meio(s[n - 1], s[0]);
        g.moveTo(m0.sx, m0.sy);
        for (let i = 0; i < n; i++) {
          const p = s[i], q = s[(i + 1) % n], m = meio(p, q);
          if (g.arcTo) g.arcTo(p.sx, p.sy, m.sx, m.sy, r); else g.lineTo(p.sx, p.sy);
          g.lineTo(m.sx, m.sy);
        }
        if (g.closePath) g.closePath();
        if (e.cor) { g.fillStyle = e.cor; g.fill(); }
        if (e.contorno) { g.strokeStyle = e.contorno; g.lineWidth = e.lw || 1; g.stroke(); }
        g.globalAlpha = 1;
      } });
    };
    /* cilindro em pé (postes): retângulo de pontas redondas virado para a câmera, com sombra lateral */
    cena.cilindro = function (x, y, z0, z1, raio, estilo) {
      const e = estiloDe(estilo);
      const a = cena.projetar(x, y, z0), b = cena.projetar(x, y, z1);
      if (!a || !b) return null;
      const w = Math.max(1.5, raio * 2 * (a.k + b.k) / 2);
      cena._obj.push({ d: (a.d + b.d) / 2 + (e.bias || 0), fn: () => {
        const top = Math.min(a.sy, b.sy), h = Math.abs(a.sy - b.sy), x0 = (a.sx + b.sx) / 2 - w / 2, r = Math.min(w / 2, 6);
        g.globalAlpha = e.alpha == null ? 1 : e.alpha;
        // retângulo de pontas redondas (só moveTo/lineTo/arc: funciona em qualquer canvas)
        const yt = top - r * 0.5, yb = top + h;
        g.beginPath();
        g.moveTo(x0, yb); g.lineTo(x0, yt + r);
        if (g.arc) g.arc(x0 + w / 2, yt + r, w / 2, Math.PI, 0); else g.lineTo(x0 + w, yt + r);
        g.lineTo(x0 + w, yb);
        if (g.closePath) g.closePath();
        g.fillStyle = e.cor || '#475569'; g.fill();
        if (e.sombra !== false) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x0 + w * 0.62, top + r * 0.3, w * 0.38 - 0.5, Math.max(0, h - r * 0.3)); }
        if (e.brilho !== false) { g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(x0 + w * 0.18, top + r * 0.3, Math.max(1, w * 0.16), Math.max(0, h - r)); }
        if (e.contorno) { g.strokeStyle = e.contorno; g.lineWidth = e.lw || 1; g.stroke(); }
        g.globalAlpha = 1;
      } });
      return { a, b, w };
    };
    /* desenho livre ordenado por profundidade no ponto (x,y,z): fn(g, projeção) */
    cena.custom = function (x, y, z, fn, bias) {
      const p = cena.projetar(x, y, z || 0);
      if (p) cena._obj.push({ d: p.d + (bias || 0), fn: () => fn(g, p) });
      return p;
    };
    /* por cima de tudo (nomes, medidores) */
    cena.sobre = function (fn) { cena._hud.push(fn); };

    /* ---------------- quadro ---------------- */
    cena.comecar = function (dt) {
      cena.t += dt || 0;
      if (canvas) {
        // resolução baixa e esticada (pixel art): ~1/2 da tela, no máx. 640 de largura
        const cw = canvas.clientWidth || canvas.width, ch = canvas.clientHeight || canvas.height;
        if (cw && ch) {
          // resolução interna maior (até ~960 de largura): personagens mais nítidos
          const esc = Math.max(1, Math.round(cw / 960));
          const w = Math.round(cw / esc), h = Math.round(ch / esc);
          if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; if (g) g.imageSmoothingEnabled = false; }
        }
      }
      if (g) g.imageSmoothingEnabled = false; // alguns navegadores voltam ao padrão: garante pixel nítido
      atualizarCamera(dt || 0);
      cena._chao.length = 0; cena._luzes.length = 0; cena._obj.length = 0; cena._hud.length = 0;
    };
    cena.ceu = function (topo, baixo) {
      if (!g) return;
      const gr = g.createLinearGradient(0, 0, 0, canvas.height);
      gr.addColorStop(0, topo || '#070b1a'); gr.addColorStop(1, baixo || '#1b2140');
      g.fillStyle = gr; g.fillRect(0, 0, canvas.width, canvas.height);
    };
    cena.terminar = function () {
      if (!g) return;
      // o chão é plano: pinta na ORDEM em que foi desenhado (entorno -> quadra -> linhas), não pela profundidade
      // do centro (um polígono grande de calçada tinha o centro mais perto e cobria a quadra)
      cena._chao.forEach((it, i) => { it.seq = i; });
      cena._chao.sort((a, b) => (a.camada || 0) - (b.camada || 0) || a.seq - b.seq);
      for (const it of cena._chao) it.fn();
      for (const fn of cena._luzes) fn();
      cena._obj.sort((a, b) => b.d - a.d);
      for (const it of cena._obj) it.fn();
      for (const fn of cena._hud) fn(g);
    };
    return cena;
  }

  const api = { criar, base, CAM_PADRAO, copiaCam };
  DL.SB3D = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
