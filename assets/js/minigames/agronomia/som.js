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
  // a etapa 1: pegar (mais agudo a cada combo), o amigo ofendido, a praga que escapou, o toque no vazio
  Som.novo('ag_pega', (n) => { const f = 660 * Math.pow(1.12, Math.min(8, n || 0)); M().tom(f, 0.05, 'square', 0.03, 0, f * 1.5); M().tom(f * 2, 0.08, 'triangle', 0.02, 0.05); });
  Som.novo('ag_ofende', () => { M().tom(520, 0.12, 'square', 0.025, 0, 300); M().tom(300, 0.16, 'square', 0.02, 0.12, 420); });
  Som.novo('ag_escapou', () => { M().tom(700, 0.18, 'triangle', 0.02, 0, 350); });
  Som.novo('ag_vazio', () => M().ruido(0.06, 0.03, 700));
  Som.novo('ag_combo', () => { M().tom(880, 0.06, 'square', 0.02); M().tom(1175, 0.1, 'square', 0.02, 0.06); });
  Som.novo('ag_ficha', () => { M().tom(523, 0.08, 'triangle', 0.02); M().tom(784, 0.12, 'triangle', 0.02, 0.08); });
  Som.novo('ag_apito', () => { M().tom(1320, 0.12, 'square', 0.02); M().tom(1320, 0.2, 'square', 0.02, 0.18); });
  // a etapa 2: o produto certo / errado, encher a proveta (mais agudo quanto mais cheia), transbordar, despejar no tanque,
  // o motor do trator (mais grave parado), o chiado da barra, a batida, a poça
  Som.novo('ag_certo', () => { M().tom(523, 0.07, 'square', 0.025); M().tom(659, 0.07, 'square', 0.025, 0.07); M().tom(1046, 0.16, 'triangle', 0.025, 0.14); });
  Som.novo('ag_errado', () => { M().tom(330, 0.1, 'square', 0.025, 0, 200); M().tom(160, 0.22, 'triangle', 0.03, 0.1, 300); });
  Som.novo('ag_carta', () => M().tom(1200, 0.025, 'square', 0.012));
  Som.novo('ag_enche', (n) => M().tom(320 + 700 * (n || 0), 0.05, 'sine', 0.016, 0, 340 + 720 * (n || 0)));
  Som.novo('ag_transborda', () => { M().ruido(0.4, 0.05, 1400); M().tom(400, 0.3, 'triangle', 0.02, 0.05, 150); });
  Som.novo('ag_despeja', () => { M().ruido(0.5, 0.03, 900); M().tom(260, 0.4, 'sine', 0.015, 0.1, 520); });
  Som.novo('ag_motor', (v) => M().tom(52 + 40 * (v || 0), 0.13, 'sawtooth', 0.009, 0, 58 + 44 * (v || 0)));
  Som.novo('ag_jato', () => M().ruido(0.2, 0.008, 6000));
  Som.novo('ag_bate', () => { M().ruido(0.12, 0.06, 500); M().tom(90, 0.18, 'square', 0.03, 0, 55); });
  Som.novo('ag_poca', () => { M().ruido(0.18, 0.04, 2400); M().tom(700, 0.08, 'sine', 0.015, 0.03, 300); });
  Agro.Som = Som;
})();
