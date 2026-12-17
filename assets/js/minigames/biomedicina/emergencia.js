/* Trivento Experience — BIOMEDICINA · minigame de FORA: "EMERGÊNCIA!" (a lógica).
   Aberto pela tenda de Biomedicina na calçada da rua da faculdade (entradas.js).
   Os textos e os cenários ficam em dados-emergencias.js; a arte das cenas em emergencia-arte.js.

   Telas: menu "Escolha a emergência" → abertura (filme curto, com "Pular") → fases do cenário → resultado.
   As mecânicas das fases (o "tipo" nos dados): cartoes, exame, frasco, capilares, linhaTempo. */
(function () {
  'use strict';
  const DL = window.DL, Bio = DL.Bio, C = Bio.COR, R = Bio.R;
  const ID = 'bio_emergencia';
  const E = (Bio.Emergencia = Bio.Emergencia || { fases: {}, aberturas: {} });

  /* ================================================================ o MENU */
  E.menu = function () {
    const D = DL.BioDados, lista = D.emergencias;
    let aparece = 0;
    // a posição de cada cartão de cenário (deitado: lado a lado; em pé: um embaixo do outro)
    function rect(i) {
      const W = Bio.W, H = Bio.H, n = lista.length, emPe = Bio.emPe();
      if (emPe) { const w = Math.min(W - 24, 220), h = Math.min(62, Math.floor((H - 130) / n) - 8); return [Math.round((W - w) / 2), 74 + i * (h + 8), w, h]; }
      const w = Math.min(104, Math.floor((W - 24 - (n - 1) * 8) / n)), h = Math.min(112, H - 104);
      const x0 = Math.round((W - (n * w + (n - 1) * 8)) / 2);
      return [x0 + i * (w + 8), 66, w, h];
    }
    const botoes = lista.map((cen, i) => {
      const b = new Bio.Botao({ rotulo: '', r: () => rect(i), acao: () => escolher(cen, i) });
      b.draw = function (g, t) { desenhaCenario(g, cen, i, this, t); };
      return b;
    });
    function escolher(cen, i) {
      if (!cen.ativo) { const r = rect(i); Bio.flutua('Em breve!', r[0] + r[2] / 2, r[1] + 10, C.amarelo); Bio.som('errado'); return; }
      Bio.ir(E.comecar(cen));
    }
    // o CARTAZ de cada cenário: a ilustração, o nome, a frase, as estrelas e a medalha
    function desenhaCenario(g, cen, i, b, t) {
      const [x, y, w, h] = b.rect(), d = b.apertado ? 1 : 0, emPe = Bio.emPe(), Px = Bio.Px;
      const k = Bio.saidaVolta(Bio.clamp(aparece * 3 - i * 0.3, 0, 1));
      if (k < 0.05) return;
      const yy = y + d + Math.round((1 - k) * 20), hh = h - d;
      Bio.caixa(g, x, yy, w, hh, cen.ativo ? C.cremeC : '#b7aebf', { sombra: !b.apertado });
      const est = Bio.salvo.estrelasNivel('emerg', cen.id, Bio.Jogo.dificuldade);
      // a ilustração (em cima; em pé: à esquerda)
      const [ix, iy, iw, ih] = emPe ? [x + 3, yy + 3, 58, hh - 6] : [x + 3, yy + 3, w - 6, Math.round(hh * 0.5)];
      R(g, ix - 1, iy - 1, iw + 2, ih + 2, Px ? Px.K : C.contorno);
      g.save(); g.beginPath(); g.rect(ix, iy, iw, ih); g.clip();
      E.cartaz(g, cen, ix, iy, iw, ih, t + i);
      g.restore();
      if (b.apertado || (cen.ativo && Math.floor(t * 2 + i) % 7 === 0)) { g.globalAlpha = 0.15; R(g, ix, iy, iw, ih, '#ffffff'); g.globalAlpha = 1; }
      // o texto
      const tx = emPe ? ix + iw + 7 : x + w / 2, ty = emPe ? yy + 6 : iy + ih + 4, tw = emPe ? x + w - tx - 4 : w - 8;
      Bio.escreve(g, cen.nome, tx, ty, C.tinta, { esc: Bio.larg(cen.nome, 2) <= tw ? 2 : 1, alinha: emPe ? 'e' : 'c' });
      const cabem = Math.min(2, Math.floor((yy + hh - 18 - (ty + 16)) / 9));
      if (cen.cartaz && cabem > 0) Bio.quebra(cen.cartaz, tw, 1).slice(0, cabem).forEach((l, n) => Bio.escreve(g, l, emPe ? tx : x + w / 2, ty + 16 + n * 9, C.cinzaE, { alinha: emPe ? 'e' : 'c' }));
      // as estrelas (3) e a medalha do melhor resultado
      if (cen.ativo) {
        const sx0 = emPe ? tx : Math.round(x + w / 2 - 19 - (est ? 8 : 0)), sy = yy + hh - 16;
        for (let s2 = 0; s2 < 3; s2++) { Bio.Arte.icone(g, 'estrela', sx0 + s2 * 13, sy); if (s2 >= est) apaga(g, sx0 + s2 * 13, sy); }
        if (est > 0 && Px) Px.draw(g, ['medalha_bronze', 'medalha_prata', 'medalha_ouro'][Math.min(3, est) - 1], sx0 + 3 * 13 + 9, sy + 6, { sombra: false });
      } else {
        const fy = yy + hh - 17;
        R(g, x + 2, fy, w - 4, 13, 'rgba(27,20,34,0.75)');
        Bio.escreve(g, 'Em breve', x + w / 2 + 6, fy + 3, C.amarelo, { alinha: 'c' });
        Bio.Arte.icone(g, 'cadeado', Math.round(x + w / 2 - Bio.larg('Em breve', 1) / 2 - 10), fy);
      }
    }
    // estrela não ganha: escurece por cima
    function apaga(g, x, y) { g.globalAlpha = 0.65; R(g, x + 1, y + 1, 10, 10, '#3b3344'); g.globalAlpha = 1; }

    return {
      titulo: 'EMERGÊNCIA! · Biomedicina',
      entrar() { aparece = 0; Bio.Jogo.desligaUI(); },
      update(dt) { aparece += dt; },
      draw(g, t) {
        E.fundoMenu(g, t);
        const W = Bio.W;
        Bio.escreve(g, 'EMERGÊNCIA!', W / 2, 28, C.branco, { esc: W >= 250 ? 3 : 2, alinha: 'c', contorno: C.contorno });
        Bio.escreve(g, 'Escolha a emergência', W / 2, Bio.emPe() ? 58 : 56, C.amarelo, { alinha: 'c', sombra: C.contorno });
      },
      botoes: botoes.concat([
        // o nível (Fácil › Normal › Difícil › Plantão): as estrelas dos cartões são as deste nível
        Bio.Jogo.seletorNivel(() => (Bio.emPe() ? [Math.round(Bio.W / 2 - 66), Bio.H - 52, 132, 20] : [Math.round(Bio.W / 2 - 150), Bio.H - 28, 104, 20])),
        new Bio.Botao({ rotulo: 'Álbum', icone: 'livro', cor: C.amarelo, r: () => [Math.round(Bio.W / 2 - 40), Bio.H - 28, 80, 20],
          acao: () => Bio.ir(Bio.telaAlbum({ titulo: 'Álbum de Biomedicina', voltar: () => Bio.ir(E.menu()) })) }),
      ]),
    };
  };

  // a ilustração de um cartaz (o cenário em miniatura). Cenário novo sem desenho próprio: o ícone grande.
  E.cartaz = function (g, cen, x, y, w, h, t) {
    const Px = Bio.Px, cx = x + w / 2;
    if (cen.id === 'cobra' && Px) {
      // o rio ao entardecer e a jararaca no capim
      Px.transicao(g, x, y, w, Math.round(h * 0.45), '#5b3a7a', '#e8746a');
      Bio.disco(g, x + w - 14, y + Math.round(h * 0.42), 5, '#ffe9a8');
      R(g, x, y + Math.round(h * 0.45), w, Math.round(h * 0.2), '#4b3a6b');
      R(g, x, y + Math.round(h * 0.65), w, h, '#3f6b33');
      for (let i = 0; i < w; i += 3) R(g, x + i, y + Math.round(h * 0.65) - 2 - (i * 7) % 4, 1, 3, '#2f5a2a');
      Px.draw(g, 'cobra_jararaca', cx, y + Math.round(h * 0.68) + Math.round(Math.sin(t * 2) * 1), { esc: 2, t });
    } else if (cen.id === 'abelha' && Px) {
      // o campo florido e a abelha voando
      R(g, x, y, w, h, '#aee3f7'); R(g, x, y + Math.round(h * 0.62), w, h, '#5fae4a');
      for (let i = 0; i < 7; i++) { const fx = x + 5 + ((i * 37) % (w - 10)), fy = y + Math.round(h * 0.68) + ((i * 13) % Math.max(1, h * 0.25)); R(g, fx - 1, fy, 3, 3, ['#f6c443', '#e86a8a', '#ffffff'][i % 3]); R(g, fx, fy + 1, 1, 1, '#a86c3a'); }
      if (Bio.EArte) Bio.EArte.abelhaVoa(g, cx + Math.round(Math.sin(t * 2) * 10), y + Math.round(h * 0.38) + Math.round(Math.sin(t * 5) * 2), t, 1);
    } else if (cen.id === 'roxo' && Px) {
      // a quina da mesa e o braço com o roxo
      R(g, x, y, w, h, '#f3e3c8'); for (let i = 0; i < w; i += 8) R(g, x + i, y, 1, h, '#e0c79f');
      R(g, x, y + h - 12, w, 12, '#a86c3a'); R(g, x, y + h - 12, w, 2, '#c99a62');
      const ax = cx - 18, ay = y + Math.round(h * 0.4);
      R(g, ax - 1, ay - 1, 38, 12, Px.K); R(g, ax, ay, 36, 10, '#efbf94'); R(g, ax, ay, 36, 2, '#f8d4b0');
      R(g, ax + 14, ay + 2, 9, 6, '#7b4bc4'); R(g, ax + 16, ay + 3, 4, 3, '#a37be0'); R(g, ax + 22, ay + 5, 2, 2, '#5fae4a');
      if (Math.floor(t * 2) % 2) Bio.escreve(g, 'PAFT!', cx, y + 3, Px.c('w'), { alinha: 'c', contorno: Px.K });
    } else {
      R(g, x, y, w, h, cen.cor || '#3fae5a');
      Bio.Arte.icone(g, cen.icone, Math.round(cx - 18), Math.round(y + h / 2 - 18), 3);
    }
  };

  // fundo do menu: a noite azul com as luzes da ambulância girando no alto
  E.fundoMenu = function (g, t) {
    const W = Bio.W, H = Bio.H;
    const faixas = ['#13243f', '#162b4a', '#193255', '#1c3961', '#20416d'];
    for (let i = 0; i < faixas.length; i++) R(g, 0, Math.floor(i * H / faixas.length), W, Math.ceil(H / faixas.length) + 1, faixas[i]);
    // a cruz verde de farmácia ao fundo, grandona e apagada
    g.globalAlpha = 0.08;
    const cx = W / 2, cy = H / 2 + 10, s = Math.min(W, H) * 0.42;
    R(g, cx - s / 6, cy - s / 2, s / 3, s, '#9ee6a6'); R(g, cx - s / 2, cy - s / 6, s, s / 3, '#9ee6a6');
    g.globalAlpha = 1;
    // as luzes da sirene (vermelho / azul piscando) numa barra no alto
    const on = Math.floor(t * 4) % 2;
    for (let i = 0; i < 2; i++) {
      const x = i ? W - 14 : 6, cor = (i ^ on) ? C.vermelho : C.azul;
      g.globalAlpha = 0.18; Bio.disco(g, x + 4, Bio.ALT_BARRA + 10, 14, cor); g.globalAlpha = 1;
      R(g, x, Bio.ALT_BARRA + 6, 8, 8, C.contorno); R(g, x + 1, Bio.ALT_BARRA + 7, 6, 6, cor); R(g, x + 2, Bio.ALT_BARRA + 8, 2, 2, '#fff');
    }
    // chão: piso de hospital
    for (let x = 0; x < W; x += 16) R(g, x, H - 34, 15, 1, 'rgba(255,255,255,0.05)');
  };

  /* ================================================================ começar um cenário */
  // monta a sequência: abertura → fases → resultado
  E.comecar = function (cen) {
    Bio.Jogo.desligaUI();
    Bio.Jogo.comecar({ grupo: 'emerg', id: cen.id, tempoAlvo: cen.tempoAlvo });
    // a variação desta partida (o mesmo paciente na cutscene e na sala)
    const V = DL.BioDados.VARIACOES, sorteia = (l) => l[Math.floor(Math.random() * l.length)];
    Bio.Jogo.variacao = V ? { skin: sorteia(V.pele), hair: sorteia(V.cabelo) } : null;
    if (Bio.Cenas && Bio.Cenas.LOOK && Bio.Cenas.LOOK.pescador && Bio.Jogo.variacao) Object.assign(Bio.Cenas.LOOK.pescador, Bio.Jogo.variacao);
    if (Bio.Px) Bio.Jogo.ui.lookAbertura = Object.assign({}, Bio.Px.LOOKS.paciente, (cen.sala && cen.sala.paciente) || {}, Bio.Jogo.variacao || {});
    // rodada 2: abertura → (ambulância) → a SALA jogável → resultado
    if (cen.sala && Bio.Sala) {
      const sala = () => Bio.Sala.tela(cen, () => Bio.ir(E.resultado(cen)));
      const depoisAbertura = () => Bio.ir(cen.ambulancia && E.ambulancia ? E.ambulancia(cen, () => Bio.ir(sala())) : sala());
      const ab = E.aberturas[cen.abertura && cen.abertura.tipo] || E.aberturas.simples;
      return ab ? ab(cen, depoisAbertura) : sala();
    }
    const seq = { cen, i: -1 };
    const proxima = () => {
      seq.i++;
      if (seq.i >= cen.fases.length) return E.resultado(cen);
      const f = cen.fases[seq.i], mec = E.fases[f.tipo];
      if (!mec) { console.warn('[Biomedicina] fase sem mecânica:', f.tipo); return proxima(); }
      return mec(cen, f, () => Bio.ir(proxima()), seq.i);
    };
    const ab = E.aberturas[cen.abertura && cen.abertura.tipo] || E.aberturas.simples;
    return ab ? ab(cen, () => Bio.ir(proxima())) : proxima();
  };

  // o fim (rodada 2): resultado com 3 linhas/estrelas, medalha, rank → "O que você aprendeu" → figurinha
  E.resultado = function (cen) {
    return Bio.Jogo.fim({
      titulo: cen.titulo, grupo: 'emerg', id: cen.id, tempoAlvo: cen.tempoAlvo, aprendeu: cen.aprendeu,
      itens: cen.itens || (cen.item ? [cen.item] : []),
      deNovo: () => Bio.ir(E.comecar(cen)),
      voltar: () => Bio.ir(E.menu()),
      voltarRotulo: 'Outro cenário',
    });
  };

  /* ================================================================ peças comuns das telas */
  const EA = () => Bio.EArte;
  // a faixa da instrução, logo abaixo da barra de cima (pisca de leve para chamar a atenção no começo)
  function instrucao(g, texto, t, cor) {
    if (Bio.Jogo.ui.ativo) return Bio.Jogo.instrucao(g, texto);
    const W = Bio.W, linhas = Bio.quebra(texto, W - 24, 1), h = linhas.length * 10 + 7, y = Bio.ALT_BARRA + 5;
    const w = Math.min(W - 10, Math.max(...linhas.map((l) => Bio.larg(l, 1))) + 16), x = Math.round((W - w) / 2);
    Bio.caixa(g, x, y, w, h, cor || C.creme);
    linhas.forEach((l, i) => Bio.escreve(g, l, W / 2, y + 5 + i * 10, C.tinta, { alinha: 'c' }));
    return y + h;
  }
  E.instrucao = instrucao;
  // o "selinho" de tempo (estilo dos vídeos: SLOW, 1 MIN)
  function selinho(g, texto, x, y, t, cor) {
    const w = Bio.larg(texto, 1) + 10, pisca = Math.floor(t * 3) % 2;
    Bio.caixa(g, x, y, w, 15, pisca ? C.branco : C.cremeC, { borda: cor || C.vermelho, sombra: false });
    Bio.escreve(g, texto, x + w / 2, y + 4, cor || C.vermelho, { alinha: 'c' });
  }
  E.selinho = selinho;
  // como o paciente está em cada cenário (o machucado que aparece na maca)
  E.estadoPaciente = function (cen, extra) {
    const base = cen.id === 'cobra' ? { pe: 1, marcas: true } : cen.id === 'abelha' ? { braco: 1 } : cen.id === 'roxo' ? { roxo: 1 } : {};
    return Object.assign(base, extra || {});
  };

  /* ================================================================ ABERTURAS (filmes curtos, com "Pular") */
  // o molde de toda abertura: o tempo corre, as falas trocam, "Pular" ou o fim passam para a primeira fase
  function filme(cen, fim, dur, cena, extra) {
    let t = 0, foi = false;
    const falas = (cen.abertura && cen.abertura.falas) || [];
    const vai = () => { if (foi) return; foi = true; fim(); };
    const tela = {
      titulo: cen.titulo,
      entrar() { t = 0; foi = false; },
      update(dt) { t += dt; if (extra && extra.update) extra.update(t, dt); if (t >= dur) vai(); },
      draw(g) {
        cena(g, t);
        const f = falas.find((x) => t < x.ate) || falas[falas.length - 1];
        if (f) {
          const k = Bio.clamp((t - (falas[falas.indexOf(f) - 1] || { ate: 0 }).ate) / 0.2, 0, 1);
          const esc = Bio.W >= 180 ? 2 : 1, y = Bio.ALT_BARRA + 10 + Math.round((1 - k) * -6);
          g.globalAlpha = k;
          const cor = /^A[Ii]!|PAFT/.test(f.texto) ? C.vermelhoC : /Cuidado/.test(f.texto) ? C.amarelo : C.branco;
          Bio.linhasCentro(g, f.texto, Bio.W / 2, y, Bio.W - 16, cor, esc);
          g.globalAlpha = 1;
        }
        if (extra && extra.depois) extra.depois(g, t);
      },
      botoes: [new Bio.Botao({ rotulo: 'Pular', icone: 'play', cor: C.creme, principal: true, r: () => [Bio.W - 62, Bio.H - 24, 56, 19], acao: vai })],
    };
    return tela;
  }
  E.filme = filme;
  Bio.linhasCentro = function (g, s, x, y, maxW, cor, esc) {
    const ls = Bio.quebra(s, maxW, esc);
    ls.forEach((l, i) => Bio.escreve(g, l, x, y + i * 11 * esc, cor, { alinha: 'c', esc, contorno: C.contorno }));
  };
  // a faixa da sirene piscando (vermelho / azul) embaixo, com a fala por cima
  function sirene(g, t, k) {
    const W = Bio.W, H = Bio.H, h = 26, y = H - h - 30, on = Math.floor(t * 5) % 2;
    g.globalAlpha = Math.min(1, k);
    R(g, 0, y - 2, W, h + 4, C.contorno);
    for (let x = 0; x < W; x += 16) R(g, x, y, 16, h, ((x / 16) % 2) ^ on ? C.vermelho : C.azul);
    R(g, 0, y, W, 2, 'rgba(255,255,255,0.35)');
    g.globalAlpha = 1;
    return y;
  }
  E.sirene = sirene;

  // COBRA: a pescaria, a jararaca chega, levanta a cabeça, dá o bote, recua; sirene
  E.aberturas.cobra = function (cen, fim) {
    let bote = false, sir = false;
    return filme(cen, fim, 6.2, (g, t) => {
      EA().filme(g, t, (gc, SW, SH) => {
        const marcas = t > 2.7 ? 1 : 0, inchado = t > 3.1 ? Math.min(1, (t - 3.1) / 0.8) : 0;
        const r = EA().pescaria(gc, SW, SH, t, { marcas, inchado, treme: t > 2.7 && t < 3.3 ? t : 0 });
        // a cobra: entra deslizando, levanta a cabeça, dá o bote no tornozelo e recua
        const alvoX = r.pe.x - 13, chao = r.pe.y - 4, perto = alvoX - 24;
        let hx, ergue = 0, boca = false;
        if (t < 1.5) hx = Bio.lerp(-12, perto, Bio.suave(0, 1.5, t));
        else if (t < 2.4) { hx = perto; ergue = Bio.suave(1.5, 2.1, t); }
        else if (t < 2.7) { hx = Bio.lerp(perto, alvoX - 3, Bio.suave(2.4, 2.55, t)); ergue = 0.95; boca = true; }
        else { hx = Bio.lerp(alvoX - 3, -40, Bio.suave(2.75, 4.6, t)); ergue = Math.max(0, 0.9 - (t - 2.7) * 1.2); }
        EA().cobra(gc, hx, chao, t, { ergue, boca, dir: 1, lingua: t > 1.5 && t < 2.4 });
        // o flash branco do bote
        if (t > 2.45 && t < 2.75) { gc.globalAlpha = 1 - (t - 2.45) / 0.3; R(gc, 0, 0, SW, SH, '#ffffff'); gc.globalAlpha = 1; }
      });
      if (t > 2.2 && t < 2.9) selinho(g, 'SLOW', 8, Bio.ALT_BARRA + 6, t);
      if (t > 4.4) sirene(g, t, (t - 4.4) * 4);
    }, {
      update(t) {
        if (!bote && t > 2.45) { bote = true; Bio.som('bote'); Bio.tremer(0.3); }
        if (!sir && t > 4.4) { sir = true; Bio.som('sirene'); }
      },
    });
  };

  // um rótulo com setinha (para os cortes da pele): a caixa em (lx, ly) e a linha até o ponto (ax, ay)
  function rotulo(g, texto, ax, ay, lado, k) {
    if (k <= 0) return;
    const W = Bio.W, maxW = Math.max(44, Math.min(118, lado < 0 ? ax - 30 : W - ax - 30));
    const ls = Bio.quebra(texto, maxW - 8, 1), w = Math.max(...ls.map((l) => Bio.larg(l, 1))) + 8, h = ls.length * 11 + 6;
    const lx = lado < 0 ? Math.max(3, ax - 24 - w) : Math.min(W - w - 3, ax + 24), ly = Math.round(ay - h / 2);
    g.globalAlpha = Math.min(1, k);
    EA().linha(g, lado < 0 ? lx + w : lx, ay, ax, ay, C.contorno, 1);
    R(g, ax - 1, ay - 1, 3, 3, C.contorno);
    Bio.caixa(g, lx, ly, w, h, C.amarelo, { sombra: false });
    ls.forEach((l, i) => Bio.escreve(g, l, lx + w / 2, ly + 5 + i * 11, C.tinta, { alinha: 'c' }));
    g.globalAlpha = 1;
  }
  E.rotulo = rotulo;
  // o flash de troca de cena (clareia e volta)
  function troca(g, t, em) { const d = Math.abs(t - em); if (d < 0.18) { g.globalAlpha = 1 - d / 0.18; R(g, 0, 0, Bio.W, Bio.H, '#ffffff'); g.globalAlpha = 1; } }

  // ABELHA: o passeio no campo, a abelha voa até o braço e pica; o corte da pele com o ferrão; sirene
  E.aberturas.abelha = function (cen, fim) {
    let pic = false, sir = false;
    const ro = cen.abertura.rotulos || {};
    return filme(cen, fim, 7.2, (g, t) => {
      if (t < 3.0 || t >= 5.6) {
        EA().filme(g, t, (gc, SW, SH) => {
          const chao = EA().campo(gc, SW, SH, t);
          const depois = t >= 5.6, x = depois ? SW * 0.45 : Bio.lerp(SW * 0.15, SW * 0.45, Bio.suave(0, 1.8, t));
          const r = EA().pessoa(gc, x, chao, t, { anda: !depois && t < 1.8, pulo: t > 2.0 && t < 2.3, picada: depois ? 1 : t > 2.0 ? Math.min(1, (t - 2) / 0.6) : 0 });
          if (!depois) {
            // a abelha: vem zigue-zagueando pela direita até o braço, pica e vai embora
            const [ax, ay] = r.braco;
            let bx, by;
            if (t < 1.9) { const k = Bio.suave(0, 1.9, t); bx = Bio.lerp(SW + 8, ax + 3, k); by = Bio.lerp(SH * 0.3, ay - 2, k) + Math.sin(t * 9) * 4 * (1 - k); }
            else if (t < 2.2) { bx = ax + 3; by = ay - 2; }
            else { const k = Bio.suave(2.2, 3.0, t); bx = Bio.lerp(ax + 3, SW + 12, k); by = Bio.lerp(ay - 2, -6, k) + Math.sin(t * 12) * 2; }
            EA().abelhaVoa(gc, bx, by, t, 1);
            if (t > 2.0 && t < 2.2) { gc.globalAlpha = 1 - (t - 2) / 0.2; Bio.anel(gc, ax, ay, 5, '#ffffff', 1); gc.globalAlpha = 1; }
          }
        });
      } else {
        // por dentro da pele: o ferrão com farpas preso, o estojo de veneno pulsando em cima, o veneno espalhando
        const info = EA().filme(g, t, (gc, SW, SH) => {
          const cam = EA().cortePele(gc, SW, SH, t, { topo: 0.48 });
          const fx = Math.round(SW * 0.5), topo = cam.y0, ponta = cam.ep + Math.round((cam.de - cam.ep) * 0.45);
          // o veneno espalhando a partir da ponta
          const v = Math.max(0, t - 3.6);
          for (let i = 0; i < 18; i++) { const a = i * 2.4, rr = Math.min(18, v * 9) * (0.4 + 0.6 * hashE(i)); R(gc, Math.round(fx + Math.cos(a) * rr), Math.round(ponta + Math.sin(a) * rr * 0.6), 1, 1, '#9fd04a'); }
          // o ferrão (escuro) com as farpas para cima
          R(gc, fx, topo - 10, 2, ponta - topo + 10, '#2a1810');
          for (let y = topo + 2; y < ponta - 1; y += 3) { R(gc, fx - 1, y, 1, 1, '#2a1810'); R(gc, fx - 2, y - 1, 1, 1, '#2a1810'); R(gc, fx + 2, y, 1, 1, '#2a1810'); R(gc, fx + 3, y - 1, 1, 1, '#2a1810'); }
          R(gc, fx, ponta, 1, 2, '#2a1810');
          // o estojo de veneno (bolsa) em cima, pulsando
          const pulsa = Math.round(Math.sin(t * 8) * 1), sy = topo - 15;
          Bio.disco(gc, fx + 1, sy, 6 + pulsa, C.contorno); Bio.disco(gc, fx + 1, sy, 5 + pulsa, '#e8d466'); Bio.disco(gc, fx, sy - 1, 2, '#fff3a8');
          R(gc, fx - 4, sy + 4, 10, 1, '#b89a30');
          return { saco: [fx + 1, sy], meio: [fx + 1, Math.round((topo + ponta) / 2) + 2] };
        });
        const u = info.u;
        rotulo(g, ro.veneno || 'ESTOJO DE VENENO', info.saco[0] * u - 7 * u, info.saco[1] * u, -1, (t - 3.4) / 0.25);
        rotulo(g, ro.ferrao || 'FERRÃO COM FARPAS', info.meio[0] * u + 3 * u, info.meio[1] * u, 1, (t - 4.0) / 0.25);
      }
      troca(g, t, 3.0); troca(g, t, 5.6);
      if (t > 6.0) sirene(g, t, (t - 6.0) * 4);
    }, {
      update(t) {
        if (!pic && t > 2.0) { pic = true; Bio.som('bote'); Bio.tremer(0.25); }
        if (!sir && t > 6.0) { sir = true; Bio.som('sirene'); }
      },
    });
  };
  // ROXO: correndo pela casa, bate o braço na quina da mesa (PAFT!); o corte da pele com o capilar estourando
  E.aberturas.roxo = function (cen, fim) {
    let paft = false;
    const ro = cen.abertura.rotulos || {};
    const caps = [{ x: 0.22, y: 0.55 }, { x: 0.52, y: 0.45 }, { x: 0.8, y: 0.6 }];
    return filme(cen, fim, 7.2, (g, t) => {
      if (t < 2.6 || t >= 5.8) {
        EA().filme(g, t, (gc, SW, SH) => {
          const casa = EA().fundoCasa(gc, SW, SH, t), depois = t >= 5.8;
          // corre até a mesa e bate o braço na quina
          const alvo = casa.quina[0] - 6, x = depois ? alvo - 4 : t < 1.4 ? Bio.lerp(SW * 0.08, alvo, Bio.suave(0, 1.4, t) * 0.7 + (t / 1.4) * 0.3) : alvo - Math.min(4, (t - 1.4) * 20);
          EA().pessoa(gc, x, casa.chao, t, { anda: !depois && t < 1.4, pulo: t > 1.4 && t < 1.7, picada: !depois && t > 1.45 ? 1 : 0, roxo: depois ? Math.min(1, (t - 5.8) * 2) : 0 });
          if (t > 1.4 && t < 1.65) { gc.globalAlpha = 1 - (t - 1.4) / 0.25; Bio.anel(gc, casa.quina[0], casa.quina[1], 6, '#ffffff', 1); Bio.anel(gc, casa.quina[0], casa.quina[1], 9, '#ffe680', 1); gc.globalAlpha = 1; }
        });
        if (t > 1.4 && t < 2.6) selinho(g, 'PAFT!', 8, Bio.ALT_BARRA + 6, t);
      } else {
        // por dentro: as camadas e o capilar do meio estourando (o sangue vaza)
        caps[1].estourou = t > 3.6; caps[1].vaza = t > 3.6 ? (t - 3.6) / 1.6 : 0;
        const info = EA().filme(g, t, (gc, SW, SH) => {
          const cam = EA().cortePele(gc, SW, SH, t, { topo: 0.36, capilares: caps });
          return { epi: [Math.round(SW * 0.3), cam.y0 + 3], derme: [Math.round(SW * 0.93), Math.round(cam.ep + (cam.de - cam.ep) * 0.88)] };
        });
        const u = info.u;
        rotulo(g, ro.epiderme || 'EPIDERME', info.epi[0] * u, info.epi[1] * u, -1, (t - 2.9) / 0.25);
        rotulo(g, ro.derme || 'DERME', info.derme[0] * u, info.derme[1] * u, -1, (t - 3.2) / 0.25);
        rotulo(g, ro.capilar || 'CAPILAR', (caps[1]._x + 14) * u, caps[1]._y * u, 1, (t - 3.5) / 0.25);
      }
      troca(g, t, 2.6); troca(g, t, 5.8);
    }, {
      update(t) { if (!paft && t > 1.4) { paft = true; Bio.som('bote'); Bio.tremer(0.35); } },
    });
  };

  const hashE = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  // a abertura SIMPLES (para cenários novos sem arte própria): o ícone grande pulando e as falas
  E.aberturas.simples = function (cen, fim) {
    const falas = (cen.abertura && cen.abertura.falas) || [{ ate: 2.5, texto: cen.titulo }];
    const dur = falas[falas.length - 1].ate + 0.3;
    return filme(cen, fim, dur, (g, t) => {
      E.fundoMenu(g, t);
      const k = 2 + Math.floor(Math.min(Bio.W, Bio.H) / 90);
      Bio.Arte.icone(g, cen.icone || 'sirene', Math.round(Bio.W / 2 - 6 * k), Math.round(Bio.H / 2 - 6 * k + Math.sin(t * 4) * 3), k);
      if (t > dur - 1.5) sirene(g, t, (t - dur + 1.5) * 4);
    });
  };

  /* ================================================================ FASE: CARTÕES (tocar nas ações certas) */
  E.fases.cartoes = function (cen, f, fim) {
    const cards = Bio.embaralha(f.cartoes).map((c) => new Bio.CartaoAcao(Object.assign({}, c)));
    const precisa = cards.filter((c) => c.certo).length;
    let achou = 0, t = 0, terminou = -1, topo = 0;
    function layout() {
      const W = Bio.W, H = Bio.H, emPe = Bio.emPe(), y0 = topo + 4;
      if (emPe) {
        const u = Math.max(1, Math.min(3, Math.floor((W - 16) / 70))), mw = f.cena === 'corpo' ? W - 16 : 64 * u, mh = (f.cena === 'corpo' ? 30 : 24) * u;
        // (a maca de perto desce para baixo do retrato da enfermeira)
        const py = f.cena === 'corpo' ? y0 + 38 : y0 + 4, pac = [Math.round((W - mw) / 2), py, u, mw, mh];
        const gy = py + mh + (f.cena === 'corpo' ? 10 : 14), cw = Math.min(90, Math.floor((W - 18) / 2)), ch = Math.min(70, Math.floor((H - gy - 8) / 2) - 4);
        const gx = Math.round((W - (2 * cw + 6)) / 2);
        return { pac, cel: (i) => [gx + (i % 2) * (cw + 6), gy + Math.floor(i / 2) * (ch + 6), cw, ch] };
      }
      const areaP = Math.round(W * 0.42), u = Math.max(1, Math.min(3, Math.floor((areaP - 10) / 64))), mw = f.cena === 'corpo' ? areaP - 12 : 64 * u;
      // a maca de perto (sinais de alerta) usa uma área mais alta: o paciente fica grande
      const mh = f.cena === 'corpo' ? Math.max(24 * u, Math.min(H - y0 - 40, Math.round(mw * 0.7))) : 24 * u;
      const pac = [Math.round((areaP - mw) / 2) + 2, Math.round(y0 + (H - y0 - mh) / 2) - 4, u, mw, mh];
      const gw = W - areaP - 8, cw = Math.min(100, Math.floor((gw - 6) / 2)), ch = Math.min(78, Math.floor((H - y0 - 10) / 2) - 3);
      const gx = areaP + Math.round((gw - (2 * cw + 6)) / 2), gy = Math.round(y0 + (H - y0 - (2 * ch + 6)) / 2);
      return { pac, cel: (i) => [gx + (i % 2) * (cw + 6), gy + Math.floor(i / 2) * (ch + 6), cw, ch] };
    }
    const tela = {
      titulo: cen.titulo + ' · ' + f.titulo, pontos: true,
      entrar() { t = 0; Bio.dica(() => { const r = layout().cel(0); return r[0] + r[2] / 2; }, () => { const r = layout().cel(0); return r[1] + r[3] / 2; }, 'cartoes'); },
      // a ajuda (botão "?" ou parado 8 s): aponta um cartão certo que falta
      ajuda() { const i = cards.findIndex((c) => c.certo && c.estado === 'normal'); if (i < 0) return; const r = layout().cel(i); Bio.dica(r[0] + r[2] / 2, r[1] + r[3] / 2); if (Bio.Jogo.ui.guia) Bio.Jogo.ui.guia.fala(f.dicaGuia || 'Leia com calma. Qual ajuda de verdade?', 'fala'); },
      update(dt) {
        t += dt;
        for (const c of cards) c.update(dt);
        if (terminou >= 0) { terminou += dt; if (f.final && terminou - dt === 0) Bio.banner(f.final, C.verde, 1.6); if (terminou > (f.final ? 1.8 : 0.9) && terminou < 10) { terminou = 10; Bio.cartao(f.tecnico, fim); } }
      },
      draw(g) {
        E.cenaFase(g, f.cena, t);
        topo = instrucao(g, f.instrucao, t);
        const L = layout();
        if (f.cena === 'corpo') E.corpoAlerta(g, L.pac, t, cards);
        else if (f.cena === 'braco' || f.cena === 'bracoRoxo') {
          // o braço de perto: a picada com o ferrão (some quando acha "raspar") ou o roxo
          const raspou = cards.some((c) => c.icone === 'cartaozinho' && c.estado === 'certo');
          EA().bracoPerto(g, L.pac[0], L.pac[1] + L.pac[2] * 2, L.pac[2], f.cena === 'braco' ? { picada: 1, ferrao: !raspou } : { roxo: 1 }, t);
        } else EA().maca(g, L.pac[0], L.pac[1], L.pac[2], E.estadoPaciente(cen), t);
        cards.forEach((c, i) => { const r = L.cel(i); c.draw(g, r[0], r[1], r[2], r[3], t); });
      },
      toque(tipo, x, y) {
        if (tipo !== 'down' || terminou >= 0) return;
        const L = layout();
        cards.forEach((c, i) => {
          const r = L.cel(i);
          if (c.estado !== 'normal' || !Bio.dentro(x, y, r)) return;
          const cx = r[0] + r[2] / 2, cy = r[1] + 8;
          if (c.certo) {
            c.marca('certo'); achou++;
            Bio.Jogo.acerto(cx, cy);
            if (c.feedback && c.feedback !== 'Certo!') Bio.flutua(c.feedback, cx, r[1] + r[3] - 4, C.verdeC);
            if (achou >= precisa) terminou = 0;
          } else {
            c.marca('errado');
            Bio.Jogo.erro(cx, cy + 6, c.feedback || f.errouTexto || 'MITO!', { grande: Bio.W >= 260, mito: /MITO/.test(c.feedback || '') });
          }
        });
      },
    };
    return tela;
  };
  // o fundo de cada fase de cartões
  E.cenaFase = function (g, cena, t) {
    if (cena === 'braco') EA().filme(g, t, (gc, SW, SH) => { EA().campo(gc, SW, SH, t); });
    else if (cena === 'bracoRoxo' && EA().fundoCasa) EA().filme(g, t, (gc, SW, SH) => { EA().fundoCasa(gc, SW, SH, t); });
    else EA().fundoHospital(g, Bio.W, Bio.H, t);
  };
  // os sinais de alerta (abelha, fase 2): o paciente na maca com o rosto inchado, manchas e falta de ar
  E.corpoAlerta = function (g, pac, t, cards) {
    void cards;
    const Px = Bio.Px, L = (Bio.Jogo.ui && Bio.Jogo.ui.lookPaciente) || (Px && Px.LOOKS.paciente);
    if (!Px || !L) { EA().maca(g, pac[0], pac[1], pac[2], { braco: 1, rosto: 0.55 + Math.sin(t * 3) * 0.15, manchas: true, ar: true }, t); return; }
    // rodada 2: o boneco padrão deitado na maca, com o rosto inchado, manchas e falta de ar
    const [x, y, u, mw, mh] = pac;
    let cx, cy, e, cab;
    if (Bio.Sala && Bio.Sala.macaPerto) {
      // a mesma maca de perto da sala (colchão, travesseiro, soro), sem o monitor
      const P = Bio.Sala.macaPerto(g, [x, y, mw, mh], { look: L, t, dor: true, monitor: false });
      cx = P.cx; cy = P.cy; e = P.e; cab = P.cab[0];
    } else {
      e = Math.max(2, u + 1); cx = x + mw / 2; cy = y + mh / 2; cab = cx - 6.5 * e;
      R(g, x - 1, y - 1, mw + 2, mh + 2, Px.K); R(g, x, y, mw, mh, '#4ea2e3'); R(g, x, y, mw, 2, '#aee3f7');
      Px.deitado(g, L, cx, cy, { esc: e, t });
    }
    // inchaço no rosto (pulsando) e manchas vermelhas no corpo
    g.globalAlpha = 0.3 + 0.15 * Math.sin(t * 4); Bio.disco(g, Math.round(cab), cy, Math.round(5.5 * e), '#e8574e'); g.globalAlpha = 1;
    [[2, -4], [5, 3], [8, -2], [3, 5], [10, 2]].forEach(([dx, dy]) => R(g, Math.round(cx + dx * e), Math.round(cy + dy * e), e, e, '#d8433b'));
    // falta de ar: tracinhos saindo da boca (o rosto olha para cima)
    if (Math.floor(t * 3) % 2) for (let i = 0; i < 3; i++) R(g, Math.round(cab - 2 * e - i * 3), Math.round(cy - 8 * e + i * 3), 3, 1, '#7d89a6');
  };

  /* ================================================================ FASE: CAPILARES (tocar nos que estouraram) */
  E.fases.capilares = function (cen, f, fim) {
    // 6 capilares espalhados na derme; "quantos" deles estouraram (sorteados)
    const pos = [[0.15, 0.3], [0.42, 0.22], [0.75, 0.3], [0.25, 0.7], [0.55, 0.62], [0.86, 0.72]];
    const caps = pos.map(([x, y]) => ({ x, y, estourou: false, vaza: 0, achado: false }));
    Bio.embaralha(caps).slice(0, f.quantos || 3).forEach((c) => { c.estourou = true; });
    const precisa = caps.filter((c) => c.estourou).length;
    let t = 0, achou = 0, terminou = -1, u = 1;
    const tela = {
      titulo: cen.titulo + ' · ' + f.titulo, pontos: true,
      entrar() { t = 0; Bio.dica(() => caps.find((c) => c.estourou)._x * u, () => caps.find((c) => c.estourou)._y * u, 'capilares'); },
      ajuda() { const c = caps.find((k) => k.estourou && !k.achado); if (!c) return; Bio.dica(() => c._x * u, () => c._y * u); if (Bio.Jogo.ui.guia) Bio.Jogo.ui.guia.fala('Procure o capilar com sangue vazando.', 'fala'); },
      update(dt) {
        t += dt;
        for (const c of caps) if (c.achado) c.vaza = Math.min(1.3, c.vaza + dt * 0.8);
        if (terminou >= 0) { terminou += dt; if (terminou > 1.4 && terminou < 10) { terminou = 10; Bio.cartao(f.tecnico, fim); } }
      },
      draw(g) {
        const info = EA().filme(g, t, (gc, SW, SH) => { EA().cortePele(gc, SW, SH, t, { topo: 0.3, capilares: caps }); });
        u = info.u;
        instrucao(g, f.instrucao, t);
        // os achados ganham um anel verde
        for (const c of caps) if (c.achado) Bio.anel(g, c._x * u, c._y * u, 18 * u / 2 + 6, C.verdeC, 2);
        const n = caps.filter((c) => c.achado).length;
        Bio.caixa(g, 6, Bio.H - 22, 78, 16, n === precisa ? C.verdeC : C.creme, { sombra: false });
        Bio.escreve(g, 'Achados: ' + n + '/' + precisa, 11, Bio.H - 18, C.tinta);
      },
      toque(tipo, x, y) {
        if (tipo !== 'down' || terminou >= 0) return;
        let melhor = null, dm = 1e9;
        for (const c of caps) { if (c._x == null) continue; const dx = Math.abs(x - c._x * u), dy = Math.abs(y - c._y * u); if (dx < 17 * u && dy < 8 * u + 6 && dx + dy < dm) { dm = dx + dy; melhor = c; } }
        if (!melhor) return;
        const cx = melhor._x * u, cy = melhor._y * u;
        if (melhor.achado) return;
        if (melhor.estourou) {
          melhor.achado = true; achou++;
          Bio.Jogo.acerto(cx, cy - 8);
          if (achou >= precisa) terminou = 0;
        } else {
          Bio.Jogo.erro(cx, cy - 12, f.errouTexto || 'Esse está inteiro!');
        }
      },
    };
    return tela;
  };

  /* ================================================================ FASE: LINHA DO TEMPO (arrastar as cores na ordem) */
  E.fases.linhaTempo = function (cen, f, fim) {
    const ro = f.rotulos || {}, N = f.etiquetas.length;
    let t = 0, feitas = 0, terminou = -1;
    const casas = f.etiquetas.map(() => null); // o que já foi posto em cada casa
    function L() {
      const W = Bio.W, H = Bio.H, emPe = Bio.emPe(), topo = Bio.Jogo.topo() - 1;
      if (emPe) {
        const sw = Math.round(W * 0.46), sh = 34, gap = 8, y0 = topo + 14;
        return { emPe, casa: (i) => [8, y0 + i * (sh + gap), sw, sh], chip: (i) => [W - 8 - Math.round(W * 0.4), y0 + 6 + i * (sh + gap), Math.round(W * 0.4), 20] };
      }
      const sw = Math.min(84, Math.floor((W - 24) / N) - 8), sh = 46, x0 = Math.round((W - (N * sw + (N - 1) * 8)) / 2), y0 = topo + 16;
      const cw = Math.min(80, sw), cx0 = Math.round((W - (N * cw + (N - 1) * 10)) / 2);
      return { emPe, casa: (i) => [x0 + i * (sw + 8), y0, sw, sh], chip: (i) => [cx0 + i * (cw + 10), H - 32, cw, 20] };
    }
    const ordem = Bio.embaralha(f.etiquetas.map((e, i) => i));
    const chips = ordem.map((idx, j) => {
      const e = f.etiquetas[idx];
      const a = new Bio.Arrastavel({ idx, j, x: 0, y: 0, w: 60, h: 20,
        desenha: (g, x, y) => {
          Bio.caixa(g, x, y, a.w, a.h, C.creme, { sombra: !a.pegando });
          R(g, x + 4, y + 4, 12, a.h - 8, C.contorno); R(g, x + 5, y + 5, 10, a.h - 10, e.cor);
          Bio.escreve(g, e.nome, x + 20 + (a.w - 22) / 2, y + a.h / 2 - 3, C.tinta, { alinha: 'c' });
        },
        soltar: (eu, cx, cy) => {
          const l = L();
          for (let i = 0; i < N; i++) {
            const r = l.casa(i);
            if (!Bio.dentro(cx, cy, [r[0] - 4, r[1] - 4, r[2] + 8, r[3] + 8]) || casas[i] != null) continue;
            if (i === eu.idx) {
              casas[i] = eu.idx; eu.ativo = false; eu.posto = i; feitas++;
              Bio.Jogo.acerto(r[0] + r[2] / 2, r[1] + r[3] / 2);
              if (feitas >= N) terminou = 0;
              return true;
            }
            Bio.Jogo.erro(r[0] + r[2] / 2, r[1] + r[3] / 2, f.errouTexto || 'Ainda não!');
            eu.devolve(true);
            return true;
          }
          return false;
        },
      });
      return a;
    });
    function posChips() {
      const l = L();
      chips.forEach((a) => {
        if (a.posto != null) { const r = l.casa(a.posto); a.w = r[2] - 8; a.h = 20; a.x = r[0] + 4; a.y = r[1] + r[3] - 24; a.casa = [a.x, a.y]; return; }
        const r = l.chip(a.j); a.w = r[2]; a.h = r[3]; a.casa = [r[0], r[1]];
        if (!a.pegando && !a.voltando) { a.x = r[0]; a.y = r[1]; }
      });
    }
    const tela = {
      titulo: cen.titulo + ' · ' + f.titulo, pontos: true, arrastaveis: chips,
      entrar() { t = 0; posChips(); const c = chips.find((a) => a.idx === 0); Bio.dicaArrasta(() => c.x + c.w / 2, () => c.y + 10, () => L().casa(0)[0] + L().casa(0)[2] / 2, () => L().casa(0)[1] + 14, 'linhaTempo'); },
      ajuda() { const c = chips.find((a) => a.ativo && casas.indexOf(a.idx) < 0); if (!c) return; const i = c.idx; Bio.dicaArrasta(() => c.x + c.w / 2, () => c.y + 10, () => L().casa(i)[0] + L().casa(i)[2] / 2, () => L().casa(i)[1] + 14); if (Bio.Jogo.ui.guia) Bio.Jogo.ui.guia.fala('Do dia 1 até dias depois. Qual vem agora?', 'fala'); },
      redimensiona() { posChips(); },
      update(dt) {
        t += dt; posChips();
        if (terminou >= 0) { terminou += dt; if (terminou > 1.0 && terminou < 10) { terminou = 10; Bio.cartao(f.tecnico, fim); } }
      },
      draw(g) {
        EA().fundoHospital(g, Bio.W, Bio.H, t);
        instrucao(g, f.instrucao, t);
        const l = L();
        // a seta do tempo: "dia 1" → "dias depois"
        const a0 = l.casa(0), a1 = l.casa(N - 1);
        if (l.emPe) {
          Bio.escreve(g, ro.inicio || 'dia 1', a0[0], a0[1] - 10, C.tinta);
          Bio.escreve(g, ro.fim || 'dias depois', a1[0], a1[1] + a1[3] + 3, C.tinta);
        } else {
          const y = a0[1] + a0[3] + 6;
          R(g, a0[0], y, a1[0] + a1[2] - a0[0] - 4, 2, C.contorno);
          for (let k = 0; k < 4; k++) R(g, a1[0] + a1[2] - 4 + k - 4, y - 3 + k, 1, 8 - 2 * k, C.contorno);
          Bio.escreve(g, ro.inicio || 'dia 1', a0[0], y + 5, C.tinta);
          Bio.escreve(g, ro.fim || 'dias depois', a1[0] + a1[2], y + 5, C.tinta, { alinha: 'd' });
        }
        for (let i = 0; i < N; i++) {
          const r = l.casa(i), cheia = casas[i] != null;
          Bio.caixa(g, r[0], r[1], r[2], r[3], cheia ? C.cremeC : '#dfe8e6', { sombra: false });
          // um bracinho com o roxo daquela cor (aparece quando a casa está certa)
          const bx = r[0] + 6, by = r[1] + 5, bw = r[2] - 12;
          R(g, bx, by, bw, 9, C.contorno); R(g, bx + 1, by + 1, bw - 2, 7, '#f2c8a0');
          if (cheia) { Bio.disco(g, Math.round(bx + bw / 2), by + 4, 3, f.etiquetas[i].cor); R(g, Math.round(bx + bw / 2) - 4, by + 3, 9, 3, f.etiquetas[i].cor); }
          else Bio.escreve(g, String(i + 1), r[0] + r[2] / 2, r[1] + r[3] - 17, '#9aaba8', { alinha: 'c' });
        }
      },
    };
    tela._teste = { casa: (i) => L().casa(i) }; // (para testes)
    return tela;
  };

  /* ================================================================ FASE: EXAME (arrastar o tubo até o analisador) */
  E.fases.exame = function (cen, f, fim) {
    const ro = f.rotulos || {};
    let t = 0, estado = 'espera', ta = 0, deu = false;
    const esc = () => (Bio.H >= 230 ? 2 : 1);
    // as posições (a máquina à direita, o tubo à esquerda num suporte)
    function L() {
      const W = Bio.W, H = Bio.H, e = esc(), by = Math.round(H * 0.72), mw = Math.min(140, Math.round(W * 0.42)), mh = Math.min(74, by - Bio.Jogo.topo() - 27);
      return { e, by, mx: W - mw - Math.round(W * 0.06), mw, mh, tx: Math.round(W * 0.14), ty: by - 26 * e - 2 };
    }
    const tubo = new Bio.Arrastavel({ x: 0, y: 0, w: 8, h: 26,
      desenha: (g, x, y, tt, eu) => {
        if (eu.encaixa) g.globalAlpha = Math.max(0, 1 - Math.max(0, eu.encaixa.t - 0.35) * 3);
        const e = L().e; g.save(); g.translate(x, y); g.scale(e, e); EA().tubo(g, 0, 0, tt); g.restore();
        g.globalAlpha = 1;
      },
      soltar: (a, cx, cy) => {
        const l = L(), fx = l.mx + 15, fy = l.by - l.mh;
        // vale soltar na fenda OU em qualquer parte da máquina (com folga)
        const naMaquina = cx > l.mx - 10 && cx < l.mx + l.mw + 10 && cy > l.by - l.mh - 30 && cy < l.by + 10;
        if (naMaquina || (Math.abs(cx - fx) < 18 + 8 * l.e && Math.abs(cy - fy) < 22 + 14 * l.e)) { a.ativo = false; a.encaixa = { t: 0, de: [a.x, a.y] }; return true; }
        return false;
      },
    });
    function posTubo() {
      const l = L(); tubo.w = 8 * l.e; tubo.h = 26 * l.e; tubo.casa = [l.tx, l.ty];
      if (!tubo.pegando && !tubo.voltando && !tubo.encaixa && tubo.ativo) { tubo.x = l.tx; tubo.y = l.ty; }
    }
    const tela = {
      titulo: cen.titulo + ' · ' + f.titulo, pontos: true, arrastaveis: [tubo],
      ajuda() { if (estado !== 'espera') return; Bio.dicaArrasta(() => tubo.x + tubo.w / 2, () => tubo.y + tubo.h / 2, () => L().mx + 15, () => L().by - L().mh - 2); if (Bio.Jogo.ui.guia) Bio.Jogo.ui.guia.fala('Arraste o tubo até a fenda da máquina.', 'fala'); },
      entrar() {
        t = 0; posTubo();
        Bio.dicaArrasta(() => tubo.x + tubo.w / 2, () => tubo.y + tubo.h / 2, () => L().mx + 15, () => L().by - L().mh - 2, 'exame');
      },
      redimensiona() { posTubo(); },
      update(dt) {
        t += dt; posTubo();
        if (tubo.encaixa) {
          const e = tubo.encaixa, l = L(), fx = l.mx + 15 - tubo.w / 2, fy = l.by - l.mh - tubo.h + 6;
          e.t += dt;
          const k = Bio.suave(0, 0.35, e.t);
          tubo.x = Bio.lerp(e.de[0], fx, k); tubo.y = Bio.lerp(e.de[1], fy, k) + (e.t > 0.35 ? Math.min(14, (e.t - 0.35) * 40) : 0);
          if (e.t > 0.7 && estado === 'espera') { estado = 'analisa'; ta = 0; Bio.som('bip'); }
        }
        if (estado === 'analisa') { ta += dt; if (Math.floor(ta * 4) !== Math.floor((ta - dt) * 4)) Bio.som('bip'); if (ta > 3) { estado = 'pronto'; ta = 0; Bio.som('certo'); } }
        if (estado === 'pronto') {
          ta += dt;
          if (!deu) { deu = true; const p = painel(); Bio.Jogo.acerto(p[0] + p[2] / 2, p[1] + 10); }
          if (ta > 1.8 && ta < 10) { ta = 10; Bio.cartao(f.tecnico, fim); }
        }
      },
      draw(g) {
        const l = L(), e = l.e;
        EA().fundoLab(g, Bio.W, Bio.H, t);
        instrucao(g, estado === 'espera' ? f.instrucao : estado === 'analisa' ? (ro.analisando || 'analisando...') : 'Resultado:', t);
        // a bancada com vida: o béquer borbulhando e a estante de tubos
        if (Bio.W >= 260) { EA().bequer(g, Math.round(Bio.W * 0.27), l.by, t, e); EA().estante(g, Math.round(Bio.W * 0.48), l.by, e); }
        const m = EA().analisador(g, l.mx, l.by + 1, l.mw, l.mh, t, { chama: estado === 'espera', ocupado: estado === 'analisa', nome: ro.maquina });
        // a tela da máquina
        const [sx, sy, sw, sh] = m.tela;
        if (estado === 'analisa') {
          Bio.escreve(g, '...', sx + sw / 2, sy + sh / 2 - 3, Math.floor(t * 3) % 2 ? C.verdeC : C.verde, { alinha: 'c' });
          R(g, sx + 4, sy + sh - 6, Math.round((sw - 8) * Math.min(1, ta / 3)), 2, C.verdeC);
          // a onda da análise na tela
          for (let i = 0; i < sw - 10; i += 2) R(g, sx + 5 + i, sy + 8 + Math.round(Math.sin(i * 0.4 + t * 8) * 3), 1, 1, C.verde);
        } else if (estado === 'pronto') Bio.escreve(g, 'OK', sx + sw / 2, sy + sh / 2 - 3, C.verdeC, { alinha: 'c', esc: 2 });
        // o resultado: dois tubos (Normal × Paciente)
        if (estado !== 'espera') {
          const k = estado === 'analisa' ? Math.min(1, ta / 3) : 1, [px, py, pw, ph] = painel();
          Bio.caixa(g, px, py, pw, ph, C.cremeC);
          const t1 = Math.round(px + pw * 0.27 - 4 * e), t2 = Math.round(px + pw * 0.73 - 4 * e), ly = py + 8 + 26 * e + 4;
          g.save(); g.translate(t1, py + 7); g.scale(e, e); EA().tubo(g, 0, 0, t, { coagula: k }); g.restore();
          g.save(); g.translate(t2, py + 7); g.scale(e, e); EA().tubo(g, 0, 0, t, { escorre: true }); g.restore();
          Bio.escreve(g, ro.normal || 'Normal', t1 + 4 * e, ly, C.tinta, { alinha: 'c' });
          Bio.escreve(g, ro.paciente || 'Paciente', t2 + 4 * e, ly, C.tinta, { alinha: 'c' });
          if (estado === 'pronto') {
            Bio.escreve(g, ro.coagulou || 'coagulou', t1 + 4 * e, ly + 11, C.verdeE, { alinha: 'c' });
            if (Math.floor(t * 4) % 2) Bio.escreve(g, ro.naoCoagula || 'NÃO coagula!', t2 + 4 * e, ly + 11, C.vermelho, { alinha: 'c' });
          }
          if (estado === 'analisa') selinho(g, '1 MIN', px + pw - 26, py - 8, t);
        }
      },
    };
    // o quadro do resultado (entre o tubo e a máquina)
    function painel() {
      const l = L(), e = l.e, pw = e === 2 ? 150 : 116, ph = 8 + 26 * e + 30;
      return [Math.max(6, Math.round(l.mx / 2 - pw / 2) + 10), Bio.Jogo.topo() - 4, pw, ph];
    }
    return tela;
  };

  /* ================================================================ FASE: FRASCO (arrastar o soro/remédio certo até o paciente) */
  E.fases.frasco = function (cen, f, fim) {
    const barra = new Bio.BarraSaude({ v: 0.2, alvo: 0.2 });
    let t = 0, cura = -1, inchaco = 1, fimT = -1, topo = 0;
    const esc = () => (Bio.H >= 300 ? 2 : 1);
    const lista = Bio.embaralha(f.frascos);
    function L() {
      const W = Bio.W, H = Bio.H, emPe = Bio.emPe(), e = esc(), y0 = Bio.ALT_BARRA + 6;
      const barraY = y0, barraW = Math.min(200, W - 40);
      const instrY = y0 + 26;
      if (emPe) {
        const u = Math.max(1, Math.min(3, Math.floor((W - 16) / 66))), mw = 64 * u, mh = 24 * u;
        const pac = [Math.round((W - mw) / 2), H - mh - 12, u, mw, mh];
        const prat = [6, Math.round(H * 0.42), W - 12];
        return { barraY, barraW, instrY, pac, prat, e, emPe };
      }
      const u = Math.max(1, Math.min(2, Math.floor((W * 0.4) / 64))), mw = 64 * u, mh = 24 * u;
      const pac = [W - mw - 12, H - mh - 8, u, mw, mh];
      const prat = [12, Math.round(H * 0.52) + (e - 1) * 20, Math.max(150, W - mw - 40)];
      return { barraY, barraW, instrY, pac, prat, e, emPe };
    }
    function casa(i) {
      const l = L(), n = lista.length, fw = 16 * l.e, passo = Math.floor(l.prat[2] / n);
      return [l.prat[0] + i * passo + Math.round((passo - fw) / 2), l.prat[1] - 26 * l.e];
    }
    const frascos = lista.map((fr, i) => new Bio.Arrastavel({
      x: 0, y: 0, w: 16, h: 26, fr, i,
      desenha: (g, x, y, tt, eu) => {
        const e = l0().e;
        if (eu.some != null) g.globalAlpha = Math.max(0, 1 - eu.some);
        g.save(); g.translate(x, y); g.scale(e, e); EA().frasco(g, 0, 0, fr.cor, tt, { brilho: eu.brilho || 0 }); g.restore();
        g.globalAlpha = 1;
      },
      soltar: (a, cx, cy) => {
        const l = L(), [px, py, , mw, mh] = l.pac;
        if (!(cx > px - 16 && cx < px + mw + 16 && cy > py - 30 && cy < py + mh + 10)) return false;
        if (a.fr.certo) { a.ativo = false; a.some = 0; cura = 0; Bio.Jogo.acerto(cx, cy - 12); return true; }
        a.devolve(true); a.errou = 0.9;
        Bio.Jogo.erro(Math.round(Bio.W / 2), Math.round(l.pac[1] - 14), a.fr.erro || 'Esse não!', { grande: Bio.W >= 260 });
        return true;
      },
    }));
    const l0 = () => L();
    function arruma() { frascos.forEach((a) => { const c = casa(a.i); const l = L(); a.w = 16 * l.e; a.h = 26 * l.e; a.casa = c; if (!a.pegando && !a.voltando && a.ativo) { a.x = c[0]; a.y = c[1]; } }); }
    const tela = {
      titulo: cen.titulo + ' · ' + f.titulo, pontos: true, arrastaveis: frascos,
      entrar() { t = 0; arruma(); Bio.dicaArrasta(() => casa(0)[0] + 8, () => casa(0)[1] + 12, () => L().pac[0] + L().pac[3] / 2, () => L().pac[1] + 8, 'frasco'); },
      redimensiona() { arruma(); },
      update(dt) {
        t += dt; arruma();
        barra.update(dt);
        for (const a of frascos) { if (a.errou) a.errou = Math.max(0, a.errou - dt); }
        if (cura >= 0) {
          cura += dt;
          const a = frascos.find((x) => !x.ativo);
          if (a) { const l = L(); a.x = Bio.lerp(a.x, l.pac[0] + l.pac[3] / 2 - a.w / 2, 0.15); a.y = Bio.lerp(a.y, l.pac[1] - a.h + 6, 0.15); a.some = Math.max(0, (cura - 0.4) * 2); }
          barra.alvo = 1; inchaco = Math.max(0, 1 - cura / 1.6);
          if (Math.floor(cura * 8) !== Math.floor((cura - dt) * 8) && cura < 1.8) { const l = L(); Bio.estoura(l.pac[0] + l.pac[3] * (0.3 + Math.random() * 0.5), l.pac[1] + 4, [C.verde, C.verdeC], 3, { cima: true, gravidade: -20, v: 30, vida: 1, forma: 'mais' }); }
          if (cura > 1.9 && fimT < 0) { fimT = 0; Bio.banner(f.final || 'FASE CONCLUÍDA!', C.verde, 1.8); }
        }
        if (fimT >= 0) { fimT += dt; if (fimT > 1.9 && fimT < 10) { fimT = 10; Bio.cartao(f.tecnico, fim); } }
      },
      draw(g) {
        const l = L();
        EA().fundoHospital(g, Bio.W, Bio.H, t);
        barra.draw(g, Math.round((Bio.W - l.barraW) / 2), l.barraY, l.barraW, t);
        topo = l.instrY;
        // a instrução e a dica
        const W = Bio.W;
        Bio.escreve(g, f.instrucao, W / 2, l.instrY, C.tinta, { alinha: 'c', esc: W >= 300 ? 2 : 1 });
        if (f.dica) {
          const dy = l.instrY + (W >= 300 ? 18 : 12), dw = Bio.larg(f.dica, 1) + (cen.id === 'cobra' ? 22 : 10);
          Bio.caixa(g, Math.round(W / 2 - dw / 2), dy, dw, 14, C.amarelo, { sombra: false });
          if (cen.id === 'cobra') Bio.Arte.icone(g, 'cobra', Math.round(W / 2 - dw / 2) + 3, dy + 1);
          Bio.escreve(g, f.dica, Math.round(W / 2 + (cen.id === 'cobra' ? 6 : 0)), dy + 4, C.tinta, { alinha: 'c' });
        }
        // a prateleira
        const [sx, sy, sw] = l.prat;
        R(g, sx - 2, sy, sw + 4, 5, C.contorno); R(g, sx - 1, sy, sw + 2, 3, '#b07a50'); R(g, sx - 1, sy, sw + 2, 1, '#d4a070');
        R(g, sx + 4, sy + 5, 3, 6, C.contorno); R(g, sx + sw - 7, sy + 5, 3, 6, C.contorno);
        // os nomes embaixo de cada frasco
        frascos.forEach((a) => {
          const [cx] = casa(a.i), fw = 16 * l.e, mx = cx + fw / 2, passo = Math.floor(sw / frascos.length);
          const nomeLs = Bio.quebra(a.fr.nome, passo - 2, 1);
          nomeLs.forEach((s, j) => Bio.escreve(g, s, mx, sy + 9 + j * 10, C.tinta, { alinha: 'c' }));
          if (a.fr.sub) Bio.escreve(g, '(' + a.fr.sub + ')', mx, sy + 9 + nomeLs.length * 10, C.cinzaE, { alinha: 'c' });
          if (a.errou > 0) Bio.Arte.selo(g, false, a.casa[0] + fw - 6, a.casa[1] - 6);
        });
        // o paciente na maca (o pé desincha com o soro)
        EA().maca(g, l.pac[0], l.pac[1], l.pac[2], E.estadoPaciente(cen, cen.id === 'cobra' ? { pe: inchaco } : cen.id === 'abelha' ? { braco: inchaco, rosto: inchaco } : {}), t);
        // a área de soltar pisca quando há um frasco na mão
        if (frascos.some((a) => a.pegando) && Math.floor(t * 4) % 2) { const [px, py, , mw, mh] = l.pac; g.globalAlpha = 0.5; Bio.anel(g, px + mw / 2, py + mh / 2, Math.max(mw, mh) / 2 + 4, C.amarelo, 2); g.globalAlpha = 1; }
      },
    };
    return tela;
  };

  /* ================================================================ registro no jogo */
  DL.Minigames = DL.Minigames || {};
  DL.Minigames[ID] = { titulo: 'EMERGÊNCIA!', curso: 'biomedicina', abrir: (jogo) => Bio.abrir(jogo, E.menu()), aberto: () => Bio.aberto() };
  E.abrir = (jogo) => Bio.abrir(jogo, E.menu());
})();
