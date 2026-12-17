/* Trivento Experience — O PADRÃO DOS MINIGAMES (DL.Padrao). Regras e exemplos: PADRAO_MINIGAMES.md (raiz do projeto).

   A Biomedicina é o modelo. As peças dela ficaram comuns e são as MESMAS para todo minigame novo:
     DL.Moldura       a janela (biomedicina/molde.js): canvas de pixel art em escala inteira, barra de cima
                      (título · pontos · Sair), pergunta "Sair agora?", botão de voltar da estação, troca de tela
                      com fade, botões, cartão, mãozinha de dica, partículas, sons, salvamento
     DL.Moldura.Jogo  a partida (biomedicina/jogo.js): pontos e combo, faixa da MISSÃO, a GUIA com balão,
                      a FAIXA DE STATUS, a dica automática e o RESULTADO (3 linhas = 3 estrelas, medalha)
   Este arquivo junta tudo em poucas chamadas (para os próximos minigames não serem cópia colada):
     Padrao.perfil(o)         o perfil do minigame (nome, chave do salvamento, níveis, ranks, guia)
     Padrao.abrir(game, tela, perfil)   abre a moldura com esse perfil
     Padrao.telaAbertura(o)   a ABERTURA: título grande + cartões de escolha (com estrelas) + botões de baixo
     Padrao.comoJogar(o, fim) as INSTRUÇÕES: cartões curtos (1 a 2 frases cada), um depois do outro
     Padrao.primeiraVez(perfil, chave)  true só na 1ª vez (para mostrar o "Como jogar" sozinho)
     Padrao.partida(o)        começa a partida e liga o HUD (missão com etapas, guia, faixa de status)
     Padrao.resultado(o)      termina: a tela de resultado padrão (e "o que você aprendeu", se houver)
   Nada aqui muda a Biomedicina: sem perfil, a moldura continua sendo a dela. */
(function () {
  'use strict';
  const DL = window.DL;
  const M = DL.Moldura || DL.Bio;
  if (!M) return;
  const P = (DL.Padrao = {});
  const C = M.COR;

  // as regras padrão (as mesmas da Biomedicina): pontos por acerto, combo, bônus, dica automática
  P.REGRAS = { acerto: 100, combo: [1, 2, 3], bonusRapido: 300, bonusSemErros: 300, ocioso: 8, pioraPorSegundo: 0 };
  P.RANKS = [{ nome: 'Iniciante', estrelas: 0 }, { nome: 'Bom', estrelas: 3 }, { nome: 'Craque', estrelas: 6 }, { nome: 'Mestre', estrelas: 9 }];

  /* ---------------------------------------------------------------- o perfil */
  // o: { nome, chave (localStorage), grupos: ['volei'], niveis: [{ id, nome, cor, mult }], ranks, regras,
  //      conquistas: [{ id, nome, icone }], verifica(ctx, ganha), guia: look, textoSair }
  P.perfil = function (o) {
    const regras = Object.assign({}, P.REGRAS, o.regras), salvo = M.criaSalvo(o.chave), niveis = o.niveis || [];
    // o nível guardado precisa ser um dos níveis deste minigame (começa no do meio)
    if (niveis.length && !niveis.some((n) => n.id === salvo.nivel())) salvo.escolheNivel((niveis[1] || niveis[0]).id);
    return {
      nome: o.nome, textoSair: o.textoSair || 'O progresso desta partida se perde.',
      salvo, grupos: o.grupos || [o.chave], guia: o.guia || null, verifica: o.verifica || null,
      dados: { REGRAS: regras, NIVEIS: niveis, RANKS: o.ranks || P.RANKS, CONQUISTAS: o.conquistas || [], album: [], item: () => null },
    };
  };
  P.abrir = function (game, tela, perfil, aoSair, o) {
    M.abrir(game, tela, { nome: perfil.nome, perfil, textoSair: perfil.textoSair, aoSair, tema: o && o.tema, cheia: !!(o && o.cheia) });
  };
  P.primeiraVez = function (perfil, chave) {
    const s = perfil.salvo.le(); s.vistos = s.vistos || {};
    if (s.vistos[chave]) return false;
    s.vistos[chave] = 1; perfil.salvo.grava(); return true;
  };

  /* ---------------------------------------------------------------- A ABERTURA */
  // o: { tituloBarra, titulo, subtitulo, fundo(g, t), opcoes: [{ id, nome, frase, icone, cor, desenho(g, x, y, w, h, t),
  //      estrelas: () => 0..3, bloqueada }], escolher(op), botoes: [Botao] (embaixo), entrar() }
  P.telaAbertura = function (o) {
    let aparece = 0;
    const lista = o.opcoes || [];
    function rect(i) {
      const W = M.W, H = M.H, n = lista.length, emPe = M.emPe();
      if (emPe) { const w = Math.min(W - 24, 220), h = Math.min(62, Math.floor((H - 70 - 34) / n) - 6); return [Math.round((W - w) / 2), 70 + i * (h + 6), w, h]; } // (tablet em pé, baixo: os cartões não ficam espremidos)
      const w = Math.min(104, Math.floor((W - 24 - (n - 1) * 8) / n)), h = Math.min(112, H - 104);
      const x0 = Math.round((W - (n * w + (n - 1) * 8)) / 2);
      return [x0 + i * (w + 8), 66, w, h];
    }
    const cartoes = lista.map((op, i) => {
      const b = new M.Botao({ rotulo: '', r: () => rect(i), acao: () => {
        if (op.bloqueada) { const r = rect(i); M.flutua(op.bloqueada === true ? 'Em breve!' : op.bloqueada, r[0] + r[2] / 2, r[1] + 10, C.amarelo); M.som('errado'); return; }
        o.escolher(op, i);
      } });
      b.draw = function (g, t) { cartao(g, op, i, this, t); };
      return b;
    });
    function cartao(g, op, i, b, t) {
      const [x, y, w, h] = b.rect(), d = b.apertado ? 1 : 0, emPe = M.emPe(), Px = M.Px, A = M.Arte;
      const k = M.saidaVolta(M.clamp(aparece * 3 - i * 0.3, 0, 1));
      if (k < 0.05) return;
      const yy = y + d + Math.round((1 - k) * 20), hh = h - d;
      M.caixa(g, x, yy, w, hh, op.bloqueada ? '#b7aebf' : C.cremeC, { sombra: !b.apertado });
      // a ilustração (em cima; em pé: à esquerda)
      const [ix, iy, iw, ih] = emPe ? [x + 3, yy + 3, 58, hh - 6] : [x + 3, yy + 3, w - 6, Math.round(hh * 0.5)];
      M.R(g, ix - 1, iy - 1, iw + 2, ih + 2, Px.K);
      g.save(); g.beginPath(); g.rect(ix, iy, iw, ih); g.clip();
      if (op.desenho) op.desenho(g, ix, iy, iw, ih, t + i);
      else { M.R(g, ix, iy, iw, ih, op.cor || '#3fae5a'); if (op.icone && A.temIcone(op.icone)) { const e = ih >= 40 ? 3 : 2; A.icone(g, op.icone, Math.round(ix + iw / 2 - 6 * e), Math.round(iy + ih / 2 - 6 * e), e); } }
      g.restore();
      if (b.apertado) { g.globalAlpha = 0.15; M.R(g, ix, iy, iw, ih, '#ffffff'); g.globalAlpha = 1; }
      // o nome e a frase
      const tx = emPe ? ix + iw + 7 : x + w / 2, ty = emPe ? yy + 6 : iy + ih + 4, tw = emPe ? x + w - tx - 4 : w - 8;
      M.escreve(g, op.nome, tx, ty, C.tinta, { esc: M.larg(op.nome, 2) <= tw ? 2 : 1, alinha: emPe ? 'e' : 'c' });
      const cabem = Math.min(2, Math.floor((yy + hh - 18 - (ty + 16)) / 9));
      // (a frase só aparece inteira: se não couber, o cartão fica só com o nome, sem frase cortada no meio)
      const lf = op.frase && cabem > 0 ? M.quebra(op.frase, tw, 1) : [];
      if (lf.length && lf.length <= cabem) lf.forEach((l, n) => M.escreve(g, l, emPe ? tx : x + w / 2, ty + 16 + n * 9, C.cinzaE, { alinha: emPe ? 'e' : 'c' }));
      // as 3 estrelas (o melhor resultado) ou o cadeado
      const sy = yy + hh - 16;
      if (!op.bloqueada) {
        const est = op.estrelas ? op.estrelas() : 0, sx0 = emPe ? tx : Math.round(x + w / 2 - 19);
        for (let s = 0; s < 3; s++) { A.icone(g, 'estrela', sx0 + s * 13, sy); if (s >= est) { g.globalAlpha = 0.65; M.R(g, sx0 + s * 13 + 1, sy + 1, 10, 10, '#3b3344'); g.globalAlpha = 1; } }
      } else {
        M.R(g, x + 2, sy - 1, w - 4, 13, 'rgba(27,20,34,0.75)');
        const s = 'Em breve'; M.escreve(g, s, x + w / 2 + 6, sy + 2, C.amarelo, { alinha: 'c' });
        A.icone(g, 'cadeado', Math.round(x + w / 2 - M.larg(s, 1) / 2 - 10), sy - 1);
      }
    }
    return {
      titulo: o.tituloBarra || o.titulo, tituloCurto: o.tituloCurto,
      entrar() { aparece = 0; if (M.Jogo) M.Jogo.desligaUI(); if (o.entrar) o.entrar(); },
      update(dt) { aparece += dt; },
      draw(g, t) {
        if (o.fundo) o.fundo(g, t); else M.Px.dither(g, 0, 0, M.W, M.H, M.tc('fundo'), M.tc('fundo2'));
        const W = M.W;
        M.escreve(g, o.titulo, W / 2, 28, C.branco, { esc: M.larg(o.titulo, 3) <= W - 16 ? 3 : 2, alinha: 'c', contorno: C.contorno });
        // (o subtítulo quebra em 2 linhas se não couber; nunca sai cortado)
        if (o.subtitulo) M.quebra(o.subtitulo, W - 10, 1).slice(0, 2).forEach((ln, i, a) => M.escreve(g, ln, W / 2, (M.emPe() ? 58 : 56) - (a.length - 1) * 5 + i * 9, C.amarelo, { alinha: 'c', sombra: C.contorno }));
      },
      botoes: cartoes.concat(o.botoes || []),
      _teste: { rect },
    };
  };
  // os botões de baixo da abertura, no lugar padrão (centro, 28 px do fim): P.botoesBaixo([{ rotulo, icone, cor, acao }])
  P.botoesBaixo = function (defs) {
    return defs.map((d, i) => new M.Botao(Object.assign({ cor: C.amarelo }, d, { r: () => {
      const n = defs.length, w = Math.min(96, Math.floor((M.W - 16 - (n - 1) * 6) / n)), x0 = Math.round((M.W - (n * w + (n - 1) * 6)) / 2);
      return [x0 + i * (w + 6), M.H - 28, w, 20];
    } })));
  };

  /* ---------------------------------------------------------------- AS INSTRUÇÕES ("Como jogar") */
  // o: [{ titulo, texto, desenho(g, cx, cy, t) }] (até 2 frases cada; o último botão diz "Jogar!")
  P.comoJogar = function (cartoes, fim) {
    const lista = [].concat(cartoes).filter(Boolean);
    let i = 0;
    const prox = () => {
      if (i >= lista.length) { if (fim) fim(); return; }
      const c = lista[i++];
      M.cartao({ titulo: c.titulo || 'COMO JOGAR', texto: c.texto, desenho: c.desenho, cor: c.cor || C.azul, botao: i >= lista.length ? (c.botao || 'Jogar!') : 'Próximo' }, prox);
    };
    prox();
  };

  /* ---------------------------------------------------------------- A PARTIDA */
  // o: { grupo, id, tempoAlvo, etapas: [{ icone }], icone, texto, faixa ({ ... } ou função), guia: { look } }
  P.partida = function (o) {
    const J = M.Jogo;
    J.comecar({ grupo: o.grupo, id: o.id, tempoAlvo: o.tempoAlvo });
    const ui = J.ligaUI({ missao: { etapas: o.etapas || [], icone: o.icone || 'play', texto: o.texto || '' }, guia: o.guia });
    if (o.faixa) ui.faixa = o.faixa;
    return ui;
  };
  // o: { titulo, grupo, id, tempoAlvo, linhas?, estrelas?, aprendeu?, deNovo(), voltar(), voltarRotulo }
  P.resultado = function (o) { return M.Jogo.fim(Object.assign({ itens: [] }, o)); };
})();
