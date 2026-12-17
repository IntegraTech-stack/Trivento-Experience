/* Trivento Experience — EDUCAÇÃO FÍSICA · Xadrez · O TUTORIAL (interativo, no tabuleiro do minigame).

   Para quem nunca jogou: 14 passos curtos, um de cada vez, e o jogador FAZ (toca na peça, depois na casa).
     1 o objetivo · 2 o peão (e como tocar/clicar) · 3–7 torre, bispo, cavalo, dama, rei · 8 capturar ·
     9 xeque · 10 xeque-mate · 11 roque · 12 promoção · 13 en passant · 14 "Agora é com você" (mate em 1)
   As regras são as do jogo (DL.XadrezLogica): cada passo é uma posição (FEN) e só aceita lances legais.
   A promoção do minigame é sempre dama; o passo 12 avisa que no xadrez de verdade se pode escolher.
   Errou? Uma frase gentil explica e o jogador tenta de novo (nada é tirado). "Pular" fica sempre à vista.
   Abre sozinho na 1ª vez (xadrez.js) e depois pelo botão "Como jogar"; ver até o fim ou pular fica guardado no
   salvamento do xadrez (vistos.tutorial).
   DL.XadrezTutorial.PASSOS  os passos (dados puros: testados em tests/xadrez-tutorial.test.cjs)
   DL.XadrezTutorial.tela(o) a tela da moldura. o: { perfil, fim(pulou) } */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  const L = DL.XadrezLogica;
  const M = () => DL.Moldura, Ef = () => DL.EfArte;

  const INICIO = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const NOME = { k: 'o rei', q: 'a dama', r: 'a torre', b: 'o bispo', n: 'o cavalo', p: 'o peão' };
  // como cada peça anda (a frase do erro: tocou numa casa aonde ela não vai)
  const ANDA = {
    p: 'O peão só anda para a frente.', r: 'A torre só anda em linha reta.', b: 'O bispo só anda na diagonal.',
    n: 'O cavalo anda em L: duas casas e uma para o lado.', q: 'A dama anda reto ou na diagonal.', k: 'O rei anda só uma casa.',
  };

  /* ---------------------------------------------------------------- os passos
     { id, titulo, fen, texto | { toque, pc }, ler (só ler: botão Continuar), peca (a casa da peça que deve andar),
       alvo (a casa da seta), exato (só a seta vale), mate (vale qualquer xeque-mate), rafa (o Rafa responde),
       quase (lance legal, mas não o pedido), depois (a frase do acerto), semSeta (o desafio: a seta só como dica),
       marca (casas para piscar, só leitura), ultimo ([de, para]: o último lance do Rafa, em amarelo) } */
  const PASSOS = [
    { id: 'objetivo', titulo: 'O OBJETIVO', fen: INICIO, ler: true, marca: ['e1', 'e8'],
      texto: 'Vença o Rafa com um xeque-mate: o rei dele fica atacado e sem fuga. Você joga com as peças claras.' },
    { id: 'peao', titulo: 'O PEÃO', fen: INICIO, peca: 'e2', alvo: 'e4',
      texto: { toque: 'Toque no peão da seta e depois numa casa marcada. O peão anda para a frente. Na primeira vez, até 2 casas.',
        pc: 'Clique no peão da seta e depois numa casa marcada. O peão anda para a frente. Na primeira vez, até 2 casas.' },
      depois: 'Isso! É sempre assim: primeiro a peça, depois a casa.' },
    { id: 'torre', titulo: 'A TORRE', fen: '4k3/8/8/8/3R4/8/8/4K3 w - - 0 1', peca: 'd4', alvo: 'a4',
      texto: 'A torre anda em linha reta: para a frente, para trás ou para os lados, quantas casas quiser.',
      depois: 'Muito bem! Em linha reta, quantas casas quiser.' },
    { id: 'bispo', titulo: 'O BISPO', fen: '4k3/7p/8/8/3B4/8/P7/4K3 w - - 0 1', peca: 'd4', alvo: 'g7',
      texto: 'O bispo anda na diagonal, quantas casas quiser.',
      depois: 'Isso! O bispo fica sempre na mesma cor de casa.' },
    { id: 'cavalo', titulo: 'O CAVALO', fen: '4k3/8/8/3P4/2PNP3/3P4/8/4K3 w - - 0 1', peca: 'd4', alvo: 'e6',
      texto: 'O cavalo anda em L: duas casas para um lado e uma para o outro. Ele pula por cima das peças!',
      depois: 'Boa! Só o cavalo consegue pular as peças.' },
    { id: 'dama', titulo: 'A DAMA', fen: '4k3/8/8/8/3Q4/8/8/4K3 w - - 0 1', peca: 'd4', alvo: 'a7',
      texto: 'A dama anda reto ou na diagonal, quantas casas quiser. É a peça mais forte!',
      depois: 'Isso! Ela junta a torre e o bispo.' },
    { id: 'rei', titulo: 'O REI', fen: '4k3/7p/8/8/3K4/8/P7/8 w - - 0 1', peca: 'd4', alvo: 'e5',
      texto: 'O rei anda só uma casa, para qualquer lado. Ele é a peça mais importante.',
      depois: 'Muito bem! Proteja sempre o seu rei.' },
    { id: 'captura', titulo: 'CAPTURAR', fen: '4k3/8/8/4p3/8/3N4/8/4K3 w - - 0 1', peca: 'd3', alvo: 'e5', exato: true,
      texto: 'Para capturar, leve a sua peça até a casa de uma peça do Rafa. Pegue o peão com o cavalo!',
      quase: 'Ali não tem peça do Rafa. Leve o cavalo até o peão, na seta.',
      depois: 'Pegou! A peça capturada sai do tabuleiro.' },
    { id: 'xeque', titulo: 'XEQUE', fen: '4k3/8/8/8/8/8/8/R3K3 w - - 0 1', peca: 'a1', alvo: 'a8', exato: true, rafa: true,
      texto: 'Xeque é quando o rei fica atacado. Leve a torre até a seta e ataque o rei do Rafa.',
      quase: 'Dali a torre não ataca o rei. Leve-a até a seta.',
      depois: 'Xeque! O rei do Rafa teve que fugir: quem leva xeque precisa salvar o rei.' },
    { id: 'mate', titulo: 'XEQUE-MATE', fen: '7k/8/6K1/8/8/8/8/Q7 w - - 0 1', peca: 'a1', alvo: 'a8', mate: true,
      texto: 'Xeque-mate é o xeque sem saída: o rei não tem para onde fugir. Leve a dama até a seta!',
      quase: 'Ainda não é mate: o rei teria por onde fugir. Tente a seta.',
      depois: 'XEQUE-MATE! É assim que se vence a partida.' },
    { id: 'roque', titulo: 'O ROQUE', fen: '4k3/8/8/8/8/8/8/4K2R w K - 0 1', peca: 'e1', alvo: 'g1', exato: true,
      texto: 'Roque: o rei anda 2 casas até a seta e a torre pula para o lado dele. Só vale se os dois ainda não se mexeram.',
      quase: 'Para o roque, leve o rei 2 casas, até a seta.',
      depois: 'Roque feito! O rei fica mais protegido no canto.' },
    { id: 'promocao', titulo: 'A PROMOÇÃO', fen: '4k3/P7/8/8/8/8/8/4K3 w - - 0 1', peca: 'a7', alvo: 'a8', exato: true,
      texto: 'O peão que chega à última fileira vira outra peça. Leve o peão até o fim!',
      depois: 'Virou dama! Aqui ele vira dama sozinho. No xadrez de verdade, você pode escolher a peça.' },
    { id: 'passant', titulo: 'EN PASSANT', fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', peca: 'e5', alvo: 'd6', exato: true, ultimo: ['d7', 'd5'],
      texto: 'O peão do Rafa andou 2 casas e parou ao lado do seu. Capture de passagem: vá até a seta, atrás dele.',
      quase: 'Capture de passagem: leve o peão até a seta, atrás do peão do Rafa.',
      depois: 'Pegou de passagem! Esse lance só vale logo depois que o peão anda 2 casas.' },
    { id: 'desafio', titulo: 'AGORA É COM VOCÊ', fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 2 4', peca: 'h5', alvo: 'f7', mate: true, semSeta: true,
      texto: 'Dê xeque-mate em 1 lance! Procure um ataque ao rei de onde ele não consiga escapar.',
      dicas: ['Ainda não é mate. Dica: use a dama.', 'Quase! Leve a dama até a seta: o bispo protege essa casa.'],
      depois: 'XEQUE-MATE! Você está pronto para desafiar o Rafa.' },
  ];

  /* ---------------------------------------------------------------- a tela */
  function tela(o) {
    o = o || {};
    const C = M().COR, R = (...a) => M().R(...a), peca = (...a) => DL.Xadrez.arte.peca(...a);
    let n = 0, estado = null, fase = 'joga', sel = null, alvos = [], anim = null, t = 0, espera = -1;
    let msg = null, msgOk = false, msgT = 0, erros = 0, ultimo = null, xequeRei = -1, acabou = false, mostraPeca = false;
    const parts = [];
    const entrada = window.matchMedia && window.matchMedia('(pointer: coarse)').matches ? 'toque' : 'pc';
    const passo = () => PASSOS[n];
    const sq = (c) => L.squareIndex(c);

    function carrega(i) {
      n = i; const p = passo();
      estado = L.deFEN(p.fen); sel = null; alvos = []; anim = null; espera = -1; erros = 0; mostraPeca = false; xequeRei = -1;
      msg = null; msgT = 0; ultimo = p.ultimo ? { from: sq(p.ultimo[0]), to: sq(p.ultimo[1]) } : null;
      fase = p.ler ? 'ler' : 'joga';
      M().semDica();
      if (p.id === 'peao') { const l = lay(); const [x, y] = centro(l, sq(p.peca)); M().dica(x, y); }
      M().som('cartao');
    }
    const avisa = (txt, ok) => { msg = txt; msgOk = !!ok; msgT = ok ? 0 : 4; };

    /* ---- o desenho: tabuleiro e painel (deitado: lado a lado; em pé: um embaixo do outro) */
    function lay() {
      const W = M().W, H = M().H, top = M().ALT_BARRA + 4, emPe = M().emPe();
      let q;
      // (as casas o maior possível: no celular, 44 px de dedo)
      if (emPe) q = Math.max(12, Math.floor(Math.min(W - 4, H - top - 104) / 8));
      else q = Math.max(12, Math.floor(Math.min(H - top - 3, W * 0.56) / 8));
      const lado = q * 8, bx = emPe ? Math.round((W - lado) / 2) : 8, by = top + (emPe ? 5 : Math.max(1, Math.round((H - top - lado) / 2)));
      const pain = emPe ? [5, by + lado + 8, W - 10, Math.min(150, H - (by + lado + 8) - 5)] : [bx + lado + 10, top + 3, W - (bx + lado + 10) - 5, H - top - 8];
      return { W, H, top, q, lado, bx, by, emPe, pain, esc: Math.max(1, Math.floor(q / 12)) };
    }
    const centro = (l, casa) => [l.bx + (casa % 8) * l.q + l.q / 2, l.by + Math.floor(casa / 8) * l.q + l.q / 2];

    // os botões do painel: Pular (sempre) e Continuar (no passo de ler e depois do acerto)
    function botoesRect(l) {
      const [px, py, pw, ph] = l.pain, h = 18, y = py + ph - h - 5;
      const wc = Math.min(Math.round((pw - 18) * 0.6), M().larg(rotuloCont(), 1) + 32), wp = Math.min(pw - 18 - wc, M().larg('Pular', 1) + 34);
      return { pular: [px + 6, y, wp, h], cont: [px + pw - 6 - wc, y, wc, h] };
    }
    const rotuloCont = () => (n === PASSOS.length - 1 ? (o.jogarDepois ? 'Jogar!' : 'Concluir') : 'Continuar');
    const bPular = new (M().Botao)({ rotulo: 'Pular', cor: C.creme, r: () => botoesRect(lay()).pular, acao: () => pular() });
    const bCont = new (M().Botao)({ rotulo: 'Continuar', icone: 'play', principal: true, pulsa: true, r: () => botoesRect(lay()).cont, acao: () => continuar() });
    function continuar() {
      if (fase !== 'ler' && fase !== 'feito') return;
      if (n < PASSOS.length - 1) { carrega(n + 1); return; }
      termina(false);
    }
    function pular() { if (acabou) return; termina(true); }
    function termina(pulou) {
      if (acabou) return;
      acabou = true;
      if (o.perfil) DL.Padrao.primeiraVez(o.perfil, 'tutorial');
      if (!pulou) M().banner('TUTORIAL COMPLETO!', '#0b5a3c', 1.4);
      if (o.fim) o.fim(pulou);
    }

    /* ---- os lances */
    function lanceDe(de, para) {
      const ms = L.legalMovimentos(estado).filter((m) => m.from === de && m.to === para);
      return ms.find((m) => !m.promotion || m.promotion === 'q') || null; // (a promoção do jogo: sempre dama)
    }
    function joga(m, porMim) {
      const antes = estado.board.slice(), ch = antes[m.from], movs = [{ ch, de: m.from, para: m.to }];
      estado = L.jogar(estado, m);
      if (ch.toLowerCase() === 'k' && Math.abs(m.to - m.from) === 2) { const d = m.to > m.from ? 1 : -1, r0 = d > 0 ? m.from + 3 : m.from - 4; movs.push({ ch: antes[r0], de: r0, para: m.from + d }); }
      const caps = [];
      for (let i = 0; i < 64; i++) { const a = antes[i]; if (a !== '.' && !movs.some((v) => v.de === i) && estado.board[i] !== a && (porMim ? a === a.toLowerCase() : a === a.toUpperCase())) caps.push({ ch: a, casa: i }); }
      const dist = Math.hypot((m.to % 8) - (m.from % 8), Math.floor(m.to / 8) - Math.floor(m.from / 8));
      anim = { movs, caps, antes, prom: estado.board[m.to] !== ch ? estado.board[m.to] : null, t: 0, dur: Math.min(0.5, 0.2 + dist * 0.045), porMim, m, salto: ch.toLowerCase() === 'n', bateu: false };
      ultimo = m;
    }
    function chegou() {
      const a = anim, l = lay(), [cx, cy] = centro(l, a.m.to);
      a.bateu = true;
      if (a.caps.length) {
        const c = a.caps[0], [kx, ky] = centro(l, c.casa);
        for (let i = 0; i < 14; i++) { const an = (i / 14) * Math.PI * 2; parts.push({ x: kx, y: ky, vx: Math.cos(an) * 70, vy: Math.sin(an) * 70 - 30, g: 200, t: 0, vida: 0.45, cor: i % 2 ? '#ffd23a' : '#4a3b58' }); }
        M().som('bote');
      } else M().som('pega');
      if (a.prom) M().flutua('VIROU DAMA!', Math.max(36, Math.min(l.W - 36, cx)), Math.max(l.by + 6, cy - l.q), C.amarelo, 1);
    }
    function depoisDoLance(a) {
      const p = passo(), s = L.situacao(estado);
      xequeRei = s.xeque ? estado.board.indexOf(s.turno === 'w' ? 'K' : 'k') : -1;
      if (!a.porMim) { fase = 'feito'; avisa(p.depois, true); M().som('certo'); return; }
      const l = lay(), [cx, cy] = centro(l, a.m.to);
      if (s.resultado === 'xeque-mate') { M().banner('XEQUE-MATE!', C.verde, 1.6); M().tremer(0.2); }
      else if (s.xeque) M().flutua('XEQUE!', l.bx + l.lado / 2, l.by + l.lado / 2, C.vermelhoC, l.W >= 300 ? 2 : 1);
      if (p.rafa && !s.fim) { fase = 'rafa'; espera = 0; return; }
      fase = 'feito'; avisa(p.depois, true); M().som('certo');
      M().estoura && M().estoura(cx, cy, C.amarelo, 10);
    }

    /* ---- o toque no tabuleiro */
    function tocaCasa(casa) {
      const p = passo();
      if (fase !== 'joga' || anim || !p.peca) return;
      const ch = estado.board[casa], minha = ch !== '.' && ch === ch.toUpperCase(), alvoPeca = sq(p.peca);
      if (sel !== null) {
        const ok = alvos.some((m) => m.to === casa);
        if (ok) { tentativa(sel, casa); return; }
        if (casa === sel) { sel = null; alvos = []; return; }
        if (!minha) { avisa(ANDA[estado.board[sel].toLowerCase()] + ' Escolha uma casa marcada.'); M().som('bip'); return; }
      }
      if (minha) {
        if (casa !== alvoPeca && !(p.semSeta && L.legalMovimentos(estado).some((m) => m.from === casa))) {
          sel = null; alvos = [];
          avisa(p.semSeta ? 'Essa peça não tem lance agora. Escolha outra.' : 'Agora é a vez d' + NOME[estado.board[alvoPeca].toLowerCase()] + ': toque na peça da seta.');
          M().som('bip'); return;
        }
        sel = casa; alvos = L.legalMovimentos(estado).filter((m) => m.from === casa);
        M().semDica(); M().som('clique');
        if (msg && !msgOk) { msg = null; msgT = 0; }
        return;
      }
      if (ch !== '.') { avisa('Essa peça é do Rafa. Você joga com as claras.'); M().som('bip'); return; }
      avisa(p.semSeta ? 'Primeiro toque numa peça clara.' : 'Primeiro toque na peça da seta.'); M().som('bip');
    }
    function tentativa(de, para) {
      const p = passo(), m = lanceDe(de, para);
      if (!m) return;
      let certo;
      if (p.mate) certo = L.situacao(L.jogar(estado, m)).resultado === 'xeque-mate';
      else if (p.exato) certo = de === sq(p.peca) && para === sq(p.alvo);
      else certo = de === sq(p.peca);
      if (!certo) {
        sel = null; alvos = []; erros++;
        if (p.dicas) { avisa(p.dicas[Math.min(erros, p.dicas.length) - 1]); mostraPeca = true; }
        else avisa(p.quase || 'Quase! Tente a casa da seta.');
        M().som('bip'); return;
      }
      sel = null; alvos = []; msg = null; msgT = 0; fase = 'anima';
      joga(m, true);
    }

    /* ---- o desenho */
    function seta(g, l, de, para, cor) {
      // a seta de pixels (tracejada, andando) da peça até a casa; o cavalo faz o L
      const [ax, ay] = centro(l, de), [bx, by] = centro(l, para);
      const dc = (para % 8) - (de % 8), dr = Math.floor(para / 8) - Math.floor(de / 8);
      const pts = Math.abs(dc) && Math.abs(dr) && Math.abs(dc) !== Math.abs(dr)
        ? [[ax, ay], Math.abs(dr) > Math.abs(dc) ? [ax, by] : [bx, ay], [bx, by]] : [[ax, ay], [bx, by]];
      const off = Math.floor(t * 14), pk = 2;
      let s0 = 0;
      for (let k = 0; k < pts.length - 1; k++) {
        const [x0, y0] = pts[k], [x1, y1] = pts[k + 1], len = Math.hypot(x1 - x0, y1 - y0);
        const ini = k === 0 ? l.q * 0.42 : 0, fim = k === pts.length - 2 ? len - l.q * 0.12 - Math.max(5, Math.round(l.q * 0.34)) + 1 : len;
        for (let d = ini; d <= fim; d++) {
          if ((Math.floor(s0 + d) - off) % 7 >= 4 && fim - d > 5) continue;
          const x = Math.round(x0 + (x1 - x0) * d / len), y = Math.round(y0 + (y1 - y0) * d / len);
          R(g, x - 1, y - 1, pk + 2, pk + 2, C.contorno);
        }
        for (let d = ini; d <= fim; d++) {
          if ((Math.floor(s0 + d) - off) % 7 >= 4 && fim - d > 5) continue;
          R(g, Math.round(x0 + (x1 - x0) * d / len), Math.round(y0 + (y1 - y0) * d / len), pk, pk, cor);
        }
        s0 += len;
      }
      // a ponta: um triângulo de pixels (cheio, com contorno) apontando para a casa
      const [x0, y0] = pts[pts.length - 2], [x1, y1] = pts[pts.length - 1], len = Math.hypot(x1 - x0, y1 - y0) || 1;
      const ux = (x1 - x0) / len, uy = (y1 - y0) / len, tx = x1 - ux * l.q * 0.12, ty = y1 - uy * l.q * 0.12, hl = Math.max(5, Math.round(l.q * 0.34));
      for (const [c, e] of [[C.contorno, 1], [cor, 0]]) for (let d = 0; d <= hl; d++) {
        const hw = d * 0.75, bx0 = tx - ux * d, by0 = ty - uy * d;
        for (let w = -hw; w <= hw; w += 0.5) R(g, Math.round(bx0 - uy * w) - e, Math.round(by0 + ux * w) - e, 1 + 2 * e, 1 + 2 * e, c);
      }
    }
    function moldura(g, x, y, q, cor, m) { R(g, x + m, y + m, q - 2 * m, 2, cor); R(g, x + m, y + q - m - 2, q - 2 * m, 2, cor); R(g, x + m, y + m, 2, q - 2 * m, cor); R(g, x + q - m - 2, y + m, 2, q - 2 * m, cor); }

    function desenhaTabuleiro(g, l) {
      const p = passo(), esc = l.esc, off = Math.floor((l.q - 12 * esc) / 2), pisca = Math.floor(t * 3) % 2;
      // a mesa (a borda acesa); sem espaço dos lados (celular em pé), a borda afina e nada sai da tela
      const fm = Math.max(1, Math.min(5, l.bx));
      if (fm >= 5) { R(g, l.bx - 5, l.by - 5, l.lado + 10, l.lado + 10, '#062016'); R(g, l.bx - 4, l.by - 4, l.lado + 8, l.lado + 8, '#8f440c'); R(g, l.bx - 3, l.by - 3, l.lado + 6, l.lado + 6, '#ec7a1c'); R(g, l.bx - 3, l.by - 3, l.lado + 6, 1, '#ffb25a'); }
      else { R(g, l.bx - fm, l.by - fm, l.lado + 2 * fm, l.lado + 2 * fm, '#8f440c'); if (fm >= 2) R(g, l.bx - fm + 1, l.by - fm + 1, l.lado + 2 * fm - 2, l.lado + 2 * fm - 2, '#ec7a1c'); }
      R(g, l.bx - 1, l.by - 1, l.lado + 2, l.lado + 2, C.contorno);
      const vb = anim ? anim.antes : estado.board;
      const escondida = (i) => anim && (anim.movs.some((v) => v.de === i) || (anim.bateu && anim.caps.some((c) => c.casa === i)));
      const marcas = (p.marca || []).map(sq), pecaSeta = p.peca && fase === 'joga' && (!p.semSeta || mostraPeca) ? sq(p.peca) : -1;
      for (let i = 0; i < 64; i++) {
        const x = l.bx + (i % 8) * l.q, y = l.by + Math.floor(i / 8) * l.q, clara = ((i % 8) + Math.floor(i / 8)) % 2 === 0;
        R(g, x, y, l.q, l.q, clara ? '#f3ead2' : '#2f7a55'); R(g, x, y, l.q, 1, clara ? '#fbf4e2' : '#3c8f66');
        if (ultimo && !anim && (ultimo.from === i || ultimo.to === i)) { g.globalAlpha = 0.35; R(g, x, y, l.q, l.q, '#ffd23a'); g.globalAlpha = 1; }
        if (i === xequeRei && !anim) { g.globalAlpha = pisca ? 0.6 : 0.35; R(g, x, y, l.q, l.q, '#d8433b'); g.globalAlpha = 1; }
        if (marcas.includes(i) && pisca) moldura(g, x, y, l.q, C.amarelo, 0);
        if (i === pecaSeta && sel === null) moldura(g, x, y, l.q, pisca ? C.amarelo : '#fff3b0', 0);
        if (sel === i) moldura(g, x, y, l.q, C.amarelo, 0);
        const ch = vb[i];
        if (ch !== '.' && !escondida(i)) {
          const flut = sel === i ? 2 + Math.round(Math.sin(t * 6)) : 0;
          if (flut) R(g, x + off + 2 * esc, y + off + 11 * esc, 8 * esc, esc, 'rgba(0,0,0,0.3)');
          peca(g, ch, x + off, y + off - flut, esc);
        }
        if (!anim && alvos.some((m) => m.to === i)) {
          const cap = ch !== '.' || (estado.enPassant === i && sel !== null && estado.board[sel] === 'P');
          if (cap) { const c2 = pisca ? '#ff5a4a' : '#ffd23a'; R(g, x, y, 4, 2, c2); R(g, x, y, 2, 4, c2); R(g, x + l.q - 4, y, 4, 2, c2); R(g, x + l.q - 2, y, 2, 4, c2); R(g, x, y + l.q - 2, 4, 2, c2); R(g, x, y + l.q - 4, 2, 4, c2); R(g, x + l.q - 4, y + l.q - 2, 4, 2, c2); R(g, x + l.q - 2, y + l.q - 4, 2, 4, c2); }
          else { const d = Math.max(2, Math.round(l.q / 5)) + pisca; R(g, x + Math.round((l.q - d) / 2) - 1, y + Math.round((l.q - d) / 2) - 1, d + 2, d + 2, '#8f440c'); R(g, x + Math.round((l.q - d) / 2), y + Math.round((l.q - d) / 2), d, d, '#ec7a1c'); }
        }
      }
      // as peças andando (num arco; o cavalo salta mais alto)
      if (anim) for (const v of anim.movs) {
        const k = anim.bateu ? 1 : Math.min(1, anim.t / anim.dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        const [ax, ay] = centro(l, v.de), [bx, by] = centro(l, v.para), x = ax + (bx - ax) * e, y = ay + (by - ay) * e;
        const alto = Math.round(Math.sin(Math.PI * k) * l.q * (anim.salto && v === anim.movs[0] ? 0.75 : 0.3));
        R(g, Math.round(x - 4 * esc), Math.round(y + 5 * esc), 8 * esc, esc, 'rgba(0,0,0,0.35)');
        peca(g, anim.bateu && anim.prom && v === anim.movs[0] ? anim.prom : v.ch, Math.round(x - 6 * esc), Math.round(y - 6 * esc - alto), esc);
      }
      // a seta: da peça até a casa (no desafio, só depois da 2ª dica)
      if (fase === 'joga' && p.peca && p.alvo && (!p.semSeta || erros >= 2)) seta(g, l, sq(p.peca), sq(p.alvo), C.amarelo);
      for (const q of parts) R(g, Math.round(q.x), Math.round(q.y), 2, 2, q.cor);
      // as letras das colunas e os números das fileiras (só com casas grandes)
      if (l.q >= 18) for (let k = 0; k < 8; k++) { M().escreve(g, 'abcdefgh'[k], l.bx + k * l.q + 2, l.by + l.lado - 9, k % 2 ? '#f3ead2' : '#2f7a55'); M().escreve(g, String(8 - k), l.bx + l.lado - 7, l.by + k * l.q + 2, k % 2 ? '#f3ead2' : '#2f7a55'); }
    }

    function desenhaPainel(g, l) {
      const p = passo(), [px, py, pw, ph] = l.pain, tema = '#0b5a3c';
      M().caixa(g, px, py, pw, ph, C.creme);
      // o cabeçalho: "3/14 · A TORRE" e a barrinha do progresso
      R(g, px + 2, py + 2, pw - 4, 12, tema);
      const cab = (n + 1) + '/' + PASSOS.length + ' · ' + p.titulo, cabCurto = (n + 1) + '/' + PASSOS.length;
      M().escreve(g, M().larg(cab, 1) <= pw - 12 ? cab : M().larg(p.titulo, 1) <= pw - 12 ? p.titulo : cabCurto, px + 6, py + 4, '#ffffff');
      const seg = (pw - 8) / PASSOS.length;
      for (let i = 0; i < PASSOS.length; i++) R(g, px + 4 + Math.floor(i * seg), py + 15, Math.max(1, Math.floor((i + 1) * seg) - Math.floor(i * seg) - 1), 2, i < n || (i === n && fase === 'feito') ? '#ec7a1c' : i === n ? '#ffd23a' : '#cdbf9c');
      // o texto do passo e, embaixo, a mensagem (acerto em verde; o "quase" gentil em vinho)
      const larg = pw - 12, topoTxt = py + 21, fimTxt = botoesRect(l).pular[1] - 4;
      const txt = typeof p.texto === 'string' ? p.texto : p.texto[entrada];
      let linhas = M().quebra(txt, larg, 1);
      const lm = msg ? M().quebra(msg, larg - 4, 1) : [];
      const cabem = Math.floor((fimTxt - topoTxt) / 9);
      // (se não couberem as duas coisas, a mensagem fica no lugar do texto: o painel nunca corta palavra)
      if (lm.length && linhas.length + lm.length + 1 > cabem) linhas = [];
      linhas.slice(0, cabem).forEach((ln, i) => M().escreve(g, ln, px + 6, topoTxt + i * 9, C.tinta));
      if (lm.length) {
        const y0 = topoTxt + (linhas.length ? linhas.length * 9 + 4 : 0), hh = Math.min(lm.length, cabem) * 9 + 4;
        R(g, px + 4, y0 - 2, pw - 8, hh, msgOk ? '#d9f2cf' : '#f6d9d2'); R(g, px + 4, y0 - 2, 2, hh, msgOk ? '#3fae5a' : '#d8433b');
        lm.slice(0, cabem).forEach((ln, i) => M().escreve(g, ln, px + 9, y0 + i * 9, msgOk ? '#257a3b' : '#97231e'));
      }
    }

    const t0 = {
      titulo: 'Xadrez · Como jogar', tituloCurto: ['Como jogar', 'Xadrez'], pontos: false,
      botoes: [bPular, bCont],
      entrar() { if (estado) return; if (M().Jogo) M().Jogo.desligaUI(); carrega(0); },
      update(dt) {
        t += dt;
        if (msgT > 0) { msgT -= dt; if (msgT <= 0 && !msgOk) msg = null; }
        for (const q of parts) { q.t += dt; q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; }
        for (let i = parts.length - 1; i >= 0; i--) if (parts[i].t > parts[i].vida) parts.splice(i, 1);
        if (anim) {
          anim.t += dt;
          if (!anim.bateu && anim.t >= anim.dur) chegou();
          if (anim.bateu && anim.t >= anim.dur + 0.15) { const a = anim; anim = null; depoisDoLance(a); }
        }
        if (fase === 'rafa' && !anim && espera >= 0) {
          espera += dt;
          if (espera > 0.7) { espera = -1; const m = L.escolherJogadaNPC(estado); if (m) joga(m, false); else { fase = 'feito'; avisa(passo().depois, true); } }
        }
        bCont.visivel = fase === 'ler' || fase === 'feito'; bCont.rotulo = rotuloCont(); bCont.principal = bCont.visivel;
        bPular.visivel = !acabou; bCont.ativo = !acabou;
      },
      draw(g) {
        const l = lay();
        Ef().ginasio(g, 0, l.top, l.W, l.H - l.top, l.H - 4, t, { degraus: 8 });
        g.globalAlpha = 0.5; R(g, 0, l.top, l.W, l.H - l.top, '#06180f'); g.globalAlpha = 1;
        if (!estado) return;
        desenhaTabuleiro(g, l);
        desenhaPainel(g, l);
      },
      toque(tipo, x, y) {
        if (tipo !== 'down' || !estado || acabou) return;
        const l = lay();
        if (x < l.bx || y < l.by || x >= l.bx + l.lado || y >= l.by + l.lado) return;
        tocaCasa(Math.floor((y - l.by) / l.q) * 8 + Math.floor((x - l.bx) / l.q));
      },
      _teste: { passo: () => passo().id, n: () => n, fase: () => fase, estado: () => estado, msg: () => msg, lay: () => lay(), ir: (i) => carrega(i),
        toca: (casa) => { const l = lay(), [x, y] = centro(l, typeof casa === 'string' ? sq(casa) : casa); t0.toque('down', x, y); },
        continuar, pular, acabou: () => acabou },
    };
    return t0;
  }

  DL.XadrezTutorial = Object.freeze({ PASSOS, tela });
})();
