/* Trivento Experience — minigame de MEDICINA VETERINÁRIA · CASOS CLÍNICOS E TEXTOS.

   ╔══════════════════════════════════════════════════════════════════════════════════════════════╗
   ║  ARQUIVO PARA O PROFESSOR REVISAR. Aqui ficam só dados e textos: nada de regra de pontuação.  ║
   ║  Pode trocar valores, nomes e frases à vontade. Cuidados:                                     ║
   ║   • mantenha as aspas, vírgulas e chaves como estão (é JavaScript);                           ║
   ║   • desgaste dental (mm) sempre em passos de 0,5 (a grosa tira 0,5 mm por passada);           ║
   ║   • coordenadas (x, y) são posições na tela do jogo (800 × 500): mude só se for redesenhar.   ║
   ║  Depois de editar, rode:  node tests/vet.test.cjs   (confere se os dados continuam válidos).  ║
   ╚══════════════════════════════════════════════════════════════════════════════════════════════╝

   O conteúdo é EDUCATIVO e simplificado para um jogo de poucos minutos: não é protocolo clínico.
   Lógica e pontuação: vet-logica.js · telas: vet.js, vet-pequenos.js, vet-grandes.js. */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});

  /* ================================================================ instrumentos e itens */
  // id → nome que aparece na barra de ferramentas e dica curta. Os ids são usados nos casos abaixo.
  const INSTRUMENTOS = {
    tricotomo: { nome: 'Tricótomo', icone: '✂︎', dica: 'Máquina de tosa para remover os pelos da área cirúrgica.' },
    antisseptico: { nome: 'Antisséptico', icone: '🧴', dica: 'Clorexidina degermante e depois alcoólica, do centro para a periferia.' },
    bisturi: { nome: 'Bisturi', icone: '🔪', dica: 'Lâmina nº 24 para a incisão de pele.' },
    compressa: { nome: 'Compressa', icone: '▢', dica: 'Gaze estéril: seca e comprime sangramentos pequenos (capilares).' },
    hemostatica: { nome: 'Pinça hemostática', icone: '⚲', dica: 'Pinça Kelly: pinça vasos que sangram.' },
    anatomica: { nome: 'Pinça anatômica', icone: '⋀', dica: 'Segura e alinha os tecidos sem esmagar.' },
    clamp: { nome: 'Clamp intestinal', icone: '⊐', dica: 'Pinça Doyen: oclui a alça intestinal sem lesar a parede.' },
    portaAgulha: { nome: 'Porta-agulha', icone: '🪡', dica: 'Segura a agulha com o fio para suturar e fazer ligaduras.' },
    tesoura: { nome: 'Tesoura', icone: '✄', dica: 'Tesoura de fio: corta o fio depois dos nós.' },
    seringa: { nome: 'Seringa com soro', icone: '💧', dica: 'Soro fisiológico morno para lavar e testar vazamento.' },
    // odontologia equina
    especulo: { nome: 'Espéculo', icone: '⊓', dica: 'Abridor de boca: mantém a boca aberta com segurança.' },
    raspador: { nome: 'Raspador', icone: '⌐', dica: 'Remove o tártaro com movimentos curtos, longe da gengiva.' },
    escova: { nome: 'Escova rotativa', icone: '◎', dica: 'Remove o tártaro mais rápido; exige mão leve.' },
    grosa: { nome: 'Grosa', icone: '▤', dica: 'Lima dental: cada passada calma tira 0,5 mm.' },
    clorexidina: { nome: 'Clorexidina 0,12%', icone: '🧪', dica: 'Solução antisséptica para lavar feridas da boca.' },
    pomada: { nome: 'Gel cicatrizante', icone: '🩹', dica: 'Protege a ferida e ajuda a cicatrização.' },
    cureta: { nome: 'Cureta', icone: '⌒', dica: 'Remove o tecido cariado e restos de alimento.' },
    restaurador: { nome: 'Material restaurador', icone: '⬢', dica: 'Preenche e sela a cavidade limpa.' },
    antibiotico: { nome: 'Antibiótico injetável', icone: '💉', dica: 'Uso sistêmico: só com indicação do veterinário.' },
  };

  /* ================================================================ MODO 1 · PEQUENOS ANIMAIS */
  const PEQUENOS = {
    titulo: 'Pequenos Animais',
    subtitulo: 'Cirurgia de tecidos moles',
    descricao: 'Prepare o paciente, faça a incisão, controle o sangramento, repare a lesão e feche em camadas.',
    tempoMax: 360,       // segundos: depois disso a cirurgia é interrompida
    tempoBom: 150,       // até aqui o bônus de tempo é cheio
    instrucoes: [
      'As 5 etapas abrem uma de cada vez: termine uma para liberar a próxima.',
      'Escolha o instrumento na barra de baixo (ou pelas teclas numéricas) e clique no campo cirúrgico.',
      'Sangramento derruba a estabilidade do paciente. Compressa para sangramento pequeno, pinça hemostática para vaso. Com estabilidade zero, a cirurgia falha.',
      'Depois da antissepsia, não toque fora da janela do campo estéril: isso conta como contaminação.',
      'O tempo conta: quanto mais rápido (e certo), maior o bônus.',
    ],
    // sinais vitais da etapa 1. "alterado: true" = o jogador deve marcar como fora da referência.
    pacientes: {
      cao: {
        nome: 'Thor', especie: 'Cão', raca: 'SRD', idade: '6 anos', peso: '18 kg',
        queixa: 'Atropelado há 2 horas. Ultrassom: líquido livre no abdome (suspeita de sangramento do baço).',
        procedimento: 'Laparotomia exploratória com ligadura de vaso sangrante (ramo da artéria esplênica).',
        pelo: '#b07a45', peloEscuro: '#8c5d31', pele: '#f0c9b0',
        sinais: [
          { id: 'fc', nome: 'Frequência cardíaca', valor: '168 bpm', referencia: '60–160 bpm', alterado: true,
            nota: 'Taquicardia: o coração acelera para compensar a perda de sangue.' },
          { id: 'fr', nome: 'Frequência respiratória', valor: '28 mpm', referencia: '10–30 mpm', alterado: false },
          { id: 'temp', nome: 'Temperatura', valor: '38,4 °C', referencia: '37,5–39,2 °C', alterado: false },
          { id: 'tpc', nome: 'Tempo de preenchimento capilar', valor: '3 s', referencia: 'até 2 s', alterado: true,
            nota: 'TPC lento e mucosas pálidas: sinal de choque por hemorragia.' },
          { id: 'spo2', nome: 'Oximetria (SpO₂)', valor: '96%', referencia: '≥ 95%', alterado: false },
        ],
        // reparo: sequência de ações no campo aberto (ferramenta + ponto). Ordem obrigatória.
        reparo: {
          titulo: 'Ligadura do vaso sangrante',
          explicacao: 'Um ramo da artéria esplênica está sangrando. Ache o ponto, pince dos dois lados, ligue o vaso e corte entre as ligaduras.',
          sangramentoInicial: { tipo: 'vaso', intensidade: 3, x: 452, y: 236 },
          acoes: [
            { id: 'localizar', texto: 'Seque com a compressa para localizar o ponto que sangra', ferramenta: 'compressa', x: 452, y: 236, r: 34 },
            { id: 'pinca1', texto: 'Pince o vaso ANTES do ponto de sangramento (lado do baço)', ferramenta: 'hemostatica', x: 420, y: 226, r: 18, estanca: 0.5 },
            { id: 'pinca2', texto: 'Pince o vaso DEPOIS do ponto de sangramento', ferramenta: 'hemostatica', x: 486, y: 246, r: 18, estanca: 1 },
            { id: 'ligadura', texto: 'Faça a ligadura com o porta-agulha e o fio, entre as pinças', ferramenta: 'portaAgulha', x: 452, y: 236, r: 18 },
            { id: 'secao', texto: 'Corte o fio da ligadura com a tesoura e retire as pinças', ferramenta: 'tesoura', x: 452, y: 236, r: 22 },
          ],
        },
      },
      gato: {
        nome: 'Mel', especie: 'Gato', raca: 'SRD', idade: '3 anos', peso: '4,2 kg',
        queixa: 'Engoliu um anzol há 2 dias. Raio-X: corpo estranho já retirado por endoscopia, mas há perfuração na alça intestinal.',
        procedimento: 'Laparotomia com enterorrafia (sutura da perfuração na alça intestinal).',
        pelo: '#d9822b', peloEscuro: '#a85f1c', pele: '#f3cdb9',
        sinais: [
          { id: 'fc', nome: 'Frequência cardíaca', valor: '190 bpm', referencia: '140–220 bpm', alterado: false },
          { id: 'fr', nome: 'Frequência respiratória', valor: '32 mpm', referencia: '20–40 mpm', alterado: false },
          { id: 'temp', nome: 'Temperatura', valor: '39,9 °C', referencia: '37,8–39,2 °C', alterado: true,
            nota: 'Febre: sinal de inflamação/infecção pela perfuração.' },
          { id: 'tpc', nome: 'Tempo de preenchimento capilar', valor: '2 s', referencia: 'até 2 s', alterado: false },
          { id: 'spo2', nome: 'Oximetria (SpO₂)', valor: '97%', referencia: '≥ 95%', alterado: false },
        ],
        reparo: {
          titulo: 'Sutura da alça intestinal',
          explicacao: 'Há uma perfuração na alça. Isole a alça, feche a passagem com os clamps, alinhe as bordas, suture e teste se vaza.',
          sangramentoInicial: { tipo: 'capilar', intensidade: 1, x: 400, y: 250 },
          acoes: [
            { id: 'isolar', texto: 'Isole a alça com a compressa úmida (evita contaminar o abdome)', ferramenta: 'compressa', x: 400, y: 250, r: 40, estanca: 1 },
            { id: 'clamp1', texto: 'Coloque um clamp na alça, à esquerda da perfuração', ferramenta: 'clamp', x: 340, y: 250, r: 20 },
            { id: 'clamp2', texto: 'Coloque o outro clamp, à direita da perfuração', ferramenta: 'clamp', x: 460, y: 250, r: 20 },
            { id: 'alinhar', texto: 'Alinhe as bordas da perfuração com a pinça anatômica', ferramenta: 'anatomica', x: 400, y: 250, r: 18 },
            { id: 'ponto1', texto: 'Sutura: 1º ponto na borda de cima', ferramenta: 'portaAgulha', x: 400, y: 240, r: 10 },
            { id: 'ponto2', texto: 'Sutura: 2º ponto no meio', ferramenta: 'portaAgulha', x: 400, y: 250, r: 10 },
            { id: 'ponto3', texto: 'Sutura: 3º ponto na borda de baixo', ferramenta: 'portaAgulha', x: 400, y: 260, r: 10 },
            { id: 'teste', texto: 'Retire os clamps e teste o vazamento com soro na seringa', ferramenta: 'seringa', x: 400, y: 250, r: 30 },
          ],
        },
      },
    },
    // etapa 1: área a tricotomizar (retângulo) e o centro, onde a antissepsia deve começar
    areaCirurgica: { x: 290, y: 130, w: 220, h: 240 },
    // etapa 2: linha da incisão (linha média ventral)
    incisao: { x1: 400, y1: 165, x2: 400, y2: 335, tolerancia: 9 },
    // etapa 4: pontos de sutura ao longo da incisão
    pontosSutura: 6,
    suturas: {
      interrompida: { nome: 'Simples interrompida', texto: 'Cada ponto tem o seu nó: se um soltar, os outros seguram. Mais lenta.' },
      continua: { nome: 'Contínua simples', texto: 'Um fio só, de uma ponta à outra: rápida e uniforme, mas depende dos nós das pontas.' },
    },
    camadas: [   // na ordem correta de fechamento
      { id: 'musculo', nome: 'Músculo (parede abdominal)', fio: 'Fio absorvível 2-0', cor: '#7a4fa3' },
      { id: 'subcutaneo', nome: 'Tecido subcutâneo', fio: 'Fio absorvível 3-0', cor: '#3c7fb5' },
      { id: 'pele', nome: 'Pele', fio: 'Náilon 3-0 (não absorvível)', cor: '#1f2a33' },
    ],
    // etapa 5: nós e corte do fio da pele
    nos: { min: 3, max: 4, texto: 'Na pele com náilon: 3 a 4 seminós (laçadas) para o nó não desatar.' },
    corteFio: { min: 3, max: 6, texto: 'Deixe 3 a 6 mm de fio: curto demais desata, longo demais incomoda e o animal puxa.' },
  };

  /* ================================================================ MODO 2 · GRANDES ANIMAIS */
  // Numeração dos dentes: sistema Triadan modificado.
  //   1xx = arcada superior direita · 2xx = superior esquerda · 3xx = inferior esquerda · 4xx = inferior direita
  //   01–03 incisivos · 04 canino · 06–11 pré-molares e molares (dentes da bochecha).
  // achados.tipo: 'ponta' (ponta excessiva de esmalte) · 'gancho' · 'carie' · 'tartaro' · 'ferida' (ferida na bochecha)
  //   desgaste: mm que devem ser limados (só para ponta e gancho; sempre em passos de 0,5).
  //   tratamento: ids de itens, na ordem (só para ferida e cárie).
  const GRANDES = {
    titulo: 'Grandes Animais',
    subtitulo: 'Odontologia equina',
    descricao: 'Examine a boca com o espéculo, limpe o tártaro, lime pontas e ganchos e trate as lesões.',
    tempoMax: 300,
    tempoBom: 130,
    instrucoes: [
      'As 5 etapas abrem uma de cada vez: termine uma para liberar a próxima.',
      'Escolha o instrumento na barra de baixo (ou pelas teclas numéricas) e clique na boca do cavalo.',
      'Calma! Movimentos rápidos, força excessiva ou encostar na gengiva agitam o cavalo e tiram pontos.',
      'Lime exatamente o que a ficha indica: cada passada calma da grosa tira 0,5 mm; passada rápida tira 1 mm.',
      'O tempo conta: quanto mais rápido (e certo), maior o bônus.',
    ],
    tipos: {
      ponta: { nome: 'Ponta excessiva', cor: '#ED721B', texto: 'Borda afiada de esmalte que machuca a bochecha ou a língua.' },
      gancho: { nome: 'Gancho', cor: '#c0392b', texto: 'Projeção na ponta da arcada que trava a mastigação.' },
      carie: { nome: 'Cárie', cor: '#4a3426', texto: 'Cavidade escura na superfície do dente.' },
      tartaro: { nome: 'Tártaro', cor: '#b8963b', texto: 'Placa amarelada endurecida, comum nos caninos.' },
      ferida: { nome: 'Ferida na bochecha', cor: '#d64561', texto: 'Úlcera na mucosa causada por ponta de esmalte.' },
    },
    cavalos: {
      trovao: {
        nome: 'Trovão', sexo: 'Macho castrado', raca: 'Mangalarga Marchador', idade: '9 anos', peso: '450 kg',
        queixa: 'Derruba comida da boca, perdeu peso e balança a cabeça quando colocam o freio.',
        temperamento: 'Inquieto: reage rápido a movimentos bruscos.',
        sensibilidade: 1.2,   // multiplica a agitação (1 = normal)
        pelagem: '#5b3a24', crina: '#24160d',
        achados: [
          { dente: '108', tipo: 'ponta', desgaste: 2 },
          { dente: '208', tipo: 'ponta', desgaste: 1.5 },
          { dente: '106', tipo: 'gancho', desgaste: 3 },
          { dente: '411', tipo: 'gancho', desgaste: 2.5 },
          { dente: 'bochecha-d', tipo: 'ferida', tratamento: ['clorexidina', 'pomada'], perto: '108' },
          { dente: '304', tipo: 'tartaro' },
          { dente: '404', tipo: 'tartaro' },
        ],
      },
      perola: {
        nome: 'Pérola', sexo: 'Fêmea', raca: 'Crioula', idade: '15 anos', peso: '420 kg',
        queixa: 'Mastiga devagar, com a cabeça inclinada, e tem mau hálito.',
        temperamento: 'Calma, mas não gosta de barulho perto da cabeça.',
        sensibilidade: 0.9,
        pelagem: '#c9a46a', crina: '#6b4a2a',
        achados: [
          { dente: '107', tipo: 'ponta', desgaste: 1.5 },
          { dente: '207', tipo: 'ponta', desgaste: 2 },
          { dente: '306', tipo: 'gancho', desgaste: 2.5 },
          { dente: '109', tipo: 'carie', tratamento: ['cureta', 'restaurador'] },
          { dente: 'bochecha-e', tipo: 'ferida', tratamento: ['clorexidina', 'pomada'], perto: '207' },
          { dente: '301', tipo: 'tartaro' },
          { dente: '401', tipo: 'tartaro' },
        ],
      },
    },
    // tolerância da limagem (mm): dentro dela vale a nota cheia daquele dente
    toleranciaDesgaste: 0.5,
    oclusao: {
      adequada: 'Oclusão adequada: as arcadas deslizam sem travar na excursão lateral.',
      interferencia: 'Oclusão com interferência: ainda há ponta ou gancho travando o movimento lateral.',
    },
  };

  DL.VetCasos = { INSTRUMENTOS, PEQUENOS, GRANDES };
})();
