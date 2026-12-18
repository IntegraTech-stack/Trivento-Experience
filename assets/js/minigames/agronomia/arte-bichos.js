/* Trivento Experience — AGRONOMIA · a arte dos BICHOS (DL.Agro.Bichos): as pragas "fofas e levemente nojentas", os inimigos
   naturais (mais simpáticos ainda), a abelha e a colmeia. Pintados com o pincel do cachorro (Vet.Tinta: volumes com 4 tons, luz de
   cima à esquerda, contorno de 1 px na cor mais escura de cada bicho). Regras e paleta: MOODBOARD.md, itens 2 e 3.

     Bichos.quadro(tipo, pose, esc)  o canvas do bicho nessa pose (guardado: a mesma pose não é pintada duas vezes)
     Bichos.pinta(T, tipo, pose)     pinta numa Tinta que já existe (o cartão da escolha, as figurinhas)
     Bichos.POSE()                   a pose de descanso: { t, olho: { ab, ox, oy, grande }, boca, sx, sy, giro, onda, asa, anjo, costas, susto }
   As medidas são do desenho: cada bicho cabe em ~40 × 40 unidades, com o centro em (0, 0) e a frente virada para a direita. */
(function () {
  'use strict';
  const DL = window.DL, Agro = (DL.Agro = DL.Agro || {}), Tinta = DL.Vet.Tinta, F = Tinta.F;

  /* ================================================================ as rampas (sombra → base → luz → brilho) e os contornos */
  const C = {
    lagSoja: ['#3e6b1e', '#6fa32e', '#a6d24a', '#e2f59a'], lagSojaL: '#2a4a14', listra: '#f4f0d0',
    lagCart: ['#5a4236', '#86685a', '#a88a74', '#d0b49c'], lagCartL: '#2a1d1a', cabCart: ['#3f2c26', '#5e4234', '#7d5c48', '#a07e66'], ipsilon: '#e8d8b0',
    perc: ['#4a2d1a', '#7a4d2c', '#a8723f', '#d3a065'], percL: '#2e1a0e', ventre: ['#3f6f1c', '#5f8f2c', '#7fb53a', '#b2e06a'],
    asaBr: ['#cfd6c8', '#eef2e4', '#ffffff', '#ffffff'], corpoMb: ['#c9b23a', '#e8d25a', '#f2e27a', '#fff3b0'], mbL: '#7d7a5a',
    joa: ['#8c1d22', '#d0342c', '#f06a4a', '#ffb08a'], joaL: '#4a0e12', preto: ['#140d10', '#1d1418', '#3a2a30', '#5a4650'],
    vesp: ['#a86f10', '#e0a020', '#ffd04a', '#fff0a0'], vespL: '#5a3a08', olhoV: ['#7a1a14', '#d23a2a', '#ff6a50', '#ffb0a0'],
    abe: ['#a86a10', '#d99a1c', '#f6c443', '#ffe38a'], abeL: '#3a2410', faixa: ['#1f140c', '#2b1c14', '#4a3424', '#6a5038'],
    asa: '#dff6ff', asa2: '#ffffff', madeira: ['#7a4a24', '#a8662c', '#cf8f45', '#f0c27a'], madeiraL: '#4a2a12',
  };
  Agro.CORES_BICHOS = C;

  const pt = (T, x, y, c) => { const [a, b] = T.onde(x, y); T.ponto(a, b, c); };
  const LINHA = { lagarta_soja: C.lagSojaL, lagarta_cartucho: C.lagCartL, percevejo_marrom: C.percL, percevejo_bv: C.percL, mosca_branca: C.mbL, joaninha: C.joaL, vespinha: C.vespL, abelha: C.abeL, colmeia: C.madeiraL };
  const POSE = () => ({ t: 0, olho: { ab: 1, ox: 0.3, oy: 0, grande: 1 }, boca: 'feliz', sx: 1, sy: 1, giro: 0, onda: 0, asa: 0, anjo: 0, costas: 0, susto: 0, patas: 0 });

  /* ================================================================ o rosto: olhos grandes e uma boquinha */
  // um olho em (x, y), raio r: branco, a pupila olhando para (ox, oy), 1 ou 2 brilhos; ab = quanto está aberto
  function olho(T, x, y, r, o, dois, borda) {
    const ab = o.ab == null ? 1 : o.ab, g = o.grande || 1, rr = r * g;
    if (ab < 0.18) { T.traco([[x - rr, y], [x, y + rr * 0.25], [x + rr, y]], 1.2, borda); return; }
    T.el(x, y, rr, rr * ab, '#ffffff');
    T.el(x, y, rr + 0.6, rr * ab + 0.6, borda, { so: 0, alfa: 1, R: 1 }); // (a borda fica por baixo: o branco por cima)
    T.el(x, y, rr, rr * ab, '#ffffff');
    const pr = rr * (g > 1.2 ? 0.42 : 0.62), px = x + (o.ox || 0) * (rr - pr), py = y + (o.oy || 0) * (rr * ab - pr * ab);
    T.el(px, py, pr, Math.max(0.6, pr * ab), '#1b1422');
    pt(T, px - pr * 0.4, py - pr * ab * 0.45, '#ffffff');
    if (dois) pt(T, px + pr * 0.35, py + pr * ab * 0.3, '#ffffff');
  }
  // a boca: feliz, sorriso torto (malandro), ops, o, grito
  function boca(T, x, y, s, tipo, cor) {
    if (tipo === 'feliz') T.traco([[x - 2.2 * s, y - 0.4 * s], [x, y + 1.2 * s], [x + 2.2 * s, y - 0.4 * s]], 1.1, cor);
    else if (tipo === 'malandro') T.traco([[x - 2 * s, y + 0.6 * s], [x + 0.6 * s, y + 0.8 * s], [x + 2.4 * s, y - 0.8 * s]], 1.1, cor);
    else if (tipo === 'ops') T.traco([[x - 2 * s, y + 0.5 * s], [x - 0.7 * s, y - 0.4 * s], [x + 0.7 * s, y + 0.5 * s], [x + 2 * s, y - 0.4 * s]], 1.1, cor);
    else if (tipo === 'o') T.el(x, y + 0.4 * s, 1.1 * s, 1.4 * s, '#3a1018');
    else if (tipo === 'grito') { T.el(x, y + 1 * s, 2.2 * s, 2.6 * s, '#3a1018'); T.el(x, y + 2.4 * s, 1.4 * s, 0.9 * s, '#e86a8a'); }
    else T.traco([[x - 1.8 * s, y], [x + 1.8 * s, y]], 1.1, cor);
  }
  // as asinhas de anjo e a auréola (as pragas que se vão)
  function anjo(T, x, y, k) {
    if (k <= 0) return;
    const b = Math.sin(k * 40) * 1.5;
    T.el(x - 7, y - 3 + b, 6, 3.4, ['#c9d6da', '#e6eef0', '#ffffff', '#ffffff'], { giro: -0.5, R: 3 });
    T.el(x + 7, y - 3 - b, 6, 3.4, ['#c9d6da', '#e6eef0', '#ffffff', '#ffffff'], { giro: 0.5, R: 3 });
    T.forma(F.corta(F.el(x, y - 13, 5, 1.8), F.el(x, y - 13, 3.4, 0.9)), [x - 6, y - 16, x + 6, y - 10], '#ffd23a');
  }

  /* ================================================================ as pragas */
  // lagarta: uma fila de gomos numa onda; a cabeça grande na frente (x positivo)
  function lagarta(T, p, cor, linha, cab, faz) {
    const n = 6, L = [], onda = p.onda || 0;
    for (let i = 0; i < n; i++) {
      const x = -17 + i * 4.6, up = Math.sin(onda + i * 1.1) * 1.8 * (i < n - 1 ? 1 : 0.4);
      L.push([x, 4 - Math.max(0, up)]);
    }
    const gomos = L.map(([x, y], i) => F.el(x, y, 3.6 + i * 0.12, 3.4 + i * 0.1));
    const corpo = F.une(2.2, ...gomos);
    T.forma(corpo, [-23, -4, 12, 10], cor, { R: 5, id: 2 });
    // as perninhas (os pés falsos embaixo)
    for (let i = 0; i < n; i++) if (i !== 1 && i !== 2) T.el(L[i][0], L[i][1] + 3.6, 1.3, 1.1, cor[0]);
    if (faz) faz(L);
    // a cabeça: grande, um pouco erguida
    const hx = 9 + (p.susto || 0) * 1.5, hy = -2 - Math.sin(onda) * 0.8;
    T.el(hx, hy, 8.2, 7.6, cab || cor, { R: 7, id: 3 });
    return [hx, hy];
  }
  function lagartaSoja(T, p) {
    const [hx, hy] = lagarta(T, p, C.lagSoja, C.lagSojaL, null, (L) => {
      // as listras claras no comprimento (MOODBOARD: a marca da lagarta-da-soja)
      T.traco(L.map(([x, y]) => [x, y - 1.2]), 0.9, C.listra, { so: 2 });
      T.traco(L.map(([x, y]) => [x, y + 1.4]), 0.7, '#c9e57a', { so: 2 });
      // a gotinha úmida (o "levemente nojento")
      pt(T, L[2][0] - 1, L[2][1] - 2.4, '#f4fbd8'); pt(T, L[4][0], L[4][1] - 2.6, '#f4fbd8');
    });
    olho(T, hx + 2.6, hy - 1.4, 2.6, p.olho, false, C.lagSojaL);
    boca(T, hx + 4.6, hy + 3.2, 0.9, p.boca, C.lagSojaL);
    T.el(hx + 6.4, hy + 0.8, 1.4, 0.9, '#f2a0a0', { alfa: 0.7 }); // a bochecha
  }
  function lagartaCartucho(T, p) {
    const [hx, hy] = lagarta(T, p, C.lagCart, C.lagCartL, C.cabCart, (L) => {
      T.traco(L.map(([x, y]) => [x, y - 1.6]), 1.3, '#4f372d', { so: 2 });            // a faixa escura das costas
      T.traco(L.map(([x, y]) => [x, y + 1.8]), 0.7, '#d8c0a6', { so: 2 });            // a lateral clara
      // os 4 pontinhos em quadrado no último gomo (a marca do campo)
      const [x, y] = L[0];
      for (const [a, b] of [[-1.4, -1.6], [1.4, -1.6], [-1.4, 0.6], [1.4, 0.6]]) pt(T, x + a, y + b, '#1b1010');
      pt(T, L[3][0], L[3][1] - 2.8, '#e6d6c4');
    });
    // o Y de cabeça para baixo na testa
    T.traco([[hx - 1, hy - 7], [hx - 1, hy - 3.2], [hx - 4, hy + 0.5]], 0.9, C.ipsilon, { so: 3 });
    T.traco([[hx - 1, hy - 3.2], [hx + 2, hy + 0.4]], 0.9, C.ipsilon, { so: 3 });
    olho(T, hx + 3.2, hy - 1.2, 2.5, p.olho, false, C.lagCartL);
    boca(T, hx + 4.8, hy + 3.4, 0.9, p.boca === 'feliz' ? 'malandro' : p.boca, '#e8d8b0');
  }
  // polígono (distância com sinal): o escudo do percevejo
  function poli(P) {
    return (x, y) => {
      let d = 1e9, dentro = false;
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
        const [ax, ay] = P[j], [bx, by] = P[i], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay;
        const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
        d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t));
        if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) dentro = !dentro;
      }
      return dentro ? -d : d;
    };
  }
  // percevejo visto DE CIMA (é assim que ele aparece no pano): o escudo de 5 lados, dois espinhos para os lados, a meia-lua
  // clara no meio das costas; costas = 1: caiu de barriga para cima (a barriga verde do barriga-verde aparece)
  function percevejo(T, p, bv) {
    const costas = p.costas > 0.5, pe = p.patas || 0;
    // as patas, 3 de cada lado
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
      const x = 5 - i * 6, k = Math.sin(pe + i * 2 + (s > 0 ? 1 : 0)) * 1.4;
      T.traco([[x, s * 6], [x - 2 + k, s * 11], [x - 4 + k, s * 13.5]], 1.1, costas ? C.perc[0] : C.percL);
    }
    if (costas) {
      T.forma(poli([[9, -7], [4, -10], [-6, -8], [-14, 0], [-6, 8], [4, 10], [9, 7]]), [-16, -12, 12, 12], bv ? C.ventre : ['#7a5a38', '#a8825a', '#d0aa7c', '#ecd0a4'], { R: 8, id: 4 });
      for (let i = 0; i < 4; i++) T.traco([[-9 + i * 4.4, -5 + i * 0.4], [-9 + i * 4.4, 5 - i * 0.4]], 0.7, bv ? '#3f6f1c' : '#7a5a38', { so: 4 });
      // as patinhas no ar, sacudindo
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const k = Math.sin((p.t || 0) * 18 + i + s) * 1.6; T.traco([[4 - i * 6, s * 3], [3 - i * 6 + k, s * 5], [5 - i * 6 + k, s * 3]], 1, C.perc[0]); }
    } else {
      const escudo = F.une(1, poli([[9, -7], [4, -10], [-6, -8], [-14, 0], [-6, 8], [4, 10], [9, 7]]),
        F.tubo(3, -8, 6, -15, 1.9, 0.35), F.tubo(3, 8, 6, 15, 1.9, 0.35));
      T.forma(escudo, [-16, -17, 12, 17], C.perc, { R: 9, id: 4 });
      T.forma(poli([[-6, -7.4], [-13.4, 0], [-6, 7.4], [-9, 0]]), [-15, -8, -5, 8], '#5a3820', { so: 4 });   // a ponta das asas
      T.forma(F.corta(F.el(-3, 0, 4.4, 3.4), F.el(-5.2, 0, 3.6, 2.8)), [-8, -4, 2, 4], '#efd6a6', { so: 4 }); // a meia-lua
      for (const [a, b] of [[2, -5], [2, 5], [-1, -3], [-1, 3], [6, 0]]) pt(T, a, b, '#5a3820');
      pt(T, 0, -7, '#e9c08a'); pt(T, 1, -7, '#e9c08a');
    }
    // a cabeça na frente, os olhos dos lados, as antenas
    const ant = Math.sin((p.t || 0) * 3) * 1.2, hx = costas ? 11 : 12;
    T.el(hx, 0, 4.2, 4.6, costas ? ['#7a5a38', '#a8825a', '#d0aa7c', '#ecd0a4'] : C.perc, { R: 4 });
    T.traco([[hx + 3, -2], [hx + 8, -6 + ant], [hx + 11, -6 + ant]], 0.9, C.percL);
    T.traco([[hx + 3, 2], [hx + 8, 6 - ant], [hx + 11, 6 - ant]], 0.9, C.percL);
    olho(T, hx + 1, -3.4, 2.2, p.olho, false, C.percL);
    olho(T, hx + 1, 3.4, 2.2, p.olho, false, C.percL);
    if (p.boca !== 'feliz') boca(T, hx + 3.6, 0, 0.6, p.boca, C.percL);
  }
  // mosca-branca: minúscula; asas brancas em telhadinho sobre o corpinho amarelo; olho vermelho
  function moscaBranca(T, p) {
    const bate = p.asa ? Math.sin((p.t || 0) * 50) : 0;
    T.el(0, 4, 7.4, 4.4, C.corpoMb, { R: 4 });
    for (let i = 0; i < 3; i++) T.traco([[-2 + i * 3, 7], [-3 + i * 3, 10.5]], 0.8, C.mbL);
    // as asas em telhadinho: a de trás mais alta, a da frente cobre o corpo; a linha da cumeeira no meio
    T.el(-3, -3 - bate * 2, 10, 5.4, C.asaBr, { giro: -0.28 - bate * 0.4, R: 5 });
    T.el(-1, 1 + bate, 10.4, 5, C.asaBr, { giro: -0.12 + bate * 0.3, R: 5 });
    T.traco([[-10, 2], [6, -2.5]], 0.8, '#c9cfbf');
    T.el(-4, -4, 2.6, 1.2, '#ffffff', { giro: -0.3 });
    // a cabeça grande com o olho vermelho
    T.el(10, 1, 5.4, 5, C.corpoMb, { R: 4 });
    olho(T, 11.2, 0, 3, p.olho, false, C.mbL);
    T.el(11.2 + (p.olho.ox || 0) * 1.2, 0, 1.4, 1.4 * (p.olho.ab == null ? 1 : p.olho.ab), '#c33846', { alfa: 0.8 });
    T.traco([[12, -4], [14, -9]], 0.7, C.mbL); T.traco([[10, -4], [9.5, -9]], 0.7, C.mbL);
    boca(T, 14, 4.2, 0.6, p.boca === 'feliz' ? 'malandro' : p.boca, C.mbL);
  }

  /* ================================================================ os inimigos naturais e a abelha (mais redondos e mais felizes) */
  // joaninha brasileira: vermelha LISA, sem pintas; pronoto preto com manchas brancas (MOODBOARD, item 3)
  function joaninha(T, p) {
    for (let i = 0; i < 3; i++) { const k = Math.sin((p.patas || 0) + i * 2) * 1; T.traco([[-5 + i * 5, 7], [-7 + i * 5 + k, 11]], 1.1, C.preto[0]); }
    T.el(-1, 1, 12, 9.6, C.joa, { R: 11, id: 5 });
    T.traco([[-1, -8.4], [-1, 10]], 0.8, C.joaL, { so: 5 });                // a linha entre as asas
    T.el(-5, -4, 3, 1.8, '#ffd0c0', { so: 5, giro: -0.5 });                  // o brilho de casco
    // o pronoto e a cabeça
    T.el(11, 1, 5.2, 6.4, C.preto, { R: 4 });
    T.el(12.5, -2.8, 1.6, 1.2, '#ffffff'); T.el(12.5, 4.8, 1.6, 1.2, '#ffffff');
    T.el(16, 1, 4.6, 4.4, C.preto, { R: 3 });
    olho(T, 17, -0.4, 2.7, p.olho, true, '#000000');
    boca(T, 18.6, 3, 0.7, p.boca, '#ffffff');
  }
  // vespinha parasitoide: amarela, olho vermelho, cintura fina, asas transparentes
  function vespinha(T, p) {
    const bate = p.asa ? Math.sin((p.t || 0) * 46) : 0.3;
    T.el(-3, -6 - bate * 2, 9, 3.6, C.asa, { giro: -0.55 - bate * 0.3, alfa: 0.75, R: 4 });
    T.el(-8, 6, 7.6, 5, C.vesp, { R: 6 });                                    // o abdômen
    for (const x of [-11, -7]) T.traco([[x, 2], [x - 1, 10]], 0.9, '#c98a1a');
    T.traco([[-1.5, 4], [1.5, 3]], 1.2, C.vesp[1]);                           // a cintura
    T.el(4, 2, 4.6, 4, C.vesp, { R: 4 });
    for (let i = 0; i < 3; i++) T.traco([[2 + i * 2, 5], [1 + i * 3, 10]], 0.8, C.vespL);
    T.el(10, -1, 5, 4.8, C.vesp, { R: 4 });
    // os olhos vermelhos (a marca da Trichogramma) e as antenas cotovelo
    T.el(11.6, -1.6, 3.3, 3.4, C.olhoV, { R: 2 });
    pt(T, 10.8, -3, '#ffffff'); pt(T, 12.6, -0.6, '#ffe0d8');
    T.traco([[12, -5], [15, -9], [18, -8]], 0.8, C.vespL);
    T.el(-1, -5 - bate, 8.4, 3.2, C.asa, { giro: -0.2 + bate * 0.3, alfa: 0.7, R: 4 });
    boca(T, 13.6, 2.2, 0.6, p.boca, C.vespL);
  }
  // abelha: redondinha, listras de 2 px, tórax peludo, asas de vidro
  function abelha(T, p) {
    const bate = p.asa ? Math.sin((p.t || 0) * 60) : 0;
    T.el(-4, -10 - bate * 3, 7, 4.2, C.asa, { giro: -0.6 - bate * 0.5, alfa: 0.8, R: 4 });
    T.el(-2, 2, 11, 9, C.abe, { R: 9, id: 6 });
    for (const x of [-7, -2, 3]) T.forma(F.tubo(x, -8, x - 1, 12, 1.6), [x - 4, -10, x + 3, 13], C.faixa, { so: 6, R: 2 });
    T.forma(F.tubo(-13, 2, -16, 3, 1.4, 0.4), [-18, 0, -11, 5], C.faixa);   // o ferrãozinho
    for (let i = 0; i < 9; i++) pt(T, -5 + (i * 7) % 12, -6 + (i * 5) % 8, '#ffe9a8'); // os pelinhos
    T.el(9, 0, 6.6, 6.4, C.abe, { R: 5 });
    T.el(1, -8 - bate * 2, 7.6, 4.6, C.asa, { giro: -0.25 + bate * 0.5, alfa: 0.8, R: 4 });
    pt(T, -1, -10, C.asa2);
    olho(T, 11, -1, 3, p.olho, true, C.abeL);
    T.traco([[10, -6], [12, -11], [14.5, -12]], 0.8, C.abeL); T.traco([[8, -6], [7.5, -11.5], [9, -13]], 0.8, C.abeL);
    boca(T, 13.4, 3.4, 0.75, p.boca, C.abeL);
    T.el(13.6, 1.4, 1.4, 0.9, '#ff9a8a', { alfa: 0.8 });
  }
  // a colmeia: caixas de madeira empilhadas num cavalete (caixa Langstroth), a entrada embaixo
  function colmeia(T, p) {
    const k = p.susto || 0, tr = Math.sin((p.t || 0) * 40) * k * 1.2;
    T.forma(F.tubo(-14, 20, -12, 14, 1.4), [-17, 12, -9, 22], C.madeira);
    T.forma(F.tubo(14, 20, 12, 14, 1.4), [9, 12, 17, 22], C.madeira);
    const caixa = (y, h, s) => T.forma((x, yy) => { const dx = Math.abs(x - tr * s) - 15, dy = Math.abs(yy - y) - h; return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - 0.8; }, [-18, y - h - 2, 18, y + h + 2], C.madeira, { R: 3 });
    caixa(9, 4.6, 1); caixa(-0.6, 4.6, -1); caixa(-10, 4.2, 1);
    T.forma((x, y) => Math.max(Math.abs(x - tr) - 17, Math.abs(y + 16) - 2.2), [-19, -20, 19, -12], ['#5a3a24', '#8a5a3a', '#b07a50', '#d8a070']); // a tampa
    T.forma((x, y) => Math.max(Math.abs(x - tr) - 6, Math.abs(y - 12.4) - 0.9), [-8, 10, 8, 15], '#2b1a10');       // a entrada
  }

  const PINTA = { lagarta_soja: lagartaSoja, lagarta_cartucho: lagartaCartucho, percevejo_marrom: (T, p) => percevejo(T, p, false), percevejo_bv: (T, p) => percevejo(T, p, true),
    mosca_branca: moscaBranca, joaninha, vespinha, abelha, colmeia };

  /* ================================================================ os quadros guardados */
  const q = (v, n) => Math.round((v || 0) * n) / n;
  const GUARDA = new Map();
  function chave(tipo, p, esc) {
    const o = p.olho || {};
    return tipo + '|' + esc + '|' + [q(o.ab, 6), q(o.ox, 3), q(o.oy, 3), q(o.grande, 5), p.boca, q(p.sx, 12), q(p.sy, 12), q(p.giro, 16), q(p.onda, 3), p.asa ? q((p.t || 0) * 50 % 6.283, 2) : 0, q(p.anjo, 1), q(p.costas, 1), q(p.susto, 4), q(p.patas, 2), (p.t && tipo === 'percevejo_marrom') || (p.t && tipo === 'percevejo_bv') ? q(Math.sin(p.t * 3), 2) : 0].join(',');
  }
  // o canvas do bicho (lado × lado, o centro do bicho no centro); esc = px por unidade
  function quadro(tipo, p, esc) {
    const k = chave(tipo, p, esc);
    let c = GUARDA.get(k);
    if (c) return c;
    const lado = Math.ceil(56 * esc) | 1, T = new Tinta(lado, lado);
    T.em(lado / 2, lado / 2 + 2 * esc, p.giro || 0, esc * (p.sx || 1), esc * (p.sy || 1), () => {
      (PINTA[tipo] || abelha)(T, p);
    });
    if (p.anjo) T.em(lado / 2, lado / 2, 0, esc, esc, () => anjo(T, 2, -4, p.anjo));
    T.contorno(LINHA[tipo] || C.abeL);
    c = T.canvas(); const copia = document.createElement('canvas'); copia.width = lado; copia.height = lado; copia.getContext('2d').drawImage(c, 0, 0);
    GUARDA.set(k, copia); if (GUARDA.size > 400) GUARDA.delete(GUARDA.keys().next().value);
    return copia;
  }

  Agro.Bichos = {
    POSE, quadro, PINTA, LINHA,
    pinta: (T, tipo, p) => (PINTA[tipo] || abelha)(T, p),
    // desenha o bicho com o centro em (x, y); vira = espelha (olhando para a esquerda)
    desenha(g, tipo, p, esc, x, y, vira) {
      const c = quadro(tipo, p, esc), l = c.width;
      if (vira) { g.save(); g.translate(Math.round(x), 0); g.scale(-1, 1); g.drawImage(c, -Math.floor(l / 2), Math.round(y - l / 2)); g.restore(); }
      else g.drawImage(c, Math.round(x - l / 2), Math.round(y - l / 2));
    },
    solta: () => GUARDA.clear(),
  };
})();
