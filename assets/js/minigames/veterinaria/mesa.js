/* Trivento Experience — VETERINÁRIA · a MESA (DL.Vet.Mesa): o que é igual em todos os atendimentos da clínica (o cachorro e o
   cavalo). A tela da escolha, o layout, a barra de ferramentas, a pausa, o eletro, o conforto, a mão fantasma, a curiosidade,
   a foto do susto e a calibragem (tecla G, só no endereço local).

   Cada paciente é um JOGO (J): { cfg, dados, etapas, ordem, escolha, sono(), reacao(), mundo(), fundoRosto(lado), ferramenta(...),
   cria(op, base), fim } e o cria() devolve o BICHO, que sabe se desenhar:
     camera(w, h) · monta(l, w, h) · mesa (ajudas a mais para as etapas) · centro() · pose() · depressa() · chegando(antes, agora)
     passa(dt) · cena(g, t, pose, pronto, rapido) · balao() · rosto(g, x, y, lado, pose, rapido) · sobreCena · naLente · toque · comeca
     Mesa.escolher(J)         a tela da escolha
     Mesa.operar(J, quem)     o atendimento
     Mesa.fim(op)             a alta (final.js) */
(function () {
  'use strict';
  const DL = window.DL, Vet = DL.Vet, Bio = DL.Bio, Cena = Vet.Cena, Som = Vet.Som, Tinta = Vet.Tinta;
  const R = Bio.R, COR = Bio.COR, clamp = Bio.clamp, Botao = Bio.Botao, larg = Bio.larg;
  const escreve = (g, s, x, y, cor, o) => DL.MG.escreve(g, s, x, y, cor, o);
  const Mesa = (Vet.Mesa = {});

  /* ================================================================ A ESCOLHA: três cartões grandes */
  Mesa.escolha = function (J) {
    const CFG = J.cfg, D = J.dados, E = J.escolha, ORDEM = J.ordem;
    const estreito = () => Bio.W < 260;
    const ret = (i) => {
      const W = Bio.W, y0 = 38, base = Bio.H - 28;
      if (Bio.emPe()) { const h = Math.floor((base - y0 - 8) / 3); return [6, y0 + i * (h + 4), W - 12, h]; }
      const w = Math.floor((W - 24) / 3);
      return [8 + i * (w + 4), y0, w, base - y0 - 5];
    };
    // quem está se mexendo (sobre) e desde quando; sozinho: sem mouse, eles se revezam
    let sobre = -1, desde = 0, t = 0, vez = -1, vezT = 1.6, sozinho = true;
    const quadros = new Map();
    const q = (v, n) => Math.round((v || 0) * n) / n;
    function bicho(raca, w, h, esc, p) {
      p.giro = q(p.giro, 22); p.rabo = q(p.rabo, 8); p.resp = Math.round(p.resp || 0); p.pulo = Math.round(p.pulo || 0);
      const ch = raca + w + 'x' + h + JSON.stringify(p);
      let c = quadros.get(ch);
      if (!c) {
        const T = new Tinta(w, h);
        E.pinta(T, raca, p, w, h, esc);
        c = T.canvas(); quadros.set(ch, c);
        if (quadros.size > 90) quadros.delete(quadros.keys().next().value);
      }
      return c;
    }
    function cartao(raca, i) {
      const P = D.PACIENTES[raca], b = new Botao({ rotulo: P.nome, r: () => ret(i), acao: () => { Som.toca(E.som); Mesa.operar(J, raca); } });
      let ult = null, prox = 0;
      b.limpa = () => { ult = null; };
      b.draw = function (g) {
        const pe = Bio.emPe(), [x, y0, w, h] = this.rect(), on = sobre === i, y = y0 + (this.apertado ? 1 : on ? -2 : 0);
        Bio.caixa(g, x, y, w, h, on ? '#fff3c4' : COR.creme);
        // o palco do cachorro
        const txt = pe ? 0 : Math.min(62, Math.round(h * 0.4)), aw = pe ? Math.min(Math.round(w * 0.46), h + 6) : w - 12, ah = pe ? h - 10 : h - txt - 8, ax = x + (pe ? 5 : 6), ay = y + 5, [c1, c2] = E.fundo[raca], ch = Math.round(ah * 0.26);
        R(g, ax, ay, aw, ah, '#141018'); R(g, ax + 1, ay + 1, aw - 2, ah - 2, c1); R(g, ax + 1, ay + ah - 1 - ch, aw - 2, ch, c2);
        g.save(); g.beginPath(); g.rect(ax + 1, ay + 1, aw - 2, ah - 2); g.clip();
        for (let k = 0; k < 7; k++) E.enfeite(g, ax + ((k * 53 + i * 31) % aw), ay + 8 + ((k * 37 + i * 17) % Math.max(10, ah - ch - 14))); // na parede
        const [pw, ph, pt] = E.palco || [124, 114, 126], esc = Math.min((aw - 4) / pw, (ah - 4) / ph), bw = aw - 2, bh = Math.min(ah - 2, Math.round(pt * esc));
        if (E.sombra !== false) Cena.sombra(g, ax + aw / 2, ay + ah - 7, Math.round(42 * esc), Math.max(2, Math.round(5 * esc)), 1);
        if (!ult || t >= prox) {
          const p = E.pose(t, i);
          if (on) E.jeito[raca](t - desde, p);
          ult = bicho(raca, bw, bh, esc, p); prox = t + 1 / CFG.ANIM_FPS;
        }
        g.drawImage(ult, ax + 1, ay + ah - 1 - bh);
        g.restore();
        // o nome, a raça e o jeitinho
        const tx = pe ? ax + aw + 6 : x + w / 2, tw = pe ? x + w - tx - 6 : w - 14, o = pe ? {} : { alinha: 'c' }, sobra = pe ? h - 14 : h - ah - 14;
        // o nome grande só se couber nos três (para os cartões ficarem iguais)
        const e = ORDEM.every((k) => { const d = D.PACIENTES[k]; return larg(d.nome, 2) <= tw && 21 + (Bio.quebra(d.raca, tw, 1).length + Bio.quebra(d.jeito, tw, 1).length) * 10 <= sobra; }) ? 2 : 1;
        let ty = pe ? y + 9 : ay + ah + 6;
        escreve(g, P.nome, tx, ty, COR.tinta, Object.assign({ esc: e }, o)); ty += e === 2 ? 20 : 12;
        for (const ln of Bio.quebra(P.raca, tw, 1)) { escreve(g, ln, tx, ty, COR.azulE, o); ty += 10; }
        ty += 1;
        for (const ln of Bio.quebra(P.jeito, tw, 1)) { if (ty > y + h - 9) break; escreve(g, ln, tx, ty, COR.cinzaE, o); ty += 10; }
      };
      return b;
    }
    const pequeno = (k, o) => new Botao(Object.assign({ cor: COR.creme, r: () => { const w = Math.min(104, Math.floor((Bio.W - 24) / 3)), x0 = Math.round((Bio.W - (w * 3 + 8)) / 2); return [x0 + k * (w + 4), Bio.H - 24, w, 20]; } }, o));
    const baixo = E.botoes().map((o, k) => pequeno(k, o)), ICO = baixo.map((b) => [b, b.icone]);
    const cartoes = ORDEM.map(cartao);
    return {
      titulo: D.TITULO, tituloCurto: ['Veterinária'], botoes: cartoes.concat(baixo),
      redimensiona() { quadros.clear(); cartoes.forEach((b) => b.limpa()); },
      sair() { quadros.clear(); },
      update(dt) {
        t += dt; vezT += dt;
        for (const [b, ic] of ICO) b.icone = estreito() ? null : ic;
        if (baixo[2]) baixo[2].rotulo = estreito() ? 'Álbum' : 'Figurinhas';
        if (sozinho && vezT > 2.6) { vezT = 0; vez = (vez + 1) % 3; sobre = vez; desde = t; }
      },
      toque(tipo, x, y) {
        const i = cartoes.findIndex((b) => { const [a, c, w, h] = b.rect(); return x >= a && y >= c && x < a + w && y < c + h; });
        if (i < 0) { if (!sozinho) { sozinho = true; vezT = 0; sobre = -1; } return; }
        sozinho = false;
        if (i !== sobre) { sobre = i; desde = t; }
      },
      draw(g, tt) {
        DL.MG.fundoFesta(g, tt * 0.35, Bio.W, Bio.H);
        escreve(g, estreito() ? E.pergunta[0] : E.pergunta[1], Bio.W / 2, 26, COR.branco, { alinha: 'c', sombra: COR.contorno });
      },
    };
  };

  /* ================================================================ A OPERAÇÃO: o layout */
  Mesa.escolher = (J) => Bio.ir(Mesa.escolha(J));
  Mesa.operar = (J, raca, op) => { Bio.textoSair = J.textoSair; Bio.ir(telaOperacao(J, raca), op); };

  // cena: a área principal (~70%); rosto: a janela quadrada; ecg; conf; instr: a linha da instrução; ferr: as ferramentas
  function layout() {
    const W = Bio.W, H = Bio.H, pe = Bio.emPe(), bar = 20, ferr = H < 220 ? 24 : 32, l = { pe, W, H, bar };
    if (pe) {
      const f = clamp(Math.round(H * 0.24), 66, 104), e = Math.round(f * 0.6), y = bar + f + 31;
      Object.assign(l, { rosto: [4, bar + 3, f, f], ecg: [f + 7, bar + 3, W - f - 11, e], conf: [f + 8, bar + 3 + e + 8, W - f - 13], instr: [0, bar + f + 6, W, 25], cena: [0, y, W, H - ferr - y], ferr: [0, H - ferr, W, ferr] });
    } else {
      const s = clamp(Math.round(W * 0.28), 92, 158), f = Math.min(s - 8, H - bar - 50), x = W - s, y2 = bar + f + 7;
      Object.assign(l, { rosto: [x + Math.round((s - f) / 2), bar + 4, f, f], ecg: [x + 4, y2, s - 8, H - y2 - 17], conf: [x + 5, H - 13, s - 10], instr: [0, bar, x, 15], cena: [0, bar + 15, x, H - bar - 15 - ferr], ferr: [0, H - ferr, x, ferr] });
    }
    return l;
  }
  /* ================================================================ A OPERAÇÃO: a tela */
  function telaOperacao(J, raca) {
    const CFG = J.cfg, D = J.dados, tr = CFG.TRANSICAO, P = D.PACIENTES[raca], N = D.ETAPAS.length;
    const op = { J, raca, etapa: CFG.COMECA || 0, etapaT: 0, t: 0, tr: 0, pausado: false, conforto: CFG.CONFORTO.inicio, confMostra: CFG.CONFORTO.inicio, bpm: CFG.ECG.bpm, sono: J.sono(raca), eletro: { x: 0, fase: 0, dados: [] }, reacao: J.reacao(raca), passo: null, mundo: J.mundo(raca), foto: null, ponteiro: null, dicaT: 0, notas: [], fila: [], l: null, cam: null };
    const pronto = () => op.tr >= tr.fim;
    // a chegada segue o relógio de verdade (a moldura limita o passo a 0,05 s: num aparelho lento ela demoraria mais)
    let marca = 0;
    function relogio(dt) { const n = performance.now(), d = marca ? (n - marca) / 1000 : dt; marca = n; return Math.min(0.12, Math.max(dt, d)); }

    function monta() {
      const l = (op.l = layout()), [, , w, h] = l.cena;
      op.cam = bicho.camera(w, h); bicho.monta(l, w, h);
      op.fundoRosto = J.fundoRosto(l.rosto[2] - 8);
      op.eletro = { x: 0, fase: 0, dados: [] };
    }

    /* ---------------- a mesa: o que cada etapa pode usar (etapas.js) */
    const mesa = {
      mundo: op.mundo, som: (n, a) => Som.toca(n, a), tremer: (v) => Bio.tremer(v), reacao: op.reacao,
      get Z() { return op.cam.Z; },
      px: (x, y) => [Math.round((x - op.cam.ox) * op.cam.Z), Math.round((y - op.cam.oy) * op.cam.Z)],
      unidade: (x, y) => [x / op.cam.Z + op.cam.ox, y / op.cam.Z + op.cam.oy],
      tela: (x, y) => { const [a, b] = mesa.px(x, y); return [a + op.l.cena[0], b + op.l.cena[1]]; },
      fala(s, x, y, cor) { if (op.t - (op.falaT || -9) < 0.5) return; op.falaT = op.t; const [a, b] = mesa.tela(x, y), m = larg(s, 1) / 2 + 3; Bio.flutua(s, clamp(a, m, op.l.cena[0] + op.l.cena[2] - m), Math.max(b, op.l.cena[1] + 12), cor || COR.branco); },
      faisca(x, y, cor, n) { const [a, b] = mesa.tela(x, y); Bio.estoura(a, b, cor, n || 12); },
      // fim da etapa: a nota junta a precisão e os sustos dela
      conclui(r) {
        const s = op.reacao.contas, sustos = s[2] - op.antes[2] + 2 * (s[3] - op.antes[3]), nota = clamp(r.precisao - sustos * 0.15, 0, 1), [mx, my, my2] = bicho.centro();
        const [txt, som, cor] = nota > 0.8 ? ['Perfeito!', 'perfeito', COR.amarelo] : nota > 0.45 ? ['Bom!', 'bom', COR.verdeC] : ['Calma, doutor!', 'calma', '#ff9a78'];
        op.notas[op.etapa] = nota; Som.toca(som);
        const [a, b] = mesa.tela(mx, my); Bio.flutua(txt, a, b, cor, 2);
        if (nota > 0.45) mesa.faisca(mx, my2, cor, nota > 0.8 ? 26 : 12);
        op.acaba = CFG.PAUSA_ETAPA;
      },
    };
    const bicho = J.cria(op, { mesa, pronto, pausa: () => op.pausado });
    Object.assign(mesa, bicho.mesa);
    function comecaEtapa() {
      const f = J.etapas[D.ETAPAS[op.etapa].id];
      if (bicho.comeca) bicho.comeca(D.ETAPAS[op.etapa]);
      op.reacao.jeito = null; op.passo = f ? f(mesa) : null; op.etapaT = 0; op.dicaT = 0; op.antes = op.reacao.contas.slice(); op.acaba = 0;
    }
    const cursor = (v) => { const c = document.getElementById('bioCanvas'); if (c && c.style.cursor !== v) c.style.cursor = v; };
    function reage(e) {
      const n = { susto: 2, panico: 3 }[e];
      Som.toca((J.sons && J.sons[e]) || e, op.raca);
      if (n) op.conforto = Math.max(0, op.conforto - CFG.REACAO.CONFORTO[n]);
      if (e === 'susto') Bio.tremer(0.12);
      if (e === 'panico') { op.estouro = CFG.REACAO.PANICO.estoura; if (op.passo && op.passo.larga) op.passo.larga(); }
    }
    /* ---------------- os botões: som e pausa na barra; o menu da pausa */
    const largMenu = () => Math.min(170, Bio.W - 24), menuY = () => Math.round(Bio.H / 2 - 58);
    const quadradinho = (o) => {
      const b = new Botao(Object.assign({ rotulo: '', cor: COR.creme }, o));
      b.draw = function (g) { const [x, y, w, h] = this.rect(), d = this.apertado ? 1 : 0; Bio.caixa(g, x, y + d, w, h - d, this.cor, { sombra: false }); Bio.Arte.icone(g, this.icone, x + Math.round(w / 2) - 5, y + d + 2); };
      return b;
    };
    const bPausa = quadradinho({ icone: 'vt_pausa', r: () => [Bio.W - 78, 3, 23, 15], acao: () => pausa(true) });
    const bSom = quadradinho({ icone: Som.mudo() ? 'vt_mudo' : 'vt_som', r: () => [Bio.W - 104, 3, 23, 15], acao: () => som() });
    const item = (i, o) => new Botao(Object.assign({ visivel: false, cor: COR.creme, r: () => [Math.round((Bio.W - largMenu()) / 2) + 8, menuY() + 19 + i * 24, largMenu() - 16, 20] }, o));
    const mSom = item(1, { rotulo: 'Som', acao: () => som() });
    const menu = [item(0, { rotulo: 'Continuar', icone: 'play', cor: COR.amarelo, principal: true, acao: () => pausa(false) }), mSom,
      item(2, { rotulo: 'Começar de novo', acao: () => Mesa.operar(J, raca) }), item(3, { rotulo: J.outro || 'Outro paciente', acao: () => Mesa.escolher(J) })];
    function som(mantem) {
      const m = mantem === true ? Som.mudo() : Som.alterna();
      bSom.icone = m ? 'vt_mudo' : 'vt_som'; mSom.rotulo = m ? 'Som: desligado' : 'Som: ligado';
    }
    function pausa(v) {
      if (op.pausado === v || (v && !pronto())) return;
      op.pausado = v; Som.toca(v ? 'pausa' : 'volta'); som(true);
      menu.forEach((b) => { b.visivel = v; }); bPausa.visivel = bSom.visivel = !v;
    }
    const sumiu = () => { if (document.hidden) pausa(true); };

    /* ---------------- os painéis */
    function topo(g, l) {
      R(g, 0, 0, l.W, l.bar - 1, '#162536'); R(g, 0, l.bar - 1, l.W, 1, COR.amarelo);
      const E = D.ETAPAS[op.etapa], n = (op.etapa + 1) + '/' + N;
      escreve(g, ['Etapa ' + n + ' · ' + E.nome, n + ' ' + E.nome, n].find((s) => larg(s, 1) <= l.W - 112) || n, 5, 6, COR.amarelo, { sombra: COR.contorno });
    }
    function instrucao(g, l) {
      const [x, y, w, h] = l.instr, L = Bio.quebra(pronto() ? (op.passo && op.passo.faz) || D.ETAPAS[op.etapa].faz : (bicho.chegou ? bicho.chegou() : P.nome + ' chegou!'), w - 10, 1).slice(0, 2);
      R(g, x, y, w, h, COR.creme); R(g, x, y + h - 1, w, 1, COR.contorno);
      L.forEach((s, i) => escreve(g, s, x + w / 2, y + (l.pe ? (L.length > 1 ? 4 : 9) : 4) + i * 10, COR.tinta, { alinha: 'c' }));
    }
    // as ferramentas: a da vez em destaque; as usadas em verde; as próximas apagadas
    function ferramentas(g, l) {
      const [x, y, w, h] = l.ferr, gr = h >= 32, cab = gr ? 30 : 20, vis = Math.min(N, Math.floor((w - 8) / cab)), i0 = clamp(op.etapa - Math.floor(vis / 2), 0, N - vis), x0 = x + Math.round((w - vis * cab) / 2), e = gr ? 2 : 1;
      R(g, x, y, w, h, '#1b2c3f'); R(g, x, y, w, 1, '#3d5a78');
      for (let k = 0; k < vis; k++) {
        const i = i0 + k, on = i === op.etapa && pronto(), foi = i < op.etapa, up = on ? 1 : 0, bx = x0 + k * cab + 1, by = y + 3 - up, bw = cab - 2, bh = h - 5 + up;
        Bio.caixa(g, bx, by, bw, bh, on ? COR.amarelo : foi ? '#7fae8a' : '#54697f', { sombra: false });
        if (!on) g.globalAlpha = foi ? 0.75 : 0.42;
        Bio.Arte.icone(g, D.ETAPAS[i].icone, bx + Math.round(bw / 2) - 6 * e, by + Math.round(bh / 2) - 6 * e, e);
        g.globalAlpha = 1;
      }
    }
    function zzz(g, x, y) {
      for (let i = 0; i < 2; i++) { const f = (op.sono.t / CFG.SONO.ciclo + i * 0.5) % 1; if (f > 0.8) continue; escreve(g, i ? 'z' : 'Z', Math.round(x + Math.sin(f * 7) * 3 + f * 8), Math.round(y - f * 18), COR.branco, { contorno: '#24506b' }); }
    }
    // a curiosidade da etapa que acabou, no respiro antes da próxima
    function curiosidade(g, l) {
      if (!(op.acaba > 0) || !op.passo) return;
      const [cx, cy, cw, ch] = l.cena, f = CFG.PAUSA_ETAPA - op.acaba, k = Bio.saidaVolta(clamp((f - 0.45) / 0.25, 0, 1)); if (k <= 0) return;
      const w = Math.min(cw - 10, 330), L = Bio.quebra(D.ETAPAS[op.etapa].sabia, w - 14, 1), h = 19 + L.length * 10, x = cx + Math.round((cw - w) / 2), y = cy + ch - Math.round((h + 4) * k);
      g.save(); g.beginPath(); g.rect(cx, cy, cw, ch); g.clip();
      Bio.caixa(g, x, y, w, h, COR.creme); escreve(g, 'Você sabia?', x + 7, y + 5, COR.azulE); L.forEach((s, i) => escreve(g, s, x + 7, y + 16 + i * 10, COR.tinta));
      if (f > CFG.PULA) R(g, x + 3, y + h - 3, Math.round(((w - 6) * op.acaba) / (CFG.PAUSA_ETAPA - CFG.PULA)), 1, COR.laranja);
      g.restore();
    }
    // a pose para a foto do fim: guarda a do maior susto (empate: sorteia)
    function fotografa() {
      const r = op.reacao, n = r.nivel, id = r.contas.join(); if (!n || r.t < [0, 0.9, 0.24, 0.3][n] || op.fotoDe === id) return;
      op.fotoDe = id; if (!op.foto || n > op.foto.nivel || (n === op.foto.nivel && Math.random() < 0.5)) op.foto = { nivel: n, pose: JSON.parse(JSON.stringify(r.ultPose)), etapa: op.etapa };
    }
    function painelPausa(g) {
      const w = largMenu(), y = menuY();
      g.globalAlpha = 0.6; R(g, 0, 0, Bio.W, Bio.H, '#07040c'); g.globalAlpha = 1;
      Bio.caixa(g, Math.round((Bio.W - w) / 2), y, w, 120, '#2c4258');
      escreve(g, 'PAUSA', Bio.W / 2, y + 8, COR.amarelo, { alinha: 'c', sombra: COR.contorno });
    }

    return {
      op, titulo: D.TITULO, semBarra: true, botoes: [bPausa, bSom].concat(menu),
      emPartida: () => true,
      entrar() { monta(); Vet.Fluxo.op = op; op.partida = DL.Desafios ? DL.Desafios.iniciarMinigame(CFG.ID) : Promise.resolve(null); document.addEventListener('visibilitychange', sumiu); },
      sair() { cursor(''); document.removeEventListener('visibilitychange', sumiu); if (Vet.Fluxo.op === op) Vet.Fluxo.op = null; },
      redimensiona() { monta(); },
      tecla(ev) {
        if (Bio.confirmandoSair()) return false;
        if (ev.key === 'Escape' || ev.key === 'p' || ev.key === 'P') { pausa(!op.pausado); return true; }
        if (ev.key === 'm' || ev.key === 'M') { som(); return true; }
        if (bicho.tecla && !op.pausado && pronto() && bicho.tecla(ev)) return true;
        if (CFG.AJUSTE() && ajuste(ev.key)) return true;
        return false;
      },
      update(dt) {
        if (op.pausado) return;
        op.t += dt;
        if (op.fila.length && pronto() && (op.filaT = (op.filaT || 0) + dt) > (CFG.FILA || 0.1)) { op.filaT = 0; op.fila.shift()(); } // as outras poses do corpo, aos poucos
        const a = op.tr;
        if (!pronto()) {
          op.tr += relogio(dt);
          bicho.chegando(a, op.tr);
          if (pronto()) comecaEtapa();
        } else {
          op.etapaT += dt;
          const r = op.reacao;
          op.tempo = (op.tempo || 0) + (op.acaba > 0 ? 0 : dt);
          for (const s of op.sono.update(dt)) if (!r.nivel && !op.acordou) Som.toca(s);
          if (op.passo) op.passo.update(dt);
          r.update(dt); r.eventos().forEach(reage); fotografa();
          if (op.estouro > 0 && (op.estouro -= dt) <= 0) { Bio.tremer(0.45); Bio.hitstop(3); }
          op.dicaT += dt;
          if (op.acaba > 0 && r.nivel < 3 && (op.acaba -= dt) <= 0) { if (op.etapa < N - 1) { op.etapa++; comecaEtapa(); } else Mesa.fim(op); }
          op.bpm += (CFG.REACAO.BPM[r.nivel] - op.bpm) * Math.min(1, dt * 5);
        }
        // os batimentos: a varredura anda e cada coluna guarda a altura da onda
        const el = op.eletro, w = op.l.ecg[2] - 8, antes = el.fase, df = (dt * op.bpm) / 60, x1 = el.x + dt * 46, n = Math.floor(x1) - Math.floor(el.x);
        // (cada coluna guarda o ponto mais alto do seu pedacinho de tempo: com o coração disparado, o pico não some)
        for (let i = 1; i <= n; i++) {
          let v = 0; const f0 = op.ecgF == null ? antes : op.ecgF, f1 = antes + (df * i) / n, a = i === 1 ? f0 : antes + (df * (i - 1)) / n;
          for (let k = 1; k <= 8; k++) { const o = Cena.onda((a + ((f1 - a) * k) / 8 + 1) % 1); if (Math.abs(o) > Math.abs(v)) v = o; }
          el.dados[(Math.floor(el.x) + i) % w] = v;
        }
        if (n) op.ecgF = null; else if (op.ecgF == null) op.ecgF = antes; else if (op.ecgF > (antes + df) % 1) op.ecgF -= 1;
        el.x = x1 % w; el.fase = (antes + df) % 1;
        if (antes < 0.24 && el.fase >= 0.24) Som.toca('bipe', op.reacao.nivel >= 2);
        op.confMostra += (op.conforto - op.confMostra) * Math.min(1, dt * 6);
        bicho.passa(dt);
      },
      draw(g, t) {
        const l = op.l, [cx, cy, cw, ch] = l.cena, dorme = pronto(), p = bicho.pose(), rx = op.reacao, rapido = dorme ? rx.rapido : bicho.depressa();
        R(g, 0, 0, l.W, l.H, '#22384a');
        // o paciente, no lugar dele
        g.save(); g.beginPath(); g.rect(cx, cy, cw, ch); g.clip(); g.translate(cx, cy);
        bicho.cena(g, t, p, dorme, rapido);
        g.restore();
        if (bicho.sobreCena) bicho.sobreCena(g, t);
        curiosidade(g, l);
        if (dorme) { const b = bicho.balao(); if (b) balao(g, cx + b[0], cy + b[1], 2); naMao(g, l, t); }
        instrucao(g, l); ferramentas(g, l);
        // a janela do rostinho, o eletro e o conforto
        const [ix, iy, iw] = Cena.aparelho(g, l.rosto[0], l.rosto[1], l.rosto[2], l.rosto[2]);
        g.save(); g.beginPath(); g.rect(ix, iy, iw, iw); g.clip();
        g.drawImage(op.fundoRosto, ix, iy); bicho.rosto(g, ix, iy, iw, p, rapido);
        g.restore();
        if (dorme) balao(g, ix + iw - (rx.nivel === 3 ? (l.pe || l.H < 220 ? 15 : 22) : 12), iy + 6, l.pe || l.H < 220 ? 2 : 3);
        Cena.ecg(g, Cena.aparelho(g, ...l.ecg), op.eletro, op.bpm, rx.nivel >= 2);
        Cena.conforto(g, l.conf[0], l.conf[1], l.conf[2], op.confMostra, t);
        // (em pé a barra de cima é estreita: o nome da etapa vai embaixo do conforto)
        if (l.pe && larg('Etapa 1/' + N + ' · ' + D.ETAPAS[op.etapa].nome, 1) > l.W - 112) escreve(g, larg(D.ETAPAS[op.etapa].nome, 1) <= l.conf[2] ? D.ETAPAS[op.etapa].nome : D.ETAPAS[op.etapa].nome.split(' ')[0], l.conf[0] + 1, l.conf[1] + 13, COR.amarelo);
        topo(g, l);
        if (bicho.naLente) bicho.naLente(g, l, t);
        if (CFG.AJUSTE()) painelAjuste(g, l);
        if (op.pausado) painelPausa(g);
      },
      toque(tipo, x, y) {
        const [cx, cy, cw, ch] = op.l.cena, na = x >= cx && y >= cy && x < cx + cw && y < cy + ch;
        op.ponteiro = na && !(bicho.botao && bicho.botao(x, y)) ? [x, y] : null; // (em cima de um botão da cena, a mão fica livre)
        if (op.pausado || !pronto() || !op.passo) return;
        // no respiro, um toque pula a curiosidade
        if (op.acaba > 0) { if (tipo === 'down' && CFG.PAUSA_ETAPA - op.acaba > CFG.PULA) op.acaba = 0.01; return; }
        if (bicho.toque && bicho.toque(tipo, x, y, na)) return;
        if (tipo === 'down' && !na) return;
        if (tipo === 'down' && op.reacao.nivel === 3) return; // (no meio do pânico ninguém opera)
        op.passo.toque(tipo, ...mesa.unidade(x - cx, y - cy));
      },
    };

    // "?" e "!!" em cima da cabeça
    function balao(g, x, y, e) {
      const r = op.reacao, n = r.nivel; if (!n || (n === 3 && r.t > CFG.REACAO.PANICO.patinha) || (n < 3 && r.t > 1.1) || r.t < CFG.REACAO.PANICO.estoura) return;
      const k = r.t < 0.2 ? 1 : 0;
      escreve(g, ['', '?', '!', '!!'][n], Math.round(x), Math.round(y - k * 3), ['', COR.branco, COR.amarelo, '#ff6b5e'][n], { esc: n === 3 ? e + k : e, alinha: 'c', contorno: COR.contorno });
    }
    // a ferramenta seguindo a mão, e a mãozinha fantasma na primeira vez
    function naMao(g, l, t) {
      const ps = op.passo; if (!ps || op.pausado) { cursor(''); return; }
      const [cx, cy, cw, ch] = l.cena, toque = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches), pt = ps.ponta(), pronta = pt && (op.ponteiro || op.reacao.nivel === 3) && !op.acaba;
      cursor(!toque && op.ponteiro && pronta ? 'none' : '');
      g.save(); g.beginPath(); g.rect(cx, cy, cw, ch); g.clip();
      const d = ps.dica && ps.dica();
      if (d && op.dicaT > 0.6) {
        const f = (op.dicaT - 0.6) % 2.6, k = clamp((f - 0.4) / 1.6, 0, 1), [x, y] = mesa.tela(...d[2][Math.round(k * (d[2].length - 1))]);
        g.globalAlpha = f < 0.2 ? f * 5 : f > 2.3 ? Math.max(0, (2.6 - f) / 0.3) : 1; Bio.Arte.mao(g, x, y); g.globalAlpha = 1;
      }
      if (pronta) { const [x, y] = mesa.tela(pt[0], pt[1]), tr2 = op.reacao.forte ? (Math.floor(t * 30) % 2 ? 2 : -2) : 0; J.ferramenta(g, ps.ferramenta, x + tr2, y, op.cam.Z, ps); }
      g.restore();
    }
    // AJUSTE (só no endereço local, tecla G): a tensão ao vivo; + e - mudam a sensibilidade; 1, 2, 3 disparam cada nível
    function ajuste(k) {
      const r = op.reacao;
      if (k === 'g' || k === 'G') op.ajuste = !op.ajuste;
      else if (k === '+' || k === '=') r.sensivel = Math.min(3, Math.round((r.sensivel + 0.1) * 10) / 10);
      else if (k === '-') r.sensivel = Math.max(0.2, Math.round((r.sensivel - 0.1) * 10) / 10);
      else if ((k === 'n' || k === 'N') && pronto() && !op.acaba && op.etapa < N - 1) { op.etapa++; comecaEtapa(); } // (pula a etapa)
      else if ('123'.includes(k) && pronto() && r.nivel < 3) { r.descanso = 0; r.tensao = [0, 25, 60, 100][k]; r.calma = 0; r.entra(+k); }
      else return false;
      return true;
    }
    function painelAjuste(g, l) {
      if (!op.ajuste) return;
      const r = op.reacao, c = CFG.REACAO, x = 4, y = l.cena[1] + 4, w = 176, v = op.passo && op.passo.mao ? op.passo.mao.vel : 0;
      g.globalAlpha = 0.85; R(g, x, y, w, 52, '#0f1a26'); g.globalAlpha = 1;
      escreve(g, 'nível ' + r.nivel + ' · tensão ' + Math.round(r.tensao), x + 4, y + 5, COR.branco);
      R(g, x + 4, y + 16, w - 8, 7, '#2b2f3e'); R(g, x + 4, y + 16, Math.round((w - 8) * r.tensao / 100), 7, ['#55b552', '#f6c443', '#d6812a', '#e04a3f'][r.nivel]);
      for (const s of [1, 2, 3]) R(g, x + 4 + Math.round((w - 8) * c.SOBE[s] / 100), y + 15, 1, 9, COR.branco);
      escreve(g, 'mão ' + Math.round(v) + ' · N pula a etapa', x + 4, y + 29, '#86cbe0');
      escreve(g, 'sensível ' + r.sensivel.toFixed(1) + ' · teclas + e -', x + 4, y + 41, COR.amarelo);
    }
  }
})();
