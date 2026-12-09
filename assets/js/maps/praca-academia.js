/* Trivento Experience — Sul da Pista de Skate + Academia ao Ar Livre (Praça Jovem).
   Carrega ANTES de maps/praca.js, que chama DL.PracaAcademia (itens, pintaChao, entra, atualiza, overlay, sai, rotulo, usa).
   Desenha em estética cartoon com contornos escuros usando DL.isoKit e DL.Praca.arte.kit. */
(function () {
  'use strict';

  const root = typeof window !== 'undefined' ? window : globalThis;
  const DL = (root.DL = root.DL || {});
  const T = DL.T || 16;
  const R = DL.R;
  const K = () => DL.isoKit;
  const KIT = () => DL.Praca && DL.Praca.arte && DL.Praca.arte.kit;

  const ACAD_AREA = { x0: 22, y0: 19, x1: 25, y1: 32 };

  const APARELHOS = [
    { id: 'PRACA-ACAD-BARRA', tipo: 'barra', tx: 24, ty: 19, rotulo: 'Treinar na barra fixa', msg: 'Mandando bem na barra fixa!', poseA: 'reach', poseB: 'wave' },
    { id: 'PRACA-ACAD-PARALELAS', tipo: 'paralelas', tx: 23, ty: 21, rotulo: 'Treinar nas paralelas', msg: 'Força nas barras paralelas!', poseA: 'reach', poseB: null },
    { id: 'PRACA-ACAD-CAMINHADA', tipo: 'caminhada', tx: 24, ty: 23, rotulo: 'Usar simulador de caminhada', msg: 'Ritmo firme no simulador!', poseA: 'walkA', poseB: 'walkB' },
    { id: 'PRACA-ACAD-SUPINO', tipo: 'supino', tx: 23, ty: 25, rotulo: 'Fazer supino', msg: 'Série de supino em andamento!', poseA: 'reach', poseB: 'wave' },
    { id: 'PRACA-ACAD-ROTACAO', tipo: 'rotacao', tx: 24, ty: 27, rotulo: 'Usar volante de rotação', msg: 'Aquecendo os ombros no volante!', poseA: 'wave', poseB: 'waveB' },
    { id: 'PRACA-ACAD-ABDOMINAL', tipo: 'abdominal', tx: 23, ty: 29, rotulo: 'Fazer abdominal', msg: 'Foco no abdominal!', poseA: 'sitR', poseB: 'reach' },
    { id: 'PRACA-ACAD-PLACA', tipo: 'placa', tx: 24, ty: 31, rotulo: 'Ler placa da academia', msg: 'Academia ao Ar Livre: alongue-se e alterne os aparelhos!', placa: true },
  ];

  const APARELHO_POR_ID = {};
  for (const a of APARELHOS) APARELHO_POR_ID[a.id] = a;

  const SPR = {};
  const sprite = (id, fazer) => SPR[id] || (SPR[id] = fazer());
  const desenha = (id, fazer) => (g, sc) => {
    const kit = KIT();
    if (!kit || !K()) return null;
    const s = sprite(id, fazer);
    K().isoT(g, sc);
    g.drawImage(s.c, s.X0, s.Y0);
    return null;
  };

  /* ------------------------------------------------------------------ */
  /* Obstáculos novos de skate (sul da pista: geo.OBST)                  */
  /* ------------------------------------------------------------------ */
  function fazObstaculo(o) {
    const k = K();
    const x0 = o.x0 * T, y0 = o.y0 * T, x1 = o.x1 * T, y1 = o.y1 * T, h = o.h || 6;

    if (o.tipo === 'kicker') {
      return KIT().isoSpr(x0 - 2, y0 - 2, x1 + 2, y1 + 2, h + 4, 4, (obj, g) => {
        // Lateral sul e face traseira (leste)
        k.poly(g, [[x0, y1, 0], [x1, y1, 0], [x1, y1, h]], '#2f4fa8');
        k.poly(g, [[x1, y0, 0], [x1, y1, 0], [x1, y1, h], [x1, y0, h]], '#243d82');
        // Rampa inclinada subindo de x0 (0) até x1 (h)
        k.poly(g, [[x0, y0, 0], [x1, y0, h], [x1, y1, h], [x0, y1, 0]], '#8c92a2');
        // Faixa amarela e coping metálico no topo
        k.line(g, [x0, y1, 0], [x1, y1, h], '#181a22', 1.2);
        k.line(g, [x1, y0, h + 0.3], [x1, y1, h + 0.3], '#181a22', 2.2);
        k.line(g, [x1, y0, h + 0.3], [x1, y1, h + 0.3], '#eef1f5', 1.1);
        k.line(g, [x1, y1, 0], [x1, y1, h], '#181a22', 1.2);
        obj.noite(0.28);
      });
    }

    if (o.tipo === 'piramide') {
      const xm0 = (o.x0 + 1) * T;
      const xm1 = (o.x1 - 1) * T;
      return KIT().isoSpr(x0 - 2, y0 - 2, x1 + 2, y1 + 2, h + 4, 4, (obj, g) => {
        // Face sul colorida (street art)
        k.poly(g, [[x0, y1, 0], [xm0, y1, 0], [xm0, y1, h]], '#c2357a');
        k.poly(g, [[xm0, y1, 0], [xm1, y1, 0], [xm1, y1, h], [xm0, y1, h]], '#c2357a');
        k.poly(g, [[xm1, y1, 0], [x1, y1, 0], [xm1, y1, h]], '#9e2660');
        // Rampas e mesa plana no topo
        k.poly(g, [[x0, y0, 0], [xm0, y0, h], [xm0, y1, h], [x0, y1, 0]], '#7e8494');
        k.poly(g, [[xm0, y0, h], [xm1, y0, h], [xm1, y1, h], [xm0, y1, h]], '#8f96a6');
        k.poly(g, [[xm1, y0, h], [x1, y0, 0], [x1, y1, 0], [xm1, y1, h]], '#9ea4b4');
        // Contornos escuros e cantoneiras metálicas
        k.line(g, [xm0, y0, h + 0.3], [xm0, y1, h + 0.3], '#eef1f5', 1.2);
        k.line(g, [xm1, y0, h + 0.3], [xm1, y1, h + 0.3], '#eef1f5', 1.2);
        k.line(g, [x0, y1, 0], [xm0, y1, h], '#181a22', 1.1);
        k.line(g, [xm0, y1, h], [xm1, y1, h], '#181a22', 1.1);
        k.line(g, [xm1, y1, h], [x1, y1, 0], '#181a22', 1.1);
        obj.noite(0.28);
      });
    }

    if (o.tipo === 'rail') {
      const ym = (y0 + y1) * 0.5;
      return KIT().isoSpr(x0 - 2, ym - 3, x1 + 2, ym + 3, h + 4, 4, (obj, g) => {
        for (const px of [x0 + 3, x1 - 4]) {
          k.box(g, px, ym - 0.6, px + 1.2, ym + 0.6, 0, h, { s: '#3a3f4a', e: '#2c3038', t: '#525866' });
        }
        k.box(g, x0, ym - 0.8, x1, ym + 0.8, h - 0.6, h + 0.8, { s: '#b8bec8', e: '#969da8', t: '#eef1f5' });
        k.line(g, [x0, ym + 0.8, h + 0.8], [x1, ym + 0.8, h + 0.8], '#181a22', 0.9);
        obj.noite(0.25);
      });
    }

    // Caixote de concreto com cantoneira metálica
    return KIT().isoSpr(x0 - 2, y0 - 2, x1 + 2, y1 + 2, h + 4, 4, (obj, g) => {
      k.box(g, x0, y0, x1, y1, 0, h, { s: '#5f6470', e: '#6b707c', t: '#858a96' });
      k.line(g, [x0, y1, h + 0.2], [x1, y1, h + 0.2], '#eef1f5', 1.4);
      k.line(g, [x1, y0, h + 0.2], [x1, y1, h + 0.2], '#eef1f5', 1.4);
      k.line(g, [x0, y1, 0], [x1, y1, 0], '#181a22', 1);
      obj.noite(0.28);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Aparelhos da Academia ao Ar Livre                                   */
  /* ------------------------------------------------------------------ */
  const VERDE = { s: '#1f7a53', e: '#165a3d', t: '#2ca370' };
  const AMARELO = { s: '#d49a1a', e: '#b07e12', t: '#facc15' };
  const ACO = { s: '#9aa3ad', e: '#7b848e', t: '#dde3ea' };
  const ESCURO = { s: '#2c3038', e: '#1d2026', t: '#3f4550' };

  function fazAparelho(a) {
    const k = K();
    const x0 = a.tx * T, y0 = a.ty * T, x1 = (a.tx + 1) * T, y1 = (a.ty + 1) * T;
    const cx = (x0 + x1) * 0.5, cy = (y0 + y1) * 0.5;

    return KIT().isoSpr(x0 - 2, y0 - 2, x1 + 2, y1 + 2, 34, 4, (obj, g) => {
      if (a.tipo === 'barra') {
        k.box(g, cx - 1, y0 + 2, cx + 1, y0 + 4, 0, 26, VERDE);
        k.box(g, cx - 1, y1 - 4, cx + 1, y1 - 2, 0, 26, VERDE);
        k.box(g, cx - 0.8, y0 + 2, cx + 0.8, y1 - 2, 24.5, 26.2, AMARELO);
        k.line(g, [cx, y0 + 2, 26.4], [cx, y1 - 2, 26.4], '#181a22', 1);
      } else if (a.tipo === 'paralelas') {
        for (const px of [x0 + 3, x1 - 4.5]) {
          for (const py of [y0 + 3, y1 - 4.5]) {
            k.box(g, px, py, px + 1.5, py + 1.5, 0, 12, VERDE);
          }
          k.box(g, px - 0.2, y0 + 2.5, px + 1.7, y1 - 2.5, 11.5, 13.2, AMARELO);
        }
      } else if (a.tipo === 'caminhada') {
        k.box(g, x0 + 3, y0 + 3, x1 - 3, y1 - 3, 0, 1.5, ESCURO);
        k.box(g, cx - 1, cy - 1, cx + 1, cy + 1, 1.5, 16, VERDE);
        k.box(g, cx - 4, cy - 1, cx + 4, cy + 1, 15, 16.5, AMARELO);
        k.box(g, cx - 3, y0 + 4, cx - 1.5, y0 + 8, 2, 4, ESCURO);
        k.box(g, cx + 1.5, y1 - 8, cx + 3, y1 - 4, 2, 4, ESCURO);
      } else if (a.tipo === 'supino') {
        k.box(g, x0 + 2, cy - 2.5, x1 - 3, cy + 2.5, 3, 5.5, AMARELO);
        k.box(g, x0 + 3, cy - 1, x0 + 5, cy + 1, 0, 3, ESCURO);
        k.box(g, x1 - 5, cy - 1, x1 - 3, cy + 1, 0, 3, ESCURO);
        k.box(g, x1 - 5, y0 + 2.5, x1 - 3.5, y0 + 4, 0, 13, VERDE);
        k.box(g, x1 - 5, y1 - 4, x1 - 3.5, y1 - 2.5, 0, 13, VERDE);
        k.line(g, [x1 - 4.2, y0 + 2, 12.5], [x1 - 4.2, y1 - 2, 12.5], ACO.t, 1.6);
      } else if (a.tipo === 'rotacao') {
        k.box(g, cx - 1.5, cy - 1.5, cx + 1.5, cy + 1.5, 0, 18, VERDE);
        k.box(g, cx - 2.5, y0 + 3, cx - 1, y0 + 7, 11, 16, AMARELO);
        k.box(g, cx + 1, y1 - 7, cx + 2.5, y1 - 3, 11, 16, AMARELO);
      } else if (a.tipo === 'abdominal') {
        k.box(g, x0 + 3, cy - 1, x0 + 5, cy + 1, 0, 3, ESCURO);
        k.box(g, x1 - 5, cy - 1, x1 - 3, cy + 1, 0, 7, ESCURO);
        k.poly(g, [[x0 + 2, cy - 2.5, 3], [x1 - 2, cy - 2.5, 7], [x1 - 2, cy + 2.5, 7], [x0 + 2, cy + 2.5, 3]], AMARELO.t);
        k.poly(g, [[x0 + 2, cy + 2.5, 3], [x1 - 2, cy + 2.5, 7], [x1 - 2, cy + 2.5, 5], [x0 + 2, cy + 2.5, 1]], AMARELO.s);
      } else if (a.tipo === 'placa') {
        k.box(g, cx - 0.8, y0 + 2.5, cx + 0.8, y0 + 4, 0, 22, ESCURO);
        k.box(g, cx - 0.8, y1 - 4, cx + 0.8, y1 - 2.5, 0, 22, ESCURO);
        k.box(g, cx - 1, y0 + 1.5, cx + 1, y1 - 1.5, 12, 22, VERDE);
        if (DL.Arte) {
          const img = DL.mk(13, 9), gi = img.getContext('2d');
          R(gi, 0, 0, 13, 9, '#facc15');
          R(gi, 1, 1, 11, 7, '#165a3d');
          DL.Arte.text(gi, 'GYM', 2, 2, 1, '#ffffff');
          obj.parede(img, [cx - 1.1, y0 + 1.5, 21.5], [0, 1, 0]);
        }
      }
      obj.noite(0.28);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Chão da Academia ('α': piso emborrachado com borda amarela)          */
  /* ------------------------------------------------------------------ */
  function pintaChao(g, at) {
    if (!R) return;
    for (let ty = ACAD_AREA.y0; ty < ACAD_AREA.y1; ty++) {
      for (let tx = ACAD_AREA.x0; tx < ACAD_AREA.x1; tx++) {
        if (at && at(tx, ty) !== 'α') continue;
        const px = tx * T, py = ty * T;
        R(g, px, py, T, T, (tx + ty) % 2 === 0 ? '#2f3b44' : '#374650');
        R(g, px, py, T, 1, '#242e35');
        R(g, px, py, 1, T, '#242e35');
      }
    }
    R(g, ACAD_AREA.x0 * T, ACAD_AREA.y0 * T, 1, (ACAD_AREA.y1 - ACAD_AREA.y0) * T, '#d4a838');
    R(g, ACAD_AREA.x0 * T, ACAD_AREA.y0 * T, (ACAD_AREA.x1 - ACAD_AREA.x0) * T, 1, '#d4a838');
  }

  /* ------------------------------------------------------------------ */
  /* Hooks: itens, entra, atualiza, overlay, sai, rotulo, usa            */
  /* ------------------------------------------------------------------ */
  function itens(add, geo) {
    if (geo && Array.isArray(geo.OBST)) {
      for (const o of geo.OBST) {
        add({
          id: o.id,
          kind: 'praca-pista',
          tx: Math.floor(o.x0),
          ty: Math.floor(o.y0),
          tw: Math.max(1, Math.ceil(o.x1 - o.x0)),
          th: Math.max(1, Math.ceil(o.y1 - o.y0)),
          solid: true,
          isoH: (o.h || 6) + 4,
          isoRect: [o.x0 * T, o.y0 * T, o.x1 * T, o.y1 * T],
          drawIso: desenha(o.id, () => fazObstaculo(o)),
        });
      }
    }

    for (const a of APARELHOS) {
      add({
        id: a.id,
        kind: 'praca-acad',
        tx: a.tx,
        ty: a.ty,
        tw: 1,
        th: 1,
        solid: true,
        isoH: a.tipo === 'barra' ? 28 : 22,
        isoRect: [a.tx * T, a.ty * T, (a.tx + 1) * T, (a.ty + 1) * T],
        pontoE: [22.5 * T, (a.ty + 0.5) * T],
        useDist: 28,
        drawIso: desenha(a.id, () => fazAparelho(a)),
      });
    }
  }

  const NPCS = [
    { look: { skin: '#c98e66', hair: '#1a1210', hairStyle: 'buzz', shirt: '#22c55e', pants: '#1e293b', shoes: '#f8fafc', body: 'm' }, x: 24.4, y: 21.5, dir: 'left', fase: 0 },
    { look: { skin: '#f2c8a0', hair: '#5a3220', hairStyle: 'ponytail', shirt: '#f59e0b', pants: '#1e293b', shoes: '#f8fafc', body: 'f' }, x: 23.4, y: 27.5, dir: 'right', fase: 1.4 },
  ];

  const S = { on: false, t: 0, npcs: [], ex: null, gameRef: null };

  function entra(game, sc, ator) {
    S.on = true;
    S.t = 0;
    S.ex = null;
    S.gameRef = game || null;
    if (game && game.world && game.world.items) {
      for (const e of game.world.items) {
        if (e.kind === 'praca-acad' && e.pontoE) {
          e.ix = e.pontoE[0];
          e.iy = e.pontoE[1];
        }
      }
    }
    S.npcs = ator ? NPCS.map((n) => ({ a: ator(sc, n.look, n.x, n.y, n.dir, 'player'), n })) : [];
  }

  function atualiza(game, dt) {
    if (!S.on) return;
    S.t += dt;

    for (const k of S.npcs) {
      const f = (S.t * 1.8 + k.n.fase) % 2;
      k.a.pose = f < 0.7 ? 'reach' : f < 1.3 ? 'wave' : null;
      k.a.tick(dt);
    }

    if (S.ex && game && game.player) {
      const pl = game.player;
      S.ex.t -= dt;
      S.ex.fase += dt * 4;
      const ap = APARELHO_POR_ID[S.ex.id];
      const alt = Math.floor(S.ex.fase) % 2 === 0;
      pl.pose = ap ? (alt ? ap.poseA : ap.poseB) : 'reach';
      pl.z = Math.abs(Math.sin(S.ex.fase)) * 2.5;
      if (S.ex.t <= 0) {
        pl.pose = null;
        pl.z = 0;
        game.locked = false;
        S.ex = null;
        if (game.toast) game.toast('Série concluída! Energia renovada.', 'ok');
      }
    }
  }

  function overlay() {
    // Sem overlay extra necessário no momento
  }

  function sai() {
    if (S.ex && S.gameRef) {
      S.gameRef.locked = false;
      if (S.gameRef.player) {
        S.gameRef.player.pose = null;
        S.gameRef.player.z = 0;
      }
    }
    S.on = false;
    S.npcs = [];
    S.ex = null;
    S.gameRef = null;
  }

  function rotulo(game, e) {
    if (!e || !APARELHO_POR_ID[e.id]) return undefined;
    return APARELHO_POR_ID[e.id].rotulo;
  }

  function usa(game, e) {
    if (!e || !S.on || !APARELHO_POR_ID[e.id]) return false;
    const ap = APARELHO_POR_ID[e.id];
    if (ap.placa) {
      if (game && game.toast) game.toast(ap.msg, 'ok');
      return true;
    }
    if (S.ex || !game || !game.player) return true;
    S.gameRef = game;
    const pl = game.player;
    pl.x = e.ix != null ? e.ix : 22.5 * T;
    pl.y = e.iy != null ? e.iy : (ap.ty + 0.5) * T;
    pl.dir = 'right';
    game.locked = true;
    S.ex = { id: ap.id, t: 3.0, fase: 0 };
    if (game.toast) game.toast(ap.msg, 'ok');
    return true;
  }

  const api = { itens, pintaChao, entra, atualiza, overlay, sai, rotulo, usa };
  DL.PracaAcademia = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
