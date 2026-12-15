/* Trivento Experience — a PRAÇA JOVEM, sala própria (mapa 'praca'). Na rua fica só a fachada (o pórtico com
   o letreiro, a mureta verde e a prévia bloqueada: maps/rua-praca.js); passar por baixo do letreiro escurece
   a tela e o jogo continua aqui, como na porta da faculdade. Um lugar de convivência ao ar livre, à noite.

   O terreno é maior que o pedaço que a praça tinha na rua: as zonas têm corredores largos entre si.
   Do fundo (oeste, junto ao muro) para a entrada (leste):
     · FUNDO: quadra de BASQUETE (com traves de futsal), quadra de VÔLEI DE AREIA e campo de FUTEBOL SOCIETY de
       grama, cada uma no seu alambrado, com calçada entre elas; muro de GRAFITE atrás de tudo (e no fundo norte)
     · MEIO: pista de SKATE — street com quarter pipe, funbox, corrimão e ledges, e no sul (onde era o bowl)
       kicker, pirâmide, rail baixo e caixote; ao sul da pista, onde era a arquibancada, a ACADEMIA AO AR LIVRE
       (maps/praca-academia.js)
     · SUL: a convivência (mesas de piquenique, pingue-pongue e um varal de lâmpadas)
     · ARENA DAS ATLÉTICAS (o fundo sul, depois de um canteiro): o paredão com os bandeirões gigantes de cada
       atlética, o muro com o letreiro, o brasão no chão com a torcida e a barraca de filiação
       (maps/praca-atleticas.js). Do pórtico até lá há uma trilha pintada no chão.
     · ENTRADA: canteiros com arbustos, postes de luz, banco, bicicletário, bebedouro e o letreiro de néon
       "PRAÇA JOVEM" por dentro; o jogador nasce aqui, de costas para o pórtico (que volta para a rua)

   O jogador (E): arremessa na cesta, saca no vôlei, chuta a gol, anda de skate (sobe sozinho ao pisar na pista), grafita o
   apelido no muro (fica guardado neste aparelho), senta nos bancos/mesas, malha na academia ao ar livre e bebe água.

   Letras: ρ piso · θ basquete · ψ areia · γ grama · σ pista · α academia · X muro/borda · J canteiro
   (letras gregas: DL.FLOORS é de todos os mapas e P, Q e S já são de outros; as cores são as mesmas da rua)

   A fachada da rua usa os desenhos daqui por DL.Praca.arte (muros, alambrado, canteiros, poste e letreiro). */
(function () {
  'use strict';
  const DL = window.DL, T = DL.T, R = DL.R, hash = DL.hash, K = DL.isoKit, A = DL.Arte;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const IX = (x, y) => x - y, IY = (x, y, z) => (x + y) / 2 - (z || 0);
  const sorteia = (l) => l[Math.floor(Math.random() * l.length)];

  /* ------------------------------------------------------------------ */
  /* Terreno (tiles)                                                     */
  /* ------------------------------------------------------------------ */
  // os blocos, deslocados em relação ao desenho antigo (que ficava apertado na rua):
  //   vôlei e campo descem (calçada entre as quadras), a pista vai para o leste (corredor entre o alambrado
  //   e a pista), a convivência desce para longe da pista e a entrada fica mais a leste ainda
  const OV = 3, OC = 6;                 // vôlei e campo (y)
  const PX = 4, PY = 1;                 // pista de skate (x, y)
  const CVX = 4, CVY = 6;               // convivência (x, y)
  const FX = 7, FY = 1;                 // a frente / entrada (x, y)
  const W = 31, H = 59;                 // o mapa inteiro (com a borda)
  const PRACA = { x0: 1, y0: 2, x1: 30, y1: 58 };
  const MURO_N = { x0: 1, y0: 2, x1: 30, y1: 3, h: 46 };    // o muro do fundo norte (pintado do lado sul)
  const MURO_O = { x0: 1, y0: 3, x1: 2, y1: 43, h: 46 };    // o muro do fundo oeste (pintado do lado leste)
  // a quadra de basquete é a mesma do Streetball (meia quadra 128 de largura): linhas 128 x 172.8
  const BASQ = { x0: 2, y0: 3, x1: 11, y1: 15.6 }, LBASQ = { x0: 2.5, y0: 4, x1: 10.5, y1: 14.8 };
  const VOLEI = { x0: 2, y0: 13 + OV, x1: 11, y1: 21 + OV }, LVOLEI = { x0: 3.5, y0: 14 + OV, x1: 9.5, y1: 20 + OV }, REDE_Y = 17 + OV;
  const CAMPO = { x0: 2, y0: 21 + OC, x1: 11, y1: 36 + OC }, LCAMPO = { x0: 3, y0: 22 + OC, x1: 10, y1: 35 + OC };
  const PISTA = { x0: 12 + PX, y0: 3 + PY, x1: 21 + PX, y1: 31 + PY };
  // a academia ao ar livre: plataforma cercada por uma grade (anel Φ, sólido) ao sul da pista, acima do varal da
  // convivência; aparelhos no anel, virados para dentro, e três portões. Desenho em maps/praca-academia.js
  // (ampliada para oeste, x 16-18: o vazio do canto de cima/esquerda na tela; x 12-15 segue calçada até o campo)
  const ACAD = { x0: 16, y0: 32, x1: 26, y1: 37 };
  const PORTOES = [[22, 32], [16, 34], [25, 34]];
  const APARELHOS = [
    ['BARRA', 20, 32, 'N'], ['PARALELAS', 21, 32, 'N'], ['REMADA', 23, 32, 'N'], ['ROTACAO', 24, 32, 'N', { ix: 24.2 }],
    ['SUPINO', 20, 36, 'S'], ['AGACHAMENTO', 21, 36, 'S'], ['HALTERES', 22, 36, 'S'], ['LEGPRESS', 23, 36, 'S'], ['BICICLETA', 24, 36, 'S', { ix: 24.2 }],
    ['ABDOMINAL', 16, 33, 'O'], ['CAMINHADA', 16, 35, 'O'], ['SACO', 25, 33, 'L'], ['PLACA', 25, 35, 'L'],
    // ix deslocado em ROTACAO, BICICLETA e PARALELAS-2: o ponto padrão ficava a <5 px do SACO, da PLACA e do ABDOMINAL
    // a ala nova (oeste): mais uma estação de cada lado na grade norte (o sul virou a mesa flexora)
    ['PARALELAS-2', 17, 32, 'N', { ix: 17.8 }], ['BARRA-2', 18, 32, 'N'],
    // remada sentada no cabo: no miolo (a antiga borda oeste, livre), coluna a oeste; usa-se do lado leste (20,35).
    // ponto de uso em y+0.2 (o padrão y+0.6 ficava a ~2 px do ponto do supino, 20.5,35.7)
    ['REMADA-CABO', 19, 35, 'O', { dyUso: 0.2 }],
    // cadeira extensora no vão livre da grade norte; mesa flexora (2 tiles, deitado ao longo de x) no lugar
    // de LEGPRESS-2 + HALTERES-2, com o ponto de uso no meio da mesa
    ['EXTENSORA', 19, 32, 'N'],
    ['FLEXORA', 17, 36, 'S', { tw: 2, ix: 18.0, iy: 35.7 }],
  ].map(([nome, tx, ty, face, o = {}]) => ({
    id: 'PRACA-ACAD-' + nome, nome, tx, ty, face, tw: o.tw || 1,
    // o ponto de uso: um tile para dentro, na frente do aparelho
    ix: o.ix != null ? o.ix * T : face === 'N' || face === 'S' ? (tx + 0.5) * T : face === 'O' ? (tx + 1.4) * T : (tx - 0.4) * T,
    iy: o.iy != null ? o.iy * T : o.dyUso != null ? (ty + o.dyUso) * T : face === 'N' ? (ty + 1.6) * T : face === 'S' ? (ty - 0.3) * T : (ty + 0.6) * T,
  }));
  const naGrade = (tx, ty) => tx >= ACAD.x0 && tx < ACAD.x1 && ty >= ACAD.y0 && ty < ACAD.y1 &&
    (tx === ACAD.x0 || tx === ACAD.x1 - 1 || ty === ACAD.y0 || ty === ACAD.y1 - 1) && !PORTOES.some(([x, y]) => x === tx && y === ty);
  // os obstáculos do sul da pista (desenho em praca-academia.js, física aqui): perfis em x, z em px
  const OBST_SUL = [
    { id: 'PRACA-KICKER', tipo: 'kicker', x0: 14 + PX, y0: 18.4 + PY, x1: 15.5 + PX, y1: 20 + PY, h: 8 },
    { id: 'PRACA-PIRAMIDE', tipo: 'piramide', x0: 13 + PX, y0: 21.4 + PY, x1: 17 + PX, y1: 23 + PY, h: 8 },
    { id: 'PRACA-RAIL', tipo: 'rail', x0: 12.8 + PX, y0: 25.3 + PY, x1: 17 + PX, y1: 25.5 + PY, h: 5 },
    { id: 'PRACA-CAIXOTE', tipo: 'caixote', x0: 13 + PX, y0: 27.6 + PY, x1: 16.5 + PX, y1: 28.6 + PY, h: 6 },
  ];
  const CANTEIRO_SUL = 57;              // daqui para baixo é canteiro (baixo: nada alto na frente da câmera)
  // a Arena das Atléticas (λ) e o canteiro entre ela e a praça, com uma passagem de cada lado
  // (o paredão de bandeirões fica na beira sul do canteiro: atrás dele não anda ninguém, então ele não tapa nada)
  const ARENA = { x0: 2, y0: 46, x1: 29, y1: 57 };
  const SEBE = { y0: 43, y1: 46, oeste: 5, leste: 25 };   // canteiro em y0 ≤ ty < y1, menos tx < oeste e tx ≥ leste
  const FRENTE_X = 29;                  // a última coluna: canteiro, menos a passagem do pórtico
  const PASSAGEM = { y0: 21, y1: 26 };  // as linhas da passagem embaixo do letreiro (y0 ≤ ty < y1)
  const CX = 6.5;                       // o eixo das três quadras do fundo
  const CERCA_X = 11.15;                // o alambrado da frente das quadras

  const dentro = (b, x, y) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1;
  // (x, y) = o centro do tile
  function letra(x, y) {
    if (!dentro(PRACA, x, y)) return 'X';
    if (y < MURO_N.y1 || x < MURO_O.x1) return 'X';
    if (x > FRENTE_X) return y > PASSAGEM.y0 && y < PASSAGEM.y1 ? 'ρ' : 'J';
    if (y > CANTEIRO_SUL) return 'J';
    if (y > SEBE.y0 && y < SEBE.y1) return x < SEBE.oeste || x > SEBE.leste ? 'ρ' : 'J';
    if (y > ARENA.y0) return 'λ';
    if (dentro(BASQ, x, y)) return 'θ';
    if (dentro(VOLEI, x, y)) return 'ψ';
    if (dentro(CAMPO, x, y)) return 'γ';
    if (dentro(ACAD, x, y)) return naGrade(Math.floor(x), Math.floor(y)) ? 'Φ' : 'α';
    if (dentro(PISTA, x, y)) return 'σ';
    return 'ρ';
  }
  const ROWS = [];
  for (let ty = 0; ty < H; ty++) { let s = ''; for (let tx = 0; tx < W; tx++) s += letra(tx + 0.5, ty + 0.5); ROWS.push(s); }
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 'X' : ROWS[Math.floor(y)][Math.floor(x)]);
  // o pórtico: pisar na última coluna da passagem volta para a rua
  const PORTAIS = [];
  for (let ty = PASSAGEM.y0; ty < PASSAGEM.y1; ty++) PORTAIS.push({ tx: FRENTE_X, ty, to: 'rua' });
  const SPAWN = [27, 23];               // dentro, logo depois do letreiro, de costas para o pórtico
  const CHAO = { 'λ': '#3e3a4e', 'ρ': '#4a4d5b', 'θ': '#2c4363', 'ψ': '#7d6e52', 'γ': '#2e5631', 'σ': '#565b68', 'α': '#3d5a4c', 'Φ': '#3d5a4c', X: '#171a22', J: '#1b3327' };
  for (const k in CHAO) DL.FLOORS[k] = (g, px, py) => R(g, px, py, T, T, CHAO[k]);
  const SOLIDOS = { X: 1, J: 1, 'Φ': 1 };

  /* ------------------------------------------------------------------ */
  /* Ferramentas de desenho (as mesmas da rua, para a sala não depender dela) */
  /* ------------------------------------------------------------------ */
  // um sprite em espaço isométrico: fn desenha com K.box / K.poly como se fosse a cena
  function isoSpr(x0, y0, x1, y1, alt, pad, fn) {
    const X0 = Math.floor(x0 - y1) - pad, X1 = Math.ceil(x1 - y0) + pad, Y0 = Math.floor((x0 + y0) / 2 - alt) - pad, Y1 = Math.ceil((x1 + y1) / 2) + pad;
    const c = DL.mk(X1 - X0, Y1 - Y0), g = c.getContext('2d'), fsc = { S: 1, ox: X0, oy: Y0 };
    g.imageSmoothingEnabled = false; g.lineWidth = 1; g.lineJoin = 'round';
    const o = { c, g, fsc, X0, Y0,
      noite(a) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(10,13,38,' + a + ')'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; K.isoT(g, fsc); },
      parede(img, O, U, alpha) { K.setMap(g, fsc, O, U, [0, 0, -1]); g.globalAlpha = alpha == null ? 1 : alpha; g.drawImage(img, 0, 0); g.globalAlpha = 1; K.isoT(g, fsc); },
    };
    K.isoT(g, fsc);
    fn(o, g);
    return o;
  }
  function daNoite(src, a) {
    const c = DL.mk(src.width, src.height), g = c.getContext('2d');
    g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(10,13,38,' + a + ')'; g.fillRect(0, 0, c.width, c.height);
    return c;
  }
  let HALO = null;
  function halo() { // o brilho de um poste, feito uma vez
    if (HALO) return HALO;
    HALO = DL.mk(64, 64); const g = HALO.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,214,150,0.85)'); gr.addColorStop(0.25, 'rgba(255,196,120,0.3)'); gr.addColorStop(1, 'rgba(255,190,110,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return HALO;
  }
  // um objeto em pé: o sprite fica com a base no centro do tile. Devolve a caixa do desenho (rect, para o motor
  // saber o que está embaixo do mouse) e a base (X, Y), que o poste usa para pôr a luz
  const emPeImg = (g, sc, e) => {
    K.isoT(g, sc);
    const X = Math.round(e.px + 8 - (e.py + 8)), Y = Math.round((e.px + 8 + e.py + 8) / 2);
    const x0 = X - (e.img.width >> 1), y0 = Y - e.img.height + (e.dy || 0);
    g.drawImage(e.img, x0, y0);
    return { rect: [x0, y0, x0 + e.img.width, y0 + e.img.height], X, Y };
  };
  function fazBanco() {
    const c = DL.mk(26, 14), g = c.getContext('2d');
    R(g, 1, 4, 24, 3, '#6b4a30'); R(g, 1, 4, 24, 1, '#8a6442'); R(g, 1, 0, 24, 3, '#5a3e28'); R(g, 3, 7, 2, 7, '#2a2d37'); R(g, 21, 7, 2, 7, '#2a2d37');
    return daNoite(c, 0.4);
  }
  const KIT_PROPRIO = { isoSpr, emPe: emPeImg, daNoite, halo };

  // as cestas (aro em px e de onde se arremessa) e os gols do society
  const CESTAS = {
    N: { aro: [CX * T, (LBASQ.y0 + 0.4) * T, 30], linha: [CX * T, 6.9 * T] },
    S: { aro: [CX * T, (LBASQ.y1 - 0.4) * T, 30], linha: [CX * T, (LBASQ.y1 - 2.9) * T] },
  };
  const GOLS = { N: { y: LCAMPO.y0 * T, out: -1 }, S: { y: LCAMPO.y1 * T, out: 1 } };

  /* ------------------------------------------------------------------ */
  /* Os perfis da pista (altura do chão onde o skate passa)               */
  /* ------------------------------------------------------------------ */
  const QP = { x0: 12 + PX, pe: 14 + PX, y0: 4.2 + PY, y1: 11.8 + PY }, DECK_QP = 20, RAIO_QP = 26;
  const quarter = (x) => { const d = QP.pe * T - x; return d <= 0 ? 0 : RAIO_QP - Math.sqrt(Math.max(0, RAIO_QP * RAIO_QP - d * d)); };
  // a faixa do funbox (y = 7): rampa, topo, rampa, chão e o quarter pipe no fim
  function perfilFunbox(x) {
    const X = x / T - PX; // (as medidas abaixo são as do desenho original da pista)
    if (X >= 19) return 0;
    if (X >= 18) return (19 - X) * 7;
    if (X >= 16) return 7;
    if (X >= 15) return (X - 15) * 7;
    return quarter(x);
  }
  const pulo = (x, a, b, h) => { const X = x / T - PX; return X > a && X < b ? h * Math.sin(Math.PI * (b - X) / (b - a)) : 0; };

  // um caminho: segmentos [a, b] (tiles) com a altura z(x, u, y) (px); "pausa" = segundos parado ali
  function caminho(segs) {
    let total = 0;
    const s = segs.map((g) => {
      const a = [g.a[0] * T, g.a[1] * T], b = [(g.b || g.a)[0] * T, (g.b || g.a)[1] * T];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const o = Object.assign({}, g, { a, b, len, ini: total });
      total += len;
      return o;
    });
    return { segs: s, total };
  }
  // os trechos foram medidos na pista original: aqui vão para o lugar novo dela
  const naPista = (segs) => segs.map((g) => Object.assign({}, g, { a: [g.a[0] + PX, g.a[1] + PY], b: g.b && [g.b[0] + PX, g.b[1] + PY] }));
  function ponto(c, d) {
    d = ((d % c.total) + c.total) % c.total;
    let g = c.segs[c.segs.length - 1];
    for (const s of c.segs) if (d < s.ini + s.len) { g = s; break; }
    const u = g.len ? clamp((d - g.ini) / g.len, 0, 1) : 0;
    const x = lerp(g.a[0], g.b[0], u), y = lerp(g.a[1], g.b[1], u);
    return { x, y, z: g.z ? g.z(x, u, y) : 0, dx: g.b[0] - g.a[0], dy: g.b[1] - g.a[1], g, u };
  }
  // anda v·dt px pelo caminho; ao passar por um trecho de pausa, para ali o tempo dele
  function avanca(c, k, v, dt) {
    if (k.pausa > 0) { k.pausa -= dt; return; }
    const m0 = ((k.d % c.total) + c.total) % c.total, m1 = m0 + v * dt;
    for (const s of c.segs) {
      if (!s.pausa) continue;
      const alvo = s.ini > m0 && s.ini <= m1 ? s.ini : s.ini + c.total > m0 && s.ini + c.total <= m1 ? s.ini + c.total : null;
      if (alvo != null) { k.d += alvo - m0 + 0.001; k.pausa = s.pausa; return; }
    }
    k.d += v * dt;
  }
  // skatista do sul: sobe o kicker (voa), passa a pirâmide e volta por fora, perto da academia
  const KICK = OBST_SUL[0], PIR = OBST_SUL[1];
  const perfilKicker = (x) => { const X = x / T; return X > KICK.x0 && X < KICK.x1 ? (X - KICK.x0) / (KICK.x1 - KICK.x0) * KICK.h : 0; };
  const perfilPiramide = (x) => { const X = x / T; return X <= PIR.x0 || X >= PIR.x1 ? 0 : X < PIR.x0 + 1 ? (X - PIR.x0) * PIR.h : X <= PIR.x1 - 1 ? PIR.h : (PIR.x1 - X) * PIR.h; };
  const CAMINHO_SUL = caminho(naPista([
    { a: [12.6, 19.2], b: [17.6, 19.2], z: (x) => { const u = (x / T - KICK.x1) / 1.9; return u > 0 && u < 1 ? KICK.h * (1 - u) + 9 * Math.sin(Math.PI * u) : perfilKicker(x); }, chao: perfilKicker },
    { a: [17.6, 19.2], b: [17.4, 20.6] },
    { a: [17.2, 20.6], b: [12.4, 22.2], z: (x) => perfilPiramide(x), chao: perfilPiramide },
    { a: [12.4, 22.2], pausa: 0.4 },
    { a: [12.4, 22.2], b: [12.6, 19.2] },
    { a: [12.6, 19.2], pausa: 0.6 },
  ]));
  // skatista do funbox: atravessa (pula por cima), sobe o quarter pipe e volta
  const CAMINHO_FUN = caminho(naPista([
    { a: [19.8, 7], b: [12.75, 7], z: (x) => perfilFunbox(x) + pulo(x, 15.8, 18.4, 6), chao: perfilFunbox },
    { a: [12.75, 7], pausa: 0.35 },
    { a: [12.75, 7], b: [19.8, 7], z: (x) => perfilFunbox(x) + pulo(x, 15.8, 18.4, 6), chao: perfilFunbox },
    { a: [19.8, 7], pausa: 0.7 },
  ]));
  // skatista do corrimão: ollie, desliza (faíscas) e volta pelo chão
  const CAMINHO_RAIL = caminho(naPista([
    { a: [19.9, 10.4], b: [19.3, 10.4], z: (x, u) => 6.5 * u + 6 * Math.sin(Math.PI * u), chao: () => 0 },
    { a: [19.3, 10.4], b: [15.4, 10.4], z: () => 6.5, grind: true },
    { a: [15.4, 10.4], b: [15.1, 9.8], z: (x, u) => 6.5 * (1 - u) + 4 * Math.sin(Math.PI * u), chao: () => 0 },
    { a: [15.1, 9.8], b: [15.4, 9.1] },
    { a: [15.4, 9.1], b: [19.6, 9.1] },
    { a: [19.6, 9.1], b: [19.9, 9.7] },
    { a: [19.9, 9.7], b: [19.9, 10.4] },
  ]));

  /* ------------------------------------------------------------------ */
  /* Grafite (paredes vistas de frente: imagens planas coladas no muro)   */
  /* ------------------------------------------------------------------ */
  const SEM_ACENTO = { 'Ã': 'A', 'Á': 'A', 'Ç': 'C', 'Í': 'I', 'É': 'E', 'Ó': 'O' };
  const OITO = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]];
  function concreto(w, h, seed) {
    const c = DL.mk(w, h), g = c.getContext('2d');
    R(g, 0, 0, w, h, '#878a93');
    for (let y = 0; y < h; y += 11) {
      R(g, 0, y, w, 1, '#767982');
      for (let x = ((y / 11) % 2) * 12; x < w; x += 24) R(g, x, y, 1, 11, '#7b7e87');
    }
    for (let i = 0; i < (w * h) / 10; i++) { const x = Math.floor(hash(seed + i * 3) * w), y = Math.floor(hash(seed + i * 7 + 1) * h); R(g, x, y, 1, 1, hash(i + seed) > 0.5 ? '#91949c' : '#7c7f88'); }
    R(g, 0, h - 4, w, 4, '#666971'); R(g, 0, h - 4, w, 1, '#5a5d65'); // a sujeira de chuva no pé do muro
    return c;
  }
  function mancha(g, x0, x1, cy, r, cor, seed) {
    for (let x = x0; x <= x1; x += Math.max(4, r >> 1)) A.disc(g, Math.round(x), Math.round(cy + (hash(seed + x) - 0.5) * 4), Math.round(r + (hash(seed * 3 + x) - 0.5) * 4), cor);
  }
  function gotas(g, x0, x1, y, cor, seed) {
    for (let x = x0; x < x1; x += 5) if (hash(seed + x * 1.7) > 0.55) { const l = 2 + Math.floor(hash(seed + x) * 7); R(g, x, y, 1, l, cor); R(g, x, y + l, 1, 1, cor); }
  }
  // letras "bolha": sombra 3D, contorno preto grosso, contorno colorido, duas cores e o brilho em cima
  function palavra(g, txt, x, y, k, c) {
    for (let d = 1; d <= k; d++) A.text(g, txt, x + d, y + d, k, c.sombra);
    for (const [dx, dy] of OITO) A.text(g, txt, x + dx * 2, y + dy * 2, k, '#15151b');
    for (const [dx, dy] of OITO) A.text(g, txt, x + dx, y + dy, k, c.contorno);
    A.text(g, txt, x, y, k, c.a);
    g.save(); g.beginPath(); g.rect(x - 4, y + Math.round(2.5 * k), A.textW(txt, k) + 8, 6 * k); g.clip(); A.text(g, txt, x, y, k, c.b); g.restore();
    let cx = x;
    for (const ch of txt) {
      const rows = A.FONT[SEM_ACENTO[ch] || ch];
      if (rows) rows.forEach((row, j) => { for (let i = 0; i < 3; i++) if (row[i] === '#' && (j === 0 || rows[j - 1][i] !== '#')) R(g, cx + i * k, y + j * k, Math.max(1, k - 1), 1, c.brilho || 'rgba(255,255,255,0.75)'); });
      cx += 4 * k;
    }
  }
  function tag(g, txt, x, y, cor, k) {
    k = k || 1;
    for (const [dx, dy] of OITO) A.text(g, txt, x + dx, y + dy, k, '#15151b');
    A.text(g, txt, x, y, k, cor);
    const w = A.textW(txt, k);
    R(g, x - 1, y + 6 * k, w + 3, 1, cor); R(g, x + w + 1, y + 6 * k - 1, 2, 1, cor);
  }
  function estrela(g, x, y, cor) { R(g, x - 2, y, 5, 1, cor); R(g, x, y - 2, 1, 5, cor); R(g, x - 1, y - 1, 3, 3, cor); R(g, x, y, 1, 1, '#ffffff'); }
  function coracao(g, x, y, k, cor) {
    ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'].forEach((row, j) => { for (let i = 0; i < 7; i++) if (row[i] === '#') R(g, x + i * k, y + j * k, k, k, cor); });
    R(g, x + k, y + k, k, k, 'rgba(255,255,255,0.7)');
  }
  const COROA = ['#..#..#', '##.#.##', '#######', '#######'];
  function coroa(g, x, y, k, cor) { COROA.forEach((row, j) => { for (let i = 0; i < 7; i++) if (row[i] === '#') R(g, x + i * k, y + j * k, k, k, cor); }); }
  function boneco(g, cx, cy, r, pele, bone) {
    A.disc(g, cx, cy, r + 2, '#15151b'); A.disc(g, cx, cy, r, pele);
    A.disc(g, cx - 3, cy + 3, r - 4, 'rgba(0,0,0,0.12)');
    R(g, cx - 5, cy - 2, 3, 4, '#ffffff'); R(g, cx + 2, cy - 2, 3, 4, '#ffffff'); R(g, cx - 4, cy - 1, 2, 2, '#15151b'); R(g, cx + 3, cy - 1, 2, 2, '#15151b');
    for (let i = -5; i <= 5; i++) R(g, cx + i, cy + 4 + Math.round((25 - i * i) / 12), 1, 1, '#15151b');
    R(g, cx - r, cy - r + 1, 2 * r + 1, 5, bone); R(g, cx - r + 2, cy - r - 2, 2 * r - 3, 3, bone); R(g, cx, cy - r + 3, r + 6, 2, bone);
  }
  function serraMural(g, x, y, w, h) {
    R(g, x - 2, y - 2, w + 4, h + 4, '#15151b');
    for (let j = 0; j < h; j++) { const k = j / h; R(g, x, y + j, w, 1, k < 0.5 ? (k < 0.25 ? '#4a2a7a' : '#8a3a8a') : k < 0.75 ? '#e2566a' : '#ff9a4a'); }
    A.disc(g, x + (w >> 1), y + Math.round(h * 0.62), 10, '#ffd34a'); A.disc(g, x + (w >> 1), y + Math.round(h * 0.62), 7, '#fff1a8');
    for (let i = 0; i < w; i++) {
      const m1 = Math.round(h * 0.55 + 7 * Math.sin(i * 0.11) + 4 * Math.sin(i * 0.31)), m2 = Math.round(h * 0.72 + 5 * Math.sin(i * 0.17 + 2));
      R(g, x + i, y + m1, 1, h - m1, '#3b2466'); R(g, x + i, y + m1, 1, 1, '#ffb15a');
      R(g, x + i, y + m2, 1, h - m2, '#24164a');
    }
    A.text(g, 'SERRA DOURADA', x + ((w - A.textW('SERRA DOURADA', 1)) >> 1), y + h - 7, 1, '#ffe7b0');
  }
  // o muro norte (a imagem anda de oeste para leste; os primeiros 16 px ficam atrás do muro oeste)
  function muroNorte(w) {
    const h = MURO_N.h, c = concreto(w, h, 11), g = c.getContext('2d');
    mancha(g, 24, 82, 23, 15, '#c2357a', 3); gotas(g, 20, 86, 36, '#c2357a', 5);
    palavra(g, 'SKATE', 25, 16, 3, { contorno: '#ffe14a', a: '#ffffff', b: '#ffb3e0', sombra: '#5a1238' });
    boneco(g, 102, 23, 11, '#f2b48a', '#2f7cf6');
    estrela(g, 88, 8, '#ffe14a'); estrela(g, 116, 38, '#7df9ff');
    mancha(g, 140, 230, 23, 15, '#1fa7c4', 9); gotas(g, 136, 234, 36, '#1fa7c4', 4);
    palavra(g, 'TRIVENTO', 138, 15, 3, { contorno: '#1b2f8f', a: '#ffd23f', b: '#ff7a1a', sombra: '#0b1a4a' });
    estrela(g, 240, 9, '#ffffff');
    mancha(g, 254, 300, 23, 14, '#6a3fd1', 7); gotas(g, 252, 304, 35, '#6a3fd1', 8);
    palavra(g, 'VIBE', 256, 16, 3, { contorno: '#ff3fa4', a: '#b6ff3b', b: '#3fd16a', sombra: '#14401f' });
    coracao(g, 310, 12, 2, '#ff3b5c'); estrela(g, 326, 36, '#ffe14a');
    tag(g, 'JP', 19, 4, '#ffffff'); tag(g, 'LUA', 88, 36, '#ffe14a'); tag(g, 'RX', 240, 34, '#7df9ff'); tag(g, 'ZN', 72, 4, '#b6ff3b'); tag(g, 'BR', 312, 32, '#7df9ff');
    if (w > 420) { // o muro da sala é mais comprido: mais um grafite no fim
      mancha(g, 352, 440, 23, 15, '#ff6b35', 41); gotas(g, 348, 444, 36, '#ff6b35', 14);
      palavra(g, 'ROLE', 362, 16, 3, { contorno: '#15151b', a: '#7df9ff', b: '#2f7cf6', sombra: '#0b1a4a' });
      estrela(g, 452, 10, '#ffe14a'); tag(g, 'PJ', 420, 36, '#b6ff3b');
    }
    return c;
  }
  // o muro oeste (a imagem anda do sul para o norte; os primeiros ~120 px ficam atrás da faculdade)
  function muroOeste(w) {
    const h = MURO_O.h, c = concreto(w, h, 23), g = c.getContext('2d');
    mancha(g, 26, 70, 23, 13, '#2a9d8f', 2);
    palavra(g, 'PAZ', 30, 16, 3, { contorno: '#ffffff', a: '#7df9ff', b: '#2f7cf6', sombra: '#0b1a4a' });
    tag(g, 'K7', 84, 8, '#ff9a4a'); tag(g, 'MEL', 90, 32, '#ff3fa4');
    mancha(g, 130, 190, 23, 15, '#2a9d8f', 13); gotas(g, 126, 194, 36, '#2a9d8f', 6);
    palavra(g, 'CANAÃ', 132, 18, 3, { contorno: '#ffffff', a: '#ff4d6d', b: '#ffb703', sombra: '#3a0d1a' });
    estrela(g, 198, 8, '#ffe14a');
    serraMural(g, 210, 6, 88, 34);
    mancha(g, 312, 382, 25, 14, '#ff6b35', 21); gotas(g, 308, 386, 37, '#ff6b35', 9);
    coroa(g, 334, 3, 2, '#ffd23f');
    palavra(g, 'JUNTOS', 312, 18, 3, { contorno: '#00e5ff', a: '#ffffff', b: '#c77dff', sombra: '#2b0a4a' });
    estrela(g, 392, 30, '#7df9ff'); tag(g, 'SD', 202, 36, '#b6ff3b');
    mancha(g, 408, 494, 23, 15, '#3fd16a', 31); gotas(g, 404, 498, 36, '#3fd16a', 12);
    palavra(g, 'ESPORTE', 410, 16, 3, { contorno: '#15151b', a: '#ffe14a', b: '#ff9a4a', sombra: '#3a2a0a' });
    boneco(g, 518, 23, 11, '#8d5a3b', '#ff3fa4');
    mancha(g, 542, 616, 23, 14, '#2f6fd0', 17); gotas(g, 540, 620, 35, '#2f6fd0', 15);
    palavra(g, 'AMIGOS', 545, 17, 3, { contorno: '#ffe14a', a: '#ffffff', b: '#7df9ff', sombra: '#0b1a4a' });
    coracao(g, 622, 10, 2, '#ff3b5c'); estrela(g, 534, 8, '#ffffff'); estrela(g, 500, 38, '#ffe14a');
    tag(g, 'VTX', 470, 4, '#ff3fa4'); tag(g, 'GOL', 600, 36, '#b6ff3b');
    return c;
  }

  /* As tags dos jogadores (guardadas neste aparelho) */
  const KEY_TAGS = 'trivento-praca-grafites', MAX_TAGS = 14;
  const CORES_TAG = ['#ff3fa4', '#7df9ff', '#ffe14a', '#b6ff3b', '#ff9a4a', '#c77dff', '#ffffff', '#ff4d6d'];
  function lerTags() { try { const v = JSON.parse(localStorage.getItem(KEY_TAGS) || '[]'); return Array.isArray(v) ? v.filter((t) => t && (t.muro === 'N' || t.muro === 'O')).slice(-MAX_TAGS) : []; } catch (e) { return []; } }
  function gravarTags(l) { try { localStorage.setItem(KEY_TAGS, JSON.stringify(l.slice(-MAX_TAGS))); } catch (e) { /* modo privado */ } }
  function apelido() {
    const p = DL.Perfil && DL.Perfil.atual ? DL.Perfil.atual() : null;
    const nome = String((p && (p.apelido || p.nome)) || '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Z0-9 ]/g, '').trim().split(/\s+/)[0] || '';
    return nome.slice(0, 8) || 'EU';
  }

  /* ------------------------------------------------------------------ */
  /* Sprites                                                             */
  /* ------------------------------------------------------------------ */
  const KIT = KIT_PROPRIO;
  let PRONTO = null;
  const desenha = (g, sc, e) => { if (!e.spr) return null; K.isoT(g, sc); g.drawImage(e.spr.c, e.spr.X0, e.spr.Y0); return null; };
  const BRANCO = { s: '#e9edf2', e: '#c9ced6', t: '#ffffff' }, AZUL = { s: '#3d5f8a', e: '#2e4a6e', t: '#5a7eaa' };
  const REDE = 'rgba(230,234,240,0.38)';
  function fazMuro(b, lado, tags, base) {
    base = base || (lado === 'N' ? PRONTO.imgN : PRONTO.imgO);
    const img = DL.mk(base.width, base.height), gi = img.getContext('2d');
    gi.drawImage(base, 0, 0);
    for (const t of tags) if (t.muro === lado) tag(gi, t.txt, Math.round(t.pos), t.y, t.cor, 2);
    const x0 = b.x0 * T, y0 = b.y0 * T, x1 = b.x1 * T, y1 = b.y1 * T;
    return KIT.isoSpr(x0, y0, x1, y1, b.h + 4, 8, (o, g) => {
      K.box(g, x0, y0, x1, y1, 0, b.h, { s: '#7b7e86', e: '#6c6f77', t: '#9a9da5' });
      if (lado === 'N') o.parede(img, [x0, y1, b.h], [1, 0, 0]); else o.parede(img, [x1, y1, b.h], [0, -1, 0]);
      K.box(g, x0 - 1, y0 - 1, x1 + 1, y1 + 1, b.h, b.h + 2, { s: '#8e9199', e: '#7c7f87', t: '#b8bbc2' });
      o.noite(0.34);
    });
  }
  // desenha as peças da mais longe para a mais perto da câmera (no mesmo x, só o y conta)
  function emOrdem(pecas) { pecas.sort((a, b) => a[0] - b[0]).forEach((p) => p[1]()); }
  // a trave de futsal e a tabela de basquete numa ponta da quadra (fim N ou S; a quadra corre em y)
  function fazCesta(fim) {
    const out = fim === 'N' ? -1 : 1, yb = (fim === 'N' ? LBASQ.y0 : LBASQ.y1) * T, cx = CX * T;
    const Y = (u) => yb + out * u; // u > 0: atrás da linha de fundo; u < 0: dentro da quadra
    const caixa = (g, u0, u1, v0, v1, z0, z1, c) => K.box(g, cx + v0, Math.min(Y(u0), Y(u1)), cx + v1, Math.max(Y(u0), Y(u1)), z0, z1, c);
    const P3 = (u, v, z) => [cx + v, Y(u), z];
    const uPoste = 0.75 * T, uTab = -0.05 * T, aro = CESTAS[fim].aro, ur = 0.5 * T;
    return KIT.isoSpr(cx - 20, Math.min(Y(T), Y(-0.8 * T)), cx + 20, Math.max(Y(T), Y(-0.8 * T)), 46, 8, (o, g) => {
      emOrdem([
        [Y(ur), () => { // a rede da trave, atrás da linha
          for (let i = 0; i <= 8; i++) K.line(g, P3(ur, -16 + i * 4, 0), P3(ur, -16 + i * 4, 13), REDE);
          for (let z = 2; z <= 12; z += 3) K.line(g, P3(ur, -16, z), P3(ur, 16, z), REDE);
          K.line(g, P3(ur, -16, 13), P3(0, -16, 14), REDE); K.line(g, P3(ur, 16, 13), P3(0, 16, 14), REDE);
          for (const v of [-16, 16]) for (let z = 3; z <= 12; z += 3) K.line(g, P3(ur, v, z), P3(0, v, z), REDE);
        }],
        [Y(0), () => { caixa(g, -1, 1, -17, -15, 0, 14, BRANCO); caixa(g, -1, 1, 15, 17, 0, 14, BRANCO); caixa(g, -1, 1, -17, 17, 13, 15, BRANCO); }],
        [Y(uPoste), () => caixa(g, uPoste - 1.5, uPoste + 1.5, -1.5, 1.5, 0, 40, AZUL)],
        [Y((uPoste + uTab) / 2), () => caixa(g, uTab, uPoste, -1, 1, 36, 38, AZUL)],
        [Y(uTab), () => caixa(g, uTab - 0.6, uTab + 0.6, -8, 8, 27, 40, { s: '#f4f6f9', e: '#e9edf2', t: '#ffffff' })],
        [Y(uTab - 0.7), () => { // o quadrado laranja, do lado da quadra
          K.poly(g, [P3(uTab - 0.7, -3, 29), P3(uTab - 0.7, 3, 29), P3(uTab - 0.7, 3, 34), P3(uTab - 0.7, -3, 34)], '#e35d2a');
          K.poly(g, [P3(uTab - 0.8, -2, 30), P3(uTab - 0.8, 2, 30), P3(uTab - 0.8, 2, 33), P3(uTab - 0.8, -2, 33)], '#f4f6f9');
        }],
        [aro[1], () => { // o aro e a redinha
          for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; K.line(g, [aro[0] + Math.cos(a) * 3, aro[1] + Math.sin(a) * 3, 30], [aro[0] + Math.cos(a) * 2, aro[1] + Math.sin(a) * 2, 24], 'rgba(240,240,240,0.7)'); }
          let ant = null;
          for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI * 2, p = [aro[0] + Math.cos(a) * 3.2, aro[1] + Math.sin(a) * 3.2, 30]; if (ant) K.line(g, ant, p, '#ff6a2a', 1.4); ant = p; }
        }],
      ]);
      o.noite(0.28);
    });
  }
  // o gol do society (maior, sem tabela)
  function fazGol(fim) {
    const G = GOLS[fim], cx = CX * T, Y = (u) => G.y + G.out * u, P3 = (u, v, z) => [cx + v, Y(u), z], ur = 0.6 * T, W = 19, H = 12;
    const caixa = (g, u0, u1, v0, v1, z0, z1, c) => K.box(g, cx + v0, Math.min(Y(u0), Y(u1)), cx + v1, Math.max(Y(u0), Y(u1)), z0, z1, c);
    return KIT.isoSpr(cx - W - 3, Math.min(Y(-2), Y(ur + 2)), cx + W + 3, Math.max(Y(-2), Y(ur + 2)), H + 4, 6, (o, g) => {
      emOrdem([
        [Y(ur), () => {
          for (let v = -W; v <= W; v += 3) K.line(g, P3(ur, v, 0), P3(ur, v, H - 1), REDE);
          for (let z = 2; z < H; z += 3) K.line(g, P3(ur, -W, z), P3(ur, W, z), REDE);
          for (const v of [-W, W]) { K.line(g, P3(ur, v, H - 1), P3(0, v, H), REDE); for (let z = 3; z < H; z += 3) K.line(g, P3(ur, v, z), P3(0, v, z), REDE); }
          for (let v = -W; v <= W; v += 4) K.line(g, P3(ur, v, H - 1), P3(0, v, H), REDE);
        }],
        [Y(0), () => { caixa(g, -1, 1, -W - 1, -W + 1, 0, H, BRANCO); caixa(g, -1, 1, W - 1, W + 1, 0, H, BRANCO); caixa(g, -1, 1, -W - 1, W + 1, H - 1, H + 1, BRANCO); }],
      ]);
      o.noite(0.28);
    });
  }
  // a rede de vôlei (atravessa a quadra em x) com os dois postes
  function fazRedeVolei() {
    const y = REDE_Y * T, xa = LVOLEI.x0 * T - 9, xb = LVOLEI.x1 * T + 9;
    return KIT.isoSpr(xa - 3, y - 3, xb + 3, y + 3, 24, 4, (o, g) => {
      K.box(g, xa - 1, y - 1, xa + 1, y + 1, 0, 20, { s: '#d6dbe2', e: '#aab0ba', t: '#eef1f5' });
      K.poly(g, [[xa, y, 13], [xb, y, 13], [xb, y, 19], [xa, y, 19]], 'rgba(20,22,28,0.35)');
      for (let x = xa; x <= xb; x += 3) K.line(g, [x, y, 13], [x, y, 19], 'rgba(230,234,240,0.32)');
      for (let z = 14; z <= 18; z += 2) K.line(g, [xa, y, z], [xb, y, z], 'rgba(230,234,240,0.32)');
      K.line(g, [xa, y, 19.2], [xb, y, 19.2], '#ffffff', 1.4); K.line(g, [xa, y, 13], [xb, y, 13], '#e9edf2');
      K.box(g, xb - 1, y - 1, xb + 1, y + 1, 0, 20, { s: '#d6dbe2', e: '#aab0ba', t: '#eef1f5' });
      o.noite(0.28);
    });
  }
  // um trecho de alambrado (em x ou em y): postes, cano de cima e a tela em losangos, bem transparente
  function fazCerca(c) {
    const H = 22, vert = c.x0 === c.x1, x0 = c.x0 * T, x1 = c.x1 * T, y0 = c.y0 * T, y1 = c.y1 * T;
    return KIT.isoSpr(x0 - 2, y0 - 2, x1 + 2, y1 + 2, H + 3, 4, (o, g) => {
      const L = vert ? y1 - y0 : x1 - x0, P3 = (s, z) => (vert ? [x0, y0 + s, z] : [x0 + s, y0, z]);
      for (let s = 0; s <= L; s += 4) {
        K.line(g, P3(s, 1), P3(Math.min(L, s + H - 2), Math.min(H - 1, 1 + L - s)), 'rgba(200,206,214,0.22)');
        K.line(g, P3(s, 1), P3(Math.max(0, s - H + 2), Math.min(H - 1, 1 + s)), 'rgba(200,206,214,0.22)');
      }
      K.line(g, P3(0, H), P3(L, H), '#9aa3ad', 1.2); K.line(g, P3(0, 1), P3(L, 1), 'rgba(154,163,173,0.6)');
      for (let s = 0; s <= L + 0.1; s += T) { const p = P3(Math.min(s, L), 0); K.box(g, p[0] - 0.8, p[1] - 0.8, p[0] + 0.8, p[1] + 0.8, 0, H + 1, { s: '#4a505c', e: '#3a3f4a', t: '#6a707c' }); }
      o.noite(0.2);
    });
  }
  function fazPingue() {
    const x0 = (15.1 + CVX) * T, x1 = (16.9 + CVX) * T, y0 = (35.15 + CVY) * T, y1 = (35.85 + CVY) * T;
    return KIT.isoSpr(x0 - 2, y0 - 2, x1 + 2, y1 + 2, 16, 4, (o, g) => {
      for (const [x, y] of [[x0 + 2, y0 + 2], [x1 - 3, y0 + 2], [x0 + 2, y1 - 3], [x1 - 3, y1 - 3]]) K.box(g, x, y, x + 1, y + 1, 0, 10, { s: '#2a2d36', e: '#20232b' });
      K.box(g, x0, y0, x1, y1, 10, 11, { s: '#123a55', e: '#0f2f45', t: '#1d6a96' });
      K.line(g, [x0, y0, 11], [x1, y0, 11], '#e9edf2'); K.line(g, [x0, y1, 11], [x1, y1, 11], '#e9edf2');
      K.line(g, [x0, y0, 11], [x0, y1, 11], '#e9edf2'); K.line(g, [x1, y0, 11], [x1, y1, 11], '#e9edf2');
      K.line(g, [x0, (y0 + y1) / 2, 11], [x1, (y0 + y1) / 2, 11], 'rgba(233,237,242,0.6)');
      const xm = (x0 + x1) / 2;
      K.poly(g, [[xm, y0 - 1, 11], [xm, y1 + 1, 11], [xm, y1 + 1, 14], [xm, y0 - 1, 14]], 'rgba(235,240,245,0.45)');
      K.line(g, [xm, y0 - 1, 14], [xm, y1 + 1, 14], '#f4f6f9');
      o.noite(0.3);
    });
  }
  function fazPiquenique(tx, ty) {
    const x0 = tx * T + 2, x1 = (tx + 2) * T - 2, y = ty * T, madeira = { s: '#7a4e2c', e: '#643f22', t: '#9c6a40' };
    return KIT.isoSpr(x0 - 2, y, x1 + 2, y + 2 * T, 14, 4, (o, g) => {
      for (const [a, b] of [[2, 6], [26, 30]]) {
        for (const x of [x0 + 3, x1 - 4]) K.box(g, x, y + a + 1, x + 1, y + b - 1, 0, 5, { s: '#3a2a1e', e: '#2c2017' });
        K.box(g, x0, y + a, x1, y + b, 5, 6.5, madeira);
      }
      for (const x of [x0 + 4, x1 - 5]) K.box(g, x, y + 12, x + 1, y + 20, 0, 10, { s: '#3a2a1e', e: '#2c2017' });
      K.box(g, x0, y + 9, x1, y + 23, 10, 11.5, madeira);
      for (let i = 1; i < 4; i++) K.line(g, [x0, y + 9 + i * 3.5, 11.5], [x1, y + 9 + i * 3.5, 11.5], '#7a4e2c');
      K.box(g, x0 + 8, y + 13, x0 + 11, y + 16, 11.5, 15, { s: '#6b2fc9', e: '#521fa0', t: '#c4b5fd' });
      K.box(g, x1 - 10, y + 15, x1 - 5, y + 18, 11.5, 12.5, { s: '#e0a020', e: '#b88010', t: '#f6c84a' });
      o.noite(0.32);
    });
  }
  function fazQuarter() {
    const y0 = QP.y0 * T, y1 = QP.y1 * T, R2 = RAIO_QP * RAIO_QP, pe = QP.pe * T, xtop = pe - Math.sqrt(R2 - (RAIO_QP - DECK_QP) * (RAIO_QP - DECK_QP)), x0 = QP.x0 * T;
    return KIT.isoSpr(x0, y0, pe + 2, y1, DECK_QP + 14, 6, (o, g) => {
      K.box(g, x0, y0, xtop, y1, 0, DECK_QP, { s: '#4a4f5e', e: '#5c6170', t: '#3e4250' });
      for (let y = y0 + 6; y < y1; y += 12) K.line(g, [x0, y, DECK_QP + 0.2], [xtop, y, DECK_QP + 0.2], '#353845');
      const pts = [];
      for (let i = 0; i <= 14; i++) { const x = lerp(xtop, pe, i / 14); pts.push([x, quarter(x)]); }
      for (let i = 0; i < 14; i++) {
        const [xa, za] = pts[i], [xb, zb] = pts[i + 1], k = 1 - i / 14;
        K.poly(g, [[xa, y0, za], [xa, y1, za], [xb, y1, zb], [xb, y0, zb]], 'rgb(' + Math.round(140 + 70 * k) + ',' + Math.round(146 + 70 * k) + ',' + Math.round(160 + 66 * k) + ')');
      }
      for (let y = y0 + 20; y < y1 - 8; y += 26) for (let i = 0; i < 14; i++) { const [xa, za] = pts[i], [xb, zb] = pts[i + 1]; K.line(g, [xa, y, za + 0.1], [xb, y, zb + 0.1], 'rgba(20,20,26,0.25)'); }
      K.poly(g, [[x0, y1, 0], [x0, y1, DECK_QP]].concat(pts.map(([x, z]) => [x, y1, z])), '#2f4fa8');
      K.poly(g, [[x0 + 5, y1, 5], [x0 + 13, y1, 15], [x0 + 11, y1, 10], [x0 + 20, y1, 12], [x0 + 9, y1, 2], [x0 + 11, y1, 7]], '#ffd23f');
      K.line(g, [xtop, y0, DECK_QP + 0.6], [xtop, y1, DECK_QP + 0.6], '#eef1f5', 1.8);
      for (let y = y0 + 2; y <= y1 - 1; y += 16) K.line(g, [x0 + 1.5, y, DECK_QP], [x0 + 1.5, y, DECK_QP + 11], '#9aa3ad', 1.2);
      K.line(g, [x0 + 1.5, y0 + 2, DECK_QP + 11], [x0 + 1.5, y1 - 1, DECK_QP + 11], '#c9ced6', 1.4);
      K.line(g, [x0 + 1.5, y0 + 2, DECK_QP + 6], [x0 + 1.5, y1 - 1, DECK_QP + 6], '#9aa3ad', 1);
      o.noite(0.25);
    });
  }
  function fazFunbox() {
    const y0 = (6.2 + PY) * T, y1 = (7.8 + PY) * T, a = (15 + PX) * T, b = (16 + PX) * T, c = (18 + PX) * T, d = (19 + PX) * T, h = 7;
    return KIT.isoSpr(a, y0, d, y1, h + 2, 4, (o, g) => {
      K.poly(g, [[a, y1, 0], [b, y1, 0], [b, y1, h]], '#c2357a'); K.poly(g, [[b, y1, 0], [c, y1, 0], [c, y1, h], [b, y1, h]], '#c2357a'); K.poly(g, [[c, y1, 0], [d, y1, 0], [c, y1, h]], '#c2357a');
      K.poly(g, [[b + 4, y1, 2], [c - 4, y1, 2], [c - 4, y1, 5], [b + 4, y1, 5]], '#ffe14a');
      K.poly(g, [[a, y0, 0], [b, y0, h], [b, y1, h], [a, y1, 0]], '#7e8494');
      K.poly(g, [[b, y0, h], [c, y0, h], [c, y1, h], [b, y1, h]], '#8c92a2');
      K.poly(g, [[c, y0, h], [d, y0, 0], [d, y1, 0], [c, y1, h]], '#9aa0b0');
      K.line(g, [b, y0, h + 0.4], [b, y1, h + 0.4], '#d6dbe2', 1.2); K.line(g, [c, y0, h + 0.4], [c, y1, h + 0.4], '#d6dbe2', 1.2);
      o.noite(0.3);
    });
  }
  function fazCorrimao() {
    const x0 = (15.2 + PX) * T, x1 = (19.4 + PX) * T, y = (10.4 + PY) * T;
    return KIT.isoSpr(x0, y - 2, x1, y + 2, 10, 4, (o, g) => {
      for (const x of [x0 + 2, (x0 + x1) / 2, x1 - 3]) K.box(g, x, y - 0.5, x + 1, y + 0.5, 0, 6, { s: '#3a3f4a', e: '#2c3038' });
      K.box(g, x0, y - 0.7, x1, y + 0.7, 5.5, 6.8, { s: '#c9ced6', e: '#aab0ba', t: '#eef1f5' });
      o.noite(0.25);
    });
  }
  // um ledge de granito com a quina de metal
  function fazLedge(b) {
    const x0 = b.x0 * T, y0 = b.y0 * T, x1 = b.x1 * T, y1 = b.y1 * T, h = b.h;
    return KIT.isoSpr(x0, y0, x1, y1, h + 2, 4, (o, g) => {
      K.box(g, x0, y0, x1, y1, 0, h, { s: '#5f6470', e: '#6b707c', t: '#858a96' });
      for (let i = 0; i < 12; i++) { const x = x0 + hash(i * 5 + x0) * (x1 - x0), y = y0 + hash(i * 7 + y0) * (y1 - y0); K.box(g, x, y, x + 1, y + 1, h, h + 0.1, { t: '#9aa0ac' }); }
      K.line(g, [x0, y1, h], [x1, y1, h], '#d6dbe2', 1.1); K.line(g, [x1, y0, h], [x1, y1, h], '#d6dbe2', 1.1);
      o.noite(0.3);
    });
  }
  // o letreiro da entrada: um painel grande no alto, em dois postes, com as letras viradas para a rua;
  // embaixo dele fica a entrada (o jogador passa por baixo)
  const LETREIRO = { x0: 20.8 + FX, x1: 21.4 + FX, y0: 19 + FY, y1: 26 + FY, z0: 38, z1: 74 };
  function fazLetreiro(L0) {
    L0 = L0 || LETREIRO;
    const w = (L0.y1 - L0.y0) * T, h = L0.z1 - L0.z0, img = DL.mk(w, h), luz = DL.mk(w, h), g1 = img.getContext('2d'), g2 = luz.getContext('2d');
    const tx = (w - A.textW('PRAÇA', 3)) >> 1;
    R(g1, 0, 0, w, h, '#1b1a2c'); R(g1, 0, 0, w, 2, '#3a3858'); R(g1, 0, h - 2, w, 2, '#0d0c18');
    for (let x = 6; x < w; x += 12) R(g1, x, 2, 1, h - 4, '#201f33');
    A.text(g1, 'PRAÇA', tx, 3, 3, '#5a2a48'); A.text(g1, 'JOVEM', tx, 21, 3, '#1f4a52');
    for (const [dx, dy, a] of [[-1, 0, 0.4], [1, 0, 0.4], [0, -1, 0.4], [0, 1, 0.4], [-2, 0, 0.15], [2, 0, 0.15]]) {
      A.text(g2, 'PRAÇA', tx + dx, 3 + dy, 3, 'rgba(255,95,184,' + a + ')'); A.text(g2, 'JOVEM', tx + dx, 21 + dy, 3, 'rgba(79,240,255,' + a + ')');
    }
    A.text(g2, 'PRAÇA', tx, 3, 3, '#ff6fc0'); A.text(g2, 'JOVEM', tx, 21, 3, '#5ff3ff');
    A.text(g2, 'PRAÇA', tx, 2, 3, 'rgba(255,220,240,0.45)'); A.text(g2, 'JOVEM', tx, 20, 3, 'rgba(220,255,255,0.45)');
    estrela(g2, 10, 10, '#ffe14a'); estrela(g2, w - 11, 27, '#ffe14a'); estrela(g2, w - 14, 8, '#ff9a4a'); estrela(g2, 14, 28, '#7df9ff');
    R(g2, 3, h - 4, w - 6, 1, 'rgba(255,111,192,0.8)'); // o fio de néon embaixo
    const x0 = L0.x0 * T, x1 = L0.x1 * T, y0 = L0.y0 * T, y1 = L0.y1 * T, xc = (x0 + x1) / 2;
    return KIT.isoSpr(x0 - 4, y0, x1 + 4, y1, L0.z1 + 4, 6, (o, g) => {
      for (const y of [y0 + 5, y1 - 5]) {
        K.box(g, xc - 2.5, y - 2.5, xc + 2.5, y + 2.5, 0, 3, { s: '#2c3038', e: '#22252c', t: '#3a3f4a' });
        K.box(g, xc - 1.6, y - 1.6, xc + 1.6, y + 1.6, 3, L0.z0, { s: '#3a3f4a', e: '#2c3038', t: '#4a505c' });
      }
      K.box(g, x0, y0, x1, y1, L0.z0, L0.z1, { s: '#15141f', e: '#1b1a2c', t: '#2a2940' });
      o.parede(img, [x1, y1, L0.z1], [0, -1, 0]);
      o.noite(0.25);
      o.parede(luz, [x1, y1, L0.z1], [0, -1, 0]);
    });
  }
  function fazBicicletas() {
    const x = (20.4 + FX) * T, y0 = (12 + FY) * T;
    return KIT.isoSpr(x - 14, y0, x + 6, y0 + 2 * T, 18, 6, (o, g) => {
      for (const y of [y0 + 6, y0 + 16, y0 + 26]) { K.line(g, [x - 10, y, 0], [x - 10, y, 9], '#9aa3ad', 1.4); K.line(g, [x - 10, y, 9], [x + 2, y, 9], '#9aa3ad', 1.4); K.line(g, [x + 2, y, 9], [x + 2, y, 0], '#9aa3ad', 1.4); }
      for (const [y, cor] of [[y0 + 11, '#e63a5c'], [y0 + 21, '#2fb7e0']]) {
        for (const cx of [x - 9, x + 3]) { let ant = null; for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI * 2, p = [cx + Math.cos(a) * 4.5, y, 4.5 + Math.sin(a) * 4.5]; if (ant) K.line(g, ant, p, '#1a1c22', 1.2); ant = p; } }
        K.line(g, [x - 9, y, 4.5], [x - 3, y, 10], cor, 1.4); K.line(g, [x - 3, y, 10], [x + 3, y, 4.5], cor, 1.4); K.line(g, [x - 9, y, 4.5], [x - 2, y, 4.5], cor, 1.4);
        K.line(g, [x - 3, y, 10], [x - 4, y, 13], '#2a2d36', 1.2); K.line(g, [x + 2, y, 11], [x + 3, y, 13], '#2a2d36', 1.2);
      }
      o.noite(0.35);
    });
  }
  function fazBebedouro() {
    const x = (20.5 + FX) * T, y = (7.5 + FY) * T;
    return KIT.isoSpr(x - 5, y - 5, x + 5, y + 5, 16, 4, (o, g) => {
      K.box(g, x - 3, y - 3, x + 3, y + 3, 0, 12, { s: '#9aa3ad', e: '#7f8893', t: '#c4cbd3' });
      K.box(g, x - 4, y - 4, x + 4, y + 4, 12, 13.5, { s: '#b8c0c9', e: '#9aa3ad', t: '#dfe5ea' });
      K.box(g, x - 2, y - 2, x + 2, y + 2, 13.4, 13.6, { t: '#5a7eaa' });
      o.noite(0.3);
    });
  }
  function fazSom() {
    const x = (15.5 + PX) * T, y = (3.5 + PY) * T;
    return KIT.isoSpr(x - 8, y - 5, x + 8, y + 5, 14, 4, (o, g) => {
      K.box(g, x - 7, y - 3, x + 7, y + 3, 0, 9, { s: '#23252e', e: '#1a1c22', t: '#30333e' });
      K.line(g, [x - 5, y - 2, 9], [x - 5, y - 2, 12], '#5a5f6a'); K.line(g, [x + 5, y - 2, 9], [x + 5, y - 2, 12], '#5a5f6a'); K.line(g, [x - 5, y - 2, 12], [x + 5, y - 2, 12], '#5a5f6a');
      for (const cx of [x - 4, x + 4]) { let ant = null; for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI * 2, p = [cx + Math.cos(a) * 2.6, y + 3, 4.5 + Math.sin(a) * 2.6]; if (ant) K.line(g, ant, p, '#8a90a0', 1); ant = p; } }
      o.noite(0.2);
    });
  }
  // canteiro baixo de concreto com arbustos (na beira da calçada)
  function fazCanteiro(c) {
    const cx = c.x == null ? 21 + FX : c.x, x0 = (cx + 0.15) * T, x1 = (cx + 0.85) * T, y0 = c.y0 * T + 1, y1 = c.y1 * T - 1, h = 6;
    return KIT.isoSpr(x0 - 4, y0 - 4, x1 + 4, y1 + 4, h + 14, 4, (o, g) => {
      K.box(g, x0, y0, x1, y1, 0, h, { s: '#8a8d95', e: '#9a9da5', t: '#3a2a20' });
      for (let y = y0 + 2; y < y1 - 1; y += 3) {
        const a = hash(y * 3 + c.y0), hb = h + 4 + Math.round(a * 5), cor = a > 0.6 ? ['#2f6a40', '#3f8a50', '#4c9a5c'] : ['#285c38', '#34784a', '#418652'];
        K.box(g, x0 + 1, y - 2, x1 - 1, y + 2, h, hb, { s: cor[0], e: cor[1], t: cor[2] });
        if (hash(y + 11) > 0.8) K.box(g, x1 - 3, y, x1 - 2, y + 1, hb, hb + 0.5, { t: hash(y) > 0.5 ? '#ff7ab0' : '#ffe14a' }); // flores
      }
      o.noite(0.3);
    });
  }
  function fazLixeira(cor) {
    const c = DL.mk(10, 16), g = c.getContext('2d');
    R(g, 1, 3, 8, 13, cor); R(g, 1, 3, 8, 1, '#ffffff'); R(g, 0, 1, 10, 2, '#2a2d36'); R(g, 3, 7, 4, 3, 'rgba(255,255,255,0.5)');
    return KIT.daNoite(c, 0.35);
  }

  /* ------------------------------------------------------------------ */
  /* Os objetos                                                          */
  /* ------------------------------------------------------------------ */
  const nada = () => null;
  // cada quadra no seu alambrado (com um portão na frente), com calçada entre uma e outra
  const CERCAS = [
    // basquete (o muro norte fecha o fundo)
    { x0: CERCA_X, y0: 3.1, x1: CERCA_X, y1: 7 }, { x0: CERCA_X, y0: 9, x1: CERCA_X, y1: BASQ.y1 }, { x0: 2, y0: BASQ.y1, x1: CERCA_X, y1: BASQ.y1 },
    // vôlei
    { x0: 2, y0: VOLEI.y0 + 0.1, x1: CERCA_X, y1: VOLEI.y0 + 0.1 }, { x0: CERCA_X, y0: VOLEI.y0 + 0.1, x1: CERCA_X, y1: VOLEI.y0 + 2 },
    { x0: CERCA_X, y0: VOLEI.y0 + 4, x1: CERCA_X, y1: VOLEI.y1 - 0.1 }, { x0: 2, y0: VOLEI.y1 - 0.1, x1: CERCA_X, y1: VOLEI.y1 - 0.1 },
    // society
    { x0: 2, y0: CAMPO.y0 + 0.1, x1: CERCA_X, y1: CAMPO.y0 + 0.1 }, { x0: CERCA_X, y0: CAMPO.y0 + 0.1, x1: CERCA_X, y1: CAMPO.y0 + 6 },
    { x0: CERCA_X, y0: CAMPO.y0 + 8, x1: CERCA_X, y1: CAMPO.y1 - 0.1 }, { x0: 2, y0: CAMPO.y1 - 0.1, x1: CERCA_X, y1: CAMPO.y1 - 0.1 },
  ];
  // a mureta verde da entrada (deixa livre a passagem embaixo do letreiro)
  const CANTEIROS = [{ y0: 4, y1: 8 }, { y0: 10, y1: 13 }, { y0: 15, y1: 20 }, { y0: 27, y1: 32 }, { y0: 33, y1: 37 }, { y0: 38, y1: 42 }];
  const LEDGES = { 'PRACA-LEDGE-1': { x0: 15 + PX, y0: 12.7 + PY, x1: 19.5 + PX, y1: 13.3 + PY, h: 6 }, 'PRACA-LEDGE-2': { x0: 12.6 + PX, y0: 13.2 + PY, x1: 13.2 + PX, y1: 16.2 + PY, h: 5 } };
  const GEO_SUL = { T, PX, PY, PISTA: Object.assign({}, PISTA), ACAD: Object.assign({}, ACAD), OBST: OBST_SUL.map((o) => Object.assign({}, o)), APARELHOS: APARELHOS.map((o) => Object.assign({}, o)), PORTOES: PORTOES.map((p) => p.slice()) };
  const VARAL_POSTES = [[14, 31], [19, 31], [14, 36], [19, 36]].map(([x, y]) => [x + CVX, y + CVY]);
  const VARAL = [[[14.5, 31.5], [19.5, 31.5]], [[14.5, 31.5], [19.5, 36.5]], [[19.5, 31.5], [14.5, 36.5]], [[14.5, 36.5], [19.5, 36.5]]].map((l) => l.map(([x, y]) => [x + CVX, y + CVY]));
  function itens(items) {
    const add = (o) => items.push(Object.assign({ tw: 1, th: 1, solid: false, isoH: 20 }, o));
    add({ id: 'PRACA-MURO-N', kind: 'praca-muro', lado: 'N', tx: MURO_N.x0, ty: MURO_N.y0, tw: MURO_N.x1 - MURO_N.x0, th: 1, solid: true, isoH: 52, useDist: 22, drawIso: desenha });
    add({ id: 'PRACA-MURO-O', kind: 'praca-muro', lado: 'O', tx: MURO_O.x0, ty: MURO_O.y0, tw: 1, th: MURO_O.y1 - MURO_O.y0, solid: true, isoH: 52, useDist: 22, drawIso: desenha });
    // basquete
    add({ id: 'PRACA-CESTA-N', kind: 'praca-cesta', fim: 'N', tx: 6, ty: 3, solid: true, isoH: 48, isoRect: [5.3 * T, 3.15 * T, 7.7 * T, 4.6 * T], drawIso: desenha });
    add({ id: 'PRACA-CESTA-S', kind: 'praca-cesta', fim: 'S', tx: 6, ty: Math.floor(LBASQ.y1), solid: true, isoH: 48, isoRect: [5.3 * T, (LBASQ.y1 - 0.6) * T, 7.7 * T, (LBASQ.y1 + 0.75) * T], drawIso: desenha });
    add({ id: 'PRACA-ARREMESSO-N', kind: 'praca-ponto', cesta: 'N', tx: 6, ty: 6, semOcupar: true, useDist: 28, drawIso: nada });
    add({ id: 'PRACA-ARREMESSO-S', kind: 'praca-ponto', cesta: 'S', tx: 6, ty: Math.floor(LBASQ.y1 - 3), semOcupar: true, useDist: 28, drawIso: nada });
    // vôlei
    add({ id: 'PRACA-REDE', kind: 'praca-rede', tx: 3, ty: 16 + OV, tw: 7, isoH: 26, isoRect: [2.8 * T, (16.9 + OV) * T, 10.2 * T, (17.1 + OV) * T], drawIso: desenha });
    add({ id: 'PRACA-SAQUE', kind: 'praca-ponto', saque: true, tx: 6, ty: 19 + OV, semOcupar: true, useDist: 26, drawIso: nada });
    // society
    add({ id: 'PRACA-GOL-N', kind: 'praca-gol', fim: 'N', tx: 5, ty: 21 + OC, tw: 3, isoH: 16, semOcupar: true, isoRect: [5.2 * T, (21.35 + OC) * T, 7.8 * T, (22.15 + OC) * T], drawIso: desenha });
    add({ id: 'PRACA-GOL-S', kind: 'praca-gol', fim: 'S', tx: 5, ty: 35 + OC, tw: 3, isoH: 16, semOcupar: true, isoRect: [5.2 * T, (34.85 + OC) * T, 7.8 * T, (35.65 + OC) * T], drawIso: desenha });
    add({ id: 'PRACA-CHUTE', kind: 'praca-ponto', chute: true, tx: 6, ty: 32 + OC, semOcupar: true, useDist: 26, drawIso: nada });
    CERCAS.forEach((c, i) => {
      const vert = c.x0 === c.x1;
      // (a quina fica com o alambrado da frente; o alambrado bloqueia: entra-se pelo portão)
      add({ id: 'PRACA-CERCA-' + i, kind: 'praca-cerca', tx: Math.floor(c.x0), ty: Math.floor(c.y0), tw: vert ? 1 : Math.floor(c.x1) - Math.floor(c.x0),
        th: vert ? Math.ceil(c.y1) - Math.floor(c.y0) : 1, solid: true, isoH: 26,
        isoRect: vert ? [c.x0 * T - 0.6, c.y0 * T, c.x0 * T + 0.6, c.y1 * T] : [c.x0 * T, c.y0 * T - 0.6, c.x1 * T, c.y0 * T + 0.6], drawIso: desenha });
    });
    for (const [n, tx, ty, mx, my] of [[1, 11, 5, CX, 9.4], [2, 11, 18 + OV, CX, 17 + OV], [3, 11, 24 + OC, CX, 26 + OC], [4, 11, 33 + OC, CX, 31 + OC], [5, 12 + PX, 18 + PY, 16 + PX, 24 + PY], [6, 19 + PX, 3 + PY, 16 + PX, 9 + PY]]) {
      add({ id: 'PRACA-REFLETOR-' + n, kind: 'praca-refletor', tx, ty, solid: true, semOcupar: true, isoH: 70, mira: [mx * T, my * T], drawIso: desenhaRefletor });
    }
    // pista
    add({ id: 'PRACA-QP', kind: 'praca-pista', tx: QP.x0, ty: 4 + PY, tw: 2, th: 8, solid: true, isoH: 34, isoRect: [QP.x0 * T, QP.y0 * T, QP.pe * T, QP.y1 * T], drawIso: desenha });
    add({ id: 'PRACA-FUNBOX', kind: 'praca-pista', tx: 15 + PX, ty: 6.2 + PY, tw: 4, th: 1.6, solid: true, isoH: 12, isoRect: [(15 + PX) * T, (6.2 + PY) * T, (19 + PX) * T, (7.8 + PY) * T], drawIso: desenha });
    add({ id: 'PRACA-CORRIMAO', kind: 'praca-pista', tx: 15.2 + PX, ty: 10.2 + PY, tw: 4.2, th: 0.4, solid: true, isoH: 10, isoRect: [(15.2 + PX) * T, (10.3 + PY) * T, (19.4 + PX) * T, (10.5 + PY) * T], drawIso: desenha });
    for (const id in LEDGES) { const b = LEDGES[id]; add({ id, kind: 'praca-pista', tx: b.x0, ty: b.y0, tw: b.x1 - b.x0, th: b.y1 - b.y0, solid: true, isoH: 10, isoRect: [b.x0 * T, b.y0 * T, b.x1 * T, b.y1 * T], drawIso: desenha }); }
    // o sul da pista (kicker, pirâmide, rail, caixote) e a academia ao ar livre: maps/praca-academia.js
    if (DL.PracaAcademia) DL.PracaAcademia.itens(add, GEO_SUL);
    // o "botão" do skate: acompanha o jogador enquanto ele anda de skate (ollie / descer, também no celular)
    add({ id: 'PRACA-SKATE-J', kind: 'praca-ponto', skateJ: true, tx: 16 + PX, ty: 17 + PY, semOcupar: true, useDist: 6, drawIso: nada });
    for (const id of ['PRACA-SHAPE-A', 'PRACA-SHAPE-B', 'PRACA-SHAPE-C', 'PRACA-SHAPE-J', 'PRACA-SHAPE-R0', 'PRACA-SHAPE-R1', 'PRACA-SHAPE-R2', 'PRACA-SHAPE-R3', 'PRACA-SHAPE-R4', 'PRACA-SHAPE-R5']) add({ id, kind: 'praca-shape', tx: 16 + PX, ty: 16 + PY, semOcupar: true, isoH: 10, isoRect: [0, 0, 1, 1], drawIso: desenhaShape });
    // convivência
    add({ id: 'PRACA-PINGUE', kind: 'praca-pingue', tx: 15 + CVX, ty: 35 + CVY, tw: 2, solid: true, isoH: 18, drawIso: desenha });
    for (const [n, tx, ty] of [['A', 14 + CVX, 32 + CVY], ['B', 17 + CVX, 32 + CVY]]) {
      add({ id: 'PRACA-MESA-' + n, kind: 'praca-piquenique', tx, ty, tw: 2, th: 2, solid: true, isoH: 16, drawIso: desenha });
      for (let i = 0; i < 2; i++) {
        if (n !== 'A') add({ id: 'PRACA-MESA-' + n + '-N' + i, kind: 'praca-assento', rotulo: 'Sentar à mesa', face: 'S', tx: tx + 0.5 + i, ty, th: 0.5, semOcupar: true, useDist: 22, drawIso: nada });
        add({ id: 'PRACA-MESA-' + n + '-S' + i, kind: 'praca-assento', rotulo: 'Sentar à mesa', face: 'N', tx: tx + 0.5 + i, ty: ty + 1.5, th: 0.5, semOcupar: true, useDist: 22, drawIso: nada });
      }
    }
    const caixa = (tx, ty, w, h) => (DL.Colisao && DL.Colisao.caixaBase ? DL.Colisao.caixaBase(tx, ty, w, h) : undefined);
    for (const [tx, ty] of VARAL_POSTES) add({ kind: 'praca-mastro', tx, ty, solid: true, isoH: 52, hit: caixa(tx, ty, 4, 4), drawIso: desenhaMastro });
    add({ kind: 'praca-lixeira', tx: 19 + CVX, ty: 33 + CVY, solid: true, isoH: 18, hit: caixa(19 + CVX, 33 + CVY, 10, 8), cor: '#2f9a5c' });
    add({ kind: 'praca-lixeira', tx: 12 + PX, ty: 17 + PY, solid: true, isoH: 18, hit: caixa(12 + PX, 17 + PY, 10, 8), cor: '#e0a020' });
    add({ kind: 'praca-lixeira', tx: 20 + FX, ty: 18 + FY, solid: true, isoH: 18, hit: caixa(20 + FX, 18 + FY, 10, 8), cor: '#2f6fd0' });
    // frente: canteiros, postes, letreiro, bancos, bicicletário, bebedouro, caixa de som e árvores
    CANTEIROS.forEach((c, i) => add({ id: 'PRACA-CANTEIRO-' + i, kind: 'praca-canteiro', tx: 21 + FX, ty: c.y0, th: c.y1 - c.y0, solid: true, isoH: 20, drawIso: desenha }));
    for (const ty of [5, 11, 18, 30, 35, 40]) add({ kind: 'praca-lampiao', tx: 20 + FX, ty, lado: 0, solid: true, isoH: 44, luz: true, hit: caixa(20 + FX, ty, 4, 4), drawIso: desenhaLampiao });
    // (o retângulo de ordem fica só na face da frente: quem passa embaixo ou atrás fica coberto pelo painel)
    add({ id: 'PRACA-LETREIRO', kind: 'praca-letreiro', tx: 21 + FX, ty: 19 + FY, th: 7, isoH: 80, isoRect: [(21.35 + FX) * T, (19 + FY) * T, (21.45 + FX) * T, (26 + FY) * T], drawIso: desenhaLetreiro });
    add({ kind: 'praca-poste-letreiro', tx: 21 + FX, ty: 19 + FY, solid: true, semOcupar: true, drawIso: nada });
    add({ kind: 'praca-poste-letreiro', tx: 21 + FX, ty: 25 + FY, solid: true, semOcupar: true, drawIso: nada });
    // a saída: passar embaixo do letreiro (ou E aqui) volta para a rua
    add({ id: 'SAIDA-PRACA', kind: 'praca-saida', tx: 21 + FX, ty: 22 + FY, semOcupar: true, useDist: 30, drawIso: nada });
    add({ id: 'PRACA-BICICLETAS', kind: 'praca-bicicletas', tx: 20 + FX, ty: 12 + FY, th: 2, solid: true, isoH: 18, drawIso: desenha });
    add({ id: 'PRACA-BEBEDOURO', kind: 'praca-bebedouro', tx: 20 + FX, ty: 7 + FY, solid: true, isoH: 16, useDist: 24, drawIso: desenha });
    add({ id: 'PRACA-SOM', kind: 'praca-som', tx: 15 + PX, ty: 3 + PY, solid: true, isoH: 14, drawIso: desenha });
    for (const [i, tx, ty] of [[1, 19 + FX, 27 + FY]]) add({ id: 'PRACA-BANCO-' + i, kind: 'praca-banco', rotulo: 'Sentar no banco', face: 'O', tx, ty, solid: true, isoH: 16, useDist: 22, hit: caixa(tx, ty, 12, 8), drawIso: emPe });
    // árvores na entrada e no canteiro do sul
    for (const [tx, ty, r] of [[20 + FX, 15 + FY, 14], [20 + FX, 26 + FY, 14], [24, 44, 14], [14, 44, 15], [6, 44, 14]]) add({ kind: 'praca-arvore', tx, ty, solid: true, raio: r, isoH: 90, hit: caixa(tx, ty, 8, 6), drawIso: emPe });
    // a Arena das Atléticas (paredão de bandeirões, muro com o letreiro, barraca)
    if (DL.PracaAtleticas) DL.PracaAtleticas.itens(add);
  }
  const emPe = (g, sc, e) => KIT.emPe(g, sc, e);

  /* coisas desenhadas a cada quadro (luz que pulsa, skate que anda) */
  function desenhaRefletor(g, sc, e) {
    const x = e.px + 8, y = e.py + 8, H = 62;
    K.isoT(g, sc);
    K.box(g, x - 1, y - 1, x + 1, y + 1, 0, H, { s: '#30343e', e: '#262a32', t: '#3e434e' });
    const dx = e.mira[0] - x, dy = e.mira[1] - y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    K.box(g, x - 3, y - 3, x + 3, y + 3, H - 2, H + 3, { s: '#2a2d36', e: '#22252c', t: '#3a3f4a' });
    const fx = x + ux * 3.5, fy = y + uy * 3.5, X = IX(fx, fy), Y = IY(fx, fy, H), ax = e.mira[0], ay = e.mira[1];
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.9; g.drawImage(KIT.halo(), X - 9, Y - 9, 18, 18);
    g.globalAlpha = 0.06; g.fillStyle = '#dfe9ff';
    g.beginPath(); g.moveTo(X, Y); g.lineTo(IX(ax - uy * 34, ay + ux * 34), IY(ax - uy * 34, ay + ux * 34, 0)); g.lineTo(IX(ax + uy * 34, ay - ux * 34), IY(ax + uy * 34, ay - ux * 34, 0)); g.closePath(); g.fill();
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    R(g, Math.round(X) - 1, Math.round(Y) - 1, 3, 2, '#fffbe6');
    return null;
  }
  function desenhaMastro(g, sc, e) {
    const x = e.px + 8, y = e.py + 8;
    K.isoT(g, sc);
    K.box(g, x - 1, y - 1, x + 1, y + 1, 0, 48, { s: '#4a3628', e: '#3c2c20', t: '#5a4434' });
    return null;
  }
  // poste de praça: coluna escura com a lanterna acesa em cima
  function desenhaLampiao(g, sc, e) {
    const x = e.px + 8, y = e.py + 8;
    K.isoT(g, sc);
    K.box(g, x - 2, y - 2, x + 2, y + 2, 0, 3, { s: '#22252c', e: '#1a1c22', t: '#2e323b' });
    K.box(g, x - 0.9, y - 0.9, x + 0.9, y + 0.9, 3, 34, { s: '#2a2d36', e: '#20232b', t: '#3a3f4a' });
    K.box(g, x - 2.6, y - 2.6, x + 2.6, y + 2.6, 34, 41, { s: '#ffd9a0', e: '#f2c27a', t: '#fff1d0' });
    K.box(g, x - 3.2, y - 3.2, x + 3.2, y + 3.2, 41, 43, { s: '#22252c', e: '#1a1c22', t: '#2e323b' });
    g.globalCompositeOperation = 'lighter';
    const X = IX(x, y), Y = IY(x, y, 38);
    g.globalAlpha = 0.8; g.drawImage(KIT.halo(), X - 16, Y - 16, 32, 32);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    return null;
  }
  function desenhaLetreiro(g, sc, e, t) {
    desenha(g, sc, e);
    const L0 = e.L0 || LETREIRO, k = (0.75 + 0.25 * Math.sin((t || 0) * 2.4)) * (((t || 0) % 6.1) < 0.08 ? 0.5 : 1);
    const x = L0.x1 * T, y = ((L0.y0 + L0.y1) / 2) * T, X = IX(x, y), Y = IY(x, y, (L0.z0 + L0.z1) / 2);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.45 * k; g.drawImage(KIT.halo(), X - 70, Y - 40, 140, 70);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    return null;
  }
  function desenhaShape(g, sc, e) {
    if (!e.on) return null;
    const x = e.bx, y = e.by, z = e.bz;
    K.isoT(g, sc);
    if (!e.host && z > 0.5) { g.globalAlpha = 0.28; g.fillStyle = '#000'; g.beginPath(); g.ellipse(IX(x, y), IY(x, y, 0), 6, 2.6, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
    const flip = e.flip, cor = e.cor || '#e63a5c', sob = { s: flip ? cor : '#1c1c22', e: flip ? cor : '#141418', t: flip ? cor : '#22222a' }, roda = { s: '#efe8d6', e: '#d8d0bc', t: '#f6f0e0' };
    if (e.eixo === 'y') {
      for (const yy of [y - 4.5, y + 3]) K.box(g, x - 2.4, yy, x + 2.4, yy + 1.5, z, z + 1.4, roda);
      K.box(g, x - 2, y - 6, x + 2, y + 6, z + 1.4, z + 2.4, sob);
    } else {
      for (const xx of [x - 4.5, x + 3]) K.box(g, xx, y - 2.4, xx + 1.5, y + 2.4, z, z + 1.4, roda);
      K.box(g, x - 6, y - 2, x + 6, y + 2, z + 1.4, z + 2.4, sob);
    }
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* O chão da praça e as luzes no chão                                   */
  /* ------------------------------------------------------------------ */
  function pixArco(g, cx, cy, r, a0, a1, cor, ok) {
    const n = Math.ceil(r * Math.abs(a1 - a0) * 1.4);
    for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n), x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r); if (!ok || ok(x, y)) R(g, x, y, 1, 1, cor); }
  }
  const moldura = (g, x0, y0, x1, y1, c) => { R(g, x0, y0, x1 - x0, 1, c); R(g, x0, y1 - 1, x1 - x0, 1, c); R(g, x0, y0, 1, y1 - y0, c); R(g, x1 - 1, y0, 1, y1 - y0, c); };
  const pedra = (X, Y) => Math.sin((X + 14 * Math.sin(Y / 26)) / 10) > 0.55;
  function pintaChao(g, at) {
    for (let ty = PRACA.y0; ty < PRACA.y1; ty++) for (let tx = PRACA.x0; tx < PRACA.x1; tx++) {
      const k = at(tx, ty), px = tx * T, py = ty * T;
      if (k === 'J') {
        for (let i = 0; i < 4; i++) R(g, px + Math.floor(hash(tx * 3 + ty * 19 + i) * 15), py + Math.floor(hash(tx * 23 + ty * 7 + i) * 14), 1, 2, '#22402f');
      } else if (k === 'ρ') {
        for (let j = 0; j < T; j += 2) for (let i = 0; i < T; i += 2) { const X = px + i, Y = py + j; if (pedra(X, Y)) R(g, X, Y, 2, 2, '#5c5f6d'); else if (hash(X * 13 + Y * 7) > 0.92) R(g, X, Y, 1, 1, '#42454f'); }
      } else if (k === 'α' || k === 'Φ') {
        // borracha da academia: placas com junta e grânulos coloridos
        R(g, px, py, T, 1, '#33503f'); R(g, px, py, 1, T, '#33503f');
        for (let i = 0; i < 7; i++) R(g, px + 2 + Math.floor(hash(tx * 11 + ty * 3 + i) * 12), py + 2 + Math.floor(hash(tx * 5 + ty * 17 + i) * 12), 1, 1, i % 3 === 0 ? '#c9b24a' : i % 3 === 1 ? '#5f8fbf' : '#4a7060');
      } else if (k === 'σ') {
        R(g, px, py, T, 1, '#4c515d'); if (tx % 2 === 0) R(g, px, py, 1, T, '#4c515d');
        if (hash(tx * 17 + ty * 5) > 0.6) { const x = px + Math.floor(hash(tx + ty * 3) * 10); R(g, x, py + 3 + Math.floor(hash(tx * 3 + ty) * 8), 6, 1, 'rgba(10,10,14,0.35)'); }
      } else if (k === 'ψ') {
        for (let i = 0; i < 26; i++) R(g, px + Math.floor(hash(tx * 31 + ty * 7 + i) * 16), py + Math.floor(hash(tx * 7 + ty * 29 + i * 3) * 16), 1, 1, i % 3 ? '#8f805f' : '#6e6047');
      } else if (k === 'γ') {
        if (ty % 2 === 0) R(g, px, py, T, T, '#34603a'); // as faixas do gramado cortado
        for (let i = 0; i < 6; i++) R(g, px + Math.floor(hash(tx * 3 + ty * 19 + i) * 16), py + Math.floor(hash(tx * 23 + ty * 7 + i) * 15), 1, 2, '#3c6e42');
      }
    }
    const L = '#c6cdd8';
    // basquete (a quadra corre em y): piso laranja, garrafões, círculo do meio, lances livres e linha de 3
    {
      const x0 = LBASQ.x0 * T, x1 = LBASQ.x1 * T, y0 = LBASQ.y0 * T, y1 = LBASQ.y1 * T, cx = CX * T, cy = (y0 + y1) / 2;
      R(g, x0, y0, x1 - x0, y1 - y0, '#7a4430');
      R(g, cx - 18, y0, 36, 38, '#8c5236'); R(g, cx - 18, y1 - 38, 36, 38, '#8c5236');
      for (let i = 0; i < 30; i++) R(g, x0 + Math.floor(hash(i * 7 + 3) * (x1 - x0)), y0 + Math.floor(hash(i * 11 + 5) * (y1 - y0)), 2, 1, 'rgba(255,255,255,0.05)');
      moldura(g, x0, y0, x1, y1, L); R(g, x0, cy, x1 - x0, 1, L);
      pixArco(g, cx, cy, 18, 0, Math.PI * 2, L);
      const dentroQ = (x, y) => x >= x0 && x < x1 && y >= y0 && y < y1;
      for (const s of [-1, 1]) {
        const by = s < 0 ? y0 : y1 - 1, ky = s < 0 ? y0 + 37 : y1 - 38;
        R(g, cx - 18, Math.min(by, ky), 1, 38, L); R(g, cx + 18, Math.min(by, ky), 1, 38, L); R(g, cx - 18, ky, 37, 1, L);
        pixArco(g, cx, ky, 18, s < 0 ? 0 : Math.PI, s < 0 ? Math.PI : Math.PI * 2, L);
        pixArco(g, cx, by + s * -6.4, 46, 0, Math.PI * 2, L, (x, y) => dentroQ(x, y) && (s < 0 ? y > by + 6.4 : y < by - 6.4));
        R(g, cx - 46, Math.min(by, by - s * 6.4), 1, 7, L); R(g, cx + 46, Math.min(by, by - s * 6.4), 1, 7, L);
        pixArco(g, cx, by, 26, 0, Math.PI * 2, 'rgba(240,200,70,0.55)', (x, y) => dentroQ(x, y) && (s < 0 ? y > by : y < by));
      }
    }
    // vôlei de areia: as fitas da quadra e a linha embaixo da rede
    {
      const x0 = LVOLEI.x0 * T, x1 = LVOLEI.x1 * T, y0 = LVOLEI.y0 * T, y1 = LVOLEI.y1 * T;
      moldura(g, x0, y0, x1, y1, '#3f86c8'); moldura(g, x0 + 1, y0 + 1, x1 - 1, y1 - 1, 'rgba(63,134,200,0.5)');
      R(g, x0, REDE_Y * T, x1 - x0, 1, 'rgba(63,134,200,0.7)');
      for (let i = 0; i < 18; i++) { const x = x0 + hash(i * 13) * (x1 - x0), y = y0 + hash(i * 17) * (y1 - y0); R(g, Math.round(x), Math.round(y), 2, 1, '#6a5c43'); } // pegadas na areia
    }
    // society: linhas brancas, meio de campo, grandes áreas, pequenas áreas e marcas do pênalti
    {
      const x0 = LCAMPO.x0 * T, x1 = LCAMPO.x1 * T, y0 = LCAMPO.y0 * T, y1 = LCAMPO.y1 * T, cx = CX * T, cy = (y0 + y1) / 2, B = '#dfe5ec';
      moldura(g, x0, y0, x1, y1, B); R(g, x0, Math.round(cy), x1 - x0, 1, B);
      pixArco(g, cx, cy, 18, 0, Math.PI * 2, B); R(g, cx - 1, cy - 1, 2, 2, B);
      for (const s of [-1, 1]) {
        const by = s < 0 ? y0 : y1, d = 2.5 * T, dp = T;
        const ga = s < 0 ? [y0, y0 + d] : [y1 - d, y1], pa = s < 0 ? [y0, y0 + dp] : [y1 - dp, y1];
        moldura(g, cx - 38, ga[0], cx + 38, ga[1], B); moldura(g, cx - 20, pa[0], cx + 20, pa[1], B);
        R(g, cx - 1, by - s * 2.6 * T, 2, 2, B);
        pixArco(g, cx, by - s * 2.6 * T, 14, s < 0 ? 0.6 : Math.PI + 0.6, s < 0 ? Math.PI - 0.6 : Math.PI * 2 - 0.6, B);
        for (const x of [x0, x1]) pixArco(g, x, by, 4, 0, Math.PI * 2, B, (px, py) => px >= x0 && px < x1 && py >= y0 && py < y1);
      }
    }
    R(g, PISTA.x1 * T - 1, PISTA.y0 * T, 1, (PISTA.y1 - PISTA.y0) * T, '#a08a3a'); // a borda amarela da pista
    if (DL.PracaAcademia && DL.PracaAcademia.pintaChao) DL.PracaAcademia.pintaChao(g, at);
    if (DL.PracaAtleticas) DL.PracaAtleticas.pintaChao(g, at); // o piso da arena, o brasão e a trilha até lá
  }
  function pocas(poca) {
    poca(CX * T, 9.4 * T, 110, '215,228,255', 0.13);        // os refletores nas quadras
    poca(CX * T, (17 + OV) * T, 80, '215,228,255', 0.12);
    poca(CX * T, (25 + OC) * T, 90, '215,228,255', 0.12); poca(CX * T, (31.5 + OC) * T, 90, '215,228,255', 0.12);
    poca((16.5 + PX) * T, (9 + PY) * T, 90, '215,228,255', 0.11);      // a parte de street
    poca((17 + CVX) * T, (33.5 + CVY) * T, 70, '255,190,120', 0.13);   // o varal de lâmpadas
    poca((22 + FX) * T, (23 + FY) * T, 50, '255,95,184', 0.1);         // o néon do letreiro na passagem
    poca((21.6 + FX) * T, (23 + FY) * T, 34, '79,240,255', 0.08);
    if (DL.PracaAtleticas) DL.PracaAtleticas.pocas(poca);
  }

  /* ------------------------------------------------------------------ */
  /* Gente na praça                                                      */
  /* ------------------------------------------------------------------ */
  const L = (o) => Object.assign({ pants: '#232a36', shoes: '#eceff3' }, o);
  const SKATISTAS = [
    { look: L({ skin: '#c98e66', hair: '#1a1210', hairStyle: 'cap', cap: '#e63a5c', shirt: '#1f1f26', pants: '#3b4250', body: 'm' }), c: CAMINHO_SUL, v: 46, cor: '#e63a5c', shape: 'PRACA-SHAPE-A' },
    { look: L({ skin: '#8d5a3b', hair: '#0f0b0a', hairStyle: 'afro', shirt: '#f2c230', pants: '#2b2f3a', body: 'f' }), c: CAMINHO_RAIL, v: 52, cor: '#2fb7e0', shape: 'PRACA-SHAPE-B', d0: 40 },
    { look: L({ skin: '#f2c8a0', hair: '#6b4a2a', hairStyle: 'long', shirt: '#7ee0a1', pants: '#1d1f24', body: 'f' }), c: CAMINHO_FUN, v: 48, cor: '#ffd23f', shape: 'PRACA-SHAPE-C', d0: 30 },
  ];
  const BASQUETE = [
    L({ skin: '#a86b42', hair: '#1d1612', hairStyle: 'buzz', shirt: '#d6453a', pants: '#1d1f24', body: 'm' }),
    L({ skin: '#f2c8a0', hair: '#6b4a2a', hairStyle: 'short', shirt: '#2f6fd0', pants: '#232a36', body: 'm' }),
  ];
  const VOLEI_J = [
    { look: L({ skin: '#e0ac7e', hair: '#2a1c16', hairStyle: 'ponytail', shirt: '#ff6b35', pants: '#1d1f24', body: 'f' }), x: 4.8, y: 15.0 + OV },
    { look: L({ skin: '#8d5a3b', hair: '#0f0b0a', hairStyle: 'buzz', shirt: '#ff6b35', body: 'm' }), x: 8.2, y: 15.7 + OV },
    { look: L({ skin: '#f5d3b3', hair: '#b8864a', hairStyle: 'bob', shirt: '#2a9d8f', body: 'f' }), x: 5.0, y: 18.9 + OV },
    { look: L({ skin: '#c68a5c', hair: '#121014', hairStyle: 'curly', shirt: '#2a9d8f', body: 'm' }), x: 8.4, y: 18.3 + OV },
  ];
  const FUTEBOL_J = [
    { look: L({ skin: '#e0ac7e', hair: '#2a1c16', hairStyle: 'curly', shirt: '#3fd16a', body: 'm' }), x: 5, y: 26 + OC },
    { look: L({ skin: '#8d5a3b', hair: '#0f0b0a', hairStyle: 'short', shirt: '#3fd16a', body: 'm' }), x: 8, y: 29 + OC },
    { look: L({ skin: '#c68a5c', hair: '#121014', hairStyle: 'ponytail', shirt: '#ffffff', body: 'f' }), x: 6, y: 31 + OC },
    { look: L({ skin: '#f2c8a0', hair: '#4a2f1d', hairStyle: 'buzz', shirt: '#ffffff', body: 'm' }), x: 4.5, y: 29 + OC },
  ];
  const GOLEIROS = [
    L({ skin: '#a86f4c', hair: '#2a1c16', hairStyle: 'cap', cap: '#1f1f26', shirt: '#f2c230', body: 'm' }),
    L({ skin: '#f5d3b3', hair: '#211613', hairStyle: 'short', shirt: '#c77dff', body: 'm' }),
  ];
  const PINGUE = [
    { look: L({ skin: '#f5d3b3', hair: '#b8864a', hairStyle: 'bob', shirt: '#c77dff', body: 'f' }), x: 14.55 + CVX, y: 35.5 + CVY, dir: 'right' },
    { look: L({ skin: '#a86f4c', hair: '#2a1c16', hairStyle: 'cap', cap: '#2f6fd0', shirt: '#e6e7e8', body: 'm' }), x: 17.45 + CVX, y: 35.5 + CVY, dir: 'left' },
  ];
  const GRAFITEIROS = [
    { look: L({ skin: '#c98e66', hair: '#1a1210', hairStyle: 'bun', shirt: '#ff6b35', pants: '#2d3e5c', body: 'f' }), x: 2.65, y: 19.6 + OV, dir: 'left', muro: 'O', cores: ['#ff4d6d', '#ffd34a', '#c77dff'] },
    { look: L({ skin: '#f2c8a0', hair: '#2a1c16', hairStyle: 'cap', cap: '#1f1f26', shirt: '#2a9d8f', body: 'm' }), x: 17.6 + PX, y: 3.65, dir: 'up', muro: 'N', cores: ['#b6ff3b', '#ff3fa4', '#7df9ff'] },
  ];
  const SENTADOS = [
    { look: L({ skin: '#f5d3b3', hair: '#4a2f1d', hairStyle: 'ponytail', shirt: '#7ee0a1', body: 'f' }), x: 14.5 + CVX, y: 32.25 + CVY, z: 7, dir: 'down', lanche: 'acai' },
    { look: L({ skin: '#c68a5c', hair: '#1d1612', hairStyle: 'curly', shirt: '#e86a5a', body: 'm' }), x: 15.5 + CVX, y: 32.25 + CVY, z: 7, dir: 'down', lanche: 'pastel' },
    { look: L({ skin: '#a86b42', hair: '#211613', hairStyle: 'short', shirt: '#1f1f26', body: 'm' }), x: 12.2 + PX, y: 8.0 + PY, z: DECK_QP + 1, dir: 'right' }, // na beira do quarter pipe
  ];
  const GRUPO = [
    { look: L({ skin: '#f2c8a0', hair: '#2a1c16', hairStyle: 'bob', shirt: '#4ff0ff', body: 'f' }), x: 25.25, y: 31.3, dir: 'right' },
    { look: L({ skin: '#8d5a3b', hair: '#0f0b0a', hairStyle: 'afro', shirt: '#8e5cc4', body: 'm' }), x: 26.05, y: 32.0, dir: 'left' },
    { look: L({ skin: '#e0ac7e', hair: '#6b4a2a', hairStyle: 'cap', cap: '#f2c230', shirt: '#1f1f26', body: 'm' }), x: 25.45, y: 32.8, dir: 'up' },
  ];

  const P = { on: false };
  function ator(sc, look, x, y, dir, papel) {
    const a = new DL.Actor(look, x * T, y * T, dir || 'down');
    a.npcRole = papel || 'praca'; a.moving = false; a.navIgnore = true;
    sc.drawables.push(a);
    return a;
  }

  function entraPraca(game, st) {
    const sc = game.scene, w = game.world;
    P.on = true; P.t = 0; P.tags = lerTags(); P.aviso = P.aviso || false;
    P.cestas = P.cestas || 0; P.arremessos = P.arremessos || 0; P.gols = P.gols || 0; P.chutes = P.chutes || 0;
    P.bola = null; P.ride = null; P.spray = null; P.sk = null; P.carrega = false;
    instalaColisaoSkate(game);
    for (const e of w.items) {
      if (e.kind === 'praca-muro') e.spr = fazMuro(e.lado === 'N' ? MURO_N : MURO_O, e.lado, P.tags);
      else if (e.kind === 'praca-cesta') e.spr = PRONTO.cesta[e.fim];
      else if (e.kind === 'praca-gol') e.spr = PRONTO.gol[e.fim];
      else if (e.kind === 'praca-cerca') e.spr = PRONTO.cerca[e.id];
      else if (e.kind === 'praca-canteiro') e.spr = PRONTO.canteiro[e.id];
      else if (e.id && PRONTO.spr[e.id]) e.spr = PRONTO.spr[e.id];
      else if (e.kind === 'praca-lixeira') { e.img = PRONTO.lixeira[e.cor] || (PRONTO.lixeira[e.cor] = fazLixeira(e.cor)); e.drawIso = emPe; }
      if (e.kind === 'praca-assento' || e.kind === 'praca-ponto' || e.kind === 'praca-bebedouro' || e.kind === 'praca-saida' || (e.id && e.id.indexOf('PRACA-BANCO') === 0)) {
        e.ix = e.px + (e.tw || 1) * 8; e.iy = e.py + (e.th || 1) * 8;
      }
      if (e.kind === 'praca-assento' && e.face === 'S') e.iy = e.py - 4;
      if (e.kind === 'praca-assento' && e.face === 'N') e.iy = e.py + 12;
      if (e.kind === 'praca-ponto' && e.cesta) { e.ix = CESTAS[e.cesta].linha[0]; e.iy = CESTAS[e.cesta].linha[1]; }
      if (e.id === 'PRACA-SAQUE') { e.ix = CX * T; e.iy = (19.4 + OV) * T; }
      if (e.id === 'PRACA-CHUTE') { e.ix = CX * T; e.iy = (LCAMPO.y1 - 2.6) * T; }
      if (e.id === 'PRACA-SKATE-J') e.ix = e.iy = null;
    }
    const beb = w.byId['PRACA-BEBEDOURO']; if (beb) { beb.ix = beb.px - 2; beb.iy = beb.py + 8; }
    for (const id of ['PRACA-BANCO-1']) { const b = w.byId[id]; if (b) { b.ix = b.px - 2; b.iy = b.py + 8; } }
    P.obst = ['PRACA-QP', 'PRACA-FUNBOX', 'PRACA-CORRIMAO', 'PRACA-LEDGE-1', 'PRACA-LEDGE-2'].map((id) => w.byId[id]).filter(Boolean);
    P.muros = { N: w.byId['PRACA-MURO-N'], O: w.byId['PRACA-MURO-O'] };
    P.skateJ = w.byId['PRACA-SKATE-J'];
    P.shapesR = [0, 1, 2, 3, 4, 5].map((i) => w.byId['PRACA-SHAPE-R' + i]).filter(Boolean);
    for (const sh of P.shapesR) sh.on = false;
    P.shapeJ = w.byId['PRACA-SHAPE-J']; if (P.shapeJ) { P.shapeJ.on = false; P.shapeJ.cor = '#ffd23f'; }
    P.skatistas = SKATISTAS.map((s) => {
      const a = ator(sc, s.look, 16 + PX, 20 + PY, 'left', 'skater'), sh = w.byId[s.shape];
      if (sh) { sh.on = true; sh.cor = s.cor; }
      return { a, s, d: s.d0 || 0, pausa: 0, sh, faisca: 0 };
    });
    P.basquete = { h: ator(sc, BASQUETE[0], CX, 7.5, 'up', 'player'), m: ator(sc, BASQUETE[1], CX, 6.4, 'down', 'player'), alvo: [CX * T, 7.5 * T], t: 4 + Math.random() * 3, fase: 'drible', bola: null, k: 0 };
    P.volei = { j: VOLEI_J.map((p) => ator(sc, p.look, p.x, p.y, p.y < REDE_Y ? 'down' : 'up', 'player')), casa: VOLEI_J.map((p) => [p.x * T, p.y * T]), de: 0, para: 2, u: 0, dur: 1.1, alto: 26, toque: 0, alvo: null };
    P.futebol = {
      j: FUTEBOL_J.map((p) => ator(sc, p.look, p.x, p.y, 'down', 'player')), alvo: FUTEBOL_J.map((p) => [p.x * T, p.y * T]),
      gk: GOLEIROS.map((l, i) => ator(sc, l, CX, i ? LCAMPO.y1 - 0.5 : LCAMPO.y0 + 0.5, i ? 'up' : 'down', 'player')),
      dono: 0, bola: null, t: 1.2, chute: 0, mergulho: null,
    };
    P.pingue = { a: PINGUE.map((p) => ator(sc, p.look, p.x, p.y, p.dir, 'player')), t: 0 };
    P.grafiteiros = GRAFITEIROS.map((p) => ({ a: ator(sc, p.look, p.x, p.y, p.dir, 'artist'), p, t: Math.random() * 2, spr: 0 }));
    for (const s of SENTADOS) {
      const a = ator(sc, s.look, s.x, s.y, s.dir, 'seated');
      a.z = s.z; a.noShadow = true; a.pose = 'sitR';
      st.sentados.push({ a, s });
    }
    st.grupos.push({ membros: GRUPO.map((m) => ator(sc, m.look, m.x, m.y, m.dir, 'conversation')), fala: 0, t: 1 + Math.random() * 2, pausa: false });
    if (DL.PracaAtleticas) DL.PracaAtleticas.entra(game, sc, ator);
    if (DL.PracaAcademia) DL.PracaAcademia.entra(game, sc, ator);
  }

  // põe o boneco em cima do shape, virado para onde anda; no ar, abre os braços e o shape gira
  function posicionaSkate(a, sh, p, cor) {
    a.x = p.x; a.y = p.y;
    if (Math.abs(p.dx) + Math.abs(p.dy) > 0.01) a.dir = DL.dirOf(p.dx, p.dy);
    const noAr = !!p.g.chao && p.z - p.g.chao(p.x, p.y) > 1.2;
    a.z = p.z + 2.5; a.moving = false;
    a.pose = noAr ? 'wave' : p.g.grind ? 'reach' : null;
    if (sh) {
      sh.bx = p.x; sh.by = p.y; sh.bz = p.z; sh.cor = cor;
      sh.eixo = Math.abs(p.dy) > Math.abs(p.dx) ? 'y' : 'x';
      sh.flip = noAr && Math.floor(P.t * 14) % 2 === 1;
      sh.isoRect = [p.x - 6, p.y - 3, p.x + 6, p.y + 3];
      sh.host = null;
      if (p.z > 0.3) for (const o of P.obst) { const r = o.isoRect; if (p.x > r[0] - 4 && p.x < r[2] + 4 && p.y > r[1] - 3 && p.y < r[3] + 3) { sh.host = o; break; } }
    }
  }
  function avancarSkatista(k, dt) {
    avanca(k.s.c, k, k.s.v, dt);
    const p = ponto(k.s.c, k.d);
    posicionaSkate(k.a, k.sh, p, k.s.cor);
    if (p.g.grind) { k.faisca -= dt; if (k.faisca <= 0 && DL.fx) { k.faisca = 0.06; DL.fx.spawn(p.x, p.y, 6.5, { vx: (Math.random() - 0.5) * 20, vy: (Math.random() - 0.5) * 8, vz: 8 + Math.random() * 10, g: 60, life: 0.35, color: Math.random() < 0.5 ? '#ffd27a' : '#fff3c4', size: 1 }); } }
    k.a.tick(dt);
  }

  function atualizaPraca(game, dt) {
    if (!P.on) return;
    P.t += dt;
    const t = P.t, pl = game.player;
    for (const k of P.skatistas) avancarSkatista(k, dt);
    if (DL.PracaAtleticas) DL.PracaAtleticas.atualiza(game, dt);
    if (DL.PracaAcademia) DL.PracaAcademia.atualiza(game, dt);
    atualizaBasquete(dt, t);
    atualizaVolei(dt);
    atualizaFutebol(dt, t);
    atualizaPingue(dt, t);
    for (const gr of P.grafiteiros) {
      gr.t += dt; const a = gr.a;
      a.pose = (gr.t % 3.2) < 2.2 ? 'reach' : null; a.tick(dt);
      if (a.pose === 'reach') { gr.spr -= dt; if (gr.spr <= 0 && DL.fx) { gr.spr = 0.07; spray(a, gr.p.muro, gr.p.cores[Math.floor(gr.t * 1.3) % gr.p.cores.length]); } }
    }
    // os pontos de grafitar seguem o jogador ao longo de cada muro
    if (P.muros.N) { P.muros.N.ix = clamp(pl.x, (MURO_O.x1 + 0.4) * T, MURO_N.x1 * T - 6); P.muros.N.iy = MURO_N.y1 * T + 2; }
    if (P.muros.O) { P.muros.O.ix = MURO_O.x1 * T + 2; P.muros.O.iy = clamp(pl.y, MURO_N.y1 * T + 6, (MURO_O.y1 - 1.5) * T); }
    P.notas = (P.notas || 0) - dt;
    if (P.notas <= 0 && DL.fx) { P.notas = 1.3; DL.fx.burst((15.5 + PX) * T, (3.5 + PY) * T, 12, 'note'); }
    if (P.bola) { P.bola.u += dt / P.bola.dur; if (P.bola.u >= 1) fimBola(game); }
    atualizaSkate(game, dt);
    atualizaRemotos(game);
    if (P.spray) {
      P.spray.t -= dt; pl.pose = 'reach';
      P.spray.f -= dt; if (P.spray.f <= 0) { P.spray.f = 0.06; spray(pl, P.spray.muro, P.spray.cor); }
      if (P.spray.t <= 0) fimGrafite(game);
    }
    if (!P.aviso && P.t > 0.9 && !game.locked) {
      P.aviso = true;
      game.toast('Praça Jovem · quadras, pista de skate com academia ao ar livre, muro de grafite e, no fundo, a Arena das Atléticas (siga a trilha colorida). Aperte E perto das coisas para usar.', 'ok');
    }
  }
  function spray(a, muro, cor) {
    const nx = muro === 'N' ? 0 : -1, ny = muro === 'N' ? -1 : 0, x = a.x + nx * 6, y = a.y + ny * 6;
    for (let i = 0; i < 2; i++) DL.fx.spawn(x, y, 18 + Math.random() * 8, { vx: nx * 22 + (Math.random() - 0.5) * 8, vy: ny * 22 + (Math.random() - 0.5) * 8, vz: (Math.random() - 0.5) * 10, life: 0.3, color: cor, size: 1.5 });
  }
  // anda até um ponto (px) com velocidade v; devolve se ainda está longe
  function vaiPara(a, x, y, v, dt) {
    const dx = x - a.x, dy = y - a.y, d = Math.hypot(dx, dy);
    if (d < 1.5) { a.moving = false; return false; }
    const s = Math.min(d, v * dt); a.x += (dx / d) * s; a.y += (dy / d) * s; a.dir = DL.dirOf(dx, dy); a.moving = true;
    return true;
  }

  function atualizaBasquete(dt, t) {
    const B = P.basquete, h = B.h, m = B.m, aro = CESTAS.N.aro;
    const sbAtivo = !!(DL.Streetball && DL.Streetball.emPartida && DL.Streetball.emPartida());
    if (h) h.hidden = sbAtivo;
    if (m) m.hidden = sbAtivo;
    if (sbAtivo) { B.bola = null; return; }
    B.t -= dt;
    if (B.fase === 'drible') {
      if (!vaiPara(h, B.alvo[0], B.alvo[1], 24, dt)) B.alvo = [lerp(4.6, 8.4, Math.random()) * T, lerp(5.6, 9.6, Math.random()) * T];
      h.pose = null;
      if (B.t <= 0) { B.fase = 'mira'; B.k = 0.5; h.moving = false; }
    } else if (B.fase === 'mira') {
      h.dir = 'up'; h.moving = false; B.k -= dt; h.pose = B.k < 0.25 ? 'wave' : null;
      if (B.k <= 0) { B.bola = { de: [h.x, h.y - 3, 22], para: aro, u: 0, dur: 0.9, cai: Math.random() < 0.7, alto: 26 }; B.fase = 'voo'; }
    } else if (B.fase === 'voo') {
      h.pose = B.bola.u < 0.3 ? 'wave' : null;
      B.bola.u += dt / B.bola.dur;
      if (B.bola.u >= 1) {
        if (B.bola.cai && DL.fx) DL.fx.burst(aro[0], aro[1], 26, 'spark');
        const fim = [aro[0] + (Math.random() - 0.5) * 30, aro[1] + 8 + Math.random() * 10, 0];
        B.bola = { de: [aro[0], aro[1] + (B.bola.cai ? 0 : 4), 28], para: fim, u: 0, dur: 0.55, alto: B.bola.cai ? 2 : 10 };
        B.fase = 'cai';
      }
    } else if (B.fase === 'cai') {
      B.bola.u += dt / B.bola.dur;
      if (B.bola.u >= 1) { B.bola = { de: B.bola.para.slice(), para: [h.x + 4, h.y + 3, 6], u: 0, dur: 0.8, alto: 9, quica: true }; B.fase = 'volta'; }
    } else if (B.fase === 'volta') {
      B.bola.u += dt / B.bola.dur;
      if (B.bola.u >= 1) { B.bola = null; B.fase = 'drible'; B.t = 4 + Math.random() * 4; }
    }
    // o marcador fica entre ele e a cesta, de frente para ele
    vaiPara(m, h.x + Math.sin(t * 1.7) * 6, h.y - 18, 22, dt);
    m.dir = DL.dirOf(h.x - m.x, h.y - m.y); m.pose = B.fase === 'mira' || B.fase === 'voo' ? 'wave' : null;
    h.tick(dt); m.tick(dt);
  }
  function atualizaVolei(dt) {
    const V = P.volei;
    const qvAtivo = !!(DL.QuadraVolei && DL.QuadraVolei.emPartida && DL.QuadraVolei.emPartida());
    for (const a of V.j) if (a) a.hidden = qvAtivo;
    if (qvAtivo) return;
    V.u += dt / V.dur; V.toque -= dt;
    if (V.u >= 1) {
      V.de = V.para; V.para = V.de < 2 ? 2 + Math.floor(Math.random() * 2) : Math.floor(Math.random() * 2);
      V.u = 0; V.dur = 1.0 + Math.random() * 0.3; V.alto = 22 + Math.random() * 10; V.toque = 0.25;
      V.alvo = [lerp(4.4, 8.6, Math.random()) * T, V.para < 2 ? lerp(14.6 + OV, 16.2 + OV, Math.random()) * T : lerp(17.8 + OV, 19.4 + OV, Math.random()) * T];
    }
    V.j.forEach((a, i) => {
      // quem vai receber corre para onde a bola vai cair; os outros voltam para o lugar
      const alvo = i === V.para && V.alvo ? V.alvo : V.casa[i];
      vaiPara(a, alvo[0], alvo[1], 26, dt);
      if (!a.moving) a.dir = i < 2 ? 'down' : 'up';
      a.pose = i === V.de && V.toque > 0 ? 'wave' : null; a.tick(dt);
    });
  }
  function atualizaFutebol(dt, t) {
    const F = P.futebol;
    const qfAtivo = !!(DL.QuadraFutebol && DL.QuadraFutebol.emPartida && DL.QuadraFutebol.emPartida());
    for (const a of F.j) if (a) a.hidden = qfAtivo;
    for (const a of F.gk) if (a) a.hidden = qfAtivo;
    if (qfAtivo) return;
    F.t -= dt; F.chute -= dt;
    F.j.forEach((a, i) => {
      if (!vaiPara(a, F.alvo[i][0], F.alvo[i][1], i === F.dono ? 22 : 18, dt)) F.alvo[i] = [lerp(LCAMPO.x0 + 0.8, LCAMPO.x1 - 0.8, Math.random()) * T, lerp(LCAMPO.y0 + 2.5, LCAMPO.y1 - 2.5, Math.random()) * T];
      a.pose = i === F.dono && F.chute > 0 ? 'A' : null; a.tick(dt);
    });
    // os goleiros andam de um lado para o outro (ou pulam na bola)
    F.gk.forEach((a, i) => {
      const y = (i ? LCAMPO.y1 - 0.5 : LCAMPO.y0 + 0.5) * T;
      let x = CX * T + Math.sin(t * 1.3 + i * 2) * 10;
      if (F.mergulho && F.mergulho.i === i) x = F.mergulho.x;
      else if (F.bola && F.bola.gol === i) x = clamp(F.bola.para[0] + (F.bola.salva ? 0 : 14), CX * T - 18, CX * T + 18);
      vaiPara(a, x, y, 40, dt); a.dir = i ? 'up' : 'down'; a.pose = F.mergulho && F.mergulho.i === i ? 'wave' : null; a.tick(dt);
    });
    if (F.mergulho) { F.mergulho.t -= dt; if (F.mergulho.t <= 0) F.mergulho = null; }
    if (F.bola) {
      F.bola.u += dt / F.bola.dur;
      if (F.bola.u >= 1) {
        const b = F.bola;
        if (b.gol != null) {
          if (!b.salva && DL.fx) DL.fx.burst(b.para[0], b.para[1], 6, 'spark');
          F.bola = null; F.dono = -1 - b.gol; F.t = 0.9; // a bola fica com o goleiro, que repõe
        } else { F.dono = b.para_i; F.bola = null; F.t = 0.7 + Math.random() * 0.9; }
      }
    } else if (F.t <= 0) {
      const de = F.dono >= 0 ? F.j[F.dono] : F.gk[-1 - F.dono];
      if (F.dono >= 0 && Math.random() < 0.22) {
        const gi = de.y < ((LCAMPO.y0 + LCAMPO.y1) / 2) * T ? 0 : 1, gy = gi ? LCAMPO.y1 * T : LCAMPO.y0 * T;
        F.bola = { de: [de.x + 2, de.y + 2, 1], para: [CX * T + (Math.random() - 0.5) * 30, gy, 3 + Math.random() * 6], u: 0, dur: 0.6, alto: 6, gol: gi, salva: Math.random() < 0.45 };
      } else {
        let n = Math.floor(Math.random() * F.j.length); if (n === F.dono) n = (n + 1) % F.j.length;
        const r = F.j[n];
        F.bola = { de: [de.x + 2, de.y + 2, F.dono < 0 ? 14 : 1], para: [r.x + 2, r.y + 2, 1], u: 0, dur: 0.6 + Math.random() * 0.4, alto: F.dono < 0 ? 16 : 3, para_i: n };
      }
      F.chute = 0.22;
    }
  }
  function atualizaPingue(dt, t) {
    const G = P.pingue;
    G.t += dt;
    const per = 1.1, f = (G.t % (2 * per)) / per, lado = f < 1 ? 0 : 1, u = f < 1 ? f : f - 1;
    G.a.forEach((a, i) => { a.pose = (lado === i && u < 0.15) ? 'reach' : null; a.y = (35.5 + CVY + Math.sin(t * 1.3 + i) * 0.12) * T; a.moving = false; a.tick(dt); });
  }

  function noArco(b) {
    const u = clamp(b.u, 0, 1), x = lerp(b.de[0], b.para[0], u), y = lerp(b.de[1], b.para[1], u);
    let z = lerp(b.de[2], b.para[2], u) + b.alto * 4 * u * (1 - u);
    if (b.quica) z = Math.abs(Math.sin(u * Math.PI * 3)) * b.alto * (1 - u) + lerp(b.de[2], b.para[2], u) * u;
    return [x, y, z];
  }

  /* ------------------------------------------------------------------ */
  /* Por cima da cena: bolas, varal de lâmpadas, lata de spray            */
  /* ------------------------------------------------------------------ */
  const CORES_LAMPADA = ['255,196,110', '255,120,190', '120,230,255', '190,255,120'];
  const LARANJA = '#e8742a', BRANCA = '#f2f2f2', AMARELA = '#ffe14a';
  function bola(g, x, y, z, cor) {
    g.globalAlpha = 0.3; g.fillStyle = '#000'; g.beginPath(); g.ellipse(IX(x, y), IY(x, y, 0), 2.6, 1.3, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    const X = Math.round(IX(x, y)), Y = Math.round(IY(x, y, z));
    R(g, X - 1, Y - 3, 3, 1, cor); R(g, X - 2, Y - 2, 5, 3, cor); R(g, X - 1, Y + 1, 3, 1, cor);
    R(g, X - 1, Y - 2, 1, 1, 'rgba(255,255,255,0.6)');
    if (cor === LARANJA) R(g, X, Y - 3, 1, 5, '#7a3a12'); else if (cor === AMARELA) R(g, X - 2, Y - 1, 5, 1, '#2f6fd0'); else R(g, X, Y - 1, 1, 1, '#15151b');
  }
  function porCima(g, sc) {
    if (!P.on) return;
    const t = P.t;
    K.isoT(g, sc);
    const B = P.basquete;
    if (!(DL.Streetball && DL.Streetball.emPartida && DL.Streetball.emPartida())) {
      if (B.bola) { const [x, y, z] = noArco(B.bola); bola(g, x, y, z, LARANJA); }
      else if (B.fase === 'drible' || B.fase === 'mira') { const h = B.h, z = B.fase === 'mira' ? 20 : 2 + 11 * Math.abs(Math.sin(t * 7)); bola(g, h.x + 4, h.y + 3, z, LARANJA); }
    }
    if (!(DL.QuadraVolei && DL.QuadraVolei.emPartida && DL.QuadraVolei.emPartida())) {
      const V = P.volei, de = V.j[V.de], u = V.u, alvo = V.alvo || [V.j[V.para].x, V.j[V.para].y];
      bola(g, lerp(de.x, alvo[0], u), lerp(de.y, alvo[1], u), 14 + V.alto * 4 * u * (1 - u) + 6 * Math.sin(Math.PI * u), AMARELA);
    }
    if (!(DL.QuadraFutebol && DL.QuadraFutebol.emPartida && DL.QuadraFutebol.emPartida())) {
      const F = P.futebol;
      if (F.bola) { const [x, y, z] = noArco(F.bola); bola(g, x, y, z, BRANCA); }
      else { const d = F.dono >= 0 ? F.j[F.dono] : F.gk[-1 - F.dono]; bola(g, d.x + 3, d.y + 3, F.dono >= 0 ? 0 : 14, BRANCA); }
    }
    { const per = 1.1, f = (P.pingue.t % (2 * per)) / per, ida = f < 1, u = ida ? f : f - 1, xa = (15.3 + CVX) * T, xb = (16.7 + CVX) * T;
      const x = ida ? lerp(xa, xb, u) : lerp(xb, xa, u), y = (35.5 + CVY) * T + Math.sin(t * 2.3) * 3, z = 11 + 6 * Math.abs(Math.sin(u * Math.PI * 2));
      const X = Math.round(IX(x, y)), Y = Math.round(IY(x, y, z)); R(g, X, Y - 1, 2, 2, '#ffffff'); }
    if (P.bola) { const [x, y, z] = noArco(P.bola); bola(g, x, y, z, P.bola.cor); }
    for (const gr of P.grafiteiros) if (gr.a.pose === 'reach') lata(g, gr.a, gr.p.muro, gr.p.cores[Math.floor(gr.t * 1.3) % gr.p.cores.length]);
    if (P.spray) lata(g, DL.game.player, P.spray.muro, P.spray.cor);
    // o varal de lâmpadas (cabo com barriga e as lâmpadas coloridas acesas)
    for (const [a, b] of VARAL) {
      const ax = a[0] * T, ay = a[1] * T, bx = b[0] * T, by = b[1] * T, n = Math.round(Math.hypot(bx - ax, by - ay) / 9);
      const z = (u) => 47 - 7 * Math.sin(Math.PI * u);
      g.strokeStyle = 'rgba(30,26,22,0.8)'; g.lineWidth = 0.6; g.beginPath();
      for (let i = 0; i <= 24; i++) { const u = i / 24, x = lerp(ax, bx, u), y = lerp(ay, by, u); if (i) g.lineTo(IX(x, y), IY(x, y, z(u))); else g.moveTo(IX(x, y), IY(x, y, z(u))); }
      g.stroke();
      g.globalCompositeOperation = 'lighter';
      for (let i = 1; i < n; i++) {
        const u = i / n, x = lerp(ax, bx, u), y = lerp(ay, by, u), X = IX(x, y), Y = IY(x, y, z(u) - 1.5), c = CORES_LAMPADA[(i + Math.round(ax)) % 4];
        const k = 0.75 + 0.25 * Math.sin(t * 3 + i * 1.7);
        g.globalAlpha = 0.5 * k; g.drawImage(KIT.halo(), X - 5, Y - 5, 10, 10);
        g.globalAlpha = 1; g.fillStyle = 'rgba(' + c + ',' + (0.85 * k + 0.15).toFixed(2) + ')'; g.fillRect(Math.round(X), Math.round(Y), 1, 2);
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
  }
  function lata(g, a, muro, cor) {
    const nx = muro === 'N' ? 0 : -1, ny = muro === 'N' ? -1 : 0, x = a.x + nx * 5, y = a.y + ny * 5, X = Math.round(IX(x, y)), Y = Math.round(IY(x, y, 18 + (a.z || 0)));
    R(g, X - 1, Y - 3, 2, 4, '#d6dbe2'); R(g, X - 1, Y - 3, 2, 1, cor);
  }

  /* ------------------------------------------------------------------ */
  /* O jogador na praça                                                  */
  /* ------------------------------------------------------------------ */
  const ocupado = () => !!(P.ride || P.spray || P.sk);
  function rotulo(game, e) {
    if (!e || !P.on) return undefined;
    const pl = game.player;
    if (pl.sitting && pl.sitting === e) return 'Levantar';
    if (e.kind === 'praca-assento' || (e.id && e.id.indexOf('PRACA-BANCO') === 0)) return ocupado() ? null : e.rotulo;
    if (e.kind === 'praca-muro') return ocupado() ? null : 'Grafitar seu nome no muro';
    if (e.kind === 'praca-ponto') {
      if (e.skateJ) { const s = P.sk; return !s ? null : s.chao && !s.grind && Math.hypot(s.vx, s.vy) < 12 ? 'Descer do skate' : 'Ollie / manobra'; }
      if (ocupado() || (P.bola && !e.skate)) return null;
      if (e.cesta) return 'Arremessar na cesta';
      if (e.saque) return 'Sacar a bola de vôlei';
      if (e.chute) return 'Chutar a gol';
    }
    if (e.id === 'PRACA-BEBEDOURO') return 'Beber água';
    if (DL.PracaAtleticas) { const r = DL.PracaAtleticas.rotulo(game, e); if (r !== undefined) return ocupado() ? null : r; }
    if (DL.PracaAcademia) { const r = DL.PracaAcademia.rotulo(game, e); if (r !== undefined) return ocupado() ? null : r; }
    if (e.kind && e.kind.indexOf('praca-') === 0) return null;
    return undefined;
  }
  function usa(game, e) {
    if (!e || !P.on) return false;
    const pl = game.player;
    if (pl.sitting && pl.sitting === e) { game.stand(); return true; }
    if (e.kind === 'praca-assento' || (e.id && e.id.indexOf('PRACA-BANCO') === 0)) { if (!ocupado()) game.sit(e); return true; }
    if (e.kind === 'praca-muro') { comecaGrafite(game, e); return true; }
    if (e.kind === 'praca-ponto') {
      if (e.cesta) arremessa(game, e.cesta);
      else if (e.saque) saca(game);
      else if (e.chute) chuta(game);
      else if (e.skateJ) { const s = P.sk; if (s && s.chao && !s.grind && Math.hypot(s.vx, s.vy) < 12) desceSkate(game, false); else ollie(game); }
      return true;
    }
    if (e.id === 'PRACA-BEBEDOURO') {
      pl.anim = { kind: 'drink', t: 1.6 }; pl.dir = 'right';
      if (DL.sfx && DL.sfx.water) DL.sfx.water();
      game.toast('Água gelada! Bom para continuar jogando.', 'ok');
      return true;
    }
    if (DL.PracaAtleticas && !ocupado() && DL.PracaAtleticas.usa(game, e)) return true;
    if (DL.PracaAcademia && !ocupado() && DL.PracaAcademia.usa(game, e)) return true;
    return !!(e.kind && e.kind.indexOf('praca-') === 0);
  }

  // basquete: quanto mais perto do aro, mais fácil
  function arremessa(game, lado) {
    if (P.bola) return;
    const pl = game.player, c = CESTAS[lado], d = Math.hypot(c.aro[0] - pl.x, c.aro[1] - pl.y);
    const cai = Math.random() < clamp(0.92 - d / 140, 0.25, 0.85);
    pl.dir = DL.dirOf(c.aro[0] - pl.x, c.aro[1] - pl.y); pl.pose = 'wave';
    P.arremessos++;
    const alvo = cai ? c.aro.slice() : [c.aro[0] + (Math.random() - 0.5) * 10, c.aro[1] + (lado === 'N' ? 6 : -6), 31];
    P.bola = { tipo: 'cesta', cor: LARANJA, de: [pl.x, pl.y, 22], para: alvo, u: 0, dur: 0.75 + d / 400, alto: 18 + d / 8, cai };
    if (DL.sfx) DL.sfx.blip();
  }
  // vôlei: a bola passa por cima da rede (ou para nela)
  function saca(game) {
    if (P.bola) return;
    const pl = game.player, doSul = pl.y > REDE_Y * T, cai = Math.random() < 0.7;
    pl.dir = doSul ? 'up' : 'down'; pl.pose = 'wave';
    const para = cai ? [lerp(4.2, 8.8, Math.random()) * T, (doSul ? lerp(14.5 + OV, 16.3 + OV, Math.random()) : lerp(17.7 + OV, 19.5 + OV, Math.random())) * T, 0] : [pl.x + (Math.random() - 0.5) * 20, REDE_Y * T, 14];
    P.bola = { tipo: 'saque', cor: AMARELA, de: [pl.x, pl.y, 24], para, u: 0, dur: cai ? 1.0 : 0.7, alto: cai ? 28 : 10, cai };
    if (DL.sfx) DL.sfx.blip();
  }
  // futebol: chute do pênalti; o goleiro pula para um lado
  function chuta(game) {
    if (P.bola) return;
    const pl = game.player, gy = LCAMPO.y1 * T, x = CX * T + (Math.random() - 0.5) * 34, lado = Math.random() < 0.5 ? -1 : 1;
    const gkX = CX * T + lado * 12, salvou = Math.abs(x - gkX) < 9;
    pl.dir = 'down'; pl.pose = 'A';
    P.chutes++;
    P.bola = { tipo: 'chute', cor: BRANCA, de: [pl.x, pl.y, 1], para: [x, gy - 2, 3 + Math.random() * 6], u: 0, dur: 0.55, alto: 6, cai: !salvou };
    P.futebol.mergulho = { i: 1, x: gkX, t: 1.0 };
    if (DL.sfx) DL.sfx.blip();
  }
  function fimBola(game) {
    const b = P.bola, pl = game.player;
    if ((pl.pose === 'wave' || pl.pose === 'A') && !pl.sitting) pl.pose = null;
    if (b.tipo === 'cesta') {
      if (b.cai) { P.cestas++; if (DL.fx) DL.fx.burst(b.para[0], b.para[1], 28, 'spark'); game.toast('Cesta! (' + P.cestas + ' de ' + P.arremessos + ')', 'ok'); }
      else game.toast('Bateu no aro… tente de novo! (' + P.cestas + ' de ' + P.arremessos + ')');
    } else if (b.tipo === 'saque') {
      if (b.cai) { if (DL.fx) DL.fx.burst(b.para[0], b.para[1], 2, 'spark'); game.toast('Ace! A bola caiu do outro lado.', 'ok'); }
      else game.toast('Na rede… saca de novo!');
    } else if (b.tipo === 'chute') {
      if (b.cai) { P.gols++; if (DL.fx) DL.fx.burst(b.para[0], b.para[1], 8, 'spark'); game.toast('GOOOL! (' + P.gols + ' de ' + P.chutes + ')', 'ok'); }
      else game.toast('O goleiro defendeu! (' + P.gols + ' de ' + P.chutes + ')');
    }
    P.bola = null;
  }

  function comecaGrafite(game, muro) {
    if (ocupado()) return;
    const pl = game.player, lado = muro.lado;
    pl.dir = lado === 'N' ? 'up' : 'left';
    P.spray = { t: 1.4, f: 0, muro: lado, cor: sorteia(CORES_TAG), pos: lado === 'N' ? pl.x - MURO_N.x0 * T : MURO_O.y1 * T - pl.y };
    game.locked = true; if (game.keys) game.keys.clear();
    if (DL.sfx && DL.sfx.water) DL.sfx.water();
  }
  function fimGrafite(game) {
    const s = P.spray, pl = game.player, txt = apelido(), w = A.textW(txt, 2);
    const b = s.muro === 'N' ? MURO_N : MURO_O, largura = (s.muro === 'N' ? b.x1 - b.x0 : b.y1 - b.y0) * T;
    // no muro norte o começo fica atrás do muro oeste; no oeste, o fim fica atrás da faculdade
    const pos = clamp(s.pos - w / 2, s.muro === 'N' ? 20 : 8, largura - w - 6), y = 6 + Math.floor(Math.random() * 18);
    P.tags.push({ muro: s.muro, pos, y, txt, cor: s.cor });
    if (P.tags.length > MAX_TAGS) P.tags.shift();
    gravarTags(P.tags);
    const m = P.muros[s.muro]; if (m) m.spr = fazMuro(b, s.muro, P.tags);
    P.spray = null; pl.pose = null; game.locked = false;
    if (DL.fx) DL.fx.burst(pl.x + (s.muro === 'N' ? 0 : -8), pl.y + (s.muro === 'N' ? -8 : 0), 20, 'spark');
    game.toast('Você grafitou “' + txt + '” no muro! A marca fica aqui na praça.', 'ok');
  }

  /* ------------------------------------------------------------------ */
  /* Skate do jogador (2D). Ao pisar na pista (σ) o skate vem para os braços e aparece o botão
     "Andar de skate" (ou Espaço): rema, ollie (Espaço), manobras no ar (Espaço + direção), rampas,
     kicker e grind. E desce (o skate volta para os braços). Saindo da pista, o skate é guardado.  */
  /* ------------------------------------------------------------------ */
  const SK = { VMAX: 150, VTETO: 200, VIRA: 2.4, ATRITO: 0.5, G: 330, OLLIE: 96, RAMPA: 240, PASSO: 3, DEGRAU_RAMPA: 5 };
  // a manobra pela direção apertada no ar (sem direção: Tre flip)
  const MANOBRAS_AR = {
    left: { n: 'Kickflip', p: 100, t: 0.34 }, right: { n: 'Heelflip', p: 100, t: 0.34 },
    up: { n: 'Pop shove-it', p: 80, t: 0.3, gira: true }, down: { n: 'Varial flip', p: 140, t: 0.38, gira: true },
    'up-left': { n: 'Hardflip', p: 160, t: 0.4 }, 'up-right': { n: 'Impossible', p: 170, t: 0.42, gira: true },
    'down-left': { n: 'Varial kickflip', p: 150, t: 0.4, gira: true }, 'down-right': { n: '360 flip', p: 200, t: 0.44, gira: true },
    nada: { n: 'Tre flip', p: 180, t: 0.42, gira: true },
  };
  const ret = (o) => ({ x0: o.x0 * T, y0: o.y0 * T, x1: o.x1 * T, y1: o.y1 * T });
  const obstSul = (id) => OBST_SUL.find((o) => o.id === id);
  // rampas (o chão sobe: passa por cima) e o que dá para grindar (barra fina com altura h)
  const RAMPA_QP = { x0: QP.x0 * T, x1: QP.pe * T, y0: QP.y0 * T, y1: QP.y1 * T };
  const RAMPA_FUN = { x0: (15 + PX) * T, x1: (19 + PX) * T, y0: (6.2 + PY) * T, y1: (7.8 + PY) * T };
  const RAMPA_KICKER = ret(obstSul('PRACA-KICKER')), RAMPA_PIRAMIDE = ret(obstSul('PRACA-PIRAMIDE'));
  const grind = (n, o, eixo) => Object.assign(ret(o), { n, h: o.h, eixo });
  const GRINDS = [
    grind('Grind no corrimão', { x0: 15.2 + PX, x1: 19.4 + PX, y0: 10.3 + PY, y1: 10.5 + PY, h: 6.5 }, 'x'),
    grind('Slide na borda', LEDGES['PRACA-LEDGE-1'], 'x'),
    grind('Slide na borda', LEDGES['PRACA-LEDGE-2'], 'y'),
    grind('50-50 no rail', obstSul('PRACA-RAIL'), 'x'),
    grind('Slide no caixote', obstSul('PRACA-CAIXOTE'), 'x'),
  ];
  const noRet = (r, x, y, m) => x > r.x0 - (m || 0) && x < r.x1 + (m || 0) && y > r.y0 - (m || 0) && y < r.y1 + (m || 0);
  // altura do chão das rampas no ponto (o deck do quarter vira parede)
  function pisoRampa(x, y) {
    if (noRet(RAMPA_QP, x, y)) return x < RAMPA_QP.x0 + 6 ? 99 : quarter(x);
    if (noRet(RAMPA_FUN, x, y)) return perfilFunbox(x);
    if (noRet(RAMPA_KICKER, x, y)) return perfilKicker(x);
    if (noRet(RAMPA_PIRAMIDE, x, y)) return perfilPiramide(x);
    return 0;
  }
  function pisoGrind(x, y) { let h = 0; for (const g of GRINDS) if (noRet(g, x, y)) h = Math.max(h, g.h); return h; }
  // os tiles que só são sólidos por causa das rampas e barras: de skate o jogador passa por eles
  let TILES_PISTA = null;
  function tileDaPista(tx, ty) {
    if (!TILES_PISTA) {
      TILES_PISTA = new Set();
      for (const r of [RAMPA_QP, RAMPA_FUN, RAMPA_KICKER, RAMPA_PIRAMIDE].concat(GRINDS)) {
        for (let y = Math.floor(r.y0 / T); y <= Math.floor((r.y1 - 0.01) / T); y++) for (let x = Math.floor(r.x0 / T); x <= Math.floor((r.x1 - 0.01) / T); x++) TILES_PISTA.add(x + ',' + y);
      }
    }
    return TILES_PISTA.has(tx + ',' + ty);
  }
  const naPistaPx = (x, y) => at(x / T, y / T) === 'σ';
  // colisão do jogador de skate (os pés são a caixinha 10 × 4 do motor)
  function skateBate(sc, x, y) {
    const s = P.sk, z = s ? s.z : 0;
    if (pisoRampa(x, y - 2) > z + SK.DEGRAU_RAMPA) return true;
    for (const [cx, cy] of [[x - 5, y - 4], [x + 5, y - 4], [x - 5, y - 0.5], [x + 5, y - 0.5]]) {
      if (pisoGrind(cx, cy) > z + SK.PASSO) return true;
      const tx = Math.floor(cx / T), ty = Math.floor(cy / T);
      if (!tileDaPista(tx, ty) && sc.solidAt(cx, cy)) return true;
    }
    // A caixa inteira dos pés também alcança postes mais estreitos que os quatro cantos.
    // Na pista, a altura de rampas e corrimãos continua sendo resolvida acima.
    if (sc.world.collisionAt) {
      const x0 = x - 5, y0 = y - 4, x1 = x + 5, y1 = y - 0.5;
      for (let ty = Math.floor(y0 / T); ty <= Math.floor(y1 / T); ty++) {
        for (let tx = Math.floor(x0 / T); tx <= Math.floor(x1 / T); tx++) {
          if (tileDaPista(tx, ty)) continue;
          const a = Math.max(x0, tx * T), b = Math.max(y0, ty * T);
          const c = Math.min(x1, (tx + 1) * T), d = Math.min(y1, (ty + 1) * T);
          if (c > a && d > b && sc.world.collisionAt(a, b, c - a, d - b)) return true;
        }
      }
    }
    return false;
  }
  // instala uma vez por cena: com o jogador no skate, a colisão é a de cima (o portão das quadras continua por fora)
  function instalaColisaoSkate(game) {
    const sc = game.scene;
    if (!sc || sc._skateColisao) return;
    const orig = sc.actorHits;
    sc._skateColisao = true;
    sc.actorHits = function (a, x, y) {
      if (P.sk && a === game.player) return skateBate(this, x, y);
      return typeof orig === 'function' ? orig.call(this, a, x, y) : this.hits(x, y);
    };
  }

  // o botão "Andar de skate" (aparece com o skate nos braços; também no celular)
  let botaoSkate = null;
  function botao(game) {
    if (botaoSkate || typeof document === 'undefined' || typeof document.createElement !== 'function') return botaoSkate;
    const b = document.createElement('button');
    if (!b || typeof b.addEventListener !== 'function') return null;
    b.type = 'button'; b.id = 'praca-skate-btn'; b.className = 'praca-skate-btn'; b.hidden = true;
    b.innerHTML = '<span class="praca-skate-btn__icone" aria-hidden="true"></span><span>Andar de skate</span><kbd>Espaço</kbd>';
    const para = (ev) => { if (ev && ev.stopPropagation) ev.stopPropagation(); };
    b.addEventListener('pointerdown', para);
    b.addEventListener('click', (ev) => { if (ev && ev.preventDefault) ev.preventDefault(); para(ev); const g = DL.game || game; if (P.carrega && g && !g.locked) montaSkate(g); if (b.blur) b.blur(); });
    const pai = (document.getElementById && document.getElementById('game') && document.getElementById('game').parentNode) || document.body;
    if (pai && pai.appendChild) pai.appendChild(b);
    return (botaoSkate = b);
  }
  function mostraBotao(game, on) {
    const b = on ? botao(game) : botaoSkate;
    if (b && b.hidden === on) b.hidden = !on;
  }

  function montaSkate(game) {
    const pl = game.player;
    if (P.sk || P.spray || pl.sitting) return;
    instalaColisaoSkate(game);
    P.carrega = false;
    mostraBotao(game, false);
    P.sk = { z: 0, vz: 0, vx: 0, vy: 0, chao: true, grind: null, manobra: null, combo: [], pts: 0, caido: 0, ultX: pl.x, ultY: pl.y, t: 0, faisca: 0, sobeKicker: false };
    if (P.shapeJ) { P.shapeJ.on = true; P.shapeJ.cor = '#ffd23f'; }
    pl.vx = pl.vy = 0; pl.pose = null;
    if (DL.sfx) DL.sfx.blip();
    if (!P.dicaSkate) { P.dicaSkate = true; game.toast('Na pista você anda de skate! Setas/WASD remam · Espaço = ollie · no ar, Espaço + direção = flip, varial, shove-it… · E = descer (o skate vai para os braços).', 'ok'); }
  }
  // naPista: desceu dentro da pista (fica com o skate nos braços); fora dela o skate é guardado
  function desceSkate(game, forcado) {
    const pl = game.player, s = P.sk;
    if (!s) return;
    if (!forcado && (!s.chao || s.grind || s.z > 0.5 || game.scene.hits(pl.x, pl.y))) { game.toast('Desça do skate no chão liso, fora das rampas e barras.', 'warn'); return; }
    P.sk = null;
    if (P.shapeJ) P.shapeJ.on = false;
    pl.z = 0; pl.pose = null; pl.vx = pl.vy = 0;
    if (P.skateJ) P.skateJ.ix = null;
    P.carrega = !!P.on && naPistaPx(pl.x, pl.y);
    mostraBotao(game, P.carrega && !game.locked);
    if (!forcado && DL.sfx) DL.sfx.blip();
  }
  function ollie(game) {
    const s = P.sk;
    if (!s || s.caido > 0) return;
    if (s.chao || s.grind) {
      s.chao = false; s.grind = null; s.vz = SK.OLLIE; s.manobra = null;
      if (!s.combo.length) s.combo.push({ n: 'Ollie', p: 25 });
      if (DL.sfx) DL.sfx.blip();
      return;
    }
    if (s.manobra && s.manobra.t > 0) return;
    const k = game.keys || new Set(), v = k.has('up') ? 'up' : k.has('down') ? 'down' : '', h = k.has('left') ? 'left' : k.has('right') ? 'right' : '';
    const m = MANOBRAS_AR[v && h ? v + '-' + h : v || h || 'nada'];
    s.manobra = { n: m.n, t: m.t, gira: !!m.gira };
    s.combo.push({ n: m.n, p: m.p });
  }
  function fimCombo(game, caiu) {
    const s = P.sk;
    if (!s.combo.length) return;
    const nomes = s.combo.map((c) => c.n), pts = Math.round(s.combo.reduce((a, c) => a + c.p, 0) * (s.combo.length > 1 ? 1 + 0.25 * (s.combo.length - 1) : 1));
    s.combo = [];
    if (caiu) { game.toast('Caiu no ' + nomes[nomes.length - 1] + '! Levanta e tenta de novo.', 'warn'); return; }
    if (nomes.length === 1 && nomes[0] === 'Ollie') return;
    s.pts += pts;
    P.manobras = (P.manobras || 0) + 1;
    if (DL.fx) DL.fx.burst(game.player.x, game.player.y, 10, 'spark');
    game.toast(nomes.join(' + ') + '! +' + pts + ' (sessão: ' + s.pts + ')', 'ok');
  }
  function aterrissa(game) {
    const s = P.sk;
    s.chao = true; s.vz = 0;
    if (s.manobra && s.manobra.t > 0) {
      s.caido = 0.9; s.manobra = null; s.vx *= 0.2; s.vy *= 0.2;
      fimCombo(game, true);
      return;
    }
    s.manobra = null;
    fimCombo(game, false);
  }
  // anda dx, dy em passinhos (as barras são finas) com a colisão do skate; quica de leve no que bateu
  function skateAnda(sc, pl, s, dx, dy) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 1.5));
    for (let i = 0; i < n; i++) {
      if (dx) { const x = pl.x + dx / n; if (!sc.actorHits(pl, x, pl.y)) pl.x = x; else { s.vx *= -0.25; dx = 0; } }
      if (dy) { const y = pl.y + dy / n; if (!sc.actorHits(pl, pl.x, y)) pl.y = y; else { s.vy *= -0.25; dy = 0; } }
    }
  }
  // fora do skate: sobe sozinho ao pisar na pista; com o skate nos braços, sair da pista guarda o skate
  function vigiaPista(game) {
    const pl = game.player, dentro = naPistaPx(pl.x, pl.y);
    if (P.carrega && !dentro) { P.carrega = false; if (!P.avisoGuardou) { P.avisoGuardou = true; game.toast('Skate guardado. Volte para a pista para andar de novo.', 'ok'); } }
    // entrou na pista: o skate vem para a mão (monta com Espaço ou o botão)
    if (dentro && !P.carrega && !game.locked && !P.spray && !P.bola && !game.fade) {
      P.carrega = true;
      if (!P.dicaCarrega) { P.dicaCarrega = true; game.toast('Você pegou o skate! Espaço (ou o botão) para andar · E desce · sair da pista guarda o skate.', 'ok'); }
    }
    mostraBotao(game, !!P.carrega && !game.locked && !pl.sitting);
  }
  function atualizaSkate(game, dt) {
    const s = P.sk, pl = game.player, sc = game.scene;
    if (!s) { vigiaPista(game); return; }
    if (P.skateJ) { P.skateJ.ix = pl.x; P.skateJ.iy = pl.y; }
    if (game.locked) { desceSkate(game, true); return; }
    s.t += dt;
    // a direção que o jogador apertou: o motor partiu de v = 0 neste quadro, então v / (SPEED·k) = a entrada
    const kv = 1 - Math.exp(-dt * 14);
    let ix = pl.vx / (74 * kv), iy = pl.vy / (74 * kv);
    const il = Math.hypot(ix, iy);
    if (il > 1) { ix /= il; iy /= il; }
    if (!(il > 0.15)) ix = iy = 0;
    // desfaz o passo a pé do motor (quem anda é o skate) e não deixa contar passos/poeira
    pl.x = s.ultX; pl.y = s.ultY; pl.vx = pl.vy = 0; pl.dist = game._stepMark || 0;
    if (s.caido > 0) { s.caido -= dt; ix = iy = 0; }
    if (s.manobra) s.manobra.t -= dt;

    // velocidade: no chão rema para onde aponta e desliza; no ar quase não muda
    const vira = 1 - Math.exp(-dt * (s.chao ? SK.VIRA : 0.4));
    if (ix || iy) { s.vx += (ix * SK.VMAX - s.vx) * vira; s.vy += (iy * SK.VMAX - s.vy) * vira; }
    else if (s.chao) { const f = Math.exp(-dt * (s.caido > 0 ? 6 : SK.ATRITO)); s.vx *= f; s.vy *= f; }
    if (s.chao && !s.grind) {
      // a gravidade puxa rampa abaixo
      const h0 = pisoRampa(pl.x, pl.y - 2);
      if (h0 > 0 && h0 < 99) {
        const h = (x) => { const v = pisoRampa(x, pl.y - 2); return v >= 99 ? h0 + 4.5 : v; };
        const gx = clamp((h(pl.x + 1.5) - h(pl.x - 1.5)) / 3, -3, 3);
        s.vx -= SK.RAMPA * gx * dt;
      }
    }
    const v = Math.hypot(s.vx, s.vy);
    if (v > SK.VTETO) { s.vx *= SK.VTETO / v; s.vy *= SK.VTETO / v; }

    if (s.grind) {
      const g = s.grind;
      if (g.eixo === 'x') { pl.x += s.vx * dt; pl.y = (g.y0 + g.y1) / 2 + 2; s.vy = 0; } else { pl.y += s.vy * dt; pl.x = (g.x0 + g.x1) / 2; s.vx = 0; }
      s.vx *= Math.exp(-dt * 0.3); s.vy *= Math.exp(-dt * 0.3);
      s.z = g.h;
      s.combo[s.combo.length - 1].p += 70 * dt;
      s.faisca -= dt;
      if (s.faisca <= 0 && DL.fx) { s.faisca = 0.05; DL.fx.spawn(pl.x, pl.y - 2, g.h, { vx: (Math.random() - 0.5) * 20, vy: (Math.random() - 0.5) * 8, vz: 8 + Math.random() * 10, g: 60, life: 0.35, color: Math.random() < 0.5 ? '#ffd27a' : '#fff3c4', size: 1 }); }
      const fora = g.eixo === 'x' ? pl.x < g.x0 - 3 || pl.x > g.x1 + 3 : pl.y < g.y0 - 1 || pl.y > g.y1 + 5;
      if (fora || Math.hypot(s.vx, s.vy) < 15) { s.grind = null; s.chao = false; s.vz = 25; }
    } else {
      const noKicker = s.chao && noRet(RAMPA_KICKER, pl.x, pl.y - 2) && perfilKicker(pl.x) > 2;
      skateAnda(sc, pl, s, s.vx * dt, s.vy * dt);
      const chao = Math.max(pisoRampa(pl.x, pl.y - 2) % 99, pisoGrind(pl.x, pl.y - 2));
      if (s.chao) {
        const naQP = noRet(RAMPA_QP, pl.x, pl.y - 2), d = QP.pe * T - pl.x;
        if (naQP && d > 19 && s.vx < -30) {
          // o lip do quarter: sai voando para cima e volta de fakie
          s.chao = false; s.z = Math.max(s.z, chao); s.vz = clamp(-s.vx * 1.1, 80, 160); s.vx = 0; s.vy *= 0.5;
          s.combo.push({ n: 'Air no quarter', p: 60 });
        } else if (chao < s.z - 3) {
          s.chao = false; s.vz = 0;
          // saiu pela ponta do kicker: voa para a frente
          if (noKicker && s.vx > 40) { s.vz = clamp(s.vx * 0.75, 55, 120); s.combo.push({ n: 'Air no kicker', p: 50 }); }
        } else s.z = chao;
      }
      if (!s.chao) {
        const z0 = s.z;
        s.vz -= SK.G * dt; s.z += s.vz * dt;
        // pega a barra descendo em cima dela
        if (s.vz < 0) for (const g of GRINDS) {
          const cx = pl.x, cy = pl.y - 2;
          const perto = g.eixo === 'x' ? cx > g.x0 && cx < g.x1 && Math.abs(cy - (g.y0 + g.y1) / 2) < 5 : cy > g.y0 && cy < g.y1 && Math.abs(cx - (g.x0 + g.x1) / 2) < 6;
          if (perto && z0 >= g.h - 1 && s.z <= g.h + 2) {
            s.grind = g; s.z = g.h; s.vz = 0;
            if (s.manobra && s.manobra.t > 0) s.manobra = null;
            const ao = g.eixo === 'x' ? s.vx : s.vy, sinal = ao ? Math.sign(ao) : (g.eixo === 'x' ? (pl.dir === 'left' ? -1 : 1) : (pl.dir === 'up' ? -1 : 1));
            const vel = Math.max(45, Math.abs(ao)) * sinal;
            if (g.eixo === 'x') s.vx = vel; else s.vy = vel;
            s.combo.push({ n: g.n, p: 40 });
            break;
          }
        }
        if (!s.grind && s.z <= chao) { s.z = chao; aterrissa(game); }
      }
    }
    s.ultX = pl.x; s.ultY = pl.y;
    // rolou para fora da pista: o skate é guardado
    if (s.chao && !s.grind && !naPistaPx(pl.x, pl.y)) { desceSkate(game, true); return; }

    // o boneco em cima do shape
    const vel = Math.hypot(s.vx, s.vy);
    if (vel > 6 && s.caido <= 0) pl.dir = DL.dirOf(s.vx, s.vy);
    pl.moving = false;
    pl.z = s.caido > 0 ? s.z : s.z + 2.5;
    pl.pose = s.caido > 0 ? 'sitB' : s.grind ? 'reach' : !s.chao ? 'wave' : null;
    const sh = P.shapeJ;
    if (sh) {
      const bx = s.caido > 0 ? pl.x + 7 : pl.x, by = pl.y;
      sh.on = true; sh.bx = bx; sh.by = by; sh.bz = s.z; sh.cor = '#ffd23f';
      const eixo = Math.abs(s.vy) > Math.abs(s.vx) ? 'y' : 'x';
      const m = s.manobra && s.manobra.t > 0 ? s.manobra : null;
      sh.eixo = m && m.gira ? (Math.floor(s.t * 12) % 2 ? 'x' : 'y') : eixo;
      sh.flip = !!m && Math.floor(s.t * 16) % 2 === 1;
      sh.isoRect = [bx - 6, by - 3, bx + 6, by + 3];
      sh.host = null;
      if (s.z > 0.3) for (const o of P.obst) { const r = o.isoRect; if (bx > r[0] - 4 && bx < r[2] + 4 && by > r[1] - 3 && by < r[3] + 3) { sh.host = o; break; } }
    }
  }
  // o skate nos braços (em pé, encostado no corpo, do lado da mão)
  function desenhaCarrega(g, game) {
    const pl = game && game.player;
    if (P.carrega && pl && !pl.sitting && !pl.anim && !game.locked) skateNosBracos(g, pl);
    // os amigos online com o skate nos braços
    const sc = game && game.scene;
    if (sc && sc.remoteActors) for (const a of sc.remoteActors) if (a && a.skate && a.skate.m === 'carrega' && !a.hidden) skateNosBracos(g, a);
  }
  function skateNosBracos(g, pl) {
    const X = Math.round(pl.x - pl.y), Y = Math.round((pl.x + pl.y) / 2 - (pl.z || 0));
    const lado = pl.dir === 'left' ? -1 : 1, x = X + (pl.dir === 'up' || pl.dir === 'down' ? 5 : lado * 5) - 2, y = Y - 17;
    R(g, x - 1, y - 1, 6, 15, '#14141a');                    // contorno
    R(g, x, y, 4, 13, '#1c1c22'); R(g, x + 1, y + 1, 2, 11, '#2a2a33'); // a lixa
    R(g, x, y + 2, 4, 1, '#ffd23f'); R(g, x, y + 10, 4, 1, '#ffd23f'); // a pintura do shape
    R(g, x - 1, y + 2, 1, 2, '#efe8d6'); R(g, x + 4, y + 2, 1, 2, '#efe8d6'); // rodas
    R(g, x - 1, y + 9, 1, 2, '#efe8d6'); R(g, x + 4, y + 9, 1, 2, '#efe8d6');
  }
  // o skate dos amigos online (actor.skate vem da rede: { m, z, eixo, flip, pose }; contrato na nota
  // "academia-arquibancada-divisao"): um shape do pool debaixo do pé de cada um, com profundidade
  function atualizaRemotos(game) {
    const sc = game.scene, livres = (P.shapesR || []).slice();
    for (const sh of livres) sh.on = false;
    const lista = (sc && sc.remoteActors) || [];
    for (const a of lista) {
      if (!a) continue;
      const k = a.skate;
      if (k && k.m === 'skate') {
        const z = Number.isFinite(k.z) ? clamp(k.z, 0, 80) : 0;
        a.z = k.pose === 'sitB' ? z : z + 2.5; a.pose = k.pose || null; a.moving = false; a._skateRemoto = true;
        const sh = livres.shift();
        if (sh && !a.hidden) {
          const bx = k.pose === 'sitB' ? a.x + 7 : a.x, by = a.y;
          sh.on = true; sh.bx = bx; sh.by = by; sh.bz = z; sh.cor = '#ffd23f'; sh.eixo = k.eixo === 'y' ? 'y' : 'x'; sh.flip = !!k.flip;
          sh.isoRect = [bx - 6, by - 3, bx + 6, by + 3]; sh.host = null;
          if (z > 0.3) for (const o of P.obst) { const r = o.isoRect; if (bx > r[0] - 4 && bx < r[2] + 4 && by > r[1] - 3 && by < r[3] + 3) { sh.host = o; break; } }
        }
      } else if (a._skateRemoto) { a._skateRemoto = false; a.z = 0; a.pose = null; }
    }
  }
  // o estado público do skate local (o online manda isso no payload de posição)
  function skatePublico() {
    if (!P.on) return null;
    const s = P.sk;
    if (s) {
      const sh = P.shapeJ;
      return { m: 'skate', z: Math.round(s.z * 2) / 2, eixo: sh && sh.eixo === 'y' ? 'y' : 'x', flip: !!(sh && sh.flip), pose: s.caido > 0 ? 'sitB' : s.grind ? 'reach' : !s.chao ? 'wave' : null };
    }
    return P.carrega ? { m: 'carrega', z: 0, eixo: 'x', flip: false, pose: null } : null;
  }
  DL.PracaSkate = { publico: skatePublico };
  function teclaSkate(game, ev) {
    if (game.locked || !P.on) return false;
    if (P.carrega && ev.code === 'Space' && !game.player.sitting) { if (!ev.repeat) montaSkate(game); ev.preventDefault(); return true; }
    if (!P.sk) return false;
    if (ev.code === 'Space') { if (!ev.repeat) ollie(game); ev.preventDefault(); return true; }
    if (ev.code === 'KeyE' && !ev.repeat) { desceSkate(game, false); ev.preventDefault(); return true; }
    return false;
  }

  function saiPraca(game) {
    if (!P.on) return;
    const pl = game && game.player;
    if (P.sk && game) desceSkate(game, true);
    P.carrega = false; mostraBotao(game, false);
    if (DL.PracaAcademia) DL.PracaAcademia.sai();
    if (P.ride || P.spray) { if (pl) { pl.z = 0; pl.pose = null; } if (game) game.locked = false; }
    P.ride = null; P.spray = null; P.bola = null; P.on = false;
    if (DL.PracaAtleticas) DL.PracaAtleticas.sai();
  }

  function prepara() {
    if (PRONTO) return PRONTO;
    PRONTO = { imgN: muroNorte((MURO_N.x1 - MURO_N.x0) * T), imgO: muroOeste((MURO_O.y1 - MURO_O.y0) * T), cesta: { N: fazCesta('N'), S: fazCesta('S') }, gol: { N: fazGol('N'), S: fazGol('S') }, cerca: {}, canteiro: {}, lixeira: {}, spr: {} };
    CERCAS.forEach((c, i) => { PRONTO.cerca['PRACA-CERCA-' + i] = fazCerca(c); });
    CANTEIROS.forEach((c, i) => { PRONTO.canteiro['PRACA-CANTEIRO-' + i] = fazCanteiro(c); });
    Object.assign(PRONTO.spr, {
      'PRACA-REDE': fazRedeVolei(), 'PRACA-PINGUE': fazPingue(),
      'PRACA-QP': fazQuarter(), 'PRACA-FUNBOX': fazFunbox(), 'PRACA-CORRIMAO': fazCorrimao(),
      'PRACA-LEDGE-1': fazLedge(LEDGES['PRACA-LEDGE-1']), 'PRACA-LEDGE-2': fazLedge(LEDGES['PRACA-LEDGE-2']),
      'PRACA-LETREIRO': fazLetreiro(), 'PRACA-BICICLETAS': fazBicicletas(), 'PRACA-BEBEDOURO': fazBebedouro(), 'PRACA-SOM': fazSom(),
      'PRACA-MESA-A': fazPiquenique(14 + CVX, 32 + CVY), 'PRACA-MESA-B': fazPiquenique(17 + CVX, 32 + CVY),
    });
    return PRONTO;
  }

  /* ------------------------------------------------------------------ */
  /* A sala                                                              */
  /* ------------------------------------------------------------------ */
  const $ = (id) => (typeof document !== 'undefined' && document.getElementById ? document.getElementById(id) : null);
  const st = { t: 0, sentados: [], grupos: [] };
  const ARVORES = {};
  let BANCO = null, missaoAntes = null, CHAO_PREVIA = null;
  const items = [];
  itens(items);

  // o chão: os detalhes da praça e as poças de luz (somadas, ficam "pintadas" no chão)
  function pintaTudo(c) {
    const g = c.getContext('2d');
    pintaChao(g, at);
    g.globalCompositeOperation = 'lighter';
    const poca = (x, y, r, rgb, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
    for (const e of items) if (e.luz) poca((e.tx + 0.5) * T, (e.ty + 0.5) * T, 62, '255,196,120', 0.2);
    pocas(poca);
    g.globalCompositeOperation = 'source-over';
  }
  function missao(texto, passo) {
    const box = $('mission'), p = box && box.querySelector('p'), passos = $('missionSteps');
    if (!p) return;
    if (texto == null) { if (missaoAntes != null) { p.textContent = missaoAntes; if (passos) passos.innerHTML = ''; } missaoAntes = null; return; }
    if (missaoAntes == null) missaoAntes = p.textContent;
    p.textContent = texto;
    if (passos) passos.innerHTML = '<li>' + passo + '</li>';
    if (box.classList) box.classList.remove('is-done');
  }

  DL.registerMap({
    id: 'praca',
    name: 'Praça Jovem',
    tiles: ROWS,
    items,
    spawn: SPAWN,
    spawnDir: 'left',
    rooms: [],
    solidTiles: SOLIDOS,
    portals: PORTAIS.map((p) => Object.assign({}, p)),
    camera: { tilesWide: 26, minTilesHigh: 11, noBase: true, pixelH: 360, minS: 1 },

    enter(game) {
      const sc = game.scene, w = game.world;
      prepara();
      Object.assign(st, { t: 0, sentados: [], grupos: [] });
      pintaTudo(sc.floor);
      for (const e of w.items) {
        if (e.kind === 'praca-arvore') e.img = ARVORES[e.raio + ':' + e.tx] || (ARVORES[e.raio + ':' + e.tx] = daNoite(DL.Pecas.arvore(e.tx * 3 + e.ty, e.raio), 0.5));
        else if (e.kind === 'praca-banco') e.img = BANCO || (BANCO = fazBanco());
      }
      // skatistas, basquete, vôlei, society, pingue-pongue, grafiteiros e quem está sentado
      entraPraca(game, st);
      const saida = w.byId['SAIDA-PRACA'];
      if (saida) { saida.ix = (21.7 + FX) * T; saida.iy = (22.5 + FY) * T; }
      missao('Praça Jovem: quadras, pista de skate, muro de grafite, convivência e a Arena das Atléticas.', 'Para voltar à rua, passe por baixo do letreiro (ou E nele)');
      const pl = game.player;
      if (pl) { pl.dir = 'left'; sc.cam.x = pl.x; sc.cam.y = pl.y; }
      if (DL.Streetball) DL.Streetball.enter(game);
      if (DL.QuadraVolei) DL.QuadraVolei.enter(game);
      if (DL.QuadraFutebol) DL.QuadraFutebol.enter(game);
      if (DL.FutebolPraca) DL.FutebolPraca.enter(game);
    },

    update(game, dt) {
      st.t += dt;
      const t = st.t;
      for (const s of st.sentados) {
        s.a.tick(dt);
        s.a.pose = Math.floor(t * 1.4 + s.s.x) % 5 === 0 ? 'sitT' : 'sitR';
      }
      for (const gr of st.grupos) {
        gr.t -= dt;
        if (gr.t <= 0) {
          gr.fala = (gr.fala + 1) % gr.membros.length;
          gr.t = 2.2 + Math.random() * 3;
          gr.pausa = Math.random() < 0.2;
        }
        gr.membros.forEach((a, k) => {
          a.tick(dt);
          a.pose = !gr.pausa && k === gr.fala && Math.floor(t * 5 + k) % 2 === 0 ? 'talk' : null;
        });
      }
      atualizaPraca(game, dt);
      if (DL.Streetball) DL.Streetball.update(game, dt);
      if (DL.QuadraVolei) DL.QuadraVolei.update(game, dt);
      if (DL.QuadraFutebol) DL.QuadraFutebol.update(game, dt);
      if (DL.FutebolPraca) DL.FutebolPraca.update(game, dt);
    },

    key(game, ev) {
      if (teclaSkate(game, ev)) return true;
      return !!(DL.Streetball && DL.Streetball.key(ev)) || !!(DL.QuadraVolei && DL.QuadraVolei.key(ev)) || !!(DL.QuadraFutebol && DL.QuadraFutebol.key(ev)) || !!(DL.FutebolPraca && DL.FutebolPraca.key(ev));
    },

    overlay(g, sc) {
      K.isoT(g, sc);
      // o lanche na mão de quem está sentado comendo
      for (const s of st.sentados) {
        if (!s.s.lanche) continue;
        const a = s.a, px = a.x - a.y, py = (a.x + a.y) / 2 - (a.z || 0), lift = Math.max(0, Math.sin(st.t * 4.5 + a.x));
        const hx = Math.round(px + (a.dir === 'left' ? -5 : 4) * (1 - lift * 0.6)), hy = Math.round(py - 12 - lift * 7);
        if (s.s.lanche === 'acai') { R(g, hx, hy - 3, 3, 5, '#7c3aed'); R(g, hx + 1, hy - 5, 1, 2, '#ffffff'); }
        else { R(g, hx - 1, hy - 1, 4, 3, '#e8c477'); R(g, hx, hy, 2, 1, '#b96d32'); }
      }
      // "..." em cima de quem conversa
      const branco = 'rgba(255,255,255,0.88)';
      for (const gr of st.grupos) {
        if (gr.pausa || !gr.membros[gr.fala]) continue;
        const a = gr.membros[gr.fala], X = Math.round(a.x - a.y), Y = Math.round((a.x + a.y) / 2) - 38;
        R(g, X - 5, Y - 4, 11, 6, branco); R(g, X - 1, Y + 2, 2, 1, branco);
        for (let i = 0; i < 3; i++) R(g, X - 3 + i * 3, Y - 2, 1, 1, Math.floor(st.t * 3) % 3 >= i ? '#3b4250' : '#b8bec7');
      }
      porCima(g, sc); // as bolas, o varal de lâmpadas e as latas de spray
      if (DL.PracaAcademia) { K.isoT(g, sc); DL.PracaAcademia.overlay(g, sc); }
      K.isoT(g, sc); desenhaCarrega(g, DL.game);
      if (DL.PracaAtleticas) { K.isoT(g, sc); DL.PracaAtleticas.overlay(g, sc); }
      if (DL.FutebolPraca) DL.FutebolPraca.overlay(g, sc);
      if (DL.Streetball) DL.Streetball.overlay(g, sc);
      if (DL.QuadraVolei) DL.QuadraVolei.overlay(g, sc);
      if (DL.QuadraFutebol) DL.QuadraFutebol.overlay(g, sc);
    },

    useLabel(game, e) {
      if (DL.FutebolPraca && DL.FutebolPraca.emPartida()) return null;
      if (e && e.cesta && DL.Streetball && DL.Streetball.emPartida()) return null;
      if (e && e.id === 'PRACA-CHUTE' && DL.QuadraFutebol && DL.QuadraFutebol.emPartida()) return null;
      if (e && e.id === 'SAIDA-PRACA') return 'Voltar para a rua';
      const r = rotulo(game, e);
      return r === undefined ? null : r;
    },
    use(game, e) {
      if (DL.FutebolPraca && DL.FutebolPraca.emPartida()) return;
      if (e && e.cesta && DL.Streetball && DL.Streetball.emPartida()) return;
      if (e && e.id === 'PRACA-CHUTE' && DL.QuadraFutebol && DL.QuadraFutebol.emPartida()) return;
      if (e && e.id === 'SAIDA-PRACA') { game.goTo('rua'); return; }
      usa(game, e);
    },

    leave(game) {
      if (DL.FutebolPraca) DL.FutebolPraca.leave(game);
      if (DL.Streetball) DL.Streetball.leave(game);
      if (DL.QuadraVolei) DL.QuadraVolei.leave(game);
      if (DL.QuadraFutebol) DL.QuadraFutebol.leave(game);
      saiPraca(game);
      missao(null);
    },
  });

  const TEX_MURO = {};
  // os desenhos que a fachada da rua (maps/rua-praca.js) também usa
  DL.Praca = {
    PRACA, W, H, ROWS, at, PORTAIS, SPAWN, LETREIRO, estado: P,
    arte: {
      kit: KIT_PROPRIO,
      // um muro de grafite (lado 'N' ou 'O') do tamanho do bloco b, sem as marcas dos jogadores
      muro: (b, lado) => fazMuro(b, lado, [], lado === 'N' ? muroNorte((b.x1 - b.x0) * T) : muroOeste((b.y1 - b.y0) * T)),
      // a imagem plana do grafite dos muros da sala (a mesma da praça), para o Streetball 3D.
      // N: x = 0 fica em MURO_N.x0 e anda para o leste. O: x = 0 fica no fim sul (MURO_O.y1) e anda para o norte.
      muroTextura(lado) {
        const k = lado === 'N' ? 'N' : 'O';
        if (!TEX_MURO[k]) TEX_MURO[k] = k === 'N' ? muroNorte((MURO_N.x1 - MURO_N.x0) * T) : muroOeste((MURO_O.y1 - MURO_O.y0) * T);
        return TEX_MURO[k];
      },
      MURO_N, MURO_O,
      cerca: fazCerca, canteiro: fazCanteiro, letreiro: fazLetreiro, desenha, desenhaLetreiro, desenhaLampiao, desenhaRefletor, desenhaMastro,
      // a prévia da fachada: o chão da sala inteiro (cores, linhas das quadras e a pista), feito uma vez
      chao() {
        if (CHAO_PREVIA) return CHAO_PREVIA;
        const c = DL.mk(W * T, H * T), g = c.getContext('2d');
        for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) R(g, tx * T, ty * T, T, T, CHAO[ROWS[ty][tx]] || CHAO['ρ']);
        pintaChao(g, at);
        return (CHAO_PREVIA = c);
      },
      // o sprite de um objeto da sala (o mesmo que entra no mapa); { c, X0, Y0 } ou uma imagem em pé
      sprite(e) {
        const Pr = prepara();
        if (e.kind === 'praca-cesta') return Pr.cesta[e.fim];
        if (e.kind === 'praca-gol') return Pr.gol[e.fim];
        if (e.kind === 'praca-cerca') return Pr.cerca[e.id];
        if (e.kind === 'praca-lixeira') return Pr.lixeira[e.cor] || (Pr.lixeira[e.cor] = fazLixeira(e.cor));
        return (e.id && Pr.spr[e.id]) || null;
      },
    },
    // os blocos da sala e o quanto cada um andou em relação ao desenho antigo (que é o tamanho da fachada)
    ZONAS: { OV, OC, PX, PY, CVX, CVY, FX, FY, CERCA_X },
    ARENA, SEBE,
  };
})();
