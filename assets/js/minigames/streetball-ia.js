/* Bots do Streetball: só produzem os mesmos controles dos humanos. O host roda
   as regras e mantém uma memória por bot; nenhum estado da partida é alterado aqui. */
(function () {
  'use strict';
  const root = typeof window !== 'undefined' ? window : globalThis;
  const DL = root.DL = root.DL || {};
  const regras = () => DL.StreetballLogica ||
    (typeof module !== 'undefined' && module.exports ? require('./streetball-logica.js') : null);
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const distancia = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const neutra = () => ({ mx: 0, my: 0, correr: false, arremesso: false, defesa: false,
    passe: false, toco: false, roubo: false, drible: null, alvoPasse: null });

  function inicializar(mem, estado, id) {
    if (mem.id === id && Number.isInteger(mem.rng)) return;
    let seed = (estado.rng >>> 0) || 1;
    for (let i = 0; i < id.length; i++) seed = Math.imul(seed ^ id.charCodeAt(i), 16777619) >>> 0;
    Object.assign(mem, { id, rng: seed || 1, idade: 0, posse: 0,
      dribleEm: 0.5, passeEm: 0, rouboEm: 0.5, puloEm: 0, reagirEm: 0.18, medidorAlvo: null });
  }
  function sorteio(mem) {
    mem.rng = (Math.imul(mem.rng, 1664525) + 1013904223) >>> 0;
    return mem.rng / 4294967296;
  }
  function andar(inp, j, x, y, q, correr) {
    const dx = clamp(x, 5, q.w - 5) - j.x, dy = clamp(y, 5, q.h - 5) - j.y;
    const d = Math.hypot(dx, dy);
    // Chegada suave evita oscilar em volta do ponto de marcação/apoio.
    if (d > 1.5) { inp.mx = dx / Math.max(6, d); inp.my = dy / Math.max(6, d); }
    inp.correr = !!(correr && d > 12 && j.estamina > 0.3 && !j.cansado);
  }
  const livre = (j, adversarios) => adversarios.reduce((d, o) => Math.min(d, distancia(j, o)), 999);
  function corredor(a, b, adversarios) {
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1;
    return adversarios.every((o) => {
      const u = ((o.x - a.x) * dx + (o.y - a.y) * dy) / l2;
      return u < 0.1 || u > 0.95 || Math.hypot(o.x - a.x - dx * u, o.y - a.y - dy * u) > 8;
    });
  }

  function entrada(estado, id, mem, dt) {
    const inp = neutra(), L = regras();
    if (!L || !estado || !estado.jogadores || !estado.jogadores[id] || !mem || typeof mem !== 'object') return inp;
    const j = estado.jogadores[id], q = estado.quadra || L.QUADRA, b = estado.bola;
    if (!b || !q || !q.aro) return inp;
    inicializar(mem, estado, id);
    dt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    mem.idade += dt;
    if (estado.fase !== 'jogando') { mem.posse = 0; mem.medidorAlvo = null; return inp; }
    if (mem.idade < mem.reagirEm || j.travado > 0) return inp;

    const todos = (estado.ordem || Object.keys(estado.jogadores)).map((pid) => estado.jogadores[pid]).filter(Boolean);
    const time = todos.filter((o) => o.time === j.time), adversarios = todos.filter((o) => o.time !== j.time);
    const dono = estado.jogadores[b.dono], comBola = b.modo === 'dominada' && b.dono === id;
    const indice = time.findIndex((o) => o.id === id);
    const dAro = distancia(j, q.aro), espaco = livre(j, adversarios);

    if (comBola) {
      mem.posse += dt;
      if (estado.limpar) {
        mem.medidorAlvo = null;
        andar(inp, j, q.aro.x + (indice % 2 ? -1 : 1) * q.raio2 * 0.35,
          Math.min(q.h - 5, q.aro.y + q.raio2 + 12), q, true);
        return inp;
      }
      if (j.medidor != null) {
        if (mem.medidorAlvo == null) {
          const v = L.VERDE;
          // Variar o tempo de soltura: ~70% no verde se livre, menos sob pressão.
          mem.medidorAlvo = sorteio(mem) < (espaco > L.C.contestar ? 0.7 : 0.45)
            ? v[0] + 0.02 + sorteio(mem) * Math.max(0, v[1] - v[0] - 0.04)
            : v[0] - 0.08 - sorteio(mem) * 0.16;
          mem.medidorAlvo = Math.min(mem.medidorAlvo, L.C.medidorMax - 0.02);
        }
        inp.arremesso = j.medidor < mem.medidorAlvo;
        return inp;
      }
      mem.medidorAlvo = null;
      let passe = null, melhor = espaco + 6;
      for (const comp of time) {
        if (comp.id === id || comp.travado > 0 || distancia(comp, j) < 12) continue;
        const abertura = livre(comp, adversarios);
        if (abertura > melhor && corredor(j, comp, adversarios)) { melhor = abertura; passe = comp; }
      }
      if (passe && mem.posse > 0.55 && mem.idade >= mem.passeEm) {
        inp.passe = true; inp.alvoPasse = passe.id;
        mem.passeEm = mem.idade + 1.5; mem.posse = 0;
        return inp;
      }
      if (dAro < q.garrafao.h * 0.68 && j.estamina > 0.35 && espaco > 10) {
        andar(inp, j, q.aro.x, q.aro.y + 7, q, true);
        inp.correr = true; inp.arremesso = true;
        return inp;
      }
      if (mem.posse > 0.8 && dAro < q.raio2 + 12 && (espaco > L.C.contestar || mem.posse > 3.2)) {
        inp.arremesso = true;
        return inp;
      }
      const lado = j.x < q.aro.x ? -1 : 1;
      andar(inp, j, q.aro.x + lado * 10, q.aro.y + q.garrafao.h * 0.65, q, espaco > 12);
      if (espaco < L.C.contestar && j.estamina > 0.25 && mem.idade >= mem.dribleEm && j.animT <= 0) {
        inp.drible = ['cross', 'pernas', 'costas', 'giro'][Math.floor(sorteio(mem) * 4)];
        mem.dribleEm = mem.idade + 1.1 + sorteio(mem) * 0.7;
      }
      return inp;
    }

    mem.posse = 0; mem.medidorAlvo = null;
    if (b.modo === 'solta' || b.modo === 'arremesso') {
      // A cesta é o alvo de um arremesso; bola solta usa a posição atual e sua velocidade.
      const alvo = b.modo === 'arremesso' ? q.aro : { x: b.x + (b.vx || 0) * 0.1, y: b.y + (b.vy || 0) * 0.1 };
      andar(inp, j, alvo.x + (indice - (time.length - 1) / 2) * 9, alvo.y + 8, q, true);
      const atirador = estado.jogadores[b.atirador];
      const podeTocar = b.modo === 'arremesso' && atirador && atirador.time !== j.time &&
        distancia(j, atirador) < L.C.alcanceToco && (b.t || 0) < (b.bloqueavel || 0.3);
      const podeRebater = b.modo === 'solta' && distancia(j, b) < 13 && b.z > 10 && b.z < 45;
      if ((podeTocar || podeRebater) && j.z <= 0 && mem.idade >= mem.puloEm) {
        inp.toco = true; mem.puloEm = mem.idade + 0.85;
      }
      return inp;
    }
    if (j.time === estado.posse) {
      // Abrir duas alas e cortar em direção ao aro, em vez de perseguir quem tem a bola.
      const lado = indice % 2 ? -1 : 1;
      const corte = Math.sin(estado.t * 0.55 + indice * 2) * 8;
      let x = q.aro.x + lado * Math.min(q.w * 0.32, q.raio2 * 0.8);
      const y = q.aro.y + q.raio2 * 0.75 + corte;
      if (dono && Math.abs(x - dono.x) < 13) x = q.aro.x - lado * q.raio2 * 0.7;
      andar(inp, j, x, y, q, false);
      return inp;
    }
    // Atribuição estável por jogador impede que todos marquem o portador da bola.
    const alvo = adversarios[indice % Math.max(1, adversarios.length)] || dono;
    if (!alvo) return inp;
    const da = Math.max(1, distancia(alvo, q.aro));
    const recuo = alvo.id === b.dono ? 8 : 11;
    andar(inp, j, alvo.x + (q.aro.x - alvo.x) / da * recuo,
      alvo.y + (q.aro.y - alvo.y) / da * recuo, q, distancia(j, alvo) > 22);
    inp.defesa = distancia(j, alvo) < 24;
    if (dono && distancia(j, dono) < L.C.alcanceRoubo * 0.85 && dono.medidor == null &&
        j.cdRoubo <= 0 && mem.idade >= mem.rouboEm) {
      inp.roubo = sorteio(mem) < 0.45;
      mem.rouboEm = mem.idade + 1.3 + sorteio(mem) * 1.2;
    }
    if (dono && dono.medidor != null && dono.medidor > L.VERDE[0] - 0.06 &&
        distancia(j, dono) < L.C.alcanceToco && j.z <= 0 && mem.idade >= mem.puloEm) {
      inp.toco = true; mem.puloEm = mem.idade + 0.85;
    }
    return inp;
  }

  const api = { entrada };
  DL.StreetballIA = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
