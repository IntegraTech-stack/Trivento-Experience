/* Trivento Experience — Futebol da Praça Jovem: HUD e controles.
   Camada de interface pura (sem regras de partida). O motor manda o estado em
   DL.FutebolPartida; esta UI desenha placar/cronômetro/habilidades, captura os
   controles de toque (joystick + botões) e devolve as ações para o motor.

   Contrato:
     DL.FutebolPracaUI.montar({ container, getEstado, onSair?, acoes: { move, action } })  (onSair = botão SAIR)
     DL.FutebolPracaUI.atualizar(estado)
     DL.FutebolPracaUI.mostrarFim(resultado, { onRestart?, onExit })  (sem onRestart o botão some)
     DL.FutebolPracaUI.desmontar()

   O teclado é responsabilidade do motor (WASD/setas, J/K/L, Shift, Q/E); aqui
   só acendemos os botões correspondentes, sem duplicar o comando. */
(function () {
  'use strict';

  const DL = (window.DL = window.DL || {});
  const BODY_CLASS = 'fp-partida-ativa';
  const DEADZONE = 0.16;
  const KEY_ACTIONS = Object.freeze({
    KeyJ: 'pass',
    KeyK: 'shoot',
    ShiftLeft: 'sprint',
    ShiftRight: 'sprint',
    KeyL: 'tackle',
    KeyQ: 'skill1',
    KeyE: 'skill2',
  });
  const ACTION_NAMES = Object.freeze(['pass', 'shoot', 'sprint', 'tackle', 'skill1', 'skill2']);

  const ICONS = Object.freeze({
    pass:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5 6h6v2h3v8h-3v2H5v-2H3V8h2z"></path><path fill="currentColor" d="M12 11h4v2h-4z"></path><path fill="currentColor" d="M16 8h2v2h2v4h-2v2h-2v-2h2v-4h-2z"></path></svg>',
    shoot:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 14h6v2h2v4h-2v2H3v-2H1v-4h2z"></path><path fill="currentColor" d="M13 3h2v2h2v2h2v2h-2v2h-2V9h-2V7h2z"></path><path fill="currentColor" d="M14 11h2v9h-2z"></path></svg>',
    sprint:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13 2h7l-4 8h5L9 22l3-9H6z"></path></svg>',
    tackle:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M12 2h8v8c0 6-4 9-8 12-4-3-8-6-8-12V2h8zm0 3-5 1v5c0 4 3 6 5 8 2-2 5-4 5-8V6l-5-1z"></path></svg>',
    skill1:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2l2 6h6l-5 4 2 7-5-4-5 4 2-7-5-4h6z"></path></svg>',
    skill2:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"></path><path fill="currentColor" d="M18 14l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"></path></svg>',
  });

  const ACTIONS = Object.freeze([
    { name: 'pass', label: 'Passe', key: 'J', icon: ICONS.pass },
    { name: 'shoot', label: 'Chute', key: 'K', icon: ICONS.shoot },
    { name: 'sprint', label: 'Corrida', key: 'Shift', icon: ICONS.sprint },
    { name: 'tackle', label: 'Desarme', key: 'L', icon: ICONS.tackle },
    { name: 'skill1', label: 'Especial 1', key: 'Q', icon: ICONS.skill1 },
    { name: 'skill2', label: 'Especial 2', key: 'E', icon: ICONS.skill2 },
  ]);

  const noop = () => {};

  let root = null;
  let actions = null;
  let readState = null;
  let els = null;
  let listeners = [];
  let stickPointer = null;
  let lastMove = { x: 0, y: 0 };
  let pressedCounts = new Map();
  let pointerActions = new Map();
  let keysDown = new Set();
  let announceTimer = 0;
  let resultFocusTimer = 0;
  let lastState = null;
  let lastScore = null;
  let sawRunning = false;
  let resultVisible = false;
  let resultCallbacks = null;
  let onSair = null;
  let pulseTimers = new Map();

  const cache = {
    blue: null, red: null, clock: null, phase: null, poss: undefined, pulse: null,
    clockLow: null, staminaState: null, paused: null, aria: null, cd: Object.create(null),
  };

  function toInt(v) {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  }

  function clamp01(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(1, n));
  }

  function formatClock(seconds) {
    const s = Math.max(0, Math.ceil(Number(seconds) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  }

  function setText(el, value) {
    if (!el) return;
    const text = String(value);
    if (el.textContent !== text) el.textContent = text;
  }

  function setHidden(el, hidden) {
    if (!el) return;
    if (el.hidden !== hidden) el.hidden = hidden;
  }

  function toggle(el, cls, on) {
    if (!el || !el.classList) return;
    if (on) el.classList.add(cls);
    else el.classList.remove(cls);
  }

  function getEl(sel) {
    return root && typeof root.querySelector === 'function' ? root.querySelector(sel) : null;
  }

  function actionsMarkup() {
    return ACTIONS.map((a) => (
      '<button type="button" class="fp-act fp-act--' + a.name + '" data-fp-action="' + a.name +
      '" aria-label="' + a.label + ' (tecla ' + a.key + ')">' +
        '<span class="fp-act__cd" data-fp-cd="' + a.name + '" aria-hidden="true"></span>' +
        '<span class="fp-act__icon" aria-hidden="true">' + a.icon + '</span>' +
        '<span class="fp-act__text">' + a.label + '</span>' +
        '<kbd class="fp-act__key">' + a.key + '</kbd>' +
      '</button>'
    )).join('');
  }

  function markup() {
    return (
      '<button type="button" class="fp-leave" data-fp-leave aria-label="Sair da partida">Sair</button>' +
      '<div class="fp-top">' +
        '<div class="fp-scoreboard" data-fp-scoreboard role="group" aria-label="Placar da partida">' +
          '<div class="fp-team fp-team--blue" data-fp-team="blue">' +
            '<span class="fp-team__tag">AZ</span>' +
            '<span class="fp-team__name">Azul</span>' +
            '<strong class="fp-team__score" data-fp-score-blue>0</strong>' +
          '</div>' +
          '<div class="fp-clock">' +
            '<span class="fp-clock__phase" data-fp-phase>1º tempo</span>' +
            '<span class="fp-clock__time" data-fp-clock>2:00</span>' +
            '<span class="fp-clock__poss" data-fp-poss></span>' +
          '</div>' +
          '<div class="fp-team fp-team--red" data-fp-team="red">' +
            '<strong class="fp-team__score" data-fp-score-red>0</strong>' +
            '<span class="fp-team__name">Vermelho</span>' +
            '<span class="fp-team__tag">VM</span>' +
          '</div>' +
        '</div>' +
        '<div class="fp-pulse" data-fp-pulse>' +
          '<span class="fp-pulse__label">Stamina</span>' +
          '<span class="fp-pulse__track"><i data-fp-stamina></i></span>' +
          '<span class="fp-pulse__pct" data-fp-stamina-pct>100%</span>' +
        '</div>' +
      '</div>' +

      '<div class="fp-announce" data-fp-announce role="status" aria-live="assertive" hidden>' +
        '<span class="fp-announce__big" data-fp-announce-big></span>' +
        '<span class="fp-announce__small" data-fp-announce-small></span>' +
      '</div>' +

      '<div class="fp-stick" data-fp-stick role="group" aria-label="Joystick virtual: arraste para mover">' +
        '<span class="fp-stick__knob" data-fp-knob aria-hidden="true"></span>' +
      '</div>' +

      '<div class="fp-actions" data-fp-actions role="group" aria-label="Habilidades da partida">' +
        '<span class="fp-actions__tag" aria-hidden="true">Habilidades</span>' +
        actionsMarkup() +
      '</div>' +

      '<div class="fp-result" data-fp-result role="dialog" aria-modal="true" aria-labelledby="fp-result-title" hidden>' +
        '<div class="fp-result__box" data-fp-result-box>' +
          '<p class="fp-result__eyebrow">Fim de partida</p>' +
          '<h2 class="fp-result__title" id="fp-result-title" data-fp-result-title>Vitória do Azul</h2>' +
          '<p class="fp-result__sub" data-fp-result-sub>Placar final</p>' +
          '<div class="fp-result__score" aria-label="Placar final">' +
            '<span class="fp-result__team fp-result__team--blue"><small>Azul</small><b data-fp-result-blue>0</b></span>' +
            '<span class="fp-result__x" aria-hidden="true">×</span>' +
            '<span class="fp-result__team fp-result__team--red"><small>Vermelho</small><b data-fp-result-red>0</b></span>' +
          '</div>' +
          '<div class="fp-result__buttons">' +
            '<button type="button" class="fp-result__btn fp-result__btn--restart" data-fp-restart>Jogar novamente</button>' +
            '<button type="button" class="fp-result__btn fp-result__btn--exit" data-fp-exit>Voltar à Praça Jovem</button>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function cacheElements() {
    const cd = Object.create(null);
    const btns = Object.create(null);
    if (root && typeof root.querySelectorAll === 'function') {
      for (const btn of root.querySelectorAll('[data-fp-action]')) {
        const name = btn.getAttribute('data-fp-action');
        if (name) btns[name] = btn;
      }
      for (const bar of root.querySelectorAll('[data-fp-cd]')) {
        const name = bar.getAttribute('data-fp-cd');
        if (name) cd[name] = bar;
      }
    }
    els = {
      scoreboard: getEl('[data-fp-scoreboard]'),
      teamBlue: getEl('[data-fp-team="blue"]'),
      teamRed: getEl('[data-fp-team="red"]'),
      blue: getEl('[data-fp-score-blue]'),
      red: getEl('[data-fp-score-red]'),
      clock: getEl('[data-fp-clock]'),
      phase: getEl('[data-fp-phase]'),
      poss: getEl('[data-fp-poss]'),
      pulse: getEl('[data-fp-pulse]'),
      stamina: getEl('[data-fp-stamina]'),
      staminaPct: getEl('[data-fp-stamina-pct]'),
      announce: getEl('[data-fp-announce]'),
      announceBig: getEl('[data-fp-announce-big]'),
      announceSmall: getEl('[data-fp-announce-small]'),
      stick: getEl('[data-fp-stick]'),
      knob: getEl('[data-fp-knob]'),
      actions: getEl('[data-fp-actions]'),
      result: getEl('[data-fp-result]'),
      resultBox: getEl('[data-fp-result-box]'),
      resultTitle: getEl('[data-fp-result-title]'),
      resultSub: getEl('[data-fp-result-sub]'),
      resultBlue: getEl('[data-fp-result-blue]'),
      resultRed: getEl('[data-fp-result-red]'),
      restart: getEl('[data-fp-restart]'),
      exit: getEl('[data-fp-exit]'),
      leave: getEl('[data-fp-leave]'),
      cd,
      btns,
    };
  }

  function on(target, type, fn, options) {
    if (!target || typeof target.addEventListener !== 'function') return;
    target.addEventListener(type, fn, options);
    listeners.push({ target, type, fn, options });
  }

  function callAction(name, pressed) {
    if (actions && typeof actions.action === 'function') actions.action(name, !!pressed);
  }

  function callMove(x, y) {
    if (Math.abs(x - lastMove.x) < 0.01 && Math.abs(y - lastMove.y) < 0.01) return;
    lastMove = { x, y };
    if (actions && typeof actions.move === 'function') actions.move(x, y);
  }

  /* ------------------------------------------------------------------ */
  /* Ações de toque                                                     */
  /* ------------------------------------------------------------------ */
  function pressAction(name, btn, ev) {
    if (ev) {
      if (ev.pointerType === 'mouse' && ev.button != null && ev.button !== 0) return;
      if (typeof ev.preventDefault === 'function') ev.preventDefault();
      if (ev.pointerId != null) {
        if (pointerActions.has(ev.pointerId)) return;
        pointerActions.set(ev.pointerId, name);
        if (btn && typeof btn.setPointerCapture === 'function') {
          try { btn.setPointerCapture(ev.pointerId); } catch (_) { /* sem captura: o pointerup global cobre */ }
        }
      }
    }
    const count = (pressedCounts.get(name) || 0) + 1;
    pressedCounts.set(name, count);
    if (count === 1) {
      if (btn && btn.classList) btn.classList.add('is-pressed');
      callAction(name, true);
    }
  }

  function releaseAction(name, btn) {
    const count = pressedCounts.get(name) || 0;
    if (!count) return;
    if (count > 1) {
      pressedCounts.set(name, count - 1);
      return;
    }
    pressedCounts.delete(name);
    if (btn && btn.classList) btn.classList.remove('is-pressed');
    callAction(name, false);
  }

  function pointerRelease(ev) {
    if (!ev || ev.pointerId == null) return;
    const name = pointerActions.get(ev.pointerId);
    if (!name) return;
    pointerActions.delete(ev.pointerId);
    releaseAction(name, els && els.btns ? els.btns[name] : null);
  }

  function pulseAction(name, btn) {
    if (pressedCounts.get(name)) return;
    pressAction(name, btn, null);
    const timer = setTimeout(() => {
      pulseTimers.delete(name);
      releaseAction(name, btn);
    }, 150);
    pulseTimers.set(name, timer);
  }

  /* ------------------------------------------------------------------ */
  /* Joystick                                                           */
  /* ------------------------------------------------------------------ */
  function updateStick(ev) {
    if (!els || !els.stick) return;
    const rect = els.stick.getBoundingClientRect ? els.stick.getBoundingClientRect() : null;
    if (!rect) return;
    const radius = Math.max(1, Math.min(rect.width || 0, rect.height || 0) / 2);
    const travel = Math.max(1, radius * 0.62);
    let dx = (Number(ev.clientX) || 0) - (rect.left + rect.width / 2);
    let dy = (Number(ev.clientY) || 0) - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    if (dist > travel) {
      dx = (dx / dist) * travel;
      dy = (dy / dist) * travel;
    }
    const nx = dx / travel;
    const ny = dy / travel;
    const mag = Math.min(1, Math.hypot(nx, ny));
    let mx = 0;
    let my = 0;
    if (mag > DEADZONE) {
      const k = ((mag - DEADZONE) / (1 - DEADZONE)) / mag;
      mx = nx * k;
      my = ny * k;
    }
    if (els.knob && els.knob.style) {
      els.knob.style.transform = 'translate(calc(-50% + ' + dx.toFixed(1) + 'px), calc(-50% + ' +
        dy.toFixed(1) + 'px))';
    }
    callMove(mx, my);
  }

  function stickDown(ev) {
    if (!els || !els.stick || stickPointer != null) return;
    if (ev.pointerType === 'mouse' && ev.button != null && ev.button !== 0) return;
    if (typeof ev.preventDefault === 'function') ev.preventDefault();
    stickPointer = ev.pointerId;
    if (els.stick.classList) els.stick.classList.add('is-active');
    if (typeof els.stick.setPointerCapture === 'function') {
      try { els.stick.setPointerCapture(ev.pointerId); } catch (_) { /* opcional */ }
    }
    updateStick(ev);
  }

  function stickMove(ev) {
    if (stickPointer == null || ev.pointerId !== stickPointer) return;
    if (typeof ev.preventDefault === 'function') ev.preventDefault();
    updateStick(ev);
  }

  function resetStick() {
    stickPointer = null;
    if (els && els.stick && els.stick.classList) els.stick.classList.remove('is-active');
    if (els && els.knob && els.knob.style) els.knob.style.transform = 'translate(-50%, -50%)';
    callMove(0, 0);
  }

  function stickEnd(ev) {
    if (ev && ev.pointerId != null && ev.pointerId !== stickPointer) return;
    resetStick();
  }

  function globalPointerUp(ev) {
    pointerRelease(ev);
    if (ev && ev.pointerId != null && ev.pointerId === stickPointer) resetStick();
  }

  /* ------------------------------------------------------------------ */
  /* Teclado: espelho visual apenas                                     */
  /* ------------------------------------------------------------------ */
  function syncKeyVisuals() {
    if (!els || !els.btns) return;
    const active = new Set();
    for (const code of keysDown) {
      const name = KEY_ACTIONS[code];
      if (name) active.add(name);
    }
    for (const name of ACTION_NAMES) {
      const btn = els.btns[name];
      if (!btn || !btn.classList) continue;
      if (active.has(name)) btn.classList.add('is-key');
      else btn.classList.remove('is-key');
    }
  }

  function onKeyDown(ev) {
    if (!ev || !ev.code || ev.repeat) return;
    if (!KEY_ACTIONS[ev.code]) return;
    keysDown.add(ev.code);
    syncKeyVisuals();
  }

  function onKeyUp(ev) {
    if (!ev || !ev.code) return;
    keysDown.delete(ev.code);
    syncKeyVisuals();
  }

  function releaseHeld() {
    // Solta tudo de uma vez: mesmo que dois dedos tenham segurado o mesmo botão,
    // o motor recebe um único "pressed: false" ao perder o foco.
    for (const name of Array.from(pressedCounts.keys())) {
      const btn = els && els.btns ? els.btns[name] : null;
      if (btn && btn.classList) btn.classList.remove('is-pressed');
      callAction(name, false);
    }
    pressedCounts.clear();
    pointerActions.clear();
    keysDown.clear();
    syncKeyVisuals();
    resetStick();
    for (const timer of pulseTimers.values()) clearTimeout(timer);
    pulseTimers.clear();
  }

  /* ------------------------------------------------------------------ */
  /* Estado do motor                                                    */
  /* ------------------------------------------------------------------ */
  function showAnnounce(big, small, tone, ms) {
    if (!els || !els.announce) return;
    clearTimeout(announceTimer);
    setText(els.announceBig, big);
    setText(els.announceSmall, small || '');
    els.announce.classList.remove('is-on', 'fp-announce--blue', 'fp-announce--red');
    if (tone === 'blue') els.announce.classList.add('fp-announce--blue');
    else if (tone === 'red') els.announce.classList.add('fp-announce--red');
    els.announce.hidden = false;
    // reinicia a animação CSS mesmo quando o placar muda em sequência
    void els.announce.offsetWidth;
    els.announce.classList.add('is-on');
    announceTimer = setTimeout(() => {
      if (!els || !els.announce) return;
      els.announce.classList.remove('is-on');
      els.announce.hidden = true;
    }, ms || 1600);
  }

  function updateScore(blue, red) {
    const previous = lastScore;
    lastScore = { blue, red };
    if (cache.blue !== blue) {
      cache.blue = blue;
      setText(els.blue, blue);
    }
    if (cache.red !== red) {
      cache.red = red;
      setText(els.red, red);
    }
    if (previous && !resultVisible) {
      if (blue > previous.blue) showAnnounce('GOL!', 'Azul ' + blue + ' × ' + red + ' Vermelho', 'blue', 1600);
      else if (red > previous.red) showAnnounce('GOL!', 'Azul ' + blue + ' × ' + red + ' Vermelho', 'red', 1600);
    }
  }

  function updateClock(state) {
    if (state.timeLeft == null || !els || !els.clock) return;
    const timeLeft = Math.max(0, Number(state.timeLeft) || 0);
    const text = formatClock(timeLeft);
    if (cache.clock !== text) {
      cache.clock = text;
      setText(els.clock, text);
    }
    const low = timeLeft > 0 && timeLeft <= 15;
    if (cache.clockLow !== low) {
      cache.clockLow = low;
      toggle(els.clock, 'is-low', low);
    }
    let phase;
    if (resultVisible) phase = 'Fim de jogo';
    else if (state.paused) phase = 'Pausa';
    else if (state.running === false) phase = 'Aguarde';
    else {
      const duration = Number(state.duration);
      phase = duration > 0 && timeLeft <= duration / 2 ? '2º tempo' : '1º tempo';
    }
    if (cache.phase !== phase) {
      cache.phase = phase;
      setText(els.phase, phase);
    }
  }

  function updatePossession(state) {
    const possession = state.possession === 'blue' || state.possession === 'red' ? state.possession : null;
    if (cache.poss === possession) return;
    cache.poss = possession;
    toggle(els.teamBlue, 'is-posse', possession === 'blue');
    toggle(els.teamRed, 'is-posse', possession === 'red');
    setText(els.poss, possession === 'blue' ? 'Posse: Azul' : possession === 'red' ? 'Posse: Vermelho' : '');
  }

  function updateStamina(state) {
    if (state.stamina == null) return;
    const value = clamp01(state.stamina);
    const pct = Math.round(value * 100);
    if (cache.pulse !== pct) {
      cache.pulse = pct;
      if (els.stamina && els.stamina.style) els.stamina.style.width = pct + '%';
      setText(els.staminaPct, pct + '%');
    }
    const low = value <= 0.25;
    const mid = !low && value <= 0.5;
    const staminaState = low ? 'low' : mid ? 'mid' : 'ok';
    if (cache.staminaState !== staminaState) {
      cache.staminaState = staminaState;
      toggle(els.pulse, 'is-low', low);
      toggle(els.pulse, 'is-mid', mid);
    }
  }

  function updateCooldowns(state) {
    const cooldowns = state.cooldowns && typeof state.cooldowns === 'object' ? state.cooldowns : {};
    for (const name of ACTION_NAMES) {
      const bar = els && els.cd ? els.cd[name] : null;
      if (!bar) continue;
      const value = Math.round(clamp01(cooldowns[name]) * 100) / 100;
      if (cache.cd[name] === value) continue;
      cache.cd[name] = value;
      if (bar.style) bar.style.transform = 'scaleY(' + value + ')';
      const btn = els.btns[name];
      toggle(btn, 'is-cooling', value > 0.015);
    }
  }

  function updateAria(blue, red) {
    if (!els || !els.scoreboard) return;
    const label = 'Placar: Azul ' + blue + ', Vermelho ' + red + '. ' +
      (cache.clock || '2:00') + ' restantes.';
    if (cache.aria === label) return;
    cache.aria = label;
    if (typeof els.scoreboard.setAttribute === 'function') els.scoreboard.setAttribute('aria-label', label);
  }

  function resetCache() {
    cache.blue = null;
    cache.red = null;
    cache.clock = null;
    cache.phase = null;
    cache.poss = undefined;
    cache.pulse = null;
    cache.clockLow = null;
    cache.staminaState = null;
    cache.paused = null;
    cache.aria = null;
    cache.cd = Object.create(null);
  }

  function atualizar(estado) {
    if (!root) return false;
    let state = estado;
    if (!state && typeof readState === 'function') {
      try { state = readState(); } catch (_) { return false; }
    }
    if (!state || typeof state !== 'object') return false;
    lastState = state;

    const score = state.score && typeof state.score === 'object' ? state.score : {};
    const blue = toInt(score.blue);
    const red = toInt(score.red);
    updateScore(blue, red);
    updateClock(state);
    updatePossession(state);
    updateStamina(state);
    updateCooldowns(state);
    updateAria(blue, red);

    const paused = !!state.paused;
    if (cache.paused !== paused) {
      cache.paused = paused;
      toggle(root, 'is-paused', paused);
    }

    if (state.running === true && !sawRunning && !resultVisible) {
      sawRunning = true;
      showAnnounce('APITOU!', 'Bola rolando', 'gold', 1300);
    } else if (state.running === true) {
      sawRunning = true;
    }
    return true;
  }

  /* ------------------------------------------------------------------ */
  /* Fim de partida                                                     */
  /* ------------------------------------------------------------------ */
  function hideResult() {
    resultVisible = false;
    setHidden(els && els.result, true);
    toggle(root, 'is-ended', false);
    clearTimeout(resultFocusTimer);
  }

  function mostrarFim(resultado, callbacks) {
    if (!root || !els || !els.result) return false;
    const res = resultado && typeof resultado === 'object' ? resultado : {};
    const fallback = lastState && lastState.score ? lastState.score : {};
    const source = res.score && typeof res.score === 'object' ? res.score : fallback;
    const blue = toInt(source.blue);
    const red = toInt(source.red);
    let winner = res.winner;
    if (winner !== 'blue' && winner !== 'red' && winner !== 'draw') {
      winner = blue > red ? 'blue' : red > blue ? 'red' : 'draw';
    }
    resultCallbacks = {
      onRestart: callbacks && typeof callbacks.onRestart === 'function' ? callbacks.onRestart : null,
      onExit: callbacks && typeof callbacks.onExit === 'function' ? callbacks.onExit : null,
    };
    setText(els.resultBlue, blue);
    setText(els.resultRed, red);
    setText(els.resultTitle, winner === 'blue' ? 'Vitória do Azul' :
      winner === 'red' ? 'Vitória do Vermelho' : 'Empate');
    setText(els.resultSub, 'Placar final');
    if (els.resultBox && els.resultBox.classList) {
      els.resultBox.classList.remove('is-blue', 'is-red', 'is-draw');
      els.resultBox.classList.add(winner === 'blue' ? 'is-blue' : winner === 'red' ? 'is-red' : 'is-draw');
    }
    // sem onRestart (partida online: a próxima sai da fila) o botão "Jogar novamente" some
    if (els.restart) {
      els.restart.disabled = !resultCallbacks.onRestart;
      els.restart.hidden = !resultCallbacks.onRestart;
    }
    if (els.exit) els.exit.disabled = false;
    clearTimeout(announceTimer);
    if (els.announce) {
      els.announce.classList.remove('is-on');
      els.announce.hidden = true;
    }
    resultVisible = true;
    setHidden(els.result, false);
    toggle(root, 'is-ended', true);
    clearTimeout(resultFocusTimer);
    resultFocusTimer = setTimeout(() => {
      const alvo = els && (els.restart && !els.restart.hidden ? els.restart : els.exit);
      if (!resultVisible || !alvo || typeof alvo.focus !== 'function') return;
      try { alvo.focus({ preventScroll: true }); } catch (_) {
        try { alvo.focus(); } catch (__) { /* sem foco: segue clicável */ }
      }
    }, 60);
    return true;
  }

  function reiniciar() {
    if (!resultVisible) return;
    const cb = resultCallbacks && resultCallbacks.onRestart;
    hideResult();
    lastScore = null;
    sawRunning = false;
    resetCache();
    setText(els.blue, 0);
    setText(els.red, 0);
    if (els.pulse) {
      toggle(els.pulse, 'is-low', false);
      toggle(els.pulse, 'is-mid', false);
    }
    if (typeof cb === 'function') cb();
    atualizar();
  }

  function sair() {
    const cb = resultCallbacks && resultCallbacks.onExit;
    if (typeof cb === 'function') cb();
    else hideResult();
  }

  /* ------------------------------------------------------------------ */
  /* Montagem / desmontagem                                             */
  /* ------------------------------------------------------------------ */
  function bindEvents() {
    if (!root) return;
    on(root, 'contextmenu', (ev) => {
      const target = ev && ev.target;
      if (target && typeof target.closest === 'function' && target.closest('.fp-actions, .fp-stick')) {
        if (typeof ev.preventDefault === 'function') ev.preventDefault();
      }
    });
    for (const btn of root.querySelectorAll('[data-fp-action]')) {
      const name = btn.getAttribute('data-fp-action');
      if (!name) continue;
      on(btn, 'pointerdown', (ev) => pressAction(name, btn, ev));
      on(btn, 'pointerup', pointerRelease);
      on(btn, 'pointercancel', pointerRelease);
      on(btn, 'lostpointercapture', pointerRelease);
      on(btn, 'click', (ev) => {
        if (ev && ev.detail === 0) pulseAction(name, btn);
      });
    }
    if (els.stick) {
      on(els.stick, 'pointerdown', stickDown);
      on(els.stick, 'pointermove', stickMove);
      on(els.stick, 'pointerup', stickEnd);
      on(els.stick, 'pointercancel', stickEnd);
      on(els.stick, 'lostpointercapture', stickEnd);
    }
    on(window, 'pointerup', globalPointerUp);
    on(window, 'pointercancel', globalPointerUp);
    on(window, 'blur', releaseHeld);
    on(document, 'visibilitychange', () => { if (document.hidden) releaseHeld(); });
    on(window, 'keydown', onKeyDown);
    on(window, 'keyup', onKeyUp);
    if (els.restart) on(els.restart, 'click', reiniciar);
    if (els.exit) on(els.exit, 'click', sair);
    if (els.leave) on(els.leave, 'click', () => { if (typeof onSair === 'function') onSair(); });
  }

  function montar(options) {
    const opts = options && typeof options === 'object' ? options : {};
    if (typeof document === 'undefined' || !document.body) return false;
    if (root) desmontar();

    const container = opts.container && typeof opts.container.appendChild === 'function'
      ? opts.container
      : document.body;
    readState = typeof opts.getEstado === 'function' ? opts.getEstado : null;
    onSair = typeof opts.onSair === 'function' ? opts.onSair : null;
    actions = {
      move: opts.acoes && typeof opts.acoes.move === 'function' ? opts.acoes.move : noop,
      action: opts.acoes && typeof opts.acoes.action === 'function' ? opts.acoes.action : noop,
    };

    root = document.createElement('div');
    root.className = 'fp-ui';
    root.setAttribute('data-fp-ui', '');
    root.innerHTML = markup();
    container.appendChild(root);
    cacheElements();
    setHidden(els.result, true);
    setHidden(els.announce, true);
    bindEvents();
    document.body.classList.add(BODY_CLASS);

    lastState = null;
    lastScore = null;
    sawRunning = false;
    resultVisible = false;
    resultCallbacks = null;
    stickPointer = null;
    lastMove = { x: 0, y: 0 };
    pressedCounts.clear();
    pointerActions.clear();
    keysDown.clear();
    pulseTimers.clear();
    resetCache();
    if (els.actions) {
      // mantém o HUD fora do alcance do teclado do jogo até o primeiro estado
      els.actions.setAttribute('aria-live', 'off');
    }

    // primeiro desenho com o estado atual do motor (se ele já estiver disponível)
    if (readState) {
      try { atualizar(readState()); } catch (_) { /* o próximo 'state' preenche */ }
    }
    return true;
  }

  function desmontar() {
    clearTimeout(announceTimer);
    clearTimeout(resultFocusTimer);
    for (const timer of pulseTimers.values()) clearTimeout(timer);
    pulseTimers.clear();

    for (const entry of listeners) {
      const target = entry.target;
      if (target && typeof target.removeEventListener === 'function') {
        try { target.removeEventListener(entry.type, entry.fn, entry.options); } catch (_) { /* nada */ }
      }
    }
    listeners = [];

    if (root && root.parentNode && typeof root.parentNode.removeChild === 'function') {
      try { root.parentNode.removeChild(root); } catch (_) { /* já removido */ }
    }
    if (typeof document !== 'undefined' && document.body && document.body.classList) {
      document.body.classList.remove(BODY_CLASS);
    }
    root = null;
    els = null;
    actions = null;
    readState = null;
    onSair = null;
    stickPointer = null;
    lastMove = { x: 0, y: 0 };
    pressedCounts.clear();
    pointerActions.clear();
    keysDown.clear();
    lastState = null;
    lastScore = null;
    sawRunning = false;
    resultVisible = false;
    resultCallbacks = null;
    resetCache();
    return true;
  }

  DL.FutebolPracaUI = {
    montar,
    atualizar,
    mostrarFim,
    desmontar,
    montado: () => !!root,
  };
})();
