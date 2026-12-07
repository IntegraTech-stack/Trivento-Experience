/* Trivento Experience — BIOMEDICINA · DADOS do minigame "CAÇA NO MICROSCÓPIO" (as lâminas) e do ÁLBUM.

   Uma lâmina:
     id (1, 2, 3...: a próxima só abre quando a anterior é concluída), nome, cor (do fundo rosado da lâmina)
     tamanho   [largura, altura] da lâmina em px de arte (maior que o círculo do microscópio)
     tempo     segundos (null = sem tempo). Com tempo, aparece a barra de tempo.
     normais   o que NÃO vale ponto: [{ tipo, qtd }]. Tocar num deles quebra o combo (a guia explica).
     alvos     o que vale ponto: [{ tipo, qtd }] — cada tipo dá uma figurinha (item) no Livro de descobertas
     tempoAlvo segundos para a estrela de Velocidade (com "tempo", vale o tempo). aprendeu: 3 tipos para o relatório final
   Cada elemento alvo tem: dica (1 linha, vai no cartaz de PROCURADO) e, se for bem pequeno, lente: 40
   (só dá para marcar com a lente x40). Errar nunca tira pontos (veja D.REGRAS em dados-emergencias.js).
   Os TIPOS de elemento (o desenho está em microscopio-arte.js) e os textos deles ficam em D.elementos.

   Para criar uma lâmina nova, veja docs/biomedicina-como-criar-variacoes.md.
   TODO texto técnico daqui: CONFERIR COM O PROFESSOR (lista em docs/biomedicina-conferir.md). */
(function () {
  'use strict';
  const DL = window.DL;
  const D = (DL.BioDados = DL.BioDados || {});

  /* ---------------------------------------------------------------- os elementos que aparecem nas lâminas */
  // normal: frase curta quando o jogador toca nele. alvo: titulo + texto do cartão técnico e o item do álbum.
  D.elementos = {
    // NORMAIS (não valem ponto) — CONFERIR COM O PROFESSOR
    hemacia: { nome: 'Hemácia', normal: 'Essa é normal! São as hemácias.' },
    leucocito: { nome: 'Leucócito', normal: 'Essa é normal! É um leucócito.' },
    plaqueta: { nome: 'Plaqueta', normal: 'Essa é normal! São as plaquetas.' },
    bolha: { nome: 'Bolha de ar', normal: 'É só uma bolha de ar!' },
    poeira: { nome: 'Sujeirinha', normal: 'É só uma sujeirinha na lâmina!' },

    // ALVOS — CONFERIR COM O PROFESSOR
    plasmodium: { lente: 40, dica: 'Anel na hemácia', nome: 'Plasmodium', item: 'plasmodium', titulo: 'PLASMODIUM', texto: 'Causa a malária. Vive dentro das hemácias, as células vermelhas do sangue.' },
    trypanosoma: { dica: 'Comprido, com cauda', nome: 'Trypanosoma', item: 'trypanosoma', titulo: 'TRYPANOSOMA', texto: 'Causa a doença de Chagas. Tem uma cauda, o flagelo, que ajuda a se mover.' },
    falciforme: { dica: 'Hemácia em foice', nome: 'Hemácia falciforme', item: 'falciforme', titulo: 'HEMÁCIA FALCIFORME', texto: 'É uma hemácia em forma de foice. Aparece na anemia falciforme.' },
    cocos: { dica: 'Bolinhas em cacho', nome: 'Cocos em cachos', item: 'cocos', titulo: 'COCOS EM CACHOS', texto: 'Bactérias redondas agrupadas como cachos de uva, como os estafilococos.' },
    bacilos: { dica: 'Forma de bastão', nome: 'Bacilos', item: 'bacilos', titulo: 'BACILOS', texto: 'Bacilos têm forma de bastão.' },
    espirilos: { lente: 40, dica: 'Espiral', nome: 'Espirilos', item: 'espirilos', titulo: 'ESPIRILOS', texto: 'Espirilos têm forma de espiral.' },
    giardia: { dica: 'Pera com 2 "olhos"', nome: 'Giardia', item: 'giardia', titulo: 'GIARDIA', texto: 'Giardia: parasita do intestino, pega-se por água ou alimento contaminado.' },
  };

  /* ---------------------------------------------------------------- as lâminas */
  D.laminas = [
    {
      id: 1, nome: 'Sangue', cor: '#f7d9df', tamanho: [440, 330], tempo: null,
      normais: [{ tipo: 'hemacia', qtd: 260 }, { tipo: 'leucocito', qtd: 8 }, { tipo: 'plaqueta', qtd: 70 }],
      alvos: [{ tipo: 'plasmodium', qtd: 1 }, { tipo: 'trypanosoma', qtd: 1 }, { tipo: 'falciforme', qtd: 1 }, { tipo: 'cocos', qtd: 1 }],
      tempoAlvo: 90, aprendeu: ['plasmodium', 'trypanosoma', 'falciforme'],
    },
    {
      id: 2, nome: 'Bactérias', cor: '#efe0f3', tamanho: [460, 340], tempo: null,
      normais: [{ tipo: 'bolha', qtd: 12 }, { tipo: 'poeira', qtd: 70 }, { tipo: 'hemacia', qtd: 60 }],
      alvos: [{ tipo: 'cocos', qtd: 2 }, { tipo: 'bacilos', qtd: 2 }, { tipo: 'espirilos', qtd: 2 }],
      tempoAlvo: 100, aprendeu: ['cocos', 'bacilos', 'espirilos'],
    },
    {
      id: 3, nome: 'Parasitas', cor: '#f5e6d4', tamanho: [480, 350], tempo: 120,
      normais: [{ tipo: 'hemacia', qtd: 250 }, { tipo: 'leucocito', qtd: 8 }, { tipo: 'plaqueta', qtd: 60 }, { tipo: 'bolha', qtd: 6 }],
      alvos: [{ tipo: 'giardia', qtd: 1 }, { tipo: 'plasmodium', qtd: 1 }, { tipo: 'trypanosoma', qtd: 1 }],
      tempoAlvo: 80, aprendeu: ['giardia', 'plasmodium', 'trypanosoma'],
    },
  ];

  /* ---------------------------------------------------------------- o ÁLBUM DE BIOMEDICINA (figurinhas) */
  // grupo: 'emergencia' (soros e remédios, ganhos no EMERGÊNCIA!) ou 'microscopio' (o Livro de descobertas)
  // desenho: o nome do desenho em Bio.Arte.figuras. raridade: 'comum' | 'rara' | 'lendaria'. frase: CONFERIR COM O PROFESSOR
  D.album = [
    { id: 'soro_antibotropico', raridade: 'lendaria', grupo: 'emergencia', nome: 'Soro anti-botrópico', desenho: 'soro', frase: 'Combate o veneno de jararaca e ajuda o sangue a coagular de novo.' },
    { id: 'adrenalina', raridade: 'rara', grupo: 'emergencia', nome: 'Adrenalina', desenho: 'adrenalina', frase: 'Remédio da emergência na alergia grave (anafilaxia).' },
    // rodada 3: os antídotos FEITOS pelo jogador no laboratório (CONFERIR COM O PROFESSOR)
    { id: 'antidoto_cobra', raridade: 'lendaria', grupo: 'emergencia', nome: 'Antídoto (cobra)', desenho: 'antidoto_cobra', frase: 'Anticorpos em Y que grudam nas toxinas da jararaca, como chave na fechadura.' },
    { id: 'antidoto_abelha', raridade: 'rara', grupo: 'emergencia', nome: 'Antídoto (abelha)', desenho: 'antidoto_abelha', frase: 'Modo educativo: como anticorpos neutralizariam as toxinas da abelha.' },
    { id: 'hematoma', raridade: 'comum', grupo: 'emergencia', nome: 'Hematoma', desenho: 'hematoma', frase: 'O roxo: sangue que vazou dos capilares e ficou parado embaixo da pele.' },
    { id: 'plasmodium', raridade: 'rara', grupo: 'microscopio', nome: 'Plasmodium', desenho: 'plasmodium', frase: D.elementos.plasmodium.texto },
    { id: 'trypanosoma', raridade: 'rara', grupo: 'microscopio', nome: 'Trypanosoma', desenho: 'trypanosoma', frase: D.elementos.trypanosoma.texto },
    { id: 'falciforme', raridade: 'comum', grupo: 'microscopio', nome: 'Hemácia falciforme', desenho: 'falciforme', frase: D.elementos.falciforme.texto },
    { id: 'cocos', raridade: 'comum', grupo: 'microscopio', nome: 'Cocos em cachos', desenho: 'cocos', frase: D.elementos.cocos.texto },
    { id: 'bacilos', raridade: 'comum', grupo: 'microscopio', nome: 'Bacilos', desenho: 'bacilos', frase: D.elementos.bacilos.texto },
    { id: 'espirilos', raridade: 'rara', grupo: 'microscopio', nome: 'Espirilos', desenho: 'espirilos', frase: D.elementos.espirilos.texto },
    { id: 'giardia', raridade: 'lendaria', grupo: 'microscopio', nome: 'Giardia', desenho: 'giardia', frase: D.elementos.giardia.texto },
  ];
  D.item = (id) => D.album.find((x) => x.id === id) || null;
})();
