/* Trivento Experience — EDUCAÇÃO FÍSICA · Desafio do vôlei (1 × 1 contra o professor), vôlei ARCADE visto de lado:
   andar, pular, manchete, levantada e CORTADA. A física e as regras ficam em volei-arcade-logica.js (DL.VoleiArcade):
   primeiro a 5 pontos, 3 dificuldades do professor (velocidade, reação, quanto corta e quanto defende).
   O desenho usa os BONECOS DO JOGO (DL.makeSheet / DL.charFrame, as mesmas folhas do mundo) em tamanho inteiro,
   a arena do ginásio em pixel art e os efeitos de impacto (a tela treme, faíscas, poeira, rastro da bola).
   No padrão dos minigames (PADRAO_MINIGAMES.md): moldura, abertura, "Como jogar", missão, faixa e resultado.
     teclado   ←/→ ou A/D andam · ↑/W/K pulam · Espaço/Enter/E/J batem
     toque     ◀ ▶ andam (ou arraste no seu lado) · PULAR · BATER
   No chão, BATER faz a manchete (levanta a bola perto da rede); pule e BATA no ar perto da rede para cortar.
   Mesma entrada de sempre: DL.Volei.abrir(game) (o professor na quadra, maps/quadra-futsal.js). */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  const V = DL.VoleiArcade;
  const M = () => DL.Moldura, J = () => DL.Moldura.Jogo, Ef = () => DL.EfArte;
  const perfil = () => Ef().perfil('volei');
  const DESC = { facil: 'O professor é mais lento e quase não corta.', medio: 'O professor corta e defende às vezes.', dificil: 'O professor corta forte e defende muito.' };
  const ORDEM = ['facil', 'medio', 'dificil'];
  let jogo = null, aberto = false;

  /* ---------------------------------------------------------------- sprites do jogo */
  const meuLook = () => (DL.meuLook ? DL.meuLook() : DL.LOOKS && DL.LOOKS.player);
  const QUADROS = new Map();
  function quadro(look, dir, pose) {
    let m = QUADROS.get(look); if (!m) { m = {}; QUADROS.set(look, m); }
    const k = dir + ':' + pose;
    if (!m[k]) m[k] = pose === 'idle' ? DL.makeSheet(look)[dir].idle : /^walk\d$/.test(pose) ? DL.makeSheet(look)[dir].walk[+pose[4]] : DL.charFrame(look, dir, pose);
    return m[k];
  }
  // a bola de vôlei (amarela, azul e branca), 7 x 7, girando em passos de 90° (sempre nítida)
  const BOLA = ['..kkk..', '.kyyyk.', 'kbbyyyk', 'kwwbbyk', 'kwwwbbk', '.kwwwk.', '..kkk..'];
  const PAL_BOLA = { k: '#2b2a33', y: '#f6c935', b: '#2f6fc4', w: '#f6f7f2' };
  function bolaSpr(giro) {
    const q = ((Math.floor(giro) % 4) + 4) % 4;
    return M().spr('volei-bola' + q, 7, 7, (g) => {
      const R = M().R;
      BOLA.forEach((row, j) => { for (let i = 0; i < 7; i++) { const c = row[i]; if (c === '.') continue; const [x, y] = q === 0 ? [i, j] : q === 1 ? [6 - j, i] : q === 2 ? [6 - i, 6 - j] : [j, 6 - i]; R(g, x, y, 1, 1, PAL_BOLA[c]); } });
    });
  }
  function bola(g, x, y, giro) { g.drawImage(bolaSpr(giro || 0), Math.round(x) - 3, Math.round(y) - 3); }

  /* ---------------------------------------------------------------- a arena (fundo) */
  function arena(g, W, top, fy, t, placar, vibra) {
    const R = M().R;
    // parede clara com a fileira de venezianas e a faixa verde (como a fachada do ginásio)
    R(g, 0, top, W, fy - top, '#e7e4da');
    for (let y = top; y < fy - 60; y += 9) R(g, 0, y, W, 1, '#dedad0');
    const vy = top + 6;
    for (let x = 4; x < W - 4; x += 30) { R(g, x, vy, 24, 10, '#7e7462'); for (let k = 0; k < 4; k++) R(g, x + 1, vy + 1 + k * 2, 22, 1, k % 2 ? '#a99f88' : '#c3b9a1'); }
    const fx = vy + 16;
    R(g, 0, fx, W, 10, '#5e2a52'); R(g, 0, fx, W, 1, '#8a3f78'); R(g, 0, fx + 9, W, 1, '#fe0178');
    if (W >= 150) M().escreve(g, 'GINÁSIO POLIESPORTIVO', Math.round(W / 2), fx + 2, '#ffffff', { alinha: 'c' });
    // o placar eletrônico no meio
    if (placar) {
      const pw = 66, ph = 17, px = Math.round(W / 2 - pw / 2), py = Math.min(fx + 14, fy - 46 - ph);
      {
        R(g, px - 1, py - 1, pw + 2, ph + 2, '#fe0178'); R(g, px, py, pw, ph, '#1d0b20'); R(g, px, py, pw, 1, '#3a1640');
        M().escreve(g, String(placar[0]), px + 14, py + 5, '#ffcf4a', { alinha: 'c' }); M().escreve(g, String(placar[1]), px + pw - 14, py + 5, '#ffcf4a', { alinha: 'c' });
        M().escreve(g, '×', px + pw / 2, py + 5, '#7f8696', { alinha: 'c' });
        R(g, px + 3, py + 3, 1, 1, '#ff5a5a'); R(g, px + pw - 4, py + 3, 1, 1, '#5ad1ff');
      }
    }
    // a arquibancada (3 degraus) com a torcida: cabeças e ombros que pulam nos pontos
    const ay = fy - 40;
    for (let k = 0; k < 3; k++) { const y = ay + k * 9; R(g, 0, y + 7, W, 2, '#9a9a96'); R(g, 0, y + 9, W, 1, '#7c7c78'); }
    R(g, 0, ay + 27, W, 3, '#8a8a86');
    const cores = ['#7b2f8e', '#fe0178', '#5e2a52', '#9b59b6', '#b84a8e'];
    const peles = ['#f2c8a0', '#e0ac7e', '#c98e66', '#a86f4c', '#8d5a3b'];
    for (let k = 0; k < 3; k++) for (let x = 3 + (k % 2) * 5; x < W - 3; x += 10) {
      const h = Math.sin(x * 12.9898 + k * 78.233) * 43758.5453, r = h - Math.floor(h);
      if (r < 0.5) continue; // (torcida mais espaçada: o fundo fica limpo)
      const pula = vibra > 0 ? Math.round(Math.abs(Math.sin(t * 14 + x)) * 2 * vibra) : (Math.sin(t * 2 + x) > 0.96 ? 1 : 0);
      const y = ay + k * 9 + 1 - pula;
      R(g, x, y + 3, 5, 3, cores[Math.floor(r * 97) % cores.length]); R(g, x + 1, y, 3, 3, peles[Math.floor(r * 31) % peles.length]); R(g, x + 1, y, 3, 1, r > 0.6 ? '#2a1c16' : '#6b4a2a');
    }
    // as placas de propaganda na beira da quadra
    R(g, 0, fy - 12, W, 10, '#2a0f2e'); R(g, 0, fy - 12, W, 1, '#682a52'); R(g, 0, fy - 3, W, 1, '#fe0178');
    for (let x = 12; x < W; x += 140) { if (DL.logoTrivento) DL.logoTrivento(g, x + 3, fy - 7, 3); M().escreve(g, 'TRIVENTO', x + 9, fy - 10, '#ffffff'); }
  }
  // o chão da quadra (de lado): a faixa do piso com as tábuas, as linhas brancas e a margem verde
  function piso(g, W, fy, bottom, X) {
    const R = M().R;
    R(g, 0, fy - 2, W, bottom - fy + 2, '#4a1f45');
    const a = X(4), b = X(V.W - 4);
    R(g, a, fy - 2, b - a, 12, '#d9783f');
    for (let y = fy - 2; y < fy + 10; y += 3) R(g, a, y, b - a, 1, y % 2 ? '#cf6f38' : '#e0854b');
    R(g, a, fy - 2, b - a, 1, '#f0a06a');
    R(g, a, fy + 10, b - a, 2, '#9c4c26');
    R(g, 0, fy + 12, W, bottom - fy - 12, '#36173a');
    for (const x of [4, V.W - 5, V.REDE_X - 52, V.REDE_X + 52]) R(g, X(x), fy - 2, 1, 12, '#fff6e6');
    R(g, a, fy + 3, b - a, 1, '#fff6e6');
  }
  function rede(g, X, Y, fy, mexe) {
    const R = M().R, nx = X(V.REDE_X), top = Y(V.REDE_TOPO);
    // o poste (do chão até um pouco acima da fita) e a antena listrada
    R(g, nx - 1, top - 4, 3, fy + 4 - top + 4, '#8b929c'); R(g, nx - 1, top - 4, 1, fy + 4 - top + 4, '#c8ced6');
    for (let k = 0; k < 4; k++) R(g, nx, top - 16 + k * 3, 1, 3, k % 2 ? '#ffffff' : '#e23a3a');
    // a rede (vista de lado: uma faixa estreita de malha) e a fita branca de cima
    const ond = mexe > 0 ? Math.round(Math.sin(mexe * 40) * 1.5 * mexe) : 0;
    for (let y = top + 2; y < top + 20; y++) for (let x = -2; x <= 2; x++) if ((x + y) % 2 === 0) R(g, nx + x + (y > top + 6 ? ond : 0), y, 1, 1, 'rgba(30,32,40,0.8)');
    R(g, nx - 3, top, 7, 2, '#ffffff'); R(g, nx - 3, top + 2, 7, 1, '#c9ced6');
    R(g, nx - 2, top + 20, 5, 1, '#ffffff');
  }

  /* ---------------------------------------------------------------- abertura */
  function abertura() {
    const P = DL.Padrao;
    return P.telaAbertura({
      tituloBarra: 'Educação Física · Vôlei', tituloCurto: ['Vôlei'], titulo: 'VÔLEI', subtitulo: 'Escolha a dificuldade',
      fundo: (g, t) => Ef().fundoAbertura(g, M().W, M().H, t),
      opcoes: ORDEM.map((id) => ({ id, nome: V.MODOS[id].nome, frase: DESC[id], desenho: (g, x, y, w, h, t) => cartaz(g, id, x, y, w, h, t),
        estrelas: () => perfil().salvo.estrelasNivel('volei', 'partida', id) })),
      escolher: (op) => comecar(op.id),
      botoes: P.botoesBaixo([
        { rotulo: 'Treino', icone: 'livro', acao: () => abreTreino(null) },
        { rotulo: 'Voltar', icone: 'voltar', cor: M().COR.creme, acao: () => M().fechar() },
      ]),
    });
  }
  // o cartaz de cada dificuldade: o professor no ar, cada vez mais alto e mais perto da rede
  function cartaz(g, id, x, y, w, h, t) {
    const R = M().R, chao = y + h - 3, nx = x + Math.round(w * 0.62);
    R(g, x, y, w, h, '#e7e4da'); R(g, x, y + 3, w, 4, '#87a865');
    R(g, x, chao - 1, w, 4, '#d9783f'); R(g, x, chao - 1, w, 1, '#f0a06a');
    R(g, nx, chao - 22, 1, 22, '#8b929c'); R(g, nx - 2, chao - 22, 5, 1, '#ffffff');
    for (let yy = chao - 21; yy < chao - 12; yy++) if (yy % 2) R(g, nx - 1, yy, 3, 1, 'rgba(30,32,40,0.7)');
    const salto = id === 'facil' ? 0 : id === 'medio' ? 5 : 9, fr = quadro(Ef().LOOKS.professor, 'right', salto ? 'reach' : 'idle');
    const bx = nx - (id === 'dificil' ? 10 : 18) - 6, py = chao - salto - Math.round(Math.abs(Math.sin(t * 2.2)) * (salto ? 2 : 0));
    g.drawImage(fr, bx - DL.CHAR.AX, py - DL.CHAR.AY);
    bola(g, bx + 9, py - 30 + (id === 'facil' ? 6 : 0), t * 6);
  }

  /* ---------------------------------------------------------------- o TREINO (tutorial jogável) */
  // 5 passos, um de cada vez: o jogo só segue quando você faz. No celular o botão certo pisca; no computador as
  // teclas aparecem desenhadas. 'teclas': { k } = uma tecla (esq/dir/cima são setas), { t } = um texto entre elas.
  const PASSOS = [
    { id: 'andar', titulo: 'ANDAR', alvo: ['esq', 'dir'],
      pc: 'Ande pela quadra.', toque: 'Segure as setas (embaixo, à esquerda) para andar. Ou arraste o dedo na quadra.',
      teclas: [{ k: 'esq' }, { k: 'dir' }, { t: 'ou' }, { k: 'A' }, { k: 'D' }] },
    { id: 'pular', titulo: 'PULAR', alvo: ['pul'], meta: 2,
      pc: 'Pule duas vezes.', toque: 'Toque em PULAR duas vezes.',
      teclas: [{ k: 'cima' }, { t: 'ou' }, { k: 'W' }] },
    { id: 'receber', titulo: 'RECEBER', alvo: ['bat'],
      pc: 'O professor vai sacar. Fique embaixo da bola (siga a marca no chão) e bata quando ela chegar.', toque: 'O professor vai sacar. Fique embaixo da bola (siga a marca no chão) e toque em BATER quando ela chegar.',
      teclas: [{ k: 'ESPAÇO' }] },
    { id: 'cortar', titulo: 'CORTAR', alvo: ['pul', 'bat'],
      pc: 'Receba de novo: a bola sobe perto da rede. Corra até ela, pule e bata no ar!', toque: 'Receba de novo: a bola sobe perto da rede. Corra até ela, toque em PULAR e, no ar, em BATER!',
      teclas: [{ k: 'cima' }, { t: 'e no ar' }, { k: 'ESPAÇO' }] },
    { id: 'sacar', titulo: 'SACAR', alvo: ['bat'],
      pc: 'Agora o saque é seu. Bata para sacar.', toque: 'Agora o saque é seu. Toque em BATER para sacar.',
      teclas: [{ k: 'ESPAÇO' }] },
  ];
  // uma tecla do teclado em pixel art (devolve a largura)
  function teclaPx(g, x, y, k, aceso) {
    const R = M().R, C = M().COR, seta = k === 'esq' || k === 'dir' || k === 'cima', w = seta || k.length === 1 ? 13 : M().larg(k, 1) + 10, h = 13;
    R(g, x, y, w, h, C.contorno); R(g, x + 1, y + 1, w - 2, h - 2, aceso ? '#ffe9a0' : '#f6ecd2'); R(g, x + 1, y + h - 3, w - 2, 2, aceso ? '#e0b84a' : '#cdbf9c');
    const cx = x + Math.floor(w / 2), cy = y + 5;
    if (k === 'cima') for (let i = 0; i < 4; i++) R(g, cx - i, cy - 2 + i, 1 + 2 * i, 1, C.tinta);
    else if (seta) { const d = k === 'esq' ? -1 : 1; for (let i = 0; i < 4; i++) R(g, cx - d * 2 + d * i, cy - 3 + i, 1, 7 - 2 * i, C.tinta); }
    else M().escreve(g, k, cx, y + 3, C.tinta, { alinha: 'c' });
    return w;
  }
  function abreTreino(depois) { M().ir(telaPartida('facil', { treino: true, depois })); }

  /* ---------------------------------------------------------------- instruções */
  function comecar(modo) {
    const P = DL.Padrao, vai = () => M().ir(telaPartida(modo));
    const s = perfil().salvo.le(); if (!(s.vistos && s.vistos.treinoVolei)) abreTreino(modo); else vai();
  }

  /* ---------------------------------------------------------------- a partida */
  function telaPartida(modo, op) {
    const P = DL.Padrao;
    let partida = null, s = null, ui = null, t = 0, fimT = -1;
    const tec = { e: false, d: false }, B = { esq: null, dir: null, pul: null, bat: null, pulaT: null };
    let toqueMov = 0, alvoArrasto = null, pular = false, bater = false;
    const cam = { x: 0, up: 0 }, fx = { parts: [], treme: 0, rede: 0, vibra: 0, rastro: [] };
    let ultimoLado = null;
    // o treino: em que passo está, o progresso do passo e se você está no teclado ou no toque
    const treino = !!(op && op.treino);
    let passo = 0, passoT = 0, prog = 0, andou = 0, xAntes = null, treinoFim = -1;
    let entrada = window.matchMedia && window.matchMedia('(pointer: coarse)').matches ? 'toque' : 'pc';
    const passoAt = () => (treino ? PASSOS[passo] || null : null);

    function lay() {
      const W = M().W, H = M().H, top = J().topo(), ch = 30, cy = H - ch - 4;
      // a quadra é desenhada num buffer em pixels da arte e ampliada por Z (2× no celular em pé, que tem altura
      // de sobra: bonecos grandes e a câmera acompanha a bola; 1× deitado e no computador)
      const Z = M().emPe() && cy - top >= 250 ? 2 : 1;
      const bw = Math.ceil(W / Z), bh = Math.ceil((cy - top) / Z), fyb = bh - Math.ceil(8 / Z);
      const cabe = bw >= V.W + 4;
      const ox = cabe ? Math.floor((bw - V.W) / 2) : -Math.round(cam.x);
      const sh = fx.treme > 0 ? Math.round(Math.sin(t * 90) * 2 * Math.min(1, fx.treme * 6)) : 0;
      const Xb = (x) => Math.round(x) + ox + sh, Yb = (y) => Math.round(y - V.CHAO) + fyb;
      const X = (x) => Xb(x) * Z, Y = (y) => top + Yb(y) * Z, fy = top + fyb * Z, fy0 = fy;
      // os botões: ◀ ▶ à esquerda, PULAR e BATER à direita
      const qw = Math.min(46, Math.floor((W - 16) / 5)), gw = Math.min(70, Math.floor((W - 2 * qw - 20) / 2));
      B.esq = [4, cy, qw, ch]; B.dir = [8 + qw, cy, qw, ch]; B.bat = [W - 4 - gw, cy, gw, ch]; B.pul = [W - 8 - 2 * gw, cy, gw, ch];
      return { W, H, top, cy, fy, fy0, ox, cabe, X, Y, Z, bw, bh, fyb, b: { X: Xb, Y: Yb } };
    }
    function camera(dt) {
      const l = lay();
      if (!l.cabe && s) {
        const foco = s.bola ? s.bola.x * 0.55 + s.jogador.x * 0.45 : s.jogador.x;
        const alvo = Math.max(-6, Math.min(V.W + 6 - l.bw, foco - l.bw / 2));
        cam.x += (alvo - cam.x) * Math.min(1, dt * 4);
      }
    }
    const fala = (texto, humor, dur) => { if (ui && ui.guia) ui.guia.fala(texto, humor, dur); };
    let aviso = null, avisoT = 0;
    const avisa = (txt) => { aviso = txt; avisoT = 3.5; };
    function proximoPasso(l) {
      passo++; passoT = 0; prog = 0; aviso = null; avisoT = 0;
      M().flutua('MUITO BEM!', l.W / 2, l.top + 64, M().COR.verdeC, 2); faiscas(s.jogador.x, V.CHAO - 30, 10, ['#fe0178', '#ffe08a', '#ffffff'], 60);
      if (DL.sfx && DL.sfx.chord) DL.sfx.chord(passo);
      const p = passoAt();
      if (!p) { treinoFim = 0; M().banner('TREINO COMPLETO!', '#fe0178', 1.8); DL.Padrao.primeiraVez(perfil(), 'treinoVolei'); return; }
      if (p.id === 'receber' || p.id === 'cortar') partida.forcarSaque('professor');
      if (p.id === 'sacar') partida.forcarSaque('jogador');
    }
    function passoTreino(dt, l) {
      const p = passoAt(); if (!p || treinoFim >= 0) return;
      passoT += dt; avisoT = Math.max(0, avisoT - dt); if (!avisoT) aviso = null;
      ui.missao.set('bola', 'Treino ' + (passo + 1) + '/' + PASSOS.length + ': ' + p.titulo.charAt(0) + p.titulo.slice(1).toLowerCase());
      if (p.id === 'andar') { if (xAntes != null) andou += Math.abs(s.jogador.x - xAntes); xAntes = s.jogador.x; prog = Math.min(1, andou / 60); if (andou >= 60) proximoPasso(l); return; }
      for (const e of s.eventos) {
        if (p.id === 'pular' && e.tipo === 'pulo' && e.lado === 'jogador') { prog++; if (prog >= p.meta) { proximoPasso(l); return; } }
        if (p.id === 'receber') {
          if ((e.tipo === 'manchete' || e.tipo === 'toque') && e.lado === 'jogador') { proximoPasso(l); return; }
          if (e.tipo === 'ponto') { avisa('Quase! Fique embaixo da marca rosa e bata quando a bola chegar.'); partida.forcarSaque('professor'); passoT = 0.4; }
        }
        if (p.id === 'cortar') {
          if (e.tipo === 'cortada' && e.lado === 'jogador') { proximoPasso(l); return; }
          if (e.tipo === 'manchete' && e.lado === 'jogador') avisa('Isso! Agora corra até a bola, pule e bata no ar!');
          if (e.tipo === 'ponto') { avisa('De novo: receba, corra até a bola perto da rede, pule e bata no ar.'); partida.forcarSaque('professor'); passoT = 0.4; }
        }
        if (p.id === 'sacar' && e.tipo === 'saque' && e.lado === 'jogador') { proximoPasso(l); return; }
      }
    }
    // o painel do passo (em cima da quadra) e o destaque nos botões certos
    function desenhaTreino(g, l) {
      const p = passoAt(); if (!p) return;
      const R = M().R, C = M().COR, pc = entrada === 'pc';
      // os botões certos piscam com uma moldura rosa e uma mãozinha (setinha) pulando em cima
      const pisca = Math.floor(t * 4) % 2;
      for (const k of p.alvo) {
        const r = B[k]; if (!r) continue;
        const m = 2 + pisca;
        R(g, r[0] - m, r[1] - m, r[2] + 2 * m, 2, '#fe0178'); R(g, r[0] - m, r[1] + r[3] + m - 2, r[2] + 2 * m, 2, '#fe0178');
        R(g, r[0] - m, r[1] - m, 2, r[3] + 2 * m, '#fe0178'); R(g, r[0] + r[2] + m - 2, r[1] - m, 2, r[3] + 2 * m, '#fe0178');
        if (!pc) { const ax = r[0] + Math.round(r[2] / 2), ay = r[1] - 12 - Math.round(Math.abs(Math.sin(t * 6)) * 3); for (let i = 0; i < 5; i++) R(g, ax - 4 + i, ay + i, 9 - 2 * i, 1, i === 0 ? C.contorno : '#fe0178'); R(g, ax - 1, ay - 4, 3, 4, '#fe0178'); }
      }
      // a marca no chão onde a bola vai cair (receber/cortar), do seu lado
      if ((p.id === 'receber' || p.id === 'cortar') && s.bola && s.bola.x > V.REDE_X - 4) {
        const x = l.X(s.bola.x), y = l.fy + 2 * l.Z, w = (6 + pisca * 2) * l.Z;
        R(g, x - w, y, 2 * w, l.Z, '#fe0178'); R(g, x - l.Z, y - 3 * l.Z, 2 * l.Z, 2 * l.Z, '#fe0178');
      }
      // o painel
      const pw = Math.min(l.W - 8, 250), px = l.W >= pw + 90 ? Math.round((l.W - pw - 74) / 2) : Math.round((l.W - pw) / 2), py = l.top + 3;
      // (o aviso de erro entra no lugar do texto do passo: o painel não cresce e não cobre a quadra)
      const texto = aviso || (pc ? p.pc : p.toque), linhas = M().quebra(texto, pw - 12, 1), lav = [];
      const temTeclas = pc && p.teclas, ph = 15 + (linhas.length + lav.length) * 9 + (temTeclas ? 17 : 0) + 3;
      M().caixa(g, px, py, pw, ph, C.creme);
      R(g, px + 2, py + 2, pw - 4, 11, '#5e2a52');
      M().escreve(g, 'TREINO ' + (passo + 1) + '/' + PASSOS.length + ' · ' + p.titulo, px + 6, py + 4, '#ffffff');
      // as bolinhas dos passos (feito = rosa)
      for (let i = 0; i < PASSOS.length; i++) R(g, px + pw - 8 - (PASSOS.length - 1 - i) * 6, py + 6, 4, 4, i < passo ? '#fe0178' : i === passo ? (pisca ? '#ffe08a' : '#ffffff') : '#8a5a78');
      linhas.forEach((ln, i) => M().escreve(g, ln, px + 6, py + 16 + i * 9, aviso ? '#c2185b' : C.tinta));
      lav.forEach((ln, i) => M().escreve(g, ln, px + 6, py + 16 + (linhas.length + i) * 9, '#c2185b'));
      if (temTeclas) {
        let x = px + 6; const y = py + 16 + (linhas.length + lav.length) * 9 + 2;
        for (const tk of p.teclas) { if (tk.k) x += teclaPx(g, x, y, tk.k, pisca && passoT > 0.5) + 3; else { M().escreve(g, tk.t, x + 1, y + 3, C.cinzaE); x += M().larg(tk.t, 1) + 5; } }
      }
      // o progresso do passo (andar: a barrinha; pular: 1/2)
      const fimTit = px + 6 + M().larg('TREINO ' + (passo + 1) + '/' + PASSOS.length + ' · ' + p.titulo, 1) + 4; // (o progresso só se couber ao lado do título)
      if (p.id === 'andar' && px + pw - 12 - PASSOS.length * 6 - 30 > fimTit) { const bw = 30, bx = px + pw - 12 - PASSOS.length * 6 - bw, by = py + 6; R(g, bx - 1, by - 1, bw + 2, 5, C.contorno); R(g, bx, by, Math.round(bw * prog), 3, '#fe0178'); }
      if (p.id === 'pular' && px + pw - 12 - PASSOS.length * 6 - 16 > fimTit) M().escreve(g, prog + '/' + p.meta, px + pw - 12 - PASSOS.length * 6 - 16, py + 4, '#ffe08a');
      const bw2 = M().larg('Pular treino', 1) + 12, lado = px + pw + 4 + bw2 <= l.W - 3;
      B.pulaT = lado ? [px + pw + 4, py, bw2, 18] : [px + pw - bw2, py + ph + 3, bw2, 18];
      botao(g, B.pulaT, 'Pular treino', false, false);
    }
    function pularTreino() { passo = PASSOS.length; treinoFim = 1.2; DL.Padrao.primeiraVez(perfil(), 'treinoVolei'); M().banner('BOM JOGO!', '#fe0178', 1); }
    function faiscas(x, y, n, cores, forca) {
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + Math.random() * 0.4, v = forca * (0.6 + Math.random() * 0.6); fx.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - forca * 0.3, g: 160, vida: 0.35 + Math.random() * 0.2, t: 0, cor: cores[i % cores.length], s: i % 3 ? 1 : 2 }); }
    }
    function poeira(x, n) { for (let i = 0; i < n; i++) fx.parts.push({ x: x + (Math.random() - 0.5) * 6, y: V.CHAO - 1, vx: (Math.random() - 0.5) * 50, vy: -10 - Math.random() * 25, g: 40, vida: 0.4 + Math.random() * 0.3, t: 0, cor: ['#e8d3b0', '#d6bb92', '#c4a57c'][i % 3], s: i % 2 ? 2 : 1 }); }

    const tela = {
      titulo: treino ? 'Vôlei · Treino' : 'Vôlei · ' + V.MODOS[modo].nome, tituloCurto: ['Vôlei'], pontos: !treino, guiaNaCena: true,
      entrar() {
        if (partida) return;
        J().dificuldade = modo;
        partida = treino ? V.criar(modo, { treino: true, podeSacar: () => { const p = passoAt(); return !!p && (p.id === 'receber' || p.id === 'cortar') && passoT > 1; } }) : V.criar(modo);
        s = partida.estado();
        ui = P.partida({ grupo: 'volei', id: 'partida', tempoAlvo: 150, icone: 'bola', texto: treino ? 'Treino' : 'Prepare-se para o saque' });
        if (!treino) fala('Primeiro a 5 vence!', 'fala', 2);
      },
      sair() { toqueMov = 0; alvoArrasto = null; tec.e = tec.d = false; },
      redimensiona() { lay(); },
      ajuda() { lay(); if (treino) { const p = passoAt(); if (p) avisa(entrada === 'pc' ? p.pc : p.toque); return; } M().dica(() => B.pul[0] + B.pul[2] / 2, () => B.pul[1] + 6); fala('Manchete no chão; depois pule perto da rede e BATA no ar!', 'fala', 3.4); },
      update(dt) {
        t += dt;
        if (!partida) return;
        fx.treme = Math.max(0, fx.treme - dt); fx.rede = Math.max(0, fx.rede - dt); fx.vibra = Math.max(0, fx.vibra - dt * 0.8);
        for (const p of fx.parts) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
        fx.parts = fx.parts.filter((p) => p.t < p.vida);
        if (treinoFim >= 0) { treinoFim += dt; camera(dt); if (treinoFim > 2 && treinoFim < 9) { treinoFim = 9; const d = op.depois; if (d) M().ir(telaPartida(d)); else M().ir(abertura()); } return; }
        if (fimT >= 0) { fimT += dt; camera(dt); if (fimT > 1.8 && fimT < 9) { fimT = 9; M().ir(resultado(modo, s)); } return; }
        let mov = toqueMov || ((tec.d ? 1 : 0) - (tec.e ? 1 : 0));
        if (!mov && alvoArrasto != null && s) { const d = alvoArrasto - s.jogador.x; mov = Math.abs(d) > 3 ? Math.sign(d) : 0; }
        s = partida.atualizar(dt, { mover: mov, pular, bater });
        pular = false; bater = false;
        camera(dt);
        const l = lay();
        for (const e of s.eventos) {
          const ex = e.x != null ? l.X(e.x) : l.W / 2, ey = e.y != null ? l.Y(e.y) : l.fy - 40;
          if (e.tipo === 'cortada') {
            fx.treme = 0.2; faiscas(e.x, e.y, 12, ['#ffffff', '#ffe08a', '#ffcf4a'], 90);
            if (e.lado === 'jogador') { J().acerto(ex, ey - 6, { base: 150 }); M().flutua('CORTADA!', ex, ey - 18, M().COR.amarelo, 1.4); }

          } else if (e.tipo === 'manchete' || e.tipo === 'toque' || e.tipo === 'ataque') {
            faiscas(e.x, e.y, 5, ['#ffffff', '#f6c935'], 40);
            if (e.lado === 'jogador') J().acerto(ex, ey - 6);
          } else if (e.tipo === 'saque') { faiscas(e.x, e.y, 4, ['#ffffff'], 30); if (DL.sfx) DL.sfx.blip(); }
          else if (e.tipo === 'rede') { fx.rede = 0.35; if (DL.sfx) DL.sfx.door(); }
          else if (e.tipo === 'chao') { poeira(e.x, e.forte ? 12 : 7); if (e.forte) fx.treme = Math.max(fx.treme, 0.15); }
          else if (e.tipo === 'ponto') {
            fx.vibra = 1;
            if (treino) { /* (o treino decide abaixo) */ }
            else if (e.lado === 'jogador') { J().acerto(l.X(s.jogador.x), l.Y(V.CHAO - 40), { base: 200 }); M().flutua('PONTO!', l.W / 2, l.top + 40, M().COR.verdeC, 2); }
            else J().erro(l.X(s.professor.x), l.Y(V.CHAO - 30), null);
          }
          if (e.tipo === 'cortada' || e.tipo === 'manchete' || e.tipo === 'toque' || e.tipo === 'ataque') ultimoLado = e.tipo === 'cortada' && e.lado === 'jogador' ? 'cortada-jogador' : null;
        }
        // o rastro da bola rápida
        if (s.bola && Math.hypot(s.bola.vx, s.bola.vy) > 190) fx.rastro.unshift([s.bola.x, s.bola.y]); else fx.rastro.length = 0;
        fx.rastro.length = Math.min(fx.rastro.length, 4);
        if (treino) { passoTreino(dt, l); return; }
        ui.missao.set('bola', !s.bola ? (s.saque === 'jogador' ? 'Seu saque: toque em BATER' : 'Prepare-se para o saque') : (s.ultimoToque === 'jogador' && s.toques.jogador === 1 ? 'Pule e corte!' : 'Levante e corte!'));
        if (s.vencedor && fimT < 0) {
          fimT = 0;
          if (s.vencedor === 'jogador') { M().banner('VOCÊ VENCEU!', '#fe0178', 1.6); }
          else { M().banner('FIM DE JOGO', M().COR.roxo, 1.6); }
        }
      },
      draw(g) {
        let l = lay();
        const R = M().R;
        const tela0 = g, bufC = BUF.c && BUF.c.width === l.bw && BUF.c.height === l.bh ? BUF.c : (BUF.c = DL.mk ? DL.mk(l.bw, l.bh) : Object.assign(document.createElement('canvas'), { width: l.bw, height: l.bh }));
        g = bufC.getContext('2d'); g.clearRect(0, 0, l.bw, l.bh);
        const lt = l; { const b = l.b; l = { W: l.bw, top: 0, cy: l.bh, fy: l.fyb, X: b.X, Y: b.Y }; }
        arena(g, l.W, 0, l.fy, t, s && !treino ? [s.pontosProfessor, s.pontosJogador] : null, fx.vibra); // (o fundo na mesma escala dos atletas)
        piso(g, l.W, l.fy, l.cy, l.X);
        if (s) {
          // as sombras no chão (encolhem com a altura) e a bola atrás da rede quando está do outro lado não muda: é 2D
          for (const a of [s.professor, s.jogador]) { const w = Math.max(5, 11 - Math.round((V.CHAO - a.y) / 8)); R(g, l.X(a.x) - (w >> 1), l.fy, w, 1, 'rgba(40,20,10,0.35)'); }
          if (s.bola) { const w = Math.max(2, 7 - Math.round((V.CHAO - s.bola.y) / 20)); R(g, l.X(s.bola.x) - (w >> 1), l.fy, w, 1, 'rgba(40,20,10,0.35)'); }
          atleta(g, l, s.professor, Ef().LOOKS.professor, 'right', t);
          atleta(g, l, s.jogador, meuLook(), 'left', t);
        }
        rede(g, l.X, l.Y, l.fy, fx.rede);
        if (s) {
          // o rastro e a bola (no saque, ela fica na mão de quem saca)
          fx.rastro.forEach(([x, y], i) => { const k = 3 - i; if (k > 0 && i > 0) R(g, l.X(x) - (k >> 1), l.Y(y) - (k >> 1), k, k, i % 2 ? '#fff6c8' : '#f6c935'); });
          if (s.bola) {
            const by = l.Y(s.bola.y);
            if (by < l.top + 4) { // acima da tela: a setinha mostra onde ela vai descer
              const x = l.X(s.bola.x), y = l.top + 2;
              R(g, x - 4, y, 9, 1, '#ffffff'); R(g, x - 3, y + 1, 7, 1, '#ffffff'); R(g, x - 2, y + 2, 5, 1, '#f6c935'); R(g, x - 1, y + 3, 3, 1, '#f6c935'); R(g, x, y + 4, 1, 1, '#2b2a33');
            } else bola(g, l.X(s.bola.x), by, s.bola.giro);
          }
          else { const q = s[s.saque], d = s.saque === 'jogador' ? -1 : 1; bola(g, l.X(q.x + d * 6), l.Y(q.y - 22) - Math.round(Math.abs(Math.sin(t * 5)) * 3), 0); }
        }
        for (const p of fx.parts) { const k = p.t / p.vida, sz = k > 0.6 ? 1 : p.s; R(g, l.X(p.x), l.Y(p.y), sz, sz, p.cor); }
        g = tela0; g.imageSmoothingEnabled = false; g.drawImage(bufC, 0, lt.top, l.W * lt.Z, l.cy * lt.Z);
        l = lt;
        if (ui && ui.guia && s) ui.guia.draw(g, [Math.max(40, Math.min(l.W - 40, l.X(s.professor.x))), Math.max(l.top + 30, l.Y(s.professor.y) - 36)]);
        botao(g, B.esq, '<', !!(toqueMov < 0 || tec.e)); botao(g, B.dir, '>', !!(toqueMov > 0 || tec.d));
        botao(g, B.pul, 'PULAR', false, false); botao(g, B.bat, 'BATER', false, true);
        if (treino) desenhaTreino(g, l);
        if (ui) ui.missao.draw(g);
      },
      toque(tipo, x, y) {
        if (tipo === 'down') entrada = 'toque';
        if (treino && tipo === 'down' && B.pulaT && passoAt() && M().dentro(x, y, B.pulaT)) { pularTreino(); return; }
        if (!partida || fimT >= 0) return;
        const l = lay(), em = (r) => M().dentro(x, y, r), wx = x / l.Z - l.ox;
        if (tipo === 'down') {
          if (em(B.esq)) { toqueMov = -1; return; }
          if (em(B.dir)) { toqueMov = 1; return; }
          if (em(B.pul)) { pular = true; J().tocou(); return; }
          if (em(B.bat)) { bater = true; J().tocou(); return; }
          if (y > l.top && y < l.cy - 2 && wx >= V.REDE_X) { alvoArrasto = wx; J().tocou(); }
        } else if (tipo === 'move') {
          if (alvoArrasto != null && wx >= V.REDE_X) alvoArrasto = wx;
        } else {
          if (!em(B.bat) && !em(B.pul)) toqueMov = 0;
          alvoArrasto = null;
        }
      },
      tecla(ev) {
        if (M().confirmandoSair()) return false;
        entrada = 'pc';
        const c = ev.code;
        if (c === 'ArrowLeft' || c === 'KeyA') { tec.e = true; J().tocou(); return true; }
        if (c === 'ArrowRight' || c === 'KeyD') { tec.d = true; J().tocou(); return true; }
        if ((c === 'ArrowUp' || c === 'KeyW' || c === 'KeyK') && fimT < 0) { if (!ev.repeat) pular = true; J().tocou(); return true; }
        if ((c === 'Space' || c === 'Enter' || c === 'KeyE' || c === 'KeyJ') && fimT < 0) { if (!ev.repeat) bater = true; J().tocou(); return true; }
        return false;
      },
      teclaSolta(ev) {
        const c = ev.code;
        if (c === 'ArrowLeft' || c === 'KeyA') tec.e = false;
        if (c === 'ArrowRight' || c === 'KeyD') tec.d = false;
      },
      _teste: { passo: () => (treino ? (passoAt() ? passoAt().id : 'fim') : null), estado: () => s, partida: () => partida, lay: () => lay(), B, cmd: (o) => { if (o.pular) pular = true; if (o.bater) bater = true; if (o.mover != null) toqueMov = o.mover; } },
    };
    return tela;
  }

  const BUF = { c: null };
  const ANDA = { left: null, right: null }; // (a posição do quadro anterior: andou = quadro de andar)
  // um atleta com o boneco do jogo: andando, agachado na manchete, no ar com o braço (cortada), comemorando
  function atleta(g, l, a, look, dir, t) {
    let pose = 'idle';
    if (a.anim === 'comemora') pose = Math.floor(t * 5) % 2 ? 'danceA' : 'danceB';
    else if (a.noAr) pose = 'reach';
    else if (a.anim === 'manchete') pose = 'agacha1';
    else if (a.anim) pose = 'reach';
    else { const antes = ANDA[dir]; if (antes != null && Math.abs(antes - a.x) > 0.05) pose = 'walk' + (((Math.floor(a.x / 6.5) % 4) + 4) % 4); }
    ANDA[dir] = a.x;
    const fr = quadro(look, dir, pose), x = l.X(a.x), y = l.Y(a.y);
    g.drawImage(fr, x - DL.CHAR.AX, y - DL.CHAR.AY);
    if (a.anim === 'cortada') { // o "golpe": um arco de pixels brancos na frente do braço
      const d = dir === 'right' ? 1 : -1, R = M().R;
      for (let i = 0; i < 6; i++) { const an = -1.2 + i * 0.35; R(g, x + d * Math.round(6 + Math.cos(an) * 8), y - 30 + Math.round(Math.sin(an) * 8), 1, 1, i % 2 ? '#ffffff' : '#ffe08a'); }
    }
  }
  function botao(g, r, rotulo, aceso, principal) {
    if (!r) return;
    const C = M().COR, [x, y, w, h] = r;
    M().caixa(g, x, y + (aceso ? 1 : 0), w, h - (aceso ? 1 : 0), principal ? C.amarelo : aceso ? C.cremeE : C.creme, { sombra: !aceso });
    if (rotulo === '<' || rotulo === '>') {
      const cx = x + Math.round(w / 2), cy = y + Math.round(h / 2) + (aceso ? 1 : 0), d = rotulo === '<' ? -1 : 1;
      for (let i = 0; i < 6; i++) M().R(g, cx - d * 3 + d * i, cy - 6 + i, 1, 12 - 2 * i, C.tinta);
    } else M().escreve(g, rotulo, x + w / 2, y + Math.round(h / 2) - 3, C.tinta, { alinha: 'c' });
  }

  /* ---------------------------------------------------------------- o fim */
  function resultado(modo, s) {
    if (DL.Objetivos) DL.Objetivos.concluir('mg:volei');
    const venceu = s.vencedor === 'jogador', folgado = venceu && s.pontosProfessor <= 2;
    return DL.Padrao.resultado({
      titulo: 'Vôlei · ' + V.MODOS[modo].nome, grupo: 'volei', id: 'partida', tempoAlvo: 150,
      estrelas: 1 + (venceu ? 1 : 0) + (folgado ? 1 : 0),
      linhas: [
        { icone: 'bola', nome: 'Cortadas', valor: String(s.cortadas), ok: s.cortadas > 0, bonus: 0 },
        { icone: 'estrela', nome: 'Vitória', valor: venceu ? 'venceu!' : 'perdeu', ok: venceu, bonus: venceu ? 300 : 0 },
        { icone: 'coracao', nome: 'Placar', valor: s.pontosJogador + ' × ' + s.pontosProfessor, ok: folgado, bonus: folgado ? 300 : 0 },
      ],
      deNovo: () => M().ir(telaPartida(modo)),
      voltar: () => M().ir(abertura()), voltarRotulo: 'Outra dificuldade',
    });
  }

  /* ---------------------------------------------------------------- entrada (a mesma de antes) */
  function abrir(game) {
    if (!V) throw new Error('A lógica do vôlei não carregou.');
    if (!M() || !DL.Padrao || !Ef()) throw new Error('A moldura dos minigames não carregou.');
    if (aberto) return;
    jogo = game || DL.game || null;
    aberto = true;
    DL.Padrao.abrir(jogo, abertura(), perfil(), () => { aberto = false; jogo = null; }, { tema: 'trivento', cheia: true });
    if (DL.sfx) DL.sfx.blip();
  }
  function fechar() { if (aberto && M().aberto()) M().fechar(); aberto = false; }

  DL.Volei = Object.freeze({ abrir, fechar, aberto: () => aberto });
})();
