/* Emotes — desenho e animação (jogador local e remotos).
   A lógica (catálogo, cooldown, rede) é de emotes-logica.js (DL.Emotes); aqui só se lê o estado dela
   a cada quadro e se desenha: poses no sprite, pulo, giro, partículas (notas, confete, palmas, poeira)
   e os balões sobre a cabeça. Ganchos na engine:
   - scene.js  Actor.frame()  -> DL.EmotesRender.frame(actor)   (troca o quadro do sprite)
   - scene.js  Scene.update() -> DL.EmotesRender.update(cena, dt) (estado + observarMovimento do local)
   - iso.js    drawActor()    -> actor.emoteLift                  (o pulo sobe o sprite, a sombra fica)
   - game.js   overlay        -> DL.EmotesRender.draw(g, cena)    (partículas e balões, por cima)
   Os remotos chamam observarMovimento em online/jogadores-remotos.js. */
(function () {
  'use strict';
  const DL = window.DL;
  const PI2 = Math.PI * 2;
  const DIRS_GIRO = ['down', 'right', 'up', 'left'];
  const CONFETE = ['#f2c94c', '#e8a33d', '#ffffff', '#7ee0a1', '#ff8fa3', '#7cc8f8'];

  // ---------- quadros do personagem (um canvas por visual + direção + pose, feito uma vez) ----------
  const QUADROS = new WeakMap();
  function quadro(look, dir, pose) {
    if (!look || !DL.charFrame) return null;
    let m = QUADROS.get(look);
    if (!m) { m = new Map(); QUADROS.set(look, m); }
    const k = dir + '|' + pose;
    let img = m.get(k);
    if (!img) { img = DL.charFrame(look, dir, pose, false); m.set(k, img); }
    return img;
  }
  const parado = (a, dir) => (a.sheet && a.sheet[dir] ? a.sheet[dir].idle : null);
  const lateral = (dir) => dir === 'left' || dir === 'right';

  // ---------- estado por alvo ('local' ou userId) ----------
  // { chave, id, t0 (performance.now), tipo, dur (s|null), marca (para partículas periódicas) }
  const anim = new Map();
  let ligado = false;
  function ligar() {
    if (ligado || !DL.Emotes || typeof DL.Emotes.on !== 'function') return;
    ligado = true;
    DL.Emotes.on('inicio', (ev) => {
      if (!ev || !ev.emote) return;
      anim.delete(String(ev.alvo)); // o próximo update recomeça a animação do zero
    });
    DL.Emotes.on('fim', (ev) => {
      if (!ev) return;
      const alvo = String(ev.alvo), st = anim.get(alvo);
      if (st && st.ator && st.tipo === 'danca') poeira(st.ator, 5); // sai da pose com uma lufada de poeira
      if (st) st.saindo = performance.now(); // o balão de reação some com fade em vez de sumir seco
    });
  }

  function estadoDe(alvo) {
    try { return DL.Emotes && DL.Emotes.estado ? DL.Emotes.estado(alvo) : null; } catch (e) { return null; }
  }
  function observar(alvo, moving) {
    try { if (DL.Emotes && DL.Emotes.observarMovimento) DL.Emotes.observarMovimento(alvo, !!moving); } catch (e) { /* lógica ausente */ }
  }

  // ---------- partículas (coordenadas de mundo; z em pixels iso acima do chão) ----------
  const parts = [];
  function spawn(wx, wy, z, o) {
    if (parts.length > 220) parts.shift();
    parts.push(Object.assign({ wx, wy, z, vx: 0, vy: 0, vz: 0, g: 0, t: 0, life: 1, kind: 'dot', size: 1.5, color: '#fff', rot: 0, vr: 0 }, o));
  }
  function notas(a) {
    const i = Math.random() < 0.5 ? 0 : 1;
    spawn(a.x + (Math.random() - 0.5) * 10, a.y + (Math.random() - 0.5) * 6, 28 + Math.random() * 4, {
      vx: (Math.random() - 0.5) * 10, vy: (Math.random() - 0.5) * 6, vz: 14 + Math.random() * 6, life: 1.4,
      kind: 'glyph', glyph: i ? '♫' : '♪', color: i ? '#f2c94c' : '#ffb88c', size: 8, sway: Math.random() * PI2,
    });
  }
  function confete(a, n) {
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * PI2, sp = 10 + Math.random() * 16;
      spawn(a.x, a.y, 22 + Math.random() * 6, {
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, vz: 26 + Math.random() * 22, g: 70, life: 0.9 + Math.random() * 0.5,
        kind: i % 4 === 0 ? 'star' : 'chip', color: CONFETE[i % CONFETE.length], size: 1.6 + Math.random(), rot: Math.random() * PI2, vr: (Math.random() - 0.5) * 14,
      });
    }
  }
  function palma(a) {
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * PI2 + Math.random() * 0.4;
      spawn(a.x, a.y, 15, { vx: Math.cos(ang) * 9, vy: Math.sin(ang) * 9, vz: Math.sin(ang) * 6 + 4, life: 0.35, kind: 'spark', color: i % 2 ? '#fff6c8' : '#f2c94c', size: 1.4 });
    }
  }
  function poeira(a, n) {
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * PI2, sp = 6 + Math.random() * 8;
      spawn(a.x + Math.cos(ang) * 4, a.y + Math.sin(ang) * 3, 0.5, {
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, vz: 3 + Math.random() * 4, g: 10, life: 0.45 + Math.random() * 0.25,
        kind: 'puff', color: 'rgba(225,220,205,0.85)', size: 2 + Math.random() * 1.5,
      });
    }
  }

  // ---------- pose de cada emote: devolve { img, lift } e solta partículas ----------
  function animar(a, st, s, dt) {
    const id = st.id, d = a.dir;
    switch (id) {
      case 'acenar': {
        const b = Math.floor(s * 5) % 2;
        if (lateral(d)) return { img: quadro(a.look, d, b ? 'wave' : 'reach'), lift: 0 };
        return { img: quadro(a.look, 'down', b ? 'waveB' : 'wave'), lift: 0 };
      }
      case 'danca_pop': {
        const bat = s * 2.4, b = Math.floor(bat) % 2, f = bat % 1;
        if (s - st.marca >= 0.42) { st.marca = s; notas(a); }
        return { img: quadro(a.look, 'down', b ? 'danceB' : 'danceA'), lift: f < 0.35 ? Math.sin((f / 0.35) * Math.PI) * 1.5 : 0 };
      }
      case 'giro': {
        // gira pelas 4 direções (acelera no começo), com poeira no chão de vez em quando
        const vel = Math.min(11, 4 + s * 14);
        st.fase = (st.fase || 0) + vel * dt;
        if (s - st.marca >= 0.18) { st.marca = s; poeira(a, 2); }
        return { img: parado(a, DIRS_GIRO[Math.floor(st.fase) % 4]), lift: 0.5 + Math.abs(Math.sin(s * 9)) * 0.8, chao: true };
      }
      case 'comemorar': {
        const per = 0.62, n = Math.floor(s / per), f = (s % per) / per;
        if (n !== st.pulo) { st.pulo = n; confete(a, n === 0 ? 18 : 10); }
        const ar = f > 0.12 && f < 0.88;
        const lift = ar ? Math.sin(((f - 0.12) / 0.76) * Math.PI) * 9 : 0;
        return { img: ar ? quadro(a.look, 'down', f < 0.5 ? 'danceA' : 'danceB') : parado(a, 'down'), lift };
      }
      case 'palmas': {
        const b = Math.floor(s * 6) % 2;
        if (b && st.ultimaPalma !== Math.floor(s * 6)) { st.ultimaPalma = Math.floor(s * 6); palma(a); }
        return { img: b ? quadro(a.look, 'down', 'reach') : parado(a, 'down'), lift: 0 };
      }
      case 'pensando': {
        const dir = d === 'up' ? 'down' : d;
        return { img: quadro(a.look, dir, s % 3 < 0.15 ? 'idle' : 'talk') || parado(a, dir), lift: 0, pensa: true };
      }
      case 'sentar': {
        // sentado no chão de lado, respirando devagar
        const dir = lateral(d) ? d : 'right';
        return { img: quadro(a.look, dir, 'sitR'), lift: -Math.max(0, Math.sin(s * 1.6)) * 0.4 };
      }
      default:
        return null;
    }
  }

  // ---------- atualização por quadro ----------
  function atores(sc) {
    const out = [];
    if (sc.player) out.push(['local', sc.player]);
    const Rm = DL.Online && DL.Online.Remotos;
    if (Rm && typeof Rm.lista === 'function') for (const par of Rm.lista(sc)) out.push(par);
    return out;
  }

  function limparAtor(a) {
    a._emoFrame = null;
    a.emoteLift = 0;
    a._emoVis = null;
  }

  function update(sc, dt) {
    ligar();
    // partículas
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.t += dt;
      if (p.t >= p.life) { parts.splice(i, 1); continue; }
      p.vz -= p.g * dt;
      p.wx += p.vx * dt; p.wy += p.vy * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
      p.rot += p.vr * dt;
      if (p.z === 0) { p.vx *= 0.8; p.vy *= 0.8; }
    }
    if (!DL.Emotes) return;
    const agora = performance.now();
    const vistos = new Set();
    for (const [alvo, a] of atores(sc)) {
      vistos.add(alvo);
      // o jogador local é observado aqui; os remotos, em jogadores-remotos.js (depois da interpolação)
      if (alvo === 'local') {
        // sentar num móvel durante uma dança também conta como "sair do lugar"
        observar('local', a.moving || !!a.sitting);
      }
      const e = estadoDe(alvo), em = e && e.emote;
      let st = anim.get(alvo);
      if (!em) {
        if (st && st.tipo === 'reacao' && st.saindo && agora - st.saindo < 260) { st.ator = a; continue; } // balão some com fade
        if (st) anim.delete(alvo);
        limparAtor(a);
        continue;
      }
      const chave = em.id + '|' + (e.inicio || 0);
      if (!st || st.chave !== chave) {
        st = { chave, id: em.id, tipo: em.tipo, icone: em.icone, t0: agora, marca: -1, dur: em.loop ? null : (em.duracaoMs || 0) / 1000 };
        anim.set(alvo, st);
        if (em.tipo === 'danca' && em.id === 'giro') poeira(a, 6);
      }
      st.ator = a;
      st.saindo = null;
      const s = (agora - st.t0) / 1000;
      if (st.tipo !== 'danca' || a.hidden || a.moving || a.sitting) { limparAtor(a); a._emoVis = st; continue; }
      const r = animar(a, st, s, dt);
      a._emoFrame = r && r.img ? r.img : null;
      a.emoteLift = r ? r.lift || 0 : 0;
      st.chao = !!(r && r.chao);
      st.pensa = !!(r && r.pensa);
      a._emoVis = st;
    }
    for (const alvo of Array.from(anim.keys())) if (!vistos.has(alvo)) anim.delete(alvo);
  }

  // ---------- desenho (espaço de tela, como o apelido dos remotos) ----------
  function balaoRedondo(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function engrenagem(g, x, y, r, ang, cor) {
    g.save();
    g.translate(x, y); g.rotate(ang);
    g.fillStyle = cor;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      g.rect(-r * 0.18, -r * 1.15, r * 0.36, r * 0.4); // um dente; gira e faz o próximo
      g.rotate(PI2 / 8);
    }
    g.fill();
    g.beginPath(); g.arc(0, 0, r * 0.85, 0, PI2); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(0, 0, r * 0.35, 0, PI2); g.fill();
    g.restore();
  }

  function desenhaReacao(g, sc, a, st, agora) {
    const s = (agora - st.t0) / 1000;
    let alpha = 1, esc;
    if (s < 0.22) esc = 0.3 + (s / 0.22) * 0.95; // estoura passando do tamanho…
    else if (s < 0.36) esc = 1.25 - ((s - 0.22) / 0.14) * 0.25; // …e assenta
    else esc = 1;
    if (st.dur) { const resta = st.dur - s; if (resta < 0.3) alpha = Math.max(0, resta / 0.3); }
    if (st.saindo) alpha = Math.min(alpha, Math.max(0, 1 - (agora - st.saindo) / 260));
    if (alpha <= 0) return;
    const p = sc.worldToScreen(a.x, a.y, 48 + (a.z || 0) + (a.emoteLift || 0));
    const flut = Math.sin(s * 3.2) * 2;
    const W = 30 * esc, H = 26 * esc, x = p.x - W / 2, y = p.y - H - 6 * esc + flut;
    g.globalAlpha = alpha;
    g.fillStyle = 'rgba(0,0,0,0.25)';
    balaoRedondo(g, x + 1.5, y + 2, W, H, 9 * esc); g.fill();
    g.fillStyle = '#fffdf6';
    g.strokeStyle = '#c9952f'; g.lineWidth = 2;
    balaoRedondo(g, x, y, W, H, 9 * esc); g.fill(); g.stroke();
    // rabinho
    g.beginPath();
    g.moveTo(p.x - 4 * esc, y + H - 1); g.lineTo(p.x, y + H + 6 * esc); g.lineTo(p.x + 4 * esc, y + H - 1);
    g.closePath(); g.fill();
    g.beginPath(); g.moveTo(p.x - 4 * esc, y + H); g.lineTo(p.x, y + H + 6 * esc); g.lineTo(p.x + 4 * esc, y + H); g.stroke();
    g.fillStyle = '#fffdf6'; g.fillRect(p.x - 3 * esc, y + H - 2.5, 6 * esc, 3);
    // o ícone pulsa de leve
    const pul = 1 + Math.sin(s * 6) * 0.06;
    g.font = Math.round(16 * esc * pul) + 'px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#17202b';
    g.fillText(st.icone || '❤️', p.x, y + H / 2 + 1);
    g.textBaseline = 'alphabetic';
    g.globalAlpha = 1;
  }

  function desenhaPensando(g, sc, a, st, agora) {
    const s = (agora - st.t0) / 1000, k = Math.min(1, s / 0.25);
    const p = sc.worldToScreen(a.x, a.y, 44 + (a.z || 0));
    const cx = p.x + 16, cy = p.y - 20 + Math.sin(s * 2.4) * 1.5;
    g.globalAlpha = k;
    g.fillStyle = '#fffdf6'; g.strokeStyle = '#c9952f'; g.lineWidth = 1.5;
    // bolinhas do pensamento subindo da cabeça
    for (const [dx, dy, r] of [[4, 14, 2], [8, 8, 3]]) { g.beginPath(); g.arc(p.x + dx, p.y + dy - 14, r, 0, PI2); g.fill(); g.stroke(); }
    // nuvem
    g.beginPath();
    for (const [dx, dy, r] of [[-9, 2, 8], [0, -4, 10], [10, 1, 8], [2, 6, 8]]) { g.moveTo(cx + dx + r, cy + dy); g.arc(cx + dx, cy + dy, r, 0, PI2); }
    g.fill();
    g.beginPath();
    for (const [dx, dy, r] of [[-9, 2, 8], [0, -4, 10], [10, 1, 8], [2, 6, 8]]) { g.moveTo(cx + dx + r, cy + dy); g.arc(cx + dx, cy + dy, r, 0, PI2); }
    g.stroke();
    g.fillStyle = '#fffdf6';
    for (const [dx, dy, r] of [[-9, 2, 7], [0, -4, 9], [10, 1, 7], [2, 6, 7]]) { g.beginPath(); g.arc(cx + dx, cy + dy, r, 0, PI2); g.fill(); }
    // alterna engrenagem girando e "?" quicando
    if (Math.floor(s / 1.6) % 2 === 0) engrenagem(g, cx + 1, cy, 6, s * 2.5, '#8a6a2a');
    else {
      g.font = 'bold 15px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#c9952f';
      g.fillText('?', cx + 1, cy + 1 - Math.abs(Math.sin(s * 5)) * 3);
      g.textBaseline = 'alphabetic';
    }
    g.globalAlpha = 1;
  }

  function desenhaChao(g, sc, a, st, agora) {
    // anel giratório no chão (achatado como o piso iso) + riscos de velocidade
    const s = (agora - st.t0) / 1000, k = sc.S / (sc.dpr || 1);
    const p = sc.worldToScreen(a.x, a.y, 0);
    const rx = 11 * k, ry = 5.5 * k;
    g.save();
    g.translate(p.x, p.y + 0.5 * k);
    g.globalAlpha = 0.45 + Math.sin(s * 10) * 0.1;
    g.strokeStyle = '#f2c94c'; g.lineWidth = Math.max(1, 1.2 * k);
    g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, PI2); g.stroke();
    g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(1, 1.5 * k);
    for (let i = 0; i < 3; i++) {
      const a0 = s * 9 + (i / 3) * PI2;
      g.beginPath(); g.ellipse(0, 0, rx * 0.8, ry * 0.8, 0, a0, a0 + 0.9); g.stroke();
    }
    g.restore();
  }

  function desenhaParticulas(g, sc) {
    const k = sc.S / (sc.dpr || 1);
    for (const p of parts) {
      const q = sc.worldToScreen(p.wx, p.wy, p.z);
      const vida = 1 - p.t / p.life;
      g.globalAlpha = Math.max(0, Math.min(1, vida * 1.6));
      if (p.kind === 'glyph') {
        g.font = 'bold ' + Math.round(p.size * k) + 'px monospace';
        g.textAlign = 'center';
        const x = q.x + Math.sin(p.t * 5 + p.sway) * 2 * k;
        g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillText(p.glyph, x + k * 0.6, q.y + k * 0.6);
        g.fillStyle = p.color; g.fillText(p.glyph, x, q.y);
      } else if (p.kind === 'chip') {
        g.save(); g.translate(q.x, q.y); g.rotate(p.rot);
        g.fillStyle = p.color; g.fillRect(-p.size * k / 2, -p.size * k / 4, p.size * k, p.size * k / 2);
        g.restore();
      } else if (p.kind === 'star' || p.kind === 'spark') {
        const r = p.size * k * (p.kind === 'spark' ? 1 : 1.2);
        g.save(); g.translate(q.x, q.y); g.rotate(p.rot);
        g.fillStyle = p.color;
        g.beginPath();
        for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * 0.4 : r, an = (i / 8) * PI2; g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
        g.closePath(); g.fill();
        g.restore();
      } else if (p.kind === 'puff') {
        g.fillStyle = p.color;
        g.beginPath(); g.arc(q.x, q.y, p.size * k * (1 + (1 - vida) * 0.8), 0, PI2); g.fill();
      } else {
        g.fillStyle = p.color; g.fillRect(q.x, q.y, p.size * k, p.size * k);
      }
    }
    g.globalAlpha = 1;
  }

  function draw(g, sc) {
    if (!sc || !sc.worldToScreen || sc.peopleAlpha === 0) return;
    const agora = performance.now();
    g.save();
    g.setTransform(sc.dpr || 1, 0, 0, sc.dpr || 1, 0, 0);
    for (const st of anim.values()) {
      const a = st.ator;
      if (!a || a.hidden || !st.chao || a.moving) continue;
      desenhaChao(g, sc, a, st, agora);
    }
    desenhaParticulas(g, sc);
    for (const st of anim.values()) {
      const a = st.ator;
      if (!a || a.hidden) continue;
      if (st.tipo === 'reacao') desenhaReacao(g, sc, a, st, agora);
      else if (st.pensa && !a.moving) desenhaPensando(g, sc, a, st, agora);
    }
    g.restore();
  }

  // o quadro do sprite durante uma dança/ação (null: segue o quadro normal)
  function frame(a) {
    return a && a._emoFrame && !a.moving && !a.sitting ? a._emoFrame : null;
  }

  DL.EmotesRender = {
    update,
    draw,
    frame,
    // limpa partículas e animações (troca de mapa)
    limpar() { parts.length = 0; anim.clear(); },
  };
})();
