/* Venti Experience — Minimapa (canto inferior esquerdo, no lugar antigo do chat).

   Desenha o mapa atual na MESMA projeção isométrica da tela (IX = x − y, IY = (x + y) / 2, ver engine/iso.js),
   então "cima" no minimapa é "cima" na tela e nas setas. Usa só o que já está na memória do jogo:
   DL.game.world (tiles, grade física, itens sólidos, portas), DL.game.player e scene.remoteActors
   (os outros jogadores já recebidos pelo multiplayer). Nenhuma consulta de rede.

   Inicia sozinho. API:
     DL.Minimapa.mostrar(bool)   liga/desliga (padrão ligado)
     DL.Minimapa.atualizar()     refaz a camada fixa (ex.: depois de mexer nos itens do mapa)
     DL.Minimapa.elemento        a section#minimapa
   Some nas mesmas situações do chat (menu, cutscene, troca de mapa, celular/painéis abertos, carregando:
   minimapa.css) e nos mapas sem vista de cima (MAPAS_SEM, ou def.minimapa === false). */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  const T = DL.T || 16;
  const K_RECOLHIDO = 'venti-minimapa-recolhido';
  const MAPAS_SEM = new Set(['abertura', 'voo', 'cockpit', 'cabine']);
  const VISTA_TILES = 30;        // mapa grande: mostra uns 30 tiles em volta do jogador
  const MAX_CAMADA = 4096;       // lado máximo do canvas da camada fixa
  const INTERVALO = 100;         // ms entre quadros (10 fps bastam para um minimapa)
  const COR = {
    fundo: '#2B1429', piso: '#7a4a62', pisoAlt: '#6e4058', parede: '#F4A261', obstaculo: '#3d6f8f',
    movel: '#4A2545', fino: '#2B1429', porta: '#FFD166', eu: '#FFE8A3', euBorda: '#9E4716', outro: '#7ee0a1',
  };

  /* ---------- geometria (pura, testável) ---------- */
  const IX = (x, y) => x - y;
  const IY = (x, y) => (x + y) / 2;
  // escala (px do minimapa por px do mundo) e se o mapa inteiro cabe
  function escala(W, H, lado) {
    const isoW = (W + H) * T, isoH = (W + H) * T / 2;
    const caber = Math.min(lado / isoW, lado / isoH) * 0.94;
    const vista = lado / (VISTA_TILES * T * 1.5);
    return caber >= vista ? { f: caber, inteiro: true } : { f: vista, inteiro: false };
  }
  // canto superior esquerdo da camada (em px do mundo isométrico) = IX mínimo (−H·T) e IY mínimo (0)
  const origem = (H) => ({ x: -H * T, y: 0 });
  // deslocamento da camada para o centro da vista: mapa inteiro centrado, ou o jogador no centro sem sair do mapa
  function centro(W, H, f, lado, inteiro, px, py) {
    const o = origem(H), largura = (W + H) * T * f, altura = (W + H) * T / 2 * f;
    if (inteiro) return { x: (lado - largura) / 2, y: (lado - altura) / 2 };
    let x = lado / 2 - (IX(px, py) - o.x) * f, y = lado / 2 - (IY(px, py) - o.y) * f;
    x = Math.min(0, Math.max(lado - largura, x)); y = Math.min(0, Math.max(lado - altura, y));
    if (largura < lado) x = (lado - largura) / 2;
    if (altura < lado) y = (lado - altura) / 2;
    return { x, y };
  }
  const mapaOK = (game) => !!(game && game.world && game.map && !MAPAS_SEM.has(game.map.id) && game.map.minimapa !== false &&
    game.world.W > 0 && game.world.H > 0 && Array.isArray(game.world.tiles));
  function nomeDoMapa(game) {
    const id = game && game.map && game.map.id;
    const L = DL.Online && DL.Online.Lobby;
    if (L && typeof L.nomeMapa === 'function') return L.nomeMapa(id);
    const nome = game && game.map && typeof game.map.name === 'string' ? game.map.name.trim() : '';
    return nome || 'Mapa';
  }

  /* ---------- camada fixa: piso, paredes, móveis e portas ---------- */
  function losango(g, cx, cy, w, h) {
    g.moveTo(cx, cy - h / 2); g.lineTo(cx + w / 2, cy); g.lineTo(cx, cy + h / 2); g.lineTo(cx - w / 2, cy); g.closePath();
  }
  // a tela de um tile (tx, ty) na camada: centro do losango
  const tileTela = (tx, ty, f, o) => ({ x: (IX((tx + 0.5) * T, (ty + 0.5) * T) - o.x) * f, y: (IY((tx + 0.5) * T, (ty + 0.5) * T) - o.y) * f });
  function desenharCamada(doc, world, f) {
    const W = world.W, H = world.H, o = origem(H);
    const largura = Math.max(1, Math.min(MAX_CAMADA, Math.ceil((W + H) * T * f)));
    const altura = Math.max(1, Math.min(MAX_CAMADA, Math.ceil((W + H) * T / 2 * f)));
    const c = doc.createElement('canvas');
    c.width = largura; c.height = altura;
    const g = c.getContext('2d');
    if (!g) return c;
    const fisica = world.solidFisico || world.solid, tiles = world.tiles;
    const vazio = (tx, ty) => tx < 0 || ty < 0 || tx >= W || ty >= H || tiles[ty * W + tx] === '#';
    const dw = 2 * T * f + 0.6, dh = T * f + 0.3; // + um fio: sem frestas entre losangos
    const lote = (cor, teste) => {
      g.fillStyle = cor; g.beginPath();
      for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
        if (!teste(tx, ty)) continue;
        const p = tileTela(tx, ty, f, o); losango(g, p.x, p.y, dw, dh);
      }
      g.fill();
    };
    // piso (xadrez discreto), obstáculos de tile (água, pista...), parede = '#' encostado no piso
    lote(COR.piso, (tx, ty) => !vazio(tx, ty) && !fisica[ty * W + tx] && (tx + ty) % 2 === 0);
    lote(COR.pisoAlt, (tx, ty) => !vazio(tx, ty) && !fisica[ty * W + tx] && (tx + ty) % 2 === 1);
    lote(COR.obstaculo, (tx, ty) => !vazio(tx, ty) && fisica[ty * W + tx] && !itemNaGrade(world, tx, ty));
    lote(COR.parede, (tx, ty) => vazio(tx, ty) && tx >= 0 && ty >= 0 && tx < W && ty < H &&
      (!vazio(tx + 1, ty) || !vazio(tx - 1, ty) || !vazio(tx, ty + 1) || !vazio(tx, ty - 1)));
    // móveis sólidos (footprint arredondado, como a física) e caixas finas (postes, lixeiras)
    lote(COR.movel, (tx, ty) => !vazio(tx, ty) && itemNaGrade(world, tx, ty));
    g.fillStyle = COR.fino;
    for (const e of world.items || []) {
      if (e._colisao !== 'fina' || !e.solid) continue;
      const r = (DL.Colisao && DL.Colisao.rect) ? DL.Colisao.rect(e) : null;
      if (!r) continue;
      const p = { x: (IX((r[0] + r[2]) / 2, (r[1] + r[3]) / 2) - o.x) * f, y: (IY((r[0] + r[2]) / 2, (r[1] + r[3]) / 2) - o.y) * f };
      g.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 2, 2);
    }
    return c;
  }
  // o tile é de um item sólido na grade? (marca os móveis com outra cor que o obstáculo de tile)
  function itemNaGrade(world, tx, ty) {
    const cache = world._minimapaGrade;
    if (cache && cache.v === world.version) return cache.set.has(ty * world.W + tx);
    const set = new Set();
    for (const e of world.items || []) {
      if (e._colisao ? e._colisao !== 'grade' : !e.solid) continue;
      const x0 = Math.max(0, Math.floor(e.tx)), y0 = Math.max(0, Math.floor(e.ty));
      const x1 = Math.min(world.W, Math.ceil(e.tx + (e.tw || 1))), y1 = Math.min(world.H, Math.ceil(e.ty + (e.th || 1)));
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) set.add(y * world.W + x);
    }
    world._minimapaGrade = { v: world.version, set };
    return set.has(ty * world.W + tx);
  }

  /* ---------- DOM e laço ---------- */
  let root = null, canvas = null, nomeEl = null, botao = null;
  let ligado = true, recolhido = false, timer = null;
  let camada = null, camadaWorld = null, camadaVersao = -1, camadaLado = 0, camadaF = 0, camadaInteiro = true, ultimaCamada = 0;

  let mqReduz = null;
  function movimentoReduzido() {
    if (mqReduz === null) {
      try { mqReduz = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : false; } catch (_) { mqReduz = false; }
    }
    return !!(mqReduz && mqReduz.matches);
  }
  function lerRecolhido() { try { return localStorage.getItem(K_RECOLHIDO) === '1'; } catch (_) { return false; } }
  function gravarRecolhido(v) { try { localStorage.setItem(K_RECOLHIDO, v ? '1' : '0'); } catch (_) { /* sem storage */ } }

  function construir() {
    if (root || typeof document === 'undefined' || !document.body) return;
    root = document.createElement('section');
    root.id = 'minimapa';
    root.className = 'minimapa';
    root.setAttribute('aria-label', 'Minimapa');
    root.hidden = true;
    root.innerHTML =
      '<header class="minimapa__topo">' +
        '<span class="minimapa__nome"></span>' +
        '<button type="button" class="minimapa__recolher" aria-expanded="true" aria-controls="minimapaTela" aria-label="Recolher minimapa" title="Recolher minimapa">▾</button>' +
      '</header>' +
      '<div class="minimapa__corpo"><canvas id="minimapaTela" class="minimapa__canvas" role="img" aria-label="Minimapa"></canvas></div>';
    document.body.appendChild(root);
    canvas = root.querySelector('canvas');
    nomeEl = root.querySelector('.minimapa__nome');
    botao = root.querySelector('.minimapa__recolher');
    botao.addEventListener('click', (ev) => { ev.stopPropagation(); recolher(!recolhido); });
    // Enter/Espaço ativam o botão, sem disparar game.use() no mesmo evento.
    botao.addEventListener('keydown', (ev) => ev.stopPropagation());
    // não deixa clique/toque no minimapa virar clique no jogo por baixo
    for (const ev of ['pointerdown', 'mousedown', 'touchstart']) root.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
    recolher(lerRecolhido(), true);
  }
  function recolher(v, inicial) {
    recolhido = !!v;
    if (!root) return;
    root.classList.toggle('is-recolhido', recolhido);
    botao.setAttribute('aria-expanded', String(!recolhido));
    const txt = recolhido ? 'Mostrar minimapa' : 'Recolher minimapa';
    botao.setAttribute('aria-label', txt); botao.title = txt;
    botao.textContent = recolhido ? '▸' : '▾';
    if (!inicial) gravarRecolhido(recolhido);
    if (!recolhido) quadro(true);
  }

  function ladoCss() {
    const r = canvas && canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : null;
    return Math.max(64, Math.round((r && r.width) || 200));
  }

  function quadro(forcar) {
    const game = DL.game;
    if (!root) return;
    const ok = ligado && mapaOK(game);
    if (root.hidden === ok) root.hidden = !ok;
    if (!ok) return;
    // o nome fica na barra mesmo recolhido: atualiza antes de decidir se desenha
    const nome = nomeDoMapa(game);
    if (nomeEl.textContent !== nome) { nomeEl.textContent = nome; canvas.setAttribute('aria-label', 'Minimapa: ' + nome); }
    if (recolhido || (typeof document !== 'undefined' && document.hidden)) return;
    const world = game.world, lado = ladoCss(), dpr = Math.min(2, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1);
    // camada fixa: refeita ao trocar de mapa, de tamanho, ou quando os itens mudam (no máximo a cada 0,5 s)
    const agora = Date.now();
    if (forcar || camadaWorld !== world || camadaLado !== lado ||
        (camadaVersao !== world.version && agora - ultimaCamada > 500)) {
      const e = escala(world.W, world.H, lado * dpr);
      camada = desenharCamada(document, world, e.f);
      camadaWorld = world; camadaVersao = world.version; camadaLado = lado; camadaF = e.f; camadaInteiro = e.inteiro; ultimaCamada = agora;
    }
    const px = lado * dpr;
    if (canvas.width !== px) { canvas.width = px; canvas.height = px; }
    const g = canvas.getContext('2d');
    if (!g) return;
    const p = game.player, f = camadaF, o = origem(world.H);
    const c = centro(world.W, world.H, f, px, camadaInteiro, p ? p.x : world.W * T / 2, p ? p.y : world.H * T / 2);
    const tela = (x, y) => ({ x: c.x + (IX(x, y) - o.x) * f, y: c.y + (IY(x, y) - o.y) * f });
    g.imageSmoothingEnabled = false;
    g.fillStyle = COR.fundo; g.fillRect(0, 0, px, px);
    g.drawImage(camada, Math.round(c.x), Math.round(c.y));
    // portas (piscam devagar; paradas com movimento reduzido)
    const pulso = movimentoReduzido() ? 1 : 0.65 + 0.35 * Math.sin(agora / 320);
    g.globalAlpha = pulso; g.fillStyle = COR.porta;
    const rp = Math.max(2, Math.round(2.5 * dpr));
    for (const pt of world.portals || []) {
      const q = tela((pt.tx + 0.5) * T, (pt.ty + 0.5) * T);
      g.fillRect(Math.round(q.x) - rp, Math.round(q.y) - rp, rp * 2, rp * 2);
    }
    g.globalAlpha = 1;
    // outros jogadores (já na cena: sem rede)
    const rr = Math.max(2, Math.round(2.5 * dpr));
    g.fillStyle = COR.outro;
    for (const a of (game.scene && game.scene.remoteActors) || []) {
      if (!a || a.hidden || !Number.isFinite(a.x) || !Number.isFinite(a.y)) continue;
      const q = tela(a.x, a.y);
      g.beginPath(); g.arc(q.x, q.y, rr, 0, Math.PI * 2); g.fill();
    }
    // você: seta para onde olha (direções da tela)
    if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) {
      const q = tela(p.x, p.y), s = Math.max(4, 4.5 * dpr);
      const ang = { up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 }[p.dir] ?? Math.PI / 2;
      g.save(); g.translate(q.x, q.y); g.rotate(ang);
      g.beginPath(); g.moveTo(s * 1.2, 0); g.lineTo(-s * 0.8, s * 0.85); g.lineTo(-s * 0.35, 0); g.lineTo(-s * 0.8, -s * 0.85); g.closePath();
      g.fillStyle = COR.eu; g.strokeStyle = COR.euBorda; g.lineWidth = Math.max(1.5, dpr * 1.2);
      g.fill(); g.stroke(); g.restore();
    }
  }

  function iniciar() {
    construir();
    if (!root || timer) return;
    timer = setInterval(() => { try { quadro(false); } catch (e) { console.warn('[Minimapa]', e); } }, INTERVALO);
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('visibilitychange', () => { if (!document.hidden) quadro(false); });
    }
    if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('resize', () => { camadaLado = 0; });
  }

  DL.Minimapa = {
    mostrar(v) { ligado = v !== false; quadro(true); },
    atualizar() { camadaWorld = null; quadro(true); },
    get elemento() { return root; },
    // geometria exposta para os testes
    _geo: { IX, IY, escala, centro, origem, mapaOK, nomeDoMapa, itemNaGrade, MAPAS_SEM, movimentoReduzido },
    _quadro: quadro,
    _iniciar: iniciar,
  };
  if (typeof document !== 'undefined' && document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
