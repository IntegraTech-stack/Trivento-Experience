/* Trivento Experience — VÔLEI da Praça Jovem: o motor (regras puras).
   Mesma fila no chão do basquete ("got next": 6 spots, reaproveitada de DL.StreetballLogica), partida 1v1, 2v2
   ou 3v3 em set único (15 ou 21, vantagem de 2, ponto corrido: quem ganha o rali pontua e saca), com saque
   (medidor: viagem ou por baixo), manchete, levantamento, peixinho, cortada (com medidor no ar), largadinha e
   bloqueio. A bola nunca fica presa ao jogador: até 3 toques por time; o mesmo jogador não toca duas vezes
   seguidas (exceto no 1v1, e o bloqueio não conta como toque).

   Sem DOM, sem rede, sem relógio e sem Math.random: o sorteio vem de um gerador semeado guardado no próprio
   estado, que é um objeto JSON simples. Só o host da sala roda passo(); os outros aplicam os instantâneos.
   Quem desenha e lê o teclado é minigames/quadra-volei.js; quem transporta é online/quadra-volei-rede.js.
   O contrato está na nota "quadra-volei-contrato" do canvas.

   Coordenadas: a quadra inteira em px do mundo. x de 0 a w (lateral), y de 0 (fundo NORTE) a h (fundo SUL),
   rede em y = rede. Time A no lado norte (y < rede), time B no lado sul. z é a altura. */
(function () {
  'use strict';

  const SB = typeof module !== 'undefined' && module.exports && typeof require === 'function'
    ? require('./streetball-logica.js')
    : (typeof window !== 'undefined' && window.DL && window.DL.StreetballLogica);
  if (!SB) throw new Error('quadra-volei-logica: carregue streetball-logica.js antes');

  const VERSAO = 1;
  const ANIMS = ['idle', 'run', 'serve_toss_hit', 'bump_receive', 'volley_set', 'dive_save', 'spike_jump', 'block_wall'];
  const FASES = ['preparando', 'saque', 'jogando', 'ponto', 'fim'];
  const MODOS_BOLA = ['mao', 'voo', 'chao'];
  const GOLPES = ['manchete', 'levantamento', 'cortada', 'largada', 'bloqueio', 'peixinho'];
  const MOTIVOS = ['chao', 'fora', 'rede', 'toques', 'dois_toques', 'saque_fora'];
  const DIRS = ['up', 'down', 'left', 'right'];
  const VERDE = [0.75, 0.9];
  const QUADRA = { w: 96, h: 96, rede: 48, alturaRede: 30 };
  const C = {
    raio: 4, fora: 16,              // quanto o jogador pode sair das linhas (sacar, defender)
    andar: 46, correr: 72, estCorrer: 0.25, estPulo: 0.08, estPeixe: 0.35, regen: 0.2, estMin: 0.15,
    grav: 240, gravPulo: 300, puloAtaque: 120, puloBloqueio: 105,
    medidorSaque: 0.9, medidorCortada: 0.45, medidorMax: 1.15, limiteSaque: 8,
    alcance: 11, alcanceAr: 13, alcancePeixe: 16, alturaChao: 26, buffer: 0.3, cdToque: 0.35,
    pertoRede: 20, pertoBloqueio: 14, peixeV: 110, peixeT: 0.45, travaPeixe: 0.5,
    prepara: 1.5, ponto: 1.6, zMaxBola: 200, zMaxJog: 40,
  };
  // assistência (só humanos, quando a partida é criada com assist: true): corre sozinho até a queda,
  // toca sozinho na bola baixa ao alcance, corta sozinho no ar, alcance maior e saque sem erro grosseiro
  const ASSIST = {
    alcance: 1.15, alturaChao: 4, alcanceAr: 1.15, zAr: 4, buffer: 0.4,   // alcance/altura um pouco maiores
    chegou: 2.5, vel: 0.9, corrida: 1e9,  // corre sozinho até a queda, mais devagar que o jogador (sem sprint)
    falha: 0.15, erroAuto: 22,            // o toque automático às vezes não sai e é mais torto que o manual
  };
  const ehBot = (id) => /^cpu[1-5]$/.test(id);
  const ID = /^[a-zA-Z0-9_-]{1,128}$/;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const r1 = (v) => Math.round(v * 10) / 10;
  const r2 = (v) => Math.round(v * 100) / 100;
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  const dirDe = (dx, dy, antes) => (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6 ? antes : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
  const outro = (t) => (t === 'A' ? 'B' : 'A');
  function rnd(e) {
    let t = (e.rng = (e.rng + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /* ------------------------------------------------------------------ */
  /* Quadra e lados                                                      */
  /* ------------------------------------------------------------------ */
  function quadraDe(q) {
    q = q || {};
    const w = q.w > 0 ? q.w : QUADRA.w, h = q.h > 0 ? q.h : QUADRA.h;
    return { w, h, rede: q.rede > 0 && q.rede < h ? q.rede : h / 2, alturaRede: q.alturaRede > 0 ? q.alturaRede : QUADRA.alturaRede };
  }
  const ladoDe = (e, y) => (y < e.quadra.rede ? 'A' : 'B');
  const dentro = (e, x, y) => x >= 0 && x <= e.quadra.w && y >= 0 && y <= e.quadra.h;
  // y espelhado: posições pensadas para o time A (norte) viram as do B
  const yDo = (e, time, y) => (time === 'A' ? y : e.quadra.h - y);
  const distRede = (e, j) => Math.abs(j.y - e.quadra.rede);
  // o lado (com a folga) onde cada time pode andar
  function limites(e, time) {
    const q = e.quadra, f = C.fora;
    return time === 'A' ? { x0: -f, x1: q.w + f, y0: -f, y1: q.rede - 3 } : { x0: -f, x1: q.w + f, y0: q.rede + 3, y1: q.h + f };
  }

  /* ------------------------------------------------------------------ */
  /* Partida                                                             */
  /* ------------------------------------------------------------------ */
  function novoJogador(id, time) {
    return { id, time, x: 0, y: 0, z: 0, vz: 0, dir: time === 'A' ? 'down' : 'up', estamina: 1, anim: 'idle', animT: 0,
      medidor: null, pronto: 0, quer: null, cd: 0, travado: 0, peixe: 0, pdx: 0, pdy: 0 };
  }
  function criarPartida(op) {
    op = op || {};
    const times = op.times || {}, e = {
      v: VERSAO, fase: 'preparando', faseT: C.prepara, t: 0, alvo: op.alvo === 21 ? 21 : 15,
      placar: { A: 0, B: 0 }, saque: 'A', sacador: null, vencedor: null, iniciou: false,
      rng: (op.seed >>> 0) || 1, quadra: quadraDe(op.quadra), assist: op.assist === true,
      toques: { time: null, n: 0, ultimo: null }, ultimoGolpe: null,
      bola: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, modo: 'mao' }, queda: null,
      jogadores: {}, ordem: [], times: { A: [], B: [] }, rodizio: { A: 0, B: -1 }, prev: {},
    };
    for (const t of ['A', 'B']) for (const id of (times[t] || []).slice(0, 3)) {
      if (typeof id !== 'string' || !ID.test(id) || e.jogadores[id]) continue;
      e.jogadores[id] = novoJogador(id, t); e.ordem.push(id); e.times[t].push(id);
    }
    posicionar(e, 'A');
    return e;
  }
  const solo = (e, time) => e.times[time].length <= 1;
  const assistido = (e, j) => !!(e.assist && j && !ehBot(j.id));
  // de quem é a bola: o jogador do time mais perto do ponto de queda (humano ou bot)
  function responsavel(e, time) {
    const q = e.queda;
    if (!q) return null;
    // quem acabou de tocar não pode tocar de novo (exceto sozinho no time): a bola é do companheiro
    const fora = e.toques.time === time && !solo(e, time) ? e.toques.ultimo : null;
    let melhor = null, dm = 1e9;
    for (const id of e.times[time]) {
      if (id === fora) continue;
      const o = e.jogadores[id], d = dist(o.x, o.y, q.x, q.y);
      if (d < dm) { dm = d; melhor = o; }
    }
    return melhor;
  }
  // assistência de movimento: sem tecla, o responsável vai até onde a bola vai cair (no meu lado e dentro)
  function entradaAssistida(e, j, inp) {
    if (!assistido(e, j) || e.fase !== 'jogando' || Math.hypot(inp.mx, inp.my) > 0.05) return inp;
    const q = e.queda, b = e.bola;
    if (!q || b.modo !== 'voo' || ladoDe(e, q.y) !== j.time || !dentro(e, q.x, q.y) || responsavel(e, j.time) !== j) return inp;
    const dx = q.x - j.x, dy = q.y - j.y, d = Math.hypot(dx, dy);
    if (d < ASSIST.chegou) return inp;
    const k = Math.min(1, d / 8) * ASSIST.vel;
    return Object.assign({}, inp, { mx: (dx / d) * k, my: (dy / d) * k, correr: inp.correr || d > ASSIST.corrida });
  }
  // saque do time `time`: o sacador da vez atrás da linha de fundo, os outros espalhados
  function posicionar(e, time) {
    const q = e.quadra, ids = e.times[time];
    e.saque = time;
    e.sacador = ids.length ? ids[((e.rodizio[time] % ids.length) + ids.length) % ids.length] : null;
    e.toques = { time: null, n: 0, ultimo: null }; e.ultimoGolpe = null; e.queda = null;
    const CASAS = [[0.5, 0.28], [0.25, 0.4], [0.75, 0.4]].map(([fx, fy]) => [q.w * fx, q.rede * fy * 2 * 0.62 + 4]);
    for (const t of ['A', 'B']) {
      const lista = e.times[t].filter((id) => !(t === time && id === e.sacador));
      lista.forEach((id, i) => {
        const j = e.jogadores[id], c = CASAS[t === time ? i + 1 : i] || CASAS[i % 3];
        Object.assign(j, { x: c[0], y: yDo(e, t, c[1]), z: 0, vz: 0, dir: t === 'A' ? 'down' : 'up', anim: 'idle', animT: 0,
          medidor: null, pronto: 0, quer: null, cd: 0, travado: 0, peixe: 0 });
      });
    }
    const s = e.jogadores[e.sacador];
    if (s) Object.assign(s, { x: q.w * 0.7, y: yDo(e, time, -8), z: 0, vz: 0, dir: time === 'A' ? 'down' : 'up', anim: 'idle', animT: 0,
      medidor: null, pronto: 0, quer: null, cd: 0, travado: 0, peixe: 0 });
    Object.assign(e.bola, { vx: 0, vy: 0, vz: 0, modo: 'mao' });
    segueSacador(e);
  }
  function segueSacador(e) {
    const s = e.jogadores[e.sacador], b = e.bola;
    if (!s) return;
    b.x = s.x + 3; b.y = s.y; b.z = s.medidor !== null ? 14 + s.medidor * 16 : 12;
  }

  function entradaVazia() { return { mx: 0, my: 0, correr: false, acao: false, passe: false, bloqueio: false }; }
  function validarEntrada(o) {
    if (!o || typeof o !== 'object') return null;
    const n = (v) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0), b = (v) => v === true;
    return { mx: n(o.mx), my: n(o.my), correr: b(o.correr), acao: b(o.acao), passe: b(o.passe), bloqueio: b(o.bloqueio) };
  }

  function passo(e, entradas, dt) {
    const ev = [];
    if (!e || e.fase === 'fim') return ev;
    dt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    e.t += dt;
    entradas = entradas || {};
    const ins = {};
    for (const id of e.ordem) ins[id] = validarEntrada(entradas[id]) || entradaVazia();
    if (e.fase === 'preparando' || e.fase === 'ponto') {
      e.faseT -= dt;
      for (const id of e.ordem) { const j = e.jogadores[id]; corpo(e, j, dt); if (j.animT <= 0 && j.z <= 0) j.anim = 'idle'; }
      if (e.bola.modo === 'mao') segueSacador(e); else fisica(e, dt, null);
      if (e.faseT <= 0) {
        if (e.fase === 'ponto') posicionar(e, e.saque);
        e.fase = 'saque'; e.faseT = C.limiteSaque;
        if (!e.iniciou) { e.iniciou = true; ev.push({ tipo: 'inicio' }); }
      }
      guardaPrev(e, ins);
      return ev;
    }
    if (e.fase === 'saque') e.faseT -= dt;
    for (const id of e.ordem) jogador(e, e.jogadores[id], entradaAssistida(e, e.jogadores[id], ins[id]), e.prev[id] || entradaVazia(), dt, ev);
    separa(e);
    if (e.fase === 'saque') {
      const s = e.jogadores[e.sacador];
      if (s && e.faseT <= 0 && e.bola.modo === 'mao') saca(e, s, s.medidor === null ? 0.5 : s.medidor, ev);
      else segueSacador(e);
    }
    if (e.fase === 'jogando') { fisica(e, dt, ev); if (e.fase === 'jogando') contatos(e, ev); }
    calcQueda(e);
    guardaPrev(e, ins);
    return ev;
  }
  function guardaPrev(e, ins) {
    for (const id of e.ordem) { const i = ins[id]; e.prev[id] = { acao: i.acao, passe: i.passe, bloqueio: i.bloqueio }; }
  }
  // pulo, tempos e estamina comuns a qualquer fase
  function corpo(e, j, dt) {
    if (j.z > 0 || j.vz > 0) { j.z += j.vz * dt; j.vz -= C.gravPulo * dt; if (j.z <= 0) { j.z = 0; j.vz = 0; if (j.anim === 'spike_jump' || j.anim === 'block_wall') { j.anim = 'idle'; j.medidor = null; } } }
    j.animT -= dt; j.cd = Math.max(0, j.cd - dt); j.pronto = Math.max(0, j.pronto - dt); j.travado = Math.max(0, j.travado - dt);
    if (j.pronto <= 0) j.quer = null;
  }

  function jogador(e, j, inp, pr, dt, ev) {
    corpo(e, j, dt);
    const aperta = (k) => inp[k] && !pr[k];
    const sacando = e.fase === 'saque' && j.id === e.sacador;
    // no ar: a cortada/largada sai daqui; o medidor da cortada sobe sozinho
    if (j.z > 0) {
      if (j.anim === 'spike_jump' && j.medidor !== null) j.medidor = Math.min(C.medidorMax, j.medidor + dt / C.medidorCortada);
      if (j.anim === 'spike_jump' && (aperta('acao') || aperta('passe'))) { j.quer = aperta('acao') ? 'cortada' : 'largada'; j.pronto = 0.12; j.mx = inp.mx; }
      return;
    }
    if (j.peixe > 0) {   // o mergulho: desliza até o fim e fica no chão um instante
      j.peixe -= dt;
      move(e, j, j.pdx * C.peixeV * dt, j.pdy * C.peixeV * dt);
      if (j.peixe <= 0) { j.travado = C.travaPeixe; j.animT = C.travaPeixe; }
      return;
    }
    if (j.travado > 0) return;
    // o saque: segura para encher o medidor, solta para sacar
    if (sacando && e.bola.modo === 'mao') {
      if (inp.acao) { j.medidor = j.medidor === null ? 0 : Math.min(C.medidorMax, j.medidor + dt / C.medidorSaque); j.anim = 'serve_toss_hit'; j.animT = 0.1; }
      else if (j.medidor !== null) { saca(e, j, j.medidor, ev); return; }
      if (j.medidor === null) { move(e, j, inp.mx * C.andar * dt, 0); j.anim = Math.abs(inp.mx) > 0.05 ? 'run' : 'idle'; }
      return;
    }
    // andar e correr
    let vel = C.andar;
    const anda = Math.hypot(inp.mx, inp.my) > 0.05;
    if (inp.correr && anda && j.estamina > C.estMin) { vel = C.correr; j.estamina = Math.max(0, j.estamina - C.estCorrer * dt); }
    else j.estamina = Math.min(1, j.estamina + C.regen * dt);
    const k = Math.hypot(inp.mx, inp.my) > 1 ? 1 / Math.hypot(inp.mx, inp.my) : 1;
    move(e, j, inp.mx * k * vel * dt, inp.my * k * vel * dt);
    if (anda) j.dir = dirDe(inp.mx, inp.my, j.dir);
    if (j.animT <= 0) j.anim = anda ? 'run' : 'idle';
    if (e.fase !== 'jogando') return;
    // peixinho: correr + passe, com a bola longe
    if (aperta('passe') && inp.correr && j.estamina > C.estMin) {
      const b = e.bola, alvo = e.queda || b, dx = alvo.x - j.x, dy = alvo.y - j.y, d = Math.hypot(dx, dy) || 1;
      if (d > C.alcance) {
        j.peixe = Math.min(C.peixeT, Math.max(0.15, (d - 4) / C.peixeV)); j.pdx = dx / d; j.pdy = dy / d; j.anim = 'dive_save'; j.animT = C.peixeT + C.travaPeixe;
        j.estamina = Math.max(0, j.estamina - C.estPeixe); j.quer = 'peixinho'; j.pronto = C.peixeT; j.dir = dirDe(dx, dy, j.dir);
        return;
      }
    }
    // bloqueio: pulo na rede com os braços para cima
    if (aperta('bloqueio') && distRede(e, j) <= C.pertoBloqueio) {
      j.vz = C.puloBloqueio; j.z = 0.01; j.anim = 'block_wall'; j.animT = 1; j.medidor = null; j.estamina = Math.max(0, j.estamina - C.estPulo);
      return;
    }
    // ação perto da rede = pulo de ataque (com o medidor da cortada); longe = manchete/levantamento
    if (aperta('acao') && distRede(e, j) <= C.pertoRede) {
      j.vz = C.puloAtaque; j.z = 0.01; j.anim = 'spike_jump'; j.animT = 1; j.medidor = 0; j.quer = null; j.estamina = Math.max(0, j.estamina - C.estPulo);
      return;
    }
    if (aperta('acao') || aperta('passe')) { const bf = assistido(e, j) ? ASSIST.buffer : C.buffer; j.auto = false; j.quer = 'passe'; j.pronto = bf; j.anim = 'bump_receive'; j.animT = bf; }
  }
  function move(e, j, dx, dy) {
    const L = limites(e, j.time);
    if (e.fase === 'saque' && j.id === e.sacador) { j.x = clamp(j.x + dx, 0, e.quadra.w); return; }
    j.x = clamp(j.x + dx, L.x0, L.x1); j.y = clamp(j.y + dy, L.y0, L.y1);
  }
  function separa(e) {
    const min = C.raio * 2;
    for (let i = 0; i < e.ordem.length; i++) for (let k = i + 1; k < e.ordem.length; k++) {
      const a = e.jogadores[e.ordem[i]], c = e.jogadores[e.ordem[k]];
      if (a.time !== c.time) continue;
      let dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy);
      if (d >= min) continue;
      if (d < 1e-6) { dx = 1; dy = 0; d = 1; }
      const p = (min - d) / 2;
      move(e, a, -(dx / d) * p, -(dy / d) * p); move(e, c, (dx / d) * p, (dy / d) * p);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Trajetórias                                                         */
  /* ------------------------------------------------------------------ */
  // lança a bola de onde está até (tx, ty), chegando na altura zf em T s. Se cruza a rede, T cresce o
  // bastante para passar `folga` px acima dela (folga negativa = bola na rede, de propósito: o erro).
  function lanca(e, tx, ty, T, zf, folga) {
    const b = e.bola, q = e.quadra, G = C.grav;
    zf = zf || 0;
    if (folga !== undefined && (b.y - q.rede) * (ty - q.rede) < 0) {
      const s = clamp(Math.abs(b.y - q.rede) / (Math.abs(ty - b.y) || 1), 0.05, 0.95), H = q.alturaRede + folga;
      // z(sT) = z0(1-s) + zf s + G T² s(1-s)/2 >= H
      const T2 = (2 * (H - b.z * (1 - s) - zf * s)) / (G * s * (1 - s));
      if (folga >= 0 && T2 > T * T) T = Math.sqrt(T2);
      if (folga < 0) T = Math.sqrt(Math.max(0.04, T2));
    }
    b.vx = (tx - b.x) / T; b.vy = (ty - b.y) / T; b.vz = (zf - b.z + 0.5 * G * T * T) / T;
    b.modo = 'voo';
  }
  function saca(e, j, m, ev) {
    const q = e.quadra, b = e.bola, adv = outro(j.time), viagem = m >= VERDE[0] && m <= VERDE[1];
    const erro = viagem ? 0 : Math.abs(m - (VERDE[0] + VERDE[1]) / 2);   // longe do verde = saque mais torto
    const fundo = viagem ? 0.55 + rnd(e) * 0.4 : 0.3 + rnd(e) * 0.5;
    let tx = q.w * (0.15 + rnd(e) * 0.7);
    const ty = adv === 'B' ? q.rede + (q.h - q.rede) * fundo : q.rede - q.rede * fundo;
    let folga = viagem ? 3 : 6;
    if (erro > 0.45 && !assistido(e, j) && rnd(e) < erro) {           // saque muito fora do tempo: na rede ou fora
      if (rnd(e) < 0.5) folga = -8; else { tx = rnd(e) < 0.5 ? -10 : q.w + 10; }
    }
    b.z = viagem ? 30 : 16;
    lanca(e, tx, ty, viagem ? 0.85 : 1.35, 0, folga);
    Object.assign(j, { medidor: null, anim: 'serve_toss_hit', animT: 0.4 });
    if (viagem) { j.vz = 70; j.z = 0.01; }
    e.fase = 'jogando'; e.toques = { time: j.time, n: 0, ultimo: j.id }; e.ultimoGolpe = 'saque';
    ev.push({ tipo: 'saque', id: j.id, viagem });
  }

  /* ------------------------------------------------------------------ */
  /* Bola: voo, rede, chão                                               */
  /* ------------------------------------------------------------------ */
  function fisica(e, dt, ev) {
    const b = e.bola, q = e.quadra;
    if (b.modo === 'mao') return;
    const y0 = b.y;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz -= C.grav * dt;
    // cruzou o plano da rede abaixo do topo (e entre os postes): bate e volta
    if (b.modo === 'voo' && ladoDe(e, y0) !== ladoDe(e, b.y) && b.z < q.alturaRede && b.x > -4 && b.x < q.w + 4) {
      b.y = q.rede + (y0 < q.rede ? -1 : 1); b.vy = -b.vy * 0.25; b.vx *= 0.5; b.vz = Math.min(b.vz, 0);
      if (ev) ev.push({ tipo: 'rede', id: e.toques.ultimo });
    }
    if (b.z <= 0) {
      b.z = 0;
      if (b.modo === 'voo' && ev && e.fase === 'jogando') caiu(e, ev);
      b.modo = 'chao';
      b.vz = Math.abs(b.vz) > 20 ? -b.vz * 0.4 : 0; b.vx *= 0.6; b.vy *= 0.6;
    }
  }
  // a bola tocou o chão: dentro = ponto de quem não é daquele lado; fora = ponto de quem não tocou por último
  function caiu(e, ev) {
    const b = e.bola, lado = ladoDe(e, b.y);
    if (dentro(e, b.x, b.y)) return ponto(e, outro(lado), 'chao', ev);
    const culpado = e.toques.time || e.saque;
    ponto(e, outro(culpado), e.ultimoGolpe === 'saque' ? 'saque_fora' : 'fora', ev);
  }
  function ponto(e, time, motivo, ev) {
    if (e.fase !== 'jogando') return;
    e.placar[time]++;
    ev.push({ tipo: 'ponto', time, motivo });
    if (e.placar[time] >= e.alvo && e.placar[time] - e.placar[outro(time)] >= 2) {
      e.fase = 'fim'; e.vencedor = time; ev.push({ tipo: 'fim', vencedor: time });
      return;
    }
    if (time !== e.saque) e.rodizio[time]++;   // virou o saque: roda o sacador
    e.saque = time; e.fase = 'ponto'; e.faseT = C.ponto;
    for (const id of e.ordem) { const j = e.jogadores[id]; j.medidor = null; j.quer = null; j.pronto = 0; }
  }
  // onde e quando a bola cai (para o alvo/sombra no chão)
  function calcQueda(e) {
    const b = e.bola;
    if (b.modo !== 'voo') { e.queda = null; return; }
    const G = C.grav, t = (b.vz + Math.sqrt(b.vz * b.vz + 2 * G * Math.max(0, b.z))) / G;
    e.queda = { x: b.x + b.vx * t, y: b.y + b.vy * t, t };
  }

  /* ------------------------------------------------------------------ */
  /* Toques                                                              */
  /* ------------------------------------------------------------------ */
  function contatos(e, ev) {
    const b = e.bola;
    if (b.modo !== 'voo') return;
    // bloqueio primeiro: quem está no ar na rede rebate a bola que vem do outro lado
    for (const id of e.ordem) {
      const j = e.jogadores[id];
      if (j.anim !== 'block_wall' || j.z <= 0 || e.toques.time === j.time) continue;
      const vem = j.time === 'A' ? b.vy < 0 : b.vy > 0;
      if (!vem || Math.abs(b.y - e.quadra.rede) > 5 || Math.abs(b.x - j.x) > C.alcanceAr || b.z < e.quadra.alturaRede - 4 || b.z > j.z + 50) continue;
      return bloqueia(e, j, ev);
    }
    let melhor = null, dm = 1e9;
    for (const id of e.ordem) {
      const j = e.jogadores[id], as = assistido(e, j);
      if (j.cd > 0) continue;
      if (ladoDe(e, b.y) !== j.time && Math.abs(b.y - e.quadra.rede) > 2) continue;
      const d = dist(j.x, j.y, b.x, b.y);
      const alc = C.alcance * (as ? ASSIST.alcance : 1), zChao = C.alturaChao + (as ? ASSIST.alturaChao : 0);
      const alcAr = C.alcanceAr * (as ? ASSIST.alcanceAr : 1), zAr = as ? ASSIST.zAr : 0;
      const noAr = b.z >= j.z + 10 - zAr && b.z <= j.z + 44 + zAr;
      if (as && (!j.quer || j.pronto <= 0) && b.vz <= 0) {
        // toque automático: no ar de ataque corta sozinho; no chão, manchete/levantamento na bola baixa ao alcance
        if (j.anim === 'spike_jump' && j.z > 0 && d <= alcAr && noAr) { j.quer = 'cortada'; j.pronto = 0.12; j.mx = j.mx || 0; }
        else if (j.z <= 0 && j.peixe <= 0 && j.travado <= 0 && d <= alc && b.z <= zChao &&
          !(e.toques.time === j.time && e.toques.ultimo === j.id && !solo(e, j.time))) {
          // a cada bola o toque automático pode falhar (o jogador "não chega"): aí só apertando a tecla
          if (rnd(e) < ASSIST.falha) j.cd = 0.6;
          else { j.quer = 'passe'; j.pronto = 0.05; j.auto = true; }
        }
      }
      if (!j.quer || j.pronto <= 0) continue;
      let ok;
      if (j.quer === 'cortada' || j.quer === 'largada') ok = d <= alcAr && noAr;
      else if (j.quer === 'peixinho') ok = d <= C.alcancePeixe && b.z <= 14;
      else ok = d <= alc && b.z <= zChao;
      if (ok && d < dm) { dm = d; melhor = j; }
    }
    if (melhor) toca(e, melhor, ev);
  }
  function conta(e, j, ev) {
    const t = e.toques;
    if (t.time !== j.time) { e.toques = { time: j.time, n: 1, ultimo: j.id }; return true; }
    if (t.ultimo === j.id && !solo(e, j.time)) { ponto(e, outro(j.time), 'dois_toques', ev); return false; }
    t.n++; t.ultimo = j.id;
    if (t.n > 3) { ponto(e, outro(j.time), 'toques', ev); return false; }
    return true;
  }
  function toca(e, j, ev) {
    const q = e.quadra, b = e.bola, quer = j.quer, auto = j.auto === true;
    j.auto = false;
    if (!conta(e, j, ev)) return;
    const n = e.toques.n, rede = q.rede, lado = j.time === 'A' ? -1 : 1;   // lado: sinal do meu lado em relação à rede
    let golpe;
    j.quer = null; j.pronto = 0; j.cd = C.cdToque;
    if (quer === 'cortada') {
      golpe = 'cortada';
      const m = j.medidor === null ? 0 : j.medidor, verde = m >= VERDE[0] && m <= VERDE[1];
      const mx = j.mx || 0, tx = Math.abs(mx) > 0.3 ? clamp(j.x + mx * 40, 4, q.w - 4) : clamp(q.w - j.x + (rnd(e) - 0.5) * 10, 4, q.w - 4);
      const prof = verde ? 22 + rnd(e) * 20 : 12 + rnd(e) * 22;
      b.z = Math.max(b.z, j.z + 22);
      lanca(e, tx, rede - lado * prof, verde ? 0.42 : 0.75, 0, verde ? 2 : 4);
      j.medidor = null;
    } else if (quer === 'largada') {
      golpe = 'largada';
      lanca(e, clamp(j.x + (rnd(e) - 0.5) * 30, 4, q.w - 4), rede - lado * (8 + rnd(e) * 8), 0.8, 0, 6);
      j.medidor = null;
    } else if (n >= 2 && n < 3 && b.z >= 10 && quer !== 'peixinho') {
      // levantamento: a bola fica suspensa perto da rede, na frente de um companheiro (ou de mim no 1v1)
      golpe = 'levantamento';
      const comp = e.times[j.time].map((id) => e.jogadores[id]).filter((o) => o.id !== j.id);
      const alvo = comp.length ? comp.reduce((a, o) => (distRede(e, o) < distRede(e, a) ? o : a)) : j;
      lanca(e, clamp(alvo.x + (rnd(e) - 0.5) * 6, 8, q.w - 8), rede + lado * (7 + rnd(e) * 3), 1.1, 40);
      j.anim = 'volley_set'; j.animT = 0.35;
    } else if (n >= 3) {
      // terceiro toque sem cortar: devolve por cima da rede, alto
      golpe = quer === 'peixinho' ? 'peixinho' : 'manchete';
      lanca(e, q.w * (0.2 + rnd(e) * 0.6), rede - lado * (14 + rnd(e) * 28), 1.4, 0, 8);
      if (quer !== 'peixinho') { j.anim = 'bump_receive'; j.animT = 0.35; }
    } else {
      // manchete/peixinho: sobe a bola no meu lado, rumo ao meio perto da rede (o peixinho é mais torto)
      golpe = quer === 'peixinho' ? 'peixinho' : 'manchete';
      const erro = golpe === 'peixinho' ? 26 : auto ? ASSIST.erroAuto : 12;
      const tx = clamp(q.w / 2 + (rnd(e) - 0.5) * erro, 6, q.w - 6), ty = rede + lado * (12 + rnd(e) * erro * 0.5);
      lanca(e, tx, ty, golpe === 'peixinho' ? 1.4 : 1.2, 24);
      if (golpe === 'manchete') { j.anim = 'bump_receive'; j.animT = 0.35; }
    }
    e.ultimoGolpe = golpe;
    ev.push({ tipo: 'toque', id: j.id, time: j.time, n, golpe });
  }
  function bloqueia(e, j, ev) {
    const q = e.quadra, lado = j.time === 'A' ? -1 : 1;
    e.toques = { time: j.time, n: 0, ultimo: null };   // o bloqueio não conta como toque
    e.ultimoGolpe = 'bloqueio';
    const b = e.bola;
    b.y = q.rede - lado * 1;   // a bola volta para o lado de quem atacou
    lanca(e, clamp(b.x + (rnd(e) - 0.5) * 20, 2, q.w - 2), q.rede - lado * (6 + rnd(e) * 14), 0.45);
    ev.push({ tipo: 'toque', id: j.id, time: j.time, n: 0, golpe: 'bloqueio' });
  }

  /* ------------------------------------------------------------------ */
  /* Rede: o instantâneo compacto e a validação                          */
  /* ------------------------------------------------------------------ */
  function instantaneo(e) {
    const b = e.bola, t = e.toques;
    return { f: e.fase, t: r1(e.t), p: [e.placar.A, e.placar.B], sv: e.saque, sc: e.sacador || null, v: e.vencedor, al: e.alvo,
      tq: [t.time, t.n, t.ultimo], b: [r1(b.x), r1(b.y), r1(b.z), r1(b.vx), r1(b.vy), r1(b.vz), b.modo],
      q: e.queda ? [r1(e.queda.x), r1(e.queda.y), r2(e.queda.t)] : null,
      j: e.ordem.map((id) => { const j = e.jogadores[id]; return [id, j.time, r1(j.x), r1(j.y), r1(j.z), j.dir, r2(j.estamina), j.anim, j.medidor === null ? -1 : r2(j.medidor)]; }) };
  }
  const entre = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;
  const idOK = (v) => typeof v === 'string' && ID.test(v);
  const MARGEM = 80;   // a bola pode voar bem para fora da quadra
  function validarInstantaneo(s, quadra) {
    const q = quadraDe(quadra), f = C.fora;
    if (!s || typeof s !== 'object' || !FASES.includes(s.f) || !entre(s.t, 0, 1e6) || !Array.isArray(s.p) || s.p.length !== 2 ||
      !s.p.every((v) => Number.isInteger(v) && v >= 0 && v <= 99) || !['A', 'B'].includes(s.sv) || !(s.sc === null || idOK(s.sc)) ||
      (s.v !== null && !['A', 'B'].includes(s.v)) || ![15, 21].includes(s.al) ||
      !Array.isArray(s.tq) || s.tq.length !== 3 || !(s.tq[0] === null || ['A', 'B'].includes(s.tq[0])) || !(Number.isInteger(s.tq[1]) && s.tq[1] >= 0 && s.tq[1] <= 3) ||
      !(s.tq[2] === null || idOK(s.tq[2])) ||
      !Array.isArray(s.b) || s.b.length !== 7 || !entre(s.b[0], -MARGEM, q.w + MARGEM) || !entre(s.b[1], -MARGEM, q.h + MARGEM) ||
      !entre(s.b[2], 0, C.zMaxBola) || ![3, 4, 5].every((i) => entre(s.b[i], -500, 500)) || !MODOS_BOLA.includes(s.b[6]) ||
      !(s.q === null || (Array.isArray(s.q) && s.q.length === 3 && entre(s.q[0], -500, q.w + 500) && entre(s.q[1], -500, q.h + 500) && entre(s.q[2], 0, 10))) ||
      !Array.isArray(s.j) || ![2, 4, 6].includes(s.j.length)) return null;
    const ids = new Set(), j = [], n = { A: 0, B: 0 };
    for (const r of s.j) {
      if (!Array.isArray(r) || r.length !== 9 || !idOK(r[0]) || ids.has(r[0]) || !['A', 'B'].includes(r[1]) ||
        !entre(r[2], -f, q.w + f) || !entre(r[3], -f, q.h + f) || !entre(r[4], 0, C.zMaxJog) || !DIRS.includes(r[5]) || !entre(r[6], 0, 1) ||
        !ANIMS.includes(r[7]) || !(r[8] === -1 || entre(r[8], 0, C.medidorMax))) return null;
      ids.add(r[0]); n[r[1]]++; j.push(r.slice());
    }
    if (n.A !== n.B) return null;
    if (s.sc !== null && !ids.has(s.sc)) return null;
    if (s.tq[2] !== null && !ids.has(s.tq[2])) return null;
    return { f: s.f, t: s.t, p: s.p.slice(), sv: s.sv, sc: s.sc, v: s.v, al: s.al, tq: s.tq.slice(), b: s.b.slice(),
      q: s.q ? s.q.slice() : null, j };
  }
  // o estado de quem assiste, a partir do instantâneo do host. Serve para DESENHAR (e para prever a bola entre
  // instantâneos com as velocidades); não reassume a partida se o host sair.
  function aplicarInstantaneo(e, s, quadra) {
    s = validarInstantaneo(s, quadra || (e && e.quadra));
    if (!s) return e || null;
    if (!e) e = criarPartida({ times: { A: s.j.filter((r) => r[1] === 'A').map((r) => r[0]), B: s.j.filter((r) => r[1] === 'B').map((r) => r[0]) }, alvo: s.al, quadra });
    Object.assign(e, { fase: s.f, t: s.t, alvo: s.al, saque: s.sv, sacador: s.sc, vencedor: s.v, iniciou: e.iniciou || s.f !== 'preparando', espectador: true });
    e.placar.A = s.p[0]; e.placar.B = s.p[1];
    e.toques = { time: s.tq[0], n: s.tq[1], ultimo: s.tq[2] };
    const ordem = [], times = { A: [], B: [] };
    for (const r of s.j) {
      const j = e.jogadores[r[0]] || (e.jogadores[r[0]] = novoJogador(r[0], r[1]));
      Object.assign(j, { time: r[1], x: r[2], y: r[3], z: r[4], dir: r[5], estamina: r[6], anim: r[7], medidor: r[8] < 0 ? null : r[8] });
      ordem.push(r[0]); times[r[1]].push(r[0]);
    }
    for (const id of Object.keys(e.jogadores)) if (!ordem.includes(id)) delete e.jogadores[id];
    e.ordem = ordem; e.times = times;
    Object.assign(e.bola, { x: s.b[0], y: s.b[1], z: s.b[2], vx: s.b[3], vy: s.b[4], vz: s.b[5], modo: s.b[6] });
    e.queda = s.q ? { x: s.q[0], y: s.q[1], t: s.q[2] } : null;
    return e;
  }

  const API = Object.freeze({
    ASSIST, VERSAO, SPOTS: SB.SPOTS, ANIMS, FASES, MODOS_BOLA, GOLPES, MOTIVOS, VERDE, QUADRA, C,
    novaFila: SB.novaFila, ocuparSpot: SB.ocuparSpot, liberarSpot: SB.liberarSpot, passoFila: SB.passoFila, validarFila: SB.validarFila,
    criarPartida, passo, instantaneo, aplicarInstantaneo, validarEntrada, validarInstantaneo, ladoDe, dentro,
  });
  if (typeof window !== 'undefined') { const DL = window.DL || (window.DL = {}); DL.QuadraVoleiLogica = API; }
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})();
