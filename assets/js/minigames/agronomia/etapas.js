/* Trivento Experience — AGRONOMIA · as ETAPAS (DL.Agro.Etapas): amostrar → decidir → escolher → preparar → aplicar → conferir.
   Cada etapa é uma função (c) → passo. c é o campo (campo.js): o estado da rodada (c.op), a reação (c.reacao), c.som, c.fala,
   c.faisca, c.tranco(v), c.viu(bicho) e c.conclui({ precisao 0..1, erro }). Quem decide ESPERAR pula direto para conferir.
   O passo: { vista, faz, update(dt), toque(tipo, x, y), draw(g, w, h, t, acabou), dica?() → [[x, y], ...], tecla?(ev) }
   (x, y em px da cena). Aqui ficam AMOSTRAR, DECIDIR e ESCOLHER; preparar.js, aplicar.js e conferir.js têm as outras.
   Números em Agro.CFG (AMOSTRAR, ESCOLHER); textos e produtos em Agro.DADOS. */
(function () {
  'use strict';
  const DL = window.DL, Agro = DL.Agro, Bio = DL.Bio, R = Bio.R, COR = Bio.COR, clamp = Bio.clamp, larg = Bio.larg;
  const escreve = (g, s, x, y, cor, o) => DL.MG.escreve(g, s, x, y, cor, o);
  const sorte = (a, b) => a + Math.random() * (b - a);
  const Arte = () => Agro.Arte, Bichos = () => Agro.Bichos;

  /* ================================================================ as peças comuns das etapas (Agro.UI) */
  const dentro = (x, y, r) => !!r && x >= r[0] && y >= r[1] && x < r[0] + r[2] && y < r[1] + r[3];
  function botao(g, r, rotulo, cor, on) {
    const [x, y, w, h] = r;
    Bio.caixa(g, x, y + (on ? 1 : 0), w, h, cor || COR.creme);
    escreve(g, rotulo, x + w / 2, y + Math.round(h / 2) - 3 + (on ? 1 : 0), COR.tinta, { alinha: 'c' });
  }
  // uma fileira de botões centrada embaixo da cena
  function fila(w, h, n, larguraMax) {
    const bw = Math.min(larguraMax || 110, Math.floor((w - 16 - (n - 1) * 6) / n)), x0 = Math.round(w / 2 - (n * bw + (n - 1) * 6) / 2);
    return Array.from({ length: n }, (_, i) => [x0 + i * (bw + 6), h - 30, bw, 22]);
  }
  // texto que quebra na largura; devolve o y da próxima linha
  function texto(g, s, x, y, w, cor) { Bio.quebra(s, w, 1).forEach((l, i) => escreve(g, l, x, y + i * 10, cor)); return y + Bio.quebra(s, w, 1).length * 10; }
  // o tique de "contado" (pixels, a fonte não tem ✓)
  function tique(g, x, y, cor) { x = Math.round(x); y = Math.round(y); R(g, x - 1, y - 1, 9, 7, COR.contorno); for (const [a, b] of [[0, 2], [1, 3], [2, 4], [3, 3], [4, 2], [5, 1], [6, 0]]) R(g, x + a, y + b, 1, 2, cor || '#5dffa0'); }
  Agro.UI = { dentro, botao, fila, texto, tique };

  const PRAGA_CURTA = { lagarta_soja: 'lagarta-da-soja', lagarta_cartucho: 'lagarta-do-cartucho', percevejo_marrom: 'percevejos', percevejo_bv: 'percevejos', mosca_branca: 'mosca-branca' };

  /* ================================================================ 1 · AMOSTRAR: o pano de batida */
  // Arraste na fileira (vai e vem) para sacudir a moita: os bichos caem e quicam no pano (a mosca-branca sobe e depois pousa).
  // Toque só nas pragas para contar. Joaninha e vespinha são amigas: tocar nelas é erro. Lagarta não contada vai saindo do pano.
  function amostrar(c) {
    const A = c.CFG.AMOSTRAR, TR = c.CFG.REACAO.TRANCO, rod = c.op.rodada, op = c.op, D = c.D;
    op.contadas = 0; op.contagem = {};
    if (c.T.amigos.indexOf('abelha') >= 0) c.viu('abelha');
    // os bichos, metade em cada moita (a de cima e a de baixo do pano), embaralhados
    const lista = rod.bichos.slice();
    for (let i = lista.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [lista[i], lista[j]] = [lista[j], lista[i]]; }
    const n = lista.length, cols = Math.ceil(Math.sqrt(n * 2.4)), lin = Math.ceil(n / cols), vagas = [];
    for (let i = 0; i < cols * lin; i++) vagas.push(i);
    for (let i = vagas.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [vagas[i], vagas[j]] = [vagas[j], vagas[i]]; }
    const bichos = lista.map((b, i) => ({
      b, praga: D.BICHOS[b].praga, moita: i % 2, estado: 'planta', t: 0, f: Math.random() * 6,
      gx: ((vagas[i] % cols) + 0.5 + sorte(-0.18, 0.18)) / cols, gy: (Math.floor(vagas[i] / cols) + 0.5 + sorte(-0.15, 0.15)) / lin,
      vira: Math.random() < 0.5, costas: b.indexOf('percevejo') === 0 && Math.random() < 0.45, anda: 0, errou: 0, ops: 0, x: 0, y: 0, x0: 0,
    }));
    const pragasTotal = bichos.filter((q) => q.praga).length;
    const s = { sac: [0, 0], forca: [0, 0], arrasta: null, folhas: [], acertos: 0, erros: 0, fugiram: 0, fim: false, aperta: false, kbd: 0, fimT: 0 };

    // onde fica o pano (o mesmo enquadramento da vista do pano)
    function geo() {
      const w = c.w(), h = c.h(), pw = Math.min(w - 24, Math.round(h * 1.7)), ph = Math.round(pw * 0.4);
      const px = Math.round(w / 2 - pw / 2), py = Math.round(h * 0.48 - ph / 2), e = Math.max(0.5, Math.round((ph / 150) * 4) / 4);
      return { w, h, pw, ph, px, py, e, faixa: Math.max(0.75, Math.round((ph / 90) * 4) / 4), banda: [py - 10, py + ph + 10] };
    }
    const soltos = () => bichos.every((q) => q.estado !== 'planta');
    const naMoita = (m) => bichos.filter((q) => q.moita === m && q.estado === 'planta');
    const botaoContei = (G) => [Math.round(G.w / 2 - 50), G.h - 26, 100, 21];

    function sacode(m, G) {
      s.sac[m]++; s.forca[m] = 1; c.som('sacode');
      const lista2 = naMoita(m), solta = s.sac[m] >= A.SACUDIDAS ? lista2.length : Math.ceil(lista2.length * 0.45);
      lista2.slice(0, solta).forEach((q, i) => {
        q.estado = 'cai'; q.t = -i * 0.07; q.x0 = G.px + q.gx * G.pw + sorte(-10, 10);
        if (q.b === 'mosca_branca') q.t -= 0.1;
      });
      for (let i = 0; i < 7; i++) s.folhas.push({ x: G.px + sorte(0.05, 0.95) * G.pw, y: G.banda[m], vy: m ? -sorte(10, 30) : sorte(10, 30), vx: sorte(-12, 12), vida: sorte(0.6, 1.1) });
    }
    function conta(q, G) {
      if (q.praga) {
        q.estado = 'contado'; q.ops = 1; s.acertos++; c.som('plim');
        op.contagem[q.b] = (op.contagem[q.b] || 0) + 1; if (q.b === rod.praga) op.contadas++;
        c.fala('+1', q.x, q.y - 12 * G.e, COR.verdeC); c.faisca(q.x, q.y, '#5dffa0', 5);
      } else if (q.errou <= 0) {
        q.errou = 1.2; s.erros++; c.tranco(TR.inimigo); c.som('calma');
        c.fala(D.BICHOS[q.b].nome + ' é amiga!', q.x, q.y - 14 * G.e, '#ff9a78');
      }
    }
    function termina() {
      if (s.fim) return; s.fim = true;
      const prec = clamp((pragasTotal ? s.acertos / pragasTotal : 1) - 0.2 * s.erros, 0, 1);
      c.conclui({ precisao: prec, erro: s.erros ? 'Amiga não é praga!' : 'Faltou contar!' });
    }
    const onde = (q) => [q.x, q.y];
    function pega(x, y, G) {
      let melhor = null, d0 = A.RAIO * G.e * 1.5;
      for (const q of bichos) {
        if (!(q.estado === 'pano' || q.estado === 'cai' && q.t > 0.25 || q.estado === 'ar')) continue;
        const [bx, by] = onde(q), d = Math.hypot(bx - x, by - y);
        if (d < d0) { d0 = d; melhor = q; }
      }
      return melhor;
    }

    return {
      vista: 'proprio', get estado() { return { s, bichos }; },   // (para os testes)
      get faz() { return soltos() ? 'Toque só nas pragas. Joaninha e vespinha são amigas!' : 'Arraste na fileira, vai e vem, para sacudir a planta.'; },
      update(dt) {
        if (s.fim) return;
        const G = geo(), ch = Math.max(1, G.ph);
        s.forca[0] = Math.max(0, s.forca[0] - dt * 3); s.forca[1] = Math.max(0, s.forca[1] - dt * 3);
        for (let i = s.folhas.length - 1; i >= 0; i--) { const f = s.folhas[i]; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += (f.vy > 0 ? 20 : -20) * dt; f.vida -= dt; if (f.vida <= 0) s.folhas.splice(i, 1); }
        for (const q of bichos) {
          const tx = G.px + q.gx * G.pw, ty = G.py + q.gy * ch;
          q.ops = Math.max(0, q.ops - dt * 0.6); q.errou = Math.max(0, q.errou - dt);
          if (q.estado === 'cai') {
            q.t += dt; if (q.t < 0) continue;
            const y0 = G.banda[q.moita];
            if (q.b === 'mosca_branca') {
              // sobe numa nuvenzinha e depois plana até o pano
              const subir = A.MOSCA_SOBE;
              if (q.t < subir) { const k = q.t / subir; q.x = q.x0 + Math.sin(q.t * 5 + q.f) * 6; q.y = y0 + (q.moita ? 1 : -1) * 0 - Math.sin(k * Math.PI * 0.5) * 22 * G.e; }
              else { const k = clamp((q.t - subir) / 0.7, 0, 1), ya = y0 - 22 * G.e; q.x = q.x0 + (tx - q.x0) * k; q.y = ya + (ty - ya) * k * k; if (k >= 1) { q.estado = 'pano'; c.viu(q.b); } }
              continue;
            }
            const k = clamp(q.t / A.QUEDA, 0, 1);
            q.x = q.x0 + (tx - q.x0) * Math.min(1, k / 0.6);
            if (k < 0.6) q.y = y0 + (ty - y0) * (k / 0.6) * (k / 0.6);
            else { const kk = (k - 0.6) / 0.4; q.y = ty - Math.abs(Math.sin(kk * Math.PI * 2)) * (kk < 0.5 ? 7 : 3) * G.e; }
            if (k >= 0.6 && !q.pousou) { q.pousou = 1; c.som('poc'); }
            if (k >= 1) { q.estado = 'pano'; q.x = tx; q.y = ty; c.viu(q.b); }
          } else if (q.estado === 'pano') {
            // a lagarta vai embora devagar; a joaninha passeia; o percevejo fica (finge de morto)
            if (q.b.indexOf('lagarta') === 0) {
              q.anda += dt; q.x += (q.vira ? -1 : 1) * A.FOGE * G.e * dt;
              if (q.x < G.px - 4 || q.x > G.px + G.pw + 4) { q.estado = 'fugiu'; q.t = 0; s.fugiram++; c.fala('Escapou!', q.x, q.y - 10, COR.amarelo); }
            } else if (q.b === 'joaninha') {
              q.x += Math.cos(op.t * 0.7 + q.f) * 3 * G.e * dt; q.y += Math.sin(op.t * 0.9 + q.f) * 2 * G.e * dt;
              q.x = clamp(q.x, G.px + 8, G.px + G.pw - 8); q.y = clamp(q.y, G.py + 6, G.py + G.ph - 6);
            }
          } else if (q.estado === 'fugiu') { q.t += dt; q.x += (q.vira ? -1 : 1) * A.FOGE * 2 * G.e * dt; }
          else if (q.estado === 'contado') { q.t += dt; }
        }
        // acabou: todas as pragas contadas ou fugidas
        if (soltos() && bichos.every((q) => !q.praga || q.estado === 'contado' || q.estado === 'fugiu')) { s.fimT += dt; if (s.fimT > 0.5) termina(); }
      },
      toque(tipo, x, y) {
        if (s.fim) return;
        const G = geo();
        if (tipo === 'down') {
          if (soltos() && dentro(x, y, botaoContei(G))) { s.aperta = true; return; }
          const q = pega(x, y, G);
          if (q) { conta(q, G); return; }
          // sacudir: a moita mais perto (a de cima ou a de baixo do pano)
          const m = y < G.py + G.ph / 2 ? 0 : 1;
          if (s.sac[m] >= A.SACUDIDAS && !naMoita(m).length) return;
          s.arrasta = { m, x, dir: 0, ref: x };
        } else if (tipo === 'move' && s.arrasta) {
          const a = s.arrasta, d = x - a.ref;
          if (Math.abs(d) >= A.VAI_VEM) {
            const dir = Math.sign(d);
            if (dir !== a.dir) { a.dir = dir; if (naMoita(a.m).length) sacode(a.m, G); }
            a.ref = x;
          }
        } else if (tipo === 'up' || tipo === 'cancel') {
          if (s.aperta && tipo === 'up' && dentro(x, y, botaoContei(G))) termina();
          s.aperta = false; s.arrasta = null;
        }
      },
      tecla(ev) {
        const k = ev.key;
        if (k === 'ArrowLeft' || k === 'ArrowRight' || k === ' ') {
          const G = geo(); let m = s.kbd;
          if (!naMoita(m).length) m = 1 - m;
          if (naMoita(m).length) { sacode(m, G); s.kbd = 1 - m; }
          return true;
        }
        if (k === 'Enter' && soltos()) { termina(); return true; }
        return false;
      },
      solta() { s.arrasta = null; s.aperta = false; },
      dica() {
        const G = geo();
        if (!soltos()) { const m = naMoita(0).length ? 0 : 1, y = G.banda[m], cx = G.px + G.pw / 2; return [[cx - 28, y], [cx + 28, y], [cx - 28, y], [cx + 28, y]]; }
        const q = bichos.find((b) => b.praga && b.estado === 'pano');
        return q ? [[q.x, q.y]] : null;
      },
      draw(g, w, h, t, acabou) {
        const G = geo(), B = Bichos(), A2 = Arte();
        g.drawImage(A2.deCima(w, h, c.op.k, {}, G.faixa), 0, 0);
        g.fillStyle = 'rgba(27,20,34,0.5)'; g.fillRect(0, 0, w, h);
        // a faixa de terra com as moitas: a de cima e a de baixo tremem quando sacudidas
        const faixa = A2.deCima(G.pw + 24, G.ph + 40, c.op.k, {}, G.faixa), fx = G.px - 12, fy = G.py - 20;
        const treme = (m) => Math.round(Math.sin(t * 46) * s.forca[m] * 3);
        g.drawImage(faixa, 0, 20, faixa.width, G.ph, fx, G.py, faixa.width, G.ph);
        g.drawImage(faixa, 0, 0, faixa.width, 20, fx + treme(0), fy, faixa.width, 20);
        g.drawImage(faixa, 0, G.ph + 20, faixa.width, 20, fx + treme(1), G.py + G.ph, faixa.width, 20);
        A2.pano(g, G.px, G.py, G.pw, G.ph);
        // as setas de "sacuda aqui" nas moitas que ainda têm bicho
        if (!acabou) for (const m of [0, 1]) if (naMoita(m).length && Math.floor(t * 2.5) % 2) { const y = G.banda[m] - 3; for (const sx of [-1, 1]) { const x0 = G.px + G.pw / 2 + sx * 40; for (let i = 0; i < 4; i++) R(g, x0 + sx * i, y + 3 - i, 1, 2 * i + 1, COR.amarelo); R(g, sx > 0 ? x0 - 8 : x0 + 1, y + 3, 8, 1, COR.amarelo); } }
        // as folhinhas que caem
        for (const f of s.folhas) { g.globalAlpha = clamp(f.vida * 2, 0, 1); R(g, Math.round(f.x), Math.round(f.y), 2, 1, '#7cb543'); R(g, Math.round(f.x), Math.round(f.y) + 1, 1, 1, '#4d8a35'); }
        g.globalAlpha = 1;
        // os bichos (os que estão no ar por último)
        const ordem = bichos.filter((q) => q.estado !== 'planta').sort((a, b) => (a.estado === 'cai' ? 1 : 0) - (b.estado === 'cai' ? 1 : 0) || a.y - b.y);
        for (const q of ordem) {
          const p = B.POSE(); p.t = t + q.f; p.onda = t * (q.estado === 'cai' ? 14 : 6) + q.f; p.patas = t * 8 + q.f; p.costas = q.costas ? 1 : 0;
          p.asa = q.b === 'vespinha' || (q.b === 'mosca_branca' && q.estado === 'cai') ? 1 : 0; p.olho.ox = Math.sin(t * 0.7 + q.f) * 0.8;
          if (q.estado === 'cai' && q.b !== 'mosca_branca') { p.giro = (1 - clamp(q.t / (A.QUEDA * 0.6), 0, 1)) * 2.5; p.olho.grande = 1.3; p.boca = 'o'; }
          if (q.estado === 'contado') { p.boca = 'ops'; p.olho.grande = 1.25; }
          if (q.errou > 0) { p.boca = 'grito'; p.olho.grande = 1.5; p.susto = 1; }
          else if (!q.praga && q.estado === 'pano') p.boca = 'feliz';
          if (q.estado === 'cai' && q.t < 0) continue;
          g.globalAlpha = q.estado === 'fugiu' ? clamp(1 - q.t, 0, 1) : 1;
          B.desenha(g, q.b, p, G.e, q.x, q.y, q.vira);
          g.globalAlpha = 1;
          if (q.estado === 'contado') tique(g, q.x + 6 * G.e, q.y - 12 * G.e);
        }
        if (acabou) return;
        // o placar das pragas contadas, no canto do pano
        let cx = G.px + 4; const cy = G.py + G.ph + 3;
        Object.keys(op.contagem).forEach((b) => {
          const p = B.POSE(); B.desenha(g, b, p, Math.max(0.25, G.e * 0.4), cx + 8, cy + 6);
          escreve(g, '×' + op.contagem[b], cx + 16, cy + 2, COR.branco, { contorno: COR.contorno }); cx += 16 + larg('×' + op.contagem[b], 1) + 8;
        });
        if (soltos()) botao(g, botaoContei(G), 'Contei!', COR.amarelo, s.aperta);
      },
    };
  }

  /* ================================================================ 2 · DECIDIR: aplicar ou esperar? */
  function decidir(c) {
    const op = c.op, rod = op.rodada, TR = c.CFG.REACAO.TRANCO, D = c.D;
    const contadas = op.contadas == null ? rod.conta : op.contadas;
    let aperta = -1, escolheu = null, t0 = 0;
    const certo = rod.esperar ? 'esperar' : 'aplicar';
    function escolhe(qual) {
      if (escolheu) return; escolheu = qual; op.decisao = qual;
      const ok = qual === certo;
      if (!ok) c.tranco(TR.decisao);
      const [w, h] = [c.w(), c.h()];
      if (qual === 'esperar') c.fala(ok ? 'Esperar também é manejo!' : 'Hmm... a praga passou do nível', w / 2, h * 0.3, ok ? COR.verdeC : '#ff9a78');
      else c.fala(ok ? 'Passou do nível: hora de agir' : 'Ainda dava para esperar...', w / 2, h * 0.3, ok ? COR.verdeC : '#ff9a78');
      c.conclui({ precisao: ok ? 1 : 0.15, erro: ok ? null : qual === 'esperar' ? 'Devia aplicar!' : 'Devia esperar!' });
      if (qual === 'esperar') c.pulaPara('conferir');
    }
    const rects = () => fila(c.w(), c.h(), 2, 120);
    return {
      vista: 'lavoura',
      update(dt) { t0 += dt; },
      toque(tipo, x, y) {
        const rs = rects(), i = rs.findIndex((r) => dentro(x, y, r));
        if (tipo === 'down') aperta = i;
        if (tipo === 'up') { if (i >= 0 && i === aperta) escolhe(i === 0 ? 'aplicar' : 'esperar'); aperta = -1; }
      },
      tecla(ev) { if (ev.key === 'a' || ev.key === 'A') { escolhe('aplicar'); return true; } if (ev.key === 'e' || ev.key === 'E') { escolhe('esperar'); return true; } return false; },
      dica() { const r = rects(); return [[r[0][0] + r[0][2] / 2, r[0][1] + 10], [r[1][0] + r[1][2] / 2, r[1][1] + 10]]; },
      draw(g, w, h, t, acabou) {
        // a placa: quantas por pano × o nível de ação, com o ponteiro que sobe até a contagem
        const pw = Math.min(w - 20, 220), ph = 66, px = Math.round(w / 2 - pw / 2), py = Math.round(h * 0.1);
        R(g, px + Math.round(pw / 2) - 2, py + ph, 4, Math.round(h * 0.25), '#6e4428'); R(g, px + Math.round(pw / 2) - 2, py + ph, 1, Math.round(h * 0.25), '#94603a');
        Bio.caixa(g, px, py, pw, ph, COR.creme);
        const B = Bichos(), p = B.POSE(); p.t = t; p.onda = t * 5; p.boca = 'malandro';
        B.desenha(g, rod.praga, p, 0.55, px + 18, py + 18);
        escreve(g, D.BICHOS[rod.praga].nome, px + 34, py + 6, COR.tinta);
        const k = clamp(t0 / 0.9, 0, 1), mostra = Math.round(contadas * k), max = Math.max(rod.nivel * 2, contadas + 2);
        escreve(g, mostra + ' por pano', px + 34, py + 17, mostra >= rod.nivel ? COR.vermelho : COR.verdeE);
        const bx = px + 8, bw = pw - 16, by = py + 38, nx = bx + Math.round((rod.nivel / max) * bw);
        R(g, bx, by, bw, 9, '#2b2231'); R(g, bx + 1, by + 1, nx - bx - 1, 7, '#3f6a4a'); R(g, nx, by + 1, bx + bw - nx - 1, 7, '#6a3a32');
        const vx = Math.round((mostra / max) * (bw - 2));
        if (vx > 0) { R(g, bx + 1, by + 1, vx, 7, mostra >= rod.nivel ? '#ff6b5e' : '#5dffa0'); R(g, bx + 1, by + 1, vx, 1, '#ffffff'); }
        R(g, nx, by - 3, 1, 15, COR.amareloE);
        escreve(g, 'nível de ação: ' + rod.nivel, Math.min(Math.max(nx, bx + larg('nível de ação: ' + rod.nivel, 1) / 2), bx + bw - larg('nível de ação: ' + rod.nivel, 1) / 2), by + 13, COR.amareloE, { alinha: 'c' });
        if (acabou) return;
        const rs = rects();
        botao(g, rs[0], 'Aplicar', COR.amarelo, aperta === 0);
        botao(g, rs[1], 'Esperar', COR.verdeC, aperta === 1);
      },
    };
  }

  /* ================================================================ 3 · ESCOLHER: qual produto? */
  // Toque no galão para ver a ficha (contra o quê, modo de ação, amigos, abelhas, carência). "Usar este" escolhe.
  function escolher(c) {
    const op = c.op, rod = op.rodada, T = c.T, D = c.D, E = c.CFG.ESCOLHER, TR = c.CFG.REACAO.TRANCO;
    let sel = -1, aperta = null, sobre = -1, escolheu = false;
    const ids = T.produtos;
    function geo() {
      const w = c.w(), h = c.h(), by = Math.round(h * 0.8), bw = Math.min(Math.round(w * 0.2), Math.round(h * 0.3)), bh = Math.round(bw * 1.45);
      return { w, h, by, bw, bh, frasco: (i) => [Math.round(w * (0.2 + i * 0.3) - bw / 2), by - bh + 3, bw, bh] };
    }
    function modal() {
      const w = c.w(), h = c.h(), fw = Math.min(Math.round(w * 0.26), Math.round(h * 0.4)), fh = Math.round(fw * 1.45), fx = Math.round(w * 0.06), fy = Math.round((h - fh) / 2);
      const kx = fx + fw + 10, kw = w - kx - 8;
      return { fw, fh, fx, fy, kx, ky: 6, kw, kh: h - 12, usar: [kx + 6, h - 32, Math.floor((kw - 18) / 2), 21], voltar: [kx + 12 + Math.floor((kw - 18) / 2), h - 32, Math.floor((kw - 18) / 2), 21] };
    }
    function usa(id) {
      if (escolheu) return; escolheu = true; op.produto = id;
      const pr = D.PRODUTOS[id], alvoOk = pr.alvo.indexOf(rod.praga) >= 0;
      let prec = 1, erro = null;
      if (id !== T.certo) {
        if (!alvoOk) { prec = E.errado; erro = 'Não pega essa praga!'; }
        else if (pr.carencia > T.colheita) { prec = E.ruim; erro = 'Carência maior que a colheita!'; }
        else if (pr.abelha === 'nao' && T.perto.colmeia) { prec = E.ruim; erro = 'Perigo para as abelhas!'; }
        else if (!pr.poupa) { prec = E.ruim; erro = 'Mata as joaninhas!'; }
        else { prec = E.quase; erro = null; }
      }
      if (prec < 0.5) c.tranco(TR.produtoErrado * (prec < 0.2 ? 1 : 0.6));
      c.som(prec >= 0.7 ? 'pega' : 'calma');
      c.conclui({ precisao: prec, erro });
    }
    return {
      vista: 'galpao',
      get faz() { return sel < 0 ? 'Toque num galão para ler o rótulo.' : 'É esse? Pense na praga, na colheita e nos vizinhos.'; },
      update() {},
      toque(tipo, x, y) {
        if (escolheu) return;
        if (sel >= 0) {
          const M = modal();
          if (tipo === 'down') aperta = dentro(x, y, M.usar) ? 'usar' : dentro(x, y, M.voltar) ? 'voltar' : null;
          if (tipo === 'up') {
            if (aperta === 'usar' && dentro(x, y, M.usar)) usa(ids[sel]);
            else if (aperta === 'voltar' && dentro(x, y, M.voltar)) { sel = -1; c.som('clack'); }
            aperta = null;
          }
          return;
        }
        const G = geo(), i = ids.findIndex((_, j) => dentro(x, y, G.frasco(j)));
        if (tipo === 'move') sobre = i;
        if (tipo === 'down' && i >= 0) { sel = i; sobre = -1; c.som('pega'); }
      },
      tecla(ev) {
        if (escolheu) return false;
        const n = parseInt(ev.key, 10);
        if (n >= 1 && n <= ids.length) { sel = n - 1; c.som('pega'); return true; }
        if (ev.key === 'Enter' && sel >= 0) { usa(ids[sel]); return true; }
        if (ev.key === 'Backspace' && sel >= 0) { sel = -1; return true; }
        return false;
      },
      dica() { if (sel >= 0) { const M = modal(); return [[M.usar[0] + M.usar[2] / 2, M.usar[1] + 10]]; } const G = geo(), f = G.frasco(1); return [[f[0] + f[2] / 2, f[1] + f[3] / 2]]; },
      draw(g, w, h, t, acabou) {
        const G = geo(), A2 = Arte(), B = Bichos();
        // a bancada
        R(g, 0, G.by, w, h - G.by, '#6e4428'); R(g, 0, G.by, w, 2, '#bf8a55'); R(g, 0, G.by + 2, w, 1, '#4a2c1c'); R(g, 0, G.by + 9, w, 1, '#5a3418');
        // a prancheta com o que importa para a escolha
        const perto = ['colmeia', 'rio', 'vizinho'].filter((k) => T.perto[k]), L2 = ['Praga: ' + D.BICHOS[rod.praga].nome, 'Colheita em ' + T.colheita + ' dias', perto.length ? 'Perto: ' + perto.join(', ') : 'Nada por perto'];
        if (sel < 0) {
          const pw = Math.min(w - 12, Math.max(...L2.map((s2) => larg(s2, 1))) + 14), px = 6, py = 6;
          Bio.caixa(g, px, py, pw, 36, '#f6f4ec'); R(g, px + Math.round(pw / 2) - 6, py - 2, 12, 4, '#9fb0b4');
          L2.forEach((s2, i) => escreve(g, s2, px + 7, py + 5 + i * 10, i === 2 && perto.length ? COR.vermelhoE : COR.tinta));
        }
        // os galões
        ids.forEach((id, i) => {
          const pr = D.PRODUTOS[id], [x, y, bw, bh] = G.frasco(i), on = i === sobre;
          const [rx, ry, rw] = A2.frasco(g, x, y, bw, bh, pr, on);
          Bio.quebra(pr.nome, rw - 2, 1).slice(0, 2).forEach((ln, j) => escreve(g, ln, rx + rw / 2, ry + 3 + j * 9, COR.tinta, { alinha: 'c' }));
          const p = B.POSE(); p.t = t; p.onda = t * 4;
          const alvo = pr.alvo.indexOf(rod.praga) >= 0 ? rod.praga : pr.alvo[0];
          B.desenha(g, alvo, p, Math.max(0.25, Math.round((rw / 70) * 4) / 4), rx + rw / 2, ry + Math.round(bh * 0.3));
          escreve(g, String(i + 1), x + bw / 2, G.by + 6, '#f2dc8e', { alinha: 'c' });
        });
        if (sel < 0 || acabou && !escolheu) return;
        // a ficha do produto
        const M = modal(), id = ids[sel], pr = D.PRODUTOS[id];
        g.fillStyle = 'rgba(27,20,34,0.62)'; g.fillRect(0, 0, w, h);
        const [rx, ry, rw] = A2.frasco(g, M.fx, M.fy, M.fw, M.fh, pr, false);
        Bio.quebra(pr.nome, rw - 2, 1).slice(0, 2).forEach((ln, j) => escreve(g, ln, rx + rw / 2, ry + 3 + j * 9, COR.tinta, { alinha: 'c' }));
        const p = B.POSE(); p.t = t; p.onda = t * 4; B.desenha(g, pr.alvo.indexOf(rod.praga) >= 0 ? rod.praga : pr.alvo[0], p, Math.max(0.25, Math.round((rw / 70) * 4) / 4), rx + rw / 2, ry + Math.round(M.fh * 0.3));
        Bio.caixa(g, M.kx, M.ky, M.kw, M.kh, COR.creme);
        const tx = M.kx + 7, tw = M.kw - 14; let y = M.ky + 6;
        escreve(g, pr.nome, tx, y, COR.azulE); y += 12;
        const contra = pr.alvo.map((a) => PRAGA_CURTA[a]).filter((a, i, l) => l.indexOf(a) === i).join(', ');
        y = texto(g, 'Contra: ' + contra, tx, y, tw, COR.tinta) + 2;
        y = texto(g, 'Modo: ' + pr.modo, tx, y, tw, COR.tinta) + 2;
        y = texto(g, pr.poupa ? 'Poupa joaninhas e vespinhas' : 'Mata também os inimigos naturais', tx, y, tw, pr.poupa ? COR.verdeE : COR.vermelhoE) + 2;
        y = texto(g, { sim: 'Abelhas: seguro', tarde: 'Abelhas: só no fim da tarde', nao: 'Abelhas: perigoso' }[pr.abelha], tx, y, tw, pr.abelha === 'nao' ? COR.vermelhoE : pr.abelha === 'tarde' ? COR.amareloE : COR.verdeE) + 2;
        y = texto(g, 'Carência: ' + pr.carencia + (pr.carencia === 1 ? ' dia' : ' dias'), tx, y, tw, COR.tinta) + 6;
        // a sua lavoura (para comparar sem sair da ficha)
        R(g, tx, y - 3, tw, 1, '#d8c8a0');
        texto(g, 'Sua lavoura: colheita em ' + T.colheita + ' dias. ' + (perto.length ? 'Perto: ' + perto.join(', ') + '.' : 'Nada por perto.'), tx, y + 1, tw, COR.cinzaE);
        if (acabou) return;
        botao(g, M.usar, 'Usar este', COR.amarelo, aperta === 'usar');
        botao(g, M.voltar, 'Voltar', COR.creme, aperta === 'voltar');
      },
    };
  }

  Agro.Etapas = Object.assign(Agro.Etapas || {}, { amostrar, decidir, escolher });
})();
