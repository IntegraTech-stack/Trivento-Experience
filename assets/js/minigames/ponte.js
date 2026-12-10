/* Venti Experience — ENGENHARIA CIVIL · "Ponte" (mesa 1 da Sala 7). Parte comum em comum.js.
   Um vão entre dois barrancos, com o rio embaixo. O jogador escolhe o material na barrinha (madeira, aço ou
   estrada) e liga pontos de apoio com vigas (arrasta de um ponto a outro). Cada viga custa conforme o
   material e a fase tem um orçamento. A estrada (asfalto) só vai na linha do chão e é por onde o carro passa.
   "Testar": a ponte vira uma treliça de molas bem duras (cada viga estica um pouco e aguenta a força máxima
   do seu material); o carro atravessa e o peso dele vai para as vigas embaixo. Viga sobrecarregada vai
   ficando vermelha e quebra; se a ponte cair, o carro cai na água com um splash.
   Fases: vão curto → vão maior → vão maior com caminhão (mais pesado: obriga a misturar aço e madeira).

   ONDE AJUSTAR: os materiais (preço e força) em MATERIAIS; o orçamento, as estrelas (pelo dinheiro que
   sobra) e os tempos de cada fase em FASES. */
(function () {
  'use strict';
  const DL = window.DL, M = DL.MiniEng;
  if (!M) return;
  const { LW, LH } = M, { txt, txtW, linha, disco, R } = M.DES;

  const ROAD = 86, AGUA = 128, GRADE = 10, MAXV = 32;              // px
  const G = 240, E = 150000, AMORT = 14;                          // gravidade, rigidez, amortecimento
  // os materiais: preço por viga (R$) e a força máxima que a viga aguenta antes de quebrar
  const MATERIAIS = {
    madeira: { nome: 'Madeira', preco: 100, fmax: 800, cor: '#9a6634', claro: '#c08850' },
    aco: { nome: 'Aço', preco: 300, fmax: 2400, cor: '#6f86a6', claro: '#a3b6d0' },
    estrada: { nome: 'Estrada', preco: 200, fmax: 1000, cor: '#363b45', claro: '#5d6573' },
  };
  const ORDEM_MAT = ['madeira', 'aco', 'estrada'];
  const M_NO = 0.08, M_PX = 0.002;                                // a massa de cada ponto e de cada px de viga
  const H_PASSO = 1 / 960, MAX_PASSOS = 96;                      // passo fixo da simulação (o resultado não depende dos quadros por segundo)
  const VEICULOS = {
    carro: { m: 2.4, v: 26, w: 14, nome: 'carro' },
    caminhao: { m: 5, v: 20, w: 22, nome: 'caminhão' },
  };
  // pontes que funcionam (para a última dica): tabuleiro de estrada de 20 em 20 e uma treliça de altura h
  // (pratt: montantes em pé e diagonais; warren: zigue-zague; apoios: escoras até os apoios de baixo).
  // Cada viga: [x1, y1, x2, y2, material]; sem material = estrada na linha do chão, madeira no resto.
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
  const matPadrao = (v) => v[4] || (v[1] === ROAD && v[3] === ROAD ? 'estrada' : 'madeira');
  // a mesma ponte com aço só nas vigas escolhidas (as que mais sofrem)
  const comAco = (lista, eAco) => lista.map((v) => v.slice(0, 4).concat([v[4] || (eAco(v) ? 'aco' : matPadrao(v))]));

  /* AS FASES — onde ajustar o orçamento, as estrelas e os tempos:
       orcamento   o limite em R$ (passou dele, o Testar fica desligado)
       nome        o nome da fase no topo da janela ("Ponte 2 · Rio Largo")
       sobra       [quanto precisa sobrar do orçamento: 3 estrelas no jeito antigo, e o que acende a estrela
                   "Dentro do orçamento" no resultado (sobrar pelo menos o segundo valor)] (R$)
       tempo       { ouro, limite } em segundos: bônus de XP cheio até "ouro", caindo até zero em "limite"
     (valores medidos com pontes de teste: só estrada quebra; madeira dá conta do carro; o caminhão quebra
      a ponte só de madeira, a só de aço não cabe no orçamento e a mistura certa passa) */
  const FASES = [
    { nome: 'Riacho', xL: 90, xR: 150, veiculo: 'carro', orcamento: 1400, sobra: [300, 150], tempo: { ouro: 45, limite: 240 },
      objetivo: 'Vão curto: monte uma ponte para o carro atravessar.',
      solucao: pratt(90, 150, 20),
      dicas: [
        'Só a estrada entorta e quebra no meio: ela precisa de apoio por cima ou por baixo.',
        'A madeira é barata e aguenta o carro: monte triângulos de madeira ligando a estrada a pontos mais altos (ou aos apoios de baixo, nos barrancos).',
        'Siga o desenho tracejado, uma viga de cada vez: a que pisca é a próxima, e ela já entra com o material certo. As que você acerta somem do desenho.',
      ] },
    { nome: 'Rio Largo', xL: 70, xR: 170, veiculo: 'carro', orcamento: 2800, sobra: [400, 200], tempo: { ouro: 75, limite: 360 },
      objetivo: 'Vão maior: o carro precisa chegar do outro lado.',
      solucao: warren(70, 170, 30),
      dicas: [
        'Vão maior, forças maiores. No teste, a viga fica amarela e depois vermelha quando chega perto do limite do material.',
        'Uma treliça mais alta (pontos 20 ou 30 acima da estrada) divide melhor o peso. Se uma madeira quebrar, troque só ela por aço: escolha Aço e toque na viga.',
        'Siga o desenho tracejado (zigue-zague de madeira de 30 de altura), uma viga de cada vez: a que pisca é a próxima, já com o material certo.',
      ] },
    { nome: 'Caminhão', xL: 70, xR: 170, veiculo: 'caminhao', orcamento: 4600, sobra: [400, 200], tempo: { ouro: 120, limite: 480 },
      objetivo: 'Agora passa um caminhão, bem mais pesado: misture aço e madeira sem estourar o orçamento.',
      solucao: null, // (preenchida logo abaixo, depois de ver quais vigas mais sofrem)
      dicas: [
        'O caminhão é pesado demais para uma ponte só de madeira, e uma ponte só de aço não cabe no orçamento.',
        'Monte tudo de madeira e teste: veja quais vigas ficam vermelhas e quebram. Troque só essas por aço (escolha Aço e toque na viga).',
        'Siga o desenho tracejado, uma viga de cada vez: a que pisca é a próxima, já com o material certo (azul = aço, só onde a força é maior).',
      ] },
  ];
  // fase difícil: zigue-zague de 30 com escoras; aço só nas 8 vigas que passam da força da madeira com o
  // caminhão (medido: as diagonais e o banzo de cima do meio, e as escoras). R$ 4.200: 3 estrelas.
  const ACO_F3 = ['90,86,100,56', '100,56,110,86', '100,56,120,56', '120,56,140,56', '130,86,140,56', '140,56,150,86', '70,106,90,86', '170,106,150,86'];
  FASES[2].solucao = comAco(warren(70, 170, 30, true), (v) => ACO_F3.indexOf(v.slice(0, 4).join(',')) >= 0);
  // (conferência) a solução de cada dica tem que dar para montar de verdade: vigas de até MAXV px, nos pontos
  // da grade, e estrada só na linha do chão. Uma solução impossível de montar deixaria a última dica inútil.
  FASES.forEach((f, i) => f.solucao.forEach((v) => {
    const L = Math.hypot(v[2] - v[0], v[3] - v[1]), m = matPadrao(v);
    if (L > MAXV + 0.01 || (m === 'estrada' && (v[1] !== ROAD || v[3] !== ROAD)) || [v[0], v[2]].some((x) => x < f.xL || x > f.xR || x % GRADE))
      console.error('ponte.js: a solução da dica da fase ' + (i + 1) + ' tem uma viga que não dá para montar:', v);
  }));
  for (const f of FASES) f.estrelas = [f.orcamento - f.sobra[0], f.orcamento - f.sobra[1]]; // (até quanto gastar: [muito econômico, econômico])

  M.registrar({
    id: 'ponte', curso: 'Engenharia Civil', curto: 'CIVIL', cor: '#f29a2e', acao: 'Construir a ponte', titulo: 'Ponte',
    conceito: 'Aço aguenta mais, mas custa mais: o engenheiro usa cada material onde ele é necessário, em triângulos (treliças), que não se deformam.',
    ajuda: 'Escolha o material e arraste de um ponto a outro. Toque numa viga para trocar pelo material escolhido (ou para tirar, se já for dele).',
    intro: {
      titulo: 'Você é o engenheiro da obra.',
      texto: 'O carro precisa atravessar o vão do rio. Monte uma ponte que aguente o peso, gastando o mínimo do orçamento.',
      monte: 'Escolha madeira, aço ou estrada e arraste de um ponto a outro para pôr cada viga.',
      teste: 'Aperte Testar: o carro passa por cima e a ponte não pode quebrar. São 3 níveis: fácil, médio e difícil.',
      dica: 'Triângulos não se deformam: monte treliças. Se travar, o botão Dica mostra a solução aos poucos.',
    },
    vitoria: 'A PONTE AGUENTOU!', // (a faixa que passa na tela quando vence)
    fases: FASES,
    // as linhas do resultado (a do meio, "Velocidade", é da janela): a ponte aguentou e o gasto
    resultado: ({ f, uso, info }) => [
      { icone: 'ponte', nome: 'Ponte aguentou', valor: (info && info.veiculo) || 'sim', ok: true },
      { icone: 'dinheiro', nome: 'Dentro do orçamento', valor: 'R$ ' + fmt(uso), ok: uso <= f.estrelas[1] },
    ],
    criar,
  });

  function criar(api) {
    let F = null, nos = [], vigas = [], sim = null, arrasto = null, mira = null, tocouViga = null, mostraSolucao = false, mat = 'madeira';
    const custo = () => vigas.reduce((s, v) => s + MATERIAIS[v.mat].preco, 0);
    const dentro = (x, y) => x >= F.xL && x <= F.xR && y >= ROAD - 40 && y <= ROAD + 20;
    const encaixa = (x, y) => [clamp(Math.round(x / GRADE) * GRADE, F.xL, F.xR), clamp(ROAD + Math.round((y - ROAD) / GRADE) * GRADE, ROAD - 40, ROAD + 20)];
    const noEm = (x, y, r) => { let best = -1, bd = r || 7; nos.forEach((n, i) => { const d = Math.hypot(n.x - x, n.y - y); if (d < bd) { bd = d; best = i; } }); return best; };
    const achaNo = (x, y) => nos.findIndex((n) => n.x === x && n.y === y);
    const noChao = (a, b) => nos[a].y === ROAD && nos[b].y === ROAD;

    function iniciar(i, f) {
      F = f; sim = null; arrasto = null; mira = null;
      nos = [{ x: F.xL, y: ROAD, fixo: true }, { x: F.xL, y: ROAD + 20, fixo: true }, { x: F.xR, y: ROAD, fixo: true }, { x: F.xR, y: ROAD + 20, fixo: true }];
      vigas = [];
      mat = 'madeira';
      paleta();
    }
    // os materiais (os botões da janela, ui-minigame.js): escolher um deixa ele marcado
    let sugAtual = null; // (o material da próxima viga do guia: o botão dele pisca)
    const AVISO_MAT = {
      estrada: 'Estrada: só na linha do chão, ligando um barranco ao outro. É por onde o carro passa.',
      aco: 'Aço: aguenta muito, mas custa caro. Use onde a ponte mais sofre.',
      madeira: 'Madeira: barata, mas aguenta pouco.',
    };
    function paleta() {
      api.ferramentas(ORDEM_MAT.map((k) => {
        const m = MATERIAIS[k];
        return { id: k, nome: m.nome, sub: 'R$ ' + m.preco, cor: m.cor, claro: m.claro, forma: 'barra', sel: mat === k,
          sugere: () => sugAtual === k && mat !== k,
          acao: () => { mat = k; api.SOM.clique(); paleta(); api.msg(AVISO_MAT[k]); } };
      }));
      ultimaSug = undefined; // (o desenho volta a marcar o material sugerido)
    }
    function material() {
      const n = (k) => vigas.filter((v) => v.mat === k).length;
      return vigas.length + (vigas.length === 1 ? ' viga' : ' vigas') + (vigas.length ? ': ' + ORDEM_MAT.filter((k) => n(k)).map((k) => n(k) + ' ' + MATERIAIS[k].nome.toLowerCase()).join(', ') : '');
    }
    // o orçamento no topo do painel (o comum desenha a barra)
    function medidor() { const g = custo(); return { rotulo: 'Orçamento', valor: 'R$ ' + fmt(g) + ' / R$ ' + fmt(F.orcamento), frac: g / F.orcamento, estourou: g > F.orcamento }; }
    function podeTestar() { return custo() > F.orcamento ? 'Orçamento estourado: tire ou troque alguma viga para poder testar.' : null; }
    function poeViga(a, b) {
      if (a === b) return 'mesmo';
      if (vigas.some((v) => (v.a === a && v.b === b) || (v.a === b && v.b === a))) return 'repetida';
      const L = Math.hypot(nos[b].x - nos[a].x, nos[b].y - nos[a].y);
      if (L > MAXV + 0.01) return 'longa';
      if (mat === 'estrada' && !noChao(a, b)) return 'estrada';
      vigas.push({ a, b, mat });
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
          // (com o guia da última dica) uma viga do desenho já entra com o material certo
          const gd = guia(), doDesenho = gd && gd.falta.find((f) => f.k === chave(de.x, de.y, gx, gy));
          if (doDesenho && doDesenho.mt !== mat) { mat = doDesenho.mt; paleta(); }
          const erro = poeViga(nos.indexOf(de), para);
          if (erro) {
            if (novo) nos.pop();
            api.SOM.erro();
            api.msg({ longa: 'Viga comprida demais: no máximo ' + MAXV + ' px. Use um ponto no meio.', estrada: 'A estrada só vai na linha do chão (na altura do asfalto), de um barranco ao outro.', repetida: 'Essa viga já existe.', mesmo: '' }[erro], 'bad');
          } else { api.SOM.clique(); avisaOrcamento(); }
        } else if (tocouViga >= 0) {
          const k = vigaEm(x, y);
          if (k === tocouViga) {
            const v = vigas[k];
            // outro material escolhido: troca; o mesmo: tira
            if (v.mat !== mat && !(mat === 'estrada' && !noChao(v.a, v.b))) { v.mat = mat; api.SOM.clique(); avisaOrcamento('Viga trocada por ' + MATERIAIS[mat].nome.toLowerCase() + '.'); }
            else { tiraViga(k); api.SOM.tira(); avisaOrcamento(); }
          }
        }
        tocouViga = null;
      }
    }
    /* A última dica vira um guia: o desenho da solução, e a próxima viga (que começa num ponto que já existe)
       piscando com o nome do material. Arrastar uma viga do desenho já usa o material certo dela. */
    const chave = (x1, y1, x2, y2) => (x1 < x2 || (x1 === x2 && y1 <= y2) ? [x1, y1, x2, y2] : [x2, y2, x1, y1]).join(',');
    function guia() {
      if (!mostraSolucao || !F.solucao) return null;
      const feitas = new Map();
      for (const v of vigas) { const a = nos[v.a], b = nos[v.b]; feitas.set(chave(a.x, a.y, b.x, b.y), v.mat); }
      const falta = [];
      for (const v of F.solucao) { const k = chave(v[0], v[1], v[2], v[3]), mt = matPadrao(v); if (feitas.get(k) !== mt) falta.push({ v, mt, k, errada: feitas.has(k) }); }
      // a próxima: primeiro a estrada (da esquerda para a direita), depois o resto, sempre saindo de um ponto que já existe
      const existe = (x, y) => achaNo(x, y) >= 0;
      const pode = falta.filter((f) => f.errada || existe(f.v[0], f.v[1]) || existe(f.v[2], f.v[3]));
      pode.sort((p, q) => (p.mt === 'estrada' ? 0 : 1) - (q.mt === 'estrada' ? 0 : 1) || Math.min(p.v[0], p.v[2]) - Math.min(q.v[0], q.v[2]) || Math.max(p.v[1], p.v[3]) - Math.max(q.v[1], q.v[3]));
      let prox = pode[0] || null;
      if (prox && !prox.errada && !existe(prox.v[0], prox.v[1])) prox = Object.assign({}, prox, { v: [prox.v[2], prox.v[3], prox.v[0], prox.v[1]] }); // começa na ponta que existe
      return { falta, prox };
    }
    function msgGuia() {
      const g = guia();
      if (!g) return false;
      if (custo() > F.orcamento) return false;
      if (!g.falta.length) api.msg('Pronto: a ponte do desenho está montada. Toque em Testar!', 'ok');
      else if (g.prox && g.prox.errada) api.msg('Troque a viga que pisca por ' + MATERIAIS[g.prox.mt].nome.toLowerCase() + ': escolha ' + MATERIAIS[g.prox.mt].nome + ' e toque nela. Faltam ' + g.falta.length + '.');
      else if (g.prox) api.msg('Próxima: ' + MATERIAIS[g.prox.mt].nome.toLowerCase() + ', arrastando do ponto que pisca até o fim da linha que pisca. Faltam ' + g.falta.length + '.');
      return true;
    }
    function avisaOrcamento(texto) {
      if (!texto && msgGuia()) return;
      if (custo() > F.orcamento) api.msg('Passou do orçamento em R$ ' + fmt(custo() - F.orcamento) + '. Tire ou troque alguma viga.', 'bad');
      else api.msg(texto || F.objetivo);
    }

    /* --- a simulação --- */
    function testar() {
      if (!vigas.length) return 'Ponha pelo menos uma viga antes de testar.';
      const bloq = podeTestar(); if (bloq) return bloq;
      const ns = nos.map((n) => ({ x: n.x, y: n.y, vx: 0, vy: 0, fixo: n.fixo, m: M_NO }));
      const vs = vigas.map((v) => {
        const a = ns[v.a], b = ns[v.b], L0 = Math.hypot(b.x - a.x, b.y - a.y), m = L0 * M_PX;
        a.m += m / 2; b.m += m / 2;
        return { a: v.a, b: v.b, L0, mat: v.mat, fmax: MATERIAIS[v.mat].fmax, estrada: v.mat === 'estrada', quebrada: false, s: 0, pico: 0 };
      });
      const V = VEICULOS[F.veiculo];
      sim = { ns, vs, t: 0, V, car: { x: 6, y: ROAD, vy: 0, caiu: false, ang: 0, sobre: null }, gotas: [], estilhacos: [], fimT: null, ok: null, tem: caminhoEstrada() };
      return null;
    }
    // existe estrada ligando um barranco ao outro?
    function caminhoEstrada() {
      const ini = achaNo(F.xL, ROAD), fim = achaNo(F.xR, ROAD), visto = new Set([ini]), fila = [ini];
      while (fila.length) { const i = fila.shift(); if (i === fim) return true; for (const v of vigas) { if (v.mat !== 'estrada') continue; const j = v.a === i ? v.b : v.b === i ? v.a : -1; if (j >= 0 && !visto.has(j)) { visto.add(j); fila.push(j); } } }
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
        v.s = Math.abs(f) / v.fmax;
        if (Math.abs(f) > v.pico) v.pico = Math.abs(f);
        if (v.s > 1) { quebra(v, a, b); continue; }
        if (v.s > 0.8 && !v.rangeu && sim.t - (sim.rangeuEm || -1) > 0.25) { v.rangeu = true; sim.rangeuEm = sim.t; api.SOM.rangido(); }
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
      for (let i = 0; i < 5; i++) sim.estilhacos.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, vx: (Math.random() - 0.5) * 50, vy: -Math.random() * 40, t: 0.8, cor: MATERIAIS[v.mat].claro });
    }
    function splash(x) {
      sim.fimT = sim.t + 1.3;
      api.SOM.splash();
      for (let i = 0; i < 26; i++) sim.gotas.push({ x: x + (Math.random() - 0.5) * 10, y: AGUA, vx: (Math.random() - 0.5) * 70, vy: -40 - Math.random() * 70, t: 1.1 });
    }
    function atualizar(dt) {
      if (!sim || sim.ok != null) { if (sim) particulas(dt); api.SOM.motor(false); return; }
      // passo fixo: o mesmo resultado num computador rápido e num celular lento (a ponte no limite não pode
      // passar num e quebrar no outro, nem a solução da dica falhar)
      sim.acc = Math.min((sim.acc || 0) + dt, MAX_PASSOS * H_PASSO);
      while (sim.acc >= H_PASSO) { passo(H_PASSO); sim.t += H_PASSO; sim.acc -= H_PASSO; }
      particulas(dt);
      const car = sim.car, sobra = F.orcamento - custo(), pesado = F.veiculo === 'caminhao';
      // os sons do veículo: a buzina antes de sair, o motor enquanto anda (acelerando na saída), parado se cair
      if (!sim.buzinou && sim.t > 0.35) { sim.buzinou = true; api.SOM.buzina(pesado); }
      if (car.caiu || sim.t < 0.9) api.SOM.motor(false);
      else api.SOM.motor(true, (pesado ? 0.1 : 0.45) + Math.min(0.35, (sim.t - 0.9) * 0.5));
      if (!car.caiu && car.x >= F.xR + 18) { sim.ok = true; api.SOM.motor(false); api.SOM.buzina(pesado); api.fim(true, custo(), 'O ' + sim.V.nome + ' atravessou! Sobrou R$ ' + fmt(sobra) + ' do orçamento.', { veiculo: sim.V.nome }); }
      else if (sim.fimT != null && sim.t >= sim.fimT) {
        sim.ok = false;
        const quebrou = sim.vs.filter((v) => v.quebrada), soMadeira = quebrou.length && quebrou.every((v) => v.mat === 'madeira');
        api.fim(false, custo(), !sim.tem ? 'Faltou a estrada: ligue os pontos da linha do chão de um barranco ao outro, com o material Estrada.'
          : 'A ponte não aguentou e o ' + sim.V.nome + ' caiu no rio. ' + (soMadeira ? 'Quebraram vigas de madeira: reforce com aço onde ficou vermelho, ou faça mais triângulos.' : 'As vigas vermelhas quebraram: use triângulos (treliça) e aço onde a força é maior.'));
      } else if (sim.t > 25) { sim.ok = false; api.fim(false, custo(), 'O ' + sim.V.nome + ' não conseguiu atravessar.'); }
    }
    function particulas(dt) {
      for (const p of sim.gotas.concat(sim.estilhacos)) { p.vy += G * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.t -= dt; }
      sim.gotas = sim.gotas.filter((p) => p.t > 0 && p.y < LH + 4);
      sim.estilhacos = sim.estilhacos.filter((p) => p.t > 0);
    }
    function parar() { sim = null; api.SOM.motor(false); }

    /* --- o desenho --- */
    let tempo = 0, ultimaSug;
    function desenhaViga(g, a, b, m, s, quebrada) {
      if (quebrada) return;
      const M2 = MATERIAIS[m];
      if (m === 'estrada') { linha(g, a.x, a.y, b.x, b.y, corForca(s, M2.cor), 3); linha(g, a.x, a.y - 1, b.x, b.y - 1, corForca(s, M2.claro), 1); }
      else if (m === 'aco') { linha(g, a.x, a.y, b.x, b.y, corForca(s, M2.cor), 2); linha(g, a.x, a.y, b.x, b.y, corForca(s, M2.claro), 1); }
      else linha(g, a.x, a.y, b.x, b.y, corForca(s, M2.cor), 2);
    }
    function desenhar(g) {
      tempo += 1 / 60;
      cenario(g);
      // os pontos da grade onde dá para pôr vigas (só montando)
      if (!sim) for (let x = F.xL; x <= F.xR; x += GRADE) for (let y = ROAD - 40; y <= ROAD + 20; y += GRADE) R(g, x, y, 1, 1, 'rgba(255,255,255,0.28)');
      // a última dica: a solução tracejada por baixo, na cor de cada material (só montando)
      const gd = !sim ? guia() : null;
      if (gd) {
        for (const f of gd.falta) tracejado(g, f.v[0], f.v[1], f.v[2], f.v[3], COR_GUIA[f.mt]);
        const p = gd.prox, pisca = (tempo * 2.4) % 1 < 0.6;
        if (p) {
          const v = p.v, c = COR_GUIA[p.mt];
          if (pisca) { linha(g, v[0], v[1], v[2], v[3], 'rgba(20,22,30,0.7)', 3); linha(g, v[0], v[1], v[2], v[3], c, 1); }
          R(g, v[0] - 3, v[1] - 3, 7, 7, pisca ? '#ffe08a' : 'rgba(255,224,138,0.35)'); R(g, v[0] - 2, v[1] - 2, 5, 5, '#1d2026'); R(g, v[0] - 1, v[1] - 1, 3, 3, '#ffe08a');
          const nm = MATERIAIS[p.mt].nome.toUpperCase(), mx = Math.round((v[0] + v[2]) / 2 - txtW(nm) / 2), my = Math.min(v[1], v[3]) - 10;
          R(g, mx - 2, my - 3, txtW(nm) + 4, 9, 'rgba(20,22,30,0.8)'); txt(g, nm, mx, my, c);
        }
      }
      // a barrinha: o material da próxima viga do guia pisca
      const sug = gd && gd.prox ? gd.prox.mt : null;
      if (sug !== ultimaSug) { ultimaSug = sug; sugAtual = sug; }
      // as vigas, na cor do material (no teste, vão ficando vermelhas com o esforço)
      const ns = sim ? sim.ns : nos;
      if (sim) for (const v of sim.vs) desenhaViga(g, ns[v.a], ns[v.b], v.mat, v.s, v.quebrada);
      else for (const v of vigas) desenhaViga(g, ns[v.a], ns[v.b], v.mat, 0, false);
      // a viga sendo puxada (com o preço do material)
      if (arrasto) {
        const de = nos[arrasto.de], L = Math.hypot(arrasto.x - de.x, arrasto.y - de.y), preco = MATERIAIS[mat].preco;
        const naLinha = de.y === ROAD && arrasto.y === ROAD, ok = L <= MAXV + 0.01 && (mat !== 'estrada' || naLinha), cara = custo() + preco > F.orcamento;
        const cor = !ok ? '#ff5a5a' : cara ? '#ffb02e' : '#ffe08a';
        linha(g, de.x, de.y, arrasto.x, arrasto.y, cor, 1);
        R(g, arrasto.x - 1, arrasto.y - 1, 3, 3, cor);
        if (L > 0.5) { const t = 'R$' + preco; txt(g, t, Math.min(LW - txtW(t) - 2, arrasto.x + 4), arrasto.y - 8, ok && !cara ? '#ffffff' : '#ff8a8a'); }
      } else if (mira && !sim) R(g, mira[0] - 1, mira[1] - 1, 3, 3, 'rgba(255,224,138,0.5)');
      // os pontos (os apoios fixos maiores, com parafuso)
      ns.forEach((n) => {
        if (n.fixo) { R(g, n.x - 2, n.y - 2, 5, 5, '#2a2e35'); R(g, n.x - 1, n.y - 1, 3, 3, '#8a919c'); R(g, n.x, n.y, 1, 1, '#2a2e35'); }
        else { R(g, n.x - 1, n.y - 1, 3, 3, '#f4f1ea'); R(g, n.x, n.y, 1, 1, '#8a6a3a'); }
      });
      veiculo(g);
      if (sim) {
        for (const p of sim.estilhacos) R(g, p.x, p.y, 1, 1, p.cor || '#ff5a5a');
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
    // o carro e o caminhão (sprites de pixel art lá embaixo, em VEIC): rodas girando conforme andam, a carroceria
    // balançando na suspensão, a sombra no chão e a fumacinha do escapamento
    function veiculo(g) {
      const car = sim ? sim.car : { x: 6, y: ROAD, ang: 0 };
      if (car.y > LH + 10) return;
      const V0 = VEIC[F.veiculo] || VEIC.carro, corpo = spriteV(F.veiculo, V0.corpo);
      const anda = !!sim && sim.t > 1 && !car.caiu && sim.ok == null, q = anda ? Math.floor(car.x / 2) % 2 : 0;
      const roda = spriteV('roda' + q, RODA[q]);
      const pula = anda && Math.floor(car.x / 3) % 4 === 0 ? -1 : 0;
      const w = corpo.width, ox = -Math.floor(w / 2), oy = -(V0.eixo + 2);
      if (!car.caiu) { g.fillStyle = 'rgba(20,16,24,0.32)'; g.fillRect(Math.round(car.x) + ox + 1, Math.round(car.y) + 1, w - 2, 1); }
      g.save();
      g.translate(Math.round(car.x), Math.round(car.y));
      const ang = Math.abs(car.ang || 0) < 0.04 ? 0 : car.ang; // (quase reto: fica reto, sem serrilhar)
      if (ang) g.rotate(ang);
      g.drawImage(corpo, ox, oy + pula);
      for (const rx of V0.rodas) g.drawImage(roda, ox + rx - 2, oy + V0.eixo - 2);
      if (sim && !car.caiu && sim.ok == null) {
        const f = (sim.t * (anda ? 6 : 2.5)) % 1;
        for (let i = 0; i < 3; i++) {
          const k = f + i;
          g.globalAlpha = Math.max(0, 0.55 - k * 0.17); g.fillStyle = '#d8dde3';
          g.fillRect(ox - 2 - Math.round(k * 3), oy + V0.eixo - 2 - Math.round(k * 1.5), k > 1.5 ? 3 : 2, 2);
        }
        g.globalAlpha = 1;
      }
      g.restore();
    }
    function dica(n, total) { mostraSolucao = n >= total && total > 0; if (mostraSolucao) msgGuia(); }
    return { iniciar, atualizar, desenhar, toque, testar, parar, material, medidor, podeTestar, dica, retomar: paleta, sempre: true,
      // (para os testes) monta uma ponte de uma lista de vigas [x1, y1, x2, y2, material?]
      _monta(lista) { iniciar(0, F); for (const v of lista) { const [x1, y1, x2, y2] = v; let a = achaNo(x1, y1); if (a < 0) { nos.push({ x: x1, y: y1 }); a = nos.length - 1; } let b = achaNo(x2, y2); if (b < 0) { nos.push({ x: x2, y: y2 }); b = nos.length - 1; } vigas.push({ a, b, mat: matPadrao(v) }); } return custo(); },
      _sim: () => sim, _mat: () => MATERIAIS, _guia: () => guia() };
  }

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* OS VEÍCULOS em pixel art (cada letra é uma cor de PAL_V; '.' = vazio), virados para a direita.
     eixo: a linha do meio das rodas (o chão fica 2 px abaixo); rodas: o x do meio de cada roda */
  const PAL_V = { k: '#1b1422', r: '#d8402e', R: '#9e2a1f', p: '#ff7a5c', a: '#a8dcf0', A: '#6aa8c8', h: '#3a2417', s: '#f2c8a0',
    y: '#ffe08a', t: '#ff4a4a', z: '#8a919c', Z: '#3a3f47', w: '#ffffff', x: '#e9ecef', Y: '#f2c14e', O: '#c99a2e', m: '#fe0178', l: '#fff6c8' };
  const VEIC = {
    carro: { eixo: 9, rodas: [4, 13], corpo: [
      '......kkkkkkk.....',
      '.....kpppppppk....',
      '....kraaakahhak...',
      '...kraaaakasaaak..',
      '.kkrrrrrrrrrrrrkk.',
      'ktppppppppRpppppyk',
      'ktrrrrrrrrRrrkrryk',
      'kzRRRRRRRRRRRRRRzk',
      '.kkkkkkkkkkkkkkkk.',
    ] },
    caminhao: { eixo: 10, rodas: [4, 9, 21], corpo: [
      'kkkkkkkkkkkkkkkk..........',
      'kwwwwwwwwwwwwwwk..........',
      'kwxxmmmxmmmxxxwk..kkkkk...',
      'kwxxxmxxmxxxxxwk.kYYYYYk..',
      'kwxxxmxxmmxxxxwk.kYaaaAYk.',
      'kwxxxmxxmxxxxxwkkYYaaaAYk.',
      'kwxxxmxxmmmxxxwkYYYYYYYYYk',
      'kwwwwwwwwwwwwwwkYOOOOOOOlk',
      'kkkkkkkkkkkkkkkkkzzzzzzzzk',
      '.kZZZZZZZZZZZZZZZZZZZZZZk.',
      '..kkkkkkkkkkkkkkkkkkkkkk..',
    ] },
  };
  // a roda em 2 quadros (o raio claro troca de lugar: parece girar)
  const RODA = [['.kkk.', 'kZzZk', 'kzwzk', 'kZzZk', '.kkk.'], ['.kkk.', 'kzZzk', 'kZwZk', 'kzZzk', '.kkk.']];
  const SPR_V = {};
  function spriteV(chave, linhas) {
    if (SPR_V[chave]) return SPR_V[chave];
    const h = linhas.length, w = linhas[0].length, c = DL.mk(w, h), g = c.getContext('2d');
    linhas.forEach((l, y) => { for (let x = 0; x < w; x++) { const cor = PAL_V[l[x]]; if (cor) { g.fillStyle = cor; g.fillRect(x, y, 1, 1); } } });
    return (SPR_V[chave] = c);
  }
  // a cor de cada material no guia (bem visível no céu claro e na água)
  const COR_GUIA = { madeira: '#ffb35a', aco: '#7fc0ff', estrada: '#ffffff' };
  // linha tracejada de pixels com contorno escuro (3 acesos, 2 apagados)
  function tracejado(g, x0, y0, x1, y1, cor) {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0))), pts = [];
    for (let i = 0; i <= n; i++) if (i % 5 < 3) pts.push([Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n)]);
    g.fillStyle = 'rgba(20,22,30,0.55)';
    for (const [x, y] of pts) g.fillRect(x - 1, y - 1, 3, 3);
    g.fillStyle = cor;
    for (const [x, y] of pts) g.fillRect(x, y, 1, 1);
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
