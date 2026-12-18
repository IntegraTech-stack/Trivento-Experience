/* Trivento Experience — AGRONOMIA · OS TEXTOS E OS DADOS da fase 1 (DL.Agro.DADOS): talhões, etapas, bichos e produtos.
   Tudo o que é técnico está marcado: CONFERIR COM O PROFESSOR. Os produtos são FICTÍCIOS (nenhum nome comercial, nenhuma dose
   real) e os níveis de ação estão na escala do jogo (poucos bichos por pano, para dar para contar com o dedo). */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {}), Agro = (DL.Agro = DL.Agro || {});

  const ETAPAS = [
    { id: 'amostrar', nome: 'Amostrar', icone: 'ag_pano', faz: 'Sacuda a planta e toque nas pragas do pano.',
      sabia: 'O pano de batida tem 1 metro e é claro de propósito: o inseto escuro aparece na hora. (Embrapa Soja)' },
    { id: 'decidir', nome: 'Decidir', icone: 'ag_medidor', faz: 'Passou do nível de ação? Aplicar ou esperar?',
      sabia: 'Nível de ação é quando o prejuízo da praga começa a custar mais que a aplicação. Abaixo dele, os inimigos naturais dão conta.' },
    { id: 'escolher', nome: 'Escolher', icone: 'ag_produto', faz: 'Qual produto? Pense na praga e nos vizinhos.',
      sabia: 'Inseticida seletivo mata a praga e poupa joaninhas e vespinhas: elas continuam trabalhando de graça.' },
    { id: 'preparar', nome: 'Preparar', icone: 'ag_epi', faz: 'Vista o EPI e meça o produto na zona verde.',
      sabia: 'O boné árabe vai por cima da viseira e as luvas entram por último. Na saída, lave as luvas antes de tirar o resto.' },
    { id: 'aplicar', nome: 'Aplicar', icone: 'ag_bico', faz: 'Cubra o talhão em faixas, de olho no vento.',
      sabia: 'O vento bom para pulverizar fica entre 3 e 10 km/h. Acima disso, a gota fina voa para longe: é a deriva.' },
    { id: 'conferir', nome: 'Conferir', icone: 'ag_lupa', faz: 'Volte à lavoura e confira o resultado.',
      sabia: 'Embalagem vazia passa pela tríplice lavagem, é furada no fundo e volta para a revenda. Ela vira embalagem de novo.' },
  ];

  // os bichos (o Bestiário do Agrônomo): praga = conta no pano; amigo = não conta
  const BICHOS = {
    lagarta_soja: { nome: 'Lagarta-da-soja', ciencia: 'Anticarsia gemmatalis', praga: true, ficha: 'Verde de listras claras. Come as folhas e se debate quando é tocada.' },
    lagarta_cartucho: { nome: 'Lagarta-do-cartucho', ciencia: 'Spodoptera frugiperda', praga: true, ficha: 'Tem um Y de cabeça para baixo na testa e mora no cartucho do milho.' },
    percevejo_marrom: { nome: 'Percevejo-marrom', ciencia: 'Euschistus heros', praga: true, ficha: 'Escudo com dois espinhos. Suga o grão ainda verde dentro da vagem.' },
    percevejo_bv: { nome: 'Percevejo-barriga-verde', ciencia: 'Dichelops melacanthus', praga: true, ficha: 'Costas marrons, barriga verde. Ataca o milho bem novinho.' },
    mosca_branca: { nome: 'Mosca-branca', ciencia: 'Bemisia tabaci', praga: true, ficha: 'Minúscula, vive embaixo da folha, suga a seiva e transmite vírus.' },
    joaninha: { nome: 'Joaninha', ciencia: 'Cycloneda sanguinea', praga: false, ficha: 'Vermelha lisa, sem pintas. Come dezenas de pulgões e ovinhos por dia.' },
    vespinha: { nome: 'Vespinha', ciencia: 'Trichogramma pretiosum', praga: false, ficha: 'Menor que 1 mm. Põe o ovo dela dentro do ovo da lagarta.' },
    abelha: { nome: 'Abelha', ciencia: 'Apis mellifera', praga: false, ficha: 'Poliniza a lavoura e o mato em volta. Trabalha menos no fim da tarde.' },
  };

  // os produtos: FICTÍCIOS. modo = categoria genérica; poupa = inimigos naturais; abelha: 'sim' | 'tarde' | 'nao'; carencia em dias
  const PRODUTOS = {
    bio: { nome: 'Lagartex Bio', modo: 'Biológico (bactéria)', alvo: ['lagarta_soja', 'lagarta_cartucho'], poupa: true, abelha: 'sim', carencia: 1, faixa: 'verde', cor: '#55b552' },
    fisio: { nome: 'Mudafim', modo: 'Regulador de crescimento', alvo: ['lagarta_soja', 'lagarta_cartucho'], poupa: true, abelha: 'sim', carencia: 14, faixa: 'azul', cor: '#3d7fd6' },
    suga: { nome: 'Sugadeiro S', modo: 'Sistêmico seletivo', alvo: ['percevejo_marrom', 'percevejo_bv', 'mosca_branca'], poupa: true, abelha: 'tarde', carencia: 21, faixa: 'amarela', cor: '#f6c443' },
    oleo: { nome: 'Óleo Fininho', modo: 'Contato (óleo)', alvo: ['mosca_branca'], poupa: true, abelha: 'sim', carencia: 3, faixa: 'verde', cor: '#55b552' },
    tudo: { nome: 'Varre-Tudo 500', modo: 'Amplo espectro', alvo: ['lagarta_soja', 'lagarta_cartucho', 'percevejo_marrom', 'percevejo_bv', 'mosca_branca'], poupa: false, abelha: 'nao', carencia: 30, faixa: 'vermelha', cor: '#e04a3f' },
  };

  // os talhões, do mais fácil ao mais difícil. nivel: pragas por amostra (escala do jogo). vento em km/h
  const TALHOES = {
    soja: {
      nome: 'Soja', praga: 'Lagarta-da-soja', estadio: 'Florescendo (R2)', dif: 1, colheita: 45,
      pragas: ['lagarta_soja', 'percevejo_marrom'], amigos: ['joaninha', 'vespinha'], nivel: { lagarta_soja: 6, percevejo_marrom: 2 },
      vento: [3, 6], rajada: 0, perto: { colmeia: false, rio: false, vizinho: false }, produtos: ['bio', 'tudo', 'suga'], certo: 'bio',
      dica: 'Vento calmo. Ninguém por perto.',
    },
    milho: {
      nome: 'Milho', praga: 'Lagarta-do-cartucho', estadio: 'Vegetativo (V6)', dif: 2, colheita: 70,
      pragas: ['lagarta_cartucho', 'percevejo_bv'], amigos: ['joaninha', 'vespinha'], nivel: { lagarta_cartucho: 4, percevejo_bv: 2 },
      vento: [4, 8], rajada: 5, perto: { colmeia: false, rio: true, vizinho: false }, produtos: ['fisio', 'tudo', 'suga'], certo: 'fisio',
      dica: 'Vento médio. Um rio na divisa.',
    },
    caupi: {
      nome: 'Feijão-caupi', praga: 'Mosca-branca', estadio: 'Enchendo as vagens', dif: 3, colheita: 25,
      pragas: ['mosca_branca', 'percevejo_marrom'], amigos: ['joaninha', 'vespinha', 'abelha'], nivel: { mosca_branca: 8, percevejo_marrom: 2 },
      vento: [4, 8], rajada: 8, perto: { colmeia: true, rio: true, vizinho: true }, produtos: ['oleo', 'suga', 'tudo'], certo: 'oleo',
      dica: 'Rajadas. Colmeia, rio e o vizinho do lado.',
    },
  };

  Agro.DADOS = {
    TITULO: 'Lavoura sem pragas · Agronomia',
    PERGUNTA: ['Qual talhão hoje?', 'Qual talhão você vai cuidar hoje?'],
    ETAPAS, BICHOS, PRODUTOS, TALHOES, ORDEM: ['soja', 'milho', 'caupi'],
    AVISO: 'Produtos fictícios. Números didáticos: confira sempre a bula e o agrônomo responsável.',
  };
})();
