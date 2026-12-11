/* Trivento Experience — a ENTRADA DO AEROPORTO DE CONFINS: a vida (trânsito, pessoas, o avião decolando).
   Usado por confins-entrada.js (DL.CEVida.inicia / passo / bloqueia / limpa). O desenho vem de DL.CEArte.

   Regras:
   · os veículos entram e saem pelas pontas do mapa, sempre FORA da tela (nunca aparecem do nada);
   · cada um segue uma rota fixa (polilinha) pelo asfalto: nunca sobe na calçada (só nas entradas do
     estacionamento, que são rebaixadas);
   · param antes da faixa quando há alguém nela, param atrás de quem está na frente e param antes de
     encostar em qualquer pessoa (o jogador incluído) — e depois seguem;
   · as pessoas nascem e somem nas portas do terminal, nos carros, nos táxis, nos ônibus e no
     estacionamento; esperam no meio-fio até a faixa estar livre de carros;
   · o jogador esbarra nos veículos e nas pessoas (nada atravessa nada). */
(function () {
  'use strict';
  const DL = window.DL, T = DL.T, K = DL.isoKit, CA = DL.CEArte, L = CA.L, P = CA.P;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const IX = (x, y) => x - y, IY = (x, y, z) => (x + y) / 2 - (z || 0);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const SEM = {};

  // ---- geometria (px do mundo) ----
  const FX0 = P.faixa[0], FX1 = P.faixa[1];                 // a faixa de pedestres (x)
  const FX = (FX0 + FX1) / 2;                                // por onde as pessoas atravessam
  const W = L.W * T;
  // onde os veículos nascem e somem: bem além das pontas do mapa, onde a câmera nunca chega (ela vai até uns
  // 370 px além da ponta esquerda e 600 px além da direita, nas linhas da avenida)
  const FORA_O = -620, FORA_L = W + 820;
  const PISTA = [L.PISTA[0] * T, L.PISTA[1] * T], AV = [L.AV[0] * T, L.AV[1] * T];
  const Y_CT = P.fachada + 40;                               // a "trilha" de quem anda na calçada do terminal (livre de peças)
  const ESPERA = { ct: PISTA[0] - 7, ilha: AV[0] - 7, cb: AV[1] + 8 }; // onde se espera para atravessar
  const ILHA_Y = L.CANT[0] * T + 22;
  const CB_Y = L.CB[0] * T + 12;
  const PORTA = { x: P.porta, y: P.fachada + 3 }, PORTA_D = { x: P.portaD, y: P.fachada + 3 };
  const ENTRA_X = (L.ENTRA[0] + L.ENTRA[1]) / 2 * T, SAI_X = (L.SAI[0] + L.SAI[1]) / 2 * T, CORREDOR = 744 + L.DY * T;
  const EST_Y0 = L.EST.y0 * T;
  const PARA_O = { x: 1296, lane: P.avO[0] };                // o ônibus para a esquerda para na ilha
  const PARA_L = { x: 960, lane: P.avL[1] };                 // o ônibus para a direita para na calçada de baixo
  const TAXI_X = L.FAIXA[1] * T + 64 + 30;                   // o primeiro lugar do ponto de táxi (centro do carro)

  // as entradas de carro do estacionamento cortam a calçada de baixo. Quem vai cruzar a calçada RESERVA o
  // pedaço dela (só quando está vazio) e as pessoas esperam na beira até ele passar. Sem isso, um carro na
  // quina (metade na avenida, metade virando) e uma pessoa na calçada esperavam um pelo outro para sempre
  // e o carro atravessado trancava a avenida inteira.
  const ZONAS = {
    entra: { x0: ENTRA_X - 28, x1: ENTRA_X + 28, y0: L.CB[0] * T, y1: EST_Y0 + 10, dono: null },
    sai: { x0: SAI_X - 28, x1: SAI_X + 28, y0: L.CB[0] * T, y1: EST_Y0 + 10, dono: null },
  };
  const naZona = (z, x, y, m) => x > z.x0 - m && x < z.x1 + m && y > z.y0 - m && y < z.y1 + m;
  const V = { carros: [], gente: [], aviao: null, t: 0, tn: {}, game: null, canc: null };
  const VIS = [
    { skin: '#e0ac7e', hair: '#2a1c16', hairStyle: 'curly', shirt: '#f2c14e', pants: '#1f2430', shoes: '#c8262e' },
    { skin: '#a86f4c', hair: '#1a1210', hairStyle: 'short', shirt: '#4a7ac8', pants: '#2a2f38', shoes: '#eceff3' },
    { skin: '#f2c8a0', hair: '#3a2a1c', hairStyle: 'long', shirt: '#e86a5a', pants: '#2a3140', shoes: '#16181d' },
    { skin: '#6b4430', hair: '#0f0b0a', hairStyle: 'afro', shirt: '#7ee0a1', pants: '#3b4250', shoes: '#eceff3' },
    { skin: '#d9a37a', hair: '#8a5a2a', hairStyle: 'bob', shirt: '#2f6a4a', pants: '#232a36', shoes: '#16181d' },
    { skin: '#c98e66', hair: '#2a1c16', hairStyle: 'buzz', shirt: '#c4b5fd', pants: '#1f2430', shoes: '#eceff3' },
    { skin: '#f0c9a4', hair: '#c9a15a', hairStyle: 'long', shirt: '#ffffff', pants: '#3a4a6a', shoes: '#8a5a2a' },
    { skin: '#8a5a3c', hair: '#16100c', hairStyle: 'short', shirt: '#e86a2a', pants: '#2a2f38', shoes: '#16181d' },
    { skin: '#e8b88f', hair: '#4a3020', hairStyle: 'bob', shirt: '#1f4fa0', pants: '#d8d3c6', shoes: '#16181d' },
    { skin: '#b07850', hair: '#2a1c16', hairStyle: 'curly', shirt: '#ff7ab8', pants: '#1f2430', shoes: '#eceff3' },
  ];
  const CORES_MALA = ['#e86a5a', '#2f6a4a', '#4a7ac8', '#f2c14e', '#2a2f38', '#c4b5fd', '#ff7a17', '#7d8590'];
  let nVis = 0;

  // está na tela agora? (px do mundo, com uma margem em px da tela)
  function naTela(x, y, m) {
    const sc = V.game.scene, S = sc.S, sx = IX(x, y) * S - sc.ox, sy = IY(x, y, 0) * S - sc.oy, M = (m || 90) * S;
    return sx > -M && sx < sc.canvas.width + M && sy > -M - 60 * S && sy < sc.canvas.height + M;
  }

  /* ------------------------------------------------------------------ */
  /* Veículos                                                             */
  /* ------------------------------------------------------------------ */
  // uma curva (bezier quadrática) entre dois pontos, passando perto do canto c: n pontos
  function curva(a, c, b, n) { const r = []; for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; r.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]); } return r; }
  // um ponto da rota: { x, y, v (velocidade máxima até ele), para (s parado nele), cede (espera a avenida), cancela }
  const pt = (x, y, o) => Object.assign({ x, y }, o || {});

  function veiculo(o) {
    const v = Object.assign({ v: 0, vmax: 64, i: 0, espera: 0, len: 30, wid: 13.5, ang: 0, cor: '#c8262e', tipo: 0, onibus: false, alpha: 1 }, o);
    v.x = v.rota[0].x; v.y = v.rota[0].y; v.i = 1;
    v.ang = Math.atan2(v.rota[1].y - v.y, v.rota[1].x - v.x);
    v.item = { kind: 'ce-veic', tx: 0, ty: 0, tw: 1, th: 1, host: SEM, isoH: v.onibus ? 40 : 28, isoRect: [0, 0, 1, 1], veic: v, drawIso: desenhaVeic };
    caixa(v);
    V.carros.push(v);
    V.game.scene.drawables.push(v.item);
    return v;
  }
  function caixa(v) {
    const c = Math.abs(Math.cos(v.ang)), s = Math.abs(Math.sin(v.ang)), hx = v.len * c + v.wid * s, hy = v.len * s + v.wid * c;
    v.hx = hx; v.hy = hy;
    v.item.isoRect = [v.x - hx, v.y - hy, v.x + hx, v.y + hy];
  }
  function desenhaVeic(g, sc, e) {
    const v = e.veic, BZ = v.mot && DL.CEBuzina; // (o motorista que pôs a cabeça para fora: confins-entrada-buzina.js)
    if (v.onibus) CA.blit(g, sc, CA.onibus(v.d, v.cor), v.x, v.y);
    else {
      const i16 = ((Math.round(v.ang / (Math.PI * 2) * 16) % 16) + 16) % 16;
      CA.blit(g, sc, CA.carro(v.taxi ? 5 : v.tipo, v.cor, i16), v.x, v.y);
    }
    if (BZ) BZ.depois(g, sc, v);
    return null;
  }
  function tiraVeic(v) {
    const sc = V.game.scene, k = sc.drawables.indexOf(v.item);
    if (k >= 0) sc.drawables.splice(k, 1);
    V.carros.splice(V.carros.indexOf(v), 1);
  }

  // quanto espaço livre há na frente (px): o carro da frente, as pessoas, a faixa ocupada, o próximo ponto de parada
  function livre(v) {
    const dx = Math.cos(v.ang), dy = Math.sin(v.ang);
    let f = 1e9;
    const motivo = (m, val) => { if (val < f) v.motivo = m; return val; };
    v.motivo = null;
    // (dois carros que se veem "na frente" um do outro, ex.: um trocando de faixa na diagonal e outro ao lado,
    // esperariam um pelo outro para sempre: quem está parado esperando por mim não me segura se eu estou mais
    // adiantado na rua; ele continua esperando e eu sigo)
    const sentido = dx >= 0 ? 1 : -1;
    let bloq = null, fb = 1e9;
    for (const w of V.carros) {
      if (w === v) continue;
      const rx = w.x - v.x, ry = w.y - v.y, ao = rx * dx + ry * dy, la = Math.abs(rx * dy - ry * dx);
      if (ao <= 0) continue;
      if (w.bloqPor === v && w.v < 1 && (v.x - w.x) * sentido > 0) continue;
      const ext = Math.abs(Math.cos(w.ang - v.ang)) * w.len + Math.abs(Math.sin(w.ang - v.ang)) * w.wid;
      const extL = Math.abs(Math.sin(w.ang - v.ang)) * w.len + Math.abs(Math.cos(w.ang - v.ang)) * w.wid;
      if (la < v.wid + extL + 1) { const d = ao - v.len - ext - 9; f = Math.min(f, motivo('carro', d)); if (d < fb) { fb = d; bloq = w; } }
    }
    v.bloqPor = bloq;
    const minha = v.zona && ZONAS[v.zona].dono === v ? ZONAS[v.zona] : null, pl = V.game && V.game.player;
    for (const p of pessoas()) {
      // (cruzando a calçada com ela reservada: quem espera na beira não está no caminho; o jogador sempre conta)
      if (minha && p !== pl && !naZona(minha, p.x, p.y, 2)) continue;
      const rx = p.x - v.x, ry = p.y - v.y, ao = rx * dx + ry * dy, la = Math.abs(rx * dy - ry * dx);
      // (só quem está mesmo na frente: quem está ao lado do carro não o faz parar em cima da faixa)
      if (ao > 0 && la < v.wid + 6) f = Math.min(f, motivo('pessoa', ao - v.len - 14));
    }
    // trocando de faixa: espera quem já está na faixa de destino do lado ou na frente (quem vem atrás é que espera)
    if (v.mudaY != null) {
      const d = Math.cos(v.ang) > 0 ? 1 : -1;
      for (const w of V.carros) if (w !== v && Math.abs(w.y - v.mudaY) < 16 && (w.x - v.x) * d > 0 && Math.abs(w.x - v.x) < v.len + w.len + 14) f = Math.min(f, motivo('lado', 0));
    }
    // a faixa: se tem alguém atravessando esta rua, para antes da linha
    if (Math.abs(dy) < 0.3 && v.estrada) {
      const d = dx > 0 ? 1 : -1, linha = d > 0 ? FX0 - 10 : FX1 + 10, frente = v.x + d * v.len, falta = (linha - frente) * d;
      if (falta > -3 && faixaOcupada(v.estrada)) f = Math.min(f, motivo('faixa', falta));
      // (não fica parado em cima da faixa: se o carro da frente não deixa atravessar inteira, espera antes)
      else if (falta > -3 && f < falta + (FX1 - FX0) + 20 + 2 * v.len) f = Math.min(f, motivo('fila', falta));
    }
    // até o próximo ponto onde precisa parar
    let acum = 0, px = v.x, py = v.y;
    for (let i = v.i; i < v.rota.length && acum < 260; i++) {
      const q = v.rota[i];
      acum += Math.hypot(q.x - px, q.y - py); px = q.x; py = q.y;
      if (q.para && !q.feito) { f = Math.min(f, motivo('ponto', acum)); break; }
      if (q.cede && !q.feito && !avenidaLivre(q)) { f = Math.min(f, motivo('cede', acum)); break; }
      // (para a esquerda: olha 130 px na frente e 190 px atrás, de onde pode vir alguém)
      if (q.muda != null && !q.feito && !faixaDeRolamentoLivre(q.muda, q.x - 130, q.x + 190, v)) { f = Math.min(f, motivo('muda', acum)); break; }
      // a calçada da entrada/saída: perto, reserva (se estiver vazia); longe, só confere se dá para ir
      if (q.zona && !q.feito && !(ZONAS[q.zona].dono === v) && (acum < 70 ? !pegaZona(q.zona, v) : !zonaLivre(ZONAS[q.zona], v))) { f = Math.min(f, motivo('calcada', acum)); break; }
      if (q.cancela && !q.feito && V.canc && V.canc[q.cancela].k < 0.95) { V.canc[q.cancela].quer = 1; f = Math.min(f, motivo('cancela', acum)); break; }
    }
    return f;
  }
  function zonaLivre(z, v) {
    if (z.dono && z.dono !== v && V.carros.includes(z.dono)) return false;
    for (const p of pessoas()) if (naZona(z, p.x, p.y, 4)) return false;
    return true;
  }
  function pegaZona(k, v) {
    const z = ZONAS[k];
    if (!zonaLivre(z, v)) return false;
    z.dono = v; v.zona = k;
    return true;
  }
  // solta a calçada quando o carro já passou por ela (ou sumiu)
  function soltaZonas() {
    for (const k in ZONAS) {
      const z = ZONAS[k], v = z.dono;
      if (!v) continue;
      const dentro = v.x + v.hx > z.x0 && v.x - v.hx < z.x1 && v.y + v.hy > z.y0 && v.y - v.hy < z.y1;
      if (dentro) v.zonaDentro = true;
      // (só solta depois de ter entrado nela e saído de novo)
      if (!V.carros.includes(v) || (v.zonaDentro && !dentro)) { z.dono = null; if (v.zona === k) v.zona = null; v.zonaDentro = false; }
    }
  }
  function faixaOcupada(estrada) {
    const [y0, y1] = estrada === 'pista' ? PISTA : AV;
    const naFaixa = (a, m) => a.x > FX0 - 8 && a.x < FX1 + 8 && a.y > y0 - m && a.y < y1 + m + 2;
    // alguém em cima da faixa (o jogador também quando está na beirinha do meio-fio, na frente dela)
    const pl = V.game && V.game.player;
    if (pl && naFaixa(pl, 6)) return true;
    for (const p of V.gente) {
      if (naFaixa(p.a, 3)) return true;
      // quem espera na beira para atravessar ESTA rua (o próximo passo é atravessar): o carro já vai parando
      const q = p.rota[0];
      if (q && q.atravessa === estrada && !q.ok && naFaixa(p.a, 16)) return true;
    }
    return false;
  }
  // a saída do estacionamento entra na avenida (faixa de baixo, para a direita): só com a faixa livre
  function avenidaLivre(q) {
    for (const w of V.carros) if (Math.abs(w.y - P.avL[1]) < 14 && w.x > q.x - 230 && w.x < q.x + 70) return false;
    return true;
  }
  // uma faixa de rolamento (o y do meio) está livre entre x0 e x1? (para trocar de faixa)
  function faixaDeRolamentoLivre(y, x0, x1, eu) {
    for (const w of V.carros) if (w !== eu && Math.abs(w.y - y) < 16 && w.x + w.hx > x0 && w.x - w.hx < x1) return false;
    return true;
  }
  function passoVeic(v, dt) {
    const q = v.rota[v.i];
    if (!q) { tiraVeic(v); return; }
    if (v.espera > 0) { v.espera -= dt; v.v = 0; if (v.espera <= 0 && v.depois) { const f = v.depois; v.depois = null; f(v); } return; }
    const vmax = q.v || v.vmax, f = livre(v);
    const alvo = Math.min(vmax, Math.sqrt(2 * 140 * Math.max(0, f)));
    v.v = alvo < v.v ? alvo : Math.min(alvo, v.v + 55 * dt);
    let s = v.v * dt;
    while (s > 0 && v.rota[v.i]) {
      const r = v.rota[v.i], dx = r.x - v.x, dy = r.y - v.y, d = Math.hypot(dx, dy);
      if (d > 0.01 && !v.onibus) v.ang = Math.atan2(dy, dx);
      if (d <= s) {
        v.x = r.x; v.y = r.y; s -= d; v.i++;
        if (r.para && !r.feito) { r.feito = true; v.v = 0; v.espera = r.para; v.depois = r.chega || null; break; }
        if (r.cede || r.muda != null || r.zona) r.feito = true;
        if (r.muda != null) { v.mudaY = r.muda; break; } // (no quadro seguinte confere o lado antes de virar)
        if (v.mudaY != null) v.mudaY = null;
        if (r.cancela) r.feito = true;
      } else { v.x += dx / d * s; v.y += dy / d * s; s = 0; }
    }
    caixa(v);
  }

  // ---- as rotas ----
  function novoCarro(tipo) {
    const cor = pick(CA.CORES_CARRO), t = Math.random() < 0.15 ? 2 : Math.random() < 0.5 ? 1 : 0;
    if (tipo === 'avO') { // a avenida, para a esquerda
      const y = pick(P.avO);
      return veiculo({ estrada: 'av', cor, tipo: t, vmax: rnd(62, 80), rota: [pt(FORA_L, y), pt(FORA_O, y)] });
    }
    if (tipo === 'avL') { // a avenida, para a direita (às vezes entra no estacionamento)
      const y = pick(P.avL);
      if (y === P.avL[1] && Math.random() < 0.35) {
        const r = [pt(FORA_O, y), pt(ENTRA_X - 50, y, { zona: 'entra' })];
        for (const c of curva([ENTRA_X - 50, y], [ENTRA_X, y], [ENTRA_X, y + 40], 5)) r.push(pt(c[0], c[1], { v: 22 }));
        r.push(pt(ENTRA_X, EST_Y0 + 6, { v: 18, cancela: 'entra' }), pt(ENTRA_X, CORREDOR - 26, { v: 18 }));
        for (const c of curva([ENTRA_X, CORREDOR - 26], [ENTRA_X, CORREDOR], [ENTRA_X + 26, CORREDOR], 4)) r.push(pt(c[0], c[1], { v: 16 }));
        r.push(pt(ENTRA_X + 80 + Math.random() * 120, CORREDOR, { v: 26, para: rnd(1.5, 3.5) }), pt(SAI_X - 26, CORREDOR, { v: 26 }));
        for (const c of curva([SAI_X - 26, CORREDOR], [SAI_X, CORREDOR], [SAI_X, CORREDOR - 26], 4)) r.push(pt(c[0], c[1], { v: 16 }));
        r.push(pt(SAI_X, EST_Y0 + 32, { v: 16, cancela: 'sai', zona: 'sai' }), pt(SAI_X, y + 30, { v: 14, cede: true }));
        for (const c of curva([SAI_X, y + 30], [SAI_X, y], [SAI_X + 40, y], 5)) r.push(pt(c[0], c[1], { v: 22 }));
        r.push(pt(FORA_L, y));
        return veiculo({ estrada: null, cor, tipo: t, vmax: rnd(62, 76), rota: r, est: true });
      }
      return veiculo({ estrada: 'av', cor, tipo: t, vmax: rnd(62, 80), rota: [pt(FORA_O, y), pt(FORA_L, y)] });
    }
    if (tipo === 'pista') { // embarque e desembarque: passa direto ou deixa alguém na calçada
      if (Math.random() < 0.6) {
        const xp = rnd(780, 990), y0 = P.pista[1], y1 = P.pista[0];
        const r = [pt(FORA_L, y0, { pistaFora: true }), pt(FX0 - 24, y0, { muda: y1 }), pt(FX0 - 80, y1, { v: 30 }), pt(xp, y1, { v: 34, para: rnd(3.5, 5), chega: desce }), pt(FORA_O, y1)];
        return veiculo({ estrada: 'pista', cor, tipo: t, vmax: rnd(48, 58), rota: r, deixa: true });
      }
      const y = P.pista[1];
      return veiculo({ estrada: 'pista', cor, tipo: t, vmax: rnd(50, 62), rota: [pt(FORA_L, y), pt(FORA_O, y)] });
    }
    return null;
  }
  // o táxi: entra na pista, para no ponto (fila) e espera um passageiro
  function novoTaxi() {
    const y = P.pista[0];
    const v = veiculo({ estrada: 'pista', cor: '#f1f1ee', taxi: true, vmax: 52, rota: [pt(FORA_L, y), pt(TAXI_X, y, { v: 30, para: 9999 }), pt(FORA_O, y)] });
    return v;
  }
  function novoOnibus(d) {
    const cor = d > 0 ? '#2f6a4a' : '#1f4fa0', b = d > 0 ? PARA_L : PARA_O, y = b.lane;
    const r = d > 0 ? [pt(FORA_O - 60, y), pt(b.x, y, { v: 26, para: 7, chega: paraOnibus }), pt(FORA_L + 60, y)] : [pt(FORA_L + 60, y), pt(b.x, y, { v: 26, para: 7, chega: paraOnibus }), pt(FORA_O - 60, y)];
    return veiculo({ estrada: 'av', onibus: true, d, cor, len: 74, wid: 15, vmax: 46, rota: r });
  }
  // dá para nascer ali? (fora da tela e sem ninguém em cima)
  // (y pode ser uma lista: as faixas da via; nenhuma pode ter alguém ali)
  function podeNascer(x, y, len) {
    const ys = Array.isArray(y) ? y : [y];
    if (naTela(x, ys[0], 120)) return false;
    for (const w of V.carros) for (const yy of ys) if (Math.abs(w.y - yy) < 20 && Math.abs(w.x - x) < (len || 30) + w.len + 30) return false;
    return true;
  }

  /* ------------------------------------------------------------------ */
  /* Pessoas                                                              */
  /* ------------------------------------------------------------------ */
  function pessoa(x, y, dir, comMala, alpha) {
    const sc = V.game.scene, a = new DL.Actor(VIS[nVis++ % VIS.length], x, y, dir || 'down');
    a.alpha = alpha == null ? 1 : alpha;
    const p = { a, rota: [], v: rnd(20, 26), fim: null, mala: null, ux: 0, uy: 1, some: 0, aparece: alpha != null && alpha < 1 ? 1 : 0, tEsp: 0 };
    sc.drawables.push(a);
    if (comMala) {
      const cor = CORES_MALA[(nVis * 3) % CORES_MALA.length];
      p.mala = { kind: 'ce-mala', tx: 0, ty: 0, tw: 1, th: 1, host: SEM, isoH: 22, ox: 8, oy: 2, isoRect: [0, 0, 1, 1],
        drawIso: (g, sc2, e) => { const s = CA.mala(cor), mx = a.x + e.ox, my = a.y + e.oy; K.isoT(g, sc2); g.globalAlpha = a.alpha == null ? 1 : a.alpha; g.drawImage(s.c, s.X0 + IX(mx, my), s.Y0 + IY(mx, my, 0)); g.globalAlpha = 1; return null; } };
      sc.drawables.push(p.mala);
    }
    V.gente.push(p);
    return p;
  }
  // o caminho: pontos [x, y] ou { x, y, atravessa: 'pista' | 'av' } (espera os carros antes de pisar)
  function vai(p, pts, fim) { p.rota = pts.map((q) => (Array.isArray(q) ? { x: q[0], y: q[1] } : Object.assign({}, q))); p.fim = fim || null; p.desvio = false; }
  function tiraPessoa(p) {
    const sc = V.game.scene;
    for (const d of [p.a, p.mala]) { const k = d ? sc.drawables.indexOf(d) : -1; if (k >= 0) sc.drawables.splice(k, 1); }
    const i = V.gente.indexOf(p); if (i >= 0) V.gente.splice(i, 1);
  }
  function pessoas() {
    const r = [];
    const pl = V.game && V.game.player;
    if (pl) r.push(pl);
    for (const p of V.gente) r.push(p.a);
    return r;
  }
  // a faixa desta rua está livre de carros? (nenhum em cima nem chegando perto demais para parar)
  function podeAtravessar(estrada) {
    const [y0, y1] = estrada === 'pista' ? PISTA : AV;
    for (const v of V.carros) {
      if (v.y < y0 - 4 || v.y > y1 + 4) continue;
      if (v.x + v.hx > FX0 - 6 && v.x - v.hx < FX1 + 6) return false;
      const d = Math.cos(v.ang) > 0 ? 1 : -1, frente = v.x + d * v.len, linha = d > 0 ? FX0 - 10 : FX1 + 10, falta = (linha - frente) * d;
      if (falta > -3 && falta < (v.v * v.v) / 280 + 4 && v.v > 8) return false;
    }
    return true;
  }
  function passoPessoa(p, dt) {
    const a = p.a, pl = V.game.player;
    if (p.aparece > 0) { p.aparece = Math.max(0, p.aparece - dt * 2.2); a.alpha = 1 - p.aparece; }
    if (p.some > 0) {
      p.some += dt * 2.2; a.alpha = Math.max(0, 1 - p.some); a.moving = false; a.tick(dt);
      if (p.some >= 1) tiraPessoa(p);
      return;
    }
    const q = p.rota[0];
    if (q) {
      // antes de pisar na rua: espera os carros
      if (q.atravessa && !q.ok) {
        if (!podeAtravessar(q.atravessa)) { a.moving = false; a.dir = Math.abs(q.y - a.y) > 1 ? (q.y < a.y ? 'up' : 'down') : a.dir; a.tick(dt); return; }
        q.ok = true;
      }
      const dx = q.x - a.x, dy = q.y - a.y, d = Math.hypot(dx, dy), s = p.v * dt;
      if (d > 0.01) { p.ux = dx / d; p.uy = dy / d; }
      // não encosta no jogador nem em quem está na frente indo para o mesmo lado
      let trava = false;
      const tz = (b) => { const rx = b.x - a.x, ry = b.y - a.y, ao = rx * p.ux + ry * p.uy, la = Math.abs(rx * p.uy - ry * p.ux); return ao > 0 && ao < 13 && la < 9; };
      if (pl && tz(pl)) trava = true;
      let porGente = null;
      if (p.passa > 0) p.passa -= dt;
      if (!trava && !(p.passa > 0)) for (const o of V.gente) if (o !== p && o.some === 0 && tz(o.a) && (o.ux * p.ux + o.uy * p.uy > 0.2 || !o.a.moving)) { trava = true; porGente = o; break; }
      // (no meio da rua, travado por outra pessoa: segue assim mesmo, para nunca ficar parado na frente dos carros)
      if (trava && porGente && naRua(a.y) && p.tEsp > 0.4) { trava = false; porGente = null; p.passa = 1.2; }
      // (fora da rua, travado por gente há muito tempo, ex.: três se desviando uns dos outros na ilha do ônibus:
      // passa rente por quem está na frente, em vez de ficar parado para sempre)
      if (trava && porGente && p.tEsp > 5) { trava = false; porGente = null; p.passa = 1.2; }
      // (a calçada da entrada/saída reservada por um carro: espera na beira, sem pisar)
      if (!trava) for (const k in ZONAS) { const z = ZONAS[k]; if (z.dono && V.carros.includes(z.dono) && naZona(z, a.x + p.ux * 8, a.y + p.uy * 8, 0) && !naZona(z, a.x, a.y, 0)) { trava = true; porGente = null; break; } }
      for (const v of V.carros) {
        if (v === p.taxi) continue;
        // (a forma do carro, girada; parado: sem folga, andando: com folga)
        if (noCarro(v, a.x + p.ux * 8, a.y + p.uy * 8, v.v < 1 ? 2 : 6)) { trava = true; porGente = null; break; }
      }
      if (trava) {
        a.moving = false; p.tEsp += dt; a.tick(dt);
        // alguém parado na frente (na fila do ponto, olhando a fonte): perto do fim, para ali mesmo;
        // longe, dá um passo para o lado e contorna (nunca atravessa ninguém)
        if (porGente && !porGente.a.moving && p.tEsp > 1.2) {
          const fimR = p.rota[p.rota.length - 1];
          if (p.rota.length === 1 && Math.hypot(fimR.x - a.x, fimR.y - a.y) < 44 && !q.atravessa) { p.rota = []; p.tEsp = 0; const f = p.fim; p.fim = null; if (f) f(p); return; }
          if (!p.desvio) {
            for (const sgn of [1, -1]) {
              const ox = -p.uy * 13 * sgn, oy = p.ux * 13 * sgn, nx = a.x + ox, ny = a.y + oy;
              if (!livrePe(nx, ny, p) || !retaLivre(a.x, a.y, nx, ny)) continue;
              p.rota.unshift({ x: nx, y: ny, dv: true }, { x: nx + p.ux * 18, y: ny + p.uy * 18, dv: true });
              p.desvio = true; p.tEsp = 0; break;
            }
          }
        }
        return;
      }
      p.tEsp = 0;
      if (d > 0.01) a.dir = DL.dirOf(dx, dy);
      if (d <= s) {
        a.x = q.x; a.y = q.y; a.dist += d; p.rota.shift(); if (q.dv && !(p.rota[0] && p.rota[0].dv)) p.desvio = false;
        if (!p.rota.length) { a.moving = false; const f = p.fim; p.fim = null; if (f) f(p); }
      } else { a.x += p.ux * s; a.y += p.uy * s; a.dist += s; a.moving = true; }
    } else a.moving = false;
    a.tick(dt);
    if (p.mala) {
      if (a.moving) { p.mala.ox = -p.ux * 9 + p.uy * 2; p.mala.oy = -p.uy * 9 + 2; }
      const x = a.x + p.mala.ox, y = a.y + p.mala.oy;
      p.mala.isoRect = [x - 3, y - 2, x + 3, y + 2];
    }
  }
  const some = (p) => { p.some = 0.001; };
  const naRua = (y) => (y > PISTA[0] - 3 && y < PISTA[1] + 3) || (y > AV[0] - 3 && y < AV[1] + 3);
  // dá para uma pessoa ficar em (x, y)? (chão andável e ninguém ali)
  function livrePe(x, y, eu) {
    for (const [ox, oy] of [[-5, -4], [5, -4], [-5, 0], [5, 0]]) if (CA.SOLIDOS[CA.at(Math.floor((x + ox) / T), Math.floor((y + oy) / T))]) return false;
    for (const o of pessoas()) if (o !== (eu && eu.a) && Math.abs(o.x - x) < 10 && Math.abs(o.y - y) < 6) return false;
    for (const v of V.carros) if (noCarro(v, x, y, 5)) return false;
    return true;
  }
  // um ponto (os pés de alguém: ±5 de lado) está dentro do carro (o retângulo girado), com folga m?
  function noCarro(v, x, y, m) {
    const c = Math.cos(v.ang), s = Math.sin(v.ang), rx = x - v.x, ry = y - 2 - v.y;
    return Math.abs(rx * c + ry * s) < v.len + 5 + m && Math.abs(-rx * s + ry * c) < v.wid + 2 + m;
  }

  // ---- caminhos prontos ----
  // da calçada do terminal (na trilha) para a calçada de baixo, pela faixa
  // (cada sentido anda do seu lado da faixa: quem desce pela direita do meio, quem sobe pela esquerda; ninguém se tranca de frente)
  const FXD = FX + 12, FXS = FX - 12;
  const ATRAVESSA_DESCE = [[FXD, Y_CT], [FXD, ESPERA.ct], { x: FXD, y: ILHA_Y, atravessa: 'pista' }, [FXD, ESPERA.ilha], { x: FXD, y: CB_Y, atravessa: 'av' }];
  const ATRAVESSA_SOBE = [[FXS, ESPERA.cb], { x: FXS, y: ILHA_Y, atravessa: 'av' }, [FXS, PISTA[1] + 7], { x: FXS, y: Y_CT, atravessa: 'pista' }];
  const ATE_PORTA = [[PORTA.x, Y_CT], [PORTA.x, PORTA.y]];

  // o carro parou no embarque: desce alguém com a mala, que vai até a porta e entra
  function desce(v) {
    const n = Math.random() < 0.35 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const p = pessoa(v.x - 6 + i * 12, PISTA[0] - 4, 'up', true, 0);
      p.v = rnd(20, 25);
      vai(p, [[p.a.x, Y_CT + (i ? 4 : 0)]].concat(ATE_PORTA), some);
    }
  }
  // o ônibus parou: desce gente (que vai para o terminal) e sobe quem estava esperando
  function paraOnibus(v) {
    const ilha = v.d < 0, porta = ilha ? { x: v.x - 54, y: ILHA_Y + 4 } : { x: v.x + 50, y: CB_Y - 6 };
    const n = (Math.random() * 3) | 0;
    for (let i = 0; i < n; i++) {
      const p = pessoa(porta.x + i * 6, porta.y, ilha ? 'left' : 'right', Math.random() < 0.7, 0);
      p.atrasa = i * 0.8;
      const rota = ilha ? [[FX + 24, ILHA_Y + 4], [FXS, ILHA_Y + 4], [FXS, PISTA[1] + 7], { x: FXS, y: Y_CT, atravessa: 'pista' }].concat(ATE_PORTA) : [[FXS, CB_Y]].concat(ATRAVESSA_SOBE, ATE_PORTA);
      vai(p, rota, some);
    }
    // quem esperava este ônibus sobe
    for (const p of V.gente) if (p.esperaOnibus === (ilha ? 'O' : 'L') && !p.rota.length) { p.esperaOnibus = null; vai(p, [[porta.x, porta.y]], some); }
  }

  // alguém sai pela porta do desembarque e vai para: o táxi, um dos pontos de ônibus ou o estacionamento
  function saiDesembarque() {
    const p = pessoa(PORTA_D.x, PORTA_D.y, 'down', Math.random() < 0.8, 0);
    const taxi = V.carros.find((v) => v.taxi && v.espera > 1000 && !v.reservado);
    const r = Math.random();
    if (taxi && r < 0.45) {
      taxi.reservado = p; p.taxi = taxi;
      vai(p, [[PORTA_D.x, Y_CT], [taxi.x, Y_CT], [taxi.x, PISTA[0] - 4]], (q) => { some(q); taxi.espera = 1.2; });
      return;
    }
    if (r < 0.7) { // ponto de ônibus da ilha (para a esquerda)
      const x = 1240 + rnd(0, 50);
      vai(p, [[PORTA_D.x, Y_CT]].concat(ATRAVESSA_DESCE.slice(0, 3), [[FX + 16, ILHA_Y + 2], [x, ILHA_Y + 2]]), (q) => { q.esperaOnibus = 'O'; q.a.dir = 'down'; });
      return;
    }
    if (r < 0.85) { // ponto de ônibus da calçada de baixo (para a direita)
      const x = 920 + rnd(0, 60);
      vai(p, [[PORTA_D.x, Y_CT]].concat(ATRAVESSA_DESCE, [[x, CB_Y - 2]]), (q) => { q.esperaOnibus = 'L'; q.a.dir = 'up'; });
      return;
    }
    // o estacionamento: atravessa e entra pela calçada da entrada de carros
    vai(p, [[PORTA_D.x, Y_CT]].concat(ATRAVESSA_DESCE, [[P.portaoPe, CB_Y], [P.portaoPe, EST_Y0 + 6]]), some);
  }
  // alguém que chega a pé (do estacionamento) e vai para o terminal
  function chegaDoEstacionamento() {
    const p = pessoa(P.portaoPe, EST_Y0 + 6, 'up', Math.random() < 0.8, 0);
    vai(p, [[P.portaoPe, CB_Y - 4], [FXS, CB_Y - 4]].concat(ATRAVESSA_SOBE, ATE_PORTA), some);
  }

  // quem passeia na praça (fica lá o tempo todo): anda entre pontos dos caminhos e para um pouco
  const PRACA_PTS = (() => {
    const F = CA.FONTE, r = [];
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; r.push([(F.x + Math.cos(a) * 3.6) * T, (F.y + Math.sin(a) * 3.6) * T]); }
    r.push([F.x * T, (L.PRACA.y0 + 1) * T], [40.2 * T, F.y * T], [62 * T, F.y * T], [F.x * T, (54.3 + L.DY) * T], [40.2 * T, (54.3 + L.DY) * T], [61.8 * T, (54.3 + L.DY) * T]);
    return r;
  })();
  function andaNaPraca(p) {
    // vai até o ponto vizinho mais perto (pelos caminhos de pedra: só pontos ligados em linha reta pela praça)
    const a = p.a, opts = PRACA_PTS.filter((q) => { const d = Math.hypot(q[0] - a.x, q[1] - a.y); return d > 20 && d < 110 && retaLivre(a.x, a.y, q[0], q[1]); });
    const q = opts.length ? pick(opts) : PRACA_PTS[0];
    vai(p, [q], (pp) => { pp.pausa = rnd(2, 7); });
  }
  function retaLivre(x0, y0, x1, y1) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4);
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
      for (const [ox, oy] of [[-5, -4], [5, -4], [-5, 0], [5, 0]]) if (CA.SOLIDOS[CA.at(Math.floor((x + ox) / T), Math.floor((y + oy) / T))]) return false;
    }
    return true;
  }

  /* ------------------------------------------------------------------ */
  /* O avião que decola (lá atrás, além do pátio), de vez em quando       */
  /* ------------------------------------------------------------------ */
  const AV_Y = CA.FORA.pistaMeio, AV_K = 0.5;
  function novoAviao() {
    if (naTela(-900, AV_Y, 160)) return;
    V.aviao = { x: -900, z: 0, v: 40, item: null };
    V.aviao.item = { kind: 'ce-decola', tx: 0, ty: 0, tw: 1, th: 1, host: SEM, isoH: 200, isoRect: [-470, AV_Y - 60, -370, AV_Y - 40], drawIso: desenhaAviao };
    V.game.scene.drawables.push(V.aviao.item);
  }
  const PINT_DECOLA = { nome: null, faixa: '#2f6a4a', faixa2: '#1f4a34', cauda: '#2f6a4a', winglet: '#2f6a4a', motor: null, logo: false };
  function desenhaAviao(g, sc) {
    const a = V.aviao, M = DL.AviaoModelo;
    if (!a || !M) return null;
    K.isoT(g, sc);
    const trem = a.z < 24 ? 1 : 0;
    const sb = M.sombra({ rumo: 'E', trem, centro: [0, 0, 0], k: AV_K }), s = M.iso({ rumo: 'E', trem, centro: [0, 0, 0], k: AV_K, pintura: PINT_DECOLA });
    const al = clamp(0.3 - a.z / 400, 0, 0.3);
    if (al > 0.01) { g.globalAlpha = al; g.drawImage(sb.c, sb.X0 + Math.round(IX(a.x - a.z * 0.45, AV_Y - a.z * 0.45)), sb.Y0 + Math.round(IY(a.x - a.z * 0.45, AV_Y - a.z * 0.45, 0))); g.globalAlpha = 1; }
    const X = s.X0 + Math.round(IX(a.x, AV_Y)), Y = s.Y0 + Math.round(IY(a.x, AV_Y, a.z));
    g.drawImage(s.c, X, Y);
    M.vivo(g, s, X, Y, V.t);
    return null;
  }
  function passoAviao(dt) {
    const a = V.aviao;
    if (!a) return;
    a.v = Math.min(150, a.v + 16 * dt);
    a.x += a.v * dt;
    if (a.x > 900) a.z += (a.x > 1300 ? 34 : 18) * dt;
    a.item.isoRect = [a.x - 50, AV_Y - 60, a.x + 50, AV_Y - 40];
    a.item.isoH = 90 + a.z; // (a caixa de desenho sobe junto: não some da tela antes da hora)
    if (a.x > W + 1400 || a.z > 620) {
      const sc = V.game.scene, k = sc.drawables.indexOf(a.item);
      if (k >= 0) sc.drawables.splice(k, 1);
      V.aviao = null;
    }
  }

  /* ------------------------------------------------------------------ */
  /* A API                                                                */
  /* ------------------------------------------------------------------ */
  function inicia(game, opts) {
    ZONAS.entra.dono = ZONAS.sai.dono = null;
    V.game = game; V.canc = opts && opts.canc; V.t = 0; V.carros = []; V.gente = []; V.aviao = null; nVis = (Math.random() * VIS.length) | 0;
    V.tn = { avO: rnd(0.5, 2), avL: rnd(0.5, 2), pista: rnd(1, 3), taxi: 0.5, onO: rnd(8, 20), onL: rnd(14, 30), des: rnd(2, 5), est: rnd(6, 14), aviao: rnd(18, 35) };
    // já começa com o trânsito andando: carros espalhados pelas ruas (fora de onde está o jogador e da faixa)
    const meio = (x) => x < FX0 - 140 || x > FX1 + 140;
    for (let x = 60; x < W - 60; x += rnd(260, 420)) if (meio(x)) { const v = novoCarro('avO'); v.x = x; v.rota[0].x = x; v.v = v.vmax; caixa(v); }
    for (let x = 160; x < W - 60; x += rnd(260, 420)) if (meio(x)) { const y = pick(P.avL), v = veiculo({ estrada: 'av', cor: pick(CA.CORES_CARRO), tipo: (Math.random() * 3) | 0, vmax: rnd(62, 80), rota: [pt(x, y), pt(FORA_L, y)] }); v.v = v.vmax; caixa(v); }
    for (let i = 0; i < 2; i++) { const v = novoTaxi(); v.x = TAXI_X + 70 * (i + 1) + 40; v.v = 0; v.rota[0].x = v.x; v.i = 1; caixa(v); }
    { const v = novoTaxi(); v.x = TAXI_X; v.i = 2; v.rota[1].feito = true; v.espera = 9999; caixa(v); }
    // gente parada no ponto da ilha e passeando na praça
    for (let i = 0; i < 2; i++) { const p = pessoa(1250 + i * 26, ILHA_Y + 2, 'down', i === 0); p.esperaOnibus = 'O'; }
    for (let i = 0; i < 4; i++) { const q = PRACA_PTS[(i * 3) % PRACA_PTS.length], p = pessoa(q[0], q[1], 'down', false); p.praca = true; p.pausa = rnd(0, 4); }
    { const p = pessoa(940, CB_Y - 2, 'up', true); p.esperaOnibus = 'L'; }
  }
  function passo(game, dt) {
    if (!V.game) return;
    dt = Math.min(dt, 0.05);
    V.t += dt;
    const tn = V.tn;
    // nascem os veículos (só quando dá: fora da tela e com espaço)
    const tenta = (k, fn, x, y, len, prox) => { if ((tn[k] -= dt) > 0) return; if (podeNascer(x, y, len)) { fn(); tn[k] = prox(); } else tn[k] = 0.6; };
    tenta('avO', () => novoCarro('avO'), FORA_L, P.avO, 30, () => rnd(3, 6.5));
    tenta('avL', () => novoCarro('avL'), FORA_O, P.avL, 30, () => rnd(3, 6.5));
    tenta('pista', () => novoCarro('pista'), FORA_L, P.pista, 30, () => rnd(4, 9));
    if (V.carros.filter((v) => v.taxi).length < 3) tenta('taxi', novoTaxi, FORA_L, P.pista, 30, () => rnd(6, 14));
    tenta('onO', () => novoOnibus(-1), FORA_L + 60, PARA_O.lane, 74, () => rnd(40, 70));
    tenta('onL', () => novoOnibus(1), FORA_O - 60, PARA_L.lane, 74, () => rnd(40, 70));
    // as pessoas
    if ((tn.des -= dt) <= 0) { tn.des = rnd(7, 14); if (V.gente.length < 22) saiDesembarque(); }
    if ((tn.est -= dt) <= 0) { tn.est = rnd(14, 26); if (V.gente.length < 22) chegaDoEstacionamento(); }
    if ((tn.aviao -= dt) <= 0) { tn.aviao = rnd(55, 90); if (!V.aviao) novoAviao(); }
    // o táxi da frente da fila sai quando o passageiro entra (o v.espera vira 1.2 s)
    for (const v of V.carros.slice()) passoVeic(v, dt);
    soltaZonas();
    for (const p of V.gente.slice()) {
      if (p.atrasa > 0) { p.atrasa -= dt; continue; }
      if (p.praca && !p.rota.length) { if ((p.pausa -= dt) <= 0) andaNaPraca(p); }
      passoPessoa(p, dt);
    }
    passoAviao(dt);
    // as cancelas: abrem quando um carro chega, fecham depois que ele passou
    if (V.canc) for (const k of ['entra', 'sai']) { const c = V.canc[k]; c.k = clamp(c.k + (c.quer ? 1.4 : -0.9) * dt, 0, 1); c.quer = Math.max(0, (c.quer || 0) - dt * 0.6); }
  }
  // o jogador (caixinha dos pés: 10 × 4) bate num veículo ou numa pessoa?
  function bloqueia(x, y) {
    for (const v of V.carros) {
      // a caixa do veículo no chão (girada): testa os cantos dos pés no sistema do carro
      const c = Math.cos(v.ang), s = Math.sin(v.ang);
      for (const [ox, oy] of [[-5, -4], [5, -4], [-5, -0.5], [5, -0.5], [0, -2]]) {
        const rx = x + ox - v.x, ry = y + oy - v.y, u = rx * c + ry * s, w = -rx * s + ry * c;
        if (Math.abs(u) < v.len + 1 && Math.abs(w) < v.wid + 1) return true;
      }
    }
    for (const p of V.gente) if (p.some === 0 && (p.a.alpha == null || p.a.alpha > 0.5) && Math.abs(p.a.x - x) < 9 && Math.abs(p.a.y - y) < 4.5) return true;
    return false;
  }
  function alguemPerto(x, y, rx, ry) {
    for (const p of V.gente) if (Math.abs(p.a.x - x) < rx && p.a.y - y < ry && p.a.y >= y - 2) return true;
    return false;
  }
  function limpa() { ZONAS.entra.dono = ZONAS.sai.dono = null; V.game = null; V.carros = []; V.gente = []; V.aviao = null; }

  DL.CEVida = { inicia, passo, bloqueia, alguemPerto, limpa, V, podeAtravessar, faixaOcupada, ZONAS };
})();
