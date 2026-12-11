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

  // Origem da meia quadra do motor (128 x 96) no mundo da Praça Jovem: centrada no eixo das quadras (CX = 6.5)
  const COURT_OX = 2.5 * T;
  const COURT_OY = 4.0 * T;
  // Bots: completam o lado menor da fila quando alguém espera sozinho (só o host os controla)
  const BOT_IDS = ['cpu1', 'cpu2', 'cpu3', 'cpu4', 'cpu5'];
  const BOT_SKINS = ['rafael', 'julia', 'theo', 'aurora', 'caio'];
  const BOT_ESPERA_S = 4;
  // a quadra do motor = meia quadra norte da praça (linhas 128 x 172.8: meio em y 150.4; aro N em y 70.4)
  const QUADRA_PRACA = { w: 128, h: 86.4, aro: { x: 64, y: 6.4 }, raio2: 46, garrafao: { w: 36, h: 38 } };
  // o interior do alambrado: durante a partida, quem não joga não entra (DL.StreetballPortao)
  const AREA_QUADRA = { x0: 2 * T, y0: 3 * T, x1: 11.15 * T, y1: 15.6 * T };
  const ehBot = (id) => typeof id === 'string' && /^cpu[1-5]$/.test(id);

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
  let cena3d = null;           // DL.SB3D (renderer 2.5D)
  let camIniciada = false;
  let cenarioErro = false;
  let animClock = 0;
  let perfis = new Map();      // id -> { apelido, skin }
  const sheetCache = new WeakMap();
  const poseCache = new WeakMap();
  const atoresOcultos = new Map();
  const atoresPartida = new Map();
  const interpJogadores = new Map();
  let interpBola = null;
  let lastDt = 1 / 60;
  let botEspera = 0;
  let fimCliente = 0;
  const botMem = new Map();    // id do bot -> memória da IA (DL.StreetballIA)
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
    canvas.style.imageRendering = 'pixelated';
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
    const IA = DL.StreetballIA;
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
    if (!souHost() || !motor || !cmd || typeof cmd.tipo !== 'string' || ehBot(remetenteId)) return;
    if (cmd.tipo === 'spot') {
      if (partida) return;
      if (!fila) fila = motor.novaFila();
      if (cmd.acao === 'entrar' && SPOT_POS[cmd.spot]) {
        // um humano sempre tira o bot do spot (o bot é recolocado pelo ajuste, se ainda faltar alguém)
        if (ehBot(fila.spots[cmd.spot]) && !Object.values(fila.spots).includes(remetenteId)) fila.spots[cmd.spot] = null;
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
  /* Render 2.5D / HD-2D (DL.SB3D): quadra em perspectiva ao ar livre    */
  /* ------------------------------------------------------------------ */
  // a quadra da praça (praca.js: BASQ = alambrado, LBASQ = linhas); a meia quadra N é a do jogo
  const W_BASQ = { x0: 2 * T, y0: 3 * T, x1: 11 * T, y1: 15.6 * T };
  const W_LIN = { x0: 2.5 * T, y0: 4 * T, x1: 10.5 * T, y1: 14.8 * T };
  const W_CX = 6.5 * T;
  const SPRITE_ESC = 0.66;     // sprite pixel art em unidades do mundo (aro a 30, jogador ~20)
  const BOLA_R = 2.2;
  const COR = {
    // amostradas da print da praça à noite (piso, garrafão e chão do alambrado como aparecem na tela)
    fora: '#33496b', piso: '#8d5846', garrafao: '#9b6248', linha: '#d4d9e2', amarelo: 'rgba(240,200,70,0.6)',
    azul: { topo: '#5a7eaa', lado: '#2e4a6e', frente: '#3d5f8a' }, branco: { topo: '#ffffff', lado: '#c9ced6', frente: '#e9edf2' },
    rede: 'rgba(230,234,240,0.45)',
  };
  // câmera de transmissão (como a referência): atrás do meio da quadra, alta e inclinada, olhando a cesta norte
  const CAM_BROADCAST = { dist: 172, pitch: 0.72, yaw: 0, fov: 0.95 };
  const CAM_ALVO = [W_CX, 108, 6];

  // a quadra é a MESMA da praça (praca.js: LBASQ/BASQ): quem joga e quem assiste vê o mesmo desenho
  function geoQuadra() {
    const motor = L();
    const aro = (motor && motor.ARO) || { z: 30, r: 3.4, tabY: -3, tabW: 11, tabZ0: 26, tabZ1: 42 };
    const q = QUADRA_PRACA;
    return { q, aro, x0: W_LIN.x0, y0: W_LIN.y0, x1: W_LIN.x1, y1: W_LIN.y1, ym: (W_LIN.y0 + W_LIN.y1) / 2, ax: W_CX };
  }

  function camInicialPraca() {
    // começa parecida com a praça isométrica (alta, inclinada a 45°) em cima do jogador: o corte é contínuo
    const pl = gameRef && gameRef.player;
    const x = pl ? pl.x : SPOT_POS.A3.x, y = pl ? pl.y : SPOT_POS.A3.y;
    return { alvo: [x, y, 0], dist: 260, pitch: 1.08, yaw: -Math.PI / 4, fov: 0.8 };
  }

  function semicirculo(cx, cy, r, a0, a1, z) {
    const pts = [];
    for (let i = 0; i <= 16; i++) { const a = a0 + (a1 - a0) * (i / 16); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, z]); }
    return pts;
  }

  function desenharQuadra3D(c) {
    const { x0, y0, x1, y1, ym, ax } = geoQuadra();
    const gw = 18, gh = 38, L1 = COR.linha, lw = 1.5;
    // chão azul-escuro do alambrado e piso terracota, como na praça
    c.chao([[W_BASQ.x0, W_BASQ.y0, 0], [W_BASQ.x1, W_BASQ.y0, 0], [W_BASQ.x1, W_BASQ.y1, 0], [W_BASQ.x0, W_BASQ.y1, 0]], COR.fora);
    c.chao([[x0, y0, 0.05], [x1, y0, 0.05], [x1, y1, 0.05], [x0, y1, 0.05]], COR.piso);
    const seg = (a, b) => c.linha([a[0], a[1], 0.2], [b[0], b[1], 0.2], L1, lw, { chao: true });
    seg([x0, y0], [x1, y0]); seg([x0, y1], [x1, y1]); seg([x0, y0], [x0, y1]); seg([x1, y0], [x1, y1]);
    seg([x0, ym], [x1, ym]);
    c.arcoChao(ax, ym, 18, 0, Math.PI * 2, L1, lw);
    for (const s of [1, -1]) { // s = 1: fim norte (a cesta do jogo); -1: fim sul
      const by = s > 0 ? y0 : y1, ky = by + s * gh, ay = by + s * 6.4;
      c.chao([[ax - gw, by, 0.1], [ax + gw, by, 0.1], [ax + gw, ky, 0.1], [ax - gw, ky, 0.1]], COR.garrafao);
      seg([ax - gw, by], [ax - gw, ky]); seg([ax + gw, by], [ax + gw, ky]); seg([ax - gw, ky], [ax + gw, ky]);
      c.arcoChao(ax, ky, gw, s > 0 ? 0 : Math.PI, s > 0 ? Math.PI : Math.PI * 2, L1, lw);
      // linha de 2 pontos (retas do canto + arco em volta do aro) e o arco amarelo da praça
      seg([ax - 46, by], [ax - 46, ay]); seg([ax + 46, by], [ax + 46, ay]);
      c.arcoChao(ax, ay, 46, s > 0 ? 0 : Math.PI, s > 0 ? Math.PI : Math.PI * 2, L1, lw);
      c.arcoChao(ax, by, 26, s > 0 ? 0 : Math.PI, s > 0 ? Math.PI : Math.PI * 2, COR.amarelo, lw);
    }
    // a luz do refletor no meio da quadra
    c.luz(ax, y0 + 50, 100, 'rgba(215,228,255,1)', 0.05);
  }

  // a cesta da praça: trave de futsal branca com rede atrás da linha, poste azul, tabela branca com o
  // quadrado laranja e o aro laranja (a tabela fica onde o motor bate a bola: aro.y + tabY)
  function desenharCesta3D(c, fim) {
    const { aro, ax, y0, y1 } = geoQuadra();
    const out = fim === 'N' ? -1 : 1, yb = fim === 'N' ? y0 : y1, Y = (u) => yb + out * u;
    const ay = Y(-6.4), tabY = ay - out * aro.tabY; // N: aro.y + tabY (o motor); S: espelhado
    const caixa = (u0, u1, v0, v1, z0, z1, cor) => c.caixa(ax + v0, Math.min(Y(u0), Y(u1)), z0, ax + v1, Math.max(Y(u0), Y(u1)), z1, cor);
    const ur = 0.5 * T, uPoste = 0.75 * T;
    // trave de futsal (branca) e a rede dela
    for (let i = 0; i <= 8; i++) c.linha([ax - 16 + i * 4, Y(ur), 0], [ax - 16 + i * 4, Y(ur), 13], COR.rede, 1);
    for (let z = 3; z <= 12; z += 3) c.linha([ax - 16, Y(ur), z], [ax + 16, Y(ur), z], COR.rede, 1);
    for (const v of [-16, 16]) c.linha([ax + v, Y(ur), 13], [ax + v, Y(0), 14], COR.rede, 1);
    // trave de futsal com postes redondos e travessão
    for (const v of [-16, 16]) c.cilindro(ax + v, Y(0), 0, 15, 1, { cor: '#eef1f5', contorno: '#2b3442', lw: 1 });
    caixa(-0.8, 0.8, -16, 16, 13.4, 15, Object.assign({ contorno: '#2b3442', lw: 1 }, COR.branco));
    // poste e braço azuis
    c.cilindro(ax, Y(uPoste), 0, 40, 1.8, { cor: COR.azul.frente, contorno: '#1b2a40', lw: 1 });
    c.caixa(ax - 1, Math.min(Y(uPoste), tabY), 36, ax + 1, Math.max(Y(uPoste), tabY), 38, Object.assign({ contorno: '#1b2a40', lw: 1 }, COR.azul));
    // tabela branca com o quadrado laranja
    // tabela de cantos arredondados (com a borda de trás um pouco maior, dá a espessura)
    // Ordem de pintura: a tabela é alta e, com a câmera inclinada, o centro dela fica "mais perto"
    // que o aro e tampava aro/quadrado/redinha. Quando a tabela está atrás do aro (vista normal),
    // ela e o quadrado são ordenados pela profundidade na ALTURA DO ARO (+ folga), sempre atrás dele.
    const fy = tabY - out * 0.7;
    const pB = c.projetar(ax, tabY, aro.z), pR = c.projetar(ax, ay, aro.z);
    const atras = !!(pB && pR && pB.d > pR.d);
    const ajuste = (y, z, folga, padrao) => {
      if (!atras) return padrao;
      const pc = c.projetar(ax, y, z);
      return pc ? pB.d - pc.d + folga : padrao;
    };
    c.placa(ax - 8.4, ax + 8.4, tabY + out * 0.6, 26.6, 40.4, { cor: '#c9ced6', contorno: '#2b3442', lw: 1, bias: ajuste(tabY + out * 0.6, 33.5, 0.9, 0.1) }, 2.4);
    c.placa(ax - 8, ax + 8, tabY - out * 0.6, 27, 40, { cor: '#ffffff', contorno: '#2b3442', lw: 1, bias: ajuste(tabY - out * 0.6, 33.5, 0.8, 0) }, 2.2);
    c.poligono([[ax - 3, fy, 34], [ax + 3, fy, 34], [ax + 3, fy, 29], [ax - 3, fy, 29]], { cor: '#e35d2a', bias: ajuste(fy, 31.5, 0.7, -0.2) });
    c.poligono([[ax - 2, fy - out * 0.05, 33], [ax + 2, fy - out * 0.05, 33], [ax + 2, fy - out * 0.05, 30], [ax - 2, fy - out * 0.05, 30]], { cor: '#f4f6f9', bias: ajuste(fy, 31.5, 0.6, -0.25) });
    // aro e redinha
    const pts = [], net = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      pts.push([ax + Math.cos(a) * 3.2, ay + Math.sin(a) * 3.2, aro.z]);
      net.push([ax + Math.cos(a) * 2, ay + Math.sin(a) * 2, aro.z - 6]);
    }
    for (let i = 0; i < 12; i += 2) c.linha(pts[i], net[i], 'rgba(240,240,240,0.7)', 1);
    c.poligono(pts, { contorno: '#7a2a10', lw: 3.5, bias: -0.29 });
    c.poligono(pts, { contorno: '#ff6a2a', lw: 2, bias: -0.3 });
  }

  function desenharAtor3D(c, j) {
    const look = lookDe(j.id);
    const frame = frameDeAtor(look, j.dir, j.anim, animClock);
    const wx = COURT_OX + j.x, wy = COURT_OY + j.y, wz = j.z || 0;
    const eu = j.id === meuId();
    const wob = j.anim === 'desequilibrado' ? Math.sin(animClock * 26) * 1.5 : 0;
    const p = c.billboard(frame, wx, wy, wz, {
      escala: SPRITE_ESC, dx: wob, raioSombra: 6, cor: j.time === 'A' ? '#3b82f6' : '#f97316',
      anel: j.time === 'A' ? '#60a5fa' : '#fb923c', raioAnel: 8, larguraAnel: eu ? 4 : 3, contorno: '#14141c',
    });
    if (!p) return;
    const nome = nomeDe(j.id), anim = j.anim, medidor = j.medidor;
    c.sobre((g) => {
      const topo = p.topo;
      if (anim === 'defense_stance') {
        g.strokeStyle = 'rgba(56,189,248,0.75)'; g.lineWidth = 1.5;
        g.beginPath(); g.arc(p.sx, topo + p.h * 0.55, p.w * 0.75, 0, Math.PI * 2); g.stroke();
      } else if (anim === 'dribble_spin') {
        g.strokeStyle = 'rgba(250,204,21,0.7)'; g.lineWidth = 1.5;
        g.beginPath(); g.arc(p.sx, topo + p.h * 0.5, p.w * 0.7, animClock * 10, animClock * 10 + Math.PI * 1.3); g.stroke();
      } else if (anim === 'desequilibrado') {
        g.fillStyle = '#facc15'; g.font = 'bold 8px monospace'; g.textAlign = 'center';
        g.fillText('★', Math.round(p.sx + Math.sin(animClock * 12) * 5), Math.round(topo - 9));
      }
      g.font = 'bold 7px monospace'; g.textAlign = 'center';
      g.fillStyle = 'rgba(0,0,0,0.65)'; g.fillText(nome, Math.round(p.sx) + 1, Math.round(topo - 2) + 1);
      g.fillStyle = eu ? '#fef08a' : '#f8fafc'; g.fillText(nome, Math.round(p.sx), Math.round(topo - 2));
      // Shot meter 2K ao lado de quem arremessa (L.VERDE e L.C.medidorMax do motor)
      if (medidor != null && medidor >= 0) {
        const motor = L();
        const medMax = (motor && motor.C && motor.C.medidorMax) || 1.15;
        const verde = (motor && motor.VERDE) || [0.78, 0.9];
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
    let bz = b.z || 0;
    const wx = COURT_OX + b.x, wy = COURT_OY + b.y;
    const sr = BOLA_R * (1 - clamp(bz / 90, 0, 0.6));
    c.discoChao(wx, wy, sr * 1.2, sr * 0.7, { cor: 'rgba(0,0,0,0.42)' });
    c.custom(wx, wy, bz + BOLA_R, (g, p) => {
      // bola cartoon: contorno grosso, gomos e um brilho
      const r = Math.max(2, BOLA_R * p.k);
      g.fillStyle = '#f97316'; g.beginPath(); g.arc(p.sx, p.sy, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#3b1206'; g.lineWidth = Math.max(0.8, r * 0.18);
      g.beginPath(); g.moveTo(p.sx - r, p.sy); g.lineTo(p.sx + r, p.sy); g.stroke();
      g.beginPath(); g.ellipse(p.sx, p.sy, r * 0.45, r, 0, 0, Math.PI * 2); g.stroke();
      g.lineWidth = Math.max(1, r * 0.32);
      g.beginPath(); g.arc(p.sx, p.sy, r, 0, Math.PI * 2); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.arc(p.sx - r * 0.38, p.sy - r * 0.4, r * 0.22, 0, Math.PI * 2); g.fill();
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

    // câmera dinâmica: segue a bola (sem sair da meia quadra) e se afasta o bastante para caberem todos
    const bx = bola ? COURT_OX + bola.x : W_CX, by = bola ? COURT_OY + bola.y : CAM_ALVO[1];
    let minX = bx, maxX = bx, minY = by, maxY = by;
    for (const j of jogs) {
      const wx = COURT_OX + j.x, wy = COURT_OY + j.y;
      minX = Math.min(minX, wx); maxX = Math.max(maxX, wx); minY = Math.min(minY, wy); maxY = Math.max(maxY, wy);
    }
    const cx = (minX + maxX) / 2 * 0.5 + bx * 0.5, cy = (minY + maxY) / 2 * 0.5 + by * 0.5;
    const alvo = [lerp(W_CX, cx, 0.5), clamp(lerp(CAM_ALVO[1], cy, 0.55), COURT_OY + 24, COURT_OY + 70), CAM_ALVO[2]];
    const arremesso = bola && bola.modo === 'arremesso';
    const distAlvo = clamp(Math.max(CAM_BROADCAST.dist, (maxX - minX) * 1.2 + 70, (maxY - minY) * 1.5 + 80), 150, 250) * (arremesso ? 0.93 : 1);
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
      try { cen.desenhar(c, animClock, gameRef); } catch (err) { if (!cenarioErro) { cenarioErro = true; console.warn('[streetball] cenário 3D', err); } }
    }
    desenharQuadra3D(c);
    desenharCesta3D(c, 'S');
    desenharCesta3D(c, 'N');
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
                if (pid !== 'local' && !ehBot(pid) && !ativos.has(pid)) {
                  finalizarPorAbandonoHost(pid);
                  break;
                }
              }
            }
            if (fila && motor) {
              let mudou = false;
              for (const k of SPOT_KEYS) {
                const occ = fila.spots[k];
                if (occ && occ !== 'local' && !ehBot(occ) && !ativos.has(occ)) {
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
        let mudouFila = ajustarBotsFila(dt);
        const evs = motor.passoFila(fila, dt) || [];
        accumSendFila += dt;
        for (const ev of evs) {
          if (ev.tipo === 'contagem' || ev.tipo === 'cancelada') mudouFila = true;
          if (ev.tipo === 'iniciar') {
            modoAtual = ev.modo || 1;
            saiuLocalmente = false;
            fimTimer = -1;
            motivoFim = 'fim';
            partida = motor.criarPartida({ times: ev.times, alvo: 11, seed: Math.floor(animClock * 1000) || 1, quadra: QUADRA_PRACA });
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

  // durante a partida, quem está de fora não entra no alambrado (e quem estava dentro vai para a calçada)
  function atualizarPortao() {
    const P = DL.StreetballPortao;
    if (!P || typeof P.atualizar !== 'function' || !gameRef) return;
    const ativa = !!(partida && partida.fase !== 'fim');
    const jogo = ativa && partida.jogadores && partida.jogadores[meuId()] && !saiuLocalmente;
    try { P.atualizar(gameRef, ativa && !jogo, AREA_QUADRA); } catch (err) { /* o portão é só proteção */ }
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
      try { DL.StreetballPortao.limpar(gameRef); } catch (err) { /* nada */ }
    }
    if (sessao && typeof sessao.fechar === 'function') sessao.fechar();
    sessao = null;
    if (root) root.hidden = true;
    gameRef = null;
  }

  DL.Streetball = {
    SPOT_POS,
    QUADRA: QUADRA_PRACA,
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
