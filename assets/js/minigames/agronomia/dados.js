/* Trivento Experience — AGRONOMIA · OS TEXTOS E OS DADOS da fase 1 (DL.Agro.DADOS): plantações, bichos (o Bestiário) e produtos.
   Tudo o que é técnico está marcado: CONFERIR COM O PROFESSOR. Os produtos são FICTÍCIOS (nenhum nome comercial, nenhuma dose
   real). */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {}), Agro = (DL.Agro = DL.Agro || {});

  // as plantações, do mais fácil ao mais difícil (o cartão da escolha mostra o nome, a praga principal, a dificuldade e a dica)
  const TALHOES = {
    soja: { nome: 'Soja', praga: 'Lagarta-da-soja', dif: 1, dica: 'Lavoura aberta, poucas pedras.' },
    milho: { nome: 'Milho', praga: 'Lagarta-do-cartucho', dif: 2, dica: 'Mais faixas, abelhas na borda.' },
    caupi: { nome: 'Feijão-caupi', praga: 'Mosca-branca', dif: 3, dica: 'Rótulos parecidos e muita abelha.' },
  };

  /* ================ O BESTIÁRIO E AS PLANTAÇÕES. Os nomes dos bichos são os da arte (arte-insetos.js). CONFERIR COM O PROFESSOR:
     qual praga é a principal de cada plantação, as outras pragas e os amigos que aparecem em cada uma. */
  const BESTIARIO = {
    lagarta_soja: { nome: 'Lagarta-da-soja', ciencia: 'Anticarsia gemmatalis', ficha: 'Come as folhas até sobrar só o talo.', vel: 7 },
    lagarta_cartucho: { nome: 'Lagarta-do-cartucho', ciencia: 'Spodoptera frugiperda', ficha: 'Mora no cartucho do milho e tem um Y na testa.', vel: 7 },
    percevejo: { nome: 'Percevejo-marrom', ciencia: 'Euschistus heros', ficha: 'Suga o grão ainda verde dentro da vagem.', vel: 11 },
    mosca_branca: { nome: 'Mosca-branca', ciencia: 'Bemisia tabaci', ficha: 'Minúscula, suga a seiva e espalha vírus.', vel: 16 },
    cigarrinha: { nome: 'Cigarrinha-do-milho', ciencia: 'Dalbulus maidis', ficha: 'Pula longe e passa a doença do enfezamento.', vel: 9 },
    vaquinha: { nome: 'Vaquinha', ciencia: 'Diabrotica speciosa', ficha: 'Fura as folhas e a larva come a raiz.', vel: 12 },
    pulgao: { nome: 'Pulgão-preto', ciencia: 'Aphis craccivora', ficha: 'Vive em turma no broto e suga a seiva.', vel: 4 },
    joaninha: { nome: 'Joaninha', ciencia: 'Cycloneda sanguinea', ficha: 'Come dezenas de pulgões por dia.', vel: 12, fala: ['Ei! Eu como pulgão!', 'Sou do bem, viu?', 'Que falta de respeito!'] },
    vespinha: { nome: 'Vespinha', ciencia: 'Trichogramma pretiosum', ficha: 'Põe o ovo dela dentro do ovo da lagarta.', vel: 18, fala: ['Sou aliada!', 'Eu caço lagarta!', 'Ô, pera aí!'] },
    abelha: { nome: 'Abelha', ciencia: 'Apis mellifera', ficha: 'Poliniza a lavoura e o mato em volta.', vel: 16, fala: ['Bzz! Eu polinizo!', 'Tô trabalhando!', 'Bzz?! Grosseria!'] },
    crisopa: { nome: 'Crisopa', ciencia: 'Chrysoperla externa', ficha: 'A larva dela devora pulgão e mosca-branca.', vel: 10, fala: ['Olha o respeito!', 'Eu sou amiga!', 'Que isso?!'] },
  };
  const CULTURAS = {
    soja: { principal: 'lagarta_soja', outras: ['percevejo', 'vaquinha'], amigos: ['joaninha', 'vespinha', 'abelha', 'crisopa'],
      sabia1: 'Uma joaninha come até 50 pulgões por dia: matar a amiga sai caro.' },
    milho: { principal: 'lagarta_cartucho', outras: ['cigarrinha', 'pulgao'], amigos: ['joaninha', 'crisopa', 'vespinha', 'abelha'],
      sabia1: 'A vespinha Trichogramma é criada em laboratório e solta no milho para caçar a lagarta.' },
    caupi: { principal: 'mosca_branca', outras: ['pulgao', 'vaquinha'], amigos: ['abelha', 'joaninha', 'crisopa', 'vespinha'],
      sabia1: 'A mosca-branca é tão pequena que se esconde embaixo da folha: o agrônomo vira a folha para contar.' },
  };

  /* A ETAPA 2: os 3 produtos FICTÍCIOS de cada plantação (só um é o certo). Os ícones do cartão mostram a praga-alvo, a
     plantação para a qual o produto é registrado e se ele poupa as abelhas. calda = a cor da mistura no tanque.
     CONFERIR COM O PROFESSOR: as curiosidades (sabia2). */
  const P2 = (nome, emb, faixa, calda, alvo, cultura, abelha, certo) => ({ nome, emb, faixa, calda, alvo, cultura, abelha, certo: !!certo });
  CULTURAS.soja.produtos = [
    P2('Lagartex Bio', 'galao', '#55b552', '#b4d86a', 'lagarta_soja', 'soja', true, 1),
    P2('Percevex 200', 'frasco', '#f6c443', '#e8d070', 'percevejo', 'soja', true),
    P2('Varre-Tudo 500', 'bombona', '#e04a3f', '#e8a070', 'lagarta_soja', 'soja', false),
  ];
  CULTURAS.milho.produtos = [
    P2('Cartuchex', 'frasco', '#3d7fd6', '#8cc0ec', 'lagarta_cartucho', 'milho', true, 1),
    P2('Pula-Pula Stop', 'galao', '#e0a41c', '#e8cc70', 'cigarrinha', 'milho', true),
    P2('Varre-Tudo 500', 'bombona', '#e04a3f', '#e8a070', 'lagarta_cartucho', 'milho', false),
  ];
  CULTURAS.caupi.produtos = [
    P2('Óleo Fininho', 'frasco', '#55b552', '#e6e094', 'mosca_branca', 'caupi', true, 1),
    P2('Mosquex Milho', 'galao', '#3d7fd6', '#9cc8e8', 'mosca_branca', 'milho', true),
    P2('Varre-Tudo 500', 'bombona', '#e04a3f', '#e8a070', 'mosca_branca', 'caupi', false),
  ];
  CULTURAS.soja.sabia2 = 'Os rastros do trator na lavoura têm nome: linhas de tráfego. Elas guiam cada passada.';
  CULTURAS.milho.sabia2 = 'Vento forte leva a gota para longe do alvo: é a deriva. Por isso se pulveriza com vento fraco.';
  CULTURAS.caupi.sabia2 = 'Aplicar no fim da tarde protege as abelhas: é a hora em que elas voltam para a colmeia.';
  // a reação engraçada de cada erro de produto (quem aparece em cima do cartão e o que fala) e o motivo em uma linha
  const ERRO_PRODUTO = {
    praga: { falas: ['Hihi! Nem fez cosquinha!', 'Esse aí não me pega!', 'Cócegas! Hihi!'], motivo: (p, pr) => 'Esse é para ' + BESTIARIO[p.alvo].nome.toLowerCase() + '. A ' + BESTIARIO[pr].nome.toLowerCase() + ' nem ligou!' },
    planta: { falas: ['Ei! Eu não sou milho!', 'Esse rótulo não é meu!', 'Leu o rótulo?'], motivo: (p) => 'Esse é registrado para ' + (p.cultura === 'caupi' ? 'feijão-caupi' : p.cultura) + ', não para esta lavoura.' },
    abelha: { falas: ['Bzz?! E as abelhas?!', 'Bzz! Eu também morro!', 'Bzzz! Que perigo!'], motivo: () => 'Mata a praga... e as abelhas junto. Tem opção melhor!' },
  };

  Agro.DADOS = {
    BESTIARIO, CULTURAS, ERRO_PRODUTO,
    TITULO: 'Lavoura sem pragas · Agronomia',
    PERGUNTA: ['Qual talhão hoje?', 'Qual talhão você vai cuidar hoje?'],
    TALHOES, ORDEM: ['soja', 'milho', 'caupi'],
    AVISO: 'Produtos fictícios. Números didáticos: confira sempre a bula e o agrônomo responsável.',
  };
})();
