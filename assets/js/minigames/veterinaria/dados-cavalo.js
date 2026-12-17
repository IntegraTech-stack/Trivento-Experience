/* Trivento Experience — VETERINÁRIA · o DENTISTA DO CAVALO: textos (DL.Vet.DADOS_CAVALO) e números de ajuste (DL.Vet.CFG_CAVALO).

   ⚠️ CONFERIR COM O PROFESSOR: os textos técnicos deste arquivo (nome das etapas, instrução e "curiosidade") são
   educativos e simplificados, e ainda NÃO foram revisados pelo curso de Medicina Veterinária. Para corrigir, mude só aqui. */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {}), Vet = (DL.Vet = DL.Vet || {});

  Vet.DADOS_CAVALO = {
    TITULO: 'Dentista do Cavalo',
    CASO: 'Pontas afiadas nos dentes do fundo',
    AVISO: 'Faz de conta: na vida real, o cavalo sedado só come quando acorda de vez.',
    PACIENTES: {
      trovao: { nome: 'Trovão', raca: 'Crioulo alazão', jeito: 'Tem medo da própria sombra.' },
      rapadura: { nome: 'Rapadura', raca: 'Palomino gordinho', jeito: 'Só veio por causa da cenoura.' },
      valentino: { nome: 'Valentino', raca: 'Frísio preto', jeito: 'Galã. Não mexa na franja.' },
    },
    CHEGADA: { trovao: 'Trovão chegou! (Isso foi um trovão?)', rapadura: 'Rapadura chegou! Cadê o lanche?', valentino: 'Valentino chegou! Ele sabe que é lindo.' },
    // a legenda da foto do susto, pelo nível (0 = não se assustou nenhuma vez)
    LEGENDAS: [
      ['Nem percebeu que foi ao dentista.', 'Sonhou com um pasto cheio de cenoura.'],
      ['"Estou vendo você, doutor."', '"Esse barulho aí é normal?"'],
      ['"Isso era para ligar?!"', '"Eu senti. Eu SENTI."', '"Era só uma limpeza!"'],
      ['"CHAMA A MINHA MÃE ÉGUA!"', '"EU VIM SÓ ACOMPANHAR!"', '"Quem ligou esse negócio?!"'],
    ],
    VISTAS: { E: ['Lado esquerdo', 'Esq.'], F: ['Frente', 'Frente'], D: ['Lado direito', 'Dir.'] },
    // na ordem do atendimento. faz = a única linha de instrução que aparece
    ETAPAS: [
      { id: 'abreboca', nome: 'Abre-boca', icone: 'vt_abreboca', ferramenta: 'Abre-boca', faz: 'Encaixe o abre-boca nos dentes da frente.', sabia: 'O abre-boca se apoia nos incisivos e mantém a boca aberta com segurança.' },
      { id: 'lavagem', nome: 'Lavagem', icone: 'vt_seringa', ferramenta: 'Seringa', faz: 'Lave os dentes e tire toda a sujeira.', sabia: 'Antes do exame a boca é lavada: com restos de comida, não dá para ver os dentes.' },
      { id: 'exame', nome: 'Exame', icone: 'vt_espelho', ferramenta: 'Lanterna e espelho', faz: 'Use o espelho e ache os dentes com problema.', sabia: 'O espelho mostra a parte de trás dos dentes, lá no fundo, onde o olho não chega.' },
      { id: 'restos', nome: 'Comida presa', icone: 'vt_pinca', ferramenta: 'Pinça', faz: 'Puxe devagar o capim preso, sem tocar na gengiva.', sabia: 'Comida presa entre os dentes fermenta e pode inflamar a gengiva.' },
      { id: 'lobo', nome: 'Dente de lobo', icone: 'vt_dente', ferramenta: 'Extrator', faz: 'Balance o dentinho até ele soltar.', sabia: 'O dente de lobo é pequeno e quase não serve para mastigar, mas o freio pode bater nele.' },
      { id: 'grosa', nome: 'Grosa', icone: 'vt_grosa', ferramenta: 'Grosa motorizada', faz: 'Passe a grosa nas pontas afiadas, para lá e para cá.', sabia: 'Os dentes do cavalo nascem um pouco mais a cada ano, e o gasto desigual cria pontas.' },
      { id: 'gancho', nome: 'Gancho', icone: 'vt_gancho', ferramenta: 'Grosa fina', faz: 'Nivele o gancho até encaixar no desenho.', sabia: 'O gancho aparece quando um dente não encontra o par para gastar junto com ele.' },
      { id: 'polimento', nome: 'Polimento', icone: 'vt_polidor', ferramenta: 'Escova', faz: 'Dê brilho em cada dente, até fazer plim.', sabia: 'Alisar as bordas evita que elas machuquem a bochecha e a língua.' },
      { id: 'cenoura', nome: 'Cenoura', icone: 'vt_cenoura', ferramenta: 'Cenoura', faz: 'Dê a cenoura e acerte o ritmo da mastigação.', sabia: 'O cavalo mastiga de lado, em círculos, e pode passar de 15 horas por dia pastando.' },
    ],
  };

  const base = Vet.CFG;
  Vet.CFG_CAVALO = Object.assign({}, base, {
    ID: 'vet_grandes',            // o id do ranking (o mesmo de sempre: os recordes antigos continuam valendo)
    // segundos: do cartão ao procedimento (tudo em até 2 s): ele chega, a seringa faz "plic", a cara derrete, a câmera chega na boca
    TRANSICAO: { entra: 0.34, plic: 0.55, grogue: 0.72, desaba: 1.3, corta: 1.62, fim: 1.9 },
    // a vida de quem está sedado (segundos): piscar em câmera lenta, girar a orelha, o beiço tremer, farejar, mastigar o ar
    SONO: Object.assign({}, base.SONO, { ciclo: 4.2, pisca: [2.6, 4.6], orelha: [3, 6], beico: [4, 8], fareja: [5, 9], mastiga: [7, 12] }),
    ECG: { bpm: 38, volume: 0.011 },
    /* ---------------- OS SUSTOS: mexa aqui para deixar o paciente mais bravo ou mais calmo */
    REACAO: Object.assign({}, base.REACAO, {
      PRESSA: { peso: 90, max: 3.5 },             // tensão por segundo a cada "1× acima" da velocidade boa da ferramenta
      DESVIO: { peso: 45, max: 3 },               // tensão por segundo a cada "1× acima" da folga
      ALIVIO: 30, ESPERA: 0.25,                   // quanto desce por segundo, e depois de quantos segundos de calma
      SOBE: [0, 18, 48, 84], DESCE: [0, 7, 28, 0], // o limite para entrar em cada nível e para sair dele
      MINIMO: [0, 1.5, 1.3, 0],                   // quanto cada nível fica em cena, no mínimo (segundos)
      PANICO: { estoura: 0.12, segura: 0.66, patinha: 1.05, volta: 1.35, encaixa: 1.65, disfarca: 2.3, espia: 2.65, fim: 3.3 },
      BPM: [38, 58, 96, 150],
    }),
    // sensivel: multiplica toda a tensão; exagero: o tamanho dos olhos no susto
    TEMPERAMENTO: { trovao: { sensivel: 1.25, exagero: 1.08 }, rapadura: { sensivel: 0.85, exagero: 1 }, valentino: { sensivel: 1, exagero: 1 } },
    FILA: 0.05,                   // de quanto em quanto tempo um quadro da boca é adiantado (segundos)
    VISTA: { troca: 0.22 },       // segundos da troca de lado
    // o abre-boca: pega = até onde ele "gruda" nos incisivos; cliques até abrir tudo; puxa = quanto a alavanca desce por clique
    ABREBOCA: { pega: 30, cliques: 8, puxa: 22, boa: 150, abre: 5.5 },
    // a grosa (unidades da boca). boa: a mão calma; pega: até onde ela encosta na fileira; alcance: meia grosa; gasta: quanto da ponta
    // some por segundo; lisa: segundos a mais num dente já liso até reclamar; demais e mole: tensão por segundo (lixar demais / língua e gengiva)
    GROSA: { boa: 300, pega: 15, alcance: 27, minimo: 45, gasta: 1.5, lisa: 0.55, demais: 85, mole: 130 },
    // boa: a mão calma (unidades por segundo); perdoa: quanto erro zera a nota; mole, nariz, cara...: tensão por segundo; escapou, susto...: um tranco só
    LAVAGEM: { boa: 340, perdoa: 6, alcance: 25, limpa: 0.85, cenoura: 1.5, nariz: 130, cara: 45, garganta: 70 },
    EXAME: { boa: 420, perdoa: 6, raio: 15, olha: 0.8, ajuda: 7, mole: 60 },
    // ritmo: o quanto o capim cede por segundo; folga: quanto a mão pode correr na frente; sai: até soltar
    RESTOS: { boa: 130, perdoa: 5, pega: 24, ritmo: 24, folga: 24, sai: 42, corredor: 13, escapou: 34, belisca: 40 },
    // verde: do centro, a força que solta o dente; max: até onde o extrator vai
    LOBO: { boa: 260, perdoa: 4, pega: 18, vezes: 12, verde: [13, 28], max: 46, forte: 150, mole: 110 },
    // curso: unidades de lixa até nivelar; banda: a faixa verde (o que pode sobrar do gancho)
    GANCHO: { boa: 190, perdoa: 4, curso: 330, banda: [-0.07, 0.09], passou: 1.4, susto: 45, mole: 120 },
    // volta: radianos na memória para contar como círculo; esquece: quanto dela some por segundo
    POLIMENTO: { boa: 430, perdoa: 6, alcance: 25, brilha: 1.5, volta: 1.5, esquece: 2.4, mole: 95 },
    // segundos: espera até a primeira batida, batida, janela de acerto, sorriso antes da nota; trancos: pressa (fora de hora) e perdeu
    CENOURA: { boa: 480, perdoa: 1, tira: 34, pega: 40, batidas: 14, espera: 2, batida: 0.78, janela: 0.22, pressa: 20, perdeu: 7, sorri: 2.2 },
    PLACAR: Object.assign({}, base.PLACAR, { tempoBom: 260, tempoRuim: 600 }),
  });
})();
