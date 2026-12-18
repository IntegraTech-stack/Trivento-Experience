/* Trivento Experience — AGRONOMIA · a etapa PREPARAR, em 3 tempos, no galpão:
     1. EPI      arraste as 8 peças do varal para o boneco, contra o relógio. A ordem certa (calça → jaleco → botas → avental →
                 respirador → viseira → boné árabe → luvas) vale pontos; fora de ordem custa pouco. Quem pula (ou deixa o tempo
                 acabar) leva o contratempo cômico: a nuvem de calda, a tosse e o espirro. Depois veste o que faltou e segue.
     2. MEDIR    segure para o galão despejar na proveta; solte na zona verde (a leitura é na base do menisco).
     3. TANQUE   o tanque enche de água; o produto entra com o tanque PELA METADE (antes faz espuma, depois mistura mal).
   A dose medida vira a calda em L/ha (vai para o tanque do drone). Números em Agro.CFG.PREPARAR. */
(function () {
  'use strict';
  const DL = window.DL, Agro = DL.Agro, Bio = DL.Bio, R = Bio.R, COR = Bio.COR, clamp = Bio.clamp, larg = Bio.larg;
  const escreve = (g, s, x, y, cor, o) => DL.MG.escreve(g, s, x, y, cor, o);
  const sorte = (a, b) => a + Math.random() * (b - a);

  Agro.Etapas.preparar = function (c) {
    const P = c.CFG.PREPARAR, TR = c.CFG.REACAO.TRANCO, op = c.op, Arte = Agro.Arte, UI = Agro.UI, ORDEM = Arte.ORDEM_EPI, NOME = Arte.NOME_EPI;
    const zona = P.DOSE[op.k] || [45, 55], pr = c.D.PRODUTOS[op.produto || c.T.certo];
    // o varal embaralhado (a ordem de vestir é o que se aprende: o varal não entrega)
    const VARAL = ORDEM.slice();
    for (let i = VARAL.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [VARAL[i], VARAL[j]] = [VARAL[j], VARAL[i]]; }
    const vaga = (nome) => VARAL.indexOf(nome);
    const s = {
      fase: 'epi', t: 0, epi: {}, vestidos: 0, fora: 0, pega: null, aperta: null, relogio: P.EPI_TEMPO, mishap: -1, faltou: [], nuvem: [], pronto: -1,
      nivel: 0, vaz: 0, enche: false, refez: 0, notaEpi: 0, notaMedir: 0, notaTanque: 0,
      agua: 0, despejou: -1, quando: null, espuma: [], fim: false, aviso: {},
    };

    /* ---------------- a geometria */
    function geo() {
      const w = c.w(), h = c.h(), by = Math.round(h * 0.8);
      const pe = clamp(Math.floor((w - 20) / 8 / 18), 1, 3), passo = Math.floor((w - 16) / 8), y0 = Math.round(h * 0.16) + 4;
      const e = clamp(Math.floor(h / 62), 2, 4), bx = Math.round(w / 2), bpe = Math.round(h * 0.9);
      return {
        w, h, by, pe, passo, y0, e, bx, bpe,
        peca: (i) => [8 + i * passo + Math.round((passo - 16 * pe) / 2), y0, 16 * pe, 17 * pe],
        corpo: [bx - 11 * e - 10, bpe - 31 * e - 6, 22 * e + 20, 31 * e + 10],
        pular: [w - 86, h - 26, 80, 21],
        pronto: [w - 86, h - 26, 80, 21], esvazia: [w - 172, h - 26, 80, 21],
        despeja: [Math.round(w / 2 - 50), h - 26, 100, 21],
      };
    }
    const proxima = () => ORDEM.find((p) => !s.epi[p]);
    const avisa = (k, txt, x, y, cor) => { if (s.t - (s.aviso[k] || -9) < 1.2) return; s.aviso[k] = s.t; c.fala(txt, x, y, cor); };

    /* ---------------- 1. o EPI */
    function veste(nome, G) {
      const certa = proxima();
      if (nome !== certa) {
        s.fora++;
        const txt = nome === 'luvas' ? 'Luvas por último!' : nome === 'bone' && !s.epi.viseira ? 'O boné vai por cima da viseira!' : NOME[certa] + ' vem antes';
        avisa('ordem', txt, G.bx, G.corpo[1] - 6, COR.amarelo);
      }
      s.epi[nome] = true; s.vestidos++; c.som('veste'); c.faisca(G.bx, G.bpe - 16 * G.e, '#fff0a6', 6);
      if (s.vestidos >= ORDEM.length) { s.pronto = 0; c.fala('Protegido!', G.bx, G.corpo[1] - 8, COR.verdeC); c.som('perfeito'); }
    }
    function semEpi(G) {
      if (s.mishap >= 0) return;
      s.faltou = ORDEM.filter((p) => !s.epi[p]);
      s.mishap = 0; s.pega = null;
      c.tranco(TR.semEPI * (0.6 + s.faltou.length / ORDEM.length));
      for (let i = 0; i < 26; i++) s.nuvem.push({ x: G.bx + sorte(-30, 30), y: G.bpe - 22 * G.e + sorte(-12, 12), vx: sorte(-14, 14), vy: sorte(-16, 4), vida: sorte(1, 2.2) });
      c.som('agua');
    }
    function fimEpi() {
      // tudo vestido: 1 (menos um pouco por peça fora de ordem); faltou peça: no máximo 0,6
      s.notaEpi = clamp((s.faltou.length ? 0.6 * (ORDEM.length - s.faltou.length) / ORDEM.length : 1) - 0.06 * s.fora, 0, 1);
      ORDEM.forEach((p) => { s.epi[p] = true; });
      s.fase = 'medir'; s.t0 = s.t;
    }

    /* ---------------- 2. a proveta */
    function provetaRect(G) { const pw = Math.max(14, Math.round(G.h * 0.11)), ph = Math.round(G.h * 0.6); return [Math.round(G.w * 0.4 - pw / 2), G.by - ph, pw, ph]; }
    function medido() {
      if (s.fase !== 'medir' || s.enche || s.vaz > 0.5) return;
      const G = geo(), [x, y] = provetaRect(G), dentroZona = s.nivel >= zona[0] && s.nivel <= zona[1], meio = (zona[0] + zona[1]) / 2, zw = zona[1] - zona[0];
      s.notaMedir = clamp((dentroZona ? 1 : Math.max(0, 1 - (Math.abs(s.nivel - meio) - zw / 2) / zw) * 0.6) - 0.15 * s.refez, 0, 1);
      if (dentroZona) c.fala('Na medida!', x, y - 8, COR.verdeC);
      else { c.fala(s.nivel > zona[1] ? 'Passou da dose!' : 'Faltou produto!', x, y - 8, '#ff9a78'); c.tranco(TR.dose * 0.5); }
      op.dose = s.nivel; op.caldaHa = Math.round(clamp(P.CALDA * (s.nivel / meio), 10, 20));
      c.som(dentroZona ? 'plim' : 'calma');
      s.fase = 'tanque'; s.t0 = s.t; s.agua = 0;
    }

    /* ---------------- 3. o tanque */
    function despeja(auto) {
      if (s.despejou >= 0) return;
      const G = geo();
      s.despejou = 0; s.quando = s.agua;
      const [a, b] = P.METADE;
      if (auto) { s.notaTanque = 0.3; c.fala('Tanque cheio... deu tempo?', G.w / 2, G.h * 0.25, '#ff9a78'); }
      else if (s.agua < a) {
        s.notaTanque = 0.25; c.tranco(TR.dose * 0.45); c.fala('Espuma! Pouca água no tanque', G.w / 2, G.h * 0.25, '#ff9a78');
        for (let i = 0; i < 30; i++) s.espuma.push({ x: G.w / 2 + sorte(-30, 30), y: G.by - 10, vx: sorte(-30, 30), vy: sorte(-60, -20), vida: sorte(0.8, 1.6), r: Math.random() < 0.5 ? 2 : 1 });
      } else if (s.agua > b) { s.notaTanque = 0.55; c.fala('Tarde: misturou mal', G.w / 2, G.h * 0.25, COR.amarelo); }
      else { s.notaTanque = 1; c.fala('Água, produto, água. Isso!', G.w / 2, G.h * 0.25, COR.verdeC); c.som('plim'); }
      c.som('agua');
    }
    function termina() {
      if (s.fim) return; s.fim = true;
      const W = P.PESO, prec = W.epi * s.notaEpi + W.medir * s.notaMedir + W.tanque * s.notaTanque;
      const erro = s.notaEpi < 0.6 ? 'Sem EPI, não!' : s.notaMedir < 0.6 ? 'Errou a dose!' : s.notaTanque < 0.6 ? 'Água antes do produto!' : 'Cuidado!';
      op.preparo = { epi: s.notaEpi, medir: s.notaMedir, tanque: s.notaTanque, faltou: s.faltou.slice(), fora: s.fora, dose: s.nivel };
      c.conclui({ precisao: prec, erro });
    }

    return {
      vista: 'galpao', get estado() { return s; },   // (para os testes)
      get faz() {
        return s.fase === 'epi' ? 'Arraste o EPI para o boneco: da calça até as luvas.'
          : s.fase === 'medir' ? 'Segure para encher a proveta. Solte na zona verde.'
          : 'O produto entra com o tanque pela METADE de água.';
      },
      update(dt) {
        if (s.fim) return;
        const G = geo(); s.t += dt;
        for (const lista of [s.nuvem, s.espuma]) for (let i = lista.length - 1; i >= 0; i--) { const q = lista[i]; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 30 * dt; q.vx *= 0.97; q.vida -= dt; if (q.vida <= 0) lista.splice(i, 1); }
        if (s.fase === 'epi') {
          if (s.pronto >= 0) { s.pronto += dt; if (s.pronto > 0.8) fimEpi(); return; }
          if (s.mishap >= 0) {
            const m0 = s.mishap; s.mishap += dt;
            if (m0 < 0.5 && s.mishap >= 0.5) c.fala('Cof! Cof!', G.bx + 20, G.corpo[1], '#c8f0a0');
            if (m0 < 1.3 && s.mishap >= 1.3) { c.fala('ATCHIM!', G.bx - 10, G.corpo[1] - 6, COR.branco); Bio.tremer(0.15); c.som('ronco'); }
            if (m0 < 2.1 && s.mishap >= 2.1) { c.fala('Sem EPI, não! Vestindo...', G.bx, G.corpo[1] - 14, COR.amarelo); }
            // depois do susto, veste o que faltou, peça por peça
            if (s.mishap > 2.1) { s.vesteT = (s.vesteT || 0) + dt; const f = ORDEM.find((p) => !s.epi[p]); if (f && s.vesteT > 0.14) { s.vesteT = 0; s.epi[f] = true; c.som('veste'); } }
            if (s.mishap > 2.1 + 0.14 * s.faltou.length + 0.6) fimEpi();
            return;
          }
          const r0 = s.relogio; s.relogio = Math.max(0, s.relogio - dt);
          if (s.relogio < 6 && Math.floor(r0) !== Math.floor(s.relogio)) c.som('tic');
          if (s.relogio <= 0) { c.fala('Acabou o tempo!', G.bx, G.corpo[1] - 8, '#ff9a78'); semEpi(G); }
        } else if (s.fase === 'medir') {
          const alvo = s.enche ? P.VAZAO : 0;
          s.vaz += (alvo - s.vaz) * Math.min(1, dt * (s.enche ? 4 : 9));
          if (s.vaz < 0.2 && !s.enche) s.vaz = 0;
          s.nivel = Math.min(100, s.nivel + s.vaz * dt);
          if (s.nivel > zona[1] + 4 && s.enche) { const [x, y] = provetaRect(G); avisa('passou', 'Passou!', x, y - 8, '#ff9a78'); }
          if (s.nivel >= 100) s.enche = false;
        } else if (s.fase === 'tanque') {
          s.agua = Math.min(1, s.agua + dt / P.TANQUE);
          if (s.despejou < 0 && s.agua >= 1) despeja(true);
          if (s.despejou >= 0) { s.despejou += dt; if (s.despejou > 1.8) termina(); }
        }
      },
      toque(tipo, x, y) {
        if (s.fim) return;
        const G = geo();
        if (s.fase === 'epi') {
          if (s.mishap >= 0 || s.pronto >= 0) return;
          if (tipo === 'down') {
            if (UI.dentro(x, y, G.pular)) { s.aperta = 'pular'; return; }
            const nome = ORDEM.find((p) => !s.epi[p] && UI.dentro(x, y, G.peca(vaga(p))));
            if (nome) { const r = G.peca(vaga(nome)); s.pega = { nome, dx: x - r[0], dy: y - r[1], x, y }; c.som('pega'); }
          } else if (tipo === 'move' && s.pega) { s.pega.x = x; s.pega.y = y; }
          else if (tipo === 'up' || tipo === 'cancel') {
            if (s.aperta === 'pular' && tipo === 'up' && UI.dentro(x, y, G.pular)) semEpi(G);
            if (s.pega && tipo === 'up' && UI.dentro(x, y, G.corpo)) veste(s.pega.nome, G);
            else if (s.pega) c.som('clack');
            s.pega = null; s.aperta = null;
          }
        } else if (s.fase === 'medir') {
          if (tipo === 'down') {
            if (s.nivel > 0 && UI.dentro(x, y, G.pronto)) { s.aperta = 'pronto'; return; }
            if (s.nivel > zona[1] && UI.dentro(x, y, G.esvazia)) { s.aperta = 'esvazia'; return; }
            s.enche = true; c.som('agua');
          } else if (tipo === 'up' || tipo === 'cancel') {
            if (s.aperta === 'pronto' && tipo === 'up' && UI.dentro(x, y, G.pronto)) medido();
            if (s.aperta === 'esvazia' && tipo === 'up' && UI.dentro(x, y, G.esvazia)) { s.nivel = 0; s.refez++; c.som('plop'); }
            s.aperta = null; s.enche = false;
          }
        } else if (s.fase === 'tanque') {
          if (tipo === 'down' && s.despejou < 0) despeja(false);
        }
      },
      tecla(ev) {
        const k = ev.key;
        if (s.fase === 'epi' && (k === 'Enter' || k === ' ') && s.mishap < 0 && s.pronto < 0) { const p = proxima(); if (p) veste(p, geo()); return true; }
        if (s.fase === 'medir') {
          if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W') { s.enche = true; return true; }
          if (k === 'Enter' && s.nivel > 0) { s.enche = false; medido(); return true; }
          if (k === 'Backspace' && s.nivel > zona[1]) { s.nivel = 0; s.refez++; return true; }
        }
        if (s.fase === 'tanque' && (k === ' ' || k === 'Enter')) { despeja(false); return true; }
        return false;
      },
      teclaSolta(ev) { if (ev.key === ' ' || ev.key === 'ArrowUp' || ev.key === 'w' || ev.key === 'W') s.enche = false; },
      solta() { s.enche = false; s.pega = null; s.aperta = null; },
      dica() {
        const G = geo();
        if (s.fase === 'epi') { const p = proxima(); if (!p) return null; const r = G.peca(vaga(p)); return [[r[0] + r[2] / 2, r[1] + r[3] / 2], [G.bx, G.bpe - 18 * G.e]]; }
        if (s.fase === 'medir') { const [x, y, w, h] = provetaRect(G); return [[x + w / 2, y + h * 0.4]]; }
        return [[G.despeja[0] + 50, G.despeja[1] + 10]];
      },
      draw(g, w, h, t, acabou) {
        const G = geo();
        if (s.fase === 'epi') desenhaEpi(g, G, t, acabou);
        else desenhaBancada(g, G, t, acabou);
        for (const q of s.nuvem) { g.globalAlpha = clamp(q.vida, 0, 0.85); R(g, Math.round(q.x), Math.round(q.y), 3, 3, '#86d6a0'); R(g, Math.round(q.x), Math.round(q.y), 2, 1, '#c8f0c0'); }
        for (const q of s.espuma) { g.globalAlpha = clamp(q.vida, 0, 1); R(g, Math.round(q.x), Math.round(q.y), q.r + 1, q.r + 1, '#ffffff'); R(g, Math.round(q.x) + q.r, Math.round(q.y), 1, 1, '#bfe8ff'); }
        g.globalAlpha = 1;
      },
    };

    function desenhaEpi(g, G, t, acabou) {
      // o varal com as peças que faltam (cada uma com o nome embaixo)
      VARAL.forEach((p, i) => {
        if (s.epi[p] || (s.pega && s.pega.nome === p)) return;
        const [x, y, w] = G.peca(i);
        Arte.peca(g, p, x, y, G.pe, true);
        // os nomes em duas alturas, para não encavalar
        escreve(g, NOME[p], x + w / 2, y + 17 * G.pe + 2 + (i % 2) * 9, '#f2dc8e', { alinha: 'c', contorno: COR.contorno });
      });
      // o boneco: tosse e espirra no contratempo
      const m = s.mishap, treme = m >= 0 && m < 2.1 ? Math.round(Math.sin(t * 40) * 1.5) : 0;
      Arte.boneco(g, null, G.bx + treme, G.bpe, G.e, s.epi, { t });
      if (m >= 0 && m < 2.6) {
        // a nuvenzinha verde no rosto e as estrelinhas da tontura
        const cy = G.bpe - 24 * G.e;
        g.fillStyle = 'rgba(134,214,160,' + (0.45 * clamp(1.6 - m * 0.6, 0, 1)) + ')'; g.fillRect(G.bx - 10 * G.e, cy - 6 * G.e, 20 * G.e, 10 * G.e);
        for (let i = 0; i < 3; i++) { const a = t * 5 + (i * Math.PI * 2) / 3; R(g, Math.round(G.bx + Math.cos(a) * 9 * G.e), Math.round(G.bpe - 32 * G.e + Math.sin(a) * 2 * G.e), 2, 2, COR.amarelo); }
      }
      // a peça na mão
      if (s.pega) { Arte.peca(g, s.pega.nome, s.pega.x - s.pega.dx, s.pega.y - s.pega.dy, G.pe, false); if (UI.dentro(s.pega.x, s.pega.y, G.corpo)) { g.strokeStyle = COR.amarelo; g.lineWidth = 1; g.strokeRect(G.corpo[0] + 0.5, G.corpo[1] + 0.5, G.corpo[2] - 1, G.corpo[3] - 1); } }
      if (acabou) return;
      // o relógio (fica vermelho e pisca no fim) e o placar das peças
      const seg = Math.ceil(s.relogio), urg = s.relogio < 8, pisca = urg && Math.floor(t * 4) % 2;
      escreve(g, '0:' + String(seg).padStart(2, '0'), 8, G.h - 24, pisca ? COR.branco : urg ? '#ff6b5e' : COR.amarelo, { esc: 2, contorno: COR.contorno });
      escreve(g, s.vestidos + '/' + ORDEM.length + ' peças', 8, G.h - 8, COR.branco, { contorno: COR.contorno });
      if (s.mishap < 0 && s.pronto < 0) UI.botao(g, G.pular, 'Ir sem EPI', COR.creme, s.aperta === 'pular');
    }

    function desenhaBancada(g, G, t, acabou) {
      const w = G.w, h = G.h;
      R(g, 0, G.by, w, h - G.by, '#6e4428'); R(g, 0, G.by, w, 2, '#bf8a55'); R(g, 0, G.by + 2, w, 1, '#4a2c1c');
      // o agrônomo já de EPI, no canto (só para lembrar que está protegido)
      Arte.boneco(g, null, Math.round(w * 0.12), G.by + 2, Math.max(1, G.e - 1), s.epi, { t });
      const pr2 = provetaRect(G), [px, py, pw, ph] = pr2;
      if (s.fase === 'medir') {
        // o galão que inclina e despeja
        const fw = Math.max(20, Math.round(h * 0.2)), fh = Math.round(fw * 1.45), on = s.vaz > 0.5;
        const fx = px + pw + 6 - (on ? 8 : 0), fy = py - fh * 0.55 + (on ? 6 : 0);
        Arte.frasco(g, fx, fy, fw, fh, pr, false);
        if (on) { for (let yy = Math.round(fy + 4); yy < py + ph - 6 - (s.nivel / 100) * (ph - 14); yy += 2) R(g, px + Math.round(pw / 2) - 1 + ((yy >> 2) % 2), yy, 2, 2, (yy >> 1) % 2 ? '#86d6d2' : '#4db3b5'); }
        Arte.proveta(g, px, py, pw, ph, { nivel: s.nivel, max: 100, zona, t: on ? t : null });
        // a leitura (na base do menisco, na altura do olho)
        const base = py + ph - 6, alt = ph - 14, yl = Math.round(base - (s.nivel / 100) * alt);
        R(g, px + pw + 3, yl, 5, 1, COR.branco);
        escreve(g, Math.round(s.nivel) + ' mL', px + pw + 10, yl - 3, s.nivel >= zona[0] && s.nivel <= zona[1] ? '#5dffa0' : COR.branco, { contorno: COR.contorno });
        // a receita numa etiqueta (o papelzinho preso na parede)
        { const tx = 'Dose: ' + zona[0] + ' a ' + zona[1] + ' mL', tw = larg(tx, 1) + 12, ex = px - 10 - tw, ey = py + 4;
          Bio.caixa(g, ex, ey, tw, 18, '#f6f4ec'); R(g, ex + Math.round(tw / 2) - 2, ey - 3, 4, 4, '#e04a3f');
          escreve(g, tx, ex + 6, ey + 5, COR.tinta); }
        if (acabou) return;
        if (s.nivel > 0 && !s.enche) UI.botao(g, G.pronto, 'Pronto', COR.amarelo, s.aperta === 'pronto');
        if (s.nivel > zona[1] && !s.enche) UI.botao(g, G.esvazia, 'Esvaziar', COR.creme, s.aperta === 'esvazia');
        return;
      }
      // o tanque com a janelinha de nível; a torneira enchendo
      const tw = Math.round(w * 0.3), th = Math.round(h * 0.58), tx = Math.round(w * 0.5 - tw / 2), ty = G.by - th;
      R(g, tx - 1, ty - 1, tw + 2, th + 2, COR.contorno); R(g, tx, ty, tw, th, '#d9e2e4'); R(g, tx, ty, tw, 2, '#f4f8f8'); R(g, tx + tw - 4, ty, 4, th, '#9fb0b4');
      const jx = tx + 6, jw = tw - 16, jy = ty + 6, jh = th - 12;
      R(g, jx - 1, jy - 1, jw + 2, jh + 2, '#4d5160'); R(g, jx, jy, jw, jh, '#24303a');
      const misturado = s.despejou >= 0, nv = Math.round(jh * s.agua);
      if (nv > 0) { R(g, jx, jy + jh - nv, jw, nv, misturado ? '#4db3b5' : '#3d7fd6'); R(g, jx, jy + jh - nv, jw, 1, misturado ? '#86d6d2' : '#9cc6ff'); }
      if (misturado) for (let i = 0; i < 5; i++) { const a = t * 6 + i * 1.3; R(g, Math.round(jx + jw / 2 + Math.cos(a) * jw * 0.3), Math.round(jy + jh - nv / 2 + Math.sin(a) * Math.min(6, nv / 3)), 2, 1, '#dff6ff'); }
      // a marca da metade
      const [a, b] = P.METADE, ya = jy + jh - Math.round(jh * b), yb = jy + jh - Math.round(jh * a);
      R(g, jx + jw, ya, 4, yb - ya, 'rgba(255,210,58,0.85)'); R(g, jx - 4, ya, 4, yb - ya, 'rgba(255,210,58,0.85)');
      escreve(g, 'metade', jx + jw + 6, Math.round((ya + yb) / 2) - 3, COR.amarelo, { contorno: COR.contorno });
      // a torneira
      R(g, tx + Math.round(tw * 0.3), ty - 14, 14, 4, '#9fb0b4'); R(g, tx + Math.round(tw * 0.3) + 10, ty - 14, 4, 10, '#9fb0b4');
      if (s.agua < 1) for (let yy = ty - 4; yy < jy + jh - nv; yy += 2) R(g, tx + Math.round(tw * 0.3) + 11, yy, 2, 2, '#9cc6ff');
      // a proveta com a dose medida, que vira no tanque
      const k = s.despejou < 0 ? 0 : clamp(s.despejou / 0.5, 0, 1), qx = Math.round(w * 0.78 - (w * 0.78 - (tx + tw * 0.6)) * k), qy = Math.round(G.by - ph * 0.6 - k * th * 0.5);
      Arte.proveta(g, qx, qy, Math.max(10, Math.round(pw * 0.7)), Math.round(ph * 0.6), { nivel: s.despejou < 0 ? s.nivel : s.nivel * (1 - clamp((s.despejou - 0.5) / 0.6, 0, 1)), max: 100 });
      if (acabou || s.despejou >= 0) return;
      UI.botao(g, G.despeja, 'Pôr o produto', COR.amarelo, false);
    }
  };
})();
