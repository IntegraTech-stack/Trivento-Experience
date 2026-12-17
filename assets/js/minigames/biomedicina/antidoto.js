/* Trivento Experience — BIOMEDICINA · O LABORATÓRIO DO ANTÍDOTO (rodada 3)

   Duas estações novas para a sala (sala.js → S.estacoes):
     tipo 'antidoto'  (no LAB)   1 ANALISAR (cobra: reconhecer pela cabeça; achar as toxinas na lente)
                                  2 MONTAR   (encaixar a ponta complementar no anticorpo em Y)
                                  3 PRODUZIR (tocar no ritmo até a linha da DOSE)
     tipo 'aplicar'   (na MACA)  4 APLICAR  (arrastar a seringa; no sangue cada anticorpo gruda na sua toxina e a
                                             célula de defesa "come" o par; faltou anticorpo = COMPLICAÇÃO → volta
                                             ao laboratório, sem game over)
   Os números, as toxinas, os formatos e os textos estão em dados-antidoto.js (DL.BioDados.antidoto).
   O nível vem de Bio.Jogo.dificuldade ('facil' | 'normal' | 'dificil' | 'plantao'; padrão 'normal').
   Na estação: { onde, tipo: 'antidoto' | 'aplicar', veneno: 'jararaca' | 'abelha', nome, icone, ir, missao, fala, dica } */
(function () {
  'use strict';
  const DL = window.DL, Bio = DL.Bio, C = Bio.COR, R = Bio.R, Px = Bio.Px, J = Bio.Jogo, S = Bio.Sala;
  const D = () => DL.BioDados.antidoto, K = '#141018';
  const CA = () => Bio.CArte, RG = () => Bio.Rig;
  const AD = (Bio.Antidoto = {});
  const cl = Bio.clamp;

  /* ================================================================ O NÍVEL E O ESTADO */
  AD.nivelId = () => (J.dificuldade && D().niveis[J.dificuldade] ? J.dificuldade : 'normal');
  AD.nivel = () => D().niveis[AD.nivelId()];
  // o que acontece no laboratório fica guardado na sala (o passo "Aplicar", na maca, usa depois)
  AD.prepara = function (vid) {
    const d = D(), v = d.venenos[vid], n = AD.nivel();
    const ids = v.toxinas.slice(0, Math.min(n.toxinas, v.toxinas.length));
    if (n.intrusa && v.intrusa && ids.indexOf(v.intrusa) < 0) ids.push(v.intrusa);
    const formas = Bio.embaralha(d.formas), forma = {};
    ids.forEach((id, i) => { forma[id] = formas[i % formas.length]; });
    return {
      vid, v, ids, forma, escondida: n.escondida ? ids[Math.floor(Math.random() * ids.length)] : null,
      achadas: [], anticorpos: [], semErroPeca: true, errosDose: 0, complicacoes: 0, dicasUsadas: 0,
    };
  };
  const tox = (id) => D().toxinas[id];
  const chaveDe = (forma) => forma.map((p) => 3 - p);
  const encaixa = (forma, chave) => forma.every((p, i) => p + chave[i] === 3);
  const tons = (c) => RG().tons(c);
  const meia = (u) => Math.max(1, u >> 1);

  /* ================================================================ OS DESENHOS (todos por código) */
  // a TOXINA: um bichinho com a "fechadura" (os dentes) na borda de baixo. x, y = canto de cima-esquerda do corpo
  AD.toxina = function (g, x, y, u, id, forma, o) {
    o = o || {};
    const cor = o.cinza ? '#8a8f9c' : tox(id).cor, t3 = tons(cor), cw = 2 * u, w = cw * 5 + 2 * u, h = 4 * u, yb = y + h;
    x = Math.round(x); y = Math.round(y);
    R(g, x - 1, y + u - 1, w + 2, h - u + 2, K); R(g, x + u - 1, y - 1, w - 2 * u + 2, u + 1, K);
    forma.forEach((p, i) => { if (p > 0) R(g, x + u + i * cw - 1, yb, cw + 2, p * u + 1, K); });
    R(g, x, y + u, w, h - u, t3[1]); R(g, x + u, y, w - 2 * u, u, t3[1]);
    R(g, x + u, y, w - 2 * u, meia(u), t3[2]); R(g, x, y + u, meia(u), h - u, t3[2]);
    R(g, x, yb - meia(u), w, meia(u), t3[0]);
    forma.forEach((p, i) => { if (p > 0) { R(g, x + u + i * cw, yb, cw, p * u, t3[1]); R(g, x + u + i * cw + cw - meia(u), yb, meia(u), p * u, t3[0]); } });
    // os espinhos de cima e o rosto (vira um "vilão" fácil de reconhecer)
    for (let i = 0; i < 3; i++) R(g, x + Math.round(w * (0.25 + i * 0.25)) - meia(u), y - u, u, u, K);
    if (!o.semRosto && u >= 2) {
      const ey = y + Math.round(h * 0.4);
      R(g, x + Math.round(w * 0.3), ey, u, u, K); R(g, x + Math.round(w * 0.62), ey, u, u, K);
      if (!o.cinza) { R(g, x + Math.round(w * 0.3), ey, 1, 1, '#ffffff'); R(g, x + Math.round(w * 0.62), ey, 1, 1, '#ffffff'); }
      R(g, x + Math.round(w * 0.4), ey + u + 1, Math.round(w * 0.2), 1, K);
    }
    return { w, h: h + 3 * u, yb };
  };
  // a PONTA do anticorpo (a chave): base com os dentes para cima. x, y = canto de cima-esquerda da base
  AD.ponta = function (g, x, y, u, chave, cor, o) {
    o = o || {};
    const t3 = tons(cor || '#dbe1ea'), cw = 2 * u, w = cw * 5 + 2 * u, h = 2 * u;
    x = Math.round(x); y = Math.round(y);
    R(g, x - 1, y - 1, w + 2, h + 2, K);
    chave.forEach((k, i) => { if (k > 0) R(g, x + u + i * cw - 1, y - k * u - 1, cw + 2, k * u + 1, K); });
    R(g, x, y, w, h, t3[1]); R(g, x, y + h - meia(u), w, meia(u), t3[0]); R(g, x, y, w, meia(u), t3[2]);
    chave.forEach((k, i) => { if (k > 0) { R(g, x + u + i * cw, y - k * u, cw, k * u, t3[1]); R(g, x + u + i * cw, y - k * u, cw, meia(u), t3[2]); } });
    // as colunas que NÃO encaixam (a comparação lado a lado depois de errar)
    if (o.erradas) { g.globalAlpha = o.alfa == null ? 0.6 : o.alfa; o.erradas.forEach((i) => R(g, x + u + i * cw, y - 3 * u, cw, 3 * u + h, '#e04a3f')); g.globalAlpha = 1; }
    return { w, h };
  };
  AD.largura = (u) => 12 * u;
  // o ANTICORPO em Y (cx, fy = a forquilha). Os braços terminam em 2 "mesas" onde as pontas encaixam.
  AD.y = function (g, cx, fy, u, cor, o) {
    o = o || {};
    const c = cor || '#9ca6b8', t3 = tons(c), e = Math.max(2, Math.round(u * 1.6)), dx = Math.round(AD.largura(u) * 0.62), topo = fy - Math.round(5 * u);
    const L = (x0, y0, x1, y1, c3) => { CA().linha(g, x0, y0, x1, y1, K, e + 2); CA().linha(g, x0, y0, x1, y1, c3 || t3[1], e); };
    L(cx, fy, cx, fy + 9 * u); L(cx, fy, cx - dx, topo); L(cx, fy, cx + dx, topo);
    CA().linha(g, cx - 1, fy, cx - 1, fy + 9 * u, t3[2], 1);
    const mesas = [[cx - dx - AD.largura(u) / 2, topo - 2 * u], [cx + dx - AD.largura(u) / 2, topo - 2 * u]];
    if (o.chave) mesas.forEach((m) => AD.ponta(g, m[0], m[1], u, o.chave, o.corPonta || c));
    else mesas.forEach((m) => { R(g, Math.round(m[0]) - 1, Math.round(m[1]) - 1, AD.largura(u) + 2, 2 * u + 2, K); R(g, Math.round(m[0]), Math.round(m[1]), AD.largura(u), 2 * u, '#4a5068'); if (o.vazio) { g.globalAlpha = 0.5 + 0.4 * Math.sin(o.t * 6); R(g, Math.round(m[0]) + 1, Math.round(m[1]) + 1, AD.largura(u) - 2, 1, '#ffffff'); g.globalAlpha = 1; } });
    return { mesas, alto: fy - topo + 2 * u };
  };
  // um Y pequeno (no sangue e nos ícones): retorna a ponta de cima
  AD.yMini = function (g, x, y, s, cor) {
    const c = cor || '#7fd4e8';
    CA().linha(g, x, y, x, y + 4 * s, K, s + 2); CA().linha(g, x, y, x - 3 * s, y - 3 * s, K, s + 2); CA().linha(g, x, y, x + 3 * s, y - 3 * s, K, s + 2);
    CA().linha(g, x, y, x, y + 4 * s, c, s); CA().linha(g, x, y, x - 3 * s, y - 3 * s, c, s); CA().linha(g, x, y, x + 3 * s, y - 3 * s, c, s);
  };
  // o ícone do EFEITO de cada toxina (10×10 · esc)
  AD.efeito = function (g, nome, x, y, e) {
    e = e || 1; x = Math.round(x); y = Math.round(y);
    const P = (px, py, w, h, c) => R(g, x + px * e, y + py * e, w * e, h * e, c);
    if (nome === 'gota') { P(4, 0, 2, 2, K); P(3, 2, 4, 2, K); P(2, 4, 6, 5, K); P(3, 9, 4, 1, K); P(4, 1, 2, 2, '#d8433b'); P(3, 3, 4, 2, '#d8433b'); P(3, 5, 4, 4, '#d8433b'); P(4, 5, 1, 2, '#ff9a8a'); }
    else if (nome === 'relogio') { P(1, 1, 8, 8, K); P(2, 2, 6, 6, '#f2f4f7'); P(5, 3, 1, 3, K); P(5, 5, 2, 1, K); P(0, 3, 1, 4, K); P(9, 3, 1, 4, K); }
    else if (nome === 'musculo') { P(1, 3, 8, 5, K); P(0, 4, 10, 3, K); P(2, 4, 6, 3, '#c8444e'); P(1, 5, 8, 1, '#c8444e'); P(3, 4, 4, 1, '#f08080'); }
    else if (nome === 'raio') { P(5, 0, 3, 1, K); P(4, 1, 3, 2, K); P(3, 3, 4, 2, K); P(2, 5, 6, 1, K); P(4, 6, 3, 2, K); P(3, 8, 2, 2, K); P(5, 1, 1, 2, '#f6c443'); P(4, 3, 2, 2, '#f6c443'); P(3, 5, 4, 1, '#f6c443'); P(4, 6, 2, 2, '#f6c443'); }
    else if (nome === 'fogo') { P(4, 0, 2, 2, K); P(2, 2, 6, 7, K); P(1, 5, 8, 4, K); P(4, 1, 1, 2, '#e04a3f'); P(3, 3, 4, 5, '#e04a3f'); P(2, 6, 6, 2, '#e04a3f'); P(4, 5, 2, 3, '#f6c443'); }
    else if (nome === 'seta') { P(0, 4, 7, 2, K); P(6, 2, 2, 6, K); P(8, 4, 2, 2, K); P(0, 4, 6, 1, '#3fae8a'); P(6, 3, 2, 4, '#3fae8a'); }
    else if (nome === 'nervo') { P(0, 4, 10, 2, K); P(2, 1, 1, 8, K); P(6, 2, 1, 6, K); P(0, 4, 10, 1, '#f6d860'); P(2, 2, 1, 6, '#f6d860'); P(6, 3, 1, 4, '#f6d860'); }
  };
  // a faixa "MODO EDUCATIVO" (abelha)
  function faixaEducativa(g, st, t) {
    const ed = st.v.educativo; if (!ed) return;
    const W = Bio.W, H = Bio.H, w = Math.min(W - 12, Bio.larg(ed.faixa, 1) + 16), x = 6, y = H - 14;
    R(g, x - 1, y - 1, w + 2, 12, K);
    for (let i = 0; i < w; i += 6) R(g, x + i, y, Math.min(3, w - i), 10, '#f6c443'), R(g, x + i + 3, y, Math.min(3, Math.max(0, w - i - 3)), 10, '#141018');
    R(g, x + 4, y + 1, w - 8, 8, '#f6c443'); Bio.escreve(g, ed.faixa, x + w / 2, y + 2, K, { alinha: 'c' });
  }
  // os 4 passos do laboratório (embaixo, pequenos): Analisar > Montar > Produzir > Aplicar
  function passos(g, atual, t) {
    const W = Bio.W, H = Bio.H, nomes = D().rotulos.passos, e = 1, emPe = Bio.emPe();
    if (W < 9999) return; // (a tela mais limpa: as etapas da faixa do topo já mostram onde você está)
    const ws = nomes.map((n) => Bio.larg(n, e) + 8), tot = ws.reduce((a, b) => a + b, 0) + (nomes.length - 1) * 8;
    let x = Math.round(W - tot - 6); const y = H - 14;
    if (emPe) return;
    nomes.forEach((n, i) => {
      const cor = i < atual ? '#3fae5a' : i === atual ? '#f6c443' : '#3b4250';
      R(g, x - 1, y - 1, ws[i] + 2, 12, K); R(g, x, y, ws[i], 10, cor);
      Bio.escreve(g, n, x + ws[i] / 2, y + 2, i <= atual ? K : '#9ca6b8', { alinha: 'c' });
      if (i < nomes.length - 1) { R(g, x + ws[i] + 2, y + 4, 4, 2, i < atual ? '#3fae5a' : '#5b6a86'); }
      x += ws[i] + 8;
    });
  }
  // o fundo do laboratório (azulejo frio)
  function fundoLab(g, top, t) {
    const W = Bio.W, H = Bio.H;
    Px.dither(g, 0, top, W, H - top, Bio.tc('lab'), Bio.tc('lab2'));
    for (let y = top; y < H; y += 16) R(g, 0, y, W, 1, Bio.tc('labLinha'));
    for (let x = 0; x < W; x += 16) R(g, x, top, 1, H - top, Bio.tc('labLinha'));
  }
  // onde o conteúdo das telas do LAB começa: abaixo da missão E da faixa do retrato da guia + barra de saúde
  const TOPO = () => J.topo() + 38;
  const esc = (top) => Math.max(1, Math.min(4, Math.floor(Math.min(Bio.W / 120, (Bio.H - top) / 74))));

  /* ================================================================ 1a. IDENTIFICAR O ANIMAL */
  function telaIdentificar(cen, e, st, fim) {
    const ui = J.ui, id = st.v.identificar, ops = Bio.embaralha(id.opcoes.map((o) => Object.assign({ treme: 0, fora: false, ok: -1 }, o)));
    let t = 0, fimT = -1;
    function L() {
      const W = Bio.W, H = Bio.H, top = TOPO(), emPe = Bio.emPe(), n = ops.length;
      if (emPe) { const ch = Math.floor((H - top - 40) / n) - 6, cw = W - 24; return { cel: (i) => [12, top + 30 + i * (ch + 6), cw, ch], esc: Math.max(1, Math.min(4, Math.floor(ch / 26))) }; }
      const cw = Math.min(110, Math.floor((W - 24 - (n - 1) * 8) / n)), ch = Math.min(H - top - 46, 120), x0 = Math.round((W - (cw * n + (n - 1) * 8)) / 2);
      // (celular deitado: o cartão é baixo, mas o desenho do bicho ainda cabe em 2×; em 1× ele some no cartão)
      return { cel: (i) => [x0 + i * (cw + 8), top + 26, cw, ch], esc: Math.max(ch >= 44 ? 2 : 1, Math.min(5, Math.floor(Math.min(cw / 26, (ch - 20) / 24)))) };
    }
    const tela = {
      titulo: cen.titulo + ' · LAB', pontos: true,
      entrar() { ui.missao.set('lupa', id.pergunta); ui.guia.fala(id.dica, 'fala'); },
      _teste: { resolve() { const i = ops.findIndex((o) => o.certo), r = L().cel(i); this.t.toque('down', r[0] + r[2] / 2, r[1] + r[3] / 2); }, erra() { const i = ops.findIndex((o) => !o.certo && !o.fora), r = L().cel(i); this.t.toque('down', r[0] + r[2] / 2, r[1] + r[3] / 2); } },
      ajuda() { if (AD.nivel().dicas === 'nunca') { ui.guia.fala(id.dica, 'fala'); return; } st.dicasUsadas++; const i = ops.findIndex((o) => o.certo), r = L().cel(i); Bio.dica(r[0] + r[2] / 2, r[1] + r[3] - 8); ui.guia.fala(id.dica, 'fala'); },
      update(dt) { t += dt; ops.forEach((o) => { o.treme = Math.max(0, o.treme - dt); if (o.ok >= 0) o.ok += dt; }); if (fimT >= 0) { fimT += dt; if (fimT > 1.1 && fimT < 9) { fimT = 9; fim(); } } },
      draw(g) {
        const top = TOPO(), l = L(); fundoLab(g, J.topo(), t);
        ops.forEach((o, i) => {
          const r = l.cel(i), dx = o.treme > 0 ? Math.round(Math.sin(o.treme * 50) * 3) : 0, sobe = o.ok >= 0 ? -Math.round(Math.min(6, o.ok * 20)) : 0;
          if (o.ok >= 0) Px.brilho(g, r[0] - 3 + dx, r[1] - 3 + sobe, r[2] + 6, r[3] + 6, t, Px.c('c'));
          Bio.caixa(g, r[0] + dx, r[1] + sobe, r[2], r[3], o.fora ? '#7d89a6' : C.cremeC);
          const ln = Bio.quebra(o.nome, r[2] - 6, 1), livre = r[3] - 6 - ln.length * 10; // (o desenho não pode encostar no nome)
          let eF = l.esc; while (eF > 1 && 14 * eF > livre) eF--;
          Px.draw(g, o.figura, r[0] + dx + r[2] / 2, r[1] + sobe + Math.round(Math.min(r[3] * 0.42, 3 + livre / 2)), { esc: eF, t }); ln.forEach((x, k) => Bio.escreve(g, x, r[0] + dx + r[2] / 2, r[1] + sobe + r[3] - 4 - (ln.length - k) * 10, C.tinta, { alinha: 'c' }));
          if (o.fora) { CA().linha(g, r[0] + 6, r[1] + 6, r[0] + r[2] - 6, r[1] + r[3] - 6, '#e04a3f', 2); CA().linha(g, r[0] + r[2] - 6, r[1] + 6, r[0] + 6, r[1] + r[3] - 6, '#e04a3f', 2); }
        });
        passos(g, 0, t); ui.missao.draw(g);
      },
      toque(tipo, x, y) {
        if (tipo !== 'down' || fimT >= 0) return;
        ops.forEach((o, i) => {
          const r = L().cel(i); if (o.fora || !Bio.dentro(x, y, r)) return;
          if (o.certo) { o.ok = 0; fimT = 0; J.acerto(r[0] + r[2] / 2, r[1]); ui.guia.fala('Isso! Cabeça triangular: jararaca.', 'comemora'); }
          else { o.treme = 0.5; o.fora = true; J.erro(r[0] + r[2] / 2, r[1] - 4, o.erro, { grande: Bio.W >= 260 }); ui.guia.fala(o.aviso || D().falas.decoy, 'preocupada'); }
        });
      },
    };
    tela._teste.t = tela;
    return tela;
  }
  // 1a'. (abelha) o aviso do MODO EDUCATIVO
  function telaEducativa(cen, e, st, fim) {
    const ui = J.ui, ed = st.v.educativo; let t = 0;
    const tela = {
      titulo: cen.titulo + ' · LAB', pontos: true,
      entrar() { ui.missao.set('lab', ed.faixa); ui.guia.fala(ed.texto, 'fala'); },
      update(dt) { t += dt; },
      _teste: { resolve: () => fim() },
      draw(g) {
        const top = TOPO(), W = Bio.W, H = Bio.H, s = esc(top); fundoLab(g, J.topo(), t);
        CA().abelha(g, Math.round(W / 2), Math.round(top + (H - top) * 0.36), { s: s * 1.4, dir: 1, t, voa: true });
        Bio.linhasCentro(g, ed.texto, W / 2, Math.round(top + (H - top) * 0.6), W - 24, '#ffffff', W >= 300 ? 2 : 1);
        faixaEducativa(g, st, t); ui.missao.draw(g);
      },
      botoes: [new Bio.Botao({ rotulo: 'Começar', icone: 'play', cor: C.amarelo, pulsa: true, r: () => [Math.round(Bio.W / 2 - 50), Bio.H - 40, 100, 22], acao: () => fim() })],
    };
    return tela;
  }

  /* ================================================================ 1b. ANALISAR: achar as toxinas na lente */
  function telaAnalisar(cen, e, st, fim) {
    const ui = J.ui, n = AD.nivel(), d = D(), ro = d.rotulos;
    const bichos = [];
    st.ids.forEach((id) => bichos.push({ tox: true, id, x: 0, y: 0, vx: 0, vy: 0, ach: false, treme: 0, ph: Math.random() * 6, voa: -1 }));
    for (let i = 0; i < n.decoys; i++) bichos.push({ tox: false, id: 'p' + i, x: 0, y: 0, vx: 0, vy: 0, treme: 0, voa: -1, ph: Math.random() * 6, cor: ['#8a8f9c', '#a3a9b6', '#767c8a'][i % 3] });
    bichos.forEach((b) => { const a = Math.random() * Math.PI * 2, r = Math.random() * 0.6; b.x = Math.cos(a) * r; b.y = Math.sin(a) * r; const v = 0.12 + Math.random() * 0.1, a2 = Math.random() * 6.28; b.vx = Math.cos(a2) * v; b.vy = Math.sin(a2) * v; });
    let t = 0, fimT = -1;
    const visiveis = () => st.ids.filter((id) => id !== st.escondida);
    function L() {
      const W = Bio.W, H = Bio.H, top = TOPO(), emPe = Bio.emPe();
      if (emPe) { const lr = Math.floor(Math.min(W * 0.42, (H - top) * 0.26)); return { lc: [Math.round(W / 2), top + 12 + lr], lr, prat: [8, top + 26 + lr * 2, W - 16, H - top - 26 - lr * 2 - 40], u: lr > 70 ? 2 : 1 }; }
      const lr = Math.floor(Math.min(W * 0.27, (H - top - 30) / 2)), lc = [Math.round(12 + lr + 4), top + 8 + lr];
      return { lc, lr, prat: [lc[0] + lr + 14, top + 22, W - (lc[0] + lr + 14) - 8, H - top - 58], u: lr > 60 ? 2 : 1 };
    }
    const pos = (b, l) => [l.lc[0] + b.x * l.lr, l.lc[1] + b.y * l.lr];
    const fora = (b) => b.tox && b.id === st.escondida && !b.ach;
    const alfa = (b) => (fora(b) ? (Math.sin(t * 1.7 + b.ph) > 0.82 ? 0.9 : 0.16) : 1);
    function pronto() {
      if (fimT >= 0) return;
      const falta = st.ids.filter((id) => st.achadas.indexOf(id) < 0);
      if (falta.length && falta.some((id) => id !== st.escondida)) { ui.guia.fala(d.falas.faltou, 'preocupada'); return; }
      fimT = 0; Bio.som('fase'); ui.guia.fala('Pronto! Agora vamos montar os anticorpos.', 'comemora');
    }
    const bPronto = new Bio.Botao({ rotulo: ro.pronto, icone: 'play', cor: C.amarelo, r: () => { const l = L(); return [Math.round(l.prat[0] + l.prat[2] / 2 - 40), Bio.H - (Bio.emPe() ? 36 : 40), 80, 22]; }, acao: pronto });
    const chips = () => { const l = L(), ch = 22, cols = l.prat[2] > 220 ? 2 : 1, cw = Math.floor((l.prat[2] - 8 - (cols - 1) * 4) / cols); return st.achadas.map((id, i) => ({ id, r: [l.prat[0] + 4 + (i % cols) * (cw + 4), l.prat[1] + 16 + Math.floor(i / cols) * (ch + 4), cw, ch] })); };
    return {
      titulo: cen.titulo + ' · LAB', pontos: true, botoes: [bPronto],
      entrar() { ui.missao.set('lupa', 'Ache as toxinas'); ui.guia.fala(d.falas.analisar, 'fala'); },
      _teste: { resolve(pular) { bichos.forEach((b) => { if (b.tox && !b.ach && !(pular && b.id === st.escondida)) { b.ach = true; b.voa = 0; st.achadas.push(b.id); J.acerto(100, 100); } }); pronto(); }, erra() { const b = bichos.find((x) => !x.tox); if (b) { b.treme = 0.4; J.erro(100, 100, 'Não é toxina!'); } } },
      ajuda() {
        if (n.dicas === 'nunca') { ui.guia.fala(d.falas.analisar, 'fala'); return; }
        st.dicasUsadas++;
        const b = bichos.find((x) => x.tox && !x.ach && !fora(x)); if (!b) { ui.guia.fala('Toque em PRONTO!', 'fala'); return; }
        Bio.dica(() => pos(b, L())[0], () => pos(b, L())[1] + 8); ui.guia.fala('Essa tem dentes: é toxina!', 'fala');
      },
      update(dt) {
        t += dt; if (st.lab) st.lab.ativo = true;
        bichos.forEach((b) => {
          b.treme = Math.max(0, b.treme - dt);
          if (b.voa >= 0) { b.voa += dt * 2.2; return; }
          b.x += b.vx * dt; b.y += b.vy * dt;
          const r = Math.hypot(b.x, b.y); if (r > 0.68) { b.vx = -b.vx + (Math.random() - 0.5) * 0.05; b.vy = -b.vy; b.x *= 0.68 / r; b.y *= 0.68 / r; }
        });
        const vis = visiveis().every((id) => st.achadas.indexOf(id) >= 0);
        bPronto.ativo = vis || st.achadas.length >= 2; bPronto.pulsa = vis;
        if (fimT >= 0) { fimT += dt; if (fimT > 0.9 && fimT < 9) { fimT = 9; Bio.cartao(d.cartoes.analisar, fim); } }
      },
      draw(g) {
        const top = TOPO(), l = L(), [cx, cy] = l.lc, lr = l.lr; fundoLab(g, J.topo(), t);
        // a LENTE (o fundo da amostra) com as toxinas e as proteínas comuns
        Bio.disco(g, cx, cy, lr + 4, K); Bio.disco(g, cx, cy, lr + 3, '#5b6a86'); Bio.disco(g, cx, cy, lr, K); Bio.disco(g, cx, cy, lr - 1, '#f3e8c8');
        g.save(); g.beginPath(); g.arc(cx, cy, lr - 1, 0, Math.PI * 2); g.clip();
        Px.dither(g, cx - lr, cy - lr, lr * 2, lr * 2, '#f3e8c8', '#efe0b8');
        for (let i = 0; i < 18; i++) { const a = i * 2.4 + t * 0.05, rr = (i * 37 % 100) / 100 * lr; Bio.disco(g, Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr), 2, '#e8d4a0'); }
        bichos.slice().sort((a, b) => (a.tox ? 1 : 0) - (b.tox ? 1 : 0)).forEach((b) => {
          if (b.ach && b.voa < 0) return;
          const [x, y] = pos(b, l), dx = b.treme > 0 ? Math.round(Math.sin(b.treme * 50) * 2) : 0, u = l.u;
          if (b.tox) {
            if (b.voa >= 0) return;
            g.globalAlpha = alfa(b);
            const w = AD.largura(u);
            if (n.dicas === 'sempre' && !fora(b)) { g.globalAlpha *= 0.4 + 0.3 * Math.sin(t * 6); Bio.disco(g, Math.round(x), Math.round(y), w * 0.75, '#fff7c0'); g.globalAlpha = alfa(b); }
            AD.toxina(g, x - w / 2 + dx, y - 3 * u, u, b.id, st.forma[b.id]);
            g.globalAlpha = 1;
          } else {
            const r = 5 * u; Bio.disco(g, Math.round(x + dx), Math.round(y), r + 1, K); Bio.disco(g, Math.round(x + dx), Math.round(y), r, b.cor);
            R(g, Math.round(x + dx - r / 2), Math.round(y - r / 2), u, u, '#c3ccd6'); R(g, Math.round(x + dx + 1), Math.round(y + 1), u, u, '#5b6a86');
          }
        });
        g.restore();
        R(g, cx - 18, cy + lr + 5, 36, 9, K); R(g, cx - 17, cy + lr + 6, 34, 7, '#3b4250'); Bio.escreve(g, D().rotulos.lente, cx, cy + lr + 6, '#c3ccd6', { alinha: 'c' });
        // a PRATELEIRA das toxinas achadas
        const p = l.prat; R(g, p[0] - 1, p[1] - 1, p[2] + 2, p[3] + 2, K); R(g, p[0], p[1], p[2], p[3], Bio.tc('painel'));
        const tot = st.escondida ? '?' : st.ids.length;
        Bio.escreve(g, ro.achadas + ': ' + st.achadas.length + '/' + tot, p[0] + 5, p[1] + 4, '#f6c443');
        chips().forEach((c) => {
          const T = tox(c.id), r = c.r; R(g, r[0], r[1], r[2], r[3], '#3b4250'); R(g, r[0], r[1], 3, r[3], T.cor);
          AD.toxina(g, r[0] + 6, r[1] + 3, 1, c.id, st.forma[c.id], { semRosto: true });
          Bio.escreve(g, T.nome, r[0] + 22, r[1] + 3, '#ffffff');
          AD.efeito(g, T.icone, r[0] + 22, r[1] + 11, 1); Bio.escreve(g, T.efeito, r[0] + 34, r[1] + 12, '#c3ccd6');
        });
        // as toxinas voando até a prateleira
        bichos.forEach((b) => { if (b.voa < 0 || b.voa >= 1) return; const [x0, y0] = pos(b, l), k = Cine().ease.sai(b.voa), x = x0 + (p[0] + 20 - x0) * k, y = y0 + (p[1] + 20 - y0) * k; AD.toxina(g, x - 6 * l.u, y - 3 * l.u, l.u, b.id, st.forma[b.id]); });
        passos(g, 0, t); faixaEducativa(g, st, t); ui.missao.draw(g);
      },
      toque(tipo, x, y) {
        if (tipo !== 'down' || fimT >= 0) return;
        const l = L();
        // tocar numa ficha achada mostra o cartão técnico da toxina (depois da ação)
        for (const c of chips()) if (Bio.dentro(x, y, c.r)) { Bio.cartao(tox(c.id).cartao); return; }
        if (Math.hypot(x - l.lc[0], y - l.lc[1]) > l.lr) return;
        let melhor = null, md = 1e9;
        bichos.forEach((b) => { if (b.ach || b.voa >= 0) return; const [bx, by] = pos(b, l), dd = Math.hypot(bx - x, by - y); if (dd < md) { md = dd; melhor = b; } });
        if (!melhor || md > 12 * l.u + 8) return;
        const [bx, by] = pos(melhor, l);
        if (melhor.tox) {
          if (fora(melhor) && alfa(melhor) < 0.5) { Bio.flutua('?', bx, by - 6, '#c3ccd6'); return; }
          melhor.ach = true; melhor.voa = 0; st.achadas.push(melhor.id);
          J.acerto(bx, by); Bio.flutua(tox(melhor.id).nome, bx, by + 8, '#ffffff');
          if (melhor.id === st.escondida) ui.guia.fala('Olho de águia! Achou a escondida.', 'comemora');
        } else { melhor.treme = 0.4; J.erro(bx, by - 6, 'Não é toxina!'); ui.guia.fala(D().falas.decoy, 'preocupada'); }
      },
    };
  }
  const Cine = () => Bio.Cine;

  /* ================================================================ 2. MONTAR o anticorpo (chave e fechadura) */
  function pecasPara(id, st, n) {
    const certa = chaveDe(st.forma[id]), L = [{ chave: certa, certa: true }], vistas = new Set([certa.join('')]);
    const add = (k) => { const s = k.join(''); if (vistas.has(s)) return false; vistas.add(s); L.push({ chave: k, certa: false }); return true; };
    let guarda = 0;
    while (L.length < n && guarda++ < 200) {
      if (n && AD.nivel().parecidas && Math.random() < 0.75) { const k = certa.slice(), i = Math.floor(Math.random() * 5); k[i] = (k[i] + 1 + Math.floor(Math.random() * 3)) % 4; add(k); }
      else { const f = D().formas[Math.floor(Math.random() * D().formas.length)]; add(chaveDe(f)); }
    }
    return Bio.embaralha(L).map((p) => Object.assign(p, { x: 0, y: 0, pega: false, volta: 0, treme: 0 }));
  }
  function telaMontar(cen, e, st, lista, fim, titulo, semCartao) {
    const ui = J.ui, n = AD.nivel(), d = D();
    let i = 0, t = 0, pecas = pecasPara(lista[0], st, n.pecas), pega = null, off = [0, 0], ok = -1, cmp = null, fimT = -1, errosAqui = 0;
    function L() {
      const W = Bio.W, H = Bio.H, top = TOPO(), emPe = Bio.emPe();
      const u = Math.max(1, Math.min(4, Math.floor(Math.min((W - 30) / 34, (H - top - 40) / 44))));
      const cx = Math.round(W / 2), lw = AD.largura(u), dx = Math.round(lw * 0.62);
      const fy = top + 16 + 3 * u + 4 * u + 3 * u + 12 * u; // forquilha
      const mesaY = fy - 5 * u - 2 * u;
      const np = pecas.length, cols = emPe ? Math.min(3, np) : np, linhas = Math.ceil(np / cols);
      const pw = lw + 10, ph = 6 * u + 8, gx = Math.round((W - cols * pw - (cols - 1) * 6) / 2), gy = H - linhas * (ph + 6) - 22;
      return { u, cx, dx, fy, mesaY, lw, cel: (k) => [gx + (k % cols) * (pw + 6), gy + Math.floor(k / cols) * (ph + 6), pw, ph], alvo: [cx - dx - lw / 2 - 8, mesaY - 3 * u - 8, dx * 2 + lw + 16, 9 * u + 16] };
    }
    function casa() { const l = L(); pecas.forEach((p, k) => { const r = l.cel(k); if (!p.pega && p.volta <= 0) { p.x = r[0] + 5; p.y = r[1] + r[3] - 2 * l.u - 4; } }); }
    function proxima() {
      i++;
      if (i >= lista.length) { fimT = 0; return; }
      pecas = pecasPara(lista[i], st, n.pecas); ok = -1; cmp = null; casa();
      ui.guia.fala('Agora: ' + tox(lista[i]).nome + '!', 'fala');
    }
    const tela = {
      titulo: titulo || cen.titulo + ' · LAB', pontos: true,
      entrar() { casa(); ui.missao.set('anticorpo', 'Encaixe a ponta certa'); ui.guia.fala(d.falas.montar, 'fala'); },
      _teste: { arrasta(certa) { const l = L(), p = pecas.find((x) => x.certa === certa); if (!p || ok >= 0) return; pega = p; p.pega = true; off = [0, 0]; p.x = l.cx - l.dx - l.lw / 2; p.y = l.mesaY; tela.toque('up', 0, 0); }, resolve() { this.arrasta(true); }, erra() { this.arrasta(false); } },
      ajuda() {
        if (n.dicas === 'nunca') { ui.guia.fala('Dente alto da toxina pede buraco fundo na ponta.', 'fala'); return; }
        st.dicasUsadas++;
        const k = pecas.findIndex((p) => p.certa), r = L().cel(k); Bio.dica(r[0] + r[2] / 2, r[1] + r[3] + 2); ui.guia.fala('Dente alto pede buraco fundo!', 'fala');
      },
      update(dt) {
        t += dt; casa();
        pecas.forEach((p) => { p.treme = Math.max(0, p.treme - dt); if (p.volta > 0) { p.volta -= dt * 3; const l = L(), r = l.cel(pecas.indexOf(p)); p.x += (r[0] + 5 - p.x) * 0.3; p.y += (r[1] + r[3] - 2 * l.u - 4 - p.y) * 0.3; } });
        if (cmp) { cmp.t += dt; if (cmp.t > 1.6) cmp = null; }
        if (ok >= 0) { ok += dt; if (ok > 1.15 && ok < 9) { ok = 9; proxima(); } }
        if (fimT >= 0) { fimT += dt; if (fimT > 0.4 && fimT < 9) { fimT = 9; if (semCartao) fim(); else Bio.cartao(d.cartoes.montar, fim); } }
      },
      draw(g) {
        const top = TOPO(), l = L(), u = l.u, id = lista[Math.min(i, lista.length - 1)], forma = st.forma[id], T = tox(id); fundoLab(g, J.topo(), t);
        // a toxina (2 cópias: o anticorpo segura 2 iguais) descendo até encaixar
        const desce = ok >= 0 ? Cine().ease.sai(cl(ok / 0.35, 0, 1)) : 0, gap = Math.round((1 - desce) * 6 * u) + (ok < 0 ? Math.round(Math.sin(t * 3) * u) : 0);
        const yb = l.mesaY - 3 * u - gap;
        [-1, 1].forEach((sd) => AD.toxina(g, l.cx + sd * l.dx - l.lw / 2, yb - 4 * u, u, id, forma));
        AD.y(g, l.cx, l.fy, u, '#9ca6b8', ok >= 0 ? { chave: chaveDe(forma), corPonta: T.cor } : { vazio: true, t });
        if (ok >= 0 && ok < 0.7) { Bio.escreve(g, d.rotulos.encaixe, l.cx, l.fy + 2 * u, '#ffffff', { alinha: 'c', esc: Bio.W >= 300 ? 2 : 1 }); }
        // o nome e o efeito
        const ny = l.fy + 9 * u + 4, nw = Bio.larg(T.nome, 1) + Bio.larg(T.efeito, 1) + 30;
        R(g, Math.round(l.cx - nw / 2) - 1, ny - 1, nw + 2, 12, K); R(g, Math.round(l.cx - nw / 2), ny, nw, 10, Bio.tc('painel')); R(g, Math.round(l.cx - nw / 2), ny, 3, 10, T.cor);
        Bio.escreve(g, T.nome, Math.round(l.cx - nw / 2) + 6, ny + 2, '#ffffff');
        AD.efeito(g, T.icone, Math.round(l.cx - nw / 2) + 10 + Bio.larg(T.nome, 1), ny, 1); Bio.escreve(g, T.efeito, Math.round(l.cx - nw / 2) + 23 + Bio.larg(T.nome, 1), ny + 2, '#c3ccd6');
        // o progresso (uma bolinha por toxina)
        lista.forEach((x, k) => { const bx = Bio.W - 12 - (lista.length - 1 - k) * 12; Bio.disco(g, bx, top + 9, 4, K); Bio.disco(g, bx, top + 9, 3, k < i || (k === i && ok >= 0) ? '#3fae5a' : k === i ? '#f6c443' : '#3b4250'); });
        // a bandeja de pontas
        pecas.forEach((p, k) => { const r = l.cel(k); R(g, r[0] - 1, r[1] - 1, r[2] + 2, r[3] + 2, K); R(g, r[0], r[1], r[2], r[3], Bio.tc('painel')); R(g, r[0], r[1] + r[3] - 3, r[2], 3, '#1d2436'); });
        if (n.dicas === 'sempre' && ok < 0) { const k = pecas.findIndex((p) => p.certa), r = l.cel(k); Px.brilho(g, r[0] - 2, r[1] - 2, r[2] + 4, r[3] + 4, t, Px.c('d')); }
        casa(); pecas.forEach((p) => { if (p === pega || (ok >= 0 && p.certa)) return; const dx = p.treme > 0 ? Math.round(Math.sin(p.treme * 50) * 3) : 0; AD.ponta(g, p.x + dx, p.y, u, p.chave, '#dbe1ea'); });
        if (pega) AD.ponta(g, pega.x, pega.y, u, pega.chave, '#ffffff');
        // a COMPARAÇÃO lado a lado depois de errar: a toxina e a ponta, as colunas que não encaixam em vermelho
        if (cmp) {
          const w = l.lw, bx = Bio.W - w - 14, by = top + 30, a = cl(1.6 - cmp.t, 0, 1);
          g.globalAlpha = a; R(g, bx - 5, by - 5, w + 10, 13 * u + 12, K); R(g, bx - 4, by - 4, w + 8, 13 * u + 10, '#3b2030');
          AD.toxina(g, bx, by, u, id, forma, { semRosto: true }); AD.ponta(g, bx, by + 4 * u + 3 * u + 2, u, cmp.chave, '#dbe1ea', { erradas: cmp.erradas, alfa: 0.4 + 0.3 * Math.sin(cmp.t * 12) });
          g.globalAlpha = 1;
        }
        passos(g, 1, t); faixaEducativa(g, st, t); ui.missao.draw(g);
      },
      toque(tipo, x, y) {
        if (ok >= 0 || fimT >= 0) return;
        const l = L();
        if (tipo === 'down') {
          for (let k = pecas.length - 1; k >= 0; k--) { const r = l.cel(k), p = pecas[k]; if (Bio.dentro(x, y, [r[0], r[1] - 3 * l.u, r[2], r[3] + 3 * l.u])) { pega = p; p.pega = true; off = [x - p.x, y - p.y]; Bio.som('pega'); return; } }
        } else if (tipo === 'move' && pega) { pega.x = x - off[0]; pega.y = y - off[1]; }
        else if ((tipo === 'up' || tipo === 'cancel') && pega) {
          const p = pega; pega = null; p.pega = false;
          const cx = p.x + l.lw / 2, cy = p.y;
          if (tipo === 'up' && Bio.dentro(cx, cy, l.alvo)) {
            const id = lista[i], forma = st.forma[id];
            if (encaixa(forma, p.chave)) {
              ok = 0; st.anticorpos.push(id); Bio.som('certo'); Bio.tremer(0.08); Bio.hitstop(4);
              J.acerto(l.cx, l.mesaY, errosAqui === 0 && st.semErroPeca ? { base: 100 + d.bonus.chavePrimeira / 3 } : {});
              Bio.estoura(l.cx - l.dx, l.mesaY, [tox(id).cor, '#ffffff'], 10, { forma: 'faisca', v: 60 }); Bio.estoura(l.cx + l.dx, l.mesaY, [tox(id).cor, '#ffffff'], 10, { forma: 'faisca', v: 60 });
              ui.guia.fala(errosAqui === 0 ? 'Encaixou de primeira!' : 'Encaixou!', 'comemora');
            } else {
              errosAqui++; st.semErroPeca = false; p.treme = 0.5; p.volta = 1;
              cmp = { t: 0, chave: p.chave, erradas: [0, 1, 2, 3, 4].filter((c) => forma[c] + p.chave[c] !== 3) };
              J.erro(l.cx, l.mesaY - 10, 'Não encaixa!'); ui.guia.fala(d.falas.errouPeca, 'preocupada');
            }
          } else p.volta = 1;
        }
      },
    };
    return tela;
  }

  /* ================================================================ 3. PRODUZIR: tocar no ritmo até a DOSE */
  function telaProduzir(cen, e, st, fim, o) {
    o = o || {};
    const ui = J.ui, n = AD.nivel(), d = D(), dose = Math.max(2, Math.round(n.dose * (o.curta ? 0.5 : 1)));
    let t = 0, cheio = 0, z0 = 0.3, fimT = -1, gotas = [], respingo = 0, sai = 0, erros = 0;
    const marcador = () => { const f = (t * n.ritmo * 0.9) % 2; return f < 1 ? f : 2 - f; };
    const novaZona = () => { z0 = 0.05 + Math.random() * (0.9 - n.zona); };
    function L() {
      const W = Bio.W, H = Bio.H, top = TOPO(), emPe = Bio.emPe(), s = esc(top);
      const bw = Math.min(W - 40, 260), bx = Math.round((W - bw) / 2), by = top + 10;
      const fw = 16 * s, fh = 24 * s, fx = Math.round(W / 2 - fw / 2), fy = Math.round(by + 26 + (H - by - 26 - 46 - fh) / 2) + 6;
      return { s, bw, bx, by, fw, fh, fx, fy, est: fy + fh + 2 };
    }
    function toca() {
      if (fimT >= 0 || cheio >= dose) return;
      const m = marcador(), l = L();
      if (m >= z0 && m <= z0 + n.zona) {
        cheio++; Bio.som('certo'); J.acerto(l.fx + l.fw / 2, l.fy, { base: 40 });
        for (let k = 0; k < 4; k++) gotas.push({ x: l.fx + l.fw / 2 + (Math.random() - 0.5) * 6, y: l.fy - 22, vy: 30 + Math.random() * 30, t: 0 });
        novaZona();
        if (cheio >= dose) { fimT = 0; ui.guia.fala('Dose certa! Frasco pronto.', 'comemora'); Bio.som('fase'); if (erros === 0) J.acerto(l.fx + l.fw / 2, l.fy - 10, { base: d.bonus.doseSemErro }); }
      } else { erros++; st.errosDose++; respingo = 0.5; J.erro(l.bx + m * l.bw, l.by + 22, 'Fora do verde!'); if (J.ui.saude) J.ui.saude.v = Math.max(0.12, J.ui.saude.v - 0.02); }
    }
    const bEncher = new Bio.Botao({ rotulo: d.rotulos.encher, icone: 'play', cor: C.amarelo, pulsa: true, r: () => [Math.round(Bio.W / 2 - 55), Bio.H - 40, 110, 24], acao: toca });
    return {
      titulo: cen.titulo + ' · LAB', pontos: true, botoes: [bEncher],
      entrar() { novaZona(); ui.missao.set('lab', 'Encha até a DOSE'); ui.guia.fala(d.falas.produzir, 'fala'); },
      _teste: { resolve() { const m = marcador(); z0 = Math.max(0, m - n.zona / 2); toca(); }, erra() { const m = marcador(); z0 = m > 0.5 ? 0 : 1 - n.zona; toca(); }, cheio: () => cheio + '/' + dose },
      ajuda() { ui.guia.fala(d.falas.produzir, 'fala'); },
      tecla(ev) { if (ev.key === ' ' || ev.key === 'Enter') { toca(); return true; } return false; },
      update(dt) {
        t += dt; respingo = Math.max(0, respingo - dt);
        gotas.forEach((gt) => { gt.t += dt; gt.y += gt.vy * dt; gt.vy += 160 * dt; }); gotas = gotas.filter((gt) => gt.t < 0.6);
        if (fimT >= 0) { fimT += dt; sai = cl((fimT - 0.6) / 0.9, 0, 1); if (fimT > 1.7 && fimT < 9) { fimT = 9; if (o.semCartao) fim(); else Bio.cartao(d.cartoes.produzir, fim); } }
      },
      draw(g) {
        const top = TOPO(), l = L(), W = Bio.W, s = l.s; fundoLab(g, J.topo(), t);
        // a barra do ritmo com a faixa verde e o marcador
        R(g, l.bx - 2, l.by - 2, l.bw + 4, 16, K); R(g, l.bx, l.by, l.bw, 12, '#3b4250');
        R(g, Math.round(l.bx + z0 * l.bw), l.by, Math.round(n.zona * l.bw), 12, '#3fae5a'); R(g, Math.round(l.bx + z0 * l.bw), l.by, Math.round(n.zona * l.bw), 2, '#9fdc78');
        const mx = Math.round(l.bx + marcador() * l.bw); R(g, mx - 2, l.by - 5, 5, 22, K); R(g, mx - 1, l.by - 4, 3, 20, '#ffffff');
        // o tanque de anticorpos (em cima) e o bico
        const tx = l.fx + l.fw / 2;
        R(g, tx - 3 * s, l.by + 20, 6 * s, 6, K); R(g, tx - 3 * s + 1, l.by + 21, 6 * s - 2, 4, '#7d89a6');
        R(g, tx - 2, l.by + 26, 4, l.fy - l.by - 28, K); R(g, tx - 1, l.by + 26, 2, l.fy - l.by - 28, '#c7ccd6');
        gotas.forEach((gt) => AD.yMini(g, Math.round(gt.x), Math.round(gt.y), 1, '#7fd4e8'));
        if (respingo > 0) { g.globalAlpha = respingo * 2; for (let k = 0; k < 6; k++) R(g, tx - 14 + k * 5, l.fy - 6 - (k % 2) * 3, 2, 2, '#7fd4e8'); g.globalAlpha = 1; }
        // a esteira e o frasco (com a linha da DOSE)
        const ex = Math.round(sai * (W - l.fx + 10));
        R(g, 0, l.est, W, 6, K); R(g, 0, l.est + 1, W, 4, '#5b6a86'); for (let x = -((t * (fimT >= 0 ? 60 : 4)) % 10); x < W; x += 10) R(g, Math.round(x), l.est + 2, 4, 2, '#3b4250');
        const fx = l.fx + ex, fy = l.fy, fw = l.fw, fh = l.fh;
        R(g, fx + fw * 0.3, fy - 2 * s, fw * 0.4, 3 * s, K); R(g, fx + fw * 0.3 + 1, fy - 2 * s + 1, fw * 0.4 - 2, 3 * s - 1, cheio >= dose ? '#e04a3f' : '#dbe1ea');
        R(g, fx - 1, fy - 1, fw + 2, fh + 2, K); R(g, fx, fy, fw, fh, '#eef4f6');
        const nv = Math.round((fh - 4) * (cheio / dose)); R(g, fx + 2, fy + fh - 2 - nv, fw - 4, nv, '#7fd4e8'); R(g, fx + 2, fy + fh - 2 - nv, fw - 4, Math.min(nv, 2), '#c8f2fb');
        for (let k = 0; k < cheio; k++) AD.yMini(g, Math.round(fx + 5 + ((k * 7) % (fw - 10))), Math.round(fy + fh - 6 - ((k * 11) % Math.max(1, nv - 4))), 1, '#3a9ab8');
        R(g, fx - 4, fy + 2, fw + 8, 1, '#e04a3f'); Bio.escreve(g, d.rotulos.dose, fx + fw + 6, fy - 2, '#e04a3f');
        R(g, fx + 2, fy + 2, 2, fh - 6, '#ffffff');
        Bio.escreve(g, cheio + '/' + dose, fx + fw + 6, fy + Math.round(fh / 2), '#ffffff', { contorno: K });
        passos(g, 2, t); faixaEducativa(g, st, t); ui.missao.draw(g);
      },
      toque(tipo, x, y) { if (tipo === 'down' && y > J.topo() && y < Bio.H - 44) toca(); },
    };
  }

  /* ================================================================ AS FIGURINHAS (álbum): o Y segurando 2 toxinas */
  const figura = (id) => (g, cx, cy, tam, t) => {
    const u = Math.max(1, Math.floor(tam / 28)), forma = D().formas[0], fy = Math.round(cy + 3 * u);
    const info = AD.y(g, cx, fy, u, '#9ca6b8', { chave: chaveDe(forma), corPonta: tox(id).cor });
    info.mesas.forEach((m) => AD.toxina(g, m[0], m[1] - 7 * u - Math.round(Math.max(0, Math.sin((t || 0) * 3)) * u), u, id, forma));
  };
  if (Bio.Arte && Bio.Arte.figuras) { Bio.Arte.figuras.antidoto_cobra = figura('quebraVasos'); Bio.Arte.figuras.antidoto_abelha = figura('rompeCelulas'); }

  /* ================================================================ A ESTAÇÃO 'antidoto' (no LAB) */
  S.estacoes.antidoto = function (cen, e, fim, sala) {
    const st = (sala.antidoto = AD.prepara(e.veneno || (cen.id === 'abelha' ? 'abelha' : 'jararaca')));
    st.lab = sala; sala.labAtivo = true;
    const acaba = () => { sala.labAtivo = false; J.ui.missao.set(e.icone, e.missao); fim(); };
    const produzir = () => Bio.ir(telaProduzir(cen, e, st, acaba));
    const montar = () => Bio.ir(telaMontar(cen, e, st, st.achadas.slice(), produzir));
    const analisar = () => Bio.ir(telaAnalisar(cen, e, st, montar));
    if (st.v.identificar) return telaIdentificar(cen, e, st, analisar);
    if (st.v.educativo) return telaEducativa(cen, e, st, analisar);
    return telaAnalisar(cen, e, st, montar);
  };

  /* ================================================================ 4. APLICAR (na maca) */
  S.estacoes.aplicar = function (cen, e, fim, sala) {
    const st = sala.antidoto || (sala.antidoto = (() => { const s = AD.prepara(e.veneno || 'jararaca'); s.achadas = s.ids.slice(); s.anticorpos = s.ids.slice(); return s; })());
    const ui = J.ui, d = D(), ro = d.rotulos;
    let t = 0, fase = 'braco', seringa = null, pega = false, off = [0, 0], inj = -1, sim = null, fimT = -1, comp = -1;
    const lookPac = Object.assign({}, Px.LOOKS.paciente, (cen.sala && cen.sala.paciente) || {}, J.variacao || {}), pele = lookPac.skin;
    function L() {
      const W = Bio.W, H = Bio.H, top = J.topo(), cy = Math.round(top + (H - top) * 0.42), rr = Math.round(Math.min((H - top) * 0.2, 40, W * 0.13));
      return { W, H, top, cy, rr, alvo: [Math.round(W * 0.42), cy + Math.round(rr * 0.15)], casa: [Math.round(W - 70), H - 46], vaso: [top + Math.round((H - top) * 0.3), top + Math.round((H - top) * 0.74)] };
    }
    function casa() { const l = L(); if (!pega && inj < 0) seringa = [l.casa[0], l.casa[1]]; }
    // a seringa deitada: a agulha à esquerda, o êmbolo à direita (emp = 0..1, quanto já empurrou)
    function seringaDraw(g, x, y, emp) {
      x = Math.round(x); y = Math.round(y);
      const pl = Math.round(emp * 26);
      R(g, x - 26, y + 5, 22, 1, '#9ca6b8');
      R(g, x - 5, y + 3, 5, 5, K); R(g, x - 4, y + 4, 4, 3, '#c7ccd6');
      R(g, x - 1, y - 1, 36, 12, K); R(g, x, y, 34, 10, '#eef4f6');
      R(g, x + 2, y + 2, Math.max(0, 30 - pl), 6, '#7fd4e8'); R(g, x + 2, y + 2, Math.max(0, 30 - pl), 1, '#c8f2fb');
      for (let i = 0; i < 4; i++) R(g, x + 6 + i * 7, y, 1, 3, '#9ca6b8');
      R(g, x + 32 - pl, y + 1, 3, 8, K); R(g, x + 35 - pl, y + 4, 12, 2, K); R(g, x + 46 - pl, y - 1, 3, 12, K);
    }
    // o sangue: as toxinas, os anticorpos (Y) e a célula de defesa
    function criaSim(extra) {
      const l = L(), [v0, v1] = l.vaso, W = l.W;
      const old = sim;
      const toxs = old ? old.toxs : st.ids.map((id, k) => ({ id, x: Math.round(W * (0.38 + 0.5 * (k + 0.5) / st.ids.length)), y: Math.round(v0 + (v1 - v0) * (0.3 + 0.4 * ((k * 7) % 5) / 4)), ph: k * 1.3, preso: false, comido: 0, foi: false }));
      const ys = (extra || st.anticorpos).map((id, k) => ({ id, x: -14 - k * 26, y: Math.round(v0 + (v1 - v0) * (0.25 + 0.5 * ((k * 3) % 4) / 3)), alvo: null, preso: false }));
      return { toxs, ys, cel: old ? old.cel : { x: -16, y: Math.round((v0 + v1) / 2), alvo: null, come: 0 }, t: 0, hem: old ? old.hem : Array.from({ length: 22 }, (_, k) => ({ x: (k * 53) % W, y: v0 + 6 + ((k * 29) % Math.max(1, v1 - v0 - 12)), s: 0.6 + (k % 3) * 0.2 })), fim: false };
    }
    function efeitos() { return st.ids.map((id) => ({ id, ok: sim ? sim.toxs.some((x) => x.id === id && x.foi) : false })); }
    function complicacao(faltam) {
      comp = 0; st.complicacoes++; Bio.som('errado'); Bio.tremer(0.4); Bio.flash('#e04a3f', 0.2);
      if (J.ui.saude) J.ui.saude.v = Math.max(0.12, J.ui.saude.v - d.complicacao.saude);
      const P = J.partida(); if (P) { P.t += d.complicacao.segundos; P.complicacoes = (P.complicacoes || 0) + 1; }
      ui.missao.set('sirene', ro.complicacao); ui.guia.fala(d.falas.complicacao, 'preocupada', 3);
      sim.faltam = faltam;
    }
    function voltaAoLab() {
      const faltam = sim.faltam.slice(), antes = st.anticorpos.length;
      faltam.forEach((id) => { if (st.achadas.indexOf(id) < 0) st.achadas.push(id); });
      const depois = () => { comp = -1; fase = 'sangue'; sim = criaSim(st.anticorpos.slice(antes)); ui.missao.set('seringa', 'Veja os anticorpos agindo'); Bio.ir(tela); };
      Bio.ir(telaMontar(cen, e, st, faltam, () => Bio.ir(telaProduzir(cen, e, st, depois, { curta: true, semCartao: true })), cen.titulo + ' · COMPLICAÇÃO', true));
    }
    const tela = {
      titulo: cen.titulo + ' · ' + (e.nome || 'Maca'), pontos: true,
      entrar() { if (fase === 'braco' && t === 0) { casa(); ui.missao.set('seringa', e.missao || 'Aplique o antídoto'); ui.guia.fala(d.falas.aplicar, 'fala'); } },
      ajuda() { if (fase === 'braco') { const l = L(); Bio.dica(l.alvo[0], l.alvo[1] + 12); } ui.guia.fala(fase === 'braco' ? d.falas.aplicar : d.falas.sangue, 'fala'); },
      get semAjuda() { return fase !== 'braco'; },
      // assistindo o sangue (ou já estável): o relógio da piora e a saúde param
      get semRelogio() { return fase !== 'braco' || inj >= 0; },
      _teste: { resolve() { const l = L(); seringa = [l.alvo[0] + 26, l.alvo[1] - 5]; pega = true; tela.toque('up', 0, 0); }, fase: () => fase, sim: () => sim },
      update(dt) {
        t += dt; casa();
        if (inj >= 0) { inj += dt; if (inj > 0.9 && fase === 'braco') { fase = 'sangue'; sim = criaSim(); ui.missao.set('seringa', 'Veja os anticorpos agindo'); ui.guia.fala(d.falas.sangue, 'fala'); } }
        if (fase === 'sangue' && sim) passoSim(dt);
        if (comp >= 0) { comp += dt; if (comp > 2.2 && comp < 9) { comp = 9; voltaAoLab(); } }
        if (fimT >= 0) { fimT += dt; if (fimT > 2.4 && fimT < 9) { fimT = 9; fim(); } }
      },
      draw(g) {
        const l = L(); if (fase === 'braco') drawBraco(g, l); else drawSangue(g, l);
        if (comp >= 0 && comp < 9) {
          const a = Math.min(1, comp * 3), y = Math.round(l.top + (l.H - l.top) * 0.4);
          g.globalAlpha = a; R(g, 0, y - 14, l.W, 30, '#5e0d12'); R(g, 0, y - 14, l.W, 2, '#e04a3f'); R(g, 0, y + 14, l.W, 2, '#e04a3f');
          Bio.escreve(g, ro.complicacao, l.W / 2, y - 8, '#ffffff', { alinha: 'c', esc: 2 });
          Bio.escreve(g, sim.faltam.map((id) => tox(id).nome).join(', ') + ' ' + ro.ficou, l.W / 2, y + 6, '#f6c443', { alinha: 'c' });
          g.globalAlpha = 1;
        }
        faixaEducativa(g, st, t); ui.missao.draw(g);
      },
      toque(tipo, x, y) {
        if (fase !== 'braco' || inj >= 0) return;
        const l = L();
        if (tipo === 'down' && Bio.dentro(x, y, [seringa[0] - 30, seringa[1] - 10, 80, 30])) { pega = true; off = [x - seringa[0], y - seringa[1]]; Bio.som('pega'); }
        else if (tipo === 'move' && pega) seringa = [x - off[0], y - off[1]];
        else if ((tipo === 'up' || tipo === 'cancel') && pega) {
          pega = false;
          const ponta = [seringa[0] - 26, seringa[1] + 5], meio = [seringa[0] + 10, seringa[1] + 5], tol = Math.max(26, l.rr);
          const perto = (p) => Math.hypot(p[0] - l.alvo[0], p[1] - l.alvo[1]) < tol;
          if (tipo === 'up' && (perto(ponta) || perto(meio))) { seringa = [l.alvo[0] + 26, l.alvo[1] - 5]; inj = 0; J.acerto(l.alvo[0], l.alvo[1] - 10); Bio.som('certo'); }
          else if (tipo === 'up') { Bio.flutua('No círculo verde!', l.alvo[0], l.alvo[1] - 22, '#e04a3f'); Bio.dica(l.alvo[0], l.alvo[1] + 12); ui.guia.fala(d.falas.aplicar, 'preocupada'); Bio.som('errado'); }
        }
      },
    };
    // o antebraço deitado (cotovelo à esquerda) e a MÃO de costas: palma, 4 dedos com unhas e nós, polegar em cima.
    // Tudo com o mesmo rasterizador do rig: primeiro o contorno (raio + 1), depois a cor com luz.
    function maoEBraco(g, l, t3) {
      const { W, cy, rr } = l, cap = RG().capsula, eli = RG().elipse, cor = (u, n) => RG().tom(t3, n);
      const pulso = [Math.round(W * 0.62), cy - 1];
      const pc = [pulso[0] + rr * 0.62, cy - 1], prx = rr * 0.72, pry = rr * 0.86; // a palma
      const kx = pc[0] + prx * 0.62;
      // os dedos: [dy do nó, comprimento, raio, quanto dobra para baixo]
      const dedos = [[-0.56, 0.78, 0.165, 0.10], [-0.19, 0.96, 0.18, 0.06], [0.18, 0.9, 0.175, 0.08], [0.53, 0.68, 0.155, 0.14]].map(([dy, c, r, d]) => {
        const A = [kx - rr * 0.05, pc[1] + dy * pry], M = [A[0] + c * rr * 0.55, A[1] + d * rr * 0.3 + dy * rr * 0.08], B = [A[0] + c * rr, A[1] + d * rr + dy * rr * 0.12];
        return { A, M, B, r: Math.max(2, r * rr) };
      });
      const pol = { A: [pc[0] - prx * 0.35, pc[1] - pry * 0.62], M: [pc[0] + prx * 0.15, pc[1] - pry * 1.02], B: [pc[0] + prx * 0.62, pc[1] - pry * 1.18], r: Math.max(2, rr * 0.2) };
      // o antebraço: coluna por coluna (afina até o pulso; a luz segue a linha do braço, sem serrilhado)
      const x0b = 0, x1b = pulso[0] + Math.round(rr * 0.3);
      const eixo = (x) => { const k = Bio.clamp((x - W * 0.3) / (pulso[0] - W * 0.3), 0, 1); return [cy + 3 - 4 * k, rr * (1 - 0.2 * k * k)]; };
      const antebraco = (contorno) => {
        for (let x = x0b; x <= x1b; x++) {
          const [yc, r] = eixo(x), a = Math.round(yc - r), b = Math.round(yc + r);
          if (contorno) { R(g, x, a - 1, 1, b - a + 3, K); continue; }
          const l1 = Math.round(yc - r * 0.5), d1 = Math.round(yc + r * 0.4);
          R(g, x, a, 1, l1 - a, t3[2]); R(g, x, l1, 1, d1 - l1, t3[1]); R(g, x, d1, 1, b - d1 + 1, t3[0]);
        }
      };
      const pecas = [['e', pc, prx, pry], ['c', pol.A, pol.M, pol.r * 1.15], ['c', pol.M, pol.B, pol.r]];
      dedos.forEach((d) => { pecas.push(['c', d.A, d.M, d.r]); pecas.push(['c', d.M, d.B, d.r * 0.92]); });
      // 1) o contorno de tudo  2) a cor (o polegar e o dedo de cima por último: ficam por cima da palma)
      antebraco(true);
      pecas.forEach((p) => (p[0] === 'c' ? cap(g, p[1], p[2], p[3] + 1, null, K) : eli(g, p[1], p[2] + 1, p[3] + 1, 1, null, K)));
      antebraco(false);
      pecas.forEach((p) => (p[0] === 'c' ? cap(g, p[1], p[2], p[3], cor) : eli(g, p[1], p[2], p[3], 1, (lx, ly, n) => RG().tom(t3, n))));
      // os vãos entre os dedos (uma linha escura curta perto do nó) e os nós (dobrinhas)
      for (let i = 0; i < 3; i++) { const a = dedos[i], b = dedos[i + 1], my = Math.round((a.A[1] + b.A[1]) / 2), mx = Math.round(Math.max(a.A[0], b.A[0]) + rr * 0.12); R(g, mx, my, Math.round(rr * 0.5), 1, t3[0]); }
      dedos.forEach((d) => { const nx = Math.round(d.M[0]), ny = Math.round(d.M[1]); R(g, nx, ny - 1, 1, 3, t3[0]); R(g, Math.round(d.A[0] + 1), Math.round(d.A[1] - 1), 2, 2, t3[2]); });
      // as unhas (claras, com a ponta branca)
      dedos.concat([pol]).forEach((d) => { const w = Math.max(2, Math.round(d.r * 1.1)), h = Math.max(2, Math.round(d.r * 1.1)), nx = Math.round(d.B[0] - w * 0.4), ny = Math.round(d.B[1] - h / 2); R(g, nx, ny, w, h, RG().mix(t3[1], '#ffffff', 0.45)); R(g, nx + w - 1, ny, 1, h, '#ffffff'); R(g, nx, ny + h - 1, w, 1, RG().mix(t3[0], t3[1], 0.5)); });
      // os tendões nas costas da mão e a dobra do pulso
      for (let i = 0; i < 3; i++) { const y = Math.round(pc[1] - pry * 0.35 + i * pry * 0.35); R(g, Math.round(pc[0] - prx * 0.3), y, Math.round(prx * 0.6), 1, t3[2]); }
      // a manga do avental (no começo do braço)
      const camisa = RG().tons(lookPac.shirt || '#9fd6f6');
      cap(g, [-30, cy + 4], [W * 0.1, cy + 3], rr * 1.12 + 1, null, K);
      cap(g, [-30, cy + 4], [W * 0.1, cy + 3], rr * 1.12, (u, n) => RG().tom(camisa, n));
      R(g, Math.round(W * 0.1 + rr * 0.6), Math.round(cy - rr * 0.6), 1, Math.round(rr * 1.2), camisa[0]);
    }
    function drawBraco(g, l) {
      casa(); // (a seringa fica na bandeja mesmo se a tela mudou de tamanho)
      const { W, H, top, cy, rr } = l, t3 = RG().tons(pele);
      Px.dither(g, 0, top, W, H - top, '#d8e0e7', '#cfd8e0');
      // o antebraço do paciente (cotovelo à esquerda, mão à direita) com a veia
      maoEBraco(g, l, t3);
      for (let x = Math.round(W * 0.1 + rr * 1.3); x < W * 0.6; x++) R(g, x, Math.round(cy + rr * 0.15 + Math.sin(x * 0.05) * 2), 1, 2, '#6f86c4');
      // o alvo (pulsa)
      const pul = 0.5 + 0.5 * Math.sin(t * 5); g.globalAlpha = 0.4 + pul * 0.5; Bio.anel(g, l.alvo[0], l.alvo[1], 7 + Math.round(pul * 3), '#3fae5a', 2); g.globalAlpha = 1;
      // a bandeja com a seringa
      R(g, l.casa[0] - 36, l.casa[1] - 8, 92, 26, K); R(g, l.casa[0] - 35, l.casa[1] - 7, 90, 24, '#9ca6b8'); Bio.escreve(g, d.rotulos.seringa, l.casa[0] + 10, l.casa[1] + 20, '#3b4250', { alinha: 'c' });
      const emp = inj >= 0 ? cl(inj / 0.7, 0, 1) : 0;
      seringaDraw(g, seringa[0], seringa[1], emp);
      if (inj >= 0) { g.globalAlpha = cl(inj / 0.7, 0, 1); for (let k = 0; k < 5; k++) AD.yMini(g, Math.round(l.alvo[0] - 10 - k * 9 * emp), Math.round(l.alvo[1] + 2 + Math.sin(t * 5 + k) * 2), 1, '#7fd4e8'); g.globalAlpha = 1; }
    }
    function passoSim(dt) {
      const l = L(), s = sim; s.t += dt;
      s.hem.forEach((h) => { h.x += 26 * h.s * dt; if (h.x > l.W + 6) h.x = -6; });
      s.ys.forEach((y) => {
        if (y.preso) return;
        if (!y.alvo || y.alvo.preso) y.alvo = s.toxs.find((x) => x.id === y.id && !x.preso && !x.foi) || null;
        const ax = y.alvo ? y.alvo.x : l.W + 40, ay = y.alvo ? y.alvo.y + 12 : y.y, dx = ax - y.x, dy = ay - y.y, dd = Math.hypot(dx, dy) || 1, v = 95;
        y.x += (dx / dd) * Math.min(dd, v * dt); y.y += (dy / dd) * Math.min(dd, v * dt) * 0.8;
        if (y.alvo && dd < 5) { y.preso = true; y.alvo.preso = true; y.alvo.y0 = y.alvo.y; Bio.som('certo'); Bio.estoura(y.alvo.x, y.alvo.y, ['#ffffff', tox(y.id).cor], 8, { forma: 'faisca', v: 40 }); Bio.flutua(D().rotulos.encaixe, y.alvo.x, y.alvo.y - 10, '#ffffff'); }
      });
      // a célula de defesa vai até o próximo par (toxina + anticorpo) e "come"
      const c = s.cel;
      if (!c.alvo) c.alvo = s.toxs.find((x) => x.preso && !x.foi) || null;
      if (c.alvo) {
        const dx = c.alvo.x - c.x, dy = c.alvo.y - c.y, dd = Math.hypot(dx, dy) || 1;
        if (dd > 3) { const pa = Math.min(dd, 110 * dt); c.x += (dx / dd) * pa; c.y += (dy / dd) * pa; }
        else { c.come += dt; c.alvo.comido = c.come / 0.55; if (c.come > 0.55) { c.alvo.foi = true; c.come = 0; Bio.estoura(c.x, c.y, ['#3fae5a', '#9fdc78'], 8, { forma: 'mais', cima: true, v: 40 }); Bio.flutua(tox(c.alvo.id).efeito + ' ✓', c.x, c.y - 16, '#9fdc78'); c.alvo = null; } }
      } else if (s.toxs.every((x) => x.foi)) { if (fimT < 0) sucesso(); }
      // os anticorpos acabaram e sobrou toxina solta: COMPLICAÇÃO
      if (comp < 0 && fimT < 0 && s.ys.every((y) => y.preso || y.x > l.W) && !c.alvo && s.t > 1.2) {
        const faltam = s.toxs.filter((x) => !x.preso && !x.foi).map((x) => x.id);
        if (faltam.length) complicacao(faltam);
      }
    }
    function sucesso() {
      fimT = 0; Bio.som('fase'); J.acerto(Bio.W / 2, J.topo() + 30, { base: 300 });
      if (J.ui.saude) J.ui.saude.v = Math.max(J.ui.saude.v, 0.85);
      const P = J.partida(); if (P) { P.chavePrimeira = st.semErroPeca; P.semComplicacao = st.complicacoes === 0; }
      for (let k = 0; k < 4; k++) Bio.estoura(Bio.W * (0.2 + k * 0.2), J.topo() + 40, ['#3fae5a', '#9fdc78', '#ffffff'], 10, { forma: 'mais', cima: true, v: 70 });
      ui.missao.set('coracao', D().rotulos.estavel); ui.guia.fala(d.falas.sucesso, 'comemora');
    }
    function drawSangue(g, l) {
      const { W, H, top } = l, [v0, v1] = l.vaso, s = sim;
      R(g, 0, top, W, H - top, '#f0b8b0');
      for (let i = 0; i < W; i += 9) R(g, i, top + ((i * 7) % 11), 3, 2, '#e8a098');
      // a parede do vaso e o sangue correndo
      R(g, 0, v0 - 6, W, 6, '#c8444e'); R(g, 0, v0 - 6, W, 1, K); R(g, 0, v1, W, 6, '#c8444e'); R(g, 0, v1 + 5, W, 1, K);
      R(g, 0, v0, W, v1 - v0, '#8e1f2c');
      for (let i = 0; i < 8; i++) R(g, Math.round(((t * 40 + i * 47) % (W + 30)) - 30), v0 + 4 + ((i * 13) % Math.max(1, v1 - v0 - 8)), 20, 1, '#a8323e');
      s.hem.forEach((h) => { const x = Math.round(h.x), y = Math.round(h.y); Bio.disco(g, x, y, 4, '#5e0d12'); Bio.disco(g, x, y, 3, '#d8433b'); R(g, x - 1, y - 1, 2, 2, '#b8323c'); });
      // as toxinas (cinza quando presas) e os anticorpos
      s.toxs.forEach((x) => {
        if (x.foi) return;
        const by = x.preso ? x.y : x.y + Math.round(Math.sin(t * 2 + x.ph) * 3), u = 1, k = x.comido > 0 ? 1 - Math.min(1, x.comido) : 1;
        if (k <= 0.05) return;
        g.globalAlpha = k; AD.toxina(g, x.x - 6, by - 3, 2, x.id, st.forma[x.id], { cinza: x.preso }); g.globalAlpha = 1;
        if (!x.preso && comp >= 0) { g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 10); Bio.anel(g, x.x + 6, by + 6, 16, '#f6c443', 2); g.globalAlpha = 1; }
      });
      s.ys.forEach((y) => { if (y.preso && y.alvo && y.alvo.foi) return; const k = y.preso && y.alvo && y.alvo.comido > 0 ? 1 - Math.min(1, y.alvo.comido) : 1; if (k <= 0.05) return; g.globalAlpha = k; AD.yMini(g, Math.round(y.preso ? y.alvo.x + 6 : y.x), Math.round(y.preso ? y.alvo.y + 16 : y.y), 2, '#7fd4e8'); g.globalAlpha = 1; });
      // a célula de defesa (lilás, com núcleo)
      const c = s.cel, cr = 11 + (c.come > 0 ? Math.round(Math.sin(c.come * 12) * 2) : 0);
      Bio.disco(g, Math.round(c.x), Math.round(c.y), cr + 1, K); Bio.disco(g, Math.round(c.x), Math.round(c.y), cr, '#c9a8e8'); Bio.disco(g, Math.round(c.x + 2), Math.round(c.y - 1), 5, '#7b4bc4'); R(g, Math.round(c.x - 6), Math.round(c.y - 6), 3, 2, '#efe0ff');
      if (s.t < 3 && W >= 220) Bio.escreve(g, D().rotulos.defesa, Math.round(c.x) + 14, Math.round(c.y) - 4, '#ffffff');
      // o painel dos efeitos (somem em ordem quando a toxina é comida) e o monitor
      const ef = efeitos(), larg = ef.map((x) => 16 + Bio.larg(tox(x.id).efeito, 1)), cabe = larg.reduce((a, b) => a + b, 0) + 6 <= W - 70;
      const ws = cabe ? larg : ef.map(() => 16), pw = ws.reduce((a, b) => a + b, 0) + 6, px = W - pw - 4, py = v1 + 9;
      R(g, px - 1, py - 1, pw + 2, 16, K); R(g, px, py, pw, 14, Bio.tc('painel'));
      let ex = px + 4;
      ef.forEach((x, k) => { const T = tox(x.id); g.globalAlpha = x.ok ? 0.45 : 1; AD.efeito(g, T.icone, ex, py + 2, 1); if (cabe) Bio.escreve(g, T.efeito, ex + 12, py + 3, x.ok ? '#9fdc78' : '#ffffff'); if (x.ok) R(g, ex, py + 7, ws[k] - 4, 1, '#9fdc78'); g.globalAlpha = 1; ex += ws[k]; });
      const mx = 4, mw = 56, mh = 22, my = Math.min(H - mh - 3, v1 + 9), estavel = fimT >= 0;
      R(g, mx - 1, my - 1, mw + 2, mh + 2, K); R(g, mx, my, mw, mh, '#0f2a1e');
      for (let i = 0; i < mw - 4; i++) {
        const f = ((t * (estavel ? 1.1 : 2.4)) - i * 0.04) % 1, f2 = f < 0 ? f + 1 : f;
        let yy = mh / 2; if (f2 > 0.1 && f2 < 0.14) yy = mh / 2 - 7; else if (f2 >= 0.14 && f2 < 0.18) yy = mh / 2 + 5; if (!estavel) yy += Math.sin(i * 1.7 + t * 9) * 1.5;
        R(g, mx + 2 + i, my + Math.round(yy), 1, 1, estavel ? '#3fae5a' : '#e04a3f');
      }
    }
    casa();
    return tela;
  };
})();
