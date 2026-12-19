/* Trivento Experience — o PADRÃO das janelas dos minigames das salas de aula (css: mg-padrao.css).
   Modelo: a Agronomia (a antiga minigames/agro-drone.js, hoje substituída pelo drone de precisão em minigames/drone/). Cada minigame continua com o seu jogo; daqui vêm só:
     DL.MgPadrao.cabecalho({ curso, titulo, tituloId, etapas, etapasId, dica, fechar })  → HTML do cabeçalho verde
     DL.MgPadrao.etapa(raiz, n)        → acende a pílula n (as anteriores ficam com ✓)
     DL.MgPadrao.intro(caixa, cfg)     → tela de início por cima do conteúdo: desenho, fases, dica e "Começar"
       cfg = { antes: elemento do conteúdo (fica escondido até começar), arte: 'ponte' | ..., titulo, texto,
               fases: [[nome, texto]], dica, botao, comecar() }
     DL.MgPadrao.fecharIntro(caixa)    → tira a tela de início (ex.: ao fechar a janela)
     DL.MgPadrao.enter(caixa)          → "aperta" Começar (para quem trata o Enter no próprio teclado)
   As artes são desenhadas por código, em pixel, numa tela de 200 × 125 ampliada 4×. */
(function () {
  'use strict';
  const DL = window.DL;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const AW = 200, AH = 125, AE = 4;

  /* ---------------------------------------------------------------- cabeçalho */
  // dica: { id } (botão "? Dica" laranja) · fechar: { id, attrs } (o id e os atributos que o jogo já usa)
  function cabecalho(o) {
    const etapas = o.etapas && o.etapas.length
      ? '<ol class="mgp-head__etapas"' + (o.etapasId ? ' id="' + o.etapasId + '"' : '') + ' aria-label="Etapas">' +
        o.etapas.map((t, i) => '<li data-e="' + (i + 1) + '">' + esc(t) + '</li>').join('') + '</ol>'
      : '';
    const dica = o.dica ? '<button type="button" class="mgp-head__dica"' + (o.dica.id ? ' id="' + o.dica.id + '"' : '') + ' ' + (o.dica.attrs || '') + ' title="Pedir uma dica">? <span>Dica</span></button>' : '';
    const f = o.fechar || {};
    return '<header class="mgp-head">' +
      '<div class="mgp-head__titulo"><span class="mgp-head__marca">Desafio · ' + esc(o.curso) + '</span>' +
      '<h2' + (o.tituloId ? ' id="' + o.tituloId + '"' : '') + '>' + esc(o.titulo) + '</h2></div>' +
      etapas +
      '<div class="mgp-head__acoes">' + dica +
      '<button type="button" class="mgp-head__fechar"' + (f.id ? ' id="' + f.id + '"' : '') + ' ' + (f.attrs || '') + ' aria-label="Fechar">Fechar <kbd>Esc</kbd></button></div>' +
      '</header>';
  }
  function etapa(raiz, n) {
    if (!raiz) return;
    raiz.querySelectorAll('.mgp-head__etapas li').forEach((li) => {
      const e = +li.dataset.e;
      li.classList.toggle('is-on', e === n);
      li.classList.toggle('is-feita', e < n);
    });
  }

  /* ---------------------------------------------------------------- tela de início */
  const INTROS = new Map(); // caixa → { el, antes, tecla }
  function fecharIntro(caixa) {
    const it = INTROS.get(caixa);
    if (!it) return;
    INTROS.delete(caixa);
    window.removeEventListener('keydown', it.tecla, true);
    it.el.remove();
    if (it.antes) it.antes.style.display = it.display;
  }
  function intro(caixa, cfg) {
    fecharIntro(caixa);
    const el = document.createElement('div');
    el.className = 'mgp mgp-intro';
    el.innerHTML =
      '<div class="mgp-intro__tela">' +
        '<div class="mgp-intro__arte" aria-hidden="true"><canvas width="' + AW * AE + '" height="' + AH * AE + '"></canvas></div>' +
        '<div class="mgp-intro__texto">' +
          '<h3>' + esc(cfg.titulo) + '</h3>' +
          '<p>' + esc(cfg.texto) + '</p>' +
          '<ol class="mgp-intro__fases">' + (cfg.fases || []).map(([n, t]) => '<li><b>' + esc(n) + '</b><span>' + esc(t) + '</span></li>').join('') + '</ol>' +
          (cfg.dica ? '<p class="mgp-intro__dica">💡 ' + esc(cfg.dica) + '</p>' : '') +
          '<div class="mgp-intro__acoes"><button type="button" class="mgp-btn" data-mgp-ir>' + esc(cfg.botao || 'Começar') + ' <kbd>Enter</kbd></button></div>' +
        '</div>' +
      '</div>';
    const antes = cfg.antes || null;
    if (antes) antes.parentNode.insertBefore(el, antes); else caixa.appendChild(el);
    const it = { el, antes, display: antes ? antes.style.display : '', tecla: null };
    if (antes) antes.style.display = 'none';
    const ir = () => { fecharIntro(caixa); if (cfg.comecar) cfg.comecar(); };
    it.tecla = (ev) => {
      if (!el.isConnected || !el.getClientRects().length) return;
      if (ev.key === 'Enter' && !ev.repeat) { ev.preventDefault(); ev.stopImmediatePropagation(); ir(); }
    };
    window.addEventListener('keydown', it.tecla, true);
    INTROS.set(caixa, it);
    el.querySelector('[data-mgp-ir]').onclick = ir;
    const cv = el.querySelector('canvas'), g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.setTransform(AE, 0, 0, AE, 0, 0);
    (ARTES[cfg.arte] || ARTES.sala)(g);
    requestAnimationFrame(() => { const b = el.querySelector('[data-mgp-ir]'); if (b && el.isConnected) b.focus({ preventScroll: true }); });
    return el;
  }

  /* ---------------------------------------------------------------- as artes (pixel, 200 × 125) */
  const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const disco = (g, cx, cy, r, c) => { g.fillStyle = c; for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y)); g.fillRect(cx - w, cy + y, w * 2 + 1, 1); } };
  const seta = (g, x0, y0, x1, y1, c) => { // reta (horizontal ou vertical) com a ponta
    if (x0 === x1) { R(g, x0, Math.min(y0, y1), 1, Math.abs(y1 - y0), c); const d = y1 > y0 ? -1 : 1; R(g, x1 - 2, y1 + d * 2, 5, 1, c); R(g, x1 - 1, y1 + d, 3, 1, c); }
    else { R(g, Math.min(x0, x1), y0, Math.abs(x1 - x0), 1, c); const d = x1 > x0 ? -1 : 1; R(g, x1 + d * 2, y0 - 2, 1, 5, c); R(g, x1 + d, y0 - 1, 1, 3, c); }
  };
  function ceu(g, a, b) { for (let y = 0; y < AH; y++) { const k = y / AH; g.fillStyle = mix(a, b, k); g.fillRect(0, y, AW, 1); } }
  function mix(a, b, k) {
    const p = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
    const A = p(a), B = p(b);
    return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',') + ')';
  }
  function nuvem(g, x, y, s) { R(g, x + 2 * s, y, 8 * s, 2 * s, '#ffffff'); R(g, x, y + 2 * s, 14 * s, 2 * s, '#ffffff'); R(g, x + 1 * s, y + 4 * s, 12 * s, 1 * s, '#dfe9f2'); }
  // a mesa com o monitor (para os jogos de computador)
  function mesa(g, cor) { R(g, 0, 104, AW, 21, '#6b4a2f'); R(g, 0, 104, AW, 2, '#8a6440'); R(g, 0, 118, AW, 7, '#56391f'); if (cor) R(g, 0, 0, AW, 104, cor); }

  const ARTES = {
    sala(g) { ceu(g, '#0b6447', '#044C34'); mesa(g); },

    // Code Review: o editor com as linhas numeradas, a linha com o bug em vermelho e a lupa
    codigo(g) {
      mesa(g, '#16324a');
      for (let x = 0; x < AW; x += 20) R(g, x, 0, 1, 104, '#1b3a55');
      R(g, 22, 8, 156, 92, '#0d1117'); R(g, 22, 8, 156, 8, '#21262d');
      [['#ff5f56', 27], ['#ffbd2e', 33], ['#27c93f', 39]].forEach(([c, x]) => R(g, x, 11, 3, 3, c));
      R(g, 50, 10, 34, 6, '#0d1117'); R(g, 54, 12, 22, 2, '#8b949e');
      R(g, 22, 16, 14, 84, '#161b22');
      const linhas = [[10, '#ff7b72', 28, '#79c0ff', 40], [14, '#d2a8ff', 22], [10, '#ff7b72', 18, '#a5d6ff', 34], [18, '#8b949e', 50], [14, '#ff7b72', 26, '#79c0ff', 18], [22, '#a5d6ff', 30], [10, '#ff7b72', 20], [14, '#d2a8ff', 44], [6, '#8b949e', 10]];
      linhas.forEach((l, i) => {
        const y = 21 + i * 8;
        if (i === 4) { R(g, 36, y - 2, 142, 7, '#4a1d22'); R(g, 36, y - 2, 2, 7, '#f85149'); }
        R(g, 26, y, 6, 2, i === 4 ? '#f85149' : '#484f58');
        let x = 42 + (i % 3 === 1 ? 8 : 0);
        for (let k = 1; k < l.length; k += 2) { R(g, x, y, l[k + 1] || 10, 2, l[k]); x += (l[k + 1] || 10) + 4; }
      });
      // a lupa em cima da linha do bug
      disco(g, 152, 56, 13, '#f2c14e'); disco(g, 152, 56, 10, '#cfe8ff'); disco(g, 152, 56, 8, '#9cc8f0');
      R(g, 160, 64, 4, 4, '#f2c14e'); R(g, 163, 67, 4, 4, '#c98f1a'); R(g, 166, 70, 6, 6, '#6b4a2f');
      R(g, 146, 53, 12, 2, '#f85149'); R(g, 151, 48, 2, 12, '#f85149');
      // o selo verde de "corrigido"
      disco(g, 40, 111, 9, '#2ea062'); [[35, 110], [36, 111], [37, 112], [38, 113], [39, 112], [40, 111], [41, 110], [42, 109], [43, 108], [44, 107]].forEach(([x, y]) => R(g, x, y, 2, 2, '#fff'));
    },

    // Fluxograma: Início → processo → decisão (Sim / Não) → Fim, com a energia acesa
    fluxo(g) {
      ceu(g, '#0f3d2c', '#0a2a1f');
      for (let x = 0; x < AW; x += 10) for (let y = 0; y < AH; y += 10) R(g, x, y, 1, 1, '#1d5a43');
      const L = '#bfe7d3', E = '#ffc857';
      // início (oval verde)
      R(g, 82, 6, 36, 12, '#2ea062'); R(g, 80, 8, 40, 8, '#2ea062'); R(g, 88, 11, 24, 2, '#e9f2ee');
      seta(g, 100, 18, 100, 30, E);
      // processar (retângulo)
      R(g, 74, 30, 52, 16, '#2a9d8f'); R(g, 74, 30, 52, 2, '#43c2b2'); R(g, 82, 37, 36, 2, '#e9f2ee');
      seta(g, 100, 46, 100, 56, E);
      // decisão (losango laranja)
      for (let i = 0; i < 14; i++) R(g, 100 - i * 1.6, 56 + i, i * 3.2 + 1, 1, '#ED721B');
      for (let i = 0; i < 14; i++) R(g, 100 - (13 - i) * 1.6, 70 + i, (13 - i) * 3.2 + 1, 1, '#ED721B');
      R(g, 92, 69, 16, 2, '#fff3e8');
      // Sim → (direita) loop amarelo; Não ↓ fim
      seta(g, 123, 70, 146, 70, L); R(g, 128, 63, 10, 2, L);
      R(g, 146, 62, 34, 16, '#e9c46a'); R(g, 146, 62, 34, 2, '#f4d98c'); R(g, 152, 69, 22, 2, '#5c4a12');
      R(g, 162, 78, 1, 20, L); R(g, 100, 97, 63, 1, L);
      seta(g, 100, 84, 100, 104, E); R(g, 90, 88, 8, 2, L);
      // entrada (paralelogramo à esquerda)
      for (let i = 0; i < 16; i++) R(g, 22 + (16 - i) / 2, 62 + i, 40, 1, '#76c893');
      R(g, 30, 69, 24, 2, '#0f3d2c');
      seta(g, 70, 70, 77, 70, L);
      // fim
      R(g, 82, 104, 36, 12, '#c0392b'); R(g, 80, 106, 40, 8, '#c0392b'); R(g, 90, 109, 20, 2, '#fde8e6');
      // o pontinho de energia correndo
      disco(g, 100, 24, 2, '#fff6c2');
    },

    // Cabos e Ping: o switch e o rack com os cabos coloridos ligados e o Wi-Fi voltando
    rede(g) {
      ceu(g, '#1d3557', '#10223a'); mesa(g);
      R(g, 0, 0, AW, 104, '#17304d');
      for (let y = 10; y < 100; y += 12) R(g, 0, y, AW, 1, '#1c3858');
      // o rack (direita)
      R(g, 130, 10, 52, 94, '#22272e'); R(g, 132, 12, 48, 90, '#2d333b');
      for (let i = 0; i < 6; i++) { const y = 16 + i * 14; R(g, 135, y, 42, 10, '#1c2128'); R(g, 138, y + 4, 12, 2, '#57606a'); R(g, 170, y + 3, 3, 3, i % 2 ? '#3fb950' : '#e3b341'); }
      // o switch (esquerda)
      R(g, 14, 58, 72, 18, '#30363d'); R(g, 14, 58, 72, 3, '#444c56');
      const cores = ['#ED721B', '#2ea062', '#f2c14e', '#e9f2ee'];
      cores.forEach((c, i) => { const x = 20 + i * 16; R(g, x, 65, 9, 7, '#0d1117'); R(g, x + 2, 66, 5, 2, c); R(g, x + 4, 62, 2, 2, '#3fb950'); });
      // os cabos (curvas em degraus)
      cores.forEach((c, i) => {
        const x = 24 + i * 16, yr = 21 + ((i * 2 + 1) % 4) * 14;
        R(g, x, 76, 2, 10 + i * 3, c); R(g, x, 86 + i * 3, 112 - i * 6 - x + 6 + i * 6, 2, c);
        const xv = 118 + i * 3; R(g, xv, yr, 2, 88 + i * 3 - yr, c); R(g, xv, yr, 17, 2, c);
      });
      // o Wi-Fi voltando
      const W = '#bfe7d3';
      [[16, 0], [11, 0], [6, 0]].forEach(([r], k) => { for (let a = -6; a <= 6; a++) { const t = (a / 6) * 0.75; R(g, 50 + Math.round(Math.sin(t) * r), 40 - Math.round(Math.cos(t) * r), 2, 2, k === 0 ? '#6c8aa8' : W); } });
      disco(g, 51, 41, 2, W);
    },

    // Ponte: o vão com o rio, a ponte de treliça e o carrinho chegando
    ponte(g) {
      ceu(g, '#8ecae6', '#cfe9f5'); nuvem(g, 20, 12, 1); nuvem(g, 140, 8, 1);
      for (let x = 0; x < AW; x++) { const h = 6 + Math.round(4 * Math.sin(x / 13) + 3 * Math.sin(x / 5)); R(g, x, 66 - h, 1, h, '#a7c9a0'); }
      R(g, 0, 70, 62, 55, '#8a5a35'); R(g, 138, 70, 62, 55, '#8a5a35'); R(g, 0, 68, 62, 3, '#5c8f3e'); R(g, 138, 68, 62, 3, '#5c8f3e');
      for (let i = 0; i < 40; i++) R(g, (i * 37) % 60, 76 + ((i * 13) % 45), 2, 1, '#74482a'), R(g, 140 + ((i * 29) % 58), 76 + ((i * 17) % 45), 2, 1, '#74482a');
      R(g, 62, 100, 76, 25, '#3f86c9'); for (let x = 64; x < 136; x += 9) R(g, x, 104 + (x % 3) * 3, 5, 1, '#8ec5ef');
      // a treliça
      const T = '#c0c7cf', A = '#7d8792';
      R(g, 60, 68, 80, 3, '#4b5563');
      for (let i = 0; i < 4; i++) { const x0 = 62 + i * 19; for (let k = 0; k < 19; k++) { R(g, x0 + k, 67 - Math.round(k * 0.9), 1, 2, T); R(g, x0 + k, 50 + Math.round(k * 0.9), 1, 2, i % 2 ? A : T); } }
      R(g, 62, 50, 76, 2, T);
      [62, 81, 100, 119, 138].forEach((x) => { R(g, x - 1, 66, 3, 3, '#e5e7eb'); R(g, x - 1, 49, 3, 3, '#e5e7eb'); });
      // o carro
      R(g, 22, 58, 22, 7, '#d62828'); R(g, 27, 53, 12, 5, '#d62828'); R(g, 29, 54, 4, 3, '#cfe8ff'); R(g, 34, 54, 4, 3, '#cfe8ff');
      disco(g, 27, 66, 2, '#222'); disco(g, 39, 66, 2, '#222'); R(g, 44, 60, 2, 2, '#ffd166');
    },

    // Engrenagens: a pequena movendo a grande, com as setinhas de giro
    engrenagens(g) {
      ceu(g, '#dbe7f5', '#b8cde6');
      for (let x = 0; x < AW; x += 16) R(g, x, 0, 1, AH, '#c9d8ea'); for (let y = 0; y < AH; y += 16) R(g, 0, y, AW, 1, '#c9d8ea');
      const eng = (cx, cy, r, dentes, cor, claro, fase) => {
        g.fillStyle = cor;
        for (let i = 0; i < dentes; i++) { const a = fase + (i / dentes) * Math.PI * 2; for (let k = r - 1; k < r + 5; k++) g.fillRect(Math.round(cx + Math.cos(a) * k) - 2, Math.round(cy + Math.sin(a) * k) - 2, 5, 5); }
        disco(g, cx, cy, r, cor); disco(g, cx, cy, r - 4, claro); disco(g, cx, cy, Math.round(r * 0.35), cor); disco(g, cx, cy, 3, '#1f2933');
        for (let i = 0; i < 4; i++) { const a = fase + i * Math.PI / 2; for (let k = Math.round(r * 0.35); k < r - 4; k++) g.fillRect(Math.round(cx + Math.cos(a) * k) - 1, Math.round(cy + Math.sin(a) * k) - 1, 3, 3); }
      };
      eng(122, 64, 34, 16, '#4a7ac8', '#7ea4e0', 0.1);
      eng(62, 70, 17, 9, '#ED721B', '#f6a462', 0.3);
      // o motor e o eixo
      R(g, 20, 92, 30, 20, '#4b5563'); R(g, 20, 92, 30, 3, '#6b7280'); R(g, 50, 99, 12, 4, '#9ca3af'); R(g, 26, 100, 6, 2, '#f2c14e');
      R(g, 0, 112, AW, 13, '#94a3b8'); R(g, 0, 112, AW, 2, '#cbd5e1');
      // setas de giro
      const S = '#044C34';
      for (let a = -2.4; a < -0.9; a += 0.08) R(g, Math.round(62 + Math.cos(a) * 27), Math.round(70 + Math.sin(a) * 27), 2, 2, S);
      R(g, 76, 47, 5, 2, S); R(g, 79, 45, 2, 6, S);
      for (let a = -0.6; a < 0.9; a += 0.05) R(g, Math.round(122 + Math.cos(a) * 47), Math.round(64 + Math.sin(a) * 47), 2, 2, S);
    },

    // Acenda a cidade: a usina, os postes com o fio e as casas acendendo de noite
    cidade(g) {
      ceu(g, '#14213d', '#2b3a67');
      for (let i = 0; i < 30; i++) R(g, (i * 53) % AW, (i * 29) % 50, 1, 1, '#e9ecef');
      disco(g, 170, 18, 7, '#f1f3f5'); disco(g, 173, 16, 6, '#22305a');
      R(g, 0, 96, AW, 29, '#243b2f'); R(g, 0, 96, AW, 2, '#2f5a3f');
      // a usina
      R(g, 8, 62, 30, 34, '#6c757d'); R(g, 8, 62, 30, 3, '#868e96'); R(g, 14, 44, 8, 18, '#868e96'); R(g, 15, 40, 6, 4, '#adb5bd');
      R(g, 14, 70, 6, 6, '#f2c14e'); R(g, 26, 70, 6, 6, '#f2c14e'); disco(g, 20, 34, 3, '#3d4a6b'); disco(g, 24, 28, 4, '#3d4a6b');
      // postes e o fio
      [48, 92, 136, 180].forEach((x) => { R(g, x, 58, 2, 38, '#8d99ae'); R(g, x - 5, 58, 12, 2, '#8d99ae'); });
      for (let x = 38; x < 182; x++) { const k = ((x - 48) % 44 + 44) % 44; R(g, x, 59 + Math.round(Math.sin((k / 44) * Math.PI) * 4), 1, 1, '#f2c14e'); }
      // as casas (umas acesas, outras não)
      [[56, 1], [76, 1], [104, 1], [124, 0], [150, 1], [170, 0]].forEach(([x, on], i) => {
        const h = 14 + (i % 2) * 6, y = 96 - h;
        R(g, x, y, 16, h, on ? '#3d5a80' : '#2b3550');
        for (let k = 0; k < 8; k++) R(g, x - 1 + k, y - k / 2 - 1, 18 - k * 2, 1, on ? '#9d4b3e' : '#5b3a3a');
        R(g, x + 3, y + 4, 4, 4, on ? '#ffd166' : '#1b2235'); R(g, x + 9, y + 4, 4, 4, on ? '#ffd166' : '#1b2235');
        if (on) { R(g, x + 2, y + 3, 6, 1, '#fff3bf'); }
      });
      disco(g, 92, 56, 2, '#fff3bf');
    },

    // Vôlei: a quadra, a rede, o professor do outro lado e a bola no alto
    volei(g) {
      ceu(g, '#8ecae6', '#e0f2fb'); nuvem(g, 30, 10, 1); nuvem(g, 150, 18, 1);
      R(g, 0, 70, AW, 55, '#d98b3a');
      for (let i = 0; i < 18; i++) R(g, (i * 41) % AW, 72 + (i * 7) % 50, 3, 1, '#c97b2e');
      R(g, 12, 80, 176, 2, '#fff'); R(g, 4, 118, 192, 2, '#fff'); R(g, 12, 80, 2, 40, '#fff'); R(g, 186, 80, 2, 40, '#fff');
      // a rede
      R(g, 98, 42, 3, 70, '#5c677d'); R(g, 60, 46, 80, 3, '#fff');
      for (let y = 49; y < 66; y += 4) R(g, 60, y, 80, 1, '#e5e7eb');
      for (let x = 60; x < 140; x += 4) R(g, x, 49, 1, 17, '#e5e7eb');
      // jogadores
      const pessoa = (x, y, cam, pele) => { R(g, x, y, 8, 8, pele); R(g, x - 1, y - 1, 10, 3, '#3a2a1a'); R(g, x - 2, y + 8, 12, 12, cam); R(g, x - 4, y + 9, 2, 8, pele); R(g, x + 10, y + 2, 2, 8, pele); R(g, x, y + 20, 3, 10, '#1f2933'); R(g, x + 5, y + 20, 3, 10, '#1f2933'); };
      pessoa(40, 78, '#ED721B', '#e0a77a');
      pessoa(150, 74, '#044C34', '#c68642');
      // a bola
      disco(g, 74, 26, 6, '#fff'); R(g, 69, 25, 11, 1, '#f2c14e'); R(g, 74, 20, 1, 12, '#2b6cb0');
      for (let i = 0; i < 4; i++) R(g, 62 - i * 5, 32 + i * 4, 2, 2, '#ffffffaa');
    },

    // Clínica veterinária: a mesa cirúrgica com o cachorro, o foco de luz e a cruz
    vet(g) {
      ceu(g, '#0b6447', '#044C34');
      disco(g, 100, 64, 52, '#0f7a55');
      R(g, 70, 6, 60, 10, '#e9ecef'); R(g, 76, 16, 48, 3, '#fffbe6'); R(g, 98, 0, 4, 6, '#adb5bd');
      for (let y = 19; y < 60; y++) { const w = 24 + (y - 19); R(g, 100 - w, y, w * 2, 1, 'rgba(255,251,230,0.08)'); }
      R(g, 46, 74, 108, 14, '#2a9d8f'); R(g, 46, 74, 108, 2, '#43c2b2'); R(g, 60, 88, 80, 8, '#8d99ae'); R(g, 94, 96, 12, 18, '#6c757d'); R(g, 80, 112, 40, 4, '#495057');
      // o cachorro deitado
      R(g, 72, 62, 46, 12, '#c8874f'); R(g, 72, 62, 46, 3, '#d89a62'); R(g, 112, 54, 16, 14, '#c8874f'); R(g, 122, 58, 10, 7, '#d89a62');
      R(g, 130, 60, 3, 3, '#3a2a1a'); R(g, 112, 50, 5, 7, '#8a5a35'); R(g, 118, 57, 2, 2, '#1f1f1f'); R(g, 64, 64, 9, 3, '#c8874f');
      R(g, 84, 63, 18, 9, '#e9f2ee'); R(g, 84, 63, 18, 2, '#ffffff');
      // a cruz e o estetoscópio
      R(g, 16, 18, 22, 22, '#fbfdfc'); R(g, 24, 21, 6, 16, '#ED721B'); R(g, 19, 26, 16, 6, '#ED721B');
      for (let a = 0; a < Math.PI; a += 0.1) R(g, Math.round(170 + Math.cos(a) * 10), Math.round(28 + Math.sin(a) * 12), 2, 2, '#adb5bd');
      disco(g, 170, 44, 4, '#adb5bd'); disco(g, 170, 44, 2, '#e9ecef');
    },
  };

  // para os jogos que já seguram o teclado antes (stopImmediatePropagation): o Enter na tela de início começa
  const temIntro = (caixa) => INTROS.has(caixa);
  function enter(caixa) { const it = INTROS.get(caixa); if (!it) return false; it.el.querySelector('[data-mgp-ir]').click(); return true; }

  DL.MgPadrao = { cabecalho, etapa, intro, fecharIntro, temIntro, enter, ARTES };
})();
