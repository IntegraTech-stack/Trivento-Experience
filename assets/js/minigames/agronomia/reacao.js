/* Trivento Experience — AGRONOMIA · a REAÇÃO das abelhas e das joaninhas (DL.Agro.Reacao). O motor é o mesmo do cachorro e do
   cavalo (Vet.Reacao: tensão 0–100 → níveis 0 a 3, com histerese e variações sem repetir); aqui ficam só as CENAS dos bichos:
     0 tranquila (trabalhando)  ·  1 desconfiada (para, olha para o lado)  ·  2 assustada (pulo com estica-e-achata)
     3 pânico (sai voando da tela, ~400 ms no auge, volta, se ajeita e disfarça)
   A pose: Bichos.POSE() + { dx, dy } (deslocamento no quadro) e fuga (0..1: quanto já saiu da janela). Números em Agro.CFG.REACAO. */
(function () {
  'use strict';
  const DL = window.DL, Agro = DL.Agro, Vet = DL.Vet, H = Vet.Reacao.AJUDA, trecho = H.trecho, macio = H.macio, mola = H.mola;

  // a pose de descanso: trabalhando na flor, as asas batendo
  Agro.posePaz = (t) => Object.assign(Agro.Bichos.POSE(), { t, asa: 1, dx: Math.sin(t * 1.3) * 1.5, dy: Math.sin(t * 2.1) * 1, boca: 'feliz', olho: { ab: (t % 3.7) > 3.6 ? 0.1 : 1, ox: 0.4, oy: 0.2, grande: 1 }, fuga: 0 });

  const CENAS = {
    variacoes: [1, 4, 4, 4],
    // 1 · desconfiada: para de trabalhar e olha (para onde varia); a boquinha entorta
    1(t, p, v) {
      const k = macio(trecho(t, 0.05, 0.3)), lado = [[-1, 0], [1, -0.4], [0, -1], [-0.6, 0.6]][v];
      p.olho.ox = p.olho.ox + (lado[0] - p.olho.ox) * k; p.olho.oy = p.olho.oy + (lado[1] - p.olho.oy) * k;
      p.olho.ab = v === 3 ? 1 - 0.45 * k : 1; p.boca = k > 0.5 ? (v % 2 ? 'ops' : 'reta') : p.boca; p.dx *= 1 - k; p.dy *= 1 - k;
      if (v === 2) p.giro = -0.15 * k;
    },
    // 2 · assustada: antecipa (achata), estoura (estica para cima), segura, volta com overshoot
    2(t, p, v) {
      const ant = trecho(t, 0, 0.08), sobe = trecho(t, 0.08, 0.18), desce = trecho(t, 0.6, 0.95);
      const s = t < 0.08 ? 1 - 0.25 * ant : t < 0.6 ? 1 + 0.3 * (1 - sobe * 0.3) : 1 + 0.2 * (1 - mola(desce));
      p.sy = s; p.sx = 1 / Math.sqrt(s);
      p.dy = -[10, 14, 7, 12][v] * (t < 0.6 ? macio(sobe) : 1 - mola(desce));
      p.dx = [0, -4, 5, 0][v] * macio(sobe);
      p.olho.grande = 1 + 0.5 * macio(sobe) * (1 - macio(desce)); p.olho.ox = 0; p.olho.oy = 0;
      p.boca = t < 0.75 ? (v % 2 ? 'o' : 'grito') : 'ops'; p.susto = 1;
    },
    // 3 · pânico: estoura, segura no auge, foge para fora da janela, espia, volta e disfarça
    3(t, p, v) {
      const C = Agro.CFG.REACAO.PANICO;
      const auge = trecho(t, 0, C.estoura), foge = trecho(t, C.segura, C.patinha), volta = trecho(t, C.volta, C.encaixa), disfarca = trecho(t, C.encaixa, C.disfarca);
      p.olho.grande = 1.6; p.boca = 'grito'; p.susto = 1; p.asa = 1;
      p.sy = 1 + 0.4 * auge * (1 - foge); p.sx = 1 / Math.sqrt(p.sy);
      const dir = v % 2 ? 1 : -1;
      p.fuga = macio(foge) * (1 - macio(volta));
      p.dx = dir * 80 * p.fuga; p.dy = -[30, 10, 40, 20][v] * p.fuga - 8 * auge * (1 - foge);
      if (t > C.volta) { p.olho.grande = 1 + 0.6 * (1 - disfarca); p.boca = disfarca > 0.5 ? 'malandro' : 'ops'; p.sy = 1 + 0.12 * (1 - mola(volta)); p.sx = 1; }
      if (t > C.disfarca) { p.boca = 'feliz'; p.olho.ox = -0.8 * (1 - trecho(t, C.espia, C.fim)); }
    },
    jeito: {},
  };
  Agro.Reacao = { CENAS, nova: () => new Vet.Reacao({ cfg: Agro.CFG.REACAO, cenas: CENAS }) };
})();
