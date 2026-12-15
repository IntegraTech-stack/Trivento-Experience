/* Trivento Experience — o app TELETRANSPORTE do celular do jogo (2026-12-15).

   Quem já fez a viagem inteira (aeroporto → avião → lago → carro → faculdade) não precisa repetir: ao chegar à
   faculdade pela primeira vez (com o controle de volta), o app aparece no celular com uma exclamação. Ele leva:
     · Frente da Faculdade Serra Dourada  → mapa 'rua', na calçada onde o carro deixa o jogador (fase 'jogo')
     · Aeroporto                          → mapa 'aeroporto', no saguão logo depois da porta (o mesmo ponto de
                                            quem entra vindo de Confins: DL.ConfinsEntrada.NO_SAGUAO)
   É uma chegada normal: o próprio enter() do mapa monta a missão, a câmera e os sons, como sempre.

   O estado fica NESTE APARELHO (como o progresso das unidades): localStorage 'trivento-teletransporte-v1' =
   { liberado, pendente }. pendente = a exclamação ainda não foi vista (some quando o app é aberto).
   Quem já tem um jogo salvo depois da viagem ganha o app ao carregar (já fez o caminho).

   Bloqueado (com aviso) durante a viagem e os filmes, cutscenes, minigames, diálogos e trocas de mapa.
   Tudo em pixel art: a tela do app é um canvas em escala inteira (fonte de pixels DL.MG.escreve), com botões
   de verdade (transparentes, de 44 px no mínimo) por cima, para toque, teclado e leitor de tela.
   O efeito (~2 s): o boneco se desfaz em quadradinhos que sobem num feixe de luz, a tela vira mosaico de
   pixels, o mapa troca e ele se refaz no destino. Num canvas por cima do jogo, no mesmo tamanho de pixel.
   Online: quem está no mapa de origem vê o jogador sumir; no destino, ele aparece (como numa troca de mapa). */
(function () {
  'use strict';
  const DL = window.DL, game = DL && DL.game;
  if (!DL || !game || !DL.Celular || !DL.Celular.registrarApp) return;
  const KEY = 'trivento-teletransporte-v1', APP = 'teleporte';
  const body = document.body;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const span = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  const MG = () => DL.MG;

  /* ================================================================ o estado salvo */
  function le() {
    try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && typeof v === 'object' ? { liberado: v.liberado === true, pendente: v.pendente === true } : { liberado: false, pendente: false }; }
    catch (e) { return { liberado: false, pendente: false }; }
  }
  function grava(v) { try { localStorage.setItem(KEY, JSON.stringify({ liberado: !!v.liberado, pendente: !!v.pendente })); } catch (e) { /* sem localStorage: vale só nesta visita */ } }
  let estado = le();

  /* ================================================================ os destinos */
  const DESTINOS = [
    { id: 'faculdade', mapa: 'rua', nome: 'Frente da Faculdade', sub: 'Serra Dourada', pergunta: 'Ir para a frente da Faculdade?', aqui: (id) => id === 'rua',
      spawn: () => null, // (rua.js põe o jogador na calçada, onde o carro deixa, quando não é a chegada de carro)
      antes: () => { DL.chegada = false; } },
    { id: 'aeroporto', mapa: 'aeroporto', nome: 'Aeroporto', sub: 'Saguão de entrada', pergunta: 'Ir para o Aeroporto?', aqui: (id) => id === 'aeroporto',
      spawn: () => Object.assign({}, (DL.ConfinsEntrada && DL.ConfinsEntrada.NO_SAGUAO) || { px: 44 * 16 + 4, py: 10 * 16 + 1, dir: 'left' }),
      antes: () => {} },
  ];
  // os mapas da viagem e os filmes: o teletransporte fica desligado
  const FILMES = new Set(['confins', 'pista', 'cabine', 'cockpit', 'chegada', 'voo', 'lago', 'abertura', 'ida-quadra']);
  // onde o jogador está "na faculdade" (para liberar o app)
  const naFaculdade = (id) => id === 'rua' || id === 'praca' || id === 'quadra-futsal' || /^faculdade/.test(id) || /^datalab/.test(id);

  // por que não dá para ir agora (null = pode)
  function bloqueio() {
    const id = game.map && game.map.id;
    if (!id || !game.player) return 'O teletransporte não está disponível agora.';
    if (FX.rodando) return 'Teletransporte em andamento...';
    if (FILMES.has(id)) return 'Durante a viagem o teletransporte fica desligado.';
    if (body.classList.contains('in-cutscene') || body.classList.contains('menu-on')) return 'Espere a cena terminar.';
    if (body.classList.contains('moldura-aberta') || (DL.MG && DL.MG.aberto && DL.MG.aberto())) return 'Saia do minigame primeiro.';
    if (game.fade || game.locked || game.player.hidden) return 'Termine o que está fazendo e tente de novo.';
    return null;
  }

  /* ================================================================ desenhos em pixel art */
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  function mapa(g, linhas, x, y, pal, e) {
    e = e || 1;
    linhas.forEach((l, j) => { for (let i = 0; i < l.length; i++) { const c = pal[l[i]]; if (c) R(g, x + i * e, y + j * e, e, e, c); } });
  }
  // o ícone: um portal de quadradinhos (anel roxo, borda ciano, miolo de luz)
  const ICONE = ['................', '.w...pppppp.....', '...ppccccccpp..w.', '..pcc......ccp..', '..pc..llll..cp..', '.pc..l....l..cp.', '.pc.l..ww..l.cp.', '.pc.l.wwww.l.cp.',
    '.pc.l.wwww.l.cp.', '.pc.l..ww..l.cp.', '.pc..l....l..cp.', '..pc..llll..cp..', '..pcc......ccp..', '.w.ppccccccpp...', '.....pppppp.....', '................'].map((l) => l.slice(0, 16));
  const PAL_ICONE = { p: '#7b4bc4', c: '#56e0f0', l: '#bff6ff', w: '#ffffff' };
  function imgIcone() {
    const c = mk(16, 16), g = c.getContext('2d');
    R(g, 0, 0, 16, 16, '#141a2e');
    R(g, 0, 15, 16, 1, '#0c1020');
    mapa(g, ICONE, 0, 0, PAL_ICONE, 1);
    const img = new Image(); img.alt = ''; img.src = c.toDataURL(); img.className = 'tele-icone';
    img.draggable = false;
    return img;
  }
  // a exclamação (o aviso): quadrado vermelho com degrau nos cantos e "!" branco
  const ALERTA = ['.rrrrr.', 'rrrwrrr', 'rrrwrrr', 'rrrwrrr', 'rrrrrrr', 'rrrwrrr', '.rrrrr.'];
  let alertaURL = null;
  function imgAlerta(cls) {
    if (!alertaURL) { const c = mk(9, 9), g = c.getContext('2d'); R(g, 1, 0, 7, 9, '#1b1422'); R(g, 0, 1, 9, 7, '#1b1422'); mapa(g, ALERTA, 1, 1, { r: '#d8433b', w: '#ffffff' }, 1); alertaURL = c.toDataURL(); }
    const img = new Image(); img.alt = ''; img.src = alertaURL; img.className = cls; img.draggable = false;
    return img;
  }

  // a miniatura do aeroporto: céu da tarde em faixas, o sol, o terminal, a torre e um avião passando
  function miniAeroporto(g, x, y, w, h, t) {
    const hz = Math.round(h * 0.64), F = ['#3a1e48', '#5a2346', '#8a2c42', '#a8323e', '#d0533a', '#f07a2a'];
    const bh = Math.ceil(hz / F.length);
    F.forEach((c, i) => R(g, x, y + i * bh, w, Math.min(bh, hz - i * bh), c));
    for (let i = 1; i < F.length; i++) for (let k = (i % 2); k < w; k += 2) R(g, x + k, y + i * bh, 1, 1, F[i - 1]); // (a costura em pontilhado)
    const sx = x + Math.round(w * 0.78), sy = y + hz - 7;
    [[2, 0], [4, 1], [6, 2], [6, 3], [6, 4]].forEach(([lw, j]) => R(g, sx - lw / 2, sy + j, lw, 1, j < 2 ? '#fff0b0' : '#ffd27a'));
    // a torre
    const tx = x + Math.round(w * 0.66);
    R(g, tx, y + hz - 13, 2, 13, '#3b3442'); R(g, tx - 2, y + hz - 16, 6, 3, '#9fd6e6'); R(g, tx - 2, y + hz - 17, 6, 1, '#1b1422'); R(g, tx - 1, y + hz - 14, 4, 1, '#2f4a5a');
    // o terminal
    const tw = Math.round(w * 0.58);
    R(g, x + 2, y + hz - 9, tw, 9, '#5b6b7a'); R(g, x + 2, y + hz - 10, tw, 1, '#2b3640');
    for (let i = 0; i < tw - 2; i += 3) R(g, x + 3 + i, y + hz - 7, 2, 4, (i / 3) % 2 ? '#2f4a5a' : '#9fd6e6');
    R(g, x + 2, y + hz - 2, tw, 1, '#fe0178');
    // o chão: pátio e pista com faixas
    R(g, x, y + hz, w, h - hz, '#3b3442'); R(g, x, y + hz, w, 1, '#4d4556');
    const py = y + hz + Math.round((h - hz) / 2);
    for (let i = -((t * 10) | 0) % 6; i < w; i += 6) if (i >= 0) R(g, x + i, py, Math.min(3, w - i), 1, '#e8e0cc');
    // o avião (sobe da esquerda para a direita, em loop)
    const ciclo = w + 24, ax = x - 12 + ((t * 9) % ciclo), ay = y + Math.round(hz * 0.4) - Math.round(((t * 9) % ciclo) * 0.12);
    if (ax > x - 11 && ax < x + w) {
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      R(g, ax, ay, 9, 2, '#fffaf0'); R(g, ax + 1, ay + 1, 7, 1, '#d9c7a0'); R(g, ax, ay - 2, 2, 2, '#fffaf0'); R(g, ax + 3, ay + 2, 3, 1, '#c9ccd3');
      R(g, ax + 4, ay, 3, 1, '#fe0178'); R(g, ax + 9, ay + 1, 1, 1, '#d9c7a0');
      g.restore();
    }
  }
  // a miniatura da faculdade: à noite, o prédio verde e âmbar, a porta de vidro acesa, a calçada e o poste
  function miniFaculdade(g, x, y, w, h, t) {
    const hz = h - 9;
    R(g, x, y, w, hz, '#141a2e'); R(g, x, y + Math.round(hz * 0.55), w, hz - Math.round(hz * 0.55), '#1d2442');
    for (let k = 0; k < w; k += 2) R(g, x + k, y + Math.round(hz * 0.55), 1, 1, '#141a2e');
    for (let i = 0; i < 7; i++) { const sx = x + ((i * 37 + 5) % w), sy = y + ((i * 13 + 2) % Math.max(4, Math.round(hz * 0.4))); if (Math.floor(t * 2 + i * 1.7) % 4) R(g, sx, sy, 1, 1, i % 3 ? '#9cc6ff' : '#ffffff'); }
    const bx = x + 5, bw = w - 14, by = y + 5, bh = hz - 5;
    R(g, bx, by, bw, bh, '#0b5a3c'); R(g, bx, by, bw, 1, '#1d7a52'); R(g, bx, by + 4, bw, 2, '#ec7a1c'); R(g, bx, by + 6, bw, 1, '#8f440c');
    for (let j = by + 9; j < by + bh - 9; j += 5) for (let i = bx + 3; i < bx + bw - 3; i += 5) R(g, i, j, 3, 3, ((i * 7 + j * 3) % 5) ? '#ffd27a' : '#22303a');
    // o escudo branco (a marca) no alto
    const ex = bx + Math.round(bw / 2) - 2; R(g, ex, by + 1, 5, 3, '#fffaf0'); R(g, ex + 1, by + 4, 3, 1, '#fffaf0');
    // a porta de vidro acesa e a luz derramando
    const dx = bx + Math.round(bw / 2) - 4;
    R(g, dx - 1, by + bh - 9, 10, 9, '#1b1422'); R(g, dx, by + bh - 8, 8, 8, '#ffe9a8'); R(g, dx + 4, by + bh - 8, 1, 8, '#c99a12');
    R(g, x, y + hz, w, h - hz, '#474a58'); R(g, x, y + hz + 4, w, h - hz - 4, '#22252f');
    R(g, dx - 3, y + hz, 14, 2, '#8a7a4a'); R(g, dx - 1, y + hz + 2, 10, 1, '#6b6040');
    for (let i = 2; i < w; i += 7) R(g, x + i, y + h - 2, 3, 1, '#8f93a3');
    // o poste
    const lx = x + w - 6; R(g, lx, y + hz - 14, 1, 14, '#6b6f7e'); R(g, lx - 2, y + hz - 15, 4, 2, '#ffd27a'); R(g, lx - 1, y + hz - 13, 2, 1, '#c99a12');
  }
  const MINI = { aeroporto: miniAeroporto, faculdade: miniFaculdade };
  const FOCO = { aeroporto: 0.45, faculdade: 0.85 }; // (que faixa da miniatura aparece quando ela é baixa: 0 = o alto, 1 = o chão)
  const miniCanvas = {};
  // o alfinete do "Você está aqui"
  const PINO = ['.rrr.', 'rrwrr', 'rrrrr', '.rrr.', '..r..', '..r..'];

  /* ================================================================ a tela do app */
  let telaAtual = null;
  function montar(view, api) {
    const C = MG().COR, escreve = MG().escreve, larg = MG().larg, quebra = MG().quebra, caixa = MG().caixa;
    const raiz = document.createElement('div'); raiz.className = 'tele-app';
    const cv = mk(10, 10); cv.className = 'tele-app__tela'; cv.setAttribute('aria-hidden', 'true');
    const g = cv.getContext('2d');
    const aviso = document.createElement('p'); aviso.className = 'tele-app__lido'; aviso.setAttribute('role', 'status'); aviso.setAttribute('aria-live', 'polite');
    raiz.append(cv, aviso);
    view.appendChild(raiz);
    let E = 2, W = 140, H = 200, t = 0, raf = 0, ultimo = 0, foco = null, confirma = null, msg = null, ocupado = false;
    const botoes = new Map(); // id → { el, r: [x, y, w, h] (lógico), acao }
    function botao(id, rotulo, acao) {
      let b = botoes.get(id);
      if (!b) {
        const el = document.createElement('button'); el.type = 'button'; el.className = 'tele-app__botao';
        el.addEventListener('click', () => { const bb = botoes.get(id); if (bb && !bb.desligado) bb.acao(); });
        el.addEventListener('focus', () => { foco = id; desenha(); });
        el.addEventListener('blur', () => { if (foco === id) foco = null; desenha(); });
        el.addEventListener('pointerdown', () => { const bb = botoes.get(id); if (bb) bb.apertado = true; desenha(); });
        ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => el.addEventListener(ev, () => { const bb = botoes.get(id); if (bb) bb.apertado = false; desenha(); }));
        raiz.appendChild(el);
        b = { el, r: [0, 0, 0, 0], acao, apertado: false };
        botoes.set(id, b);
      }
      b.acao = acao; b.el.setAttribute('aria-label', rotulo); b.vivo = true;
      return b;
    }
    // põe o botão de verdade em cima do desenho (no mínimo 44 × 44 px de tela)
    function posiciona(b, r) {
      b.r = r;
      const cx = (r[0] + r[2] / 2) * E, cy = (r[1] + r[3] / 2) * E, w = Math.max(44, r[2] * E), h = Math.max(44, r[3] * E);
      Object.assign(b.el.style, { left: Math.round(cx - w / 2) + 'px', top: Math.round(cy - h / 2) + 'px', width: Math.round(w) + 'px', height: Math.round(h) + 'px' });
    }
    function avisa(texto) { msg = { texto, ate: t + 3.2 }; aviso.textContent = texto; if (DL.Celular.som) DL.Celular.som('voltar'); desenha(); }
    function escolhe(d) {
      if (ocupado) return;
      if (d.aqui(game.map && game.map.id)) { avisa('Você já está aqui.'); return; }
      const b = bloqueio(); if (b) { avisa(b); return; }
      confirma = d; aviso.textContent = d.pergunta; DL.Celular.som && DL.Celular.som('toque');
      layout();
      const sim = botoes.get('sim'); if (sim) sim.el.focus();
    }
    function sim() {
      if (ocupado || !confirma) return;
      const b = bloqueio(); if (b) { const d = confirma; confirma = null; layout(); avisa(b); void d; return; }
      ocupado = true;
      const d = confirma;
      layout();
      FX.ir(d);
    }
    function nao() { if (ocupado) return; confirma = null; aviso.textContent = ''; layout(); const b = botoes.get('d-' + DESTINOS[0].id); if (b) b.el.focus(); }

    // monta as posições (lógicas) e os botões
    let L = null;
    function layout() {
      const vw = Math.max(120, raiz.clientWidth || view.clientWidth - 24);
      E = vw >= 560 && view.clientHeight >= 420 ? 3 : 2; // (pixel de 2 ou 3 px de tela, como o jogo)
      W = Math.floor(vw / E);
      // largo (celular deitado em tela cheia, tablet): os dois cartões lado a lado; estreito: um embaixo do outro
      const vh = Math.floor((view.clientHeight - 12) / E), mx = 3, gap = 5;
      function monta(cols) {
        const cw = Math.floor((W - mx * 2 - gap * (cols - 1)) / cols);
        const nomes = DESTINOS.map((d) => quebra(d.nome, cw - 10, 1)), linhasMax = Math.max(...nomes.map((n) => n.length));
        const resto = 4 + 4 + linhasMax * 10 + 11 + 16 + 4; // (o cartão sem a miniatura)
        const fileiras = Math.ceil(DESTINOS.length / cols);
        const livre = Math.floor((vh - 3 - 25 - fileiras * (resto + gap)) / fileiras);
        return { cols, cw, nomes, resto, fileiras, livre, th: clamp(livre, 20, Math.min(cols > 1 ? 64 : 56, Math.round(cw * 0.42))) };
      }
      // um embaixo do outro, se couber com miniatura boa; senão (deitado), lado a lado
      let M = monta(1);
      if (M.livre < 32 && W >= 220) M = monta(2);
      const h = M.resto + M.th, bloco = 25 + M.fileiras * (h + gap);
      const y0 = 3 + Math.max(0, Math.floor((vh - 3 - bloco) / 2)); // (sobrando altura: no meio da tela)
      const topo = { y: y0 };
      const cards = DESTINOS.map((d, i) => ({ d, x: mx + (i % M.cols) * (M.cw + gap), y: y0 + 25 + Math.floor(i / M.cols) * (h + gap), w: M.cw, h, th: M.th, nome: M.nomes[i] }));
      const y = y0 + bloco;
      H = Math.max(y, vh);
      cv.width = W; cv.height = H;
      cv.style.width = W * E + 'px'; cv.style.height = H * E + 'px';
      raiz.style.height = H * E + 'px';
      L = { topo, cards };
      botoes.forEach((b) => { b.vivo = false; });
      const aqui = game.map && game.map.id;
      cards.forEach((c) => {
        const b = botao('d-' + c.d.id, c.d.aqui(aqui) ? c.d.nome + ': você está aqui' : 'Ir para ' + c.d.nome + ' ' + c.d.sub, () => escolhe(c.d));
        posiciona(b, [c.x, c.y, c.w, c.h]);
        b.el.disabled = !!confirma || ocupado;
        b.el.tabIndex = confirma ? -1 : 0;
      });
      if (confirma) {
        const vh = Math.floor(view.clientHeight / E), st = Math.floor(view.scrollTop / E);
        const bw = Math.min(W - 10, 150), linhas = quebra(confirma.pergunta, bw - 12, 1), bh = 10 + linhas.length * 11 + 6 + 18 + 8;
        const bx = Math.round((W - bw) / 2), by = clamp(st + Math.round((vh - bh) / 2), 2, Math.max(2, H - bh - 2));
        const bwB = Math.floor((bw - 18) / 2), yb = by + bh - 8 - 18;
        L.confirma = { x: bx, y: by, w: bw, h: bh, linhas };
        const bs = botao('sim', 'Sim, ' + confirma.pergunta.replace(/\?$/, '').toLowerCase(), sim), bn = botao('nao', 'Não, ficar aqui', nao);
        posiciona(bs, [bx + 6, yb, bwB, 18]); posiciona(bn, [bx + bw - 6 - bwB, yb, bwB, 18]);
        bs.el.disabled = ocupado; bn.el.disabled = ocupado;
      }
      botoes.forEach((b, id) => { b.el.hidden = !b.vivo; if (!b.vivo && foco === id) foco = null; });
      desenha();
    }
    function botaoDesenho(x, y, w, h, rotulo, cor, o) {
      o = o || {};
      const d = o.apertado ? 1 : 0;
      caixa(g, x, y + d, w, h - d, cor, { sombra: !o.apertado });
      escreve(g, rotulo, x + w / 2, y + d + Math.round((h - d) / 2) - 3, o.tinta || C.tinta, { alinha: 'c' });
      if (o.foco) { R(g, x - 2, y - 2, w + 4, 1, C.amarelo); R(g, x - 2, y + h + 1, w + 4, 1, C.amarelo); R(g, x - 2, y - 2, 1, h + 4, C.amarelo); R(g, x + w + 1, y - 2, 1, h + 4, C.amarelo); }
    }
    function desenha() {
      if (!L) return;
      g.imageSmoothingEnabled = false;
      // o fundo: o mesmo azul-noite do ícone, em pontilhado
      R(g, 0, 0, W, H, '#141a2e');
      for (let j = 0; j < H; j += 4) for (let i = (j / 4) % 2 ? 2 : 0; i < W; i += 4) R(g, i, j, 1, 1, '#1d2442');
      const aqui = game.map && game.map.id, bloq = bloqueio();
      // no alto: o aviso (por que não dá agora, ou a última mensagem) ou o título
      const texto = msg && t < msg.ate ? msg.texto : bloq && !ocupado ? bloq : null;
      if (texto) {
        const linhas = quebra(texto, W - 14, 1).slice(0, 2), hh = 4 + linhas.length * 10;
        caixa(g, 3, L.topo.y + Math.round((22 - hh) / 2), W - 6, hh + 2, '#2a1620', { borda: '#d8433b', sombra: false });
        linhas.forEach((ln, i) => escreve(g, ln, W / 2, L.topo.y + Math.round((22 - hh) / 2) + 4 + i * 10, '#ffb2a6', { alinha: 'c' }));
      } else {
        const titulo = larg('Para onde você quer ir?', 1) <= W - 6 ? 'Para onde você quer ir?' : 'Para onde?';
        escreve(g, titulo, W / 2, L.topo.y + 8, C.amarelo, { alinha: 'c', sombra: C.contorno });
      }
      for (const c of L.cards) {
        const ehAqui = c.d.aqui(aqui), b = botoes.get('d-' + c.d.id), ap = b && b.apertado && !confirma, dd = ap ? 1 : 0;
        caixa(g, c.x, c.y + dd, c.w, c.h - dd, ehAqui ? '#cfc6b4' : C.cremeC, { sombra: !ap });
        // a miniatura (com moldura escura)
        const ix = c.x + 4, iy = c.y + 4 + dd, iw = c.w - 8;
        R(g, ix - 1, iy - 1, iw + 2, c.th + 2, C.contorno);
        g.save(); g.beginPath(); g.rect(ix, iy, iw, c.th); g.clip();
        // (desenhada sempre na altura cheia e recortada na faixa que importa: nunca achatada)
        const DH = Math.max(44, c.th), mi = miniCanvas[c.d.id] && miniCanvas[c.d.id].width === iw && miniCanvas[c.d.id].height === DH ? miniCanvas[c.d.id] : (miniCanvas[c.d.id] = mk(iw, DH)), mg = mi.getContext('2d');
        MINI[c.d.id](mg, 0, 0, iw, DH, t + (c.d.id === 'faculdade' ? 3 : 0));
        g.drawImage(mi, 0, Math.round((DH - c.th) * FOCO[c.d.id]), iw, c.th, ix, iy, iw, c.th);
        if (ehAqui) { g.globalAlpha = 0.45; R(g, ix, iy, iw, c.th, '#3b3344'); g.globalAlpha = 1; }
        g.restore();
        let ty = iy + c.th + 5;
        c.nome.forEach((ln) => { escreve(g, ln, c.x + 5, ty, C.tinta); ty += 10; });
        escreve(g, c.d.sub, c.x + 5, ty, C.cinzaE); ty += 12;
        // o botão (ou a etiqueta "Você está aqui")
        const by = c.y + c.h - 4 - 16 + dd;
        if (ehAqui) {
          const s = 'Você está aqui', w = larg(s, 1) + 16;
          R(g, c.x + 4, by, w, 15, '#3b3344'); R(g, c.x + 4, by + 15, w, 1, C.contorno);
          mapa(g, PINO, c.x + 7, by + 4, { r: '#d8433b', w: '#ffffff' }, 1);
          escreve(g, s, c.x + 14, by + 4, '#e9e2f2');
        } else {
          const s = 'Ir para lá', w = Math.min(c.w - 8, larg(s, 1) + 18);
          botaoDesenho(c.x + c.w - 4 - w, by, w, 16, s, bloq ? C.cinzaC : C.amarelo, { foco: foco === 'd-' + c.d.id && !confirma });
          // a setinha
          const ax = c.x + c.w - 4 - w - 8, ay = by + 5;
          if (ax >= c.x + 6 && !bloq) { R(g, ax, ay + 2, 4, 2, C.tinta); R(g, ax + 4, ay, 1, 6, C.tinta); R(g, ax + 5, ay + 1, 1, 4, C.tinta); R(g, ax + 6, ay + 2, 1, 2, C.tinta); }
        }
        if (foco === 'd-' + c.d.id && !confirma && ehAqui) { R(g, c.x - 1, c.y - 2, c.w + 2, 1, C.amarelo); R(g, c.x - 1, c.y + c.h + 1, c.w + 2, 1, C.amarelo); }
      }
      // a pergunta: "Ir para ...?" com Sim / Não
      if (confirma && L.confirma) {
        for (let j = 0; j < H; j++) for (let i = j % 2; i < W; i += 2) R(g, i, j, 1, 1, 'rgba(8,6,14,0.75)');
        const q = L.confirma;
        caixa(g, q.x, q.y, q.w, q.h, C.cremeC);
        q.linhas.forEach((ln, i) => escreve(g, ln, q.x + q.w / 2, q.y + 9 + i * 11, C.tinta, { alinha: 'c' }));
        const bs = botoes.get('sim'), bn = botoes.get('nao');
        if (bs) botaoDesenho(bs.r[0], bs.r[1], bs.r[2], bs.r[3], ocupado ? '...' : 'Sim', C.amarelo, { apertado: bs.apertado, foco: foco === 'sim' });
        if (bn) botaoDesenho(bn.r[0], bn.r[1], bn.r[2], bn.r[3], 'Não', C.creme, { apertado: bn.apertado, foco: foco === 'nao' });
      }
    }
    function laco(agora) {
      raf = requestAnimationFrame(laco);
      const dt = ultimo ? Math.min(0.1, (agora - ultimo) / 1000) : 0; ultimo = agora;
      t += dt;
      if (Math.floor(t * 8) !== Math.floor((t - dt) * 8)) desenha(); // (8 quadros por segundo bastam para as miniaturas)
    }
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => layout()) : null;
    if (ro) ro.observe(view); else window.addEventListener('resize', layout);
    const rolou = () => { if (confirma) layout(); };
    view.addEventListener('scroll', rolou, { passive: true });
    layout();
    raf = requestAnimationFrame(laco);
    telaAtual = { layout };
    api.parar(() => {
      cancelAnimationFrame(raf);
      if (ro) ro.disconnect(); else window.removeEventListener('resize', layout);
      view.removeEventListener('scroll', rolou);
      telaAtual = null;
    });
  }

  /* ================================================================ o aviso (a exclamação) */
  let botaoApp = null;
  const widget = document.getElementById('phoneToggle');
  function marcaAlerta() {
    const p = estado.pendente;
    if (botaoApp) {
      let a = botaoApp.querySelector('.tele-alerta');
      if (p && !a) { a = imgAlerta('tele-alerta'); a.setAttribute('aria-hidden', 'true'); botaoApp.appendChild(a); }
      if (!p && a) a.remove();
      botaoApp.classList.toggle('is-alerta', p);
      botaoApp.setAttribute('aria-label', 'Teletransporte' + (p ? ' (novo)' : ''));
    }
    const hud = document.getElementById('phoneHudButton');
    if (hud) {
      let a = hud.querySelector('.tele-alerta-hud');
      if (p && !a) { a = imgAlerta('tele-alerta-hud'); a.setAttribute('aria-hidden', 'true'); hud.appendChild(a); }
      if (!p && a) a.remove();
    }
    if (widget && p && !(DL.Celular.aberto && DL.Celular.aberto())) widget.classList.add('has-notification');
  }
  function registra() {
    if (botaoApp) return;
    botaoApp = DL.Celular.registrarApp(APP, { nome: 'Teletransporte', sub: 'Faculdade e Aeroporto', icone: imgIcone(), montar, antesDe: 'suporte' }); // (na 2ª linha: aparece sem rolar)
    marcaAlerta();
  }
  function liberar() {
    if (estado.liberado) return;
    estado = { liberado: true, pendente: true };
    grava(estado);
    registra();
    if (DL.Celular.notificar) DL.Celular.notificar('Novo app: viaje entre a faculdade e o aeroporto num instante.', { titulo: 'Teletransporte', icone: '!', app: APP });
  }
  window.addEventListener('venti:cel-app', (e) => {
    if (!e.detail || e.detail.id !== APP || !estado.pendente) return;
    estado.pendente = false; grava(estado); marcaAlerta();
  });
  window.addEventListener('venti:cel-fechou', marcaAlerta);
  if (estado.liberado) registra();
  // chegou à faculdade (com o controle na mão)? libera o app
  setInterval(() => {
    if (estado.liberado || !game.map || !naFaculdade(game.map.id)) return;
    if (game.locked || game.fade || !game.player || game.player.hidden) return;
    if (body.classList.contains('in-cutscene') || body.classList.contains('menu-on') || (DL.Menu && DL.Menu.aberto)) return;
    liberar();
  }, 700);

  /* ================================================================ o som (sintetizado, no volume de efeitos) */
  let ctxAudio = null;
  function som(tipo) {
    const P = DL.Prefs, vol = P && typeof P.volume === 'function' ? Number(P.volume('efeitos')) : 0.7;
    if (!(vol > 0)) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
      ctxAudio = ctxAudio || new Ctx();
      if (ctxAudio.state === 'suspended') ctxAudio.resume().catch(() => {});
      const a = ctxAudio, t0 = a.currentTime, out = a.createGain();
      out.gain.value = 0.5 * vol; out.connect(a.destination);
      const nota = (f, ini, dur, tipoOnda, ganho) => {
        const o = a.createOscillator(), gg = a.createGain();
        o.type = tipoOnda; o.frequency.setValueAtTime(f, t0 + ini);
        gg.gain.setValueAtTime(0.0001, t0 + ini); gg.gain.exponentialRampToValueAtTime(ganho, t0 + ini + 0.01); gg.gain.exponentialRampToValueAtTime(0.0001, t0 + ini + dur);
        o.connect(gg).connect(out); o.start(t0 + ini); o.stop(t0 + ini + dur + 0.02);
      };
      const varre = (f0, f1, ini, dur, ganho) => {
        const o = a.createOscillator(), gg = a.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(f0, t0 + ini); o.frequency.exponentialRampToValueAtTime(f1, t0 + ini + dur);
        gg.gain.setValueAtTime(0.0001, t0 + ini); gg.gain.exponentialRampToValueAtTime(ganho, t0 + ini + 0.05); gg.gain.exponentialRampToValueAtTime(0.0001, t0 + ini + dur);
        o.connect(gg).connect(out); o.start(t0 + ini); o.stop(t0 + ini + dur + 0.02);
      };
      if (tipo === 'sai') {
        varre(260, 1500, 0, 0.8, 0.07);
        [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => nota(f, 0.08 + i * 0.07, 0.09, 'square', 0.025));
      } else {
        varre(1500, 330, 0, 0.6, 0.06);
        [1568, 1319, 1047, 784].forEach((f, i) => nota(f, i * 0.06, 0.08, 'square', 0.022));
        nota(1047, 0.62, 0.25, 'triangle', 0.05); nota(1568, 0.66, 0.3, 'sine', 0.035);
      }
    } catch (e) { /* sem áudio: segue sem som */ }
  }

  /* ================================================================ o EFEITO (o boneco vira luz, a tela vira mosaico) */
  // linha do tempo, em segundos
  const TL = { feixe: [0, 0.22], desfaz: [0.15, 0.85], mosaico: [0.78, 1.08], troca: 1.08, abre: [1.12, 1.42], feixe2: [1.18, 1.34], refaz: [1.3, 1.95], fim: 2.15 };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const FX = {
    rodando: false,
    ir(d) {
      if (FX.rodando) return;
      FX.rodando = true;
      body.classList.add('teletransporte-on');
      if (game.keys) game.keys.clear();
      if (DL.Celular.fechar) DL.Celular.fechar();
      // espera o celular fechar (a animação dele) e confere de novo
      setTimeout(() => {
        FX.rodando = false; const b = bloqueio(); FX.rodando = true;
        if (b) { fimDoEfeito(); if (game.toast) game.toast(b, 'bad'); return; }
        comeca(d);
      }, 460);
    },
  };
  let cv = null, g = null, S = null;
  function fimDoEfeito() {
    FX.rodando = false;
    body.classList.remove('teletransporte-on');
    if (cv) cv.hidden = true;
    S = null;
  }
  // os pixels do boneco (do quadro atual dele), para virarem partículas
  function pixelsDe(a) {
    const f = a.frame(), CH = DL.CHAR || { AX: 8, AY: 30 };
    const w = f.width, h = f.height, c = mk(w, h), cg = c.getContext('2d');
    cg.drawImage(f, 0, 0);
    let dados; try { dados = cg.getImageData(0, 0, w, h).data; } catch (e) { return { lista: [], h }; }
    const ax = f.ax != null ? f.ax : CH.AX, ay = f.ay != null ? f.ay : CH.AY, lista = [];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = (j * w + i) * 4; if (dados[k + 3] < 128) continue;
      lista.push({ dx: i - ax, dy: j - ay, c: 'rgb(' + dados[k] + ',' + dados[k + 1] + ',' + dados[k + 2] + ')', r: Math.random(), j: j / h });
    }
    return { lista, h };
  }
  function comeca(d) {
    const p = game.player;
    if (p.sitting && game.stand) game.stand();
    p.vx = p.vy = 0; p.moving = false;
    game.locked = true;
    if (!cv) {
      cv = mk(2, 2); cv.className = 'tele-efeito'; cv.setAttribute('aria-hidden', 'true');
      const jogo = document.getElementById('game');
      (jogo && jogo.parentNode ? jogo.parentNode : body).insertBefore(cv, jogo ? jogo.nextSibling : null);
      g = cv.getContext('2d');
    }
    cv.hidden = false;
    S = { d, t: 0, ultimo: 0, px: pixelsDe(p), trocou: false, faiscas: [], erro: false };
    som('sai');
    requestAnimationFrame(passo);
  }
  function passo(agora) {
    if (!S) return;
    const dt = S.ultimo ? Math.min(0.05, (agora - S.ultimo) / 1000) : 0; // (aba em segundo plano: não pula o efeito)
    S.ultimo = agora;
    if (S.fixo != null) S.t = S.fixo; else S.t += dt; // (S.fixo: só nos testes, para fotografar um instante)
    const t = S.t, p = game.player;
    if (!S.trocou && t >= TL.desfaz[0] && p) p.hidden = true;
    if (!S.trocou && t >= TL.troca) troca();
    if (S.erro) return;
    if (S.trocou && game.player) { game.player.hidden = t < TL.refaz[1]; game.locked = true; }
    desenha();
    if (t >= TL.fim) {
      if (game.player) game.player.hidden = false;
      game.locked = false;
      g.clearRect(0, 0, cv.width, cv.height);
      fimDoEfeito();
      return;
    }
    requestAnimationFrame(passo);
  }
  function troca() {
    S.trocou = true;
    const d = S.d;
    try {
      d.antes();
      game.fade = null;
      game.loadMap(d.mapa, d.spawn());
      game.player.hidden = true;
      game.locked = true;
      game.player.vx = game.player.vy = 0;
      S.px2 = pixelsDe(game.player);
      som('chega');
    } catch (e) {
      console.error('[teletransporte] não foi possível trocar de mapa.', e);
      S.erro = true;
      if (game.player) game.player.hidden = false;
      game.locked = false;
      if (g) g.clearRect(0, 0, cv.width, cv.height);
      fimDoEfeito();
      if (game.toast) game.toast('O teletransporte falhou. Tente de novo.', 'bad');
    }
  }
  // onde fica o pé do boneco na tela (px do canvas) e o tamanho do pixel do jogo
  function ancora() {
    const sc = game.scene, a = game.player;
    if (!sc || !a) return null;
    const k = sc.S, X = Math.round((a.x - a.y) * k) - sc.ox, Y = Math.round(((a.x + a.y) / 2 - (a.z || 0)) * k) - sc.oy;
    return { x: X, y: Y, k: Math.max(1, Math.round(k)) };
  }
  function feixe(A, forca, t) {
    if (forca <= 0) return;
    const k = A.k, base = A.y + 2 * k;
    const larguras = [[15, '#3fd0e8', 0.3], [11, '#56e0f0', 0.35], [7, '#9ff3ff', 0.55], [3, '#ffffff', 0.9]];
    for (const [l, c, al] of larguras) {
      const w = Math.max(1, Math.round(l * forca)) * k;
      g.globalAlpha = al; g.fillStyle = c; g.fillRect(A.x - Math.round(w / 2 / k) * k, 0, w, base);
    }
    // o anel no chão (losango de pixels, piscando em degraus)
    const r = Math.round(7 * forca);
    g.globalAlpha = Math.floor(t * 12) % 2 ? 0.9 : 0.6; g.fillStyle = '#bff6ff';
    for (let i = -r; i <= r; i++) { const h = Math.round((r - Math.abs(i)) / 2); g.fillRect(A.x + i * k, base - h * k - k, k, k); g.fillRect(A.x + i * k, base + h * k - k, k, k); }
    g.globalAlpha = 1;
    // as faíscas subindo no feixe
    if (Math.random() < 0.8 * forca) S.faiscas.push({ x: Math.round((Math.random() - 0.5) * 8), y: 0, v: 40 + Math.random() * 60, vida: 0.4 + Math.random() * 0.4, t: 0 });
  }
  function desenha() {
    const jogo = game.scene && game.scene.canvas;
    if (!jogo) return;
    const r = jogo.getBoundingClientRect();
    if (cv.width !== jogo.width || cv.height !== jogo.height) { cv.width = jogo.width; cv.height = jogo.height; }
    Object.assign(cv.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, cv.width, cv.height);
    const t = S.t, A = ancora();
    // 1. o mosaico (fecha antes da troca, abre depois)
    const km = S.trocou ? 1 - span(t, TL.abre[0], TL.abre[1]) : span(t, TL.mosaico[0], TL.mosaico[1]);
    if (km > 0 && A) {
      const bloco = A.k * Math.pow(2, Math.min(4, Math.round(km * 4))), cw = cv.width, ch = cv.height;
      if (bloco > A.k) {
        const sw = Math.max(1, Math.ceil(cw / bloco)), sh = Math.max(1, Math.ceil(ch / bloco));
        S.mini = S.mini && S.mini.width === sw && S.mini.height === sh ? S.mini : mk(sw, sh);
        const mg = S.mini.getContext('2d'); mg.imageSmoothingEnabled = true; mg.clearRect(0, 0, sw, sh);
        mg.drawImage(jogo, 0, 0, sw, sh);
        g.drawImage(S.mini, 0, 0, sw * bloco, sh * bloco);
      }
      // o escuro em pontilhado (matriz de Bayer), por cima dos blocos
      const b = Math.max(A.k * 4, bloco), lim = km * 17; // (o escuro no mesmo bloco do mosaico)
      g.fillStyle = '#0a0814';
      for (let y = 0, by = 0; y < ch; y += b, by++) for (let x = 0, bx = 0; x < cw; x += b, bx++) if (BAYER[(bx & 3) + (by & 3) * 4] < lim - 1) g.fillRect(x, y, b, b);
    }
    if (!A) return;
    const k = A.k;
    // 2. o feixe (na origem e no destino)
    const f1 = S.trocou ? 0 : Math.min(span(t, TL.feixe[0], TL.feixe[1]), 1 - span(t, TL.mosaico[0], TL.troca));
    const f2 = S.trocou ? Math.min(span(t, TL.feixe2[0], TL.feixe2[1]), 1 - span(t, TL.refaz[1], TL.fim)) : 0;
    feixe(A, Math.max(f1, f2), t);
    for (const s of S.faiscas) { s.t += 1 / 60; s.y -= s.v / 60; }
    S.faiscas = S.faiscas.filter((s) => s.t < s.vida);
    g.fillStyle = '#ffffff';
    for (const s of S.faiscas) g.fillRect(A.x + s.x * k, A.y + Math.round(s.y) * k - 8 * k, k, k);
    // 3. o boneco se desfazendo (sai de cima para baixo e sobe) ou se refazendo (desce e encaixa)
    if (!S.trocou) {
      const u = span(t, TL.desfaz[0], TL.desfaz[1]);
      if (t >= TL.desfaz[0]) for (const q of S.px.lista) {
        const sai = q.j * 0.55 + q.r * 0.3; // (o topo sai primeiro)
        const v = (u - sai) / 0.35;
        const x0 = A.x + q.dx * k, y0 = A.y + q.dy * k;
        if (v <= 0) { g.fillStyle = v > -0.08 ? '#ffffff' : q.c; g.fillRect(x0, y0, k, k); continue; }
        if (v >= 1) continue;
        const sobe = Math.round(v * v * 70), puxa = Math.round(q.dx * v * 0.8); // (sobe acelerando e vai para o meio do feixe)
        g.fillStyle = v < 0.3 ? '#bff6ff' : v < 0.7 ? '#56e0f0' : '#7b4bc4';
        g.fillRect(x0 - puxa * k, y0 - sobe * k, k, k);
      }
    } else if (S.px2 && t >= TL.refaz[0]) {
      const u = span(t, TL.refaz[0], TL.refaz[1]);
      for (const q of S.px2.lista) {
        const chega = (1 - q.j) * 0.45 + q.r * 0.3; // (os pés chegam primeiro)
        const v = (u - chega) / 0.3;
        if (v <= 0) continue;
        const x0 = A.x + q.dx * k, y0 = A.y + q.dy * k;
        if (v >= 1) { g.fillStyle = v < 1.25 ? '#ffffff' : q.c; g.fillRect(x0, y0, k, k); continue; }
        const e = 1 - (1 - v) * (1 - v), cai = Math.round((1 - e) * 60), puxa = Math.round(q.dx * (1 - e) * 0.8);
        g.fillStyle = v < 0.5 ? '#7b4bc4' : '#bff6ff';
        g.fillRect(x0 - puxa * k, y0 - cai * k, k, k);
      }
    }
  }

  DL.Teletransporte = {
    estado: () => Object.assign({}, estado), liberar, bloqueio, rodando: () => FX.rodando, DESTINOS,
    // (para testes: ?teste) vai direto, sem o celular
    _ir(id) { const d = DESTINOS.find((x) => x.id === id); if (d) FX.ir(d); },
    _tempo(t) { if (S) S.fixo = t; }, // (para testes: congela o efeito num instante; null solta)
    _apagar() { estado = { liberado: false, pendente: false }; try { localStorage.removeItem(KEY); } catch (e) { /* ok */ } },
  };
})();
