/* Venti Experience — balões de fala dos NPCs, nítidos em qualquer tela.
   Por que: os balões desenhados no canvas usavam fonte de 4 px DO MUNDO. Nos mapas pixelH (rua, faculdade)
   a tela interna é pequena e o CSS a amplia k× com pixels nítidos: a letra de 4 px era rasterizada em
   ~4 pixels de altura e depois esticada — borrada e ilegível (o 2º vendedor da rua é o caso mais visível).
   Aqui o texto é HTML por cima do canvas, em px CSS (o navegador desenha a fonte na resolução real da
   tela, com acentos), e só a posição vem do mundo (scene.worldToScreen). Os "..." de pixel art continuam
   no canvas: não são texto.

   Uso num mapa, dentro do overlay(g, sc) (o jogo abre e fecha o quadro em volta dele, game.js):
     DL.Baloes.dizer(id, sc, ator, texto, { alto: 42 })   // alto = altura da cabeça em px do mundo
     DL.Baloes.dizer(id, sc, { x, y }, texto, { prioridade: 1 }) // ou um ponto do mundo (ex.: meio de um grupo)
   Balão pedido no quadro aparece; o que não foi pedido some. Troca de mapa limpa tudo.
   Somem também com menu, filmes, troca de mapa e painel aberto (game.css). */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const cruza = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
  const GAP = 6;

  // Posições na tela (px CSS), sem DOM: testado em tests/baloes.test.cjs.
  // itens: [{ ax, ay (cabeça), fy (pés), w, h, prioridade? }]; vw, vh: viewport;
  // evitar: retângulos {l,t,r,b} que ficam livres (corpo do jogador, missão, controles, QR).
  // Tenta, nesta ordem: em cima da cabeça (subindo um pouco se encostar), embaixo dos pés, ao lado
  // (direita, esquerda). Cada tentativa é presa na tela e conferida de novo contra tudo; se nenhuma
  // couber, o balão fica oculto (os de maior prioridade e mais perto escolhem primeiro).
  // Devolve, para cada item, { left, top, tail, lado: 'cima'|'baixo'|'dir'|'esq', hidden }.
  function layout(itens, vw, vh, evitar, m) {
    m = m == null ? 8 : m;
    const out = [], postos = (evitar || []).slice();
    const ordem = itens.map((it, i) => i).sort((a, b) => (itens[b].prioridade || 0) - (itens[a].prioridade || 0) || itens[b].ay - itens[a].ay);
    const livre = (r) => r.l >= m && r.t >= m && r.r <= vw - m && r.b <= vh - m && !postos.some((p) => cruza(r, p));
    for (const i of ordem) {
      const it = itens[i], fy = it.fy != null ? it.fy : it.ay;
      // quem fala fora da tela não ganha balão preso na borda (seria um balão "de ninguém")
      if (it.ax < 0 || it.ax > vw || it.ay > vh || fy < 0) { out[i] = { hidden: true }; continue; }
      const w = Math.min(it.w, vw - 2 * m), h = it.h;
      const cx = Math.round(clamp(it.ax - w / 2, m, vw - m - w));
      const cand = [];
      // em cima: no lugar e, se encostar em algo, até ~1 balão e meio mais alto
      for (let dy = 0; dy <= h * 1.5 + GAP; dy += Math.max(4, Math.round(h / 3))) cand.push({ left: cx, top: Math.round(it.ay - GAP - h - dy), lado: 'cima' });
      cand.push({ left: cx, top: Math.round(fy + GAP), lado: 'baixo' });
      const my = Math.round(clamp((it.ay + fy) / 2 - h / 2, m, vh - m - h));
      cand.push({ left: Math.round(it.ax + 14), top: my, lado: 'dir' });
      cand.push({ left: Math.round(it.ax - 14 - w), top: my, lado: 'esq' });
      const ok = cand.find((c) => livre({ l: c.left, t: c.top, r: c.left + w, b: c.top + h }));
      if (!ok) { out[i] = { hidden: true }; continue; }
      postos.push({ l: ok.left, t: ok.top, r: ok.left + w, b: ok.top + h });
      // a ponta aponta para quem fala, mesmo com o balão empurrado para dentro da tela
      const tail = ok.lado === 'cima' || ok.lado === 'baixo' ? Math.round(clamp(it.ax - ok.left, 10, w - 10)) : Math.round(clamp((it.ay + fy) / 2 - ok.top, 8, h - 8));
      out[i] = { left: ok.left, top: ok.top, tail, lado: ok.lado, hidden: false };
    }
    return out;
  }

  // A medida do balão (largura/altura do texto) vale para um texto NUMA geometria de tela: mudou a tela
  // (resize, girar, breakpoint da fonte), mede de novo — mesmo com o texto igual.
  const precisaMedir = (b, texto, geom) => b.txt !== texto || b.geom !== geom || !b.w;

  // áreas da interface que os balões não cobrem; medidas no máximo a cada 0,5 s ou quando a tela muda
  const UI = ['#mission', '#touchControls .touch-controls__joystick', '#touchControls .touch-controls__actions', '#gameQr', '#heldHud', '#mobileClosePanel'];
  let uiCache = [], uiT = 0, uiGeom = '';
  function areasUI(geom) {
    const agora = performance.now();
    if (geom === uiGeom && agora - uiT < 500) return uiCache;
    uiGeom = geom; uiT = agora; uiCache = [];
    for (const sel of UI) {
      const e = document.querySelector(sel);
      if (!e || e.hidden) continue;
      const r = e.getBoundingClientRect();
      if (r.width && r.height && getComputedStyle(e).visibility !== 'hidden') uiCache.push({ l: r.left - 4, t: r.top - 4, r: r.right + 4, b: r.bottom + 4 });
    }
    return uiCache;
  }

  let raiz = null, quadro = null;
  const pool = new Map(); // id -> { el, txt, geom, w, h, k, usado }
  function el(id) {
    let b = pool.get(id);
    if (b) return b;
    if (!raiz || !raiz.isConnected) {
      raiz = document.createElement('div');
      raiz.className = 'npc-baloes';
      document.body.appendChild(raiz);
    }
    const e = document.createElement('div');
    e.className = 'speech-bubble npc-balao';
    e.hidden = true;
    raiz.appendChild(e);
    b = { el: e, txt: null, geom: '', w: 0, h: 0, k: '' };
    pool.set(id, b);
    return b;
  }
  const esconde = (b) => { if (!b.el.hidden) { b.el.hidden = true; b.k = ''; } };

  const Baloes = {
    layout,
    precisaMedir,
    // o jogo abre o quadro antes do overlay do mapa e fecha depois (game.js)
    inicio() { quadro = []; },
    dizer(id, sc, quem, texto, op) {
      if (!quadro || !sc || !quem || !texto) return;
      op = op || {};
      const alto = op.alto != null ? op.alto : 40, z = quem.z || 0;
      const cab = sc.worldToScreen(quem.x, quem.y, z + alto), pe = sc.worldToScreen(quem.x, quem.y, z);
      quadro.push({ id: String(id), texto: String(texto), ax: cab.x, ay: cab.y, fy: pe.y, prioridade: op.prioridade || 0 });
    },
    fim(sc, jogador) {
      const pedidos = quadro || [];
      quadro = null;
      for (const b of pool.values()) b.usado = false;
      if (!pedidos.length) { for (const b of pool.values()) esconde(b); return; }
      const vw = window.innerWidth, vh = window.innerHeight, geom = vw + 'x' + vh;
      const itens = pedidos.map((p) => {
        const b = el(p.id);
        b.usado = true;
        if (b.el.hidden) b.el.hidden = false;
        if (precisaMedir(b, p.texto, geom)) {
          if (b.txt !== p.texto) b.el.textContent = p.texto;
          b.txt = p.texto; b.geom = geom; b.w = b.el.offsetWidth; b.h = b.el.offsetHeight; // (0 se o CSS esconde: mede de novo depois)
          b.k = '';
        }
        return { ax: p.ax, ay: p.ay, fy: p.fy, w: b.w, h: b.h, prioridade: p.prioridade, b };
      });
      // o corpo do jogador e a interface ficam livres
      const evitar = areasUI(geom).slice();
      // (o quadro inteiro do sprite, como o drawActor desenha: FW×FH com âncora AX, AY; z = sentado/elevado)
      if (sc && jogador && !jogador.hidden) {
        const C = DL.CHAR || { FW: 22, FH: 31, AX: 11, AY: 29 }, f = sc.S / (sc.dpr || 1);
        const pe = sc.worldToScreen(jogador.x, jogador.y, jogador.z || 0);
        evitar.push({ l: pe.x - C.AX * f, r: pe.x + (C.FW - C.AX) * f, t: pe.y - C.AY * f, b: pe.y + (C.FH - C.AY) * f });
      }
      const pos = layout(itens, vw, vh, evitar);
      itens.forEach((it, i) => {
        const p = pos[i];
        if (p.hidden || !it.w) { esconde(it.b); return; }
        const k = p.left + ',' + p.top + ',' + p.tail + ',' + p.lado;
        if (k === it.b.k) return; // só mexe no estilo quando muda
        it.b.k = k;
        const e = it.b.el;
        e.style.transform = 'translate3d(' + p.left + 'px,' + p.top + 'px,0)';
        e.style.setProperty('--tail', p.tail + 'px');
        e.dataset.lado = p.lado;
      });
      for (const b of pool.values()) if (!b.usado) esconde(b);
    },
    // troca de mapa: nenhum balão do mapa anterior fica na tela
    limpar() {
      quadro = null;
      for (const b of pool.values()) b.el.remove();
      pool.clear();
      uiT = 0;
    },
  };
  DL.Baloes = Baloes;
})();
