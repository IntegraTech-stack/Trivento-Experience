/* Trivento Experience — a EQUIPE: os funcionários que mostram CREDENCIAL ao serem inspecionados (ui/credencial.js).

   Cada item liga uma pessoa de verdade a um NPC do jogo:
     mapa  o id do mapa onde o NPC está (ex.: 'faculdade'), ou uma lista, se ele aparece em mais de um
     npc   o número dele (faculdade-alunos.js: a tabela FUNCIONARIOS; o diretor é o 93)
     foto  o retrato JÁ em pixel art, 96 × 96 px (paleta da própria foto, pontilhado leve), em assets/img/equipe/;
           o crachá desenha ele pixel a pixel, sem suavizar (veja como foi feito em ui/credencial.js)
   Quem não está na lista continua como antes (E = conversar), sem a opção de ver credencial.
   unidade: aparece no crachá só se estiver preenchida. Para pôr mais alguém, é só copiar o item. */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});

  const EQUIPE = [
    { id: 'orlando-gama', nome: 'Orlando Gama', cargo: 'Diretor', unidade: '', foto: 'assets/img/equipe/orlando-gama.png', mapa: ['faculdade-coordenacao', 'faculdade'], npc: 93 }, // (dentro da coordenação e no corredor, entrando e saindo pela porta laranja)
    { id: 'fernanda-teixeira', nome: 'Fernanda Teixeira', cargo: 'Coordenadora', unidade: '', foto: 'assets/img/equipe/fernanda-teixeira.png', mapa: 'faculdade-coordenacao', npc: 96 }, // (na coordenação, ao lado do diretor)
    { id: 'thamires', nome: 'Thamires', cargo: 'Atendimento · Experiência do Aluno', unidade: '', foto: 'assets/img/equipe/thamires.png', mapa: 'faculdade', npc: 90 }, // (sentada na mesa redonda branca, perto da parede laranja; a loira)
    { id: 'alexandre', nome: 'Alexandre', cargo: 'TI', unidade: '', foto: 'assets/img/equipe/alexandre.png', mapa: 'faculdade', npc: 91 }, // (na mesma mesa, de frente para ela; o de cabelo preto cacheado)
  ];

  // a cor da etiqueta de cada cargo (quem não estiver aqui usa o rosa da Trivento)
  const CORES_CARGO = {
    diretor: '#c8901c',
    diretora: '#c8901c',
    coordenador: '#1f7f96',
    coordenadora: '#1f7f96',
    professor: '#2f8a4f',
    professora: '#2f8a4f',
    'funcionário': '#5d6573',
    'funcionária': '#5d6573',
    atendimento: '#fe0178',
    ti: '#2f6fd6',
  };
  // (cargo com área: "Atendimento · Experiência do Aluno" usa a cor da primeira parte)
  const corDoCargo = (cargo) => { const c = String(cargo || '').toLowerCase(); return CORES_CARGO[c] || CORES_CARGO[c.split('·')[0].trim()] || '#fe0178'; };
  const noMapa = (p, mapa) => (Array.isArray(p.mapa) ? p.mapa.includes(mapa) : p.mapa === mapa);
  const doNpc = (mapa, npc) => EQUIPE.find((p) => noMapa(p, mapa) && String(p.npc) === String(npc)) || null;

  DL.Equipe = { lista: EQUIPE, doNpc, corDoCargo };
})();
