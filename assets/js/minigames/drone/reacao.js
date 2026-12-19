/* Trivento Experience — DRONE DE PRECISÃO · a REAÇÃO dos bichos e da planta (DL.Drone.Reacao). O motor é o mesmo do cachorro,
   do cavalo e da lavoura (Vet.Reacao: tensão 0–100 → níveis 0 a 3, com histerese; o pânico é uma cena com começo, meio e
   fim, e depois um descanso). Aqui fica o que cada ator FAZ em cada nível; cada nível tem 3 ou 4 variações sorteadas
   (sem repetir a última), com o tempo da piada: antecipa, estoura, segura, disfarça.
     VACA     1 para de mastigar e olha · vira para o drone · orelha mexe · o rabo para de balançar
              2 congela tremendo · recua de ré · "Muu?!" · dá um pulinho
              3 sai correndo · corre em círculo · corre, freia e olha para trás · (depois: volta a pastar, "...nhac")
     AVE      1 olha de lado (desvia um tiquinho) · 2 arrepia e desvia (para cima, para baixo, freia, acelera)
              3 bate as asas de qualquer jeito e vai embora (subindo reto, em zigue-zague, dando uma volta) e perde uma pena
     ABELHAS  1 param no ar e olham · 2 ficam laranja de raiva e zumbem mais rápido em volta da caixa
              3 o enxame persegue o drone (atrás dele, em roda em volta dele, em zigue-zague) e depois volta em fila
     PLANTA   a careta da mancha: produto errado nela (ou herbicida na lavoura sã) → desconfia, assusta, entra em pânico
   Quem usa recebe os eventos por M.aoEvento(quem, evento, x, y): 'desconfia', 'susto', 'panico', 'ufa', 'recompos'. */
(function () {
  'use strict';
  const DL = window.DL, Dr = DL.Drone, CFG = Dr.CFG, Vet = DL.Vet;
  const nada = () => {};
  const CENAS = { variacoes: [1, 4, 4, 3], 1: nada, 2: nada, 3: nada, jeito: {} };
  const nova = () => new Vet.Reacao({ cfg: CFG.REACAO, cenas: CENAS });
  const avisa = (M, quem, r, x, y) => { for (const e of r.eventos()) if (M.aoEvento) M.aoEvento(quem, e, x, y, r.v); };
  const RC = () => CFG.REACAO;

  /* ================================================================ a VACA */
  function vaca(v, M, dr, dt) {
    const r = v.r || (v.r = nova()), CV = CFG.ANIMAIS.VACA, a = Math.round(dr.alt), perto = CV.PERTO[a] || 0, d = Math.hypot(dr.x - v.x, dr.y - v.y);
    if (perto && d < perto && dr.alt > 0.3) r.sobe(CV.SOBE * (1 - d / perto) * dt * (a === 1 ? 2 : 1));
    r.update(dt);
    const n = r.nivel, q = r.v, t = r.t;
    v.nivel = n; v.dx = 0; v.dy = 0; v.mastiga = n === 0;
    if (n === 1) { if (q === 1 && t < 0.05) v.lado = dr.x > v.x ? 1 : -1; if (q === 3) v.rabo = false; }
    else if (n === 2) {
      if (q === 0) v.dx = Math.floor(t * 20) % 2 ? 1 : -1;                                   // congela tremendo
      else if (q === 1) v.x -= v.lado * 8 * dt;                                               // recua de ré
      else if (q === 3) v.dy = t > 0.1 && t < 0.35 ? -Math.round(Math.sin((t - 0.1) / 0.25 * Math.PI) * 4) : 0;   // pulinho
    } else if (n === 3) {
      const P = RC().PANICO;
      if (t < 0.05) { v.lado = dr.x < v.x ? 1 : -1; v.sustos = (v.sustos || 0) + 1; M.sustos = (M.sustos || 0) + 1; }
      if (t < P.estoura) v.dy = 2;                                                            // antecipa: abaixa
      else if (q === 0 && t < P.disfarca) v.x += v.lado * 46 * dt;                            // corre
      else if (q === 1 && t < P.disfarca) { const an = (t - P.estoura) * 4; v.x += Math.cos(an) * 46 * dt; v.y += Math.sin(an) * 30 * dt; v.lado = Math.cos(an) > 0 ? 1 : -1; }   // em círculo
      else if (q === 2) { if (t < 1.1) v.x += v.lado * 52 * dt; else if (t < 1.25) v.dx = v.lado * 2; else { v.nivel = 2; if (t > 1.4 && t < 1.45) v.lado = -v.lado; } }  // corre, freia, olha para trás
      if (t > P.disfarca) v.nivel = 1;                                                        // disfarça
    } else if ((v.anda -= dt) < 0) { v.anda = 3 + Math.random() * 4; if (Math.random() < 0.4) v.lado = -v.lado; v.rabo = true; }
    else v.x += v.lado * 2 * dt;
    v.x = Math.max(M.tx + 16, Math.min(M.tx + M.tw - 16, v.x)); v.y = Math.max(M.pasto[0] + 8, Math.min(M.pasto[1] - 4, v.y));
    avisa(M, 'vaca', r, v.x, v.y - 14);
  }

  /* ================================================================ a AVE */
  function ave(v, M, dr, dt) {
    const r = v.r || (v.r = nova()), d = Math.hypot(dr.x - v.x, dr.y - v.y), media = Math.abs(dr.alt - 2) < 0.7;
    if (!v.fugiu && d < 70) r.sobe((media ? 70 : 25) * (1 - d / 70) * dt);
    if (v.bateu) { r.tensao = 100; r.entra(3); v.bateu = false; }
    r.update(dt);
    const n = r.nivel, q = r.v, t = r.t, s = Math.hypot(v.vx, v.vy) || 1, px = -v.vy / s, py = v.vx / s;
    v.nivel = n;
    if (n === 1 && t < 0.4) { v.x += px * 6 * dt; v.y += py * 6 * dt; }
    else if (n === 2) {
      if (q === 0) { v.x += px * 30 * dt; v.y += py * 30 * dt; } else if (q === 1) { v.x -= px * 30 * dt; v.y -= py * 30 * dt; }
      else if (q === 2) { v.x -= v.vx * 0.5 * dt; v.y -= v.vy * 0.5 * dt; } else { v.x += v.vx * 0.6 * dt; v.y += v.vy * 0.6 * dt; }
    } else if (n === 3 && !v.fugiu) {
      v.fugiu = 2.2; v.jeito = q;
      (M.penas = M.penas || []).push({ x: v.x, y: v.y, vx: 6, t: 0 }, { x: v.x + 3, y: v.y - 2, vx: -8, t: 0.15 });
    }
    if (v.fugiu) {
      v.fugiu -= dt; v.nivel = 3;
      if (v.jeito === 0) { v.vy -= 60 * dt; v.vx *= 1 - dt * 0.5; }                         // sobe reto
      else if (v.jeito === 1) { v.vx *= 1 + dt; v.vy = Math.sin(v.t * 14) * 60; }              // zigue-zague
      else { const an = Math.atan2(v.vy, v.vx) + dt * 5; const sp = Math.hypot(v.vx, v.vy) * (1 + dt * 0.4); v.vx = Math.cos(an) * sp; v.vy = Math.sin(an) * sp; }   // dá uma volta
      if (v.fugiu <= 0) v.fora = true;
    }
    avisa(M, 'ave', r, v.x, v.y - 10);
  }

  /* ================================================================ as ABELHAS (o enxame inteiro é um ator só) */
  function abelhas(M, dr, dt, t) {
    const r = M.rAbelhas || (M.rAbelhas = nova()), C = M.colmeia, d = Math.hypot(dr.x - C.x, dr.y - C.y);
    if (d < 56 && dr.alt > 0.3 && dr.alt < 1.6) r.sobe(60 * (1 - d / 56) * dt);
    if (M.picada) { r.sobe(M.picada); M.picada = 0; }
    r.update(dt);
    const n = r.nivel, q = r.v, P = RC().PANICO;
    M.abelhas.forEach((a, i) => {
      a.nivel = n >= 2 ? 2 : 0;
      let x, y;
      const orbita = (vel, raio) => { a.fq = (a.fq || a.fase) + dt * a.vel * vel; return [C.x + Math.cos(a.fq) * a.raio * raio, C.y + Math.sin(a.fq * 1.3) * a.raio * raio * 0.7]; };
      if (n === 1) [x, y] = [a.x != null ? a.x : C.x, a.y != null ? a.y : C.y];                              // param no ar
      else if (n === 2) [x, y] = orbita(2.4, 0.75);                                                          // bravas, rápidas
      else if (n === 3 && r.t > P.estoura && r.t < P.disfarca) {
        const k = i / M.abelhas.length * Math.PI * 2;
        if (q === 0) [x, y] = [dr.x - 10 + Math.cos(t * 9 + k) * 6 - i * 4, dr.y + Math.sin(t * 7 + k) * 6];  // atrás do drone
        else if (q === 1) [x, y] = [dr.x + Math.cos(t * 5 + k) * 20, dr.y + Math.sin(t * 5 + k) * 16];       // em roda
        else [x, y] = [dr.x + Math.sin(t * 11 + i) * 18, dr.y - 6 + i * 4];                                 // zigue-zague
        a.nivel = 3;
      } else if (n === 3) [x, y] = [C.x + (i - 2) * 6, C.y - 18];                                            // voltam em fila
      else [x, y] = orbita(1, 1);
      // anda até o lugar (as abelhas não teleportam)
      a.x = a.x == null ? x : a.x + (x - a.x) * Math.min(1, dt * (n === 3 ? 7 : 4));
      a.y = a.y == null ? y : a.y + (y - a.y) * Math.min(1, dt * (n === 3 ? 7 : 4));
    });
    avisa(M, 'abelhas', r, C.x, C.y - 16);
  }

  /* ================================================================ a PLANTA (a careta da mancha, na etapa 2) */
  function planta(p, dt) { const r = p.r || (p.r = nova()); r.update(dt); p.nivel = r.nivel; return r; }

  Dr.Reacao = { nova, vaca, ave, abelhas, planta, avisa, CENAS };
})();
