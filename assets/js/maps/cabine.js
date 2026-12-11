/* Venti Experience — a CABINE (só se assiste, botão "Pular"), entre a pista e o cockpit.
   Por dentro do avião da Trivento Educação, de lado (um corte da cabine): bagageiros em cima, luzes de
   leitura, o aviso "apertar cintos" que acende com um "ding", as poltronas e as janelas ovais. Pelas janelas
   passam o céu e as nuvens do menu (ui/menu.js: DL.CeuMenu). O jogador está sentado na janela (DL.charFrame,
   pose sentada) e a comissária de uniforme rosa, no corredor, faz a demonstração de segurança, com as falas
   em legenda embaixo. No fim ela chama o jogador para conhecer o comandante, e começa a CUTSCENE (planos 1 a 4:
   o close dela convidando, o jogador levantando, o corredor com os passageiros, a porta da cabine de comando);
   a luz da porta aberta enche a tela e o cockpit (cockpit.js) continua com os planos 5 a 8.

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
  const XP = xFil(17);                       // a parede da frente da cabine (a copa e a cortina; a porta do comando atrás)

  // linha do tempo (segundos). Encurtada para ~metade (era 39,6 s): só as falas principais, cada uma na tela
  // pelo menos o tempo da boca dela (17 letras/s) e com folga para ler; os planos de levantar, do corredor e da
  // porta mais curtos (a caminhada continua no mesmo passo, PASSO_S)
  const FALAS = [
    { t: [0.8, 3.6], txt: () => 'Bem-vindos ao voo ' + VOO() + ' para Canaã!', pose: 'wave' },
    { t: [3.8, 6.6], txt: () => 'Faltou ar? As máscaras caem sozinhas.', pose: 'talk', mostra: 'mascara' },
    { t: [6.8, 10.2], txt: () => 'Faltou Wi-Fi? Desliga e liga o roteador.', pose: 'talk', mostra: 'roteador' },
    { t: [10.6, 13.6], txt: () => 'O comandante quer te conhecer. Vem comigo!', pose: 'wave', close: true },
  ];
  // anda: o jogador levanta (levanta) e os dois seguem pelo corredor até a cabine de comando (para a direita)
  // c1..c4: o começo de cada plano da cutscene (1 o close, 2 levantando, 3 o corredor, 4 a porta); fim: vai para o cockpit
  const TL = { cinto: 0.9, legenda: [0.3, 3.0], c1: 10.4, c2: 13.8, levanta: [14.0, 14.5], c3: 14.9, anda: 15.0, c4: 17.2, fim: 19.9 };
  // a porta da cabine de comando (segundos desde o começo do plano 4): o braço aperta o painel, os 3 bipes, o bip
  // duplo de destravado, o som da porta e a porta deslizando
  const PORTA_T = { aperta: [0.25, 1.0], bip: 0.35, bipCada: 0.18, destrava: 0.95, som: 1.1, abre: [1.15, 2.0] };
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
    // a cabine é mais comprida que a tela (o corredor da cutscene vai até a parede da frente, XP); a tela (tela) é a câmera
    const WI = Math.max(W, XP + 60);
    V.W = W; V.WI = WI; V.cv = DL.mk(WI, HV); V.g = V.cv.getContext('2d'); V.g.imageSmoothingEnabled = false;
    V.tela = DL.mk(W, HV); V.tg = V.tela.getContext('2d'); V.tg.imageSmoothingEnabled = false;
    V.interior = fazInterior(WI); V.poltronas = fazPoltronas(WI); V.bracos = fazBracos(WI); V.frente = fazFrente();
    V.avisoOn = fazAviso(true); V.avisoOff = fazAviso(false);
    const CM = DL.CeuMenu;
    V.ceu = CM ? CM.fazCeu(WI, HV) : null;
    // as nuvens do menu, menores (estamos vendo de perto, por uma janela pequena); três camadas com paralaxe
    V.nuv = [];
    if (CM) {
      const r = rng(77), K = 0.26;
      CM.MODELOS.forEach(([w, h, l], i) => {
        const sprs = CM.fazNuvem(i * 37 + 11, Math.round(w * K), Math.round(h * K), CM.PALETAS[l]);
        for (let k = 0; k < 3; k++) V.nuv.push({ img: sprs[k % sprs.length], l, x: r() * (WI + 120), y: HV * (0.3 + r() * 0.5) - h * K * 0.5, v: [0, 16, 30, 52][l] });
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

  /* ------------------------------------------------------------------ */
  /* Os PLANOS da cutscene (depois da demonstração): 1 o close da comissária convidando, 2 o jogador     */
  /* levantando, 3 o corredor de lado (os passageiros reagem, a luz das janelas passa), 4 a porta da      */
  /* cabine de comando (a mão dela no painel, vermelho → verde, a porta desliza). Os planos 5 a 8 são no  */
  /* cockpit (cockpit.js, a fase 'cena').                                                                 */
  /* ------------------------------------------------------------------ */
  const plano = (t) => (t < TL.c1 ? 0 : t < TL.c2 ? 1 : t < TL.c3 ? 2 : t < TL.c4 ? 3 : 4);
  // quem mais está no avião (além dos da demonstração), da fileira 10 em diante, e o que cada um faz no corredor
  const MAIS = [
    { fil: 10, faz: 'le', look: { skin: '#c68b62', hair: '#3a2416', hairStyle: 'long', shirt: '#e05a5a', pants: '#2a2f38', shoes: '#16181d' } },
    { fil: 11, faz: 'dorme', look: { skin: '#f0c9a4', hair: '#d8b070', hairStyle: 'short', shirt: '#5aa0d8', pants: '#3b4250', shoes: '#eceff3' } },
    { fil: 12, faz: 'janela', look: { skin: '#7a4a32', hair: '#0f0b0a', hairStyle: 'buzz', shirt: '#9ad86a', pants: '#232a36', shoes: '#16181d' } },
    { fil: 14, faz: 'olha', look: { skin: '#e8b48a', hair: '#8a3a20', hairStyle: 'bun', shirt: '#f2c14e', pants: '#2a3140', shoes: '#16181d' } },
    { fil: 15, faz: 'tablet', look: { skin: '#b07850', hair: '#1a1210', hairStyle: 'afro', shirt: '#c4b5fd', pants: '#1f2430', shoes: '#eceff3' } },
  ];
  // no corredor, os da demonstração também fazem alguma coisa: um lê, um dorme, um olha pela janela, um vira para ver
  const FAZ = { 1: 'olha', 5: 'le', 6: 'dorme', 8: 'janela' };
  const SENTA = 66; // os pés de quem está sentado
  // a comissária e o jogador andando (x dos pés); para na parede da frente
  const xComissaria = (t) => xFil(3) + 6 + Math.max(0, t - TL.anda) * PASSO_S;
  const xJogador = (t) => xFil(FIL_JOGADOR) + 4 + Math.max(0, t - TL.anda) * PASSO_S;

  function cabine(t) {
    const g = V.g, W = V.W, WI = V.WI, p = plano(t);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    // 1 lá fora: o céu e as nuvens passando para trás (o avião anda para a direita)
    if (V.ceu) g.drawImage(V.ceu, 0, Math.round(Math.sin(t * 0.4) * 2)); else { g.fillStyle = '#f07a2a'; g.fillRect(0, 0, WI, HV); }
    for (const n of V.nuv) {
      const vao = WI + n.img.width + 40, x = Math.round(((((n.x - t * n.v) % vao) + vao) % vao) - n.img.width - 20);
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
    const levantou = t >= TL.levanta[0], corredor = p >= 3;
    const cx = xComissaria(t);
    if (!levantou) poeBoneco(g, boneco((DL.meuLook ? DL.meuLook() : DL.LOOKS.player), 'right', 'sitR', pisca(0)), xFil(FIL_JOGADOR) + 4, SENTA + balanca);
    PASSAGEIROS.forEach((q, i) => { if (xFil(q.fil) < WI + 10) sentado(g, q.look, q.fil, corredor ? FAZ[q.fil] : null, t, i + 1, cx, balanca); });
    MAIS.forEach((q, i) => sentado(g, q.look, q.fil, q.faz, t, i + 7, cx, balanca));
    g.drawImage(V.bracos, 0, balanca);
    // os objetos na frente do peito (livro, tablet) por cima dos braços da poltrona
    if (corredor) for (const q of PASSAGEIROS.concat(MAIS)) { const faz = q.faz || FAZ[q.fil]; if (faz === 'le' || faz === 'tablet') objeto(g, faz, xFil(q.fil) + 4, SENTA + balanca, t + q.fil); }
    // 4 a comissária, no corredor (mais perto de nós), virada para a cabine, com o que ela mostra
    // (no corredor, na altura da fileira 3, que está vazia: ela não tapa ninguém)
    const andando = t >= TL.anda, passo = (t * 6) % 2 < 1 ? 'A' : 'B';
    const f = S.fala >= 0 ? FALAS[S.fala] : null;
    const pose = f ? (f.pose === 'wave' ? ((t * 2.2) % 1 < 0.5 ? 'wave' : 'waveB') : (t * 5) % 1 < 0.5 ? 'talk' : 'idle') : 'idle';
    if (p === 1) { /* no close, ela está na frente da câmera (close()) */ }
    else if (andando) poeBoneco(g, boneco(LOOK_COMISSARIA, 'right', passo, false), cx, Y.corredor);
    else if (levantou) poeBoneco(g, boneco(LOOK_COMISSARIA, 'left', (t * 2.2) % 1 < 0.5 ? 'wave' : 'waveB', false), cx, Y.corredor); // "vem!"
    else poeBoneco(g, boneco(LOOK_COMISSARIA, 'down', pose, ((t + 0.8) % 3.9) < 0.12), cx, Y.corredor);
    // o jogador de pé: sai da poltrona para o corredor e vai atrás dela
    if (levantou) {
      const k = smooth(TL.levanta[0], TL.levanta[1], t);
      const jx = xJogador(t), jy = Math.round(SENTA + (Y.corredor - SENTA) * k);
      poeBoneco(g, boneco((DL.meuLook ? DL.meuLook() : DL.LOOKS.player), 'right', andando ? passo : 'idle', false), jx, jy + (k < 1 ? balanca : 0));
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
          const u = t - f.t[0], leds = !(u > 1.8 && u < 2.7), ry = py + 2; // (apaga e volta no meio da fala)
          desenhaRoteador(g, cx, ry, t, leds);
          R(g, cx - 8, ry + 1, 1, 3, LOOK_COMISSARIA.skin); R(g, cx + 7, ry + 1, 1, 3, LOOK_COMISSARIA.skin);
        }
      }
    }
    // 5 no corredor: a luz do sol entrando pelas janelas passa por cima de todo mundo (o avião anda, a luz vai para trás)
    if (corredor) {
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < WI / PASSO + 1; i++) {
        const x = xJan(i), a = 0.085 * Math.pow(Math.max(0, Math.sin(x * 0.045 + t * 1.7)), 2);
        if (a < 0.01) continue;
        g.fillStyle = 'rgba(255,190,110,' + a.toFixed(3) + ')';
        g.beginPath(); g.moveTo(x - 4, Y.jan0 + 2); g.lineTo(x + 4, Y.jan0 + 2); g.lineTo(x - 7, Y.piso + 4); g.lineTo(x - 19, Y.piso + 4); g.closePath(); g.fill();
      }
      g.globalCompositeOperation = 'source-over';
    }
    // 6 a parede da frente (a copa e a cortina): quem chega nela some atrás da cortina
    g.drawImage(V.frente, XP, 0);
  }
  // um passageiro sentado, fazendo alguma coisa (faz): lê, dorme, olha pela janela, mexe no tablet ou vira para ver quem passa
  function sentado(g, look, fil, faz, t, k, cx, balanca) {
    const x = xFil(fil) + 4, y = SENTA + balanca, pisca = ((t + k * 1.7) % 4.3) < 0.13;
    if (faz === 'dorme') {
      const cai = Math.round(Math.sin(t * 1.3 + k) * 0.5 + 0.5);
      poeBoneco(g, boneco(look, 'right', 'sitR', true), x, y + cai);
      for (let j = 0; j < 2; j++) {
        const u = (t * 0.45 + j * 0.5 + k * 0.13) % 1, zx = Math.round(x + 5 + u * 4), zy = Math.round(y - 30 - u * 8);
        g.globalAlpha = Math.sin(u * Math.PI);
        R(g, zx, zy, 4, 1, '#5d6b8a'); R(g, zx + 2, zy + 1, 1, 1, '#5d6b8a'); R(g, zx + 1, zy + 2, 1, 1, '#5d6b8a'); R(g, zx, zy + 3, 4, 1, '#5d6b8a');
        g.globalAlpha = 1;
      }
    } else if (faz === 'janela') {
      // chegado para a janela, o rosto quase no vidro (e o bafo no vidro)
      poeBoneco(g, boneco(look, 'right', 'sitR', pisca), x + 2, y);
      g.globalAlpha = 0.35 + 0.25 * Math.sin(t * 1.1 + k); R(g, xJan(fil) - 3, Y.jan0 + 8, 3, 2, '#ffffff'); g.globalAlpha = 1;
    } else if (faz === 'olha') {
      // vira para ver a comissária e o jogador passando (quando eles chegam perto)
      const perto = Math.abs(cx - 10 - x) < 26;
      poeBoneco(g, boneco(look, perto ? 'left' : 'right', 'sitR', pisca && !perto), x, y);
    } else poeBoneco(g, boneco(look, 'right', 'sitR', faz === 'le' || faz === 'tablet' ? false : pisca), x, y);
  }
  // o livro aberto (as páginas viram de vez em quando) e o tablet (a luz azul no rosto)
  function objeto(g, faz, x, y, t) {
    const by = y - 13;
    if (faz === 'le') {
      R(g, x + 4, by, 7, 4, '#c81e5a'); R(g, x + 5, by - 1, 5, 4, '#fbf6ea'); R(g, x + 7, by - 1, 1, 4, '#d6cfc3');
      R(g, x + 5, by, 2, 1, '#b9b2a6'); R(g, x + 8, by, 2, 1, '#b9b2a6'); R(g, x + 5, by + 1, 2, 1, '#b9b2a6');
      if ((t * 0.6) % 4 < 0.25) R(g, x + 8, by - 2, 2, 3, '#ffffff'); // a página virando
    } else {
      R(g, x + 5, by, 5, 4, '#16181d'); R(g, x + 6, by + 1, 3, 2, (t * 2) % 3 < 1.5 ? '#7fd8ff' : '#a0f0c8');
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.25; R(g, x + 1, y - 26, 5, 5, '#5ab8ff'); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
  }
  // a parede da frente da cabine (pintada uma vez): a copa com a cortina presa de lado, a luz e a placa
  function fazFrente() {
    const w = 60, c = DL.mk(w, HV), g = c.getContext('2d');
    R(g, 0, 0, w, Y.piso, '#ddd6ca');
    R(g, 0, Y.teto, w, 1, '#ffffff'); R(g, 0, 18, w, 1, '#fff1cf');
    for (let x = 6; x < w; x += 12) R(g, x, Y.teto + 2, 1, Y.piso - Y.teto - 4, '#cbc4b7');
    // a placa e a luz quente que vem da frente
    R(g, 10, Y.teto + 3, 22, 6, '#2a2e35'); A.text(g, 'CABINE', 12, Y.teto + 4, 1, '#ffd27a');
    R(g, 10, Y.psu + 2, 30, 26, '#e9e2d5'); R(g, 10, Y.psu + 2, 30, 1, '#ffffff'); R(g, 12, Y.psu + 6, 9, 7, '#c9c2b5'); R(g, 24, Y.psu + 6, 9, 7, '#c9c2b5'); // os armários da copa
    R(g, 13, Y.psu + 9, 2, 1, '#8a8478'); R(g, 25, Y.psu + 9, 2, 1, '#8a8478');
    R(g, 0, Y.piso, w, HV - Y.piso, '#3a4058'); R(g, 0, Y.piso, w, 1, '#2a2f42');
    // a cortina (azul-escura, com as dobras), presa na borda: quem passa some atrás dela
    for (let y = Y.teto; y < Y.piso + 8; y++) { const onda = Math.round(Math.sin(y * 0.5) * 0.6); R(g, 0, y, 7 + onda, 1, '#2a3550'); R(g, 2 + onda, y, 1, 1, '#3a4868'); R(g, 5, y, 1, 1, '#1d2538'); }
    R(g, 0, Y.teto - 1, 10, 1, '#8a8478');
    return c;
  }

  /* ---------- o plano 1: o close da comissária (o boneco dela ampliado; o fundo é a cabine desfocada) ---------- */
  function close(tg, W, t) {
    const u = t - TL.c1, f = FALAS.find((x) => x.close), n = Math.max(0, (t - f.t[0]) * 17), txt = f.txt();
    const fala = t >= f.t[0] && n < txt.length + 2 && DL.Tony.boca(txt, n) > 0;
    // o mesmo boneco do corredor, só com o pixel maior (3×; 2× numa tela estreita): fala, pisca e no fim acena "vem!"
    const s = W < 100 ? 2 : 3, pisca = ((t + 0.4) % 3.3) < 0.12;
    const pose = u > 2.6 ? ((t * 2.2) % 1 < 0.5 ? 'wave' : 'waveB') : fala && (t * 7) % 1 < 0.6 ? 'talk' : 'idle';
    const img = boneco(LOOK_COMISSARIA, 'down', pose, pisca && pose !== 'talk');
    const liso = tg.imageSmoothingEnabled; tg.imageSmoothingEnabled = false;
    tg.drawImage(img, Math.round(W * (W < 100 ? 0.5 : 0.42) - DL.CHAR.AX * s + Math.min(3, u * 0.8)), s === 3 ? 6 : 16, img.width * s, img.height * s);
    tg.imageSmoothingEnabled = liso;
  }
  /* ---------- o plano 4: a porta da cabine de comando (desenhada em 1×, a câmera aproxima 2× como nos outros planos) ---------- */
  // a porta tem a altura certa para o tamanho dos bonecos; o painel da trava fica à esquerda dela e a comissária,
  // de lado, estica o braço até ele ('reach'); o jogador espera atrás dela
  const PORTA = { w: 26, h: 42 };
  function porta(g, W, t) {
    const u = t - TL.c4, chao = Y.corredor, mx = Math.round(W / 2) + (W < 100 ? 26 : 10), // (tela estreita: a porta vai para a direita e os dois cabem)
       x0 = mx - (PORTA.w >> 1), x1 = x0 + PORTA.w, y1 = chao - 3, y0 = y1 - PORTA.h;
    const abre = smooth(PORTA_T.abre[0], PORTA_T.abre[1], u), led = u >= PORTA_T.destrava;
    // a parede (a copa), o teto e o chão
    R(g, 0, 0, W, HV, '#e2dbcf');
    for (let x = mx % 12; x < W; x += 12) R(g, x, 12, 1, y1 - 12, '#d2cabd');
    R(g, 0, 0, W, 12, '#cfc8bb'); R(g, 0, 11, W, 1, '#fff1cf'); R(g, 0, 4, W, 1, '#bdb6a9');
    R(g, 0, y1, W, HV - y1, '#3a4058'); R(g, 0, y1, W, 1, '#2a2f42');
    for (let x = 2; x < W; x += 6) R(g, x, y1 + 1, 1, 1, '#e8f0ff');
    // a luz quente de cima da porta
    const cone = g.createRadialGradient(mx, 12, 2, mx, 12, 40);
    cone.addColorStop(0, 'rgba(255,236,190,0.5)'); cone.addColorStop(1, 'rgba(255,236,190,0)');
    g.fillStyle = cone; g.fillRect(mx - 44, 12, 88, y1 - 12); R(g, mx - 2, 11, 4, 1, '#fff6d8');
    // a cabine de comando atrás da porta: o sol no para-brisa, o painel, as cadeiras e o Tony de costas
    if (abre > 0) {
      const gr = g.createLinearGradient(0, y0, 0, y1);
      gr.addColorStop(0, '#ffe7b0'); gr.addColorStop(0.55, '#ffb070'); gr.addColorStop(1, '#c0504a');
      g.fillStyle = gr; g.fillRect(x0, y0, PORTA.w, PORTA.h);
      R(g, x0, y0, PORTA.w, 4, '#1d1e24'); R(g, mx, y0, 1, 13, '#1d1e24');
      g.globalAlpha = 0.35; R(g, mx - 9, y0 + 6, 6, 6, '#fffbe8'); g.globalAlpha = 1; R(g, mx - 8, y0 + 7, 3, 3, '#ffffff');
      R(g, x0, y0 + 18, PORTA.w, PORTA.h - 18, '#22242c'); R(g, x0, y0 + 18, PORTA.w, 1, '#fe0178');
      R(g, x0 + 3, y0 + 20, 3, 2, '#5dff8a'); R(g, x0 + 8, y0 + 20, 4, 2, '#7fd8ff'); R(g, x1 - 8, y0 + 20, 3, 2, '#ffd27a');
      R(g, x0 + 2, y0 + 25, 7, PORTA.h - 25, '#15161b'); R(g, x1 - 9, y0 + 25, 7, PORTA.h - 25, '#15161b');
      R(g, x1 - 8, y0 + 20, 5, 5, '#6b3e22'); R(g, x1 - 8, y0 + 25, 5, 2, '#f07a2a'); R(g, x1 - 9, y0 + 22, 1, 2, '#fe0178');
    }
    // a folha da porta (blindada): desliza para a direita, para dentro da parede
    const dx = Math.round(abre * (PORTA.w - 2));
    g.save(); g.beginPath(); g.rect(x0, y0, PORTA.w, PORTA.h); g.clip();
    const fx = x0 + dx;
    R(g, fx, y0, PORTA.w, PORTA.h, '#5d6573'); R(g, fx, y0, 1, PORTA.h, '#6f7787'); R(g, fx + PORTA.w - 1, y0, 1, PORTA.h, '#4a505b');
    R(g, fx + 3, y0 + 3, PORTA.w - 6, 16, '#545c69'); R(g, fx + 3, y0 + 22, PORTA.w - 6, 16, '#545c69');
    R(g, fx + 11, y0 + 6, 3, 2, '#1d1e24'); R(g, fx + 12, y0 + 6, 1, 1, '#8ab0d0');
    R(g, fx + 10, y0 + 11, 6, 6, '#fe0178'); R(g, fx + 11, y0 + 13, 4, 1, '#ffffff'); R(g, fx + 11, y0 + 15, 3, 1, '#ffffff');
    R(g, fx + 3, y0 + 23, 2, 5, '#2a2e35');
    g.restore();
    R(g, x0 - 2, y0 - 2, PORTA.w + 4, 2, '#8a8478'); R(g, x0 - 2, y0, 2, PORTA.h, '#8a8478'); R(g, x1, y0, 2, PORTA.h, '#8a8478');
    for (let x = x0; x < x1; x += 4) { R(g, x, y1 + 1, 2, 1, '#f2c14e'); R(g, x + 2, y1 + 1, 2, 1, '#1d1e24'); }
    const pw = (A.textW ? A.textW('COMANDO', 1) : 28) + 4; R(g, mx - (pw >> 1), y0 - 10, pw, 7, '#2a2e35'); A.text(g, 'COMANDO', mx - (pw >> 1) + 2, y0 - 9, 1, '#ffd27a');
    // o painel da trava, à esquerda da porta
    const kx = x0 - 8, ky = y1 - 16; // (na altura da mão dela)
    R(g, kx, ky, 6, 9, '#16181d'); R(g, kx + 1, ky + 1, 4, 7, '#2a2e35'); R(g, kx + 1, ky + 1, 4, 1, led ? '#5dff8a' : '#ff3048');
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) R(g, kx + 1 + i * 2, ky + 3 + j * 2, 1, 1, '#8a909c');
    if (led) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.4; R(g, kx, ky, 6, 3, '#5dff8a'); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    // a luz derramando no chão quando a porta abre
    if (abre > 0) {
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = 'rgba(255,200,130,' + (0.35 * abre).toFixed(3) + ')';
      g.beginPath(); g.moveTo(x0, y1); g.lineTo(x1, y1); g.lineTo(x1 + 16, HV); g.lineTo(x0 - 16, HV); g.closePath(); g.fill();
      g.globalCompositeOperation = 'source-over';
    }
    // os bonecos: a comissária de lado, esticando o braço até o painel (as três teclas), e o jogador atrás dela
    const aperta = u > PORTA_T.aperta[0] && u < PORTA_T.aperta[1], pisca = ((t + 0.8) % 3.9) < 0.12;
    poeBoneco(g, boneco((DL.meuLook ? DL.meuLook() : DL.LOOKS.player), 'right', 'idle', ((t + 1.9) % 4.1) < 0.12), kx - (W < 100 ? 21 : 26), chao); // (numa tela estreita ele fica mais perto, para caber)
    poeBoneco(g, boneco(LOOK_COMISSARIA, abre > 0.5 ? 'down' : 'right', aperta ? 'reach' : abre > 0.5 ? 'wave' : 'idle', pisca), kx - 6 + (aperta && (u * 4) % 1 < 0.45 ? 1 : 0), chao);
  }

  function quadro(sc) {
    const cw = sc.canvas.width, ch = sc.canvas.height;
    monta(cw, ch);
    const W = V.W, t = S.t, p = plano(t), tg = V.tg;
    tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalAlpha = 1; tg.globalCompositeOperation = 'source-over'; tg.filter = 'none';
    if (p === 4) {
      // a porta é desenhada em 1× numa tela própria e a câmera aproxima, com o mesmo tamanho de pixel dos outros planos
      if (!V.pcv || V.pcv.width !== W) { V.pcv = DL.mk(W, HV); V.pg = V.pcv.getContext('2d'); V.pg.imageSmoothingEnabled = false; }
      porta(V.pg, W, t);
      const u = t - TL.c4, z = (W < 100 ? 1 : 1.3) + u * 0.02, cx = Math.round(W / 2) - (W < 100 ? 22 : 6), cy = Y.corredor - 27, sw = W / z, sh = HV / z;
      tg.drawImage(V.pcv, clamp(cx - sw / 2, 0, W - sw), clamp(cy - sh / 2, 0, HV - sh), sw, sh, 0, 0, W, HV);
    } else {
      cabine(t);
      // a câmera: em que ponto da cabine ela olha (x, y) e o zoom (z)
      let x = W / 2, y = HV / 2, z = 1;
      const zz = W < 100 ? 1.4 : 2; // (o zoom dos planos; menor numa tela estreita)
      if (p === 1) { x = xFil(3) + 6 - (t - TL.c1) * 2; y = 52; z = zz; }
      else if (p === 2) { const u = t - TL.c2; x = xFil(FIL_JOGADOR) + 12; y = 56 - u * 0.8; z = zz + u * 0.05; }
      else if (p === 3) { x = Math.min((xComissaria(t) + xJogador(t)) / 2 + 4, XP - W / 6); y = 57; z = zz; }
      const sw = W / z, sh = HV / z;
      const sx = clamp(x - sw / 2, 0, V.WI - sw), sy = clamp(y - sh / 2, 0, HV - sh);
      if (p === 1) { tg.filter = 'blur(1.5px)'; }
      tg.drawImage(V.cv, sx, sy, sw, sh, 0, 0, W, HV);
      tg.filter = 'none';
      if (p === 1) { tg.fillStyle = 'rgba(60,24,50,0.28)'; tg.fillRect(0, 0, W, HV); close(tg, W, t); }
    }
    // a luz da tarde, os cantos mais escuros e o preto (entrada, Pular); no fim, a luz da cabine de comando enche a tela
    const vg = tg.createRadialGradient(W / 2, HV / 2, HV * 0.3, W / 2, HV / 2, W * 0.7);
    vg.addColorStop(0, 'rgba(255,200,130,0)'); vg.addColorStop(1, 'rgba(30,10,30,0.35)');
    tg.fillStyle = vg; tg.fillRect(0, 0, W, HV);
    const branco = smooth(TL.fim - 0.8, TL.fim - 0.1, t);
    if (branco > 0.003) { tg.fillStyle = 'rgba(255,246,228,' + branco.toFixed(3) + ')'; tg.fillRect(0, 0, W, HV); }
    let preto = 1 - smooth(0, 0.7, t);
    if (S.skipAt != null) preto = Math.max(preto, smooth(S.skipAt, S.skipAt + 0.4, t));
    if (S.done && S.skipAt != null) preto = 1;
    if (preto > 0.003) { tg.fillStyle = 'rgba(0,0,0,' + Math.min(1, preto).toFixed(3) + ')'; tg.fillRect(0, 0, W, HV); }
    // para a tela de verdade, ampliado com pixels nítidos
    const o = sc.ctx;
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.imageSmoothingEnabled = false;
    o.drawImage(V.tela, 0, 0, W, HV, 0, 0, Math.round((W * ch) / HV), ch);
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
  // o bip das teclas da trava, o bip duplo da porta destravando e a porta deslizando
  function bip(f, d, a) {
    const c = audio(); if (!c) return;
    const t0 = c.currentTime + 0.01, o = c.createOscillator(), gn = c.createGain();
    o.type = 'square'; o.frequency.value = f;
    gn.gain.setValueAtTime(a || 0.04, t0); gn.gain.setValueAtTime(a || 0.04, t0 + d - 0.01); gn.gain.linearRampToValueAtTime(0, t0 + d);
    o.connect(gn); gn.connect(c.destination); o.start(t0); o.stop(t0 + d + 0.02);
  }
  function portaSom() {
    const c = audio(); if (!c) return;
    const t0 = c.currentTime + 0.02, n = c.sampleRate, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), gn = c.createGain();
    s.buffer = b; f.type = 'bandpass'; f.Q.value = 1.3; f.frequency.setValueAtTime(500, t0); f.frequency.linearRampToValueAtTime(1300, t0 + 1.0);
    gn.gain.setValueAtTime(0, t0); gn.gain.linearRampToValueAtTime(0.07, t0 + 0.12); gn.gain.linearRampToValueAtTime(0.05, t0 + 0.9); gn.gain.linearRampToValueAtTime(0, t0 + 1.15);
    s.connect(f); f.connect(gn); gn.connect(c.destination); s.start(t0); s.stop(t0 + 1.2);
    const o = c.createOscillator(), og = c.createGain(); // o baque no fim
    o.type = 'sine'; o.frequency.setValueAtTime(110, t0 + 1.1); o.frequency.exponentialRampToValueAtTime(50, t0 + 1.3);
    og.gain.setValueAtTime(0, t0 + 1.1); og.gain.linearRampToValueAtTime(0.18, t0 + 1.12); og.gain.exponentialRampToValueAtTime(0.0005, t0 + 1.4);
    o.connect(og); og.connect(c.destination); o.start(t0 + 1.1); o.stop(t0 + 1.45);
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
    poeBoneco(g, boneco((DL.meuLook ? DL.meuLook() : DL.LOOKS.player), 'right', 'sitR', pisca(0)), xFil(jog) + 4, SENTA);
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
    // assistiu até o fim: o cockpit continua a cutscene (planos 5 a 8); com Pular, vai direto para a exploração sentada
    const cena = S.skipAt == null && DL.MAPS.cockpit && DL.Cockpit;
    if (DL.Cockpit) DL.Cockpit.entrada = cena ? 'cena' : null;
    // (a cutscene segue sem o escuro da troca de mapa: a cabine termina no branco da porta e o cockpit começa nele)
    if (cena && game.loadMap) game.loadMap('cockpit');
    else game.goTo(DL.MAPS.cockpit ? 'cockpit' : DL.MAPS.voo ? 'voo' : 'lago');
  }

  DL.registerMap({
    id: 'cabine',
    name: 'Cabine',
    tiles: ['###', '#.#', '###'],
    items: [],
    spawn: [1, 1],
    enter(game) {
      if (DL.Tony && DL.Tony.prepara) DL.Tony.prepara(); // (o Tony em alta já vai sendo desenhado, aos poucos)
      Object.assign(S, { t: 0, done: false, skipAt: null, fala: -1, ding: false, topo: 0, bips: 0, porta: false });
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
      // a porta: três teclas, o bip duplo (destravou) e a porta deslizando
      const u = t - TL.c4;
      if (u > PORTA_T.bip && S.bips < 3 && u > PORTA_T.bip + S.bips * PORTA_T.bipCada) { S.bips++; bip(1900, 0.06); }
      if (u > PORTA_T.destrava && S.bips === 3) { S.bips = 4; bip(1400, 0.08, 0.05); setTimeout(() => bip(2100, 0.12, 0.05), 110); }
      if (u > PORTA_T.som && !S.porta) { S.porta = true; portaSom(); }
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
  DL.Cabine = { S, TL, FALAS, HV, PASSO, xFil, xJan, Y, PASSAGEIROS, LOOK_COMISSARIA, pintaPerto };
})();
