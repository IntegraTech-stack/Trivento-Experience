/* Trivento Experience — o COMEÇO DO JOGO, em cenas de cinema. Uma sequência só, sem menu no meio:

     o mapa do Brasil → o TÍTULO (qualquer tecla, clique ou toque = Jogar) → a tela preta com "Confins · 6h da
     manhã" → o aeroporto visto de cima, amanhecendo → o boneco na calçada (maps/confins-entrada.js)

   São dois filmes com o mesmo projetor: CENAS (o mapa e o título) e CONFINS (a tela preta e o aeroporto).
   (Não confundir com maps/abertura.js, que é a viagem de carro do lago até a faculdade.)

   QUANDO TOCAM (quem decide é main.js)
     o mapa:     só na primeira vez em cada navegador (localStorage: 'trivento-abertura-vista') ou com ?abertura=1
     o título:   sempre (é a tela inicial do jogo)
     Confins:    em toda partida nova. Quem tem um jogo salvo vai do título direto para onde parou.
   O filme antigo de Confins (maps/confins.js) e a tela de nuvens (ui/menu.js) não aparecem mais.

   DESATIVADAS: a decolagem e o pouso (o voo já acontece dentro do jogo). O código delas continua aqui; para
   voltar, tire as barras // das linhas delas em CENAS.

   PARA MUDAR TEXTOS E TEMPOS: mexa só em CENAS, CONFINS, ROTA e TITULO, logo aqui embaixo.
   "dur" é a duração da cena em segundos: a cena inteira estica ou encolhe junto.

   TUDO É REAPROVEITADO DO JOGO (nenhum mapa é alterado; aqui só se copiam os desenhos):
     o aeroporto visto de cima assets/img/confins-foto.png e maps/confins.js (DL.Confins: as faixas da rodovia)
     o terminal ao longe       maps/confins-entrada-arte.js (DL.CEArte)
     o avião                   maps/aeroporto-aviao.js      (DL.AviaoModelo)
     o mapa do Brasil, a fonte maps/aeroporto-mapa.js       (DL.MapaBrasil)
     as unidades               maps/aeroporto.js            (DL.Aeroporto.UNIDADES)
     o céu do lago             maps/lago-ceu.js             (DL.Lago.band)
     nuvens, céu e título      ui/menu.js                   (DL.CeuMenu) e engine/nuvens.js (DL.Nuvens)
     árvores                   maps/abertura-pecas.js       (DL.Pecas)

   COMO É DESENHADO: três telas pequenas em pixel art (uns 270 px de altura), ampliadas com pixels nítidos:
     arte    o cenário (passa pela câmera: zoom, panorâmica e tremor)
     letras  os textos e as barras pretas (ficam parados)
     tela    a tela de verdade, onde as duas são juntadas

   Para testar: DL.AberturaCinema.congela(12) para no segundo 12; congela(null) solta. */
(function () {
  'use strict';
  const DL = window.DL;

  /* ================================================================== */
  /* 1. O ROTEIRO — troque textos e tempos aqui                           */
  /* ================================================================== */
  // entra / sai: 'preto' (fade), 'clarao' (corte com flash), 'nuvens' (as nuvens fecham e abrem) ou null
  const CENAS = [ // a abertura
    { id: 'mapa', nome: 'O mapa do Brasil', dur: 8.0, entra: 'nuvens', sai: 'preto', texto: 'Uma jornada pelas unidades da Faculdade Serra Dourada' },
    // DESATIVADAS (para voltar, tire as barras; a decolagem pode ir para antes do mapa):
    // { id: 'decolagem', nome: 'Decolagem', dur: 5.0, entra: 'preto', sai: 'nuvens', texto: '' },
    // { id: 'pouso', nome: 'Pouso em Canaã', dur: 5.6, entra: 'clarao', sai: 'preto', texto: 'Canaã dos Carajás - PA' }, // (com ela, o mapa sai em 'clarao')
    { id: 'titulo', nome: 'Título', dur: 4.0, entra: 'preto', sai: null, texto: '' }, // (depois dos 4 s fica esperando a tecla)
  ];
  const CONFINS = [ // depois do título: a tela preta e o aeroporto
    { id: 'amanhecer', nome: 'Amanhecer em Confins', dur: 7.0, entra: 'preto', sai: 'preto', texto: 'Confins · 6h da manhã' },
  ];
  const PRETO = 2.6; // Confins: quantos segundos a tela fica preta, só com o texto, antes de o aeroporto aparecer
  // de onde a linha pontilhada sai
  const ORIGEM = { nome: 'Belo Horizonte', lado: 'direita' };
  // as unidades, na ordem em que acendem. unidade = o id em aeroporto.js (UNIDADES), de onde vem o lugar no mapa.
  // lado = de que lado do ponto fica o nome. Para dar nome à 4ª unidade, troque o "Em breve" (e, para ela sair do
  // meio do mapa, ponha lon e lat nela: { unidade: 'u4', nome: 'Cidade - UF', lon: -50, lat: -10, ... })
  const ROTA = [
    { unidade: 'lorena', nome: 'Lorena - SP', lado: 'direita' },
    { unidade: 'altamira', nome: 'Altamira - PA', lado: 'esquerda' },
    { unidade: 'u4', nome: 'Em breve', lado: 'esquerda' },
    { unidade: 'canaa', nome: 'Canaã dos Carajás - PA', lado: 'direita', destino: true }, // o destino: brilho maior
  ];
  const TITULO = {
    linhas: ['TRIVENTO', 'EXPERIENCE'],        // numa tela larga vira uma linha só (letras sem acento)
    frase: 'Viva a faculdade antes de chegar nela',
    tecla: 'Pressione qualquer tecla para começar',
    toque: 'Toque na tela para começar',      // no celular
  };
  const PULAR = 'Pular';
  const BARRA = 0.1;       // altura de cada barra preta (fração da tela)
  const TREMOR = 0.45;     // o tremor da câmera na decolagem (0 = nenhum; 1.5 = forte)
  const LETRAS_SEG = 24;   // máquina de escrever: letras por segundo

  /* ================================================================== */
  /* 2. Ferramentas                                                      */
  /* ================================================================== */
  const CHAVE = 'trivento-abertura-vista';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const vai = (a, b, x) => clamp((x - a) / (b - a), 0, 1);                           // 0 → 1 em linha reta
  const suave = (a, b, x) => { const k = vai(a, b, x); return k * k * (3 - 2 * k); }; // 0 → 1 suave nas pontas
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const ctx = (c) => { const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return g; };
  const R = (g, x, y, w, h, cor) => { g.fillStyle = cor; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const sorte = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }; // sempre o mesmo número para o mesmo i
  const calmo = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const toque = () => !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  function jaViu() { try { return localStorage.getItem(CHAVE) === '1'; } catch (_) { return false; } }
  function marcaVista() { try { localStorage.setItem(CHAVE, '1'); } catch (_) { /* modo privado: vale só nesta visita */ } }

  // um disco de pixels
  function disco(g, cx, cy, r, cor) {
    g.fillStyle = cor; cx = Math.round(cx); cy = Math.round(cy);
    for (let dy = -r; dy <= r; dy++) { const w = Math.round(Math.sqrt(r * r - dy * dy)); g.fillRect(cx - w, cy + dy, 2 * w + 1, 1); }
  }
  // um brilho redondo em degraus (pixel art), pintado uma vez por cor e tamanho; somar com 'lighter'
  const BRILHOS = {};
  function brilho(g, x, y, r, cor, a) {
    if (a <= 0.01) return;
    const k = cor + r;
    if (!BRILHOS[k]) {
      const c = BRILHOS[k] = mk(2 * r + 1, 2 * r + 1), q = ctx(c);
      q.globalAlpha = 0.16;
      for (let i = 0; i < 6; i++) disco(q, r, r, Math.max(1, Math.round(r * Math.pow(1 - i / 6, 1.35))), cor);
    }
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(a, 0, 1);
    g.drawImage(BRILHOS[k], Math.round(x) - r, Math.round(y) - r); g.restore();
  }

  /* ---------- textos em fonte pixel (a fonte com acentos do painel de destinos) ---------- */
  const LINHAS = new Map();
  function linhaPronta(s, cor) { // a linha pintada uma vez, com contorno escuro
    const k = cor + '|' + s;
    if (!LINHAS.has(k)) {
      const F = DL.MapaBrasil.fonte, c = mk(F.largura(s, 1) + 3, 14);
      F.textoC(ctx(c), s, 1, 4, cor, '#0b0a18', 1);
      LINHAS.set(k, c);
    }
    return LINHAS.get(k);
  }
  // quebra o texto em linhas que caibam em max pixels
  function quebra(s, max) {
    const F = DL.MapaBrasil.fonte, out = [];
    let l = '';
    for (const p of s.split(' ')) { const n = l ? l + ' ' + p : p; if (l && F.largura(n, 1) > max) { out.push(l); l = p; } else l = n; }
    out.push(l);
    return out;
  }
  // o tamanho da letra: 1, 2, 3... para nunca ficar menor que "min" pixels da página (celular) 
  const tamLetra = (min) => Math.max(1, Math.ceil(min / (7 * V.css) - 0.15));
  // o: { x, y (o meio do bloco, ou a ponta se lado), k (tamanho), cor, mostra (0..1: máquina de escrever), alfa, lado }
  function escreve(g, s, o) {
    if (!s || o.alfa <= 0) return;
    const k = o.k || 1, ls = o.lado ? [s] : quebra(s, (V.W - 20) / k), AL = 11;
    const total = [...s].length; let falta = Math.ceil(total * (o.mostra == null ? 1 : clamp(o.mostra, 0, 1)));
    g.globalAlpha = o.alfa == null ? 1 : o.alfa;
    ls.forEach((l, i) => {
      const c = linhaPronta(l, o.cor || '#fff6dc'), n = [...l].length, m = Math.min(n, falta);
      falta -= n + 1;
      if (m <= 0) return;
      const w = c.width * k, x = o.lado ? clamp(o.lado === 'direita' ? o.x : o.x - w, 3, Math.max(3, V.W - w - 3)) : o.x - w / 2; // (os nomes do mapa nunca saem da tela)
      const y = o.y + (i - (ls.length - 1) / 2) * AL * k - 7.5 * k, sw = m >= n ? c.width : m * 6 + 1;
      g.drawImage(c, 0, 0, sw, c.height, Math.round(x), Math.round(y), sw * k, c.height * k);
      if (m < n) R(g, x + (m * 6 + 2) * k, y + 4 * k, 3 * k, 7 * k, o.cor || '#fff6dc'); // o cursor
    });
    g.globalAlpha = 1;
  }
  const mostra = (s, t, ini) => (V.calmo ? (t >= ini ? 1 : 0) : clamp(((t - ini) * LETRAS_SEG) / Math.max(1, [...s].length), 0, 1));

  /* ================================================================== */
  /* 3. As peças (montadas uma vez, antes de a abertura começar)          */
  /* ================================================================== */
  // V: medidas da tela. W × H = a tela pequena; S = pixels de verdade por pixel de arte; css = pixels da página por pixel de arte
  const V = { W: 0, H: 0, S: 1, css: 1, calmo: false, tela: null, tg: null, arte: null, g: null, letras: null, lg: null };
  const PC = {};   // as peças que não dependem do tamanho da tela
  const TM = {};   // as que dependem (céus): refeitas quando a janela muda de tamanho

  // a fachada do terminal "de frente": o desenho do jogo é isométrico (a parede desce 1 px a cada 2);
  // copiando coluna por coluna e desfazendo essa descida, a mesma fachada fica reta, vista de longe
  function endireita(spr, x0, x1, y1, h) {
    const w = x1 - x0, c = mk(w, h), g = ctx(c);
    for (let u = 0; u < w; u++) g.drawImage(spr.c, x0 + u - y1 - spr.X0, Math.ceil((x0 + u + y1) / 2) - h - spr.Y0, 1, h, u, 0, 1, h);
    return c;
  }
  const usa = (...ids) => E.cenas.some((c) => ids.includes(c.id)); // alguma destas cenas está no filme que vai tocar?
  function pecas() { // (só o que o filme usa, uma vez: a cutscene de Confins começa sem esperar o mapa do Brasil)
    if (!PC.nuvens) pecasNuvens();
    if (usa('amanhecer')) carregaFoto();
    if (usa('mapa') && !PC.mapa) pecasMapa();
    if (usa('decolagem', 'pouso') && !PC.terminal) pecasVoo();
  }
  function pecasNuvens() {
    const CM = DL.CeuMenu;
    // as nuvens do menu, por camada (longe, meio, perto)
    PC.nuvens = [[], [], [], []];
    CM.MODELOS.forEach(([w, h, l], i) => { for (const s of CM.fazNuvem(i * 37 + 11, w, h, CM.PALETAS[l])) PC.nuvens[l].push(s); });
    if (DL.Nuvens) DL.Nuvens.desenha(ctx(mk(8, 8)), 8, 8, 0, 0, 0); // pinta as nuvens que cobrem a tela (uma vez)
  }
  function pecasVoo() { // o terminal ao longe, o avião e as árvores: a decolagem e o pouso
    const CA = DL.CEArte, T = DL.T, TE = CA.L.TERM, P = DL.Pecas;
    PC.terminal = endireita(CA.terminal(), TE.x0 * T, TE.x1 * T, TE.y1 * T, TE.h + 3);
    PC.terminalLonge = mk(PC.terminal.width * 0.42, PC.terminal.height * 0.42); // (reduzido com suavização: o letreiro não vira ruído)
    const tl = PC.terminalLonge.getContext('2d'); tl.imageSmoothingEnabled = true; tl.imageSmoothingQuality = 'high'; tl.drawImage(PC.terminal, 0, 0, PC.terminalLonge.width, PC.terminalLonge.height);
    PC.aviaoPouso = DL.AviaoModelo.lado({ trem: 1 });
    PC.aviaoVoo = DL.AviaoModelo.lado({ trem: 0 });
    PC.aviaoLonge = DL.AviaoModelo.lado({ trem: 1, k: 0.25 });
    // onde as rodas encostam no chão (a linha mais baixa pintada do avião)
    const a = PC.aviaoPouso, d = ctx(a).getImageData(0, 0, a.width, a.height).data;
    PC.rodas = a.height - 40;
    busca: for (let y = a.height - 1; y > 40; y--) for (let x = 0; x < a.width; x++) if (d[(y * a.width + x) * 4 + 3] > 90) { PC.rodas = y + 1 - 40; break busca; }
    // a mata em silhueta, árvores e palmeiras (as peças da viagem de carro)
    PC.mata = P.mata(3, 320, 34, ['#1d3a30', '#2a4d38']);
    PC.arvores = [44, 58, 66, 60, 70, 62, 72, 64].map((h, i) => P.arvoreG(i + 3, h)); // a margem do lago
    PC.palmeiras = [P.palmeira(2, 44, 1.5), P.palmeira(5, 54, 1.7), P.palmeira(9, 38, 1.4)];
    PC.arbustos = [P.arbusto(1, 30), P.arbusto(4, 40), P.arbusto(7, 24)];
  }
  function pecasMapa() {
    // o mapa do Brasil (sem a moldura do painel) e onde fica cada cidade nele
    const MB = DL.MapaBrasil, UN = DL.Aeroporto.UNIDADES, AE = MB.AEROPORTO;
    const lugares = MB.layout(UN), p0 = MB.projeta(AE.lon, AE.lat);
    PC.mapa = mk(MB.W, MB.H);
    const mg = ctx(PC.mapa); mg.drawImage(MB.mapa(), 0, 0);
    // (nesta cópia, a plaquinha "VOCÊ ESTÁ AQUI" do painel sai: o terreno logo acima dela cobre o lugar)
    const lp = MB.fonte.largura('VOCÊ ESTÁ AQUI · ' + AE.sigla, 0) + 14, xp = Math.round(p0[0]) - 24 - lp, yp = Math.round(p0[1]) - 8;
    mg.drawImage(MB.mapa(), xp, yp - 18, lp + 6, 18, xp, yp, lp + 6, 18);
    PC.origem = { x: Math.round(p0[0]), y: Math.round(p0[1]), nome: ORIGEM.nome, lado: ORIGEM.lado };
    PC.rota = ROTA.map((r) => {
      const l = lugares.find((q) => q.u.id === r.unidade) || lugares[0], p = r.lon != null ? MB.projeta(r.lon, r.lat) : [l.x, l.y];
      return Object.assign({ x: Math.round(p[0]), y: Math.round(p[1]), mini: MB.miniatura(l.u.regiao || 'misterio', true, 0, true), apagada: MB.miniatura(l.u.regiao || 'misterio', false, 0, false) }, r);
    });
    // a linha pontilhada: um arco de pixels por trecho (o meio de cada arco sobe um pouco)
    let de = PC.origem;
    for (const r of PC.rota) {
      const mx = (de.x + r.x) / 2, my = (de.y + r.y) / 2, d2 = Math.hypot(r.x - de.x, r.y - de.y), cx = mx + (r.y - de.y) * 0.16, cy = my - (r.x - de.x) * 0.16;
      r.pts = [];
      const n = Math.max(4, Math.round(d2));
      for (let i = 0; i <= n; i++) { const k = i / n, q = 1 - k; r.pts.push([q * q * de.x + 2 * q * k * cx + k * k * r.x, q * q * de.y + 2 * q * k * cy + k * k * r.y]); }
      de = r;
    }
  }

  // o céu do amanhecer em 5 quadros, do azul da noite ao laranja (pontilhado, como o céu do menu)
  const CEUS = [
    ['#060a1e', '#091029', '#0d1736', '#121f44', '#182852', '#1f3160', '#283b6c', '#334677', '#3f5180'],
    ['#0e1742', '#1a2054', '#2f2a66', '#533672', '#86446f', '#bd5663', '#e07650', '#f09a52', '#fbc070'],
    ['#24346e', '#3c3f80', '#63508c', '#97608a', '#cb7078', '#ee8a5e', '#faa850', '#fdc86a', '#ffe9a6'],
  ].map((l) => l.map(rgb));
  function ceuAmanhecer(W, H, hz, k) {
    const c = mk(W, H), g = ctx(c), img = g.createImageData(W, H), d = img.data, a = CEUS[k < 0.5 ? 0 : 1], b = CEUS[k < 0.5 ? 1 : 2], f = k < 0.5 ? k * 2 : k * 2 - 1;
    const cor = a.map((x, i) => x.map((v, j) => Math.round(lerp(v, b[i][j], f)))), sx = W * 0.72;
    for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o += 4) {
      const dx = (x - sx) / (H * 0.9), dy = (y - hz) / (H * 0.42), v = 7.2 * Math.pow(clamp(y / hz, 0, 1), 1.25) + k * 2.4 * Math.exp(-(dx * dx + dy * dy) * 2);
      const q = cor[clamp(Math.floor(v + 0.5 + (BAYER[(x & 3) + (y & 3) * 4] / 16 - 0.5) * 0.7), 0, 8)];
      d[o] = q[0]; d[o + 1] = q[1]; d[o + 2] = q[2]; d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const out = mk(W, H); ctx(out).drawImage(c, 0, 0); // (cópia: a tela lida pixel a pixel fica lenta para desenhar)
    return out;
  }
  function medidas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3), vw = Math.max(200, window.innerWidth), vh = Math.max(160, window.innerHeight);
    const S = Math.max(1, Math.round((vh * dpr) / 270)), W = Math.ceil((vw * dpr) / S), H = Math.ceil((vh * dpr) / S);
    if (V.W === W && V.H === H && V.S === S) return;
    Object.assign(V, { W, H, S, css: S / dpr });
    for (const c of [V.arte, V.letras]) { c.width = W; c.height = H; }
    V.tela.width = W * S; V.tela.height = H * S;
    V.tela.style.width = W * V.css + 'px'; V.tela.style.height = H * V.css + 'px';
    for (const g of [V.g, V.lg, V.tg]) g.imageSmoothingEnabled = false;
    V.yc = Math.round(H * 0.74);  // a linha do chão na decolagem
    if (usa('decolagem')) TM.ceus = [0, 0.25, 0.5, 0.75, 1].map((k) => ceuAmanhecer(W, H, V.yc, k));
    if (usa('pouso')) { TM.ceuTarde = DL.CeuMenu.fazCeu(W, H); TM.clarao = DL.CeuMenu.fazClarao(W, H); }
    TM.mundo = mk(W, H); TM.mg = ctx(TM.mundo);
    TM.lagoH = Math.round(H * 0.6);
    TM.lago = mk(W, TM.lagoH); TM.qg = ctx(TM.lago);
    botaoPular();
  }
  function ceuEm(g, k) { // o céu do amanhecer no instante k (0..1), misturando dois quadros vizinhos
    const v = clamp(k, 0, 1) * (TM.ceus.length - 1), i = Math.min(TM.ceus.length - 2, Math.floor(v));
    g.globalAlpha = 1; g.drawImage(TM.ceus[i], 0, 0);
    if (v - i > 0.01) { g.globalAlpha = v - i; g.drawImage(TM.ceus[i + 1], 0, 0); g.globalAlpha = 1; }
  }
  // uma faixa que se repete de lado a lado, andando x pixels
  function faixa(g, img, x, y) { const w = img.width; for (let i = -(((Math.round(x) % w) + w) % w); i < V.W; i += w) g.drawImage(img, i, Math.round(y)); }
  // pontinhos de luz flutuando (poeira dourada)
  function poeira(g, t, n, a, cor) {
    if (V.calmo) n = n >> 1;
    g.fillStyle = cor || '#ffe9a6';
    for (let i = 0; i < n; i++) {
      const x = (sorte(i) * V.W + t * (3 + sorte(i + 50) * 7) + Math.sin(t * 0.8 + i) * 4) % V.W, y = V.H * (0.15 + sorte(i + 100) * 0.75) - t * (1 + sorte(i + 150) * 4);
      const b = 0.5 + 0.5 * Math.sin(t * (1 + sorte(i + 200) * 1.6) + i * 2.1);
      if (b < 0.25) continue;
      g.globalAlpha = a * b; const q = i % 7 === 0 ? 2 : 1; g.fillRect(Math.round(x), Math.round(y), q, q);
    }
    g.globalAlpha = 1;
  }

  /* ================================================================== */
  /* 4. AS CENAS                                                         */
  /* Cada uma recebe t (segundos desde o começo da cena, no ritmo de      */
  /* "base") e devolve a câmera: { z: zoom, x, y: centro (0..1), tremor } */
  /* ================================================================== */
  const CENA = {};

  /* ---------- A CUTSCENE DE CONFINS: o amanhecer, visto de cima ----------
     Texto no preto; o preto abre na vista aérea do aeroporto (a imagem do jogo, assets/img/confins-foto.png),
     ainda de madrugada, com as janelas, os postes e a pista acesos. A luz vai do azul ao laranja enquanto a
     câmera chega devagar ao terminal, como um drone. Um avião taxia na pista, os carrinhos de bagagem cruzam o
     pátio e os carros passam na rodovia. Tudo é medido em pixels da foto (539 × 360). */
  const FW = 539, FH = 360, FOTO_CREDITO = 'Foto: BH Airport / Google Maps';
  const FOTO = { foto: null, frente: null, ok: 0, erro: false, arte: null, luzes: null };
  function carregaFoto() {
    if (FOTO.foto) return;
    for (const n of ['foto', 'frente']) {
      const im = FOTO[n] = new Image();
      im.onload = () => { FOTO.ok++; }; im.onerror = () => { FOTO.erro = true; };
      im.src = 'assets/img/confins-' + n + '.png';
    }
    setTimeout(() => { if (FOTO.ok < 2) FOTO.erro = true; }, 8000); // nunca fica esperando para sempre
  }
  // os aviões parados na foto, com as cores do jogo no lugar das pinturas: [x, y, largura, altura, o vermelho vira, o azul vira]
  const PINTURAS = [
    [226, 56, 10, 9, '#f6ead6', '#fe0178'], [214, 60, 13, 11, '#f6ead6', null], // o de corpo vermelho: corpo branco, cauda rosa
    [453, 60, 9, 5, '#f6ead6', '#fe0178'], [446, 60, 12, 9, '#f6ead6', null],
    [267, 59, 4, 10, '#f4ae43', null], [366, 86, 3, 6, '#fe0178', null], [401, 39, 4, 5, '#f4ae43', null], [417, 90, 3, 7, '#fe0178', null],
    [323, 62, 7, 13, null, '#f4ae43'], [176, 32, 5, 7, null, '#fe0178'], [413, 103, 6, 6, '#8d93a3', null], [404, 102, 5, 5, '#8d93a3', null], [510, 141, 18, 9, '#8d93a3', null],
  ];
  // as luzes de chão da madrugada: [x, y, raio, força]
  const POSTES = [
    [349, 24, 15, 0.7], [389, 108, 15, 0.8], [465, 130, 15, 0.8], [453, 46, 14, 0.7], [487, 56, 14, 0.7], [300, 70, 15, 0.6], [240, 72, 14, 0.6], [150, 34, 14, 0.6], // o pátio
    [196, 138, 11, 0.8], [222, 150, 12, 0.9], [252, 158, 12, 0.9], [284, 160, 10, 0.7], [316, 166, 9, 0.7], [352, 158, 9, 0.7], [120, 96, 11, 0.7], [160, 118, 11, 0.7], [84, 80, 10, 0.6], // a porta e as avenidas
    [60, 110, 12, 0.6], [100, 122, 12, 0.6], [180, 178, 11, 0.6], [222, 190, 11, 0.6], [264, 202, 11, 0.6], [300, 212, 11, 0.6], // os estacionamentos
    [386, 184, 13, 0.6], [424, 192, 13, 0.6], [466, 200, 13, 0.6], [506, 208, 13, 0.6], [396, 222, 12, 0.6], [440, 232, 12, 0.6], [486, 244, 12, 0.6],
  ];
  const PISTA = (x) => 15.5 + (x - 400) * 0.177; // o meio da pista, no canto de cima
  // a foto com as cores trocadas e a camada das luzes acesas (feitas uma vez)
  function preparaFoto() {
    const c = FOTO.arte = mk(FW, FH), g = ctx(c); g.drawImage(FOTO.foto, 0, 0);
    const img = g.getImageData(0, 0, FW, FH), d = img.data, l = FOTO.luzes = mk(FW, FH), lg = ctx(l);
    for (const [x0, y0, w, h, verm, azul] of PINTURAS) for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const o = (y * FW + x) * 4, r = d[o], gr = d[o + 1], b = d[o + 2];
      const cor = verm && r - gr > 45 && r - b > 35 ? verm : azul && b - r > 25 && r < 130 ? azul : null;
      if (cor) { const q = rgb(cor), k = cor === '#f6ead6' ? clamp(0.8 + r / 900, 0, 1) : 1; d[o] = q[0] * k; d[o + 1] = q[1] * k; d[o + 2] = q[2] * k; }
    }
    g.putImageData(img, 0, 0);
    for (const [x, y, r, a] of POSTES) { // cada poste: uma mancha de luz achatada no chão, pontilhada na borda, e a lâmpada em cima
      for (let dy = -r; dy <= r; dy++) for (let dx = -r * 2; dx <= r * 2; dx++) {
        const f = 1 - Math.hypot(dx / 1.7, dy) / r, q = Math.floor(f * 4 + BAYER[((x + dx) & 3) + ((y + dy) & 3) * 4] / 16); // (em degraus, como o céu do menu)
        if (q > 0) { lg.globalAlpha = a * 0.15 * Math.min(4, q); R(lg, x + dx, y + dy, 1, 1, '#ff9a3c'); }
      }
      lg.globalAlpha = 1; R(lg, x, y - 2, 1, 1, '#fff0c0'); R(lg, x - 1, y - 1, 3, 1, '#ffc870');
    }
    // as janelas: os vidros escuros da fachada e da entrada do terminal acendem, uns mais, outros menos
    for (let y = 108; y < 172; y++) for (let x = 190; x < 486; x++) {
      const fachada = x > 283 && y > 113 + (x - 283) * 0.165 && y < 134 + (x - 283) * 0.155, entrada = x < 300 && y > 128 && y > 122 + (x - 190) * 0.2 && y < 141 + (x - 190) * 0.22;
      const o = (y * FW + x) * 4; if (!(fachada || entrada) || d[o] + d[o + 1] + d[o + 2] > 190) continue;
      const s = sorte(Math.floor(x / 3) * 7 + Math.floor(y / 4) * 131); if (s < 0.22) continue;
      lg.globalAlpha = 0.45 + 0.55 * s; R(lg, x, y, 1, 1, s > 0.8 ? '#ffe9b0' : '#ffb95a');
    }
    lg.globalAlpha = 1;
  }
  // o avião que taxia: pequeno como os da foto, visto do mesmo ângulo, branco com a cauda rosa do jogo
  function aviaoTaxi() {
    const c = mk(48, 34), g = ctx(c), X = 22, Y = 18, branco = '#fbf1de', sombra = '#b4b0c0', inc = 0.177;
    const corpo = (px, dx, dy) => {
      for (let j = 0; j < 11; j++) { const w = Math.round(6 - j * 0.4); px(X - 3 + j * 1.35 + dx, Y - 1 - j * 0.9 + dy, w, 1, 'asa'); px(X - 3 + j * 0.3 + dx, Y + 1 + j + dy, w, 1, 'asa'); } // as asas
      for (let j = 0; j < 4; j++) { px(X + 11 + j * 1.3 + dx, Y + 1 - j + dy, 3, 1, 'asa'); px(X + 11 + j * 0.5 + dx, Y + 4 + j + dy, 3, 1, 'asa'); }
      for (let i = -15; i <= 15; i++) { const y = Y + i * inc + dy, f = i < -13 || i > 13 ? 1 : 0; px(X + i + dx, y - 1 + f, 1, 2 - f, 'corpo'); px(X + i + dx, y + 1, 1, 1, 'baixo'); } // o corpo
    };
    g.globalAlpha = 1; corpo((x, y, w, h) => R(g, x, y, w, h, '#4a4a66'), 4, 4); // a sombra no chão, para o mesmo lado das outras
    g.globalCompositeOperation = 'destination-in'; g.globalAlpha = 0.5; g.fillStyle = '#000'; g.fillRect(0, 0, 48, 34); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    corpo((x, y, w, h, q) => R(g, x, y, w, h, q === 'baixo' ? sombra : branco), 0, 0);
    R(g, X - 1, Y - 4, 3, 2, '#6a6f82'); R(g, X - 3, Y + 4, 3, 2, '#6a6f82'); R(g, X - 13, Y - 3, 2, 1, '#2c3350'); // os motores e o vidro da frente
    for (let j = 0; j < 7; j++) R(g, X + 11 + j * 0.7, Y + 1 - j, 3, 1, '#fe0178'); // a cauda
    return { c, X, Y };
  }
  // tudo o que aparece na foto, ampliado por um número inteiro: os pixels ficam nítidos e o zoom, liso
  function aereo() {
    if (FOTO.ok < 2) return null;
    if (!FOTO.arte) preparaFoto();
    const K = clamp(Math.ceil((V.tela.width * 1.45) / FW), 2, 5);
    if (TM.aereo && TM.aereo.K === K) return TM.aereo;
    const amplia = (c) => { const o = mk(c.width * K, c.height * K); ctx(o).drawImage(c, 0, 0, o.width, o.height); return o; };
    const peca = (w, h, pinta) => { const c = mk(w, h); pinta(ctx(c)); return { c: amplia(c), w, h }; };
    const carro = (dir, cor, teto) => peca(6, 3, (g) => { R(g, 1, 0, 4, 1, cor); R(g, 2, 1, 4, 1, cor); R(g, 2, 0, 2, 1, teto); R(g, 3, 1, 1, 1, teto); R(g, dir > 0 ? 4 : 2, 1, 1, 1, '#3a4254'); R(g, 1, 2, 5, 1, 'rgba(10,12,30,0.35)'); });
    const cores = [['#e9e7e2', '#fbf8f0'], ['#b7bbc0', '#cfd2d6'], ['#3a3e48', '#555a66'], ['#6f747c', '#858a91'], ['#3b4f78', '#4d6390'], ['#a5453c', '#bd5a50']];
    const tx = aviaoTaxi();
    return (TM.aereo = {
      K, foto: amplia(FOTO.arte), frente: amplia(FOTO.frente), luzes: amplia(FOTO.luzes),
      carros: { 1: cores.map((c) => carro(1, ...c)), '-1': cores.map((c) => carro(-1, ...c)) },
      trem: peca(15, 6, (g) => { R(g, 1, 4, 14, 1, 'rgba(40,36,60,0.4)'); for (let i = 0; i < 3; i++) { R(g, i * 4, i * 0.8, 3, 2, ['#fe0178', '#3f7fd0', '#2f8a78'][i]); R(g, i * 4, i * 0.8 + 2, 3, 1, '#4a4a5c'); } R(g, 12, 2, 3, 2, '#f4ae43'); R(g, 13, 2, 1, 1, '#fff6dc'); R(g, 12, 4, 3, 1, '#3a3a48'); }),
      taxi: { c: amplia(tx.c), w: tx.c.width, h: tx.c.height, X: tx.X, Y: tx.Y },
    });
  }
  // a câmera, em pixels da foto: a vista inteira → perto do terminal. Conta só a área entre as barras pretas.
  function camAerea(t) {
    const k = V.calmo ? 0.35 : suave(0.6, 8, t), alt = V.H * (1 - 2 * BARRA), cobre = Math.max(V.W / FW, alt / FH);
    const perto = clamp(alt / cobre / 172, 1.1, 1.42), z = cobre * lerp(1, perto, k), vw = V.W / z / 2, vh = alt / z / 2; // (tela muito larga: chega menos perto, para caber da pista ao terminal)
    return { z, x: clamp(lerp(290, 306, k), vw, FW - vw), y: clamp(Math.min(lerp(136, 90, k), vh + 3), vh, FH - vh) };
  }
  const ATRASO = PRETO - 1.75; // (o amanhecer foi feito para 1,75 s de preto; com mais preto, ele começa mais tarde)
  CENA.amanhecer = { base: 6 + ATRASO, escuroAte: PRETO, direto(tg, t) {
    t -= ATRASO;
    const A = aereo(); if (!A) return; // (sem a imagem: só o texto, e a cena passa mais cedo)
    const c = camAerea(t), z = c.z * V.S, dia = suave(1.7, 5.7, t), noite = 1 - dia, TW = V.tela.width, TH = V.tela.height;
    const poe = (p, x, y) => tg.drawImage(p.c, x, y, p.w, p.h), naFoto = () => tg.setTransform(z, 0, 0, z, TW / 2 - c.x * z, TH / 2 - c.y * z);
    naFoto(); tg.imageSmoothingEnabled = true;
    tg.drawImage(A.foto, 0, 0, FW, FH);
    // os carrinhos de bagagem no pátio
    const trens = [[302 + t * 7, 1], [418 + t * 6, 0]].map(([x, i]) => [x, i ? 60 + (x - 302) * 0.2 : 78 + (x - 418) * 0.2]);
    for (const [x, y] of trens) poe(A.trem, x, y);
    // o avião taxiando
    const ax = 506 - t * 14, ay = PISTA(ax); poe(A.taxi, ax - A.taxi.X, ay - A.taxi.Y);
    // os carros na rodovia (as faixas do filme de Confins) e, por cima deles, as placas
    const farois = [];
    for (const fx of DL.Confins.FAIXAS) for (const [x0, cor] of fx.carros) for (const mais of [0, 130]) {
      const L = fx.x1 - fx.x0, x = ((((x0 + mais + fx.dir * fx.vx * (t + 30)) - fx.x0) % L) + L) % L + fx.x0, y = fx.m * x + fx.b;
      poe(A.carros[fx.dir][(cor + (mais ? 2 : 0)) % 6], x - 3, y - 1); farois.push([x, y, fx.dir, fx.m]);
    }
    for (const [x, y, w, h] of DL.Confins.FRENTE) tg.drawImage(A.frente, x * A.K, y * A.K, w * A.K, h * A.K, x, y, w, h);

    // a luz: o azul da madrugada, o rosa da alvorada e o laranja do sol, multiplicando a imagem inteira
    const tons = [[30, 40, 104], [124, 84, 138], [255, 212, 172]], u = dia * 2, i = u < 1 ? 0 : 1, f = u - i;
    tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalCompositeOperation = 'multiply';
    tg.fillStyle = 'rgb(' + tons[i].map((v, j) => Math.round(lerp(v, tons[i + 1][j], f))).join(',') + ')'; tg.fillRect(0, 0, TW, TH);
    // o sol baixo, vindo da esquerda (o lado de onde vêm as sombras da foto)
    tg.globalCompositeOperation = 'screen';
    const gr = tg.createRadialGradient(0, TH * 0.05, 0, 0, TH * 0.05, TW * (0.45 + 0.5 * dia)), a = Math.sin(Math.min(1, dia * 1.25) * Math.PI / 2);
    gr.addColorStop(0, 'rgba(255,150,60,' + (0.5 * a * (1 - 0.35 * dia)).toFixed(3) + ')'); gr.addColorStop(0.45, 'rgba(240,96,70,' + (0.24 * a * (1 - 0.35 * dia)).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(160,50,90,0)');
    tg.fillStyle = gr; tg.fillRect(0, 0, TW, TH);

    // o que está aceso: janelas, postes, farois e as luzes da pista, que vão se apagando com o dia
    naFoto(); tg.globalCompositeOperation = 'lighter';
    tg.globalAlpha = 0.95 * Math.pow(noite, 0.8); tg.drawImage(A.luzes, 0, 0, FW, FH);
    tg.globalAlpha = 0.9 * noite;
    for (const [x, y, dir, m] of farois) { tg.fillStyle = '#fff0c0'; tg.fillRect(x + dir * 3.5, y + dir * 3.5 * m - 0.5, 1.5, 1.5); tg.fillStyle = '#d83a2a'; tg.fillRect(x - dir * 3, y - dir * 3 * m - 0.5, 1, 1); }
    tg.globalAlpha = 1; tg.globalCompositeOperation = 'source-over';
    const acesa = 0.35 + 0.65 * noite;
    for (let n = 0; n < 15; n++) { // as luzes da pista piscam em sequência, correndo na frente do avião
      const x = 536 - n * 13, pisca = V.calmo ? 0.6 : Math.pow(0.5 + 0.5 * Math.cos((t * 1.3 - n / 7) * 6.2832), 3);
      for (const [lx, ly] of [[x, PISTA(x) - 8], [x, PISTA(x) + 9]]) {
        if (ly > PISTA(lx) && lx < 398) continue; // (ali a pista se abre para o pátio)
        brilhoLiso(tg, lx, ly, 5, '#ffb95a', acesa * (0.3 + 0.7 * pisca)); tg.globalAlpha = acesa * (0.45 + 0.55 * pisca); tg.fillStyle = '#fff6d0'; tg.fillRect(lx - 0.5, ly - 0.5, 1, 1); tg.globalAlpha = 1;
      }
    }
    // as luzes do avião: o farol na frente, a vermelha que pisca e o lampejo branco nas asas
    brilhoLiso(tg, ax - 19, ay - 3, 8, '#fff0c0', 0.35 + 0.6 * noite);
    if (t % 1 < 0.16) brilhoLiso(tg, ax, ay - 2, 6, '#ff4646', 1);
    if ((t + 0.45) % 1.1 < 0.08) { brilhoLiso(tg, ax + 10, ay - 8, 5, '#ffffff', 1); brilhoLiso(tg, ax, ay + 9, 5, '#ffffff', 1); }
    for (const [x, y] of trens) if ((t * 1.6 + x * 0.001) % 1 < 0.5) brilhoLiso(tg, x + 13, y + 1, 4, '#ffb030', 0.5 + 0.5 * noite);
    tg.setTransform(1, 0, 0, 1, 0, 0); tg.imageSmoothingEnabled = false;
  }, pinta(g, t) {
    t -= ATRASO;
    // na frente: fiapos de nuvem que a câmera atravessa ao descer, azuis de madrugada e dourados com o sol
    const { W, H } = V, dia = suave(1.7, 5.7, t), m = TM.mg, k = V.calmo ? 0 : suave(0.8, 8.5, t);
    m.globalAlpha = 1; m.globalCompositeOperation = 'source-over'; m.clearRect(0, 0, W, H);
    for (const [fx, fy, l, n] of [[0.02, 0.2, 3, 0], [0.99, 0.86, 3, 1], [0.1, 0.92, 2, 1]]) {
      const c = PC.nuvens[l][n % PC.nuvens[l].length], s = l === 3 ? 1.5 : 1; // saem da tela para os lados, como quem desce entre elas
      m.drawImage(c, Math.round(W * (fx + (fx - 0.5) * k * s) - c.width / 2 + t * 3), Math.round(H * (fy + (fy - 0.5) * k * s) - c.height / 2));
    }
    m.globalCompositeOperation = 'source-atop'; m.globalAlpha = 0.75 * (1 - dia); m.fillStyle = '#1a2358'; m.fillRect(0, 0, W, H); m.globalAlpha = 1; m.globalCompositeOperation = 'source-over';
    g.globalAlpha = 0.7; g.drawImage(TM.mundo, 0, 0); g.globalAlpha = 1;
    poeira(g, t, 34, 0.6 * dia);
    return { z: 1, x: 0.5, y: 0.5 };
  }, letras(g, t, c) {
    // "Confins · 6h da manhã": no meio da tela preta, e some quando o dia começa a clarear
    escreve(g, c.texto, { x: V.W / 2, y: V.H * 0.46, k: tamLetra(16), mostra: mostra(c.texto, t, 0.15), alfa: 1 - suave(PRETO, PRETO + 0.4, t) });
  } };
  // o mesmo brilho, em posição quebrada (para o que anda devagar não pular de pixel em pixel)
  function brilhoLiso(g, x, y, r, cor, a) { const fx = x - Math.round(x), fy = y - Math.round(y); g.save(); g.translate(fx, fy); brilho(g, x - fx, y - fy, r, cor, a); g.restore(); }

  /* ---------- DESATIVADA: decolagem ----------
     O avião acelera na pista, levanta o nariz e sobe; a câmera vai junto até as nuvens fecharem a tela. */
  CENA.decolagem = { base: 5, pinta(g, t) {
    const { W, H, yc } = V, av = PC.aviaoPouso;
    const u = Math.max(0, t - 0.2), d = 70 * u + 46 * u * u;              // quanto ele já andou na pista
    const ar = Math.max(0, t - 2.1), alto = 30 * Math.pow(ar, 2.35);      // a altura
    const yChao = yc + 10, yAv = yChao - PC.rodas, sobeTela = Math.min(alto, (yAv - H * 0.45) * suave(0, 1.9, ar)); // quanto ele sobe na tela
    const cam = alto - sobeTela;                                          // o resto quem sobe é a câmera
    ceuEm(g, 0.8 + 0.2 * vai(0, 4, t));
    const sx = W * 0.8, sy = yc - 70 + cam * 0.06;
    brilho(g, sx, sy, Math.round(H * 0.42), '#f9a83a', 0.7); disco(g, sx, sy, Math.round(H * 0.062), '#fddc8c'); disco(g, sx, sy, Math.round(H * 0.05), '#fff6d0');
    // ao longe: a mata e o terminal pequenino
    const yM = Math.round(yc - 30 + cam * 0.8); faixa(g, PC.mata, d * 0.05, yM); R(g, 0, yM + 33, W, H, '#55663a'); g.globalAlpha = 0.3; R(g, 0, yM + 6, W, H, '#f0a060'); g.globalAlpha = 1;
    const tr = PC.terminalLonge;
    g.drawImage(tr, Math.round(W * 0.2 - d * 0.12), Math.round(yc - 2 - tr.height + cam * 0.94));
    // o gramado e a pista (asfalto, faixa tracejada e as luzes de borda)
    const y0 = Math.round(yc - 2 + cam);
    if (y0 < H) {
      R(g, 0, y0, W, H, '#5f6b34'); R(g, 0, y0, W, 1, '#a8a848');
      for (let i = 0; i < 40; i++) { const x = ((sorte(i) * (W + 40) - d * 0.8) % (W + 40) + W + 40) % (W + 40) - 20; R(g, x, y0 + 2 + sorte(i + 20) * 4, 5, 1, '#8a8a48'); }
      R(g, 0, y0 + 7, W, 30, '#41434d'); R(g, 0, y0 + 7, W, 1, '#f4e0c4'); R(g, 0, y0 + 36, W, 1, '#f4e0c4');
      const passa = (passo, vel) => ((-d * vel) % passo + passo) % passo;
      for (let x = passa(64, 1) - 64; x < W; x += 64) R(g, x, y0 + 21, 34, 2, '#f1ead8');
      for (let i = 0; i < 26; i++) { const x = ((sorte(i + 80) * (W + 60) - d) % (W + 60) + W + 60) % (W + 60) - 40; R(g, x, y0 + 10 + sorte(i + 90) * 22, 10 + Math.min(40, u * 12), 1, '#363842'); } // marcas que viram riscos
      for (let x = passa(54, 1) - 54; x < W; x += 54) { R(g, x, y0 + 4, 2, 3, '#fff6d0'); brilho(g, x + 1, y0 + 5, 9, '#ffb95a', 0.6); }
      // na frente, mais rápido: a grama e as luzes do lado de cá
      for (let x = passa(81, 1.35) - 81; x < W; x += 81) { R(g, x, y0 + 40, 3, 4, '#fff6d0'); brilho(g, x + 1, y0 + 41, 14, '#ffb95a', 0.7); }
      // a sombra do avião, que fica no chão e some
      const fs = clamp(1 - alto / 130, 0, 1); g.globalAlpha = 0.35 * fs; disco2(g, W * 0.4, y0 + 13, 60 * (0.6 + 0.4 * fs), 3); g.globalAlpha = 1;
    }
    // as nuvens lá de cima, que descem quando a câmera sobe
    for (let i = 0; i < 30; i++) {
      const l = 1 + (i % 3 === 0 ? 1 : 0), c = PC.nuvens[l][i % PC.nuvens[l].length], p = l === 1 ? 0.55 : 0.85, vao = W + 200;
      const y = yc - 170 - sorte(i + 5) * 300 * p + cam * p * 1.3 - c.height, x = (((sorte(i + 11) * vao - d * p * 0.35) % vao) + vao) % vao - 180;
      if (y < H && y > -c.height) g.drawImage(c, Math.round(x), Math.round(y));
    }
    // o avião: o nariz levanta e ele sai do chão
    const ax = W * lerp(0.3, 0.42, suave(0, 4, t)), ang = -13 * suave(1.75, 3.1, t) * (Math.PI / 180), ay = yAv - sobeTela;
    g.save(); g.translate(Math.round(ax), Math.round(ay)); g.rotate(ang); g.drawImage(av, -av.width / 2, -40);
    const lz = av.luzes; if (lz) {
      if (t % 1.0 < 0.14) brilho(g, lz.beacon[0], lz.beacon[1], 8, '#ff4646', 1);
      if (t % 0.8 < 0.07) brilho(g, lz.strobe[0], lz.strobe[1], 12, '#ffffff', 1);
    }
    g.restore();
    // a poeira que fica para trás quando as rodas saem do chão
    if (ar > 0 && ar < 1.1) for (let i = 0; i < 14; i++) { g.globalAlpha = 0.5 * (1 - ar / 1.1); disco(g, ax - 20 - ar * (120 + sorte(i) * 130), yChao + cam - 3 - sorte(i + 4) * 10 * ar, 1 + Math.round(sorte(i + 8) * 3 * (0.5 + ar)), '#e8d2b4'); }
    g.globalAlpha = 1;
    poeira(g, t * 3, 24, 0.5);
    const forca = V.calmo ? 0 : TREMOR * vai(0.5, 1.9, t) * (1 - suave(2.5, 3.5, t)); // o tremor: cresce até sair do chão e passa
    const k = V.calmo ? 0 : suave(0, 5, t);
    return { z: lerp(1.16, 1.03, k), x: lerp(0.46, 0.5, k), y: lerp(0.62, 0.5, suave(1.8, 3.2, t)), tremor: forca };
  } };
  // uma sombra achatada
  function disco2(g, cx, cy, rx, ry) { g.fillStyle = '#0b0a18'; for (let dy = -ry; dy <= ry; dy++) { const w = Math.round(rx * Math.sqrt(1 - (dy * dy) / (ry * ry + 0.1))); g.fillRect(Math.round(cx - w), Math.round(cy + dy), 2 * w, 1); } }

  /* ---------- ABERTURA, CENA 1: o mapa do Brasil ----------
     As nuvens se abrem sobre o mapa do painel de destinos, em tamanho grande. A linha pontilhada sai de Belo
     Horizonte, passa pelas unidades (cada uma acende com um brilho e o nome) e termina em Canaã dos Carajás. */
  const ROTEIRO = { comeca: 1.3, termina: 6.1 }; // quando a linha sai e quando chega ao destino
  const passoRota = () => (ROTEIRO.termina - ROTEIRO.comeca) / PC.rota.length;
  const acende = (i) => ROTEIRO.comeca + (i + 1) * passoRota(); // o instante em que a unidade i acende
  const letraMapa = () => tamLetra(9); // o tamanho dos nomes e da frase de baixo
  const alturaFrase = () => (11 * quebra(CENAS.find((c) => c.id === 'mapa').texto, (V.W - 20) / letraMapa()).length + 12) * letraMapa(); // a faixa da frase
  function camMapa(t) { // a câmera em pixels do mapa: o país inteiro → perto da rota → Canaã
    const MW = PC.mapa.width, MH = PC.mapa.height, cobre = Math.max(V.W / MW, V.H / MH), fim = PC.rota[PC.rota.length - 1];
    const xs = PC.rota.map((r) => r.x).concat(PC.origem.x), ys = PC.rota.map((r) => r.y).concat(PC.origem.y);
    const mx = (Math.min(...xs) + Math.max(...xs)) / 2 + 12, alt = Math.max(...ys) - Math.min(...ys);
    // a rota inteira cabe entre a barra de cima e a frase de baixo (as miniaturas sobem uns 20 px acima do ponto)
    const al = alturaFrase(), livre = V.H * (1 - 2 * BARRA) - al, perto = Math.max(cobre * 1.05, Math.min((livre * 0.95) / (alt + 32), V.W / 250)), my = (Math.min(...ys) + Math.max(...ys)) / 2 - 8 + al / 2 / perto;
    const k1 = V.calmo ? 1 : suave(0.2, 3.2, t), k2 = V.calmo ? 0 : suave(acende(PC.rota.length - 2), 8.4, t);
    let z = lerp(cobre, perto, k1), x = lerp(180, mx, k1), y = lerp(MH / 2, my, k1);
    z = lerp(z, perto * 1.04, k2); x = lerp(x, lerp(mx, fim.x, 0.3), k2); 
    const vw = V.W / z / 2, vh = V.H / z / 2;
    return { z, x: clamp(x, vw, MW - vw), y: clamp(y, vh, MH - vh) };
  }
  CENA.mapa = { base: 8, direto(tg, t) {
    // (desenhado direto na tela, em pixels do mapa: assim o zoom é liso e o mapa continua em pixel art)
    const c = camMapa(t), z = c.z * V.S, N = PC.rota.length;
    tg.setTransform(z, 0, 0, z, V.tela.width / 2 - c.x * z, V.tela.height / 2 - c.y * z);
    tg.drawImage(PC.mapa, 0, 0);
    // o resto do mapa escurece um pouco, para a rota aparecer
    tg.globalAlpha = 0.3 * suave(0.8, 2, t); tg.fillStyle = '#060a1e'; tg.fillRect(0, 0, PC.mapa.width, PC.mapa.height); tg.globalAlpha = 1;
    // a sombra das nuvens passando
    tg.fillStyle = 'rgba(4,8,30,0.22)';
    for (let i = 0; i < 4; i++) { const x = (sorte(i + 2) * 480 + t * 9) % 560 - 60, y = 40 + sorte(i + 6) * 180; tg.fillRect(Math.round(x), Math.round(y), 52, 8); tg.fillRect(Math.round(x) + 9, Math.round(y) - 4, 30, 15); }
    // a linha pontilhada: um fio escuro embaixo e os traços dourados andando
    const anda = Math.floor(t * 9);
    let cab = null;
    PC.rota.forEach((r, i) => {
      const ini = acende(i) - passoRota(), k = suave(ini, acende(i) - 0.08, t);
      if (t < ini) return;
      const n = Math.floor(k * (r.pts.length - 1));
      for (let q = 0; q < 2; q++) for (let j = 0; j <= n; j++) {
        const x = Math.round(r.pts[j][0]), y = Math.round(r.pts[j][1]);
        if (!q) { tg.fillStyle = '#0a0c20'; tg.fillRect(x - 1, y - 1, 3, 3); } else if (((j - anda) % 5 + 5) % 5 < 3) { tg.fillStyle = r.destino ? '#ff8cc4' : '#ffe08a'; tg.fillRect(x, y, 1, 1); }
      }
      if (k < 1) cab = r.pts[n];
    });
    // Belo Horizonte: o ponto de partida, pulsando
    const o = PC.origem, pu = (t * 0.9) % 1;
    brilho(tg, o.x, o.y, 9, '#ffd27a', 0.8 * suave(0.6, 1.2, t)); tg.fillStyle = '#ffd27a'; tg.fillRect(o.x - 1, o.y - 1, 3, 3); tg.fillStyle = '#ffffff'; tg.fillRect(o.x, o.y, 1, 1);
    anel(tg, o.x, o.y, Math.round(pu * 9), '#ffd27a', (1 - pu) * 0.8);
    // as unidades: apagadas até a linha chegar; aí acendem com um brilho (a última, maior)
    PC.rota.forEach((r, i) => {
      const a = t - acende(i), G = r.destino ? 2.1 : 1, mw = r.mini.width, mh = r.mini.height;
      const x = r.x - (mw >> 1), y = r.y - mh + 1;
      if (a < 0) { tg.globalAlpha = 0.75 * suave(0.9, 1.6, t); tg.drawImage(r.apagada, x, y); tg.globalAlpha = 1; return; }
      const pula = V.calmo ? 0 : Math.round(Math.max(0, Math.sin(Math.min(1, a / 0.35) * Math.PI)) * 4), est = Math.exp(-a * 3.2);
      brilho(tg, r.x, r.y - 7, Math.round(22 * (r.destino ? 1.7 : 1)), r.destino ? '#fe0178' : '#f9a83a', (r.destino ? 0.22 : 0.3) + 0.08 * Math.sin(t * 4 + i) + est);
      if (r.destino) brilho(tg, r.x, r.y - 7, 24, '#ffd27a', 0.5 + 0.2 * Math.sin(t * 5) + est);
      tg.drawImage(r.mini, x, y - pula);
      for (let q = 0; q < (r.destino ? 3 : 1); q++) { const b = a - q * 0.28; if (b > 0 && b < 0.9) anel(tg, r.x, r.y - 7, Math.round(6 + b * 34 * G), r.destino ? '#ff7ab8' : '#fff3c0', 1 - b / 0.9); }
      // as faíscas (as estrelinhas do título do menu)
      const nf = r.destino ? 12 : 6; if (a < 1.1) for (let q = 0; q < nf; q++) { const an = (q / nf) * 6.283 + i, di = 6 + a * 30 * G * (0.7 + sorte(q) * 0.6); tg.globalAlpha = 1 - a / 1.1; tg.fillStyle = q & 1 ? '#fff3c0' : '#ffd27a'; tg.fillRect(Math.round(r.x + Math.cos(an) * di), Math.round(r.y - 7 + Math.sin(an) * di * 0.8), 1, 1); }
      tg.globalAlpha = 1;
    });
    // a ponta da linha: uma luz que viaja
    if (cab) { brilho(tg, cab[0], cab[1], 8, '#fff3c0', 1); tg.fillStyle = '#ffffff'; tg.fillRect(Math.round(cab[0]) - 1, Math.round(cab[1]) - 1, 2, 2); }
    tg.setTransform(1, 0, 0, 1, 0, 0);
    this.cam = c; this.N = N;
  }, pinta(g, t) {
    // na tela da arte ficam só as nuvens soltas passando na frente (as que se abrem são da transição)
    for (let i = 0; i < 3; i++) { const c = PC.nuvens[3][i % PC.nuvens[3].length], x = ((sorte(i + 40) * 900 + t * (16 + i * 6)) % (V.W + 560)) - 280; g.globalAlpha = 0.9 * suave(1.2, 2.2, t); g.drawImage(c, Math.round(x), i === 1 ? -Math.round(c.height * 0.5) : Math.round(V.H - c.height * (0.36 + i * 0.05))); }
    g.globalAlpha = 1;
    return { z: 1, x: 0.5, y: 0.5 };
  }, letras(g, t, c) {
    const cam = camMapa(t), k = letraMapa(), naTela = (p) => [V.W / 2 + (p.x - cam.x) * cam.z, V.H / 2 + (p.y - cam.y) * cam.z];
    const nome = (p, a, cor, kk, dy) => { if (a <= 0) return; const [x, y] = naTela(p), s = p.lado === 'esquerda' ? -1 : 1, m = p.mini ? 13 * cam.z : 6 * cam.z; escreve(g, p.nome, { x: x + s * m, y: y + dy * cam.z, k: kk, cor, lado: p.lado, alfa: suave(0, 0.3, a), mostra: V.calmo ? 1 : a * 2.6 }); };
    nome(PC.origem, t - 0.9, '#ffd27a', k, 0);
    PC.rota.forEach((r, i) => {
      const a = t - acende(i);
      if (!r.destino) return nome(r, a, '#fff3c0', k, -6);
      // o destino: letras maiores, em duas linhas, se couber
      const ls = quebra(r.nome, 80), G = naTela(r)[0] + 13 * cam.z + Math.max(...ls.map((l) => l.length)) * 6 * (k + 1) < V.W - 6 ? k + 1 : k;
      ls.forEach((l, j) => nome({ x: r.x, y: r.y, mini: r.mini, lado: r.lado, nome: l }, a - j * 0.35, '#ffffff', G, -6 + ((j - (ls.length - 1) / 2) * 11 * G) / cam.z));
    });
    // a frase de baixo, sobre uma faixa escura que some para cima
    const al = alturaFrase(), yb = V.H * (1 - BARRA), gr = g.createLinearGradient(0, yb - al * 1.5, 0, yb);
    gr.addColorStop(0, 'rgba(4,6,20,0)'); gr.addColorStop(0.55, 'rgba(4,6,20,0.8)'); gr.addColorStop(1, 'rgba(4,6,20,0.95)');
    g.globalAlpha = suave(1.3, 1.9, t); g.fillStyle = gr; g.fillRect(0, yb - al * 1.5, V.W, al * 1.5); g.globalAlpha = 1;
    escreve(g, c.texto, { x: V.W / 2, y: yb - al / 2, k, mostra: mostra(c.texto, t, 1.6), alfa: 1 });
  } };
  function anel(g, cx, cy, r, cor, a) { // um círculo de 1 px que cresce
    if (r < 1 || a <= 0) return;
    g.globalAlpha = clamp(a, 0, 1); g.fillStyle = cor;
    for (let i = 0, n = Math.max(8, Math.round(r * 5)); i < n; i++) { const an = (i / n) * 6.2832; g.fillRect(Math.round(cx + Math.cos(an) * r), Math.round(cy + Math.sin(an) * r * 0.8), 1, 1); }
    g.globalAlpha = 1;
  }

  /* ---------- DESATIVADA: pouso em Canaã ----------
     O avião desce pelas nuvens do pôr do sol; aparecem o céu, o sol e as montanhas do lago, com o reflexo na
     água. Ele cruza o sol com o trem de pouso aberto e some atrás das árvores da margem. */
  CENA.pouso = { base: 5.6, pinta(g, t) {
    const { W, H } = V, desce = suave(0.5, 2.7, t), hL = TM.lagoH, off = Math.round((1 - desce) * H * 0.95), LG = DL.Lago;
    R(g, 0, 0, W, H, LG.PAL.sky1); g.drawImage(TM.ceuTarde, 0, off - H + 4); // (o céu de cima sobe junto com o horizonte)
    for (let y = 0; y < 90; y++) { const q = y / 90; g.globalAlpha = Math.round(q * q * 12) / 12; R(g, 0, off - 90 + y, W, 1, LG.PAL.sky1); } // (e escurece até a cor do alto dele: sem emenda)
    g.globalAlpha = 1;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - desce; g.drawImage(TM.clarao, 0, 0); g.restore();
    // o horizonte do lago (o mesmo do jogo: céu em faixas, sol com anéis e montanhas)
    const q = TM.qg; q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1;
    LG.band(q, { canvas: { width: W, height: Math.round(hL / 0.4) } }, { band: 1, t });
    g.drawImage(TM.lago, 0, 0, W, hL - 2, 0, off, W, hL - 2);
    // a água: o horizonte de cabeça para baixo, em faixas que ondulam, e o azul da paleta do lago
    const P = LG.PAL, yA = off + hL - 3, sx = Math.round(W * 0.62);
    if (yA < H) {
      R(g, 0, yA, W, H, P.wa2);
      for (let y = 0; y < H - yA; y += 2) {
        const src = hL - 4 - Math.round(y * 1.25), prof = y / (H * 0.4), on = Math.round(Math.sin(y * 0.55 + t * 2.4) * (1 + prof * 4));
        if (src > 2) { g.globalAlpha = 0.62; g.drawImage(TM.lago, 0, src, W, 2, on, yA + y, W, 2); g.globalAlpha = 1; }
        // a coluna de sol na água
        if (Math.sin(t * 2.1 + y * 1.7) > -0.5) { const w = Math.round(10 + y * 0.9 + Math.sin(y * 1.3 + t * 3) * 5); R(g, sx - w / 2 + on, yA + y, w, 1, y % 6 < 3 ? P.sky8 : P.sky7); }
      }
      R(g, 0, yA, W, 1, P.mt0);
      for (let i = 0; i < 46; i++) { if (Math.sin(t * (1.5 + sorte(i)) + i * 2.3) < 0.35) continue; R(g, sorte(i + 300) * W, yA + 4 + sorte(i + 340) * (H - yA), 3 + Math.round(sorte(i + 380) * 7), 1, i % 3 ? P.sky6 : P.sky8); } // o brilho das ondinhas
    }
    // o avião (menor: está sobre o outro lado do lago)
    const voo = vai(0, 5.6, t), k1 = suave(1.2, 2.6, t), perto = PC.aviaoPouso, longe = PC.aviaoLonge, margem = Math.round(H * 0.8) + off;
    const ax = W * (0.1 + 0.86 * Math.pow(voo, 1.15)), ay = lerp(H * 0.36, H * 0.72, Math.pow(suave(0.8, 5.6, t), 1.25)) + Math.sin(t * 1.7) * 1.5, ang = (4 - 8 * suave(3.4, 4.9, t)) * (Math.PI / 180);
    const aviao = (img, esc) => { g.save(); g.translate(Math.round(ax), Math.round(ay)); g.rotate(ang); if (esc !== 1) g.scale(esc, esc); g.drawImage(img, -img.width / 2, -(img.ancora ? img.ancora[1] : 40)); if (t % 1.0 < 0.13) brilho(g, 2, -8, 8, '#ff4646', 1); brilho(g, img.width * 0.3, 8, 12, '#fff6d0', 0.8); g.restore(); };
    // (o reflexo dele na água)
    const yR = H * 0.8 + (H * 0.8 - ay) * 0.45; if (yR > yA + 14 && t > 2.6) { g.save(); g.globalAlpha = 0.2 * suave(2.6, 3.2, t); g.translate(Math.round(ax), Math.round(yR)); g.scale(1, -0.6); g.drawImage(longe, -longe.width / 2, -28); g.restore(); }
    if (k1 < 1) aviao(perto, lerp(1, longe.width / perto.width, k1)); else aviao(longe, 1);
    // as nuvens por onde ele desce: sobem e saem da tela
    for (let i = 0; i < 22; i++) { const l = 1 + (i % 4 === 0 ? 2 : i % 2), c = PC.nuvens[l][i % PC.nuvens[l].length], p = [0, 0.7, 1, 1.7][l], vao = W + 320; const x = (((sorte(i + 60) * vao - t * 46 * p) % vao) + vao) % vao - 280, y = H * (0.12 + sorte(i + 90) * 0.95) - c.height / 2 - desce * H * 1.25 * p; if (y > -c.height && y < H) g.drawImage(c, Math.round(x), Math.round(y)); }
    // a margem de cá: as árvores e palmeiras em contraluz, que escondem o pouso
    const yM = margem, so = TM.mg; so.globalAlpha = 1; so.globalCompositeOperation = 'source-over'; so.clearRect(0, 0, W, H);
    if (yM - 60 < H) {
      for (const [i, a] of PC.arvores.entries()) so.drawImage(a, Math.round(W * (0.7 + i * 0.042) - a.width / 2), yM + 22 - (i % 3) * 3 - a.height);
      for (let y = 0; y < 40; y++) R(so, W * 0.62 - Math.sqrt(y * 60) + 18, yM + 8 + y, W, 1, '#16241e'); // a ponta de terra, entrando na água
      for (const [fx, i, dy] of [[0.03, 1, 26], [0.1, 0, 30], [0.67, 2, 12], [0.83, 1, 6]]) { const p = PC.palmeiras[i]; so.drawImage(p, Math.round(W * fx - p.width / 2), yM + dy - p.height + 6); }
      for (let i = 0; i < 9; i++) { const b = PC.arbustos[i % 3]; so.drawImage(b, Math.round(i * 22 - 12), yM + 34 - b.height - (i < 4 ? 6 : 0)); }
      R(so, 0, yM + 32, W, H, '#16241e');
      so.globalCompositeOperation = 'source-atop'; so.globalAlpha = 0.55; so.fillStyle = '#1e1630'; so.fillRect(0, 0, W, H);
      g.drawImage(TM.mundo, 0, 0);
      // as luzes da pista piscando atrás das árvores, e a poeira quando ele toca o chão
      const tocou = suave(4.6, 5.1, t); for (let i = 0; i < 6; i++) brilho(g, W * (0.72 + i * 0.05), yM - 8, 10, '#ffb95a', 0.25 + 0.6 * tocou * (0.6 + 0.4 * Math.sin(t * 9 - i)));
    }
    poeira(g, t, 34, 0.7 * desce);
    const k = V.calmo ? 0 : suave(0, 6, t);
    return { z: lerp(1.14, 1.03, k), x: lerp(0.42, 0.54, k), y: 0.5 };
  }, letras(g, t, c) {
    escreve(g, c.texto, { x: V.W / 2, y: V.H * (BARRA + 0.12), k: tamLetra(16), mostra: mostra(c.texto, t, 2.5), alfa: 1 });
  } };

  /* ---------- ABERTURA, CENA 2: o título ----------
     Tudo preto; o título dourado do menu acende com um clarão, um risco de luz passa pelas letras, e a frase
     "pressione qualquer tecla" fica piscando até a pessoa apertar. */
  function tituloPronto() {
    const CM = DL.CeuMenu, W = V.W, H = V.H, k = W + 'x' + H;
    if (TM.tit && TM.tit.k === k) return TM.tit;
    const cabe = (ls) => Math.min(8, Math.floor((W * 0.86) / (Math.max(...ls.map((l) => l.length)) * 6 - 1)), Math.floor((H * 0.36) / (8 * ls.length)));
    const uma = [TITULO.linhas.join(' ')], m1 = cabe(uma), m2 = cabe(TITULO.linhas), ls = m1 >= 3 || m1 >= m2 ? uma : TITULO.linhas, m = Math.max(1, ls === uma ? m1 : m2);
    const bl = ls.map((l) => CM.bloco(l, m, CM.OURO, Math.max(2, Math.round(m * 0.8)))), w = Math.max(...bl.map((b) => b.c.width)), h = bl.reduce((s, b) => s + b.c.height - 4, 4);
    const base = mk(w, h), luz = mk(w, h), bg = ctx(base), lg = ctx(luz); let y = 0;
    for (const b of bl) { const x = Math.round((w - b.c.width) / 2); bg.drawImage(b.c, x, y); lg.drawImage(b.luz, x + b.P, y + b.P); y += b.c.height - 4; }
    return (TM.tit = { k, base, luz, w, h, m });
  }
  CENA.titulo = { base: 4, pinta(g, t) {
    const { W, H } = V, T0 = tituloPronto(), x = Math.round((W - T0.w) / 2), y = Math.round(H * 0.4 - T0.h / 2), a = suave(0.4, 1.3, t), flash = Math.exp(-Math.max(0, t - 0.9) * 2.6) * suave(0.5, 0.9, t);
    R(g, 0, 0, W, H, '#000000');
    poeira(g, t, 60, 0.6 * a, '#f9a83a');
    // o brilho atrás das letras, que pulsa
    g.save(); g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(W / 2, H * 0.4, 4, W / 2, H * 0.4, W * 0.42), f = (a * (0.26 + 0.06 * Math.sin(t * 1.8)) + flash * 0.5) * (V.calmo ? 0.7 : 1);
    gr.addColorStop(0, 'rgba(249,150,58,' + f.toFixed(3) + ')'); gr.addColorStop(0.5, 'rgba(168,50,62,' + (f * 0.5).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(60,20,70,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.restore();
    g.globalAlpha = a; g.drawImage(T0.base, x, y);
    if (!V.calmo) { g.globalAlpha = clamp(flash, 0, 1); g.drawImage(T0.luz, x, y); } // as letras acendem brancas e esfriam
    // o risco de luz que atravessa as letras
    const kr = ((t - 1.3) % 3.6) / 1.1;
    if (!V.calmo && t > 1.3 && kr < 1) { const bw = T0.m * 4, bx = -bw * 2 + kr * (T0.w + T0.h + bw * 4); g.globalAlpha = 0.85; for (let l = 0; l < T0.h; l += 2) { const s = Math.round(bx - l * 0.6); if (s >= 0 && s + bw <= T0.w) g.drawImage(T0.luz, s, l, bw, 2, x + s, y + l, bw, 2); } }
    g.globalAlpha = 1;
    // as estrelinhas nas pontas
    for (let i = 0; i < 8; i++) { const b = Math.sin(t * 2.3 + i * 1.9) * a; if (b < 0.55) continue; const px = Math.round(x + (i & 2 ? T0.w - sorte(i + 600) * T0.w * 0.4 : sorte(i + 600) * T0.w * 0.4)), py = Math.round(y + (i & 1 ? T0.h + 1 : -6)), r = b > 0.88 ? 2 : 1; R(g, px - r, py, 2 * r + 1, 1, '#fff3c0'); R(g, px, py - r, 1, 2 * r + 1, '#fff3c0'); }
    return { z: V.calmo ? 1 : 1 + 0.035 * (1 - Math.exp(-t * 0.35)), x: 0.5, y: 0.4 };
  }, letras(g, t) {
    const T0 = tituloPronto(), y = V.H * 0.4 + T0.h / 2, k = tamLetra(13), s = V.toque ? TITULO.toque : TITULO.tecla;
    escreve(g, TITULO.frase, { x: V.W / 2, y: y + 16 * k, k, cor: '#fde9a8', mostra: mostra(TITULO.frase, t, 1.5) });
    const p = V.calmo ? 1 : t % 1.1 < 0.72 ? 1 : 0.12; // piscando
    if (t > 3) escreve(g, s, { x: V.W / 2, y: V.H * 0.84, k: tamLetra(11), cor: '#ffffff', alfa: p * suave(3, 3.3, t) });
  } };

  /* ================================================================== */
  /* 5. O SOM (gerado por código, no AudioContext do jogo)                 */
  /* O navegador só libera som depois do primeiro clique, toque ou tecla:  */
  /* antes disso a abertura roda muda; depois, o som entra no meio da cena */
  /* ================================================================== */
  const som = {
    liberado: false, ac: null, no: null, prox: 0,
    ligado() { try { return localStorage.getItem('venti-som') !== '0'; } catch (_) { return true; } },
    ctx() {
      const ua = navigator.userActivation;
      if (!(this.liberado || (ua && ua.hasBeenActive)) || !this.ligado() || !DL.sfx || !DL.sfx.contexto) return null;
      const ac = this.ac = this.ac || DL.sfx.contexto();
      if (!ac) return null;
      if (ac.state === 'suspended') ac.resume().catch(() => {});
      return ac.state === 'running' ? ac : null;
    },
    // o som contínuo: ruído filtrado (o murmúrio do saguão, o ronco do avião, o vento), cada cena pede o seu
    ambiente(vol, freq) {
      const ac = this.ctx(); if (!ac) return;
      if (!this.no) {
        const n = ac.sampleRate * 2, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); let br = 0;
        for (let i = 0; i < n; i++) { br = (br + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = br * 3.5; }
        const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain();
        s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = freq; v.gain.value = 0; s.connect(f); f.connect(v); v.connect(ac.destination); s.start();
        this.no = { s, f, v };
      }
      if (ac.currentTime < this.prox) return;
      this.prox = ac.currentTime + 0.08;
      this.no.v.gain.setTargetAtTime(vol, ac.currentTime, 0.15); this.no.f.frequency.setTargetAtTime(freq, ac.currentTime, 0.15);
    },
    nota(f, quando, dur, vol, tipo) {
      const ac = this.ctx(); if (!ac) return;
      const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime + quando;
      o.type = tipo || 'sine'; o.frequency.value = f; v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(vol, t + 0.015); v.gain.exponentialRampToValueAtTime(0.0005, t + dur);
      o.connect(v); v.connect(ac.destination); o.start(t); o.stop(t + dur + 0.05);
    },
    aviso() { this.nota(659.3, 0, 1.5, 0.07); this.nota(523.3, 0.5, 1.6, 0.07); },                                    // o "dim-dom" do aeroporto
    brilho(i, grande) { const b = [523.3, 587.3, 659.3, 784][i % 4]; [1, 1.5, 2, 3].forEach((m, j) => this.nota(b * m, j * 0.06, grande ? 1.9 : 0.9, (grande ? 0.07 : 0.045) / (1 + j * 0.4), 'triangle')); },
    titulo() { if (this.ctx()) DL.sfx.chord(2); },
    para() { const x = this.no, ac = this.ac; this.no = null; this.prox = 0; if (x && ac) { x.v.gain.cancelScheduledValues(ac.currentTime); x.v.gain.setTargetAtTime(0, ac.currentTime, 0.12); setTimeout(() => { try { x.s.stop(); } catch (_) { /* já parou */ } }, 900); } },
  };
  // os sons de cada cena: [instante, o que toca] (uma vez) e o ambiente contínuo
  const SONS = {
    amanhecer: { uma: [[1.6 + ATRASO, () => som.aviso()]], sempre: (t) => som.ambiente(0.12 * suave(0.8, 2, t - ATRASO), 420) },
    decolagem: { uma: [], sempre: (t) => som.ambiente(0.2 + 0.5 * suave(0, 2, t) - 0.35 * suave(3.2, 5, t), 160 + 900 * suave(0, 2.2, t) - 600 * suave(3, 5, t)) },
    mapa: { uma: ROTA.map((r, i) => [() => acende(i), () => som.brilho(i, r.destino)]), sempre: () => som.ambiente(0.07, 260) },
    pouso: { uma: [[4.75, () => som.nota(92, 0, 0.35, 0.16, 'triangle')]], sempre: (t) => som.ambiente(0.24 - 0.1 * suave(3.5, 5.5, t), 460) },
    titulo: { uma: [[0.85, () => som.titulo()]], sempre: () => som.ambiente(0, 200) },
  };

  /* ================================================================== */
  /* 6. O PROJETOR: toca as cenas em sequência                            */
  /* ================================================================== */
  const E = { cenas: CENAS, raiz: null, btn: null, aberta: false, i: 0, t: 0, ant: 0, raf: 0, fim: null, saindo: null, pulando: null, parado: null, tocados: 0, foco: null, leitor: null, jogar: null };
  const noTitulo = () => E.cenas[E.i].id === 'titulo', daAbertura = () => E.cenas !== CONFINS;

  function quadro(cena, t) {
    const D = CENA[cena.id], tb = (t * D.base) / cena.dur, g = V.g, tg = V.tg, lg = V.lg, { W, H, S } = V; // tb: o tempo no ritmo original da cena
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
    lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalAlpha = 1; lg.clearRect(0, 0, W, H);
    tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalAlpha = 1; tg.globalCompositeOperation = 'source-over'; R(tg, 0, 0, V.tela.width, V.tela.height, '#000');
    if (D.direto) D.direto(tg, tb);
    const c = D.pinta(g, tb), final = cena.id === 'titulo';
    // a câmera: recorta um pedaço da arte (com o tremor) e amplia
    const z = Math.max(1, c.z), vw = W / z, vh = H / z; let x = c.x * W - vw / 2, y = c.y * H - vh / 2;
    if (c.tremor) { x += Math.sin(t * 40) * c.tremor; y += Math.sin(t * 31 + 1) * c.tremor; }
    tg.drawImage(V.arte, clamp(x, 0, W - vw), clamp(y, 0, H - vh), vw, vh, 0, 0, V.tela.width, V.tela.height);
    // as transições de entrada e de saída
    const resta = cena.dur - t, entra = cena.entra, sai = cena.sai;
    const cobre = (cor, a) => { if (a > 0.004) { lg.globalAlpha = clamp(a, 0, 1); R(lg, 0, 0, W, H, cor); lg.globalAlpha = 1; } };
    const simples = V.calmo, tipo = (x2) => (simples && x2 ? 'preto' : x2); // com menos movimento, tudo vira fade
    const nuvens = (abre) => { if (DL.Nuvens) DL.Nuvens.desenha(lg, W, H, abre, 0.6, E.relogio || 0); else cobre('#fbd79a', 1 - abre); };
    if (tipo(entra) === 'preto') cobre('#000000', 1 - (D.escuroAte && !simples ? suave(D.escuroAte, D.escuroAte + 1, tb) : D.escuroAte ? suave(D.escuroAte, D.escuroAte + 0.6, tb) : suave(0, 0.5, t)));
    else if (entra === 'nuvens' && t < 1.5) nuvens(vai(0.05, 1.5, t));
    else if (entra === 'clarao') cobre('#fff3d0', 1 - suave(0.05, 0.7, t));
    if (tipo(sai) === 'preto') cobre('#000000', 1 - suave(0.05, 0.5, resta));
    else if (sai === 'nuvens' && resta < 1.1) nuvens(vai(0.08, 1.1, resta));
    else if (sai === 'clarao') cobre('#fff3d0', 1 - suave(0, 0.28, resta));
    // os textos por cima do fade (o de Confins aparece na tela preta) e, por fim, as barras de cinema
    if (D.letras) { lg.save(); if (sai && resta < 0.45) lg.globalAlpha = 1; D.letras(lg, tb, cena); lg.restore(); if (tipo(sai) === 'preto') cobre('#000000', 1 - suave(0.02, 0.35, resta)); }
    const b = Math.round(H * BARRA * (final ? 1 - suave(0, 0.7, t) : 1));
    if (b > 0) { R(lg, 0, 0, W, b, '#000000'); R(lg, 0, H - b, W, b + 1, '#000000'); }
    if (E.pulando != null) cobre('#000000', E.pulando / 0.28);
    if (E.saindo != null) cobre('#000000', E.saindo / 0.45);
    tg.drawImage(V.letras, 0, 0, W * S, H * S);
  }

  // a abertura espera: a tela de carregamento, o celular deitar e a janela de instalar o app
  function espera() {
    const h = document.documentElement, b = document.body;
    return (window.VentiPreload && !window.VentiPreload.complete) || (E.cenas[E.i].id === 'amanhecer' && FOTO.ok < 2 && !FOTO.erro) || h.classList.contains('is-portrait-blocked') || b.classList.contains('venti-install-open');
  }
  function cenaNova(i) {
    E.i = i; E.t = 0; E.tocados = 0;
    const c = E.cenas[i], titulo = c.id === 'titulo';
    E.raiz.querySelector('.abcine__credito').hidden = true; // (o crédito da foto aparece junto com ela: laco)
    if (titulo) marcaVista();
    E.btn.hidden = titulo;
    E.leitor.textContent = titulo ? TITULO.linhas.join(' ') + '. ' + TITULO.frase + '. ' + (V.toque ? TITULO.toque : TITULO.tecla) : c.texto || ''; // para leitores de tela
  }
  function laco(agora) {
    if (!E.aberta) return;
    E.raf = requestAnimationFrame(laco);
    try {
      const dt = clamp((agora - E.ant) / 1000 || 0, 0, 0.05); E.ant = agora;
      medidas();
      if (E.parado != null) { quadro(E.cenas[E.i], E.t); return; }
      if (espera()) { if (E.t <= 0 && E.i === 0) { R(V.tg, 0, 0, V.tela.width, V.tela.height, '#000'); return; } quadro(E.cenas[E.i], E.t); return; }
      E.relogio = (E.relogio || 0) + dt;
      E.t += dt;
      const c = E.cenas[E.i], k = CENA[c.id].base / c.dur, sn = SONS[c.id];
      if (sn && E.pulando == null && E.saindo == null) {
        while (E.tocados < sn.uma.length) { const q = sn.uma[E.tocados], em = typeof q[0] === 'function' ? q[0]() : q[0]; if (E.t * k < em) break; q[1](); E.tocados++; }
        sn.sempre(E.t * k);
      }
      if (E.pulando != null) { E.pulando += dt; if (E.pulando >= 0.28) { if (!daAbertura()) { fecha(); return; } E.pulando = null; cenaNova(E.cenas.length - 1); } }
      else if (E.saindo != null) { E.saindo += dt; if (E.saindo >= 0.45) { if (!(E.jogar && E.jogar())) { fecha(); return; } E.saindo = null; trocaFilme(CONFINS); } }
      else if (c.id !== 'titulo' && (E.t >= c.dur || (c.id === 'amanhecer' && FOTO.ok < 2 && E.t > PRETO))) { // (sem a foto, Confins é só o texto)
        if (E.i === E.cenas.length - 1) { fecha(); return; } // o fim da cutscene: a tela já está preta
        cenaNova(E.i + 1);
      }
      // o crédito da foto aérea, pequeno, na barra preta de baixo, enquanto ela está na tela
      E.raiz.querySelector('.abcine__credito').hidden = E.cenas[E.i].id !== 'amanhecer' || FOTO.ok < 2 || E.t < PRETO + 0.4;
      quadro(E.cenas[E.i], E.t);
    } catch (e) { console.error('[abertura de cinema]', e); fecha(); } // nunca prende ninguém: se algo falhar, o jogo segue
  }

  // Esc ou o botão Pular: a abertura vai direto para o título; a cutscene de Confins, direto para o jogo
  function pular() { if (E.aberta && !noTitulo() && E.pulando == null) { E.pulando = 0; som.para(); } }
  // no título: qualquer tecla, clique ou toque é o Jogar. A tela escurece e E.jogar() diz se a partida é nova (segue
  // para Confins, sem sair do preto) ou não (a abertura fecha e mostra o jogo)
  function seguir() { if (E.aberta && noTitulo() && E.saindo == null && E.t > 0.6) { E.saindo = 0; som.para(); if (DL.sfx && som.ctx()) DL.sfx.blip(); } }

  const SO_MODIFICA = /^(Shift|Control|Alt|Meta|CapsLock|NumLock|Fn|F\d+|AudioVolume.*|Media.*|Dead|Unidentified)$/;
  function tecla(ev) { // enquanto a abertura está na tela, o teclado é dela (nada chega ao jogo)
    ev.stopImmediatePropagation();
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return; // os atalhos do navegador (recarregar etc.) continuam valendo
    if (ev.type !== 'keydown') return;
    som.liberado = true;
    if (ev.key === 'Tab') { ev.preventDefault(); if (!E.btn.hidden) E.btn.focus(); return; }
    if (!noTitulo()) {
      if (ev.key === 'Escape') { ev.preventDefault(); if (!ev.repeat) pular(); }
      else if ((ev.key === 'Enter' || ev.key === ' ') && document.activeElement !== E.btn) ev.preventDefault();
      return;
    }
    if (ev.repeat || SO_MODIFICA.test(ev.key)) return;
    ev.preventDefault(); seguir();
  }
  // o rótulo do botão, na mesma fonte pixel: "Pular ▶▶"
  function botaoPular() {
    if (!E.btn) return;
    const F = DL.MapaBrasil.fonte, w = F.largura(PULAR, 1), c = E.btn.querySelector('canvas'), k = Math.max(1, Math.round(13 / 7 / V.css * 2) / 2) * V.css;
    c.width = w + 18; c.height = 9;
    const g = ctx(c); F.texto(g, PULAR, 0, 1, '#ffffff', 1);
    g.fillStyle = '#fdd46a'; for (const x of [w + 5, w + 11]) for (let i = 0; i < 4; i++) g.fillRect(x + i, 1 + i, 1, 7 - 2 * i);
    c.style.width = c.width * k + 'px'; c.style.height = c.height * k + 'px';
  }

  // troca o filme sem fechar a tela
  function trocaFilme(cenas) { E.cenas = cenas; E.raiz.setAttribute('aria-label', ROTULO()); pecas(); V.W = 0; medidas(); cenaNova(0); }
  const ROTULO = () => (daAbertura() ? 'Abertura do Trivento Experience' : 'Chegada ao aeroporto de Confins');
  // a cutscene de Confins sozinha (só a tela de nuvens, desativada, usa). coberto(): a tela já ficou preta (o menu
  // pode sair de trás); fim(): a cutscene acabou
  function confins(fim, coberto) {
    if (E.aberta) return;
    abre(fim, CONFINS);
    if (!E.aberta) { if (coberto) coberto(); return; } // (algo falhou: fecha() já chamou fim())
    E.t = -0.4; E.raiz.classList.add('is-entrando'); // a tela escurece por cima do menu antes de o texto começar
    if (coberto) setTimeout(coberto, 420);
  }
  function abre(fim, cenas, jogar) {
    if (E.aberta) return;
    E.cenas = cenas || CENAS; E.jogar = jogar || null;
    if (E.jogar) carregaFoto(); // a foto do aeroporto já vem vindo enquanto o título está na tela
    const raiz = document.createElement('div');
    raiz.id = 'aberturaCinema'; raiz.className = 'abcine'; raiz.tabIndex = -1;
    raiz.setAttribute('role', 'dialog'); raiz.setAttribute('aria-modal', 'true'); raiz.setAttribute('aria-label', ROTULO());
    raiz.innerHTML = '<canvas class="abcine__tela" aria-hidden="true"></canvas><p class="abcine__leitor" aria-live="polite"></p><small class="abcine__credito" hidden>' + FOTO_CREDITO + '</small>' +
      '<button class="abcine__pular" type="button" aria-label="Pular"><canvas aria-hidden="true"></canvas></button>';
    document.body.appendChild(raiz);
    Object.assign(E, { raiz, btn: raiz.querySelector('button'), leitor: raiz.querySelector('p'), aberta: true, fim, saindo: null, pulando: null, parado: null, relogio: 0, foco: document.activeElement });
    V.calmo = calmo(); V.toque = toque();
    V.tela = raiz.querySelector('.abcine__tela'); V.tg = ctx(V.tela); V.arte = mk(1, 1); V.g = ctx(V.arte); V.letras = mk(1, 1); V.lg = ctx(V.letras); V.W = 0;
    E.btn.addEventListener('click', (ev) => { ev.stopPropagation(); som.liberado = true; pular(); });
    raiz.addEventListener('pointerdown', () => { som.liberado = true; }); // um toque no meio do filme só liga o som
    raiz.addEventListener('click', seguir);
    for (const t of ['keydown', 'keyup']) window.addEventListener(t, tecla, true);
    raiz.focus({ preventScroll: true });
    try { pecas(); medidas(); cenaNova(0); } catch (e) { console.error('[abertura de cinema]', e); fecha(); return; }
    E.ant = performance.now(); E.raf = requestAnimationFrame(laco);
  }
  function fecha() {
    if (!E.aberta) return;
    E.aberta = false; cancelAnimationFrame(E.raf); som.para();
    for (const t of ['keydown', 'keyup']) window.removeEventListener(t, tecla, true);
    const { raiz, fim, foco } = E;
    if (daAbertura()) marcaVista();
    for (const k in TM) delete TM[k]; LINHAS.clear(); V.tela = V.tg = V.arte = V.g = V.letras = V.lg = null; // devolve a memória das telas
    E.btn = E.raiz = E.fim = E.foco = E.jogar = null;
    try { if (fim) fim(); } finally {
      // a tela preta some devagar e mostra o que está atrás (o boneco na calçada, ou o jogo salvo)
      raiz.classList.remove('is-entrando'); raiz.classList.add('is-saindo'); setTimeout(() => raiz.remove(), 450);
      if (foco && foco.isConnected && foco.focus && foco !== document.body) foco.focus({ preventScroll: true });
    }
  }

  DL.AberturaCinema = {
    CENAS, CONFINS, ROTA, TITULO, CHAVE, jaViu,
    // (main.js) deve começar pelo mapa do Brasil? url: os parâmetros do endereço; direto: abriu um mapa de teste (?mapa=...)
    deveTocar(url, direto) {
      if (url.get('abertura') === '1') return true;
      return !direto && url.get('abertura') !== '0' && url.get('menu') !== '0' && !jaViu();
    },
    // tocar(fim, { mapa, jogar }): fim() é chamada quando tudo acaba. mapa: false = começa no título.
    // jogar(): chamada no escuro, quando a pessoa sai do título; se devolver true, toca Confins antes do fim.
    tocar: (fim, o) => abre(fim, o && o.mapa === false ? CENAS.filter((c) => c.id === 'titulo') : CENAS, o && o.jogar),
    confins,
    pular,
    get aberta() { return E.aberta; },
    get agora() { return { cena: E.cenas[E.i].id, t: E.t }; },
    // (testes) para no segundo s, contado desde o começo da abertura; null solta
    congela(s) {
      if (s == null) { E.parado = null; return; }
      let i = 0; while (i < E.cenas.length - 1 && s >= E.cenas[i].dur) s -= E.cenas[i++].dur;
      cenaNova(i); E.t = s; E.relogio = s; E.parado = s;
    },
  };
})();
