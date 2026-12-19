/* Trivento Experience — AGRONOMIA · ETAPA 2 · COMBATER (DL.Agro.Combater). Quatro momentos seguidos, sem telas no meio
   (a cena desliza de um para o outro e uma faixinha diz o que fazer):
     1 PRODUTO  três cartões de produtos FICTÍCIOS; os ícones mostram a praga-alvo, a plantação e se poupa as abelhas.
                Só um é o certo; o errado ganha uma reação engraçada, o motivo em uma linha, e tenta de novo.
     2 EPI      vestir as 6 peças no boneco (toque ou arraste) em ~14 s. Sem o EPI completo não sai.
     3 MEDIR    segurar para encher a proveta até a zona verde (medidas fictícias); passou, derrama. Depois vai pro tanque.
     4 TRATOR   pilotar o pulverizador (setas/WASD ou o joystick na tela) e cobrir o talhão em faixas. Falha e sobreposição
                contam, a calda do tanque é limitada; pedra, toco, poça, cerca e abelhas na borda.
   Números em CFG.COMBATER; produtos e textos em DADOS.CULTURAS. Mesmo contrato da etapa 1 (ver identificar.js), mais:
     e.botoes (em px da tela) · e.tecla(ev) · e.teclaSolta(ev) · e.sai()
   Tudo em px da cena (0..w, 0..h). */
(function () {
  'use strict';
  const DL = window.DL, Agro = DL.Agro, Bio = DL.Bio;
  const CFG = Agro.CFG, D = Agro.DADOS, I = Agro.Insetos, La = Agro.Lavoura, Ob = Agro.Objetos;
  const R = Bio.R, COR = Bio.COR, clamp = Bio.clamp, larg = Bio.larg;
  const escreve = (g, s, x, y, cor, o) => DL.MG.escreve(g, s, x, y, cor, o);
  const rnd = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
  const giro = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
  const embaralha = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const macio = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const volta = (k) => DL.MG.saidaVolta(k);              // passa um pouco e volta (o overshoot)
  const dentro = (x, y, r) => r && x >= r[0] && y >= r[1] && x < r[0] + r[2] && y < r[1] + r[3];
  const virgula = (v) => v.toFixed(1).replace('.', ',');
  const NOMES = ['Escolher o produto', 'Vestir o EPI', 'Medir a dose', 'Pulverizar'];
  const DIZ = ['Qual produto acaba com a praga e poupa as abelhas?', 'Vista as 6 peças. Rápido!', 'Segure para encher até a zona verde.', 'Cubra a lavoura toda, faixa por faixa.'];
  const DIZ_TOQUE = ['Qual produto acaba com a praga?', 'Vista as 6 peças. Rápido!', 'Segure para encher até o verde.', 'Cubra a lavoura toda.'];

  // um quadro reaproveitado para desenhar em 2× (pixel inteiro, sem borrar): o boneco do EPI e a bancada da proveta
  function zoom(w, h) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; return { cv, g }; }
  function cola(g, z, x, y, k) { const s = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false; g.drawImage(z.cv, 0, 0, z.cv.width, z.cv.height, Math.round(x), Math.round(y), z.cv.width * k, z.cv.height * k); g.imageSmoothingEnabled = s; }
  // o balão de fala (o mesmo jeito da etapa 1)
  function balao(g, s, x, y, w) {
    const lw = larg(s, 1) + 8, bx = Math.round(clamp(x - lw / 2, 2, w - lw - 2)), by = Math.round(Math.max(2, y - 14));
    R(g, bx, by, lw, 13, COR.contorno); R(g, bx + 1, by + 1, lw - 2, 11, COR.branco);
    const px = Math.round(clamp(x, bx + 3, bx + lw - 4));
    R(g, px - 1, by + 13, 3, 1, COR.contorno); R(g, px, by + 12, 1, 2, COR.branco); R(g, px, by + 14, 1, 1, COR.contorno);
    escreve(g, s, bx + 4, by + 3, COR.tinta);
  }
  // um botão que só aparece quando quando() diz (o Botao copia as opções; o "visível" vira uma conta)
  function mostra(b, quando) { Object.defineProperty(b, 'visivel', { get: quando, set: () => {}, configurable: true }); return b; }
  // mistura duas cores #rrggbb
  function mistura(a, b, q) { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16), f = (s) => Math.round(((A >> s) & 255) + (((B >> s) & 255) - ((A >> s) & 255)) * q); return '#' + ((1 << 24) | (f(16) << 16) | (f(8) << 8) | f(0)).toString(16).slice(1); }
  // o balão de lado: a ponta sai à direita (x, y = a ponta)
  function balaoLado(g, s, x, y) {
    const lw = larg(s, 1) + 8, bx = Math.round(Math.max(2, x - lw - 3)), by = Math.round(y - 6);
    R(g, bx, by, lw, 13, COR.contorno); R(g, bx + 1, by + 1, lw - 2, 11, COR.branco);
    R(g, bx + lw, by + 5, 2, 3, COR.contorno); R(g, bx + lw - 1, by + 6, 2, 1, COR.branco); R(g, bx + lw + 2, by + 6, 1, 1, COR.contorno);
    escreve(g, s, bx + 4, by + 3, COR.tinta);
  }
  // o fio de líquido em arco (tracejado andando): de (ax, ay) até (bx, by)
  function fio(g, ax, ay, bx, by, cor, t, sobe) {
    const n = Math.max(8, Math.round(Math.hypot(bx - ax, by - ay) / 2));
    for (let i = 0; i <= n; i++) { const q = i / n, x = ax + (bx - ax) * q, y = ay + (by - ay) * q * q - Math.sin(q * Math.PI) * (sobe || 0); if ((i + Math.floor(t * 20)) % 4 !== 0) R(g, x, y, 2, 2, cor); }
  }
  // a placa escura do HUD: fundo, contorno de 1 px, luz em cima e sombra embaixo (o mesmo jeito das caixas do jogo)
  function placa(g, x, y, w, h, a) {
    g.globalAlpha = a == null ? 1 : a;
    R(g, x - 1, y - 1, w + 2, h + 2, COR.contorno); g.fillStyle = 'rgba(32,24,42,0.9)'; g.fillRect(Math.round(x), Math.round(y), w, h);
    R(g, x, y, w, 1, 'rgba(255,255,255,0.14)'); R(g, x, y + h - 1, w, 1, 'rgba(0,0,0,0.3)');
    g.globalAlpha = 1;
  }
  // a sombra de um desenho (a silhueta escura, deslocada para baixo e para a direita: a luz vem de cima, à esquerda)
  const SOMBRA = new WeakMap();
  function sombraDe(cv) {
    let s = SOMBRA.get(cv);
    if (!s) { s = document.createElement('canvas'); s.width = cv.width; s.height = cv.height; const g = s.getContext('2d'); g.drawImage(cv, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = 'rgba(16,10,6,0.32)'; g.fillRect(0, 0, s.width, s.height); SOMBRA.set(cv, s); }
    return s;
  }
  // a sombra oval no chão (na bancada): largura w, centro x, y
  function oval(g, x, y, w, a) {
    g.fillStyle = 'rgba(40,20,8,' + (a || 0.28) + ')';
    const h = Math.max(2, Math.round(w / 8));
    for (let i = 0; i < h; i++) { const q = Math.sqrt(1 - Math.pow((i - (h - 1) / 2) / (h / 2), 2)), lw = Math.round(w * q); g.fillRect(Math.round(x - lw / 2), Math.round(y - h / 2 + i), lw, 1); }
  }
  // o visto e o xis em pixel (5 × 5)
  function visto(g, x, y, ok) {
    const c = ok ? '#2f9c52' : '#d8433b', L = ok ? [[0, 2], [1, 3], [2, 4], [3, 3], [4, 2], [5, 1], [6, 0]] : [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [4, 0], [3, 1], [1, 3], [0, 4]];
    for (const [a, b] of L) { R(g, x + a - 1, y + b - 1, 3, 3, COR.contorno); }
    for (const [a, b] of L) R(g, x + a, y + b, 1, 1, c === '#2f9c52' ? '#7ee89a' : '#ff8a7a');
    for (const [a, b] of L) R(g, x + a, y + b + 1, 1, 1, c);
  }

  Agro.Combater = function (c) {
    const k = c.k, C = CFG.COMBATER, CU = D.CULTURAS[k], BE = D.BESTIARIO;
    const toqueTela = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    const e = { nome: 'Combater', faz: DIZ[0], sabia: CU.sabia2, ativa: false };
    const st = { t: 0, m: 0, mt: 0, desliza: 0, de: -1, fim: 0, concluiu: false, faixa: 0, mouse: null,
      r: { produto: null, produtoErros: 0, epiTempo: 0, epiRecusas: 0, dose: 0, doseErros: 0, cobertura: 0, sobre: 0, abelhas: 0, batidas: 0, sobrou: 0, trator: 0 } };
    e.st = st;

    /* ================================================================ 1 · PRODUTO */
    const M1 = (function () {
      const m = { cartas: embaralha(CU.produtos.map((p) => ({ p, fora: false, sacode: 0, brilho: 0 }))), reage: null, motivo: null, certo: null, sobre: -1 };
      function lay(w, h) {
        const cw = Math.min(w - 10, 300), ch = clamp(Math.floor((h - 35) / 3) - 4, 46, 58), x = Math.round((w - cw) / 2), top = Math.max(25, Math.round((h - 3 * (ch + 5)) / 2) + 6);
        return m.cartas.map((_, i) => [x, top + i * (ch + 5), cw, ch]);
      }
      m.entra = () => { m.t0 = st.t; };
      m.lay = lay;
      m.update = (dt) => {
        for (const ca of m.cartas) { if (ca.sacode > 0) ca.sacode -= dt; ca.brilho += ((m.sobre === m.cartas.indexOf(ca) && !ca.fora && !m.certo ? 1 : 0) - ca.brilho) * Math.min(1, dt * 12); }
        if (m.reage) m.reage.t += dt;
        if (m.motivo) m.motivo.t += dt;
        if (m.certo && (m.certo.t += dt) > 1.25 && !m.certo.foi) { m.certo.foi = true; proximo(); }
      };
      function quem(p) { return p.alvo !== CU.principal ? 'praga' : p.cultura !== k ? 'planta' : 'abelha'; }
      m.toque = (tipo, x, y, w, h) => {
        const L = lay(w, h), i = L.findIndex((r) => dentro(x, y, r));
        if (tipo === 'move' || tipo === 'down') { if (i !== m.sobre && i >= 0 && !m.cartas[i].fora) c.som('ag_carta'); m.sobre = i; }
        if (tipo !== 'down' || i < 0 || m.certo) return;
        const ca = m.cartas[i]; if (ca.fora) return;
        if (ca.p.certo) {
          m.certo = { i, t: 0 }; st.r.produto = ca.p;
          c.som('ag_certo'); c.faisca(L[i][0] + 24, L[i][1] + L[i][3] / 2, COR.amarelo, 16); c.hitstop(2);
          c.fala('Esse mesmo!', L[i][0] + L[i][2] / 2, L[i][1] - 2, COR.amarelo);
          m.reage = null; m.motivo = null;
        } else {
          ca.fora = true; ca.sacode = 0.45; st.r.produtoErros++;
          const q = quem(ca.p), E = D.ERRO_PRODUTO[q];
          m.reage = { q, i, t: 0, fala: E.falas[Math.floor(Math.random() * E.falas.length)] };
          m.motivo = { txt: E.motivo(ca.p, CU.principal), t: 0 }; st.faixa = 99;
          c.som('ag_errado'); c.tremer(0.08);
        }
      };
      m.cursor = () => (m.sobre >= 0 && !m.cartas[m.sobre].fora && !m.certo ? 'pointer' : 'default');
      m.dica = (w, h) => { const L = lay(w, h), r = L[m.cartas.findIndex((ca) => ca.p.certo)] || L[0]; return [[r[0] + r[2] - 20, r[1] + r[3] / 2]]; };
      function icone(g, x, y, sw, sh, desenha) { g.save(); g.beginPath(); g.rect(x, y, sw, sh); g.clip(); desenha(); g.restore(); }
      m.draw = (g, w, h, t) => {
        bancada(g, w, h);
        const L = lay(w, h);
        m.cartas.forEach((ca, i) => {
          let [x, y, cw, ch] = L[i];
          if (ca.sacode > 0) x += Math.round(Math.sin(ca.sacode * 60) * 3 * (ca.sacode / 0.45));
          if (m.certo && m.certo.i !== i) { g.globalAlpha = Math.max(0.15, 1 - m.certo.t * 2); }
          const sobe = Math.round(ca.brilho * 1.5) + (m.certo && m.certo.i === i ? Math.round(volta(Math.min(1, m.certo.t * 3)) * 3) : 0);
          y -= sobe;
          Bio.caixa(g, x, y, cw, ch, ca.fora ? '#d8d2c2' : COR.creme, { borda: m.certo && m.certo.i === i ? '#2f9c52' : ca.brilho > 0.5 ? COR.azulE : COR.contorno });
          // a embalagem (balança um pouco com o mouse em cima)
          const emb = Ob.embalagem(ca.p.emb, { faixa: ca.p.faixa }), by = Math.round(ch / 2 - 22) + (ca.brilho > 0.5 ? Math.round(Math.sin(t * 9)) : 0);
          g.drawImage(emb, x + 3, y + by);
          escreve(g, ca.p.nome, x + 46, y + 5, ca.fora ? COR.cinzaE : COR.azulE);
          // os 3 ícones: praga-alvo, plantação, abelha
          const sw = Math.min(44, Math.floor((cw - 50) / 3)), sy = y + 14, sh = ch - 26;
          const slot = (j, rotulo, desenha, ok) => {
            const sx = x + 46 + j * sw;
            R(g, sx, sy, sw - 3, sh, ca.fora ? 'rgba(0,0,0,0.06)' : 'rgba(80,60,30,0.1)');
            icone(g, sx, sy, sw - 3, sh, desenha.bind(null, sx + (sw - 3) / 2, sy + sh / 2));
            if (ok != null) visto(g, sx + sw - 11, sy + 1, ok);
            escreve(g, rotulo, sx + (sw - 3) / 2, y + ch - 11, COR.cinzaE, { alinha: 'c' });
          };
          slot(0, 'praga', (cx, cy) => I.desenha(g, ca.p.alvo, { estado: 'parado', f: Math.floor(t * 4 + i), dir: 0 }, cx - Math.max(0, Math.round((I.INFO[ca.p.alvo].tam - 24) / 2)), cy));
          slot(1, ca.p.cultura === 'caupi' ? 'caupi' : ca.p.cultura, (cx, cy) => g.drawImage(La.planta(ca.p.cultura, 2, 1, false), Math.round(cx - 20), Math.round(cy - 20)));
          slot(2, 'abelha', (cx, cy) => I.desenha(g, 'abelha', { estado: 'parado', f: Math.floor(t * 6), dir: 0, nivel: ca.p.abelha ? 0 : 2 }, cx - 2, cy), ca.p.abelha);
          if (ca.fora && !(m.reage && m.reage.i === i && m.reage.t < C.PRODUTO.fala + 0.4)) { // o carimbo vermelho "NÃO" (depois que quem reagiu sai)
            const sw2 = larg('NÃO', 1) + 8, sx2 = x + cw - sw2 - 8, sy2 = y + Math.round(ch / 2) - 7;
            R(g, sx2 - 1, sy2 - 1, sw2 + 2, 15, '#97231e'); R(g, sx2, sy2, sw2, 13, '#d8433b'); R(g, sx2 + 1, sy2 + 1, sw2 - 2, 1, '#ff9a8a');
            escreve(g, 'NÃO', sx2 + 4, sy2 + 3, COR.branco);
          }
          if (m.certo && m.certo.i === i) { const a = clamp(m.certo.t * 4, 0, 1); g.globalAlpha = a; escreve(g, 'CERTO!', x + cw - 6, y + 5, '#2f9c52', { alinha: 'd' }); g.globalAlpha = 1; }
          g.globalAlpha = 1;
        });
        // o motivo, em uma linha, embaixo
        const fala = m.motivo && m.motivo.t < 4 ? m.motivo.txt : null;
        if (fala) { const L2 = Bio.quebra(fala, w - 16, 1).slice(0, 2), y0 = L2.length > 1 ? 4 : 8; placa(g, 4, 3, w - 8, 19); R(g, 4, 21, w - 8, 1, '#ff9a78'); L2.forEach((s, i) => escreve(g, s, w / 2, y0 + i * 9, '#ffb59a', { alinha: 'c' })); }
        // quem reage ao erro pula de dentro do cartão errado (com a volta que passa e assenta) e fala
        if (m.reage && m.reage.t < C.PRODUTO.fala + 0.4) {
          const r = m.reage, [x, y, cw, ch] = L[r.i], ent = r.t < 0.35 ? volta(r.t / 0.35) : 1, sai = r.t > C.PRODUTO.fala ? 1 - (r.t - C.PRODUTO.fala) / 0.4 : 1;
          const bx = x + cw - 22, by = y + ch / 2 + Math.round((1 - ent) * ch * 0.5) - Math.round(Math.abs(Math.sin(r.t * 9)) * 2);
          g.globalAlpha = clamp(sai, 0, 1);
          g.save(); g.beginPath(); g.rect(x + 2, y + 2, cw - 4, ch - 4); g.clip();
          if (r.q === 'praga') I.desenha(g, CU.principal, { estado: 'anda', f: Math.floor(r.t * 14), dir: 12 + (Math.floor(r.t * 6) % 2 ? 1 : -1), nivel: 0 }, bx - 2, by);
          else if (r.q === 'abelha') I.desenha(g, 'abelha', { estado: 'ofendida', f: Math.floor(r.t * 6), dir: 12, nivel: 0 }, bx, by);
          else g.drawImage(La.planta(k, 2, 2, false), Math.round(bx - 20 + Math.sin(r.t * 20) * (r.t < 0.8 ? 1.5 : 0)), Math.round(by - 20));
          g.restore();
          if (r.t > 0.2 && r.t < C.PRODUTO.fala) balaoLado(g, r.fala, bx - 14, by);
          g.globalAlpha = 1;
        }
      };
      return m;
    })();

    /* ================================================================ 2 · EPI */
    const M2 = (function () {
      const PECAS = embaralha(Ob.PECAS.slice());
      const m = { pecas: PECAS.map((nome) => ({ nome, vestida: false, voa: null })), epi: {}, t: 0, pega: null, recusa: 0, pulo: 0, pronto: 0, z: zoom(40, 40) };
      // onde cada peça vai no boneco (px no quadro de 40 × 40 do boneco, pés em 20, 36)
      const ALVO = { bone: [20, 13], viseira: [20, 19], respirador: [20, 22], macacao: [20, 27], luvas: [20, 29], botas: [20, 34] };
      const ESC = 2;
      function lay(w, h) {
        const deitado = w > h * 1.15, bw = 40 * ESC, bh = 40 * ESC, P = 34;
        if (deitado) {
          const bx = Math.round(w / 2 - bw / 2), by = Math.round(h / 2 - bh / 2) - 4;
          const sl = m.pecas.map((_, i) => { const col = i < 3 ? -1 : 1, lin = i % 3; return [Math.round(w / 2 + col * (bw / 2 + 18 + P / 2) - P / 2 + col * 4), Math.round(h / 2 - 1.5 * (P + 10) + lin * (P + 10)) - 4, P, P]; });
          return { bx, by, sl, bot: [Math.round(w / 2 - 50), Math.min(h - 24, by + bh + 4), 100, 20] };
        }
        // em pé: o boneco em cima e as peças em 2 colunas de 3, com o nome embaixo de cada uma
        const alto = bh + 8 + 3 * (P + 12) + 26, by = Math.max(24, Math.round((h - alto) / 2) + 8), bx = Math.round(w / 2 - bw / 2), dx = Math.min(44, Math.round(w / 4));
        const sl = m.pecas.map((_, i) => { const lin = Math.floor(i / 2), col = i % 2; return [Math.round(w / 2 + (col ? dx : -dx) - P / 2), by + bh + 8 + lin * (P + 12), P, P]; });
        return { bx, by, sl, bot: [Math.round(w / 2 - 50), by + bh + 8 + 3 * (P + 12) + 2, 100, 20] };
      }
      const falta = () => m.pecas.filter((p) => !p.vestida && !p.voa);
      m.entra = () => { m.t = 0; c.novaDica(); };
      m.lay = lay;
      function veste(p, de) {
        p.voa = { t: 0, de };
        c.som('veste');
      }
      m.update = (dt) => {
        if (!m.pronto) m.t += dt;
        if (m.recusa > 0) m.recusa -= dt;
        if (m.pulo > 0) m.pulo -= dt;
        for (const p of m.pecas) if (p.voa && (p.voa.t += dt) > 0.24) {
          p.voa = null; p.vestida = true; m.epi[p.nome] = true; m.pulo = 0.22;
          const L = lay(c.w(), c.h()), a = ALVO[p.nome];
          c.faisca(L.bx + a[0] * ESC, L.by + a[1] * ESC, COR.branco, 6);
          if (m.pecas.every((q) => q.vestida)) { m.pronto = 0.01; st.r.epiTempo = m.t; c.som('ag_certo'); c.fala(m.t <= C.EPI.tempo ? 'Equipado! ' + virgula(m.t) + ' s' : 'Equipado!', L.bx + 40, L.by - 4, COR.amarelo); }
        }
        if (m.pronto && (m.pronto += dt) > 1.1 && !m.foi) { m.foi = true; proximo(); }
      };
      m.botoes = [mostra(new Bio.Botao({ rotulo: 'Ir pulverizar', cor: COR.verdeC,
        r: () => { const L = lay(c.w(), c.h()), [cx, cy] = c.cena(); return [cx + L.bot[0], cy + L.bot[1], L.bot[2], L.bot[3]]; },
        acao: () => {
          if (falta().length) { m.recusa = 1.6; st.r.epiRecusas++; c.som('ag_errado'); const L = lay(c.w(), c.h()); c.fala('Sem EPI? Nem pensar!', L.bx + 40, L.by - 6, '#ff9a78'); c.tremer(0.06); }
        } }), () => !m.pronto && st.m === 1 && !st.desliza)];
      m.toque = (tipo, x, y, w, h) => {
        if (m.pronto) return;
        const L = lay(w, h);
        if (tipo === 'move' && m.pega) { m.pega.x = x; m.pega.y = y; if (Math.hypot(x - m.pega.x0, y - m.pega.y0) > 5) m.pega.arrastou = true; }
        if (tipo === 'down') {
          const i = L.sl.findIndex((r) => dentro(x, y, [r[0] - 2, r[1] - 2, r[2] + 4, r[3] + 4]));
          if (i >= 0 && !m.pecas[i].vestida && !m.pecas[i].voa) m.pega = { i, x, y, x0: x, y0: y, arrastou: false };
        }
        if ((tipo === 'up' || tipo === 'cancel') && m.pega) {
          const p = m.pecas[m.pega.i], sobre = dentro(x, y, [L.bx, L.by, 80, 80]);
          if (tipo === 'up' && (!m.pega.arrastou || sobre)) veste(p, m.pega.arrastou ? [x, y] : [L.sl[m.pega.i][0] + 17, L.sl[m.pega.i][1] + 17]);
          m.pega = null;
        }
      };
      m.cursor = () => (m.pega ? 'grabbing' : 'pointer');
      m.dica = (w, h) => { const L = lay(w, h), i = m.pecas.findIndex((p) => !p.vestida); if (i < 0) return null; const r = L.sl[i]; return [[r[0] + 17, r[1] + 17], [L.bx + 40, L.by + 44]]; };
      m.draw = (g, w, h, t) => {
        bancada(g, w, h);
        const L = lay(w, h), look = (DL.meuLook && DL.meuLook()) || null;
        // o boneco em 2× (o "close" do vestiário)
        const z = m.z, nega = m.recusa > 0 ? Math.round(Math.sin(m.recusa * 30) * (m.recusa / 1.6) * 1.2) : 0;
        z.g.clearRect(0, 0, 40, 40);
        Ob.boneco(z.g, look, 20 + nega, 36 - (m.pulo > 0 ? Math.round(Math.sin((m.pulo / 0.22) * Math.PI) * 1.5) : 0), m.epi, { estado: m.pronto ? 'comemora' : 'parado', t: m.pronto || t, sombra: true });
        cola(g, z, L.bx, L.by, ESC);
        // o tempo: uma barra embaixo do boneco
        const kk = clamp(1 - m.t / C.EPI.tempo, 0, 1), bw = 44, bx = L.bx + 14, by = L.by + 6;
        if (!m.pronto) { R(g, bx, by, bw, 3, 'rgba(20,14,26,0.6)'); R(g, bx, by, Math.round(bw * kk), 3, kk > 0.4 ? '#5dd47a' : kk > 0.15 ? COR.amarelo : '#ff6b5e'); }
        if (!m.pronto) escreve(g, Math.max(0, C.EPI.tempo - m.t).toFixed(0) + ' s', bx + bw + 4, by - 2, kk > 0.15 ? COR.branco : '#ff6b5e', { contorno: COR.contorno });
        // as peças
        m.pecas.forEach((p, i) => {
          const r = L.sl[i];
          const faltando = m.recusa > 0 && !p.vestida && !p.voa && Math.floor(m.recusa * 8) % 2;
          Bio.caixa(g, r[0], r[1], r[2], r[3], p.vestida ? '#cfc8b4' : faltando ? '#ffb5a0' : COR.creme, { sombra: !p.vestida });
          if (!p.vestida && !p.voa && !(m.pega && m.pega.i === i && m.pega.arrastou)) g.drawImage(Ob.peca(p.nome), r[0] + 3, r[1] + 3 + (Math.sin(t * 3 + i) > 0.9 ? -1 : 0));
          if (p.vestida) visto(g, r[0] + 13, r[1] + 14, true);
          escreve(g, Ob.NOME[p.nome], r[0] + r[2] / 2, r[1] + r[3] + 1, COR.branco, { alinha: 'c', contorno: COR.contorno });
        });
        // a peça sendo arrastada ou voando para o corpo
        if (m.pega && m.pega.arrastou) g.drawImage(Ob.peca(m.pecas[m.pega.i].nome), Math.round(m.pega.x - 14), Math.round(m.pega.y - 14));
        for (const p of m.pecas) if (p.voa) {
          const q = volta(p.voa.t / 0.24), a = ALVO[p.nome], tx = L.bx + a[0] * ESC, ty = L.by + a[1] * ESC;
          g.drawImage(Ob.peca(p.nome), Math.round(p.voa.de[0] + (tx - p.voa.de[0]) * q - 14), Math.round(p.voa.de[1] + (ty - p.voa.de[1]) * q - 14 - Math.sin(Math.min(1, p.voa.t / 0.24) * Math.PI) * 10));
        }
      };
      return m;
    })();

    /* ================================================================ 3 · MEDIR */
    const M3 = (function () {
      const Z = C.MEDIR[k], ESC = 2;
      const m = { nivel: 0, segura: 0, enche: false, solto: 0, pinga: 0, derrama: 0, estado: 'medir', et: 0, tanque: 0.5, mix: 0, msg: null, zp: zoom(30, 66), zt: zoom(60, 52), ze: zoom(40, 44), som: 0 };
      function lay(w, h) {
        const deitado = w > h * 1.1;
        if (deitado) { const px = Math.round(w / 2 - 70), tx = Math.round(w / 2 + 6); return { px, py: Math.round(h / 2 - 66 + 6), tx, ty: Math.round(h / 2 - 52 + 26), deitado }; }
        return { px: Math.round(w / 2 - 50), py: 24, tx: Math.round(w / 2 - 60), ty: 24 + 132 + 6, deitado };
      }
      m.entra = () => { c.novaDica(); };
      m.lay = lay;
      const p = () => st.r.produto || CU.produtos.find((q) => q.certo);
      function avalia() {
        const v = m.nivel;
        if (v > Z[1]) { m.estado = 'passou'; m.et = 0; st.r.doseErros++; m.msg = { txt: 'Passou da marca! Volta pro frasco.', cor: '#ff9a78', t: 0 }; c.som('ag_errado'); }
        else if (v < Z[0]) { m.msg = { txt: 'Falta um pouco: segure de novo.', cor: COR.amarelo, t: 0 }; }
        else { m.estado = 'certo'; m.et = 0; st.r.dose = v; m.msg = { txt: 'Na medida! ' + virgula(v * 10) + ' medidas', cor: '#9ee6a6', t: 0 }; c.som('ag_certo'); const L = lay(c.w(), c.h()); c.faisca(L.px + 15 * ESC, L.py + 20, COR.amarelo, 12); }
      }
      m.update = (dt) => {
        if (m.msg) m.msg.t += dt;
        m.et += dt;
        if (m.estado === 'medir') {
          if (m.enche) {
            m.segura += dt;
            const v = C.MEDIR.VAZAO[0] + (C.MEDIR.VAZAO[1] - C.MEDIR.VAZAO[0]) * clamp(m.segura / C.MEDIR.RAMPA, 0, 1);
            m.nivel += v * dt;
            if ((m.som -= dt) <= 0) { m.som = 0.09; c.som('ag_enche', Math.min(1, m.nivel)); }
            if (m.nivel >= 1) { m.nivel = 1; m.enche = false; m.estado = 'derramou'; m.et = 0; st.r.doseErros++; m.msg = { txt: 'Transbordou! Melou a bancada toda!', cor: '#ff9a78', t: 0 }; c.som('ag_transborda'); c.tremer(0.14); const L = lay(c.w(), c.h()); c.faisca(L.px + 30, L.py + 8, p().calda, 14); }
          } else if (m.solto > 0) {
            // as últimas gotas ainda caem depois de soltar
            if (m.pinga > 0) { const d = Math.min(m.pinga, dt * 0.08); m.nivel += d; m.pinga -= d; }
            if ((m.solto -= dt) <= 0) avalia();
          }
        } else if (m.estado === 'derramou') {
          m.derrama = Math.min(1, m.derrama + dt * 2);
          if (m.et > 1.8) { m.estado = 'medir'; m.nivel = 0; m.derrama = 0; m.segura = 0; }
        } else if (m.estado === 'passou') {
          if (m.et > 0.9) m.nivel = Math.max(0, m.nivel - dt * 1.2);
          if (m.et > 0.9 && m.nivel <= 0) { m.estado = 'medir'; m.segura = 0; }
        } else if (m.estado === 'certo') {
          // a proveta vai até o tanque e despeja; o tanque mistura
          if (m.et > 0.7 && !m.despejou) { m.despejou = true; c.som('ag_despeja'); }
          if (m.et > 0.9) { const d = Math.min(m.nivel, dt * 0.9); m.nivel -= d; m.mix = clamp(m.mix + d * 1.6 / Math.max(0.2, st.r.dose), 0, 1); m.tanque = 0.5 + m.mix * 0.12; }
          if (m.et > 3.4 && !m.foi) { m.foi = true; proximo(); }
        }
      };
      function comeca() { if (m.estado !== 'medir' || m.solto > 0 && m.nivel > Z[1]) return; m.enche = true; m.segura = 0; m.solto = 0; }
      function para() { if (!m.enche) return; m.enche = false; m.solto = C.MEDIR.ESPERA; m.pinga = C.MEDIR.PINGA * clamp(m.segura / C.MEDIR.RAMPA, 0.3, 1); }
      m.toque = (tipo) => { if (tipo === 'down') comeca(); if (tipo === 'up' || tipo === 'cancel') para(); };
      m.tecla = (ev) => { if (ev.key === ' ' || ev.key === 'Enter') { if (!ev.repeat) comeca(); return true; } return false; };
      m.teclaSolta = (ev) => { if (ev.key === ' ' || ev.key === 'Enter') para(); };
      m.cursor = () => 'pointer';
      m.dica = (w, h) => { const L = lay(w, h); return [[L.px + 30, L.py + 40], [L.px + 30, L.py + 40], [L.px + 30, L.py + 41]]; };
      m.draw = (g, w, h, t) => {
        bancada(g, w, h);
        const L = lay(w, h), pr = p();
        // a proveta em 2× (com o frasco do produto pingando quando segura)
        const zp = m.zp; zp.g.clearRect(0, 0, 30, 66);
        Ob.proveta(zp.g, 15, 64, m.nivel, { cor: pr.calda, zona: Z, derrama: m.derrama });
        // pronta: a proveta chega perto do tanque e despeja num fio que cai na tampa
        let px = L.px, py = L.py;
        const destX = L.deitado ? L.px + 24 : w - 52, destY = L.deitado ? L.py - 10 : L.py;
        if (m.estado === 'certo') { const q = volta(clamp((m.et - 0.1) / 0.6, 0, 1)); px += Math.round((destX - L.px) * q); py += Math.round((destY - L.py) * q); }
        oval(g, px + 30, L.py + 128, 46); cola(g, zp, px, py, ESC);
        // transbordou: escorre pelos dois lados do vidro e vira uma poça grande na bancada
        if (m.estado === 'derramou') {
          const d = m.derrama, pe = L.py + 128, esc = Math.round(d * 118);
          for (const [x, atraso] of [[L.px + 14, 0], [L.px + 46, 0.15], [L.px + 44, 0.35], [L.px + 16, 0.5]]) { const h2 = Math.max(0, Math.min(esc, Math.round((d - atraso) * 150))); if (h2 > 0) { R(g, x, L.py + 8, 2, h2, pr.calda); R(g, x, L.py + 8 + h2, 2, 2, mistura(pr.calda, '#ffffff', 0.4)); } }
          const pw = Math.round(16 + d * 70);
          R(g, L.px + 30 - pw / 2, pe - 1, pw, 3, pr.calda); R(g, L.px + 30 - pw / 2 + 4, pe - 2, pw - 8, 1, pr.calda); R(g, L.px + 30 - pw / 2 + 6, pe - 1, Math.round(pw * 0.3), 1, mistura(pr.calda, '#ffffff', 0.5));
        }
        if (m.estado === 'certo' && m.et > 0.75 && m.nivel > 0.005) {
          fio(g, px + 44, py + 6, L.tx + 60, L.ty + 6, pr.calda, t, 8);
        }
        // o frasco do produto ao lado, com o fio caindo na boca da proveta enquanto segura
        const emb = Ob.embalagem(pr.emb, { faixa: pr.faixa });
        if (m.estado === 'medir' || m.estado === 'passou') {
          const ex = L.deitado ? L.px - 78 : w - 84, ey = L.py - (L.deitado ? 14 : -4) - (m.enche ? 3 : 0);
          oval(g, ex + 40, ey + 84, 54); m.ze.g.clearRect(0, 0, 40, 44); m.ze.g.drawImage(emb, 0, 0); cola(g, m.ze, ex, ey, ESC);
          if (m.enche) {
            // o fio sai do bico do frasco e cai em arco na boca da proveta
            const bico = L.deitado ? [ex + 56, ey + 16] : [ex + 16, ey + 16];
            fio(g, bico[0], bico[1], L.px + 30, L.py + 12, pr.calda, t, 3);
          }
        }
        // o tanque em 2× (a água vai ganhando a cor da calda)
        const zt = m.zt; zt.g.clearRect(0, 0, 60, 52);
        Ob.tanque(zt.g, 30, 50, m.tanque, { produto: m.mix > 0.02, cor: mistura('#69a8e0', pr.calda, clamp(m.mix, 0, 1)), mexe: m.mix > 0 && m.et < 3.2 ? t : 0, espuma: m.mix > 0.3 ? Math.min(1, (m.mix - 0.3) * 2) : 0 });
        oval(g, L.tx + 62, L.ty + 100, 118); cola(g, zt, L.tx, L.ty, ESC);
        // o número grande (em medidas fictícias) e a zona
        if (m.estado !== 'certo' || m.et < 0.6) {
          const nx = L.deitado ? L.px - 6 : w - 8, ny = L.deitado ? L.py + 84 : L.py + 96, na = m.nivel >= Z[0] && m.nivel <= Z[1], al = 'd';
          escreve(g, virgula(m.nivel * 10), nx, ny, na ? '#9ee6a6' : m.nivel > Z[1] ? '#ff9a78' : COR.branco, { esc: 2, alinha: al, contorno: COR.contorno });
          escreve(g, 'medidas', nx, ny + 16, COR.cremeE, { alinha: al, contorno: COR.contorno });
          escreve(g, 'verde: ' + virgula(Z[0] * 10) + ' a ' + virgula(Z[1] * 10), nx, ny + 26, '#7ee89a', { alinha: al, contorno: COR.contorno });
        }
        if (m.msg && m.msg.t < 2.2) { const a = clamp((2.2 - m.msg.t) / 0.3, 0, 1); const lw = Math.min(w - 8, larg(m.msg.txt, 1) + 12); placa(g, Math.round(w / 2 - lw / 2), h - 18, lw, 13, a); g.globalAlpha = a; escreve(g, m.msg.txt, w / 2, h - 15, m.msg.cor, { alinha: 'c' }); g.globalAlpha = 1; }
      };
      return m;
    })();

    /* ================================================================ 4 · TRATOR */
    const M4 = (function () {
      const T = C.TRATOR, Q = T[k], CEL = T.CELULA, MG = T.MARGEM;
      const fw = Q.comp, fh = Q.faixas * T.FAIXA, W = fw + MG * 2, H = fh + MG * 2, fx = MG, fy = MG;
      const nx = Math.ceil(fw / CEL), ny = Math.ceil(fh / CEL), N = nx * ny;
      const t0 = new Float32Array(N).fill(-1), rep = new Uint8Array(N), fora = new Uint8Array(N);
      const m = { tr: { x: fx - 26, y: fy + T.FAIXA / 2, ang: 0, vel: 0, dist: 0, bate: 0 }, cam: null, keys: {}, joy: null, t: 0, feitas: 0, repetidas: 0, uteis: N,
        calda: 0, cap: 0, parts: [], abelhas: [], obs: [], plantas: [], acabou: null, motor: 0, jato: 0, msgT: 0, aviso: null, poca: 0, somPoca: 0 };
      // os obstáculos dentro da lavoura (longe da entrada e uns dos outros)
      const lugares = [];
      const sorteia = (raio) => { for (let i = 0; i < 60; i++) { const x = rnd(fx + 50, fx + fw - 24), y = rnd(fy + 16, fy + fh - 16); if (lugares.every((l) => Math.hypot(l[0] - x, l[1] - y) > 52)) { lugares.push([x, y]); return [Math.round(x), Math.round(y)]; } } return null; };
      for (const [tipo, n, raio] of [['pedra', Q.pedras, 7], ['toco', Q.tocos, 6], ['poca', Q.pocas, 10]]) for (let i = 0; i < n; i++) { const p = sorteia(raio); if (p) m.obs.push({ tipo, x: p[0], y: p[1], r: raio }); }
      // os quadradinhos embaixo dos obstáculos não contam (ali não tem planta)
      for (const o of m.obs) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const cx = fx + i * CEL + CEL / 2, cy = fy + j * CEL + CEL / 2; if (Math.hypot(cx - o.x, cy - o.y) < o.r) fora[j * nx + i] = 1; }
      m.uteis = N - fora.reduce((a, b) => a + b, 0);
      m.cap = m.uteis * (1 + Q.sobra); m.calda = m.cap;
      // a colmeia no carreador, do lado de baixo; as abelhas visitam a borda da lavoura
      const colmeia = [Math.round(fx + fw * rnd(0.35, 0.7)), Math.round(fy + fh + MG * 0.55)];
      for (let i = 0; i < Q.abelhas; i++) m.abelhas.push({ x: colmeia[0], y: colmeia[1], ang: -Math.PI / 2, fora: rnd(1, 5) + i * 2.5, visita: 0, alvo: null, r: Agro.Reacao.bicho(), ofendida: 0, pegou: 0, seed: Math.random() * 9, anim: 0 });
      // as plantas: fileiras ao longo do talhão, com as linhas de tráfego (os rastros) vazias no meio de cada faixa
      const GR = { soja: [15, 13], milho: [16, 15], caupi: [15, 14] }[k];
      for (let y = fy + 6; y < fy + fh - 3; y += GR[1]) {
        const faixa = Math.floor((y - fy) / T.FAIXA), meio = fy + faixa * T.FAIXA + T.FAIXA / 2;
        if (Math.abs(Math.abs(y - meio) - 9) < 4) continue;   // a linha de tráfego: as rodas passam aqui
        for (let x = fx + 6 + ((y / GR[1]) % 2 ? GR[0] / 2 : 0); x < fx + fw - 4; x += GR[0]) {
          if (m.obs.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + 6)) continue;
          m.plantas.push({ x: Math.round(x + rnd(-1, 1)), y: Math.round(y), v: Math.floor(Math.random() * 4), cel: Math.floor((y - fy) / CEL) * nx + Math.floor((x - fx) / CEL), sacode: 0 });
        }
      }
      // o chão pronto: o talhão, o carreador mais seco, os rastros e a cerca
      let chao = null, ov = null, ovg = null, mapa = null, mg2 = null;
      function monta() {
        if (chao) return;
        chao = document.createElement('canvas'); chao.width = W; chao.height = H;
        const g = chao.getContext('2d'), tile = La.chao(k);
        for (let y = 0; y < H; y += 32) for (let x = 0; x < W; x += 32) g.drawImage(tile, x, y);
        // o carreador: mais claro e seco, com pedrinhas
        g.fillStyle = 'rgba(240,214,160,0.28)'; g.fillRect(0, 0, W, fy - 2); g.fillRect(0, fy + fh + 2, W, H - fy - fh - 2); g.fillRect(0, fy - 2, fx - 2, fh + 4); g.fillRect(fx + fw + 2, fy - 2, W - fx - fw - 2, fh + 4);
        for (let i = 0; i < W * H / 260; i++) { const x = Math.floor(Math.random() * W), y = Math.floor(Math.random() * H); if (x > fx - 3 && x < fx + fw + 3 && y > fy - 3 && y < fy + fh + 3) continue; g.fillStyle = Math.random() < 0.5 ? 'rgba(255,240,210,0.5)' : 'rgba(60,40,20,0.3)'; g.fillRect(x, y, 1, 1); }
        // a borda do talhão (um sulco escuro) e os rastros das rodas
        g.fillStyle = 'rgba(30,18,10,0.35)'; g.fillRect(fx - 2, fy - 2, fw + 4, 1); g.fillRect(fx - 2, fy + fh + 1, fw + 4, 1); g.fillRect(fx - 2, fy - 2, 1, fh + 4); g.fillRect(fx + fw + 1, fy - 2, 1, fh + 4);
        for (let f = 0; f < Q.faixas; f++) { const meio = fy + f * T.FAIXA + T.FAIXA / 2; for (const d of [-9, 9]) { g.fillStyle = 'rgba(30,18,10,0.22)'; g.fillRect(fx, meio + d - 1, fw, 3); g.fillStyle = 'rgba(255,240,210,0.12)'; for (let x = fx; x < fx + fw; x += 4) g.fillRect(x, meio + d - 1, 2, 1); } }
        // a cerca em volta de tudo
        for (let x = 0; x < W; x += 32) { g.drawImage(La.cerca(false), x, 0); g.drawImage(La.cerca(false), x, H - 10); }
        for (let y = 0; y < H; y += 32) { g.drawImage(La.cerca(true), 0, y); g.drawImage(La.cerca(true), W - 10, y); }
        // a colmeia e as flores da borda (onde as abelhas trabalham)
        g.drawImage(La.obstaculo('colmeia'), colmeia[0] - 16, colmeia[1] - 16);
        for (let i = 0; i < 26; i++) { const x = Math.round(colmeia[0] + rnd(-60, 60)), y = Math.round(fy + fh + 4 + rnd(0, 10)); g.fillStyle = ['#f6d478', '#ffffff', '#e8a0e0'][i % 3]; g.fillRect(x, y, 1, 1); g.fillStyle = '#4e8a3a'; g.fillRect(x, y + 1, 1, 1); }
        // a camada da cobertura (1 px por quadradinho) e o mapinha
        ov = document.createElement('canvas'); ov.width = nx; ov.height = ny; ovg = ov.getContext('2d');
        mapa = document.createElement('canvas'); mapa.width = nx; mapa.height = ny; mg2 = mapa.getContext('2d');
        mg2.fillStyle = '#5a4a3a'; mg2.fillRect(0, 0, nx, ny);
        for (let i = 0; i < N; i++) if (fora[i]) { mg2.fillStyle = '#8a8478'; mg2.fillRect(i % nx, Math.floor(i / nx), 1, 1); }
      }
      function marca(i, cor, corMapa) { ovg.fillStyle = cor; ovg.clearRect(i % nx, Math.floor(i / nx), 1, 1); ovg.fillRect(i % nx, Math.floor(i / nx), 1, 1); mg2.fillStyle = corMapa; mg2.fillRect(i % nx, Math.floor(i / nx), 1, 1); }
      const naLavoura = (x, y, f) => x > fx - f && y > fy - f && x < fx + fw + f && y < fy + fh + f;
      const barraAberta = () => naLavoura(m.tr.x, m.tr.y, 22);
      // (quem manda é onde a BARRA está, 21 px atrás do trator: ela molha até a última planta da faixa)
      const pulveriza = () => { const a = m.tr.ang; return !m.acabou && m.calda > 0 && barraAberta() && Math.abs(m.tr.vel) > 8 && naLavoura(m.tr.x - Math.cos(a) * 21, m.tr.y - Math.sin(a) * 21, 2); };
      m.entra = () => { c.novaDica(); m.keys = {}; m.joy = null; };
      m.sai = () => { m.keys = {}; m.joy = null; };
      m.mundo = { fx, fy, fw, fh, W, H, nx, ny };
      function entrada() {
        let vx = (m.keys.d ? 1 : 0) - (m.keys.e ? 1 : 0), vy = (m.keys.b ? 1 : 0) - (m.keys.c ? 1 : 0);
        if (vx || vy) { const n = Math.hypot(vx, vy); return [vx / n, vy / n]; }
        if (m.joy && m.joy.on) { const dx = m.joy.x - m.joy.ox, dy = m.joy.y - m.joy.oy, n = Math.hypot(dx, dy), JR = 22; if (n < 4) return [0, 0]; const q = Math.min(1, n / JR); return [dx / n * q, dy / n * q]; }
        return [0, 0];
      }
      function bate(o) {
        if (m.tr.bate > 0) return;
        m.tr.bate = 0.7; m.tr.vel = -14; st.r.batidas++;
        c.som('ag_bate'); c.tremer(0.12); poeira(m.tr.x + Math.cos(m.tr.ang) * 14, m.tr.y + Math.sin(m.tr.ang) * 14, 6, '#c8b48a');
        const [sx, sy] = tela(m.tr.x, m.tr.y); c.fala(o === 'cerca' ? 'Opa, a cerca!' : 'Tum!', sx, sy - 22, '#ff9a78');
      }
      function poeira(x, y, n, cor) { for (let i = 0; i < n; i++) m.parts.push({ tipo: 'poeira', x: x + rnd(-3, 3), y: y + rnd(-3, 3), vx: rnd(-14, 14), vy: rnd(-14, 6), t: 0, vida: rnd(0.4, 0.8), cor }); }
      const tela = (x, y) => [x - m.cam[0], y - m.cam[1]];
      m.update = (dt) => {
        monta();
        const tr = m.tr; m.t += dt;
        if (!m.cam) m.cam = [0, 0];
        // dirigir: o trator vira para onde o comando aponta e anda (devagar quando ainda está virando)
        const [vx, vy] = m.acabou ? [0, 0] : entrada(), mag = Math.min(1, Math.hypot(vx, vy));
        let quer = 0;
        if (mag > 0.15) { const alvo = Math.atan2(vy, vx), d = giro(tr.ang, alvo); tr.ang += clamp(d, -T.VIRA * dt, T.VIRA * dt); quer = T.VEL * mag * Math.max(0.22, Math.cos(Math.min(Math.PI / 2, Math.abs(d)))); }
        m.poca = m.obs.some((o) => o.tipo === 'poca' && Math.hypot(o.x - tr.x, o.y - tr.y) < o.r + 4) ? 1 : 0;
        if (m.poca) quer *= T.POCA;
        if (tr.bate > 0) { tr.bate -= dt; if (tr.bate > 0.45) quer = tr.vel; }
        tr.vel += (quer - tr.vel) * Math.min(1, T.ACELERA * dt);
        const ox = tr.x, oy = tr.y;
        tr.x += Math.cos(tr.ang) * tr.vel * dt; tr.y += Math.sin(tr.ang) * tr.vel * dt;
        // a cerca e os obstáculos duros
        if (tr.x < 16 || tr.y < 16 || tr.x > W - 16 || tr.y > H - 16) { tr.x = clamp(tr.x, 16, W - 16); tr.y = clamp(tr.y, 16, H - 16); if (Math.abs(tr.vel) > 12) bate('cerca'); }
        for (const o of m.obs) if (o.tipo !== 'poca') { const d = Math.hypot(tr.x - o.x, tr.y - o.y), min = o.r + T.CORPO; if (d < min) { const a = Math.atan2(tr.y - o.y, tr.x - o.x); tr.x = o.x + Math.cos(a) * min; tr.y = o.y + Math.sin(a) * min; if (Math.abs(tr.vel) > 8) bate(o.tipo); } }
        tr.dist += Math.hypot(tr.x - ox, tr.y - oy);
        // os rastros das rodas de trás ficam marcados no chão (mais fundos onde passa de novo; a poça deixa lama)
        if (chao && tr.dist - (m.rastro || 0) >= 2) {
          m.rastro = tr.dist; const gc = chao.getContext('2d'), a = tr.ang;
          gc.fillStyle = m.poca ? 'rgba(70,40,20,0.35)' : 'rgba(40,24,12,0.16)';
          for (const s2 of [-1, 1]) { const px = tr.x - Math.cos(a) * 5 - Math.sin(a) * s2 * 9.5, py = tr.y - Math.sin(a) * 5 + Math.cos(a) * s2 * 9.5; gc.fillRect(Math.round(px - 1), Math.round(py - 1), 3, 3); }
        }
        // a poça espirra
        if (m.poca && Math.abs(tr.vel) > 5) { if ((m.somPoca -= dt) <= 0) { m.somPoca = 0.5; c.som('ag_poca'); } for (let i = 0; i < 2; i++) m.parts.push({ tipo: 'gota', x: tr.x + rnd(-8, 8), y: tr.y + rnd(-8, 8), vx: rnd(-20, 20), vy: rnd(-30, -6), g: 70, t: 0, vida: 0.5 }); }
        // o motor e a poeira das rodas de trás
        if ((m.motor -= dt) <= 0) { m.motor = 0.16; if (!m.acabou) c.som('ag_motor', Math.abs(tr.vel) / T.VEL); }
        if (Math.abs(tr.vel) > 14 && Math.random() < (naLavoura(tr.x, tr.y, 0) ? 0.15 : 0.45)) for (const s of [-1, 1]) { const a = tr.ang, px = tr.x - Math.cos(a) * 6 - Math.sin(a) * s * 10, py = tr.y - Math.sin(a) * 6 + Math.cos(a) * s * 10; m.parts.push({ tipo: 'poeira', x: px, y: py, vx: -Math.cos(a) * 8 + rnd(-4, 4), vy: -Math.sin(a) * 8 + rnd(-4, 4), t: 0, vida: rnd(0.35, 0.6), cor: k === 'caupi' ? '#d89a70' : '#d8c49a' }); }
        // a barra: marca a cobertura embaixo dela, gasta a calda, molha as plantas, solta névoa e gotas
        if (pulveriza()) {
          const a = tr.ang, bx = tr.x - Math.cos(a) * 21, by = tr.y - Math.sin(a) * 21, px = -Math.sin(a), py = Math.cos(a);
          for (let s = -La.BARRA + 1; s <= La.BARRA - 1; s += 2) {
            const x = bx + px * s, y = by + py * s;
            if (!naLavoura(x, y, 0)) continue;
            const i = Math.floor((y - fy) / CEL) * nx + Math.floor((x - fx) / CEL);
            if (i < 0 || i >= N || fora[i]) continue;
            if (t0[i] < 0) { t0[i] = m.t; m.feitas++; m.calda -= 1; marca(i, 'rgba(36,86,150,0.30)', '#5ab8ec'); }
            else if (!rep[i] && m.t - t0[i] > T.REPETE) { rep[i] = 1; m.repetidas++; m.calda -= 1; marca(i, 'rgba(255,128,40,0.34)', '#ff9a3a'); m.aviso = m.aviso || { t: 0 }; }
          }
          for (const p of m.plantas) { if (Math.abs(p.x - bx) > 34 || Math.abs(p.y - by) > 34) continue; const d = Math.abs((p.x - bx) * Math.cos(a) + (p.y - by) * Math.sin(a)); if (d < 3) p.sacode = 0.3; }
          for (let i = 0; i < 3; i++) { const s = rnd(-La.BARRA, La.BARRA); m.parts.push({ tipo: Math.random() < 0.6 ? 'nevoa' : 'gota', x: bx + px * s, y: by + py * s, vx: -Math.cos(a) * 10 + rnd(-3, 3), vy: -Math.sin(a) * 10 + rnd(-3, 3), t: 0, vida: rnd(0.35, 0.7) }); }
          if (Math.random() < 0.018) { const s = rnd(-18, 18); m.parts.push({ tipo: 'arco', x: bx + px * s - Math.cos(a) * 6, y: by + py * s - Math.sin(a) * 6, vx: 0, vy: -3, t: 0, vida: 1.2 }); }
          if ((m.jato -= dt) <= 0) { m.jato = 0.22; c.som('ag_jato'); }
          // abelha embaixo da barra
          for (const b of m.abelhas) if (b.visita > 0 && !b.ofendida) { const d = Math.abs((b.x - bx) * px + (b.y - by) * py), ao = Math.abs((b.x - bx) * Math.cos(a) + (b.y - by) * Math.sin(a)); if (d < La.BARRA + 4 && ao < T.ABELHA_RAIO) ofendeAbelha(b); }
        }
        if (m.aviso) { m.aviso.t += dt; if (m.aviso.t > 2.2) m.aviso = null; else if (m.aviso.t < dt * 1.5) { const [sx, sy] = tela(tr.x, tr.y); c.fala('Passou duas vezes!', sx, sy - 26, '#ffb070'); } }
        // as abelhas: vão da colmeia até a borda, ficam um pouco e voltam; o trator perto assusta
        for (const b of m.abelhas) abelha(b, dt);
        for (const p of m.plantas) if (p.sacode > 0) p.sacode -= dt;
        for (const q of m.parts) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.g) q.vy += q.g * dt; }
        m.parts = m.parts.filter((q) => q.t < q.vida).slice(-260);
        // a câmera segue o trator (macia), sem sair do mapa
        const w = c.w(), h = c.h(), alvoX = W <= w ? (W - w) / 2 : clamp(tr.x + Math.cos(tr.ang) * 24 - w / 2, 0, W - w), alvoY = H <= h ? (H - h) / 2 : clamp(tr.y + Math.sin(tr.ang) * 18 - h / 2, 0, H - h);
        m.cam[0] += (alvoX - m.cam[0]) * Math.min(1, dt * 4); m.cam[1] += (alvoY - m.cam[1]) * Math.min(1, dt * 4);
        // o fim: lavoura coberta, calda acabou (ou o botão "Terminar")
        const cob = m.feitas / m.uteis;
        if (!m.acabou && cob >= T.PRONTO) termina('cheio');
        else if (!m.acabou && m.calda <= 0) termina('calda');
        if (m.acabou && (m.acabou.t += dt) > 1.6 && !m.foi) { m.foi = true; proximo(); }
      };
      function termina(por) {
        m.acabou = { por, t: 0 };
        const cob = m.feitas / m.uteis, sob = m.repetidas / m.uteis;
        st.r.cobertura = cob; st.r.sobre = sob; st.r.sobrou = Math.max(0, m.calda) / m.cap;
        const perde = Math.max(0, sob - T.SOBRE_OK) * T.PERDE.sobre + st.r.abelhas * T.PERDE.abelha / C.PESO.trator + st.r.batidas * T.PERDE.batida / C.PESO.trator;
        st.r.trator = clamp(cob - perde, 0, 1);
        const [sx, sy] = tela(m.tr.x, m.tr.y);
        if (por === 'cheio') { c.som('ag_certo'); c.fala('Lavoura coberta!', sx, sy - 24, COR.amarelo); c.faisca(sx, sy, COR.amarelo, 16); }
        else if (por === 'calda') { c.som('ag_errado'); c.fala('Acabou a calda!', sx, sy - 24, '#ff9a78'); }
        else c.som('ag_apito');
      }
      function ofendeAbelha(b) {
        b.ofendida = 1.4; b.pegou++; st.r.abelhas++;
        b.r.sobe(CFG.BICHO.TOCADO);
        c.som('ag_ofende'); c.tremer(0.08);
        b.fala = ['Bzz! Veneno não!', 'Bzz?! Olha a abelha!', 'Bzzz! Eu tava aqui!'][Math.floor(Math.random() * 3)];
      }
      function abelha(b, dt) {
        b.r.update(dt); b.r.eventos(); b.anim += dt * 22;
        if (b.ofendida > 0) { b.ofendida -= dt; if (b.ofendida <= 0) { b.visita = 0; b.fora = rnd(6, 10); } return; }
        const perto = Math.hypot(b.x - m.tr.x, b.y - m.tr.y);
        if (perto < T.ABELHA_PERTO && b.visita > 0) b.r.sobe(T.ABELHA_SUSTO * dt * (1 - perto / T.ABELHA_PERTO) * 3);
        let alvo;
        if (b.visita > 0) {
          b.visita -= dt;
          if (b.r.nivel >= 2) b.visita = 0;
          if (b.visita <= 0) b.fora = rnd(4, 8);
          if (!b.alvo || Math.hypot(b.alvo[0] - b.x, b.alvo[1] - b.y) < 3) b.alvo = [clamp(colmeia[0] + rnd(-70, 70), fx + 6, fx + fw - 6), fy + fh - rnd(4, 26)];
          alvo = b.alvo;
        } else {
          alvo = colmeia;
          if (Math.hypot(colmeia[0] - b.x, colmeia[1] - b.y) < 4) { b.dentro = true; if ((b.fora -= dt) <= 0) { b.visita = rnd(6, 10); b.dentro = false; b.alvo = null; } }
        }
        const quer = Math.atan2(alvo[1] - b.y, alvo[0] - b.x), v = 18 * CFG.BICHO.CORRE[b.r.nivel];
        b.ang += clamp(giro(b.ang, quer), -6 * dt, 6 * dt) + Math.sin(m.t * 7 + b.seed) * 1.4 * dt;
        if (!b.dentro) { b.x += Math.cos(b.ang) * v * dt; b.y += Math.sin(b.ang) * v * dt; }
      }
      m.tecla = (ev) => {
        const K = { ArrowUp: 'c', w: 'c', W: 'c', ArrowDown: 'b', s: 'b', S: 'b', ArrowLeft: 'e', a: 'e', A: 'e', ArrowRight: 'd', d: 'd', D: 'd' }[ev.key];
        if (!K) return false; m.keys[K] = true; return true;
      };
      m.teclaSolta = (ev) => { const K = { ArrowUp: 'c', w: 'c', W: 'c', ArrowDown: 'b', s: 'b', S: 'b', ArrowLeft: 'e', a: 'e', A: 'e', ArrowRight: 'd', d: 'd', D: 'd' }[ev.key]; if (K) m.keys[K] = false; };
      // o joystick: onde o dedo (ou o mouse) desce vira o centro; arrastar aponta para onde ir
      m.toque = (tipo, x, y) => {
        if (tipo === 'down') m.joy = { on: true, ox: x, oy: y, x, y };
        else if (tipo === 'move' && m.joy && m.joy.on) { const dx = x - m.joy.ox, dy = y - m.joy.oy, n = Math.hypot(dx, dy), JR = 22; if (n > JR * 1.6) { m.joy.ox = x - dx / n * JR * 1.6; m.joy.oy = y - dy / n * JR * 1.6; } m.joy.x = x; m.joy.y = y; }
        else if (tipo === 'up' || tipo === 'cancel') m.joy = null;
      };
      m.cursor = () => (m.joy ? 'grabbing' : 'grab');
      m.dica = () => { if (!m.cam) return null; const [sx, sy] = tela(m.tr.x, m.tr.y); return [[sx + 10, sy + 34], [sx + 64, sy + 34]]; };
      m.botoes = [mostra(new Bio.Botao({ rotulo: 'Terminar', cor: COR.creme,
        r: () => { const [cx, cy, cw, ch] = c.cena(); return [cx + cw - 64, cy + ch - 24, 60, 20]; },
        acao: () => termina('botao') }), () => st.m === 3 && !st.desliza && !m.acabou && !st.fim && (m.feitas / m.uteis >= T.TERMINA[0] || m.t >= T.TERMINA[1]))];
      m.draw = (g, w, h, t) => {
        monta();
        if (!m.cam) m.cam = [W <= w ? (W - w) / 2 : clamp(m.tr.x - w / 2, 0, W - w), H <= h ? (H - h) / 2 : clamp(m.tr.y - h / 2, 0, H - h)];
        const cx = Math.round(m.cam[0]), cy = Math.round(m.cam[1]);
        R(g, 0, 0, w, h, '#3a4a2a');
        g.save(); g.translate(-cx, -cy);
        g.drawImage(chao, 0, 0);
        // a terra molhada (azul) e a sobreposição (laranja), um quadradinho de CEL px cada
        const s = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false; g.drawImage(ov, fx, fy, nx * CEL, ny * CEL); g.imageSmoothingEnabled = s;
        for (const o of m.obs) if (o.tipo === 'poca') g.drawImage(La.obstaculo('poca', Math.floor(t * 2)), o.x - 16, o.y - 16);
        // as plantas (molhadas onde a barra passou; balançam embaixo da barra)
        for (const p of m.plantas) {
          if (p.x < cx - 24 || p.x > cx + w + 24 || p.y < cy - 24 || p.y > cy + h + 24) continue;
          const bal = p.sacode > 0 ? (Math.floor(p.sacode * 30) % 2 ? 1 : -1) : 0;
          const molhada = t0[p.cel] >= 0, img = molhada ? p.cm || (p.cm = La.planta(k, 1, p.v, true)) : p.cs || (p.cs = La.planta(k, 1, p.v, false));
          g.drawImage(img, p.x - 20 + bal, p.y - 20);
        }
        for (const o of m.obs) if (o.tipo !== 'poca') { const im = La.obstaculo(o.tipo); g.drawImage(sombraDe(im), o.x - 15, o.y - 14); g.drawImage(im, o.x - 16, o.y - 16); }
        // as partículas de baixo (poeira), o trator, as de cima (névoa, gotas, arco-íris)
        for (const q of m.parts) if (q.tipo === 'poeira') { g.globalAlpha = 1 - q.t / q.vida; g.drawImage(La.particula('poeira', Math.min(2, Math.floor((q.t / q.vida) * 3))), Math.round(q.x) - 4, Math.round(q.y) - 4); }
        g.globalAlpha = 1;
        const tr = m.tr, dir = Math.round(tr.ang / (Math.PI / 8)) & 15;
        const tim = La.trator(dir, Math.floor(tr.dist / 2.5), barraAberta() ? 1 : 0), bate = tr.bate > 0.4 ? Math.round(Math.sin(tr.bate * 50)) : 0;
        // (o motor treme o trator 1 px de vez em quando quando anda: dá peso)
        const treme = Math.abs(tr.vel) > 10 && Math.floor(m.t * 14) % 5 === 0 ? 1 : 0;
        g.drawImage(sombraDe(tim), Math.round(tr.x) - 46, Math.round(tr.y) - 45);
        g.drawImage(tim, Math.round(tr.x) - 48, Math.round(tr.y) - 48 + bate - treme);
        for (const q of m.parts) if (q.tipo !== 'poeira') { g.globalAlpha = q.tipo === 'arco' ? Math.min(1, (q.vida - q.t) * 2, q.t * 4) : 1 - q.t / q.vida; g.drawImage(La.particula(q.tipo, q.tipo === 'nevoa' ? Math.min(2, Math.floor((q.t / q.vida) * 3)) : Math.floor(q.t * 8)), Math.round(q.x) - 4, Math.round(q.y) - 4); }
        g.globalAlpha = 1;
        // as abelhas (com a cara do nível e o balão quando a barra pega)
        for (const b of m.abelhas) if (!b.dentro) {
          const est = b.ofendida > 0 ? 'ofendida' : 'voa';
          R(g, Math.round(b.x) - 2, Math.round(b.y) + 3, 4, 1, 'rgba(20,14,10,0.25)');
          I.desenha(g, 'abelha', { estado: est, f: Math.floor(b.anim), nivel: b.ofendida > 0 ? 0 : b.r.nivel, dir: Math.round(b.ang / (Math.PI / 8)) & 15 }, b.x, b.y - 4);
          if (b.ofendida > 0) balao(g, b.fala, b.x, b.y - 18, W);
          else if (b.r.nivel >= 1) escreve(g, ['', '?', '!', '!!'][b.r.nivel], Math.round(b.x), Math.round(b.y) - 18, ['', COR.branco, COR.amarelo, '#ff6b5e'][b.r.nivel], { alinha: 'c', contorno: COR.contorno });
        }
        g.restore();
      };
      m.hud = (g, cena) => {
        const [cx, cy, cw, ch] = cena, cob = m.feitas / m.uteis;
        // o painel: cobertura e calda
        const pw = 86, px = cx + 3, py = cy + 3;
        placa(g, px, py, pw, 27);
        escreve(g, 'Coberto ' + Math.floor(cob * 100) + '%', px + 3, py + 2, COR.branco);
        R(g, px + 3, py + 11, pw - 6, 3, '#3a3040'); R(g, px + 3, py + 11, Math.round((pw - 6) * cob), 3, '#5ab8ec');
        const ck = Math.max(0, m.calda) / m.cap, pouca = ck < 0.15;
        escreve(g, 'Calda', px + 3, py + 17, pouca && Math.floor(m.t * 4) % 2 ? '#ff6b5e' : COR.cremeE);
        for (let i = 0; i < 10; i++) R(g, px + 30 + i * 5, py + 18, 4, 6, i < Math.ceil(ck * 10) ? (pouca ? '#ff6b5e' : '#9ee6a6') : '#3a3040');
        // o mapinha da lavoura (azul = pulverizado, laranja = duas vezes) com o trator
        const mw = nx, mh = ny, mx = cx + cw - mw - 5, my = cy + 3;
        placa(g, mx - 2, my - 2, mw + 4, mh + 4);
        g.drawImage(mapa, mx, my);
        if (Math.floor(m.t * 5) % 2) R(g, mx + Math.round((m.tr.x - fx) / CEL) - 1, my + Math.round((m.tr.y - fy) / CEL) - 1, 3, 3, COR.amarelo);
        // o joystick (no celular fica desenhado esperando o dedo)
        if (m.joy && m.joy.on) joystick(g, cx + m.joy.ox, cy + m.joy.oy, cx + m.joy.x, cy + m.joy.y, 1);
        else if (toqueTela && m.t < 8 && !m.acabou) joystick(g, cx + 34, cy + ch - 34, cx + 34, cy + ch - 34, 0.45);
      };
      function joystick(g, ox, oy, x, y, a) {
        g.globalAlpha = a;
        const JR = 22; for (let i = 0; i < 64; i++) { const an = (i / 64) * TAU; R(g, Math.round(ox + Math.cos(an) * JR), Math.round(oy + Math.sin(an) * JR), 1, 1, 'rgba(255,255,255,0.7)'); }
        const dx = x - ox, dy = y - oy, n = Math.hypot(dx, dy), q = n > JR ? JR / n : 1, kx = Math.round(ox + dx * q), ky = Math.round(oy + dy * q);
        R(g, kx - 6, ky - 5, 12, 10, COR.contorno); R(g, kx - 5, ky - 6, 10, 12, COR.contorno); R(g, kx - 5, ky - 5, 10, 10, COR.creme); R(g, kx - 4, ky - 4, 6, 2, COR.branco);
        g.globalAlpha = 1;
      }
      return m;
    })();

    /* ================================================================ a bancada (o fundo dos 3 primeiros momentos) */
    let banco = null, bancoT = '';
    function bancada(g, w, h) {
      if (bancoT !== w + 'x' + h) {
        bancoT = w + 'x' + h; banco = document.createElement('canvas'); banco.width = w; banco.height = h;
        const b = banco.getContext('2d'), tile = La.chao(k);
        for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) b.drawImage(tile, x, y);
        // a mesa de tábuas por cima (deixa a lavoura aparecer nas bordas)
        const m0 = 10, cores = ['#8a5a32', '#9e6a3c', '#b07a46'], tw = 14;
        for (let y = m0, i = 0; y < h - m0; y += tw, i++) {
          b.fillStyle = cores[i % 3]; b.fillRect(m0, y, w - m0 * 2, tw - 1);
          b.fillStyle = 'rgba(255,230,190,0.25)'; b.fillRect(m0, y, w - m0 * 2, 1);
          b.fillStyle = '#5a3a1e'; b.fillRect(m0, y + tw - 1, w - m0 * 2, 1);
          for (let q = 0; q < (w / 30) | 0; q++) { const x = m0 + 4 + Math.floor(Math.random() * (w - m0 * 2 - 20)); b.fillStyle = 'rgba(70,40,20,0.35)'; b.fillRect(x, y + 3 + (q % 3) * 3, 6 + (q % 4) * 3, 1); }
          for (const x of [m0 + 6, w - m0 - 8]) { b.fillStyle = '#4a2e18'; b.fillRect(x, y + 6, 2, 2); b.fillStyle = '#c8a070'; b.fillRect(x, y + 6, 1, 1); }
        }
        b.fillStyle = '#3e2614'; b.fillRect(m0 - 1, m0 - 1, w - m0 * 2 + 2, 1); b.fillRect(m0 - 1, h - m0, w - m0 * 2 + 2, 1); b.fillRect(m0 - 1, m0 - 1, 1, h - m0 * 2 + 2); b.fillRect(w - m0, m0 - 1, 1, h - m0 * 2 + 2);
        b.fillStyle = 'rgba(0,0,0,0.25)'; b.fillRect(m0, h - m0 + 1, w - m0 * 2 + 1, 2); b.fillRect(w - m0 + 1, m0, 2, h - m0 * 2 + 2);
      }
      g.drawImage(banco, 0, 0);
    }

    /* ================================================================ a troca de momento e o fim */
    const MOM = [M1, M2, M3, M4];
    MOM[0].entra();
    function proximo() {
      if (st.m + 1 < MOM.length) { st.de = st.m; st.m++; st.desliza = C.DESLIZA; st.faixa = 0; MOM[st.m].entra(); e.faz = DIZ[st.m]; }
      else if (!st.fim) { st.fim = 0.01; }
    }
    function resultado() {
      const r = st.r, P = C.PESO;
      const pProd = Math.max(0, P.produto - r.produtoErros * C.PRODUTO.erro);
      const pEpi = Math.max(0, P.epi * clamp(1 - Math.max(0, r.epiTempo - C.EPI.tempo) / C.EPI.tempo, 0.4, 1) - r.epiRecusas * C.EPI.recusa);
      const pMed = Math.max(0, P.medir - r.doseErros * C.MEDIR.erro);
      const pTr = P.trator * r.trator, pontos = Math.round(pProd + pEpi + pMed + pTr), prec = clamp(pontos / (P.produto + P.epi + P.medir + P.trator), 0, 1);
      // a calda por hectare que vai para o drone: a dose no meio da zona verde vale 15; nas pontas, 12 e 18
      const Z = C.MEDIR[k], meio = (Z[0] + Z[1]) / 2, caldaHa = Math.round(C.CALDA + ((r.dose || meio) - meio) / ((Z[1] - Z[0]) / 2) * 3);
      return Object.assign({ etapa: 'combater', pontos, precisao: prec, estrelas: C.ESTRELAS.filter((v) => prec >= v).length, caldaHa, partes: { produto: pProd, epi: pEpi, medir: pMed, trator: Math.round(pTr) } }, r);
    }
    e.resultado = resultado;

    e.update = function (dt) {
      if (!e.ativa) return;
      st.t += dt; st.faixa += dt;
      if (st.desliza > 0) st.desliza = Math.max(0, st.desliza - dt);
      MOM[st.m].update(dt);
      if (st.fim && (st.fim += dt) > 0.6 && !st.concluiu) { st.concluiu = true; c.conclui(resultado()); }
    };
    e.draw = function (g, w, h, t) {
      if (st.desliza > 0 && st.de >= 0) {
        const q = macio(1 - st.desliza / C.DESLIZA), dx = Math.round(w * q);
        g.save(); g.translate(-dx, 0); MOM[st.de].draw(g, w, h, t); g.restore();
        g.save(); g.translate(w - dx, 0); MOM[st.m].draw(g, w, h, t); g.restore();
      } else MOM[st.m].draw(g, w, h, t);
    };
    e.hud = function (g, cena, t) {
      const [cx, cy, cw, ch] = cena, mo = MOM[st.m];
      if (mo.hud && !st.desliza) mo.hud(g, cena, t);
      // os 4 pontinhos do progresso (embaixo, no meio)
      const px = cx + Math.round(cw / 2) - 22;
      for (let i = 0; i < 4; i++) { const x = px + i * 12, y = cy + ch - 6, cor = i < st.m ? '#5dd47a' : i === st.m ? COR.amarelo : 'rgba(255,255,255,0.3)'; R(g, x - 1, y - 1, 8, 4, COR.contorno); R(g, x, y, 6, 2, cor); }
      // a faixinha do momento: "2/4 · Vestir o EPI" e o que fazer (desce, fica e sobe)
      const F = C.FAIXA_TITULO, k2 = st.faixa < 0.25 ? volta(st.faixa / 0.25) : st.faixa > F ? 1 - (st.faixa - F) / 0.3 : 1;
      if (k2 > 0) {
        const diz = (cw < 260 ? DIZ_TOQUE : DIZ)[st.m], t1 = (st.m + 1) + '/4 · ' + NOMES[st.m], lw = Math.min(cw - 8, Math.max(larg(t1, 1), larg(diz, 1)) + 16), x0 = cx + Math.round((cw - lw) / 2), y0 = cy + 4 - Math.round((1 - clamp(k2, 0, 1.2)) * 30);
        placa(g, x0, y0, lw, 22); R(g, x0, y0 + 21, lw, 1, COR.amarelo);
        escreve(g, t1, cx + cw / 2, y0 + 3, COR.amarelo, { alinha: 'c' });
        escreve(g, Bio.quebra(diz, lw - 6, 1)[0], cx + cw / 2, y0 + 12, COR.branco, { alinha: 'c' });
      }
    };
    e.toque = function (tipo, x, y) {
      if (tipo === 'move' || tipo === 'down') st.mouse = [x, y];
      if (!e.ativa || st.fim || st.desliza > 0) { if (tipo === 'up' || tipo === 'cancel') MOM[st.m].toque(tipo, x, y, c.w(), c.h()); return; }
      MOM[st.m].toque(tipo, x, y, c.w(), c.h());
    };
    e.tecla = (ev) => (e.ativa && !st.fim && MOM[st.m].tecla ? MOM[st.m].tecla(ev) : false);
    e.teclaSolta = (ev) => { for (const mo of MOM) if (mo.teclaSolta) mo.teclaSolta(ev); };
    e.sai = () => { for (const mo of MOM) if (mo.sai) mo.sai(); };
    e.dica = () => (MOM[st.m].dica && !st.desliza ? MOM[st.m].dica(c.w(), c.h()) : null);
    e.cursor = () => (MOM[st.m].cursor ? MOM[st.m].cursor() : 'default');
    Object.defineProperty(e, 'botoes', { get: () => MOM.reduce((a, mo) => a.concat(mo.botoes || []), []) });
    e.momentos = MOM;   // (para os testes)
    return e;
  };
})();
