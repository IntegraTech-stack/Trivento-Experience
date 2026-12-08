/* Venti Experience — o PAINEL DE DESTINOS do aeroporto (abre no check-in e nos totens).

   Uma tela de mapa-múndi de jogo, toda em pixel art: o mapa do Brasil (aeroporto-mapa.js) com o aeroporto
   de origem, uma rota para CADA faculdade da lista de unidades e um aviãozinho voando em cada rota. Só as
   unidades liberadas (DL.Progresso) que têm "voo" na lista acendem; as outras ficam apagadas, com cadeado e
   EM BREVE. Para liberar outra no futuro, basta dar a ela um voo na lista e liberá-la: o painel se monta
   sozinho.

   Tudo é desenhado num canvas de 480 × 270 pixels de arte, em três camadas:
     o MUNDO (mapa, rotas, aviões, cidades, nuvens) — passa por uma câmera, que aproxima;
     a INTERFACE (moldura, letreiro, ficha, assentos, cartão de embarque, botões) — fica parada;
     a SAÍDA — as duas ampliadas em escala inteira de pixels da tela, sem suavização.
   No celular em pé a tela gira e fica deitada (o mapa inteiro aparece); tocar no mapa aproxima.

   O caminho: escolher a faculdade → ficha do voo (zoom até o Pará) → assento no mapa da cabine →
   "Comprar passagem" (o avião decola em destaque) → confete e o cartão de embarque impresso linha a linha
   → a rota fica verde. Mouse, toque e teclado (setas, Enter, Esc).

     DL.Passagens.abre({ unidades, liberadas, hora, voo, passageiro, jaComprou, assento, aoComprar(d), aoFechar() })
     DL.Passagens.aberto() / fecha() / tecla(ev)
*/
(function () {
  'use strict';
  const DL = window.DL;
  const W = 480, H = 270;
  const M = () => DL.MapaBrasil;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const calmo = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const somLigado = () => { try { return localStorage.getItem('venti-som') !== '0'; } catch (e) { return true; } };
  const ROSA = '#fe0178', ROSA_ESC = '#a8004f', ROSA_CLARO = '#ff7ab8', OURO = '#ffd27a', OURO_ESC = '#c48f2c', VERDE = '#38f08a', TINTA = '#03040c';

  /* ------------------------------------------------------------------ */
  /* Sons curtos (Web Audio), mudos se o som do jogo estiver desligado   */
  /* ------------------------------------------------------------------ */
  let actx = null;
  function audio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { actx = actx || new AC(); } catch (e) { return null; }
    if (actx.state === 'suspended') actx.resume().catch(() => {});
    return actx;
  }
  function tom(f, d, dur, tipo, vol, f2) {
    const a = actx, t0 = a.currentTime + 0.01 + d, o = a.createOscillator(), g = a.createGain();
    o.type = tipo || 'square'; o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol || 0.03, t0 + 0.005); g.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
    o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function chiado(dur, vol) {
    const a = actx, n = Math.floor(a.sampleRate * dur), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = a.createBufferSource(), g = a.createGain();
    s.buffer = b; g.gain.value = vol; s.connect(g); g.connect(a.destination); s.start();
  }
  let ultFlap = 0;
  function som(tipo) {
    if (!somLigado() || !audio()) return;
    try {
      switch (tipo) {
        case 'estatica': chiado(0.32, 0.05); break;
        case 'liga': tom(110, 0, 0.22, 'triangle', 0.05, 440); break;
        case 'move': tom(880, 0, 0.03, 'square', 0.022); break;
        case 'flap': { const t = performance.now(); if (t - ultFlap > 35) { ultFlap = t; tom(1900 + Math.random() * 600, 0, 0.012, 'square', 0.01); } break; }
        case 'quica': tom(320, 0, 0.06, 'square', 0.025, 520); break;
        case 'ok': tom(660, 0, 0.06); tom(990, 0.07, 0.08); break;
        case 'nao': tom(220, 0, 0.09, 'triangle', 0.05); tom(160, 0.1, 0.14, 'triangle', 0.05); break;
        case 'zoom': tom(300, 0, 0.16, 'triangle', 0.03, 620); break;
        case 'decola': chiado(1.0, 0.025); tom(160, 0, 1.1, 'sawtooth', 0.014, 700); break;
        case 'confete': [784, 988, 1175, 1568].forEach((f, i) => tom(f, i * 0.06, 0.1, 'square', 0.022)); break;
        case 'imprime': tom(1150 + Math.random() * 200, 0, 0.014, 'square', 0.016); break;
        case 'pronto': tom(784, 0, 0.1); tom(1047, 0.12, 0.18); break;
        case 'desliga': tom(700, 0, 0.28, 'triangle', 0.04, 50); break;
      }
    } catch (e) { /* sem som */ }
  }

  /* ------------------------------------------------------------------ */
  /* Desenho em pixels                                                   */
  /* ------------------------------------------------------------------ */
  const F = () => M().fonte;
  function R(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); }
  function txt(g, s, x, y, cor, tam) { return F().texto(g, s, Math.round(x), Math.round(y), cor, tam); }
  function txtC(g, s, x, y, cor, borda, tam) { F().textoC(g, s, Math.round(x), Math.round(y), cor, borda, tam); }
  const larg = (s, tam) => F().largura(s, tam);
  // uma caixa de painel: contorno escuro, borda colorida, fundo e a luz de 1 px em cima
  function caixa(g, x, y, w, h, borda, fundo, luz) {
    R(g, x - 1, y - 1, w + 2, h + 2, TINTA); R(g, x, y, w, h, borda); R(g, x + 1, y + 1, w - 2, h - 2, fundo);
    if (luz) R(g, x + 1, y + 1, w - 2, 1, luz);
  }
  // escurece com pontilhado (xadrez), sem degradê
  let XADREZ = null, XADREZ_LEVE = null;
  function pontilha(g, x, y, w, h, leve) {
    if (!XADREZ) { const c = DL.mk(2, 2), cg = c.getContext('2d'); cg.fillStyle = TINTA; cg.fillRect(0, 0, 1, 1); cg.fillRect(1, 1, 1, 1); XADREZ = g.createPattern(c, 'repeat'); const c2 = DL.mk(2, 2); c2.getContext('2d').fillStyle = TINTA; c2.getContext('2d').fillRect(0, 0, 1, 1); XADREZ_LEVE = g.createPattern(c2, 'repeat'); }
    g.fillStyle = leve ? XADREZ_LEVE : XADREZ; g.fillRect(x, y, w, h);
  }
  // botões: guardados a cada quadro para o clique/toque
  let BOTOES = [];
  function botao(g, b) {
    const m = P.mouse && P.mouse.ui, sobre = !!m && !P.toque && m[0] >= b.x && m[0] < b.x + b.w && m[1] >= b.y && m[1] < b.y + b.h;
    const rosa = b.tipo !== 'cinza', aperta = sobre && P.apertado;
    const face = rosa ? (sobre ? '#d0006a' : ROSA_ESC) : (sobre ? '#323a5c' : '#232a46');
    caixa(g, b.x, b.y, b.w, b.h, rosa ? ROSA : '#4b5580', face, rosa ? '#ff3a98' : '#3d4670');
    R(g, b.x + 1, b.y + b.h - 2, b.w - 2, 1, rosa ? '#5a0028' : '#141a30');
    if (b.foco) { const c = Math.floor(P.t * 3) % 2 ? OURO : '#ffffff'; R(g, b.x - 2, b.y - 2, b.w + 4, 1, c); R(g, b.x - 2, b.y + b.h + 1, b.w + 4, 1, c); R(g, b.x - 2, b.y - 2, 1, b.h + 4, c); R(g, b.x + b.w + 1, b.y - 2, 1, b.h + 4, c); }
    const tam = b.h >= 18 ? 1 : 0, tw = larg(b.txt, tam), th = tam ? 7 : 5;
    txt(g, b.txt, b.x + ((b.w - tw) >> 1), b.y + ((b.h - th) >> 1) + (aperta ? 1 : 0), rosa ? '#ffffff' : '#c4cade', tam);
    BOTOES.push(b);
  }

  /* ------------------------------------------------------------------ */
  /* O aviãozinho visto de cima (16 direções, com luzes piscando)        */
  /* ------------------------------------------------------------------ */
  const AVIAO = ['.....p.....', '....wcw....', '....www....', '...wwwww...', '.wwwwwwwww.', 'rwwwwpwwwwg', '....www....', '....www....', '....www....', '..wwwpwww..', '.....w.....'];
  const PALETA = {
    livre: { w: '#f4f1ff', p: ROSA, c: '#5aa0e8', r: '#ff3050', g: '#40ff90', o: TINTA },
    apagado: { w: '#9aa3c8', p: '#5a6488', c: '#3a4470', r: '#7a5060', g: '#4a7a60', o: '#0a0e20' },
    verde: { w: '#f4f1ff', p: '#1f9e5a', c: '#5aa0e8', r: '#ff3050', g: '#40ff90', o: TINTA },
  };
  const GIROS = {};
  function aviaoSpr(pal, dir, luz) {
    const chave = pal + dir + (luz ? 1 : 0);
    if (GIROS[chave]) return GIROS[chave];
    const S = 15, c0 = 7, a = (dir / 16) * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a), cv = DL.mk(S, S), g = cv.getContext('2d'), cor = PALETA[pal];
    const mask = [];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = x - c0, dy = y - c0, sx = Math.round(dx * cs + dy * sn + 5), sy = Math.round(-dx * sn + dy * cs + 5);
      mask.push(sx >= 0 && sy >= 0 && sx < 11 && sy < 11 ? AVIAO[sy][sx] : '.');
    }
    // o contorno de 1 px (para ler em cima do mapa)
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      if (mask[y * S + x] !== '.') continue;
      const viz = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([ox, oy]) => { const nx = x + ox, ny = y + oy; return nx >= 0 && ny >= 0 && nx < S && ny < S && mask[ny * S + nx] !== '.'; });
      if (viz) R(g, x, y, 1, 1, cor.o);
    }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const ch = mask[y * S + x];
      if (ch === '.') continue;
      R(g, x, y, 1, 1, ch === 'r' ? (luz ? cor.r : cor.w) : ch === 'g' ? (luz ? cor.g : cor.w) : cor[ch]);
    }
    return (GIROS[chave] = cv);
  }
  const SOMBRA_AV = {};
  function sombraSpr(dir) {
    if (SOMBRA_AV[dir]) return SOMBRA_AV[dir];
    const c = DL.mk(15, 15), g = c.getContext('2d');
    g.drawImage(aviaoSpr('livre', dir, 0), 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = 'rgba(2,6,20,0.38)'; g.fillRect(0, 0, 15, 15);
    return (SOMBRA_AV[dir] = c);
  }
  const direcao = (dx, dy) => ((Math.round((Math.atan2(dx, -dy) / (Math.PI * 2)) * 16) % 16) + 16) % 16;

  /* ------------------------------------------------------------------ */
  /* Nuvens, ruído de TV, código de barras                               */
  /* ------------------------------------------------------------------ */
  function nuvemSpr(w, h, semente) {
    const c = DL.mk(w, h), g = c.getContext('2d'), bolas = [];
    for (let i = 0; i < 5; i++) { const t = i / 4; bolas.push([w * (0.15 + t * 0.7), h * (0.62 - Math.sin(t * Math.PI) * 0.22), h * (0.32 + Math.sin(t * Math.PI) * 0.18 + ((semente * (i + 3)) % 5) * 0.02)]); }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let d = 9;
      for (const [bx, by, br] of bolas) d = Math.min(d, Math.hypot(x + 0.5 - bx, (y + 0.5 - by) * 1.15) / br);
      if (d > 1 || y > h - 2) continue;
      R(g, x, y, 1, 1, y > h * 0.72 ? '#b4bcd6' : y > h * 0.55 ? '#dde2f0' : '#ffffff');
    }
    const s = DL.mk(w, h), sg = s.getContext('2d');
    sg.drawImage(c, 0, 0); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = 'rgba(2,8,24,0.3)'; sg.fillRect(0, 0, w, h);
    c.sombra = s;
    return c;
  }
  const RUIDOS = [];
  function ruidoTV(i) {
    if (!RUIDOS.length) for (let k = 0; k < 3; k++) {
      const c = DL.mk(W, H), g = c.getContext('2d'), d = g.createImageData(W, H), p = new Uint32Array(d.data.buffer);
      for (let j = 0; j < p.length; j++) { const v = Math.random(), l = v < 0.45 ? 16 : v < 0.75 ? 60 : v < 0.92 ? 120 : 210; p[j] = ((255 << 24) | (Math.min(255, l + 12) << 16) | (l << 8) | l) >>> 0; }
      g.putImageData(d, 0, 0); RUIDOS.push(c);
    }
    return RUIDOS[i % 3];
  }
  function barras(g, x, y, w, h, texto) {
    let hh = 2166136261; for (const ch of texto) { hh ^= ch.charCodeAt(0); hh = Math.imul(hh, 16777619) >>> 0; }
    R(g, x, y, 1, h, '#14161c'); R(g, x + 2, y, 1, h, '#14161c');
    let xx = x + 5;
    while (xx < x + w - 5) { hh = Math.imul(hh ^ (hh >>> 13), 1274126177) >>> 0; const b = 1 + (hh & 1), s = 1 + ((hh >> 5) & 1); R(g, xx, y, b, h, '#14161c'); xx += b + s; }
    R(g, x + w - 3, y, 1, h, '#14161c'); R(g, x + w - 1, y, 1, h, '#14161c');
  }

  /* ------------------------------------------------------------------ */
  /* O estado do painel                                                  */
  /* ------------------------------------------------------------------ */
  const P = {
    el: null, cv: null, out: null, mundo: null, ui: null, sr: null, aberto: false, o: null, raf: 0, ult: 0,
    k: 1, giro: false, estado: 'mapa', t: 0, tEstado: 0, cid: [], rotas: [], avioes: [], hover: -1, foco: 0, teclado: false,
    cam: { z: 1, cx: W / 2, cy: H / 2, zt: 1, cxt: W / 2, cyt: H / 2, manual: false }, treme: [], part: [], confete: [],
    mouse: null, apertado: false, ponteiros: new Map(), pinca: null, arrasto: null,
    assento: null, cur: { f: 11, c: 0 }, comprado: false, dados: null, aviso: '', tAviso: 0, destaque: null, cartao: null, desl: null, snap: null,
    letreiro: null, toque: false,
  };

  /* as cidades, as rotas e os aviões (refeitos a cada abertura: a lista pode ter mudado) */
  function prepara() {
    const lib = P.o.liberadas ? P.o.liberadas() : ['canaa'];
    const lista = (P.o.unidades || []).map((u) => Object.assign({}, u, { livre: !!u.voo && lib.includes(u.id) }));
    P.cid = M().layout(lista);
    P.ordem = P.cid.map((c, i) => i).sort((a, b) => P.cid[a].placa.y - P.cid[b].placa.y);
    const [ax, ay] = M().projeta(M().AEROPORTO.lon, M().AEROPORTO.lat).map(Math.round);
    P.aero = [ax, ay];
    // as rotas: curvas que saem do aeroporto, cada uma com a barriga para um lado (separadas)
    const porAng = P.cid.map((c, i) => ({ i, a: Math.atan2(c.y - ay, c.x - ax) })).sort((p, q) => p.a - q.a);
    P.rotas = [];
    porAng.forEach((p, k) => {
      const c = P.cid[p.i], x0 = ax + 2, y0 = ay - 6, x1 = c.x, y1 = c.y, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
      const lado = k % 2 ? 1 : -1, bar = L * (0.14 + 0.04 * (k >> 1)) * lado;
      const qx = (x0 + x1) / 2 - (dy / L) * bar, qy = (y0 + y1) / 2 + (dx / L) * bar;
      const pts = [];
      let ult = null;
      const n = Math.ceil(L * 2.4);
      for (let j = 0; j <= n; j++) {
        const t = j / n, v = 1 - t, x = Math.round(v * v * x0 + 2 * v * t * qx + t * t * x1), y = Math.round(v * v * y0 + 2 * v * t * qy + t * t * y1);
        if (ult && ult[0] === x && ult[1] === y) continue;
        pts.push((ult = [x, y]));
      }
      P.rotas[p.i] = { pts, livre: c.u.livre };
    });
    P.avioes = P.cid.map((c, i) => ({ fase: 'espera', tf: 1.9 + P.ordem.indexOf(i) * 1.15, s: 0, rastro: [] }));
    P.treme = P.cid.map(() => 0);
    P.cid.forEach((c) => { c.quicou = false; });
    // os rios (para o brilho que corre), as ondas, as nuvens, os barcos e os blocos da abertura
    if (!P.rios) {
      const t = M().terra(), out = [];
      for (const r of M().RIOS) {
        const px = [];
        for (let s = 0; s + 1 < r.p.length; s++) {
          const [x0, y0] = M().projeta(r.p[s][0], r.p[s][1]), [x1, y1] = M().projeta(r.p[s + 1][0], r.p[s + 1][1]);
          M().linha(x0, y0, x1, y1, (x, y) => { if (t[y * W + x] === M().BR) px.push([x, y]); });
        }
        if (px.length > 8) out.push({ px, grosso: r.l === 2 });
      }
      P.rios = out;
      const ondas = [];
      for (let k = 0; k < 600 && ondas.length < 46; k++) {
        const x = 8 + Math.floor(Math.random() * (W - 20)), y = M().OY + 4 + Math.floor(Math.random() * (H - M().OY - 18));
        let ok = !(x > 316);
        for (let j = -2; j <= 4 && ok; j++) for (let l = -2; l <= 2; l++) if (t[(y + l) * W + x + j] !== M().MAR) { ok = false; break; }
        if (ok) ondas.push({ x, y, f: Math.random() * 3 });
      }
      P.ondas = ondas;
      P.nuvens = [[nuvemSpr(34, 13, 1), 30, 70, 4.2], [nuvemSpr(24, 10, 2), 160, 200, 3.1], [nuvemSpr(42, 15, 3), 300, 236, 5.0], [nuvemSpr(28, 11, 4), 410, 40, 3.6]].map(([spr, x, y, v]) => ({ spr, x, y, v }));
      P.barcos = [{ a: [252, 226], b: [300, 222], T: 26, f: 0 }, { a: [300, 60], b: [312, 112], T: 34, f: 0.4 }, { a: [12, 126], b: [34, 132], T: 22, f: 0.7 }, { a: [200, 252], b: [236, 254], T: 30, f: 0.2 }];
      const bl = [];
      for (let by = 0; by < Math.ceil(H / 16); by++) for (let bx = 0; bx < Math.ceil(W / 16); bx++) bl.push({ x: bx * 16, y: by * 16, d: Math.hypot(bx * 16 + 8 - ax, by * 16 + 8 - ay) + Math.random() * 60 });
      bl.sort((a, b) => a.d - b.d).forEach((b, i, arr) => { b.r = i / arr.length; });
      P.blocos = bl;
    }
  }

  /* ------------------------------------------------------------------ */
  /* O letreiro de plaquinhas que viram                                  */
  /* ------------------------------------------------------------------ */
  const FLAP = ' ABCDEFGHIJKLMNOPQRSTUVWXYZÃÁÇÊÉÍÓÚ0123456789:-!·';
  const N_LETREIRO = 19;
  function letreiro(s, imediato) {
    s = s.toUpperCase().slice(0, N_LETREIRO);
    const pad = N_LETREIRO - s.length, alvo = ' '.repeat(pad >> 1) + s + ' '.repeat(pad - (pad >> 1));
    if (!P.letreiro) P.letreiro = [...alvo].map(() => ({ cur: 0, tgt: 0, w: 0, acc: 0 }));
    [...alvo].forEach((ch, i) => {
      const c = P.letreiro[i], k = Math.max(0, FLAP.indexOf(ch));
      if (imediato) { c.cur = c.tgt = k; return; }
      if (k !== c.tgt) { c.tgt = k; c.w = 0.15 + i * 0.025; c.acc = 0; }
    });
  }
  function atualizaLetreiro(dt) {
    for (const c of P.letreiro) {
      if (c.cur === c.tgt) continue;
      if (c.w > 0) { c.w -= dt; continue; }
      c.acc += dt;
      while (c.acc > 0.016 && c.cur !== c.tgt) { c.acc -= 0.016; c.cur = (c.cur + 1) % FLAP.length; som('flap'); }
    }
  }
  function desenhaLetreiro(g) {
    const x0 = Math.round((W - (N_LETREIRO * 8 + 2)) / 2);
    P.letreiro.forEach((c, i) => {
      const x = x0 + i * 8, y = 5, ch = FLAP[c.cur], vira = c.cur !== c.tgt && c.w <= 0;
      R(g, x, y, 7, 13, '#141a2e'); R(g, x, y, 7, 1, '#232c4a'); R(g, x, y + 6, 7, 1, '#05070f');
      if (ch !== ' ') txt(g, ch, x + 1, y + 3, vira ? '#fff0c0' : OURO, 1);
      if (vira) R(g, x, y + 1, 7, 5, 'rgba(255,255,255,0.16)');
    });
  }

  /* ------------------------------------------------------------------ */
  /* Abrir, trocar de passo, fechar                                      */
  /* ------------------------------------------------------------------ */
  function monta() {
    if (P.el) return;
    const el = document.createElement('div');
    el.id = 'tkPanel';
    el.className = 'panel tk3';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Painel de destinos da Trivento Educação');
    el.innerHTML = '<canvas class="tk3__tela" tabindex="0" aria-label="Mapa do Brasil com as faculdades da Trivento Educação"></canvas>' +
      '<p class="tk3__sr" aria-live="polite"></p><button class="tk3__sr" type="button" data-a="fechar">Fechar o painel</button>';
    document.body.appendChild(el);
    P.el = el; P.cv = el.querySelector('canvas'); P.out = P.cv.getContext('2d'); P.sr = el.querySelector('p.tk3__sr');
    P.mundo = DL.mk(W, H); P.ui = DL.mk(W, H);
    P.mundo.getContext('2d').imageSmoothingEnabled = false; P.ui.getContext('2d').imageSmoothingEnabled = false;
    el.querySelector('button[data-a="fechar"]').addEventListener('click', () => fecha());
    const cv = P.cv;
    cv.addEventListener('pointerdown', apertaPonteiro);
    cv.addEventListener('pointermove', movePonteiro);
    cv.addEventListener('pointerup', soltaPonteiro);
    cv.addEventListener('pointercancel', (ev) => { P.ponteiros.delete(ev.pointerId); P.pinca = null; P.arrasto = null; P.apertado = false; });
    cv.addEventListener('pointerleave', () => { if (!P.toque) { P.mouse = null; P.hover = -1; } });
    cv.addEventListener('contextmenu', (ev) => ev.preventDefault());
    cv.addEventListener('wheel', (ev) => {
      if (P.estado !== 'mapa') return;
      ev.preventDefault();
      const [ux, uy] = ponto(ev), [wx, wy] = paraMundo(ux, uy), z = clamp(P.cam.zt * (ev.deltaY < 0 ? 1.25 : 0.8), 1, 3);
      zoomEm(z, wx, wy, ux, uy);
    }, { passive: false });
    const redimensiona = () => { if (P.aberto) dimensiona(); };
    window.addEventListener('resize', redimensiona);
    window.addEventListener('orientationchange', () => setTimeout(redimensiona, 120));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', redimensiona);
  }
  function dimensiona() {
    // área útil: visualViewport (barras do navegador mobile) menos o padding do painel (= safe-area/notch, ver aeroporto.css)
    const vv = window.visualViewport, dpr = window.devicePixelRatio || 1;
    const cs = getComputedStyle(P.el), px = (v) => parseFloat(v) || 0;
    const vw = (vv ? vv.width : window.innerWidth) - px(cs.paddingLeft) - px(cs.paddingRight);
    const vh = (vv ? vv.height : window.innerHeight) - px(cs.paddingTop) - px(cs.paddingBottom);
    P.giro = vh > vw * 1.15 && vw < 760;              // celular em pé: a tela gira e fica deitada
    const toque = window.matchMedia && window.matchMedia('(pointer: coarse), (any-pointer: coarse)').matches;
    const margem = vw < 760 || vh < 520 ? 0 : 24;
    const aw = Math.max(1, (P.giro ? vh : vw) - margem), ah = Math.max(1, (P.giro ? vw : vh) - margem);
    P.k = Math.max(1, Math.floor(Math.min((aw * dpr) / W, (ah * dpr) / H)));
    P.cv.width = W * P.k; P.cv.height = H * P.k;
    // no celular a tela ocupa toda a área útil (escala fracionária, ainda pixelada) para os botões ficarem grandes ao toque;
    // no computador mantém a escala inteira de pixels
    const esc = toque ? Math.min(aw / W, ah / H) : (W * P.k) / dpr / W;
    P.cv.style.width = Math.floor(W * esc) + 'px'; P.cv.style.height = Math.floor(H * esc) + 'px';
    P.cv.classList.toggle('is-giro', P.giro);
    P.out.imageSmoothingEnabled = false;
  }
  function abre(o) {
    monta();
    P.o = o || {};
    M().mapa(); // pinta o mapa (uma vez só; depois fica guardado)
    prepara();
    P.aberto = true; P.comprado = !!P.o.jaComprou; P.desl = null; P.destaque = null; P.confete = []; P.part = [];
    P.hover = -1; P.teclado = false; P.aviso = ''; P.cam = { z: 1, cx: W / 2, cy: H / 2, zt: 1, cxt: W / 2, cyt: H / 2, manual: false };
    P.foco = Math.max(0, P.ordem.findIndex((i) => P.cid[i].u.livre));
    P.t = calmo() ? 4 : 0;
    P.letreiro = null; letreiro('', true);
    if (P.comprado) {
      P.dados = P.dados || { nome: P.o.passageiro ? P.o.passageiro() : 'Passageiro(a)', assento: P.o.assento || '12A' };
      vai('cartao'); P.cartao.linhas = CARTAO.h;
    } else vai('mapa');
    P.el.classList.add('is-open');
    dimensiona();
    if (!calmo()) som('estatica');
    setTimeout(() => P.aberto && som('liga'), 260);
    cancelAnimationFrame(P.raf);
    P.ult = performance.now();
    P.raf = requestAnimationFrame(quadro);
    setTimeout(() => { if (P.aberto) P.cv.focus({ preventScroll: true }); }, 30);
  }
  function fecha() {
    if (!P.aberto || P.desl) return;
    if (calmo()) return fim();
    P.snap = DL.mk(P.cv.width, P.cv.height); P.snap.getContext('2d').drawImage(P.cv, 0, 0);
    P.desl = { t: 0 };
    som('desliga');
  }
  function fim() {
    P.aberto = false; P.desl = null;
    cancelAnimationFrame(P.raf);
    P.el.classList.remove('is-open');
    if (P.o && P.o.aoFechar) P.o.aoFechar(P.comprado);
  }
  const TITULO = { mapa: 'ESCOLHA SEU DESTINO', ficha: 'DETALHES DO VOO', assento: 'ESCOLHA O ASSENTO', processa: 'EMITINDO PASSAGEM', cartao: 'BOA VIAGEM!' };
  function vai(estado) {
    P.estado = estado; P.tEstado = 0;
    letreiro(TITULO[estado] || '');
    const c = livreCid();
    if (estado === 'mapa') { mira(1, W / 2, H / 2); P.cam.manual = false; }
    if (estado === 'ficha' && c) {
      // a cidade e o aeroporto de origem (com a plaquinha, à esquerda dele) juntos na tela; o painel da ficha
      // cobre ~1/3 da direita, por isso o centro vai um pouco para a direita
      const [ax, ay] = P.aero, x0 = Math.min(c.x - 14, ax - 112), x1 = Math.max(c.x + 14, ax + 18);
      const y0 = Math.min(c.y - 24, ay - 22), y1 = Math.max(c.y + 6, ay + 14);
      const z = clamp(Math.min(2, H / (y1 - y0 + 24), (W * 0.62) / (x1 - x0 + 16)), 1, 2);
      mira(z, (x0 + x1) / 2 + W * 0.19 / z, (y0 + y1) / 2);
    }
    if (estado === 'assento' && c) mira(2, c.x + 20, c.y + 4);
    if (estado === 'processa') mira(1, W / 2, H / 2);
    if (estado === 'cartao') { mira(1, W / 2, H / 2); P.cartao = { cv: pintaCartao(), linhas: 0, t: 0 }; }
    fala();
  }
  function mira(z, cx, cy) { P.cam.zt = z; P.cam.cxt = cx; P.cam.cyt = cy; }
  const livreCid = () => P.cid.find((c) => c.u.livre);
  // o que a tela diz para o leitor de tela
  function fala() {
    const c = livreCid(), u = c && c.u, v = u && u.voo;
    const t = {
      mapa: 'Escolha seu destino. ' + P.cid.map((x) => x.u.cidade + (x.u.livre ? ': voo ' + x.u.voo.numero + ' liberado' : ': em breve')).join('. ') + '.',
      ficha: u ? u.nome + ', ' + u.cidade + '. Voo ' + v.numero + ', portão ' + v.portao + ', partida ' + v.partida + '. Enter escolhe o assento.' : '',
      assento: 'Escolha seu assento com as setas. Assento ' + nomeAssento(P.assento) + '. Enter compra a passagem.',
      processa: 'Emitindo a passagem.',
      cartao: 'Passagem comprada! Cartão de embarque: voo ' + (v ? v.numero : '') + ', portão ' + (v ? v.portao : '') + ', assento ' + ((P.dados && P.dados.assento) || '') + '. Enter vai para o embarque.',
    }[P.estado];
    if (P.sr && t) P.sr.textContent = t;
  }
  function avisa(s) { P.aviso = s; P.tAviso = 3; if (P.sr) P.sr.textContent = s; }

  /* ------------------------------------------------------------------ */
  /* Os assentos                                                         */
  /* ------------------------------------------------------------------ */
  const FILEIRAS = 22, LETRAS = ['A', 'B', 'C', 'D', 'E', 'F'];
  const ocupado = (f, c) => { const h = Math.abs(Math.sin((f + 1) * 12.9898 + c * 78.233) * 43758.5453) % 1; return h < 0.46 && !(f === 11 && c === 0); };
  const nomeAssento = (s) => (s ? s.f + 1 + LETRAS[s.c] : '--');
  const tipoAssento = (s) => (!s ? '' : s.c === 0 || s.c === 5 ? 'janela' : s.c === 2 || s.c === 3 ? 'corredor' : 'meio');
  const CAB = { cel: 7, x0: 16, y0: 5, k: 2, x: 40, y: 58 };
  const yC = (c) => CAB.y0 + c * CAB.cel + (c >= 3 ? 5 : 0), xF = (f) => CAB.x0 + f * CAB.cel + (f >= 11 ? 4 : 0);
  const CW = xF(FILEIRAS - 1) + CAB.cel + 26, CH = yC(5) + CAB.cel + 5;
  function assentoEm(ux, uy) {
    const x = (ux - CAB.x) / CAB.k, y = (uy - CAB.y) / CAB.k;
    for (let f = 0; f < FILEIRAS; f++) for (let c = 0; c < 6; c++) { const sx = xF(f), sy = yC(c); if (x >= sx - 0.5 && x < sx + 6.5 && y >= sy - 0.5 && y < sy + 6.5) return { f, c }; }
    return null;
  }
  let CABINE = null;
  function pintaCabine() {
    if (!CABINE) CABINE = DL.mk(CW, CH);
    const g = CABINE.getContext('2d');
    g.clearRect(0, 0, CW, CH);
    R(g, 4, 1, CW - 18, CH - 2, '#1a2246'); R(g, 4, 1, CW - 18, 1, '#2d3970'); R(g, 4, CH - 2, CW - 18, 1, '#2d3970');
    for (let i = 0; i < 12; i++) { const w = Math.round(Math.sqrt(1 - Math.pow(i / 12, 2)) * (CH / 2 - 1)); R(g, CW - 14 + i, CH / 2 - w, 1, 2 * w, '#1a2246'); R(g, CW - 14 + i, CH / 2 - w, 1, 1, '#2d3970'); R(g, CW - 14 + i, CH / 2 + w - 1, 1, 1, '#2d3970'); }
    R(g, CW - 10, CH / 2 - 3, 4, 6, '#3a4770'); R(g, 2, CH / 2 - 1, 3, 2, '#2d3970');
    R(g, CAB.x0 - 3, yC(3) - 4, xF(FILEIRAS - 1) + 9 - CAB.x0, 3, '#232d58');
    for (const yy of [0, CH - 2]) R(g, xF(11) - 3, yy, 3, 2, '#7ee0a1');
    for (let f = 0; f < FILEIRAS; f++) { R(g, xF(f) + 2, 2, 2, 1, '#6b7da3'); R(g, xF(f) + 2, CH - 3, 2, 1, '#6b7da3'); }
    for (let f = 0; f < FILEIRAS; f++) for (let c = 0; c < 6; c++) {
      const x = xF(f), y = yC(c), oc = ocupado(f, c), seu = P.assento && P.assento.f === f && P.assento.c === c, cur = P.cur.f === f && P.cur.c === c;
      R(g, x, y, 6, 6, seu ? ROSA : oc ? '#3b4468' : '#aab4d6'); R(g, x, y + 5, 6, 1, seu ? '#b3004f' : oc ? '#2a3152' : '#7d88b0'); R(g, x, y, 1, 6, seu ? '#b3004f' : oc ? '#2a3152' : '#7d88b0');
      if (oc) R(g, x + 2, y + 2, 2, 2, '#c98e66');
      if (cur) { R(g, x - 1, y - 1, 8, 1, '#ffffff'); R(g, x - 1, y + 6, 8, 1, '#ffffff'); R(g, x - 1, y - 1, 1, 8, '#ffffff'); R(g, x + 6, y - 1, 1, 8, '#ffffff'); }
    }
    return CABINE;
  }
  function moveAssento(df, dc) {
    let f = P.cur.f, c = P.cur.c;
    for (let n = 0; n < 40; n++) {
      f = clamp(f + df, 0, FILEIRAS - 1); c = clamp(c + dc, 0, 5);
      if (!ocupado(f, c)) break;
      if ((df && (f === 0 || f === FILEIRAS - 1)) || (dc && (c === 0 || c === 5))) break;
    }
    P.cur = { f, c };
    if (!ocupado(f, c)) P.assento = { f, c };
    som('move'); fala();
  }

  /* ------------------------------------------------------------------ */
  /* O cartão de embarque (pintado uma vez; a impressora revela)         */
  /* ------------------------------------------------------------------ */
  const CARTAO = { x: 98, y: 44, w: 284, h: 150 };
  function pintaCartao() {
    const u = livreCid() ? livreCid().u : P.cid[0].u, v = u.voo || {}, d = P.dados || {};
    const c = DL.mk(CARTAO.w, CARTAO.h), g = c.getContext('2d'), w = CARTAO.w, h = CARTAO.h;
    R(g, 0, 0, w, h, '#f7f4ee');
    for (let x = 0; x < w; x += 4) R(g, x, h - 1, 2, 1, '#d8d0c2');
    R(g, 0, 0, w, 20, ROSA); R(g, 0, 20, w, 1, ROSA_ESC);
    if (DL.logoTrivento) DL.logoTrivento(g, 11, 10, 6, '#ffffff');
    txt(g, 'TRIVENTO EDUCAÇÃO', 22, 7, '#ffffff', 1);
    const ct = 'CARTÃO DE EMBARQUE'; txt(g, ct, w - 8 - larg(ct, 0), 9, '#ffe0ee', 0);
    const campo = (rot, val, x, y, cor, tam) => { txt(g, rot, x, y, '#7d8590', 0); txt(g, val, x, y + 8, cor || '#1b2230', tam == null ? 1 : tam); };
    let nome = String(d.nome || 'Passageiro(a)');
    while (larg(nome, 1) > 196 && nome.length > 4) nome = nome.slice(0, -1);
    campo('PASSAGEIRO(A)', nome, 10, 28);
    campo('DE · MG', 'Confins/BH', 10, 54); campo('PARA · ' + (u.uf || ''), u.cidade, 82, 54, null, larg(u.cidade, 1) > 124 ? 0 : 1);
    campo('VOO', v.numero || '', 10, 80); campo('PORTÃO', v.portao || '', 82, 80); campo('ASSENTO', d.assento || '', 140, 80, '#d4005f');
    campo('EMBARQUE', v.embarque || v.partida || '', 10, 106); campo('PARTIDA', v.partida || '', 82, 106);
    campo('DESTINO', (u.nome || '').toUpperCase(), 10, 128, '#1f6b3f', 0);
    // o canhoto
    for (let y = 22; y < h - 2; y += 4) R(g, 212, y, 1, 2, '#c9c2b6');
    txt(g, (v.numero || '') + ' · ' + (d.assento || ''), 220, 30, '#1b2230', 0);
    const cod = ((v.numero || '') + (d.assento || '') + u.id).replace(/\s/g, '').toUpperCase();
    barras(g, 220, 42, 56, 40, cod);
    txt(g, cod.slice(0, 13), 220, 88, '#7d8590', 0);
    g.drawImage(M().escudoSD(), 238, 104);
    return c;
  }

  /* ------------------------------------------------------------------ */
  /* Ações                                                               */
  /* ------------------------------------------------------------------ */
  function compra() {
    const c = livreCid(); if (!c) return;
    const u = c.u;
    P.dados = { unidade: u.id, voo: u.voo.numero, portao: u.voo.portao, assento: nomeAssento(P.assento), tipo: tipoAssento(P.assento), nome: P.o.passageiro ? P.o.passageiro() : 'Passageiro(a)' };
    P.comprado = true;
    if (P.o.aoComprar) P.o.aoComprar(P.dados);
    P.destaque = { t: 0 };
    som('decola');
    vai('processa');
  }
  function escolhe(i) {
    const c = P.cid[i]; if (!c) return;
    if (c.u.livre) { som('zoom'); vai('ficha'); return; }
    // trancada: o cadeado treme, solta faíscas, aviso EM BREVE e o som de negado
    P.treme[i] = 0.5;
    for (let k = 0; k < 14; k++) P.part.push({ tipo: 'faisca', x: c.placa.x + 17, y: c.placa.y + 15, vx: (Math.random() - 0.5) * 70, vy: -Math.random() * 60 - 10, t: 0, vida: 0.5 + Math.random() * 0.3 });
    for (let k = 0; k < 8; k++) P.part.push({ tipo: 'faisca', x: c.mini.x + M().MINI_W - 4, y: c.mini.y + 14, vx: (Math.random() - 0.5) * 50, vy: -Math.random() * 50 - 10, t: 0, vida: 0.4 + Math.random() * 0.3 });
    som('nao');
    avisa(c.u.cidade.toUpperCase() + ': EM BREVE! ESSA UNIDADE CHEGA NAS PRÓXIMAS VERSÕES.');
  }
  function segue() {
    if (P.estado === 'mapa') { const i = P.hover >= 0 ? P.hover : P.ordem[P.foco]; return escolhe(i); }
    if (P.estado === 'ficha') { som('ok'); if (!P.assento) P.assento = { f: P.cur.f, c: P.cur.c }; return vai('assento'); }
    if (P.estado === 'assento') { if (!P.assento) { som('nao'); return avisa('ESCOLHA UM ASSENTO LIVRE NO MAPA.'); } return compra(); }
    if (P.estado === 'cartao') return fecha();
  }
  function volta() {
    if (P.estado === 'ficha') { som('zoom'); return vai('mapa'); }
    if (P.estado === 'assento') return vai('ficha');
    if (P.estado === 'mapa') { if (P.cam.zt > 1.05) { mira(1, W / 2, H / 2); P.cam.manual = false; return; } return fecha(); }
    if (P.estado === 'cartao') return fecha();
  }

  /* ------------------------------------------------------------------ */
  /* Ponteiro: mouse e toque (com pinça para aproximar)                  */
  /* ------------------------------------------------------------------ */
  function ponto(ev) {
    const r = P.cv.getBoundingClientRect();
    if (P.giro) return [((ev.clientY - r.top) / r.height) * W, ((r.right - ev.clientX) / r.width) * H];
    return [((ev.clientX - r.left) / r.width) * W, ((ev.clientY - r.top) / r.height) * H];
  }
  const paraMundo = (ux, uy) => [(ux - W / 2) / P.cam.z + P.cam.cx, (uy - H / 2) / P.cam.z + P.cam.cy];
  function zoomEm(z, wx, wy, ux, uy) {
    // aproxima mantendo o ponto do mundo debaixo do dedo/mouse
    P.cam.zt = z; P.cam.cxt = wx - (ux - W / 2) / z; P.cam.cyt = wy - (uy - H / 2) / z; P.cam.manual = z > 1.05;
  }
  function cidadeEm(wx, wy) {
    for (let i = 0; i < P.cid.length; i++) {
      const c = P.cid[i], m = c.mini, p = c.placa;
      if ((wx >= m.x - 2 && wx < m.x + m.w + 2 && wy >= m.y - 4 && wy < c.y + 4) || (wx >= p.x && wx < p.x + p.w && wy >= p.y && wy < p.y + p.h)) return i;
    }
    return -1;
  }
  function apertaPonteiro(ev) {
    P.toque = ev.pointerType !== 'mouse';
    try { P.cv.setPointerCapture(ev.pointerId); } catch (e) { /* ok */ }
    const u = ponto(ev);
    P.ponteiros.set(ev.pointerId, u);
    P.mouse = { ui: u };
    P.apertado = true;
    if (P.ponteiros.size === 2 && P.estado === 'mapa') {
      const [a, b] = [...P.ponteiros.values()];
      P.pinca = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: P.cam.zt, m: paraMundo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) };
      P.arrasto = null;
    } else P.arrasto = { u0: u, cx: P.cam.cxt, cy: P.cam.cyt, mexeu: false };
    if (P.t < 1.7) P.t = 1.7; // um clique na abertura adianta
  }
  function movePonteiro(ev) {
    const u = ponto(ev);
    P.mouse = { ui: u };
    if (ev.pointerType === 'mouse') P.toque = false;
    if (P.ponteiros.has(ev.pointerId)) P.ponteiros.set(ev.pointerId, u);
    if (P.pinca && P.ponteiros.size === 2) {
      const [a, b] = [...P.ponteiros.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      zoomEm(clamp(P.pinca.z * (d / Math.max(10, P.pinca.d)), 1, 3), P.pinca.m[0], P.pinca.m[1], mx, my);
      return;
    }
    if (P.arrasto && P.apertado) {
      const dx = u[0] - P.arrasto.u0[0], dy = u[1] - P.arrasto.u0[1];
      if (Math.hypot(dx, dy) > 5) P.arrasto.mexeu = true;
      if (P.arrasto.mexeu && P.estado === 'mapa' && P.cam.zt > 1.05) { P.cam.cxt = P.arrasto.cx - dx / P.cam.zt; P.cam.cyt = P.arrasto.cy - dy / P.cam.zt; }
    }
    if (P.estado === 'mapa' && !P.toque) {
      const [wx, wy] = paraMundo(u[0], u[1]), i = cidadeEm(wx, wy);
      if (i !== P.hover && i >= 0) som('move');
      P.hover = i;
      if (i >= 0) P.teclado = false;
    }
  }
  function soltaPonteiro(ev) {
    const u = ponto(ev), arr = P.arrasto, eraPinca = !!P.pinca;
    P.ponteiros.delete(ev.pointerId);
    if (P.ponteiros.size < 2) P.pinca = null;
    P.apertado = false;
    P.arrasto = null;
    if (eraPinca || (arr && arr.mexeu)) return;
    clique(u[0], u[1]);
  }
  function clique(ux, uy) {
    if (P.desl) return;
    const f = P.toque ? 4 : 0; // no toque o botão aceita um dedo um pouco fora da borda
    for (const b of BOTOES) if (ux >= b.x - f && ux < b.x + b.w + f && uy >= b.y - f && uy < b.y + b.h + f) { b.acao(); return; }
    if (P.estado === 'assento') {
      const s = assentoEm(ux, uy);
      if (!s) return;
      if (ocupado(s.f, s.c)) { som('nao'); avisa('ESSE ASSENTO JÁ ESTÁ OCUPADO. ESCOLHA UM CLARO.'); return; }
      P.cur = s; P.assento = { f: s.f, c: s.c }; som('move'); fala();
      return;
    }
    if (P.estado !== 'mapa') return;
    const [wx, wy] = paraMundo(ux, uy), i = cidadeEm(wx, wy);
    if (i >= 0) { P.hover = i; escolhe(i); return; }
    // tocar no mapa (fora das cidades) aproxima e afasta
    if (P.toque) { if (P.cam.zt > 1.3) { mira(1, W / 2, H / 2); P.cam.manual = false; } else zoomEm(2.2, wx, wy, W / 2, H / 2); som('zoom'); }
    P.hover = -1;
  }

  /* ------------------------------------------------------------------ */
  /* Teclado                                                             */
  /* ------------------------------------------------------------------ */
  function tecla(ev) {
    if (!P.aberto) return false;
    if (ev.type !== 'keydown') { ev.preventDefault(); return true; }
    const c = ev.code;
    if (c === 'Tab') return true;
    ev.preventDefault();
    if (P.desl) return true;
    if (P.t < 1.7) P.t = 1.7;
    if (ev.repeat && (c === 'Enter' || c === 'NumpadEnter' || c === 'Escape' || c === 'Space')) return true;
    if (c === 'Escape') { volta(); return true; }
    if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space') { segue(); return true; }
    const d = { ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], KeyA: [-1, 0], KeyW: [0, -1], KeyD: [1, 0], KeyS: [0, 1] }[c];
    if (!d) return true;
    if (P.estado === 'mapa') {
      const n = P.ordem.length, k = d[0] || d[1];
      if (P.teclado) P.foco = (P.foco + k + n) % n;
      P.teclado = true; P.hover = -1; som('move');
      const cc = P.cid[P.ordem[P.foco]];
      if (P.sr) P.sr.textContent = cc.u.cidade + (cc.u.livre ? ': voo ' + cc.u.voo.numero + '. Enter para ver o voo.' : ': em breve.');
    } else if (P.estado === 'assento') moveAssento(d[0], d[1]);
    return true;
  }

  /* ------------------------------------------------------------------ */
  /* O quadro: atualiza e desenha                                        */
  /* ------------------------------------------------------------------ */
  function quadro(agora) {
    if (!P.aberto) return;
    const dt = Math.min(0.05, Math.max(0, (agora - P.ult) / 1000));
    P.ult = agora;
    try { atualiza(dt); if (P.aberto) desenha(); } catch (e) { console.error('[Passagens]', e); }
    if (P.aberto) P.raf = requestAnimationFrame(quadro);
  }
  const sel = () => (P.estado !== 'mapa' ? -1 : P.hover >= 0 ? P.hover : P.teclado ? P.ordem[P.foco] : -1);
  function atualiza(dt) {
    P.t += dt; P.tEstado += dt;
    if (P.tAviso > 0) { P.tAviso -= dt; if (P.tAviso <= 0) P.aviso = ''; }
    atualizaLetreiro(dt);
    // a câmera: uma molinha até o alvo; o mouse em cima de uma cidade dá um leve zoom na direção dela
    const s = sel(), cam = P.cam;
    let zt = cam.zt, cxt = cam.cxt, cyt = cam.cyt;
    if (P.estado === 'mapa' && !cam.manual && s >= 0) { zt = 1.04; cxt = W / 2 + (P.cid[s].x - W / 2) * 0.06; cyt = H / 2 + (P.cid[s].y - H / 2) * 0.06; }
    const a = Math.min(1, dt * 6);
    cam.z += (zt - cam.z) * a; cam.cx += (cxt - cam.cx) * a; cam.cy += (cyt - cam.cy) * a;
    const hw = W / (2 * cam.z), hh = H / (2 * cam.z);
    cam.cx = clamp(cam.cx, hw, W - hw); cam.cy = clamp(cam.cy, hh, H - hh);
    if (!P.apertado) { cam.cxt = clamp(cam.cxt, W / (2 * cam.zt), W - W / (2 * cam.zt)); cam.cyt = clamp(cam.cyt, H / (2 * cam.zt), H - H / (2 * cam.zt)); }
    for (let i = 0; i < P.treme.length; i++) if (P.treme[i] > 0) P.treme[i] -= dt;
    if (P.t > 1.8) P.avioes.forEach((av, i) => voa(av, i, dt));
    for (const p of P.part) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.tipo === 'faisca') p.vy += 160 * dt; }
    P.part = P.part.filter((p) => p.t < p.vida);
    for (const p of P.confete) { p.t += dt; p.x += (p.vx + Math.sin(p.t * 6 + p.f) * 12) * dt; p.y += p.vy * dt; p.vy = Math.min(70, p.vy + 60 * dt); }
    P.confete = P.confete.filter((p) => p.y < H + 4 && p.t < 6);
    for (const n of P.nuvens) { n.x += n.v * dt; if (n.x > W + 10) n.x = -n.spr.width - 30; }
    if (P.estado === 'processa') {
      if (P.destaque) P.destaque.t += dt;
      if (P.tEstado > 2.6) {
        vai('cartao');
        som('confete');
        for (let k = 0; k < 110; k++) P.confete.push({ x: Math.random() * W, y: -Math.random() * 80, vx: (Math.random() - 0.5) * 30, vy: 20 + Math.random() * 40, f: Math.random() * 6, t: 0, cor: [ROSA, OURO, VERDE, '#ffffff', '#5aa0e8', ROSA_CLARO][k % 6], w: k % 3 ? 2 : 1, h: k % 2 ? 2 : 1 });
      }
    }
    if (P.estado === 'cartao' && P.cartao && P.cartao.linhas < CARTAO.h) {
      P.cartao.t += dt;
      const antes = P.cartao.linhas;
      P.cartao.linhas = Math.min(CARTAO.h, Math.floor(P.cartao.t * 72 / 3) * 3); // linha a linha (de 3 em 3 pixels)
      if (Math.floor(antes / 9) !== Math.floor(P.cartao.linhas / 9)) som('imprime');
      if (P.cartao.linhas >= CARTAO.h && antes < CARTAO.h) som('pronto');
    }
    if (P.desl) { P.desl.t += dt; if (P.desl.t > 0.42) fim(); }
  }
  // um avião numa rota
  function voa(av, i, dt) {
    const r = P.rotas[i], livre = r.livre, n = r.pts.length, rapido = sel() === i ? 2.4 : 1;
    if (av.fase === 'espera') { av.tf -= dt; if (av.tf <= 0) { av.fase = 'voa'; av.s = 0; av.rastro = []; } return; }
    if (av.fase === 'voa') {
      const v = (livre ? 24 : 17) * rapido;
      const fr = livre ? clamp(Math.min(av.s / 0.1, (1 - av.s) / 0.12), 0.35, 1) : clamp(av.s / 0.1, 0.35, 1); // decola devagar, pousa freando
      av.s += (v * fr * dt) / n;
      const p = r.pts[Math.min(n - 1, Math.floor(av.s * (n - 1)))], ul = av.rastro[av.rastro.length - 1];
      if (!ul || Math.abs(ul[0] - p[0]) + Math.abs(ul[1] - p[1]) >= 2) { av.rastro.push([p[0], p[1]]); if (av.rastro.length > 9) av.rastro.shift(); }
      if (livre && av.s >= 1) { av.s = 1; av.fase = 'pousado'; av.tf = 1.3; }
      if (!livre && av.s >= 0.8) { av.fase = 'placa'; av.tf = 1.0; }
      return;
    }
    if (av.fase === 'pousado') { av.tf -= dt; if (av.tf <= 0) { av.fase = 'espera'; av.tf = 0.8; } return; }
    if (av.fase === 'placa') {
      av.tf -= dt;
      if (av.tf <= 0) {
        const p = r.pts[Math.floor(av.s * (n - 1))];
        P.part.push({ tipo: 'nuvem', x: p[0], y: p[1] - 2, vx: 0, vy: 0, t: 0, vida: 0.6 });
        av.fase = 'espera'; av.tf = 2.2;
      }
    }
  }

  function desenha() {
    BOTOES = [];
    desenhaMundo();
    desenhaUI();
    // a saída: o mundo pela câmera e a interface por cima, em escala inteira
    const g = P.out, k = P.k, cam = P.cam, sw = W / cam.z, sh = H / cam.z;
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#000'; g.fillRect(0, 0, W * k, H * k);
    if (P.desl) {
      // desligar: a imagem achata numa linha e vira um ponto (TV antiga)
      const p = P.desl.t / 0.42, cx = (W * k) / 2, cy = (H * k) / 2;
      if (p < 0.55) { const hh = Math.max(k, H * k * (1 - p / 0.55)); g.drawImage(P.snap, 0, cy - hh / 2, W * k, hh); g.fillStyle = 'rgba(255,255,255,' + ((p / 0.55) * 0.6).toFixed(2) + ')'; g.fillRect(0, cy - hh / 2, W * k, hh); }
      else { const ww = Math.max(k * 2, W * k * (1 - (p - 0.55) / 0.45)); g.fillStyle = '#ffffff'; g.fillRect(cx - ww / 2, cy - k, ww, 2 * k); }
      return;
    }
    g.drawImage(P.mundo, cam.cx - sw / 2, cam.cy - sh / 2, sw, sh, 0, 0, W * k, H * k);
    g.drawImage(P.ui, 0, 0, W * k, H * k);
  }

  /* o mundo: mapa, rios, ondas, barcos, rotas, cidades, aviões, nuvens, plaquinhas */
  function desenhaMundo() {
    const g = P.mundo.getContext('2d'), t = P.t, tm = M();
    g.drawImage(tm.mapa(), 0, 0);
    for (const n of P.nuvens) g.drawImage(n.spr.sombra, Math.round(n.x + 9), Math.round(n.y + 13)); // a sombra das nuvens no mapa
    // os rios correndo: brilhos que descem o rio
    for (const r of P.rios) {
      const L = r.px.length, nb = Math.max(1, Math.floor(L / (r.grosso ? 18 : 30)));
      for (let j = 0; j < nb; j++) {
        const p = Math.floor((t * 9 + (j * L) / nb) % L), a = r.px[p], b = r.px[(p + L - 1) % L];
        R(g, a[0], a[1], 1, 1, '#e8f8ff'); R(g, b[0], b[1], 1, 1, '#a8e0ff');
      }
    }
    // as ondas
    for (const o of P.ondas) {
      const f = (t / 3 + o.f) % 1;
      if (f < 0.2) R(g, o.x + 1, o.y, 1, 1, '#2c4a96');
      else if (f < 0.55) { R(g, o.x, o.y, 1, 1, '#2c4a96'); R(g, o.x + 1, o.y - 1, 2, 1, '#6a90d8'); R(g, o.x + 3, o.y, 1, 1, '#2c4a96'); }
      else if (f < 0.7) { R(g, o.x, o.y, 1, 1, '#2c4a96'); R(g, o.x + 3, o.y, 1, 1, '#2c4a96'); }
    }
    // os barquinhos (vão e voltam, com a esteira)
    for (const b of P.barcos) {
      const f = (t / b.T + b.f) % 1, ida = f < 0.5, q = ida ? f * 2 : 2 - f * 2, x = Math.round(lerp(b.a[0], b.b[0], q)), y = Math.round(lerp(b.a[1], b.b[1], q)), dir = (b.b[0] - b.a[0]) * (ida ? 1 : -1) >= 0 ? 1 : -1;
      R(g, x - 3 * dir, y + 1, 1, 1, '#a8d8ff'); R(g, x - 5 * dir, y + 1, 1, 1, '#4b72c0'); R(g, x - 4 * dir, y, 1, 1, '#6a90d8');
      R(g, x - 2, y, 5, 1, '#8a5a30'); R(g, x - 1, y + 1, 3, 1, '#5a3a20'); R(g, x, y - 3, 1, 3, '#e8e4dc'); R(g, x + dir, y - 2, 1, 2, '#ffffff');
    }
    // o radar da torre do aeroporto girando e a luz vermelha piscando
    const [ax, ay] = P.aero;
    R(g, ax + 7 + (Math.floor(t * 8) % 4), ay - 19, 1, 1, '#ffffff');
    if (Math.floor(t * 2) % 2) R(g, ax + 9, ay - 20, 1, 1, '#ff2040');
    // a abertura: as rotas se desenham
    const fRota = clamp((t - 1.0) / 0.6, 0, 1), s = sel();
    P.rotas.forEach((r, i) => desenhaRota(g, r, i, fRota, s));
    // as cidades (sem as plaquinhas), de cima para baixo; na abertura caem quicando
    const ordemY = P.cid.map((c, i) => i).sort((a, b) => P.cid[a].y - P.cid[b].y);
    for (const i of ordemY) {
      const c = P.cid[i], ini = 1.15 + P.ordem.indexOf(i) * 0.16, p = (t - ini) / 0.55;
      if (p < 0) continue;
      if (p < 1 && !c.quicou && p > 0.36) { c.quicou = true; som('quica'); }
      const cai = p < 1 ? Math.round((1 - quique(p)) * 70) : 0, hov = s === i;
      const tr = P.treme[i] > 0 ? Math.round(Math.sin(P.treme[i] * 70) * 2) : 0;
      g.save(); g.translate(tr, 0);
      tm.desenhaCidade(g, c, { semPlaca: true, semLinha: true, sobe: cai + (hov ? 2 : 0), fase: Math.floor(t * 6) % 4, luzes: hov || (P.estado !== 'mapa' && c.u.livre), contorno: hov ? (Math.floor(t * 5) % 2 ? '#ffffff' : OURO) : null, rotaViva: hov });
      g.restore();
    }
    // os aviões (sombra, rastro e luzes)
    if (!(P.estado === 'processa' && P.destaque)) P.avioes.forEach((av, i) => desenhaAviao(g, av, i));
    desenhaDestaque(g);
    // as partículas (faíscas e nuvenzinhas)
    for (const p of P.part) {
      if (p.tipo === 'faisca') R(g, p.x, p.y, 1, 1, p.t < p.vida * 0.4 ? '#ffffff' : p.t < p.vida * 0.7 ? OURO : OURO_ESC);
      else { const r = 2 + p.t * 14, n = 14; for (let q = 0; q < n; q++) { const an = (q / n) * Math.PI * 2; R(g, p.x + Math.cos(an) * r, p.y + Math.sin(an) * r * 0.6, 2, 2, p.t < 0.3 ? '#ffffff' : '#b4bcd6'); } }
    }
    // as nuvens (por cima das cidades e dos aviões)
    for (const n of P.nuvens) g.drawImage(n.spr, Math.round(n.x), Math.round(n.y));
    // as outras cidades escurecem um pouco quando uma está em foco
    if (s >= 0) for (const i of ordemY) if (i !== s) R(g, P.cid[i].mini.x, P.cid[i].mini.y, P.cid[i].mini.w, P.cid[i].mini.h, 'rgba(3,4,12,0.45)');
  }
  // do mundo (com a câmera) para a tela
  const paraTela = (wx, wy) => [(wx - P.cam.cx) * P.cam.z + W / 2, (wy - P.cam.cy) * P.cam.z + H / 2];
  // as plaquinhas, as linhas-guia e o balão ficam na interface (não sofrem o zoom do mapa: sempre legíveis)
  function desenhaPlacas(g) {
    const t = P.t, s = sel(), tm = M();
    for (const i of P.ordem) {
      const c = P.cid[i], ini = 1.15 + P.ordem.indexOf(i) * 0.16;
      if (t < ini + 0.55) continue;
      const livre = c.u.livre, viva = s === i, [ax, ay] = paraTela(c.mini.x + c.mini.w + 1, c.y - 7), bx = c.placa.x - 2, by = c.placa.y + (c.placa.h >> 1);
      tm.linha(ax, ay, bx, by, (x, y, k) => { const q = k % 4; if (q < 2) R(g, x, y, 1, 1, livre ? (q ? OURO_ESC : OURO) : viva ? (q ? '#c4cade' : '#ffffff') : (q ? '#5a6488' : '#a4acc2')); else if (q === 2) R(g, x, y + 1, 1, 1, '#05070f'); });
      R(g, bx - 1, by - 1, 3, 3, livre ? OURO : '#4a5690');
      const tr = P.treme[i] > 0 ? Math.round(Math.sin(P.treme[i] * 70) * 2) : 0;
      g.save(); g.translate(tr, 0); tm.placa(g, c, {}); g.restore();
      if (s >= 0 && s !== i) R(g, c.placa.x - 1, c.placa.y - 1, c.placa.w + 2, c.placa.h + 2, 'rgba(3,4,12,0.5)');
      if (s === i) { const cor = Math.floor(t * 5) % 2 ? '#ffffff' : OURO, p = c.placa; R(g, p.x - 3, p.y - 3, p.w + 6, 1, cor); R(g, p.x - 3, p.y + p.h + 2, p.w + 6, 1, cor); R(g, p.x - 3, p.y - 3, 1, p.h + 6, cor); R(g, p.x + p.w + 2, p.y - 3, 1, p.h + 6, cor); }
    }
    if (s >= 0 && P.t > 1.9) balao(g, P.cid[s]);
  }

  const quique = (p) => { // easeOutBounce
    const n = 7.5625, d = 2.75;
    if (p < 1 / d) return n * p * p;
    if (p < 2 / d) return n * (p -= 1.5 / d) * p + 0.75;
    if (p < 2.5 / d) return n * (p -= 2.25 / d) * p + 0.9375;
    return n * (p -= 2.625 / d) * p + 0.984375;
  };
  function desenhaRota(g, r, i, frac, s) {
    const pts = r.pts, n = Math.floor(pts.length * frac), verde = r.livre && P.comprado, viva = s === i;
    for (let j = 0; j < n; j++) {
      const [x, y] = pts[j];
      if (r.livre) {
        if (j % 3 === 2) continue;
        R(g, x, y + 1, 1, 1, '#05070f');
        R(g, x, y, 1, 1, verde ? (j % 6 < 3 ? VERDE : '#1f9e5a') : (j % 6 < 3 ? ROSA : OURO));
      } else {
        const q = j % 6;
        if (q > 2) continue;
        R(g, x, y + 1, 1, 1, '#05070f');
        R(g, x, y, 1, 1, viva ? (q === 1 ? '#ffffff' : '#c4cade') : (q === 1 ? '#8a93b8' : '#5a6488'));
      }
    }
    // a luz que corre pela rota liberada (e pela que está em foco)
    if ((r.livre || viva) && frac >= 1) {
      const L = pts.length, vel = r.livre ? 46 : 30;
      for (let k = 0; k < (r.livre ? 3 : 1); k++) {
        const p0 = Math.floor((P.t * vel + (k * L) / 3) % L);
        for (let j = 0; j < 6; j++) { const q = pts[(p0 - j + L) % L]; R(g, q[0], q[1], 1, 1, j < 2 ? '#ffffff' : verde ? '#c8ffe0' : r.livre ? '#fff0c0' : '#dde2f0'); }
      }
    }
  }
  function posRota(r, s) {
    const n = r.pts.length, i = clamp(Math.floor(s * (n - 1)), 0, n - 1), a = r.pts[Math.max(0, i - 3)], b = r.pts[Math.min(n - 1, i + 3)];
    return { p: r.pts[i], dir: direcao(b[0] - a[0], b[1] - a[1]) };
  }
  function desenhaAviao(g, av, i) {
    if (av.fase === 'espera') return;
    const r = P.rotas[i], livre = r.livre, { p, dir } = posRota(r, av.s);
    const alt = livre ? clamp(Math.min(av.s / 0.12, (1 - av.s) / 0.12), 0, 1) : clamp(av.s / 0.12, 0, 1);
    const pal = livre ? (P.comprado ? 'verde' : 'livre') : 'apagado', luz = Math.floor(P.t * 3 + i) % 2;
    // o rastro: pontinhos que somem
    if (av.fase === 'voa') av.rastro.forEach((q, j) => {
      const k = av.rastro.length - j;
      if (!livre && k > 4) return;
      R(g, q[0], q[1] - Math.round(alt * 2), 1, 1, livre ? (k < 3 ? '#ffffff' : k < 6 ? '#ffd0e5' : ROSA_CLARO) : (k < 3 ? '#a4acc2' : '#5a6488'));
    });
    const sx = Math.round(alt * 4), sy = Math.round(alt * 5);
    if (alt > 0.05) g.drawImage(sombraSpr(dir), p[0] - 7 + sx, p[1] - 7 + sy);
    g.drawImage(aviaoSpr(pal, dir, luz), p[0] - 7, p[1] - 7 - Math.round(alt * 2));
    if (av.fase === 'placa') { // a plaquinha EM BREVE perto da cidade, antes de sumir numa nuvem
      const sTxt = 'EM BREVE', w = larg(sTxt, 0) + 6, x = p[0] - (w >> 1), y = p[1] - 22;
      if (av.tf < 0.9) { caixa(g, x, y, w, 9, ROSA, '#4a0a2a'); txt(g, sTxt, x + 3, y + 2, ROSA_CLARO, 0); R(g, p[0], y + 10, 1, 3, ROSA); }
    }
  }
  // na compra: o avião de Canaã decola em destaque, maior, com rastro brilhante
  function desenhaDestaque(g) {
    if (!P.destaque || P.estado !== 'processa') return;
    const c = livreCid(); if (!c) return;
    const r = P.rotas[P.cid.indexOf(c)], u = clamp(P.destaque.t / 2.4, 0, 1), s = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    const { p, dir } = posRota(r, s), alt = clamp(Math.min(s / 0.1, (1 - s) / 0.1), 0, 1);
    for (let j = 0; j < 40; j++) { const q = r.pts[clamp(Math.floor(s * (r.pts.length - 1)) - j * 2, 0, r.pts.length - 1)]; R(g, q[0], q[1] - 1, j < 8 ? 2 : 1, j < 8 ? 2 : 1, j < 6 ? '#ffffff' : j < 16 ? OURO : ROSA); }
    for (let q = 0; q < 20; q++) { const an = (q / 20) * Math.PI * 2 + P.t * 3, rr = 11 + Math.sin(P.t * 10) * 1.5; R(g, p[0] + Math.cos(an) * rr, p[1] - 4 + Math.sin(an) * rr * 0.7, 1, 1, q % 2 ? OURO : '#ffffff'); }
    g.drawImage(sombraSpr(dir), p[0] - 15 + Math.round(alt * 8), p[1] - 15 + Math.round(alt * 10), 30, 30);
    g.drawImage(aviaoSpr('livre', dir, Math.floor(P.t * 6) % 2), p[0] - 15, p[1] - 15 - Math.round(alt * 4), 30, 30);
  }
  // o balão com a ficha da cidade em foco
  function balao(g, c) {
    const u = c.u, v = u.voo, p = c.placa, w = 156, h = 44, x = p.x - w - 10;
    let y = clamp(p.y + (p.h >> 1) - (h >> 1), 26, H - 12 - h);
    const [m0x, m0y] = paraTela(c.mini.x - 3, c.mini.y - 6), [m1x, m1y] = paraTela(c.mini.x + c.mini.w + 3, c.y + 4);
    if (m1x > x && m0x < x + w && m1y > y && m0y < y + h) y = m1y + 4 + h <= H - 12 ? Math.round(m1y + 4) : Math.round(m0y - 4 - h);
    const seta = y + (h >> 1) - 4 >= p.y - 2 && y + (h >> 1) + 4 <= p.y + p.h + 2;
    caixa(g, x, y, w, h, u.livre ? OURO : '#5a6488', u.livre ? '#140a2c' : '#0c1028', u.livre ? '#2a1446' : '#161c3c');
    if (seta) for (let j = 0; j < 5; j++) R(g, x + w + j, y + (h >> 1) - 4 + j, 1, 9 - 2 * j, u.livre ? OURO : '#5a6488');
    if (u.livre) {
      txtC(g, u.nome, x + 6, y + 6, '#ffffff', TINTA, 1);
      txt(g, 'VOO ' + v.numero + ' · PORTÃO ' + v.portao, x + 6, y + 18, OURO, 0);
      txt(g, 'PARTIDA ' + v.partida + ' · EMBARQUE ' + (v.embarque || v.partida), x + 6, y + 26, OURO, 0);
      txt(g, (P.toque ? 'TOQUE' : 'CLIQUE') + ' PARA VER O VOO', x + 6, y + 35, Math.floor(P.t * 3) % 2 ? ROSA_CLARO : '#ffffff', 0);
    } else {
      txt(g, u.cidade + (u.uf && u.uf !== '--' ? ' · ' + u.uf : ''), x + 6, y + 6, '#c4cade', 1);
      txt(g, 'EM BREVE', x + 6, y + 18, ROSA_CLARO, 0);
      txt(g, 'ESSA UNIDADE CHEGA NAS', x + 6, y + 27, '#8a93b8', 0);
      txt(g, 'PRÓXIMAS VERSÕES.', x + 6, y + 36, '#8a93b8', 0);
    }
  }

  /* a interface: moldura, letreiro, relógio, botões e os painéis de cada passo */
  function desenhaUI() {
    const g = P.ui.getContext('2d'), t = P.t, tm = M();
    g.clearRect(0, 0, W, H);
    // a abertura: chiado de TV, depois o mapa se monta em blocos a partir do aeroporto
    if (t < 1.0) {
      const nz = ruidoTV(Math.floor(t * 30));
      if (t < 0.3) g.drawImage(nz, 0, 0);
      else for (const b of P.blocos) if (b.r > (t - 0.3) / 0.7) g.drawImage(nz, b.x, b.y, 16, 16, b.x, b.y, 16, 16);
    }
    if (P.estado === 'mapa') desenhaPlacas(g);
    if (P.estado === 'ficha') painelFicha(g);
    if (P.estado === 'assento') painelAssento(g);
    if (P.estado === 'processa') painelProcessa(g);
    if (P.estado === 'cartao') painelCartao(g);
    for (const p of P.confete) R(g, p.x, p.y, p.w, p.h, p.cor);
    g.drawImage(tm.molduraCv(), 0, 0);
    // as luzes do painel piscando
    const cores = [ROSA, VERDE, OURO, ROSA, VERDE];
    for (let i = 0; i < 5; i++) { const on = Math.floor(t * 3 + i * 1.7) % 3 !== 0; R(g, 32 + i * 6, 9, 2, 2, on ? cores[i] : '#2a2f45'); if (on) R(g, 32 + i * 6, 9, 1, 1, '#ffffff'); }
    desenhaLetreiro(g);
    // o relógio (o mesmo do painel de partidas), com os dois pontos piscando
    tm.plaquinhas(g, P.o.hora ? P.o.hora() : '--:--', W - 53, 5, OURO);
    if (Math.floor(t * 2) % 2) R(g, W - 53 + 2 * 8 + 1, 7, 5, 9, '#141a2e');
    botao(g, { x: 66, y: 6, w: 58, h: 11, txt: 'FECHAR · ESC', tipo: 'cinza', acao: () => fecha() });
    // a dica (ou o aviso) na faixa de baixo
    const dica = P.aviso || {
      mapa: P.toque ? 'TOQUE NUMA CIDADE · TOQUE NO MAPA PARA APROXIMAR' : 'SETAS ESCOLHEM · ENTER CONFIRMA · ESC FECHA',
      ficha: 'ENTER ESCOLHE O ASSENTO · ESC VOLTA', assento: 'SETAS MUDAM O ASSENTO · ENTER COMPRA · ESC VOLTA',
      processa: 'EMITINDO A PASSAGEM...', cartao: 'ENTER VAI PARA O EMBARQUE',
    }[P.estado];
    R(g, 168, H - 8, W - 176, 7, '#262c48');
    txt(g, dica, W - 12 - larg(dica, 0), H - 7, P.aviso ? (Math.floor(t * 4) % 2 ? ROSA_CLARO : '#ffffff') : '#7a86b8', 0);
    if (P.giro && P.estado === 'mapa' && t > 2 && t < 7) { const s = 'DICA: VIRE O CELULAR DE LADO'; const x = (W - larg(s, 0)) >> 1; caixa(g, x - 4, H - 26, larg(s, 0) + 8, 11, OURO, '#140a2c'); txt(g, s, x, H - 23, OURO, 0); }
  }
  function painelFicha(g) {
    const c = livreCid(); if (!c) return;
    const u = c.u, v = u.voo, w = 170, h = 228, y0 = 28, ap = clamp(P.tEstado / 0.25, 0, 1), xx = Math.round(300 + (1 - ap) * 180);
    caixa(g, xx, y0, w, h, OURO, '#0f1430', null);
    R(g, xx + 1, y0 + 1, w - 2, 34, ROSA_ESC); R(g, xx + 1, y0 + 1, w - 2, 1, ROSA); R(g, xx + 1, y0 + 35, w - 2, 1, OURO_ESC);
    g.drawImage(M().escudoSD(), xx + 6, y0 + 7);
    txt(g, 'FACULDADE', xx + 30, y0 + 6, OURO, 0);
    txtC(g, u.nome.replace(/^Faculdade\s+/i, ''), xx + 30, y0 + 13, '#ffffff', TINTA, 1);
    txt(g, u.cidade.toUpperCase() + ' · ' + u.uf, xx + 30, y0 + 25, '#ffd0e5', 0);
    // o trecho, com o aviãozinho indo
    const ty = y0 + 46, dest = u.cidade.split(' ')[0].toUpperCase(), fimL = xx + w - 12 - larg(dest, 0);
    txt(g, M().AEROPORTO.sigla || 'AEROPORTO', xx + 8, ty, '#c4cade', 0); txt(g, dest, xx + w - 8 - larg(dest, 0), ty, '#ffffff', 0);
    for (let x = xx + 14 + larg(M().AEROPORTO.sigla || 'AEROPORTO', 0); x < fimL; x += 3) R(g, x, ty + 2, 2, 1, ROSA);
    const pa = xx + 50 + ((P.t * 30) % Math.max(1, fimL - xx - 58));
    g.drawImage(aviaoSpr('livre', 4, Math.floor(P.t * 3) % 2), Math.round(pa) - 7, ty - 5);
    const campo = (rot, val, x, y) => { txt(g, rot, x, y, '#7a86b8', 0); txt(g, val, x, y + 7, OURO, 1); };
    campo('VOO', v.numero, xx + 10, y0 + 62); campo('PORTÃO', v.portao, xx + 92, y0 + 62);
    campo('PARTIDA', v.partida, xx + 10, y0 + 84); campo('EMBARQUE', v.embarque || v.partida, xx + 92, y0 + 84);
    campo('DURAÇÃO', (v.duracao || '1h').toUpperCase(), xx + 10, y0 + 106); campo('CLASSE', 'ÚNICA', xx + 92, y0 + 106);
    R(g, xx + 8, y0 + 126, w - 16, 1, '#2a3258');
    txt(g, 'VOO DIRETO DA TRIVENTO EDUCAÇÃO', xx + 8, y0 + 134, '#c4cade', 0);
    txt(g, 'PARA A ' + u.nome.toUpperCase() + '.', xx + 8, y0 + 142, '#c4cade', 0);
    txt(g, 'A PASSAGEM É CORTESIA.', xx + 8, y0 + 152, VERDE, 0);
    botao(g, { x: xx + 8, y: y0 + 176, w: w - 16, h: 20, txt: 'ESCOLHER ASSENTO', foco: true, acao: () => segue() });
    botao(g, { x: xx + 8, y: y0 + 204, w: w - 16, h: 14, txt: 'VOLTAR · ESC', tipo: 'cinza', acao: () => volta() });
  }
  function painelAssento(g) {
    const c = livreCid(); if (!c) return;
    const u = c.u, v = u.voo, x0 = 22, y0 = 28, w = 436, h = 228;
    pontilha(g, 6, 23, W - 12, H - 32);
    caixa(g, x0, y0, w, h, OURO, '#0f1430', '#1a2246');
    txtC(g, 'Escolha seu lugar', x0 + 12, y0 + 10, '#ffffff', TINTA, 1);
    const d = 'VOO ' + v.numero + ' · ' + u.cidade.toUpperCase() + ' · PORTÃO ' + v.portao; txt(g, d, x0 + w - 12 - larg(d, 0), y0 + 12, OURO, 0);
    txt(g, 'CAUDA', CAB.x, CAB.y - 8, '#5a6488', 0); txt(g, 'NARIZ', CAB.x + CW * CAB.k - larg('NARIZ', 0), CAB.y - 8, '#5a6488', 0);
    g.drawImage(pintaCabine(), CAB.x, CAB.y, CW * CAB.k, CH * CAB.k);
    LETRAS.forEach((l, i) => txt(g, l, CAB.x - 8, CAB.y + yC(i) * CAB.k + 4, '#7a86b8', 0));
    const ly = CAB.y + CH * CAB.k + 10;
    const leg = (x, cor, s) => { R(g, x, ly, 6, 6, cor); txt(g, s, x + 9, ly + 1, '#c4cade', 0); };
    leg(CAB.x, '#aab4d6', 'LIVRE'); leg(CAB.x + 50, '#3b4468', 'OCUPADO'); leg(CAB.x + 112, ROSA, 'SEU ASSENTO');
    R(g, CAB.x + 192, ly - 1, 3, 8, '#7ee0a1'); txt(g, 'SAÍDA SOBRE A ASA', CAB.x + 198, ly + 1, '#c4cade', 0);
    txtC(g, 'Assento ' + nomeAssento(P.assento) + ' · ' + tipoAssento(P.assento), CAB.x, ly + 14, OURO, TINTA, 1);
    txt(g, 'A PASSAGEM É CORTESIA DA TRIVENTO.', CAB.x, ly + 28, '#7a86b8', 0);
    botao(g, { x: x0 + 12, y: y0 + h - 30, w: 70, h: 20, txt: 'VOLTAR', tipo: 'cinza', acao: () => volta() });
    botao(g, { x: x0 + w - 12 - 160, y: y0 + h - 30, w: 160, h: 20, txt: 'COMPRAR PASSAGEM', foco: true, acao: () => segue() });
  }
  function painelProcessa(g) {
    const x0 = 140, y0 = 200, w = 200, h = 48, p = clamp(P.tEstado / 2.4, 0, 1);
    caixa(g, x0, y0, w, h, OURO, '#0f1430', '#1a2246');
    const passos = ['CONFIRMANDO O ASSENTO ' + nomeAssento(P.assento) + '...', 'EMITINDO A PASSAGEM...', 'IMPRIMINDO O CARTÃO...'];
    const s = passos[Math.min(2, Math.floor(p * 3))];
    txt(g, s, x0 + ((w - larg(s, 0)) >> 1), y0 + 9, OURO, 0);
    for (let i = 0; i < 24; i++) R(g, x0 + 16 + i * 7, y0 + 22, 6, 10, i < Math.floor(p * 24) ? (i % 2 ? ROSA : ROSA_CLARO) : '#1a2246');
    const s2 = 'O AVIÃO JÁ ESTÁ DECOLANDO!';
    txt(g, s2, x0 + ((w - larg(s2, 0)) >> 1), y0 + 37, '#c4cade', 0);
  }
  function painelCartao(g) {
    const cart = P.cartao; if (!cart) return;
    pontilha(g, 6, 23, W - 12, H - 32);
    // a impressora: a fenda, a luzinha e o cartão sendo impresso linha a linha
    R(g, CARTAO.x - 12, CARTAO.y - 8, CARTAO.w + 24, 8, '#1a1e33'); R(g, CARTAO.x - 12, CARTAO.y - 8, CARTAO.w + 24, 1, '#4b5580');
    R(g, CARTAO.x - 6, CARTAO.y - 3, CARTAO.w + 12, 3, TINTA);
    R(g, CARTAO.x - 10, CARTAO.y - 6, 3, 2, cart.linhas < CARTAO.h ? (Math.floor(P.t * 8) % 2 ? VERDE : '#0d5a30') : VERDE);
    const hv = Math.min(CARTAO.h, cart.linhas);
    if (hv > 0) {
      R(g, CARTAO.x + 2, CARTAO.y + 2, CARTAO.w, hv, 'rgba(0,0,0,0.45)');
      g.drawImage(cart.cv, 0, 0, CARTAO.w, hv, CARTAO.x, CARTAO.y, CARTAO.w, hv);
      if (hv < CARTAO.h) R(g, CARTAO.x, CARTAO.y + hv - 1, CARTAO.w, 1, '#ffffff'); // a cabeça de impressão
    }
    if (cart.linhas >= CARTAO.h) {
      const s = 'Passagem comprada! Embarque no portão ' + ((livreCid() && livreCid().u.voo.portao) || '1') + '.';
      txtC(g, s, (W - larg(s, 1)) >> 1, CARTAO.y + CARTAO.h + 9, VERDE, TINTA, 1);
      botao(g, { x: (W - 180) >> 1, y: CARTAO.y + CARTAO.h + 22, w: 180, h: 20, txt: 'IR PARA O EMBARQUE', foco: true, acao: () => fecha() });
    }
  }

  // (para os testes: avança o tempo do painel à força e simula um clique em pixels de arte)
  const _teste = { P, passo: (seg, dt) => { dt = dt || 1 / 30; for (let t = 0; t < seg && P.aberto; t += dt) atualiza(dt); if (P.aberto) desenha(); }, clique, sel };
  DL.Passagens = { _teste, abre, fecha, tecla, aberto: () => P.aberto, logoSerraDourada: (cv) => { cv.getContext('2d').drawImage(M().escudoSD(), 0, 0, cv.width, cv.height); return cv; } };
})();
