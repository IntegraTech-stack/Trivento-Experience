/* Trivento Experience — Basquete Streetball Online (NBA 2K Park) na Praça Jovem.
   Runtime, fila no chão ("Got Next" 6 spots), câmera 2K Broadcast (quadra reta),
   HUD de placar/estamina/shot meter, animações pixel art e ponte com
   DL.StreetballLogica (motor puro) e DL.Online.Streetball (rede). */
(function () {
  'use strict';

  const DL = (window.DL = window.DL || {});
  const T = DL.T || 16;
  const R = DL.R || ((g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); });
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;

  // Origem da quadra de basquete no mundo da Praça Jovem (LBASQ x0=3.5, y0=4)
  const COURT_OX = 3.5 * T;
  const COURT_OY = 4.0 * T;

  // 6 blocos luminosos "Got Next" na calçada ao lado da quadra (x=12.6, y=4.4..11.6)
  const SPOT_POS = {
    A1: { x: 12.6 * T, y: 4.4 * T, time: 'A', label: 'A1' },
    A2: { x: 12.6 * T, y: 5.7 * T, time: 'A', label: 'A2' },
    A3: { x: 12.6 * T, y: 7.0 * T, time: 'A', label: 'A3' },
    B1: { x: 12.6 * T, y: 9.0 * T, time: 'B', label: 'B1' },
    B2: { x: 12.6 * T, y: 10.3 * T, time: 'B', label: 'B2' },
    B3: { x: 12.6 * T, y: 11.6 * T, time: 'B', label: 'B3' },
  };
  const SPOT_KEYS = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3'];
  const ENTER_RADIUS = 10;
  const EXIT_RADIUS = 15;
  const INPUT_TIMEOUT_S = 0.4;
  const FIM_RESET_S = 6.0;
  const ABANDONO_RESET_S = 3.0;
  const ENTRADA_NEUTRA = Object.freeze({
    mx: 0, my: 0, correr: false, arremesso: false, defesa: false, passe: false, toco: false, roubo: false, drible: null,
  });

  // Estado do runtime
  let ativo = false;
  let gameRef = null;
  let sessao = null;
  let fila = null;
  let partida = null;          // estado local (host ou aplicado via snapshot)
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
  let entradasRemotas = new Map(); // id -> { seq, e, at }
  let driblePendente = null;
  let teclas = new Set();
  let mouseDownLeft = false;
  let mouseDownRight = false;
  let listenersGlobais = false;
  let shakeT = 0;
  let toastTimer = 0;
  let cam2k = { x: 48, y: 34, zoom: 1.0 };
  let animClock = 0;
  let perfis = new Map();      // id -> { apelido, skin }
  const sheetCache = new WeakMap();
  const poseCache = new WeakMap();
  const atoresOcultos = new Map();
  const atoresPartida = new Map();
  const interpJogadores = new Map();
  let interpBola = null;
  let lastDt = 1 / 60;
  const hudCache = {
    queueHidden: null, queueText: '', queueCountHidden: null, queueCount: '',
    emQuadra: null, scoreA: '', scoreB: '', posse: '', mode: '', clock: '',
    clearHidden: null, staminaPct: -1, staminaLow: null, resultHidden: null,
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
  let clearEl = null;
  let queueBannerEl = null;
  let queueTextEl = null;
  let queueCountEl = null;
  let toastEl = null;
  let controlsEl = null;
  let staminaFillEl = null;
  let resultEl = null;
  let resultTitleEl = null;
  let resultScoreEl = null;

  const L = () => DL.StreetballLogica || null;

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
    driblePendente = null;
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
    if (sc && sc.drawables) sc.drawables = sc.drawables.filter((a) => !a.streetballActor);
    atoresPartida.clear();
  }

  function sincronizarAtoresOriginais() {
    if (!gameRef) return;
    const ativa = !!(partida && partida.fase !== 'fim');
    const id = meuId();

    if (gameRef.player) {
      const meuParticipante = !!(ativa && partida.jogadores && partida.jogadores[id] && !saiuLocalmente);
      // (alpha, não hidden: o game.js trata jogador "hidden" como cutscene e sai da sala online, o que
      // derrubava a conexão e encerrava a partida assim que ela começava)
      gameRef.player.alpha = meuParticipante ? 0 : 1;
    }

    if (!ativa) {
      restaurarAtoresOcultos();
      return;
    }

    const sc = gameRef.scene;
    if (!sc) return;
    const remotos = DL.Online && DL.Online.Remotos;
    for (const [pid, a] of remotos && remotos.lista ? remotos.lista(sc) : []) {
      if (partida.jogadores[pid] && !atoresOcultos.has(a)) {
        atoresOcultos.set(a, !!a.hidden); a.hidden = true;
      }
    }
    if (!DL.Actor || !Array.isArray(sc.drawables)) return;
    for (const j of Object.values(partida.jogadores)) {
      let a = atoresPartida.get(j.id);
      const look = lookDe(j.id);
      if (!look) continue;
      if (!a) {
        a = new DL.Actor(look, COURT_OX + j.x, COURT_OY + j.y, j.dir);
        a.navIgnore = true; a.streetballActor = true;
        a.frame = () => frameDeAtor(a.look, a.dir, a.streetballAnim, animClock);
        atoresPartida.set(j.id, a);
      }
      Object.assign(a, { look, x: COURT_OX + j.x, y: COURT_OY + j.y, z: j.z,
        dir: j.dir, streetballAnim: j.anim, moving: j.anim === 'run' || j.anim === 'run_ball' });
      if (!sc.drawables.includes(a)) sc.drawables.push(a);
    }
  }

  /* ------------------------------------------------------------------ */
  /* DOM / HUD                                                           */
  /* ------------------------------------------------------------------ */
  function montarDOM() {
    if (root) return;
    root = document.createElement('div');
    root.className = 'sb-root';
    root.hidden = true;
    root.innerHTML = `
      <div class="sb-broadcast" data-sb-broadcast hidden>
        <canvas class="sb-canvas" width="640" height="360" data-sb-canvas></canvas>
      </div>
      <div class="sb-queue-banner" data-sb-queue hidden>
        <span data-sb-queue-text>Aguardando jogadores...</span>
        <span class="sb-queue-count" data-sb-queue-count hidden>5s</span>
        <button type="button" class="sb-leave-btn" data-sb-leave-queue>Sair da Fila</button>
      </div>
      <div class="sb-hud" data-sb-hud hidden>
        <div class="sb-team sb-team--a" data-sb-team-a><span>TIME A</span><b class="sb-score" data-sb-score-a>0</b></div>
        <div class="sb-meta">
          <span class="sb-mode" data-sb-mode>STREETBALL 1V1</span>
          <span class="sb-clock" data-sb-clock>ATÉ 11 PTS</span>
          <span class="sb-clear-tag" data-sb-clear hidden>LIMPAR LINHA 2PT</span>
        </div>
        <div class="sb-team sb-team--b" data-sb-team-b><b class="sb-score" data-sb-score-b>0</b><span>TIME B</span></div>
        <button type="button" class="sb-leave-btn" data-sb-leave-match>Sair</button>
      </div>
      <div class="sb-toast" data-sb-toast hidden></div>
      <div class="sb-controls" data-sb-controls hidden>
        <div class="sb-stamina-wrap">
          <span>STAMINA</span>
          <div class="sb-stamina-bar"><div class="sb-stamina-fill" data-sb-stamina></div></div>
        </div>
        <div class="sb-keys">
          <span><kbd>WASD</kbd>Mover</span>
          <span><kbd>Shift</kbd>Correr</span>
          <span><kbd>Espaço</kbd>Arremesso / Toco</span>
          <span><kbd>F / Ctrl+F</kbd>Passe / Picado</span>
          <span><kbd>Q/E/Z/X</kbd>Dribles</span>
          <span><kbd>Ctrl</kbd>Defesa</span>
          <span><kbd>R</kbd>Roubo</span>
        </div>
      </div>
      <div class="sb-result" data-sb-result hidden>
        <h3 data-sb-result-title>FIM DE JOGO</h3>
        <p data-sb-result-score>Time A 11 × 8 Time B</p>
        <button type="button" data-sb-result-close>Voltar à Praça</button>
      </div>
    `;
    document.body.appendChild(root);

    broadcastEl = root.querySelector('[data-sb-broadcast]');
    canvas = root.querySelector('[data-sb-canvas]');
    ctx = canvas.getContext('2d');
    if (ctx) ctx.imageSmoothingEnabled = false;
    hudEl = root.querySelector('[data-sb-hud]');
    scoreAEl = root.querySelector('[data-sb-score-a]');
    scoreBEl = root.querySelector('[data-sb-score-b]');
    teamAEl = root.querySelector('[data-sb-team-a]');
    teamBEl = root.querySelector('[data-sb-team-b]');
    modeEl = root.querySelector('[data-sb-mode]');
    clockEl = root.querySelector('[data-sb-clock]');
    clearEl = root.querySelector('[data-sb-clear]');
    queueBannerEl = root.querySelector('[data-sb-queue]');
    queueTextEl = root.querySelector('[data-sb-queue-text]');
    queueCountEl = root.querySelector('[data-sb-queue-count]');
    toastEl = root.querySelector('[data-sb-toast]');
    controlsEl = root.querySelector('[data-sb-controls]');
    staminaFillEl = root.querySelector('[data-sb-stamina]');
    resultEl = root.querySelector('[data-sb-result]');
    resultTitleEl = root.querySelector('[data-sb-result-title]');
    resultScoreEl = root.querySelector('[data-sb-result-score]');

    root.querySelector('[data-sb-leave-queue]').addEventListener('click', () => sairDoSpot());
    root.querySelector('[data-sb-leave-match]').addEventListener('click', () => sairDaPartidaLocal());
    root.querySelector('[data-sb-result-close]').addEventListener('click', () => sairDaPartidaLocal());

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
    toastEl.className = 'sb-toast' + (estilo ? ' ' + estilo : '');
    toastEl.hidden = false;
    toastTimer = 2.1;
  }

  function atualizarHUD() {
    if (!root) return;
    const id = meuId();

    // Banner da fila (só atualiza DOM quando houver mudança)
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
        ? `GOT NEXT · ${fila.modo}v${fila.modo} (${nA}×${nB}) — Começando!`
        : `Spot ${meuSpot} · Aguardando equilíbrio (${nA}×${nB})`;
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

    // HUD da partida (visível para jogadores em quadra)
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
      const sA = String(partida.placar.A || 0);
      const sB = String(partida.placar.B || 0);
      if (hudCache.scoreA !== sA) { hudCache.scoreA = sA; scoreAEl.textContent = sA; }
      if (hudCache.scoreB !== sB) { hudCache.scoreB = sB; scoreBEl.textContent = sB; }
      if (hudCache.posse !== partida.posse) {
        hudCache.posse = partida.posse;
        teamAEl.classList.toggle('is-posse', partida.posse === 'A');
        teamBEl.classList.toggle('is-posse', partida.posse === 'B');
      }
      const modeTxt = `STREETBALL ${modoAtual}V${modoAtual}`;
      if (hudCache.mode !== modeTxt) { hudCache.mode = modeTxt; modeEl.textContent = modeTxt; }
      const clockTxt = `ATÉ ${partida.alvo || 11} PTS`;
      if (hudCache.clock !== clockTxt) { hudCache.clock = clockTxt; clockEl.textContent = clockTxt; }
      const clrHidden = !partida.limpar;
      if (hudCache.clearHidden !== clrHidden) { hudCache.clearHidden = clrHidden; clearEl.hidden = clrHidden; }

      const eu = partida.jogadores && partida.jogadores[id];
      if (eu) {
        const pct = Math.round(clamp(eu.estamina || 0, 0, 1) * 100);
        const low = !!(eu.cansado || pct < 25);
        if (hudCache.staminaPct !== pct) { hudCache.staminaPct = pct; staminaFillEl.style.width = pct + '%'; }
        if (hudCache.staminaLow !== low) { hudCache.staminaLow = low; staminaFillEl.classList.toggle('is-low', low); }
      }

      const isFim = partida.fase === 'fim';
      if (hudCache.resultHidden !== !isFim) {
        hudCache.resultHidden = !isFim;
        resultEl.hidden = !isFim;
      }
      if (isFim) {
        const rt = partida.vencedor ? `TIME ${partida.vencedor} VENCEU!` : 'FIM DE JOGO';
        const rs = `Time A ${partida.placar.A} × ${partida.placar.B} Time B`;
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

  function processarEventos(eventos) {
    if (!Array.isArray(eventos)) return;
    for (const ev of eventos) {
      if (!ev || !ev.tipo) continue;
      if (ev.tipo === 'arremesso' && ev.green) {
        mostrarToast('GREEN RELEASE!', '');
        if (DL.sfx && DL.sfx.blip) DL.sfx.blip();
      } else if (ev.tipo === 'cesta') {
        if (ev.enterrada) {
          shakeT = 0.28;
          mostrarToast(`ENTERRADA! +${ev.pontos} TIME ${ev.time}`, 'is-gold');
        } else {
          mostrarToast(`CESTA! +${ev.pontos} TIME ${ev.time}`, 'is-gold');
        }
        if (DL.sfx && DL.sfx.blip) DL.sfx.blip();
      } else if (ev.tipo === 'toco') {
        mostrarToast(`TOCO DE ${nomeDe(ev.id).toUpperCase()}!`, 'is-red');
      } else if (ev.tipo === 'roubo') {
        mostrarToast('ROUBO DE BOLA!', 'is-gold');
      } else if (ev.tipo === 'ankle') {
        mostrarToast('ANKLE BREAKER!', 'is-gold');
      } else if (ev.tipo === 'limpar') {
        mostrarToast('LIMPE FORA DA LINHA DE 2PT', 'is-gold');
      } else if (ev.tipo === 'fim') {
        if (ev.motivo === 'abandono') {
          mostrarToast(`ABANDONO · TIME ${ev.vencedor} VENCEU!`, 'is-red');
        } else {
          mostrarToast(`TIME ${ev.vencedor} VENCEU!`, 'is-gold');
        }
      }
    }
  }

  function processarComandoHost(remetenteId, cmd) {
    const motor = L();
    if (!souHost() || !motor || !cmd || typeof cmd.tipo !== 'string') return;
    if (cmd.tipo === 'spot') {
      if (partida) return;
      if (!fila) fila = motor.novaFila();
      if (cmd.acao === 'entrar' && SPOT_POS[cmd.spot]) {
        const res = motor.ocuparSpot(fila, cmd.spot, remetenteId);
        if (res && res.ok) {
          sincronizarMeuSpotComFila();
          publicarFila();
        } else if (remetenteId === meuId()) {
          sincronizarMeuSpotComFila();
          mostrarToast('Spot ocupado!', 'is-red');
        }
      } else if (cmd.acao === 'sair') {
        if (motor.liberarSpot(fila, remetenteId)) {
          sincronizarMeuSpotComFila();
          publicarFila();
        }
      }
      atualizarHUD();
    } else if (cmd.tipo === 'sair') {
      if (partida && partida.jogadores && partida.jogadores[remetenteId] && partida.fase !== 'fim') {
        finalizarPorAbandonoHost(remetenteId);
      }
    } else if (cmd.tipo === 'entrada' && partida) {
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
    if (!motor || !packet || !packet.estado) return;
    const msg = packet.estado;
    if (msg.tipo === 'fila' && msg.fila) {
      const valida = motor.validarFila ? motor.validarFila(msg.fila) : msg.fila;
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
    } else if (msg.tipo === 'partida' && msg.snap) {
      const snapValido = motor.validarInstantaneo ? motor.validarInstantaneo(msg.snap) : msg.snap;
      if (!snapValido) return;
      partida = motor.aplicarInstantaneo(partida, snapValido);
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
    const jogando = !partida || partida.fase === 'jogando';
    const acaoEspaco = jogando && (teclas.has('Space') || mouseDownLeft);
    const entrada = {
      mx,
      my,
      correr: teclas.has('ShiftLeft') || teclas.has('ShiftRight'),
      arremesso: acaoEspaco,
      toco: acaoEspaco,
      defesa: teclas.has('ControlLeft') || teclas.has('ControlRight') || mouseDownRight,
      passe: jogando && teclas.has('KeyF'),
      passePicado: teclas.has('ControlLeft') || teclas.has('ControlRight'),
      roubo: jogando && teclas.has('KeyR'),
      drible: jogando ? driblePendente : null,
    };
    if (jogando) driblePendente = null;
    return entrada;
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
      if (!ev.repeat) {
        if (ev.code === 'KeyQ') driblePendente = 'cross';
        else if (ev.code === 'KeyE') driblePendente = 'giro';
        else if (ev.code === 'KeyZ') driblePendente = 'pernas';
        else if (ev.code === 'KeyX') driblePendente = 'costas';
        else if (ev.code === 'Escape') sairDaPartidaLocal();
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
  /* Renderização 2K Broadcast (Quadra Reta)                             */
  /* ------------------------------------------------------------------ */
  function frameDeAtor(look, dir, anim, t) {
    const sheet = sheetDe(look);
    const dirOk = dir || 'down';
    if (sheet && sheet[dirOk]) {
      const f = sheet[dirOk];
      if (anim === 'idle' || anim === 'idle_ball') return f.idle;
      if (anim === 'run' || anim === 'run_ball') return f.walk[Math.floor(t * 8) % 4];
    }
    if (!look || !DL.charFrame) return null;
    let pose = 'pass';
    if (anim === 'dribble_cross' || anim === 'dribble_spin') pose = Math.floor(t * 12) % 2 === 0 ? 'A' : 'B';
    else if (anim === 'pass' || anim === 'shoot_jump' || anim === 'dunk_leap' || anim === 'block_jump') pose = 'reach';
    else if (anim === 'defense_stance') pose = 'warmupA';
    else if (anim === 'desequilibrado') pose = 'sitR';
    let cache = poseCache.get(look);
    if (!cache) { cache = new Map(); poseCache.set(look, cache); }
    const key = dirOk + ':' + pose;
    if (!cache.has(key)) cache.set(key, DL.charFrame(look, dirOk, pose, false));
    return cache.get(key);
  }

  function desenharAtor2K(g, j, sx, sy, scale) {
    const look = lookDe(j.id);
    const frame = frameDeAtor(look, j.dir, j.anim, animClock);
    const zLift = (j.z || 0) * scale;
    const wobble = j.anim === 'desequilibrado' ? Math.sin(animClock * 26) * 3 : 0;

    // Sombra no chão
    g.fillStyle = 'rgba(0,0,0,0.38)';
    g.beginPath();
    g.ellipse(sx, sy + 2, 7 * scale, 3 * scale, 0, 0, Math.PI * 2);
    g.fill();

    // Anel de time no chão (estilo 2K Park)
    g.strokeStyle = j.time === 'A' ? '#60a5fa' : '#fb923c';
    g.lineWidth = j.id === meuId() ? 2.5 : 1.5;
    g.beginPath();
    g.ellipse(sx, sy + 2, 9 * scale, 4 * scale, 0, 0, Math.PI * 2);
    g.stroke();

    // Aura de postura defensiva
    if (j.anim === 'defense_stance') {
      g.strokeStyle = 'rgba(56, 189, 248, 0.75)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(sx, sy - 6 * scale, 11 * scale, 0, Math.PI * 2);
      g.stroke();
    }

    // Sprite do personagem
    if (frame) {
      const w = frame.width * scale;
      const h = frame.height * scale;
      g.drawImage(frame, Math.round(sx - w / 2 + wobble), Math.round(sy - h + 4 * scale - zLift), w, h);
    } else {
      R(g, Math.round(sx - 5 * scale + wobble), Math.round(sy - 18 * scale - zLift), 10 * scale, 18 * scale, j.time === 'A' ? '#3b82f6' : '#f97316');
    }

    // Efeitos visuais de drible / toco / ankle
    if (j.anim === 'dribble_spin') {
      g.strokeStyle = 'rgba(250, 204, 21, 0.7)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(sx, sy - 8 * scale, 10 * scale, animClock * 10, animClock * 10 + Math.PI * 1.3);
      g.stroke();
    } else if (j.anim === 'block_jump') {
      g.strokeStyle = 'rgba(248, 113, 113, 0.85)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(sx, sy - 22 * scale - zLift);
      g.lineTo(sx, sy - 30 * scale - zLift);
      g.stroke();
    } else if (j.anim === 'desequilibrado') {
      g.fillStyle = '#facc15';
      g.fillText('★', Math.round(sx - 4 + Math.sin(animClock * 12) * 6), Math.round(sy - 24 * scale));
    }

    // Nome acima do jogador
    g.font = 'bold 9px monospace';
    g.textAlign = 'center';
    g.fillStyle = 'rgba(0,0,0,0.65)';
    const nome = nomeDe(j.id);
    g.fillText(nome, Math.round(sx) + 1, Math.round(sy - 24 * scale - zLift) + 1);
    g.fillStyle = j.id === meuId() ? '#fef08a' : '#f8fafc';
    g.fillText(nome, Math.round(sx), Math.round(sy - 24 * scale - zLift));

    // Shot Meter estilo 2K ao lado do arremessador (usa L.VERDE e L.C.medidorMax do motor)
    if (j.medidor != null && j.medidor >= 0) {
      const motor = L();
      const medMax = (motor && motor.C && motor.C.medidorMax) || 1.15;
      const verde = (motor && motor.VERDE) || [0.78, 0.9];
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

  function desenharBola(g, x, y, z, scale) {
    const r = Math.max(3, 3.2 * scale);
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.beginPath();
    g.ellipse(x, y + 2, r * 1.1, r * 0.5, 0, 0, Math.PI * 2);
    g.fill();
    const by = y - z * scale;
    g.fillStyle = '#ea580c';
    g.beginPath();
    g.arc(x, by, r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#431407';
    g.lineWidth = 1;
    g.stroke();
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
    const q = { w: 96, h: 64, aro: { x: 48, y: 6 }, raio2: 38, garrafao: { w: 28, h: 30 } };
    const kInterp = 1 - Math.exp(-24 * clamp(lastDt, 0.001, 0.1));
    const kCam = 1 - Math.exp(-10 * clamp(lastDt, 0.001, 0.1));

    const bola = posInterpoladaBola(partida.bola, kInterp);
    const alvoX = bola ? bola.x : 48;
    const alvoY = bola ? bola.y : 34;
    cam2k.x = lerp(cam2k.x, clamp(alvoX, 34, 62), kCam);
    cam2k.y = lerp(cam2k.y, clamp(alvoY, 22, 46), kCam);
    const targetZoom = bola && bola.modo === 'arremesso' ? 1.07 : 1.0;
    cam2k.zoom = lerp(cam2k.zoom, targetZoom, kCam);

    const shakeX = shakeT > 0 ? (Math.random() - 0.5) * 8 : 0;
    const shakeY = shakeT > 0 ? (Math.random() - 0.5) * 8 : 0;

    R(ctx, 0, 0, cw, ch, '#0c1220');

    const baseScale = Math.min((cw - 80) / q.w, (ch - 90) / q.h) * cam2k.zoom;
    const ox = clamp(cw / 2 - cam2k.x * baseScale, 30, cw - 30 - q.w * baseScale) + shakeX;
    const oy = clamp(ch / 2 - cam2k.y * baseScale + 18, 44, ch - 18 - q.h * baseScale) + shakeY;
    const toX = (x) => ox + x * baseScale;
    const toY = (y) => oy + y * baseScale;

    // Calçada ao redor
    R(ctx, toX(-12), toY(-10), (q.w + 24) * baseScale, (q.h + 18) * baseScale, '#282d3c');
    // Paleta original da quadra na Praça Jovem (praca.js): terracota #7a4430 + garrafão #8c5236 + linhas #e6e8ec
    R(ctx, toX(0), toY(0), q.w * baseScale, q.h * baseScale, '#7a4430');
    R(ctx, toX(1), toY(1), (q.w - 2) * baseScale, (q.h - 2) * baseScale, '#824933');

    const gx0 = (q.w - q.garrafao.w) / 2;
    R(ctx, toX(gx0), toY(0), q.garrafao.w * baseScale, q.garrafao.h * baseScale, '#8c5236');

    ctx.strokeStyle = '#e6e8ec';
    ctx.lineWidth = 2;
    ctx.strokeRect(toX(0), toY(0), q.w * baseScale, q.h * baseScale);
    ctx.strokeRect(toX(gx0), toY(0), q.garrafao.w * baseScale, q.garrafao.h * baseScale);

    ctx.beginPath();
    ctx.arc(toX(q.w / 2), toY(q.garrafao.h), (q.garrafao.w / 2) * baseScale, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(toX(q.aro.x), toY(q.aro.y), q.raio2 * baseScale, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();

    const ax = toX(q.aro.x);
    const ay = toY(q.aro.y);
    R(ctx, ax - 18, ay - 26, 36, 16, '#e2e8f0');
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.strokeRect(ax - 7, ay - 19, 14, 9);
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ax, ay - 8, 7, 0, Math.PI * 2);
    ctx.stroke();

    const lista = Object.values(partida.jogadores || {}).map((j) => posInterpoladaJogador(j, kInterp)).sort((a, b) => a.y - b.y);
    for (const j of lista) {
      desenharAtor2K(ctx, j, toX(j.x), toY(j.y), baseScale / 3.1);
    }

    if (bola) {
      let bz = bola.z || 0;
      if (bola.modo === 'dominada') {
        bz = Math.abs(Math.sin(animClock * 11)) * 7;
      }
      desenharBola(ctx, toX(bola.x), toY(bola.y), bz, baseScale / 3.1);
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
      const corBase = sp.time === 'A' ? 'rgba(59,130,246,' : 'rgba(249,115,22,';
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

      g.strokeStyle = ocupante ? '#fef08a' : (sp.time === 'A' ? '#93c5fd' : '#fdba74');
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
    // Real scenes use Actor entries, so fences and posts participate in depth sorting.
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

    if (partida.bola) {
      const wx = COURT_OX + partida.bola.x;
      const wy = COURT_OY + partida.bola.y;
      const ix = wx - wy;
      const iy = (wx + wy) / 2;
      const bz = partida.bola.modo === 'dominada' ? Math.abs(Math.sin(animClock * 11)) * 6 : (partida.bola.z || 0);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(Math.round(ix - 2), Math.round(iy - 1), 4, 2);
      g.fillStyle = '#ea580c';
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

    const motor = L();
    fila = motor ? motor.novaFila() : null;

    if (DL.Online && DL.Online.Streetball && typeof DL.Online.Streetball.criar === 'function') {
      sessao = DL.Online.Streetball.criar({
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
            // Se algum participante desconectou durante partida ativa, finaliza por abandono
            if (partida && partida.fase !== 'fim' && ativos.size > 0) {
              for (const pid of Object.keys(partida.jogadores || {})) {
                if (pid !== 'local' && !ativos.has(pid)) {
                  finalizarPorAbandonoHost(pid);
                  break;
                }
              }
            }
            if (fila && motor) {
              let mudou = false;
              for (const k of SPOT_KEYS) {
                const occ = fila.spots[k];
                if (occ && occ !== 'local' && !ativos.has(occ)) {
                  motor.liberarSpot(fila, occ);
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
            if (motor) fila = motor.novaFila();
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
    const pl = game && game.player;

    // Detecção de entrada/saída nos 6 spots do chão quando não está em partida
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

    // Envio de entrada local quando em quadra (host 60Hz direto, cliente 20Hz via rede)
    if (emQuadra && partida && partida.fase !== 'fim') {
      if (souHost()) {
        seqEntrada++;
        processarComandoHost(meuId(), { tipo: 'entrada', seq: seqEntrada, e: lerEntradaLocal() });
      } else {
        accumSendInput += dt;
        if (accumSendInput >= 0.05 || driblePendente) {
          accumSendInput = 0;
          seqEntrada++;
          enviarComando({ tipo: 'entrada', seq: seqEntrada, e: lerEntradaLocal() });
        }
      }
    }

    // Loop do HOST
    if (souHost() && motor) {
      if (partida && partida.espectador) encerrarPartidaHost('autoridade');
      if (!partida && fila) {
        const evs = motor.passoFila(fila, dt) || [];
        accumSendFila += dt;
        let mudouFila = false;
        for (const ev of evs) {
          if (ev.tipo === 'contagem' || ev.tipo === 'cancelada') mudouFila = true;
          if (ev.tipo === 'iniciar') {
            modoAtual = ev.modo || 1;
            saiuLocalmente = false;
            fimTimer = -1;
            motivoFim = 'fim';
            partida = motor.criarPartida({ times: ev.times, alvo: 11, seed: Math.floor(animClock * 1000) || 1 });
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

  DL.Streetball = {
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
