/* Trivento Experience — Sul da Pista de Skate + Academia ao Ar Livre (Praça Jovem).
   Carrega ANTES de maps/praca.js, que chama DL.PracaAcademia (itens, pintaChao, entra, atualiza, overlay, sai, rotulo, usa).
   Desenha plataforma emborrachada, grade azul com 3 portões, 16 aparelhos (12 tipos) + placa e 3 NPCs malhando,
   tudo guiado por geo (ACAD, PORTOES, APARELHOS, OBST) sem hardcode de coordenadas. */
(function () {
  'use strict';

  const root = typeof window !== 'undefined' ? window : globalThis;
  const DL = (root.DL = root.DL || {});
  const T = DL.T || 16;
  const R = DL.R;
  const K = () => DL.isoKit;
  const KIT = () => DL.Praca && DL.Praca.arte && DL.Praca.arte.kit;

  const ACAD_PADRAO = { x0: 16, y0: 32, x1: 26, y1: 37 };
  const PORTOES_PADRAO = [[22, 32], [16, 34], [25, 34]];

  const META_POR_ID = {
    'PRACA-ACAD-BARRA': {
      tipo: 'barra', nomeEx: 'Barra fixa', reps: 10,
      rotulo: 'Treinar na barra fixa', msg: 'Puxando forte na barra fixa!',
      poseA: 'reach', poseB: 'wave', ampZ: 5.0, vel: 5,
    },
    'PRACA-ACAD-PARALELAS': {
      tipo: 'paralelas', nomeEx: 'Paralelas', reps: 12,
      rotulo: 'Treinar nas paralelas', msg: 'Mergulho firme nas paralelas!',
      poseA: 'reach', poseB: null, ampZ: 3.5, vel: 5.5,
    },
    'PRACA-ACAD-REMADA': {
      tipo: 'remada', nomeEx: 'Remada', reps: 15,
      rotulo: 'Fazer remada', msg: 'Ritmo constante na remada!',
      poseA: 'reach', poseB: 'sitR', ampZ: 1.5, vel: 6,
    },
    'PRACA-ACAD-ROTACAO': {
      tipo: 'rotacao', nomeEx: 'Volante de rotação', reps: 20,
      rotulo: 'Usar volante de rotação', msg: 'Aquecendo os ombros no volante!',
      poseA: 'wave', poseB: 'waveB', ampZ: 1.0, vel: 7,
    },
    'PRACA-ACAD-SUPINO': {
      tipo: 'supino', nomeEx: 'Supino', reps: 12,
      rotulo: 'Fazer supino', msg: 'Mandando ver no supino!',
      poseA: 'sitB', poseB: 'reach', ampZ: 2.2, vel: 5,
    },
    'PRACA-ACAD-AGACHAMENTO': {
      tipo: 'agachamento', nomeEx: 'Agachamento', reps: 10,
      rotulo: 'Fazer agachamento', msg: 'Agachamento pesado no rack!',
      poseA: null, poseB: 'sitR', ampZ: 3.0, vel: 4.5,
    },
    'PRACA-ACAD-HALTERES': {
      tipo: 'halteres', nomeEx: 'Rosca com halteres', reps: 14,
      rotulo: 'Treinar com halteres', msg: 'Série concentrada com halteres!',
      poseA: 'wave', poseB: 'reach', ampZ: 1.2, vel: 6,
    },
    'PRACA-ACAD-LEGPRESS': {
      tipo: 'legpress', nomeEx: 'Leg press', reps: 15,
      rotulo: 'Fazer leg press', msg: 'Empurrando carga no leg press!',
      poseA: 'sitR', poseB: 'sitB', ampZ: 1.8, vel: 5.5,
    },
    'PRACA-ACAD-BICICLETA': {
      tipo: 'bicicleta', nomeEx: 'Bicicleta ergométrica', reps: 25,
      rotulo: 'Pedalar na bicicleta', msg: 'Cardio acelerado na bike!',
      poseA: 'walkA', poseB: 'walkB', ampZ: 1.4, vel: 9,
    },
    'PRACA-ACAD-ABDOMINAL': {
      tipo: 'abdominal', nomeEx: 'Abdominal', reps: 20,
      rotulo: 'Fazer abdominal', msg: 'Foco total no abdominal!',
      poseA: 'sitR', poseB: 'reach', ampZ: 2.0, vel: 6.5,
    },
    'PRACA-ACAD-CAMINHADA': {
      tipo: 'caminhada', nomeEx: 'Simulador de caminhada', reps: 24,
      rotulo: 'Usar simulador de caminhada', msg: 'Passada firme no simulador!',
      poseA: 'walkA', poseB: 'walkB', ampZ: 2.2, vel: 8,
    },
    'PRACA-ACAD-SACO': {
      tipo: 'saco', nomeEx: 'Saco de pancada', reps: 18,
      rotulo: 'Bater no saco de pancada', msg: 'Sequência de golpes no saco!',
      poseA: 'reach', poseB: 'wave', ampZ: 1.6, vel: 8.5, impacto: true,
    },
    'PRACA-ACAD-PLACA': {
      tipo: 'placa',
      rotulo: 'Ler placa da academia',
      msg: 'Academia ao Ar Livre: alterne os 16 aparelhos e complete suas séries!',
      placa: true,
    },
  };

  const DIR_POR_FACE = { N: 'up', S: 'down', O: 'left', L: 'right' };
  // estações repetidas da ala nova ('PRACA-ACAD-BARRA-2') usam o aparelho e o exercício da original
  const metaDe = (id) => typeof id === 'string' ? META_POR_ID[id] || META_POR_ID[id.replace(/-\d+$/, '')] : undefined;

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
  /* Grade azul da Academia (estilo Muscle Beach com 3 portões abertos)  */
  /* ------------------------------------------------------------------ */
  const GRADE = { s: '#1d4ed8', e: '#1e40af', t: '#3b82f6' };
  const GRADE_POSTE = { s: '#1e3a8a', e: '#172554', t: '#60a5fa' };

  function fazTrechoGrade(x0, y0, x1, y1) {
    const k = K();
    const minX = Math.min(x0, x1), maxX = Math.max(x0, x1);
    const minY = Math.min(y0, y1), maxY = Math.max(y0, y1);
    return KIT().isoSpr(minX - 2, minY - 2, maxX + 2, maxY + 2, 16, 4, (obj, g) => {
      const horiz = Math.abs(y1 - y0) < 0.1;
      if (horiz) {
        k.box(g, minX, minY - 0.6, minX + 1.4, minY + 0.8, 0, 12, GRADE_POSTE);
        k.box(g, maxX - 1.4, minY - 0.6, maxX, minY + 0.8, 0, 12, GRADE_POSTE);
        k.box(g, minX + 0.4, minY - 0.4, maxX - 0.4, minY + 0.5, 5, 6.4, GRADE);
        k.box(g, minX + 0.4, minY - 0.4, maxX - 0.4, minY + 0.5, 10, 11.4, GRADE);
        k.line(g, [minX, minY + 0.5, 11.5], [maxX, minY + 0.5, 11.5], '#0f172a', 0.8);
      } else {
        k.box(g, minX - 0.6, minY, minX + 0.8, minY + 1.4, 0, 12, GRADE_POSTE);
        k.box(g, minX - 0.6, maxY - 1.4, minX + 0.8, maxY, 0, 12, GRADE_POSTE);
        k.box(g, minX - 0.4, minY + 0.4, minX + 0.5, maxY - 0.4, 5, 6.4, GRADE);
        k.box(g, minX - 0.4, minY + 0.4, minX + 0.5, maxY - 0.4, 10, 11.4, GRADE);
        k.line(g, [minX + 0.5, minY, 11.5], [minX + 0.5, maxY, 11.5], '#0f172a', 0.8);
      }
      obj.noite(0.25);
    });
  }

  /* ------------------------------------------------------------------ */
  /* 12 Aparelhos da Academia + Placa                                    */
  /* ------------------------------------------------------------------ */
  const VERDE = { s: '#1f7a53', e: '#165a3d', t: '#2ca370' };
  const AMARELO = { s: '#d49a1a', e: '#b07e12', t: '#facc15' };
  const AZUL = { s: '#1d4ed8', e: '#1e3a8a', t: '#3b82f6' };
  const ACO = { s: '#9aa3ad', e: '#7b848e', t: '#dde3ea' };
  const ESCURO = { s: '#2c3038', e: '#1d2026', t: '#3f4550' };
  const SACO = { s: '#b91c1c', e: '#991b1b', t: '#ef4444' };

  function fazAparelho(a, tipo) {
    const k = K();
    const x0 = a.tx * T, y0 = a.ty * T, x1 = (a.tx + 1) * T, y1 = (a.ty + 1) * T;
    const cx = (x0 + x1) * 0.5, cy = (y0 + y1) * 0.5;

    return KIT().isoSpr(x0 - 2, y0 - 2, x1 + 2, y1 + 2, 34, 4, (obj, g) => {
      if (tipo === 'barra') {
        k.box(g, x0 + 2, cy - 1, x0 + 4, cy + 1, 0, 26, AZUL);
        k.box(g, x1 - 4, cy - 1, x1 - 2, cy + 1, 0, 26, AZUL);
        k.box(g, x0 + 2, cy - 0.7, x1 - 2, cy + 0.7, 24.5, 26.2, AMARELO);
        k.line(g, [x0 + 2, cy, 26.4], [x1 - 2, cy, 26.4], '#0f172a', 1);
      } else if (tipo === 'paralelas') {
        for (const px of [x0 + 3, x1 - 4.5]) {
          for (const py of [y0 + 3, y1 - 4.5]) k.box(g, px, py, px + 1.5, py + 1.5, 0, 12, AZUL);
          k.box(g, px - 0.2, y0 + 2.5, px + 1.7, y1 - 2.5, 11.5, 13.2, AMARELO);
        }
      } else if (tipo === 'remada') {
        k.box(g, x0 + 2, cy - 1.5, x1 - 2, cy + 1.5, 0, 2.5, ESCURO);
        k.box(g, x0 + 3, cy - 2.2, x0 + 7, cy + 2.2, 2.5, 5, AMARELO);
        k.box(g, x1 - 5.5, cy - 2.5, x1 - 2.5, cy + 2.5, 2.5, 14, AZUL);
        k.line(g, [x1 - 5.5, cy - 3, 12], [x1 - 5.5, cy + 3, 12], ACO.t, 1.5);
      } else if (tipo === 'rotacao') {
        k.box(g, cx - 1.5, cy - 1.5, cx + 1.5, cy + 1.5, 0, 18, AZUL);
        k.box(g, x0 + 3, cy - 1, x0 + 7, cy + 0.5, 11, 16, AMARELO);
        k.box(g, x1 - 7, cy - 0.5, x1 - 3, cy + 1, 11, 16, AMARELO);
      } else if (tipo === 'supino') {
        k.box(g, x0 + 2, cy - 2.5, x1 - 3, cy + 2.5, 3, 5.5, AMARELO);
        k.box(g, x0 + 3, cy - 1, x0 + 5, cy + 1, 0, 3, ESCURO);
        k.box(g, x1 - 5, cy - 1, x1 - 3, cy + 1, 0, 3, ESCURO);
        k.box(g, x0 + 2.5, y0 + 2.5, x0 + 4, y0 + 4, 0, 13, AZUL);
        k.box(g, x0 + 2.5, y1 - 4, x0 + 4, y1 - 2.5, 0, 13, AZUL);
        k.line(g, [x0 + 3.2, y0 + 2, 12.5], [x0 + 3.2, y1 - 2, 12.5], ACO.t, 1.6);
      } else if (tipo === 'agachamento') {
        k.box(g, x0 + 2.5, y0 + 2.5, x0 + 4, y0 + 4, 0, 22, AZUL);
        k.box(g, x1 - 4, y0 + 2.5, x1 - 2.5, y0 + 4, 0, 22, AZUL);
        k.line(g, [x0 + 1.5, y0 + 3.2, 18], [x1 - 1.5, y0 + 3.2, 18], ACO.t, 1.6);
        k.box(g, x0 + 1.2, y0 + 1.5, x0 + 2.4, y0 + 5, 15.5, 20.5, ESCURO);
        k.box(g, x1 - 2.4, y0 + 1.5, x1 - 1.2, y0 + 5, 15.5, 20.5, ESCURO);
      } else if (tipo === 'halteres') {
        k.box(g, x0 + 2, cy - 2, x1 - 2, cy + 2, 0, 9, ESCURO);
        k.box(g, x0 + 2.5, cy - 1.5, x1 - 2.5, cy + 1.5, 8.5, 10, ACO);
        for (const hx of [x0 + 3.5, cx - 0.8, x1 - 4.5]) {
          k.box(g, hx, cy - 1.4, hx + 1.6, cy + 1.4, 10, 12, AMARELO);
        }
      } else if (tipo === 'legpress') {
        k.box(g, x0 + 2, cy - 2.5, x1 - 2, cy + 2.5, 0, 2.5, ESCURO);
        k.poly(g, [[x0 + 2.5, cy - 2.2, 3], [cx, cy - 2.2, 6], [cx, cy + 2.2, 6], [x0 + 2.5, cy + 2.2, 3]], AMARELO.t);
        k.box(g, x1 - 5.5, cy - 3, x1 - 2.5, cy + 3, 4, 14, AZUL);
        k.box(g, x1 - 3, cy - 2.5, x1 - 1.5, cy + 2.5, 9, 13, ESCURO);
      } else if (tipo === 'bicicleta') {
        k.box(g, x0 + 3, cy - 1, x1 - 3, cy + 1, 0, 2, ESCURO);
        k.box(g, x0 + 3.5, cy - 1.5, x0 + 6.5, cy + 1.5, 2, 9, AZUL);
        k.box(g, x1 - 5.5, cy - 1, x1 - 3.5, cy + 1, 2, 11, VERDE);
        k.box(g, x1 - 6, cy - 1.6, x1 - 3, cy + 1.6, 11, 12.5, AMARELO);
        k.box(g, x0 + 4, cy - 2.8, x0 + 5.5, cy + 2.8, 9, 14, ACO);
      } else if (tipo === 'abdominal') {
        k.box(g, x0 + 3, cy - 1, x0 + 5, cy + 1, 0, 3, ESCURO);
        k.box(g, x1 - 5, cy - 1, x1 - 3, cy + 1, 0, 7, ESCURO);
        k.poly(g, [[x0 + 2, cy - 2.5, 3], [x1 - 2, cy - 2.5, 7], [x1 - 2, cy + 2.5, 7], [x0 + 2, cy + 2.5, 3]], AMARELO.t);
        k.poly(g, [[x0 + 2, cy + 2.5, 3], [x1 - 2, cy + 2.5, 7], [x1 - 2, cy + 2.5, 5], [x0 + 2, cy + 2.5, 1]], AMARELO.s);
      } else if (tipo === 'caminhada') {
        k.box(g, x0 + 3, y0 + 3, x1 - 3, y1 - 3, 0, 1.5, ESCURO);
        k.box(g, cx - 1, cy - 1, cx + 1, cy + 1, 1.5, 16, AZUL);
        k.box(g, cx - 4, cy - 1, cx + 4, cy + 1, 15, 16.5, AMARELO);
        k.box(g, cx - 3, y0 + 4, cx - 1.5, y0 + 8, 2, 4, ESCURO);
        k.box(g, cx + 1.5, y1 - 8, cx + 3, y1 - 4, 2, 4, ESCURO);
      } else if (tipo === 'saco') {
        k.box(g, cx - 1, y0 + 2.5, cx + 1, y0 + 4.5, 0, 26, ESCURO);
        k.box(g, cx - 0.8, y0 + 3, cx + 0.8, cy + 1, 24.5, 26, ESCURO);
        k.box(g, cx - 2.4, cy - 2.4, cx + 2.4, cy + 2.4, 9, 22, SACO);
        k.box(g, cx - 2.5, cy - 2.5, cx + 2.5, cy + 2.5, 19.5, 22, ESCURO);
      } else if (tipo === 'placa') {
        k.box(g, cx - 0.8, y0 + 2.5, cx + 0.8, y0 + 4, 0, 22, ESCURO);
        k.box(g, cx - 0.8, y1 - 4, cx + 0.8, y1 - 2.5, 0, 22, ESCURO);
        k.box(g, cx - 1, y0 + 1.5, cx + 1, y1 - 1.5, 12, 22, AZUL);
        if (DL.Arte) {
          const img = DL.mk(13, 9), gi = img.getContext('2d');
          R(gi, 0, 0, 13, 9, '#facc15');
          R(gi, 1, 1, 11, 7, '#1e40af');
          DL.Arte.text(gi, 'GYM', 2, 2, 1, '#ffffff');
          obj.parede(img, [cx - 1.1, y0 + 1.5, 21.5], [0, 1, 0]);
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
    portoes: PORTOES_PADRAO,
    aparelhos: [],
    repsTotal: {},
  };

  function temPortao(tx, ty) {
    for (const p of S.portoes) {
      if (p[0] === tx && p[1] === ty) return true;
    }
    return false;
  }

  function pintaChao(g, at) {
    if (!R) return;
    const ac = S.acad || ACAD_PADRAO;
    const px0 = ac.x0 * T, py0 = ac.y0 * T;
    const pw = (ac.x1 - ac.x0) * T, ph = (ac.y1 - ac.y0) * T;

    // Plataforma elevada (~2px de borda/sombra ao redor do piso emborrachado)
    R(g, px0 - 2, py0 + 2, pw + 4, ph + 2, '#1e2430');
    R(g, px0 - 1, py0 - 1, pw + 2, ph + 2, '#64748b');

    for (let ty = ac.y0; ty < ac.y1; ty++) {
      for (let tx = ac.x0; tx < ac.x1; tx++) {
        const ch = at ? at(tx, ty) : 'α';
        if (ch !== 'α' && ch !== 'Φ') continue;
        const px = tx * T, py = ty * T;
        R(g, px, py, T, T, (tx + ty) % 2 === 0 ? '#2b3640' : '#323f4b');
        R(g, px, py, T, 1, '#1f2830');
        R(g, px, py, 1, T, '#1f2830');
      }
    }

    // Faixa de entrada nos 3 portões
    for (const p of S.portoes) {
      R(g, p[0] * T + 2, p[1] * T + 2, T - 4, T - 4, '#3b4a59');
      R(g, p[0] * T + 3, p[1] * T + 3, T - 6, 2, '#facc15');
    }
  }

  function itens(add, geo) {
    if (geo && geo.ACAD) S.acad = geo.ACAD;
    if (geo && Array.isArray(geo.PORTOES)) S.portoes = geo.PORTOES;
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

    // Grade azul em volta da plataforma (aberta nos portões)
    const ac = S.acad || ACAD_PADRAO;
    let gi = 0;
    for (let tx = ac.x0; tx < ac.x1; tx++) {
      if (!temPortao(tx, ac.y0)) {
        const y = ac.y0 * T + 1;
        add({
          id: 'PRACA-ACAD-GRADE-N-' + gi++,
          kind: 'praca-acad-grade',
          tx, ty: ac.y0, semOcupar: true, isoH: 14,
          isoRect: [tx * T, y - 0.5, (tx + 1) * T, y + 0.5],
          drawIso: desenha('grade-n-' + tx, () => fazTrechoGrade(tx * T, y, (tx + 1) * T, y)),
        });
      }
      if (!temPortao(tx, ac.y1 - 1)) {
        const y = ac.y1 * T - 1;
        add({
          id: 'PRACA-ACAD-GRADE-S-' + gi++,
          kind: 'praca-acad-grade',
          tx, ty: ac.y1 - 1, semOcupar: true, isoH: 14,
          isoRect: [tx * T, y - 0.5, (tx + 1) * T, y + 0.5],
          drawIso: desenha('grade-s-' + tx, () => fazTrechoGrade(tx * T, y, (tx + 1) * T, y)),
        });
      }
    }
    for (let ty = ac.y0; ty < ac.y1; ty++) {
      if (!temPortao(ac.x0, ty)) {
        const x = ac.x0 * T + 1;
        add({
          id: 'PRACA-ACAD-GRADE-O-' + gi++,
          kind: 'praca-acad-grade',
          tx: ac.x0, ty, semOcupar: true, isoH: 14,
          isoRect: [x - 0.5, ty * T, x + 0.5, (ty + 1) * T],
          drawIso: desenha('grade-o-' + ty, () => fazTrechoGrade(x, ty * T, x, (ty + 1) * T)),
        });
      }
      if (!temPortao(ac.x1 - 1, ty)) {
        const x = ac.x1 * T - 1;
        add({
          id: 'PRACA-ACAD-GRADE-L-' + gi++,
          kind: 'praca-acad-grade',
          tx: ac.x1 - 1, ty, semOcupar: true, isoH: 14,
          isoRect: [x - 0.5, ty * T, x + 0.5, (ty + 1) * T],
          drawIso: desenha('grade-l-' + ty, () => fazTrechoGrade(x, ty * T, x, (ty + 1) * T)),
        });
      }
    }

    // Os aparelhos + placa (sempre a partir de geo.APARELHOS)
    for (const a of S.aparelhos) {
      const meta = metaDe(a.id) || {};
      const tipo = meta.tipo || 'placa';
      const ix = a.ix != null ? a.ix : (a.tx + 0.5) * T;
      const iy = a.iy != null ? a.iy : (a.ty + 0.5) * T;
      add({
        id: a.id,
        kind: 'praca-acad',
        tx: a.tx,
        ty: a.ty,
        tw: 1,
        th: 1,
        solid: true,
        isoH: (tipo === 'barra' || tipo === 'saco' || tipo === 'agachamento') ? 28 : 22,
        isoRect: [a.tx * T + 1, a.ty * T + 1, (a.tx + 1) * T - 1, (a.ty + 1) * T - 1],
        pontoE: [ix, iy],
        useDist: 28,
        drawIso: desenha(a.id, () => fazAparelho(a, tipo)),
      });
    }
  }

  const NPC_DEFS = [
    { look: { skin: '#c98e66', hair: '#1a1210', hairStyle: 'buzz', shirt: '#22c55e', pants: '#1e293b', shoes: '#f8fafc', body: 'm' }, ox: 5.2, oy: 2.5, dir: 'up', fase: 0 },
    { look: { skin: '#f2c8a0', hair: '#5a3220', hairStyle: 'ponytail', shirt: '#f59e0b', pants: '#1e293b', shoes: '#f8fafc', body: 'f' }, ox: 6.5, oy: 2.3, dir: 'down', fase: 1.3 },
    { look: { skin: '#8d5a3b', hair: '#0f0b0a', hairStyle: 'afro', shirt: '#38bdf8', pants: '#1e293b', shoes: '#f8fafc', body: 'm' }, ox: 7.8, oy: 2.6, dir: 'right', fase: 2.5 },
  ];
  const NPC_POSES = [['reach', 'wave'], ['sitR', 'reach'], ['walkA', 'walkB']];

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
      ? NPC_DEFS.map((n, idx) => ({ a: ator(sc, n.look, ac.x0 + n.ox, ac.y0 + n.oy, n.dir, 'player'), n, idx }))
      : [];
  }

  function atualiza(game, dt) {
    if (!S.on) return;
    S.t += dt;

    for (const k of S.npcs) {
      const ciclo = Math.floor((S.t + k.n.fase) / 4) % NPC_POSES.length;
      const par = NPC_POSES[(ciclo + k.idx) % NPC_POSES.length];
      const f = (S.t * 2.2 + k.n.fase) % 2;
      k.a.pose = f < 0.8 ? par[0] : f < 1.6 ? par[1] : null;
      k.a.tick(dt);
    }

    if (S.ex && game && game.player) {
      const pl = game.player;
      S.ex.t -= dt;
      S.ex.fase += dt * (S.ex.vel || 5);
      const ap = metaDe(S.ex.id);
      const alt = Math.floor(S.ex.fase) % 2 === 0;
      pl.pose = ap ? (alt ? ap.poseA : ap.poseB) : 'reach';
      pl.z = Math.abs(Math.sin(S.ex.fase)) * (S.ex.ampZ || 2.5);
      if (ap && ap.impacto && alt && !S.ex.bateu && DL.fx) {
        S.ex.bateu = true;
        DL.fx.spawn(pl.x + 8, pl.y, 12, { vx: 12, vy: (Math.random() - 0.5) * 10, vz: 8, g: 50, life: 0.28, color: '#facc15', size: 1.4 });
      } else if (!alt) {
        S.ex.bateu = false;
      }
      if (S.ex.t <= 0) {
        pl.pose = null;
        pl.z = 0;
        game.locked = false;
        const doneId = S.ex.id;
        S.ex = null;
        if (ap && ap.nomeEx) {
          S.repsTotal[doneId] = (S.repsTotal[doneId] || 0) + (ap.reps || 10);
          if (game.toast) game.toast(ap.nomeEx + ': ' + ap.reps + ' repetições! (Total: ' + S.repsTotal[doneId] + ')', 'ok');
        } else if (game.toast) {
          game.toast('Série concluída! Energia renovada.', 'ok');
        }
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
    const meta = e && metaDe(e.id);
    return meta ? meta.rotulo : undefined;
  }

  function usa(game, e) {
    const ap = e && metaDe(e.id);
    if (!ap || !S.on) return false;
    if (ap.placa) {
      if (game && game.toast) game.toast(ap.msg, 'ok');
      return true;
    }
    if (S.ex || !game || !game.player) return true;
    S.gameRef = game;
    const pl = game.player;
    const apGeo = S.aparelhos.find((item) => item.id === e.id);
    pl.x = e.ix != null ? e.ix : pl.x;
    pl.y = e.iy != null ? e.iy : pl.y;
    pl.dir = (apGeo && DIR_POR_FACE[apGeo.face]) || 'up';
    game.locked = true;
    S.ex = { id: e.id, t: 3.0, fase: 0, ampZ: ap.ampZ, vel: ap.vel, bateu: false };
    if (game.toast) game.toast(ap.msg, 'ok');
    return true;
  }

  const api = { itens, pintaChao, entra, atualiza, overlay, sai, rotulo, usa };
  DL.PracaAcademia = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
