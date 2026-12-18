/* Trivento Experience — AGRONOMIA · a etapa APLICAR (protótipo da etapa C): o pulverizador em tempo real, visto de cima.

   O GESTO: segure o dedo (ou o mouse) À FRENTE da máquina, na faixa dela. A máquina anda para lá e o bico liga enquanto você
   segura; quanto mais à frente o dedo, mais rápido. Soltou, ela para e o bico desliga. ▲ ▼ (ou E / Q) sobem e descem a barra.
   No teclado: segure ↑ (ou W, ou espaço) para andar na velocidade certa; com Shift, rápido demais.

   O QUE CONTA (todos os números em Agro.CFG.APLICAR):
     · a dose de cada pedacinho do talhão = quanto tempo o leque ficou em cima dele. Devagar demais (ou parado com o bico
       ligado) = excesso; rápido demais = falha. Barra baixa = os leques não se encontram: listras de falha.
     · a DERIVA: com vento acima de 3 km/h, parte das gotas voa a favor do vento (mais com a barra alta e nas rajadas).
       O que sai do talhão é desperdício; o que chega no rio, na colmeia ou na horta do vizinho conta separado.
     · o COMBO: cada trecho da passada feito na velocidade, na altura e sem deriva forte soma 1.
   Nada trava: errou, a máquina segue; o resultado e o susto das abelhas mostram o que aconteceu. */
(function () {
  'use strict';
  const DL = window.DL, Agro = DL.Agro, Bio = DL.Bio, Arte = Agro.Arte, Bichos = Agro.Bichos;
  const R = Bio.R, COR = Bio.COR, clamp = Bio.clamp, larg = Bio.larg;
  const escreve = (g, s, x, y, cor, o) => DL.MG.escreve(g, s, x, y, cor, o);
  const sorte = (a, b) => a + Math.random() * (b - a);

  Agro.Etapas.aplicar = function (c) {
    const A = c.CFG.APLICAR, TR = c.CFG.REACAO.TRANCO, T = c.T, rod = c.op.rodada, op = c.op;
    const FX = A.FAIXAS, COLS = FX * A.BICOS * 4, ROWS = A.LINHAS, dose = new Float32Array(COLS * ROWS);
    const produto = c.D.PRODUTOS[op.produto || T.certo];
    const dir = rod.dir || 1, vBoa = A.VEL_BOA / A.KMH, vMax = A.VEL_MAX / A.KMH;
    // o estado
    const s = {
      passe: 0, p: 0, v: 0, altura: A.ALTURA.cm, manobra: -1, fim: false, t: 0,
      dedo: null, anda: false, rapido: false, bico: false,
      vento: rod.vento, rajada: { prox: sorte(2.5, 5), ini: 0, dura: 0, amp: 0 },
      gotas: [], acc: 0, total: 0, perdido: 0, fora: 0, rio: 0, vizinho: 0, colmeia: 0,
      combo: 0, maxCombo: 0, trecho: { i: 0, t: 0, bico: 0, vel: 0, ruim: '' }, avisoT: {}, parado: 0,
      pragas: [], joaninhas: [], abelhas: [], mortas: 0, perdidas: 0, molhadas: 0, sujo: true, ultimaLinha: null,
    };
    // os bichos espalhados no talhão (em frações do talhão)
    for (let i = 0; i < A.PRAGAS; i++) s.pragas.push({ x: sorte(0.04, 0.96), y: sorte(0.08, 0.92), anjo: -1, vira: Math.random() < 0.5, f: Math.random() * 6 });
    for (let i = 0; i < A.JOANINHAS; i++) s.joaninhas.push({ x: sorte(0.08, 0.92), y: sorte(0.1, 0.9), molhou: false, anjo: -1, f: Math.random() * 6 });
    if (T.perto.colmeia) for (let i = 0; i < A.ABELHAS; i++) s.abelhas.push({ x: 0.84 + sorte(-0.04, 0.04), y: 0.2 + sorte(-0.05, 0.05), ax: 0, ay: 0, prox: 0, fuga: 0, t: Math.random() * 9, frio: 0 });

    /* ---------------- a geometria (px da cena) */
    const esc = (h) => Math.max(0.5, Math.round((h / 150) * 4) / 4);
    const geo = () => {
      const w = c.w(), h = c.h(), G = Arte.geometria(w, h, T.perto), fw = (G.x1 - G.x0) / FX;
      return Object.assign(G, { fw, e: esc(h), colmeia: [Math.round((G.x1 + Math.min(G.rio, w)) / 2), Math.round(h * 0.18)] });
    };
    const sobe = (i) => i % 2 === 0;                    // passadas pares sobem (de baixo para cima)
    // a máquina entra um pouco antes do talhão e só termina quando a BARRA (que vem atrás dela) sai do outro lado
    const curso = (G) => { const ini = G.h * 0.02, fim = 26 * G.e + 4; return { ini, L: G.h + ini + fim }; };
    function maquina(G) {
      const h = G.h, xi = G.x0 + (s.passe + 0.5) * G.fw, C = curso(G), ya = (k) => (sobe(s.passe) ? h + C.ini - k * C.L : -C.ini + k * C.L);
      if (s.manobra >= 0) {
        const k = clamp(s.manobra / A.MANOBRA, 0, 1), x2 = G.x0 + (s.passe + 1.5) * G.fw, m = (1 - Math.cos(k * Math.PI)) / 2;
        const y = ya(1) + (sobe(s.passe) ? -1 : 1) * Math.sin(k * Math.PI) * G.fw * 0.45;
        return { x: xi + (x2 - xi) * m, y, giro: (sobe(s.passe) ? 0 : Math.PI) + k * Math.PI, desce: k > 0.5 ? sobe(s.passe) : !sobe(s.passe) };
      }
      return { x: xi, y: ya(s.p), giro: sobe(s.passe) ? 0 : Math.PI, desce: !sobe(s.passe) };
    }
    const barraY = (G, m) => m.y + (m.desce ? -1 : 1) * 26 * G.e;      // a barra fica atrás da máquina
    const kmh = () => s.v * A.KMH;
    const alt = () => s.altura / A.ALTURA.cm;                          // 1 = a altura certa

    /* ---------------- o vento (base que ondula + rajadas) */
    function vento(dt) {
      const V = A.VENTO, r = s.rajada;
      if (T.rajada > 0 && s.t >= r.prox && !r.dura) { r.ini = s.t; r.dura = sorte(V.rajadaDura[0], V.rajadaDura[1]); r.amp = T.rajada * sorte(0.7, 1); }
      let raj = 0;
      if (r.dura) { const k = (s.t - r.ini) / r.dura; raj = k < 0.2 ? k / 0.2 : k > 0.8 ? (1 - k) / 0.2 : 1; if (k >= 1) { r.dura = 0; r.prox = s.t + sorte(V.rajadaCada[0], V.rajadaCada[1]); raj = 0; } }
      s.vento = Math.max(0, rod.vento + Math.sin(s.t * 0.45) * V.onda + raj * r.amp);
      s.vemRajada = T.rajada > 0 && !r.dura && r.prox - s.t < V.aviso;
      void dt;
    }
    const deriva = () => { const D = A.DERIVA; return Math.min(D.max, D.k * Math.max(0, s.vento - D.de) * alt() * alt()); };

    /* ---------------- a dose: o leque de cada bico (platô + rampa; na altura certa os leques se completam) */
    let perfil = null, perfilA = 0;
    function leque() {
      const a = alt(); if (perfil && perfilA === a) return perfil;
      const L = A.BICOS * 4, m = 12, arr = new Float32Array(L + 2 * m), pl = 0.3 * a, ra = 0.4 * a;
      for (let k = 0; k < arr.length; k++) {
        let v = 0; const x = (k - m + 0.5) / 4;
        for (let j = 0; j < A.BICOS; j++) { const d = Math.abs(x - (j + 0.5)); v += d <= pl ? 1 : d >= pl + ra ? 0 : (pl + ra - d) / ra; }
        arr[k] = v / a;
      }
      perfilA = a; return (perfil = { arr, m });
    }
    function deposita(G, m, dt) {
      const row = Math.floor((barraY(G, m) / G.h) * ROWS);
      const ant = s.ultimaLinha == null ? row : s.ultimaLinha, a0 = Math.max(0, Math.min(ant, row)), a1 = Math.min(ROWS - 1, Math.max(ant, row));
      s.ultimaLinha = row;
      if (a1 < 0 || a0 > ROWS - 1) return;
      const f = deriva(), total = ROWS * vBoa * dt, fica = total * (1 - f), n = a1 - a0 + 1, P = leque(), c0 = s.passe * A.BICOS * 4 - P.m;
      for (let r = a0; r <= a1; r++) for (let k = 0; k < P.arr.length; k++) { const col = c0 + k; if (col >= 0 && col < COLS && P.arr[k]) dose[r * COLS + col] += (P.arr[k] * fica) / n; }
      s.total += total; s.perdido += total * f; s.sujo = true;
      // as gotas que voam (cada uma leva um pouquinho da calda perdida)
      s.acc += f * dt * 60;
      while (s.acc >= 1) {
        s.acc -= 1;
        const bx = m.x + sorte(-0.5, 0.5) * G.fw, by = barraY(G, m) + sorte(-3, 3);
        s.gotas.push({ x: bx, y: by, vx: dir * s.vento * A.DERIVA.alcance * G.w * sorte(0.5, 1.2), vy: sorte(-8, 8), vida: sorte(1.4, 2.6), m: (ROWS * vBoa) / 60, bate: false });
      }
    }
    // a gota que acaba: para onde foi
    function pousa(G, q) {
      const m = q.m;
      if (q.x > G.x1 || q.x < G.x0) s.fora += m;
      if (q.x >= G.rio) s.rio += m;
      if (G.viz && q.x <= G.viz) s.vizinho += m;
    }

    /* ---------------- os avisos (cada um com seu tempo, para não piscar) */
    function avisa(chave, texto, cor, x, y) {
      if (s.t - (s.avisoT[chave] || -9) < 1.4) return;
      s.avisoT[chave] = s.t; c.fala(texto, x, y, cor);
    }

    /* ---------------- o combo: a passada em 10 trechos */
    function trecho(G, m) {
      const tr = s.trecho, i = Math.min(A.COMBO - 1, Math.floor(s.p * A.COMBO));
      if (i === tr.i) return;
      const bom = tr.t > 0 && tr.bico / tr.t > 0.8 && !tr.ruim;
      if (tr.t > 0.05) {
        if (bom) { s.combo++; s.maxCombo = Math.max(s.maxCombo, s.combo); if (s.combo >= 2) { c.fala((s.combo >= 6 ? 'Perfeito! ' : '') + 'Combo x' + s.combo, m.x, m.y - 30 * G.e, s.combo >= 6 ? COR.amarelo : COR.verdeC); c.som('plim'); } }
        else if (tr.bico > 0) { if (s.combo >= 2) c.fala('Combo perdido', m.x, m.y - 30 * G.e, '#ff9a78'); s.combo = 0; }
      }
      s.trecho = { i, t: 0, bico: 0, vel: 0, ruim: '' };
    }

    /* ---------------- o fim: a nota da aplicação */
    function termina() {
      s.fim = true; s.bico = false;
      let bom = 0, falha = 0, exc = 0;
      for (let i = 0; i < dose.length; i++) { const d = dose[i]; if (d < A.DOSE.falha) falha++; else if (d > A.DOSE.excesso) exc++; else bom++; }
      const n = dose.length, P = A.PESO, tot = Math.max(1e-6, s.total), foraF = s.fora / tot;
      const r = { cobertura: bom / n, falhas: falha / n, excesso: exc / n, deriva: s.perdido / tot, fora: foraF, rio: s.rio / tot, vizinho: s.vizinho / tot, colmeia: s.colmeia, abelhasMolhadas: s.molhadas, joaninhas: s.perdidas, pragas: s.mortas, pragasTotal: s.pragas.length, combo: s.maxCombo };
      const precisao = clamp((r.cobertura / 0.85) * P.cobertura + (1 - P.cobertura) - foraF * P.deriva - (r.rio + r.vizinho) * 0.8 + Math.min(1, s.maxCombo / (A.COMBO * 2)) * P.combo, 0, 1);
      op.aplicacao = r;
      const erro = foraF > 0.12 ? 'Cuidado com o vento!' : r.falhas > 0.25 ? 'Ficaram falhas!' : r.excesso > 0.2 ? 'Calda demais!' : 'Cuidado!';
      c.conclui({ precisao, erro });
    }

    /* ---------------- os botões da barra (▲ ▼) e o painel */
    // os botões ▲ ▼ ficam no painel da direita (no lugar do medidor de pragas): r = a tela do aparelho, em px da janela
    let botoes = null;
    function botoesDe(r) { const [x, y, w, h] = r, bh = Math.max(14, Math.min(20, Math.floor((h - 8) / 4))); return { sobe: [x + w - 24, y + Math.round(h / 2) - bh - 1, 21, bh], desce: [x + w - 24, y + Math.round(h / 2) + 1, 21, bh] }; }
    // a setinha do vento (a fonte não tem →)
    function seta(g, x, y, d, cor) { R(g, x, y + 3, 7, 1, cor); for (let i = 0; i < 3; i++) R(g, d > 0 ? x + 6 - i : x + i, y + 3 - i, 1, 2 * i + 1, cor); }
    const dentro = (x, y, r) => x >= r[0] && y >= r[1] && x < r[0] + r[2] && y < r[1] + r[3];
    function mudaAltura(d) {
      const H = A.ALTURA, a = clamp(s.altura + d * H.passo, H.min, H.max);
      if (a !== s.altura) { s.altura = a; c.som('tic'); }
    }

    return {
      vista: 'talhao',
      faz: null,
      get estado() { return s; }, dose,                  // (para os testes e a calibragem)
      update(dt) {
        if (s.fim) return;
        const G = geo(); s.t += dt; vento(dt);
        // a manobra no fim da passada
        if (s.manobra >= 0) {
          s.manobra += dt; s.bico = false; s.v = 0;
          if (s.manobra >= A.MANOBRA) { s.manobra = -1; s.passe++; s.p = 0; s.ultimaLinha = null; s.trecho = { i: 0, t: 0, bico: 0, vel: 0, ruim: '' }; }
        } else {
          const m0 = maquina(G);
          let alvo = 0;
          if (s.dedo) { const frente = sobe(s.passe) ? m0.y - s.dedo[1] : s.dedo[1] - m0.y; alvo = clamp((frente / G.h) * A.PUXA, 0, vMax); }
          else if (s.anda) alvo = s.rapido ? vMax * 0.85 : vBoa;
          // perto do fim (o dedo não passa da borda da tela), ela termina a passada sozinha
          if ((s.dedo || s.anda) && (sobe(s.passe) ? m0.y : G.h - m0.y) < G.h * 0.22) alvo = Math.max(alvo, Math.min(s.v, vBoa * 1.1), vBoa * 0.8);
          s.v += (alvo - s.v) * Math.min(1, dt * A.ACELERA);
          if (!s.dedo && !s.anda && s.v < 0.004) s.v = 0;
          s.bico = !!(s.dedo || s.anda);
          s.p += (s.v * dt * G.h) / curso(G).L;
          const m = maquina(G);
          if (s.bico) {
            deposita(G, m, dt);
            const k = kmh(), a = alt(), f = deriva(), tr = s.trecho;
            tr.t += dt; tr.bico += dt;
            // os bichos sentem a pressa e a barra fora da altura (o mesmo sistema do cachorro)
            c.reacao.sente({ vel: k, boa: A.VEL_OK[1], desvio: Math.abs(a - 1), folga: c.CFG.REACAO.SENTE.folga }, dt);
            const hx = m.x, hy = m.y - 34 * G.e;
            if (k < 2) { s.parado += dt; if (s.parado > 0.6) { avisa('parado', 'Parado com o bico ligado!', '#ff9a78', hx, hy); c.tranco(TR.parado * dt); tr.ruim = 'parado'; } }
            else s.parado = 0;
            if (k > A.VEL_OK[1]) { avisa('rapido', 'Rápido demais!', '#ff9a78', hx, hy); tr.ruim = 'rapido'; }
            else if (k > 2 && k < A.VEL_OK[0]) { avisa('devagar', 'Devagar demais', COR.amarelo, hx, hy); tr.ruim = 'devagar'; }
            if (s.altura > A.ALTURA.ok[1]) { avisa('alta', 'Barra alta: deriva!', COR.amarelo, hx, hy); tr.ruim = 'alta'; }
            else if (s.altura < A.ALTURA.ok[0]) { avisa('baixa', 'Barra baixa: falhas!', COR.amarelo, hx, hy); tr.ruim = 'baixa'; }
            if (s.vento > A.VENTO.ideal[1]) { avisa('vento', 'Cuidado com o vento!', '#ff9a78', hx, hy); if (f > 0.25) tr.ruim = 'vento'; }
          } else {
            s.ultimaLinha = null; s.parado = 0; s.trecho.t += dt;
            // soltar o bico na rajada é o certo: o trecho não perde o combo por isso
            if (s.vemRajada || s.vento > A.VENTO.ideal[1]) s.trecho.bico += dt;
          }
          trecho(G, m);
          if (s.p >= 1) { if (s.passe < FX - 1) { s.manobra = 0; c.som('motor'); } else return termina(); }
        }
        // as gotas que voam
        const [cx, cy] = G.colmeia, rc = A.RAIO_ABELHA * G.w;
        for (let i = s.gotas.length - 1; i >= 0; i--) {
          const q = s.gotas[i];
          q.x += q.vx * dt; q.y += q.vy * dt; q.vida -= dt;
          if (T.perto.colmeia && !q.bate && Math.hypot(q.x - cx, q.y - cy) < rc) { q.bate = true; s.colmeia += q.m; c.tranco(TR.deriva * 0.5); avisa('colmeia', 'A deriva chegou na colmeia!', '#ff6b5e', cx, cy - 18); }
          if (q.vida <= 0 || q.x < -10 || q.x > G.w + 10) { pousa(G, q); s.gotas.splice(i, 1); }
        }
        // os bichos do talhão
        const m = maquina(G), by = barraY(G, m), fx = (x) => G.x0 + x * (G.x1 - G.x0);
        const molha = (x, y) => s.bico && Math.abs(x - m.x) < G.fw * 0.55 && Math.abs(y - by) < 8 * G.e;
        for (const q of s.pragas) {
          if (q.anjo >= 0) { q.anjo += dt; continue; }
          const col = Math.floor(q.x * COLS), row = Math.floor(q.y * ROWS);
          if (dose[row * COLS + col] >= A.DOSE.falha) { q.anjo = 0; s.mortas++; c.som('anjo'); }
        }
        for (const q of s.joaninhas) {
          if (q.anjo >= 0) { q.anjo += dt; continue; }
          if (!q.molhou && molha(fx(q.x), q.y * G.h)) {
            q.molhou = true;
            if (produto.poupa) { c.fala('Ufa! Esse me poupa', fx(q.x), q.y * G.h - 10, COR.verdeC); c.tranco(TR.inimigo * 0.25); }
            else { q.anjo = 0; s.perdidas++; c.fala('Joaninha não!', fx(q.x), q.y * G.h - 10, '#ff6b5e'); c.tranco(TR.inimigo); }
          }
        }
        for (const b of s.abelhas) {
          b.t += dt; b.frio = Math.max(0, b.frio - dt);
          if (b.fuga > 0) { b.fuga -= dt; b.x += (0.84 - b.x) * Math.min(1, dt * 3); b.y += (0.18 - b.y) * Math.min(1, dt * 3); continue; }
          if ((b.prox -= dt) <= 0) { b.prox = sorte(1.5, 3.5); const fora = Math.random() < 0.3; b.ax = fora ? sorte(0.62, 0.76) : sorte(0.79, 0.88); b.ay = fora ? sorte(0.1, 0.5) : sorte(0.08, 0.32); }
          b.x += (b.ax - b.x) * dt * 0.6; b.y += (b.ay - b.y) * dt * 0.6;
          const bx = b.x * G.w, byy = b.y * G.h;
          if (!b.frio && s.bico && Math.abs(bx - m.x) < G.fw * 0.55 && Math.abs(byy - by) < 12 * G.e) {
            b.frio = 2.5; b.fuga = 1.6; s.molhadas++; c.tranco(TR.banho); c.som('zumbido'); avisa('abelha', 'Bzzz! Banho na abelha!', '#ff6b5e', bx, byy - 12);
          }
        }
      },
      draw(g, w, h, t, acabou) {
        const G = geo(), e = G.e;
        // a cobertura: cada pedacinho pintado pela dose
        if (!this._cv || this._cv.width !== COLS) { this._cv = Bio.mk(COLS, ROWS); this._im = this._cv.getContext('2d').createImageData(COLS, ROWS); }
        if (s.sujo) {
          const d = this._im.data;
          for (let i = 0; i < dose.length; i++) {
            const v = dose[i], j = i * 4;
            if (v <= 0.02) { d[j + 3] = 0; continue; }
            if (v > A.DOSE.excesso) { d[j] = 240; d[j + 1] = 131; d[j + 2] = 42; d[j + 3] = 130; }
            else if (v >= A.DOSE.falha) { d[j] = 134; d[j + 1] = 214; d[j + 2] = 210; d[j + 3] = 105; }
            else { d[j] = 223; d[j + 1] = 246; d[j + 2] = 255; d[j + 3] = Math.round(30 + 60 * v); }
          }
          this._cv.getContext('2d').putImageData(this._im, 0, 0); s.sujo = false;
        }
        g.imageSmoothingEnabled = false; g.drawImage(this._cv, G.x0, 0, G.x1 - G.x0, h);
        // o caminho da passada (tracejado à frente)
        if (!acabou && s.manobra < 0) {
          const m = maquina(G); g.fillStyle = 'rgba(255,255,255,0.45)';
          for (let k = 1; k < 8; k++) { const y = m.y + (sobe(s.passe) ? -1 : 1) * (40 * e + k * 14 * e); if (y > 0 && y < h) g.fillRect(Math.round(m.x) - 1, Math.round(y), 2, Math.round(5 * e)); }
        }
        // as pragas (e as que viraram anjo), as joaninhas
        const fx = (x) => G.x0 + x * (G.x1 - G.x0), eb = Math.max(0.5, Math.round(e * 0.45 * 4) / 4);
        for (const q of s.pragas) {
          const p = Bichos.POSE(); p.t = t + q.f; p.onda = t * 5 + q.f; p.patas = t * 6 + q.f;
          if (q.anjo >= 0) { if (q.anjo > 1.6) continue; p.anjo = 1; p.olho.ab = 0.1; p.boca = 'feliz'; g.globalAlpha = clamp(1.6 - q.anjo, 0, 1); }
          Bichos.desenha(g, rod.praga, p, eb, fx(q.x), q.y * h - (q.anjo >= 0 ? q.anjo * 22 * e : 0), q.vira);
          g.globalAlpha = 1;
        }
        for (const q of s.joaninhas) {
          const p = Bichos.POSE(); p.t = t + q.f; p.patas = t * 6;
          if (q.anjo >= 0) { if (q.anjo > 1.6) continue; p.anjo = 1; p.olho.ab = 0.1; g.globalAlpha = clamp(1.6 - q.anjo, 0, 1); }
          else if (q.molhou) { p.boca = 'ops'; p.olho.grande = 1.2; }
          Bichos.desenha(g, 'joaninha', p, eb, fx(q.x), q.y * h - (q.anjo >= 0 ? q.anjo * 22 * e : 0), true);
          g.globalAlpha = 1;
        }
        // a colmeia na beira e as abelhas
        if (T.perto.colmeia) {
          const p = Bichos.POSE(); p.t = t; p.susto = c.reacao.nivel >= 2 ? 1 : 0;
          Bichos.desenha(g, 'colmeia', p, e * 0.7, G.colmeia[0], G.colmeia[1]);
          for (const b of s.abelhas) { const q = Agro.posePaz(t + b.t); if (b.fuga > 0) { q.boca = 'grito'; q.olho.grande = 1.5; } Bichos.desenha(g, 'abelha', q, eb, b.x * w, b.y * h, b.ax < b.x); }
        }
        // a máquina e as gotas que voam
        const m = maquina(G);
        Arte.pulverizador(g, m.x, m.y, e, { liga: s.bico && !acabou, t, barra: clamp((s.altura - A.ALTURA.min) / (A.ALTURA.max - A.ALTURA.min), 0, 1), vento: s.vento * dir * 0.4, largura: Math.round(G.fw), giro: m.giro, desce: m.desce });
        g.fillStyle = '#dff6ff';
        for (const q of s.gotas) { g.globalAlpha = clamp(q.vida, 0, 1); g.fillRect(Math.round(q.x), Math.round(q.y), 2, 2); }
        g.globalAlpha = 1;
        // a biruta (no canto de cima, do lado de onde vem o vento)
        Arte.biruta(g, Math.round(dir > 0 ? G.x0 + 10 * e : G.x1 - 10 * e), Math.round(h * 0.42), Math.max(1, Math.round(e)), s.vento, t, dir);
        if (acabou) return;
        // a faixa da vez
        escreve(g, 'Faixa ' + Math.min(FX, s.passe + 1) + '/' + FX, G.x1 - 4, 4, COR.branco, { alinha: 'd', contorno: COR.contorno });
        // a rajada chegando
        if (s.vemRajada && Math.floor(t * 6) % 2) escreve(g, 'Rajada vindo! Solte o bico', Math.round((G.x0 + G.x1) / 2), Math.round(h * 0.12), '#ff6b5e', { alinha: 'c', contorno: COR.contorno });
        if (c.CFG.AJUSTE() && op.ajuste) {
          const tot = Math.max(1e-6, s.total);
          escreve(g, 'deriva ' + Math.round(deriva() * 100) + '% · fora ' + Math.round((s.fora / tot) * 100) + '% · rio ' + Math.round((s.rio / tot) * 100) + '% · combo ' + s.combo + '/' + s.maxCombo, 4, h - 12, COR.branco, { contorno: COR.contorno });
        }
        void larg;
      },
      dica() {
        if (s.manobra >= 0 || s.fim) return null;
        const G = geo(), m = maquina(G), d = sobe(s.passe) ? -1 : 1;
        return [[m.x, m.y + d * 10], [m.x, m.y + d * G.h * 0.12], [m.x, m.y + d * G.h * 0.2]];
      },
      toque(tipo, x, y) {
        if (s.fim) return;
        if (tipo === 'down') s.dedo = [x, y];
        else if (tipo === 'move') { if (s.dedo) s.dedo = [x, y]; }
        else if (tipo === 'up' || tipo === 'cancel') s.dedo = null;
      },
      // o painel da direita: velocidade, barra (com ▲ ▼), vento
      painel(g, r, t, acabou) {
        const [x, y, w, h] = r, k = kmh(), a = s.altura, vt = s.vento, B = (botoes = botoesDe(r)), lin = Math.max(11, Math.min(16, Math.floor((h - 6) / 4)));
        const cv = k > A.VEL_OK[1] || (k > 2 && k < A.VEL_OK[0]) ? '#ff9a78' : '#5dffa0';
        escreve(g, 'Máquina', x + 3, y + 3, '#86cbe0');
        escreve(g, Math.round(k) + ' km/h', x + 3, y + 3 + lin, cv);
        escreve(g, 'Barra ' + a + ' cm', x + 3, y + 3 + 2 * lin, a < A.ALTURA.ok[0] || a > A.ALTURA.ok[1] ? COR.amarelo : '#5dffa0');
        const cvt = vt > A.VENTO.ideal[1] ? '#ff6b5e' : vt < A.VENTO.ideal[0] ? COR.amarelo : '#5dffa0', tv = 'Vento ' + Math.round(vt);
        escreve(g, tv, x + 3, y + 3 + 3 * lin, cvt); seta(g, x + 6 + larg(tv, 1), y + 3 + 3 * lin, dir, cvt);
        if (h > 4 * lin + 16) { const tot = Math.max(1e-6, s.total); escreve(g, 'Deriva ' + Math.round((s.perdido / tot) * 100) + '%', x + 3, y + 3 + 4 * lin, s.perdido / tot > 0.15 ? '#ff6b5e' : '#3f9a6a'); }
        if (acabou) return;
        for (const [rr, sb] of [[B.sobe, 1], [B.desce, -1]]) { Bio.caixa(g, rr[0], rr[1], rr[2], rr[3], COR.creme); const mx = rr[0] + 10, my = rr[1] + Math.round(rr[3] / 2) - 2; for (let i = 0; i < 4; i++) R(g, mx - i, my + (sb > 0 ? i : 3 - i), 2 * i + 1, 1, COR.tinta); }
        void t;
      },
      toquePainel(tipo, x, y) {
        if (tipo !== 'down' || !botoes || s.fim) return false;
        if (dentro(x, y, botoes.sobe)) { mudaAltura(1); return true; }
        if (dentro(x, y, botoes.desce)) { mudaAltura(-1); return true; }
        return false;
      },
      tecla(ev) {
        const k = ev.key;
        if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ') { s.anda = true; s.rapido = ev.shiftKey; return true; }
        if (k === 'Shift') { s.rapido = true; return true; }
        if (k === 'e' || k === 'E' || k === 'PageUp') { mudaAltura(1); return true; }
        if (k === 'q' || k === 'Q' || k === 'PageDown') { mudaAltura(-1); return true; }
        return false;
      },
      teclaSolta(ev) {
        const k = ev.key;
        if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ') s.anda = false;
        if (k === 'Shift') s.rapido = false;
      },
      solta() { s.dedo = null; s.anda = false; s.rapido = false; },
    };
  };
})();
