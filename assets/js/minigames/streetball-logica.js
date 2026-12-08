/* Trivento Experience — STREETBALL da Praça Jovem: o motor (regras puras).
   Fila no chão ("got next": 6 spots, 3 por time), partida de meia quadra 1v1, 2v2 ou 3v3 até 11 (cestas de 1 e
   de 2 no padrão streetball), com ataque (corrida com estamina, dribles, shot meter, bandeja/enterrada, passe) e
   defesa (postura, toco, roubo, rebote).

   Sem DOM, sem rede, sem relógio e sem Math.random: o sorteio vem de um gerador semeado guardado no próprio
   estado, que é um objeto JSON simples. Só o host da sala roda passo(); os outros aplicam os instantâneos.
   Quem desenha e lê o teclado é minigames/streetball.js; quem transporta é online/streetball-rede.js.
   O contrato está na nota "streetball-contrato" do canvas.

   Coordenadas: a quadra local em px do mundo, meia quadra com a cesta no fundo NORTE:
     x de 0 a w (lateral), y de 0 (linha de fundo, atrás da cesta) a h (meio da quadra). */
(function () {
  'use strict';

  const VERSAO = 1;
  const SPOTS = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3'];
  const ANIMS = ['idle', 'run', 'idle_ball', 'run_ball', 'dribble_cross', 'dribble_spin', 'pass', 'shoot_jump', 'dunk_leap',
    'defense_stance', 'block_jump', 'desequilibrado'];
  const FASES = ['preparando', 'jogando', 'cesta', 'fim'];
  const MODOS_BOLA = ['dominada', 'passe', 'arremesso', 'solta'];
  const DRIBLES = ['cross', 'pernas', 'costas', 'giro'];
  const DIRS = ['up', 'down', 'left', 'right'];
  const VERDE = [0.78, 0.9];                 // a janela do "green release" no shot meter
  // meia quadra (y = 0 é a linha de fundo com a cesta; y = h é o meio da quadra)
  const QUADRA = { w: 128, h: 96, aro: { x: 64, y: 8 }, raio2: 46, garrafao: { w: 36, h: 38 } };
  // o aro e a tabela em 3D (relativos a quadra.aro): a bola bate no ferro e na tabela de verdade
  const ARO = { z: 30, r: 3.4, bolaR: 1.7, tabY: -3, tabW: 11, tabZ0: 26, tabZ1: 42 };
  const C = {
    raio: 4.5,               // metade do corpo (para a borda e para não ficar um dentro do outro)
    andar: 56, correr: 84, marcar: 46, marcarLado: 66,
    acel: 430, freio: 560,   // inércia: ninguém para nem arranca no seco
    estCorrer: 0.26, estDrible: 0.12, estBandeja: 0.25, regen: 0.18,
    medidor: 1.25, medidorMax: 1.15,
    passeV: 230, alcanceRoubo: 14, alcanceToco: 15, cdRoubo: 1.2, contestar: 18,
    gravBola: 220, gravPulo: 300, quique: 0.62, ferro: 0.5, tabela: 0.6,
    prepara: 1.5, cesta: 1.3,
  };
  const ID = /^[a-zA-Z0-9_-]{1,128}$/;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const r1 = (v) => Math.round(v * 10) / 10;
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  const dirDe = (dx, dy, antes) => (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6 ? antes : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
  const outro = (time) => (time === 'A' ? 'B' : 'A');
  // gerador semeado (mulberry32) guardado em e.rng: o mesmo estado e as mesmas entradas dão o mesmo jogo
  function rnd(e) {
    let t = (e.rng = (e.rng + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /* ------------------------------------------------------------------ */
  /* A fila no chão                                                      */
  /* ------------------------------------------------------------------ */
  function novaFila() {
    const spots = {};
    for (const s of SPOTS) spots[s] = null;
    return { spots, contagem: null, modo: null, chave: null };
  }
  function liberarSpot(f, id) {
    let achou = false;
    for (const s of SPOTS) if (f.spots[s] === id) { f.spots[s] = null; achou = true; }
    return achou;
  }
  function ocuparSpot(f, spot, id) {
    if (!SPOTS.includes(spot)) return { ok: false, motivo: 'spot' };
    if (typeof id !== 'string' || !ID.test(id)) return { ok: false, motivo: 'id' };
    if (f.spots[spot] === id) return { ok: true };
    if (f.spots[spot]) return { ok: false, motivo: 'ocupado' };
    liberarSpot(f, id);
    f.spots[spot] = id;
    return { ok: true };
  }
  const doTime = (f, t) => SPOTS.filter((s) => s[0] === t && f.spots[s]).map((s) => f.spots[s]);
  // só conta com os dois lados iguais (1x1, 2x2, 3x3); mudou quem está na fila, a contagem recomeça
  function passoFila(f, dt) {
    const A = doTime(f, 'A'), B = doTime(f, 'B'), ev = [];
    if (A.length === B.length && A.length >= 1) {
      const modo = A.length, chave = A.join(',') + '|' + B.join(',');
      if (f.chave !== chave) {
        f.modo = modo; f.chave = chave; f.contagem = modo === 3 ? 3 : 5;
        ev.push({ tipo: 'contagem', s: Math.ceil(f.contagem), modo });
        return ev;
      }
      const antes = Math.ceil(f.contagem);
      f.contagem -= dt;
      if (f.contagem <= 0) {
        for (const s of SPOTS) f.spots[s] = null;
        f.contagem = null; f.modo = null; f.chave = null;
        ev.push({ tipo: 'iniciar', modo, times: { A, B } });
      } else if (Math.ceil(f.contagem) !== antes) ev.push({ tipo: 'contagem', s: Math.ceil(f.contagem), modo });
    } else if (f.contagem !== null || f.chave !== null) {
      f.contagem = null; f.modo = null; f.chave = null;
      ev.push({ tipo: 'cancelada' });
    }
    return ev;
  }

  /* ------------------------------------------------------------------ */
  /* A partida                                                           */
  /* ------------------------------------------------------------------ */
  function quadraDe(q) {
    q = q || {};
    return { w: q.w || QUADRA.w, h: q.h || QUADRA.h, aro: Object.assign({}, QUADRA.aro, q.aro), raio2: q.raio2 || QUADRA.raio2,
      garrafao: Object.assign({}, QUADRA.garrafao, q.garrafao) };
  }
  function novoJogador(id, time) {
    return { id, time, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, dir: 'up', estamina: 1, anim: 'idle', animT: 0, medidor: null,
      cdRoubo: 0, travado: 0, ultimoRoubo: -9, cansado: false };
  }
  function criarPartida(op) {
    op = op || {};
    const times = op.times || {}, A = (times.A || []).slice(0, 3), B = (times.B || []).slice(0, 3);
    const e = {
      v: VERSAO, fase: 'preparando', faseT: C.prepara, t: 0, alvo: op.alvo === 21 ? 21 : 11,
      placar: { A: 0, B: 0 }, posse: 'A', limpar: false, vencedor: null, iniciou: false,
      rng: (op.seed >>> 0) || 1, quadra: quadraDe(op.quadra),
      bola: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, dono: null, modo: 'dominada' },
      jogadores: {}, ordem: [], prev: {},
    };
    for (const id of A) if (ID.test(id)) { e.jogadores[id] = novoJogador(id, 'A'); e.ordem.push(id); }
    for (const id of B) if (ID.test(id) && !e.jogadores[id]) { e.jogadores[id] = novoJogador(id, 'B'); e.ordem.push(id); }
    posicionar(e, 'A');
    return e;
  }
  const doTimeP = (e, t) => e.ordem.filter((id) => e.jogadores[id].time === t).map((id) => e.jogadores[id]);
  // o ataque no topo (fora da linha de 2), a defesa entre eles e a cesta; a bola com o primeiro do ataque
  function posicionar(e, ataque) {
    const q = e.quadra, LADO = [0, -0.27 * q.w, 0.27 * q.w];
    e.posse = ataque; e.limpar = false;
    doTimeP(e, ataque).forEach((j, i) => Object.assign(j, { x: q.w / 2 + LADO[i], y: q.h - 8 - (i ? 10 : 0), z: 0, vx: 0, vy: 0, vz: 0, dir: 'up', anim: 'idle_ball', animT: 0, medidor: null, travado: 0 }));
    doTimeP(e, outro(ataque)).forEach((j, i) => Object.assign(j, { x: q.w / 2 + LADO[i] * 0.85, y: q.h - 34 - (i ? 4 : 0), z: 0, vx: 0, vy: 0, vz: 0, dir: 'down', anim: 'defense_stance', animT: 0, medidor: null, travado: 0 }));
    const dono = doTimeP(e, ataque)[0];
    Object.assign(e.bola, { dono: dono ? dono.id : null, modo: 'dominada', vx: 0, vy: 0, vz: 0, z: 0 });
    if (dono) { e.bola.x = dono.x; e.bola.y = dono.y; }
  }
  const distAro = (e, x, y) => dist(x, y, e.quadra.aro.x, e.quadra.aro.y);
  const pontosDe = (e, x, y) => (distAro(e, x, y) > e.quadra.raio2 ? 2 : 1);
  // o defensor mais perto de j (ou null) e a distância
  function marcador(e, j) {
    let m = null, d = 1e9;
    for (const id of e.ordem) { const o = e.jogadores[id]; if (o.time === j.time) continue; const k = dist(o.x, o.y, j.x, j.y); if (k < d) { d = k; m = o; } }
    return { m, d };
  }
  // 0 (livre) a 1 (colado e em postura de defesa)
  function contestacao(e, j) {
    const { m, d } = marcador(e, j);
    if (!m || d >= C.contestar || m.travado > 0) return 0;
    return clamp(((C.contestar - d) / C.contestar) * (m.anim === 'defense_stance' || m.anim === 'block_jump' ? 1.3 : 0.8), 0, 1);
  }

  function entradaVazia() { return { mx: 0, my: 0, correr: false, arremesso: false, defesa: false, passe: false, toco: false, roubo: false, drible: null, alvoPasse: null }; }
  function validarEntrada(o) {
    if (!o || typeof o !== 'object') return null;
    const n = (v) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0), b = (v) => v === true;
    return { mx: n(o.mx), my: n(o.my), correr: b(o.correr), arremesso: b(o.arremesso), defesa: b(o.defesa), passe: b(o.passe),
      toco: b(o.toco), roubo: b(o.roubo), drible: DRIBLES.includes(o.drible) ? o.drible : null,
      alvoPasse: typeof o.alvoPasse === 'string' && ID.test(o.alvoPasse) ? o.alvoPasse : null,
      ...(o.passePicado === true ? { passePicado: true } : {}) };
  }

  function passo(e, entradas, dt) {
    const ev = [];
    if (!e || e.fase === 'fim') return ev;
    dt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    e.t += dt;
    entradas = entradas || {};
    const ins = {};
    for (const id of e.ordem) ins[id] = validarEntrada(entradas[id]) || entradaVazia();
    if (e.fase === 'preparando' || e.fase === 'cesta') {
      e.faseT -= dt;
      for (const id of e.ordem) { const j = e.jogadores[id]; pula(j, dt); j.animT -= dt; if (j.animT <= 0 && j.z <= 0) j.anim = j.id === e.bola.dono ? 'idle_ball' : j.time === e.posse ? 'idle' : 'defense_stance'; }
      if (e.bola.modo === 'dominada') segueDono(e);
      else soltaFisica(e, dt, ev);
      if (e.faseT <= 0) {
        if (e.fase === 'cesta') posicionar(e, e.posse);
        e.fase = 'jogando';
        if (!e.iniciou) { e.iniciou = true; ev.push({ tipo: 'inicio' }); }
      }
      guardaPrev(e, ins);
      return ev;
    }
    for (const id of e.ordem) jogador(e, e.jogadores[id], ins[id], e.prev[id] || entradaVazia(), dt, ev);
    separa(e);
    bola(e, dt, ev);
    if (e.limpar && e.bola.modo === 'dominada' && e.bola.dono) {
      const d = e.jogadores[e.bola.dono];
      if (d && d.time === e.posse && distAro(e, d.x, d.y) > e.quadra.raio2) e.limpar = false;
    }
    guardaPrev(e, ins);
    return ev;
  }
  function guardaPrev(e, ins) {
    for (const id of e.ordem) { const i = ins[id]; e.prev[id] = { arremesso: i.arremesso, passe: i.passe, toco: i.toco, roubo: i.roubo, drible: i.drible }; }
  }
  function pula(j, dt) {
    if (j.z <= 0 && j.vz <= 0) { j.z = 0; j.vz = 0; return; }
    j.z += j.vz * dt; j.vz -= C.gravPulo * dt;
    if (j.z <= 0) { j.z = 0; j.vz = 0; }
  }

  function jogador(e, j, inp, pr, dt, ev) {
    const q = e.quadra, b = e.bola;
    const aperta = (k) => inp[k] && !pr[k], solta = (k) => !inp[k] && pr[k];
    j.animT -= dt; j.cdRoubo -= dt;
    pula(j, dt);
    if (j.travado > 0) { j.travado -= dt; j.anim = 'desequilibrado'; j.medidor = null; freia(e, j, dt, 0, 0); return; }
    const comBola = b.dono === j.id && b.modo === 'dominada';
    const ocupado = j.animT > 0 && ['shoot_jump', 'dunk_leap', 'pass', 'block_jump'].includes(j.anim);
    // andar
    let mx = inp.mx, my = inp.my;
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    const anda = len > 0.05 && !ocupado && j.medidor === null && j.z <= 0;
    const marcando = !comBola && inp.defesa && j.time !== e.posse;
    // esgotou: só volta a correr com um quarto do fôlego
    if (j.estamina <= 0.02) j.cansado = true; else if (j.estamina >= 0.25) j.cansado = false;
    const correndo = anda && inp.correr && !j.cansado && !marcando;
    let vx = 0, vy = 0;
    if (anda) {
      if (marcando) { vx = mx * C.marcarLado; vy = my * C.marcar; }
      else { const v = (correndo ? C.correr : C.andar) * (comBola ? 0.94 : 1) * (j.cansado ? 0.85 : 1); vx = mx * v; vy = my * v; }
    }
    freia(e, j, dt, vx, vy);
    if (correndo) j.estamina = Math.max(0, j.estamina - C.estCorrer * dt);
    else if (!(j.animT > 0 && j.anim.indexOf('dribble') === 0)) j.estamina = Math.min(1, j.estamina + C.regen * dt);
    if (marcando) j.dir = dirDe(b.x - j.x, b.y - j.y, j.dir);
    else if (anda) j.dir = dirDe(vx, vy, j.dir);

    if (comBola) {
      // dribles
      if (inp.drible && inp.drible !== pr.drible && j.animT <= 0 && j.estamina >= 0.1 && j.medidor === null) drible(e, j, inp.drible, ev);
      // arremesso: segura e solta (shot meter); correndo no garrafão vira bandeja ou enterrada
      if (aperta('arremesso') && j.medidor === null && !ocupado) {
        if (e.limpar) ev.push({ tipo: 'limpar', time: j.time });
        else if (correndo && distAro(e, j.x, j.y) < q.garrafao.h * 0.75 && j.estamina >= 0.3) bandeja(e, j, ev);
        else j.medidor = 0;
      } else if (j.medidor !== null) {
        if (inp.arremesso && j.medidor < C.medidorMax) j.medidor = Math.min(C.medidorMax, j.medidor + C.medidor * dt);
        if (!inp.arremesso || j.medidor >= C.medidorMax) arremessa(e, j, j.medidor, ev);
      }
      if (b.dono === j.id && aperta('passe') && j.medidor === null && !ocupado) passa(e, j, inp.alvoPasse, ev, inp.passePicado);
      if (j.animT <= 0 && b.dono === j.id) j.anim = anda ? 'run_ball' : 'idle_ball';
      return;
    }
    j.medidor = null;
    if (aperta('toco') && j.z <= 0 && !ocupado) toco(e, j, ev);
    if (aperta('roubo') && j.cdRoubo <= 0 && !ocupado) rouba(e, j, ev);
    if (j.animT <= 0 && j.travado <= 0 && j.z <= 0) j.anim = marcando ? 'defense_stance' : anda ? 'run' : 'idle';
  }

  // inércia: a velocidade vai até o alvo com aceleração limitada (o tranco do drible passa do limite e cai)
  function freia(e, j, dt, tx, ty) {
    const q = e.quadra, dx = tx - (j.vx || 0), dy = ty - (j.vy || 0), d = Math.hypot(dx, dy);
    const a = (Math.hypot(tx, ty) > 1 ? C.acel : C.freio) * dt;
    if (d <= a) { j.vx = tx; j.vy = ty; } else { j.vx += (dx / d) * a; j.vy += (dy / d) * a; }
    if (j.z > 0) { j.vx *= 0.98; j.vy *= 0.98; }
    j.x += j.vx * dt; j.y += j.vy * dt;
    if (j.x < C.raio || j.x > q.w - C.raio) { j.x = clamp(j.x, C.raio, q.w - C.raio); j.vx = 0; }
    if (j.y < C.raio || j.y > q.h - C.raio) { j.y = clamp(j.y, C.raio, q.h - C.raio); j.vy = 0; }
  }

  // o drible: um tranco curto para o lado (ou um giro); o marcador colado pode cair ("ankle breaker")
  function drible(e, j, tipo, ev) {
    const q = e.quadra, giro = tipo === 'giro';
    j.anim = giro ? 'dribble_spin' : 'dribble_cross'; j.animT = giro ? 0.45 : 0.35;
    j.estamina = Math.max(0, j.estamina - C.estDrible * (giro ? 1.4 : 1));
    const { m, d } = marcador(e, j); // (quem estava marcando antes do tranco)
    // o tranco vai para o lado oposto ao do marcador (ou para o meio, sem marcador), e o giro também avança
    const lado = m && d < 24 ? (m.x > j.x ? -1 : 1) : (j.x < q.w / 2 ? 1 : -1), forca = giro ? 125 : tipo === 'cross' ? 120 : 100;
    j.vx = lado * forca; j.vy = giro ? -70 : (j.vy || 0) * 0.3;
    if (!m || d > 18 || m.travado > 0) return;
    // errou o tempo: tentou roubar agora há pouco ou estava fora de base
    let chance = 0.14 + (e.t - m.ultimoRoubo < 0.5 ? 0.45 : 0) + (m.anim === 'defense_stance' ? -0.06 : 0.08) + (giro ? 0.06 : 0);
    if (j.estamina < 0.2) chance *= 0.5;
    if (rnd(e) < chance) { m.travado = 0.9; m.anim = 'desequilibrado'; ev.push({ tipo: 'ankle', id: j.id, vitima: m.id }); }
  }

  function arremessa(e, j, m, ev) {
    const d = distAro(e, j.x, j.y), verde = m >= VERDE[0] && m <= VERDE[1], qual = verde ? 1 : Math.max(0, 1 - Math.abs(m - 0.84) * 2.2);
    const base = d < 14 ? 0.72 : d > e.quadra.raio2 ? 0.42 : 0.55, ct = contestacao(e, j);
    const p = verde ? 0.93 - 0.35 * ct : base * (0.45 + 0.55 * qual) * (1 - 0.55 * ct);
    lanca(e, j, { cai: rnd(e) < p, pontos: pontosDe(e, j.x, j.y), dur: 0.7 + d / 170, z0: 22, bloqueavel: 0.3, verde, enterrada: false });
    j.anim = 'shoot_jump'; j.animT = 0.55; j.vz = 95; j.medidor = null;
    ev.push({ tipo: 'arremesso', id: j.id, green: verde, dist: Math.round(d) });
  }
  function bandeja(e, j, ev) {
    const q = e.quadra, ct = contestacao(e, j), { d: dm } = marcador(e, j), enterrada = dm > 12 && j.estamina >= 0.5;
    j.estamina = Math.max(0, j.estamina - C.estBandeja);
    // a passada: ele avança rumo ao aro (com inércia) e solta a bola no alto
    const ax = q.aro.x - j.x, ay = q.aro.y + 7 - j.y, L = Math.hypot(ax, ay) || 1;
    j.vx = (ax / L) * 90; j.vy = (ay / L) * 90;
    j.dir = 'up';
    lanca(e, j, { cai: rnd(e) < (enterrada ? 0.96 : 0.78 - 0.4 * ct), pontos: 1, dur: enterrada ? 0.32 : 0.5, z0: 26, bloqueavel: 0.25, verde: false, enterrada });
    j.anim = enterrada ? 'dunk_leap' : 'shoot_jump'; j.animT = 0.6; j.vz = enterrada ? 150 : 110;
    ev.push({ tipo: 'arremesso', id: j.id, green: false, dist: Math.round(distAro(e, j.x, j.y)), bandeja: true, enterrada });
  }
  // o arremesso é balístico: mira um ponto no plano do aro (no centro se "cai", no ferro/tabela se não) e
  // a física decide o resto (o ferro pode cuspir um tiro bom ou deixar cair um torto)
  function lanca(e, j, o) {
    const b = e.bola, a = e.quadra.aro;
    let ex = 0, ey = 0;
    if (o.enterrada && o.cai) { ex = 0; ey = 0.3; }
    else {
      const ang = rnd(e) * Math.PI * 2;
      const raio = o.cai ? rnd(e) * 0.9 : ARO.r + 0.9 + rnd(e) * 1.8;
      ex = Math.cos(ang) * raio; ey = Math.sin(ang) * raio * 1.2; // erro mais na profundidade (curto/longo)
    }
    const de = [j.x, j.y - 1, o.z0 + j.z], alvo = [a.x + ex, a.y + ey, ARO.z + 0.5], T = o.dur;
    Object.assign(b, { modo: 'arremesso', dono: null, atirador: j.id, time: j.time, t: 0, dur: T, cai: o.cai, pontos: o.pontos,
      bloqueavel: o.bloqueavel, verde: o.verde, enterrada: o.enterrada, marcou: false, ferro: false, x: de[0], y: de[1], z: de[2],
      vx: (alvo[0] - de[0]) / T, vy: (alvo[1] - de[1]) / T, vz: (alvo[2] - de[2] + 0.5 * C.gravBola * T * T) / T });
  }

  function passa(e, j, alvoId, ev, picado) {
    const comp = doTimeP(e, j.time).filter((o) => o.id !== j.id);
    if (!comp.length) return;
    let alvo = comp.find((o) => o.id === alvoId);
    if (!alvo) alvo = comp.slice().sort((a, c) => dist(a.x, a.y, j.x, j.y) - dist(c.x, c.y, j.x, j.y))[0];
    const b = e.bola;
    // quem está no caminho pode cortar (mais fácil para quem está marcando)
    let corta = null, uCorta = 0;
    for (const id of e.ordem) {
      const o = e.jogadores[id];
      if (o.time === j.time || o.travado > 0) continue;
      const dx = alvo.x - j.x, dy = alvo.y - j.y, L2 = dx * dx + dy * dy || 1, u = clamp(((o.x - j.x) * dx + (o.y - j.y) * dy) / L2, 0, 1);
      const d = dist(o.x, o.y, j.x + dx * u, j.y + dy * u);
      if (d < 7 && u > 0.1 && u < 0.95 && rnd(e) < (o.anim === 'defense_stance' ? 0.5 : 0.3)) { corta = o.id; uCorta = u; break; }
    }
    Object.assign(b, { modo: 'passe', dono: null, de: [j.x, j.y, 14], para: alvo.id, corta, uCorta, t: 0, z: 14, time: j.time, picado: !!picado });
    j.anim = 'pass'; j.animT = 0.3; j.dir = dirDe(alvo.x - j.x, alvo.y - j.y, j.dir);
    ev.push({ tipo: 'passe', de: j.id, para: alvo.id });
  }

  function toco(e, j, ev) {
    const b = e.bola;
    j.anim = 'block_jump'; j.animT = 0.5; j.vz = 120;
    if (b.modo !== 'arremesso' || b.time === j.time || b.t > b.bloqueavel) return;
    const at = e.jogadores[b.atirador];
    if (!at || dist(at.x, at.y, j.x, j.y) > C.alcanceToco) return;
    const chance = b.enterrada ? 0.35 : b.verde ? 0.3 : 0.6;
    if (rnd(e) >= chance) return;
    Object.assign(b, { modo: 'solta', dono: null, vx: (j.x < at.x ? -1 : 1) * (30 + rnd(e) * 30), vy: 35 + rnd(e) * 30, vz: 30 });
    ev.push({ tipo: 'toco', id: j.id, de: at.id });
  }
  function rouba(e, j, ev) {
    const b = e.bola;
    j.cdRoubo = C.cdRoubo; j.ultimoRoubo = e.t;
    if (b.modo !== 'dominada' || !b.dono) return;
    const d = e.jogadores[b.dono];
    if (!d || d.time === j.time || dist(d.x, d.y, j.x, j.y) > C.alcanceRoubo) { j.travado = 0.35; return; }
    const chance = 0.28 + (d.animT > 0 && d.anim.indexOf('dribble') === 0 ? 0.15 : 0) - (d.medidor !== null ? 0 : 0.05);
    if (rnd(e) < chance) {
      d.medidor = null;
      trocaPosse(e, j, ev);
      ev.push({ tipo: 'roubo', id: j.id, de: d.id });
    } else j.travado = 0.35; // errou e ficou fora de posição
  }
  // a bola fica com j; se mudou de time, ele precisa "limpar" (levar para fora da linha de 2)
  function trocaPosse(e, j, ev) {
    const b = e.bola;
    Object.assign(b, { dono: j.id, modo: 'dominada', vx: 0, vy: 0, vz: 0 });
    if (j.time !== e.posse) { e.posse = j.time; e.limpar = true; ev.push({ tipo: 'limpar', time: j.time }); }
  }

  function segueDono(e) {
    const b = e.bola, j = e.jogadores[b.dono];
    if (!j) return;
    const corre = j.anim === 'run_ball', lado = j.dir === 'left' ? -3 : j.dir === 'right' ? 3 : 2;
    b.x = j.x + lado; b.y = j.y + 1;
    b.z = j.medidor !== null ? 18 + j.z : Math.abs(Math.sin(e.t * (corre ? 12 : 8))) * (corre ? 10 : 9);
  }
  // a bola no ar: gravidade, chão (quica e perde força), alambrado, ferro (toro), tabela e a cesta
  // (desce pelo plano do aro por dentro). Sub-passos para não atravessar o ferro.
  function soltaFisica(e, dt, ev) {
    const b = e.bola, n = 3, h = dt / n;
    for (let i = 0; i < n; i++) passoBola(e, b, h, ev);
  }
  function passoBola(e, b, dt, ev) {
    const q = e.quadra, a = q.aro, R = ARO.r, rb = ARO.bolaR;
    const zAntes = b.z;
    b.vz -= C.gravBola * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    // chão
    if (b.z <= 0) {
      b.z = 0;
      if (b.vz < -14) { b.vz = -b.vz * C.quique; b.vx *= 0.86; b.vy *= 0.86; }
      else { b.vz = 0; const f = Math.max(0, 1 - 2.2 * dt); b.vx *= f; b.vy *= f; }
    }
    // alambrado (a bola não sai da meia quadra)
    if (b.x < 2 || b.x > q.w - 2) { b.x = clamp(b.x, 2, q.w - 2); b.vx = -b.vx * 0.6; }
    if (b.y < 2 || b.y > q.h - 2) { b.y = clamp(b.y, 2, q.h - 2); b.vy = -b.vy * 0.6; }
    // tabela: plano em y = aro.y + tabY, de frente para a quadra
    const ty = a.y + ARO.tabY;
    if (b.y - rb < ty && b.y > ty - 4 && b.vy < 0 && Math.abs(b.x - a.x) < ARO.tabW && b.z > ARO.tabZ0 && b.z < ARO.tabZ1) {
      b.y = ty + rb; b.vy = -b.vy * C.tabela; b.vx *= 0.9;
    }
    // ferro: o ponto do círculo do aro mais perto da bola
    const hx = b.x - a.x, hy = b.y - a.y, hd = Math.hypot(hx, hy);
    if (Math.abs(b.z - ARO.z) < rb + 1 && Math.abs(hd - R) < rb + 1) {
      const ux = hd > 1e-6 ? hx / hd : 1, uy = hd > 1e-6 ? hy / hd : 0;
      const cx = a.x + ux * R, cy = a.y + uy * R;
      let nx = b.x - cx, ny = b.y - cy, nz = b.z - ARO.z;
      const d = Math.hypot(nx, ny, nz);
      if (d < rb && d > 1e-6) {
        nx /= d; ny /= d; nz /= d;
        b.x = cx + nx * rb; b.y = cy + ny * rb; b.z = ARO.z + nz * rb;
        const vn = b.vx * nx + b.vy * ny + b.vz * nz;
        if (vn < 0) {
          b.vx -= (1 + C.ferro) * vn * nx; b.vy -= (1 + C.ferro) * vn * ny; b.vz -= (1 + C.ferro) * vn * nz;
          b.vx *= 0.92; b.vy *= 0.92;
          if (ev && b.modo === 'arremesso' && !b.ferro) { b.ferro = true; ev.push({ tipo: 'ferro', id: b.atirador }); }
        }
      }
    }
    // cesta: desceu pelo plano do aro por dentro
    if (zAntes >= ARO.z && b.z < ARO.z && b.vz < 0 && Math.hypot(b.x - a.x, b.y - a.y) < R - 0.4) {
      if (b.modo === 'arremesso' && !b.marcou) marcaCesta(e, b, ev);
      // a rede segura a bola: cai quase reto
      b.vx *= 0.25; b.vy *= 0.25; b.vz = Math.max(b.vz * 0.5, -30);
    }
  }
  function marcaCesta(e, b, ev) {
    b.marcou = true;
    e.placar[b.time] += b.pontos;
    if (ev) ev.push({ tipo: 'cesta', id: b.atirador, time: b.time, pontos: b.pontos, enterrada: !!b.enterrada });
    b.modo = 'solta';
    if (e.placar[b.time] >= e.alvo) { e.fase = 'fim'; e.vencedor = b.time; if (ev) ev.push({ tipo: 'fim', vencedor: b.time }); return; }
    e.fase = 'cesta'; e.faseT = C.cesta; e.posse = outro(b.time); e.limpar = false;
  }
  function bola(e, dt, ev) {
    const b = e.bola, q = e.quadra;
    if (b.modo === 'dominada') { if (b.dono) segueDono(e); return; }
    if (b.modo === 'arremesso') {
      b.t += dt;
      soltaFisica(e, dt, ev);
      if (b.modo !== 'arremesso') return; // caiu: marcaCesta já trocou o modo
      // errou: já desceu abaixo do aro (ou demorou demais no ferro) sem entrar -> rebote
      if ((b.vz < 0 && b.z < ARO.z - 5 && b.t > b.dur * 0.5) || b.t > b.dur + 2.5) {
        b.modo = 'solta';
        ev.push({ tipo: 'errou', id: b.atirador });
      }
      return;
    }
    if (b.modo === 'passe') {
      const alvo = e.jogadores[b.para];
      if (!alvo) { Object.assign(b, { modo: 'solta', vx: 0, vy: 0, vz: 0 }); return; }
      const L = dist(b.de[0], b.de[1], alvo.x, alvo.y) || 1;
      b.t += dt;
      const u = clamp((b.t * C.passeV) / L, 0, 1);
      b.x = lerp(b.de[0], alvo.x, u); b.y = lerp(b.de[1], alvo.y, u);
      b.z = b.picado ? 2 + 12 * Math.abs(2 * u - 1) : 14;
      if (b.corta && u >= b.uCorta) {
        const o = e.jogadores[b.corta];
        if (o) { trocaPosse(e, o, ev); ev.push({ tipo: 'interceptado', id: o.id, de: b.para }); return; }
      }
      if (u >= 1) Object.assign(b, { modo: 'dominada', dono: alvo.id });
      return;
    }
    // solta: quica; quem chega pega (pulando alcança mais alto e mais longe: o rebote)
    soltaFisica(e, dt, ev);
    let pega = null, melhor = 1e9;
    for (const id of e.ordem) {
      const j = e.jogadores[id];
      if (j.travado > 0) continue;
      const pulando = j.anim === 'block_jump' && j.animT > 0, alc = pulando ? 13 : 9, alt = pulando ? 26 + j.z : 12;
      const d = dist(j.x, j.y, b.x, b.y);
      if (d < alc && b.z < alt && d < melhor) { melhor = d; pega = j; }
    }
    if (pega) {
      const def = pega.time !== e.posse;
      trocaPosse(e, pega, ev);
      ev.push({ tipo: 'rebote', id: pega.id, defensivo: def });
    }
  }
  // ninguém fica dentro do outro (empurra os dois, na ordem fixa)
  function separa(e) {
    const q = e.quadra, min = C.raio * 2;
    for (let i = 0; i < e.ordem.length; i++) for (let k = i + 1; k < e.ordem.length; k++) {
      const a = e.jogadores[e.ordem[i]], c = e.jogadores[e.ordem[k]];
      let dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy);
      if (d >= min) continue;
      let pen = min - d;
      if (d < 1e-6) { dx = 1; dy = 0; d = 1; pen = min; } // no mesmo ponto: separa pela distância inteira
      // contato: quem está em postura de defesa (ou parado) segura a posição; quem vem correndo é que desvia
      const firme = (j) => (j.anim === 'defense_stance' ? 3 : 1) * (Math.hypot(j.vx || 0, j.vy || 0) < 8 ? 1.5 : 1);
      const fa = firme(a), fc = firme(c), ka = fc / (fa + fc), kc = fa / (fa + fc), p = pen;
      a.x = clamp(a.x - (dx / d) * p * ka, C.raio, q.w - C.raio); a.y = clamp(a.y - (dy / d) * p * ka, C.raio, q.h - C.raio);
      c.x = clamp(c.x + (dx / d) * p * kc, C.raio, q.w - C.raio); c.y = clamp(c.y + (dy / d) * p * kc, C.raio, q.h - C.raio);
      // e perdem a velocidade de encontro
      const nx = dx / d, ny = dy / d, rel = ((c.vx || 0) - (a.vx || 0)) * nx + ((c.vy || 0) - (a.vy || 0)) * ny;
      if (rel < 0) { a.vx += nx * rel * ka; a.vy += ny * rel * ka; c.vx -= nx * rel * kc; c.vy -= ny * rel * kc; }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Rede: o instantâneo compacto e a validação                          */
  /* ------------------------------------------------------------------ */
  function instantaneo(e) {
    const b = e.bola;
    return { f: e.fase, t: r1(e.t), p: [e.placar.A, e.placar.B], ps: e.posse, l: e.limpar ? 1 : 0, v: e.vencedor, al: e.alvo,
      b: [r1(b.x), r1(b.y), r1(b.z), b.dono || null, b.modo],
      j: e.ordem.map((id) => { const j = e.jogadores[id]; return [id, j.time, r1(j.x), r1(j.y), r1(j.z), j.dir, Math.round(j.estamina * 100) / 100, j.anim, j.medidor === null ? -1 : Math.round(j.medidor * 100) / 100]; }) };
  }
  const num = (v, lim) => Number.isFinite(v) && Math.abs(v) <= (lim || 10000);
  const entre = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;
  const Z_MAX = 80; // o mais alto que a bola ou um pulo chegam (com folga)
  // o instantâneo vindo da rede: times iguais (1, 2 ou 3 de cada lado), tudo dentro da quadra
  function validarInstantaneo(s, quadra) {
    const q = quadraDe(quadra);
    if (!s || typeof s !== 'object' || !FASES.includes(s.f) || !entre(s.t, 0, 1e6) || !Array.isArray(s.p) || s.p.length !== 2 ||
      !s.p.every((v) => Number.isInteger(v) && v >= 0 && v <= 40) || !['A', 'B'].includes(s.ps) || (s.v !== null && !['A', 'B'].includes(s.v)) ||
      (s.l !== 0 && s.l !== 1) || ![11, 21].includes(s.al) || !Array.isArray(s.b) || s.b.length !== 5 ||
      !entre(s.b[0], -2, q.w + 2) || !entre(s.b[1], -2, q.h + 2) || !entre(s.b[2], 0, Z_MAX) ||
      !(s.b[3] === null || (typeof s.b[3] === 'string' && ID.test(s.b[3]))) || !MODOS_BOLA.includes(s.b[4]) ||
      !Array.isArray(s.j) || ![2, 4, 6].includes(s.j.length)) return null;
    const ids = new Set(), j = [], n = { A: 0, B: 0 };
    for (const r of s.j) {
      if (!Array.isArray(r) || r.length !== 9 || typeof r[0] !== 'string' || !ID.test(r[0]) || ids.has(r[0]) || !['A', 'B'].includes(r[1]) ||
        !entre(r[2], 0, q.w) || !entre(r[3], 0, q.h) || !entre(r[4], 0, Z_MAX) || !DIRS.includes(r[5]) || !entre(r[6], 0, 1) ||
        !ANIMS.includes(r[7]) || !(r[8] === -1 || entre(r[8], 0, C.medidorMax))) return null;
      ids.add(r[0]); n[r[1]]++; j.push(r.slice());
    }
    if (n.A !== n.B) return null;
    if (s.b[3] !== null && !ids.has(s.b[3])) return null;
    if (s.b[4] === 'dominada' && s.b[3] === null) return null;
    return { f: s.f, t: s.t, p: s.p.slice(), ps: s.ps, l: s.l, v: s.v, al: s.al, b: s.b.slice(), j };
  }
  // o estado de quem assiste (clientes e espectadores), a partir do instantâneo do host. Serve para DESENHAR:
  // a bola fica no modo que o host mandou (arremesso/passe/solta), para a animação e o zoom do tiro.
  // O instantâneo compacto não carrega a física exata (alvo do tiro, velocidades, sorteio): se o host sair,
  // não dá para reassumir a partida a partir daqui; o runtime cancela a partida.
  function aplicarInstantaneo(e, s, quadra) {
    s = validarInstantaneo(s, quadra || (e && e.quadra));
    if (!s) return e || null;
    if (!e) e = criarPartida({ times: { A: s.j.filter((r) => r[1] === 'A').map((r) => r[0]), B: s.j.filter((r) => r[1] === 'B').map((r) => r[0]) }, alvo: s.al, quadra });
    Object.assign(e, { fase: s.f, t: s.t, alvo: s.al, posse: s.ps, limpar: !!s.l, vencedor: s.v, iniciou: e.iniciou || s.f !== 'preparando', espectador: true });
    e.placar.A = s.p[0]; e.placar.B = s.p[1];
    const ordem = [];
    for (const r of s.j) {
      const j = e.jogadores[r[0]] || (e.jogadores[r[0]] = novoJogador(r[0], r[1]));
      Object.assign(j, { time: r[1], x: r[2], y: r[3], z: r[4], dir: r[5], estamina: r[6], anim: r[7], medidor: r[8] < 0 ? null : r[8] });
      ordem.push(r[0]);
    }
    for (const id of Object.keys(e.jogadores)) if (!ordem.includes(id)) delete e.jogadores[id];
    e.ordem = ordem;
    Object.assign(e.bola, { x: s.b[0], y: s.b[1], z: s.b[2], dono: s.b[3], modo: s.b[4] });
    return e;
  }
  function validarFila(o) {
    if (!o || typeof o !== 'object' || !o.spots || typeof o.spots !== 'object') return null;
    const f = novaFila(), vistos = new Set();
    for (const s of SPOTS) {
      const id = o.spots[s];
      if (id === null || id === undefined) continue;
      if (typeof id !== 'string' || !ID.test(id) || vistos.has(id)) return null;
      vistos.add(id); f.spots[s] = id;
    }
    if (o.contagem !== null && o.contagem !== undefined) { if (!num(o.contagem, 10) || o.contagem < 0) return null; f.contagem = o.contagem; }
    if (o.modo !== null && o.modo !== undefined) { if (![1, 2, 3].includes(o.modo)) return null; f.modo = o.modo; }
    return f;
  }

  const API = Object.freeze({
    VERSAO, SPOTS, ANIMS, FASES, VERDE, QUADRA, ARO, C,
    novaFila, ocuparSpot, liberarSpot, passoFila,
    criarPartida, passo, instantaneo, aplicarInstantaneo, validarEntrada, validarInstantaneo, validarFila,
    distAro, pontosDe,
  });
  if (typeof window !== 'undefined') { const DL = window.DL || (window.DL = {}); DL.StreetballLogica = API; }
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})();
