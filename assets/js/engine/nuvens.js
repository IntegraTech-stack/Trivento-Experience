/* Venti Experience — as NUVENS que cobrem a tela e se abrem (as mesmas em dois lugares, para emendar):
     chegada.js   a câmera sai pela janela do avião e desce para dentro delas (fecham)
     lago.js      o filme do lago começa com elas cobrindo tudo e se abrindo sobre Canaã (Lg.clouds)
   Volumosas, em 4 camadas (longe: douradas e pequenas; perto: grandes, rosadas), iluminadas pelo pôr do
   sol (as nuvens do menu, DL.CeuMenu.fazNuvem). Cada camada anda numa velocidade.

   DL.Nuvens.desenha(g, W, H, abre, perto, t)
     abre   0 = cobrem a tela inteira; 1 = abertas (saíram pelos lados). Abrem do centro para fora.
     perto  o quanto a câmera já entrou nelas (as nuvens crescem): a chegada termina em 1 e o lago
            continua de 1 a 2, então a mesma nuvem está no mesmo lugar, do mesmo tamanho, na emenda.
     t      segundos (só o balanço lento das nuvens; use o relógio da página para emendar sem pulo) */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const suave = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

  // camada: quantas, tamanho (px numa tela de 360 de altura), paleta do menu, o quanto se afasta ao abrir
  const CAMADAS = [
    { n: 11, w: [150, 210], pal: 0, vai: 0.85 },
    { n: 10, w: [190, 260], pal: 1, vai: 1.1 },
    { n: 9, w: [230, 300], pal: 2, vai: 1.4 },
    { n: 7, w: [280, 360], pal: 1, vai: 1.8 },
  ];
  let PUFS = null, MONTA = null;
  // os desenhos das nuvens, um por passo (prepara() usa os passos; monta() faz tudo de uma vez)
  function* montaG() {
    const CM = DL.CeuMenu;
    if (!CM) return;
    const r = CM.rng(4242), lista = [];
    let i = 0;
    for (let l = 0; l < CAMADAS.length; l++) {
      const c = CAMADAS[l];
      for (let j = 0; j < c.n; j++, i++) {
        const w = Math.round(c.w[0] + r() * (c.w[1] - c.w[0])), h = Math.round(w * (0.36 + r() * 0.08));
        const img = CM.fazNuvem(1000 + i * 31, w, h, CM.PALETAS[c.pal])[r() < 0.5 ? 0 : 1];
        // espalhadas em volta do meio (ângulo de ouro: sem buracos), as da frente mais perto do centro
        const a = i * 2.39996 + r() * 0.4, r0 = Math.sqrt((j + 0.5) / c.n) * (0.75 - l * 0.08);
        lista.push({ img, l, a, r0, ph: r() * 6.28, vai: c.vai * (0.85 + r() * 0.3) });
        yield;
      }
    }
    PUFS = lista;
  }
  function* passosMonta() {
    if (PUFS || !DL.CeuMenu) return;
    if (!MONTA) MONTA = montaG();
    while (!MONTA.next().done) yield;
  }
  function monta() { for (const _ of passosMonta()) { /* de uma vez */ } return !!PUFS; }
  // para preparar aos pedaços antes de precisar (a chegada chama durante o cockpit)
  function* prepara(W, H) { yield* passosMonta(); nevoaPronta(Math.round(W), Math.round(H)); }

  // o fundo das nuvens (a névoa dourada entre elas): um degradê pontilhado (pixel art), pintado uma vez
  const NEVOA = ['#fdeab0', '#fbd79a', '#f6c182', '#efa874'].map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const NEVS = []; // (guarda alguns tamanhos: a chegada e o lago podem ter telas de tamanhos diferentes)
  function nevoaPronta(W, H) {
    const achou = NEVS.find((n) => n.W === W && n.H === H);
    if (achou) return achou;
    const c = DL.mk(W, H), g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data;
    for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o += 4) {
      const v = (y / H) * (NEVOA.length - 1) + (BAYER[(x & 3) + (y & 3) * 4] / 16 - 0.5) * 0.9;
      const col = NEVOA[clamp(Math.round(v), 0, NEVOA.length - 1)];
      d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const NEV = { W, H, c, tmp: DL.mk(W, H) };
    NEVS.unshift(NEV); NEVS.length = Math.min(NEVS.length, 3);
    return NEV;
  }
  function nevoa(g, W, H, abre) {
    const n = nevoaPronta(W, H), cx = W / 2, cy = H / 2, R = Math.hypot(W, H) / 2;
    // abre um buraco redondo do meio para fora (o que está atrás aparece primeiro no centro)
    const buraco = suave(abre / 0.7) * R * 1.25;
    if (buraco <= 0) { g.drawImage(n.c, 0, 0); return; }
    if (buraco >= R * 1.24) return;
    const tg = n.tmp.getContext('2d');
    tg.globalCompositeOperation = 'copy'; tg.drawImage(n.c, 0, 0);
    tg.globalCompositeOperation = 'destination-out';
    tg.beginPath(); tg.ellipse(cx, cy, buraco * 1.3, buraco, 0, 0, Math.PI * 2); tg.fill();
    tg.globalCompositeOperation = 'source-over';
    g.drawImage(n.tmp, 0, 0);
  }

  // op (opcional): { fundo: false } sem a névoa e o brilho do sol; { camadas: [0, 1] } só essas camadas
  function desenha(g, W, H, abre, perto, t, op) {
    if (!PUFS && !monta()) { g.fillStyle = '#fbd79a'; g.globalAlpha = 1 - clamp(abre, 0, 1); g.fillRect(0, 0, W, H); g.globalAlpha = 1; return; }
    abre = clamp(abre, 0, 1);
    if (abre >= 1) return;
    const s = H / 360, cx = W / 2, cy = H / 2, R = Math.hypot(W, H) / 2, e = suave(abre);
    g.save();
    g.imageSmoothingEnabled = false;
    const fundo = !op || op.fundo !== false, so = op && op.camadas;
    if (fundo) nevoa(g, W, H, abre);
    for (const p of PUFS) {
      if (so && so.indexOf(p.l) < 0) continue;
      // cada camada se afasta numa velocidade (as da frente mais rápido) e cresce com a câmera entrando
      const dist = R * (p.r0 + e * p.vai), cresce = 1 + clamp(perto, 0, 3) * (0.25 + p.l * 0.18);
      const balanco = Math.sin(t * 0.25 + p.ph) * 3 * s;
      const x = cx + Math.cos(p.a) * dist * 1.3 + balanco, y = cy + Math.sin(p.a) * dist * 0.8 + Math.cos(t * 0.2 + p.ph) * 1.5 * s;
      const w = Math.round(p.img.width * s * cresce), h = Math.round(p.img.height * s * cresce);
      const x0 = Math.round(x - w / 2), y0 = Math.round(y - h * 0.62);
      if (x0 > W || y0 > H || x0 + w < 0 || y0 + h < 0) continue;
      g.drawImage(p.img, x0, y0, w, h);
    }
    // o sol por trás, clareando o alto (some quando abrem)
    if (!fundo) { g.restore(); return; }
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = (1 - e) * 0.35;
    const gr = g.createRadialGradient(W * 0.35, H * 0.1, 0, W * 0.35, H * 0.1, R);
    gr.addColorStop(0, 'rgba(255,220,150,1)'); gr.addColorStop(1, 'rgba(255,220,150,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.restore();
  }

  // as nuvens cobrindo a tela separadas em 3 desenhos (o fundo; as de longe; as de perto), para a passagem
  // animada pelo navegador (chegada.js → lago.js) enquanto a página está ocupada preparando o lago
  function camadas(W, H, t) {
    const fazer = () => { const c = DL.mk(W, H); c.getContext('2d').imageSmoothingEnabled = false; return c; };
    const fundo = fazer(), longe = fazer(), perto = fazer();
    if (!PUFS && !monta()) { const g = fundo.getContext('2d'); g.fillStyle = '#fbd79a'; g.fillRect(0, 0, W, H); return [fundo, longe, perto]; }
    // o fundo: a névoa, a camada mais distante e o brilho do sol (tudo coberto: nunca aparece buraco)
    desenha(fundo.getContext('2d'), W, H, 0, 1, t, { camadas: [0] });
    // as outras camadas, só as nuvens, com o mesmo brilho do sol por cima (só onde há nuvem)
    const R = Math.hypot(W, H) / 2;
    for (const [c, ls] of [[longe, [1, 2]], [perto, [3]]]) {
      const g = c.getContext('2d');
      desenha(g, W, H, 0, 1, t, { fundo: false, camadas: ls });
      const m = DL.mk(W, H); m.getContext('2d').drawImage(c, 0, 0);
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.35;
      const gr = g.createRadialGradient(W * 0.35, H * 0.1, 0, W * 0.35, H * 0.1, R);
      gr.addColorStop(0, 'rgba(255,220,150,1)'); gr.addColorStop(1, 'rgba(255,220,150,0)');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.drawImage(m, 0, 0);
      g.globalCompositeOperation = 'source-over';
    }
    return [fundo, longe, perto];
  }

  DL.Nuvens = { desenha, prepara, camadas };
})();
