/* Trivento Experience — MEDICINA VETERINÁRIA "Clínica Veterinária" · o RANKING e o ÁLBUM de figurinhas (DL.VetUI), na janela comum
   dos minigames (ui-minigame.js, DL.MG). Os dois atendimentos (a cirurgia do cachorrinho e o dentista do cavalo) ficam na pasta
   veterinaria/. Ranking: por atendimento (vet_pequenos / vet_grandes) e geral (a soma dos dois recordes; contas em vet-logica.js).
   Aberto pela mesa cirúrgica da Sala 5 (faculdade-salas.js → DL.Minigame.abrir('vet_pequenos')). */
(function () {
  'use strict';
  const DL = window.DL, V = DL.VetLogica, MG = DL.MG;
  const ID_PEQ = 'vet_pequenos', ID_GRA = 'vet_grandes', TITULO = 'Clínica Veterinária';
  let game = null, aberto = false, voltaEscolha = false;

  DL.Minigames = DL.Minigames || {};
  const ocupado = () => DL.Vet.Fluxo.aberto() || aberto;
  DL.Minigames[ID_PEQ] = { titulo: TITULO, curso: 'medvet', abrir: (jogo) => DL.Vet.Fluxo.abrir(jogo), aberto: ocupado };
  DL.Minigames[ID_GRA] = { titulo: TITULO, curso: 'medvet', abrir: (jogo) => DL.Vet.Fluxo.abrir(jogo, DL.Vet.JogoCavalo), aberto: ocupado };
  const fmtS = (t) => (Math.round(t * 10) / 10).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' s';

  /* ================================================================ figurinhas da Veterinária */
  // a lendária ("Cirurgião de Ouro") só sai com 3 estrelas (PERFEITO!)
  const FIGURINHAS = [
    { id: 'vet_estetoscopio', grupo: 'pequenos', nome: 'Estetoscópio', raridade: 'comum', desenho: 'vet_estetoscopio', frase: 'Escuta o coração e o pulmão: o primeiro passo de todo exame.', quando: 'Conclua uma cirurgia' },
    { id: 'vet_paciente_feliz', grupo: 'pequenos', nome: 'Paciente Feliz', raridade: 'comum', desenho: 'vet_paciente_feliz', frase: 'Cão operado, curativo no lugar e rabo abanando: alta!', quando: 'Opere o cão' },
    { id: 'vet_gatinho', grupo: 'pequenos', nome: 'Gatinho Curado', raridade: 'rara', desenho: 'vet_gatinho', frase: 'Gatos escondem a dor: o veterinário observa cada sinal.', quando: 'Opere os três cachorrinhos' },
    { id: 'vet_bisturi', grupo: 'pequenos', nome: 'Bisturi', raridade: 'rara', desenho: 'vet_bisturi', frase: 'Corte no ritmo certo: nem raso, nem fundo demais.', quando: 'Cirurgia com 2 estrelas ou mais' },
    { id: 'vet_ferradura', grupo: 'grandes', nome: 'Ferradura', raridade: 'comum', desenho: 'vet_ferradura', frase: 'O cavalo saudável come bem, e para isso precisa de dentes em ordem.', quando: 'Conclua um atendimento do cavalo' },
    { id: 'vet_lima', grupo: 'grandes', nome: 'Lima Dental', raridade: 'rara', desenho: 'vet_lima', frase: 'A grosa nivela as pontas dos dentes, uma passada calma de cada vez.', quando: 'Atendimento com 2 estrelas ou mais' },
    { id: 'vet_cavalo', grupo: 'grandes', nome: 'Cavalo Sorridente', raridade: 'rara', desenho: 'vet_cavalo', frase: 'Cavalo calmo é atendimento seguro: para ele e para você.', quando: 'Atenda sem agitar o cavalo' },
    { id: 'vet_ouro', grupo: 'ouro', nome: 'Cirurgião de Ouro', raridade: 'lendaria', desenho: 'vet_ouro', frase: 'Rápido, preciso e com o paciente tranquilo: perfeito!', quando: 'Faça um PERFEITO! (3 estrelas)' },
  ];
  const Figurinhas = MG.Colecao('trivento-figurinhas-vet', FIGURINHAS);

  /* ================================================================ abrir e fechar */
  // vem da escolha do paciente (veterinaria/fluxo.js), e volta para ela: 'ranking' | 'album'
  function abrirEm(jogo, qual, aba) {
    game = jogo || DL.game || null; aberto = true;
    MG.abrir(game, qual === 'album' ? telaAlbum() : telaRanking(aba || 'pequenos'), { rotulo: 'Minigame de Medicina Veterinária', placar: 0, base: [480, 540, 330, 370], aoFechar });
  }
  function aoFechar() { aberto = false; if (voltaEscolha) { voltaEscolha = false; DL.Vet.Fluxo.voltar(game); } }
  function escolherPaciente() { voltaEscolha = true; MG.fechar(); }

  /* ================================================================ TELA: ranking (a tela comum do módulo) */
  function telaRanking(aba) {
    const lista = (id) => (DL.Ranking && DL.Ranking.listarMinigame ? DL.Ranking.listarMinigame(id) : Promise.resolve([]));
    return MG.telaRanking({ titulo: 'Ranking · ' + TITULO, aba, rotuloVoltar: 'Pacientes', voltar: escolherPaciente, fmtTempo: fmtS,
      abas: [
        { id: 'pequenos', nome: 'Pequenos', desc: 'Melhor partida de cada jogador na cirurgia. Empate: menor tempo.', carregar: () => lista(ID_PEQ).then((l) => V.ordenarRanking(l)) },
        { id: 'grandes', nome: 'Grandes', desc: 'Melhor partida na odontologia equina. Empate: menor tempo.', carregar: () => lista(ID_GRA).then((l) => V.ordenarRanking(l)) },
        { id: 'geral', nome: 'Geral', desc: 'Recorde em Pequenos + recorde em Grandes.', carregar: () => Promise.all([lista(ID_PEQ), lista(ID_GRA)]).then(([p, g]) => V.rankingGeral(p, g)) },
      ] });
  }

  /* ================================================================ TELA: o álbum da Veterinária */
  function telaAlbum() {
    return MG.telaAlbum({ titulo: 'Figurinhas da Veterinária', colecao: Figurinhas, voltar: escolherPaciente,
      grupos: [
        { nome: 'Pequenos', sub: 'cirurgia', itens: FIGURINHAS.filter((f) => f.grupo === 'pequenos') },
        { nome: 'Grandes', sub: 'odontologia', itens: FIGURINHAS.filter((f) => f.grupo === 'grandes') },
        { nome: 'Lendária', sub: 'só no PERFEITO!', itens: FIGURINHAS.filter((f) => f.grupo === 'ouro') },
      ],
      falta: (it) => it.quando });
  }

  // o nível do jogador conta a melhor nota (estrelas) de cada modo
  MG.registraEstrelas(() => [ID_PEQ, ID_GRA].reduce((a, id) => a + ((MG.melhor(id) || {}).estrelas || 0), 0));

  DL.VetUI = { figurinhas: Figurinhas, FIGURINHAS, aberto: () => aberto, abrirEm };
})();
