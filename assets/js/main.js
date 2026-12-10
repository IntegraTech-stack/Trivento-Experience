/* Venti Experience — a partida (antes era script inline no index.html; saiu daqui por causa da CSP). */
(function () {
  'use strict';
  // o jogo começa em Confins: menu → confins (a foto aérea do aeroporto de BH) → confins-entrada (o lado de fora) → aeroporto → pista → cabine → cockpit → chegada → filme do lago → ...
  // para testar um mapa direto: index.html?mapa=aeroporto (ou confins, pista, cabine, cockpit, chegada, voo, lago, abertura, rua, faculdade, datalab)
  // sem ?mapa o jogo abre no menu inicial, com o filme de Confins sendo montado por trás; ?menu=0 pula o menu (e o filme)
  // ?minigame=ponte (ou cidade, ou engrenagens) abre o minigame de engenharia direto, na Sala 7, sem andar até a mesa
  const url = new URLSearchParams(location.search), minigame = url.get('minigame');
  const pedido = url.get('mapa') || (minigame ? 'faculdade-sala7' : null);
  const MAPAS_SAVE = new Set(['aeroporto', 'faculdade', 'rua', 'lago', 'datalab']);
  const MAPAS_POS_INTRO = new Set(['faculdade', 'rua', 'lago', 'datalab', 'praca']);
  const comecar = () => {
    if (DL.game.map) return;
    const filme = url.get('menu') !== '0' && DL.MAPS.confins ? 'confins' : DL.MAPS['confins-entrada'] ? 'confins-entrada' : 'aeroporto';
    DL.game.loadMap(DL.MAPS[pedido] ? pedido : filme);
    if (minigame && DL.MiniEng && DL.MiniEng.jogo(minigame)) DL.MiniEng.abrir(DL.game, minigame);
  };
  const tentarAutoLoad = () => {
    if (DL.MAPS[pedido] || !DL.Save || !DL.game || typeof DL.game.restaurarSave !== 'function') return;
    DL.game.saveLiberado = false;
    const aplicar = (save) => {
      if (!save || save.intro_concluida !== true || !MAPAS_SAVE.has(save.mapa)) return false;
      if (DL.game.map && MAPAS_POS_INTRO.has(DL.game.map.id)) return false;
      DL.game.saveLiberado = true;
      return DL.game.restaurarSave(save);
    };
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
  tentarAutoLoad();
  // o menu aparece primeiro; o aeroporto é montado logo depois (senão a página ficaria em branco)
  if (!DL.MAPS[pedido] && url.get('menu') !== '0') { DL.Menu.abrir(); requestAnimationFrame(() => setTimeout(comecar, 30)); }
  else comecar();
})();
