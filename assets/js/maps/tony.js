/* Venti Experience — o TONY, a IA da Serra Dourada, em pixel art (usado pelo cockpit, cockpit.js).
   No MESMO padrão dos bonecos do jogo: é o boneco do motor (DL.charFrame, engine/sprites.js: cabeça
   grande, corpo curto, contorno escuro), de frente, com o que identifica o Tony por cima, no mesmo nível
   de detalhe: topete castanho, óculos redondos pretos, camisa polo laranja de gola branca e as alças
   da mochila. No holograma aparece da cintura para cima, ampliado 3× (número inteiro: pixels nítidos).
   DL.Tony.holograma(g, x, y, e) desenha o retrato como holograma, com a moldura e o feixe do projetor:
     e = { entra (0..1: o holograma sobe e se forma), boca (0, 1, 2), pisca (true/false), t (segundos) } */
(function () {
  'use strict';
  const DL = window.DL, R = DL.R, A = DL.Arte;
  const ESC = 3, LINHAS = 26;                 // ampliado 3×; só as 26 linhas de cima do boneco (até a cintura)
  const TW = DL.CHAR.FW * ESC, TH = LINHAS * ESC;

  // o visual do Tony (as mesmas chaves dos outros bonecos: DL.LOOKS)
  const LOOK = { skin: '#f2c09a', hair: '#6b3e22', hairStyle: 'short', shirt: '#f07a2a', pants: '#3b4250', shoes: '#2a2f38' };
  const COR = { oculos: '#141418', lente: 'rgba(160,195,236,0.45)', gola: '#f4f1ea', alca: '#3d4250', boca: '#6b2e2e' };

  /* ------------------------------------------------------------------ */
  /* O boneco (de frente, parado), com olhos abertos ou fechados          */
  /* ------------------------------------------------------------------ */
  // (medidas do motor, em pixels do boneco: âncora ax = 11, ay = 29; cabeça em hy = ay − 23; tronco em ty = ay − 13)
  const AX = DL.CHAR.AX, HY = DL.CHAR.AY - 23, TY = DL.CHAR.AY - 13;
  const QUADROS = {};
  function boneco(fechado) {
    const k = fechado ? 'f' : 'a';
    if (QUADROS[k]) return QUADROS[k];
    const W = DL.CHAR.FW, H = DL.CHAR.FH, c = DL.mk(W, H), g = c.getContext('2d');
    const hairL = DL.shade(LOOK.hair, 0.22), hairD = DL.shade(LOOK.hair, -0.35);
    // o topete (por cima do cabelo "short"), com contorno do mesmo jeito do motor (1 px escuro em volta)
    const q = DL.mk(W, H), qg = q.getContext('2d');
    // (largo como a cabeça, mais alto na frente-direita, onde o cabelo sobe e vira: um topete, não um coque)
    R(qg, AX - 4, HY - 2, 8, 1, LOOK.hair); R(qg, AX - 1, HY - 3, 5, 1, LOOK.hair); R(qg, AX - 3, HY - 2, 3, 1, hairL); R(qg, AX, HY - 3, 2, 1, hairL); R(qg, AX + 3, HY - 2, 1, 1, hairD);
    const cont = DL.mk(W, H), cg = cont.getContext('2d');
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) cg.drawImage(q, dx, dy);
    cg.globalCompositeOperation = 'source-in'; cg.fillStyle = DL.charOutline(); cg.fillRect(0, 0, W, H);
    g.drawImage(cont, 0, 0);
    g.drawImage(DL.charFrame(LOOK, 'down', 'idle', fechado), 0, 0);
    g.drawImage(q, 0, 0);
    // os óculos redondos: dois aros de 4 × 4 sem os cantos (lidos como redondos nesse tamanho) e a ponte
    for (const x of [AX - 4, AX + 1]) {
      R(g, x + 1, HY + 4, 2, 1, COR.oculos); R(g, x + 1, HY + 7, 2, 1, COR.oculos);
      R(g, x, HY + 5, 1, 2, COR.oculos); R(g, x + 3, HY + 5, 1, 2, COR.oculos);
      R(g, x + (x < AX ? 2 : 2), HY + 5, 1, 1, COR.lente);
    }
    R(g, AX, HY + 5, 1, 1, COR.oculos);
    // a gola branca da polo e as alças da mochila
    R(g, AX - 3, TY, 2, 1, COR.gola); R(g, AX + 1, TY, 2, 1, COR.gola); R(g, AX - 2, TY + 1, 1, 1, COR.gola); R(g, AX + 1, TY + 1, 1, 1, COR.gola);
    R(g, AX - 4, TY + 1, 1, 6, COR.alca); R(g, AX + 3, TY + 1, 1, 6, COR.alca);
    return (QUADROS[k] = c);
  }
  // a boca (o motor desenha um tracinho; falando ele abre): 0 fechada, 1 aberta, 2 bem aberta
  function boca(g, k) {
    if (!k) return;
    R(g, AX - 1, HY + 8, 2, 1, COR.boca);
    if (k === 2) R(g, AX - 1, HY + 9, 2, 1, COR.boca);
  }

  /* ------------------------------------------------------------------ */
  /* O holograma                                                         */
  /* ------------------------------------------------------------------ */
  const MW = 92, MH = 104;     // a moldura (o retrato fica dentro, com o nome embaixo)
  let TMP = null, PEQ = null;
  // o retrato: o boneco (piscando e falando), cortado na cintura e ampliado 3× com pixels nítidos
  function retrato(e) {
    if (!TMP) { TMP = DL.mk(TW, TH); PEQ = DL.mk(DL.CHAR.FW, LINHAS); }
    const pg = PEQ.getContext('2d');
    pg.clearRect(0, 0, PEQ.width, PEQ.height);
    pg.drawImage(boneco(!!e.pisca), 0, 0);
    boca(pg, e.boca | 0);
    const g = TMP.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, TW, TH);
    g.drawImage(PEQ, 0, 0, TW, TH);
    return TMP;
  }
  // x, y = o meio de baixo da moldura (onde chega o feixe do projetor); px, py = o projetor
  function holograma(g, x, y, e, px, py) {
    const entra = Math.max(0, Math.min(1, e.entra)), t = e.t || 0;
    if (entra <= 0) return;
    const x0 = Math.round(x - MW / 2), y0 = Math.round(y - MH), hVis = Math.round(MH * Math.min(1, entra * 1.25));
    // o feixe do projetor (um leque de luz ciano até a moldura)
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = 'rgba(90,216,255,' + (0.1 + 0.04 * Math.sin(t * 9)).toFixed(3) + ')';
    DL.CockpitArte.poly(g, [[px - 2, py], [px + 3, py], [x0 + MW - 6, y], [x0 + 6, y]]);
    g.restore();
    // a moldura sobe do feixe: só a parte de baixo aparece no começo
    g.save();
    g.beginPath(); g.rect(x0 - 2, y - hVis - 2, MW + 4, hVis + 4); g.clip();
    const flick = 0.94 + 0.05 * Math.sin(t * 31) + (Math.sin(t * 7.3) > 0.97 ? -0.25 : 0);
    g.globalAlpha = Math.min(1, entra * 1.6) * flick;
    // o fundo (azul escuro translúcido) e a borda ciano com os cantos marcados
    g.fillStyle = 'rgba(10,28,46,0.84)'; g.fillRect(x0, y0, MW, MH);
    // um brilho suave atrás do rosto
    g.fillStyle = 'rgba(90,216,255,0.10)'; A.disc(g, x0 + (MW >> 1), y0 + 40, 30, 'rgba(90,216,255,0.10)');
    g.fillStyle = 'rgba(90,216,255,0.55)';
    g.fillRect(x0, y0, MW, 1); g.fillRect(x0, y0 + MH - 1, MW, 1); g.fillRect(x0, y0, 1, MH); g.fillRect(x0 + MW - 1, y0, 1, MH);
    g.fillStyle = '#bff2ff';
    for (const [cx, cy, sx, sy] of [[x0, y0, 1, 1], [x0 + MW - 1, y0, -1, 1], [x0, y0 + MH - 1, 1, -1], [x0 + MW - 1, y0 + MH - 1, -1, -1]]) {
      g.fillRect(Math.min(cx, cx + sx * 6), cy, 7, 1); g.fillRect(cx, Math.min(cy, cy + sy * 6), 1, 7);
    }
    // o retrato (no começo com "falhas": linhas deslocadas)
    const img = retrato(e), rx = x0 + ((MW - TW) >> 1), ry = y0 + 4;
    const falha = entra < 1 || Math.sin(t * 5.1) > 0.985;
    if (!falha) g.drawImage(img, rx, ry);
    else for (let j = 0; j < TH; j += 3) { const dx = Math.round((DL.hash(j * 13 + Math.floor(t * 20)) - 0.5) * (entra < 1 ? 10 : 4)); g.drawImage(img, 0, j, TW, 3, rx + dx, ry + j, TW, 3); }
    // um tom ciano por cima (é luz) e as linhas do holograma
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(90,216,255,0.07)'; g.fillRect(x0, y0, MW, MH);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(6,16,28,0.13)';
    for (let j = y0 + 1; j < y0 + MH; j += 2) g.fillRect(x0 + 1, j, MW - 2, 1);
    // a faixa clara que desce varrendo
    const sy = y0 + ((t * 40) % (MH + 20)) - 10;
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = 'rgba(140,230,255,0.14)'; g.fillRect(x0 + 1, Math.round(sy), MW - 2, 3);
    g.globalCompositeOperation = 'source-over';
    // o nome embaixo
    A.text(g, 'TONY', x0 + ((MW - A.textW('TONY', 1)) >> 1), y0 + MH - 20, 1, '#ffd26a');
    A.text(g, 'IA SERRA DOURADA', x0 + ((MW - A.textW('IA SERRA DOURADA', 1)) >> 1), y0 + MH - 12, 1, '#9ee8ff');
    // na hora de se formar: a linha de luz no alto da parte que já apareceu
    if (entra < 1) { g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(190,245,255,0.9)'; g.fillRect(x0 - 2, y - hVis, MW + 4, 1); }
    g.restore();
  }
  // o projetor: uma pecinha no alto do glareshield, com a lente ciano
  function projetor(g, x, y, aceso) {
    R(g, x - 6, y - 3, 13, 4, '#0d0d12'); R(g, x - 5, y - 3, 11, 3, '#2a2c36'); R(g, x - 5, y - 3, 11, 1, '#4a4d5a');
    R(g, x - 1, y - 4, 3, 2, aceso ? '#bff2ff' : '#2e5566');
    if (aceso) { g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(90,216,255,0.35)'; g.fillRect(x - 3, y - 6, 7, 5); g.globalCompositeOperation = 'source-over'; }
  }

  DL.Tony = { holograma, projetor, MW, MH, TW, TH, retrato };
})();
