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
      // pendurado de frente sob a barra (pegada pronada): braços estendidos -> puxando -> queixo na barra -> desce.
      // As mãos ficam paradas na barra: zPose sobe o corpo na medida em que os cotovelos dobram (DL.poseAcadPontos)
      poseA: 'barraf0', poseB: 'barraf2', poses: ['barraf0', 'barraf1', 'barraf2', 'barraf1'], ampZ: 0, vel: 3.5,
      zPose: { barraf0: 2, barraf1: 6, barraf2: 14 },
      emPe: { dx: 0.5, dy: 0.5, dir: 'down' },
    },
    'PRACA-ACAD-PARALELAS': {
      tipo: 'paralelas', nomeEx: 'Paralelas', reps: 12,
      rotulo: 'Treinar nas paralelas', msg: 'Mergulho firme nas paralelas!',
      // de frente entre as barras, mãos fixas nelas: em cima (braços estendidos) -> desce flexionando -> embaixo -> sobe
      poseA: 'paral0', poseB: 'paral2', poses: ['paral0', 'paral1', 'paral2', 'paral1'], ampZ: 0, vel: 3.5,
      zPose: { paral0: 12, paral1: 9, paral2: 7 },
      emPe: { dx: 0.5, dy: 0.5, dir: 'down' },
    },
    'PRACA-ACAD-REMADA': {
      tipo: 'remada', nomeEx: 'Remada', reps: 15,
      rotulo: 'Fazer remada', msg: 'Ritmo constante na remada!',
      // sentado no carrinho, virado para a coluna (à direita na tela): braços estendidos -> puxa até o peito
      poseA: 'sitB', poseB: 'sitR', ampZ: 0, vel: 4,
      assento: { dx: 0.35, dy: 0.5, z: 3, dir: 'right', inclina: -0.9 },
    },
    'PRACA-ACAD-ROTACAO': {
      tipo: 'rotacao', nomeEx: 'Torso rotativo', reps: 20,
      rotulo: 'Usar torso rotativo', msg: 'Girando o tronco no torso rotativo!',
      // sentado ereto de frente, mãos nas alças: centro -> um lado -> centro -> outro lado (volta ao centro)
      poseA: 'torso0', poseB: 'torso1', poses: ['torso0', 'torso1', 'torso0', 'torso2'], ampZ: 0, vel: 3,
      assento: { dx: 0.5, dy: 0.5, z: 2, dir: 'down' },
    },
    'PRACA-ACAD-SUPINO': {
      tipo: 'supino', nomeEx: 'Supino', reps: 12,
      rotulo: 'Fazer supino', msg: 'Mandando ver no supino!',
      // deitado no banco (ao longo de y, cabeça no suporte ao sul): barra no peito -> empurra -> estendido -> desce
      poseA: 'supino0', poseB: 'supino2', poses: ['supino0', 'supino1', 'supino2', 'supino1'], ampZ: 0, vel: 4,
      assento: { dx: 0.5, dy: -0.25, z: 5.5 }, deitado: true,
    },
    'PRACA-ACAD-AGACHAMENTO': {
      tipo: 'agachamento', nomeEx: 'Agachamento', reps: 10,
      rotulo: 'Fazer agachamento', msg: 'Agachamento pesado no rack!',
      // barra nos ombros: ereto -> descendo -> agachado -> subindo
      poseA: 'agacha0', poseB: 'agacha2', poses: ['agacha0', 'agacha1', 'agacha2', 'agacha1'], ampZ: 0, vel: 4,
      // de pé dentro do rack, de frente (a barra cruza a tela entre os dois montantes)
      emPe: { dx: 0.5, dy: 0.4, dir: 'down' },
    },
    'PRACA-ACAD-HALTERES': {
      tipo: 'halteres', nomeEx: 'Rosca com halteres', reps: 14,
      rotulo: 'Treinar com halteres', msg: 'Série concentrada com halteres!',
      // rosca: braços estendidos -> subindo -> contraído -> descendo (cotovelos parados)
      poseA: 'rosca0', poseB: 'rosca2', poses: ['rosca0', 'rosca1', 'rosca2', 'rosca1'], ampZ: 0, vel: 5,
    },
    'PRACA-ACAD-LEGPRESS': {
      tipo: 'legpress', nomeEx: 'Leg press', reps: 15,
      rotulo: 'Fazer leg press', msg: 'Empurrando carga no leg press!',
      // sentado reclinado de perfil, pés na plataforma: flexionado -> empurra -> quase estendido (pausa) -> volta
      poseA: 'legp0', poseB: 'legp2', poses: ['legp0', 'legp1', 'legp2', 'legp2', 'legp1'], ampZ: 0, vel: 3.5,
      assento: { dx: 0.3, dy: 0.5, z: 3, dir: 'right' },
    },
    'PRACA-ACAD-BICICLETA': {
      tipo: 'bicicleta', nomeEx: 'Bicicleta ergométrica', reps: 25,
      rotulo: 'Pedalar na bicicleta', msg: 'Cardio acelerado na bike!',
      // no selim, de perfil, mãos no guidão: pedalada contínua (4 quadros, pernas alternadas), tronco parado
      poseA: 'bike0', poseB: 'bike2', poses: ['bike0', 'bike1', 'bike2', 'bike3'], ampZ: 0, vel: 6,
      assento: { dx: 0.3, dy: 0.5, z: 4, dir: 'right' },
    },
    'PRACA-ACAD-ABDOMINAL': {
      tipo: 'abdominal', nomeEx: 'Abdominal', reps: 20,
      rotulo: 'Fazer abdominal', msg: 'Foco total no abdominal!',
      // deitado de costas no colchonete (ao longo de x, cabeça a oeste), joelhos flexionados: só ombros e cabeça
      // sobem (contração) e voltam; não é um sit-up completo
      poseA: 'abdo0', poseB: 'abdo2', poses: ['abdo0', 'abdo1', 'abdo2', 'abdo1'], ampZ: 0, vel: 3.5,
      assento: { dx: 1.5, dy: 0.5, z: 1 }, deitado: true,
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
    'PRACA-ACAD-REMADA-CABO': {
      tipo: 'remada_cabo', nomeEx: 'Remada sentada', reps: 12,
      rotulo: 'Fazer remada sentada', msg: 'Puxando o cabo até o peito na remada sentada!',
      // sitB = sentado de perfil com os braços estendidos; sitR = cotovelos recolhidos (pegador no tronco)
      poseA: 'sitB', poseB: 'sitR', ampZ: 0, vel: 3.2, duracao: 4.2,
      // senta no banco (fração do tile a partir de tx/ty, altura em px) e inclina o tronco para trás ao puxar
      assento: { dx: 0.62, dy: 0.55, z: 3, inclina: 0.9 },
    },
    'PRACA-ACAD-EXTENSORA': {
      tipo: 'extensora', nomeEx: 'Cadeira extensora', reps: 12,
      rotulo: 'Usar cadeira extensora', msg: 'Estendendo as pernas na cadeira extensora!',
      // sentado de perfil, rolo na frente das canelas: joelhos flexionados -> sobe -> estendido -> desce
      poseA: 'sitExt0', poseB: 'sitExt2', poses: ['sitExt0', 'sitExt1', 'sitExt2', 'sitExt1'], ampZ: 0, vel: 3.5,
      assento: { dx: 0.3, dy: 0.5, z: 3, dir: 'right' },
    },
    'PRACA-ACAD-FLEXORA': {
      tipo: 'flexora', nomeEx: 'Mesa flexora', reps: 12,
      rotulo: 'Usar mesa flexora', msg: 'Calcanhares no glúteo na mesa flexora!',
      // de bruços (cabeça a oeste), rolo atrás dos tornozelos: estendido -> flexionando -> contraído -> volta
      poseA: 'flexora0', poseB: 'flexora2', poses: ['flexora0', 'flexora1', 'flexora2', 'flexora1'], ampZ: 0, vel: 3.5,
      assento: { dx: 1.3, dy: 0.5, z: 7 }, deitado: true,
    },
    'PRACA-ACAD-PLACA': {
      tipo: 'placa',
      rotulo: 'Ler placa da academia',
      // {n}: a contagem real (geo.APARELHOS menos a placa), calculada em usa()
      msg: 'Academia ao Ar Livre: alterne os {n} aparelhos e complete suas séries!',
      placa: true,
    },
  };

  const DIR_POR_FACE = { N: 'up', S: 'down', O: 'left', L: 'right' };
  // estações repetidas da ala nova ('PRACA-ACAD-BARRA-2') usam o aparelho e o exercício da original
  // só propriedades próprias: ids herdados ('constructor', 'toString') não são aparelhos
  const metaProprio = (k) => (Object.prototype.hasOwnProperty.call(META_POR_ID, k) ? META_POR_ID[k] : undefined);
  const metaDe = (id) => typeof id === 'string' ? metaProprio(id) || metaProprio(id.replace(/-\d+$/, '')) : undefined;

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

  // emUso: a variante desenhada enquanto o jogador treina nela (a barra, os halteres e o rolo vão com o corpo,
  // em overlay(), e saem do aparelho)
  /* Aparelhos alinhados à tela: no iso os eixos do mundo saem na diagonal, mas o boneco só tem 4 direções de tela.
     Extensora, remada e rack de agachamento são desenhados num referencial de tela a partir de onde o corpo fica
     (u: px para a direita na tela, v: px para baixo/frente na tela, z: altura), então o aparelho fica na mesma
     direção do perfil/frente do boneco. mundo(u, v) = (ox + u/2 + v, oy - u/2 + v). */
  function caixaTela(k, g, ox, oy, u0, u1, v0, v1, z0, z1, c) {
    const P = (u, v, z) => [ox + u / 2 + v, oy - u / 2 + v, z];
    if (c.s) k.poly(g, [P(u0, v1, z0), P(u1, v1, z0), P(u1, v1, z1), P(u0, v1, z1)], c.s);
    if (c.t) k.poly(g, [P(u0, v0, z1), P(u1, v0, z1), P(u1, v1, z1), P(u0, v1, z1)], c.t);
  }
  function linhaTela(k, g, ox, oy, a, b, col, w) {
    const P = (p) => [ox + p[0] / 2 + p[1], oy - p[0] / 2 + p[1], p[2]];
    k.line(g, P(a), P(b), col, w);
  }

  function fazAparelho(a, tipo, emUso) {
    const k = K();
    const x0 = a.tx * T, y0 = a.ty * T, x1 = (a.tx + (a.tw || 1)) * T, y1 = (a.ty + 1) * T;
    const cx = (x0 + x1) * 0.5, cy = (y0 + y1) * 0.5;

    // o colchonete do abdominal passa do tile para leste (o corpo deitado mede ~2 tiles)
    return KIT().isoSpr(x0 - 2, y0 - (tipo === 'supino' ? 8 : 2), x1 + 2 + (tipo === 'abdominal' ? T : 0), y1 + 2, 36, 4, (obj, g) => {
      if (tipo === 'barra') {
        // pacote 2: no referencial de onde o boneco fica pendurado (de frente): montantes dos dois lados na tela e
        // a barra na horizontal da tela, na altura das mãos (zPose + DL.poseAcadPontos: 29 px)
        const m = metaDe(a.id).emPe, ox = (a.tx + m.dx) * T, oy = (a.ty + m.dy) * T;
        caixaTela(k, g, ox, oy, -12, -10.5, -1, 0.5, 0, 31, AZUL);
        caixaTela(k, g, ox, oy, 10.5, 12, -1, 0.5, 0, 31, AZUL);
        caixaTela(k, g, ox, oy, -11, 11, -0.6, 0.6, 28.4, 29.8, AMARELO);
        linhaTela(k, g, ox, oy, [-11, 0.6, 28.4], [11, 0.6, 28.4], '#0f172a', 0.6);
      } else if (tipo === 'paralelas') {
        // duas barras paralelas (ao longo da profundidade da tela) dos dois lados do corpo, na altura das mãos (18 px)
        const m = metaDe(a.id).emPe, ox = (a.tx + m.dx) * T, oy = (a.ty + m.dy) * T;
        for (const u of [-5, 5]) {
          for (const v of [-6, 6]) caixaTela(k, g, ox, oy, u - 0.7, u + 0.7, v - 0.7, v + 0.7, 0, 17.4, AZUL);
          caixaTela(k, g, ox, oy, u - 0.8, u + 0.8, -7, 7, 17.2, 18.6, AMARELO);
        }
      } else if (tipo === 'remada') {
        // referencial do assento (o quadril); a coluna com o pegador fica à frente do boneco, à direita na tela
        const m = metaDe(a.id).assento, ox = (a.tx + m.dx) * T, oy = (a.ty + m.dy) * T;
        caixaTela(k, g, ox, oy, -6, 11, -1.5, 1.5, 0, 2, ESCURO);
        caixaTela(k, g, ox, oy, -4, 2, -2.5, 2.5, 2, 4.5, AMARELO);
        caixaTela(k, g, ox, oy, 6, 7.5, -2.5, 2.5, 2, 6, ESCURO);
        caixaTela(k, g, ox, oy, 9, 11.5, -2, 2, 0, 14, AZUL);
        linhaTela(k, g, ox, oy, [8.5, -3.5, 12], [8.5, 3.5, 12], ACO.t, 1.5);
      } else if (tipo === 'remada_cabo') {
        // remada sentada no cabo (coluna com polia a oeste, apoio dos pés, banco e encosto a leste)
        k.box(g, x0 + 1.5, cy - 1.5, x1 - 1.5, cy + 1.5, 0, 2, ESCURO);
        k.box(g, x0 + 1.5, cy - 2, x0 + 4, cy + 2, 0, 24, AZUL);
        k.box(g, x0 + 1, cy - 2.4, x0 + 4.5, cy + 2.4, 22, 24.5, AMARELO);
        k.box(g, x0 + 4, cy - 0.8, x0 + 5.2, cy + 0.8, 21, 22.5, ACO);
        k.box(g, x0 + 4, cy - 0.8, x0 + 5.2, cy + 0.8, 8, 10, ACO);
        k.poly(g, [[x0 + 5.5, cy - 2.5, 2], [x0 + 7, cy - 2.5, 6.5], [x0 + 7, cy + 2.5, 6.5], [x0 + 5.5, cy + 2.5, 2]], AMARELO.t);
        k.box(g, x1 - 7, cy - 1, x1 - 5, cy + 1, 0, 2, ESCURO);
        k.box(g, x1 - 8, cy - 2.5, x1 - 3.5, cy + 2.5, 2, 4.5, AMARELO);
        k.box(g, x1 - 3.5, cy - 2.5, x1 - 2, cy + 2.5, 3, 13, AZUL);
      } else if (tipo === 'extensora') {
        // cadeira extensora no referencial do assento (o quadril): encosto atrás das costas (esquerda na tela),
        // pilha de anilhas atrás do banco, eixo no joelho e rolo à frente das canelas (direita na tela)
        const m = metaDe(a.id).assento, ox = (a.tx + m.dx) * T, oy = (a.ty + m.dy) * T;
        caixaTela(k, g, ox, oy, -4, 2, -5, -3, 0, 17, AZUL);
        caixaTela(k, g, ox, oy, -3.5, 1.5, -5, -2.8, 3, 11, ACO);
        caixaTela(k, g, ox, oy, -4, 2, -5.2, -2.8, 16.5, 18, AMARELO);
        caixaTela(k, g, ox, oy, -5, 6, -1.5, 1.5, 0, 2, ESCURO);
        caixaTela(k, g, ox, oy, -5, -3, -2.5, 2.5, 3, 15, AZUL);
        caixaTela(k, g, ox, oy, -3, 5, -2.5, 2.5, 2, 4.5, AMARELO);
        caixaTela(k, g, ox, oy, 4, 5.5, 2.5, 3.3, 1, 5, ESCURO);
        if (!emUso) {
          linhaTela(k, g, ox, oy, [5, 3.5, 4], [7.5, 3.5, 1.5], ESCURO.t, 1);
          caixaTela(k, g, ox, oy, 6.5, 8.5, -3, 3, 0.5, 2.8, ESCURO);
        }
      } else if (tipo === 'flexora') {
        // mesa flexora (2 tiles): mesa estofada a oeste, manoplas na cabeceira, rolo atrás dos tornozelos (leste)
        k.box(g, x0 + 4, cy - 1, x0 + 6, cy + 1, 0, 5, ESCURO);
        k.box(g, x0 + 18, cy - 1, x0 + 20, cy + 1, 0, 5, ESCURO);
        k.box(g, x0 + 1.5, cy - 3.2, x0 + 3, cy - 2.5, 3, 6, ACO);
        k.box(g, x0 + 1.5, cy + 2.5, x0 + 3, cy + 3.2, 3, 6, ACO);
        k.box(g, x0 + 2, cy - 2.5, x0 + 22, cy + 2.5, 5, 7, AMARELO);
        k.box(g, x0 + 22, cy - 1.5, x0 + 25, cy + 1.5, 0, 9, AZUL);
        k.box(g, x0 + 24, cy + 2.5, x0 + 25.5, cy + 3.3, 6, 9, ESCURO);
        if (!emUso) {
          k.line(g, [x0 + 25, cy + 3.5, 8], [x0 + 28, cy + 3.5, 9], ESCURO.t, 1);
          k.box(g, x0 + 27, cy - 3, x0 + 29.5, cy + 3, 9, 11.5, ESCURO);
        }
      } else if (tipo === 'rotacao') {
        // torso rotativo no referencial do assento (de frente): base giratória, banco sob o quadril, coluna e
        // encosto atrás das costas; as alças vão nas mãos durante a série (desenhaEquipNoCorpo)
        const m = metaDe(a.id).assento, ox = (a.tx + m.dx) * T, oy = (a.ty + m.dy) * T;
        caixaTela(k, g, ox, oy, -6, 6, -4, 3, 0, 0.6, ESCURO);
        caixaTela(k, g, ox, oy, -1, 1, -1, 1, 0.6, 1, ACO);
        caixaTela(k, g, ox, oy, -4.5, 4.5, -3, 2, 1, 2.2, AMARELO);
        caixaTela(k, g, ox, oy, -1, 1, -5.5, -3.5, 0, 17, AZUL);
        caixaTela(k, g, ox, oy, -3.5, 3.5, -4, -3, 4, 12, AMARELO);
        if (!emUso) caixaTela(k, g, ox, oy, -3, 3, 1.5, 2.5, 5.5, 6.5, ACO);
      } else if (tipo === 'supino') {
        // banco ao longo de y (avança um pouco para dentro: o corpo deitado mede ~1,6 tile), suporte ao sul
        k.box(g, cx - 1, y0 - 3, cx + 1, y0 - 1, 0, 3, ESCURO);
        k.box(g, cx - 1, y1 - 5, cx + 1, y1 - 3, 0, 3, ESCURO);
        k.box(g, cx - 2.5, y0 - 5, cx + 2.5, y1 - 2.5, 3, 5.5, AMARELO);
        k.box(g, x0 + 2, y1 - 3, x0 + 3.5, y1 - 1.5, 0, 13, AZUL);
        k.box(g, x1 - 3.5, y1 - 3, x1 - 2, y1 - 1.5, 0, 13, AZUL);
        if (!emUso) {
          k.line(g, [x0 + 0.5, y1 - 2.2, 13], [x1 - 0.5, y1 - 2.2, 13], ACO.t, 1.2);
          k.box(g, x0 + 0.5, y1 - 4.2, x0 + 1.5, y1 - 0.2, 11, 15, ESCURO);
          k.box(g, x1 - 1.5, y1 - 4.2, x1 - 0.5, y1 - 0.2, 11, 15, ESCURO);
        }
      } else if (tipo === 'agachamento') {
        // rack no referencial de onde o boneco fica (de frente): montantes à esquerda e à direita na tela, e a
        // barra na horizontal da tela, como a que vai nos ombros (desenhaEquipNoCorpo)
        const m = metaDe(a.id).emPe, ox = (a.tx + m.dx) * T, oy = (a.ty + m.dy) * T;
        caixaTela(k, g, ox, oy, -10, -8.5, -1, 0.5, 0, 22, AZUL);
        caixaTela(k, g, ox, oy, 8.5, 10, -1, 0.5, 0, 22, AZUL);
        if (!emUso) {
          linhaTela(k, g, ox, oy, [-11, -0.25, 18], [11, -0.25, 18], ACO.t, 1.6);
          caixaTela(k, g, ox, oy, -13, -11, -1.75, 1.25, 15.5, 20.5, ESCURO);
          caixaTela(k, g, ox, oy, 11, 13, -1.75, 1.25, 15.5, 20.5, ESCURO);
        }
      } else if (tipo === 'halteres') {
        k.box(g, x0 + 2, cy - 2, x1 - 2, cy + 2, 0, 9, ESCURO);
        k.box(g, x0 + 2.5, cy - 1.5, x1 - 2.5, cy + 1.5, 8.5, 10, ACO);
        for (const hx of emUso ? [cx - 0.8] : [x0 + 3.5, cx - 0.8, x1 - 4.5]) {
          k.box(g, hx, cy - 1.4, hx + 1.6, cy + 1.4, 10, 12, AMARELO);
        }
      } else if (tipo === 'legpress') {
        // leg press no referencial do assento (o quadril, de perfil virado à direita): encosto reclinado atrás
        // (esquerda), trilhos subindo à frente até a pilha de anilhas; a plataforma vai nos pés durante a série
        const m = metaDe(a.id).assento, ox = (a.tx + m.dx) * T, oy = (a.ty + m.dy) * T;
        caixaTela(k, g, ox, oy, -9, 14, -1.5, 1.5, 0, 1.5, ESCURO);
        caixaTela(k, g, ox, oy, -2, 0, -1, 1, 1.5, 2, ESCURO);
        caixaTela(k, g, ox, oy, -4, 3, -2.5, 2.5, 2, 3.2, AMARELO);
        for (let i = 0; i < 4; i++) caixaTela(k, g, ox, oy, -5 - i * 1.4, -3 - i * 1.4, -2.5, 2.5, 3 + i * 3, 6.5 + i * 3, AMARELO);
        for (const v of [-2.2, 2.2]) linhaTela(k, g, ox, oy, [4, v, 3], [12, v, 14], ACO.s, 1);
        caixaTela(k, g, ox, oy, 12, 14.5, -2.5, 2.5, 0, 15, AZUL);
        if (!emUso) caixaTela(k, g, ox, oy, 6.5, 8, -3, 3, 4, 12, ESCURO);
      } else if (tipo === 'bicicleta') {
        // bicicleta ergométrica no referencial do selim (de perfil virado à direita): selim sob o quadril, eixo do
        // pedal à frente/embaixo, volante e guidão na altura das mãos; os pedais giram com os pés (desenhaEquipNoCorpo)
        const m = metaDe(a.id).assento, ox = (a.tx + m.dx) * T, oy = (a.ty + m.dy) * T;
        caixaTela(k, g, ox, oy, -6, 11, -1.5, 1.5, 0, 1.2, ESCURO);
        caixaTela(k, g, ox, oy, -1, 0.5, -0.6, 0.6, 1.2, 7, AZUL);
        caixaTela(k, g, ox, oy, -2.5, 1.5, -1.3, 1.3, 7, 8.3, ESCURO);
        caixaTela(k, g, ox, oy, 0, 6, -0.6, 0.6, 3, 4.5, AZUL);
        caixaTela(k, g, ox, oy, 6, 10, -0.8, 0.8, 1.2, 9, VERDE);
        caixaTela(k, g, ox, oy, 7.5, 9, -0.6, 0.6, 9, 13, AZUL);
        caixaTela(k, g, ox, oy, 4, 8.5, -2.5, 2.5, 12.6, 13.6, ACO);
        caixaTela(k, g, ox, oy, 2, 4, -1, 1, 4.5, 6.5, ESCURO);
      } else if (tipo === 'abdominal') {
        // colchonete ao longo de x (cabeça a oeste, pés a leste), passando do tile do aparelho
        k.box(g, x0 + 0.5, cy - 3.8, x0 + 31, cy + 3.8, 0, 0.9, AZUL);
        k.box(g, x0 + 0.5, cy - 3.8, x0 + 5, cy + 3.8, 0.9, 1.6, AMARELO);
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

  // o cabo e o pegador da remada sentada: redesenhados a cada quadro (acompanham as mãos durante a série)
  function desenhaCabo(a) {
    return (g, sc) => {
      const k = K();
      if (!k || !KIT()) return null;
      k.isoT(g, sc);
      const x0 = a.tx * T, cy = (a.ty + 0.5) * T;
      const ex = S.ex && S.ex.id === a.id && S.gameRef && S.gameRef.player ? S.ex : null;
      // em repouso o pegador fica junto da polia; na série, nas mãos (estendidas ou no tronco)
      const pl = ex && S.gameRef.player;
      const hx = pl ? pl.x - (ex.puxado ? 3 : 5.5) : x0 + 6.5;
      const hz = pl ? (pl.z || 0) + 5.5 : 9;
      k.line(g, [x0 + 5.2, cy, 9], [hx, cy, hz], '#0f172a', 1);
      k.box(g, hx - 0.6, cy - 2.2, hx + 0.6, cy + 2.2, hz - 0.6, hz + 0.6, ACO);
      return null;
    };
  }

  // (academia) o que vai com o corpo durante a série: a barra (supino, agachamento), os halteres (rosca), o rolo
  // (extensora, flexora), a plataforma (leg press), o pedal (bicicleta) e as alças (torso rotativo), nas mãos/pés
  // da pose (DL.poseAcadPontos, em engine/sprites.js)
  function desenhaEquipNoCorpo(g, pl, tipo) {
    const k = K(), pts = DL.poseAcadPontos && DL.poseAcadPontos(pl.pose, pl.dir, pl.look);
    if (!k || !pts) return;
    const X = pl.x - pl.y, Y = (pl.x + pl.y) / 2 - (pl.z || 0);
    const R2 = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    // deitado: (ao longo do corpo, altura) → mundo
    const mundo = (p) => (pts.plano === 'x' ? [pl.x + p[0], pl.y, (pl.z || 0) + p[1]] : [pl.x, pl.y - p[0], (pl.z || 0) + p[1]]);
    if (tipo === 'agachamento' && pts.maos) {
      // a barra atrás da nuca: só as pontas aparecem dos lados da cabeça, com as anilhas
      const by = Y + pts.maos[0][1] - 0.5;
      R2(X - 11, by, 6, 1, ACO.t); R2(X + 5, by, 6, 1, ACO.t);
      R2(X - 13, by - 2.5, 2, 6, ESCURO.t); R2(X + 11, by - 2.5, 2, 6, ESCURO.t);
      R2(X - 13, by + 2.5, 2, 1, ESCURO.e); R2(X + 11, by + 2.5, 2, 1, ESCURO.e);
    } else if (tipo === 'halteres' && pts.maos) {
      for (const [dx, dy] of pts.maos) {
        const hx = X + dx, hy = Y + dy;
        R2(hx - 2.5, hy - 0.5, 5, 1, ACO.s);
        R2(hx - 3.5, hy - 1.5, 1.5, 3, ESCURO.t); R2(hx + 2, hy - 1.5, 1.5, 3, ESCURO.t);
      }
    } else if (tipo === 'supino' && pts.maos) {
      // a barra cruza o banco (ao longo de x) na altura das mãos
      const [hx, hy, hz] = mundo(pts.maos[0]);
      k.line(g, [hx - 8, hy, hz], [hx + 8, hy, hz], ACO.t, 1.2);
      k.box(g, hx - 8, hy - 2, hx - 7, hy + 2, hz - 2, hz + 2, ESCURO);
      k.box(g, hx + 7, hy - 2, hx + 8, hy + 2, hz - 2, hz + 2, ESCURO);
    } else if (tipo === 'flexora' && pts.pe) {
      const [rx, ry, rz] = mundo(pts.pe), [jx, , jz] = mundo(pts.joelho);
      k.line(g, [jx, ry + 3.5, jz - 1], [rx, ry + 3.5, rz], ESCURO.t, 1);
      k.box(g, rx - 1.2, ry - 3, rx + 1.2, ry + 3, rz - 1.2, rz + 1.2, ESCURO);
    } else if (tipo === 'extensora' && pts.pe) {
      // o braço do rolo sai do eixo no joelho; o rolo encosta na frente da canela
      const jx = X + pts.joelho[0], jy = Y + pts.joelho[1], rx = X + pts.pe[0], ry = Y + pts.pe[1];
      const n = 4;
      for (let i = 0; i <= n; i++) R2(jx + (rx - jx) * i / n, jy + (ry - jy) * i / n + 2, 1, 1, ESCURO.s);
      R2(rx - 1, ry - 1.5, 3, 3, ESCURO.t); R2(rx - 1, ry + 1.5, 3, 1, ESCURO.e);
    } else if (tipo === 'legpress' && pts.pe) {
      // pacote 2: a plataforma do leg press corre nos trilhos junto com as solas dos tênis
      const px = X + pts.pe[0] + 1, py = Y + pts.pe[1];
      R2(px, py - 4, 2, 8, ESCURO.t); R2(px + 2, py - 4, 1, 8, ESCURO.e); R2(px, py + 4, 3, 1, ESCURO.s);
    } else if (tipo === 'bicicleta' && pts.pe && pts.eixo) {
      // o pedal da frente: o pé de vela do eixo até o pé (gira junto com a pedalada)
      const cx = X + pts.eixo[0], cy = Y + pts.eixo[1], px = X + pts.pe[0], py = Y + pts.pe[1];
      for (let i = 1; i < 4; i++) R2(Math.round(cx + (px - cx) * i / 4) - 0.5, Math.round(cy + (py - cy) * i / 4) - 0.5, 1, 1, ACO.s);
      R2(cx - 1, cy - 1, 2, 2, ESCURO.s);
      R2(px - 1.5, py + 0.5, 3, 1, ESCURO.t);
    } else if (tipo === 'rotacao' && pts.maos && pts.maos.length === 2) {
      // as alças do torso rotativo nas duas mãos: a barra gira com o tronco
      const [p, q] = pts.maos, y = Y + Math.min(p[1], q[1]);
      R2(X + Math.min(p[0], q[0]) - 2, y - 0.5, Math.abs(q[0] - p[0]) + 4, 1, ACO.t);
      R2(X + p[0] - 2, y - 1.5, 1, 3, ESCURO.t); R2(X + q[0] + 1, y - 1.5, 1, 3, ESCURO.t);
    }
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
    camAntes: null, // zoom do jogador antes da série (camTreino)
    camTreino: null, // zoom que camTreino aplicou (diferente no fim = o jogador mexeu: não restaura)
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

  // durante a série o aparelho perde o que foi para o corpo do jogador (variante 'emUso' do sprite)
  // (online) também quando um jogador remoto está treinando nele (actor.treino, vindo de jogadores-remotos.js)
  const remotoNo = (sc, id) => !!(sc && Array.isArray(sc.remoteActors) && sc.remoteActors.some((a) => a && !a.hidden && a.treino === id));
  const emUsoOuNao = (id, livre, uso) => (g, sc, e, t) => ((S.ex && S.ex.id === id) || remotoNo(sc, id) ? uso : livre)(g, sc, e, t);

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
        tw: a.tw || 1,
        th: 1,
        solid: true,
        isoH: tipo === 'barra' ? 32 : (tipo === 'saco' || tipo === 'agachamento' || tipo === 'remada_cabo') ? 28 : 22,
        isoRect: [a.tx * T + 1, a.ty * T + 1, (a.tx + (a.tw || 1)) * T - 1, (a.ty + 1) * T - 1],
        pontoE: [ix, iy],
        useDist: 28,
        drawIso: emUsoOuNao(a.id, desenha(a.id, () => fazAparelho(a, tipo, false)),
          desenha(a.id + '|uso', () => fazAparelho(a, tipo, true))),
      });
      if (tipo === 'remada_cabo') {
        add({
          id: a.id + '-CABO', kind: 'praca-acad-cabo', tx: a.tx, ty: a.ty, semOcupar: true, isoH: 12,
          isoRect: [a.tx * T + 4, (a.ty + 0.5) * T - 2.5, a.tx * T + 12, (a.ty + 0.5) * T + 2.5],
          drawIso: desenhaCabo(a),
        });
      }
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
      // com 'poses' (4 quadros em loop) segue as fases do exercício; senão alterna poseA/poseB
      pl.pose = ap && ap.poses ? ap.poses[Math.floor(S.ex.fase) % ap.poses.length] : ap ? (alt ? ap.poseA : ap.poseB) : 'reach';
      if (S.ex.assento) {
        // sentado/deitado no aparelho; na remada o tronco vai um pouco para trás ao puxar (poseB)
        const as = S.ex.assento;
        S.ex.puxado = !alt;
        pl.x = as.x + (alt ? 0 : as.inclina || 0);
        pl.y = as.y;
        pl.z = as.z;
        pl.dir = as.dir;
      } else {
        // zPose: a altura de cada quadro (barra fixa/paralelas: as mãos ficam paradas na barra enquanto o corpo sobe)
        pl.z = ap && ap.zPose ? ap.zPose[pl.pose] || 0
          : Math.abs(Math.sin(S.ex.fase)) * (S.ex.ampZ != null ? S.ex.ampZ : 2.5); // ampZ 0: a pose já faz o movimento
      }
      if (ap && ap.impacto && alt && !S.ex.bateu && DL.fx) {
        S.ex.bateu = true;
        DL.fx.spawn(pl.x + 8, pl.y, 12, { vx: 12, vy: (Math.random() - 0.5) * 10, vz: 8, g: 50, life: 0.28, color: '#facc15', size: 1.4 });
      } else if (!alt) {
        S.ex.bateu = false;
      }
      if (S.ex.t <= 0) {
        pl.pose = null;
        pl.z = 0;
        if (S.ex.assento) { pl.x = S.ex.assento.sai[0]; pl.y = S.ex.assento.sai[1]; pl.noShadow = false; }
        if (S.ex.volta) { pl.x = S.ex.volta[0]; pl.y = S.ex.volta[1]; }
        if (S.ex.dir0) pl.dir = S.ex.dir0;
        game.locked = false;
        camTreino(false);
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

  function overlay(g, sc) {
    // a barra/halteres/rolo do aparelho em uso, presos às mãos/pés da pose atual
    if (!g) return;
    if (S.ex && S.gameRef && S.gameRef.player) {
      const ap = metaDe(S.ex.id);
      if (ap) desenhaEquipNoCorpo(g, S.gameRef.player, ap.tipo);
    }
    // (online) os jogadores remotos que estão treinando
    if (sc && Array.isArray(sc.remoteActors)) {
      for (const a of sc.remoteActors) {
        const ap = a && !a.hidden && a.treino ? metaDe(a.treino) : null;
        if (ap && !ap.placa) desenhaEquipNoCorpo(g, a, ap.tipo);
      }
    }
  }

  /* (online) o treino vai no pacote de posição (realtimeManager.js) só como o id do aparelho; a pose,
     a altura e a posição no banco já vão nos campos de sempre. Quem recebe valida tudo pelo catálogo local. */
  // o aparelho em que o jogador local está treinando agora (ou null)
  function publico() {
    return S.on && S.ex ? S.ex.id : null;
  }
  // um id da rede só vale se for um aparelho deste catálogo (não a placa): { tipo, assento } ou null
  function remoto(id) {
    if (typeof id !== 'string' || id.length > 40) return null;
    const ap = metaDe(id);
    return ap && !ap.placa ? { tipo: ap.tipo, assento: !!ap.assento } : null;
  }
  // (online) a direção do boneco naquele aparelho, pelo catálogo local (a mesma do jogador local em usa())
  function direcao(id) {
    const ap = remoto(id) && metaDe(id);
    if (!ap) return null;
    if (ap.assento && ap.assento.dir) return ap.assento.dir;
    if (ap.emPe && ap.emPe.dir) return ap.emPe.dir;
    const geo = S.aparelhos.find((item) => item.id === id);
    return (geo && DIR_POR_FACE[geo.face]) || null;
  }
  // a pose recebida pertence ao exercício daquele aparelho?
  function poseValida(id, pose) {
    const ap = remoto(id) && metaDe(id);
    if (!ap || typeof pose !== 'string') return false;
    return pose === ap.poseA || pose === ap.poseB || (Array.isArray(ap.poses) && ap.poses.includes(pose));
  }

  function sai() {
    if (S.ex && S.gameRef) {
      S.gameRef.locked = false;
      if (S.gameRef.player) {
        S.gameRef.player.pose = null;
        S.gameRef.player.z = 0;
        if (S.ex.assento) {
          S.gameRef.player.x = S.ex.assento.sai[0]; S.gameRef.player.y = S.ex.assento.sai[1];
          S.gameRef.player.noShadow = false;
        }
        if (S.ex.volta) { S.gameRef.player.x = S.ex.volta[0]; S.gameRef.player.y = S.ex.volta[1]; }
        if (S.ex.dir0) S.gameRef.player.dir = S.ex.dir0;
      }
    }
    camTreino(false);
    S.on = false;
    S.npcs = [];
    S.ex = null;
    S.gameRef = null;
  }

  /* Câmera do treino: durante a série o zoom do jogador (zoom.js, DL.zoom) aproxima até ZOOM_TREINO,
     com a mesma transição suave da roda do mouse; o foco do zoom é o alvo da câmera (o jogador, que
     está no aparelho). Ao terminar ou sair do mapa (loadMap → leave → saiPraca → sai) volta ao zoom que o
     jogador tinha antes, a menos que ele tenha mexido no zoom durante a série. */
  const ZOOM_TREINO = 2;
  function camTreino(liga) {
    const z = DL.zoom;
    if (!z || !(z.alvo > 0)) return;
    if (liga) {
      if (S.camAntes == null) S.camAntes = z.alvo;
      const max = (DL.Zoom && DL.Zoom.CFG && DL.Zoom.CFG.MAX) || ZOOM_TREINO;
      z.gesto = false; z.pinca = null;
      z.alvo = z.bruto = Math.max(z.alvo, Math.min(ZOOM_TREINO, max));
      S.camTreino = z.alvo;
    } else if (S.camAntes != null) {
      // se o jogador mexeu no zoom durante a série (roda/pinça/teclas), o zoom dele fica
      if (z.alvo === S.camTreino && !z.gesto) {
        z.pinca = null;
        z.alvo = z.bruto = S.camAntes;
      }
      S.camAntes = S.camTreino = null;
    }
  }

  function rotulo(game, e) {
    const meta = e && metaDe(e.id);
    return meta ? meta.rotulo : undefined;
  }

  function usa(game, e) {
    const ap = e && metaDe(e.id);
    if (!ap || !S.on) return false;
    if (ap.placa) {
      const n = S.aparelhos.filter((a) => { const m = metaDe(a.id); return m && !m.placa; }).length;
      if (game && game.toast) game.toast(ap.msg.replace('{n}', n), 'ok');
      return true;
    }
    if (S.ex || !game || !game.player) return true;
    // (online) outro jogador já está treinando neste aparelho: não sobrepõe os dois
    if (remotoNo(game.scene, e.id)) {
      if (game.toast) game.toast('Aparelho em uso. Aguarde a série terminar ou escolha outro.', 'warn');
      return true;
    }
    S.gameRef = game;
    const pl = game.player;
    const apGeo = S.aparelhos.find((item) => item.id === e.id);
    const dir0 = pl.dir;
    pl.x = e.ix != null ? e.ix : pl.x;
    pl.y = e.iy != null ? e.iy : pl.y;
    pl.dir = (apGeo && DIR_POR_FACE[apGeo.face]) || 'up';
    game.locked = true;
    S.ex = { id: e.id, dir0, t: ap.duracao || 3.0, fase: 0, ampZ: ap.ampZ, vel: ap.vel, bateu: false };
    if (ap.assento && apGeo) {
      // aparelho com banco: senta/deita nele (sai de volta no ponto de uso ao terminar)
      S.ex.assento = { x: (apGeo.tx + ap.assento.dx) * T, y: (apGeo.ty + ap.assento.dy) * T, z: ap.assento.z,
        inclina: ap.assento.inclina, dir: ap.assento.dir || pl.dir, sai: [pl.x, pl.y] };
      pl.dir = S.ex.assento.dir;
      pl.x = S.ex.assento.x; pl.y = S.ex.assento.y; pl.z = ap.assento.z; pl.noShadow = true;
    } else if (ap.emPe && apGeo) {
      // de pé dentro do aparelho (rack): volta ao ponto de uso ao terminar
      S.ex.volta = [pl.x, pl.y];
      pl.x = (apGeo.tx + ap.emPe.dx) * T; pl.y = (apGeo.ty + ap.emPe.dy) * T; pl.dir = ap.emPe.dir;
    }
    camTreino(true);
    if (game.toast) game.toast(ap.msg, 'ok');
    return true;
  }

  const api = { itens, pintaChao, entra, atualiza, overlay, sai, rotulo, usa, publico, remoto, poseValida, direcao };
  DL.PracaAcademia = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
