/* Venti Experience — a partida (antes era script inline no index.html; saiu daqui por causa da CSP). */
(function () {
  'use strict';
  // o jogo começa em abertura-cinema.js: o mapa do Brasil (1ª visita) → o título (qualquer tecla = jogar) → Confins visto de
  // cima → confins-entrada (o boneco na calçada, do lado de fora) → aeroporto → pista → cabine → cockpit → chegada → filme do lago → ...
  // para testar um mapa direto: index.html?mapa=aeroporto (ou confins, pista, cabine, cockpit, chegada, voo, lago, abertura, rua, faculdade, datalab)
  // sem ?mapa o jogo abre no título; ?menu=0 pula tudo e começa na calçada; ?abertura=1 começa sempre pelo mapa do Brasil
  // ?minigame=ponte (ou cidade, ou engrenagens) abre o minigame de engenharia direto, na Sala 7, sem andar até a mesa
  const url = new URLSearchParams(location.search), minigame = url.get('minigame');
  const pedido = url.get('mapa') || (minigame ? 'faculdade-sala7' : null);
  // A TELA DE NUVENS ("Bem-vindo(a) ao Trivento Experience", Jogar, Ver abertura) está DESATIVADA. O código dela continua em
  // ui/menu.js e css/menu.css (lá está escrito o que pode ser apagado). Para ela voltar: true.
  const MENU_DE_NUVENS = false;
  const MAPAS_SAVE = new Set(['aeroporto', 'faculdade', 'rua', 'lago', 'datalab']);
  const MAPAS_POS_INTRO = new Set(['faculdade', 'rua', 'lago', 'datalab', 'praca']);
  const comecar = () => {
    if (DL.game.map) return;
    const filme = url.get('menu') !== '0' && DL.MAPS.confins ? 'confins' : DL.MAPS['confins-entrada'] ? 'confins-entrada' : 'aeroporto';
    DL.game.loadMap(DL.MAPS[pedido] ? pedido : filme);
    if (minigame && DL.MiniEng && DL.MiniEng.jogo(minigame)) DL.MiniEng.abrir(DL.game, minigame);
  };
  // o jogo salvo é procurado logo que a página abre. Enquanto o título (ou Confins) está na tela ele só fica guardado em
  // "salvo"; quando a pessoa sai do título, o jogo continua dele
  let naAbertura = false, salvo = null;
  const aplicar = (save) => {
    if (!save || save.intro_concluida !== true || !MAPAS_SAVE.has(save.mapa)) return false;
    if (naAbertura) { salvo = save; return true; }
    if (DL.game.map && MAPAS_POS_INTRO.has(DL.game.map.id)) return false;
    DL.game.saveLiberado = true;
    return DL.game.restaurarSave(save);
  };
  const tentarAutoLoad = () => {
    if (DL.MAPS[pedido] || !DL.Save || !DL.game || typeof DL.game.restaurarSave !== 'function') return;
    DL.game.saveLiberado = false;
    const pronto = (DL.Supa && DL.Supa.pronto) ? Promise.resolve(DL.Supa.pronto).catch(() => null) : Promise.resolve(null);
    pronto.then(() => {
      const local = typeof DL.Save.local === 'function' ? DL.Save.local() : null;
      if (aplicar(local)) return;
      if (typeof DL.Save.carrega === 'function') {
        return DL.Save.carrega().then((remoto) => { aplicar(remoto); }).catch(() => {});
      }
    }).finally(() => {
      DL.game.saveLiberado = true;
    });
  };
  const AC = DL.AberturaCinema, direto = !!DL.MAPS[pedido] || url.get('menu') === '0';
  const iniciar = () => { // sem passar pelo título: ?mapa=, ?minigame=, ?menu=0 (ou a tela de nuvens, se ela voltar)
    tentarAutoLoad();
    // o menu aparece primeiro; o aeroporto é montado logo depois (senão a página ficaria em branco)
    if (!direto && DL.Menu) { DL.Menu.abrir(); requestAnimationFrame(() => setTimeout(comecar, 30)); }
    else comecar();
  };
  // o começo normal: (mapa do Brasil) → título → Confins → calçada; ou título → o jogo salvo
  const titulo = () => {
    naAbertura = true;
    tentarAutoLoad();
    AC.tocar(() => {
      naAbertura = false;
      if (salvo && aplicar(salvo)) return; // (também vale se o jogo salvo só chegou do banco durante Confins)
      DL.game.loadMap(DL.MAPS['confins-entrada'] ? 'confins-entrada' : 'aeroporto');
    }, { mapa: AC.deveTocar(url, false), jogar: () => !salvo });
  };
  if (!AC) iniciar();
  else if (MENU_DE_NUVENS || direto) { if (AC.deveTocar(url, direto)) AC.tocar(iniciar); else iniciar(); }
  else titulo();
})();
