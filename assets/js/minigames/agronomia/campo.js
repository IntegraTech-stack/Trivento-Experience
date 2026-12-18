/* Trivento Experience — AGRONOMIA · a TELA DO CAMPO (DL.Agro.Campo): onde as 6 etapas acontecem. O layout é o da clínica
   (mesa.js) para o jogador reconhecer: a cena grande, e nos mesmos cantos
     · a janela do rosto  → o OLHO DO CAMPO (a colmeia e as joaninhas, que reagem)
     · o eletro           → o MEDIDOR: pragas no pano × o nível de ação
     · o conforto         → as ABELHAS FELIZES
     · embaixo            → as ferramentas das 6 etapas
   A pausa, a instrução, a curiosidade, a mão fantasma e a calibragem são as peças comuns (comum/painel-jogo.js).
     Campo.abrir(talhao)   começa a rodada nesse talhão (a câmera desce do céu em até CFG.TRANSICAO.fim segundos) */
(function () {
  'use strict';
  const DL = window.DL, Agro = DL.Agro, Bio = DL.Bio, PJ = DL.PainelJogo, Vet = DL.Vet;
  const CFG = Agro.CFG, D = Agro.DADOS, Arte = Agro.Arte, Bichos = Agro.Bichos, Som = Agro.Som;
  const R = Bio.R, COR = Bio.COR, clamp = Bio.clamp, larg = Bio.larg;
  const escreve = (g, s, x, y, cor, o) => DL.MG.escreve(g, s, x, y, cor, o);
  const Campo = (Agro.Campo = { op: null });
  const N = D.ETAPAS.length, ICONES = D.ETAPAS.map((e) => e.icone);
  const macio = (k) => k * k * (3 - 2 * k);

  // o mesmo layout da clínica (mesa.js)
  function layout() {
    const W = Bio.W, H = Bio.H, pe = Bio.emPe(), bar = 20, ferr = H < 220 ? 24 : 32, l = { pe, W, H, bar };
    if (pe) {
      const f = clamp(Math.round(H * 0.24), 66, 104), e = Math.round(f * 0.6), y = bar + f + 31;
      Object.assign(l, { rosto: [4, bar + 3, f, f], ecg: [f + 7, bar + 3, W - f - 11, e], conf: [f + 8, bar + 3 + e + 8, W - f - 13], instr: [0, bar + f + 6, W, 25], cena: [0, y, W, H - ferr - y], ferr: [0, H - ferr, W, ferr] });
    } else {
      const s = clamp(Math.round(W * 0.28), 92, 158), f = Math.min(s - 8, H - bar - 50), x = W - s, y2 = bar + f + 7;
      Object.assign(l, { rosto: [x + Math.round((s - f) / 2), bar + 4, f, f], ecg: [x + 4, y2, s - 8, H - y2 - 17], conf: [x + 5, H - 13, s - 10], instr: [0, bar, x, 15], cena: [0, bar + 15, x, H - bar - 15 - ferr], ferr: [0, H - ferr, x, ferr] });
    }
    return l;
  }

  // a rodada: o que o pano vai mostrar, o vento, o produto certo
  function sorteiaRodada(k) {
    const T = D.TALHOES[k], esperar = Math.random() < CFG.CHANCE_ESPERAR, praga = T.pragas[0], nivel = T.nivel[praga];
    const conta = esperar ? Math.max(1, Math.floor(nivel * (0.3 + Math.random() * 0.4))) : nivel + 1 + Math.floor(Math.random() * 3);
    const vento = T.vento[0] + Math.random() * (T.vento[1] - T.vento[0]);
    // o pano: as pragas que contam, umas da outra praga e os amigos (que NÃO contam)
    const bichos = [];
    for (let i = 0; i < conta; i++) bichos.push(praga);
    for (let i = 0; i < 1 + Math.floor(Math.random() * 2); i++) bichos.push(T.pragas[1]);
    for (const a of T.amigos) if (a !== 'abelha') bichos.push(a);
    const dir = T.perto.vizinho && Math.random() < 0.5 ? -1 : 1;   // no caupi o vento às vezes vira para o vizinho
    return { talhao: k, T, esperar, praga, nivel, conta, vento, dir, bichos };
  }

  // (o: { comeca: id da etapa } — só para testar uma etapa direto, no endereço local)
  Campo.abrir = function (k, o) { Bio.textoSair = 'A rodada em andamento se perde.'; Bio.ir(tela(k, o || {})); };

  function tela(k, o) {
    const rodada = sorteiaRodada(k), T = rodada.T;
    if (o.comeca && CFG.AJUSTE()) rodada.esperar = false;
    const op = { k, rodada, etapa: 0, etapaT: 0, t: 0, tr: 0, tempo: 0, pausado: false, abelhas: CFG.ABELHAS.inicio, abMostra: CFG.ABELHAS.inicio, notas: [], pulou: {}, decisao: null, passo: null, reacao: Agro.Reacao.nova(), ponteiro: null, dicaT: 0, acaba: 0, l: null, vistos: {} };
    const pronto = () => op.tr >= CFG.TRANSICAO.fim;
    let marca = 0;
    function relogio(dt) { const n = performance.now(), d = marca ? (n - marca) / 1000 : dt; marca = n; return Math.min(0.12, Math.max(dt, d)); }

    /* ---------------- o campo: o que as etapas usam */
    const c = {
      op, CFG, D, T, reacao: op.reacao, som: (n, a) => Som.toca(n, a),
      w: () => op.l.cena[2], h: () => op.l.cena[3], esc: () => esc(),
      lavoura: (g, w, h, t, extra) => lavoura(g, w, h, t, 0, extra),
      viu(b) { op.vistos[b] = 1; },
      tranco(v) { op.reacao.sobe(v); },
      // o texto que sobe; se já tem outro ali (no último segundo), desce uma linha para não encavalar
      fala(s, x, y, cor) {
        const [cx, cy, cw, ch] = op.l.cena, lw = larg(s, 1), m = lw / 2 + 3, X = cx + clamp(x, m, cw - m);
        let Y = cy + clamp(y, 14, ch - 6);
        op.falas = (op.falas || []).filter((f) => op.t - f.t < 1);
        for (let i = 0; i < 6 && op.falas.some((f) => Math.abs(f.y - Y) < 11 && Math.abs(f.x - X) < (f.w + lw) / 2 + 4); i++) Y += 11;
        op.falas.push({ x: X, y: Y, w: lw, t: op.t });
        Bio.flutua(s, X, Y, cor || COR.branco);
      },
      faisca(x, y, cor, n) { const [cx, cy] = op.l.cena; Bio.estoura(cx + x, cy + y, cor, n || 12); },
      pulaPara(id) { const i = D.ETAPAS.findIndex((e) => e.id === id); for (let j = op.etapa + 1; j < i; j++) op.pulou[j] = true; op.proxima = i; },
      conclui(r) {
        const s = op.reacao.contas, sustos = s[2] - op.antes[2] + 2 * (s[3] - op.antes[3]), nota = clamp(r.precisao - sustos * 0.15, 0, 1);
        const [txt, som, cor] = nota > 0.8 ? ['Perfeito!', 'perfeito', COR.amarelo] : nota > 0.45 ? ['Bom!', 'bom', COR.verdeC] : [r.erro || 'Cuidado!', 'calma', '#ff9a78'];
        op.notas[op.etapa] = nota; (op.erros = op.erros || [])[op.etapa] = r.erro || null; Som.toca(som);
        const [, , cw, ch] = op.l.cena; op.veredito = { txt, cor, t: op.t };
        if (nota > 0.45) c.faisca(cw / 2, ch * 0.45, cor, nota > 0.8 ? 26 : 12);
        op.acaba = CFG.PAUSA_ETAPA;
      },
    };
    function comecaEtapa() {
      const E = D.ETAPAS[op.etapa], f = Agro.Etapas[E.id];
      op.passo = f ? f(c) : null; op.etapaT = 0; op.dicaT = 0; op.antes = op.reacao.contas.slice(); op.acaba = 0; op.proxima = null; op.mexeu = false;
    }
    function proxima() {
      let i = op.proxima != null ? op.proxima : op.etapa + 1;
      while (op.pulou[i]) i++;
      if (i < N) { op.etapa = i; comecaEtapa(); } else Agro.fim(op);
    }
    function reage(e) {
      const n = { susto: 2, panico: 3 }[e];
      Som.toca(e === 'susto' || e === 'panico' ? 'zumbido' : e);
      if (n) op.abelhas = Math.max(0, op.abelhas - CFG.REACAO.ABELHAS[n]);
      if (e === 'susto') Bio.tremer(0.12);
      if (e === 'panico') { Som.toca('panico'); op.estouro = CFG.REACAO.PANICO.estoura; }
    }

    /* ---------------- a pausa */
    const PZ = PJ.Pausa({ Som, pode: pronto, muda: (v) => { op.pausado = v; if (v && op.passo && op.passo.solta) op.passo.solta(); },
      extras: [{ rotulo: 'Começar de novo', acao: () => Campo.abrir(k) }, { rotulo: 'Outro talhão', acao: () => Agro.Fluxo.escolher() }] });
    const pausa = PZ.pausa, som = PZ.som;
    const sumiu = () => { if (document.hidden) pausa(true); };
    const cursor = (v) => { const cv = document.getElementById('bioCanvas'); if (cv && cv.style.cursor !== v) cv.style.cursor = v; };

    /* ---------------- as vistas da cena */
    const esc = () => Math.max(1, Math.round((op.l.cena[3] / 150) * 4) / 4);
    function lavoura(g, w, h, t, desce, extra) {
      const dy = Math.round((desce || 0) * h * 0.7), fundo = Arte.paisagem(w, h, k, T.perto, 0.42);
      g.drawImage(fundo, 0, dy);
      Arte.lavoura(g, k, w, h, t, rodada.vento, Object.assign({ dy, esc: esc() }, extra));
      // a biruta no canto (sempre à vista: é ela que diz o vento)
      Arte.biruta(g, Math.round(w * 0.92), Math.round(h * 0.42 + dy) + 2, Math.max(1, Math.round(esc())), rodada.vento, t, rodada.dir);
    }
    // o pano de batida visto de cima, entre duas fileiras; os bichos caídos espalhados sem se encavalar
    function vistaPano(g, w, h, t) {
      lavoura(g, w, h, t);
      g.fillStyle = 'rgba(27,20,34,0.45)'; g.fillRect(0, 0, w, h);
      const pw = Math.min(w - 24, Math.round(h * 1.7)), ph = Math.round(pw * 0.4), px = Math.round(w / 2 - pw / 2), py = Math.round(h * 0.5 - ph / 2);
      // a terra entre as fileiras e as moitas de cima e de baixo (vistas de cima)
      const faixa = Arte.deCima(pw + 24, ph + 40, k, {}, Math.max(0.75, Math.round((ph / 90) * 4) / 4));
      g.drawImage(faixa, px - 12, py - 20);
      Arte.pano(g, px, py, pw, ph);
      if (!op.lugares) {
        const n = rodada.bichos.length, cols = Math.ceil(Math.sqrt(n * 2.4)), lin = Math.ceil(n / cols), L = [];
        for (let i = 0; i < cols * lin; i++) L.push(i);
        for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
        op.lugares = rodada.bichos.map((b, i) => ({ b, c: L[i] % cols, l: Math.floor(L[i] / cols), jx: Math.random() - 0.5, jy: Math.random() - 0.5, vira: Math.random() < 0.5, costas: b.indexOf('percevejo') === 0 && Math.random() < 0.4, cols, lin }));
      }
      const e = Math.max(0.5, Math.round((ph / 150) * 4) / 4);
      op.lugares.forEach((q, i) => {
        const cw = pw / q.cols, chh = ph / q.lin, x = px + (q.c + 0.5 + q.jx * 0.35) * cw, y = py + (q.l + 0.5 + q.jy * 0.3) * chh, p = Bichos.POSE();
        p.t = t + i; p.onda = t * 6 + i; p.patas = t * 8 + i; p.costas = q.costas ? 1 : 0; p.olho.ox = Math.sin(t * 0.7 + i) * 0.8;
        p.asa = q.b === 'vespinha' || q.b === 'mosca_branca' ? 1 : 0;
        Bichos.desenha(g, q.b, p, e, x, y, q.vira);
      });
    }
    // a bancada do galpão com os 3 frascos (o rótulo diz o nome, para que praga e a faixa da classe)
    function vistaMesa(g, w, h, t) {
      g.drawImage(Arte.galpao(w, h), 0, 0);
      const by = Math.round(h * 0.74); R(g, 0, by, w, h - by, '#6e4428'); R(g, 0, by, w, 2, '#bf8a55'); R(g, 0, by + 2, w, 1, '#4a2c1c'); R(g, 0, by + 9, w, 1, '#5a3418');
      T.produtos.forEach((id, i) => {
        const pr = D.PRODUTOS[id], bw = Math.min(Math.round(w * 0.22), Math.round(h * 0.34)), bh = Math.round(bw * 1.45), x = Math.round(w * (0.16 + i * 0.27) - bw / 2), y = by - bh + 3;
        const [rx, ry, rw] = Arte.frasco(g, x, y, bw, bh, pr, false);
        Bio.quebra(pr.nome, rw - 2, 1).slice(0, 2).forEach((ln, j) => escreve(g, ln, rx + rw / 2, ry + 3 + j * 9, COR.tinta, { alinha: 'c' }));
        // o desenho do alvo no rótulo
        const alvo = pr.alvo.indexOf(rodada.praga) >= 0 ? rodada.praga : pr.alvo[0], p = Bichos.POSE(); p.t = t;
        Bichos.desenha(g, alvo, p, Math.max(0.5, Math.round((rw / 64) * 4) / 4), rx + rw / 2, ry + Math.round(bh * 0.31));
      });
    }
    // o galpão: as peças que faltam penduradas; o boneco (o do jogador) no meio, com o que já vestiu
    function vistaEpi(g, w, h, t) {
      g.drawImage(Arte.galpao(w, h), 0, 0);
      const e = clamp(Math.floor(h / 52), 2, 5), n = op.epiDemo != null ? op.epiDemo : Math.min(8, Math.floor(op.etapaT * 1.2)), epi = {};
      Arte.ORDEM_EPI.slice(0, n).forEach((p) => { epi[p] = true; });
      const pe = Math.max(1, Math.round(e * 0.75)), y0 = Math.round(h * 0.16) + 4 * pe, livres = Arte.ORDEM_EPI.filter((p) => !epi[p]), passo = Math.min(18 * pe, Math.floor((w - 20) / 8));
      livres.forEach((p, i) => Arte.peca(g, p, Math.round(w / 2 - (livres.length * passo) / 2 + i * passo), y0, pe, true));
      Arte.boneco(g, null, Math.round(w / 2), Math.round(h * 0.88), e, epi, { t });
    }
    // de cima: o talhão, o pulverizador passando e a biruta
    function vistaCima(g, w, h, t) {
      const e = Math.max(0.5, Math.round((h / 150) * 4) / 4);
      g.drawImage(Arte.deCima(w, h, k, T.perto, e), 0, 0);
      const y = Math.round(h * 0.95 - ((t * 10) % (h * 0.7))), x = Math.round(w * 0.42);
      Arte.pulverizador(g, x, y, e, { liga: true, t, barra: 0.45, vento: rodada.vento * rodada.dir * 0.4, largura: Math.round(w * 0.6) });
      if (T.perto.colmeia) { const p = Bichos.POSE(); p.t = t; Bichos.desenha(g, 'colmeia', p, e * 0.7, Math.round(w * 0.84), Math.round(h * 0.18)); }
      Arte.biruta(g, Math.round(w * 0.06), Math.round(h * 0.4), Math.max(1, Math.round(e)), rodada.vento, t, rodada.dir);
    }
    const VISTAS = { lavoura: (g, w, h, t) => lavoura(g, w, h, t), pano: vistaPano, proprio: () => {}, galpao: (g, w, h) => g.drawImage(Arte.galpao(w, h), 0, 0), mesa: vistaMesa, epi: vistaEpi, cima: vistaCima,
      talhao: (g, w, h) => g.drawImage(Arte.deCima(w, h, k, T.perto, Math.max(0.5, Math.round((h / 150) * 4) / 4)), 0, 0) };

    /* ---------------- os painéis */
    function olhoDoCampo(g, l, t) {
      const [ix, iy, iw] = Vet.Cena.aparelho(g, l.rosto[0], l.rosto[1], l.rosto[2], l.rosto[2], '#6f8fc0');
      g.save(); g.beginPath(); g.rect(ix, iy, iw, iw); g.clip();
      // o céu, o capim, a colmeia e uma flor
      R(g, ix, iy, iw, iw, '#6f8fc0'); R(g, ix, iy + Math.round(iw * 0.55), iw, iw, '#f2b77a'); R(g, ix, iy + Math.round(iw * 0.7), iw, iw, '#5f8f45'); R(g, ix, iy + Math.round(iw * 0.7), iw, 1, '#7cb543');
      const e = iw / 64, p = op.reacao.aplica(Agro.posePaz(t));
      Bichos.desenha(g, 'colmeia', Object.assign(Bichos.POSE(), { t, susto: op.reacao.nivel >= 2 ? 1 : 0 }), e * 0.9, ix + iw * 0.28, iy + iw * 0.62);
      const bx = ix + iw * 0.68 + (p.dx || 0) * e, by = iy + iw * 0.42 + (p.dy || 0) * e;
      Bichos.desenha(g, 'abelha', p, e * 0.85, bx, by, (p.dx || 0) < -2);
      const q = Object.assign({}, p, { asa: 0 }); q.dx = -(p.dx || 0) * 0.6;
      Bichos.desenha(g, 'joaninha', q, e * 0.6, ix + iw * 0.7 + q.dx * e, iy + iw * 0.8 + (p.dy || 0) * e * 0.5, true);
      g.restore();
      PJ.balao(g, ix + iw - (op.reacao.nivel === 3 ? 18 : 10), iy + 6, l.pe || l.H < 220 ? 2 : 3, op.reacao, CFG.REACAO.PANICO);
    }
    // o medidor: quantas pragas por pano × a linha do nível de ação
    function medidor(g, l, t) {
      const [x, y, w, h] = Vet.Cena.aparelho(g, ...l.ecg, '#1d2a22');
      const max = Math.max(rodada.nivel * 2, rodada.conta + 2), contadas = op.contadas == null ? (op.etapa > 0 ? rodada.conta : 0) : op.contadas;
      const bx = x + 6, bw = w - 12, by = y + h - 14, nx = bx + Math.round((rodada.nivel / max) * bw), vx = Math.round((contadas / max) * bw);
      R(g, bx, by, bw, 8, '#0f1a14'); R(g, bx, by, nx - bx, 8, '#25443a'); R(g, nx, by, bx + bw - nx, 8, '#4a2a22');
      if (vx > 0) { R(g, bx, by + 1, vx, 6, contadas >= rodada.nivel ? '#ff6b5e' : '#5dffa0'); R(g, bx, by + 1, vx, 1, '#ffffff'); }
      R(g, nx, by - 4, 1, 16, '#ffd23a');
      escreve(g, 'Pragas', x + 3, y + 3, '#5dffa0');
      escreve(g, contadas + '/' + rodada.nivel, x + w - 3, y + 3, contadas >= rodada.nivel ? '#ff6b5e' : '#5dffa0', { alinha: 'd' });
      if (h > 40) escreve(g, 'nível de ação', Math.min(nx, x + w - 3 - larg('nível de ação', 1) / 2), by - 13, '#ffd23a', { alinha: 'c' });
      // o número grande: pragas por pano
      if (h > 58) { const e2 = h > 90 ? 3 : 2, my = y + Math.round((h - 30) / 2) - 4 * e2 + 6; escreve(g, String(contadas), x + w / 2, my, contadas >= rodada.nivel ? '#ff6b5e' : '#5dffa0', { esc: e2, alinha: 'c' }); escreve(g, 'por pano', x + w / 2, my + 8 * e2 + 3, '#3f9a6a', { alinha: 'c' }); }
      void t;
    }
    function abelhas(g, l, t) {
      const [x, y, w] = l.conf, v = op.abMostra, cor = v > 60 ? ['#a86a10', '#f6c443', '#ffe38a'] : v > 30 ? ['#d6812a', '#f0832a', '#fff0a6'] : ['#a8233a', '#e04a3f', '#ff9a78'];
      Bio.Arte.icone(g, 'ag_abelha', x, y - 2 - (v <= 30 && Math.floor(t * 4) % 2 ? 1 : 0));
      const bx = x + 14, bw = w - 14, n = 10, p = (bw - 2) / n;
      R(g, bx, y, bw, 9, '#141018'); R(g, bx + 1, y + 1, bw - 2, 7, '#2b2f3e');
      for (let i = 0; i < n; i++) {
        const cheio = clamp((v - i * 10) / 10, 0, 1), x0 = Math.round(bx + 1 + i * p), x1 = Math.round(bx + 1 + (i + 1) * p) - 1, ww = Math.round((x1 - x0) * cheio);
        if (ww > 0) { R(g, x0, y + 1, ww, 7, cor[1]); R(g, x0, y + 1, ww, 2, cor[2]); R(g, x0, y + 7, ww, 1, cor[0]); }
      }
    }
    // a chegada: o nome do talhão no meio do céu enquanto a câmera desce
    function chegada(g, l) {
      const k2 = clamp(op.tr / CFG.TRANSICAO.fim, 0, 1), [cx, cy, cw, ch] = l.cena, a = k2 < 0.7 ? 1 : 1 - (k2 - 0.7) / 0.3;
      g.globalAlpha = a;
      escreve(g, T.nome, cx + cw / 2, cy + Math.round(ch * 0.2), COR.branco, { esc: 2, alinha: 'c', sombra: COR.contorno });
      escreve(g, T.praga + ' · ' + T.estadio, cx + cw / 2, cy + Math.round(ch * 0.2) + 22, COR.amarelo, { alinha: 'c', contorno: COR.contorno });
      g.globalAlpha = 1;
    }

    function ajuste(key) {
      return PJ.ajuste(key, op.reacao, { mostra: op, pode: pronto, pula: () => { if (!(pronto() && !op.acaba)) return false; op.notas[op.etapa] = 1; proxima(); return true; } });
    }

    return {
      op, titulo: D.TITULO, semBarra: true, botoes: PZ.botoes,
      emPartida: () => true,
      entrar() { op.l = layout(); Campo.op = op; op.partida = DL.Desafios ? DL.Desafios.iniciarMinigame(CFG.ID) : Promise.resolve(null); document.addEventListener('visibilitychange', sumiu); },
      sair() { cursor(''); document.removeEventListener('visibilitychange', sumiu); if (Campo.op === op) Campo.op = null; },
      redimensiona() { op.l = layout(); },
      tecla(ev) {
        if (Bio.confirmandoSair()) return false;
        if (ev.key === 'Escape' || ev.key === 'p' || ev.key === 'P') { pausa(!op.pausado); return true; }
        if (ev.key === 'm' || ev.key === 'M') { som(); return true; }
        if (op.passo && op.passo.tecla && !op.pausado && pronto() && op.passo.tecla(ev)) { op.mexeu = true; return true; }
        if (CFG.AJUSTE() && ajuste(ev.key)) return true;
        return false;
      },
      teclaSolta(ev) { if (op.passo && op.passo.teclaSolta) op.passo.teclaSolta(ev); },
      update(dt) {
        if (op.pausado) return;
        op.t += dt;
        if (!pronto()) { op.tr += relogio(dt); if (pronto()) { if (o.comeca && CFG.AJUSTE()) { op.etapa = Math.max(0, D.ETAPAS.findIndex((e) => e.id === o.comeca)); op.decisao = 'aplicar'; } comecaEtapa(); Som.toca('campo'); } }
        else {
          op.etapaT += dt; op.dicaT += dt;
          op.tempo += op.acaba > 0 ? 0 : dt;
          if (op.passo && !(op.acaba > 0)) op.passo.update(dt);
          const r = op.reacao; r.update(dt); r.eventos().forEach(reage);
          if (op.estouro > 0 && (op.estouro -= dt) <= 0) { Bio.tremer(0.45); Bio.hitstop(3); }
          if (op.acaba > 0 && r.nivel < 3 && (op.acaba -= dt) <= 0) proxima();
        }
        op.abMostra += (op.abelhas - op.abMostra) * Math.min(1, dt * 6);
      },
      draw(g, t) {
        const l = op.l, [cx, cy, cw, ch] = l.cena;
        R(g, 0, 0, l.W, l.H, '#22384a');
        g.save(); g.beginPath(); g.rect(cx, cy, cw, ch); g.clip(); g.translate(cx, cy);
        if (!pronto()) lavoura(g, cw, ch, t, 1 - macio(clamp(op.tr / CFG.TRANSICAO.fim, 0, 1)));
        else { const v = (op.passo && op.passo.vista) || 'lavoura'; VISTAS[v](g, cw, ch, t); if (op.passo) op.passo.draw(g, cw, ch, t, op.acaba > 0); }
        // o veredito da etapa: um carimbo numa placa escura (sempre legível, por cima de tudo)
        if (op.acaba > 0 && op.veredito && pronto()) {
          const v = op.veredito, k = clamp((op.t - v.t) / 0.18, 0, 1), e = 2 - k, lw = larg(v.txt, 1) * e, pw = Math.round(lw + 24), ph = Math.round(14 * e + 10);
          const px = Math.round(cw / 2 - pw / 2), py = Math.round(ch * 0.4 - ph / 2);
          g.globalAlpha = k; g.fillStyle = 'rgba(27,20,34,0.82)'; g.fillRect(px, py, pw, ph); R(g, px, py, pw, 2, v.cor); R(g, px, py + ph - 2, pw, 2, v.cor);
          escreve(g, v.txt, cw / 2, py + 5, v.cor, { alinha: 'c', esc: e }); g.globalAlpha = 1;
        }
        g.restore();
        if (!pronto()) chegada(g, l);
        if (op.acaba > 0 && op.passo) PJ.curiosidade(g, l.cena, op.passo.sabia || D.ETAPAS[op.etapa].sabia, op.acaba, CFG);
        // a mãozinha fantasma na primeira vez de cada etapa
        if (pronto() && op.passo && op.passo.dica && !op.acaba && !op.pausado && op.dicaT > 0.6 && !op.mexeu) { const d = op.passo.dica(); if (d && d.length) PJ.maoFantasma(g, (q) => { const p = d[Math.round(q * (d.length - 1))]; return [cx + p[0], cy + p[1]]; }, op.dicaT); }
        PJ.instrucao(g, l.instr, pronto() ? (op.passo && op.passo.faz) || D.ETAPAS[op.etapa].faz : 'Chegando no talhão...', l.pe);
        PJ.ferramentas(g, l.ferr, ICONES, op.etapa, pronto());
        olhoDoCampo(g, l, t); if (pronto() && op.passo && op.passo.painel) op.passo.painel(g, Vet.Cena.aparelho(g, ...l.ecg, '#0f1a26'), t, op.acaba > 0); else medidor(g, l, t); abelhas(g, l, t);
        const E = D.ETAPAS[op.etapa], n = (op.etapa + 1) + '/' + N;
        PJ.topo(g, l, ['Etapa ' + n + ' · ' + E.nome, n + ' ' + E.nome, n]);
        if (CFG.AJUSTE() && op.ajuste) PJ.painelAjuste(g, l.cena[1], op.reacao, CFG.REACAO, 0, 'abelhas');
        if (op.pausado) PZ.draw(g);
      },
      toque(tipo, x, y) {
        const [cx, cy, cw, ch] = op.l.cena, na = x >= cx && y >= cy && x < cx + cw && y < cy + ch;
        op.ponteiro = na ? [x, y] : null;
        if (op.pausado || !pronto() || !op.passo) return;
        if (op.acaba > 0) { if (tipo === 'down' && CFG.PAUSA_ETAPA - op.acaba > CFG.PULA) op.acaba = 0.01; return; }
        if (op.passo.toquePainel && op.passo.toquePainel(tipo, x, y)) return;   // (os botões que a etapa pôs no painel da direita)
        if (tipo === 'down' && !na) return;
        if (tipo === 'down') op.mexeu = true;
        op.passo.toque(tipo, x - cx, y - cy);
      },
    };
  }
})();
