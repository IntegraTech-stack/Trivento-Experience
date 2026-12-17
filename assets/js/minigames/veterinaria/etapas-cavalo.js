/* Trivento Experience — VETERINÁRIA · as ETAPAS do dentista do cavalo (DL.Vet.EtapasCavalo): aqui, o abre-boca, a grosa e o
   mundo que todas dividem; as outras sete estão em gestos-cavalo.js. O contrato é o de etapas.js:
   cada uma recebe a mesa (m) e devolve { ferramenta, faz, update(dt), draw(g, t), toque(tipo, x, y), dica(), ponta(), larga(),
   naMao(g, x, y, Z) }. x e y chegam em unidades da boca (400 × 240, arte-boca.js).

   O que passa de uma etapa para a outra mora em m.mundo: ab (abertura), alvo, ferro, lingua, sujos, presos e
   dentes: { 'Es0': { ponta, gancho, brilho } } (E/D = lado do cavalo; s/i = de cima/de baixo; 0 = o primeiro pré-molar). */
(function () {
  'use strict';
  const DL = window.DL, Vet = DL.Vet, CFG = Vet.CFG_CAVALO, R = DL.Bio.R, Boca = Vet.Boca, Tinta = Vet.Tinta, Cav = Vet.Cav, Mao = Vet.Etapas.Mao, clamp = DL.Bio.clamp;
  const E = (Vet.EtapasCavalo = {});

  E.mundo = function () {
    const dentes = {}, P = [0.8, 1, 0.55, 1, 0.75, 0.9];
    for (const l of 'ED') for (const a of 'si') for (let i = 0; i < 6; i++) dentes[l + a + i] = { ponta: P[(i + (l === 'D' ? 2 : 0) + (a === 'i' ? 1 : 0)) % 6] };
    dentes.Es0 = { ponta: 0.3, gancho: 1 }; dentes.Elobo = {}; dentes.Dlobo = { fora: true }; // (só um dente de lobo, do lado esquerdo)
    // a sujeira e o capim preso: l = lado, r = fileira (nos de baixo, x e y são da mandíbula fechada)
    const suja = (l, L) => L.map(([x, y, r], i) => ({ l, x, y, r, v: 1, n: i + (l === 'D' ? 6 : 0) }));
    const sujos = suja('E', [[178, 92, 's'], [246, 86, 's'], [312, 94, 's'], [196, 98, 'i'], [262, 92, 'i'], [118, 106, 'i']]).concat(suja('D', [[160, 84, 's'], [224, 94, 's'], [292, 88, 's'], [176, 94, 'i'], [240, 98, 'i'], [308, 94, 'i']]));
    const presos = [['E', 's', 213.5, 90], ['E', 'i', 275.5, 98], ['D', 's', 275.5, 90], ['D', 'i', 213.5, 98]].map(([l, r, x, y]) => ({ l, r, x, y, sai: 0 }));
    return { ab: 0, alvo: 0, ferro: false, lingua: 0, dentes, sujos, presos };
  };

  /* ================================================================ 1 · ABRE-BOCA: leva até os incisivos e puxa a alavanca, clique a clique */
  E.abreboca = function (m) {
    const C = CFG.ABREBOCA, mao = new Mao(), W = m.mundo, INC = [48, 90];
    let fase = W.ferro ? 1 : 0, sobre = null, segura = false, cliques = Math.round(W.ab * C.cliques), y0 = 0, desceu = 0, pronto = -1, soma = 0, n = 0;
    const frente = () => m.vista() === 'F', alvo = () => (frente() ? [200, 65] : [m.espelha(INC[0]), INC[1]]);
    const punho = () => (frente() ? [326, 80] : [m.espelha(330), 130]);
    function encaixa() {
      fase = 1; W.ferro = true; segura = false; m.som('clack'); m.tremer(0.1); m.faisca(...alvo(), '#d5e2e8', 12);
      m.fala('Encaixou!', frente() ? 200 : m.espelha(90), 60);
    }
    function clique() {
      if (cliques >= C.cliques) return;
      cliques++; W.alvo = cliques / C.cliques; m.som('range', cliques); m.tremer(0.04);
      if (cliques === C.cliques) { m.som('trava'); m.fala('Aaaah!', 200, 60); pronto = 0; }
    }
    return {
      ferramenta: 'abreboca', mao,
      get faz() { return fase ? 'Puxe a alavanca para baixo, um clique de cada vez!' : null; },
      dica() {
        if (pronto >= 0 || segura) return null;
        if (!fase) { const a = frente() ? [300, 190] : [m.espelha(170), 196], b = alvo(); return [a, b, linha(a, b)]; }
        if (cliques > 2) return null;
        const p = punho(); return [p, p, linha([p[0], p[1] - 8], [p[0], p[1] + 46])];
      },
      toque(tipo, x, y) {
        sobre = [x, y];
        if (tipo === 'up' || tipo === 'cancel') { if (!fase && segura && perto(alvo(), x, y) < C.pega) encaixa(); segura = false; return; }
        if (tipo === 'down') { segura = true; mao.solta(x, y); y0 = y; desceu = 0; if (!fase) m.som('pega'); return; }
        if (!segura) return;
        mao.vai(x, y);
        if (!fase) { if (perto(alvo(), x, y) < C.pega * 0.45) encaixa(); return; }
        if (pronto >= 0) return;
        // a catraca: só conta descendo; subir a mão é de graça
        desceu += Math.max(0, y - y0); y0 = y;
        if (desceu > C.puxa) { desceu = 0; clique(); }
      },
      larga() { segura = false; },
      ponta: () => sobre,
      update(dt) {
        if (pronto >= 0) { const a = pronto; pronto += dt; if (a < 0.45 && pronto >= 0.45) m.conclui({ precisao: clamp(1 - (n ? soma / n : 0), 0, 1) }); return; }
        mao.update(dt);
        if (segura && fase) { m.reacao.sente({ vel: mao.vel, boa: C.boa, desvio: 0, folga: 1 }, dt); soma += clamp((mao.vel - C.boa) / C.boa, 0, 1); n++; }
      },
      draw(g, t) {
        if (!fase) { // a silhueta pontilhada em volta dos incisivos
          const [x, y] = m.px(...alvo()), w = Math.round((frente() ? 62 : 38) * m.Z), h = Math.round(14 * m.Z), cor = Math.floor(t * 3) % 2 ? '#ffe27a' : '#ffffff';
          for (let i = -w; i <= w; i += 6) for (const q of [-h, h]) R(g, x + i, y + q, 4, 2, cor);
          for (let j = -h; j < h; j += 6) for (const q of [-w, w + 2]) R(g, x + q, y + j, 2, 4, cor);
        } else if (pronto < 0) for (let i = 0; i < C.cliques; i++) { // os cliques que já foram
          const x = Math.round(m.tam().w / 2 - C.cliques * 5) + i * 10; R(g, x - 1, 5, 10, 8, '#141018'); R(g, x, 6, 8, 6, i < cliques ? '#ffd84a' : '#f3ead2');
        }
      },
      // na mão: o abre-boca inteiro e, depois de encaixado, a alavanca
      naMao(g, x, y) {
        if (!fase) { const a = m.px(...alvo()); g.drawImage(m.imagem(frente() ? 'Ffer' : 'fer'), x - a[0], y - a[1]); } else alavanca(g, x, y, segura ? clamp(desceu / C.puxa, 0, 1) : 0);
      },
    };
  };
  const perto = (a, x, y) => Math.hypot(x - a[0], y - a[1]);
  const linha = (a, b) => Array.from({ length: 14 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / 13, a[1] + ((b[1] - a[1]) * i) / 13]);
  // a alavanca na mão: um cabo vermelho que desce com o puxão
  function alavanca(g, x, y, k) { const d = Math.round(k * 6); R(g, x - 3, y - 26 + d, 7, 22, '#141018'); R(g, x - 2, y - 25 + d, 5, 20, '#9fb3be'); R(g, x - 2, y - 25 + d, 2, 20, '#e8f2f5'); R(g, x - 6, y - 8 + d, 13, 18, '#141018'); R(g, x - 5, y - 7 + d, 11, 16, '#d8433b'); R(g, x - 5, y - 7 + d, 3, 16, '#ff8a78'); }

  /* ================================================================ 6 · GROSA: para lá e para cá em cima das pontas, até ficarem lisas */
  // a ferramenta, pintada uma vez por lado e por fileira: a haste comprida sai pela frente da boca, com o motor na ponta
  const grosas = new Map();
  function grosa(Z, cima, d) {
    const ch = [Z.toFixed(3), cima, d].join(); let c = grosas.get(ch);
    if (!c) {
      const w = Math.ceil(430 * Z), h = Math.ceil(96 * Z), T = new Tinta(w, h), F = Tinta.F, X = Cav.caixa, aco = Cav.ACO, inc = cima ? 0.09 : -0.02, gi = cima ? 0 : -0.212, L = '#2c3b46';
      T.em((d ? 40 : 390) * Z, 40 * Z, 0, d ? -Z : Z, Z, () => {
        T.forma(F.tubo(-14, cima ? 3 : -1, -300, (cima ? 3 : -1) + 300 * inc, 2.6), [-305, -14, -8, 40], aco, { R: 3, linha: L });
        T.em(-300, (cima ? 3 : -1) + 300 * inc, -inc, 1, 1, () => {
          T.forma(X(-70, -9, 72, 18, 5), [-72, -11, 4, 11], ['#8a6a12', '#e0b02c', '#ffd84a', '#fff0a0'], { R: 8, linha: '#4a360a' }); T.forma(X(-44, -7, 22, 14, 2), [-46, -9, -20, 9], '#39424e'); for (let i = 0; i < 4; i++) T.traco([[-41 + i * 5, -5], [-41 + i * 5, 5]], 1.5, '#5d6b7a');
        });
        T.em(0, 0, gi, 1, 1, () => {
          T.forma(X(-29, -5.5, 58, 11, 3), [-31, -8, 31, 8], aco, { R: 5, linha: L, id: 1 });
          const y = cima ? -3 : 3; // o lado que raspa fica virado para o dente
          T.forma(X(-26, y - 2.5, 52, 5, 1), [-28, y - 4, 28, y + 4], '#6b7c88', { so: 1 }); for (let i = 0; i < 13; i++) T.traco([[-25 + i * 4, y - 2.5], [-23 + i * 4, y + 2.5]], 1.1, i % 2 ? '#d5e2e8' : '#33424e', { so: 1 });
        });
      });
      T.contorno('#141018'); c = T.canvas(); grosas.set(ch, c);
      if (grosas.size > 8) grosas.delete(grosas.keys().next().value);
    }
    return c;
  }
  E.grosa = function (m) {
    const C = CFG.GROSA, W = m.mundo, mao = new Mao(), [x0] = Boca.MOL(0), x1 = Boca.MOL(5)[1], demais = {}, TOTAL = 24;
    let sobre = null, ligada = false, fila = null, cima = true, somT = 0, avisoT = 0, parado = 9, t = 0, pronto = -1, erro = 0, po = [];
    for (const l of 'ED') for (const r of 'si') for (let i = 0; i < 6; i++) { const k = l + r + i, d = W.dentes[k] || (W.dentes[k] = {}); if (!(d.ponta > 0)) d.ponta = 0; demais[k] = 0; }
    const falta = (l, r) => [0, 1, 2, 3, 4, 5].filter((i) => W.dentes[l + r + i].ponta > 0.02);
    const faltaLado = (l) => falta(l, 's').length + falta(l, 'i').length, lado = () => m.vista(), outro = () => (lado() === 'E' ? 'D' : 'E');
    const feitos = () => TOTAL - faltaLado('E') - faltaLado('D');
    // a altura da fileira num x: em cima é reta; embaixo acompanha a mandíbula aberta
    const linhaY = (ex, r) => { if (r === 's') return 94; let a = ex; for (let k = 0; k < 3; k++) a += ex - Boca.gira(a, 86, W.ab)[0]; return Boca.gira(a, 86, W.ab)[1]; };
    const xDente = (i, r) => { const [a, b] = Boca.MOL(i); return r === 's' ? (a + b) / 2 : Boca.gira((a + b) / 2, 86, W.ab)[0]; };
    // onde a grosa está: em cima de uma fileira, na parte mole ou no ar
    function lugar(x, y) {
      if (lado() === 'F') return { f: null };
      const ex = m.espelha(x), ds = y - linhaY(ex, 's'), di = y - linhaY(ex, 'i');
      if (ex < x0 - 20 || ex > x1 + 24) return { f: null };
      const r = Math.abs(ds) < Math.abs(di) ? 's' : 'i', d = r === 's' ? ds : di;
      if (Math.abs(d) < C.pega) return { f: r, d, ex };
      if (r === 's' ? d < -C.pega - 12 && d > -60 : d > C.pega + 18 && d < 60) return { f: null, mole: 'gengiva' };
      if (r === 'i' && d < -C.pega && d > -C.pega - 18 && Math.abs(ds) > C.pega + 4) return { f: null, mole: 'língua' };
      return { f: null };
    }
    const ponta = () => { if (!sobre) return null; const [x, y] = sobre; return fila ? [x, y + (linhaY(m.espelha(x), fila) + (fila === 's' ? 5 : -5) - y) * 0.8] : [x, y]; }; // (perto da fileira, ela encosta sozinha)
    return {
      ferramenta: 'grosa', mao,
      get chama() { return pronto < 0 && (lado() === 'F' || !faltaLado(lado())) ? (faltaLado('E') ? 'E' : 'D') : null; },
      get faz() { if (pronto >= 0) return null; if (lado() === 'F') return 'Escolha um lado para passar a grosa.'; return faltaLado(lado()) ? null : 'Esse lado está lisinho! Agora toque em "' + Vet.DADOS_CAVALO.VISTAS[outro()][m.tam().w >= 300 ? 0 : 1] + '".'; },
      dica() {
        if (pronto >= 0 || lado() === 'F' || ligada || feitos() > 3 || m.reacao.nivel) return null;
        const r = falta(lado(), 's').length ? 's' : 'i', P = []; for (let i = 0; i <= 24; i++) { const u = 0.5 - 0.5 * Math.cos((i / 24) * Math.PI * 4), ex = x0 + 20 + u * (x1 - x0 - 40); P.push([m.espelha(ex), linhaY(ex, r) + 6]); } return [P[0], P[24], P];
      },
      toque(tipo, x, y) {
        const sobe = m.dedo() ? 16 : 0; sobre = [x, y - sobe]; // (no celular ela fica acima do dedo)
        if (tipo === 'down') { ligada = true; mao.solta(...sobre); m.som('pega'); } else if (tipo === 'move') { if (ligada) mao.vai(...sobre); } else { ligada = false; fila = null; }
        if (tipo === 'move' || tipo === 'down') { const l = lugar(...sobre); cima = l.f ? l.f === 's' : m.espelha(x) && sobre[1] < linhaY(m.espelha(x), 's') + 24; if (!ligada) fila = null; }
      },
      larga() { ligada = false; fila = null; },
      ponta,
      update(dt) {
        t += dt; avisoT -= dt; parado += dt;
        for (const p of po) { p.v -= dt; p.vy += 190 * dt; p.x += p.vx * dt; p.y += p.vy * dt; } po = po.filter((p) => p.v > 0);
        if (pronto >= 0) { const a = pronto; pronto += dt; if (a < 0.5 && pronto >= 0.5) m.conclui({ precisao: clamp(1 - erro / 5, 0, 1) }); return; }
        if (!ligada || !sobre || !m.vistaAgora()) { fila = null; return; }
        mao.update(dt); somT -= dt;
        const l = lugar(...sobre); fila = l.f;
        if (l.mole) { // encostou na parte mole com o motor ligado
          m.reacao.jeito = 'vibra'; m.reacao.contato = 0.15; m.reacao.sobe(C.mole * dt); erro += dt * 0.8; W.lingua = l.mole === 'língua' ? 4 : W.lingua;
          if (avisoT <= 0) { avisoT = 1.1; m.som('mole'); m.fala(l.mole === 'língua' ? 'Na língua, não!' : 'Cuidado com a gengiva!', sobre[0], sobre[1] - 14, '#ff9a78'); }
          return;
        }
        if (!fila) { if (somT <= 0) { somT = 0.1; m.som('motor'); } return; }
        parado = 0; const v = mao.vel, k = clamp(v / C.boa, 0, 1.2), r = fila, dir = r === 's' ? 1 : -1;
        m.reacao.jeito = 'vibra'; m.reacao.contato = 0.15;
        m.reacao.sente({ vel: v, boa: C.boa, desvio: Math.abs(l.d), folga: C.pega }, dt);
        if (v > C.boa * 1.5) { erro += dt * 0.5; if (avisoT <= 0) { avisoT = 1.3; m.fala('Devagar!', sobre[0], sobre[1] - 16, '#ffe27a'); } }
        if (somT <= 0) { somT = 0.075; m.som('raspa', k); }
        if (v < C.minimo) return; // parada, ela não gasta
        for (let i = 0; i < 6; i++) {
          const perto = 1 - Math.abs(xDente(i, r) - l.ex) / C.alcance; if (perto <= 0) continue;
          const id = lado() + r + i, d = W.dentes[id], f = 0.45 + 0.55 * Math.min(1, perto * 1.6);
          if (d.ponta > 0.02) {
            d.ponta = Math.max(0, d.ponta - C.gasta * Math.min(1, 0.35 + k) * f * dt);
            if (Math.random() < dt * 40 && po.length < 70) po.push({ x: m.espelha(xDente(i, r)) + (Math.random() - 0.5) * 26, y: sobre[1] + dir * 3, vx: (Math.random() - 0.5) * 70, vy: -20 - Math.random() * 40, v: 0.35 + Math.random() * 0.35, c: Math.random() < 0.6 ? '#fffdf0' : '#e6d29c' });
            if (d.ponta <= 0.02) { d.ponta = 0; m.som('lisinho', feitos()); m.faisca(m.espelha(xDente(i, r)), linhaY(xDente(i, r), r), '#fffdf0', 8); if (!faltaLado('E') && !faltaLado('D')) { pronto = 0; ligada = false; fila = null; m.som('plim'); return; } if (!faltaLado(lado())) { m.som('bom'); m.fala('Lado pronto!', 200, 70, '#b8f0a0'); } }
          } else if (perto > 0.55 && !falta(lado(), r).some((j) => Math.abs(j - i) < 2)) { // já está liso, e não há ponta por perto: está gastando dente bom
            demais[id] += dt;
            if (demais[id] > C.lisa) { m.reacao.sobe(C.demais * dt); erro += dt; if (avisoT <= 0) { avisoT = 1.3; m.som('bzz'); m.fala('Esse já está liso!', sobre[0], sobre[1] - 16, '#ff9a78'); } }
          }
        }
      },
      draw(g) {
        // quantos dentes já foram; e, se a pessoa parou, as setinhas nas pontas que faltam
        const n = feitos(), larg = 96, X = Math.round(m.tam().w / 2 - larg / 2); if (pronto < 0) { R(g, X - 1, 4, larg + 2, 8, '#141018'); R(g, X, 5, larg, 6, '#f3ead2'); R(g, X, 5, Math.round((larg * n) / TOTAL), 6, '#7ed07a'); for (let i = 1; i < 4; i++) R(g, X + (larg * i) / 4, 5, 1, 6, '#141018'); }
        if (pronto < 0 && parado > 1.6 && lado() !== 'F' && n > 3) for (const r of ['s', 'i']) for (const i of falta(lado(), r)) { const ex = xDente(i, r), [x, y] = m.px(m.espelha(ex), linhaY(ex, r) + (r === 's' ? 16 : -16)), s = r === 's' ? 1 : -1, q = y + s * (Math.floor(t * 5) % 2); for (let j = 0; j < 4; j++) R(g, x - j, q + s * j, j * 2 + 1, 1, '#ffe27a'); }
        for (const p of po) { const [x, y] = m.px(p.x, p.y), z = p.v > 0.3 ? 2 : 1; R(g, x, y, z, z, p.c); }
      },
      naMao(g, x, y, Z) { const d = lado() === 'D', c = grosa(Z, cima, d), tr = ligada ? (Math.floor(t * 40) % 2 ? 1 : 0) : 0; g.drawImage(c, Math.round(x - (d ? 40 : 390) * Z) + tr, Math.round(y - 40 * Z)); },
    };
  };
})();
