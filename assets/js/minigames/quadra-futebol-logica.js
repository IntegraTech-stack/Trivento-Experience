/* Trivento Experience — FUTEBOL SOCIETY da Praça Jovem: o motor (regras puras).
   Mesma fila no chão do basquete ("got next": 6 spots, reaproveitada de DL.StreetballLogica), partida 1v1, 2v2
   ou 3v3 de linha, com goleiros automáticos nos dois gols. Vence quem fizer `alvo` gols primeiro ou quem estiver
   na frente no fim do relógio; empate no tempo vira gol de ouro. Sem lateral nem escanteio: a bola rebate no
   alambrado e nas traves.

   Com a bola: condução (correr adianta a bola e gasta estamina), corte seco e elástico, passe rasteiro,
   lançamento por cima, chute com medidor (rápido = colocado rasteiro, verde = potente no ângulo, demais = isolado).
   Sem a bola: contenção, bote em pé e carrinho.

   Sem DOM, sem rede, sem relógio e sem Math.random: o sorteio vem de um gerador semeado guardado no próprio
   estado, que é um objeto JSON simples. Só o host da sala roda passo(); os outros aplicam os instantâneos.
   Quem desenha e lê o teclado é minigames/quadra-futebol.js; quem transporta é online/quadra-futebol-rede.js.
   O contrato está na nota "quadra-futebol-contrato" do canvas.

   Coordenadas: o campo inteiro em px do mundo. x de 0 a w, y de 0 (fundo NORTE, gol do time A) a h (fundo SUL,
   gol do time B). z é a altura. */
(function () {
  'use strict';

  const SB = typeof module !== 'undefined' && module.exports && typeof require === 'function'
    ? require('./streetball-logica.js')
    : (typeof window !== 'undefined' && window.DL && window.DL.StreetballLogica);
  if (!SB) throw new Error('quadra-futebol-logica: carregue streetball-logica.js antes');

  const VERSAO = 1;
  const ANIMS = ['idle', 'run', 'run_dribble_ball', 'skill_move_spin', 'pass_kick', 'power_shot', 'standing_tackle', 'slide_tackle', 'defense_stance', 'caido'];
  const GK_ANIMS = ['gk_idle', 'gk_dive', 'gk_hold'];
  const FASES = ['preparando', 'jogando', 'gol', 'fim'];
  const MODOS_BOLA = ['dominada', 'solta', 'goleiro'];
  const DIRS = ['up', 'down', 'left', 'right'];
  const VERDE = [0.72, 0.88];
  const QUADRA = { w: 112, h: 208, gol: { x: 56, meia: 19, altura: 12, fundo: 10 }, area: { meia: 34, prof: 26 } };
  const C = {
    raio: 4, borda: 3,
    andar: 44, correr: 66, conduzir: 40, conduzirCorrendo: 60, conter: 0.75,
    estCorrer: 0.22, estDrible: 0.1, estCarrinho: 0.3, regen: 0.18, estMin: 0.12,
    pe: 5, peCorrendo: 9, pega: 6, pegaConter: 9, pegaAlto: 7, cdPega: 0.3, roubaCorrendo: 1.5,
    medidor: 0.9, medidorMax: 1.15, rapido: 0.35, isolado: 1.0,
    chuteColocado: 125, chuteForte: 195, chuteMedio: 150, passeV: 140, lancarV: 95,
    grav: 220, atrito: 1.5, quique: 0.45, parede: 0.7,
    drible: 0.35, cdDrible: 0.8, desloca: 11, ankle: 0.5, alcanceAnkle: 14,
    bote: 0.3, alcanceBote: 11, cdBote: 0.9, carrinhoV: 125, carrinhoT: 0.35, caido: 0.8, alcanceCarrinho: 8,
    gkV: 58, gkLinha: 6, gkAlcance: 16, gkDecide: 34, gkSegura: 1.0, gkPega: 8,
    prepara: 1.5, gol: 2.2, zMaxBola: 120,
  };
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

  function quadraDe(q) {
    q = q || {};
    const w = q.w > 0 ? q.w : QUADRA.w, h = q.h > 0 ? q.h : QUADRA.h, g = Object.assign({}, QUADRA.gol, q.gol);
    if (!q.gol || !(q.gol.x > 0)) g.x = w / 2;
    return { w, h, gol: g, area: Object.assign({}, QUADRA.area, q.area) };
  }
  // o gol que cada time DEFENDE: y da linha e para onde fica o fundo da rede
  const golDe = (e, time) => (time === 'A' ? { y: 0, out: -1 } : { y: e.quadra.h, out: 1 });
  // o gol que cada time ATACA
  const alvoDe = (e, time) => golDe(e, outro(time));

  /* ------------------------------------------------------------------ */
  /* Partida                                                             */
  /* ------------------------------------------------------------------ */
  function novoJogador(id, time) {
    return { id, time, x: 0, y: 0, z: 0, fx: 0, fy: time === 'A' ? 1 : -1, dir: time === 'A' ? 'down' : 'up', estamina: 1,
      anim: 'idle', animT: 0, medidor: null, mira: null, cdPega: 0, cdDrible: 0, cdBote: 0, imune: 0, travado: 0,
      carrinho: 0, correndo: false };
  }
  function novoGoleiro(e, time) {
    const g = golDe(e, time);
    return { x: e.quadra.gol.x, y: g.y - g.out * C.gkLinha, z: 0, anim: 'gk_idle', animT: 0, segura: false };
  }
  function criarPartida(op) {
    op = op || {};
    const times = op.times || {};
    const e = {
      v: VERSAO, fase: 'preparando', faseT: C.prepara, t: 0,
      duracao: Number.isFinite(op.duracao) && op.duracao >= 30 && op.duracao <= 600 ? op.duracao : 180,
      alvo: Number.isInteger(op.alvo) && op.alvo >= 1 && op.alvo <= 20 ? op.alvo : 5,
      placar: { A: 0, B: 0 }, saida: 'A', vencedor: null, iniciou: false, ouro: false,
      rng: (op.seed >>> 0) || 1, quadra: quadraDe(op.quadra),
      bola: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, dono: null, modo: 'dominada', ultimo: null, chute: null },
      goleiros: {}, jogadores: {}, ordem: [], times: { A: [], B: [] }, prev: {},
    };
    e.relogio = e.duracao;
    for (const t of ['A', 'B']) for (const id of (times[t] || []).slice(0, 3)) {
      if (typeof id !== 'string' || !ID.test(id) || e.jogadores[id]) continue;
      e.jogadores[id] = novoJogador(id, t); e.ordem.push(id); e.times[t].push(id);
    }
    posicionar(e, 'A');
    return e;
  }
  // saída de bola: cada time no seu campo; quem sai fica no círculo central com a bola
  function posicionar(e, saida) {
    const q = e.quadra, meio = q.h / 2;
    e.saida = saida;
    for (const t of ['A', 'B']) {
      const s = t === 'A' ? -1 : 1, ids = e.times[t];
      const CASAS = t === saida ? [[0, 4], [-30, 22], [30, 22]] : [[0, 30], [-32, 40], [32, 40]];
      ids.forEach((id, i) => {
        const j = e.jogadores[id], c = CASAS[i];
        Object.assign(j, { x: q.w / 2 + c[0], y: meio + s * c[1], z: 0, fx: 0, fy: -s, dir: t === 'A' ? 'down' : 'up', anim: 'idle', animT: 0,
          medidor: null, mira: null, cdPega: 0, cdDrible: 0, cdBote: 0, imune: 0, travado: 0, carrinho: 0 });
      });
    }
    e.goleiros = { A: novoGoleiro(e, 'A'), B: novoGoleiro(e, 'B') };
    const dono = e.jogadores[e.times[saida][0]];
    Object.assign(e.bola, { vx: 0, vy: 0, vz: 0, z: 0, dono: dono ? dono.id : null, modo: dono ? 'dominada' : 'solta', ultimo: dono ? dono.id : null, chute: null });
    if (dono) segueDono(e); else { e.bola.x = q.w / 2; e.bola.y = meio; }
  }

  function entradaVazia() { return { mx: 0, my: 0, correr: false, chute: false, passe: false, lancar: false, corte: false, elastico: false, conter: false }; }
  function validarEntrada(o) {
    if (!o || typeof o !== 'object') return null;
    const n = (v) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0), b = (v) => v === true;
    return { mx: n(o.mx), my: n(o.my), correr: b(o.correr), chute: b(o.chute), passe: b(o.passe), lancar: b(o.lancar),
      corte: b(o.corte), elastico: b(o.elastico), conter: b(o.conter) };
  }

  function passo(e, entradas, dt) {
    const ev = [];
    if (!e || e.fase === 'fim') return ev;
    dt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    e.t += dt;
    entradas = entradas || {};
    const ins = {};
    for (const id of e.ordem) ins[id] = validarEntrada(entradas[id]) || entradaVazia();
    if (e.fase === 'preparando' || e.fase === 'gol') {
      e.faseT -= dt;
      for (const id of e.ordem) { const j = e.jogadores[id]; j.animT -= dt; if (j.animT <= 0) j.anim = 'idle'; }
      if (e.bola.modo === 'solta') fisica(e, dt, null);
      if (e.faseT <= 0) {
        if (e.fase === 'gol') posicionar(e, e.saida);
        e.fase = 'jogando';
        if (!e.iniciou) { e.iniciou = true; ev.push({ tipo: 'inicio' }); }
      }
      guardaPrev(e, ins);
      return ev;
    }
    if (!e.ouro) {
      e.relogio = Math.max(0, e.relogio - dt);
      if (e.relogio <= 0) {
        if (e.placar.A !== e.placar.B) { fim(e, e.placar.A > e.placar.B ? 'A' : 'B', ev); return ev; }
        e.ouro = true; ev.push({ tipo: 'ouro' });
      }
    }
    for (const id of e.ordem) jogador(e, e.jogadores[id], ins[id], e.prev[id] || entradaVazia(), dt, ev);
    separa(e);
    bola(e, dt, ev);
    if (e.fase === 'jogando') for (const t of ['A', 'B']) goleiro(e, t, dt, ev);
    guardaPrev(e, ins);
    return ev;
  }
  function guardaPrev(e, ins) {
    for (const id of e.ordem) { const i = ins[id]; e.prev[id] = { chute: i.chute, passe: i.passe, lancar: i.lancar, corte: i.corte, elastico: i.elastico }; }
  }
  function fim(e, time, ev) {
    e.fase = 'fim'; e.vencedor = time;
    ev.push({ tipo: 'fim', vencedor: time });
  }

  /* ------------------------------------------------------------------ */
  /* Jogadores                                                           */
  /* ------------------------------------------------------------------ */
  function move(e, j, dx, dy) {
    const q = e.quadra;
    j.x = clamp(j.x + dx, C.borda, q.w - C.borda); j.y = clamp(j.y + dy, C.borda, q.h - C.borda);
  }
  function jogador(e, j, inp, pr, dt, ev) {
    const aperta = (k) => inp[k] && !pr[k];
    j.animT -= dt;
    for (const k of ['cdPega', 'cdDrible', 'cdBote', 'imune', 'travado']) j[k] = Math.max(0, j[k] - dt);
    const comBola = e.bola.modo === 'dominada' && e.bola.dono === j.id;
    if (j.carrinho > 0) {   // deslizando: segue na direção do bote e tenta tirar a bola
      j.carrinho -= dt;
      move(e, j, j.fx * C.carrinhoV * dt, j.fy * C.carrinhoV * dt);
      if (tentaCarrinho(e, j, ev)) { j.carrinho = 0; j.travado = 0.3; j.animT = 0.3; }
      else if (j.carrinho <= 0) { j.travado = C.caido; j.anim = 'caido'; j.animT = C.caido; }
      return;
    }
    if (j.travado > 0) { if (j.animT <= 0 && j.anim !== 'caido') j.anim = 'idle'; j.medidor = null; j.mira = null; return; }
    // direção e velocidade
    const anda = Math.hypot(inp.mx, inp.my) > 0.05, k = Math.hypot(inp.mx, inp.my) > 1 ? 1 / Math.hypot(inp.mx, inp.my) : 1;
    const corre = inp.correr && anda && j.estamina > C.estMin && j.medidor === null;
    let vel = comBola ? (corre ? C.conduzirCorrendo : C.conduzir) : corre ? C.correr : C.andar;
    if (inp.conter && !comBola) vel *= C.conter;
    if (j.medidor !== null) vel *= 0.4;
    if (corre) j.estamina = Math.max(0, j.estamina - C.estCorrer * dt); else j.estamina = Math.min(1, j.estamina + C.regen * dt);
    j.correndo = corre;
    if (anda) { const d = Math.hypot(inp.mx, inp.my); j.fx = inp.mx / d; j.fy = inp.my / d; j.dir = dirDe(inp.mx, inp.my, j.dir); }
    move(e, j, inp.mx * k * vel * dt, inp.my * k * vel * dt);
    if (inp.conter && !comBola) {   // contenção: de frente para quem tem a bola
      const d = e.jogadores[e.bola.dono];
      if (d && d.time !== j.time) { const dx = d.x - j.x, dy = d.y - j.y, n = Math.hypot(dx, dy) || 1; j.fx = dx / n; j.fy = dy / n; j.dir = dirDe(dx, dy, j.dir); }
    }
    const animBase = comBola ? (anda ? 'run_dribble_ball' : 'idle') : inp.conter ? 'defense_stance' : anda ? 'run' : 'idle';
    if (j.animT <= 0) j.anim = animBase;

    if (comBola) {
      // chute: segura enche o medidor; solta chuta
      if (inp.chute) {
        j.medidor = j.medidor === null ? 0 : Math.min(C.medidorMax, j.medidor + dt / C.medidor);
        j.mira = miraChute(e, j, inp.mx);
        return;
      }
      if (j.medidor !== null) { chuta(e, j, j.medidor, inp.mx, ev); return; }
      if (aperta('passe') || aperta('lancar')) { passa(e, j, inp, aperta('lancar'), ev); return; }
      if ((aperta('corte') || aperta('elastico')) && j.cdDrible <= 0) { dribla(e, j, aperta('corte') ? 'corte' : 'elastico', inp, ev); return; }
      return;
    }
    j.medidor = null; j.mira = null;
    // sem a bola: carrinho (correr + chute) ou bote (chute ou E)
    if (aperta('chute') && inp.correr && j.estamina > C.estMin) {
      j.carrinho = C.carrinhoT; j.anim = 'slide_tackle'; j.animT = C.carrinhoT + C.caido; j.estamina = Math.max(0, j.estamina - C.estCarrinho);
      ev.push({ tipo: 'carrinho', id: j.id });
      return;
    }
    if ((aperta('chute') || aperta('elastico')) && j.cdBote <= 0) bote(e, j, ev);
  }
  function separa(e) {
    const min = C.raio * 2;
    for (let i = 0; i < e.ordem.length; i++) for (let k = i + 1; k < e.ordem.length; k++) {
      const a = e.jogadores[e.ordem[i]], c = e.jogadores[e.ordem[k]];
      let dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy);
      if (d >= min) continue;
      if (d < 1e-6) { dx = 1; dy = 0; d = 1; }
      const p = (min - d) / 2;
      move(e, a, -(dx / d) * p, -(dy / d) * p); move(e, c, (dx / d) * p, (dy / d) * p);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Com a bola                                                          */
  /* ------------------------------------------------------------------ */
  // o ponto da linha do gol para onde o chute vai (mx escolhe o canto; parado, o canto longe do goleiro)
  function miraChute(e, j, mx) {
    const q = e.quadra, a = alvoDe(e, j.time), gk = e.goleiros[outro(j.time)];
    let lado = Math.abs(mx) > 0.3 ? Math.sign(mx) : gk && gk.x > q.gol.x ? -1 : 1;
    if (Math.abs(mx) <= 0.3 && gk && Math.abs(gk.x - q.gol.x) < 1) lado = j.x > q.gol.x ? -1 : 1;
    return { x: q.gol.x + lado * (q.gol.meia - 4), y: a.y };
  }
  function soltaBola(e, j) {
    const b = e.bola;
    b.dono = null; b.modo = 'solta'; b.ultimo = j.id; j.cdPega = C.cdPega;
  }
  function chuta(e, j, m, mx, ev) {
    const q = e.quadra, b = e.bola, alvo = miraChute(e, j, mx), verde = m >= VERDE[0] && m <= VERDE[1];
    let tx = alvo.x, ty = alvo.y, v, zLinha;
    const D = dist(b.x, b.y, tx, ty);
    if (m < C.rapido) { v = C.chuteColocado; zLinha = 0; tx = q.gol.x + (alvo.x - q.gol.x) * 0.75 + (rnd(e) - 0.5) * 8; }
    else if (verde) { v = C.chuteForte; zLinha = q.gol.altura * (0.55 + rnd(e) * 0.3); tx += (rnd(e) - 0.5) * 4; }
    else if (m > C.isolado) { v = C.chuteForte; zLinha = q.gol.altura + 6 + rnd(e) * 14; tx += (rnd(e) - 0.5) * 20; }
    else { v = C.chuteMedio; zLinha = rnd(e) * q.gol.altura * 0.8; tx += (rnd(e) - 0.5) * (8 + D * 0.12); }
    lancaPara(e, tx, ty, v, zLinha);
    soltaBola(e, j);
    b.chute = { time: j.time, id: j.id, decidido: false };
    j.medidor = null; j.mira = null; j.anim = m < C.rapido ? 'pass_kick' : 'power_shot'; j.animT = 0.35;
    ev.push({ tipo: 'chute', id: j.id, medidor: r2(m), verde });
  }
  // velocidade horizontal v até (tx, ty), chegando lá na altura zf (sem atrito no ar; no chão o atrito freia)
  function lancaPara(e, tx, ty, v, zf) {
    const b = e.bola, D = dist(b.x, b.y, tx, ty) || 1, T = D / v;
    b.vx = ((tx - b.x) / D) * v; b.vy = ((ty - b.y) / D) * v;
    b.vz = zf > 0 ? (zf - b.z + 0.5 * C.grav * T * T) / T : 0;
    if (zf <= 0) b.z = 0;
  }
  function passa(e, j, inp, alto, ev) {
    const b = e.bola, q = e.quadra;
    let fx = j.fx, fy = j.fy;
    if (Math.hypot(inp.mx, inp.my) > 0.2) { const n = Math.hypot(inp.mx, inp.my); fx = inp.mx / n; fy = inp.my / n; }
    // o companheiro mais alinhado com a direção (cos > 0.3); sem ninguém, a bola vai 40 px à frente
    let para = null, melhor = 0.3;
    for (const id of e.times[j.time]) {
      if (id === j.id) continue;
      const o = e.jogadores[id], dx = o.x - j.x, dy = o.y - j.y, d = Math.hypot(dx, dy) || 1, c = (dx * fx + dy * fy) / d;
      if (c > melhor) { melhor = c; para = o; }
    }
    let tx = para ? para.x + para.fx * 8 : j.x + fx * 40, ty = para ? para.y + para.fy * 8 : j.y + fy * 40;
    tx = clamp(tx, 4, q.w - 4); ty = clamp(ty, 4, q.h - 4);
    const D = dist(b.x, b.y, tx, ty);
    if (alto) {
      const T = Math.max(0.75, D / C.lancarV);   // cavadinha: no mínimo ~14 px de altura
      b.vx = (tx - b.x) / T; b.vy = (ty - b.y) / T; b.vz = 0.5 * C.grav * T; b.z = 1;
    } else {
      // rasteiro: velocidade para chegar com ~40 px/s, já contando o atrito
      const v = Math.min(220, Math.max(70, D * C.atrito + 40)), n = D || 1;
      b.vx = ((tx - b.x) / n) * v; b.vy = ((ty - b.y) / n) * v; b.vz = 0; b.z = 0;
    }
    soltaBola(e, j);
    j.anim = 'pass_kick'; j.animT = 0.25;
    ev.push({ tipo: 'passe', id: j.id, para: para ? para.id : null, alto: !!alto });
  }
  // corte seco (de lado) e elástico (de lado e para frente): desloca, fica imune ao bote e desequilibra quem está perto
  function dribla(e, j, golpe, inp, ev) {
    const px = -j.fy, py = j.fx, lado = Math.abs(inp.mx) > 0.2 || Math.abs(inp.my) > 0.2 ? Math.sign(inp.mx * px + inp.my * py) || 1 : rnd(e) < 0.5 ? -1 : 1;
    const fr = golpe === 'elastico' ? 0.6 : 0;
    move(e, j, (px * lado + j.fx * fr) * C.desloca, (py * lado + j.fy * fr) * C.desloca);
    j.anim = 'skill_move_spin'; j.animT = C.drible; j.imune = C.drible + 0.1; j.cdDrible = C.cdDrible;
    j.estamina = Math.max(0, j.estamina - C.estDrible);
    segueDono(e);
    for (const id of e.ordem) {
      const o = e.jogadores[id];
      if (o.time === j.time || dist(o.x, o.y, j.x, j.y) > C.alcanceAnkle) continue;
      o.travado = Math.max(o.travado, C.ankle); o.anim = 'idle'; o.animT = C.ankle;
    }
    ev.push({ tipo: 'drible', id: j.id, golpe });
  }

  /* ------------------------------------------------------------------ */
  /* Sem a bola                                                          */
  /* ------------------------------------------------------------------ */
  function bote(e, j, ev) {
    const b = e.bola, d = e.jogadores[b.dono], contendo = j.anim === 'defense_stance';
    j.anim = 'standing_tackle'; j.animT = C.bote;
    if (b.modo !== 'dominada' || !d || d.time === j.time || dist(j.x, j.y, b.x, b.y) > C.alcanceBote) { j.cdBote = C.cdBote; return; }
    const chance = (d.imune > 0 ? 0 : 0.62) - (d.correndo ? 0.1 : 0) + (contendo ? 0.1 : 0);
    if (rnd(e) < chance) {
      roubo(e, j, d, 'bote', ev);
    } else { j.cdBote = C.cdBote; j.travado = 0.25; }
  }
  function tentaCarrinho(e, j, ev) {
    const b = e.bola;
    if (b.z > 5 || dist(j.x, j.y, b.x, b.y) > C.alcanceCarrinho) return false;
    if (b.modo === 'dominada') {
      const d = e.jogadores[b.dono];
      if (!d || d.time === j.time || d.imune > 0) return false;
      roubo(e, j, d, 'carrinho', ev);
      d.travado = 0.4; d.anim = 'caido'; d.animT = 0.4;
      return true;
    }
    if (b.modo === 'solta') {   // intercepta passe/chute: a bola espirra para frente do carrinho
      Object.assign(b, { vx: j.fx * 60 + (rnd(e) - 0.5) * 30, vy: j.fy * 60, vz: 10, ultimo: j.id, chute: null });
      return true;
    }
    return false;
  }
  // a bola sai do pé de `d` e fica solta e lenta perto de `j`
  function roubo(e, j, d, golpe, ev) {
    const b = e.bola;
    b.dono = null; b.modo = 'solta'; b.ultimo = j.id; b.chute = null;
    b.vx = (j.x - d.x) * 2 + j.fx * 15; b.vy = (j.y - d.y) * 2 + j.fy * 15; b.vz = 0; b.z = 0;
    d.cdPega = 0.5;
    ev.push({ tipo: 'desarme', id: j.id, de: d.id, golpe });
  }

  /* ------------------------------------------------------------------ */
  /* Bola                                                                */
  /* ------------------------------------------------------------------ */
  function segueDono(e) {
    const b = e.bola, j = e.jogadores[b.dono];
    if (!j) return;
    const off = j.correndo ? C.peCorrendo : C.pe;
    b.x = j.x + j.fx * off; b.y = j.y + j.fy * off; b.z = 0; b.vx = 0; b.vy = 0; b.vz = 0;
  }
  function bola(e, dt, ev) {
    const b = e.bola;
    if (b.modo === 'goleiro') return;
    if (b.modo === 'dominada') {
      const d = e.jogadores[b.dono];
      if (!d) { b.modo = 'solta'; b.dono = null; return; }
      segueDono(e);
      // correndo, a bola vai adiantada: o marcador perto dela pode tomá-la
      if (d.correndo && d.imune <= 0) for (const id of e.ordem) {
        const o = e.jogadores[id];
        if (o.time === d.time || o.travado > 0 || dist(o.x, o.y, b.x, b.y) > C.pega) continue;
        if (rnd(e) < C.roubaCorrendo * dt) { roubo(e, o, d, 'bote', ev); break; }
      }
      return;
    }
    fisica(e, dt, ev);
    if (e.fase !== 'jogando' || b.modo !== 'solta') return;
    // domínio: quem estiver mais perto da bola baixa (contenção alcança mais longe)
    let pega = null, melhor = 1e9;
    for (const id of e.ordem) {
      const j = e.jogadores[id];
      if (j.cdPega > 0 || j.travado > 0 || j.carrinho > 0) continue;
      const alc = j.anim === 'defense_stance' ? C.pegaConter : C.pega, d = dist(j.x, j.y, b.x, b.y);
      if (d < alc && b.z < C.pegaAlto && d < melhor) { melhor = d; pega = j; }
    }
    if (pega) { b.modo = 'dominada'; b.dono = pega.id; b.ultimo = pega.id; b.chute = null; segueDono(e); }
  }
  function fisica(e, dt, ev) {
    const b = e.bola, q = e.quadra, G = q.gol;
    const x0 = b.x, y0 = b.y, z0 = b.z;
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.z > 0 || b.vz > 0) {
      b.z += b.vz * dt; b.vz -= C.grav * dt;
      if (b.z <= 0) { b.z = 0; if (Math.abs(b.vz) > 25) b.vz = -b.vz * C.quique; else b.vz = 0; }
    } else {
      const f = Math.max(0, 1 - C.atrito * dt);
      b.vx *= f; b.vy *= f;
      if (Math.hypot(b.vx, b.vy) < 2) { b.vx = 0; b.vy = 0; }
    }
    // alambrado lateral
    if (b.x < 1 || b.x > q.w - 1) {
      b.x = clamp(b.x, 1, q.w - 1); b.vx = -b.vx * C.parede;
      if (ev && Math.abs(b.vx) > 20) ev.push({ tipo: 'alambrado' });
    }
    // linhas de fundo: gol, trave, travessão ou alambrado
    for (const t of ['A', 'B']) {
      const g = golDe(e, t), passou = g.out < 0 ? b.y < g.y : b.y > g.y;
      if (!passou || (g.out < 0 ? y0 < g.y : y0 > g.y)) continue;
      const u = (g.y - y0) / ((b.y - y0) || 1e-9), xl = x0 + (b.x - x0) * u, zl = z0 + (b.z - z0) * u, dx = Math.abs(xl - G.x);
      const naTrave = Math.abs(dx - G.meia) < 1.5 && zl < G.altura + 1;
      const noTravessao = dx < G.meia && Math.abs(zl - G.altura) < 1.5;
      if (naTrave || noTravessao) {
        b.y = g.y - g.out * 1; b.vy = -b.vy * 0.6; b.vx += (naTrave ? Math.sign(xl - G.x) * 20 : 0);
        if (noTravessao) b.vz = -Math.abs(b.vz) * 0.5 - 10;
        b.chute = null;
        if (ev) ev.push({ tipo: 'trave', golpe: naTrave ? 'trave' : 'travessao' });
      } else if (dx < G.meia && zl < G.altura) {
        if (ev && e.fase === 'jogando') return gol(e, outro(t), ev);
      } else {
        b.y = g.y - g.out * 1; b.vy = -b.vy * C.parede;
        if (ev && Math.abs(b.vy) > 20) ev.push({ tipo: 'alambrado' });
      }
    }
    if (b.y < 1 && !(Math.abs(b.x - G.x) < G.meia)) b.y = 1;
    if (b.y > q.h - 1 && !(Math.abs(b.x - G.x) < G.meia)) b.y = q.h - 1;
    b.y = clamp(b.y, -G.fundo, q.h + G.fundo);
  }
  function gol(e, time, ev) {
    const b = e.bola;
    e.placar[time]++;
    const autor = b.ultimo && e.jogadores[b.ultimo] ? b.ultimo : null;
    ev.push({ tipo: 'gol', time, id: autor });
    b.vx *= 0.2; b.vy *= 0.2; b.chute = null; b.dono = null; b.modo = 'solta';
    if (e.ouro || e.placar[time] >= e.alvo) return fim(e, time, ev);
    e.fase = 'gol'; e.faseT = C.gol; e.saida = outro(time);
  }

  /* ------------------------------------------------------------------ */
  /* Goleiros automáticos                                                */
  /* ------------------------------------------------------------------ */
  function goleiro(e, time, dt, ev) {
    const q = e.quadra, G = q.gol, k = e.goleiros[time], g = golDe(e, time), b = e.bola;
    k.animT -= dt;
    if (b.modo === 'goleiro' && k.segura) {
      k.animT <= 0 && (k.anim = 'gk_hold');
      k.tempo = (k.tempo || 0) - dt;
      b.x = k.x; b.y = k.y; b.z = 6;
      if (k.tempo <= 0) {   // repõe rolando para um companheiro (ou para o meio do próprio campo)
        const comp = e.times[time].map((id) => e.jogadores[id]);
        const alvo = comp.length ? comp[Math.floor(rnd(e) * comp.length)] : { x: q.w / 2, y: q.h / 2 };
        const dx = alvo.x - k.x, dy = alvo.y - k.y, D = Math.hypot(dx, dy) || 1, v = Math.min(200, D * C.atrito + 40);
        Object.assign(b, { modo: 'solta', dono: null, z: 0, vx: (dx / D) * v, vy: (dy / D) * v, vz: 0, ultimo: null, chute: null });
        b.y = k.y - g.out * 4;
        k.segura = false; k.anim = 'gk_idle'; k.animT = 0;
      }
      return;
    }
    // acompanha a bola na linha (sai um pouco quando a bola chega perto)
    const perto = Math.abs(b.y - g.y) < q.area.prof * 1.5;
    const xAlvo = clamp(G.x + (b.x - G.x) * 0.55, G.x - G.meia + 3, G.x + G.meia - 3);
    const yAlvo = g.y - g.out * (C.gkLinha + (perto ? 4 : 0));
    if (k.anim !== 'gk_dive' || k.animT <= 0) {
      k.x += clamp(xAlvo - k.x, -C.gkV * dt, C.gkV * dt); k.y += clamp(yAlvo - k.y, -C.gkV * dt, C.gkV * dt);
      if (k.animT <= 0) { k.anim = 'gk_idle'; k.z = 0; }
    }
    if (b.modo !== 'solta') return;
    // bola parada/lenta perto dele: encaixa
    if (dist(k.x, k.y, b.x, b.y) < C.gkPega && b.z < 10 && Math.hypot(b.vx, b.vy) < 60) return segura(e, k, time, null, ev);
    // chute vindo: decide uma vez se defende (distância até a bola na linha e força)
    const vem = g.out < 0 ? b.vy < 0 : b.vy > 0;
    if (!vem || !b.chute || b.chute.decidido || Math.abs(b.y - g.y) > C.gkDecide) return;
    const T = Math.abs((g.y - b.y) / (b.vy || 1e-9)), xl = b.x + b.vx * T, zl = Math.max(0, b.z + b.vz * T - 0.5 * C.grav * T * T);
    if (Math.abs(xl - G.x) > G.meia + 2 || zl > G.altura + 2) return;   // vai para fora: deixa
    b.chute.decidido = true;
    const v = Math.hypot(b.vx, b.vy), longe = Math.abs(xl - k.x), alto = zl / G.altura;
    if (longe > C.gkAlcance + 4) return;
    const p = clamp(0.97 - Math.max(0, v - 110) / 140 - longe / 26 - alto * 0.15, 0.05, 0.95);
    k.anim = 'gk_dive'; k.animT = 0.55; k.x = clamp(xl, G.x - G.meia, G.x + G.meia); k.z = zl * 0.6;
    if (rnd(e) < p) {
      const de = b.chute ? b.chute.id : b.ultimo;
      if (v > 175 && rnd(e) < 0.5) {   // espalma: a bola volta para o campo, para o lado
        Object.assign(b, { vy: -b.vy * 0.35, vx: (rnd(e) < 0.5 ? -1 : 1) * (40 + rnd(e) * 40), vz: 25, z: Math.max(b.z, 2), chute: null, ultimo: null });
        b.y = g.y - g.out * (C.gkLinha + 2);
        ev.push({ tipo: 'defesa', time, de: de || null });
      } else segura(e, k, time, true, ev);
    }
  }
  function segura(e, k, time, defesa, ev) {
    const b = e.bola, de = b.chute ? b.chute.id : b.ultimo;
    Object.assign(b, { modo: 'goleiro', dono: null, vx: 0, vy: 0, vz: 0, chute: null });
    k.segura = true; k.tempo = C.gkSegura;
    if (!defesa) { k.anim = 'gk_hold'; k.animT = 0; }
    if (defesa) ev.push({ tipo: 'defesa', time, de: de || null });
  }

  /* ------------------------------------------------------------------ */
  /* Rede: o instantâneo compacto e a validação                          */
  /* ------------------------------------------------------------------ */
  function instantaneo(e) {
    const b = e.bola, g = (k) => [r1(k.x), r1(k.y), r1(k.z), k.anim, k.segura ? 1 : 0];
    return { f: e.fase, t: r1(e.t), rl: r1(e.relogio), o: e.ouro ? 1 : 0, al: e.alvo, p: [e.placar.A, e.placar.B], sd: e.saida, v: e.vencedor,
      b: [r1(b.x), r1(b.y), r1(b.z), r1(b.vx), r1(b.vy), r1(b.vz), b.dono || null, b.modo],
      g: [g(e.goleiros.A), g(e.goleiros.B)],
      j: e.ordem.map((id) => { const j = e.jogadores[id]; return [id, j.time, r1(j.x), r1(j.y), r1(j.z), j.dir, r2(j.estamina), j.anim, j.medidor === null ? -1 : r2(j.medidor)]; }) };
  }
  const entre = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;
  const idOK = (v) => typeof v === 'string' && ID.test(v);
  function validarInstantaneo(s, quadra) {
    const q = quadraDe(quadra), F = q.gol.fundo + 2;
    if (!s || typeof s !== 'object' || !FASES.includes(s.f) || !entre(s.t, 0, 1e6) || !entre(s.rl, 0, 600) || (s.o !== 0 && s.o !== 1) ||
      !(Number.isInteger(s.al) && s.al >= 1 && s.al <= 20) || !Array.isArray(s.p) || s.p.length !== 2 || !s.p.every((v) => Number.isInteger(v) && v >= 0 && v <= 40) ||
      !['A', 'B'].includes(s.sd) || (s.v !== null && !['A', 'B'].includes(s.v)) ||
      !Array.isArray(s.b) || s.b.length !== 8 || !entre(s.b[0], 0, q.w) || !entre(s.b[1], -F, q.h + F) || !entre(s.b[2], 0, C.zMaxBola) ||
      ![3, 4, 5].every((i) => entre(s.b[i], -500, 500)) || !(s.b[6] === null || idOK(s.b[6])) || !MODOS_BOLA.includes(s.b[7]) ||
      !Array.isArray(s.g) || s.g.length !== 2 ||
      !s.g.every((k) => Array.isArray(k) && k.length === 5 && entre(k[0], 0, q.w) && entre(k[1], -F, q.h + F) && entre(k[2], 0, 30) && GK_ANIMS.includes(k[3]) && (k[4] === 0 || k[4] === 1)) ||
      !Array.isArray(s.j) || ![2, 4, 6].includes(s.j.length)) return null;
    const ids = new Set(), j = [], n = { A: 0, B: 0 };
    for (const r of s.j) {
      if (!Array.isArray(r) || r.length !== 9 || !idOK(r[0]) || ids.has(r[0]) || !['A', 'B'].includes(r[1]) ||
        !entre(r[2], 0, q.w) || !entre(r[3], 0, q.h) || !entre(r[4], 0, 10) || !DIRS.includes(r[5]) || !entre(r[6], 0, 1) ||
        !ANIMS.includes(r[7]) || !(r[8] === -1 || entre(r[8], 0, C.medidorMax))) return null;
      ids.add(r[0]); n[r[1]]++; j.push(r.slice());
    }
    if (n.A !== n.B) return null;
    if (s.b[6] !== null && !ids.has(s.b[6])) return null;
    if (s.b[7] === 'dominada' && s.b[6] === null) return null;
    return { f: s.f, t: s.t, rl: s.rl, o: s.o, al: s.al, p: s.p.slice(), sd: s.sd, v: s.v, b: s.b.slice(), g: s.g.map((k) => k.slice()), j };
  }
  // o estado de quem assiste, a partir do instantâneo do host: serve para DESENHAR (e prever a bola com as
  // velocidades); não reassume a partida se o host sair.
  function aplicarInstantaneo(e, s, quadra) {
    s = validarInstantaneo(s, quadra || (e && e.quadra));
    if (!s) return e || null;
    if (!e) e = criarPartida({ times: { A: s.j.filter((r) => r[1] === 'A').map((r) => r[0]), B: s.j.filter((r) => r[1] === 'B').map((r) => r[0]) }, alvo: s.al, quadra });
    Object.assign(e, { fase: s.f, t: s.t, relogio: s.rl, ouro: !!s.o, alvo: s.al, saida: s.sd, vencedor: s.v, iniciou: e.iniciou || s.f !== 'preparando', espectador: true });
    e.placar.A = s.p[0]; e.placar.B = s.p[1];
    const ordem = [], times = { A: [], B: [] };
    for (const r of s.j) {
      const j = e.jogadores[r[0]] || (e.jogadores[r[0]] = novoJogador(r[0], r[1]));
      Object.assign(j, { time: r[1], x: r[2], y: r[3], z: r[4], dir: r[5], estamina: r[6], anim: r[7], medidor: r[8] < 0 ? null : r[8] });
      ordem.push(r[0]); times[r[1]].push(r[0]);
    }
    for (const id of Object.keys(e.jogadores)) if (!ordem.includes(id)) delete e.jogadores[id];
    e.ordem = ordem; e.times = times;
    Object.assign(e.bola, { x: s.b[0], y: s.b[1], z: s.b[2], vx: s.b[3], vy: s.b[4], vz: s.b[5], dono: s.b[6], modo: s.b[7] });
    ['A', 'B'].forEach((t, i) => { const k = s.g[i]; Object.assign(e.goleiros[t], { x: k[0], y: k[1], z: k[2], anim: k[3], segura: k[4] === 1 }); });
    return e;
  }

  const API = Object.freeze({
    VERSAO, SPOTS: SB.SPOTS, ANIMS, GK_ANIMS, FASES, MODOS_BOLA, VERDE, QUADRA, C,
    novaFila: SB.novaFila, ocuparSpot: SB.ocuparSpot, liberarSpot: SB.liberarSpot, passoFila: SB.passoFila, validarFila: SB.validarFila,
    criarPartida, passo, instantaneo, aplicarInstantaneo, validarEntrada, validarInstantaneo, miraChute,
  });
  if (typeof window !== 'undefined') { const DL = window.DL || (window.DL = {}); DL.QuadraFutebolLogica = API; }
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})();
