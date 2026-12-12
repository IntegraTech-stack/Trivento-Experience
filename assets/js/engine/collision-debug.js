/* Development-only collision inspector. Uses the engine's collision data, never model geometry. */
(function () {
  'use strict';
  const host = location.hostname;
  const local = location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]'].includes(host);
  const DL = window.DL;
  if (!local || !DL || !DL.Scene) return;

  let enabled = new URLSearchParams(location.search).get('colisoes') === '1';
  let decorations = true, selected = null, panel = null, toggle = null, status = null;
  const colors = { tile: '#fbbf24', solida: '#fb7185', fina: '#38bdf8', decorativa: '#4ade80' };
  const cache = new WeakMap();
  const original = DL.Scene.prototype.render;

  function point(scene, x, y) {
    return { x: (x - y) * scene.S - scene.ox, y: (x + y) * scene.S / 2 - scene.oy };
  }
  function describe(box) {
    return box ? [box.id || (box.item && box.item.arte) || box.kind || 'Terreno', box.tipo].filter(Boolean).join(' · ') : 'Nenhuma colisão neste ponto';
  }
  function draw(scene) {
    if (!enabled || !scene.colisoes || !Number.isFinite(scene.S) || scene.S <= 0) return;
    const g = scene.ctx, canvas = scene.canvas;
    let entry = cache.get(scene);
    if (!entry || entry.world !== scene.world || entry.version !== (scene.world && scene.world.version)) {
      entry = { world: scene.world, version: scene.world && scene.world.version, boxes: scene.colisoes() };
      cache.set(scene, entry);
    }
    const boxes = entry.boxes;
    g.save();
    try {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.font = '11px monospace';
      g.lineWidth = 1.5;
      for (const box of boxes) {
        if (!decorations && box.tipo === 'decorativa') continue;
        const r = box.rect;
        if (!Array.isArray(r) || r.length !== 4 || !r.every(Number.isFinite)) continue;
        const pts = [point(scene, r[0], r[1]), point(scene, r[2], r[1]), point(scene, r[2], r[3]), point(scene, r[0], r[3])];
        if (Math.max(...pts.map((p) => p.x)) < 0 || Math.min(...pts.map((p) => p.x)) > canvas.width ||
            Math.max(...pts.map((p) => p.y)) < 0 || Math.min(...pts.map((p) => p.y)) > canvas.height) continue;
        const color = colors[box.tipo] || colors.solida;
        g.strokeStyle = color;
        g.fillStyle = color;
        g.setLineDash(box.tipo === 'decorativa' ? [3, 3] : []);
        g.beginPath();
        pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y));
        g.closePath();
        g.globalAlpha = 0.13;
        g.fill();
        g.globalAlpha = 0.9;
        g.stroke();
        if (box.tipo !== 'tile') {
          g.globalAlpha = 1;
          g.fillText(String(box.id || (box.item && box.item.arte) || box.kind || box.tipo).slice(0, 64), pts[0].x + 3, pts[0].y - 3);
        }
      }
      const p = scene.player;
      if (p) {
        const feet = [point(scene, p.x - 5, p.y - 4), point(scene, p.x + 5, p.y - 4),
          point(scene, p.x + 5, p.y - 0.5), point(scene, p.x - 5, p.y - 0.5)];
        g.globalAlpha = 1;
        g.setLineDash([]);
        g.strokeStyle = '#ffffff';
        g.beginPath();
        feet.forEach((v, i) => i ? g.lineTo(v.x, v.y) : g.moveTo(v.x, v.y));
        g.closePath(); g.stroke();
      }
    } finally { g.restore(); }
    if (status) status.textContent = selected ? describe(selected) : 'Alt + clique no chão para identificar o objeto';
  }
  DL.Scene.prototype.render = function () {
    const result = original.apply(this, arguments);
    if (enabled && !this.drawInstead) draw(this);
    return result;
  };

  function setEnabled(value) {
    enabled = !!value;
    selected = null;
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(enabled));
      toggle.textContent = enabled ? 'Colisões: ligadas (F8)' : 'Colisões: desligadas (F8)';
    }
    if (panel) panel.classList.toggle('is-active', enabled);
  }
  function mount() {
    if (panel || !document.body) return;
    panel = document.createElement('aside');
    panel.className = 'collision-debug';
    panel.setAttribute('aria-label', 'Depuração de colisões — desenvolvimento');
    toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.addEventListener('click', () => setEnabled(!enabled));
    const options = document.createElement('label');
    options.className = 'collision-debug__options';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox'; checkbox.checked = true;
    checkbox.addEventListener('change', () => { decorations = checkbox.checked; });
    options.append(checkbox, document.createTextNode('Mostrar decorações'));
    const legend = document.createElement('p');
    legend.className = 'collision-debug__legend';
    legend.textContent = 'Amarelo: terreno · Rosa: sólido · Azul: hitbox fina · Verde: decoração · Branco: pés';
    status = document.createElement('output');
    status.className = 'collision-debug__status';
    panel.append(toggle, options, legend, status);
    document.body.appendChild(panel);
    setEnabled(enabled);
    const canvas = document.getElementById('game');
    if (canvas) canvas.addEventListener('pointerdown', (ev) => {
      if (!enabled || !ev.altKey || ev.button !== 0) return;
      const scene = DL.game && DL.game.scene;
      if (!scene || !scene.colisaoEm || !scene.S) return;
      const bounds = canvas.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const ix = ((ev.clientX - bounds.left) * canvas.width / bounds.width + scene.ox) / scene.S;
      const iy = ((ev.clientY - bounds.top) * canvas.height / bounds.height + scene.oy) / scene.S;
      selected = scene.colisaoEm(iy + ix / 2, iy - ix / 2);
      status.textContent = describe(selected);
      ev.preventDefault(); ev.stopImmediatePropagation();
    }, { capture: true });
  }
  window.addEventListener('keydown', (ev) => {
    if (ev.key !== 'F8' || ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const target = ev.target;
    if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
    ev.preventDefault(); setEnabled(!enabled);
  });
  DL.CollisionDebug = { ativar: setEnabled, ativo: () => enabled };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
