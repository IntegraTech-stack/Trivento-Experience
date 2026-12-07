/* Trivento Experience — BIOMEDICINA · o MOLDE dos minigames (DL.Bio).

   Os dois minigames de Biomedicina ("EMERGÊNCIA!" na rua e "CAÇA NO MICROSCÓPIO" na Sala 3) usam esta base:
     a janela     um painel por cima do jogo (game.locked = true): o jogador fica parado exatamente onde estava
                  e "Sair" / "Voltar ao jogo" / Esc devolvem o controle
     a tela       um canvas de pixel art ampliado em escala inteira (pixels nítidos). O tamanho lógico (Bio.W × Bio.H)
                  se adapta: deitado (monitor, celular deitado) ou em pé (celular em pé). As telas se desenham a partir de W e H.
     o laço       requestAnimationFrame, dt limitado; troca de tela com fade (Bio.ir)
     o toque      pointer events (mouse, dedo, caneta): Bio.toque(tipo, x, y) em coordenadas do canvas

   Uma TELA é um objeto { titulo, pontos?, entrar(), sair(), update(dt), draw(g, t), toque(tipo, x, y), botoes: [Botao] }.

   Componentes (todos aqui):
     Bio.Botao          botão grande de pixel art (normal / apertado / desligado)
     Bio.cartao(...)    o "Cartão técnico": título + até 2 frases + "Entendi" (sobe animado; bloqueia o resto)
     Bio.dica(x, y)     a "Dica de toque": mãozinha animada mostrando onde tocar (some no primeiro toque)
     Bio.CartaoAcao     cartão com ícone + nome curto; estados normal, certo (verde ✓) e errado (vermelho ✗ tremendo)
     Bio.Arrastavel     arrastar e soltar (mouse e toque); volta suave ao lugar se soltar errado
     Bio.BarraSaude     barra de saúde que enche/esvazia suave, do vermelho ao verde
     Bio.pontos         o marcador de pontos (com "+100" flutuando)
     Bio.estoura(...)   partículas de pixel; Bio.flutua(...) texto subindo; Bio.banner(...) faixa grande; Bio.tremer()
     Bio.telaResultado  pontos + 1 a 3 estrelas + item do álbum + "Jogar de novo" e "Voltar ao jogo"
     Bio.salvo          o salvamento (localStorage dentro de try/catch; o jogo não tem coleção própria) */
(function () {
  'use strict';
  const DL = window.DL;
  const Bio = (DL.Bio = DL.Bio || {});

  /* ================================================================ paleta e utilidades */
  const COR = (Bio.COR = {
    contorno: '#1b1422', tinta: '#2b2231', creme: '#f6ecd2', cremeE: '#e0cfa6', cremeC: '#fffaf0',
    verde: '#3fae5a', verdeE: '#257a3b', verdeC: '#9ee6a6', vermelho: '#d8433b', vermelhoE: '#97231e', vermelhoC: '#ff9a8a',
    amarelo: '#ffd23a', amareloE: '#c99a12', azul: '#3d7fd6', azulE: '#24508f', azulC: '#9cc6ff', roxo: '#7b4bc4', roxoC: '#c8a8f5',
    cinza: '#8a8f99', cinzaE: '#4d5160', cinzaC: '#c9ccd3', branco: '#ffffff', fundo: '#120e18', rosa: '#e86a8a', laranja: '#f0832a',
  });
  const clamp = (Bio.clamp = (v, a, b) => (v < a ? a : v > b ? b : v));
  const lerp = (Bio.lerp = (a, b, k) => a + (b - a) * k);
  Bio.suave = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  Bio.saidaVolta = (k) => { const c = 1.7; k = clamp(k, 0, 1) - 1; return 1 + k * k * ((c + 1) * k + c); }; // passa um pouco e volta
  const R = (Bio.R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); });
  const dentro = (Bio.dentro = (x, y, r) => r && x >= r[0] && y >= r[1] && x < r[0] + r[2] && y < r[1] + r[3]);
  Bio.embaralha = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = b[i]; b[i] = b[j]; b[j] = t; } return b; };
  const mk = (Bio.mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; });

  // contorno escuro de 1 px em volta de tudo o que não é transparente (o mesmo jeito dos bonecos do jogo)
  Bio.contorno = function (c, cor) {
    const w = c.width, h = c.height, o = mk(w + 2, h + 2), g = o.getContext('2d');
    g.drawImage(c, 1, 1);
    const d = g.getImageData(0, 0, w + 2, h + 2), p = d.data, a = new Uint8Array((w + 2) * (h + 2));
    for (let i = 0; i < a.length; i++) a[i] = p[i * 4 + 3] > 40 ? 1 : 0;
    const [r, gg, b] = hex(cor || COR.contorno);
    for (let y = 0; y < h + 2; y++) for (let x = 0; x < w + 2; x++) {
      const i = y * (w + 2) + x;
      if (a[i]) continue;
      if ((x > 0 && a[i - 1]) || (x < w + 1 && a[i + 1]) || (y > 0 && a[i - w - 2]) || (y < h + 1 && a[i + w + 2])) { p[i * 4] = r; p[i * 4 + 1] = gg; p[i * 4 + 2] = b; p[i * 4 + 3] = 255; }
    }
    g.putImageData(d, 0, 0);
    return o;
  };
  function hex(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  Bio.hex = hex;
  // sprites prontos (desenhados uma vez, guardados pela chave)
  const SPR = new Map();
  Bio.spr = function (chave, w, h, fazer, contorno) {
    let c = SPR.get(chave);
    if (c) return c;
    c = mk(w, h);
    fazer(c.getContext('2d'), w, h);
    if (contorno) c = Bio.contorno(c, contorno === true ? COR.contorno : contorno);
    SPR.set(chave, c);
    return c;
  };
  // um desenho a partir de linhas de texto: cada letra é uma cor da paleta ('.' = vazio)
  Bio.mapa = function (g, linhas, x, y, pal, esc) {
    const k = esc || 1;
    for (let j = 0; j < linhas.length; j++) {
      const l = linhas[j];
      for (let i = 0; i < l.length; i++) { const c = pal[l[i]]; if (c) R(g, x + i * k, y + j * k, k, k, c); }
    }
  };

  /* ================================================================ a fonte de pixels (5 × 7, com acentos) */
  // a mesma fonte do painel do aeroporto (maps/aeroporto-mapa.js, DL.MapaBrasil.fonte)
  const fonte = () => DL.MapaBrasil && DL.MapaBrasil.fonte;
  Bio.LINHA = 11; // altura de uma linha de texto em esc 1 (7 + 3 do acento + 1)
  Bio.larg = (s, esc) => { const f = fonte(); return (f ? f.largura(s, 1) : String(s).length * 6 - 1) * (esc || 1); };
  // escreve com o TOPO das letras em y (os acentos sobem 3 px acima). o: { esc, alinha: 'c' | 'd', sombra, contorno }
  Bio.escreve = function (g, s, x, y, cor, o) {
    o = o || {};
    const esc = o.esc || 1, f = fonte(), w = Bio.larg(s, esc);
    let x0 = o.alinha === 'c' ? x - Math.floor(w / 2) : o.alinha === 'd' ? x - w : x;
    x0 = Math.round(x0); y = Math.round(y);
    const um = (xx, yy, c) => {
      if (!f) { g.fillStyle = c; g.font = (8 * esc) + 'px monospace'; g.textBaseline = 'top'; g.fillText(s, xx, yy); return; }
      g.save(); g.translate(xx, yy); if (esc !== 1) g.scale(esc, esc); textoFonte(f, g, s, c); g.restore();
    };
    if (o.contorno) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) um(x0 + dx * esc, y + dy * esc, o.contorno);
    else if (o.sombra) um(x0 + esc, y + esc, o.sombra);
    um(x0, y, cor);
    return w;
  };
  // a fonte do aeroporto não tem '+', '=', '%' nem '…': esses são desenhados aqui (o resto vai direto para a fonte)
  function textoFonte(f, g, s, c) {
    s = String(s);
    if (!/[+…=%×]/.test(s)) { f.texto(g, s, 0, 0, c, 1); return; }
    let x = 0;
    for (const ch of s) {
      if (ch === '+') { g.fillStyle = c; g.fillRect(x, 3, 5, 1); g.fillRect(x + 2, 1, 1, 5); }
      else if (ch === '…') { g.fillStyle = c; g.fillRect(x, 6, 1, 1); g.fillRect(x + 2, 6, 1, 1); g.fillRect(x + 4, 6, 1, 1); }
      else if (ch === '×') { g.fillStyle = c; for (let i = 0; i < 5; i++) { g.fillRect(x + i, 1 + i, 1, 1); g.fillRect(x + 4 - i, 1 + i, 1, 1); } }
      else if (ch === '=') { g.fillStyle = c; g.fillRect(x, 2, 5, 1); g.fillRect(x, 4, 5, 1); }
      else if (ch === '%') { g.fillStyle = c; g.fillRect(x, 0, 2, 2); g.fillRect(x + 3, 5, 2, 2); for (let i = 0; i < 5; i++) g.fillRect(x + 4 - i, 1 + i, 1, 1); }
      else f.texto(g, ch, x, 0, c, 1);
      x += 6;
    }
  }
  // quebra um texto em linhas que cabem em maxW
  Bio.quebra = function (s, maxW, esc) {
    const out = [];
    for (const par of String(s).split('\n')) {
      let linha = '';
      for (const p0 of par.split(' ')) {
        // palavra com hífen que não cabe sozinha: quebra depois do hífen (Anti-|crotálico)
        const partes = Bio.larg(p0, esc) > maxW && p0.indexOf('-') > 0 ? p0.replace(/-/g, '-\u0000').split('\u0000') : [p0];
        partes.forEach((p, k) => {
          const junta = k > 0 ? '' : ' ';
          const t = linha ? linha + junta + p : p;
          if (Bio.larg(t, esc) <= maxW || !linha) linha = t;
          else { out.push(linha); linha = p; }
        });
      }
      out.push(linha);
    }
    return out;
  };
  Bio.paragrafo = function (g, s, x, y, maxW, cor, o) {
    o = o || {};
    const esc = o.esc || 1, lh = (o.lh || Bio.LINHA) * esc, linhas = Bio.quebra(s, maxW, esc);
    linhas.forEach((l, i) => Bio.escreve(g, l, o.alinha === 'c' ? x + maxW / 2 : x, y + i * lh, cor, { esc, alinha: o.alinha, sombra: o.sombra, contorno: o.contorno }));
    return linhas.length * lh;
  };

  /* ================================================================ moldura de pixel art (caixas, botões, cartões) */
  // caixa com borda escura grossa (2 px), cantos recortados, luz em cima e sombra embaixo
  Bio.caixa = function (g, x, y, w, h, fundo, o) {
    o = o || {};
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    const b = o.borda || COR.contorno;
    if (o.sombra !== false) { R(g, x + 2, y + h, w - 2, 2, 'rgba(0,0,0,0.35)'); R(g, x + w, y + 2, 2, h - 1, 'rgba(0,0,0,0.35)'); }
    R(g, x + 2, y, w - 4, h, b); R(g, x, y + 2, w, h - 4, b); R(g, x + 1, y + 1, w - 2, h - 2, b);
    R(g, x + 2, y + 2, w - 4, h - 4, fundo);
    R(g, x + 2, y + 2, w - 4, 1, o.luz || 'rgba(255,255,255,0.35)');
    R(g, x + 2, y + h - 3, w - 4, 1, o.escuro || 'rgba(0,0,0,0.18)');
  };

  /* ================================================================ BOTÃO */
  // r() devolve [x, y, w, h] (calculado a cada quadro: muda com o tamanho da tela)
  class Botao {
    constructor(o) { Object.assign(this, { cor: COR.amarelo, corTexto: COR.tinta, ativo: true, visivel: true, apertado: false, esc: 1 }, o); }
    rect() { return typeof this.r === 'function' ? this.r() : this.r; }
    draw(g, t) {
      if (!this.visivel) return;
      const [x, y, w, h] = this.rect(), d = this.apertado ? 1 : 0, cor = this.ativo ? this.cor : COR.cinza;
      Bio.caixa(g, x, y + d, w, h - d, cor, { sombra: !this.apertado });
      if (this.pulsa && this.ativo) { const a = 0.25 + 0.25 * Math.sin(t * 5); g.globalAlpha = a; Bio.caixa(g, x - 2, y - 2 + d, w + 4, h + 4 - d, 'rgba(255,255,255,0)', { borda: COR.branco, sombra: false, luz: 'rgba(0,0,0,0)', escuro: 'rgba(0,0,0,0)' }); g.globalAlpha = 1; }
      let tx = x + w / 2, iw = 0;
      if (this.icone && Bio.Arte && Bio.Arte.icone) { iw = 13; tx += 7; }
      const lw = Bio.larg(this.rotulo, this.esc);
      if (iw) Bio.Arte.icone(g, this.icone, Math.round(tx - lw / 2 - 14), Math.round(y + d + h / 2 - 6));
      Bio.escreve(g, this.rotulo, tx, y + d + Math.round(h / 2 - 3.5 * this.esc) + (this.esc > 1 ? 1 : 0), this.ativo ? this.corTexto : COR.cinzaE, { esc: this.esc, alinha: 'c' });
    }
    acerta(x, y) { return this.visivel && this.ativo && dentro(x, y, this.rect()); }
  }
  Bio.Botao = Botao;
  // o botão "Sair" do canto (sempre à vista) e o tamanho dele
  Bio.ALT_BARRA = 18;

  /* ================================================================ CARTÃO DE AÇÃO */
  // { nome, icone, certo, feedback }; estado: 'normal' | 'certo' | 'errado'
  class CartaoAcao {
    constructor(o) { Object.assign(this, { estado: 'normal', treme: 0, brilho: 0, aparece: 0 }, o); }
    marca(estado) { this.estado = estado; if (estado === 'errado') this.treme = 0.5; else this.brilho = 0.6; }
    update(dt) { this.treme = Math.max(0, this.treme - dt); this.brilho = Math.max(0, this.brilho - dt); this.aparece = Math.min(1, this.aparece + dt * 3); }
    draw(g, x, y, w, h, t) {
      const k = Bio.saidaVolta(this.aparece);
      if (k <= 0.01) return;
      const dx = this.treme > 0 ? Math.round(Math.sin(this.treme * 60) * 3 * (this.treme / 0.5)) : 0;
      const cw = Math.round(w * k), ch = Math.round(h * k);
      x = Math.round(x + (w - cw) / 2 + dx); y = Math.round(y + (h - ch) / 2); w = cw; h = ch;
      const fundo = this.estado === 'certo' ? COR.verdeC : this.estado === 'errado' ? COR.vermelhoC : COR.creme;
      const borda = this.estado === 'certo' ? COR.verdeE : this.estado === 'errado' ? COR.vermelhoE : COR.contorno;
      Bio.caixa(g, x, y, w, h, fundo, { borda, sombra: !this.apertado });
      if (k < 0.9) return;
      // ícone em cima, nome embaixo (quebrado em linhas)
      const linhas = Bio.quebra(this.nome, w - 8, 1), lh = 9, y0 = y + h - 5 - linhas.length * lh;
      const ie = (y0 - y - 6) >= 40 && w >= 60 ? 3 : 2, iy = Math.round(y + 4 + Math.max(0, (y0 - y - 4 - 12 * ie) / 2));
      if (Bio.Arte && Bio.Arte.icone) Bio.Arte.icone(g, this.icone, Math.round(x + w / 2 - 6 * ie), iy, ie);
      linhas.forEach((l, i) => Bio.escreve(g, l, x + w / 2, y0 + i * lh + 1, COR.tinta, { alinha: 'c' }));
      // selo ✓ / ✗ no canto
      if (this.estado !== 'normal' && Bio.Arte) Bio.Arte.selo(g, this.estado === 'certo', x + w - 13, y - 4);
      if (this.brilho > 0) { g.globalAlpha = this.brilho; R(g, x + 2, y + 2, w - 4, h - 4, '#ffffff'); g.globalAlpha = 1; }
    }
  }
  Bio.CartaoAcao = CartaoAcao;

  /* ================================================================ ARRASTAR E SOLTAR */
  // { x, y, w, h, casa: [x, y], desenha(g, x, y, t, eu), soltar(eu, cx, cy) → true (aceitou) / false (volta) }
  class Arrastavel {
    constructor(o) { Object.assign(this, { ativo: true, pegando: false, voltando: false, treme: 0, ox: 0, oy: 0 }, o); if (!this.casa) this.casa = [this.x, this.y]; }
    rect() { const fx = Math.max(3, (24 - this.w) / 2), fy = Math.max(3, (24 - this.h) / 2); return [this.x - fx, this.y - fy, this.w + 2 * fx, this.h + 2 * fy]; } // (folga para o dedo: no mínimo 24 px)
    centro() { return [this.x + this.w / 2, this.y + this.h / 2]; }
    update(dt) {
      this.treme = Math.max(0, this.treme - dt);
      if (this.voltando) {
        const k = 1 - Math.exp(-dt * 12);
        this.x = lerp(this.x, this.casa[0], k); this.y = lerp(this.y, this.casa[1], k);
        if (Math.abs(this.x - this.casa[0]) < 0.5 && Math.abs(this.y - this.casa[1]) < 0.5) { this.x = this.casa[0]; this.y = this.casa[1]; this.voltando = false; }
      }
    }
    devolve(treme) { this.voltando = true; this.pegando = false; if (treme) this.treme = 0.45; }
    draw(g, t) {
      const dx = this.treme > 0 ? Math.round(Math.sin(this.treme * 55) * 3) : 0, lev = this.pegando ? -2 : 0;
      if (this.pegando) { g.globalAlpha = 0.3; R(g, this.x + 3, this.y + this.h + 1, this.w - 2, 3, '#000'); g.globalAlpha = 1; }
      this.desenha(g, Math.round(this.x + dx), Math.round(this.y + lev), t, this);
    }
  }
  Bio.Arrastavel = Arrastavel;
  // o gerente: a tela põe a lista em tela.arrastaveis e o molde cuida do toque
  let pego = null;
  function arrastoToque(tela, tipo, x, y) {
    const lista = tela && tela.arrastaveis;
    if (!lista) return false;
    if (tipo === 'down') {
      for (let i = lista.length - 1; i >= 0; i--) {
        const a = lista[i];
        if (!a.ativo || a.voltando || !dentro(x, y, a.rect())) continue;
        pego = a; a.pegando = true; a.ox = x - a.x; a.oy = y - a.y;
        lista.splice(i, 1); lista.push(a); // o que está na mão fica por cima
        if (a.pegou) a.pegou(a);
        som('pega');
        return true;
      }
      return false;
    }
    if (!pego) return false;
    if (tipo === 'move') { pego.x = clamp(x - pego.ox, -pego.w / 2, Bio.W - pego.w / 2); pego.y = clamp(y - pego.oy, -pego.h / 2, Bio.H - pego.h / 2); return true; }
    if (tipo === 'up' || tipo === 'cancel') {
      const a = pego; pego = null; a.pegando = false;
      const [cx, cy] = a.centro();
      if (tipo === 'cancel' || !a.soltar || !a.soltar(a, cx, cy)) { if (!a.voltando && (a.x !== a.casa[0] || a.y !== a.casa[1])) a.devolve(false); }
      return true;
    }
    return false;
  }

  /* ================================================================ BARRA DE SAÚDE */
  class BarraSaude {
    constructor(o) { Object.assign(this, { v: 0.2, alvo: 0.2, rotulo: 'Saúde do paciente' }, o); }
    update(dt) { this.v = lerp(this.v, this.alvo, 1 - Math.exp(-dt * 2.5)); }
    cor() { const v = this.v; return v < 0.35 ? COR.vermelho : v < 0.7 ? COR.amarelo : COR.verde; }
    draw(g, x, y, w, t) {
      x = Math.round(x); y = Math.round(y); w = Math.round(w);
      Bio.escreve(g, this.rotulo, x + w / 2, y, COR.branco, { alinha: 'c', sombra: COR.contorno });
      const by = y + 10, h = 10;
      Bio.caixa(g, x, by, w, h, '#2a1f2e', { sombra: false, luz: 'rgba(0,0,0,0)' });
      const fw = Math.round((w - 4) * clamp(this.v, 0, 1)), baixa = this.v < 0.35 && Math.floor(t * 4) % 2;
      R(g, x + 2, by + 2, fw, h - 4, baixa ? COR.vermelhoC : this.cor());
      R(g, x + 2, by + 2, fw, 2, 'rgba(255,255,255,0.35)');
      for (let i = x + 6; i < x + 2 + fw; i += 6) R(g, i, by + 4, 1, h - 6, 'rgba(0,0,0,0.12)');
      // o coraçãozinho na ponta
      if (Bio.Arte) Bio.Arte.icone(g, 'coracao', x - 7, by - 2);
    }
  }
  Bio.BarraSaude = BarraSaude;

  /* ================================================================ PONTOS */
  Bio.pontos = {
    valor: 0, mostrado: 0, pulo: 0, erros: 0,
    zera() { this.valor = this.mostrado = this.pulo = this.erros = 0; },
    soma(n, x, y) {
      this.valor = Math.max(0, this.valor + n); // (nunca abaixo de zero)
      this.pulo = 0.3;
      if (x != null && n) Bio.flutua((n > 0 ? '+' : '') + n, x, y, n > 0 ? COR.amarelo : COR.vermelhoC);
    },
    update(dt) { this.pulo = Math.max(0, this.pulo - dt); this.mostrado = this.mostrado + (this.valor - this.mostrado) * (1 - Math.exp(-dt * 10)); if (Math.abs(this.valor - this.mostrado) < 1) this.mostrado = this.valor; },
    draw(g, xDir, y) {
      const s = String(Math.round(this.mostrado)), esc = 1, k = this.pulo > 0 ? 1 : 0;
      const w = Bio.larg(s, esc) + 30, x = xDir - w;
      Bio.caixa(g, x, y - k, w, 15, COR.creme, { sombra: false });
      if (Bio.Arte) Bio.Arte.icone(g, 'estrela', x + 3, y + 2 - k);
      Bio.escreve(g, s, x + w - 5, y + 4 - k, COR.tinta, { alinha: 'd' });
    },
  };

  /* ================================================================ PARTÍCULAS, TEXTOS QUE SOBEM, FAIXA, TREMOR */
  // (piscina fixa: nada de objetos novos a cada quadro)
  const NP = 160, PART = Array.from({ length: NP }, () => ({ v: 0, x: 0, y: 0, vx: 0, vy: 0, c: '#fff', s: 1, g: 0 }));
  let proxP = 0;
  Bio.estoura = function (x, y, cor, n, o) {
    o = o || {};
    const cores = Array.isArray(cor) ? cor : [cor];
    for (let i = 0; i < (n || 14); i++) {
      const p = PART[proxP]; proxP = (proxP + 1) % NP;
      const a = o.cima ? -Math.PI / 2 + (Math.random() - 0.5) * 1.2 : Math.random() * Math.PI * 2, v = (o.v || 60) * (0.4 + Math.random() * 0.8);
      p.v = (o.vida || 0.7) * (0.6 + Math.random() * 0.6); p.x = x; p.y = y; p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v;
      p.c = cores[i % cores.length]; p.s = Math.random() < 0.3 ? 2 : 1; p.g = o.gravidade == null ? 90 : o.gravidade; p.forma = o.forma || null;
    }
  };
  const TXT = Array.from({ length: 12 }, () => ({ v: 0, s: '', x: 0, y: 0, c: '#fff', esc: 1 }));
  let proxT = 0;
  Bio.flutua = function (s, x, y, cor, esc) { const o = TXT[proxT]; proxT = (proxT + 1) % TXT.length; Object.assign(o, { v: 1.1, s: String(s), x, y, c: cor || COR.branco, esc: esc || 1 }); };
  let faixa = null;
  Bio.banner = function (s, cor, dur) { faixa = { s, cor: cor || COR.verde, t: 0, dur: dur || 1.8 }; som('fase'); };
  let tremor = 0;
  Bio.tremer = function (f) { tremor = Math.max(tremor, f || 0.25); };
  function efeitosUpdate(dt) {
    for (const p of PART) if (p.v > 0) { p.v -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.vx *= 1 - dt * 1.5; }
    for (const o of TXT) if (o.v > 0) { o.v -= dt; o.y -= dt * 22; }
    if (faixa) { faixa.t += dt; if (faixa.t > faixa.dur) faixa = null; }
    tremor = Math.max(0, tremor - dt);
  }
  function efeitosDraw(g) {
    for (const p of PART) if (p.v > 0) {
      g.globalAlpha = clamp(p.v * 3, 0, 1);
      if (p.forma === 'mais') { R(g, p.x - 2, p.y, 5, 1, p.c); R(g, p.x, p.y - 2, 1, 5, p.c); }
      else if (p.forma === 'faisca') { const k = p.v > 0.25 ? 1 : 0; R(g, p.x - 1 - k, p.y, 3 + 2 * k, 1, p.c); R(g, p.x, p.y - 1 - k, 1, 3 + 2 * k, p.c); }
      else if (p.forma === 'gota') { R(g, p.x, p.y - 1, 1, 1, p.c); R(g, p.x - 1, p.y, 3, 2, p.c); }
      else if (p.forma === 'poeira') { g.globalAlpha *= 0.6; R(g, p.x, p.y, 2, 2, p.c); }
      else R(g, p.x, p.y, p.s, p.s, p.c);
    }
    g.globalAlpha = 1;
    for (const o of TXT) if (o.v > 0) { g.globalAlpha = clamp(o.v * 2.5, 0, 1); Bio.escreve(g, o.s, o.x, o.y, o.c, { alinha: 'c', contorno: COR.contorno, esc: o.esc }); }
    g.globalAlpha = 1;
    if (faixa) {
      const k = faixa.t < 0.3 ? Bio.saidaVolta(faixa.t / 0.3) : faixa.t > faixa.dur - 0.3 ? (faixa.dur - faixa.t) / 0.3 : 1;
      const h = 30, y = Math.round(Bio.H / 2 - h / 2), w = Math.round(Bio.W * k);
      R(g, (Bio.W - w) / 2, y - 2, w, h + 4, COR.contorno);
      R(g, (Bio.W - w) / 2, y, w, h, faixa.cor);
      R(g, (Bio.W - w) / 2, y, w, 2, 'rgba(255,255,255,0.4)');
      for (let i = 0; i < w; i += 8) R(g, (Bio.W - w) / 2 + i, y + h - 3, 4, 1, 'rgba(0,0,0,0.18)');
      if (k > 0.8) Bio.escreve(g, faixa.s, Bio.W / 2, y + 8, COR.branco, { esc: Bio.W >= 280 ? 2 : 1, alinha: 'c', contorno: COR.contorno });
    }
  }

  /* ================================================================ DICA DE TOQUE */
  let dicaAt = null;
  // x, y podem ser funções (o alvo se mexe ou muda com o tamanho da tela). chave: só mostra uma vez por abertura
  const dicasVistas = new Set();
  Bio.dica = function (x, y, chave) {
    if (chave && dicasVistas.has(chave)) return;
    if (chave) dicasVistas.add(chave);
    dicaAt = { x, y, t: 0, arrasta: null };
  };
  // dica de arrastar: a mãozinha vai de (x, y) até (x2, y2)
  Bio.dicaArrasta = function (x, y, x2, y2, chave) {
    if (chave && dicasVistas.has(chave)) return;
    if (chave) dicasVistas.add(chave);
    dicaAt = { x, y, t: 0, arrasta: [x2, y2] };
  };
  Bio.semDica = () => { dicaAt = null; };
  const val = (v) => (typeof v === 'function' ? v() : v);
  function dicaDraw(g) {
    if (!dicaAt) return;
    let x = val(dicaAt.x), y = val(dicaAt.y);
    if (dicaAt.arrasta) {
      const c = (dicaAt.t % 1.8) / 1.8, k = Bio.suave(0.15, 0.75, c);
      x = lerp(x, val(dicaAt.arrasta[0]), k); y = lerp(y, val(dicaAt.arrasta[1]), k);
      g.globalAlpha = c > 0.85 ? (1 - c) / 0.15 : 1;
    }
    const toca = !dicaAt.arrasta && (dicaAt.t % 1) < 0.25;
    // ondinhas no ponto do toque
    if (!dicaAt.arrasta) {
      const r = ((dicaAt.t % 1) * 12) | 0;
      if (r > 1) { g.globalAlpha = 1 - r / 12; anel(g, x, y, r, COR.branco); g.globalAlpha = 1; }
    }
    if (Bio.Arte) Bio.Arte.mao(g, Math.round(x - 2), Math.round(y + (toca ? 1 : 3 + Math.sin(dicaAt.t * 6) * 2)));
    g.globalAlpha = 1;
  }
  // um anel de pixels (círculo vazio)
  function anel(g, cx, cy, r, cor, esp) {
    g.fillStyle = cor;
    const n = Math.max(12, Math.round(r * 6));
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; g.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), esp || 1, esp || 1); }
  }
  Bio.anel = anel;
  Bio.disco = function (g, cx, cy, r, cor) {
    g.fillStyle = cor;
    for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(r * r - y * y)); g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1); }
  };

  /* ================================================================ CARTÃO TÉCNICO */
  // Bio.cartao({ titulo, texto, botao: 'Entendi', cor, icone }, aoFechar). Até 2 frases. Fica por cima de tudo.
  let cartaoAt = null;
  Bio.cartao = function (o, aoFechar) {
    cartaoAt = Object.assign({ titulo: 'VOCÊ SABIA?', botao: 'Entendi', cor: COR.azul, t: 0, saindo: -1, aoFechar }, o);
    cartaoAt.btn = new Botao({ rotulo: cartaoAt.botao, cor: COR.amarelo, r: [0, 0, 0, 0], pulsa: true });
    som('cartao');
  };
  Bio.cartaoAberto = () => !!cartaoAt;
  function cartaoLayout(c) {
    const w = Math.min(Bio.W - 16, 250), pad = 8;
    const linhas = Bio.quebra(c.texto, w - pad * 2, 1);
    const h = 22 + linhas.length * 12 + 10 + 22 + 4 + (c.desenho ? 34 : 0);
    const x = Math.round((Bio.W - w) / 2), yFim = Math.round((Bio.H - h) / 2 + 6);
    return { w, h, x, yFim, linhas, pad };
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
    g.globalAlpha = 0.55 * clamp(c.t / 0.25, 0, 1) * (c.saindo >= 0 ? k : 1); R(g, 0, 0, Bio.W, Bio.H, '#07040c'); g.globalAlpha = 1;
    const y = Math.round(lerp(Bio.H + 10, L.yFim, k)), x = L.x;
    Bio.caixa(g, x, y, L.w, L.h, COR.creme);
    // a "aba" do título
    const tw = Bio.larg(c.titulo, 1) + 14;
    Bio.caixa(g, x + 8, y - 7, tw, 15, c.cor, { sombra: false });
    Bio.escreve(g, c.titulo, x + 8 + tw / 2, y - 3, COR.branco, { alinha: 'c', sombra: 'rgba(0,0,0,0.35)' });
    let ty = y + 14;
    if (c.desenho && Bio.Arte) { c.desenho(g, x + L.w / 2, ty + 15, c.t); ty += 34; }
    L.linhas.forEach((l, i) => Bio.escreve(g, l, x + L.pad, ty + 2 + i * 12, COR.tinta));
    // as listrinhas do papel
    for (let i = 0; i < L.linhas.length; i++) R(g, x + L.pad, ty + 2 + i * 12 + 9, L.w - L.pad * 2, 1, 'rgba(160,130,90,0.18)');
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
  function fechaCartao() { if (cartaoAt && cartaoAt.saindo < 0 && cartaoAt.t >= 0.3) { cartaoAt.saindo = 0; som('clique'); } }
  Bio._fechaCartao = fechaCartao; // (para testes)

  /* ================================================================ SOM */
  // Só usa o som se o jogo tiver (DL.sfx, game.js). Os tons extras são sintetizados no mesmo estilo, bem baixos.
  let actx = null;
  function ctx() {
    if (!DL.sfx) return null;
    if (actx) { if (actx.state === 'suspended') actx.resume().catch(() => {}); return actx; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { actx = new AC(); } catch (e) { return null; }
    return actx;
  }
  function tom(f0, f1, dur, tipo, vol, atraso) {
    const c = ctx(); if (!c) return;
    const t = c.currentTime + (atraso || 0), o = c.createOscillator(), g = c.createGain();
    o.type = tipo || 'square';
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol || 0.03, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  const SONS = {
    clique: () => tom(660, 880, 0.05, 'square', 0.025),
    pega: () => tom(420, 520, 0.05, 'triangle', 0.03),
    certo: () => { tom(660, 660, 0.08, 'square', 0.03); tom(990, 990, 0.12, 'square', 0.03, 0.08); },
    errado: () => { tom(220, 150, 0.18, 'sawtooth', 0.03); },
    cartao: () => tom(520, 780, 0.09, 'triangle', 0.03),
    fase: () => { [523, 659, 784, 1046].forEach((f, i) => tom(f, f, 0.12, 'square', 0.028, i * 0.09)); },
    sirene: () => { for (let i = 0; i < 3; i++) { tom(700, 950, 0.25, 'triangle', 0.025, i * 0.5); tom(950, 700, 0.25, 'triangle', 0.025, i * 0.5 + 0.25); } },
    estrela: () => tom(880, 1320, 0.12, 'triangle', 0.035),
    bote: () => { tom(180, 60, 0.15, 'sawtooth', 0.04); tom(1200, 400, 0.08, 'square', 0.02); },
    bip: () => tom(1046, 1046, 0.05, 'square', 0.02),
    batida: () => { tom(80, 50, 0.09, 'sine', 0.07); tom(72, 45, 0.09, 'sine', 0.055, 0.16); }, // o coração (tum-tum)
  };
  function som(nome) { try { if (SONS[nome]) SONS[nome](); } catch (e) { /* sem som */ } }
  Bio.som = som;

  /* ================================================================ SALVAMENTO */
  // { album: { id: 1 }, emerg: { cobra: estrelas }, laminas: { 1: estrelas } }
  const KEY = 'trivento-biomedicina';
  let SALVO = null;
  Bio.salvo = {
    le() {
      if (SALVO) return SALVO;
      let v = {};
      try { v = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { v = {}; }
      if (typeof v !== 'object' || Array.isArray(v)) v = {};
      SALVO = { album: obj(v.album), emerg: obj(v.emerg), laminas: obj(v.laminas), conquistas: obj(v.conquistas),
        nivel: typeof v.nivel === 'string' ? v.nivel : 'normal', porNivel: {}, placar: {} };
      // rodada 3: estrelas por nível ('emerg:cobra' → { normal: 3 }) e o ranking local (5 melhores pontos)
      if (v.porNivel && typeof v.porNivel === 'object') for (const k in v.porNivel) SALVO.porNivel[k] = obj(v.porNivel[k]);
      else { for (const k in SALVO.emerg) SALVO.porNivel['emerg:' + k] = { normal: SALVO.emerg[k] }; for (const k in SALVO.laminas) SALVO.porNivel['laminas:' + k] = { normal: SALVO.laminas[k] }; }
      if (v.placar && typeof v.placar === 'object') for (const k in v.placar) { const l = Array.isArray(v.placar[k]) ? v.placar[k].map(Number).filter((n) => n >= 0 && isFinite(n)) : []; SALVO.placar[k] = l.slice(0, 5); }
      return SALVO;
    },
    grava() { try { localStorage.setItem(KEY, JSON.stringify(SALVO)); } catch (e) { /* sem localStorage: vale só nesta visita */ } },
    tem(id) { return !!this.le().album[id]; },
    ganha(id) { const s = this.le(); if (s.album[id]) return false; s.album[id] = 1; this.grava(); return true; },
    estrelas(grupo, id) { const s = this.le(); return +(s[grupo] && s[grupo][id]) || 0; },
    conquista(id) { const s = this.le(); if (s.conquistas[id]) return false; s.conquistas[id] = 1; this.grava(); return true; },
    temConquista(id) { return !!this.le().conquistas[id]; },
    nivel() { return this.le().nivel; },
    escolheNivel(id) { const s = this.le(); if (s.nivel !== id) { s.nivel = id; this.grava(); } },
    estrelasNivel(grupo, id, nivel) { const s = this.le(), o = s.porNivel[grupo + ':' + id]; return (o && +o[nivel]) || 0; },
    venceNivel(grupo, id, nivel, est) { const s = this.le(), k = grupo + ':' + id; if (!s.porNivel[k]) s.porNivel[k] = {}; if ((+s.porNivel[k][nivel] || 0) < est) { s.porNivel[k][nivel] = est; this.grava(); } },
    medalhaEm(nivel) { const s = this.le(); for (const k in s.porNivel) if (+s.porNivel[k][nivel] > 0) return true; return false; },
    // o ranking local: guarda os 5 melhores; devolve a posição (1..5) ou 0 se não entrou
    placar(chave, pontos) {
      const s = this.le(), l = (s.placar[chave] = s.placar[chave] || []);
      l.push(Math.round(pontos)); l.sort((a, b) => b - a); l.length = Math.min(5, l.length);
      this.grava();
      const i = l.indexOf(Math.round(pontos)); return i >= 0 ? i + 1 : 0;
    },
    ranking(chave) { return (this.le().placar[chave] || []).slice(); },
    vence(grupo, id, est) { const s = this.le(); if (!s[grupo]) s[grupo] = {}; if ((+s[grupo][id] || 0) < est) { s[grupo][id] = est; this.grava(); } },
  };
  function obj(v) { const o = {}; if (v && typeof v === 'object') for (const k in v) { const n = +v[k]; if (n > 0 && n <= 3) o[k] = n; } return o; }

  /* ================================================================ A JANELA E O LAÇO */
  const $ = (id) => document.getElementById(id);
  let painel = null, cv = null, g = null, raf = 0, ultimo = 0, game = null, tela = null, T = 0;
  let fade = null; // { t, prox, fase: 'sai' | 'entra' }
  let botaoSair = null, aoSair = null;
  Bio.W = 320; Bio.H = 200; Bio.K = 2;

  function montar() {
    if (painel) return;
    document.body.insertAdjacentHTML('beforeend', `
      <div id="bioPanel" class="panel bio" role="dialog" aria-modal="true" aria-label="Minigame de Biomedicina">
        <div class="bio__palco" id="bioPalco"><canvas id="bioCanvas" class="bio__tela" tabindex="0" aria-label="Minigame de Biomedicina"></canvas></div>
        <button id="bioClose" class="bio__sr" type="button" data-a="fechar">Sair</button>
      </div>`);
    painel = $('bioPanel'); cv = $('bioCanvas'); g = cv.getContext('2d');
    $('bioClose').onclick = () => Bio.fechar();
    const ponto = (ev) => { const r = cv.getBoundingClientRect(); return [(ev.clientX - r.left) * Bio.W / r.width, (ev.clientY - r.top) * Bio.H / r.height]; };
    cv.addEventListener('pointerdown', (ev) => { if (ev.button > 0) return; try { cv.setPointerCapture(ev.pointerId); } catch (e) { /* ok */ } const [x, y] = ponto(ev); entrada('down', x, y); ev.preventDefault(); });
    cv.addEventListener('pointermove', (ev) => { const [x, y] = ponto(ev); entrada('move', x, y); });
    cv.addEventListener('pointerup', (ev) => { const [x, y] = ponto(ev); entrada('up', x, y); ev.preventDefault(); });
    cv.addEventListener('pointercancel', (ev) => { const [x, y] = ponto(ev); entrada('cancel', x, y); });
    cv.addEventListener('contextmenu', (ev) => ev.preventDefault());
    window.addEventListener('resize', () => { if (Bio.aberto()) ajustar(); });
    window.addEventListener('keydown', teclado, true);
    botaoSair = new Botao({ rotulo: 'Sair', icone: 'xis', cor: COR.creme, r: () => [Bio.W - 52, 3, 49, Bio.ALT_BARRA - 3], acao: () => Bio.fechar() });
  }

  // o tamanho lógico: o lado menor fica com ~180 a 230 px de arte, ampliado em escala inteira
  function ajustar() {
    const vw = window.visualViewport ? window.visualViewport.width : window.innerWidth;
    const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const aw = Math.max(200, vw - 8), ah = Math.max(200, vh - 8);
    const K = Math.max(1, Math.floor(Math.min(aw, ah) / 180));
    const W = clamp(Math.floor(aw / K), 180, 400), H = clamp(Math.floor(ah / K), 180, 400);
    if (W !== Bio.W || H !== Bio.H) { cv.width = W; cv.height = H; Bio.W = W; Bio.H = H; if (tela && tela.redimensiona) tela.redimensiona(); }
    else if (cv.width !== W) { cv.width = W; cv.height = H; }
    Bio.K = K;
    cv.style.width = W * K + 'px'; cv.style.height = H * K + 'px';
    g.imageSmoothingEnabled = false;
    // (mudar o tamanho do canvas apaga o desenho: redesenha já, sem esperar o próximo quadro)
    if (tela) try { desenha(0); } catch (e) { /* o próximo quadro tenta de novo */ }
  }
  Bio.emPe = () => Bio.H > Bio.W * 1.15;

  Bio.aberto = () => !!(painel && painel.classList.contains('is-open'));

  // abre o minigame (por cima do jogo) já na tela pedida
  Bio.abrir = function (jogo, primeira, o) {
    montar();
    if (Bio.aberto()) return;
    game = jogo || DL.game || null;
    aoSair = o && o.aoSair;
    dicasVistas.clear(); cartaoAt = null; faixa = null; pego = null; dicaAt = null;
    for (const p of PART) p.v = 0;
    for (const t of TXT) t.v = 0;
    painel.classList.add('is-open');
    document.body.classList.add('bio-aberto');
    ajustar();
    if (game) { game.locked = true; if (game.keys) game.keys.clear(); }
    tela = null; fade = { t: 0, prox: primeira, fase: 'entra' };
    trocar(primeira);
    cancelAnimationFrame(raf);
    ultimo = performance.now();
    raf = requestAnimationFrame(quadro);
    try { cv.focus({ preventScroll: true }); } catch (e) { /* ok */ }
    som('clique');
  };
  Bio.fechar = function () {
    if (!Bio.aberto()) return;
    cancelAnimationFrame(raf); raf = 0;
    if (tela && tela.sair) try { tela.sair(); } catch (e) { console.warn('[Biomedicina] sair', e); }
    tela = null; cartaoAt = null; pego = null; dicaAt = null; fade = null;
    if (Bio.Jogo && Bio.Jogo.desligaUI) Bio.Jogo.desligaUI();
    painel.classList.remove('is-open');
    document.body.classList.remove('bio-aberto');
    if (game) { game.locked = false; if (game.keys) game.keys.clear(); }
    const f = aoSair; aoSair = null;
    if (f) try { f(); } catch (e) { /* ok */ }
  };
  // troca de tela com fade (escurece, troca, clareia)
  Bio.ir = function (prox) {
    if (fade && fade.fase === 'sai') { fade.prox = prox; return; }
    fade = { t: 0, prox, fase: 'sai' };
    Bio.semDica();
  };
  function trocar(prox) {
    if (tela && tela.sair) try { tela.sair(); } catch (e) { console.warn('[Biomedicina] sair', e); }
    tela = prox; pego = null; dicaAt = null;
    if (tela && tela.entrar) tela.entrar();
  }
  Bio.tela = () => tela;
  Bio.t = () => T;

  function quadro(agora) {
    if (!Bio.aberto()) return;
    const dt = Math.min(0.05, Math.max(0, (agora - ultimo) / 1000));
    ultimo = agora;
    raf = requestAnimationFrame(quadro);
    if (document.hidden) return;
    T += dt;
    try { passo(dt); desenha(dt); }
    catch (e) { console.error('[Biomedicina] erro no quadro', e); Bio.fechar(); if (game && game.toast) game.toast('O minigame teve um problema e foi fechado.'); }
  }
  // hit-stop: congela a tela alguns quadros num acerto (dá "peso" ao toque). Efeitos e fade continuam.
  let congela = 0;
  Bio.hitstop = (q) => { congela = Math.max(congela, q || 3); };
  // flash: a tela inteira clareia e volta
  let flash = 0, flashCor = '#ffffff';
  Bio.flash = (cor, f) => { flashCor = cor || '#ffffff'; flash = f || 0.18; };
  function passo(dt) {
    flash = Math.max(0, flash - dt);
    if (congela > 0) { congela--; efeitosUpdate(dt); if (dicaAt) dicaAt.t += dt; return; }
    if (fade) {
      fade.t += dt;
      if (fade.fase === 'sai' && fade.t >= 0.22) { trocar(fade.prox); fade = { t: 0, fase: 'entra' }; }
      else if (fade.fase === 'entra' && fade.t >= 0.25) fade = null;
    }
    // (com o cartão técnico aberto, a tela de baixo continua viva, mas não recebe toques)
    if (tela && tela.update) tela.update(dt);
    if (Bio.Jogo && Bio.Jogo.passo) Bio.Jogo.passo(dt, tela);
    if (tela && tela.arrastaveis) for (const a of tela.arrastaveis) a.update(dt);
    Bio.pontos.update(dt);
    efeitosUpdate(dt);
    cartaoUpdate(dt);
    if (dicaAt) dicaAt.t += dt;
  }
  function desenha(dt) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    R(g, 0, 0, Bio.W, Bio.H, COR.fundo);
    const sx = tremor > 0 ? Math.round((Math.random() - 0.5) * 4 * tremor / 0.25) : 0, sy = tremor > 0 ? Math.round((Math.random() - 0.5) * 3 * tremor / 0.25) : 0;
    g.setTransform(1, 0, 0, 1, sx, sy);
    if (tela && tela.draw) tela.draw(g, T);
    if (tela && tela.arrastaveis) for (const a of tela.arrastaveis) a.draw(g, T);
    if (Bio.Jogo && Bio.Jogo.desenhaUI) Bio.Jogo.desenhaUI(g, T, tela);
    if (tela && tela.botoes) for (const b of tela.botoes) b.draw(g, T);
    if (tela && tela.depois) tela.depois(g, T);
    efeitosDraw(g);
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (flash > 0) { g.globalAlpha = Math.min(0.8, flash * 4); R(g, 0, 0, Bio.W, Bio.H, flashCor); g.globalAlpha = 1; }
    barra(g);
    dicaDraw(g);
    cartaoDraw(g);
    if (fade) {
      const a = fade.fase === 'sai' ? clamp(fade.t / 0.22, 0, 1) : 1 - clamp(fade.t / 0.25, 0, 1);
      g.globalAlpha = a; R(g, 0, 0, Bio.W, Bio.H, '#000'); g.globalAlpha = 1;
    }
  }
  // a barra de cima: título, pontos e "Sair"
  function barra(g) {
    if (!tela || tela.semBarra) { botaoSair.visivel = !!(tela && !tela.semSair); if (botaoSair.visivel) botaoSair.draw(g, T); return; }
    botaoSair.visivel = true;
    g.globalAlpha = 0.82; R(g, 0, 0, Bio.W, Bio.ALT_BARRA + 2, '#120e18'); g.globalAlpha = 1;
    R(g, 0, Bio.ALT_BARRA + 2, Bio.W, 1, COR.contorno);
    const tit = typeof tela.titulo === 'function' ? tela.titulo() : tela.titulo;
    const temPontos = !!tela.pontos;
    if (tit) {
      const max = Bio.W - 60 - (temPontos ? 60 : 0);
      let s = tit;
      while (s.length > 3 && Bio.larg(s, 1) > max) s = s.slice(0, -2);
      if (s !== tit) s = s.slice(0, -2) + '…';
      Bio.escreve(g, s, 6, 6, COR.amarelo, { sombra: COR.contorno });
    }
    if (temPontos) Bio.pontos.draw(g, Bio.W - 58, 3);
    botaoSair.draw(g, T);
  }

  // o toque: cartão técnico → botões → arrastar → a tela
  let botaoDown = null;
  function entrada(tipo, x, y) {
    if (!tela) return;
    if (tipo === 'down') { if (dicaAt) dicaAt = null; if (Bio.Jogo && Bio.Jogo.tocou) Bio.Jogo.tocou(); }
    if (fade) return;
    if (cartaoToque(tipo, x, y)) return;
    const lista = [botaoSair].concat(tela.botoes || [], (Bio.Jogo && Bio.Jogo.botoesUI) ? Bio.Jogo.botoesUI(tela) : []);
    if (tipo === 'down') {
      botaoDown = null;
      for (let i = lista.length - 1; i >= 0; i--) if (lista[i].acerta(x, y)) { botaoDown = lista[i]; botaoDown.apertado = true; return; }
    }
    if (botaoDown) {
      if (tipo === 'move') { botaoDown.apertado = botaoDown.acerta(x, y); return; }
      if (tipo === 'up' || tipo === 'cancel') {
        const b = botaoDown; botaoDown = null; const ok = b.apertado && tipo === 'up'; b.apertado = false;
        if (ok && b.acao) { som('clique'); b.acao(b); }
        return;
      }
    }
    if (arrastoToque(tela, tipo, x, y)) return;
    if (tela.toque) tela.toque(tipo, x, y);
  }
  Bio.entrada = entrada; // (para testes)
  Bio.telaAtual = () => tela;
  // (para testes sem tela: avança o tempo em passos de 1/60 s e desenha um quadro)
  Bio._avanca = function (seg) { const n = Math.round((seg || 0) * 60); for (let i = 0; i < n; i++) { T += 1 / 60; passo(1 / 60); } desenha(1 / 60); };

  function teclado(ev) {
    if (!Bio.aberto()) return;
    ev.stopImmediatePropagation();
    // (rodada 3) a tela pode tratar a tecla antes (ex.: a depuração das cutscenes, tecla D)
    if (tela && tela.tecla && !cartaoAt && tela.tecla(ev)) { ev.preventDefault(); return; }
    if (ev.key === 'Escape') { ev.preventDefault(); if (cartaoAt) fechaCartao(); else Bio.fechar(); return; }
    if (ev.key === 'Enter' || ev.code === 'Space') {
      ev.preventDefault();
      if (cartaoAt) { fechaCartao(); return; }
      const b = tela && (tela.botoes || []).find((x) => x.principal && x.visivel && x.ativo);
      if (b && b.acao && !fade) { som('clique'); b.acao(b); }
    }
  }

  /* ================================================================ TELA DE RESULTADO */
  // o: { titulo, pontos, estrelas (1..3), linhas: [texto], item: id do álbum (ou null), novo: true/false, deNovo(), voltar() }
  Bio.telaResultado = function (o) {
    const tl = {
      titulo: o.titulo || 'Resultado', t: 0, estrelasVistas: 0,
      entrar() { this.t = 0; this.estrelasVistas = 0; som('fase'); },
      update(dt) {
        this.t += dt;
        const n = Math.min(o.estrelas, Math.floor((this.t - 0.5) / 0.35) + 1);
        if (this.t > 0.5 && n > this.estrelasVistas) {
          this.estrelasVistas = n;
          const [x, y] = pos(n - 1);
          Bio.estoura(x, y, [COR.amarelo, COR.branco, COR.laranja], 18, { v: 70 });
          som('estrela');
        }
      },
      draw(g, t) {
        fundoFesta(g, t);
        const W = Bio.W, H = Bio.H, emPe = Bio.emPe();
        const cw = Math.min(W - 16, 280), ch = Math.min(H - 30, emPe ? 300 : 186), cx = Math.round((W - cw) / 2), cy = Math.round(Bio.ALT_BARRA + 6 + (H - Bio.ALT_BARRA - 6 - ch) / 2);
        Bio.caixa(g, cx, cy, cw, ch, COR.creme);
        Bio.escreve(g, o.cabecalho || 'MISSÃO CUMPRIDA!', W / 2, cy + 11, COR.verdeE, { alinha: 'c', esc: cw > 220 ? 2 : 1 });
        for (let i = 0; i < 3; i++) {
          const [x, y] = pos(i), on = i < this.estrelasVistas;
          const k = on ? Bio.saidaVolta(clamp((this.t - 0.5 - i * 0.35) / 0.3, 0, 1)) : 1;
          if (Bio.Arte) Bio.Arte.estrelaGrande(g, x, y, on, k);
        }
        Bio.escreve(g, Math.round(Bio.pontos.mostrado) + ' pontos', W / 2, cy + 68, COR.tinta, { alinha: 'c', esc: 1 });
        let y = cy + 82;
        for (const l of o.linhas || []) { y += Bio.paragrafo(g, l, cx + 10, y, cw - 20, COR.cinzaE, { alinha: 'c' }); }
        if (o.item && DL.BioDados) {
          const it = DL.BioDados.item(o.item);
          if (it) {
            const iy = y + 2;
            if (Bio.Arte) Bio.Arte.figurinha(g, it, Math.round(W / 2 - 60), iy, 26, t);
            Bio.escreve(g, o.novo ? 'Novo no álbum!' : 'Já está no álbum', Math.round(W / 2 - 28), iy + 3, o.novo ? COR.verdeE : COR.cinzaE);
            Bio.paragrafo(g, it.nome, Math.round(W / 2 - 28), iy + 14, 100, COR.tinta);
          }
        }
      },
      botoes: [
        new Botao({ rotulo: 'Jogar de novo', cor: COR.amarelo, principal: true, r: () => rb(0), acao: () => o.deNovo && o.deNovo() }),
        new Botao({ rotulo: o.voltarRotulo || 'Voltar ao jogo', cor: COR.cinzaC, r: () => rb(1), acao: () => (o.voltar ? o.voltar() : Bio.fechar()) }),
      ],
    };
    function pos(i) {
      const W = Bio.W, ch = Math.min(Bio.H - 30, Bio.emPe() ? 300 : 186), cy = Math.round(Bio.ALT_BARRA + 6 + (Bio.H - Bio.ALT_BARRA - 6 - ch) / 2);
      return [Math.round(W / 2 + (i - 1) * 34), cy + 46 - (i === 1 ? 3 : 0)];
    }
    function rb(i) {
      const W = Bio.W, H = Bio.H, emPe = Bio.emPe(), bw = emPe ? Math.min(W - 40, 160) : Math.min(120, (W - 40) / 2), bh = 22;
      const ch = Math.min(H - 30, emPe ? 300 : 186), cy = Math.round(Bio.ALT_BARRA + 6 + (H - Bio.ALT_BARRA - 6 - ch) / 2);
      if (emPe) return [Math.round((W - bw) / 2), cy + ch - 2 * (bh + 6) + i * (bh + 6) - 4, bw, bh];
      return [Math.round(W / 2 + (i === 0 ? -bw - 4 : 4)), cy + ch - bh - 8, bw, bh];
    }
    return tl;
  };
  // fundo animado (confete de pixels caindo) para telas de festa
  function fundoFesta(g, t) {
    R(g, 0, 0, Bio.W, Bio.H, '#1d2a4a');
    for (let i = 0; i < 60; i++) {
      const x = (i * 53 + Math.sin(i) * 40 + t * (8 + (i % 5) * 3)) % (Bio.W + 10) - 5, y = (i * 37 + t * (16 + (i % 7) * 4)) % (Bio.H + 10) - 5;
      R(g, x, y, i % 3 ? 1 : 2, i % 3 ? 2 : 2, [COR.amarelo, COR.rosa, COR.azulC, COR.verdeC][i % 4]);
    }
  }
  Bio.fundoFesta = fundoFesta;

  /* ================================================================ estrelas pela quantidade de erros */
  Bio.estrelasPorErros = (erros) => (erros <= 0 ? 3 : erros <= 2 ? 2 : 1);
})();
