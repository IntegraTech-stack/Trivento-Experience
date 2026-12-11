/* Trivento Experience — minigame de MEDICINA VETERINÁRIA "Clínica Veterinária" · JANELA E TELAS COMUNS.

   No padrão dos minigames (módulo comum ui-minigame.js, DL.MG): a mesma janela de pixel art da Biomedicina e da
   Engenharia (barra do topo, fundo azul-marinho com pontinhos, fonte, botões, resultado com 3 critérios,
   medalha, nível, figurinhas).

   Telas: início (escolha do modo) → instruções do modo → procedimento (5 etapas, cronômetro) → resultado →
   figurinha → de novo. Ranking: por modo (Pequenos / Grandes) e geral da Veterinária (soma dos dois recordes).
   Os modos ficam em vet-pequenos.js e vet-grandes.js (DL.VetModos); regras e pontuação em vet-logica.js; casos
   e textos clínicos em vet-casos.js; a arte em pixel (cachorro de lado, cavalo, monitor, instrumentos,
   figurinhas) em vet-arte.js (DL.VetArte). NADA de regra, fase ou pontuação mudou: só o visual.

   A TELA DO PROCEDIMENTO: o campo (800 × 500 nas contas dos modos) é desenhado em pixel, 2,5× menor
   (api.px: ajudas de desenho nas coordenadas de sempre); embaixo dele o PACIENTE (o cachorro deitado de lado,
   respirando e reagindo) e o MONITOR cardíaco; à direita o painel da tarefa (o HTML dos modos, desenhado em pixel
   pelo MG.PainelHTML: os mesmos botões e handlers); embaixo, a bandeja de instrumentos (teclas 1–9 e 0).

   As REAÇÕES do paciente (api.reagir): 'leve' (orelha mexe, "?" e um ganido baixinho), 'grave' (arregala os
   olhos, a tela treme, o monitor acelera e apita em vermelho; passa em ~2 s ou no próximo acerto), 'acerto'
   (o rabo abana) e 'fim' (abre os olhos tranquilo, abana o rabo e ganha um curativo estampado).
   Os avisos dos modos já disparam 'leve' (aviso de alerta) e 'acerto' (aviso ok); os modos chamam 'grave'.

   Pontos, recorde e ranking: desafios.js (DL.Desafios / DL.Ranking), como antes.
   Aberto pela mesa cirúrgica da Sala 5 (faculdade-salas.js → DL.Minigame.abrir('vet_pequenos')). */
(function () {
  'use strict';
  const DL = window.DL, V = DL.VetLogica, CASOS = DL.VetCasos, MG = DL.MG;
  const ID_PEQ = 'vet_pequenos';
  const ID_GRA = 'vet_grandes';
  const TITULO = 'Clínica Veterinária';
  const W = 800, H = 500, K = 0.4, FW = W * K, FH = H * K;   // o campo: 320 × 200 pixels de arte
  const MODOS = { pequenos: { id: ID_PEQ, casos: CASOS.PEQUENOS }, grandes: { id: ID_GRA, casos: CASOS.GRANDES } };
  const C = MG.COR, R = MG.R, escreve = MG.escreve, cabe = MG.cabe, ALT = MG.ALT_BARRA, U = MG.U;
  const Px = () => DL.Bio.Px;
  const A = () => DL.VetArte;

  let game = null, aberto = false, modo = null, sessao = null, partida = null, proc = null;
  let ferramenta = null, ferramentasAtuais = [], alerta = { texto: '', ate: 0, tipo: '' };
  let lado = null, painel = null;   // o HTML do painel da tarefa (escondido) e quem o desenha
  // a DIFICULDADE (os dois modos): Fácil · Médio · Difícil. Fácil e Médio: o instrumento certo pisca na bandeja (e,
  // nos Pequenos, o ponto do reparo aparece). No bisturi: Fácil tem um ímã leve para a linha; Difícil tem a
  // profundidade (V.C.CORTE / V.C.RITMO). Fica salva.
  const NIVEIS = [['facil', 'Fácil'], ['medio', 'Médio'], ['dificil', 'Difícil']];
  let nivel = (() => { try { const v = localStorage.getItem('trivento-vet-nivel'); return NIVEIS.some((n) => n[0] === v) ? v : 'medio'; } catch (e) { return 'medio'; } })();
  let fb = null, fbTipo = null, fbUltimo = -9, gesto = null, certa = null;   // o aviso curto perto do cursor, a mãozinha fantasma, o instrumento da etapa

  DL.VetModos = DL.VetModos || {};
  const registro = { titulo: TITULO, curso: 'medvet', abrir: (jogo) => abrir(jogo), aberto: () => aberto };
  DL.Minigames = DL.Minigames || {};
  DL.Minigames[ID_PEQ] = registro;
  DL.Minigames[ID_GRA] = registro;

  /* ================================================================ utilidades */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SONS = { blip: 'clique', chord: 'estrela' };
  const som = (nome) => { try { const f = MG.SOM[SONS[nome] || nome]; if (f) f(); } catch (e) { /* sem som */ } };
  const fmtRelogio = (s) => { const t = Math.max(0, Math.floor(s)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  const fmtS = (t) => (Math.round(t * 10) / 10).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' s';
  // celular: tela pequena. Tablet e computador jogam normalmente.
  const celular = () => Math.min(window.innerWidth, window.innerHeight) < 500 || window.innerWidth < 640;
  const $ = (id) => document.getElementById(id);

  /* ================================================================ figurinhas da Veterinária */
  // a lendária ("Cirurgião de Ouro") só sai com 3 estrelas (PERFEITO!)
  const FIGURINHAS = [
    { id: 'vet_estetoscopio', grupo: 'pequenos', nome: 'Estetoscópio', raridade: 'comum', desenho: 'vet_estetoscopio', frase: 'Escuta o coração e o pulmão: o primeiro passo de todo exame.', quando: 'Conclua uma cirurgia' },
    { id: 'vet_paciente_feliz', grupo: 'pequenos', nome: 'Paciente Feliz', raridade: 'comum', desenho: 'vet_paciente_feliz', frase: 'Cão operado, curativo no lugar e rabo abanando: alta!', quando: 'Opere o cão' },
    { id: 'vet_gatinho', grupo: 'pequenos', nome: 'Gatinho Curado', raridade: 'rara', desenho: 'vet_gatinho', frase: 'Gatos escondem a dor: o veterinário observa cada sinal.', quando: 'Opere o gato' },
    { id: 'vet_bisturi', grupo: 'pequenos', nome: 'Bisturi', raridade: 'rara', desenho: 'vet_bisturi', frase: 'Corte no ritmo certo: nem raso, nem fundo demais.', quando: 'Cirurgia com 2 estrelas ou mais' },
    { id: 'vet_ferradura', grupo: 'grandes', nome: 'Ferradura', raridade: 'comum', desenho: 'vet_ferradura', frase: 'O cavalo saudável come bem, e para isso precisa de dentes em ordem.', quando: 'Conclua um atendimento do cavalo' },
    { id: 'vet_lima', grupo: 'grandes', nome: 'Lima Dental', raridade: 'rara', desenho: 'vet_lima', frase: 'A grosa nivela as pontas dos dentes, uma passada calma de cada vez.', quando: 'Atendimento com 2 estrelas ou mais' },
    { id: 'vet_cavalo', grupo: 'grandes', nome: 'Cavalo Sorridente', raridade: 'rara', desenho: 'vet_cavalo', frase: 'Cavalo calmo é atendimento seguro: para ele e para você.', quando: 'Atenda sem agitar o cavalo' },
    { id: 'vet_ouro', grupo: 'ouro', nome: 'Cirurgião de Ouro', raridade: 'lendaria', desenho: 'vet_ouro', frase: 'Rápido, preciso e com o paciente tranquilo: perfeito!', quando: 'Faça um PERFEITO! (3 estrelas)' },
  ];
  const Figurinhas = MG.Colecao('trivento-figurinhas-vet', FIGURINHAS);
  const figPorId = (id) => FIGURINHAS.find((f) => f.id === id);

  /* ================================================================ o paciente: reações */
  const paciente = { olhos: 'sono', olhosAte: 0, orelha: 0, duvida: 0, rabo: 0, alarme: 0, fim: false, t: 0 };
  function reagir(tipo) {
    const p = paciente;
    if (tipo === 'leve') { p.orelha = 0.7; p.duvida = 1.4; MG.SOM.ganido(); }
    else if (tipo === 'grave') { p.olhos = 'arregalado'; p.olhosAte = 2.2; p.alarme = 2.2; MG.tremer(0.3); MG.SOM.alarme(); }
    else if (tipo === 'acerto') { p.rabo = 0.7; if (p.olhos === 'arregalado') { p.olhos = 'sono'; p.olhosAte = 0; p.alarme = Math.min(p.alarme, 0.3); } }
    else if (tipo === 'fim') { p.fim = true; p.olhos = 'tranquilo'; p.olhosAte = 0; p.alarme = 0; p.rabo = 99; }
  }
  function pacientePasso(dt) {
    const p = paciente;
    p.t += dt;
    p.orelha = Math.max(0, p.orelha - dt); p.duvida = Math.max(0, p.duvida - dt); p.alarme = Math.max(0, p.alarme - dt);
    if (!p.fim) p.rabo = Math.max(0, p.rabo - dt);
    if (p.olhosAte > 0) { p.olhosAte -= dt; if (p.olhosAte <= 0 && !p.fim) p.olhos = 'sono'; }
  }

  /* ================================================================ as ajudas de desenho do campo (api.px) */
  // os modos desenham nas coordenadas de sempre (800 × 500); aqui vira pixel do campo (× 0,4), sem suavizar
  function fazPx(g) {
    const k = (v) => Math.round(v * K);
    const px = {
      g, K,
      R: (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(k(x), k(y), Math.max(1, k(x + w) - k(x)), Math.max(1, k(y + h) - k(y))); },
      ponto: (x, y, c, t) => { g.fillStyle = c; g.fillRect(k(x), k(y), t || 1, t || 1); },
      disco: (x, y, r, c) => MG.disco(g, k(x), k(y), Math.max(1, k(r)), c),
      elipse: (x, y, rx, ry, c) => {
        const cx = k(x), cy = k(y), a = Math.max(1, rx * K), b = Math.max(1, ry * K);
        g.fillStyle = c;
        for (let j = -Math.round(b); j <= Math.round(b); j++) { const w = Math.round(a * Math.sqrt(Math.max(0, 1 - (j * j) / (b * b)))); g.fillRect(cx - w, cy + j, 2 * w + 1, 1); }
      },
      anel: (x, y, r, c, esp) => { const n = Math.max(12, Math.round(r * K * 7)); g.fillStyle = c; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; g.fillRect(Math.round(k(x) + Math.cos(a) * r * K), Math.round(k(y) + Math.sin(a) * r * K), esp || 1, esp || 1); } },
      linha: (x1, y1, x2, y2, c, esp) => {
        let xa = k(x1), ya = k(y1); const xb = k(x2), yb = k(y2), e0 = esp || 1, o = Math.floor((e0 - 1) / 2);
        const dx = Math.abs(xb - xa), dy = -Math.abs(yb - ya), sx = xa < xb ? 1 : -1, sy = ya < yb ? 1 : -1;
        let e = dx + dy;
        g.fillStyle = c;
        for (;;) { g.fillRect(xa - o, ya - o, e0, e0); if (xa === xb && ya === yb) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; xa += sx; } if (e2 <= dx) { e += dx; ya += sy; } }
      },
      tracejado: (x1, y1, x2, y2, c) => {
        const ax = k(x1), ay = k(y1), bx = k(x2), by = k(y2), n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay)));
        g.fillStyle = c;
        for (let i = 0; i <= n; i++) if (i % 5 < 3) g.fillRect(Math.round(ax + ((bx - ax) * i) / n), Math.round(ay + ((by - ay) * i) / n), 1, 1);
      },
      // texto na fonte do jogo, com contorno escuro (para ler em cima do campo)
      texto: (t, x, y, cor, alinha) => escreve(g, MG.limpaTexto(t), k(x), k(y) - 3, cor || C.branco, { alinha: alinha || 'c', contorno: 'rgba(20,16,24,0.85)' }),
      // texto pequeno (a fonte 3 × 5 do jogo), com contorno; maxW (coordenadas de sempre): se não couber, não escreve
      mini: (t, x, y, cor, maxW) => {
        const f = DL.MapaBrasil && DL.MapaBrasil.fonte; if (!f) return;
        const s0 = MG.limpaTexto(t).toUpperCase(), w = f.largura(s0, 0);
        if (maxW != null && w > maxW * K + 2) return;
        const x0 = Math.round(x * K - w / 2), y0 = Math.round(y * K - 2);
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) f.texto(g, s0, x0 + dx, y0 + dy, 'rgba(20,16,24,0.85)', 0);
        f.texto(g, s0, x0, y0, cor || '#ffffff', 0);
      },
      // polígono cheio (pontos nas coordenadas de sempre), preenchido linha a linha, sem suavizar
      poli: (pts, c) => {
        const q = pts.map(([x, y]) => [x * K, y * K]);
        let y0 = Infinity, y1 = -Infinity;
        for (const [, y] of q) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        g.fillStyle = c;
        for (let py = Math.floor(y0); py <= Math.ceil(y1); py++) {
          const xs = [], cy = py + 0.5;
          for (let i = 0; i < q.length; i++) { const [ax, ay] = q[i], [bx, by] = q[(i + 1) % q.length]; if ((ay <= cy && by > cy) || (by <= cy && ay > cy)) xs.push(ax + ((cy - ay) / (by - ay)) * (bx - ax)); }
          xs.sort((a, b) => a - b);
          for (let i = 0; i + 1 < xs.length; i += 2) { const a = Math.round(xs[i]), b = Math.round(xs[i + 1]); if (b > a) g.fillRect(a, py, b - a, 1); }
        }
      },
      contorno: (x, y, w, h, c) => { const a = k(x), b = k(y), w2 = k(x + w) - a, h2 = k(y + h) - b; g.fillStyle = c; g.fillRect(a, b, w2, 1); g.fillRect(a, b + h2 - 1, w2, 1); g.fillRect(a, b, 1, h2); g.fillRect(a + w2 - 1, b, 1, h2); },
    };
    return px;
  }

  // com o bisturi sobre o campo, o cursor do sistema some: a ponta da lâmina desenhada É o ponto do clique
  function cursorSistema(mostra) { const cv = document.getElementById('mgCanvas'); if (cv) cv.style.cursor = mostra ? '' : 'none'; }

  /* ================================================================ abrir e fechar */
  function abrir(jogo) {
    game = jogo || DL.game || null;
    aberto = true;
    MG.abrir(game, telaInicio(), { rotulo: 'Minigame de Medicina Veterinária', placar: 0, base: [480, 540, 330, 370], aoFechar: aoFechar });
  }
  function aoFechar() { pararSessao(); aberto = false; }
  function pararSessao() {
    if (sessao && modo && modo.sair) { try { modo.sair(); } catch (e) { console.warn('[Trivento] vet sair', e); } }
    sessao = null; proc = null;
    if (lado) lado.innerHTML = '';
    cursorSistema(true);
  }
  // durante o procedimento, sair pede confirmação (um cartão, dentro da janela)
  function confirmaSaida(acao) {
    if (!sessao || sessao.terminou) { acao(); return; }
    let sim = false;
    MG.cartao({ titulo: 'SAIR?', texto: 'Abandonar o procedimento? O progresso desta partida será perdido. Toque fora do botão para continuar.', botao: 'Sim, sair', cor: C.vermelhoC }, () => { if (sim) acao(); });
    sim = true;
  }

  /* ================================================================ TELA: início (escolha do modo) */
  function telaInicio() {
    pararSessao();
    if (celular()) return telaCelular();
    const L = () => {
      const cw = Math.floor((U.W - 18) / 2), ch = U.H - ALT - 62;
      return { c: (i) => [6 + i * (cw + 6), ALT + 8, cw, ch], rank: [6, U.H - 28, 120, 22], fig: [132, U.H - 28, 130, 22] };
    };
    const cartao = (chave, i) => {
      const b = new MG.Botao({ rotulo: '', principal: i === 0, r: () => L().c(i), acao: () => MG.ir(telaInstrucoes(chave)) });
      b.draw = function (g, t) {
        const [x, y, w, h] = this.rect(), d = this.apertado ? 1 : 0, c = MODOS[chave].casos;
        MG.caixa(g, x, y + d, w, h - d, C.creme, { sombra: !this.apertado });
        // a capa em pixel (o cachorro na mesa / o cavalo)
        const ah = Math.min(96, h - 70);
        R(g, x + 6, y + 6 + d, w - 12, ah, C.contorno);
        g.save(); g.beginPath(); g.rect(x + 7, y + 7 + d, w - 14, ah - 2); g.clip();
        A().capa(g, chave, x + 7, y + 7 + d, w - 14, ah - 2, t);
        g.restore();
        let yy = y + ah + 12 + d;
        escreve(g, c.titulo, x + 8, yy, C.verdeE); yy += 11;
        escreve(g, cabe(c.subtitulo + (chave === 'pequenos' ? ' · cão ou gato' : ' · cavalo'), w - 16), x + 8, yy, C.cinzaE); yy += 13;
        const rec = DL.Desafios && DL.Desafios.recordeJogo ? DL.Desafios.recordeJogo(MODOS[chave].id) : null;
        const ls = MG.quebra(MG.limpaTexto(c.descricao), w - 16, 1);
        for (const l of ls) { if (yy > y + h - 24) break; escreve(g, l, x + 8, yy, C.tinta); yy += 10; }
        escreve(g, 'até ' + fmtRelogio(c.tempoMax) + ' · 5 etapas' + (rec ? ' · recorde ' + rec.pontos : ''), x + 8, y + h - 14 + d, C.azulE);
        if (b.principal) { const a = 0.25 + 0.25 * Math.sin(t * 5); g.globalAlpha = a; MG.caixa(g, x - 2, y - 2, w + 4, h + 4, 'rgba(255,255,255,0)', { borda: C.branco, sombra: false, luz: 'rgba(0,0,0,0)', escuro: 'rgba(0,0,0,0)' }); g.globalAlpha = 1; }
      };
      return b;
    };
    const rank = new MG.Botao({ rotulo: 'Ranking', icone: 'estrela', cor: C.amarelo, r: () => L().rank, acao: () => MG.ir(telaRanking('pequenos')) });
    const fig = new MG.Botao({ rotulo: 'Figurinhas', icone: 'livro', cor: C.azulC, r: () => L().fig, acao: () => MG.ir(telaAlbum()) });
    return {
      titulo: [TITULO + ' · Escolha o atendimento', TITULO],
      botoes: [cartao('pequenos', 0), cartao('grandes', 1), rank, fig],
      update() { fig.rotulo = 'Figurinhas ' + Figurinhas.total() + '/' + FIGURINHAS.length; },
      draw(g, t) {
        MG.fundoFesta(g, t * 0.4, U.W, U.H);
        escreve(g, 'Conteúdo educativo, revisado pelo curso.', U.W - 8, U.H - 21, C.cremeE, { alinha: 'd' });
      },
    };
  }
  function telaCelular() {
    const sair = new MG.Botao({ rotulo: 'Voltar à sala', icone: 'voltar', cor: C.amarelo, principal: true, r: () => [Math.round(U.W / 2 - 60), U.H - 40, 120, 24], acao: () => MG.fechar() });
    return {
      titulo: TITULO, botoes: [sair],
      draw(g, t) {
        MG.fundoFesta(g, t * 0.4, U.W, U.H);
        const w = U.W - 24, x = 12, y = ALT + 16, h = U.H - ALT - 70;
        MG.caixa(g, x, y, w, h, C.creme);
        A().capa(g, 'pequenos', x + 8, y + 8, w - 16, 70, t);
        let yy = y + 86;
        escreve(g, 'Use um computador ou tablet', x + w / 2, yy, C.verdeE, { alinha: 'c' }); yy += 16;
        MG.paragrafo(g, 'A Clínica Veterinária precisa de uma tela maior para os instrumentos e o campo cirúrgico. Abra o jogo num computador ou tablet para jogar.', x + 10, yy, w - 20, C.tinta);
      },
    };
  }

  /* ================================================================ TELA: instruções do modo */
  function telaInstrucoes(chave) {
    pararSessao();
    const c = MODOS[chave].casos, etapas = V.C[chave === 'pequenos' ? 'PEQUENOS' : 'GRANDES'];
    const comecar = new MG.Botao({ rotulo: 'Começar', icone: 'play', cor: C.verdeC, principal: true, pulsa: true, r: () => [U.W - 136, U.H - 30, 130, 24], acao: () => MG.ir(telaCaso(chave)) });
    const trocar = new MG.Botao({ rotulo: 'Trocar de modo', icone: 'voltar', cor: C.cinzaC, r: () => [U.W - 276, U.H - 30, 134, 24], acao: () => MG.ir(telaInicio()) });
    const bNivel = NIVEIS.map(([id, nome], i) => new MG.Botao({ rotulo: nome, r: () => [6 + i * 70, U.H - 30, 66, 24], acao: () => { nivel = id; try { localStorage.setItem('trivento-vet-nivel', id); } catch (e) { /* tudo bem */ } } }));
    return {
      titulo: [c.titulo + ' · Como jogar', c.titulo],
      botoes: bNivel.concat([trocar, comecar]),
      update() { bNivel.forEach((b, i) => { b.cor = NIVEIS[i][0] === nivel ? C.amarelo : C.creme; }); },
      draw(g, t) {
        MG.fundoFesta(g, t * 0.4, U.W, U.H);
        const x = 6, y = ALT + 7, w = U.W - 12, h = U.H - ALT - 44;
        MG.caixa(g, x, y, w, h, C.creme);
        const aw = Math.round(w * 0.4), ah = Math.min(h - 16, 150);
        R(g, x + 8, y + 8, aw, ah, C.contorno);
        g.save(); g.beginPath(); g.rect(x + 9, y + 9, aw - 2, ah - 2); g.clip(); A().capa(g, chave, x + 9, y + 9, aw - 2, ah - 2, t); g.restore();
        const tx = x + aw + 16, tw = w - aw - 24;
        let yy = y + 9;
        escreve(g, c.subtitulo.toUpperCase(), tx, yy, C.cinzaE); yy += 12;
        escreve(g, c.titulo + ': como jogar', tx, yy, C.verdeE); yy += 14;
        etapas.forEach((e, i) => { MG.disco(g, tx + 5, yy + 3, 5, C.contorno); MG.disco(g, tx + 5, yy + 3, 4, C.verde); escreve(g, String(i + 1), tx + 5, yy, C.branco, { alinha: 'c' }); escreve(g, e.nome, tx + 14, yy, C.tinta); yy += 12; });
        yy += 3;
        for (const s0 of c.instrucoes) { const ls = MG.quebra(MG.limpaTexto(s0), tw - 10, 1); if (yy + ls.length * 10 > y + h - 18) break; escreve(g, '·', tx, yy, C.cinzaE); ls.forEach((l, i) => escreve(g, l, tx + 8, yy + i * 10, '#4d4256')); yy += ls.length * 10 + 3; }
        MG.icone(g, 'relogio', x + 8, y + h - 18);
        escreve(g, 'Tempo máximo ' + fmtRelogio(c.tempoMax) + '. O cronômetro começa ao tocar em Começar.', x + 24, y + h - 15, C.azulE);
      },
    };
  }

  /* ================================================================ TELA: o CASO CLÍNICO (antes da etapa 1) */
  // o cartão do paciente, nos dois modos: o sprite (o mesmo do painel de baixo) e, uma linha cada, a espécie, o peso
  // e o que aconteceu; depois, numa frase, o que vamos fazer. "Trocar paciente" e "Começar".
  const CASO_CURTO = {
    cao: { aconteceu: 'Atropelado: sangra por dentro (baço).', fazer: 'Abrir a barriga, fechar o vaso do baço que sangra e costurar.' },
    gato: { aconteceu: 'Engoliu um anzol: furo no intestino.', fazer: 'Abrir a barriga, costurar o furinho do intestino e fechar.' },
    trovao: { aconteceu: 'Derruba comida e perdeu peso.', fazer: 'Examinar a boca, limpar, limar as pontas e tratar a ferida.' },
    perola: { aconteceu: 'Mastiga devagar e tem mau hálito.', fazer: 'Examinar a boca, limpar, limar as pontas e tratar a cárie.' },
  };
  function telaCaso(chave, pid) {
    const grandes = chave === 'grandes', P0 = grandes ? CASOS.GRANDES : CASOS.PEQUENOS, lista = grandes ? P0.cavalos : P0.pacientes, ids = Object.keys(lista);
    let atual = pid && lista[pid] ? pid : ids[0];
    const L = () => { const w = Math.min(U.W - 24, 430), h = Math.min(U.H - ALT - 20, 230); return { x: Math.round((U.W - w) / 2), y: ALT + Math.round((U.H - ALT - h) / 2), w, h }; };
    const comecar = new MG.Botao({ rotulo: 'Começar', icone: 'play', cor: C.verdeC, principal: true, pulsa: true, r: () => { const o = L(); return [o.x + o.w - 120, o.y + o.h - 30, 110, 22]; }, acao: () => comecarJogo(chave, atual) });
    const trocarP = new MG.Botao({ rotulo: 'Trocar paciente', cor: C.creme, r: () => { const o = L(); return [o.x + 10, o.y + o.h - 30, 120, 22]; }, acao: () => { atual = ids[(ids.indexOf(atual) + 1) % ids.length]; } });
    return {
      titulo: ['Caso clínico · ' + P0.titulo, 'Caso clínico'], botoes: [trocarP, comecar],
      draw(g, t) {
        MG.fundoFesta(g, t * 0.4, U.W, U.H);
        const o = L(), c = lista[atual], curto = CASO_CURTO[atual] || {};
        MG.caixa(g, o.x, o.y, o.w, o.h, C.creme);
        R(g, o.x + 2, o.y + 2, o.w - 4, 3, C.verde);
        escreve(g, 'CASO CLÍNICO', o.x + 10, o.y + 10, C.cinzaE);
        escreve(g, 'Dificuldade: ' + NIVEIS.find((n) => n[0] === nivel)[1], o.x + o.w - 10, o.y + 10, C.azulE, { alinha: 'd' });
        // a "foto": o paciente de lado (o mesmo sprite do painel), numa moldura
        const fw = Math.min(190, Math.round(o.w * 0.45)), fh = 96, fx = o.x + 10, fy = o.y + 24;
        R(g, fx, fy, fw, fh, C.contorno); R(g, fx + 1, fy + 1, fw - 2, fh - 2, grandes ? '#3d6a35' : '#1c3a33');
        g.globalAlpha = 0.18; MG.disco(g, fx + fw / 2, fy + fh / 2, 40, '#fff6c8'); g.globalAlpha = 1;
        const e = { olhos: 'tranquilo', orelha: 0, rabo: Math.floor(t) % 3 === 0 ? 1 : 0, resp: Math.floor(t * 1.2) % 3, fim: false, ferida: 0, t };
        const spr = grandes ? A().cavalo(e, c) : A().lado(e, atual === 'gato' ? 'gato' : 'cao');
        const k = Math.max(1, Math.min(2, Math.floor((fw - 8) / spr.width)));
        g.imageSmoothingEnabled = false;
        g.drawImage(spr, Math.round(fx + (fw - spr.width * k) / 2), Math.round(fy + (fh - spr.height * k) / 2 + (grandes ? 6 : 0)), spr.width * k, spr.height * k);
        // os dados: uma linha cada
        const tx = fx + fw + 12, tw = o.x + o.w - 10 - tx;
        let y = fy;
        escreve(g, c.nome, tx, y, C.verdeE, { esc: 2 }); y += 22;
        const linha = (rot, val) => {
          escreve(g, rot, tx, y, C.cinzaE); y += 10;
          MG.quebra(MG.limpaTexto(val), tw, 1).slice(0, 2).forEach((l) => { escreve(g, l, tx, y, C.tinta); y += 10; });
          y += 3;
        };
        linha('Espécie', (grandes ? 'Cavalo' : c.especie) + ' · ' + c.raca);
        linha('Peso', c.peso);
        linha('O que aconteceu', curto.aconteceu || c.queixa.split(/\.\s/)[0] + '.');
        // o que vamos fazer, numa frase
        const py = fy + fh + 10;
        escreve(g, 'O que vamos fazer:', o.x + 10, py, C.cinzaE);
        MG.quebra(MG.limpaTexto(curto.fazer || c.procedimento || ''), o.w - 20, 1).slice(0, 2).forEach((l, i) => escreve(g, l, o.x + 10, py + 12 + i * 10, C.tinta));
      },
    };
  }

  /* ================================================================ TELA: o procedimento */
  function comecarJogo(chave, pid) {
    pararSessao();
    if (celular()) { MG.ir(telaCelular()); return; }
    modo = DL.VetModos[chave];
    const m = MODOS[chave], c = m.casos;
    if (!lado) { lado = document.createElement('div'); lado.id = 'vetLado'; lado.className = 'vet-lado-oculto'; lado.hidden = true; document.body.appendChild(lado); painel = MG.PainelHTML(lado); }
    lado.innerHTML = '';
    ferramenta = null; ferramentasAtuais = []; alerta = { texto: '', ate: 0, tipo: '' };
    Object.assign(paciente, { olhos: 'sono', olhosAte: 0, orelha: 0, duvida: 0, rabo: 0, alarme: 0, fim: false });
    const cron = V.criarCronometro(c.tempoMax);
    partida = DL.Desafios ? DL.Desafios.iniciarMinigame(m.id) : Promise.resolve(null);
    sessao = { chave, cron, terminou: false, id: m.id, graves: 0 };
    fb = null; fbUltimo = -9; gesto = null; certa = null;
    modo.iniciar(api, sessao);
    if (pid && modo.escolher) modo.escolher(pid);   // (o paciente já foi visto no caso clínico)
    cron.iniciar();
    MG.ir(telaJogo(chave));
  }

  function telaJogo(chave) {
    const c = MODOS[chave].casos;
    // o layout: campo à esquerda, paciente + monitor embaixo dele, painel à direita, bandeja embaixo de tudo
    function L() {
      const fx = 6, fy = ALT + 5, px = fx + FW + 6, pw = U.W - px - 6, by = U.H - 34;
      return { campo: [fx, fy, FW, FH], paciente: [fx, fy + FH + 4, 206, by - (fy + FH + 4) - 4], monitor: [fx + 210, fy + FH + 4, FW - 210, by - (fy + FH + 4) - 4], painel: [px, fy, pw, by - fy - 4], bandeja: [6, by, U.W - 12, 31] };
    }
    const botoesFerr = () => ferramentasAtuais.map((id, i) => {
      const n = ferramentasAtuais.length;
      const b = new MG.Botao({ rotulo: '', r: () => { const [x, y, w, h] = L().bandeja, bw = Math.floor((w - (n - 1) * 2) / n); return [x + i * (bw + 2), y, bw, h]; }, acao: () => api.escolher(id), semClique: true });
      b.draw = function (g) {
        const [x, y, w, h] = this.rect(), d = this.apertado ? 1 : 0, on = id === ferramenta, ok = !(sessao && sessao.terminou);
        const pisca = !on && ok && id === certa && nivel !== 'dificil' && Math.floor(MG.t() * 1.6) % 2;
        MG.caixa(g, x, y + d, w, h - d, on ? C.amarelo : pisca ? C.verdeC : ok ? C.creme : '#cfc6b6', { sombra: !this.apertado });
        A().instrumento(g, id, x + Math.round(w / 2) - 6, y + 2 + d);
        const f = DL.MapaBrasil && DL.MapaBrasil.fonte;
        if (!f) return;
        f.texto(g, String((i + 1) % 10), x + 3, y + 3 + d, '#8a7d5a', 0);
        // o nome INTEIRO, na fonte pequena do jogo, em até 2 linhas (sem "…")
        const ls = linhasNome(f, (CASOS.INSTRUMENTOS[id] ? CASOS.INSTRUMENTOS[id].nome : id).toUpperCase(), w - 2), y0 = y + (ls.length > 1 ? 16 : 19) + d;
        ls.forEach((l, k) => textoMini(f, g, l, Math.round(x + (w - larguraMini(f, l)) / 2), y0 + k * 6, on ? C.tinta : '#4d4256'));
      };
      return b;
    });
    let bFerr = null, ferrChave = '', segura = false;
    const menu = new MG.Botao({ rotulo: 'Sair do procedimento', r: [0, 0, 0, 0], visivel: false });
    return {
      titulo: () => { const e = proc && proc.atual, i = proc ? proc.indice + 1 : 1; return [c.titulo + ' · Etapa ' + Math.min(5, i) + '/5' + (e ? ' · ' + e.nome : ''), c.titulo + ' · Etapa ' + Math.min(5, i) + '/5', c.titulo]; },
      get botoes() {
        const ch = ferramentasAtuais.join(',') + '|' + U.W;
        if (ch !== ferrChave) { ferrChave = ch; bFerr = botoesFerr(); }
        return bFerr.concat([menu]);
      },
      update(dt) {
        if (!sessao) return;
        if (!sessao.terminou) { sessao.cron.tick(dt); if (sessao.cron.esgotado) modo.tempoEsgotado(); }
        if (!sessao) return;
        modo.quadro(dt, MG.t());
        pacientePasso(dt);
        const h = modo.hud();
        MG.placar.valor = h.pontos;
        // o bipe do monitor no ritmo do coração (mais rápido e agudo no alarme)
        const fc = fcAtual();
        sessao.batida = (sessao.batida || 0) + dt * fc / 60;
        if (sessao.batida >= 1) { sessao.batida -= 1; if (paciente.alarme > 0) MG.SOM.alarme(); else if (!sessao.terminou) MG.SOM.bipe(); }
      },
      draw(g, t) {
        Px().dither(g, 0, 0, U.W, U.H, '#24304e', '#202a45');
        const Lo = L();
        if (!sessao) return;
        // o campo
        const [fx, fy] = Lo.campo;
        R(g, fx - 2, fy - 2, FW + 4, FH + 4, C.contorno);
        g.save(); g.translate(fx, fy); g.beginPath(); g.rect(0, 0, FW, FH); g.clip();
        modo.desenhar(g, t, fazPx(g));
        desenharAlerta(g, t);
        desenharGesto(g, t);
        desenharFeedback(g, t);
        g.restore();
        // o paciente (de lado) e o monitor
        caixaEscura(g, Lo.paciente); A().paciente(g, chave, Lo.paciente, paciente, sessao, t, modo.estado && modo.estado());
        caixaEscura(g, Lo.monitor); A().monitor(g, Lo.monitor, { fc: fcAtual(), alarme: paciente.alarme > 0, medidor: modo.hud().medidor, t, fim: sessao.terminou });
        // o painel da tarefa (cabeçalho com o relógio e as etapas + o HTML do modo)
        const [px, py, pw, ph] = Lo.painel;
        MG.caixa(g, px, py, pw, ph, C.creme);
        cabecalhoPainel(g, px + 5, py + 5, pw - 10, t);
        painel.draw(g, px + 5, py + 26, pw - 8, ph - 31, t);
      },
      toque(tipo, x, y) {
        if (!sessao) return;
        const Lo = L();
        if (tipo === 'down' && painel.toque('down', x, y)) { segura = 'painel'; return; }
        if (segura === 'painel') { painel.toque(tipo, x, y); if (tipo === 'up' || tipo === 'cancel') segura = false; return; }
        const [fx, fy] = Lo.campo, noCampo = MG.dentro(x, y, Lo.campo);
        const p = { x: (x - fx) / K, y: (y - fy) / K, t: performance.now() / 1000 };
        if (sessao.terminou) { cursorSistema(true); return; }
        if (tipo === 'hover' || tipo === 'move' || tipo === 'down') cursorSistema(!((noCampo || segura === 'campo') && ferramenta === 'bisturi'));
        if (tipo === 'down') { if (!noCampo) return; segura = 'campo'; modo.ponteiro('down', p); return; }
        if (tipo === 'move') { if (segura === 'campo') modo.ponteiro('move', p); return; }
        if (tipo === 'hover') { if (noCampo) modo.ponteiro('hover', p); else modo.ponteiro('leave', null); return; }
        if (tipo === 'up' || tipo === 'cancel') { if (segura === 'campo') modo.ponteiro('up', p); segura = false; }
      },
      roda(dy, x, y) { if (MG.dentro(x, y, L().painel)) return painel.roda(dy); return false; },
      tecla(ev) {
        if (!sessao || sessao.terminou) return false;
        if (ev.key === 'Escape') return false;
        const n = parseInt(ev.key, 10), idx = n === 0 ? 9 : n - 1;
        if (n >= 0 && n <= 9 && ferramentasAtuais[idx]) { api.escolher(ferramentasAtuais[idx]); return true; }
        if (modo.tecla && modo.tecla(ev)) return true;
        if (ev.key === 'Enter' && !ev.repeat) { const b = painel.principal(); if (b) { MG.SOM.clique(); b.click(); return true; } }
        return false;
      },
      sair() { /* (a sessão só para ao trocar de tela de propósito: pararSessao) */ },
    };
  }
  // o nome inteiro do instrumento em até 2 linhas: quebra nas palavras; palavra grande demais quebra no hífen
  // ("PORTA-" / "AGULHA") ou, se não houver, com hífen no ponto que couber ("ANTISSÉP-" / "TICO")
  // a fonte pequena não tem "%": ele é desenhado aqui (3 × 5)
  const larguraMini = (f, s0) => s0.split('%').reduce((a, p0, i) => a + f.largura(p0, 0) + (i ? 4 : 0), 0);
  function textoMini(f, g, s0, x, y, cor) {
    s0.split('%').forEach((p0, i) => {
      if (i) { g.fillStyle = cor; for (const [a, b] of [[0, 0], [2, 0], [2, 1], [1, 2], [0, 3], [0, 4], [2, 4]]) g.fillRect(x + a, y + b, 1, 1); x += 4; }
      if (p0) { f.texto(g, p0, x, y, cor, 0); x += f.largura(p0, 0) + 1; }
    });
  }
  function linhasNome(f, nome, w) {
    const cabeL = (s0, folga) => larguraMini(f, s0) <= w - (folga || 0);
    const partes = [];
    for (const p0 of nome.split(' ')) {
      if (cabeL(p0)) { partes.push(p0); continue; }
      const h = p0.indexOf('-');
      if (h > 0 && cabeL(p0.slice(0, h + 1)) && cabeL(p0.slice(h + 1))) { partes.push(p0.slice(0, h + 1), p0.slice(h + 1)); continue; }
      let k = p0.length - 1;
      while (k > 2 && !cabeL(p0.slice(0, k) + '-')) k--;
      partes.push(p0.slice(0, k) + '-', p0.slice(k));
    }
    const ls = [];
    for (const p0 of partes) { const ult = ls[ls.length - 1]; if (ult != null && !ult.endsWith('-') && cabeL(ult + ' ' + p0, 6)) ls[ls.length - 1] = ult + ' ' + p0; else ls.push(p0); }
    return ls.length > 2 ? [ls[0], ls.slice(1).join(' ')] : ls;
  }
  function caixaEscura(g, r) { const [x, y, w, h] = r; R(g, x - 1, y - 1, w + 2, h + 2, C.contorno); R(g, x, y, w, h, '#16212e'); R(g, x, y, w, 1, '#2c3a4c'); }
  function fcAtual() {
    const s = modo && modo.estado && modo.estado();
    let base = 110;
    if (s && s.caso && s.caso.sinais && s.caso.sinais[0]) base = parseInt(s.caso.sinais[0].valor, 10) || base;
    const med = modo && sessao ? modo.hud().medidor : null;
    const est = med ? (sessao.chave === 'pequenos' ? med.valor : 100 - med.valor) : 100;
    return Math.round(base * (sessao && sessao.chave === 'grandes' ? 0.4 : 1) + (100 - est) * 0.5 + (paciente.alarme > 0 ? 50 : 0));
  }
  function cabecalhoPainel(g, x, y, w, t) {
    // o relógio (vermelho nos últimos 30 s) e as 5 etapas em bolinhas
    const cr = sessao.cron, urg = cr.restante <= 30 && Math.floor(t * 3) % 2;
    MG.icone(g, 'relogio', x, y);
    escreve(g, fmtRelogio(cr.tempo) + ' / ' + fmtRelogio(cr.tempo + cr.restante), x + 15, y + 3, urg ? C.vermelhoE : C.tinta);
    if (!proc) return;
    const n = proc.etapas.length, cw = 12, ex = x + w - n * cw + 6;
    proc.etapas.forEach((e, i) => {
      const st = proc.estado(e.id), cx = ex + i * cw, cy = y + 6;
      MG.disco(g, cx, cy, 5, C.contorno);
      MG.disco(g, cx, cy, 4, st === 'concluida' ? C.verde : st === 'atual' ? C.amarelo : '#9c94a6');
      if (st === 'concluida') { R(g, cx - 2, cy, 1, 1, C.branco); R(g, cx - 1, cy + 1, 1, 1, C.branco); R(g, cx, cy, 1, 1, C.branco); R(g, cx + 1, cy - 1, 1, 1, C.branco); R(g, cx + 2, cy - 2, 1, 1, C.branco); }
      else escreve(g, String(i + 1), cx + 1, cy - 3, st === 'atual' ? C.tinta : C.cremeE, { alinha: 'c' });
    });
    R(g, x, y + 16, w, 1, C.cremeE);
  }
  function desenharAlerta(g, t) {
    const on = alerta.texto && performance.now() < alerta.ate;
    if (!on) return;
    const cor = alerta.tipo === 'ok' ? C.verdeC : alerta.tipo === 'alerta' ? C.vermelhoC : C.creme;
    const ls = MG.quebra(MG.limpaTexto(alerta.texto), FW - 24, 1).slice(0, 3), h = ls.length * 10 + 8, y = FH - h - 4;
    MG.caixa(g, 6, y, FW - 12, h, cor, { sombra: false });
    ls.forEach((l, i) => escreve(g, l, FW / 2, y + 4 + i * 10, C.tinta, { alinha: 'c' }));
    void t;
  }

  // o aviso curto perto do cursor ("Boa!", "Mais firme", "Fora da linha"), subindo devagar e sumindo
  function desenharFeedback(g, t) {
    if (!fb) return;
    const k = (MG.t() - fb.t0) / 1.3;
    if (k >= 1) { fb = null; return; }
    const cor = fb.tipo === 'ok' ? '#9ee6a6' : fb.tipo === 'aviso' ? '#ffd23a' : '#ff8a7a';
    g.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
    // (sempre inteiro dentro do campo)
    const tw = MG.larg(fb.texto, 1), fx0 = Math.max(3, Math.min(FW - tw - 3, Math.round(fb.x * K) + 14)), fy0 = Math.max(3, Math.round(fb.y * K) - 18 - Math.round(k * 8));
    escreve(g, fb.texto, fx0, fy0, cor, { contorno: C.contorno });
    g.globalAlpha = 1;
    void t;
  }
  // a mãozinha fantasma: mostra o movimento da etapa uma vez (desliza pelos pontos) e some
  function desenharGesto(g, t) {
    if (!gesto || !DL.Bio || !DL.Bio.Arte) return;
    const k = (MG.t() - gesto.t0) / gesto.dur;
    if (k >= 1.15) { gesto = null; return; }
    const pts = gesto.pts, kk = Math.max(0, Math.min(1, k)), n = pts.length - 1, f = kk * n, i = Math.min(n - 1, Math.floor(f)), u = n ? f - i : 0;
    const a = pts[Math.max(0, i)], b = pts[Math.min(n, i + 1)] || a, x = (a[0] + (b[0] - a[0]) * u) * K, y = (a[1] + (b[1] - a[1]) * u) * K;
    // o rastro e a mão (semi-transparente: é só uma demonstração)
    g.globalAlpha = 0.55;
    for (let j = 0; j <= i; j++) { const p = pts[j], q = j < i ? pts[j + 1] : [x / K, y / K]; const m = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) * K / 3)); for (let s0 = 0; s0 <= m; s0++) R(g, (p[0] + (q[0] - p[0]) * s0 / m) * K, (p[1] + (q[1] - p[1]) * s0 / m) * K, 1, 1, '#ffffff'); }
    g.globalAlpha = k > 1 ? Math.max(0, 1 - (k - 1) / 0.15) : 0.9;
    DL.Bio.Arte.mao(g, Math.round(x) - 2, Math.round(y) + 1);
    g.globalAlpha = 1;
    void t;
  }

  /* ---------------- api entregue aos modos (os mesmos nomes de antes) ---------------- */
  const api = {
    W, H, esc, som, fmtS, fmtRelogio, CASOS, V, K,
    // a dificuldade
    get nivel() { return nivel; },
    // quantas unidades do campo (800 × 500) cabem num pixel da TELA (para as tolerâncias "em px" do bisturi)
    unidadesPorPx() { const cv = document.getElementById('mgCanvas'), r = cv && cv.getBoundingClientRect(); return r && r.width ? U.W / (r.width * K) : 1.25; },
    // o aviso curto perto do cursor: tipo 'ok' (verde), 'aviso' (amarelo), 'erro' (vermelho). No máximo 1 a cada 2 s
    // (um erro pode tomar o lugar de um aviso que ainda está na tela: continua sendo um só)
    feedback(texto, tipo, p) {
      const agora = MG.t();
      if (!p || (agora - fbUltimo < 2 && !(tipo === 'erro' && fbTipo !== 'erro'))) return false;
      fbUltimo = agora; fbTipo = tipo; fb = { texto, tipo, x: p.x, y: p.y, t0: agora };
      return true;
    },
    // a mãozinha fantasma mostrando o movimento (pontos nas coordenadas de sempre)
    gesto(pts, dur) { if (pts && pts.length) gesto = { pts, dur: dur || 1.4, t0: MG.t() }; },
    // o instrumento certo da etapa (pisca na bandeja no Fácil e no Médio)
    certa(id) { certa = id || null; },
    get ferramenta() { return ferramenta; },
    get tempo() { return sessao ? sessao.cron.tempo : 0; },
    // a bandeja de instrumentos: ids de CASOS.INSTRUMENTOS (teclas 1–9 e 0)
    ferramentas(ids, selecionada) {
      ferramentasAtuais = ids || [];
      if (!ferramentasAtuais.includes(ferramenta)) ferramenta = selecionada || null;
    },
    escolher(id) {
      if (!ferramentasAtuais.includes(id) || !sessao || sessao.terminou) return;
      ferramenta = id;
      MG.SOM.seleciona();
      if (modo.ferramentaEscolhida) modo.ferramentaEscolhida(id);
    },
    // o painel da tarefa: o modo manda o HTML (com os handlers dele); aqui ele é desenhado em pixel
    lado(html) {
      if (!lado) return null;
      const antes = lado.firstElementChild && lado.firstElementChild.textContent;
      lado.innerHTML = html;
      if (painel && antes !== (lado.firstElementChild && lado.firstElementChild.textContent)) painel.topo();
      return lado;
    },
    $: (id) => $(id),
    aviso(texto, tipo, segundos) {
      alerta = { texto, tipo: tipo || 'info', ate: performance.now() + (segundos || 2.4) * 1000 };
      if (tipo === 'alerta') reagir('leve'); else if (tipo === 'ok') reagir('acerto');
    },
    // erro grave (corte fundo, vaso atingido, contaminação, cavalo agitado): o paciente se assusta
    reagir(tipo) { if (tipo === 'grave' && sessao) sessao.graves++; reagir(tipo); },
    etapas(p) { proc = p; },
    // fim do procedimento: para o cronômetro e mostra o resultado
    fim(final, extra) {
      if (!sessao || sessao.terminou) return;
      sessao.terminou = true;
      sessao.cron.parar();
      if (final.falhou) { MG.SOM.derrota(); MG.banner('INTERROMPIDO', C.vermelho, 2.2); }
      else { reagir('fim'); MG.SOM.vitoria(); setTimeout(() => { if (aberto) MG.SOM.latido(); }, 500); MG.banner('CONCLUÍDO!', C.verde, 1.6); }
      const s = sessao;
      setTimeout(() => { if (sessao === s && aberto) MG.ir(telaResultado(final, s)); }, final.falhou ? 2600 : 2200);
      void extra;
    },
  };

  /* ================================================================ TELA: resultado (3 critérios, medalha, figurinha) */
  function telaResultado(final, s) {
    const chave = s.chave, m = MODOS[chave], c = m.casos, est0 = modo.estado ? modo.estado() : null;
    const concluidas = final.etapas.filter((e) => e.concluida).length;
    const rapido = !final.falhou && final.tempo <= c.tempoBom;
    const tranquilo = chave === 'pequenos' ? !s.graves && !(est0 && est0.contaminacoes) : !s.graves && !(est0 && est0.cavalo && est0.cavalo.episodios);
    const linhas = [
      { icone: 'coracao', nome: chave === 'pequenos' ? 'Cirurgia concluída' : 'Atendimento concluído', valor: concluidas + '/5', ok: !final.falhou },
      { icone: 'relogio', nome: 'Velocidade', valor: MG.minSeg(final.tempo * 1000), ok: rapido },
      { icone: 'estrela', nome: chave === 'pequenos' ? 'Paciente tranquilo' : 'Cavalo calmo', valor: tranquilo ? 'perfeito!' : (s.graves || 1) + ((s.graves || 1) === 1 ? ' susto' : ' sustos'), ok: tranquilo },
    ];
    const est = final.falhou ? 1 : 1 + (rapido ? 1 : 0) + (tranquilo ? 1 : 0);
    // o melhor deste modo (para o "RECORDE!" e o nível) e o resultado salvo do mesmo jeito para todos
    const antes = MG.melhor(m.id), nivelAntes = MG.nivel();
    const recorde = !final.falhou && (!antes || final.total > antes.xp);
    MG.salvaResultado({ minigame: m.id, fase: 0, tempo_ms: final.tempo * 1000, estrelas: final.falhou ? 0 : est, xp: final.total });
    if (!final.falhou) MG.gravaMelhor(m.id, { estrelas: est, xp: final.total, tempo_ms: final.tempo * 1000 });
    // a figurinha: a primeira nova que ele merece (a de ouro só com 3 estrelas)
    let figura = null, nova = false;
    if (!final.falhou) {
      const cands = chave === 'pequenos'
        ? [est === 3 && 'vet_ouro', est0 && est0.chaveCaso === 'gato' ? 'vet_gatinho' : 'vet_paciente_feliz', est >= 2 && 'vet_bisturi', 'vet_estetoscopio']
        : [est === 3 && 'vet_ouro', tranquilo && 'vet_cavalo', est >= 2 && 'vet_lima', 'vet_ferradura'];
      const lista = cands.filter(Boolean);
      const id = lista.find((x) => !Figurinhas.tem(x)) || lista[0];
      figura = figPorId(id); nova = Figurinhas.ganha(id);
    }
    const rodape = [{ texto: c.titulo + ' · ' + final.total + ' pts · ' + (final.falhou ? 'fora do ranking' : recorde ? 'RECORDE!' : 'recorde ' + antes.xp), cor: recorde ? Px().c('h') : C.tinta, ponto: chave === 'pequenos' ? C.verde : C.laranja }];
    const avisos = [{ texto: 'Etapas ' + final.somaEtapas + ' + tempo ' + final.bonus + ' - penalidades ' + final.penalidade + ' · ' + fmtS(final.tempo), cor: C.cinzaE }];
    if (final.falhou) avisos.push({ texto: MG.limpaTexto(final.motivo), cor: C.vermelhoE });
    const salvo = { texto: final.valeRanking ? 'Salvando sua pontuação…' : 'Procedimento interrompido: não entra no ranking.', cor: C.azulE };
    avisos.push(salvo);
    if (!Figurinhas.tem('vet_ouro') && est < 3 && !final.falhou) avisos.push({ texto: 'Figurinha LENDÁRIA: só no PERFEITO! (3 estrelas)', cor: Px().c('e') });
    // o ranking (o mesmo de antes): grava e conta o que aconteceu
    if (final.valeRanking && DL.Desafios) {
      Promise.resolve().then(() => DL.Desafios.registrarMinigame(m.id, final.total, partida, final.tempo)).then((res) => {
        if (res && res.motivo === 'recorde') { salvo.texto = 'Novo recorde! +' + res.ganho + ' pontos no ranking geral (tecla R).'; if (game && game.toast) game.toast('+' + res.ganho + ' pts · Medicina Veterinária', 'ok'); }
        else if (res && res.motivo === 'sem-recorde') { const rj = res.recordeJogo; salvo.texto = res.melhorouJogo ? 'Novo recorde no ranking deste modo!' : rj ? 'Seu recorde continua ' + rj.pontos + ' pontos.' : 'Pontuação registrada.'; }
        else if (res && res.motivo === 'sem-perfil') salvo.texto = 'Sem cadastro, a pontuação não entra no ranking (tecla R: Cadastrar).';
        else salvo.texto = 'Sem conexão com o servidor: a pontuação não foi registrada.';
      }).catch((e) => { console.warn('[Trivento] registrar ' + m.id, e); salvo.texto = 'Sem conexão: a pontuação não foi registrada.'; });
    } else if (final.valeRanking) salvo.texto = 'Pontuação registrada neste aparelho.';
    pararSessao();
    const depois = () => [
      { rotulo: 'Jogar de novo', icone: 'play', principal: true, acao: () => MG.ir(telaInstrucoes(chave)) },
      { rotulo: 'Trocar de modo', icone: 'voltar', acao: () => MG.ir(telaInicio()) },
    ];
    return MG.telaResultado({ titulo: ['Resultado · ' + c.titulo, 'Resultado'], linhas, estrelas: est, rodape, avisos, ganho: final.total, unidade: 'pts', placarAntes: 0,
      nivelAntes, nivelDepois: MG.nivel(),
      continuar: () => MG.ir(figura ? MG.telaFigurinha({ figura, nova, botoes: depois() }) : telaInicio()) });
  }

  /* ================================================================ TELA: ranking (a tela comum do módulo) */
  function telaRanking(aba) {
    const lista = (id) => (DL.Ranking && DL.Ranking.listarMinigame ? DL.Ranking.listarMinigame(id) : Promise.resolve([]));
    return MG.telaRanking({ titulo: 'Ranking · ' + TITULO, aba, rotuloVoltar: 'Escolher modo', voltar: () => MG.ir(telaInicio()), fmtTempo: fmtS,
      abas: [
        { id: 'pequenos', nome: 'Pequenos', desc: 'Melhor partida de cada jogador na cirurgia. Empate: menor tempo.', carregar: () => lista(ID_PEQ).then((l) => V.ordenarRanking(l)) },
        { id: 'grandes', nome: 'Grandes', desc: 'Melhor partida na odontologia equina. Empate: menor tempo.', carregar: () => lista(ID_GRA).then((l) => V.ordenarRanking(l)) },
        { id: 'geral', nome: 'Geral', desc: 'Recorde em Pequenos + recorde em Grandes.', carregar: () => Promise.all([lista(ID_PEQ), lista(ID_GRA)]).then(([p, g]) => V.rankingGeral(p, g)) },
      ] });
  }

  /* ================================================================ TELA: o álbum da Veterinária */
  function telaAlbum() {
    return MG.telaAlbum({ titulo: 'Figurinhas da Veterinária', colecao: Figurinhas, voltar: () => MG.ir(telaInicio()),
      grupos: [
        { nome: 'Pequenos', sub: 'cirurgia', itens: FIGURINHAS.filter((f) => f.grupo === 'pequenos') },
        { nome: 'Grandes', sub: 'odontologia', itens: FIGURINHAS.filter((f) => f.grupo === 'grandes') },
        { nome: 'Lendária', sub: 'só no PERFEITO!', itens: FIGURINHAS.filter((f) => f.grupo === 'ouro') },
      ],
      falta: (it) => it.quando });
  }

  // o nível do jogador conta a melhor nota (estrelas) de cada modo
  MG.registraEstrelas(() => [ID_PEQ, ID_GRA].reduce((a, id) => a + ((MG.melhor(id) || {}).estrelas || 0), 0));

  const problemas = V.validarCasos(CASOS);
  if (problemas.length) console.warn('[Trivento] vet-casos.js com problemas:', problemas);
  DL.VetUI = { figurinhas: Figurinhas, FIGURINHAS, paciente, reagir, api, aberto: () => aberto }; // (para os testes)
})();
