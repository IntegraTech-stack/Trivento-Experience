/* Trivento Experience — integração da partida de futebol na Praça Jovem.
   Zona no "quadradinho" em frente ao campo society: o jogador precisa ficar PARADO dentro
   dela por ~1,5 s para entrar. A partida em si fica nos módulos independentes:
     · assets/js/minigames/futebol-partida.js      (window.DL.FutebolPartida)
     · assets/js/minigames/futebol-praca-ui.js     (window.DL.FutebolPracaUI)
   Aqui ficam só o gatilho, o fade, o ciclo de vida e a restauração da praça
   (câmera, controles, posição e estado do jogador). Multiplayer, chat e NPCs continuam vivos:
   a cena da praça não é trocada, apenas coberta/paralisada enquanto a partida está ativa. */
(function () {
  'use strict';

  const DL = (window.DL = window.DL || {});
  const T = DL.T || 16;

  // O vão do alambrado do society fica em x = 11,15, entre y = 33 e y = 35. O quadradinho
  // pintado na calçada em frente ao portão fica no meio desse vão, longe dos 6 spots da fila.
  const ZONA = Object.freeze({ x: 12.2 * T, y: 34.0 * T, raio: 12 });
  const PARADO_S = 1.5;
  const DURACAO_PARTIDA = 120;
  const FADE_ESCURO = 0.30;   // praça -> preto
  const FADE_ABRE = 0.56;     // preto -> partida
  const FADE_TOTAL = 0.94;    // fim da transição
  const COOLDOWN_ZONA = 0.9;

  let ativo = false;
  let gameRef = null;
  let dentro = false;
  let paradoT = 0;
  let zonaCooldown = 0;
  let precisaSair = false;
  let avisoSemMotor = 0;
  let transicao = null;      // { tipo: 'entrada' | 'saida', t, agiu }
  let partidaAtiva = false;
  let origem = null;
  let root = null;
  let stage = null;
  let fadeEl = null;
  let motor = null;
  let ui = null;
  let handlers = null;
  let fimMostrado = false;
  let saidaBloqueada = false;

  const temMotor = () => !!(DL.FutebolPartida &&
    typeof DL.FutebolPartida.open === 'function' &&
    typeof DL.FutebolPartida.getState === 'function');
  const temUI = () => !!(DL.FutebolPracaUI && typeof DL.FutebolPracaUI.montar === 'function');

  function perfilJogador() {
    const p = DL.Perfil && typeof DL.Perfil.atual === 'function' ? DL.Perfil.atual() : null;
    return p || null;
  }

  function toast(texto, tom) {
    if (gameRef && typeof gameRef.toast === 'function') gameRef.toast(texto, tom);
  }

  function bodyClassList() {
    return typeof document !== 'undefined' && document.body && document.body.classList ? document.body.classList : null;
  }

  function criarCamadas() {
    if (root) return true;
    if (typeof document === 'undefined' || !document.body || typeof document.createElement !== 'function') return false;
    root = document.createElement('div');
    root.id = 'futebolPracaRoot';
    root.className = 'futebol-praca-root';
    root.hidden = true;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', 'Partida de futebol');
    stage = document.createElement('div');
    stage.className = 'futebol-praca-stage';
    root.appendChild(stage);

    fadeEl = document.createElement('div');
    fadeEl.className = 'futebol-praca-fade';
    fadeEl.setAttribute('aria-hidden', 'true');
    fadeEl.style.opacity = '0';
    fadeEl.hidden = true;

    document.body.appendChild(root);
    document.body.appendChild(fadeEl);
    return true;
  }

  function removerCamadas() {
    if (root) {
      if (root.parentNode && typeof root.parentNode.removeChild === 'function') root.parentNode.removeChild(root);
      else root.hidden = true;
    }
    if (fadeEl) {
      if (fadeEl.parentNode && typeof fadeEl.parentNode.removeChild === 'function') fadeEl.parentNode.removeChild(fadeEl);
      else fadeEl.hidden = true;
    }
    root = null;
    stage = null;
    fadeEl = null;
  }

  function setFade(a) {
    if (!fadeEl) return;
    const k = Math.max(0, Math.min(1, a));
    fadeEl.hidden = k <= 0.001;
    fadeEl.style.opacity = k.toFixed(3);
  }

  function paraJogador(game) {
    const pl = game && game.player;
    if (!pl) return;
    pl.vx = 0;
    pl.vy = 0;
    pl.moving = false;
  }

  function guardarOrigem(game) {
    const pl = game && game.player;
    const sc = game && game.scene;
    origem = {
      x: pl ? pl.x : 0,
      y: pl ? pl.y : 0,
      dir: pl ? pl.dir : 'down',
      z: pl ? pl.z : 0,
      pose: pl ? pl.pose : null,
      sitting: pl ? pl.sitting : null,
      camX: sc && sc.cam ? sc.cam.x : null,
      camY: sc && sc.cam ? sc.cam.y : null,
      locked: game ? !!game.locked : false,
      lookX: game && game.look ? game.look.x : 0,
      lookY: game && game.look ? game.look.y : 0,
    };
  }

  function restaurarOrigem(game) {
    if (!origem) return;
    const pl = game && game.player;
    if (pl) {
      pl.x = origem.x;
      pl.y = origem.y;
      pl.dir = origem.dir;
      pl.z = origem.z;
      pl.pose = origem.pose;
      if (origem.sitting !== null && origem.sitting !== undefined) pl.sitting = origem.sitting;
      pl.vx = 0;
      pl.vy = 0;
      pl.moving = false;
    }
    const sc = game && game.scene;
    if (sc && sc.cam) {
      if (origem.camX != null) sc.cam.x = origem.camX;
      if (origem.camY != null) sc.cam.y = origem.camY;
    }
    if (game) {
      game.locked = !!origem.locked;
      if (game.keys && typeof game.keys.clear === 'function') game.keys.clear();
      game.near = null;
      if (game.look) {
        game.look.x = origem.lookX || 0;
        game.look.y = origem.lookY || 0;
        game.look.vx = 0;
        game.look.vy = 0;
        game.look.drag = false;
      }
    }
    origem = null;
  }

  function limparHandlers() {
    if (!handlers) return;
    if (motor && typeof motor.off === 'function') {
      for (const ev of Object.keys(handlers)) {
        try { motor.off(ev, handlers[ev]); } catch (err) { /* módulo pode já ter sido destruído */ }
      }
    }
    handlers = null;
  }

  function atualizarUI(estado) {
    if (!ui || typeof ui.atualizar !== 'function' || !estado) return;
    try { ui.atualizar(estado); } catch (err) { /* a HUD não pode derrubar a partida */ }
  }

  function abrirPartida() {
    if (partidaAtiva) return;
    const game = gameRef;
    if (!game || !temMotor()) throw new Error('motor do futebol indisponível');
    if (!criarCamadas()) throw new Error('não foi possível criar a camada da partida');

    // Se uma tentativa anterior deixou algo no palco, começa limpo.
    stage.innerHTML = '';
    root.hidden = false;
    const body = bodyClassList();
    if (body) body.add('futebol-ativo');

    const partida = DL.FutebolPartida;
    motor = partida;
    motor.open({
      container: stage,
      playerProfile: perfilJogador(),
      duration: DURACAO_PARTIDA,
      onExit: () => {
        if (partidaAtiva && !transicao) sairDaPartida();
      },
    });

    handlers = {
      state(estado) {
        atualizarUI(estado);
      },
      score() {
        // A HUD recebe o estado completo em 'state'; o evento fica registrado para o motor
        // não precisar saber quem está ouvindo.
      },
      tick() {},
      end(resultado) {
        if (fimMostrado) return;
        fimMostrado = true;
        if (ui && typeof ui.mostrarFim === 'function') {
          try {
            ui.mostrarFim(resultado || {}, {
              onRestart: reiniciarPartida,
              onExit: sairDaPartida,
            });
          } catch (err) {
            toast('Fim de jogo.', 'ok');
          }
        } else {
          toast('Fim de jogo!', 'ok');
        }
      },
    };
    if (typeof motor.on === 'function') {
      for (const ev of Object.keys(handlers)) {
        try { motor.on(ev, handlers[ev]); } catch (err) { /* evento opcional */ }
      }
    }

    if (temUI()) {
      ui = DL.FutebolPracaUI;
      try {
        ui.montar({
          container: stage,
          getEstado: () => (motor && typeof motor.getState === 'function' ? motor.getState() : null),
          acoes: {
            move(x, y) {
              if (motor && motor.input && typeof motor.input.move === 'function') motor.input.move(x, y);
            },
            action(name, pressed) {
              if (motor && motor.input && typeof motor.input.action === 'function') motor.input.action(name, pressed);
            },
          },
        });
      } catch (err) {
        ui = null;
      }
    }

    partidaAtiva = true;
    fimMostrado = false;
    if (motor && typeof motor.getState === 'function') {
      let estado = null;
      try { estado = motor.getState(); } catch (err) { estado = null; }
      if (estado) atualizarUI(estado);
    }
  }

  function fecharPartida() {
    limparHandlers();
    // Marca antes de destruir: se o motor chamar onExit() durante o destroy(), a integração
    // não pode abrir uma segunda transição de saída.
    partidaAtiva = false;
    const bloqueadoAntes = !!(origem && origem.locked);
    if (motor) {
      try {
        if (typeof motor.destroy === 'function') motor.destroy();
        else if (typeof motor.close === 'function') motor.close();
      } catch (err) { /* garante a restauração mesmo se o motor falhar */ }
    }
    if (ui && typeof ui.desmontar === 'function') {
      try { ui.desmontar(); } catch (err) { /* idem */ }
    }
    motor = null;
    ui = null;
    fimMostrado = false;
    if (stage) {
      if (typeof stage.replaceChildren === 'function') stage.replaceChildren();
      else stage.innerHTML = '';
    }
    if (root) root.hidden = true;
    restaurarOrigem(gameRef);
    // A praça já está restaurada, mas o fade de saída ainda está escurecendo a tela:
    // mantém os controles travados até o fim da transição para ninguém andar no escuro.
    if (gameRef) gameRef.locked = true;
    saidaBloqueada = bloqueadoAntes;
    const body = bodyClassList();
    if (body) body.remove('futebol-ativo');
    precisaSair = true;    // ao voltar, o jogador precisa sair do quadradinho antes de entrar de novo
    dentro = false;
    paradoT = 0;
    zonaCooldown = Math.max(zonaCooldown, COOLDOWN_ZONA);
  }

  function iniciarPartida(game) {
    if (transicao || partidaAtiva || !ativo) return;
    if (!temMotor()) {
      paradoT = 0;
      zonaCooldown = 3;
      if (avisoSemMotor <= 0) {
        avisoSemMotor = 6;
        toast('A partida de futebol ainda está carregando…', 'bad');
      }
      return;
    }
    guardarOrigem(game);
    if (game) {
      game.locked = true;
      if (game.keys && typeof game.keys.clear === 'function') game.keys.clear();
      game.near = null;
      paraJogador(game);
    }
    criarCamadas();
    setFade(0);
    seFadeVisivel();
    const body = bodyClassList();
    if (body) body.add('futebol-ativo');
    transicao = { tipo: 'entrada', t: 0, agiu: false };
    dentro = false;
    paradoT = 0;
    if (DL.sfx && typeof DL.sfx.blip === 'function') DL.sfx.blip();
  }

  function seFadeVisivel() {
    if (fadeEl) fadeEl.hidden = false;
  }

  function passoTransicao(dt) {
    const tr = transicao;
    if (!tr) return;
    tr.t += dt;
    const t = tr.t;
    if (t < FADE_ESCURO) setFade(t / FADE_ESCURO);
    else if (t < FADE_ABRE) setFade(1);
    else setFade(Math.max(0, 1 - (t - FADE_ABRE) / (FADE_TOTAL - FADE_ABRE)));

    if (!tr.agiu && t >= FADE_ESCURO * 0.92) {
      tr.agiu = true;
      try {
        if (tr.tipo === 'entrada') abrirPartida();
        else fecharPartida();
      } catch (err) {
        // falhou ao abrir: desfaz a transição e devolve a praça ao jogador
        if (tr.tipo === 'entrada') {
          if (motor) {
            try { if (typeof motor.destroy === 'function') motor.destroy(); } catch (e) { /* noop */ }
          }
          if (ui && typeof ui.desmontar === 'function') { try { ui.desmontar(); } catch (e) { /* noop */ } }
          motor = null;
          ui = null;
          partidaAtiva = false;
          restaurarOrigem(gameRef);
          if (root) root.hidden = true;
          const body = bodyClassList();
          if (body) body.remove('futebol-ativo');
          toast('Não foi possível abrir a partida.', 'bad');
        }
        transicao = null;
        setFade(0);
        return;
      }
    }
    if (t >= FADE_TOTAL) {
      transicao = null;
      setFade(0);
      if (tr.tipo === 'saida') {
        // A praça volta a aceitar controles; o jogador está de volta no quadradinho.
        if (gameRef) gameRef.locked = !!saidaBloqueada;
        if (root) root.hidden = true;
      }
      saidaBloqueada = false;
    }
  }

  function reiniciarPartida() {
    if (!partidaAtiva || !motor || typeof motor.restart !== 'function') return;
    fimMostrado = false;
    try { motor.restart(); } catch (err) { /* mantém o resultado se o motor recusar */ }
    if (motor && typeof motor.getState === 'function') {
      let estado = null;
      try { estado = motor.getState(); } catch (err) { estado = null; }
      if (estado) atualizarUI(estado);
    }
  }

  function sairDaPartida() {
    if (!partidaAtiva || transicao) return;
    // O fechamento real acontece no meio do fade, para a tela já estar preta quando o
    // canvas do motor e a HUD forem removidos.
    transicao = { tipo: 'saida', t: 0, agiu: false };
  }

  function update(game, dt) {
    if (!ativo) return;
    gameRef = game || gameRef;
    const passo = Math.max(0, Math.min(Number(dt) || 0, 0.1));
    if (zonaCooldown > 0) zonaCooldown = Math.max(0, zonaCooldown - passo);
    if (avisoSemMotor > 0) avisoSemMotor = Math.max(0, avisoSemMotor - passo);

    if (transicao) { passoTransicao(passo); return; }
    if (partidaAtiva || !game) return;

    // Pequena carência ao entrar na praça (e depois de uma tentativa sem motor): evita
    // disparar a partida no mesmo instante em que o mapa termina de carregar.
    if (zonaCooldown > 0) {
      dentro = false;
      paradoT = 0;
      return;
    }

    const pl = game.player;
    if (!pl || pl.hidden || game.locked || game.fade || pl.sitting) {
      dentro = false;
      paradoT = 0;
      return;
    }

    // Com o celular/chat abertos o jogador fica parado por definição: não pode ser
    // interpretado como "quer entrar na partida".
    const body = bodyClassList();
    if (body && (body.contains('phone-open') || body.contains('chat-typing'))) {
      paradoT = 0;
      return;
    }

    const outraPartida = (DL.QuadraFutebol && typeof DL.QuadraFutebol.emPartida === 'function' && DL.QuadraFutebol.emPartida()) ||
      (DL.Streetball && typeof DL.Streetball.emPartida === 'function' && DL.Streetball.emPartida()) ||
      (DL.QuadraVolei && typeof DL.QuadraVolei.emPartida === 'function' && DL.QuadraVolei.emPartida());
    if (outraPartida) {
      dentro = false;
      paradoT = 0;
      return;
    }

    const dist = Math.hypot(pl.x - ZONA.x, pl.y - ZONA.y);
    const dentroAgora = dist <= ZONA.raio;
    if (!dentroAgora) {
      dentro = false;
      paradoT = 0;
      precisaSair = false;
      return;
    }
    if (precisaSair) { paradoT = 0; return; }
    if (!dentro) {
      dentro = true;
      paradoT = 0;
    }

    const teclasMov = !!(game.keys && (game.keys.has('left') || game.keys.has('right') || game.keys.has('up') || game.keys.has('down')));
    const vel = Math.hypot(pl.vx || 0, pl.vy || 0);
    const parado = !teclasMov && vel < 6 && !pl.moving;
    if (parado) paradoT += passo;
    else paradoT = 0;

    if (paradoT >= PARADO_S) {
      iniciarPartida(game);
    }
  }

  function overlay(g, sc) {
    if (!ativo || partidaAtiva || transicao) return;
    if (DL.QuadraFutebol && typeof DL.QuadraFutebol.emPartida === 'function' && DL.QuadraFutebol.emPartida()) return;
    if (DL.Streetball && typeof DL.Streetball.emPartida === 'function' && DL.Streetball.emPartida()) return;
    if (DL.QuadraVolei && typeof DL.QuadraVolei.emPartida === 'function' && DL.QuadraVolei.emPartida()) return;
    const K = DL.isoKit;
    if (!K || typeof K.isoT !== 'function' || typeof g !== 'object') return;

    const t = (sc && Number(sc.t)) || 0;
    const pulso = 0.55 + 0.45 * Math.sin(t * 3.2);
    const sx = Math.round(ZONA.x - ZONA.y);
    const sy = Math.round((ZONA.x + ZONA.y) / 2);
    const metade = 11;
    const destaque = dentro ? 1 : 0.55;

    g.save();
    K.isoT(g, sc);

    // O quadradinho pintado no chão (diamante isométrico).
    g.globalAlpha = 0.20 + 0.16 * pulso * destaque;
    g.fillStyle = '#ffd23f';
    g.beginPath();
    g.moveTo(sx, sy - metade);
    g.lineTo(sx + metade, sy);
    g.lineTo(sx, sy + metade);
    g.lineTo(sx - metade, sy);
    g.closePath();
    g.fill();

    // Cantos verdes: fica claro que é uma área interativa.
    g.globalAlpha = 0.72 + 0.28 * pulso;
    g.strokeStyle = dentro ? '#a7ffb8' : '#7ee0a1';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(sx - metade, sy - 4); g.lineTo(sx - metade, sy); g.lineTo(sx - 4, sy);
    g.moveTo(sx + metade, sy - 4); g.lineTo(sx + metade, sy); g.lineTo(sx + 4, sy);
    g.moveTo(sx - metade, sy + 4); g.lineTo(sx - metade, sy); g.lineTo(sx - 4, sy);
    g.moveTo(sx + metade, sy + 4); g.lineTo(sx + metade, sy); g.lineTo(sx + 4, sy);
    g.stroke();

    // Bola de futebol minimalista no centro.
    g.globalAlpha = 0.9;
    g.fillStyle = '#f8fafc';
    g.beginPath();
    g.arc(sx, sy - 3, 2.4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#15151b';
    g.fillRect(sx - 1, sy - 4, 2, 2);

    if (dentro) {
      // Indicador flutuante com o texto e a barrinha de "ficar parado".
      const texto = 'Entrar na partida';
      g.font = 'bold 6px monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const largura = Math.max(62, Math.round(g.measureText(texto).width) + 10);
      const topo = sy - 34;
      g.globalAlpha = 0.94;
      g.fillStyle = 'rgba(5, 16, 11, 0.92)';
      g.fillRect(sx - largura / 2, topo, largura, 11);
      g.strokeStyle = '#7ee0a1';
      g.lineWidth = 1;
      g.strokeRect(sx - largura / 2 + 0.5, topo + 0.5, largura - 1, 10);
      g.fillStyle = '#eaffd0';
      g.fillText(texto, sx, topo + 6);

      const k = Math.max(0, Math.min(1, paradoT / PARADO_S));
      const bw = 52, bx = sx - bw / 2, by = topo - 6;
      g.globalAlpha = 0.92;
      g.fillStyle = 'rgba(5, 16, 11, 0.9)';
      g.fillRect(bx - 1, by - 1, bw + 2, 5);
      g.fillStyle = '#1d3a28';
      g.fillRect(bx, by, bw, 3);
      g.fillStyle = k >= 1 ? '#fef08a' : '#7ee0a1';
      g.fillRect(bx, by, Math.round(bw * k), 3);

      // Seta para o jogador achar o quadradinho embaixo do texto.
      g.globalAlpha = 0.85;
      g.fillStyle = '#ffd23f';
      g.beginPath();
      g.moveTo(sx, sy - 15);
      g.lineTo(sx - 3, sy - 20);
      g.lineTo(sx + 3, sy - 20);
      g.closePath();
      g.fill();
    }
    g.restore();
  }

  function key(ev) {
    if (!ativo) return false;
    if (ev && ev.type === 'keydown' && ev.code === 'Escape' && partidaAtiva && !transicao) {
      sairDaPartida();
      if (typeof ev.preventDefault === 'function') ev.preventDefault();
      return true;
    }
    return false;
  }

  function enter(game) {
    // Reentrar na praça depois de outro mapa: nada da partida sobrevive à saída do mapa.
    if (ativo || partidaAtiva || transicao || motor) leave(gameRef || game);
    ativo = true;
    gameRef = game || null;
    dentro = false;
    paradoT = 0;
    zonaCooldown = 0.4;
    precisaSair = false;
    avisoSemMotor = 0;
    transicao = null;
    partidaAtiva = false;
    fimMostrado = false;
    motor = null;
    ui = null;
    handlers = null;
    if (root) root.hidden = true;
    const body = bodyClassList();
    if (body) body.remove('futebol-ativo');
  }

  function leave(game) {
    const alvo = game || gameRef;
    const fechou = partidaAtiva || !!motor;
    if (transicao) {
      transicao = null;
      setFade(0);
    }
    if (fechou) fecharPartida();
    if (origem) restaurarOrigem(alvo);
    // fecharPartida mantém os controles travados durante o fade de saída. Ao trocar de mapa
    // não existe fade de saída: devolve imediatamente o estado de trava que a praça tinha.
    if (fechou && alvo) alvo.locked = !!saidaBloqueada;
    removerCamadas();
    motor = null;
    ui = null;
    handlers = null;
    origem = null;
    partidaAtiva = false;
    fimMostrado = false;
    transicao = null;
    ativo = false;
    gameRef = null;
    dentro = false;
    paradoT = 0;
    precisaSair = false;
    saidaBloqueada = false;
    zonaCooldown = 0;
    avisoSemMotor = 0;
    const body = bodyClassList();
    if (body) body.remove('futebol-ativo');
  }

  DL.FutebolPraca = {
    ZONA,
    PARADO_S,
    enter,
    leave,
    update,
    overlay,
    key,
    iniciarPartida,
    sairDaPartida,
    reiniciarPartida,
    emPartida: () => !!(partidaAtiva || transicao),
    emTransicao: () => !!transicao,
    naZona: () => !!dentro,
    progresso: () => Math.max(0, Math.min(1, paradoT / PARADO_S)),
  };
})();
