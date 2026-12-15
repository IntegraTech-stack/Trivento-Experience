/* Trivento Experience — EDUCAÇÃO FÍSICA · Desafio de xadrez contra o Rafa (a mesa do canto da quadra), no padrão
   dos minigames (PADRAO_MINIGAMES.md): moldura comum, abertura, "Como jogar", missão, faixa de status, resultado.

   As REGRAS não mudaram: tudo continua em xadrez-logica.js (DL.XadrezLogica): os lances legais, xeque, xeque-mate,
   afogamento, empates, a promoção automática a dama e a jogada do Rafa. Este arquivo só desenha o tabuleiro e as
   peças (pixel art, sem símbolos de fonte) e passa os toques.
     tocar   numa peça clara e depois na casa de destino (as casas possíveis ficam marcadas)
   Os pontos da barra de cima (camada do padrão): capturar uma peça do Rafa é acerto; perder uma peça quebra o combo.
   As 3 estrelas: 1 por jogar até o fim + 1 por vencer + 1 por terminar com 12 peças ou mais.
   A jogada do Rafa espera dentro do laço da moldura (pausa junto com o "Sair agora?", nada fica preso ao sair).
   Mesma entrada de sempre: DL.Xadrez.abrir(game), sentado na cadeira (maps/quadra-futsal.js). */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  const L = DL.XadrezLogica;
  let jogo = null, aberto = false, bloqueioAnterior = false;

  const M = () => DL.Moldura, J = () => DL.Moldura.Jogo, Ef = () => DL.EfArte, Px = () => DL.Moldura.Px;
  const perfil = () => Ef().perfil('xadrez');
  const NOMES = { k: 'rei', q: 'dama', r: 'torre', b: 'bispo', n: 'cavalo', p: 'peão' };

  /* ---------------------------------------------------------------- as peças (12 × 12, pixel art) */
  const PECA = {
    p: ['............', '.....kk.....', '....kwwk....', '....kwwk....', '.....kk.....', '....kwwk....', '....kwek....', '...kwwwek...', '...kwwwek...', '..kwwwwwek..', '..kkkkkkkk..', '............'],
    r: ['............', '..kk.kk.kk..', '..kwkwwkwk..', '..kwwwwwek..', '...kwwwek...', '...kwwwek...', '...kwwwek...', '...kwwwek...', '..kwwwwwek..', '.kwwwwwwwek.', '.kkkkkkkkkk.', '............'],
    n: ['............', '....kkk.....', '...kwwwkk...', '..kwwkwwwk..', '.kwwwwwwwek.', '.kwkkwwwwek.', '..k..kwwwek.', '....kwwwek..', '...kwwwwek..', '..kwwwwwwek.', '..kkkkkkkkk.', '............'],
    b: ['.....kk.....', '....kwwk....', '....kwkk....', '...kwwkwk...', '...kwwwwk...', '....kwek....', '....kwek....', '...kwwwek...', '...kwwwek...', '..kwwwwwek..', '..kkkkkkkk..', '............'],
    q: ['.k...kk...k.', '.kk.kwwk.kk.', '.kwkwwwwkwk.', '..kwwwwwwk..', '..kwwwwwek..', '...kwwwek...', '...kwwwek...', '....kwek....', '...kwwwek...', '..kwwwwwek..', '..kkkkkkkk..', '............'],
    k: ['.....kk.....', '....kwwk....', '.....kk.....', '...kkwwkk...', '..kwwwwwek..', '..kwwwwwek..', '...kwwwek...', '....kwek....', '...kwwwek...', '..kwwwwwek..', '..kkkkkkkk..', '............'],
  };
  const PAL_CLARA = { k: '#1b1422', w: '#fffaf0', e: '#d9c7a0' };
  const PAL_ESCURA = { k: '#1b1422', w: '#4a3b58', e: '#2b2231' };
  function peca(g, ch, x, y, esc) {
    const tipo = ch.toLowerCase(), clara = ch !== tipo;
    const c = M().spr('ef-peca-' + ch + esc, 12 * esc, 12 * esc, (gg) => M().mapa(gg, PECA[tipo], 0, 0, clara ? PAL_CLARA : PAL_ESCURA, esc));
    g.drawImage(c, Math.round(x), Math.round(y));
  }
  const contar = (board, cor) => board.filter((p) => p !== '.' && (cor === 'w' ? p === p.toUpperCase() : p === p.toLowerCase())).length;

  /* ---------------------------------------------------------------- abertura */
  function abertura() {
    const P = DL.Padrao;
    return P.telaAbertura({
      tituloBarra: 'Educação Física · Xadrez', tituloCurto: ['Xadrez'], titulo: 'XADREZ', subtitulo: 'Desafie o Rafa',
      fundo: (g, t) => Ef().fundoAbertura(g, M().W, M().H, t, { vibra: false }),
      opcoes: [{ id: 'partida', nome: 'Partida', frase: 'Você joga com as peças claras.', desenho: cartaz, estrelas: () => perfil().salvo.estrelasNivel('xadrez', 'partida', 'normal') }],
      escolher: () => comecar(),
      botoes: P.botoesBaixo([
        { rotulo: 'Como jogar', icone: 'livro', acao: () => tutorial(false) },
        { rotulo: 'Voltar', icone: 'voltar', cor: M().COR.creme, acao: () => M().fechar() },
      ]),
    });
  }
  function cartaz(g, x, y, w, h, t) {
    const R = M().R, q = Math.max(6, Math.floor(Math.min(w, h) / 4));
    R(g, x, y, w, h, '#8a6a5a');
    const bx = Math.round(x + w / 2 - q * 2), by = Math.round(y + h / 2 - q * 2);
    for (let i = 0; i < 16; i++) R(g, bx + (i % 4) * q, by + Math.floor(i / 4) * q, q, q, ((i % 4) + Math.floor(i / 4)) % 2 ? '#2f7a55' : '#f3ead2');
    const e = 1;
    peca(g, 'K', bx + q * 2 + (q - 12) / 2, by + q * 3 + (q - 12) / 2 - Math.round(Math.abs(Math.sin(t * 2)) * 2), e);
    peca(g, 'k', bx + q + (q - 12) / 2, by + (q - 12) / 2, e);
  }

  /* ---------------------------------------------------------------- instruções: o TUTORIAL interativo */
  // (xadrez-tutorial.js) abre sozinho na 1ª vez e depois pelo "Como jogar"; terminar ou pular fica guardado
  // (vistos.tutorial). Na 1ª vez, ao terminar (ou pular), a partida começa; pelo botão, volta para a abertura.
  const viuTutorial = () => { const s = perfil().salvo.le(); return !!(s.vistos && s.vistos.tutorial); };
  function telaTutorial(jogar) {
    return DL.XadrezTutorial.tela({ perfil: perfil(), jogarDepois: jogar, fim: () => M().ir(jogar ? telaPartida() : abertura()) });
  }
  function tutorial(jogar) { M().ir(telaTutorial(jogar)); }
  function comecar() {
    if (!viuTutorial()) tutorial(true); else M().ir(telaPartida());
  }

  /* ---------------------------------------------------------------- a partida */
  const VALOR = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const NOME_CAP = { q: 'A DAMA', r: 'A TORRE', b: 'O BISPO', n: 'O CAVALO', p: 'O PEÃO' };
  function telaPartida() {
    const P = DL.Padrao;
    let estado = null, ui = null, t = 0, sel = null, alvos = [], pensa = -1, fimT = -1, ultimo = null, lances = 0;
    // a encenação (só desenho; a regra já foi aplicada na lógica): a peça deslizando, o impacto da captura,
    // os estilhaços, as ondas, o clarão, o "congela" do impacto, o rei tombando no mate
    let anim = null, queda = null, rafaTreme = 0, pare = 0;
    const fx = { parts: [], ondas: [], flash: [], raios: null }, capT = [];

    // o tabuleiro: deitado, à esquerda e o Rafa ao lado; em pé, em cima e o Rafa embaixo
    function lay() {
      const W = M().W, H = M().H, top = J().topo(), emPe = M().emPe();
      const q = emPe ? Math.max(12, Math.floor(Math.min(W - 12, (H - top - 44)) / 8)) : Math.floor(Math.min(H - top - 8, W * 0.62) / 8);
      const lado = q * 8, bx = emPe ? Math.round((W - lado) / 2) : 6, by = top + (emPe ? 4 : Math.max(3, Math.round((H - top - lado) / 2)));
      const pain = emPe ? [6, by + lado + 6, W - 12, H - (by + lado + 6) - 6] : [bx + lado + 8, by, W - (bx + lado + 8) - 6, lado];
      return { W, H, top, q, lado, bx, by, emPe, pain, esc: Math.max(1, Math.floor(q / 12)) };
    }
    const centro = (l, casa) => [l.bx + (casa % 8) * l.q + l.q / 2, l.by + Math.floor(casa / 8) * l.q + l.q / 2];
    const fala = (texto, humor, dur) => { if (ui && ui.guia) ui.guia.fala(texto, humor, dur); };
    function missao() {
      const s = L.situacao(estado);
      if (s.fim) return;
      ui.missao.set(s.xeque && s.turno === 'w' ? 'rei' : 'peao', anim ? (anim.porMim ? 'Sua jogada...' : 'O Rafa jogou!') : pensa >= 0 ? 'Rafa está pensando...' : s.xeque ? 'Xeque! Proteja o rei' : sel !== null ? 'Toque no destino' : 'Sua vez: mova uma peça');
    }

    /* ---- o lance encenado: compara o tabuleiro de antes e o de depois */
    function encena(antes, m, porMim) {
      const depois = estado.board, ch = antes[m.from], movs = [{ ch, de: m.from, para: m.to }];
      if (ch.toLowerCase() === 'k' && Math.abs(m.to - m.from) === 2) { // o roque: a torre vem junto
        const dir = m.to > m.from ? 1 : -1, rde = dir > 0 ? m.from + 3 : m.from - 4;
        movs.push({ ch: antes[rde], de: rde, para: m.from + dir });
      }
      const caps = [];
      for (let i = 0; i < 64; i++) {
        const a = antes[i];
        if (a === '.' || movs.some((v) => v.de === i)) continue;
        const inimigo = porMim ? a === a.toLowerCase() : a === a.toUpperCase();
        if (inimigo && depois[i] !== a) caps.push({ ch: a, casa: i });
      }
      const dist = Math.hypot((m.to % 8) - (m.from % 8), Math.floor(m.to / 8) - Math.floor(m.from / 8));
      const grande = caps.some((c) => VALOR[c.ch.toLowerCase()] >= 5);
      anim = { movs, caps, prom: depois[m.to] !== ch ? depois[m.to] : null, vis: antes.slice(), t: 0, dur: Math.min(0.62, 0.26 + dist * 0.05) * (grande ? 1.5 : 1), porMim, m, antes, impacto: false, fim: 0, grande, salto: ch.toLowerCase() === 'n' };
    }
    function impacto(l) {
      const a = anim;
      a.impacto = true;
      const [cx, cy] = centro(l, a.m.to);
      if (a.caps.length) {
        const c = a.caps[0], tipo = c.ch.toLowerCase(), [kx, ky] = centro(l, c.casa), clara = c.ch !== tipo, pal = clara ? PAL_CLARA : PAL_ESCURA;
        const dirx = Math.sign((a.m.to % 8) - (a.m.from % 8)) || (Math.random() < 0.5 ? -1 : 1), e = l.esc, x0 = kx - 6 * e, y0 = ky - 6 * e, forte = a.grande ? 1.5 : 1;
        // os estilhaços: os próprios pixels da peça capturada, voando para longe do atacante
        PECA[tipo].forEach((row, j) => { for (let i = 0; i < 12; i++) { const v = row[i]; if (v === '.') continue;
          fx.parts.push({ x: x0 + i * e, y: y0 + j * e, vx: (dirx * (40 + Math.random() * 70) + (i - 6) * 9) * forte, vy: (-60 - Math.random() * 90 + (j - 6) * 6) * forte, g: 320, t: 0, vida: 0.55 + Math.random() * 0.45, s: e, cor: pal[v] }); } });
        for (let i = 0; i < 10; i++) { const an = (i / 10) * Math.PI * 2; fx.parts.push({ x: kx, y: ky, vx: Math.cos(an) * 110 * forte, vy: Math.sin(an) * 110 * forte, g: 0, t: 0, vida: 0.22, s: 1, cor: i % 2 ? '#ffffff' : '#ffd23a' }); }
        fx.ondas.push({ x: kx, y: ky, t: 0, dur: 0.38, max: l.q * (a.grande ? 2.2 : 1.4), cor: a.porMim ? '#ffd23a' : '#ff5a4a' });
        if (a.grande) fx.ondas.push({ x: kx, y: ky, t: -0.08, dur: 0.45, max: l.q * 3, cor: '#ffffff' });
        fx.flash.push({ casa: c.casa, t: 0, dur: 0.12 });
        pare = a.grande ? 0.16 : 0.09; // (o congela do impacto)
        M().tremer(a.grande ? 0.4 : 0.22);
        M().som('bote');
        const nome = NOME_CAP[tipo] || 'A PEÇA', txt = a.porMim ? (a.grande ? nome.split(' ')[1] + ' CAPTURADA!' : 'PEGOU ' + nome + '!') : 'PERDEU ' + nome + '!';
        const fe = a.grande && l.W >= 300 ? 2 : 1, meia = Math.ceil(txt.length * 6 * fe / 2) + 3;
        const tx = Math.max(meia, Math.min(l.W - meia, kx)), ty = Math.max(l.by + 4, ky - l.q * 0.7);
        if (a.porMim) {
          capT.push(t + pare);
          rafaTreme = 0.5;
          M().flutua(txt, tx, ty, M().COR.amarelo, fe);
        } else M().flutua(txt, tx, ty, M().COR.vermelhoC, fe);
      } else {
        // pousou: a poeirinha e o "toc"
        for (let i = 0; i < 6; i++) fx.parts.push({ x: cx + (i - 2.5) * 2, y: cy + l.q * 0.35, vx: (i - 2.5) * 14, vy: -15 - Math.random() * 15, g: 60, t: 0, vida: 0.3, s: 1, cor: '#e9d9b8' });
        M().som('pega');
      }
      if (a.prom) { // a promoção: um facho de luz sobe da casa
        fx.raios = { x: cx, y: cy, t: 0, dur: 0.6, prom: true };
        M().flutua('VIROU DAMA!', Math.max(36, Math.min(l.W - 36, cx)), Math.max(l.by + 4, cy - l.q), M().COR.amarelo, 1);
      }
    }
    // um lance aplicado (depois da encenação): pontos (captura = acerto; perder peça = erro), xeque, fim
    function depoisDoLance(antes, porMim, casa) {
      const l = lay(), [cx, cy] = centro(l, casa);
      const perdeuRafa = contar(antes, 'b') - contar(estado.board, 'b'), perdiEu = contar(antes, 'w') - contar(estado.board, 'w');
      if (porMim && perdeuRafa > 0) { J().acerto(cx, cy, { base: 100 }); fala(['Ah, não! Minha peça!', 'Não vi essa...', 'Você está forte hoje!'][lances % 3], 'preocupada', 2); }
      if (!porMim && perdiEu > 0) { J().erro(cx, cy, null); fala(['Peguei! Hehe.', 'Essa foi minha!', 'Cuidado com as suas peças!'][lances % 3], 'feliz', 2); }
      const s = L.situacao(estado);
      if (s.fim) {
        fimT = 0;
        if (s.resultado === 'xeque-mate') {
          const rei = estado.board.indexOf(s.vencedor === 'w' ? 'k' : 'K');
          queda = { casa: rei, t: 0, ch: s.vencedor === 'w' ? 'k' : 'K' };
          if (s.vencedor === 'w') {
            const vrei = estado.board.indexOf('K'), [vx, vy] = centro(l, vrei);
            fx.raios = { x: vx, y: vy, t: 0, dur: 2.2 };
            M().banner('XEQUE-MATE!', M().COR.verde, 2); fala('Xeque-mate! Você venceu.', 'preocupada', 2.4);
          } else { M().banner('XEQUE-MATE', M().COR.azul, 2); fala('Xeque-mate! Desta vez eu venci.', 'feliz', 2.4); }
          M().tremer(0.45);
        } else { M().banner('EMPATE', M().COR.azul, 1.8); fala(s.resultado === 'afogamento' ? 'Afogamento: empatamos!' : 'Empatamos!', 'fala', 2.4); }
      } else if (s.xeque) {
        const rei = estado.board.indexOf(s.turno === 'w' ? 'K' : 'k'), [rx, ry] = centro(l, rei);
        fx.ondas.push({ x: rx, y: ry, t: 0, dur: 0.5, max: l.q * 1.8, cor: '#ff3b3b' }, { x: rx, y: ry, t: -0.15, dur: 0.5, max: l.q * 1.8, cor: '#ff3b3b' });
        M().flutua('XEQUE!', l.bx + l.lado / 2, l.by + l.lado / 2, s.turno === 'w' ? M().COR.vermelhoC : '#ffb25a', l.W >= 300 ? 2 : 1);
        M().tremer(0.18);
        if (s.turno === 'w') fala('Xeque! Proteja o seu rei.', 'feliz', 2);
      }
    }
    function termina() {
      const a = anim; anim = null;
      depoisDoLance(a.antes, a.porMim, a.m.to);
      if (a.porMim && fimT < 0) pensa = 0;
    }

    function joga(m, porMim) {
      const antes = estado.board.slice();
      estado = L.jogar(estado, m); ultimo = m;
      if (porMim) lances++;
      encena(antes, m, porMim);
    }

    const tela = {
      titulo: 'Xadrez · contra o Rafa', tituloCurto: ['Xadrez'], pontos: true, guiaNaCena: true,
      entrar() {
        if (estado) return;
        J().dificuldade = 'normal';
        estado = L.novaPartida();
        ui = P.partida({ grupo: 'xadrez', id: 'partida', tempoAlvo: 600, icone: 'peao', texto: 'Sua vez: mova uma peça',
          faixa: () => {
            const eu = contar(estado.board, 'w'), ele = contar(estado.board, 'b');
            return { look: Ef().LOOKS.rafa, humor: pensa >= 0 ? 'fala' : ele < eu ? 'preocupada' : 'feliz', nome: M().W < 260 ? 'Rafa' : 'Rafa · peças escuras', sub: 'Lance ' + estado.fullmove,
              direita: 'Você ' + eu + ' × ' + ele + ' Rafa', corDireita: '#ffe08a' };
          } });
        fala('Boa sorte! Você começa.', 'fala', 2.2);
        const l = lay(); M().dica(l.bx + 4 * l.q + l.q / 2, l.by + 6 * l.q + l.q / 2, 'xadrez-peca');
      },
      ajuda() {
        const m = L.legalMovimentos(estado).find(() => true); if (!m) return;
        const l = lay(); M().dica(l.bx + (m.from % 8) * l.q + l.q / 2, l.by + Math.floor(m.from / 8) * l.q + l.q / 2);
        fala('Toque numa peça sua: as casas para onde ela pode ir ficam marcadas.', 'fala', 3);
      },
      update(dt) {
        t += dt;
        if (!estado) return;
        if (pare > 0) { pare -= dt; return; } // (o impacto congela tudo por um instante)
        rafaTreme = Math.max(0, rafaTreme - dt);
        for (const p of fx.parts) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
        fx.parts = fx.parts.filter((p) => p.t < p.vida);
        for (const o of fx.ondas) o.t += dt; fx.ondas = fx.ondas.filter((o) => o.t < o.dur);
        for (const f of fx.flash) f.t += dt; fx.flash = fx.flash.filter((f) => f.t < f.dur);
        if (fx.raios) { fx.raios.t += dt; if (fx.raios.t > fx.raios.dur) fx.raios = null; }
        if (queda) queda.t += dt;
        if (anim) {
          // a dama/torre capturada: a chegada em câmera lenta
          const lenta = anim.grande && anim.t / anim.dur > 0.6 && !anim.impacto ? 0.45 : 1;
          anim.t += dt * lenta;
          if (!anim.impacto && anim.t >= anim.dur) impacto(lay());
          if (anim.impacto) { anim.fim += dt; if (anim.fim > (anim.caps.length ? 0.3 : 0.08)) termina(); }
          missao();
          return;
        }
        if (fimT >= 0) { fimT += dt; if (fimT > 3 && fimT < 9) { fimT = 9; M().ir(resultado(estado)); } return; }
        if (pensa >= 0) {
          pensa += dt;
          if (pensa > 0.55) { pensa = -1; const m = L.escolherJogadaNPC(estado); if (m) joga(m, false); }
        }
        missao();
      },
      draw(g) {
        const l = lay(), R = M().R, C = M().COR;
        Ef().ginasio(g, 0, l.top, l.W, l.H - l.top, l.H - 4, t, { degraus: 8 });
        // a penumbra: o ginásio escurece em pontilhado e só o tabuleiro fica na luz; a poeira flutua na luz
        g.globalAlpha = 0.45; R(g, 0, l.top, l.W, l.H - l.top, '#06180f'); g.globalAlpha = 1;
        for (let i = 0; i < 14; i++) { const h = Math.sin(i * 91.7) * 43758.5; const r = h - Math.floor(h); const px = Math.round((r * l.W + t * (3 + i % 4)) % l.W), py = Math.round(l.H - ((t * (5 + (i % 3) * 2) + r * 300) % (l.H - l.top))); R(g, px, py, 1, 1, i % 3 ? '#cdb58a' : '#fff3c8'); }
        // a mesa (com a borda acesa)
        R(g, l.bx - 5, l.by - 5, l.lado + 10, l.lado + 10, '#062016'); R(g, l.bx - 4, l.by - 4, l.lado + 8, l.lado + 8, '#8f440c'); R(g, l.bx - 3, l.by - 3, l.lado + 6, l.lado + 6, '#ec7a1c'); R(g, l.bx - 3, l.by - 3, l.lado + 6, 1, '#ffb25a');
        R(g, l.bx - 1, l.by - 1, l.lado + 2, l.lado + 2, C.contorno);
        const s = estado ? L.situacao(estado) : null, vb = anim ? anim.vis : estado.board, esc = l.esc, off = Math.floor((l.q - 12 * esc) / 2);
        const escondida = (i) => (anim && (anim.movs.some((v) => v.de === i) || (anim.impacto && anim.caps.some((c) => c.casa === i)))) || (queda && queda.casa === i);
        for (let i = 0; i < 64; i++) {
          const x = l.bx + (i % 8) * l.q, y = l.by + Math.floor(i / 8) * l.q, clara = ((i % 8) + Math.floor(i / 8)) % 2 === 0;
          R(g, x, y, l.q, l.q, clara ? '#f3ead2' : '#2f7a55');
          R(g, x, y, l.q, 1, clara ? '#fbf4e2' : '#3c8f66');
          if (ultimo && !anim && (ultimo.from === i || ultimo.to === i)) { g.globalAlpha = 0.35; R(g, x, y, l.q, l.q, '#ffd23a'); g.globalAlpha = 1; }
          const p = vb[i];
          if (s && s.xeque && !anim && p && p === (s.turno === 'w' ? 'K' : 'k')) { g.globalAlpha = Math.floor(t * 4) % 2 ? 0.65 : 0.35; R(g, x, y, l.q, l.q, '#d8433b'); g.globalAlpha = 1; }
          if (sel === i) { for (const [a, b, c, d] of [[x, y, l.q, 1], [x, y + l.q - 1, l.q, 1], [x, y, 1, l.q], [x + l.q - 1, y, 1, l.q]]) R(g, a, b, c, d, C.amarelo); }
          if (p && p !== '.' && !escondida(i)) {
            const flut = sel === i ? 2 + Math.round(Math.sin(t * 6)) : 0;
            if (flut) R(g, x + off + 2 * esc, y + off + 11 * esc, 8 * esc, esc, 'rgba(0,0,0,0.3)');
            peca(g, p, x + off, y + off - flut, esc);
          }
          if (!anim && alvos.some((m) => m.to === i)) {
            const cap = p && p !== '.', pul = Math.floor(t * 3) % 2;
            if (cap) { const c2 = pul ? '#ff5a4a' : '#ffd23a'; R(g, x, y, 3, 1, c2); R(g, x, y, 1, 3, c2); R(g, x + l.q - 3, y, 3, 1, c2); R(g, x + l.q - 1, y, 1, 3, c2); R(g, x, y + l.q - 1, 3, 1, c2); R(g, x, y + l.q - 3, 1, 3, c2); R(g, x + l.q - 3, y + l.q - 1, 3, 1, c2); R(g, x + l.q - 1, y + l.q - 3, 1, 3, c2); }
            else { const d = Math.max(2, Math.round(l.q / 5)) + pul; R(g, x + Math.round((l.q - d) / 2), y + Math.round((l.q - d) / 2), d, d, '#ec7a1c'); }
          }
        }
        // o clarão da casa atingida
        for (const f of fx.flash) { const x = l.bx + (f.casa % 8) * l.q, y = l.by + Math.floor(f.casa / 8) * l.q; R(g, x, y, l.q, l.q, f.t < f.dur / 2 ? '#ffffff' : '#ffe9a0'); }
        // as peças em movimento: deslizam num arco (o cavalo salta mais alto), com a sombra no tabuleiro
        if (anim) for (const v of anim.movs) {
          const k = anim.impacto ? 1 : Math.min(1, anim.t / anim.dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          const [ax, ay] = centro(l, v.de), [bx2, by2] = centro(l, v.para), x = ax + (bx2 - ax) * e, y = ay + (by2 - ay) * e;
          const alto = Math.round(Math.sin(Math.PI * k) * l.q * (anim.salto && v.ch === anim.movs[0].ch ? 0.75 : 0.3));
          R(g, Math.round(x - 4 * esc), Math.round(y + 5 * esc), 8 * esc, esc, 'rgba(0,0,0,0.35)');
          peca(g, anim.impacto && anim.prom && v === anim.movs[0] ? anim.prom : v.ch, Math.round(x - 6 * esc), Math.round(y - 6 * esc - alto), esc);
        }
        // o rei derrotado: balança e tomba (giro de 90°, sempre nítido)
        if (queda) {
          const [qx, qy] = centro(l, queda.casa), w = 12 * esc;
          if (queda.t < 0.6) peca(g, queda.ch, Math.round(qx - w / 2 + (Math.floor(queda.t * 20) % 2 ? 1 : -1)), Math.round(qy - w / 2), esc);
          else { g.save(); g.translate(Math.round(qx), Math.round(qy + 2 * esc)); g.rotate(Math.PI / 2); g.drawImage(M().spr('ef-peca-' + queda.ch + esc, w, w, () => {}), -w / 2, -w / 2); g.restore(); }
          if (queda.t >= 0.6 && !queda.poeira) { queda.poeira = true; for (let i = 0; i < 10; i++) fx.parts.push({ x: qx + (i - 5) * 2, y: qy + 4 * esc, vx: (i - 5) * 16, vy: -20 - Math.random() * 25, g: 80, t: 0, vida: 0.5, s: 1, cor: '#e9d9b8' }); M().som('bote'); }
        }
        // as ondas de choque (anéis quadrados de pixels) e os raios da vitória
        for (const o of fx.ondas) {
          if (o.t < 0) continue;
          const k = o.t / o.dur, r = Math.round(o.max * (1 - (1 - k) * (1 - k))), x = Math.round(o.x), y = Math.round(o.y), w = k < 0.5 ? 2 : 1;
          for (let i = -r; i <= r; i += 2) { R(g, x + i, y - r, 1, w, o.cor); R(g, x + i, y + r, 1, w, o.cor); R(g, x - r, y + i, w, 1, o.cor); R(g, x + r, y + i, w, 1, o.cor); }
        }
        if (fx.raios) {
          const k = fx.raios.t / fx.raios.dur, n = fx.raios.prom ? 1 : 12;
          if (fx.raios.prom) { const h = Math.round(l.q * 3 * Math.sin(Math.PI * k)); R(g, Math.round(fx.raios.x) - 2, Math.round(fx.raios.y) - h, 4, h, '#fff3b0'); R(g, Math.round(fx.raios.x) - 1, Math.round(fx.raios.y) - h, 2, h, '#ffffff'); }
          else for (let i = 0; i < n; i++) {
            const an = (i / n) * Math.PI * 2 + t * 0.8, L0 = l.q * 0.7, L1 = L0 + l.q * 2.2 * Math.min(1, k * 3);
            for (let d = L0; d < L1; d += 2) R(g, Math.round(fx.raios.x + Math.cos(an) * d), Math.round(fx.raios.y + Math.sin(an) * d), 1, 1, i % 2 ? '#ffd23a' : '#fff3b0');
          }
        }
        for (const p of fx.parts) { const k = p.t / p.vida, sz = k > 0.7 ? Math.max(1, p.s - 1) : p.s; R(g, Math.round(p.x), Math.round(p.y), sz, sz, p.cor); }
        // as letras das colunas (só cabem com casas grandes)
        if (l.q >= 18) for (let k = 0; k < 8; k++) { M().escreve(g, 'abcdefgh'[k], l.bx + k * l.q + 2, l.by + l.lado - 9, k % 2 ? '#f3ead2' : '#2f7a55'); }
        // o PAINEL do Rafa: ele (treme quando perde uma peça), o nome e as peças que você pegou (caem pulando)
        const [px0, py0, pw0, ph0] = l.pain;
        if (pw0 > 40 && ph0 > 26) {
          const tr = rafaTreme > 0 ? (Math.floor(t * 30) % 2 ? 1 : -1) : 0;
          const pw = Math.min(pw0, l.emPe ? 260 : 150), ph = Math.min(ph0, l.emPe ? 110 : l.lado), px = Math.round(px0 + (pw0 - pw) / 2), py = l.emPe ? py0 : Math.round(l.by + (l.lado - ph) / 2);
          M().caixa(g, px, py, pw, ph, C.creme);
          if (DL.Arte && DL.Arte.brasao && pw >= 80 && ph >= 30) DL.Arte.brasao(g, px + pw - 21, py + 6, 1, '#0b5a3c'); // (o brasão da Serra Dourada)
          const e = ph >= 96 && !l.emPe ? 2 : 1, rx = (l.emPe ? px + 22 : px + Math.round(pw / 2)) + tr, ry = py + 8 + 29 * e, curto = ph < 44;
          const humor = rafaTreme > 0 ? 'preocupada' : pensa >= 0 ? 'fala' : 'feliz';
          if (curto) {
            R(g, px + 4, py + 4, 18, 17, Px().K); M().R(g, px + 5, py + 5, 16, 15, '#cde9e4'); Px().rosto(g, Ef().LOOKS.rafa, px + 5 + tr, py + 5, 1, humor, t);
          } else {
            R(g, rx - 14 * e, ry - 2, 28 * e, 3, '#ec7a1c'); R(g, rx - 14 * e, ry + 1, 28 * e, 1, '#8f440c');
            Px().boneco(g, Ef().LOOKS.rafa, rx, ry - 2, { dir: 'down', esc: e, sombra: false, estado: rafaTreme > 0 ? 'preocupado' : pensa >= 0 ? 'fala' : fimT >= 0 && L.situacao(estado).vencedor === 'b' ? 'comemora' : 'parado', t });
          }
          const tx = curto ? px + 26 : l.emPe ? px + 44 : px + 6, ty = curto ? py + 4 : l.emPe ? py + 8 : ry + 6;
          M().escreve(g, 'Rafa', l.emPe || curto ? tx : px + pw / 2, ty, C.tinta, { alinha: l.emPe || curto ? 'e' : 'c' });
          const tem = {}, ini = { q: 1, r: 2, b: 2, n: 2, p: 8 }, caps = [];
          vb.forEach((p) => { if (p !== '.') tem[p] = (tem[p] || 0) + 1; });
          if (anim && anim.impacto && anim.porMim) for (const c of anim.caps) tem[c.ch] = (tem[c.ch] || 1) - 1;
          for (const k in ini) for (let n = tem[k] || 0; n < ini[k]; n++) caps.push(k);
          const cy0 = ty + 12, cab = Math.max(1, Math.floor((px + pw - 6 - tx) / 11));
          M().escreve(g, caps.length ? 'Você pegou:' : 'Nada pego ainda', tx, cy0, C.cinzaE);
          const novo = capT.length ? capT[capT.length - 1] : -9;
          caps.forEach((k, i) => {
            const yy = cy0 + 10 + Math.floor(i / cab) * 12; if (yy + 12 > py + ph - 2) return;
            const ida = i === caps.length - 1 ? (t - novo) / 0.35 : 1, cai = ida < 1 ? Math.round(-14 * (1 - ida) + Math.abs(Math.sin(ida * Math.PI * 2)) * -3 * (1 - ida)) : 0;
            if (ida >= 0) peca(g, k, tx + (i % cab) * 11 - 1, yy + cai, 1);
          });
          if (ui && ui.guia) ui.guia.draw(g, l.emPe ? [Math.min(l.W - 70, rx + 80), py + 46] : [rx, py + 4]);
        }
        if (ui) ui.missao.draw(g);
      },
      toque(tipo, x, y) {
        if (tipo !== 'down' || !estado || fimT >= 0 || pensa >= 0 || anim || estado.turn !== 'w') return;
        const l = lay();
        if (x < l.bx || y < l.by || x >= l.bx + l.lado || y >= l.by + l.lado) { sel = null; alvos = []; return; }
        const casa = Math.floor((y - l.by) / l.q) * 8 + Math.floor((x - l.bx) / l.q);
        const escolha = sel === null ? null : alvos.find((m) => m.to === casa);
        if (escolha) { sel = null; alvos = []; joga(escolha, true); return; }
        const p = estado.board[casa];
        if (p !== '.' && p === p.toUpperCase()) {
          sel = casa; alvos = L.legalMovimentos(estado).filter((m) => m.from === casa);
          M().som('clique');
          if (!alvos.length) fala('O ' + NOMES[p.toLowerCase()] + ' não tem para onde ir agora.', 'fala', 2);
        } else { sel = null; alvos = []; }
      },
      _teste: { estado: () => estado, lay: () => lay(), toca: (casa) => { const l = lay(); tela.toque('down', l.bx + (casa % 8) * l.q + l.q / 2, l.by + Math.floor(casa / 8) * l.q + l.q / 2); }, rafa: () => pensa, anim: () => anim, posicao: (fen) => { estado = L.deFEN(fen); sel = null; alvos = []; anim = null; } }, // (para testes)
    };
    return tela;
  }

  /* ---------------------------------------------------------------- o fim */
  function resultado(estado) {
    const s = L.situacao(estado), venceu = s.resultado === 'xeque-mate' && s.vencedor === 'w', minhas = contar(estado.board, 'w'), guardou = minhas >= 12;
    const txt = venceu ? 'venceu!' : s.vencedor === 'b' ? 'perdeu' : 'empate';
    return DL.Padrao.resultado({
      titulo: 'Xadrez · contra o Rafa', grupo: 'xadrez', id: 'partida', tempoAlvo: 600,
      estrelas: 1 + (venceu ? 1 : 0) + (guardou ? 1 : 0),
      linhas: [
        { icone: 'peao', nome: 'Lances', valor: String(estado.fullmove), ok: true, bonus: 0 },
        { icone: 'rei', nome: 'Resultado', valor: txt, ok: venceu, bonus: venceu ? 300 : 0 },
        { icone: 'coracao', nome: 'Peças salvas', valor: minhas + ' de 16', ok: guardou, bonus: guardou ? 300 : 0 },
      ],
      deNovo: () => M().ir(telaPartida()),
      voltar: () => M().fechar(), voltarRotulo: 'Voltar à quadra',
    });
  }

  /* ---------------------------------------------------------------- entrada (a mesma de antes) */
  function abrir(game) {
    if (!L) throw new Error('A lógica do xadrez não carregou.');
    if (aberto) return;
    jogo = game || DL.game || null;
    if (!jogo) throw new Error('O jogo não está disponível para iniciar o xadrez.');
    const cadeira = jogo.world && jogo.world.byId && jogo.world.byId['XADREZ-CADEIRA-JOGADOR'];
    if (!cadeira || !jogo.player || jogo.player.sitting !== cadeira) throw new Error('Sente-se na cadeira do jogador antes de iniciar o xadrez.');
    if (!M() || !DL.Padrao || !Ef()) throw new Error('A moldura dos minigames não carregou.');
    bloqueioAnterior = !!jogo.locked;
    aberto = true;
    const g0 = jogo;
    DL.Padrao.abrir(jogo, DL.XadrezTutorial && !viuTutorial() ? telaTutorial(true) : abertura(), perfil(), () => {
      aberto = false;
      // levanta da cadeira, como antes
      if (g0.player && g0.player.sitting && typeof g0.stand === 'function') g0.stand();
      g0.locked = bloqueioAnterior;
      jogo = null;
    }, { tema: 'serra', cheia: true });
  }
  function fechar() { if (aberto && M().aberto()) M().fechar(); aberto = false; }

  DL.Xadrez = Object.freeze({ abrir, fechar, aberto: () => aberto, arte: Object.freeze({ peca }) }); // (arte: o tutorial usa as mesmas peças)
})();
