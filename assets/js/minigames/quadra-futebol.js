/* Trivento Experience — Futebol Street / Society Online (Praça Jovem).
   Runtime, fila no chão ("Got Next" 6 spots), câmera broadcast,
   HUD de placar/relógio/Gol de Ouro/estamina, shot meter, mira direcional,
   goleiros IA, animações pixel art e ponte com DL.QuadraFutebolLogica e DL.Online.QuadraFutebol. */
(function () {
  'use strict';

  const DL = (window.DL = window.DL || {});
  const T = DL.T || 16;
  const R = DL.R || ((g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); });
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;

  // Origem do campo society no mundo da Praça Jovem (LCAMPO x0=3, y0=22+OC=28)
  const COURT_OX = 3.0 * T;
  const COURT_OY = 28.0 * T;
  const QUADRA_PADRAO = {
    w: 112,
    h: 208,
    gol: { x: 56, meia: 19, altura: 12, fundo: 10 },
    area: { meia: 34, prof: 26 },
  };

  // 6 blocos luminosos "Got Next" na calçada ao lado do campo (x=12.6, y=29..39)
  const SPOT_POS = {
    A1: { x: 12.6 * T, y: 29.0 * T, time: 'A', label: 'A1' },
    A2: { x: 12.6 * T, y: 30.5 * T, time: 'A', label: 'A2' },
    A3: { x: 12.6 * T, y: 32.0 * T, time: 'A', label: 'A3' },
    B1: { x: 12.6 * T, y: 36.0 * T, time: 'B', label: 'B1' },
    B2: { x: 12.6 * T, y: 37.5 * T, time: 'B', label: 'B2' },
    B3: { x: 12.6 * T, y: 39.0 * T, time: 'B', label: 'B3' },
  };
  const SPOT_KEYS = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3'];
  const ENTER_RADIUS = 10;
  const EXIT_RADIUS = 15;
  const INPUT_TIMEOUT_S = 0.4;
  const FIM_RESET_S = 6.0;
  const ABANDONO_RESET_S = 3.0;
  const ENTRADA_NEUTRA = Object.freeze({
    mx: 0, my: 0, correr: false, chute: false, passe: false, lancar: false, corte: false, elastico: false, conter: false,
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
  let cam = { x: 56, y: 104, zoom: 1.0 };
  let animClock = 0;
  let perfis = new Map();
  const sheetCache = new WeakMap();
  const poseCache = new WeakMap();
  const atoresOcultos = new Map();
  const atoresPartida = new Map();
  const interpJogadores = new Map();
  let interpBola = null;
  let lastDt = 1 / 60;
  let telaOnline = false;
  let entradaTela = null;
  let entradaTelaEm = -Infinity;
  let partidaAnterior = null;
  let snapshotEm = 0;
  let geracaoTela = 0;
  const BORDAS = ['passe', 'lancar', 'corte', 'elastico'];
  const hudCache = {
    queueHidden: null, queueText: '', queueCountHidden: null, queueCount: '',
    emQuadra: null, scoreA: '', scoreB: '', posse: '', mode: '', clock: '',
    ouroHidden: null, staminaPct: -1, staminaLow: null, resultHidden: null,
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
  let ouroEl = null;
  let queueBannerEl = null;
  let queueTextEl = null;
  let queueCountEl = null;
  let toastEl = null;
  let controlsEl = null;
  let staminaFillEl = null;
  let resultEl = null;
  let resultTitleEl = null;
  let resultScoreEl = null;

  const L = () => DL.QuadraFutebolLogica || null;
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
    if (p && p.skin && DL.Avatar && DL.Avatar.look) return DL.Avatar.look(p.skin, undefined, undefined, p.av || undefined); // av: visual personalizado validado na presence
    return (gameRef && gameRef.player && gameRef.player.look) || (DL.Avatar && DL.Avatar.look ? DL.Avatar.look('player') : null);
  }

  function lookGoleiro(time) {
    if (DL.Avatar && DL.Avatar.look) return DL.Avatar.look(time === 'A' ? 'gk_a' : 'gk_b');
    return (gameRef && gameRef.player && gameRef.player.look) || null;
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
    entradaTela = null;
    entradaTelaEm = -Infinity;
  }

  function fecharTelaOnline() {
    if (!telaOnline) return;
    telaOnline = false;
    geracaoTela++;
    limparInputs();
    if (DL.FutebolPraca && typeof DL.FutebolPraca.fecharOnline === 'function') DL.FutebolPraca.fecharOnline();
  }

  function sincronizarTelaOnline() {
    const tela = DL.FutebolPraca;
    if (!ativo || !emQuadra || !partida || saiuLocalmente) {
      fecharTelaOnline();
      return;
    }
    if (telaOnline || !tela || typeof tela.abrirOnline !== 'function') return;
    telaOnline = true;
    const geracao = ++geracaoTela;
    const fonte = {
      estado: () => ({ partida, prev: souHost() ? null : partidaAnterior,
        k: souHost() ? 1 : clamp((animClock - snapshotEm) / 0.05, 0, 1) }),
      enviar(e) {
        if (geracao !== geracaoTela || !telaOnline || !emQuadra || !partida || partida.fase === 'fim') return;
        const motor = L();
        const valida = motor && motor.validarEntrada(e);
        if (!valida) return;
        // Preserve one-frame button presses until the next network update.
        for (const k of BORDAS) valida[k] = valida[k] || !!(entradaTela && entradaTela[k]);
        entradaTela = valida;
        entradaTelaEm = animClock;
      },
      sair() { if (geracao === geracaoTela && telaOnline) sairDaPartidaLocal(); },
      nome: nomeDe,
      look: lookDe,
    };
    try {
      if (tela.abrirOnline({ meuId: meuId(), fonte }) === false) telaOnline = false;
    } catch (e) {
      telaOnline = false;
      console.warn('[futebol] tela online:', e);
    }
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
    if (sc && sc.drawables) sc.drawables = sc.drawables.filter((a) => !a.futebolActor);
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

    // Oculta os NPCs decorativos do campo society durante partida online
    const npcFut = DL.Praca && DL.Praca.estado && DL.Praca.estado.futebol;
    if (npcFut) {
      for (const lista of [npcFut.j, npcFut.gk]) {
        if (!Array.isArray(lista)) continue;
        for (const a of lista) {
          if (a && !atoresOcultos.has(a)) {
            atoresOcultos.set(a, !!a.hidden);
            a.hidden = true;
          }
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
        a.futebolActor = true;
        a.frame = () => frameDeAtor(a.look, a.dir, a.futebolAnim, animClock);
        atoresPartida.set(j.id, a);
      }
      Object.assign(a, {
        look,
        x: COURT_OX + j.x,
        y: COURT_OY + j.y,
        z: j.z,
        dir: j.dir,
        futebolAnim: j.anim,
        moving: j.anim === 'run' || j.anim === 'run_dribble_ball',
      });
      if (!sc.drawables.includes(a)) sc.drawables.push(a);
    }
  }

  /* ------------------------------------------------------------------ */
  /* DOM / HUD                                                           */
  /* ------------------------------------------------------------------ */
  function formatarRelogio(seg) {
    const s = Math.max(0, Math.ceil(seg || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r < 10 ? '0' : ''}${r}`;
  }

  function montarDOM() {
    if (root) return;
    root = document.createElement('div');
    root.className = 'qf-root';
    root.hidden = true;
    root.innerHTML = `
      <div class="qf-broadcast" data-qf-broadcast hidden>
        <canvas class="qf-canvas" width="640" height="360" data-qf-canvas></canvas>
      </div>
      <div class="qf-queue-banner" data-qf-queue hidden>
        <span data-qf-queue-text>Aguardando jogadores...</span>
        <span class="qf-queue-count" data-qf-queue-count hidden>5s</span>
        <button type="button" class="qf-leave-btn" data-qf-leave-queue>Sair da Fila</button>
      </div>
      <div class="qf-hud" data-qf-hud hidden>
        <div class="qf-team qf-team--a" data-qf-team-a><span>TIME A</span><b class="qf-score" data-qf-score-a>0</b></div>
        <div class="qf-meta">
          <span class="qf-mode" data-qf-mode>SOCIETY 1V1</span>
          <span class="qf-clock" data-qf-clock>3:00</span>
          <span class="qf-ouro-tag" data-qf-ouro hidden>GOL DE OURO</span>
        </div>
        <div class="qf-team qf-team--b" data-qf-team-b><b class="qf-score" data-qf-score-b>0</b><span>TIME B</span></div>
        <button type="button" class="qf-leave-btn" data-qf-leave-match>Sair</button>
      </div>
      <div class="qf-toast" data-qf-toast hidden></div>
      <div class="qf-controls" data-qf-controls hidden>
        <div class="qf-stamina-wrap">
          <span>STAMINA</span>
          <div class="qf-stamina-bar"><div class="qf-stamina-fill" data-qf-stamina></div></div>
        </div>
        <div class="qf-keys">
          <span><kbd>WASD</kbd>Mover</span>
          <span><kbd>Shift</kbd>Correr</span>
          <span><kbd>Espaço</kbd>Chute / Bote</span>
          <span><kbd>Shift+Espaço</kbd>Carrinho</span>
          <span><kbd>F</kbd>Passe</span>
          <span><kbd>R</kbd>Lançamento</span>
          <span><kbd>Q/E</kbd>Corte / Elástico</span>
          <span><kbd>Ctrl</kbd>Contenção</span>
        </div>
      </div>
      <div class="qf-result" data-qf-result hidden>
        <h3 data-qf-result-title>FIM DE JOGO</h3>
        <p data-qf-result-score>Time A 0 × 0 Time B</p>
        <button type="button" data-qf-result-close>Voltar à Praça</button>
      </div>
    `;
    document.body.appendChild(root);

    broadcastEl = root.querySelector('[data-qf-broadcast]');
    canvas = root.querySelector('[data-qf-canvas]');
    ctx = canvas.getContext('2d');
    if (ctx) ctx.imageSmoothingEnabled = false;
    hudEl = root.querySelector('[data-qf-hud]');
    scoreAEl = root.querySelector('[data-qf-score-a]');
    scoreBEl = root.querySelector('[data-qf-score-b]');
    teamAEl = root.querySelector('[data-qf-team-a]');
    teamBEl = root.querySelector('[data-qf-team-b]');
    modeEl = root.querySelector('[data-qf-mode]');
    clockEl = root.querySelector('[data-qf-clock]');
    ouroEl = root.querySelector('[data-qf-ouro]');
    queueBannerEl = root.querySelector('[data-qf-queue]');
    queueTextEl = root.querySelector('[data-qf-queue-text]');
    queueCountEl = root.querySelector('[data-qf-queue-count]');
    toastEl = root.querySelector('[data-qf-toast]');
    controlsEl = root.querySelector('[data-qf-controls]');
    staminaFillEl = root.querySelector('[data-qf-stamina]');
    resultEl = root.querySelector('[data-qf-result]');
    resultTitleEl = root.querySelector('[data-qf-result-title]');
    resultScoreEl = root.querySelector('[data-qf-result-score]');

    root.querySelector('[data-qf-leave-queue]').addEventListener('click', () => sairDoSpot());
    root.querySelector('[data-qf-leave-match]').addEventListener('click', () => sairDaPartidaLocal());
    root.querySelector('[data-qf-result-close]').addEventListener('click', () => sairDaPartidaLocal());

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
    toastEl.className = 'qf-toast' + (estilo ? ' ' + estilo : '');
    toastEl.hidden = false;
    toastTimer = 2.1;
  }

  function atualizarHUD() {
    sincronizarTelaOnline();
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
        ? `SOCIETY GOT NEXT · ${fila.modo}v${fila.modo} (${nA}×${nB}) — Começando!`
        : `Society Spot ${meuSpot} · Aguardando equilíbrio (${nA}×${nB})`;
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

    const showMatch = !!(emQuadra && partida && !telaOnline);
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

      const dono = partida.bola && partida.bola.dono;
      const posseTime = dono && partida.jogadores && partida.jogadores[dono] ? partida.jogadores[dono].time : '';
      if (hudCache.posse !== posseTime) {
        hudCache.posse = posseTime;
        teamAEl.classList.toggle('is-posse', posseTime === 'A');
        teamBEl.classList.toggle('is-posse', posseTime === 'B');
      }

      const modeTxt = `SOCIETY ${modoAtual}V${modoAtual}`;
      if (hudCache.mode !== modeTxt) { hudCache.mode = modeTxt; modeEl.textContent = modeTxt; }
      const clockTxt = partida.ouro ? 'SÚBITA' : formatarRelogio(partida.relogio);
      if (hudCache.clock !== clockTxt) { hudCache.clock = clockTxt; clockEl.textContent = clockTxt; }

      const ouroHidden = !partida.ouro;
      if (hudCache.ouroHidden !== ouroHidden) { hudCache.ouroHidden = ouroHidden; ouroEl.hidden = ouroHidden; }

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
        const rt = partida.vencedor ? `TIME ${partida.vencedor} VENCEU!` : 'FIM DE JOGO';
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

  function processarEventos(eventos) {
    if (!Array.isArray(eventos)) return;
    for (const ev of eventos) {
      if (!ev || !ev.tipo) continue;
      if (ev.tipo === 'chute' && ev.verde) {
        mostrarToast('CHUTE PERFEITO!', '');
        if (DL.sfx && DL.sfx.blip) DL.sfx.blip();
      } else if (ev.tipo === 'gol') {
        shakeT = 0.3;
        mostrarToast(`GOOOL DO TIME ${ev.time}!`, 'is-gold');
        if (DL.sfx && DL.sfx.blip) DL.sfx.blip();
      } else if (ev.tipo === 'defesa') {
        mostrarToast(`DEFESA DO GOLEIRO ${ev.time}!`, '');
      } else if (ev.tipo === 'trave') {
        shakeT = 0.14;
        mostrarToast(ev.golpe === 'travessao' ? 'NO TRAVESSÃO!' : 'NA TRAVE!', 'is-red');
      } else if (ev.tipo === 'desarme') {
        mostrarToast(ev.golpe === 'carrinho' ? 'CARRINHO CERTEIRO!' : 'DESARME!', 'is-gold');
      } else if (ev.tipo === 'ouro') {
        mostrarToast('GOL DE OURO! QUEM MARCAR VENCE!', 'is-gold');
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
      if (prev && seq <= prev.seq) return;
      // Commands can arrive faster than simulation ticks. Keep pending edges.
      if (prev) for (const k of BORDAS) saneada[k] = saneada[k] || prev.e[k];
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
      partidaAnterior = partida ? motor.aplicarInstantaneo(null, motor.instantaneo(partida), QUADRA_PADRAO) : null;
      snapshotEm = animClock;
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
    if (telaOnline) {
      const e = entradaTela && animClock - entradaTelaEm <= INPUT_TIMEOUT_S
        ? { ...entradaTela } : { ...ENTRADA_NEUTRA };
      if (entradaTela) for (const k of BORDAS) entradaTela[k] = false;
      return e;
    }
    let mx = 0;
    let my = 0;
    if (teclas.has('KeyA') || teclas.has('ArrowLeft')) mx -= 1;
    if (teclas.has('KeyD') || teclas.has('ArrowRight')) mx += 1;
    if (teclas.has('KeyW') || teclas.has('ArrowUp')) my -= 1;
    if (teclas.has('KeyS') || teclas.has('ArrowDown')) my += 1;
    const jogando = !partida || partida.fase === 'jogando';
    return {
      mx,
      my,
      correr: teclas.has('ShiftLeft') || teclas.has('ShiftRight'),
      chute: jogando && (teclas.has('Space') || mouseDownLeft),
      passe: jogando && teclas.has('KeyF'),
      lancar: jogando && teclas.has('KeyR'),
      corte: jogando && teclas.has('KeyQ'),
      elastico: jogando && teclas.has('KeyE'),
      conter: jogando && (teclas.has('ControlLeft') || teclas.has('ControlRight') || mouseDownRight),
    };
  }

  function onKey(ev) {
    if (!ativo) return false;
    if (document.body.classList.contains('chat-typing')) {
      limparInputs();
      return false;
    }
    // The match screen owns keyboard/mobile input while mounted.
    if (telaOnline) return false;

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
  /* Renderização Broadcast (Campo Society Reto + Goleiros IA)           */
  /* ------------------------------------------------------------------ */
  function frameDeAtor(look, dir, anim, t) {
    const sheet = sheetDe(look);
    const dirOk = dir || 'down';
    if (sheet && sheet[dirOk]) {
      const f = sheet[dirOk];
      if (anim === 'idle' || anim === 'gk_idle') return f.idle;
      if (anim === 'run' || anim === 'run_dribble_ball') return f.walk[Math.floor(t * 8) % 4];
    }
    if (!look || !DL.charFrame) return null;
    let pose = 'pass';
    if (anim === 'skill_move_spin') pose = Math.floor(t * 12) % 2 === 0 ? 'A' : 'B';
    else if (anim === 'pass_kick' || anim === 'power_shot' || anim === 'standing_tackle' || anim === 'gk_hold') pose = 'reach';
    else if (anim === 'defense_stance') pose = 'warmupA';
    else if (anim === 'slide_tackle' || anim === 'caido' || anim === 'gk_dive') pose = 'sitR';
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
    const isSlide = j.anim === 'slide_tackle';
    const isCaido = j.anim === 'caido';
    const isMeu = j.id === meuId();
    const wobble = isCaido ? Math.sin(animClock * 24) * 2.5 : 0;

    // Sombra no gramado
    g.fillStyle = 'rgba(0,0,0,0.34)';
    g.beginPath();
    g.ellipse(sx, sy + 2, (isSlide ? 10 : 7) * scale, 3 * scale, 0, 0, Math.PI * 2);
    g.fill();

    // Anel de time no chão
    g.strokeStyle = j.time === 'A' ? '#60a5fa' : '#fb923c';
    g.lineWidth = isMeu ? 2.5 : 1.5;
    g.beginPath();
    g.ellipse(sx, sy + 2, 9 * scale, 4 * scale, 0, 0, Math.PI * 2);
    g.stroke();

    // Barra de estamina sutil abaixo dos pés do jogador controlado
    if (isMeu) {
      const bw = 18 * scale;
      const pct = clamp(j.estamina || 0, 0, 1);
      R(g, Math.round(sx - bw / 2), Math.round(sy + 7 * scale), Math.round(bw), 3, 'rgba(0,0,0,0.6)');
      R(g, Math.round(sx - bw / 2), Math.round(sy + 7 * scale), Math.round(bw * pct), 3, pct < 0.25 ? '#ef4444' : '#4ade80');
    }

    // Seta direcional sutil de mira quando carregando chute/passe
    if (j.medidor != null && j.medidor >= 0) {
      const mx = j.mira ? j.mira.x - j.x : (j.dir === 'left' ? -1 : j.dir === 'right' ? 1 : 0);
      const my = j.mira ? j.mira.y - j.y : (j.dir === 'up' ? -1 : 1);
      const len = Math.hypot(mx, my) || 1;
      const ax = sx + (mx / len) * 18 * scale;
      const ay = sy + (my / len) * 18 * scale;
      g.strokeStyle = '#facc15';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(sx, sy);
      g.lineTo(ax, ay);
      g.stroke();
    }

    // Aura de contenção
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

    // Efeitos visuais das ações de futebol
    if (j.anim === 'skill_move_spin') {
      g.strokeStyle = 'rgba(250, 204, 21, 0.8)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(sx, sy - 8 * scale, 10 * scale, animClock * 12, animClock * 12 + Math.PI * 1.3);
      g.stroke();
    } else if (j.anim === 'power_shot') {
      g.strokeStyle = 'rgba(248, 113, 113, 0.85)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(sx, sy - 6 * scale, 12 * scale, 0, Math.PI);
      g.stroke();
    } else if (isSlide) {
      g.fillStyle = 'rgba(187, 247, 208, 0.45)';
      g.fillRect(Math.round(sx - 9 * scale), Math.round(sy - 1), Math.round(18 * scale), 3);
    } else if (isCaido) {
      g.fillStyle = '#facc15';
      g.fillText('★', Math.round(sx - 4 + Math.sin(animClock * 12) * 6), Math.round(sy - 22 * scale));
    }

    // Nome acima do jogador
    g.font = 'bold 9px monospace';
    g.textAlign = 'center';
    g.fillStyle = 'rgba(0,0,0,0.65)';
    const nome = nomeDe(j.id);
    g.fillText(nome, Math.round(sx) + 1, Math.round(sy - 23 * scale - zLift) + 1);
    g.fillStyle = isMeu ? '#fef08a' : '#f8fafc';
    g.fillText(nome, Math.round(sx), Math.round(sy - 23 * scale - zLift));

    // Shot Meter estilo Broadcast
    if (j.medidor != null && j.medidor >= 0) {
      const motor = L();
      const medMax = (motor && motor.C && motor.C.medidorMax) || 1.15;
      const verde = (motor && motor.VERDE) || [0.72, 0.88];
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

  function desenharGoleiroBroadcast(g, gk, time, sx, sy, scale) {
    if (!gk) return;
    const look = lookGoleiro(time);
    const dir = time === 'A' ? 'down' : 'up';
    const frame = frameDeAtor(look, dir, gk.anim || 'gk_idle', animClock);
    const zLift = (gk.z || 0) * scale;

    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath();
    g.ellipse(sx, sy + 2, 7 * scale, 3 * scale, 0, 0, Math.PI * 2);
    g.fill();

    g.strokeStyle = '#facc15';
    g.lineWidth = 1.5;
    g.beginPath();
    g.ellipse(sx, sy + 2, 8 * scale, 3.5 * scale, 0, 0, Math.PI * 2);
    g.stroke();

    if (frame) {
      const w = frame.width * scale;
      const h = frame.height * scale;
      g.drawImage(frame, Math.round(sx - w / 2), Math.round(sy - h + 4 * scale - zLift), w, h);
    } else {
      R(g, Math.round(sx - 5 * scale), Math.round(sy - 17 * scale - zLift), 10 * scale, 17 * scale, time === 'A' ? '#1d4ed8' : '#c2410c');
    }
  }

  function desenharBola(g, b, x, y, z, scale) {
    const r = Math.max(2.8, 3.1 * scale);
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.beginPath();
    g.ellipse(x, y + 2, r * 1.1, r * 0.5, 0, 0, Math.PI * 2);
    g.fill();
    const by = y - z * scale;
    g.fillStyle = '#f8fafc';
    g.beginPath();
    g.arc(x, by, r, 0, Math.PI * 2);
    g.fill();
    // Detalhe giratório da bola de futebol
    const spin = b && (b.modo === 'dominada' || Math.hypot(b.vx || 0, b.vy || 0) > 5) ? Math.sin(animClock * 16) * r * 0.45 : 0;
    g.fillStyle = '#15151b';
    g.fillRect(Math.round(x + spin - 1), Math.round(by - 1), 2, 2);
    g.strokeStyle = '#1e293b';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(x, by, r, 0, Math.PI * 2);
    g.stroke();
  }

  function desenharTrave(g, toX, toY, q, lado, scale) {
    const gx0 = toX(q.gol.x - q.gol.meia);
    const gx1 = toX(q.gol.x + q.gol.meia);
    const gw = gx1 - gx0;
    const prof = (q.gol.fundo || 10) * scale;
    const alt = (q.gol.altura || 12) * scale;
    const gy = toY(lado === 'N' ? 0 : q.h);
    const outY = lado === 'N' ? gy - prof : gy + prof;

    // Rede do gol
    g.fillStyle = 'rgba(248, 250, 252, 0.14)';
    g.fillRect(gx0, Math.min(gy, outY), gw, prof);
    g.strokeStyle = 'rgba(226, 232, 240, 0.35)';
    g.lineWidth = 1;
    g.strokeRect(gx0, Math.min(gy, outY), gw, prof);

    // Traves e travessão
    g.strokeStyle = '#f8fafc';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(gx0, gy);
    g.lineTo(gx0, gy - alt);
    g.lineTo(gx1, gy - alt);
    g.lineTo(gx1, gy);
    g.stroke();
  }

  function posInterpoladaJogador(j, k) {
    if (souHost()) return j;
    let cur = interpJogadores.get(j.id);
    if (!cur || Math.hypot(j.x - cur.x, j.y - cur.y) > 22) {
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
    if (!interpBola || Math.hypot(b.x - interpBola.x, b.y - interpBola.y) > 26) {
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
    const alvoY = bola ? lerp(104, bola.y, 0.35) : 104;
    cam.x = lerp(cam.x, 56, kCam);
    cam.y = lerp(cam.y, clamp(alvoY, 82, 126), kCam);
    cam.zoom = lerp(cam.zoom, 1.0, kCam);

    const shakeX = shakeT > 0 ? (Math.random() - 0.5) * 8 : 0;
    const shakeY = shakeT > 0 ? (Math.random() - 0.5) * 8 : 0;

    R(ctx, 0, 0, cw, ch, '#0a1812');

    const baseScale = Math.min((cw - 120) / (q.w + 24), (ch - 56) / (q.h + 26)) * cam.zoom;
    const ox = cw / 2 - cam.x * baseScale + shakeX;
    const oy = ch / 2 - cam.y * baseScale + 4 + shakeY;
    const toX = (x) => ox + x * baseScale;
    const toY = (y) => oy + y * baseScale;

    // Alambrado externo e gramado sintético listrado
    R(ctx, toX(-6), toY(-12), (q.w + 12) * baseScale, (q.h + 24) * baseScale, '#143321');
    const faixas = 8;
    const fh = q.h / faixas;
    for (let i = 0; i < faixas; i++) {
      R(ctx, toX(0), toY(i * fh), q.w * baseScale, fh * baseScale + 1, i % 2 === 0 ? '#1e6b38' : '#23783f');
    }

    // Linhas brancas do campo
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.88)';
    ctx.lineWidth = 2;
    ctx.strokeRect(toX(0), toY(0), q.w * baseScale, q.h * baseScale);

    // Linha de meio-campo e círculo central
    ctx.beginPath();
    ctx.moveTo(toX(0), toY(q.h / 2));
    ctx.lineTo(toX(q.w), toY(q.h / 2));
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(toX(q.w / 2), toY(q.h / 2), 18 * baseScale, 0, Math.PI * 2);
    ctx.stroke();

    // Grandes áreas (Norte e Sul)
    const ax0 = toX(q.gol.x - q.area.meia);
    const aw = q.area.meia * 2 * baseScale;
    const ap = q.area.prof * baseScale;
    ctx.strokeRect(ax0, toY(0), aw, ap);
    ctx.strokeRect(ax0, toY(q.h - q.area.prof), aw, ap);

    const actorScale = baseScale / 2.2;

    // Trave Norte
    desenharTrave(ctx, toX, toY, q, 'N', baseScale);

    // Jogadores e Goleiros ordenados por profundidade Y
    const desenhaveis = [];
    if (partida.goleiros) {
      if (partida.goleiros.A) desenhaveis.push({ tipo: 'gk', time: 'A', obj: partida.goleiros.A, y: partida.goleiros.A.y });
      if (partida.goleiros.B) desenhaveis.push({ tipo: 'gk', time: 'B', obj: partida.goleiros.B, y: partida.goleiros.B.y });
    }
    for (const j of Object.values(partida.jogadores || {})) {
      const ji = posInterpoladaJogador(j, kInterp);
      desenhaveis.push({ tipo: 'j', obj: ji, y: ji.y });
    }
    desenhaveis.sort((a, b) => a.y - b.y);

    for (const item of desenhaveis) {
      if (item.tipo === 'gk') {
        desenharGoleiroBroadcast(ctx, item.obj, item.time, toX(item.obj.x), toY(item.obj.y), actorScale);
      } else {
        desenharAtorBroadcast(ctx, item.obj, toX(item.obj.x), toY(item.obj.y), actorScale);
      }
    }

    if (bola) {
      desenharBola(ctx, bola, toX(bola.x), toY(bola.y), bola.z || 0, actorScale);
    }

    // Trave Sul
    desenharTrave(ctx, toX, toY, q, 'S', baseScale);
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
      const bz = partida.bola.z || 0;
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(Math.round(ix - 2), Math.round(iy - 1), 4, 2);
      g.fillStyle = '#f8fafc';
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
    partidaAnterior = null;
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

    if (DL.Online && DL.Online.QuadraFutebol && typeof DL.Online.QuadraFutebol.criar === 'function') {
      sessao = DL.Online.QuadraFutebol.criar({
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
            partida = motor.criarPartida({
              times: ev.times,
              duracao: 180,
              alvo: 5,
              seed: Math.floor(animClock * 1000) || 1,
              quadra: QUADRA_PADRAO,
            });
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
            for (const rec of entradasRemotas.values()) for (const k of BORDAS) rec.e[k] = false;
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
    if (emQuadra && !telaOnline) renderBroadcast();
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
    fecharTelaOnline();
    partidaAnterior = null;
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

  DL.QuadraFutebol = {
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
