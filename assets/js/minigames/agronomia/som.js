/* Trivento Experience — AGRONOMIA · SOM (DL.Agro.Som): o mesmo tocador da Veterinária (Vet.Som: sintetizado, com o mudo salvo),
   com os sons do campo acrescentados. */
(function () {
  'use strict';
  const DL = window.DL, Agro = DL.Agro, Som = DL.Vet.Som, M = () => DL.MG.SOM;
  Som.novo('zumbido', () => { M().tom(220, 0.22, 'sawtooth', 0.008, 0, 236); M().tom(330, 0.2, 'sawtooth', 0.005, 0.03, 310); });
  Som.novo('sacode', () => { M().ruido(0.25, 0.04, 1800); M().ruido(0.18, 0.03, 900, 0.12); });
  Som.novo('tic', () => M().tom(1500, 0.03, 'square', 0.02));
  Som.novo('jato', (on) => (on ? M().ruido(0.3, 0.025, 5200) : M().tom(500, 0.06, 'sine', 0.02, 0, 260)));
  Som.novo('veste', () => { M().ruido(0.08, 0.04, 2200); M().tom(520, 0.06, 'triangle', 0.02, 0.05, 700); });
  Som.novo('anjo', () => { M().tom(1046, 0.12, 'sine', 0.02); M().tom(1318, 0.12, 'sine', 0.02, 0.1); M().tom(1568, 0.2, 'sine', 0.02, 0.2); });
  Som.novo('motor', () => M().tom(70, 0.35, 'sawtooth', 0.012, 0, 90));
  Som.novo('campo', () => { M().tom(392, 0.1, 'triangle', 0.02); M().tom(523, 0.1, 'triangle', 0.02, 0.1); M().tom(659, 0.18, 'triangle', 0.02, 0.2); });
  Agro.Som = Som;
})();
