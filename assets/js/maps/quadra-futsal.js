/* Venti Experience — quadra de futsal acessada pela bola da Sala 4. */
(function () {
  'use strict';
  const DL = window.DL, T = DL.T, K = DL.isoKit;
  const W = 26, H = 18, COURT = { x: 5, y: 5, w: 16, h: 8 };
  const tiles = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) =>
    x === 0 || y === 0 || x === W - 1 || y === H - 1 ? '#' : '.').join(''));

  function pintarQuadra(canvas) {
    const g = canvas.getContext('2d');
    if (!g) throw new Error('Não foi possível desenhar o piso da quadra.');
    const areaX = T, areaY = T, areaW = (W - 2) * T, areaH = (H - 2) * T;
    const x0 = COURT.x * T + 2, y0 = COURT.y * T + 2;
    const x1 = (COURT.x + COURT.w) * T - 2, y1 = (COURT.y + COURT.h) * T - 2;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    g.save();
    g.fillStyle = '#147b43';
    g.fillRect(areaX, areaY, areaW, areaH);
    for (let y = areaY; y < areaY + areaH; y += 32) {
      g.fillStyle = ((y / 32) | 0) % 2 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.025)';
      g.fillRect(areaX, y, areaW, 16);
    }

    g.fillStyle = '#df6f1c';
    g.fillRect(x0, y0, x1 - x0, y1 - y0);
    for (let x = x0 + 16; x < x1; x += 32) {
      g.fillStyle = ((x / 32) | 0) % 2 ? 'rgba(255,206,132,0.045)' : 'rgba(120,49,12,0.035)';
      g.fillRect(x, y0, 16, y1 - y0);
    }

    g.strokeStyle = '#f5f2df';
    g.lineWidth = 1.5;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeRect(x0, y0, x1 - x0, y1 - y0);
    g.beginPath();
    g.moveTo(cx, y0);
    g.lineTo(cx, y1);
    g.stroke();
    g.beginPath();
    g.ellipse(cx, cy, 17, 17, 0, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#f5f2df';
    for (const x of [cx, x0 + 34, x1 - 34]) {
      g.beginPath();
      g.arc(x, cy, 1.5, 0, Math.PI * 2);
      g.fill();
    }
    const areaDepth = 35, areaHalf = 29;
    g.strokeRect(x0, cy - areaHalf, areaDepth, areaHalf * 2);
    g.strokeRect(x1 - areaDepth, cy - areaHalf, areaDepth, areaHalf * 2);
    g.setLineDash([4, 3]);
    g.beginPath();
    g.arc(x0 + areaDepth, cy, 27, -Math.PI / 2, Math.PI / 2);
    g.stroke();
    g.beginPath();
    g.arc(x1 - areaDepth, cy, 27, Math.PI / 2, Math.PI * 1.5);
    g.stroke();
    g.setLineDash([]);
    g.restore();
  }

  function desenharTraves(g, sc, e) {
    const x = e.id === 'TRAVE-ESQUERDA' ? e.px + 2 : e.px - 2, cy = e.py + 8, z = 1, half = 17;
    K.isoT(g, sc);
    for (const dy of [-half, half]) {
      K.line(g, [x, cy + dy, z], [x, cy + dy, z + 13], '#f4f3e7', 1.5);
    }
    K.line(g, [x, cy - half, z + 13], [x, cy + half, z + 13], '#f4f3e7', 1.5);
    K.line(g, [x, cy - half, z + 1], [x, cy + half, z + 1], '#8e9690', 0.8);
    for (let dy = -half + 5; dy < half; dy += 7) {
      K.line(g, [x, cy + dy, z + 1], [x, cy + dy, z + 12], 'rgba(223,232,218,0.55)', 0.55);
    }
  }

  function desenharCerca(g, sc, e) {
    K.isoT(g, sc);
    const frente = e.axis === 'x';
    const x0 = frente ? e.px + 2 : e.px - 2;
    const x1 = frente ? e.px + e.tw * T - 2 : x0;
    const y0 = frente ? e.py - 2 : e.py;
    const y1 = frente ? y0 : e.py + e.th * T - 2;
    const postes = frente ? x1 - x0 : y1 - y0;
    for (const z of [2, 8, 16]) K.line(g, [x0, y0, z], [x1, y1, z], '#b9c5b9', z === 16 ? 1.2 : 0.75);
    for (let d = 0; d <= postes; d += 8) {
      const x = frente ? x0 + d : x0, y = frente ? y0 : y0 + d;
      K.line(g, [x, y, 2], [x, y, 16], '#aab6ab', 0.55);
    }
  }

  function desenharSaida(g, sc, e) {
    const x = e.px + 8, y = e.py + 8;
    K.isoT(g, sc);
    K.box(g, x - 6, y - 3, x + 6, y + 3, 0, 3, { s: '#35433b', e: '#29372f', t: '#75877a' });
    K.box(g, x - 4, y - 2, x + 4, y + 2, 3, 19, { s: '#3f9e66', e: '#276b46', t: '#a5e0b3' });
    K.box(g, x - 2, y - 1, x + 2, y + 1, 19, 21, { s: '#29734a', e: '#1e5838', t: '#d9f3dd' });
  }

  const items = [
    { id: 'TRAVE-ESQUERDA', kind: 'quadra-trave', tx: COURT.x, ty: 8, solid: false,
      isoRect: [COURT.x * T - 1, 8 * T - 1, COURT.x * T + 1, 10 * T + 1], isoH: 17, drawIso: desenharTraves },
    { id: 'TRAVE-DIREITA', kind: 'quadra-trave', tx: COURT.x + COURT.w, ty: 8, solid: false,
      isoRect: [(COURT.x + COURT.w) * T - 1, 8 * T - 1, (COURT.x + COURT.w) * T + 1, 10 * T + 1], isoH: 17, drawIso: desenharTraves },
    { id: 'CERCA-FRENTE', kind: 'quadra-cerca', tx: COURT.x, ty: COURT.y + COURT.h, tw: COURT.w, th: 1,
      axis: 'x', solid: false, isoRect: [COURT.x * T, (COURT.y + COURT.h) * T, (COURT.x + COURT.w) * T, (COURT.y + COURT.h) * T + 1],
      isoH: 19, drawIso: desenharCerca },
    { id: 'CERCA-LATERAL', kind: 'quadra-cerca', tx: COURT.x + COURT.w, ty: COURT.y, tw: 1, th: COURT.h,
      axis: 'y', solid: false, isoRect: [(COURT.x + COURT.w) * T, COURT.y * T, (COURT.x + COURT.w) * T + 1, (COURT.y + COURT.h) * T],
      isoH: 19, drawIso: desenharCerca },
    { id: 'VOLTAR-SALA-4', kind: 'quadra-saida', tx: 2, ty: 8, solid: false, drawIso: desenharSaida, isoH: 23, useDist: 28 },
  ];

  DL.registerMap({
    id: 'quadra-futsal',
    name: 'Quadra de futsal',
    tiles,
    items,
    spawn: [4, 9],
    spawnDir: 'right',
    portals: [],
    rooms: [{ x: 1, y: 1, w: W - 2, h: H - 2,
      style: { wall: 'quadra-futsal', wallColor: '#deddd2', light: 'bright' } }],
    camera: { tilesWide: 20, minTilesHigh: 9, pixelH: 480, minS: 2 },
    enter(game) {
      DL.FacKit.prepararSalas(game);
      DL.FacKit.esconderMissao(true);
      pintarQuadra(game.scene.floor);
      game.world.byId['VOLTAR-SALA-4'].ix = 2 * T + 8;
      game.world.byId['VOLTAR-SALA-4'].iy = 8 * T + 8;
      game.toast('Quadra de futsal');
    },
    leave() {
      DL.FacKit.esconderMissao(false);
    },
    background(g) {
      g.fillStyle = '#5c6159';
      g.fillRect(0, 0, g.canvas.width, g.canvas.height);
    },
    useLabel(game, e) {
      return e.id === 'VOLTAR-SALA-4' ? 'Voltar para a sala de Educação Física' : '';
    },
    use(game, e) {
      if (e.id !== 'VOLTAR-SALA-4') return;
      if (DL.sfx) DL.sfx.blip();
      game.goTo('faculdade-sala4-aula', [10, 2]);
    },
  });
})();
