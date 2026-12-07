(function () {
  'use strict';

  const DL = window.DL || (window.DL = {});
  const L = DL.XadrezLogica;
  const PECAS = {
    K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙',
    k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟',
  };
  const NOMES = { k: 'rei', q: 'dama', r: 'torre', b: 'bispo', n: 'cavalo', p: 'peão' };
  let painel = null, tabuleiro = null, mensagem = null, jogo = null, estado = null;
  let selecionada = null, alvos = [], timerNPC = 0, focoAnterior = null, bloqueioAnterior = false;
  let fase = 'fechado';

  const HTML = `
    <div id="xadrezPanel" class="panel xadrez" role="dialog" aria-modal="true" aria-labelledby="xadrezTitulo">
      <section class="xadrez__box">
        <header class="xadrez__head">
          <div><span class="xadrez__eyebrow">Quadra de futsal · Mesa do canto</span><h2 id="xadrezTitulo">Desafio de xadrez</h2></div>
          <button type="button" class="xadrez__close" data-xadrez-close aria-label="Voltar à quadra">Fechar <kbd>Esc</kbd></button>
        </header>
        <p class="xadrez__status" data-xadrez-status aria-live="polite"></p>
        <div class="xadrez__board" data-xadrez-board role="grid" aria-label="Tabuleiro de xadrez"></div>
        <p class="xadrez__help">Você joga com as peças claras. Toque ou clique em uma peça e depois na casa de destino. Peões promovem automaticamente a dama.</p>
        <footer class="xadrez__actions">
          <button type="button" class="xadrez__restart" data-xadrez-restart>Nova partida</button>
          <button type="button" class="xadrez__back" data-xadrez-close>Voltar à quadra</button>
        </footer>
      </section>
    </div>`;

  function montar() {
    if (painel) return;
    document.body.insertAdjacentHTML('beforeend', HTML);
    painel = document.getElementById('xadrezPanel');
    tabuleiro = painel.querySelector('[data-xadrez-board]');
    mensagem = painel.querySelector('[data-xadrez-status]');
    for (let i = 0; i < 64; i++) {
      const casa = document.createElement('button');
      casa.type = 'button';
      casa.className = 'xadrez__square';
      casa.dataset.square = String(i);
      casa.setAttribute('role', 'gridcell');
      casa.addEventListener('click', () => clicarCasa(i));
      tabuleiro.appendChild(casa);
    }
    painel.querySelectorAll('[data-xadrez-close]').forEach((botao) => botao.addEventListener('click', fechar));
    painel.querySelector('[data-xadrez-restart]').addEventListener('click', novaPartida);
    painel.addEventListener('click', (ev) => { if (ev.target === painel) fechar(); });
  }

  function textoEstado() {
    const s = L.situacao(estado);
    if (s.fim) {
      if (s.resultado === 'xeque-mate') return s.vencedor === 'w' ? 'Xeque-mate! Você venceu.' : 'Xeque-mate! Rafa venceu.';
      if (s.resultado === 'afogamento') return 'Afogamento: a partida terminou empatada.';
      return 'Empate.';
    }
    if (fase === 'pensando') return 'Rafa está pensando...';
    if (s.xeque) return s.turno === 'w' ? 'Xeque! Sua vez.' : 'Xeque! Rafa está pensando...';
    return s.turno === 'w' ? 'Sua vez — você joga com as peças claras.' : 'Vez de Rafa.';
  }

  function renderizar() {
    if (!estado || !tabuleiro) return;
    const status = L.situacao(estado);
    mensagem.textContent = textoEstado();
    for (let i = 0; i < 64; i++) {
      const casa = tabuleiro.children[i], peca = estado.board[i], cor = peca === '.' ? '' : peca === peca.toUpperCase() ? 'w' : 'b';
      casa.textContent = peca === '.' ? '' : PECAS[peca];
      casa.classList.toggle('is-light', (Math.floor(i / 8) + i % 8) % 2 === 0);
      casa.classList.toggle('is-dark', (Math.floor(i / 8) + i % 8) % 2 !== 0);
      casa.classList.toggle('is-selected', selecionada === i);
      casa.classList.toggle('is-target', alvos.some((m) => m.to === i));
      casa.classList.toggle('is-white-piece', cor === 'w');
      casa.classList.toggle('is-black-piece', cor === 'b');
      const label = L.casaDoIndice(i);
      casa.setAttribute('aria-label', label + (peca === '.' ? ', vazia' : ', ' + (cor === 'w' ? 'peça clara, ' : 'peça escura, ') + NOMES[peca.toLowerCase()]));
      casa.disabled = fase === 'pensando' || fase === 'fechado' || status.fim;
      casa.setAttribute('aria-pressed', selecionada === i ? 'true' : 'false');
    }
  }

  function clicarCasa(casa) {
    if (fase !== 'jogo' || estado.turn !== 'w' || L.situacao(estado).fim) return;
    const escolha = selecionada === null ? null : alvos.find((m) => m.to === casa);
    if (escolha) {
      estado = L.jogar(estado, escolha);
      selecionada = null;
      alvos = [];
      if (L.situacao(estado).fim) {
        renderizar();
        return;
      }
      fase = 'pensando';
      renderizar();
      timerNPC = window.setTimeout(jogadaNPC, 350);
      return;
    }
    const peca = estado.board[casa];
    if (peca !== '.' && peca === peca.toUpperCase()) {
      selecionada = casa;
      alvos = L.legalMovimentos(estado).filter((m) => m.from === casa);
    } else {
      selecionada = null;
      alvos = [];
    }
    renderizar();
  }

  function jogadaNPC() {
    timerNPC = 0;
    if (fase !== 'pensando' || !estado || estado.turn !== 'b') return;
    const move = L.escolherJogadaNPC(estado);
    if (move) estado = L.jogar(estado, move);
    fase = 'jogo';
    renderizar();
  }

  function novaPartida() {
    window.clearTimeout(timerNPC);
    timerNPC = 0;
    estado = L.novaPartida();
    selecionada = null;
    alvos = [];
    fase = 'jogo';
    renderizar();
    const primeiraCasa = tabuleiro.querySelector('[data-square="48"]');
    if (primeiraCasa) primeiraCasa.focus({ preventScroll: true });
  }

  function fechar() {
    if (fase === 'fechado' || !painel) return;
    window.clearTimeout(timerNPC);
    timerNPC = 0;
    fase = 'fechado';
    painel.classList.remove('is-open');
    if (jogo) {
      if (jogo.player && jogo.player.sitting && typeof jogo.stand === 'function') jogo.stand();
      jogo.locked = bloqueioAnterior;
    }
    jogo = null;
    estado = null;
    selecionada = null;
    alvos = [];
    if (focoAnterior && focoAnterior.isConnected) focoAnterior.focus({ preventScroll: true });
  }

  function abrir(game) {
    if (!L) throw new Error('A lógica do xadrez não carregou.');
    if (fase !== 'fechado') return;
    jogo = game || DL.game || null;
    if (!jogo) throw new Error('O jogo não está disponível para sentar na cadeira.');
    montar();
    focoAnterior = document.activeElement;
    bloqueioAnterior = !!jogo.locked;
    jogo.locked = true;
    if (jogo.keys) jogo.keys.clear();
    const cadeira = jogo.world && jogo.world.byId && jogo.world.byId['XADREZ-CADEIRA-JOGADOR'];
    if (!cadeira || typeof jogo.sit !== 'function') {
      jogo.locked = bloqueioAnterior;
      jogo = null;
      throw new Error('A cadeira do jogador não está disponível na quadra.');
    }
    if (jogo.player && jogo.player.sitting) jogo.stand();
    jogo.sit(cadeira);
    if (!jogo.player || jogo.player.sitting !== cadeira) {
      jogo.locked = bloqueioAnterior;
      jogo = null;
      throw new Error('Não foi possível sentar na cadeira do tabuleiro.');
    }
    painel.classList.add('is-open');
    novaPartida();
    const fecharBtn = painel.querySelector('[data-xadrez-close]');
    if (fecharBtn) fecharBtn.focus({ preventScroll: true });
  }

  function tecla(ev) {
    if (fase === 'fechado' || ev.key !== 'Escape') return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    fechar();
  }

  window.addEventListener('keydown', tecla, true);
  DL.Xadrez = Object.freeze({ abrir, fechar, aberto: () => fase !== 'fechado' });
})();
