/* Venti Experience — o VOO (só se assiste, botão "Pular"), entre o aeroporto e o filme do lago.
   O avião da Trivento Educação (o mesmo modelo do aeroporto e da pista: aeroporto-aviao.js), visto de lado, voa para a direita no
   céu de pôr do sol do menu, com as MESMAS nuvens (ui/menu.js: DL.CeuMenu). No fim ele desce e afunda no
   mar de nuvens douradas; a tela escurece e começa o filme do lago (lago.js), que abre justamente com
   nuvens se abrindo sobre Canaã dos Carajás: o "pouso".

   Como o menu e a viagem: uma tela pequena (~360 px de altura) ampliada com pixels nítidos; o céu, o avião
   e as nuvens são pintados UMA vez e cada quadro é só drawImage. */
(function () {
  'use strict';
  const DL = window.DL;
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

  // linha do tempo (segundos)
  // (encurtada para metade, era 9,75 s: só o necessário para emendar no filme do lago)
  const TL = { legenda: 0.4, desce: [2.6, 4.7], cobre: [3.8, 4.6], preto: [4.5, 4.95], fim: 5.0, nuvens: [1.4, 2.4] };
  const HV = 360;

  /* ------------------------------------------------------------------ */
  /* O avião de lado (virado para a direita): o mesmo modelo do aeroporto e da pista (aeroporto-aviao.js), */
  /* pintado uma vez num canvas 186 × 72 com o eixo do corpo em y = 40                                     */
  /* ------------------------------------------------------------------ */
  const fazAviao = () => DL.AviaoModelo.lado({ trem: 0 });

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
    [[TL.nuvens[0], 0.56], [TL.nuvens[1], 0.8]].forEach(([tc, yk], i) => {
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
    const lz = V.aviao.luzes || { beacon: [-1, -9], strobe: [-15, 12] }, bx = lz.beacon[0], by = lz.beacon[1], sx = lz.strobe[0], sy = lz.strobe[1];
    if (t % 1.1 < 0.12) { g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,70,70,0.9)'; g.fillRect(bx - 1, by - 1, 3, 2); g.fillStyle = 'rgba(255,70,70,0.35)'; g.fillRect(bx - 3, by - 3, 7, 6); }
    if (t % 1.5 < 0.06) { g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,255,255,0.95)'; g.fillRect(sx - 1, sy - 1, 3, 2); }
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
