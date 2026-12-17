/* Trivento Experience — VETERINÁRIA · as ETAPAS (DL.Vet.Etapas). Cada uma é uma função que recebe a mesa (m) e devolve
   { ferramenta, update(dt), draw(g, t), toque(tipo, x, y), dica(), ponta(), larga() }. x e y já chegam em unidades do cachorro.
   O que fica de uma etapa para a outra (pelo tosado, corte, costelas, placas, pontos) mora em m.mundo.

   A mesa (feita em fluxo.js): m.px(x, y) → px da cena; m.Z; m.reacao; m.som(nome); m.fala(texto, x, y, cor);
   m.faisca(x, y, cor, n); m.conclui({ precisao 0..1 }). Errar nunca trava: custa conforto e pontos, e dá para refazer. */
(function () {
  'use strict';
  const DL = window.DL, Vet = DL.Vet, CFG = Vet.CFG, Campo = Vet.Campo, R = DL.Bio.R;
  const E = (Vet.Etapas = {});

  // a velocidade da ponta, suavizada (unidades por segundo)
  E.Mao = class {
    constructor() { this.x = 0; this.y = 0; this.ax = 0; this.ay = 0; this.vel = 0; }
    vai(x, y) { this.x = x; this.y = y; }
    solta(x, y) { this.x = this.ax = x; this.y = this.ay = y; this.vel = 0; this.n = 0; }
    // (a moldura limita o passo a 0,05 s: num engasgo do aparelho vale o tempo de verdade, senão a mão calma parece rápida)
    update(dt) { const n = performance.now(); dt = Math.max(dt, Math.min(1, (n - (this.n || n)) / 1000)); this.n = n; if (!(dt > 0)) return; const v = Math.hypot(this.x - this.ax, this.y - this.ay) / dt; this.ax = this.x; this.ay = this.y; this.vel += (v - this.vel) * (1 - Math.exp(-dt / CFG.REACAO.SUAVIZA)); }
  };

  /* ================================================================ 5 · INCISÃO: o bisturi em cima da linha, devagar e reto */
  E.incisao = function (m) {
    const C = CFG.INCISAO, L = Campo.linha, N = L.length, mao = new E.Mao();
    let feito = 0, cortando = false, off = [0, 0], soma = 0, n = 0, fim = -1, somT = 0, sobre = null;
    const corte = (m.mundo.corte = []); // por onde a lâmina passou mesmo
    const perto = (x, y) => { let i0 = feito, d0 = 1e9; for (let i = Math.max(0, feito - 12); i < Math.min(N, feito + C.alcance); i++) { const d = Math.hypot(L[i][0] - x, L[i][1] - y); if (d < d0) { d0 = d; i0 = i; } } return [i0, d0]; };
    const termina = () => { fim = 0; cortando = false; m.som('abre'); };
    const onde = () => corte.length ? corte[corte.length - 1] : L[0];
    return {
      ferramenta: 'bisturi',
      get progresso() { return feito / (N - 1); },
      // a mãozinha fantasma mostra o gesto na primeira vez
      dica() { return feito > 6 || cortando ? null : [L[0], L[N - 1], L]; },
      toque(tipo, x, y) {
        sobre = [x, y];
        if (fim >= 0) return;
        if (tipo === 'down') {
          // pega perto da argola: a lâmina começa exatamente onde o corte parou (no celular o dedo não tapa a linha)
          const p = onde();
          if (Math.hypot(x - p[0], y - p[1]) > C.pega) { m.fala('Comece na argola', p[0], p[1] - 12); return; }
          off = [p[0] - x, p[1] - y]; cortando = true; mao.solta(p[0], p[1]); if (!corte.length) corte.push([p[0], p[1], 0]); m.som('encosta');
        } else if (tipo === 'move' && cortando) mao.vai(x + off[0], y + off[1]);
        else if (tipo === 'up' || tipo === 'cancel') { if (cortando && feito >= N * C.basta) termina(); cortando = false; } // (soltou quase no fim: vale)
      },
      // o pânico do paciente tira a lâmina da pele
      larga() { cortando = false; },
      update(dt) {
        if (fim >= 0) { const a = fim; fim += dt; m.mundo.a = 0.22 * Math.min(1, fim / C.abre); if (a < C.abre && fim >= C.abre) { const med = n ? soma / n : 0; m.conclui({ precisao: Math.max(0, Math.min(1, 1 - (med - 0.6) / C.ruim)) }); } return; }
        if (!cortando) return;
        mao.update(dt);
        const [i, d] = perto(mao.x, mao.y), u = onde();
        m.reacao.sente({ vel: mao.vel, desvio: d, boa: C.boa, folga: C.folga }, dt);
        if (Math.hypot(mao.x - u[0], mao.y - u[1]) < 1.2) return;
        if (d > C.perde) { m.fala('Volte para a linha!', mao.x, mao.y - 10, '#ff9a78'); cortando = false; m.reacao.sobe(C.escapou); return; }
        // corta: marca o caminho de verdade
        corte.push([mao.x, mao.y, d]); soma += d; n++;
        if (i > feito) feito = i;
        somT -= dt; if (somT <= 0) { somT = 0.11; m.som('corta', Math.min(1, mao.vel / 90)); }
        if (feito >= N - 3) termina();
      },
      draw(g, t) {
        const p = (a) => m.px(a[0], a[1]), z = Math.max(1, Math.round(m.Z));
        // a linha guia, pontilhada, na cor da caneta
        for (let i = feito; i < N; i += 5) { const [x, y] = p(L[i]); R(g, x - 1, y - 1, z + 2, z + 2, '#6a4fb0'); }
        // o corte abrindo atrás da lâmina: uma fenda rosada com a borda clara
        const ab = fim >= 0 ? Math.min(1, fim / C.abre) : 0, M = corte.length;
        if (ab < 0.4) for (const [e, cor] of [[2.6, '#fbd9cd'], [1.5, '#c9566a'], [0.6, '#8f3148']]) for (let i = 1; i < M; i++) {
          const a = corte[i - 1], b = corte[i], meio = Math.sin((i / Math.max(1, M)) * Math.PI), r = (e * (0.55 + 0.5 * Math.min(1, (M - i) / 10)) + meio * ab * e * 1.3) * m.Z, k = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * m.Z / 1.5);
          for (let j = 0; j <= k; j++) { const [x, y] = p([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]); R(g, Math.round(x - r / 2), Math.round(y - r / 2), Math.max(1, Math.round(r)), Math.max(1, Math.round(r)), cor); }
        }
        // a argola de onde continuar
        if (fim < 0 && !cortando) { const [x, y] = p(onde()), r = Math.round((5 + Math.sin(t * 6) * 1.2) * m.Z); DL.Bio.anel(g, x, y, r, '#ffffff', 2); DL.Bio.anel(g, x, y, r - 2, '#6a4fb0', 1); }
      },
      // onde fica a ponta da ferramenta (null: esconde)
      ponta: () => (fim >= 0 ? null : cortando ? [mao.x, mao.y] : sobre),
      mao,
    };
  };

  /* ================================================================ ajudas */
  const AREA = Campo.AREA, AB = Campo.AB, dist = Math.hypot, lim = (v, a, b) => Math.max(a, Math.min(b, v));
  // uma coisa que se arrasta até o lugar: pega, segue a mão, encaixa quando chega perto, volta se soltar longe
  // o: { x, y (onde começa), ax, ay (o lugar), pega: raio, ima: raio, boa: velocidade calma, encaixou() }
  E.Arrasta = class {
    constructor(m, o) { Object.assign(this, { pega: 22, ima: 8, boa: 150 }, o, { m, casaX: o.x, casaY: o.y, na: false, ok: false, mao: new E.Mao(), off: [0, 0] }); }
    toque(tipo, x, y) {
      if (this.ok) return false;
      if (tipo === 'down' && (this.dentro ? this.dentro(x, y) : dist(x - this.x, y - this.y) < this.pega)) { this.na = true; this.off = [this.x - x, this.y - y]; this.mao.solta(this.x, this.y); this.m.som('pega'); return true; }
      if (!this.na) return false;
      if (tipo === 'move') this.mao.vai(x + this.off[0], y + this.off[1]);
      else if (tipo !== 'down') { this.na = false; }
      return true;
    }
    larga() { this.na = false; }
    update(dt) {
      if (this.ok) return;
      if (!this.na) { const k = 1 - Math.exp(-dt * 7); this.x += (this.casaX - this.x) * k; this.y += (this.casaY - this.y) * k; return; }
      this.mao.update(dt); this.x = this.mao.x; this.y = this.mao.y;
      this.m.reacao.sente({ vel: this.mao.vel, desvio: 0, boa: this.boa, folga: 99 }, dt);
      if (dist(this.x - this.ax, this.y - this.ay) < this.ima) { this.x = this.ax; this.y = this.ay; this.na = false; this.ok = true; this.encaixou(); }
    }
    get caminho() { return [[this.x, this.y], [this.ax, this.ay]]; }
  };
  const reta = (a, b) => { const L = []; for (let i = 0; i <= 20; i++) L.push([a[0] + ((b[0] - a[0]) * i) / 20, a[1] + ((b[1] - a[1]) * i) / 20]); return L; };
  // as casas da área tosada: [x, y, anel de 0 a 1]
  const CASAS = (() => { const L = []; for (let y = AREA.y - 34; y <= AREA.y + 34; y += 6.5) for (let x = AREA.x - 50; x <= AREA.x + 50; x += 6.5) { const p = dist((x - AREA.x) / AREA.rx, (y - AREA.y) / AREA.ry); if (p < 0.93) L.push([x, y, p]); } return L; })();
  // o gesto de esfregar: marca as casas por onde passa. o: { raio, boa, aceita(casa) → true | false, passou(x, y) }
  function esfrega(m, o) {
    const mao = new E.Mao(), feitas = new Set(); let na = false, sobre = null, ult = null, voltas = 0;
    return {
      mao, feitas, get na() { return na; }, get frac() { return feitas.size / CASAS.length; }, larga() { na = false; },
      ponta: () => (na ? [mao.x, mao.y] : sobre),
      toque(tipo, x, y) { sobre = [x, y]; if (tipo === 'down') { na = true; mao.solta(x, y); ult = [x, y]; m.som('encosta'); } else if (tipo === 'move') mao.vai(x, y); else na = false; },
      update(dt) {
        if (!na) return;
        mao.update(dt); m.reacao.contato = 0.15; m.reacao.sente({ vel: mao.vel, desvio: 0, boa: o.boa, folga: 99 }, dt);
        const n = Math.max(1, Math.ceil(dist(mao.x - ult[0], mao.y - ult[1]) / 3));
        for (let k = 1; k <= n; k++) {
          const x = ult[0] + ((mao.x - ult[0]) * k) / n, y = ult[1] + ((mao.y - ult[1]) * k) / n; let novas = 0, fora = 0;
          CASAS.forEach((c, i) => { if (feitas.has(i) || dist(c[0] - x, c[1] - y) > o.raio) return; if (o.aceita && !o.aceita(c)) { fora++; return; } feitas.add(i); novas++; });
          if (fora && !novas) voltas++;
          o.passou(x, y, novas, fora);
        }
        ult = [mao.x, mao.y];
      },
      get erros() { return voltas; },
    };
  }

  /* ================================================================ 1 · TRICOTOMIA: vai e vem com a máquina; faz cócegas */
  E.tosa = function (m) {
    let fim = false, zum = 0, tufo = 0; const pelo = m.cores.pelo, e = esfrega(m, { raio: 7.5, boa: 190, passou(x, y, novas) { m.tosa(x, y); if (novas && (tufo += novas) > 1) { tufo = 0; m.tufo(x, y, pelo); } } });
    m.reacao.jeito = 'cocegas';
    return {
      ferramenta: 'maquina', get progresso() { return e.frac; }, ponta: e.ponta, mao: e.mao, larga: e.larga,
      dica: () => (e.frac > 0.12 ? null : [0, 0, [...reta([110, 70], [185, 70]), ...reta([185, 84], [110, 84]), ...reta([110, 98], [185, 98])]]),
      toque(t, x, y) { if (!fim) e.toque(t, x, y); },
      update(dt) { if (fim) return; e.update(dt); if (e.na && (zum -= dt) <= 0) { zum = 0.09; m.som('zum', Math.min(1, e.mao.vel / 200)); } if (e.frac > 0.95) { fim = true; e.larga(); m.tosa(); m.conclui({ precisao: 1 }); } },
      draw(g, t) { // o contorno da área, andando
        if (fim) return;
        for (let i = 0; i < 56; i++) { if ((i + Math.floor(t * 4)) % 3 === 0) continue; const a = (i / 56) * Math.PI * 2, [x, y] = m.px(AREA.x + Math.cos(a) * AREA.rx, AREA.y + Math.sin(a) * AREA.ry); R(g, x - 1, y - 1, 3, 3, '#4a2318'); R(g, x, y, 2, 2, '#ffffff'); }
      },
    };
  };

  /* ================================================================ 2 · ANTISSEPSIA: espiral do centro para fora; é gelado! */
  E.antissepsia = function (m) {
    const AN = 5, anel = (c) => Math.min(AN - 1, Math.floor((c[2] / 0.93) * AN)), total = CASAS.reduce((v, c) => (v[anel(c)]++, v), Array(AN).fill(0));
    let fim = false, gelou = false, aviso = 0, trocas = 0;
    const livre = () => { const f = Array(AN).fill(0); e.feitas.forEach((i) => f[anel(CASAS[i])]++); let k = 0; while (k < AN - 1 && f[k] >= total[k] * 0.6) k++; return k; };
    const e = esfrega(m, { raio: 7.5, boa: 130, aceita: (c) => anel(c) <= livre(), passou(x, y, novas, fora) { if (novas) m.molha(x, y); else if (fora && aviso <= 0) { aviso = 1.4; trocas++; m.fala('Do centro para fora!', x, y - 10, '#ff9a78'); m.reacao.sobe(9); } } });
    m.reacao.jeito = 'arrepio';
    return {
      ferramenta: 'gaze', get progresso() { return e.frac; }, ponta: e.ponta, mao: e.mao, larga: e.larga,
      dica() { if (e.frac > 0.1) return null; const L = []; for (let i = 0; i <= 70; i++) { const a = (i / 70) * Math.PI * 5, r = i / 70; L.push([AREA.x + Math.cos(a) * r * 44, AREA.y + Math.sin(a) * r * 30]); } return [0, 0, L]; },
      toque(t, x, y) { if (fim) return; e.toque(t, x, y); if (t === 'down' && !gelou) { gelou = true; m.reacao.sobe(30); m.som('gelo'); m.fala('Geladinho!', x, y - 14, '#aee3f7'); } },
      update(dt) { if (fim) return; aviso -= dt; e.update(dt); if (e.frac > 0.95) { fim = true; e.larga(); m.molha(); m.conclui({ precisao: 1 - trocas * 0.12 }); } },
      draw(g, t) { if (fim) return; const k = (livre() + 1) / AN, p = 0.5 + 0.5 * Math.sin(t * 5); for (let i = 0; i < 48; i++) { if (i % 2) continue; const a = (i / 48) * Math.PI * 2 + t * 0.4, [x, y] = m.px(AREA.x + Math.cos(a) * AREA.rx * k, AREA.y + Math.sin(a) * AREA.ry * k); R(g, x, y, 2, 2, p > 0.5 ? '#ffffff' : '#f7a8c0'); } },
    };
  };

  /* ================================================================ 3 · CAMPO CIRÚRGICO: arrastar o pano até encaixar */
  E.campo = function (m) {
    const a = new E.Arrasta(m, { x: 34, y: -34, ax: 0, ay: 0, ima: 7, boa: 170, dentro: (x, y) => x > 70 && y > 10, encaixou() { m.mundo.pano = [0, 0]; m.som('pano'); m.poeira(); m.conclui({ precisao: 1 }); } });
    m.mundo.pano = [a.x, a.y];
    let sobre = null;
    return {
      get ferramenta() { return 'mao'; }, ponta: () => (a.ok ? null : sobre), mao: a.mao, larga: () => a.larga(), progresso: 0,
      dica: () => (a.na ? null : [0, 0, reta([154 + a.casaX, 90 + a.casaY], [154, 90])]),
      toque(t, x, y) { sobre = [x, y]; a.toque(t, x, y); }, update(dt) { a.update(dt); m.mundo.pano = [a.x, a.y]; },
      draw(g, t) { if (a.ok) return; const J = CFG.CAMPO, p = Math.floor(t * 4) % 4; for (let i = 0; i < 2 * (J.w + J.h); i += 4) { if (((i / 4) + p) % 4 > 1) continue; const q = i < J.w ? [J.x + i, J.y] : i < J.w + J.h ? [J.x + J.w, J.y + i - J.w] : i < 2 * J.w + J.h ? [J.x + 2 * J.w + J.h - i, J.y + J.h] : [J.x, J.y + 2 * (J.w + J.h) - i], [x, y] = m.px(q[0], q[1]); R(g, x - 1, y - 1, 3, 3, '#17505a'); R(g, x, y, 2, 2, '#ffffff'); } },
    };
  };

  /* ================================================================ 4 · MARCAÇÃO: ligar os pontos com a caneta */
  E.marcacao = function (m) {
    const L = Campo.linha, N = L.length, Q = 6, PT = Array.from({ length: Q }, (_, i) => L[Math.round((i * (N - 1)) / (Q - 1))]), mao = new E.Mao();
    let prox = 0, na = false, sobre = null, fim = false, erro = 0, n = 0; const tinta = (m.mundo.tinta = []);
    const d = (x, y) => { let b = 1e9; for (const p of L) b = Math.min(b, dist(p[0] - x, p[1] - y)); return b; };
    return {
      ferramenta: 'caneta', get progresso() { return prox / Q; }, ponta: () => (fim ? null : na ? [mao.x, mao.y] : sobre), mao, larga() { na = false; },
      dica: () => (prox > 1 || na ? null : [0, 0, L]),
      toque(t, x, y) {
        sobre = [x, y]; if (fim) return;
        if (t === 'down') { const p = PT[Math.max(0, prox - 1)]; if (dist(x - p[0], y - p[1]) > 14) { m.fala('Comece no ponto que pisca', p[0], p[1] - 12); return; } na = true; mao.solta(p[0], p[1]); tinta.push(null, [p[0], p[1]]); this.off = [p[0] - x, p[1] - y]; if (!prox) { prox = 1; m.som('ponto', 0); } } else if (t === 'move' && na) mao.vai(x + this.off[0], y + this.off[1]); else if (t !== 'move') na = false;
      },
      update(dt) {
        if (!na || fim) return;
        mao.update(dt); m.reacao.sente({ vel: mao.vel, desvio: 0, boa: 120, folga: 99 }, dt);
        const u = tinta[tinta.length - 1]; if (u && dist(mao.x - u[0], mao.y - u[1]) < 1.5) return;
        tinta.push([mao.x, mao.y]); erro += d(mao.x, mao.y); n++;
        if (dist(mao.x - PT[prox][0], mao.y - PT[prox][1]) < 6.5) { m.som('ponto', prox); m.faisca(PT[prox][0], PT[prox][1], '#b79af0', 5); if (++prox >= Q) { fim = true; na = false; tinta.length = 0; m.mundo.linha = true; m.conclui({ precisao: lim(1.1 - (n ? erro / n : 0) / 9, 0, 1) }); } }
      },
      draw(g, t) {
        for (let i = 1; i < tinta.length; i++) if (tinta[i] && tinta[i - 1]) Campo.risco(g, m.px(...tinta[i - 1]), m.px(...tinta[i]), '#6a4fb0', 2);
        if (fim) return;
        PT.forEach((p, i) => { const [x, y] = m.px(p[0], p[1]), vez = i === prox || (!prox && !i), r = vez ? Math.round((3.4 + Math.sin(t * 7)) * m.Z) : Math.round(2 * m.Z); DL.Bio.disco(g, x, y, r + 1, '#ffffff'); DL.Bio.disco(g, x, y, r - 1, i < prox ? '#6a4fb0' : vez ? '#f6c443' : '#b79af0'); });
      },
    };
  };

  /* ================================================================ 6 · ACESSO MUSCULAR: puxar as bordas e prender o afastador */
  E.musculo = function (m) {
    const M = m.mundo, puxa = [0, 0], mao = new E.Mao(); let na = -1, sobre = null, y0 = 0, p0 = 0, fase = 0, abre = 0, pronto = false;
    const alvo = (s) => AB.cy + (s ? 1 : -1) * (7 + puxa[s] * 22);
    const a = new E.Arrasta(m, { x: 172, y: 138, ax: AB.cx, ay: AB.cy, ima: 11, pega: 30, encaixou() { fase = 2; M.afast = 0; m.som('catraca'); } });
    return {
      get ferramenta() { return 'mao'; }, ponta: () => (fase === 2 ? null : sobre), mao, larga() { na = -1; a.larga(); }, progresso: 0,
      get faz() { return fase ? 'Arraste o afastador até o corte.' : null; },
      dica: () => (fase === 1 ? (a.na ? null : [0, 0, reta([a.casaX, a.casaY], [AB.cx, AB.cy])]) : fase === 0 && na < 0 ? (puxa[0] < 0.95 ? [0, 0, reta([AB.cx, AB.cy - 4], [AB.cx, AB.cy - 30])] : [0, 0, reta([AB.cx, AB.cy + 4], [AB.cx, AB.cy + 30])]) : null),
      toque(t, x, y) {
        sobre = [x, y];
        if (fase === 1) return void a.toque(t, x, y);
        if (fase) return;
        if (t === 'down') { const s = y < AB.cy ? 0 : 1; if (Math.abs(x - AB.cx) > 46 || Math.abs(y - alvo(s)) > 18) return m.fala('Puxe as setas', AB.cx, AB.cy - 24); na = s; y0 = y; p0 = puxa[s]; mao.solta(x, y); m.som('encosta'); } else if (t === 'move' && na >= 0) mao.vai(x, y); else if (t !== 'move') na = -1;
      },
      update(dt) {
        if (fase === 0) {
          if (na >= 0) { mao.update(dt); m.reacao.sente({ vel: mao.vel, desvio: 0, boa: 60, folga: 99 }, dt); const v = lim(p0 + ((na ? 1 : -1) * (mao.y - y0)) / 24, 0, 1); if (Math.floor(v * 6) > Math.floor(puxa[na] * 6)) m.som('estica'); puxa[na] = Math.max(puxa[na], v); if (puxa[na] >= 1) na = -1; }
          const s = (puxa[0] + puxa[1]) / 2; M.a = 0.22 + 0.4 * s; M.b = 0.32 * s;
          if (s >= 1) { fase = 1; M.afastSolto = a; m.som('bom'); }
        } else if (fase === 1) a.update(dt);
        else if (!pronto) { abre += dt / 0.9; const k = Math.min(1, abre); if (Math.floor(k * 7) > Math.floor((k - dt / 0.9) * 7)) m.som('catraca'); M.afast = k; M.a = 0.62 + 0.38 * k; M.b = 0.32 + 0.68 * k; if (k >= 1) { pronto = true; M.afastSolto = null; m.conclui({ precisao: 1 }); } }
      },
      draw(g, t) { if (fase) return; for (const s of [0, 1]) { if (puxa[s] >= 1) continue; const d = s ? 1 : -1, [x, y] = m.px(AB.cx, alvo(s) + d * (3 + Math.sin(t * 6) * 2)), z = Math.max(2, Math.round(m.Z * 2)); for (const [e, c] of [[z + 2, '#4a1a24'], [z, '#ffffff']]) for (let i = 0; i < 5; i++) { const w = (5 - i) * z; R(g, x - w / 2 - (e > z ? 1 : 0), y + d * i * z - (e > z ? 1 : 0), w + (e > z ? 2 : 0), e, c); } } },
    };
  };

  /* ================================================================ 7 · LIMPEZA: tirar as lascas sem encostar no osso; depois o soro */
  E.limpeza = function (m) {
    const M = m.mundo, mao = new E.Mao(), CUBA = [206, 139]; let pega = null, sobre = null, fase = 0, toques = 0, ja = 0, jato = false, gota = 0, fim = false, off = [0, 0];
    M.cuba = CUBA; M.lascas = [[150, 87, 0], [172, 87, 1], [176, 66, 0], [126, 88, 1], [138, 111, 0]].map(([x, y, k]) => ({ x, y, cx: x, cy: y, k, fora: false, treme: 0 }));
    M.sujo = Array.from({ length: 14 }, (_, i) => ({ x: 112 + ((i * 37) % 84), y: 66 + ((i * 23) % 44), v: 1 })).filter((s) => Campo.dentro(s.x, s.y, 0.85));
    // a ponta encosta em osso? (as partes firmes e os pedaços soltos, dentro da abertura)
    const bate = (x, y) => { if (!Campo.dentro(x, y, 1)) return false; for (const i of [0, 1]) { if (Math.abs(x - AB.cx) > 18 && Math.abs(y - Campo.costelaY(i, x)) < 5.2) return true; const p = M.pecas[i], c = Math.cos(p.giro), s = Math.sin(p.giro), dx = x - AB.cx - p.dx, dy = y - Campo.costelaY(i, AB.cx) - p.dy; if (Math.abs(dx * c + dy * s) < 18 && Math.abs(-dx * s + dy * c) < 5.2) return true; } return false; };
    const solta = () => { if (pega) { pega.x = pega.cx; pega.y = pega.cy; pega = null; } };
    return {
      get ferramenta() { return fase ? 'seringa' : 'pinca'; }, mao, larga() { solta(); jato = false; }, ponta: () => (fim ? null : pega ? [mao.x, mao.y] : sobre), get progresso() { return M.lascas.filter((l) => l.fora).length / M.lascas.length; },
      get faz() { return fase ? 'Segure para lavar com soro.' : null; },
      dica() { if (fase) return jato || M.sujo.some((s) => s.v < 1) ? null : [0, 0, reta([118, 88], [190, 88])]; const l = M.lascas.find((q) => !q.fora); return pega || M.lascas.some((q) => q.fora) || !l ? null : [0, 0, [...reta([150, 87], [207, 90]), ...reta([207, 90], [208, 132])]]; },
      toque(t, x, y) {
        sobre = [x, y]; if (fim) return;
        if (fase) { if (t === 'down') { jato = true; mao.solta(x, y); } else if (t === 'move') mao.vai(x, y); else jato = false; return; }
        if (t === 'down') { let d = 10; for (const l of M.lascas) { const q = l.fora ? 99 : dist(l.x - x, l.y - y); if (q < d) { d = q; pega = l; } } if (pega) { off = [pega.x - x, pega.y - y]; mao.solta(pega.x, pega.y); m.som('pinca'); } } else if (t === 'move' && pega) mao.vai(x + off[0], y + off[1]);
        else if (t !== 'move' && pega) { if (dist(mao.x - CUBA[0], mao.y - CUBA[1]) < 20) this.guarda(); else solta(); }
      },
      guarda() { const l = pega; pega = null; l.fora = true; l.x = CUBA[0] - 10 + ((M.lascas.indexOf(l) * 5) % 21); l.y = CUBA[1]; m.som('plim'); m.faisca(CUBA[0], CUBA[1] - 4, '#ffffff', 6); if (M.lascas.every((q) => q.fora)) { fase = 1; m.som('bom'); } },
      update(dt) {
        ja -= dt; for (const l of M.lascas) l.treme = Math.max(0, l.treme - dt);
        if (fim) return;
        if (fase === 0 && pega) {
          const ax = mao.x, ay = mao.y; mao.update(dt); m.reacao.sente({ vel: mao.vel, desvio: 0, boa: 95, folga: 99 }, dt);
          if (ja <= 0) { const u = this.u || [ax, ay], n = Math.max(1, Math.ceil(dist(ax - u[0], ay - u[1]) / 2)); for (let k = 1; k <= n; k++) if (bate(u[0] + ((ax - u[0]) * k) / n, u[1] + ((ay - u[1]) * k) / n)) { const l = pega; toques++; ja = 0.5; m.som('bzz'); m.fala('Encostou!', ax, ay - 10, '#ff9a78'); m.reacao.sobe(C().bate); l.treme = 0.4; M.choque = 0.3; solta(); break; } }
          if (pega) { pega.x = mao.x; pega.y = mao.y; this.u = [mao.x, mao.y]; if (dist(mao.x - CUBA[0], mao.y - CUBA[1]) < 13) this.guarda(); } else this.u = null;
        } else this.u = null;
        if (fase === 1 && jato) {
          mao.update(dt); m.reacao.sente({ vel: mao.vel, desvio: 0, boa: 160, folga: 99 }, dt);
          if ((gota -= dt) <= 0) { gota = 0.05; m.som('agua'); m.faisca(mao.x + (Math.random() - 0.5) * 8, mao.y + 2, Math.random() < 0.5 ? '#aee3f7' : '#ffffff', 2); }
          for (const s of M.sujo) if (s.v > 0 && dist(s.x - mao.x, s.y - mao.y) < 15) s.v -= dt * 3.2;
          if (M.sujo.every((s) => s.v <= 0)) { fim = true; jato = false; M.sujo = []; m.conclui({ precisao: lim(1 - toques * 0.12, 0, 1) }); }
        }
      },
      draw() {},
    };
    function C() { return CFG.LIMPEZA; }
  };

  /* ================================================================ 8 · REDUÇÃO: levar cada pedaço ao lugar e girar até encaixar */
  E.reducao = function (m) {
    const M = m.mundo, mao = new E.Mao(); M.cuba = null; M.lascas = []; let qual = -1, modo = '', off = [0, 0], sobre = null, giroDe = 0, toques = 0, fim = false;
    const cen = (i) => [AB.cx + M.pecas[i].dx, Campo.costelaY(i, AB.cx) + M.pecas[i].dy], alca = (i) => { const [x, y] = cen(i), s = i ? -1 : 1, p = M.pecas[i]; return [x + s * Math.cos(p.giro) * 28, y + s * Math.sin(p.giro) * 28]; };
    const livre = () => M.pecas.findIndex((p) => !p.ok);
    return {
      get ferramenta() { return 'mao'; }, mao, larga() { qual = -1; }, ponta: () => (fim ? null : sobre), get progresso() { return M.pecas.filter((p) => p.ok).length / 2; },
      dica() { const i = livre(); return qual >= 0 || i || toques ? null : [0, 0, reta(cen(0), [AB.cx, Campo.costelaY(0, AB.cx)])]; },
      toque(t, x, y) {
        sobre = [x, y]; if (fim) return;
        if (t === 'down') {
          let b = 1e9; M.pecas.forEach((p, i) => { if (p.ok) return; const a = alca(i), c = cen(i), da = dist(x - a[0], y - a[1]), dc = dist((x - c[0]) / 1.8, y - c[1]); if (da < 9 && da < b) { b = da; qual = i; modo = 'gira'; } if (dc < 10 && dc < b) { b = dc; qual = i; modo = 'leva'; } });
          if (qual >= 0) { toques++; const c = cen(qual); off = [c[0] - x, c[1] - y]; giroDe = M.pecas[qual].giro - Math.atan2(y - c[1], x - c[0]); if (modo === 'leva') mao.solta(c[0], c[1]); else mao.solta(x, y); m.som('pega'); }
        } else if (t === 'move' && qual >= 0) { if (modo === 'leva') mao.vai(x + off[0], y + off[1]); else mao.vai(x, y); } else if (t !== 'move') qual = -1;
      },
      update(dt) {
        if (qual < 0 || fim) return;
        mao.update(dt); m.reacao.sente({ vel: mao.vel, desvio: 0, boa: 75, folga: 99 }, dt); const i = qual, p = M.pecas[i];
        if (modo === 'leva') { p.dx = lim(mao.x - AB.cx, -30, 30); p.dy = lim(mao.y - Campo.costelaY(i, AB.cx), -24, 24); } else { const c = cen(i); let a = giroDe + Math.atan2(mao.y - c[1], mao.x - c[0]); while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; p.giro = lim(a, -1.2, 1.2); }
        if (dist(p.dx, p.dy) < 3.6 && Math.abs(p.giro) < 0.13) { p.dx = p.dy = p.giro = 0; p.ok = true; qual = -1; m.som('clack'); m.tremer(0.12); m.faisca(AB.cx - 18, Campo.costelaY(i, AB.cx), '#fff0a6', 9); m.faisca(AB.cx + 18, Campo.costelaY(i, AB.cx), '#fff0a6', 9); m.fala('Clack!', AB.cx, Campo.costelaY(i, AB.cx) - 12, '#f6c443'); if (M.pecas.every((q) => q.ok)) { fim = true; m.conclui({ precisao: 1 - Math.max(0, toques - 6) * 0.04 }); } }
      },
      draw(g, t) {
        M.pecas.forEach((p, i) => {
          if (p.ok) return;
          // a sombra do lugar certo
          for (let k = -17; k <= 17; k += 4) for (const s of [-1, 1]) { const [x, y] = m.px(AB.cx + k, Campo.costelaY(i, AB.cx) + s * 6); R(g, x, y, 2, 2, '#b2e878'); }
          const a = alca(i), c = cen(i), [x, y] = m.px(a[0], a[1]), r = Math.round((4.4 + (modo !== 'gira' ? Math.sin(t * 6) * 0.6 : 0)) * m.Z), torto = Math.abs(p.giro) > 0.13; Campo.risco(g, m.px(c[0] + (a[0] - c[0]) * 0.64, c[1] + (a[1] - c[1]) * 0.64), [x, y], '#ffffff', 1);
          DL.Bio.disco(g, x, y, r + 1, '#2a1a20'); DL.Bio.disco(g, x, y, r, torto ? '#f6c443' : '#b2e878'); DL.Bio.anel(g, x, y, Math.max(2, r - 3), '#2a1a20', 1); R(g, x + r - 5, y - 3, 3, 3, '#2a1a20');
        });
      },
    };
  };

  /* ================================================================ 9 · FIXAÇÃO: placas de titânio; segurar e soltar no verde */
  E.fixacao = function (m) {
    const M = m.mundo, F0 = CFG.FIXACAO, furo = Campo.furo;
    let fase = 0, forca = 0, aperta = false, sobre = null, somT = 0, certo = 0, erros = 0, fim = false; M.cuba = null; M.lascas = []; M.placas = [false, false]; M.paraf = [0, 0, 0, 0];
    const nova = (i) => new E.Arrasta(m, { x: 164, y: 139, ax: AB.cx, ay: Campo.costelaY(i, AB.cx), ima: 8, pega: 26, encaixou() { M.placas[i] = true; m.som('metal'); m.faisca(AB.cx, this.ay, '#d3e0ec', 10); if (i) { M.placaSolta = null; fase = 1; m.reacao.jeito = 'vibra'; } else a = M.placaSolta = nova(1); } });
    let a = (M.placaSolta = nova(0)); const vez = () => M.paraf.findIndex((p) => p < 1);
    const solta = () => {
      if (!aperta) return; aperta = false; const k = vez(), [x, y] = furo(k);
      if (forca >= F0.verde[0] && forca <= F0.verde[1]) { M.paraf[k] = 1; certo++; m.som('trava'); m.fala('Firme!', x, y - 11, '#b2e878'); m.faisca(x, y, '#b2e878', 10); if (vez() < 0) { fim = true; m.conclui({ precisao: lim(1 - erros * 0.14, 0, 1) }); } } else { M.paraf[k] = 0.4; if (forca > 12) { erros++; m.fala('Faltou aperto', x, y - 11, '#f6c443'); m.som('calma'); } }
      forca = 0;
    };
    return {
      get ferramenta() { return fase ? 'furadeira' : 'mao'; }, larga() { if (aperta) { aperta = false; forca = 0; } a.larga(); }, mao: a.mao, ponta() { if (fim) return null; if (aperta) { const p = furo(vez()), v = Math.floor(performance.now() / 33) % 2; return [p[0] + (v ? 0.5 : -0.5), p[1]]; } return sobre; }, get progresso() { return certo / 4; }, get forca() { return forca; },
      get faz() { return fase ? null : 'Arraste a placa até a costela.'; },
      dica() { if (!fase) return a.na ? null : [0, 0, reta([a.casaX, a.casaY], [a.ax, a.ay])]; if (certo || aperta || erros) return null; const p = furo(0); return [0, 0, reta([p[0], p[1]], [p[0] + 1, p[1]])]; },
      toque(t, x, y) {
        sobre = [x, y]; if (fim) return;
        if (!fase) return void a.toque(t, x, y);
        if (t === 'down') { const k = vez(); let q = -1, b = 12; for (let i = 0; i < 4; i++) { const p = furo(i), d = dist(p[0] - x, p[1] - y); if (d < b) { b = d; q = i; } } if (q === k) { aperta = true; forca = 0; M.paraf[k] = 0.4; } else { const p = furo(k); if (q >= 0) erros += 0.5; m.fala(q >= 0 ? 'Primeiro o ' + (k + 1) : 'Segure no ' + (k + 1), p[0], p[1] - 12, '#f6c443'); } } else if (t !== 'move') solta();
      },
      update(dt) {
        if (!fase) return void a.update(dt); if (!aperta) return;
        m.reacao.contato = 0.15; forca += dt * (F0.ritmo + forca * F0.acelera); if ((somT -= dt) <= 0) { somT = 0.06; m.som('broca', forca / 100); }
        if (forca > F0.verde[1]) m.reacao.sobe(F0.vermelho * dt);
        if (forca >= 100) { const p = furo(vez()); aperta = false; forca = 0; erros++; M.paraf[vez()] = 0; m.som('espana'); m.fala('Apertou demais!', p[0], p[1] - 12, '#ff9a78'); m.reacao.sobe(F0.espanou); m.faisca(p[0], p[1], '#f6c443', 14); }
      },
      draw(g, t) {
        if (!fase || fim) return; const k = vez();
        for (let i = 0; i < 4; i++) { if (M.paraf[i] >= 1) continue; const p = furo(i), [x, y] = m.px(p[0], p[1]), on = i === k; if (on && !aperta) DL.Bio.anel(g, x, y, Math.round((6.5 + Math.sin(t * 6)) * m.Z), '#f6c443', 2); DL.MG.escreve(g, String(i + 1), x, y + Math.round((p[2] ? 7 : -7) * m.Z) - (p[2] ? 0 : 7), on ? '#f6c443' : '#ffffff', { alinha: 'c', contorno: '#2a1a20' }); }
        if (aperta) { // o medidor de torque
          const [x, y] = m.px(AB.cx, AB.cy), w = Math.round(86 * m.Z), x0 = x - w / 2, h = 11, y0 = y - 5, v = F0.verde; R(g, x0 - 2, y0 - 2, w + 4, h + 4, '#141018'); R(g, x0, y0, w, h, '#4a5568'); R(g, x0 + (w * v[0]) / 100, y0, (w * (v[1] - v[0])) / 100, h, '#55b552'); R(g, x0 + (w * v[1]) / 100, y0, (w * (100 - v[1])) / 100, h, '#c23a3a'); R(g, x0, y0, w, 2, 'rgba(255,255,255,0.25)'); const q = Math.round(x0 + (w * forca) / 100); R(g, q - 2, y0 - 4, 5, h + 8, '#141018'); R(g, q - 1, y0 - 3, 3, h + 6, '#ffffff');
        }
      },
    };
  };

  /* ================================================================ 10 · FECHAMENTO: o dreno, depois a costura em zigue-zague no ritmo */
  E.fechamento = function (m) {
    const M = m.mundo, F0 = CFG.COSTURA, L = Campo.linha; let fase = 0, sobre = null, na = false, t0 = 0, bons = 0, total = 0, fecha = 0, fim = false, ult = null, bolha = 0;
    const a = new E.Arrasta(m, { x: 170, y: 126, ax: 203, ay: 112, ima: 8, pega: 26, encaixou() { M.dreno = [203, 112]; M.drenoSolto = null; m.som('dreno'); fase = 1; fecha = 1; bolha = 1.6; } }); M.drenoSolto = a;
    const PM = Array.from({ length: 6 }, (_, i) => [126 + i * 11.4, AB.cy + (i % 2 ? 9 : -9)]), PP = Array.from({ length: 8 }, (_, i) => { const p = L[Math.round(((i + 0.5) / 8) * (L.length - 1))]; return [p[0], p[1] + (i % 2 ? 7 : -7)]; });
    const P = () => (fase === 1 ? PM : PP), feitos = () => (fase === 1 ? M.pontosM : M.pontosP);
    function passa(x, y) {
      if (fase < 1 || fecha > 0 || fim) return; const l = feitos(), p = P()[l.length]; if (!p || dist(p[0] - x, p[1] - y) > F0.raio) return;
      const dt = t0; l.push(p); t0 = 0; total++; const primeiro = l.length === 1, bom = primeiro || Math.abs(dt - F0.batida) < F0.janela;
      if (bom) { bons++; m.som('ponto', l.length); if (!primeiro) m.fala('No ritmo!', p[0], p[1] - 10, '#b2e878'); } else { m.som('encosta'); if (dt < F0.batida - F0.janela) { m.fala('Calma...', p[0], p[1] - 10, '#f6c443'); m.reacao.sobe(F0.pressa); } }
      m.faisca(p[0], p[1], '#ffffff', 4);
      if (l.length === P().length) { if (fase === 1) { fase = 2; fecha = 1; m.som('bom'); } else { fim = true; fecha = 1; M.costurado = true; m.conclui({ precisao: lim(0.35 + 0.7 * (bons / total), 0, 1) }); } }
    }
    return {
      get ferramenta() { return fase ? 'agulha' : 'mao'; }, mao: a.mao, larga() { na = false; a.larga(); }, ponta: () => (fim ? null : sobre), get progresso() { return total / 14; },
      get faz() { return fase ? (fase === 1 ? 'Costure o músculo: ponto a ponto, no ritmo.' : 'Agora a pele: em cima, embaixo, no ritmo.') : 'Ponha o dreno no furinho.'; },
      dica: () => (!fase ? (a.na ? null : [0, 0, reta([a.casaX, a.casaY], [a.ax, a.ay])]) : total || fecha > 0 ? null : [0, 0, [...reta(PM[0], PM[1]), ...reta(PM[1], PM[2]), ...reta(PM[2], PM[3])]]),
      toque(t, x, y) { const antes = sobre; sobre = [x, y]; if (!fase) return void a.toque(t, x, y); if (t === 'down') { na = true; ult = [x, y]; passa(x, y); } else if (t === 'move' && na) { const u = ult || antes || [x, y], n = Math.max(1, Math.ceil(dist(x - u[0], y - u[1]) / 3)); for (let k = 1; k <= n; k++) passa(u[0] + ((x - u[0]) * k) / n, u[1] + ((y - u[1]) * k) / n); ult = [x, y]; } else if (t !== 'move') na = false; },
      update(dt) {
        if (!fase) return void a.update(dt); t0 += dt;
        if (bolha > 0) { bolha -= dt; if (Math.random() < dt * 14) m.faisca(221, 144, '#d5f3fb', 1); }
        if (fecha > 0) { fecha = Math.max(0, fecha - dt / 0.7); const k = 1 - fecha; if (fase === 1) { M.afast = null; M.a = 1 - 0.35 * k; M.b = 1 - 0.55 * k; } else if (!fim) { M.b = 0; M.a = 0.5 - 0.22 * k; } else M.a = 0.28 * fecha; if (!fecha) t0 = 0; } else if (fase === 1) M.b = 0.45 * (1 - M.pontosM.length / 6); else if (!fim) M.a = 0.28 * (1 - (M.pontosP.length / 8) * 0.8);
      },
      draw(g, t) {
        if (!fase) { const [x, y] = m.px(203, 112); DL.Bio.anel(g, x, y, Math.round((5 + Math.sin(t * 6)) * m.Z), '#ffffff', 2); DL.Bio.disco(g, x, y, Math.round(1.8 * m.Z), '#8f3148'); return; }
        if (fim || fecha > 0) return; const l = feitos(), pts = P();
        pts.forEach((p, i) => { if (i < l.length) return; const [x, y] = m.px(p[0], p[1]), on = i === l.length; DL.Bio.disco(g, x, y, Math.round((on ? 3 : 1.8) * m.Z), '#2a1a20'); DL.Bio.disco(g, x, y, Math.round((on ? 2.1 : 1.1) * m.Z), on ? '#f6c443' : '#ffffff'); if (on && i) { const k = t0 / F0.batida, r = Math.round((3 + 11 * Math.max(0, 1 - k)) * m.Z); DL.Bio.anel(g, x, y, r, Math.abs(t0 - F0.batida) < F0.janela ? '#b2e878' : '#ffffff', 2); } });
        if (l.length && sobre && na) Campo.risco(g, m.px(...l[l.length - 1]), m.px(...sobre), '#3a5fd0', 1);
      },
    };
  };

  /* ================================================================ 11 · CURATIVO E ACORDAR: colar, tirar a máscara na janelinha, e... */
  E.curativo = function (m) {
    const M = m.mundo; let fase = 0, sobre = null, t = 0, puxa = null, de = [0, 0]; M.tirando = [0, 0];
    const alvo = [156, 87], a = new E.Arrasta(m, { x: 182, y: 136, ax: alvo[0], ay: alvo[1], ima: 10, pega: 40, encaixou() { M.curativo = alvo; M.curativoSolto = null; m.som('cola'); m.faisca(alvo[0], alvo[1], '#ffffff', 14); fase = 1; m.tiraPano(); } }); M.curativoSolto = a;
    return {
      get ferramenta() { return 'mao'; }, mao: a.mao, larga() { a.larga(); puxa = null; }, ponta: () => (fase ? null : sobre), progresso: 0,
      get faz() { return ['Cole o curativo em cima dos pontos.', 'Na janelinha: puxe a máscara dele.', 'Ele está acordando...', 'Lambida de agradecimento!'][fase]; },
      dica: () => (fase || a.na ? null : [0, 0, reta([a.casaX, a.casaY], alvo)]),
      // a mãozinha na janela do rosto (coordenadas da cabeça)
      dicaRosto: () => (fase === 1 && !puxa ? reta([0, 18], [34, 52]) : null),
      toque(tp, x, y) { sobre = [x, y]; if (!fase) a.toque(tp, x, y); },
      toqueRosto(tp, x, y) { if (fase !== 1) return; if (tp === 'down' && dist(x, y - 15) < 34) { puxa = [x, y]; de = M.tirando.slice(); m.som('pega'); } else if (tp === 'move' && puxa) M.tirando = [de[0] + x - puxa[0], de[1] + y - puxa[1]]; else if (tp !== 'move') puxa = null; },
      // o que o rosto faz nesta etapa
      pose(p) {
        if (fase < 1) return p; const k = p.mascara; k.dx = M.tirando[0]; k.dy = M.tirando[1]; k.giro = M.tirando[0] * 0.012; if (fase === 1) return p;
        p.bolha = 0; k.v = t < 0.35 ? 1 : 0; k.dx = M.tirando[0] * (1 + t * 4); k.dy = M.tirando[1] * (1 + t * 4); p.cone = t > 1.5 ? 1 : 0;
        const abre = (q, v, ox) => { q.ab = v; q.ox = ox; q.pup = 0.9; }; // grogue: um olho de cada vez, vesgo
        if (t < 0.9) { abre(p.olhoE, 0, 0); abre(p.olhoD, 0, 0); p.boca = t > 0.5 ? 'bocejo' : 'sono'; p.sobE = p.sobD = 1; } else if (t < 1.5) { abre(p.olhoE, 0.35, 0.8); abre(p.olhoD, 0, 0); p.giro = -0.12; p.sobE = 1; } else if (t < 2.5) { const z = Math.sin(t * 5); abre(p.olhoE, 0.5, 0.9); abre(p.olhoD, 0.7, -0.9); p.giro = z * 0.1; p.lingua = 1; p.boca = 'sorriso'; } else { abre(p.olhoE, 1, 0); abre(p.olhoD, 1, 0); p.olhoE.pup = p.olhoD.pup = 1; p.boca = 'sorriso'; p.lingua = 1; p.sobE = p.sobD = 0.8; if (fase === 3) { const f = (t - 3) % 0.62; p.lambe = f < 0.42 ? { k: f / 0.42, s: Math.floor((t - 3) / 0.62) % 2 ? 1 : -1 } : 0; p.olhoE.ab = p.olhoD.ab = p.lambe ? 0 : 1; } }
        return p;
      },
      update(dt) {
        a.update(dt);
        if (fase === 1) { if (!puxa) { M.tirando = [M.tirando[0] * 0.86, M.tirando[1] * 0.86]; } if (dist(M.tirando[0], M.tirando[1]) > 36) { fase = 2; t = 0; puxa = null; m.som('plop'); m.acorda(); } }
        if (fase >= 2) { const b = t; t += dt; if (b < 0.5 && t >= 0.5) m.som('boceja'); if (b < 1.5 && t >= 1.5) m.som('cone'); if (b < 2.5 && t >= 2.5) m.som('latido'); if (b < 3 && t >= 3) fase = 3; if (fase === 3 && Math.floor((t - 3) / 0.62) > Math.floor((b - 3) / 0.62) && t < 5.2) m.lambe(); if (b < 3 && t >= 3) m.lambe(); if (b < 5.2 && t >= 5.2) m.conclui({ precisao: 1 }); }
      },
      draw() {},
    };
  };
})();
