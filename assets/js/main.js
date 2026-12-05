/* Venti Experience — a partida (antes era script inline no index.html; saiu daqui por causa da CSP). */
(function () {
  'use strict';
  // o jogo começa no aeroporto: menu → aeroporto → pista → cabine → cockpit → chegada → filme do lago → ...
  // para testar um mapa direto: index.html?mapa=aeroporto (ou pista, cabine, cockpit, chegada, voo, lago, abertura, rua, faculdade, datalab)
  // sem ?mapa o jogo abre no menu inicial, com o aeroporto sendo montado por trás; ?menu=0 pula o menu
  const url = new URLSearchParams(location.search), pedido = url.get('mapa');
  const comecar = () => DL.game.loadMap(DL.MAPS[pedido] ? pedido : 'aeroporto');
  // o menu aparece primeiro; o aeroporto é montado logo depois (senão a página ficaria em branco)
  if (!DL.MAPS[pedido] && url.get('menu') !== '0') { DL.Menu.abrir(); requestAnimationFrame(() => setTimeout(comecar, 30)); }
  else comecar();
})();
