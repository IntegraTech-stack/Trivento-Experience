/* Trivento Experience — AGRONOMIA · a REAÇÃO de cada bicho (DL.Agro.Reacao). O motor é o mesmo do cachorro e do cavalo
   (Vet.Reacao: tensão 0–100 → níveis 0 a 3, com histerese, o pânico como uma cena com começo, meio e fim). Cada bicho da
   lavoura tem o seu; os limites ficam em CFG.BICHO (config.js).
     0 tranquilo (anda, come, voa)  ·  1 desconfiado (para e olha)  ·  2 assustado (estica e achata e corre)
     3 pânico (foge voando ou correndo; o amigo some da tela e volta depois; a praga que sai da tela escapou)
   Quem desenha a cara de cada nível é a arte (arte-insetos.js: pose.nivel); quem decide o movimento é a etapa. */
(function () {
  'use strict';
  const DL = window.DL, Agro = DL.Agro, Vet = DL.Vet;
  const nada = () => {};
  // (2 variações por nível no mínimo: o motor sorteia uma diferente da última, e com 1 só ele ficaria sorteando para sempre)
  const CENAS = { variacoes: [1, 2, 2, 2], 1: nada, 2: nada, 3: nada, jeito: {} };
  Agro.Reacao = { CENAS, bicho: () => new Vet.Reacao({ cfg: Agro.CFG.BICHO, cenas: CENAS }) };
})();
