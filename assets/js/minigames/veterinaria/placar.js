/* Trivento Experience — VETERINÁRIA · a NOTA do atendimento (DL.Vet.Placar): só contas, sem tela. Os pesos ficam em CFG.PLACAR (J: de qual jogo).
   calcula({ notas: [0..1 por etapa], conforto: 0..100, tempo: segundos }) → { total 0..1000, estrelas 1..3, precisao 0..100 } */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {}), Vet = (DL.Vet = DL.Vet || {});
  const lim = (v) => Math.max(0, Math.min(1, v));
  Vet.Placar = {
    calcula(o, J) {
      const P = (J ? J.cfg : Vet.CFG).PLACAR, N = (J ? J.dados : Vet.DADOS).ETAPAS.length;
      let s = 0; for (let i = 0; i < N; i++) s += lim(o.notas[i] || 0);
      const prec = s / N, rapido = lim((P.tempoRuim - o.tempo) / (P.tempoRuim - P.tempoBom));
      const total = Math.round(prec * P.precisao + lim(o.conforto / 100) * P.conforto + rapido * P.tempo);
      return { total, precisao: Math.round(prec * 100), estrelas: total >= P.estrelas[2] ? 3 : total >= P.estrelas[1] ? 2 : 1 };
    },
  };
})();
