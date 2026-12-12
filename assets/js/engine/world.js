/* Venti Experience — mapas.
   Cada mapa é registrado com DL.registerMap({ ... }) num arquivo próprio em assets/js/maps/.
   O mapa é desenhado em texto: cada letra é um tile de 16 × 16 px.

     '#'  parede (bloqueia; a visão isométrica levanta a parede sozinha)
     '.'  piso de datacenter        ','  piso perfurado (corredor frio)
     '_'  carpete
     (mapas novos podem criar seus próprios pisos com DL.FLOORS['x'] = function (g, px, py, x, y) {...})

   Ideia inspirada no DataLab (world.js: buildWorld / add, sprites.js: renderStatic), mas genérica:
   o DataLab tinha um mapa fixo; aqui qualquer mapa vira o mesmo formato de "mundo". */
(function () {
  'use strict';
  const DL = window.DL, T = DL.T;

  // Aparência dos personagens (copiado do DataLab, world.js → DL.LOOKS.player).
  DL.LOOKS = {
    player: { skin: '#f2c8a0', hair: '#2a1c16', hairStyle: 'short', shirt: '#7c3aed', pants: '#232a36', shoes: '#eceff3', badge: '#ff7a17', lanyard: '#ffc285' },
  };

  /* ---------- pisos ---------- */
  // Quem pinta cada letra do mapa. Tiles que não estão aqui (e não são '#') usam o piso padrão.
  DL.FLOORS = {
    '.': (g, px, py) => DL.floorTile(g, px, py, false),
    ',': (g, px, py) => DL.floorTile(g, px, py, true),
    '_': (g, px, py, x, y) => DL.carpet(g, px, py, x, y),
  };
  // tiles que bloqueiam o passo; um mapa pode acrescentar os seus (ex.: lago.js: água, pista)
  const SOLID_TILES = (DL.SOLID_TILES = { '#': 1 });

  // O piso do mapa inteiro, desenhado uma vez num canvas (a cena o deita no chão isométrico).
  DL.renderFloor = function (w) {
    const c = DL.mk(w.W * T, w.H * T), g = c.getContext('2d');
    for (let y = 0; y < w.H; y++) {
      for (let x = 0; x < w.W; x++) {
        const ch = w.tiles[y * w.W + x];
        if (ch === '#') continue;
        (DL.FLOORS[ch] || DL.FLOORS['.'])(g, x * T, y * T, x, y);
      }
    }
    return c;
  };

  /* ---------- registro de mapas ---------- */
  DL.MAPS = {};
  DL.registerMap = function (def) {
    DL.MAPS[def.id] = def;
  };

  /* ---------- colisão: classificação dos objetos ----------
     Cada item cai em uma de quatro classes (DL.Colisao.classe):
       'decorativa'  não colide (tapete, decoração de parede...)
       'fina'        caixa própria em px (e.hit = [x0, y0, x1, y1] ou o legado e.bloco), fora da grade
       'grade'       ocupa os tiles inteiros do tw × th (o comportamento de sempre)
       'nenhuma'     solid: false sem caixa
     Ordem: e.colisao === 'decorativa' vence; depois e.hit/e.bloco; depois solid EXPLÍCITO; sem solid explícito,
     o catálogo de kinds conhecidos (só decorativos verificados); senão o padrão de sempre (sólido na grade).

     Duas grades: world.solid é a de NAVEGAÇÃO (NPCs, mapas que fazem busca nos tiles) e continua contando os
     sólidos finos (o NPC desvia do tile do poste, como antes); world.solidFisico é a do JOGADOR, sem os finos,
     que entram pela caixa exata (ver scene.js). */
  const Colisao = (DL.Colisao = DL.Colisao || {});
  // kinds que, sem solid explícito no mapa, nunca bloqueiam (lista fechada: nada de adivinhar por substring)
  Colisao.DECORATIVOS = Colisao.DECORATIVOS || new Set(['rug', 'tapete', 'decoracao-parede']);
  const rectOK = (r) => Array.isArray(r) && r.length === 4 && r.every(Number.isFinite) && r[2] > r[0] && r[3] > r[1];
  Colisao.classe = function (e, solidExplicito) {
    if (e.colisao === 'decorativa') return 'decorativa';
    if (rectOK(e.hit) || rectOK(e.bloco)) return 'fina';
    if (solidExplicito) return e.solid ? 'grade' : 'nenhuma';
    if (e.rug === true || Colisao.DECORATIVOS.has(e.kind)) return 'decorativa';
    return e.solid ? 'grade' : 'nenhuma';
  };
  Colisao.rect = (e) => (rectOK(e.hit) ? e.hit : rectOK(e.bloco) ? e.bloco : null);
  // caixa pequena (w × h px) centrada no footprint do objeto, onde os sprites assentam a base (px + 8, py + 8 num
  // tile): poste, lixeira, tronco. dx/dy deslocam em px do mundo quando o pé do sprite não é o centro
  // (ex.: poste da rua, um lado (-3.5, +3.5), o outro (+3, -3)). Retorna [x0, y0, x1, y1] para e.hit.
  Colisao.caixaBase = function (tx, ty, w, h, tw, th, dx, dy) {
    const cx = (tx + (tw || 1) / 2) * T + (dx || 0), cy = (ty + (th || 1) / 2) * T + (dy || 0);
    return [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2];
  };

  // Transforma a definição do mapa (texto + lista de objetos) no "mundo" que a cena entende.
  DL.buildMap = function (def) {
    const rows = def.tiles;
    const solidTiles = Object.assign({}, SOLID_TILES, def.solidTiles);
    const H = rows.length, W = Math.max(...rows.map((r) => r.length));
    const tiles = new Array(W * H), solid = new Uint8Array(W * H), solidFisico = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const ch = rows[y][x] || '#';
        tiles[y * W + x] = ch;
        if (solidTiles[ch]) solid[y * W + x] = solidFisico[y * W + x] = 1;
      }
    }

    const items = [], byId = {};
    // Fractional tile positions still cover integer cells; typed arrays silently ignore fractional indices.
    function marca(grade, e) {
      const x0 = Math.max(0, Math.floor(e.tx)), y0 = Math.max(0, Math.floor(e.ty));
      const x1 = Math.min(W, Math.ceil(e.tx + e.tw)), y1 = Math.min(H, Math.ceil(e.ty + e.th));
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) grade[y * W + x] = 1;
    }
    function blockItem(e) {
      const c = e._colisao;
      if (c === 'grade') { marca(solid, e); marca(solidFisico, e); }
      // sólido fino: o jogador colide só com a caixa; o NPC (tiles) segue desviando do tile, como antes
      else if (c === 'fina' && e.solid) marca(solid, e);
    }
    // Igual ao add() do DataLab: posição em pixels, ordem de desenho e tiles bloqueados.
    function add(o) {
      const explicito = typeof o.solid === 'boolean';
      const e = Object.assign({ tw: 1, th: 1, seed: items.length * 7 + 3, state: 'ok', solid: true }, o);
      e._colisao = Colisao.classe(e, explicito);
      if (e._colisao === 'decorativa') e.solid = false;
      e.px = e.tx * T;
      e.py = e.ty * T;
      e.sortY = e.py + e.th * T;
      blockItem(e);
      DL.itemGeom(e);
      if (e.id) byId[e.id] = e;
      items.push(e);
      world.version = (world.version || 0) + 1;
      return e;
    }

    // a sala (para a luz do teto): o retângulo de piso, ou as salas que o mapa informar
    let rooms = def.rooms;
    if (!rooms) {
      let x0 = W, y0 = H, x1 = -1, y1 = -1;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (tiles[y * W + x] !== '#') { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      rooms = x1 >= 0 ? [{ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }] : [];
    }

    // índice espacial das caixas finas (por tile), refeito só quando os itens mudam
    let indice = null, indiceVersao = -1;
    function caixasFinas() {
      if (indice && indiceVersao === world.version) return indice;
      indice = new Map(); indiceVersao = world.version;
      for (const e of items) {
        if (e._colisao !== 'fina') continue;
        const r = Colisao.rect(e);
        if (!r) continue;
        const box = { x: r[0], y: r[1], w: r[2] - r[0], h: r[3] - r[1], item: e, kind: e.kind || null, id: e.id || null, tipo: 'fina' };
        for (let ty = Math.floor(r[1] / T); ty <= Math.floor((r[3] - 0.001) / T); ty++) {
          for (let tx = Math.floor(r[0] / T); tx <= Math.floor((r[2] - 0.001) / T); tx++) {
            const k = ty * W + tx;
            if (!indice.has(k)) indice.set(k, []);
            indice.get(k).push(box);
          }
        }
      }
      return indice;
    }
    const sobrepoe = (b, x, y, w, h) => x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + h > b.y;

    const sp = def.spawn || [Math.floor(W / 2), Math.floor(H / 2)];
    const world = {
      id: def.id, W, H, tiles, solid, solidFisico, items, byId, rooms, version: 1,
      spawn: { x: sp[0] * T + 8, y: sp[1] * T + 10 },
      // portas para outros mapas (para as próximas partes): [{ tx, ty, to: 'rua', spawn: [x, y] }]
      portals: def.portals || [],
      add,
      remove(e) {
        const i = items.indexOf(e);
        if (i >= 0) items.splice(i, 1);
        if (e.id) delete byId[e.id];
        if (e._colisao === 'grade' || e._colisao === 'fina' || e.solid) {
          for (let k = 0; k < solid.length; k++) solid[k] = solidFisico[k] = solidTiles[tiles[k]] ? 1 : 0;
          for (const item of items) blockItem(item);
        }
        world.version++;
      },
      // Caixa sólida (px do mundo) que encosta no retângulo x, y, w, h: { x, y, w, h, tipo, item?, kind?, id? } ou null.
      // Considera os tiles sólidos da grade física e as caixas finas; decorativos nunca.
      collisionAt(x, y, w, h) {
        w = w || 0; h = h || 0;
        const tx0 = Math.floor(x / T), ty0 = Math.floor(y / T);
        const tx1 = Math.floor((x + w - (w ? 0.001 : 0)) / T), ty1 = Math.floor((y + h - (h ? 0.001 : 0)) / T);
        const idx = caixasFinas();
        for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
          if (tx < 0 || ty < 0 || tx >= W || ty >= H) return { x: tx * T, y: ty * T, w: T, h: T, tipo: 'borda' };
          const k = ty * W + tx;
          if (solidFisico[k]) {
            const dono = items.find((e) => e._colisao === 'grade' && tx >= Math.floor(e.tx) && tx < Math.ceil(e.tx + e.tw) &&
              ty >= Math.floor(e.ty) && ty < Math.ceil(e.ty + e.th));
            return { x: tx * T, y: ty * T, w: T, h: T, tipo: dono ? 'grade' : 'tile', item: dono || null,
              kind: dono ? dono.kind || null : null, id: dono ? dono.id || null : null };
          }
          for (const b of idx.get(k) || []) if (sobrepoe(b, x, y, w, h) || (!w && !h && x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h)) return b;
        }
        return null;
      },
      // Todas as caixas de colisão (px do mundo), para o modo debug: tiles sólidos, itens na grade, caixas finas,
      // decorativos e solid:false (tipos 'decorativa'/'nenhuma': só para desenhar, não colidem). Sob demanda.
      collisionBoxes() {
        const out = [];
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          if (solidTiles[tiles[y * W + x]]) out.push({ x: x * T, y: y * T, w: T, h: T, tipo: 'tile', item: null, kind: null, id: null });
        }
        for (const e of items) {
          const r = Colisao.rect(e);
          if (!r) {
            // footprint REAL na grade: tiles inteiros, como a física arredonda (ver marca)
            const x0 = Math.floor(e.tx), y0 = Math.floor(e.ty), x1 = Math.ceil(e.tx + e.tw), y1 = Math.ceil(e.ty + e.th);
            out.push({ x: x0 * T, y: y0 * T, w: (x1 - x0) * T, h: (y1 - y0) * T, tipo: e._colisao, item: e, kind: e.kind || null, id: e.id || null });
          } else {
            out.push({ x: r[0], y: r[1], w: r[2] - r[0], h: r[3] - r[1], tipo: e._colisao, item: e, kind: e.kind || null, id: e.id || null });
          }
        }
        return out;
      },
    };
    for (const o of def.items || []) add(Object.assign({}, o));
    // objetos "em cima" de outro (ex.: caixa sobre a bancada): host: 'ID-DA-MESA'
    for (const e of items) if (typeof e.host === 'string') e.host = byId[e.host];
    world.version = 1;
    return world;
  };
})();
