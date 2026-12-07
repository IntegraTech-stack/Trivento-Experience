/* Trivento Experience — BIOMEDICINA · DADOS do LABORATÓRIO DO ANTÍDOTO (rodada 3)

   O jogador NÃO escolhe um soro pronto: ele FAZ o antídoto em 4 passos (antidoto.js):
     1. ANALISAR   identifica o animal (cobra: pela cabeça triangular) e acha as toxinas da amostra na lente
     2. MONTAR     encaixa a ponta certa no anticorpo em Y (formato complementar, como chave e fechadura)
     3. PRODUZIR   toca no ritmo para encher o frasco até a linha da DOSE
     4. APLICAR    (na maca) arrasta a seringa; no sangue, cada anticorpo gruda na sua toxina e a célula de
                   defesa "come" o par. Toxina sem anticorpo = COMPLICAÇÃO → volta ao laboratório (sem game over)

   Tudo o que muda o jogo está aqui: os níveis, as toxinas, os formatos e os textos.
   TODO texto técnico: CONFERIR COM O PROFESSOR (lista em docs/biomedicina-conferir.md). */
(function () {
  'use strict';
  const DL = window.DL;
  const D = (DL.BioDados = DL.BioDados || {});

  D.antidoto = {
    /* ---------------------------------------------------------------- OS NÍVEIS (a dificuldade vem da MECÂNICA)
       toxinas   quantas toxinas a amostra tem (até o total do veneno; no Plantão entra 1 toxina INTRUSA)
       decoys    proteínas comuns (cinza) na lente: tocar nelas é erro
       escondida 1 toxina fica clarinha e só "acende" de vez em quando (fácil de deixar passar → complicação)
       pecas     quantas pontas na bandeja (1 certa) · parecidas: as erradas diferem em só 1 dente
       dicas     'sempre' (a toxina pisca, a peça certa brilha) · 'pedir' (só no "?") · 'nunca'
       dose      toques certos para encher o frasco · ritmo: velocidade do marcador · zona: tamanho da faixa verde
       piora     multiplica a velocidade com que o paciente piora (o relógio) */
    niveis: {
      facil: { nome: 'Fácil', toxinas: 2, decoys: 0, escondida: false, intrusa: false, pecas: 3, parecidas: false, dicas: 'sempre', dose: 4, ritmo: 0.8, zona: 0.34, piora: 0.6 },
      normal: { nome: 'Normal', toxinas: 3, decoys: 2, escondida: false, intrusa: false, pecas: 4, parecidas: false, dicas: 'pedir', dose: 5, ritmo: 1.05, zona: 0.26, piora: 1 },
      dificil: { nome: 'Difícil', toxinas: 3, decoys: 4, escondida: true, intrusa: false, pecas: 5, parecidas: true, dicas: 'nunca', dose: 7, ritmo: 1.35, zona: 0.2, piora: 1.4 },
      plantao: { nome: 'Plantão', toxinas: 4, decoys: 5, escondida: true, intrusa: true, pecas: 6, parecidas: true, dicas: 'nunca', dose: 8, ritmo: 1.6, zona: 0.17, piora: 1.8 },
    },
    // o custo da COMPLICAÇÃO (nunca é game over): a saúde cai e o relógio anda
    complicacao: { saude: 0.15, segundos: 15 },
    // bônus (somados aos pontos da partida)
    bonus: { chavePrimeira: 150, doseSemErro: 150 },

    /* ---------------------------------------------------------------- OS FORMATOS (a "fechadura" de cada toxina)
       5 colunas com a altura do dente (0 a 3) na borda de baixo da toxina. A ponta que encaixa é o
       complemento (3 − altura). A cada partida os formatos são sorteados entre as toxinas. */
    formas: [
      [0, 2, 3, 2, 0], [3, 0, 3, 0, 3], [0, 0, 3, 3, 0], [1, 3, 1, 3, 1], [3, 3, 0, 0, 3],
      [0, 3, 0, 3, 0], [2, 0, 2, 0, 2], [3, 1, 0, 1, 3], [0, 1, 2, 3, 3], [3, 2, 1, 0, 0],
    ],

    /* ---------------------------------------------------------------- AS TOXINAS
       nome (curto, para jogar) · real (o nome científico, só no cartão) · efeito (o que causa no paciente)
       icone (o desenho do efeito em antidoto.js: gota, relogio, musculo, raio, fogo, seta, nervo) · cor
       cartao: aparece quando o jogador toca na ficha da toxina já achada. CONFERIR COM O PROFESSOR */
    toxinas: {
      // jararaca (Bothrops)
      quebraVasos: { nome: 'Quebra-vasos', real: 'metaloproteinase', efeito: 'Sangramento', icone: 'gota', cor: '#d8433b',
        cartao: { titulo: 'QUEBRA-VASOS', texto: 'Metaloproteinase: danifica a parede dos vasos. Por isso a pessoa sangra.' } },
      estragaCoag: { nome: 'Estraga-coagulação', real: 'serinoprotease', efeito: 'Não coagula', icone: 'relogio', cor: '#f0832a',
        cartao: { titulo: 'ESTRAGA-COAGULAÇÃO', texto: 'Serinoprotease: gasta as peças da coagulação. O sangue deixa de coagular.' } },
      destroiMusculo: { nome: 'Destrói-músculo', real: 'fosfolipase A2', efeito: 'Dor e inchaço', icone: 'musculo', cor: '#9a4bd0',
        cartao: { titulo: 'DESTRÓI-MÚSCULO', texto: 'Fosfolipase A2: lesa as células do músculo. Causa dor e inchaço.' } },
      // abelha (Apis mellifera)
      rompeCelulas: { nome: 'Rompe-células', real: 'melitina', efeito: 'Dor', icone: 'raio', cor: '#e8b21e',
        cartao: { titulo: 'ROMPE-CÉLULAS', texto: 'Melitina: fura a membrana das células. É a principal causa da dor.' } },
      inflama: { nome: 'Inflama', real: 'fosfolipase A2', efeito: 'Inchaço', icone: 'fogo', cor: '#e0606a',
        cartao: { titulo: 'INFLAMA', texto: 'Fosfolipase A2: ajuda a romper as células e aumenta a inflamação.' } },
      abreCaminho: { nome: 'Abre-caminho', real: 'hialuronidase', efeito: 'Espalha o veneno', icone: 'seta', cor: '#3fae8a',
        cartao: { titulo: 'ABRE-CAMINHO', texto: 'Hialuronidase: "solta" o tecido em volta. Assim o veneno se espalha mais.' } },
      // a INTRUSA do Plantão (vem de outra amostra; precisa de anticorpo também)
      travaNervos: { nome: 'Trava-nervos', real: 'neurotoxina (crotoxina, da cascavel)', efeito: 'Fraqueza', icone: 'nervo', cor: '#3d7fd6', intrusa: true,
        cartao: { titulo: 'TRAVA-NERVOS (INTRUSA)', texto: 'Neurotoxina da cascavel: atrapalha o sinal dos nervos para os músculos.' } },
    },

    /* ---------------------------------------------------------------- OS VENENOS (um por cenário) */
    venenos: {
      jararaca: {
        nome: 'Veneno de jararaca', animal: 'cobra', cor: '#e8c860', toxinas: ['quebraVasos', 'estragaCoag', 'destroiMusculo'], intrusa: 'travaNervos',
        // 1º passo: reconhecer a cobra pela cabeça (a amostra errada = outra cobra)
        identificar: {
          pergunta: 'Qual cobra picou?', dica: 'Lembre: cabeça TRIANGULAR.',
          opcoes: [
            { figura: 'cobra_jararaca', nome: 'Cabeça triangular', certo: true },
            { figura: 'cobra_cascavel', nome: 'Chocalho no rabo', erro: 'Essa é a cascavel!', aviso: 'Amostra errada! Cascavel tem chocalho.' },
            { figura: 'cobra_coral', nome: 'Anéis coloridos', erro: 'Essa é a coral!', aviso: 'Amostra errada! Coral tem anéis.' },
          ],
        },
        produto: 'Antídoto anti-jararaca',
      },
      abelha: {
        nome: 'Veneno de abelha', animal: 'abelha', cor: '#f6d860', toxinas: ['rompeCelulas', 'inflama', 'abreCaminho'], intrusa: 'quebraVasos',
        // MODO EDUCATIVO: o tratamento real da picada de abelha é outro (ver docs/biomedicina-conferir.md)
        educativo: { faixa: 'MODO EDUCATIVO', texto: 'Treino: como um antídoto funcionaria.' },
        produto: 'Antídoto de treino (abelha)',
      },
    },

    /* ---------------------------------------------------------------- OS CARTÕES TÉCNICOS (depois de cada passo)
       CONFERIR COM O PROFESSOR */
    cartoes: {
      analisar: { titulo: 'CADA VENENO É ÚNICO', texto: 'Cada veneno tem toxinas de formatos diferentes. Por isso cada soro é específico.' },
      montar: { titulo: 'ANTICORPO', texto: 'Anticorpo: proteína em Y que gruda na toxina, como chave na fechadura.' },
      produzir: { titulo: 'DE ONDE VEM O SORO?', texto: 'O soro é feito com anticorpos de cavalos expostos a pequenas doses de veneno.' },
    },

    /* ---------------------------------------------------------------- AS FALAS (balões até 12 palavras) */
    falas: {
      analisar: 'Toque nas toxinas da amostra. Cuidado com as cinzas!',
      decoy: 'Essa é proteína comum, não é toxina.',
      faltou: 'Ainda tem toxina escondida? Olhe bem a lente.',
      montar: 'Arraste a ponta que encaixa na toxina.',
      errouPeca: 'Não encaixou! Compare os dentes.',
      produzir: 'Toque quando o marcador estiver no verde!',
      aplicar: 'Arraste a seringa até o braço do paciente.',
      sangue: 'Olhe: cada anticorpo procura a sua toxina!',
      complicacao: 'Faltou anticorpo! Voltando ao laboratório.',
      sucesso: 'Funcionou! O paciente está estável.',
    },
    // os textos da tela (curtos)
    rotulos: {
      passos: ['Analisar', 'Montar', 'Produzir', 'Aplicar'],
      lente: 'AMOSTRA', achadas: 'Toxinas achadas', pronto: 'PRONTO', anticorpo: 'ANTICORPO', bandeja: 'PONTAS',
      encaixe: 'CLICK!', dose: 'DOSE', encher: 'ENCHER', seringa: 'SERINGA', complicacao: 'COMPLICAÇÃO!',
      estavel: 'ESTÁVEL', defesa: 'Célula de defesa', ficou: 'sem anticorpo',
    },
  };
})();
