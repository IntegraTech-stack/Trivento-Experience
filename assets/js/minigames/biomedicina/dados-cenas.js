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
    // a ambulância (ambulancia-cena.js): os tempos de cada tomada ficam no código da cena (estão presos às animações);
    // aqui ficam QUEM fala, O QUE fala e QUANDO (em segundos do filme). quem: davi | ana | radio | medica | enfermeiro | recepcao
    ambulancia: {
      hospital: 'Hospital Municipal Daniel Gonçalves',
      nomes: { davi: 'Socorrista Davi', ana: 'Socorrista Ana', radio: 'Central SAMU', medica: 'Dra. Helena', enfermeiro: 'Enf. Paulo', recepcao: 'Recepção' },
      falas: [
        { de: 3.4, ate: 5.0, quem: 'davi', texto: 'Central, chegamos ao local!', radio: true },
        { de: 6.6, ate: 8.6, quem: 'ana', texto: 'A maca, rápido!' },
        { de: 9.0, ate: 11.4, quem: 'davi', texto: 'Oi! Somos do SAMU. Fica calmo, a gente vai te ajudar.' },
        { de: 11.6, ate: 12.9, quem: 'ana', texto: 'No três: um, dois... três!' },
        { de: 16.0, ate: 19.0, quem: 'davi', texto: 'Paciente a bordo! Seguindo para o Hospital Municipal Daniel Gonçalves.', radio: true },
        { de: 19.8, ate: 22.2, quem: 'davi', texto: 'Abram caminho, por favor! Emergência!' },
        { de: 22.8, ate: 25.0, quem: 'davi', texto: 'Sinal vermelho... passando com cuidado!' },
        { de: 26.3, ate: 28.3, quem: 'ana', texto: 'Pressão caindo! Vou aumentar o oxigênio.' },
        { de: 28.5, ate: 30.8, quem: 'ana', texto: 'Fica comigo, tá? Já estamos chegando!' },
        { de: 31.0, ate: 33.4, quem: 'davi', texto: 'Central, chegamos ao Hospital Municipal Daniel Gonçalves!', radio: true },
        { de: 34.8, ate: 37.2, quem: 'medica', texto: 'Rápido, tragam pra cá!' },
        { de: 37.6, ate: 40.0, quem: 'medica', texto: 'O que aconteceu?', por: { cobra: 'Picada de jararaca? Vamos começar agora!', abelha: 'Picada de abelha? Vamos cuidar disso já!' } },
        { de: 40.2, ate: 42.2, quem: 'enfermeiro', texto: 'Sala de emergência liberada!' },
        { de: 43.4, ate: 45.6, quem: 'recepcao', texto: 'Emergência chegando! Abram passagem!' },
        { de: 48.0, ate: 50.8, quem: 'medica', texto: 'Agora é com você: vamos tratar esse paciente!' },
      ],
    },
  };
})();
