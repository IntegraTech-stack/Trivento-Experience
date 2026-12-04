/* Venti Experience — o COCKPIT (primeira pessoa), depois da cabine: o jogador pilota um pouco.
   Testar: index.html?mapa=cockpit  (&t=SEGUNDOS pula para um momento)

   Controles (como num avião de verdade: o manche puxado levanta o nariz):
     ← → / A D   inclina e vira          ↓ / S   puxa: o nariz SOBE        ↑ / W   empurra: o nariz DESCE
     Espaço      giro de 360°            Esc     pular
   No celular: setas na tela (esquerda) e o botão 360 (direita).
   Objetivo leve: passar pelos anéis de luz (sem game over). Sem ninguém apertar nada o avião volta a
   voar reto e nivelado sozinho. Depois de DURACAO segundos a pilotagem acaba: o Tony (tony.js), a IA da
   Serra Dourada, aparece em holograma no painel, diz "Agora eu assumo.", os controles travam, as mãos
   soltam o manche, o avião se estabiliza e o manche passa a se mexer sozinho. Depois: a chegada (chegada.js).

   Camadas de cada quadro (tela pequena de 360 px de altura, ampliada com pixels nítidos):
     1 lá fora, girando em volta do olho do piloto: o panorama (céu do pôr do sol + mar de nuvens, 360°),
       as nuvens em 3D vindo na nossa direção e os anéis
     2 os reflexos do vidro   3 o cockpit parado (DL.CockpitArte)   4 instrumentos, luzes, manche e mãos */
(function () {
  'use strict';
  const DL = window.DL, R = DL.R, CA = DL.CockpitArte;
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  /* ------------------------------------------------------------------ */
  /* Ajustes                                                             */
  /* ------------------------------------------------------------------ */
  const DURACAO = 45;          // segundos de pilotagem (mude aqui)
  const INTRO = 2.2;           // o "sentar" antes de pilotar (entra do preto, a vista assenta)
  const CARTAO = [0.6, 7.5];   // quando o cartão dos controles aparece e some
  const VEL = 260;             // velocidade (unidades do mundo por segundo)
  const F = 420;               // a "lente": px da tela por unidade a 1 de distância
  const GIRO = 1.7;            // segundos do giro de 360°
  const ANEL_R = 46;           // raio dos anéis (unidades do mundo)
  const N_ANEIS = 5;            // quantos anéis no voo todo
  const ANEL_LONGE = 1350;     // a que distância o anel aparece (~5 s até chegar nele)
  // espalhados pelo voo: o primeiro logo depois de sentar, o último chega uns segundos antes do Tony
  const ANEL_CADA = Math.max(1, (DURACAO - 8) / Math.max(1, N_ANEIS - 1));
  const ALT_MAX = 90;          // o quanto o avião pode subir/descer do nível (unidades)
  // o Tony (segundos contados a partir do fim da pilotagem): entra, fala, as mãos soltam o manche, a cena termina
  const TONY = { entra: [0, 0.9], fala: 0.9, legenda: [0.9, 4.3], solta: [1.6, 2.6], fim: 5.2 };
  // as sílabas de "A-go-ra eu as-su-mo." (início, duração, tom): a boca abre em cada uma
  const SILABAS = [[0, 0.13, 1.0], [0.15, 0.12, 1.12], [0.29, 0.14, 1.05], [0.47, 0.18, 1.2], [0.72, 0.12, 1.08], [0.86, 0.12, 1.0], [1.0, 0.26, 0.84]];

  /* ------------------------------------------------------------------ */
  /* Lá fora: o panorama de 360° (céu, sol, mar de nuvens), pintado uma vez */
  /* ------------------------------------------------------------------ */
  const CEU = ['#1e1630', '#3a1e48', '#682a52', '#a8323e', '#d8502e', '#f07a2a', '#f9a83a', '#fdd46a', '#fff3c0'];
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const CEU_RGB = CEU.map(rgb);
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
    V.cv = DL.mk(V.k.W, V.k.H); V.g = V.cv.getContext('2d'); V.g.imageSmoothingEnabled = false;
    // o panorama tem que cobrir a tela toda girando em volta do olho, mais a subida/descida do nariz
    const ey = V.k.oy + 136, D = 2 * Math.ceil(Math.hypot(V.k.W / 2, Math.max(ey, V.k.H - ey))) + 2 * Math.round(Math.tan(0.4) * F);
    if (!V.pano || V.D < D) { V.D = D; V.pano = fazPanorama(D); }
    if (!SPR3) fazSprites();
  }

  /* ------------------------------------------------------------------ */
  /* O estado: o avião, as entradas, as nuvens e os anéis                */
  /* ------------------------------------------------------------------ */
  const S = { t: 0, done: false, skipAt: null, fase: 'voo', fimT: null };
  const P = { x: 0, z: 0, h: 0, psi: 0, roll: 0, pitch: 0, giro: 0, giroT: -1, mRoll: 0, mPuxa: 0 };
  const IN = { teclas: new Set(), toque: new Set(), giro: false, ultimo: -99 };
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
    S.aneis = 0; S.pegos = 0; S.proxAnel = INTRO + 1.2;
  }

  // as entradas juntas: teclado + botões de toque. ix: direita +; iy: puxar (nariz sobe) +
  function entradas() {
    const tem = (...c) => c.some((x) => IN.teclas.has(x) || IN.toque.has(x));
    const ix = (tem('ArrowRight', 'KeyD', 'dir') ? 1 : 0) - (tem('ArrowLeft', 'KeyA', 'esq') ? 1 : 0);
    const iy = (tem('ArrowDown', 'KeyS', 'puxa') ? 1 : 0) - (tem('ArrowUp', 'KeyW', 'empurra') ? 1 : 0);
    return { ix, iy };
  }

  function simula(dt, pilotando) {
    const { ix, iy } = pilotando ? entradas() : { ix: 0, iy: 0 };
    if (ix || iy) IN.ultimo = S.t;
    // o giro de 360° (Espaço ou o botão): uma volta inteira, suave nas pontas
    if (pilotando && IN.giro && P.giroT < 0) { P.giroT = 0; som.giro(); }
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
      if (q.f < 30 || Math.abs(q.dir) > 2600 || q.f > 3200) NUV[i] = nuvemNova(false);
    }
    // anéis: aparecem um de cada vez; passou pelo plano do anel → pegou (se estava dentro) ou passou
    if (pilotando && S.aneis < N_ANEIS && S.t >= S.proxAnel) { ANEIS.push(anelNovo(S.aneis)); S.aneis++; S.proxAnel = S.t + ANEL_CADA; hud(); }
    for (const a of ANEIS) {
      if (!a.vivo) continue;
      const q = projeta(P, a.x, a.y, a.z);
      if (a.fAnt > 0 && q.f <= 0) {
        a.vivo = false;
        if (Math.hypot(q.dir, q.up) < ANEL_R * 1.15) { a.pego = true; S.pegos++; som.anel(S.pegos); BRILHOS.push({ t: 0 }); hud(); }
      }
      a.fAnt = q.f;
      if (q.f > 4000) a.vivo = false;
    }
    for (const b of BRILHOS) b.t += dt;
    BRILHOS = BRILHOS.filter((b) => b.t < 0.8);
    som.ajusta(P);
  }

  // o que os instrumentos mostram
  function leitura() {
    return {
      roll: P.roll + P.giro, pitch: P.pitch,
      vel: 250 - P.pitch * 160, alt: 12000 + P.h * 9, vs: Math.sin(P.pitch) * VEL * 0.5 * 25,
      rumo: ((90 + (P.psi * 180) / Math.PI) % 360 + 360) % 360, n1: 86 + Math.sin(S.t * 0.9) * 0.4 + Math.max(0, P.pitch) * 20, relogio: S.t + 23,
      fuel: 0.72 - S.t * 0.0008,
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
    const k = V.k, g = V.g, W = k.W, H = k.H, t = S.t, s = leitura();
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    // 1 lá fora, girando em volta do olho do piloto
    const tremor = Math.round(Math.sin(t * 23) * 0.6 + Math.sin(t * 37) * 0.4 + (P.giroT >= 0 ? Math.sin(t * 50) : 0));
    const ox = k.cx, oy = k.oy + 136 + tremor, rollV = P.roll + P.giro;
    g.save();
    g.translate(ox, oy);
    g.rotate(-rollV);
    const D = V.D, hz = Math.round(Math.tan(P.pitch) * F);   // nariz para cima = o horizonte desce
    // fundo de segurança (se o panorama não cobrir: céu em cima, nuvens embaixo)
    g.fillStyle = CEU[0]; g.fillRect(-D, -D * 2, D * 2, D * 2 + hz);
    g.fillStyle = '#8a3448'; g.fillRect(-D, hz, D * 2, D * 2);
    // o panorama: a coluna do rumo atual fica no meio da tela
    let col = (PW / 2 + P.psi * F) % PW; if (col < 0) col += PW;
    const x0 = Math.round(-col), y0 = hz - (D >> 1);
    for (let x = x0 - PW; x < D; x += PW) if (x + PW > -D && x < D) g.drawImage(V.pano, x, y0);
    // nuvens e anéis em 3D (de longe para perto)
    const lista = [];
    for (const n of NUV) { const q = projeta(P, n.x, n.y, n.z); if (q.f > 40) lista.push({ q, n }); }
    for (const a of ANEIS) if (a.vivo) { const q = projeta(P, a.x, a.y, a.z); if (q.f > 20) lista.push({ q, a }); }
    lista.sort((p, q) => q.q.f - p.q.f);
    for (const it of lista) {
      const q = it.q;
      if (it.n) {
        const w = Math.round(it.n.tam * q.k), h = Math.round((w * it.n.img.height) / it.n.img.width);
        if (w < 3 || w > 2600) continue;
        const x = Math.round(q.sx - w / 2), y = Math.round(q.sy - h * 0.7);
        if (x > D || x + w < -D || y > D || y + h < -D) continue;
        // perto demais: a nuvem fica transparente (passamos por ela)
        g.globalAlpha = clamp((q.f - 40) / 260, 0, 1) * clamp((3100 - q.f) / 500, 0, 1);
        g.drawImage(it.n.img, x, y, w, h);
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
    g.restore();
    // a seta que aponta o próximo anel quando ele está fora da vista
    seta(g, k);
    // 2 o vidro, 3 o cockpit, 4 o que muda
    CA.vidro(g, k);
    g.drawImage(k.fixo, 0, 0);
    CA.instrumentos(g, k, s);
    const tony = S.fase !== 'voo' && S.tony0 != null ? t - S.tony0 : -1;
    CA.luzes(g, k, t, tony >= TONY.fala);
    CA.manetes(g, k, 0.78 + Math.max(0, P.pitch) * 0.4);
    // o Tony: o projetor no alto do glareshield e o holograma em cima dele
    const px = k.cx + 2, py = Math.round(k.gy(k.cx + 2));
    if (DL.Tony) {
      DL.Tony.projetor(g, px, py, tony >= 0);
      if (tony >= 0) DL.Tony.holograma(g, px, py - 10, { entra: smooth(TONY.entra[0], TONY.entra[1], tony), boca: bocaTony(tony - TONY.fala), pisca: (tony % 3.1) > 2.95 || (tony > 2.9 && tony < 3.02), t }, px, py - 3);
    }
    CA.manche(g, k, P.mRoll, P.mPuxa, tony >= 0 ? 1 - smooth(TONY.solta[0], TONY.solta[1], tony) : 1);
    CA.poeira(g, k, t);
    // o clarão dourado ao pegar um anel
    for (const b of BRILHOS) {
      const a = (1 - b.t / 0.8) * 0.35;
      g.fillStyle = 'rgba(255,214,120,' + a.toFixed(3) + ')';
      g.fillRect(0, 0, W, k.painel);
    }
    // entrada (do preto) e saída
    let preto = 1 - smooth(0, 0.8, t);
    if (S.skipAt != null) preto = Math.max(preto, smooth(S.skipAt, S.skipAt + 0.4, t));
    if (S.fimT != null) preto = Math.max(preto, smooth(S.fimT, S.fimT + 0.6, t));
    if (preto > 0.003) { g.fillStyle = 'rgba(0,0,0,' + preto.toFixed(3) + ')'; g.fillRect(0, 0, W, H); }
    // para a tela de verdade, ampliado com pixels nítidos; no começo a vista "assenta" (um zoom que volta)
    const z = 1 + 0.07 * (1 - smooth(0, INTRO, t)), dw = cw * z, dh = ch * z;
    const o = sc.ctx;
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.imageSmoothingEnabled = false;
    o.drawImage(V.cv, 0, 0, W, H, Math.round((cw - dw) / 2), Math.round((ch - dh) * 0.35), Math.round(dw), Math.round(dh));
  }
  // uma setinha âmbar na borda do para-brisa apontando o anel quando ele está fora da vista
  function seta(g, k) {
    const a = ANEIS.find((x) => x.vivo);
    if (!a || S.fase !== 'voo') return;
    const q = projeta(P, a.x, a.y, a.z), rollV = P.roll + P.giro;
    let x = q.sx, y = q.sy;
    if (q.f <= 0) { x = -x * 1e3; y = -y * 1e3; }
    // na tela (com o giro)
    const cs = Math.cos(-rollV), sn = Math.sin(-rollV), X = x * cs - y * sn, Y = x * sn + y * cs;
    const mx = k.W / 2 - 40, myT = k.oy + 136 - k.topo - 50, myB = k.gy(k.cx) - k.oy - 136 - 14;
    if (q.f > 0 && Math.abs(X) < mx && Y > -myT && Y < myB) return; // está na vista
    const ang = Math.atan2(Y, X), kx = Math.abs(Math.cos(ang)) > 1e-3 ? mx / Math.abs(Math.cos(ang)) : 1e9, ky = Math.abs(Math.sin(ang)) > 1e-3 ? (Math.sin(ang) < 0 ? myT : myB) / Math.abs(Math.sin(ang)) : 1e9;
    const d = Math.min(kx, ky), px = k.cx + Math.cos(ang) * d, py = k.oy + 136 + Math.sin(ang) * d;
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
        n = { mestre, fontes: [r, o, z, v], o, z, vg, vf, ligado: somLigado(), checa: 0 };
      },
      ajusta(p) {
        if (!n || !ac) return;
        const t = ac.currentTime;
        // o botão de som pode mudar a qualquer hora: confere de vez em quando
        if (t - n.checa > 0.5) { n.checa = t; const on = somLigado(); if (on !== n.ligado) { n.ligado = on; n.mestre.gain.setTargetAtTime(on ? 1 : 0, t, 0.2); } }
        n.o.frequency.setTargetAtTime(62 + Math.max(0, p.pitch) * 30, t, 0.3);
        n.z.frequency.setTargetAtTime(1850 + Math.max(0, p.pitch) * 300 - Math.min(0, p.pitch) * 200, t, 0.3);
        n.vg.gain.setTargetAtTime(0.01 + Math.max(0, -p.pitch) * 0.08 + (p.giroT >= 0 ? 0.05 : 0) + Math.abs(p.roll) * 0.02, t, 0.2);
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
      // o holograma ligando: um bip subindo com um chiado
      holo() {
        const c = ac; if (!c || !n) return;
        const t0 = c.currentTime + 0.01, o = c.createOscillator(), gn = c.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(320, t0); o.frequency.exponentialRampToValueAtTime(1400, t0 + 0.5);
        gn.gain.setValueAtTime(0, t0); gn.gain.linearRampToValueAtTime(0.07, t0 + 0.05); gn.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.7);
        o.connect(gn); gn.connect(n.mestre); o.start(t0); o.stop(t0 + 0.75);
        const s = c.createBufferSource(), f = c.createBiquadFilter(), sg = c.createGain();
        s.buffer = ruido(c, 1, false); f.type = 'highpass'; f.frequency.value = 3000;
        sg.gain.setValueAtTime(0.03, t0); sg.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.8);
        s.connect(f); f.connect(sg); sg.connect(n.mestre); s.start(t0); s.stop(t0 + 0.85);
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
  function montaUI() {
    desmontaUI();
    const ui = document.createElement('div');
    ui.id = 'cockpitUI'; ui.className = 'ck-ui' + (toque() ? ' is-toque' : '');
    ui.innerHTML =
      '<div class="ck-hud" id="ckHud" aria-live="polite"></div>' +
      '<div class="ck-cartao" id="ckCartao" role="note">' +
        '<b>Você está no comando!</b>' +
        (toque()
          ? '<span><i>◀ ▶</i> inclinar e virar</span><span><i>▼</i> puxar: o nariz sobe</span><span><i>▲</i> empurrar: o nariz desce</span><span><i>360</i> giro completo</span>'
          : '<span><kbd>←</kbd><kbd>→</kbd> ou <kbd>A</kbd><kbd>D</kbd> inclinar e virar</span><span><kbd>↓</kbd> ou <kbd>S</kbd> puxar: o nariz sobe</span><span><kbd>↑</kbd> ou <kbd>W</kbd> empurrar: o nariz desce</span><span><kbd>Espaço</kbd> giro de 360°</span>') +
        '<em>Passe pelos anéis de luz!</em>' +
      '</div>' +
      '<div class="ck-toque" aria-label="Controles do avião">' +
        '<div class="ck-cruz">' +
          '<button type="button" data-k="empurra" aria-label="Empurrar: o nariz desce">▲</button>' +
          '<button type="button" data-k="esq" aria-label="Inclinar para a esquerda">◀</button>' +
          '<button type="button" data-k="dir" aria-label="Inclinar para a direita">▶</button>' +
          '<button type="button" data-k="puxa" aria-label="Puxar: o nariz sobe">▼</button>' +
        '</div>' +
        '<button type="button" class="ck-360" data-k="giro" aria-label="Giro de 360 graus">360</button>' +
      '</div>';
    document.body.appendChild(ui);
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
    hud();
  }
  function desmontaUI() { const el = $('cockpitUI'); if (el) el.remove(); IN.toque.clear(); }
  function hud() {
    const el = $('ckHud'); if (!el) return;
    el.innerHTML = '<span>Anéis</span><b>' + S.pegos + '<small>/' + N_ANEIS + '</small></b>';
    el.classList.remove('is-pego'); void el.offsetWidth;
    if (S.pegos) el.classList.add('is-pego');
  }
  function mostra(id, on) { const el = $(id); if (el) el.classList.toggle('is-on', on); }

  /* ------------------------------------------------------------------ */
  /* O mapa                                                              */
  /* ------------------------------------------------------------------ */
  // a pilotagem acabou: o Tony aparece e assume (os controles travam; o avião se estabiliza sozinho)
  function acabouPilotagem(game) {
    S.fase = 'tony';
    S.tony0 = S.t;
    S.falou = false; S.legendaTony = false;
    limpaTeclas();
    document.body.classList.add('ck-tony');
    som.holo();
  }
  function legendaTony(on) {
    let el = $('ckLegenda');
    if (!el) { el = document.createElement('div'); el.id = 'ckLegenda'; el.className = 'cab-legenda ck-legenda'; el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
    if (!on) { el.classList.remove('is-on'); return; }
    el.innerHTML = '<b>Tony · IA da Serra Dourada</b><span>Agora eu assumo.</span>';
    el.classList.remove('is-on'); void el.offsetWidth; el.classList.add('is-on');
  }
  function fim(game) {
    if (S.done) return;
    S.done = true;
    game.goTo(DL.MAPS.chegada ? 'chegada' : DL.MAPS.lago ? 'lago' : 'rua');
  }
  const teclaSolta = (ev) => IN.teclas.delete(ev.code);
  const limpaTeclas = () => { IN.teclas.clear(); IN.toque.clear(); };

  DL.registerMap({
    id: 'cockpit',
    name: 'Cockpit',
    tiles: ['###', '#.#', '###'],
    items: [],
    spawn: [1, 1],
    enter(game) {
      Object.assign(S, { t: 0, done: false, skipAt: null, fase: 'voo', fimT: null, cartao: 0, tony0: null, falou: false, legendaTony: false });
      monta(game.scene.canvas.width, game.scene.canvas.height);
      reinicia();
      // (&t= só vale para o mapa pedido em ?mapa=; chegando de outra cena, começa do começo)
      const q = new URLSearchParams(location.search), t0 = q.get('mapa') === 'cockpit' ? parseFloat(q.get('t')) : 0;
      if (t0 > 0) { // pula para um momento: o avião "voa" esse tempo sozinho
        for (let tt = 0; tt < Math.min(t0, INTRO + DURACAO); tt += 1 / 30) { S.t = tt; simula(1 / 30, false); }
        S.t = t0; S.proxAnel = Math.max(S.proxAnel, t0 + 0.5);
        if (t0 >= INTRO + DURACAO) { acabouPilotagem(game); S.tony0 = INTRO + DURACAO; }
      }
      game.locked = true;
      game.player.hidden = true;
      document.body.classList.add('in-cutscene', 'cockpit-on');
      $('cutscene').hidden = false;
      $('cutSkip').onclick = () => { if (S.skipAt == null) S.skipAt = S.t; };
      game.scene.drawInstead = () => { quadro(game.scene); return true; };
      montaUI();
      window.addEventListener('keyup', teclaSolta);
      window.addEventListener('blur', limpaTeclas);
      som.liga();
      // a chegada (a cena seguinte) já é pintada agora, com a tela ainda preta da troca: nada trava depois
      if (DL.Chegada) DL.Chegada.prepara(game.scene.canvas.width, game.scene.canvas.height);
    },
    update(game, dt) {
      if (S.done) return;
      dt = Math.min(dt, 0.05);
      S.t += dt;
      const pilotando = S.fase === 'voo' && S.t >= INTRO;
      simula(dt, pilotando);
      // o cartão dos controles: aparece no começo e some sozinho
      const cartao = S.t >= CARTAO[0] && S.t < CARTAO[1] && S.fase === 'voo' && !(IN.ultimo > INTRO + 2.5); // (some antes se o jogador já está pilotando)
      if (cartao !== !!S.cartao) { S.cartao = cartao; mostra('ckCartao', cartao); }
      if (S.fase === 'voo' && S.t >= INTRO + DURACAO) acabouPilotagem(game);
      if (S.fase === 'tony') {
        const u = S.t - S.tony0;
        if (!S.falou && u >= TONY.fala) { S.falou = true; som.fala(); }
        const leg = u >= TONY.legenda[0] && u < TONY.legenda[1];
        if (leg !== S.legendaTony) { S.legendaTony = leg; legendaTony(leg); }
        if (u >= TONY.fim && S.fimT == null) S.fimT = S.t;
      }
      if (S.fimT != null && S.t >= S.fimT + 0.65) fim(game);
      if (S.skipAt != null && S.t >= S.skipAt + 0.45) fim(game);
    },
    key(game, ev) {
      if (ev.type !== 'keydown') return true;
      som.liga(); // (o navegador só deixa tocar som depois de uma tecla ou toque)
      if (ev.code === 'Escape') { if (S.skipAt == null) S.skipAt = S.t; }
      else if (ev.code === 'Space') { if (!ev.repeat) IN.giro = true; }
      else IN.teclas.add(ev.code);
      ev.preventDefault();
      return true;
    },
    leave(game) {
      game.scene.drawInstead = null;
      window.removeEventListener('keyup', teclaSolta);
      window.removeEventListener('blur', limpaTeclas);
      limpaTeclas();
      desmontaUI();
      legendaTony(false);
      document.body.classList.remove('ck-tony');
      som.desliga();
      document.body.classList.remove('in-cutscene', 'cockpit-on');
      $('cutscene').hidden = true;
    },
  });
  DL.Cockpit = { S, P, V, IN, DURACAO, N_ANEIS, TONY };
})();
