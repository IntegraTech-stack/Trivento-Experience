/* Trivento Experience — BIOMEDICINA · AS CUTSCENES (rodada 3, no sistema de linha do tempo cine.js)

   Cada cutscene tem 2 partes: (A) o ACIDENTE no mundo e (B) o CORTE "POR DENTRO DA PELE".
     • cobra      floresta → a jararaca chega → levanta a cabeça → BOTE (SLOW) no tornozelo → corte: presas,
                  veneno, vaso → 1 MIN (incha e avermelha) → pescador caído "Socorro!" → a CABEÇA TRIANGULAR
     • abelha     campo de flores → a abelha voa em curvas → pousa → ferroa (SLOW) → corte: ferrão com farpas,
                  estojo de veneno bombeando → 1 MIN
     • roxo       a viga desce (setas, SLOW) → impacto → corte: pressão, capilares estouram → a mancha muda de
                  cor (1 DIA, 3 DIAS, 7 DIAS)
     • ambulância resgate com a maca → viagem pela cidade ao entardecer → HOSPITAL 5 DE OUTUBRO → a maca entra
   As PESSOAS são o rig (rig.js): perna, braço e cabeça presos por articulações (o bug da perna solta acabou).
   Tempos, falas, selos e rótulos: dados-cenas.js. Arte: cenas-arte.js. Depuração: tecla D ou ?biodebug=1. */
(function () {
  'use strict';
  const DL = window.DL, Bio = DL.Bio, Px = Bio.Px, Rig = Bio.Rig, Cine = Bio.Cine, A = Bio.CArte, E = Bio.Emergencia;
  const D = () => DL.BioDados.cenas;
  const R = A.R, hash = A.hash, K = '#141018';
  const kf = Cine.kf, cl = Bio.clamp;

  // os visuais do rig (as roupas das cutscenes)
  const LOOK = {
    get pescador() { return Object.assign({}, Px.LOOKS.pescador, { calca: 'arregacada', pes: 'chinelo' }); },
    get paramedico() { return Object.assign({}, Px.LOOKS.paramedico, { manga: 'longa' }); },
    get paramedica() { return Object.assign({}, Px.LOOKS.paramedica, { manga: 'longa' }); },
  };
  function lookPaciente(cen, extra) { return Object.assign({}, Px.LOOKS.paciente, (cen.sala && cen.sala.paciente) || {}, Bio.Jogo.variacao || {}, extra || {}); }
  Bio.Cenas = { LOOK, lookPaciente };

  // monta a definição do filme a partir dos dados (tempos) e dos desenhos de cada plano
  function monta(id, titulo, desenhos, extra) {
    const d = D()[id];
    const planos = Object.keys(d.planos).map((k) => ({ id: k, de: d.planos[k][0], ate: d.planos[k][1], entra: (d.entra || {})[k], desenha: desenhos[k] }));
    return Object.assign({ id, titulo, dur: d.dur, planos, lento: d.lento || [], selos: d.selos || [], falas: d.falas || [] }, extra || {});
  }
  // as batidas do coração depois do susto
  function batidas(de, ate, passo) { const L = []; for (let t = de; t < ate; t += passo) L.push({ em: t, faz: () => Bio.som('batida') }); return L; }
  const impacto = (f) => () => { Bio.som('bote'); Bio.tremer(f || 0.35); Bio.hitstop(6); Bio.flash('#ffffff', 0.12); };

  // a perna em close: o rig grande com o quadril ACIMA da tela (a perna desce da borda, sempre ligada ao corpo)
  function tamClose(SH, gy, folga) { return Math.max(2, Math.ceil((gy + SH * (folga == null ? 0.12 : folga)) / Rig.alturaQuadril(1, true))); }
  // um ponto na superfície da canela (u = 0 joelho … 1 tornozelo), do lado para onde o boneco olha
  function pontoCanela(J, lado, u, fora) {
    const joe = J['joelho' + lado], tor = J['tornozelo' + lado], r = Rig.M.rCanela * J.tam * (fora == null ? 0.9 : fora);
    const x = joe[0] + (tor[0] - joe[0]) * u, y = joe[1] + (tor[1] - joe[1]) * u;
    const a = J['angPerna' + lado][1] * Math.PI / 180;
    return [x + Math.cos(a) * r * J.dir, y - Math.sin(a) * r];
  }
  // as duas marcas da picada (e a gotinha amarela de veneno) num ponto
  function marcas(g, x, y, s, gota) {
    const d = Math.max(2, Math.round(2.6 * s)), e = Math.max(1, Math.round(s * 0.8));
    for (const dy of [-d, d]) { R(g, x - e, y + dy - e, e * 2 + 1, e * 2 + 1, '#7a1f2e'); R(g, x - e + 1, y + dy - e + 1, Math.max(1, e * 2 - 1), Math.max(1, e * 2 - 1), '#3a0a12'); }
    if (gota) { R(g, x - e - 1, y + d + e + 1, e + 1, e + 2, '#f6c443'); R(g, x - e - 1, y + d + e + 1, 1, 1, '#fff0a6'); }
  }
  // o inchaço vermelho na canela/tornozelo (uma cápsula por cima, com o mesmo contorno do rig)
  function inchaco(g, J, lado, k, pele) {
    if (k <= 0) return;
    const joe = J['joelho' + lado], tor = J['tornozelo' + lado], a = [joe[0] + (tor[0] - joe[0]) * 0.55, joe[1] + (tor[1] - joe[1]) * 0.55];
    const r = Rig.M.rCanela * J.tam * (1 + 0.28 * k), t3 = Rig.tons(Rig.mix(pele, '#e0606a', 0.35 * k));
    Rig.capsula(g, a, tor, r + 1, null, K);
    Rig.capsula(g, a, tor, r, (u, n) => Rig.tom(t3, n));
  }
  // o fundo da floresta (céu da mata, 3 camadas com paralaxe, raios de luz)
  function fundoMata(g, SW, SH, gy, cam, t) {
    A.ceu(g, SW, gy, A.CEUS.mata);
    const h0 = Math.round(gy * 0.95), h1 = Math.round(gy * 0.9), h2 = Math.round(gy * 0.55);
    A.faixa(g, A.floresta(0, h0), cam * 0.15, gy - h0, SW);
    A.faixa(g, A.floresta(1, h1), cam * 0.35, gy - h1 + 2, SW);
    A.raios(g, SW, gy, t);
    A.faixa(g, A.floresta(2, h2), cam * 0.6, gy - h2 + 4, SW);
  }
  // a cabeça padrão da cobra enrolada (para o bote partir dela)
  function cabecaCobra(x, y, s, dir, ergue) {
    const th = Math.PI * 2 * 1.7 + 0.6, rx = 7 * s, ry = rx * 0.34, P0 = [x + dir * Math.cos(th) * rx, y - 5 * s + Math.sin(th) * ry];
    return [P0[0] + dir * (8 + 6 * ergue) * s, P0[1] - (3 + 14 * ergue) * s];
  }

  /* ================================================================ COBRA */
  const POSE_PULO = () => { const p = Rig.pose('assustado', 0); p.pT = [-6, 2, 0]; p.pF = [34, 64, -8]; p.dy = -0.5; return p; };
  function cobra(cen, fim) {
    const d = D().cobra, ro = d.rotulos, B = d.bote;
    // A) PLANO GERAL: o rio ao pôr do sol, o pescador (rig) com a vara presa na mão
    function geral(c) {
      const { SW, SH, t, tl } = c, hor = Math.round(SH * (c.emPe ? 0.4 : 0.44)), cam = tl * 7;
      const rioH = Math.round(SH * 0.3), mY = hor + 8 + rioH;
      c.em('fundo', (g) => {
        A.ceu(g, SW, hor, A.CEUS.tarde); A.sol(g, Math.round(SW * 0.72 - cam * 0.05), hor - 6, 7);
        A.faixa(g, A.morros(200, 30), cam * 0.1, hor - 30, SW);
        A.faixa(g, A.silhueta('#2b2440', 1, 36), cam * 0.25, hor - 34, SW);
        A.faixa(g, A.silhueta('#1d1a2e', 7, 28), cam * 0.45, hor - 26, SW);
        for (let i = 0; i < 4; i++) Px.draw(g, 'passaro', ((t * 14 + i * 22) % (SW + 30)) - 15, Math.round(hor * 0.35 + i * 5 + Math.sin(t * 2 + i) * 2), { t: t + i * 0.2 });
      });
      c.em('meio', (g) => { A.rio(g, SW, hor + 8, rioH, t, cam); A.margem(g, SW, mY, SH - mY, t, cam); });
      const px = Math.round(SW * (c.emPe ? 0.36 : 0.3) - cam * 0.2);
      c.em('personagens', (g) => {
        Px.sombra(g, px, mY + 1, 14);
        const J = Rig.desenha(g, LOOK.pescador, px, mY + 1, Rig.pose('pesca', t), { dir: 1, tam: 1, t });
        A.vara(g, J.maoF, Math.round(J.maoF[0] + SW * (c.emPe ? 0.34 : 0.26)), hor + 14 + Math.round(Math.sin(t * 2.2)), t, 1, 1);
      });
    }
    // A) NO CHÃO (planos 'chao' e 'bote', a mesma câmera): a perna do pescador desce da borda de cima
    function chao(c) {
      const { SW, SH, t, g: _g } = c, emPe = c.emPe;
      const gy = Math.round(SH * 0.84), lx = Math.round(SW * (emPe ? 0.76 : 0.72)), tam = Math.min(tamClose(SH, gy), Math.max(2, Math.floor(SW / 26)));
      const o = { dir: -1, tam, t, real: true };
      const reage = cl((t - B - 0.05) / 0.3, 0, 1) * (1 - cl((t - B - 0.7) / 0.5, 0, 0.6));
      const pose = Rig.mistura(Rig.pose('parado', t), POSE_PULO(), reage);
      const J0 = Rig.juntas(Rig.pose('parado', B), lx, gy, o), J = Rig.juntas(pose, lx, gy, o);
      const alvo0 = pontoCanela(J0, 'F', 0.86, 1.0), mordida = pontoCanela(J, 'F', 0.86, 1.0);
      // a cobra: entra (esticada), enrola, levanta a cabeça, abre a boca, BOTE, recua
      const s = Math.max(1, tam / 2.6), dir = 1;
      const sx = Math.round(alvo0[0] - 34 * s), sy = gy - Math.round(2 * s);
      const x = t < 4.6 ? kf([[2.6, -60 * s - SW * 0.1], [4.6, sx, 'sai']], t) : t > B + 0.4 ? sx - (t - B - 0.4) * 10 * s : sx;
      const en = cl((t - 4.4) / 0.8, 0, 1), ergue = kf([[5.4, 0], [6.0, 1], [B + 0.2, 1], [B + 0.8, 0.55]], t);
      const boca = kf([[6.0, 0], [6.3, 1], [B + 0.25, 1], [B + 0.6, 0]], t);
      const rep = cabecaCobra(x, sy, s, dir, ergue);
      const lunge = kf([[6.3, 0], [B, 1, 'entra'], [B + 0.2, 1], [B + 0.7, 0]], t);
      const cab = [rep[0] + (alvo0[0] - rep[0]) * lunge, rep[1] + (alvo0[1] - rep[1]) * lunge];
      c.em('fundo', (g) => fundoMata(g, SW, SH, gy, t * 2, t));
      c.em('meio', (g) => A.chao(g, SW, gy, SH - gy, t * 2, t));
      c.em('personagens', (g) => {
        // a sombra do pé no chão
        g.fillStyle = 'rgba(20,16,24,0.3)'; g.fillRect(Math.round(J.peF[0] - 4), gy - 1, Math.round(J.calcanharF[0] - J.peF[0] + 12), 3);
        Rig.desenha(g, LOOK.pescador, lx, gy, pose, o);
        if (t > B) { inchaco(g, J, 'F', cl((t - B - 0.3) / 1.5, 0, 0.5), LOOK.pescador.skin); marcas(g, mordida[0] + Math.round(1.5 * s), mordida[1], s, t > B + 0.4); }
        if (t > 2.6) A.cobra(g, x, sy, { s, dir, t, enrola: en, ergue, boca, alvo: t >= 5.4 ? cab : null, lingua: t > 5.2 && t < 6.1 });
      });
      c.em('frente', (g) => {
        for (let xx = 2; xx < SW; xx += 7) { const k = hash(xx * 1.3 + 9), hh = Math.round(4 + k * 9), b = Math.round(Math.sin(t * 3 + xx * 0.25) * 1.5); if (k < 0.45) continue; R(g, xx + b, gy + 4 - hh, 1, hh, '#3f6b33'); R(g, xx + 1 + b, gy + 6 - hh, 1, hh - 2, '#5f9f45'); }
        A.particulas(g, SW, gy, t, 14);
      });
    }
    // B) POR DENTRO DA PELE: as 2 presas descem (SLOW), o veneno desce pelas presas e entra no vaso; 1 MIN
    function pele(c) {
      const { SW, SH, t, tl } = c, s = Math.max(1, SH / 80);
      const L0 = A.camadasPele(SW, SH, 0.34);
      const cx = Math.round(SW * 0.5), tip = L0.ep + Math.round((L0.de - L0.ep) * 0.42), gum0 = tip - Math.round(30 * s);
      const sai = c.k(2.6, 3.0), entra = c.k(0, 1.0, 'entra');
      const gum = Math.round(-14 * s + (gum0 + 14 * s) * entra - sai * (gum0 + 40 * s));
      const um = c.k(2.6, 3.6); // "1 MIN": incha e avermelha
      const col = (x) => -um * 6 * s * Math.exp(-(((x - cx) / (SW * 0.22)) ** 2));
      let L;
      c.em('fundo', (g) => { L = A.pele(g, SW, SH, { topo: 0.34, t, coluna: um > 0 ? col : null, rubor: { x: cx, r: SW * 0.32, k: um * 0.8 } }); });
      const vy = Math.round((L0.va[0] + L0.va[1]) / 2);
      c.em('personagens', (g) => { if (gum > -40 * s) A.presas(g, cx, gum, s, cl((tl - 0.9) / 0.5, 0, 1)); });
      // as gotas de veneno: descem das pontas até o vaso e seguem com o sangue; no 1 MIN se espalham
      c.em('efeitos', (g) => {
        for (let i = 0; i < 26; i++) {
          const lado = i % 2 ? 1 : -1, tx = cx + lado * Math.round(13 * s), t0 = 1.3 + i * 0.07, age = tl - t0;
          if (age < 0) continue;
          let x, y;
          if (age < 0.8) { x = tx + Math.sin(age * 9 + i) * 1.5; y = tip + (vy - tip) * (age / 0.8); }
          else { x = tx + (age - 0.8) * 26 * s * (hash(i) + 0.4); y = vy + Math.sin(age * 5 + i) * 2; }
          if (um > 0) { const a = hash(i * 3) * Math.PI * 2, d = um * (10 + hash(i * 7) * 30) * s; x += Math.cos(a) * d; y += Math.sin(a) * d * 0.5; }
          if (x > SW + 4) continue;
          R(g, x - 1, y - 1, 3, 3, '#7c3f1c'); R(g, x, y - 1, 1, 3, '#f6c443'); R(g, x - 1, y, 3, 1, '#f6c443'); R(g, x, y, 1, 1, '#fff0a6');
        }
      });
      c.rotulo(ro.presas, cx - 13 * s, Math.min(tip, gum + 28 * s), -1, 0.6);
      c.rotulo(ro.veneno, cx + 13 * s + 2, Math.round((tip + vy) / 2), 1, 1.5);
      c.rotulo(ro.vaso, SW * 0.82, vy, 1, 2.0, { dy: 14 });
    }
    // depois de 1 MIN, por fora: o tornozelo inchado e vermelho, as duas marcas
    function tornozelo(c) {
      const { SW, SH, t } = c, gy = Math.round(SH * 1.02), lx = Math.round(SW * (c.emPe ? 0.62 : 0.56)), tam = tamClose(SH, gy, 0.3);
      const pose = Rig.pose('parado', t), o = { dir: -1, tam, t, real: true }, J = Rig.juntas(pose, lx, gy, o), m = pontoCanela(J, 'F', 0.86, 1.0);
      c.em('fundo', (g) => fundoMata(g, SW, SH, Math.round(SH * 0.86), 20, t));
      c.em('meio', (g) => A.chao(g, SW, Math.round(SH * 0.86), SH, 30, t));
      c.em('personagens', (g) => { Rig.desenha(g, LOOK.pescador, lx, gy, pose, o); inchaco(g, J, 'F', 0.6 + 0.4 * c.k(0, 1.2), LOOK.pescador.skin); marcas(g, m[0] + 2, m[1], tam / 2.6, true); });
      c.em('efeitos', (g) => { const bate = Math.max(0, Math.sin(t * Math.PI * 2 / 0.6)) ** 6; g.globalAlpha = 0.2 + 0.4 * bate; for (let i = 0; i < 5; i++) { R(g, 0, i, SW, 1, '#5e0d12'); R(g, 0, SH - 1 - i, SW, 1, '#5e0d12'); R(g, i, 0, 1, SH, '#5e0d12'); R(g, SW - 1 - i, 0, 1, SH, '#5e0d12'); g.globalAlpha *= 0.7; } g.globalAlpha = 1; });
    }
    // o pescador caído, sentado, segurando a perna: "Socorro!"; a cobra vai embora
    function caido(c) {
      const { SW, SH, t, tl } = c, gy = Math.round(SH * 0.8), tam = Math.max(1, Math.round(SH / 68)), px = Math.round(SW * (c.emPe ? 0.58 : 0.55));
      const pose = Rig.pose('caido', t), o = { dir: 1, tam, t }, J = Rig.juntas(pose, px, gy, o);
      c.em('fundo', (g) => fundoMata(g, SW, SH, gy, 40 + tl * 2, t));
      c.em('meio', (g) => A.chao(g, SW, gy, SH - gy, 60, t));
      c.em('personagens', (g) => {
        A.cobra(g, Math.round(SW * 0.18 - tl * 14 * tam), gy - 2, { s: tam * 0.55, dir: -1, t, enrola: 0 });
        Px.sombra(g, px + 10 * tam, gy, 30 * tam);
        Rig.desenha(g, LOOK.pescador, px, gy, pose, o);
        inchaco(g, J, 'F', 0.8, LOOK.pescador.skin);
      });
      c.balao(ro.socorro, J.cabeca[0] + 4 * tam, J.cabeca[1] - Rig.M.rCab * tam - 2, 0.3);
    }
    // a CABEÇA TRIANGULAR em destaque (vista de cima), com o triângulo piscando
    function cabeca(c) {
      const { SW, SH, t } = c, s = Math.max(2, Math.floor(Math.min(SH / 17, SW / 13))), cx = Math.round(SW / 2), cy = Math.round(SH * 0.48);
      c.em('fundo', (g) => { Px.dither(g, 0, 0, SW, SH, '#1d3a2c', '#24463a'); g.globalAlpha = 0.5; A.raios(g, SW, SH, t, '#a8d8a0'); g.globalAlpha = 1; });
      c.em('personagens', (g) => A.cabecaCima(g, cx, cy, s, 'jararaca', t));
      c.em('efeitos', (g) => {
        if (Math.floor(t * 4) % 2) { const T = (x, y) => [cx + x * s, cy + y * s]; const p = [T(-6.4, 4.4), T(6.4, 4.4), T(0, -7.4)]; for (let i = 0; i < 3; i++) A.linha(g, ...p[i], ...p[(i + 1) % 3], '#f6c443', Math.max(1, Math.round(s / 3))); }
      });
      c.rotulo(ro.cabeca, cx + 5 * s, cy - 2 * s, 1, 0.4);
    }
    const def = monta('cobra', cen.titulo, { geral, chao, bote: chao, pele, tornozelo, caido, cabeca }, {
      eventos: [{ em: B, faz: impacto(0.4) }].concat(batidas(B + 0.4, 12.6, 0.6)),
    });
    return Cine.filme(def, fim);
  }

  /* ================================================================ ABELHA */
  function abelha(cen, fim) {
    const d = D().abelha, ro = d.rotulos, P = d.pica;
    const look = () => lookPaciente(cen, { calca: 'bermuda', pes: 'sapato' });
    function fundoCampo(g, SW, SH, gy, cam, t) {
      A.ceu(g, SW, gy, A.CEUS.campo);
      for (let i = 0; i < 4; i++) A.nuvem(g, Math.round(((hash(i) * (SW + 80) + t * 3 - cam * 0.05) % (SW + 80)) - 40), Math.round(SH * 0.06 + i * SH * 0.06), 22 + Math.round(hash(i * 3) * 18));
      A.raios(g, SW, gy, t, '#ffffff');
      const hm = Math.round(gy * 0.45), hc = Math.round(gy * 0.3);
      A.faixa(g, A.montanhas(hm), cam * 0.1, gy - hm, SW);
      A.faixa(g, A.colinas(hc), cam * 0.3, gy - hc + 2, SW);
    }
    function campo(c) {
      const { SW, SH, t, tl } = c, gy = Math.round(SH * 0.72), cam = tl * 24, px = Math.round(SW * 0.42);
      c.em('fundo', (g) => fundoCampo(g, SW, SH, gy, cam, t));
      c.em('meio', (g) => { A.faixa(g, A.prado(SH - gy), cam, gy, SW); R(g, 0, gy + 3, SW, 4, '#c8a878'); R(g, 0, gy + 3, SW, 1, '#e3c890'); });
      c.em('personagens', (g) => {
        Px.sombra(g, px, gy + 6, 14);
        Rig.desenha(g, look(), px, gy + 6, Rig.pose('anda', t), { dir: 1, tam: 1, t });
        if (tl > 1.2) { const bx = Math.round(SW * 0.85 - (tl - 1.2) * 30 + Math.sin(t * 5) * 8), by = Math.round(SH * 0.3 + Math.sin(t * 7) * 6); A.abelha(g, bx, by, { s: 0.7, dir: -1, t }); }
      });
      c.em('frente', (g) => { for (let i = 0; i < 9; i++) A.flor(g, Math.round(((hash(i) * (SW + 40) - cam * 1.4) % (SW + 40) + SW + 40) % (SW + 40) - 20), SH - 1, 6 + Math.round(hash(i * 3) * 8), ['#f2f4f7', '#f6c443', '#e86a8a'][i % 3], t, i); A.particulas(g, SW, gy, t, 10, '#fff7c0'); });
    }
    // a perna em close (bermuda): a abelha voa em curvas, pousa na canela, ferroa e vai embora deixando o ferrão
    let ferraoPt = null;
    function perna(c, fimPlano) {
      const { SW, SH, t, tl } = c, gy = Math.round(SH * 1.04), lx = Math.round(SW * (c.emPe ? 0.74 : 0.74)), tam = tamClose(SH, gy, 0.2);
      const pose = Rig.pose('parado', t), o = { dir: -1, tam, t, real: true }, J = Rig.juntas(pose, lx, gy, o);
      const pt = pontoCanela(J, 'F', 0.36, 1.0), s = Math.max(1, tam / 3.4);
      const pouso = [pt[0] - 9.5 * s, pt[1] - 1.5 * s];
      const vx = kf([[0, -16 * s], [0.6, SW * 0.32], [1.1, SW * 0.16], [1.6, SW * 0.4], [2.0, pouso[0]], [3.0, pouso[0]], [3.8, -30 * s, 'entra']], tl);
      const vy = kf([[0, SH * 0.25], [0.6, SH * 0.12], [1.1, SH * 0.46], [1.6, SH * 0.28], [2.0, pouso[1]], [3.0, pouso[1]], [3.8, -20 * s, 'entra']], tl);
      const voa = tl < 2.0 || tl > 3.0, onda = voa ? Math.sin(t * 9) * 3 * s * (tl < 2 ? 1 - tl / 2 : 1) : 0;
      const fer = kf([[2.2, 0], [2.5, 1], [2.9, 1], [3.1, 0]], tl);
      c.em('fundo', (g) => fundoCampo(g, SW, SH, Math.round(SH * 0.66), 40, t));
      c.em('meio', (g) => A.faixa(g, A.prado(SH - Math.round(SH * 0.66)), 60, Math.round(SH * 0.66), SW));
      c.em('personagens', (g) => {
        Rig.desenha(g, look(), lx, gy, pose, o);
        if (c.t > P) { g.globalAlpha = cl((c.t - P) / 1, 0, 0.7); Bio.disco(g, Math.round(pt[0]), Math.round(pt[1]), Math.round(3 * s), '#e0606a'); g.globalAlpha = 1; }
        const info = A.abelha(g, Math.round(vx), Math.round(vy + onda), { s, dir: -1, t, ferroa: fer, voa });
        if (tl > 2.4 && tl < 2.9) ferraoPt = info.ferrao;
        // o ferrão fica na pele depois que ela vai embora
        if (tl > 3.0) { const [fx, fy] = pt; A.linha(g, fx, fy, fx - 3 * s, fy - 1.5 * s, '#2a1810', Math.max(1, Math.round(s * 0.6))); Bio.disco(g, Math.round(fx - 3.6 * s), Math.round(fy - 1.8 * s), Math.max(1, Math.round(1.3 * s)), '#efe6c8'); }
      });
      c.em('frente', (g) => { for (let i = 0; i < 7; i++) A.flor(g, Math.round(hash(i * 5) * SW * 0.6), SH - 1, 8 + Math.round(hash(i * 3) * 12), ['#f2f4f7', '#f6c443', '#e86a8a'][i % 3], t, i); A.particulas(g, SW, SH, t, 12, '#fff7c0'); });
    }
    // por dentro: o ferrão com farpas entra, o estojo de veneno bombeia, o veneno se espalha; 1 MIN
    function pele(c) {
      const { SW, SH, t, tl } = c, s = Math.max(1, SH / 70);
      const L0 = A.camadasPele(SW, SH, 0.36), cx = Math.round(SW * 0.5);
      const ent = c.k(0, 0.9, 'sai'), tipX = cx + Math.round(10 * s), tipY = Math.round(L0.y0 - 6 * s + (L0.ep + (L0.de - L0.ep) * 0.45 - L0.y0 + 6 * s) * ent);
      const baseX = cx - Math.round(6 * s), baseY = L0.y0 - Math.round(14 * s);
      const um = c.k(2.6, 3.6), col = (x) => -um * 6 * s * Math.exp(-(((x - cx) / (SW * 0.22)) ** 2));
      // os nervos (fios amarelos) que "acendem" quando o veneno chega
      const nervoY = Math.round(L0.ep + (L0.de - L0.ep) * 0.62);
      c.em('fundo', (g) => {
        A.pele(g, SW, SH, { topo: 0.36, t, coluna: um > 0 ? col : null, rubor: { x: tipX, r: SW * 0.3, k: um * 0.8 } });
        for (let x = 0; x < SW; x++) R(g, x, nervoY + Math.round(Math.sin(x * 0.07) * 4) + Math.round(col(x)), 1, 1, '#e8c86a');
        for (let i = 0; i < 6; i++) { const nx = Math.round(SW * (0.1 + i * 0.16)), ny = nervoY + Math.round(Math.sin(nx * 0.07) * 4) + Math.round(col(nx)), on = tl > 1.4 && Math.abs(nx - tipX) < SW * 0.25 * (tl - 1.2) && Math.floor(t * 6 + i) % 2; Bio.disco(g, nx, ny, 2, on ? '#ffffff' : '#f6d860'); }
      });
      c.em('personagens', (g) => { const sac = A.ferrao(g, baseX, baseY, tipX, tipY, s, tl > 0.8 && tl < 3.4 ? Math.sin(t * 9) * 0.5 + 0.5 : 0); c._sac = sac; });
      c.em('efeitos', (g) => {
        for (let i = 0; i < 30; i++) {
          const t0 = 1.0 + i * 0.06, age = tl - t0; if (age < 0) continue;
          const a = hash(i * 3) * Math.PI * 2, d = Math.min(1, age / 1.4) * (6 + hash(i * 7) * 22) * s + um * hash(i) * 20 * s;
          const x = tipX + Math.cos(a) * d * 1.4, y = tipY + Math.sin(a) * d * 0.6;
          R(g, x - 1, y, 3, 1, '#f6c443'); R(g, x, y - 1, 1, 3, '#f6c443'); R(g, x, y, 1, 1, '#fff0a6');
        }
      });
      c.rotulo(ro.ferrao, (baseX + tipX) / 2 + 3 * s, (baseY + tipY) / 2 + 4 * s, 1, 0.6);
      c.rotulo(ro.veneno, baseX - 8 * s, baseY - 4 * s, -1, 1.2, { dy: -4 });
    }
    function fimP(c) {
      const { SW, SH, t } = c, gy = Math.round(SH * 1.04), lx = Math.round(SW * 0.6), tam = tamClose(SH, gy, 0.25);
      const pose = Rig.pose('parado', t), o = { dir: -1, tam, t, real: true }, J = Rig.juntas(pose, lx, gy, o), pt = pontoCanela(J, 'F', 0.36, 1.0), s = tam / 2.2;
      c.em('fundo', (g) => fundoCampo(g, SW, SH, Math.round(SH * 0.66), 60, t));
      c.em('meio', (g) => A.faixa(g, A.prado(SH - Math.round(SH * 0.66)), 80, Math.round(SH * 0.66), SW));
      c.em('personagens', (g) => {
        Rig.desenha(g, look(), lx, gy, pose, o);
        g.globalAlpha = 0.8; Bio.disco(g, Math.round(pt[0]), Math.round(pt[1]), Math.round(5 * s), '#e0606a'); g.globalAlpha = 1; Bio.disco(g, Math.round(pt[0]), Math.round(pt[1]), Math.round(2.5 * s), '#c8444e');
        A.linha(g, pt[0], pt[1], pt[0] - 3 * s, pt[1] - 1.5 * s, '#2a1810', Math.max(1, Math.round(s * 0.6)));
      });
    }
    const def = monta('abelha', cen.titulo, { campo, perna, pele, fim: fimP }, { eventos: [{ em: P, faz: impacto(0.25) }] });
    return Cine.filme(def, fim);
  }

  /* ================================================================ ROXO (HEMATOMA) */
  function roxo(cen, fim) {
    const d = D().roxo, ro = d.rotulos, I = d.impacto;
    const look = () => lookPaciente(cen, { manga: 'curta' });
    // a oficina: parede de tábuas, prateleira com a viga, a bancada; o braço apoiado (IK da mão na bancada)
    function braco(c) {
      const { SW, SH, t } = c, tam = Math.max(2, Math.floor(SH / 48)), gy = Math.round(SH + Rig.alturaQuadril(tam, true) * 0.6), px = Math.round(SW * (c.emPe ? 0.2 : 0.3));
      const Jl = Rig.juntas(Rig.pose('parado', 0), px, gy, { dir: 1, tam, real: true }), mao = [Math.round(Jl.ombro[0] + 11 * tam), Math.round(Jl.ombro[1] + 8 * tam)];
      const yMesa = mao[1] + Math.round(Rig.M.rMao * tam) - tam;
      const vw = 16 * tam, vh = Math.max(6, 5 * tam);
      const J0 = Rig.juntas(Rig.pose('parado', t), px, gy, { dir: 1, tam, maoF: mao, real: true });
      const antebraco = [(J0.cotoveloF[0] + J0.maoF[0]) / 2, (J0.cotoveloF[1] + J0.maoF[1]) / 2];
      const vx = Math.round(J0.maoF[0] - vw * 0.4), yPrat = Math.round(SH * 0.06), yBate = Math.round(J0.maoF[1] - Rig.M.rMao * tam - vh - 1);
      const vy = kf([[0, yPrat], [1.5, yPrat], [I, yBate, 'entra'], [I + 0.08, yBate + 2], [I + 0.2, yBate]], t);
      const balanca = t < 1.5 ? Math.round(Math.sin(t * 10) * (t > 0.6 ? 1 : 0)) : 0;
      const dor = cl((t - I) / 0.2, 0, 1), pose = Rig.pose('parado', t);
      if (dor > 0) { pose.rosto = 'dor'; pose.tronco = -4 * dor; }
      c.em('fundo', (g) => {
        R(g, 0, 0, SW, SH, '#8a5a34');
        for (let y = 0; y < SH; y += 9) { R(g, 0, y, SW, 1, '#6b4426'); for (let x = (y * 7) % 40; x < SW; x += 40) R(g, x, y, 1, 9, '#6b4426'); }
        for (let i = 0; i < SW * SH * 0.01; i++) R(g, hash(i) * SW, hash(i * 3) * SH, 2, 1, '#9a6a40');
        // a prateleira
        R(g, vx - 12, yPrat + vh, vw + 24, 4, K); R(g, vx - 11, yPrat + vh, vw + 22, 3, '#c08552');
        g.globalAlpha = 0.25; R(g, 0, 0, SW, SH, '#2a1748'); g.globalAlpha = 1;
      });
      c.em('meio', (g) => { // a bancada
        R(g, 0, yMesa - 1, SW, SH, K); R(g, 0, yMesa, SW, 4, '#c08552'); R(g, 0, yMesa, SW, 1, '#e0a870'); R(g, 0, yMesa + 4, SW, SH, '#86512e');
        for (let x = 6; x < SW; x += 24) R(g, x, yMesa + 6, 1, SH, '#6b4426');
      });
      c.em('personagens', (g) => { Rig.desenha(g, look(), px, gy, pose, { dir: 1, tam, t, maoF: mao, real: true }); });
      c.em('frente', (g) => {
        A.viga(g, vx + balanca, Math.round(vy), vw, vh);
        if (t > 1.5 && t < I) for (let i = 0; i < 3; i++) A.setaBaixo(g, Math.round(vx + vw * (0.2 + i * 0.3)), Math.round(vy - 12 * Math.max(1, tam / 2) - (Math.floor(t * 6) % 2) * 2), Math.max(1, Math.round(tam / 2)));
        if (t > I && t < I + 0.4) { g.globalAlpha = 1 - (t - I) / 0.4; Bio.anel(g, Math.round(J0.maoF[0] - 4 * tam), Math.round(antebraco[1]), Math.round(8 + (t - I) * 40), '#ffffff', 2); g.globalAlpha = 1; }
      });
    }
    // por dentro: a viga empurra (a pele afunda), setas de pressão, capilares estouram e o sangue vaza
    function pele(c) {
      const { SW, SH, t, tl } = c, s = Math.max(0.8, SH / 120);
      const L0 = A.camadasPele(SW, SH, 0.32), bx0 = Math.round(SW * 0.3), bx1 = Math.round(SW * 0.7);
      const afunda = c.k(0.1, 0.8) * (1 - 0.6 * c.k(3.0, 3.8)), prof = afunda * 9 * s;
      const col = (x) => prof * (x < bx0 ? Math.exp(-(((x - bx0) / (SW * 0.06)) ** 2)) : x > bx1 ? Math.exp(-(((x - bx1) / (SW * 0.06)) ** 2)) : 1);
      const capY = Math.round(L0.ep + (L0.de - L0.ep) * 0.4), caps = [0.18, 0.42, 0.6, 0.84];
      const sobe = c.k(3.0, 3.8), vy = Math.round(L0.y0 + prof - SH * 0.4 - sobe * SH * 0.4);
      c.em('fundo', (g) => A.pele(g, SW, SH, { topo: 0.32, t, coluna: col }));
      c.em('meio', (g) => caps.forEach((cx, i) => {
        const x = Math.round(SW * cx), estoura = (i === 1 || i === 2) && tl > 1.0;
        A.capilar(g, x - Math.round(SW * 0.09), x + Math.round(SW * 0.09), capY + Math.round(col(x)), t, { fase: i, estourou: estoura, vaza: estoura ? (tl - 1.0) / 1.8 : 0, flash: estoura && tl < 1.25 ? 1 - (tl - 1.0) / 0.25 : 0 });
      }));
      c.em('personagens', (g) => { A.viga(g, bx0, vy, bx1 - bx0, Math.round(SH * 0.4)); });
      c.em('efeitos', (g) => { if (tl < 2.8) for (let i = 0; i < 3; i++) A.setaBaixo(g, Math.round(bx0 + (bx1 - bx0) * (0.2 + i * 0.3)), vy + Math.round(SH * 0.4) - Math.round(14 * s) - (Math.floor(t * 6) % 2) * 2, Math.max(1, Math.round(s))); });
      c.rotulo(ro.epiderme, SW * 0.08, L0.y0 + 3, 1, 0.4, { dy: -16 });
      c.rotulo(ro.derme, SW * 0.06, Math.round((L0.ep + L0.de) / 2) + 6, 1, 0.7, { dy: 8 });
      c.rotulo(ro.capilar, SW * 0.42, capY + Math.round(col(SW * 0.42)), -1, 1.3, { dy: 12 });
    }
    // por fora: a mancha cresce e muda de cor com os dias
    function mancha(c) {
      const { SW, SH, t, tl } = c, cy = Math.round(SH * 0.5), r = Math.round(Math.min(SH * 0.3, SW * 0.3));
      const fase = kf([[8.4, 0], [9.0, 0], [10.0, 1], [10.6, 1], [11.6, 2], [12.2, 2], [13.0, 3], [13.8, 4]], t);
      const pele = look().skin;
      c.em('fundo', (g) => {
        Px.dither(g, 0, 0, SW, SH, '#22303a', '#263640');
        for (let x = 0; x < SW; x += 12) R(g, x, 0, 1, SH, '#30424c'); for (let y = 0; y < SH; y += 12) R(g, 0, y, SW, 1, '#30424c');
      });
      c.em('personagens', (g) => {
        // o antebraço atravessando a tela (cotovelo fora à esquerda, punho e mão à direita)
        const t3 = Rig.tons(pele), rr = Math.round(SH * 0.27);
        Rig.capsula(g, [-20, cy + 4], [SW * 0.78, cy - 2], rr + 1, null, K);
        Rig.capsula(g, [-20, cy + 4], [SW * 0.78, cy - 2], rr, (u, n) => Rig.tom(t3, n));
        Rig.elipse(g, [SW * 0.86, cy - 3], rr * 0.9 + 1, rr * 0.75 + 1, 1, null, K);
        Rig.elipse(g, [SW * 0.86, cy - 3], rr * 0.9, rr * 0.75, 1, (lx, ly, n) => Rig.tom(t3, n));
        for (let i = 0; i < SW * 0.6; i++) R(g, hash(i) * SW * 0.75, cy - rr * 0.7 + hash(i * 3) * rr * 1.4, 1, 1, t3[0]);
        A.mancha(g, Math.round(SW * 0.4), cy, r * c.k(0, 0.9), fase);
      });
    }
    const def = monta('roxo', cen.titulo, { braco, pele, mancha }, { eventos: [{ em: I, faz: impacto(0.45) }, { em: 4.2, faz: () => Bio.som('errado') }] });
    return Cine.filme(def, fim);
  }

  /* ================================================================ A AMBULÂNCIA */
  // a maca com o paciente deitado e os 2 paramédicos segurando as alças (as mãos alcançam as alças: IK)
  function grupoMaca(g, cx, gy, o) {
    const tam = o.tam || 1, w = Math.round(46 * tam), s = tam, mh = Math.round(12 * s), dir = o.dir || 1, t = o.t || 0;
    const x0 = Math.round(cx - w / 2), y = gy - mh;
    const atras = dir > 0 ? x0 - Math.round(9 * tam) : x0 + w + Math.round(9 * tam), frente = dir > 0 ? x0 + w + Math.round(9 * tam) : x0 - Math.round(9 * tam);
    const alcaA = [dir > 0 ? x0 - 2 * s : x0 + w + 2 * s, y + 2 * s], alcaF = [dir > 0 ? x0 + w + 2 * s : x0 - 2 * s, y + 2 * s];
    const pose = o.anda ? Rig.pose('anda', t) : Rig.pose('carrega', t);
    const pose2 = o.anda ? Rig.pose('anda', t + 0.33) : Rig.pose('carrega', t + 0.5);
    Rig.desenha(g, LOOK.paramedica, atras, gy, pose, { dir, tam, t, maoF: alcaA, maoT: alcaA });
    A.maca(g, x0, y, w, s);
    if (o.paciente) Rig.desenha(g, o.paciente, 0, 0, Rig.pose('deitado', t), { dir: -dir, tam, t, quadril: [x0 + w / 2 + dir * 3 * tam, y - Math.round(3.4 * tam)] });
    Rig.desenha(g, LOOK.paramedico, frente, gy, pose2, { dir, tam, t, maoF: alcaF, maoT: alcaF });
  }
  function ambulancia(cen, fim) {
    const d = D().ambulancia, pac = cen.id === 'cobra' ? LOOK.pescador : lookPaciente(cen, { calca: cen.id === 'abelha' ? 'bermuda' : 'longa' });
    const noRio = cen.id === 'cobra';
    function fundoResgate(g, SW, SH, gy, t) {
      if (noRio) { const hor = Math.round(SH * 0.4); A.ceu(g, SW, hor, A.CEUS.tarde); A.sol(g, Math.round(SW * 0.75), hor - 4, 6); A.faixa(g, A.silhueta('#2b2440', 1, 36), 20, hor - 34, SW); A.rio(g, SW, hor + 4, gy - hor - 10, t, 40); A.margem(g, SW, gy - 6, SH - gy + 6, t, 40); }
      else { A.ceu(g, SW, gy, A.CEUS.campo); A.faixa(g, A.montanhas(Math.round(gy * 0.45)), 30, gy - Math.round(gy * 0.45), SW); A.faixa(g, A.colinas(Math.round(gy * 0.3)), 50, gy - Math.round(gy * 0.3), SW); A.faixa(g, A.prado(SH - gy), 60, gy, SW); }
    }
    function resgate(c) {
      const { SW, SH, t, tl } = c, gy = Math.round(SH * 0.86), px = Math.round(SW * (c.emPe ? 0.78 : 0.74)), tam = Math.max(1, Math.round(SH / 80));
      const cx = kf([[0, -SW * 0.3], [1.6, px - 48 * tam, 'sai']], tl);
      c.em('fundo', (g) => fundoResgate(g, SW, SH, gy, t));
      c.em('personagens', (g) => {
        Rig.desenha(g, pac, px, gy, Rig.pose('caido', t), { dir: -1, tam, t });
        grupoMaca(g, cx, gy, { dir: 1, anda: tl < 1.6, t, tam });
      });
    }
    function maca(c) {
      const tam = Math.max(1, Math.round(c.SH / 80)), { SW, SH, t, tl } = c, gy = Math.round(SH * 0.86), px = Math.round(SW * (c.emPe ? 0.78 : 0.74)) - 48 * tam;
      const cx = kf([[0.5, px], [1.6, SW + 40 * tam, 'entra']], tl);
      c.em('fundo', (g) => fundoResgate(g, SW, SH, gy, t));
      c.em('personagens', (g) => grupoMaca(g, cx, gy, { dir: 1, anda: tl > 0.5, t, tam, paciente: pac }));
    }
    function estrada(c) {
      const { SW, SH, t, tl } = c, emPe = c.emPe, hor = Math.round(SH * (emPe ? 0.5 : 0.5)), cam = tl * 90;
      const s = Math.max(1, Math.round(SW / 260)), hc = Math.round(hor * 0.55), rua = hor + 6;
      c.em('fundo', (g) => {
        A.ceu(g, SW, hor, A.CEUS.tarde); A.sol(g, Math.round(SW * 0.2), hor - 12, 6);
        A.faixa(g, A.morros(200, 30), cam * 0.05, hor - 30, SW);
        A.faixa(g, A.silhueta('#2b2440', 3, 36), cam * 0.12, hor - 36, SW);
        A.faixa(g, A.casas(hc), cam * 0.45, hor - hc + 4, SW);
      });
      c.em('meio', (g) => {
        R(g, 0, hor + 2, SW, 4, '#9ca6b8'); R(g, 0, hor + 2, SW, 1, '#c3ccd6');
        R(g, 0, rua, SW, SH - rua, '#3b4250');
        for (let x = -((cam * 1.4) % 24); x < SW; x += 24) R(g, Math.round(x), rua + Math.round((SH - rua) / 2), 12, 2, '#f6c443');
        for (let x = -((cam * 0.9) % 80); x < SW; x += 80) { const px = Math.round(x); R(g, px, hor - 30, 2, 34, K); R(g, px - 5, hor - 30, 8, 2, K); R(g, px - 5, hor - 28, 6, 1, '#ffe38a'); g.globalAlpha = 0.18; Bio.disco(g, px - 2, hor - 22, 10, '#ffe38a'); g.globalAlpha = 1; }
      });
      const chao = rua + Math.round((SH - rua) * 0.78), ax = Math.round(SW / 2 - 35 * s + Math.sin(t * 3) * 2);
      c.em('personagens', (g) => {
        A.ambulancia(g, ax, chao + (Math.floor(t * 10) % 2), { s, t, anda: true, farol: true });
        g.globalAlpha = 0.5; for (let i = 0; i < 4; i++) { const y = chao - 22 * s + i * 5 * s, x = Math.round(ax - 14 - ((t * 120 + i * 17) % 30)); R(g, x, y, 9, 1, '#f2f4f7'); } g.globalAlpha = 1;
      });
    }
    function chegada(c) {
      const { SW, SH, t, tl } = c, hor = Math.round(SH * 0.66), s = Math.max(1, Math.round(SW / 300));
      const chao = Math.round(hor + (SH - hor) * 0.62), info = { porta: [SW / 2, hor] };
      const pX = SW / 2, stop = Math.round(pX + 22 * s);
      const ax = kf([[0, -90 * s], [1.4, stop, 'sai']], tl), portas = c.k(1.6, 2.0), portaH = c.k(2.3, 2.7);
      const mx = kf([[2.0, stop - 8], [3.4, pX - 4, 'suave']], tl), dentro = c.k(3.4, 3.9);
      c.em('fundo', (g) => { A.ceu(g, SW, hor, A.CEUS.tarde); Object.assign(info, A.hospital(g, SW, hor, t, portaH)); R(g, 0, hor, SW, SH - hor, '#3b4250'); R(g, 0, hor, SW, 3, '#9ca6b8'); });
      c.em('personagens', (g) => {
        A.ambulancia(g, Math.round(ax), chao, { s, t, anda: tl < 1.4, portas });
        if (tl > 2.0 && dentro < 1) { g.globalAlpha = 1 - dentro; grupoMaca(g, Math.round(mx), chao - 2, { dir: -1, anda: tl < 3.4, t, tam: 1, paciente: pac }); g.globalAlpha = 1; }
      });
    }
    function titulo(c) { c.em('fundo', (g) => R(g, 0, 0, c.SW, c.SH, '#0c0a12')); }
    const def = monta('ambulancia', cen.titulo, { resgate, maca, estrada, chegada, titulo }, {
      eventos: [{ em: 0.4, faz: () => Bio.som('sirene') }, { em: 5.0, faz: () => Bio.som('sirene') }],
      depois(g, ts) {
        const p = d.planos.titulo; if (ts < p[0]) return;
        const k = cl((ts - p[0]) / 0.4, 0, 1), esc = Bio.W >= 300 ? 2 : 1, y = Math.round(Bio.H / 2 - 16 * esc);
        g.globalAlpha = k;
        Bio.linhasCentro(g, d.titulo[0], Bio.W / 2, y, Bio.W - 16, '#ffffff', esc);
        R(g, Math.round(Bio.W / 2 - 40), y + 14 * esc + (Bio.W < 220 ? 10 * esc : 0), 80, 1, '#e04a3f');
        Bio.linhasCentro(g, d.titulo[1], Bio.W / 2, y + 20 * esc + (Bio.W < 220 ? 10 * esc : 0), Bio.W - 16, '#f6c443', esc);
        g.globalAlpha = 1;
      },
    });
    return Cine.filme(def, fim);
  }

  /* ================================================================ LIGAÇÃO COM O EMERGÊNCIA! */
  E.aberturas.cobra = cobra;
  E.aberturas.abelha = abelha;
  E.aberturas.roxo = roxo;
  E.ambulancia = ambulancia;

  // (fases antigas que ainda desenham "a pessoa pequena": agora é o boneco padrão do jogo)
  const EA = () => Bio.EArte;
  const pessoaVelha = EA().pessoa;
  EA().pessoa = function (g, x, chao, t, o) {
    o = o || {};
    const L = (Bio.Jogo.ui && Bio.Jogo.ui.lookAbertura) || Px.LOOKS.paciente;
    if (!DL.makeSheet) return pessoaVelha(g, x, chao, t, o);
    const pulo = o.pulo ? 2 : 0, estado = o.anda ? 'anda' : (o.picada > 0 || o.roxo > 0) ? 'preocupado' : 'parado';
    Px.boneco(g, L, x, chao - pulo, { dir: o.anda ? 'right' : 'down', estado, t, sombra: false });
    const braco = [Math.round(x + 7), Math.round(chao - 15 - pulo)];
    if (o.roxo > 0) { g.globalAlpha = Math.min(1, o.roxo); R(g, braco[0] - 1, braco[1] - 2, 3, 4, '#7b4bc4'); g.globalAlpha = 1; }
    if (o.picada > 0) { g.globalAlpha = Math.min(1, o.picada); R(g, braco[0] - 1, braco[1] - 1, 3, 3, '#ef6f5a'); g.globalAlpha = 1; R(g, braco[0], braco[1], 1, 1, '#1b1422'); }
    return { braco };
  };
})();
