/* Venti Experience — ENGENHARIA MECÂNICA · "Engrenagens" (mesa 3 da Sala 7). Parte comum em comum.js.
   De um lado, um motor que gira; do outro, uma esteira com caixas. O jogador coloca engrenagens pequenas,
   médias e grandes em pinos fixos numa placa (inclusive no eixo do motor e no eixo da esteira). Engrenagens
   que se encostam giram juntas, em sentidos opostos.
   A esteira precisa girar no SENTIDO certo e numa VELOCIDADE dentro da faixa pedida (o velocímetro mostra a
   faixa verde). Numa fila simples, só a primeira e a última engrenagem mudam a velocidade (as do meio só
   passam o movimento e trocam o sentido): v = giro do motor × raio do motor ÷ raio da saída.
   "Testar": tudo gira. Velocidade errada, as caixas caem da esteira; sentido errado, voltam e caem; duas
   engrenagens que se atrapalham (encostadas demais, ou uma volta que obriga a girar para os dois lados)
   travam: tremem e param.
   Fases: só velocidade → velocidade e sentido → mais pinos e poucas engrenagens.
   (Os pinos de cada fase foram calculados para ter uma montagem certa e outras que giram, mas erradas.) */
(function () {
  'use strict';
  const DL = window.DL, M = DL.MiniEng;
  if (!M) return;
  const { LW } = M, { txt, txtW, linha, disco, R } = M.DES;

  const RAIO = { P: 10, M: 15, G: 20 }, NOME = { P: 'Pequena', M: 'Média', G: 'Grande' };
  const TOL = 1.5, W0 = -2.4, ROLO = 6, ESTEIRA_FIM = 226; // folga do encaixe (px), giro do motor (rad/s, anti-horário)
  // pinos: [x, y]; o 1º é o eixo do motor e o 2º o eixo da esteira
  // ONDE AJUSTAR: nome = o nome da fase no topo; faixa = velocidade aceita; estoque = engrenagens disponíveis;
  // estrelas = [engrenagens de uma montagem muito econômica, econômica] (referência: as estrelas do resultado
  // vêm da velocidade e de não errar nenhum teste); tempo = { ouro, limite } em segundos (bônus de XP)
  const FASES = [
    { nome: 'Esteira Lenta', faixa: [8, 12], sentido: 0, estoque: { P: 2, M: 2, G: 2 }, estrelas: [4, 5], tempo: { ouro: 25, limite: 150 },
      objetivo: 'A esteira leva caixas pesadas: ela precisa girar devagar (faixa verde do velocímetro).',
      solucao: ['P', 'M', 'G', 'M'],
      dicas: [
        'Pequena girando uma grande: a grande gira devagar. Grande girando uma pequena: a pequena gira rápido.',
        'Para a esteira ir devagar, a engrenagem do motor tem que ser menor que a da esteira. As do meio só precisam encostar.',
        'Veja os tamanhos tracejados em cada pino (P pequena, M média, G grande).',
      ],
      pinos: [[36, 100], [121.8, 62.3], [65.5, 94.8], [95.9, 77.3]] },
    { nome: 'Para a Direita', faixa: [17, 23], sentido: 1, estoque: { P: 2, M: 3, G: 2 }, estrelas: [4, 5], tempo: { ouro: 45, limite: 240 },
      objetivo: 'Agora a esteira tem que andar para a direita (até o caixote) e na faixa verde.',
      solucao: ['G', 'M', 'M', 'M', null, null, null],
      dicas: [
        'Cada engrenagem a mais na fila inverte o sentido. Conte quantas existem do motor até a esteira.',
        'Há dois caminhos de pinos até a esteira, um com mais engrenagens que o outro: só um deles faz a esteira andar para a direita.',
        'Veja os tamanhos tracejados em cada pino (P pequena, M média, G grande).',
      ],
      pinos: [[36, 100], [112, 64], [70.7, 95.4], [100.5, 91.7], [57.2, 78.8], [87, 82.7], [116.4, 88.6]] },
    { nome: 'Muitos Pinos', faixa: [26, 32], sentido: 1, estoque: { P: 2, M: 1, G: 1 }, estrelas: [4, 4], tempo: { ouro: 60, limite: 300 },
      objetivo: 'Mais pinos e só 4 engrenagens: ache um caminho rápido até a esteira.',
      solucao: ['G', 'P', 'M', 'P', null, null, null, null],
      dicas: [
        'Rápido pede grande girando pequena. Só há uma grande: ela fica melhor no motor.',
        'Na esteira vai uma pequena. Depois, ache 2 pinos no meio onde as engrenagens que sobraram encostem nas duas.',
        'Veja os tamanhos tracejados em cada pino (P pequena, M média, G grande).',
      ],
      pinos: [[36, 100], [100, 70], [66.3, 82.5], [81.4, 62.6], [66, 100], [95, 107.8], [118.1, 98.2], [88.7, 92.3]] },
  ];

  M.registrar({
    id: 'engrenagens', curso: 'Engenharia Mecânica', curto: 'MECÂNICA', cor: '#4a7ac8', acao: 'Montar as engrenagens', titulo: 'Engrenagens',
    conceito: 'Engrenagem grande movida por uma pequena gira mais devagar, mas com mais força (relação de transmissão).',
    ajuda: 'Escolha o tamanho e toque num pino para pôr a engrenagem. Toque de novo para tirar.',
    intro: {
      titulo: 'Você é o engenheiro da oficina.',
      texto: 'A esteira leva as caixas da fábrica. Ligue o motor até a esteira com engrenagens para ela girar do jeito certo.',
      monte: 'Escolha o tamanho da engrenagem e toque num pino para colocá-la. Toque de novo para tirar.',
      teste: 'Aperte Testar: a esteira precisa girar no sentido certo e na velocidade da faixa verde. São 3 níveis: fácil, médio e difícil.',
      dica: 'Engrenagens encostadas giram em sentidos opostos. A grande movida pela pequena gira mais devagar, com mais força.',
    },
    vitoria: 'FUNCIONOU!', // (a faixa que passa na tela quando vence)
    fases: FASES,
    // as linhas do resultado (a do meio, "Velocidade", é da janela): as caixas entregues e os testes que falharam
    resultado: ({ info, falhas }) => [
      { icone: 'engrenagem', nome: 'Engrenagens certas', valor: (info ? info.caixas : 3) + '/3', ok: true },
      { icone: 'coracao', nome: 'Sem erros', valor: falhas ? falhas + (falhas === 1 ? ' erro' : ' erros') : 'perfeito!', ok: !falhas },
    ],
    criar,
  });

  function criar(api) {
    let F = null, pinos = [], estoque = null, sel = 'M', sim = null, mira = -1, tempo = 0, mostraSolucao = false;
    const usadas = () => pinos.filter((p) => p.g).length;
    const pinoEm = (x, y) => { let best = -1, bd = 9; pinos.forEach((p, i) => { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = i; } }); return best; };

    function iniciar(i, f) {
      F = f; sim = null; mira = -1;
      pinos = f.pinos.map(([x, y], k) => ({ x, y, g: null, papel: k === 0 ? 'motor' : k === 1 ? 'saida' : null, ang: 0 }));
      estoque = Object.assign({}, f.estoque);
      sel = estoque.M > 0 ? 'M' : 'P';
      paleta();
    }
    // os tamanhos (os botões da janela, ui-minigame.js), com quantas ainda sobram de cada
    function paleta() {
      api.ferramentas(['P', 'M', 'G'].map((k) => ({ id: k, nome: NOME[k], sub: '×' + estoque[k], cor: '#aab1bb', claro: '#6b717b',
        forma: 'disco', raio: k === 'P' ? 2 : k === 'M' ? 3 : 4, sel: sel === k, ativo: !!estoque[k],
        acao: () => { sel = k; api.SOM.clique(); paleta(); } })));
    }
    function material() { return 'Engrenagens: ' + usadas() + ' · faixa verde: ' + F.faixa[0] + ' a ' + F.faixa[1] + (F.sentido ? ' · para a direita' : ''); }
    function toque(tipo, x, y) {
      if (tipo === 'hover' || tipo === 'move') { mira = pinoEm(x, y); return; }
      if (tipo !== 'up') return;
      const i = pinoEm(x, y);
      if (i < 0) return;
      const p = pinos[i];
      if (p.g) { estoque[p.g]++; p.g = null; api.SOM.tira(); }
      else {
        if (!estoque[sel]) { const outra = ['P', 'M', 'G'].find((k) => estoque[k]); if (!outra) { api.SOM.erro(); return api.msg('Acabaram as engrenagens! Tire alguma para usar em outro pino.', 'bad'); } sel = outra; }
        p.g = sel; estoque[sel]--; api.SOM.clique();
      }
      api.msg(F.objetivo);
      paleta();
    }

    /* --- quem encosta em quem, e quanto cada uma gira --- */
    function calcula() {
      const gs = pinos.map((p, i) => ({ i, p })).filter((o) => o.p.g);
      const viz = new Map(gs.map((o) => [o.i, []])), trava = new Set(), r = (o) => RAIO[o.p.g];
      for (let a = 0; a < gs.length; a++) for (let b = a + 1; b < gs.length; b++) {
        const A = gs[a], B = gs[b], d = Math.hypot(A.p.x - B.p.x, A.p.y - B.p.y), s = r(A) + r(B);
        if (d < s - TOL) { trava.add(A.i); trava.add(B.i); }          // encostadas demais: os dentes se batem
        else if (d <= s + TOL) { viz.get(A.i).push(B.i); viz.get(B.i).push(A.i); }
      }
      const w = new Map(), fila = [];
      if (pinos[0].g) { w.set(0, W0); fila.push(0); }
      let volta = false;
      while (fila.length) {
        const i = fila.shift();
        for (const j of viz.get(i)) {
          const wj = (-w.get(i) * RAIO[pinos[i].g]) / RAIO[pinos[j].g];
          if (!w.has(j)) { w.set(j, wj); fila.push(j); } else if (Math.abs(w.get(j) - wj) > 1e-6) { volta = true; trava.add(i); trava.add(j); }
        }
      }
      // uma trava para tudo o que está ligado a ela
      const parado = new Set();
      if (trava.size) { const f2 = [...trava]; for (const i of f2) parado.add(i); while (f2.length) { const i = f2.pop(); for (const j of viz.get(i) || []) if (!parado.has(j)) { parado.add(j); f2.push(j); } } }
      const meshes = [];
      for (const [i, l] of viz) for (const j of l) if (i < j) meshes.push([i, j]);
      return { w, trava, parado, volta, meshes, viz };
    }
    function testar() {
      if (!pinos[0].g || !pinos[1].g) return 'Coloque uma engrenagem no eixo do motor e outra no eixo da esteira.';
      const c = calcula(), S = pinos[1];
      const movida = c.w.has(1) && !c.parado.has(1), ws = movida ? c.w.get(1) : 0, v = ws * ROLO; // + para a direita
      sim = { t: 0, c, v, alvo: 0, agulha: 0, desloc: 0, caixas: [0, 1, 2].map((k) => ({ x: Math.max(S.x + 16, ESTEIRA_FIM - 58) + k * 19, y: 0, vy: 0, ang: 0, caiu: false, entregue: false })), entregues: 0, ok: null, fimT: null, motivo: null };
      const vv = Math.abs(v);
      if (c.trava.size && (c.parado.has(0) || c.parado.has(1))) sim.motivo = c.volta ? 'travou-volta' : 'travou';
      else if (!movida) sim.motivo = 'solta';
      else if (F.sentido && Math.sign(v) !== F.sentido) sim.motivo = 'sentido';
      else if (vv > F.faixa[1]) sim.motivo = 'rapido';
      else if (vv < F.faixa[0]) sim.motivo = 'devagar';
      return null;
    }
    function atualizar(dt) {
      tempo += dt;
      if (!sim) return;
      sim.t += dt;
      const { c } = sim, t = sim.t;
      // as engrenagens giram (as travadas tremem um pouco e param)
      pinos.forEach((p, i) => {
        if (!p.g) return;
        if (c.parado.has(i)) p.ang = (p.base == null ? (p.base = p.ang) : p.base) + (t < 0.8 ? Math.sin(t * 60) * 0.06 : 0);
        else if (c.w.has(i)) p.ang += c.w.get(i) * dt;
      });
      const anda = !c.parado.has(1) && c.w.has(1);
      const v = anda ? sim.v : 0;
      // o ronco do motor enquanto gira (mais agudo quanto mais rápido); parou ou acabou, desliga
      if (sim.ok == null && c.w.size && t < 6) api.SOM.motor(true, Math.min(1, 0.25 + Math.abs(sim.v) / 40)); else api.SOM.motor(false);
      sim.agulha += (Math.abs(v) - sim.agulha) * Math.min(1, dt * 4);
      sim.desloc += v * dt;
      const S = pinos[1];
      // as caixas
      for (const b of sim.caixas) {
        if (b.entregue) continue;
        if (b.caiu) { b.vy += 260 * dt; b.y += b.vy * dt; b.x += b.vx * dt; b.ang += b.va * dt; continue; }
        b.x += v * dt;
        const errado = sim.motivo === 'rapido' || sim.motivo === 'devagar';
        if (sim.motivo === 'rapido' && t > 0.6 + b.x * 0.002) cai(b, v > 0 ? 1 : -1, 1.6);            // rápido demais: tombam
        else if (sim.motivo === 'devagar' && t > 1.4) cai(b, -0.4, 0.8);                                 // devagar demais: se acumulam e caem
        else if (b.x < S.x + 6) cai(b, -1, 1);                                                          // voltou: cai do começo da esteira
        else if (!errado && b.x > ESTEIRA_FIM - 2) { b.entregue = true; sim.entregues++; api.SOM.clique(); }
      }
      if (sim.ok == null && sim.fimT == null) {
        if (sim.entregues === 3) sim.fimT = t + 0.4;
        else if (sim.motivo && (t > 2.6 || sim.caixas.every((b) => b.caiu || b.entregue))) sim.fimT = t + 0.6;
        else if (!sim.motivo && t > 12) sim.fimT = t;
      }
      if (sim.fimT != null && t >= sim.fimT && sim.ok == null) {
        sim.ok = sim.entregues === 3;
        if (sim.ok) api.fim(true, usadas(), 'As 3 caixas chegaram! Velocidade ' + Math.abs(sim.v).toFixed(1) + ' com ' + usadas() + ' engrenagens.', { caixas: sim.entregues });
        else api.fim(false, usadas(), {
          travou: 'Duas engrenagens se encostaram demais e travaram: os dentes se batem. Use outro tamanho ou outro pino.',
          'travou-volta': 'As engrenagens travaram: numa volta fechada, uma teria que girar para os dois lados ao mesmo tempo.',
          solta: 'A esteira não recebeu o movimento: as engrenagens precisam se encostar do motor até a esteira.',
          sentido: 'A esteira andou para o lado errado e as caixas caíram. Cada engrenagem a mais inverte o sentido.',
          rapido: 'Rápido demais: as caixas tombaram da esteira. Engrenagem grande na esteira deixa mais devagar.',
          devagar: 'Devagar demais: as caixas se acumularam e caíram. Engrenagem pequena na esteira deixa mais rápido.',
        }[sim.motivo] || 'Não deu certo.');
      }
    }
    function cai(b, dir, forca) { if (b.caiu) return; b.caiu = true; b.vx = dir * 30 * forca; b.vy = -40 * forca; b.va = dir * 6; api.SOM.erro(); }
    function parar() { sim = null; pinos.forEach((p) => { p.base = null; }); api.SOM.motor(false); }

    /* --- o desenho --- */
    function desenhar(g) {
      const S = pinos[1];
      // a parede da oficina e a placa de metal com rebites
      R(g, 0, 0, LW, 150, '#2a2e35');
      for (let y = 0; y < 150; y += 10) R(g, 0, y, LW, 1, '#30353d');
      R(g, 12, 18, 140, 126, '#5d6573'); R(g, 12, 18, 140, 1, '#8a919c'); R(g, 12, 143, 140, 1, '#3a3f47');
      for (let x = 12; x < 152; x += 4) for (let y = 18; y < 144; y += 4) if ((x + y) % 8 === 0) R(g, x, y, 1, 1, '#6b717b');
      for (const [x, y] of [[16, 22], [147, 22], [16, 139], [147, 139]]) { R(g, x, y, 2, 2, '#aab1bb'); R(g, x + 1, y + 1, 1, 1, '#3a3f47'); }
      // o motor (à esquerda do primeiro pino)
      const m = pinos[0];
      R(g, 2, m.y - 12, 24, 24, '#3a6a9a'); R(g, 2, m.y - 12, 24, 2, '#5a8aba'); for (let y = m.y - 8; y < m.y + 10; y += 3) R(g, 4, y, 18, 1, '#2a5a8a');
      R(g, 26, m.y - 2, m.x - 26, 4, '#8a919c');
      txt(g, 'MOTOR', 3, m.y + 14, '#c8d4ff');
      // a esteira (no eixo da saída), com o caixote no fim
      const yb = S.y - ROLO;
      R(g, S.x, yb, ESTEIRA_FIM - S.x, ROLO * 2, '#1d2026');
      const off = sim ? sim.desloc : 0;
      for (let x = S.x; x < ESTEIRA_FIM; x++) if (((x - off) % 8 + 8) % 8 < 2) { R(g, x, yb, 1, 1, '#4a505b'); R(g, ESTEIRA_FIM - (x - S.x), yb + ROLO * 2 - 1, 1, 1, '#4a505b'); }
      disco(g, ESTEIRA_FIM, S.y, ROLO - 1, '#6b717b');
      for (let x = S.x + 10; x < ESTEIRA_FIM; x += 24) R(g, x, S.y + ROLO, 2, 150 - S.y - ROLO, '#3a3f47'); // os pés da esteira
      R(g, ESTEIRA_FIM + 2, yb + 10, 12, 16, '#8a6a3a'); R(g, ESTEIRA_FIM + 2, yb + 10, 12, 2, '#b98a55'); txt(g, 'OK', ESTEIRA_FIM + 4, yb + 15, '#ffe08a');
      if (F.sentido) { const ax = (S.x + ESTEIRA_FIM) / 2; linha(g, ax - 10, yb - 18, ax + 8, yb - 18, '#7ee0a1', 1); R(g, ax + 6, yb - 20, 1, 5, '#7ee0a1'); R(g, ax + 7, yb - 19, 1, 3, '#7ee0a1'); }
      // as caixas
      const caixas = sim ? sim.caixas : [0, 1, 2].map((k) => ({ x: Math.max(S.x + 16, ESTEIRA_FIM - 58) + k * 19, y: 0, ang: 0 }));
      for (const b of caixas) {
        if (b.entregue) continue;
        g.save(); g.translate(Math.round(b.x), Math.round(yb - 5 + b.y)); g.rotate(b.ang || 0);
        R(g, -5, -5, 10, 10, '#c98a3c'); R(g, -5, -5, 10, 1, '#e0a860'); R(g, -1, -5, 2, 10, '#e9d8b0'); R(g, -5, 4, 10, 1, '#8a6a3a');
        g.restore();
      }
      if (sim) for (let k = 0; k < sim.entregues; k++) R(g, ESTEIRA_FIM + 4 + k * 3, yb + 6, 3, 4, '#c98a3c');
      // os pinos e as engrenagens
      const c = sim ? sim.c : calcula();
      pinos.forEach((p, i) => {
        if (!p.g) {
          const papel = p.papel;
          disco(g, p.x, p.y, 3, papel ? '#2a2e35' : '#3a3f47'); disco(g, p.x, p.y, 1, papel === 'motor' ? '#5a8aba' : papel === 'saida' ? '#7ee0a1' : '#8a919c');
          if (i === mira && !sim && estoque[sel] > 0) { g.globalAlpha = 0.35; engrenagem(g, p.x, p.y, RAIO[sel], 0, false); g.globalAlpha = 1; }
          return;
        }
        engrenagem(g, p.x, p.y, RAIO[p.g], p.ang, c.parado.has(i) && (sim || c.trava.has(i)), i === mira && !sim);
      });
      // a última dica: o tamanho certo em cada pino, tracejado (só montando)
      if (!sim && mostraSolucao) F.solucao.forEach((k, i) => {
        if (!k) return;
        const p = pinos[i], r = RAIO[k];
        g.fillStyle = 'rgba(255,236,150,0.85)';
        for (let a = 0; a < 40; a++) if (a % 2 === 0) g.fillRect(Math.round(p.x + Math.cos((a / 40) * Math.PI * 2) * r), Math.round(p.y + Math.sin((a / 40) * Math.PI * 2) * r), 1, 1);
        R(g, Math.round(p.x) + 3, Math.round(p.y) - 9, 5, 7, 'rgba(20,20,20,0.75)'); txt(g, k, Math.round(p.x) + 4, Math.round(p.y) - 8, '#ffe08a');
      });
      // onde duas engrenagens se encostam (montando): um pontinho verde
      if (!sim) for (const [a, b] of c.meshes) { const A = pinos[a], B = pinos[b], k = RAIO[A.g] / (RAIO[A.g] + RAIO[B.g]); R(g, Math.round(A.x + (B.x - A.x) * k), Math.round(A.y + (B.y - A.y) * k), 2, 2, '#7ee0a1'); }
      velocimetro(g);
    }
    function engrenagem(g, x, y, r, ang, ruim, destaque) {
      const n = Math.round(r * 0.8), cor = ruim ? '#c86a5a' : r === 10 ? '#c8ccd2' : r === 15 ? '#aab1bb' : '#8a919c';
      M.engrenagemTela(g, Math.round(x), Math.round(y), r - 1, n, ang, cor, ruim ? '#8a3a2e' : '#5d6573', '#4a7ac8');
      if (destaque) { g.strokeStyle = 'rgba(255,224,138,0.7)'; g.lineWidth = 1; g.beginPath(); g.arc(Math.round(x), Math.round(y), r + 2, 0, Math.PI * 2); g.stroke(); }
      disco(g, x, y, 1, '#1d2026');
    }
    function velocimetro(g) {
      const cx = 200, cy = 30, r = 20, MAX = 36, a = (v) => Math.PI + (Math.min(v, MAX) / MAX) * Math.PI;
      R(g, cx - r - 4, cy - r - 4, 2 * r + 8, r + 14, '#1d2026'); R(g, cx - r - 4, cy - r - 4, 2 * r + 8, 1, '#3a3f47');
      g.lineWidth = 3;
      g.strokeStyle = '#3a3f47'; g.beginPath(); g.arc(cx, cy, r - 2, Math.PI, 2 * Math.PI); g.stroke();
      g.strokeStyle = '#3fb86a'; g.beginPath(); g.arc(cx, cy, r - 2, a(F.faixa[0]), a(F.faixa[1])); g.stroke();
      const v = sim ? sim.agulha : 0, an = a(v);
      linha(g, cx, cy, cx + Math.cos(an) * (r - 5), cy + Math.sin(an) * (r - 5), '#ff5a3a', 1);
      disco(g, cx, cy, 1, '#e9ecef');
      const s = sim ? Math.abs(sim.v).toFixed(1) : '0';
      txt(g, 'VEL', cx - r, cy + 3, '#8a919c'); txt(g, s, cx + r - txtW(s), cy + 3, '#ffffff');
    }
    function dica(n, total) { mostraSolucao = n >= total && total > 0; }
    return { iniciar, atualizar, desenhar, toque, testar, parar, material, dica, retomar: paleta, sempre: true,
      // (para os testes) monta: lista de tamanhos por pino ('P' | 'M' | 'G' | null)
      _monta(lista) { pinos.forEach((p, i) => { if (p.g) estoque[p.g]++; p.g = null; if (lista[i]) { p.g = lista[i]; estoque[lista[i]]--; } }); paleta(); }, _sim: () => sim };
  }
})();
