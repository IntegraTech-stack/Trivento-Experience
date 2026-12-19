/* Trivento Experience — DRONE DE PRECISÃO · a TELA FINAL (DL.Drone.Final), por cima do campo, no mesmo jeito da fase 1:
   estrelas pulando, os 4 critérios com barrinha (diagnóstico 30 · carga 25 · precisão 25 · economia 20), a comparação do
   produto usado com o do trator, a cobertura do mapa, o total contando; à direita o DIÁRIO DO AGRÔNOMO (8 selos que ficam
   salvos neste aparelho); embaixo uma curiosidade (só as aprovadas no MOODBOARD, D7) e os botões
   Jogar de novo · Outra missão · Sair.
   Aqui também fica o registro: ranking (agro_drone: fase 1 + drone, até 800), melhor resultado, figurinha do álbum. */
(function () {
  'use strict';
  const DL = window.DL, Dr = DL.Drone, Bio = DL.Bio, MG = DL.MG;
  const CFG = Dr.CFG, Som = Dr.Som;
  const R = Bio.R, COR = Bio.COR, clamp = Bio.clamp, larg = Bio.larg;
  const escreve = (g, s, x, y, cor, o) => MG.escreve(g, s, x, y, cor, o);
  const volta = (k) => 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2);
  const relogio = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const CHAVE = 'trivento-drone-diario';

  /* ---------------- o Diário do Agrônomo: os selos */
  const SELOS = [
    { id: 'mapa', nome: 'Mapa caprichado', ic: 'dr_mapa', cor: '#6fb143', ficha: 'Mapeou 90% ou mais do talhão.', ok: (s) => s.r1.cobertura >= 0.9 },
    { id: 'olho', nome: 'Olho clínico', ic: 'lupa', cor: '#7cc0f4', ficha: 'Acertou a causa de todas as manchas.', ok: (s) => s.n.diag >= 1 },
    { id: 'alarme', nome: 'Alarme desligado', ic: 'sirene', cor: '#ffd166', ficha: 'Viu que o alarme falso não precisava de produto.', ok: (s) => s.r2.manchas.some((q) => q.tipo === 'alarme' && q.causa === 'alarme' && q.carga === null) },
    { id: 'mira', nome: 'Mira certeira', ic: 'dr_gota', cor: '#c88cf0', ficha: 'Tratou todas as manchas, sem deixar falha.', ok: (s) => s.n.prec >= 0.95 },
    { id: 'abelhas', nome: 'Amigo das abelhas', ic: 'coracao', bicho: 'abelha', cor: '#ffd98a', ficha: 'Nem uma gota na colmeia nem no vizinho.', ok: (s) => !s.r2.abelhas && !s.r2.vizinho && s.r2.total > 0 },
    { id: 'economia', nome: 'Gota contada', ic: 'dr_tanque', cor: '#5ec8c0', ficha: 'Gastou bem menos produto que o trator e sem desperdício.', ok: (s) => s.n.economia >= 0.75 },
    { id: 'piloto', nome: 'Voo liso', ic: 'dr_drone', cor: '#ff6fb3', ficha: 'Nenhuma batida: nem árvore, nem fio, nem passarinho.', ok: (s) => !s.r1.batidas },
    { id: 'vacas', nome: 'Vacas em paz', ic: 'dr_vento', bicho: 'vaca', cor: '#bfe39a', ficha: 'Nenhuma vaca saiu correndo do barulho.', ok: (s) => !s.sustos },
  ];
  const diario = () => { try { return JSON.parse(localStorage.getItem(CHAVE) || '{}') || {}; } catch (e) { return {}; } };
  function marca(ids) { const d = diario(), novos = ids.filter((id) => !d[id]); novos.forEach((id) => { d[id] = Date.now(); }); try { localStorage.setItem(CHAVE, JSON.stringify(d)); } catch (e) { /* só agora */ } return novos; }

  /* ---------------- as curiosidades (as 5 aprovadas, MOODBOARD D7: sem números do mundo real) */
  const CURIOSIDADE = {
    daninha: 'Plantas daninhas competem com a cultura por água, luz e nutrientes.',
    ndvi: 'Plantas saudáveis refletem mais luz infravermelha, e é isso que os mapas de vigor mostram.',
    deriva: 'Deriva é o desvio do produto para fora do alvo, e o vento e a altura aumentam esse desvio.',
    praga: 'Pragas costumam aparecer em reboleiras: manchas que começam pequenas e crescem.',
    visita: 'Um talhão de várias cores no mapa pede uma visita ao campo antes de qualquer aplicação.',
  };
  const TITULO = ['Dá para melhorar!', 'Missão cumprida!', 'Muito bem, agrônomo!', 'Agricultura de precisão!'];

  /* ---------------- o registro (uma vez por missão) */
  function registra(op, nota, est) {
    if (op.registrado) return null; op.registrado = true;
    const bruto = Math.round((op.fase1 || 0) + nota.pontos), tempo = Math.round(op.mision);
    const aviso = { texto: 'Salvando sua pontuação…', cor: COR.azulE };
    try {
      MG.salvaResultado({ minigame: CFG.ID, fase: 0, tempo_ms: tempo * 1000, estrelas: est, xp: bruto });
      const antes = MG.melhor(CFG.ID); if (!antes || bruto >= antes.xp) MG.gravaMelhor(CFG.ID, { estrelas: Math.max(est, (antes && antes.estrelas) || 0), xp: bruto, tempo_ms: tempo * 1000 });
    } catch (e) { console.warn('[Trivento] salvar drone', e); }
    Dr.Fluxo.grava(op.n, est);
    if (DL.Desafios && DL.Desafios.registrarMinigame) {
      Promise.resolve().then(() => DL.Desafios.registrarMinigame(CFG.ID, bruto, op.partida, tempo)).then((res) => {
        if (res && res.motivo === 'recorde') { aviso.texto = 'Novo recorde! +' + res.ganho + ' pontos no ranking.'; if (DL.game && DL.game.toast) DL.game.toast('+' + res.ganho + ' pts · Agronomia', 'ok'); }
        else if (res && res.motivo === 'sem-recorde') aviso.texto = res.melhorouJogo ? 'Novo recorde no ranking do minigame!' : 'Pontuação registrada.';
        else if (res && res.motivo === 'sem-perfil') aviso.texto = 'Sem cadastro, a pontuação não entra no ranking.';
        else aviso.texto = 'Sem conexão: a pontuação não foi registrada.';
      }).catch((e) => { console.warn('[Trivento] registrar ' + CFG.ID, e); aviso.texto = 'Sem conexão: a pontuação não foi registrada.'; });
    } else aviso.texto = 'Pontuação guardada neste aparelho.';
    return aviso;
  }
  // a figurinha do álbum da Agronomia: a primeira nova que ele merece (a lendária só com 3 estrelas)
  function figurinha(nota, est, r2) {
    const col = Dr.Album.colecao, lista = Dr.Album.FIGURINHAS;
    const cands = [est === 3 && 'agro_safra', 'agro_drone', !r2.abelhas && !r2.vizinho && nota.economia >= 0.6 && 'agro_trator', nota.diag >= 1 && 'agro_gota', 'agro_broto'].filter(Boolean);
    const fid = cands.find((x) => !col.tem(x)); if (!fid) return null;
    col.ganha(fid); return lista.find((f) => f.id === fid);
  }

  Dr.Final = function (op) {
    const r1 = op.resultados[0] || {}, r2 = op.resultados[1] || { manchas: [], total: 0 }, nota = r2.nota || Dr.Tratar.nota(op.M, r2), est = nota.estrelas;
    const sustos = op.M.sustos || 0, ctx = { r1, r2, n: nota, sustos };
    const ganhos = SELOS.filter((s) => { try { return s.ok(ctx); } catch (e) { return false; } }).map((s) => s.id), novos = marca(ganhos), todos = diario();
    const aviso = registra(op, nota, est), fig = figurinha(nota, est, r2);
    const certas = r2.manchas.filter((q) => q.causa === q.tipo).length;
    const P = CFG.PESO, LINHAS = [
      { nome: 'Diagnóstico', valor: certas + ' de ' + r2.manchas.length + ' manchas', q: nota.diag, pts: P.diagnostico },
      { nome: 'Carga certa', valor: Math.round(nota.carga * 100) + '%', q: nota.carga, pts: P.carga },
      { nome: 'Precisão', valor: (r2.abelhas || r2.vizinho ? (r2.abelhas + r2.vizinho) + ' deriva' + (r2.abelhas + r2.vizinho > 1 ? 's' : '') : 'sem deriva'), q: nota.prec, pts: P.precisao },
      { nome: 'Economia', valor: nota.desperdicio > CFG.PERDE.borda + 0.25 ? 'muita gota fora' : nota.desperdicio > CFG.PERDE.borda ? 'pouca gota fora' : 'sem desperdício', q: nota.economia, pts: P.economia },
    ];
    const cur = r2.abelhas || r2.vizinho ? CURIOSIDADE.deriva : nota.diag < 1 ? CURIOSIDADE.visita : [CURIOSIDADE.ndvi, CURIOSIDADE.praga, CURIOSIDADE.daninha][op.n % 3];
    const f = { t: 0, tSel: 0, mostra: 0, estrelaVista: 0, sel: novos[0] || ganhos[0] || null };
    const pe = () => Bio.emPe() || Bio.W < 330;
    function L() {
      const W = Bio.W, H = Bio.H, y0 = 24, x = 5, w = W - 10, h = H - y0 - 4;
      if (pe()) { const cel = Math.min(28, Math.floor((w - 16) / 8)); return { x, y: y0, w, h, pe: true, cx: x + 8, cw: w - 16, cy: y0 + 30, bx: x + Math.round((w - cel * 8) / 2), by: y0 + h - 82, cel, cols: 8, bot: [x + 6, y0 + h - 24, w - 12] }; }
      const cw = Math.round(w * 0.58), cel = Math.max(24, Math.min(36, Math.floor((w - cw - 16) / 4), Math.floor((h - 24 - 30 - 48) / 2)));   // (tela baixa: selos menores, para a curiosidade caber inteira)
      return { x, y: y0, w, h, pe: false, cx: x + 8, cw: cw - 12, cy: y0 + 30, bx: x + cw + 6, by: y0 + 30, cel, cols: 4, bot: [x + 6, y0 + h - 24, w - 12] };
    }
    function celula(i) { const l = L(); return [l.bx + (i % l.cols) * l.cel, l.by + Math.floor(i / l.cols) * l.cel, l.cel, l.cel]; }
    const rb = (i) => () => { const l = L(), [bx, by, bw] = l.bot, w3 = Math.floor((bw - 8) / 3); return [bx + i * (w3 + 4), by, w3, 20]; };
    f.botoes = [
      new Bio.Botao({ rotulo: 'Jogar de novo', icone: 'play', r: rb(0), principal: true, acao: () => Dr.Jogo.abrir(op.n, op.dr.cor) }),
      new Bio.Botao({ rotulo: 'Outra missão', r: rb(1), cor: COR.creme, acao: () => Dr.Fluxo.escolher() }),
      new Bio.Botao({ rotulo: 'Sair', r: rb(2), cor: COR.creme, acao: () => Bio.fechar() }),
    ];
    f.update = (dt) => {
      f.t += dt;
      const n = Math.min(est, Math.floor((f.t - 0.5) / 0.35) + 1);
      if (f.t > 0.5 && n > f.estrelaVista) { f.estrelaVista = n; Som.toca('estrela'); }
      f.mostra = Math.min(nota.pontos, f.mostra + dt * Math.max(120, nota.pontos / 1.2));
    };
    f.toque = (tipo, x, y) => {
      if (tipo !== 'down' && tipo !== 'move') return;
      const i = SELOS.findIndex((_, j) => { const c = celula(j); return x >= c[0] && y >= c[1] && x < c[0] + c[2] && y < c[1] + c[3]; });
      if (i >= 0 && tipo === 'down') f.tSel = f.t;
      if (i >= 0 && f.sel !== SELOS[i].id) { f.sel = SELOS[i].id; if (tipo === 'down') Som.toca('dr_carta'); }
    };
    f.draw = (g, t) => {
      const l = L(), entra = clamp(f.t / 0.3, 0, 1);
      g.globalAlpha = 0.6 * entra; R(g, 0, 20, Bio.W, Bio.H, '#0c0a12'); g.globalAlpha = 1;
      const dy = Math.round((1 - volta(entra)) * 30), y = l.y + dy;
      Bio.caixa(g, l.x, y, l.w, l.h, COR.creme);
      escreve(g, TITULO[est], l.x + l.w / 2, y + 5, COR.azulE, { alinha: 'c' });
      if (l.w > 470) escreve(g, 'Missão ' + op.n + ' · ' + op.ms.nome, l.x + l.w - 8, y + 5, COR.cinzaE, { alinha: 'd' });   // (no celular a barra de cima já diz)
      for (let i = 0; i < 3; i++) {
        const tem = i < f.estrelaVista, kk = tem ? clamp((f.t - 0.5 - i * 0.35) / 0.25, 0, 1) : 0, sobe = tem ? Math.round((1 - volta(kk)) * 6) : 0;
        g.globalAlpha = tem ? 1 : 0.22; Bio.Arte.icone(g, 'estrela', l.x + l.w / 2 - 22 + i * 15, y + 15 - sobe); g.globalAlpha = 1;
      }
      // os 4 critérios
      // (a altura das linhas acompanha a janela: nada de faixa vazia em cima dos botões)
      const lh = l.pe ? 12 : clamp(Math.floor((l.bot[1] - l.cy - 96) / 4), 13, 22);
      LINHAS.forEach((ln, i) => {
        const a = clamp((f.t - 0.2 - i * 0.08) / 0.2, 0, 1); if (!a) return;
        const yy = l.cy + i * lh + dy, x0 = l.cx - Math.round((1 - a) * 8);
        g.globalAlpha = a;
        escreve(g, ln.nome, x0, yy, COR.tinta);
        escreve(g, ln.valor + '  ' + Math.round(ln.q * ln.pts) + '/' + ln.pts, l.cx + l.cw, yy, COR.azulE, { alinha: 'd' });
        const by = yy + 8, cor = ln.q >= 0.8 ? '#4fb06a' : ln.q >= 0.5 ? '#e0a41c' : '#d8604f';
        R(g, l.cx, by, l.cw, 2, 'rgba(60,40,30,0.18)'); R(g, l.cx, by, Math.round(l.cw * clamp(ln.q, 0, 1) * clamp((f.t - 0.4 - i * 0.08) / 0.5, 0, 1)), 2, cor);
        g.globalAlpha = 1;
      });
      // o produto: drone × trator (no jogo)
      let yy = l.cy + 4 * lh + 3 + dy, sob = lh - 13;
      if (f.t > 0.7) {
        const k = clamp((f.t - 0.7) / 0.6, 0, 1), bw = l.cw - 46, usa = clamp(1 - nota.economiaPct, 0.02, 1);
        escreve(g, 'Produto', l.cx, yy, COR.tinta); escreve(g, Math.round(nota.economiaPct * 100) + '% a menos que o trator', l.cx + l.cw, yy, '#2f8a4a', { alinha: 'd' });
        const y1 = yy + 10 + Math.round(sob / 2), y2 = y1 + 9 + Math.round(sob / 2);
        escreve(g, 'Trator', l.cx, y1, COR.cinzaE); R(g, l.cx + 42, y1 + 1, Math.round(bw * k), 5, '#9a8a78');
        escreve(g, 'Drone', l.cx, y2, COR.cinzaE); R(g, l.cx + 42, y2 + 1, Math.max(1, Math.round(bw * usa * k)), 5, '#ff6fb3');
      }
      yy += 30 + Math.round(sob * 1.5);
      escreve(g, 'Mapa ' + Math.round((r1.cobertura || 0) * 100) + '% · tempo ' + relogio(op.mision), l.cx, yy, COR.cinzaE);
      yy += 11 + Math.round(sob / 2);
      escreve(g, 'Total ' + Math.round(f.mostra) + ' / ' + CFG.PONTOS + (op.fase1 ? '  (+ fase 1: ' + Math.round(op.fase1) + ')' : ''), l.cx, yy, COR.tinta);
      if (aviso && f.t > 1.2 && !l.pe) escreve(g, aviso.texto, l.cx, yy + 11, aviso.cor);
      if (fig && f.t > 1.6 && !l.pe) escreve(g, 'Figurinha nova no álbum: ' + fig.nome + '!', l.cx, yy + 21, Math.floor(t * 3) % 2 ? '#d8433b' : '#b8402f');
      // o Diário do Agrônomo
      const bt = l.by - 10 + dy, tem = SELOS.filter((s) => todos[s.id]).length;
      if (!l.pe) { escreve(g, 'Diário do Agrônomo', l.bx, bt, COR.azulE); escreve(g, tem + '/' + SELOS.length, l.x + l.w - 8, bt, COR.cinzaE, { alinha: 'd' }); }
      SELOS.forEach((s, i) => {
        const [cx, cy, cw, ch] = celula(i), Y = cy + dy, viu = !!todos[s.id], novo = novos.includes(s.id), agora = ganhos.includes(s.id), sel = f.sel === s.id;
        R(g, cx + 1, Y + 1, cw - 2, ch - 2, sel ? '#ffe9a8' : viu ? '#efe2c0' : '#ddd0b0');
        const r = Math.floor(cw / 2) - 4, mx = cx + cw / 2, my = Y + ch / 2;
        MG.disco(g, mx, my, r + 1, COR.contorno); MG.disco(g, mx, my, r, viu ? s.cor : '#b8ac94');
        if (viu && s.bicho) {   // (os selos dos bichos usam o próprio desenho do jogo)
          const B = Dr.Bichos, vaca = s.bicho === 'vaca', cv = vaca ? B.vaca(0, Math.floor(t * 3) % 4) : B.abelha(0, Math.floor(t * 18) & 1), k = vaca ? 1 : 2, ox = vaca ? -7 : 0;   // (só escala inteira: a vaca mostra a cabeça)
          g.save(); g.beginPath(); g.arc(mx, my, r, 0, 7); g.clip(); g.imageSmoothingEnabled = false;
          g.drawImage(cv, Math.round(mx - cv.width * k / 2 + ox), Math.round(my - cv.height * k / 2 + 2), cv.width * k, cv.height * k); g.restore();
        } else if (viu) { g.globalAlpha = agora ? 1 : 0.75; MG.icone(g, s.ic, Math.round(mx - 6), Math.round(my - 6)); g.globalAlpha = 1; }
        else escreve(g, '?', mx, my - 3, '#f6ecd2', { alinha: 'c' });
        if (novo) { const c2 = Math.floor(t * 4) % 2 ? '#ffd23a' : '#e0a41c'; R(g, cx, Y, cw, 1, c2); R(g, cx, Y + ch - 1, cw, 1, c2); R(g, cx, Y, 1, ch, c2); R(g, cx + cw - 1, Y, 1, ch, c2); }
      });
      const fy = celula(SELOS.length - 1)[1] + l.cel + 4 + dy, fx = l.pe ? l.cx : l.bx, fw = l.pe ? l.cw : l.x + l.w - l.bx - 8;
      const s = SELOS.find((q) => q.id === f.sel);
      if (!l.pe) {
        // a ficha do selo e a curiosidade; quando não cabem as duas (celular deitado), elas se revezam no mesmo lugar
        const cabe = Math.floor((l.bot[1] + dy - 4 - (fy + 32)) / 9), reveza = cabe < 2, curAgora = reveza && f.t - f.tSel > 4.5;
        if (curAgora) Bio.quebra(cur, fw, 1).slice(0, Math.max(2, Math.floor((l.bot[1] + dy - 4 - fy) / 9))).forEach((q, i) => escreve(g, q, fx, fy + i * 9, '#7a5a2a'));
        else if (s) { escreve(g, s.nome + (novos.includes(s.id) ? ' · NOVO!' : ganhos.includes(s.id) ? ' · nesta missão' : todos[s.id] ? '' : ' · ainda não'), fx, fy, todos[s.id] ? '#2f8a4a' : COR.cinzaE); Bio.quebra(s.ficha, fw, 1).slice(0, 2).forEach((q, i) => escreve(g, q, fx, fy + 9 + i * 9, COR.tinta)); }
        else escreve(g, 'Toque num selo para ler.', fx, fy, COR.cinzaE);
        if (f.t > 1.4 && !reveza) Bio.quebra('Você sabia? ' + cur, fw, 1).slice(0, Math.min(4, cabe)).forEach((q, i) => escreve(g, q, fx, fy + 32 + i * 9, '#7a5a2a'));
      }
    };
    f.nota = nota;
    return f;
  };
  Dr.Final.SELOS = SELOS;
})();
