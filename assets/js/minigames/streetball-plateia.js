/* Espectadores da própria sala: posições interpoladas da praça, sem outro canal. */
(function () {
  'use strict';
  const DL = window.DL = window.DL || {};

  function lista(game, partida) {
    if (!game || !game.scene) return [];
    const online = DL.Online || {};
    const membros = online.Realtime && online.Realtime.jogadores ? online.Realtime.jogadores() : [];
    const perfis = new Map(membros.map((p) => [p.id, p]));
    const local = membros.find((p) => p.minha) || (DL.Perfil && DL.Perfil.atual ? DL.Perfil.atual() : null);
    const participantes = new Set(Object.keys(partida && partida.jogadores || {}));
    const resultado = [];
    const vistos = new Set();
    function adicionar(id, ator, perfil) {
      if (!ator || participantes.has(id) || vistos.has(id) || ator.hidden || ator.alpha === 0 ||
          ator.streetballActor || !Number.isFinite(ator.x) || !Number.isFinite(ator.y)) return;
      vistos.add(id);
      resultado.push({ id, look: ator.look, x: ator.x, y: ator.y,
        z: Number.isFinite(ator.z) ? ator.z : 0,
        dir: ator.dir || 'down', moving: !!ator.moving,
        nome: perfil && perfil.apelido || '' });
    }
    const remotos = online.Remotos;
    for (const [id, ator] of remotos && remotos.lista ? remotos.lista(game.scene) : []) {
      adicionar(id, ator, perfis.get(id));
    }
    adicionar(local && local.id || 'local', game.player, local);
    return resultado;
  }

  DL.SB3DPlateia = { lista };
})();
