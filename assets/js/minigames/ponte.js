/* Venti Experience — ENGENHARIA CIVIL · "Ponte" (mesa 1 da Sala 7). Parte comum em comum.js.
   Um vão entre dois barrancos, com o rio embaixo. O jogador liga pontos de apoio com vigas (arrasta de um
   ponto a outro); cada viga custa dinheiro e a fase tem orçamento. As vigas na altura da estrada formam o
   tabuleiro, por onde o carro passa.
   "Testar": a ponte vira uma treliça de molas bem duras (cada viga estica um pouco e aguenta uma força
   máxima); o carro atravessa e o peso dele vai para as vigas embaixo. Viga sobrecarregada fica vermelha e
   quebra; se a ponte cair, o carro cai na água com um splash.
   Fases: vão curto → vão maior → vão maior com caminhão (mais pesado). */
(function () {
  'use strict';
  const DL = window.DL, M = DL.MiniEng;
  if (!M) return;
  const { LW, LH } = M, { txt, txtW, linha, disco, R } = M.DES;

  const ROAD = 86, AGUA = 128, GRADE = 10, MAXV = 32, PRECO = 5; // px; R$ por px de viga
  const G = 240, E = 150000, AMORT = 14, FMAX = 1000;              // gravidade, rigidez, amortecimento, força máxima
  const M_NO = 0.08, M_PX = 0.002;                                // a massa de cada ponto e de cada px de viga
  const SUB = 16;                                                 // passos de simulação por quadro
  const VEICULOS = {
    carro: { m: 2.4, v: 26, w: 14, nome: 'carro' },
    caminhao: { m: 5, v: 20, w: 22, nome: 'caminhão' },
  };
  // pontes que funcionam (para a última dica): tabuleiro de 20 em 20 e uma treliça de altura h
  // (pratt: montantes em pé e diagonais; warren: zigue-zague; apoios: escoras até os apoios de baixo)
  function pratt(x0, x1, h) {
    const t = ROAD - h, o = [];
    for (let x = x0; x < x1; x += 20) o.push([x, ROAD, x + 20, ROAD]);
    for (let x = x0 + 20; x < x1; x += 20) { o.push([x, t, x, ROAD]); if (x + 20 < x1) o.push([x, t, x + 20, t]); }
    o.push([x0, ROAD, x0 + 20, t], [x1 - 20, t, x1, ROAD]);
    const meio = (x0 + x1) / 2;
    for (let x = x0 + 20; x < x1 - 20; x += 20) o.push(x + 20 <= meio ? [x, t, x + 20, ROAD] : [x + 20, t, x, ROAD]);
    return o;
  }
  function warren(x0, x1, h, apoios) {
    const t = ROAD - h, o = [];
    for (let x = x0; x < x1; x += 20) { o.push([x, ROAD, x + 20, ROAD], [x, ROAD, x + 10, t], [x + 10, t, x + 20, ROAD]); if (x + 30 <= x1) o.push([x + 10, t, x + 30, t]); }
    if (apoios) o.push([x0, ROAD + 20, x0 + 20, ROAD], [x1, ROAD + 20, x1 - 20, ROAD]);
    return o;
  }
  // orçamento e estrelas medidos com pontes de teste (só o tabuleiro quebra; treliças passam; o caminhão
  // pede uma treliça mais funda presa também nos apoios de baixo)
  const FASES = [
    { xL: 90, xR: 150, veiculo: 'carro', orcamento: 1300, estrelas: [700, 1000], objetivo: 'Vão curto: monte uma ponte para o carro atravessar.',
      solucao: pratt(90, 150, 20),
      dicas: [
        'Só a estrada (as vigas cinzas, na altura do asfalto) entorta e quebra no meio: ela precisa de apoio.',
        'Monte triângulos: ligue a estrada a pontos mais altos (ou aos apoios de baixo, nos barrancos). Triângulo não se deforma.',
        'Veja o desenho tracejado: uma treliça que aguenta o carro. Copie e depois tente gastar menos.',
      ] },
    { xL: 70, xR: 170, veiculo: 'carro', orcamento: 2600, estrelas: [2000, 2300], objetivo: 'Vão maior: o carro precisa chegar do outro lado.',
      solucao: pratt(70, 170, 30),
      dicas: [
        'Vão maior, forças maiores. Durante o teste, a viga fica amarela e depois vermelha quando chega perto do limite.',
        'Uma treliça mais alta (pontos 20 ou 30 acima da estrada) divide melhor o peso entre as vigas.',
        'Veja o desenho tracejado: uma treliça de 30 de altura que aguenta. Dá para economizar depois.',
      ] },
    { xL: 70, xR: 170, veiculo: 'caminhao', orcamento: 3400, estrelas: [2850, 3150], objetivo: 'Agora passa um caminhão, bem mais pesado. Reforce a ponte (use também os apoios de baixo).',
      solucao: warren(70, 170, 30, true),
      dicas: [
        'O caminhão pesa o dobro do carro. As vigas que mais sofrem são as das pontas, perto dos barrancos.',
        'Use os apoios de baixo dos barrancos: uma viga inclinada até a estrada faz mais um triângulo em cada ponta.',
        'Veja o desenho tracejado: zigue-zague de 30 de altura, com escoras nos apoios de baixo.',
      ] },
  ];

  M.registrar({
    id: 'ponte', curso: 'Engenharia Civil', curto: 'CIVIL', cor: '#f29a2e', acao: 'Construir a ponte', titulo: 'Ponte',
    conceito: 'Triângulos não se deformam: é por isso que pontes usam treliças.',
    ajuda: 'Arraste de um ponto a outro para pôr uma viga. Toque numa viga para tirá-la.',
    fases: FASES,
    criar,
  });

  function criar(api) {
    let F = null, nos = [], vigas = [], sim = null, arrasto = null, mira = null, tocouViga = null, mostraSolucao = false;
    const custoViga = (a, b) => Math.round(Math.hypot(b.x - a.x, b.y - a.y)) * PRECO;
    const custo = () => vigas.reduce((s, v) => s + custoViga(nos[v.a], nos[v.b]), 0);
    const dentro = (x, y) => x >= F.xL && x <= F.xR && y >= ROAD - 40 && y <= ROAD + 20;
    const encaixa = (x, y) => [clamp(Math.round(x / GRADE) * GRADE, F.xL, F.xR), clamp(ROAD + Math.round((y - ROAD) / GRADE) * GRADE, ROAD - 40, ROAD + 20)];
    const noEm = (x, y, r) => { let best = -1, bd = r || 7; nos.forEach((n, i) => { const d = Math.hypot(n.x - x, n.y - y); if (d < bd) { bd = d; best = i; } }); return best; };
    const achaNo = (x, y) => nos.findIndex((n) => n.x === x && n.y === y);
    const estrada = (a, b) => nos[a].y === ROAD && nos[b].y === ROAD;

    function iniciar(i, f) {
      F = f; sim = null; arrasto = null; mira = null;
      nos = [{ x: F.xL, y: ROAD, fixo: true }, { x: F.xL, y: ROAD + 20, fixo: true }, { x: F.xR, y: ROAD, fixo: true }, { x: F.xR, y: ROAD + 20, fixo: true }];
      vigas = [];
    }
    function material() {
      return 'Gasto: R$ ' + fmt(custo()) + ' de R$ ' + fmt(F.orcamento) + ' · ' + vigas.length + (vigas.length === 1 ? ' viga' : ' vigas');
    }
    function poeViga(a, b) {
      if (a === b) return 'mesmo';
      if (vigas.some((v) => (v.a === a && v.b === b) || (v.a === b && v.b === a))) return 'repetida';
      const L = Math.hypot(nos[b].x - nos[a].x, nos[b].y - nos[a].y);
      if (L > MAXV + 0.01) return 'longa';
      if (custo() + custoViga(nos[a], nos[b]) > F.orcamento) return 'caro';
      vigas.push({ a, b });
      return null;
    }
    function tiraViga(k) {
      vigas.splice(k, 1);
      // tira os pontos que ficaram soltos (os apoios fixos ficam)
      for (let i = nos.length - 1; i >= 0; i--) {
        if (nos[i].fixo || vigas.some((v) => v.a === i || v.b === i)) continue;
        nos.splice(i, 1);
        for (const v of vigas) { if (v.a > i) v.a--; if (v.b > i) v.b--; }
      }
    }
    function vigaEm(x, y) {
      let best = -1, bd = 3.5;
      vigas.forEach((v, k) => { const a = nos[v.a], b = nos[v.b], d = distSeg(x, y, a.x, a.y, b.x, b.y); if (d < bd) { bd = d; best = k; } });
      return best;
    }
    function toque(tipo, x, y) {
      if (tipo === 'hover') { mira = dentro(x, y) || noEm(x, y) >= 0 ? encaixa(x, y) : null; return; }
      if (tipo === 'down') {
        const i = noEm(x, y);
        if (i >= 0) { arrasto = { de: i, x: nos[i].x, y: nos[i].y }; tocouViga = null; }
        else { arrasto = null; tocouViga = vigaEm(x, y); if (tocouViga < 0) api.msg('Comece a viga num ponto (os quadradinhos nos barrancos ou numa viga já posta).'); }
        return;
      }
      if (tipo === 'move') { if (arrasto) { const [gx, gy] = encaixa(x, y); arrasto.x = gx; arrasto.y = gy; } mira = encaixa(x, y); return; }
      if (tipo === 'up') {
        if (arrasto) {
          const [gx, gy] = encaixa(x, y), de = nos[arrasto.de];
          arrasto = null;
          if (gx === de.x && gy === de.y) return;
          let para = achaNo(gx, gy), novo = false;
          if (para < 0) { nos.push({ x: gx, y: gy, fixo: false }); para = nos.length - 1; novo = true; }
          const erro = poeViga(nos.indexOf(de), para);
          if (erro) {
            if (novo) nos.pop();
            api.SOM.erro();
            api.msg(erro === 'longa' ? 'Viga comprida demais: no máximo ' + MAXV + ' px. Use um ponto no meio.' : erro === 'caro' ? 'Passa do orçamento! Tire alguma viga.' : 'Essa viga já existe.', 'bad');
          } else { api.SOM.clique(); api.msg(F.objetivo); }
        } else if (tocouViga >= 0) {
          const k = vigaEm(x, y);
          if (k === tocouViga) { tiraViga(k); api.SOM.tira(); }
        }
        tocouViga = null;
      }
    }

    /* --- a simulação --- */
    function testar() {
      if (!vigas.length) return 'Ponha pelo menos uma viga antes de testar.';
      const ns = nos.map((n) => ({ x: n.x, y: n.y, vx: 0, vy: 0, fixo: n.fixo, m: M_NO }));
      const vs = vigas.map((v) => {
        const a = ns[v.a], b = ns[v.b], L0 = Math.hypot(b.x - a.x, b.y - a.y), m = L0 * M_PX;
        a.m += m / 2; b.m += m / 2;
        return { a: v.a, b: v.b, L0, estrada: estrada(v.a, v.b), quebrada: false, s: 0 };
      });
      const V = VEICULOS[F.veiculo];
      sim = { ns, vs, t: 0, V, car: { x: 6, y: ROAD, vy: 0, caiu: false, ang: 0, sobre: null }, gotas: [], estilhacos: [], fimT: null, ok: null, tem: caminhoEstrada() };
      return null;
    }
    // existe tabuleiro ligando um barranco ao outro na altura da estrada?
    function caminhoEstrada() {
      const ini = achaNo(F.xL, ROAD), fim = achaNo(F.xR, ROAD), visto = new Set([ini]), fila = [ini];
      while (fila.length) { const i = fila.shift(); if (i === fim) return true; for (const v of vigas) { if (!estrada(v.a, v.b)) continue; const j = v.a === i ? v.b : v.b === i ? v.a : -1; if (j >= 0 && !visto.has(j)) { visto.add(j); fila.push(j); } } }
      return false;
    }
    function passo(h) {
      const { ns, vs, car, V } = sim;
      const gz = G * Math.min(1, sim.t / 0.6); // (o peso entra aos poucos: sem tranco no começo)
      for (const n of ns) { n.fx = 0; n.fy = n.m * gz; }
      for (const v of vs) {
        if (v.quebrada) continue;
        const a = ns[v.a], b = ns[v.b], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6, ux = dx / d, uy = dy / d;
        const f = (E * (d - v.L0)) / v.L0, rv = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy, ft = f + AMORT * rv;
        v.s = Math.abs(f) / FMAX;
        if (v.s > 1) { quebra(v, a, b); continue; }
        a.fx += ft * ux; a.fy += ft * uy; b.fx -= ft * ux; b.fy -= ft * uy;
      }
      // o peso do veículo (espera 1 s parado, enquanto a ponte assenta com o próprio peso)
      car.sobre = null;
      if (!car.caiu) {
        if (sim.t > 1) car.x += V.v * h;
        if (car.x <= F.xL || car.x >= F.xR) { car.y = ROAD; }
        else {
          let achou = null;
          for (const v of vs) {
            if (!v.estrada || v.quebrada) continue;
            const a = ns[v.a], b = ns[v.b], x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x);
            if (car.x >= x0 - 0.01 && car.x <= x1 + 0.01) { achou = v; break; }
          }
          if (achou) {
            const a = ns[achou.a], b = ns[achou.b], t = clamp((car.x - a.x) / (b.x - a.x || 1e-6), 0, 1), W = V.m * G;
            a.fy += W * (1 - t); b.fy += W * t;
            car.y = a.y + (b.y - a.y) * t; car.ang = Math.atan2(b.y - a.y, b.x - a.x); car.sobre = achou;
            if (car.y > ROAD + 30) car.caiu = true; // a ponte afundou demais
          } else car.caiu = true;
        }
      }
      if (car.caiu) {
        car.vy += G * h; car.y += car.vy * h; car.x += V.v * 0.35 * h; car.ang += 1.6 * h;
        if (car.y >= AGUA && sim.fimT == null) splash(car.x);
      }
      for (const n of ns) {
        if (n.fixo) continue;
        n.vx = (n.vx + (n.fx / n.m) * h) * 0.9995; n.vy = (n.vy + (n.fy / n.m) * h) * 0.9995;
        n.x += n.vx * h; n.y += n.vy * h;
      }
    }
    function quebra(v, a, b) {
      v.quebrada = true;
      api.SOM.quebra();
      for (let i = 0; i < 5; i++) sim.estilhacos.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, vx: (Math.random() - 0.5) * 50, vy: -Math.random() * 40, t: 0.8 });
    }
    function splash(x) {
      sim.fimT = sim.t + 1.3;
      api.SOM.splash();
      for (let i = 0; i < 26; i++) sim.gotas.push({ x: x + (Math.random() - 0.5) * 10, y: AGUA, vx: (Math.random() - 0.5) * 70, vy: -40 - Math.random() * 70, t: 1.1 });
    }
    function atualizar(dt) {
      if (!sim || sim.ok != null) { if (sim) particulas(dt); return; }
      const h = dt / SUB;
      for (let i = 0; i < SUB; i++) { passo(h); sim.t += h; }
      particulas(dt);
      const car = sim.car;
      if (!car.caiu && car.x >= F.xR + 18) { sim.ok = true; api.fim(true, custo(), 'O ' + sim.V.nome + ' atravessou! Ponte de R$ ' + fmt(custo()) + '.'); }
      else if (sim.fimT != null && sim.t >= sim.fimT) {
        sim.ok = false;
        api.fim(false, custo(), !sim.tem ? 'Faltou o tabuleiro: ligue os pontos da estrada de um barranco ao outro.' : 'A ponte não aguentou e o ' + sim.V.nome + ' caiu no rio. Vigas vermelhas quebraram: use triângulos (treliça).');
      } else if (sim.t > 25) { sim.ok = false; api.fim(false, custo(), 'O ' + sim.V.nome + ' não conseguiu atravessar.'); }
    }
    function particulas(dt) {
      for (const p of sim.gotas.concat(sim.estilhacos)) { p.vy += G * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.t -= dt; }
      sim.gotas = sim.gotas.filter((p) => p.t > 0 && p.y < LH + 4);
      sim.estilhacos = sim.estilhacos.filter((p) => p.t > 0);
    }
    function parar() { sim = null; }

    /* --- o desenho --- */
    let tempo = 0;
    function desenhar(g) {
      tempo += 1 / 60;
      cenario(g);
      // os pontos da grade onde dá para pôr vigas (só montando)
      if (!sim) for (let x = F.xL; x <= F.xR; x += GRADE) for (let y = ROAD - 40; y <= ROAD + 20; y += GRADE) R(g, x, y, 1, 1, 'rgba(255,255,255,0.28)');
      // a última dica: a solução tracejada por baixo (só montando)
      if (!sim && mostraSolucao) for (const [x1, y1, x2, y2] of F.solucao) tracejado(g, x1, y1, x2, y2, 'rgba(255,236,150,0.75)');
      // as vigas
      const ns = sim ? sim.ns : nos, vs = sim ? sim.vs : vigas.map((v) => ({ a: v.a, b: v.b, estrada: estrada(v.a, v.b), s: 0 }));
      for (const v of vs) {
        if (v.quebrada) continue;
        const a = ns[v.a], b = ns[v.b];
        if (v.estrada) { linha(g, a.x, a.y, b.x, b.y, sim ? corForca(v.s, '#4a505b') : '#4a505b', 3); linha(g, a.x, a.y - 1, b.x, b.y - 1, sim ? corForca(v.s, '#6b717b') : '#6b717b', 1); }
        else linha(g, a.x, a.y, b.x, b.y, sim ? corForca(v.s, '#c98a3c') : '#c98a3c', 2);
      }
      // a viga sendo puxada
      if (arrasto) {
        const de = nos[arrasto.de], L = Math.hypot(arrasto.x - de.x, arrasto.y - de.y), cara = custo() + Math.round(L) * PRECO > F.orcamento;
        const ok = L <= MAXV + 0.01 && !cara;
        linha(g, de.x, de.y, arrasto.x, arrasto.y, ok ? '#ffe08a' : '#ff5a5a', 1);
        R(g, arrasto.x - 1, arrasto.y - 1, 3, 3, ok ? '#ffe08a' : '#ff5a5a');
        if (L > 0.5) { const s = 'R$' + Math.round(L) * PRECO; txt(g, s, Math.min(LW - txtW(s) - 2, arrasto.x + 4), arrasto.y - 8, ok ? '#ffffff' : '#ff8a8a'); }
      } else if (mira && !sim) R(g, mira[0] - 1, mira[1] - 1, 3, 3, 'rgba(255,224,138,0.5)');
      // os pontos (os apoios fixos maiores, com parafuso)
      ns.forEach((n) => {
        if (n.fixo) { R(g, n.x - 2, n.y - 2, 5, 5, '#2a2e35'); R(g, n.x - 1, n.y - 1, 3, 3, '#8a919c'); R(g, n.x, n.y, 1, 1, '#2a2e35'); }
        else { R(g, n.x - 1, n.y - 1, 3, 3, '#f4f1ea'); R(g, n.x, n.y, 1, 1, '#8a6a3a'); }
      });
      veiculo(g);
      if (sim) {
        for (const p of sim.estilhacos) R(g, p.x, p.y, 1, 1, '#ff5a5a');
        for (const p of sim.gotas) R(g, p.x, p.y, 1, 2, p.t > 0.6 ? '#ffffff' : '#a0d8f0');
      }
    }
    function cenario(g) {
      // céu, morros lá longe e duas nuvens
      for (let y = 0; y < AGUA; y++) R(g, 0, y, LW, 1, y < 30 ? '#7ec4ec' : y < 60 ? '#96d0f0' : '#b4def4');
      for (const [x, y, w] of [[30, 20, 26], [176, 30, 32]]) { R(g, x, y, w, 4, '#ffffff'); R(g, x + 4, y - 3, w - 10, 3, '#ffffff'); }
      for (let x = 0; x < LW; x++) { const h = 14 + Math.round(Math.sin(x * 0.05) * 6 + Math.sin(x * 0.13) * 3); R(g, x, ROAD - 6 - h, 1, h + 6, '#9cc4a8'); }
      // o rio (ondinhas andando)
      R(g, 0, AGUA, LW, LH - AGUA, '#2f6fa8');
      for (let y = AGUA + 3; y < LH; y += 5) for (let x = ((y + Math.floor(tempo * 12)) % 12) - 12; x < LW; x += 12) R(g, x, y, 5, 1, '#4a8cc4');
      R(g, 0, AGUA, LW, 1, '#8cc8ec');
      // os dois barrancos: terra, grama em cima e a estrada
      barranco(g, 0, F.xL, true); barranco(g, F.xR, LW, false);
    }
    function barranco(g, x0, x1, esq) {
      for (let x = x0; x < x1; x++) {
        const borda = esq ? x1 - 1 - x : x - x0;
        const fundo = LH, topo = ROAD;
        R(g, x, topo, 1, fundo - topo, borda < 2 ? '#6a4a2e' : '#8a6040');
        if ((x * 7) % 5 === 0) R(g, x, topo + 8 + ((x * 13) % 30), 2, 2, '#6a4a2e');
      }
      R(g, x0, ROAD - 2, x1 - x0, 2, '#4a505b'); R(g, x0, ROAD, x1 - x0, 2, '#5d8a3a');
      for (let x = x0 + 2; x < x1 - 2; x += 8) R(g, x, ROAD - 2, 4, 1, '#f4f1ea');
      if (esq) { R(g, x0 + 2, ROAD - 12, 1, 10, '#8a919c'); R(g, x0, ROAD - 14, 6, 3, '#2a6a3a'); } // uma placa verde
    }
    function veiculo(g) {
      const V = VEICULOS[F.veiculo], car = sim ? sim.car : { x: 6, y: ROAD, ang: 0 };
      if (car.y > LH + 10) return;
      g.save();
      g.translate(Math.round(car.x), Math.round(car.y));
      g.rotate(car.ang || 0);
      if (F.veiculo === 'carro') {
        R(g, -7, -6, 14, 4, '#d8402e'); R(g, -4, -9, 8, 3, '#d8402e'); R(g, -3, -8, 3, 2, '#a8dcf0'); R(g, 1, -8, 2, 2, '#a8dcf0');
        R(g, 6, -5, 1, 1, '#ffe08a'); R(g, -7, -5, 1, 1, '#ff8a8a');
        disco(g, -4, -1, 1, '#1d2026'); disco(g, 4, -1, 1, '#1d2026');
      } else {
        R(g, -11, -11, 15, 8, '#e9ecef'); R(g, -11, -11, 15, 1, '#ffffff'); txt(g, 'TE', -8, -9, '#fe0178');
        R(g, 5, -9, 6, 6, '#f2c14e'); R(g, 7, -8, 3, 2, '#a8dcf0'); R(g, 4, -3, 8, 1, '#3a3f47');
        for (const x of [-8, -3, 7]) disco(g, x, -1, 1, '#1d2026');
      }
      g.restore();
    }
    function dica(n, total) { mostraSolucao = n >= total && total > 0; }
    return { iniciar, atualizar, desenhar, toque, testar, parar, material, dica, sempre: true,
      // (para os testes) monta uma ponte de uma lista de vigas [x1, y1, x2, y2]
      _monta(lista) { iniciar(0, F); for (const [x1, y1, x2, y2] of lista) { let a = achaNo(x1, y1); if (a < 0) { nos.push({ x: x1, y: y1 }); a = nos.length - 1; } let b = achaNo(x2, y2); if (b < 0) { nos.push({ x: x2, y: y2 }); b = nos.length - 1; } vigas.push({ a, b }); } return custo(); },
      _sim: () => sim };
  }

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // linha tracejada de pixels (2 acesos, 2 apagados)
  function tracejado(g, x0, y0, x1, y1, cor) {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0)));
    g.fillStyle = cor;
    for (let i = 0; i <= n; i++) if (i % 4 < 2) g.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), 1, 1);
  }
  const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  function distSeg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, k = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(px - ax - k * dx, py - ay - k * dy);
  }
  // a cor da viga pela força (verde → amarelo → vermelho)
  function corForca(s, base) {
    if (s < 0.25) return base;
    const k = clamp((s - 0.25) / 0.75, 0, 1);
    const r = Math.round(k < 0.5 ? 120 + k * 2 * 135 : 255), gr = Math.round(k < 0.5 ? 220 : 220 - (k - 0.5) * 2 * 190);
    return 'rgb(' + r + ',' + gr + ',60)';
  }
})();
