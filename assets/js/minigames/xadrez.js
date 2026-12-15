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
        { rotulo: 'Como jogar', icone: 'livro', acao: () => comoJogar(null) },
        { rotulo: 'Voltar', icone: 'voltar', cor: M().COR.creme, acao: () => M().fechar() },
      ]),
    });
  }
  function cartaz(g, x, y, w, h, t) {
    const R = M().R, q = Math.max(6, Math.floor(Math.min(w, h) / 4));
    R(g, x, y, w, h, '#8a6a5a');
    const bx = Math.round(x + w / 2 - q * 2), by = Math.round(y + h / 2 - q * 2);
    for (let i = 0; i < 16; i++) R(g, bx + (i % 4) * q, by + Math.floor(i / 4) * q, q, q, ((i % 4) + Math.floor(i / 4)) % 2 ? '#b07a4a' : '#f0d9a8');
    const e = 1;
    peca(g, 'K', bx + q * 2 + (q - 12) / 2, by + q * 3 + (q - 12) / 2 - Math.round(Math.abs(Math.sin(t * 2)) * 2), e);
    peca(g, 'k', bx + q + (q - 12) / 2, by + (q - 12) / 2, e);
  }

  /* ---------------------------------------------------------------- instruções */
  function comoJogar(depois) {
    DL.Padrao.comoJogar([
      { titulo: 'COMO JOGAR', texto: 'Toque numa peça clara e depois na casa de destino. As casas possíveis ficam marcadas.', desenho: (g, cx, cy) => { peca(g, 'N', cx - 18, cy - 10, 1); peca(g, 'P', cx + 4, cy - 10, 1); } },
      { titulo: 'O OBJETIVO', texto: 'Dê xeque-mate no rei do Rafa. O peão que chega ao fim vira dama.', botao: depois ? 'Jogar!' : 'Entendi' },
    ], depois);
  }
  function comecar() {
    const vai = () => M().ir(telaPartida());
    if (DL.Padrao.primeiraVez(perfil(), 'comoJogar')) comoJogar(vai); else vai();
  }

  /* ---------------------------------------------------------------- a partida */
  function telaPartida() {
    const P = DL.Padrao;
    let estado = null, ui = null, t = 0, sel = null, alvos = [], pensa = -1, fimT = -1, ultimo = null, lances = 0;

    // o tabuleiro: deitado, à esquerda e o Rafa ao lado; em pé, em cima e o Rafa embaixo
    function lay() {
      const W = M().W, H = M().H, top = J().topo(), emPe = M().emPe();
      const q = emPe ? Math.max(12, Math.floor(Math.min(W - 12, (H - top - 44)) / 8)) : Math.floor(Math.min(H - top - 8, W * 0.62) / 8);
      const lado = q * 8, bx = emPe ? Math.round((W - lado) / 2) : 6, by = top + (emPe ? 4 : Math.max(3, Math.round((H - top - lado) / 2)));
      const pain = emPe ? [6, by + lado + 6, W - 12, H - (by + lado + 6) - 6] : [bx + lado + 8, by, W - (bx + lado + 8) - 6, lado];
      return { W, H, top, q, lado, bx, by, emPe, pain, esc: Math.max(1, Math.floor(q / 12)) };
    }
    const fala = (texto, humor, dur) => { if (ui && ui.guia) ui.guia.fala(texto, humor, dur); };
    function missao() {
      const s = L.situacao(estado);
      if (s.fim) return;
      ui.missao.set(s.xeque && s.turno === 'w' ? 'rei' : 'peao', pensa >= 0 ? 'Rafa está pensando...' : s.xeque ? 'Xeque! Proteja o rei' : sel !== null ? 'Toque no destino' : 'Sua vez: mova uma peça');
    }
    // um lance aplicado: pontos (captura = acerto; perder peça = erro), xeque, fim
    function depoisDoLance(antes, porMim, casa) {
      const l = lay(), cx = l.bx + (casa % 8) * l.q + l.q / 2, cy = l.by + Math.floor(casa / 8) * l.q + l.q / 2;
      const perdeuRafa = contar(antes, 'b') - contar(estado.board, 'b'), perdiEu = contar(antes, 'w') - contar(estado.board, 'w');
      if (porMim && perdeuRafa > 0) { J().acerto(cx, cy, { base: 100 }); fala(['Boa captura!', 'Ah, minha peça!', 'Não vi essa...'][lances % 3], 'preocupada', 2); }
      else if (porMim) M().som('pega');
      if (!porMim && perdiEu > 0) { J().erro(cx, cy, null); fala('Peguei uma peça sua!', 'feliz', 2); }
      const s = L.situacao(estado);
      if (s.fim) {
        fimT = 0;
        if (s.resultado === 'xeque-mate') {
          if (s.vencedor === 'w') { M().banner('XEQUE-MATE!', M().COR.verde, 1.8); fala('Xeque-mate! Você venceu.', 'preocupada', 2.4); }
          else { M().banner('XEQUE-MATE', M().COR.azul, 1.8); fala('Xeque-mate! Desta vez eu venci.', 'feliz', 2.4); }
        } else { M().banner('EMPATE', M().COR.azul, 1.8); fala(s.resultado === 'afogamento' ? 'Afogamento: empatamos!' : 'Empatamos!', 'fala', 2.4); }
      } else if (s.xeque) M().flutua('XEQUE!', l.bx + l.lado / 2, l.by + 10, M().COR.vermelhoC, 2);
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
        // mostra uma peça que pode andar (a primeira com lance legal)
        const m = L.legalMovimentos(estado).find(() => true); if (!m) return;
        const l = lay(); M().dica(l.bx + (m.from % 8) * l.q + l.q / 2, l.by + Math.floor(m.from / 8) * l.q + l.q / 2);
        fala('Toque numa peça sua: as casas para onde ela pode ir ficam marcadas.', 'fala', 3);
      },
      update(dt) {
        t += dt;
        if (!estado) return;
        if (fimT >= 0) { fimT += dt; if (fimT > 2 && fimT < 9) { fimT = 9; M().ir(resultado(estado)); } return; }
        if (pensa >= 0) {
          pensa += dt;
          if (pensa > 0.55) {
            pensa = -1;
            const antes = estado.board.slice(), m = L.escolherJogadaNPC(estado);
            if (m) { estado = L.jogar(estado, m); ultimo = m; depoisDoLance(antes, false, m.to); }
          }
        }
        missao();
      },
      draw(g) {
        const l = lay(), R = M().R, C = M().COR;
        Ef().ginasio(g, 0, l.top, l.W, l.H - l.top, l.H - 4, t, { degraus: 8 });
        // a mesa
        R(g, l.bx - 4, l.by - 4, l.lado + 8, l.lado + 8, '#5c3a24'); R(g, l.bx - 3, l.by - 3, l.lado + 6, l.lado + 6, '#86512e');
        R(g, l.bx - 1, l.by - 1, l.lado + 2, l.lado + 2, C.contorno);
        const s = estado ? L.situacao(estado) : null;
        for (let i = 0; i < 64; i++) {
          const x = l.bx + (i % 8) * l.q, y = l.by + Math.floor(i / 8) * l.q, clara = ((i % 8) + Math.floor(i / 8)) % 2 === 0;
          R(g, x, y, l.q, l.q, clara ? '#f0d9a8' : '#b07a4a');
          if (ultimo && (ultimo.from === i || ultimo.to === i)) { g.globalAlpha = 0.35; R(g, x, y, l.q, l.q, '#ffd23a'); g.globalAlpha = 1; }
          const p = estado && estado.board[i];
          if (s && s.xeque && p && p === (s.turno === 'w' ? 'K' : 'k')) { g.globalAlpha = Math.floor(t * 4) % 2 ? 0.6 : 0.35; R(g, x, y, l.q, l.q, '#d8433b'); g.globalAlpha = 1; }
          if (sel === i) { R(g, x, y, l.q, 1, C.amarelo); R(g, x, y + l.q - 1, l.q, 1, C.amarelo); R(g, x, y, 1, l.q, C.amarelo); R(g, x + l.q - 1, y, 1, l.q, C.amarelo); R(g, x + 1, y + 1, l.q - 2, 1, C.amarelo); R(g, x + 1, y + l.q - 2, l.q - 2, 1, C.amarelo); }
          if (p && p !== '.') peca(g, p, x + Math.floor((l.q - 12 * l.esc) / 2), y + Math.floor((l.q - 12 * l.esc) / 2) - (sel === i ? 1 : 0), l.esc);
          if (alvos.some((m) => m.to === i)) {
            const cap = p && p !== '.';
            if (cap) { const c2 = '#3fae5a'; R(g, x, y, 3, 1, c2); R(g, x, y, 1, 3, c2); R(g, x + l.q - 3, y, 3, 1, c2); R(g, x + l.q - 1, y, 1, 3, c2); R(g, x, y + l.q - 1, 3, 1, c2); R(g, x, y + l.q - 3, 1, 3, c2); R(g, x + l.q - 3, y + l.q - 1, 3, 1, c2); R(g, x + l.q - 1, y + l.q - 3, 1, 3, c2); }
            else { const d = Math.max(2, Math.round(l.q / 5)); R(g, x + Math.round((l.q - d) / 2), y + Math.round((l.q - d) / 2), d, d, '#257a3b'); }
          }
        }
        // as letras e números das casas (só cabem com casas grandes)
        if (l.q >= 18) for (let k = 0; k < 8; k++) { M().escreve(g, 'abcdefgh'[k], l.bx + k * l.q + 2, l.by + l.lado - 9, k % 2 ? '#f0d9a8' : '#b07a4a'); }
        // o PAINEL do Rafa (caixa creme ao lado do tabuleiro; em pé, embaixo): ele, o nome e as peças que você pegou
        const [px0, py0, pw0, ph0] = l.pain;
        if (pw0 > 40 && ph0 > 26) {
          const pw = Math.min(pw0, l.emPe ? 260 : 150), ph = Math.min(ph0, l.emPe ? 110 : l.lado), px = Math.round(px0 + (pw0 - pw) / 2), py = l.emPe ? py0 : Math.round(l.by + (l.lado - ph) / 2);
          M().caixa(g, px, py, pw, ph, C.creme);
          const e = ph >= 96 && !l.emPe ? 2 : 1, rx = l.emPe ? px + 22 : px + Math.round(pw / 2), ry = py + 8 + 29 * e, curto = ph < 44;
          if (curto) { // (pouco espaço: só o rosto dele)
            R(g, px + 4, py + 4, 18, 17, Px().K); M().R(g, px + 5, py + 5, 16, 15, '#cde9e4'); Px().rosto(g, Ef().LOOKS.rafa, px + 5, py + 5, 1, pensa >= 0 ? 'fala' : 'feliz', t);
          } else {
            R(g, rx - 14 * e, ry - 2, 28 * e, 3, '#86512e'); // (o tampo da mesa na frente dele)
            Px().boneco(g, Ef().LOOKS.rafa, rx, ry - 2, { dir: 'down', esc: e, sombra: false, estado: pensa >= 0 ? 'fala' : fimT >= 0 && L.situacao(estado).vencedor === 'b' ? 'comemora' : 'parado', t });
          }
          const tx = curto ? px + 26 : l.emPe ? px + 44 : px + 6, ty = curto ? py + 4 : l.emPe ? py + 8 : ry + 6;
          M().escreve(g, 'Rafa', l.emPe || curto ? tx : px + pw / 2, ty, C.tinta, { alinha: l.emPe || curto ? 'e' : 'c' });
          // as peças do Rafa que você já pegou
          const tem = {}, ini = { q: 1, r: 2, b: 2, n: 2, p: 8 }, caps = [];
          estado.board.forEach((p) => { if (p !== '.') tem[p] = (tem[p] || 0) + 1; });
          for (const k in ini) for (let n = tem[k] || 0; n < ini[k]; n++) caps.push(k);
          const cy0 = ty + 12, cab = Math.max(1, Math.floor((px + pw - 6 - tx) / 11));
          M().escreve(g, caps.length ? 'Você pegou:' : 'Nada pego ainda', tx, cy0, C.cinzaE);
          caps.forEach((k, i) => { const yy = cy0 + 10 + Math.floor(i / cab) * 12; if (yy + 12 <= py + ph - 2) peca(g, k, tx + (i % cab) * 11 - 1, yy, 1); });
          if (ui && ui.guia) ui.guia.draw(g, l.emPe ? [Math.min(l.W - 70, rx + 80), py + 46] : [rx, py + 4]);
        }
        if (ui) ui.missao.draw(g);
      },
      toque(tipo, x, y) {
        if (tipo !== 'down' || !estado || fimT >= 0 || pensa >= 0 || estado.turn !== 'w') return;
        const l = lay();
        if (x < l.bx || y < l.by || x >= l.bx + l.lado || y >= l.by + l.lado) { sel = null; alvos = []; return; }
        const casa = Math.floor((y - l.by) / l.q) * 8 + Math.floor((x - l.bx) / l.q);
        const escolha = sel === null ? null : alvos.find((m) => m.to === casa);
        if (escolha) {
          const antes = estado.board.slice();
          estado = L.jogar(estado, escolha); ultimo = escolha; lances++;
          sel = null; alvos = [];
          depoisDoLance(antes, true, escolha.to);
          if (fimT < 0) pensa = 0;
          return;
        }
        const p = estado.board[casa];
        if (p !== '.' && p === p.toUpperCase()) {
          sel = casa; alvos = L.legalMovimentos(estado).filter((m) => m.from === casa);
          M().som('clique');
          if (!alvos.length) fala('O ' + NOMES[p.toLowerCase()] + ' não tem para onde ir agora.', 'fala', 2);
        } else { sel = null; alvos = []; }
      },
      _teste: { estado: () => estado, lay: () => lay(), toca: (casa) => { const l = lay(); tela.toque('down', l.bx + (casa % 8) * l.q + l.q / 2, l.by + Math.floor(casa / 8) * l.q + l.q / 2); }, rafa: () => pensa, posicao: (fen) => { estado = L.deFEN(fen); sel = null; alvos = []; } }, // (para testes)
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
    DL.Padrao.abrir(jogo, abertura(), perfil(), () => {
      aberto = false;
      // levanta da cadeira, como antes
      if (g0.player && g0.player.sitting && typeof g0.stand === 'function') g0.stand();
      g0.locked = bloqueioAnterior;
      jogo = null;
    });
  }
  function fechar() { if (aberto && M().aberto()) M().fechar(); aberto = false; }

  DL.Xadrez = Object.freeze({ abrir, fechar, aberto: () => aberto });
})();
