(function () {
  'use strict';

  const DL = window.DL || (window.DL = {});
  const MODOS = Object.freeze({
    facil: Object.freeze({ nome: 'Fácil', velocidadeProfessor: 112, alcanceProfessor: 48, reacaoProfessor: 0.42, forca: 0.92 }),
    medio: Object.freeze({ nome: 'Médio', velocidadeProfessor: 170, alcanceProfessor: 62, reacaoProfessor: 0.24, forca: 1 }),
    dificil: Object.freeze({ nome: 'Difícil', velocidadeProfessor: 230, alcanceProfessor: 76, reacaoProfessor: 0.1, forca: 1.08 }),
  });
  const LARGURA = 640, REDE_X = 320, REDE_TOPO = 158, CHAO = 300, GRAVIDADE = 700, PONTOS_PARA_VENCER = 5;
  const PAREDE_ESQUERDA = 18, PAREDE_DIREITA = LARGURA - 18, TETO = 42;
  const limitar = (n, min, max) => Math.max(min, Math.min(max, n));

  function ricochetearBordas(bola) {
    let ricocheteou = false;
    if (bola.x - bola.raio < PAREDE_ESQUERDA) {
      bola.x = PAREDE_ESQUERDA + bola.raio;
      bola.vx = Math.abs(bola.vx) * 0.92;
      ricocheteou = true;
    } else if (bola.x + bola.raio > PAREDE_DIREITA) {
      bola.x = PAREDE_DIREITA - bola.raio;
      bola.vx = -Math.abs(bola.vx) * 0.92;
      ricocheteou = true;
    }
    if (bola.y - bola.raio < TETO) {
      bola.y = TETO + bola.raio;
      bola.vy = Math.abs(bola.vy) * 0.82;
      ricocheteou = true;
    }
    return ricocheteou;
  }

  function criar(modo) {
    const config = MODOS[modo];
    if (!config) throw new RangeError('Escolha uma dificuldade válida para o desafio de vôlei.');

    let estado, reacaoIA = 0;

    function sacar() {
      estado.bola = { x: 170, y: 190, vx: 260 * config.forca, vy: -350 * config.forca, raio: 10, ultimoToque: 'professor' };
    }

    function reiniciar() {
      estado = {
        modo,
        pontosJogador: 0,
        pontosProfessor: 0,
        jogadorX: 500,
        professorX: 145,
        bola: null,
        esperaSaque: 0.55,
        brilhoJogador: 0,
        brilhoProfessor: 0,
        ultimoPonto: null,
        vencedor: null,
      };
      reacaoIA = 0;
      return obterEstado();
    }

    function obterEstado() {
      return Object.assign({}, estado, { bola: estado.bola && Object.assign({}, estado.bola) });
    }

    function posicionarJogador(x) {
      if (Number.isFinite(x)) estado.jogadorX = limitar(x, REDE_X + 34, LARGURA - 42);
      return estado.jogadorX;
    }

    function marcarPonto(lado) {
      if (lado !== 'jogador' && lado !== 'professor') throw new TypeError('O ponto deve pertencer ao jogador ou ao professor.');
      if (estado.vencedor) return false;
      if (lado === 'jogador') estado.pontosJogador++;
      else estado.pontosProfessor++;
      estado.ultimoPonto = lado;
      estado.bola = null;
      estado.esperaSaque = 0.8;
      reacaoIA = 0;
      if (estado.pontosJogador >= PONTOS_PARA_VENCER) estado.vencedor = 'jogador';
      if (estado.pontosProfessor >= PONTOS_PARA_VENCER) estado.vencedor = 'professor';
      if (estado.vencedor) estado.esperaSaque = 0;
      return true;
    }

    function rebaterJogador() {
      const bola = estado.bola;
      if (!bola || bola.ultimoToque === 'jogador' || estado.brilhoJogador > 0 ||
        bola.x < REDE_X - bola.raio || bola.y < 105 || bola.y > CHAO - 7 ||
        Math.abs(bola.x - estado.jogadorX) > 82) return false;
      bola.vx = -360 * config.forca;
      bola.vy = -400 * config.forca;
      bola.ultimoToque = 'jogador';
      estado.brilhoJogador = 0.24;
      reacaoIA = config.reacaoProfessor;
      return true;
    }

    function atualizar(dt, entrada) {
      dt = limitar(Number(dt) || 0, 0, 0.05);
      entrada = entrada || {};
      if (estado.vencedor) return obterEstado();

      estado.brilhoJogador = Math.max(0, estado.brilhoJogador - dt);
      estado.brilhoProfessor = Math.max(0, estado.brilhoProfessor - dt);
      if (Number.isFinite(entrada.jogadorX)) posicionarJogador(entrada.jogadorX);
      else if (entrada.movimento) posicionarJogador(estado.jogadorX + limitar(entrada.movimento, -1, 1) * 285 * dt);
      if (entrada.rebater) rebaterJogador();

      if (!estado.bola) {
        estado.esperaSaque = Math.max(0, estado.esperaSaque - dt);
        if (estado.esperaSaque === 0) sacar();
        return obterEstado();
      }

      const bola = estado.bola, xAnterior = bola.x;
      if (bola.ultimoToque === 'jogador' && bola.x < REDE_X) {
        const alvo = limitar(bola.x + 14, 48, REDE_X - 58);
        estado.professorX += limitar(alvo - estado.professorX, -config.velocidadeProfessor * dt, config.velocidadeProfessor * dt);
        reacaoIA = Math.max(0, reacaoIA - dt);
        const alcance = config.alcanceProfessor;
        if (reacaoIA === 0 && Math.abs(bola.x - estado.professorX) <= alcance &&
          bola.y >= 108 && bola.y <= CHAO - 6) {
          bola.vx = 360 * config.forca;
          bola.vy = -400 * config.forca;
          bola.ultimoToque = 'professor';
          estado.brilhoProfessor = 0.24;
        }
      }

      bola.vy += GRAVIDADE * dt;
      bola.x += bola.vx * dt;
      bola.y += bola.vy * dt;

      const cruzouRede = (xAnterior < REDE_X && bola.x >= REDE_X) || (xAnterior > REDE_X && bola.x <= REDE_X);
      if (cruzouRede && bola.y + bola.raio > REDE_TOPO) {
        bola.x = xAnterior < REDE_X ? REDE_X - bola.raio : REDE_X + bola.raio;
        bola.vx = -bola.vx * 0.42;
        bola.vy = -Math.abs(bola.vy) * 0.18;
      }

      ricochetearBordas(bola);
      if (bola.y + bola.raio >= CHAO) marcarPonto(bola.x < REDE_X ? 'jogador' : 'professor');
      return obterEstado();
    }

    reiniciar();
    return Object.freeze({
      atualizar,
      criarNovaPartida: reiniciar,
      estado: obterEstado,
      marcarPonto,
      posicionarJogador,
      rebater: rebaterJogador,
    });
  }

  DL.VoleiLogica = Object.freeze({
    MODOS,
    PONTOS_PARA_VENCER,
    ricochetearBordas,
    criar,
  });
})();
