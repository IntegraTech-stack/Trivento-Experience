/* Trivento Experience — DRONE DE PRECISÃO · o MUNDO de uma missão (DL.Drone.Mundo): o campo experimental da faculdade.
   O talhão no meio; a base (heliponto, estação de bateria, galões, estação meteorológica, biruta) à esquerda; o pasto com as
   vacas embaixo; a colmeia à direita; árvores e postes com fio em volta (obstáculos para quem voa BAIXO); o vento.
   As manchas (a "verdade" do talhão) saem sorteadas a cada partida, nas posições que a arte aceita.

     const M = Mundo.novo(missao)   { W, H, tx, ty, tw, th, manchas, arvores, postes, fios, vacas, colmeia, base, estacao, vento,
                                      mapa (Campo.mapa do talhão), chao (o canvas do terreno pronto) }
     Mundo.vento(M, t)              [vx, vy] em px/s agora (com rajada)
     Mundo.desenhaFundo(g, M, t)    o terreno, os bichos e as coisas de baixo (o drone e o que voa vêm por cima)
     Mundo.desenhaAlto(g, M, t)     o que fica acima do drone baixo: as copas das árvores e os fios
     Mundo.bate(M, x, y, alt)       o obstáculo que o drone acerta nessa posição e altura (ou null) */
(function () {
  'use strict';
  const DL = window.DL, Dr = DL.Drone, CFG = Dr.CFG, Mn = Dr.Manchas, C = Dr.Campo, Ce = Dr.Cenario, B = Dr.Bichos;
  const sorte = (a, b) => a + Math.random() * (b - a);
  const Mundo = (Dr.Mundo = {});

  Mundo.novo = function (ms) {
    const U = CFG.MUNDO, [tw, th] = ms.campo, tx = U.ESQ, ty = U.TOPO, W = tx + tw + U.DIR, H = ty + th + U.BAIXO;
    const M = { ms, W, H, tx, ty, tw, th, arvores: [], postes: [], fios: [], vacas: [], aves: [], abelhas: [] };

    /* ---------------- as manchas: o tipo, o raio, o lugar (sem encostar uma na outra) */
    const tipos = ms.manchas.slice(), lista = [];
    const sutis = new Set(tipos.map((t, i) => i).filter((i) => tipos[i] !== 'alarme').sort(() => Math.random() - 0.5).slice(0, ms.sutis));
    tipos.forEach((tipo, i) => {
      const alarme = tipo === 'alarme', v = alarme ? (Math.random() < 0.5 ? 'sombra' : 'terra') : null;
      const r = alarme ? CFG.MANCHA.R_ALARME + (v === 'sombra' ? 4 : 0) : Math.round(sorte(CFG.MANCHA.R[0], CFG.MANCHA.R[1]));
      let x = 0, y = 0;
      for (let k = 0; k < 200; k++) {
        if (tipo === 'seca') { if (Math.random() < 0.5) { x = tw - 10; y = sorte(r + 10, th - r - 10); } else { x = sorte(r + 10, tw - r - 10); y = th - 10; } }
        else if (v === 'sombra') { x = sorte(40, tw - 40); y = 10; }
        else { x = sorte(r + 14, tw - r - 14); y = sorte(r + 14, th - r - 14); }
        if (x < 70 && y > th / 2 - 50 && y < th / 2 + 50) continue;   // (a entrada, perto da base, fica limpa)
        if (lista.every((o) => Math.hypot(o.x - x, o.y - y) > o.r + r + CFG.MANCHA.AFASTA)) break;
      }
      lista.push({ id: i, tipo, x: Math.round(x), y: Math.round(y), r, sutil: sutis.has(i) ? 0.55 : 0, var: v });
      // a sombra de árvore precisa da árvore: fica no carreador de cima, em cima da mancha
      if (v === 'sombra') M.arvores.push({ x: tx + Math.round(x) + 6, y: ty - 8, r: 14, v: 1 });
    });
    M.manchas = lista;

    /* ---------------- os obstáculos: árvores nos cantos e na borda, postes com fio no carreador de cima */
    const cantos = [[tx - 10, ty + th + 6], [tx + tw + 14, ty - 4], [tx + tw + 12, ty + th + 4], [tx + tw * 0.45, ty + th + 12]].sort(() => Math.random() - 0.5);
    for (let i = 0; M.arvores.length < ms.arvores + (lista.some((m) => m.var === 'sombra') ? 1 : 0) && i < cantos.length; i++) M.arvores.push({ x: Math.round(cantos[i][0]), y: Math.round(cantos[i][1]), r: 14, v: i & 1 });
    if (ms.postes) {
      const y = ty - 14, x0 = tx + 30, passo = (tw - 60) / (ms.postes - 1);
      for (let i = 0; i < ms.postes; i++) M.postes.push({ x: Math.round(x0 + passo * i), y });
      for (let i = 1; i < M.postes.length; i++) M.fios.push([M.postes[i - 1], M.postes[i]]);
    }

    /* ---------------- a base, a colmeia, o pasto */
    const meio = ty + th / 2;
    M.base = { x: 32, y: Math.round(meio), r: 16 };
    M.estacao = { x: 32, y: Math.round(meio + 40) };
    M.meteo = { x: 20, y: Math.round(meio - 70) };
    // à direita: a lavoura do VIZINHO em cima e a COLMEIA embaixo (é para lá que a deriva pode ir)
    const vx = tx + tw + 12;
    M.vizinho = { x: vx, y: ty - 4, w: W - vx, h: Math.round(th * 0.58), cult: ms.cult === 'milho' ? 'soja' : 'milho' };
    M.colmeia = { x: Math.round(vx + (W - vx) / 2), y: Math.round(ty + th * 0.8), r: CFG.APLICAR ? CFG.APLICAR.COLMEIA : 26 };
    for (let i = 0; i < 5; i++) M.abelhas.push({ fase: Math.random() * 6.28, raio: sorte(10, 22), vel: sorte(1.1, 1.8) });
    const pasto = [ty + th + 18, H - 14];
    for (let i = 0; i < ms.vacas; i++) M.vacas.push({ x: sorte(tx + 30, tx + tw - 30), y: sorte(pasto[0] + 10, pasto[1] - 6), lado: Math.random() < 0.5 ? 1 : -1, f: 0, tensao: 0, nivel: 0, foge: 0, anda: sorte(2, 6) });
    M.pasto = pasto;

    /* ---------------- o vento: direção sorteada, força da missão */
    const a = Math.random() * Math.PI * 2;
    M.ventoBase = [Math.cos(a) * ms.vento, Math.sin(a) * ms.vento];

    /* ---------------- o mapa (a verdade) e o terreno pronto */
    M.vigor = Mn.vigor(lista, tw, th);
    M.mapa = C.mapa(tw, th, M.vigor);
    M.chao = terreno(M);
    return M;
  };

  Mundo.vento = (M, t) => { const k = 1 + 0.25 * Math.sin(t * 0.7) + 0.1 * Math.sin(t * 2.3); return [M.ventoBase[0] * k, M.ventoBase[1] * k]; };
  Mundo.forcaVento = (M) => Math.min(3, Math.round(Math.hypot(M.ventoBase[0], M.ventoBase[1]) / 6));

  /* ================================================================ o terreno (uma vez) */
  function terreno(M) {
    const c = document.createElement('canvas'); c.width = M.W; c.height = M.H;
    const g = c.getContext('2d'), rnd = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
    // a grama (com pontinhos de tom) e o pasto embaixo (um verde mais seco)
    g.fillStyle = '#5f8a3e'; g.fillRect(0, 0, M.W, M.H);
    g.fillStyle = '#6c9446'; g.fillRect(0, M.pasto[0] - 6, M.W, M.H);
    for (let i = 0; i < M.W * M.H / 14; i++) { const x = Math.floor(rnd(i * 1.3) * M.W), y = Math.floor(rnd(i * 2.7 + 9) * M.H); g.fillStyle = ['#557c38', '#6f9a4a', '#4f7434', '#7aa452'][i % 4]; g.fillRect(x, y, 1, 1); }
    // o carreador (a estrada de terra em volta do talhão) e o caminho até a base
    const e = 7, { tx, ty, tw, th } = M;
    g.fillStyle = '#9a7a4e'; g.fillRect(tx - e, ty - e, tw + e * 2, th + e * 2); g.fillRect(14, ty + th / 2 - 5, tx - 14, 10);
    for (let i = 0; i < (tw + th) * 2; i++) { const x = tx - e + Math.floor(rnd(i * 3.1) * (tw + e * 2)), y = ty - e + Math.floor(rnd(i * 5.3) * (th + e * 2)); g.fillStyle = ['#8a6a40', '#b09060', '#7a5c36'][i % 3]; g.fillRect(x, y, 1, 1); }
    // a lavoura com as manchas e a bordadura escura
    g.drawImage(Mn.campo(M.ms.cult, 2, tw, th, M.manchas), tx, ty);
    g.fillStyle = 'rgba(40,28,14,0.35)'; g.fillRect(tx, ty, tw, 1); g.fillRect(tx, ty, 1, th);
    // a lavoura do vizinho (outra cultura, atrás de uma cerca)
    const V = M.vizinho; g.drawImage(C.lavoura(V.cult, 2, V.w, V.h), V.x, V.y);
    const cv = DL.Agro.Lavoura.cerca(true); for (let y = V.y - 4; y < V.y + V.h; y += 32) g.drawImage(cv, V.x - 8, y);
    g.fillStyle = 'rgba(40,28,14,0.35)'; g.fillRect(V.x, V.y + V.h, V.w, 1);
    // a cerca do pasto
    const cerca = DL.Agro.Lavoura.cerca(false);
    for (let x = 0; x < M.W; x += 32) g.drawImage(cerca, x, M.pasto[0] - 12);
    // a base: lona e a placa da parcela
    g.drawImage(Ce.heliponto(), M.base.x - 20, M.base.y - 20);
    g.drawImage(Ce.placa(M.ms.n), tx - 4, ty - 26);
    g.drawImage(Ce.pluviometro(), M.meteo.x + 20, M.meteo.y + 12);
    for (const [k, i] of [['inseticida', 0], ['herbicida', 1], ['agua', 2], ['fertilizante', 3]]) g.drawImage(Ce.galao(k), 6 + i * 13, M.estacao.y + 16);
    return c;
  }

  /* ================================================================ desenhar */
  const sombraDe = new WeakMap();
  function sombra(cv) {
    let s = sombraDe.get(cv);
    if (!s) { s = document.createElement('canvas'); s.width = cv.width; s.height = cv.height; const g = s.getContext('2d'); g.drawImage(cv, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = 'rgba(16,24,10,0.34)'; g.fillRect(0, 0, s.width, s.height); sombraDe.set(cv, s); }
    return s;
  }
  Mundo.desenhaFundo = function (g, M, t) {
    g.drawImage(M.chao, 0, 0);
    const f = Math.floor(t * CFG.ANIM_FPS);
    g.drawImage(Ce.estacao(Math.floor(t * 2), M.cheias == null ? 2 : M.cheias), M.estacao.x - 14, M.estacao.y - 10);
    g.drawImage(Ce.meteo(Math.floor(t * 10)), M.meteo.x - 11, M.meteo.y - 11);
    const fv = Mundo.forcaVento(M), lado = M.ventoBase[0] >= 0 ? 1 : -1;
    g.drawImage(Ce.biruta(fv, f, lado), M.meteo.x + 6, M.meteo.y - 34);
    // as vacas (de frente para onde andam) com a sombra
    for (const v of M.vacas) {
      const cv = B.vaca(v.nivel, v.nivel === 3 ? f % 4 : v.rabo === false ? 0 : Math.floor(t * 3 + v.x) % 4);
      g.save(); g.translate(Math.round(v.x + (v.dx || 0)), Math.round(v.y + (v.dy || 0))); if (v.lado < 0) g.scale(-1, 1);
      g.drawImage(sombra(cv), -18, -14); g.drawImage(cv, -20, -16);
      g.restore();
    }
    // a colmeia e as abelhas em volta
    g.drawImage(B.colmeia(), M.colmeia.x - 16, M.colmeia.y - 16);
    
    // os postes (o pé; o fio vem por cima do drone baixo)
    for (const p of M.postes) g.drawImage(Ce.poste(), p.x - 7, p.y - 7);
  };
  Mundo.desenhaAlto = function (g, M) {
    for (const [a, b] of M.fios) { Ce.fio(g, a.x, a.y - 2, b.x, b.y - 2); Ce.fio(g, a.x, a.y + 2, b.x, b.y + 2); }
    for (const a of M.arvores) { const cv = Ce.arvore(a.v); g.drawImage(sombra(cv), a.x - 15, a.y - 14); g.drawImage(cv, a.x - 18, a.y - 18); }
  };

  /* ================================================================ as batidas (só voando BAIXO; a ave, na MÉDIA) */
  function distSeg(px, py, a, b) { const dx = b.x - a.x, dy = b.y - a.y, q = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy))); return Math.hypot(px - a.x - dx * q, py - a.y - dy * q); }
  Mundo.bate = function (M, x, y, alt) {
    const r = CFG.VOO.CORPO;
    if (alt > 0.2 && alt < 1.5) {
      for (const a of M.arvores) if (Math.hypot(x - a.x, y - a.y) < a.r + r) return { tipo: 'arvore', x: a.x, y: a.y };
      for (const p of M.postes) if (Math.hypot(x - p.x, y - p.y) < 5 + r) return { tipo: 'poste', x: p.x, y: p.y };
      for (const [a, b] of M.fios) if (distSeg(x, y, a, b) < 3 + r * 0.6) { const q = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / ((b.x - a.x) ** 2 + (b.y - a.y) ** 2))); return { tipo: 'fio', x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q }; }
    }
    if (alt >= 1.5 && alt < 2.5) for (const v of M.aves) if (!v.fugiu && Math.hypot(x - v.x, y - v.y) < CFG.ANIMAIS.AVE.RAIO + r * 0.5) return { tipo: 'ave', x: v.x, y: v.y, ave: v };
    return null;
  };

  /* ================================================================ os bichos se mexendo */
  Mundo.anima = function (M, dt, t, dr) {
    const Re = Dr.Reacao;
    for (const v of M.vacas) Re.vaca(v, M, dr, dt);
    Re.abelhas(M, dr, dt, t);
    // as aves: cruzam o campo de um lado ao outro, na altura MÉDIA
    const CA = CFG.ANIMAIS.AVE;
    M.proxAve = M.proxAve == null ? sorte(3, 6) : M.proxAve - dt;
    if (M.ms.aves && M.proxAve <= 0 && M.aves.filter((v) => !v.fora).length < M.ms.aves) {
      M.proxAve = sorte(CA.INTERVALO[0], CA.INTERVALO[1]);
      const esq = Math.random() < 0.5, y = sorte(M.ty + 30, M.ty + M.th - 30), alvo = sorte(M.ty + 20, M.ty + M.th - 20);
      M.aves.push({ x: esq ? -12 : M.W + 12, y, vx: (esq ? 1 : -1) * CA.VEL, vy: (alvo - y) / (M.W / CA.VEL), nivel: 0, t: 0 });
    }
    for (const v of M.aves) {
      v.t += dt;
      Re.ave(v, M, dr, dt);
      v.x += v.vx * dt; v.y += v.vy * dt;
      if (v.x < -30 || v.x > M.W + 30 || v.y < -30) v.fora = true;
    }
    M.aves = M.aves.filter((v) => !v.fora);
    // as penas soltas
    if (M.penas) { for (const p of M.penas) { p.t += dt; p.x += Math.sin(p.t * 3) * 10 * dt + p.vx * dt; p.y += 12 * dt; } M.penas = M.penas.filter((p) => p.t < 2.2); }
  };
  Mundo.desenhaAbelhas = function (g, M, t) {
    for (const a of M.abelhas) { if (a.x == null) continue; g.drawImage(B.abelha(a.nivel || 0, Math.floor(t * (a.nivel >= 2 ? 26 : 18) + a.fase * 3) & 1), Math.round(a.x - 5), Math.round(a.y - 5)); }
  };
  Mundo.desenhaAves = function (g, M, t) {
    for (const v of M.aves) {
      const dir = (Math.round(Math.atan2(v.vy, v.vx) / (Math.PI / 4)) + 8) % 8, cv = B.ave(v.nivel, Math.floor(t * (v.nivel === 3 ? 16 : 7) + v.x * 0.01) & 1, dir);
      g.globalAlpha = 0.25; g.drawImage(cv, Math.round(v.x - 10 + 12), Math.round(v.y - 10 + 16)); g.globalAlpha = 1;
      g.drawImage(cv, Math.round(v.x - 10), Math.round(v.y - 10));
    }
    for (const p of M.penas || []) g.drawImage(B.pena(Math.floor(p.t * 6)), Math.round(p.x - 4), Math.round(p.y - 4));
  };
})();
