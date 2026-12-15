/* Trivento Experience — BIOMEDICINA · DADOS do minigame "EMERGÊNCIA!" (os textos e os cenários).

   Para criar uma variação (queimadura, engasgo, desmaio...), copie um cenário desta lista e troque os textos.
   O passo a passo está em docs/biomedicina-como-criar-variacoes.md.

   Um cenário:
     id, nome (botão do menu), icone (ícone 12×12 de arte.js), titulo, cor, ativo (false = "Em breve")
     abertura   { tipo: 'cobra' | 'abelha' | 'roxo' | 'simples', falas: [{ ate: segundos, texto }] }
                ('simples' serve para qualquer cenário novo: o ícone grande + as falas, sem arte própria)
     ambulancia true = depois da abertura, o filme da ambulância até o "Hospital Municipal Daniel Gonçalves"
     sala       a SALA JOGÁVEL (sala.js): { tipo: 'hospital' | 'enfermaria', titulo, tituloCurto (versões menores do
                título, se não couber), lugar ('Emergência'), quem (o paciente, na faixa do topo), boasVindas, agradece,
                estabiliza, rotuloSaude, machucado: 'tornozelo' | 'braco' | 'roxo', estacoes: [...] }
       cada estação: { onde: 'maca' | 'bancada' | 'armario' | 'monitor' | 'quadro', tipo, nome, icone,
                       ir (missão para andar até lá, até 6 palavras), missao (lá dentro, até 6 palavras),
                       fala (a enfermeira, até 12 palavras), dica (quando o jogador fica parado), tecnico }
       tipos:
         maca     arrastar: o que AJUDA vai no paciente, MITO vai na lixeira: itens: [{ nome, icone, certo, feedback, erro }]
         frascos  tocar no frasco certo: frascos: [{ nome, cor, figura (desenho de pixel.js) ou icone, certo, erro }]
         fase     uma fase pronta de emergencia.js: fase: { tipo: 'exame' | 'cartoes' | 'capilares' | 'linhaTempo', ... }
         antidoto (rodada 3) o LABORATÓRIO DO ANTÍDOTO no lugar 'lab': { veneno: 'jararaca' | 'abelha' } (dados-antidoto.js)
         aplicar  (rodada 3) aplicar o antídoto feito no LAB, na maca: { veneno }
           cartoes    tocar nas CERTAS: { cena, titulo, instrucao, cartoes: [{ nome, icone, certo, feedback }], tecnico }
           exame      arrastar o tubo até o analisador: { titulo, instrucao, rotulos, tecnico }
           capilares  tocar nos capilares que estouraram: { titulo, instrucao, quantos, tecnico }
           linhaTempo arrastar as etiquetas na ordem: { titulo, instrucao, etiquetas: [{ nome, cor }], tecnico }
     tecnico    o "Cartão técnico" que aparece DEPOIS da ação: { titulo, texto } — no máximo 2 frases
     tempoAlvo  segundos para ganhar a estrela de Velocidade
     aprendeu   os 3 cartões de "O que você aprendeu" no fim
     item       o id da figurinha ganha no fim (DL.BioDados.album)

   Pontos e estrelas: veja D.REGRAS logo abaixo (errar nunca tira pontos).

   TODO texto técnico daqui: CONFERIR COM O PROFESSOR (a lista completa está em docs/biomedicina-conferir.md). */
(function () {
  'use strict';
  const DL = window.DL;
  const D = (DL.BioDados = DL.BioDados || {});

  D.PONTOS = { acerto: 100, frascoErrado: -50, normalNoMicroscopio: -25 }; // (rodada 1; a rodada 2 usa D.REGRAS)

  /* ---------------------------------------------------------------- REGRAS DE PONTOS (rodada 2: valem para os 2 minigames) */
  // Errar NUNCA tira pontos: só quebra o combo e conta como erro (para a estrela "Sem erros").
  D.REGRAS = {
    acerto: 100,          // cada acerto (vezes o combo)
    combo: [1, 2, 3],     // 1º acerto seguido x1, 2º x2, do 3º em diante x3
    bonusRapido: 300,     // terminar dentro do tempo-alvo do cenário
    bonusSemErros: 300,   // terminar sem nenhum erro
    ocioso: 8,            // segundos parado até a dica automática aparecer (e a seta ficar mais forte)
    pioraPorSegundo: 0.012, // quanto a saúde do paciente cai por segundo na sala de emergência (sem game over)
  };
  // 3 estrelas = 3 linhas do resultado: terminou (Acertos) · rápido (Velocidade) · Sem erros
  // Medalha: 3 = ouro, 2 = prata, 1 = bronze.
  // RANK: sobe com a soma das melhores estrelas de todos os cenários e lâminas (máximo 18)
  D.RANKS = [
    { nome: 'Estagiário', estrelas: 0 },
    { nome: 'Técnico', estrelas: 4 },
    { nome: 'Biomédico', estrelas: 9 },
    { nome: 'Doutor(a)', estrelas: 15 },
  ];
  /* ---------------------------------------------------------------- NÍVEIS (rodada 3, Fase 5): valem para os 2 minigames
     tempoPiora  segundos do relógio "piora em" na emergência (zera a cada estação concluída); acabou = COMPLICAÇÃO
     piora       quanto a saúde cai por segundo · complicacao: quanto a saúde cai quando o relógio acaba
     ocioso      segundos parado até a dica automática (null = sem dica automática)
     ajudas      quantas vezes o botão "?" funciona (null = sem limite)
     eventos     [mín, máx] segundos entre eventos na sala (null = sem eventos) · prazoEvento: segundos para resolver
     custoErro   segundos somados ao tempo a cada erro (erro nunca tira pontos)
     mult        multiplicador dos pontos · tempoAlvo: multiplica o tempo-alvo da estrela de Velocidade
     lamina      no microscópio: normais (multiplica as "iscas"), tempo (relógio da lâmina se ela não tiver), foco
                 (largura da faixa nítida: menor = mais difícil)
     raras       ganha as figurinhas LENDÁRIAS · libera: o nível só abre com uma medalha no nível indicado
     Valores finais e o porquê: docs/biomedicina-balanceamento.md */
  D.NIVEIS = [
    { id: 'facil', nome: 'Fácil', cor: '#3fae5a', tempoPiora: 120, piora: 0.006, complicacao: 0.12, ocioso: 6, ajudas: null,
      eventos: null, prazoEvento: 12, custoErro: 0, mult: 1, tempoAlvo: 1.4, lamina: { normais: 0.7, tempo: null, foco: 0.1 }, raras: false },
    { id: 'normal', nome: 'Normal', cor: '#4ea2e3', tempoPiora: 80, piora: 0.012, complicacao: 0.18, ocioso: 9, ajudas: null,
      eventos: [45, 70], prazoEvento: 10, custoErro: 2, mult: 1.5, tempoAlvo: 1, lamina: { normais: 1, tempo: null, foco: 0.07 }, raras: false },
    { id: 'dificil', nome: 'Difícil', cor: '#e0a33a', tempoPiora: 55, piora: 0.018, complicacao: 0.22, ocioso: null, ajudas: 1,
      eventos: [28, 45], prazoEvento: 8, custoErro: 5, mult: 2, tempoAlvo: 0.85, lamina: { normais: 1.4, tempo: 150, foco: 0.05 }, raras: true },
    { id: 'plantao', nome: 'Plantão', cor: '#e04a3f', tempoPiora: 40, piora: 0.024, complicacao: 0.26, ocioso: null, ajudas: 1,
      eventos: [18, 30], prazoEvento: 6, custoErro: 8, mult: 3, tempoAlvo: 0.75, lamina: { normais: 1.8, tempo: 110, foco: 0.04 }, raras: true, libera: 'normal' },
  ];
  // VARIAÇÃO a cada partida: o paciente sorteia um tom de pele e uma cor de cabelo (cutscene e sala iguais)
  D.VARIACOES = {
    pele: ['#f3d2b3', '#efbf94', '#d9a06b', '#b07a4f', '#8a5a3a', '#6a4028'],
    cabelo: ['#2a1c16', '#141018', '#5a3a22', '#8a5a2a', '#c9a24a', '#6b6b74'],
  };
  // EVENTOS da sala (sorteados conforme o nível): aparece um "!" sobre o lugar; tocar resolve (+pontos);
  // se passar o prazo, o paciente piora um pouco (sem game over). CONFERIR COM O PROFESSOR (as falas)
  D.EVENTOS = [
    { id: 'alarme', onde: 'monitor', icone: 'sirene', aviso: 'O monitor apitou! Toque nele.', ok: 'Alarme checado!', perdeu: 'O alarme ficou tocando...', dano: 0.08 },
    { id: 'agitado', onde: 'maca', icone: 'coracao', aviso: 'O paciente quer levantar! Acalme-o.', ok: 'Fique deitado e calmo.', perdeu: 'Ele se mexeu: o veneno espalha.', dano: 0.1 },
    { id: 'pedido', onde: 'armario', icone: 'pasta', aviso: 'Faltou gaze! Pegue no armário.', ok: 'Gaze reposta!', perdeu: 'Ficou sem material...', dano: 0.06 },
  ];

  // CONQUISTAS (o "quando" está em jogo.js, Bio.Jogo.verifica)
  D.CONQUISTAS = [
    { id: 'sem_mitos', nome: 'Sem mitos', icone: 'xis', desc: 'Não caiu em nenhum mito.' },
    { id: 'mao_de_ouro', nome: 'Mão de ouro', icone: 'estrela', desc: 'Terminou um cenário sem erros.' },
    { id: 'olho_de_aguia', nome: 'Olho de águia', icone: 'lupa', desc: 'Terminou uma lâmina sem erros.' },
    { id: 'salvou_3', nome: 'Salvou 3 vidas', icone: 'coracao', desc: 'Concluiu as 3 emergências.' },
    { id: 'combo_x3', nome: 'Em chamas', icone: 'sirene', desc: 'Fez um combo x3.' },
    { id: 'relampago', nome: 'Relâmpago', icone: 'play', desc: 'Terminou dentro do tempo.' },
    { id: 'colecionador', nome: 'Colecionador', icone: 'livro', desc: 'Juntou todas as figurinhas.' },
    { id: 'chave_primeira', nome: 'Chave certa', icone: 'anticorpo', desc: 'Montou todos os anticorpos de primeira.' },
    { id: 'combo_x5', nome: 'Imparável', icone: 'estrela', desc: 'Fez 5 acertos seguidos.' },
    { id: 'sem_complicacao', nome: 'Tudo sob controle', icone: 'coracao', desc: 'Terminou no Difícil sem complicação.' },
    { id: 'plantao_completo', nome: 'Plantão completo', icone: 'sirene', desc: 'Concluiu um desafio no Plantão.' },
  ];


  D.emergencias = [
    /* ================================================================ 1. PICADA DE COBRA */
    {
      id: 'cobra', nome: 'Cobra', icone: 'cobra', titulo: 'Picada de cobra', cor: '#3fae5a', ativo: true,
      cartaz: 'Uma jararaca picou o pescador!',
      abertura: {
        tipo: 'cobra',
        falas: [
          { ate: 3.0, texto: 'Fim de tarde no rio...' },
          { ate: 6.4, texto: 'Pescaria tranquila.' },
          { ate: 8.6, texto: 'Cuidado!' },
          { ate: 11.0, texto: 'AI! Socorro!' },
          { ate: 14.0, texto: 'Reconheça a cobra!' },
        ],
      },
      ambulancia: true,
      sala: {
        tipo: 'hospital', titulo: 'Hospital Municipal Daniel Gonçalves · Emergência', machucado: 'tornozelo', quem: 'Pescador', tituloCurto: ['Hospital Daniel Gonçalves · Emergência', 'Hospital · Emergência', 'Emergência'],
        boasVindas: 'Rápido! Vá até a maca.', agradece: 'Obrigado! Já me sinto melhor.', estabiliza: 'PACIENTE ESTÁVEL!',
        estacoes: [
          {
            onde: 'maca', tipo: 'maca', nome: 'Maca', icone: 'deitar', ir: 'Vá até a maca', missao: 'Arraste: paciente ou lixeira',
            fala: 'O que ajuda vai no paciente. Mito vai pro lixo!', dica: 'Arraste cada ficha até o lugar certo.',
            itens: [
              // CONFERIR COM O PROFESSOR
              { nome: 'Deixar deitado e calmo', icone: 'deitar', certo: true },
              { nome: 'Tirar anel e sapato', icone: 'anel', certo: true, feedback: 'O pé pode inchar!' },
              { nome: 'Cortar a picada', icone: 'faca', certo: false, erro: 'Cortar é MITO! Vai pro lixo.' },
              { nome: 'Chupar o veneno', icone: 'boca', certo: false, erro: 'Chupar é MITO! Vai pro lixo.' },
            ],
            // CONFERIR COM O PROFESSOR
            tecnico: { titulo: 'VOCÊ SABIA?', texto: 'Cortar ou chupar só piora: o veneno entra mais rápido e ainda causa infecção. O certo é manter a pessoa parada e chamar socorro.' },
          },
          {
            onde: 'bancada', tipo: 'fase', nome: 'Bancada', icone: 'lupa', ir: 'Vá até a bancada', missao: 'Leve o tubo à máquina',
            fala: 'Vamos ver se o sangue coagula.', dica: 'Arraste o tubo até a fenda da máquina.',
            fase: {
              tipo: 'exame', titulo: 'Exame de sangue', instrucao: 'Leve o tubo à máquina',
              rotulos: { maquina: 'ANALISADOR', analisando: 'Esperando 1 minuto...', normal: 'Normal', paciente: 'Paciente', coagulou: 'coagulou', naoCoagula: 'NÃO coagula!' },
              // CONFERIR COM O PROFESSOR
              tecnico: { titulo: 'COAGULAÇÃO', texto: "O veneno desta cobra impede o sangue de formar o 'tampão' que fecha os machucados. Por isso a pessoa pode sangrar muito." },
            },
          },
          // rodada 3: não existe "soro pronto": o jogador FAZ o antídoto no LAB (antidoto.js + dados-antidoto.js)
          {
            onde: 'lab', tipo: 'antidoto', veneno: 'jararaca', nome: 'Laboratório', icone: 'anticorpo', ir: 'Vá ao laboratório', missao: 'Faça o antídoto',
            fala: 'Não tem soro pronto. Vamos fazer o antídoto!', dica: 'Toque nas toxinas da lente.', falaIr: 'Agora: o laboratório!',
          },
          {
            onde: 'maca', tipo: 'aplicar', veneno: 'jararaca', nome: 'Maca', icone: 'seringa', ir: 'Volte à maca', missao: 'Aplique o antídoto',
            fala: 'Agora, aplique no paciente!', dica: 'Arraste a seringa até o braço.', falaIr: 'Antídoto pronto! Volte à maca.',
          },
        ],
      },
      tempoAlvo: 240, // segundos (estrela de Velocidade) — rodada 3: mais longo por causa do laboratório
      // O QUE VOCÊ APRENDEU (3 cartões no fim) — resumo dos cartões técnicos. CONFERIR COM O PROFESSOR
      aprendeu: [
        { icone: 'faca', titulo: 'Mito × verdade', texto: 'Cortar ou chupar só piora. O certo é manter a pessoa parada e chamar socorro.' },
        { icone: 'seringa', titulo: 'Coagulação', texto: "O veneno impede o sangue de formar o 'tampão'. A pessoa pode sangrar muito." },
        { icone: 'anticorpo', titulo: 'Anticorpo', texto: 'Proteína em Y que gruda na toxina, como chave na fechadura.' },
      ],
      item: 'soro_antibotropico',
      itens: ['antidoto_cobra', 'soro_antibotropico'], // rodada 3: a figurinha do antídoto feito no LAB
    },

    /* ================================================================ 2. PICADA DE ABELHA */
    {
      id: 'abelha', nome: 'Abelha', icone: 'abelha', titulo: 'Picada de abelha', cor: '#f0b42a', ativo: true,
      cartaz: 'Uma abelha picou no passeio!',
      abertura: {
        tipo: 'abelha',
        falas: [
          { ate: 1.6, texto: 'Um passeio no campo...' },
          { ate: 3.0, texto: 'Ai! Uma abelha!' },
          { ate: 5.6, texto: 'Por dentro da pele:' },
          { ate: 7.0, texto: 'Vamos ajudar!' },
        ],
        // CONFERIR COM O PROFESSOR (rótulos do corte da pele)
        rotulos: { veneno: 'ESTOJO DE VENENO', ferrao: 'FERRÃO COM FARPAS' },
      },
      ambulancia: true,
      sala: {
        tipo: 'hospital', titulo: 'Hospital Municipal Daniel Gonçalves · Emergência', machucado: 'braco', quem: 'Turista', tituloCurto: ['Hospital Daniel Gonçalves · Emergência', 'Hospital · Emergência', 'Emergência'],
        paciente: { hair: '#7a3a1e', hairStyle: 'ponytail', skin: '#c98e66', shirt: '#e86a8a', pants: '#3d7fd6' },
        boasVindas: 'Ela foi picada! Vá até a maca.', agradece: 'Obrigada! Respiro melhor.', estabiliza: 'PACIENTE ESTÁVEL!',
        estacoes: [
          {
            onde: 'maca', tipo: 'maca', nome: 'Maca', icone: 'deitar', ir: 'Vá até a maca', missao: 'Arraste: paciente ou lixeira',
            fala: 'O ferrão ainda está no braço! O que fazer?', dica: 'Arraste cada ficha até o lugar certo.',
            itens: [
              // CONFERIR COM O PROFESSOR
              { nome: 'Raspar o ferrão com um cartão', icone: 'cartaozinho', certo: true },
              { nome: 'Lavar com água e sabão', icone: 'agua', certo: true },
              { nome: 'Apertar o ferrão com os dedos', icone: 'dedos', certo: false, erro: 'Apertar espreme mais veneno! Lixo.' },
              { nome: 'Passar pasta de dente', icone: 'pasta', certo: false, erro: 'Pasta de dente é MITO! Lixo.' },
            ],
            // CONFERIR COM O PROFESSOR
            tecnico: { titulo: 'VOCÊ SABIA?', texto: 'O ferrão tem farpas e fica preso na pele. Raspar é melhor do que apertar.' },
          },
          {
            onde: 'monitor', tipo: 'fase', nome: 'Monitor', icone: 'pulmao', ir: 'Olhe o monitor', missao: 'Toque nos sinais graves',
            fala: 'Ela está inchando! Veja os sinais.', dica: 'Procure o que é perigoso.',
            fase: {
              tipo: 'cartoes', cena: 'corpo', titulo: 'Sinais de alerta', instrucao: 'Toque nos sinais graves',
              cartoes: [
                // CONFERIR COM O PROFESSOR
                { nome: 'Inchaço no rosto', icone: 'rosto', certo: true, feedback: 'Alerta!' },
                { nome: 'Dificuldade para respirar', icone: 'pulmao', certo: true, feedback: 'Alerta!' },
                { nome: 'Manchas pelo corpo', icone: 'manchas', certo: true, feedback: 'Alerta!' },
                { nome: 'Coceira só no local da picada', icone: 'coceira', certo: false, feedback: 'Não é alerta grave!' },
              ],
              errouTexto: 'Não é alerta grave!',
              // CONFERIR COM O PROFESSOR
              tecnico: { titulo: 'ANAFILAXIA', texto: 'Alergia grave se chama anafilaxia e é emergência. Precisa de socorro imediato.' },
            },
          },
          {
            onde: 'armario', tipo: 'frascos', nome: 'Armário', icone: 'seringa', ir: 'Vá até o armário', missao: 'Escolha o remédio certo',
            fala: 'Alergia grave! Qual é o remédio da emergência?', dica: 'É o remédio da emergência.', falaFim: 'Isso! Adrenalina.',
            frascos: [
              // CONFERIR COM O PROFESSOR
              { nome: 'Vitamina', icone: 'vitamina', cor: '#f0832a', certo: false, erro: 'Vitamina não trata alergia grave!' },
              { nome: 'Adrenalina', icone: 'seringa', cor: '#3d7fd6', certo: true },
              { nome: 'Chá', icone: 'cha', cor: '#8a5a3a', certo: false, erro: 'Chá não trata alergia grave!' },
            ],
            // CONFERIR COM O PROFESSOR
            tecnico: { titulo: 'ADRENALINA', texto: 'Adrenalina é o remédio certo na anafilaxia, a alergia grave. Por isso o socorro precisa ser rápido.' },
          },
          // rodada 3: o LABORATÓRIO em MODO EDUCATIVO (o tratamento real é o de cima; ver docs/biomedicina-conferir.md)
          {
            onde: 'lab', tipo: 'antidoto', veneno: 'abelha', nome: 'Laboratório', icone: 'anticorpo', ir: 'Vá ao laboratório', missao: 'Treino: o antídoto',
            fala: 'Modo educativo: como seria um antídoto?', dica: 'Toque nas toxinas da lente.', falaIr: 'Agora um treino no laboratório!',
          },
          {
            onde: 'maca', tipo: 'aplicar', veneno: 'abelha', nome: 'Maca', icone: 'seringa', ir: 'Volte à maca', missao: 'Aplique o antídoto',
            fala: 'Veja os anticorpos agindo no sangue!', dica: 'Arraste a seringa até o braço.', falaIr: 'Pronto! Volte à maca.',
          },
        ],
      },
      tempoAlvo: 270,
      // CONFERIR COM O PROFESSOR
      aprendeu: [
        { icone: 'cartaozinho', titulo: 'Ferrão com farpas', texto: 'O ferrão fica preso na pele. Raspar é melhor do que apertar.' },
        { icone: 'pulmao', titulo: 'Anafilaxia', texto: 'Alergia grave é emergência. Precisa de socorro imediato.' },
        { icone: 'seringa', titulo: 'Adrenalina', texto: 'É o remédio certo na anafilaxia, a alergia grave.' },
      ],
      item: 'adrenalina',
      itens: ['adrenalina', 'antidoto_abelha'],
    },

    /* ================================================================ 3. ROXO (HEMATOMA) — sem ambulância: direto à sala de primeiros socorros */
    {
      id: 'roxo', nome: 'Roxo', icone: 'roxo', titulo: 'Roxo (hematoma)', cor: '#7b4bc4', ativo: true,
      cartaz: 'Bateu o braço na quina!',
      abertura: {
        tipo: 'roxo',
        falas: [
          { ate: 1.4, texto: 'Correndo pela casa...' },
          { ate: 2.6, texto: 'PAFT! O braço na quina!' },
          { ate: 5.8, texto: 'Por dentro da pele:' },
          { ate: 7.0, texto: 'Vai ficar roxo!' },
        ],
        // CONFERIR COM O PROFESSOR (as camadas da pele)
        rotulos: { epiderme: 'EPIDERME', derme: 'DERME', capilar: 'CAPILAR' },
      },
      ambulancia: false,
      sala: {
        tipo: 'enfermaria', titulo: 'Sala de primeiros socorros', machucado: 'roxo', rotuloSaude: 'Bem-estar', saude0: 0.6,
        paciente: { hair: '#2a1c16', hairStyle: 'buzz', shirt: '#f0b42a', pants: '#3d7fd6', skin: '#a8704a' },
        boasVindas: 'Ai, que batida! Vamos ver esse braço.', agradece: 'Valeu! Já está melhorando.', estabiliza: 'TUDO CERTO!',
        estacoes: [
          {
            onde: 'bancada', objeto: 'lupa', tipo: 'fase', nome: 'Lupa', icone: 'lupa', ir: 'Vá até a lupa', missao: 'Ache os capilares estourados',
            fala: 'Com a lupa, vemos por dentro da pele!', dica: 'Toque nos capilares vazando sangue.',
            fase: {
              tipo: 'capilares', titulo: 'Por dentro da pele', instrucao: 'Ache os capilares estourados', quantos: 3,
              // CONFERIR COM O PROFESSOR
              tecnico: { titulo: 'HEMATOMA', texto: 'Na batida, capilares estouram e o sangue vaza embaixo da pele. É isso que forma o roxo.' },
            },
          },
          {
            onde: 'quadro', tipo: 'fase', nome: 'Quadro', icone: 'estrela', ir: 'Vá até o quadro', missao: 'Ponha as cores em ordem',
            fala: 'O roxo muda de cor com os dias!', dica: 'Comece pelo vermelho, do dia 1.',
            fase: {
              tipo: 'linhaTempo', titulo: 'As cores do roxo', instrucao: 'Ponha as cores em ordem',
              etiquetas: [
                // CONFERIR COM O PROFESSOR (a ordem certa é a ordem desta lista)
                { nome: 'vermelho', cor: '#d8433b' },
                { nome: 'roxo', cor: '#7b4bc4' },
                { nome: 'verde', cor: '#5fae4a' },
                { nome: 'amarelo', cor: '#e8c23a' },
              ],
              rotulos: { inicio: 'dia 1', fim: 'dias depois' },
              // CONFERIR COM O PROFESSOR
              tecnico: { titulo: 'POR QUE MUDA DE COR?', texto: "O corpo vai 'reciclando' o sangue parado. Por isso a cor muda com os dias." },
            },
          },
          {
            onde: 'maca', tipo: 'maca', nome: 'Maca', icone: 'gelo', ir: 'Vá até a maca', missao: 'Arraste: paciente ou lixeira',
            fala: 'Agora os cuidados. O que ajuda?', dica: 'Arraste cada ficha até o lugar certo.',
            itens: [
              // CONFERIR COM O PROFESSOR
              { nome: 'Gelo envolto em pano', icone: 'gelo', certo: true },
              { nome: 'Elevar o braço', icone: 'braco', certo: true },
              { nome: 'Esfregar com força', icone: 'esfregar', certo: false, erro: 'Esfregar piora! Vai pro lixo.' },
              { nome: 'Furar a bolha de sangue', icone: 'agulha', certo: false, erro: 'Furar piora! Vai pro lixo.' },
            ],
            // CONFERIR COM O PROFESSOR
            tecnico: { titulo: 'VOCÊ SABIA?', texto: 'Gelo envolto em pano e braço elevado são os primeiros cuidados. Esfregar ou furar só piora.' },
          },
        ],
      },
      tempoAlvo: 120,
      // CONFERIR COM O PROFESSOR
      aprendeu: [
        { icone: 'roxo', titulo: 'O roxo', texto: 'Na batida, capilares estouram e o sangue vaza embaixo da pele.' },
        { icone: 'estrela', titulo: 'As cores', texto: "O corpo vai 'reciclando' o sangue parado. Por isso a cor muda com os dias." },
        { icone: 'gelo', titulo: 'Cuidados', texto: 'Gelo envolto em pano e braço elevado. Esfregar ou furar só piora.' },
      ],
      item: 'hematoma',
    },
  ];
})();
