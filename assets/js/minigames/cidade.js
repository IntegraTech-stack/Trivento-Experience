/* Venti Experience — ENGENHARIA ELÉTRICA · "Acenda a cidade" (mesa 2 da Sala 7). Parte comum em comum.js.
   Um bairro à noite, todo apagado: a usina, os postes, o transformador e as casas. O jogador liga fios de um
   ponto a outro (arrasta) para levar energia da usina até as casas; o fio é limitado (metros por fase) e
   cada fio tem um vão máximo (por isso os postes).
   A energia segue pelo caminho mais curto (em número de fios) desde a usina. Cada casa gasta energia e cada
   fio aguenta uma carga máxima: o fio leva a soma do que gastam as casas depois dele. Passou do limite, o
   fio solta faíscas e queima. Com transformador, a usina manda alta tensão: as casas só podem receber
   energia depois de passar por ele (antes dele os fios aguentam muito mais).
   "Testar": a energia corre pelos fios (um brilho amarelo andando) e as janelas acendem uma por uma; quando
   todas acendem, os postes ligam e a fase termina.
   Fases: 3 casas → bairro com transformador → bairro com uma casa que gasta muito (precisa de um caminho
   separado). */
(function () {
  'use strict';
  const DL = window.DL, M = DL.MiniEng;
  if (!M) return;
  const { LW, LH } = M, { txt, txtW, linha, disco, R } = M.DES;

  const CHAO = 114, VAO = 60, CAP_BT = 6, CAP_AT = 30, PASSO_T = 0.38; // vão máximo (m), cargas máximas, s por fio
  // u usina · p poste · t transformador · c casa (g: gasta, grande: casa maior)
  // ONDE AJUSTAR: nome = o nome da fase no topo; limite = metros de fio; estrelas = [metros de fio de uma
  // montagem muito econômica, econômica] (referência: as estrelas do resultado vêm da velocidade e de não dar curto);
  // tempo = { ouro, limite } em segundos (bônus de XP cheio até "ouro", caindo até zero em "limite")
  const FASES = [
    { nome: 'Vila', limite: 260, estrelas: [190, 230], tempo: { ouro: 30, limite: 180 }, objetivo: 'Leve energia da usina até as 3 casas.',
      solucao: [[0, 1], [1, 4], [4, 5], [5, 6]],
      dicas: [
        'Comece na usina (à esquerda) e vá de poste em poste: cada fio vence no máximo ' + VAO + ' m.',
        'O fio também pode ir de uma casa para a outra: assim você gasta menos fio do que voltando ao poste.',
        'Veja o desenho tracejado: um caminho que acende as 3 casas.',
      ],
      nos: [['u', 36, 70], ['p', 78, 70], ['p', 120, 70], ['p', 162, 70], ['c', 100, 100, 2], ['c', 150, 100, 2], ['c', 200, 100, 2]] },
    { nome: 'Alta Tensão', limite: 330, estrelas: [295, 315], tempo: { ouro: 60, limite: 300 }, objetivo: 'A usina manda alta tensão: as casas precisam receber energia pelo transformador (T).',
      solucao: [[0, 1], [1, 2], [2, 5], [5, 6], [2, 3], [3, 7], [7, 8]],
      dicas: [
        'A energia da usina é forte demais para as casas: o caminho até qualquer casa tem que passar pelo transformador (T).',
        'Cada fio aguenta ' + CAP_BT + ' e cada casa gasta 2: um fio só não dá conta de 4 casas. Saia do T por dois caminhos.',
        'Veja o desenho tracejado: usina → poste → T, e do T dois ramos com 2 casas cada.',
      ],
      nos: [['u', 36, 70], ['p', 80, 60], ['t', 124, 64], ['p', 160, 70], ['p', 200, 70], ['c', 110, 104, 2], ['c', 150, 104, 2], ['c', 190, 104, 2], ['c', 226, 104, 2]] },
    { nome: 'Oficina', limite: 330, estrelas: [295, 315], tempo: { ouro: 75, limite: 360 }, objetivo: 'A oficina gasta 5: ela precisa de um caminho só dela, senão o fio queima.',
      solucao: [[0, 1], [1, 2], [2, 3], [2, 4], [4, 6], [6, 7], [7, 8]],
      dicas: [
        'A oficina (o número laranja) gasta 5. Se ela dividir o fio com outra casa, passa de ' + CAP_BT + ' e queima.',
        'Dê à oficina um fio só dela, saindo do transformador. As outras 3 casas (2 + 2 + 2 = 6) vão juntas por outro caminho.',
        'Veja o desenho tracejado: um ramo do T para a oficina e outro, pelo poste, para as 3 casas.',
      ],
      nos: [['u', 36, 70], ['p', 78, 58], ['t', 120, 62], ['c', 100, 106, 5, true], ['p', 165, 66], ['p', 210, 66], ['c', 150, 104, 2], ['c', 185, 104, 2], ['c', 220, 104, 2]] },
  ];

  M.registrar({
    id: 'cidade', curso: 'Engenharia Elétrica', curto: 'ELÉTRICA', cor: '#f2c14e', corTexto: '#2a2e35', acao: 'Acender a cidade', titulo: 'Acenda a cidade',
    conceito: 'Cada fio aguenta uma corrente máxima: sobrecarga esquenta e queima.',
    ajuda: 'Arraste de um ponto a outro para pôr um fio. Cada fio aguenta ' + CAP_BT + '; cada casa gasta o número em cima dela. Toque num fio para tirar.',
    intro: {
      titulo: 'Você é o engenheiro da companhia de energia.',
      texto: 'A noite chegou e o bairro está no escuro. Leve a energia da usina até todas as casas sem queimar nenhum fio.',
      monte: 'Arraste de um ponto a outro para pôr um fio. Cada casa gasta o número escrito em cima dela.',
      teste: 'Aperte Testar e veja se todas as casas acendem sem sobrecarga. São 3 níveis: fácil, médio e difícil.',
      dica: 'Cada fio aguenta uma corrente máxima: divida o caminho para nenhum fio levar carga demais.',
    },
    vitoria: 'A CIDADE ACENDEU!', // (a faixa que passa na tela quando vence)
    tituloCurto: 'Cidade', // (o título no celular em pé, se o inteiro não couber)
    fases: FASES,
    // as linhas do resultado (a do meio, "Velocidade", é da janela): casas acesas e se houve curto
    // (fio queimado ou casa ligada direto na alta tensão) num teste desta fase
    resultado: ({ info, curtos }) => [
      { icone: 'casa', nome: 'Cidade acesa', valor: info ? info.acesas + '/' + info.total : 'sim', ok: true },
      { icone: 'raio', nome: 'Sem curto', valor: curtos ? curtos + (curtos === 1 ? ' curto' : ' curtos') : 'perfeito!', ok: !curtos },
    ],
    criar,
  });

  function criar(api) {
    let F = null, nos = [], fios = [], arrasto = null, tocou = -1, sim = null, tempo = 0, mostraSolucao = false;
    const comp = (f) => Math.hypot(nos[f.b].x - nos[f.a].x, nos[f.b].y - nos[f.a].y);
    const usado = () => Math.round(fios.reduce((s, f) => s + comp(f), 0));
    const temTrafo = () => nos.some((n) => n.tipo === 't');
    const noEm = (x, y) => { let best = -1, bd = 10; nos.forEach((n, i) => { const d = Math.hypot(n.x - x, n.y - y); if (d < bd) { bd = d; best = i; } }); return best; };

    function iniciar(i, f) {
      F = f; sim = null; arrasto = null;
      nos = f.nos.map(([tipo, x, y, gasta, grande]) => ({ tipo, x, y, gasta: gasta || 0, grande: !!grande }));
      fios = [];
    }
    function material() { return 'Fio: ' + usado() + ' m de ' + F.limite + ' m · ' + fios.length + (fios.length === 1 ? ' fio' : ' fios'); }
    function fioEm(x, y) { let best = -1, bd = 4; fios.forEach((f, k) => { const a = nos[f.a], b = nos[f.b], d = distSeg(x, y, a.x, a.y, b.x, b.y); if (d < bd) { bd = d; best = k; } }); return best; }
    function toque(tipo, x, y) {
      if (tipo === 'hover') return;
      if (tipo === 'down') {
        const i = noEm(x, y);
        if (i >= 0) { arrasto = { de: i, x, y }; tocou = -1; }
        else { arrasto = null; tocou = fioEm(x, y); if (tocou < 0) api.msg('Comece o fio na usina, num poste, no transformador ou numa casa.'); }
        return;
      }
      if (tipo === 'move') { if (arrasto) { arrasto.x = x; arrasto.y = y; } return; }
      if (tipo === 'up') {
        if (arrasto) {
          const de = arrasto.de, para = noEm(x, y);
          arrasto = null;
          if (para < 0 || para === de) return;
          if (fios.some((f) => (f.a === de && f.b === para) || (f.a === para && f.b === de))) { api.SOM.erro(); return api.msg('Esse fio já existe.', 'bad'); }
          const L = Math.hypot(nos[para].x - nos[de].x, nos[para].y - nos[de].y);
          if (L > VAO) { api.SOM.erro(); return api.msg('Vão grande demais (' + Math.round(L) + ' m): o fio passa de ' + VAO + ' m. Use um poste no meio.', 'bad'); }
          if (usado() + L > F.limite) { api.SOM.erro(); return api.msg('Acabou o fio! Tire algum fio ou faça um caminho mais curto.', 'bad'); }
          fios.push({ a: de, b: para });
          api.SOM.clique(); api.msg(F.objetivo);
        } else if (tocou >= 0 && fioEm(x, y) === tocou) { fios.splice(tocou, 1); api.SOM.tira(); }
        tocou = -1;
      }
    }

    /* --- o teste: a energia sai da usina pelo caminho mais curto --- */
    function testar() {
      if (!fios.length) return 'Ligue pelo menos um fio antes de testar.';
      const viz = nos.map(() => []);
      fios.forEach((f, k) => { viz[f.a].push([f.b, k]); viz[f.b].push([f.a, k]); });
      const U = nos.findIndex((n) => n.tipo === 'u'), pai = nos.map(() => -1), fioPai = nos.map(() => -1), prof = nos.map(() => -1), ordem = [U];
      prof[U] = 0;
      for (let q = 0; q < ordem.length; q++) { const i = ordem[q]; for (const [j, k] of viz[i]) if (prof[j] < 0) { prof[j] = prof[i] + 1; pai[j] = i; fioPai[j] = k; ordem.push(j); } }
      // o lado de cada ponto: alta tensão (AT) até passar pelo transformador; baixa (BT) depois dele
      const at = nos.map(() => false);
      for (const i of ordem) at[i] = temTrafo() && (i === U || (at[pai[i]] && nos[pai[i]].tipo !== 't'));
      // a carga de cada fio: o que gastam as casas depois dele
      const carga = fios.map(() => 0), abaixo = nos.map((n) => (n.tipo === 'c' ? n.gasta : 0));
      for (let q = ordem.length - 1; q > 0; q--) { const i = ordem[q]; carga[fioPai[i]] = abaixo[i]; abaixo[pai[i]] += abaixo[i]; }
      const cap = fios.map((f, k) => { const filho = pai[f.b] === f.a && fioPai[f.b] === k ? f.b : f.a; return at[filho] || nos[filho].tipo === 't' ? CAP_AT : CAP_BT; });
      sim = { t: 0, pai, fioPai, prof, ordem, at, carga, cap, queimado: fios.map(() => false), faiscas: [], acesa: nos.map(() => 0), postes: 0, ok: null, fimT: null,
        maxProf: Math.max(...ordem.map((i) => prof[i])), queimou: false, altaTensao: false };
      return null;
    }
    // um ponto recebe energia quando o brilho chega (prof × PASSO_T) e nenhum fio do caminho queimou antes
    function chegou(i) {
      let j = i;
      while (sim.pai[j] >= 0) { if (sim.queimado[sim.fioPai[j]]) return false; j = sim.pai[j]; }
      return sim.prof[i] >= 0;
    }
    function atualizar(dt) {
      tempo += dt;
      if (!sim) return;
      sim.t += dt;
      const t = sim.t;
      // os fios: quando o brilho entra num fio sobrecarregado, ele queima (faíscas)
      fios.forEach((f, k) => {
        const filho = sim.fioPai[f.b] === k ? f.b : sim.fioPai[f.a] === k ? f.a : -1;
        if (filho < 0 || sim.queimado[k]) return;
        const t0 = (sim.prof[filho] - 1) * PASSO_T;
        if (t >= t0 + PASSO_T * 0.5 && sim.carga[k] > sim.cap[k] && chegou(sim.pai[filho])) {
          sim.queimado[k] = true; sim.queimou = true; api.SOM.faisca();
          const a = nos[f.a], b = nos[f.b];
          for (let n = 0; n < 14; n++) sim.faiscas.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 3, vx: (Math.random() - 0.5) * 60, vy: -Math.random() * 50, t: 0.5 + Math.random() * 0.4 });
        }
      });
      // as casas acendem quando a energia chega (as janelas, uma por uma)
      nos.forEach((n, i) => {
        if (n.tipo !== 'c' || sim.prof[i] < 0) return;
        const tc = sim.prof[i] * PASSO_T;
        if (t >= tc && chegou(i)) {
          if (sim.at[i]) { if (!sim.acesa[i]) { sim.acesa[i] = -1; sim.altaTensao = true; api.SOM.faisca(); } return; } // alta tensão: estoura
          const antes = sim.acesa[i];
          sim.acesa[i] = Math.min(1, (t - tc) / 0.35);
          if (!antes && sim.acesa[i] > 0) api.SOM.zap();
        }
      });
      for (const p of sim.faiscas) { p.vy += 120 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.t -= dt; }
      sim.faiscas = sim.faiscas.filter((p) => p.t > 0);
      // o fim: todas acesas → os postes ligam e vence; senão, explica o que faltou
      const casas = nos.map((n, i) => i).filter((i) => nos[i].tipo === 'c');
      const todas = casas.every((i) => sim.acesa[i] >= 1);
      const fimEnergia = (sim.maxProf + 1) * PASSO_T + 0.5;
      if (sim.ok == null) {
        if (todas) { sim.postes = Math.min(1, sim.postes + dt * 2.2); if (sim.postes >= 1 && sim.fimT == null) sim.fimT = t + 0.5; }
        else if (t > fimEnergia && sim.fimT == null) sim.fimT = t + 0.3;
        if (sim.fimT != null && t >= sim.fimT) {
          sim.ok = todas;
          if (todas) api.fim(true, usado(), 'A cidade acendeu! Você usou ' + usado() + ' m de fio.', { acesas: casas.length, total: casas.length });
          else {
            const apagadas = casas.filter((i) => !(sim.acesa[i] >= 1)).length;
            api.fim(false, usado(), sim.altaTensao ? 'Uma casa foi ligada sem passar pelo transformador: a tensão da usina é alta demais para ela.'
              : sim.queimou ? 'Sobrecarga! Um fio levava energia para casas demais e queimou. Divida em mais de um caminho.'
                : 'Faltou energia em ' + apagadas + (apagadas === 1 ? ' casa' : ' casas') + ': ligue todas até a usina.',
              { curto: !!(sim.altaTensao || sim.queimou), acesas: casas.length - apagadas, total: casas.length });
          }
        }
      }
    }
    function parar() { sim = null; }

    /* --- o desenho --- */
    function desenhar(g) {
      // o céu à noite, a lua, as estrelas piscando
      for (let y = 0; y < CHAO; y++) R(g, 0, y, LW, 1, y < 40 ? '#0b1026' : y < 80 ? '#121a38' : '#1a2448');
      for (let i = 0; i < 40; i++) { const x = (i * 53) % LW, y = (i * 29) % 70; if ((Math.sin(tempo * 2 + i) + 1) > 0.4) R(g, x, y, 1, 1, i % 3 ? '#c8d4ff' : '#ffffff'); }
      disco(g, 214, 18, 7, '#f4ecc8'); disco(g, 217, 16, 6, '#121a38');
      for (let x = 0; x < LW; x++) { const h = 8 + Math.round(Math.sin(x * 0.04) * 4 + Math.sin(x * 0.11) * 2); R(g, x, CHAO - h, 1, h, '#0f1630'); }
      // o chão e a rua
      R(g, 0, CHAO, LW, LH - CHAO, '#1d2a1e'); R(g, 0, CHAO + 14, LW, 12, '#22252e');
      for (let x = 2; x < LW; x += 14) R(g, x, CHAO + 20, 6, 1, '#4a4f5c');
      const luzPoste = sim ? sim.postes : 0;
      // os postes, o transformador e a usina (atrás dos fios)
      nos.forEach((n) => {
        if (n.tipo === 'p' || n.tipo === 't') {
          R(g, n.x - 1, n.y, 2, CHAO - n.y, '#6a4a2e'); R(g, n.x - 5, n.y + 2, 10, 1, '#6a4a2e');
          // o braço da luz da rua, que acende no fim
          R(g, n.x + 1, n.y + 10, 5, 1, '#3a3f47'); R(g, n.x + 5, n.y + 11, 3, 2, luzPoste > 0 ? '#ffe08a' : '#4a505b');
          if (luzPoste > 0) cone(g, n.x + 6, n.y + 13, luzPoste);
          if (n.tipo === 't') {
            R(g, n.x - 5, n.y + 4, 10, 10, '#8a919c'); R(g, n.x - 5, n.y + 4, 10, 1, '#aab1bb'); R(g, n.x - 4, n.y + 13, 8, 1, '#5d6573');
            txt(g, 'T', n.x - 1, n.y + 6, '#1d2026'); R(g, n.x - 5, n.y + 14, 10, 2, '#f2c14e');
          }
        } else if (n.tipo === 'u') usina(g, n);
      });
      // a última dica: os fios de uma solução, tracejados (só montando)
      if (!sim && mostraSolucao) for (const [a, b] of F.solucao) tracejado(g, nos[a], nos[b]);
      // os fios (com uma barriguinha no meio)
      fios.forEach((f, k) => {
        const a = nos[f.a], b = nos[f.b];
        let cor = '#5d6573';
        if (sim) {
          if (sim.queimado[k]) cor = (tempo * 8) % 2 < 1 ? '#ff5a3a' : '#2a1a1a';
          else { const filho = sim.fioPai[f.b] === k ? f.b : sim.fioPai[f.a] === k ? f.a : -1; if (filho >= 0 && chegou(filho) && sim.t >= sim.prof[filho] * PASSO_T) cor = sim.at[filho] || nos[filho].tipo === 't' ? '#ffb02e' : '#ffd23a'; }
        }
        fio(g, a, b, cor);
        if (sim && !sim.queimado[k]) {
          // o brilho andando pelo fio, da usina para fora
          const filho = sim.fioPai[f.b] === k ? f.b : sim.fioPai[f.a] === k ? f.a : -1;
          if (filho >= 0) {
            const de = nos[sim.pai[filho]], para = nos[filho], t0 = (sim.prof[filho] - 1) * PASSO_T, u = (sim.t - t0) / PASSO_T;
            if (u >= 0 && u <= 1 && chegou(sim.pai[filho])) { const p = pontoFio(de, para, u); disco(g, p[0], p[1], 2, '#fff3b0'); R(g, Math.round(p[0]), Math.round(p[1]), 1, 1, '#ffffff'); }
          }
          // a carga em cada fio (aparece durante o teste)
          const ca = sim.carga[k];
          if (ca > 0) { const m = pontoFio(a, b, 0.5), s = ca + '/' + sim.cap[k]; txt(g, s, m[0] - txtW(s) / 2, m[1] - 9, ca > sim.cap[k] ? '#ff8a8a' : '#c8d4ff'); }
        }
      });
      // o fio sendo puxado
      if (arrasto) {
        const de = nos[arrasto.de], alvo = noEm(arrasto.x, arrasto.y), px = alvo >= 0 ? nos[alvo].x : arrasto.x, py = alvo >= 0 ? nos[alvo].y : arrasto.y;
        const L = Math.hypot(px - de.x, py - de.y), ok = L <= VAO && usado() + L <= F.limite;
        linha(g, de.x, de.y, px, py, ok ? '#ffe08a' : '#ff5a5a', 1);
        const s = Math.round(L) + ' M';
        txt(g, s, Math.min(LW - txtW(s) - 2, px + 4), py - 8, ok ? '#ffffff' : '#ff8a8a');
      }
      // as casas (na frente)
      nos.forEach((n, i) => { if (n.tipo === 'c') casa(g, n, sim ? sim.acesa[i] : 0); });
      // os pontos de ligação
      nos.forEach((n) => { R(g, n.x - 1, n.y - 1, 3, 3, '#e9ecef'); R(g, n.x, n.y, 1, 1, '#5d6573'); });
      if (sim) for (const p of sim.faiscas) R(g, p.x, p.y, 1, 1, p.t > 0.4 ? '#fff3b0' : '#ff8a3a');
    }
    function usina(g, n) {
      const x = n.x - 30, y = n.y - 4;
      R(g, x, y + 10, 30, CHAO - y - 10, '#3a3f52'); R(g, x, y + 10, 30, 1, '#5d6378');
      R(g, x + 4, y - 14, 6, 24, '#4a4f62'); R(g, x + 4, y - 14, 6, 2, '#c8402e');                    // a chaminé
      for (let k = 0; k < 3; k++) { const fy = y - 18 - k * 5 - ((tempo * 6) % 5); R(g, x + 5 + k, fy, 4 - k, 2, 'rgba(180,190,210,' + (0.4 - k * 0.1) + ')'); }
      for (let wx = x + 14; wx < x + 28; wx += 5) R(g, wx, y + 16, 3, 3, '#ffd27a');                  // a usina tem luz própria
      R(g, n.x - 2, n.y, 4, 14, '#8a919c');                                                            // a saída (isolador)
      txt(g, 'USINA', x + 3, CHAO - 9, '#c8d4ff');
    }
    function casa(g, n, acesa) {
      const w = n.grande ? 26 : 16, x = Math.round(n.x - w / 2), y = n.y + 2, h = CHAO - y;
      // telhado e paredes
      for (let k = 0; k < 6; k++) R(g, x - 1 + k, y - k, w + 2 - 2 * k, 1, '#7a3a2e');
      R(g, x, y + 1, w, h - 1, n.grande ? '#4a5570' : '#5a5070');
      R(g, x + w / 2 - 2, CHAO - 6, 4, 6, '#2a2232');
      // as janelas: acendem uma por uma
      const jan = n.grande ? [[x + 3, y + 5], [x + 9, y + 5], [x + 15, y + 5], [x + 20, y + 5]] : [[x + 2, y + 5], [x + w - 5, y + 5]];
      jan.forEach(([jx, jy], k) => {
        const on = acesa > 0 && acesa >= (k + 1) / jan.length - 0.01;
        R(g, jx, jy, 3, 3, acesa < 0 ? ((tempo * 10) % 2 < 1 ? '#ff5a3a' : '#2a1a1a') : on ? '#ffd27a' : '#1d2235');
        if (on) { g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,200,90,0.18)'; g.fillRect(jx - 2, jy - 2, 7, 7); g.restore(); }
      });
      // quanto a casa gasta
      const s = String(n.gasta);
      R(g, n.x - 4, y - 14, 9, 7, n.grande ? '#f29a2e' : '#2a2e35'); txt(g, s, n.x - 1, y - 13, '#ffffff');
    }
    function cone(g, x, y, k) {
      g.save(); g.globalCompositeOperation = 'lighter';
      const gr = g.createLinearGradient(0, y, 0, CHAO + 14);
      gr.addColorStop(0, 'rgba(255,224,138,' + (0.35 * k).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,224,138,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(x - 1, y); g.lineTo(x + 2, y); g.lineTo(x + 12, CHAO + 14); g.lineTo(x - 11, CHAO + 14); g.closePath(); g.fill();
      g.restore();
    }
    function dica(n, total) { mostraSolucao = n >= total && total > 0; }
    return { iniciar, atualizar, desenhar, toque, testar, parar, material, dica, sempre: true,
      // (para os testes) liga fios entre pontos pelo índice
      _liga(lista) { fios = lista.map(([a, b]) => ({ a, b })); return usado(); }, _sim: () => sim, _nos: () => nos };
  }

  // o fio com barriga: um ponto no fio (u de 0 a 1) e o desenho em pedacinhos
  function pontoFio(a, b, u) { const L = Math.hypot(b.x - a.x, b.y - a.y), sag = L * 0.08; return [a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u + sag * 4 * u * (1 - u)]; }
  function fio(g, a, b, cor) {
    let p = pontoFio(a, b, 0);
    for (let i = 1; i <= 8; i++) { const q = pontoFio(a, b, i / 8); M.DES.linha(g, p[0], p[1], q[0], q[1], cor, 1); p = q; }
  }
  function tracejado(g, a, b) {
    g.fillStyle = 'rgba(255,236,150,0.8)';
    for (let i = 0; i <= 24; i++) if (i % 2 === 0) { const p = pontoFio(a, b, i / 24); g.fillRect(Math.round(p[0]), Math.round(p[1]) + 1, 1, 1); }
  }
  function distSeg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, k = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(px - ax - k * dx, py - ay - k * dy);
  }
})();
