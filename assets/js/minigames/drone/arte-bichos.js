/* Trivento Experience — DRONE DE PRECISÃO · os BICHOS do campo vistos de cima (DL.Drone.Bichos), fofos e cômicos (moodboard D4).
   Mesmo pincel (Vet.Tinta), contorno colorido, olhos com 1 px de brilho. Ninguém se machuca: no máximo susto e correria.
   Cada bicho tem os 4 níveis do sistema de reação: 0 tranquilo · 1 desconfiado · 2 assustado (olhos arregalados) · 3 pânico.

     Bichos.vaca(nivel, f)          canvas 40 × 32, de frente para a direita (espelhe para a esquerda).
                                    0 pastando (cabeça baixa, rabo balança) · 1 olha para cima (a cara aparece) ·
                                    2 olhos arregalados, orelhas em pé · 3 correndo (pernas para fora, língua de fora)
     Bichos.ave(nivel, f, dir)      canvas 20 × 20, dir 0..7 (0 = direita, sentido horário). f 0/1 = asas em cima/embaixo.
                                    2 penas arrepiadas · 3 bate as asas de qualquer jeito, pena solta
     Bichos.abelha(nivel, f)        canvas 11 × 11 (as asas batem em 2 quadros); 2 e 3 ficam alaranjadas de raiva
     Bichos.colmeia()               a caixa de abelha da fase 1 (Agro.Lavoura.obstaculo('colmeia'), já aprovada)
     Bichos.pena(f)                 uma pena caindo (4 quadros) */
(function () {
  'use strict';
  const DL = window.DL, Dr = (DL.Drone = DL.Drone || {}), Tinta = DL.Vet.Tinta, F = Tinta.F;
  const GUARDA = new Map();
  function guarda(k, fazer) { let c = GUARDA.get(k); if (!c) { c = fazer(); if (GUARDA.size > 200) GUARDA.delete(GUARDA.keys().next().value); GUARDA.set(k, c); } return c; }

  const P = {
    branco: ['#9c958c', '#d8d2c8', '#f4efe6', '#ffffff'], malha: ['#3a2418', '#5a3a2a', '#7a5038', '#9a6a4c'], vacaL: '#2e1c12',
    focinho: ['#b8606a', '#e08a90', '#f4b0b4', '#ffd8da'], chifre: ['#a89a78', '#d8ccaa', '#f2ead0', '#ffffff'],
    ave: ['#4a3020', '#7a5432', '#a8784a', '#d8aa76'], asa: ['#3a281c', '#5e4230', '#86603e', '#b08a5e'], aveL: '#24160e', peito: '#f0a040',
    abelha: ['#a8700c', '#e8b020', '#ffd84a', '#fff4a8'], abelhaB: ['#b8540c', '#f07a20', '#ffa848', '#ffe0b0'], listra: '#2a1a12',
    asaAb: 'rgba(230,246,255,0.85)', olho: '#1b1422', brilho: '#ffffff',
  };

  /* ================================================================ a VACA */
  function vaca(nivel, f) {
    nivel = Math.max(0, Math.min(3, nivel | 0)); f = (f | 0) % 4;
    return guarda('v|' + nivel + f, () => {
      const T = new Tinta(40, 32), cara = nivel >= 1, corre = nivel === 3;
      T.em(19, 16, 0, 1, 1, () => {
        // as pernas (só aparecem correndo: para fora, alternando)
        if (corre) for (const [x, s] of [[-6, -1], [-6, 1], [5, -1], [5, 1]]) { const q = ((f + (x > 0 ? 1 : 0) + (s > 0 ? 1 : 0)) & 1) ? 2.5 : -2.5; T.forma(F.tubo(x, s * 4, x + q, s * 8.5, 1.3, 1.1), [x - 5, -11, x + 5, 11], P.branco, { R: 1.2 }); T.el(x + q, s * 8.8, 1.3, 1, P.malha, { R: 1 }); }
        // o rabo com o tufo, balançando
        const rb = [[-1.5, 0], [0, 2], [2, -1], [0, -2]][f] || [0, 0];
        T.traco([[-9.5, 0], [-12.5, rb[1] * 0.6 + rb[0] * 0.3], [-14, rb[1]]], 1, P.malha[1]);
        T.el(-14.5, rb[1], 1.3, 1.3, P.malha, { R: 1.3 });
        // o corpo branco com as malhas
        T.forma(F.une(2, F.el(-1, 0, 10, 6.6), F.el(4, 0, 6, 6)), [-12, -8, 11, 8], P.branco, { R: 6, id: 1 });
        for (const [x, y, rx, ry] of [[-5, -3, 3.6, 2.6], [1, 3.6, 3, 2.2], [5.5, -2.5, 2, 1.8], [-8, 2.6, 2, 1.6]]) T.forma(F.el(x, y, rx, ry), [x - rx - 1, y - ry - 1, x + rx + 1, y + ry + 1], P.malha, { R: 3, so: 1 });
        // a cabeça: baixa (pastando: só o alto da cabeça) ou erguida olhando para cima (a cara aparece)
        const hx = cara ? 12.5 : 13.5, hr = cara ? 4.4 : 3.6;
        // as orelhas (em pé quando assusta) e os chifrinhos
        const ore = nivel >= 2 ? 1.6 : 0;
        for (const s of [-1, 1]) { T.el(hx - 1.2 - ore * 0.5, s * (hr + 0.8 + ore), 1.8, 1.1, P.malha, { R: 1.2, giro: s * (0.5 + ore * 0.3) }); T.el(hx - 1.6, s * (hr - 1), 0.9, 0.9, P.chifre, { R: 1 }); }
        T.forma(F.el(hx, 0, hr, hr * 0.86), [hx - hr - 1, -hr - 1, hx + hr + 1, hr + 1], P.branco, { R: 4, id: 2 });
        T.forma(F.el(hx - 1.4, -1.6, 2, 1.6), [hx - 4, -4, hx + 1, 1], P.malha, { R: 2, so: 2 });
        if (cara) T.el(hx + 2.4, 0, 1.9, 2.8, P.focinho, { R: 2 });
        if (corre) T.el(hx + 4.4, 1.2, 1.1, 0.8, ['#c04050', '#e8707a', '#ffa0a8', '#ffd0d4'], { R: 1 });
      });
      T.contorno(P.vacaL);
      // os olhos (pixels exatos, depois do contorno)
      if (nivel >= 1) {
        const hx = 19 + 12.5, ys = [16 - 2, 16 + 2];
        if (nivel === 1) ys.forEach((y) => { T.ponto(hx, y, P.olho); T.ponto(hx + 1, y, P.olho); T.ponto(hx, y - 1, P.brilho); });
        else ys.forEach((y, i) => { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 0; a++) T.ponto(hx + a, y + b + (i ? 0 : -1) * 0, P.brilho); T.ponto(hx, y, P.olho); T.ponto(hx - 2, y, P.vacaL); T.ponto(hx + 1, y, P.vacaL); });
        // as narinas
        T.ponto(hx + 3, 15, '#8a3a44'); T.ponto(hx + 3, 17, '#8a3a44');
      }
      return T.canvas();
    });
  }

  /* ================================================================ o PASSARINHO (sabiá, de cima) */
  function ave(nivel, f, dir) {
    nivel = Math.max(0, Math.min(3, nivel | 0)); f = (f | 0) & 1; dir = (dir | 0) & 7;
    return guarda('a|' + nivel + f + dir, () => {
      const T = new Tinta(20, 20), arrepia = nivel >= 2, doido = nivel === 3;
      T.em(10, 10, (dir * Math.PI) / 4, 1, 1, () => {
        // as asas: em cima (abertas, retas) ou embaixo (dobradas para trás); em pânico, uma de cada jeito
        for (const s of [-1, 1]) {
          const cima = doido ? (s > 0 ? f : 1 - f) : f;
          const pts = cima ? [[0, s * 1.2], [-0.5, s * 4], [-2, s * 7.4]] : [[0, s * 1.2], [-2.5, s * 3.6], [-5.5, s * 5]];
          T.forma(F.fio(pts, 1.7, 0.6), [-8, -9, 3, 9], P.asa, { R: 1.5 });
        }
        // a cauda em leque (abre quando arrepia)
        T.forma(F.une(0.8, F.tubo(-3, 0, -6.6, arrepia ? -1.8 : -0.9, 1, 0.9), F.tubo(-3, 0, -6.6, arrepia ? 1.8 : 0.9, 1, 0.9)), [-8, -3, -2, 3], P.ave, { R: 1 });
        T.el(-0.5, 0, 3.4, arrepia ? 2.2 : 1.8, P.ave, { R: 2 });
        T.el(2.8, 0, 1.8, 1.7, P.ave, { R: 1.8 });
      });
      T.contorno(P.aveL);
      // o bico e os olhos depois do contorno (no sentido do voo)
      const c = Math.cos((dir * Math.PI) / 4), s = Math.sin((dir * Math.PI) / 4);
      const ponto = (fx, fy, cor) => T.ponto(10 + fx * c - fy * s, 10 + fx * s + fy * c, cor);
      ponto(4.9, 0, P.peito);
      if (arrepia) { ponto(3.2, -1.4, P.brilho); ponto(3.2, 1.4, P.brilho); ponto(3.5, -1.4, P.olho); ponto(3.5, 1.4, P.olho); }
      else { ponto(3.3, -1.2, P.olho); ponto(3.3, 1.2, P.olho); }
      return T.canvas();
    });
  }

  /* ================================================================ a ABELHA (miúda: vista de longe) */
  function abelha(nivel, f) {
    nivel = Math.max(0, Math.min(3, nivel | 0)); f = (f | 0) & 1;
    return guarda('b|' + nivel + f, () => {
      const T = new Tinta(11, 11), brava = nivel >= 2;
      T.em(5.5, 5.5, 0, 1, 1, () => {
        T.forma(F.el(0.3, 0, 2.7, 1.9), [-3, -3, 4, 3], brava ? P.abelhaB : P.abelha, { R: 2, id: 1 });
        T.el(-2.6, 0, 1.3, 1.3, [P.listra, P.listra, '#4a3424', '#5a4434'], { R: 1 });
      });
      T.contorno(P.listra);
      // as listras e as asas (pixels exatos), os olhinhos
      for (const x of [5, 7]) for (let y = 4; y <= 6; y++) if (T.px[y * 11 + x]) T.ponto(x, y, P.listra);
      const asa = f ? [[4, 2], [5, 2], [6, 2], [5, 1], [4, 8], [5, 8], [6, 8], [5, 9]] : [[4, 3], [5, 2], [6, 3], [4, 7], [5, 8], [6, 7]];
      asa.forEach(([x, y]) => T.ponto(x, y, '#e6f6ff'));
      T.ponto(2, 4, brava ? '#ff3b4a' : P.brilho); T.ponto(2, 6, brava ? '#ff3b4a' : P.brilho);
      return T.canvas();
    });
  }

  /* ================================================================ a PENA (cai rodando) */
  function pena(f) {
    f = (f | 0) & 3;
    return guarda('p|' + f, () => {
      const T = new Tinta(9, 9);
      T.em(4.5, 4.5, f * 0.8, 1, 1, () => { T.forma(F.el(0, 0, 3.2, 1.2), [-4, -2, 4, 2], P.asa, { R: 1.2 }); });
      T.contorno(P.aveL);
      return T.canvas();
    });
  }

  const colmeia = () => DL.Agro.Lavoura.obstaculo('colmeia');
  Dr.Bichos = { vaca, ave, abelha, pena, colmeia, PALETA: P, solta: () => GUARDA.clear() };
})();
