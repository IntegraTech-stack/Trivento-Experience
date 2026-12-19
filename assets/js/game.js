/* Venti Experience — o jogo: carrega um mapa, move o jogador e cuida da interação (tecla E).
   Vale para todos os mapas. Cada mapa (assets/js/maps/*.js) pode ter:
     enter(game)          quando o jogador chega no mapa
     leave(game)          quando o jogo troca para outro mapa
     update(game, dt)     a cada quadro (lógica da missão)
     useLabel(game, e)    texto da dica "E · ..." para o objeto e (ou null = sem interação)
     use(game, e)         o que acontece ao apertar E perto do objeto e
     overlay(g, scene)    desenho extra por cima da cena
   O movimento é o mesmo do DataLab (demo.js): WASD segue a tela, velocidade 74, suavização. */
(function () {
  'use strict';
  const DL = window.DL;
  const $ = (id) => document.getElementById(id);

  const KEYMAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
  const USE_KEYS = { KeyE: 1, Space: 1, Enter: 1 };
  const SPEED = 74;
  const FADE = 0.28;   // segundos de cada metade da transição entre mapas
  const USE_DIST = 20; // até quantos px dos pés o jogador alcança um objeto
  const JOYSTICK_DEADZONE = 0.15;
  const MAPAS_SAVE = new Set(['aeroporto', 'faculdade', 'rua', 'lago', 'datalab']);
  let touchTarget = { x: 0, y: 0 };
  let touchMove = { x: 0, y: 0 };
  const phoneOpen = () => document.body.classList.contains('phone-open');
  const chatTyping = () => document.body.classList.contains('chat-typing');
  // celular em pé: o aviso de girar (mobile-orientation.js) cobre a tela e o jogo não aceita movimento nem interação
  const portraitBlocked = () => { const r = document.documentElement; return !!(r && r.classList && r.classList.contains('is-portrait-blocked')); };

  /* ------------------------------------------------------------------ */
  /* Som procedural (Web Audio, sem arquivos externos)                   */
  /* ------------------------------------------------------------------ */
  let actx = null;
  const audio = () => {
    if (actx) { if (actx.state === 'suspended') actx.resume().catch(() => {}); return actx; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { actx = new AC(); } catch (_) { return null; }
    return actx;
  };
  const sfx = {
    step(alt) {
      const c = audio(); if (!c) return;
      const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(alt ? 115 : 98, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.045);
      g.gain.setValueAtTime(0.032, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      o.connect(g); g.connect(c.destination);
      o.start(t); o.stop(t + 0.055);
    },
    blip() {
      const c = audio(); if (!c) return;
      const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(520, t);
      o.frequency.exponentialRampToValueAtTime(760, t + 0.06);
      g.gain.setValueAtTime(0.045, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      o.connect(g); g.connect(c.destination);
      o.start(t); o.stop(t + 0.085);
    },
    door() {
      const c = audio(); if (!c) return;
      const t = c.currentTime;
      for (const [dt, f0, f1] of [[0, 180, 90], [0.06, 130, 70]]) {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'square';
        o.frequency.setValueAtTime(f0, t + dt);
        o.frequency.exponentialRampToValueAtTime(f1, t + dt + 0.045);
        g.gain.setValueAtTime(0.035, t + dt);
        g.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.05);
        o.connect(g); g.connect(c.destination);
        o.start(t + dt); o.stop(t + dt + 0.055);
      }
    },
    water() {
      const c = audio(); if (!c) return;
      const t = c.currentTime;
      [420, 560, 710, 620, 840].forEach((f, i) => {
        const o = c.createOscillator(), g = c.createGain(), s = t + i * 0.055;
        o.type = 'sine';
        o.frequency.setValueAtTime(f, s);
        o.frequency.exponentialRampToValueAtTime(f * 1.45, s + 0.07);
        g.gain.setValueAtTime(0.04, s);
        g.gain.exponentialRampToValueAtTime(0.001, s + 0.085);
        o.connect(g); g.connect(c.destination);
        o.start(s); o.stop(s + 0.09);
      });
    },
    chalk() {
      const c = audio(); if (!c) return;
      const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(900 + Math.random() * 400, t);
      g.gain.setValueAtTime(0.015, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
      o.connect(g); g.connect(c.destination);
      o.start(t); o.stop(t + 0.035);
    },
    crunch() {
      const c = audio(); if (!c) return;
      const t = c.currentTime;
      for (let i = 0; i < 3; i++) {
        const o = c.createOscillator(), g = c.createGain(), s = t + i * 0.055;
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(220 + i * 70, s);
        o.frequency.exponentialRampToValueAtTime(95, s + 0.04);
        g.gain.setValueAtTime(0.035, s);
        g.gain.exponentialRampToValueAtTime(0.001, s + 0.045);
        o.connect(g); g.connect(c.destination);
        o.start(s); o.stop(s + 0.05);
      }
    },
    chord(idx) {
      const c = audio(); if (!c) return;
      const chords = [
        [220.0, 261.63, 329.63, 392.0, 493.88],  // Am7
        [174.61, 220.0, 261.63, 329.63, 440.0],  // Fmaj7
        [130.81, 196.0, 261.63, 329.63, 392.0],  // C
        [196.0, 246.94, 293.66, 392.0, 493.88],  // G
      ];
      const freqs = chords[idx % chords.length], t = c.currentTime;
      freqs.forEach((f, i) => {
        const o = c.createOscillator(), g = c.createGain(), s = t + i * 0.032;
        o.type = 'triangle';
        o.frequency.setValueAtTime(f, s);
        g.gain.setValueAtTime(0.055, s);
        g.gain.exponentialRampToValueAtTime(0.0008, s + 1.15);
        o.connect(g); g.connect(c.destination);
        o.start(s); o.stop(s + 1.2);
      });
    },
  };
  // (o AudioContext do jogo, para quem gera som por código: a buzina de Confins)
  sfx.contexto = audio;
  DL.sfx = sfx;

  /* ------------------------------------------------------------------ */
  /* Partículas e marcador flutuante no mundo isométrico                 */
  /* ------------------------------------------------------------------ */
  const fx = {
    list: [],
    clear() { this.list.length = 0; },
    spawn(wx, wy, z, o) {
      if (this.list.length > 90) this.list.shift();
      this.list.push(Object.assign({ wx, wy, z: z || 0, vx: 0, vy: 0, vz: 0, g: 0, t: 0, life: 0.7, size: 1, color: '#fff', kind: 'dot' }, o));
    },
    burst(wx, wy, z, kind) {
      if (kind === 'drop') {
        for (let i = 0; i < 10; i++) {
          const a = Math.random() * Math.PI * 2, sp = 6 + Math.random() * 10;
          this.spawn(wx, wy, z, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 20 + Math.random() * 18, g: 75, life: 0.55 + Math.random() * 0.25, color: i % 3 ? '#7cc8f8' : '#e8f7ff', size: i % 2 ? 1.5 : 1 });
        }
      } else if (kind === 'note') {
        for (let i = 0; i < 4; i++) {
          this.spawn(wx + (Math.random() - 0.5) * 8, wy + (Math.random() - 0.5) * 8, z + i * 3, {
            vx: (Math.random() - 0.5) * 8, vy: (Math.random() - 0.5) * 8, vz: 16 + i * 3, life: 1.1 + i * 0.15,
            kind: 'note', glyph: i % 2 ? '♫' : '♪', color: i % 2 ? '#ffe29a' : '#ffb88c',
          });
        }
      } else if (kind === 'mist') {
        for (let i = 0; i < 12; i++) {
          this.spawn(wx + (Math.random() - 0.5) * 14, wy + 2, z, {
            vx: (Math.random() - 0.5) * 6, vy: 10 + Math.random() * 12, vz: -8 - Math.random() * 8,
            life: 0.8 + Math.random() * 0.4, color: i % 2 ? '#c8ecff' : '#ffffff', size: 1.5,
          });
        }
      } else if (kind === 'spark') {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          this.spawn(wx, wy, z, { vx: Math.cos(a) * 12, vy: Math.sin(a) * 12, vz: 14 + Math.random() * 10, life: 0.5, color: i % 2 ? '#7ee0a1' : '#ffe29a', size: 1.5 });
        }
      }
    },
    update(dt) {
      for (let i = this.list.length - 1; i >= 0; i--) {
        const p = this.list[i];
        p.t += dt;
        if (p.t >= p.life) { this.list.splice(i, 1); continue; }
        p.vz -= p.g * dt;
        p.wx += p.vx * dt;
        p.wy += p.vy * dt;
        p.z = Math.max(0, p.z + p.vz * dt);
      }
    },
    draw(g, sc, near) {
      if (!sc.iso || !DL.isoKit) return;
      g.save();
      DL.isoKit.isoT(g, sc);
      for (const p of this.list) {
        const a = Math.max(0, 1 - p.t / p.life);
        const sx = p.wx - p.wy, sy = (p.wx + p.wy) / 2 - p.z;
        g.globalAlpha = a;
        if (p.kind === 'note') {
          g.font = 'bold 7px monospace';
          g.textAlign = 'center';
          g.fillStyle = 'rgba(0,0,0,0.45)';
          g.fillText(p.glyph, sx + 0.6, sy + 0.6);
          g.fillStyle = p.color;
          g.fillText(p.glyph, sx, sy);
        } else {
          g.fillStyle = p.color;
          g.fillRect(Math.round(sx), Math.round(sy), p.size, p.size);
        }
      }
      const p = DL.game && DL.game.player, held = DL.game && DL.game.held;
      if (p && !p.hidden) {
        const px = p.x - p.y, py = (p.x + p.y) / 2 - (p.z || 0), anim = p.anim;
        g.globalAlpha = 1;
        if (anim && anim.kind === 'guitar') {
          const vib = Math.sin(sc.t * 24) * 0.8;
          const gx = px - 5, gy = py - 14 + vib;
          // violão atravessado na mão do personagem
          g.fillStyle = '#5a3a22'; g.fillRect(gx + 8, gy - 4, 6, 2);
          g.fillStyle = '#3a2616'; g.fillRect(gx + 13, gy - 5, 2, 3);
          g.fillStyle = '#c98a4a'; g.fillRect(gx, gy - 2, 9, 6);
          g.fillStyle = '#8f5a2c'; g.fillRect(gx + 1, gy + 3, 7, 1);
          g.fillStyle = '#2a1a10'; g.fillRect(gx + 4, gy, 2, 2);
        } else if (anim && anim.kind === 'drink') {
          const sip = Math.sin(sc.t * 14) * 1;
          const cx = px + (p.dir === 'left' ? -5 : 4), cy = py - 18 + sip;
          // copinho de água levantado até a boca
          g.fillStyle = '#e8f4fc'; g.fillRect(cx, cy, 3, 4);
          g.fillStyle = '#4a9fd8'; g.fillRect(cx, cy + 1, 3, 2);
        } else if (held) {
          const eating = anim && anim.kind === 'eat';
          const phase = eating ? ((anim.total - anim.t) % 0.7) / 0.7 : 0;
          const lift = eating ? Math.sin(phase * Math.PI) : 0;
          const baseDx = p.dir === 'left' ? -6 : p.dir === 'right' ? 4 : 4;
          const dx = baseDx * (1 - lift);
          const dy = (-11 + (p.moving ? Math.sin(p.dist * 0.5) * 0.7 : 0)) * (1 - lift) + (-21) * lift;
          const hx = Math.round(px + dx), hy = Math.round(py + dy);
          const bites = Math.max(1, held.bites || 3);
          if (held.id === 'caldo' || held.id === 'suco' || held.id === 'acai') {
            const h = bites + 2;
            g.fillStyle = '#d9f0ff'; g.fillRect(hx, hy - 3, 3, 5);
            g.fillStyle = held.id === 'acai' ? '#7c3aed' : held.id === 'suco' ? '#f59e0b' : '#7ec850'; g.fillRect(hx, hy + 2 - h, 3, h);
            g.fillStyle = '#ffffff'; g.fillRect(hx + 1, hy - 5, 1, 2);
          } else if (held.id === 'coxinha') {
            const w = bites >= 2 ? 3 : 2, h = bites >= 3 ? 3 : 2;
            g.fillStyle = '#cf7d2b'; g.fillRect(hx, hy - 1, w, h);
            if (bites >= 2) { g.fillStyle = '#f0b654'; g.fillRect(hx + 1, hy - 2, 1, 2); }
          } else {
            const w = bites === 3 ? 5 : bites === 2 ? 3 : 2;
            g.fillStyle = '#e8c477'; g.fillRect(hx - 1, hy - 1, w, 3);
            g.fillStyle = '#b96d32'; g.fillRect(hx, hy, Math.max(1, w - 2), 1);
          }
        }
      }
      g.restore();
    },
  };
  DL.fx = fx;

  const game = {
    scene: null,
    map: null,      // definição do mapa atual (DL.MAPS[id])
    world: null,
    player: null,
    keys: new Set(),
    locked: false,  // true enquanto um painel está aberto (o jogador fica parado)
    saveLiberado: true, // main.js segura o save no boot até o auto-load decidir
    near: null,     // objeto ao alcance agora
    held: null,     // lanche/bebida na mão ({ id, nome, bites })

    updateHeldHud() {
      const el = $('heldHud');
      if (!el) return;
      const eatBtn = document.querySelector('#touchControls [data-action="eat"]');
      if (!this.held) { el.hidden = true; el.textContent = ''; if (eatBtn) eatBtn.hidden = true; return; }
      el.hidden = false;
      const verbo = (this.held.id === 'caldo' || this.held.id === 'suco') ? 'Beber' : 'Comer';
      el.innerHTML = 'Na mão: <b>' + this.held.nome + '</b> · <kbd>F</kbd> ' + verbo;
      if (eatBtn) { eatBtn.hidden = false; eatBtn.textContent = verbo; }
    },
    giveSnack(id, nome) {
      this.held = { id, nome, bites: 3 };
      this.updateHeldHud();
    },
    eatSnack() {
      if (this.locked || !this.held || !this.player) return;
      if (this.player.anim && this.player.anim.kind === 'eat') return;
      const total = this.held.bites * 0.7;
      this.player.anim = { kind: 'eat', t: total, total, nextBite: total - 0.35 };
    },

    // O mapa pode centralizar no celular sem mudar o enquadramento do desktop.
    camLead() {
      const camera = this.map && this.map.camera;
      const lead = camera && camera.lead;
      return DL.CamMobile ? DL.CamMobile.lead(this.scene, lead, camera && camera.mobileLead) : lead || [0, 0];
    },
    // olhar em volta arrastando a tela (celular): deslocamento em px CSS, volta sozinho ao soltar
    openMonitor() {
      if (this.locked || !this.map || !this.map.key) return;
      this.map.key(this, { code: 'KeyM', repeat: false, preventDefault() {} });
    },
    look: { x: 0, y: 0, vx: 0, vy: 0, drag: false, hold: 0 },

    atualizarOnline() {
      const R = DL.Online && DL.Online.Realtime;
      if (!R) return;
      const id = this.map && this.map.id;
      const classes = document.body && document.body.classList;
      const cutscene = classes && classes.contains && classes.contains('in-cutscene');
      const alvo = R.permitido(id) && !(this.player && this.player.hidden) && !cutscene ? id : null;
      if (this._onlineMapa === alvo) return;
      this._onlineMapa = alvo;
      if (alvo) R.entrar(alvo);
      else R.sair(); // Presence limpa também os atores remotos da cena.
    },

    loadMap(id, spawn) {
      const def = DL.MAPS[id];
      if (!def) throw new Error('Mapa não encontrado: ' + id);
      if (this.scene) this.scene.stop();
      if (this.map && this.map.leave) this.map.leave(this); // o mapa que sai arruma a tela dele
      this.locked = false;
      this.look.x = this.look.y = this.look.vx = this.look.vy = this.look.hold = 0;
      const monBtn = document.querySelector('#touchControls [data-action="monitor"]');
      if (monBtn) monBtn.hidden = !(DL.MAPS && def === DL.MAPS.datalab);
      this.updateHeldHud();
      this.map = def;
      this.world = DL.buildMap(def);
      fx.clear();
      this._stepMark = 0;
      const canvas = $('game');
      this.scene = new DL.Scene(canvas, Object.assign({ world: this.world }, def.camera));
      const sp = Array.isArray(spawn)
        ? { x: spawn[0] * DL.T + 8, y: spawn[1] * DL.T + 10 }
        : (spawn && Number.isFinite(spawn.px) && Number.isFinite(spawn.py))
          ? { x: spawn.px, y: spawn.py }
          : this.world.spawn;
      const dir = (spawn && !Array.isArray(spawn) && spawn.dir) ? spawn.dir : (def.spawnDir || 'down');
      this._restoringSave = !!(spawn && !Array.isArray(spawn) && spawn.fromSave);
      this.player = this.scene.addPlayer(DL.Avatar ? (DL.Avatar.meuLook ? DL.Avatar.meuLook() : DL.Avatar.look(DL.Avatar.atual())) : DL.LOOKS.player, sp.x, sp.y, dir);
      this._onlineMapa = undefined;
      this.atualizarOnline();
      if (DL.Online) {
        if (DL.Online.Remotos) DL.Online.Remotos.conectar(this.scene);
      }
      // (os balões de fala dos NPCs pedidos no overlay do mapa viram HTML nítido: engine/baloes.js)
      const B = DL.Baloes;
      if (B) B.limpar();
      if (DL.EmotesRender) DL.EmotesRender.limpar();
      this.scene.overlay = (g, sc) => {
        if (B) B.inicio();
        if (def.overlay) def.overlay(g, sc, this);
        if (B) B.fim(sc, this.player);
        fx.draw(g, sc, this.locked ? null : this.near);
        if (DL.Objetivos) DL.Objetivos.desenhar(g, sc, this); // o "!" dos lugares com tarefa pendente (objetivos.js)
        if (DL.Online && DL.Online.Remotos) DL.Online.Remotos.draw(g, sc);
        if (DL.EmotesRender) DL.EmotesRender.draw(g, sc); // partículas e balões dos emotes
        this.drawFade(g, sc);
      };
      document.title = (def.name ? def.name + ' · ' : '') + 'Venti Experience';
      if (def.enter) def.enter(this);
      this._restoringSave = false;
      this._saveTimer = 0;
      const stSave = this._estadoSave();
      this._lastSavePos = stSave ? Object.assign({}, stSave) : null;
      if (stSave && DL.Save && typeof DL.Save.salva === 'function') DL.Save.salva(stSave);
      this.scene.start((dt) => this.step(dt));
    },

    _estadoSave() {
      // semSave: o painel de perfil liga antes de reiniciar o save e recarregar, para nada regravar a posição
      // saveLiberado === false: boot ainda decidindo auto-load; Menu.aberto: não grava antes de clicar Jogar
      if (this.semSave || this.saveLiberado === false || (DL.Menu && DL.Menu.aberto) ||
          !this.map || !this.player || !MAPAS_SAVE.has(this.map.id)) return null;
      return {
        mapa: this.map.id,
        x: Math.round(this.player.x * 100) / 100,
        y: Math.round(this.player.y * 100) / 100,
        direcao: this.player.dir || 'down',
      };
    },

    restaurarSave(save) {
      if (!save || save.intro_concluida !== true || !MAPAS_SAVE.has(save.mapa) || !DL.MAPS[save.mapa]) return false;
      if (!Number.isFinite(save.x) || !Number.isFinite(save.y)) return false;
      this.fade = null;
      this.loadMap(save.mapa, { px: save.x, py: save.y, dir: save.direcao || 'down', fromSave: true });
      return true;
    },

    // Troca de mapa com uma transição curta: a tela escurece, o mapa troca e a tela volta a abrir.
    // (o escuro é pintado dentro do próprio canvas, sem camada de CSS por cima)
    goTo(id, spawn) {
      if (this.fade && this.fade.id) return;
      this.fade = { t: 0, id, spawn };
      this.locked = true;
    },
    drawFade(g, sc) {
      const f = this.fade;
      if (!f) return;
      const k = Math.min(1, f.t / FADE), a = f.id ? k : 1 - k;
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.fillStyle = 'rgba(0,0,0,' + a.toFixed(3) + ')';
      g.fillRect(0, 0, sc.canvas.width, sc.canvas.height);
      g.restore();
    },

    // Mostra uma mensagem curta no rodapé por alguns segundos.
    toast(text, tone) {
      const el = $('toast');
      el.textContent = text;
      el.className = 'toast is-on' + (tone ? ' is-' + tone : '');
      clearTimeout(this._toastT);
      this._toastT = setTimeout(() => (el.className = 'toast'), 2600);
    },

    // objetos com interação ao alcance; o mais perto ganha
    findNear() {
      const p = this.player, def = this.map;
      if (!def.useLabel) return null;
      if (p.sitting) {
        let target = null, targetDist = 1e9;
        for (const e of this.world.items) {
          if (e === p.sitting || (!e.host && e.kind !== 'notebook' && e.kind !== 'notebook-ads' && !e.useWhenSeated) ||
            e.ix == null || !def.useLabel(this, e)) continue;
          const d = Math.hypot(e.ix - p.x, e.iy - p.y);
          const lim = e.useDist || (e.host ? 36 : 28);
          if (d < lim && d < targetDist) { targetDist = d; target = e; }
        }
        return target || p.sitting;
      }
      let best = null, bd = 1e9;
      for (const e of this.world.items) {
        if (e.ix == null || !def.useLabel(this, e)) continue;
        const d = Math.hypot(e.ix - p.x, e.iy - p.y), lim = e.useDist || USE_DIST;
        if (d < lim && d < bd) { bd = d; best = e; }
      }
      return best;
    },

    sit(e) {
      const p = this.player;
      if (!p || !e) return;
      const DIR = { S: [0, 1, 'down'], N: [0, -1, 'up'], L: [1, 0, 'right'], O: [-1, 0, 'left'] };
      let d = DIR[e.face] || [0, 0, p.dir];
      // (correção) assento girado em graus (0 = leste, 90 = sul, como em faculdade-alunos.js): antes o jogador
      // ficava olhando para onde vinha andando (quase sempre de costas). Sentado, o boneco só fica bem de frente
      // ou de costas: de frente, a não ser que o assento esteja claramente virado para longe da câmera.
      if (typeof e.face === 'number') {
        const r = (e.face * Math.PI) / 180, fx = Math.cos(r), fy = Math.sin(r), sy = (fx + fy) / 2;
        d = [fx, fy, sy < -0.3 ? 'up' : 'down'];
      }
      const tuck = e.tuck || 0;
      const x = e.px + (e.tw || 1) * 8 + d[0] * tuck * 0.5;
      const y = e.py + (e.th || 1) * 8 + d[1] * tuck * 0.5;
      if (this.scene.npcNavigation && this.scene.npcNavigation.blocks(p, x, y)) {
        this.toast('Este lugar está ocupado. Escolha outro assento.');
        return;
      }
      if (!p.sitting) p._antesSentar = { x: p.x, y: p.y, dir: p.dir };
      p.x = x; p.y = y;
      p.dir = d[2];
      p.z = e.sitZ != null ? e.sitZ : (e.kind === 'puff' || e.kind === 'sofa' || e.kind === 'sofa-coord' ? 5 : 8);
      p.pose = 'sitR';
      p.sitting = e;
      p.vx = 0; p.vy = 0; p.moving = false;
      sfx.blip();
    },

    stand() {
      const p = this.player;
      if (!p || !p.sitting) return;
      if (p._antesSentar) {
        const sc = this.scene, origem = p._antesSentar;
        const livre = (x, y) => sc.actorHits ? !sc.actorHits(p, x, y) : !sc.hits(x, y);
        let saida = livre(origem.x, origem.y) ? origem : null;
        if (!saida) {
          for (const [dx, dy] of [[0, 12], [12, 0], [0, -12], [-12, 0], [12, 12], [-12, 12], [12, -12], [-12, -12], [0, 20], [20, 0], [0, -20], [-20, 0]]) {
            const x = p.x + dx, y = p.y + dy;
            if (livre(x, y)) { saida = { x, y }; break; }
          }
        }
        if (!saida) { this.toast('Aguarde um espaço livre para levantar.'); return; }
        p.x = saida.x; p.y = saida.y;
      }
      p.z = 0;
      p.pose = null;
      p.sitting = null;
      p._antesSentar = null;
    },

    step(dt) {
      this.atualizarOnline();
      if (this.fade) {
        const f = this.fade;
        f.t += dt;
        if (f.id && f.t >= FADE) { this.fade = { t: 0 }; return this.loadMap(f.id, f.spawn); }
        if (!f.id && f.t >= FADE) this.fade = null;
      }
      // (QR "Acesse o jogo") some durante a troca de mapa e volta sozinho no fim; só mexe no DOM quando muda
      const fading = !!this.fade;
      if (fading !== this._fadeOn) { this._fadeOn = fading; document.body.classList.toggle('map-fade', fading); }
      const p = this.player, sc = this.scene;
      // (zoom) a transição suave da escala; e um filme ou o menu que começou/acabou (zoom.js)
      if (DL.Zoom) DL.Zoom.atualizar(sc, dt);
      const jl = 1 - Math.exp(-dt * 18);
      touchMove.x += (touchTarget.x - touchMove.x) * jl;
      touchMove.y += (touchTarget.y - touchMove.y) * jl;
      if (!touchTarget.x && !touchTarget.y && Math.hypot(touchMove.x, touchMove.y) < 0.01) { touchMove.x = 0; touchMove.y = 0; }
      let ix = 0, iy = 0;
      const bloqueado = portraitBlocked();
      if (phoneOpen() || chatTyping() || bloqueado) p.vx = p.vy = 0;
      if (!this.locked && !phoneOpen() && !chatTyping() && !bloqueado) {
        if (this.keys.has('left')) ix -= 1;
        if (this.keys.has('right')) ix += 1;
        if (this.keys.has('up')) iy -= 1;
        if (this.keys.has('down')) iy += 1;
        ix += touchMove.x;
        iy += touchMove.y;
      }
      const len = Math.hypot(ix, iy);
      if (len > 1) { ix /= len; iy /= len; }
      if (p.sitting) {
        if (!this.locked && len > 0.1) this.stand();
        else {
          p.vx = 0; p.vy = 0; p.moving = false;
          p.pose = this.locked && Math.floor(sc.t * 4.5) % 2 ? 'sitA' : this.locked ? 'sitB' : 'sitR';
        }
      }
      // (copiado do DataLab, demo.js) W/A/S/D seguem a tela: "cima" na tela é diagonal no grid isométrico
      const k = 1 - Math.exp(-dt * (len > 0 ? 14 : 22));
      const wd = sc.screenDir(ix, iy);
      if (!p.sitting) {
        p.vx += (wd.x * SPEED - p.vx) * k;
        p.vy += (wd.y * SPEED - p.vy) * k;
        if (!len && Math.hypot(p.vx, p.vy) < 2) p.vx = p.vy = 0;

        const x0 = p.x, y0 = p.y;
        sc.moveActor(p, p.vx * dt, p.vy * dt);
        const moved = Math.hypot(p.x - x0, p.y - y0);
        const was = p.moving;
        p.moving = len > 0.1 && moved > 0.05;
        if (p.moving && !was) { p.dist = 0; this._stepMark = 0; }
        p.dist += moved;
        if (p.moving && p.dist - (this._stepMark || 0) >= 13) {
          this._stepMark = p.dist;
          sfx.step(Math.floor(p.dist / 13) % 2 === 0);
          fx.spawn(p.x + (Math.random() - 0.5) * 4, p.y + (Math.random() - 0.5) * 3, 1, {
            vx: -p.vx * 0.12 + (Math.random() - 0.5) * 6, vy: -p.vy * 0.12 + (Math.random() - 0.5) * 6,
            vz: 5 + Math.random() * 4, life: 0.35, color: 'rgba(235,224,205,0.7)', size: 1,
          });
        }
        if (len > 0.1) {
          const ax = Math.abs(ix), ay = Math.abs(iy);
          const horiz = ix < 0 ? 'left' : 'right', vert = iy < 0 ? 'up' : 'down';
          // na diagonal mantém a direção atual, para o sprite não ficar trocando
          if (!(ax > 0.01 && ay > 0.01 && Math.abs(ax - ay) < 0.2 && (p.dir === horiz || p.dir === vert))) p.dir = ax > ay ? horiz : vert;
        }
      }
      if (p.anim) {
        p.anim.t -= dt;
        if (p.anim.kind === 'guitar') {
          p.pose = Math.floor(sc.t * 6) % 2 ? 'danceA' : 'danceB';
          p.anim.fxT = (p.anim.fxT || 0) - dt;
          if (p.anim.fxT <= 0) { p.anim.fxT = 0.45; fx.burst(p.x, p.y, 24, 'note'); }
          if (len > 0.1 || p.anim.t <= 0) {
            if (p.anim.item) p.anim.item.hidden = false;
            p.anim = null;
            if (!p.sitting) p.pose = null;
          }
        } else if (p.anim.kind === 'drink') {
          p.pose = 'talk';
          p.anim.fxT = (p.anim.fxT || 0) - dt;
          if (p.anim.fxT <= 0) { p.anim.fxT = 0.35; fx.burst(p.x, p.y, 22, 'drop'); }
          if (len > 0.1 || p.anim.t <= 0) { p.anim = null; if (!p.sitting) p.pose = null; }
        } else if (p.anim.kind === 'eat') {
          p.pose = Math.floor(sc.t * 8) % 2 ? 'talk' : null;
          if (this.held && p.anim.t <= p.anim.nextBite) {
            p.anim.nextBite -= 0.7;
            if (this.held.id === 'caldo' || this.held.id === 'suco') sfx.water(); else sfx.crunch();
            fx.burst(p.x, p.y, 24, (this.held.id === 'caldo' || this.held.id === 'suco') ? 'drop' : 'spark');
            this.held.bites -= 1;
            if (this.held.bites <= 0) {
              const nome = this.held.nome;
              this.held = null;
              this.updateHeldHud();
              this.toast('Terminou ' + nome + '! (+energia)', 'ok');
            } else {
              this.updateHeldHud();
            }
          }
          if (len > 0.1 || p.anim.t <= 0) { p.anim = null; if (!p.sitting) p.pose = null; }
        }
      }
      fx.update(dt);
      if (DL.Save && typeof DL.Save.salva === 'function' && this.map && MAPAS_SAVE.has(this.map.id) && p && !p.hidden) {
        this._saveTimer = (this._saveTimer || 0) + dt;
        if (this._saveTimer >= 5) {
          this._saveTimer = 0;
          const atual = this._estadoSave();
          const ant = this._lastSavePos;
          if (atual && (!ant || ant.mapa !== atual.mapa || ant.x !== atual.x || ant.y !== atual.y || ant.direcao !== atual.direcao)) {
            this._lastSavePos = Object.assign({}, atual);
            DL.Save.salva(atual);
          }
        }
      }

      // a câmera segue o jogador, suave (um pouco acima dos pés)
      // (camera.lead do mapa: desloca o centro da câmera em px do mundo, ex. para mostrar mais de um lado do prédio)
      const lead = this.camLead();
      if (sc._camMobile) {
        // (celular/tablet) a câmera pode passar da borda do mapa o tanto que a missão (em cima) e os controles
        // (embaixo; deitado eles ficam nos cantos) cobrem: o jogador não fica escondido atrás deles na borda
        if ((sc._padT = (sc._padT || 0) - dt) <= 0) {
          sc._padT = 0.5;
          const m = $('mission'), r = m && !m.hidden ? m.getBoundingClientRect() : null; // (fixed: sem offsetParent; escondida = altura 0)
          sc.o.padTop = r && r.height ? Math.round(r.bottom) : 0;
          sc.o.padBottom = innerWidth > innerHeight ? 70 : 190;
        }
        // (celular/tablet) o "olhar à frente" é suavizado à parte e é menor: virar o joystick não dá tranco
        const cv = sc._camVel || (sc._camVel = { x: p.vx, y: p.vy }), kv = 1 - Math.exp(-dt * 2.6);
        cv.x += (p.vx - cv.x) * kv; cv.y += (p.vy - cv.y) * kv;
        // arrastar a tela olha em volta; ao soltar (ou ao andar) a câmera volta sozinha para o jogador
        const lk = this.look;
        if (!lk.drag) {
          if (Math.hypot(lk.vx, lk.vy) > 1) {
            const mx = innerWidth * 0.3, my = innerHeight * 0.3;
            lk.x = Math.max(-mx, Math.min(mx, lk.x + lk.vx * dt));
            lk.y = Math.max(-my, Math.min(my, lk.y + lk.vy * dt));
            const damp = Math.exp(-dt * 8);
            lk.vx *= damp; lk.vy *= damp;
          } else { lk.vx = lk.vy = 0; }
          const kd = 1 - Math.exp(-dt * (len > 0.1 ? 4 : lk.hold > 0 ? 0 : 1.6));
          lk.hold = Math.max(0, lk.hold - dt); lk.x -= lk.x * kd; lk.y -= lk.y * kd;
        }
        const off = sc.screenDelta(-lk.x, -lk.y), kc = 1 - Math.exp(-dt * 4.2);
        sc.cam.x += (p.x - 7 + lead[0] + cv.x * 0.14 + off.x - sc.cam.x) * kc;
        sc.cam.y += (p.y - 12 + 4.9 + lead[1] + cv.y * 0.14 + off.y - sc.cam.y) * kc;
      } else {
        if (sc._padT !== undefined) { sc._padT = undefined; sc.o.padTop = sc.o.padBottom = 0; } // saiu do celular (ex.: filme): bordas de sempre
        const kc = 1 - Math.exp(-dt * 5.5);
        sc.cam.x += (p.x - 7 + lead[0] + p.vx * 0.22 - sc.cam.x) * kc;
        sc.cam.y += (p.y - 12 + 4.9 + lead[1] + p.vy * 0.22 - sc.cam.y) * kc;
      }

      // portas para outros mapas: quem pisa no tile da porta troca de mapa (com a transição)
      const tx = Math.floor(p.x / DL.T), ty = Math.floor(p.y / DL.T);
      if (!(this.fade && this.fade.id)) for (const pt of this.world.portals) if (pt.tx === tx && pt.ty === ty) { this.goTo(pt.to, pt.spawn); break; }

      if (this.map.update) this.map.update(this, dt);

      // O mapa pode esconder/mover o jogador numa cutscene durante update.
      // Publica só depois disso, sem reaproveitar posição de uma cena anterior.
      this.atualizarOnline();
      if (sc === this.scene && this._onlineMapa && !(DL.Menu && DL.Menu.aberto)) {
        DL.Online.Realtime.publicarPosicao(p);
      }

      // dica de interação
      this.near = this.locked ? null : this.findNear();
      // (só mexe no DOM quando o texto muda: escrever a cada quadro obrigava o navegador a refazer o estilo e a pintura da dica)
      const label = (this.near && this.map.useLabel(this, this.near)) || '';
      if (label !== this._hint) {
        this._hint = label;
        const hint = $('hint');
        hint.innerHTML = label ? '<kbd>E</kbd> ' + label : '';
        hint.classList.toggle('is-on', !!label);
        const useBtn = document.querySelector('#touchControls [data-action="use"]');
        if (useBtn) {
          useBtn.disabled = !label;
          useBtn.classList.toggle('is-active', !!label);
          useBtn.textContent = label || 'Interagir';
        }
      }
    },

    use() {
      if (this.locked || portraitBlocked() || !this.near || !this.map.use) return;
      const e = this.near;
      if (this.player.sitting && e === this.player.sitting) { this.stand(); sfx.blip(); return; }
      if (!this.player.sitting) this.player.dir = DL.dirOf(e.ix - this.player.x, e.py + 8 - this.player.y);
      this.map.use(this, e);
    },
  };
  DL.game = game;

  const salvarAoSair = () => {
    if (!DL.Save || typeof DL.Save.salvaAgora !== 'function') return;
    const e = game._estadoSave();
    if (e) DL.Save.salvaAgora(e);
  };
  window.addEventListener('beforeunload', salvarAoSair);
  window.addEventListener('pagehide', salvarAoSair);

  /* ---------- zoom: roda do mouse, touchpad, + e − (também os do teclado numérico), 0 volta ao normal ---------- */
  // (desligado com painel aberto, nos filmes e com o menu; a mecânica toda fica em engine/zoom.js: DL.Zoom)
  const podeZoom = () => game.scene && !game.locked && !game.fade && DL.Zoom && DL.zoomAtivo();
  const ZOOM_KEYS = { Equal: 1, NumpadAdd: 1, Minus: -1, NumpadSubtract: -1, Digit0: 0, Numpad0: 0 };
  const ZOOM_CHARS = { '+': 1, '=': 1, '-': -1, '0': 0 };
  window.addEventListener('wheel', (ev) => {
    if (ev.target !== $('game')) return;
    // a pinça do touchpad (wheel + ctrl) em cima do jogo nunca amplia a página inteira (quebraria a escala)
    if (ev.ctrlKey) ev.preventDefault();
    if (!podeZoom()) return;
    ev.preventDefault();
    DL.Zoom.roda(game.scene, ev);
  }, { passive: false });

  window.addEventListener('keydown', (ev) => {
    if (phoneOpen() || chatTyping() || portraitBlocked()) return;
    // um painel aberto (rack, terminal) fica com o teclado; ele mesmo decide o que bloquear
    if (game.map && game.map.key && game.map.key(game, ev)) return;
    const tag = ev.target && ev.target.tagName;
    const zk = ev.code in ZOOM_KEYS ? ZOOM_KEYS[ev.code] : ZOOM_CHARS[ev.key];
    if (zk !== undefined && tag !== 'INPUT' && tag !== 'TEXTAREA' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      if (podeZoom()) DL.Zoom.passo(game.scene, zk);
      ev.preventDefault();
      return;
    }
    const k = KEYMAP[ev.code];
    if (k) { game.keys.add(k); ev.preventDefault(); }
    else if (USE_KEYS[ev.code] && !ev.repeat) { game.use(); ev.preventDefault(); }
    else if (ev.code === 'KeyF' && !ev.repeat) { game.eatSnack(); ev.preventDefault(); }
  });
  window.addEventListener('keyup', (ev) => { const k = KEYMAP[ev.code]; if (k) game.keys.delete(k); });
  window.addEventListener('blur', () => game.keys.clear());
  document.addEventListener('visibilitychange', () => { if (document.hidden) game.keys.clear(); });

  const missionEl = $('mission'), missionToggle = $('missionToggle');
  if (missionEl && missionToggle) {
    missionToggle.addEventListener('click', () => {
      const collapsed = missionEl.classList.toggle('is-collapsed');
      missionToggle.setAttribute('aria-expanded', String(!collapsed));
      missionToggle.setAttribute('aria-label', collapsed ? 'Expandir missão' : 'Recolher missão');
      missionToggle.textContent = collapsed ? '▸' : '▾';
      if (game.scene) game.scene._padT = 0;
    });
  }

  const touchControls = $('touchControls');
  let joystickPointer = null;
  let moveJoystick = () => {};
  let releaseJoystick = () => {};
  if (touchControls) {
    const joystick = $('mobileJoystick');
    const knob = joystick && joystick.querySelector('.touch-controls__joystick-knob');
    let joystickOrigin = null, joystickRadius = 44;
    moveJoystick = (ev) => {
      if (!joystickOrigin || ev.pointerId !== joystickPointer) return;
      const dx = ev.clientX - joystickOrigin.x;
      const dy = ev.clientY - joystickOrigin.y;
      const v = DL.CamMobile && DL.CamMobile.joystickVetor
        ? DL.CamMobile.joystickVetor(dx, dy, joystickRadius, JOYSTICK_DEADZONE)
        : (() => {
          const dist = Math.hypot(dx, dy), r = Math.max(1, joystickRadius);
          const sc = dist > r ? r / dist : 1, kx = dx * sc, ky = dy * sc;
          const mag = Math.min(1, dist / r);
          if (mag <= JOYSTICK_DEADZONE || !dist) return { x: 0, y: 0, kx, ky };
          const st = (mag - JOYSTICK_DEADZONE) / (1 - JOYSTICK_DEADZONE);
          return { x: (dx / dist) * st, y: (dy / dist) * st, kx, ky };
        })();
      touchTarget = { x: v.x, y: v.y };
      if (knob) knob.style.transform = 'translate(calc(-50% + ' + v.kx + 'px), calc(-50% + ' + v.ky + 'px))';
    };
    releaseJoystick = (pointerId) => {
      if (pointerId !== joystickPointer) return;
      joystickPointer = null;
      joystickOrigin = null;
      touchTarget = { x: 0, y: 0 };
      if (knob) knob.style.transform = 'translate(-50%, -50%)';
      if (joystick) {
        joystick.classList.remove('is-active');
        if (joystick.hasPointerCapture && joystick.hasPointerCapture(pointerId)) joystick.releasePointerCapture(pointerId);
      }
    };
    const clearInputs = () => {
      if (joystickPointer !== null) releaseJoystick(joystickPointer);
      touchMove = { x: 0, y: 0 };
      game.keys.clear();
    };
    if (joystick) {
      joystick.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        if ((ev.pointerType === 'mouse' && ev.button !== 0) || game.locked || chatTyping() || portraitBlocked() || joystickPointer !== null) return;
        const rect = joystick.getBoundingClientRect();
        joystickPointer = ev.pointerId;
        joystickRadius = Math.max(24, Math.min(rect.width, rect.height) * 0.36);
        joystickOrigin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
        joystick.classList.add('is-active');
        try { joystick.setPointerCapture(ev.pointerId); } catch (_) {}
        moveJoystick(ev);
      });
      joystick.addEventListener('pointermove', moveJoystick);
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        joystick.addEventListener(type, (ev) => releaseJoystick(ev.pointerId));
      }
    }
    touchControls.querySelectorAll('[data-action]').forEach((button) => {
      button.addEventListener('click', () => {
        if (portraitBlocked()) return;
        if (button.dataset.action === 'use') game.use();
        else if (button.dataset.action === 'eat') game.eatSnack();
        else if (button.dataset.action === 'monitor') game.openMonitor();
        else if (button.dataset.action === 'zoom-in' && podeZoom()) DL.Zoom.passo(game.scene, 1);
        else if (button.dataset.action === 'zoom-out' && podeZoom()) DL.Zoom.passo(game.scene, -1);
      });
    });
    window.addEventListener('blur', clearInputs);
    window.addEventListener('pagehide', clearInputs);
    document.addEventListener('visibilitychange', () => { if (document.hidden) clearInputs(); });
    // girou para retrato com o dedo no joystick (pointer capture): solta tudo na hora
    if (window.MutationObserver && document.documentElement) {
      let estavaBloqueado = portraitBlocked();
      new window.MutationObserver(() => {
        const agora = portraitBlocked();
        if (agora && !estavaBloqueado) clearInputs();
        estavaBloqueado = agora;
      }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    }

    // helper para iniciar joystick flutuante na metade esquerda da tela
    game._startFloatingJoystick = (ev) => {
      if (joystickPointer !== null || game.locked || portraitBlocked()) return false;
      const rect = joystick ? joystick.getBoundingClientRect() : null;
      joystickPointer = ev.pointerId;
      joystickRadius = rect && rect.width ? Math.max(24, Math.min(rect.width, rect.height) * 0.36) : 44;
      joystickOrigin = { x: ev.clientX, y: ev.clientY };
      if (joystick) joystick.classList.add('is-active');
      moveJoystick(ev);
      return true;
    };
  }

  /* ---------- câmera por toque (celular/tablet): metade direita arrasta, 2 dedos pinça ---------- */
  const tela = $('game');
  if (tela) {
    const dedos = new Map();
    let pinca = null, toqueT = 0, toqueXY = null, lastDrag = null;
    const podeOlhar = () => game.scene && game.scene._camMobile && !game.locked && !game.fade;
    const soltaOlhar = () => { game.look.drag = false; game.look.hold = 0.9; lastDrag = null; };
    const soltaPinca = () => { if (pinca && DL.Zoom) DL.Zoom.pincaFim(game.scene); pinca = null; };
    tela.addEventListener('pointerdown', (ev) => {
      if (ev.pointerType !== 'touch' || !podeOlhar()) return;
      ev.preventDefault();
      // metade esquerda sem dedos na câmera: ativa joystick flutuante (multi-touch independente da câmera)
      if (dedos.size === 0 && joystickPointer === null && ev.clientX < window.innerWidth * 0.5 && game._startFloatingJoystick) {
        if (game._startFloatingJoystick(ev)) {
          try { tela.setPointerCapture(ev.pointerId); } catch (_) {}
          return;
        }
      }
      // se joystick já está ativo e ainda não há câmera, ignora toque acidental na esquerda
      if (dedos.size === 0 && ev.clientX < window.innerWidth * 0.5) return;
      dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      try { tela.setPointerCapture(ev.pointerId); } catch (_) {}
      if (dedos.size === 1) {
        const agora = performance.now();
        if (agora - toqueT < 300 && toqueXY && Math.hypot(ev.clientX - toqueXY.x, ev.clientY - toqueXY.y) < 40) {
          if (podeZoom()) DL.Zoom.passo(game.scene, 0);
          game.look.x = game.look.y = game.look.vx = game.look.vy = 0; toqueT = 0;
        } else { toqueT = agora; toqueXY = { x: ev.clientX, y: ev.clientY }; }
        game.look.vx = game.look.vy = 0;
        game.look.drag = { x0: ev.clientX - game.look.x, y0: ev.clientY - game.look.y };
        lastDrag = { x: ev.clientX, y: ev.clientY, t: agora };
      } else if (dedos.size === 2) {
        const [a, b] = [...dedos.values()];
        // pinça contínua: a escala segue a distância entre os dedos e assenta num nível nítido ao soltar
        pinca = !!podeZoom();
        if (pinca) DL.Zoom.pincaInicio(game.scene, Math.hypot(a.x - b.x, a.y - b.y));
        game.look.drag = false; lastDrag = null;
      }
    }, { passive: false });
    tela.addEventListener('pointermove', (ev) => {
      if (ev.pointerId === joystickPointer) { moveJoystick(ev); return; }
      if (!dedos.has(ev.pointerId)) return;
      dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (pinca && dedos.size >= 2) {
        const [a, b] = [...dedos.values()];
        if (podeZoom()) DL.Zoom.pincaMove(game.scene, Math.hypot(a.x - b.x, a.y - b.y));
      } else if (game.look.drag) {
        const mx = innerWidth * 0.3, my = innerHeight * 0.3;
        const nx = Math.max(-mx, Math.min(mx, ev.clientX - game.look.drag.x0));
        const ny = Math.max(-my, Math.min(my, ev.clientY - game.look.drag.y0));
        const agora = performance.now();
        if (lastDrag && agora > lastDrag.t) {
          const dtMs = Math.max(8, agora - lastDrag.t);
          game.look.vx = ((nx - game.look.x) / dtMs) * 1000;
          game.look.vy = ((ny - game.look.y) / dtMs) * 1000;
        }
        game.look.x = nx; game.look.y = ny;
        lastDrag = { x: ev.clientX, y: ev.clientY, t: agora };
      }
    });
    const fim = (ev) => {
      if (ev.pointerId === joystickPointer) { releaseJoystick(ev.pointerId); return; }
      if (!dedos.delete(ev.pointerId)) return;
      if (dedos.size < 2) soltaPinca();
      if (dedos.size === 0) soltaOlhar();
      else if (dedos.size === 1 && !pinca) { const [a] = [...dedos.values()]; game.look.drag = { x0: a.x - game.look.x, y0: a.y - game.look.y }; lastDrag = null; }
    };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) tela.addEventListener(t, fim);
    const limpa = () => { dedos.clear(); soltaPinca(); if (game.look.drag) soltaOlhar(); };
    window.addEventListener('blur', limpa);
    document.addEventListener('visibilitychange', () => { if (document.hidden) limpa(); });
  }
  const mobileClosePanel = $('mobileClosePanel');
  if (mobileClosePanel) {
    const updateMobileClosePanel = () => {
      mobileClosePanel.hidden = !document.querySelector('.panel.is-open');
    };
    mobileClosePanel.addEventListener('click', () => {
      const panel = document.querySelector('.panel.is-open');
      const closeButton = panel && panel.querySelector('[data-a="fechar"], [id$="Close"]');
      if (closeButton) closeButton.click();
    });
    new window.MutationObserver(updateMobileClosePanel).observe(document.body, {
      attributes: true,
      attributeFilter: ['class'],
      childList: true,
      subtree: true,
    });
    updateMobileClosePanel();
  }

  let resizeFrame = 0;
  const resizeScene = () => {
    if (resizeFrame) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      if (game.scene) game.scene.resize();
    });
  };
  window.addEventListener('resize', resizeScene);
  window.addEventListener('orientationchange', resizeScene);
  window.addEventListener('pageshow', resizeScene);
  document.addEventListener('fullscreenchange', resizeScene);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', resizeScene);
    window.visualViewport.addEventListener('scroll', resizeScene);
  }
  if (window.ResizeObserver) {
    const viewportObserver = new window.ResizeObserver(resizeScene);
    viewportObserver.observe(document.documentElement);
  }
})();
