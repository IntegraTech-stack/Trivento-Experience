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
  // o interior do alambrado do vôlei: durante a partida, quem não joga não entra (DL.StreetballPortao)
  const AREA_QUADRA = { x0: 2 * T, y0: 16 * T, x1: 11.15 * T, y1: 24 * T };
  const BOT_IDS = ['cpu1', 'cpu2', 'cpu3', 'cpu4', 'cpu5'];
  const BOT_SKINS = ['rafael', 'julia', 'theo', 'aurora', 'caio'];
  const BOT_ESPERA_S = 4;
  const ehBot = (id) => typeof id === 'string' && /^cpu[1-5]$/.test(id);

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
  let cena3d = null;           // DL.SB3D (renderer 2.5D, o mesmo do basquete)
  let camIniciada = false;
  let cenarioErro = false;
  let botEspera = 0;
  let fimCliente = 0;
  const botMem = new Map();    // id do bot -> memória da IA (DL.QuadraVoleiIA)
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
    if (ehBot(id)) {
      const lk = DL.Avatar && DL.Avatar.look ? DL.Avatar.look(BOT_SKINS[Number(id.slice(3)) - 1]) : null;
      if (lk) return lk;
    }
    if (id === meuId() && gameRef && gameRef.player && gameRef.player.look) return gameRef.player.look;
    const p = perfis.get(id);
    if (p && p.skin && DL.Avatar && DL.Avatar.look) return DL.Avatar.look(p.skin, undefined, undefined, p.av || undefined); // av: visual personalizado validado na presence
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
    if (ehBot(id)) return 'CPU ' + id.slice(3);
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
          <span><kbd>AUTO</kbd>Sem tecla: corre e toca sozinho</span>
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
    canvas.style.imageRendering = 'pixelated';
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
    if (fila && fila.spots && fila.spots[spot] && !ehBot(fila.spots[spot])) return;
    enviarComando({ tipo: 'spot', spot, acao: 'entrar' });
  }

  // host: completa o lado menor da fila com bots depois de BOT_ESPERA_S e tira os que sobram quando chega gente
  function ajustarBotsFila(dt) {
    if (!fila || !fila.spots) return false;
    const lados = { A: ['A1', 'A2', 'A3'], B: ['B1', 'B2', 'B3'] };
    const humanos = { A: 0, B: 0 }, bots = { A: [], B: [] };
    for (const t of ['A', 'B']) for (const k of lados[t]) {
      const id = fila.spots[k];
      if (!id) continue;
      if (ehBot(id)) bots[t].push(k); else humanos[t]++;
    }
    const n = Math.max(humanos.A, humanos.B);
    let mudou = false;
    for (const t of ['A', 'B']) {
      while (bots[t].length && (n === 0 || humanos[t] + bots[t].length > n)) { fila.spots[bots[t].pop()] = null; mudou = true; }
    }
    if (n === 0 || humanos.A + bots.A.length === humanos.B + bots.B.length) { botEspera = 0; return mudou; }
    botEspera += dt;
    if (botEspera < BOT_ESPERA_S) return mudou;
    botEspera = 0;
    const usados = new Set(Object.values(fila.spots));
    for (const t of ['A', 'B']) {
      let precisa = n - humanos[t] - bots[t].length;
      for (const k of lados[t]) {
        if (precisa <= 0) break;
        if (fila.spots[k]) continue;
        const id = BOT_IDS.find((b) => !usados.has(b));
        if (!id) break;
        fila.spots[k] = id; usados.add(id); precisa--; mudou = true;
      }
    }
    if (mudou) mostrarToast('CPU entrou para completar o time');
    return mudou;
  }

  function entradaBot(id) {
    const IA = DL.QuadraVoleiIA;
    if (!IA || typeof IA.entrada !== 'function') return ENTRADA_NEUTRA;
    let mem = botMem.get(id);
    if (!mem) { mem = {}; botMem.set(id, mem); }
    try { return IA.entrada(partida, id, mem, 1 / 60) || ENTRADA_NEUTRA; } catch (err) { return ENTRADA_NEUTRA; }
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
    if (!souHost() || !cmd || typeof cmd.tipo !== 'string' || ehBot(remetenteId)) return;
    if (cmd.tipo === 'spot' && filaMotor) {
      if (partida) return;
      if (!fila) fila = filaMotor.novaFila();
      if (cmd.acao === 'entrar' && SPOT_POS[cmd.spot]) {
        // um humano sempre tira o bot do spot (o bot volta pelo ajuste, se ainda faltar alguém)
        if (ehBot(fila.spots[cmd.spot]) && !Object.values(fila.spots).includes(remetenteId)) fila.spots[cmd.spot] = null;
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
  /* Sprites dos jogadores                                               */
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

  /* ------------------------------------------------------------------ */
  /* Render 2.5D / HD-2D (DL.SB3D): a quadra de vôlei da praça em 3D     */
  /* (o mesmo renderer, câmera e estilo cartoon do basquete)             */
  /* ------------------------------------------------------------------ */
  // praca.js: VOLEI = alambrado/chão de areia, LVOLEI = fitas da quadra, REDE_Y = rede
  const W_VOLEI = { x0: 2 * T, y0: 16 * T, x1: 11 * T, y1: 24 * T };
  const W_LIN = { x0: COURT_OX, y0: COURT_OY, x1: COURT_OX + QUADRA_PADRAO.w, y1: COURT_OY + QUADRA_PADRAO.h };
  const W_CX = (W_LIN.x0 + W_LIN.x1) / 2;
  const W_REDE = COURT_OY + QUADRA_PADRAO.rede;
  const POSTE_DX = 9;          // os postes ficam 9 px fora das fitas (como na praça)
  const SPRITE_ESC = 0.66;     // mesma escala do basquete (jogador ~20, rede a 30)
  const BOLA_R = 2.4;
  const COR_V = {
    areiaFora: '#6c5f46', areia: '#7d6e52', fita: '#3f86c8', fitaClara: 'rgba(63,134,200,0.55)',
    poste: '#d6dbe2', contorno: '#1f2632', malha: 'rgba(230,234,240,0.42)', faixa: '#f4f6f9',
  };
  // câmera de transmissão: atrás do fundo SUL (lado do time B), alta e inclinada, olhando a rede
  const CAM_BROADCAST = { dist: 185, pitch: 0.62, yaw: 0.12, fov: 0.95 };
  const CAM_ALVO = [W_CX, W_REDE - 2, 20];
  let texAreia = null;

  function texturaAreia() {
    if (texAreia !== null) return texAreia;
    texAreia = false;
    if (typeof document === 'undefined' || !document.createElement) return texAreia;
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const g = c.getContext && c.getContext('2d');
    if (!g) return texAreia;
    g.fillStyle = COR_V.areia; g.fillRect(0, 0, 64, 64);
    let h = 7;
    const rnd = () => { h = (h * 1103515245 + 12345) & 0x7fffffff; return h / 0x7fffffff; };
    for (let i = 0; i < 260; i++) {
      const x = Math.floor(rnd() * 64), y = Math.floor(rnd() * 64), v = rnd();
      g.fillStyle = v < 0.45 ? 'rgba(255,236,195,0.10)' : v < 0.85 ? 'rgba(45,34,18,0.13)' : 'rgba(106,92,67,0.55)';
      g.fillRect(x, y, v > 0.85 ? 2 : 1, 1);
    }
    texAreia = c;
    return texAreia;
  }

  function camInicialPraca() {
    // começa parecida com a praça isométrica (alta, inclinada a 45°) em cima do jogador: o corte é contínuo
    const pl = gameRef && gameRef.player;
    const x = pl ? pl.x : SPOT_POS.A3.x, y = pl ? pl.y : SPOT_POS.A3.y;
    return { alvo: [x, y, 0], dist: 260, pitch: 1.08, yaw: -Math.PI / 4, fov: 0.8 };
  }

  function desenharQuadra3D(c) {
    const { x0, y0, x1, y1 } = W_LIN;
    const tex = texturaAreia();
    // areia do alambrado inteiro (mais escura) e a quadra (com a textura de areia)
    c.chao([[W_VOLEI.x0, W_VOLEI.y0, 0], [W_VOLEI.x1, W_VOLEI.y0, 0], [W_VOLEI.x1, W_VOLEI.y1, 0], [W_VOLEI.x0, W_VOLEI.y1, 0]], COR_V.areiaFora);
    c.chao([[x0, y0, 0.05], [x1, y0, 0.05], [x1, y1, 0.05], [x0, y1, 0.05]], tex ? { img: tex, div: 4 } : COR_V.areia);
    // fitas azuis grossas (contorno escuro embaixo = cartoon), linha de ataque e a linha da rede
    const fita = (a, b, cor, lw) => c.linha([a[0], a[1], 0.2], [b[0], b[1], 0.2], cor, lw, { chao: true });
    const borda = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
    for (let i = 0; i < 4; i++) fita(borda[i], borda[i + 1], 'rgba(18,30,52,0.55)', 3.2);
    for (let i = 0; i < 4; i++) fita(borda[i], borda[i + 1], COR_V.fita, 2);
    for (const s of [-1, 1]) fita([x0, W_REDE + s * 16], [x1, W_REDE + s * 16], COR_V.fitaClara, 1.4);
    fita([x0, W_REDE], [x1, W_REDE], COR_V.fita, 1.6);
    // pegadas na areia (as mesmas da praça, só que em 3D)
    for (let i = 0; i < 18; i++) {
      const fx = x0 + (((i * 13 * 9301 + 49297) % 233280) / 233280) * (x1 - x0);
      const fy = y0 + (((i * 17 * 9301 + 49297) % 233280) / 233280) * (y1 - y0);
      c.discoChao(fx, fy, 1.3, 0.6, { cor: 'rgba(70,58,38,0.5)' });
    }
    c.luz(W_CX, W_REDE, 110, 'rgba(215,228,255,1)', 0.06);
  }

  // a rede: dois postes redondos claros com contorno, malha translúcida e a fita branca em cima
  function desenharRede3D(c) {
    const q = QUADRA_PADRAO, zt = q.alturaRede || 30, zb = zt - 9;
    const xa = W_LIN.x0 - POSTE_DX, xb = W_LIN.x1 + POSTE_DX, y = W_REDE;
    for (const x of [xa, xb]) {
      c.discoChao(x, y, 3, 1.6, { cor: 'rgba(0,0,0,0.35)' });
      c.cilindro(x, y, 0, zt + 3, 1.4, { cor: COR_V.poste, contorno: COR_V.contorno, lw: 1 });
    }
    // sombra da rede na areia
    c.chao([[xa, y - 0.8, 0.15], [xb, y - 0.8, 0.15], [xb, y + 2.4, 0.15], [xa, y + 2.4, 0.15]], { cor: 'rgba(0,0,0,0.22)' });
    // a malha: um painel escuro translúcido em vários pedaços (cada um ordena com os jogadores perto dele)
    const nP = 8;
    for (let i = 0; i < nP; i++) {
      const u0 = lerp(xa, xb, i / nP), u1 = lerp(xa, xb, (i + 1) / nP);
      c.poligono([[u0, y, zb], [u1, y, zb], [u1, y, zt], [u0, y, zt]], { cor: 'rgba(16,20,28,0.32)' });
    }
    for (let x = xa + 3; x < xb; x += 3) c.linha([x, y, zb], [x, y, zt], COR_V.malha, 0.8);
    for (let z = zb + 3; z < zt; z += 3) c.linha([xa, y, z], [xb, y, z], COR_V.malha, 0.8);
    c.linha([xa, y, zb], [xb, y, zb], 'rgba(233,237,242,0.75)', 1.2);
    // fita branca de cima com contorno escuro (cartoon)
    c.linha([xa, y, zt], [xb, y, zt], COR_V.contorno, 3.4);
    c.linha([xa, y, zt], [xb, y, zt], COR_V.faixa, 2.2);
    // antenas vermelhas e brancas em cima das fitas laterais
    for (const x of [W_LIN.x0, W_LIN.x1]) {
      for (let k = 0; k < 4; k++) c.linha([x, y, zt + k * 3], [x, y, zt + (k + 1) * 3], k % 2 ? '#f4f6f9' : '#e0393e', 1.4);
    }
  }

  // alvo de queda da bola na areia: anel que fecha e muda de cor conforme a bola chega
  function desenharAlvoQueda3D(c, queda) {
    if (!queda) return;
    const t = clamp(queda.t || 0, 0, 1.5);
    const norm = clamp(t / 1.2, 0, 1);
    const raio = 4 + norm * 6;
    const cor = t < 0.25 ? '#ef4444' : (t < 0.6 ? '#facc15' : '#38bdf8');
    const wx = COURT_OX + queda.x, wy = COURT_OY + queda.y;
    c.arcoChao(wx, wy, raio + 0.6, 0, Math.PI * 2, 'rgba(10,14,22,0.55)', 2.6);
    c.arcoChao(wx, wy, raio, 0, Math.PI * 2, cor, 1.6);
    c.discoChao(wx, wy, 1.6, 0.9, { cor, alpha: 0.6 });
  }

  function desenharAtor3D(c, j) {
    const look = lookDe(j.id);
    const frame = frameDeAtor(look, j.dir, j.anim, animClock);
    const wx = COURT_OX + j.x, wy = COURT_OY + j.y, wz = j.z || 0;
    const eu = j.id === meuId();
    const peixe = j.anim === 'dive_save';
    const dx = peixe ? (j.dir === 'left' ? -3 : j.dir === 'right' ? 3 : 0) : 0;
    const p = c.billboard(frame, wx, wy, wz, {
      escala: SPRITE_ESC, dx, raioSombra: peixe ? 8 : 6, cor: j.time === 'A' ? '#3b82f6' : '#f97316',
      anel: j.time === 'A' ? '#60a5fa' : '#fb923c', raioAnel: 8, larguraAnel: eu ? 4 : 3, contorno: '#14141c',
    });
    if (!p) return;
    const nome = nomeDe(j.id), anim = j.anim, medidor = j.medidor;
    c.sobre((g) => {
      const topo = p.topo;
      g.lineWidth = 1.5;
      if (anim === 'block_wall') {
        g.strokeStyle = 'rgba(56,189,248,0.9)';
        g.beginPath();
        g.moveTo(p.sx - p.w * 0.35, topo + 2); g.lineTo(p.sx - p.w * 0.35, topo - 6);
        g.moveTo(p.sx + p.w * 0.35, topo + 2); g.lineTo(p.sx + p.w * 0.35, topo - 6);
        g.stroke();
      } else if (anim === 'spike_jump') {
        g.strokeStyle = 'rgba(248,113,113,0.9)';
        g.beginPath(); g.arc(p.sx, topo + p.h * 0.3, p.w * 0.7, -Math.PI * 0.85, -Math.PI * 0.15); g.stroke();
      } else if (anim === 'volley_set') {
        g.strokeStyle = 'rgba(74,222,128,0.85)';
        g.beginPath(); g.arc(p.sx, topo - 1, p.w * 0.35, Math.PI, 0); g.stroke();
      } else if (anim === 'bump_receive') {
        g.strokeStyle = 'rgba(250,204,21,0.75)';
        g.beginPath(); g.arc(p.sx, topo + p.h * 0.55, p.w * 0.6, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
      } else if (anim === 'dive_save') {
        g.strokeStyle = 'rgba(254,240,138,0.8)';
        g.beginPath(); g.ellipse(p.sx, topo + p.h * 0.8, p.w * 0.8, p.w * 0.3, 0, 0, Math.PI * 2); g.stroke();
      }
      g.font = 'bold 7px monospace'; g.textAlign = 'center';
      g.fillStyle = 'rgba(0,0,0,0.65)'; g.fillText(nome, Math.round(p.sx) + 1, Math.round(topo - 2) + 1);
      g.fillStyle = eu ? '#fef08a' : '#f8fafc'; g.fillText(nome, Math.round(p.sx), Math.round(topo - 2));
      // medidor de saque / cortada ao lado do jogador (VERDE e C.medidorMax do motor)
      if (medidor != null && medidor >= 0) {
        const motor = L();
        const medMax = (motor && motor.C && motor.C.medidorMax) || 1.15;
        const verde = (motor && motor.VERDE) || [0.75, 0.9];
        const mh = Math.max(16, Math.round(p.h * 0.9)), mw = 4;
        const mx = Math.round(p.sx + p.w * 0.6 + 2), my = Math.round(topo);
        R(g, mx - 1, my - 1, mw + 2, mh + 2, '#090d16');
        R(g, mx, my, mw, mh, '#1e293b');
        const gTop = Math.round(my + mh * (1 - clamp(verde[1] / medMax, 0, 1)));
        const gBot = Math.round(my + mh * (1 - clamp(verde[0] / medMax, 0, 1)));
        R(g, mx, gTop, mw, Math.max(2, gBot - gTop), '#22c55e');
        const fillH = Math.round(clamp(medidor / medMax, 0, 1) * mh);
        const inGreen = medidor >= verde[0] && medidor <= verde[1];
        R(g, mx, my + mh - fillH, mw, fillH, inGreen ? '#4ade80' : '#facc15');
      }
    });
  }

  function desenharBola3D(c, b) {
    const bz = b.z || 0;
    const wx = COURT_OX + b.x, wy = COURT_OY + b.y;
    const sr = BOLA_R * (1 - clamp(bz / 160, 0, 0.6));
    c.discoChao(wx, wy, sr * 1.2, sr * 0.7, { cor: 'rgba(0,0,0,0.42)' });
    c.custom(wx, wy, bz + BOLA_R, (g, p) => {
      // bola de vôlei cartoon: amarela com gomos azuis, contorno grosso e brilho
      const r = Math.max(2, BOLA_R * p.k);
      g.fillStyle = '#ffe14a'; g.beginPath(); g.arc(p.sx, p.sy, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#2f6fd0'; g.lineWidth = Math.max(0.8, r * 0.22);
      g.beginPath(); g.arc(p.sx - r * 0.9, p.sy + r * 0.2, r * 0.95, -0.9, 0.9); g.stroke();
      g.beginPath(); g.arc(p.sx + r * 0.9, p.sy + r * 0.2, r * 0.95, Math.PI - 0.9, Math.PI + 0.9); g.stroke();
      g.strokeStyle = '#14213d'; g.lineWidth = Math.max(1, r * 0.32);
      g.beginPath(); g.arc(p.sx, p.sy, r, 0, Math.PI * 2); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.arc(p.sx - r * 0.38, p.sy - r * 0.4, r * 0.22, 0, Math.PI * 2); g.fill();
    }, -0.5);
  }

  function desenharPlateia3D(c) {
    const P = DL.SB3DPlateia;
    if (!P || typeof P.lista !== 'function') return;
    let lista = [];
    try { lista = P.lista(gameRef, partida) || []; } catch (err) { lista = []; }
    for (const v of lista) {
      if (!v || !Number.isFinite(v.x) || !Number.isFinite(v.y)) continue;
      const anim = v.moving ? 'run' : 'idle';
      const frame = v.look ? frameDeAtor(v.look, v.dir, anim, animClock + (v.x % 7) * 0.13) : null;
      const p = c.billboard(frame, v.x, v.y, v.z || 0, { escala: SPRITE_ESC, raioSombra: 5, contorno: '#14141c' });
      if (p && v.nome) {
        const nome = String(v.nome).slice(0, 16);
        c.sobre((g) => {
          g.font = '6px monospace'; g.textAlign = 'center';
          g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillText(nome, Math.round(p.sx) + 1, Math.round(p.topo - 2) + 1);
          g.fillStyle = 'rgba(226,232,240,0.9)'; g.fillText(nome, Math.round(p.sx), Math.round(p.topo - 2));
        });
      }
    }
  }

  function renderBroadcast() {
    if (!emQuadra || !partida || !canvas || !DL.SB3D) return;
    if (!cena3d) cena3d = DL.SB3D.criar(canvas);
    const c = cena3d;
    const dt = clamp(lastDt, 0.001, 0.1);
    const kInterp = 1 - Math.exp(-24 * dt);
    const kCam = 1 - Math.exp(-3.2 * dt);
    const bola = posInterpoladaBola(partida.bola, kInterp);
    const jogs = Object.values(partida.jogadores || {}).map((j) => posInterpoladaJogador(j, kInterp));

    // câmera dinâmica: acompanha a bola sem sair da quadra, sobe com a bola alta e se afasta para caberem todos
    const bx = bola ? COURT_OX + bola.x : W_CX, by = bola ? COURT_OY + bola.y : W_REDE;
    const bz = bola ? clamp(bola.z || 0, 0, 200) : 0;
    let minX = bx, maxX = bx, minY = by, maxY = by;
    for (const j of jogs) {
      const wx = COURT_OX + j.x, wy = COURT_OY + j.y;
      minX = Math.min(minX, wx); maxX = Math.max(maxX, wx); minY = Math.min(minY, wy); maxY = Math.max(maxY, wy);
    }
    const cx = (minX + maxX) / 2 * 0.5 + bx * 0.5, cy = (minY + maxY) / 2 * 0.5 + by * 0.5;
    const alvo = [
      lerp(W_CX, cx, 0.45),
      clamp(lerp(CAM_ALVO[1], cy, 0.4), W_LIN.y0 + 22, W_LIN.y1 - 22),
      CAM_ALVO[2] + clamp(bz * 0.15, 0, 14),
    ];
    const distAlvo = clamp(Math.max(CAM_BROADCAST.dist, (maxX - minX) * 1.1 + 70, (maxY - minY) * 0.9 + 80) + bz * 0.15, 175, 260);
    if (!camIniciada) {
      camIniciada = true;
      c.transicao(camInicialPraca(), 0);
      c.transicao(Object.assign({ alvo }, CAM_BROADCAST, { dist: distAlvo }), 1.6);
    } else {
      c.seguir(alvo, kCam);
      if (!c.emTransicao()) c.camera.dist = lerp(c.camera.dist, distAlvo, kCam * 0.8);
    }

    c.comecar(dt);
    if (shakeT > 0) { c.camera.alvo[0] += (Math.random() - 0.5) * 2; c.camera.alvo[2] += (Math.random() - 0.5) * 2; }
    c.ceu('#060914', '#18203d');
    const cen = DL.SB3DCenario;
    if (cen && typeof cen.desenhar === 'function') {
      try { cen.desenhar(c, animClock, gameRef, { quadra: 'volei' }); } catch (err) { if (!cenarioErro) { cenarioErro = true; console.warn('[volei] cenário 3D', err); } }
    }
    desenharQuadra3D(c);
    if (partida.queda && partida.fase === 'jogando') desenharAlvoQueda3D(c, partida.queda);
    desenharRede3D(c);
    desenharPlateia3D(c);
    for (const j of jogs) desenharAtor3D(c, j);
    if (bola) desenharBola3D(c, bola);
    c.terminar();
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
                if (pid !== 'local' && !ehBot(pid) && !ativos.has(pid)) {
                  finalizarPorAbandonoHost(pid);
                  break;
                }
              }
            }
            if (fila && filaMotor) {
              let mudou = false;
              for (const k of SPOT_KEYS) {
                const occ = fila.spots[k];
                if (occ && occ !== 'local' && !ehBot(occ) && !ativos.has(occ)) {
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
              if (!fila || !fila.spots[key] || ehBot(fila.spots[key])) {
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
        let mudouFila = ajustarBotsFila(dt);
        const evs = filaMotor.passoFila(fila, dt) || [];
        accumSendFila += dt;
        for (const ev of evs) {
          if (ev.tipo === 'contagem' || ev.tipo === 'cancelada') mudouFila = true;
          if (ev.tipo === 'iniciar') {
            modoAtual = ev.modo || 1;
            saiuLocalmente = false;
            fimTimer = -1;
            motivoFim = 'fim';
            partida = motor.criarPartida({ times: ev.times, alvo: 15, seed: Math.floor(animClock * 1000) || 1, quadra: QUADRA_PADRAO, assist: true });
            entradasRemotas.clear();
            botMem.clear();
            botEspera = 0;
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
              if (ehBot(pid)) { mapEntradas[pid] = entradaBot(pid); continue; }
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

    // cliente: se o "encerrar" do host se perder depois do fim, não fica preso na quadra (destrava sozinho)
    if (!souHost() && partida && partida.fase === 'fim') {
      fimCliente += dt;
      if (fimCliente > FIM_RESET_S + 3) aplicarEstadoRemoto({ estado: { tipo: 'encerrar', motivo: 'fim' } });
    } else fimCliente = 0;
    if (partida) sincronizarAtoresOriginais();
    atualizarPortao();
    atualizarHUD();
    if (emQuadra) renderBroadcast();
    else camIniciada = false;
  }

  // durante a partida, quem está de fora não entra no alambrado do vôlei (e quem estava dentro vai para a calçada)
  function atualizarPortao() {
    const P = DL.StreetballPortao;
    if (!P || typeof P.atualizar !== 'function' || !gameRef) return;
    const ativa = !!(partida && partida.fase !== 'fim');
    const jogo = ativa && partida.jogadores && partida.jogadores[meuId()] && !saiuLocalmente;
    try { P.atualizar(gameRef, ativa && !jogo, AREA_QUADRA, 'volei'); } catch (err) { /* o portão é só proteção */ }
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
    if (DL.StreetballPortao && typeof DL.StreetballPortao.limpar === 'function' && gameRef) {
      try { DL.StreetballPortao.limpar(gameRef, 'volei'); } catch (err) { /* nada */ }
    }
    camIniciada = false;
    if (sessao && typeof sessao.fechar === 'function') sessao.fechar();
    sessao = null;
    if (root) root.hidden = true;
    gameRef = null;
  }

  DL.QuadraVolei = {
    SPOT_POS,
    QUADRA: QUADRA_PADRAO,
    AREA_QUADRA,
    enter,
    update,
    overlay,
    key: onKey,
    leave,
    emPartida: () => !!(partida && partida.fase !== 'fim'),
    emQuadra: () => emQuadra,
  };
})();
