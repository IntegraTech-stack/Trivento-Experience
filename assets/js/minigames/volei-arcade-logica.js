/* Trivento Experience — EDUCAÇÃO FÍSICA · a lógica do VÔLEI ARCADE (1 × 1 contra o professor), vista de lado.
   Sem desenho: só regras e física, para o volei.js desenhar e para os testes (tests/volei-arcade.test.cjs).

   O mundo é medido em pixels da arte (o boneco do jogo tem 31 px): quadra de 320 px, rede no meio (x 160),
   chão em y 150, a fita de cima da rede em y 110. O jogador fica à DIREITA, o professor à esquerda.
     mover  -1..1    andar (no ar, um pouco mais devagar)
     pular  true     pula (só do chão)
     bater  true     no chão: 1º toque = manchete que levanta a bola perto da rede; 2º toque = passa por cima
                     no ar perto da rede = CORTADA (forte, para baixo); no ar longe da rede = ataque em arco
   Ponto quando a bola cai no chão: no lado do professor, ponto seu; no seu lado, ponto dele. A rede devolve a bola.
   Quem fez o ponto saca. Vence quem fizer 5 primeiro (a mesma regra do vôlei anterior).
   A cortada pode mirar curta (segurando para o lado da rede) ou funda (segurando para trás). */
(function () {
  'use strict';
  const DL = typeof window !== 'undefined' ? (window.DL || (window.DL = {})) : (globalThis.DL || (globalThis.DL = {}));

  const W = 320, REDE_X = 160, CHAO = 150, REDE_TOPO = 110, RAIO = 3;
  const G_BOLA = 300, G_ATLETA = 640, PULO = 205, VEL = 98, PONTOS = 5;
  const MODOS = Object.freeze({
    facil: Object.freeze({ nome: 'Fácil', vel: 64, reacao: 0.42, erro: 15, corta: 0.3, forca: 0.88, defesa: 0.2 }),
    medio: Object.freeze({ nome: 'Médio', vel: 82, reacao: 0.24, erro: 8, corta: 0.6, forca: 1, defesa: 0.45 }),
    dificil: Object.freeze({ nome: 'Difícil', vel: 100, reacao: 0.1, erro: 3, corta: 0.88, forca: 1.12, defesa: 0.7 }),
  });
  const LIM = { jogador: [REDE_X + 10, W - 10], professor: [10, REDE_X - 10] };
  const DIR = { jogador: -1, professor: 1 }; // para onde cada um ataca
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // a bola em arco: sai de (bx, by), sobe até apexY e desce passando por (tx, ty)
  function arco(bx, by, tx, ty, apexY) {
    apexY = Math.min(apexY, by - 4);
    const vy = -Math.sqrt(2 * G_BOLA * (by - apexY)), tSobe = -vy / G_BOLA, tDesce = Math.sqrt(2 * Math.max(1, ty - apexY) / G_BOLA);
    return { vx: (tx - bx) / (tSobe + tDesce), vy };
  }
  // simula a bola (sem ninguém tocar) e devolve onde/quando ela passa pela altura y descendo no lado pedido
  function prever(b, yAlvo, lado, maxT) {
    let x = b.x, y = b.y, vx = b.vx, vy = b.vy;
    const dt = 1 / 120;
    for (let t = 0; t < (maxT || 4); t += dt) {
      vy += G_BOLA * dt; x += vx * dt; y += vy * dt;
      if (x < RAIO) { x = RAIO; vx = Math.abs(vx) * 0.6; }
      if (x > W - RAIO) { x = W - RAIO; vx = -Math.abs(vx) * 0.6; }
      if (vy > 0 && y >= yAlvo) {
        const doLado = lado === 'professor' ? x < REDE_X : x > REDE_X;
        return doLado ? { x, t } : null;
      }
    }
    return null;
  }

  function criar(modo, opcoes) {
    const cfg = MODOS[modo];
    if (!cfg) throw new RangeError('Escolha uma dificuldade válida para o vôlei.');
    const rnd = (opcoes && opcoes.rnd) || Math.random;
    // o TREINO (tutorial): ninguém vence, o seu saque não sai sozinho e o professor só saca quando o treino deixa
    const treino = !!(opcoes && opcoes.treino), podeSacar = (opcoes && opcoes.podeSacar) || (() => true);
    let s, ia;

    function atleta(lado, x) { return { lado, x, y: CHAO, vy: 0, noAr: false, cd: 0, anim: null, animT: 0, buffer: 0 }; }
    function reiniciar() {
      s = { modo, W, REDE_X, CHAO, REDE_TOPO, pontosJogador: 0, pontosProfessor: 0, vencedor: null, ultimoPonto: null,
        jogador: atleta('jogador', 270), professor: atleta('professor', 50), bola: null, saque: 'professor', espera: 1.1,
        toques: { jogador: 0, professor: 0 }, ultimoToque: null, pausa: 0, cortadas: 0, toquesJogador: 0, eventos: [] };
      ia = { reagir: 0, erro: 0, plano: null, ladoAntes: null, le: false };
      prepararSaque();
      return estado();
    }
    function prepararSaque() {
      const q = s.saque;
      s.jogador.x = q === 'jogador' ? 290 : 250; s.professor.x = q === 'professor' ? 30 : 70;
      for (const a of [s.jogador, s.professor]) { a.y = CHAO; a.vy = 0; a.noAr = false; a.anim = null; }
      s.bola = null; s.toques = { jogador: 0, professor: 0 }; s.ultimoToque = null;
      ia.plano = null;
    }
    function estado() {
      const c = (a) => Object.assign({}, a);
      return Object.assign({}, s, { jogador: c(s.jogador), professor: c(s.professor), bola: s.bola && c(s.bola), toques: c(s.toques), eventos: s.eventos.slice() });
    }
    const ev = (tipo, o) => s.eventos.push(Object.assign({ tipo }, o || {}));

    // o saque: a bola sai da mão de quem saca em arco até o fundo do outro lado
    function sacar(lado) {
      const a = s[lado], d = DIR[lado], tx = REDE_X + d * (70 + rnd() * 60);
      const bx = a.x + d * 4, by = a.y - 30;
      const v = arco(bx, by, tx, CHAO, REDE_TOPO - 46);
      s.bola = { x: bx, y: by, vx: v.vx, vy: v.vy, giro: 0, forte: false };
      s.ultimoToque = lado; s.toques[lado] = 1; s.espera = 0;
      a.anim = 'saque'; a.animT = 0.25; a.cd = 0.3;
      ev('saque', { lado, x: bx, y: by });
    }

    // alcance: no chão, da cintura ao alto da cabeça; no ar, da cabeça até o braço esticado
    function alcanca(a) {
      const b = s.bola; if (!b) return false;
      const dx = Math.abs(b.x - a.x);
      if (a.noAr) return dx < 15 && b.y > a.y - 50 && b.y < a.y - 12;
      if (a.lado === 'professor' && ia.le && b.forte) return dx < 26 && b.y > a.y - 40 && b.y < a.y + 2; // (o peixinho: ele leu a cortada)
      return dx < 15 && b.y > a.y - 38 && b.y < a.y - 2;
    }
    function bater(a, mira) {
      const b = s.bola, lado = a.lado, d = DIR[lado];
      const longeDaRede = Math.abs(a.x - REDE_X);
      let tipo;
      if (a.noAr && longeDaRede < 100 && b.y < CHAO - 40) {
        // CORTADA: reta e forte para o chão do outro lado; tem que passar por cima da fita
        tipo = 'cortada';
        const fundo = mira > 0 ? 120 : mira < 0 ? 28 : 70;
        let tx = REDE_X + d * fundo, ok = false;
        for (let k = 0; k < 8 && !ok; k++) {
          const yRede = b.y + (REDE_X - b.x) * ((CHAO - b.y) / (tx - b.x));
          if (yRede < REDE_TOPO - 3) ok = true; else tx += d * 18;
        }
        if (ok) {
          const vel = 250 * (lado === 'professor' ? cfg.forca : 1), dx = tx - b.x, dy = CHAO - b.y, n = Math.hypot(dx, dy);
          b.vx = (dx / n) * vel; b.vy = (dy / n) * vel - 20;
          b.forte = true;
        } else { // baixo demais: vira um ataque em arco
          tipo = 'ataque';
          const v = arco(b.x, b.y, REDE_X + d * (60 + rnd() * 60), CHAO, REDE_TOPO - 34); b.vx = v.vx; b.vy = v.vy; b.forte = false;
        }
      } else if (a.noAr || s.toques[lado] >= 1) {
        // passa por cima da rede em arco (ataque de longe ou o 2º toque)
        tipo = a.noAr ? 'ataque' : 'toque';
        const tx = REDE_X + d * (50 + rnd() * 90), v = arco(b.x, b.y, tx, CHAO, Math.min(REDE_TOPO - 34, b.y - 20));
        b.vx = v.vx; b.vy = v.vy; b.forte = false;
      } else {
        // 1º toque no chão: a manchete levanta a bola perto da rede, do seu lado, para você cortar
        tipo = 'manchete';
        const v = arco(b.x, b.y, REDE_X - d * 30, CHAO - 50, CHAO - 86); b.vx = v.vx; b.vy = v.vy; b.forte = false;
      }
      if (tipo !== 'cortada') b.forte = false;
      s.toques[lado]++; s.ultimoToque = lado; a.cd = 0.28; a.buffer = 0;
      a.anim = tipo; a.animT = tipo === 'cortada' ? 0.3 : 0.2;
      if (lado === 'jogador') { s.toquesJogador++; if (tipo === 'cortada') s.cortadas++; }
      if (tipo === 'cortada') s.pausa = 0.07; // (o impacto: o jogo congela por um instante)
      ev(tipo, { lado, x: b.x, y: b.y });
    }

    function marcarPonto(lado) {
      if (lado !== 'jogador' && lado !== 'professor') throw new TypeError('O ponto deve ser do jogador ou do professor.');
      if (s.vencedor) return false;
      if (lado === 'jogador') s.pontosJogador++; else s.pontosProfessor++;
      s.ultimoPonto = lado; s.saque = lado; s.bola = null; s.espera = 1.3;
      s[lado].anim = 'comemora'; s[lado].animT = 1.2;
      ev('ponto', { lado });
      if (treino) return true;
      if (s.pontosJogador >= PONTOS) s.vencedor = 'jogador';
      if (s.pontosProfessor >= PONTOS) s.vencedor = 'professor';
      return true;
    }

    function moverAtleta(a, mover, pular, dt) {
      const [x0, x1] = LIM[a.lado];
      a.x = clamp(a.x + mover * VEL * (a.lado === 'professor' ? (cfg.vel / VEL) * (ia.le && s.bola && s.bola.forte ? 1.6 : 1) : 1) * (a.noAr ? 0.8 : 1) * dt, x0, x1);
      if (pular && !a.noAr) { a.noAr = true; a.vy = -PULO; ev('pulo', { lado: a.lado }); }
      if (a.noAr) {
        a.vy += G_ATLETA * dt; a.y += a.vy * dt;
        if (a.y >= CHAO) { a.y = CHAO; a.vy = 0; a.noAr = false; }
      }
      a.cd = Math.max(0, a.cd - dt); a.buffer = Math.max(0, a.buffer - dt);
      if (a.animT > 0) { a.animT -= dt; if (a.animT <= 0) a.anim = null; }
    }

    // o professor: vai para onde a bola vai cair, levanta para si mesmo e às vezes corta
    function cerebro(dt) {
      const p = s.professor, b = s.bola, cmd = { mover: 0, pular: false, bater: false };
      if (!b) { cmd.mover = Math.sign(60 - p.x) * (Math.abs(60 - p.x) > 3 ? 1 : 0); return cmd; }
      const lado = b.x < REDE_X ? 'professor' : 'jogador';
      if (lado !== ia.ladoAntes) { ia.ladoAntes = lado; if (lado === 'professor' || b.vx < 0) { ia.le = !!b.forte && rnd() < cfg.defesa; ia.reagir = ia.le ? 0 : cfg.reacao; ia.erro = ia.le ? 0 : (rnd() * 2 - 1) * cfg.erro; } }
      const vem = b.x < REDE_X || b.vx < 0;
      if (!vem) { const base = 62; cmd.mover = Math.abs(base - p.x) > 4 ? Math.sign(base - p.x) : 0; return cmd; }
      if (ia.reagir > 0) { ia.reagir -= dt; return cmd; }
      let alvo = null;
      if (s.ultimoToque === 'professor' && s.toques.professor === 1) {
        // a bola levantada por ele mesmo: decide se corta
        if (!ia.plano) ia.plano = rnd() < cfg.corta ? 'corta' : 'passa';
        if (ia.plano === 'corta') {
          const pv = prever(b, CHAO - 62, 'professor');
          if (pv) {
            alvo = pv.x - 2;
            if (!p.noAr && Math.abs(p.x - alvo) < 10 && pv.t < 0.36 && pv.t > 0.18) cmd.pular = true;
          }
        }
      } else ia.plano = null;
      if (alvo == null) { const pv = prever(b, CHAO - 20, 'professor'); if (pv) alvo = pv.x + 3 + ia.erro; }
      if (alvo != null) { const d = alvo - p.x; cmd.mover = Math.abs(d) > 2 ? Math.sign(d) : 0; }
      if (alcanca(p) && p.cd <= 0) cmd.bater = true;
      return cmd;
    }

    function atualizar(dt, comandos) {
      dt = Math.min(0.05, Math.max(0, dt || 0));
      s.eventos = [];
      if (s.vencedor) return estado();
      const c = comandos || {};
      if (c.bater) s.jogador.buffer = 0.18; // (apertou um pouco antes: vale se a bola chegar logo)
      if (s.pausa > 0) { s.pausa -= dt; return estado(); }
      // o saque
      if (!s.bola) {
        s.espera -= dt;
        moverAtleta(s.jogador, s.saque === 'jogador' ? 0 : clamp(c.mover || 0, -1, 1), treino && s.saque !== 'jogador' && !!c.pular, dt);
        const ci = cerebro(dt); moverAtleta(s.professor, s.saque === 'professor' ? 0 : ci.mover, false, dt);
        if (s.espera <= 0) {
          if (s.saque === 'professor' && s.espera < -0.4 && podeSacar()) sacar('professor');
          else if (s.saque === 'jogador' && (s.jogador.buffer > 0 || (!treino && s.espera < -4))) sacar('jogador');
        }
        return estado();
      }
      moverAtleta(s.jogador, clamp(c.mover || 0, -1, 1), !!c.pular, dt);
      const ci = cerebro(dt);
      moverAtleta(s.professor, ci.mover, ci.pular, dt);
      // os toques (o seu com a "memória" de 0,18 s do botão)
      if (s.jogador.buffer > 0 && s.jogador.cd <= 0 && alcanca(s.jogador)) bater(s.jogador, (c.mover || 0) * -DIR.jogador);
      if (ci.bater && s.professor.cd <= 0 && alcanca(s.professor)) bater(s.professor, rnd() < 0.5 ? 1 : 0);
      // a bola
      const b = s.bola, x0 = b.x;
      b.vy += G_BOLA * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.giro += b.vx * dt * 0.08;
      if (b.x < RAIO) { b.x = RAIO; b.vx = Math.abs(b.vx) * 0.6; }
      if (b.x > W - RAIO) { b.x = W - RAIO; b.vx = -Math.abs(b.vx) * 0.6; }
      if (b.y < -80) { b.y = -80; b.vy = Math.abs(b.vy) * 0.5; }
      // a rede: passou por cima, troca de lado; bateu nela, volta
      if ((x0 - REDE_X) * (b.x - REDE_X) <= 0 && x0 !== b.x) {
        if (b.y + RAIO > REDE_TOPO) {
          b.x = REDE_X + (x0 < REDE_X ? -RAIO - 1 : RAIO + 1); b.vx = -b.vx * 0.3; b.vy = Math.max(b.vy, 0) * 0.5; b.forte = false;
          ev('rede', { x: b.x, y: b.y });
        } else { s.toques = { jogador: 0, professor: 0 }; ia.plano = null; }
      }
      // o chão: ponto de quem não estava daquele lado
      if (b.y >= CHAO - RAIO) {
        const x = b.x;
        ev('chao', { x, forte: b.forte });
        marcarPonto(x < REDE_X ? 'jogador' : 'professor');
      }
      return estado();
    }

    reiniciar();
    // (treino) a próxima jogada começa com o saque de quem o treino quer
    function forcarSaque(lado) { s.saque = lado; prepararSaque(); s.espera = 0.5; return estado(); }
    return { estado, atualizar, marcarPonto, reiniciar, forcarSaque, _alcanca: (lado) => alcanca(s[lado]) };
  }

  DL.VoleiArcade = Object.freeze({ MODOS, W, REDE_X, CHAO, REDE_TOPO, RAIO, PONTOS, criar, prever, arco });
  if (typeof module !== 'undefined' && module.exports) module.exports = DL.VoleiArcade;
})();
