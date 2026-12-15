/* Venti Experience — cena: personagem (Actor), colisão e o laço do jogo.
   COPIADO do DataLab (assets/js/scene.js) e enxugado: ficaram o Actor (andar, piscar), a colisão
   por tiles com "deslizar nos cantos" e o laço update/render. Saíram NPCs, incidente e telemetria.
   O desenho (câmera isométrica) fica em iso.js, que completa esta classe. */
(function () {
  'use strict';
  const DL = window.DL, T = DL.T;

  class Actor {
    constructor(look, x, y, dir) {
      this.look = look;
      this.sheet = DL.makeSheet(look);
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.dir = dir || 'down';
      this.dist = 0;
      this.moving = false;
      this.pose = null;
      this.z = 0;
      this.sitting = null;
      this.blinkIn = 1.5 + Math.random() * 3;
      this.blinkT = 0;
    }
    tick(dt) {
      this.blinkIn -= dt;
      if (this.blinkIn <= 0) {
        this.blinkT = 0.13;
        this.blinkIn = 2.4 + Math.random() * 3.2;
      }
      if (this.blinkT > 0) this.blinkT -= dt;
    }
    frame() {
      // (emotes) dança/ação em andamento troca o quadro: assets/js/emotes/emotes-render.js
      const emote = DL.EmotesRender ? DL.EmotesRender.frame(this) : null;
      if (emote) return emote;
      if (!this.moving && this.pose && DL.charFrame) {
        const k = this.dir + '|' + this.pose + '|' + (this.blinkT > 0 ? 1 : 0);
        this._poseCache = this._poseCache || new Map();
        let img = this._poseCache.get(k);
        if (!img) { img = DL.charFrame(this.look, this.dir, this.pose, this.blinkT > 0); this._poseCache.set(k, img); }
        return img;
      }
      const f = this.sheet[this.dir];
      if (!this.moving) return this.blinkT > 0 ? f.blink : f.idle;
      return f.walk[Math.floor(this.dist / 6.5) % 4];
    }
  }
  DL.Actor = Actor;

  const dirOf = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');
  DL.dirOf = dirOf;

  class Scene {
    // opts: { world, tilesWide, minTilesHigh, zoom }
    constructor(canvas, opts) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.o = Object.assign({ tilesWide: 14, minTilesHigh: 9, zoom: 0 }, opts);
      this.world = this.o.world;
      this.floor = DL.renderFloor(this.world);
      this.mapW = this.world.W * T;
      this.mapH = this.world.H * T;
      this.t = 0;
      this.cam = { x: this.mapW / 2, y: this.mapH / 2 };
      this.player = null;
      this.overlay = null; // desenho extra por cima (ex.: o que o jogador carrega)
      this.ox = 0;
      this.oy = 0;
      this.drawables = this.world.items.slice();
      this.resize();
    }

    addPlayer(look, x, y, dir) {
      this.player = new Actor(look, x, y, dir);
      this.drawables.push(this.player);
      this.cam.x = x;
      this.cam.y = y;
      return this.player;
    }

    // Depois de mudar os objetos do mapa (pegar uma caixa, instalar algo): refaz a lista de desenho.
    refreshWorld() {
      this.world.version = (this.world.version || 0) + 1;
      this.drawables = this.world.items.slice();
      if (this.player) this.drawables.push(this.player);
      if (this.remoteActors) this.drawables.push(...this.remoteActors);
    }

    /* ---------- colisão ----------
       Grade física (world.solidFisico: tiles sólidos + itens 'grade') e caixas finas em px (world.collisionAt).
       Mapas antigos/testes sem solidFisico usam world.solid. Mapas podem sobrescrever solidAt/actorHits
       (faculdade-salas, arquitetura, praça): hits() passa sempre por this.solidAt. */
    gradeFisica() {
      const w = this.world;
      return w.solidFisico || w.solid;
    }
    solidAt(x, y) {
      const w = this.world, tx = Math.floor(x / T), ty = Math.floor(y / T);
      if (tx < 0 || ty < 0 || tx >= w.W || ty >= w.H) return true;
      if (this.gradeFisica()[ty * w.W + tx] === 1) return true;
      return !!(w.collisionAt && w.collisionAt(x, y, 0, 0));
    }
    // os "pés" do personagem são uma caixinha de 10 × 4 px: cantos contra a grade (tiles de 16 px > 10 px)
    // e a caixa inteira contra as caixas finas (um poste de 4 px cabe entre dois cantos)
    hits(x, y) {
      if (this.solidAt(x - 5, y - 4) || this.solidAt(x + 5, y - 4) || this.solidAt(x - 5, y - 0.5) || this.solidAt(x + 5, y - 0.5)) return true;
      const w = this.world;
      return !!(w.collisionAt && w.collisionAt(x - 5, y - 4, 10, 3.5));
    }
    actorHits(a, x, y) {
      return this.hits(x, y);
    }
    // Movimento separado por eixo (deslizamento): o eixo bloqueado para, o outro continua com a velocidade dele.
    // Andando reto contra uma quina, um empurrãozinho lateral contorna (até 6 px). Na diagonal não há empurrão:
    // o próprio eixo livre já desliza, sem trancos.
    // Passos de no máximo 2 px: um deslocamento grande (dt alto, skate) não atravessa um poste fino.
    moveActor(a, dx, dy) {
      const passos = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 2));
      const sx = dx / passos, sy = dy / passos;
      let bx = false, by = false;
      for (let i = 0; i < passos && !(bx && by); i++) {
        // já sobreposto a um sólido (nasceu/foi posto em cima de algo): anda livre só rumo à saída mais curta
        if (this.actorHits(a, a.x, a.y)) {
          const ex = bx ? 0 : sx, ey = by ? 0 : sy;
          if (!this.saida(a, ex, ey)) break;
          a.x += ex; a.y += ey; continue;
        }
        const r = this.movePasso(a, bx ? 0 : sx, by ? 0 : sy);
        bx = bx || r.bx; by = by || r.by; // eixo que bateu não insiste nos passos seguintes
      }
    }
    movePasso(a, dx, dy) {
      const diagonal = !!(dx && dy);
      let bx = false, by = false;
      if (dx) {
        if (!this.actorHits(a, a.x + dx, a.y)) a.x += dx;
        else if (diagonal || !this.nudge(a, dx, 'y')) {
          this.encosta(a, dx, 'x');
          a.vx = 0; bx = true; // só o eixo que bateu; vy (tangencial) fica
        }
      }
      if (dy) {
        if (!this.actorHits(a, a.x, a.y + dy)) a.y += dy;
        else if (diagonal || !this.nudge(a, dy, 'x')) {
          this.encosta(a, dy, 'y');
          a.vy = 0; by = true;
        }
      }
      // diagonal travada nos dois eixos (bico de quina): tenta contornar pelo eixo de maior movimento
      if (diagonal && bx && by) {
        if (Math.abs(dx) >= Math.abs(dy)) this.nudge(a, dx, 'y'); else this.nudge(a, dy, 'x');
      }
      return { bx, by };
    }
    // Sobreposto: só anda na direção em que a saída é a mais curta (até 24 px) comparada com a oposta. Sai pela
    // beirada por onde entrou e, do miolo de um objeto, por qualquer lado; nunca afunda para atravessar parede.
    saida(a, ex, ey) {
      const len = Math.hypot(ex, ey);
      if (!len) return false;
      const ux = ex / len, uy = ey / len;
      const dist = (sx) => {
        for (let t = 0.5; t <= 24; t += 0.5) if (!this.actorHits(a, a.x + ux * t * sx, a.y + uy * t * sx)) return t;
        return Infinity;
      };
      const frente = dist(1);
      return frente !== Infinity && frente <= dist(-1) + 1; // 1 px de folga: no miolo os dois lados empatam
    }
    // chega rente ao obstáculo (sem atravessar), em passos de até 0,25 px e nunca além do deslocamento pedido
    encosta(a, d, eixo) {
      let resta = Math.abs(d);
      for (let n = 0; n < 8 && resta > 1e-6; n++) {
        const s = Math.sign(d) * Math.min(0.25, resta);
        resta -= Math.abs(s);
        const x = eixo === 'x' ? a.x + s : a.x, y = eixo === 'y' ? a.y + s : a.y;
        if (this.actorHits(a, x, y)) break;
        a.x = x; a.y = y;
      }
    }
    // Empurrão lateral de quina: procura um vão a até 6 px para o lado; anda só um pouco por quadro em direção
    // a ele, e só se o passo REAL e todo o caminho lateral até lá estiverem livres (nunca cria sobreposição).
    nudge(a, d, axis) {
      const livre = (ox, oy) => !this.actorHits(a, a.x + ox, a.y + oy);
      for (let k = 1; k <= 6; k++) {
        for (const s of [1, -1]) {
          const ox = axis === 'x' ? s * k : 0, oy = axis === 'y' ? s * k : 0;
          const fx = axis === 'y' ? d : 0, fy = axis === 'x' ? d : 0;
          if (!livre(ox, oy) || !livre(ox + fx, oy + fy)) continue;
          const step = Math.min(k, Math.abs(d) * 0.9 + 0.2) * s;
          const px = axis === 'x' ? step : 0, py = axis === 'y' ? step : 0;
          let ok = livre(px, py);
          for (let t = 0.25; ok && t < Math.abs(step); t += 0.25) ok = livre(axis === 'x' ? t * s : 0, axis === 'y' ? t * s : 0);
          if (!ok) continue;
          a.x += px; a.y += py;
          return true;
        }
      }
      return false;
    }
    // Consulta para o modo debug (ver DL.Colisao): todas as caixas (px do mundo) e quem colide num ponto.
    colisoes() {
      const w = this.world;
      // tipos do debug: 'tile' (parede/tile sólido), 'solida' (item na grade), 'fina' (caixa própria), 'decorativa'
      const TIPO = { grade: 'solida', nenhuma: 'decorativa' };
      return w && w.collisionBoxes ? w.collisionBoxes().map((b) => ({ id: b.id, kind: b.kind, tipo: TIPO[b.tipo] || b.tipo, item: b.item,
        rect: [b.x, b.y, b.x + b.w, b.y + b.h] })) : [];
    }
    colisaoEm(x, y) {
      const w = this.world;
      const b = w && w.collisionAt ? w.collisionAt(x, y, 0, 0) : null;
      return b ? { tipo: b.tipo === 'grade' ? 'solida' : b.tipo, id: b.id || null, kind: b.kind || null, item: b.item || null, rect: [b.x, b.y, b.x + b.w, b.y + b.h] } : null;
    }

    update(dt) {
      this.t += dt;
      if (this.player) this.player.tick(dt);
      if (DL.Online && DL.Online.Remotos) DL.Online.Remotos.update(this, dt);
      if (DL.EmotesRender) DL.EmotesRender.update(this, dt);
    }

    // laço do jogo: step(dt) é a lógica da página (teclado, missão); depois atualiza e desenha
    start(step) {
      if (this.running) return;
      this.running = true;
      const token = this._runToken = {};
      let last = null;
      const ready = () => !window.VentiPreload || window.VentiPreload.complete;
      const schedule = () => {
        if (this.running && this._runToken === token && !document.hidden && ready() && this.raf == null) {
          this.raf = requestAnimationFrame(loop);
        }
      };
      const loop = (now) => {
        if (this._runToken !== token) return;
        this.raf = null;
        if (!this.running || document.hidden || !ready()) return;
        const dt = last === null ? 0 : Math.min(0.05, Math.max(0, (now - last) / 1000));
        last = now;
        if (step) step(dt);
        // A step may replace/stop the scene during a map transition.
        if (!this.running) return;
        this.update(dt);
        this.render();
        schedule();
      };
      this._onVisibility = () => {
        last = null;
        if (document.hidden) {
          cancelAnimationFrame(this.raf);
          this.raf = null;
        } else schedule();
      };
      document.addEventListener('visibilitychange', this._onVisibility);
      if (!ready()) window.VentiPreload.ready.then(schedule);
      schedule();
    }
    stop() {
      this.running = false;
      this._runToken = null;
      cancelAnimationFrame(this.raf);
      this.raf = null;
      if (this._onVisibility) document.removeEventListener('visibilitychange', this._onVisibility);
      this._onVisibility = null;
    }
  }

  DL.Scene = Scene;
})();
