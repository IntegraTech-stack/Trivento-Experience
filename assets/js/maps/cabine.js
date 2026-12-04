/* Venti Experience — a CABINE (só se assiste, botão "Pular"), entre a pista e o cockpit.
   Por dentro do avião da Trivento Educação, de lado (um corte da cabine): bagageiros em cima, luzes de
   leitura, o aviso "apertar cintos" que acende com um "ding", as poltronas e as janelas ovais. Pelas janelas
   passam o céu e as nuvens do menu (ui/menu.js: DL.CeuMenu). O jogador está sentado na janela (DL.charFrame,
   pose sentada) e a comissária de uniforme rosa, no corredor, faz a demonstração de segurança, com as falas
   em legenda embaixo. No fim ela chama o jogador para conhecer o comandante: os dois andam pelo corredor
   e a tela escurece e vai para o cockpit (cockpit.js).

   Como o voo e a viagem (abertura.js): uma tela pequena (80 px de altura, o boneco no tamanho dele, ~20 px
   por metro) ampliada com pixels nítidos; o interior é pintado UMA vez (com as janelas vazadas) e cada
   quadro só copia. */
(function () {
  'use strict';
  const DL = window.DL, R = DL.R, A = DL.Arte;
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const ROSA = '#fe0178', ROSA_ESC = '#b3004f', ROSA_CLARO = '#ff7ab8';
  const VOO = () => (DL.Viagem && DL.Viagem.voo) || 'TE 2026';

  /* ------------------------------------------------------------------ */
  /* Medidas (px da tela pequena; ~20 px por metro, o boneco em 1×)       */
  /* ------------------------------------------------------------------ */
  const HV = 80, ESC = 1;
  // teto (alto dos bagageiros), fim dos bagageiros, faixa de serviço, janelas, aviso de cintos, piso, corredor
  const Y = { teto: 22, bag: 31, psu: 34, jan0: 37, jan1: 51, cinto: 12, piso: 70, corredor: 77 };
  const PASSO = 17, X0 = 8;                  // uma fileira a cada 17 px; a primeira em x = 8
  const FIL_JOGADOR = 2;                     // o jogador está na fileira 2 (a janela logo à frente do rosto)
  const xFil = (i) => X0 + i * PASSO;
  const xJan = (i) => xFil(i) + 15;          // a janela de cada fileira (na frente do rosto de quem senta)

  // linha do tempo (segundos)
  const FALAS = [
    { t: [1.0, 5.4], txt: () => 'Boa tarde! Bem-vindos ao voo ' + VOO() + ' com destino a Canaã dos Carajás.', pose: 'wave' },
    { t: [5.6, 10.6], txt: () => 'Em caso de despressurização, máscaras de oxigênio cairão automaticamente.', pose: 'talk', mostra: 'mascara' },
    { t: [10.8, 16.4], txt: () => 'Em caso de queda do Wi-Fi a bordo: mantenha a calma, desligue o roteador e ligue de novo.', pose: 'talk', mostra: 'roteador' },
    { t: [16.6, 19.2], txt: () => 'Tenham um ótimo voo!', pose: 'wave' },
    { t: [19.6, 23.6], txt: () => 'O comandante quer conhecer você! Vem comigo até a cabine de comando.', pose: 'wave' },
  ];
  // anda: o jogador levanta (levanta) e os dois seguem pelo corredor até a cabine de comando (para a direita)
  const TL = { cinto: 0.9, legenda: [0.3, 4.2], levanta: [22.6, 23.0], anda: 22.8, fim: 26.6 };
  const PASSO_S = 30; // px por segundo andando no corredor

  /* ------------------------------------------------------------------ */
  /* O interior (pintado uma vez, com as janelas vazadas)                */
  /* ------------------------------------------------------------------ */
  function fazInterior(W, aberta = FIL_JOGADOR) {
    const c = DL.mk(W, HV), g = c.getContext('2d');
    // o teto curvo, com a faixa de luz quente
    for (let y = 0; y < Y.teto; y++) R(g, 0, y, W, 1, y < 3 ? '#cfc8bb' : y < 12 ? '#e4ded3' : '#ece8e1');
    R(g, 0, 18, W, 1, '#fff1cf'); R(g, 0, 19, W, 1, '#f3e3bd'); R(g, 0, 3, W, 1, '#bdb6a9');
    for (let x = 4; x < W; x += 13) R(g, x, 6, 6, 1, '#d6cfc3');
    // os bagageiros: uma porta a cada 2 fileiras, trinco escuro, a etiqueta rosa e a sombra embaixo
    R(g, 0, Y.teto, W, Y.bag - Y.teto, '#f4f1ea');
    R(g, 0, Y.teto, W, 1, '#ffffff'); R(g, 0, Y.bag - 2, W, 1, '#d8d2c7'); R(g, 0, Y.bag - 1, W, 1, '#a9a297');
    for (let x = -5; x < W; x += PASSO * 2) {
      R(g, x, Y.teto + 1, 1, Y.bag - Y.teto - 2, '#cfc8bb');
      R(g, x + PASSO - 3, Y.teto + 4, 6, 2, '#8a8478'); R(g, x + PASSO - 2, Y.teto + 4, 4, 1, '#a9a297');
      R(g, x + 3, Y.teto + 2, 5, 1, ROSA);
    }
    // a faixa de serviço (PSU): luzes de leitura e saídas de ar
    R(g, 0, Y.bag, W, Y.psu - Y.bag, '#ddd7cc'); R(g, 0, Y.psu - 1, W, 1, '#bdb6a9');
    for (let i = -1; i < W / PASSO + 1; i++) { const x = xFil(i) + 5; R(g, x, Y.bag + 1, 2, 1, '#9a9488'); R(g, x + 4, Y.bag + 1, 1, 1, '#b9b2a6'); R(g, x + 6, Y.bag + 1, 1, 1, '#b9b2a6'); }
    // a parede com os painéis e as janelas ovais (vazadas: lá fora aparece por elas)
    R(g, 0, Y.psu, W, Y.piso - Y.psu, '#ebe6dd');
    for (let x = -3; x < W; x += PASSO) R(g, x, Y.psu, 1, Y.piso - Y.psu - 4, '#dcd6cb');
    R(g, 0, Y.piso - 6, W, 1, '#d6cfc3'); R(g, 0, Y.piso - 5, W, 5, '#c8c1b4');
    for (let i = -1; i < W / PASSO + 1; i++) {
      const cx = xJan(i), y0 = Y.jan0, h = Y.jan1 - Y.jan0;
      oval(g, cx - 5, y0 - 1, 10, h + 2, '#cfc8bb');
      g.save(); g.globalCompositeOperation = 'destination-out'; oval(g, cx - 4, y0, 8, h, '#000'); g.restore();
      // algumas cortinas meio fechadas (a do jogador fica aberta)
      if (i !== aberta && ((i + 9) * 5) % 3 === 0) { R(g, cx - 4, y0 + 1, 8, 5, '#f4f1ea'); R(g, cx - 4, y0 + 5, 8, 1, '#d6cfc3'); }
    }
    // o piso: carpete com desenho, e as luzes do caminho de emergência
    R(g, 0, Y.piso, W, HV - Y.piso, '#3a4058');
    for (let y = Y.piso + 2; y < HV; y += 3) for (let x = (y % 2) * 2; x < W; x += 5) R(g, x, y, 1, 1, (x + y) % 10 ? '#454b66' : ROSA_ESC);
    R(g, 0, Y.piso, W, 1, '#2a2f42');
    for (let x = 2; x < W; x += 6) R(g, x, Y.piso + 1, 1, 1, '#e8f0ff');
    return c;
  }
  // uma oval de pixels (cantos arredondados) dentro do retângulo x, y, w, h
  function oval(g, x, y, w, h, cor) {
    const rx = w / 2, ry = Math.min(h / 2, w * 0.7);
    for (let j = 0; j < h; j++) {
      let dy = 0;
      if (j < ry) dy = ry - j - 0.5; else if (j > h - ry) dy = j - (h - ry) + 0.5;
      const k = dy ? Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))) : 1, m = Math.round(rx * (1 - k));
      R(g, x + m, y + j, w - 2 * m, 1, cor);
    }
  }
  // as poltronas (de perfil, viradas para a frente do avião, à direita): encosto e assento; braços à parte
  function fazPoltronas(W) {
    const c = DL.mk(W, HV), g = c.getContext('2d');
    for (let i = -1; i < W / PASSO + 1; i++) {
      const x = xFil(i);
      R(g, x + 2, 63, 1, Y.piso - 63, '#5d6573'); R(g, x + 9, 63, 1, Y.piso - 63, '#5d6573'); R(g, x + 1, Y.piso - 1, 10, 1, '#454b55'); // os pés
      for (let y = 45; y < 63; y++) { const xa = Math.round(x - 3 + ((y - 45) / 18) * 3); R(g, xa, y, 4, 1, y < 49 ? (y < 46 ? ROSA_CLARO : ROSA) : '#2a3550'); R(g, xa, y, 1, 1, '#1d2538'); } // o encosto, capa rosa
      R(g, x, 59, 12, 4, '#2a3550'); R(g, x, 59, 12, 1, '#3a4868'); R(g, x + 11, 60, 1, 3, '#1d2538');                               // o assento
    }
    return c;
  }
  function fazBracos(W) {
    const c = DL.mk(W, HV), g = c.getContext('2d');
    for (let i = -1; i < W / PASSO + 1; i++) { const x = xFil(i); R(g, x + 1, 56, 8, 1, '#e4ded3'); R(g, x + 1, 57, 8, 1, '#c8c2b6'); R(g, x + 7, 58, 1, 3, '#9a9488'); }
    return c;
  }
  // o aviso "apertar cintos" (no teto, no meio): apagado e aceso
  function fazAviso(aceso) {
    const w = 72, h = 9, c = DL.mk(w, h), g = c.getContext('2d');
    R(g, 0, 0, w, h, '#2a2e35'); R(g, 0, h - 1, w, 1, '#16181d');
    const cor = aceso ? '#ffd27a' : '#4a505b';
    // o desenho do cinto (fivela) e o texto
    R(g, 3, 3, 7, 3, cor); R(g, 5, 4, 3, 1, aceso ? '#2a2e35' : '#3a3f47');
    A.text(g, 'APERTAR CINTOS', 13, 2, 1, cor);
    return c;
  }
  // a máscara de oxigênio amarela (com o elástico e o tubo) e o roteador (antenas, LEDs verdes)
  function desenhaMascara(g, x, y) {
    R(g, x, y + 10, 1, 1, '#d8e8f0');
    for (let j = 0; j < 10; j++) R(g, x + Math.round(Math.sin(j * 0.6) * 1.2), y + j, 1, 1, 'rgba(220,235,245,0.8)'); // o tubo
    R(g, x - 3, y + 10, 7, 5, '#f7c843'); R(g, x - 2, y + 15, 5, 1, '#d8a82a'); R(g, x - 2, y + 10, 5, 1, '#ffe08a');     // o copo amarelo
    R(g, x - 4, y + 11, 1, 3, '#e9e7e2'); R(g, x + 4, y + 11, 1, 3, '#e9e7e2');                                       // o elástico
  }
  function desenhaRoteador(g, x, y, t, ledsOn) {
    R(g, x - 7, y, 14, 5, '#1d2026'); R(g, x - 7, y, 14, 1, '#3a3f47'); R(g, x - 7, y + 5, 14, 1, '#0d0f12');
    R(g, x - 6, y - 6, 1, 6, '#2a2e35'); R(g, x + 5, y - 6, 1, 6, '#2a2e35');                                          // as antenas
    for (let i = 0; i < 4; i++) {
      const on = ledsOn && (i < 2 || Math.sin(t * 12 + i * 2.1) > -0.2);
      R(g, x - 5 + i * 3, y + 2, 2, 1, on ? '#5dff8a' : '#24402e');
    }
  }

  /* ------------------------------------------------------------------ */
  /* O céu lá fora (o do menu) e as nuvens passando                      */
  /* ------------------------------------------------------------------ */
  const V = { W: 0, cv: null, g: null, ceu: null, interior: null, poltronas: null, bracos: null, avisoOn: null, avisoOff: null, nuv: [] };
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function monta(cw, ch) {
    const W = Math.ceil((HV * cw) / ch);
    if (V.cv && V.W === W) return;
    V.W = W; V.cv = DL.mk(W, HV); V.g = V.cv.getContext('2d'); V.g.imageSmoothingEnabled = false;
    V.interior = fazInterior(W); V.poltronas = fazPoltronas(W); V.bracos = fazBracos(W);
    V.avisoOn = fazAviso(true); V.avisoOff = fazAviso(false);
    const CM = DL.CeuMenu;
    V.ceu = CM ? CM.fazCeu(W, HV) : null;
    // as nuvens do menu, menores (estamos vendo de perto, por uma janela pequena); três camadas com paralaxe
    V.nuv = [];
    if (CM) {
      const r = rng(77), K = 0.26;
      CM.MODELOS.forEach(([w, h, l], i) => {
        const sprs = CM.fazNuvem(i * 37 + 11, Math.round(w * K), Math.round(h * K), CM.PALETAS[l]);
        for (let k = 0; k < 2; k++) V.nuv.push({ img: sprs[k % sprs.length], l, x: r() * (W + 120), y: HV * (0.3 + r() * 0.5) - h * K * 0.5, v: [0, 16, 30, 52][l] });
      });
    }
  }

  /* ------------------------------------------------------------------ */
  /* Um quadro                                                           */
  /* ------------------------------------------------------------------ */
  const S = { t: 0, done: false, skipAt: null, fala: -1, ding: false, frames: {} };
  const LOOK_COMISSARIA = { skin: '#d9a37a', hair: '#2a1c16', hairStyle: 'bun', shirt: ROSA, pants: ROSA_ESC, shoes: '#16181d', badge: '#ffffff' };
  const PASSAGEIROS = [
    { fil: 1, look: { skin: '#a86f4c', hair: '#1a1210', hairStyle: 'buzz', shirt: '#4a7ac8', pants: '#2a2f38', shoes: '#16181d' } },
    { fil: 5, look: { skin: '#f2c8a0', hair: '#c98a3c', hairStyle: 'long', shirt: '#7ee0a1', pants: '#2a3140', shoes: '#eceff3' } },
    { fil: 6, look: { skin: '#8d5a3b', hair: '#0f0b0a', hairStyle: 'afro', shirt: '#f2c14e', pants: '#3b4250', shoes: '#16181d' } },
    { fil: 8, look: { skin: '#e0ac7e', hair: '#6b4a2a', hairStyle: 'short', shirt: '#c4b5fd', pants: '#1f2430', shoes: '#16181d' } },
  ];
  // um nome para cada visual (para guardar os quadros: cada boneco tem os seus)
  const IDS = new WeakMap();
  let nIds = 0;
  const idLook = (look) => { if (!IDS.has(look)) IDS.set(look, 'L' + nIds++ + '_'); return IDS.get(look); };
  // um quadro do boneco, ampliado 2× (guardado: cada pose é feita uma vez)
  function boneco(look, dir, pose, fechado) {
    const k = idLook(look) + dir + pose + (fechado ? 1 : 0);
    if (S.frames[k]) return S.frames[k];
    const f = DL.charFrame(look, dir, pose, fechado), c = DL.mk(f.width * ESC, f.height * ESC), g = c.getContext('2d');
    g.imageSmoothingEnabled = false; g.drawImage(f, 0, 0, c.width, c.height);
    return (S.frames[k] = c);
  }
  // desenha o boneco com os pés (âncora do motor) em x, y
  function poeBoneco(g, img, x, y) { const C = DL.CHAR; g.drawImage(img, Math.round(x - C.AX * ESC), Math.round(y - C.AY * ESC)); }

  function quadro(sc) {
    const cw = sc.canvas.width, ch = sc.canvas.height;
    monta(cw, ch);
    const g = V.g, W = V.W, t = S.t;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    // 1 lá fora: o céu e as nuvens passando para trás (o avião anda para a direita)
    if (V.ceu) g.drawImage(V.ceu, 0, Math.round(Math.sin(t * 0.4) * 2)); else { g.fillStyle = '#f07a2a'; g.fillRect(0, 0, W, HV); }
    for (const n of V.nuv) {
      const vao = W + n.img.width + 40, x = Math.round(((((n.x - t * n.v) % vao) + vao) % vao) - n.img.width - 20);
      g.drawImage(n.img, x, Math.round(n.y + Math.sin(t * 0.7 + n.x) * 0.8));
    }
    // 2 a cabine (as janelas são buracos), as poltronas
    const balanca = Math.sin(t * 1.3) + Math.sin(t * 3.7) * 0.5 > 1.25 ? 1 : 0; // uma turbulência de nada, de vez em quando
    g.drawImage(V.interior, 0, balanca);
    // o aviso de cintos (acende com o ding) e o brilho das luzes de leitura acesas
    const aceso = t >= TL.cinto;
    g.drawImage(aceso ? V.avisoOn : V.avisoOff, Math.round(W / 2 - 36), Y.cinto + balanca);
    g.globalCompositeOperation = 'lighter';
    if (aceso && t - TL.cinto < 0.5 && (t * 10) % 2 < 1) { g.fillStyle = 'rgba(255,210,120,0.25)'; g.fillRect(Math.round(W / 2 - 37), Y.cinto - 1 + balanca, 74, 11); }
    for (const i of [FIL_JOGADOR, 6]) {
      const x = xFil(i) + 5, gr = g.createLinearGradient(0, Y.bag + 2, 0, 62);
      gr.addColorStop(0, 'rgba(255,236,180,0.1)'); gr.addColorStop(1, 'rgba(255,236,180,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(x, Y.bag + 2 + balanca); g.lineTo(x + 2, Y.bag + 2 + balanca); g.lineTo(x + 11, 62); g.lineTo(x - 9, 62); g.closePath(); g.fill();
      R(g, x, Y.bag + 1 + balanca, 2, 1, '#fff6d8');
    }
    g.globalCompositeOperation = 'source-over';
    g.drawImage(V.poltronas, 0, balanca);
    // 3 quem está sentado: o jogador na janela e os outros passageiros (piscando de vez em quando)
    const pisca = (k) => ((t + k * 1.7) % 4.3) < 0.13;
    const SENTA = 66; // os pés de quem está sentado
    const levantou = t >= TL.levanta[0];
    if (!levantou) poeBoneco(g, boneco(DL.LOOKS.player, 'right', 'sitR', pisca(0)), xFil(FIL_JOGADOR) + 4, SENTA + balanca);
    PASSAGEIROS.forEach((p, i) => { if (xFil(p.fil) < W + 10) poeBoneco(g, boneco(p.look, 'right', 'sitR', pisca(i + 1)), xFil(p.fil) + 4, SENTA + balanca); });
    g.drawImage(V.bracos, 0, balanca);
    // 4 a comissária, no corredor (mais perto de nós), virada para a cabine, com o que ela mostra
    // (no corredor, na altura da fileira 3, que está vazia: ela não tapa ninguém)
    const andou = Math.max(0, t - TL.anda) * PASSO_S, passo = (t * 6) % 2 < 1 ? 'A' : 'B';
    const f = S.fala >= 0 ? FALAS[S.fala] : null, cx = xFil(3) + 6 + andou;
    const pose = f ? (f.pose === 'wave' ? ((t * 2.2) % 1 < 0.5 ? 'wave' : 'waveB') : (t * 5) % 1 < 0.5 ? 'talk' : 'idle') : 'idle';
    if (andou > 0) poeBoneco(g, boneco(LOOK_COMISSARIA, 'right', passo, false), cx, Y.corredor);
    else poeBoneco(g, boneco(LOOK_COMISSARIA, 'down', pose, ((t + 0.8) % 3.9) < 0.12), cx, Y.corredor);
    // o jogador de pé: sai da poltrona para o corredor e vai atrás dela
    if (levantou) {
      const k = smooth(TL.levanta[0], TL.levanta[1], t);
      const jx = xFil(FIL_JOGADOR) + 4 + andou, jy = Math.round(SENTA + (Y.corredor - SENTA) * k);
      poeBoneco(g, boneco(DL.LOOKS.player, 'right', andou > 0 ? passo : 'idle', false), jx, jy + (k < 1 ? balanca : 0));
    }
    if (f && f.mostra) {
      // as mãos levantadas segurando a peça, na frente do peito
      const hy = Y.corredor - 20, sobe = smooth(f.t[0], f.t[0] + 0.5, t) * (1 - smooth(f.t[1] - 0.4, f.t[1], t));
      if (sobe > 0.05) {
        const py = Math.round(hy + (1 - sobe) * 6);
        if (f.mostra === 'mascara') {
          // a máscara na frente do nariz e da boca, como na demonstração de verdade
          desenhaMascara(g, cx, py - 12);
          R(g, cx - 5, py + 3, 1, 2, LOOK_COMISSARIA.skin); R(g, cx + 4, py + 3, 1, 2, LOOK_COMISSARIA.skin);
        } else {
          // o roteador na frente do peito: os LEDs apagam ("desligue") e voltam ("ligue de novo")
          const u = t - f.t[0], leds = !(u > 2.6 && u < 3.8), ry = py + 2;
          desenhaRoteador(g, cx, ry, t, leds);
          R(g, cx - 8, ry + 1, 1, 3, LOOK_COMISSARIA.skin); R(g, cx + 7, ry + 1, 1, 3, LOOK_COMISSARIA.skin);
        }
      }
    }
    // 5 a luz da tarde entrando pelas janelas, os cantos mais escuros e o preto (entrada, fim, Pular)
    const vg = g.createRadialGradient(W / 2, HV / 2, HV * 0.3, W / 2, HV / 2, W * 0.7);
    vg.addColorStop(0, 'rgba(255,200,130,0)'); vg.addColorStop(1, 'rgba(30,10,30,0.35)');
    g.fillStyle = vg; g.fillRect(0, 0, W, HV);
    let preto = Math.max(1 - smooth(0, 0.7, t), smooth(TL.fim - 0.7, TL.fim, t));
    if (S.skipAt != null) preto = Math.max(preto, smooth(S.skipAt, S.skipAt + 0.4, t));
    if (S.done) preto = 1;
    if (preto > 0.003) { g.fillStyle = 'rgba(0,0,0,' + Math.min(1, preto).toFixed(3) + ')'; g.fillRect(0, 0, W, HV); }
    // para a tela de verdade, ampliado com pixels nítidos
    const o = sc.ctx;
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.imageSmoothingEnabled = false;
    o.drawImage(V.cv, 0, 0, W, HV, 0, 0, Math.round((W * ch) / HV), ch);
  }

  /* ------------------------------------------------------------------ */
  /* Som: o "ding" do aviso de cintos e o ronco baixo do avião (Web Audio) */
  /* Sem som se o botão de som do jogo estiver mudo (localStorage 'venti-som'). */
  /* ------------------------------------------------------------------ */
  const somLigado = () => { try { return localStorage.getItem('venti-som') !== '0'; } catch (e) { return true; } };
  let ac = null, ronco = null;
  function audio() {
    if (!somLigado()) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ac = ac || new AC(); } catch (e) { return null; }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  }
  function ding() {
    const c = audio(); if (!c) return;
    const t0 = c.currentTime + 0.02;
    for (const [f, a] of [[1318.5, 0.12], [2637, 0.03]]) {
      const o = c.createOscillator(), gn = c.createGain();
      o.type = 'sine'; o.frequency.value = f;
      gn.gain.setValueAtTime(0, t0); gn.gain.linearRampToValueAtTime(a, t0 + 0.01); gn.gain.exponentialRampToValueAtTime(0.0005, t0 + 1.4);
      o.connect(gn); gn.connect(c.destination); o.start(t0); o.stop(t0 + 1.5);
    }
  }
  function roncoLiga() {
    const c = audio(); if (!c || ronco) return;
    const n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    let br = 0;
    for (let i = 0; i < n; i++) { br = (br + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = br * 3.5; }
    const s = c.createBufferSource(), f = c.createBiquadFilter(), gn = c.createGain();
    s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 220;
    gn.gain.value = 0; gn.gain.setTargetAtTime(0.09, c.currentTime, 0.8);
    s.connect(f); f.connect(gn); gn.connect(c.destination); s.start();
    ronco = { s, gn };
  }
  function roncoDesliga() {
    if (!ronco || !ac) return;
    const r = ronco; ronco = null;
    r.gn.gain.setTargetAtTime(0, ac.currentTime, 0.2);
    setTimeout(() => { try { r.s.stop(); } catch (e) { /* já parou */ } }, 800);
  }

  /* ------------------------------------------------------------------ */
  /* As legendas embaixo (as falas da comissária)                        */
  /* ------------------------------------------------------------------ */
  function legendaFala(txt) {
    let el = $('cabLegenda');
    if (!el) { el = document.createElement('div'); el.id = 'cabLegenda'; el.className = 'cab-legenda'; el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
    if (!txt) { el.classList.remove('is-on'); return; }
    el.innerHTML = '<b>Comissária</b><span></span>';
    el.querySelector('span').textContent = txt;
    el.classList.remove('is-on'); void el.offsetWidth; el.classList.add('is-on');
  }
  function legendaTopo(on) {
    const el = $('cutCaption');
    if (!on) { el.classList.remove('is-on'); return; }
    el.classList.remove('is-on');
    el.innerHTML = '<b>Voo ' + VOO() + ' · a bordo</b><span>Trivento Educação · destino Canaã dos Carajás</span>';
    void el.offsetWidth; el.classList.add('is-on');
  }
  /* ------------------------------------------------------------------ */
  /* A MESMA cabine para a chegada (chegada.js): o jogador olhando o lago pela janela, no fim do voo.    */
  /* Pinta numa tela de 80 px de altura (como aqui) o interior com as janelas vazadas, as poltronas e     */
  /* quem está sentado; a chegada põe a paisagem atrás e amplia. jog = a fileira do jogador (a janela     */
  /* dele fica aberta); os outros passageiros vêm com a fileira contada a partir da dele (rel).           */
  /* ------------------------------------------------------------------ */
  const PERTO = { W: 0, jog: -1, cv: null };
  function pintaPerto(W, jog, t, outros) {
    if (PERTO.W !== W || PERTO.jog !== jog) {
      Object.assign(PERTO, { W, jog, cv: DL.mk(W, HV), cv2: DL.mk(W, HV), interior: fazInterior(W, jog), poltronas: fazPoltronas(W), bracos: fazBracos(W), aviso: fazAviso(true) });
    }
    const g = PERTO.cv.getContext('2d');
    g.clearRect(0, 0, W, HV);
    g.drawImage(PERTO.interior, 0, 0);
    // o aviso de cintos aceso (já descendo para pousar) e as luzes de leitura acesas, a do jogador e mais duas
    g.drawImage(PERTO.aviso, Math.round(xJan(jog) - 36), Y.cinto);
    g.globalCompositeOperation = 'lighter';
    for (const i of [jog, jog - 2, jog + 3]) {
      const x = xFil(i) + 5, gr = g.createLinearGradient(0, Y.bag + 2, 0, 62);
      gr.addColorStop(0, 'rgba(255,236,180,0.1)'); gr.addColorStop(1, 'rgba(255,236,180,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(x, Y.bag + 2); g.lineTo(x + 2, Y.bag + 2); g.lineTo(x + 11, 62); g.lineTo(x - 9, 62); g.closePath(); g.fill();
      R(g, x, Y.bag + 1, 2, 1, '#fff6d8');
    }
    g.globalCompositeOperation = 'source-over';
    // (as poltronas e quem está sentado numa segunda tela: a chegada some com elas antes da parede)
    const g2 = PERTO.cv2.getContext('2d');
    g2.clearRect(0, 0, W, HV);
    pintaSentados(g2, W, jog, t, outros);
    return [PERTO.cv, PERTO.cv2];
  }
  function pintaSentados(g, W, jog, t, outros) {
    g.drawImage(PERTO.poltronas, 0, 0);
    const pisca = (k) => ((t + k * 1.7) % 4.3) < 0.13, SENTA = 66;
    poeBoneco(g, boneco(DL.LOOKS.player, 'right', 'sitR', pisca(0)), xFil(jog) + 4, SENTA);
    (outros || []).forEach((p, i) => {
      const x = xFil(jog + p.rel) + 4;
      if (x < -20 || x > W + 20) return;
      // quem cochila: olho fechado, a cabeça cai um pouquinho e uns "z" sobem
      const cai = p.dorme ? Math.round(Math.sin(t * 1.3) * 0.5 + 0.5) : 0;
      poeBoneco(g, boneco(p.look, 'right', 'sitR', p.dorme || pisca(i + 1)), x, SENTA + cai);
      if (p.dorme) for (let k = 0; k < 2; k++) {
        const u = (t * 0.45 + k * 0.5) % 1, zx = Math.round(x + 5 + u * 4), zy = Math.round(SENTA - 30 - u * 8);
        g.globalAlpha = Math.sin(u * Math.PI);
        R(g, zx, zy, 4, 1, '#5d6b8a'); R(g, zx + 2, zy + 1, 1, 1, '#5d6b8a'); R(g, zx + 1, zy + 2, 1, 1, '#5d6b8a'); R(g, zx, zy + 3, 4, 1, '#5d6b8a');
        g.globalAlpha = 1;
      }
    });
    g.drawImage(PERTO.bracos, 0, 0);
  }

  function fim(game) {
    if (S.done) return;
    S.done = true;
    game.goTo(DL.MAPS.cockpit ? 'cockpit' : DL.MAPS.voo ? 'voo' : 'lago');
  }

  DL.registerMap({
    id: 'cabine',
    name: 'Cabine',
    tiles: ['###', '#.#', '###'],
    items: [],
    spawn: [1, 1],
    enter(game) {
      Object.assign(S, { t: 0, done: false, skipAt: null, fala: -1, ding: false, topo: 0 });
      const t0 = parseFloat(new URLSearchParams(location.search).get('t'));
      if (t0 > 0) S.t = Math.min(t0, TL.fim - 0.5);
      game.locked = true;
      game.player.hidden = true;
      document.body.classList.add('in-cutscene');
      $('cutscene').hidden = false;
      $('cutSkip').onclick = () => { if (S.skipAt == null) S.skipAt = S.t; };
      game.scene.drawInstead = () => { quadro(game.scene); return true; };
      roncoLiga();
    },
    update(game, dt) {
      if (S.done) return;
      S.t += dt;
      const t = S.t;
      if (!S.ding && t >= TL.cinto) { S.ding = true; ding(); }
      if (S.topo === 0 && t > TL.legenda[0]) { S.topo = 1; legendaTopo(true); }
      if (S.topo === 1 && t > TL.legenda[1]) { S.topo = 2; legendaTopo(false); }
      const i = FALAS.findIndex((f) => t >= f.t[0] && t < f.t[1]);
      if (i !== S.fala) { S.fala = i; legendaFala(i >= 0 ? FALAS[i].txt() : null); }
      const end = S.skipAt != null ? S.skipAt + 0.45 : TL.fim;
      if (t >= end) fim(game);
    },
    key(game, ev) {
      if (ev.type === 'keydown' && (ev.code === 'Escape' || ev.code === 'Enter' || ev.code === 'Space') && S.skipAt == null) S.skipAt = S.t;
      ev.preventDefault();
      return true;
    },
    leave(game) {
      game.scene.drawInstead = null;
      legendaFala(null);
      legendaTopo(false);
      roncoDesliga();
      document.body.classList.remove('in-cutscene');
      $('cutscene').hidden = true;
    },
  });
  // (HV ... pintaPerto: a mesma cabine para a chegada, chegada.js)
  DL.Cabine = { S, TL, FALAS, HV, PASSO, xFil, xJan, Y, PASSAGEIROS, pintaPerto };
})();
