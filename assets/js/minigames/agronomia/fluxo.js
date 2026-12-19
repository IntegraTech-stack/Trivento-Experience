/* Trivento Experience — AGRONOMIA · o FLUXO da fase 1 (DL.Agro.Fluxo): Iniciar → escolher a plantação → jogo (2 etapas) → fim
   → drone. Sem telas no meio. A escolha tem o mesmo jeito da clínica (3 cartões, os botões Sair · Ranking · Figurinhas
   embaixo), mas com a arte da lavoura: cada cartão é um pedacinho da plantação vista de cima; com o mouse em cima (ou na
   vez dele, sozinho) as plantas balançam e a praga principal sai andando.
     Fluxo.abrir(game)        abre na escolha (é o que a mesa do professor da Sala 6 chama)
     Fluxo.escolher()         volta para a escolha
     Fluxo.drone(op, nota)    fecha esta janela e abre o drone de precisão (drone/fluxo.js) com a mesma partida */
(function () {
  'use strict';
  const DL = window.DL, Agro = DL.Agro, Bio = DL.Bio, MG = DL.MG;
  const CFG = Agro.CFG, D = Agro.DADOS, I = Agro.Insetos, La = Agro.Lavoura, Som = Agro.Som;
  const R = Bio.R, COR = Bio.COR, larg = Bio.larg, NOME = 'Agronomia';
  const escreve = (g, s, x, y, cor, o) => MG.escreve(g, s, x, y, cor, o);
  const Fluxo = (Agro.Fluxo = {});
  let game = null, saindoPara = null;

  Fluxo.abrir = function (jogo) {
    game = jogo || DL.game || null; saindoPara = null;
    Bio.abrir(game, telaEscolha(), { nome: NOME, tema: 'padrao', cheia: true, teto: CFG.TELA.teto, aoSair: aoFechar });
  };
  function aoFechar() {
    DL.Vet.Tinta.solta(); I.solta(); La.solta(); Agro.Objetos.solta(); if (Agro.Final) Agro.Final.solta();
    const f = saindoPara; saindoPara = null;
    if (f) f();
  }
  Fluxo.aberto = () => Bio.aberto() && Bio.nome === NOME;
  Fluxo.escolher = () => Bio.ir(telaEscolha());
  // o ranking e as figurinhas abrem na janela dos minigames (drone/album.js): fecha esta, abre lá e volta para cá
  Fluxo.outraJanela = (qual) => { saindoPara = () => DL.Drone.Album.abrir(game, qual, () => Fluxo.abrir(game)); Bio.fechar(); };
  Fluxo.drone = (op, nota) => {
    op.foiDrone = true;
    saindoPara = () => DL.Drone.Fluxo.abrir(game, { fase1: nota.total, servidor: op.partida });
    Bio.fechar();
  };

  /* ================================================================ a escolha da plantação */
  const DIF = ['', 'Fácil', 'Médio', 'Difícil'];
  const PRAGA = { soja: 'lagarta_soja', milho: 'lagarta_cartucho', caupi: 'mosca_branca' };
  const PERGUNTA = ['Qual plantação hoje?', 'Qual plantação você vai cuidar hoje?'];
  function telaEscolha() {
    const ORDEM = D.ORDEM, estreito = () => Bio.W < 260;
    let sobre = -1, desde = 0, t = 0, vez = -1, vezT = 1.6, sozinho = true;
    const ret = (i) => {
      const W = Bio.W, y0 = 38, base = Bio.H - 28;
      if (Bio.emPe()) { const h = Math.floor((base - y0 - 8) / 3); return [6, y0 + i * (h + 4), W - 12, h]; }
      const w = Math.floor((W - 24) / 3);
      return [8 + i * (w + 4), y0, w, base - y0 - 5];
    };
    // o pedacinho de lavoura de cada cartão: o chão (pronto uma vez) e as plantas por cima
    const chaos = new Map();
    function chao(k, w, h) {
      const ch = k + w + 'x' + h; let c = chaos.get(ch);
      if (!c) { c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); const g = c.getContext('2d'), tile = La.chao(k); for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) g.drawImage(tile, x, y); chaos.set(ch, c); }
      return c;
    }
    function lavoura(g, k, i, x, y, w, h, on, dt0) {
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      g.drawImage(chao(k, w, h), x, y);
      // as fileiras (a de trás um pouco mais nova), balançando de leve; com o mouse em cima balançam mais
      const GR = k === 'milho' ? [24, 20] : [22, 19];
      let n = 0;
      for (let yy = y + 10, lin = 0; yy < y + h + 14; yy += GR[1], lin++) {
        for (let xx = x - 4 + (lin % 2 ? GR[0] / 2 : 0); xx < x + w + 14; xx += GR[0], n++) {
          const fase = (n * 1.7 + i) % 6.28, bal = on ? Math.round(Math.sin(t * 7 + fase) * 1.2) : Math.sin(t * 1.3 + fase) > 0.9 ? 1 : 0;
          g.drawImage(La.planta(k, lin === 0 ? 1 : 2, n % 4, false), Math.round(xx - 20 + bal), Math.round(yy - 20));
        }
      }
      // a praga principal: parada espiando; na vez dela, atravessa a lavoura andando (ou voando)
      const tipo = PRAGA[k], voa = I.INFO[tipo].voa;
      if (on) {
        const q = ((t - dt0) * 0.18) % 1, px = x - 12 + q * (w + 24), py = y + h * 0.55 + Math.sin(q * 9) * (voa ? 6 : 2);
        if (voa) { g.fillStyle = 'rgba(20,14,10,0.25)'; g.fillRect(Math.round(px - 2), Math.round(py + 6), 4, 1); }
        I.desenha(g, tipo, { estado: voa ? 'voa' : 'anda', f: Math.floor(t * (voa ? 22 : 10)), dir: 0, nivel: 0 }, px, py - (voa ? 4 : 0));
      } else I.desenha(g, tipo, { estado: 'parado', f: Math.floor(t * 3 + i), dir: 2, nivel: 0 }, x + w * 0.62, y + h * 0.6);
      // uma luz suave de cima (a mesma nos três cartões)
      g.fillStyle = 'rgba(255,248,220,0.10)'; g.fillRect(x, y, w, Math.round(h * 0.35));
      g.restore();
      R(g, x - 1, y - 1, w + 2, 1, COR.contorno); R(g, x - 1, y + h, w + 2, 1, COR.contorno); R(g, x - 1, y, 1, h, COR.contorno); R(g, x + w, y, 1, h, COR.contorno);
    }
    function cartao(k, i) {
      const T = D.TALHOES[k], b = new Bio.Botao({ rotulo: T.nome, r: () => ret(i), acao: () => { Som.toca('campo'); Agro.Jogo.abrir(k); } });
      b.draw = function (g) {
        const pe = Bio.emPe(), [x, y0, w, h] = this.rect(), on = sobre === i, y = y0 + (this.apertado ? 1 : on ? -2 : 0);
        Bio.caixa(g, x, y, w, h, on ? '#fff3c4' : COR.creme);
        const txt = pe ? 0 : Math.min(58, Math.round(h * 0.38)), aw = pe ? Math.min(Math.round(w * 0.46), h + 6) : w - 12, ah = pe ? h - 10 : h - txt - 8, ax = x + (pe ? 5 : 6), ay = y + 5;
        lavoura(g, k, i, ax, ay, aw, ah, on, desde);
        // o nome, a praga, a dificuldade (bolinhas) e a dica
        const tx = pe ? ax + aw + 6 : x + w / 2, tw = pe ? x + w - tx - 6 : w - 14, o = pe ? {} : { alinha: 'c' };
        const e = ORDEM.every((q) => larg(D.TALHOES[q].nome, 2) <= tw) ? 2 : 1;
        let ty = pe ? y + 8 : ay + ah + 5;
        escreve(g, T.nome, tx, ty, COR.tinta, Object.assign({ esc: e }, o)); ty += e === 2 ? 19 : 11;
        for (const ln of Bio.quebra(T.praga, tw, 1)) { escreve(g, ln, tx, ty, COR.azulE, o); ty += 10; }
        const dw = 3 * 7 + larg(DIF[T.dif], 1) + 4, dx = pe ? tx : Math.round(tx - dw / 2);
        for (let q = 0; q < 3; q++) { R(g, dx + q * 7, ty + 1, 5, 5, COR.contorno); R(g, dx + q * 7 + 1, ty + 2, 3, 3, q < T.dif ? ['#4fb06a', '#e0a41c', '#d8604f'][T.dif - 1] : '#d8ccb0'); }
        escreve(g, DIF[T.dif], dx + 25, ty, COR.cinzaE); ty += 11;
        for (const ln of Bio.quebra(T.dica, tw, 1)) { if (ty > y + h - 9) break; escreve(g, ln, tx, ty, COR.cinzaE, o); ty += 10; }
      };
      return b;
    }
    const pequeno = (j, o) => new Bio.Botao(Object.assign({ cor: COR.creme, r: () => { const w = Math.min(104, Math.floor((Bio.W - 24) / 4)), x0 = Math.round((Bio.W - (w * 4 + 12)) / 2); return [x0 + j * (w + 4), Bio.H - 24, w, 20]; } }, o));
    const baixo = [
      pequeno(0, { rotulo: 'Sair', icone: 'xis', acao: () => Bio.fechar() }),
      pequeno(1, { rotulo: 'Ranking', icone: 'estrela', acao: () => Fluxo.outraJanela('ranking') }),
      pequeno(2, { rotulo: 'Figurinhas', icone: 'livro', acao: () => Fluxo.outraJanela('album') }),
      // (o drone direto, para quem já fez a lavoura: sem a nota da fase 1)
      pequeno(3, { rotulo: 'Drone', icone: 'dr_drone', cor: COR.verdeC, acao: () => { saindoPara = () => DL.Drone.Fluxo.abrir(game); Bio.fechar(); } }),
    ];
    const ICO = baixo.map((b) => [b, b.icone]);
    const cartoes = ORDEM.map(cartao);
    return {
      titulo: D.TITULO, tituloCurto: ['Agronomia'], botoes: cartoes.concat(baixo),
      redimensiona() { chaos.clear(); },
      sair() { chaos.clear(); },
      update(dt) {
        t += dt; vezT += dt;
        for (const [b, ic] of ICO) b.icone = estreito() ? null : ic;
        baixo[2].rotulo = estreito() ? 'Álbum' : 'Figurinhas';
        if (sozinho && vezT > 3.2) { vezT = 0; vez = (vez + 1) % 3; sobre = vez; desde = t; }
      },
      toque(tipo, x, y) {
        const i = cartoes.findIndex((b) => { const [a, c, w, h] = b.rect(); return x >= a && y >= c && x < a + w && y < c + h; });
        if (i < 0) { if (!sozinho) { sozinho = true; vezT = 0; sobre = -1; } return; }
        sozinho = false;
        if (i !== sobre) { sobre = i; desde = t; Som.toca('ag_carta'); }
      },
      draw(g, tt) {
        MG.fundoFesta(g, tt * 0.35, Bio.W, Bio.H);
        escreve(g, estreito() ? PERGUNTA[0] : PERGUNTA[1], Bio.W / 2, 26, COR.branco, { alinha: 'c', sombra: COR.contorno });
      },
    };
  }
  Agro.JogoCampo = { operar: (J0, k) => Agro.Jogo.abrir(k) };   // (os testes abrem a partida por aqui)

  /* ================================================================ atalho de teste (só no endereço local) */
  // ?agro=jogo&talhao=caupi abre direto na partida; ?agro=1 abre na escolha
  const url = new URLSearchParams(location.search), pede = url.get('agro');
  if (pede && CFG.AJUSTE()) {
    const espera = setInterval(() => {
      if (!(DL.game && DL.game.map)) return;
      clearInterval(espera);
      setTimeout(() => {
        Fluxo.abrir(DL.game);
        const k = D.TALHOES[url.get('talhao')] ? url.get('talhao') : 'soja';
        if (pede === 'jogo') Agro.Jogo.abrir(k);
      }, 600);
    }, 300);
  }
})();
