/* Trivento Experience — DRONE DE PRECISÃO · SOM (DL.Drone.Som): o mesmo tocador da Veterinária e da Agronomia (Vet.Som:
   sintetizado na hora, com o mudo salvo), com os sons do drone. Nenhum arquivo de áudio.
     dr_rotor(v)  o zumbido dos rotores, tocado a cada 0,14 s (v 0..1: mais agudo alto e rápido)
     dr_altura(a) o bipe de trocar de altura (sobe o tom com a altura) · dr_decola · dr_scan (o chiado da câmera mapeando)
     dr_achou     o "plim" da mancha que aparece no mapa · dr_bate · dr_bateria (bipe de bateria baixa) · dr_troca
     dr_radio     o chiado do rádio do Tony · dr_etapa (o fim de uma etapa) */
(function () {
  'use strict';
  const DL = window.DL, Som = DL.Vet.Som, M = () => DL.MG.SOM;
  Som.novo('dr_rotor', (v) => { const f = 150 + 70 * (v || 0); M().tom(f, 0.15, 'sawtooth', 0.0045, 0, f * 1.02); M().tom(f * 2.01, 0.13, 'triangle', 0.0025); });
  Som.novo('dr_altura', (a) => { const f = [330, 440, 587, 784][a | 0] || 440; M().tom(f, 0.06, 'square', 0.02); M().tom(f * 1.5, 0.08, 'square', 0.015, 0.06); });
  Som.novo('dr_decola', () => { M().ruido(0.35, 0.04, 900); M().tom(120, 0.5, 'sawtooth', 0.012, 0, 240); });
  Som.novo('dr_scan', () => M().tom(2400 + Math.random() * 600, 0.025, 'square', 0.004));
  Som.novo('dr_achou', () => { M().tom(1046, 0.07, 'triangle', 0.03); M().tom(1568, 0.16, 'triangle', 0.03, 0.07); M().tom(2093, 0.2, 'sine', 0.015, 0.14); });
  Som.novo('dr_bate', () => { M().ruido(0.14, 0.06, 700); M().tom(110, 0.2, 'square', 0.03, 0, 60); });
  Som.novo('dr_bateria', () => { M().tom(880, 0.05, 'square', 0.015); M().tom(660, 0.08, 'square', 0.015, 0.08); });
  Som.novo('dr_troca', () => { M().tom(220, 0.08, 'square', 0.02); M().tom(330, 0.08, 'square', 0.02, 0.5); M().tom(440, 0.08, 'square', 0.02, 0.9); M().tom(880, 0.2, 'triangle', 0.025, 1.25); });
  Som.novo('dr_radio', () => { M().ruido(0.08, 0.02, 3000); M().tom(1200, 0.04, 'square', 0.01, 0.08); });
  Som.novo('dr_etapa', () => { M().tom(523, 0.09, 'triangle', 0.025); M().tom(659, 0.09, 'triangle', 0.025, 0.09); M().tom(784, 0.09, 'triangle', 0.025, 0.18); M().tom(1046, 0.25, 'triangle', 0.025, 0.27); });
  Som.novo('dr_carta', () => M().tom(1200, 0.025, 'square', 0.012));
  Som.novo('dr_comeca', () => { M().tom(392, 0.1, 'triangle', 0.02); M().tom(523, 0.1, 'triangle', 0.02, 0.1); M().tom(659, 0.18, 'triangle', 0.02, 0.2); });
  // a etapa 2: a foto, a resposta certa / errada, o jato (chiado curto repetido), as abelhas bravas, a mancha tratada
  Som.novo('dr_foto', () => { M().ruido(0.05, 0.03, 4000); M().tom(1800, 0.04, 'square', 0.012, 0.05); });
  Som.novo('dr_certo', () => { M().tom(523, 0.07, 'square', 0.025); M().tom(659, 0.07, 'square', 0.025, 0.07); M().tom(1046, 0.16, 'triangle', 0.025, 0.14); });
  Som.novo('dr_errado', () => { M().tom(330, 0.1, 'square', 0.025, 0, 200); M().tom(160, 0.22, 'triangle', 0.03, 0.1, 300); });
  Som.novo('dr_jato', () => M().ruido(0.18, 0.012, 5200));
  Som.novo('dr_jato_fim', () => M().tom(600, 0.06, 'sine', 0.015, 0, 300));
  Som.novo('dr_abelha', () => { M().tom(220, 0.4, 'sawtooth', 0.012, 0, 260); M().tom(233, 0.35, 'sawtooth', 0.01, 0.05, 210); });
  Som.novo('dr_tratou', () => { M().tom(784, 0.07, 'triangle', 0.025); M().tom(1175, 0.1, 'triangle', 0.025, 0.07); M().tom(1568, 0.22, 'sine', 0.02, 0.15); });
  // as reações: o mugido (mais comprido no pânico), o piu, o "ai" da planta
  Som.novo('dr_muu', (p) => { const d = p ? 0.7 : 0.4; M().tom(150, d, 'sawtooth', 0.02, 0, 105); M().tom(300, d * 0.8, 'triangle', 0.008, 0.04, 200); });
  Som.novo('dr_piu', (p) => { M().tom(2400, 0.06, 'sine', 0.02, 0, 3400); if (p) { M().tom(2600, 0.06, 'sine', 0.02, 0.08, 3600); M().tom(2800, 0.08, 'sine', 0.02, 0.16, 3800); } });
  Som.novo('dr_ai', (p) => { M().tom(p ? 900 : 700, 0.12, 'square', 0.015, 0, p ? 1400 : 500); });
  DL.Drone.Som = Som;
})();
