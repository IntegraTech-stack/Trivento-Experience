/* Trivento Experience — a JANELA dos minigames de ENGENHARIA (Ponte, Acenda a cidade, Engrenagens), no mesmo
   visual dos minigames de Biomedicina (DL.Bio, biomedicina/molde.js).

   O que vem da Biomedicina (só usado, nada lá foi mudado): a fonte de pixels com acentos (Bio.escreve), as
   caixas e os botões (Bio.caixa, Bio.Botao), as cores (Bio.COR), os ícones e as estrelas (Bio.Arte), as
   medalhas (Bio.Px, 'medalha_bronze/prata/ouro') e a carta de figurinha com raridade (Bio.Jogo.carta).
   O que é daqui (para não misturar com o progresso da Biomedicina): o canvas, o laço, o toque, as telas,
   o resultado, as figurinhas da Engenharia e onde elas ficam salvas ('venti-minigames-figurinhas').

   A tela é um canvas de pixel art com tamanho lógico U.W × U.H, ampliado em ESCALA INTEIRA de pixels do
   aparelho (U.M; sem suavizar): deitado (monitor) fica com ~400 × 260; em pé (celular) com 240 de largura,
   para o jogo (240 × 150) ocupar a largura toda.

   As telas: FASES (o começo: o que fazer, as 3 fases com medalha, Começar, Figurinhas) → JOGO (o canvas do
   minigame, os materiais, Testar, Dica, Recomeçar) → RESULTADO (3 linhas = 3 estrelas, medalha, XP,
   recorde) → FIGURINHA (a carta virando) → próxima fase. O ÁLBUM mostra as 9 figurinhas da Engenharia.

   As estrelas: 1 por vencer + 1 pela velocidade (até o tempo-alvo da fase: fase.tempo.alvo, ou um terço do
   caminho entre o "ouro" e o "limite") + 1 pelo critério do jogo (def.resultado: orçamento, curto, erros).
   O XP, os recordes, o progresso e o ranking são os de sempre (comum.js): nada disso mudou de valor. */
(function () {
  'use strict';
  const DL = window.DL, E = DL.MiniEng, Bio = DL.Bio;
  if (!E || !Bio || !Bio.Botao) return;
  const C = Bio.COR, R = Bio.R, Px = () => Bio.Px, Arte = () => Bio.Arte;
  const ALT = Bio.ALT_BARRA, LW = E.LW, LH = E.LH;
  const clamp = Bio.clamp, dentro = Bio.dentro;

  /* ================================================================ as FIGURINHAS da Engenharia */
  // 3 por minigame, uma por fase: a da fase difícil é a LENDÁRIA (só sai no Difícil)
  const FIGURINHAS = [
    { id: 'eng_ponte_madeira', jogo: 'ponte', fase: 0, nome: 'Ponte de Madeira', raridade: 'comum', desenho: 'eng_ponte_madeira',
      frase: 'A madeira é leve e barata, mas aguenta pouco: boa para vãos curtos.' },
    { id: 'eng_ponte_trelica', jogo: 'ponte', fase: 1, nome: 'Ponte Treliçada', raridade: 'rara', desenho: 'eng_ponte_trelica',
      frase: 'Triângulos não se deformam: a treliça aguenta muito peso com pouco material.' },
    { id: 'eng_ponte_estaiada', jogo: 'ponte', fase: 2, nome: 'Ponte Estaiada', raridade: 'lendaria', desenho: 'eng_ponte_estaiada',
      frase: 'Cabos presos num mastro seguram a pista. Ex.: a Ponte Octavio Frias, em São Paulo.' },
    { id: 'eng_poste', jogo: 'cidade', fase: 0, nome: 'Rede Elétrica', raridade: 'comum', desenho: 'eng_poste',
      frase: 'Os fios levam a energia da usina até as casas, de poste em poste.' },
    { id: 'eng_trafo', jogo: 'cidade', fase: 1, nome: 'Transformador', raridade: 'rara', desenho: 'eng_trafo',
      frase: 'Baixa a alta tensão da linha para a tensão segura das casas (127 V ou 220 V).' },
    { id: 'eng_usina', jogo: 'cidade', fase: 2, nome: 'Usina', raridade: 'lendaria', desenho: 'eng_usina',
      frase: 'Na hidrelétrica, a água em queda gira as turbinas. Itaipu é uma das maiores do mundo.' },
    { id: 'eng_engrenagem', jogo: 'engrenagens', fase: 0, nome: 'Engrenagem', raridade: 'comum', desenho: 'eng_engrenagem',
      frase: 'Os dentes se encaixam e passam o giro adiante, no sentido contrário.' },
    { id: 'eng_esteira', jogo: 'engrenagens', fase: 1, nome: 'Esteira', raridade: 'rara', desenho: 'eng_esteira',
      frase: 'Leva as peças pela fábrica; a velocidade certa vem da relação das engrenagens.' },
    { id: 'eng_cambio', jogo: 'engrenagens', fase: 2, nome: 'Caixa de Câmbio', raridade: 'lendaria', desenho: 'eng_cambio',
      frase: 'Troca a relação das engrenagens: força para arrancar, velocidade na estrada.' },
  ];
  const figDa = (jogo, fase) => FIGURINHAS.find((f) => f.jogo === jogo && f.fase === fase) || null;
  const KEY_FIG = 'venti-minigames-figurinhas';
  let FIGS = null;
  const Figurinhas = {
    le() {
      if (FIGS) return FIGS;
      let v = {};
      try { v = JSON.parse(localStorage.getItem(KEY_FIG) || '{}') || {}; } catch (e) { v = {}; }
      FIGS = {};
      for (const f of FIGURINHAS) if (v && v[f.id]) FIGS[f.id] = 1; // (só as que existem)
      return FIGS;
    },
    tem(id) { return !!this.le()[id]; },
    ganha(id) { const s = this.le(); if (s[id]) return false; s[id] = 1; try { localStorage.setItem(KEY_FIG, JSON.stringify(s)); } catch (e) { /* só nesta visita */ } return true; },
    total() { return FIGURINHAS.filter((f) => this.tem(f.id)).length; },
  };

  // os desenhos (16 × 16 "pixels grandes", ampliados pelo tamanho da carta), no jeito de Bio.Arte.figuras
  function fig(fazer) {
    return function (g, cx, cy, tam, t) {
      const k = Math.max(1, Math.floor(tam / 16)), x0 = Math.round(cx - 8 * k), y0 = Math.round(cy - 8 * k);
      const r = (x, y, w, h, c) => R(g, x0 + x * k, y0 + y * k, w * k, h * k, c);
      const ln = (xa, ya, xb, yb, c) => {
        const dx = Math.abs(xb - xa), dy = -Math.abs(yb - ya), sx = xa < xb ? 1 : -1, sy = ya < yb ? 1 : -1;
        let e = dx + dy;
        for (;;) { r(xa, ya, 1, 1, c); if (xa === xb && ya === yb) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; xa += sx; } if (e2 <= dx) { e += dx; ya += sy; } }
      };
      fazer(r, ln, t || 0);
    };
  }
  const AGUA = (r, y) => { r(0, y, 16, 16 - y, '#3d7fd6'); r(2, y + 1, 3, 1, '#9cc6ff'); r(10, y + 2, 3, 1, '#9cc6ff'); };
  const BARRANCOS = (r, y) => { r(0, y, 3, 16 - y, '#8a5a3a'); r(0, y, 3, 1, '#3fae5a'); r(13, y, 3, 16 - y, '#8a5a3a'); r(13, y, 3, 1, '#3fae5a'); };
  function disco16(r, cx, cy, raio, cor) { for (let y = -raio; y <= raio; y++) { const w = Math.round(Math.sqrt(raio * raio - y * y)); r(cx - w, cy + y, 2 * w + 1, 1, cor); } }
  const DESENHOS = {
    eng_ponte_madeira: fig((r, ln) => {
      AGUA(r, 12); BARRANCOS(r, 9);
      r(1, 8, 14, 1, '#9a6634'); r(1, 9, 14, 1, '#5c3a24');
      r(4, 4, 9, 1, '#9a6634');
      ln(2, 8, 4, 4, '#9a6634'); ln(4, 4, 6, 8, '#c08850'); ln(6, 8, 8, 4, '#9a6634'); ln(8, 4, 10, 8, '#c08850'); ln(10, 8, 12, 4, '#9a6634'); ln(12, 4, 14, 8, '#c08850');
    }),
    eng_ponte_trelica: fig((r, ln) => {
      AGUA(r, 12); BARRANCOS(r, 9);
      r(1, 9, 14, 1, '#363b45'); r(1, 10, 14, 1, '#5d6573');
      r(3, 3, 10, 1, '#6f86a6');
      for (const x of [3, 6, 9, 12]) r(x, 3, 1, 6, '#6f86a6');
      ln(3, 8, 6, 3, '#a3b6d0'); ln(6, 8, 9, 3, '#a3b6d0'); ln(9, 3, 12, 8, '#a3b6d0'); ln(12, 3, 15, 8, '#a3b6d0'); ln(0, 8, 3, 3, '#a3b6d0');
      r(6, 7, 4, 2, '#d8433b'); r(7, 6, 2, 1, '#d8433b'); r(8, 6, 1, 1, '#9cc6ff'); r(6, 9, 1, 1, '#1b1422'); r(9, 9, 1, 1, '#1b1422');
    }),
    eng_ponte_estaiada: fig((r, ln, t) => {
      AGUA(r, 13);
      const cabo = '#4d5160';
      ln(7, 2, 1, 9, cabo); ln(7, 5, 4, 9, cabo); ln(8, 2, 14, 9, cabo); ln(8, 5, 11, 9, cabo);
      r(0, 10, 16, 1, '#5d6573'); r(0, 11, 16, 1, '#363b45');
      r(7, 1, 2, 12, '#c9ccd3'); r(7, 1, 1, 12, '#ffffff'); r(7, 13, 2, 3, '#8a8f99');
      r(7, 0, 2, 1, Math.floor(t * 2) % 2 ? '#d8433b' : '#ff9a8a');
    }),
    eng_poste: fig((r, ln, t) => {
      r(7, 2, 2, 14, '#8a5a3a'); r(7, 2, 1, 14, '#c08850');
      r(2, 3, 12, 1, '#5c3a24'); r(3, 2, 1, 1, '#9cc6ff'); r(12, 2, 1, 1, '#9cc6ff');
      ln(0, 6, 3, 2, '#1b1422'); ln(12, 2, 15, 6, '#1b1422');
      r(9, 7, 4, 1, '#4d5160'); r(12, 8, 2, 1, '#ffd23a');
      if (Math.floor(t * 1.5) % 3) { r(11, 9, 4, 1, '#ffe27a'); r(12, 10, 2, 1, '#ffe27a'); }
    }),
    eng_trafo: fig((r) => {
      r(7, 0, 2, 16, '#8a5a3a');
      r(3, 2, 1, 2, '#9cc6ff'); r(7, 2, 1, 2, '#9cc6ff'); r(11, 2, 1, 2, '#9cc6ff');
      r(2, 4, 11, 8, '#8a8f99'); r(2, 4, 11, 1, '#c9ccd3'); r(2, 11, 11, 1, '#4d5160');
      for (const x of [3, 5, 9, 11]) r(x, 6, 1, 4, '#c9ccd3');
      r(7, 6, 1, 2, '#ffd23a'); r(6, 7, 1, 1, '#ffd23a'); r(7, 8, 1, 1, '#ffd23a'); r(8, 8, 1, 2, '#ffd23a');
    }),
    eng_usina: fig((r, ln, t) => {
      r(0, 5, 6, 11, '#3d7fd6'); r(0, 5, 6, 1, '#9cc6ff');
      r(5, 3, 3, 13, '#c9ccd3'); r(4, 7, 1, 9, '#c9ccd3'); r(8, 8, 1, 8, '#8a8f99'); r(5, 3, 3, 1, '#ffffff');
      r(9, 13, 7, 3, '#3d7fd6'); r(8, 10 + (Math.floor(t * 6) % 3), 1, 1, '#9cc6ff'); r(9, 13, 2, 1, '#9cc6ff');
      ln(13, 1, 11, 11, '#4d5160'); ln(13, 1, 15, 11, '#4d5160'); r(11, 4, 5, 1, '#4d5160'); r(12, 7, 3, 1, '#4d5160');
      r(12, 0, 2, 1, '#ffd23a'); r(13, 0, 1, 2, '#ffd23a');
    }),
    eng_engrenagem: fig((r, ln, t) => {
      const giro = Math.floor(t * 3) % 2;
      const dentes = giro ? [[7, 1], [7, 13], [1, 7], [13, 7]] : [[3, 3], [11, 3], [3, 11], [11, 11]];
      const outros = giro ? [[3, 3], [11, 3], [3, 11], [11, 11]] : [[7, 1], [7, 13], [1, 7], [13, 7]];
      for (const [x, y] of dentes) r(x, y, 2, 2, '#8a919c');
      for (const [x, y] of outros) r(x, y, 2, 2, '#aab1bb');
      disco16(r, 8, 8, 5, '#aab1bb'); disco16(r, 8, 8, 3, '#6b717b'); r(7, 7, 2, 2, '#f29a2e'); r(6, 5, 2, 1, '#d8dde3');
    }),
    eng_esteira: fig((r, ln, t) => {
      r(3, 12, 1, 4, '#4d5160'); r(12, 12, 1, 4, '#4d5160');
      r(1, 10, 14, 2, '#363b45');
      const d = Math.floor(t * 6) % 3;
      for (let x = 2 + d; x < 14; x += 3) r(x, 10, 1, 1, '#8a8f99');
      r(0, 9, 2, 4, '#8a919c'); r(14, 9, 2, 4, '#8a919c');
      r(3, 6, 4, 4, '#c08850'); r(4, 6, 2, 4, '#e0cfa6'); r(9, 5, 5, 5, '#9a6634'); r(11, 5, 1, 5, '#e0cfa6');
    }),
    eng_cambio: fig((r) => {
      r(1, 5, 14, 10, '#4d5160'); r(1, 5, 14, 1, '#8a8f99'); r(2, 6, 12, 8, '#2a2e35');
      disco16(r, 5, 10, 3, '#ffd23a'); r(4, 9, 2, 2, '#c99a12');
      disco16(r, 10, 9, 2, '#c9ccd3'); r(10, 9, 1, 1, '#4d5160');
      r(7, 1, 2, 5, '#c9ccd3'); r(6, 0, 4, 2, '#1b1422'); r(7, 0, 1, 1, '#5d6573');
    }),
  };
  if (Arte() && Arte().figuras) for (const k in DESENHOS) if (!Arte().figuras[k]) Arte().figuras[k] = DESENHOS[k];

  /* ================================================================ os ÍCONES das linhas (12 × 12, na paleta de Bio.Arte) */
  const ICONES = {
    relogio: ['....kkkk....', '..kkwwwwkk..', '.kwwwkwwwwk.', '.kwwwkwwwwk.', 'kwwwwkwwwwwk', 'kwwwwkkkkwwk', 'kwwwwwwwwwwk', 'kwwwwwwwwwwk', '.kwwwwwwwwk.', '.kwwwwwwwwk.', '..kkwwwwkk..', '....kkkk....'],
    dinheiro: ['....kkkk....', '..kkyyyykk..', '.kyyykyyyyk.', '.kyykkkkyyk.', 'kyykykyyyyYk', 'kyyykkkyyyYk', 'kyyyykykyyYk', 'kyykkkkyyyYk', '.kyyykyyyYk.', '.kYyyyyyYYk.', '..kkYYYYkk..', '....kkkk....'],
    ponte: ['............', '.kk......kk.', '.kmk....kmk.', 'kkkkkkkkkkkk', 'kooooooooook', 'kkkkkkkkkkkk', '.kmk....kmk.', '.kmk....kmk.', '.kmkaaaakmk.', 'kkmkbbbbkmkk', 'kbbbbbbbbbbk', 'kkkkkkkkkkkk'],
    casa: ['.....kk.....', '....krrk....', '...krrrrk...', '..krrRRrrk..', '.krrrrrrrrk.', 'kkkkkkkkkkkk', '.kcccccccck.', '.kcyykcmmck.', '.kcyykcmmck.', '.kcccccmmck.', '.kcccccmmck.', '.kkkkkkkkkk.'],
    raio: ['.....kkkk...', '....kyyyk...', '...kyyyk....', '..kyyyk.....', '.kyyykkkk...', 'kyyyyyyyk...', 'kkkkyyyk....', '...kyyk.....', '..kyyk......', '.kyyk.......', '.kyk........', '.kk.........'],
    engrenagem: ['....kkkk....', '.kk.kxxk.kk.', 'kxxkkxxkkxxk', 'kxxxxxxxxxzk', '.kxxxkkxxzk.', 'kkxxk..kxzkk', 'kxxxk..kzzzk', '.kxxzkkzzzk.', 'kxxzzzzzzzzk', 'kzzkkzzkkzzk', '.kk.kzzk.kk.', '....kkkk....'],
  };
  const ICO = {};
  function icone(g, nome, x, y) {
    if (ICONES[nome]) {
      if (!ICO[nome]) { ICO[nome] = Bio.mk(12, 12); Bio.mapa(ICO[nome].getContext('2d'), ICONES[nome], 0, 0, Arte().P, 1); }
      g.drawImage(ICO[nome], Math.round(x), Math.round(y));
    } else if (Arte() && Arte().icone) Arte().icone(g, nome, x, y, 1);
  }

  /* ================================================================ o texto (a fonte da Biomedicina + o "$" que falta nela) */
  // a fonte de pixels não tem "$" (sairia "R?"): aqui ele é desenhado à mão, 5 × 7, e o resto vai para Bio.escreve
  const CIFRAO = ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'];
  function cifrao(g, x, y, cor, esc) {
    g.fillStyle = cor;
    for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) if (CIFRAO[j][i] === '#') g.fillRect(x + i * esc, y + j * esc, esc, esc);
  }
  function escreve(g, s, x, y, cor, o) {
    s = String(s);
    if (s.indexOf('$') < 0) return Bio.escreve(g, s, x, y, cor, o);
    o = o || {};
    const k = o.esc || 1, partes = s.split('$'), larg = (t) => (t ? Bio.larg(t, k) + k : 0);
    const w = partes.reduce((a, t) => a + larg(t), 0) + (partes.length - 1) * 6 * k - k;
    let cx = Math.round(o.alinha === 'c' ? x - Math.floor(w / 2) : o.alinha === 'd' ? x - w : x);
    const y0 = Math.round(y), sub = Object.assign({}, o, { alinha: null });
    partes.forEach((t, i) => {
      if (t) { escreveSem(g, t, cx, y0, cor, sub); cx += larg(t); }
      if (i < partes.length - 1) {
        if (o.sombra) cifrao(g, cx + k, y0 + k, o.sombra, k);
        if (o.contorno) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) cifrao(g, cx + dx * k, y0 + dy * k, o.contorno, k);
        cifrao(g, cx, y0, cor, k); cx += 6 * k;
      }
    });
    return w;
  }
  const escreveSem = (g, t, x, y, cor, o) => Bio.escreve(g, t, x, y, cor, o);

  /* ================================================================ a janela: canvas, tamanho, laço */
  const U = { W: 400, H: 260, M: 1, emPe: false };
  let painel = null, cv = null, g = null, raf = 0, ultimo = 0, T = 0, aberto = false;
  let tela = null, fade = null;
  const SESS = {}; // id → a partida de cada minigame (fica montada enquanto a página está aberta)
  let A0 = null;   // a partida aberta agora

  function montar() {
    if (painel) return;
    document.body.insertAdjacentHTML('beforeend',
      '<div id="engPanel" class="panel eng" role="dialog" aria-modal="true" aria-label="Minigame de Engenharia">' +
      '<div class="eng__palco"><canvas id="engCanvas" class="eng__tela" tabindex="0" aria-label="Minigame de Engenharia"></canvas></div>' +
      '<button id="engSair" class="eng__sr" type="button" data-a="fechar">Sair</button></div>');
    painel = document.getElementById('engPanel'); cv = document.getElementById('engCanvas'); g = cv.getContext('2d');
    document.getElementById('engSair').onclick = () => fechar();
    const ponto = (ev) => { const r = cv.getBoundingClientRect(); return [((ev.clientX - r.left) * U.W) / r.width, ((ev.clientY - r.top) * U.H) / r.height]; };
    let apertado = false;
    cv.addEventListener('pointerdown', (ev) => { if (ev.button > 0) return; apertado = true; try { cv.setPointerCapture(ev.pointerId); } catch (e) { /* ok */ } const [x, y] = ponto(ev); entrada('down', x, y); ev.preventDefault(); });
    cv.addEventListener('pointermove', (ev) => { const [x, y] = ponto(ev); entrada(apertado ? 'move' : 'hover', x, y); });
    cv.addEventListener('pointerup', (ev) => { apertado = false; const [x, y] = ponto(ev); entrada('up', x, y); ev.preventDefault(); });
    cv.addEventListener('pointercancel', (ev) => { apertado = false; const [x, y] = ponto(ev); entrada('cancel', x, y); });
    cv.addEventListener('pointerleave', () => { if (!apertado) entrada('hover', -999, -999); });
    cv.addEventListener('contextmenu', (ev) => ev.preventDefault());
    window.addEventListener('resize', () => { if (aberto) ajustar(); });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', () => { if (aberto) ajustar(); });
  }

  // o tamanho lógico e a escala: M = quantos pixels do aparelho vale 1 pixel da arte (sempre inteiro)
  function ajustar() {
    const vv = window.visualViewport, vw = vv ? vv.width : window.innerWidth, vh = vv ? vv.height : window.innerHeight;
    const dpr = window.devicePixelRatio || 1, emPe = vh > vw * 1.15;
    let M, W, H;
    if (emPe) {
      const aw = Math.floor(vw * dpr), ah = Math.floor((vh - 4) * dpr);
      M = Math.max(1, Math.floor(aw / 240));
      W = clamp(Math.floor(aw / M), 240, 300); H = clamp(Math.floor(ah / M), 340, 360);
    } else {
      const aw = Math.floor((vw - 8) * dpr), ah = Math.floor((vh - 8) * dpr);
      M = Math.max(1, Math.floor(Math.min(aw / 360, ah / 226)));
      W = clamp(Math.floor(aw / M), 360, 400); H = clamp(Math.floor(ah / M), 226, 270);
    }
    U.W = W; U.H = H; U.M = M; U.emPe = emPe;
    if (cv.width !== W * M || cv.height !== H * M) { cv.width = W * M; cv.height = H * M; }
    cv.style.width = (W * M) / dpr + 'px'; cv.style.height = (H * M) / dpr + 'px';
    g.imageSmoothingEnabled = false;
    if (tela) try { desenha(); } catch (e) { /* o próximo quadro tenta de novo */ }
  }

  function ir(prox) {
    if (fade && fade.fase === 'sai') { fade.prox = prox; return; }
    E.SOM.passa();
    fade = { t: 0, prox, fase: 'sai' };
  }
  function trocar(prox) {
    if (tela && tela.sair) tela.sair();
    tela = prox; botaoDown = null;
    if (tela && tela.entrar) tela.entrar();
  }
  function quadro(agora) {
    if (!aberto) return;
    raf = requestAnimationFrame(quadro);
    const dt = Math.min(0.05, Math.max(0, (agora - ultimo) / 1000));
    ultimo = agora;
    if (document.hidden) return;
    T += dt;
    try { passo(dt); desenha(); }
    catch (e) {
      console.error('[Engenharia] erro no quadro', e);
      const game = A0 && A0.game; fechar();
      if (game && game.toast) game.toast('O minigame teve um problema e foi fechado.');
    }
  }
  function passo(dt) {
    if (fade) {
      fade.t += dt;
      if (fade.fase === 'sai' && fade.t >= 0.22) { trocar(fade.prox); fade = { t: 0, fase: 'entra' }; }
      else if (fade.fase === 'entra' && fade.t >= 0.25) fade = null;
    }
    if (tela && tela.update) tela.update(dt);
    placar.update(dt);
    efeitosUpdate(dt);
    cartaoUpdate(dt);
  }
  function desenha() {
    g.setTransform(U.M, 0, 0, U.M, 0, 0);
    g.imageSmoothingEnabled = false;
    g.globalAlpha = 1;
    R(g, 0, 0, U.W, U.H, C.fundo);
    if (tela && tela.draw) tela.draw(g, T);
    if (tela && tela.botoes) for (const b of tela.botoes) b.draw(g, T);
    if (tela && tela.depois) tela.depois(g, T);
    efeitosDraw(g);
    barra(g);
    cartaoDraw(g);
    if (fade) {
      const a = fade.fase === 'sai' ? clamp(fade.t / 0.22, 0, 1) : 1 - clamp(fade.t / 0.25, 0, 1);
      g.globalAlpha = a; R(g, 0, 0, U.W, U.H, '#000'); g.globalAlpha = 1;
    }
  }

  /* ================================================================ a BARRA DO TOPO (igual à da Biomedicina) */
  const sair = new Bio.Botao({ rotulo: 'Sair', icone: 'xis', cor: C.creme, r: () => [U.W - 52, 3, 49, ALT - 3], acao: () => fechar() });
  // o placar com a estrela: o XP de Engenharia (os 3 minigames somados), contando quando sobe
  const placar = {
    valor: 0, mostrado: 0, pulo: 0,
    zera(v) { this.valor = this.mostrado = v; this.pulo = 0; },
    soma(n) { this.valor += n; this.pulo = 0.3; },
    update(dt) { this.pulo = Math.max(0, this.pulo - dt); this.mostrado += (this.valor - this.mostrado) * (1 - Math.exp(-dt * 6)); if (Math.abs(this.valor - this.mostrado) < 1) this.mostrado = this.valor; },
    draw(g, xDir, y) {
      const s = String(Math.round(this.mostrado)), k = this.pulo > 0 ? 1 : 0, w = Bio.larg(s, 1) + 30, x = xDir - w;
      Bio.caixa(g, x, y - k, w, 15, C.creme, { sombra: false });
      Arte().icone(g, 'estrela', x + 3, y + 2 - k);
      escreve(g, s, x + w - 5, y + 4 - k, C.tinta, { alinha: 'd' });
    },
  };
  function barra(g) {
    g.globalAlpha = 0.82; R(g, 0, 0, U.W, ALT + 2, '#120e18'); g.globalAlpha = 1;
    R(g, 0, ALT + 2, U.W, 1, C.contorno);
    let tit = tela ? (typeof tela.titulo === 'function' ? tela.titulo() : tela.titulo) : '';
    const max = U.W - 60 - 60;
    if (Array.isArray(tit)) tit = tit.find((x) => Bio.larg(x, 1) <= max) || tit[tit.length - 1];
    if (tit) {
      let s = tit;
      while (s.length > 3 && Bio.larg(s, 1) > max) s = s.slice(0, -2);
      if (s !== tit) s = s.slice(0, -2) + '…';
      escreve(g, s, 6, 6, C.amarelo, { sombra: C.contorno });
    }
    placar.draw(g, U.W - 58, 3);
    sair.draw(g, T);
  }

  /* ================================================================ efeitos: faíscas, textos que sobem, faixa */
  const PART = Array.from({ length: 120 }, () => ({ v: 0, x: 0, y: 0, vx: 0, vy: 0, c: '#fff', s: 1 }));
  let proxP = 0;
  function estoura(x, y, cores, n, o) {
    o = o || {};
    for (let i = 0; i < (n || 14); i++) {
      const p = PART[proxP]; proxP = (proxP + 1) % PART.length;
      const a = Math.random() * Math.PI * 2, v = (o.v || 60) * (0.4 + Math.random() * 0.8);
      p.v = 0.7 * (0.6 + Math.random() * 0.6); p.x = x; p.y = y; p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v;
      p.c = cores[i % cores.length]; p.s = Math.random() < 0.3 ? 2 : 1; p.faisca = !!o.faisca;
    }
  }
  const TXT = Array.from({ length: 8 }, () => ({ v: 0, s: '', x: 0, y: 0, c: '#fff' }));
  let proxT = 0;
  function flutua(s, x, y, cor) { const o = TXT[proxT]; proxT = (proxT + 1) % TXT.length; Object.assign(o, { v: 1.1, s: String(s), x, y, c: cor || C.branco }); }
  let faixa = null;
  function banner(s, cor, dur) { faixa = { s, cor: cor || C.verde, t: 0, dur: dur || 1.4 }; }
  function efeitosUpdate(dt) {
    for (const p of PART) if (p.v > 0) { p.v -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 90 * dt; p.vx *= 1 - dt * 1.5; }
    for (const o of TXT) if (o.v > 0) { o.v -= dt; o.y -= dt * 22; }
    if (faixa) { faixa.t += dt; if (faixa.t > faixa.dur) faixa = null; }
  }
  function efeitosDraw(g) {
    for (const p of PART) if (p.v > 0) {
      g.globalAlpha = clamp(p.v * 3, 0, 1);
      if (p.faisca) { const k = p.v > 0.25 ? 1 : 0; R(g, p.x - 1 - k, p.y, 3 + 2 * k, 1, p.c); R(g, p.x, p.y - 1 - k, 1, 3 + 2 * k, p.c); }
      else R(g, p.x, p.y, p.s, p.s, p.c);
    }
    g.globalAlpha = 1;
    for (const o of TXT) if (o.v > 0) { g.globalAlpha = clamp(o.v * 2.5, 0, 1); escreve(g, o.s, o.x, o.y, o.c, { alinha: 'c', contorno: C.contorno }); }
    g.globalAlpha = 1;
    if (faixa) {
      const k = faixa.t < 0.3 ? Bio.saidaVolta(faixa.t / 0.3) : faixa.t > faixa.dur - 0.3 ? (faixa.dur - faixa.t) / 0.3 : 1;
      const h = 30, y = Math.round(U.H / 2 - h / 2), w = Math.round(U.W * k), x = Math.round((U.W - w) / 2);
      R(g, x, y - 2, w, h + 4, C.contorno); R(g, x, y, w, h, faixa.cor); R(g, x, y, w, 2, 'rgba(255,255,255,0.4)');
      for (let i = 0; i < w; i += 8) R(g, x + i, y + h - 3, 4, 1, 'rgba(0,0,0,0.18)');
      if (k > 0.8) escreve(g, faixa.s, U.W / 2, y + 8, C.branco, { esc: Bio.larg(faixa.s, 2) <= U.W - 16 ? 2 : 1, alinha: 'c', contorno: C.contorno });
    }
  }
  // o fundo de festa (o mesmo da Biomedicina: azul-marinho com pontinhos coloridos caindo)
  function fundoFesta(g, t) {
    R(g, 0, 0, U.W, U.H, '#1d2a4a');
    for (let i = 0; i < 60; i++) {
      const x = ((i * 53 + Math.sin(i) * 40 + t * (8 + (i % 5) * 3)) % (U.W + 10)) - 5, y = ((i * 37 + t * (16 + (i % 7) * 4)) % (U.H + 10)) - 5;
      R(g, x, y, i % 3 ? 1 : 2, 2, [C.amarelo, C.rosa, C.azulC, C.verdeC][i % 4]);
    }
  }

  /* ================================================================ o CARTÃO (as dicas): sobe por cima de tudo */
  let cartaoAt = null;
  function cartao(o, aoFechar) {
    cartaoAt = Object.assign({ titulo: 'DICA', botao: 'Entendi', cor: C.amarelo, corTitulo: C.tinta, t: 0, saindo: -1, aoFechar }, o);
    cartaoAt.btn = new Bio.Botao({ rotulo: cartaoAt.botao, cor: C.amarelo, r: [0, 0, 0, 0], pulsa: true });
    E.SOM.cartao();
  }
  function cartaoLayout(c) {
    const w = Math.min(U.W - 16, 250), pad = 8, linhas = Bio.quebra(c.texto, w - pad * 2, 1);
    const h = 22 + linhas.length * 12 + 10 + 22 + 4;
    return { w, h, x: Math.round((U.W - w) / 2), yFim: Math.round((U.H - h) / 2 + 6), linhas, pad };
  }
  function cartaoUpdate(dt) {
    const c = cartaoAt;
    if (!c) return;
    c.t += dt;
    if (c.saindo >= 0) { c.saindo += dt; if (c.saindo > 0.2) { cartaoAt = null; if (c.aoFechar) c.aoFechar(); } }
  }
  function cartaoDraw(g) {
    const c = cartaoAt;
    if (!c) return;
    const L = cartaoLayout(c);
    let k = Bio.saidaVolta(c.t / 0.35);
    if (c.saindo >= 0) k = 1 - Bio.suave(0, 0.2, c.saindo);
    g.globalAlpha = 0.55 * clamp(c.t / 0.25, 0, 1) * (c.saindo >= 0 ? k : 1); R(g, 0, 0, U.W, U.H, '#07040c'); g.globalAlpha = 1;
    const y = Math.round(Bio.lerp(U.H + 10, L.yFim, k)), x = L.x;
    Bio.caixa(g, x, y, L.w, L.h, C.creme);
    const tw = Bio.larg(c.titulo, 1) + 14;
    Bio.caixa(g, x + 8, y - 7, tw, 15, c.cor, { sombra: false });
    escreve(g, c.titulo, x + 8 + tw / 2, y - 3, c.corTitulo, { alinha: 'c' });
    L.linhas.forEach((l, i) => {
      escreve(g, l, x + L.pad, y + 16 + i * 12, C.tinta);
      R(g, x + L.pad, y + 16 + i * 12 + 9, L.w - L.pad * 2, 1, 'rgba(160,130,90,0.18)');
    });
    const bw = Math.min(90, L.w - 20);
    c.btn.r = [Math.round(x + (L.w - bw) / 2), y + L.h - 28, bw, 20];
    c.btn.draw(g, c.t);
  }
  function cartaoToque(tipo, x, y) {
    const c = cartaoAt;
    if (!c) return false;
    if (c.t < 0.3 || c.saindo >= 0) return true;
    if (tipo === 'down') c.btn.apertado = c.btn.acerta(x, y);
    if (tipo === 'up') { if (c.btn.apertado && c.btn.acerta(x, y)) fechaCartao(); c.btn.apertado = false; }
    return true;
  }
  function fechaCartao() { if (cartaoAt && cartaoAt.saindo < 0 && cartaoAt.t >= 0.3) { cartaoAt.saindo = 0; E.SOM.clique(); } }

  /* ================================================================ o TOQUE e o TECLADO */
  let botaoDown = null;
  function entrada(tipo, x, y) {
    if (!tela) return;
    if (fade) return;
    if (cartaoToque(tipo, x, y)) return;
    const lista = [sair].concat(tela.botoes || []);
    if (tipo === 'down') {
      botaoDown = null;
      for (let i = lista.length - 1; i >= 0; i--) if (lista[i].acerta(x, y)) { botaoDown = lista[i]; botaoDown.apertado = true; return; }
    }
    if (botaoDown) {
      if (tipo === 'move') { botaoDown.apertado = botaoDown.acerta(x, y); return; }
      if (tipo === 'up' || tipo === 'cancel') {
        const b = botaoDown; botaoDown = null; const ok = b.apertado && tipo === 'up'; b.apertado = false;
        if (ok && b.acao) { if (!b.semClique) E.SOM.clique(); b.acao(b); }
        return;
      }
    }
    if (tela.toque) tela.toque(tipo, x, y);
  }
  // enquanto a janela está aberta, o teclado é dela (só o keydown: soltar as teclas segue para o jogo, senão uma
  // tecla de andar segurada ao abrir ficaria "presa" e o boneco sairia andando sozinho depois de fechar)
  function teclado(ev) {
    if (!aberto) return;
    ev.stopImmediatePropagation();
    if (ev.key === 'Escape') { ev.preventDefault(); if (cartaoAt) fechaCartao(); else fechar(); return; }
    if ((ev.key === 'Enter' || ev.code === 'Space') && !ev.repeat) {
      ev.preventDefault();
      if (cartaoAt) { fechaCartao(); return; }
      const b = tela && (tela.botoes || []).find((x) => x.principal && x.visivel && x.ativo);
      if (b && b.acao && !fade) { if (!b.semClique) E.SOM.clique(); b.acao(b); }
    }
  }

  /* ================================================================ a PARTIDA (o mesmo de antes: fases, cronômetro, dicas) */
  const NF = E.NOMES_FASE;
  function sessao(game, id) {
    let s = SESS[id];
    if (s) { s.game = game; return s; }
    const def = E.jogo(id);
    s = SESS[id] = { def, id, game, fase: 0, estado: 'edita', dicas: 0, crono: null, ferramentas: [], texto: '', tom: '', falhas: 0, curtos: 0, montada: false, pedeDica: false };
    const api = { LW, LH, DES: E.DES, SOM: E.SOM, fim: (ok, uso, texto, info) => fim(s, ok, uso, texto, info),
      msg: (html, tom) => { s.texto = String(html == null ? '' : html).replace(/<[^>]*>/g, ''); s.tom = tom || ''; },
      ferramentas: (lista) => { s.ferramentas = lista || []; s.botoesFerr = null; },
      atualizaInfo() {}, get estado() { return s.estado; } };
    s.jogo = def.criar(api);
    return s;
  }
  const novoCrono = () => ({ acum: 0, desde: null, iniciado: false, parado: false });
  function cronoInicia() { const c = A0 && A0.crono; if (!c || c.iniciado) return; c.iniciado = true; c.desde = performance.now(); }
  function cronoPausa() { const c = A0 && A0.crono; if (c && c.desde != null) { c.acum += performance.now() - c.desde; c.desde = null; } }
  function cronoContinua() { const c = A0 && A0.crono; if (c && c.iniciado && !c.parado && c.desde == null) c.desde = performance.now(); }
  const cronoMs = () => { const c = A0 && A0.crono; return c ? c.acum + (c.desde != null ? performance.now() - c.desde : 0) : 0; };
  const minSeg = (ms) => { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  function comecaFase(i) {
    const s = A0;
    s.fase = i; s.estado = 'edita'; s.dicas = 0; s.falhas = 0; s.curtos = 0; s.pedeDica = false; s.vaiResultado = null;
    s.ferramentas = []; s.botoesFerr = null;
    s.jogo.iniciar(i, s.def.fases[i]);
    s.crono = novoCrono();
    s.montada = true;
    s.texto = s.def.fases[i].objetivo || ''; s.tom = '';
    if (s.jogo.dica) s.jogo.dica(0, (s.def.fases[i].dicas || []).length);
  }
  // volta para uma fase que já estava montada (a mesma montagem, as mesmas dicas, o cronômetro de onde parou)
  function retomaFase() {
    const s = A0, f = s.def.fases[s.fase];
    if (s.estado !== 'edita') { s.jogo.parar(); s.estado = 'edita'; }
    s.vaiResultado = null;
    if (s.jogo.retomar) s.jogo.retomar();
    if (s.jogo.dica) s.jogo.dica(s.dicas, (f.dicas || []).length);
    if (!s.crono) s.crono = novoCrono();
    if (s.crono.parado) { s.crono.parado = false; }
    cronoContinua();
  }
  function botaoTestar() {
    const s = A0;
    if (!s || s.vaiResultado) return;
    if (s.estado === 'edita') {
      cronoInicia();
      const erro = s.jogo.testar();
      if (erro) { E.SOM.erro(); s.texto = erro; s.tom = 'bad'; return; }
      s.estado = 'testa';
      E.garantePartida(s.id); // (se a fase for vencida, o resultado vai para o ranking)
      s.texto = 'Testando…'; s.tom = '';
      E.SOM.testa();
    } else {
      // parar o teste (ou depois de não dar certo): volta a montar com o que já estava
      s.jogo.parar();
      s.estado = 'edita';
      s.texto = s.def.fases[s.fase].objetivo || ''; s.tom = '';
      E.SOM.para();
    }
  }
  function pedirDica() {
    const s = A0, lista = s.def.fases[s.fase].dicas || [];
    if (s.dicas >= lista.length) return;
    s.dicas++; s.pedeDica = false;
    if (s.jogo.dica) s.jogo.dica(s.dicas, lista.length);
    const texto = lista[s.dicas - 1];
    cartao({ titulo: 'DICA ' + s.dicas + '/' + lista.length, texto });
  }
  // o minigame avisa o fim do teste: venceu (com quanto material) ou não (e por quê)
  function fim(s, ok, uso, texto, info) {
    if (s.estado !== 'testa') return;
    s.estado = 'fim';
    const f = s.def.fases[s.fase];
    if (!ok) {
      s.falhas++; if (info && info.curto) s.curtos++;
      const resta = s.dicas < (f.dicas || []).length;
      s.texto = (texto || 'Não deu certo. Ajuste e teste de novo.') + (resta ? ' Precisa de ajuda? Toque em Dica.' : '');
      s.tom = 'bad'; s.pedeDica = resta;
      E.SOM.derrota();
      return;
    }
    // venceu: o tempo para aqui (o que conta para as estrelas, o recorde e o XP)
    if (A0 === s) cronoPausa();
    s.crono.parado = true;
    const tempoMs = Math.max(1, Math.round(s.crono.acum));
    const T0 = f.tempo || E.TEMPO_PADRAO, alvo = (f.tempo && f.tempo.alvo) || Math.round(T0.ouro + (T0.limite - T0.ouro) / 3);
    const rapido = tempoMs / 1000 <= alvo;
    const doJogo = s.def.resultado ? s.def.resultado({ f, uso, info, falhas: s.falhas, curtos: s.curtos }) : [{ icone: 'estrela', nome: 'Fase vencida', valor: 'sim', ok: true }, { icone: 'coracao', nome: 'Sem erros', valor: s.falhas ? s.falhas + ' erros' : 'perfeito!', ok: !s.falhas }];
    const linhas = [doJogo[0], { icone: 'relogio', nome: 'Velocidade', valor: minSeg(tempoMs), ok: rapido }, doJogo[1]];
    const est = 1 + (linhas[1].ok ? 1 : 0) + (linhas[2].ok ? 1 : 0);
    const id = s.id, fase = s.fase, xp = E.calculaXp(fase, f, tempoMs, est);
    const rec = E.Progresso.recorde(id, fase), recorde = !rec || xp.total > rec.xp;
    const ganho = Math.max(0, xp.total - (rec ? rec.xp : 0));
    const xpAntes = E.Progresso.xpTotal();
    E.gravaRecorde(id, fase, tempoMs, xp.total);
    E.salvaResultado({ minigame: id, fase, tempo_ms: tempoMs, estrelas: est, xp: xp.total });
    E.Progresso.vence(id, fase, est);
    E.pontuar(id, s.game); // (o total de estrelas também vale pontos no ranking do jogo: DL.Desafios)
    E.hudXp(true);
    const figura = figDa(id, fase), nova = figura ? Figurinhas.ganha(figura.id) : false;
    const lend = FIGURINHAS.find((x) => x.jogo === id && x.raridade === 'lendaria');
    const lendariaFora = fase < 2 && lend && !Figurinhas.tem(lend.id);
    s.montada = false;
    s.texto = texto || 'Fase vencida!'; s.tom = 'ok';
    E.SOM.vitoria();
    banner(s.def.vitoria || 'FUNCIONOU!', C.verde, 1.3);
    s.vaiResultado = { t: 1.35, ctx: { s, f, fase, linhas, est, xp, ganho, rec, recorde, xpAntes, figura, nova, lendariaFora, tempoMs } };
  }

  /* ================================================================ os botões e as caixas, no estilo da Biomedicina */
  // a medalha das estrelas (1 bronze, 2 prata, 3 ouro)
  const MEDALHA = ['medalha_bronze', 'medalha_prata', 'medalha_ouro'], NOME_MED = ['BRONZE', 'PRATA', 'OURO'];
  // o texto que não cabe: corta com "…"
  function cabe(s, max) { if (Bio.larg(s, 1) <= max) return s; while (s.length > 2 && Bio.larg(s + '…', 1) > max) s = s.slice(0, -1); return s + '…'; }

  // "Ponte 2 · Rio Largo" (no celular em pé, se não couber: "Cidade 2 · Alta Tensão", depois "Cidade 2")
  function tituloFase(def, i) {
    const n = def.fases[i].nome || NF[i], curto = def.tituloCurto || def.titulo;
    return [def.titulo + ' ' + (i + 1) + ' · ' + n, curto + ' ' + (i + 1) + ' · ' + n, curto + ' ' + (i + 1) + ' · ' + NF[i], curto + ' ' + (i + 1)];
  }

  /* ================================================================ TELA 1: AS FASES (o começo) */
  function telaFases(selIni) {
    const s = A0, def = s.def, I = def.intro || {};
    const livre = (i) => i === 0 || E.Progresso.estrelas(def.id, i - 1) > 0;
    let sel = selIni != null ? selIni : s.montada ? s.fase : Math.max(0, [0, 1, 2].find((i) => livre(i) && !E.Progresso.estrelas(def.id, i)) ?? 2);
    if (!livre(sel)) sel = 0;
    function L() {
      const W = U.W, H = U.H;
      if (U.emPe) {
        const bw = W - 12, bh = 27, fig = [6, H - 26, bw, 20], comecar = [6, H - 54, bw, 24];
        const fases = (i) => [6, H - 58 - (3 - i) * (bh + 4), bw, bh];
        const card = [6, ALT + 6, bw, fases(0)[1] - ALT - 12];
        return { card, fases, comecar, fig };
      }
      const cx = Math.round(W * 0.56), cw = W - cx - 6, card = [6, ALT + 7, cx - 12, H - ALT - 13];
      const fases = (i) => [cx, ALT + 7 + i * 31, cw, 27];
      const comecar = [cx, ALT + 7 + 3 * 31 + 4, cw, 24], fig = [cx, comecar[1] + 30, cw, 20];
      return { card, fases, comecar, fig };
    }
    const botoesFase = def.fases.map((f, i) => {
      const b = new Bio.Botao({ rotulo: '', r: () => L().fases(i), acao: () => {
        if (!livre(i)) { const r = L().fases(i); flutua('Vença a fase ' + i + ' antes!', r[0] + r[2] / 2, r[1], C.vermelhoC); E.SOM.erro(); return; }
        sel = i;
      } });
      b.draw = function (g) {
        const [x, y, w, h] = this.rect(), d = this.apertado ? 1 : 0, ok = livre(i), on = sel === i, est = E.Progresso.estrelas(def.id, i);
        Bio.caixa(g, x, y + d, w, h - d, on ? C.amarelo : ok ? C.creme : '#9c94a6', { sombra: !this.apertado });
        Bio.disco(g, x + 11, y + d + Math.round(h / 2), 7, C.contorno); Bio.disco(g, x + 11, y + d + Math.round(h / 2), 6, def.cor);
        escreve(g, String(i + 1), x + 11, y + d + Math.round(h / 2) - 3, def.corTexto || C.branco, { alinha: 'c' });
        escreve(g, cabe('Fase ' + (i + 1) + ' · ' + NF[i], w - 44), x + 22, y + d + 4, C.tinta);
        escreve(g, cabe(f.nome || '', w - 44), x + 22, y + d + 14, ok ? C.cinzaE : '#5b5366');
        if (!ok) Arte().icone(g, 'cadeado', x + w - 16, y + d + Math.round(h / 2 - 6));
        else if (est > 0) Px().draw(g, MEDALHA[Math.min(3, est) - 1], x + w - 11, y + d + Math.round(h / 2), { esc: 1 });
      };
      return b;
    });
    const comecar = new Bio.Botao({ rotulo: 'Começar', icone: 'play', cor: C.verdeC, principal: true, pulsa: true, r: () => L().comecar,
      acao: () => { if (s.montada && s.fase === sel) retomaFase(); else comecaFase(sel); ir(telaJogo()); } });
    const figBtn = new Bio.Botao({ rotulo: 'Figurinhas', icone: 'livro', cor: C.amarelo, r: () => L().fig, acao: () => ir(telaAlbum(() => telaFases(sel))) });
    return {
      titulo: () => [def.titulo + ' · ' + def.curso, def.titulo],
      botoes: botoesFase.concat([comecar, figBtn]),
      entrar() { cronoPausa(); },
      update() { comecar.rotulo = s.montada && s.fase === sel ? 'Continuar' : 'Começar'; figBtn.rotulo = 'Figurinhas ' + Figurinhas.total() + '/' + FIGURINHAS.length; },
      draw(g, t) {
        fundoFesta(g, t * 0.4);
        const [x, y, w, h] = L().card;
        Bio.caixa(g, x, y, w, h, C.creme);
        // a faixa do curso (na cor do minigame) e o "você é o engenheiro"
        R(g, x + 2, y + 2, w - 4, 3, def.cor);
        let yy = y + 9;
        const lim = y + h - 6;
        escreve(g, def.curso.toUpperCase(), x + 8, yy, C.cinzaE); yy += 13;
        const par = (txt, cor, ico) => {
          if (!txt) return;
          const tx = ico ? x + 22 : x + 8, ls = Bio.quebra(txt, x + w - 8 - tx, 1);
          if (yy + 11 > lim) return;
          if (ico) icone(g, ico, x + 7, yy - 2);
          for (const l of ls) { if (yy + 11 > lim) break; escreve(g, l, tx, yy, cor); yy += 11; }
          yy += 4;
        };
        par(I.titulo || def.acao, C.verdeE);
        par(I.texto || def.ajuda, C.tinta);
        par(I.monte || def.ajuda, '#4d4256', 'play');
        par(I.teste, '#4d4256', 'relogio');
        par(I.dica || def.conceito, '#4d4256', 'lupa');
      },
    };
  }

  /* ================================================================ TELA 2: O JOGO */
  let segurando = false;
  function telaJogo() {
    const s = A0, def = s.def;
    function L() {
      const W = U.W, H = U.H;
      if (U.emPe) {
        const gx = Math.round((W - LW) / 2), gy = ALT + 26;
        const n = Math.max(1, s.ferramentas.length), fw = Math.floor((W - 12 - (n - 1) * 4) / n);
        const acoes = H - 24, testar = [6, H - 52, W - 12, 24], tw = Math.floor((W - 12 - 8) / 3);
        return {
          gx, gy, status: [6, ALT + 4, W - 12, 19],
          ferr: (i) => [6 + i * (fw + 4), gy + LH + 4, fw, 24],
          msg: [6, gy + LH + 32, W - 12, testar[1] - (gy + LH + 32) - 4],
          testar, dica: [6, acoes, tw, 20], recomecar: [6 + tw + 4, acoes, tw, 20], fases: [6 + 2 * (tw + 4), acoes, tw, 20],
        };
      }
      const gx = 6, gy = ALT + 6, cx = gx + LW + 8, cw = W - cx - 6;
      const bw = Math.floor((cw - 4) / 2);
      const fases = [cx, H - 24, cw, 18], linha2 = H - 46;
      const testar = [cx, linha2 - 28, cw, 24];
      const temMed = !!(s.jogo.medidor && s.jogo.medidor());
      const status = [cx, gy, cw, temMed ? 42 : 19];
      return {
        gx, gy, status,
        ferr: (i) => [cx, status[1] + status[3] + 5 + i * 26, cw, 23],
        msg: [gx, gy + LH + 5, LW, H - (gy + LH + 5) - 5],
        testar, dica: [cx, linha2, bw, 18], recomecar: [cx + bw + 4, linha2, cw - bw - 4, 18], fases,
      };
    }
    const testar = new Bio.Botao({ rotulo: 'Testar', icone: 'play', cor: C.amarelo, principal: true, semClique: true, r: () => L().testar, acao: () => botaoTestar() });
    const dica = new Bio.Botao({ rotulo: 'Dica', icone: 'lupa', cor: C.azulC, r: () => L().dica, acao: () => { cronoInicia(); pedirDica(); } });
    const recomecar = new Bio.Botao({ rotulo: 'Recomeçar', cor: C.creme, r: () => L().recomecar, acao: () => { if (!s.vaiResultado) comecaFase(s.fase); } });
    const fases = new Bio.Botao({ rotulo: 'Fases', icone: 'voltar', cor: C.cinzaC, r: () => L().fases, acao: () => { if (s.vaiResultado) return; if (s.estado !== 'edita') { s.jogo.parar(); s.estado = 'edita'; } ir(telaFases(s.fase)); } });
    // os botões das ferramentas (materiais, tamanhos): refeitos quando o minigame manda uma lista nova
    function botoesFerr() {
      if (s.botoesFerr) return s.botoesFerr;
      s.botoesFerr = s.ferramentas.map((f, i) => {
        const b = new Bio.Botao({ rotulo: '', r: () => L().ferr(i), acao: () => { cronoInicia(); if (s.estado === 'edita' && f.acao) f.acao(); } });
        b.draw = function (g, t) {
          const [x, y, w, h] = this.rect(), d = this.apertado ? 1 : 0, ok = f.ativo !== false && s.estado === 'edita';
          const sug = typeof f.sugere === 'function' ? f.sugere() : !!f.sugere;
          Bio.caixa(g, x, y + d, w, h - d, f.sel ? C.amarelo : ok ? C.creme : '#b9b0a0', { sombra: !this.apertado });
          if (sug && Math.floor(t * 4) % 2) Bio.caixa(g, x - 2, y - 2 + d, w + 4, h + 4 - d, 'rgba(255,255,255,0)', { borda: C.branco, sombra: false, luz: 'rgba(0,0,0,0)', escuro: 'rgba(0,0,0,0)' });
          const cy = y + d + Math.round(h / 2);
          if (f.forma === 'disco') { Bio.disco(g, x + 9, cy, (f.raio || 3) + 1, C.contorno); Bio.disco(g, x + 9, cy, f.raio || 3, f.cor); R(g, x + 9, cy, 1, 1, f.claro || C.cinzaE); }
          else { R(g, x + 4, cy - 3, 11, 6, C.contorno); R(g, x + 5, cy - 2, 9, 4, f.cor); R(g, x + 5, cy - 2, 9, 1, f.claro || f.cor); }
          const tx = x + 19, mw = w - 22;
          escreve(g, cabe(f.nome, mw), tx, y + d + 3, ok ? C.tinta : C.cinzaE);
          escreve(g, cabe(f.sub || '', mw), tx, y + d + 13, ok ? C.verdeE : C.cinzaE);
        };
        return b;
      });
      return s.botoesFerr;
    }
    const tl = {
      titulo: () => tituloFase(def, s.fase),
      get botoes() { return botoesFerr().concat([testar, dica, recomecar, fases]); },
      entrar() { cronoContinua(); segurando = false; },
      sair() { cronoPausa(); segurando = false; if (s.jogo.toque) s.jogo.toque('hover', -99, -99); },
      update(dt) {
        if (s.estado === 'testa' || s.jogo.sempre) s.jogo.atualizar(dt);
        if (s.vaiResultado) { s.vaiResultado.t -= dt; if (s.vaiResultado.t <= 0) { const ctx = s.vaiResultado.ctx; s.vaiResultado = null; ir(telaResultado(ctx)); } }
        // os botões mudam com o estado (como o Testar/Parar/Corrigir de antes)
        const bloq = s.estado === 'edita' && s.jogo.podeTestar ? s.jogo.podeTestar() : null;
        testar.rotulo = s.estado === 'edita' ? 'Testar' : s.estado === 'testa' ? 'Parar' : s.vaiResultado ? 'Venceu!' : 'Corrigir';
        testar.icone = s.estado === 'edita' ? 'play' : s.estado === 'testa' ? 'xis' : 'voltar';
        testar.ativo = !bloq && !s.vaiResultado; testar.pulsa = s.estado === 'edita' && !bloq;
        const nd = (def.fases[s.fase].dicas || []).length;
        dica.ativo = s.dicas < nd && !s.vaiResultado; dica.visivel = nd > 0; dica.pulsa = s.pedeDica && dica.ativo;
        dica.rotulo = s.dicas >= nd ? 'Sem dica' : 'Dica ' + (s.dicas + 1) + '/' + nd;
        const Lo = L();
        recomecar.rotulo = Bio.larg('Recomeçar', 1) + 8 <= Lo.recomecar[2] ? 'Recomeçar' : 'Refazer';
        dica.icone = Bio.larg(dica.rotulo, 1) + 22 <= Lo.dica[2] ? 'lupa' : null;
      },
      draw(g, t) {
        Px().dither(g, 0, 0, U.W, U.H, '#24304e', '#202a45');
        const Lo = L();
        // o jogo (o canvas pequeno do minigame), com a moldura escura
        if (!s.off) { s.off = Bio.mk(LW, LH); s.offg = s.off.getContext('2d'); }
        const og = s.offg;
        og.setTransform(1, 0, 0, 1, 0, 0); og.globalAlpha = 1; og.globalCompositeOperation = 'source-over'; og.imageSmoothingEnabled = false;
        s.jogo.desenhar(og, s.estado);
        R(g, Lo.gx - 2, Lo.gy - 2, LW + 4, LH + 4, C.contorno);
        g.drawImage(s.off, Lo.gx, Lo.gy);
        // o cronômetro, o recorde e o medidor (o orçamento da ponte)
        desenhaStatus(g, Lo.status);
        // a mensagem (o objetivo, o que deu errado, o que fazer) e o material usado
        desenhaMsg(g, Lo.msg);
      },
      toque(tipo, x, y) {
        const Lo = L(), lx = x - Lo.gx, ly = y - Lo.gy, noJogo = lx >= 0 && ly >= 0 && lx < LW && ly < LH;
        if (s.vaiResultado) return;
        if (tipo === 'down') {
          if (!noJogo) return;
          cronoInicia();
          if (s.estado === 'fim') { botaoTestar(); return; } // (depois de não dar certo, tocar no jogo volta a montar)
          if (s.estado !== 'edita') return;
          segurando = true;
          s.jogo.toque('down', lx, ly);
        } else if (tipo === 'move') { if (segurando && s.estado === 'edita') s.jogo.toque('move', lx, ly); }
        else if (tipo === 'hover') { if (s.estado === 'edita') s.jogo.toque('hover', noJogo ? lx : -99, noJogo ? ly : -99); }
        else if (tipo === 'up' || tipo === 'cancel') { if (segurando) { segurando = false; if (s.estado === 'edita') s.jogo.toque('up', lx, ly); } }
      },
    };
    function desenhaStatus(g, r) {
      const [x, y, w, h] = r, rec = E.Progresso.recorde(s.id, s.fase);
      Bio.caixa(g, x, y, w, h, C.creme, { sombra: false });
      icone(g, 'relogio', x + 3, y + 3);
      escreve(g, E.fmtTempo(cronoMs()), x + 18, y + 6, C.tinta);
      if (rec) escreve(g, 'Rec ' + minSeg(rec.tempo_ms), x + w - 5, y + 6, C.cinzaE, { alinha: 'd' });
      const m = s.jogo.medidor ? s.jogo.medidor() : null;
      if (!m) return;
      if (U.emPe) return desenhaMedidor(g, m, x + 58, y + 2, w - 62, h - 4);
      desenhaMedidor(g, m, x + 4, y + 19, w - 8, h - 22);
    }
    function desenhaMedidor(g, m, x, y, w, h) {
      const v = m.valor.replace(/^R\$ /, '').replace(' / R$ ', '/'), est = !!m.estourou;
      if (U.emPe) {
        escreve(g, cabe(m.rotulo + ' R$ ' + v, w), x + w, y + 1, est ? C.vermelhoE : C.tinta, { alinha: 'd' });
        R(g, x, y + h - 3, w, 3, C.cremeE); R(g, x, y + h - 3, Math.round(w * clamp(m.frac, 0, 1)), 3, est ? C.vermelho : C.verde);
        return;
      }
      escreve(g, cabe(m.rotulo, w), x, y, C.cinzaE);
      escreve(g, cabe('R$ ' + v, w), x, y + 10, est ? C.vermelhoE : C.tinta);
      R(g, x, y + h - 3, w, 3, C.cremeE); R(g, x, y + h - 3, Math.round(w * clamp(m.frac, 0, 1)), 3, est ? C.vermelho : C.verde);
    }
    function desenhaMsg(g, r) {
      const [x, y, w, h] = r;
      if (h < 14) return;
      Bio.caixa(g, x, y, w, h, C.cremeC, { sombra: false });
      const cor = s.tom === 'bad' ? C.vermelhoE : s.tom === 'ok' ? C.verdeE : C.tinta;
      const mat = s.jogo.material ? s.jogo.material() : '';
      const linhasMax = Math.max(1, Math.floor((h - 8 - (mat ? 11 : 0)) / 11));
      let ls = Bio.quebra(s.texto || '', w - 12, 1);
      if (ls.length > linhasMax) { ls = ls.slice(0, linhasMax); ls[linhasMax - 1] = cabe(ls[linhasMax - 1] + '…', w - 12); }
      ls.forEach((l, i) => escreve(g, l, x + 6, y + 5 + i * 11, cor));
      if (mat && h >= 26) escreve(g, cabe(mat, w - 12), x + 6, y + h - 13, C.cinzaE);
    }
    return tl;
  }

  /* ================================================================ TELA 3: O RESULTADO (como o da Biomedicina) */
  function telaResultado(ctx) {
    const { s, linhas, est, xp } = ctx, def = s.def;
    let t = 0, vistas = 0, somou = false, moedaEm = 0;
    const titulo = est === 3 ? 'PERFEITO!' : est === 2 ? 'MUITO BEM!' : 'QUASE LÁ!';
    // o que vai no rodapé (cada linha só se precisar: o cartão tem a altura do que mostra, sem buraco no meio)
    function rodape(w) {
      const L = [];
      const pos = ctx.recorde ? 'RECORDE!' : 'recorde ' + ctx.rec.xp + ' XP';
      L.push({ tipo: 'nivel', texto: NF[ctx.fase] + ' · ' + xp.total + ' XP · ' + pos, cor: ctx.recorde ? Px().c('h') : C.tinta });
      L.push({ tipo: 'par', texto: xp.base + ' da fase + ' + xp.tempo + ' de tempo + ' + xp.estrelas + ' de estrelas', cor: C.cinzaE });
      if (ctx.rec) L.push({ tipo: 'par', texto: ctx.ganho ? 'Fase repetida: ganhou só a diferença do seu recorde (+' + ctx.ganho + ' XP).' : 'Fase repetida: só ganha XP quem bate o próprio recorde.', cor: C.cinzaE });
      if (ctx.lendariaFora) L.push({ tipo: 'par', texto: 'Figurinha LENDÁRIA: só no Difícil!', cor: Px().c('e') });
      for (const l of L) l.ls = l.tipo === 'par' ? Bio.quebra(l.texto, w - 20, 1) : [l.texto];
      return L;
    }
    const topoLinhas = () => (U.emPe ? 58 : 34);
    function caixa() {
      const W = U.W, H = U.H, cw = Math.min(W - 12, 300), R0 = rodape(cw);
      let ch = topoLinhas() + 3 * 18 + 6 + R0.reduce((a, l) => a + l.ls.length * 11 + 2, 0) + 6 + 28;
      ch = Math.min(ch, H - ALT - 8);
      return [Math.round((W - cw) / 2), ALT + 4 + Math.round((H - ALT - 8 - ch) / 2), cw, ch, R0];
    }
    const posLinha = (i) => { const [x, y] = caixa(); return [x + 10, y + topoLinhas() + i * 18]; };
    const larguraLinhas = () => { const w = caixa()[2]; return U.emPe ? w - 20 : w - 80; };
    const seguir = new Bio.Botao({ rotulo: 'Continuar', icone: 'play', cor: Px().c('d'), principal: true, pulsa: true,
      r: () => { const [x, y, w, h] = caixa(); return [x + w / 2 - 50, y + h - 26, 100, 20]; },
      acao: () => { if (t < 2.4) { t = 2.4; vistas = 3; return; } ir(telaFigurinha(ctx)); } });
    return {
      titulo: () => tituloFase(def, ctx.fase),
      botoes: [seguir],
      entrar() { t = 0; placar.zera(ctx.xpAntes); },
      update(dt) {
        t += dt;
        const n = Math.min(3, Math.floor((t - 0.4) / 0.45) + 1);
        if (t > 0.4 && n > vistas) {
          for (let i = vistas; i < n; i++) { const L = linhas[i], [x, y] = posLinha(i); if (L.ok) { estoura(x + 10, y + 5, [Px().c('d'), Px().c('f')], 12, { faisca: true }); E.SOM.estrela(); } else E.SOM.tira(); }
          vistas = n;
        }
        if (t > 1.9 && t - dt <= 1.9) { const [x, y, w] = caixa(); estoura(x + w - 34, y + 40, [Px().c('d'), Px().c(8)], 24, { v: 90 }); E.SOM.fanfarra(); }
        if (t > 2.4 && !somou) { somou = true; if (ctx.ganho) { placar.soma(ctx.ganho); flutua('+' + ctx.ganho + ' XP', U.W - 80, ALT + 14, C.amarelo); } }
        // o XP contando no placar do topo: uma moedinha a cada pedaço
        if (somou && placar.valor - placar.mostrado > 1 && t - moedaEm > 0.11) { moedaEm = t; E.SOM.moeda(); }
      },
      draw(g) {
        fundoFesta(g, t);
        const [x, y, w, h, R0] = caixa();
        Bio.caixa(g, x, y, w, h, C.creme);
        escreve(g, titulo, x + 10, y + 8, est === 1 ? C.laranja : C.verdeE, { esc: w > 220 ? 2 : 1 });
        // as 3 linhas, cada uma com a sua estrela
        const lw = larguraLinhas();
        linhas.forEach((L, i) => {
          if (i >= vistas) return;
          const [lx, ly] = posLinha(i);
          R(g, lx, ly - 3, lw, 15, i % 2 ? 'rgba(0,0,0,0.04)' : 'rgba(0,0,0,0.08)');
          icone(g, L.icone, lx + 2, ly - 1);
          escreve(g, L.nome, lx + 18, ly + 2, C.tinta);
          escreve(g, L.valor, lx + lw - 20, ly + 2, L.ok ? C.verdeE : C.cinzaE, { alinha: 'd' });
          Arte().estrelaGrande(g, lx + lw - 9, ly + 4, L.ok, Bio.saidaVolta(Math.min(1, (t - 0.4 - i * 0.45) / 0.3)) * 0.42);
        });
        // a medalha (cai e balança)
        if (t > 1.7) {
          const k = Bio.saidaVolta(Math.min(1, (t - 1.7) / 0.4)), mx = x + w - 34, my = y + (U.emPe ? 28 : 40) - Math.round((1 - k) * 30);
          Px().draw(g, MEDALHA[est - 1], mx, my + Math.round(Math.sin(t * 3)), { esc: U.emPe ? 2 : 3, sombra: false });
          escreve(g, NOME_MED[est - 1], mx, my + (U.emPe ? 14 : 20), C.tinta, { alinha: 'c' });
        }
        // o rodapé: a fase, o XP e o recorde; como o XP foi somado; os avisos
        if (t > 2.2) {
          let ry = posLinha(3)[1] + 4;
          for (const l of R0) {
            l.ls.forEach((s0, i) => {
              if (l.tipo === 'nivel') { Bio.disco(g, x + 15, ry + 3, 4, Px().K); Bio.disco(g, x + 15, ry + 3, 3, def.cor); escreve(g, cabe(s0, w - 32), x + 23, ry, l.cor); }
              else escreve(g, s0, x + 10, ry + i * 11, l.cor);
            });
            ry += l.ls.length * 11 + 2;
          }
        }
      },
    };
  }

  /* ================================================================ TELA 4: A FIGURINHA (a carta virando) */
  function telaFigurinha(ctx) {
    const { s, figura, nova } = ctx, def = s.def;
    let t = 0;
    const vira = { k: 0, verso: false };
    function rect() {
      const h = Math.min(U.H - ALT - 80, 130), w = Math.round(h * 0.72);
      return [Math.round((U.W - w) / 2), ALT + 32, w, h];
    }
    const prox = ctx.fase < def.fases.length - 1;
    const b1 = new Bio.Botao({ rotulo: prox ? 'Próxima fase' : 'Jogar de novo', icone: 'play', cor: Px().c('d'), principal: true,
      r: () => [Math.round(U.W / 2) - 104, U.H - 28, 100, 20],
      acao: () => { comecaFase(prox ? ctx.fase + 1 : ctx.fase); ir(telaJogo()); } });
    const b2 = new Bio.Botao({ rotulo: 'Fases', icone: 'voltar', cor: Px().c(7), r: () => [Math.round(U.W / 2) + 4, U.H - 28, 100, 20],
      acao: () => ir(telaFases(prox ? ctx.fase + 1 : ctx.fase)) });
    return {
      titulo: 'Figurinhas', botoes: [b1, b2],
      entrar() { t = 0; },
      update(dt) {
        t += dt;
        const antes = vira.k;
        vira.k = Math.min(t > 0.5 ? 1 : 0, vira.k + dt * 2.2);
        if (antes < 0.5 && vira.k >= 0.5) { const [x, y, w, h] = rect(); estoura(x + w / 2, y + h / 2, [Px().c('d'), Px().c('f'), Px().c(8)], 16, { faisca: true }); E.SOM.virar(); if (nova) setTimeout(() => { if (aberto) E.SOM.fanfarra(); }, 180); }
      },
      draw(g) {
        Px().dither(g, 0, 0, U.W, U.H, '#2a1d3e', '#251a37');
        escreve(g, nova ? 'FIGURINHA NOVA!' : 'SUA FIGURINHA', U.W / 2, ALT + 10, Px().c('d'), { alinha: 'c', sombra: Px().K });
        if (!figura) return;
        const [x, y, w, h] = rect();
        Bio.Jogo.carta(g, figura, x + w / 2, y + h / 2, w, h, vira.k, t, vira.verso);
        if (nova && vira.k >= 1) escreve(g, 'NOVA', x + w / 2, y - 9, Px().c('c'), { alinha: 'c', sombra: Px().K });
        if (t > 1.5) escreve(g, vira.verso ? 'Toque para ver a frente' : 'Toque na carta para virar', U.W / 2, y + h + 8, Px().c(7), { alinha: 'c' });
      },
      toque(tipo, x, y) { if (tipo === 'down' && dentro(x, y, rect()) && vira.k >= 1) { vira.verso = !vira.verso; E.SOM.virar(); } },
    };
  }

  /* ================================================================ TELA 5: O ÁLBUM da Engenharia (as 9 figurinhas) */
  function telaAlbum(voltar) {
    let aberta = null;
    const jogos = ['ponte', 'cidade', 'engrenagens'];
    function grade() {
      const tam = U.emPe ? 46 : 38, gap = U.emPe ? 18 : 14, cols = 3, larg = cols * tam + (cols - 1) * gap;
      if (U.emPe) return { tam, gap, x0: Math.round((U.W - larg) / 2), y0: ALT + 40, passoY: tam + 40, rot: 'cima' };
      // deitado: o nome do curso à esquerda e as 3 figurinhas ao lado, o conjunto no meio da tela
      const lg = 22, larg2 = cols * tam + (cols - 1) * lg, rotW = 118, gx = Math.round((U.W - rotW - 10 - larg2) / 2);
      return { tam, gap: lg, x0: gx + rotW + 10, y0: ALT + 28, passoY: tam + 28, rot: 'lado', rx: gx };
    }
    const pos = (j, i) => { const G = grade(); return [G.x0 + i * (G.tam + G.gap), G.y0 + j * G.passoY]; };
    const voltarBtn = new Bio.Botao({ rotulo: 'Voltar', icone: 'voltar', cor: C.amarelo, principal: true, r: () => [8, U.H - 26, 76, 20], acao: () => ir(voltar()) });
    return {
      titulo: 'Figurinhas da Engenharia', botoes: [voltarBtn],
      update(dt) { if (aberta) aberta.k = Math.min(1, aberta.k + dt * 2.5); },
      draw(g, t) {
        R(g, 0, 0, U.W, U.H, '#e9dcc0');
        for (let y = ALT + 8; y < U.H; y += 10) R(g, 0, y, U.W, 1, 'rgba(120,150,200,0.25)');
        R(g, 14, 0, 1, U.H, 'rgba(216,67,59,0.35)');
        const G = grade();
        escreve(g, 'Achadas: ' + Figurinhas.total() + '/' + FIGURINHAS.length, G.rot === 'lado' ? G.rx : U.W / 2, ALT + (G.rot === 'lado' ? 9 : 12), C.tinta, { alinha: G.rot === 'lado' ? 'e' : 'c' });
        jogos.forEach((jid, j) => {
          const d = E.jogo(jid);
          const [x0, y0] = pos(j, 0);
          if (G.rot === 'lado') { escreve(g, d ? d.curso.replace('Engenharia ', '') : jid, G.rx, y0 + G.tam / 2 - 9, C.tinta); escreve(g, cabe(d ? d.titulo : '', 118), G.rx, y0 + G.tam / 2 + 2, C.cinzaE); }
          else escreve(g, d ? d.curso : jid, U.W / 2, y0 - 13, C.tinta, { alinha: 'c' });
          FIGURINHAS.filter((f) => f.jogo === jid).forEach((it, i) => {
            const [x, y] = pos(j, i), tem = Figurinhas.tem(it.id);
            if (tem) { const rr = Bio.Jogo.RAR[it.raridade] || Bio.Jogo.RAR.comum; R(g, x - 2, y - 2, G.tam + 4, G.tam + 4, rr.cor); }
            Arte().figurinha(g, it, x, y, G.tam, t, !tem);
            let nome = tem ? it.nome : '???';
            const mw = G.tam + G.gap - 2;
            if (Bio.larg(nome, 1) > mw) nome = cabe(nome, mw);
            escreve(g, nome, x + G.tam / 2, y + G.tam + 4, tem ? C.tinta : C.cinzaE, { alinha: 'c' });
          });
        });
        if (aberta) {
          g.globalAlpha = 0.6; R(g, 0, 0, U.W, U.H, '#07040c'); g.globalAlpha = 1;
          const h = Math.min(U.H - ALT - 40, 150), w = Math.round(h * 0.72);
          Bio.Jogo.carta(g, aberta.it, U.W / 2, ALT + 14 + h / 2, w, h, aberta.k, t, aberta.verso);
          escreve(g, aberta.verso ? 'Toque para fechar' : 'Toque para virar', U.W / 2, ALT + 22 + h, C.cremeC, { alinha: 'c' });
        }
      },
      toque(tipo, x, y) {
        if (tipo !== 'down') return;
        if (aberta) { if (!aberta.verso && aberta.k >= 1) { aberta.verso = true; E.SOM.virar(); } else if (aberta.k >= 1) { aberta = null; E.SOM.tira(); } return; }
        const G = grade();
        jogos.forEach((jid, j) => FIGURINHAS.filter((f) => f.jogo === jid).forEach((it, i) => {
          const [ix, iy] = pos(j, i);
          if (!dentro(x, y, [ix, iy, G.tam, G.tam + 12])) return;
          if (Figurinhas.tem(it.id)) { aberta = { it, k: 0, verso: false }; E.SOM.virar(); }
          else {
            flutua('Vença a fase ' + (it.fase + 1) + (it.fase === 2 ? ' (Difícil)' : ''), ix + G.tam / 2, iy, C.vermelhoE); E.SOM.erro();
          }
        }));
      },
    };
  }

  /* ================================================================ abrir e fechar */
  function abrir(game, id) {
    montar();
    if (aberto) fechar();
    A0 = sessao(game, id);
    aberto = true;
    painel.classList.add('is-open');
    document.body.classList.add('eng-aberto');
    ajustar();
    if (game) { game.locked = true; if (game.keys) game.keys.clear(); }
    cartaoAt = null; faixa = null; botaoDown = null; segurando = false;
    for (const p of PART) p.v = 0;
    for (const o of TXT) o.v = 0;
    placar.zera(E.Progresso.xpTotal());
    tela = null; fade = { t: 0, fase: 'entra' };
    trocar(telaFases());
    window.addEventListener('keydown', teclado, true);
    cancelAnimationFrame(raf);
    ultimo = performance.now();
    raf = requestAnimationFrame(quadro);
    try { cv.focus({ preventScroll: true }); } catch (e) { /* ok */ }
    E.pontuar(id, game); // estrelas de antes do cadastro (ou que não subiram sem rede) entram no ranking agora
  }
  function fechar() {
    if (!aberto) return;
    const s = A0, game = s && s.game;
    if (tela && tela.sair) try { tela.sair(); } catch (e) { /* ok */ }
    if (s) {
      if (s.vaiResultado) { s.vaiResultado = null; } // (a vitória já foi salva; ela só não mostra o resultado)
      if (s.estado !== 'edita') { s.jogo.parar(); s.estado = 'edita'; } // (fechou no meio do teste: volta a montar)
      if (s.jogo.fechar) s.jogo.fechar();
    }
    cronoPausa();
    if (E.SOM.motor) E.SOM.motor(false);
    aberto = false; tela = null; fade = null; cartaoAt = null; A0 = null;
    cancelAnimationFrame(raf); raf = 0;
    window.removeEventListener('keydown', teclado, true);
    painel.classList.remove('is-open');
    document.body.classList.remove('eng-aberto');
    if (game) { game.locked = false; if (game.keys) game.keys.clear(); }
  }

  DL.MiniEngUI = {
    abrir, fechar, aberto: () => aberto, Figurinhas, FIGURINHAS,
    get atual() { return A0; },
    // (para os testes)
    _tela: () => tela, _U: U, _entrada: entrada, _ir: ir,
  };
})();
