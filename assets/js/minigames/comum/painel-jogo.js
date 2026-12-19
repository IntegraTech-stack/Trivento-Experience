/* Trivento Experience — o PAINEL DE JOGO (DL.PainelJogo): as peças da tela de jogo que a clínica (veterinaria/mesa.js: o
   cachorro e o cavalo) e a lavoura (agronomia/campo.js) dividem. Saíram de mesa.js sem mudar um pixel.

     PJ.Pausa({ Som, extras, pode, muda })   os botões de som e pausa da barra e o menu da pausa (Continuar, Som, ...extras)
     PJ.topo(g, l, texto[])                  a barra de cima com o nome da etapa (o primeiro texto que couber)
     PJ.instrucao(g, r, texto, pe)           a linha da instrução
     PJ.ferramentas(g, r, icones, atual, on) a barra das ferramentas: a da vez em destaque, as usadas em verde
     PJ.curiosidade(g, cena, texto, acaba, cfg)  o "Você sabia?" que sobe no respiro entre as etapas
     PJ.maoFantasma(g, pontos, t)            a mãozinha que mostra o gesto na primeira vez (pontos: [x, y] na tela)
     PJ.balao(g, x, y, e, reacao, panico)    "?", "!" e "!!" do sistema de reação
     PJ.ajuste(k, r, o) / PJ.painelAjuste    a calibragem da reação (tecla G, só no endereço local)
   Tudo desenha em coordenadas da moldura (DL.Bio). Não guarda estado do jogo: quem usa passa o que precisa. */
(function () {
  'use strict';
  const DL = window.DL, Bio = DL.Bio;
  const R = Bio.R, COR = Bio.COR, clamp = Bio.clamp, Botao = Bio.Botao, larg = Bio.larg;
  const escreve = (g, s, x, y, cor, o) => DL.MG.escreve(g, s, x, y, cor, o);
  const PJ = (DL.PainelJogo = {});

  /* ================================================================ os botões da barra e o menu da pausa */
  PJ.quadradinho = (o) => {
    const b = new Botao(Object.assign({ rotulo: '', cor: COR.creme }, o));
    b.draw = function (g) { const [x, y, w, h] = this.rect(), d = this.apertado ? 1 : 0; Bio.caixa(g, x, y + d, w, h - d, this.cor, { sombra: false }); Bio.Arte.icone(g, this.icone, x + Math.round(w / 2) - 5, y + d + 2); };
    return b;
  };
  // o: { Som, extras: [{ rotulo, acao }], pode: () => pode pausar agora, muda: (v) => avisa quem usa }
  PJ.Pausa = function (o) {
    const Som = o.Som, n = 2 + o.extras.length;
    const largMenu = () => Math.min(170, Bio.W - 24), menuY = () => Math.round(Bio.H / 2 - 58);
    const P = { pausado: false };
    const bPausa = PJ.quadradinho({ icone: 'vt_pausa', r: () => [Bio.W - 78, 3, 23, 15], acao: () => P.pausa(true) });
    const bSom = PJ.quadradinho({ icone: Som.mudo() ? 'vt_mudo' : 'vt_som', r: () => [Bio.W - 104, 3, 23, 15], acao: () => P.som() });
    const item = (i, x) => new Botao(Object.assign({ visivel: false, cor: COR.creme, r: () => [Math.round((Bio.W - largMenu()) / 2) + 8, menuY() + 19 + i * 24, largMenu() - 16, 20] }, x));
    const mSom = item(1, { rotulo: 'Som', acao: () => P.som() });
    const menu = [item(0, { rotulo: 'Continuar', icone: 'play', cor: COR.amarelo, principal: true, acao: () => P.pausa(false) }), mSom].concat(o.extras.map((x, i) => item(2 + i, x)));
    P.botoes = [bPausa, bSom].concat(menu);
    P.som = function (mantem) {
      const m = mantem === true ? Som.mudo() : Som.alterna();
      bSom.icone = m ? 'vt_mudo' : 'vt_som'; mSom.rotulo = m ? 'Som: desligado' : 'Som: ligado';
    };
    P.pausa = function (v) {
      if (P.pausado === v || (v && o.pode && !o.pode())) return;
      P.pausado = v; Som.toca(v ? 'pausa' : 'volta'); P.som(true);
      menu.forEach((b) => { b.visivel = v; }); bPausa.visivel = bSom.visivel = !v;
      if (o.muda) o.muda(v);
    };
    P.draw = function (g) {
      const w = largMenu(), y = menuY();
      g.globalAlpha = 0.6; R(g, 0, 0, Bio.W, Bio.H, '#07040c'); g.globalAlpha = 1;
      Bio.caixa(g, Math.round((Bio.W - w) / 2), y, w, 24 * n + 24, '#2c4258');
      escreve(g, 'PAUSA', Bio.W / 2, y + 8, COR.amarelo, { alinha: 'c', sombra: COR.contorno });
    };
    return P;
  };

  /* ================================================================ os painéis */
  PJ.topo = function (g, l, textos) {
    R(g, 0, 0, l.W, l.bar - 1, '#162536'); R(g, 0, l.bar - 1, l.W, 1, COR.amarelo);
    escreve(g, textos.find((s) => larg(s, 1) <= l.W - 112) || textos[textos.length - 1], 5, 6, COR.amarelo, { sombra: COR.contorno });
  };
  PJ.instrucao = function (g, r, texto, pe) {
    const [x, y, w, h] = r, L = Bio.quebra(texto, w - 10, 1).slice(0, 2);
    R(g, x, y, w, h, COR.creme); R(g, x, y + h - 1, w, 1, COR.contorno);
    L.forEach((s, i) => escreve(g, s, x + w / 2, y + (pe ? (L.length > 1 ? 4 : 9) : 4) + i * 10, COR.tinta, { alinha: 'c' }));
  };
  // icones: um por etapa; atual: a etapa da vez; on: a da vez já pode ser usada
  PJ.ferramentas = function (g, r, icones, atual, on0) {
    const N = icones.length, [x, y, w, h] = r, gr = h >= 32, cab = gr ? 30 : 20, vis = Math.min(N, Math.floor((w - 8) / cab)), i0 = clamp(atual - Math.floor(vis / 2), 0, N - vis), x0 = x + Math.round((w - vis * cab) / 2), e = gr ? 2 : 1;
    R(g, x, y, w, h, '#1b2c3f'); R(g, x, y, w, 1, '#3d5a78');
    for (let k = 0; k < vis; k++) {
      const i = i0 + k, on = i === atual && on0, foi = i < atual, up = on ? 1 : 0, bx = x0 + k * cab + 1, by = y + 3 - up, bw = cab - 2, bh = h - 5 + up;
      Bio.caixa(g, bx, by, bw, bh, on ? COR.amarelo : foi ? '#7fae8a' : '#54697f', { sombra: false });
      if (!on) g.globalAlpha = foi ? 0.75 : 0.42;
      Bio.Arte.icone(g, icones[i], bx + Math.round(bw / 2) - 6 * e, by + Math.round(bh / 2) - 6 * e, e);
      g.globalAlpha = 1;
    }
  };
  // acaba: quanto falta do respiro (s); cfg: { PAUSA_ETAPA, PULA }
  PJ.curiosidade = function (g, cena, texto, acaba, cfg) {
    const [cx, cy, cw, ch] = cena, f = cfg.PAUSA_ETAPA - acaba, k = Bio.saidaVolta(clamp((f - 0.45) / 0.25, 0, 1)); if (k <= 0) return;
    const w = Math.min(cw - 10, 330), L = Bio.quebra(texto, w - 14, 1), h = 19 + L.length * 10, x = cx + Math.round((cw - w) / 2), y = cy + ch - Math.round((h + 4) * k);
    g.save(); g.beginPath(); g.rect(cx, cy, cw, ch); g.clip();
    Bio.caixa(g, x, y, w, h, COR.creme); escreve(g, 'Você sabia?', x + 7, y + 5, COR.azulE); L.forEach((s, i) => escreve(g, s, x + 7, y + 16 + i * 10, COR.tinta));
    if (f > cfg.PULA) R(g, x + 3, y + h - 3, Math.round(((w - 6) * acaba) / (cfg.PAUSA_ETAPA - cfg.PULA)), 1, COR.laranja);
    g.restore();
  };
  // ponto(k): onde a mão está no trecho k (0..1) do gesto, em px da tela
  PJ.maoFantasma = function (g, ponto, dicaT) {
    if (dicaT <= 0.6) return;
    const f = (dicaT - 0.6) % 2.6, k = clamp((f - 0.4) / 1.6, 0, 1), [x, y] = ponto(k);
    g.globalAlpha = f < 0.2 ? f * 5 : f > 2.3 ? Math.max(0, (2.6 - f) / 0.3) : 1; Bio.Arte.mao(g, x, y); g.globalAlpha = 1;
  };
  PJ.balao = function (g, x, y, e, r, panico) {
    const n = r.nivel; if (!n || (n === 3 && r.t > panico.patinha) || (n < 3 && r.t > 1.1) || r.t < panico.estoura) return;
    const k = r.t < 0.2 ? 1 : 0;
    escreve(g, ['', '?', '!', '!!'][n], Math.round(x), Math.round(y - k * 3), ['', COR.branco, COR.amarelo, '#ff6b5e'][n], { esc: n === 3 ? e + k : e, alinha: 'c', contorno: COR.contorno });
  };

  /* ================================================================ a calibragem (tecla G, só no endereço local) */
  // o: { mostra (objeto com .ajuste), pula: () => pula a etapa (ou null), pode: () => pode disparar um nível }
  PJ.ajuste = function (k, r, o) {
    if (k === 'g' || k === 'G') o.mostra.ajuste = !o.mostra.ajuste;
    else if (k === '+' || k === '=') r.sensivel = Math.min(3, Math.round((r.sensivel + 0.1) * 10) / 10);
    else if (k === '-') r.sensivel = Math.max(0.2, Math.round((r.sensivel - 0.1) * 10) / 10);
    else if ((k === 'n' || k === 'N') && o.pula && o.pula()) { /* (pulou a etapa) */ }
    else if ('123'.includes(k) && o.pode() && r.nivel < 3) { r.descanso = 0; r.tensao = [0, 25, 60, 100][k]; r.calma = 0; r.entra(+k); }
    else return false;
    return true;
  };
  PJ.painelAjuste = function (g, y0, r, c, v, rotulo) {
    const x = 4, y = y0 + 4, w = 176;
    g.globalAlpha = 0.85; R(g, x, y, w, 52, '#0f1a26'); g.globalAlpha = 1;
    escreve(g, 'nível ' + r.nivel + ' · tensão ' + Math.round(r.tensao), x + 4, y + 5, COR.branco);
    R(g, x + 4, y + 16, w - 8, 7, '#2b2f3e'); R(g, x + 4, y + 16, Math.round((w - 8) * r.tensao / 100), 7, ['#55b552', '#f6c443', '#d6812a', '#e04a3f'][r.nivel]);
    for (const s of [1, 2, 3]) R(g, x + 4 + Math.round((w - 8) * c.SOBE[s] / 100), y + 15, 1, 9, COR.branco);
    escreve(g, (rotulo || 'mão') + ' ' + Math.round(v) + ' · N pula a etapa', x + 4, y + 29, '#86cbe0');
    escreve(g, 'sensível ' + r.sensivel.toFixed(1) + ' · teclas + e -', x + 4, y + 41, COR.amarelo);
  };
})();
