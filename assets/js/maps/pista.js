/* Venti Experience — a PISTA (só se assiste, botão "Pular"), entre o aeroporto e a cabine. Fim de tarde.
   Isométrico, como a rua (rua.js): o chão é pintado UMA vez e cada peça é um sprite pronto; cada quadro só
   copia. O avião e as peças de pátio (trator, cones) vêm prontos do aeroporto (DL.Aeroporto).

   O que tem: a pista 09-27 (asfalto, faixas da cabeceira, o "09" pintado, linha central tracejada, marcas
   de toque, luzes de borda acesas, luzes verdes da cabeceira e o PAPI ao lado); a pista de taxiamento
   paralela (linha amarela, faixa de espera, luzes azuis) e as placas amarelas e pretas ("A", "09-27");
   biruta, torre de controle, hangar com a porta aberta e "TRIVENTO EDUCAÇÃO" em rosa, caminhão de
   combustível, cerca e grama seca; a equipe de pátio: o carro SIGA-ME (xadrez, luz âmbar), o funcionário de
   colete laranja com os bastões, o trator de bagagem e os cones.

   Dois planos, com um corte no preto entre eles:
     1  o avião da Trivento taxia devagar atrás do SIGA-ME, com o beacon vermelho piscando
     2  na cabeceira 09 ele acelera e sobe (z), a sombra fica no chão e se afasta; a câmera acompanha e
        para; ele sai por cima, a tela escurece e vai para a cabine (cabine.js)

   Letra do mapa: Q (nenhum outro mapa usa; DL.FLOORS é de todos os mapas). */
(function () {
  'use strict';
  const DL = window.DL, T = DL.T, R = DL.R, hash = DL.hash, K = DL.isoKit, A = DL.Arte;
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const span = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  const smooth = (a, b, x) => { const k = span(x, a, b); return k * k * (3 - 2 * k); };
  const easeIO = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const IX = (x, y) => x - y, IY = (x, y, z) => (x + y) / 2 - (z || 0);
  const txt = (g, s, x, y, k, cor) => A.text(g, s, x, y, k, cor);
  const ROSA = '#fe0178', ROSA_ESC = '#b3004f';

  /* ------------------------------------------------------------------ */
  /* Layout (px do mundo; a pista corre em x, a cabeceira 09 fica a oeste) */
  /* ------------------------------------------------------------------ */
  const W = 165, H = 62;
  const PISTA = { x0: 200, x1: 2640, y0: 500, y1: 700, yc: 600 };
  const TAXI = { x0: 100, x1: 2640, y0: 280, y1: 380, yc: 330 };
  const LIGA = { x0: 110, x1: 190 };                     // a saída da taxiway para a cabeceira (com a faixa de espera)
  const PATIO = { x0: 240, x1: 1760, y0: 220, y1: 280 };  // o pátio de concreto na frente do hangar
  const HANGAR = { x0: 760, y0: 60, x1: 1100, y1: 210, h: 92 };
  const TORRE = { x0: 1190, y0: 96, x1: 1270, y1: 176 };
  const CAMINHAO = { x: 1290, y: 234 };
  const CERCA = { n: 40, s: 968 };
  const PAPI = { x: 940, ys: [458, 468, 478, 488] };       // 4 luzes: as 2 de perto da pista vermelhas, as 2 de fora brancas
  const BIRUTA = { x: 1760, y: 462, h: 46 };
  const PLACAS = { x: 1420, y: 398 };

  const ROWS = [];
  for (let y = 0; y < H; y++) ROWS.push('Q'.repeat(W));
  if (DL.FLOORS.Q || DL.SOLID_TILES.Q) console.warn('pista.js: a letra "Q" já é usada por outro mapa (DL.FLOORS / DL.SOLID_TILES)');
  DL.FLOORS.Q = (g, px, py) => R(g, px, py, T, T, '#a39150'); // (só até pintaChao pintar o chão de verdade)

  /* ------------------------------------------------------------------ */
  /* O chão (pintado uma vez)                                            */
  /* ------------------------------------------------------------------ */
  const GRAMA = ['#a39150', '#968546', '#ab9856', '#9c8b4a'];
  function pintaChao(c) {
    const g = c.getContext('2d'), MW = W * T, MH = H * T;
    g.setTransform(1, 0, 0, 1, 0, 0);
    // grama seca do fim de tarde, em manchas, com tufos
    for (let by = 0; by < MH; by += 32) for (let bx = 0; bx < MW; bx += 32) R(g, bx, by, 32, 32, GRAMA[Math.floor(hash(bx * 13 + by * 7) * GRAMA.length)]);
    for (let i = 0; i < 52000; i++) {
      const x = Math.floor(hash(i * 3 + 1) * MW), y = Math.floor(hash(i * 7 + 2) * MH), k = hash(i * 11 + 5);
      R(g, x, y, 1, k > 0.8 ? 2 : 1, k < 0.45 ? '#7d6e38' : k < 0.8 ? '#b9a663' : '#c9b878');
    }
    // asfalto: pista, taxiway, a saída entre elas e o pátio de concreto
    const asfalto = (x0, y0, x1, y1, base) => {
      R(g, x0, y0, x1 - x0, y1 - y0, base);
      const n = ((x1 - x0) * (y1 - y0)) / 9;
      for (let i = 0; i < n; i++) { const a = hash(i * 17 + x0 + y0 * 3), b = hash(i * 29 + y0 + x0 * 5), k = hash(i * 5 + x0); R(g, x0 + Math.floor(a * (x1 - x0)), y0 + Math.floor(b * (y1 - y0)), 1, 1, k < 0.5 ? DL.shade(base, -0.08) : DL.shade(base, 0.07)); }
    };
    R(g, PATIO.x0, PATIO.y0, PATIO.x1 - PATIO.x0, PATIO.y1 - PATIO.y0, '#b9b3a6');
    for (let x = PATIO.x0; x < PATIO.x1; x += 64) R(g, x, PATIO.y0, 1, PATIO.y1 - PATIO.y0, '#a59f92');
    R(g, PATIO.x0, PATIO.y0 + 30, PATIO.x1 - PATIO.x0, 1, '#a59f92');
    R(g, HANGAR.x0 + 20, HANGAR.y1, HANGAR.x1 - HANGAR.x0 - 40, PATIO.y0 - HANGAR.y1, '#b9b3a6');
    asfalto(TAXI.x0, TAXI.y0, TAXI.x1, TAXI.y1, '#56575c');
    asfalto(LIGA.x0, TAXI.y1, LIGA.x1, PISTA.y0, '#56575c');
    asfalto(PISTA.x0 - 60, PISTA.y0, PISTA.x1, PISTA.y1, '#47484d');
    // marcas de pneu escuras na zona de toque
    for (let i = 0; i < 90; i++) {
      const x = 560 + hash(i * 3) * 900, y = PISTA.yc + (hash(i * 7) < 0.5 ? -26 : 26) + (hash(i * 11) - 0.5) * 18;
      g.fillStyle = 'rgba(20,20,22,' + (0.15 + hash(i * 13) * 0.2).toFixed(2) + ')'; g.fillRect(x, y, 30 + hash(i * 5) * 80, 2);
    }
    const BR = '#e9e7e2', AM = '#e9b52e';
    // pista: faixas laterais, a barra da cabeceira, as faixas da cabeceira ("piano"), o 09
    R(g, PISTA.x0, PISTA.y0 + 3, PISTA.x1 - PISTA.x0, 2, BR); R(g, PISTA.x0, PISTA.y1 - 5, PISTA.x1 - PISTA.x0, 2, BR);
    R(g, PISTA.x0, PISTA.y0 + 3, 3, PISTA.y1 - PISTA.y0 - 6, BR);
    for (let y = PISTA.y0 + 12; y < PISTA.y1 - 12; y += 15) { if (Math.abs(y + 4 - PISTA.yc) < 10) continue; R(g, PISTA.x0 + 14, y, 80, 8, BR); }
    {
      const img = DL.mk(A.textW('09', 9), 5 * 9), ig = img.getContext('2d');
      txt(ig, '09', 0, 0, 9, BR);
      // deitado ao longo da pista e virado para a câmera (o alto dos algarismos para o oeste), para quem
      // assiste ler "09" e não "60" (o piloto que chega pelo oeste o leria de cabeça para baixo)
      g.save(); g.translate(PISTA.x0 + 118, PISTA.yc + img.width / 2); g.rotate(-Math.PI / 2); g.drawImage(img, 0, 0); g.restore();
    }
    // linha central tracejada
    for (let x = PISTA.x0 + 190; x < PISTA.x1 - 40; x += 80) R(g, x, PISTA.yc - 1, 48, 3, BR);
    // zona de toque (pares de faixas) e o ponto de visada (dois retângulos grandes)
    for (const [x, n] of [[430, 3], [580, 2], [880, 2], [1030, 1]]) for (const s of [-1, 1]) for (let k = 0; k < n; k++) R(g, x, PISTA.yc + s * (22 + k * 10) - 2, 60, 5, BR);
    for (const s of [-1, 1]) R(g, 700, PISTA.yc + s * 36 - 7, 110, 14, BR);
    // taxiway: linha central e bordas amarelas; a curva da saída e a faixa de espera (2 contínuas, 2 tracejadas)
    R(g, TAXI.x0 + 40, TAXI.yc - 1, TAXI.x1 - TAXI.x0 - 40, 2, AM);
    R(g, TAXI.x0, TAXI.y0 + 2, TAXI.x1 - TAXI.x0, 1, AM); R(g, LIGA.x1, TAXI.y1 - 3, TAXI.x1 - LIGA.x1, 1, AM);
    R(g, (LIGA.x0 + LIGA.x1) / 2 - 1, TAXI.yc, 2, PISTA.y0 - TAXI.yc, AM);
    for (const y of [452, 456]) R(g, LIGA.x0 + 2, y, LIGA.x1 - LIGA.x0 - 4, 2, AM);
    for (const y of [462, 466]) for (let x = LIGA.x0 + 2; x < LIGA.x1 - 2; x += 10) R(g, x, y, 6, 2, AM);
    // as luzes no chão (a base delas; o brilho é somado por cima a cada quadro)
    for (const l of LUZES) { R(g, l.x - 1, l.y - 1, 3, 3, '#2a2c31'); R(g, l.x, l.y, 1, 1, l.base); }
    // a sombra do hangar, da torre e do caminhão (o sol vem do sudeste, baixo: sombras compridas para o noroeste)
    g.fillStyle = 'rgba(40,25,15,0.22)';
    g.beginPath(); g.moveTo(HANGAR.x0, HANGAR.y1); g.lineTo(HANGAR.x0 - 60, HANGAR.y1 - 60); g.lineTo(HANGAR.x0 - 60, HANGAR.y0 - 60); g.lineTo(HANGAR.x1 - 60, HANGAR.y0 - 60); g.lineTo(HANGAR.x1, HANGAR.y0); g.lineTo(HANGAR.x0, HANGAR.y0); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(TORRE.x0 + 25, TORRE.y1 - 15); g.lineTo(TORRE.x0 - 85, TORRE.y1 - 125); g.lineTo(TORRE.x0 - 55, TORRE.y1 - 155); g.lineTo(TORRE.x0 + 55, TORRE.y1 - 45); g.closePath(); g.fill();
  }

  /* ------------------------------------------------------------------ */
  /* As luzes (base no chão; o brilho é um sprite somado com 'lighter')   */
  /* ------------------------------------------------------------------ */
  const COR_LUZ = { branca: [255, 236, 190], azul: [90, 150, 255], verde: [80, 255, 140], vermelha: [255, 60, 50], ambar: [255, 170, 40] };
  const LUZES = [];
  for (let x = PISTA.x0 + 30; x < PISTA.x1; x += 60) for (const y of [PISTA.y0 - 4, PISTA.y1 + 4]) LUZES.push({ x, y, z: 1, cor: 'branca', base: '#fff3d0', r: 6 });
  for (let y = PISTA.y0 + 4; y <= PISTA.y1 - 4; y += 16) LUZES.push({ x: PISTA.x0 - 4, y, z: 1, cor: 'verde', base: '#c8ffd8', r: 5 });
  for (let x = TAXI.x0 + 20; x < TAXI.x1; x += 64) for (const y of [TAXI.y0 - 4, TAXI.y1 + 4]) { if (y > TAXI.yc && x > LIGA.x0 - 10 && x < LIGA.x1 + 10) continue; LUZES.push({ x, y, z: 1, cor: 'azul', base: '#c8dcff', r: 5 }); }
  PAPI.ys.forEach((y, i) => LUZES.push({ x: PAPI.x + 3, y, z: 4, cor: i >= 2 ? 'vermelha' : 'branca', base: i >= 2 ? '#ffb0a8' : '#ffffff', r: 11 }));
  const HALOS = {};
  function halo(cor, r) {
    const k = cor + r;
    if (HALOS[k]) return HALOS[k];
    const c = DL.mk(r * 2, r * 2), g = c.getContext('2d'), [R0, G0, B0] = COR_LUZ[cor], gr = g.createRadialGradient(r, r, 0, r, r, r);
    gr.addColorStop(0, 'rgba(' + R0 + ',' + G0 + ',' + B0 + ',0.95)'); gr.addColorStop(0.25, 'rgba(' + R0 + ',' + G0 + ',' + B0 + ',0.45)'); gr.addColorStop(1, 'rgba(' + R0 + ',' + G0 + ',' + B0 + ',0)');
    g.fillStyle = gr; g.fillRect(0, 0, r * 2, r * 2);
    return (HALOS[k] = c);
  }
  function brilho(g, x, y, z, cor, r, a) {
    const X = IX(x, y), Y = IY(x, y, z);
    g.globalAlpha = a == null ? 1 : a;
    g.drawImage(halo(cor, r), Math.round(X - r), Math.round(Y - r));
  }

  /* ------------------------------------------------------------------ */
  /* As peças (cada uma um sprite pintado uma vez)                       */
  /* ------------------------------------------------------------------ */
  let PR = null;
  const AP = () => DL.Aeroporto;
  const spr = (x0, y0, x1, y1, alt, pad, fn) => AP().isoSpr(x0, y0, x1, y1, alt, pad, fn);
  const plana = (w, h, fn) => AP().plana(w, h, fn);
  const blit = (nome) => (g, sc) => { const s = PR[nome]; K.isoT(g, sc); g.drawImage(s.c, s.X0, s.Y0); return null; };

  function fazHangar() {
    const { x0, y0, x1, y1, h } = HANGAR, AR = 22; // AR: a altura do arco do teto
    const letreiro = plana(x1 - x0 - 40, 22, (g) => {
      R(g, 0, 0, x1 - x0 - 40, 22, '#f4f1ea'); R(g, 0, 21, x1 - x0 - 40, 1, '#c9c2b6');
      AP().logo(g, 14, 11, 8, '#ffffff');
      txt(g, 'TRIVENTO EDUCAÇÃO', 30, 5, 3, ROSA);
    });
    return spr(x0, y0, x1, y1, h + AR + 4, 3, (o, g) => {
      const PAR = { s: '#cfd3d8', e: '#aab1bb' };
      // as paredes (a da frente, ao sul, com o vão da porta aberta)
      K.box(g, x1 - 4, y0, x1, y1, 0, h, { e: PAR.e });
      const p0 = x0 + 30, p1 = x1 - 30, ph = h - 30;
      K.poly(g, [[x0, y1, 0], [p0, y1, 0], [p0, y1, h], [x0, y1, h]], PAR.s);
      K.poly(g, [[p1, y1, 0], [x1, y1, 0], [x1, y1, h], [p1, y1, h]], PAR.s);
      K.poly(g, [[p0, y1, ph], [p1, y1, ph], [p1, y1, h], [p0, y1, h]], PAR.s);
      // dentro: escuro, com o chão de concreto e as lâmpadas do teto
      K.poly(g, [[p0, y1, 0], [p1, y1, 0], [p1, y1, ph], [p0, y1, ph]], '#23262c');
      K.poly(g, [[p0, y1 - 60, 0], [p1, y1 - 60, 0], [p1, y1, 0], [p0, y1, 0]], '#3a3d43');
      for (let x = p0 + 30; x < p1; x += 60) K.box(g, x - 4, y1 - 40, x + 4, y1 - 38, ph - 6, ph - 5, { s: '#fff3d0', e: '#e8d8a8', t: '#fff3d0' });
      // as folhas da porta, abertas para os lados
      for (const [a, b] of [[p0 - 26, p0 + 2], [p1 - 2, p1 + 26]]) {
        K.box(g, a, y1 + 1, b, y1 + 4, 0, ph, { s: '#b9c0c9', e: '#9aa3b0', t: '#d8dde3' });
        for (let x = a + 4; x < b; x += 6) K.line(g, [x, y1 + 4.05, 2], [x, y1 + 4.05, ph - 2], '#a9b0ba');
      }
      // nervuras da chapa
      for (let x = x0 + 4; x < x1; x += 8) if (x < p0 || x > p1) K.line(g, [x, y1 + 0.05, 1], [x, y1 + 0.05, h - 1], 'rgba(0,0,0,0.06)');
      for (let y = y0 + 6; y < y1; y += 8) K.line(g, [x1 + 0.05, y, 1], [x1 + 0.05, y, h - 1], 'rgba(0,0,0,0.07)');
      // o teto em arco (ao longo de y), por faixas, mais claro onde pega o sol
      const N = 10, zA = (k) => h + Math.sin(k * Math.PI) * AR;
      for (let i = 0; i < N; i++) {
        const ka = i / N, kb = (i + 1) / N, ya = lerp(y0, y1, ka), yb = lerp(y0, y1, kb), za = zA(ka), zb = zA(kb);
        const lz = clamp(0.8 + (za - zb) * 0.05, 0.55, 1.1);
        K.poly(g, [[x0, ya, za], [x1, ya, za], [x1, yb, zb], [x0, yb, zb]], AP().luz('#d8dde3', lz));
      }
      // a empena leste (o arco)
      const arco = [[x1, y0, h]];
      for (let i = 0; i <= N; i++) arco.push([x1, lerp(y0, y1, i / N), zA(i / N)]);
      arco.push([x1, y1, h]);
      K.poly(g, arco, '#b8bfc8');
      // o letreiro em cima da porta
      o.parede(letreiro, [x0 + 20, y1 + 0.1, h - 2], [1, 0, 0]);
    });
  }
  function fazTorre() {
    const { x0, y0, x1, y1 } = TORRE, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    return spr(x0 - 10, y0 - 10, x1 + 10, y1 + 10, 220, 4, (o, g) => {
      K.box(g, x0, y0, x1, y1, 0, 26, { s: '#e4ded3', e: '#c9c2b6', t: '#d8d1c4' });                  // o prédio da base
      for (let x = x0 + 8; x < x1 - 4; x += 12) K.poly(g, [[x, y1 + 0.05, 10], [x + 7, y1 + 0.05, 10], [x + 7, y1 + 0.05, 20], [x, y1 + 0.05, 20]], '#5a7a9a');
      K.box(g, cx - 14, cy - 14, cx + 14, cy + 14, 26, 150, { s: '#ece8e1', e: '#cbc5b9', t: '#ece8e1' }); // a haste
      for (let z = 40; z < 140; z += 14) K.poly(g, [[cx - 2, cy + 14.05, z], [cx + 2, cy + 14.05, z], [cx + 2, cy + 14.05, z + 8], [cx - 2, cy + 14.05, z + 8]], '#4a5a72');
      K.box(g, cx - 22, cy - 22, cx + 22, cy + 22, 150, 156, { s: '#6b717b', e: '#4a505b', t: '#8a919c' });  // a base da cabine
      // a cabine de vidro (inclinada para fora), refletindo o céu da tarde
      const top = 182, ab = 26, ae = 30;
      K.poly(g, [[cx - ab, cy + ab, 156], [cx + ab, cy + ab, 156], [cx + ae, cy + ae, top], [cx - ae, cy + ae, top]], '#7a6a8a');
      K.poly(g, [[cx + ab, cy + ab, 156], [cx + ab, cy - ab, 156], [cx + ae, cy - ae, top], [cx + ae, cy + ae, top]], '#e8a070');
      for (let k = 0; k <= 4; k++) {
        const u = k / 4;
        K.line(g, [lerp(cx - ab, cx + ab, u), cy + ab, 156], [lerp(cx - ae, cx + ae, u), cy + ae, top], '#2a2e35');
        K.line(g, [cx + ab, lerp(cy + ab, cy - ab, u), 156], [cx + ae, lerp(cy + ae, cy - ae, u), top], '#2a2e35');
      }
      K.line(g, [cx - 20, cy + ae, top - 4], [cx - 10, cy + ab, 160], 'rgba(255,255,255,0.4)');
      K.line(g, [cx + ae, cy + 6, top - 4], [cx + ab, cy + 16, 160], 'rgba(255,255,255,0.45)');
      K.box(g, cx - 32, cy - 32, cx + 32, cy + 32, top, top + 5, { s: '#3a3f47', e: '#2a2e35', t: '#5d6573' }); // o teto
      K.box(g, cx - 1, cy - 1, cx + 1, cy + 1, top + 5, top + 32, { s: '#9aa3b0', e: '#7d8590', t: '#c8ccd2' });   // a antena
      K.box(g, cx + 10, cy - 6, cx + 16, cy, top + 5, top + 9, { s: '#e9ecef', e: '#b9c0c9', t: '#ffffff' });    // o radar
    });
  }
  function fazCaminhao() {
    const { x, y } = CAMINHAO, x1 = x + 92, y1 = y + 22;
    const lado = plana(56, 12, (g) => { R(g, 0, 4, 56, 3, '#c8262e'); txt(g, 'JET A-1', 14, 6, 1, '#c8262e'); R(g, 0, 4, 56, 1, '#e86a5a'); });
    return spr(x - 4, y - 4, x1 + 4, y1 + 4, 34, 3, (o, g) => {
      const roda = (rx) => { K.box(g, rx - 5, y - 1, rx + 5, y + 2, 0, 9, { s: '#202329', e: '#16181d', t: '#2e3239' }); K.box(g, rx - 5, y1 - 2, rx + 5, y1 + 1, 0, 9, { s: '#202329', e: '#16181d', t: '#2e3239' }); };
      [x + 14, x + 32, x + 78].forEach(roda);
      K.box(g, x, y + 1, x1, y1 - 1, 6, 9, { s: '#3a3f47', e: '#2a2e35', t: '#4a505b' });                         // o chassi
      K.box(g, x + 2, y + 2, x + 64, y1 - 2, 9, 24, { s: '#f4f5f8', e: '#d7dbe3', t: '#e9ecf1' });                  // o tanque
      K.box(g, x + 4, y + 5, x + 62, y1 - 5, 24, 27, { s: '#e9ecf1', e: '#cfd4dc', t: '#f4f5f8' });
      o.parede(lado, [x + 6, y1 - 1.95, 23], [1, 0, 0]);
      K.box(g, x + 68, y + 2, x1, y1 - 2, 9, 28, { s: '#c8262e', e: '#9a1e24', t: '#e04a50' });                    // a cabine
      K.poly(g, [[x1 + 0.05, y + 4, 26], [x1 + 0.05, y1 - 4, 26], [x1 + 0.05, y1 - 4, 18], [x1 + 0.05, y + 4, 18]], '#2b3446');
      K.poly(g, [[x + 72, y1 - 1.95, 26], [x1 - 6, y1 - 1.95, 26], [x1 - 6, y1 - 1.95, 18], [x + 72, y1 - 1.95, 18]], '#36415a');
      K.box(g, x + 76, y + 8, x + 84, y + 12, 28, 30, { s: '#ffb02e', e: '#d08a1e', t: '#ffd070' });                // o giroflex
    });
  }
  function fazPlacas() {
    const { x, y } = PLACAS;
    const a = plana(14, 12, (g) => { R(g, 0, 0, 14, 12, '#16181d'); R(g, 1, 1, 12, 1, '#f7c843'); R(g, 1, 10, 12, 1, '#f7c843'); txt(g, 'A', 5, 3, 1, '#f7c843'); });
    const b = plana(30, 12, (g) => { R(g, 0, 0, 30, 12, '#f7c843'); txt(g, '09-27', 3, 3, 1, '#16181d'); R(g, 23, 6, 4, 1, '#16181d'); R(g, 25, 5, 1, 3, '#16181d'); });
    return spr(x - 2, y - 2, x + 48, y + 4, 22, 2, (o, g) => {
      for (const lx of [x + 3, x + 22, x + 41]) K.box(g, lx, y, lx + 2, y + 2, 0, 6, { s: '#8a919c', e: '#6b717b', t: '#aab1bb' });
      K.box(g, x, y, x + 46, y + 2, 6, 18, { s: '#2a2e35', e: '#1d2026', t: '#3a3f47' });
      o.parede(a, [x + 1, y + 2.05, 18], [1, 0, 0]);
      o.parede(b, [x + 15, y + 2.05, 18], [1, 0, 0]);
    });
  }
  function fazPapi() {
    return spr(PAPI.x - 6, PAPI.ys[0] - 6, PAPI.x + 10, PAPI.ys[3] + 6, 12, 2, (o, g) => {
      for (const y of PAPI.ys) {
        K.box(g, PAPI.x - 4, y - 3, PAPI.x + 4, y + 3, 0, 2, { s: '#6b717b', e: '#4a505b', t: '#8a919c' });
        K.box(g, PAPI.x - 3, y - 2.5, PAPI.x + 3, y + 2.5, 2, 7, { s: '#e9ecef', e: '#b9c0c9', t: '#f4f5f8' });
        K.poly(g, [[PAPI.x + 3.05, y - 1.5, 3], [PAPI.x + 3.05, y + 1.5, 3], [PAPI.x + 3.05, y + 1.5, 6], [PAPI.x + 3.05, y - 1.5, 6]], '#2a2e35');
      }
    });
  }
  // o carro SIGA-ME: xadrez amarelo e preto, a placa "SIGA-ME" no teto e a luz âmbar (em volta da origem)
  function fazSigaMe() {
    const plac = plana(26, 7, (g) => { R(g, 0, 0, 26, 7, '#16181d'); txt(g, 'SIGA-ME', 0, 1, 1, '#ffd23a'); });
    return spr(-16, -8, 16, 8, 28, 3, (o, g) => {
      const roda = (x, y) => K.box(g, x - 3, y - 1, x + 3, y + 1, 0, 5, { s: '#202329', e: '#16181d', t: '#2e3239' });
      for (const x of [-9, 9]) for (const y of [-6, 6]) roda(x, y);
      // a carroceria em xadrez (faces sul, leste e o capô)
      const xad = (i, j) => ((i + j) % 2 ? '#f7c843' : '#16181d');
      for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) K.poly(g, [[-15 + i * 4, 6, 3 + j * 3.5], [-11 + i * 4, 6, 3 + j * 3.5], [-11 + i * 4, 6, 6.5 + j * 3.5], [-15 + i * 4, 6, 6.5 + j * 3.5]], xad(i, j));
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) K.poly(g, [[16, 6 - i * 4, 3 + j * 3.5], [16, 2 - i * 4, 3 + j * 3.5], [16, 2 - i * 4, 6.5 + j * 3.5], [16, 6 - i * 4, 6.5 + j * 3.5]], xad(i, j + 1));
      for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) K.poly(g, [[-15 + i * 4, -6 + j * 4, 10], [-11 + i * 4, -6 + j * 4, 10], [-11 + i * 4, -2 + j * 4, 10], [-15 + i * 4, -2 + j * 4, 10]], xad(i, j));
      // a cabine e os vidros
      K.box(g, -8, -5, 6, 5, 10, 16, { s: '#2b3446', e: '#36415a', t: '#f7c843' });
      K.box(g, -6, -3, 4, 3, 16, 17, { s: '#16181d', e: '#16181d', t: '#2a2e35' });
      // a placa SIGA-ME (acesa) e a luz âmbar
      K.box(g, -13, -0.5, -9, 0.5, 10, 18, { s: '#3a3f47', e: '#2a2e35', t: '#5d6573' });
      o.parede(plac, [-13 - 0.4, 0.55, 24], [1, 0, 0]);
      K.box(g, -2, -2, 2, 2, 17, 20, { s: '#ffb02e', e: '#d08a1e', t: '#ffd070' });
    });
  }

  /* ------------------------------------------------------------------ */
  /* O que se mexe: biruta, avião, SIGA-ME, o sinaleiro com os bastões    */
  /* ------------------------------------------------------------------ */
  const S = { t: 0, plano: 1, skipAt: null, done: false, legenda: 0, av: { dx: 0, dy: 0, z: 0 }, car: { x: 0, y: 0 } };
  function desenhaBiruta(g, sc) {
    K.isoT(g, sc);
    const { x, y, h } = BIRUTA, t = S.t;
    K.box(g, x - 1, y - 1, x + 1, y + 1, 0, h, { s: '#c8ccd2', e: '#9aa3b0', t: '#e9ecef' });
    K.box(g, x - 4, y - 4, x + 4, y + 4, 0, 1, { s: '#6b717b', e: '#4a505b', t: '#8a919c' });
    // a meia: 5 gomos laranja e branco, ao vento (para leste), balançando
    const ang = 0.35 + Math.sin(t * 1.7) * 0.22 + Math.sin(t * 4.3) * 0.08;
    let px = x, py = y, pz = h - 2;
    for (let i = 0; i < 5; i++) {
      const r0 = 4 - i * 0.35, r1 = 4 - (i + 1) * 0.35, L = 6, a = ang + Math.sin(t * 6 + i) * 0.04 * i;
      const qx = px + Math.cos(a) * L, qy = py + Math.sin(a) * L, qz = pz - 0.4 - Math.sin(t * 2 + i) * 0.3;
      K.poly(g, [[px, py, pz + r0], [qx, qy, qz + r1], [qx, qy, qz - r1], [px, py, pz - r0]], i % 2 ? '#f4f1ea' : '#ff7a17');
      px = qx; py = qy; pz = qz;
    }
    return null;
  }
  // o avião (o sprite pronto do aeroporto, deslocado) e as luzes dele
  // (no chão é um item como os outros; no ar é desenhado no overlay, por cima de tudo: em isométrico um avião
  // alto cai na tela em cima do que está atrás, e não pode parecer que está atrás do caminhão)
  const NO_AR = 6, RECOLHE = 26; // (a partir de RECOLHE px de altura o trem de pouso está recolhido)
  function desenhaAviao(g, sc, e) {
    if (e && S.av.z > NO_AR) return null;
    const ap = AP(), { dx, dy, z } = S.av, t = S.t, s = z > RECOLHE && PR.aviaoSobe ? PR.aviaoSobe : PR.aviao; // (no ar o trem recolhe)
    // no ar, o nariz sobe um pouco (gira o desenho em volta do meio do avião)
    const ang = -0.11 * smooth(0, 90, z), cx = IX(246 + dx, ap.AV.yc + dy), cy = IY(246 + dx, ap.AV.yc + dy, z + 45);
    g.save();
    K.isoT(g, sc);
    if (ang) { g.translate(cx, cy); g.rotate(ang); g.translate(-cx, -cy); }
    const X = Math.round(s.X0 + dx - dy), Y = Math.round(s.Y0 + (dx + dy) / 2 - z);
    g.drawImage(s.c, X, Y);
    if (ap.vivo) ap.vivo(g, s, X, Y, t); // as pás dos motores girando
    g.globalCompositeOperation = 'lighter';
    const P = (x, y, zz) => [x + dx, y + dy, zz + z];
    const luz = (p, cor, r, a) => brilho(g, p[0], p[1], p[2], cor, r, a);
    const AV = ap.AV, yc = AV.yc;
    if ((t % 1.1) < 0.14) { luz(P(250, yc, AV.zt + 2), 'vermelha', 9); luz(P(250, yc, 18), 'vermelha', 7); } // o beacon
    luz(P(229, yc + 137, 35), 'vermelha', 5, 0.9); luz(P(229, yc - 137, 35), 'verde', 5, 0.9);             // navegação (vermelha na asa esquerda)
    if ((t % 1.4) < 0.07) { luz(P(206, yc + 137, 35), 'branca', 10); luz(P(206, yc - 137, 35), 'branca', 10); } // strobe
    if (S.plano === 2) luz(P(AV.xn - 4, yc, AV.zb + 6), 'branca', 12, 0.8);                                    // farol de pouso
    g.restore();
    return null;
  }
  function desenhaSigaMe(g, sc) {
    const s = PR.sigame, { x, y } = S.car;
    K.isoT(g, sc);
    g.drawImage(s.c, Math.round(s.X0 + IX(x, y)), Math.round(s.Y0 + IY(x, y, 0)));
    if ((S.t % 0.6) < 0.3) { g.save(); g.globalCompositeOperation = 'lighter'; brilho(g, x, y, 19, 'ambar', 14); g.restore(); }
    return null;
  }
  // os bastões do sinaleiro: os dois braços sobem e descem ("venha em frente"), pontas laranja acesas
  function desenhaBastoes(g, sc) {
    const a = S.sinaleiro;
    if (!a || S.plano !== 1) return null;
    K.isoT(g, sc);
    const X = IX(a.x, a.y), Y = IY(a.x, a.y, 0), k = (Math.sin(S.t * 5) + 1) / 2;
    for (const s of [-1, 1]) {
      const ox = X + s * 5, oy = Y - 19, ang = -Math.PI / 2 + s * lerp(0.35, 1.25, k);
      const ex = ox + Math.cos(ang) * 9 * (s > 0 ? 1 : 1), ey = oy + Math.sin(ang) * 9;
      g.fillStyle = '#ff7a17';
      for (let i = 0; i <= 8; i++) { const u = i / 8; g.fillRect(Math.round(lerp(ox, ex, u)), Math.round(lerp(oy, ey, u)), 1, 1); }
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.8; g.drawImage(halo('ambar', 6), Math.round(ex - 6), Math.round(ey - 6)); g.restore();
      g.fillStyle = '#ffe2a8'; g.fillRect(Math.round(ex), Math.round(ey), 1, 1);
    }
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* Os objetos do mapa                                                  */
  /* ------------------------------------------------------------------ */
  const items = [];
  const add = (o) => { items.push(Object.assign({ tw: 1, th: 1, solid: false, isoH: 40, host: {} }, o)); return o; };
  const tile = (v) => Math.floor(v / T);
  add({ id: 'HANGAR', kind: 'ps', tx: tile(HANGAR.x0), ty: tile(HANGAR.y0), tw: 21, th: 9, isoRect: [HANGAR.x0, HANGAR.y0, HANGAR.x1, HANGAR.y1], isoH: HANGAR.h + 30, drawIso: blit('hangar') });
  add({ id: 'TORRE', kind: 'ps', tx: tile(TORRE.x0), ty: tile(TORRE.y0), tw: 5, th: 5, isoRect: [TORRE.x0, TORRE.y0, TORRE.x1, TORRE.y1], isoH: 220, drawIso: blit('torre') });
  add({ id: 'CAMINHAO', kind: 'ps', tx: tile(CAMINHAO.x), ty: tile(CAMINHAO.y), tw: 6, th: 2, isoRect: [CAMINHAO.x, CAMINHAO.y, CAMINHAO.x + 92, CAMINHAO.y + 22], isoH: 34, drawIso: blit('caminhao') });
  add({ id: 'PLACAS', kind: 'ps', tx: tile(PLACAS.x), ty: tile(PLACAS.y), tw: 3, th: 1, isoRect: [PLACAS.x, PLACAS.y, PLACAS.x + 46, PLACAS.y + 2], isoH: 20, drawIso: blit('placas') });
  add({ id: 'PAPI', kind: 'ps', tx: tile(PAPI.x), ty: tile(PAPI.ys[0]), tw: 1, th: 2, isoRect: [PAPI.x - 4, PAPI.ys[0] - 3, PAPI.x + 4, PAPI.ys[3] + 3], isoH: 10, drawIso: blit('papi') });
  add({ id: 'BIRUTA', kind: 'ps', tx: tile(BIRUTA.x), ty: tile(BIRUTA.y), isoRect: [BIRUTA.x - 4, BIRUTA.y - 4, BIRUTA.x + 4, BIRUTA.y + 4], isoH: 60, drawIso: desenhaBiruta });
  // o trator de bagagem e os cones (do aeroporto), no pátio perto da torre
  const TRATOR_EM = { dx: 470, dy: -326 };
  add({ id: 'TRATOR', kind: 'ps', tx: tile(96 + TRATOR_EM.dx), ty: tile(560 + TRATOR_EM.dy), tw: 7, th: 2, isoRect: [96 + TRATOR_EM.dx, 564 + TRATOR_EM.dy, 214 + TRATOR_EM.dx, 580 + TRATOR_EM.dy], isoH: 30, drawIso: (g, sc) => { AP().poe(g, sc, PR.trator, TRATOR_EM.dx, TRATOR_EM.dy, 0); return null; } });
  const CONES = [[700, 270], [740, 272], [1404, 392], [1478, 392], [200, 470], [210, 488]];
  CONES.forEach(([x, y], i) => add({ id: 'CONE-' + i, kind: 'ps', tx: tile(x), ty: tile(y), isoRect: [x - 3, y - 3, x + 3, y + 3], isoH: 12, drawIso: (g, sc) => blit('cone' + i)(g, sc) }));
  add({ id: 'AVIAO', kind: 'ps', tx: 10, ty: 20, tw: 26, th: 3, isoRect: [0, 0, 1, 1], isoH: 150, drawIso: desenhaAviao });
  add({ id: 'SIGAME', kind: 'ps', tx: 60, ty: 20, isoRect: [0, 0, 1, 1], isoH: 26, drawIso: desenhaSigaMe });
  add({ id: 'BASTOES', kind: 'ps', tx: 92, ty: 20, isoRect: [0, 0, 1, 1], isoH: 30, drawIso: desenhaBastoes });

  function prepara() {
    if (PR) return PR;
    const ap = AP();
    PR = { hangar: fazHangar(), torre: fazTorre(), caminhao: fazCaminhao(), placas: fazPlacas(), papi: fazPapi(), sigame: fazSigaMe(),
      aviao: ap.fazAviao(), aviaoSobe: ap.fazAviao({ trem: 0 }), sombra: ap.fazSombraAviao(), trator: ap.fazTrator() };
    CONES.forEach(([x, y], i) => (PR['cone' + i] = ap.fazCone(x, y)));
    return PR;
  }

  /* ------------------------------------------------------------------ */
  /* A linha do tempo                                                    */
  /* ------------------------------------------------------------------ */
  // plano 1 (táxi): 0 → CORTE; plano 2 (decolagem): CORTE → FIM. (Encurtada para ~metade, era 16,4 s: o táxi
  // um pouco mais rápido e o plano 2 já começa com o avião rodando na cabeceira, sem a espera parado; a corrida
  // na pista continua com o mesmo comprimento.)
  //   v0: a velocidade com que ele já entra na pista (px/s); acel: a aceleração; solta: quando sai do chão
  const TL = { corte: 3.4, segura: 0, v0: 95, acel: 55, solta: 2.6, para: 0.6, sai: 2.1, fim: 0 };
  TL.fim = TL.corte + TL.segura + TL.solta + TL.sai;
  const AVY = (yc) => yc - 496;           // o deslocamento em y do avião para o eixo dele cair em yc
  const TAXI_DX = (t) => 520 + 60 * t;    // plano 1: o avião taxia pela taxiway
  function plano2(t) {
    // t: segundos desde o começo do plano 2. Já rodando, acelera e, a partir de "solta", sobe.
    const u = Math.max(0, t - TL.segura), s = TL.v0 * u + 0.5 * TL.acel * u * u;
    const v = Math.max(0, u - TL.solta), z = 0.5 * 240 * v * v + 70 * v; // sobe cada vez mais íngreme
    return { dx: 384 + s, z };
  }
  function cameraEm(sc, x, y, z) {
    const X = IX(x, y), Y = IY(x, y, z);
    sc.cam.x = Y + X / 2; sc.cam.y = Y - X / 2;
  }
  function legenda(html) {
    const el = $('cutCaption');
    if (!html) { el.classList.remove('is-on'); return; }
    el.classList.remove('is-on'); el.innerHTML = html; void el.offsetWidth; el.classList.add('is-on');
  }
  function passo(game, dt) {
    const sc = game.scene, AV = AP().AV;
    S.t += dt;
    const t = S.t;
    if (t < TL.corte) {
      // plano 1: o táxi
      S.plano = 1;
      const dx = TAXI_DX(t);
      Object.assign(S.av, { dx, dy: AVY(TAXI.yc), z: 0 });
      S.car.x = AV.xn + dx + 70; S.car.y = TAXI.yc;
      cameraEm(sc, AV.xn + dx + 40, TAXI.yc - 40, 24);
      if (S.legenda < 1 && t > 0.5) { S.legenda = 1; legenda('<b>Voo ' + AP().NUMERO_VOO + ' · táxi</b><span>seguindo o carro SIGA-ME até a cabeceira 09</span>'); }
    } else {
      // plano 2: a decolagem na cabeceira 09
      S.plano = 2;
      const u = t - TL.corte, p = plano2(u);
      Object.assign(S.av, { dx: p.dx, dy: AVY(PISTA.yc), z: p.z });
      // a câmera acompanha o meio do avião e para pouco depois de ele sair do chão; ele sai por cima
      // (perto de sair do chão ela adianta um pouco: para, e o avião atravessa o quadro subindo)
      const uc = Math.min(u, TL.segura + TL.solta + TL.para), pc = plano2(uc), adianta = smooth(TL.segura + TL.solta - 1.2, TL.segura + TL.solta + TL.para, u);
      cameraEm(sc, 246 + pc.dx + 30 + 170 * adianta, PISTA.yc - 30, 40 + pc.z * 0.8 + 90 * adianta);
      if (S.legenda < 2 && u > 0.4) { S.legenda = 2; legenda('<b>Cabeceira 09</b><span>decolagem autorizada · destino Canaã dos Carajás</span>'); }
      if (S.legenda === 2 && u > TL.segura + TL.solta + 0.5) { S.legenda = 3; legenda(null); }
    }
    // (o mundo tem cópias dos itens: mexe-se nelas, por world.byId)
    const { dx, dy } = S.av, { AVIAO, SIGAME, BASTOES } = game.world.byId;
    AVIAO.isoRect = [AV.xt + dx, AV.yc - AV.hw + dy, AV.xn + dx, AV.yc + AV.hw + dy];
    SIGAME.isoRect = S.plano === 1 ? [S.car.x - 15, S.car.y - 7, S.car.x + 15, S.car.y + 7] : [-99, -99, -98, -98];
    BASTOES.isoRect = S.sinaleiro ? [S.sinaleiro.x - 2, S.sinaleiro.y + 1, S.sinaleiro.x + 2, S.sinaleiro.y + 2] : [0, 0, 1, 1];
    if (S.sinaleiro) S.sinaleiro.hidden = S.plano !== 1;
  }
  function fim(game) {
    if (S.done) return;
    S.done = true;
    game.goTo(DL.MAPS.cabine ? 'cabine' : DL.MAPS.voo ? 'voo' : 'lago');
  }
  function pula() { if (S.skipAt == null) S.skipAt = S.t; }

  /* ------------------------------------------------------------------ */
  /* O mapa                                                              */
  /* ------------------------------------------------------------------ */
  DL.registerMap({
    id: 'pista',
    name: 'Pista',
    tiles: ROWS,
    items,
    spawn: [2, 2],
    rooms: [],
    camera: { tilesWide: 30, minTilesHigh: 12, noBase: true, pixelH: 460, minS: 1 },

    enter(game) {
      const sc = game.scene;
      prepara();
      Object.assign(S, { t: 0, plano: 1, skipAt: null, done: false, legenda: 0 });
      // ?mapa=pista&t=8 começa no segundo 8 (para testar o plano 2)
      const t0 = parseFloat(new URLSearchParams(location.search).get('t'));
      if (t0 > 0) S.t = Math.min(t0, TL.fim - 0.5);
      pintaChao(sc.floor);
      sc.camFree = true;
      game.locked = true;
      game.player.hidden = true;
      document.body.classList.add('in-cutscene');
      $('cutscene').hidden = false;
      $('cutSkip').onclick = pula;
      // o sinaleiro de colete laranja, na frente, no fim da taxiway
      const sin = new DL.Actor({ skin: '#a86f4c', hair: '#1a1210', hairStyle: 'cap', cap: '#ff7a17', shirt: '#ff7a17', pants: '#2a3140', shoes: '#16181d' }, 1392, TAXI.yc + 2, 'left');
      sc.drawables.push(sin);
      S.sinaleiro = sin;
      // o céu do fim de tarde (aparece atrás da cerca do fundo)
      sc.background = (g) => {
        const cw = sc.canvas.width, ch = sc.canvas.height, gr = g.createLinearGradient(0, 0, 0, ch);
        gr.addColorStop(0, '#3a1e48'); gr.addColorStop(0.45, '#a8323e'); gr.addColorStop(0.8, '#f07a2a'); gr.addColorStop(1, '#fdd46a');
        g.fillStyle = gr; g.fillRect(0, 0, cw, ch);
      };
      // no chão, antes de tudo: a cerca do fundo e a sombra do avião (fica no chão e se afasta quando ele sobe)
      sc.underlay = (g) => {
        const ap = AP(), { dx, dy, z } = S.av;
        cerca(g, sc, CERCA.n);
        // (o sol está baixo e atrás da câmera: a sombra quase não se desloca; o avião sobe e se afasta dela)
        ap.poe(g, sc, PR.sombra, dx - z * 0.12, dy - z * 0.12, 0, 0.24 * clamp(1 - z / 900, 0, 1));
      };
      passo(game, 0);
    },

    update(game, dt) {
      if (S.done) return;
      passo(game, dt);
      const end = S.skipAt != null ? S.skipAt + 0.45 : TL.fim;
      if (S.t >= end) fim(game);
    },

    key(game, ev) {
      if (ev.type === 'keydown' && (ev.code === 'Escape' || ev.code === 'Enter' || ev.code === 'Space')) pula();
      ev.preventDefault();
      return true;
    },

    overlay(g, sc) {
      // o brilho das luzes da pista (só as que estão na tela)
      K.isoT(g, sc);
      g.save();
      g.globalCompositeOperation = 'lighter';
      const S0 = sc.S, x0 = sc.ox / S0 - 20, y0 = sc.oy / S0 - 20, x1 = (sc.ox + sc.canvas.width) / S0 + 20, y1 = (sc.oy + sc.canvas.height) / S0 + 20;
      for (const l of LUZES) {
        const X = IX(l.x, l.y), Y = IY(l.x, l.y, l.z);
        if (X < x0 || X > x1 || Y < y0 || Y > y1) continue;
        brilho(g, l.x, l.y, l.z, l.cor, l.r, 0.75 + 0.25 * Math.sin(S.t * 3 + l.x * 0.07));
      }
      // a luz vermelha no alto da antena da torre
      if ((S.t % 1.6) < 0.8) brilho(g, (TORRE.x0 + TORRE.x1) / 2, (TORRE.y0 + TORRE.y1) / 2, 218, 'vermelha', 8);
      g.restore();
      // o avião no ar, por cima de tudo
      if (S.av.z > NO_AR) desenhaAviao(g, sc, null);
      // a cerca da frente (por cima de tudo, é a coisa mais perto)
      cerca(g, sc, CERCA.s);
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      const cw = sc.canvas.width, ch = sc.canvas.height;
      // a luz quente do fim de tarde e os cantos mais escuros
      g.fillStyle = 'rgba(255,150,70,0.07)'; g.fillRect(0, 0, cw, ch);
      const v = g.createRadialGradient(cw * 0.55, ch * 0.45, Math.min(cw, ch) * 0.3, cw / 2, ch / 2, Math.hypot(cw, ch) * 0.62);
      v.addColorStop(0, 'rgba(255,190,110,0)'); v.addColorStop(1, 'rgba(40,10,30,0.38)');
      g.fillStyle = v; g.fillRect(0, 0, cw, ch);
      // entra do preto, o corte entre os planos, a saída (e o Pular)
      const t = S.t;
      let preto = Math.max(1 - smooth(0, 0.7, t), 1 - Math.abs(t - TL.corte) / 0.45, smooth(TL.fim - 0.7, TL.fim, t));
      if (S.skipAt != null) preto = Math.max(preto, smooth(S.skipAt, S.skipAt + 0.4, t));
      if (S.done) preto = 1;
      if (preto > 0.003) { g.fillStyle = 'rgba(0,0,0,' + Math.min(1, preto).toFixed(3) + ')'; g.fillRect(0, 0, cw, ch); }
      g.restore();
    },

    leave(game) {
      const sc = game.scene;
      sc.background = sc.underlay = null;
      sc.camFree = false;
      legenda(null);
      document.body.classList.remove('in-cutscene');
      $('cutscene').hidden = true;
      S.sinaleiro = null;
    },
  });

  // a cerca de arame (postes a cada 32 px e 3 fios), desenhada a cada quadro só no trecho que aparece
  function cerca(g, sc, y) {
    K.isoT(g, sc);
    const vw = DL.viewWorld(sc), xa = Math.max(0, Math.floor((vw.x0 - 400) / 32) * 32), xb = Math.min(W * T, vw.x1 + 400);
    for (let x = xa; x <= xb; x += 32) {
      const X = IX(x, y), Y = IY(x, y, 0);
      if (X < sc.ox / sc.S - 10 || X > (sc.ox + sc.canvas.width) / sc.S + 10) continue;
      g.fillStyle = '#6b717b'; g.fillRect(Math.round(X), Math.round(Y - 22), 1, 22);
      g.fillStyle = '#4a505b'; g.fillRect(Math.round(X) + 1, Math.round(Y - 22), 1, 22);
    }
    for (const z of [6, 13, 20]) K.line(g, [xa, y, z], [xb, y, z], 'rgba(170,176,186,0.55)', 0.6);
  }

  DL.Pista = { S, TL };
})();
