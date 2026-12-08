/* Reserva a quadra na movimentação local da praça enquanto há partida.
   Não altera o mapa, a física do basquete nem as posições recebidas pela rede. */
(function () {
  'use strict';
  const root = typeof window !== 'undefined' ? window : globalThis;
  const DL = root.DL = root.DL || {};
  const estados = new WeakMap();
  const valido = (a) => a && [a.x0, a.y0, a.x1, a.y1].every(Number.isFinite) && a.x1 > a.x0 && a.y1 > a.y0;
  // O Scene testa os pés como uma caixa de 10 x 3.5, de y-4 até y-0.5.
  const dentro = (a, x, y) => x + 5 > a.x0 && x - 5 < a.x1 && y - 0.5 > a.y0 && y - 4 < a.y1;

  function cruza(a, x0, y0, x1, y1) {
    // Segmento contra o retângulo expandido pelos pés: também bloqueia passos
    // grandes que terminariam do outro lado do alambrado sem tocá-lo.
    let entrada = 0, saida = 1;
    for (const [p, d, min, max] of [[x0, x1 - x0, a.x0 - 5 + 1e-6, a.x1 + 5 - 1e-6],
      [y0, y1 - y0, a.y0 + 0.5 + 1e-6, a.y1 + 4 - 1e-6]]) {
      if (Math.abs(d) < 1e-9) { if (p < min || p > max) return false; continue; }
      const t0 = (min - p) / d, t1 = (max - p) / d;
      entrada = Math.max(entrada, Math.min(t0, t1));
      saida = Math.min(saida, Math.max(t0, t1));
      if (entrada > saida) return false;
    }
    return true;
  }

  function limpar(game, chave = 'streetball') {
    if (!game) return;
    const estado = estados.get(game);
    if (!estado) return;
    if (chave !== null) {
      estado.areas.delete(chave);
      if (estado.areas.size) return;
    }
    estado.ativo = false;
    if (estado.scene.actorHits === estado.filtro) {
      if (estado.descritor) Object.defineProperty(estado.scene, 'actorHits', estado.descritor);
      else delete estado.scene.actorHits;
    }
    estados.delete(game);
  }

  function retirar(estado) {
    const p = estado.player, sc = estado.scene;
    for (const a of estado.areas.values()) retirarArea(estado, p, sc, a);
  }

  function retirarArea(estado, p, sc, a) {
    if (!dentro(a, p.x, p.y)) return;
    const livre = (x, y) => ![...estado.areas.values()].some((area) => dentro(area, x, y)) && (typeof sc.hits !== 'function' || !sc.hits(x, y));
    const baseY = Math.max(a.y0 + 8, Math.min(a.y1 - 8, p.y));
    const candidatos = [];
    // Calçada leste; a distância evita deixar o visitante em cima dos spots.
    for (const dx of [36, 20, 52]) {
      candidatos.push([a.x1 + dx, baseY]);
      for (let dy = 16; dy <= a.y1 - a.y0; dy += 16) {
        for (const s of [-1, 1]) {
          const y = baseY + dy * s;
          if (y >= a.y0 + 8 && y <= a.y1 - 8) candidatos.push([a.x1 + dx, y]);
        }
      }
    }
    // Só usa outro lado se a calçada leste estiver bloqueada.
    candidatos.push([p.x, a.y1 + 20], [a.x0 - 12, p.y], [p.x, a.y0 - 12]);
    const destino = candidatos.find(([x, y]) => livre(x, y));
    if (!destino) return;
    p.x = destino[0]; p.y = destino[1]; p.vx = 0; p.vy = 0; p.moving = false;
  }

  function atualizar(game, emPartidaSemMim, area, chave = 'streetball') {
    if (!game) return;
    const sc = game.scene, p = game.player;
    const mapa = sc && sc.world && sc.world.id || game.map && game.map.id;
    if (!sc || !p || (mapa && mapa !== 'praca')) { limpar(game, null); return; }
    if (!emPartidaSemMim || !valido(area)) { limpar(game, chave); return; }
    let estado = estados.get(game);
    if (estado && estado.scene !== sc) { limpar(game, null); estado = null; }
    if (!estado) {
      estado = { scene: sc, original: sc.actorHits,
        descritor: Object.getOwnPropertyDescriptor(sc, 'actorHits'), ativo: true, areas: new Map() };
      estado.filtro = function (ator, x, y) {
        for (const area of estado.areas.values()) {
          const saindo = estado.ativo && ator === estado.player && dentro(area, ator.x, ator.y) &&
            Math.min(x - area.x0 + 5, area.x1 + 5 - x, y - area.y0 - 0.5, area.y1 + 4 - y) <
            Math.min(ator.x - area.x0 + 5, area.x1 + 5 - ator.x, ator.y - area.y0 - 0.5, area.y1 + 4 - ator.y);
          if (estado.ativo && ator === estado.player && Number.isFinite(ator.x) && Number.isFinite(ator.y) &&
              !saindo && (dentro(area, x, y) || cruza(area, ator.x, ator.y, x, y))) return true;
        }
        return typeof estado.original === 'function' ? estado.original.call(this, ator, x, y) :
          typeof this.hits === 'function' ? this.hits(x, y) : false;
      };
      sc.actorHits = estado.filtro;
      estados.set(game, estado);
    }
    estado.player = p; estado.areas.set(chave, { ...area });
    retirar(estado);
  }

  const api = { atualizar, limpar };
  DL.StreetballPortao = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
