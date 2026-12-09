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

  const ACAD_PADRAO = { x0: 12, y0: 32, x1: 18, y1: 37 };

  const META_POR_ID = {
    'PRACA-ACAD-BARRA': { tipo: 'barra', rotulo: 'Treinar na barra fixa', msg: 'Mandando bem na barra fixa!', poseA: 'reach', poseB: 'wave' },
    'PRACA-ACAD-PARALELAS': { tipo: 'paralelas', rotulo: 'Treinar nas paralelas', msg: 'Força nas barras paralelas!', poseA: 'reach', poseB: null },
    'PRACA-ACAD-CAMINHADA': { tipo: 'caminhada', rotulo: 'Usar simulador de caminhada', msg: 'Ritmo firme no simulador!', poseA: 'walkA', poseB: 'walkB' },
    'PRACA-ACAD-SUPINO': { tipo: 'supino', rotulo: 'Fazer supino', msg: 'Série de supino em andamento!', poseA: 'reach', poseB: 'wave' },
    'PRACA-ACAD-ROTACAO': { tipo: 'rotacao', rotulo: 'Usar volante de rotação', msg: 'Aquecendo os ombros no volante!', poseA: 'wave', poseB: 'waveB' },
    'PRACA-ACAD-ABDOMINAL': { tipo: 'abdominal', rotulo: 'Fazer abdominal', msg: 'Foco no abdominal!', poseA: 'sitR', poseB: 'reach' },
    'PRACA-ACAD-PLACA': { tipo: 'placa', rotulo: 'Ler placa da academia', msg: 'Academia ao Ar Livre: alongue-se e alterne os aparelhos!', placa: true },
  };

  const APARELHOS_PADRAO = [
    { id: 'PRACA-ACAD-BARRA', tx: 13, ty: 33 },
    { id: 'PRACA-ACAD-PARALELAS', tx: 15, ty: 33 },
    { id: 'PRACA-ACAD-CAMINHADA', tx: 17, ty: 33 },
    { id: 'PRACA-ACAD-SUPINO', tx: 13, ty: 35 },
    { id: 'PRACA-ACAD-ROTACAO', tx: 15, ty: 35 },
    { id: 'PRACA-ACAD-ABDOMINAL', tx: 17, ty: 35 },
    { id: 'PRACA-ACAD-PLACA', tx: 12, ty: 36 },
  ].map((a) => ({ id: a.id, tx: a.tx, ty: a.ty, ix: (a.tx + 0.5) * T, iy: (a.ty + 1.6) * T }));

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
        k.poly(g, [[x0, y1, 0], [x1, y1, 0], [x1, y1, h]], '#2f4fa8');
        k.poly(g, [[x1, y0, 0], [x1, y1, 0], [x1, y1, h], [x1, y0, h]], '#243d82');
        k.poly(g, [[x0, y0, 0], [x1, y0, h], [x1, y1, h], [x0, y1, 0]], '#8c92a2');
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
        k.poly(g, [[x0, y1, 0], [xm0, y1, 0], [xm0, y1, h]], '#c2357a');
        k.poly(g, [[xm0, y1, 0], [xm1, y1, 0], [xm1, y1, h], [xm0, y1, h]], '#c2357a');
        k.poly(g, [[xm1, y1, 0], [x1, y1, 0], [xm1, y1, h]], '#9e2660');
        k.poly(g, [[x0, y0, 0], [xm0, y0, h], [xm0, y1, h], [x0, y1, 0]], '#7e8494');
        k.poly(g, [[xm0, y0, h], [xm1, y0, h], [xm1, y1, h], [xm0, y1, h]], '#8f96a6');
        k.poly(g, [[xm1, y0, h], [x1, y0, 0], [x1, y1, 0], [xm1, y1, h]], '#9ea4b4');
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

  function fazAparelho(a, tipo) {
    const k = K();
    const x0 = a.tx * T, y0 = a.ty * T, x1 = (a.tx + 1) * T, y1 = (a.ty + 1) * T;
    const cx = (x0 + x1) * 0.5, cy = (y0 + y1) * 0.5;

    return KIT().isoSpr(x0 - 2, y0 - 2, x1 + 2, y1 + 2, 34, 4, (obj, g) => {
      if (tipo === 'barra') {
        k.box(g, x0 + 2, cy - 1, x0 + 4, cy + 1, 0, 26, VERDE);
        k.box(g, x1 - 4, cy - 1, x1 - 2, cy + 1, 0, 26, VERDE);
        k.box(g, x0 + 2, cy - 0.8, x1 - 2, cy + 0.8, 24.5, 26.2, AMARELO);
        k.line(g, [x0 + 2, cy, 26.4], [x1 - 2, cy, 26.4], '#181a22', 1);
      } else if (tipo === 'paralelas') {
        for (const px of [x0 + 3, x1 - 4.5]) {
          for (const py of [y0 + 3, y1 - 4.5]) {
            k.box(g, px, py, px + 1.5, py + 1.5, 0, 12, VERDE);
          }
          k.box(g, px - 0.2, y0 + 2.5, px + 1.7, y1 - 2.5, 11.5, 13.2, AMARELO);
        }
      } else if (tipo === 'caminhada') {
        k.box(g, x0 + 3, y0 + 3, x1 - 3, y1 - 3, 0, 1.5, ESCURO);
        k.box(g, cx - 1, cy - 1, cx + 1, cy + 1, 1.5, 16, VERDE);
        k.box(g, cx - 4, cy - 1, cx + 4, cy + 1, 15, 16.5, AMARELO);
        k.box(g, cx - 3, y0 + 4, cx - 1.5, y0 + 8, 2, 4, ESCURO);
        k.box(g, cx + 1.5, y1 - 8, cx + 3, y1 - 4, 2, 4, ESCURO);
      } else if (tipo === 'supino') {
        k.box(g, x0 + 2, cy - 2.5, x1 - 3, cy + 2.5, 3, 5.5, AMARELO);
        k.box(g, x0 + 3, cy - 1, x0 + 5, cy + 1, 0, 3, ESCURO);
        k.box(g, x1 - 5, cy - 1, x1 - 3, cy + 1, 0, 3, ESCURO);
        k.box(g, x0 + 2.5, y0 + 2.5, x0 + 4, y0 + 4, 0, 13, VERDE);
        k.box(g, x0 + 2.5, y1 - 4, x0 + 4, y1 - 2.5, 0, 13, VERDE);
        k.line(g, [x0 + 3.2, y0 + 2, 12.5], [x0 + 3.2, y1 - 2, 12.5], ACO.t, 1.6);
      } else if (tipo === 'rotacao') {
        k.box(g, cx - 1.5, cy - 1.5, cx + 1.5, cy + 1.5, 0, 18, VERDE);
        k.box(g, x0 + 3, cy - 1, x0 + 7, cy + 0.5, 11, 16, AMARELO);
        k.box(g, x1 - 7, cy - 0.5, x1 - 3, cy + 1, 11, 16, AMARELO);
      } else if (tipo === 'abdominal') {
        k.box(g, x0 + 3, cy - 1, x0 + 5, cy + 1, 0, 3, ESCURO);
        k.box(g, x1 - 5, cy - 1, x1 - 3, cy + 1, 0, 7, ESCURO);
        k.poly(g, [[x0 + 2, cy - 2.5, 3], [x1 - 2, cy - 2.5, 7], [x1 - 2, cy + 2.5, 7], [x0 + 2, cy + 2.5, 3]], AMARELO.t);
        k.poly(g, [[x0 + 2, cy + 2.5, 3], [x1 - 2, cy + 2.5, 7], [x1 - 2, cy + 2.5, 5], [x0 + 2, cy + 2.5, 1]], AMARELO.s);
      } else if (tipo === 'placa') {
        k.box(g, x0 + 2.5, cy - 0.8, x0 + 4, cy + 0.8, 0, 22, ESCURO);
        k.box(g, x1 - 4, cy - 0.8, x1 - 2.5, cy + 0.8, 0, 22, ESCURO);
        k.box(g, x0 + 1.5, cy - 1, x1 - 1.5, cy + 1, 12, 22, VERDE);
        if (DL.Arte) {
          const img = DL.mk(13, 9), gi = img.getContext('2d');
          R(gi, 0, 0, 13, 9, '#facc15');
          R(gi, 1, 1, 11, 7, '#165a3d');
          DL.Arte.text(gi, 'GYM', 2, 2, 1, '#ffffff');
          obj.parede(img, [x0 + 1.5, cy + 1.1, 21.5], [1, 0, 0]);
        }
      }
      obj.noite(0.28);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Estado e hooks: itens, pintaChao, entra, atualiza, overlay, sai     */
  /* ------------------------------------------------------------------ */
  const S = {
    on: false,
    t: 0,
    npcs: [],
    ex: null,
    gameRef: null,
    acad: ACAD_PADRAO,
    aparelhos: APARELHOS_PADRAO,
  };

  function pintaChao(g, at) {
    if (!R) return;
    const ac = S.acad || ACAD_PADRAO;
    for (let ty = ac.y0; ty < ac.y1; ty++) {
      for (let tx = ac.x0; tx < ac.x1; tx++) {
        if (at && at(tx, ty) !== 'α') continue;
        const px = tx * T, py = ty * T;
        R(g, px, py, T, T, (tx + ty) % 2 === 0 ? '#2f3b44' : '#374650');
        R(g, px, py, T, 1, '#242e35');
        R(g, px, py, 1, T, '#242e35');
      }
    }
  }

  function itens(add, geo) {
    if (geo && geo.ACAD) S.acad = geo.ACAD;
    if (geo && Array.isArray(geo.APARELHOS)) S.aparelhos = geo.APARELHOS;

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

    for (const a of S.aparelhos) {
      const meta = META_POR_ID[a.id] || {};
      const tipo = meta.tipo || 'placa';
      const ix = a.ix != null ? a.ix : (a.tx + 0.5) * T;
      const iy = a.iy != null ? a.iy : (a.ty + 1.6) * T;
      add({
        id: a.id,
        kind: 'praca-acad',
        tx: a.tx,
        ty: a.ty,
        tw: 1,
        th: 1,
        solid: true,
        isoH: tipo === 'barra' ? 28 : 22,
        isoRect: [a.tx * T, a.ty * T, (a.tx + 1) * T, (a.ty + 1) * T],
        pontoE: [ix, iy],
        useDist: 28,
        drawIso: desenha(a.id, () => fazAparelho(a, tipo)),
      });
    }
  }

  const NPC_LOOKS = [
    { look: { skin: '#c98e66', hair: '#1a1210', hairStyle: 'buzz', shirt: '#22c55e', pants: '#1e293b', shoes: '#f8fafc', body: 'm' }, dx: 2.3, dy: 1.5, dir: 'down', fase: 0 },
    { look: { skin: '#f2c8a0', hair: '#5a3220', hairStyle: 'ponytail', shirt: '#f59e0b', pants: '#1e293b', shoes: '#f8fafc', body: 'f' }, dx: 4.3, dy: 3.5, dir: 'down', fase: 1.4 },
  ];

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
    const ac = S.acad || ACAD_PADRAO;
    S.npcs = ator
      ? NPC_LOOKS.map((n) => ({ a: ator(sc, n.look, ac.x0 + n.dx, ac.y0 + n.dy, n.dir, 'player'), n }))
      : [];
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
      const ap = META_POR_ID[S.ex.id];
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
    if (!e || !META_POR_ID[e.id]) return undefined;
    return META_POR_ID[e.id].rotulo;
  }

  function usa(game, e) {
    if (!e || !S.on || !META_POR_ID[e.id]) return false;
    const ap = META_POR_ID[e.id];
    if (ap.placa) {
      if (game && game.toast) game.toast(ap.msg, 'ok');
      return true;
    }
    if (S.ex || !game || !game.player) return true;
    S.gameRef = game;
    const pl = game.player;
    pl.x = e.ix != null ? e.ix : pl.x;
    pl.y = e.iy != null ? e.iy : pl.y;
    pl.dir = 'up';
    game.locked = true;
    S.ex = { id: e.id, t: 3.0, fase: 0 };
    if (game.toast) game.toast(ap.msg, 'ok');
    return true;
  }

  const api = { itens, pintaChao, entra, atualiza, overlay, sai, rotulo, usa };
  DL.PracaAcademia = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
