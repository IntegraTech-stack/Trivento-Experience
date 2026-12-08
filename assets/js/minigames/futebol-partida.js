/* Trivento Experience — FUTEBOL DA PRAÇA JOVEM: motor da partida (single player).
   O jogo roda em um canvas próprio dentro do container entregue pela integração da praça. O HUD/controles
   mobile ficam com DL.FutebolPracaUI; este arquivo cuida da partida, da IA, das regras e do desenho do campo.

   CONTRATO (nota "contrato-futebol"):
     DL.FutebolPartida.open({ container, playerProfile?, duration?, onExit })
     close() · restart() · destroy()
     getState() => { running, paused, score:{blue,red}, timeLeft, duration, possession, stamina, cooldowns }
     on(evt, fn) / off(evt, fn): 'score', 'tick', 'end', 'state' (+ 'goal' para efeitos)
     input.move(x, y) · input.action(name, pressed): pass|sprint|tackle|shoot|skill1|skill2
     Teclado: WASD/setas, J passe, K chute, Shift corrida, L desarme, Q/E habilidades.

   A simulação reaproveita o motor puro já existente (DL.QuadraFutebolLogica, em quadra-futebol-logica.js):
   física da bola, gols, goleiros, chute com medidor, passes, desarmes, drible e relógio. A camada daqui
   adiciona a IA dos 2 companheiros e dos 3 adversários, o controle local, os eventos públicos e a câmera
   de cima com o time azul (A) e o vermelho (B). Não mexe na praça nem no multiplayer existente. */
(function () {
  'use strict';

  const raiz = typeof window !== 'undefined' ? window : globalThis;
  const DL = (raiz.DL = raiz.DL || {});
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  const r1 = (v) => Math.round(v * 10) / 10;
  const r2 = (v) => Math.round(v * 100) / 100;
  const ID_HUMANO = 'blue-1';
  const TIMES = {
    A: { nome: 'AZUL', cor: '#3b82f6', corClara: '#93c5fd', corEscura: '#172554' },
    B: { nome: 'VERMELHO', cor: '#ef4444', corClara: '#fca5a5', corEscura: '#450a0a' },
  };

  function regras() {
    if (DL.QuadraFutebolLogica && typeof DL.QuadraFutebolLogica.criarPartida === 'function') return DL.QuadraFutebolLogica;
    if (typeof require === 'function') {
      try { return require('./quadra-futebol-logica.js'); } catch (_) { /* sem o motor puro */ }
    }
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* Configuração e estado da sessão                                     */
  /* ------------------------------------------------------------------ */
  const CONFIG = Object.freeze({
    duracao: 120,
    dificuldade: 0.62,
    passCooldown: 0.38,
    sprintCooldown: 1.35,
    skills: {
      skill1: { nome: 'Corte seco', cooldown: 3.0 },
      skill2: { nome: 'Elástico', cooldown: 6.0 },
    },
  });

  function normalizarSkills(s) {
    const base = CONFIG.skills, out = {};
    for (const k of ['skill1', 'skill2']) {
      const v = s && s[k];
      const nome = v && typeof v === 'object' && typeof v.nome === 'string' ? v.nome : base[k].nome;
      const cd = v && typeof v === 'object' && Number.isFinite(v.cooldown) ? v.cooldown
        : Number.isFinite(v) ? v : base[k].cooldown;
      out[k] = { nome, cooldown: clamp(cd, 0.2, 60) };
    }
    return out;
  }

  function normalizarConfig(op) {
    op = op || {};
    return {
      duracao: clamp(Number.isFinite(op.duration) ? op.duration : Number.isFinite(op.duracao) ? op.duracao : CONFIG.duracao, 10, 600),
      dificuldade: clamp(Number.isFinite(op.dificuldade) ? op.dificuldade : CONFIG.dificuldade, 0.15, 0.95),
      passCooldown: CONFIG.passCooldown,
      sprintCooldown: CONFIG.sprintCooldown,
      skills: normalizarSkills(op.skills),
    };
  }

  function sorteio(mem) {
    mem.rng = (Math.imul(mem.rng, 1664525) + 1013904223) >>> 0;
    return mem.rng / 4294967296;
  }
  function sementeDe(texto, base) {
    let s = (base >>> 0) || 1;
    for (let i = 0; i < texto.length; i++) s = Math.imul(s ^ texto.charCodeAt(i), 16777619) >>> 0;
    return s || 1;
  }
  function entradaNeutra() {
    return {
      mx: 0, my: 0, correr: false, chute: false, passe: false, lancar: false, corte: false, elastico: false, conter: false,
      // ações de alto nível usadas pela camada da partida (a lógica pura não as conhece)
      desarme: false, desarmeHeld: false, chuteHeld: false, skill1: false, skill2: false,
    };
  }
  function normalizarEntrada(e) {
    if (!e || typeof e !== 'object') return entradaNeutra();
    const n = (v) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0);
    return {
      mx: n(e.mx), my: n(e.my), correr: e.correr === true, chute: e.chute === true,
      passe: e.passe === true, lancar: e.lancar === true, corte: e.corte === true,
      elastico: e.elastico === true, conter: e.conter === true,
      desarme: e.desarme === true, desarmeHeld: e.desarmeHeld === true,
      chuteHeld: e.chuteHeld === true, skill1: e.skill1 === true, skill2: e.skill2 === true,
    };
  }

  function criarSessao(op) {
    op = op || {};
    const L = regras();
    if (!L) throw new Error('futebol-partida: carregue quadra-futebol-logica.js (e streetball-logica.js) antes.');
    const cfg = normalizarConfig(op);
    const seed = (Number.isFinite(op.seed) ? op.seed : (Date.now() ^ (Math.random() * 0xffffffff))) >>> 0 || 1;
    const e = L.criarPartida({
      times: { A: ['blue-1', 'blue-2', 'blue-3'], B: ['red-1', 'red-2', 'red-3'] },
      duracao: cfg.duracao, alvo: 20, seed,
    });
    // o motor aceita 30..600; a partida da praça pode ser curta em testes/ajustes.
    e.duracao = cfg.duracao;
    e.relogio = cfg.duracao;
    const S = {
      e, cfg, seed,
      rodando: false, pausado: true, encerrada: false,
      acoesCd: { pass: 0, skill1: 0, skill2: 0 },
      sprintTravado: 0,
      autoSoltar: false, chuteTravado: false,
      mem: {},
      ultimoSegundo: null,
      eventoFim: null,
      perfil: op.playerProfile || null,
    };
    return S;
  }

  /* ------------------------------------------------------------------ */
  /* IA dos jogadores de linha (os goleiros são automáticos no motor)     */
  /* ------------------------------------------------------------------ */
  function livre(j, adversarios) {
    let d = 999;
    for (const o of adversarios) d = Math.min(d, dist(j.x, j.y, o.x, o.y));
    return d;
  }
  function corredorLivre(a, b, adversarios, folga) {
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1;
    folga = folga || 7;
    for (const o of adversarios) {
      const u = ((o.x - a.x) * dx + (o.y - a.y) * dy) / l2;
      if (u < 0.08 || u > 0.94) continue;
      if (Math.hypot(o.x - a.x - dx * u, o.y - a.y - dy * u) < folga) return false;
    }
    return true;
  }
  function andarPara(inp, j, x, y, q, correr) {
    const dx = clamp(x, 5, q.w - 5) - j.x, dy = clamp(y, 5, q.h - 5) - j.y;
    const d = Math.hypot(dx, dy);
    if (d > 1.4) { inp.mx = dx / Math.max(6, d); inp.my = dy / Math.max(6, d); }
    inp.correr = !!(correr && d > 12 && j.estamina > 0.3);
  }
  function memoriaIA(S, id) {
    let m = S.mem[id];
    if (!m) {
      m = S.mem[id] = {
        rng: sementeDe(id, S.seed), idade: 0, reagirEm: 0.15 + (sementeDe(id, S.seed) % 100) / 500,
        posse: 0, passeEm: 0, chuteEm: 0, dribleEm: 0, rouboEm: 0, medidorAlvo: null,
      };
    }
    return m;
  }
  function melhorCompanheiro(e, j, adv, cfg) {
    const q = e.quadra, s = j.time === 'A' ? 1 : -1;
    let melhor = null;
    for (const id of e.times[j.time]) {
      if (id === j.id) continue;
      const c = e.jogadores[id];
      if (!c || c.travado > 0) continue;
      const d = dist(j.x, j.y, c.x, c.y);
      if (d < 10 || d > 96) continue;
      const abertura = livre(c, adv);
      const limpo = corredorLivre(j, c, adv, 7);
      const progresso = (c.y - j.y) * s;
      let score = abertura * 0.62 + progresso * 0.24 - d * 0.12 + (limpo ? 14 : -8);
      if (c.id === ID_HUMANO) score += 5; // a IA procura o jogador local quando ele está livre
      if (d > 65) score -= 8;
      if (!melhor || score > melhor.score) melhor = { jogador: c, score, limpo, abertura };
    }
    return melhor;
  }
  function iaEntrada(S, id, mem, dt) {
    const inp = entradaNeutra();
    const e = S.e, L = regras();
    if (!L || !e || e.fase !== 'jogando') { if (mem) { mem.posse = 0; mem.medidorAlvo = null; } return inp; }
    const j = e.jogadores[id];
    if (!j || j.travado > 0) return inp;
    if (!mem) mem = memoriaIA(S, id);
    dt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    mem.idade += dt;
    const q = e.quadra, G = q.gol, b = e.bola;
    const ataque = j.time === 'A' ? { x: G.x, y: q.h } : { x: G.x, y: 0 };
    const golProprio = j.time === 'A' ? { x: G.x, y: 0 } : { x: G.x, y: q.h };
    const s = j.time === 'A' ? 1 : -1;
    const time = e.times[j.time].map((pid) => e.jogadores[pid]).filter(Boolean);
    const adv = e.ordem.map((pid) => e.jogadores[pid]).filter((o) => o && o.time !== j.time);
    const dono = b.dono && e.jogadores[b.dono] ? e.jogadores[b.dono] : null;
    const comBola = b.modo === 'dominada' && b.dono === id;

    // Depois de iniciar o chute, a IA só termina de encher o medidor (como um humano segurando o botão).
    if (comBola && j.medidor !== null) {
      if (mem.medidorAlvo === null) {
        const verde = L.VERDE || [0.72, 0.88];
        mem.medidorAlvo = verde[0] + 0.02 + sorteio(mem) * Math.max(0, verde[1] - verde[0] - 0.04);
      }
      const gk = e.goleiros[j.time === 'A' ? 'B' : 'A'];
      const lado = gk && gk.x > G.x ? -1 : 1;
      inp.mx = lado * 0.8;
      inp.chute = j.medidor < mem.medidorAlvo;
      if (!inp.chute) { mem.medidorAlvo = null; mem.posse = 0; mem.chuteEm = mem.idade + 2.2; }
      return inp;
    }
    if (mem.idade < mem.reagirEm) return inp;

    if (comBola) {
      mem.posse += dt;
      const dGol = dist(j.x, j.y, ataque.x, ataque.y);
      const espaco = livre(j, adv);
      const perto = espaco < 13;
      // finalização: chute colocado de longe, chute forte quando tem ângulo
      if (dGol < 82 && mem.idade >= mem.chuteEm && espaco > 6 && sorteio(mem) < S.cfg.dificuldade) {
        mem.medidorAlvo = null;
        inp.chute = true;
        return inp;
      }
      // passe para um companheiro livre (o jogador local tem prioridade se estiver aberto)
      if (mem.idade >= mem.passeEm && (perto || mem.posse > 2.1) && sorteio(mem) < 0.75) {
        const alvo = melhorCompanheiro(e, j, adv, S.cfg);
        if (alvo && alvo.score > 4) {
          const dx = alvo.jogador.x - j.x, dy = alvo.jogador.y - j.y, n = Math.hypot(dx, dy) || 1;
          inp.mx = dx / n; inp.my = dy / n;
          inp.passe = true;
          mem.passeEm = mem.idade + 1.25 + sorteio(mem) * 0.5;
          mem.posse = 0;
          return inp;
        }
      }
      // drible curto quando o marcador encosta
      if (perto && mem.idade >= mem.dribleEm && j.cdDrible <= 0 && j.animT <= 0) {
        inp.elastico = sorteio(mem) < 0.32;
        if (!inp.elastico) inp.corte = true;
        mem.dribleEm = mem.idade + 1.6 + sorteio(mem) * 0.9;
      }
      // conduz para o gol, abrindo para o lado quando o defensor está na frente
      let alvoX = ataque.x + (j.x < G.x ? 9 : -9);
      let alvoY = ataque.y - s * 24;
      const marcador = adv.reduce((a, o) => (dist(j.x, j.y, o.x, o.y) < dist(j.x, j.y, a.x, a.y) ? o : a), adv[0]);
      if (marcador && dist(j.x, j.y, marcador.x, marcador.y) < 20) {
        const desvio = j.x <= marcador.x ? -1 : 1;
        alvoX = clamp(j.x + desvio * 18, 14, q.w - 14);
        alvoY = j.y + s * 10;
      }
      andarPara(inp, j, alvoX, alvoY, q, espaco > 10 && j.estamina > 0.35);
      return inp;
    }

    mem.posse = 0;
    mem.medidorAlvo = null;
    const timeTemBola = !!(dono && dono.time === j.time);
    if (timeTemBola) {
      // apoio: abrir no lado oposto ao dono, à frente da bola
      const lado = (time.findIndex((o) => o.id === id) % 2 ? 1 : -1);
      const alvoX = clamp(b.x + lado * 24, 14, q.w - 14);
      const alvoY = clamp(b.y + s * 20, 16, q.h - 16);
      andarPara(inp, j, alvoX, alvoY, q, dist(j.x, j.y, alvoX, alvoY) > 19);
      return inp;
    }

    if (b.modo === 'solta' || b.modo === 'goleiro') {
      const alvo = { x: b.x + (b.vx || 0) * 0.12, y: b.y + (b.vy || 0) * 0.12 };
      const iais = time.filter((o) => o.id !== ID_HUMANO);
      const maisPerto = iais.reduce((a, o) => (dist(o.x, o.y, alvo.x, alvo.y) < dist(a.x, a.y, alvo.x, alvo.y) ? o : a), iais[0] || j);
      const segundo = iais.filter((o) => o.id !== maisPerto.id).sort((a, c) => dist(a.x, a.y, alvo.x, alvo.y) - dist(c.x, c.y, alvo.x, alvo.y))[0];
      if (maisPerto && maisPerto.id === id || (segundo && segundo.id === id && dist(j.x, j.y, alvo.x, alvo.y) < 28)) {
        andarPara(inp, j, alvo.x, alvo.y, q, dist(j.x, j.y, alvo.x, alvo.y) > 17);
      } else {
        andarPara(inp, j, q.w / 2 + (j.x < q.w / 2 ? -18 : 18), golProprio.y + s * 32, q, false);
      }
      return inp;
    }

    // defesa: um ou dois pressionam quem tem a bola; os outros marcam entre o adversário e o próprio gol
    if (dono && dono.time !== j.time) {
      const iais = time.filter((o) => o.id !== ID_HUMANO);
      const ordenados = iais.slice().sort((a, c) => dist(a.x, a.y, dono.x, dono.y) - dist(c.x, c.y, dono.x, dono.y));
      const souPressao = ordenados[0] && ordenados[0].id === id;
      if (souPressao) {
        const dx = dono.x - golProprio.x, dy = dono.y - golProprio.y, n = Math.hypot(dx, dy) || 1;
        const alvoX = dono.x - (dx / n) * 5, alvoY = dono.y - (dy / n) * 5;
        andarPara(inp, j, alvoX, alvoY, q, dist(j.x, j.y, dono.x, dono.y) > 22);
        const perto = dist(j.x, j.y, dono.x, dono.y);
        inp.conter = perto < 20;
        if (perto < L.C.alcanceBote + 1 && j.cdBote <= 0 && mem.idade >= mem.rouboEm) {
          inp.chute = true;
          inp.correr = j.estamina > 0.35 && perto > 10;
          mem.rouboEm = mem.idade + 1.1 + sorteio(mem) * 0.9;
        }
        return inp;
      }
      const indice = Math.max(0, iais.findIndex((o) => o.id === id));
      const alvo = adv[indice % Math.max(1, adv.length)] || dono;
      const da = Math.max(1, dist(alvo.x, alvo.y, golProprio.x, golProprio.y));
      const recuo = alvo.id === dono.id ? 9 : 13;
      andarPara(inp, j, alvo.x + (golProprio.x - alvo.x) / da * recuo,
        alvo.y + (golProprio.y - alvo.y) / da * recuo, q, dist(j.x, j.y, alvo.x, alvo.y) > 26);
      inp.conter = dist(j.x, j.y, dono.x, dono.y) < 18;
      return inp;
    }

    // bola livre sem dono: o time inteiro fecha o espaço, os dois mais perto disputam
    andarPara(inp, j, q.w / 2 + (j.x < q.w / 2 ? -12 : 12), golProprio.y + s * 34, q, false);
    return inp;
  }

  /* ------------------------------------------------------------------ */
  /* Passo de simulação + ações do jogador local                         */
  /* ------------------------------------------------------------------ */
  function passo(S, dt, entrada) {
    const ev = [];
    if (!S || !S.e || S.encerrada || S.e.fase === 'fim') return ev;
    const L = regras();
    if (!L) return ev;
    dt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    if (!dt) return ev;
    const e = S.e, humano = e.jogadores[ID_HUMANO];

    S.acoesCd.pass = Math.max(0, S.acoesCd.pass - dt);
    S.acoesCd.skill1 = Math.max(0, S.acoesCd.skill1 - dt);
    S.acoesCd.skill2 = Math.max(0, S.acoesCd.skill2 - dt);
    S.sprintTravado = Math.max(0, S.sprintTravado - dt);

    const entradas = {};
    const inp = normalizarEntrada(entrada);
    const humana = entradaNeutra();
    if (humano) {
      const comBola = e.bola.modo === 'dominada' && e.bola.dono === ID_HUMANO;
      const querCorrer = inp.correr && S.sprintTravado <= 0;
      humana.mx = inp.mx; humana.my = inp.my;
      humana.correr = querCorrer && humano.estamina > L.C.estMin;
      if (!comBola) {
        humana.conter = inp.conter === true;
        if (inp.desarme && humano.cdBote <= 0) {
          humana.chute = true; // bote; com corrida o próprio motor converte em carrinho
          if (humana.correr) humana.correr = humano.estamina > L.C.estMin;
        }
      }
      if (comBola && S.acoesCd.pass <= 0 && inp.passe) {
        humana.passe = true;
        S.acoesCd.pass = S.cfg.passCooldown;
      }
      if (comBola && inp.chuteHeld === true) {
        if (!S.chuteTravado) humana.chute = true;
        if (S.autoSoltar) { humana.chute = false; S.autoSoltar = false; S.chuteTravado = true; }
        else if (humano.medidor !== null && humano.medidor >= L.C.medidorMax - 0.02) S.autoSoltar = true;
      } else if (inp.chuteHeld !== true) {
        S.chuteTravado = false;
        S.autoSoltar = false;
      }
      if (comBola && inp.skill1 && S.acoesCd.skill1 <= 0 && humano.cdDrible <= 0) {
        humana.corte = true;
        S.acoesCd.skill1 = S.cfg.skills.skill1.cooldown;
      }
      if (inp.skill2 && S.acoesCd.skill2 <= 0) {
        if (comBola && humano.cdDrible <= 0) {
          humana.elastico = true;
          S.acoesCd.skill2 = S.cfg.skills.skill2.cooldown;
        } else if (!comBola && humano.cdBote <= 0) {
          humana.elastico = true;
          S.acoesCd.skill2 = S.cfg.skills.skill2.cooldown;
        }
      }
    }
    entradas[ID_HUMANO] = humana;

    for (const id of e.ordem) {
      if (id === ID_HUMANO) continue;
      const mem = S.mem[id] || (S.mem[id] = memoriaIA(S, id));
      entradas[id] = iaEntrada(S, id, mem, dt);
    }

    const lista = L.passo(e, entradas, dt);
    if (Array.isArray(lista)) ev.push(...lista);
    // estamina no chão: trava a corrida pelo cooldown para o jogador recuperar o fôlego
    if (humano && humana.correr && humano.estamina <= L.C.estMin + 0.005) {
      S.sprintTravado = Math.max(S.sprintTravado, S.cfg.sprintCooldown);
    }
    for (const item of ev) {
      if (!item || item.tipo !== 'ouro') continue;
      e.fase = 'fim';
      e.vencedor = null;
      S.encerrada = true;
      ev.push({ tipo: 'fim', vencedor: null, empate: true });
      break;
    }
    if (!S.encerrada && e.fase === 'fim') S.encerrada = true;
    return ev;
  }

  function estadoPublico(S) {
    const base = {
      running: false, paused: true,
      score: { blue: 0, red: 0 }, timeLeft: 0, duration: 0,
      possession: null, stamina: 0,
      cooldowns: { pass: 0, sprint: 0, tackle: 0, skill1: 0, skill2: 0 },
    };
    if (!S || !S.e) return base;
    const L = regras();
    const e = S.e, humano = e.jogadores[ID_HUMANO];
    let possession = null;
    if (e.bola.modo === 'dominada' && e.bola.dono && e.jogadores[e.bola.dono]) {
      possession = e.jogadores[e.bola.dono].time === 'A' ? 'blue' : 'red';
    } else if (e.bola.modo === 'goleiro') {
      if (e.goleiros.A && e.goleiros.A.segura) possession = 'blue';
      else if (e.goleiros.B && e.goleiros.B.segura) possession = 'red';
    }
    const cds = S.acoesCd;
    const cdBote = L && L.C ? L.C.cdBote : 0.9;
    const cooldowns = {
      pass: clamp(cds.pass / Math.max(0.01, S.cfg.passCooldown), 0, 1),
      sprint: clamp(S.sprintTravado / Math.max(0.01, S.cfg.sprintCooldown), 0, 1),
      tackle: humano ? clamp((humano.cdBote || 0) / Math.max(0.01, cdBote), 0, 1) : 0,
      skill1: clamp(cds.skill1 / Math.max(0.01, S.cfg.skills.skill1.cooldown), 0, 1),
      skill2: clamp(cds.skill2 / Math.max(0.01, S.cfg.skills.skill2.cooldown), 0, 1),
    };
    const segundos = Math.max(0, e.relogio);
    const mm = Math.floor(segundos / 60);
    const ss = Math.floor(segundos % 60);
    return {
      running: !!S.rodando && !S.encerrada,
      paused: !!S.pausado || !!S.encerrada || e.fase === 'fim',
      score: { blue: e.placar.A, red: e.placar.B },
      timeLeft: r1(segundos),
      duration: S.cfg.duracao,
      possession,
      stamina: humano ? r2(clamp(humano.estamina, 0, 1)) : 0,
      cooldowns,
      // extras úteis para o HUD/feedback, sem alterar os campos combinados acima
      phase: e.fase,
      timeText: mm + ':' + String(ss).padStart(2, '0'),
      possessionTeam: possession,
      skillNames: { skill1: S.cfg.skills.skill1.nome, skill2: S.cfg.skills.skill2.nome },
      shotPower: humano && humano.medidor !== null && L && L.C ? clamp(humano.medidor / L.C.medidorMax, 0, 1) : 0,
      playerName: (S.perfil && (S.perfil.nome || S.perfil.name)) || 'Você',
      winner: e.vencedor === 'A' ? 'blue' : e.vencedor === 'B' ? 'red' : e.fase === 'fim' ? 'draw' : null,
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
  let layout = null;
  let animClock = 0;
  let ultimoFrame = 0;
  let acumulado = 0;
  let raf = 0;
  let ativo = false;
  let loopIniciado = false;
  let tecladoLigado = false;
  let observador = null;
  let saiu = false;
  let acumuloEstado = 0;
  let acumuloTick = 0;
  let ultimoTick = null;
  let bannerGol = null;
  const ouvintes = new Map();
  const teclas = new Set();
  const acoesMoveis = { sprint: false, shoot: false, tackle: false, pass: false, skill1: false, skill2: false };
  const bordas = { pass: false, tackle: false, skill1: false, skill2: false };
  let moverMovel = { x: 0, y: 0 };
  let estiloContainerAnterior = null;
  const sheets = new WeakMap();
  const poses = new WeakMap();
  const looksIA = new Map();
  let lookHumano = null;
  let lookGKA = null;
  let lookGKB = null;
  let tempoFlash = 0;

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

  function estadoAtual() {
    return estadoPublico(sessao);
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
  function apertarBorda(nome) {
    if (nome in bordas) bordas[nome] = true;
  }
  function teclaBaixo(ev) {
    if (!ativo || !sessao || alvoEditavel(ev.target)) return;
    const code = ev.code;
    if (code === 'Escape') {
      ev.preventDefault && ev.preventDefault();
      sair();
      return;
    }
    const move = TECLAS_MOVER[code];
    if (move) {
      teclas.add(code);
      if (ev.preventDefault) ev.preventDefault();
      return;
    }
    if (code === 'ShiftLeft' || code === 'ShiftRight') { teclas.add(code); return; }
    if (code === 'KeyK') { teclas.add(code); return; }
    if (code === 'KeyL') { teclas.add(code); if (!ev.repeat) apertarBorda('tackle'); return; }
    if (code === 'KeyJ') { if (!ev.repeat) apertarBorda('pass'); return; }
    if (code === 'KeyQ') { if (!ev.repeat) apertarBorda('skill1'); return; }
    if (code === 'KeyE') { if (!ev.repeat) apertarBorda('skill2'); return; }
  }
  function teclaCima(ev) {
    if (!sessao) return;
    const code = ev.code;
    teclas.delete(code);
  }
  function limparTeclado() {
    teclas.clear();
    for (const k of Object.keys(acoesMoveis)) acoesMoveis[k] = false;
    for (const k of Object.keys(bordas)) bordas[k] = false;
    moverMovel.x = 0; moverMovel.y = 0;
  }
  function teclado() {
    if (tecladoLigado) return;
    const alvo = typeof window !== 'undefined' ? window : null;
    if (!alvo || !alvo.addEventListener) return;
    alvo.addEventListener('keydown', teclaBaixo);
    alvo.addEventListener('keyup', teclaCima);
    alvo.addEventListener('blur', limparTeclado);
    tecladoLigado = true;
  }
  function soltarTeclado() {
    if (!tecladoLigado) return;
    const alvo = typeof window !== 'undefined' ? window : null;
    if (alvo && alvo.removeEventListener) {
      alvo.removeEventListener('keydown', teclaBaixo);
      alvo.removeEventListener('keyup', teclaCima);
      alvo.removeEventListener('blur', limparTeclado);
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
      if (nome === 'sprint') { acoesMoveis.sprint = pressed === true; return; }
      if (nome === 'shoot') { acoesMoveis.shoot = pressed === true; return; }
      if (nome === 'tackle') {
        if (pressed === true) { if (!acoesMoveis.tackle) bordas.tackle = true; acoesMoveis.tackle = true; }
        else acoesMoveis.tackle = false;
        return;
      }
      if (!(nome in bordas)) return;
      if (pressed === true) {
        if (!acoesMoveis[nome]) bordas[nome] = true;
        acoesMoveis[nome] = true;
      } else {
        acoesMoveis[nome] = false;
      }
    },
  };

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
    // o campo pode estar deitado (paisagem): converte o vetor da tela para o mundo
    if (layout && layout.rotacionado) return { x: -y, y: x };
    return { x, y };
  }
  function consumirBordas() {
    const e = {
      pass: bordas.pass, tackle: bordas.tackle, skill1: bordas.skill1, skill2: bordas.skill2,
    };
    for (const k of Object.keys(bordas)) bordas[k] = false;
    return e;
  }
  function entradaHumanaAgora() {
    const v = vetorTela();
    const b = consumirBordas();
    const sprint = acoesMoveis.sprint || teclas.has('ShiftLeft') || teclas.has('ShiftRight');
    const shoot = acoesMoveis.shoot || teclas.has('KeyK');
    const tackleHeld = acoesMoveis.tackle || teclas.has('KeyL');
    return {
      mx: v.x, my: v.y, corrida: sprint, chuteHeld: shoot,
      passe: b.pass, desarme: b.tackle, desarmeHeld: tackleHeld,
      skill1: b.skill1, skill2: b.skill2, conter: tackleHeld,
    };
  }

  /* --------------------------- ciclo -------------------------------- */
  function passoLogico(dt) {
    if (!sessao) return;
    const acao = entradaHumanaAgora();
    const ev = passo(sessao, dt, {
      mx: acao.mx, my: acao.my, correr: acao.corrida, chuteHeld: acao.chuteHeld,
      passe: acao.passe, desarme: acao.desarme, desarmeHeld: acao.desarmeHeld,
      skill1: acao.skill1, skill2: acao.skill2, conter: acao.conter,
    });
    for (const item of ev) processarEvento(item);
    if (sessao && sessao.encerrada) finalizar();
  }
  function processarEvento(ev) {
    if (!ev || !ev.tipo) return;
    if (ev.tipo === 'gol') {
      const time = ev.time === 'A' ? 'blue' : 'red';
      const estado = estadoPublico(sessao);
      bannerGol = { time, at: 2.1 };
      emitir('score', { team: time, score: estado.score[time] });
      emitir('goal', { team: time, score: estado.score[time], scoreboard: estado.score, autor: ev.id || null });
      atualizarEstadoForcado();
      som('gol');
      return;
    }
    if (ev.tipo === 'chute' || ev.tipo === 'passe') { som('toque'); return; }
    if (ev.tipo === 'desarme' || ev.tipo === 'carrinho') { som('desarme'); return; }
    if (ev.tipo === 'defesa' || ev.tipo === 'trave') { som('defesa'); return; }
    if (ev.tipo === 'fim') {
      // o encerramento é tratado no fim do passo (para pegar o placar já atualizado)
    }
  }
  function atualizarEstadoForcado() {
    emitir('state', estadoPublico(sessao));
  }
  function finalizar() {
    if (!sessao || !sessao.encerrada) return;
    if (sessao.eventoFim) return;
    const estado = estadoPublico(sessao);
    const vencedor = estado.winner || 'draw';
    sessao.eventoFim = { winner: vencedor, score: estado.score, timeLeft: 0 };
    sessao.rodando = false;
    sessao.pausado = true;
    emitir('tick', { timeLeft: 0 });
    emitir('end', sessao.eventoFim);
    atualizarEstadoForcado();
    pararLoop();
    desenhar();
  }
  function som(tipo) {
    const s = DL.sfx;
    if (!s) return;
    try {
      if (tipo === 'gol' && typeof s.chord === 'function') s.chord(3);
      else if (tipo === 'defesa' && typeof s.blip === 'function') s.blip();
      else if (typeof s.blip === 'function') s.blip();
    } catch (_) { /* áudio pode estar bloqueado */ }
  }

  function loop(agora) {
    if (!ativo || !sessao) return;
    raf = 0;
    const t = Number.isFinite(agora) ? agora : (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
    if (!ultimoFrame) ultimoFrame = t;
    let dt = (t - ultimoFrame) / 1000;
    ultimoFrame = t;
    dt = clamp(dt, 0, 0.05);
    acumulado = Math.min(acumulado + dt, 0.2);
    let passos = 0;
    while (acumulado >= 1 / 60 && passos < 5 && sessao && !sessao.encerrada) {
      passoLogico(1 / 60);
      acumulado -= 1 / 60;
      passos++;
    }
    animClock += dt;
    if (tempoFlash > 0) tempoFlash = Math.max(0, tempoFlash - dt);
    if (bannerGol) { bannerGol.at -= dt; if (bannerGol.at <= 0) bannerGol = null; }
    if (sessao && sessao.e) {
      const seg = Math.ceil(Math.max(0, sessao.e.relogio));
      if (ultimoTick === null || seg !== ultimoTick) {
        ultimoTick = seg;
        emitir('tick', { timeLeft: r1(Math.max(0, sessao.e.relogio)) });
      }
    }
    acumuloEstado += dt;
    if (acumuloEstado >= 0.1 && sessao) {
      acumuloEstado = 0;
      emitir('state', estadoPublico(sessao));
    }
    desenhar();
    if (ativo && sessao && !sessao.encerrada) raf = requestAnimationFrameSeguro(loop);
  }
  function requestAnimationFrameSeguro(fn) {
    if (typeof raiz.requestAnimationFrame === 'function') return raiz.requestAnimationFrame(fn);
    if (typeof requestAnimationFrame === 'function') return requestAnimationFrame(fn);
    return setTimeout(() => fn(Date.now()), 16);
  }
  function cancelarFrame(id) {
    if (!id) return;
    if (typeof raiz.cancelAnimationFrame === 'function') raiz.cancelAnimationFrame(id);
    else if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(id);
    else clearTimeout(id);
  }
  function pararLoop() {
    ativo = false;
    loopIniciado = false;
    if (raf) cancelarFrame(raf);
    raf = 0;
  }
  function iniciarLoop() {
    if (!sessao || loopIniciado) return;
    ativo = true;
    loopIniciado = true;
    ultimoFrame = 0;
    acumulado = 0;
    acumuloEstado = 0;
    acumuloTick = 0;
    ultimoTick = null;
    teclado();
    raf = requestAnimationFrameSeguro(loop);
  }

  /* --------------------------- canvas / layout ---------------------- */
  function configurarCanvas() {
    if (!containerAtual) return;
    const doc = raiz.document || (typeof document !== 'undefined' ? document : null);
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
      const pos = getComputedStyleSafe(containerAtual);
      if (pos === 'static' || !pos) {
        estiloContainerAnterior = containerAtual.style.position || '';
        containerAtual.style.position = 'relative';
      }
    }
    containerAtual.appendChild(raizEl);
    redimensionar();
    observarTamanho();
  }
  function getComputedStyleSafe(el) {
    try {
      if (raiz.getComputedStyle) return raiz.getComputedStyle(el).position;
      if (typeof getComputedStyle === 'function') return getComputedStyle(el).position;
    } catch (_) { /* sem estilo calculado */ }
    return el && el.style ? el.style.position : '';
  }
  function observarTamanho() {
    const alvo = raiz.ResizeObserver;
    if (typeof alvo === 'function' && containerAtual) {
      try {
        observador = new alvo(() => redimensionar());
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
    layout = calcularLayout(pw, ph);
  }
  function calcularLayout(cw, ch) {
    const L = regras();
    const q = (L && L.QUADRA) || { w: 112, h: 208, gol: { fundo: 10 } };
    const fundo = (q.gol && q.gol.fundo) || 10;
    const rotacionado = cw > ch * 1.12;
    // margem para o placar (topo) e os controles (base); o campo fica no miolo da tela
    const margemX = cw * 0.045, margemTopo = ch * 0.085, margemBase = ch * 0.11;
    const dispW = Math.max(80, cw - margemX * 2), dispH = Math.max(80, ch - margemTopo - margemBase);
    let escala;
    if (rotacionado) {
      escala = Math.min(dispW / (q.h + fundo * 2), dispH / q.w);
      const largura = (q.h + fundo * 2) * escala;
      const altura = q.w * escala;
      const ox = (cw - largura) / 2;
      const oy = margemTopo + (dispH - altura) / 2;
      return { cw, ch, escala, ox, oy, rotacionado, q, fundo };
    }
    escala = Math.min(dispW / q.w, dispH / (q.h + fundo * 2));
    const largura = q.w * escala;
    const altura = (q.h + fundo * 2) * escala;
    const ox = (cw - largura) / 2;
    const oy = margemTopo + (dispH - altura) / 2 + fundo * escala;
    return { cw, ch, escala, ox, oy, rotacionado, q, fundo };
  }
  function toS(x, y) {
    const l = layout;
    if (!l) return { x: 0, y: 0 };
    if (l.rotacionado) {
      return { x: l.ox + (y + l.fundo) * l.escala, y: l.oy + (l.q.w - x) * l.escala };
    }
    return { x: l.ox + x * l.escala, y: l.oy + (y + l.fundo) * l.escala };
  }
  function retangulo(g, x0, y0, x1, y1, cor) {
    const a = toS(x0, y0), b = toS(x1, y1);
    g.fillStyle = cor;
    g.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  }
  function caminhoRetangulo(g, x0, y0, x1, y1) {
    const a = toS(x0, y0), b = toS(x1, y1), c = toS(x0, y1), d = toS(x1, y0);
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y); g.closePath();
  }
  function linhaMundo(g, x0, y0, x1, y1) {
    const a = toS(x0, y0), b = toS(x1, y1);
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
  }
  function circuloMundo(g, x, y, r) {
    const p = toS(x, y);
    g.beginPath(); g.arc(p.x, p.y, r * layout.escala, 0, Math.PI * 2); g.stroke();
  }

  /* --------------------------- looks -------------------------------- */
  function lookBase(x) {
    if (x && typeof x === 'object' && x.look && typeof x.look === 'object') return x.look;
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
  function criarLooks() {
    lookHumano = comUniforme(lookBase(opcoesSessao && opcoesSessao.playerProfile), 'A');
    lookGKA = comUniforme(lookBase('player'), 'A', 'A');
    lookGKB = comUniforme(lookBase('player'), 'B', 'B');
    const paletas = [
      { body: 'm', skin: '#d19a70', hair: '#34241c', hairStyle: 'short' },
      { body: 'f', skin: '#f2c8a0', hair: '#351c2a', hairStyle: 'ponytail' },
      { body: 'm', skin: '#9d6242', hair: '#1d1612', hairStyle: 'buzz' },
      { body: 'f', skin: '#b87951', hair: '#211711', hairStyle: 'bun' },
      { body: 'm', skin: '#e0ac7e', hair: '#121014', hairStyle: 'curly' },
      { body: 'f', skin: '#a86b42', hair: '#7a4e2a', hairStyle: 'long' },
    ];
    let i = 0;
    for (const id of ['blue-2', 'blue-3', 'red-1', 'red-2', 'red-3']) {
      const p = paletas[i++ % paletas.length];
      looksIA.set(id, comUniforme(Object.assign({}, p, { shoes: '#f8fafc' }), id.indexOf('blue') === 0 ? 'A' : 'B'));
    }
  }
  function lookDe(id) {
    if (id === ID_HUMANO) return lookHumano || (lookHumano = comUniforme(lookBase(), 'A'));
    if (looksIA.has(id)) return looksIA.get(id);
    const p = { body: 'm', skin: '#c98e66', hair: '#1a1210', hairStyle: 'short', shoes: '#f8fafc' };
    const l = comUniforme(p, id.indexOf('red') === 0 ? 'B' : 'A');
    looksIA.set(id, l);
    return l;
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
  function frameDeAtor(look, j, t) {
    const sheet = sheetDe(look);
    const dir = j.dir || 'down';
    const anim = j.anim || 'idle';
    if (sheet && sheet[dir]) {
      if (anim === 'idle' || anim === 'gk_idle' || anim === 'defense_stance') {
        if (anim === 'idle' && (Math.floor(t * 1.7 + j.x) % 11 === 0)) return sheet[dir].blink || sheet[dir].idle;
        return sheet[dir].idle;
      }
      if (anim === 'run' || anim === 'run_dribble_ball') {
        return sheet[dir].walk[Math.floor(t * 9 + (j.x + j.y) * 0.02) % 4];
      }
    }
    let pose = null;
    if (anim === 'pass_kick' || anim === 'power_shot' || anim === 'standing_tackle' || anim === 'gk_hold') pose = 'reach';
    else if (anim === 'skill_move_spin') pose = Math.floor(t * 12) % 2 ? 'danceA' : 'danceB';
    else if (anim === 'defense_stance') pose = 'warmupA';
    else if (anim === 'slide_tackle' || anim === 'caido' || anim === 'gk_dive') pose = 'sitR';
    if (pose) return framePose(look, dir, pose);
    return sheet && sheet[dir] ? sheet[dir].idle : null;
  }

  function desenharAtor(g, j, quem) {
    if (!j) return;
    const look = quem === 'gkA' ? lookGKA : quem === 'gkB' ? lookGKB : lookDe(j.id);
    const frame = frameDeAtor(look, j, animClock);
    const p = toS(j.x, j.y);
    const s = layout.escala, ss = s / 2.2;
    const ehHumano = j.id === ID_HUMANO;
    const time = j.time || (quem === 'gkB' ? 'B' : 'A');
    const cor = time === 'A' ? TIMES.A.cor : TIMES.B.cor;
    const timeCor = time === 'A' ? TIMES.A : TIMES.B;
    const slide = j.anim === 'slide_tackle', caido = j.anim === 'caido';
    const z = (j.z || 0) * s;
    const wobble = caido ? Math.sin(animClock * 24) * 2.2 * ss : 0;
    const donoBola = sessao && sessao.e && sessao.e.bola.modo === 'dominada' && sessao.e.bola.dono === j.id;
    const gk = quem === 'gkA' || quem === 'gkB';

    // sombra
    g.fillStyle = 'rgba(0,0,0,0.38)';
    g.beginPath();
    g.ellipse(p.x, p.y + 2, (slide ? 9 : 6.2) * ss, 2.6 * ss, 0, 0, Math.PI * 2);
    g.fill();

    // anel do time
    g.strokeStyle = cor;
    g.lineWidth = Math.max(1, (ehHumano ? 2 : 1.2) * (s / 3));
    g.beginPath();
    g.ellipse(p.x, p.y + 2, 6.4 * ss, 2.8 * ss, 0, 0, Math.PI * 2);
    g.stroke();

    // posse: anel claro pulsando no chão
    if (donoBola) {
      const pulso = 0.65 + 0.35 * Math.sin(animClock * 6);
      g.strokeStyle = time === 'A' ? 'rgba(147,197,253,' + pulso.toFixed(2) + ')' : 'rgba(252,165,165,' + pulso.toFixed(2) + ')';
      g.lineWidth = Math.max(1.5, 2 * (s / 3));
      g.beginPath();
      g.ellipse(p.x, p.y + 2, 8.6 * ss, 3.8 * ss, 0, 0, Math.PI * 2);
      g.stroke();
    }

    // marcação do jogador controlado: anel amarelo + seta flutuante
    if (ehHumano) {
      const pulso = 0.75 + 0.25 * Math.sin(animClock * 4.5);
      g.strokeStyle = 'rgba(250,204,21,' + pulso.toFixed(2) + ')';
      g.lineWidth = Math.max(1.5, 2.2 * (s / 3));
      g.beginPath();
      g.ellipse(p.x, p.y + 2, 9.8 * ss, 4.2 * ss, 0, 0, Math.PI * 2);
      g.stroke();
      const setaY = p.y - 27 * ss + Math.sin(animClock * 3.2) * 1.5;
      g.fillStyle = '#facc15';
      g.beginPath();
      g.moveTo(p.x, setaY + 4 * ss);
      g.lineTo(p.x - 4 * ss, setaY);
      g.lineTo(p.x + 4 * ss, setaY);
      g.closePath();
      g.fill();
    }

    // sprite
    if (frame) {
      const w = frame.width * ss, h = frame.height * ss;
      g.drawImage(frame, Math.round(p.x - w / 2 + wobble), Math.round(p.y - h + 4 * ss - z), Math.round(w), Math.round(h));
    } else {
      // fallback sem sprites: corpo e cabeça em blocos
      const alt = 18 * ss, lar = 8 * ss;
      g.fillStyle = timeCor.cor;
      g.fillRect(Math.round(p.x - lar / 2 + wobble), Math.round(p.y - alt - z), Math.round(lar), Math.round(alt * 0.65));
      g.fillStyle = '#d19a70';
      g.fillRect(Math.round(p.x - 4 * ss + wobble), Math.round(p.y - alt - 4 * ss - z), Math.round(8 * ss), Math.round(8 * ss));
      g.fillStyle = timeCor.corEscura;
      g.fillRect(Math.round(p.x - lar / 2 + wobble), Math.round(p.y - alt * 0.45 - z), Math.round(lar), Math.round(alt * 0.2));
    }

    // número/identificação
    const num = j.id === ID_HUMANO ? 'VOCÊ' : gk ? 'GK' : (time === 'A' ? 'A' : 'B') + (j.id.split('-')[1] || '');
    g.font = 'bold ' + Math.max(7, Math.round(3.0 * ss)) + 'px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    g.fillStyle = 'rgba(0,0,0,0.72)';
    const nomeY = p.y - 25 * ss - z;
    g.fillText(num, Math.round(p.x) + 1, Math.round(nomeY) + 1);
    g.fillStyle = ehHumano ? '#fef08a' : gk ? '#fef9c3' : timeCor.corClara;
    g.fillText(num, Math.round(p.x), Math.round(nomeY));

    // estamina do jogador local (barra fina sob os pés)
    if (ehHumano) {
      const bw = 17 * ss, bx = p.x - bw / 2, by = p.y + 6 * ss;
      g.fillStyle = 'rgba(0,0,0,0.62)';
      g.fillRect(Math.round(bx), Math.round(by), Math.round(bw), Math.max(2, Math.round(1.2 * ss)));
      const pct = clamp(j.estamina || 0, 0, 1);
      g.fillStyle = pct < 0.25 ? '#ef4444' : pct < 0.5 ? '#facc15' : '#4ade80';
      g.fillRect(Math.round(bx), Math.round(by), Math.round(bw * pct), Math.max(2, Math.round(1.2 * ss)));
    }

    // efeitos de ação
    if (j.anim === 'skill_move_spin') {
      g.strokeStyle = 'rgba(250,204,21,0.85)';
      g.lineWidth = Math.max(1.5, 2 * (s / 3));
      g.beginPath();
      g.arc(p.x, p.y - 8 * ss, 9 * ss, animClock * 12, animClock * 12 + Math.PI * 1.35);
      g.stroke();
    } else if (j.anim === 'power_shot') {
      g.strokeStyle = 'rgba(248,113,113,0.9)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(p.x, p.y - 6 * ss, 11 * ss, 0, Math.PI);
      g.stroke();
    } else if (slide) {
      g.fillStyle = 'rgba(187,247,208,0.38)';
      g.fillRect(Math.round(p.x - 8 * ss), Math.round(p.y - 1), Math.round(16 * ss), Math.max(2, Math.round(2 * ss)));
    } else if (caido) {
      g.fillStyle = '#facc15';
      g.font = 'bold ' + Math.max(8, Math.round(5 * ss)) + 'px monospace';
      g.fillText('★', p.x - 6 * ss + Math.sin(animClock * 12) * 4, p.y - 20 * ss);
      g.fillText('★', p.x + 6 * ss + Math.cos(animClock * 9) * 3, p.y - 22 * ss);
    }

    // medidor de chute do jogador local
    if (ehHumano && j.medidor !== null && j.medidor !== undefined) {
      const L = regras(), verde = (L && L.VERDE) || [0.72, 0.88], max = (L && L.C && L.C.medidorMax) || 1.15;
      const mx = Math.round(p.x + 13 * ss), my = Math.round(p.y - 25 * ss - z);
      const mw = Math.max(5, Math.round(2.8 * ss)), mh = Math.max(24, Math.round(14 * ss));
      g.fillStyle = '#090d16';
      g.fillRect(mx - 1, my - 1, mw + 2, mh + 2);
      g.fillStyle = '#1e293b';
      g.fillRect(mx, my, mw, mh);
      const top = Math.round(my + mh * (1 - clamp(verde[1] / max, 0, 1)));
      const bot = Math.round(my + mh * (1 - clamp(verde[0] / max, 0, 1)));
      g.fillStyle = '#22c55e';
      g.fillRect(mx, top, mw, Math.max(3, bot - top));
      const fill = Math.round(clamp(j.medidor / max, 0, 1) * mh);
      const noVerde = j.medidor >= verde[0] && j.medidor <= verde[1];
      g.fillStyle = noVerde ? '#4ade80' : '#facc15';
      g.fillRect(mx, my + mh - fill, mw, fill);
    }
  }

  function desenharBola(g) {
    const e = sessao && sessao.e;
    if (!e || !e.bola) return;
    const b = e.bola, p = toS(b.x, b.y), s = layout.escala, raio = Math.max(2.6, 2.7 * (s / 3));
    const z = (b.z || 0) * s * 0.6;
    // rastro de chute
    if (Math.hypot(b.vx || 0, b.vy || 0) > 45) {
      const ant = toS(b.x - b.vx * 0.045, b.y - b.vy * 0.045);
      g.strokeStyle = 'rgba(248,250,252,0.35)';
      g.lineWidth = raio * 1.3;
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(ant.x, ant.y); g.lineTo(p.x, p.y - z); g.stroke();
    }
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath(); g.ellipse(p.x, p.y + 2, raio * 1.2, raio * 0.55, 0, 0, Math.PI * 2); g.fill();
    const by = p.y - z;
    g.fillStyle = '#f8fafc';
    g.beginPath(); g.arc(p.x, by, raio, 0, Math.PI * 2); g.fill();
    const giro = Math.sin(animClock * 17) * raio * 0.45;
    g.fillStyle = '#15151b';
    g.fillRect(Math.round(p.x + giro - raio * 0.22), Math.round(by - raio * 0.22), Math.max(1.5, raio * 0.45), Math.max(1.5, raio * 0.45));
    g.strokeStyle = '#1e293b';
    g.lineWidth = 1;
    g.beginPath(); g.arc(p.x, by, raio, 0, Math.PI * 2); g.stroke();
    // indicador de posse: pequeno losango sobre a bola
    if (b.modo === 'dominada' && b.dono) {
      const dono = e.jogadores[b.dono];
      if (dono) {
        const t = dono.time === 'A' ? TIMES.A : TIMES.B;
        g.fillStyle = t.corClara;
        g.beginPath();
        g.moveTo(p.x, by - raio * 2.2);
        g.lineTo(p.x + raio * 0.8, by - raio * 1.4);
        g.lineTo(p.x, by - raio * 0.6);
        g.lineTo(p.x - raio * 0.8, by - raio * 1.4);
        g.closePath();
        g.fill();
      }
    }
  }

  function desenharCampo(g) {
    const l = layout, q = l.q, s = l.escala;
    // fundo noturno da praça
    const grad = g.createLinearGradient ? g.createLinearGradient(0, 0, 0, l.ch) : null;
    if (grad) {
      grad.addColorStop(0, '#06110c'); grad.addColorStop(0.55, '#0a1a12'); grad.addColorStop(1, '#07130e');
      g.fillStyle = grad;
    } else g.fillStyle = '#07130e';
    g.fillRect(0, 0, l.cw, l.ch);

    // halo dos postes de luz
    if (g.createRadialGradient) {
      for (const [hx, hy] of [[0.13, 0.16], [0.87, 0.16], [0.13, 0.84], [0.87, 0.84]]) {
        const rg = g.createRadialGradient(l.cw * hx, l.ch * hy, 0, l.cw * hx, l.ch * hy, Math.min(l.cw, l.ch) * 0.34);
        rg.addColorStop(0, 'rgba(255,224,156,0.10)');
        rg.addColorStop(0.4, 'rgba(255,207,120,0.035)');
        rg.addColorStop(1, 'rgba(255,200,110,0)');
        g.fillStyle = rg;
        g.fillRect(0, 0, l.cw, l.ch);
      }
    }

    // calçada/alambrado em volta
    const borda = 6;
    retangulo(g, -borda - 3, -borda - 3, q.w + borda + 3, q.h + borda + 3, '#101b16');
    retangulo(g, -borda, -borda, q.w + borda, q.h + borda, '#18271f');
    // postes do alambrado
    g.strokeStyle = 'rgba(163,181,168,0.48)';
    g.lineWidth = Math.max(1, s * 0.55);
    for (let x = 0; x <= q.w; x += 22) {
      linhaMundo(g, x, -borda, x, -borda);
      const a = toS(x, -borda), b = toS(x, -borda);
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y - 7 * (s / 3)); g.stroke();
      const c = toS(x, q.h + borda);
      g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(c.x, c.y - 7 * (s / 3)); g.stroke();
    }
    for (let y = 0; y <= q.h; y += 22) {
      const a = toS(-borda, y), b = toS(-borda, y);
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(a.x, a.y - 7 * (s / 3)); g.stroke();
      const c = toS(q.w + borda, y);
      g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(c.x, c.y - 7 * (s / 3)); g.stroke();
    }

    // gramado sintético listrado (o mesmo verde do campo da praça)
    const faixas = 8;
    for (let i = 0; i < faixas; i++) {
      const y0 = (q.h / faixas) * i, y1 = (q.h / faixas) * (i + 1);
      retangulo(g, 0, y0, q.w, y1, i % 2 ? '#23783f' : '#1e6b38');
    }
    // textura sutil de grama
    g.fillStyle = 'rgba(255,255,255,0.025)';
    for (let i = 0; i < 9; i++) retangulo(g, 0, (q.h / 9) * i + 2, q.w, (q.h / 9) * i + 3, 'rgba(0,0,0,0.045)');

    // linhasbrancas
    g.strokeStyle = 'rgba(248,250,252,0.90)';
    g.lineWidth = Math.max(1, s * 0.55);
    caminhoRetangulo(g, 0, 0, q.w, q.h); g.stroke();
    linhaMundo(g, 0, q.h / 2, q.w, q.h / 2);
    circuloMundo(g, q.w / 2, q.h / 2, 18);
    g.fillStyle = 'rgba(248,250,252,0.9)';
    const centro = toS(q.w / 2, q.h / 2);
    g.beginPath(); g.arc(centro.x, centro.y, Math.max(1, s * 0.75), 0, Math.PI * 2); g.fill();

    // grandes áreas
    const G = q.gol, area = q.area;
    caminhoRetangulo(g, G.x - area.meia, 0, G.x + area.meia, area.prof); g.stroke();
    caminhoRetangulo(g, G.x - area.meia, q.h - area.prof, G.x + area.meia, q.h); g.stroke();
    // pequenas áreas
    caminhoRetangulo(g, G.x - 18, 0, G.x + 18, 12); g.stroke();
    caminhoRetangulo(g, G.x - 18, q.h - 12, G.x + 18, q.h); g.stroke();
    // marcas de pênalti
    for (const yy of [14, q.h - 14]) {
      const p = toS(G.x, yy);
      g.fillStyle = 'rgba(248,250,252,0.9)';
      g.beginPath(); g.arc(p.x, p.y, Math.max(1, s * 0.65), 0, Math.PI * 2); g.fill();
    }
    // semicírculos das áreas
    for (const [yy, ini, fim] of [[area.prof, -Math.PI / 2, Math.PI / 2], [q.h - area.prof, Math.PI / 2, Math.PI * 1.5]]) {
      const p = toS(G.x, yy);
      g.beginPath();
      if (l.rotacionado) g.arc(p.x, p.y, 10 * s, ini + Math.PI / 2, fim + Math.PI / 2);
      else g.arc(p.x, p.y, 10 * s, ini, fim);
      g.stroke();
    }

    // gols com rede (Norte = azul defende, Sul = vermelho defende)
    desenharGol(g, 'N');
    desenharGol(g, 'S');

    // etiquetas dos times atrás dos gols
    const labelA = toS(q.w / 2, -l.fundo - 2);
    const labelB = toS(q.w / 2, q.h + l.fundo + 2);
    g.font = 'bold ' + Math.max(8, Math.round(2.5 * s)) + 'px monospace';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(147,197,253,0.8)';
    g.fillText('AZUL', labelA.x, labelA.y - (l.rotacionado ? 0 : 4));
    g.fillStyle = 'rgba(252,165,165,0.8)';
    g.fillText('VERMELHO', labelB.x, labelB.y + (l.rotacionado ? 0 : 4));
  }

  function desenharGol(g, lado) {
    const l = layout, q = l.q, G = q.gol;
    const y0 = lado === 'N' ? -l.fundo : q.h;
    const y1 = lado === 'N' ? 0 : q.h + l.fundo;
    retangulo(g, G.x - G.meia, y0, G.x + G.meia, y1, 'rgba(248,250,252,0.09)');
    g.strokeStyle = 'rgba(226,232,240,0.40)';
    g.lineWidth = 1;
    caminhoRetangulo(g, G.x - G.meia, y0, G.x + G.meia, y1); g.stroke();
    // malha
    g.strokeStyle = 'rgba(226,232,240,0.24)';
    for (let x = G.x - G.meia + 3; x < G.x + G.meia; x += 4) linhaMundo(g, x, y0, x, y1);
    for (let y = y0 + 2; y < y1; y += 3) linhaMundo(g, G.x - G.meia, y, G.x + G.meia, y);
    // traves
    g.strokeStyle = '#f8fafc';
    g.lineWidth = Math.max(1.5, l.escala * 0.8);
    linhaMundo(g, G.x - G.meia, 0, G.x - G.meia, y1);
    linhaMundo(g, G.x + G.meia, 0, G.x + G.meia, y1);
    if (lado === 'S') linhaMundo(g, G.x - G.meia, q.h, G.x + G.meia, q.h);
    else linhaMundo(g, G.x - G.meia, 0, G.x + G.meia, 0);
  }

  function desenhar() {
    if (!ctx || !sessao || !layout) return;
    const g = ctx, l = layout, e = sessao.e;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    g.globalAlpha = 1;
    desenharCampo(g);

    // desenháveis ordenados pela profundidade da tela
    const itens = [];
    for (const id of e.ordem) {
      const j = e.jogadores[id];
      if (!j) continue;
      const p = toS(j.x, j.y);
      itens.push({ tipo: 'j', y: p.y, j });
    }
    if (e.goleiros.A) { const p = toS(e.goleiros.A.x, e.goleiros.A.y); itens.push({ tipo: 'gk', y: p.y, j: e.goleiros.A, quem: 'gkA' }); }
    if (e.goleiros.B) { const p = toS(e.goleiros.B.x, e.goleiros.B.y); itens.push({ tipo: 'gk', y: p.y, j: e.goleiros.B, quem: 'gkB' }); }
    itens.sort((a, b) => a.y - b.y);
    for (const item of itens) desenharAtor(g, item.j, item.quem);
    desenharBola(g);

    // banners: gol e preparação
    if (e.fase === 'gol' && bannerGol) {
      const t = bannerGol.time === 'blue' ? TIMES.A : TIMES.B;
      const cx = l.cw / 2, cy = l.ch * 0.46;
      const largura = Math.min(l.cw * 0.8, 460);
      g.fillStyle = 'rgba(3,8,6,0.82)';
      g.fillRect(cx - largura / 2, cy - 26, largura, 52);
      g.strokeStyle = t.cor;
      g.lineWidth = 2;
      g.strokeRect(cx - largura / 2, cy - 26, largura, 52);
      g.font = 'bold ' + Math.max(16, Math.round(Math.min(l.cw, l.ch) * 0.045)) + 'px monospace';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = t.corClara;
      g.fillText('GOL DO ' + t.nome + '!', cx, cy - 7);
      const estado = estadoPublico(sessao);
      g.font = 'bold ' + Math.max(11, Math.round(Math.min(l.cw, l.ch) * 0.028)) + 'px monospace';
      g.fillStyle = '#f8fafc';
      g.fillText('AZUL ' + estado.score.blue + '  ×  ' + estado.score.red + ' VERMELHO', cx, cy + 15);
    } else if (e.fase === 'preparando') {
      const cx = l.cw / 2, cy = l.ch * 0.42;
      g.fillStyle = 'rgba(3,8,6,0.65)';
      const largura = Math.min(l.cw * 0.56, 330);
      g.fillRect(cx - largura / 2, cy - 24, largura, 48);
      g.font = 'bold ' + Math.max(13, Math.round(Math.min(l.cw, l.ch) * 0.035)) + 'px monospace';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#fef08a';
      const seg = Math.ceil(e.faseT || 0);
      g.fillText(seg > 0 ? 'PREPARE-SE  ' + seg : 'VAI!', cx, cy);
    }

    // aviso de gol de ouro forçado? (o tempo esgotado com empate encerra direto)
    if (sessao.encerrada && e.fase === 'fim') {
      g.fillStyle = 'rgba(2,6,4,0.18)';
      g.fillRect(0, 0, l.cw, l.ch);
    }
  }

  /* --------------------------- abertura / destruição ---------------- */
  function limparCanvas() {
    if (raizEl && raizEl.parentNode) raizEl.parentNode.removeChild(raizEl);
    raizEl = null;
    canvasEl = null;
    ctx = null;
    layout = null;
    if (containerAtual && containerAtual.style) {
      try { containerAtual.style.position = estiloContainerAnterior || ''; } catch (_) { /* ok */ }
    }
    estiloContainerAnterior = null;
  }
  function pararSessaoAtual() {
    pararLoop();
    sessao = null;
    bannerGol = null;
    acumuloEstado = 0;
    acumuloTick = 0;
    ultimoTick = null;
  }
  function open(op) {
    op = op || {};
    const container = op.container || (op.el && op.el.nodeType ? op.el : null);
    if (!container || typeof container.appendChild !== 'function') {
      throw new Error('FutebolPartida.open: informe um container DOM válido em { container }.');
    }
    if (typeof document !== 'undefined' && typeof document.createElement !== 'function' && raiz.document && typeof raiz.document.createElement === 'function') {
      // segue usando o document global
    }
    const doc = raiz.document || (typeof document !== 'undefined' ? document : null);
    if (!doc || typeof doc.createElement !== 'function') throw new Error('FutebolPartida.open: ambiente sem document.');
    // reabertura no mesmo módulo: não duplica canvas nem listeners
    if (raizEl) { pararSessaoAtual(); limparCanvas(); }
    opcoesSessao = {
      container, playerProfile: op.playerProfile || op.perfil || null,
      duration: Number.isFinite(op.duration) ? op.duration : Number.isFinite(op.duracao) ? op.duracao : CONFIG.duracao,
      dificuldade: op.dificuldade, skills: op.skills, seed: op.seed,
    };
    containerAtual = container;
    saiu = false;
    sessao = criarSessao(opcoesSessao);
    sessao.rodando = true;
    sessao.pausado = false;
    criarLooks();
    configurarCanvas();
    teclado();
    desenhar();
    emitir('tick', { timeLeft: estadoPublico(sessao).timeLeft });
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
  function restart() {
    if (!containerAtual) return false;
    pararLoop();
    sessao = criarSessao(opcoesSessao || {});
    sessao.rodando = true;
    sessao.pausado = false;
    criarLooks();
    bannerGol = null;
    acumuloEstado = 0;
    acumuloTick = 0;
    ultimoTick = null;
    ultimoFrame = 0;
    acumulado = 0;
    teclado();
    redimensionar();
    desenhar();
    emitir('tick', { timeLeft: estadoPublico(sessao).timeLeft });
    emitir('state', estadoPublico(sessao));
    iniciarLoop();
    return true;
  }
  function destroy() {
    pararSessaoAtual();
    soltarTeclado();
    pararObservador();
    limparCanvas();
    containerAtual = null;
    opcoesSessao = null;
    saiu = false;
    ouvintes.clear();
    looksIA.clear();
    lookHumano = null;
    lookGKA = null;
    lookGKB = null;
  }
  function sair() {
    if (saiu) return;
    saiu = true;
    if (sessao) { sessao.rodando = false; sessao.pausado = true; }
    pararLoop();
    soltarTeclado();
    emitir('state', estadoPublico(sessao));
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
    VERSAO: 1,
    CONFIG,
    open, close, restart, destroy, getState, on, off, input,
    _logica: {
      criar: criarSessao,
      passo,
      getEstado: estadoPublico,
      iaEntrada,
      normalizarConfig,
      regras,
      ID_HUMANO,
      TIMES,
    },
  };

  DL.FutebolPartida = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})();
