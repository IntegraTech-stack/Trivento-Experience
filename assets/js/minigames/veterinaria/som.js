/* Trivento Experience — VETERINÁRIA · SOM (DL.Vet.Som): tudo sintetizado na hora, com os tons do módulo comum (DL.MG.SOM).
   Respeita o botão de som do jogo (venti-som) e tem o seu próprio botão de mudo, que fica salvo. */
(function () {
  'use strict';
  const DL = window.DL, Vet = DL.Vet, CFG = Vet.CFG;
  const M = () => DL.MG.SOM;
  let mudo = false;
  try { mudo = localStorage.getItem(CFG.CHAVE_MUDO) === '1'; } catch (e) { /* ligado */ }
  const SONS = {
    bipe: (alto) => M().tom(alto ? 1320 : 1046, 0.05, 'sine', CFG.ECG.volume),
    ronco: () => { M().ruido(0.5, 0.012, 260); M().tom(78, 0.5, 'sawtooth', 0.006, 0, 62); },
    poc: () => M().tom(900, 0.05, 'sine', 0.03, 0, 1500),                                          // a bolha de catarro
    cai: () => { M().ruido(0.12, 0.07, 420); M().tom(150, 0.16, 'sine', 0.06, 0, 70); },           // o gordinho na mesa
    mola: () => M().tom(240, 0.22, 'triangle', 0.03, 0.05, 520),
    chega: () => { M().ruido(0.3, 0.025, 2400); M().tom(420, 0.08, 'square', 0.014, 0.28, 300); }, // a máscara
    latido: () => M().latido(),
    // as reações
    desconfia: () => M().tom(210, 0.28, 'triangle', 0.03, 0, 330),                                 // a pálpebra rangendo
    susto: () => { M().tom(320, 0.1, 'square', 0.03, 0, 900); M().tom(900, 0.12, 'triangle', 0.03, 0.08, 620); },
    // o patinho de borracha
    panico: () => { M().tom(620, 0.12, 'square', 0.045, 0.1, 1750); M().tom(1750, 0.2, 'square', 0.04, 0.22, 980); M().tom(1500, 0.14, 'triangle', 0.04, 0.46, 700); M().ruido(0.1, 0.05, 3200); },
    ufa: () => M().ruido(0.45, 0.02, 900),
    recompos: () => { M().tom(784, 0.1, 'sine', 0.016); M().tom(659, 0.14, 'sine', 0.016, 0.12); },
    // o bisturi
    encosta: () => M().tom(1400, 0.04, 'triangle', 0.014),
    corta: (v) => M().ruido(0.1, 0.012 + 0.03 * (v || 0), 2600 + 2400 * (v || 0)),
    abre: () => { M().ruido(0.22, 0.035, 1500); M().tom(300, 0.2, 'sine', 0.03, 0, 520); },
    perfeito: () => { M().tom(784, 0.08, 'square', 0.03); M().tom(988, 0.08, 'square', 0.03, 0.08); M().tom(1319, 0.2, 'square', 0.03, 0.16); },
    bom: () => { M().tom(659, 0.09, 'square', 0.028); M().tom(784, 0.14, 'square', 0.028, 0.09); },
    calma: () => M().tom(392, 0.2, 'square', 0.025, 0, 330),
    // as outras ferramentas
    pega: () => M().tom(520, 0.05, 'triangle', 0.022, 0, 640),
    zum: (v) => M().tom(112 + 46 * (v || 0), 0.11, 'sawtooth', 0.012),
    gelo: () => { M().tom(1900, 0.16, 'sine', 0.022, 0, 2600); M().ruido(0.25, 0.016, 5200); },
    pano: () => { M().ruido(0.2, 0.05, 1100); M().tom(170, 0.12, 'sine', 0.04, 0, 110); },
    ponto: (i) => M().tom(440 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19][Math.min(8, i || 0)] / 12), 0.1, 'triangle', 0.035),
    estica: () => M().tom(150, 0.1, 'triangle', 0.03, 0, 230),
    catraca: () => { M().tom(1250, 0.025, 'square', 0.018); M().ruido(0.03, 0.03, 3000); },
    pinca: () => M().tom(1500, 0.04, 'triangle', 0.022, 0, 1900),
    plim: () => { M().tom(2100, 0.28, 'sine', 0.035); M().tom(3150, 0.2, 'sine', 0.014, 0.01); },
    bzz: () => M().tom(118, 0.26, 'sawtooth', 0.035),
    agua: () => M().ruido(0.09, 0.014, 1700 + Math.random() * 900),
    clack: () => { M().ruido(0.05, 0.1, 1900); M().tom(190, 0.1, 'square', 0.045, 0, 90); M().tom(920, 0.05, 'triangle', 0.035, 0.02); },
    metal: () => { M().tom(1180, 0.3, 'sine', 0.03); M().tom(1770, 0.22, 'sine', 0.016, 0.01); },
    broca: (v) => M().tom(170 + 330 * (v || 0), 0.075, 'sawtooth', 0.016),
    trava: () => { M().tom(980, 0.04, 'square', 0.03); M().tom(1470, 0.12, 'square', 0.028, 0.05); },
    espana: () => { M().ruido(0.2, 0.06, 2600); M().tom(820, 0.22, 'sawtooth', 0.028, 0, 200); },
    dreno: () => { for (let i = 0; i < 5; i++) M().tom(260 + (i % 3) * 90, 0.07, 'sine', 0.03, i * 0.09, 520 + (i % 2) * 120); },
    cola: () => { M().ruido(0.12, 0.05, 800); M().tom(330, 0.12, 'triangle', 0.035, 0.05, 560); },
    plop: () => M().tom(260, 0.1, 'sine', 0.06, 0, 920),
    boceja: () => M().tom(300, 0.6, 'triangle', 0.03, 0, 150),
    cone: () => { M().tom(420, 0.07, 'triangle', 0.04, 0, 260); M().ruido(0.07, 0.04, 1300); },
    lambida: () => { M().ruido(0.24, 0.05, 1500); M().tom(240, 0.24, 'sine', 0.03, 0, 640); },
    foto: () => { M().ruido(0.04, 0.08, 4200); M().ruido(0.05, 0.06, 2600); },
    estrela: () => { M().tom(1046, 0.08, 'square', 0.028); M().tom(1568, 0.18, 'square', 0.026, 0.07); },
    pausa: () => M().para(),
    volta: () => M().testa(),
  };
  Vet.Som = {
    toca(nome, a) { if (mudo || !SONS[nome]) return; try { SONS[nome](a); } catch (e) { /* sem som */ } },
    mudo: () => mudo,
    alterna() { mudo = !mudo; try { localStorage.setItem(CFG.CHAVE_MUDO, mudo ? '1' : '0'); } catch (e) { /* só agora */ } return mudo; },
    novo: (nome, fn) => { SONS[nome] = fn; },
  };
})();
