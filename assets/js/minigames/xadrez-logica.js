(function () {
  'use strict';

  const DL = window.DL || (window.DL = {});
  const VALOR = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
  const BRANCO_INICIAL = ['rnbqkbnr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RNBQKBNR'];
  const DIRECOES = {
    b: [[1, 1], [1, -1], [-1, 1], [-1, -1]],
    r: [[1, 0], [-1, 0], [0, 1], [0, -1]],
    q: [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]],
    n: [[1, 2], [1, -2], [-1, 2], [-1, -2], [2, 1], [2, -1], [-2, 1], [-2, -1]],
    k: [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]],
  };
  const corDaPeca = (peca) => peca === '.' ? null : peca === peca.toUpperCase() ? 'w' : 'b';
  const tipoDaPeca = (peca) => peca.toLowerCase();
  const dentro = (linha, coluna) => linha >= 0 && linha < 8 && coluna >= 0 && coluna < 8;
  const indice = (linha, coluna) => linha * 8 + coluna;
  const outroLado = (cor) => cor === 'w' ? 'b' : 'w';
  const simbolo = (cor, tipo) => cor === 'w' ? tipo.toUpperCase() : tipo.toLowerCase();

  function criarEstado(linhas, turno, roque, enPassant, meioLances, numeroLance) {
    const board = linhas.join('').split('');
    const state = {
      board,
      turn: turno,
      castling: Object.assign({ wK: false, wQ: false, bK: false, bQ: false }, roque),
      enPassant: enPassant,
      halfmove: meioLances || 0,
      fullmove: numeroLance || 1,
      repetitions: Object.create(null),
    };
    state.repetitions[chavePosicao(state)] = 1;
    return state;
  }

  function novaPartida() {
    return criarEstado(BRANCO_INICIAL, 'w', { wK: true, wQ: true, bK: true, bQ: true }, null, 0, 1);
  }

  function deFEN(fen) {
    const partes = String(fen || '').trim().split(/\s+/);
    if (partes.length !== 6) throw new TypeError('A posição FEN precisa ter seis campos.');
    const linhas = partes[0].split('/');
    if (linhas.length !== 8) throw new TypeError('A posição FEN precisa ter oito fileiras.');
    const board = linhas.map((linha) => {
      const celulas = [];
      for (const trecho of linha) {
        if (/^[1-8]$/.test(trecho)) celulas.push(...Array(Number(trecho)).fill('.'));
        else if (/^[prnbqkPRNBQK]$/.test(trecho)) celulas.push(trecho);
        else throw new TypeError('A posição FEN contém uma peça inválida.');
      }
      if (celulas.length !== 8) throw new TypeError('Cada fileira FEN precisa conter oito casas.');
      return celulas;
    });
    const turno = partes[1];
    if (turno !== 'w' && turno !== 'b') throw new TypeError('O turno FEN deve ser w ou b.');
    if (partes[2] !== '-' && !/^(K?Q?k?q?)$/.test(partes[2])) throw new TypeError('Os direitos de roque FEN são inválidos.');
    const ep = partes[3] === '-' ? null : squareIndex(partes[3]);
    if (partes[3] !== '-' && ep === null) throw new TypeError('A casa en passant FEN é inválida.');
    const meioLances = Number(partes[4]), numeroLance = Number(partes[5]);
    if (!Number.isInteger(meioLances) || meioLances < 0 || !Number.isInteger(numeroLance) || numeroLance < 1) {
      throw new TypeError('Os contadores FEN são inválidos.');
    }
    const casas = board.flat();
    if (casas.filter((p) => p === 'K').length !== 1 || casas.filter((p) => p === 'k').length !== 1) {
      throw new TypeError('A posição precisa conter exatamente um rei de cada cor.');
    }
    return criarEstado(board.map((r) => r.join('')), turno, {
      wK: partes[2].includes('K'), wQ: partes[2].includes('Q'),
      bK: partes[2].includes('k'), bQ: partes[2].includes('q'),
    }, ep, meioLances, numeroLance);
  }

  function squareIndex(casa) {
    if (typeof casa === 'number' && Number.isInteger(casa) && casa >= 0 && casa < 64) return casa;
    if (typeof casa !== 'string' || !/^[a-h][1-8]$/i.test(casa)) return null;
    return (8 - Number(casa[1])) * 8 + casa.toLowerCase().charCodeAt(0) - 97;
  }

  function casaDoIndice(i) {
    return String.fromCharCode(97 + i % 8) + (8 - Math.floor(i / 8));
  }

  function chavePosicao(state) {
    const roque = ['wK', 'wQ', 'bK', 'bQ'].map((k) => state.castling[k] ? k : '').join('');
    return state.board.join('') + state.turn + roque + (state.enPassant == null ? '-' : state.enPassant);
  }

  function reiEm(state, cor) {
    return state.board.indexOf(cor === 'w' ? 'K' : 'k');
  }

  function atacada(state, alvo, por) {
    const linha = Math.floor(alvo / 8), coluna = alvo % 8;
    const direcaoPeao = por === 'w' ? 1 : -1;
    const origemPeao = linha + direcaoPeao;
    for (const dc of [-1, 1]) {
      if (dentro(origemPeao, coluna + dc) && state.board[indice(origemPeao, coluna + dc)] === simbolo(por, 'p')) return true;
    }
    for (const [dl, dc] of DIRECOES.n) {
      const l = linha + dl, c = coluna + dc;
      if (dentro(l, c) && state.board[indice(l, c)] === simbolo(por, 'n')) return true;
    }
    for (const [dl, dc] of DIRECOES.k) {
      const l = linha + dl, c = coluna + dc;
      if (dentro(l, c) && state.board[indice(l, c)] === simbolo(por, 'k')) return true;
    }
    for (const [tipo, direcoes] of [['b', DIRECOES.b], ['r', DIRECOES.r]]) {
      for (const [dl, dc] of direcoes) {
        let l = linha + dl, c = coluna + dc;
        while (dentro(l, c)) {
          const peca = state.board[indice(l, c)];
          if (peca !== '.') {
            if (corDaPeca(peca) === por && (tipoDaPeca(peca) === tipo || tipoDaPeca(peca) === 'q')) return true;
            break;
          }
          l += dl; c += dc;
        }
      }
    }
    return false;
  }

  function emXeque(state, cor) {
    const rei = reiEm(state, cor);
    return rei >= 0 && atacada(state, rei, outroLado(cor));
  }

  function adicionarPeao(moves, from, to, linhaFinal) {
    if (linhaFinal) {
      for (const promocao of ['q', 'r', 'b', 'n']) moves.push({ from, to, promotion: promocao });
    } else moves.push({ from, to });
  }

  function pseudoMovimentos(state, cor) {
    const moves = [];
    const board = state.board;
    for (let from = 0; from < 64; from++) {
      const peca = board[from];
      if (peca === '.' || corDaPeca(peca) !== cor) continue;
      const tipo = tipoDaPeca(peca), linha = Math.floor(from / 8), coluna = from % 8;
      if (tipo === 'p') {
        const direcao = cor === 'w' ? -1 : 1, inicio = cor === 'w' ? 6 : 1, final = cor === 'w' ? 0 : 7;
        const frente = linha + direcao;
        if (dentro(frente, coluna) && board[indice(frente, coluna)] === '.') {
          adicionarPeao(moves, from, indice(frente, coluna), frente === final);
          const duplo = linha + 2 * direcao;
          if (linha === inicio && board[indice(duplo, coluna)] === '.') moves.push({ from, to: indice(duplo, coluna) });
        }
        for (const dc of [-1, 1]) {
          const l = linha + direcao, c = coluna + dc;
          if (!dentro(l, c)) continue;
          const to = indice(l, c), alvo = board[to];
          if ((alvo !== '.' && corDaPeca(alvo) !== cor && tipoDaPeca(alvo) !== 'k') || to === state.enPassant) {
            adicionarPeao(moves, from, to, l === final);
          }
        }
        continue;
      }
      const direcoes = DIRECOES[tipo];
      const maximo = tipo === 'b' || tipo === 'r' || tipo === 'q' ? 7 : 1;
      for (const [dl, dc] of direcoes) {
        let l = linha + dl, c = coluna + dc;
        for (let step = 1; step <= maximo && dentro(l, c); step++, l += dl, c += dc) {
          const to = indice(l, c), alvo = board[to];
          if (alvo === '.') moves.push({ from, to });
          else {
            if (corDaPeca(alvo) !== cor && tipoDaPeca(alvo) !== 'k') moves.push({ from, to });
            break;
          }
        }
      }
      if (tipo === 'k' && !emXeque(state, cor)) {
        const linhaBase = cor === 'w' ? 7 : 0, roqueK = cor + 'K', roqueQ = cor + 'Q';
        if (linha === linhaBase && coluna === 4 && state.castling[roqueK] &&
          board[indice(linhaBase, 7)] === simbolo(cor, 'r') &&
          board[indice(linhaBase, 5)] === '.' && board[indice(linhaBase, 6)] === '.' &&
          !atacada(state, indice(linhaBase, 5), outroLado(cor)) && !atacada(state, indice(linhaBase, 6), outroLado(cor))) {
          moves.push({ from, to: indice(linhaBase, 6) });
        }
        if (linha === linhaBase && coluna === 4 && state.castling[roqueQ] &&
          board[indice(linhaBase, 0)] === simbolo(cor, 'r') &&
          board[indice(linhaBase, 1)] === '.' && board[indice(linhaBase, 2)] === '.' && board[indice(linhaBase, 3)] === '.' &&
          !atacada(state, indice(linhaBase, 3), outroLado(cor)) && !atacada(state, indice(linhaBase, 2), outroLado(cor))) {
          moves.push({ from, to: indice(linhaBase, 2) });
        }
      }
    }
    return moves;
  }

  function clonar(state) {
    return {
      board: state.board.slice(),
      turn: state.turn,
      castling: Object.assign({}, state.castling),
      enPassant: state.enPassant,
      halfmove: state.halfmove,
      fullmove: state.fullmove,
      repetitions: Object.assign(Object.create(null), state.repetitions),
    };
  }

  function aplicarSemValidar(state, move) {
    const next = clonar(state), board = next.board, peca = board[move.from], cor = corDaPeca(peca);
    const tipo = tipoDaPeca(peca), fromRow = Math.floor(move.from / 8), fromCol = move.from % 8;
    const toRow = Math.floor(move.to / 8), toCol = move.to % 8;
    let captura = board[move.to];
    if (tipo === 'p' && move.to === state.enPassant && fromCol !== toCol && captura === '.') {
      const capturada = move.to + (cor === 'w' ? 8 : -8);
      captura = board[capturada];
      board[capturada] = '.';
    }
    board[move.from] = '.';
    board[move.to] = move.promotion ? simbolo(cor, move.promotion) : peca;
    if (tipo === 'k' && Math.abs(toCol - fromCol) === 2) {
      const rookFrom = indice(fromRow, toCol > fromCol ? 7 : 0);
      const rookTo = indice(fromRow, toCol > fromCol ? 5 : 3);
      board[rookTo] = board[rookFrom];
      board[rookFrom] = '.';
    }
    if (tipo === 'k') {
      next.castling[cor + 'K'] = false;
      next.castling[cor + 'Q'] = false;
    }
    if (tipo === 'r') {
      if (move.from === 63) next.castling.wK = false;
      if (move.from === 56) next.castling.wQ = false;
      if (move.from === 7) next.castling.bK = false;
      if (move.from === 0) next.castling.bQ = false;
    }
    if (captura === 'R') {
      if (move.to === 63) next.castling.wK = false;
      if (move.to === 56) next.castling.wQ = false;
    } else if (captura === 'r') {
      if (move.to === 7) next.castling.bK = false;
      if (move.to === 0) next.castling.bQ = false;
    }
    next.enPassant = tipo === 'p' && Math.abs(toRow - fromRow) === 2 ? indice((toRow + fromRow) / 2, fromCol) : null;
    next.halfmove = tipo === 'p' || captura !== '.' ? 0 : state.halfmove + 1;
    if (cor === 'b') next.fullmove++;
    next.turn = outroLado(cor);
    const key = chavePosicao(next);
    next.repetitions[key] = (next.repetitions[key] || 0) + 1;
    return next;
  }

  function legalMovimentos(state, cor) {
    const lado = cor || state.turn;
    return pseudoMovimentos(state, lado).filter((move) => !emXeque(aplicarSemValidar(state, move), lado));
  }

  function insuficiente(board) {
    const menores = [];
    for (let i = 0; i < board.length; i++) {
      const peca = board[i];
      if (peca === '.' || tipoDaPeca(peca) === 'k') continue;
      const tipo = tipoDaPeca(peca);
      if (tipo === 'p' || tipo === 'q' || tipo === 'r') return false;
      menores.push({ tipo, casa: i });
    }
    if (menores.length <= 1) return true;
    return menores.every((p) => p.tipo === 'b') &&
      new Set(menores.map((p) => (Math.floor(p.casa / 8) + p.casa % 8) % 2)).size === 1;
  }

  function situacao(state) {
    const moves = legalMovimentos(state), xeque = emXeque(state, state.turn);
    if (!moves.length) {
      if (xeque) return { fim: true, resultado: 'xeque-mate', vencedor: outroLado(state.turn), xeque: true, turno: state.turn };
      return { fim: true, resultado: 'afogamento', vencedor: null, xeque: false, turno: state.turn };
    }
    if (state.halfmove >= 100 || (state.repetitions[chavePosicao(state)] || 0) >= 3 || insuficiente(state.board)) {
      return { fim: true, resultado: 'empate', vencedor: null, xeque, turno: state.turn };
    }
    return { fim: false, resultado: xeque ? 'xeque' : 'partida', vencedor: null, xeque, turno: state.turn };
  }

  function jogar(state, move) {
    if (!move || !Number.isInteger(move.from) || !Number.isInteger(move.to)) return null;
    const escolhido = legalMovimentos(state).find((m) =>
      m.from === move.from && m.to === move.to && (m.promotion || null) === (move.promotion || null));
    return escolhido ? aplicarSemValidar(state, escolhido) : null;
  }

  function avaliar(state) {
    let score = 0;
    for (let i = 0; i < 64; i++) {
      const p = state.board[i];
      if (p === '.') continue;
      const cor = corDaPeca(p), tipo = tipoDaPeca(p), pos = i % 8;
      const centro = 3.5 - (Math.abs(pos - 3.5) + Math.abs(Math.floor(i / 8) - 3.5)) / 2;
      score += (cor === 'b' ? 1 : -1) * (VALOR[tipo] + (tipo === 'p' || tipo === 'n' || tipo === 'b' ? centro * 3 : 0));
    }
    return score;
  }

  function escolherJogadaNPC(state) {
    if (state.turn !== 'b') return null;
    const moves = legalMovimentos(state, 'b');
    let melhor = null, melhorScore = -Infinity;
    for (const move of moves) {
      const next = aplicarSemValidar(state, move);
      const respostas = legalMovimentos(next, 'w');
      let score;
      if (!respostas.length) score = emXeque(next, 'w') ? 100000 : 0;
      else {
        score = Infinity;
        for (const resposta of respostas) {
          const aposResposta = aplicarSemValidar(next, resposta);
          const replies = legalMovimentos(aposResposta, 'b');
          const valor = !replies.length && emXeque(aposResposta, 'b') ? -100000 : avaliar(aposResposta);
          score = Math.min(score, valor);
        }
      }
      score += ((move.to * 7 + move.from * 3) % 11) / 1000;
      if (score > melhorScore) { melhorScore = score; melhor = move; }
    }
    return melhor;
  }

  DL.XadrezLogica = Object.freeze({
    novaPartida,
    deFEN,
    casaDoIndice,
    squareIndex,
    legalMovimentos,
    situacao,
    jogar,
    escolherJogadaNPC,
  });
})();
