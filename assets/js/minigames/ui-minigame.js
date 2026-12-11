/* Trivento Experience — o MÓDULO COMUM dos minigames (DL.MG): o mesmo visual para todos.

   Nasceu do molde da Biomedicina (biomedicina/molde.js): as peças de lá vieram para cá SEM MUDAR NADA e a
   Biomedicina continua usando os mesmos nomes (Bio.escreve, Bio.caixa, Bio.Botao... apontam para estas).

   As peças:
     cores e contas     MG.COR, MG.R, MG.clamp, MG.lerp, MG.suave, MG.saidaVolta, MG.dentro, MG.mk, MG.mapa
     a fonte            MG.escreve (5 × 7 com acentos, e o "$"), MG.larg, MG.quebra, MG.paragrafo, MG.LINHA
     moldura e botões   MG.caixa, MG.Botao, MG.disco, MG.fundoFesta, MG.icone (+ MG.registraIcones)
     figurinhas         MG.RAR (comum/rara/lendária), MG.carta (a carta que vira), MG.figurinha (o quadradinho
                        do álbum, com a silhueta "?"), MG.figuras (os desenhos), MG.Colecao (onde ficam salvas)
     o nível            MG.nivel(): Calouro › Estagiário › Residente › Mestre › Doutor(a), pela soma das
                        estrelas de todos os minigames (cada um registra a sua contagem: MG.registraEstrelas)
     o resultado salvo  MG.salvaResultado({ minigame, fase, tempo_ms, estrelas, xp }): a mesma lista de sempre
                        ('venti-minigames-resultados'), para o ranking futuro
     os sons            MG.SOM (Web Audio curto, respeita o botão de som do jogo)

   A JANELA (um minigame por vez): MG.abrir(game, tela, o) / MG.fechar() / MG.ir(tela) / MG.aberto()
     um canvas de pixel art com tamanho lógico U.W × U.H, ampliado em ESCALA INTEIRA de pixels do aparelho
     (deitado ~400 × 260; em pé 240 de largura), a barra do topo (título, placar com estrela, "Sair"), fade
     entre telas, faíscas (MG.estoura), textos que sobem (MG.flutua), a faixa (MG.banner) e o cartão (MG.cartao).
     Uma TELA é { titulo (texto, lista de opções ou função), entrar, sair, update(dt), draw(g, t), toque(tipo, x, y),
     botoes: [MG.Botao] }.
   AS TELAS PRONTAS: MG.telaResultado (o cartão com 3 critérios, medalha, nível, rodapé e "Continuar"),
     MG.telaFigurinha (a carta virando) e MG.telaAlbum (as figurinhas da coleção, por grupo). */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});
  const MG = (DL.MG = DL.MG || {});
  const Px = () => DL.Bio && DL.Bio.Px;

  /* ================================================================ paleta e utilidades (do molde da Biomedicina) */
  const COR = (MG.COR = {
    contorno: '#1b1422', tinta: '#2b2231', creme: '#f6ecd2', cremeE: '#e0cfa6', cremeC: '#fffaf0',
    verde: '#3fae5a', verdeE: '#257a3b', verdeC: '#9ee6a6', vermelho: '#d8433b', vermelhoE: '#97231e', vermelhoC: '#ff9a8a',
    amarelo: '#ffd23a', amareloE: '#c99a12', azul: '#3d7fd6', azulE: '#24508f', azulC: '#9cc6ff', roxo: '#7b4bc4', roxoC: '#c8a8f5',
    cinza: '#8a8f99', cinzaE: '#4d5160', cinzaC: '#c9ccd3', branco: '#ffffff', fundo: '#120e18', rosa: '#e86a8a', laranja: '#f0832a',
  });
  const clamp = (MG.clamp = (v, a, b) => (v < a ? a : v > b ? b : v));
  MG.lerp = (a, b, k) => a + (b - a) * k;
  MG.suave = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  MG.saidaVolta = (k) => { const c = 1.7; k = clamp(k, 0, 1) - 1; return 1 + k * k * ((c + 1) * k + c); }; // passa um pouco e volta
  const R = (MG.R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); });
  const dentro = (MG.dentro = (x, y, r) => r && x >= r[0] && y >= r[1] && x < r[0] + r[2] && y < r[1] + r[3]);
  const mk = (MG.mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; });
  // um desenho a partir de linhas de texto: cada letra é uma cor da paleta ('.' = vazio)
  MG.mapa = function (g, linhas, x, y, pal, esc) {
    const k = esc || 1;
    for (let j = 0; j < linhas.length; j++) {
      const l = linhas[j];
      for (let i = 0; i < l.length; i++) { const c = pal[l[i]]; if (c) R(g, x + i * k, y + j * k, k, k, c); }
    }
  };

  /* ================================================================ a fonte de pixels (5 × 7, com acentos) */
  // a mesma fonte do painel do aeroporto (maps/aeroporto-mapa.js, DL.MapaBrasil.fonte)
  const fonte = () => DL.MapaBrasil && DL.MapaBrasil.fonte;
  MG.LINHA = 11; // altura de uma linha de texto em esc 1 (7 + 3 do acento + 1)
  const larg = (MG.larg = (s, esc) => { const f = fonte(); return (f ? f.largura(s, 1) : String(s).length * 6 - 1) * (esc || 1); });
  // escreve com o TOPO das letras em y (os acentos sobem 3 px acima). o: { esc, alinha: 'c' | 'd', sombra, contorno }
  function escreveSem(g, s, x, y, cor, o) {
    o = o || {};
    const esc = o.esc || 1, f = fonte(), w = larg(s, esc);
    let x0 = o.alinha === 'c' ? x - Math.floor(w / 2) : o.alinha === 'd' ? x - w : x;
    x0 = Math.round(x0); y = Math.round(y);
    const um = (xx, yy, c) => {
      if (!f) { g.fillStyle = c; g.font = (8 * esc) + 'px monospace'; g.textBaseline = 'top'; g.fillText(s, xx, yy); return; }
      g.save(); g.translate(xx, yy); if (esc !== 1) g.scale(esc, esc); textoFonte(f, g, s, c, o.classico); g.restore();
    };
    if (o.contorno) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) um(x0 + dx * esc, y + dy * esc, o.contorno);
    else if (o.sombra) um(x0 + esc, y + esc, o.sombra);
    um(x0, y, cor);
    return w;
  }
  // a fonte do aeroporto não tem '+', '=', '%', '…', '×', '$' nem ';', '<', '>', aspas e '°': esses são
  // desenhados aqui. (classico: só os da Biomedicina de antes, para ela continuar igual pixel a pixel)
  const EXTRA = { ';': [[2, 2], [2, 5], [1, 6]], "'": [[2, 0], [2, 1]], '"': [[1, 0], [1, 1], [3, 0], [3, 1]], '>': [[1, 1], [2, 2], [3, 3], [2, 4], [1, 5]],
    '<': [[3, 1], [2, 2], [1, 3], [2, 4], [3, 5]], '°': [[2, 0], [1, 1], [3, 1], [2, 2]], 'º': [[2, 0], [1, 1], [3, 1], [2, 2], [1, 4], [2, 4], [3, 4]],
    'ª': [[2, 0], [1, 1], [3, 1], [2, 2], [1, 4], [2, 4], [3, 4]], '*': [[2, 1], [1, 2], [2, 2], [3, 2], [2, 3]], '_': [[0, 6], [1, 6], [2, 6], [3, 6], [4, 6]] };
  function textoFonte(f, g, s, c, classico) {
    s = String(s);
    if (!(classico ? /[+…=%×]/ : /[+…=%×$;'"<>°ºª*_]/).test(s)) { f.texto(g, s, 0, 0, c, 1); return; }
    let x = 0;
    for (const ch of s) {
      if (ch === '+') { g.fillStyle = c; g.fillRect(x, 3, 5, 1); g.fillRect(x + 2, 1, 1, 5); }
      else if (ch === '…') { g.fillStyle = c; g.fillRect(x, 6, 1, 1); g.fillRect(x + 2, 6, 1, 1); g.fillRect(x + 4, 6, 1, 1); }
      else if (ch === '×') { g.fillStyle = c; for (let i = 0; i < 5; i++) { g.fillRect(x + i, 1 + i, 1, 1); g.fillRect(x + 4 - i, 1 + i, 1, 1); } }
      else if (ch === '=') { g.fillStyle = c; g.fillRect(x, 2, 5, 1); g.fillRect(x, 4, 5, 1); }
      else if (ch === '%') { g.fillStyle = c; g.fillRect(x, 0, 2, 2); g.fillRect(x + 3, 5, 2, 2); for (let i = 0; i < 5; i++) g.fillRect(x + 4 - i, 1 + i, 1, 1); }
      else if (ch === '$' && !classico) { g.fillStyle = c; for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) if (CIFRAO[j][i] === '#') g.fillRect(x + i, j, 1, 1); }
      else if (EXTRA[ch] && !classico) { g.fillStyle = c; for (const [i, j] of EXTRA[ch]) g.fillRect(x + i, j, 1, 1); }
      else f.texto(g, ch, x, 0, c, 1);
      x += 6;
    }
  }
  const CIFRAO = ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'];
  MG.escreve = escreveSem;
  const escreve = escreveSem;
  // quebra um texto em linhas que cabem em maxW
  MG.quebra = function (s, maxW, esc) {
    const out = [];
    for (const par of String(s).split('\n')) {
      let linha = '';
      for (const p0 of par.split(' ')) {
        // palavra com hífen que não cabe sozinha: quebra depois do hífen (Anti-|crotálico)
        const partes = larg(p0, esc) > maxW && p0.indexOf('-') > 0 ? p0.replace(/-/g, '-\u0000').split('\u0000') : [p0];
        partes.forEach((p, k) => {
          const junta = k > 0 ? '' : ' ';
          const t = linha ? linha + junta + p : p;
          if (larg(t, esc) <= maxW || !linha) linha = t;
          else { out.push(linha); linha = p; }
        });
      }
      out.push(linha);
    }
    return out;
  };
  MG.paragrafo = function (g, s, x, y, maxW, cor, o) {
    o = o || {};
    const esc = o.esc || 1, lh = (o.lh || MG.LINHA) * esc, linhas = MG.quebra(s, maxW, esc);
    linhas.forEach((l, i) => escreve(g, l, o.alinha === 'c' ? x + maxW / 2 : x, y + i * lh, cor, { esc, alinha: o.alinha, sombra: o.sombra, contorno: o.contorno, classico: o.classico }));
    return linhas.length * lh;
  };
  // o texto que não cabe: corta com "…"
  MG.cabe = function (s, max) { s = String(s); if (larg(s, 1) <= max) return s; while (s.length > 2 && larg(s + '…', 1) > max) s = s.slice(0, -1); return s + '…'; };

  /* ================================================================ moldura de pixel art (caixas, botões) */
  // caixa com borda escura grossa (2 px), cantos recortados, luz em cima e sombra embaixo
  MG.caixa = function (g, x, y, w, h, fundo, o) {
    o = o || {};
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    const b = o.borda || COR.contorno;
    if (o.sombra !== false) { R(g, x + 2, y + h, w - 2, 2, 'rgba(0,0,0,0.35)'); R(g, x + w, y + 2, 2, h - 1, 'rgba(0,0,0,0.35)'); }
    R(g, x + 2, y, w - 4, h, b); R(g, x, y + 2, w, h - 4, b); R(g, x + 1, y + 1, w - 2, h - 2, b);
    R(g, x + 2, y + 2, w - 4, h - 4, fundo);
    R(g, x + 2, y + 2, w - 4, 1, o.luz || 'rgba(255,255,255,0.35)');
    R(g, x + 2, y + h - 3, w - 4, 1, o.escuro || 'rgba(0,0,0,0.18)');
  };
  MG.disco = function (g, cx, cy, r, cor) {
    g.fillStyle = cor;
    for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(r * r - y * y)); g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1); }
  };
  // os ícones 12 × 12: os da Biomedicina (Bio.Arte) e os que cada minigame registra aqui
  const ICONES = {}, ICO = {};
  MG.registraIcones = (o) => Object.assign(ICONES, o);
  MG.temIcone = (nome) => !!ICONES[nome] || !!(DL.Bio && DL.Bio.Arte && DL.Bio.Arte.temIcone && DL.Bio.Arte.temIcone(nome));
  MG.icone = function (g, nome, x, y, esc) {
    if (ICONES[nome] && DL.Bio && DL.Bio.Arte && DL.Bio.Arte.P) {
      const k = esc || 1, ch = nome + k;
      if (!ICO[ch]) { ICO[ch] = mk(12 * k, 12 * k); MG.mapa(ICO[ch].getContext('2d'), ICONES[nome], 0, 0, DL.Bio.Arte.P, k); }
      g.drawImage(ICO[ch], Math.round(x), Math.round(y));
    } else if (DL.Bio && DL.Bio.Arte && DL.Bio.Arte.icone) DL.Bio.Arte.icone(g, nome, x, y, esc);
  };
  // BOTÃO grande de pixel art (normal / apertado / desligado). r() devolve [x, y, w, h] (calculado a cada quadro)
  class Botao {
    constructor(o) { Object.assign(this, { cor: COR.amarelo, corTexto: COR.tinta, ativo: true, visivel: true, apertado: false, esc: 1 }, o); }
    rect() { return typeof this.r === 'function' ? this.r() : this.r; }
    draw(g, t) {
      if (!this.visivel) return;
      const [x, y, w, h] = this.rect(), d = this.apertado ? 1 : 0, cor = this.ativo ? this.cor : COR.cinza;
      MG.caixa(g, x, y + d, w, h - d, cor, { sombra: !this.apertado });
      if (this.pulsa && this.ativo) { const a = 0.25 + 0.25 * Math.sin(t * 5); g.globalAlpha = a; MG.caixa(g, x - 2, y - 2 + d, w + 4, h + 4 - d, 'rgba(255,255,255,0)', { borda: COR.branco, sombra: false, luz: 'rgba(0,0,0,0)', escuro: 'rgba(0,0,0,0)' }); g.globalAlpha = 1; }
      let tx = x + w / 2, iw = 0;
      if (this.icone && DL.Bio && DL.Bio.Arte && DL.Bio.Arte.icone) { iw = 13; tx += 7; }
      const lw = larg(this.rotulo, this.esc);
      if (iw) MG.icone(g, this.icone, Math.round(tx - lw / 2 - 14), Math.round(y + d + h / 2 - 6));
      escreve(g, this.rotulo, tx, y + d + Math.round(h / 2 - 3.5 * this.esc) + (this.esc > 1 ? 1 : 0), this.ativo ? this.corTexto : COR.cinzaE, { esc: this.esc, alinha: 'c' });
    }
    acerta(x, y) { return this.visivel && this.ativo && dentro(x, y, this.rect()); }
  }
  MG.Botao = Botao;
  MG.ALT_BARRA = 18;
  // fundo animado (pontinhos coloridos caindo no azul-marinho) para telas de festa
  MG.fundoFesta = function (g, t, W, H) {
    R(g, 0, 0, W, H, '#1d2a4a');
    for (let i = 0; i < 60; i++) {
      const x = (i * 53 + Math.sin(i) * 40 + t * (8 + (i % 5) * 3)) % (W + 10) - 5, y = (i * 37 + t * (16 + (i % 7) * 4)) % (H + 10) - 5;
      R(g, x, y, i % 3 ? 1 : 2, i % 3 ? 2 : 2, [COR.amarelo, COR.rosa, COR.azulC, COR.verdeC][i % 4]);
    }
  };

  /* ================================================================ FIGURINHAS: carta, quadradinho do álbum, coleção */
  MG.RAR = { comum: { nome: 'COMUM', cor: '#9ca6b8', esc: '#596278' }, rara: { nome: 'RARA', cor: '#4ea2e3', esc: '#2c5aa8' }, lendaria: { nome: 'LENDÁRIA', cor: '#f6c443', esc: '#d6812a' } };
  // os desenhos das figurinhas: MG.figuras[nome](g, cx, cy, tam, t). A Biomedicina usa o mesmo objeto (Bio.Arte.figuras)
  MG.figuras = MG.figuras || {};
  // a carta. k: 0 = de costas, 1 = de frente (o meio da virada achata a carta). verso: mostra a frase técnica
  MG.carta = function (g, it, cx, cy, w, h, k, t, verso) {
    const P = Px(), rr = MG.RAR[it.raridade] || MG.RAR.comum, esc = Math.abs(Math.cos(k * Math.PI)), ww = Math.max(2, Math.round(w * esc)), x = Math.round(cx - ww / 2), y = Math.round(cy - h / 2);
    R(g, x - 1, y - 1, ww + 2, h + 2, P.K);
    if (k < 0.5) {
      // de costas: padrão xadrez na cor da raridade e a cruz
      P.dither(g, x, y, ww, h, rr.esc, rr.cor);
      R(g, x + 2, y + 2, Math.max(0, ww - 4), 1, 'rgba(255,255,255,0.5)');
      if (ww > 20) P.draw(g, 'cruz', cx, cy, { esc: 2 });
      return;
    }
    R(g, x, y, ww, h, rr.cor); R(g, x + 2, y + 2, ww - 4, h - 4, P.c(8));
    if (ww < w * 0.6) return;
    if (verso) {
      escreve(g, it.nome, cx, y + 6, P.K, { alinha: 'c' });
      MG.paragrafo(g, it.frase, x + 6, y + 20, ww - 12, '#3b3344');
    } else {
      const nls = MG.quebra(it.nome, ww - 6, 1).slice(0, 2), f = MG.figuras[it.desenho], ft = Math.min(ww - 10, h - 26 - nls.length * 10);
      R(g, Math.round(cx - ft / 2) - 1, y + 6, ft + 2, ft + 2, P.K);
      if (f) { g.save(); g.beginPath(); g.rect(Math.round(cx - ft / 2), y + 7, ft, ft); g.clip(); R(g, Math.round(cx - ft / 2), y + 7, ft, ft, '#fbf5e6'); f(g, cx, y + 7 + ft / 2, ft - 4, t); g.restore(); }
      nls.forEach((l, i) => escreve(g, l, cx, y + ft + 11 + i * 10, P.K, { alinha: 'c' }));
      R(g, x + 2, y + h - 12, ww - 4, 10, rr.cor);
      escreve(g, rr.nome, cx, y + h - 10, P.K, { alinha: 'c' });
    }
    // o brilho da lendária correndo
    if (it.raridade === 'lendaria') { const bx = x + ((t * 50) % (ww + 20)) - 10; g.globalAlpha = 0.5; for (let i = 0; i < 6; i++) R(g, Math.round(bx + i), y + 2 + i * 3, 2, 3, P.c(8)); g.globalAlpha = 1; }
  };
  // o quadradinho do álbum: moldura creme com o desenho no meio. silhueta: escura com "?"
  MG.figurinha = function (g, item, x, y, tam, t, silhueta) {
    x = Math.round(x); y = Math.round(y);
    MG.caixa(g, x, y, tam, tam, silhueta ? '#2d2536' : COR.cremeC, { sombra: true, borda: silhueta ? '#0d0a12' : COR.contorno });
    const f = MG.figuras[item.desenho];
    if (silhueta) {
      const s = sombraDe(item, tam);
      if (s) g.drawImage(s, x, y);
      escreve(g, '?', x + tam / 2, y + tam / 2 - 3, '#8d7fa3', { alinha: 'c', esc: tam >= 40 ? 2 : 1 });
      return;
    }
    if (f) { g.save(); g.beginPath(); g.rect(x + 2, y + 2, tam - 4, tam - 4); g.clip(); f(g, x + tam / 2, y + tam / 2, tam - 6, t || 0); g.restore(); }
    R(g, x + tam - 6, y + 3, 2, 1, 'rgba(255,255,255,0.8)'); R(g, x + tam - 5, y + 4, 1, 2, 'rgba(255,255,255,0.6)');
  };
  const SOMBRAS = new Map();
  function sombraDe(item, tam) {
    const ch = item.id + ':' + tam;
    if (SOMBRAS.has(ch)) return SOMBRAS.get(ch);
    const f = MG.figuras[item.desenho];
    if (!f) return null;
    const c = mk(tam, tam), g = c.getContext('2d');
    f(g, tam / 2, tam / 2, tam - 6, 0);
    g.globalCompositeOperation = 'source-in';
    R(g, 0, 0, tam, tam, '#1a1420');
    SOMBRAS.set(ch, c);
    return c;
  }
  // uma coleção de figurinhas salva no localStorage: { tem(id), ganha(id) → true se é nova, total(), itens }
  MG.Colecao = function (chave, itens) {
    let salvo = null;
    const le = () => {
      if (salvo) return salvo;
      let v = {};
      try { v = JSON.parse(localStorage.getItem(chave) || '{}') || {}; } catch (e) { v = {}; }
      salvo = {};
      for (const f of itens) if (v && v[f.id]) salvo[f.id] = 1; // (só as que existem)
      return salvo;
    };
    return {
      itens,
      tem: (id) => !!le()[id],
      ganha(id) { const s = le(); if (s[id] || !itens.some((f) => f.id === id)) return false; s[id] = 1; try { localStorage.setItem(chave, JSON.stringify(s)); } catch (e) { /* só nesta visita */ } return true; },
      total: () => itens.filter((f) => le()[f.id]).length,
    };
  };
  // os desenhos de figurinha em "pixels grandes" (16 × 16 ampliados pelo tamanho da carta): r(x, y, w, h, cor), ln(...)
  MG.fig16 = function (fazer) {
    return function (g, cx, cy, tam, t) {
      const k = Math.max(1, Math.floor(tam / 16)), x0 = Math.round(cx - 8 * k), y0 = Math.round(cy - 8 * k);
      const r = (x, y, w, h, c) => R(g, x0 + x * k, y0 + y * k, w * k, h * k, c);
      const ln = (xa, ya, xb, yb, c) => {
        const dx = Math.abs(xb - xa), dy = -Math.abs(yb - ya), sx = xa < xb ? 1 : -1, sy = ya < yb ? 1 : -1;
        let e = dx + dy;
        for (;;) { r(xa, ya, 1, 1, c); if (xa === xb && ya === yb) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; xa += sx; } if (e2 <= dx) { e += dx; ya += sy; } }
      };
      fazer(r, ln, t || 0, k);
    };
  };

  /* ================================================================ o NÍVEL do jogador (todos os minigames somados) */
  const FONTES = [];
  MG.registraEstrelas = (fn) => FONTES.push(fn);
  MG.RANKS = [{ nome: 'Calouro', estrelas: 0 }, { nome: 'Estagiário', estrelas: 6 }, { nome: 'Residente', estrelas: 16 }, { nome: 'Mestre', estrelas: 30 }, { nome: 'Doutor(a)', estrelas: 45 }];
  MG.estrelasTotais = () => FONTES.reduce((s, f) => { try { return s + (+f() || 0); } catch (e) { return s; } }, 0);
  MG.nivel = function (est, ranks) {
    const L = ranks || MG.RANKS, n = est == null ? MG.estrelasTotais() : est;
    let i = 0;
    for (let k = 0; k < L.length; k++) if (n >= L[k].estrelas) i = k;
    const prox = L[i + 1];
    return { i, nome: L[i].nome, n, prox: prox ? prox.estrelas : null, de: L[i].estrelas, proxNome: prox ? prox.nome : null };
  };
  // o selo do nível (o mesmo desenho do rank da Biomedicina): (x, y) canto; devolve a largura
  MG.selo = function (g, x, y, rk) {
    const P = Px(), cores = [P.c(7), P.c('u'), P.c('c'), P.c('d'), P.c('e')], w = larg(rk.nome, 1) + 26;
    R(g, x - 1, y - 1, w + 2, 15, P.K); R(g, x, y, w, 13, '#2c3550');
    MG.disco(g, x + 7, y + 6, 5, P.K); MG.disco(g, x + 7, y + 6, 4, cores[rk.i] || cores[0]); R(g, x + 6, y + 3, 2, 2, P.c(8));
    escreve(g, rk.nome, x + 15, y + 3, P.c(8));
    if (rk.prox != null) { const k = (rk.n - rk.de) / (rk.prox - rk.de); R(g, x + 15, y + 11, w - 19, 1, '#47557a'); R(g, x + 15, y + 11, Math.round((w - 19) * k), 1, cores[rk.i] || cores[0]); }
    return w;
  };

  /* ================================================================ o RESULTADO salvo (para o ranking futuro) */
  const KEY_RES = 'venti-minigames-resultados', MAX_RES = 200;
  // { minigame, fase, tempo_ms, estrelas, xp }: a mesma lista dos minigames de engenharia (comum.js)
  MG.salvaResultado = function (r) {
    const linha = { minigame: r.minigame, fase: r.fase == null ? 0 : r.fase, tempo_ms: Math.round(r.tempo_ms || 0), estrelas: r.estrelas, xp: Math.round(r.xp || 0), data: r.data || new Date().toISOString() };
    try {
      let lista = JSON.parse(localStorage.getItem(KEY_RES) || '[]');
      if (!Array.isArray(lista)) lista = [];
      lista.push(linha);
      if (lista.length > MAX_RES) lista = lista.slice(-MAX_RES);
      localStorage.setItem(KEY_RES, JSON.stringify(lista));
    } catch (e) { /* sem localStorage */ }
    return linha;
  };
  // o melhor de cada minigame (estrelas e XP), para a contagem do nível e o "RECORDE!"
  const KEY_MELHOR = 'trivento-minigames-melhor';
  MG.melhor = function (id) { try { const v = JSON.parse(localStorage.getItem(KEY_MELHOR) || '{}') || {}; const m = v[id]; return m && typeof m === 'object' ? { estrelas: +m.estrelas || 0, xp: +m.xp || 0, tempo_ms: +m.tempo_ms || 0 } : null; } catch (e) { return null; } };
  MG.gravaMelhor = function (id, r) {
    let v = {};
    try { v = JSON.parse(localStorage.getItem(KEY_MELHOR) || '{}') || {}; } catch (e) { v = {}; }
    const a = v[id] || {};
    v[id] = { estrelas: Math.max(+a.estrelas || 0, r.estrelas || 0), xp: Math.max(+a.xp || 0, r.xp || 0), tempo_ms: a.tempo_ms ? Math.min(+a.tempo_ms, r.tempo_ms || Infinity) : r.tempo_ms || 0 };
    try { localStorage.setItem(KEY_MELHOR, JSON.stringify(v)); } catch (e) { /* tudo bem */ }
    return v[id];
  };

  /* ================================================================ os SONS (Web Audio, curtos) */
  let ac = null;
  function audio() {
    try { if (localStorage.getItem('venti-som') === '0') return null; } catch (e) { /* tudo bem */ }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ac = ac || new AC(); } catch (e) { return null; }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  }
  function tom(f, d, tipo, vol, atraso, f1) {
    const c = audio(); if (!c) return;
    const t0 = c.currentTime + (atraso || 0), o = c.createOscillator(), g = c.createGain();
    o.type = tipo || 'square'; o.frequency.setValueAtTime(f, t0);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t0 + d);
    g.gain.setValueAtTime(vol || 0.04, t0); g.gain.exponentialRampToValueAtTime(0.0005, t0 + d);
    o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + d + 0.02);
  }
  function ruido(d, vol, corte) {
    const c = audio(); if (!c) return;
    const n = Math.floor(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0);
    for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; f.type = 'lowpass'; f.frequency.value = corte || 1200; g.gain.value = vol || 0.08;
    s.connect(f); f.connect(g); g.connect(c.destination); s.start();
  }
  /* O motor: um ronco contínuo (dente de serra grave com filtro e um tremor), enquanto algo anda ou gira.
     Desliga sozinho se ninguém pedir de novo em 0,4 s (fechou a janela, trocou de aba). */
  let MOT = null;
  function motor(liga, forca) {
    if (!liga) { if (MOT) { const m = MOT; MOT = null; try { m.g.gain.setTargetAtTime(0, m.c.currentTime, 0.06); setTimeout(() => { try { m.o.stop(); m.lfo.stop(); } catch (e) { /* já parou */ } }, 400); } catch (e) { /* tudo bem */ } } return; }
    const c = audio(); if (!c) return;
    const k = clamp(forca == null ? 0.5 : forca, 0, 1);
    if (!MOT) {
      const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
      o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0;
      lfo.frequency.value = 9; lg.gain.value = 6; lfo.connect(lg); lg.connect(o.frequency);
      o.connect(f); f.connect(g); g.connect(c.destination); o.start(); lfo.start();
      MOT = { o, f, g, lfo, c, ate: 0 };
    }
    MOT.o.frequency.setTargetAtTime(48 + 40 * k, c.currentTime, 0.12);
    MOT.g.gain.setTargetAtTime(0.022, c.currentTime, 0.08);
    MOT.ate = performance.now() + 400;
    clearTimeout(MOT.vigia);
    MOT.vigia = setTimeout(() => { if (MOT && performance.now() >= MOT.ate - 5) motor(false); }, 420);
  }
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', () => { if (document.hidden) motor(false); });
  MG.SOM = {
    tom, ruido, motor,
    clique: () => tom(660, 0.06, 'square', 0.03),
    tira: () => tom(330, 0.07, 'square', 0.03),
    erro: () => tom(160, 0.18, 'square', 0.035),
    vitoria: () => { tom(523, 0.12, 'square', 0.04); tom(659, 0.12, 'square', 0.04, 0.12); tom(784, 0.24, 'square', 0.04, 0.24); },
    derrota: () => { tom(330, 0.16, 'square', 0.035); tom(247, 0.3, 'square', 0.035, 0.16); },
    quebra: () => ruido(0.18, 0.08, 2200),
    splash: () => ruido(0.6, 0.1, 900),
    faisca: () => ruido(0.12, 0.06, 4000),
    zap: () => tom(880, 0.05, 'sawtooth', 0.02),
    estrela: () => { tom(880, 0.08, 'triangle', 0.035); tom(1320, 0.12, 'triangle', 0.035, 0.06); },
    cartao: () => tom(620, 0.08, 'triangle', 0.03),
    fanfarra: () => [523, 659, 784, 1046].forEach((f, i) => tom(f, 0.13, 'square', 0.03, i * 0.09)),      // a medalha
    moeda: () => { tom(988, 0.05, 'square', 0.025); tom(1319, 0.09, 'square', 0.025, 0.05); },             // o XP subindo
    virar: () => { ruido(0.07, 0.05, 3000); tom(740, 0.06, 'triangle', 0.025, 0.05); },                    // a carta virando
    passa: () => ruido(0.12, 0.035, 1600),                                                                  // trocar de tela
    seleciona: () => tom(523, 0.05, 'square', 0.025),
    testa: () => { tom(392, 0.07, 'square', 0.03); tom(523, 0.07, 'square', 0.03, 0.07); tom(659, 0.1, 'square', 0.03, 0.14); },
    para: () => { tom(523, 0.07, 'square', 0.03); tom(392, 0.1, 'square', 0.03, 0.07); },
    buzina: (grave) => { const f = grave ? 233 : 415; for (const d of [0, 0.16]) { tom(f, 0.11, 'square', 0.03, d); tom(f * 1.26, 0.11, 'square', 0.02, d); } },
    rangido: () => tom(150, 0.25, 'sawtooth', 0.025, 0, 95),
    // (veterinária) o cachorrinho: um ganido baixinho; o bipe do monitor (normal e de alarme)
    ganido: () => { tom(820, 0.12, 'triangle', 0.02, 0, 1150); tom(1150, 0.16, 'triangle', 0.016, 0.1, 760); },
    bipe: () => tom(1046, 0.05, 'sine', 0.02),
    alarme: () => { tom(1480, 0.09, 'square', 0.022); tom(1480, 0.09, 'square', 0.022, 0.16); },
    latido: () => { tom(420, 0.07, 'square', 0.025, 0, 300); tom(470, 0.08, 'square', 0.022, 0.12, 320); },
    // (agronomia) brotar, murchar e a chuva
    brota: () => tom(520, 0.12, 'triangle', 0.025, 0, 880),
    murcha: () => tom(440, 0.25, 'triangle', 0.025, 0, 220),
    chuva: () => ruido(0.5, 0.04, 2500),
  };

  /* ================================================================ A JANELA */
  const U = (MG.U = { W: 400, H: 260, M: 1, emPe: false });
  const ALT = MG.ALT_BARRA;
  let painel = null, cv = null, g = null, raf = 0, ultimo = 0, T = 0, aberto = false, tela = null, fade = null, JO = {};
  function montar() {
    if (painel) return;
    document.body.insertAdjacentHTML('beforeend',
      '<div id="mgPainel" class="panel mgx" role="dialog" aria-modal="true" aria-label="Minigame">' +
      '<div class="mgx__palco"><canvas id="mgCanvas" class="mgx__tela" tabindex="0" aria-label="Minigame"></canvas></div>' +
      '<button id="mgSair" class="mgx__sr" type="button" data-a="fechar">Sair</button></div>');
    painel = document.getElementById('mgPainel'); cv = document.getElementById('mgCanvas'); g = cv.getContext('2d');
    document.getElementById('mgSair').onclick = () => MG.fechar();
    const ponto = (ev) => { const r = cv.getBoundingClientRect(); return [((ev.clientX - r.left) * U.W) / r.width, ((ev.clientY - r.top) * U.H) / r.height]; };
    let apertado = false;
    cv.addEventListener('pointerdown', (ev) => { if (ev.button > 0) return; apertado = true; try { cv.setPointerCapture(ev.pointerId); } catch (e) { /* ok */ } const [x, y] = ponto(ev); entrada('down', x, y); ev.preventDefault(); });
    cv.addEventListener('pointermove', (ev) => { const [x, y] = ponto(ev); entrada(apertado ? 'move' : 'hover', x, y); });
    cv.addEventListener('pointerup', (ev) => { apertado = false; const [x, y] = ponto(ev); entrada('up', x, y); ev.preventDefault(); });
    cv.addEventListener('pointercancel', (ev) => { apertado = false; const [x, y] = ponto(ev); entrada('cancel', x, y); });
    cv.addEventListener('pointerleave', () => { if (!apertado) entrada('hover', -999, -999); });
    cv.addEventListener('contextmenu', (ev) => ev.preventDefault());
    // a rodinha do mouse: a tela pode rolar uma lista (tela.roda(dy, x, y))
    cv.addEventListener('wheel', (ev) => { if (!tela || !tela.roda) return; const [x, y] = ponto(ev); if (tela.roda(ev.deltaY, x, y)) ev.preventDefault(); }, { passive: false });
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
      // (o minigame pode pedir uma tela maior: o: { base: [W mín., W máx., H mín., H máx.] })
      const b = JO.base || [360, 400, 226, 270];
      const aw = Math.floor((vw - 8) * dpr), ah = Math.floor((vh - 8) * dpr);
      M = Math.max(1, Math.floor(Math.min(aw / b[0], ah / b[2])));
      W = clamp(Math.floor(aw / M), b[0], b[1]); H = clamp(Math.floor(ah / M), b[2], b[3]);
    }
    U.W = W; U.H = H; U.M = M; U.emPe = emPe;
    if (cv.width !== W * M || cv.height !== H * M) { cv.width = W * M; cv.height = H * M; }
    cv.style.width = (W * M) / dpr + 'px'; cv.style.height = (H * M) / dpr + 'px';
    g.imageSmoothingEnabled = false;
    if (tela) try { desenha(); } catch (e) { /* o próximo quadro tenta de novo */ }
  }
  MG.ir = function (prox) {
    if (fade && fade.fase === 'sai') { fade.prox = prox; return; }
    MG.SOM.passa();
    fade = { t: 0, prox, fase: 'sai' };
  };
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
      console.error('[Minigame] erro no quadro', e);
      const game = JO.game; MG.fechar();
      if (game && game.toast) game.toast('O minigame teve um problema e foi fechado.');
    }
  }
  function passo(dt) {
    if (fade) {
      fade.t += dt;
      if (fade.fase === 'sai' && fade.t >= 0.22) { trocar(fade.prox); fade = { t: 0, fase: 'entra' }; }
      else if (fade.fase === 'entra' && fade.t >= 0.25) fade = null;
    }
    tremor = Math.max(0, tremor - dt);
    if (tela && tela.update) tela.update(dt);
    placar.update(dt);
    efeitosUpdate(dt);
    cartaoUpdate(dt);
  }
  let tremor = 0;
  MG.tremer = (f) => { tremor = Math.max(tremor, f || 0.25); };
  function desenha() {
    g.setTransform(U.M, 0, 0, U.M, 0, 0);
    g.imageSmoothingEnabled = false;
    g.globalAlpha = 1;
    R(g, 0, 0, U.W, U.H, COR.fundo);
    const sx = tremor > 0 ? Math.round((Math.random() - 0.5) * 4 * Math.min(1, tremor / 0.25)) : 0, sy = tremor > 0 ? Math.round((Math.random() - 0.5) * 3 * Math.min(1, tremor / 0.25)) : 0;
    g.setTransform(U.M, 0, 0, U.M, sx * U.M, sy * U.M);
    if (tela && tela.draw) tela.draw(g, T);
    if (tela && tela.botoes) for (const b of tela.botoes) b.draw(g, T);
    if (tela && tela.depois) tela.depois(g, T);
    efeitosDraw(g);
    g.setTransform(U.M, 0, 0, U.M, 0, 0);
    barra(g);
    cartaoDraw(g);
    if (fade) {
      const a = fade.fase === 'sai' ? clamp(fade.t / 0.22, 0, 1) : 1 - clamp(fade.t / 0.25, 0, 1);
      g.globalAlpha = a; R(g, 0, 0, U.W, U.H, '#000'); g.globalAlpha = 1;
    }
  }

  /* ---------------------------------------------------------------- a barra do topo */
  const sair = new Botao({ rotulo: 'Sair', icone: 'xis', cor: COR.creme, r: () => [U.W - 52, 3, 49, ALT - 3], acao: () => MG.fechar() });
  // o placar com a estrela (cada minigame diz o que conta: XP, pontos...), contando quando sobe
  const placar = (MG.placar = {
    valor: 0, mostrado: 0, pulo: 0,
    zera(v) { this.valor = this.mostrado = v || 0; this.pulo = 0; },
    soma(n) { this.valor += n; this.pulo = 0.3; },
    update(dt) { this.pulo = Math.max(0, this.pulo - dt); this.mostrado += (this.valor - this.mostrado) * (1 - Math.exp(-dt * 6)); if (Math.abs(this.valor - this.mostrado) < 1) this.mostrado = this.valor; },
    draw(g, xDir, y) {
      const s = String(Math.round(this.mostrado)), k = this.pulo > 0 ? 1 : 0, w = larg(s, 1) + 30, x = xDir - w;
      MG.caixa(g, x, y - k, w, 15, COR.creme, { sombra: false });
      MG.icone(g, 'estrela', x + 3, y + 2 - k);
      escreve(g, s, x + w - 5, y + 4 - k, COR.tinta, { alinha: 'd' });
    },
  });
  function barra(g) {
    g.globalAlpha = 0.82; R(g, 0, 0, U.W, ALT + 2, '#120e18'); g.globalAlpha = 1;
    R(g, 0, ALT + 2, U.W, 1, COR.contorno);
    let tit = tela ? (typeof tela.titulo === 'function' ? tela.titulo() : tela.titulo) : '';
    const max = U.W - 60 - 60;
    if (Array.isArray(tit)) tit = tit.find((x) => larg(x, 1) <= max) || tit[tit.length - 1];
    if (tit) {
      let s = tit;
      while (s.length > 3 && larg(s, 1) > max) s = s.slice(0, -2);
      if (s !== tit) s = s.slice(0, -2) + '…';
      escreve(g, s, 6, 6, COR.amarelo, { sombra: COR.contorno });
    }
    placar.draw(g, U.W - 58, 3);
    sair.draw(g, T);
  }

  /* ---------------------------------------------------------------- efeitos: faíscas, textos que sobem, faixa */
  const PART = Array.from({ length: 140 }, () => ({ v: 0, x: 0, y: 0, vx: 0, vy: 0, c: '#fff', s: 1 }));
  let proxP = 0;
  MG.estoura = function (x, y, cores, n, o) {
    o = o || {};
    cores = Array.isArray(cores) ? cores : [cores];
    for (let i = 0; i < (n || 14); i++) {
      const p = PART[proxP]; proxP = (proxP + 1) % PART.length;
      const a = o.cima ? -Math.PI / 2 + (Math.random() - 0.5) * 1.2 : Math.random() * Math.PI * 2, v = (o.v || 60) * (0.4 + Math.random() * 0.8);
      p.v = (o.vida || 0.7) * (0.6 + Math.random() * 0.6); p.x = x; p.y = y; p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v;
      p.c = cores[i % cores.length]; p.s = Math.random() < 0.3 ? 2 : 1; p.faisca = !!o.faisca; p.g = o.gravidade == null ? 90 : o.gravidade;
    }
  };
  const TXT = Array.from({ length: 10 }, () => ({ v: 0, s: '', x: 0, y: 0, c: '#fff', esc: 1 }));
  let proxT = 0;
  MG.flutua = function (s, x, y, cor, esc) { const o = TXT[proxT]; proxT = (proxT + 1) % TXT.length; Object.assign(o, { v: 1.1, s: String(s), x, y, c: cor || COR.branco, esc: esc || 1 }); };
  let faixa = null;
  MG.banner = function (s, cor, dur) { faixa = { s, cor: cor || COR.verde, t: 0, dur: dur || 1.4 }; };
  function efeitosUpdate(dt) {
    for (const p of PART) if (p.v > 0) { p.v -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.vx *= 1 - dt * 1.5; }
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
    for (const o of TXT) if (o.v > 0) { g.globalAlpha = clamp(o.v * 2.5, 0, 1); escreve(g, o.s, o.x, o.y, o.c, { alinha: 'c', contorno: COR.contorno, esc: o.esc }); }
    g.globalAlpha = 1;
    if (faixa) {
      const k = faixa.t < 0.3 ? MG.saidaVolta(faixa.t / 0.3) : faixa.t > faixa.dur - 0.3 ? (faixa.dur - faixa.t) / 0.3 : 1;
      const h = 30, y = Math.round(U.H / 2 - h / 2), w = Math.round(U.W * k), x = Math.round((U.W - w) / 2);
      R(g, x, y - 2, w, h + 4, COR.contorno); R(g, x, y, w, h, faixa.cor); R(g, x, y, w, 2, 'rgba(255,255,255,0.4)');
      for (let i = 0; i < w; i += 8) R(g, x + i, y + h - 3, 4, 1, 'rgba(0,0,0,0.18)');
      if (k > 0.8) escreve(g, faixa.s, U.W / 2, y + 8, COR.branco, { esc: larg(faixa.s, 2) <= U.W - 16 ? 2 : 1, alinha: 'c', contorno: COR.contorno });
    }
  }

  /* ---------------------------------------------------------------- o CARTÃO (dicas, avisos): sobe por cima de tudo */
  let cartaoAt = null;
  MG.cartao = function (o, aoFechar) {
    cartaoAt = Object.assign({ titulo: 'DICA', botao: 'Entendi', cor: COR.amarelo, corTitulo: COR.tinta, t: 0, saindo: -1, aoFechar }, o);
    cartaoAt.btn = new Botao({ rotulo: cartaoAt.botao, cor: COR.amarelo, r: [0, 0, 0, 0], pulsa: true });
    MG.SOM.cartao();
  };
  MG.cartaoAberto = () => !!cartaoAt;
  function cartaoLayout(c) {
    const w = Math.min(U.W - 16, 250), pad = 8, linhas = MG.quebra(c.texto, w - pad * 2, 1);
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
    let k = MG.saidaVolta(c.t / 0.35);
    if (c.saindo >= 0) k = 1 - MG.suave(0, 0.2, c.saindo);
    g.globalAlpha = 0.55 * clamp(c.t / 0.25, 0, 1) * (c.saindo >= 0 ? k : 1); R(g, 0, 0, U.W, U.H, '#07040c'); g.globalAlpha = 1;
    const y = Math.round(MG.lerp(U.H + 10, L.yFim, k)), x = L.x;
    MG.caixa(g, x, y, L.w, L.h, COR.creme);
    const tw = larg(c.titulo, 1) + 14;
    MG.caixa(g, x + 8, y - 7, tw, 15, c.cor, { sombra: false });
    escreve(g, c.titulo, x + 8 + tw / 2, y - 3, c.corTitulo, { alinha: 'c' });
    L.linhas.forEach((l, i) => {
      escreve(g, l, x + L.pad, y + 16 + i * 12, COR.tinta);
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
  function fechaCartao() { if (cartaoAt && cartaoAt.saindo < 0 && cartaoAt.t >= 0.3) { cartaoAt.saindo = 0; MG.SOM.clique(); } }

  /* ---------------------------------------------------------------- o toque e o teclado */
  let botaoDown = null;
  function entrada(tipo, x, y) {
    if (!tela || fade) return;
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
        if (ok && b.acao) { if (!b.semClique) MG.SOM.clique(); b.acao(b); }
        return;
      }
    }
    if (tela.toque) tela.toque(tipo, x, y);
  }
  MG._entrada = entrada; // (para os testes)
  // enquanto a janela está aberta, o teclado é dela (só o keydown: soltar as teclas segue para o jogo, senão uma
  // tecla de andar segurada ao abrir ficaria "presa" e o boneco sairia andando sozinho depois de fechar)
  function teclado(ev) {
    if (!aberto) return;
    ev.stopImmediatePropagation();
    if (ev.key === 'Escape') { ev.preventDefault(); if (cartaoAt) fechaCartao(); else MG.fechar(); return; }
    if (tela && tela.tecla && !cartaoAt && tela.tecla(ev)) { ev.preventDefault(); return; }
    if ((ev.key === 'Enter' || ev.code === 'Space') && !ev.repeat) {
      ev.preventDefault();
      if (cartaoAt) { fechaCartao(); return; }
      const b = tela && (tela.botoes || []).find((x) => x.principal && x.visivel && x.ativo);
      if (b && b.acao && !fade) { if (!b.semClique) MG.SOM.clique(); b.acao(b); }
    }
  }

  /* ---------------------------------------------------------------- abrir e fechar */
  // o: { aoFechar(), placar: número inicial do placar, rotulo: nome para leitores de tela }
  MG.abrir = function (game, primeira, o) {
    montar();
    if (aberto) MG.fechar();
    JO = Object.assign({ game }, o || {});
    aberto = true;
    painel.classList.add('is-open');
    painel.setAttribute('aria-label', JO.rotulo || 'Minigame');
    document.body.classList.add('mgx-aberto');
    ajustar();
    if (game) { game.locked = true; if (game.keys) game.keys.clear(); }
    cartaoAt = null; faixa = null; botaoDown = null; tremor = 0;
    for (const p of PART) p.v = 0;
    for (const t of TXT) t.v = 0;
    placar.zera(JO.placar || 0);
    tela = null; fade = { t: 0, fase: 'entra' };
    trocar(primeira);
    window.addEventListener('keydown', teclado, true);
    cancelAnimationFrame(raf);
    ultimo = performance.now();
    raf = requestAnimationFrame(quadro);
    try { cv.focus({ preventScroll: true }); } catch (e) { /* ok */ }
  };
  MG.fechar = function () {
    if (!aberto) return;
    const o = JO;
    if (tela && tela.sair) try { tela.sair(); } catch (e) { /* ok */ }
    motor(false);
    aberto = false; tela = null; fade = null; cartaoAt = null; JO = {};
    cancelAnimationFrame(raf); raf = 0;
    window.removeEventListener('keydown', teclado, true);
    painel.classList.remove('is-open');
    document.body.classList.remove('mgx-aberto');
    if (o.game) { o.game.locked = false; if (o.game.keys) o.game.keys.clear(); }
    if (o.aoFechar) try { o.aoFechar(); } catch (e) { console.warn('[Minigame] aoFechar', e); }
  };
  MG.aberto = () => aberto;
  MG.telaAtual = () => tela;
  MG.t = () => T;

  /* ================================================================ TELA PRONTA: o RESULTADO */
  /* o: { titulo (da barra), linhas: [3 × { icone, nome, valor, ok }], estrelas (1..3), rodape: [{ texto, cor, ponto? }],
         avisos: [{ texto, cor }], nivelAntes, nivelDepois (MG.nivel), ganho (soma no placar), unidade ('XP'), continuar() }
     O cartão tem a altura do que mostra: nada de buraco vazio no meio. */
  MG.telaResultado = function (o) {
    const { linhas } = o, est = o.estrelas;
    let t = 0, vistas = 0, somou = false, moedaEm = 0;
    const titulo = est === 3 ? 'PERFEITO!' : est === 2 ? 'MUITO BEM!' : 'QUASE LÁ!';
    const MED = ['medalha_bronze', 'medalha_prata', 'medalha_ouro'], NMED = ['BRONZE', 'PRATA', 'OURO'];
    function rodape(w) {
      const L = (o.rodape || []).map((l) => Object.assign({ tipo: 'nivel' }, l)).concat((o.avisos || []).map((l) => Object.assign({ tipo: 'par' }, l)));
      for (const l of L) l.ls = l.tipo === 'par' ? MG.quebra(l.texto, w - 20, 1) : [l.texto];
      return L;
    }
    const topoLinhas = () => (U.emPe ? 58 : 34);
    const temSelo = () => !!o.nivelDepois;
    function caixa() {
      const W = U.W, H = U.H, cw = Math.min(W - 12, 300), R0 = rodape(cw);
      let ch = topoLinhas() + 3 * 18 + 6 + (temSelo() ? 18 : 0) + R0.reduce((a, l) => a + l.ls.length * 11 + 2, 0) + 6 + 28;
      ch = Math.min(ch, H - ALT - 8);
      return [Math.round((W - cw) / 2), ALT + 4 + Math.round((H - ALT - 8 - ch) / 2), cw, ch, R0];
    }
    const posLinha = (i) => { const [x, y] = caixa(); return [x + 10, y + topoLinhas() + i * 18]; };
    const larguraLinhas = () => { const w = caixa()[2]; return U.emPe ? w - 20 : w - 80; };
    const seguir = new Botao({ rotulo: 'Continuar', icone: 'play', cor: Px().c('d'), principal: true, pulsa: true,
      r: () => { const [x, y, w, h] = caixa(); return [x + w / 2 - 50, y + h - 26, 100, 20]; },
      acao: () => { if (t < 2.4) { t = 2.4; vistas = 3; return; } if (o.continuar) o.continuar(); } });
    return {
      titulo: o.titulo, botoes: [seguir],
      entrar() { t = 0; if (o.placarAntes != null) placar.zera(o.placarAntes); },
      update(dt) {
        t += dt;
        const n = Math.min(3, Math.floor((t - 0.4) / 0.45) + 1);
        if (t > 0.4 && n > vistas) {
          for (let i = vistas; i < n; i++) { const L = linhas[i], [x, y] = posLinha(i); if (L.ok) { MG.estoura(x + 10, y + 5, [Px().c('d'), Px().c('f')], 12, { faisca: true }); MG.SOM.estrela(); } else MG.SOM.tira(); }
          vistas = n;
        }
        if (t > 1.9 && t - dt <= 1.9) { const [x, y, w] = caixa(); MG.estoura(x + w - 34, y + 40, [Px().c('d'), Px().c(8)], 24, { v: 90 }); MG.SOM.fanfarra(); }
        if (t > 2.4 && !somou) {
          somou = true;
          if (o.ganho) { placar.soma(o.ganho); MG.flutua('+' + o.ganho + (o.unidade ? ' ' + o.unidade : ''), U.W - 80, ALT + 14, COR.amarelo); }
          if (o.nivelAntes && o.nivelDepois && o.nivelDepois.i > o.nivelAntes.i) MG.banner('SUBIU: ' + o.nivelDepois.nome.toUpperCase() + '!', Px().c('h'), 2);
        }
        if (somou && placar.valor - placar.mostrado > 1 && t - moedaEm > 0.11) { moedaEm = t; MG.SOM.moeda(); }
      },
      draw(g) {
        MG.fundoFesta(g, t, U.W, U.H);
        const [x, y, w, h, R0] = caixa();
        MG.caixa(g, x, y, w, h, COR.creme);
        escreve(g, titulo, x + 10, y + 8, est === 1 ? COR.laranja : COR.verdeE, { esc: w > 220 ? 2 : 1 });
        const lw = larguraLinhas();
        linhas.forEach((L, i) => {
          if (i >= vistas) return;
          const [lx, ly] = posLinha(i);
          R(g, lx, ly - 3, lw, 15, i % 2 ? 'rgba(0,0,0,0.04)' : 'rgba(0,0,0,0.08)');
          MG.icone(g, L.icone, lx + 2, ly - 1);
          escreve(g, MG.cabe(L.nome, lw - 40 - larg(L.valor, 1)), lx + 18, ly + 2, COR.tinta);
          escreve(g, L.valor, lx + lw - 20, ly + 2, L.ok ? COR.verdeE : COR.cinzaE, { alinha: 'd' });
          DL.Bio.Arte.estrelaGrande(g, lx + lw - 9, ly + 4, L.ok, MG.saidaVolta(Math.min(1, (t - 0.4 - i * 0.45) / 0.3)) * 0.42);
        });
        // a medalha (cai e balança)
        if (t > 1.7) {
          const k = MG.saidaVolta(Math.min(1, (t - 1.7) / 0.4)), mx = x + w - 34, my = y + (U.emPe ? 28 : 40) - Math.round((1 - k) * 30);
          Px().draw(g, MED[est - 1], mx, my + Math.round(Math.sin(t * 3)), { esc: U.emPe ? 2 : 3, sombra: false });
          escreve(g, NMED[est - 1], mx, my + (U.emPe ? 14 : 20), COR.tinta, { alinha: 'c' });
        }
        // o nível do jogador, o rodapé (dificuldade, pontos, recorde) e os avisos
        if (t > 2.2) {
          let ry = posLinha(3)[1] + 4;
          if (temSelo()) { MG.selo(g, x + 10, ry, o.nivelDepois); ry += 18; }
          for (const l of R0) {
            l.ls.forEach((s0, i) => {
              if (l.tipo === 'nivel') { MG.disco(g, x + 15, ry + 3, 4, Px().K); MG.disco(g, x + 15, ry + 3, 3, l.ponto || COR.amarelo); escreve(g, MG.cabe(s0, w - 32), x + 23, ry, l.cor || COR.tinta); }
              else escreve(g, s0, x + 10, ry + i * 11, l.cor || COR.cinzaE);
            });
            ry += l.ls.length * 11 + 2;
          }
        }
      },
    };
  };

  /* ================================================================ TELA PRONTA: a FIGURINHA (a carta virando) */
  // o: { figura, nova, botoes: [{ rotulo, icone, cor, acao, principal }] (até 2) }
  MG.telaFigurinha = function (o) {
    let t = 0;
    const vira = { k: 0, verso: false };
    function rect() { const h = Math.min(U.H - ALT - 80, 130), w = Math.round(h * 0.72); return [Math.round((U.W - w) / 2), ALT + 32, w, h]; }
    const bs = (o.botoes || []).slice(0, 2).map((b, i, arr) => new Botao(Object.assign({ cor: i ? Px().c(7) : Px().c('d') }, b, {
      r: () => (arr.length === 1 ? [Math.round(U.W / 2) - 50, U.H - 28, 100, 20] : [Math.round(U.W / 2) + (i ? 4 : -104), U.H - 28, 100, 20]) })));
    return {
      titulo: o.titulo || 'Figurinhas', botoes: bs,
      entrar() { t = 0; },
      update(dt) {
        t += dt;
        const antes = vira.k;
        vira.k = Math.min(t > 0.5 ? 1 : 0, vira.k + dt * 2.2);
        if (antes < 0.5 && vira.k >= 0.5) { const [x, y, w, h] = rect(); MG.estoura(x + w / 2, y + h / 2, [Px().c('d'), Px().c('f'), Px().c(8)], 16, { faisca: true }); MG.SOM.virar(); if (o.nova) setTimeout(() => { if (aberto) MG.SOM.fanfarra(); }, 180); }
      },
      draw(g) {
        Px().dither(g, 0, 0, U.W, U.H, '#2a1d3e', '#251a37');
        escreve(g, o.nova ? 'FIGURINHA NOVA!' : 'SUA FIGURINHA', U.W / 2, ALT + 10, Px().c('d'), { alinha: 'c', sombra: Px().K });
        if (!o.figura) return;
        const [x, y, w, h] = rect();
        MG.carta(g, o.figura, x + w / 2, y + h / 2, w, h, vira.k, t, vira.verso);
        if (o.nova && vira.k >= 1) escreve(g, 'NOVA', x + w / 2, y - 9, Px().c('c'), { alinha: 'c', sombra: Px().K });
        if (t > 1.5) escreve(g, vira.verso ? 'Toque para ver a frente' : 'Toque na carta para virar', U.W / 2, y + h + 8, Px().c(7), { alinha: 'c' });
      },
      toque(tipo, x, y) { if (tipo === 'down' && dentro(x, y, rect()) && vira.k >= 1) { vira.verso = !vira.verso; MG.SOM.virar(); } },
    };
  };

  /* ================================================================ TELA PRONTA: o ÁLBUM (figurinhas por grupo) */
  // o: { titulo, colecao (MG.Colecao), grupos: [{ nome, sub, itens: [figurinhas] }] (até 3 por grupo), voltar(), falta(it) → texto }
  MG.telaAlbum = function (o) {
    let aberta = null;
    const grupos = o.grupos;
    function grade() {
      const tam = U.emPe ? 46 : 38, cols = Math.max(...grupos.map((gr) => gr.itens.length), 1);
      if (U.emPe) { const gap = cols > 3 ? 8 : 18, larg2 = cols * tam + (cols - 1) * gap; return { tam, gap, x0: Math.round((U.W - larg2) / 2), y0: ALT + 40, passoY: tam + (grupos.length > 3 ? 30 : 40), rot: 'cima' }; }
      const lg = cols > 3 ? 12 : 22, larg2 = cols * tam + (cols - 1) * lg, rotW = 118, gx = Math.round((U.W - rotW - 10 - larg2) / 2);
      return { tam, gap: lg, x0: gx + rotW + 10, y0: ALT + 28, passoY: tam + (grupos.length > 3 ? 20 : 28), rot: 'lado', rx: gx };
    }
    const pos = (j, i) => { const G = grade(); return [G.x0 + i * (G.tam + G.gap), G.y0 + j * G.passoY]; };
    const voltarBtn = new Botao({ rotulo: 'Voltar', icone: 'voltar', cor: COR.amarelo, principal: true, r: () => [8, U.H - 26, 76, 20], acao: () => o.voltar && o.voltar() });
    const todos = () => grupos.reduce((a, gr) => a.concat(gr.itens), []);
    return {
      titulo: o.titulo || 'Figurinhas', botoes: [voltarBtn],
      update(dt) { if (aberta) aberta.k = Math.min(1, aberta.k + dt * 2.5); },
      draw(g, t) {
        R(g, 0, 0, U.W, U.H, '#e9dcc0');
        for (let y = ALT + 8; y < U.H; y += 10) R(g, 0, y, U.W, 1, 'rgba(120,150,200,0.25)');
        R(g, 14, 0, 1, U.H, 'rgba(216,67,59,0.35)');
        const G = grade(), it0 = todos();
        escreve(g, 'Achadas: ' + it0.filter((f) => o.colecao.tem(f.id)).length + '/' + it0.length, G.rot === 'lado' ? G.rx : U.W / 2, ALT + (G.rot === 'lado' ? 9 : 12), COR.tinta, { alinha: G.rot === 'lado' ? 'e' : 'c' });
        grupos.forEach((gr, j) => {
          const [, y0] = pos(j, 0);
          if (G.rot === 'lado') { escreve(g, MG.cabe(gr.nome, 118), G.rx, y0 + G.tam / 2 - 9, COR.tinta); if (gr.sub) escreve(g, MG.cabe(gr.sub, 118), G.rx, y0 + G.tam / 2 + 2, COR.cinzaE); }
          else escreve(g, gr.nome, U.W / 2, y0 - 13, COR.tinta, { alinha: 'c' });
          gr.itens.forEach((it, i) => {
            const [x, y] = pos(j, i), tem = o.colecao.tem(it.id);
            if (tem) { const rr = MG.RAR[it.raridade] || MG.RAR.comum; R(g, x - 2, y - 2, G.tam + 4, G.tam + 4, rr.cor); }
            MG.figurinha(g, it, x, y, G.tam, t, !tem);
            const nome = MG.cabe(tem ? it.nome : '???', G.tam + G.gap - 2);
            escreve(g, nome, x + G.tam / 2, y + G.tam + 4, tem ? COR.tinta : COR.cinzaE, { alinha: 'c' });
          });
        });
        if (aberta) {
          g.globalAlpha = 0.6; R(g, 0, 0, U.W, U.H, '#07040c'); g.globalAlpha = 1;
          const h = Math.min(U.H - ALT - 40, 150), w = Math.round(h * 0.72);
          MG.carta(g, aberta.it, U.W / 2, ALT + 14 + h / 2, w, h, aberta.k, t, aberta.verso);
          escreve(g, aberta.verso ? 'Toque para fechar' : 'Toque para virar', U.W / 2, ALT + 22 + h, COR.cremeC, { alinha: 'c' });
        }
      },
      toque(tipo, x, y) {
        if (tipo !== 'down') return;
        if (aberta) { if (!aberta.verso && aberta.k >= 1) { aberta.verso = true; MG.SOM.virar(); } else if (aberta.k >= 1) { aberta = null; MG.SOM.tira(); } return; }
        const G = grade();
        grupos.forEach((gr, j) => gr.itens.forEach((it, i) => {
          const [ix, iy] = pos(j, i);
          if (!dentro(x, y, [ix, iy, G.tam, G.tam + 12])) return;
          if (o.colecao.tem(it.id)) { aberta = { it, k: 0, verso: false }; MG.SOM.virar(); }
          else { MG.flutua(o.falta ? o.falta(it) : 'Ainda não achou!', ix + G.tam / 2, iy, COR.vermelhoE); MG.SOM.erro(); }
        }));
      },
    };
  };

  /* ================================================================ o PAINEL HTML desenhado em pixel */
  /* Para os minigames que montam o painel de tarefa em HTML (botões com onclick, caixas de marcar, listas):
     o HTML continua existindo (escondido) e continua sendo a "verdade" — os mesmos cliques e handlers de sempre —,
     mas é DESENHADO aqui, no canvas, com a fonte, as caixas e os botões do padrão. Um toque num botão desenhado
     chama el.click(); numa caixa de marcar, troca el.checked e avisa com 'change'; no resumo de um <details>, abre.
     const p = MG.PainelHTML(raiz); p.draw(g, x, y, w, h, t); p.toque(tipo, x, y) → true se usou; p.roda(dy) */
  const SIMBOLOS = { '✓': '', '✔': '', '⚠': '!', '⚠️': '!', '→': '>', '←': '<', '–': '-', '—': '-', '“': '"', '”': '"', '‘': "'", '’': "'", '•': '·', '⏱': '', '🏆': '', '₂': '2', '³': '3', '²': '2' };
  MG.limpaTexto = (s) => String(s || '').replace(/\s+/g, ' ').replace(/./gu, (c) => (c in SIMBOLOS ? SIMBOLOS[c] : /[\p{L}\p{N} .,;:!?()/\-+=%×$…·'"ºª°<>&#*]/u.test(c) ? c : '')).replace(/\s+/g, ' ').trim();
  MG.PainelHTML = function (raiz) {
    let rolagem = 0, alturaConteudo = 0, regioes = [], down = null, arrasto = null, ultimaArea = [0, 0, 0, 0];
    const visivel = (el) => !(el.hidden || (el.style && el.style.display === 'none') || (el.hasAttribute && el.hasAttribute('data-mg-oculto')));
    // o texto de um elemento, com espaço entre as partes (<b>168 bpm</b><small>ref. ...</small> não grudam)
    function txt(el) {
      const out = [];
      (function anda(n) { for (const c of Array.from(n.childNodes)) { if (c.nodeType === 3) out.push(c.data); else if (c.nodeType === 1 && visivel(c) && c.tagName !== 'KBD') { const bloco = !/^(B|STRONG|I|EM|A|CODE)$/.test(c.tagName); if (bloco) out.push(' '); anda(c); if (bloco) out.push(' '); } } })(el);
      return MG.limpaTexto(out.join('')).replace(/ ([,.;:!?)])/g, '$1');
    }
    const ok = (el) => /(^|\s)is-(feita|ok|bom|aferido)(\s|$)/.test(el.className || '') || /✓/.test(el.textContent || '');
    // monta a lista de blocos (cada um sabe a própria altura para a largura w)
    function blocos(el, w, lista, nivel) {
      for (const n of Array.from(el.children)) {
        if (!visivel(n)) continue;
        const tag = n.tagName, cls = n.className || '';
        if (tag === 'DIV' && n.querySelector(':scope > input[type=range], :scope > div > input[type=range]') && !n.querySelector(':scope > h3, :scope > h4, :scope > p')) lista.push(blocoAjuste(n, w));
        else if (tag === 'TABLE') { const b = blocoTabela(n, w); if (b) lista.push(b); }
        else if (tag === 'BUTTON') lista.push(blocoBotao(n, w));
        else if (tag === 'H3' || tag === 'H4' || tag === 'H2') lista.push(blocoTexto(txt(n), w, COR.verdeE, 2));
        else if (tag === 'P' || (tag === 'SPAN' && /etapa|selo/.test(cls)) || tag === 'SMALL') {
          const cor = /is-ruim|falha/.test(cls) ? COR.vermelhoE : /is-bom/.test(cls) ? COR.verdeE : /obs|etapa/.test(cls) ? COR.cinzaE : /selo/.test(cls) ? COR.azulE : COR.tinta;
          if (n.querySelector('button, input')) blocos(n, w, lista, nivel + 1); else lista.push(blocoTexto(txt(n), w, cor, 2));
        }
        else if (tag === 'UL' || tag === 'OL') Array.from(n.children).filter(visivel).forEach((li, i) => lista.push(li.querySelector('button, input') ? blocoLinhaControle(li, w) : blocoItem(li, w, tag === 'OL' ? (i + 1) + '.' : '·')));
        else if (tag === 'DETAILS') {
          const sm = n.querySelector('summary');
          lista.push(blocoResumo(n, sm ? txt(sm) : 'Mais', w));
          if (n.open) { const caixa = []; for (const c of Array.from(n.children)) if (c.tagName !== 'SUMMARY' && visivel(c)) { if (c.tagName === 'TABLE') { const tb = blocoTabela(c, w - 6); if (tb) caixa.push(tb); } else if (c.children.length) blocos(c, w - 6, caixa, nivel + 1); else caixa.push(blocoTexto(txt(c), w - 6, COR.cinzaE, 1)); } caixa.forEach((b) => { b.recuo = 6; lista.push(b); }); }
        }
        else if (tag === 'LABEL' && n.querySelector('input')) lista.push(blocoCheck(n.querySelector('input'), txt(n), w));
        else if (tag === 'INPUT' && n.type === 'checkbox') lista.push(blocoCheck(n, '', w));
        else if (tag === 'DL') for (const d of Array.from(n.querySelectorAll('div'))) { const dt = d.querySelector('dt'), dd = d.querySelector('dd'); lista.push(blocoTexto((dt ? txt(dt) + ': ' : '') + (dd ? txt(dd) : ''), w, COR.tinta, 1)); }
        else if (n.querySelector && n.querySelector('.vet__barra, [data-barra]') && !n.querySelector('button')) lista.push(blocoBarra(n, w));
        else if (n.children.length) blocos(n, w, lista, nivel + 1);
        else if (txt(n)) lista.push(blocoTexto(txt(n), w, /obs/.test(cls) ? COR.cinzaE : COR.tinta, 2));
      }
      return lista;
    }
    // uma TABELA de verdade: colunas alinhadas (largura pelo texto mais comprido de cada uma), o cabeçalho em
    // cinza com uma linha embaixo, e cada célula quebrando dentro da própria coluna
    function blocoTabela(tab, w) {
      const linhas = Array.from(tab.querySelectorAll('tr')).filter(visivel).map((tr) => ({ cab: !!(tr.parentElement && tr.parentElement.tagName === 'THEAD') || Array.from(tr.children).every((c) => c.tagName === 'TH'), eu: /is-eu/.test(tr.className), cel: Array.from(tr.children).map((c) => ({ t: txt(c), cls: c.className || '' })) }));
      if (!linhas.length) return null;
      const n = Math.max.apply(null, linhas.map((l) => l.cel.length)), gap = 6;
      const nat = []; for (let i = 0; i < n; i++) nat.push(Math.max(12, ...linhas.map((l) => (l.cel[i] ? larg(l.cel[i].t, 1) : 0))));
      const livre = w - gap * (n - 1), soma = nat.reduce((a, b) => a + b, 0);
      let cols = nat.slice();
      if (soma > livre) {
        // cada coluna cabe pelo menos a sua palavra mais longa; o que sobra vai para quem tem mais texto
        const minW = []; for (let i = 0; i < n; i++) minW.push(Math.max(12, ...linhas.map((l) => (l.cel[i] ? Math.max(0, ...l.cel[i].t.split(' ').map((p) => larg(p, 1))) : 0))));
        const sobra = Math.max(0, livre - minW.reduce((a, b) => a + b, 0)), extra = nat.map((v, i) => v - minW[i]), somaE = extra.reduce((a, b) => a + b, 0) || 1;
        cols = minW.map((v, i) => v + Math.floor((sobra * extra[i]) / somaE));
      }
      const rows = linhas.map((l) => { const ls = l.cel.map((c, i) => MG.quebra(c.t, cols[i] || 20, 1)); return { cab: l.cab, eu: l.eu, cel: l.cel, ls, h: Math.max(1, ...ls.map((x) => x.length)) * 10 + 3 }; });
      return { tipo: 'tabela', cols, gap, rows, h: rows.reduce((a, r) => a + r.h, 0) + 2 };
    }
    function blocoTexto(s, w, cor, apos) { const ls = s ? MG.quebra(s, w, 1) : []; return { tipo: 'texto', ls, cor, h: ls.length ? ls.length * 10 + (apos || 0) : 0 }; }
    function blocoItem(li, w, marca) {
      const feito = /is-feita|is-ok/.test(li.className), atual = /is-atual/.test(li.className), pen = /is-pen/.test(li.className);
      const ls = MG.quebra(txt(li), w - 10, 1);
      return { tipo: 'item', ls, marca: feito ? 'ok' : atual ? '>' : marca, cor: feito ? COR.verdeE : pen ? COR.vermelhoE : atual ? COR.tinta : '#4d4256', forte: atual, h: ls.length * 10 + 2 };
    }
    function linhasBotao(el) {
      const tit = [], sub = [];
      let chip = null;
      for (const c of Array.from(el.childNodes)) {
        if (c.nodeType === 3) { const s = MG.limpaTexto(c.textContent); if (s) tit.push(s); continue; }
        if (c.nodeType !== 1 || !visivel(c)) continue;
        if (c.tagName === 'I' && c.style && c.style.background) { chip = c.style.background; continue; }
        if (c.tagName === 'KBD') continue;
        if (c.tagName === 'B' || c.tagName === 'STRONG') tit.push(txt(c));
        else if (c.tagName === 'SPAN' && c.children.length) for (const cc of Array.from(c.children)) { const s = txt(cc); if (s) (cc.tagName === 'B' ? tit : sub).push(s); }
        else { const s = txt(c); if (s) (tit.length ? sub : tit).push(s); }
      }
      return { tit: tit.join(' '), sub, chip };
    }
    function blocoBotao(el, w) {
      const { tit, sub, chip } = linhasBotao(el), tx = chip ? 14 : 6;
      const lt = MG.quebra(tit, w - tx - 6, 1), ls = sub.reduce((a, s) => a.concat(MG.quebra(s, w - tx - 6, 1)), []);
      return { tipo: 'botao', el, lt, ls, chip, h: 8 + lt.length * 10 + ls.length * 9 + 4 };
    }
    function blocoLinhaControle(li, w) {
      const ctrl = li.querySelector('button, input'), partes = [];
      for (const c of Array.from(li.children)) { if (c.contains(ctrl) || c === ctrl) continue; const s = txt(c); if (s) partes.push(s); }
      const ls = partes.reduce((a, s, i) => a.concat(MG.quebra(s, w - (i ? 4 : 68), 1)), []);
      return { tipo: 'linhaCtrl', li, ctrl, ls, rot: ctrl.tagName === 'INPUT' ? MG.limpaTexto(ctrl.closest('label') ? ctrl.closest('label').textContent : '') || 'Marcar' : txt(ctrl), h: Math.max(16, ls.length * 10 + 4) + 2, feito: ok(li) };
    }
    // uma linha de ajuste: [−] [deslizante] [+] [valor]
    function blocoAjuste(div, w) {
      const r = div.querySelector('input[type=range]'), bts = Array.from(div.querySelectorAll('button')), campo = div.querySelector('input[type=text], input:not([type])'), un = div.querySelector('label span');
      return { tipo: 'ajuste', range: r, menos: bts[0] || null, mais: bts[1] || null, valor: campo ? campo.value + (un ? ' ' + txt(un) : '') : r.value, h: 18 };
    }
    function blocoCheck(input, rot, w) { const ls = MG.quebra(rot || 'Marcar', w - 16, 1); return { tipo: 'check', el: input, ls, h: ls.length * 10 + 4 }; }
    function blocoResumo(det, s, w) { const ls = MG.quebra((det.open ? '- ' : '+ ') + s, w - 8, 1); return { tipo: 'resumo', el: det, ls, h: ls.length * 10 + 6 }; }
    function blocoBarra(div, w) {
      const rot = div.querySelector('span'), val = div.querySelector('b'), i = div.querySelector('.vet__barra i, [data-barra] i');
      const pct = i && i.style.width ? parseFloat(i.style.width) || 0 : 0;
      return { tipo: 'barra', rot: rot ? txt(rot) : '', val: val ? txt(val) : '', pct, h: 22 };
    }
    // desenha no retângulo (x, y, w, h), rolando se não couber
    function draw(g, x, y, w, h, t) {
      ultimaArea = [x, y, w, h];
      const lista = blocos(raiz, w - 4, [], 0);
      alturaConteudo = lista.reduce((a, b) => a + b.h + 3, 0);
      rolagem = clamp(rolagem, 0, Math.max(0, alturaConteudo - h));
      regioes = [];
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      let yy = y - rolagem;
      for (const b of lista) {
        const bx = x + (b.recuo || 0), bw = w - 4 - (b.recuo || 0);
        if (yy + b.h >= y - 2 && yy <= y + h) desenhaBloco(g, b, bx, yy, bw, t);
        yy += b.h + 3;
      }
      g.restore();
      // a barrinha de rolagem
      if (alturaConteudo > h) { const k = h / alturaConteudo, by = y + (rolagem / alturaConteudo) * h; R(g, x + w - 2, y, 2, h, 'rgba(0,0,0,0.12)'); R(g, x + w - 2, by, 2, Math.max(8, h * k), COR.cinzaE); }
    }
    function desenhaBloco(g, b, x, y, w, t) {
      if (b.tipo === 'texto') { b.ls.forEach((l, i) => escreve(g, l, x, y + i * 10, b.cor)); return; }
      if (b.tipo === 'tabela') {
        let yy = y;
        b.rows.forEach((r, k) => {
          if (!r.cab && k % 2 === 0) R(g, x, yy - 1, w, r.h, 'rgba(0,0,0,0.04)');
          let xx = x;
          r.ls.forEach((ls, i) => {
            const cls = r.cel[i].cls, cor = r.cab ? COR.cinzaE : /is-ruim|is-pen/.test(cls) ? COR.vermelhoE : /is-ok/.test(cls) ? COR.verdeE : r.eu ? COR.azulE : COR.tinta;
            ls.forEach((l, j) => escreve(g, l, xx, yy + 1 + j * 10, cor));
            xx += (b.cols[i] || 20) + b.gap;
          });
          yy += r.h;
          if (r.cab) R(g, x, yy - 2, w, 1, COR.cremeE);
        });
        return;
      }
      if (b.tipo === 'item') {
        if (b.marca === 'ok') { R(g, x + 1, y + 4, 2, 2, COR.verdeE); R(g, x + 3, y + 5, 2, 2, COR.verdeE); R(g, x + 5, y + 2, 1, 3, COR.verdeE); }
        else if (b.marca === '>') { for (let i = 0; i < 4; i++) R(g, x + 1 + i, y + 1 + i, 1, 7 - 2 * i, COR.amareloE); }
        else escreve(g, b.marca, x, y, b.cor);
        b.ls.forEach((l, i) => escreve(g, l, x + 10, y + i * 10, b.cor));
        if (b.forte) R(g, x + 10, y + b.ls.length * 10 - 1, Math.min(w - 10, larg(b.ls[0], 1)), 1, COR.amarelo);
        return;
      }
      if (b.tipo === 'botao') {
        const el = b.el, des = el.disabled, prim = el.hasAttribute('data-primario') && !des, sel = /is-on|is-ativa/.test(el.className) || el.getAttribute('aria-pressed') === 'true', feita = /is-feita/.test(el.className);
        const ap = down && down.el === el ? 1 : 0;
        MG.caixa(g, x, y + ap, w, b.h - ap, des ? (feita ? COR.verdeC : '#cfc6b6') : prim ? COR.amarelo : sel ? COR.verdeC : COR.creme, { sombra: !ap });
        if (prim) { const a = 0.25 + 0.25 * Math.sin(t * 5); g.globalAlpha = a; MG.caixa(g, x - 2, y - 2, w + 4, b.h + 4, 'rgba(255,255,255,0)', { borda: COR.branco, sombra: false, luz: 'rgba(0,0,0,0)', escuro: 'rgba(0,0,0,0)' }); g.globalAlpha = 1; }
        const tx = x + (b.chip ? 14 : 6);
        if (b.chip) { R(g, x + 5, y + 6 + ap, 6, 6, COR.contorno); R(g, x + 6, y + 7 + ap, 4, 4, b.chip); }
        b.lt.forEach((l, i) => escreve(g, l, tx, y + 5 + ap + i * 10, des && !feita ? COR.cinzaE : COR.tinta));
        b.ls.forEach((l, i) => escreve(g, l, tx, y + 5 + ap + b.lt.length * 10 + i * 9, COR.cinzaE));
        regioes.push({ r: [x, y, w, b.h], tipo: 'click', el });
        return;
      }
      if (b.tipo === 'linhaCtrl') {
        R(g, x, y, w, b.h - 2, b.feito ? 'rgba(63,174,90,0.12)' : 'rgba(0,0,0,0.05)');
        b.ls.forEach((l, i) => escreve(g, l, x + 3, y + 3 + i * 10, i ? COR.cinzaE : COR.tinta));
        const c = b.ctrl, cw = 62, cx = x + w - cw - 1, cy = y + 1;
        if (c.tagName === 'INPUT') { caixinha(g, cx + 2, cy + 2, c.checked); escreve(g, MG.cabe(b.rot, cw - 14), cx + 14, cy + 4, COR.tinta); regioes.push({ r: [cx, cy, cw, 14], tipo: 'check', el: c }); }
        else { const ap = down && down.el === c ? 1 : 0; MG.caixa(g, cx, cy + ap, cw, 14 - ap, c.disabled ? '#cfc6b6' : COR.amarelo, { sombra: !ap }); escreve(g, MG.cabe(b.rot, cw - 6), cx + cw / 2, cy + 3 + ap, COR.tinta, { alinha: 'c' }); regioes.push({ r: [cx, cy, cw, 14], tipo: 'click', el: c }); }
        return;
      }
      if (b.tipo === 'ajuste') {
        const vw = Math.max(36, larg(b.valor, 1) + 8), bw = 16, sx = x + (b.menos ? bw + 3 : 0), sw = w - vw - 4 - (b.menos ? bw + 3 : 0) - (b.mais ? bw + 3 : 0);
        const botao = (el, bx, rot) => { const ap = down && down.el === el ? 1 : 0; MG.caixa(g, bx, y + ap, bw, 16 - ap, COR.amarelo, { sombra: !ap }); escreve(g, rot, bx + bw / 2, y + 4 + ap, COR.tinta, { alinha: 'c' }); regioes.push({ r: [bx, y, bw, 16], tipo: 'click', el }); };
        if (b.menos) botao(b.menos, x, '-');
        const mn = +b.range.min || 0, mx = +b.range.max || 100, k = clamp(((+b.range.value) - mn) / ((mx - mn) || 1), 0, 1), hx = Math.round(sx + 3 + k * (sw - 6));
        R(g, sx, y + 6, sw, 5, COR.contorno); R(g, sx + 1, y + 7, sw - 2, 3, COR.cremeE); R(g, sx + 1, y + 7, hx - sx - 1, 3, COR.verde);
        R(g, hx - 3, y + 2, 7, 13, COR.contorno); R(g, hx - 2, y + 3, 5, 11, COR.amarelo); R(g, hx - 2, y + 3, 5, 2, COR.branco);
        regioes.push({ r: [sx - 2, y, sw + 4, 16], tipo: 'range', el: b.range, x0: sx + 3, w0: sw - 6 });
        if (b.mais) botao(b.mais, sx + sw + 3, '+');
        MG.caixa(g, x + w - vw, y, vw, 16, COR.cremeC, { sombra: false }); escreve(g, MG.cabe(b.valor, vw - 4), x + w - vw / 2, y + 4, COR.tinta, { alinha: 'c' });
        return;
      }
      if (b.tipo === 'check') { caixinha(g, x + 1, y + 1, b.el.checked); b.ls.forEach((l, i) => escreve(g, l, x + 14, y + 2 + i * 10, COR.tinta)); regioes.push({ r: [x, y, w, b.h], tipo: 'check', el: b.el }); return; }
      if (b.tipo === 'resumo') { MG.caixa(g, x, y, w, b.h, COR.cremeE, { sombra: false }); b.ls.forEach((l, i) => escreve(g, l, x + 4, y + 3 + i * 10, COR.tinta)); regioes.push({ r: [x, y, w, b.h], tipo: 'det', el: b.el }); return; }
      if (b.tipo === 'barra') {
        escreve(g, MG.cabe(b.rot, w - 30), x, y, COR.cinzaE); escreve(g, b.val, x + w, y, COR.tinta, { alinha: 'd' });
        R(g, x, y + 12, w, 6, COR.contorno); R(g, x + 1, y + 13, w - 2, 4, COR.cremeE); R(g, x + 1, y + 13, Math.round((w - 2) * clamp(b.pct / 100, 0, 1)), 4, COR.verde); R(g, x + 1, y + 13, Math.round((w - 2) * clamp(b.pct / 100, 0, 1)), 1, COR.verdeC);
      }
    }
    // o deslizante: valor pelo x do dedo, no passo do <input>, avisando com 'input' (como o navegador faria)
    function desliza(reg, px) {
      const el = reg.el, mn = +el.min || 0, mx = +el.max || 100, st = +el.step || 1;
      const v = clamp(Math.round((mn + clamp((px - reg.x0) / (reg.w0 || 1), 0, 1) * (mx - mn)) / st) * st, mn, mx);
      if (+el.value !== v) { el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true })); }
    }
    function caixinha(g, x, y, marcado) {
      R(g, x, y, 10, 10, COR.contorno); R(g, x + 1, y + 1, 8, 8, COR.cremeC);
      if (marcado) { R(g, x + 2, y + 5, 2, 2, COR.verdeE); R(g, x + 4, y + 6, 2, 2, COR.verdeE); R(g, x + 6, y + 2, 2, 4, COR.verdeE); }
    }
    function toque(tipo, px, py) {
      const [ax, ay, aw, ah] = ultimaArea, dentroArea = dentro(px, py, ultimaArea);
      if (tipo === 'down') {
        if (!dentroArea) return false;
        down = regioes.find((r) => dentro(px, py, r.r)) || null;
        arrasto = { y: py, r0: rolagem, moveu: false };
        if (down && down.tipo === 'range') { arrasto = null; desliza(down, px); }
        return true;
      }
      if (tipo === 'move') {
        if (down && down.tipo === 'range') { desliza(down, px); return true; }
        if (!arrasto) return false;
        if (Math.abs(py - arrasto.y) > 4) { arrasto.moveu = true; down = null; }
        if (arrasto.moveu) rolagem = clamp(arrasto.r0 + (arrasto.y - py), 0, Math.max(0, alturaConteudo - ah));
        return true;
      }
      if (tipo === 'up' || tipo === 'cancel') {
        const d = down; down = null;
        if (d && d.tipo === 'range') return true;
        const foi = !!arrasto; arrasto = null;
        if (tipo === 'up' && d && dentro(px, py, d.r)) {
          if (d.tipo === 'click') { if (!d.el.disabled) { MG.SOM.clique(); d.el.click(); } }
          else if (d.tipo === 'check') { d.el.checked = !d.el.checked; d.el.dispatchEvent(new Event('change', { bubbles: true })); MG.SOM.seleciona(); }
          else if (d.tipo === 'det') { d.el.open = !d.el.open; MG.SOM.seleciona(); }
        }
        return foi;
      }
      void ax; void ay; void aw;
      return false;
    }
    return {
      draw, toque,
      roda(dy) { const [, , , ah] = ultimaArea; rolagem = clamp(rolagem + dy * 0.4, 0, Math.max(0, alturaConteudo - ah)); return true; },
      topo() { rolagem = 0; },
      // o botão principal visível (para o Enter)
      principal() { const b = raiz.querySelector('[data-primario]:not([disabled])'); return b && visivel(b) ? b : null; },
    };
  };

  /* ================================================================ TELA PRONTA: o RANKING (abas, tabela) */
  // o: { titulo, abas: [{ id, nome, desc, carregar() → Promise<[{ id, apelido, pontos, tempo }]> }], aba, voltar(), fmtTempo(s) }
  MG.telaRanking = function (o) {
    let linhas = null, erro = false, versao = 0, aba = o.aba || o.abas[0].id;
    const carregar = (id) => {
      const v = ++versao; linhas = null; erro = false; aba = id;
      Promise.resolve().then(() => o.abas.find((a) => a.id === id).carregar()).then((l) => { if (v === versao) linhas = l || []; }).catch(() => { if (v === versao) erro = true; });
    };
    carregar(aba);
    const bts = o.abas.length > 1 ? o.abas.map((a, i) => new Botao({ rotulo: a.nome, r: () => [6 + i * 96, ALT + 6, 92, 18], acao: () => carregar(a.id) })) : [];
    const voltar = new Botao({ rotulo: o.rotuloVoltar || 'Voltar', icone: 'voltar', cor: COR.amarelo, principal: true, r: () => [6, U.H - 28, 130, 22], acao: () => o.voltar && o.voltar() });
    const fmtT = o.fmtTempo || ((t) => (Math.round(t * 10) / 10).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' s');
    return {
      titulo: o.titulo, botoes: bts.concat([voltar]),
      update() { bts.forEach((b, i) => { b.cor = o.abas[i].id === aba ? COR.amarelo : COR.creme; }); },
      draw(g, t) {
        MG.fundoFesta(g, t * 0.4, U.W, U.H);
        const x = 6, y = ALT + (bts.length ? 30 : 8), w = U.W - 12, h = U.H - y - 34;
        MG.caixa(g, x, y, w, h, COR.creme);
        const a = o.abas.find((q) => q.id === aba);
        if (a && a.desc) escreve(g, MG.cabe(a.desc, w - 16), x + 8, y + 6, COR.cinzaE);
        if (erro) { escreve(g, 'Não foi possível carregar o ranking.', x + 8, y + 24, COR.vermelhoE); return; }
        if (!linhas) { escreve(g, 'Carregando…', x + 8, y + 24, COR.tinta); return; }
        if (!linhas.length) { escreve(g, 'Ninguém no ranking ainda. Seja o primeiro!', x + 8, y + 24, COR.tinta); return; }
        const eu = DL.Perfil && DL.Perfil.atual() ? DL.Perfil.atual().id : null, max = Math.floor((h - 34) / 11);
        let pos = 0;
        const com = linhas.map((l, i) => { const ant = linhas[i - 1]; if (!ant || ant.pontos !== l.pontos || ant.tempo !== l.tempo) pos = i + 1; return Object.assign({ pos }, l); });
        let vis = com.slice(0, max);
        const minha = com.find((l) => l.id === eu);
        if (minha && !vis.includes(minha)) vis = vis.slice(0, max - 1).concat([minha]);
        escreve(g, '#', x + 8, y + 20, COR.cinzaE); escreve(g, 'Jogador', x + 34, y + 20, COR.cinzaE); escreve(g, 'Pontos', x + w - 74, y + 20, COR.cinzaE, { alinha: 'd' }); escreve(g, 'Tempo', x + w - 8, y + 20, COR.cinzaE, { alinha: 'd' });
        vis.forEach((l, i) => {
          const yy = y + 33 + i * 11, meu = l.id === eu;
          if (meu) R(g, x + 4, yy - 2, w - 8, 11, 'rgba(255,210,58,0.35)');
          escreve(g, l.pos + 'º', x + 8, yy, COR.tinta); escreve(g, MG.cabe(MG.limpaTexto(l.apelido) + (meu ? ' (você)' : ''), w - 160), x + 34, yy, COR.tinta);
          escreve(g, String(l.pontos), x + w - 74, yy, COR.verdeE, { alinha: 'd' }); escreve(g, l.tempo == null ? '-' : fmtT(l.tempo), x + w - 8, yy, COR.tinta, { alinha: 'd' });
        });
        if (DL.Ranking && DL.Ranking.modo && DL.Ranking.modo() === 'local') escreve(g, 'Modo demonstração: ranking deste aparelho.', x + w - 8, y + h - 14, COR.cinzaE, { alinha: 'd' });
      },
    };
  };

  /* ================================================================ o CRONÔMETRO (o mesmo para todos) */
  // performance.now: o relógio do jogo, que o jogador não muda mexendo no relógio do aparelho
  MG.Crono = function () {
    const c = { acum: 0, desde: null, iniciado: false };
    return {
      inicia() { if (!c.iniciado) { c.iniciado = true; c.desde = performance.now(); } },
      pausa() { if (c.desde != null) { c.acum += performance.now() - c.desde; c.desde = null; } },
      continua() { if (c.iniciado && c.desde == null) c.desde = performance.now(); },
      ms: () => c.acum + (c.desde != null ? performance.now() - c.desde : 0),
      zera() { c.acum = 0; c.desde = null; c.iniciado = false; },
    };
  };
  MG.minSeg = (ms) => { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
})();
