/* Venti Experience — o COCKPIT (primeira pessoa), depois da cabine: o jogador pilota um pouco.
   Testar: index.html?mapa=cockpit  (&t=SEGUNDOS pula para um momento)

   Controles (como num avião de verdade: o manche puxado levanta o nariz):
     ← → / A D   inclina e vira          ↓ / S   puxa: o nariz SOBE        ↑ / W   empurra: o nariz DESCE
     Espaço      giro de 360°            Esc     pular
   No celular: o LEME na tela (esquerda; arrastar para os lados inclina e vira, puxar para baixo sobe o nariz,
   empurrar para cima desce; quanto mais longe do centro, mais forte) e o botão 360 (direita).
   Ou, escolhido antes de decolar, INCLINAR O CELULAR (assets/js/ui/giro-aviao.js): gira como volante para virar,
   o topo para você para subir. Calibra antes de decolar e na pausa; sem permissão ou sem leitura em 1,5 s, volta ao leme.
   Objetivo leve: passar pelos anéis de luz (sem game over). Sem ninguém apertar nada o avião volta a
   voar reto e nivelado sozinho. Depois de DURACAO segundos a pilotagem acaba: o Tony (tony.js), o comandante,
   sentado ao lado, vira para o jogador e diz "Agora eu assumo.", os controles travam, as mãos
   soltam o manche, o avião se estabiliza e o manche passa a se mexer sozinho. Depois: a chegada (chegada.js).

   Camadas de cada quadro (tela pequena de 360 px de altura, ampliada com pixels nítidos):
     1 lá fora, girando em volta do olho do piloto: o panorama (céu do pôr do sol + mar de nuvens, 360°),
       as nuvens em 3D vindo na nossa direção e os anéis
     2 os reflexos do vidro   3 o cockpit parado (DL.CockpitArte)   4 instrumentos, luzes, manche e mãos */
(function () {
  'use strict';
  const DL = window.DL, R = DL.R, CA = DL.CockpitArte, CV = DL.CockpitVolta;
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  /* ------------------------------------------------------------------ */
  /* Ajustes                                                             */
  /* ------------------------------------------------------------------ */
  /* OS ANÉIS (mude aqui): quantos são e o espaço entre um e outro (em segundos de voo; × VEL = em unidades do
     mundo). Medido com um piloto automático que reage em 0,4 s (400 voos sorteados): até 3,6 s entre anéis ele
     pega 100% deles; abaixo de ~3,2 s começam a aparecer anéis que não dá tempo de alcançar. 4 s deixa folga. */
  const N_ANEIS = 5;           // quantos anéis no voo todo
  const ESPACO_ANEIS = 4;      // segundos entre um anel e o próximo (≈ 1.040 unidades do mundo a 260/s)
  const META = 2;              // quantos anéis precisa pegar para o voo dar certo (menos: "Tentar de novo" ou "Seguir viagem")
  const PREPARA = 3.5;         // INICIAR VOO: a cabeça volta, as luzes acendem, o Tony conta 3, 2, 1 e decola
  const INTRO = 2.2;           // o "sentar" antes de pilotar (entra do preto, a vista assenta)
  const CARTAO = [0.6, 7.5];   // quando o cartão dos controles aparece e some
  const VEL = 260;             // velocidade (unidades do mundo por segundo)
  const F = CA.F;              // a "lente": px da tela por unidade a 1 de distância (a mesma da faixa 360)
  const GIRO = 1.7;            // segundos do giro de 360°
  const ANEL_R = 46;           // raio dos anéis (unidades do mundo)
  const ANEL_LONGE = 1350;     // a que distância o anel aparece (~5 s até chegar nele)
  const ANEL_CADA = ESPACO_ANEIS;
  // a pilotagem dura o necessário para os anéis: o primeiro aparece 1,2 s depois de decolar, um a cada
  // ESPACO_ANEIS, cada um leva ANEL_LONGE / VEL para chegar, e sobra um respiro antes do Tony assumir
  const DURACAO = 1.2 + (N_ANEIS - 1) * ESPACO_ANEIS + ANEL_LONGE / VEL + 1.8;
  const ALT_MAX = 90;          // o quanto o avião pode subir/descer do nível (unidades)
  // o Tony (segundos contados a partir do fim da pilotagem): entra, fala, as mãos soltam o manche, a cena termina
  // (encurtado para metade, era 5,2 s: a fala "Agora eu assumo." tem o mesmo ritmo, só sem as esperas)
  const TONY = { entra: [0, 0.5], fala: 0.5, legenda: [0.5, 2.6], solta: [0.9, 1.7], fim: 2.7, orgulho: 1.3 };
  // a CUTSCENE no cockpit (os planos 5 a 8; os planos 1 a 4 são na cabine, cabine.js), em segundos desde a entrada:
  // 5 entrando pela porta, a vista abre e o sol bate no vidro; 6 o Tony gira a cadeira e fala; 7 o jogador senta,
  // afivela o cinto e põe o fone; 8 as faixas de cinema saem, as mãos vão ao manche e começa a exploração sentada
  // (encurtada para ~metade, era 17,6 s: a entrada pela porta e a aproximação mais curtas, sem as pausas entre um
  //  gesto e outro; a fala do Tony no mesmo ritmo, 22 letras/s, e o balão fica ~2,6 s na tela)
  //  portal: o batente passando; entra: a vista chegando perto; zoom: o close no Tony; flare: o sol no vidro
  const CENA = { portal: [0.2, 1.6], entra: 2.0, zoom: [1.6, 2.2], flare: [0.1, 0.9, 2.2, 3.0],
    vira: [1.9, 2.3], fala: 2.4, solta: 4.4, volta: [4.5, 5.0], viraDeVolta: [5.0, 5.4], senta: [5.1, 5.7], baixa: [5.9, 6.3],
    cinto: 6.6, sobe: [6.8, 7.2], fone: [7.3, 8.1], maos: [8.2, 8.7], fim: 9.1 };
  const FALA_CENA = 'Chegou na hora! A cadeira é sua.';
  // as sílabas de "A-go-ra eu as-su-mo." (início, duração, tom): a boca abre em cada uma
  const SILABAS = [[0, 0.13, 1.0], [0.15, 0.12, 1.12], [0.29, 0.14, 1.05], [0.47, 0.18, 1.2], [0.72, 0.12, 1.08], [0.86, 0.12, 1.0], [1.0, 0.26, 0.84]];

  /* ------------------------------------------------------------------ */
  /* Lá fora: o panorama de 360° (céu, sol, mar de nuvens), pintado uma vez */
  /* ------------------------------------------------------------------ */
  const CEU = ['#1e1630', '#3a1e48', '#682a52', '#a8323e', '#d8502e', '#f07a2a', '#f9a83a', '#fdd46a', '#fff3c0'];
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const CEU_RGB = CEU.map(rgb);
  // a terra vista por entre as nuvens (como o chão do GPS: mata, mata clara, pasto, serra, lago, rio) e a névoa da tarde
  const TERRA = ['#2c4a32', '#3c6038', '#6a7a3c', '#8a6a44', '#3a6ea8', '#4a88b8'].map(rgb), NEVOA = rgb('#d89a86');
  // um ruído suave (valores de 0 a 1, contínuo), para os buracos nas nuvens
  function vnoise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, h = (a, b) => DL.hash(a * 92821 + b * 68917 + 11);
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }
  const MAR = ['#fdeab0', '#f9c670', '#f2a04c', '#e2763a', '#c4503c', '#8a3448'].map(rgb);
  const PW = Math.round(Math.PI * 2 * F);   // a volta inteira (o panorama emenda nas pontas)
  const SOL_X = Math.round(PW / 2 - 0.2 * F); // o sol: um pouco à esquerda de quem olha para o rumo inicial
  function fazPanorama(D) {
    const W = PW, c = DL.mk(W, D), g = c.getContext('2d'), img = g.createImageData(W, D), d = img.data;
    const hy = D >> 1, sy = hy - 30;
    for (let y = 0, o = 0; y < D; y++) {
      for (let x = 0; x < W; x++, o += 4) {
        const dither = BAYER[(x & 3) + (y & 3) * 4] / 16 - 0.5;
        // distância (na volta) até a coluna do sol
        let ds = Math.abs(x - SOL_X); if (ds > W / 2) ds = W - ds;
        let col;
        if (y < hy) {
          const e = Math.min(1, (hy - y) / 250);
          const dx = ds / 260, dy = (y - sy) / 100, longe = Math.min(1, ds / (W * 0.4));
          const v = 8.3 - Math.pow(e, 0.55) * 8 - longe * 1.1 * (1 - e * 0.5) + 2.6 * Math.exp(-(dx * dx + dy * dy));
          col = CEU_RGB[clamp(Math.floor(v + dither * 0.7), 0, 8)];
        } else {
          const e = Math.min(1, (y - hy) / (D * 0.5));
          const ondas = Math.sin(x * (Math.PI * 2 / W) * 113 + Math.sin(y * 0.09) * 2) * 0.5 + Math.sin(x * (Math.PI * 2 / W) * 34 - y * 0.05) * 0.6;
          const dx = ds / (D * (0.05 + e * 0.5));
          const v = Math.pow(e, 0.6) * 5.2 + ondas * (0.4 + e * 1.2) - 1.6 * Math.exp(-dx * dx) * (1 - e) + Math.min(1, ds / (W * 0.4)) * 0.5;
          col = MAR[clamp(Math.floor(v + dither * 0.9), 0, 5)];
          // os buracos no mar de nuvens: lá embaixo, bem longe, a terra (a mata, os pastos, a serra, os rios e o lago
          // do GPS), apagada pela névoa da tarde. O chão é um plano 2600 unidades abaixo; cada pixel vira um ponto nele
          const el = (y - hy) / F;
          if (el > 0.015) {
            const r = 1100 / el, th = (x - W / 2) / F, gx = Math.sin(th) * r, gz = Math.cos(th) * r;
            const b = vnoise(gx / 2300, gz / 2300) * 0.65 + vnoise(gx / 800, gz / 800) * 0.35;
            const lim = 0.6 - e * 0.06;
            if (b > lim) {
              const t0 = TERRA[CA.chao ? CA.chao(gx, gz) : 1], nev = clamp(0.6 - e * 0.9, 0.12, 0.6);
              col = [0, 1, 2].map((c) => Math.round(t0[c] + (NEVOA[c] - t0[c]) * nev + dither * 10));
            } else if (b > lim - 0.025) col = MAR[0]; // a borda do buraco: o topo da nuvem pegando o sol
          }
        }
        d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    const A = DL.Arte;
    A.disc(g, SOL_X, sy, 17, 'rgba(255,226,140,0.35)'); A.disc(g, SOL_X, sy, 13, '#ffe7a0'); A.disc(g, SOL_X, sy, 10, '#fff8dc');
    R(g, 0, hy, W, 1, '#fff1c8');
    for (let x = 0; x < W; x += 2) { const s = Math.sin(x * 0.023) > 0; R(g, x, hy - 1 - (s ? Math.round(Math.abs(Math.sin(x * 0.11)) * 2) : 0), 2, s ? 3 : 1, '#fde2a0'); }
    // os topos das nuvens do mar (as do menu), em fileiras; cada uma é desenhada de novo do outro lado (emenda)
    const CM = DL.CeuMenu;
    if (CM) {
      const r = CM.rng(91);
      for (let j = 0; j < 13; j++) {
        const e = (j + 1) / 13, y = hy + 2 + Math.pow(e, 1.9) * D * 0.46, esc = 0.1 + e * 0.75;
        const pal = CM.PALETAS[e < 0.35 ? 0 : e < 0.7 ? 1 : 2], passo = Math.max(14, 150 * esc);
        for (let x = 0; x < W; x += passo * (0.7 + r() * 0.5)) {
          const [w, h] = CM.MODELOS[5 + Math.floor(r() * 5)];
          const spr = CM.fazNuvem(Math.floor(r() * 9999), Math.max(6, Math.round(w * esc)), Math.max(3, Math.round(h * esc)), pal)[0];
          const px = Math.round(x), py = Math.round(y - spr.height * 0.75);
          g.drawImage(spr, px, py);
          if (px + spr.width > W) g.drawImage(spr, px - W, py);
        }
      }
    }
    const out = DL.mk(W, D);
    out.getContext('2d').drawImage(c, 0, 0);
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* Nuvens em 3D (vêm na nossa direção) e os anéis de luz               */
  /* ------------------------------------------------------------------ */
  let SPR3 = null, ANEL = null;
  function fazSprites() {
    const CM = DL.CeuMenu;
    SPR3 = [];
    if (CM) CM.MODELOS.forEach(([w, h, l], i) => { for (const s of CM.fazNuvem(i * 53 + 7, w, h, CM.PALETAS[Math.max(1, Math.min(3, l + (i & 1)))])) SPR3.push(s); });
    // o anel: dourado, com volume (claro em cima, escuro embaixo) e um halo
    const r = 48, n = 2 * r + 9, c = DL.mk(n, n), g = c.getContext('2d'), m = n / 2;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = x + 0.5 - m, dy = y + 0.5 - m, d = Math.hypot(dx, dy), l = -dy / Math.max(1, d);
      let col = null;
      if (Math.abs(d - r) < 2.6) col = l > 0.5 ? '#fff6d2' : l > 0 ? '#ffd26a' : l > -0.5 ? '#ffb547' : '#e07a2a';
      else if (Math.abs(d - r) < 3.6) col = '#7a3a10';
      else if (Math.abs(d - r) < 7 && BAYER[(x & 3) + (y & 3) * 4] < 6 - Math.abs(d - r)) col = 'rgba(255,214,120,0.55)';
      if (col) R(g, x, y, 1, 1, col);
    }
    ANEL = c;
  }
  // projeção: posição no mundo → tela (em volta do olho, antes do giro); null se atrás
  function projeta(p, x, y, z) {
    const dx = x - p.x, dy = y - p.h, dz = z - p.z, cs = Math.cos(p.psi), sn = Math.sin(p.psi);
    const dir = dx * cs - dz * sn, fr = dx * sn + dz * cs;
    const cp = Math.cos(p.pitch), sp = Math.sin(p.pitch);
    const f2 = fr * cp + dy * sp, u2 = dy * cp - fr * sp;
    return { f: f2, sx: (dir / f2) * F, sy: (-u2 / f2) * F, k: F / f2, dir, up: u2 };
  }

  /* ------------------------------------------------------------------ */
  /* A tela                                                              */
  /* ------------------------------------------------------------------ */
  const V = { cw: 0, ch: 0, k: null, cv: null, g: null, pano: null, D: 0 };
  function monta(cw, ch) {
    if (V.k && V.cw === cw && V.ch === ch) return;
    V.cw = cw; V.ch = ch;
    V.k = CA.monta(cw, ch);
    V.cv = DL.mk(V.k.VW, V.k.VH); V.g = V.cv.getContext('2d'); V.g.imageSmoothingEnabled = false;
    // o panorama tem que cobrir a tela toda girando em volta do olho, mais a subida/descida do nariz e do olhar
    const ey = V.k.oy + 136, D = 2 * Math.ceil(Math.hypot(V.k.VW / 2, Math.max(ey, V.k.VH - ey))) + 2 * Math.round(Math.tan(0.4) * F) + 2 * CA.MU;
    if (!V.pano || V.D < D) { V.D = D; V.pano = fazPanorama(D); }
    if (!SPR3) fazSprites();
  }

  /* ------------------------------------------------------------------ */
  /* O estado: o avião, as entradas, as nuvens e os anéis                */
  /* ------------------------------------------------------------------ */
  const S = { t: 0, done: false, skipAt: null, fase: 'explora', fimT: null, v0: 0 };
  // o OLHAR (sentado, primeira pessoa): a = para onde a cabeça vira (rad, + = direita), b = para cima (+);
  // va / vb = a velocidade (a inércia ao soltar); arrasto = o ponteiro segurando a vista
  // o olhar: (a, b) é para onde a câmera aponta agora; (ta, tb) é para onde ela quer ir (o arrasto e as setas mexem no
  // alvo, e a câmera segue suave). va/vb: a velocidade do alvo (a inércia ao soltar)
  const OLHO = { a: 0, b: 0, ta: 0, tb: 0, va: 0, vb: 0, arrasto: null, porta: 0, hist: [] };
  // o ajuste do olhar (num lugar só): a sensibilidade do arrasto e das setas, o quanto a câmera "persegue" o alvo
  // (maior = mais grudada), o atrito da inércia e a mola dos limites de cima e de baixo
  const AJUSTE_OLHAR = { sens: 1.0, setas: 1.6, segue: 16, atrito: 3.2, mola: 11, borracha: 0.35 };
  const OLHA_CIMA = 0.30, OLHA_BAIXO = -0.25;     // o limite para cima e para baixo (rad)
  const P = { x: 0, z: 0, h: 0, psi: 0, roll: 0, pitch: 0, giro: 0, giroT: -1, mRoll: 0, mPuxa: 0 };
  const IN = { teclas: new Set(), toque: new Set(), giro: false, ultimo: -99, leme: { x: 0, y: 0 } };
  let NUV = [], ANEIS = [], BRILHOS = [];
  const rnd = (() => { let a = 2026; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
  // uma nuvem nova lá na frente (perto = espalhadas; longe = mais acima ou abaixo de nós)
  function nuvemNova(longe) {
    const dist = longe ? 600 + rnd() * 1900 : 2300 + rnd() * 400, lado = (rnd() * 2 - 1) * 1500;
    const camada = rnd(), alt = camada < 0.45 ? -150 - rnd() * 110 : camada < 0.8 ? 110 + rnd() * 160 : (rnd() * 2 - 1) * 60;
    const cs = Math.cos(P.psi), sn = Math.sin(P.psi);
    return { x: P.x + sn * dist + cs * lado, z: P.z + cs * dist - sn * lado, y: P.h * 0.5 + alt, img: SPR3[Math.floor(rnd() * SPR3.length)], tam: 180 + rnd() * 320 };
  }
  function anelNovo(i) {
    const cs = Math.cos(P.psi), sn = Math.sin(P.psi);
    // o primeiro bem na frente (para ensinar); depois cada vez mais para os lados e para cima/baixo
    const dif = Math.min(1, i / 4), lado = i === 0 ? 0 : (rnd() * 2 - 1) * 230 * dif, alt = i === 0 ? 0 : clamp(P.h + (rnd() * 2 - 1) * 70 * dif, -ALT_MAX + 20, ALT_MAX - 20);
    return { x: P.x + sn * ANEL_LONGE + cs * lado, z: P.z + cs * ANEL_LONGE - sn * lado, y: alt, vivo: true, pego: false, fAnt: ANEL_LONGE, i };
  }
  function reinicia() {
    Object.assign(P, { x: 0, z: 0, h: 0, psi: 0, roll: 0, pitch: 0, giro: 0, giroT: -1, mRoll: 0, mPuxa: 0 });
    NUV = []; ANEIS = []; BRILHOS = [];
    if (SPR3) for (let i = 0; i < 46; i++) NUV.push(nuvemNova(true));
    S.aneis = 0; S.pegos = 0; S.proxAnel = 1e9; // (o primeiro anel: logo depois de decolar, iniciaVoo())
  }

  // as entradas juntas: teclado (tudo ou nada, como antes) + o leme de toque (valores intermediários, -1..1).
  // ix: direita +; iy: puxar (nariz sobe) +
  function entradas() {
    const tem = (...c) => c.some((x) => IN.teclas.has(x) || IN.toque.has(x));
    let ix = (tem('ArrowRight', 'KeyD', 'dir') ? 1 : 0) - (tem('ArrowLeft', 'KeyA', 'esq') ? 1 : 0);
    let iy = (tem('ArrowDown', 'KeyS', 'puxa') ? 1 : 0) - (tem('ArrowUp', 'KeyW', 'empurra') ? 1 : 0);
    const G = giroAtivo() ? DL.GiroAviao.ler() : null;
    if (G && (G.x || G.y)) {
      const s = sensib();
      ix = clamp(ix + G.x * s, -1, 1);
      iy = clamp(iy + G.y * s, -1, 1);
    }
    if (IN.leme.x || IN.leme.y) {
      const s = sensib();
      ix = clamp(ix + IN.leme.x * s, -1, 1);
      iy = clamp(iy + IN.leme.y * s, -1, 1);
    }
    return { ix, iy };
  }
  // o jeito de pilotar DESTE voo no celular: 'leme' ou 'giro' (o padrão vem de Configurações → Avião)
  let MODO = 'leme';
  const giroAtivo = () => MODO === 'giro' && !!(DL.GiroAviao && DL.GiroAviao.ligado());
  // a sensibilidade escolhida nas Configurações (Avião): baixa 0,7 · média 1 · alta 1,4
  function sensib() {
    const Pr = DL.Prefs;
    if (!Pr || !Pr.ler || !Pr.SENSIB) return 1;
    return Pr.SENSIB[Pr.ler().sensib] || 1;
  }
  // do dedo no leme para o comando: uma zona morta no meio (tremida não mexe) e uma curva suave
  // (perto do centro, ajuste fino; na borda, comando inteiro)
  const LEME_MORTA = 0.1;
  function lemeValor(v) {
    const a = Math.abs(v);
    if (a <= LEME_MORTA) return 0;
    const k = Math.min(1, (a - LEME_MORTA) / (1 - LEME_MORTA));
    return Math.sign(v) * Math.pow(k, 1.4);
  }

  function simula(dt, pilotando) {
    const { ix, iy } = pilotando ? entradas() : { ix: 0, iy: 0 };
    if (ix || iy) IN.ultimo = S.t;
    // o giro de 360° (Espaço ou o botão): uma volta inteira, suave nas pontas
    if (pilotando && IN.giro && P.giroT < 0) { P.giroT = 0; som.giro(); VOO.giro = true; } // (um giro conta uma vez só)
    IN.giro = false;
    if (P.giroT >= 0) {
      P.giroT += dt;
      const k = clamp(P.giroT / GIRO, 0, 1);
      P.giro = Math.PI * 2 * k * k * (3 - 2 * k);
      if (k >= 1) { P.giroT = -1; P.giro = 0; }
    }
    // inclinação: segue o comando; solto, volta a zero
    P.roll = lerp(P.roll, ix * 0.55, Math.min(1, dt * 2.2));
    P.psi += Math.sin(P.roll) * 0.8 * dt;
    // arfagem: puxar levanta o nariz; solto, o avião volta sozinho para a altura de cruzeiro
    let alvo = iy ? iy * 0.26 : clamp(-P.h * 0.004, -0.1, 0.1);
    if (P.h > ALT_MAX - 20) alvo = Math.min(alvo, -(P.h - (ALT_MAX - 20)) * 0.012);
    if (P.h < -ALT_MAX + 20) alvo = Math.max(alvo, (-ALT_MAX + 20 - P.h) * 0.012);
    P.pitch = lerp(P.pitch, alvo, Math.min(1, dt * 1.9));
    P.h = clamp(P.h + Math.sin(P.pitch) * VEL * 0.5 * dt, -ALT_MAX, ALT_MAX);
    P.x += Math.sin(P.psi) * VEL * dt; P.z += Math.cos(P.psi) * VEL * dt;
    // o manche acompanha as mãos (no giro, todo para o lado)
    if (S.fase === 'voo') {
      P.mRoll = lerp(P.mRoll, P.giroT >= 0 ? 0.7 : ix * 0.5, Math.min(1, dt * 7));
      P.mPuxa = lerp(P.mPuxa, iy, Math.min(1, dt * 6));
    } else {
      // o piloto automático: o manche corrige sozinho (contra a inclinação e a arfagem) e faz ajustes pequenos
      P.mRoll = lerp(P.mRoll, clamp(-P.roll * 1.8, -0.5, 0.5) + Math.sin(S.t * 1.3) * 0.09 + Math.sin(S.t * 3.1) * 0.03, Math.min(1, dt * 4));
      P.mPuxa = lerp(P.mPuxa, clamp(-P.pitch * 4, -1, 1) + Math.sin(S.t * 0.9 + 1) * 0.18, Math.min(1, dt * 4));
    }
    // nuvens: as que ficaram para trás (ou longe demais para o lado) renascem lá na frente
    for (let i = 0; i < NUV.length; i++) {
      const n = NUV[i], q = projeta(P, n.x, n.y, n.z);
      if (q.f < (n.travessia ? -150 : 30) || Math.abs(q.dir) > 2600 || q.f > 3200) NUV[i] = nuvemNova(false);
    }
    // de vez em quando uma nuvem bem na nossa frente: a gente atravessa ela
    if ((S.fase === 'explora' || S.fase === 'voo') && S.t >= S.proxTravessia && SPR3) { NUV[0] = nuvemTravessia(); S.proxTravessia = S.t + 30 + rnd() * 15; }
    // anéis: aparecem um de cada vez; passou pelo plano do anel → pegou (se estava dentro) ou passou
    if (pilotando && S.aneis < N_ANEIS && S.t >= S.proxAnel) { ANEIS.push(anelNovo(S.aneis)); S.aneis++; S.proxAnel = S.t + ANEL_CADA; hud(); }
    for (const a of ANEIS) {
      if (!a.vivo) continue;
      const q = projeta(P, a.x, a.y, a.z);
      if (a.fAnt > 0 && q.f <= 0) {
        a.vivo = false;
        if (pilotando && Math.hypot(q.dir, q.up) < ANEL_R * 1.15) { a.pego = true; S.pegos++; som.anel(S.pegos); BRILHOS.push({ t: 0 }); hud(); VOO.anel = 'pego'; }
        else if (pilotando) VOO.anel = 'perdeu';
      }
      a.fAnt = q.f;
      if (q.f > 4000) { a.vivo = false; if (pilotando) VOO.anel = 'perdeu'; }
    }
    for (const b of BRILHOS) b.t += dt;
    BRILHOS = BRILHOS.filter((b) => b.t < 0.8);
    som.ajusta(P, S.fase === 'prepara' ? smooth(0, 3.4, S.t - S.prep0) : S.fase === 'voo' ? 1 - smooth(0, 2.5, S.t - S.v0) : 0, S.neblina || 0);
  }

  // o que os instrumentos mostram
  function leitura() {
    return {
      roll: P.roll + P.giro, pitch: P.pitch,
      // (os ponteiros tremem de leve, como os de verdade com a vibração do motor)
      vel: 250 - P.pitch * 160 + Math.sin(S.t * 7.3) * 0.7 + Math.sin(S.t * 13.1) * 0.4, alt: 12000 + P.h * 9 + Math.sin(S.t * 2.9) * 3, vs: Math.sin(P.pitch) * VEL * 0.5 * 25 + Math.sin(S.t * 5.7) * 12, t: S.t,
      rumo: ((90 + (P.psi * 180) / Math.PI) % 360 + 360) % 360, n1: 86 + Math.sin(S.t * 0.9) * 0.4 + Math.max(0, P.pitch) * 20, relogio: S.t + 23,
      fuel: 0.72 - S.t * 0.0008,
      // para o GPS: onde o avião está, para onde aponta, a inclinação (sem o giro) e a velocidade no mundo
      x: P.x, z: P.z, psi: P.psi, rollAviao: P.roll, velMundo: VEL, gpsZoom: EST.gpsZoom,
    };
  }

  // a boca do Tony falando: aberta no meio de cada sílaba, meio aberta nas pontas
  function bocaTony(u) {
    for (const [a, d] of SILABAS) if (u >= a && u < a + d) { const k = (u - a) / d; return k > 0.2 && k < 0.75 ? 2 : 1; }
    return 0;
  }

  /* ------------------------------------------------------------------ */
  /* Um quadro                                                           */
  /* ------------------------------------------------------------------ */
  function quadro(sc) {
    const cw = sc.canvas.width, ch = sc.canvas.height;
    monta(cw, ch);
    const k = V.k, g = V.g, VW = k.VW, VH = k.VH, t = S.t, s = leitura();
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    // o olhar: para onde a cabeça vira e sobe; sentado (fora do voo), a respiração e a vibração do motor, bem leves
    const voando = S.fase === 'voo' || S.fase === 'tony';
    // (a respiração e a vibração são contínuas: a parte fracionária do olhar vai para a ampliação, abaixo)
    const respira = voando ? 0 : Math.sin(t * 1.55) * 1.1 + Math.sin(t * 0.37) * 0.35 + (Math.sin(t * 29) * 0.18 + Math.sin(t * 41.3) * 0.12);
    const cc = S.fase === 'cena' ? camCena(t - S.c0) : null;
    // o olhar exato (fracionário) e o inteiro (a cena é desenhada no inteiro; a sobra desliza a imagem na ampliação)
    const sxE = (CA.PW >> 1) + OLHO.a * F - VW / 2, fyE = OLHO.b * F + respira + (cc ? cc.alto : 0);
    const sxv = Math.floor(sxE), fy = Math.floor(fyE);
    V.frac = cc ? [0, 0] : [sxE - sxv, fyE - fy];
    const a = (sxv + VW / 2 - (CA.PW >> 1)) / F; // (o céu gira com o mesmo ângulo inteiro: nada escorrega)
    // a profundidade: virando a cabeça, ela também se desloca um pouco (o pescoço): o que está perto (o manche,
    // as mãos, o Tony) anda mais; o que está longe (o céu) anda menos
    const desl = voando || cc ? 0 : Math.sin(angulo(OLHO.a, 0)), perto = voando || cc ? [0, 0] : [Math.round(-desl * 14), Math.round(-OLHO.b * 30)], longe = Math.round(desl * 6);
    V.perto = perto;
    const v = { a, fy, sxv, VW, VH };
    const fx = k.volta.SX0 - sxv;   // o x da frente (cockpit-arte.js) na tela
    V.vista = { fx, fy, sxv };
    // 1 lá fora, girando em volta do olho do piloto
    const tremor = Math.round(Math.sin(t * 23) * 0.6 + Math.sin(t * 37) * 0.4 + (P.giroT >= 0 ? Math.sin(t * 50) : 0));
    const ox = Math.round(VW / 2) + longe, oy = k.oy + 136 + fy + tremor, rollV = P.roll + P.giro;
    const cam = { x: P.x, z: P.z, h: P.h, psi: P.psi + a, pitch: P.pitch }; // (a câmera: o avião + o olhar)
    g.save();
    g.translate(ox, oy);
    g.rotate(-rollV);
    const D = V.D, hz = Math.round(Math.tan(P.pitch) * F);   // nariz para cima = o horizonte desce
    // fundo de segurança (se o panorama não cobrir: céu em cima, nuvens embaixo)
    g.fillStyle = CEU[0]; g.fillRect(-D, -D * 2, D * 2, D * 2 + hz);
    g.fillStyle = '#8a3448'; g.fillRect(-D, hz, D * 2, D * 2);
    // o panorama: a coluna para onde a cabeça aponta fica no meio da tela
    let col = (PW / 2 + cam.psi * F) % PW; if (col < 0) col += PW;
    const x0 = Math.round(-col), y0 = hz - (D >> 1);
    for (let x = x0 - PW; x < D; x += PW) if (x + PW > -D && x < D) g.drawImage(V.pano, x, y0);
    // onde o sol está na tela (para o reflexo na lente da cutscene)
    let dsol = SOL_X - col; if (dsol > PW / 2) dsol -= PW; if (dsol < -PW / 2) dsol += PW;
    V.sol = [ox + dsol, oy + hz - 30];
    // nuvens e anéis em 3D (de longe para perto)
    const lista = [];
    for (const n of NUV) { const q = projeta(cam, n.x, n.y, n.z); if (q.f > 40) lista.push({ q, n }); }
    for (const an of ANEIS) if (an.vivo) { const q = projeta(cam, an.x, an.y, an.z); if (q.f > 20) lista.push({ q, a: an }); }
    avesNaLista(lista, cam);
    // dentro da nuvem: quanto mais no meio dela, mais branco lá fora
    let neb = 0;
    for (const n of NUV) {
      if (!n.travessia) continue;
      const q = projeta(cam, n.x, n.y, n.z);
      if (q.f < 320 && q.f > -120 && Math.abs(q.dir) < n.tam * 0.42 && Math.abs(q.up) < n.tam * 0.2) neb = Math.max(neb, 1 - Math.abs(q.f - 100) / 220);
    }
    S.neblina = neb;
    lista.sort((p, q) => q.q.f - p.q.f);
    for (const it of lista) {
      const q = it.q;
      if (it.ave != null) {
        const w = Math.max(2, Math.round(9 * q.k * 0.9)), h = Math.max(1, Math.round((w * 5) / 9));
        if (w > 400) continue;
        g.drawImage(q.f > 900 ? nevoado(AVE[it.ave], 0.45) : q.f > 450 ? nevoado(AVE[it.ave], 0.22) : AVE[it.ave], Math.round(q.sx - w / 2), Math.round(q.sy - h / 2), w, h);
      } else if (it.n) {
        const w = Math.round(it.n.tam * q.k), h = Math.round((w * it.n.img.height) / it.n.img.width);
        if (w < 3 || w > 2600) continue;
        const x = Math.round(q.sx - w / 2), y = Math.round(q.sy - h * 0.7);
        if (x > D || x + w < -D || y > D || y + h < -D) continue;
        // perto demais: a nuvem fica transparente (passamos por ela)
        g.globalAlpha = clamp((q.f - 40) / 260, 0, 1) * clamp((3100 - q.f) / 500, 0, 1);
        // (a perspectiva do ar: quanto mais longe, mais a nuvem some na névoa quente do fim de tarde)
        g.drawImage(q.f > 2000 ? nevoado(it.n.img, 0.34) : q.f > 1200 ? nevoado(it.n.img, 0.17) : it.n.img, x, y, w, h);
        g.globalAlpha = 1;
      } else {
        const rr = ANEL_R * q.k, n = Math.round(((ANEL.width * rr) / 48));
        if (n < 4 || n > 3000) continue;
        g.globalAlpha = clamp((ANEL_LONGE + 100 - q.f) / 300, 0, 1);
        g.drawImage(ANEL, Math.round(q.sx - n / 2), Math.round(q.sy - n / 2), n, n);
        // o brilho pulsando
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha *= 0.25 + 0.15 * Math.sin(t * 6 + it.a.i);
        g.drawImage(ANEL, Math.round(q.sx - n * 0.55), Math.round(q.sy - n * 0.55), Math.round(n * 1.1), Math.round(n * 1.1));
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      }
    }
    // a neblina da nuvem que atravessamos: tudo lá fora branco-rosado, com uns fiapos passando rápido
    if (S.neblina > 0.01) {
      g.fillStyle = 'rgba(255,236,228,' + (0.88 * Math.min(1, S.neblina * 1.4)).toFixed(3) + ')'; g.fillRect(-D, -D, D * 2, D * 2);
      g.globalAlpha = Math.min(1, S.neblina * 1.6) * 0.6;
      for (let i = 0; i < 26; i++) { const a = i * 2.4, r = ((t * 260 + i * 97) % 520), x = Math.cos(a) * r, y = Math.sin(a) * r * 0.6; R(g, Math.round(x), Math.round(y), 2 + Math.round(r / 60), 1, '#ffffff'); }
      g.globalAlpha = 1;
    }
    g.restore();
    // 2 lá fora, preso ao avião: as asas e os motores (só aparecem pelas janelas dos lados)
    CV.asas(g, k, v, t);
    // a seta que aponta o próximo anel quando ele está fora da vista
    seta(g, k);
    // 3 os reflexos dos vidros, a volta toda (frente, laterais, fundo, teto e chão) e o que se mexe nela
    CV.vidros(g, k, v);
    CV.desenha(g, k, v);
    CV.vivos(g, k, v, { t, roll: rollV, porta: OLHO.porta, desenhaAtras: S.espia ? espiando : null, bebeu: EST.bebeu, semCaneca: S.t - EST.cafe < 1.9, brilhoFoto: (S.t - EST.foto) / 0.7 });
    // 4 a frente: instrumentos, luzes, manetes, cadeira e manche do copiloto, o Tony e o nosso manche
    if (fx + k.W > 0 && fx < VW) {
      g.save();
      g.translate(fx, fy);
      CA.instrumentos(g, k, s);
      acabamento(g, k, t);
      const tony = S.fase === 'tony' && S.tony0 != null ? t - S.tony0 : -1;
      k.inter.liga = EST.inter;
      CA.interruptores(g, k);
      CA.vermelho(g, k, t - EST.vermelho < 0.3, t - EST.vermelho < 2.4, t);
      // o rádio recebendo: a tela pisca verde
      if (t < EST.radioAte && EST.inter[3]) { g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(80,255,140,' + (0.08 + 0.06 * Math.sin(t * 20)).toFixed(3) + ')'; g.fillRect(k.radio.x, k.radio.y, k.radio.w, k.radio.h); g.globalCompositeOperation = 'source-over'; }
      CA.luzes(g, k, t, tony >= TONY.fala, S.fase === 'prepara' ? smooth(0.2, 3.0, t - S.prep0) : S.fase === 'voo' ? 1 : null);
      CA.manetes(g, k, 0.78 + Math.max(0, P.pitch) * 0.4);
      bobble(g, k, t);
      // as cadeiras (a do copiloto à direita, o braço da nossa à esquerda) e o manche do copiloto, que anda junto
      // a cadeira do copiloto, o Tony sentado nela (de perfil, virado para o painel) e o manche dele, na frente das pernas
      // (numa tela estreita, voando, o grupo chega para dentro da tela: o Tony sempre aparece no canto de baixo à direita)
      const sx = CA.xCadeira(k), dCo = voando || S.fase === 'cena' ? Math.min(0, VW - fx - (sx + 104)) : 0; // (o Tony em alta vai até ~36 px à direita do quadril)
      g.translate(dCo + perto[0], perto[1] >> 1);
      CA.cadeiras(g, k);
      if (DL.Tony) DL.Tony.desenha(g, sx + 68, k.oy + 316, estadoTony(t, tony));
      V.tonyCab = [fx + dCo + perto[0] + sx + 68 - 50, fy + (perto[1] >> 1) + k.oy + 316 - 100]; // (a cabeça do Tony na tela: o foco da câmera na cutscene)
      CA.mancheCo(g, k, P.mRoll, P.mPuxa);
      g.translate(-dCo - perto[0], -(perto[1] >> 1));
      const mexe = t - EST.manche < 1.3 ? Math.sin((t - EST.manche) * 17) * 0.4 * Math.exp(-(t - EST.manche) * 2.6) : 0;
      g.translate(perto[0], perto[1]);
      CA.manche(g, k, P.mRoll + mexe, P.mPuxa, tony >= 0 ? 1 - smooth(TONY.solta[0], TONY.solta[1], tony) : cc ? cc.maos : 1);
      g.translate(-perto[0], -perto[1]);
      CA.poeira(g, k, t);
      g.restore();
    }
    // o cinto afivelado no colo (aparece olhando para baixo), o reflexo do sol, o fone chegando e o batente da porta
    vinheta(g, VW, VH);
    piscaClique(g);
    realce(g);
    bebendo(g, VW, VH);
    // o alarme do botão vermelho: a cabine pisca vermelho
    if (t - EST.vermelho < 2.4 && (t * 6) % 1 < 0.5) { g.fillStyle = 'rgba(255,20,40,0.13)'; g.fillRect(0, 0, VW, VH); }
    if (cc || S.cinto) cinto(g, k, fx + k.hub.x + perto[0], k.H + 56 + fy + perto[1], cc ? cc.cinto : 1, cc ? cc.clique : 0);
    if (cc) { reflexo(g, VW, VH, cc.flare, t); fone(g, VW, VH, cc.fone); portal(g, VW, VH, cc.portal); }
    // o clarão dourado ao pegar um anel
    for (const b of BRILHOS) {
      const al = (1 - b.t / 0.8) * 0.35;
      g.fillStyle = 'rgba(255,214,120,' + al.toFixed(3) + ')';
      g.fillRect(0, 0, VW, k.painel + fy);
    }
    // entrada (do preto) e saída
    let preto = S.cenaVista ? 0 : 1 - smooth(0, 0.8, t);
    if (S.claro0 != null) preto = Math.max(preto, 1 - smooth(S.claro0, S.claro0 + 0.5, t));
    if (S.pula0 != null) preto = Math.max(preto, smooth(S.pula0, S.pula0 + 0.35, t));
    if (S.skipAt != null) preto = Math.max(preto, smooth(S.skipAt, S.skipAt + 0.4, t));
    // a cutscene entra do branco (a luz da porta aberta, no fim da cabine)
    if (cc) { const br = 1 - smooth(0.05, 1.0, t - S.c0); if (br > 0.003) { g.fillStyle = 'rgba(255,246,228,' + br.toFixed(3) + ')'; g.fillRect(0, 0, VW, VH); } }
    if (S.fimT != null) preto = Math.max(preto, smooth(S.fimT, S.fimT + 0.6, t));
    if (preto > 0.003) { g.fillStyle = 'rgba(0,0,0,' + preto.toFixed(3) + ')'; g.fillRect(0, 0, VW, VH); }
    // para a tela de verdade, ampliado com pixels nítidos; no começo a vista "assenta" (um zoom que volta)
    const o = sc.ctx;
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.imageSmoothingEnabled = false;
    if (cc) {
      // a câmera da cutscene: o zoom fica preso num ponto (o meio da tela ou a cabeça do Tony), que não sai do lugar
      const z = cc.zoom, sxp = cw / VW, syp = ch / VH, [px, py] = cc.foco || [VW / 2, VH / 2], [tx, ty] = cc.alvo || [px, py];
      // (o ponto foco da imagem vai parar no ponto alvo da tela; sem sair da imagem pelas bordas)
      const ox2 = clamp(tx * sxp - px * sxp * z, cw - cw * z, 0), oy2 = clamp(ty * syp - py * syp * z, ch - ch * z, 0);
      o.drawImage(V.cv, 0, 0, VW, VH, Math.round(ox2), Math.round(oy2), Math.round(cw * z), Math.round(ch * z));
    } else {
      const z = S.cenaVista ? 1 : 1 + 0.07 * (1 - smooth(0, INTRO, t)), dw = cw * z, dh = ch * z;
      // (a sobra fracionária do olhar desliza a imagem de leve: o recorte começa na fração e tem 1 px a menos)
      const [qx, qy] = V.frac || [0, 0];
      o.drawImage(V.cv, qx, qy, VW - 1, VH - 1, Math.round((cw - dw) / 2), Math.round((ch - dh) * 0.35), Math.round(dw), Math.round(dh));
    }
  }
  /* ---------- o Tony: o que ele faz em cada momento (as falas do voo vêm na etapa das falas) ---------- */
  const TV = { olhaAte: 0, proxOlha: 5, gesto: 'nada', gestoAte: 0, proxGesto: 9 };
  function estadoTony(t, tony) {
    const pisca = (t % 3.7) > 3.58 || ((t + 1.3) % 11) < 0.1;
    // voando, ele fica maior (mais perto da câmera): o canto de baixo à direita é dele (numa tela estreita, de pé,
    // fica do tamanho normal para não tapar os instrumentos)
    const e = { t, pisca, respira: (t * 0.28) % 1, inclina: P.roll, cabeca: 'perfil', expr: 'normal', gesto: 'nada', boca: 0, escala: (S.fase === 'voo' || S.fase === 'tony') && V.cv && V.cv.width > 520 ? 1.3 : 1 };
    if (S.fase === 'cena') {
      // a cutscene: de perfil mexendo no painel; gira a cadeira, fala apontando a cadeira do jogador, joinha e gira de volta
      const s = t - S.c0, [v0, v1] = CENA.vira, [w0, w1] = CENA.viraDeVolta;
      e.expr = 'normal';
      if (s >= v0 && s < v1) { e.vira = (s - v0) / (v1 - v0); if (e.vira > 0.5) { e.cabeca = 'frente'; e.expr = 'feliz'; } }
      else if (s >= v1 && s < w0) {
        e.cabeca = 'frente'; e.expr = 'feliz';
        const n = (s - CENA.fala) * 22;
        if (n > 0 && n < FALA_CENA.length + 1) e.boca = DL.Tony.boca(FALA_CENA, n);
        if (n > 17 && s < CENA.solta) e.gesto = 'aponta';
        else if (s >= CENA.solta) e.gesto = 'joinha';
      } else if (s >= w0 && s < w1) { e.vira = (s - w0) / (w1 - w0); if (e.vira < 0.5) { e.cabeca = 'frente'; e.expr = 'feliz'; } }
    } else if (FALA && FALA.tony && S.t >= FALA.t0 && S.fase !== 'tony') {
      // falando (o que o jogador clicou, os pássaros, a contagem): vira para o jogador, a boca segue o texto
      const n = (S.t - FALA.t0) * 24;
      e.cabeca = 'frente'; e.expr = FALA.expr; e.gesto = FALA.gesto; e.quadro = Math.floor(t * 6) % 2;
      if (n < FALA.txt.length + 1) e.boca = DL.Tony.boca(FALA.txt, n);
      if (S.fase === 'voo') { e.cabeca = 'perfil'; }
    } else if (S.fase === 'explora' || S.fase === 'prepara') {
      // sentado, à vontade: olha pela janela e de vez em quando vira para o jogador (feliz) ou faz joinha
      if (t >= TV.proxOlha) { TV.olhaAte = t + 2.6; TV.proxOlha = t + 6 + DL.hash(Math.floor(t)) * 5; }
      if (t >= TV.proxGesto) { TV.gesto = DL.hash(Math.floor(t) + 7) > 0.5 ? 'joinha' : 'acena'; TV.gestoAte = t + 1.6; TV.proxGesto = t + 13 + DL.hash(Math.floor(t) + 3) * 6; }
      if (t < TV.olhaAte) { e.cabeca = 'frente'; e.expr = 'feliz'; }
      if (t < TV.gestoAte) { e.gesto = TV.gesto; e.cabeca = 'frente'; e.expr = 'feliz'; e.quadro = Math.floor(t * 6) % 2; }
    } else if (S.fase === 'voo') {
      // pilotando: de perfil, de olho lá fora; no giro de 360° ele se segura no banco
      e.expr = 'focado';
      if (P.giroT >= 0) { e.expr = 'assustado'; e.gesto = 'segura'; e.inclina = Math.sin(P.giro) * 0.6; }
    } else if (tony >= 0) {
      // "Agora eu assumo.": vira para o jogador, fala (a boca segue as sílabas) e faz joinha
      e.cabeca = 'frente'; e.expr = tony < TONY.fala + TONY.orgulho ? 'normal' : 'orgulhoso';
      e.boca = [0, 1, 2][bocaTony(tony - TONY.fala)];
      if (tony > TONY.fala + TONY.orgulho - 0.1) e.gesto = 'joinha';
    }
    return e;
  }
  // a comissária espiando pela porta de vez em quando (sentado, explorando): a porta abre um pouco, ela acena e fecha
  const ESPIA = { prox: 14, t0: -1, dur: 5.2 };
  function espia(t) {
    if (S.fase !== 'explora') { if (ESPIA.t0 < 0) { OLHO.porta = 0; S.espia = false; return; } }
    if (ESPIA.t0 < 0 && S.fase === 'explora' && t >= ESPIA.prox) { ESPIA.t0 = t; som.porta(); }
    if (ESPIA.t0 < 0) return;
    const u = t - ESPIA.t0;
    OLHO.porta = 0.75 * smooth(0, 0.7, u) * (1 - smooth(ESPIA.dur - 0.8, ESPIA.dur, u));
    S.espia = u > 0.35 && u < ESPIA.dur - 0.4;
    if (u >= ESPIA.dur) { ESPIA.t0 = -1; ESPIA.prox = t + 26 + DL.hash(Math.floor(t)) * 14; OLHO.porta = 0; S.espia = false; }
  }
  function espiando(g, x, y, w, h) {
    if (!DL.Tony) return;
    const u = S.t - ESPIA.t0, entra = smooth(0.35, 0.9, u) * (1 - smooth(ESPIA.dur - 0.9, ESPIA.dur - 0.4, u));
    // ela entra pela esquerda da fresta e para no meio dela (a fresta é a parte da porta já aberta)
    const fresta = Math.round(OLHO.porta * (CV.PORTA * 2 - 10));
    // o mesmo boneco do corredor (o padrão do jogo), só com o pixel maior: acena "oi" e pisca
    const L = DL.Cabine && DL.Cabine.LOOK_COMISSARIA, E = 5;
    if (!L) return;
    const acena = u > 1.2 && u < 3.6, pose = acena ? ((S.t * 2.2) % 1 < 0.5 ? 'wave' : 'waveB') : 'idle';
    const chave = pose + ((S.t % 2.9) > 2.78 ? 1 : 0);
    const img = espiando.cache[chave] || (espiando.cache[chave] = DL.charFrame(L, 'down', pose, chave.endsWith('1')));
    const liso = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
    g.drawImage(img, x - 110 + Math.round(entra * (40 + fresta * 0.58)), y + 60, img.width * E, img.height * E);
    g.imageSmoothingEnabled = liso;
  }
  espiando.cache = {};
  /* ------------------------------------------------------------------ */
  /* SENTADO, EXPLORANDO: as coisas que dá para clicar (com o nome ao passar o mouse), as falas do Tony,  */
  /* os pássaros e a nuvem que a gente atravessa de vez em quando                                        */
  /* ------------------------------------------------------------------ */
  // o estado das coisas da cabine (interruptores, o botão vermelho, o café, o zoom do GPS...)
  const EST = { pisca: null, bob: 0, bobV: 0, inter: [true, false, true, true], vermelho: -9, gpsAte: -9, gpsZoom: 1, radioAte: -9, cafe: -9, bebeu: 0, foto: -9, manche: -9, cliquesTony: [], toque: null, toqueAte: 0 };
  const INT = { hover: null, x: 0, y: 0 };
  // as falas (do Tony ou do rádio) num balão; FILA guarda as que vêm depois (com hora marcada)
  let FALA = null;
  const FILA = [];
  function diz(txt, o) {
    o = o || {};
    FALA = { txt, t0: S.t + (o.atraso || 0), dur: o.dur || txt.length / 24 + 2.3, quem: o.quem || 'Tony · o comandante', tony: o.tony !== false, expr: o.expr || 'feliz', gesto: o.gesto || 'nada' };
    BALAO.txt = null; // (o balão recomeça)
  }
  const depois = (seg, txt, o) => FILA.push({ em: S.t + seg, txt, o });
  // escolhe da lista sem repetir a última
  function sorteia(lista, chave) {
    const ult = sorteia.ult[chave];
    let i = Math.floor(rnd() * lista.length);
    if (lista.length > 1 && i === ult) i = (i + 1) % lista.length;
    sorteia.ult[chave] = i;
    return lista[i];
  }
  sorteia.ult = {};
  const FALAS_X = {
    tony: ['Oi! Pode explorar à vontade, eu fico de olho no painel.', 'Esse avião é da Trivento Educação. Bonito, né?', 'Quando quiser decolar, é só apertar INICIAR VOO.', 'Voo há doze anos e esse pôr do sol ainda me pega.', 'Já provou o café? Fui eu que passei!', 'Lá embaixo é a Serra Dourada. Depois a gente passa perto.', 'Sabia que a 12 mil pés o ar lá fora tá abaixo de zero?', 'Meu primeiro voo foi num teco-teco. Tremia mais que eu!', 'Se apertar algum botão errado, eu finjo que não vi.', 'Pilotar é 90% olhar o painel e 10% admirar a vista.', 'A comissária jura que eu ronco no piloto automático. Mentira!', 'Respira fundo: lá na frente tem uns anéis pra gente passar.', 'Tá vendo aquela nuvem? Parece um pão de queijo.', 'Eu confio em você, piloto. Mais ou menos.', 'Fone ajustado? Então tá tudo pronto.', 'Quando eu era criança, eu desenhava aviões no caderno.', 'Esse painel parece complicado, mas cada coisa tem seu lugar.', 'Já contei que eu tenho medo de altura? Brincadeira!'],
    gps: ['A linha rosa é a nossa rota: da Serra Dourada até Canaã dos Carajás.', 'O aviãozinho no meio somos nós. O losango piscando é Canaã!', 'Os círculos azuis marcam 10 e 20 milhas. O tempo até lá aparece embaixo.', 'O verde do mapa é mata. O azul é rio. Lindo daqui de cima!', 'Se a gente sair da linha rosa, eu reclamo, hein!', 'GPS é o melhor amigo do piloto. Depois de mim, claro.'],
    radio: ['Trivento 2026, Centro Carajás: mantenha nível 120. Céu limpo até o destino.', 'Atenção, Trivento 2026: bando de pássaros reportado no nível 115.', 'Trivento 2026, bem-vindos ao espaço aéreo de Carajás. Bom voo!', 'Trivento 2026, vento de través fraco no destino. Pista livre.', 'Trivento 2026, confirme passageiros a bordo. … Copiado, obrigado!', 'Atenção todas as aeronaves: pôr do sol espetacular no setor leste.'],
    foto: ['Essa é a minha turma no lago de Canaã. Bons tempos!', 'Olha a comissária do meu lado! A gente voa junto faz anos.', 'Um dia essa foto vai ter você também, piloto!', 'Repara no meu cabelo: penteado de 2010, nunca mudei.', 'Essa foto viaja comigo em todo voo. Dá sorte!'],
    manche: ['Calma, calma! O voo ainda não começou.', 'Segura a emoção! Primeiro aperta INICIAR VOO.', 'Ei, o piloto automático tá ligado. Aperta INICIAR VOO quando quiser.', 'Opa! Mão firme, mas só depois da decolagem.', 'Gostou de segurar, né? Daqui a pouco é sua vez de verdade.'],
    cafe: ['Café passado na hora!', 'Bom, né? É da Serra Dourada.', 'Cuidado que tá quente!', 'Café de avião que presta: raridade!', 'Não derrama no painel, por favor!'],
    radar: ['O radar mostra o tempo lá na frente. Hoje tá limpinho.', 'Esses pontinhos verdes? Só umas nuvens leves.', 'Se aparecer vermelho aí, a gente desvia. Hoje não vai.'],
    instrumento: ['Esse é o horizonte artificial: mostra se a asa tá reta.', 'À esquerda, a velocidade. À direita, a altitude. 12 mil pés!', 'Os relógios redondos são os mais confiáveis. Nunca falham.'],
    manetes: ['As manetes controlam a potência dos motores. Deixa comigo por enquanto!', 'Empurrar pra frente: mais força. Puxar: menos.', 'Os dois motores tão redondinhos. Escuta esse som!'],
    plano: ['O plano de voo: saímos de SBMA e vamos pra SBCJ, a 12 mil pés.', 'Tá assinado embaixo: TONY. Organização é tudo!', 'Esse plano eu fiz ontem à noite, com café.'],
    extintor: ['Esse é o extintor. Tomara que a gente nunca precise.', 'O ponteiro tá no verde: carregadinho!', 'Treinei com ele a semana passada. Eu sou o herói do incêndio!'],
    garrafa: ['Água é importante! Avião resseca a gente.', 'Minha garrafinha. Não pega que é minha!', 'Hidratação em dia, piloto?'],
    datalab: ['Esse adesivo é do DataLab! Lugar de gente que gosta de código.', 'Já foi no DataLab? Lá eu aprendi a programar o meu GPS.', 'A pontinha tá descolando. Não mexe, que é estilo!'],
    bussola: ['A bússola magnética: funciona até sem energia nenhuma!', 'Rumo 090: leste. A gente tá indo direto pro sol nascer… quer dizer, se pôr.', 'Bússola antiga, mas nunca mentiu pra mim.'],
    o2: ['Teste do oxigênio: luz verde, tudo certo!', 'A máscara cai sozinha se precisar. Hoje não vai precisar.', 'Ouviu o chiado? É o oxigênio funcionando.'],
    micro: ['Senhoras e senhores, aqui é o comandante Tony: céu limpo até Canaã!', 'Atenção, cabine: o café do comandante acabou. Repito: acabou.', 'Pessoal lá atrás, olhem pela janela da esquerda: que pôr do sol!'],
    disjuntores: ['Opa! Disjuntor não é brinquedo… deixa que eu arrumo.', 'Cada um desses protege um sistema. Tudo no lugar!', 'Se um desses saltar, a gente religa com calma.'],
    coletes: ['Os coletes salva-vidas. Embaixo da gente só tem mata, mas a regra é a regra!', 'Coletes amarelos: combinam com o pôr do sol.', 'Um colete por pessoa. Até pra mim!'],
    cartas: ['As cartas de navegação. O GPS é ótimo, mas papel não descarrega!', 'Aí tem o mapa de todos os aeroportos da região.', 'Uma vez eu me perdi lendo essas cartas. Brincadeira!'],
    trava: ['Chamou a comissária? Ela já vem!', 'Esse painel trava a porta da cabine. Segurança em primeiro lugar.', 'Só quem tem o código abre essa porta.'],
    bobble: ['Esse é o Biscoito, meu mascote! Ele balança em toda turbulência.', 'Não para de balançar a cabeça, né? Concorda com tudo!', 'O Biscoito já voou mais que muito piloto por aí.', 'Hahaha, ele adora quando você mexe nele!'],
    sozinho: ['Que vista, hein?', 'Tudo tranquilo por aqui.', 'Quando quiser, é só apertar INICIAR VOO.', 'Explora à vontade, tem muita coisa pra clicar.', 'Hmm… cheiro de café.', 'Olha o sol baixando ali na frente.', 'Já reparou no extintor lá atrás? Clica nele!', 'Esse radar tá bonito hoje, dá uma olhada.'],
  };
  // as coisas clicáveis: na frente (f: em px da arte da frente) ou na volta (v: em px da faixa)
  const ALVOS = [
    ...[0, 1, 2, 3].map((i) => ({ id: 'inter' + i, nome: () => 'Interruptor ' + ['das luzes', 'anti-gelo', 'da bomba', 'do rádio'][i] + (EST.inter[i] ? ' (ligado)' : ' (desligado)'), f: (k) => [k.inter.x + (i % 2) * 26 - 2, k.inter.y + (i >> 1) * 25 - 2, 24, 24] })),
    { id: 'vermelho', nome: () => 'Botão vermelho', f: (k) => [k.vermelho.x - 15, k.vermelho.y - 12, 30, 30] },
    { id: 'gps', nome: () => 'GPS', f: (k) => [k.nd.x - 2, k.nd.y - 2, k.nd.w + 4, k.nd.h + 4] },
    { id: 'radio', nome: () => 'Rádio', f: (k) => [k.radio.x - 2, k.radio.y - 2, k.radio.w + 4, k.radio.h + 4] },
    { id: 'manche', nome: () => 'Manche', f: (k) => [k.hub.x - 84, k.hub.y - 26, 168, 42] },
    { id: 'radar', nome: () => 'Radar do tempo', f: (k) => [k.radar.x - k.radar.r - 2, k.radar.y - k.radar.r - 2, k.radar.r * 2 + 4, k.radar.r * 2 + 4] },
    { id: 'instrumento', nome: () => 'Instrumentos de voo', f: (k) => [k.vel.x - k.vel.r - 2, k.hor.y - k.hor.r - 2, k.alt.x - k.vel.x + k.vel.r * 2 + 4, k.hor.r * 2 + 4] },
    { id: 'bobble', nome: () => 'Biscoito, o mascote', f: (k) => { const b = bobblePos(k); return [b.x - 8, b.y - 20, 17, 22]; } },
    { id: 'bussola', nome: () => 'Bússola magnética', f: (k) => [k.bussolaMag.x - 14, k.bussolaMag.y - 6, 29, 23] },
    { id: 'manetes', nome: () => 'Manetes dos motores', f: (k) => [k.pedestal.x + 14, k.pedestal.y, 56, k.H - k.pedestal.y] },
    { id: 'tony', nome: () => 'Tony, o comandante', f: (k) => { const sx = CA.xCadeira(k); return [sx + 68 - 66, k.oy + 316 - 142, 96, 160]; } },
    { id: 'cafe', nome: () => (EST.bebeu > 0.99 ? 'Caneca (vazia)' : 'Café'), v: (k) => CV.pontos(k).caneca },
    { id: 'foto', nome: () => 'Foto', v: (k) => CV.pontos(k).foto },
    { id: 'plano', nome: () => 'Plano de voo', v: (k) => CV.pontos(k).plano },
    { id: 'extintor', nome: () => 'Extintor', v: (k) => CV.pontos(k).extintor },
    { id: 'garrafa', nome: () => 'Garrafa do Tony', v: (k) => CV.pontos(k).garrafa },
    { id: 'datalab', nome: () => 'Adesivo do DataLab', v: (k) => CV.pontos(k).datalab },
    { id: 'o2', nome: () => 'Teste do oxigênio', v: (k) => CV.pontos(k).o2 },
    { id: 'micro', nome: () => 'Microfone (alto-falante)', v: (k) => CV.pontos(k).micro },
    { id: 'disjuntores', nome: () => 'Disjuntores', v: (k) => CV.pontos(k).disjuntores },
    { id: 'coletes', nome: () => 'Armário dos coletes', v: (k) => CV.pontos(k).coletes },
    { id: 'cartas', nome: () => 'Cartas de navegação', v: (k) => CV.pontos(k).cartas },
    { id: 'trava', nome: () => 'Trava da porta', v: (k) => CV.pontos(k).trava },
  ];
  // os retângulos na tela (V.cv) de um alvo (pode ser mais de um: a volta dá a volta)
  function retangulos(a) {
    const k = V.k, w = V.vista; if (!k || !w) return [];
    if (a.f) {
      const [x, y, ww, hh] = a.f(k), p = V.perto || [0, 0], d = a.id === 'manche' ? p : a.id === 'tony' ? [p[0], p[1] >> 1] : [0, 0];
      return [[x + w.fx + d[0], y + w.fy + d[1], ww, hh]];
    }
    const r = a.v(k), out = [];
    for (const off of [0, -PW, PW]) { const x = r.x + off - w.sxv; if (x + r.w > 0 && x < k.VW) out.push([x, r.y + w.fy, r.w, r.h]); }
    return out;
  }
  function acha(px, py) {
    for (const a of ALVOS) for (const [x, y, w, h] of retangulos(a)) if (px >= x && px < x + w && py >= y && py < y + h) return a;
    return null;
  }
  // do ponteiro (px da página) para a tela do cockpit (V.cv)
  function naCv(cx, cy) {
    const tela = $('game'); if (!tela || !V.k) return null;
    const r = tela.getBoundingClientRect();
    return [((cx - r.left) / r.width) * V.k.VW, ((cy - r.top) / r.height) * V.k.VH];
  }
  // o nome do que está embaixo do mouse (uma etiqueta perto do ponteiro)
  function etiqueta(a, cx, cy) {
    let el = $('ckAlvo');
    if (!a) { if (el) el.classList.remove('is-on'); document.body.classList.remove('ck-aponta'); return; }
    if (!el) { el = document.createElement('div'); el.id = 'ckAlvo'; el.className = 'ck-alvo'; document.body.appendChild(el); }
    el.textContent = a.nome();
    el.style.left = Math.round(cx + 16) + 'px'; el.style.top = Math.round(cy + 18) + 'px';
    el.classList.add('is-on');
    document.body.classList.add('ck-aponta');
  }
  function paira(ev) {
    if (S.fase !== 'explora' || OLHO.arrasto || ev.pointerType !== 'mouse') return;
    const p = naCv(ev.clientX, ev.clientY);
    INT.hover = p ? acha(p[0], p[1]) : null; INT.x = ev.clientX; INT.y = ev.clientY;
    etiqueta(INT.hover, ev.clientX, ev.clientY);
  }
  // um clique (ou toque) sem arrastar
  function clique(cx, cy, toque) {
    if (S.fase !== 'explora') return;
    const p = naCv(cx, cy), a = p ? acha(p[0], p[1]) : null;
    if (!a) return;
    EST.toque = a; EST.toqueAte = S.t + (toque ? 0.9 : 0.25);
    if (toque) { etiqueta(a, cx, cy - 60); clearTimeout(clique.tm); clique.tm = setTimeout(() => { if (!INT.hover) etiqueta(null); }, 1100); }
    age(a.id);
  }
  function age(id) {
    if (id.indexOf('inter') === 0) {
      const i = +id.slice(5); EST.inter[i] = !EST.inter[i]; som.tecla(EST.inter[i]);
      if (i === 3 && !EST.inter[3]) diz('Sem rádio a gente fica sem ouvir o controle, hein!', { expr: 'preocupado' });
      return;
    }
    if (id === 'vermelho') {
      if (S.t - EST.vermelho < 3.5) return;
      EST.vermelho = S.t; som.alarme();
      diz('Esse não!!', { expr: 'assustado', gesto: 'segura', dur: 1.7 });
      FILA.length = 0; depois(1.8, 'Ufa… esse é o botão de emergência. Melhor deixar ele quietinho, tá?', { expr: 'preocupado' });
      return;
    }
    if (id === 'gps') { EST.gpsAte = S.t + 5.5; som.bipe(); diz(sorteia(FALAS_X.gps, 'gps'), { gesto: 'aponta' }); return; }
    if (id === 'radio') {
      EST.radioAte = S.t + 4.5; som.estatica();
      if (!EST.inter[3]) { diz('O rádio está desligado. Liga o interruptor do rádio!', { gesto: 'aponta' }); return; }
      diz(sorteia(FALAS_X.radio, 'radio'), { quem: 'Rádio · 121.50', tony: false, atraso: 0.5, dur: 5 });
      return;
    }
    if (id === 'cafe') {
      if (S.t - EST.cafe < 2) return;
      if (EST.bebeu > 0.99) { diz('A caneca tá vazia… depois eu passo mais!', { expr: 'semGraca' }); return; }
      EST.cafe = S.t; som.gole();
      if (EST.bebeu > 0.6) depois(1.9, 'Acabou o café? Depois eu passo mais!', { expr: 'feliz' });
      else if (rnd() < 0.6) depois(1.9, sorteia(FALAS_X.cafe, 'cafe'), { expr: 'feliz', gesto: 'joinha' });
      return;
    }
    if (id === 'foto') { EST.foto = S.t; som.papel(); diz(sorteia(FALAS_X.foto, 'foto'), { expr: 'orgulhoso' }); return; }
    if (['o2', 'micro', 'disjuntores', 'coletes', 'cartas', 'trava', 'bussola', 'bobble'].includes(id)) EST.pisca = { id, t: S.t };
    if (id === 'bobble') { EST.bobV += 9 * (rnd() < 0.5 ? -1 : 1); som.tecla(true); diz(sorteia(FALAS_X.bobble, 'bobble'), { expr: 'feliz' }); return; }
    if (id === 'bussola') { som.tecla(false); diz(sorteia(FALAS_X.bussola, 'bussola'), { gesto: 'aponta' }); return; }
    if (id === 'o2') { som.estatica(); diz(sorteia(FALAS_X.o2, 'o2'), { expr: 'focado', gesto: 'joinha', atraso: 0.4 }); return; }
    if (id === 'micro') { som.bipe(); diz(sorteia(FALAS_X.micro, 'micro'), { quem: 'Tony · no alto-falante', expr: 'orgulhoso', atraso: 0.3, dur: 4.6 }); return; }
    if (id === 'disjuntores') { som.tecla(false); diz(sorteia(FALAS_X.disjuntores, 'disjuntores'), { expr: 'preocupado' }); return; }
    if (id === 'coletes' || id === 'cartas') { som.papel(); diz(sorteia(FALAS_X[id], id), { expr: 'feliz' }); return; }
    if (id === 'trava') {
      som.bipe();
      if (ESPIA.t0 < 0) { ESPIA.t0 = S.t; som.porta(); diz(FALAS_X.trava[0], { expr: 'feliz', gesto: 'aponta' }); }
      else diz(sorteia(FALAS_X.trava.slice(1), 'trava'), { expr: 'focado' });
      return;
    }
    if (id === 'radar') { som.bipe(); diz(sorteia(FALAS_X.radar, 'radar'), { gesto: 'aponta' }); return; }
    if (id === 'instrumento') { som.tecla(true); diz(sorteia(FALAS_X.instrumento, 'instrumento'), { gesto: 'aponta', expr: 'focado' }); return; }
    if (id === 'manetes') { som.cadeira(); diz(sorteia(FALAS_X.manetes, 'manetes'), { expr: 'surpreso', gesto: 'segura' }); return; }
    if (id === 'plano') { som.papel(); diz(sorteia(FALAS_X.plano, 'plano'), { expr: 'orgulhoso' }); return; }
    if (id === 'extintor') { som.tecla(false); diz(sorteia(FALAS_X.extintor, 'extintor'), { expr: 'preocupado' }); return; }
    if (id === 'garrafa') { som.gole(); diz(sorteia(FALAS_X.garrafa, 'garrafa'), { expr: 'feliz', gesto: 'joinha' }); return; }
    if (id === 'datalab') { som.papel(); diz(sorteia(FALAS_X.datalab, 'datalab'), { expr: 'animado', gesto: 'joinha' }); return; }
    if (id === 'manche') { EST.manche = S.t; som.cadeira(); diz(sorteia(FALAS_X.manche, 'manche'), { expr: 'surpreso' }); return; }
    if (id === 'tony') {
      EST.cliquesTony = EST.cliquesTony.filter((x) => S.t - x < 9); EST.cliquesTony.push(S.t);
      if (EST.cliquesTony.length >= 5) { EST.cliquesTony = []; diz('Ei… assim eu fico sem graça!', { expr: 'semGraca' }); return; }
      diz(sorteia(FALAS_X.tony, 'tony'), { expr: 'feliz', gesto: rnd() < 0.3 ? 'joinha' : 'nada' });
    }
  }
  /* ---------- as falas do Tony no voo ---------- */
  // prioridade: perigo (muito alto/baixo, fora da rota) > giro > anel (e voltou para a rota) > conversa.
  // Uma fala só interrompe outra de prioridade menor ou igual; cada tipo tem um tempo de espera; nunca repete a última
  const FALAS_VOO = {
    giro: ['Uaaaau! Segura firme!', 'Isso não tava no plano de voo!!', 'Meu café! Meu café!', 'De novo?! Tô ficando tonto!', 'Que manobra! Quem te ensinou isso?', 'Aaaah! O mundo tá de cabeça pra baixo!'],
    tonto: ['Ufa… tudo ainda tá girando…', 'Acho que deixei meu estômago lá atrás.', 'Tá… foi divertido. Mas avisa antes!', 'Biscoito, você tá bem?'],
    fora: ['Ei, a rota é pro outro lado!', 'Saímos da linha rosa do GPS!', 'Volta pra rota, piloto! Canaã é pra lá.', 'Hmm… acho que a gente tá indo pra outro estado.', 'Olha o GPS: a linha rosa ficou pra trás!'],
    voltou: ['Isso, de volta na rota!', 'Agora sim, na linha rosa.', 'Boa correção!', 'Rota certinha de novo. Ufa!'],
    alto: ['Muito alto! Desce um pouco!', 'Cuidado, tá subindo demais!', 'Ei, ei, devagar com esse nariz!', 'Lá em cima o ar é fino, desce!'],
    baixo: ['Baixo demais! Puxa o manche!', 'Opa, opa! Sobe um pouquinho!', 'Tá perto das nuvens de baixo, sobe!', 'Nariz pra cima, piloto!'],
    pego: ['Na mosca!', 'Passou certinho!', 'Esse foi lindo!', 'Mais um! Tá voando bonito!', 'É assim que se faz!', 'Biscoito aprovou!'],
    perdeu: ['Ih, passou do lado!', 'Quase! O próximo você pega.', 'Esse escapou… foco no próximo!', 'Mira no meio do anel!', 'Tranquilo, ainda tem mais.'],
    conversa: ['Olha esse céu, que lindo!', 'Tá pilotando muito bem!', 'Lá embaixo dá pra ver a serra.', 'Mais uns minutinhos e chegamos.', 'Sente o vento? Isso é voar!', 'O motor tá cantando bonito hoje.', 'Fica de olho na seta: ela mostra o próximo anel.', 'Respira, relaxa, só curte o voo.'],
  };
  const PRIO = { alto: 4, baixo: 4, fora: 4, giro: 3, tonto: 2, pego: 2, perdeu: 2, voltou: 2, conversa: 1 };
  const ESPERA = { alto: 5, baixo: 5, fora: 7, giro: 0, tonto: 0, pego: 0, perdeu: 0, voltou: 3, conversa: 0 };
  const EXPR_VOO = { giro: ['assustado', 'segura'], tonto: ['tonto', 'nada'], fora: ['preocupado', 'aponta'], voltou: ['feliz', 'joinha'], alto: ['assustado', 'aponta'], baixo: ['assustado', 'aponta'], pego: ['comemorando', 'comemora'], perdeu: ['preocupado', 'nada'], conversa: ['feliz', 'nada'] };
  const VOO = { giro: false, anel: null, fora: false, foraT: 0, altoT: 0, ult: {}, proxConversa: 0 };
  function falaVoo(tipo) {
    const p = PRIO[tipo];
    if (FALA && S.t < FALA.t0 + FALA.dur && (FALA.prio || 0) > p) return false;
    if (S.t < (VOO.ult[tipo] || -99)) return false;
    const [expr, gesto] = EXPR_VOO[tipo];
    diz(sorteia(FALAS_VOO[tipo], 'voo' + tipo), { expr, gesto, dur: tipo === 'giro' ? GIRO + 0.4 : undefined });
    FALA.prio = p; VOO.ult[tipo] = S.t + ESPERA[tipo];
    VOO.proxConversa = S.t + 13 + rnd() * 7;
    return true;
  }
  function vooFalas(dt) {
    // o giro (uma vez por giro); e no fim dele, às vezes, o Tony fica tonto
    if (VOO.giro) { VOO.giro = false; if (falaVoo('giro') && rnd() < 0.55) { FILA.length = 0; depois(GIRO + 0.5, sorteia(FALAS_VOO.tonto, 'vootonto'), { expr: 'tonto' }); } }
    // a altura: no limite de cima ou de baixo por mais de meio segundo
    const lim = Math.abs(P.h) > ALT_MAX - 12;
    VOO.altoT = lim ? VOO.altoT + dt : 0;
    if (VOO.altoT > 0.5) falaVoo(P.h > 0 ? 'alto' : 'baixo');
    // a rota: o rumo longe do da rota (leste) ou longe da linha rosa, por mais de 1,2 s
    const dev = Math.abs(angulo(P.psi, 0)), fora = dev > 0.7 || Math.abs(P.x) > 520, dentro = dev < 0.35 && Math.abs(P.x) < 380;
    VOO.foraT = fora ? VOO.foraT + dt : 0;
    if (!VOO.fora && VOO.foraT > 1.2) { VOO.fora = true; falaVoo('fora'); }
    else if (VOO.fora && fora && S.t > (VOO.ult.fora || 0) + 2) falaVoo('fora');      // (insiste, de tempos em tempos)
    else if (VOO.fora && dentro) { VOO.fora = false; falaVoo('voltou'); }
    // os anéis
    if (VOO.anel) { falaVoo(VOO.anel); VOO.anel = null; }
    // a conversa, quando está tudo calmo
    if (!FALA && S.t >= VOO.proxConversa && S.t - S.v0 > 6) falaVoo('conversa');
  }
  // as falas andando: a fila, o balão com o texto sendo digitado, e o fim
  function falas() {
    // explorando e calado há um tempo: o Tony puxa assunto sozinho
    if (S.fase === 'explora' && !FALA && !FILA.length) {
      if (S.proxSozinho == null || S.proxSozinho < S.t - 60) S.proxSozinho = S.t + 18;
      if (S.t >= S.proxSozinho) { S.proxSozinho = S.t + 22 + rnd() * 14; diz(sorteia(FALAS_X.sozinho, 'sozinho'), { expr: 'feliz' }); }
    } else if (FALA) S.proxSozinho = Math.max(S.proxSozinho || 0, S.t + 18);
    if (FILA.length && S.t >= FILA[0].em) { const f = FILA.shift(); diz(f.txt, f.o); }
    if (!FALA) return;
    if (S.t >= FALA.t0 + FALA.dur) { FALA = null; balao(null); return; }
    balao(FALA.txt, Math.max(0, (S.t - FALA.t0) * 24), FALA.quem);
  }
  // uma cópia da imagem "apagada" pela névoa (guardada): a cor da névoa por cima, só onde a imagem tem pixel
  const NEVOA_CK = new Map();
  function nevoado(img, k) {
    let m = NEVOA_CK.get(img); if (!m) { m = {}; NEVOA_CK.set(img, m); }
    if (!m[k]) {
      const c = DL.mk(img.width, img.height), cg = c.getContext('2d');
      cg.drawImage(img, 0, 0); cg.globalCompositeOperation = 'source-atop'; cg.fillStyle = 'rgba(255,214,186,' + k + ')'; cg.fillRect(0, 0, c.width, c.height);
      m[k] = c;
    }
    return m[k];
  }
  // O ACABAMENTO da frente (por cima da arte, em coordenadas da frente): o vidro dos instrumentos (um brilho curvo em
  // cima à esquerda, uma sombra embaixo à direita), as telas acesas com um halo e um reflexo diagonal, e o reflexo do
  // painel no para-brisa (que anda diferente quando a cabeça vira: é um reflexo)
  function acabamento(g, k, t) {
    g.save();
    for (const n of ['vel', 'hor', 'alt', 'rel', 'bus', 'vario']) {
      const c = k[n]; if (!c) continue;
      const r = c.r - 2;
      g.globalCompositeOperation = 'lighter';
      for (let a = -2.6; a < -1.0; a += 0.05) { const al = 0.22 * Math.sin(((a + 2.6) / 1.6) * Math.PI); g.fillStyle = 'rgba(255,240,220,' + al.toFixed(3) + ')'; g.fillRect(Math.round(c.x + Math.cos(a) * (r - 2)), Math.round(c.y + Math.sin(a) * (r - 2)), 2, 1); }
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(Math.round(c.x - r * 0.45), Math.round(c.y - r * 0.6), 2, 1);
      g.globalCompositeOperation = 'source-over';
      for (let a = 0.3; a < 1.9; a += 0.05) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(Math.round(c.x + Math.cos(a) * (r - 1)), Math.round(c.y + Math.sin(a) * (r - 1)), 2, 1); }
    }
    // as telas: halo de luz em volta (a cor da tela vazando no painel) e o reflexo do vidro
    for (const [sc, cor] of [[k.nd, '90,255,170'], [k.eicas, '120,200,255'], [k.radio, '255,170,80']]) {
      if (!sc) continue;
      g.globalCompositeOperation = 'lighter';
      for (let i = 1; i <= 4; i++) { g.fillStyle = 'rgba(' + cor + ',' + (0.035 / i).toFixed(4) + ')'; g.fillRect(sc.x - i * 2, sc.y - i * 2, sc.w + i * 4, sc.h + i * 4); }
      g.beginPath(); g.rect(sc.x, sc.y, sc.w, sc.h); g.save(); g.clip();
      const off = ((t * 3) % 40) - 20;
      g.fillStyle = 'rgba(255,255,255,0.05)';
      g.beginPath(); g.moveTo(sc.x + sc.w * 0.15 + off, sc.y); g.lineTo(sc.x + sc.w * 0.4 + off, sc.y); g.lineTo(sc.x + sc.w * 0.15 + off, sc.y + sc.h); g.lineTo(sc.x - sc.w * 0.1 + off, sc.y + sc.h); g.fill();
      g.restore();
      g.globalCompositeOperation = 'source-over';
    }
    // o para-brisa: o reflexo morno do painel embaixo e duas faixas de brilho no vidro, presas no vidro (andam com o
    // avião, não com o céu) e um pouco deslocadas pelo giro da cabeça
    const x0 = k.cx - 330, x1 = k.cx + 400, des = Math.round(angulo(OLHO.a, 0) * 26);
    g.beginPath(); g.moveTo(x0, k.lip(x0));
    for (let x = x0; x <= x1; x += 10) g.lineTo(x, k.lip(x));
    for (let x = x1; x >= x0; x -= 10) g.lineTo(x, k.gy(x));
    g.closePath(); g.save(); g.clip();
    const gr = g.createLinearGradient(0, k.gy(k.cx) - 34, 0, k.gy(k.cx));
    gr.addColorStop(0, 'rgba(255,200,150,0)'); gr.addColorStop(1, 'rgba(255,190,140,0.10)');
    g.fillStyle = gr; g.fillRect(x0, k.gy(k.cx) - 40, x1 - x0, 60);
    g.globalCompositeOperation = 'lighter';
    for (const [bx, w, al] of [[k.cx - 210, 26, 0.05], [k.cx - 170, 8, 0.07], [k.cx + 210, 34, 0.04]]) {
      g.fillStyle = 'rgba(255,240,220,' + al + ')';
      g.beginPath(); const X = bx + des; g.moveTo(X, k.topo); g.lineTo(X + w, k.topo); g.lineTo(X + w - 90, k.gy(X)); g.lineTo(X - 90, k.gy(X)); g.fill();
    }
    g.restore();
    g.restore();
  }
  // a vinheta: as bordas da tela um pouco mais escuras (o olhar vai para o meio)
  let VINHETA = null;
  function vinheta(g, VW, VH) {
    if (!VINHETA || VINHETA.width !== VW || VINHETA.height !== VH) {
      VINHETA = DL.mk(VW, VH); const vg = VINHETA.getContext('2d');
      const gr = vg.createRadialGradient(VW / 2, VH * 0.45, Math.min(VW, VH) * 0.45, VW / 2, VH * 0.45, Math.hypot(VW, VH) * 0.62);
      gr.addColorStop(0, 'rgba(8,4,16,0)'); gr.addColorStop(1, 'rgba(8,4,16,0.32)');
      vg.fillStyle = gr; vg.fillRect(0, 0, VW, VH);
    }
    g.drawImage(VINHETA, 0, 0);
  }
  // o Biscoito: o cachorrinho de mola em cima do glareshield (a cabeça balança: uma mola, mexida pela turbulência,
  // pelos giros e pelo clique)
  function bobblePos(k) { const x = k.cx - 112; return { x, y: Math.round(k.gy(x)) - 1 }; }
  function bobble(g, k, t) {
    const { x, y } = bobblePos(k), a = EST.bob, hx = Math.round(x + Math.sin(a) * 4), hy = Math.round(y - 13 + Math.abs(Math.sin(a)) * 1.5);
    R(g, x - 5, y - 2, 11, 3, '#0b0b0f'); R(g, x - 4, y - 2, 9, 2, '#3a3d47');                                  // a base
    R(g, x - 4, y - 8, 9, 7, '#0b0b0f'); R(g, x - 3, y - 7, 7, 5, '#d89a4a'); R(g, x - 3, y - 7, 2, 5, '#f2c070'); // o corpo
    R(g, x + 3, y - 9, 3, 2, '#0b0b0f'); R(g, x + 4, y - 9, 1, 1, '#d89a4a');                                    // o rabinho
    R(g, x, y - 9, 1, Math.max(1, y - 9 - (hy + 3)), '#8a919e');                                                 // a mola
    R(g, hx - 4, hy - 4, 9, 8, '#0b0b0f'); R(g, hx - 3, hy - 3, 7, 6, '#e8b060'); R(g, hx - 3, hy - 3, 7, 2, '#f8d08a');
    R(g, hx - 5, hy - 3, 2, 4, '#0b0b0f'); R(g, hx - 4, hy - 2, 1, 3, '#8a5a2c'); R(g, hx + 4, hy - 3, 2, 4, '#0b0b0f'); R(g, hx + 4, hy - 2, 1, 3, '#8a5a2c'); // as orelhas
    R(g, hx - 2, hy - 1, 1, 1, '#141418'); R(g, hx + 1, hy - 1, 1, 1, '#141418'); R(g, hx - 1, hy + 1, 2, 1, '#3a1a10'); // os olhos e o focinho
    R(g, hx - 3, hy + 3, 7, 1, '#fe0178');                                                                          // a coleira rosa
  }
  // o brilho rápido em cima do que foi clicado na volta (o oxigênio, os disjuntores…), para mostrar que respondeu
  function piscaClique(g) {
    const p = EST.pisca; if (!p) return;
    const u = (S.t - p.t) / 0.6; if (u > 1) { EST.pisca = null; return; }
    const a = ALVOS.find((x) => x.id === p.id); if (!a || a.f) return;
    g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,230,160,' + (0.35 * (1 - u)).toFixed(3) + ')';
    for (const [x, y, w, h] of retangulos(a)) g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    g.globalCompositeOperation = 'source-over';
  }
  // o realce do que está embaixo do mouse (ou acabou de ser tocado): cantinhos amarelos piscando e um brilho leve
  function realce(g) {
    const a = S.fase === 'explora' ? (S.t < EST.toqueAte ? EST.toque : INT.hover) : null;
    if (!a) return;
    const p = Math.sin(S.t * 7) > 0 ? 1 : 0; // (os cantinhos pulsam: 1 px para fora e para dentro)
    for (const [x0, y0, w0, h0] of retangulos(a)) {
      const x = Math.round(x0) - 2 - p, y = Math.round(y0) - 2 - p, w = Math.round(w0) + 4 + p * 2, h = Math.round(h0) + 4 + p * 2, L = Math.min(9, (w >> 2) + 2, (h >> 2) + 2);
      g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,220,140,0.10)'; g.fillRect(x + 2, y + 2, w - 4, h - 4); g.globalCompositeOperation = 'source-over';
      for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
        const bx = sx > 0 ? cx : cx - L, by = sy > 0 ? cy : cy - 2, vx = sx > 0 ? cx : cx - 2, vy = sy > 0 ? cy : cy - L;
        R(g, bx - 1, by - 1, L + 2, 4, '#1a1420'); R(g, vx - 1, vy - 1, 4, L + 2, '#1a1420');
        R(g, bx, by, L, 2, '#ffd26a'); R(g, vx, vy, 2, L, '#ffd26a');
      }
    }
  }
  // a caneca grande subindo até a "boca" (o jogador bebendo) e o vapor subindo mais forte
  let CANECA = null;
  function bebendo(g, VW, VH) {
    const u = (S.t - EST.cafe) / 1.9;
    if (u < 0 || u > 1) return;
    if (!CANECA) { CANECA = DL.mk(26, 24); }
    const cg = CANECA.getContext('2d'); cg.clearRect(0, 0, 26, 24);
    const nivel = EST.bebeu + (smooth(0.35, 0.75, u) * (Math.min(1, EST.bebeu + 1 / 3) - EST.bebeu));
    CV.caneca(cg, 9, 22, nivel);
    const sobe = smooth(0, 0.3, u) * (1 - smooth(0.78, 1, u)), esc = 6, w = 26 * esc, h = 24 * esc;
    const x = Math.round(VW * 0.46 - w / 2), y = Math.round(VH + 10 - sobe * VH * 0.55);
    for (let i = 0; i < 10; i++) {
      const q = (S.t * 0.6 + i / 10) % 1, vy = y + 4 * esc - q * 90, vx = x + 9 * esc + Math.sin(q * 5 + i * 1.7 + S.t) * (6 + q * 14);
      g.globalAlpha = Math.sin(q * Math.PI) * 0.7 * sobe; R(g, Math.round(vx), Math.round(vy), 6, 5, '#fff8ec');
    }
    g.globalAlpha = 1;
    const liso = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
    g.drawImage(CANECA, x, y, w, h);
    g.imageSmoothingEnabled = liso;
    // a mão do jogador segurando pela asa (a manga roxa descendo até o canto de baixo)
    const L = (DL.meuLook ? DL.meuLook() : DL.LOOKS.player), pele = L.skin || '#f2c09a', manga = L.shirt || '#7c3aed', hx = x + 15 * esc, hy = y + 9 * esc;
    for (let i = 0; i < 30; i++) { const u = i / 29, bx = Math.round(hx + 30 + u * 120), by = Math.round(hy + 40 + u * 140); R(g, bx - 20, by - 18, 40, 36, '#06070a'); }
    for (let i = 0; i < 30; i++) { const u = i / 29, bx = Math.round(hx + 30 + u * 120), by = Math.round(hy + 40 + u * 140); R(g, bx - 17, by - 15, 34, 30, manga); R(g, bx - 17, by - 15, 34, 6, DL.shade(manga, 0.25)); }
    R(g, hx - 4, hy - 4, 50, 58, '#06070a'); R(g, hx, hy, 42, 50, pele); R(g, hx, hy + 42, 42, 8, DL.shade(pele, -0.18));
    for (let i = 0; i < 4; i++) { R(g, hx - 14, hy + 2 + i * 12, 18, 10, '#06070a'); R(g, hx - 11, hy + 4 + i * 12, 14, 7, pele); R(g, hx - 11, hy + 9 + i * 12, 14, 2, DL.shade(pele, -0.18)); } // os dedos na asa
  }

  /* ---------- os pássaros: bandos que cruzam lá fora; de vez em quando um passa bem perto (o Tony se assusta) ---------- */
  let AVES = [];
  const AVE = [null, null];
  function fazAves() {
    // 9 × 5, duas poses (asa em cima / embaixo); silhueta escura contra o pôr do sol
    const desenhos = [['.........', 'XX.....XX', '.XX...XX.', '..XXXXX..', '....X....'], ['.........', '.........', '..XXXXX..', '.XX.X.XX.', 'X...X...X']];
    desenhos.forEach((d, i) => { const c = DL.mk(9, 5), g = c.getContext('2d'); d.forEach((l, y) => [...l].forEach((ch, x) => { if (ch === 'X') R(g, x, y, 1, 1, y === 3 ? '#5a2c3c' : '#2a1420'); })); AVE[i] = c; });
  }
  function bandoNovo(perto) {
    const cs = Math.cos(P.psi), sn = Math.sin(P.psi), lado = (rnd() < 0.5 ? -1 : 1);
    const dist = perto ? 900 : 1400 + rnd() * 900, de = perto ? 230 : 500 + rnd() * 500, alt = perto ? P.h + 6 : P.h + (rnd() * 2 - 1) * 140;
    const vel = perto ? 60 : 40 + rnd() * 30, n = perto ? 5 : 5 + Math.floor(rnd() * 5);
    return { x: P.x + sn * dist - cs * de * lado, z: P.z + cs * dist + sn * de * lado, y: alt, vx: cs * vel * lado, vz: -sn * vel * lado, n, perto, avisou: false, fase: rnd() * 6, t: 0 };
  }
  function aves(dt) {
    if (!AVE[0]) fazAves();
    if ((S.fase === 'explora' || S.fase === 'voo') && S.t >= S.proxAves) {
      S.nAves = (S.nAves || 0) + 1;
      AVES.push(bandoNovo(S.nAves % 3 === 1));
      S.proxAves = S.t + 14 + rnd() * 10;
    }
    for (const b of AVES) {
      b.t += dt; b.x += b.vx * dt; b.z += b.vz * dt;
      const q = projeta(P, b.x, b.y, b.z);
      // o bando perto passando na frente do para-brisa: o Tony leva um susto
      if (b.perto && !b.avisou && q.f < 330 && q.f > 0 && Math.abs(q.dir) < 160) {
        b.avisou = true; som.asas();
        if (S.fase === 'explora' && !FALA) diz(sorteia(['Opa! Passarinhos! Ainda bem que desviaram.', 'Eita! Olha os pássaros! Essa foi perto!', 'Uau, um bando inteiro! Lindos, né?', 'Ih, olha lá: pássaros bem na nossa frente!'], 'aves'), { expr: 'surpreso', gesto: 'aponta' });
      }
      b.fora = q.f < -50 || b.t > 40;
    }
    AVES = AVES.filter((b) => !b.fora);
  }
  // os pássaros de um bando, para a lista do que é desenhado lá fora (de longe para perto)
  function avesNaLista(lista, cam) {
    for (const b of AVES) {
      const ux = b.vx, uz = b.vz, L = Math.hypot(ux, uz) || 1;
      for (let i = 0; i < b.n; i++) {
        // em V: o líder na ponta, os outros para trás dos dois lados
        const lado = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2), atras = Math.abs(lado) * 9;
        const x = b.x - (ux / L) * atras + (-uz / L) * lado * 8, z = b.z - (uz / L) * atras + (ux / L) * lado * 8, y = b.y + Math.sin(i * 1.7) * 2;
        const q = projeta(cam, x, y, z);
        if (q.f > 15 && q.f < 3000) lista.push({ q, ave: (Math.floor((S.t + i * 0.13 + b.fase) * 7) % 2) });
      }
    }
  }
  // a nuvem que a gente atravessa de vez em quando: uma bem na nossa frente, na nossa altura
  function nuvemTravessia() {
    const cs = Math.cos(P.psi), sn = Math.sin(P.psi), dist = 2000;
    return { x: P.x + sn * dist, z: P.z + cs * dist, y: P.h, img: SPR3[Math.floor(rnd() * SPR3.length)], tam: 760, travessia: true };
  }

  /* ---------- a cutscene (planos 5 a 8): a câmera e o que aparece em cada momento ---------- */
  function camCena(s) {
    const C = CENA, c = {};
    // de pé, a cabeça mais alta: tudo aparece mais embaixo (alto) e um pouco mais de painel; ao sentar, desce com um quique
    const senta = smooth(C.senta[0], C.senta[1], s);
    c.alto = Math.round(30 * (1 - senta) - (s > C.senta[1] ? 3 * Math.exp(-(s - C.senta[1]) * 9) * Math.sin((s - C.senta[1]) * 22) : 0));
    // entrando pela porta: o batente passa pelos lados (portal) e a vista se aproxima devagar
    c.portal = 1 - smooth(C.portal[0], C.portal[1], s);
    const entra = 1 + 0.06 * smooth(0, C.entra, s) * (1 - senta);
    // o close no Tony enquanto ele vira e fala
    const zt = smooth(C.zoom[0], C.zoom[1], s) * (1 - smooth(C.volta[0], C.volta[1], s));
    c.zoom = entra + (1.7 - entra) * zt;
    // (o foco: a cabeça do Tony vai da posição dela até um pouco à direita do meio, em cima; o resto da tela acompanha)
    c.foco = zt > 0.001 && V.tonyCab ? V.tonyCab : null;
    c.alvo = c.foco ? [c.foco[0] + (V.k.VW * 0.64 - c.foco[0]) * zt, c.foco[1] + (V.k.VH * 0.42 - c.foco[1]) * zt] : null;
    c.flare = smooth(C.flare[0], C.flare[1], s) * (1 - smooth(C.flare[2], C.flare[3], s));
    c.cinto = smooth(C.cinto - 0.8, C.cinto, s);
    c.clique = s >= C.cinto && s < C.cinto + 0.18 ? 1 : 0;
    c.fone = s >= C.fone[0] && s < C.fone[1] ? (s - C.fone[0]) / (C.fone[1] - C.fone[0]) : -1;
    c.maos = smooth(C.maos[0], C.maos[1], s);
    c.b = -0.06 * (1 - senta) - 0.27 * smooth(C.baixa[0], C.baixa[1], s) * (1 - smooth(C.sobe[0], C.sobe[1], s));
    return c;
  }
  // um disco de pixels (sem serrilhado), para o reflexo e o fone
  function disco(g, cx, cy, r, cor) {
    g.fillStyle = cor;
    for (let y = -Math.ceil(r); y <= Math.ceil(r); y++) { const w = Math.floor(Math.sqrt(Math.max(0, r * r - y * y))); if (w > 0) g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2, 1); }
  }
  // o reflexo do sol na lente (o "flare"): o brilho em volta do sol e os discos coloridos na linha até o meio da tela
  function reflexo(g, VW, VH, k, t) {
    if (k < 0.01 || !V.sol) return;
    const [sx, sy] = V.sol, mx = VW / 2, my = VH * 0.45;
    g.save(); g.globalCompositeOperation = 'lighter';
    const gl = g.createRadialGradient(sx, sy, 4, sx, sy, 150);
    gl.addColorStop(0, 'rgba(255,240,200,' + (0.55 * k).toFixed(3) + ')'); gl.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = gl; g.fillRect(sx - 150, sy - 150, 300, 300);
    // os raios: quatro riscos finos que giram devagar
    for (let i = 0; i < 4; i++) {
      const a = t * 0.15 + (i * Math.PI) / 4, L = 70 + (i % 2) * 40;
      g.globalAlpha = 0.25 * k;
      for (let d = 6; d < L; d += 2) R(g, Math.round(sx + Math.cos(a) * d), Math.round(sy + Math.sin(a) * d), 2, 2, '#fff0c8');
    }
    const DISCOS = [[0.45, 9, 'rgba(255,120,190,0.28)'], [0.8, 5, 'rgba(255,230,160,0.4)'], [1.25, 18, 'rgba(140,200,255,0.2)'], [1.6, 4, 'rgba(255,255,255,0.45)'], [1.95, 12, 'rgba(255,150,90,0.24)']];
    for (const [u, r, c] of DISCOS) { g.globalAlpha = k; disco(g, sx + (mx - sx) * u, sy + (my - sy) * u, r, c); }
    g.restore();
  }
  // o batente da porta da cabine passando pelos lados quando a gente entra (portal: 1 na porta .. 0 já dentro)
  function portal(g, VW, VH, k) {
    if (k <= 0.001) return;
    const f = 0.6 + (1 - k) * 0.95, w = Math.round(VW * f), h = Math.round(VH * f * 1.18);
    const x0 = Math.round(VW / 2 - w / 2), y0 = Math.round(VH * 0.56 - h / 2), x1 = x0 + w, y1 = y0 + h;
    const fr = Math.round(18 * f);
    g.fillStyle = '#15161b';
    g.fillRect(0, 0, VW, Math.max(0, y0)); g.fillRect(0, y1, VW, VH); g.fillRect(0, 0, Math.max(0, x0), VH); g.fillRect(x1, 0, VW, VH);
    // o batente (cinza, com a luz de dentro batendo na borda) e a folha da porta enfiada na parede, à esquerda
    R(g, x0 - fr, y0 - fr, w + fr * 2, fr, '#3a3d48'); R(g, x0 - fr, y0, fr, h, '#2e3039'); R(g, x1, y0, fr, h, '#2e3039');
    R(g, x0 - 2, y0, 2, h, '#ffcf8a'); R(g, x1, y0, 2, h, '#c9824e'); R(g, x0, y0 - 2, w, 2, '#ffe0a8');
    R(g, x0 - fr - Math.round(10 * f), y0, Math.round(10 * f), h, '#5d6573');
    for (let i = 1; i < 5; i++) R(g, x0 - fr + 3, y0 + Math.round((h * i) / 5), 2, 2, '#8a909c'); // os rebites
  }
  // o cinto de 2 pontas: as duas tiras chegam dos lados e a fivela fecha no meio do colo (k: 0..1); clique: o brilho
  function cinto(g, k, lx, ly, p, clique) {
    if (p <= 0.001 || ly > k.VH + 40) return;
    const bx = Math.round(lx), by = Math.round(ly);
    const tira = (x0, y0, x1, y1) => {
      g.fillStyle = '#06070a'; g.beginPath(); g.moveTo(x0, y0 - 9); g.lineTo(x1, y1 - 9); g.lineTo(x1, y1 + 9); g.lineTo(x0, y0 + 9); g.closePath(); g.fill();
      g.fillStyle = '#3a4252'; g.beginPath(); g.moveTo(x0, y0 - 7); g.lineTo(x1, y1 - 7); g.lineTo(x1, y1 + 7); g.lineTo(x0, y0 + 7); g.closePath(); g.fill();
      g.fillStyle = '#4e586c'; g.beginPath(); g.moveTo(x0, y0 - 7); g.lineTo(x1, y1 - 7); g.lineTo(x1, y1 - 4); g.lineTo(x0, y0 - 4); g.closePath(); g.fill();
      const n = Math.floor(Math.hypot(x1 - x0, y1 - y0) / 6);
      for (let i = 1; i < n; i++) { const x = Math.round(x0 + ((x1 - x0) * i) / n), y = Math.round(y0 + ((y1 - y0) * i) / n); R(g, x, y + 4, 3, 1, '#262b36'); R(g, x, y - 2, 3, 1, '#5e6a80'); }
    };
    const ex = 150, ey = 26;
    const lxE = bx - ex + (ex - 14) * p, lyE = by + ey - ey * p, rxE = bx + ex - (ex - 14) * p, ryE = by + ey - ey * p;
    tira(bx - ex - 40, by + ey + 10, lxE, lyE); tira(bx + ex + 40, by + ey + 10, rxE, ryE);
    // a lingueta (esquerda) e a fivela (direita), de metal
    const L = Math.round(lxE), LY = Math.round(lyE), D = Math.round(rxE), DY = Math.round(ryE);
    R(g, L - 4, LY - 7, 20, 14, '#06070a'); R(g, L - 3, LY - 6, 18, 12, '#aeb4c0'); R(g, L - 3, LY - 6, 18, 3, '#e4e8ee'); R(g, L + 9, LY - 2, 5, 4, '#06070a'); // a lingueta
    R(g, D - 22, DY - 11, 28, 22, '#06070a'); R(g, D - 21, DY - 10, 26, 20, '#c8ccd4'); R(g, D - 21, DY - 10, 26, 3, '#f4f6f8'); R(g, D - 21, DY + 7, 26, 3, '#8a909c'); // a fivela
    R(g, D - 15, DY - 4, 14, 8, '#5a606c'); R(g, D - 15, DY - 4, 14, 2, '#3a3f47'); R(g, D - 8, DY - 1, 4, 2, '#fe0178');
    if (clique) { g.save(); g.globalCompositeOperation = 'lighter'; disco(g, bx, by, 14, 'rgba(255,255,255,0.35)'); g.restore(); }
  }
  // o fone chegando (p: 0..1): as duas conchas descem dos cantos de cima até as orelhas e saem da vista
  function fone(g, VW, VH, p) {
    if (p < 0) return;
    const r = Math.round(VH * 0.2), y = Math.round(-r + (VH * 0.42 + r) * smooth(0, 0.45, p)), saida = smooth(0.55, 1, p);
    for (const lado of [-1, 1]) {
      const x = Math.round(VW / 2 + lado * (VW / 2 - r * 0.35 + saida * r * 1.6));
      // a haste subindo da concha até sair por cima
      R(g, x - 6, y - VH, 12, VH, '#06070a'); R(g, x - 4, y - VH, 8, VH, '#2a2c33'); R(g, x - 4, y - VH, 2, VH, '#4a4d59');
      disco(g, x, y, r + 3, '#06070a'); disco(g, x, y, r, '#2a2c33'); disco(g, x - lado * 3, y - 3, r - 6, '#3a3d48');
      disco(g, x, y, r * 0.62, '#fe0178'); disco(g, x, y, r * 0.5, '#15161b'); disco(g, x - 3, y - 4, r * 0.18, '#ff7ab8');
    }
  }
  function pulaCena() { if (S.fase === 'cena' && S.pula0 == null) S.pula0 = S.t; }
  // fim da cutscene (ou Pular): sentado, de cinto e fone, pronto para explorar
  function fimCena(pulou) {
    S.fase = 'explora'; S.pula0 = null; S.cenaVista = true; S.cinto = true;
    if (pulou) S.claro0 = S.t;
    Object.assign(OLHO, { a: 0, b: 0, ta: 0, tb: 0, va: 0, vb: 0, hist: [] });
    Object.assign(TV, { olhaAte: 0, proxOlha: S.t + 4, gestoAte: 0, proxGesto: S.t + 9 });
    ESPIA.prox = S.t + 14;
    balao(null);
    som.abafa(true);
    document.body.classList.remove('ck-cena');
    document.body.classList.add('ck-explorando');
    hud();
  }
  // o balão de fala (pixel art, em HTML para a letra ficar nítida): o texto vai sendo digitado, um "blip" por letra
  const BALAO = { txt: null, n: 0 };
  function balao(txt, n, quem) {
    let el = $('ckBalao');
    if (!txt) { if (el) el.classList.remove('is-on'); BALAO.txt = null; return; }
    if (!el) { el = document.createElement('div'); el.id = 'ckBalao'; el.className = 'ck-balao'; el.setAttribute('aria-live', 'polite'); el.innerHTML = '<b></b><p><span class="ck-balao__dito"></span><span class="ck-balao__falta"></span></p>'; document.body.appendChild(el); }
    n = Math.max(0, Math.min(txt.length, Math.floor(n)));
    if (BALAO.txt !== txt) { BALAO.txt = txt; BALAO.n = -1; el.querySelector('b').textContent = quem || 'Tony'; el.classList.add('is-on'); }
    if (n !== BALAO.n) {
      if (n > BALAO.n && n > 0 && /[a-zà-ú0-9]/i.test(txt.charAt(n - 1))) som.blip();
      BALAO.n = n;
      el.querySelector('.ck-balao__dito').textContent = txt.slice(0, n);
      el.querySelector('.ck-balao__falta').textContent = txt.slice(n); // (invisível: o balão já nasce do tamanho certo)
    }
  }
  // a cutscene andando: o olhar, os sons em cada momento, o balão e o fim
  function cena(game) {
    const s = S.t - S.c0, C = CENA, c = camCena(s);
    OLHO.a = OLHO.ta = 0; OLHO.b = OLHO.tb = c.b;
    const uma = (id, f) => { if (!S.sons[id]) { S.sons[id] = true; f(); } };
    if (s >= C.vira[0]) uma('cadeira', () => som.cadeira());
    if (s >= C.viraDeVolta[0]) uma('cadeira2', () => som.cadeira());
    if (s >= C.senta[0] + 0.45) uma('senta', () => som.senta());
    if (s >= C.cinto) uma('cinto', () => som.clique());
    if (s >= C.fone[0] + 0.55) uma('fone', () => { som.abafa(true); som.fone(); });
    if (s >= C.maos[0]) uma('barras', () => document.body.classList.remove('ck-cena'));
    if (s >= C.fala && s < C.solta + 0.6) balao(FALA_CENA, (s - C.fala) * 22, 'Tony · o comandante'); else if (BALAO.txt) balao(null);
    if (S.pula0 != null && S.t >= S.pula0 + 0.35) fimCena(true);
    else if (s >= C.fim) fimCena(false);
  }
  // uma setinha âmbar na borda do para-brisa apontando o anel quando ele está fora da vista (só voando)
  function seta(g, k) {
    const a = ANEIS.find((x) => x.vivo);
    if (!a || S.fase !== 'voo') return;
    const q = projeta(P, a.x, a.y, a.z), rollV = P.roll + P.giro;
    let x = q.sx, y = q.sy;
    if (q.f <= 0) { x = -x * 1e3; y = -y * 1e3; }
    // na tela (com o giro)
    const cs = Math.cos(-rollV), sn = Math.sin(-rollV), X = x * cs - y * sn, Y = x * sn + y * cs;
    const ey = k.oy + 136, mx = k.VW / 2 - 40, myT = ey - k.topo - 50, myB = k.gy(k.cx) - ey - 14;
    if (q.f > 0 && Math.abs(X) < mx && Y > -myT && Y < myB) return; // está na vista
    const ang = Math.atan2(Y, X), kx = Math.abs(Math.cos(ang)) > 1e-3 ? mx / Math.abs(Math.cos(ang)) : 1e9, ky = Math.abs(Math.sin(ang)) > 1e-3 ? (Math.sin(ang) < 0 ? myT : myB) / Math.abs(Math.sin(ang)) : 1e9;
    const d = Math.min(kx, ky), px = k.VW / 2 + Math.cos(ang) * d, py = ey + Math.sin(ang) * d;
    if ((S.t * 3) % 1 < 0.25) return;
    g.save(); g.translate(Math.round(px), Math.round(py)); g.rotate(ang);
    CA.poly(g, [[8, 0], [-4, -7], [-1, 0], [-4, 7]], '#3a1a08');
    CA.poly(g, [[6, 0], [-3, -5], [0, 0], [-3, 5]], '#ffd26a');
    g.restore();
  }

  /* ------------------------------------------------------------------ */
  /* Som: motor, vento, anel e o giro (Web Audio; respeita o botão de som) */
  /* ------------------------------------------------------------------ */
  const somLigado = () => { try { return localStorage.getItem('venti-som') !== '0'; } catch (e) { return true; } };
  const som = (() => {
    let ac = null, n = null;
    const ctx = () => {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ac = ac || new AC(); } catch (e) { return null; }
      if (ac.state === 'suspended') ac.resume().catch(() => {});
      return ac;
    };
    const ruido = (c, seg, marrom) => {
      const len = c.sampleRate * seg, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
      let br = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; if (marrom) { br = (br + 0.02 * w) / 1.02; d[i] = br * 3.5; } else d[i] = w; }
      return b;
    };
    return {
      liga() {
        const c = ctx(); if (!c || n) return;
        const mestre = c.createGain(); mestre.gain.value = 0; mestre.connect(c.destination);
        mestre.gain.setTargetAtTime(somLigado() ? 1 : 0, c.currentTime, 0.6);
        // o ronco (ruído grave) + o zumbido da turbina (um tom baixo e um alto)
        const r = c.createBufferSource(); r.buffer = ruido(c, 2, true); r.loop = true;
        const rf = c.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 260;
        const rg = c.createGain(); rg.gain.value = 0.11; r.connect(rf); rf.connect(rg); rg.connect(mestre); r.start();
        const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 62;
        const of = c.createBiquadFilter(); of.type = 'lowpass'; of.frequency.value = 220;
        const og = c.createGain(); og.gain.value = 0.03; o.connect(of); of.connect(og); og.connect(mestre); o.start();
        const z = c.createOscillator(); z.type = 'sine'; z.frequency.value = 1850;
        const zg = c.createGain(); zg.gain.value = 0.004; z.connect(zg); zg.connect(mestre); z.start();
        // o vento (ruído branco num filtro), mais forte quando mergulha ou gira
        const v = c.createBufferSource(); v.buffer = ruido(c, 2, false); v.loop = true;
        const vf = c.createBiquadFilter(); vf.type = 'bandpass'; vf.frequency.value = 900; vf.Q.value = 0.6;
        const vg = c.createGain(); vg.gain.value = 0.01; v.connect(vf); vf.connect(vg); vg.connect(mestre); v.start();
        n = { mestre, fontes: [r, o, z, v], o, z, zg, rg, rf, vg, vf, ligado: somLigado(), checa: 0 };
        if (S.fase === 'cena') this.abafa(false);
      },
      // ex: o motor acelerando (INICIAR VOO, 0..1); neb: dentro da nuvem (o vento sopra mais)
      ajusta(p, ex, neb) {
        if (!n || !ac) return;
        ex = ex || 0; neb = neb || 0;
        const t = ac.currentTime;
        // o botão de som pode mudar a qualquer hora: confere de vez em quando
        if (t - n.checa > 0.5) { n.checa = t; const on = somLigado(); if (on !== n.ligado) { n.ligado = on; n.mestre.gain.setTargetAtTime(on ? 1 : 0, t, 0.2); } }
        n.o.frequency.setTargetAtTime(62 + Math.max(0, p.pitch) * 30 + ex * 34, t, 0.3);
        n.z.frequency.setTargetAtTime(1850 + Math.max(0, p.pitch) * 300 - Math.min(0, p.pitch) * 200 + ex * 650, t, 0.3);
        n.zg.gain.setTargetAtTime(0.004 + ex * 0.006, t, 0.3);
        n.vg.gain.setTargetAtTime(0.01 + Math.max(0, -p.pitch) * 0.08 + (p.giroT >= 0 ? 0.05 : 0) + Math.abs(p.roll) * 0.02 + neb * 0.06, t, 0.2);
        n.vf.frequency.setTargetAtTime(800 + Math.max(0, -p.pitch) * 1600, t, 0.2);
      },
      anel(i) {
        const c = ac; if (!c || !n || !somLigado()) return;
        const t0 = c.currentTime + 0.01, base = [659, 740, 831, 880, 988, 1109, 1245, 1319][Math.min(7, i - 1)];
        [[base, 0], [base * 1.5, 0.07], [base * 2, 0.14]].forEach(([f, d]) => {
          const o = c.createOscillator(), gn = c.createGain();
          o.type = 'triangle'; o.frequency.value = f;
          gn.gain.setValueAtTime(0, t0 + d); gn.gain.linearRampToValueAtTime(0.09, t0 + d + 0.01); gn.gain.exponentialRampToValueAtTime(0.0005, t0 + d + 0.5);
          o.connect(gn); gn.connect(n.mestre); o.start(t0 + d); o.stop(t0 + d + 0.55);
        });
      },
      giro() {
        const c = ac; if (!c || !n) return;
        const t0 = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), gn = c.createGain();
        s.buffer = ruido(c, 2, false); f.type = 'bandpass'; f.Q.value = 1.2;
        f.frequency.setValueAtTime(400, t0); f.frequency.exponentialRampToValueAtTime(2400, t0 + GIRO * 0.5); f.frequency.exponentialRampToValueAtTime(500, t0 + GIRO);
        gn.gain.setValueAtTime(0, t0); gn.gain.linearRampToValueAtTime(0.12, t0 + 0.3); gn.gain.linearRampToValueAtTime(0, t0 + GIRO);
        s.connect(f); f.connect(gn); gn.connect(n.mestre); s.start(t0); s.stop(t0 + GIRO + 0.1);
      },
      // o motor mais alto sem o fone; com o fone (abafa), o ronco baixa e fica mais grave
      abafa(on) {
        if (!n || !ac) return;
        const t = ac.currentTime;
        n.rg.gain.setTargetAtTime(on ? 0.11 : 0.17, t, 0.25); n.rf.frequency.setTargetAtTime(on ? 260 : 420, t, 0.25);
        n.zg.gain.setTargetAtTime(on ? 0.004 : 0.008, t, 0.25);
      },
      // um tom curto (bip do GPS; o tom e o tamanho mudam)
      tom(f, d, a, tipo) {
        const c = ac; if (!c || !n) return;
        const t0 = c.currentTime + 0.005, o = c.createOscillator(), gn = c.createGain();
        o.type = tipo || 'square'; o.frequency.value = f;
        gn.gain.setValueAtTime(a, t0); gn.gain.setValueAtTime(a, t0 + d * 0.7); gn.gain.linearRampToValueAtTime(0, t0 + d);
        o.connect(gn); gn.connect(n.mestre); o.start(t0); o.stop(t0 + d + 0.02);
      },
      bipe() { this.tom(1320, 0.07, 0.04); setTimeout(() => this.tom(1760, 0.09, 0.04), 90); },
      // o interruptor: um clique seco (mais agudo ligando)
      tecla(liga) {
        const c = ac; if (!c || !n) return;
        const t0 = c.currentTime + 0.005, s = c.createBufferSource(), f = c.createBiquadFilter(), gn = c.createGain();
        s.buffer = ruido(c, 0.05, false); f.type = 'bandpass'; f.frequency.value = liga ? 3800 : 2600; f.Q.value = 5;
        gn.gain.setValueAtTime(0.35, t0); gn.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.03);
        s.connect(f); f.connect(gn); gn.connect(n.mestre); s.start(t0); s.stop(t0 + 0.05);
      },
      // o alarme do botão vermelho: dois tons alternando, seis vezes
      alarme() { for (let i = 0; i < 6; i++) setTimeout(() => this.tom(i % 2 ? 660 : 880, 0.16, 0.05), i * 190); },
      // o chiado do rádio abrindo (com o "squelch" no começo e no fim)
      estatica() {
        const c = ac; if (!c || !n) return;
        const t0 = c.currentTime + 0.01, s = c.createBufferSource(), f = c.createBiquadFilter(), gn = c.createGain();
        s.buffer = ruido(c, 1.2, false); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.7;
        gn.gain.setValueAtTime(0, t0); gn.gain.linearRampToValueAtTime(0.06, t0 + 0.03); gn.gain.setValueAtTime(0.05, t0 + 0.4); gn.gain.linearRampToValueAtTime(0.015, t0 + 0.55); gn.gain.setValueAtTime(0.015, t0 + 1.0); gn.gain.linearRampToValueAtTime(0, t0 + 1.15);
        s.connect(f); f.connect(gn); gn.connect(n.mestre); s.start(t0); s.stop(t0 + 1.2);
        this.tom(1000, 0.05, 0.03);
      },
      // um gole de café (um "slurp": ruído com o filtro subindo) e a foto (um papel mexendo)
      gole() {
        const c = ac; if (!c || !n) return;
        const t0 = c.currentTime + 0.55, s = c.createBufferSource(), f = c.createBiquadFilter(), gn = c.createGain();
        s.buffer = ruido(c, 0.6, false); f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(500, t0); f.frequency.exponentialRampToValueAtTime(2200, t0 + 0.35);
        gn.gain.setValueAtTime(0, t0); gn.gain.linearRampToValueAtTime(0.08, t0 + 0.05); gn.gain.linearRampToValueAtTime(0, t0 + 0.4);
        s.connect(f); f.connect(gn); gn.connect(n.mestre); s.start(t0); s.stop(t0 + 0.45);
      },
      papel() {
        const c = ac; if (!c || !n) return;
        const t0 = c.currentTime + 0.01, s = c.createBufferSource(), f = c.createBiquadFilter(), gn = c.createGain();
        s.buffer = ruido(c, 0.3, false); f.type = 'highpass'; f.frequency.value = 3000;
        gn.gain.setValueAtTime(0.05, t0); gn.gain.linearRampToValueAtTime(0.02, t0 + 0.12); gn.gain.linearRampToValueAtTime(0, t0 + 0.25);
        s.connect(f); f.connect(gn); gn.connect(n.mestre); s.start(t0); s.stop(t0 + 0.3);
      },
      // o bando passando perto: o bater de asas (ruído picotado)
      asas() {
        const c = ac; if (!c || !n) return;
        for (let i = 0; i < 7; i++) {
          const t0 = c.currentTime + 0.02 + i * 0.09, s = c.createBufferSource(), f = c.createBiquadFilter(), gn = c.createGain();
          s.buffer = ruido(c, 0.06, false); f.type = 'bandpass'; f.frequency.value = 900 + (i % 3) * 300; f.Q.value = 1.5;
          gn.gain.setValueAtTime(0.06, t0); gn.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.05);
          s.connect(f); f.connect(gn); gn.connect(n.mestre); s.start(t0); s.stop(t0 + 0.06);
        }
      },
      // um "blip" curto por letra do balão
      blip() {
        const c = ac; if (!c || !n) return;
        const t0 = c.currentTime + 0.005, o = c.createOscillator(), gn = c.createGain();
        o.type = 'square'; o.frequency.value = 520 + Math.random() * 120;
        gn.gain.setValueAtTime(0.035, t0); gn.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.045);
        o.connect(gn); gn.connect(n.mestre); o.start(t0); o.stop(t0 + 0.05);
      },
      // a cadeira girando (um rangido curto), o jogador sentando (um baque fofo), o clique do cinto e o fone encaixando
      cadeira() {
        const c = ac; if (!c || !n) return;
        const t0 = c.currentTime + 0.01, s = c.createBufferSource(), f = c.createBiquadFilter(), gn = c.createGain();
        s.buffer = ruido(c, 1, false); f.type = 'bandpass'; f.Q.value = 9; f.frequency.setValueAtTime(700, t0); f.frequency.linearRampToValueAtTime(1100, t0 + 0.35);
        gn.gain.setValueAtTime(0, t0); gn.gain.linearRampToValueAtTime(0.09, t0 + 0.06); gn.gain.linearRampToValueAtTime(0, t0 + 0.4);
        s.connect(f); f.connect(gn); gn.connect(n.mestre); s.start(t0); s.stop(t0 + 0.45);
      },
      senta() {
        const c = ac; if (!c || !n) return;
        const t0 = c.currentTime + 0.01, o = c.createOscillator(), gn = c.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(140, t0); o.frequency.exponentialRampToValueAtTime(45, t0 + 0.25);
        gn.gain.setValueAtTime(0.25, t0); gn.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.3);
        o.connect(gn); gn.connect(n.mestre); o.start(t0); o.stop(t0 + 0.32);
      },
      clique() {
        const c = ac; if (!c || !n) return;
        for (const [d, f] of [[0, 3200], [0.07, 2400]]) {
          const t0 = c.currentTime + 0.01 + d, s = c.createBufferSource(), bf = c.createBiquadFilter(), gn = c.createGain();
          s.buffer = ruido(c, 0.1, false); bf.type = 'bandpass'; bf.frequency.value = f; bf.Q.value = 6;
          gn.gain.setValueAtTime(0.3, t0); gn.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.04);
          s.connect(bf); bf.connect(gn); gn.connect(n.mestre); s.start(t0); s.stop(t0 + 0.05);
        }
      },
      fone() {
        const c = ac; if (!c || !n) return;
        const t0 = c.currentTime + 0.01, s = c.createBufferSource(), f = c.createBiquadFilter(), gn = c.createGain();
        s.buffer = ruido(c, 0.5, false); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 0.8;
        gn.gain.setValueAtTime(0, t0 + 0.05); gn.gain.linearRampToValueAtTime(0.04, t0 + 0.08); gn.gain.linearRampToValueAtTime(0.02, t0 + 0.3); gn.gain.linearRampToValueAtTime(0, t0 + 0.4); // o chiado do rádio
        s.connect(f); f.connect(gn); gn.connect(n.mestre); s.start(t0); s.stop(t0 + 0.45);
      },
      // a porta da cabine deslizando: o clique da trava, o chiado do trilho e o baque ao parar
      porta() {
        const c = ac; if (!c || !n) return;
        const t0 = c.currentTime + 0.01;
        const o = c.createOscillator(), og = c.createGain();
        o.type = 'square'; o.frequency.setValueAtTime(1400, t0); o.frequency.exponentialRampToValueAtTime(500, t0 + 0.05);
        og.gain.setValueAtTime(0.05, t0); og.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.07);
        o.connect(og); og.connect(n.mestre); o.start(t0); o.stop(t0 + 0.08);
        const s = c.createBufferSource(), f = c.createBiquadFilter(), sg = c.createGain();
        s.buffer = ruido(c, 1, false); f.type = 'bandpass'; f.frequency.setValueAtTime(600, t0 + 0.05); f.frequency.linearRampToValueAtTime(1100, t0 + 0.7); f.Q.value = 1.4;
        sg.gain.setValueAtTime(0, t0 + 0.05); sg.gain.linearRampToValueAtTime(0.05, t0 + 0.15); sg.gain.linearRampToValueAtTime(0, t0 + 0.75);
        s.connect(f); f.connect(sg); sg.connect(n.mestre); s.start(t0 + 0.05); s.stop(t0 + 0.8);
      },
      // a "voz" do Tony: uma sílaba digital para cada pedaço de "A-go-ra eu as-su-mo" (simpática, curta)
      fala() {
        const c = ac; if (!c || !n) return;
        const t0 = c.currentTime + 0.02;
        for (const [a, d, tom] of SILABAS) {
          const o = c.createOscillator(), f = c.createBiquadFilter(), gn = c.createGain(), ts = t0 + a;
          o.type = 'square'; o.frequency.setValueAtTime(210 * tom, ts); o.frequency.linearRampToValueAtTime(190 * tom, ts + d);
          f.type = 'bandpass'; f.frequency.value = 1100 * tom; f.Q.value = 2.2;
          gn.gain.setValueAtTime(0, ts); gn.gain.linearRampToValueAtTime(0.16, ts + 0.02); gn.gain.setValueAtTime(0.16, ts + d - 0.03); gn.gain.linearRampToValueAtTime(0, ts + d);
          o.connect(f); f.connect(gn); gn.connect(n.mestre); o.start(ts); o.stop(ts + d + 0.02);
        }
      },
      desliga() {
        if (!n || !ac) return;
        const x = n; n = null;
        x.mestre.gain.setTargetAtTime(0, ac.currentTime, 0.25);
        setTimeout(() => { for (const f of x.fontes) try { f.stop(); } catch (e) { /* já parou */ } x.mestre.disconnect(); }, 1200);
      },
    };
  })();

  /* ------------------------------------------------------------------ */
  /* Interface: o cartão dos controles, o contador de anéis, os botões de toque */
  /* ------------------------------------------------------------------ */
  const toque = () => (DL.CamMobile ? DL.CamMobile.toque() : !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches));
  // o cartão do celular muda com o jeito de pilotar
  function cartaoToque() {
    return MODO === 'giro'
      ? '<span><i>Volante</i> gire o celular: inclinar e virar</span><span><i>Puxe</i> o topo para você: o nariz sobe</span><span><i>Empurre</i> o topo para longe: o nariz desce</span><span><i>360</i> giro completo</span>'
      : '<span><i>Leme</i> arraste para os lados: inclinar e virar</span><span><i>Puxe ▼</i> o nariz sobe</span><span><i>Empurre ▲</i> o nariz desce</span><span><i>360</i> giro completo</span>';
  }
  function montaUI() {
    desmontaUI();
    const ui = document.createElement('div');
    ui.id = 'cockpitUI'; ui.className = 'ck-ui' + (toque() ? ' is-toque' : '');
    ui.innerHTML =
      '<div class="ck-hud" id="ckHud" aria-live="polite"></div>' +
      // sentado, explorando: a dica de como olhar e o botão de decolar (o voo só começa por ele ou pelo Enter)
      '<div class="ck-explora" id="ckExplora">' +
        '<span class="ck-dica">' + (toque() ? 'Arraste para olhar em volta' : 'Arraste com o mouse ou use as setas para olhar em volta') + '</span>' +
        '<button type="button" class="ck-iniciar" id="ckIniciar">INICIAR VOO' + (toque() ? '' : ' <kbd>Enter</kbd>') + '</button>' +
      '</div>' +
      '<div class="ck-cartao" id="ckCartao" role="note">' +
        '<b>Você está no comando!</b>' +
        (toque()
          ? '<span id="ckCartaoToque">' + cartaoToque() + '</span>'
          : '<span><kbd>←</kbd><kbd>→</kbd> ou <kbd>A</kbd><kbd>D</kbd> inclinar e virar</span><span><kbd>↓</kbd> ou <kbd>S</kbd> puxar: o nariz sobe</span><span><kbd>↑</kbd> ou <kbd>W</kbd> empurrar: o nariz desce</span><span><kbd>Espaço</kbd> giro de 360°</span>') +
        '<em>Passe pelos anéis de luz!</em>' +
      '</div>' +
      '<div class="ck-toque" aria-label="Controles do avião">' +
        // o leme: arrastar o dedo dentro do círculo (para os lados, para baixo = puxar, para cima = empurrar)
        '<div class="ck-leme" id="ckLeme" role="img" aria-label="Leme: arraste para os lados para virar, para baixo para subir e para cima para descer">' +
          '<i class="ck-leme__guia ck-leme__guia--c">▲</i><i class="ck-leme__guia ck-leme__guia--b">▼</i>' +
          '<span class="ck-leme__manche" id="ckLemeManche"><b></b></span>' +
        '</div>' +
        '<button type="button" class="ck-360" data-k="giro" aria-label="Giro de 360 graus">360</button>' +
      '</div>' +
      '<button type="button" class="ck-pausa" id="ckPausa" aria-label="Pausar">II</button>' +
      // no celular, antes de decolar: leme na tela ou inclinar o celular (e a calibragem)
      '<div class="ck-menu ck-escolha" id="ckEscolha" role="dialog" aria-modal="true" aria-labelledby="ckEscolhaT" hidden>' +
        '<b id="ckEscolhaT">Como você quer pilotar?</b><p id="ckEscolhaP"></p>' +
        '<div class="ck-escolha__ops" id="ckEscolhaOps">' +
          '<button type="button" data-modo="leme"><i class="ck-escolha__ico ck-escolha__ico--leme" aria-hidden="true"></i><span>Leme na tela</span><small>Arraste o manche com o dedo</small></button>' +
          '<button type="button" data-modo="giro"><i class="ck-escolha__ico ck-escolha__ico--giro" aria-hidden="true"></i><span>Inclinar o celular</span><small>Gire como um volante</small></button>' +
        '</div>' +
        '<div class="ck-menu__bts" id="ckEscolhaB"></div>' +
      '</div>' +
      '<div class="ck-menu" id="ckMenu" role="dialog" aria-modal="true" aria-labelledby="ckMenuT" hidden>' +
        '<b id="ckMenuT"></b><p id="ckMenuP"></p><div class="ck-menu__bts" id="ckMenuB"></div>' +
      '</div>';
    document.body.appendChild(ui);
    $('ckIniciar').addEventListener('click', (ev) => { ev.currentTarget.blur(); som.liga(); if (toque()) escolha('escolha'); else iniciaVoo(); });
    $('ckEscolhaOps').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { som.clique && som.clique(); escolhe(b.dataset.modo); }));
    $('ckPausa').addEventListener('click', (ev) => { ev.currentTarget.blur(); if (S.fase === 'voo' && !S.menu) pausa(); });
    // os botões de toque: segurar = manter apertado (vários dedos ao mesmo tempo)
    ui.querySelectorAll('.ck-toque button').forEach((b) => {
      const k = b.dataset.k;
      const solta = (ev) => { IN.toque.delete(k); b.classList.remove('is-on'); if (ev) ev.preventDefault(); };
      b.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        try { b.setPointerCapture(ev.pointerId); } catch (e) { /* sem captura */ }
        if (k === 'giro') IN.giro = true; else IN.toque.add(k);
        b.classList.add('is-on');
        som.liga();
      });
      b.addEventListener('pointerup', solta); b.addEventListener('pointercancel', solta); b.addEventListener('lostpointercapture', () => solta());
      b.addEventListener('contextmenu', (ev) => ev.preventDefault());
    });
    montaLeme($('ckLeme'), $('ckLemeManche'));
    hud();
  }
  let lemeMostra = null;
  // o leme de toque: o dedo dentro do círculo vira IN.leme (-1..1 nos dois eixos); soltou, o manche volta ao meio
  function montaLeme(base, manche) {
    if (!base) return;
    let dedo = null;
    const mostra = lemeMostra = (x, y) => {
      // o desenho: o manche anda até 30% do raio e gira com o lado (como um volante)
      manche.style.transform = 'translate(-50%, -50%) translate(' + (x * 30).toFixed(1) + '%, ' + (y * 30).toFixed(1) + '%) rotate(' + (x * 35).toFixed(1) + 'deg)';
    };
    const le = (ev) => {
      const r = base.getBoundingClientRect(), raio = r.width / 2 * 0.8;
      let dx = (ev.clientX - (r.left + r.width / 2)) / raio, dy = (ev.clientY - (r.top + r.height / 2)) / raio;
      const d = Math.hypot(dx, dy);
      if (d > 1) { dx /= d; dy /= d; }
      IN.leme.x = lemeValor(dx); IN.leme.y = lemeValor(dy);
      mostra(dx, dy);
    };
    const solta = (ev) => {
      if (ev && dedo !== null && ev.pointerId !== dedo) return;
      dedo = null; IN.leme.x = 0; IN.leme.y = 0;
      base.classList.remove('is-on'); mostra(0, 0);
    };
    base.addEventListener('pointerdown', (ev) => {
      if (dedo !== null || MODO === 'giro') return;
      ev.preventDefault();
      dedo = ev.pointerId;
      try { base.setPointerCapture(ev.pointerId); } catch (e) { /* sem captura */ }
      base.classList.add('is-on'); som.liga(); le(ev);
    });
    base.addEventListener('pointermove', (ev) => { if (ev.pointerId === dedo) le(ev); });
    base.addEventListener('pointerup', solta); base.addEventListener('pointercancel', solta);
    base.addEventListener('lostpointercapture', solta);
    base.addEventListener('contextmenu', (ev) => ev.preventDefault());
  }
  function desmontaUI() { lemeMostra = null; const el = $('cockpitUI'); if (el) el.remove(); IN.toque.clear(); IN.leme.x = 0; IN.leme.y = 0; }
  function hud() {
    const el = $('ckHud'); if (!el) return;
    el.innerHTML = '<span>Anéis</span><b>' + S.pegos + '<small>/' + N_ANEIS + '</small></b>';
    el.hidden = S.fase === 'explora' || S.fase === 'prepara' || S.fase === 'cena';
    el.classList.remove('is-pego'); void el.offsetWidth;
    if (S.pegos) el.classList.add('is-pego');
  }
  /* ---------- a pausa (Esc) e o resultado do voo ---------- */
  function menu(tipo) {
    S.menu = tipo;
    const el = $('ckMenu'); if (!el) return;
    document.body.classList.toggle('ck-menu-pausa', tipo === 'pausa');
    if (!tipo) { el.hidden = true; document.body.classList.remove('ck-menu-on'); return; }
    const bts = tipo === 'pausa'
      ? [['Continuar', continua]].concat(MODO === 'giro' ? [['Recalibrar o celular', recalibra]] : [], [['Reiniciar o voo', recomecaVoo], ['Voltar à cabine', voltaCabine]])
      : [['Tentar de novo', recomecaVoo], ['Seguir viagem', () => { menu(null); acabouPilotagem(); }]];
    $('ckMenuT').textContent = tipo === 'pausa' ? 'Pausa' : 'Você passou por ' + S.pegos + ' de ' + N_ANEIS + ' anéis';
    $('ckMenuP').textContent = tipo === 'pausa' ? 'O avião espera por você.' : 'Para o voo dar certo, precisa passar por pelo menos ' + META + '. Quer tentar de novo?';
    const box = $('ckMenuB'); box.innerHTML = '';
    for (const [txt, fn] of bts) { const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; b.addEventListener('click', () => { som.clique && som.clique(); fn(); }); box.appendChild(b); }
    el.hidden = false; document.body.classList.add('ck-menu-on');
    limpaTeclas();
    setTimeout(() => { const b = box.querySelector('button'); if (b) b.focus(); }, 30);
  }
  // na pausa o sensor para de ler (economiza bateria e não mexe o avião); volta ao continuar
  function pausa() { S.pausa = true; giroLiga(false); menu('pausa'); }
  function continua() { S.pausa = false; menu(null); giroLiga(MODO === 'giro'); }
  function giroLiga(on) { const Gi = DL.GiroAviao; if (!Gi) return; if (on) Gi.ligar(); else Gi.desligar(); }

  /* ---------- a escolha (celular): leme na tela ou inclinar o celular; a calibragem; o plano B ---------- */
  // passos: 'escolha' · 'espera' (lendo o sensor) · 'calibra' · 'recalibra' (da pausa) · 'falhou'
  let PASSO = null;
  function escolha(passo, msg) {
    const el = $('ckEscolha'); if (!el) return;
    if (passo === 'escolha' && (S.fase !== 'explora' || S.t < 0.6)) return;
    PASSO = passo; S.menu = passo ? 'escolha' : (S.pausa ? 'pausa' : null);
    document.body.classList.toggle('ck-menu-pausa', !!passo || S.pausa);
    el.dataset.passo = passo || '';
    if (!passo) { el.hidden = true; if (!S.pausa) document.body.classList.remove('ck-menu-on'); return; }
    const T = { escolha: 'Como você quer pilotar?', espera: 'Lendo a inclinação…', calibra: 'Segure o celular', recalibra: 'Segure o celular', falhou: 'Vamos de leme na tela' }[passo];
    const P = {
      escolha: 'Dá para trocar depois em Configurações → Avião.',
      espera: 'Só um instante.',
      calibra: 'Segure do jeito que vai pilotar, deitado e reto, e toque em Pronto. Esse vai ser o "avião reto".',
      recalibra: 'Segure do jeito que vai pilotar, deitado e reto, e toque em Pronto.',
      falhou: msg || 'Não deu para usar a inclinação do celular.',
    }[passo];
    $('ckEscolhaT').textContent = T; $('ckEscolhaP').textContent = P;
    $('ckEscolhaOps').hidden = passo !== 'escolha';
    const pref = (DL.Prefs && DL.Prefs.ler && DL.Prefs.ler().aviao) || 'leme';
    $('ckEscolhaOps').querySelectorAll('button').forEach((b) => b.classList.toggle('is-pref', b.dataset.modo === pref));
    const bts = passo === 'calibra' ? [['Pronto', () => pronto(false)], ['Usar o leme', () => decolaCom('leme')]]
      : passo === 'recalibra' ? [['Pronto', () => pronto(true)]]
      : passo === 'falhou' ? [['Usar o leme', () => (S.pausa ? (MODO = 'leme', escolha(null), modoNaTela(), continua()) : decolaCom('leme'))]]
      : passo === 'escolha' ? [['Voltar', () => escolha(null)]] : [];
    const box = $('ckEscolhaB'); box.innerHTML = '';
    for (const [txt, fn] of bts) { const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; b.addEventListener('click', () => { som.clique && som.clique(); fn(); }); box.appendChild(b); }
    el.hidden = false; document.body.classList.add('ck-menu-on');
    limpaTeclas();
    setTimeout(() => { const b = el.querySelector(passo === 'escolha' ? '#ckEscolhaOps .is-pref' : '#ckEscolhaB button'); if (b) b.focus(); }, 30);
  }
  function escolhe(modo) {
    if (modo !== 'giro') { decolaCom('leme'); return; }
    const Gi = DL.GiroAviao;
    if (!Gi || !Gi.suportado()) { escolha('falhou', 'Este aparelho não tem o sensor de inclinação.'); return; }
    // o pedido de permissão sai AQUI, dentro do toque (o iPhone só deixa assim)
    Gi.pedir().then((r) => {
      if (r !== 'ok') { escolha('falhou', r === 'negado' ? 'O celular não deu permissão para ler a inclinação.' : 'Este aparelho não tem o sensor de inclinação.'); return; }
      Gi.ligar(); escolha('espera');
      return Gi.esperaDados(1500).then((tem) => {
        if (PASSO !== 'espera') return;
        if (!tem) { Gi.desligar(); escolha('falhou', 'O sensor de inclinação não respondeu.'); return; }
        escolha('calibra');
      });
    });
  }
  // a partir da pausa: liga o sensor, espera a leitura e pede para segurar reto
  function recalibra() {
    const Gi = DL.GiroAviao; if (!Gi) return;
    S.menu = null; $('ckMenu').hidden = true;
    Gi.ligar(); escolha('espera');
    Gi.esperaDados(1500).then((tem) => { if (PASSO !== 'espera') return; if (tem) escolha('recalibra'); else { Gi.desligar(); escolha('falhou', 'O sensor de inclinação não respondeu.'); } });
  }
  function pronto(daPausa) {
    const Gi = DL.GiroAviao;
    if (!Gi || !Gi.calibrar()) { escolha('falhou', 'O sensor de inclinação não respondeu.'); return; }
    if (daPausa) { escolha(null); continua(); return; }
    decolaCom('giro');
  }
  function decolaCom(modo) {
    MODO = modo;
    if (DL.Prefs && DL.Prefs.salvar && modo === 'giro') DL.Prefs.salvar({ aviao: 'giro' });
    if (DL.Prefs && DL.Prefs.salvar && modo === 'leme' && PASSO === 'escolha') DL.Prefs.salvar({ aviao: 'leme' });
    if (modo !== 'giro') giroLiga(false);
    escolha(null); modoNaTela();
    iniciaVoo();
  }
  function modoNaTela() {
    const ui = $('cockpitUI'); if (ui) ui.classList.toggle('is-giro', MODO === 'giro');
    const c = $('ckCartaoToque'); if (c) c.innerHTML = cartaoToque();
    if (lemeMostra) lemeMostra(0, 0);
  }
  // o voo de novo, do começo (os anéis zeram); o Tony anima
  function recomecaVoo() {
    S.pausa = false; menu(null); giroLiga(MODO === 'giro');
    reinicia(); S.fase = 'voo'; document.body.classList.add('ck-voando'); S.v0 = S.t; S.proxAnel = S.t + 1.2; IN.ultimo = S.t;
    Object.assign(VOO, { giro: false, anel: null, fora: false, foraT: 0, altoT: 0, ult: {}, proxConversa: S.t + 9 });
    FALA = null; FILA.length = 0; diz(sorteia(['De novo! Agora vai!', 'Bora, segunda chance!', 'Respira e vamos de novo!', 'Eu confio em você. Vamos!'], 'recomeca'), { expr: 'animado', gesto: 'joinha' });
    hud();
  }
  // de volta a sentar e explorar (o voo recomeça pelo INICIAR VOO)
  function voltaCabine() {
    S.pausa = false; menu(null); giroLiga(false);
    reinicia(); S.fase = 'explora'; document.body.classList.remove('ck-voando'); S.cartao = false; mostra('ckCartao', false);
    FALA = null; FILA.length = 0; balao(null);
    Object.assign(OLHO, { a: 0, b: 0, ta: 0, tb: 0, va: 0, vb: 0, arrasto: null, hist: [] });
    document.body.classList.add('ck-explorando');
    hud();
  }
  // o fim da pilotagem: pegou o bastante → o Tony assume (o final de sempre); se não, a escolha
  function fimDoVoo() {
    if (S.pegos >= META) { acabouPilotagem(); return; }
    S.fase = 'resultado'; document.body.classList.remove('ck-voando'); ANEIS = []; FALA = null; FILA.length = 0;
    diz(sorteia(['Ih… faltaram uns anéis. Quer tentar de novo?', 'Não deu dessa vez. Bora outra?', 'Quase! Mais uma tentativa?', 'Os anéis escaparam… tenta de novo?'], 'resultado'), { expr: 'preocupado', dur: 30 });
    menu('resultado');
  }
  function mostra(id, on) { const el = $(id); if (el) el.classList.toggle('is-on', on); }

  /* ------------------------------------------------------------------ */
  /* O mapa                                                              */
  /* ------------------------------------------------------------------ */
  // INICIAR VOO (o botão ou o Enter): a cabeça volta para a frente e o voo começa
  function iniciaVoo() {
    if (S.fase !== 'explora' || S.t < 0.6) return;
    S.fase = 'prepara'; S.prep0 = S.t;
    // a contagem do Tony (as luzes acendem em sequência e o motor sobe enquanto isso)
    FILA.length = 0; FALA = null; INT.hover = null; etiqueta(null);
    diz('Preparado? Lá vamos nós!', { expr: 'animado', dur: 1.0 });
    depois(1.0, '3…', { expr: 'focado', dur: 0.8 }); depois(1.8, '2…', { expr: 'focado', dur: 0.8 }); depois(2.6, '1…', { expr: 'focado', dur: 0.8 });
    depois(3.4, 'Vamos!', { expr: 'comemorando', gesto: 'joinha', dur: 1.3 });
    OLHO.arrasto = null; OLHO.va = OLHO.vb = 0;
    limpaTeclas();
    document.body.classList.remove('ck-explorando');
  }
  function decola() {
    S.fase = 'voo'; S.v0 = S.t; document.body.classList.add('ck-voando');
    Object.assign(VOO, { giro: false, anel: null, fora: false, foraT: 0, altoT: 0, ult: {}, proxConversa: S.t + 9 });
    S.proxAnel = S.t + 1.2;
    IN.ultimo = -99;
    hud();
  }
  // o olhar sentado. Tudo por tempo (dt), igual em qualquer taxa de quadros:
  //  - o arrasto mexe no alvo; as setas/WASD dão velocidade ao alvo (com aceleração e freio);
  //  - soltando, o alvo continua com a velocidade média do fim do arrasto e freia aos poucos (inércia);
  //  - para cima e para baixo o limite é uma mola: passa um pouco e volta macio;
  //  - a câmera persegue o alvo com uma suavização exponencial (acelera e desacelera sozinha)
  function olha(dt) {
    const A = AJUSTE_OLHAR;
    if (S.fase === 'prepara') {
      // de volta para a frente, suave (e o voo começa quando chega)
      const k = 1 - Math.exp(-dt * 5);
      OLHO.a += angulo(0, OLHO.a) * k; OLHO.b += (0 - OLHO.b) * k;
      if (Math.abs(OLHO.a) < 0.002 && Math.abs(OLHO.b) < 0.002) OLHO.a = OLHO.b = 0;
      OLHO.ta = OLHO.a; OLHO.tb = OLHO.b; OLHO.va = OLHO.vb = 0;
      if (S.t - S.prep0 >= PREPARA) { OLHO.a = OLHO.b = OLHO.ta = OLHO.tb = 0; decola(); }
      return;
    }
    if (S.fase !== 'explora') { OLHO.ta = OLHO.a; OLHO.tb = OLHO.b; return; }
    if (!OLHO.arrasto) {
      const tem = (...c) => c.some((x) => IN.teclas.has(x));
      const ix = (tem('ArrowRight', 'KeyD') ? 1 : 0) - (tem('ArrowLeft', 'KeyA') ? 1 : 0);
      const iy = (tem('ArrowUp', 'KeyW') ? 1 : 0) - (tem('ArrowDown', 'KeyS') ? 1 : 0);
      // com tecla: acelera até a velocidade das setas; sem tecla: o atrito freia (a inércia)
      const ka = 1 - Math.exp(-dt * (ix ? 5 : A.atrito)), kb = 1 - Math.exp(-dt * (iy ? 5 : A.atrito + 1));
      OLHO.va += (ix * A.setas * A.sens - OLHO.va) * ka;
      OLHO.vb += (iy * A.setas * 0.55 * A.sens - OLHO.vb) * kb;
      OLHO.ta += OLHO.va * dt; OLHO.tb += OLHO.vb * dt;
      // a mola dos limites (de cima e de baixo): o alvo volta macio para dentro
      const lim = clamp(OLHO.tb, OLHA_BAIXO, OLHA_CIMA);
      if (lim !== OLHO.tb) { OLHO.tb += (lim - OLHO.tb) * (1 - Math.exp(-dt * A.mola)); OLHO.vb *= Math.exp(-dt * 12); }
    }
    // a câmera persegue o alvo (o giro pelo caminho mais curto; os dois ficam juntos dentro de ±π)
    const k = 1 - Math.exp(-dt * A.segue);
    OLHO.a += angulo(OLHO.ta, OLHO.a) * k; OLHO.b += (OLHO.tb - OLHO.b) * k;
    const volta = angulo(OLHO.a, 0) - OLHO.a;
    OLHO.a += volta; OLHO.ta += volta;
  }
  // o quanto o alvo passa do limite enquanto arrasta (com "borracha": cada vez mais duro)
  function borracha(b) {
    const A = AJUSTE_OLHAR;
    if (b > OLHA_CIMA) return OLHA_CIMA + (b - OLHA_CIMA) * A.borracha;
    if (b < OLHA_BAIXO) return OLHA_BAIXO + (b - OLHA_BAIXO) * A.borracha;
    return b;
  }
  // a diferença a − b de dois ângulos, de −π a π
  const angulo = (a, b) => { const d = a - b; return (((d + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI; };
  // arrastar a vista (mouse ou dedo) na tela do jogo: a cabeça segue o ponteiro; soltando, continua um pouco (inércia)
  const PONTEIRO = {
    down(ev) {
      if (S.fase !== 'explora' || ev.button > 0) return;
      ev.preventDefault();
      som.liga();
      OLHO.arrasto = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, t: performance.now(), x0: ev.clientX, y0: ev.clientY, t0: performance.now(), mov: 0, tipo: ev.pointerType };
      INT.hover = null; etiqueta(null);
      OLHO.va = OLHO.vb = 0; OLHO.hist = [];
      OLHO.ta = OLHO.a + angulo(OLHO.ta, OLHO.a); // (pega a câmera onde ela está indo)
      try { ev.target.setPointerCapture(ev.pointerId); } catch (e) { /* sem captura */ }
      document.body.classList.add('ck-arrastando');
    },
    move(ev) {
      const d = OLHO.arrasto;
      if (!d || d.id !== ev.pointerId || S.fase !== 'explora') return;
      // (o mundo anda junto com o dedo: 1 px arrastado = 1 px da tela, vezes a sensibilidade)
      const tela = $('game'), larg = tela ? tela.getBoundingClientRect().width : innerWidth;
      const k = (V.k ? V.k.VW / Math.max(1, larg) / F : 0.002) * AJUSTE_OLHAR.sens, agora = performance.now();
      const da = -(ev.clientX - d.x) * k, db = (ev.clientY - d.y) * k;
      d.bCru = (d.bCru == null ? OLHO.tb : d.bCru) + db;
      OLHO.ta += da; OLHO.tb = borracha(d.bCru);
      // o histórico dos últimos movimentos (para a inércia: a velocidade média dos últimos 90 ms)
      OLHO.hist.push([agora, da, db]); while (OLHO.hist.length && agora - OLHO.hist[0][0] > 120) OLHO.hist.shift();
      d.mov += Math.abs(ev.clientX - d.x) + Math.abs(ev.clientY - d.y);
      d.x = ev.clientX; d.y = ev.clientY; d.t = agora;
    },
    up(ev) {
      const d = OLHO.arrasto;
      if (!d || d.id !== ev.pointerId) return;
      OLHO.arrasto = null;
      // arrastar não conta como clique: só um toque curto e quase parado
      if (d.mov < 7 && performance.now() - d.t0 < 450) { OLHO.va = OLHO.vb = 0; document.body.classList.remove('ck-arrastando'); clique(ev.clientX, ev.clientY, d.tipo !== 'mouse'); return; }
      // a inércia: a velocidade média dos últimos 90 ms do arrasto (parado um tempinho antes de soltar: sem inércia)
      const agora = performance.now(), rec = OLHO.hist.filter((h) => agora - h[0] <= 90);
      if (rec.length >= 2 && agora - d.t < 70) {
        const dur = Math.max(0.03, (agora - rec[0][0]) / 1000);
        OLHO.va = clamp(rec.reduce((s2, h) => s2 + h[1], 0) / dur, -5, 5); OLHO.vb = clamp(rec.reduce((s2, h) => s2 + h[2], 0) / dur, -2.5, 2.5);
      } else OLHO.va = OLHO.vb = 0;
      OLHO.hist = [];
      document.body.classList.remove('ck-arrastando');
    },
  };
  // a pilotagem acabou: o Tony aparece e assume (os controles travam; o avião se estabiliza sozinho)
  function acabouPilotagem(game) {
    document.body.classList.remove('ck-voando');
    S.fase = 'tony';
    S.tony0 = S.t;
    S.falou = false; S.legendaTony = false;
    limpaTeclas();
    document.body.classList.add('ck-tony');
  }
  function legendaTony(on) {
    let el = $('ckLegenda');
    if (!el) { el = document.createElement('div'); el.id = 'ckLegenda'; el.className = 'cab-legenda ck-legenda'; el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
    if (!on) { el.classList.remove('is-on'); return; }
    el.innerHTML = '<b>Tony · o comandante</b><span>Agora eu assumo.</span>';
    el.classList.remove('is-on'); void el.offsetWidth; el.classList.add('is-on');
  }
  function fim(game) {
    if (S.done) return;
    S.done = true;
    game.goTo(DL.MAPS.chegada ? 'chegada' : DL.MAPS.lago ? 'lago' : 'rua');
  }
  const teclaSolta = (ev) => IN.teclas.delete(ev.code);
  const limpaTeclas = () => { IN.teclas.clear(); IN.toque.clear(); IN.leme.x = 0; IN.leme.y = 0; };

  DL.registerMap({
    id: 'cockpit',
    name: 'Cockpit',
    tiles: ['###', '#.#', '###'],
    items: [],
    spawn: [1, 1],
    enter(game) {
      Object.assign(S, { pausa: false, menu: null, t: 0, done: false, skipAt: null, fase: 'explora', fimT: null, v0: 0, cartao: 0, tony0: null, falou: false, legendaTony: false,
        c0: 0, pula0: null, claro0: null, cenaVista: false, cinto: true, sons: {} });
      Object.assign(OLHO, { a: 0, b: 0, ta: 0, tb: 0, va: 0, vb: 0, arrasto: null, porta: 0, hist: [] });
      Object.assign(TV, { olhaAte: 0, proxOlha: 5, gesto: 'nada', gestoAte: 0, proxGesto: 9 });
      Object.assign(ESPIA, { prox: 14, t0: -1 }); S.espia = false;
      if (DL.Tony && DL.Tony.prepara) DL.Tony.prepara();
      Object.assign(EST, { pisca: null, bob: 0, bobV: 0, inter: [true, false, true, true], vermelho: -9, gpsAte: -9, gpsZoom: 1, radioAte: -9, cafe: -9, bebeu: 0, bebido: true, foto: -9, manche: -9, cliquesTony: [], toque: null, toqueAte: 0 });
      FALA = null; FILA.length = 0; INT.hover = null; AVES = [];
      S.proxAves = 9; S.nAves = 0; S.proxTravessia = 22; S.neblina = 0;
      monta(game.scene.canvas.width, game.scene.canvas.height);
      reinicia();
      // (&t= só vale para o mapa pedido em ?mapa=; chegando de outra cena, começa do começo, sentado explorando)
      //  &t=SEGUNDOS pula para esse momento do VOO (o voo começa já decolado)
      const q = new URLSearchParams(location.search), t0 = q.get('mapa') === 'cockpit' ? parseFloat(q.get('t')) : 0;
      // chegando da cabine (assistiu até o fim), ou com &cena=1: a cutscene continua aqui (planos 5 a 8)
      const pediu = DL.Cockpit && DL.Cockpit.entrada === 'cena';
      if (DL.Cockpit) DL.Cockpit.entrada = null;
      if (!(t0 > 0) && (pediu || (q.get('mapa') === 'cockpit' && q.get('cena') === '1'))) { S.fase = 'cena'; S.cinto = false; document.body.classList.add('ck-cena'); }
      if (t0 > 0) {
        S.fase = 'voo'; S.v0 = 0;
        for (let tt = 0; tt < Math.min(t0, DURACAO); tt += 1 / 30) { S.t = tt; simula(1 / 30, false); }
        S.t = Math.max(t0, 1); S.proxAnel = S.t + 0.5;
        if (t0 >= DURACAO) { acabouPilotagem(game); S.tony0 = DURACAO; }
      }
      game.locked = true;
      game.player.hidden = true;
      document.body.classList.add('in-cutscene', 'cockpit-on');
      document.body.classList.toggle('ck-explorando', S.fase === 'explora');
      $('cutscene').hidden = false;
      $('cutSkip').onclick = () => { if (S.fase === 'cena') pulaCena(); else if (S.fase !== 'explora' && S.fase !== 'prepara' && S.skipAt == null) S.skipAt = S.t; };
      game.scene.drawInstead = () => { quadro(game.scene); return true; };
      montaUI();
      window.addEventListener('keyup', teclaSolta);
      window.addEventListener('blur', limpaTeclas);
      const tela = $('game');
      if (tela) { tela.addEventListener('pointerdown', PONTEIRO.down); }
      window.addEventListener('pointermove', PONTEIRO.move);
      window.addEventListener('pointermove', paira);
      window.addEventListener('pointerup', PONTEIRO.up);
      window.addEventListener('pointercancel', PONTEIRO.up);
      som.liga();
      // a chegada (a cena seguinte) já é pintada agora, com a tela ainda preta da troca: nada trava depois
      if (DL.Chegada) DL.Chegada.prepara(game.scene.canvas.width, game.scene.canvas.height);
    },
    update(game, dt) {
      if (S.done) return;
      dt = Math.min(dt, 0.05);
      if (S.pausa) return; // (em pausa o tempo para; a tela continua desenhando o último quadro)
      S.t += dt;
      if (S.fase === 'cena') cena(game); else falas();
      aves(dt);
      EST.gpsZoom += ((S.t < EST.gpsAte ? 2.6 : 1) - EST.gpsZoom) * Math.min(1, dt * 3);
      if (Math.abs(EST.gpsZoom - 1) < 0.02) EST.gpsZoom = 1;
      if (EST.cafe > 0 && S.t - EST.cafe >= 1.9 && !EST.bebido) { EST.bebido = true; EST.bebeu = Math.min(1, EST.bebeu + 1 / 3); }
      if (S.t - EST.cafe < 1.9) EST.bebido = false;
      olha(dt);
      // a mola do Biscoito (a turbulência e o giro mexem nele)
      EST.bobV += (-55 * EST.bob - 2.6 * EST.bobV + Math.sin(S.t * 9.7) * 1.2 + (P.giroT >= 0 ? 30 * Math.sin(P.giro) : 0) + (P.roll - (EST.rollAnt || 0)) * 400) * dt;
      EST.rollAnt = P.roll; EST.bob = clamp(EST.bob + EST.bobV * dt, -0.9, 0.9);
      if (S.fase === 'voo') vooFalas(dt);
      espia(S.t);
      const pilotando = S.fase === 'voo';
      if (MODO === 'giro' && DL.GiroAviao) {
        const Gi = DL.GiroAviao;
        if (S.fase !== 'voo' && S.fase !== 'prepara' && !PASSO && Gi.ligado()) Gi.desligar();
        if (Gi.ligado() && lemeMostra) { const g = Gi.ler(); lemeMostra(g.x, g.y); }
      }
      simula(dt, pilotando);
      // o cartão dos controles: aparece logo depois de decolar e some sozinho (ou antes, se o jogador já está pilotando)
      const u = S.t - S.v0;
      const cartao = S.fase === 'voo' && u >= CARTAO[0] && u < CARTAO[1] && !(IN.ultimo > S.v0 + 2.5);
      if (cartao !== !!S.cartao) { S.cartao = cartao; mostra('ckCartao', cartao); }
      if (S.fase === 'voo' && u >= DURACAO) fimDoVoo();
      if (S.fase === 'tony') {
        const w = S.t - S.tony0;
        if (!S.falou && w >= TONY.fala) { S.falou = true; som.fala(); }
        const leg = w >= TONY.legenda[0] && w < TONY.legenda[1];
        if (leg !== S.legendaTony) { S.legendaTony = leg; legendaTony(leg); }
        if (w >= TONY.fim && S.fimT == null) S.fimT = S.t;
      }
      if (S.fimT != null && S.t >= S.fimT + 0.65) fim(game);
      if (S.skipAt != null && S.t >= S.skipAt + 0.45) fim(game);
    },
    key(game, ev) {
      if (ev.type !== 'keydown') return true;
      som.liga(); // (o navegador só deixa tocar som depois de uma tecla ou toque)
      // com o menu aberto, as teclas são dele (Enter/Espaço apertam o botão; Esc continua)
      if (S.menu) {
        if (ev.code === 'Escape' && S.menu === 'pausa') { continua(); ev.preventDefault(); }
        else if (ev.code === 'Escape' && PASSO === 'escolha') { escolha(null); ev.preventDefault(); }
        return true;
      }
      if (S.fase === 'cena') { if (ev.code === 'Escape') pulaCena(); }
      else if (S.fase === 'explora' || S.fase === 'prepara') {
        if (ev.code === 'Enter' || ev.code === 'NumpadEnter') { if (!ev.repeat) iniciaVoo(); }
        else if (S.fase === 'explora') IN.teclas.add(ev.code);
      } else if (ev.code === 'Escape' || ev.code === 'KeyP') { if (S.fase === 'voo') pausa(); else if (ev.code === 'Escape' && S.skipAt == null) S.skipAt = S.t; }
      else if (ev.code === 'Space') { if (!ev.repeat && S.fase === 'voo') IN.giro = true; }
      else IN.teclas.add(ev.code);
      ev.preventDefault();
      return true;
    },
    leave(game) {
      game.scene.drawInstead = null;
      window.removeEventListener('keyup', teclaSolta);
      window.removeEventListener('blur', limpaTeclas);
      const tela = $('game');
      if (tela) tela.removeEventListener('pointerdown', PONTEIRO.down);
      window.removeEventListener('pointermove', PONTEIRO.move);
      window.removeEventListener('pointermove', paira);
      etiqueta(null); FALA = null; FILA.length = 0;
      window.removeEventListener('pointerup', PONTEIRO.up);
      window.removeEventListener('pointercancel', PONTEIRO.up);
      OLHO.arrasto = null;
      limpaTeclas();
      giroLiga(false); PASSO = null; MODO = 'leme';
      desmontaUI();
      legendaTony(false);
      balao(null);
      document.body.classList.remove('ck-tony', 'ck-explorando', 'ck-arrastando', 'ck-cena', 'ck-voando', 'ck-menu-on', 'ck-menu-pausa');
      S.menu = null; S.pausa = false;
      som.desliga();
      document.body.classList.remove('in-cutscene', 'cockpit-on');
      $('cutscene').hidden = true;
    },
  });
  DL.Cockpit = { S, P, V, IN, OLHO, DURACAO, N_ANEIS, TONY, ESPIA, CENA, EST, INT, ALVOS, age, iniciaVoo, entrada: null };
})();
