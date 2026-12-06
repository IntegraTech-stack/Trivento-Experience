/* Trivento Experience — BIOMEDICINA · DADOS DAS CUTSCENES (rodada 3)

   Os tempos (em segundos do filme), as falas, os selos e os rótulos de cada cutscene. O desenho de cada plano
   está em cenas.js (pelo id do plano); aqui só se muda QUANDO e O QUE aparece escrito.
     planos: { id: [de, ate] }   — os planos em ordem; 'entra' (corte | fade | flash) em entra: { id: tipo }
     lento:  [{ de, ate, v }]     — câmera lenta (selo SLOW automático)
     selos:  [{ de, ate, texto }] — '1 MIN', '1 DIA'...
     falas:  [{ de, ate, texto, cor? }]
     rotulos: os textos dos rótulos do corte da pele
   Textos técnicos (rótulos): CONFERIR COM O PROFESSOR. */
(function () {
  'use strict';
  const D = (window.DL.BioDados = window.DL.BioDados || {});
  const AMARELO = '#ffd23a', VERMELHO = '#ff9a8a';
  D.cenas = {
    cobra: {
      dur: 16.4,
      planos: { geral: [0, 2.6], chao: [2.6, 5.4], bote: [5.4, 7.6], pele: [7.6, 11.2], tornozelo: [11.2, 12.6], caido: [12.6, 14.4], cabeca: [14.4, 16.4] },
      entra: { chao: 'fade', pele: 'fade', tornozelo: 'corte', caido: 'fade', cabeca: 'flash' },
      lento: [{ de: 6.2, ate: 6.9, v: 0.35 }, { de: 7.6, ate: 8.7, v: 0.5 }],
      selos: [{ de: 10.2, ate: 12.6, texto: '1 MIN' }],
      bote: 6.75,
      falas: [
        { de: 0, ate: 2.6, texto: 'Fim de tarde no rio...' },
        { de: 2.8, ate: 5.4, texto: 'Algo se mexe no chão...' },
        { de: 5.4, ate: 6.75, texto: 'Cuidado!', cor: AMARELO },
        { de: 6.75, ate: 7.6, texto: 'AI!', cor: VERMELHO },
        { de: 7.6, ate: 11.2, texto: 'Por dentro da pele:' },
        { de: 11.2, ate: 12.6, texto: 'Incha e fica vermelho.' },
        { de: 12.6, ate: 14.4, texto: 'Chamem a ambulância!' },
        { de: 14.4, ate: 16.4, texto: 'Lembre: cabeça triangular!', cor: AMARELO },
      ],
      // CONFERIR COM O PROFESSOR
      rotulos: { presas: 'PRESAS', veneno: 'VENENO', vaso: 'VASO SANGUÍNEO', cabeca: 'CABEÇA TRIANGULAR', socorro: 'Socorro!' },
    },
    abelha: {
      dur: 12.6,
      planos: { campo: [0, 2.8], perna: [2.8, 6.6], pele: [6.6, 10.8], fim: [10.8, 12.6] },
      entra: { perna: 'fade', pele: 'fade', fim: 'fade' },
      lento: [{ de: 5.0, ate: 5.6, v: 0.4 }, { de: 6.6, ate: 7.6, v: 0.5 }],
      selos: [{ de: 9.2, ate: 12.6, texto: '1 MIN' }],
      pica: 5.3,
      falas: [
        { de: 0, ate: 2.8, texto: 'Um passeio no campo...' },
        { de: 3.0, ate: 5.3, texto: 'Uma abelha!', cor: AMARELO },
        { de: 5.3, ate: 6.6, texto: 'AI! Picou!', cor: VERMELHO },
        { de: 6.6, ate: 10.8, texto: 'Por dentro da pele:' },
        { de: 10.8, ate: 12.6, texto: 'Vamos ajudar!' },
      ],
      // CONFERIR COM O PROFESSOR
      rotulos: { ferrao: 'FERRÃO COM FARPAS', veneno: 'ESTOJO DE VENENO' },
    },
    roxo: {
      dur: 14.0,
      planos: { braco: [0, 3.2], pele: [3.2, 7.6], mancha: [7.6, 14.0] },
      entra: { pele: 'flash', mancha: 'fade' },
      lento: [{ de: 1.9, ate: 2.5, v: 0.4 }, { de: 4.1, ate: 5.0, v: 0.45 }],
      selos: [{ de: 9.0, ate: 10.6, texto: '1 DIA' }, { de: 10.6, ate: 12.2, texto: '3 DIAS' }, { de: 12.2, ate: 14.0, texto: '7 DIAS' }],
      impacto: 2.45,
      falas: [
        { de: 0, ate: 2.45, texto: 'Cuidado com a viga!', cor: AMARELO },
        { de: 2.45, ate: 3.2, texto: 'PAFT!', cor: VERMELHO },
        { de: 3.2, ate: 7.6, texto: 'Por dentro da pele:' },
        { de: 7.6, ate: 14.0, texto: 'Com os dias, o roxo muda de cor.' },
      ],
      // CONFERIR COM O PROFESSOR (as cores na ordem: vermelho, roxo escuro, roxo, verde, amarelo)
      rotulos: { epiderme: 'EPIDERME', derme: 'DERME', capilar: 'CAPILAR' },
    },
    ambulancia: {
      dur: 13.6,
      planos: { resgate: [0, 2.2], maca: [2.2, 3.8], estrada: [3.8, 8.2], chegada: [8.2, 12.2], titulo: [12.2, 13.6] },
      entra: { maca: 'fade', estrada: 'fade', chegada: 'fade', titulo: 'fade' },
      falas: [
        { de: 0, ate: 2.2, texto: 'O socorro chegou!' },
        { de: 2.2, ate: 3.8, texto: 'Para a maca, com cuidado.' },
        { de: 3.8, ate: 8.2, texto: 'Rumo ao hospital...' },
        { de: 8.2, ate: 12.2, texto: 'Chegamos!' },
      ],
      titulo: ['Hospital 5 de Outubro', 'Emergência'],
    },
  };
})();
