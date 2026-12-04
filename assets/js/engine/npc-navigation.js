/* Venti Experience — navegação de NPCs (DL.NpcNavigation).
   Um motor só para todos os mapas: A* num grid de 16 px que respeita a colisão real (scene.hits, os "pés"
   10 × 4 px), rota em cache por ator/destino, afastamento entre personagens (jogador incluído),
   desvio de quem está parado, "dar passagem" quando dois se encontram num corredor e recuperação de
   quem ficou preso dentro de parede/móvel.

   CONTRATO
     const nav = new DL.NpcNavigation(scene, opcoes?)
     nav.begin(dt)                          uma vez por quadro, antes de mover alguém
     nav.move(actor, {x, y}, speed, dt?)    px do mundo, speed em px/s → 'moving' | 'arrived' | 'blocked' | 'unreachable'
     nav.stop(actor)                        para o ator (moving = false) e esquece a rota
     nav.forget(actor)                      apaga todo o estado do ator (ex.: saiu do mapa)
     nav.invalidate()                       refaz o grid (use se mudar scene.hits ou o mapa por fora)
     nav.info(actor)                        { status, goal:{x,y,adjusted}, path:[{x,y}], blockedFor }
     nav.blocks(actor, x, y)                true se pôr o ator em (x,y) invadir os pés de outro personagem (só dinâmico)
     nav.spawn(actor)                       opcional: posição inicial inválida (parede, fora do canWalk, em cima de
                                            outro) → reposiciona no nó livre mais perto (true se mexeu). Prefira spawns certos.
   RECUPERAÇÃO: se no move() o ator estiver numa posição inválida (spawn ruim, ou o mapa mudou embaixo dele),
   ele é reposicionado de uma vez no nó livre e vazio mais perto (até 2 tiles, de preferência na mesma região do
   destino), sem atravessar nada no caminho. Travado normal nunca teleporta: replaneja, cede ou espera (backoff).
   hidden = true: move() não mexe no ator e devolve 'blocked'.
   OPÇÕES: canWalk(x, y, actor) → boolean, além de scene.hits. Vale nos nós do grid (chamado com actor = null,
   então deve ser igual para todos), nos trechos entre nós, no passo a passo e na recuperação.
   Ex. na rua: { canWalk: (x, y) => at(x / T, y / T) === 'K' }.
   CORPO DINÂMICO: caixa dos pés 10 × 6 px por personagem (a de scene.hits tem 10 × 4; +2 px de folga na
   profundidade). Dois personagens se sobrepõem quando |dx| < 10 e |dy| < 6 (soma das meias-caixas). A caixa, e não
   um círculo de 12 px, deixa passar num corredor de 1 tile (16 px) ao lado de alguém sentado no tile vizinho
   (|dx| = 16 ou |dy| = 16) e permite fila/ultrapassagem bem próximas, sem nunca sobrepor os pés.
   Afastar-se é sempre permitido (quem já está sobreposto consegue sair). actor.navIgnore = true tira o ator
   dos obstáculos dinâmicos (ex.: figurante de cena). Sentados continuam sendo obstáculo.
   O construtor registra scene.npcNavigation = this.
   move() altera actor.x, y, dir, dist e moving. Não chama actor.tick() (quem integra chama).
   'moving'      seguindo a rota (ou esperando a vez de calcular uma rota — limite de CPU por quadro)
   'arrived'     chegou (ao ponto pedido ou, se ele era parede/móvel, ao ponto livre mais próximo: info().goal.adjusted)
   'blocked'     sem progresso há um tempo por causa de outro personagem; continua tentando a cada chamada
   'unreachable' não há caminho; nova tentativa só depois de um intervalo (backoff) ou se o destino mudar

   PRIORIDADE (opcional): actor.navPriority (número, padrão 0; o jogador vale 1000). Quem tem prioridade
   menor dá passagem (procura um "refúgio" fora da rota do outro). Empate: quem começou a navegar depois cede.
   Ninguém atravessa ninguém, com qualquer prioridade.
   Atores com hidden = true são ignorados (nem obstáculo, nem movidos). */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});
  const T = DL.T || 16;
  const SQ2 = Math.SQRT2;
  const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, SQ2], [1, -1, SQ2], [-1, 1, SQ2], [-1, -1, SQ2]];
  const DEFAULTS = {
    nodeY: 10,              // altura do "pé" dentro do tile (y = ty*16 + 10 → a caixa dos pés cabe inteira no tile)
    arriveDist: 1.5,        // px
    bodyW: 10,              // largura somada das meias-caixas dos pés (px): |dx| < bodyW e |dy| < bodyH = sobreposição
    bodyH: 6,
    separation: 1.6,        // afastamento suave começa abaixo de 1.6 × a caixa (distância normalizada)
    maxSearchesPerFrame: 6, // A* por quadro (todos os atores somados)
    maxNodes: 5000,         // nós expandidos por busca
    repathMin: 0.35,        // s mínimos entre dois replanejamentos do mesmo ator
    stuckAfter: 0.45,       // s sem progresso → tenta contornar / dar passagem
    blockedAfter: 1.2,      // s sem progresso → status 'blocked'
    unreachableBackoff: 1.5,
    gridCheckEvery: 0.5,    // s entre conferências de mudança no mapa (world.solid)
    occupiedCost: 10,       // custo extra de um tile com alguém parado
    movingCost: 2,          // custo extra de um tile com alguém andando
    avoidTime: 2.5,         // s que um personagem parado fica "bloqueando" o tile no replanejamento
    refugeTime: 5,          // s máximos esperando num refúgio
  };
  const dirOf = DL.dirOf || ((dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down'));

  class NpcNavigation {
    constructor(scene, opts) {
      this.sc = scene;
      this.o = Object.assign({}, DEFAULTS, opts);
      this.canWalk = typeof this.o.canWalk === 'function' ? this.o.canWalk : null;
      if (scene) scene.npcNavigation = this;
      this.st = new WeakMap();
      this.prev = new WeakMap();
      this.vel = new Map();
      this.actors = [];
      this.occ = new Map();
      this.foot = new Map();
      this.now = 0; this.dt = 1 / 60; this.frame = 0; this.budget = this.o.maxSearchesPerFrame;
      this.gen = 0; this.walk = null; this.nextId = 1; this.begun = false;
      this.stats = { searches: 0, frameSearches: 0, expanded: 0, rebuilds: 0 };
    }

    /* ---------------- grid ---------------- */
    invalidate() { this.walk = null; }
    _free(x, y, a) { return !this.sc.hits(x, y) && (!this.canWalk || !!this.canWalk(x, y, a || null)); }
    _checksum(a) { let s = a.length | 0; for (let i = 0; i < a.length; i++) if (a[i]) s = (s * 31 + i) | 0; return s; }
    _grid() {
      const sc = this.sc, w = sc.world, W = w.W, H = w.H, oy = this.o.nodeY;
      const walk = new Uint8Array(W * H);
      for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) walk[ty * W + tx] = this._free(tx * T + 8, ty * T + oy, null) ? 1 : 0;
      this.walk = walk; this.W = W; this.H = H; this.worldRef = w; this.ver = w.version;
      // regiões conectadas (mesma vizinhança do A*): destino noutra região = 'unreachable' sem gastar A*
      const comp = new Int32Array(W * H).fill(-1); let c = 0;
      for (let i = 0; i < W * H; i++) {
        if (!walk[i] || comp[i] >= 0) continue;
        const q = [i]; comp[i] = c;
        while (q.length) {
          const cur = q.pop(), cx = cur % W, cy = (cur / W) | 0;
          for (const [dx, dy] of DIRS) {
            const nx = cx + dx, ny = cy + dy;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H || !walk[ny * W + nx] || comp[ny * W + nx] >= 0) continue;
            if (dx && dy && (!walk[cy * W + nx] || !walk[ny * W + cx])) continue;
            comp[ny * W + nx] = c; q.push(ny * W + nx);
          }
        }
        c++;
      }
      this.comp = comp;
      this.sum = this._checksum(w.solid); this.lastCheck = this.now; this.gen++; this.stats.rebuilds++;
      const n = W * H;
      if (!this.gScore || this.gScore.length !== n) {
        this.gScore = new Float64Array(n); this.parent = new Int32Array(n); this.seen = new Uint32Array(n); this.closed = new Uint32Array(n); this.searchId = 0;
      }
    }
    _ensureGrid() {
      const w = this.sc.world;
      if (!this.walk || w !== this.worldRef || w.version !== this.ver) return this._grid();
      if (this.now - this.lastCheck >= this.o.gridCheckEvery) {
        this.lastCheck = this.now;
        if (this._checksum(w.solid) !== this.sum) this._grid();
      }
    }
    _ok(tx, ty) { return tx >= 0 && ty >= 0 && tx < this.W && ty < this.H && this.walk[ty * this.W + tx] === 1; }
    _nx(idx) { return (idx % this.W) * T + 8; }
    _ny(idx) { return Math.floor(idx / this.W) * T + this.o.nodeY; }
    _tile(x, y) { return [Math.floor(x / T), Math.floor((y - 2) / T)]; }
    _idxAt(x, y) { const [tx, ty] = this._tile(x, y); return tx < 0 || ty < 0 || tx >= this.W || ty >= this.H ? -1 : ty * this.W + tx; }
    // o tile andável mais perto de (tx,ty), até r tiles; filtro opcional
    _nearest(tx, ty, r, filter, fx, fy) {
      let best = -1, bd = Infinity;
      for (let k = 0; k <= r; k++) {
        for (let dy = -k; dy <= k; dy++) for (let dx = -k; dx <= k; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== k) continue;
          const x = tx + dx, y = ty + dy;
          if (!this._ok(x, y)) continue;
          const idx = y * this.W + x;
          if (filter && !filter(idx)) continue;
          const d = fx == null ? dx * dx + dy * dy : (this._nx(idx) - fx) ** 2 + (this._ny(idx) - fy) ** 2;
          if (d < bd) { bd = d; best = idx; }
        }
        if (best >= 0) return best;
      }
      return -1;
    }
    // linha livre para a caixa dos pés (amostras a cada 2 px)
    // linha livre para o encurtamento da rota: estática + sem passar por quem está parado nem pelos tiles evitados
    _losPlan(x0, y0, x1, y1, a, avoid) {
      if (!this._los(x0, y0, x1, y1)) return false;
      const still = (this._liveNow || this.actors).filter((b) => b !== a && this._still(b));
      if (!still.length && !avoid) return true;
      const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 2);
      for (let k = 1; k <= n; k++) {
        const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n;
        if (avoid && avoid.has(this._idxAt(x, y))) return false;
        for (const b of still) if (this._pen(x, y, b) > 0 && this._pen(x, y, b) > this._pen(x0, y0, b)) return false;
      }
      return true;
    }
    _los(x0, y0, x1, y1) { // (this._who = ator atual, para o canWalk)
      const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 2);
      for (let i = 1; i <= n; i++) { const t = i / n; if (!this._free(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, this._who)) return false; }
      return true;
    }

    /* ---------------- quadro ---------------- */
    begin(dt) {
      dt = Math.max(0, Math.min(Number(dt) || 0, 0.1));
      this.begun = true; this.dt = dt; this.now += dt; this.frame++;
      this.budget = this.o.maxSearchesPerFrame; this.stats.frameSearches = 0;
      this._ensureGrid();
      const sc = this.sc, list = [];
      this.actors = this._live(list);
      this.vel.clear(); this.occ.clear();
      for (const a of list) {
        const p = this.prev.get(a);
        this.vel.set(a, p && dt > 0 ? { vx: (a.x - p.x) / dt, vy: (a.y - p.y) / dt } : { vx: 0, vy: 0 });
        this.prev.set(a, { x: a.x, y: a.y });
        const idx = this._idxAt(a.x, a.y);
        if (idx >= 0) { const v = this.vel.get(a), e = this.occ.get(idx); const mov = Math.hypot(v.vx, v.vy) > 4; this.occ.set(idx, { a, moving: e ? e.moving && mov : mov }); }
      }
      // "pegada" de quem está parado: todo nó cuja caixa dos pés invadiria a dele (inclui tiles vizinhos)
      this.foot.clear();
      for (const b of list) {
        if (!this._still(b)) continue;
        const [tx, ty] = this._tile(b.x, b.y);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const x = tx + dx, y = ty + dy;
          if (x < 0 || y < 0 || x >= this.W || y >= this.H) continue;
          const i = y * this.W + x;
          if (this._pen(this._nx(i), this._ny(i), b) > 0) this.foot.set(i, b);
        }
      }
    }
    _live(list) {
      const sc = this.sc;
      for (const d of sc.drawables || []) if (d instanceof DL.Actor && !d.hidden && !d.navIgnore) list.push(d);
      if (sc.player && !sc.player.hidden && !sc.player.navIgnore && list.indexOf(sc.player) < 0) list.push(sc.player);
      return list;
    }
    // profundidade da sobreposição entre os pés em (x,y) e os de b (0 = livre)
    _pen(x, y, b) {
      const px = this.o.bodyW - Math.abs(x - b.x), py = this.o.bodyH - Math.abs(y - b.y);
      return px > 0 && py > 0 ? Math.min(px / this.o.bodyW, py / this.o.bodyH) : 0;
    }
    // API para o jogador (scene.moveActor): invadiria os pés de alguém? Afastar-se nunca bloqueia.
    blocks(a, x, y) {
      for (const b of this._live([])) {
        if (b === a) continue;
        const p1 = this._pen(x, y, b);
        if (p1 > 0 && p1 > this._pen(a.x, a.y, b) - 1e-6) return true;
      }
      return false;
    }
    // posição inicial inválida (parede, fora do canWalk ou em cima de alguém) → tile livre mais perto
    spawn(a) {
      if (!this.walk) this._grid();
      this._who = a;
      if (this._free(a.x, a.y, a) && !this.blocks(a, a.x, a.y) && !this._live([]).some((b) => b !== a && this._pen(a.x, a.y, b) > 0)) return false;
      const [tx, ty] = this._tile(a.x, a.y), others = this._live([]).filter((b) => b !== a);
      const n = this._nearest(tx, ty, 10, (i) => others.every((b) => this._pen(this._nx(i), this._ny(i), b) === 0), a.x, a.y);
      if (n < 0) return false;
      a.x = this._nx(n); a.y = this._ny(n); this.prev.set(a, { x: a.x, y: a.y });
      const s = this.st.get(a); if (s) s.path = null;
      return true;
    }
    _s(a) {
      let s = this.st.get(a);
      if (!s) { s = { id: this.nextId++, status: 'moving', path: null, pi: 0, stuckT: 0, lastPlan: -9, unreachUntil: 0, avoid: null, avoidUntil: 0, refuge: null }; this.st.set(a, s); }
      return s;
    }
    _still(b) { const v = this.vel.get(b); return !v || Math.hypot(v.vx, v.vy) <= 4; }
    _prio(a) { return a.navPriority != null ? a.navPriority : a === this.sc.player ? 1000 : 0; }
    _yields(a, b) {
      const pa = this._prio(a), pb = this._prio(b);
      if (pa !== pb) return pa < pb;
      const sb = this.st.get(b);
      return !sb || this._s(a).id > sb.id;
    }
    info(a) { const s = this.st.get(a); return s ? { status: s.status, goal: s.goal && { x: s.goal.x, y: s.goal.y, adjusted: s.goal.adjusted }, path: s.path ? s.path.slice(s.pi) : [], blockedFor: s.stuckT } : null; }
    stop(a) { const s = this.st.get(a); if (s) { s.path = null; s.refuge = null; s.contactMotion = null; s.contactWait = 0; s.contactHold = null; s.stuckT = 0; } a.moving = false; }
    forget(a) { this.st.delete(a); this.prev.delete(a); a.moving = false; }

    _regionOf(a) {
      const i = this._idxAt(a.x, a.y);
      if (i >= 0 && this.walk[i]) return this.comp[i];
      const [tx, ty] = this._tile(a.x, a.y), n = this._nearest(tx, ty, 1, null, a.x, a.y);
      return n >= 0 ? this.comp[n] : -1;
    }
    _resolveGoal(x, y) {
      const [tx, ty] = this._tile(x, y);
      if (this._free(x, y, this._who)) {
        if (this._ok(tx, ty)) return { x, y, idx: ty * this.W + tx, adjusted: false };
        const c0 = this._who ? this._regionOf(this._who) : -1;
        const n = this._nearest(tx, ty, 2, (i) => (c0 < 0 || this.comp[i] === c0) && this._los(this._nx(i), this._ny(i), x, y), x, y);
        if (n >= 0) return { x, y, idx: n, adjusted: false };
      }
      // ponto livre mais perto, de preferência na mesma região de quem anda (não "do outro lado da parede")
      const c = this._who ? this._regionOf(this._who) : -1;
      let n = c >= 0 ? this._nearest(tx, ty, 10, (i) => this.comp[i] === c, x, y) : -1;
      if (n < 0) n = this._nearest(tx, ty, 10, null, x, y);
      return n < 0 ? null : { x: this._nx(n), y: this._ny(n), idx: n, adjusted: true };
    }

    /* ---------------- A* ---------------- */
    _astar(s, g, avoid, self) {
      const W = this.W, walk = this.walk, gs = this.gScore, par = this.parent, seen = this.seen, closed = this.closed, o = this.o;
      const id = ++this.searchId;
      if (id >= 0xfffffff0) { seen.fill(0); closed.fill(0); this.searchId = 1; }
      const sid = this.searchId, gx = g % W, gy = (g / W) | 0;
      const h = (i) => { const dx = Math.abs(i % W - gx), dy = Math.abs(((i / W) | 0) - gy); return dx + dy + (SQ2 - 2) * Math.min(dx, dy); };
      const heap = [], hf = [];
      const push = (i, f) => {
        let k = heap.length; heap.push(i); hf.push(f);
        while (k > 0) { const p = (k - 1) >> 1; if (hf[p] <= f) break; heap[k] = heap[p]; hf[k] = hf[p]; k = p; }
        heap[k] = i; hf[k] = f;
      };
      const pop = () => {
        const top = heap[0], li = heap.pop(), lf = hf.pop();
        if (heap.length) {
          let k = 0; const n = heap.length;
          for (;;) { let c = 2 * k + 1; if (c >= n) break; if (c + 1 < n && hf[c + 1] < hf[c]) c++; if (hf[c] >= lf) break; heap[k] = heap[c]; hf[k] = hf[c]; k = c; }
          heap[k] = li; hf[k] = lf;
        }
        return top;
      };
      seen[s] = sid; gs[s] = 0; par[s] = -1; push(s, h(s));
      let expanded = 0;
      while (heap.length) {
        const cur = pop();
        if (closed[cur] === sid) continue;
        closed[cur] = sid;
        if (cur === g) {
          const out = []; for (let i = g; i >= 0; i = par[i]) out.push(i);
          this.stats.expanded += expanded;
          return out.reverse();
        }
        if (++expanded > o.maxNodes) break;
        const cx = cur % W, cy = (cur / W) | 0;
        for (const [dx, dy, c] of DIRS) {
          const nx = cx + dx, ny = cy + dy;
          if (!this._ok(nx, ny)) continue;
          if (dx && dy && (!this._ok(cx + dx, cy) || !this._ok(cx, cy + dy))) continue; // sem cortar cantos
          const ni = ny * W + nx;
          if (closed[ni] === sid) continue;
          if (avoid && ni !== g && avoid.has(ni)) continue;
          let cost = c;
          if (ni !== g) {
            const f = this.foot.get(ni), e = this.occ.get(ni);
            if (f && f !== self) cost += o.occupiedCost;
            else if (e && e.a !== self) cost += e.moving ? o.movingCost : o.occupiedCost;
          }
          const ng = gs[cur] + cost;
          if (seen[ni] !== sid || ng < gs[ni]) { seen[ni] = sid; gs[ni] = ng; par[ni] = cur; push(ni, ng + h(ni)); }
        }
      }
      this.stats.expanded += expanded;
      return null;
    }
    _plan(a, s, goal) {
      if (this.budget <= 0) return 'wait';
      this.budget--; this.stats.searches++; this.stats.frameSearches++;
      s.lastPlan = this.now;
      let start = this._idxAt(a.x, a.y);
      const [tx, ty] = this._tile(a.x, a.y);
      if (start < 0 || !this.walk[start]) start = this._nearest(tx, ty, 3, null, a.x, a.y);
      if (start < 0) return false;
      if (this.comp[start] !== this.comp[goal.idx]) { this.budget++; this.stats.searches--; this.stats.frameSearches--; return false; }
      const avoid = s.avoid && this.now < s.avoidUntil ? s.avoid : null;
      if (avoid) avoid.delete(start);
      const ids = this._astar(start, goal.idx, avoid, a);
      if (!ids) return false;
      const pts = ids.map((i) => ({ x: this._nx(i), y: this._ny(i) }));
      const last = pts[pts.length - 1];
      if (last.x !== goal.x || last.y !== goal.y) {
        if (pts.length > 1 && this._los(pts[pts.length - 2].x, pts[pts.length - 2].y, goal.x, goal.y)) pts[pts.length - 1] = { x: goal.x, y: goal.y };
        else pts.push({ x: goal.x, y: goal.y });
      }
      // encurta a rota: pula nós enquanto houver linha livre (no máx. 10 adiante)
      const out = [];
      let ax = a.x, ay = a.y, i = 0;
      while (i < pts.length) {
        let j = i;
        while (j + 1 < pts.length && j + 1 - i < 10 && this._losPlan(ax, ay, pts[j + 1].x, pts[j + 1].y, a, avoid)) j++;
        if (j === i && i === 0 && pts.length > 1 && Math.hypot(pts[0].x - ax, pts[0].y - ay) < 3) j = 0;
        out.push(pts[j]); ax = pts[j].x; ay = pts[j].y; i = j + 1;
      }
      s.path = out; s.pi = 0; s.gen = this.gen; s.pathGoal = goal; s.want = false; s.tiles = null;
      return true;
    }
    // tiles por onde a rota restante passa (para o "refúgio" de quem dá passagem)
    _routeTiles(b) {
      const set = new Set(), sb = this.st.get(b);
      const add = (x, y) => { const i = this._idxAt(x, y); if (i >= 0) set.add(i); };
      add(b.x, b.y);
      if (sb && sb.path && sb.pi < sb.path.length) {
        let px = b.x, py = b.y;
        for (let k = sb.pi; k < sb.path.length; k++) {
          const p = sb.path[k], d = Math.hypot(p.x - px, p.y - py), n = Math.max(1, Math.ceil(d / 4));
          for (let t = 1; t <= n; t++) add(px + (p.x - px) * t / n, py + (p.y - py) * t / n);
          px = p.x; py = p.y;
        }
      } else {
        const v = this.vel.get(b) || { vx: 0, vy: 0 }, sp = Math.hypot(v.vx, v.vy);
        if (sp > 1) for (let t = 0; t <= 6 * T; t += 4) add(b.x + v.vx / sp * t, b.y + v.vy / sp * t);
      }
      return set;
    }
    _refuge(a, s, blocker) {
      const route = this._routeTiles(blocker), W = this.W;
      const start = this._idxAt(a.x, a.y);
      if (start < 0) return null;
      const q = [start], dist = new Map([[start, 0]]);
      while (q.length && dist.size < 400) {
        const cur = q.shift(), cx = cur % W, cy = (cur / W) | 0;
        if (cur !== start && !route.has(cur) && !this.occ.has(cur)) {
          // longe o bastante da rota: nenhum vizinho em linha reta dela a menos de "personal"
          return { x: this._nx(cur), y: this._ny(cur), idx: cur, adjusted: true, from: blocker, until: this.now + this.o.refugeTime };
        }
        for (const [dx, dy] of DIRS.slice(0, 4)) {
          const nx = cx + dx, ny = cy + dy;
          if (!this._ok(nx, ny)) continue;
          const ni = ny * W + nx;
          if (dist.has(ni)) continue;
          const e = this.occ.get(ni);
          if (e && e.a !== a) continue;
          dist.set(ni, dist.get(cur) + 1); q.push(ni);
        }
      }
      return null;
    }

    /* ---------------- movimento ---------------- */
    _done(a, s, status) { a.moving = false; s.status = status; return status; }
    _step(a, dx, dy) {
      const ox = a.x, oy = a.y;
      if (this._sweep(a, dx, dy) && !this._dynFree(a, a.x + dx, a.y + dy)) { a.x += dx; a.y += dy; }
      else if (dx && this._sweep(a, dx, 0) && !this._dynFree(a, a.x + dx, a.y)) a.x += dx;
      else if (dy && this._sweep(a, 0, dy) && !this._dynFree(a, a.x, a.y + dy)) a.y += dy;
      const mx = a.x - ox, my = a.y - oy, m = Math.hypot(mx, my);
      if (m > 0.01) a.dist = (a.dist || 0) + m;
      if (m > 0.08) {
        const next = dirOf(mx, my);
        const state = this._s(a);
        if (next === a.dir) state.faceCandidate = null;
        else if (state.faceCandidate !== next) { state.faceCandidate = next; state.faceSince = this.now; }
        else if (this.now - state.faceSince >= 0.16) { a.dir = next; state.faceCandidate = null; }
      }
      a.moving = m > 0.05;
      return m;
    }
    // o trajeto do passo inteiro livre (não só o ponto final: evita raspar a ponta de uma quina)
    // Num passo menor que a caixa dos pés (10 × 3,5), a área varrida = união das caixas em: fim, só-x e só-y
    // (o início já é livre). Passos maiores são divididos em pedaços de até 1 px.
    _sweep(a, dx, dy) {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
      let x = a.x, y = a.y;
      const sx = dx / n, sy = dy / n;
      for (let i = 0; i < n; i++) {
        if (!this._free(x + sx, y + sy, a) || (sx && sy && (!this._free(x + sx, y, a) || !this._free(x, y + sy, a)))) return false;
        x += sx; y += sy;
      }
      return true;
    }
    // ninguém entra no espaço pessoal de outro; afastar-se é sempre permitido
    _dynFree(a, x, y) {
      for (const b of this._liveNow || this.actors) {
        if (b === a) continue;
        const p1 = this._pen(x, y, b);
        if (p1 > 0 && p1 > this._pen(a.x, a.y, b) - 1e-6) return b;
      }
      return null;
    }
    // Posição inválida (spawn ruim ou o mundo mudou embaixo do ator): reposiciona de uma vez num nó livre
    // e sem ninguém, até 2 tiles, preferindo a mesma região do destino. Não percorre parede nem pessoas.
    // Não é usado para "travado" normal (esse replaneja/cede/espera).
    _recover(a, s, goalIdx) {
      const [tx, ty] = this._tile(a.x, a.y), others = this.actors.filter((b) => b !== a);
      const clear = (i) => others.every((b) => this._pen(this._nx(i), this._ny(i), b) === 0);
      const want = goalIdx != null && goalIdx >= 0 ? this.comp[goalIdx] : -1;
      let n = want >= 0 ? this._nearest(tx, ty, 2, (i) => this.comp[i] === want && clear(i), a.x, a.y) : -1;
      if (n < 0) n = this._nearest(tx, ty, 2, clear, a.x, a.y);
      if (n < 0) return this._done(a, s, 'blocked');
      a.x = this._nx(n); a.y = this._ny(n); a.moving = false;
      this.prev.set(a, { x: a.x, y: a.y });
      s.path = null; s.want = true; s.stuckT = 0; s.recovered = (s.recovered || 0) + 1;
      return this._done(a, s, 'moving');
    }

    move(a, target, speed, dt) {
      if (!this.begun) this.begin(dt == null ? 1 / 60 : dt);
      if (dt == null) dt = this.dt;
      const o = this.o, s = this._s(a);
      this._who = a;
      this._liveNow = this._live([]); // lista viva: quem apareceu depois do begin() já conta
      if (a.hidden) return this._done(a, s, 'blocked'); // oculto: nunca é movido
      if (!target || !isFinite(target.x) || !isFinite(target.y)) return this._done(a, s, 'unreachable');
      // destino: só recalcula a rota se mudou de tile; mexidas pequenas ajustam o último ponto
      if (s.tx !== target.x || s.ty !== target.y || !s.goal || s.goalGen !== this.gen) {
        const g = this._resolveGoal(target.x, target.y);
        const sameTile = s.goal && g && g.idx === s.goal.idx && s.goalGen === this.gen;
        s.tx = target.x; s.ty = target.y; s.goalGen = this.gen;
        if (!sameTile) { s.want = true; s.unreachUntil = 0; s.refuge = null; s.contactMotion = null; s.contactWait = 0; s.contactHold = null; s.stuckT = 0; }
        else if (s.path && s.pathGoal === s.goal && s.path.length) { s.path[s.path.length - 1] = { x: g.x, y: g.y }; s.pathGoal = g; }
        s.goal = g;
      }
      if (!s.goal) return this._done(a, s, 'unreachable');
      if (!this._free(a.x, a.y, a)) return this._recover(a, s, s.goal.idx);
      const g = s.goal;
      if (Math.hypot(g.x - a.x, g.y - a.y) <= o.arriveDist) {
        if (this._free(g.x, g.y, a) && !this._dynFree(a, g.x, g.y)) { a.x = g.x; a.y = g.y; }
        s.path = null; s.refuge = null; s.stuckT = 0;
        return this._done(a, s, 'arrived');
      }
      if (this.now < s.unreachUntil) return this._done(a, s, 'unreachable');

      // refúgio (dando passagem): solta quando o outro passou ou o tempo acabou
      if (s.refuge) {
        const b = s.refuge.from, sb = this.st.get(b);
        const gone = b.hidden || this.actors.indexOf(b) < 0 || this.now > s.refuge.until ||
          (Math.hypot(b.x - a.x, b.y - a.y) > 2.5 * T && !this._routeTiles(b).has(this._idxAt(a.x, a.y))) ||
          (sb && (sb.status === 'arrived' || sb.status === 'unreachable'));
        if (gone) { s.refuge = null; s.want = true; }
      }
      const goal = s.refuge || g;
      if (s.refuge && Math.hypot(goal.x - a.x, goal.y - a.y) <= o.arriveDist + 1) { s.stuckT = 0; return this._done(a, s, 'blocked'); }

      // rota
      const stale = !s.path || s.pathGoal !== goal || s.gen !== this.gen || s.want;
      if (stale && (!s.path || this.now - s.lastPlan >= o.repathMin || s.pathGoal !== goal)) {
        const r = this._plan(a, s, goal);
        if (r === 'wait') { if (!s.path || s.pathGoal !== goal) return this._done(a, s, 'moving'); }
        else if (!r) {
          if (s.refuge) { s.refuge = null; return this._done(a, s, 'blocked'); }
          if (s.avoid && this.now < s.avoidUntil) { s.avoidUntil = 0; s.want = true; return this._done(a, s, 'blocked'); }
          s.path = null; s.unreachUntil = this.now + o.unreachableBackoff;
          return this._done(a, s, 'unreachable');
        }
      }
      if (!s.path) return this._done(a, s, 'moving');

      // segue o próximo ponto
      while (s.pi < s.path.length - 1 && Math.hypot(s.path[s.pi].x - a.x, s.path[s.pi].y - a.y) < 2) s.pi++;
      const wp = s.path[s.pi];
      let vx = wp.x - a.x, vy = wp.y - a.y;
      const dwp = Math.hypot(vx, vy) || 1;
      const reach = Math.min(speed * dt, dwp);
      vx = vx / dwp * speed; vy = vy / dwp * speed;
      // afastamento suave dos vizinhos
      let px = 0, py = 0;
      for (const b of this.actors) {
        if (b === a) continue;
        const dx = a.x - b.x, dy = a.y - b.y, dn = Math.hypot(dx / o.bodyW, dy / o.bodyH), d = Math.hypot(dx, dy);
        if (dn >= o.separation || d < 0.001) continue;
        const w = (o.separation - dn) / o.separation * (this._yields(a, b) ? 1 : 0.35);
        px += dx / d * w; py += dy / d * w;
      }
      vx += px * speed * 0.8; vy += py * speed * 0.8;
      const vm = Math.hypot(vx, vy);
      if (vm > speed) { vx = vx / vm * speed; vy = vy / vm * speed; }
      let mx = vx * dt, my = vy * dt;
      const ml = Math.hypot(mx, my);
      if (ml > reach && ml > 0) { mx = mx / ml * reach; my = my / ml * reach; }

      // não entra no espaço de ninguém: tenta desviar de lado (±45°, ±90°)
      let blocker = this._dynFree(a, a.x + mx, a.y + my);
      if (blocker) {
        let ok = false;
        for (const ang of [0.79, -0.79, 1.57, -1.57]) {
          const c = Math.cos(ang), sn = Math.sin(ang), rx = (mx * c - my * sn) * 0.7, ry = (mx * sn + my * c) * 0.7;
          if (this._sweep(a, rx, ry) && !this._dynFree(a, a.x + rx, a.y + ry)) { mx = rx; my = ry; ok = true; break; }
        }
        if (!ok) { mx = 0; my = 0; }
      }
      const nearContact = blocker || this._near(a, wp);
      if (s.contactHold) {
        const h = s.contactHold;
        const moved = h.actor.hidden || Math.hypot(h.actor.x - h.x, h.actor.y - h.y) >= 2;
        const newPath = Math.hypot(wp.x - h.wx, wp.y - h.wy) >= 4 && !this._dynFree(a, a.x + mx, a.y + my) && this._sweep(a, mx, my);
        if (moved || newPath || !nearContact) s.contactHold = null;
        else { mx = 0; my = 0; }
      }
      if (nearContact && !s.contactHold) {
        if (this.now < (s.contactWait || 0)) { mx = 0; my = 0; }
        else if (s.contactMotion && this.now - s.contactMotion.t < 0.5 &&
          mx * s.contactMotion.x + my * s.contactMotion.y < -0.01) {
          // As duas decisões se anulam: mantém a posição e deixa o A* escolher um desvio.
          mx = 0; my = 0; s.contactWait = this.now + 0.35; s.contactMotion = null; s.want = true;
          s.contactHold = { actor: nearContact, x: nearContact.x, y: nearContact.y, wx: wp.x, wy: wp.y };
        } else if (Math.hypot(mx, my) > 0.05) {
          s.contactMotion = { x: mx, y: my, t: this.now };
        }
      } else if (!nearContact) { s.contactMotion = null; s.contactWait = 0; s.contactHold = null; }
      if (mx || my) this._step(a, mx, my); else a.moving = false;

      // progresso = quanto chegou mais perto do ponto da rota (andar de lado/oscilar não conta)
      const expect = Math.min(speed * dt, dwp), gain = dwp - Math.hypot(wp.x - a.x, wp.y - a.y);
      if (expect > 0.01 && gain < expect * 0.3) s.stuckT += dt; else s.stuckT = Math.max(0, s.stuckT - dt * 2);
      if (s.stuckT > o.stuckAfter && this.now - s.lastPlan >= o.repathMin) {
        blocker = blocker || this._near(a, wp);
        if (blocker) {
          const bv = this.vel.get(blocker) || { vx: 0, vy: 0 }, sb = this.st.get(blocker);
          const bMoving = Math.hypot(bv.vx, bv.vy) > 4 && !(sb && sb.stuckT > o.blockedAfter);
          if (bMoving && this._yields(a, blocker)) {
            if (!s.refuge) { const r = this._refuge(a, s, blocker); if (r) { s.refuge = r; s.want = true; } }
          } else if (!bMoving) {
            // parado no caminho: replaneja como se o tile dele fosse parede (por um tempo)
            if (!s.avoid || this.now >= s.avoidUntil) s.avoid = new Set();
            const bi = this._idxAt(blocker.x, blocker.y);
            if (bi >= 0) s.avoid.add(bi);
            // todo mundo parado perto (grupos): tile e pegada viram "parede" por um tempo
            for (const [i, b] of this.foot) if (b !== a && Math.hypot(b.x - a.x, b.y - a.y) < 3 * T) s.avoid.add(i);
            for (const b of this.actors) if (b !== a && this._still(b) && Math.hypot(b.x - a.x, b.y - a.y) < 3 * T) { const i = this._idxAt(b.x, b.y); if (i >= 0) s.avoid.add(i); }
            s.avoid.delete(this._idxAt(a.x, a.y)); if (s.goal) s.avoid.delete(s.goal.idx);
            s.avoidUntil = this.now + o.avoidTime; s.want = true;
          }
          s.lastPlan = this.now; // backoff: tenta de novo daqui a repathMin
        } else {
          s.want = true; // preso em quina/parede: refaz a rota (com backoff de repathMin)
          s.lastPlan = Math.min(s.lastPlan, this.now - o.repathMin);
        }
      }
      if (s.refuge) return this._done2(a, s, 'blocked');
      return this._done2(a, s, s.stuckT > o.blockedAfter ? 'blocked' : 'moving');
    }
    _done2(a, s, status) { s.status = status; return status; }
    // quem está no caminho (à frente, perto)
    _near(a, wp) {
      const fx = wp.x - a.x, fy = wp.y - a.y, fl = Math.hypot(fx, fy) || 1;
      let best = null, bd = this.o.bodyW + 8;
      for (const b of this.actors) {
        if (b === a) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d < bd && (dx * fx + dy * fy) / fl > -2) { bd = d; best = b; }
      }
      return best;
    }
  }

  DL.NpcNavigation = NpcNavigation;
})();
