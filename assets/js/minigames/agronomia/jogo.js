/* Trivento Experience — AGRONOMIA · a TELA DO JOGO (DL.Agro.Jogo): a lavoura na tela inteira e as 2 etapas, uma depois da outra,
   sem telas no meio (só o "Você sabia?" de uma linha no respiro).
     1 · IDENTIFICAR (identificar.js)   2 · COMBATER (combater.js: produto → EPI → medir → trator)
   Aqui ficam: a chegada (a câmera desce sobre a lavoura), a barra de cima, a pausa e o som (P/Esc e M), o respiro entre as
   etapas e o fim. Cada etapa recebe o contexto c (ver identificar.js) e devolve { update, draw, hud, toque, tecla?, dica?, cursor? }.
     Jogo.abrir(k)   começa uma partida nessa plantação (soja, milho, caupi) */
(function () {
  'use strict';
  const DL = window.DL, Agro = DL.Agro, Bio = DL.Bio, PJ = DL.PainelJogo;
  const CFG = Agro.CFG, D = Agro.DADOS, Som = Agro.Som;
  const R = Bio.R, COR = Bio.COR, clamp = Bio.clamp, larg = Bio.larg;
  const escreve = (g, s, x, y, cor, o) => DL.MG.escreve(g, s, x, y, cor, o);
  const macio = (k) => k * k * (3 - 2 * k);
  const Jogo = (Agro.Jogo = { op: null });
  const ETAPAS = () => [Agro.Identificar, Agro.Combater].filter(Boolean);
  const NOMES = ['Identificar', 'Combater'];

  Jogo.abrir = function (k) { Bio.textoSair = 'A partida em andamento se perde.'; Bio.ir(tela(k)); };

  function tela(k) {
    const T = D.TALHOES[k];
    const op = { k, t: 0, tr: 0, etapa: 0, passo: null, pausado: false, acaba: 0, resultados: [], mexeu: false, dicaT: 0, l: null, fim: null, falas: [] };
    const pronto = () => op.tr >= CFG.TRANSICAO.fim;
    const layout = () => { const W = Bio.W, H = Bio.H, bar = 20; return { W, H, bar, pe: Bio.emPe(), cena: [0, bar, W, H - bar] }; };
    op.l = layout();

    /* ---------------- o contexto que as etapas usam */
    const c = {
      k, op, w: () => op.l.cena[2], h: () => op.l.cena[3], cena: () => op.l.cena,
      novaDica() { op.mexeu = false; op.dicaT = 0; },
      som: (n, a) => Som.toca(n, a),
      fala(s, x, y, cor) {
        const [cx, cy, cw, ch] = op.l.cena, lw = larg(s, 1), m = lw / 2 + 3, X = cx + clamp(x, m, cw - m);
        let Y = cy + clamp(y, 14, ch - 6);
        op.falas = op.falas.filter((f) => op.t - f.t < 0.8);
        for (let i = 0; i < 5 && op.falas.some((f) => Math.abs(f.y - Y) < 10 && Math.abs(f.x - X) < (f.w + lw) / 2 + 3); i++) Y -= 10;
        op.falas.push({ x: X, y: Y, w: lw, t: op.t });
        Bio.flutua(s, X, Y, cor || COR.branco);
      },
      faisca(x, y, cor, n) { const [cx, cy] = op.l.cena; Bio.estoura(cx + x, cy + y, cor, n || 10); },
      tremer: (f) => Bio.tremer(f), hitstop: (n) => Bio.hitstop(n),
      conclui(res) {
        op.resultados[op.etapa] = res;
        const nota = res.precisao, [txt, cor] = nota > 0.85 ? ['Perfeito!', COR.amarelo] : nota > 0.55 ? ['Muito bem!', COR.verdeC] : ['Dá para melhorar', '#ff9a78'];
        op.veredito = { txt, cor, t: op.t }; Som.toca(nota > 0.55 ? 'perfeito' : 'calma');
        op.acaba = CFG.PAUSA_ETAPA;
      },
    };
    function comeca(i) {
      op.etapa = i; op.passo = ETAPAS()[i](c); op.passo.ativa = pronto(); op.dicaT = 0; op.mexeu = false; op.acaba = 0; op.veredito = null;
    }
    function proxima() {
      if (op.etapa + 1 < ETAPAS().length) comeca(op.etapa + 1);
      else acaba();
    }
    comeca(0);

    /* ---------------- a pausa e o som */
    const PZ = PJ.Pausa({ Som, pode: () => pronto() && !op.fim, muda: (v) => { op.pausado = v; },
      extras: [{ rotulo: 'Começar de novo', acao: () => Jogo.abrir(k) }, { rotulo: 'Outra plantação', acao: () => Agro.Fluxo.escolher() }] });
    const sumiu = () => { if (document.hidden) PZ.pausa(true); };
    const cursor = (v) => { const cv = document.getElementById('bioCanvas'); if (cv && cv.style.cursor !== v) cv.style.cursor = v; };

    /* ---------------- o fim: a tela final (final.js) por cima da lavoura */
    function acaba() {
      op.fim = Agro.Final(op);
      op.caldaHa = (op.resultados[1] && op.resultados[1].caldaHa) || CFG.COMBATER.CALDA;
      op.passo.ativa = false;
    }

    /* ---------------- a chegada: o nome da plantação enquanto a câmera desce */
    function chegada(g, l) {
      const k2 = clamp(op.tr / CFG.TRANSICAO.fim, 0, 1), [cx, cy, cw, ch] = l.cena, a = k2 < 0.7 ? 1 : 1 - (k2 - 0.7) / 0.3;
      g.globalAlpha = a;
      escreve(g, T.nome, cx + cw / 2, cy + Math.round(ch * 0.3), COR.branco, { esc: 2, alinha: 'c', sombra: COR.contorno });
      escreve(g, 'Etapa 1 · Identificar as pragas', cx + cw / 2, cy + Math.round(ch * 0.3) + 22, COR.amarelo, { alinha: 'c', contorno: COR.contorno });
      g.globalAlpha = 1;
    }

    return {
      op, titulo: D.TITULO, semBarra: true,
      get botoes() { return op.fim ? op.fim.botoes.concat(PZ.botoes.slice(1, 2)) : op.pausado || !pronto() || op.acaba > 0 || !op.passo || !op.passo.botoes ? PZ.botoes : PZ.botoes.concat(op.passo.botoes); },
      emPartida: () => !op.fim,
      entrar() { op.l = layout(); Jogo.op = op; op.partida = DL.Desafios ? DL.Desafios.iniciarMinigame(CFG.ID) : Promise.resolve(null); document.addEventListener('visibilitychange', sumiu); },
      sair() { cursor(''); Agro.Final.registra(op); document.removeEventListener('visibilitychange', sumiu); if (op.passo && op.passo.sai) op.passo.sai(); if (Jogo.op === op) Jogo.op = null; },
      redimensiona() { op.l = layout(); },
      tecla(ev) {
        if (Bio.confirmandoSair()) return false;
        if (ev.key === 'Escape' || ev.key === 'p' || ev.key === 'P') { if (!op.fim) PZ.pausa(!op.pausado); return true; }
        if (ev.key === 'm' || ev.key === 'M') { PZ.som(); return true; }
        if (op.passo && op.passo.tecla && !op.pausado && pronto() && !op.fim && op.passo.tecla(ev)) { op.mexeu = true; return true; }
        return false;
      },
      teclaSolta(ev) { if (op.passo && op.passo.teclaSolta) op.passo.teclaSolta(ev); },
      update(dt) {
        if (op.pausado) return;
        op.t += dt;
        if (!pronto()) { op.tr += Math.min(dt, 0.1); if (pronto()) { op.passo.ativa = true; Som.toca('campo'); } return; }
        if (op.fim) { op.fim.update(dt); op.passo.update(dt); return; }
        op.dicaT += dt;
        if (op.passo) op.passo.update(dt);
        if (op.acaba > 0 && (op.acaba -= dt) <= 0) proxima();
      },
      draw(g, t) {
        const l = op.l, [cx, cy, cw, ch] = l.cena;
        R(g, 0, 0, l.W, l.H, '#22384a');
        g.save(); g.beginPath(); g.rect(cx, cy, cw, ch); g.clip();
        const desce = pronto() ? 0 : Math.round((1 - macio(clamp(op.tr / CFG.TRANSICAO.fim, 0, 1))) * ch * 0.6);
        g.translate(cx, cy - desce);
        if (op.passo) op.passo.draw(g, cw, ch, t);
        g.translate(0, desce);
        if (desce > 0) { g.globalAlpha = desce / (ch * 0.6); R(g, 0, 0, cw, ch, '#9ac7e8'); g.globalAlpha = 1; }
        // o veredito da etapa: um carimbo numa placa escura
        if (op.acaba > 0 && op.veredito) {
          const v = op.veredito, kk = clamp((op.t - v.t) / 0.18, 0, 1), e = 2 - kk, lw = larg(v.txt, 1) * e, pw = Math.round(lw + 24), ph = Math.round(14 * e + 10);
          const px = Math.round(cw / 2 - pw / 2), py = Math.round(ch * 0.4 - ph / 2);
          g.globalAlpha = kk; g.fillStyle = 'rgba(27,20,34,0.82)'; g.fillRect(px, py, pw, ph); R(g, px, py, pw, 2, v.cor); R(g, px, py + ph - 2, pw, 2, v.cor);
          escreve(g, v.txt, cw / 2, py + 5, v.cor, { alinha: 'c', esc: e }); g.globalAlpha = 1;
        }
        g.restore();
        if (pronto() && op.passo && op.passo.hud && !op.fim && !(op.acaba > 0)) op.passo.hud(g, l.cena, t);
        if (!pronto()) chegada(g, l);
        if (op.acaba > 0 && op.passo) PJ.curiosidade(g, l.cena, op.passo.sabia, op.acaba, CFG);
        // a mãozinha fantasma na primeira vez
        if (pronto() && op.passo && op.passo.dica && !op.acaba && !op.pausado && !op.fim && op.dicaT > 1.2 && !op.mexeu) { const d = op.passo.dica(); if (d && d.length) PJ.maoFantasma(g, (q) => { const p = d[Math.round(q * (d.length - 1))]; return [cx + p[0], cy + p[1]]; }, op.dicaT - 0.6); }
        const n = (op.etapa + 1) + '/2';
        PJ.topo(g, l, ['Etapa ' + n + ' · ' + NOMES[op.etapa] + ' · ' + T.nome, 'Etapa ' + n + ' · ' + NOMES[op.etapa], n + ' ' + NOMES[op.etapa]]);
        if (op.fim) op.fim.draw(g, t);
        if (op.pausado) PZ.draw(g);
        if (op.passo && op.passo.cursor && pronto() && !op.fim && !op.pausado) cursor(op.passo.cursor()); else cursor('');
      },
      toque(tipo, x, y) {
        const [cx, cy, cw, ch] = op.l.cena, na = x >= cx && y >= cy && x < cx + cw && y < cy + ch;
        if (op.fim) { op.fim.toque(tipo, x, y); return; }
        if (op.pausado || !pronto() || !op.passo) return;
        if (op.acaba > 0) { if (tipo === 'down' && CFG.PAUSA_ETAPA - op.acaba > CFG.PULA) op.acaba = 0.01; return; }
        if (tipo === 'down' && !na) return;
        if (tipo === 'down') op.mexeu = true;
        op.passo.toque(tipo, x - cx, y - cy);
      },
    };
  }
})();
