/* Trivento Experience — AGRONOMIA · o FIM da fase 1 (DL.Agro.fim): estrelas, precisão, abelhas salvas, a decisão (aplicar ou
   esperar) e o BESTIÁRIO DO AGRÔNOMO (os bichos que já passaram pelo seu pano). Daqui a pessoa joga de novo, troca de talhão,
   segue para o DRONE (a mesma partida: a pontuação final soma as duas fases) ou sai. Quem não vai para o drone registra só a
   fase 1 (o ranking é o mesmo, agro_drone). */
(function () {
  'use strict';
  const DL = window.DL, Agro = DL.Agro, Bio = DL.Bio, MG = DL.MG;
  const CFG = Agro.CFG, D = Agro.DADOS, Som = Agro.Som, Bichos = Agro.Bichos;
  const R = Bio.R, COR = Bio.COR, clamp = Bio.clamp, Botao = Bio.Botao, larg = Bio.larg;
  const escreve = (g, s, x, y, cor, o) => MG.escreve(g, s, x, y, cor, o);

  /* ---------------- o bestiário (salvo no aparelho) */
  const CHAVE = 'trivento-agro-bestiario';
  const Bestiario = (Agro.Bestiario = {
    vistos() { try { return JSON.parse(localStorage.getItem(CHAVE) || '{}') || {}; } catch (e) { return {}; } },
    marca(lista) { const v = this.vistos(), novos = lista.filter((b) => !v[b]); lista.forEach((b) => { v[b] = 1; }); try { localStorage.setItem(CHAVE, JSON.stringify(v)); } catch (e) { /* só agora */ } return novos; },
    ORDEM: Object.keys(D.BICHOS),
  });

  /* ---------------- a nota (até 300) */
  function calcula(op) {
    const P = CFG.PLACAR, feitas = op.notas.map((v, i) => (op.pulou[i] ? null : v)).filter((v) => v != null);
    const precisao = feitas.length ? feitas.reduce((s, v) => s + v, 0) / feitas.length : 0;
    const certo = op.decisao === (op.rodada.esperar ? 'esperar' : 'aplicar');
    const tempo = op.tempo <= P.tempoBom ? 1 : clamp(1 - (op.tempo - P.tempoBom) / (P.tempoRuim - P.tempoBom), 0, 1);
    const total = Math.round(P.etapas * precisao + P.abelhas * (op.abelhas / 100) + (certo ? P.decisao : 0) + P.tempo * tempo);
    const estrelas = total >= P.estrelas[2] ? 3 : total >= P.estrelas[1] ? 2 : 1;
    return { total: clamp(total, 0, 300), estrelas, precisao: Math.round(precisao * 100), certo, abelhas: Math.round(op.abelhas) };
  }
  Agro.calcula = calcula;

  // o registro só da fase 1 (quem sai daqui sem ir para o drone)
  function registra(op, nota, salvo) {
    const diz = (s) => { salvo.texto = s; };
    if (!DL.Desafios) return diz('Pontuação guardada neste aparelho.');
    Promise.resolve().then(() => DL.Desafios.registrarMinigame(CFG.ID, nota.total, op.partida, null)).then((r) => {
      if (r && r.motivo === 'recorde') { diz('Novo recorde! +' + r.ganho + ' no ranking geral'); if (DL.game && DL.game.toast) DL.game.toast('+' + r.ganho + ' pts · Agronomia', 'ok'); }
      else if (r && r.motivo === 'sem-recorde') diz(r.recordeJogo ? 'Seu recorde: ' + r.recordeJogo.pontos + ' pontos' : 'Pontuação registrada.');
      else if (r && r.motivo === 'sem-perfil') diz('Sem cadastro, não entra no ranking.');
      else diz('Sem conexão: a pontuação não foi registrada.');
    }).catch((e) => { console.warn('[Trivento] registrar ' + CFG.ID, e); diz('Sem conexão: a pontuação não foi registrada.'); });
  }

  // o conselho de cada etapa, para a tela final
  const DICA = { amostrar: 'Conte só as pragas: joaninha e vespinha são amigas.', decidir: 'Compare a contagem com o nível de ação antes de decidir.',
    escolher: 'Leia o rótulo: praga certa, carência, abelhas e inimigos naturais.', preparar: 'EPI completo, dose na zona verde e o produto com o tanque pela metade.',
    aplicar: 'Velocidade constante, barra baixa e atenção ao vento.', conferir: 'Tríplice lavagem: 1/4 de água, agite, despeje no tanque. 3 vezes.' };
  Agro.fim = (op) => Bio.ir(telaFim(op));
  function telaFim(op) {
    const nota = calcula(op), T = op.rodada.T, novos = Bestiario.marca(Object.keys(op.vistos).length ? Object.keys(op.vistos) : op.rodada.bichos.filter((b, i, a) => a.indexOf(b) === i));
    const salvo = { texto: '' };
    let t = 0, vistas = 0, registrado = false;
    const seg = Math.round(op.tempo), tempo = Math.floor(seg / 60) + ':' + String(seg % 60).padStart(2, '0');
    const LINHAS = [['Precisão', nota.precisao + '%'], ['Abelhas felizes', nota.abelhas + '%'], ['Decisão', nota.certo ? (op.decisao === 'esperar' ? 'esperou, certo!' : 'aplicou, certo!') : (op.decisao === 'esperar' ? 'devia aplicar' : 'devia esperar')], ['Tempo', tempo], ['Fase 1', nota.total + ' / 300']];
    // sai sem drone: registra a fase 1 (uma vez)
    const fase1 = () => { if (!registrado) { registrado = true; registra(op, nota, salvo); } };
    function L() {
      const W = Bio.W, H = Bio.H, y0 = Bio.ALT_BARRA + 5;
      if (Bio.emPe()) { const w = W - 10, h = H - y0 - 5; return { pe: true, x: 5, y: y0, w, h, bx: 15, bw: w - 20, by: y0 + 150, tx: 15, tw: w - 20, ty: y0 + 52 }; }
      const w = Math.min(W - 12, 470), h = Math.min(H - y0 - 5, 236), x = Math.round((W - w) / 2), y = y0 + Math.round((H - y0 - 5 - h) / 2), bw = Math.round(w * 0.44);
      return { x, y, w, h, bx: x + 10, bw, by: y + 26, tx: x + bw + 22, tw: w - bw - 32, ty: y + 68 };
    }
    const r = (i) => () => { const l = L(); if (l.pe) return [l.x + 8 + (i % 2) * Math.floor((l.w - 12) / 2), l.y + l.h - 46 + Math.floor(i / 2) * 22, Math.floor((l.w - 20) / 2), 19]; const w = Math.floor((l.w - 28) / 4); return [l.x + 8 + i * (w + 4), l.y + l.h - 28, w, 21]; };
    const pronta = () => t > 0.5;
    return {
      titulo: 'Fim da rodada', tituloCurto: ['Fim'], resultado: { nota, salvo },
      botoes: [
        new Botao({ rotulo: 'Ir para o drone', cor: COR.amarelo, principal: true, r: r(0), acao: () => pronta() && Agro.Fluxo.drone(op, nota) }),
        new Botao({ rotulo: 'Jogar de novo', cor: COR.creme, r: r(1), acao: () => { if (!pronta()) return; fase1(); Agro.Campo.abrir(op.k); } }),
        new Botao({ rotulo: 'Outro talhão', cor: COR.creme, r: r(2), acao: () => { if (!pronta()) return; fase1(); Agro.Fluxo.escolher(); } }),
        new Botao({ rotulo: 'Sair', cor: COR.creme, r: r(3), acao: () => { fase1(); Bio.fechar(); } }),
      ],
      entrar() {
        Som.toca('bom');
        MG.salvaResultado({ minigame: CFG.ID, fase: 1, tempo_ms: Math.round(op.tempo * 1000), estrelas: nota.estrelas, xp: nota.total });
      },
      // fechar a janela pelo X também conta como sair sem drone
      sair() { if (!registrado && !op.foiDrone) fase1(); },
      update(dt) {
        t += dt;
        const n = Math.min(nota.estrelas, Math.floor((t - 0.6) / 0.38) + 1);
        if (t > 0.6 && n > vistas) { vistas = n; const [x, y] = estrela(n - 1); Bio.estoura(x, y, COR.amarelo, 18); Som.toca(n === 3 ? 'perfeito' : 'estrela'); }
      },
      draw(g, tt) {
        MG.fundoFesta(g, tt * 0.35, Bio.W, Bio.H);
        const l = L(); Bio.caixa(g, l.x, l.y, l.w, l.h, COR.creme);
        // o título e as estrelas
        const tit = T.nome + ': rodada feita!', cx = l.pe ? Bio.W / 2 : l.tx + l.tw / 2;
        escreve(g, tit, cx, l.y + 8, COR.verdeE, { alinha: 'c', esc: !l.pe && larg(tit, 2) <= l.tw ? 2 : 1 });
        for (let i = 0; i < 3; i++) { const [x, y] = estrela(i), on = i < vistas; Bio.Arte.estrelaGrande(g, x, y, on, on ? Bio.saidaVolta(clamp((t - 0.6 - i * 0.38) / 0.3, 0, 1)) : 1); }
        const pass = l.pe ? 12 : 13;
        LINHAS.forEach(([a, b], i) => { const y = l.ty + i * pass; escreve(g, a, l.tx, y, COR.cinzaE); escreve(g, b, l.tx + l.tw, y, i === 4 ? COR.azulE : COR.tinta, { alinha: 'd' }); R(g, l.tx, y + 9, l.tw, 1, 'rgba(90,60,60,0.18)'); });
        if (salvo.texto) escreve(g, salvo.texto, l.tx, l.ty + 5 * pass + 4, COR.azulE);
        // o bestiário: os bichos vistos em cor, os que faltam em sombra; os novos piscam
        bestiario(g, l, tt);
        if (!l.pe) etapas(g, l);
      },
    };
    // a rodada etapa por etapa: o ícone, a barrinha e a nota; embaixo, o conselho da etapa mais fraca
    function etapas(g, l) {
      const n = D.ETAPAS.length, x0 = l.x + 10, w = l.w - 20, cw = Math.floor(w / n), y0 = l.y + l.h - 28 - 78;
      escreve(g, 'Sua rodada, etapa por etapa', x0, y0, COR.tinta);
      let pior = -1;
      D.ETAPAS.forEach((E, i) => {
        const v = op.notas[i], x = x0 + i * cw, y = y0 + 12, cx = x + Math.round(cw / 2);
        Bio.Arte.icone(g, E.icone, cx - 12, y, 2);
        const bw = cw - 14, bx = x + 7, byy = y + 27;
        R(g, bx, byy, bw, 5, '#e2d4b0');
        if (v == null) { escreve(g, 'pulou', cx, byy + 8, '#a89a7a', { alinha: 'c' }); return; }
        if (pior < 0 || v < op.notas[pior]) pior = i;
        R(g, bx, byy, Math.round(bw * v), 5, v > 0.8 ? COR.verde : v > 0.45 ? COR.amarelo : COR.vermelho);
        escreve(g, Math.round(v * 100) + '%', cx, byy + 8, COR.tinta, { alinha: 'c' });
      });
      // só dá conselho se alguma etapa ficou abaixo de "perfeito"
      if (pior >= 0 && op.notas[pior] <= 0.8) {
        const E = D.ETAPAS[pior], txt = (op.erros && op.erros[pior]) ? op.erros[pior] + ' ' + DICA[E.id] : DICA[E.id];
        Bio.quebra('Para melhorar (' + E.nome + '): ' + txt, w, 1).slice(0, 2).forEach((ln, j) => escreve(g, ln, x0, y0 + 57 + j * 9, COR.vermelhoE));
      }
    }
    function bestiario(g, l, tt) {
      const v = Bestiario.vistos(), lista = Bestiario.ORDEM, cols = 4, cw = Math.floor(l.bw / cols), chh = l.pe ? 30 : Math.min(44, Math.floor((l.h - 26 - 40) / 2)), e = chh / 44;
      const by = l.pe ? l.y + l.h - 46 - 2 * chh - 18 : l.by;
      escreve(g, 'Bestiário do Agrônomo  ' + lista.filter((b) => v[b]).length + '/' + lista.length, l.bx, by - (l.pe ? 12 : 14), COR.tinta);
      lista.forEach((b, i) => {
        const x = l.bx + (i % cols) * cw, y = by + Math.floor(i / cols) * chh, novo = novos.includes(b);
        R(g, x + 1, y + 1, cw - 2, chh - 2, novo && Math.floor(tt * 3) % 2 ? '#fff3c4' : '#efe4c6'); R(g, x + 1, y + chh - 2, cw - 2, 1, '#d8c8a0');
        if (v[b]) { const p = Bichos.POSE(); p.t = tt; p.onda = tt * 5 + i; p.asa = b === 'abelha' || b === 'vespinha' || b === 'mosca_branca' ? 1 : 0; Bichos.desenha(g, b, p, e * 0.8, x + cw / 2, y + chh / 2); }
        else escreve(g, '?', x + cw / 2, y + chh / 2 - 4, '#c4b48a', { alinha: 'c', esc: 2 });
      });
    }
    function estrela(i) { const l = L(), cx = l.pe ? Bio.W / 2 : l.tx + l.tw / 2; return [Math.round(cx + (i - 1) * 32), l.y + (l.pe ? 34 : 42) - (i === 1 ? 2 : 0)]; }
  }
})();
