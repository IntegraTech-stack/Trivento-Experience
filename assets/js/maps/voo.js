/* Venti Experience — o VOO (só se assiste, botão "Pular"), entre o aeroporto e o filme do lago.
   O avião da Trivento Educação (branco, nome rosa, logo na cauda), visto de lado, voa para a direita no
   céu de pôr do sol do menu, com as MESMAS nuvens (ui/menu.js: DL.CeuMenu). No fim ele desce e afunda no
   mar de nuvens douradas; a tela escurece e começa o filme do lago (lago.js), que abre justamente com
   nuvens se abrindo sobre Canaã dos Carajás: o "pouso".

   Como o menu e a viagem: uma tela pequena (~360 px de altura) ampliada com pixels nítidos; o céu, o avião
   e as nuvens são pintados UMA vez e cada quadro é só drawImage. */
(function () {
  'use strict';
  const DL = window.DL, R = DL.R, A = DL.Arte;
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const ROSA = '#fe0178', ROSA_ESC = '#b3004f';

  // linha do tempo (segundos)
  const TL = { legenda: 0.6, desce: [5.6, 9.4], cobre: [8.0, 9.2], preto: [9.1, 9.7], fim: 9.75 };
  const HV = 360;

  /* ------------------------------------------------------------------ */
  /* O avião de lado (virado para a direita), pintado uma vez             */
  /* ------------------------------------------------------------------ */
  function fazAviao() {
    const w = 186, h = 72, c = DL.mk(w, h), g = c.getContext('2d');
    const BR = '#f6f7fa', MEIO = '#e8ebf0', BARRIGA = '#c9ced8', SOMBRA = '#aab1bd', CONT = '#1e1630';
    const cy = 40;                       // o eixo do corpo
    // o corpo: de x 16 a 156, 16 px de altura, nariz arredondado e a cauda subindo
    const topo = (x) => (x < 44 ? cy - 8 + Math.round((44 - x) * 0.1) : x > 150 ? cy - 8 + Math.round(((x - 150) * (x - 150)) / 10) : cy - 8);
    const base = (x) => (x < 46 ? cy + 8 - Math.round(((46 - x) / 30) * 9) : x > 148 ? cy + 8 - Math.round(((x - 148) * (x - 148)) / 14) : cy + 8);
    const mask = new Uint8Array(w * h);
    for (let x = 14; x <= 166; x++) { const a = topo(x), b = base(x); if (b <= a) continue; for (let y = a; y < b; y++) mask[y * w + x] = 1; }
    // a deriva (vertical), o estabilizador e a asa do lado de cá
    const poly = (pts, cor, m) => {
      g.fillStyle = cor; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill();
      if (m) { const d = g.getImageData(0, 0, w, h).data; for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 0) mask[i] = 1; }
    };
    // contorno: pinta uma vez a máscara toda em escuro, um pixel maior (fica a borda)
    const fin = [[16, cy - 7], [8, 6], [26, 6], [46, cy - 8]];
    const estab = [[8, cy - 6], [36, cy - 6], [34, cy - 3], [10, cy - 3]];
    const asa = [[84, cy + 4], [118, cy + 4], [86, cy + 15], [68, cy + 15]];
    const motor = [[86, cy + 8], [112, cy + 8], [114, cy + 11], [112, cy + 15], [86, cy + 15], [84, cy + 11]];
    const tmp = DL.mk(w, h), tg = tmp.getContext('2d');
    const fill = (pts) => { tg.beginPath(); pts.forEach((p, i) => (i ? tg.lineTo(p[0], p[1]) : tg.moveTo(p[0], p[1]))); tg.closePath(); tg.fill(); };
    tg.fillStyle = '#000';
    for (let i = 0; i < w * h; i++) if (mask[i]) tg.fillRect(i % w, Math.floor(i / w), 1, 1);
    [fin, estab, asa, motor].forEach(fill);
    const sil = tg.getImageData(0, 0, w, h).data, S = (x, y) => x >= 0 && y >= 0 && x < w && y < h && sil[(y * w + x) * 4 + 3] > 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!S(x, y) && (S(x - 1, y) || S(x + 1, y) || S(x, y - 1) || S(x, y + 1))) R(g, x, y, 1, 1, CONT);
    // a deriva com o logo e a ponta rosa
    poly(fin, BR);
    for (let y = 6; y < 10; y++) for (let x = 0; x < w; x++) if (S(x, y) && x < 30) R(g, x, y, 1, 1, ROSA);
    if (DL.logoTrivento) DL.logoTrivento(g, 22, 22, 7); // (o logo é desenhado em aeroporto.js)
    poly(estab, MEIO);
    R(g, 10, cy - 4, 24, 1, SOMBRA);
    // o corpo, em faixas: topo claro, meio, barriga na sombra (pontilhado na passagem)
    for (let x = 14; x <= 166; x++) {
      const a = topo(x), b = base(x);
      for (let y = a; y < b; y++) {
        const k = (y - a) / Math.max(1, b - a);
        let cor = k < 0.18 ? '#ffffff' : k < 0.55 ? BR : k < 0.72 ? MEIO : k < 0.8 ? ((x + y) % 2 ? MEIO : BARRIGA) : BARRIGA;
        if (k > 0.92) cor = SOMBRA;
        R(g, x, y, 1, 1, cor);
      }
    }
    // janelas, o nome em rosa, portas, a faixa rosa e o para-brisa
    for (let x = 52; x < 146; x += 4) { if (x > 134 && x < 142) continue; R(g, x, cy - 6, 2, 2, '#2b3446'); R(g, x, cy - 6, 1, 1, '#56627a'); }
    A.text(g, 'TRIVENTO EDUCAÇÃO', 54, cy - 1, 1, ROSA);
    for (const [dx, dw] of [[137, 5], [30, 5]]) { R(g, dx, cy - 7, dw, 1, '#c3c8d1'); R(g, dx, cy - 7, 1, 13, '#c3c8d1'); R(g, dx + dw, cy - 7, 1, 13, '#c3c8d1'); }
    for (let x = 20; x < 160; x++) { const b = base(x); if (b - topo(x) > 8) R(g, x, Math.min(cy + 6, b - 2), 1, 1, ROSA); }
    R(g, 152, cy - 5, 6, 2, '#2b3446'); R(g, 158, cy - 4, 2, 2, '#2b3446'); R(g, 152, cy - 5, 2, 1, '#8fa0bd');
    // a asa e o motor (do lado de cá, na frente do corpo)
    poly(asa, '#d5dae2');
    g.fillStyle = '#c3c9d3'; g.fillRect(84, cy + 4, 34, 1);
    R(g, 70, cy + 14, 16, 1, '#b9c0c9');
    poly(motor, '#e9ecf1');
    R(g, 86, cy + 13, 26, 2, '#c9ced8'); R(g, 88, cy + 11, 22, 1, ROSA);
    R(g, 112, cy + 9, 2, 5, '#23272e'); R(g, 84, cy + 10, 2, 3, '#9aa3b0');
    return c;
  }

  /* ------------------------------------------------------------------ */
  /* Céu e nuvens (as do menu)                                           */
  /* ------------------------------------------------------------------ */
  const V = { W: 0, H: HV, cv: null, g: null, ceu: null, clarao: null, sprs: null, aviao: null, nuv: [] };
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function monta(cw, ch) {
    const CM = DL.CeuMenu, W = Math.ceil((HV * cw) / ch);
    if (V.cv && V.W === W) return;
    V.W = W; V.cv = DL.mk(W, HV); V.g = V.cv.getContext('2d'); V.g.imageSmoothingEnabled = false;
    V.ceu = CM.fazCeu(W, HV); V.clarao = CM.fazClarao(W, HV);
    if (!V.sprs) {
      V.sprs = [[], [], [], []];
      CM.MODELOS.forEach(([w, h, l], i) => {
        for (const s of CM.fazNuvem(i * 37 + 11, w, h, CM.PALETAS[l])) V.sprs[l].push(s);
        if (i >= 7) for (const s of CM.fazNuvem(i * 37 + 11, w, h, CM.PALETAS[0])) V.sprs[0].push(s);
      });
      V.aviao = fazAviao();
    }
    // cada nuvem: camada, imagem, x no "mundo" (rola para a esquerda), y na tela, paralaxe
    const r = rng(2026), nuv = [];
    const PAR = [0.12, 0.3, 0.6, 1.7], vao = W + 300;
    // o mar de nuvens embaixo (camada 0, dourada), em fileiras
    for (let j = 0; j < 9; j++) for (let i = 0; i * 96 < vao + 96; i++) {
      const img = V.sprs[0][Math.floor(r() * V.sprs[0].length)];
      nuv.push({ l: 0, img, x: i * 96 + (j & 1) * 48 + r() * 20, y: HV * 0.64 + j * 24 - img.height * 0.5, p: PAR[0], vao: vao + 96, ph: r() * 6.3 });
    }
    // a camada da frente: duas nuvens grandes que passam pelo avião (em t ≈ 3 s e t ≈ 4,6 s), e nenhuma depois
    [[3.0, 0.56], [4.6, 0.8]].forEach(([tc, yk], i) => {
      const img = V.sprs[3][i * 2 % V.sprs[3].length];
      nuv.push({ l: 3, img, x: W * 0.36 + 150 - img.width / 2 + tc * 120 * PAR[3], y: HV * yk - img.height / 2, p: PAR[3], vao: 1e6, ph: i });
    });
    for (let l = 1; l < 3; l++) {
      const n = [0, 26, 12][l];
      for (let i = 0; i < n; i++) {
        const img = V.sprs[l][Math.floor(r() * V.sprs[l].length)];
        let y = HV * (0.05 + ((i * 0.618 + r() * 0.1) % 1) * 0.62);
        nuv.push({ l, img, x: (i / n) * vao + r() * 60, y: y - img.height / 2, p: PAR[l], vao, ph: r() * 6.3 });
      }
    }
    V.nuv = nuv;
  }

  /* ------------------------------------------------------------------ */
  /* Um quadro                                                           */
  /* ------------------------------------------------------------------ */
  const S = { t: 0, done: false, skipAt: null };
  function quadro(sc) {
    const cw = sc.canvas.width, ch = sc.canvas.height;
    monta(cw, ch);
    const g = V.g, W = V.W, t = S.t;
    const rola = t * 120;                                   // quanto o avião já andou (px do mundo)
    const desce = smooth(TL.desce[0], TL.desce[1], t);      // a câmera desce junto com o avião
    const cam = desce * HV * 0.62;
    const sobe = [0.35, 0.55, 0.8, 1.25];                   // quanto cada camada sobe quando a câmera desce
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.drawImage(V.ceu, 0, -Math.round(cam * 0.15));
    const desenha = (l) => {
      for (const c of V.nuv) {
        if (c.l !== l) continue;
        const x = Math.round((((c.x - rola * c.p) % c.vao) + c.vao) % c.vao - 150);
        const y = Math.round(c.y + Math.sin(t * 0.6 + c.ph) * 1.2 - cam * sobe[l]);
        if (x >= W || x + c.img.width <= 0 || y >= HV || y + c.img.height <= 0) continue;
        g.drawImage(c.img, x, y);
      }
    };
    desenha(1);
    g.globalCompositeOperation = 'lighter'; g.drawImage(V.clarao, 0, -Math.round(cam * 0.2)); g.globalCompositeOperation = 'source-over';
    desenha(2);
    // o avião: balança de leve; na descida embica e afunda
    const ax = Math.round(W * 0.36 + Math.sin(t * 0.7) * 6 + desce * W * 0.1), ay = HV * 0.4 + Math.sin(t * 1.3) * 3 + desce * HV * 0.2;
    const ang = (Math.sin(t * 1.3 + 0.8) * 1.2 + desce * 9) * (Math.PI / 180);
    g.save();
    g.translate(ax, Math.round(ay));
    g.rotate(ang);
    g.drawImage(V.aviao, -V.aviao.width / 2, -40);
    // o beacon vermelho e o strobe branco
    if (t % 1.1 < 0.12) { g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,70,70,0.9)'; g.fillRect(-4, -11, 3, 2); g.fillStyle = 'rgba(255,70,70,0.35)'; g.fillRect(-6, -13, 7, 6); }
    if (t % 1.5 < 0.06) { g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,255,255,0.95)'; g.fillRect(-27, 13, 3, 2); }
    g.restore();
    g.globalCompositeOperation = 'source-over';
    // o mar de nuvens: o fundo dourado dele sobe com a câmera e cobre o avião no fim
    const topoMar = Math.round(HV * 0.7 - cam * sobe[0] * 1.9);
    const gr = g.createLinearGradient(0, topoMar, 0, HV);
    gr.addColorStop(0, '#f9c670'); gr.addColorStop(0.5, '#f2a04c'); gr.addColorStop(1, '#e2763a');
    g.fillStyle = gr; g.fillRect(0, topoMar + 10, W, HV);
    for (const c of V.nuv) if (c.l === 0) { c.yy = c.y; c.y = c.y - cam * (sobe[0] * 1.9 - sobe[0]); }
    desenha(0);
    for (const c of V.nuv) if (c.l === 0) c.y = c.yy;
    desenha(3);
    // a névoa dourada quando o avião entra nas nuvens, e o preto no fim
    const nevoa = smooth(TL.cobre[0], TL.cobre[1], t);
    if (nevoa > 0) { g.fillStyle = 'rgba(253,226,160,' + (nevoa * 0.85).toFixed(3) + ')'; g.fillRect(0, 0, W, HV); }
    let preto = Math.max(1 - smooth(0, 0.6, t), smooth(TL.preto[0], TL.preto[1], t));
    if (S.skipAt != null) preto = Math.max(preto, smooth(S.skipAt, S.skipAt + 0.4, t));
    if (preto > 0.003) { g.fillStyle = 'rgba(0,0,0,' + preto.toFixed(3) + ')'; g.fillRect(0, 0, W, HV); }
    // para a tela de verdade, ampliado com pixels nítidos
    const o = sc.ctx;
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.imageSmoothingEnabled = false;
    o.drawImage(V.cv, 0, 0, W, HV, 0, 0, Math.round((W * ch) / HV), ch);
  }

  function legenda(on) {
    const el = $('cutCaption');
    if (!on) { el.classList.remove('is-on'); return; }
    el.classList.remove('is-on');
    const V = DL.Viagem || {}; // (aeroporto.js) o número do voo e o destino, placeholders fáceis de trocar
    el.innerHTML = '<b>Voo ' + (V.voo || 'TE 2026') + ' · Trivento Educação</b><span>rumo a ' + (V.destino || 'Canaã dos Carajás') + '</span>';
    void el.offsetWidth;
    el.classList.add('is-on');
  }
  function fim(game) {
    if (S.done) return;
    S.done = true;
    setTimeout(() => game.loadMap(DL.MAPS.lago ? 'lago' : 'rua'), 0);
  }

  DL.registerMap({
    id: 'voo',
    name: 'Voo',
    tiles: ['###', '#.#', '###'],
    items: [],
    spawn: [1, 1],
    enter(game) {
      Object.assign(S, { t: 0, done: false, skipAt: null, legenda: false });
      game.locked = true;
      game.player.hidden = true;
      document.body.classList.add('in-cutscene');
      $('cutscene').hidden = false;
      $('cutSkip').onclick = () => { if (S.skipAt == null) S.skipAt = S.t; };
      game.scene.drawInstead = () => { quadro(game.scene); return true; };
    },
    update(game, dt) {
      S.t += dt;
      if (!S.legenda && S.t > TL.legenda) { S.legenda = true; legenda(true); }
      if (S.t > TL.desce[0] + 1.5 && S.legenda !== 'fora') { S.legenda = 'fora'; legenda(false); }
      const end = S.skipAt != null ? S.skipAt + 0.45 : TL.fim;
      if (S.t >= end) fim(game);
    },
    key(game, ev) {
      if (ev.type === 'keydown' && (ev.code === 'Escape' || ev.code === 'Enter' || ev.code === 'Space') && S.skipAt == null) S.skipAt = S.t;
      ev.preventDefault();
      return true;
    },
    leave(game) {
      game.scene.drawInstead = null;
      legenda(false);
      document.body.classList.remove('in-cutscene');
      $('cutscene').hidden = true;
    },
  });
  DL.Voo = { S, TL };
})();
