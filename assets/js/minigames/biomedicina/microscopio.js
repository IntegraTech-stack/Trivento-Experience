/* Trivento Experience — BIOMEDICINA · minigame de DENTRO: "CAÇA NO MICROSCÓPIO" (a lógica).
   Aberto pela bancada de Biomedicina na Sala 3 (Citologia Clínica) da faculdade (entradas.js).
   As lâminas e os textos ficam em dados-laminas.js; a arte em microscopio-arte.js.

   Telas: bancada (escolher a lâmina + "Olhar no microscópio" + Livro de descobertas) → visão do microscópio
   (arrastar a lâmina por baixo do círculo, tocar nos alvos) → resultado. */
(function () {
  'use strict';
  const DL = window.DL, Bio = DL.Bio, C = Bio.COR, R = Bio.R;
  const ID = 'bio_microscopio';
  const M = (Bio.Microscopio = Bio.Microscopio || {});

  // a lâmina está liberada? (a 1 sempre; as outras quando a anterior foi concluída)
  M.liberada = (lam) => { const L = DL.BioDados.laminas, i = L.indexOf(lam); return i <= 0 || Bio.salvo.estrelas('laminas', L[i - 1].id) > 0; };

  /* ================================================================ a BANCADA */
  M.bancada = function (selInicial) {
    const L = DL.BioDados.laminas;
    let sel = selInicial != null ? selInicial : Math.max(0, L.findIndex((l) => !Bio.salvo.estrelas('laminas', l.id)));
    if (sel < 0 || !M.liberada(L[sel])) sel = 0;
    // as lâminas: plaquinhas de vidro para escolher (embaixo à direita ou embaixo em pé)
    function rectLamina(i) {
      const W = Bio.W, H = Bio.H, emPe = Bio.emPe(), n = L.length;
      if (emPe) { const w = Math.min(W - 24, 200), h = 26; return [Math.round((W - w) / 2), H - 58 - (n - i) * (h + 4) - 4, w, h]; }
      const w = 76, h = 26, x0 = Math.round(W * 0.55);
      return [x0 + 2, Bio.ALT_BARRA + 30 + i * (h + 5), Math.min(w + 40, W - x0 - 8), h];
    }
    const botoesLam = L.map((lam, i) => {
      const b = new Bio.Botao({ rotulo: '', r: () => rectLamina(i), acao: () => {
        if (!M.liberada(lam)) { const r = rectLamina(i); Bio.flutua('Conclua a anterior!', r[0] + r[2] / 2, r[1], C.vermelhoC); Bio.som('errado'); return; }
        sel = i;
      } });
      b.draw = function (g, t) { desenhaLamina(g, lam, i, this, t); };
      return b;
    });
    function desenhaLamina(g, lam, i, b, t) {
      const [x, y, w, h] = b.rect(), d = b.apertado ? 1 : 0, livre = M.liberada(lam), on = sel === i;
      Bio.caixa(g, x, y + d, w, h - d, on ? C.amarelo : livre ? C.creme : '#9c94a6', { sombra: !b.apertado });
      // a lâmina de vidro em miniatura
      R(g, x + 5, y + d + 6, 20, h - 12 - d, 'rgba(190,220,235,0.9)'); R(g, x + 10, y + d + 8, 9, h - 16 - d, lam.cor);
      R(g, x + 5, y + d + 6, 20, 1, '#fff');
      Bio.escreve(g, 'Lâmina ' + lam.id, x + 30, y + d + 5, C.tinta);
      Bio.escreve(g, lam.nome, x + 30, y + d + 14, livre ? C.cinzaE : '#5b5366');
      if (!livre) Bio.Arte.icone(g, 'cadeado', x + w - 16, y + d + Math.round(h / 2 - 6));
      else { const est = Bio.salvo.estrelasNivel('laminas', lam.id, Bio.Jogo.dificuldade); if (est > 0 && Bio.Px) Bio.Px.draw(g, ['medalha_bronze', 'medalha_prata', 'medalha_ouro'][Math.min(3, est) - 1], x + w - 11, y + d + h / 2, { sombra: false }); }
    }
    const olhar = new Bio.Botao({ rotulo: 'Olhar no microscópio', icone: 'lupa', cor: C.verdeC, principal: true, pulsa: true, esc: 1,
      r: () => { const W = Bio.W, H = Bio.H, emPe = Bio.emPe(), w = emPe ? Math.min(W - 24, 200) : Math.min(150, Math.round(W * 0.45) - 8); return emPe ? [Math.round((W - w) / 2), H - 54, w, 24] : [Math.round(W * 0.55) + 2, H - 56, w, 24]; },
      acao: () => Bio.ir(M.visao(L[sel])) });
    const livro = new Bio.Botao({ rotulo: 'Livro de descobertas', icone: 'livro', cor: C.amarelo,
      r: () => { const W = Bio.W, H = Bio.H, emPe = Bio.emPe(), w = emPe ? Math.min(W - 24, 200) : Math.min(150, Math.round(W * 0.45) - 8); return emPe ? [Math.round((W - w) / 2), H - 27, w, 22] : [Math.round(W * 0.55) + 2, H - 28, w, 22]; },
      acao: () => Bio.ir(Bio.telaAlbum({ grupo: 'microscopio', titulo: 'Livro de descobertas', voltar: () => Bio.ir(M.bancada(sel)) })) });

    // o nível (vale para a lâmina: mais iscas, relógio, foco mais exigente, erro custa tempo)
    const nivel = Bio.Jogo.seletorNivel(() => { const W = Bio.W, emPe = Bio.emPe(); if (emPe) return [Math.round(W / 2 - 66), Bio.ALT_BARRA + 6, 132, 18]; const r = rectLamina(0); return [r[0], r[1] - 23, r[2], 18]; });
    return {
      titulo: 'CAÇA NO MICROSCÓPIO · Biomedicina',
      entrar() { if (Bio.Jogo) Bio.Jogo.desligaUI(); Bio.dica(() => { const r = olhar.rect(); return r[0] + r[2] / 2; }, () => { const r = olhar.rect(); return r[1] + 14; }, 'olhar'); },
      update() {},
      draw(g, t) { M.desenhaBancada(g, t, L[sel]); },
      botoes: botoesLam.concat([olhar, livro, nivel]),
    };
  };

  // a bancada do laboratório (fundo): parede clara, bancada, o microscópio grande à esquerda (em pé: no alto)
  M.desenhaBancada = function (g, t, lam) {
    const W = Bio.W, H = Bio.H, emPe = Bio.emPe(), Px = Bio.Px;
    // a parede de azulejos brancos
    R(g, 0, 0, W, H, '#e8ecef');
    for (let y = Bio.ALT_BARRA; y < H; y += 12) R(g, 0, y, W, 1, 'rgba(160,175,190,0.35)');
    for (let y = Bio.ALT_BARRA; y < H; y += 12) for (let x = ((y / 12) % 2) * 6; x < W; x += 12) R(g, x, y, 1, 12, 'rgba(160,175,190,0.25)');
    const by = emPe ? Math.round(H * 0.46) : Math.round(H * 0.72);
    if (Px && !emPe) {
      // a prateleira com vidraria colorida e a janela
      const sx = Math.round(W * 0.06), sy = Bio.ALT_BARRA + 22, sw = Math.round(W * 0.42);
      R(g, sx - 1, sy + 12, sw + 2, 4, Px.K); R(g, sx, sy + 12, sw, 2, '#b07a50');
      ['#3fae5a', '#4ea2e3', '#e8746a', '#f6c443', '#a982e3'].forEach((c, i) => { const fx = sx + 6 + i * Math.floor((sw - 12) / 5); R(g, fx, sy + 1, 6, 11, Px.K); R(g, fx + 1, sy + 5, 4, 6, c); R(g, fx + 2, sy, 2, 2, Px.K); R(g, fx + 1, sy + 5, 1, 4, 'rgba(255,255,255,0.5)'); });
      // o selo do rank no canto
      if (Bio.Jogo) Bio.Jogo.seloRank(g, 6, Bio.ALT_BARRA + 4, t);
    }
    R(g, 0, by, W, H - by, '#8a5a3a'); R(g, 0, by, W, 3, '#b07a50'); R(g, 0, by + 3, W, 1, '#5c3a24');
    for (let x = 6; x < W; x += 22) R(g, x, by + 8, 12, 1, 'rgba(0,0,0,0.12)');
    if (DL.Bio.Arte.microscopioGrande) {
      const mx = emPe ? Math.round(W / 2) : Math.round(W * 0.27), esc = emPe ? 2 : (H >= 200 ? 3 : 2);
      DL.Bio.Arte.microscopioGrande(g, mx, by + 2, esc, t, lam);
    }
  };

  /* ================================================================ a VISÃO DO MICROSCÓPIO */
  // A lâmina (maior que o círculo) fica "por baixo": arrastar move a lâmina; um toque curto procura o que
  // está embaixo do dedo. Alvo: anel verde, +100 e o cartão técnico. Normal: anel cinza, a frase e −25.
  const Dd = () => DL.BioDados, AR = () => Bio.Arte;
  // espalha os elementos na lâmina: os alvos longe da beirada e longe uns dos outros; os normais em volta
  function monta(lam, multNormais) {
    const [lw, lh] = lam.tamanho, els = [], alvos = [];
    const livre = (x, y, r, dMin) => els.every((e) => Math.hypot(e.x - x, e.y - y) >= (e.alvo || dMin > 20 ? Math.max(dMin, e.r + r + 4) : dMin));
    let sem = 1;
    lam.alvos.forEach((a) => { for (let i = 0; i < a.qtd; i++) {
      let x = 0, y = 0;
      for (let k = 0; k < 400; k++) { x = 34 + Math.random() * (lw - 68); y = 34 + Math.random() * (lh - 68); if (livre(x, y, 10, k < 300 ? 70 : 30)) break; }
      const e = { tipo: a.tipo, x, y, r: AR().raioCel(a.tipo), alvo: true, v: sem++, achado: false };
      els.push(e); alvos.push(e);
    } });
    lam.normais.forEach((n) => { const qtd = Math.round(n.qtd * (multNormais || 1)); for (let i = 0; i < qtd; i++) {
      const r = AR().raioCel(n.tipo);
      let x = 0, y = 0;
      for (let k = 0; k < 60; k++) { x = 8 + Math.random() * (lw - 16); y = 8 + Math.random() * (lh - 16); if (livre(x, y, r, r * 2 + 1)) break; }
      els.push({ tipo: n.tipo, x, y, r, alvo: false, v: sem++ });
    } });
    // os grandes por baixo, os pequenos por cima
    els.sort((p, q) => q.r - p.r);
    return { els, alvos };
  }
  // o fundo da lâmina (a cor + pontinhos), feito uma vez
  function fundoLamina(lam) {
    return Bio.spr('lamina:' + lam.id, lam.tamanho[0], lam.tamanho[1], (g) => {
      const [lw, lh] = lam.tamanho;
      R(g, 0, 0, lw, lh, lam.cor);
      for (let i = 0; i < lw * lh / 90; i++) { const x = Math.random() * lw | 0, y = Math.random() * lh | 0; R(g, x, y, 1, 1, i % 3 ? 'rgba(150,80,110,0.10)' : 'rgba(255,255,255,0.35)'); }
    });
  }

  M.visao = function (lam) {
    const J = Bio.Jogo, Px = Bio.Px, EL = Dd().elementos, [lw, lh] = lam.tamanho;
    // o nível: mais iscas, relógio (se a lâmina não tiver), foco mais exigente
    const NV = J.nivel(), LN = NV.lamina || {}, lamT = lam.tempo || LN.tempo || 0, tolFoco = LN.foco || 0.07;
    const { els, alvos } = monta(lam, LN.normais);
    const tipos = []; alvos.forEach((a) => { if (!tipos.includes(a.tipo)) tipos.push(a.tipo); });
    let t = 0, camX = lw / 2, camY = lh / 2, toque = null, fim = 0, acabou = false, tempo = lamT, esgotou = false;
    let vx = 0, vy = 0;                       // a inércia do arrasto
    let lente = 10, foco = 0.08, alvoFoco = 0.5 + Math.random() * 0.3, nitidoAntes = false, girando = null, fezFoco = false;
    const marcas = []; // anéis: { e, cor, t, fica }
    const L = DL.BioDados.laminas;
    const ui = J.ligaUI({ missao: { etapas: tipos.map(() => ({})), icone: 'lupa', texto: 'Gire o FOCO até ficar nítido' } });
    const nitido = () => Math.abs(foco - alvoFoco) < tolFoco;
    // o desenho: o círculo à esquerda (foco e lente na beirada) e o painel dos PROCURADOS
    function lay() {
      const W = Bio.W, H = Bio.H, emPe = Bio.emPe(), topo = J.topo();
      if (emPe) {
        const r = Math.min(Math.floor(W / 2) - 8, Math.floor((H - topo) * 0.22));
        const cy = topo + 6 + r, ry = cy + r + 8;
        return { emPe, cx: Math.round(W / 2), cy, r, foco: [8, ry, Math.round(W * 0.55) - 12, 28], lente: [Math.round(W * 0.55), ry - 2, W - Math.round(W * 0.55) - 8, 32], px: 8, py: ry + 38, pw: W - 16, ph: H - (ry + 38) - 4 };
      }
      const r = Math.min(Math.floor((H - topo - 8) / 2), Math.floor(W * 0.26));
      const cx = 46 + r, cy = topo + 4 + r, px = cx + r + 10;
      return { emPe, cx, cy, r, foco: [6, cy - r + 14, 32, Math.round(r * 0.95)], lente: [4, cy + Math.round(r * 0.25), 36, 36], px, py: topo + 4, pw: W - px - 6, ph: H - topo - 8 };
    }
    const zBase = () => (lay().r >= 60 ? 2 : 1);
    const zoom = () => (lente === 40 ? zBase() : Math.max(1, zBase() / 2));
    function limita() {
      const l = lay(), z = zoom(), m = l.r / z - 6;
      camX = Bio.clamp(camX, Math.min(lw / 2, m), Math.max(lw / 2, lw - m));
      camY = Bio.clamp(camY, Math.min(lh / 2, m), Math.max(lh / 2, lh - m));
    }
    const paraTela = (x, y) => { const l = lay(), z = zoom(); return [l.cx + (x - camX) * z, l.cy + (y - camY) * z]; };
    const achados = () => alvos.filter((a) => a.achado).length;
    const tiposFeitos = () => tipos.filter((tp) => alvos.every((a) => a.tipo !== tp || a.achado)).length;
    function missao() {
      if (acabou) return;
      if (!nitido()) ui.missao.set('lupa', 'Gire o FOCO até ficar nítido');
      else ui.missao.set('microscopio', 'Ache os PROCURADOS!');
      ui.missao.etapa(tiposFeitos());
    }

    function procura(sx, sy) {
      const l = lay(), z = zoom();
      if (Math.hypot(sx - l.cx, sy - l.cy) > l.r - 2) return;
      if (!nitido()) { Bio.flutua('Ajuste o foco!', sx, sy - 10, Px.c('f')); ui.guia.fala('Está borrado! Gire o FOCO primeiro.', 'fala'); Bio.dica(l.foco[0] + l.foco[2] / 2, l.foco[1] + l.foco[3] / 2); return; }
      const x = camX + (sx - l.cx) / z, y = camY + (sy - l.cy) / z;
      // o mais perto que esteja embaixo do dedo (alvos têm um pouco de folga a mais)
      let melhor = null, dm = 1e9;
      for (const e of els) {
        const d = Math.hypot(e.x - x, e.y - y) - e.r - (e.alvo ? 4 : 1) - 3 / z;
        if (d < 0 && d < dm) { dm = d; melhor = e; }
      }
      if (!melhor) return;
      const e = melhor, info = EL[e.tipo] || {};
      const [ex, ey] = paraTela(e.x, e.y);
      if (e.alvo) {
        if (e.achado) { Bio.flutua('Já achou esse!', ex, ey - 12, C.branco); return; }
        // alguns só dá para ter certeza com a lente de aumento maior
        if (info.lente === 40 && lente !== 40) { Bio.flutua('Pequeno demais!', ex, ey - 12, Px.c('f')); ui.guia.fala('Muito pequeno! Troque para a lente x40.', 'fala'); Bio.dica(l.lente[0] + l.lente[2] / 2, l.lente[1] + l.lente[3] / 2); return; }
        e.achado = true;
        marcas.push({ e, cor: C.verdeC, t: 0, fica: true });
        J.acerto(ex, ey);
        const ultimo = achados() === alvos.length;
        missao();
        // CONFERIR COM O PROFESSOR (os textos vêm de dados-laminas.js)
        espera = { t: 0.45, f: () => Bio.cartao({ titulo: info.titulo || info.nome, texto: info.texto, cor: C.verde, desenho: AR().figuras[info.item] ? (g, x2, y2, tt) => AR().figuras[info.item](g, x2, y2, 30, tt) : null }, () => { if (ultimo) conclui(); }) };
      } else {
        marcas.push({ e, cor: '#c8c8d0', t: 0, fica: false });
        J.erro(ex, ey - 12, null);
        if (lamT && !esgotou && NV.custoErro) tempo = Math.max(0.5, tempo - NV.custoErro); // errar custa TEMPO
        ui.guia.fala(info.normal || 'Essa é normal. Procure o diferente!', 'fala');
      }
    }
    let espera = null;
    function conclui() { acabou = true; fim = 0.01; Bio.banner('LÂMINA CONCLUÍDA!', C.verde, 2); ui.guia.fala('Olho de águia! Lâmina concluída.', 'comemora'); }
    function resultado() {
      const i = L.indexOf(lam), itens = [];
      alvos.forEach((a) => { const it = (EL[a.tipo] || {}).item; if (it && !itens.includes(it)) itens.push(it); });
      return J.fim({
        titulo: 'Lâmina ' + lam.id + ' · ' + lam.nome, grupo: 'laminas', id: lam.id, tempoAlvo: lamT || lam.tempoAlvo || 120, tempoFixo: !!lamT,
        aprendeu: (lam.aprendeu || tipos).slice(0, 3).map((tp) => ({ celula: tp, titulo: (EL[tp] || {}).nome || tp, texto: (EL[tp] || {}).texto || '' })),
        itens, deNovo: () => Bio.ir(M.visao(lam)), voltarRotulo: 'Voltar à bancada',
        voltar: () => Bio.ir(M.bancada(L[i + 1] ? i + 1 : i)),
      });
    }
    function trocaLente() {
      lente = lente === 10 ? 40 : 10;
      // na troca, o foco muda um pouco (como num microscópio de verdade)
      alvoFoco = Bio.clamp(alvoFoco + (Math.random() < 0.5 ? -1 : 1) * (0.12 + Math.random() * 0.08), 0.25, 0.9);
      nitidoAntes = nitido();
      limita(); missao();
      Bio.som('cartao'); Bio.flash('#ffffff', 0.08);
      ui.guia.fala(lente === 40 ? 'Lente x40: mais perto! Ajuste o foco.' : 'Lente x10: vê mais coisas.', 'fala', 2.4);
    }

    const voltar = new Bio.Botao({ rotulo: 'Bancada', icone: 'voltar', cor: C.cinzaC,
      r: () => { const l = lay(); return [l.px, Bio.H - 26, 70, 20]; },
      acao: () => { J.desligaUI(); Bio.ir(M.bancada(L.indexOf(lam))); } });
    const botaoLente = new Bio.Botao({ rotulo: '', r: () => lay().lente, acao: trocaLente });
    botaoLente.draw = function (g, tt) { desenhaLente(g, this, tt); };

    const tela = {
      titulo: 'Lâmina ' + lam.id + ' · ' + lam.nome, pontos: true, botoes: [voltar, botaoLente],
      entrar() {
        J.comecar({ grupo: 'laminas', id: lam.id }); t = 0; limita(); missao();
        const l = lay();
        Bio.dicaArrasta(l.foco[0] + l.foco[2] / 2, l.foco[1] + l.foco[3] * 0.75, l.foco[0] + l.foco[2] / 2 + (l.emPe ? 30 : 0), l.foco[1] + l.foco[3] * (l.emPe ? 0.75 : 0.25), 'micro-foco');
        ui.guia.fala('Tudo borrado? Gire o FOCO!', 'fala', 3);
      },
      ajuda() {
        const l = lay();
        if (!nitido()) { Bio.dicaArrasta(l.foco[0] + l.foco[2] / 2, l.foco[1] + l.foco[3] * 0.75, l.foco[0] + l.foco[2] / 2 + (l.emPe ? 30 : 0), l.foco[1] + l.foco[3] * (l.emPe ? 0.75 : 0.25)); ui.guia.fala('Arraste a rodinha do FOCO devagar.', 'fala'); return; }
        // aponta a direção de um procurado que falta (sem entregar o lugar exato)
        const a = alvos.find((x) => !x.achado); if (!a) return;
        const info = EL[a.tipo] || {}, [ax, ay] = paraTela(a.x, a.y), dx = ax - l.cx, dy = ay - l.cy, d = Math.hypot(dx, dy);
        if (d < l.r - 8) Bio.dica(ax, ay);
        else Bio.dicaArrasta(l.cx + (dx / d) * 20, l.cy + (dy / d) * 20, l.cx - (dx / d) * 20, l.cy - (dy / d) * 20);
        ui.guia.fala('Procure: ' + (info.dica || info.nome) + '.', 'fala');
      },
      redimensiona() { limita(); },
      update(dt) {
        t += dt;
        if (espera) { espera.t -= dt; if (espera.t <= 0) { const f = espera.f; espera = null; f(); } }
        for (let i = marcas.length - 1; i >= 0; i--) { const m = marcas[i]; m.t += dt; if (!m.fica && m.t > 1.2) marcas.splice(i, 1); }
        // a inércia: a lâmina continua deslizando e para devagar
        if (!toque && (Math.abs(vx) > 1 || Math.abs(vy) > 1)) { camX += vx * dt; camY += vy * dt; const k = Math.exp(-dt * 5); vx *= k; vy *= k; limita(); }
        // ficou nítido agora: "snap" + faísca
        const n = nitido();
        if (n && !nitidoAntes) { const l = lay(); Bio.estoura(l.foco[0] + l.foco[2] / 2, l.foco[1] + l.foco[3] / 2, [Px.c('d'), Px.c('f'), Px.c(8)], 14, { forma: 'faisca' }); Bio.som('estrela'); Bio.flutua('NÍTIDO!', l.cx, l.cy + l.r - 22, Px.c('c'), 2); if (!fezFoco) { fezFoco = true; ui.guia.fala('Isso! Agora ache os PROCURADOS.', 'comemora'); } }
        if (n !== nitidoAntes) missao();
        nitidoAntes = n;
        // o tempo (só na lâmina com tempo; para enquanto o cartão está aberto). Sem game over: só perde a estrela.
        if (lamT && !acabou && !Bio.cartaoAberto() && !espera && !esgotou) {
          tempo -= dt;
          if (tempo <= 0) { tempo = 0; esgotou = true; Bio.banner('TEMPO ESGOTADO! Continue!', C.laranja || C.vermelho, 1.8); ui.guia.fala('O tempo acabou, mas dá para terminar!', 'preocupada'); }
        }
        if (fim > 0) { fim += dt; if (fim > 2.3) { fim = -1; Bio.ir(resultado()); } }
      },
      toque(tipo, x, y) {
        if (acabou) return;
        const l = lay(), z = zoom();
        if (tipo === 'down') {
          if (Bio.dentro(x, y, [l.foco[0] - 4, l.foco[1] - 4, l.foco[2] + 8, l.foco[3] + 8])) { girando = { x, y, f0: foco }; Bio.som('pega'); return; }
          if (Math.hypot(x - l.cx, y - l.cy) > l.r + 6 && !mini(x, y)) return;
          vx = vy = 0;
          toque = { x, y, x0: x, y0: y, cx: camX, cy: camY, anda: 0, tt: performance.now() };
          if (mini(x, y)) { toque.mini = true; vaiMini(x, y); }
        } else if (tipo === 'move' && girando) {
          // a rodinha do foco: arrastar para cima (ou para a direita, em pé) aumenta
          const d = l.emPe ? (x - girando.x) : (girando.y - y);
          const antes = foco; foco = Bio.clamp(girando.f0 + d / (l.emPe ? 140 : 110), 0, 1);
          if (Math.floor(antes * 30) !== Math.floor(foco * 30)) Bio.som('clique');
        } else if (tipo === 'move' && toque) {
          if (toque.mini) { vaiMini(x, y); return; }
          const agora = performance.now(), dtm = Math.max(8, agora - toque.tt) / 1000;
          vx = (-(x - toque.x) / z) / dtm * 0.6 + vx * 0.4; vy = (-(y - toque.y) / z) / dtm * 0.6 + vy * 0.4;
          toque.x = x; toque.y = y; toque.tt = agora;
          toque.anda = Math.max(toque.anda, Math.hypot(x - toque.x0, y - toque.y0));
          camX = toque.cx - (x - toque.x0) / z; camY = toque.cy - (y - toque.y0) / z; limita();
        } else if (tipo === 'up' || tipo === 'cancel') {
          if (girando) { girando = null; return; }
          if (!toque) return;
          const tq = toque; toque = null;
          if (performance.now() - tq.tt > 90) { vx = vy = 0; }
          if (tipo === 'up' && !tq.mini && tq.anda < 5) { vx = vy = 0; procura(x, y); }
        }
      },
      draw(g) { desenha(g); },
    };
    // o minimapa: a lâmina inteira, o pedaço que se vê (amarelo) e os achados (verde)
    function rMini() {
      const l = lay(), k = Math.min((l.pw * 0.42) / lw, l.emPe ? 0.1 : 0.16), w = Math.round(lw * k), h = Math.round(lh * k);
      return [l.px + l.pw - w - 2, Bio.H - h - 5, w, h, k];
    }
    const mini = (x, y) => { const [mx, my, mw, mh] = rMini(); return x >= mx - 3 && x <= mx + mw + 3 && y >= my - 3 && y <= my + mh + 3; };
    function vaiMini(x, y) { const [mx, my, , , k] = rMini(); camX = (x - mx) / k; camY = (y - my) / k; vx = vy = 0; limita(); }

    // a vista pelo microscópio vai para um canvas próprio (para poder ficar BORRADA em blocos)
    let vista = null, pequeno = null;
    function desenha(g) {
      const W = Bio.W, H = Bio.H, l = lay(), z = zoom(), { cx, cy, r } = l;
      R(g, 0, 0, W, H, '#1c1a26');
      for (let y = Bio.ALT_BARRA; y < H; y += 4) R(g, 0, y, W, 1, 'rgba(255,255,255,0.025)');
      const S = 2 * r + 2;
      if (!vista || vista.width !== S) { vista = Bio.mk(S, S); }
      const vg = vista.getContext('2d');
      vg.setTransform(1, 0, 0, 1, 0, 0); vg.imageSmoothingEnabled = false; vg.clearRect(0, 0, S, S);
      vg.translate(-(cx - r - 1), -(cy - r - 1));
      const fx = camX - r / z, fy = camY - r / z;
      vg.drawImage(fundoLamina(lam), Math.floor(fx), Math.floor(fy), Math.ceil(2 * r / z) + 2, Math.ceil(2 * r / z) + 2, Math.round(cx - r - (fx - Math.floor(fx)) * z), Math.round(cy - r - (fy - Math.floor(fy)) * z), (Math.ceil(2 * r / z) + 2) * z, (Math.ceil(2 * r / z) + 2) * z);
      for (const e of els) {
        if (Math.abs(e.x - camX) > r / z + 12 || Math.abs(e.y - camY) > r / z + 12) continue;
        const jx = Math.round(Math.sin(t * 1.7 + e.v * 2.1) * 0.7), jy = Math.round(Math.cos(t * 1.3 + e.v * 1.3) * 0.7);
        const [sx, sy] = paraTela(e.x, e.y);
        vg.save(); vg.translate(Math.round(sx) + jx, Math.round(sy) + jy); if (z !== 1) vg.scale(z, z); AR().celula(vg, e.tipo, 0, 0, t, e.v); vg.restore();
      }
      // fora de foco: a imagem vira blocos (quanto mais longe do foco, maiores)
      const d = Math.abs(foco - alvoFoco);
      if (d >= 0.07) {
        const b = 2 + Math.round(Math.min(1, d / 0.5) * 6), ps = Math.max(2, Math.ceil(S / b));
        if (!pequeno || pequeno.width !== ps) pequeno = Bio.mk(ps, ps);
        const pg = pequeno.getContext('2d');
        pg.imageSmoothingEnabled = true; pg.clearRect(0, 0, ps, ps); pg.drawImage(vista, 0, 0, ps, ps);
        g.imageSmoothingEnabled = false; g.drawImage(pequeno, 0, 0, ps, ps, cx - r - 1, cy - r - 1, ps * b, ps * b);
      } else g.drawImage(vista, cx - r - 1, cy - r - 1);
      // os anéis dos toques
      g.save(); g.beginPath(); g.rect(cx - r, cy - r, 2 * r + 1, 2 * r + 1); g.clip();
      for (const m of marcas) {
        const [sx, sy] = paraTela(m.e.x, m.e.y), k = Bio.saidaVolta(m.t / 0.25), rr = Math.round((m.e.r + 4) * z * k);
        if (!m.fica) g.globalAlpha = Math.max(0, 1 - Math.max(0, m.t - 0.8) / 0.4);
        Bio.anel(g, Math.round(sx), Math.round(sy), rr, m.cor, 2);
        g.globalAlpha = 1;
      }
      g.restore();
      // a máscara redonda, o aro do tubo e o brilho do vidro
      g.drawImage(AR().mascara(r), cx - r - 1, cy - r - 1);
      Bio.anel(g, cx, cy, r + 1, '#0b0a10', 2); Bio.anel(g, cx, cy, r + 3, '#5d6474', 2); Bio.anel(g, cx, cy, r + 5, '#8b93a3', 1); Bio.anel(g, cx, cy, r + 6, '#3a3d4a', 1);
      R(g, cx - Math.round(r * 0.55), cy - Math.round(r * 0.72), 6, 1, 'rgba(255,255,255,0.35)'); R(g, cx - Math.round(r * 0.62), cy - Math.round(r * 0.66), 1, 5, 'rgba(255,255,255,0.25)');
      // a lente atual escrita no aro
      Bio.escreve(g, 'x' + lente, cx + Math.round(r * 0.7), cy + Math.round(r * 0.78), Px.c('f'), { contorno: Px.K });
      desenhaFoco(g, l);
      painel(g, l);
      ui.missao.draw(g);
    }
    // a rodinha do FOCO (com estrias que andam) e a régua mostrando onde fica nítido
    function desenhaFoco(g, l) {
      const [x, y, w, h] = l.foco, n = nitido(), em = l.emPe;
      if (!n) Px.brilho(g, x, y, w, h, t, Px.c('d'));
      R(g, x - 1, y - 1, w + 2, h + 2, Px.K); R(g, x, y, w, h, '#3b4250');
      const passo = 4, desloca = Math.round(foco * 60) % passo;
      if (em) for (let i = -desloca; i < w; i += passo) { R(g, x + i, y + 2, 2, h - 4, '#8b93a3'); R(g, x + i, y + 2, 1, h - 4, '#c3ccd6'); }
      else for (let i = -desloca; i < h; i += passo) { R(g, x + 2, y + i, w - 4, 2, '#8b93a3'); R(g, x + 2, y + i, w - 4, 1, '#c3ccd6'); }
      R(g, x, y, w, h < 0 ? 0 : 0, Px.K);
      // o marcador de nitidez (verde quando acertou)
      const k = n ? Px.c('c') : Math.abs(foco - alvoFoco) < 0.2 ? Px.c('d') : Px.c('r');
      if (em) R(g, x + Math.round(foco * (w - 3)), y - 4, 3, 3, k); else R(g, x + w + 2, y + h - 3 - Math.round(foco * (h - 3)), 3, 3, k);
      Bio.escreve(g, 'FOCO', x + w / 2, em ? y + h / 2 - 3 : y - 10, n ? Px.c('c') : Px.c(8), { alinha: 'c', contorno: Px.K });
    }
    // o botão grande da LENTE (x10 / x40)
    function desenhaLente(g, b, tt) {
      const [x, y, w, h] = b.rect(), d = b.apertado ? 1 : 0, l = lay(), em = l.emPe;
      Bio.caixa(g, x, y + d, w, h - d, lente === 40 ? Px.c('i') : C.creme, { sombra: !b.apertado });
      const cx = em ? x + 16 : x + w / 2, cy = em ? y + h / 2 + d : y + 13 + d;
      Bio.disco(g, cx, cy, 8, Px.K); Bio.disco(g, cx, cy, 7, lente === 40 ? Px.c('t') : '#8b93a3'); Bio.disco(g, cx - 1, cy - 1, 4, '#aee3f7'); R(g, cx - 3, cy - 4, 2, 1, Px.c(8));
      Bio.escreve(g, 'x' + lente, em ? x + 30 : x + w / 2, em ? y + h / 2 - 3 + d : y + h - 11 + d, C.tinta, { alinha: em ? 'e' : 'c' });
      if (em) Bio.escreve(g, 'LENTE', x + 30, y + 4 + d, C.cinzaE);
    }
    // o quadro de PROCURADOS: um cartaz por tipo (desenho + dica visual em 1 linha); achado = carimbo verde
    function painel(g, l) {
      const { px, py, pw } = l, n = achados(), N = alvos.length;
      let y = py;
      Bio.escreve(g, 'PROCURADOS', px, y, Px.c('e'), { contorno: Px.K });
      Bio.escreve(g, n + '/' + N, px + pw - 2, y, n === N ? Px.c('c') : Px.c(8), { alinha: 'd' });
      y += 11;
      if (lamT) {
        const k = tempo / lamT, cor = esgotou ? '#5b5366' : k > 0.35 ? C.verdeC : k > 0.15 ? C.amarelo : (Math.floor(t * 4) % 2 ? C.vermelho : C.vermelhoC);
        R(g, px, y, pw, 5, '#0b0a10'); R(g, px + 1, y + 1, Math.max(0, Math.round((pw - 2) * k)), 3, cor);
        y += 8;
      }
      const cols = 2, cw = Math.floor((pw - 4) / cols), [, my] = rMini(), espaco = my - 14 - y;
      const ch = Math.min(44, Math.floor(espaco / Math.ceil(tipos.length / cols)) - 4);
      tipos.forEach((tp, i) => {
        const x = px + (i % cols) * (cw + 4), yy = y + Math.floor(i / cols) * (ch + 4), info = EL[tp] || {};
        const total = alvos.filter((a) => a.tipo === tp).length, ok = alvos.filter((a) => a.tipo === tp && a.achado).length, feito = ok === total;
        R(g, x - 1, yy - 1, cw + 2, ch + 2, Px.K); R(g, x, yy, cw, ch, feito ? '#d7efd9' : '#f4ead2');
        R(g, x, yy, cw, 3, feito ? Px.c('x') : Px.c('w'));
        // o retrato (a célula numa moldurinha) e a dica visual ao lado
        const fw = 22, fy = yy + 5, fh = Math.min(fw, ch - 7);
        R(g, x + 3, fy, fw, fh, '#f7dde3');
        g.save(); g.beginPath(); g.rect(x + 3, fy, fw, fh); g.clip(); AR().celula(g, tp, x + 3 + fw / 2, fy + fh / 2, t, 1); g.restore();
        Bio.quebra(info.dica || info.nome, cw - fw - 8, 1).slice(0, 3).forEach((s2, k2) => Bio.escreve(g, s2, x + fw + 6, fy + 1 + k2 * 10, feito ? Px.c('x') : C.tinta));
        if (feito) { R(g, x + 6, fy + fh - 9, 16, 10, Px.c('x')); Bio.escreve(g, 'OK', x + 14, fy + fh - 8, Px.c(8), { alinha: 'c' }); }
        else if (info.lente === 40) { R(g, x + 3, fy + fh - 8, 17, 9, Px.c('t')); Bio.escreve(g, 'x40', x + 11, fy + fh - 7, Px.c(8), { alinha: 'c' }); }
        if (total > 1) Bio.escreve(g, ok + '/' + total, x + cw - 3, yy + ch - 9, feito ? Px.c('x') : C.cinzaE, { alinha: 'd' });
      });
      // o minimapa (com moldura e "MAPA")
      const [mx, my2, mw, mh, k] = rMini();
      R(g, mx - 2, my2 - 2, mw + 4, mh + 4, '#8b93a3'); R(g, mx - 1, my2 - 1, mw + 2, mh + 2, '#0b0a10'); R(g, mx, my2, mw, mh, lam.cor);
      Bio.escreve(g, 'MAPA', mx, my2 - 11, C.cinzaC);
      for (const a of alvos) if (a.achado) R(g, Math.round(mx + a.x * k) - 1, Math.round(my2 + a.y * k) - 1, 3, 3, C.verdeE);
      const z = zoom(), vr = lay().r / z;
      const vx2 = Math.round(mx + (camX - vr) * k), vy2 = Math.round(my2 + (camY - vr) * k), vw = Math.max(3, Math.round(2 * vr * k)), vh = vw;
      R(g, vx2, vy2, vw, 1, C.amarelo); R(g, vx2, vy2 + vh - 1, vw, 1, C.amarelo); R(g, vx2, vy2, 1, vh, C.amarelo); R(g, vx2 + vw - 1, vy2, 1, vh, C.amarelo);
    }
    // (para testes: os elementos, centralizar a vista num deles e acertar o foco)
    tela._teste = { alvos, els, paraTela, centra: (e) => { camX = e.x; camY = e.y; vx = vy = 0; limita(); }, foca: () => { foco = alvoFoco; }, lente: (n) => { if (n !== lente) trocaLente(); foco = alvoFoco; } };
    return tela;
  };

  /* ================================================================ registro no jogo */
  DL.Minigames = DL.Minigames || {};
  DL.Minigames[ID] = { titulo: 'CAÇA NO MICROSCÓPIO', curso: 'biomedicina', abrir: (jogo) => Bio.abrir(jogo, M.bancada()), aberto: () => Bio.aberto() };
  M.abrir = (jogo) => Bio.abrir(jogo, M.bancada());
})();
