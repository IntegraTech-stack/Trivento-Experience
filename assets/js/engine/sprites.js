/* Venti Experience — sprites em pixel art desenhados por código (sem imagens).
   COPIADO do DataLab (assets/js/sprites.js) e enxugado: ficou só o personagem, o rack com
   unidades (servidor / switch), a mesa, a planta, o ar-condicionado e o piso.
   Tudo em "pixels do mundo"; a cena aumenta a escala na hora de desenhar. */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});
  const T = (DL.T = 16);

  const C = (DL.C = {
    outline: '#06070a',
    ok: '#7ee0a1',
    okDim: '#1f4a35',
    warn: '#ff7a17',
    warnDim: '#4a210a',
    warnSoft: '#ffc285',
    breeze: '#a0c3ec',
    breezeDim: '#24384f',
    twilight: '#c4b5fd',
    dusk: '#7c3aed',
    midnight: '#0d1726',
    port: '#10141a',
    screenInk: '#3d5a80',
  });

  function R(g, x, y, w, h, c) {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  }
  DL.R = R;

  function hash(n) {
    n = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b);
    n ^= n >>> 13;
    n = Math.imul(n, 0xc2b2ae35);
    n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }
  DL.hash = hash;

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const t = amt < 0 ? 0 : 255;
    const p = Math.abs(amt);
    const ch = (v) => Math.round((t - v) * p + v);
    const r = ch(n >> 16), g = ch((n >> 8) & 255), b = ch(n & 255);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }
  DL.shade = shade;

  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  DL.mk = mk;

  const blink = (t, hz, phase) => Math.sin((t * hz + phase) * Math.PI * 2) > 0;
  const flick = (t, seed, rate) => hash(Math.floor(t * rate) * 7919 + seed) > 0.42;
  DL.blink = blink;

  /* ------------------------------------------------------------------ */
  /* Characters — chunky head, short body: original "lobby + RPG" mix.   */
  /* ------------------------------------------------------------------ */
  const FW = 22, FH = 31, AX = 11, AY = 29;
  DL.CHAR = { FW, FH, AX, AY };

  // (atlética) o número nas costas da camisa: algarismos de 3 x 4 px (dois cabem nos 8 px do tronco)
  const DIG_CAMISA = { 0: ['###', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.'], 2: ['##.', '..#', '.#.', '###'], 3: ['###', '.##', '..#', '###'],
    4: ['#.#', '#.#', '###', '..#'], 5: ['###', '##.', '..#', '##.'], 6: ['#..', '###', '#.#', '###'], 7: ['###', '..#', '.#.', '.#.'],
    8: ['###', '###', '#.#', '###'], 9: ['###', '#.#', '###', '..#'] };
  function numeroCamisa(g, n, cx, y, cor) {
    const s = String(Math.max(0, Math.min(99, n | 0)));
    let x = cx - (s.length === 2 ? 4 : 2);
    for (const ch of s) {
      DIG_CAMISA[ch].forEach((row, j) => { for (let i = 0; i < 3; i++) if (row[i] === '#') R(g, x + i, y + j, 1, 1, cor); });
      x += 4;
    }
  }

  // (academia) famílias de poses de exercício ('agacha0'..'agacha2') e quantos quadros cada uma tem.
  // Pacote 1: agacha (de frente, barra nos ombros), rosca (de frente, halteres), supino/flexora (de perfil; DL.charFrame
  // deita o quadro) e sitExt (sentado de perfil, extensora). Pacote 2: legp (leg press, sentado reclinado de perfil),
  // barraf (barra fixa, de frente, pendurado), paral (paralelas, de frente, nas barras), bike (bicicleta, de perfil,
  // 4 quadros de pedalada), abdo (abdominal, deitado de costas no colchonete) e torso (torso rotativo, sentado de frente).
  // Os aparelhos e o que vai nas mãos/pés ficam em maps/praca-academia.js (DL.poseAcadPontos).
  const GYM_QUADROS = { agacha: 3, rosca: 3, supino: 3, flexora: 3, sitExt: 3, legp: 3, barraf: 3, paral: 3, bike: 4, abdo: 3, torso: 3 };
  function gymPose(pose) {
    const m = /^([a-zA-Z]+)(\d)$/.exec(typeof pose === 'string' ? pose : '');
    return m && Object.prototype.hasOwnProperty.call(GYM_QUADROS, m[1]) && +m[2] < GYM_QUADROS[m[1]] ? [m[1], +m[2]] : null;
  }
  DL.gymPose = gymPose;
  // (pacote 2) pernas desenhadas por segmentos: pontos [dx, dy] a partir do âncora (pés no chão), canto de cima/esquerda
  const PERNAS_GYM = {
    // leg press: do quadril (no banco) ao joelho e ao pé na plataforma; 0 flexionado, 1 empurrando, 2 quase estendido
    legp: { quadril: [-1, -4], joelho: [[1, -10], [2, -10], [3, -8]], pe: [[3, -6], [5, -8], [6, -10]] },
    // bicicleta: o pedal da perna da frente gira em 4 quadros (alto, frente, baixo, trás); a de trás vai meia volta depois
    bike: { quadril: [-1, -6], pedal: [[2, -5], [4, -2], [2, 0], [0, -2]], joelho: [[3, -8], [3, -6], [1, -3], [2, -5]] },
    // abdominal (no quadro de pé, que DL.charFrame deita de costas): joelhos para cima, pés apoiados no colchonete
    abdo: { quadril: [-1, -6], joelho: [[4, -3]], pe: [[-2, -1]] },
  };

  function drawChar(g, dir, pose, L, closed) {
    const ax = AX, ay = AY;
    const side = dir === 'right';
    const gymN = gymPose(pose);
    const gym = gymN ? gymN[0] : null, gymF = gymN ? gymN[1] : 0;
    const sit = pose.indexOf('sit') === 0 || gym === 'legp' || gym === 'torso';
    const bob = gym === 'agacha' ? gymF * 2 : pose === 'pass' || pose === 'danceB' ? -1 : sit ? 4 : 0;
    // um membro grosso de a até b (pontos [dx, dy] a partir do âncora), em quadrados de w px
    const membro = (a, b, w, col) => {
      const n = Math.max(1, Math.round(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))));
      for (let i = 0; i <= n; i++) R(g, ax + Math.round(a[0] + (b[0] - a[0]) * i / n), ay + Math.round(a[1] + (b[1] - a[1]) * i / n), w, w, col);
    };
    const skinD = shade(L.skin, -0.16);
    const handD = skinD;
    const hand = (x, y, w, h) => R(g, x, y, w, h, L.skin);
    const shirt = L.shirt, shirtD = shade(shirt, -0.3), shirtL = shade(shirt, 0.14);
    const pantsD = shade(L.pants, -0.35);
    const shoeD = shade(L.shoes, -0.4);
    const hair = L.hair, hairD = shade(hair, -0.35), hairL = shade(hair, 0.22);
    const eye = L.eyeColor || '#121218';
    const blush = 'rgba(224,110,100,0.45)';
    // (Venti) L.gordinho: tronco mais largo e barriga; L.listras: cor das listras verticais da camisa
    const gd = L.gordinho ? 1 : 0;
    const bodyF = L.body === 'f', bodyM = L.body === 'm';
    const uniforme = !(L.outerwear || L.topStyle || L.bottomStyle === 'vestido');
    const warmupA = pose === 'warmupA', warmupB = pose === 'warmupB';
    const shorts = [];

    const leg = (x, dy, col) => {
      R(g, x, ay - 6 + dy, 3, 4, col);
      R(g, x, ay - 2 + dy, 3, 1, L.shoes);
      R(g, x, ay - 1 + dy, 3, 1, shoeD);
      if (L.bottomStyle === 'cargo') R(g, x - 1, ay - 5 + dy, 1, 2, pantsD);
      if (L.bottomStyle === 'rasgada') { R(g, x + 1, ay - 5 + dy, 1, 1, '#eceff3'); R(g, x + 1, ay - 3 + dy, 1, 1, '#eceff3'); }
      if (L.bottomStyle === 'jogger') R(g, x, ay - 2 + dy, 3, 1, pantsD);
      if (L.bottomStyle === 'bermuda') R(g, x, ay - 3 + dy, 3, 1, L.skin);
      if (L.bottomStyle === 'shorts') { R(g, x, ay - 4 + dy, 3, 2, L.skin); R(g, x, ay - 5 + dy, 3, 1, pantsD); }
      if ((L.bottomStyle === 'saia' || L.bottomStyle === 'saia_jeans') && !side) R(g, ax - 4, ay - 6 + dy, 8, 2, L.pants);
      if (L.shoeStyle === 'cano_alto' || L.shoeStyle === 'bota') R(g, x, ay - 3 + dy, 3, 2, L.shoes);
      if (L.shoeAccent) R(g, x + 1, ay - 2 + dy, 1, 1, L.shoeAccent);
    };

    // (pacote 2) pernas por segmentos: bicicleta e abdominal antes do tronco; leg press depois dele (os joelhos
    // flexionados vêm à frente do peito)
    const pernasGym = () => {
      const P = PERNAS_GYM[gym], q = P.quadril;
      if (gym === 'bike') {
        // pedalada: a perna de trás (mais escura) meia volta à frente da da frente; tronco parado no selim
        for (const [k, cor] of [[(gymF + 2) % 4, pantsD], [gymF, L.pants]]) {
          membro(q, P.joelho[k], 2, cor);
          membro(P.joelho[k], P.pedal[k], 2, cor === pantsD ? pantsD : shade(L.pants, -0.12));
          R(g, ax + P.pedal[k][0], ay + P.pedal[k][1], 2, 2, cor === pantsD ? shoeD : L.shoes);
        }
      } else {
        const f = gym === 'abdo' ? 0 : gymF, kn = P.joelho[f], pe = P.pe[f];
        membro(q, kn, 3, L.pants);
        membro(kn, pe, 3, pantsD);
        if (gym === 'legp') {
          // sola do tênis encostada na plataforma (à frente e acima)
          R(g, ax + pe[0] + 2, ay + pe[1] - 1, 2, 4, L.shoes);
          R(g, ax + pe[0] + 3, ay + pe[1] - 1, 1, 4, shoeD);
        } else {
          // abdominal: sola apoiada no colchonete (atrás, no quadro de pé)
          R(g, ax + pe[0] - 1, ay + pe[1], 3, 2, L.shoes);
          R(g, ax + pe[0] - 1, ay + pe[1], 1, 2, shoeD);
        }
      }
    };

    // legs (hidden by the desk or chair while seated)
    if (side && (gym === 'legp' || gym === 'bike' || gym === 'abdo')) {
      if (gym !== 'legp') pernasGym();
    } else if (gym === 'torso') {
      // sentado de frente no torso rotativo: coxas e canelas curtas abaixo do tronco, pés no apoio
      for (const x of [ax - 4, ax + 1]) {
        R(g, x, ay - 1, 3, 1, L.pants);
        R(g, x, ay, 3, 1, pantsD);
        R(g, x, ay + 1, 3, 1, L.shoes);
      }
    } else if (gym === 'paral') {
      // paralelas: joelhos dobrados para trás (os pés não tocam o chão); de frente só aparecem coxas e solas
      for (const x of [ax - 3 - gd, ax + gd]) {
        R(g, x, ay - 6, 3, 3, L.pants);
        R(g, x, ay - 6, 3, 1, shade(L.pants, 0.12));
        R(g, x, ay - 3, 3, 1, shoeD);
      }
    } else if (sit && side) {
      // in profile: thigh forward on the seat, shin down to the floor
      R(g, ax - 2, ay - 4, 7, 3, L.pants);
      R(g, ax - 2, ay - 4, 7, 1, shade(L.pants, 0.12));
      if (gym === 'sitExt' && gymF === 1) {
        // cadeira extensora subindo: canela na diagonal, para a frente
        R(g, ax + 5, ay - 2, 3, 2, pantsD);
        R(g, ax + 7, ay - 1, 2, 1, pantsD);
        R(g, ax + 8, ay - 1, 2, 2, L.shoes);
      } else if (gym === 'sitExt' && gymF === 2) {
        // pernas estendidas: canela na linha da coxa, sola do tênis para a frente
        R(g, ax + 5, ay - 4, 4, 3, pantsD);
        R(g, ax + 9, ay - 5, 1, 4, L.shoes);
      } else {
        R(g, ax + 3, ay - 1, 3, 2, pantsD);
        if (L.bottomStyle === 'shorts') R(g, ax + 3, ay - 1, 3, 2, L.skin);
        R(g, ax + 3, ay + 1, 4, 1, L.shoes);
      }
    } else if (sit) {
      // no legs
    } else if (gym === 'agacha' && gymF > 0 && !side) {
      // agachamento de frente: o tronco desce (bob) e os joelhos abrem; os pés não saem do chão
      for (const [x, k] of [[ax - 3 - gd, -1], [ax + gd, 1]]) {
        const kx = gymF === 2 ? x + 3 * k : x + k;
        R(g, kx, ay - (gymF === 2 ? 5 : 4), 3, gymF === 2 ? 3 : 2, L.pants);
        R(g, kx, ay - (gymF === 2 ? 5 : 4), 3, 1, shade(L.pants, 0.12));
        R(g, kx, ay - 2, 3, 1, L.shoes);
        R(g, kx, ay - 1, 3, 1, shoeD);
      }
      if (gymF === 1) R(g, ax - 1, ay - 4, 2, 1, pantsD);
    } else if (side && (gym === 'supino' || (gym === 'flexora' && gymF > 0))) {
      // pernas dobradas no quadro de pé (o quadro é deitado depois): a canela vai para trás.
      // supino: vira "pés no chão"; flexora: os calcanhares sobem em direção ao glúteo
      R(g, ax - 2, ay - 6, 4, 3, L.pants);
      R(g, ax - 2, ay - 6, 4, 1, shade(L.pants, 0.12));
      if (gym === 'supino' || gymF === 2) {
        R(g, ax - 6, ay - 5, 4, 2, pantsD);
        R(g, ax - 8, ay - 6, 2, 4, L.shoes);
        R(g, ax - 8, ay - 3, 2, 1, shoeD);
      } else {
        R(g, ax - 4, ay - 4, 3, 2, pantsD);
        R(g, ax - 6, ay - 3, 3, 2, pantsD);
        R(g, ax - 8, ay - 3, 2, 3, L.shoes);
      }
    } else if (!side) {
      const lDy = pose === 'B' || pose === 'danceB' || warmupB ? -1 : 0;
      const rDy = pose === 'A' || pose === 'danceA' || warmupA ? -1 : 0;
      leg(ax - 3 - gd, lDy, L.pants);
      leg(ax + gd, rDy, L.pants);
      shorts.push([ax - 3 - gd, lDy], [ax + gd, rDy]);
      if (gd) R(g, ax - 1, ay - 6, 2, 1, pantsD);
      else R(g, ax - 1, ay - 6 + lDy, 1, 4, pantsD);
    } else {
      let back = ax - 2, front = ax - 1;
      if (pose === 'A' || warmupA) { back = ax - 4; front = ax + 1; }
      if (pose === 'B' || warmupB) { back = ax + 1; front = ax - 4; }
      leg(back, 0, pantsD);
      leg(front, 0, L.pants);
      shorts.push([back, 0], [front, 0]);
      R(g, front + 3, ay - 2, 1, 1, L.shoes);
      R(g, front + 3, ay - 1, 1, 1, shoeD);
    }

    // torso + arms
    const ty = ay - 13 + bob;
    // roupas novas: a manga acompanha a peca externa (jaqueta) e pode ser longa
    const outerNova = ['moletom_capuz','college','jeans','puffer','trench','militar','tech','esportiva'].includes(L.outerwear);
    const sleeveBase = outerNova
      ? (L.outerwear === 'college' ? (L.shirtAccent || '#eceff3') : (L.outerwearColor || shirtD))
      : (L.topStyle === 'raglan' ? (L.shirtAccent || shirtL) : shirt);
    const mangaLonga = L.topStyle === 'manga_longa' || outerNova;
    if (!side) {
      const sw = pose === 'A' || warmupA ? -1 : pose === 'B' || warmupB ? 1 : 0;
      R(g, ax - 4 - gd, ty, 8 + 2 * gd, 8, shirt);
      R(g, ax - 4 - gd, ty, 1, 8, shirtL);
      R(g, ax + 3 + gd, ty, 1, 8, shirtD);
      R(g, ax - 4 - gd, ty + 7, 8 + 2 * gd, 1, shirtD);
      if (bodyM) {
        // (gênero) ombros mais largos: 1 px de cada lado nas duas primeiras linhas do tronco
        R(g, ax - 5 - gd, ty, 1, 2, sleeveBase);
        R(g, ax - 5 - gd, ty, 1, 1, shade(sleeveBase, 0.14));
        R(g, ax + 4 + gd, ty, 1, 2, shade(sleeveBase, -0.18));
      }
      if (L.listras) for (let x = ax - 3 - gd; x < ax + 3 + gd; x += 2) R(g, x, ty, 1, 7, L.listras);
      const arm = (x, dy) => {
        R(g, x, ty + 1 + dy, 2, 5, sleeveBase);
        R(g, x, ty + 1 + dy, 2, 1, shade(sleeveBase, 0.14));
        if (L.listras && !outerNova && L.topStyle !== 'raglan') R(g, x < ax ? x + 1 : x, ty + 1 + dy, 1, 5, L.listras);
        if (L.camisa) R(g, x, ty + 3 + dy, 2, 1, L.camisa.faixa); // (atlética) a barra da manga
        if (L.outerwear === 'esportiva') R(g, x, ty + 3 + dy, 2, 1, L.shirtAccent || '#eceff3');
        hand(x, ty + 6 + dy, 2, 2);
        R(g, x, ty + 7 + dy, 2, 1, handD);
        if (mangaLonga) {
          R(g, x, ty + 6 + dy, 2, 1, sleeveBase);
          R(g, x, ty + 5 + dy, 2, 1, shade(sleeveBase, -0.25));
        }
      };
      if (gym === 'agacha') {
        // segurando a barra nos ombros: braços abertos, antebraços para cima, mãos acima dos ombros
        for (const [ux, fx] of [[ax - 6 - gd, ax - 7 - gd], [ax + 4 + gd, ax + 5 + gd]]) {
          R(g, ux, ty + 1, 2, 3, sleeveBase);
          R(g, ux, ty + 1, 2, 1, shade(sleeveBase, 0.14));
          R(g, fx, ty - 1, 2, 3, mangaLonga ? sleeveBase : L.skin);
          hand(fx, ty - 3, 2, 2);
        }
      } else if (gym === 'rosca') {
        // rosca: cotovelos colados ao corpo, só o antebraço sobe (0 estendido, 1 no meio, 2 contraído)
        for (const x of [ax - 6 - gd, ax + 4 + gd]) {
          if (gymF === 0) { arm(x, 0); continue; }
          const my = gymF === 1 ? ty + 4 : ty + 1;
          R(g, x, ty + 1, 2, 4, sleeveBase);
          R(g, x, ty + 1, 2, 1, shade(sleeveBase, 0.14));
          hand(x, my, 2, 2);
          R(g, x, my + 1, 2, 1, handD);
        }
      } else if (gym === 'barraf') {
        // barra fixa, pegada pronada: as mãos ficam na barra acima da cabeça (o corpo sobe por z, em
        // praca-academia.js) e os cotovelos abrem: 0 braços estendidos, 1 puxando, 2 queixo na altura da barra
        const cotovelo = [[-7, -20], [-9, -17], [-9, -11]][gymF], mao = [-7, [-28, -24, -16][gymF]];
        const pele = mangaLonga ? sleeveBase : L.skin;
        for (const s of [1, -1]) {
          // s = 1: braço esquerdo da tela; -1: o direito (espelhado em torno do meio do tronco)
          const X = (p) => [s === 1 ? p[0] : -p[0] - 2, p[1]];
          membro(X([-6, -13]), X(cotovelo), 2, pele);
          membro(X(cotovelo), X(mao), 2, pele);
          const [ox] = X([-6, 0]);
          R(g, ax + ox, ty, 2, 2, sleeveBase);
          const [hx, hy] = X(mao);
          hand(ax + hx, ay + hy, 2, 2);
          R(g, ax + hx, ay + hy, 2, 1, handD);
        }
      } else if (gym === 'paral') {
        // paralelas: mãos paradas nas barras ao lado do quadril; ao descer o ombro chega perto das mãos e o
        // cotovelo vai para trás (aparece por fora): 0 em cima (braços estendidos), 1 descendo, 2 embaixo
        for (const [x, fora] of [[ax - 6 - gd, -1], [ax + 4 + gd, 2]]) {
          if (gymF === 0) { arm(x, 0); continue; }
          const my = gymF === 1 ? ty + 3 : ty + 1;
          R(g, x, ty, 2, my - ty, sleeveBase);
          R(g, x, ty, 2, 1, shade(sleeveBase, 0.14));
          R(g, x + fora, gymF === 1 ? ty + 1 : ty - 2, 1, 3, skinD);
          hand(x, my, 2, 2);
          R(g, x, my + 1, 2, 1, handD);
        }
      } else if (gym === 'torso') {
        // torso rotativo: as duas mãos nas alças, à frente do peito (o giro desloca o tronco em DL.charFrame)
        for (const [ux, fx, hx] of [[ax - 6, ax - 5, ax - 3], [ax + 4, ax + 2, ax + 1]]) {
          R(g, ux, ty + 1, 2, 3, sleeveBase);
          R(g, ux, ty + 1, 2, 1, shade(sleeveBase, 0.14));
          R(g, fx, ty + 4, 3, 2, mangaLonga ? sleeveBase : L.skin);
          hand(hx, ty + 4, 2, 2);
          R(g, hx, ty + 5, 2, 1, handD);
        }
        // o ombro que vai para trás no giro fica na sombra
        if (gymF === 1) R(g, ax + 2, ty, 2, 4, shirtD);
        if (gymF === 2) R(g, ax - 4, ty, 2, 4, shirtD);
      } else if (!sit && pose === 'reach') {
        // both hands up and forward: working on something at chest height
        arm(ax - 6, -3);
        arm(ax + 4, -3);
        R(g, ax + 5, ty - 2, 1, 5, shade(sleeveBase, -0.3));
      } else if (!sit && pose === 'wave') {
        // one arm raised: greeting / calling someone
        arm(ax - 6, 0);
        R(g, ax + 4, ty - 4, 2, 6, sleeveBase);
        R(g, ax + 4, ty - 4, 2, 1, shade(sleeveBase, 0.14));
        hand(ax + 4, ty - 7, 2, 3);
        R(g, ax + 5, ty - 4, 1, 6, shade(sleeveBase, -0.3));
      } else if (!sit && pose === 'waveB') {
        // the waving hand at the other end of its swing: the forearm leans out
        arm(ax - 6, 0);
        R(g, ax + 4, ty - 2, 2, 4, sleeveBase);
        R(g, ax + 5, ty - 5, 2, 3, sleeveBase);
        R(g, ax + 5, ty - 5, 2, 1, shade(sleeveBase, 0.14));
        hand(ax + 6, ty - 8, 2, 3);
      } else if (!sit && (pose === 'danceA' || pose === 'danceB')) {
        // dancing: one arm up and out (clear of the head), the other swinging low, switching on every beat
        const a = pose === 'danceA', sx = a ? ax - 6 : ax + 4, ux = sx + (a ? -1 : 1), low = a ? ax + 4 : ax - 6;
        R(g, sx, ty, 2, 3, sleeveBase);
        R(g, ux, ty - 4, 2, 4, sleeveBase);
        R(g, ux, ty - 4, 2, 1, shade(sleeveBase, 0.14));
        hand(ux, ty - 7, 2, 3);
        arm(low, 1);
      } else if (!sit) {
        arm(ax - 6 - gd, sw);
        arm(ax + 4 + gd, -sw);
        R(g, ax + 5 + gd, ty + 1 - sw, 1, 5, shirtD);
      } else if (dir === 'down') {
        // facing the viewer: upper arms at the sides, hands forward on the keyboard
        const ly = pose === 'sitA' ? -1 : 0, ry = pose === 'sitB' ? -1 : 0;
        R(g, ax - 6, ty + 1, 2, 5, sleeveBase);
        R(g, ax - 6, ty + 1, 2, 1, shade(sleeveBase, 0.14));
        R(g, ax + 4, ty + 1, 2, 5, sleeveBase);
        R(g, ax + 4, ty + 1, 2, 1, shade(sleeveBase, 0.14));
        R(g, ax + 5, ty + 1, 1, 5, shade(sleeveBase, -0.3));
        hand(ax - 5, ty + 6 + ly, 2, 2);
        R(g, ax - 5, ty + 7 + ly, 2, 1, handD);
        hand(ax + 3, ty + 6 + ry, 2, 2);
        R(g, ax + 3, ty + 7 + ry, 2, 1, handD);
      } else {
        // seen from behind: elbows out, alternating as the hands type
        const ly = pose === 'sitA' ? -1 : 0, ry = pose === 'sitB' ? -1 : 0;
        R(g, ax - 6, ty + 1 + ly, 2, 4, sleeveBase);
        R(g, ax - 6, ty + 1 + ly, 2, 1, shade(sleeveBase, 0.14));
        R(g, ax - 7, ty + 3 + ly, 1, 2, shade(sleeveBase, -0.3));
        R(g, ax + 4, ty + 1 + ry, 2, 4, sleeveBase);
        R(g, ax + 4, ty + 1 + ry, 2, 1, shade(sleeveBase, 0.14));
        R(g, ax + 6, ty + 3 + ry, 1, 2, shade(sleeveBase, -0.3));
      }
      if (dir === 'down' && L.camisa) {
        // (atlética) camisa oficial de frente: gola em V e a faixa no peito
        R(g, ax - 4 - gd, ty + 4, 8 + 2 * gd, 2, L.camisa.faixa);
        R(g, ax - 2, ty, 4, 1, L.camisa.gola); R(g, ax - 1, ty + 1, 2, 1, L.camisa.gola);
      } else if (dir === 'down') {
        R(g, ax - 2, ty, 4, 1, shirtD);
        if (uniforme && L.vest) {
          R(g, ax - 4, ty + 1, 2, 6, L.vest);
          R(g, ax + 2, ty + 1, 2, 6, L.vest);
          R(g, ax - 4, ty + 4, 8, 1, shade(L.vest, 0.35));
        }
        if (uniforme && L.lanyard) {
          R(g, ax - 2, ty + 1, 1, 2, L.lanyard);
          R(g, ax + 1, ty + 1, 1, 2, L.lanyard);
        }
        if (uniforme && L.badge) {
          R(g, ax - 2, ty + 3, 4, 3, '#f1f1ee');
          R(g, ax - 2, ty + 3, 4, 1, L.badge);
        }
      } else if (L.camisa) {
        // (atlética) de costas: a gola, os ombros na cor da faixa e o número
        R(g, ax - 4 - gd, ty, 8 + 2 * gd, 1, L.camisa.faixa);
        R(g, ax - 2, ty, 4, 1, L.camisa.gola);
        numeroCamisa(g, L.camisa.n, ax, ty + 2, L.camisa.numero);
      } else {
        R(g, ax - 3, ty, 6, 2, shirtD);
        if (uniforme && L.vest) R(g, ax - 4, ty + 3, 8, 1, shade(L.vest, 0.35));
      }
      if (bodyF && dir === 'down') {
        // (gênero) busto sugerido: uma linha de realce na camisa, sem exagerar
        R(g, ax - 3, ty + 3, 2, 1, shirtL);
        R(g, ax + 1, ty + 3, 2, 1, shirtL);
      }
    } else {
      const sw = pose === 'A' || warmupA ? 1 : pose === 'B' || warmupB ? -1 : 0;
      R(g, ax - 3, ty, 6, 8, shirt);
      R(g, ax - 3, ty, 1, 8, shirtD);
      R(g, ax + 2, ty, 1, 8, shirtL);
      R(g, ax - 3, ty + 7, 6, 1, shirtD);
      if (bodyM) {
        // (gênero) de perfil: costas e peito 1 px mais largos no ombro
        R(g, ax - 4, ty, 1, 2, sleeveBase);
        R(g, ax - 4, ty, 1, 1, shade(sleeveBase, 0.12));
        R(g, ax + 3, ty, 1, 2, shade(sleeveBase, -0.14));
      }
      if (gd) { R(g, ax - 4, ty + 2, 1, 6, shirtD); R(g, ax + 3, ty + 2, 1, 6, shirt); R(g, ax + 4, ty + 3, 1, 4, shirtL); R(g, ax + 3, ty + 7, 1, 1, shirtD); } // a barriga
      if (L.listras) for (let x = ax - 2; x < ax + 3 + gd; x += 2) R(g, x, ty + (x > ax + 2 ? 2 : 0), 1, x > ax + 2 ? 5 : 7, L.listras);
      if (L.camisa) { R(g, ax - 3, ty + 4, 6 + gd, 2, L.camisa.faixa); R(g, ax - 1, ty, 3, 1, L.camisa.gola); } // (atlética) de lado
      if (uniforme && L.vest) R(g, ax - 3, ty + 4, 6, 1, shade(L.vest, 0.35));
      if (uniforme && L.badge) R(g, ax + 2, ty + 3, 1, 2, L.badge);
      if (gym === 'supino') {
        // supino (no quadro deitado, "à frente" vira "para cima"): 0 barra no peito, 1 empurrando, 2 braços estendidos
        if (gymF === 2) {
          R(g, ax - 1, ty + 1, 7, 2, sleeveBase);
          hand(ax + 6, ty + 1, 2, 2);
        } else if (gymF === 1) {
          R(g, ax - 1, ty + 1, 2, 3, sleeveBase);
          R(g, ax, ty + 2, 4, 2, sleeveBase);
          hand(ax + 4, ty + 2, 2, 2);
        } else {
          R(g, ax - 2, ty + 1, 2, 4, sleeveBase);
          R(g, ax - 1, ty + 3, 3, 2, sleeveBase);
          hand(ax + 2, ty + 3, 2, 2);
        }
      } else if (gym === 'bike') {
        // bicicleta: mãos no guidão, à frente; o braço não mexe (tronco estável)
        R(g, ax - 1, ty + 1, 2, 4, sleeveBase);
        R(g, ax - 2, ty + 1, 1, 4, shade(sleeveBase, -0.3));
        R(g, ax - 1, ty + 3, 5, 2, sleeveBase);
        hand(ax + 4, ty + 3, 2, 2);
      } else if (gym === 'abdo') {
        // abdominal: braços cruzados no peito (sobem junto com os ombros)
        R(g, ax - 1, ty + 1, 2, 3, sleeveBase);
        R(g, ax - 2, ty + 1, 1, 3, shade(sleeveBase, -0.3));
        R(g, ax, ty + 3, 2, 2, sleeveBase);
        hand(ax + 2, ty + 2, 2, 2);
      } else if (sit) {
        // seated in profile: elbow bent, forearm reaching for the keyboard (alternating while typing)
        const dy = pose === 'sitA' ? -1 : 0, rest = pose === 'sitR' || pose === 'sitL' || gym === 'sitExt' || gym === 'legp';
        R(g, ax - 1, ty + 1, 2, 4, sleeveBase);
        R(g, ax - 2, ty + 1, 1, 4, shade(sleeveBase, -0.3));
        R(g, ax - 1, ty + 1, 2, 1, shade(sleeveBase, 0.14));
        R(g, ax - 1, ty + 4 + dy, rest ? 3 : 5, 2, sleeveBase);
        hand(ax + (rest ? 2 : 4), ty + 4 + dy, 2, 2);
      } else if (pose === 'reach' || pose === 'wave') {
        // profile: forearm stretched out in front (raised a bit more when waving)
        const up = pose === 'wave' ? -3 : 0;
        R(g, ax - 1, ty + 1, 2, 4, sleeveBase);
        R(g, ax - 2, ty + 1, 1, 4, shade(sleeveBase, -0.3));
        R(g, ax - 1, ty + 3 + up, 5, 2, sleeveBase);
        hand(ax + 4, ty + 3 + up, 2, 2);
      } else {
        const sx = ax - 1 + sw;
        R(g, sx, ty + 1, 2, 5, sleeveBase);
        R(g, ax - 2 + sw, ty + 1, 1, 5, shade(sleeveBase, -0.3));
        R(g, sx, ty + 1, 2, 1, shade(sleeveBase, 0.14));
        if (L.listras && !outerNova && L.topStyle !== 'raglan') R(g, sx, ty + 1, 1, 5, L.listras);
        if (L.outerwear === 'esportiva') R(g, sx, ty + 3, 2, 1, L.shirtAccent || '#eceff3');
        hand(sx, ty + 6, 2, 2);
        if (mangaLonga) {
          R(g, sx, ty + 6, 2, 1, sleeveBase);
          R(g, sx, ty + 5, 2, 1, shade(sleeveBase, -0.25));
        }
      }
    }

    if (side && gym === 'legp') pernasGym();

    // Variações de roupa desenhadas como sobreposições pequenas para manter a silhueta original.
    if (!sit && !side && (L.bottomStyle === 'saia' || L.bottomStyle === 'saia_jeans')) {
      R(g, ax - 4, ay - 7, 8, 2, L.pants);
      R(g, ax - 4, ay - 5, 1, 1, pantsD); R(g, ax + 3, ay - 5, 1, 1, pantsD);
      if (L.bottomStyle === 'saia_jeans') R(g, ax - 4, ay - 6, 8, 1, shade(L.pants, 0.3));
    } else if (!sit && side && (L.bottomStyle === 'saia' || L.bottomStyle === 'saia_jeans')) {
      R(g, ax - 3, ay - 6, 6, 2, L.pants);
      R(g, ax - 4, ay - 4, 7, 1, L.pants);
      R(g, ax - 4, ay - 3, 7, 1, pantsD);
      if (L.bottomStyle === 'saia_jeans') R(g, ax - 3, ay - 5, 6, 1, shade(L.pants, 0.3));
    }
    if (L.bottomStyle === 'vestido') {
      const hem = shade(L.shirt, -0.22);
      if (side) {
        R(g, ax - 3, ay - 7, 6, 2, L.shirt);
        R(g, ax - 4, ay - 5, 7, 2, L.shirt);
        R(g, ax - 4, ay - 3, 7, 1, hem);
        R(g, ax - 1, ay - 7, 2, 1, L.shirtAccent || hem);
      } else {
        R(g, ax - 4 - gd, ay - 7, 8 + 2 * gd, 2, L.shirt);
        R(g, ax - 5 - gd, ay - 5, 10 + 2 * gd, 2, L.shirt);
        R(g, ax - 5 - gd, ay - 3, 10 + 2 * gd, 1, hem);
        R(g, ax - 1, ay - 7, 2, 1, L.shirtAccent || hem);
      }
    }
    if (L.topStyle) {
      const accent = L.shirtAccent || L.listras || shirtL;
      if (L.topStyle === 'gola_v') { R(g, ax - 1, ty, 2, 2, L.skin); R(g, ax - 2, ty, 1, 2, accent); R(g, ax + 1, ty, 1, 2, accent); }
      if (L.topStyle === 'listrada' || L.topStyle === 'xadrez' || L.topStyle === 'social') {
        R(g, ax - 2, ty + 1, 1, 6, accent);
        if (L.topStyle === 'xadrez') { R(g, ax - 3, ty + 3, 6, 1, accent); R(g, ax + 1, ty + 1, 1, 6, accent); }
        if (L.topStyle === 'social') { R(g, ax, ty + 1, 1, 6, '#eceff3'); R(g, ax, ty + 2, 1, 1, shirtD); R(g, ax, ty + 5, 1, 1, shirtD); }
      }
      if (L.topStyle === 'polo') { R(g, ax - 2, ty, 4, 1, accent); R(g, ax + 1, ty + 1, 1, 2, shirtD); }
      if (L.topStyle === 'moletom') { R(g, ax - 2, ty - 1, 4, 1, shirtD); R(g, ax - 4, ty + 7, 8, 1, shirtD); }
      if (L.topStyle === 'regata') { R(g, ax - 4, ty + 1, 1, 3, L.skin); R(g, ax + 3, ty + 1, 1, 3, L.skin); }
      if (L.topStyle === 'manga_longa') {
        R(g, ax - 4 - gd, ty, 1, 1, shirtD); R(g, ax + 3 + gd, ty, 1, 1, shirtD);
      }
      if (L.topStyle === 'raglan') {
        const rag = L.shirtAccent || shirtL;
        if (side) { R(g, ax - 3, ty, 2, 2, rag); R(g, ax + 1, ty, 2, 1, rag); }
        else { R(g, ax - 4 - gd, ty, 2, 2, rag); R(g, ax + 2 + gd, ty, 2, 2, rag); }
      }
      if (L.topStyle === 'estampa') {
        const logo = L.shirtAccent || L.listras || '#eceff3';
        if (dir === 'down') { R(g, ax - 1, ty + 3, 3, 1, logo); R(g, ax, ty + 4, 1, 2, logo); }
        else if (dir === 'up') { R(g, ax - 2, ty + 2, 4, 1, logo); R(g, ax - 1, ty + 3, 2, 1, logo); }
        else { R(g, ax - 1, ty + 3, 2, 2, logo); }
      }
      if (L.topStyle === 'floral') {
        const fl = L.shirtAccent || '#eceff3';
        const pts = side ? [[ax - 2, ty + 2], [ax + 1, ty + 4], [ax - 1, ty + 6]]
          : [[ax - 3, ty + 2], [ax + 1, ty + 1], [ax - 1, ty + 4], [ax + 2, ty + 5], [ax - 2, ty + 6]];
        for (const [x, y] of pts) R(g, x, y, 1, 1, fl);
        R(g, ax, ty + 2, 1, 1, shade(fl, -0.2));
      }
      if (L.topStyle === 'cropped') {
        const cx = side ? ax - 3 : ax - 4 - gd, cw = side ? 6 : 8 + 2 * gd;
        R(g, cx, ty + 5, cw, 3, L.skin);
        R(g, ax - 1, ty + 6, 1, 1, shade(L.skin, -0.16));
        if (!side) R(g, cx, ty + 4, cw, 1, shirtD);
      }
      if (L.topStyle === 'henley') {
        const bt = L.shirtAccent || '#eceff3';
        if (dir === 'down') {
          R(g, ax - 1, ty, 2, 1, L.skin);
          R(g, ax, ty + 1, 1, 4, shirtD);
          R(g, ax, ty + 2, 1, 1, bt);
          R(g, ax, ty + 4, 1, 1, bt);
        } else if (side) {
          R(g, ax - 1, ty, 3, 1, shirtD);
          R(g, ax + 1, ty + 1, 1, 3, shirtD);
        } else {
          R(g, ax - 2, ty, 4, 1, shirtD);
        }
      }
    }
    if (L.outerwear) {
      const oc = L.outerwearColor || shirtD;
      if (L.outerwear === 'colete') { R(g, ax - 4, ty + 1, 2, 6, oc); R(g, ax + 2, ty + 1, 2, 6, oc); }
      else if (L.outerwear === 'capa' || L.outerwear === 'sobretudo' || L.outerwear === 'jaleco') { R(g, ax - 5, ty, 2, 8, oc); R(g, ax + 3, ty, 2, 8, oc); R(g, ax - 4, ty + 7, 8, 1, oc); }
      else if (L.outerwear === 'moletom_capuz') {
        const capD = shade(oc, -0.3), cord = L.shirtAccent || '#eceff3';
        if (dir === 'down') {
          R(g, ax - 4 - gd, ty, 8 + 2 * gd, 1, capD);
          R(g, ax - 4 - gd, ty + 1, 2, 7, oc);
          R(g, ax + 2 + gd, ty + 1, 2, 7, oc);
          R(g, ax - 2, ty + 2, 1, 3, cord);
          R(g, ax + 1, ty + 2, 1, 3, cord);
        } else if (dir === 'up') {
          R(g, ax - 4 - gd, ty, 8 + 2 * gd, 8, oc);
          R(g, ax - 3 - gd, ty, 6 + 2 * gd, 1, capD);
          R(g, ax - 4 - gd, ty + 7, 8 + 2 * gd, 1, capD);
        } else {
          R(g, ax - 3, ty, 6, 8, oc);
          R(g, ax - 3, ty, 5, 1, shade(oc, 0.14));
          R(g, ax - 3, ty + 7, 6, 1, capD);
          R(g, ax + 1, ty + 2, 1, 3, cord);
          R(g, ax + 2, ty + 1, 1, 6, shade(oc, -0.15));
        }
      }
      else if (L.outerwear === 'college') {
        const acc = L.shirtAccent || '#eceff3';
        if (side) {
          R(g, ax - 3, ty, 6, 8, oc);
          R(g, ax + 2, ty + 1, 1, 6, shade(oc, 0.18));
          R(g, ax - 3, ty + 7, 6, 1, acc);
        } else {
          R(g, ax - 4 - gd, ty, 8 + 2 * gd, 8, oc);
          R(g, ax, ty, 1, 8, shade(oc, -0.35));
          R(g, ax - 4 - gd, ty + 7, 8 + 2 * gd, 1, acc);
          if (dir === 'down') { R(g, ax - 2, ty + 2, 2, 2, acc); R(g, ax - 1, ty + 3, 2, 1, acc); }
          else { R(g, ax - 2, ty + 2, 4, 1, shade(oc, 0.2)); }
        }
      }
      else if (L.outerwear === 'jeans') {
        const seam = shade(oc, 0.35), dark = shade(oc, -0.3);
        if (side) {
          R(g, ax - 3, ty, 6, 8, oc);
          R(g, ax - 1, ty, 1, 8, seam);
          R(g, ax + 1, ty + 2, 1, 2, seam);
          R(g, ax - 3, ty + 7, 6, 1, dark);
        } else {
          R(g, ax - 4 - gd, ty, 8 + 2 * gd, 8, oc);
          R(g, ax - 4 - gd, ty, 1, 8, seam);
          R(g, ax + 3 + gd, ty, 1, 8, seam);
          R(g, ax, ty, 1, 8, dark);
          R(g, ax - 3, ty + 1, 2, 1, seam); R(g, ax + 1, ty + 1, 2, 1, seam);
          R(g, ax - 4 - gd, ty + 7, 8 + 2 * gd, 1, dark);
        }
      }
      else if (L.outerwear === 'puffer') {
        const dark = shade(oc, -0.28), light = shade(oc, 0.18);
        const px = side ? ax - 3 : ax - 4 - gd, pw = side ? 6 : 8 + 2 * gd;
        R(g, px, ty, pw, 8, oc);
        for (let yy = ty + 2; yy < ty + 8; yy += 2) R(g, px, yy, pw, 1, dark);
        R(g, px, ty, pw, 1, light);
        if (!side) R(g, ax, ty, 1, 8, shade(oc, -0.4));
      }
      else if (L.outerwear === 'trench') {
        const dark = shade(oc, -0.3), light = shade(oc, 0.2), longH = sit ? 8 : 10;
        if (side) {
          R(g, ax - 4, ty + 1, 7, longH - 1, oc);
          R(g, ax - 4, ty, 2, 1, light);
          R(g, ax - 4, ty + 5, 7, 1, dark);
          R(g, ax + 1, ty + 5, 1, 1, L.shirtAccent || '#eceff3');
          R(g, ax - 4, ty + longH - 1, 7, 1, dark);
          R(g, ax + 2, ty + 1, 1, 4, shade(oc, -0.15));
        } else {
          const tx = ax - 4 - gd, tw = 8 + 2 * gd;
          R(g, tx, ty, tw, longH, oc);
          R(g, tx, ty, 2, 1, light); R(g, tx + tw - 2, ty, 2, 1, light);
          R(g, tx, ty + 5, tw, 1, dark);
          R(g, ax - 1, ty + 5, 2, 1, L.shirtAccent || '#eceff3');
          R(g, ax, ty, 1, 5, shade(oc, -0.15));
          R(g, tx, ty + longH - 1, tw, 1, dark);
        }
      }
      else if (L.outerwear === 'militar') {
        const dark = shade(oc, -0.3), light = shade(oc, 0.18);
        const mx = side ? ax - 3 : ax - 4 - gd, mw = side ? 6 : 8 + 2 * gd;
        R(g, mx, ty, mw, 8, oc);
        R(g, mx, ty, mw, 1, dark);
        if (side) {
          R(g, ax - 2, ty + 2, 2, 2, dark); R(g, ax - 2, ty + 2, 2, 1, light);
          R(g, ax + 1, ty + 5, 1, 1, L.shirtAccent || '#eceff3');
        } else {
          R(g, ax - 3, ty + 2, 2, 2, dark); R(g, ax - 3, ty + 2, 2, 1, light);
          R(g, ax + 1, ty + 2, 2, 2, dark); R(g, ax + 1, ty + 2, 2, 1, light);
          R(g, ax - 3, ty + 5, 2, 2, dark); R(g, ax + 1, ty + 5, 2, 2, dark);
          R(g, ax, ty + 1, 1, 5, shade(oc, -0.4));
        }
      }
      else if (L.outerwear === 'tech') {
        const acc = L.shirtAccent || '#a0c3ec';
        const tx = side ? ax - 3 : ax - 4 - gd, tw = side ? 6 : 8 + 2 * gd;
        R(g, tx, ty, tw, 8, oc);
        R(g, tx, ty + 4, tw, 1, acc);
        R(g, tx, ty + 7, tw, 1, shade(oc, -0.35));
        if (side) R(g, ax + 2, ty, 1, 8, '#eceff3');
        else { R(g, ax, ty, 1, 8, '#eceff3'); R(g, ax - 1, ty, 3, 1, shade(oc, 0.2)); }
      }
      else if (L.outerwear === 'esportiva') {
        const acc = L.shirtAccent || '#eceff3';
        const ex = side ? ax - 3 : ax - 4 - gd, ew = side ? 6 : 8 + 2 * gd;
        R(g, ex, ty, ew, 8, oc);
        R(g, ex, ty, ew, 1, acc);
        if (side) R(g, ax - 3, ty + 1, 1, 6, acc);
        else { R(g, ax - 4 - gd, ty + 1, 1, 6, acc); R(g, ax + 3 + gd, ty + 1, 1, 6, acc); }
      }
      else { R(g, ax - 4, ty + 1, 1, 6, oc); R(g, ax + 3, ty + 1, 1, 6, oc); R(g, ax - 4, ty, 8, 1, oc); }
    }
    // (gênero) silhueta aplicada por cima das roupas: as peças acompanham o corpo sem furar o contorno
    if (bodyF) {
      if (!side) {
        g.clearRect(ax - 4 - gd, ty, 1, 1);       // rounded shoulder
        g.clearRect(ax + 3 + gd, ty, 1, 1);
        g.clearRect(ax - 4 - gd, ty + 4, 1, 2);   // marked waist
        g.clearRect(ax + 3 + gd, ty + 4, 1, 2);
      } else {
        g.clearRect(ax - 3, ty, 1, 1);            // profile shoulder
        g.clearRect(ax + 2, ty, 1, 1);
        g.clearRect(ax - 3 - gd, ty + 4, 1, 2);   // waist with wide-body support
        g.clearRect(ax + 2 + 2 * gd, ty + 4, 1, 2);
        // one-pixel profile bust, including wide-body and seated poses
        const cc = L.outerwear ? (L.outerwearColor || shirtD) : shirt;
        const bx = ax + 3 + gd;
        R(g, bx, ty + 2, 1, 2, cc);
        R(g, bx - 1, ty + 2, 1, 1, L.outerwear ? shade(cc, 0.18) : shirtL);
      }
      if (!sit) {
        // one-pixel hip at the transition to the legs
        const oc = L.outerwearColor || shirtD;
        const hipC = L.outerwear === 'trench' ? oc
          : L.bottomStyle === 'vestido' ? L.shirt
          : (L.shorts || L.pants);
        R(g, side ? ax - 3 : ax - 4 - gd, ay - 5, 1, 2, hipC);
        R(g, side ? ax + 2 : ax + 3 + gd, ay - 5, 1, 2, hipC);
      }
    }
    if (L.backpack) {
      const bag = L.backpackColor || '#5a6170';
      if (dir === 'up') R(g, ax - 4, ty + 1, 8, 6, bag);
      else if (side) R(g, ax - 5, ty + 1, 2, 6, bag);
      else { R(g, ax - 5, ty + 1, 1, 5, bag); R(g, ax + 4, ty + 1, 1, 5, bag); }
    }

    if (L.shorts && !sit) {
      for (const [x, dy] of shorts) {
        R(g, x, ay - 5 + dy, 3, 2, L.shorts);
        R(g, x, ay - 3 + dy, 3, 1, L.skin);
      }
    }

    // head (a seated worker glancing at the side monitor shifts it a pixel)
    const hx = ax + (pose === 'sitL' && dir === 'up' ? 1 : 0);
    const hy = ay - 23 + bob;
    const look = pose === 'sitL' && dir === 'down' ? 1 : 0;
    R(g, hx - 4, hy, 8, 10, L.skin);
    R(g, hx - 5, hy + 1, 10, 8, L.skin);
    R(g, hx - 4, hy + 9, 8, 1, skinD);
    if (dir === 'down') {
      R(g, ax + 4, hy + 2, 1, 6, skinD);
      if (closed) {
        R(g, ax - 3, hy + 6, 2, 1, eye);
        R(g, ax + 1, hy + 6, 2, 1, eye);
      } else {
        const eh = L.faceStyle === 'olho_grande' ? 3 : 2;
        R(g, ax - 3 + look, hy + 5, 1, eh, eye);
        R(g, ax + 2 + look, hy + 5, 1, eh, eye);
        if (L.faceStyle === 'cilios') { R(g, ax - 4 + look, hy + 4, 1, 1, eye); R(g, ax + 3 + look, hy + 4, 1, 1, eye); }
        if (L.body === 'f') {
          R(g, ax - 4 + look, hy + 5, 1, 1, eye);
          R(g, ax + 3 + look, hy + 5, 1, 1, eye);
        }
      }
      if (L.faceStyle !== 'serio') {
        const cheek = L.faceStyle === 'corado' ? 'rgba(224,80,90,0.7)' : blush;
        R(g, ax - 4, hy + 7, L.faceStyle === 'sardas' ? 2 : 1, 1, cheek);
        R(g, ax + 3, hy + 7, L.faceStyle === 'sardas' ? 2 : 1, 1, cheek);
        if (L.faceStyle === 'sardas') { R(g, ax - 3, hy + 8, 1, 1, '#9b604c'); R(g, ax + 3, hy + 8, 1, 1, '#9b604c'); }
      }
      R(g, ax - 1, hy + 8, 2, 1, skinD);
      if (pose === 'talk' || pose === 'sitT') R(g, ax - 1, hy + 8, 2, 1, '#6b2e2e');
    } else if (side) {
      if (closed) R(g, ax + 2, hy + 6, 2, 1, eye);
      else {
        R(g, ax + 2, hy + 5, 1, 2, eye);
        if (L.body === 'f') R(g, ax + 3, hy + 4, 1, 1, eye);
      }
      R(g, ax + 3, hy + 7, 1, 1, blush);
      if (pose === 'talk' || pose === 'sitT') R(g, ax + 4, hy + 8, 1, 1, '#6b2e2e');
      R(g, ax + 5, hy + 5, 1, 2, L.skin);
      R(g, ax - 1, hy + 5, 1, 2, skinD);
    }
    const beardStyle = L.beardStyle || (L.beard ? 'cheia' : '');
    const beard = L.beardColor || hair;
    if (beardStyle) {
      if (dir === 'down') {
        if (beardStyle === 'bigode') { R(g, ax - 3, hy + 7, 6, 1, beard); R(g, ax - 1, hy + 8, 2, 1, beard); }
        else if (beardStyle === 'cavanhaque') { R(g, ax - 1, hy + 8, 2, 2, beard); R(g, ax - 2, hy + 9, 4, 1, beard); }
        else { R(g, ax - 5, hy + 5, 1, 4, beard); R(g, ax + 4, hy + 5, 1, 4, beard); R(g, ax - 4, hy + (beardStyle === 'rala' ? 9 : 8), 8, beardStyle === 'rala' ? 1 : 2, beard); if (beardStyle === 'media' || beardStyle === 'cheia') R(g, ax - 4, hy + 7, 8, 1, beard); }
      } else if (side) {
        if (beardStyle === 'bigode') R(g, ax + 1, hy + 7, 4, 1, beard);
        else if (beardStyle === 'cavanhaque') R(g, ax + 1, hy + 8, 3, 2, beard);
        else { R(g, ax, hy + 6, 1, 3, beard); R(g, ax, hy + (beardStyle === 'rala' ? 9 : 8), 5, beardStyle === 'rala' ? 1 : 2, beard); }
      } else {
        if (beardStyle !== 'bigode') { R(g, hx - 5, hy + 5, 1, 4, beard); R(g, hx + 4, hy + 5, 1, 4, beard); }
      }
    }
    if (L.body === 'm' && !closed) {
      if (dir === 'down') {
        R(g, ax - 3 + look, hy + 4, 2, 1, hairD);
        R(g, ax + 1 + look, hy + 4, 2, 1, hairD);
      } else if (side) R(g, ax + 2, hy + 4, 2, 1, hairD);
    }

    // hair
    const H = (x, y, w, h, c) => R(g, hx + x, hy + y, w, h, c || hair);
    const style = L.hairStyle;
    const hatTop = { cap: 4, beanie: 4, bucket: 3, boina: 2, bandana: 2, headscarf: dir === 'down' ? 1 : 2 }[L.hat];
    const podeClipar = typeof g.save === 'function' && typeof g.beginPath === 'function' &&
      typeof g.rect === 'function' && typeof g.clip === 'function' && typeof g.restore === 'function';
    const clipHair = hatTop != null && podeClipar;
    if (clipHair) {
      g.save();
      g.beginPath();
      g.rect(hx - 50, hy + hatTop, 100, 100);
      g.clip();
      if (style !== 'careca' && style !== 'moicano') {
        if (side) { H(-5, hatTop, 5, 8 - hatTop); H(-5, 8, 4, 1, hairD); }
        else if (dir === 'up') { H(-5, hatTop, 10, 8 - hatTop); H(-4, 8, 8, 1, hairD); }
      }
    }
    if (style === 'careca' && dir !== 'up') { H(dir === 'down' ? -2 : -1, 1, 3, 1, shade(L.skin, 0.28)); H(dir === 'down' ? -3 : -2, 2, 1, 1, shade(L.skin, 0.16)); } // (o brilho)
    else if (style === 'careca') H(-2, 1, 3, 1, shade(L.skin, 0.28));
    if (style === 'short' || style === 'bun' || style === 'long') {
      if (dir === 'down') {
        H(-4, -1, 8, 1); H(-5, 0, 10, 3); H(-5, 3, 1, 3); H(4, 3, 1, 3);
        H(-4, 3, 3, 1); H(1, 3, 2, 1); H(-3, 0, 4, 1, hairL);
      } else if (dir === 'up') {
        H(-4, -1, 8, 1); H(-5, 0, 10, 8); H(-4, 8, 8, 1, hairD); H(-3, 0, 4, 1, hairL);
      } else {
        H(-4, -1, 8, 1); H(-5, 0, 10, 3); H(-5, 3, 5, 4); H(-4, 7, 3, 1, hairD);
        H(1, 3, 3, 1); H(-2, 0, 4, 1, hairL);
      }
      if (style === 'bun') {
        if (side) { H(-7, 0, 3, 3); H(-7, 0, 2, 1, hairL); }
        else { H(-2, -4, 4, 3); H(-1, -4, 2, 1, hairL); }
      }
      if (style === 'long') {
        if (dir === 'down') { H(-6, 2, 2, 10); H(4, 2, 2, 10); }
        else if (dir === 'up') { H(-5, 8, 10, 4); H(-6, 2, 1, 9); H(5, 2, 1, 9); }
        else { H(-6, 2, 4, 10); H(-6, 11, 4, 1, hairD); }
      }
    } else if (style === 'cap') {
      const cap = L.cap, capD = shade(cap, -0.3), capL = shade(cap, 0.22);
      if (dir === 'down') {
        H(-5, 3, 1, 3); H(4, 3, 1, 3);
        H(-4, -1, 8, 1, cap); H(-5, 0, 10, 3, cap); H(-3, 0, 3, 1, capL); H(-5, 3, 10, 1, capD);
      } else if (dir === 'up') {
        H(-5, 3, 10, 5); H(-4, -1, 8, 1, cap); H(-5, 0, 10, 3, cap); H(-2, 3, 4, 1, capD);
      } else {
        H(-5, 3, 4, 4); H(-4, -1, 8, 1, cap); H(-5, 0, 10, 3, cap); H(-2, 0, 3, 1, capL); H(1, 3, 6, 1, capD);
      }
    } else if (style === 'curly') {
      const dots = () => { for (let i = 0; i < 6; i++) H(-5 + i * 2, -1 + (i % 2), 1, 1, hairL); };
      if (dir === 'down') {
        H(-5, -2, 10, 2); H(-6, -1, 12, 4); H(-6, 3, 2, 4); H(4, 3, 2, 4); H(-4, 3, 2, 1); H(2, 3, 2, 1);
      } else if (dir === 'up') {
        H(-5, -2, 10, 2); H(-6, -1, 12, 9);
      } else {
        H(-5, -2, 10, 2); H(-6, -1, 12, 4); H(-6, 3, 6, 5); H(2, 3, 2, 1);
      }
      dots();
    } else if (style === 'buzz') {
      if (dir === 'down') { H(-4, 0, 8, 1); H(-5, 1, 10, 1); H(-5, 2, 1, 2); H(4, 2, 1, 2); H(-2, 0, 3, 1, hairL); }
      else if (dir === 'up') { H(-4, 0, 8, 1); H(-5, 1, 10, 6); H(-4, 7, 8, 1, hairD); H(-2, 0, 3, 1, hairL); }
      else { H(-4, 0, 8, 1); H(-5, 1, 10, 1); H(-5, 2, 4, 4); H(-1, 0, 3, 1, hairL); }
    } else if (style === 'ponytail') {
      if (dir === 'down') {
        H(-4, -1, 8, 1); H(-5, 0, 10, 3); H(-5, 3, 1, 2); H(4, 3, 1, 2); H(-4, 3, 2, 1); H(-3, 0, 4, 1, hairL);
      } else if (dir === 'up') {
        H(-4, -1, 8, 1); H(-5, 0, 10, 7); H(-4, 7, 8, 1, hairD); H(-1, 6, 2, 1, L.roleColor || hairL); H(-1, 7, 2, 6); H(-1, 12, 2, 1, hairD); H(-3, 0, 4, 1, hairL);
      } else {
        H(-4, -1, 8, 1); H(-5, 0, 10, 3); H(-5, 3, 4, 3); H(-7, 2, 2, 7); H(-7, 8, 2, 1, hairD); H(-5, 3, 1, 1, L.roleColor || hairL); H(-2, 0, 4, 1, hairL);
      }
    } else if (style === 'afro') {
      if (dir === 'down') { H(-5, -3, 10, 2); H(-7, -1, 14, 4); H(-7, 3, 2, 5); H(5, 3, 2, 5); H(-4, 3, 2, 1); H(2, 3, 2, 1); }
      else if (dir === 'up') { H(-5, -3, 10, 2); H(-7, -1, 14, 10); H(-6, 9, 12, 1, hairD); }
      else { H(-5, -3, 10, 2); H(-7, -1, 13, 4); H(-7, 3, 7, 6); H(2, 3, 2, 1); }
      for (let i = 0; i < 5; i++) H(-5 + i * 2 + (i % 2), -2 + (i % 2), 1, 1, hairL);
    } else if (style === 'bob') {
      if (dir === 'down') { H(-4, -1, 8, 1); H(-5, 0, 10, 3); H(-6, 2, 2, 7); H(4, 2, 2, 7); H(-4, 3, 3, 1); H(-6, 8, 2, 1, hairD); H(4, 8, 2, 1, hairD); H(-3, 0, 4, 1, hairL); }
      else if (dir === 'up') { H(-4, -1, 8, 1); H(-5, 0, 10, 9); H(-6, 2, 1, 7); H(5, 2, 1, 7); H(-5, 8, 10, 1, hairD); H(-3, 0, 4, 1, hairL); }
      else { H(-4, -1, 8, 1); H(-5, 0, 10, 3); H(-6, 2, 6, 7); H(1, 3, 3, 1); H(-6, 8, 6, 1, hairD); H(-2, 0, 4, 1, hairL); }
    } else if (style === 'baguncado' || style === 'topete' || style === 'moicano' || style === 'franja' || style === 'dividido' || style === 'trancas') {
      H(-4, -1, 8, 1); H(-5, 0, 10, 3);
      if (style !== 'moicano') {
        if (dir === 'up') { H(-5, 3, 10, 5); H(-4, 8, 8, 1, hairD); }
        else if (side) { H(-5, 3, 5, 4); H(-4, 7, 3, 1, hairD); }
      } else if (dir === 'up') { H(-1, 3, 2, 6); }
      if (style === 'baguncado') { H(-6, -2, 3, 2); H(-1, -3, 3, 3); H(3, -2, 3, 2); H(-5, 3, 2, 4); H(4, 3, 2, 4); }
      if (style === 'topete') { H(-3, -3, 6, 3); H(-4, -2, 7, 2, hairL); }
      if (style === 'moicano') { H(-1, -4, 2, 8); H(-2, -3, 4, 2, hairL); }
      if (style === 'franja') { H(-5, 1, 10, 3); if (dir === 'up') H(-5, 0, 10, 8); }
      if (style === 'dividido') { H(-5, -1, 10, 3); H(0, -1, 1, 3, hairD); H(-5, 3, 2, 4); H(4, 3, 2, 4); }
      if (style === 'trancas') { H(-5, 2, 2, 7); H(-1, 2, 2, 8); H(3, 2, 2, 7); H(-6, 8, 1, 2, hairD); H(5, 8, 1, 2, hairD); }
      if (L.hairAccent) { H(-3, 0, 2, 1, L.hairAccent); H(2, 1, 1, 2, L.hairAccent); }
    }
    if (L.hairAccent && style !== 'careca') H(1, 0, 1, 2, L.hairAccent);
    if (clipHair) g.restore();

    // hats sit on top of any hairstyle
    if (L.hat === 'cap') {
      const cap = L.capColor || '#3b4250', capD = shade(cap, -0.3), capL = shade(cap, 0.22);
      if (dir === 'down') { H(-4, -1, 8, 1, cap); H(-5, 0, 10, 3, cap); H(-3, 0, 3, 1, capL); H(-5, 3, 10, 1, capD); }
      else if (dir === 'up') { H(-4, -1, 8, 1, cap); H(-5, 0, 10, 3, cap); H(-2, 3, 4, 1, capD); }
      else { H(-4, -1, 8, 1, cap); H(-5, 0, 10, 3, cap); H(-2, 0, 3, 1, capL); H(1, 3, 6, 1, capD); }
    } else if (L.hat === 'beanie') {
      const b = L.capColor || '#3b4250', bD = shade(b, -0.3), bL = shade(b, 0.2);
      H(-4, -2, 8, 1, b); H(-5, -1, 10, 3, b); H(-5, 2, 10, 2, bD);
      for (let i = 0; i < 5; i++) H(-4 + i * 2, 2, 1, 2, b);
      H(-3, -1, 3, 1, bL);
    } else if (L.hat === 'headscarf') {
      const scarf = L.capColor || '#e75480', scarfD = shade(scarf, -0.3), scarfL = shade(scarf, 0.22);
      H(-5, -2, 10, 2, scarf);
      H(-4, -2, 4, 1, scarfL);
      if (dir === 'down') {
        H(-6, 0, 12, 1, scarfD); H(4, -1, 2, 2, scarfD); H(5, 1, 1, 3, scarf);
      } else if (dir === 'up') {
        H(-6, 0, 12, 2, scarfD); H(4, 1, 2, 2, scarfD); H(5, 3, 1, 2, scarf);
      } else {
        H(-6, 0, 9, 2, scarfD); H(2, -1, 3, 2, scarfL); H(3, 1, 2, 3, scarf);
      }
    } else if (L.hat === 'bucket') {
      const c = L.capColor || '#3b4250';
      H(-4, -1, 8, 1, c); H(-5, 0, 10, 2, c); H(-6, 2, 12, 1, shade(c, -0.25));
    } else if (L.hat === 'boina') {
      const c = L.capColor || '#3b4250';
      H(-5, 0, 10, 2, c); H(-4, -2, 8, 2, c); H(-1, -3, 3, 1, shade(c, 0.2));
    } else if (L.hat === 'bandana') {
      const c = L.capColor || '#e75480';
      H(-5, 0, 10, 2, c); H(4, 1, 3, 2, c); H(6, 3, 1, 2, shade(c, -0.2));
    }
    if (L.glasses || L.glassesStyle) {
      const f = L.glassesColor || '#1c1f26', lens = 'rgba(160,195,236,0.35)';
      const gs = L.glassesStyle || 'quadrado';
      if (dir === 'down') {
        if (gs === 'redondo') { R(g, ax - 4, hy + 5, 3, 3, f); R(g, ax + 1, hy + 5, 3, 3, f); R(g, ax - 1, hy + 6, 2, 1, f); }
        else { R(g, ax - 4, hy + 4, 8, 1, f); R(g, ax - 4, hy + 5, 1, 2, f); R(g, ax - 1, hy + 5, 1, 1, f); R(g, ax, hy + 5, 1, 1, f); R(g, ax + 3, hy + 5, 1, 2, f); R(g, ax - 4, hy + 7, 3, 1, f); R(g, ax + 1, hy + 7, 3, 1, f); }
        if (gs !== 'escuro') { R(g, ax - 2, hy + 5, 1, 1, lens); R(g, ax + 1, hy + 5, 1, 1, lens); }
      } else if (side) {
        R(g, ax + 1, hy + 4, 4, 1, f); R(g, ax + 1, hy + 7, 3, 1, f); R(g, ax + 4, hy + 5, 1, 2, f);
        R(g, ax - 2, hy + 5, 3, 1, f); R(g, ax + 3, hy + 5, 1, 1, lens);
      } else if (style !== 'long' && style !== 'bob') { // (de costas, o cabelo comprido cobre a haste)
        R(g, hx - 5, hy + 5, 1, 1, f); R(g, hx + 4, hy + 5, 1, 1, f);
      }
    }

    if (L.earrings && !L.headset) {
      const gold = '#f2c14e';
      if (dir === 'down') { R(g, ax - 6, hy + 7, 1, 2, gold); R(g, ax + 5, hy + 7, 1, 2, gold); }
      else if (side) R(g, ax - 1, hy + 7, 1, 2, gold);
    }

    if (L.headset) {
      const hs = '#2b2f38';
      H(-4, -2, 8, 1, hs);
      if (dir === 'down') {
        H(-5, -1, 1, 1, hs); H(4, -1, 1, 1, hs);
        H(-6, 0, 1, 4, hs); H(5, 0, 1, 4, hs);
        H(-6, 4, 2, 3, hs); H(4, 4, 2, 3, hs); H(-5, 7, 1, 1, hs); H(-4, 8, 2, 1, C.twilight);
      } else if (dir === 'up') {
        H(-5, -1, 1, 1, hs); H(4, -1, 1, 1, hs);
        H(-6, 0, 1, 4, hs); H(5, 0, 1, 4, hs);
        H(-6, 4, 2, 3, hs); H(4, 4, 2, 3, hs);
      } else {
        H(-1, -1, 1, 5, hs);
        H(-2, 4, 2, 3, hs); H(0, 7, 3, 1, hs); H(3, 7, 1, 1, C.twilight);
      }
    }
  }

  function outline(src) {
    const s = mk(FW, FH), sg = s.getContext('2d');
    sg.drawImage(src, 0, 0);
    sg.globalCompositeOperation = 'source-in';
    sg.fillStyle = C.outline;
    sg.fillRect(0, 0, FW, FH);
    const o = mk(FW, FH), og = o.getContext('2d');
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) og.drawImage(s, dx, dy);
    og.drawImage(src, 0, 0);
    return o;
  }

  function mirror(src) {
    const c = mk(FW, FH), g = c.getContext('2d');
    g.translate(FW, 0);
    g.scale(-1, 1);
    g.drawImage(src, 0, 0);
    return c;
  }

  const POSES = ['A', 'pass', 'B', 'pass'];
  // the standing frame breathing out: everything above the knees a pixel lower, the feet where they were

  // Folha de quadros do personagem: parado, piscando e 4 quadros de caminhada por direção
  // (a esquerda é a direita espelhada).
  DL.makeSheet = function (L) {
    const build = (dir, pose, closed) => {
      const c = mk(FW, FH);
      drawChar(c.getContext('2d'), dir, pose, L, closed);
      return outline(c);
    };
    const sheet = {};
    for (const d of ['down', 'up', 'right']) {
      const pass = build(d, 'pass', false);
      sheet[d] = {
        idle: build(d, 'idle', false),
        blink: build(d, 'idle', true),
        walk: POSES.map((p) => (p === 'pass' ? pass : build(d, p, false))),
      };
    }
    sheet.left = {
      idle: mirror(sheet.right.idle),
      blink: mirror(sheet.right.blink),
      walk: sheet.right.walk.map(mirror),
    };
    return sheet;
  };
  // (Venti) a folha de um MESMO objeto de visual é feita uma vez só (criar centenas de canvases custava caro
  // cada vez que um personagem novo aparecia, por exemplo os alunos que entram e saem da faculdade)
  {
    const FOLHAS = new WeakMap(), fazFolha = DL.makeSheet;
    DL.makeSheet = function (L) { let s = FOLHAS.get(L); if (!s) { s = fazFolha(L); FOLHAS.set(L, s); } return s; };
  }
  // (Venti) um quadro avulso do personagem, já com o contorno: poses que a folha não tem
  // ('sitA'/'sitB' sentado escrevendo, 'sitR' sentado parado, 'sitT' sentado falando, 'talk' em pé falando).
  // 'left' é o 'right' espelhado.
  DL.charFrame = function (L, dir, pose, closed) {
    let c = mk(FW, FH);
    const gp = gymPose(pose), deit = gp && DEITADO[gp[0]];
    drawChar(c.getContext('2d'), deit || dir === 'left' ? 'right' : dir, pose, L, closed);
    if (gp && DESLOCA_GYM[gp[0]]) c = deslocaLinhas(c, gp[0], gp[1]);
    const o = outline(c);
    if (deit) return deitaQuadro(o, deit);
    return dir === 'left' ? mirror(o) : o;
  };

  // (academia) poses deitadas: o quadro de perfil é girado (supino: de costas, rosto para cima; flexora: de bruços,
  // cabeça para a esquerda nos dois) e inclinado como o banco no iso: plano 'x' (banco ao longo de x, desce para a
  // direita) ou 'y' (ao longo de y, sobe). O canvas leva ax/ay = o quadril apoiado, que iso.js usa como âncora.
  const DEITADO = { supino: { gira: 'costas', plano: 'y' }, flexora: { gira: 'brucos', plano: 'x' }, abdo: { gira: 'costas', plano: 'x' } };
  // (academia, pacote 2) deslocamento horizontal de cada linha do quadro (y a partir do âncora, negativo = acima dos
  // pés), aplicado antes do contorno: legp reclina o tronco para trás no banco; abdo (no quadro de pé, antes de deitar)
  // leva só ombros e cabeça "para a frente" = para cima, a partir da lombar; torso gira o tronco para um lado e o outro
  const DESLOCA_GYM = {
    legp: (f, y) => (y < -4 ? -Math.round((-4 - y) / 5) : 0),
    abdo: (f, y) => (y < -7 ? Math.round((-7 - y) * [0, 0.12, 0.25][f]) : 0),
    torso: (f, y) => (y >= -9 && y <= -2 ? [0, -2, 2][f] : 0),
  };
  function deslocaLinhas(src, base, f) {
    const d = DESLOCA_GYM[base], out = mk(FW, FH), og = out.getContext('2d');
    for (let y = 0; y < FH; y++) og.drawImage(src, 0, y, FW, 1, d(f, y - AY), y, FW, 1);
    return out;
  }
  const ANC_DEIT = [AY - 6, FW - (AX - 3) + 1];
  const incl = (plano, c) => (plano === 'x' ? Math.floor(c / 2) : Math.floor((FH - 1 - c) / 2));
  function deitaQuadro(src, d) {
    const r = mk(FH, FW), rg = r.getContext('2d');
    if (d.gira === 'costas') rg.setTransform(0, -1, 1, 0, 0, FW); else rg.setTransform(0, 1, 1, 0, 0, 0);
    rg.drawImage(src, 0, 0);
    const out = mk(FH, FW + Math.ceil(FH / 2)), og = out.getContext('2d');
    for (let c = 0; c < FH; c++) og.drawImage(r, c, 0, 1, FW, c, incl(d.plano, c), 1, FW);
    out.ax = ANC_DEIT[0];
    out.ay = ANC_DEIT[1] + incl(d.plano, ANC_DEIT[0]);
    return out;
  }

  // (academia) onde ficam as mãos e o pé (contato do rolo) numa pose de exercício. De pé/sentado: {tela: true,
  // maos/pe: [dx, dy]} em px da tela a partir do âncora do ator. Deitado: {plano, maos/pe: [ao, z]}: "ao" é o
  // deslocamento na tela ao longo do corpo (para a direita) e z a altura, os dois antes da inclinação.
  const PONTOS_ACAD = {
    agacha: (f, gd) => ({ maos: [[-6 - gd, -15 + 2 * f], [6 + gd, -15 + 2 * f]] }),
    rosca: (f, gd) => ({ maos: [[-5 - gd, -13 + [7, 5, 2][f]], [5 + gd, -13 + [7, 5, 2][f]]] }),
    sitExt: (f) => ({ joelho: [4.5, -2.5], pe: [[6.5, 0], [9, -2.5], [8, -5.5]][f] }),
    supino: (f) => ({ maos: [[[3, -9], [5, -10], [7, -11]][f]] }),
    flexora: (f) => ({ joelho: [-0.5, -3.5], pe: [[-3, -2.5], [-6, -4.5], [-6.5, -6]][f] }),
    // pacote 2 (centros dos pés/mãos desenhados em drawChar; PERNAS_GYM para as pernas)
    legp: (f) => { const p = PERNAS_GYM.legp.pe[f]; return { joelho: PERNAS_GYM.legp.joelho[f], pe: [p[0] + 3, p[1] + 1] }; },
    bike: (f) => { const p = PERNAS_GYM.bike.pedal[f]; return { pe: [p[0] + 1, p[1] + 1], eixo: [3, -1.5] }; },
    barraf: (f) => { const y = [-28, -24, -16][f] + 1; return { maos: [[-6, y], [6, y]] }; },
    paral: (f, gd) => { const y = [-7, -10, -12][f] + 1; return { maos: [[-5 - gd, y], [5 + gd, y]] }; },
    torso: () => ({ maos: [[-2, -4], [2, -4]] }),
    abdo: () => ({ maos: [[3, -10]], joelho: [5, -2] }),
  };
  DL.poseAcadPontos = function (pose, dir, L) {
    const m = gymPose(pose);
    if (!m) return null;
    const p = PONTOS_ACAD[m[0]](m[1], L && L.gordinho ? 1 : 0), d = DEITADO[m[0]], des = DESLOCA_GYM[m[0]];
    const conv = (pt0) => {
      if (!pt0) return pt0;
      // o mesmo deslocamento de linha que DL.charFrame aplica ao quadro (reclinar, abdominal, giro)
      const pt = des ? [pt0[0] + des(m[1], Math.floor(pt0[1])), pt0[1]] : pt0;
      // de pé: espelha na esquerda; deitado: (dx, dy) do quadro de pé → (ao longo do corpo, altura)
      if (!d) return dir === 'left' ? [-pt[0], pt[1]] : pt;
      return [AY + pt[1] - ANC_DEIT[0], d.gira === 'costas' ? AX + pt[0] - (FW - ANC_DEIT[1]) : ANC_DEIT[1] - AX - pt[0]];
    };
    return { tela: !d, plano: d ? d.plano : null, maos: p.maos && p.maos.map(conv), pe: conv(p.pe), joelho: conv(p.joelho), eixo: conv(p.eixo) };
  };
  DL.charOutline = () => C.outline;

  /* ------------------------------------------------------------------ */
  /* Equipamentos                                                        */
  /* ------------------------------------------------------------------ */
  function ledState(state, t, k) {
    if (state === 'warn') return { pwr: C.ok, act: blink(t, 1.4, k * 0.13) ? C.warn : C.warnDim };
    if (state === 'off') return { pwr: '#1b2027', act: '#1b2027' };
    return { pwr: C.ok, act: flick(t, k, 7 + (k % 5)) ? C.breeze : C.breezeDim };
  }

  function rackBody(g, px, py, tag) {
    R(g, px + 1, py + 14, 15, 2, 'rgba(0,0,0,0.35)');
    R(g, px, py - 24, 16, 6, '#272c35');
    R(g, px, py - 24, 16, 1, '#343b46');
    R(g, px + 3, py - 22, 10, 1, '#1d2129');
    R(g, px + 3, py - 20, 10, 1, '#1d2129');
    if (tag) R(g, px + 12, py - 23, 3, 2, tag);
    R(g, px, py - 18, 16, 32, '#181c22');
    R(g, px, py - 18, 1, 32, '#252b34');
    R(g, px + 15, py - 18, 1, 32, '#0b0d11');
    R(g, px + 2, py - 16, 12, 28, '#0c0f13');
    R(g, px + 1, py + 13, 14, 1, '#0b0d11');
  }

  function drawUnitRack(g, e, t) {
    const px = e.px, py = e.py;
    rackBody(g, px, py, e.tag);
    for (let k = 0; k < 9; k++) {
      const uy = py - 15 + k * 3, u = e.units[k];
      if (!u) {
        R(g, px + 3, uy, 10, 2, '#0f1216');
        R(g, px + 3, uy, 1, 2, '#1a1f26');
        R(g, px + 12, uy, 1, 2, '#1a1f26');
      } else if (u === 'patch') {
        R(g, px + 3, uy, 10, 2, '#59606b');
        R(g, px + 3, uy, 10, 1, '#6d7581');
        for (let i = 0; i < 4; i++) R(g, px + 4 + i * 2, uy + 1, 1, 1, '#1a1d22');
      } else if (u === 'switch') {
        // unitState (optional, per slot): 'new' | 'link' | 'fault' — set by the demo's operations layer
        const st = e.unitState && e.unitState[k];
        R(g, px + 3, uy, 10, 2, '#2a313b');
        R(g, px + 3, uy, 10, 1, '#39414d');
        for (let i = 0; i < 4; i++) R(g, px + 4 + i * 2, uy + 1, 1, 1, st === 'fault' && i === 2 ? (blink(t, 2.2, k * 0.3) ? C.warn : '#3a2414') : flick(t, e.seed * 7 + k * 5 + i, 5 + i) ? C.ok : C.okDim);
        R(g, px + 12, uy, 1, 2, flick(t, e.seed + k, 8) ? C.breeze : C.breezeDim);
      } else {
        const st = e.unitState && e.unitState[k];
        R(g, px + 3, uy, 10, 2, '#1c222b');
        R(g, px + 3, uy, 10, 1, '#262d38');
        R(g, px + 4, uy + 1, 5, 1, '#141920');
        if (st === 'new') {
          R(g, px + 10, uy, 1, 1, '#c98a3c');
          R(g, px + 12, uy, 1, 1, '#2a2f37');
        } else if (st === 'link') {
          R(g, px + 10, uy, 1, 1, C.ok);
          R(g, px + 12, uy, 1, 1, blink(t, 1.2, k * 0.2) ? '#c98a3c' : '#2a2f37');
        } else if (st === 'fault') {
          const on = blink(t, 2.2, k * 0.3);
          R(g, px + 10, uy, 1, 1, on ? C.warn : '#3a2414');
          R(g, px + 12, uy, 1, 1, on ? '#3a2414' : C.warn);
        } else {
          const s = ledState(e.state, t, e.seed * 13 + k);
          R(g, px + 10, uy, 1, 1, s.pwr);
          R(g, px + 12, uy, 1, 1, s.act);
        }
      }
    }
    if (e.cableLook === 'tidy') {
      // velcro'd bundle running down the right-hand cable manager
      R(g, px + 13, py - 15, 1, 26, '#4a7fb5');
      for (let y = py - 13; y < py + 10; y += 6) R(g, px + 13, y, 1, 1, '#c8ccd2');
    } else if (e.cableLook === 'messy') {
      const c = ['#4a7fb5', '#c9a13c', '#4a7fb5', '#b0485a'];
      for (let i = 0; i < 4; i++) {
        const x = px + 3 + ((e.seed * 3 + i * 5) % 10), y0 = py - 12 + i * 5;
        R(g, x, y0, 1, 3, c[i]);
        R(g, x + 1, y0 + 3, 2, 1, c[i]);
        R(g, x + 3, y0 + 4, 1, 2, c[i]);
      }
      R(g, px + 1, py + 6, 2, 1, '#c9a13c');
    }
    R(g, px + 13, py - 3, 1, 4, '#3a414c');
  }

  // Single rack units, used for catalog thumbnails.
  function drawUnitThumb(g, e, t) {
    const x = e.px, y = e.py;
    R(g, x, y + 4, 16, 6, '#1c222b');
    R(g, x, y + 4, 16, 1, '#2d3542');
    R(g, x, y + 9, 16, 1, '#11151b');
    if (e.kind === 'unit-patch') {
      R(g, x, y + 4, 16, 6, '#59606b');
      R(g, x, y + 4, 16, 1, '#6d7581');
      for (let i = 0; i < 6; i++) R(g, x + 2 + i * 2, y + 6, 1, 2, '#1a1d22');
      R(g, x + 1, y + 9, 14, 1, '#3d434c');
      return;
    }
    if (e.kind === 'unit-switch') {
      for (let i = 0; i < 6; i++) R(g, x + 2 + i * 2, y + 6, 1, 2, flick(t, i * 3, 5 + i) ? C.ok : C.okDim);
      R(g, x + 14, y + 6, 1, 2, C.breeze);
    } else {
      R(g, x + 2, y + 6, 8, 2, '#141920');
      R(g, x + 12, y + 6, 1, 1, C.ok);
      R(g, x + 14, y + 6, 1, 1, flick(t, 5, 7) ? C.breeze : C.breezeDim);
    }
  }

  function drawCrac(g, e, t) {
    const px = e.px, py = e.py, rot = e.rot | 0;
    if (rot) {
      R(g, px + 1, py + 14, 15, 2, 'rgba(0,0,0,0.35)');
      R(g, px, py - 24, 16, 6, '#4a515c');
      R(g, px, py - 24, 16, 1, '#5a626e');
      R(g, px, py - 18, 16, 32, '#363c46');
      R(g, px, py - 18, 1, 32, '#424955');
      R(g, px + 15, py - 18, 1, 32, '#262a31');
      if (rot === 1) {
        // return-air grille on the back
        R(g, px + 2, py - 16, 12, 24, '#2a2f38');
        for (let i = 0; i < 12; i++) R(g, px + 3, py - 15 + i * 2, 10, 1, '#1c2027');
        R(g, px + 3, py + 10, 3, 2, '#1c2027');
      } else {
        for (let i = 0; i < 5; i++) R(g, px + 4, py - 12 + i * 5, 8, 1, '#2c313a');
        const fx = rot === 2 ? px + 14 : px;
        R(g, fx, py - 18, 2, 32, '#424955');
        R(g, rot === 2 ? fx + 1 : fx, py - 15, 1, 2, C.breeze);
        R(g, rot === 2 ? fx + 1 : fx, py - 11, 1, 1, C.ok);
      }
      // the cold air still drifts out of the front
      const dx = rot === 2 ? 1 : rot === 3 ? -1 : 0;
      for (let k = 0; k < 3; k++) {
        const ph = (t * 0.55 + k * 0.33 + e.seed * 0.1) % 1;
        g.fillStyle = 'rgba(160,195,236,' + (0.35 * Math.sin(ph * Math.PI)).toFixed(3) + ')';
        if (dx) g.fillRect(Math.round(px + (dx > 0 ? 17 : -2) + dx * ph * 20), py - 6 + k * 4, 3, 1);
        else g.fillRect(px + 3 + k * 4, Math.round(py - 22 - ph * 10), 1, 2);
      }
      return;
    }
    R(g, px + 1, py + 14, 15, 2, 'rgba(0,0,0,0.35)');
    R(g, px, py - 24, 16, 6, '#4a515c');
    R(g, px, py - 24, 16, 1, '#5a626e');
    R(g, px, py - 18, 16, 32, '#363c46');
    R(g, px, py - 18, 1, 32, '#424955');
    R(g, px + 15, py - 18, 1, 32, '#262a31');
    R(g, px + 3, py - 16, 10, 5, C.midnight);
    R(g, px + 4, py - 14, 2, 2, C.breeze);
    R(g, px + 7, py - 15, 5, 1, C.screenInk);
    R(g, px + 7, py - 13, 4, 1, C.screenInk);
    for (let i = 0; i < 10; i++) R(g, px + 2, py - 9 + i * 2, 12, 1, '#272c34');
    R(g, px + 12, py - 16, 1, 1, C.ok);
    // cold air drifting into the aisle
    for (let k = 0; k < 4; k++) {
      const ph = (t * 0.55 + k * 0.27 + e.seed * 0.1) % 1;
      const a = 0.4 * Math.sin(ph * Math.PI);
      g.fillStyle = 'rgba(160,195,236,' + a.toFixed(3) + ')';
      g.fillRect(Math.round(px - 2 - ph * 22), py - 6 + k * 4, 3, 1);
    }
  }

  function drawPlant(g, e) {
    const px = e.px, py = e.py;
    const L1 = '#2c5f45', L2 = '#3c8059', L3 = '#58a578';
    R(g, px + 3, py + 13, 11, 2, 'rgba(0,0,0,0.3)');
    R(g, px + 7, py - 10, 2, 13, L1);
    R(g, px + 2, py - 6, 5, 3, L2); R(g, px + 9, py - 8, 5, 3, L2);
    R(g, px + 3, py - 1, 4, 3, L1); R(g, px + 10, py - 2, 4, 3, L1);
    R(g, px + 5, py - 12, 3, 3, L2); R(g, px + 8, py - 13, 3, 3, L3);
    R(g, px + 6, py - 4, 4, 3, L2);
    R(g, px + 3, py - 6, 2, 1, L3); R(g, px + 11, py - 8, 2, 1, L3);
    R(g, px + 4, py + 3, 8, 10, '#2d323b');
    R(g, px + 4, py + 3, 8, 1, '#3d434d');
    R(g, px + 5, py + 4, 6, 1, '#1a1d22');
    R(g, px + 11, py + 4, 1, 9, '#24282f');
  }

  const topCols = (c, base) => (c ? [c, shade(c, 0.16), shade(c, -0.3)] : base);
  // Tables keep their footprint (tw × th); variants change the material. The reception counter has a
  // tall front panel on the side it faces (rot 0 south, 1 north, 2 east, 3 west).
  const TABLE_LOOK = {
    '': { top: ['#323842', '#434a56', '#22262d'], leg: '#15181d' },
    wood: { top: ['#6b5038', '#8a6a4a', '#4a3626'], leg: '#3b2c22' },
    glass: { top: ['rgba(160,195,236,0.28)', 'rgba(220,235,255,0.5)', 'rgba(160,195,236,0.18)'], leg: '#9aa3b0' },
    bench: { top: ['#4a515c', '#5d6573', '#2f343c'], leg: '#22262d' },
    lab: { top: ['#d9dde3', '#eef0f3', '#9aa3b0'], leg: '#7d8590' },
    standing: { top: ['#e9e9e6', '#ffffff', '#b8bec7'], leg: '#2a2f38' },
    meeting: { top: ['#4a3626', '#6b5038', '#2e2118'], leg: '#1d1610' },
    small: { top: ['#3b2c22', '#5a4434', '#261c15'], leg: '#1d1610' },
    reception: { top: ['#e9e9e6', '#ffffff', '#b8bec7'], leg: '#2a2f38' },
  };
  function drawTable(g, e, t) {
    const px = e.px, py = e.py, w = e.tw * T, h = e.th * T, v = e.variant || '', rot = e.rot | 0;
    const L = TABLE_LOOK[v] || TABLE_LOOK[''];
    const top = h - T + 9;
    R(g, px + 1, py + h - 2, w - 2, 2, 'rgba(0,0,0,0.3)');
    if (v === 'standing') {
      // T legs with a column in the middle of each short side
      R(g, px + 3, py + h - 10, 2, 8, L.leg); R(g, px + w - 5, py + h - 10, 2, 8, L.leg);
      R(g, px + 1, py + h - 3, 6, 1, L.leg); R(g, px + w - 7, py + h - 3, 6, 1, L.leg);
    } else if (v !== 'reception') {
      R(g, px + 2, py + h - 10, 2, 8, L.leg);
      R(g, px + w - 4, py + h - 10, 2, 8, L.leg);
      if (v === 'bench' || v === 'lab') { R(g, px + 2, py + h - 6, w - 4, 2, shade(L.leg, 0.15)); R(g, px + 4, py + h - 7, Math.min(10, w - 8), 1, '#5a3a25'); }
    }
    const [tc, tl, td] = topCols(e.color, L.top);
    R(g, px, py - 4, w, top, tc);
    R(g, px, py - 4, w, 1, tl);
    if (v !== 'glass') R(g, px, py - 4, 1, top, v ? shade(tc, 0.08) : e.color ? shade(e.color, 0.08) : '#3a414c');
    R(g, px, py - 4 + top, w, 2, td);
    if (v === 'glass') { R(g, px + 2, py - 3, Math.min(8, w - 4), 1, 'rgba(255,255,255,0.4)'); }
    else if (v === 'lab' || v === 'bench') { R(g, px + 2, py - 2, w - 4, top - 4, v === 'lab' ? '#3a6ea5' : '#2f6a4a'); R(g, px + 2, py - 2, w - 4, 1, v === 'lab' ? '#5a8ec5' : '#3f8a60'); if (v === 'bench') { R(g, px + w - 6, py - 7, 4, 4, '#5d6573'); R(g, px + w - 5, py - 8, 2, 1, '#8a919c'); } }
    else if (v === 'meeting') { const cx = px + Math.floor(w / 2), cy = py - 4 + Math.floor(top / 2); R(g, cx - 3, cy - 1, 6, 3, '#1d1610'); R(g, cx - 2, cy, 1, 1, C.ok); R(g, cx + 1, cy, 1, 1, '#3a414c'); }
    else if (v === 'standing') { R(g, px + w - 6, py - 4 + top - 1, 4, 1, '#2a2f38'); R(g, px + w - 5, py - 4 + top - 1, 1, 1, C.breeze); }
    else if (v === 'small') { R(g, px + 1, py - 4 + top, w - 2, 1, shade(tc, -0.4)); }
    if (v === 'reception') {
      // the tall front panel on the facing side, with an accent stripe
      const acc = e.accent || '#7ee0a1', pc = '#2a2f38', pl = '#3a414c';
      if (rot === 0) { R(g, px, py + h - 14, w, 13, pc); R(g, px, py + h - 14, w, 1, pl); R(g, px, py + h - 8, w, 1, acc); R(g, px - 1, py + h - 16, w + 2, 2, tl); }
      else if (rot === 1) { R(g, px, py - 9, w, 6, pc); R(g, px, py - 9, w, 1, pl); R(g, px - 1, py - 11, w + 2, 2, tl); R(g, px + 2, py + h - 10, w - 4, 6, '#20242c'); R(g, px + 3, py + h - 9, 4, 3, '#14171c'); }
      else { const fx = rot === 2 ? px + w - 4 : px; R(g, fx, py - 8, 4, h + 6, pc); R(g, fx, py - 8, 4, 1, pl); R(g, rot === 2 ? fx + 3 : fx, py - 6, 1, h + 3, acc); R(g, px, py + h - 3, w, 2, '#121418'); }
    }
  }

  function pool(g, x, y, r, col) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, col);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  DL.pool = pool;

  function floorTile(g, px, py, perf) {
    R(g, px, py, 16, 16, '#10151c');
    R(g, px + 1, py + 1, 15, 15, perf ? '#17202a' : '#151a22');
    R(g, px + 1, py + 1, 15, 1, perf ? '#1c2633' : '#1a202a');
    if (perf) {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) R(g, px + 3 + i * 3, py + 3 + j * 3, 1, 1, '#0c1118');
    } else {
      for (const [a, b] of [[2, 2], [13, 2], [2, 13], [13, 13]]) R(g, px + a, py + b, 1, 1, '#1f2632');
    }
  }

  function carpet(g, px, py, x, y) {
    R(g, px, py, 16, 16, '#101219');
    R(g, px, py + 15, 16, 1, '#0d0f15');
    for (let i = 0; i < 7; i++) {
      const h1 = hash(x * 131 + y * 71 + i * 17), h2 = hash(x * 37 + y * 113 + i * 29);
      R(g, px + Math.floor(h1 * 16), py + Math.floor(h2 * 15), 1, 1, '#151824');
    }
  }

  DL.floorTile = floorTile;
  DL.carpet = carpet;

  // Qual desenho usar para cada tipo de objeto.
  DL.drawItem = function (g, e, t) {
    switch (e.kind) {
      case 'rack': drawUnitRack(g, e, t); break;
      case 'crac': drawCrac(g, e, t); break;
      case 'plant': drawPlant(g, e); break;
      case 'table': drawTable(g, e, t); break;
      // (Venti) em cima de uma mesa a unidade sobe 11 px, para ficar apoiada no tampo
      case 'unit-server': case 'unit-switch': case 'unit-patch': drawUnitThumb(g, e.host ? Object.assign(Object.create(e), { py: e.py - 11 }) : e, t); break;
    }
  };

  // Ponto onde o jogador fica para interagir com o objeto (na frente dele).
  DL.itemGeom = function (e) {
    e.ix = e.px + e.tw * 8;
    e.iy = e.py + e.th * T + 7;
  };
})();
