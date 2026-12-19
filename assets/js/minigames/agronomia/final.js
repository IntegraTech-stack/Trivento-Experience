/* Trivento Experience — AGRONOMIA · a TELA FINAL (DL.Agro.Final). Aparece por cima da lavoura quando as 2 etapas acabam:
   estrelas (pulam uma por uma), as 6 contas da partida com barrinhas (identificação, produto, EPI, dose, cobertura,
   abelhas), o total contando até o fim, uma dica sobre a parte mais fraca e o BESTIÁRIO DO AGRÔNOMO (os bichos que você
   já viu, salvos neste aparelho; os novos piscam "NOVO"; tocar num bicho mostra a ficha). Botões: jogar de novo, outra
   plantação, drone, sair. Quem sai sem ir para o drone registra a fase 1 no ranking (o mesmo agro_drone, até 300).

     const f = Agro.Final(op)      op = a partida (jogo.js): resultados[0] (identificar) e [1] (combater)
     f.nota = { total, certo } · f.botoes · f.update(dt) · f.draw(g, t) · f.toque(tipo, x, y) · Agro.Final.registra(op) */
(function () {
  'use strict';
  const DL = window.DL, Agro = DL.Agro, Bio = DL.Bio, MG = DL.MG;
  const CFG = Agro.CFG, D = Agro.DADOS, I = Agro.Insetos, Som = Agro.Som;
  const R = Bio.R, COR = Bio.COR, clamp = Bio.clamp, larg = Bio.larg;
  const escreve = (g, s, x, y, cor, o) => MG.escreve(g, s, x, y, cor, o);
  const volta = (k) => MG.saidaVolta(k);
  const virgula = (v, n) => v.toFixed(n == null ? 1 : n).replace('.', ',');

  /* ---------------- o bestiário (salvo no aparelho) */
  const CHAVE = 'trivento-agro-bestiario2';
  const Bestiario = {
    vistos() { try { return JSON.parse(localStorage.getItem(CHAVE) || '{}') || {}; } catch (e) { return {}; } },
    marca(lista) { const v = this.vistos(), novos = lista.filter((b) => !v[b]); lista.forEach((b) => { v[b] = 1; }); try { localStorage.setItem(CHAVE, JSON.stringify(v)); } catch (e) { /* fica só nesta partida */ } return novos; },
  };
  // a silhueta escura de quem você ainda não viu
  const SOMBRAS = new Map();
  function silhueta(tipo) {
    let c = SOMBRAS.get(tipo);
    if (!c) {
      c = document.createElement('canvas'); c.width = c.height = I.QUADRO;
      const g = c.getContext('2d'); g.drawImage(I.quadro(tipo, { estado: 'parado', f: 0, dir: 14, nivel: 0 }), 0, 0);
      g.globalCompositeOperation = 'source-in'; g.fillStyle = '#4a4058'; g.fillRect(0, 0, c.width, c.height);
      SOMBRAS.set(tipo, c);
    }
    return c;
  }

  /* ---------------- a nota (até 300: metade cada etapa) e as estrelas */
  function calcula(op) {
    const r1 = op.resultados[0] || {}, r2 = op.resultados[1] || {}, F = CFG.FINAL;
    const total = Math.round(clamp((r1.precisao || 0) * 150 + (r2.precisao || 0) * 150, 0, 300));
    return { total, certo: (r1.precisao || 0) > 0.55 && (r2.precisao || 0) > 0.55, estrelas: F.ESTRELAS.filter((v) => total >= v).length };
  }

  // o registro só da fase 1 (quem sai daqui sem ir para o drone): uma vez por partida
  function registra(op) {
    if (!op.fim || op.registrado || op.foiDrone) return;
    op.registrado = true;
    if (!DL.Desafios || !DL.Desafios.registrarMinigame) return;
    Promise.resolve().then(() => DL.Desafios.registrarMinigame(CFG.ID, op.fim.nota.total, op.partida, null)).then((r) => {
      if (r && r.motivo === 'recorde' && DL.game && DL.game.toast) DL.game.toast('+' + r.ganho + ' pts · Agronomia', 'ok');
    }).catch((e) => console.warn('[Trivento] registrar ' + CFG.ID, e));
  }

  const DICA = {
    identificar: 'Olhe antes de tocar: joaninha, abelha, vespinha e crisopa são amigas.',
    produto: 'Leia os ícones do rótulo: praga certa, plantação certa e abelha protegida.',
    epi: 'Vista o EPI completo primeiro: leva segundos e protege a sua saúde.',
    medir: 'Solte um pouco antes da zona verde: as últimas gotas ainda caem.',
    trator: 'Siga as linhas de tráfego: uma faixa encostada na outra, sem repetir.',
    abelhas: 'Espere as abelhas voltarem para a colmeia antes de passar na borda.',
    tudo: 'Mandou muito bem! Agora tente o mesmo numa plantação mais difícil.',
  };
  const TITULO = ['Dá para melhorar!', 'Lavoura protegida!', 'Lavoura protegida!', 'Agrônomo de mão cheia!'];

  Agro.Final = function (op) {
    const k = op.k, r1 = op.resultados[0] || {}, r2 = op.resultados[1] || {}, nota = calcula(op), P = CFG.COMBATER.PESO;
    const vistosAgora = (r1.vistos || []).filter((b) => D.BESTIARIO[b]);
    const novos = Bestiario.marca(vistosAgora), todos = Bestiario.vistos(), ORDEM = I.ORDEM.filter((b) => D.BESTIARIO[b]);
    // as 6 contas: rótulo, valor, quanto da barra (0..1)
    const partes = r2.partes || {};
    const LINHAS = [
      { id: 'identificar', nome: 'Pragas achadas', valor: (r1.achadas || 0) + ' de ' + (r1.total || 0) + (r1.amigos ? ' · ' + r1.amigos + ' amigo' + (r1.amigos > 1 ? 's' : '') : ''), q: r1.precisao || 0 },
      { id: 'produto', nome: 'Produto', valor: r2.produto ? (r2.produtoErros ? (r2.produtoErros + 1) + 'ª tentativa' : 'de primeira!') : '-', q: (partes.produto || 0) / P.produto },
      { id: 'epi', nome: 'EPI', valor: r2.epiTempo ? virgula(r2.epiTempo) + ' s' + (r2.epiRecusas ? ' · tentou sem' : '') : '-', q: (partes.epi || 0) / P.epi },
      { id: 'medir', nome: 'Dose', valor: r2.dose ? virgula(r2.dose * 10) + ' medidas' + (r2.doseErros ? ' · ' + r2.doseErros + ' erro' + (r2.doseErros > 1 ? 's' : '') : '') : '-', q: (partes.medir || 0) / P.medir },
      { id: 'trator', nome: 'Cobertura', valor: Math.round((r2.cobertura || 0) * 100) + '%' + (r2.sobre > CFG.COMBATER.TRATOR.SOBRE_OK ? ' · repetiu ' + Math.round(r2.sobre * 100) + '%' : ''), q: r2.trator || 0 },
      { id: 'abelhas', nome: 'Abelhas', valor: r2.abelhas ? r2.abelhas + ' atingida' + (r2.abelhas > 1 ? 's' : '') : 'todas salvas', q: r2.abelhas ? clamp(1 - r2.abelhas / 3, 0, 1) : 1 },
    ];
    const fraca = LINHAS.slice().sort((a, b) => a.q - b.q)[0], dica = fraca.q >= 0.9 ? DICA.tudo : DICA[fraca.id];
    const f = { nota, t: 0, sel: novos[0] || null, mostra: 0, estrelaVista: 0 };
    const pe = () => Bio.emPe() || Bio.W < 300;
    // o layout: a caixa e, dentro dela, as contas (esquerda / em cima) e o bestiário (direita / embaixo)
    function L() {
      const W = Bio.W, H = Bio.H, y0 = Bio.ALT_BARRA + 4, x = 5, w = W - 10, h = H - y0 - 4;
      if (pe()) {
        const cel = Math.min(30, Math.floor((w - 16) / 4));
        return { x, y: y0, w, h, pe: true, cx: x + 8, cw: w - 16, cy: y0 + 32, bx: x + Math.round((w - cel * 4) / 2), by: Math.min(y0 + 32 + 6 * 13 + 74, y0 + h - 56 - 3 * (cel - 2) - 34), cel, bw: cel * 4, bot: [x + 6, y0 + h - 50, w - 12] };
      }
      const cw = Math.round(w * 0.56), cel = Math.max(26, Math.min(34, Math.floor((w - cw - 14) / 4)));
      return { x, y: y0, w, h, pe: false, cx: x + 8, cw: cw - 12, cy: y0 + 32, bx: x + cw + 6, by: y0 + 44, cel, bw: cel * 4, bot: [x + 6, y0 + h - 26, w - 12] };
    }
    function celula(i) { const l = L(); return [l.bx + (i % 4) * l.cel, l.by + Math.floor(i / 4) * (l.cel - 2), l.cel, l.cel - 2]; }
    // os botões (2 × 2 em pé; 4 numa linha deitado)
    const rb = (i) => () => {
      const l = L(), [bx, by, bw] = l.bot;
      if (l.pe) { const w2 = Math.floor((bw - 4) / 2); return [bx + (i % 2) * (w2 + 4), by + Math.floor(i / 2) * 24, w2, 20]; }
      const w4 = Math.floor((bw - 12) / 4); return [bx + i * (w4 + 4), by, w4, 20];
    };
    f.botoes = [
      new Bio.Botao({ rotulo: 'Jogar de novo', r: rb(0), acao: () => Agro.Jogo.abrir(k) }),
      new Bio.Botao({ rotulo: 'Outra lavoura', r: rb(1), cor: COR.creme, acao: () => Agro.Fluxo.escolher() }),
      new Bio.Botao({ rotulo: 'Ir pro drone', r: rb(2), cor: COR.verdeC, pulsa: true, principal: true, acao: () => Agro.Fluxo.drone(op, nota) }),
      new Bio.Botao({ rotulo: 'Sair', r: rb(3), cor: COR.creme, acao: () => Bio.fechar() }),
    ];
    f.update = (dt) => {
      f.t += dt;
      // as estrelas pulam uma por uma, cada uma com o seu plim
      const n = Math.min(nota.estrelas, Math.floor((f.t - 0.5) / 0.35) + 1);
      if (f.t > 0.5 && n > f.estrelaVista) { f.estrelaVista = n; Som.toca('estrela'); }
      f.mostra = Math.min(nota.total, f.mostra + dt * Math.max(80, nota.total / 1.2));
    };
    f.toque = (tipo, x, y) => {
      if (tipo !== 'down' && tipo !== 'move') return;
      const i = ORDEM.findIndex((_, j) => { const c = celula(j); return x >= c[0] && y >= c[1] && x < c[0] + c[2] && y < c[1] + c[3]; });
      if (i >= 0 && todos[ORDEM[i]] && f.sel !== ORDEM[i]) { f.sel = ORDEM[i]; if (tipo === 'down') Som.toca('ag_carta'); }
    };
    f.cursor = () => 'default';
    f.draw = (g, t) => {
      const l = L(), entra = clamp(f.t / 0.3, 0, 1);
      g.globalAlpha = 0.6 * entra; R(g, 0, Bio.ALT_BARRA, Bio.W, Bio.H, '#0c0a12'); g.globalAlpha = 1;
      const y = l.y + Math.round((1 - volta(entra)) * 30);
      Bio.caixa(g, l.x, y, l.w, l.h, COR.creme);
      // o título, a plantação e as estrelas
      escreve(g, TITULO[nota.estrelas], l.x + l.w / 2, y + 6, COR.azulE, { alinha: 'c' });
      escreve(g, (D.TALHOES[k] ? D.TALHOES[k].nome : k), l.x + l.w - 8, y + 6, COR.cinzaE, { alinha: 'd' });
      for (let i = 0; i < 3; i++) {
        const tem = i < f.estrelaVista, kk = tem ? clamp((f.t - 0.5 - i * 0.35) / 0.25, 0, 1) : 0, sobe = tem ? Math.round((1 - volta(kk)) * 6) : 0;
        g.globalAlpha = tem ? 1 : 0.22; Bio.Arte.icone(g, 'estrela', l.x + l.w / 2 - 22 + i * 15, y + 16 - sobe); g.globalAlpha = 1;
      }
      // as contas, uma linha cada, entrando em sequência
      LINHAS.forEach((ln, i) => {
        const a = clamp((f.t - 0.2 - i * 0.08) / 0.2, 0, 1); if (!a) return;
        const yy = l.cy + i * 13 + (y - l.y), x0 = l.cx - Math.round((1 - a) * 8);
        g.globalAlpha = a;
        escreve(g, ln.nome, x0, yy, COR.tinta);
        escreve(g, ln.valor, l.cx + l.cw, yy, COR.azulE, { alinha: 'd' });
        // a barrinha embaixo do texto (verde / amarela / vermelha)
        const by = yy + 8, cor = ln.q >= 0.8 ? '#4fb06a' : ln.q >= 0.5 ? '#e0a41c' : '#d8604f';
        R(g, l.cx, by, l.cw, 2, 'rgba(60,40,30,0.18)'); R(g, l.cx, by, Math.round(l.cw * clamp(ln.q, 0, 1) * clamp((f.t - 0.4 - i * 0.08) / 0.5, 0, 1)), 2, cor);
        g.globalAlpha = 1;
      });
      // o total contando e a dica da parte mais fraca
      const ty = l.cy + 6 * 13 + 2 + (y - l.y);
      escreve(g, 'Total ' + Math.round(f.mostra) + ' / 300', l.cx, ty, COR.tinta, { esc: 1 });
      const dl = Bio.quebra(dica, l.cw, 1).slice(0, 3);
      if (f.t > 1.2) dl.forEach((s, i) => escreve(g, s, l.cx, ty + 11 + i * 9, '#7a5a2a'));
      // o bestiário
      const bt = l.by - 12 + (y - l.y), vistos = ORDEM.filter((b) => todos[b]).length;
      escreve(g, l.pe ? 'Bestiário' : 'Bestiário do Agrônomo', l.bx, bt, COR.azulE);
      escreve(g, vistos + '/' + ORDEM.length, l.pe ? l.bx + l.bw : l.x + l.w - 8, bt, COR.cinzaE, { alinha: 'd' });
      if (novos.length && f.t > 1) escreve(g, novos.length === 1 ? '1 bicho novo!' : novos.length + ' bichos novos!', l.pe ? l.bx + l.bw : l.x + l.w - 8, bt - 10, Math.floor(t * 3) % 2 ? '#d8433b' : '#b8402f', { alinha: 'd' });
      ORDEM.forEach((tipo, i) => {
        const [cx, cy, cw, ch] = celula(i), Y = cy + (y - l.y), viu = !!todos[tipo], novo = novos.includes(tipo), sel = f.sel === tipo;
        R(g, cx + 1, Y + 1, cw - 2, ch - 2, sel ? '#ffe9a8' : viu ? '#efe2c0' : '#ddd0b0');
        if (sel) { R(g, cx + 1, Y + 1, cw - 2, 1, COR.amareloE); R(g, cx + 1, Y + ch - 2, cw - 2, 1, COR.amareloE); }
        g.save(); g.beginPath(); g.rect(cx + 1, Y + 1, cw - 2, ch - 2); g.clip();
        if (viu) I.desenha(g, tipo, { estado: sel ? 'anda' : 'parado', f: Math.floor(t * (sel ? 10 : 3) + i), dir: 14, nivel: 0 }, cx + cw / 2, Y + ch / 2);
        else g.drawImage(silhueta(tipo), Math.round(cx + cw / 2 - I.MEIO), Math.round(Y + ch / 2 - I.MEIO));
        g.restore();
        if (!viu) escreve(g, '?', cx + cw / 2, Y + ch / 2 - 3, '#f6ecd2', { alinha: 'c' });
        // (o novo ganha uma moldura dourada piscando e uma estrelinha no canto)
        if (novo) { const c2 = Math.floor(t * 4) % 2 ? '#ffd23a' : '#e0a41c'; R(g, cx, Y, cw, 1, c2); R(g, cx, Y + ch - 1, cw, 1, c2); R(g, cx, Y, 1, ch, c2); R(g, cx + cw - 1, Y, 1, ch, c2); R(g, cx + cw - 4, Y + 1, 1, 3, COR.branco); R(g, cx + cw - 5, Y + 2, 3, 1, COR.branco); }
      });
      // a ficha de quem está selecionado
      const fy = l.by + 3 * (l.cel - 2) + 3 + (y - l.y), fw = l.pe ? l.bw + 16 : l.x + l.w - l.bx - 8, fx = l.pe ? l.bx - 8 : l.bx;
      if (f.sel && D.BESTIARIO[f.sel]) {
        const b = D.BESTIARIO[f.sel], linhas = Bio.quebra(b.ficha, fw, 1).slice(0, 2);
        escreve(g, MG.cabe ? MG.cabe(b.nome, fw) : b.nome, fx, fy, I.INFO[f.sel].praga ? '#b8402f' : '#2f8a4a');
        linhas.forEach((s, i) => escreve(g, s, fx, fy + 9 + i * 9, COR.tinta));
      } else escreve(g, vistos ? 'Toque num bicho para ler.' : 'Pegue pragas para preencher.', fx, fy, COR.cinzaE);
    };
    return f;
  };
  Agro.Final.registra = registra;
  Agro.Final.calcula = calcula;
  Agro.Final.Bestiario = Bestiario;
  Agro.Final.solta = () => SOMBRAS.clear();
})();
