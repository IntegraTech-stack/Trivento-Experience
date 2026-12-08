/* Trivento Experience — Vôlei de Quadra / Areia Online (Praça Jovem).
   Runtime, fila no chão ("Got Next" 6 spots), câmera de transmissão (visão da rede),
   indicador de queda da bola, HUD de placar/toques/estamina, timing bar de saque/cortada,
   animações pixel art e ponte com DL.QuadraVoleiLogica (motor) e DL.Online.QuadraVolei (rede). */
(function () {
  'use strict';

  const DL = (window.DL = window.DL || {});
  const T = DL.T || 16;
  const R = DL.R || ((g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); });
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;

  // Origem da quadra de vôlei no mundo da Praça Jovem (LVOLEI x0=3.5, y0=14+OV=17)
  const COURT_OX = 3.5 * T;
  const COURT_OY = 17.0 * T;
  const QUADRA_PADRAO = { w: 96, h: 96, rede: 48, alturaRede: 30 };

  // 6 blocos luminosos "Got Next" na calçada ao lado da quadra de vôlei (x=12.6, y=17.3..22.7)
  const SPOT_POS = {
    A1: { x: 12.6 * T, y: 17.3 * T, time: 'A', label: 'A1' },
    A2: { x: 12.6 * T, y: 18.3 * T, time: 'A', label: 'A2' },
    A3: { x: 12.6 * T, y: 19.3 * T, time: 'A', label: 'A3' },
    B1: { x: 12.6 * T, y: 20.7 * T, time: 'B', label: 'B1' },
    B2: { x: 12.6 * T, y: 21.7 * T, time: 'B', label: 'B2' },
    B3: { x: 12.6 * T, y: 22.7 * T, time: 'B', label: 'B3' },
  };
  const SPOT_KEYS = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3'];
  const ENTER_RADIUS = 10;
  const EXIT_RADIUS = 15;
  const INPUT_TIMEOUT_S = 0.4;
  const FIM_RESET_S = 6.0;
  const ABANDONO_RESET_S = 3.0;
  const ENTRADA_NEUTRA = Object.freeze({
    mx: 0, my: 0, correr: false, acao: false, passe: false, bloqueio: false,
  });

  // Estado do runtime
  let ativo = false;
  let gameRef = null;
  let sessao = null;
  let fila = null;
  let partida = null;
  let modoAtual = 1;
  let meuSpot = null;
  let spotCooldown = 0;
  let emQuadra = false;
  let saiuLocalmente = false;
  let seqEntrada = 0;
  let seqSnap = 0;
  let accumStep = 0;
  let accumSendInput = 0;
  let accumSendSnap = 0;
  let accumSendFila = 0;
  let fimTimer = -1;
  let motivoFim = 'fim';
  let hostAnterior = null;
  let entradasRemotas = new Map();
  let teclas = new Set();
  let mouseDownLeft = false;
  let mouseDownRight = false;
  let listenersGlobais = false;
  let shakeT = 0;
  let toastTimer = 0;
  let cam = { x: 48, y: 48, zoom: 1.0 };
  let animClock = 0;
  let perfis = new Map();
  const sheetCache = new WeakMap();
  const poseCache = new WeakMap();
  const atoresOcultos = new Map();
  const atoresPartida = new Map();
  const interpJogadores = new Map();
  let interpBola = null;
  let lastDt = 1 / 60;
  const hudCache = {
    queueHidden: null, queueText: '', queueCountHidden: null, queueCount: '',
    emQuadra: null, scoreA: '', scoreB: '', saque: '', mode: '', clock: '',
    touchesHidden: null, touchesText: '', touchesMax: null,
    staminaPct: -1, staminaLow: null, resultHidden: null,
    resultTitle: '', resultScore: '',
  };

  // DOM elements
  let root = null;
  let broadcastEl = null;
  let canvas = null;
  let ctx = null;
  let hudEl = null;
  let scoreAEl = null;
  let scoreBEl = null;
  let teamAEl = null;
  let teamBEl = null;
  let modeEl = null;
  let clockEl = null;
  let touchesEl = null;
  let queueBannerEl = null;
  let queueTextEl = null;
  let queueCountEl = null;
  let toastEl = null;
  let controlsEl = null;
  let staminaFillEl = null;
  let resultEl = null;
  let resultTitleEl = null;
  let resultScoreEl = null;

  const L = () => DL.QuadraVoleiLogica || null;
  const F = () => {
    const motor = L();
    if (motor && typeof motor.novaFila === 'function') return motor;
    return DL.StreetballLogica || null;
  };

  function meuId() {
    if (sessao && typeof sessao.meuId === 'function' && sessao.meuId()) return sessao.meuId();
    if (DL.Perfil && DL.Perfil.atual && DL.Perfil.atual() && DL.Perfil.atual().id) return DL.Perfil.atual().id;
    return 'local';
  }

  function souHost() {
    if (!sessao) return true;
    return typeof sessao.souAutoridade === 'function' ? !!sessao.souAutoridade() : true;
  }

  function lookDe(id) {
    if (id === meuId() && gameRef && gameRef.player && gameRef.player.look) return gameRef.player.look;
    const p = perfis.get(id);
    if (p && p.skin && DL.Avatar && DL.Avatar.look) return DL.Avatar.look(p.skin);
    return (gameRef && gameRef.player && gameRef.player.look) || (DL.Avatar && DL.Avatar.look ? DL.Avatar.look('player') : null);
  }

  function sheetDe(look) {
    if (!look || !DL.makeSheet) return null;
    let s = sheetCache.get(look);
    if (!s) {
      s = DL.makeSheet(look);
      sheetCache.set(look, s);
    }
    return s;
  }

  function nomeDe(id) {
    if (id === meuId()) {
      const p = DL.Perfil && DL.Perfil.atual ? DL.Perfil.atual() : null;
      return (p && p.apelido) || 'Você';
    }
    const info = perfis.get(id);
    return (info && info.apelido) || id.slice(0, 8);
  }

  function limparInputs() {
    teclas.clear();
    mouseDownLeft = false;
    mouseDownRight = false;
  }

  function sincronizarMeuSpotComFila() {
    const id = meuId();
    meuSpot = (fila && fila.spots) ? (SPOT_KEYS.find((k) => fila.spots[k] === id) || null) : null;
  }

  function restaurarAtoresOcultos() {
    for (const [a, hidden] of atoresOcultos) a.hidden = hidden;
    atoresOcultos.clear();
    if (gameRef && gameRef.player) gameRef.player.alpha = 1;
    const sc = gameRef && gameRef.scene;
    if (sc && sc.drawables) sc.drawables = sc.drawables.filter((a) => !a.voleiActor);
    atoresPartida.clear();
  }

  function sincronizarAtoresOriginais() {
    if (!gameRef) return;
    const ativa = !!(partida && partida.fase !== 'fim');
    const id = meuId();

    if (gameRef.player) {
      const meuParticipante = !!(ativa && partida.jogadores && partida.jogadores[id] && !saiuLocalmente);
      gameRef.player.alpha = meuParticipante ? 0 : 1;
    }

    if (!ativa) {
      restaurarAtoresOcultos();
      return;
    }

    const sc = gameRef.scene;
    if (!sc) return;

    // Oculta os NPCs decorativos da quadra de vôlei durante a partida online
    const npcVolei = DL.Praca && DL.Praca.estado && DL.Praca.estado.volei && DL.Praca.estado.volei.j;
    if (Array.isArray(npcVolei)) {
      for (const a of npcVolei) {
        if (a && !atoresOcultos.has(a)) {
          atoresOcultos.set(a, !!a.hidden);
          a.hidden = true;
        }
      }
    }

    const remotos = DL.Online && DL.Online.Remotos;
    for (const [pid, a] of remotos && remotos.lista ? remotos.lista(sc) : []) {
      if (partida.jogadores[pid] && !atoresOcultos.has(a)) {
        atoresOcultos.set(a, !!a.hidden);
        a.hidden = true;
      }
    }
    if (!DL.Actor || !Array.isArray(sc.drawables)) return;
    for (const j of Object.values(partida.jogadores)) {
      let a = atoresPartida.get(j.id);
      const look = lookDe(j.id);
      if (!look) continue;
      if (!a) {
        a = new DL.Actor(look, COURT_OX + j.x, COURT_OY + j.y, j.dir);
        a.navIgnore = true;
        a.voleiActor = true;
        a.frame = () => frameDeAtor(a.look, a.dir, a.voleiAnim, animClock);
        atoresPartida.set(j.id, a);
      }
      Object.assign(a, {
        look,
        x: COURT_OX + j.x,
        y: COURT_OY + j.y,
        z: j.z,
        dir: j.dir,
        voleiAnim: j.anim,
        moving: j.anim === 'run',
      });
      if (!sc.drawables.includes(a)) sc.drawables.push(a);
    }
  }

  /* ------------------------------------------------------------------ */
  /* DOM / HUD                                                           */
  /* ------------------------------------------------------------------ */
  function montarDOM() {
    if (root) return;
    root = document.createElement('div');
    root.className = 'qv-root';
    root.hidden = true;
    root.innerHTML = `
      <div class="qv-broadcast" data-qv-broadcast hidden>
        <canvas class="qv-canvas" width="640" height="360" data-qv-canvas></canvas>
      </div>
      <div class="qv-queue-banner" data-qv-queue hidden>
        <span data-qv-queue-text>Aguardando jogadores...</span>
        <span class="qv-queue-count" data-qv-queue-count hidden>5s</span>
        <button type="button" class="qv-leave-btn" data-qv-leave-queue>Sair da Fila</button>
      </div>
      <div class="qv-hud" data-qv-hud hidden>
        <div class="qv-team qv-team--a" data-qv-team-a><span>TIME A</span><b class="qv-score" data-qv-score-a>0</b></div>
        <div class="qv-meta">
          <span class="qv-mode" data-qv-mode>VÔLEI 1V1</span>
          <span class="qv-clock" data-qv-clock>SET 15 PTS</span>
          <span class="qv-touches-tag" data-qv-touches hidden>TOQUES: 0/3</span>
        </div>
        <div class="qv-team qv-team--b" data-qv-team-b><b class="qv-score" data-qv-score-b>0</b><span>TIME B</span></div>
        <button type="button" class="qv-leave-btn" data-qv-leave-match>Sair</button>
      </div>
      <div class="qv-toast" data-qv-toast hidden></div>
      <div class="qv-controls" data-qv-controls hidden>
        <div class="qv-stamina-wrap">
          <span>STAMINA</span>
          <div class="qv-stamina-bar"><div class="qv-stamina-fill" data-qv-stamina></div></div>
        </div>
        <div class="qv-keys">
          <span><kbd>WASD</kbd>Mover</span>
          <span><kbd>Shift</kbd>Correr</span>
          <span><kbd>Espaço</kbd>Saque / Cortada</span>
          <span><kbd>F</kbd>Manchete / Levantamento / Largada</span>
          <span><kbd>Shift+F</kbd>Peixinho</span>
          <span><kbd>Ctrl</kbd>Bloqueio</span>
        </div>
      </div>
      <div class="qv-result" data-qv-result hidden>
        <h3 data-qv-result-title>FIM DE SET</h3>
        <p data-qv-result-score>Time A 15 × 13 Time B</p>
        <button type="button" data-qv-result-close>Voltar à Praça</button>
      </div>
    `;
    document.body.appendChild(root);

    broadcastEl = root.querySelector('[data-qv-broadcast]');
    canvas = root.querySelector('[data-qv-canvas]');
    ctx = canvas.getContext('2d');
    if (ctx) ctx.imageSmoothingEnabled = false;
    hudEl = root.querySelector('[data-qv-hud]');
    scoreAEl = root.querySelector('[data-qv-score-a]');
    scoreBEl = root.querySelector('[data-qv-score-b]');
    teamAEl = root.querySelector('[data-qv-team-a]');
    teamBEl = root.querySelector('[data-qv-team-b]');
    modeEl = root.querySelector('[data-qv-mode]');
    clockEl = root.querySelector('[data-qv-clock]');
    touchesEl = root.querySelector('[data-qv-touches]');
    queueBannerEl = root.querySelector('[data-qv-queue]');
    queueTextEl = root.querySelector('[data-qv-queue-text]');
    queueCountEl = root.querySelector('[data-qv-queue-count]');
    toastEl = root.querySelector('[data-qv-toast]');
    controlsEl = root.querySelector('[data-qv-controls]');
    staminaFillEl = root.querySelector('[data-qv-stamina]');
    resultEl = root.querySelector('[data-qv-result]');
    resultTitleEl = root.querySelector('[data-qv-result-title]');
    resultScoreEl = root.querySelector('[data-qv-result-score]');

    root.querySelector('[data-qv-leave-queue]').addEventListener('click', () => sairDoSpot());
    root.querySelector('[data-qv-leave-match]').addEventListener('click', () => sairDaPartidaLocal());
    root.querySelector('[data-qv-result-close]').addEventListener('click', () => sairDaPartidaLocal());

    canvas.addEventListener('mousedown', (ev) => {
      if (!emQuadra) return;
      if (ev.button === 0) mouseDownLeft = true;
      if (ev.button === 2) mouseDownRight = true;
    });
    canvas.addEventListener('contextmenu', (ev) => { if (emQuadra) ev.preventDefault(); });

    if (!listenersGlobais) {
      listenersGlobais = true;
      window.addEventListener('keyup', (ev) => {
        if (ativo) onKey(ev);
      });
      window.addEventListener('mouseup', (ev) => {
        if (ev.button === 0) mouseDownLeft = false;
        if (ev.button === 2) mouseDownRight = false;
      });
      window.addEventListener('blur', limparInputs);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) limparInputs();
      });
    }
  }

  function mostrarToast(texto, estilo) {
    if (!toastEl) return;
    toastEl.textContent = texto;
    toastEl.className = 'qv-toast' + (estilo ? ' ' + estilo : '');
    toastEl.hidden = false;
    toastTimer = 2.1;
  }

  function atualizarHUD() {
    if (!root) return;
    const id = meuId();

    const showQueue = !emQuadra && !!meuSpot && !!fila;
    if (hudCache.queueHidden !== !showQueue) {
      hudCache.queueHidden = !showQueue;
      queueBannerEl.hidden = !showQueue;
    }
    if (showQueue) {
      const nA = ['A1', 'A2', 'A3'].filter((k) => fila.spots[k]).length;
      const nB = ['B1', 'B2', 'B3'].filter((k) => fila.spots[k]).length;
      const temContagem = fila.contagem != null && fila.modo;
      const txt = temContagem
        ? `VÔLEI GOT NEXT · ${fila.modo}v${fila.modo} (${nA}×${nB}) — Começando!`
        : `Vôlei Spot ${meuSpot} · Aguardando equilíbrio (${nA}×${nB})`;
      if (hudCache.queueText !== txt) {
        hudCache.queueText = txt;
        queueTextEl.textContent = txt;
      }
      if (hudCache.queueCountHidden !== !temContagem) {
        hudCache.queueCountHidden = !temContagem;
        queueCountEl.hidden = !temContagem;
      }
      if (temContagem) {
        const cnt = Math.ceil(fila.contagem) + 's';
        if (hudCache.queueCount !== cnt) {
          hudCache.queueCount = cnt;
          queueCountEl.textContent = cnt;
        }
      }
    }

    const showMatch = !!(emQuadra && partida);
    if (hudCache.emQuadra !== showMatch) {
      hudCache.emQuadra = showMatch;
      hudEl.hidden = !showMatch;
      controlsEl.hidden = !showMatch;
      broadcastEl.hidden = !showMatch;
      broadcastEl.classList.toggle('is-active', showMatch);
      if (!showMatch) resultEl.hidden = true;
    }
    if (showMatch) {
      const sA = String((partida.placar && partida.placar.A) || 0);
      const sB = String((partida.placar && partida.placar.B) || 0);
      if (hudCache.scoreA !== sA) { hudCache.scoreA = sA; scoreAEl.textContent = sA; }
      if (hudCache.scoreB !== sB) { hudCache.scoreB = sB; scoreBEl.textContent = sB; }
      if (hudCache.saque !== partida.saque) {
        hudCache.saque = partida.saque;
        teamAEl.classList.toggle('is-saque', partida.saque === 'A');
        teamBEl.classList.toggle('is-saque', partida.saque === 'B');
      }
      const modeTxt = `VÔLEI ${modoAtual}V${modoAtual}`;
      if (hudCache.mode !== modeTxt) { hudCache.mode = modeTxt; modeEl.textContent = modeTxt; }
      const clockTxt = `SET ${partida.alvo || 15} PTS`;
      if (hudCache.clock !== clockTxt) { hudCache.clock = clockTxt; clockEl.textContent = clockTxt; }

      const tq = partida.toques;
      const showTouches = !!(tq && tq.time && partida.fase === 'jogando');
      if (hudCache.touchesHidden !== !showTouches) {
        hudCache.touchesHidden = !showTouches;
        touchesEl.hidden = !showTouches;
      }
      if (showTouches) {
        const tTxt = `TOQUES ${tq.time}: ${tq.n}/3`;
        const isMax = tq.n >= 3;
        if (hudCache.touchesText !== tTxt) { hudCache.touchesText = tTxt; touchesEl.textContent = tTxt; }
        if (hudCache.touchesMax !== isMax) { hudCache.touchesMax = isMax; touchesEl.classList.toggle('is-max', isMax); }
      }

      const eu = partida.jogadores && partida.jogadores[id];
      if (eu) {
        const pct = Math.round(clamp(eu.estamina || 0, 0, 1) * 100);
        const low = pct < 25;
        if (hudCache.staminaPct !== pct) { hudCache.staminaPct = pct; staminaFillEl.style.width = pct + '%'; }
        if (hudCache.staminaLow !== low) { hudCache.staminaLow = low; staminaFillEl.classList.toggle('is-low', low); }
      }

      const isFim = partida.fase === 'fim';
      if (hudCache.resultHidden !== !isFim) {
        hudCache.resultHidden = !isFim;
        resultEl.hidden = !isFim;
      }
      if (isFim) {
        const rt = partida.vencedor ? `TIME ${partida.vencedor} VENCEU!` : 'FIM DE SET';
        const rs = `Time A ${sA} × ${sB} Time B`;
        if (hudCache.resultTitle !== rt) { hudCache.resultTitle = rt; resultTitleEl.textContent = rt; }
        if (hudCache.resultScore !== rs) { hudCache.resultScore = rs; resultScoreEl.textContent = rs; }
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Fila e Comandos                                                     */
  /* ------------------------------------------------------------------ */
  function enviarComando(cmd) {
    if (sessao && typeof sessao.enviar === 'function') {
      sessao.enviar(cmd);
    } else {
      processarComandoHost(meuId(), cmd);
    }
  }

  function entrarNoSpot(spot) {
    if (meuSpot || emQuadra || partida || spotCooldown > 0) return;
    if (fila && fila.spots && fila.spots[spot]) return;
    enviarComando({ tipo: 'spot', spot, acao: 'entrar' });
  }

  function sairDoSpot() {
    if (!meuSpot) return;
    const spot = meuSpot;
    meuSpot = null;
    spotCooldown = 1.2;
    enviarComando({ tipo: 'spot', spot, acao: 'sair' });
    atualizarHUD();
  }

  function sairDaPartidaLocal() {
    if (!emQuadra && !saiuLocalmente) return;
    saiuLocalmente = true;
    emQuadra = false;
    limparInputs();
    if (gameRef) gameRef.locked = false;
    restaurarAtoresOcultos();
    enviarComando({ tipo: 'sair' });
    atualizarHUD();
  }

  function publicarFila() {
    if (!souHost() || !fila) return;
    if (sessao && typeof sessao.publicar === 'function') {
      sessao.publicar({ tipo: 'fila', v: 1, fila });
    }
  }

  function publicarPartida(eventos) {
    const motor = L();
    if (!souHost() || !partida || !motor) return;
    const snap = motor.instantaneo(partida);
    seqSnap++;
    if (sessao && typeof sessao.publicar === 'function') {
      sessao.publicar({ tipo: 'partida', v: 1, seq: seqSnap, snap, eventos: (eventos || []).slice(0, 16) });
    }
  }

  function encerrarPartidaHost(motivo) {
    if (!souHost()) return;
    partida = null;
    fimTimer = -1;
    motivoFim = 'fim';
    emQuadra = false;
    saiuLocalmente = false;
    entradasRemotas.clear();
    interpJogadores.clear();
    interpBola = null;
    limparInputs();
    if (gameRef) gameRef.locked = false;
    restaurarAtoresOcultos();
    if (sessao && typeof sessao.publicar === 'function') {
      sessao.publicar({ tipo: 'encerrar', v: 1, motivo: motivo || 'fim' });
    }
    publicarFila();
    atualizarHUD();
  }

  function finalizarPorAbandonoHost(remetenteId) {
    if (!souHost() || !partida || partida.fase === 'fim') return;
    const j = partida.jogadores && partida.jogadores[remetenteId];
    if (!j) return;
    partida.fase = 'fim';
    partida.vencedor = j.time === 'A' ? 'B' : 'A';
    motivoFim = 'abandono';
    fimTimer = ABANDONO_RESET_S;
    const ev = { tipo: 'fim', vencedor: partida.vencedor, motivo: 'abandono' };
    processarEventos([ev]);
    publicarPartida([ev]);
    sincronizarAtoresOriginais();
    atualizarHUD();
  }

  const MOTIVO_PONTO = {
    chao: 'BOLA NO CHÃO',
    fora: 'BOLA FORA',
    rede: 'NA REDE',
    toques: '4º TOQUE',
    dois_toques: 'DOIS TOQUES',
    saque_fora: 'SAQUE FORA',
  };

  function processarEventos(eventos) {
    if (!Array.isArray(eventos)) return;
    for (const ev of eventos) {
      if (!ev || !ev.tipo) continue;
      if (ev.tipo === 'saque') {
        mostrarToast(ev.viagem ? 'SAQUE VIAGEM!' : 'SAQUE!', ev.viagem ? 'is-gold' : 'is-sky');
        if (DL.sfx && DL.sfx.blip) DL.sfx.blip();
      } else if (ev.tipo === 'toque') {
        if (ev.golpe === 'cortada') {
          shakeT = 0.16;
          mostrarToast('CORTADA!', 'is-gold');
        } else if (ev.golpe === 'bloqueio') {
          shakeT = 0.2;
          mostrarToast('BLOQUEIO!', 'is-red');
        } else if (ev.golpe === 'peixinho') {
          mostrarToast('PEIXINHO!', 'is-sky');
        }
        if (DL.sfx && DL.sfx.blip) DL.sfx.blip();
      } else if (ev.tipo === 'rede') {
        mostrarToast('TOQUE NA REDE!', 'is-red');
      } else if (ev.tipo === 'ponto') {
        const desc = MOTIVO_PONTO[ev.motivo] || 'PONTO';
        mostrarToast(`${desc} · +1 TIME ${ev.time}`, 'is-gold');
        if (DL.sfx && DL.sfx.blip) DL.sfx.blip();
      } else if (ev.tipo === 'fim') {
        if (ev.motivo === 'abandono') {
          mostrarToast(`ABANDONO · TIME ${ev.vencedor} VENCEU!`, 'is-red');
        } else {
          mostrarToast(`TIME ${ev.vencedor} VENCEU O SET!`, 'is-gold');
        }
      }
    }
  }

  function processarComandoHost(remetenteId, cmd) {
    const motor = L();
    const filaMotor = F();
    if (!souHost() || !cmd || typeof cmd.tipo !== 'string') return;
    if (cmd.tipo === 'spot' && filaMotor) {
      if (partida) return;
      if (!fila) fila = filaMotor.novaFila();
      if (cmd.acao === 'entrar' && SPOT_POS[cmd.spot]) {
        const res = filaMotor.ocuparSpot(fila, cmd.spot, remetenteId);
        if (res && res.ok) {
          sincronizarMeuSpotComFila();
          publicarFila();
        } else if (remetenteId === meuId()) {
          sincronizarMeuSpotComFila();
          mostrarToast('Spot ocupado!', 'is-red');
        }
      } else if (cmd.acao === 'sair') {
        if (filaMotor.liberarSpot(fila, remetenteId)) {
          sincronizarMeuSpotComFila();
          publicarFila();
        }
      }
      atualizarHUD();
    } else if (cmd.tipo === 'sair') {
      if (partida && partida.jogadores && partida.jogadores[remetenteId] && partida.fase !== 'fim') {
        finalizarPorAbandonoHost(remetenteId);
      }
    } else if (cmd.tipo === 'entrada' && partida && motor) {
      if (!partida.jogadores || !partida.jogadores[remetenteId] || partida.fase === 'fim') return;
      const saneada = motor.validarEntrada ? motor.validarEntrada(cmd.e) : cmd.e;
      if (!saneada) return;
      const prev = entradasRemotas.get(remetenteId);
      const seq = Number.isInteger(cmd.seq) ? cmd.seq : 0;
      if (prev && seq < prev.seq) return;
      entradasRemotas.set(remetenteId, { seq, e: saneada, at: animClock });
    }
  }

  function aplicarEstadoRemoto(packet) {
    const motor = L();
    const filaMotor = F();
    if (!packet || !packet.estado) return;
    const msg = packet.estado;
    if (msg.tipo === 'fila' && msg.fila && filaMotor) {
      const valida = filaMotor.validarFila ? filaMotor.validarFila(msg.fila) : msg.fila;
      if (valida) {
        fila = valida;
        sincronizarMeuSpotComFila();
        atualizarHUD();
      }
    } else if (msg.tipo === 'encerrar') {
      partida = null;
      fimTimer = -1;
      emQuadra = false;
      saiuLocalmente = false;
      entradasRemotas.clear();
      interpJogadores.clear();
      interpBola = null;
      limparInputs();
      if (gameRef) gameRef.locked = false;
      restaurarAtoresOcultos();
      if (msg.motivo === 'abandono') mostrarToast('Partida encerrada por abandono.', 'is-red');
      else if (msg.motivo === 'autoridade') mostrarToast('Host trocou — partida encerrada.', 'is-red');
      else if (msg.motivo === 'conexao') mostrarToast('Conexão perdida — partida encerrada.', 'is-red');
      atualizarHUD();
    } else if (msg.tipo === 'partida' && msg.snap && motor) {
      const snapValido = motor.validarInstantaneo ? motor.validarInstantaneo(msg.snap, QUADRA_PADRAO) : msg.snap;
      if (!snapValido) return;
      partida = motor.aplicarInstantaneo(partida, snapValido, QUADRA_PADRAO);
      verificarParticipacaoLocal();
      sincronizarAtoresOriginais();
      if (msg.eventos) processarEventos(msg.eventos);
      atualizarHUD();
    }
  }

  function verificarParticipacaoLocal() {
    const id = meuId();
    const naLista = !!(partida && partida.jogadores && partida.jogadores[id]);
    const participando = naLista && !saiuLocalmente && partida.fase !== 'fim';
    if (participando && !emQuadra) {
      emQuadra = true;
      meuSpot = null;
      const total = Object.keys(partida.jogadores).length;
      modoAtual = Math.max(1, Math.min(3, Math.ceil(total / 2)));
      if (gameRef) gameRef.locked = true;
    } else if ((!partida || !naLista) && emQuadra) {
      emQuadra = false;
      if (gameRef) gameRef.locked = false;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Input Local                                                         */
  /* ------------------------------------------------------------------ */
  function lerEntradaLocal() {
    let mx = 0;
    let my = 0;
    if (teclas.has('KeyA') || teclas.has('ArrowLeft')) mx -= 1;
    if (teclas.has('KeyD') || teclas.has('ArrowRight')) mx += 1;
    if (teclas.has('KeyW') || teclas.has('ArrowUp')) my -= 1;
    if (teclas.has('KeyS') || teclas.has('ArrowDown')) my += 1;
    const jogando = !partida || partida.fase === 'jogando' || partida.fase === 'saque';
    return {
      mx,
      my,
      correr: teclas.has('ShiftLeft') || teclas.has('ShiftRight'),
      acao: jogando && (teclas.has('Space') || mouseDownLeft),
      passe: jogando && teclas.has('KeyF'),
      bloqueio: jogando && (teclas.has('ControlLeft') || teclas.has('ControlRight') || mouseDownRight),
    };
  }

  function onKey(ev) {
    if (!ativo) return false;
    if (document.body.classList.contains('chat-typing')) {
      limparInputs();
      return false;
    }

    if (!emQuadra) {
      if (meuSpot && ev.type === 'keydown' && ev.code === 'Escape') {
        sairDoSpot();
        ev.preventDefault();
        return true;
      }
      return false;
    }

    if (ev.type === 'keydown') {
      teclas.add(ev.code);
      if (!ev.repeat && ev.code === 'Escape') {
        sairDaPartidaLocal();
      }
    } else if (ev.type === 'keyup') {
      teclas.delete(ev.code);
    }

    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(ev.code)) {
      ev.preventDefault();
    }
    return true;
  }

  /* ------------------------------------------------------------------ */
  /* Renderização Broadcast (Quadra Reta + Rede Central)                 */
  /* ------------------------------------------------------------------ */
  function frameDeAtor(look, dir, anim, t) {
    const sheet = sheetDe(look);
    const dirOk = dir || 'down';
    if (sheet && sheet[dirOk]) {
      const f = sheet[dirOk];
      if (anim === 'idle') return f.idle;
      if (anim === 'run') return f.walk[Math.floor(t * 8) % 4];
    }
    if (!look || !DL.charFrame) return null;
    let pose = 'pass';
    if (anim === 'bump_receive') pose = 'warmupA';
    else if (anim === 'volley_set' || anim === 'serve_toss_hit' || anim === 'spike_jump' || anim === 'block_wall') pose = 'reach';
    else if (anim === 'dive_save') pose = 'sitR';
    let cache = poseCache.get(look);
    if (!cache) { cache = new Map(); poseCache.set(look, cache); }
    const key = dirOk + ':' + pose;
    if (!cache.has(key)) cache.set(key, DL.charFrame(look, dirOk, pose, false));
    return cache.get(key);
  }

  function desenharAtorBroadcast(g, j, sx, sy, scale) {
    const look = lookDe(j.id);
    const frame = frameDeAtor(look, j.dir, j.anim, animClock);
    const zLift = (j.z || 0) * scale;
    const isDive = j.anim === 'dive_save';
    const diveOffX = isDive ? (j.dir === 'left' ? -5 : j.dir === 'right' ? 5 : 0) * scale : 0;

    // Sombra no chão
    g.fillStyle = 'rgba(0,0,0,0.34)';
    g.beginPath();
    g.ellipse(sx, sy + 2, (isDive ? 10 : 7) * scale, 3 * scale, 0, 0, Math.PI * 2);
    g.fill();

    // Anel de time no chão
    g.strokeStyle = j.time === 'A' ? '#60a5fa' : '#fb923c';
    g.lineWidth = j.id === meuId() ? 2.5 : 1.5;
    g.beginPath();
    g.ellipse(sx, sy + 2, 9 * scale, 4 * scale, 0, 0, Math.PI * 2);
    g.stroke();

    // Efeito visual de mergulho (peixinho)
    if (isDive) {
      g.strokeStyle = 'rgba(254, 240, 138, 0.75)';
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(sx - diveOffX * 0.5, sy - 2 * scale, 11 * scale, 4 * scale, 0, 0, Math.PI * 2);
      g.stroke();
    }

    // Sprite do personagem
    if (frame) {
      const w = frame.width * scale;
      const h = frame.height * scale;
      g.drawImage(frame, Math.round(sx - w / 2 + diveOffX), Math.round(sy - h + 4 * scale - zLift), w, h);
    } else {
      R(g, Math.round(sx - 5 * scale + diveOffX), Math.round(sy - 18 * scale - zLift), 10 * scale, 18 * scale, j.time === 'A' ? '#3b82f6' : '#f97316');
    }

    // Indicadores visuais das ações de vôlei
    if (j.anim === 'block_wall') {
      g.strokeStyle = 'rgba(56, 189, 248, 0.9)';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(sx - 5 * scale, sy - 22 * scale - zLift);
      g.lineTo(sx - 5 * scale, sy - 31 * scale - zLift);
      g.moveTo(sx + 5 * scale, sy - 22 * scale - zLift);
      g.lineTo(sx + 5 * scale, sy - 31 * scale - zLift);
      g.stroke();
    } else if (j.anim === 'spike_jump') {
      g.strokeStyle = 'rgba(248, 113, 113, 0.9)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(sx, sy - 16 * scale - zLift, 9 * scale, -Math.PI * 0.85, -Math.PI * 0.15);
      g.stroke();
    } else if (j.anim === 'volley_set') {
      g.strokeStyle = 'rgba(74, 222, 128, 0.8)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(sx, sy - 24 * scale - zLift, 6 * scale, Math.PI, 0);
      g.stroke();
    } else if (j.anim === 'bump_receive') {
      g.strokeStyle = 'rgba(250, 204, 21, 0.7)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(sx, sy - 9 * scale - zLift, 8 * scale, 0.15 * Math.PI, 0.85 * Math.PI);
      g.stroke();
    }

    // Nome acima do jogador
    g.font = 'bold 9px monospace';
    g.textAlign = 'center';
    g.fillStyle = 'rgba(0,0,0,0.65)';
    const nome = nomeDe(j.id);
    g.fillText(nome, Math.round(sx) + 1, Math.round(sy - 24 * scale - zLift) + 1);
    g.fillStyle = j.id === meuId() ? '#fef08a' : '#f8fafc';
    g.fillText(nome, Math.round(sx), Math.round(sy - 24 * scale - zLift));

    // Timing Bar (Saque / Cortada)
    if (j.medidor != null && j.medidor >= 0) {
      const motor = L();
      const medMax = (motor && motor.C && motor.C.medidorMax) || 1.15;
      const verde = (motor && motor.VERDE) || [0.75, 0.9];
      const mx = Math.round(sx + 15 * scale);
      const my = Math.round(sy - 24 * scale - zLift);
      const mw = 7;
      const mh = 34;
      R(g, mx - 1, my - 1, mw + 2, mh + 2, '#090d16');
      R(g, mx, my, mw, mh, '#1e293b');
      const gTop = Math.round(my + mh * (1 - clamp(verde[1] / medMax, 0, 1)));
      const gBot = Math.round(my + mh * (1 - clamp(verde[0] / medMax, 0, 1)));
      const gH = Math.max(4, gBot - gTop);
      R(g, mx, gTop, mw, gH, '#22c55e');
      const fillH = Math.round(clamp(j.medidor / medMax, 0, 1) * mh);
      const inGreen = j.medidor >= verde[0] && j.medidor <= verde[1];
      R(g, mx, my + mh - fillH, mw, fillH, inGreen ? '#4ade80' : '#facc15');
    }
  }

  function desenharAlvoQueda(g, queda, x, y, scale) {
    if (!queda) return;
    const t = clamp(queda.t || 0, 0, 1.5);
    const norm = clamp(t / 1.2, 0, 1);
    const raio = (5 + norm * 7) * scale;
    const cor = t < 0.25 ? '#ef4444' : (t < 0.6 ? '#facc15' : '#38bdf8');
    const alpha = 0.45 + (1 - norm) * 0.4;

    g.save();
    g.strokeStyle = cor;
    g.globalAlpha = alpha;
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(x, y, raio, raio * 0.55, 0, 0, Math.PI * 2);
    g.stroke();

    g.fillStyle = cor;
    g.globalAlpha = alpha * 0.45;
    g.beginPath();
    g.ellipse(x, y, 2.5 * scale, 1.4 * scale, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  function desenharBola(g, x, y, z, scale) {
    const r = Math.max(3, 3.4 * scale);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath();
    g.ellipse(x, y + 2, r * 1.1, r * 0.5, 0, 0, Math.PI * 2);
    g.fill();
    const by = y - z * scale;
    g.fillStyle = '#ffe14a';
    g.beginPath();
    g.arc(x, by, r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#2f6fd0';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(x - r * 0.85, by);
    g.lineTo(x + r * 0.85, by);
    g.stroke();
    g.strokeStyle = '#1e293b';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(x, by, r, 0, Math.PI * 2);
    g.stroke();
  }

  function desenharRede(g, toX, toY, q, scale) {
    const yNet = toY(q.rede);
    const x0 = toX(-4);
    const x1 = toX(q.w + 4);
    const netH = (q.alturaRede || 30) * scale;
    const netBand = 12 * scale;
    const topY = yNet - netH;

    // Sombra da rede na areia
    R(g, x0, yNet - 1, x1 - x0, 3, 'rgba(0,0,0,0.22)');

    // Postes laterais
    R(g, x0 - 2, topY - 2, 4, netH + 3, '#94a3b8');
    R(g, x1 - 2, topY - 2, 4, netH + 3, '#94a3b8');

    // Malha translúcida
    g.fillStyle = 'rgba(248, 250, 252, 0.16)';
    g.fillRect(x0, topY, x1 - x0, netBand);

    g.strokeStyle = 'rgba(226, 232, 240, 0.35)';
    g.lineWidth = 1;
    g.beginPath();
    const cols = 16;
    for (let i = 1; i < cols; i++) {
      const lx = lerp(x0, x1, i / cols);
      g.moveTo(lx, topY);
      g.lineTo(lx, topY + netBand);
    }
    g.moveTo(x0, topY + netBand * 0.5);
    g.lineTo(x1, topY + netBand * 0.5);
    g.stroke();

    // Fita superior da rede
    R(g, x0, topY, x1 - x0, 2.5, '#f8fafc');
    R(g, x0, topY + netBand, x1 - x0, 1.5, 'rgba(248,250,252,0.55)');
  }

  function posInterpoladaJogador(j, k) {
    if (souHost()) return j;
    let cur = interpJogadores.get(j.id);
    if (!cur || Math.hypot(j.x - cur.x, j.y - cur.y) > 20) {
      cur = { x: j.x, y: j.y, z: j.z || 0 };
      interpJogadores.set(j.id, cur);
    } else {
      cur.x = lerp(cur.x, j.x, k);
      cur.y = lerp(cur.y, j.y, k);
      cur.z = lerp(cur.z, j.z || 0, k);
    }
    return Object.assign({}, j, cur);
  }

  function posInterpoladaBola(b, k) {
    if (!b || souHost()) return b;
    if (!interpBola || Math.hypot(b.x - interpBola.x, b.y - interpBola.y) > 24) {
      interpBola = { x: b.x, y: b.y, z: b.z || 0 };
    } else {
      interpBola.x = lerp(interpBola.x, b.x, k);
      interpBola.y = lerp(interpBola.y, b.y, k);
      interpBola.z = lerp(interpBola.z, b.z || 0, k);
    }
    return Object.assign({}, b, interpBola);
  }

  function renderBroadcast() {
    if (!emQuadra || !partida || !ctx || !canvas) return;
    const cw = canvas.width;
    const ch = canvas.height;
    const q = QUADRA_PADRAO;
    const kInterp = 1 - Math.exp(-24 * clamp(lastDt, 0.001, 0.1));
    const kCam = 1 - Math.exp(-8 * clamp(lastDt, 0.001, 0.1));

    const bola = posInterpoladaBola(partida.bola, kInterp);
    // Câmera ampla fixada próxima à rede central, acompanhando sutilmente a bola
    const alvoX = bola ? lerp(48, bola.x, 0.25) : 48;
    const alvoY = bola ? lerp(48, bola.y, 0.22) : 48;
    cam.x = lerp(cam.x, clamp(alvoX, 40, 56), kCam);
    cam.y = lerp(cam.y, clamp(alvoY, 40, 56), kCam);
    cam.zoom = lerp(cam.zoom, 1.0, kCam);

    const shakeX = shakeT > 0 ? (Math.random() - 0.5) * 7 : 0;
    const shakeY = shakeT > 0 ? (Math.random() - 0.5) * 7 : 0;

    R(ctx, 0, 0, cw, ch, '#0b1322');

    const baseScale = Math.min((cw - 110) / (q.w + 24), (ch - 96) / (q.h + 24)) * cam.zoom;
    const ox = cw / 2 - cam.x * baseScale + shakeX;
    const oy = ch / 2 - cam.y * baseScale + 12 + shakeY;
    const toX = (x) => ox + x * baseScale;
    const toY = (y) => oy + y * baseScale;

    // Área externa de areia / calçada
    R(ctx, toX(-16), toY(-16), (q.w + 32) * baseScale, (q.h + 32) * baseScale, '#b89456');
    // Quadra de areia (Time A norte, Time B sul)
    R(ctx, toX(0), toY(0), q.w * baseScale, q.rede * baseScale, '#d6b478');
    R(ctx, toX(0), toY(q.rede), q.w * baseScale, (q.h - q.rede) * baseScale, '#cfa968');

    // Linhas da quadra e linha de 3m
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2;
    ctx.strokeRect(toX(0), toY(0), q.w * baseScale, q.h * baseScale);

    ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(toX(0), toY(q.rede - 16));
    ctx.lineTo(toX(q.w), toY(q.rede - 16));
    ctx.moveTo(toX(0), toY(q.rede + 16));
    ctx.lineTo(toX(q.w), toY(q.rede + 16));
    ctx.stroke();

    // Alvo dinâmico de queda da bola
    if (partida.queda) {
      desenharAlvoQueda(ctx, partida.queda, toX(partida.queda.x), toY(partida.queda.y), baseScale / 3.1);
    }

    const lista = Object.values(partida.jogadores || {})
      .map((j) => posInterpoladaJogador(j, kInterp))
      .sort((a, b) => a.y - b.y);
    const actorScale = baseScale / 3.1;

    // Jogadores atrás da rede (Time A / norte)
    for (const j of lista) {
      if (j.y < q.rede) desenharAtorBroadcast(ctx, j, toX(j.x), toY(j.y), actorScale);
    }
    if (bola && bola.y < q.rede) {
      desenharBola(ctx, toX(bola.x), toY(bola.y), bola.z || 0, actorScale);
    }

    // Rede central
    desenharRede(ctx, toX, toY, q, actorScale);

    // Jogadores à frente da rede (Time B / sul)
    for (const j of lista) {
      if (j.y >= q.rede) desenharAtorBroadcast(ctx, j, toX(j.x), toY(j.y), actorScale);
    }
    if (bola && bola.y >= q.rede) {
      desenharBola(ctx, toX(bola.x), toY(bola.y), bola.z || 0, actorScale);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Renderização na Praça Isométrica (Spots + Espectador)               */
  /* ------------------------------------------------------------------ */
  function desenharSpotsIso(g, sc) {
    const K = DL.isoKit;
    if (!K) return;
    K.isoT(g, sc);
    const pulse = 0.55 + 0.35 * Math.sin(animClock * 4.5);

    for (const key of SPOT_KEYS) {
      const sp = SPOT_POS[key];
      const ocupante = fila && fila.spots ? fila.spots[key] : null;
      const corBase = sp.time === 'A' ? 'rgba(56,189,248,' : 'rgba(249,115,22,';
      const alpha = ocupante ? 0.85 : pulse * 0.55;

      const cx = sp.x - sp.y;
      const cy = (sp.x + sp.y) / 2;
      g.fillStyle = corBase + alpha.toFixed(2) + ')';
      g.beginPath();
      g.moveTo(cx, cy - 5);
      g.lineTo(cx + 10, cy);
      g.lineTo(cx, cy + 5);
      g.lineTo(cx - 10, cy);
      g.closePath();
      g.fill();

      g.strokeStyle = ocupante ? '#fef08a' : (sp.time === 'A' ? '#7dd3fc' : '#fdba74');
      g.lineWidth = ocupante ? 1.5 : 1;
      g.stroke();

      g.font = 'bold 6px monospace';
      g.textAlign = 'center';
      g.fillStyle = '#ffffff';
      g.fillText(sp.label, cx, cy + 2);
    }
  }

  function desenharEspectadorIso(g, sc) {
    if (emQuadra || !partida || partida.fase === 'fim' || !DL.isoKit) return;
    const K = DL.isoKit;
    K.isoT(g, sc);

    const lista = Object.values(partida.jogadores || {}).sort((a, b) => (a.x + a.y) - (b.x + b.y));
    for (const j of atoresPartida.size ? [] : lista) {
      const wx = COURT_OX + j.x;
      const wy = COURT_OY + j.y;
      const ix = wx - wy;
      const iy = (wx + wy) / 2 - (j.z || 0);
      const look = lookDe(j.id);
      const frame = frameDeAtor(look, j.dir, j.anim, animClock);
      if (frame) {
        g.drawImage(frame, Math.round(ix - frame.width / 2), Math.round(iy - frame.height + 4));
      } else {
        R(g, Math.round(ix - 3), Math.round(iy - 12), 6, 12, j.time === 'A' ? '#3b82f6' : '#f97316');
      }
    }

    if (partida.queda) {
      const qx = COURT_OX + partida.queda.x;
      const qy = COURT_OY + partida.queda.y;
      const qix = qx - qy;
      const qiy = (qx + qy) / 2;
      g.strokeStyle = 'rgba(56, 189, 248, 0.8)';
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(qix, qiy, 4, 2, 0, 0, Math.PI * 2);
      g.stroke();
    }

    if (partida.bola) {
      const wx = COURT_OX + partida.bola.x;
      const wy = COURT_OY + partida.bola.y;
      const ix = wx - wy;
      const iy = (wx + wy) / 2;
      const bz = partida.bola.z || 0;
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(Math.round(ix - 2), Math.round(iy - 1), 4, 2);
      g.fillStyle = '#ffe14a';
      g.beginPath();
      g.arc(ix, iy - bz - 2, 2.6, 0, Math.PI * 2);
      g.fill();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Ciclo de Vida (chamado por maps/praca.js)                           */
  /* ------------------------------------------------------------------ */
  function enter(game) {
    if (ativo) leave();
    gameRef = game;
    ativo = true;
    emQuadra = false;
    saiuLocalmente = false;
    meuSpot = null;
    spotCooldown = 0;
    partida = null;
    fimTimer = -1;
    motivoFim = 'fim';
    hostAnterior = null;
    entradasRemotas.clear();
    interpJogadores.clear();
    interpBola = null;
    accumStep = accumSendInput = accumSendSnap = accumSendFila = 0;
    animClock = 0;
    limparInputs();
    montarDOM();
    root.hidden = false;

    const filaMotor = F();
    fila = filaMotor ? filaMotor.novaFila() : null;

    if (DL.Online && DL.Online.QuadraVolei && typeof DL.Online.QuadraVolei.criar === 'function') {
      sessao = DL.Online.QuadraVolei.criar({
        comando(packet) {
          if (packet && packet.id && packet.comando) processarComandoHost(packet.id, packet.comando);
        },
        estado(packet) {
          aplicarEstadoRemoto(packet);
        },
        autoridade(novoHostId) {
          if (partida && (hostAnterior !== novoHostId || (souHost() && partida.espectador))) {
            if (souHost()) {
              encerrarPartidaHost('autoridade');
            } else {
              partida = null;
              emQuadra = false;
              saiuLocalmente = false;
              limparInputs();
              if (gameRef) gameRef.locked = false;
              restaurarAtoresOcultos();
              mostrarToast('Host trocou — partida encerrada.', 'is-red');
              atualizarHUD();
            }
          }
          hostAnterior = novoHostId;
          if (souHost() && fila && !partida) publicarFila();
        },
        membros(lista) {
          perfis.clear();
          const ativos = new Set();
          for (const m of lista || []) {
            if (m && m.id) {
              perfis.set(m.id, m);
              ativos.add(m.id);
            }
          }
          if (souHost()) {
            if (partida && partida.fase !== 'fim' && ativos.size > 0) {
              for (const pid of Object.keys(partida.jogadores || {})) {
                if (pid !== 'local' && !ativos.has(pid)) {
                  finalizarPorAbandonoHost(pid);
                  break;
                }
              }
            }
            if (fila && filaMotor) {
              let mudou = false;
              for (const k of SPOT_KEYS) {
                const occ = fila.spots[k];
                if (occ && occ !== 'local' && !ativos.has(occ)) {
                  filaMotor.liberarSpot(fila, occ);
                  mudou = true;
                }
              }
              if (mudou) {
                sincronizarMeuSpotComFila();
                publicarFila();
              }
            }
          }
        },
        conexao(ok) {
          if (ok && sessao && !souHost()) sessao.pedirEstado();
          if (ok === false) {
            const tinhaAtividade = !!(partida || emQuadra || meuSpot);
            partida = null;
            fimTimer = -1;
            emQuadra = false;
            saiuLocalmente = false;
            meuSpot = null;
            if (filaMotor) fila = filaMotor.novaFila();
            entradasRemotas.clear();
            interpJogadores.clear();
            interpBola = null;
            limparInputs();
            if (gameRef) gameRef.locked = false;
            restaurarAtoresOcultos();
            if (tinhaAtividade) mostrarToast('Conexão perdida — partida encerrada.', 'is-red');
            atualizarHUD();
          }
        },
      });
      const realtime = DL.Online.Realtime;
      hostAnterior = realtime && realtime.autoridade ? realtime.autoridade() : null;
      for (const p of sessao.jogadores()) if (p && p.id) perfis.set(p.id, p);
      if (sessao && typeof sessao.pedirEstado === 'function') sessao.pedirEstado();
    }

    atualizarHUD();
  }

  function update(game, dt) {
    if (!ativo) return;
    lastDt = dt;
    animClock += dt;
    if (spotCooldown > 0) spotCooldown = Math.max(0, spotCooldown - dt);
    if (shakeT > 0) shakeT = Math.max(0, shakeT - dt);
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0 && toastEl) toastEl.hidden = true;
    }

    const motor = L();
    const filaMotor = F();
    const pl = game && game.player;

    if (!emQuadra && !partida && pl && !game.locked) {
      if (!meuSpot) {
        if (spotCooldown <= 0) {
          for (const key of SPOT_KEYS) {
            const sp = SPOT_POS[key];
            if (Math.hypot(pl.x - sp.x, pl.y - sp.y) <= ENTER_RADIUS) {
              if (!fila || !fila.spots[key]) {
                entrarNoSpot(key);
                break;
              }
            }
          }
        }
      } else {
        const sp = SPOT_POS[meuSpot];
        if (sp && Math.hypot(pl.x - sp.x, pl.y - sp.y) > EXIT_RADIUS) {
          sairDoSpot();
        }
      }
    }

    if (emQuadra && partida && partida.fase !== 'fim') {
      if (souHost()) {
        seqEntrada++;
        processarComandoHost(meuId(), { tipo: 'entrada', seq: seqEntrada, e: lerEntradaLocal() });
      } else {
        accumSendInput += dt;
        if (accumSendInput >= 0.05) {
          accumSendInput = 0;
          seqEntrada++;
          enviarComando({ tipo: 'entrada', seq: seqEntrada, e: lerEntradaLocal() });
        }
      }
    }

    if (souHost() && motor && filaMotor) {
      if (partida && partida.espectador) encerrarPartidaHost('autoridade');
      if (!partida && fila) {
        const evs = filaMotor.passoFila(fila, dt) || [];
        accumSendFila += dt;
        let mudouFila = false;
        for (const ev of evs) {
          if (ev.tipo === 'contagem' || ev.tipo === 'cancelada') mudouFila = true;
          if (ev.tipo === 'iniciar') {
            modoAtual = ev.modo || 1;
            saiuLocalmente = false;
            fimTimer = -1;
            motivoFim = 'fim';
            partida = motor.criarPartida({ times: ev.times, alvo: 15, seed: Math.floor(animClock * 1000) || 1, quadra: QUADRA_PADRAO });
            entradasRemotas.clear();
            interpJogadores.clear();
            interpBola = null;
            verificarParticipacaoLocal();
            sincronizarAtoresOriginais();
            publicarFila();
            publicarPartida([{ tipo: 'inicio' }]);
            mudouFila = false;
          }
        }
        if (mudouFila || accumSendFila >= 1.0) {
          accumSendFila = 0;
          publicarFila();
        }
      } else if (partida) {
        if (partida.fase === 'fim') {
          if (fimTimer < 0) fimTimer = FIM_RESET_S;
          fimTimer -= dt;
          if (fimTimer <= 0) {
            encerrarPartidaHost(motivoFim || 'fim');
          }
        } else {
          accumStep += Math.min(dt, 0.1);
          const evsFrame = [];
          while (accumStep >= 1 / 60) {
            accumStep -= 1 / 60;
            const mapEntradas = {};
            for (const pid of Object.keys(partida.jogadores || {})) {
              const rec = entradasRemotas.get(pid);
              mapEntradas[pid] = rec && (animClock - rec.at <= INPUT_TIMEOUT_S) ? rec.e : ENTRADA_NEUTRA;
            }
            const evs = motor.passo(partida, mapEntradas, 1 / 60) || [];
            for (const ev of evs) {
              evsFrame.push(ev);
              if (ev.tipo === 'fim') {
                motivoFim = 'fim';
                fimTimer = FIM_RESET_S;
              }
            }
          }
          if (evsFrame.length) processarEventos(evsFrame);
          accumSendSnap += dt;
          if (evsFrame.length || accumSendSnap >= 1 / 20) {
            accumSendSnap = 0;
            publicarPartida(evsFrame);
          }
          sincronizarAtoresOriginais();
        }
      }
    }

    if (partida) sincronizarAtoresOriginais();
    atualizarHUD();
    if (emQuadra) renderBroadcast();
  }

  function overlay(g, sc) {
    if (!ativo) return;
    desenharSpotsIso(g, sc);
    desenharEspectadorIso(g, sc);
  }

  function leave() {
    if (sessao) {
      if (partida && partida.fase !== 'fim' && partida.jogadores[meuId()]) sessao.enviar({ tipo: 'sair' });
      else if (meuSpot) sessao.enviar({ tipo: 'spot', spot: meuSpot, acao: 'sair' });
    }
    ativo = false;
    if (emQuadra && gameRef) gameRef.locked = false;
    emQuadra = false;
    saiuLocalmente = false;
    meuSpot = null;
    spotCooldown = 0;
    partida = null;
    fimTimer = -1;
    interpJogadores.clear();
    interpBola = null;
    limparInputs();
    restaurarAtoresOcultos();
    if (sessao && typeof sessao.fechar === 'function') sessao.fechar();
    sessao = null;
    if (root) root.hidden = true;
    gameRef = null;
  }

  DL.QuadraVolei = {
    SPOT_POS,
    enter,
    update,
    overlay,
    key: onKey,
    leave,
    emPartida: () => !!(partida && partida.fase !== 'fim'),
    emQuadra: () => emQuadra,
  };
})();
