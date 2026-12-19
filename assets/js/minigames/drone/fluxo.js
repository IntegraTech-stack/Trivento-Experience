/* Trivento Experience — DRONE DE PRECISÃO · o FLUXO (DL.Drone.Fluxo): uma tela só para começar — escolher a missão (1, 2 ou 3,
   todas liberadas) e a cor do drone — e jogar. Os botões de baixo (Sair · Ranking · Figurinhas) são os mesmos da fase 1.
     Fluxo.abrir(game, { fase1, servidor })   abre na escolha (a fase 1 passa a nota dela e a partida do ranking, se houver)
     Fluxo.escolher()                         volta para a escolha */
(function () {
  'use strict';
  const DL = window.DL, Dr = DL.Drone, Bio = DL.Bio, MG = DL.MG;
  const CFG = Dr.CFG, A = Dr.Arte, C = Dr.Campo, Mn = Dr.Manchas, Som = Dr.Som;
  const R = Bio.R, COR = Bio.COR, larg = Bio.larg, NOME = 'Drone de precisão';
  const escreve = (g, s, x, y, cor, o) => MG.escreve(g, s, x, y, cor, o);
  const Fluxo = (Dr.Fluxo = { ctx: {} });
  const CHAVE_COR = 'trivento-drone-cor', CHAVE_MELHOR = 'trivento-drone-missoes';
  let game = null, saindoPara = null;

  Fluxo.cor = () => { try { const c = localStorage.getItem(CHAVE_COR); return CFG.CORES.includes(c) ? c : CFG.CORES[0]; } catch (e) { return CFG.CORES[0]; } };
  Fluxo.melhor = () => { try { return JSON.parse(localStorage.getItem(CHAVE_MELHOR) || '{}') || {}; } catch (e) { return {}; } };
  Fluxo.grava = (n, estrelas) => { try { const m = Fluxo.melhor(); m[n] = Math.max(m[n] || 0, estrelas); localStorage.setItem(CHAVE_MELHOR, JSON.stringify(m)); } catch (e) { /* só agora */ } };

  Fluxo.abrir = function (jogo, o) {
    game = jogo || DL.game || null; saindoPara = null; Fluxo.ctx = o || {};
    Bio.abrir(game, telaEscolha(), { nome: NOME, tema: 'padrao', cheia: true, teto: CFG.TELA.teto, aoSair: aoFechar });
  };
  function aoFechar() {
    DL.Vet.Tinta.solta(); for (const k of ['Arte', 'Campo', 'Manchas', 'Bichos', 'Cenario']) if (Dr[k] && Dr[k].solta) Dr[k].solta();
    const f = saindoPara; saindoPara = null;
    if (f) f();
  }
  Fluxo.aberto = () => Bio.aberto() && Bio.nome === NOME;
  Fluxo.escolher = () => Bio.ir(telaEscolha());
  Fluxo.outraJanela = (qual) => { saindoPara = () => Dr.Album.abrir(game, qual, () => Fluxo.abrir(game)); Bio.fechar(); };

  /* ================================================================ a escolha: missão e cor */
  const DIF = ['', 'Fácil', 'Médio', 'Difícil'];
  const RESUMO = ['3 manchas, vento fraco, céu livre', '4 manchas, vento médio, fios e passarinhos', '5 manchas, vento forte, manchas sutis'];
  // o pedacinho de cada cartão: a lavoura e, por cima, o mapa de saúde que a câmera vai revelando
  const PREVIA = new Map();
  function previa(ms) {
    let p = PREVIA.get(ms.n);
    if (!p) {
      const w = 240, h = 180, lista = [{ id: 0, tipo: ms.manchas[0], x: 96, y: 92, r: 22, sutil: 0 }, { id: 1, tipo: ms.manchas[1], x: 168, y: 62, r: 18, sutil: 0 }];
      p = { campo: Mn.campo(ms.cult, 2, w, h, lista), mapa: C.mapa(w, h, Mn.vigor(lista, w, h)).canvas(8), w, h };
      PREVIA.set(ms.n, p);
    }
    return p;
  }
  function telaEscolha() {
    let t = 0, sobre = -1, vez = 0, vezT = 0, sozinho = true, cor = Fluxo.cor();
    const pe = () => Bio.emPe(), estreito = () => Bio.W < 300;
    const baseCards = () => Bio.H - 70;
    const ret = (i) => {
      const W = Bio.W, y0 = 28, base = baseCards();
      if (pe()) { const h = Math.floor((base - y0 - 8) / 3); return [6, y0 + i * (h + 4), W - 12, h]; }
      const w = Math.floor((W - 24) / 3); return [8 + i * (w + 4), y0, w, base - y0];
    };
    function cartao(ms, i) {
      const b = new Bio.Botao({ rotulo: 'Missão ' + ms.n, r: () => ret(i), acao: () => { Som.toca('dr_comeca'); Dr.Jogo.abrir(ms.n, cor); } });
      b.draw = function (g) {
        const [x, y0, w, h] = this.rect(), on = sobre === i, y = y0 + (this.apertado ? 1 : on ? -2 : 0), deitado = !pe();
        Bio.caixa(g, x, y, w, h, on ? '#fff3c4' : COR.creme);
        const txt = deitado ? Math.min(54, Math.round(h * 0.42)) : 0, aw = deitado ? w - 12 : Math.min(Math.round(w * 0.42), Math.round((h - 10) * 1.5)), ah = deitado ? h - txt - 8 : h - 10, ax = x + (deitado ? 6 : 5), ay = y + 5;
        // a prévia: lavoura à esquerda da linha de varredura, mapa à direita; o drone passa na linha
        const p = previa(ms), q = on ? (t * 0.35) % 1 : 0.55, lx = Math.round(ax + aw * q);
        g.save(); g.beginPath(); g.rect(ax, ay, aw, ah); g.clip();
        const ox = Math.round(ax + (aw - p.w) / 2), oy = Math.round(ay + (ah - p.h) / 2);
        g.drawImage(p.campo, ox, oy);
        g.save(); g.beginPath(); g.rect(ax, ay, lx - ax, ah); g.clip(); g.globalAlpha = 0.92; g.drawImage(p.mapa, ox, oy); g.globalAlpha = 1; g.restore();
        for (let yy = ay; yy < ay + ah; yy += 2) R(g, lx, yy, 1, 1, '#eafff2');
        A.sombra(g, lx, Math.round(ay + ah / 2 + 4), { alt: 2 });
        A.drone(g, lx, Math.round(ay + ah / 2 - 2), { cor, alt: 1.3, t, lx: on ? 1 : 0, ly: 0 });
        g.restore();
        R(g, ax - 1, ay - 1, aw + 2, 1, COR.contorno); R(g, ax - 1, ay + ah, aw + 2, 1, COR.contorno); R(g, ax - 1, ay, 1, ah, COR.contorno); R(g, ax + aw, ay, 1, ah, COR.contorno);
        // o nome, a dificuldade, o resumo e as estrelas da melhor vez
        const tx = deitado ? x + w / 2 : ax + aw + 7, tw = deitado ? w - 12 : x + w - tx - 6, o = deitado ? { alinha: 'c' } : {};
        let ty = deitado ? ay + ah + 5 : y + 6;
        const nome = 'Missão ' + ms.n + ' · ' + ms.nome, e = larg(nome, 1) <= tw ? 1 : 1;
        escreve(g, larg(nome, 1) <= tw ? nome : ms.nome, tx, ty, COR.tinta, Object.assign({ esc: e }, o)); ty += 11;
        const dw = 3 * 7 + larg(DIF[ms.dif], 1) + 4, dx = deitado ? Math.round(tx - dw / 2) : tx;
        for (let k = 0; k < 3; k++) { R(g, dx + k * 7, ty + 1, 5, 5, COR.contorno); R(g, dx + k * 7 + 1, ty + 2, 3, 3, k < ms.dif ? ['#4fb06a', '#e0a41c', '#d8604f'][ms.dif - 1] : '#d8ccb0'); }
        escreve(g, DIF[ms.dif], dx + 25, ty, COR.cinzaE); ty += 11;
        for (const ln of Bio.quebra(RESUMO[i], tw, 1)) { if (ty > y + h - 18) break; escreve(g, ln, tx, ty, COR.azulE, o); ty += 10; }
        const est = Fluxo.melhor()[ms.n] || 0;
        if (est) { const sx = deitado ? Math.round(tx - 17) : tx; for (let k = 0; k < 3; k++) { g.globalAlpha = k < est ? 1 : 0.25; MG.icone(g, 'estrela', sx + k * 12, y + h - 15); } g.globalAlpha = 1; }
      };
      return b;
    }
    // as pinturas: o drone de cada uma numa caixinha (a escolhida em destaque, com o nome embaixo)
    const NC = CFG.CORES.length;
    const corRet = (j) => { const w = estreito() ? 40 : 52, x0 = Math.round(Bio.W / 2 - (w * NC + 4 * (NC - 1)) / 2 + (estreito() ? 22 : 34)); return [x0 + j * (w + 4), Bio.H - 64, w, 32]; };
    const cores = CFG.CORES.map((k, j) => {
      const b = new Bio.Botao({ rotulo: k, r: () => corRet(j), acao: () => { cor = k; try { localStorage.setItem(CHAVE_COR, k); } catch (e) { /* só agora */ } Som.toca('dr_altura', j + 1); } });
      b.draw = function (g) {
        const [x, y, w, h] = this.rect(), sel = cor === k;
        Bio.caixa(g, x, y + (this.apertado ? 1 : 0), w, h, sel ? '#ffe9a8' : '#d8ccb0', { borda: sel ? '#b3004f' : COR.contorno });
        g.save(); g.beginPath(); g.rect(x + 2, y + 2, w - 4, h - 4); g.clip(); A.drone(g, x + w / 2, y + h / 2 + 1, { cor: k, alt: 1, t: sel ? t : 0, gira: sel ? 1 : 0 }); g.restore();
      };
      return b;
    });
    const pequeno = (j, o) => new Bio.Botao(Object.assign({ cor: COR.creme, r: () => { const w = Math.min(104, Math.floor((Bio.W - 24) / 3)), x0 = Math.round((Bio.W - (w * 3 + 8)) / 2); return [x0 + j * (w + 4), Bio.H - 24, w, 20]; } }, o));
    const baixo = [
      pequeno(0, { rotulo: 'Sair', icone: 'xis', acao: () => Bio.fechar() }),
      pequeno(1, { rotulo: 'Ranking', icone: 'estrela', acao: () => Fluxo.outraJanela('ranking') }),
      pequeno(2, { rotulo: 'Figurinhas', icone: 'livro', acao: () => Fluxo.outraJanela('album') }),
    ];
    const cartoes = CFG.MISSOES.map(cartao);
    return {
      titulo: 'Agricultura de precisão com o drone', tituloCurto: ['Agricultura de precisão', 'Drone'], botoes: cartoes.concat(cores, baixo),
      update(dt) {
        t += dt; vezT += dt;
        baixo[2].rotulo = estreito() ? 'Álbum' : 'Figurinhas';
        if (sozinho && vezT > 3.4) { vezT = 0; vez = (vez + 1) % 3; sobre = vez; }
      },
      toque(tipo, x, y) {
        const i = cartoes.findIndex((b) => { const [a, c, w, h] = b.rect(); return x >= a && y >= c && x < a + w && y < c + h; });
        if (i < 0) { if (!sozinho) { sozinho = true; vezT = 0; sobre = -1; } return; }
        sozinho = false;
        if (i !== sobre) { sobre = i; Som.toca('dr_carta'); }
      },
      draw(g, tt) {
        MG.fundoFesta(g, tt * 0.35, Bio.W, Bio.H);
        const [x, cy0] = corRet(0), nomeCor = (A.CORES[cor] || {}).nome || '';
        escreve(g, estreito() ? 'Pintura:' : 'Pintura do drone:', x - 6, cy0 + 6, COR.branco, { alinha: 'd', sombra: COR.contorno });
        escreve(g, nomeCor, x - 6, cy0 + 17, '#ffd166', { alinha: 'd', sombra: COR.contorno });
      },
    };
  }

  /* ================================================================ atalho de teste (só no endereço local) */
  // ?drone=1 abre na escolha; ?drone=jogo&missao=2&cor=vinho abre direto na missão
  const url = new URLSearchParams(location.search), pede = url.get('drone');
  if (pede && CFG.AJUSTE()) {
    const espera = setInterval(() => {
      if (!(DL.game && DL.game.map)) return;
      clearInterval(espera);
      setTimeout(() => {
        Fluxo.abrir(DL.game);
        const n = Math.max(1, Math.min(3, +url.get('missao') || 1)), cor = CFG.CORES.includes(url.get('cor')) ? url.get('cor') : Fluxo.cor();
        if (pede === 'jogo') Dr.Jogo.abrir(n, cor);
      }, 600);
    }, 300);
  }
})();
