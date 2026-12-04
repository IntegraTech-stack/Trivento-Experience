/* Trivento Experience — minigame de AGRONOMIA: "Safra em 60 segundos" (Sala 6).

   Um talhão de 4 × 4 canteiros de soja, visto de cima. As plantas crescem sozinhas, mas aparecem problemas:
     solo claro e rachado  → 💧 Irrigar
     folhas amareladas     → 🧪 Adubar (nitrogênio)
     lagarta nas folhas    → 🐞 Controle biológico
     planta dourada        → 🌾 Colher (é a colheita que dá mais pontos)
   Problema sem cuidado ou ação errada enfraquece a planta (3 de saúde); com 0 ela murcha e o canteiro é replantado.
   O ritmo acelera ao longo da partida. A pontuação bruta vira 0 a PONTOS_MAX por uma curva (C.BRUTO_MAX, C.CURVA).

   DL.MinigameAgro.criarSim(rng) é a simulação pura (sem desenho), usada também em tests/agro-safra.test.cjs. */
(function () {
  'use strict';
  const DL = window.DL;

  /* ================================================================ regras (ajuste fino aqui) */
  const C = {
    DURACAO: 60,
    COLS: 4, LINHAS: 4,
    FASE_T: [3.2, 3.6, 4.0],      // segundos para passar de broto → jovem → adulta → madura (± 25%)
    MADURA_LIMITE: 7,              // segundos que a planta madura espera a colheita antes de se perder
    PROBLEMA_LIMITE: [7, 4.5],     // segundos até o problema tirar 1 de saúde (início → fim da partida)
    INTERVALO: [1.9, 0.75],        // segundos entre problemas novos (início → fim)
    MORTA_T: 3,                    // segundos até replantar um canteiro murcho
    PTS_COLHER: 6, PTS_SAUDE: 2,   // colheita = 6 + 2 × saúde  (máx. 12)
    PTS_MANEJO: 3,                 // problema resolvido com a ferramenta certa
    PTS_ERRO: -4,                  // ferramenta errada
    PONTOS_MAX: 300,
    BRUTO_MAX: 1000,               // pontuação bruta que vale o máximo (robô perfeito faz ~1.080)
    CURVA: 0.7,                    // < 1: começo da escala sobe mais rápido (médio ≈ 115, bom ≈ 235)
  };
  const ACAO = { seca: 'irrigar', nitro: 'adubar', praga: 'bio' };
  const TIPOS = ['seca', 'nitro', 'praga'];
  const DICAS = {
    seca: 'Solo claro e rachado indica falta de água. Irrigar cedo, de manhã, reduz a perda por evaporação.',
    nitro: 'Folhas velhas amareladas são sinal de falta de nitrogênio (N): a planta leva o nutriente para as folhas novas.',
    praga: 'O controle biológico (joaninhas, Bacillus thuringiensis) combate lagartas sem agredir o ambiente nem os polinizadores.',
    colheita: 'Colher no ponto certo evita perdas: grão passado do ponto debulha e cai no chão antes da colheita.',
    erro: 'Diagnóstico antes do manejo: usar o insumo errado custa dinheiro e ainda prejudica a lavoura.',
    bom: 'Ótimo manejo! Monitorar a lavoura todos os dias é o que separa uma safra boa de uma excelente.',
  };

  const lerp = (a, b, p) => a + (b - a) * p;

  function criarSim(rng) {
    rng = rng || Math.random;
    const varia = (v) => v * (0.75 + rng() * 0.5);
    const novoCanteiro = (fase) => ({ fase: fase || 0, cresce: 0, alvo: varia(C.FASE_T[fase || 0] || 3), saude: 3, problema: null, probT: 0, madT: 0, morta: false, mortaT: 0, flash: 0, flashCor: null });
    const s = {
      C,
      t: 0, prog: 0,
      score: 0,
      prox: 1.2,
      canteiros: Array.from({ length: C.COLS * C.LINHAS }, () => novoCanteiro(Math.floor(rng() * 3))),
      st: { colheitas: 0, manejos: 0, erros: 0, perdidas: 0, falhas: { seca: 0, nitro: 0, praga: 0, colheita: 0 } },
      eventos: [],   // { tipo, i, pts } — o desenho usa para os efeitos
      acabou: false,
    };
    const evento = (tipo, i, pts) => s.eventos.push({ tipo, i, pts });
    function perderSaude(c, i, motivo) {
      c.saude--;
      if (motivo) s.st.falhas[motivo]++;
      if (c.saude <= 0) { c.morta = true; c.mortaT = 0; c.problema = null; s.st.perdidas++; evento('morreu', i, 0); }
    }

    s.update = function (dt) {
      if (s.acabou) return;
      s.t += dt;
      s.prog = Math.min(1, s.t / C.DURACAO);
      if (s.t >= C.DURACAO) { s.acabou = true; return; }
      const lim = lerp(C.PROBLEMA_LIMITE[0], C.PROBLEMA_LIMITE[1], s.prog);
      s.canteiros.forEach((c, i) => {
        c.flash = Math.max(0, c.flash - dt);
        if (c.morta) {
          c.mortaT += dt;
          if (c.mortaT >= C.MORTA_T) Object.assign(c, novoCanteiro(0));
          return;
        }
        if (c.problema) {
          c.probT += dt;
          if (c.probT >= lim) { c.probT = 0; perderSaude(c, i, c.problema); }
          return;            // com problema, a planta não cresce
        }
        if (c.fase < 3) {
          c.cresce += dt;
          if (c.cresce >= c.alvo) { c.fase++; c.cresce = 0; c.alvo = varia(C.FASE_T[c.fase] || 3); c.madT = 0; }
        } else {
          c.madT += dt;
          if (c.madT >= C.MADURA_LIMITE) { s.st.falhas.colheita++; c.saude = 0; c.morta = true; c.mortaT = 0; s.st.perdidas++; evento('morreu', i, 0); }
        }
      });
      s.prox -= dt;
      if (s.prox <= 0) {
        s.prox = varia(lerp(C.INTERVALO[0], C.INTERVALO[1], s.prog));
        const livres = s.canteiros.map((c, i) => i).filter((i) => { const c = s.canteiros[i]; return !c.morta && !c.problema && c.fase < 3; });
        if (livres.length) {
          const i = livres[Math.floor(rng() * livres.length)];
          s.canteiros[i].problema = TIPOS[Math.floor(rng() * TIPOS.length)];
          s.canteiros[i].probT = 0;
          evento('problema', i, 0);
        }
      }
    };

    // ferramenta: 'irrigar' | 'adubar' | 'bio' | 'colher'
    s.agir = function (i, ferramenta) {
      const c = s.canteiros[i];
      if (!c || s.acabou || c.morta) return null;
      let pts;
      if (c.problema && ACAO[c.problema] === ferramenta) {
        pts = C.PTS_MANEJO; s.st.manejos++;
        c.problema = null; c.probT = 0;
        evento(ferramenta, i, pts);
      } else if (ferramenta === 'colher' && c.fase === 3 && !c.problema) {
        pts = C.PTS_COLHER + C.PTS_SAUDE * c.saude; s.st.colheitas++;
        Object.assign(c, novoCanteiro(0));
        evento('colheu', i, pts);
      } else {
        pts = C.PTS_ERRO; s.st.erros++;
        perderSaude(c, i, null);
        evento('erro', i, pts);
      }
      c.flash = 0.35; c.flashCor = pts > 0 ? 'ok' : 'erro';
      s.score = Math.max(0, s.score + pts);
      return pts;
    };

    // bruto → 0..PONTOS_MAX (curva calibrada em tests/agro-safra.test.cjs)
    s.pontos = () => Math.round(C.PONTOS_MAX * Math.pow(Math.min(1, s.score / C.BRUTO_MAX), C.CURVA));
    s.resultado = function () {
      const f = s.st.falhas, pior = Object.keys(f).sort((a, b) => f[b] - f[a])[0];
      let dica = DICAS.bom;
      if (s.st.erros >= 4 && s.st.erros >= f[pior]) dica = DICAS.erro;
      else if (f[pior] > 0) dica = DICAS[pior];
      return {
        pontos: s.pontos(),
        linhas: [
          `🌾 ${s.st.colheitas} colheitas`,
          `✅ ${s.st.manejos} problemas resolvidos`,
          `❌ ${s.st.erros} insumos usados errado`,
          `🥀 ${s.st.perdidas} plantas perdidas`,
        ],
        dica,
      };
    };
    return s;
  }

  /* ================================================================ desenho (pixel art, 320 × 200) */
  const W = 320, H = 200, CW = 56, CH = 38, X0 = (W - C.COLS * CW) / 2, Y0 = 32;
  const COR = {
    grama: '#5f9a3c', grama2: '#548c35', cerca: '#8a5a32', cerca2: '#6b4325', terra: '#7a4f2a', sulco: '#62401f',
    seca: '#b8945e', racha: '#8c6c40', folha: '#4fa83a', folha2: '#2f7a2a', amarela: '#cfc65a', dourada: '#d9b24a',
    dourada2: '#a9822d', vagem: '#8a6a34', murcha: '#8a6a3a', ceu: '#9fd0ef',
  };
  const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };

  function fundo(g) {
    R(g, 0, 0, W, H, COR.grama);
    for (let i = 0; i < 140; i++) { const x = (i * 73) % W, y = (i * 151) % H; R(g, x, y, 2, 1, COR.grama2); }
    // galpão e árvores no alto
    R(g, 0, 0, W, 22, COR.ceu);
    R(g, 0, 18, W, 6, '#6aa646');
    R(g, 14, 6, 34, 16, '#b33f2e'); R(g, 12, 4, 38, 4, '#7c2a1f'); R(g, 27, 12, 8, 10, '#5a2219');
    for (const x of [70, 96, 250, 282]) { R(g, x + 4, 12, 3, 10, '#5b3a1e'); R(g, x, 4, 11, 10, '#2f7a2a'); R(g, x + 2, 2, 7, 4, '#3d8f34'); }
    R(g, 200, 9, 28, 13, '#d8d1c0'); R(g, 198, 7, 32, 3, '#8a8478'); // silo/galpão claro
    R(g, 232, 4, 8, 18, '#c8c2b2'); R(g, 231, 2, 10, 3, '#8a8478');
    // cerca em volta do talhão
    const x1 = X0 - 6, y1 = Y0 - 6, x2 = X0 + C.COLS * CW + 4, y2 = Y0 + C.LINHAS * CH + 4;
    R(g, x1, y1, x2 - x1 + 2, 2, COR.cerca); R(g, x1, y2, x2 - x1 + 2, 2, COR.cerca);
    R(g, x1, y1, 2, y2 - y1, COR.cerca); R(g, x2, y1, 2, y2 - y1 + 2, COR.cerca);
    for (let x = x1; x <= x2; x += 14) { R(g, x, y1 - 2, 2, 5, COR.cerca2); R(g, x, y2 - 1, 2, 5, COR.cerca2); }
  }

  function planta(g, x, y, c, t, k) {
    if (c.morta) { // murcha: caule caído
      R(g, x, y - 3, 1, 3, COR.murcha); R(g, x - 3, y - 4, 3, 1, COR.murcha); R(g, x + 1, y - 2, 3, 1, COR.murcha);
      return;
    }
    const madura = c.fase === 3, nitro = c.problema === 'nitro';
    const f1 = madura ? COR.dourada : COR.folha, f2 = madura ? COR.dourada2 : COR.folha2;
    const baixa = nitro ? COR.amarela : f1;            // falta de N: amarelece as folhas de baixo primeiro
    const balanco = Math.round(Math.sin(t * 2 + k) * 0.6);
    if (c.fase === 0) { R(g, x, y - 2, 1, 2, f2); R(g, x - 2, y - 3, 2, 1, baixa); R(g, x + 1, y - 3, 2, 1, baixa); return; }
    const alt = c.fase === 1 ? 6 : 10;
    R(g, x, y - alt, 1, alt, f2);
    R(g, x - 3 + balanco, y - 3, 3, 2, baixa); R(g, x + 1 + balanco, y - 3, 3, 2, baixa);
    R(g, x - 3 + balanco, y - 6, 3, 2, nitro && c.fase > 1 ? COR.amarela : f1); R(g, x + 1 + balanco, y - 6, 3, 2, f1);
    if (c.fase >= 2) {
      R(g, x - 4 + balanco, y - 9, 4, 2, f1); R(g, x + 1 + balanco, y - 9, 4, 2, f1);
      R(g, x - 1 + balanco, y - 12, 3, 2, f1);
    }
    if (madura) { R(g, x - 2, y - 5, 1, 3, COR.vagem); R(g, x + 2, y - 7, 1, 3, COR.vagem); R(g, x - 1, y - 9, 1, 2, COR.vagem); }
  }

  function balao(g, x, y, tipo, urgente, t) {
    const pisca = urgente && Math.floor(t * 6) % 2;
    R(g, x - 1, y - 1, 13, 13, pisca ? '#e8473c' : '#2a2a2a');
    R(g, x, y, 11, 11, '#fffdf4');
    R(g, x + 4, y + 11, 3, 2, pisca ? '#e8473c' : '#2a2a2a');
    if (tipo === 'seca') { R(g, x + 5, y + 2, 1, 1, '#3a8ee0'); R(g, x + 4, y + 3, 3, 2, '#3a8ee0'); R(g, x + 3, y + 5, 5, 3, '#3a8ee0'); R(g, x + 4, y + 8, 3, 1, '#3a8ee0'); R(g, x + 4, y + 5, 1, 1, '#bfe0ff'); }
    if (tipo === 'nitro') { // letra N
      R(g, x + 3, y + 2, 1, 7, '#6b8a1f'); R(g, x + 7, y + 2, 1, 7, '#6b8a1f');
      for (let k = 0; k < 4; k++) R(g, x + 4 + k * 0.75, y + 3 + k * 1.5, 1, 2, '#6b8a1f');
    }
    if (tipo === 'praga') { R(g, x + 2, y + 4, 7, 4, '#5a9a2a'); R(g, x + 8, y + 3, 2, 3, '#2b2b2b'); R(g, x + 3, y + 8, 1, 1, '#2b2b2b'); R(g, x + 6, y + 8, 1, 1, '#2b2b2b'); }
    if (tipo === 'colher') { R(g, x + 5, y + 2, 1, 7, COR.dourada2); R(g, x + 3, y + 2, 2, 1, COR.dourada); R(g, x + 6, y + 3, 2, 1, COR.dourada); R(g, x + 3, y + 4, 2, 1, COR.dourada); R(g, x + 6, y + 5, 2, 1, COR.dourada); R(g, x + 3, y + 6, 2, 1, COR.dourada); }
  }

  function canteiro(g, s, c, i, t, cursor) {
    const col = i % C.COLS, lin = Math.floor(i / C.COLS);
    const x = X0 + col * CW, y = Y0 + lin * CH;
    const seco = c.problema === 'seca';
    R(g, x + 1, y + 1, CW - 2, CH - 2, seco ? COR.seca : COR.terra);
    for (let k = 0; k < 3; k++) R(g, x + 3, y + 9 + k * 11, CW - 6, 1, seco ? COR.racha : COR.sulco);
    if (seco) for (let k = 0; k < 6; k++) { const a = (i * 31 + k * 17) % (CW - 10), b = (i * 13 + k * 23) % (CH - 8); R(g, x + 5 + a, y + 4 + b, 3, 1, COR.racha); R(g, x + 7 + a, y + 5 + b, 1, 2, COR.racha); }
    // 3 linhas × 3 plantas
    for (let r = 0; r < 3; r++) for (let p = 0; p < 3; p++) planta(g, x + 12 + p * 16, y + 11 + r * 11, c, t, i * 9 + r * 3 + p);
    if (c.problema === 'praga') { // lagarta andando
      const lx = x + 18 + Math.round(Math.sin(t * 3 + i) * 8), ly = y + 18;
      R(g, lx, ly, 5, 2, '#9ccf3a'); R(g, lx + 5, ly - 1, 2, 2, '#2b2b2b');
      R(g, x + 26, y + 6, 1, 1, '#7a4f2a'); R(g, x + 9, y + 26, 1, 1, '#7a4f2a'); // folhas mordidas
    }
    // saúde: 3 pontinhos no canto
    if (!c.morta) for (let k = 0; k < 3; k++) R(g, x + 3 + k * 4, y + CH - 5, 3, 2, k < c.saude ? '#7ee07a' : '#4a2f18');
    if (c.flash > 0) { g.globalAlpha = c.flash * 1.6; R(g, x + 1, y + 1, CW - 2, CH - 2, c.flashCor === 'ok' ? '#fff6b0' : '#ff3b30'); g.globalAlpha = 1; }
    const lim = lerp(C.PROBLEMA_LIMITE[0], C.PROBLEMA_LIMITE[1], s.prog);
    if (c.problema) balao(g, x + CW - 15, y - 6, c.problema, c.probT > lim * 0.6, t);
    else if (c.fase === 3 && !c.morta) balao(g, x + CW - 15, y - 6, 'colher', c.madT > C.MADURA_LIMITE * 0.6, t);
    if (cursor && Math.floor(t * 3) % 3) { g.strokeStyle = '#ffffff'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, CW - 1, CH - 1); }
  }

  const NOME_ACAO = { irrigar: 'Irrigou!', adubar: 'Adubou!', bio: 'Controle biológico!', colheu: 'Colheu!', erro: 'Insumo errado', morreu: 'Planta perdida' };
  const COR_ACAO = { irrigar: '#bfe0ff', adubar: '#e6f28a', bio: '#ffd0c8', colheu: '#ffe27a', erro: '#ff8a80', morreu: '#d9b08a' };

  DL.MinigameAgro = { criarSim, C };

  DL.Minigames.agro_safra = {
    titulo: 'Safra em 60 segundos',
    curso: 'agronomia',
    duracao: C.DURACAO,
    largura: W, altura: H,
    instrucoes: `<p>Cuide do talhão de soja! Veja o <b>sintoma</b> de cada canteiro, escolha a <b>ferramenta certa</b> e toque nele.</p>
      <ul class="minigame__legenda">
        <li><span>Solo claro e rachado</span><b>💧 Irrigar</b></li>
        <li><span>Folhas amareladas</span><b>🧪 Adubar</b></li>
        <li><span>Lagarta nas folhas</span><b>🐞 Controle biológico</b></li>
        <li><span>Planta dourada (madura)</span><b>🌾 Colher</b></li>
      </ul>
      <p class="minigame__obs">Ferramenta errada desperdiça insumo e enfraquece a planta. Teclado: <kbd>1</kbd>–<kbd>4</kbd> escolhem a ferramenta,
      setas movem o cursor e <kbd>E</kbd> aplica.</p>`,
    ferramentas: [
      { id: 'irrigar', rotulo: 'Irrigar', icone: '💧', tecla: '1' },
      { id: 'adubar', rotulo: 'Adubar', icone: '🧪', tecla: '2' },
      { id: 'bio', rotulo: 'Controle biológico', icone: '🐞', tecla: '3' },
      { id: 'colher', rotulo: 'Colher', icone: '🌾', tecla: '4' },
    ],
    criar(api) {
      const s = criarSim();
      let cursor = 5, t = 0;
      const textos = [];   // números e avisos que sobem
      const gotas = [];
      function agir(i) {
        cursor = i;
        s.agir(i, api.ferramenta());
      }
      return {
        update(dt) {
          t += dt;
          s.update(dt);
          for (const e of s.eventos.splice(0)) {
            if (e.tipo === 'problema') continue;
            const col = e.i % C.COLS, lin = Math.floor(e.i / C.COLS);
            const x = X0 + col * CW + CW / 2, y = Y0 + lin * CH + 10;
            textos.push({ x, y, txt: NOME_ACAO[e.tipo], cor: COR_ACAO[e.tipo], v: 1.2 });
            if (e.tipo === 'irrigar') for (let k = 0; k < 10; k++) gotas.push({ x: x - 20 + k * 4, y: y - 14 - (k % 3) * 4, v: 1 });
          }
          for (const tx of textos) { tx.y -= dt * 14; tx.v -= dt; }
          for (const gt of gotas) { gt.y += dt * 60; gt.v -= dt * 1.6; }
          while (textos.length && textos[0].v <= 0) textos.shift();
          while (gotas.length && gotas[0].v <= 0) gotas.shift();
        },
        draw(g, tempo) {
          g.imageSmoothingEnabled = false;
          fundo(g);
          s.canteiros.forEach((c, i) => canteiro(g, s, c, i, t || tempo, i === cursor));
          for (const gt of gotas) R(g, gt.x, gt.y, 1, 2, '#6fb8ff');
          g.font = 'bold 8px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
          for (const tx of textos) {
            g.globalAlpha = Math.max(0, Math.min(1, tx.v));
            g.fillStyle = '#1b1b1b'; g.fillText(tx.txt, tx.x + 1, tx.y + 1);
            g.fillStyle = tx.cor; g.fillText(tx.txt, tx.x, tx.y);
          }
          g.globalAlpha = 1;
          // barra de progresso da safra (tempo) embaixo
          R(g, X0, H - 8, C.COLS * CW, 3, '#3e6b28');
          R(g, X0, H - 8, Math.round(C.COLS * CW * (1 - s.prog)), 3, s.prog > 0.83 ? '#ff7a17' : '#d9e86a');
        },
        tocar(x, y) {
          const col = Math.floor((x - X0) / CW), lin = Math.floor((y - Y0) / CH);
          if (col >= 0 && col < C.COLS && lin >= 0 && lin < C.LINHAS) agir(lin * C.COLS + col);
        },
        tecla(acao) {
          const col = cursor % C.COLS, lin = Math.floor(cursor / C.COLS);
          if (acao === 'cima' && lin > 0) cursor -= C.COLS;
          if (acao === 'baixo' && lin < C.LINHAS - 1) cursor += C.COLS;
          if (acao === 'esquerda' && col > 0) cursor--;
          if (acao === 'direita' && col < C.COLS - 1) cursor++;
          if (acao === 'acao') agir(cursor);
        },
        pontos: () => s.pontos(),
        resultado: () => s.resultado(),
      };
    },
  };
})();
