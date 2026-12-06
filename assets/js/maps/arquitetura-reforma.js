/* Trivento Experience — Arquitetura (Sala 8): a CASA EM REFORMA.
   • Na Sala 8 há uma maquete sobre uma mesinha (perto da porta): "E · Ir para a Casa em Reforma".
     Ela teletransporta o jogador para o mapa 'arq-reforma' (mesmo padrão do portal do DataLab, datalab-ads.js).
   • O terreno é o grid da lógica (minigames/arquitetura-logica.js, ArqObra.Logica): célula (x, y) = tile (x, y).
     Pisos são pintados no chão do mapa; paredes, portas, janelas e móveis viram objetos do mundo isométrico
     (o motor ordena a profundidade: o boneco passa na frente ou atrás deles). A colisão do jogador usa
     ArqObra.Logica.isBlocked, então ele respeita o que construiu.
   • Modo Construção: grid visível, fantasma verde (pode) / vermelho (não pode); clique ou toque no chão
     constrói, arrastar pinta pisos e paredes; o martelo demole/vende.
   • A HUD (prancheta, catálogo, botões) é da UI (minigames/arquitetura-ui.js, ArqObra.UI); esta cena expõe:
       ArqObra.Cena = { ativa, setModoConstrucao, modoConstrucao, setSelecao, selecao, setGhost, setRotacao, girar,
                        screenToCell, destacarCelula, sair, entregar, taskConcluida }
     e chama, se existirem: ArqObra.UI.abrir(ArqObra) ao entrar, ArqObra.UI.fechar() ao sair,
     ArqObra.UI.aviso(texto, tom), ArqObra.UI.key(ev) → true se usou a tecla, ArqObra.UI.pedirSaida().
     Eventos em window: 'arqobra:enter', 'arqobra:leave', 'arqobra:modo', 'arqobra:selecao', 'arqobra:entregue'.
   • Entregar a obra marca a task de Arquitetura como concluída (localStorage, como as tasks de ADS) e devolve
     o jogador para a Sala 8, ao lado da maquete.
   Carregado depois de faculdade-salas.js e de arquitetura-logica.js. */
(function () {
  'use strict';
  const DL = window.DL, T = DL.T, K = DL.isoKit, shade = DL.shade;
  const Arq = (window.ArqObra = window.ArqObra || {});
  const L = () => Arq.Logica;
  if (!DL || !K || !DL.registerMap) return;

  const MAPA = 'arq-reforma', SALA = 'faculdade-sala8-aula';
  const KEY_TASK = 'trivento-arq-obra-entregue', KEY_AVISO = 'trivento-arq-obra-aviso';
  const MAQUETE = [15, 6];                                     // tiles da maquete na Sala 8 (2 × 1)
  const VOLTA = { px: 15 * T + 8, py: 5 * T + 10, dir: 'down' }; // onde o jogador reaparece na Sala 8
  const H_ALTA = 30, H_BAIXA = 8, H_OBRA = 11, ESP = 4;           // alturas das paredes e espessura
  const COR = {
    verde: '#0f7a50', verdeClaro: '#7ee0a1', laranja: '#ec7a1c', ruim: '#e5484d',
    parede: '#efe4cf', paredeLado: '#cdbd9e', paredeTopo: '#fbf6ea', vidro: 'rgba(150,205,240,0.45)',
  };
  const ler = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* modo privado */ } };
  const lerS = (k) => { try { return sessionStorage.getItem(k); } catch (e) { return null; } };
  const gravarS = (k, v) => { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { /* ok */ } };
  const emitir = (nome, detail) => { try { window.dispatchEvent(new CustomEvent(nome, { detail })); } catch (e) { /* ok */ } };
  const ui = () => Arq.UI || null;
  const chamarUI = (fn, ...args) => {
    const u = ui();
    if (!u || typeof u[fn] !== 'function') return undefined;
    try { return u[fn](...args); } catch (err) { console.error('ArqObra.UI.' + fn + ':', err); return undefined; }
  };

  // tamanho do terreno (vem da lógica; 12 × 10 se ela ainda não carregou)
  const tamanho = () => { const s = L() && L().getState(); return s ? { W: s.width, H: s.height } : { W: 12, H: 10 }; };
  const catalogo = () => (L() && L().catalogo) || [];
  const defDe = (id) => catalogo().find((i) => i.id === id) || null;

  /* ================================================================== */
  /* Estado da cena                                                     */
  /* ================================================================== */
  const st = {
    game: null, ativa: false, modo: false,
    sel: { ferramenta: 'construir', itemId: null, rot: 'N' },
    hover: null,          // célula sob o mouse/dedo
    fantasma: null,       // { cells, ok, motivo } calculado para hover + seleção
    destaque: null,       // { x, y, ate }
    snap: null,           // último getState() da lógica
    objs: [],             // objetos do mundo criados a partir da lógica
    traco: null,          // arrasto em andamento { id, ultima }
    off: null,            // desinscrição do onChange
    verPiso: -1,
  };

  /* ================================================================== */
  /* Pisos (pintados no canvas do chão do mapa)                          */
  /* ================================================================== */
  const hash = (x, y, k) => { let h = (x * 374761393 + y * 668265263 + (k || 0) * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function pintarCelula(g, x, y, id) {
    const px = x * T, py = y * T;
    const R = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(px + a, py + b, w, h); };
    if (id === 'piso-madeira') {
      R(0, 0, T, T, '#b07a43');
      for (let i = 0; i < 4; i++) {
        const tom = ['#b98349', '#a8723d', '#b27c44', '#a0693a'][(i + x * 3 + y) % 4];
        R(0, i * 4, T, 4, tom);
        R(0, i * 4 + 3, T, 1, '#7d5129');
        const j = ((i + y) % 2 ? 5 : 11) + (x % 2) * 0;
        R(j, i * 4, 1, 3, '#86582e');
        R(2 + ((i * 7 + x) % 9), i * 4 + 1, 3, 1, 'rgba(255,230,190,0.18)');
      }
    } else if (id === 'piso-porcelanato') {
      R(0, 0, T, T, '#e7e2d8');
      R(0, 0, T, 1, '#cdc6b8'); R(0, 0, 1, T, '#cdc6b8'); R(0, 8, T, 1, '#d6d0c4'); R(8, 0, 1, T, '#d6d0c4');
      R(2, 2, 4, 1, 'rgba(255,255,255,0.55)'); R(10, 10, 4, 1, 'rgba(255,255,255,0.45)');
    } else if (id === 'piso-cimento') {
      R(0, 0, T, T, '#a09d95');
      for (let i = 0; i < 9; i++) R(Math.floor(hash(x, y, i) * 15), Math.floor(hash(y, x, i + 3) * 15), 1, 1, i % 2 ? '#8f8c85' : '#b3b0a8');
      R(0, 0, T, 1, '#94918a'); R(0, 0, 1, T, '#94918a');
    } else if (id === 'piso-grama') {
      R(0, 0, T, T, '#5f9b3f');
      for (let i = 0; i < 12; i++) R(Math.floor(hash(x, y, i) * 15), Math.floor(hash(y, x, i + 7) * 14), 1, 2, i % 3 ? '#4f8a33' : '#79b552');
    } else {
      // sem piso: terra / contrapiso
      R(0, 0, T, T, '#8a6847');
      for (let i = 0; i < 8; i++) R(Math.floor(hash(x, y, i) * 15), Math.floor(hash(y, x, i + 2) * 15), 2, 1, i % 2 ? '#775839' : '#9d7a55');
    }
  }
  function pintarPisos(game) {
    const s = st.snap, c = game.scene.floor, g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) {
      const p = s.pisos[y] && s.pisos[y][x];
      pintarCelula(g, x, y, p ? p.itemId : null);
    }
  }

  /* ================================================================== */
  /* Desenho dos objetos (iso)                                           */
  /* ================================================================== */
  const IX = (x, y) => x - y, IY = (x, y, z) => (x + y) / 2 - (z || 0);
  const temParede = (x, y) => { const s = st.snap; return !!(s && y >= 0 && x >= 0 && y < s.height && x < s.width && s.paredes[y][x]); };
  const interior = (x, y) => { const s = st.snap; if (!s || y < 0 || x < 0 || y >= s.height || x >= s.width) return false; const p = s.pisos[y][x]; return !!p && p.itemId !== 'piso-grama' && !s.paredes[y][x]; };
  // paredes do fundo (com a casa ao sul/leste delas) ficam altas; as da frente, baixas (corte estilo The Sims)
  function alturaParede(x, y) {
    if (st.modo) return H_OBRA;
    return interior(x, y + 1) || interior(x + 1, y) || interior(x + 1, y + 1) ? H_ALTA : H_BAIXA;
  }
  function pedacos(e) {
    const px = e.px, py = e.py, l = temParede(e.cx - 1, e.cy), r = temParede(e.cx + 1, e.cy), u = temParede(e.cx, e.cy - 1), d = temParede(e.cx, e.cy + 1);
    const out = [], a = (T - ESP) / 2, b = a + ESP;
    const horiz = l || r || !(u || d), vert = u || d;
    if (horiz) out.push({ r: [px + (l ? 0 : a), py + a, px + (r ? T : b), py + b], h: true });
    if (vert) out.push({ r: [px + a, py + (u ? 0 : a), px + b, py + (d ? T : b)], h: false });
    return out;
  }
  const corParede = (h) => (h ? { s: COR.parede, e: COR.paredeLado, t: COR.paredeTopo } : { s: COR.paredeLado, e: COR.parede, t: COR.paredeTopo });
  function desenharParede(g, sc, e) {
    const H = alturaParede(e.cx, e.cy);
    K.isoT(g, sc);
    for (const p of pedacos(e)) {
      const [x0, y0, x1, y1] = p.r, c = corParede(p.h);
      if (e.tipoParede === 'janela') {
        const sill = Math.min(H, 9), topo = Math.max(sill + 2, H - 7);
        K.box(g, x0, y0, x1, y1, 0, sill, c);
        if (H > sill + 2) {
          // vidro (com caixilho branco) e a verga em cima
          K.box(g, x0, y0, x1, y1, sill, topo, { s: COR.vidro, e: 'rgba(120,180,225,0.4)', t: 'rgba(220,240,255,0.5)' });
          K.line(g, p.h ? [x0, y1, (sill + topo) / 2] : [x1, y0, (sill + topo) / 2], p.h ? [x1, y1, (sill + topo) / 2] : [x1, y1, (sill + topo) / 2], '#ffffff', 0.8);
          K.box(g, x0, y0, x1, y1, topo, H, c);
        } else {
          // parede cortada: o topo mostra o vidro, para a janela ser lida de cima
          K.box(g, x0, y0, x1, y1, sill, sill + 0.6, { s: '#ffffff', e: '#e6eef5', t: '#9fd2f2' });
        }
      } else if (e.tipoParede === 'porta') {
        const len = p.h ? x1 - x0 : y1 - y0, post = 2;
        const A = p.h ? [x0, y0, x0 + post, y1] : [x0, y0, x1, y0 + post];
        const B = p.h ? [x1 - post, y0, x1, y1] : [x0, y1 - post, x1, y1];
        K.box(g, A[0], A[1], A[2], A[3], 0, H, c);
        K.box(g, B[0], B[1], B[2], B[3], 0, H, c);
        if (H >= 24) K.box(g, x0, y0, x1, y1, 24, H, c);
        // folha da porta aberta (encostada no batente) e a soleira
        K.box(g, x0, y0, x1, y1, 0, 0.6, { s: '#7a5638', e: '#5d412a', t: '#94694a' });
        if (len > 6 && H >= 20) {
          const hx = p.h ? x0 + post : x0 + ESP / 2, hy = p.h ? y0 + ESP / 2 : y0 + post;
          K.poly(g, [[hx, hy, 0], [hx + (p.h ? 0 : 9), hy + (p.h ? 9 : 0), 0], [hx + (p.h ? 0 : 9), hy + (p.h ? 9 : 0), 23], [hx, hy, 23]], '#8a6446');
        }
      } else {
        K.box(g, x0, y0, x1, y1, 0, H, c);
        if (H > H_BAIXA) K.line(g, p.h ? [x0, y1, 4] : [x1, y0, 4], p.h ? [x1, y1, 4] : [x1, y1, 4], 'rgba(120,96,64,0.45)', 0.7); // rodapé
      }
    }
    return null;
  }

  // retângulo do footprint (px do mundo) e as faixas de encosto/braços conforme a rotação
  function faixas(r, rot, t) {
    const [x0, y0, x1, y1] = r;
    const costas = rot === 'S' ? [x0, y0, x1, y0 + t] : rot === 'N' ? [x0, y1 - t, x1, y1] : rot === 'L' ? [x0, y0, x0 + t, y1] : [x1 - t, y0, x1, y1];
    const bracos = rot === 'N' || rot === 'S' ? [[x0, y0, x0 + t, y1], [x1 - t, y0, x1, y1]] : [[x0, y0, x1, y0 + t], [x0, y1 - t, x1, y1]];
    return { costas, bracos };
  }
  const prof = (r) => r[2] + r[3]; // desenha primeiro o que está mais ao fundo (norte/oeste)
  function caixas(g, lista) {
    lista.sort((a, b) => prof(a.r) - prof(b.r));
    for (const c of lista) K.box(g, c.r[0], c.r[1], c.r[2], c.r[3], c.z0, c.z1, c.c);
  }
  const tons = (base) => ({ s: base, e: shade(base, -0.22), t: shade(base, 0.18) });
  function desenharMovel(g, sc, e) {
    const r = e.rect, rot = e.rot || 'N', id = e.itemId;
    const [x0, y0, x1, y1] = r;
    K.isoT(g, sc);
    if (id === 'sofa' || id === 'poltrona') {
      const base = id === 'sofa' ? '#2f8f6a' : '#c8692b', f = faixas([x0 + 1, y0 + 1, x1 - 1, y1 - 1], rot, 4);
      const pecas = [{ r: [x0 + 1, y0 + 1, x1 - 1, y1 - 1], z0: 0, z1: 6, c: tons(shade(base, -0.1)) }];
      pecas.push({ r: f.costas, z0: 6, z1: 15, c: tons(base) });
      for (const b of f.bracos) pecas.push({ r: b, z0: 6, z1: 10, c: tons(shade(base, 0.05)) });
      caixas(g, pecas);
      // almofadas do assento
      const ins = [x0 + 3, y0 + 3, x1 - 3, y1 - 3];
      K.box(g, ins[0], ins[1], ins[2], ins[3], 6, 7.2, tons(shade(base, 0.12)));
    } else if (id === 'mesa-centro') {
      const leg = tons('#5a3a22');
      for (const [a, b] of [[x0 + 2, y0 + 3], [x1 - 4, y0 + 3], [x0 + 2, y1 - 5], [x1 - 4, y1 - 5]]) K.box(g, a, b, a + 2, b + 2, 0, 6, leg);
      K.box(g, x0 + 1, y0 + 2, x1 - 1, y1 - 2, 6, 8, { s: '#8a5a35', e: '#6d4527', t: '#a8724a' });
      K.box(g, x0 + 5, y0 + 6, x0 + 9, y0 + 9, 8, 9.5, tons('#e9dcc3')); // livro
    } else if (id === 'estante') {
      const f = faixas([x0 + 1, y0 + 1, x1 - 1, y1 - 1], rot, 5);
      const c = f.costas;
      K.box(g, c[0], c[1], c[2], c[3], 0, 30, { s: '#7b5232', e: '#5e3d24', t: '#94673f' });
      for (const z of [8, 16, 24]) K.line(g, rot === 'L' || rot === 'O' ? [c[2], c[1], z] : [c[0], c[3], z], rot === 'L' || rot === 'O' ? [c[2], c[3], z] : [c[2], c[3], z], '#3f2816', 0.9);
      const livros = ['#ec7a1c', '#0f7a50', '#d9d2c3', '#3d6fb0'];
      for (let i = 0; i < 6; i++) {
        const z = 9 + (i % 3) * 8, k = Math.floor(i / 3);
        if (rot === 'L' || rot === 'O') { const yy = c[1] + 3 + k * 12 + (i % 2) * 3; K.box(g, c[0] + 1, yy, c[2] - 1, yy + 2, z, z + 5, tons(livros[i % 4])); }
        else { const xx = c[0] + 3 + k * 12 + (i % 2) * 3; K.box(g, xx, c[1] + 1, xx + 2, c[3] - 1, z, z + 5, tons(livros[i % 4])); }
      }
    } else if (id === 'planta') {
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      K.box(g, cx - 3, cy - 3, cx + 3, cy + 3, 0, 6, { s: '#c46a3a', e: '#9d522b', t: '#5a3a22' });
      const folhas = [[0, 0, 15, 5, '#3f8f3a'], [-3, 1, 11, 4, '#357a31'], [3, -1, 12, 4, '#4fa246'], [1, 3, 10, 3.5, '#2f6e2c'], [-1, -3, 18, 3.5, '#5cb350']];
      for (const [dx, dy, z, rr, c] of folhas) {
        g.fillStyle = c; g.beginPath(); g.ellipse(IX(cx + dx, cy + dy), IY(cx + dx, cy + dy, z), rr, rr * 0.8, 0, 0, Math.PI * 2); g.fill();
      }
    } else if (id === 'tapete') {
      K.poly(g, [[x0 + 1, y0 + 1, 0.2], [x1 - 1, y0 + 1, 0.2], [x1 - 1, y1 - 1, 0.2], [x0 + 1, y1 - 1, 0.2]], '#b8452f', false);
      K.poly(g, [[x0 + 3, y0 + 3, 0.25], [x1 - 3, y0 + 3, 0.25], [x1 - 3, y1 - 3, 0.25], [x0 + 3, y1 - 3, 0.25]], '#e6b54a', false);
      K.poly(g, [[x0 + 5, y0 + 5, 0.3], [x1 - 5, y0 + 5, 0.3], [x1 - 5, y1 - 5, 0.3], [x0 + 5, y1 - 5, 0.3]], '#7a2e22', false);
    } else {
      // item novo do catálogo sem desenho próprio: uma caixa na cor da Serra Dourada
      K.box(g, x0 + 1, y0 + 1, x1 - 1, y1 - 1, 0, 10, tons(COR.verde));
    }
    return null;
  }

  /* ================================================================== */
  /* Mundo: objetos a partir do estado da lógica                         */
  /* ================================================================== */
  const rectDe = (cells) => {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const c of cells) { x0 = Math.min(x0, c.x); y0 = Math.min(y0, c.y); x1 = Math.max(x1, c.x + 1); y1 = Math.max(y1, c.y + 1); }
    return [x0 * T, y0 * T, x1 * T, y1 * T];
  };
  function montarObjetos(game) {
    const w = game.world, s = st.snap;
    for (const e of st.objs) w.remove(e);
    st.objs = [];
    for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) {
      const p = s.paredes[y][x];
      if (!p) continue;
      const o = { px: x * T, py: y * T, cx: x, cy: y }, ps = pedacos(o);
      const rr = [Math.min(...ps.map((q) => q.r[0])), Math.min(...ps.map((q) => q.r[1])), Math.max(...ps.map((q) => q.r[2])), Math.max(...ps.map((q) => q.r[3]))];
      st.objs.push(w.add({ id: 'ARQ-P-' + x + '-' + y, kind: 'arq-parede', tipoParede: p.itemId, tx: x, ty: y, cx: x, cy: y, solid: false,
        isoWall: true, isoH: H_ALTA + 2, isoRect: rr, drawIso: desenharParede }));
    }
    for (const m of s.moveis) {
      const r = rectDe(m.cells), c = m.cells[0];
      const rug = m.itemId === 'tapete';
      st.objs.push(w.add({ id: 'ARQ-M-' + m.id, kind: rug ? 'rug' : 'arq-movel', itemId: m.itemId, rot: m.rot, tx: c.x, ty: c.y,
        tw: (r[2] - r[0]) / T, th: (r[3] - r[1]) / T, solid: false, rect: r, isoRect: r,
        isoH: m.itemId === 'estante' ? 34 : 22, drawIso: desenharMovel }));
    }
    // (os objetos da cena não têm interação; a placa da obra fica)
    for (const e of st.objs) { e.ix = null; e.iy = null; }
    game.scene.refreshWorld();
  }
  function aoMudar(state) {
    st.snap = state;
    const game = st.game;
    if (!st.ativa || !game || !game.scene || game.map !== DL.MAPS[MAPA]) return;
    pintarPisos(game);
    montarObjetos(game);
    recalcularFantasma();
  }

  /* ================================================================== */
  /* Seleção, fantasma e ações no grid                                   */
  /* ================================================================== */
  const ROTS = ['N', 'L', 'S', 'O'];
  function aviso(texto, tom) {
    if (!texto) return;
    emitir('arqobra:aviso', { texto, tom: tom || '' });
    const u = ui();
    if (u && typeof u.aviso === 'function') chamarUI('aviso', texto, tom);
    else if (st.game) st.game.toast(texto, tom);
  }
  // células ocupadas pelos pés do jogador (para não emparedar o boneco)
  function celulasJogador() {
    const p = st.game && st.game.player, out = new Set();
    if (!p) return out;
    for (const [dx, dy] of [[-5, -4], [5, -4], [-5, -0.5], [5, -0.5]]) out.add(Math.floor((p.x + dx) / T) + ',' + Math.floor((p.y + dy) / T));
    return out;
  }
  function verificar(cell) {
    const lg = L(), sel = st.sel;
    if (!lg || !cell) return null;
    if (sel.ferramenta === 'demolir') {
      const s = st.snap, m = s.moveis.find((mm) => mm.cells.some((c) => c.x === cell.x && c.y === cell.y));
      if (m) return { cells: m.cells, ok: true, demolir: true };
      const tem = !!(s.paredes[cell.y][cell.x] || s.pisos[cell.y][cell.x]);
      const porta = s.entrada && cell.x === s.entrada.x && cell.y === s.entrada.y && !!s.paredes[cell.y][cell.x];
      return { cells: [cell], ok: tem && !porta && !s.entregue, demolir: true, motivo: tem ? '' : 'Nada para demolir aqui.' };
    }
    if (!sel.itemId) return { cells: [cell], ok: false, motivo: 'Escolha um item no catálogo.' };
    const def = defDe(sel.itemId);
    const cells = lg.getFootprint(sel.itemId, cell.x, cell.y, sel.rot);
    const r = lg.canPlace(sel.itemId, cell.x, cell.y, sel.rot);
    let ok = !!(r && r.ok), motivo = r && r.motivo;
    if (ok && def && def.bloqueia && def.tipo !== 'piso') {
      const pes = celulasJogador();
      if ((cells.length ? cells : [cell]).some((c) => pes.has(c.x + ',' + c.y))) { ok = false; motivo = 'Saia da célula antes de construir aí.'; }
    }
    return { cells: cells.length ? cells : [cell], ok, motivo, custo: r && r.custo };
  }
  function recalcularFantasma() { st.fantasma = st.modo && st.hover ? verificar(st.hover) : null; }
  function aplicar(cell, repetindo) {
    const lg = L();
    if (!lg || !cell || !st.snap) return;
    if (st.snap.entregue) { if (!repetindo) aviso('A obra já foi entregue. Passeie pela casa!'); return; }
    const v = verificar(cell);
    if (!v) return;
    if (!v.ok) { if (!repetindo) aviso(v.motivo || 'Não dá para construir aqui.', 'bad'); return; }
    let r;
    if (st.sel.ferramenta === 'demolir') {
      r = lg.remove(cell.x, cell.y);
      if (r && r.ok) { if (DL.sfx) DL.sfx.crunch(); if (r.reembolso && !repetindo) aviso('Vendido/demolido: +R$ ' + r.reembolso + ' no orçamento.', 'ok'); }
    } else {
      r = lg.place(st.sel.itemId, cell.x, cell.y, st.sel.rot);
      if (r && r.ok && DL.sfx) (defDe(st.sel.itemId) || {}).tipo === 'piso' ? DL.sfx.chalk() : DL.sfx.blip();
    }
    if (r && !r.ok && !repetindo) aviso(r.motivo, 'bad');
    if (r && r.ok && st.game && DL.fx) {
      const c = cell;
      DL.fx.burst(c.x * T + 8, c.y * T + 8, 2, 'spark');
    }
  }
  // pinta em linha entre duas células, 4-conectada: o arrasto (que na tela corta o grid isométrico na
  // diagonal) não deixa buracos entre as células
  function linha(a, b, fn) {
    let x = a.x, y = a.y;
    const dx = Math.abs(b.x - x), dy = Math.abs(b.y - y), sx = x < b.x ? 1 : -1, sy = y < b.y ? 1 : -1;
    let err = dx - dy;
    for (let n = 0; n < 128 && (x !== b.x || y !== b.y); n++) {
      if (2 * err > -dy) { err -= dy; x += sx; } else { err += dx; y += sy; }
      fn({ x, y });
    }
  }
  const pintavel = () => {
    if (st.sel.ferramenta === 'demolir') return true;
    const d = defDe(st.sel.itemId);
    return !!d && (d.tipo === 'piso' || d.tipo === 'parede');
  };

  function screenToCell(clientX, clientY) {
    const game = st.game, sc = game && game.scene;
    if (!st.ativa || !sc) return null;
    const canvas = sc.canvas, rc = canvas.getBoundingClientRect();
    const w = sc.screenToWorld(clientX - rc.left, clientY - rc.top);
    const x = Math.floor(w.x / T), y = Math.floor(w.y / T), t = tamanho();
    return x >= 0 && y >= 0 && x < t.W && y < t.H ? { x, y } : null;
  }

  /* ---------- ponteiro no canvas (mouse e toque) ---------- */
  // Em modo construção o toque no chão constrói (e não move câmera/joystick flutuante); o joystick fixo segue valendo.
  function capturaCanvas(ev) {
    const game = st.game;
    return st.ativa && st.modo && game && game.scene && ev.target === game.scene.canvas && !game.locked && !game.fade;
  }
  window.addEventListener('pointerdown', (ev) => {
    if (!capturaCanvas(ev)) return;
    if (ev.pointerType === 'mouse' && ev.button === 2) { ev.preventDefault(); girar(); return; }
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    if (st.traco) return; // um dedo por vez
    ev.preventDefault();
    ev.stopImmediatePropagation();
    const cell = screenToCell(ev.clientX, ev.clientY);
    st.hover = cell; recalcularFantasma();
    st.traco = { id: ev.pointerId, ultima: cell };
    try { st.game.scene.canvas.setPointerCapture(ev.pointerId); } catch (_) { /* ok */ }
    if (cell) aplicar(cell, false);
  }, true);
  window.addEventListener('pointermove', (ev) => {
    if (!st.ativa || !st.modo || !st.game || !st.game.scene) return;
    if (st.traco && ev.pointerId !== st.traco.id) return;
    if (!st.traco && ev.target !== st.game.scene.canvas) return;
    if (st.traco) ev.stopImmediatePropagation();
    const cell = screenToCell(ev.clientX, ev.clientY);
    const mudou = !cell || !st.hover || cell.x !== st.hover.x || cell.y !== st.hover.y;
    if (mudou) { st.hover = cell; recalcularFantasma(); }
    if (st.traco && cell && pintavel()) {
      const a = st.traco.ultima;
      if (a && (a.x !== cell.x || a.y !== cell.y)) linha(a, cell, (c) => aplicar(c, true));
      else if (!a) aplicar(cell, true);
      st.traco.ultima = cell;
    }
  }, true);
  const fimTraco = (ev) => {
    if (!st.traco || ev.pointerId !== st.traco.id) return;
    st.traco = null;
    if (ev.pointerType === 'touch') { st.hover = null; recalcularFantasma(); }
    ev.stopImmediatePropagation();
  };
  for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, fimTraco, true);
  window.addEventListener('contextmenu', (ev) => { if (capturaCanvas(ev)) ev.preventDefault(); }, true);
  window.addEventListener('blur', () => { st.traco = null; });

  /* ================================================================== */
  /* Desenho do grid, do destaque e do fantasma                          */
  /* ================================================================== */
  function cellPoly(g, x, y, ins) {
    const a = ins || 0;
    g.beginPath();
    g.moveTo(x * T + a, y * T + a); g.lineTo(x * T + T - a, y * T + a); g.lineTo(x * T + T - a, y * T + T - a); g.lineTo(x * T + a, y * T + T - a);
    g.closePath();
  }
  function desenharGrid(g, sc) {
    const t = tamanho(), s = st.snap;
    if (st.modo) {
      g.fillStyle = 'rgba(255,255,255,0.32)';
      for (let x = 0; x <= t.W; x++) g.fillRect(x * T - 0.25, 0, 0.5, t.H * T);
      for (let y = 0; y <= t.H; y++) g.fillRect(0, y * T - 0.25, t.W * T, 0.5);
      // a área da sala do briefing (onde vão piso de madeira e móveis)
      if (s && s.areaSala) {
        const a = s.areaSala, x0 = a.x * T, y0 = a.y * T, x1 = (a.x + a.width) * T, y1 = (a.y + a.height) * T;
        g.fillStyle = 'rgba(236,122,28,0.85)';
        for (let x = x0; x < x1; x += 4) { g.fillRect(x, y0 - 0.4, 2, 0.8); g.fillRect(x, y1 - 0.4, 2, 0.8); }
        for (let y = y0; y < y1; y += 4) { g.fillRect(x0 - 0.4, y, 0.8, 2); g.fillRect(x1 - 0.4, y, 0.8, 2); }
      }
    }
    const d = st.destaque;
    if (d && sc.t < d.ate) {
      const k = 0.5 + 0.5 * Math.sin(sc.t * 8);
      g.fillStyle = 'rgba(236,122,28,' + (0.25 + 0.35 * k).toFixed(2) + ')';
      cellPoly(g, d.x, d.y, 0.5); g.fill();
      g.fillStyle = '#ec7a1c';
      const x0 = d.x * T, y0 = d.y * T;
      g.fillRect(x0, y0, T, 1); g.fillRect(x0, y0 + T - 1, T, 1); g.fillRect(x0, y0, 1, T); g.fillRect(x0 + T - 1, y0, 1, T);
    } else if (d) st.destaque = null;
  }
  function desenharFantasma(g, sc) {
    const f = st.fantasma;
    if (!st.modo || !f) return;
    const cor = f.ok ? (f.demolir ? '236,122,28' : '126,224,161') : '229,72,77';
    sc.groundTransform(g);
    for (const c of f.cells) {
      g.fillStyle = 'rgba(' + cor + ',0.38)'; cellPoly(g, c.x, c.y, 0.5); g.fill();
      g.fillStyle = 'rgba(' + cor + ',0.95)';
      g.fillRect(c.x * T, c.y * T, T, 0.8); g.fillRect(c.x * T, c.y * T + T - 0.8, T, 0.8);
      g.fillRect(c.x * T, c.y * T, 0.8, T); g.fillRect(c.x * T + T - 0.8, c.y * T, 0.8, T);
    }
    if (f.demolir) {
      // um X sobre a célula do martelo
      const c = f.cells[0];
      g.fillStyle = 'rgba(' + cor + ',0.95)';
      for (let i = 2; i < 14; i++) { g.fillRect(c.x * T + i, c.y * T + i, 1, 1); g.fillRect(c.x * T + 15 - i, c.y * T + i, 1, 1); }
      return;
    }
    // prévia translúcida do objeto (paredes e móveis)
    const def = defDe(st.sel.itemId);
    if (!def || def.tipo === 'piso') return;
    g.save();
    g.globalAlpha = f.ok ? 0.6 : 0.35;
    if (def.tipo === 'parede') {
      const c = f.cells[0];
      desenharParede(g, sc, { px: c.x * T, py: c.y * T, cx: c.x, cy: c.y, tipoParede: def.id });
    } else {
      desenharMovel(g, sc, { itemId: def.id, rot: st.sel.rot, rect: rectDe(f.cells) });
    }
    g.restore();
  }

  /* ================================================================== */
  /* API para a UI                                                       */
  /* ================================================================== */
  function setModoConstrucao(on) {
    on = !!on;
    if (st.modo === on) return st.modo;
    st.modo = on;
    st.traco = null;
    if (!on) st.hover = null;
    recalcularFantasma();
    document.body.classList.toggle('arq-construcao', on);
    if (st.game && st.game.scene) st.game.scene.refreshWorld(); // paredes baixam/sobem
    emitir('arqobra:modo', { ativo: on });
    return on;
  }
  function setSelecao(o) {
    o = o || {};
    if (o.ferramenta === 'demolir' || o.ferramenta === 'martelo') st.sel.ferramenta = 'demolir';
    else if (o.ferramenta) st.sel.ferramenta = 'construir';
    if ('itemId' in o) { st.sel.itemId = o.itemId || null; if (o.itemId && !o.ferramenta) st.sel.ferramenta = 'construir'; }
    if (o.rot && ROTS.includes(o.rot)) st.sel.rot = o.rot;
    recalcularFantasma();
    emitir('arqobra:selecao', Object.assign({}, st.sel));
    return Object.assign({}, st.sel);
  }
  function girar() {
    const i = ROTS.indexOf(st.sel.rot);
    setSelecao({ rot: ROTS[(i + 1) % 4] });
    if (DL.sfx) DL.sfx.blip();
    return st.sel.rot;
  }
  function destacarCelula(cell, segundos) {
    if (!cell || !st.game || !st.game.scene) { st.destaque = null; return; }
    st.destaque = { x: cell.x, y: cell.y, ate: st.game.scene.t + (segundos || 4) };
  }
  const taskConcluida = () => ler(KEY_TASK) === '1';
  function sair() {
    const game = st.game || DL.game;
    if (!st.ativa || !game || (game.fade && game.fade.id)) return false;
    if (DL.sfx) DL.sfx.door();
    game.toast('Voltando para a Sala 8 · Arquitetura…', 'ok');
    game.goTo(SALA, Object.assign({}, VOLTA));
    return true;
  }
  function entregar() {
    const lg = L();
    if (!lg || !st.ativa) return { ok: false, motivo: 'A obra não está aberta.' };
    const r = lg.entregar();
    if (!r || !r.ok) { aviso((r && r.motivo) || 'Ainda faltam metas da prancheta.', 'bad'); return r || { ok: false }; }
    gravar(KEY_TASK, '1');
    gravarS(KEY_AVISO, '1');
    setModoConstrucao(false);
    emitir('arqobra:entregue', { saldo: r.saldo });
    if (DL.fx && st.game && st.game.player) DL.fx.burst(st.game.player.x, st.game.player.y, 24, 'spark');
    if (DL.sfx) DL.sfx.chord(2);
    st.game.toast('Obra entregue! O cliente adorou a reforma.', 'ok');
    setTimeout(() => { if (st.ativa) sair(); }, 1400);
    return r;
  }

  Arq.Cena = {
    MAPA, SALA,
    ativa: () => st.ativa,
    setModoConstrucao, modoConstrucao: () => st.modo,
    setSelecao, selecao: () => Object.assign({}, st.sel),
    setGhost: (itemId, rot) => setSelecao({ itemId, rot }),
    setRotacao: (rot) => setSelecao({ rot }).rot,
    girar,
    screenToCell,
    celulaSob: () => (st.hover ? Object.assign({}, st.hover) : null),
    destacarCelula,
    sair, entregar, taskConcluida,
  };

  /* ================================================================== */
  /* O mapa da Casa em Reforma                                           */
  /* ================================================================== */
  function desenharPlaca(g, sc, e) {
    const x = e.px + 8, y = e.py + 8;
    K.isoT(g, sc);
    K.box(g, x - 0.8, y - 0.8, x + 0.8, y + 0.8, 0, 14, tons('#6b4a2c'));
    K.box(g, x - 6, y - 0.6, x + 6, y + 0.6, 12, 22, { s: '#0f7a50', e: '#0b5a3c', t: '#7ee0a1' });
    K.line(g, [x - 4, y + 0.7, 18], [x + 4, y + 0.7, 18], '#ffffff', 1);
    K.line(g, [x - 4, y + 0.7, 15], [x + 2, y + 0.7, 15], '#ec7a1c', 1);
    return null;
  }
  const PLACA = { id: 'ARQ-PLACA', kind: 'arq-placa', tx: 7, ty: 9, solid: false, isoH: 24, drawIso: desenharPlaca, useDist: 22 };

  const defMapa = {
    id: MAPA,
    name: 'Casa em Reforma',
    get tiles() { const t = tamanho(); return Array.from({ length: t.H }, () => '.'.repeat(t.W)); },
    items: [PLACA],
    get spawn() { const s = L() && L().getState(); const e = s && s.entrada; return e ? [e.x, Math.min(s.height - 1, e.y + 1)] : [5, 9]; },
    spawnDir: 'up',
    portals: [],
    camera: { tilesWide: 19, minTilesHigh: 11, pixelH: 480, minS: 2 },

    enter(game) {
      st.game = game;
      st.ativa = true;
      st.hover = null; st.traco = null; st.destaque = null;
      const lg = L();
      if (!lg) { game.toast('A lógica da obra não carregou.', 'bad'); return; }
      const sc = game.scene;
      if (DL.FacKit) DL.FacKit.esconderMissao(true);
      // colisão: a matriz da lógica (paredes, janelas e móveis bloqueiam; portas e tapetes não)
      sc.solidAt = function (x, y) {
        const tx = Math.floor(x / T), ty = Math.floor(y / T), lgc = L();
        return !lgc || lgc.isBlocked(tx, ty);
      };
      sc.background = (g) => {
        const c = g.canvas, gr = g.createLinearGradient(0, 0, 0, c.height);
        gr.addColorStop(0, '#9fd3ef'); gr.addColorStop(0.6, '#d8eef4'); gr.addColorStop(1, '#a9c99a');
        g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
      };
      sc.underlay = desenharGrid;
      const placa = game.world.byId['ARQ-PLACA'];
      if (placa) { placa.ix = placa.px + 8; placa.iy = placa.py + 14; }
      if (st.off) st.off();
      st.off = lg.onChange(aoMudar);
      st.snap = lg.getState();
      pintarPisos(game);
      montarObjetos(game);
      document.body.classList.add('arq-obra');
      setModoConstrucao(false);
      chamarUI('abrir', Arq);
      emitir('arqobra:enter', {});
      game.toast(st.snap.entregue ? 'Casa em Reforma · obra entregue. Passeie pela casa!' : 'Casa em Reforma · leia a prancheta do cliente e ative o Modo Construção.', 'ok');
    },

    leave(game) {
      setModoConstrucao(false);
      st.ativa = false;
      st.traco = null; st.hover = null; st.fantasma = null;
      if (st.off) { st.off(); st.off = null; }
      st.objs = [];
      document.body.classList.remove('arq-obra', 'arq-construcao');
      if (DL.FacKit) DL.FacKit.esconderMissao(false);
      if (game && game.scene) { game.scene.background = null; game.scene.underlay = null; }
      chamarUI('fechar');
      emitir('arqobra:leave', {});
    },

    update(game) {
      // o fantasma acompanha o boneco andando (uma célula pode deixar de estar livre)
      if (st.modo && st.hover && st.sel.ferramenta !== 'demolir') recalcularFantasma();
    },

    overlay(g, sc) { desenharFantasma(g, sc); },

    key(game, ev) {
      if (!st.ativa) return false;
      if (chamarUI('key', ev)) return true; // a UI usou a tecla (R, Esc do modal...)
      const u = ui();
      if (u && typeof u.key === 'function' && ev.code === 'KeyR') return false; // R é da UI (sem girar duas vezes)
      if (ev.repeat || game.locked) return false;
      if (ev.code === 'KeyR' && st.modo) { girar(); ev.preventDefault(); return true; }
      if (ev.code === 'KeyB') { setModoConstrucao(!st.modo); ev.preventDefault(); return true; }
      if (ev.code === 'Escape' && st.modo) { setModoConstrucao(false); ev.preventDefault(); return true; }
      return false;
    },

    useLabel(game, e) { return e.id === 'ARQ-PLACA' ? 'Voltar para a Faculdade' : null; },
    use(game, e) {
      if (e.id !== 'ARQ-PLACA') return;
      if (DL.sfx) DL.sfx.blip();
      const u = ui();
      if (u && typeof u.pedirSaida === 'function') return u.pedirSaida();
      return sair();
    },
  };
  DL.registerMap(defMapa);

  /* ================================================================== */
  /* Sala 8: a maquete que leva para a obra                              */
  /* ================================================================== */
  function desenharMaquete(g, sc, e) {
    const x0 = e.px + 1, y0 = e.py + 2, x1 = e.px + 2 * T - 1, y1 = e.py + T - 2, Z = 12;
    K.isoT(g, sc);
    const perna = tons('#5a3d26');
    for (const [a, b] of [[x0 + 1, y0 + 1], [x1 - 3, y0 + 1], [x0 + 1, y1 - 3], [x1 - 3, y1 - 3]]) K.box(g, a, b, a + 2, b + 2, 0, Z - 1, perna);
    K.box(g, x0, y0, x1, y1, Z - 1.5, Z, { s: '#b18a53', e: '#8a693e', t: '#c5a36b' });
    // a base verde do terreno e a casinha com telhado laranja (cores da Serra Dourada)
    K.box(g, x0 + 3, y0 + 1.5, x1 - 3, y1 - 1.5, Z, Z + 1, { s: '#0b5a3c', e: '#094a31', t: '#5f9b3f' });
    const hx0 = x0 + 7, hy0 = y0 + 3, hx1 = x1 - 9, hy1 = y1 - 3;
    K.box(g, hx0, hy0, hx1, hy1, Z + 1, Z + 7, { s: '#f4ecdb', e: '#d8cbb1', t: '#fbf6ea' });
    const mx = (hx0 + hx1) / 2;
    K.poly(g, [[hx0 - 0.5, hy1 + 0.5, Z + 7], [mx, hy1 + 0.5, Z + 11], [mx, hy0 - 0.5, Z + 11], [hx0 - 0.5, hy0 - 0.5, Z + 7]], '#d9691a');
    K.poly(g, [[mx, hy1 + 0.5, Z + 11], [hx1 + 0.5, hy1 + 0.5, Z + 7], [hx1 + 0.5, hy0 - 0.5, Z + 7], [mx, hy0 - 0.5, Z + 11]], '#ec7a1c');
    K.poly(g, [[hx0 - 0.5, hy1 + 0.5, Z + 7], [hx1 + 0.5, hy1 + 0.5, Z + 7], [mx, hy1 + 0.5, Z + 11]], '#f4ecdb');
    K.box(g, hx0 + 2, hy1, hx0 + 4, hy1 + 0.2, Z + 1, Z + 5, tons('#7a5638'));
    // prancheta do cliente ao lado
    K.box(g, x1 - 7, y0 + 3, x1 - 2, y0 + 10, Z, Z + 0.6, { s: '#6b4a2c', e: '#5a3d26', t: '#f6f1e4' });
    K.line(g, [x1 - 6, y0 + 5, Z + 0.7], [x1 - 3, y0 + 5, Z + 0.7], '#0f7a50', 0.6);
    K.line(g, [x1 - 6, y0 + 7, Z + 0.7], [x1 - 3, y0 + 7, Z + 0.7], '#ec7a1c', 0.6);
    // brilho chamando (como o portal do DataLab, mas discreto)
    const k = 0.5 + 0.5 * Math.sin((sc.t || 0) * 3);
    g.fillStyle = 'rgba(236,122,28,' + (0.35 + 0.4 * k).toFixed(2) + ')';
    for (let i = 0; i < 3; i++) {
      const tt = ((sc.t || 0) * 0.5 + i / 3) % 1, px = mx + Math.cos(i * 2.1 + sc.t) * 5, py = (hy0 + hy1) / 2 + Math.sin(i * 2.1 + sc.t) * 3, z = Z + 12 + tt * 14;
      g.fillRect(IX(px, py), IY(px, py, z), 1, 1);
    }
    return null;
  }
  const sala8 = DL.MAPS[SALA];
  if (sala8) {
    const [mx, my] = MAQUETE;
    sala8.items.push({ id: 'ARQ-MAQUETE', kind: 'arq-maquete', tx: mx, ty: my, tw: 2, th: 1, solid: true, isoH: 34,
      isoRect: [mx * T, my * T, (mx + 2) * T, (my + 1) * T], drawIso: desenharMaquete,
      ponto: [(mx + 1) * T, my * T + 8], useDist: 26 });
    const sLabel = sala8.useLabel, sUse = sala8.use, sEnter = sala8.enter;
    sala8.useLabel = function (g, e) {
      if (e && e.id === 'ARQ-MAQUETE') return taskConcluida() ? 'Visitar a Casa em Reforma (obra entregue ✓)' : 'Ir para a Casa em Reforma · Task de Arquitetura';
      return sLabel.call(this, g, e);
    };
    sala8.use = function (g, e) {
      if (!e || e.id !== 'ARQ-MAQUETE') return sUse.call(this, g, e);
      if (g.fade && g.fade.id) return;
      if (!L()) return g.toast('A obra ainda não está disponível.', 'bad');
      if (DL.sfx) DL.sfx.door();
      g.toast('Teletransportando para a Casa em Reforma…', 'ok');
      return g.goTo(MAPA);
    };
    sala8.enter = function (g) {
      const r = sEnter.apply(this, arguments);
      if (lerS(KEY_AVISO)) {
        gravarS(KEY_AVISO, null);
        setTimeout(() => { if (g.map === sala8) g.toast('Task de Arquitetura concluída ✓ · obra entregue ao cliente!', 'ok'); }, 900);
      }
      return r;
    };
  }
})();
