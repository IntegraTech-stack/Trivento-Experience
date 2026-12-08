/* Trivento Experience — tela da partida ONLINE de futebol na Praça Jovem.
   A fila ("Got Next", 6 spots), o host, as entradas e os snapshots ficam no runtime online
   (assets/js/minigames/quadra-futebol.js). Quando o jogador local está em campo, o runtime chama
     DL.FutebolPraca.abrirOnline({ meuId, fonte })   e, no fim/saída/desconexão,   DL.FutebolPraca.fecharOnline()
   Aqui ficam só a camada sobre a praça (fade + palco), o desenho da partida (DL.FutebolPartida)
   e o HUD/controles (DL.FutebolPracaUI). Não existe mais partida solo nem bots: todo jogador é humano.
   A trava dos controles da praça (game.locked) e a posição do jogador são do runtime online. */
(function () {
  'use strict';

  const DL = (window.DL = window.DL || {});
  const FADE_ENTRADA = 0.45;
  const FADE_SAIDA = 0.35;

  let ativo = false;
  let gameRef = null;
  let root = null;
  let stage = null;
  let fadeEl = null;
  let motor = null;
  let ui = null;
  let handlers = null;
  let fonteAtual = null;
  let aberta = false;
  let fimMostrado = false;
  let fade = null;          // { de, para, t, dur }

  const temMotor = () => !!(DL.FutebolPartida && typeof DL.FutebolPartida.open === 'function');
  const temUI = () => !!(DL.FutebolPracaUI && typeof DL.FutebolPracaUI.montar === 'function');

  function perfilJogador() {
    return DL.Perfil && typeof DL.Perfil.atual === 'function' ? DL.Perfil.atual() || null : null;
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
    root.setAttribute('aria-label', 'Partida de futebol online');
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
    for (const el of [root, fadeEl]) {
      if (el && el.parentNode && typeof el.parentNode.removeChild === 'function') el.parentNode.removeChild(el);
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
  function iniciarFade(de, para, dur) {
    fade = { de, para, t: 0, dur };
    setFade(de);
  }
  function passoFade(dt) {
    if (!fade) return;
    fade.t += dt;
    const k = Math.min(1, fade.t / fade.dur);
    setFade(fade.de + (fade.para - fade.de) * k);
    if (k >= 1) fade = null;
  }

  function atualizarUI(estado) {
    if (!ui || typeof ui.atualizar !== 'function' || !estado) return;
    try { ui.atualizar(estado); } catch (_) { /* a HUD não pode derrubar a partida */ }
  }
  function limparHandlers() {
    if (!handlers || !motor || typeof motor.off !== 'function') { handlers = null; return; }
    for (const ev of Object.keys(handlers)) {
      try { motor.off(ev, handlers[ev]); } catch (_) { /* módulo pode já ter sido destruído */ }
    }
    handlers = null;
  }

  /* Sair pela tela (botão SAIR, Esc, "Voltar à Praça"): quem decide é o runtime online,
     que tira o jogador da partida e depois chama fecharOnline(). */
  function pedirSaida() {
    const f = fonteAtual;
    if (!aberta) return;   // já fechando (ex.: onExit disparado durante o destroy)
    if (!f || typeof f.sair !== 'function') { fecharOnline(); return; }
    try { f.sair(); } catch (_) { fecharOnline(); }
  }

  function abrirOnline(op) {
    op = op || {};
    const fonte = op.fonte;
    if (!ativo || !fonte || typeof fonte.estado !== 'function' || typeof fonte.enviar !== 'function') return false;
    if (!temMotor() || !criarCamadas()) return false;
    if (aberta) fecharOnline(true);

    stage.innerHTML = '';
    root.hidden = false;
    const body = bodyClassList();
    if (body) body.add('futebol-ativo');
    fonteAtual = fonte;
    motor = DL.FutebolPartida;
    try {
      motor.open({ container: stage, meuId: op.meuId, online: fonte, playerProfile: perfilJogador(), onExit: pedirSaida });
    } catch (err) {
      motor = null;
      fonteAtual = null;
      root.hidden = true;
      if (body) body.remove('futebol-ativo');
      if (typeof console !== 'undefined') console.warn('[futebol] não foi possível abrir a tela online:', err);
      return false;
    }

    handlers = {
      state: atualizarUI,
      end(resultado) {
        if (fimMostrado || !ui || typeof ui.mostrarFim !== 'function') return;
        fimMostrado = true;
        // online não existe "jogar de novo" pela tela: a próxima partida sai da fila
        try { ui.mostrarFim(resultado || {}, { onExit: pedirSaida }); } catch (_) { /* HUD opcional */ }
      },
    };
    if (typeof motor.on === 'function') for (const ev of Object.keys(handlers)) motor.on(ev, handlers[ev]);

    if (temUI()) {
      ui = DL.FutebolPracaUI;
      try {
        ui.montar({
          container: stage,
          getEstado: () => (motor && typeof motor.getState === 'function' ? motor.getState() : null),
          onSair: pedirSaida,
          acoes: {
            move(x, y) { if (motor && motor.input) motor.input.move(x, y); },
            action(name, pressed) { if (motor && motor.input) motor.input.action(name, pressed); },
          },
        });
      } catch (_) { ui = null; }
    }
    aberta = true;
    fimMostrado = false;
    if (typeof motor.getState === 'function') atualizarUI(motor.getState());
    if (motor.getState && motor.getState().phase === 'fim' && handlers) handlers.end(null);
    iniciarFade(1, 0, FADE_ENTRADA);
    if (DL.sfx && typeof DL.sfx.blip === 'function') { try { DL.sfx.blip(); } catch (_) { /* áudio */ } }
    return true;
  }

  function fecharOnline(semFade) {
    const estavaAberta = aberta;
    aberta = false;          // antes de destruir: um onExit tardio não reabre a saída
    limparHandlers();
    const m = motor, u = ui;
    motor = null;
    ui = null;
    fonteAtual = null;
    if (m && typeof m.destroy === 'function') { try { m.destroy(); } catch (_) { /* segue limpando */ } }
    if (u && typeof u.desmontar === 'function') { try { u.desmontar(); } catch (_) { /* idem */ } }
    fimMostrado = false;
    if (stage) {
      if (typeof stage.replaceChildren === 'function') stage.replaceChildren();
      else stage.innerHTML = '';
    }
    if (root) root.hidden = true;
    const body = bodyClassList();
    if (body) body.remove('futebol-ativo');
    if (estavaAberta && !semFade && fadeEl) iniciarFade(0.85, 0, FADE_SAIDA);
    else { fade = null; setFade(0); }
  }

  function update(game, dt) {
    if (!ativo) return;
    gameRef = game || gameRef;
    passoFade(Math.max(0, Math.min(Number(dt) || 0, 0.1)));
  }

  function key(ev) {
    // o Esc dentro da partida é tratado pelo próprio motor (sai via runtime)
    return !!(ativo && aberta && ev && ev.type === 'keydown' && ev.code === 'Escape');
  }

  function enter(game) {
    if (ativo) leave(gameRef || game);
    ativo = true;
    gameRef = game || null;
  }

  function leave() {
    if (aberta || motor) fecharOnline(true);
    removerCamadas();
    fade = null;
    ativo = false;
    gameRef = null;
    const body = bodyClassList();
    if (body) body.remove('futebol-ativo');
  }

  DL.FutebolPraca = {
    enter,
    leave,
    update,
    overlay() { /* a entrada agora é pelos spots da fila online (quadra-futebol.js) */ },
    key,
    abrirOnline,
    fecharOnline: () => fecharOnline(false),
    sairDaPartida: pedirSaida,
    emPartida: () => aberta,
  };
})();
