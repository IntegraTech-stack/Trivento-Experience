/* Trivento Experience — AGRONOMIA · o RANKING, as FIGURINHAS e o registro do minigame (DL.Drone.Album).
   Vieram do drone antigo (agro-drone.js, removido) sem mudar o que fica salvo: o id do ranking continua 'agro_drone'
   (fase 1 + drone, até 800), a coleção continua 'trivento-figurinhas-agro' com os mesmos ids; só a figurinha do drone
   ganhou o desenho novo (o hexacóptero rosa da Trivento) e a frase nova.
     Album.abrir(game, 'ranking' | 'album', volta)   abre na janela dos minigames (DL.MG); volta() ao fechar
     Album.colecao, Album.FIGURINHAS                 (a tela final do drone dá as figurinhas por aqui)
   Quem abre a Agronomia (mesa do professor da Sala 6 → DL.Minigame.abrir('agro_drone')) cai na fase 1
   (agronomia/fluxo.js); sem ela, direto no drone. */
(function () {
  'use strict';
  const DL = window.DL, MG = DL.MG, Dr = DL.Drone, CFG = Dr.CFG;
  const ID = 'agro_drone', TITULO = 'Agronomia: lavoura e drone';   // (o mesmo id de CFG.ID: o ranking do Supabase)

  /* ---------------- as figurinhas (os mesmos ids de antes: quem já tem continua tendo) */
  const FIGURINHAS = [
    { id: 'agro_broto', nome: 'Primeiro Broto', raridade: 'comum', desenho: 'agro_broto', frase: 'Semente, broto, planta e fruto: cada fase pede um cuidado.', quando: 'Termine uma missão do drone' },
    { id: 'agro_gota', nome: 'Gota na Medida', raridade: 'comum', desenho: 'agro_gota', frase: 'Cada causa pede uma carga: olhar de perto antes de aplicar.', quando: 'Acerte a causa de todas as manchas' },
    { id: 'agro_drone', nome: 'Drone', raridade: 'rara', desenho: 'agro_drone', frase: 'O mapa mostra onde olhar; o drone aplica só onde precisa.', quando: 'Conclua uma missão do drone' },
    { id: 'agro_trator', nome: 'Trator', raridade: 'rara', desenho: 'agro_trator', frase: 'Sem desperdício: nada de gota na colmeia nem no vizinho.', quando: 'Missão sem deriva e com boa economia' },
    { id: 'agro_safra', nome: 'Safra de Ouro', raridade: 'lendaria', desenho: 'agro_safra', frase: 'Mapa, diagnóstico e aplicação certos: colheita perfeita!', quando: 'Faça 3 estrelas numa missão' },
  ];
  const colecao = MG.Colecao('trivento-figurinhas-agro', FIGURINHAS);

  // os desenhos (16 × 16): os de antes, e o drone redesenhado (hexacóptero rosa visto de cima, LEDs piscando)
  const f16 = MG.fig16;
  Object.assign(MG.figuras, {
    agro_broto: f16((r, ln, t) => { r(0, 12, 16, 4, '#7a5233'); r(0, 12, 16, 1, '#5d8a3a'); r(3, 14, 3, 2, '#8a5a35'); r(7, 7, 1, 5, '#4f7a2a'); const s = Math.floor(t * 2) % 2; r(3 + s, 6, 4, 2, '#5b9a4c'); r(8 + s, 5, 4, 2, '#5b9a4c'); r(4 + s, 6, 2, 1, '#8cc95a'); r(9 + s, 5, 2, 1, '#8cc95a'); r(8, 13, 1, 2, '#d9c79a'); r(6, 14, 1, 1, '#d9c79a'); }),
    agro_gota: f16((r) => { r(7, 1, 2, 2, '#3d7fd6'); r(6, 3, 4, 2, '#3d7fd6'); r(5, 5, 6, 3, '#3d7fd6'); r(4, 8, 8, 4, '#3d7fd6'); r(5, 12, 6, 2, '#3d7fd6'); r(6, 5, 2, 4, '#9cc6ff'); r(5, 9, 1, 2, '#ffffff'); r(2, 14, 12, 2, '#3fae5a'); r(7, 14, 2, 1, '#8cc95a'); }),
    agro_drone: f16((r, ln, t) => {
      const q = Math.floor(t * 10) % 2, led = Math.floor(t * 2) % 2;
      // os 6 braços (escuros, grossos) até os rotores
      const ROT = [[8, 2], [13, 5], [13, 11], [8, 14], [3, 11], [3, 5]];
      for (const [x, y] of ROT) { ln(8, 8, x, y, '#2a2532'); ln(8, 7, x, y - 1, '#4a4256'); }
      // os rotores: um disco cinza com o borrão girando
      for (const [x, y] of ROT) { r(x - 1, y - 1, 3, 3, '#1b1422'); r(x - 2, y, 5, 1, q ? '#c9c2d6' : '#6e667e'); r(x, y - 2, 1, 5, q ? '#6e667e' : '#c9c2d6'); r(x, y, 1, 1, '#ff8fc4'); }
      // o corpo rosa Trivento, com brilho e a sombra do tanque
      r(5, 5, 6, 6, '#1b1422'); r(6, 6, 4, 4, '#fe0178'); r(6, 6, 2, 1, '#ff8fc4'); r(6, 6, 1, 2, '#ff8fc4'); r(8, 9, 2, 1, '#b3004f'); r(9, 8, 1, 1, '#b3004f');
      r(5, 5, 1, 1, led ? '#7cf09a' : '#2f8a4a'); r(10, 10, 1, 1, led ? '#ff5a4a' : '#8a2a2a');
    }),
    agro_trator: f16((r) => { r(2, 6, 9, 5, '#3fae5a'); r(2, 6, 9, 1, '#9ee6a6'); r(7, 2, 4, 5, '#3fae5a'); r(8, 3, 2, 3, '#9cc6ff'); r(11, 7, 3, 3, '#257a3b'); r(12, 4, 1, 3, '#4d5160'); r(2, 10, 5, 5, '#1b1422'); r(3, 11, 3, 3, '#ffd23a'); r(10, 11, 4, 4, '#1b1422'); r(11, 12, 2, 2, '#ffd23a'); r(0, 15, 16, 1, '#7a5233'); }),
    agro_safra: f16((r, ln, t) => { r(1, 13, 14, 3, '#7a5233'); for (const x of [3, 7, 11]) { r(x, 4, 2, 9, '#c99a12'); r(x - 1, 2, 4, 4, '#ffd23a'); r(x, 2, 1, 2, '#fff6c8'); r(x - 2, 7, 2, 1, '#e8c860'); r(x + 2, 9, 2, 1, '#e8c860'); } if (Math.floor(t * 3) % 2) { r(1, 1, 1, 1, '#ffffff'); r(14, 3, 1, 1, '#ffffff'); } }),
  });

  /* ---------------- o ranking e o álbum, na janela dos minigames */
  let depois = null;
  function abrir(game, qual, volta) {
    depois = volta || null;
    const fecha = () => MG.fechar();
    const tela = qual === 'album'
      ? () => MG.telaAlbum({ titulo: 'Figurinhas da Agronomia', colecao, voltar: fecha, falta: (it) => it.quando,
        grupos: [{ nome: 'Lavoura', sub: 'campo e drone', itens: FIGURINHAS.slice(0, 4) }, { nome: 'Lendária', sub: 'só com 3 estrelas!', itens: FIGURINHAS.slice(4) }] })
      : () => MG.telaRanking({ titulo: 'Ranking · Agronomia', voltar: fecha, fmtTempo: (t) => (+t || 0).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) + ' s',
        abas: [{ id: 'agro', nome: 'Agronomia', desc: 'Melhor partida de cada jogador (lavoura + drone). Empate: menor tempo.', carregar: () => (DL.Ranking && DL.Ranking.listarMinigame ? DL.Ranking.listarMinigame(ID) : Promise.resolve([])) }] });
    MG.abrir(game || DL.game || null, tela(), { rotulo: 'Agronomia', placar: 0, base: [600, 660, 330, 370], aoFechar: () => { const f = depois; depois = null; if (f) f(); } });
  }

  // o nível do jogador conta a melhor nota (estrelas) da Agronomia
  MG.registraEstrelas(() => (MG.melhor(ID) || {}).estrelas || 0);

  // a entrada do minigame (a mesa do professor da Sala 6): a fase 1 primeiro; sem ela, direto no drone
  DL.Minigames = DL.Minigames || {};
  const Agro = () => DL.Agro && DL.Agro.Fluxo;
  DL.Minigames[ID] = {
    titulo: TITULO, curso: 'agronomia',
    abrir: (jogo) => (Agro() ? Agro().abrir(jogo) : Dr.Fluxo.abrir(jogo)),
    aberto: () => MG.aberto() || !!(Agro() && Agro().aberto()) || !!(Dr.Fluxo && Dr.Fluxo.aberto && Dr.Fluxo.aberto()),
  };

  Dr.Album = { abrir, colecao, FIGURINHAS };
})();
