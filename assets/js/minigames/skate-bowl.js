/* Skate livre no bowl: usa o mesmo renderer 2.5D das quadras. */
(function () {
  'use strict';
  const DL = window.DL = window.DL || {};
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let session = null;
  const directions = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };

  function criarEstado(o, geo) {
    const e = geo.BOWL[0];
    const x = Number.isFinite(o.x) ? o.x : e.cx;
    const y = Number.isFinite(o.y) ? o.y : e.cy;
    return { x, y, z: geo.bowlZ(x, y), vx: clamp(o.vx || 0, -100, 100), vy: clamp(o.vy || 0, -100, 100), vz: 0,
      ar: false, tempoAr: 0, manobra: null, pontos: 0, combo: 0, queda: 0, mensagem: 'Explore as duas bacias', angulo: 0 };
  }

  function saltar(s, keys) {
    if (s.ar || s.queda) return;
    const nome = keys.has('ArrowLeft') || keys.has('KeyA') ? 'Kickflip' : keys.has('ArrowRight') || keys.has('KeyD') ? 'Heelflip'
      : keys.has('ArrowUp') || keys.has('KeyW') ? '360' : keys.has('ArrowDown') || keys.has('KeyS') ? 'Grab' : 'Ollie';
    const dur = { Ollie: 0.18, Kickflip: 0.36, Heelflip: 0.36, '360': 0.5, Grab: 0.28 }[nome];
    s.ar = true; s.tempoAr = 0; s.vz = Math.max(0, s.vz) + 54;
    s.manobra = { nome, dur }; s.mensagem = nome;
  }

  // Subpassos limitam a integração e evitam atravessar a parede em frames longos.
  function passo(s, dt, keys, geo) {
    dt = clamp(dt, 0, 0.05);
    const count = Math.max(1, Math.ceil(dt / 0.008));
    for (let step = 0; step < count; step++) {
      const h = dt / count;
      if (s.queda > 0) { s.queda = Math.max(0, s.queda - h); continue; }
      let ix = 0, iy = 0;
      for (const key of keys) if (directions[key]) { ix += directions[key][0]; iy += directions[key][1]; }
      const len = Math.hypot(ix, iy) || 1;
      const z0 = geo.bowlZ(s.x, s.y);
      const gx = (geo.bowlZ(s.x + 0.4, s.y) - geo.bowlZ(s.x - 0.4, s.y)) / 0.8;
      const gy = (geo.bowlZ(s.x, s.y + 0.4) - geo.bowlZ(s.x, s.y - 0.4)) / 0.8;
      const gravity = s.ar ? 0 : 115 / (1 + gx * gx + gy * gy);
      s.vx += (ix / len * 100 - gx * gravity) * h;
      s.vy += (iy / len * 100 - gy * gravity) * h;
      const friction = Math.exp(-(s.ar ? 0.12 : 0.65) * h);
      s.vx *= friction; s.vy *= friction;
      const speed = Math.hypot(s.vx, s.vy);
      if (speed > 115) { s.vx *= 115 / speed; s.vy *= 115 / speed; }
      if (speed > 1) s.angulo = Math.atan2(s.vy, s.vx);
      s.x += s.vx * h; s.y += s.vy * h;
      const floor = geo.bowlZ(s.x, s.y);
      if (!s.ar) {
        s.vz = (floor - z0) / Math.max(h, 0.0001);
        s.z = floor;
        if (geo.bowlR(s.x, s.y) > 0.94 && s.vz > 20) {
          s.ar = true; s.tempoAr = 0; s.mensagem = 'Air no coping';
          s.manobra = { nome: 'Air no coping', dur: 0.15 };
        }
      } else {
        s.tempoAr += h; s.vz -= 115 * h; s.z += s.vz * h;
        if (s.z <= floor && s.vz <= 0) {
          const sucesso = !s.manobra || s.tempoAr >= s.manobra.dur;
          s.z = floor; s.ar = false; s.vz = 0;
          if (sucesso) {
            s.combo = Math.min(8, s.combo + 1);
            s.pontos += Math.round((s.manobra && s.manobra.nome !== 'Ollie' ? 200 : 100) * s.combo);
            s.mensagem = (s.manobra ? s.manobra.nome : 'Air') + ' · aterrissou!';
          } else {
            s.combo = 0; s.queda = 0.75; s.vx *= 0.2; s.vy *= 0.2; s.mensagem = 'Queda · tente completar a manobra no ar';
          }
          s.manobra = null;
        }
      }
    }
  }

  function borda(s, geo) {
    let e = geo.BOWL[0], best = Infinity;
    for (const b of geo.BOWL) {
      const r = Math.hypot((s.x - b.cx) / b.rx, (s.y - b.cy) / b.ry);
      if (r < best) { best = r; e = b; }
    }
    let dx = (s.x - e.cx) / e.rx, dy = (s.y - e.cy) / e.ry;
    if (Math.hypot(dx, dy) < 0.01) { dx = 1; dy = 0; }
    const d = Math.hypot(dx, dy); dx /= d; dy /= d;
    let r = 1.12, x, y;
    do { x = e.cx + dx * e.rx * r; y = e.cy + dy * e.ry * r; r += 0.05; } while (geo.bowlR(x, y) < 1.08 && r < 4);
    return { x, y };
  }

  function desmontar(s, callback) {
    if (session !== s) return;
    session = null;
    window.cancelAnimationFrame(s.raf);
    for (const [target, event, fn, capture] of s.listeners) target.removeEventListener(event, fn, capture);
    s.root.remove(); s.game.locked = s.locked;
    if (s.game.keys) s.game.keys.clear();
    if (callback && typeof s.options.aoSair === 'function') {
      const p = borda(s.state, s.geo);
      s.options.aoSair(p.x, p.y, s.state.vx, s.state.vy);
    }
    if (s.focus && s.focus.focus) s.focus.focus();
  }

  function pedirSaida(s) {
    if (s.saindo) return;
    s.saindo = true; s.trans = 0; s.keys.clear();
    s.scene.transicao({ alvo: [s.state.x, s.state.y, 0], dist: 290, pitch: Math.atan(1 / Math.sqrt(2)), yaw: -Math.PI / 4, fov: 0.7 }, 1.3);
  }

  function desenhar(s, dt) {
    const c = s.scene, p = s.state;
    c.comecar(dt);
    if (c.ceu) c.ceu('#0a1024', '#303850');
    if (DL.SkateBowlCenario) {
      try { DL.SkateBowlCenario.desenhar(c, s.tempo, s.game); }
      catch (err) { if (!s.erroCenario) { console.warn('Cenário do skate indisponível', err); s.erroCenario = true; } }
    }
    const floor = s.geo.bowlZ(p.x, p.y);
    const shadow = [];
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; shadow.push([p.x + Math.cos(a) * 6, p.y + Math.sin(a) * 3, floor + 0.25]); }
    c.poligono(shadow, { cor: 'rgba(0,0,0,.35)' });
    const a = p.angulo + (p.ar && p.manobra && p.manobra.nome === '360' ? p.tempoAr * Math.PI * 4 : 0);
    const flip = p.ar && p.manobra && /flip/.test(p.manobra.nome) ? Math.cos(p.tempoAr / p.manobra.dur * Math.PI * 2) : 1;
    const board = [[-7, -2], [7, -2], [8, 0], [7, 2], [-7, 2], [-8, 0]].map(([x, y]) => [p.x + Math.cos(a) * x - Math.sin(a) * y * flip, p.y + Math.sin(a) * x + Math.cos(a) * y * flip, p.z + 1]);
    c.poligono(board, { cor: '#f5b544', contorno: '#171723', lw: 2 });
    for (const x of [-4, 4]) for (const y of [-2, 2]) {
      const wx = p.x + Math.cos(a) * x - Math.sin(a) * y, wy = p.y + Math.sin(a) * x + Math.cos(a) * y;
      c.linha([wx, wy, p.z - 0.4], [wx, wy, p.z + 0.7], '#161622', 3);
    }
    const dir = Math.abs(p.vx) > Math.abs(p.vy) ? (p.vx < 0 ? 'left' : 'right') : (p.vy < 0 ? 'up' : 'down');
    const frame = s.frames[dir] || null;
    c.billboard(frame, p.x, p.y, p.z + 2, { sombra: false, contorno: '#151521', alpha: p.queda ? 0.5 : 1 });
    c.terminar();
    s.root.style.opacity = String(s.saindo ? 1 - clamp((s.trans - 0.8) / 0.5, 0, 1) : clamp(s.trans / 0.35, 0, 1));
    s.root.querySelector('[data-sk-pontos]').textContent = String(p.pontos);
    s.root.querySelector('[data-sk-combo]').textContent = '×' + p.combo;
    s.root.querySelector('[data-sk-manobra]').textContent = p.mensagem;
  }

  function entrar(game, options) {
    if (session || !game || !game.player || !DL.PracaSkate || !DL.SB3D) return false;
    options = options || {};
    const root = document.createElement('section');
    root.id = 'skate-bowl'; root.className = 'sk-root skate-bowl';
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Skate no bowl'); root.setAttribute('aria-modal', 'true');
    root.innerHTML = '<div class="sk-broadcast"><canvas class="sk-canvas skate-bowl__canvas"></canvas><div class="sk-hud skate-bowl__hud"><strong class="sk-score" data-sk-pontos>0</strong><span class="sk-combo" data-sk-combo>×0</span><span class="sk-trick" data-sk-manobra>Drop no bowl</span><p class="sk-hint" data-sk-dica>WASD / setas: andar · Espaço: ollie · Espaço + direção: manobra · E / Esc: sair</p><button class="sk-exit" data-sk-sair>Sair do bowl</button></div><div class="sk-touch skate-bowl__touch"><button data-sk-key="ArrowLeft" aria-label="Esquerda">◀</button><button data-sk-key="ArrowUp" aria-label="Frente">▲</button><button data-sk-key="ArrowDown" aria-label="Trás">▼</button><button data-sk-key="ArrowRight" aria-label="Direita">▶</button><button data-sk-key="Space">Ollie</button></div></div>';
    root.querySelector('.sk-broadcast').className = 'sk-broadcast is-active';
    root.querySelector('[data-sk-sair]').className = 'sk-exit sk-leave-btn';
    root.querySelector('.sk-hud').style.cssText = 'max-width:94vw;box-sizing:border-box;flex-wrap:wrap;justify-content:center';
    const hint = root.querySelector('[data-sk-dica]');
    hint.style.cssText = 'position:fixed;bottom:76px;left:5%;width:90%;box-sizing:border-box;margin:0';
    root.querySelector('.sk-broadcast').appendChild(hint);
    // Essential layout remains usable even if the stylesheet is unavailable.
    root.style.cssText = 'position:fixed;inset:0;z-index:1000;background:#101724;opacity:0';
    const canvas = root.querySelector('canvas'); canvas.style.cssText = 'width:100%;height:100%;display:block';
    document.body.appendChild(root);
    const s = session = { root, canvas, game, options, geo: DL.PracaSkate, state: criarEstado(options, DL.PracaSkate), locked: game.locked,
      keys: new Set(), listeners: [], frames: {}, scene: DL.SB3D.criar(canvas), trans: 0, tempo: 0, last: null, focus: document.activeElement };
    game.locked = true;
    if (game.keys) game.keys.clear();
    if (DL.charFrame && game.player.look) for (const dir of ['left', 'right', 'up', 'down']) s.frames[dir] = DL.charFrame(game.player.look, dir, 'idle', false);
    const p = s.state;
    s.scene.transicao({ alvo: [p.x, p.y, 0], dist: 290, pitch: Math.atan(1 / Math.sqrt(2)), yaw: -Math.PI / 4, fov: 0.7 }, 0);
    s.scene.transicao({ alvo: [321, 406, -8], dist: 200, pitch: 0.75, yaw: 0, fov: 1 }, 1.4);
    function on(target, event, fn, capture) { target.addEventListener(event, fn, capture); s.listeners.push([target, event, fn, capture]); }
    on(window, 'keydown', (e) => {
      if (!directions[e.code] && !['Space', 'Escape', 'KeyE', 'Tab'].includes(e.code)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.code === 'Tab') { root.querySelector('[data-sk-sair]').focus(); return; }
      if (e.code === 'Escape' || e.code === 'KeyE') { if (!e.repeat) pedirSaida(s); return; }
      s.keys.add(e.code);
      if (e.code === 'Space' && !e.repeat && !s.saindo && s.trans >= 1.4) saltar(s.state, s.keys);
    }, true);
    on(window, 'keyup', (e) => { if (directions[e.code] || e.code === 'Space') { s.keys.delete(e.code); e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    on(window, 'blur', () => s.keys.clear());
    on(root.querySelector('[data-sk-sair]'), 'click', () => pedirSaida(s));
    for (const button of root.querySelectorAll('[data-sk-key]')) {
      button.className = 'sk-touch-btn' + (button.getAttribute('data-sk-key') === 'Space' ? ' sk-touch-btn--trick' : '');
      button.style.pointerEvents = 'auto';
      button.style.touchAction = 'none';
      on(button, 'pointerdown', (e) => { e.preventDefault(); button.setPointerCapture(e.pointerId); const key = button.getAttribute('data-sk-key'); s.keys.add(key); if (key === 'Space' && s.trans >= 1.4 && !s.saindo) saltar(p, s.keys); });
      const release = () => s.keys.delete(button.getAttribute('data-sk-key'));
      on(button, 'pointerup', release); on(button, 'pointercancel', release); on(button, 'lostpointercapture', release);
    }
    root.querySelector('[data-sk-sair]').focus();
    function tick(now) {
      if (session !== s) return;
      const dt = s.last === null ? 0 : clamp((now - s.last) / 1000, 0, 0.05); s.last = now; s.trans += dt; s.tempo += dt;
      const width = Math.max(320, Math.min(1600, window.innerWidth || 960)), height = Math.max(240, Math.min(1000, window.innerHeight || 540));
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      if (!s.saindo && s.trans >= 1.4) {
        passo(p, dt, s.keys, s.geo);
        s.scene.seguir([321 + (p.x - 321) * 0.32, 406 + (p.y - 406) * 0.32, -8], 1 - Math.exp(-dt * 4));
        if (s.geo.bowlR(p.x, p.y) > 1.05) pedirSaida(s);
      }
      desenhar(s, dt);
      if (s.saindo && s.trans >= 1.3) { desmontar(s, true); return; }
      s.raf = window.requestAnimationFrame(tick);
    }
    s.raf = window.requestAnimationFrame(tick);
    return true;
  }

  DL.SkateBowl = { entrar, ativo: () => !!session, sair: () => { if (session) desmontar(session, false); },
    fisica: { criarEstado, passo, saltar, borda } };
}());
