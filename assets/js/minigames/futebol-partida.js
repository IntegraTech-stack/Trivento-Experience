/* Trivento Experience — FUTEBOL DA PRAÇA JOVEM: tela da partida ONLINE (sem bots).
   Quem simula é o host da fila online (assets/js/minigames/quadra-futebol.js, motor puro
   DL.QuadraFutebolLogica). Este arquivo só:
     · lê o estado da partida pela `fonte` (estado do host ou snapshots interpolados),
     · desenha o campo levemente 3D (câmera de DL.FutebolCampo3D, futebol-campo3d.js) com os jogadores,
     · captura teclado/controles mobile do jogador local e manda a entrada pela fonte.
   Nada de IA de jogadores de linha: todo jogador em campo é uma pessoa. Os goleiros são
   automáticos no próprio motor.

   CONTRATO (nota "futebol-online-divisao"):
     DL.FutebolPartida.open({ container, meuId, online: fonte, playerProfile?, onExit })
       fonte = { estado() -> { partida, prev, k }, enviar(entrada), sair(), nome(id), look(id) }
     close() · destroy() · getState() · on(evt, fn) / off(evt, fn): 'score', 'goal', 'tick', 'end', 'state', 'exit'
     input.move(x, y) · input.action(name, pressed): pass|sprint|tackle|shoot|skill1|skill2
     Teclado: WASD/setas, J passe, K chute, Shift corrida, L desarme, Q/E habilidades, Esc sai. */
(function () {
  'use strict';

  const raiz = typeof window !== 'undefined' ? window : globalThis;
  const DL = (raiz.DL = raiz.DL || {});
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const r1 = (v) => Math.round(v * 10) / 10;
  const r2 = (v) => Math.round(v * 100) / 100;
  const TIMES = {
    A: { nome: 'AZUL', cor: '#3b82f6', corClara: '#93c5fd', corEscura: '#172554' },
    B: { nome: 'VERMELHO', cor: '#ef4444', corClara: '#fca5a5', corEscura: '#450a0a' },
  };
  const QUADRA_PADRAO = { w: 112, h: 208, gol: { x: 56, meia: 19, altura: 12, fundo: 10 }, area: { meia: 34, prof: 26 } };

  const documento = () => raiz.document || (typeof document !== 'undefined' ? document : null);

  function regras() {
    if (DL.QuadraFutebolLogica && typeof DL.QuadraFutebolLogica.passo === 'function') return DL.QuadraFutebolLogica;
    if (typeof require === 'function') {
      try { return require('./quadra-futebol-logica.js'); } catch (_) { /* sem o motor puro */ }
    }
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* Configuração local (cooldowns dos botões; o motor do host decide)   */
  /* ------------------------------------------------------------------ */
  const CONFIG = Object.freeze({
    passCooldown: 0.38,
    sprintCooldown: 1.35,
    skills: {
      skill1: { nome: 'Corte seco', cooldown: 3.0 },
      skill2: { nome: 'Elástico', cooldown: 6.0 },
    },
  });

  function entradaNeutra() {
    return { mx: 0, my: 0, correr: false, chute: false, passe: false, lancar: false, corte: false, elastico: false, conter: false };
  }
  function normalizarAcao(a) {
    a = a && typeof a === 'object' ? a : {};
    const n = (v) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0);
    return {
      mx: n(a.mx), my: n(a.my), correr: a.correr === true, chuteHeld: a.chuteHeld === true,
      passe: a.passe === true, desarme: a.desarme === true, desarmeHeld: a.desarmeHeld === true,
      skill1: a.skill1 === true, skill2: a.skill2 === true, conter: a.conter === true,
    };
  }

  function idLocal(S) {
    return S && typeof S.meuId === 'string' ? S.meuId : null;
  }
  function jogadorLocal(S) {
    const e = S && S.e, id = idLocal(S);
    return e && id && e.jogadores ? e.jogadores[id] || null : null;
  }

  function criarSessao(op) {
    op = op || {};
    const fonte = op.online;
    if (!fonte || typeof fonte.estado !== 'function' || typeof fonte.enviar !== 'function') {
      throw new Error('FutebolPartida.open: a partida é online; informe { online: fonte } com estado() e enviar().');
    }
    return {
      fonte,
      meuId: typeof op.meuId === 'string' ? op.meuId : null,
      e: null, prev: null, k: 1,
      cfg: { passCooldown: CONFIG.passCooldown, sprintCooldown: CONFIG.sprintCooldown, skills: CONFIG.skills },
      rodando: true, pausado: false, encerrada: false,
      acoesCd: { pass: 0, skill1: 0, skill2: 0 },
      sprintTravado: 0,
      autoSoltar: false, chuteTravado: false,
      placarVisto: null,
      eventoFim: null,
      perfil: op.playerProfile || null,
    };
  }

  /* Converte os controles locais (alto nível) na entrada do motor (ENTRADA do quadra-futebol).
     Os cooldowns dos botões ficam aqui para o HUD; o motor do host continua sendo a autoridade. */
  function entradaDoHumano(S, acao, dt) {
    const out = entradaNeutra();
    if (!S) return out;
    const L = regras();
    const estMin = L && L.C ? L.C.estMin : 0.12;
    const medidorMax = L && L.C ? L.C.medidorMax : 1.15;
    dt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    S.acoesCd.pass = Math.max(0, S.acoesCd.pass - dt);
    S.acoesCd.skill1 = Math.max(0, S.acoesCd.skill1 - dt);
    S.acoesCd.skill2 = Math.max(0, S.acoesCd.skill2 - dt);
    S.sprintTravado = Math.max(0, S.sprintTravado - dt);

    const eu = jogadorLocal(S);
    const e = S.e;
    if (!eu || !e || e.fase === 'fim') return out;
    const inp = normalizarAcao(acao);
    const comBola = e.bola && e.bola.modo === 'dominada' && e.bola.dono === idLocal(S);

    out.mx = inp.mx; out.my = inp.my;
    out.correr = inp.correr && S.sprintTravado <= 0 && eu.estamina > estMin;
    if (!comBola) {
      out.conter = inp.conter;
      if (inp.desarme) out.chute = true; // bote; com corrida o motor converte em carrinho
    }
    if (comBola && inp.passe && S.acoesCd.pass <= 0) {
      out.passe = true;
      S.acoesCd.pass = S.cfg.passCooldown;
    }
    if (comBola && inp.chuteHeld) {
      if (!S.chuteTravado) out.chute = true;
      if (S.autoSoltar) { out.chute = false; S.autoSoltar = false; S.chuteTravado = true; }
      else if (eu.medidor !== null && eu.medidor !== undefined && eu.medidor >= medidorMax - 0.02) S.autoSoltar = true;
    } else if (!inp.chuteHeld) {
      S.chuteTravado = false;
      S.autoSoltar = false;
    }
    if (inp.skill1 && S.acoesCd.skill1 <= 0 && comBola) {
      out.corte = true;
      S.acoesCd.skill1 = S.cfg.skills.skill1.cooldown;
    }
    if (inp.skill2 && S.acoesCd.skill2 <= 0) {
      out.elastico = true; // com a bola: elástico; sem a bola: bote longo (regra do motor)
      S.acoesCd.skill2 = S.cfg.skills.skill2.cooldown;
    }
    // estamina no chão: trava a corrida para o jogador recuperar o fôlego
    if (out.correr && eu.estamina <= estMin + 0.005) S.sprintTravado = Math.max(S.sprintTravado, S.cfg.sprintCooldown);
    return out;
  }

  /* Posições exibidas: interpola entre o snapshot anterior e o atual (clientes); o host manda k=1. */
  function interpolar(prev, atual, k) {
    const vis = { jogadores: {}, gkA: null, gkB: null, bola: null };
    if (!atual) return vis;
    k = clamp(Number.isFinite(k) ? k : 1, 0, 1);
    const mix = (a, b) => {
      if (!b) return null;
      if (!a || k >= 1) return { x: b.x, y: b.y, z: b.z || 0 };
      if (Math.hypot((b.x || 0) - (a.x || 0), (b.y || 0) - (a.y || 0)) > 40) return { x: b.x, y: b.y, z: b.z || 0 }; // teleporte (reinício)
      return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z || 0, b.z || 0, k) };
    };
    const pj = prev && prev.jogadores ? prev.jogadores : {};
    for (const id of atual.ordem || []) vis.jogadores[id] = mix(pj[id], atual.jogadores[id]);
    const pg = prev && prev.goleiros ? prev.goleiros : {};
    vis.gkA = mix(pg.A, atual.goleiros && atual.goleiros.A);
    vis.gkB = mix(pg.B, atual.goleiros && atual.goleiros.B);
    vis.bola = mix(prev && prev.bola, atual.bola);
    return vis;
  }

  function estadoPublico(S) {
    const base = {
      running: false, paused: true,
      score: { blue: 0, red: 0 }, timeLeft: 0, duration: 0,
      possession: null, stamina: 0,
      cooldowns: { pass: 0, sprint: 0, tackle: 0, skill1: 0, skill2: 0 },
      online: true, spectator: true,
    };
    if (!S || !S.e) return base;
    const L = regras();
    const e = S.e, eu = jogadorLocal(S);
    let possession = null;
    if (e.bola && e.bola.modo === 'dominada' && e.bola.dono && e.jogadores[e.bola.dono]) {
      possession = e.jogadores[e.bola.dono].time === 'A' ? 'blue' : 'red';
    } else if (e.bola && e.bola.modo === 'goleiro') {
      if (e.goleiros.A && e.goleiros.A.segura) possession = 'blue';
      else if (e.goleiros.B && e.goleiros.B.segura) possession = 'red';
    }
    const cds = S.acoesCd;
    const cdBote = L && L.C ? L.C.cdBote : 0.9;
    const medidorMax = L && L.C ? L.C.medidorMax : 1.15;
    const cooldowns = {
      pass: clamp(cds.pass / Math.max(0.01, S.cfg.passCooldown), 0, 1),
      sprint: clamp(S.sprintTravado / Math.max(0.01, S.cfg.sprintCooldown), 0, 1),
      tackle: eu ? clamp((eu.cdBote || 0) / Math.max(0.01, cdBote), 0, 1) : 0,
      skill1: clamp(cds.skill1 / Math.max(0.01, S.cfg.skills.skill1.cooldown), 0, 1),
      skill2: clamp(cds.skill2 / Math.max(0.01, S.cfg.skills.skill2.cooldown), 0, 1),
    };
    const segundos = Math.max(0, Number(e.relogio) || 0);
    const mm = Math.floor(segundos / 60);
    const ss = Math.floor(segundos % 60);
    const placar = e.placar || { A: 0, B: 0 };
    return {
      running: !!S.rodando && !S.encerrada && e.fase !== 'fim',
      paused: !!S.pausado || !!S.encerrada || e.fase === 'fim',
      score: { blue: placar.A || 0, red: placar.B || 0 },
      timeLeft: r1(segundos),
      duration: Number(e.duracao) || 0,
      possession,
      stamina: eu ? r2(clamp(eu.estamina, 0, 1)) : 0,
      cooldowns,
      phase: e.fase,
      timeText: mm + ':' + String(ss).padStart(2, '0'),
      possessionTeam: possession,
      skillNames: { skill1: S.cfg.skills.skill1.nome, skill2: S.cfg.skills.skill2.nome },
      shotPower: eu && eu.medidor !== null && eu.medidor !== undefined ? clamp(eu.medidor / medidorMax, 0, 1) : 0,
      playerName: (S.perfil && (S.perfil.nome || S.perfil.name)) || 'Você',
      myTeam: eu ? (eu.time === 'A' ? 'blue' : 'red') : null,
      online: true,
      spectator: !eu,
      winner: e.fase === 'fim' ? (e.vencedor === 'A' ? 'blue' : e.vencedor === 'B' ? 'red' : 'draw') : null,
    };
  }

  /* ------------------------------------------------------------------ */
  /* Runtime: canvas, teclado, ações mobile, eventos e desenho           */
  /* ------------------------------------------------------------------ */
  let sessao = null;
  let opcoesSessao = null;
  let containerAtual = null;
  let raizEl = null;
  let canvasEl = null;
  let ctx = null;
  let tamanho = null;     // { cw, ch } em px do canvas
  let cam = null;         // projeção do frame atual
  let vis = null;         // posições interpoladas do frame atual
  let animClock = 0;
  let ultimoFrame = 0;
  let raf = 0;
  let ativo = false;
  let tecladoLigado = false;
  let observador = null;
  let saiu = false;
  let acumuloEstado = 0;
  let ultimoTick = null;
  let bannerGol = null;
  const ouvintes = new Map();
  const teclas = new Set();
  const acoesMoveis = { sprint: false, shoot: false, tackle: false, pass: false, skill1: false, skill2: false };
  const bordas = { pass: false, tackle: false, skill1: false, skill2: false };
  const moverMovel = { x: 0, y: 0 };
  let estiloContainerAnterior = null;
  const sheets = new WeakMap();
  const poses = new WeakMap();
  const looks = new Map();
  let lookGKA = null;
  let lookGKB = null;

  function emitir(nome, dado) {
    const set = ouvintes.get(nome);
    if (!set) return;
    for (const fn of [...set]) {
      try { fn(dado); } catch (_) { /* um ouvinte quebrado não derruba a partida */ }
    }
  }
  function on(nome, fn) {
    if (typeof nome !== 'string' || typeof fn !== 'function') return () => {};
    if (!ouvintes.has(nome)) ouvintes.set(nome, new Set());
    ouvintes.get(nome).add(fn);
    return () => off(nome, fn);
  }
  function off(nome, fn) {
    const set = ouvintes.get(nome);
    if (!set) return;
    if (typeof fn === 'function') set.delete(fn);
    else ouvintes.delete(nome);
  }

  /* --------------------------- teclado ------------------------------ */
  const TECLAS_MOVER = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  };
  function alvoEditavel(alvo) {
    if (!alvo || !alvo.tagName) return false;
    const tag = String(alvo.tagName).toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || alvo.isContentEditable === true;
  }
  function teclaBaixo(ev) {
    if (!ativo || !sessao || alvoEditavel(ev.target)) return;
    const code = ev.code;
    if (code === 'Escape') {
      if (ev.preventDefault) ev.preventDefault();
      sair();
      return;
    }
    if (TECLAS_MOVER[code]) {
      teclas.add(code);
      if (ev.preventDefault) ev.preventDefault();
      return;
    }
    if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK') { teclas.add(code); return; }
    if (code === 'KeyL') { teclas.add(code); if (!ev.repeat) bordas.tackle = true; return; }
    if (code === 'KeyJ') { if (!ev.repeat) bordas.pass = true; return; }
    if (code === 'KeyQ') { if (!ev.repeat) bordas.skill1 = true; return; }
    if (code === 'KeyE') { if (!ev.repeat) bordas.skill2 = true; }
  }
  function teclaCima(ev) {
    teclas.delete(ev.code);
  }
  function limparTeclado() {
    teclas.clear();
    for (const k of Object.keys(acoesMoveis)) acoesMoveis[k] = false;
    for (const k of Object.keys(bordas)) bordas[k] = false;
    moverMovel.x = 0; moverMovel.y = 0;
  }
  function teclado() {
    if (tecladoLigado) return;
    if (!raiz.addEventListener) return;
    raiz.addEventListener('keydown', teclaBaixo);
    raiz.addEventListener('keyup', teclaCima);
    raiz.addEventListener('blur', limparTeclado);
    tecladoLigado = true;
  }
  function soltarTeclado() {
    if (!tecladoLigado) return;
    if (raiz.removeEventListener) {
      raiz.removeEventListener('keydown', teclaBaixo);
      raiz.removeEventListener('keyup', teclaCima);
      raiz.removeEventListener('blur', limparTeclado);
    }
    tecladoLigado = false;
    limparTeclado();
  }

  /* --------------------------- input mobile ------------------------- */
  const input = {
    move(x, y) {
      x = Number.isFinite(x) ? clamp(x, -1, 1) : 0;
      y = Number.isFinite(y) ? clamp(y, -1, 1) : 0;
      const n = Math.hypot(x, y);
      if (n > 1) { x /= n; y /= n; }
      moverMovel.x = x; moverMovel.y = y;
    },
    action(nome, pressed) {
      if (!sessao || typeof nome !== 'string') return;
      if (nome === 'sprint' || nome === 'shoot') { acoesMoveis[nome] = pressed === true; return; }
      if (!(nome in bordas)) return;
      if (pressed === true) {
        if (!acoesMoveis[nome]) bordas[nome] = true;
        acoesMoveis[nome] = true;
      } else {
        acoesMoveis[nome] = false;
      }
    },
  };

  /* Vetor da tela (x direita, y baixo) -> mundo do motor. Na câmera do campo deitado,
     a direita da tela é +y (rumo ao gol do Sul) e o baixo da tela é +x. */
  function telaParaMundo(x, y) {
    return { x: y, y: x };
  }
  function vetorTela() {
    let x = 0, y = 0;
    if (Math.hypot(moverMovel.x, moverMovel.y) > 0.06) {
      x = moverMovel.x; y = moverMovel.y;
    } else {
      if (teclas.has('KeyA') || teclas.has('ArrowLeft')) x -= 1;
      if (teclas.has('KeyD') || teclas.has('ArrowRight')) x += 1;
      if (teclas.has('KeyW') || teclas.has('ArrowUp')) y -= 1;
      if (teclas.has('KeyS') || teclas.has('ArrowDown')) y += 1;
      const n = Math.hypot(x, y);
      if (n > 1) { x /= n; y /= n; }
    }
    return telaParaMundo(x, y);
  }
  function acaoLocalAgora() {
    const v = vetorTela();
    const b = { pass: bordas.pass, tackle: bordas.tackle, skill1: bordas.skill1, skill2: bordas.skill2 };
    for (const k of Object.keys(bordas)) bordas[k] = false;
    const tackleHeld = acoesMoveis.tackle || teclas.has('KeyL');
    return {
      mx: v.x, my: v.y,
      correr: acoesMoveis.sprint || teclas.has('ShiftLeft') || teclas.has('ShiftRight'),
      chuteHeld: acoesMoveis.shoot || teclas.has('KeyK'),
      passe: b.pass, desarme: b.tackle, desarmeHeld: tackleHeld,
      skill1: b.skill1, skill2: b.skill2, conter: tackleHeld,
    };
  }

  /* --------------------------- ciclo -------------------------------- */
  function lerFonte() {
    if (!sessao) return;
    let pacote = null;
    try { pacote = sessao.fonte.estado(); } catch (_) { pacote = null; }
    if (!pacote || !pacote.partida) return;
    sessao.e = pacote.partida;
    sessao.prev = pacote.prev || null;
    sessao.k = Number.isFinite(pacote.k) ? pacote.k : 1;
  }
  function detectarEventos() {
    const S = sessao, e = S && S.e;
    if (!e) return;
    const placar = e.placar || { A: 0, B: 0 };
    if (S.placarVisto) {
      for (const [time, cor] of [['A', 'blue'], ['B', 'red']]) {
        if ((placar[time] || 0) > (S.placarVisto[time] || 0)) {
          const estado = estadoPublico(S);
          bannerGol = { time: cor, at: 2.1 };
          emitir('score', { team: cor, score: estado.score[cor] });
          emitir('goal', { team: cor, score: estado.score[cor], scoreboard: estado.score });
          emitir('state', estado);
          som('gol');
        }
      }
    }
    S.placarVisto = { A: placar.A || 0, B: placar.B || 0 };
    if (e.fase === 'fim' && !S.eventoFim) finalizar();
  }
  function finalizar() {
    const S = sessao;
    if (!S || S.eventoFim) return;
    const estado = estadoPublico(S);
    S.encerrada = true;
    S.rodando = false;
    S.eventoFim = { winner: estado.winner || 'draw', score: estado.score, timeLeft: 0 };
    emitir('tick', { timeLeft: 0 });
    emitir('end', S.eventoFim);
    emitir('state', estadoPublico(S));
  }
  function som(tipo) {
    const s = DL.sfx;
    if (!s) return;
    try {
      if (tipo === 'gol' && typeof s.chord === 'function') s.chord(3);
      else if (typeof s.blip === 'function') s.blip();
    } catch (_) { /* áudio pode estar bloqueado */ }
  }

  function quadro(dt) {
    if (!sessao) return;
    lerFonte();
    detectarEventos();
    if (!sessao) return; // um ouvinte de 'end' pode ter fechado a tela
    if (sessao.e && sessao.e.fase !== 'fim' && jogadorLocal(sessao)) {
      const entrada = entradaDoHumano(sessao, acaoLocalAgora(), dt);
      try { sessao.fonte.enviar(entrada); } catch (_) { /* a rede decide; a tela segue */ }
    } else {
      for (const k of Object.keys(bordas)) bordas[k] = false;
    }
    animClock += dt;
    if (bannerGol) { bannerGol.at -= dt; if (bannerGol.at <= 0) bannerGol = null; }
    if (sessao.e) {
      const seg = Math.ceil(Math.max(0, Number(sessao.e.relogio) || 0));
      if (ultimoTick === null || seg !== ultimoTick) {
        ultimoTick = seg;
        emitir('tick', { timeLeft: r1(Math.max(0, Number(sessao.e.relogio) || 0)) });
      }
    }
    acumuloEstado += dt;
    if (acumuloEstado >= 0.1) {
      acumuloEstado = 0;
      emitir('state', estadoPublico(sessao));
    }
    desenhar();
  }
  function loop(agora) {
    raf = 0;
    if (!ativo || !sessao) return;
    const t = Number.isFinite(agora) ? agora : (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
    if (!ultimoFrame) ultimoFrame = t;
    const dt = clamp((t - ultimoFrame) / 1000, 0, 0.05);
    ultimoFrame = t;
    quadro(dt);
    if (ativo && sessao) raf = requestAnimationFrameSeguro(loop);
  }
  function requestAnimationFrameSeguro(fn) {
    if (typeof raiz.requestAnimationFrame === 'function') return raiz.requestAnimationFrame(fn);
    return setTimeout(() => fn(Date.now()), 16);
  }
  function cancelarFrame(id) {
    if (!id) return;
    if (typeof raiz.cancelAnimationFrame === 'function') raiz.cancelAnimationFrame(id);
    else clearTimeout(id);
  }
  function pararLoop() {
    ativo = false;
    if (raf) cancelarFrame(raf);
    raf = 0;
  }
  function iniciarLoop() {
    if (!sessao || ativo) return;
    ativo = true;
    ultimoFrame = 0;
    acumuloEstado = 0;
    ultimoTick = null;
    teclado();
    raf = requestAnimationFrameSeguro(loop);
  }

  /* --------------------------- canvas / câmera ---------------------- */
  function configurarCanvas() {
    if (!containerAtual) return;
    const doc = documento();
    if (!doc || !doc.createElement) return;
    raizEl = doc.createElement('div');
    raizEl.className = 'futebol-partida-root';
    raizEl.style.position = 'absolute';
    raizEl.style.inset = '0';
    raizEl.style.overflow = 'hidden';
    raizEl.style.pointerEvents = 'none';
    raizEl.style.zIndex = '2';
    canvasEl = doc.createElement('canvas');
    canvasEl.className = 'futebol-partida-canvas';
    canvasEl.style.width = '100%';
    canvasEl.style.height = '100%';
    canvasEl.style.display = 'block';
    canvasEl.style.pointerEvents = 'none';
    canvasEl.style.imageRendering = 'pixelated';
    ctx = canvasEl.getContext ? canvasEl.getContext('2d') : null;
    raizEl.appendChild(canvasEl);
    if (containerAtual.style) {
      const pos = posicaoCalculada(containerAtual);
      if (pos === 'static' || !pos) {
        estiloContainerAnterior = containerAtual.style.position || '';
        containerAtual.style.position = 'relative';
      }
    }
    containerAtual.appendChild(raizEl);
    redimensionar();
    observarTamanho();
  }
  function posicaoCalculada(el) {
    try { if (raiz.getComputedStyle) return raiz.getComputedStyle(el).position; } catch (_) { /* sem estilo calculado */ }
    return el && el.style ? el.style.position : '';
  }
  function observarTamanho() {
    const RO = raiz.ResizeObserver;
    if (typeof RO === 'function' && containerAtual) {
      try {
        observador = new RO(() => redimensionar());
        observador.observe(containerAtual);
        return;
      } catch (_) { observador = null; }
    }
    if (raiz.addEventListener) raiz.addEventListener('resize', redimensionar);
  }
  function pararObservador() {
    if (observador && typeof observador.disconnect === 'function') {
      try { observador.disconnect(); } catch (_) { /* ok */ }
    }
    observador = null;
    if (raiz.removeEventListener) raiz.removeEventListener('resize', redimensionar);
  }
  function redimensionar() {
    if (!canvasEl || !containerAtual) return;
    let w = Number(containerAtual.clientWidth) || 0;
    let h = Number(containerAtual.clientHeight) || 0;
    if ((!w || !h) && typeof containerAtual.getBoundingClientRect === 'function') {
      const r = containerAtual.getBoundingClientRect();
      w = w || r.width; h = h || r.height;
    }
    w = Math.max(240, Math.floor(w || 800));
    h = Math.max(180, Math.floor(h || 600));
    const dpr = clamp(Number(raiz.devicePixelRatio) || 1, 1, 2.5);
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (canvasEl.width !== pw) canvasEl.width = pw;
    if (canvasEl.height !== ph) canvasEl.height = ph;
    if (canvasEl.style) {
      canvasEl.style.width = w + 'px';
      canvasEl.style.height = h + 'px';
    }
    tamanho = { cw: pw, ch: ph };
  }

  /* Câmera plana de reserva (sem futebol-campo3d.js): mesma orientação, sem perspectiva. */
  function cameraPlana(cw, ch, fx, fy, q) {
    const escala = cw / 96;
    const cy = clamp(fy, Math.min(q.h / 2, cw / 2 / escala - 12), Math.max(q.h / 2, q.h + 12 - cw / 2 / escala));
    const cx = clamp(fx, Math.min(q.w / 2, ch / 2 / escala - 10), Math.max(q.w / 2, q.w + 10 - ch / 2 / escala));
    return {
      cw, ch, escala, quadra: q,
      toS(x, y, z) { return { x: cw / 2 + (y - cy) * escala, y: ch / 2 + (x - cx) * escala - (z || 0) * escala * 0.55, s: escala }; },
    };
  }
  function campo3D() {
    const C = DL.FutebolCampo3D;
    return C && typeof C.camera === 'function' ? C : null;
  }
  function montarCamera() {
    const e = sessao.e, q = e.quadra || QUADRA_PADRAO;
    // segue o jogador local; espectador (ou sem posição) segue a bola
    const eu = vis.jogadores[idLocal(sessao)];
    const foco = eu || vis.bola || { x: q.w / 2, y: q.h / 2 };
    const C = campo3D();
    if (C) {
      try { return C.camera(tamanho.cw, tamanho.ch, foco.x, foco.y, q); } catch (_) { /* cai para a plana */ }
    }
    return cameraPlana(tamanho.cw, tamanho.ch, foco.x, foco.y, q);
  }

  /* --------------------------- visual dos atores -------------------- */
  function lookBase(x) {
    if (x && typeof x === 'object' && x.look && typeof x.look === 'object') return x.look;
    if (x && typeof x === 'object' && (x.skin || x.body)) return x;
    const id = typeof x === 'string' ? x : x && (x.avatar || x.skin);
    if (id && DL.Avatar && typeof DL.Avatar.look === 'function') {
      const l = DL.Avatar.look(id);
      if (l) return l;
    }
    return (DL.LOOKS && DL.LOOKS.player) || { body: 'm', skin: '#c98e66', hair: '#1a1210', hairStyle: 'short', shirt: '#2f3a4d', pants: '#1b1f27', shoes: '#2b2f38' };
  }
  function comUniforme(base, time, gk) {
    const b = Object.assign({}, base || {});
    if (gk === 'A') {
      Object.assign(b, { shirt: '#facc15', listras: '#fef9c3', pants: '#713f12', shorts: '#a16207', shoes: '#fefce8', badge: null, lanyard: null, vest: null, cap: null, headset: false });
    } else if (gk === 'B') {
      Object.assign(b, { shirt: '#22c55e', listras: '#dcfce7', pants: '#14532d', shorts: '#166534', shoes: '#f0fdf4', badge: null, lanyard: null, vest: null, cap: null, headset: false });
    } else {
      const t = TIMES[time] || TIMES.A;
      Object.assign(b, { shirt: t.cor, listras: t.corClara, pants: t.corEscura, shorts: t.corEscura, shoes: '#f8fafc', badge: null, lanyard: null, vest: null, cap: null, headset: false });
    }
    return b;
  }
  const PALETAS = [
    { body: 'm', skin: '#d19a70', hair: '#34241c', hairStyle: 'short' },
    { body: 'f', skin: '#f2c8a0', hair: '#351c2a', hairStyle: 'ponytail' },
    { body: 'm', skin: '#9d6242', hair: '#1d1612', hairStyle: 'buzz' },
    { body: 'f', skin: '#b87951', hair: '#211711', hairStyle: 'bun' },
    { body: 'm', skin: '#e0ac7e', hair: '#121014', hairStyle: 'curly' },
    { body: 'f', skin: '#a86b42', hair: '#7a4e2a', hairStyle: 'long' },
  ];
  function paletaDe(id) {
    let h = 7;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
    return PALETAS[h % PALETAS.length];
  }
  function lookDe(id, time) {
    const chave = id + ':' + time;
    if (looks.has(chave)) return looks.get(chave);
    let base = null;
    if (id === idLocal(sessao) && opcoesSessao && opcoesSessao.playerProfile) base = lookBase(opcoesSessao.playerProfile);
    if (!base && sessao && typeof sessao.fonte.look === 'function') {
      try { const l = sessao.fonte.look(id); if (l && typeof l === 'object') base = lookBase(l); } catch (_) { base = null; }
    }
    if (!base) base = paletaDe(id);
    const l = comUniforme(base, time);
    looks.set(chave, l);
    return l;
  }
  function nomeDe(id) {
    if (id === idLocal(sessao)) return 'VOCÊ';
    if (sessao && typeof sessao.fonte.nome === 'function') {
      try {
        const n = sessao.fonte.nome(id);
        if (typeof n === 'string' && n.trim()) return n.trim().slice(0, 14);
      } catch (_) { /* sem nome */ }
    }
    return 'Jogador';
  }
  function sheetDe(look) {
    if (!look || !DL.makeSheet) return null;
    let s = sheets.get(look);
    if (!s) { s = DL.makeSheet(look); sheets.set(look, s); }
    return s;
  }
  function framePose(look, dir, pose) {
    if (!look || !DL.charFrame) return null;
    let cache = poses.get(look);
    if (!cache) { cache = new Map(); poses.set(look, cache); }
    const chave = dir + ':' + pose;
    if (!cache.has(chave)) cache.set(chave, DL.charFrame(look, dir, pose, false));
    return cache.get(chave);
  }
  /* O motor guarda a direção no eixo do mundo; com o campo deitado, o "para baixo" do mundo (+y,
     rumo ao Sul) aparece para a direita da tela. */
  const DIR_TELA = { down: 'right', up: 'left', right: 'down', left: 'up' };
  function frameDeAtor(look, j, t, x) {
    const sheet = sheetDe(look);
    const dir = DIR_TELA[j.dir] || 'down';
    const anim = j.anim || 'idle';
    if (sheet && sheet[dir]) {
      if (anim === 'idle' || anim === 'gk_idle' || anim === 'defense_stance') {
        if (anim === 'idle' && (Math.floor(t * 1.7 + x) % 11 === 0)) return sheet[dir].blink || sheet[dir].idle;
        return sheet[dir].idle;
      }
      if (anim === 'run' || anim === 'run_dribble_ball') return sheet[dir].walk[Math.floor(t * 9 + x * 0.02) % 4];
    }
    let pose = null;
    if (anim === 'pass_kick' || anim === 'power_shot' || anim === 'standing_tackle' || anim === 'gk_hold') pose = 'reach';
    else if (anim === 'skill_move_spin') pose = Math.floor(t * 12) % 2 ? 'danceA' : 'danceB';
    else if (anim === 'slide_tackle' || anim === 'caido' || anim === 'gk_dive') pose = 'sitR';
    if (pose) return framePose(look, dir, pose);
    return sheet && sheet[dir] ? sheet[dir].idle : null;
  }

  function anel(g, p, rx, ry, cor, lw) {
    g.strokeStyle = cor;
    g.lineWidth = lw;
    g.beginPath();
    g.ellipse(p.x, p.y + 1, rx, ry, 0, 0, Math.PI * 2);
    g.stroke();
  }

  function desenharSprite(g, look, j, pos, corpo, ss, wobble) {
    const f = frameDeAtor(look, j, animClock, pos.x + pos.y);
    if (!f) return false;
    const w = Math.round(f.width * ss), h = Math.round(f.height * ss);
    const x = Math.round(corpo.x - w / 2 + wobble), y = Math.round(corpo.y - h + 4 * ss);
    // contorno cartoon: o mesmo frame escurecido, deslocado 1px em volta
    if (typeof g.filter === 'string') {
      const antes = g.filter;
      g.filter = 'brightness(0)';
      g.globalAlpha = 0.55;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) g.drawImage(f, x + dx, y + dy, w, h);
      g.globalAlpha = 1;
      g.filter = antes;
    }
    g.drawImage(f, x, y, w, h);
    return true;
  }

  function desenharAtor(g, item) {
    const j = item.j, pos = item.pos, gk = item.quem === 'gkA' || item.quem === 'gkB';
    const time = gk ? (item.quem === 'gkA' ? 'A' : 'B') : j.time;
    const look = gk ? (item.quem === 'gkA' ? lookGKA : lookGKB) : lookDe(j.id, time);
    const chao = cam.toS(pos.x, pos.y, 0);
    const corpo = cam.toS(pos.x, pos.y, pos.z || 0);
    const ss = chao.s / 2.2;
    const eu = !gk && j.id === idLocal(sessao);
    const t = TIMES[time] || TIMES.A;
    const slide = j.anim === 'slide_tackle', caido = j.anim === 'caido';
    const wobble = caido ? Math.sin(animClock * 24) * 2.2 * ss : 0;
    const e = sessao.e;
    const donoBola = !gk && e.bola && e.bola.modo === 'dominada' && e.bola.dono === j.id;

    // sombra + anéis no chão
    g.fillStyle = 'rgba(0,0,0,0.34)';
    g.beginPath();
    g.ellipse(chao.x, chao.y + 1, (slide ? 9 : 6.4) * ss, 2.6 * ss, 0, 0, Math.PI * 2);
    g.fill();
    anel(g, chao, 6.6 * ss, 2.8 * ss, t.cor, Math.max(1, (eu ? 2 : 1.3) * ss * 0.7));
    if (donoBola) {
      const pulso = 0.65 + 0.35 * Math.sin(animClock * 6);
      anel(g, chao, 8.8 * ss, 3.8 * ss, time === 'A' ? 'rgba(147,197,253,' + pulso.toFixed(2) + ')' : 'rgba(252,165,165,' + pulso.toFixed(2) + ')', Math.max(1.5, ss * 0.9));
    }
    if (eu) {
      const pulso = 0.75 + 0.25 * Math.sin(animClock * 4.5);
      anel(g, chao, 10 * ss, 4.3 * ss, 'rgba(250,204,21,' + pulso.toFixed(2) + ')', Math.max(1.5, ss));
    }

    if (!desenharSprite(g, look, j, pos, corpo, ss, wobble)) {
      // sem sprites: corpo e cabeça em blocos
      const alt = 18 * ss, lar = 8 * ss;
      g.fillStyle = t.cor;
      g.fillRect(Math.round(corpo.x - lar / 2 + wobble), Math.round(corpo.y - alt), Math.round(lar), Math.round(alt * 0.65));
      g.fillStyle = '#d19a70';
      g.fillRect(Math.round(corpo.x - 4 * ss + wobble), Math.round(corpo.y - alt - 4 * ss), Math.round(8 * ss), Math.round(8 * ss));
    }

    // etiqueta: "VOCÊ" em amarelo (como na referência) ou o nome do jogador
    const rotulo = gk ? 'GK' : nomeDe(j.id);
    const topo = corpo.y - 27 * ss;
    g.font = 'bold ' + Math.max(9, Math.round(3.4 * ss)) + 'px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (eu) {
      const w = (g.measureText ? g.measureText(rotulo).width : 26) + 8;
      const h = Math.max(11, Math.round(4.4 * ss));
      g.fillStyle = '#facc15';
      g.strokeStyle = '#1f1300';
      g.lineWidth = 2;
      g.fillRect(Math.round(corpo.x - w / 2), Math.round(topo - h / 2), Math.round(w), h);
      g.strokeRect(Math.round(corpo.x - w / 2), Math.round(topo - h / 2), Math.round(w), h);
      g.fillStyle = '#1f1300';
      g.fillText(rotulo, Math.round(corpo.x), Math.round(topo));
    } else {
      g.fillStyle = 'rgba(0,0,0,0.75)';
      g.fillText(rotulo, Math.round(corpo.x) + 1, Math.round(topo) + 1);
      g.fillStyle = gk ? '#fef9c3' : t.corClara;
      g.fillText(rotulo, Math.round(corpo.x), Math.round(topo));
    }

    // estamina do jogador local (barra sob os pés)
    if (eu) {
      const bw = 17 * ss, bx = chao.x - bw / 2, by = chao.y + 5 * ss, bh = Math.max(2, Math.round(1.2 * ss));
      g.fillStyle = 'rgba(0,0,0,0.62)';
      g.fillRect(Math.round(bx), Math.round(by), Math.round(bw), bh);
      const pct = clamp(j.estamina || 0, 0, 1);
      g.fillStyle = pct < 0.25 ? '#ef4444' : pct < 0.5 ? '#facc15' : '#4ade80';
      g.fillRect(Math.round(bx), Math.round(by), Math.round(bw * pct), bh);
    }

    // efeitos de ação
    if (j.anim === 'skill_move_spin') {
      g.strokeStyle = 'rgba(250,204,21,0.85)';
      g.lineWidth = Math.max(1.5, ss * 0.9);
      g.beginPath();
      g.arc(corpo.x, corpo.y - 8 * ss, 9 * ss, animClock * 12, animClock * 12 + Math.PI * 1.35);
      g.stroke();
    } else if (j.anim === 'power_shot') {
      g.strokeStyle = 'rgba(248,113,113,0.9)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(corpo.x, corpo.y - 6 * ss, 11 * ss, 0, Math.PI);
      g.stroke();
    } else if (caido) {
      g.fillStyle = '#facc15';
      g.font = 'bold ' + Math.max(8, Math.round(5 * ss)) + 'px monospace';
      g.fillText('★', corpo.x - 6 * ss + Math.sin(animClock * 12) * 4, corpo.y - 20 * ss);
      g.fillText('★', corpo.x + 6 * ss + Math.cos(animClock * 9) * 3, corpo.y - 22 * ss);
    }

    // medidor de chute do jogador local
    if (eu && j.medidor !== null && j.medidor !== undefined) {
      const L = regras(), verde = (L && L.VERDE) || [0.72, 0.88], max = (L && L.C && L.C.medidorMax) || 1.15;
      const mx = Math.round(corpo.x + 13 * ss), my = Math.round(corpo.y - 25 * ss);
      const mw = Math.max(5, Math.round(2.8 * ss)), mh = Math.max(24, Math.round(14 * ss));
      g.fillStyle = '#090d16';
      g.fillRect(mx - 2, my - 2, mw + 4, mh + 4);
      g.fillStyle = '#1e293b';
      g.fillRect(mx, my, mw, mh);
      const top = Math.round(my + mh * (1 - clamp(verde[1] / max, 0, 1)));
      const bot = Math.round(my + mh * (1 - clamp(verde[0] / max, 0, 1)));
      g.fillStyle = '#22c55e';
      g.fillRect(mx, top, mw, Math.max(3, bot - top));
      const fill = Math.round(clamp(j.medidor / max, 0, 1) * mh);
      g.fillStyle = j.medidor >= verde[0] && j.medidor <= verde[1] ? '#4ade80' : '#facc15';
      g.fillRect(mx, my + mh - fill, mw, fill);
    }
  }

  function desenharBola(g) {
    const e = sessao.e, b = e.bola, pos = vis.bola;
    if (!b || !pos) return;
    const chao = cam.toS(pos.x, pos.y, 0);
    const p = cam.toS(pos.x, pos.y, pos.z || 0);
    const raio = Math.max(3, chao.s * 1.25);
    if (Math.hypot(b.vx || 0, b.vy || 0) > 45) {
      const ant = cam.toS(pos.x - (b.vx || 0) * 0.045, pos.y - (b.vy || 0) * 0.045, pos.z || 0);
      g.strokeStyle = 'rgba(248,250,252,0.35)';
      g.lineWidth = raio * 1.3;
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(ant.x, ant.y - raio * 0.6); g.lineTo(p.x, p.y - raio * 0.6); g.stroke();
    }
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath(); g.ellipse(chao.x, chao.y + 1, raio * 1.2, raio * 0.5, 0, 0, Math.PI * 2); g.fill();
    // anel indicador pulsante no chão para localizar a bola com facilidade
    const pulsoBola = 0.55 + 0.45 * Math.sin(animClock * 6);
    g.strokeStyle = 'rgba(250, 204, 21, ' + (0.45 + 0.4 * pulsoBola).toFixed(2) + ')';
    g.lineWidth = Math.max(1.2, raio * 0.32);
    g.beginPath(); g.ellipse(chao.x, chao.y + 1, raio * (1.85 + 0.3 * pulsoBola), raio * (0.8 + 0.15 * pulsoBola), 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#f8fafc';
    g.beginPath(); g.arc(p.x, p.y - raio * 0.6, raio, 0, Math.PI * 2); g.fill();
    const giro = Math.sin(animClock * 17) * raio * 0.45;
    g.fillStyle = '#15151b';
    g.fillRect(Math.round(p.x + giro - raio * 0.22), Math.round(p.y - raio * 0.82), Math.max(1.5, raio * 0.45), Math.max(1.5, raio * 0.45));
    g.strokeStyle = '#0b1220';
    g.lineWidth = Math.max(1.5, raio * 0.35);
    g.beginPath(); g.arc(p.x, p.y - raio * 0.6, raio, 0, Math.PI * 2); g.stroke();
    // pequena seta acima da bola
    const setaBy = p.y - raio * 2.1 + Math.sin(animClock * 5) * 2;
    g.fillStyle = '#facc15';
    g.beginPath();
    g.moveTo(p.x, setaBy + raio * 0.65);
    g.lineTo(p.x - raio * 0.55, setaBy);
    g.lineTo(p.x + raio * 0.55, setaBy);
    g.closePath();
    g.fill();
  }

  /* Indicador na borda da tela quando a bola sai do campo de visão. */
  function desenharIndicadorBola(g) {
    const pos = vis && vis.bola;
    if (!pos) return;
    const alvo = cam.toS(pos.x, pos.y, pos.z || 0);
    const padX = 34, padTop = 78, padBot = 84;
    if (alvo.x >= padX && alvo.x <= tamanho.cw - padX && alvo.y >= padTop && alvo.y <= tamanho.ch - padBot) return;
    const cx0 = tamanho.cw * 0.5, cy0 = tamanho.ch * 0.5;
    const dx = alvo.x - cx0, dy = alvo.y - cy0;
    const ang = Math.atan2(dy, dx);
    const maxX = Math.max(20, tamanho.cw * 0.5 - padX);
    const maxYTop = Math.max(20, cy0 - padTop);
    const maxYBot = Math.max(20, tamanho.ch - padBot - cy0);
    const cos = Math.cos(ang), sin = Math.sin(ang);
    const tx = Math.abs(cos) > 1e-4 ? maxX / Math.abs(cos) : Infinity;
    const ty = sin < -1e-4 ? maxYTop / (-sin) : sin > 1e-4 ? maxYBot / sin : Infinity;
    const t = Math.min(tx, ty);
    const ix = cx0 + cos * t;
    const iy = cy0 + sin * t;
    const u = Math.max(1, tamanho.ch / 360);
    const r = 11 * u;

    g.save();
    // seta apontando para a bola
    g.save();
    g.translate(ix + cos * (r + 5 * u), iy + sin * (r + 5 * u));
    g.rotate(ang);
    g.fillStyle = '#facc15';
    g.strokeStyle = '#090d16';
    g.lineWidth = 1.6 * u;
    g.beginPath();
    g.moveTo(6 * u, 0);
    g.lineTo(-4 * u, -5 * u);
    g.lineTo(-4 * u, 5 * u);
    g.closePath();
    g.fill(); g.stroke();
    g.restore();

    // badge circular com ícone da bola
    g.fillStyle = 'rgba(17, 24, 39, 0.9)';
    g.strokeStyle = '#facc15';
    g.lineWidth = 2 * u;
    g.beginPath(); g.arc(ix, iy, r, 0, Math.PI * 2); g.fill(); g.stroke();

    const br = r * 0.52;
    g.fillStyle = '#f8fafc';
    g.beginPath(); g.arc(ix, iy, br, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#0f172a';
    g.fillRect(Math.round(ix - br * 0.28), Math.round(iy - br * 0.28), Math.max(2, br * 0.56), Math.max(2, br * 0.56));
    g.restore();
  }

  /* Seta "Gol XXm" apontando para o gol que o meu time ataca (como na referência),
     só quando esse gol está fora da tela. */
  function desenharSetaGol(g) {
    const eu = jogadorLocal(sessao), pos = vis.jogadores[idLocal(sessao)];
    if (!eu || !pos) return;
    const q = sessao.e.quadra || QUADRA_PADRAO;
    const alvoY = eu.time === 'A' ? q.h : 0; // o azul (A) defende o Norte e ataca o Sul
    const alvo = cam.toS(q.gol.x, alvoY, 0);
    const margem = 70;
    if (alvo.x > margem && alvo.x < tamanho.cw - margem && alvo.y > margem && alvo.y < tamanho.ch - margem) return;
    const metros = Math.round(Math.hypot(q.gol.x - pos.x, alvoY - pos.y) * 0.65);
    const lado = alvo.x >= tamanho.cw / 2 ? 1 : -1;
    const cx = lado > 0 ? tamanho.cw * 0.62 : tamanho.cw * 0.38;
    const cy = tamanho.ch * 0.56;
    const u = Math.max(1, tamanho.ch / 360);
    g.save();
    g.fillStyle = '#facc15';
    g.strokeStyle = '#1f1300';
    g.lineWidth = 2 * u;
    g.beginPath();
    g.moveTo(cx + lado * 22 * u, cy);
    g.lineTo(cx + lado * 8 * u, cy - 11 * u);
    g.lineTo(cx + lado * 8 * u, cy - 5 * u);
    g.lineTo(cx - lado * 6 * u, cy - 5 * u);
    g.lineTo(cx - lado * 6 * u, cy + 5 * u);
    g.lineTo(cx + lado * 8 * u, cy + 5 * u);
    g.lineTo(cx + lado * 8 * u, cy + 11 * u);
    g.closePath();
    g.fill(); g.stroke();
    g.font = 'bold ' + Math.round(9 * u) + 'px monospace';
    g.textAlign = 'center'; g.textBaseline = 'top';
    const texto = 'Gol ' + metros + 'M';
    const w = (g.measureText ? g.measureText(texto).width : 40) + 8 * u;
    g.fillStyle = 'rgba(5,10,20,0.85)';
    g.fillRect(cx - w / 2, cy + 15 * u, w, 13 * u);
    g.fillStyle = '#f8fafc';
    g.fillText(texto, cx, cy + 17 * u);
    g.restore();
  }

  function desenharCampoEGols(g, q) {
    const C = campo3D();
    if (C && typeof C.desenharCampo === 'function') {
      try {
        C.desenharCampo(g, cam, q, animClock);
        if (typeof C.desenharGol === 'function') { C.desenharGol(g, cam, 'N', q); C.desenharGol(g, cam, 'S', q); }
        return;
      } catch (_) { /* cai para o campo simples */ }
    }
    // reserva: gramado listrado plano + linhas
    for (let i = 0; i < 12; i++) {
      const a = cam.toS(0, (q.h / 12) * i), b = cam.toS(q.w, (q.h / 12) * (i + 1));
      g.fillStyle = i % 2 ? '#22a83f' : '#1f9a3a';
      g.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    }
    const a = cam.toS(0, 0), b = cam.toS(q.w, q.h), m0 = cam.toS(0, q.h / 2), m1 = cam.toS(q.w, q.h / 2);
    g.strokeStyle = 'rgba(248,250,252,0.9)';
    g.lineWidth = 2;
    g.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
    g.beginPath(); g.moveTo(m0.x, m0.y); g.lineTo(m1.x, m1.y); g.stroke();
  }

  function faixa(g, texto, sub, cor, corTexto) {
    const cx = tamanho.cw / 2, cy = tamanho.ch * 0.42;
    const u = Math.max(1, tamanho.ch / 360);
    const largura = Math.min(tamanho.cw * 0.8, 320 * u);
    g.save();
    g.translate(cx, cy);
    g.transform(1, 0, -0.18, 1, 0, 0); // faixa inclinada, como o "ROUBO!" da referência
    g.fillStyle = 'rgba(8,12,30,0.92)';
    g.fillRect(-largura / 2, -22 * u, largura, 44 * u);
    g.strokeStyle = cor;
    g.lineWidth = 3 * u;
    g.strokeRect(-largura / 2, -22 * u, largura, 44 * u);
    g.restore();
    const dy = sub ? 6 * u : 0;
    g.font = 'italic bold ' + Math.round(20 * u) + 'px monospace';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#0b1220';
    g.fillText(texto, cx + 2 * u, cy - dy + 2 * u);
    g.fillStyle = corTexto;
    g.fillText(texto, cx, cy - dy);
    if (sub) {
      g.font = 'bold ' + Math.round(10 * u) + 'px monospace';
      g.fillStyle = '#f8fafc';
      g.fillText(sub, cx, cy + 13 * u);
    }
  }
  function desenharFaixas(g, e) {
    if (e.fase === 'gol' && bannerGol) {
      const t = bannerGol.time === 'blue' ? TIMES.A : TIMES.B;
      const st = estadoPublico(sessao);
      faixa(g, 'GOL DO ' + t.nome + '!', 'AZUL ' + st.score.blue + '  ×  ' + st.score.red + ' VERMELHO', t.cor, t.corClara);
    } else if (e.fase === 'preparando') {
      const seg = Math.ceil(e.faseT || 0);
      faixa(g, seg > 0 ? 'PREPARE-SE  ' + seg : 'VAI!', null, '#facc15', '#fef08a');
    } else if (!jogadorLocal(sessao) && e.fase !== 'fim') {
      g.font = 'bold ' + Math.round(11 * Math.max(1, tamanho.ch / 360)) + 'px monospace';
      g.textAlign = 'center'; g.textBaseline = 'top';
      g.fillStyle = 'rgba(5,10,20,0.75)';
      g.fillText('ASSISTINDO', tamanho.cw / 2, tamanho.ch * 0.16);
    }
  }

  function desenhar() {
    if (!ctx || !sessao || !tamanho) return;
    const g = ctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    g.globalAlpha = 1;
    g.fillStyle = '#1a7a32';
    g.fillRect(0, 0, tamanho.cw, tamanho.ch);
    const e = sessao.e;
    if (!e) return;
    const q = e.quadra || QUADRA_PADRAO;
    vis = interpolar(sessao.prev, e, sessao.k);
    cam = montarCamera();
    desenharCampoEGols(g, q);

    // jogadores, goleiros e bola ordenados pela profundidade da tela
    const itens = [];
    for (const id of e.ordem || []) {
      const j = e.jogadores[id], pos = vis.jogadores[id];
      if (!j || !pos) continue;
      itens.push({ j, pos, y: cam.toS(pos.x, pos.y, 0).y });
    }
    if (e.goleiros && e.goleiros.A && vis.gkA) itens.push({ j: e.goleiros.A, pos: vis.gkA, quem: 'gkA', y: cam.toS(vis.gkA.x, vis.gkA.y, 0).y });
    if (e.goleiros && e.goleiros.B && vis.gkB) itens.push({ j: e.goleiros.B, pos: vis.gkB, quem: 'gkB', y: cam.toS(vis.gkB.x, vis.gkB.y, 0).y });
    if (vis.bola) itens.push({ bola: true, y: cam.toS(vis.bola.x, vis.bola.y, 0).y + 0.5 });
    itens.sort((a, b) => a.y - b.y);
    for (const item of itens) {
      if (item.bola) desenharBola(g);
      else desenharAtor(g, item);
    }
    desenharSetaGol(g);
    desenharIndicadorBola(g);
    desenharFaixas(g, e);
  }

  /* --------------------------- abertura / destruição ---------------- */
  function limparCanvas() {
    if (raizEl && raizEl.parentNode) raizEl.parentNode.removeChild(raizEl);
    raizEl = null;
    canvasEl = null;
    ctx = null;
    tamanho = null;
    if (containerAtual && containerAtual.style) {
      try { containerAtual.style.position = estiloContainerAnterior || ''; } catch (_) { /* ok */ }
    }
    estiloContainerAnterior = null;
  }
  function open(op) {
    op = op || {};
    const container = op.container;
    if (!container || typeof container.appendChild !== 'function') {
      throw new Error('FutebolPartida.open: informe um container DOM válido em { container }.');
    }
    const doc = documento();
    if (!doc || typeof doc.createElement !== 'function') throw new Error('FutebolPartida.open: ambiente sem document.');
    const nova = criarSessao(op);
    // reabertura: não duplica canvas nem listeners
    if (raizEl) { pararLoop(); limparCanvas(); }
    opcoesSessao = { container, playerProfile: op.playerProfile || op.perfil || null, onExit: op.onExit };
    containerAtual = container;
    saiu = false;
    sessao = nova;
    bannerGol = null;
    looks.clear();
    lookGKA = comUniforme(lookBase('player'), 'A', 'A');
    lookGKB = comUniforme(lookBase('player'), 'B', 'B');
    if (DL.FutebolCampo3D && typeof DL.FutebolCampo3D.resetCamera === 'function') DL.FutebolCampo3D.resetCamera();
    configurarCanvas();
    lerFonte();
    detectarEventos();
    desenhar();
    emitir('state', estadoPublico(sessao));
    iniciarLoop();
    return API;
  }
  function close() {
    if (!sessao) return;
    pararLoop();
    sessao.rodando = false;
    sessao.pausado = true;
    soltarTeclado();
    emitir('state', estadoPublico(sessao));
  }
  function destroy() {
    pararLoop();
    soltarTeclado();
    pararObservador();
    limparCanvas();
    sessao = null;
    cam = null;
    vis = null;
    bannerGol = null;
    containerAtual = null;
    opcoesSessao = null;
    saiu = false;
    ouvintes.clear();
    looks.clear();
    lookGKA = null;
    lookGKB = null;
  }
  function sair() {
    if (saiu || !sessao) return;
    saiu = true;
    emitir('exit', {});
    const cb = opcoesSessao && opcoesSessao.onExit;
    if (typeof cb === 'function') {
      try { cb(); } catch (_) { /* a integração decide o que fazer */ }
    }
  }
  function getState() {
    return estadoPublico(sessao);
  }

  const API = {
    VERSAO: 2,
    CONFIG,
    open, close, destroy, getState, on, off, input, sair,
    _interno: {
      criarSessao, entradaDoHumano, estadoPublico, interpolar, telaParaMundo,
      /* avança um quadro sem requestAnimationFrame (testes) */
      quadro: (dt) => quadro(Number.isFinite(dt) ? dt : 1 / 60),
      TIMES,
    },
  };

  DL.FutebolPartida = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})();
