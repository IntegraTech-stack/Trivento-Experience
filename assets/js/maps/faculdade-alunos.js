/* Venti Experience — Parte 2: os alunos da Faculdade Serra Dourada (bots).
     estudando    sentados nas mesas e nas bancadas: escrevem / digitam, param, voltam a escrever
     conversando  em grupinhos (em pé ou sentados nas poltronas, puffs e bancos): um fala de cada vez,
                  com o "..." em cima de quem está falando
     andando      entram e saem das salas e da faculdade: a porta abre, o aluno some lá dentro, depois
                  de um tempo sai de novo e faz o caminho de volta (param se o jogador estiver na frente)
     mochila      nas costas de quem anda ou conversa em pé; no chão, ao lado de quem está sentado

   Cada aluno é um DL.Actor (o motor já desenha, ordena e esconde atrás das paredes). O quadro de quem
   está sentado já traz o assento (a cadeira/poltrona do mapa sai da lista de desenho e é desenhada junto
   com o aluno), assim os dois nunca brigam na ordem de desenho.

   faculdade.js chama:  DL.FacAlunos.iniciar(game, cena)   no enter() de cada mapa
                        ('faculdade', 'sala1', 'sala2', 'sala3', 'sala3citologia', 'sala4', 'sala4Aula', 'sala5',
                         'sala6Aula', 'sala7', 'sala8Aula', 'sala9')
                        DL.FacAlunos.atualizar(game, dt)    no update()
                        DL.FacAlunos.desenharFalas(g, sc)   no overlay()
                        DL.FacAlunos.perto()                quem pode abrir uma porta (para animarPortas) */
(function () {
  'use strict';
  const DL = window.DL, T = DL.T, R = DL.R, shade = DL.shade, hash = DL.hash;
  const CH = DL.CHAR, AX = CH.AX, AY = CH.AY, FW = CH.FW, FH = CH.FH;
  const IX = (x, y) => x - y, IY = (x, y, z) => (x + y) / 2 - (z || 0);
  const rnd = (a, b) => a + Math.random() * (b - a);

  /* ------------------------------------------------------------------ */
  /* Roupas e mochilas: cada aluno com a sua                             */
  /* ------------------------------------------------------------------ */
  const PELE = ['#f2c8a0', '#e0ac7e', '#c68a5c', '#a86b42', '#7d4a2b', '#f5d3b3'];
  const CABELO = ['#1d1612', '#2a1c16', '#4a2f1d', '#7a4e2a', '#b8864a', '#121014', '#5b3a29'];
  const ESTILO = ['short', 'bun', 'long', 'cap', 'curly', 'buzz', 'ponytail', 'afro', 'bob'];
  const CAMISA = ['#3a6ea5', '#c4553c', '#2fa65e', '#e8c15a', '#6f8f7c', '#8e5cc4', '#e6e7e8', '#1f7f96', '#d27a3a', '#3b4250', '#b8322b', '#f0a5b8'];
  const CALCA = ['#232a36', '#3a4a6a', '#2d3e5c', '#4b4b4b', '#6b5a45', '#1d1f24', '#5a6a7a'];
  const TENIS = ['#eceff3', '#1d1f24', '#c4553c', '#3a6ea5', '#d9c9a5'];
  const MOCHILA = ['#2d3e5c', '#c4553c', '#2f6a4a', '#1d1f24', '#8e5cc4', '#e8a33a', '#3a6ea5', '#7a4e2a'];
  // (o mesmo aluno n sempre com o MESMO objeto de visual: assim a folha de sprites dele é feita uma vez só)
  const VISUAIS = new Map();
  function visual(i) {
    if (VISUAIS.has(i)) return VISUAIS.get(i);
    const v = fazVisual(i);
    VISUAIS.set(i, v);
    return v;
  }
  // Funcionários e professores: cargo/fala aparecem na interação e fala usa uma chave de FALAS.
  const ROSA = '#e75480';
  const FUNCIONARIOS = {
    // Thamires (Atendimento) e Alexandre (TI), data/equipe.js: na mesa redonda branca da coordenação. O cabelo e os
    // óculos deles são desenhados à parte (look.cabelo, veja CABELOS logo abaixo): os do motor tampavam os olhos.
    90: { cargo: 'a atendente', fala: 'coordena', skin: '#f3cbaa', hair: '#d6a85e', hairStyle: 'long', cabelo: 'thamires', shirt: ROSA, pants: '#232a36', shoes: '#1d1f24', body: 'f', glasses: false, earrings: true, badge: '#fe0178', lanyard: '#fe0178' },
    91: { cargo: 'o técnico de TI', fala: 'coordena', skin: '#d9a27c', hair: '#141113', hairStyle: 'curly', cabelo: 'alexandre', shirt: ROSA, pants: '#3b3f47', shoes: '#1d1f24', body: 'm', glasses: false, badge: '#2f6fd6', lanyard: '#2f6fd6' },
    // o diretor (Orlando Gama, data/equipe.js): pele e cabelo no tom da foto, óculos de armação escura, camisa clara.
    // (o mesmo visual vale para o NPC na sala e para o quadro "NO JOGO" do crachá, ui/credencial.js)
    93: { cargo: 'o diretor', fala: 'diretor', skin: '#d39b77', hair: '#3a2417', hairStyle: 'short', shirt: '#eef2f6', pants: '#2d3442', shoes: '#1d1f24', body: 'm', glasses: true, glassesColor: '#15171c', gordinho: true },
    94: { cargo: 'a professora', fala: 'professor', skin: '#a86b42', hair: '#211613', hairStyle: 'curly', hat: 'headscarf', capColor: '#e75480', shirt: '#f5f6f2', pants: '#515b64', shoes: '#eceff3', body: 'f' },
    95: { cargo: 'o professor', fala: 'professor', skin: '#b97750', hair: '#29221d', hairStyle: 'short', shirt: '#285a80', pants: '#41434a', shoes: '#202328', body: 'm', glasses: true, glassesColor: '#dce7ef', badge: '#1f7f96', lanyard: '#1f7f96' },
    96: { cargo: 'a funcionária', fala: 'coordena', skin: '#f5d3b3', hair: '#121014', hairStyle: 'long', shirt: '#858b90', pants: '#1d1f24', shoes: '#1d1f24', body: 'f', glasses: true, glassesColor: '#30343a' },
    97: { cargo: 'o professor de Citologia Clínica', fala: 'professor', skin: '#8f5438', hair: '#1b100b', hairStyle: 'short', shirt: '#f5f6f2', pants: '#515b64', shoes: '#eceff3', body: 'm', glasses: false, badge: '#1f7f96', lanyard: '#1f7f96' },
    98: { cargo: 'a professora do laboratório', fala: 'professor', skin: '#8f5438', hair: '#1b100b', hairStyle: 'afro', shirt: '#f5f6f2', pants: '#515b64', shoes: '#eceff3', body: 'f', glasses: false },
    99: { cargo: 'o professor da Sala 4', fala: 'professor', skin: '#70462f', hair: '#15120f', hairStyle: 'short', shirt: '#f5f6f2', pants: '#515b64', shoes: '#eceff3', body: 'm', glasses: true },
    110: { cargo: 'a professora da Sala 6', fala: 'professor', skin: '#b97750', hair: '#241713', hairStyle: 'curly', shirt: '#f5f6f2', pants: '#515b64', shoes: '#eceff3', body: 'f', glasses: false },
    111: { cargo: 'o professor da Sala 8', fala: 'professor', skin: '#c68a5c', hair: '#2a1c16', hairStyle: 'short', shirt: '#f5f6f2', pants: '#515b64', shoes: '#eceff3', body: 'm', glasses: false },
    112: { cargo: 'o professor de Anatomia Veterinária', fala: 'professorVeterinaria', skin: '#8f5438', hair: '#1b100b', hairStyle: 'short', shirt: '#354d59', pants: '#515b64', shoes: '#eceff3', body: 'm', glasses: true, jaleco: true },
    113: { cargo: 'o professor de Educação Física', fala: 'professorEducacaoFisica', skin: '#b97750', hair: '#2a1c16', hairStyle: 'short', shirt: '#2f6d8b', pants: '#273746', shoes: '#eceff3', body: 'm', glasses: false },
    114: { cargo: 'a professora de Agronomia', fala: 'professorAgronomia', skin: '#f0c7a2', hair: '#8a5a32', hairStyle: 'curly', shirt: '#607f3d', pants: '#41434a', shoes: '#eceff3', body: 'f', glasses: false },
    115: { cargo: 'o professor de Arquitetura', fala: 'professorArquitetura', skin: '#70462f', hair: '#15120f', hairStyle: 'short', shirt: '#805347', pants: '#3b4250', shoes: '#eceff3', body: 'm', glasses: true },
    116: { cargo: 'a professora de Anatomia Humana', fala: 'professorAnatomiaHumana', skin: '#f0c7a2', hair: '#241713', hairStyle: 'bun', shirt: '#354d59', pants: '#515b64', shoes: '#eceff3', body: 'f', glasses: true, jaleco: true },
  };
  function fazVisual(i) {
    if (FUNCIONARIOS[i]) return FUNCIONARIOS[i];
    const h = (k) => hash(i * 37 + k * 11 + 5), pick = (a, k) => a[Math.floor(h(k) * a.length)];
    const body = h(8) < 0.5 ? 'f' : 'm';
    return {
      skin: pick(PELE, 1), hair: pick(CABELO, 2), hairStyle: pick(ESTILO, 3), cap: pick(CAMISA, 7),
      shirt: pick(CAMISA, 4), pants: pick(CALCA, 5), shoes: pick(TENIS, 6),
      body, glasses: h(9) < 0.22, earrings: body === 'f' && h(10) < 0.3,
    };
  }
  const CONTORNO = DL.charOutline ? DL.charOutline() : '#14161c';

  /* ------------------------------------------------------------------ */
  /* Cabelos sob medida (look.cabelo): sem mexer no motor                */
  /* ------------------------------------------------------------------ */
  /* O motor desenha o boneco SEM cabelo (hairStyle 'nenhum') e aqui entra o cabelo por cima, com o mesmo
     contorno de 1 pixel: o contorno só vai onde ainda é vazio em volta do cabelo novo. Vale para a folha
     (DL.makeSheet: em pé e andando; o crachá usa ela) e para os quadros avulsos (DL.charFrame: sentado).
     A cabeça fica em (hx, hy): hx = AX (+1 em 'sitL' de costas), hy = AY − 23 + bob (bob: −1 no passo, 4 sentado).
     Cada função recebe H(x, y, w, h, cor) relativo à cabeça (a cabeça ocupa x −5..4, y 0..9; os olhos ficam em
     x −3 e 2, linhas 5–6) e desenha também os ÓCULOS: só a armação, com o olho aparecendo dentro da lente. */
  const CABELOS = {
    // Thamires: comprido e liso, passando dos ombros, loiro-mel com a raiz mais escura, repartido no meio;
    // óculos gatinho (a ponta da armação sobe para fora)
    thamires(H, dir) {
      const raiz = '#7b5530', esc = '#ad7c40', med = '#d6a85e', cla = '#f1d08f', K = '#111216';
      if (dir === 'down') {
        H(-4, -2, 8, 1, esc); H(-5, -1, 10, 2, med); H(-5, 1, 4, 1, med); H(1, 1, 4, 1, med);
        H(-5, 2, 2, 1, med); H(3, 2, 2, 1, med); H(-5, 3, 1, 3, esc); H(4, 3, 1, 3, esc);
        H(-1, -2, 2, 1, raiz); H(-1, -1, 1, 3, raiz); H(-2, -1, 1, 1, raiz); H(0, -1, 1, 1, raiz); // a risca do meio, com a raiz
        H(-4, 0, 2, 1, cla); H(2, 0, 2, 1, cla); H(-3, -1, 1, 1, cla);
        // as duas cortinas compridas, passando dos ombros (pontas mais claras)
        for (const x of [-7, 5]) {
          H(x, 1, 2, 13, med); H(x === -7 ? x : x + 1, 3, 1, 11, esc); H(x === -7 ? x + 1 : x, 2, 1, 6, cla);
          H(x === -7 ? x + 1 : x, 14, 1, 1, cla);
        }
        H(-6, 0, 1, 1, med); H(5, 0, 1, 1, med);
        // óculos gatinho: a barra de cima grossa com a ponta subindo para fora, o aro de baixo fininho
        H(-5, 4, 4, 1, K); H(1, 4, 4, 1, K); H(-6, 3, 1, 1, K); H(5, 3, 1, 1, K); H(-5, 5, 1, 1, K); H(4, 5, 1, 1, K);
        H(-1, 5, 2, 1, K); H(-4, 7, 2, 1, '#4a3a40'); H(2, 7, 2, 1, '#4a3a40');
      } else if (dir === 'up') {
        H(-4, -2, 8, 1, esc); H(-6, -1, 12, 1, med); H(-7, 0, 14, 13, med); H(-6, 13, 12, 1, med); H(-5, 14, 3, 1, cla); H(2, 14, 3, 1, cla);
        H(-1, -2, 2, 1, raiz); H(-1, -1, 1, 3, raiz); H(-7, 2, 1, 11, esc); H(6, 2, 1, 11, esc);
        for (const x of [-5, -2, 1, 4]) H(x, 3, 1, 9, esc);
        for (const x of [-4, 2]) H(x, 1, 1, 7, cla);
      } else {
        H(-4, -2, 7, 1, raiz); H(-5, -1, 9, 1, esc); H(-6, 0, 10, 1, med); H(-6, 1, 8, 1, med); H(-6, 2, 5, 1, med);
        H(-2, 0, 3, 1, cla); H(1, 1, 1, 1, cla);
        H(-7, 1, 5, 13, med); H(-6, 14, 3, 1, cla); H(-7, 3, 1, 10, esc); H(-3, 3, 1, 11, esc); H(-5, 2, 1, 9, cla);
        H(1, 4, 4, 1, K); H(5, 3, 1, 1, K); H(4, 5, 1, 1, K); H(2, 7, 2, 1, '#4a3a40'); H(-2, 5, 3, 1, K); // os óculos de lado
      }
    },
    // Alexandre: preto, bem cacheado e volumoso no topo, com as laterais mais curtas
    alexandre(H, dir) {
      const pre = '#141113', med = '#2a2226', cla = '#4a3f44', aro = '#2c2f37';
      const cachos = (pts) => { for (const [x, y] of pts) H(x, y, 1, 1, cla); };
      if (dir === 'down') {
        H(-3, -5, 2, 1, pre); H(1, -5, 3, 1, pre); H(-5, -4, 10, 1, pre); H(-6, -3, 12, 1, pre); H(-7, -2, 14, 3, pre); H(-6, 1, 12, 1, pre);
        H(-5, 2, 2, 1, pre); H(-2, 2, 3, 1, pre); H(2, 2, 2, 1, pre); H(-4, 3, 1, 1, pre); H(0, 3, 1, 1, pre);
        H(-6, 2, 1, 3, pre); H(5, 2, 1, 3, pre);        // as laterais curtas
        H(-7, 1, 1, 1, med); H(6, 1, 1, 1, med); H(-5, 1, 2, 1, med); H(2, 1, 2, 1, med);
        cachos([[-2, -5], [-4, -3], [-1, -4], [2, -4], [4, -3], [-6, -1], [-3, -2], [0, -1], [3, -2], [5, 0], [-5, 0], [-2, 1], [1, 0], [4, 1]]);
        // óculos redondos de armação fina: dois aros com o olho dentro e a ponte no meio
        for (const x of [-5, 1]) { H(x + 1, 4, 2, 1, aro); H(x + 1, 7, 2, 1, aro); H(x, 5, 1, 2, aro); H(x + 3, 5, 1, 2, aro); }
        H(-1, 5, 2, 1, aro);
      } else if (dir === 'up') {
        H(-3, -5, 2, 1, pre); H(1, -5, 3, 1, pre); H(-5, -4, 10, 1, pre); H(-6, -3, 12, 1, pre); H(-7, -2, 14, 4, pre); H(-6, 2, 12, 4, pre); H(-5, 6, 10, 1, med);
        cachos([[-2, -5], [-4, -3], [-1, -4], [2, -4], [4, -3], [-6, -1], [-3, -2], [0, -1], [3, -2], [5, 0], [-5, 1], [-2, 2], [1, 1], [4, 2], [-4, 4], [-1, 4], [2, 4]]);
      } else {
        H(-3, -5, 2, 1, pre); H(1, -5, 2, 1, pre); H(-5, -4, 9, 1, pre); H(-6, -3, 11, 1, pre); H(-7, -2, 13, 3, pre); H(-6, 1, 10, 1, pre);
        H(-6, 2, 4, 4, pre); H(-5, 6, 2, 1, med); H(1, 2, 3, 1, pre); H(3, 3, 1, 1, pre);   // a nuca curta e o cacho caindo na testa
        cachos([[-2, -5], [-4, -3], [-1, -4], [2, -3], [-6, -1], [-3, -2], [0, -1], [3, -1], [-5, 1], [-2, 0], [1, 1], [-5, 3], [-3, 4]]);
        H(2, 4, 2, 1, aro); H(2, 7, 2, 1, aro); H(1, 5, 1, 2, aro); H(4, 5, 1, 2, aro); H(-2, 5, 3, 1, aro); // os óculos de lado
      }
    },
  };
  {
    const quadroBase = DL.charFrame, folhaBase = DL.makeSheet, OUT = CONTORNO;
    const SEM = new WeakMap(), FOLHAS = new WeakMap();
    const careca = (L) => { let s = SEM.get(L); if (!s) { s = Object.assign({}, L, { hairStyle: 'nenhum' }); delete s.cabelo; SEM.set(L, s); } return s; };
    const espelho = (src) => { const c = DL.mk(FW, FH), g = c.getContext('2d'); g.translate(FW, 0); g.scale(-1, 1); g.drawImage(src, 0, 0); return c; };
    function poeCabelo(c, L, dir, pose) {
      const sit = pose.indexOf('sit') === 0, bob = pose === 'pass' || pose === 'danceB' ? -1 : sit ? 4 : 0;
      const hx = AX + (pose === 'sitL' && dir === 'up' ? 1 : 0), hy = AY - 23 + bob;
      const camada = DL.mk(FW, FH), cg = camada.getContext('2d');
      CABELOS[L.cabelo]((x, y, w, h, cor) => R(cg, hx + x, hy + y, w, h, cor), dir);
      const g = c.getContext('2d'), base = g.getImageData(0, 0, FW, FH), cab = cg.getImageData(0, 0, FW, FH), b = base.data, k = cab.data;
      const [or, og, ob] = [1, 3, 5].map((i) => parseInt(OUT.slice(i, i + 2), 16));
      const cheio = (x, y) => x >= 0 && y >= 0 && x < FW && y < FH && k[(y * FW + x) * 4 + 3] > 0;
      for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
        const i = (y * FW + x) * 4;
        if (k[i + 3] > 0) { b[i] = k[i]; b[i + 1] = k[i + 1]; b[i + 2] = k[i + 2]; b[i + 3] = 255; }
        else if (b[i + 3] === 0 && (cheio(x - 1, y) || cheio(x + 1, y) || cheio(x, y - 1) || cheio(x, y + 1))) { b[i] = or; b[i + 1] = og; b[i + 2] = ob; b[i + 3] = 255; }
      }
      g.putImageData(base, 0, 0);
      return c;
    }
    const comCabelo = (L) => !!(L && L.cabelo && CABELOS[L.cabelo]);
    const quadro = (L, dir, pose, closed) => {
      const d = dir === 'left' ? 'right' : dir, c = poeCabelo(quadroBase(careca(L), d, pose, closed), L, d, pose);
      return dir === 'left' ? espelho(c) : c;
    };
    DL.charFrame = function (L, dir, pose, closed) { return comCabelo(L) ? quadro(L, dir, pose, closed) : quadroBase(L, dir, pose, closed); };
    DL.makeSheet = function (L) {
      if (!comCabelo(L)) return folhaBase(L);
      let s = FOLHAS.get(L);
      if (s) return s;
      s = {};
      for (const d of ['down', 'up', 'right']) s[d] = { idle: quadro(L, d, 'idle', false), blink: quadro(L, d, 'idle', true), walk: ['A', 'pass', 'B', 'pass'].map((p) => quadro(L, d, p, false)) };
      s.left = { idle: espelho(s.right.idle), blink: espelho(s.right.blink), walk: s.right.walk.map(espelho) };
      FOLHAS.set(L, s);
      return s;
    };
  }

  // mochila no chão: c = centro, b = linha do chão
  function mochilaChao(g, c, b, cor) {
    const esc = shade(cor, -0.3), cl = shade(cor, 0.2);
    R(g, c - 2, b - 12, 4, 2, CONTORNO); R(g, c - 1, b - 11, 2, 1, esc); // alça de cima
    R(g, c - 4, b - 10, 8, 10, CONTORNO);
    R(g, c - 3, b - 9, 6, 9, cor);
    R(g, c - 3, b - 9, 6, 1, cl);
    R(g, c - 2, b - 5, 4, 3, esc); R(g, c - 2, b - 5, 4, 1, cl); // bolso da frente
    R(g, c + 2, b - 9, 1, 9, esc);
  }

  /* ------------------------------------------------------------------ */
  /* Objetos novos do mapa: mochila no chão, caderno e livro na mesa      */
  /* ------------------------------------------------------------------ */
  const ARTE = {
    mochila(g, e) { mochilaChao(g, e.px + e.tw * 8, e.py + e.th * T - 3, e.color || MOCHILA[0]); },
    // em cima de uma mesa (host): a linha e.py − 1 é o tampo
    caderno(g, e) {
      const c = e.px + 8, r = e.py - 1;
      R(g, c - 6, r - 2, 12, 2, '#f4f1e8'); R(g, c - 6, r, 12, 1, e.color || '#3a6ea5'); // folhas e a capa
      R(g, c, r - 2, 1, 2, '#9aa3b0');                                                  // espiral
      R(g, c - 5, r - 2, 4, 1, '#9fb6d8'); R(g, c + 2, r - 1, 3, 1, '#9fb6d8');          // escrito
      R(g, c + 3, r - 4, 4, 1, '#2a2e35'); R(g, c + 6, r - 4, 1, 1, '#e8c15a');          // caneta
    },
    livro(g, e) {
      const c = e.px + 8, r = e.py - 1, cor = e.color || '#b8322b';
      R(g, c - 6, r - 2, 12, 2, '#f4efe6'); R(g, c - 6, r, 12, 1, cor);
      R(g, c - 6, r - 2, 1, 2, cor); R(g, c + 5, r - 2, 1, 2, cor);
      R(g, c, r - 3, 1, 3, '#c9bda5');
      R(g, c - 4, r - 2, 3, 1, '#b5ab92'); R(g, c + 2, r - 2, 3, 1, '#b5ab92');
    },
  };
  const desenhoAntes = DL.drawItem;
  DL.drawItem = function (g, e, t) {
    const f = ARTE[e.kind];
    if (f) return f(g, e, t);
    return desenhoAntes(g, e, t);
  };

  /* ------------------------------------------------------------------ */
  /* O aluno                                                             */
  /* ------------------------------------------------------------------ */
  // altura do assento (px): onde fica o quadril de quem senta
  const ASSENTOS = { cadeira: 7, 'poltrona-vermelha': 10, 'poltrona-madeira': 8, puff: 11, 'banco-pedra': 8, 'cadeira-preta': 10, 'cadeira-aula': 10, banqueta: 13 }; // (banco-pedra agora é a cadeira de escritório)
  // assentos em 3/4 com direção (face, ver pecas3d em faculdade.js): outra altura de assento
  const ASSENTOS_3D = { cadeira: 8, 'poltrona-vermelha': 9, 'poltrona-madeira': 9.5, 'poltrona-cinza': 9, 'banco-pedra': 10, 'cadeira-preta': 10, 'cadeira-aula': 10, banqueta: 13 };
  const FACE = { L: 0, S: 90, O: 180, N: 270 };
  const radDaFace = (face) => ((typeof face === 'number' ? face : FACE[face]) * Math.PI) / 180;
  // para onde o aluno sentado olha na tela: o mesmo lado da cadeira (de frente, de costas ou de lado)
  function dirDaFace(face) {
    const r = radDaFace(face), fx = Math.cos(r), fy = Math.sin(r), sx = fx - fy, sy = (fx + fy) / 2;
    if (Math.abs(sx) > 2.5 * Math.abs(sy)) return sx < 0 ? 'left' : 'right';
    return sy > 0 ? 'down' : 'up';
  }

  const QUADROS = new Map();
  class Aluno extends DL.Actor {
    constructor(i, x, y, dir, o) {
      o = o || {};
      super(o.visual || visual(i), x, y, dir);
      this.n = i;
      this.corMochila = MOCHILA[Math.floor(hash(i * 13 + 7) * MOCHILA.length)];
      this.mochila = o.mochila !== false;
      this.jaleco = !!(o.jaleco || (this.look && this.look.jaleco));
      this.carrega = o.carrega || null; // 'notebook' | null
      this.assento = o.assento || null; // { kind, rot, color, variant, z }
      this.pose = null;                 // pose avulsa quando parado ('talk', 'phone', 'point', 'gesture', 'sitA', ...)
      // Alunos podem reutilizar o mesmo ID com aparências diferentes em outras salas.
      const chave = i + '|' + JSON.stringify(this.look) + '|' + this.mochila + '|' + (this.jaleco ? 1 : 0) + '|' + (this.carrega || '') + '|' + (this.assento ? [this.assento.kind, this.assento.rot, this.assento.color, this.assento.variant, this.assento.z, this.assento.face].join(',') : '');
      if (!QUADROS.has(chave)) QUADROS.set(chave, new Map());
      this.quadros = QUADROS.get(chave);
      if (this.assento) { this.z = this.assento.z; this.noShadow = true; }
    }
    guardado(chave, fazer) {
      let q = this.quadros.get(chave);
      if (!q) { q = fazer(); this.quadros.set(chave, q); }
      return q;
    }
    frame() {
      const fechado = this.blinkT > 0, dir = this.dir, S = this.sheet[dir];
      if (this.assento) {
        const pose = this.pose || 'sitR';
        return this.guardado('s' + dir + pose + (fechado ? 1 : 0), () => this.sentado(dir, pose, fechado));
      }
      if (this.moving) {
        const k = Math.floor(this.dist / 6.5) % 4;
        return this.guardado('w' + dir + k, () => this.comAcessorios(dir, S.walk[k], k % 2 ? -1 : 0, 'walk'));
      }
      const p = this.pose;
      const custom = p === 'phone' || p === 'point' || p === 'pointUp' || p === 'gesture';
      const basePose = custom ? (p === 'gesture' || p === 'point' ? 'talk' : null) : (p && !fechado ? p : null);
      return this.guardado('p' + dir + (p || (fechado ? 'b' : 'i')) + (fechado ? 1 : 0), () =>
        this.comAcessorios(dir, basePose ? DL.charFrame(this.look, dir, basePose, fechado) : fechado ? S.blink : S.idle, 0, p));
    }
    // em pé/andando: mochila, jaleco, notebook debaixo do braço, celular ou gestos de aula
    comAcessorios(dir, base, bob, pose) {
      const precisa = this.mochila || this.jaleco || this.carrega || pose === 'phone' || pose === 'point' || pose === 'pointUp' || pose === 'gesture';
      if (!precisa) return base;
      const c = DL.mk(FW, FH), g = c.getContext('2d');
      const ty = AY - 13 + bob, cor = this.corMochila, esc = shade(cor, -0.3), cl = shade(cor, 0.2);
      const r = (x, y, w, h, col) => R(g, dir === 'left' ? FW - x - w : x, y, w, h, col); // 'left' = espelho
      const lado = dir === 'left' || dir === 'right';
      if (this.mochila && lado) { r(AX - 8, ty, 5, 10, CONTORNO); r(AX - 7, ty + 1, 3, 8, cor); r(AX - 7, ty + 1, 3, 1, cl); r(AX - 7, ty + 5, 3, 1, esc); }
      g.drawImage(base, 0, 0);
      // jaleco branco por cima da roupa (lapela na frente, barra comprida e bolsos)
      if (this.jaleco) {
        const jCor = '#f4f6f8', jEsc = '#cfd6df', jClr = '#ffffff';
        if (dir === 'down') {
          r(AX - 4, ty + 1, 2, 9, jCor); r(AX + 2, ty + 1, 2, 9, jCor);
          r(AX - 2, ty + 3, 4, 7, jCor);
          r(AX - 4, ty + 1, 1, 9, jClr); r(AX + 3, ty + 1, 1, 9, jEsc);
          r(AX - 1, ty + 4, 1, 1, '#9aa3b0'); r(AX - 1, ty + 7, 1, 1, '#9aa3b0');
          r(AX - 4, ty + 9, 8, 1, jEsc);
        } else if (dir === 'up') {
          r(AX - 4, ty + 1, 8, 9, jCor); r(AX - 4, ty + 1, 8, 1, jEsc); r(AX - 4, ty + 9, 8, 1, jEsc);
        } else {
          r(AX - 3, ty + 1, 6, 9, jCor); r(AX - 3, ty + 1, 1, 9, jEsc); r(AX + 2, ty + 1, 1, 9, jClr);
          r(AX - 2, ty + 9, 5, 1, jEsc);
        }
      }
      if (this.mochila) {
        if (dir === 'up') {
          r(AX - 4, ty, 8, 11, CONTORNO);
          r(AX - 3, ty + 1, 6, 9, cor); r(AX - 3, ty + 1, 6, 1, cl);
          r(AX - 2, ty + 5, 4, 4, esc); r(AX - 2, ty + 5, 4, 1, cl);
          r(AX + 2, ty + 1, 1, 9, esc);
        } else if (dir === 'down') {
          r(AX - 3, ty, 1, 6, esc); r(AX + 2, ty, 1, 6, esc);
        } else {
          r(AX - 1, ty, 1, 5, esc); // a alça no ombro
        }
      }
      // notebook carregado debaixo do braço
      if (this.carrega === 'notebook') {
        if (dir === 'down' || dir === 'up') {
          r(AX + 4, ty + 2, 3, 7, CONTORNO);
          r(AX + 4, ty + 3, 2, 5, '#3b4350');
          r(AX + 5, ty + 3, 1, 5, '#7c8899');
          r(AX + 4, ty + 4, 1, 2, '#7ab0f0');
        } else {
          r(AX - 2, ty + 2, 6, 5, CONTORNO);
          r(AX - 1, ty + 3, 4, 3, '#3b4350');
          r(AX - 1, ty + 3, 4, 1, '#8592a3');
        }
      }
      // mexendo no celular (mão erguida + telinha iluminada)
      if (pose === 'phone') {
        if (dir === 'down') {
          r(AX - 1, ty + 1, 3, 4, '#1b1f27');
          r(AX, ty + 2, 1, 2, '#88d0ff');
          r(AX - 2, ty + 3, 2, 2, this.look.skin);
        } else if (lado) {
          r(AX + 3, ty + 1, 2, 4, this.look.skin);
          r(AX + 5, ty - 1, 2, 4, '#1b1f27');
          r(AX + 5, ty, 1, 2, '#88d0ff');
        }
      }
      // gestos do professor apontando para a projeção ou explicando
      if (pose === 'point' || pose === 'pointUp') {
        const dy = pose === 'pointUp' ? -3 : -1;
        if (lado) {
          r(AX + 2, ty + 1 + dy, 6, 2, this.look.shirt);
          r(AX + 2, ty + 1 + dy, 6, 1, shade(this.look.shirt, 0.16));
          r(AX + 8, ty + 1 + dy, 2, 2, this.look.skin);
        } else {
          r(AX + 4, ty + dy, 2, 4, this.look.shirt);
          r(AX + 4, ty - 2 + dy, 2, 2, this.look.skin);
        }
      } else if (pose === 'gesture') {
        if (lado) {
          r(AX + 2, ty + 2, 4, 2, this.look.shirt);
          r(AX + 6, ty + 1, 2, 2, this.look.skin);
        } else {
          r(AX - 6, ty + 1, 2, 4, this.look.shirt);
          r(AX + 4, ty, 2, 4, this.look.shirt);
          r(AX + 4, ty - 1, 2, 2, this.look.skin);
        }
      }
      return c;
    }
    // sentado: o assento do mapa + o aluno (+ pernas, de frente) + a mochila no chão ao lado.
    // A linha AY do desenho fica na altura do assento (this.z); a linha AY + z é o chão.
    sentado(dir, pose, fechado) {
      const A = this.assento, Z = A.z, chao = AY + Z, L = this.look;
      const c = DL.mk(FW + 8, chao + 3), g = c.getContext('2d');
      // (tuck 0: o aluno já sentou na posição empurrada para a mesa, e a cadeira vem junto com ele)
      const banco = () => DL.drawItem(g, { kind: A.kind, rot: A.rot, color: A.color, variant: A.variant, face: A.face, tuck: 0, px: AX - 8, py: chao - 13, tw: 1, th: 1 }, 0);
      const corpo = () => {
        const sprite = DL.charFrame(L, dir, pose, fechado);
        g.drawImage(this.jaleco ? this.comAcessorios(dir, sprite, 0) : sprite, 0, 0);
        if (dir !== 'down') return;
        // de frente: as coxas para a frente e as canelas até o chão
        const P = L.pants, sy = AY - 1;
        R(g, AX - 5, sy, 10, 3, CONTORNO); R(g, AX - 4, sy, 8, 2, P);
        for (const x of [AX - 4, AX + 1]) {
          R(g, x - 1, sy + 2, 5, Z - 1, CONTORNO);
          R(g, x, sy + 2, 3, Z - 3, shade(P, -0.12));
          R(g, x, chao - 2, 3, 2, L.shoes);
        }
      };
      if (this.mochila) mochilaChao(g, AX + 11, chao, this.corMochila);
      // de costas: o encosto fica na frente. O puff não tem encosto: o aluno fica sempre por cima dele
      // (antes ele era desenhado por cima do aluno e o aluno sumia dentro do puff)
      if (dir === 'up' && A.kind !== 'puff' && A.kind !== 'banqueta') { corpo(); banco(); } else { banco(); corpo(); }
      return c;
    }
  }
  DL.Aluno = Aluno;

  /* ------------------------------------------------------------------ */
  /* O que cada um faz                                                   */
  /* ------------------------------------------------------------------ */
  const FALAS = {
    bemvindo: ['Boa noite! Seja bem-vindo.'],
    professor: [
      'Boa noite!',
      'Vamos revisar a matéria de hoje.',
      'Quem não entendeu pode perguntar.',
    ],
    // Falas exclusivas do professor da sala 7.
    professorSala7: [
      'Boa noite, turma. Peguem as calculadoras científicas, abram os cadernos e deixem a preguiça lá fora.',
      'Na engenharia, mais ou menos não existe. Ou o cálculo fecha, ou a estrutura cai.',
      'A disciplina de hoje é sobre circuitos elétricos, então vamos revisar a lei de Ohm.',
      'Antes de sair jogando fórmula no papel, entendam o problema físico que está acontecendo aqui.',
      'Hoje vamos sair um pouco da teoria e ver como isso se comporta no canteiro de obras.',
    ],
    professorVeterinaria: [
      'Hoje vamos comparar os esqueletos de cães, gatos e bovinos, começando pelo crânio e pela mandíbula.',
      'A coluna vertebral sustenta o corpo e protege a medula; observem suas vértebras nos modelos.',
      'As costelas formam a caixa torácica e protegem órgãos importantes. Compare a disposição entre as espécies.',
      'O úmero, o rádio e a ulna formam parte do membro anterior; o fêmur liga a pelve ao joelho.',
    ],
    professorAnatomiaHumana: [
      'Hoje vamos localizar as principais regiões do cérebro e relacioná-las com suas funções.',
      'Observem a córnea, a íris, o cristalino e a retina no corte didático do olho humano.',
      'Vamos identificar os ossos do esqueleto e entender como eles sustentam e protegem o corpo.',
      'Os modelos são recursos de estudo: comparem as estruturas e leiam as informações de cada ilustração.',
    ],
    professorEducacaoFisica: [
      'Hoje vamos planejar um aquecimento seguro e observar como a frequência cardíaca responde ao exercício.',
      'A fórmula 220 menos a idade fornece apenas uma estimativa da frequência cardíaca máxima; cada pessoa tem limites próprios.',
      'Na atividade de corrida, vamos relacionar distância e tempo para calcular a velocidade média.',
      'O IMC é um indicador geral e não mede sozinho a composição corporal ou o condicionamento físico.',
    ],
    professorAgronomia: [
      'Na atividade de hoje, vamos calcular quantas plantas cabem em um hectare usando o espaçamento entre linhas e mudas.',
      'Um milímetro de lâmina de água corresponde a um litro por metro quadrado; usem isso para estimar a irrigação.',
      'Para calcular a dose de adubo, dividam a quantidade de nutriente desejada pela fração presente no produto.',
      'Solo, água, clima e manejo interagem; uma conta de planejamento precisa ser conferida com as condições do campo.',
    ],
    professorArquitetura: [
      'Hoje vamos ler uma planta na escala 1:100: cada centímetro desenhado representa um metro no espaço real.',
      'Antes de escolher materiais, calculem a área útil do ambiente e registrem as dimensões da planta.',
      'Na rampa didática com proporção 1:12, cada unidade de desnível exige doze unidades de desenvolvimento horizontal.',
      'Um desenho técnico precisa comunicar medidas com clareza; indiquem sempre a escala e as unidades.',
    ],
    professorAds: [
      'Hoje vamos conhecer o projeto DataLab!',
      'No DataLab, vocês gerenciam um datacenter em 2D.',
      'Racks, switches, cabeamento e monitoramento ao vivo.',
      'Cada incidente pede diagnóstico rápido no terminal.',
      'Acessem datalab.app.br e vejam a arquitetura na tela.',
      'Reparem aqui na projeção como a rede se conecta!',
    ],
    estuda: [
      'Shhh… prova de lógica amanhã!', 'Estou terminando o trabalho de banco de dados.', 'Estou revisando a matéria; depois a gente conversa.',
      'Esse exercício de algoritmo está difícil…', 'Você me empresta uma caneta? A minha acabou.', 'Faltam 3 páginas do resumo!',
    ],
    conversa: [
      'E aí! Viu a nota da prova?', 'Bora lanchar depois da aula?', 'O professor passou trabalho em grupo de novo…',
      'Hoje tem palestra no auditório, sabia?', 'Alguém fez o exercício da semana passada?', 'Semana que vem começa a semana acadêmica!',
    ],
    anda: ['Estou atrasado para a aula!', 'Oi! Vou ali na sala e já volto.', 'Esqueci o caderno na sala…', 'Boa noite! A aula já começou?'],
    jaleco: ['Estou indo para o laboratório de práticas!', 'A aula prática de hoje pede jaleco e atenção redobrada.', 'Acabei de sair do laboratório; agora vou revisar as anotações.'],
    notebook: ['Estou levando o notebook para o Lab de ADS!', 'Salvando o código antes da bateria acabar…', 'Bora testar o projeto no VS Code da sala 1!'],
    celular: ['Só respondendo a uma mensagem da turma…', 'Estou vendo o horário da próxima aula no portal.', 'Espera aí, já guardo o celular para começar a aula!'],
    diretor: ['Bem-vindo à Faculdade Serra Dourada!', 'Qualquer coisa, a minha porta está sempre aberta.', 'Estou passando para ver como estão as turmas hoje.', 'Estudar aqui é dar um passo a mais rumo aos seus sonhos!'],
    coordena: ['Olá! Precisa de ajuda com a matrícula?', 'Estou fechando o horário do próximo semestre.', 'Qualquer dúvida sobre o curso, é só falar com a coordenação.', 'A reunião com os professores é daqui a pouco.'],
  };
  const sorteia = (lista) => lista[Math.floor(Math.random() * lista.length)];

  let V = null; // o estado da vida no mapa atual (refeito a cada iniciar)

  function novo(sc, i, x, y, dir, o) {
    const a = new Aluno(i, x * T, y * T, dir, o);
    a.blinkIn = 0.5 + hash(i * 9) * 3;
    sc.drawables.push(a);
    V.alunos.push(a);
    return a;
  }

  function professor(game, x, y, dir, i, ads, falaKey, silencioso) {
    i = i == null ? 70 : i;
    const look = Object.assign({
      body: 'm', skin: '#e0ac7e', hair: '#1d1612', shirt: ROSA, pants: '#6b4a2f', shoes: '#292929',
      hairStyle: 'short', glasses: true, glassesColor: '#ffffff', earrings: false,
    }, FUNCIONARIOS[i]);
    const a = novo(game.scene, i, x, y, dir || 'down', { mochila: false, visual: look });
    a.acao = ads ? 'professorAula' : 'professor';
    a.falaKey = ads ? 'professorAds' : falaKey || (FUNCIONARIOS[i] && FUNCIONARIOS[i].fala) || 'professor';
    a.silencioso = !!silencioso;
    a.localFixo = { x: a.x, y: a.y };
    a.e = a.silencioso
      ? { kind: 'fala', ix: null, iy: null, py: null, solid: false }
      : fala(game.world, 'Falar com o professor', a.falaKey, a.x, a.y);
    return a;
  }
  function bemVindo(game, i, x, y, look) {
    const a = novo(game.scene, i, x, y, 'down', { mochila: false, visual: look });
    a.acao = 'bemvindo';
    a.localFixo = { x: a.x, y: a.y };
    a.e = fala(game.world, 'Falar com o personagem', 'bemvindo', a.x, a.y);
    V.bemVindos.push(a);
    return a;
  }
  // senta no assento que já existe no mapa (tile tx, ty); o assento passa a ser desenhado com o aluno
  function sentar(sc, i, tx, ty, dir, o) {
    const k = sc.drawables.findIndex((d) => !(d instanceof DL.Actor) && ASSENTOS[d.kind] != null && d.tx === tx && d.ty === ty);
    if (k < 0) { console.warn('Aluno sem assento em', tx, ty); return null; }
    const s = sc.drawables[k];
    s.ocupado = true; // (o jogador não senta em cima de quem já está ali)
    sc.drawables.splice(k, 1);
    const assento = { kind: s.kind, rot: s.rot, color: s.color, variant: s.variant, face: s.face, z: ASSENTOS[s.kind] };
    let x = tx + 0.5, y = ty + 0.5;
    if (s.face != null && ASSENTOS_3D[s.kind] != null) {
      // cadeira com direção: o aluno olha para o mesmo lado dela e senta onde ela está (empurrada para a mesa)
      assento.z = ASSENTOS_3D[s.kind];
      dir = dirDaFace(s.face);
      // no balcão da janela não há mesa na frente para esconder as pernas: de frente ('down') o aluno parecia
      // em pé na frente da cadeira. De lado ele aparece sentado, olhando o balcão e o vidro.
      if (s.kind === 'banco-pedra' && dir === 'down') dir = 'left';
      const r = radDaFace(s.face), k = (s.tuck || 0) / T;
      x += Math.cos(r) * k;
      y += Math.sin(r) * k;
    }
    return novo(sc, i, x, y, dir, Object.assign({ assento, mochila: hash(i * 3 + 1) < 0.7 }, o));
  }
  // um objeto invisível no mapa para a tecla E ("Falar com ...")
  // (correção) o ponto de "Falar com ..." de quem está sentado numa cadeira virada para a mesa ficava dentro
  // dela, fora do alcance do jogador: vai para o lugar livre mais perto (faculdade.js, pontoLivre)
  function pontoDeFala(e) {
    const sc = DL.game && DL.game.scene, F = DL.FacKit;
    if (!sc || !F || !F.pontoLivre || !sc.hits(e.ix, e.iy)) return e;
    const p = F.pontoLivre(sc, e.ix, e.iy);
    if (p) { e.ix = p[0]; e.iy = p[1]; e.py = p[1] - 8; }
    return e;
  }
  function fala(w, dica, tipo, x, y, a) {
    // (aluno: quem está na lista da equipe, data/equipe.js, mostra a credencial no E em vez de falar)
    const e = { kind: 'fala', aluno: a || null, ix: x, iy: y, py: y - 8, get texto() { return '“' + sorteia(FALAS[tipo]) + '”'; },
      get dica() { const eq = daEquipe(this.aluno); return eq ? 'Ver credencial – ' + eq.nome : dica; } };
    w.items.push(e);
    return e;
  }

  function estudar(game, i, tx, ty, dir, ritmo, o) {
    const a = sentar(game.scene, i, tx, ty, dir, o);
    if (!a) return;
    a.acao = 'estuda';
    a.ritmo = ritmo || 0.3;
    a.pausa = Math.random() < 0.3;
    a.t = rnd(0.5, 3);
    const c = FUNCIONARIOS[i];
    pontoDeFala(fala(game.world, 'Falar com ' + (c ? c.cargo : 'o aluno'), c ? c.fala : 'estuda', a.x, a.y, a));
    return a;
  }
  // membros: [[x, y, dir], ...] em pé, ou [[tx, ty, dir, true], ...] sentado no assento do tile
  function grupo(game, i0, membros, opcoes) {
    const sc = game.scene, g = { membros: [], fala: 0, t: rnd(0.5, 2), pausa: false };
    membros.forEach(([x, y, dir, senta], k) => {
      const opts = typeof opcoes === 'function' ? opcoes(i0 + k) : opcoes || {};
      const a = senta ? sentar(sc, i0 + k, x, y, dir, opts) : novo(sc, i0 + k, x, y, dir, Object.assign({ mochila: hash((i0 + k) * 3) < 0.75 }, opts));
      if (!a) return;
      if (!senta) V.nav.spawn(a);
      a.acao = 'conversa';
      g.membros.push(a);
    });
    if (!g.membros.length) return;
    V.grupos.push(g);
    const cx = g.membros.reduce((s, a) => s + a.x, 0) / g.membros.length, cy = g.membros.reduce((s, a) => s + a.y, 0) / g.membros.length;
    g.e = fala(game.world, g.membros.length > 2 ? 'Falar com a turma' : 'Falar com os alunos', 'conversa', cx, cy);
  }
  // quem anda: rota em tiles; a e b = o que tem em cada ponta: 'porta' (some lá dentro) ou 'parar'
  // olhar = para onde olha quando para na ponta b; inicio 'b' = começa na outra ponta
  function andante(game, i, r) {
    const pts = r.pts.map(([x, y]) => [x * T, y * T]);
    const a = novo(game.scene, i, pts[0][0] / T, pts[0][1] / T, 'down', {
      mochila: r.mochila != null ? r.mochila : !FUNCIONARIOS[i] && !r.jaleco,
      visual: r.look,
      jaleco: !!r.jaleco,
      carrega: r.carrega || null,
    });
    a.acao = 'anda';
    a.rota = { pts, a: r.a, b: r.b, olhar: r.olhar };
    a.ida = r.inicio !== 'b';
    a.velo = r.velo || (27 + hash(i * 5) * 8);
    a.travado = 0;
    const ponta = a.ida ? r.a : r.b, p0 = a.ida ? pts[0] : pts[pts.length - 1];
    a.x = p0[0]; a.y = p0[1];
    a.k = 1;
    if (ponta === 'porta') { a.estado = 'fora'; a.hidden = true; a.alpha = 0; a.t = r.espera0 != null ? r.espera0 : rnd(1, 8); }
    else { a.estado = 'para'; a.t = rnd(2, 6); if (V.nav) V.nav.spawn(a); }
    const c = FUNCIONARIOS[i];
    a.falaKey = c ? c.fala : r.jaleco ? 'jaleco' : r.carrega === 'notebook' ? 'notebook' : 'anda';
    a.e = fala(game.world, 'Falar com ' + (c ? c.cargo : 'o aluno'), a.falaKey, a.x, a.y, a);
    return a;
  }
  // aluno parado mexendo no celular
  function celular(game, i, x, y, dir, o) {
    const a = novo(game.scene, i, x, y, dir || 'down', Object.assign({ mochila: hash(i * 7) < 0.75 }, o));
    a.acao = 'celular';
    a.pose = 'phone';
    if (V.nav) V.nav.spawn(a);
    a.localFixo = { x: a.x, y: a.y };
    a.falaKey = 'celular';
    a.e = fala(game.world, 'Conversar com o aluno', 'celular', a.x, a.y);
    return a;
  }
  // grupinho de 2 ou 3 alunos que anda junto pelo corredor e conversa (sincronizado)
  function grupoAndante(game, i0, membrosCfg, pts) {
    const g = { membros: [], fala: 0, t: rnd(1.5, 4), pausa: false, andante: true, estado: 'anda', ida: true, pauseT: 0 };
    const velo = 25 + hash(i0 * 11) * 5;
    membrosCfg.forEach((cfg, k) => {
      const ox = cfg.ox || 0, oy = cfg.oy || 0;
      const deslocada = pts.map(([x, y]) => [x + ox, y + oy]);
      const a = andante(game, i0 + k, Object.assign({
        pts: deslocada, a: 'parar', b: 'parar', velo, espera0: 0,
      }, cfg));
      a.estado = 'anda';
      a.ida = true;
      a.k = 1;
      a.emGrupo = g;
      g.membros.push(a);
    });
    if (g.membros.length) V.grupos.push(g);
    return g;
  }
  const caminho = (a) => (a.ida ? a.rota.pts : a.rota.pts.slice().reverse());

  function passo(a, dt, game) {
    // com a credencial aberta (ui/credencial.js), o funcionário fica parado, de frente para o jogador
    if (a.credencial) { a.moving = false; if (V.nav && V.nav.stop) V.nav.stop(a); return; }
    const pts = caminho(a);
    switch (a.estado) {
      case 'fora': // lá dentro da sala: espera um pouco e só reemerge pela porta quando o ponto estiver livre
        a.t -= dt;
        if (a.t > 0) return;
        a.x = pts[0][0]; a.y = pts[0][1];
        if (game.scene.hits(a.x, a.y)) {
          if (!V.nav.spawn(a)) { a.t = 0.6; return; }
        } else if (V.nav.blocks(a, a.x, a.y)) {
          a.t = 0.4;
          return;
        }
        a.estado = 'entra'; a.hidden = false; a.alpha = 0;
        a.k = 1; a.bloqueadoT = 0;
        a.dir = DL.dirOf(pts[1][0] - a.x, pts[1][1] - a.y);
        return;
      case 'entra':
        a.moving = false;
        a.alpha = Math.min(1, a.alpha + dt * 2.5);
        if (a.alpha >= 1) a.estado = 'anda';
        return;
      case 'sai': // entra pela porta: some
        a.moving = false;
        a.alpha = Math.max(0, a.alpha - dt * 2.5);
        if (a.alpha > 0) return;
        a.hidden = true; a.estado = 'fora'; a.t = rnd(6, 16); a.ida = !a.ida;
        return;
      case 'espera_grupo':
        a.moving = false;
        a.pose = a.emGrupo && !a.emGrupo.pausa && a.emGrupo.membros[a.emGrupo.fala] === a && Math.floor(V.t * 5) % 2 === 0 ? 'talk' : null;
        return;
      case 'para': // na ponta da rota (ex.: na mesa da coordenação): conversa um pouco e volta
        a.moving = false;
        a.t -= dt;
        a.pose = Math.floor(V.t * 5) % 2 && a.t > 1 ? 'talk' : null;
        if (a.t > 0) return;
        a.pose = null; a.estado = 'anda'; a.ida = !a.ida; a.k = 1; a.bloqueadoT = 0;
        return;
    }
    // andando via DL.NpcNavigation (colisão real, A*, evasão de jogador/bots)
    if (a.k >= pts.length) a.k = pts.length - 1;
    const alvo = pts[a.k];
    const res = V.nav.move(a, { x: alvo[0], y: alvo[1] }, a.velo, dt);
    const ponta = a.ida ? a.rota.b : a.rota.a;
    if (res === 'moving') {
      a.bloqueadoT = 0;
      return;
    }
    if (res === 'blocked') {
      // O motor pode estar caminhando até um refúgio para ceder passagem; mantém a animação real.
      a.bloqueadoT = (a.bloqueadoT || 0) + dt;
      // aguarda o motor tentar desviar/ceder refúgio (~5s) antes de inverter a rota
      if (a.bloqueadoT < 6.5) return;
      a.bloqueadoT = 0;
      V.nav.stop(a);
      if (a.emGrupo) { a.estado = 'espera_grupo'; return; }
      a.ida = !a.ida;
      a.k = Math.max(1, pts.length - a.k);
      return;
    }
    if (res === 'unreachable') {
      a.moving = false;
      a.bloqueadoT = 0;
      V.nav.stop(a);
      if (a.emGrupo) { a.estado = 'espera_grupo'; return; }
      if (a.k + 1 < pts.length) { a.k++; return; }
      // nunca some no meio do corredor: pausa e inverte na próxima etapa
      a.estado = 'para'; a.t = rnd(2, 4);
      return;
    }
    // 'arrived'
    a.bloqueadoT = 0;
    a.k++;
    if (a.k < pts.length) return;
    a.moving = false;
    if (a.emGrupo) {
      a.estado = 'espera_grupo';
      if (a.ida && a.rota.olhar) a.dir = a.rota.olhar;
    } else if (ponta === 'porta') {
      a.estado = 'sai';
    } else {
      a.estado = 'para'; a.t = rnd(4, 9); if (a.ida && a.rota.olhar) a.dir = a.rota.olhar;
    }
  }

  function aulaTradicional(game, idProfessor) {
    const docente = professor(game, 8.8, 2.3, 'down', idProfessor);
    docente.acao = 'professorAula';
    const carteirasComTarefa = new Set(game.world.items
      .filter((item) => item.kind === 'atividade-aula')
      .map((item) => item.tx + ',' + item.ty));
    let id = 220;
    for (const y of [3, 5, 7]) for (const x of [3, 5, 7, 11, 13]) {
      if (carteirasComTarefa.has(x + ',' + y)) continue;
      const aluno = estudar(game, id++, x, y + 1, 'up', 0.22 + (id % 4) * 0.04, { mochila: false });
      if (aluno) aluno.atento = true;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Onde fica cada um                                                   */
  /* ------------------------------------------------------------------ */
  const CENAS = {
    faculdade(game) {
      bemVindo(game, 80, 22.0, 34.3, { skin: '#c68a5c', hair: '#1d1612', hairStyle: 'short', shirt: '#161616', pants: '#e8c15a', shoes: '#292929', body: 'm', hat: 'cap', capColor: '#6b4a2f' });
      bemVindo(game, 81, 22.9, 33.1, { skin: '#f5d3b3', hair: '#b8864a', hairStyle: 'long', shirt: '#161616', pants: '#e8c15a', shoes: '#eceff3', body: 'f' });
      // o mapa inteiro foi deslocado 3 colunas para a direita para a parede de trás das cadeiras recuar
      const dx = 3;
      const E = (i, tx, ty, dir, ritmo, o) => estudar(game, i, tx + dx, ty, dir, ritmo, o);
      const G = (i, m) => grupo(game, i, m.map(([x, y, ...r]) => [x + dx, y, ...r]));
      const A = (i, r) => andante(game, i, Object.assign({}, r, { pts: r.pts.map(([x, y]) => [x + dx, y]) }));
      // estudando na mesa comprida (cadeiras das linhas 30 e 32) e nos bancos "pedra"
      E(1, 8, 30, 'down', 0.42);
      E(5, 13, 32, 'up', 0.22);
      E(6, 11, 36, 'right', 0.4);
      // sala do fundo: um aluno sentado na cadeira da parede recuada, digitando no notebook
      // (esta cadeira já está em coordenada final, por isso não passa pelo wrapper E que soma dx)
      estudar(game, 60, 2, 31, 'up', 0.3);
      // conversando sentados: nos bancos da mesinha e nas poltronas/puffs do saguão
      G(10, [[15, 36, 'right', true], [17, 36, 'left', true]]);
      G(12, [[21, 28, 'down', true], [23, 29, 'up', true]]);
      // conversando em pé, no saguão
      G(20, [[21.5, 24.6, 'right'], [22.9, 24.6, 'left']]);
      // coordenação (em coordenadas finais, como a sala do fundo): a Thamires (90) e o Alexandre (91) na mesa redonda, e
      // o diretor, que entra e sai pela porta da parede laranja
      const semMochila = { mochila: false };
      estudar(game, 90, 15, 22, 'right', 0.3, semMochila);
      estudar(game, 91, 18, 22, 'left', 0.24, semMochila);
      andante(game, 93, { pts: [[14.2, 23.6], [14.7, 24.5], [19.7, 24.5]], a: 'porta', b: 'parar', olhar: 'down', espera0: 3 });
      // entrando e saindo (das salas e da faculdade; spawns em tiles caminháveis junto às portas)
      A(30, { pts: [[22.4, 34.4], [22.4, 32.6], [19.5, 32.6], [19.5, 18.5], [13.5, 18.5], [13.5, 11.5], [14.65, 11.5]], a: 'porta', b: 'porta', inicio: 'b', espera0: 2 });
      A(31, { pts: [[0.5, 16.7], [0.5, 19.5], [20.5, 19.5], [20.5, 31.6], [22.4, 31.6], [22.4, 34.4]], a: 'porta', b: 'porta', espera0: 5 });
      A(33, { pts: [[14.65, 15.5], [13.6, 15.5], [13.6, 19.4], [19.3, 19.4], [19.3, 22.6], [16.6, 22.6]], a: 'porta', b: 'parar', olhar: 'left', espera0: 9 });

      // mais alguns alunos sentados estudando (sem superlotar as mesas)
      estudar(game, 108, 13, 30, 'down', 0.28);
      estudar(game, 109, 18, 30, 'down', 0.35);

      // alunos de jaleco circulando pelos corredores e entrando/saindo dos laboratórios
      andante(game, 120, { pts: [[7.5, 16.6], [7.5, 19.2], [16.5, 19.2], [16.5, 11.5], [15.2, 11.5]], a: 'porta', b: 'porta', jaleco: true, espera0: 2 });
      andante(game, 122, { pts: [[3.5, 25.2], [3.5, 19.6], [16.5, 19.6], [16.5, 3.5], [15.2, 3.5]], a: 'parar', b: 'porta', olhar: 'down', jaleco: true, espera0: 1 });

      // aluno carregando notebook debaixo do braço
      andante(game, 123, { pts: [[17.65, 15.5], [16.5, 15.5], [16.5, 19.3], [22.6, 19.3], [22.6, 32.5], [25.4, 34.4]], a: 'porta', b: 'porta', carrega: 'notebook', espera0: 3 });

      // grupinhos andando juntos e conversando pelos corredores
      grupoAndante(game, 132, [{ ox: -0.3, oy: 0, jaleco: true }, { ox: 0.3, oy: 0.3 }], [[16.5, 18.6], [16.5, 6.5]]);

      // alunos parados mexendo no celular (em cantos sem bloquear passagem)
      celular(game, 140, 21.6, 26.2, 'right');
      celular(game, 142, 15.4, 9.5, 'right');
      celular(game, 143, 4.5, 22.4, 'right');
    },
    sala1(game) {
      professor(game, 1.8, 10.8, 'right', 70, true); // em frente à projeção do DataLab, apresentando para a turma
      // sala de ADS: alunos atentos e digitando nas fileiras de mesas pretas (população equilibrada)
      for (const args of [
        [40, 4, 8, 'up', 0.16], [41, 5, 11, 'up', 0.2], [43, 6, 12, 'down', 0.24],
        [44, 5, 17, 'up', 0.3], [56, 3, 13, 'left', 0.24], [58, 7, 14, 'up', 0.2],
      ]) {
        const a = estudar(game, ...args);
        if (a) a.atento = true;
      }
      grupo(game, 46, [[6, 6, 'down', true], [6, 8, 'up', true]]);
      andante(game, 45, { pts: [[2.5, 2.3], [2.5, 3.4], [2.2, 8.8]], a: 'porta', b: 'parar', olhar: 'left', carrega: 'notebook', espera0: 3 });
    },
    sala2(game) {
      const jaleco = (i, body, skin, hair) => Object.assign({}, visual(i), {
        body, skin, hair, hairStyle: body === 'f' ? 'bun' : 'short', cap: null,
        shirt: '#354d59', pants: '#515b64', shoes: '#eceff3',
        glasses: false, earrings: false,
      });
      const docente = professor(game, 12.3, 6.5, 'left', 116, false, 'professorAnatomiaHumana');
      docente.acao = 'professorAula';
      // laboratório da saúde: alunos de jaleco estudam nas bancadas e conversam perto da mesa do professor
      estudar(game, 51, 8, 4, 'up', 0.45, { mochila: false, jaleco: true, visual: jaleco(51, 'm', '#d79b6a', '#2a1c16') });
      estudar(game, 50, 9, 3, 'down', 0.4, { mochila: false, jaleco: true, visual: jaleco(50, 'f', '#f0c7a2', '#8a5a32') });
      estudar(game, 55, 14, 3, 'up', 0.35, { mochila: false, jaleco: true, visual: jaleco(55, 'm', '#70462f', '#15120f') });
      grupo(game, 52, [[10.2, 7.4, 'right'], [11.6, 7.4, 'left']], (i) => ({
        mochila: false, jaleco: true, visual: jaleco(i, i % 2 ? 'f' : 'm', i % 2 ? '#b97750' : '#c68a5c', i % 2 ? '#241713' : '#4a2f1d'),
      }));
      andante(game, 54, { pts: [[8.5, 9.3], [8.5, 7.6], [2.6, 7.6], [2.6, 3.0]], a: 'porta', b: 'parar', olhar: 'left', jaleco: true, look: jaleco(54, 'f', '#a86b42', '#211613'), espera0: 4 });
    },
    sala3(game) {
      const jaleco = (i, body, skin, hair) => Object.assign({}, visual(i), {
        body, skin, hair, hairStyle: 'short', cap: null,
        shirt: '#f5f6f2', pants: '#515b64', shoes: '#eceff3',
        glasses: false, earrings: false,
      });
      estudar(game, 60, 3, 2, 'up', 0.4, { mochila: false, visual: jaleco(60, 'm', '#d79b6a', '#2a1c16') });
      estudar(game, 61, 6, 3, 'up', 0.34, { mochila: false, visual: jaleco(61, 'f', '#f0c7a2', '#8a5a32') });
      estudar(game, 62, 11, 2, 'up', 0.42, { mochila: false, visual: jaleco(62, 'm', '#70462f', '#15120f') });
      estudar(game, 63, 14, 4, 'up', 0.3, { mochila: false, visual: jaleco(63, 'f', '#b97750', '#241713') });
      andante(game, 94, {
        pts: [[2.2, 7.5], [2.2, 6.6], [15.3, 6.6], [15.3, 7.5], [2.2, 7.5]],
        a: 'parar', b: 'parar', olhar: 'left', espera0: 1,
        look: {
          body: 'f', skin: '#8f5438', hair: '#1b100b', hairStyle: 'afro',
          hat: 'headscarf', capColor: ROSA, shirt: '#f5f6f2',
          pants: '#515b64', shoes: '#eceff3', glasses: false, earrings: false,
        },
      });
    },
    sala4(game) {
      const jaleco = (i, body, skin, hair) => Object.assign({}, visual(i), {
        body, skin, hair, hairStyle: body === 'f' ? 'curly' : 'short', cap: null,
        shirt: '#f5f6f2', pants: '#515b64', shoes: '#eceff3',
        glasses: false, earrings: false,
      });
      estudar(game, 64, 3, 2, 'up', 0.34, { mochila: false, visual: jaleco(64, 'f', '#b97750', '#241713') });
      estudar(game, 65, 3, 5, 'up', 0.3, { mochila: false, visual: jaleco(65, 'm', '#d79b6a', '#2a1c16') });
      estudar(game, 66, 6, 2, 'up', 0.4, { mochila: false, visual: jaleco(66, 'm', '#70462f', '#15120f') });
      estudar(game, 67, 6, 7, 'up', 0.28, { mochila: false, visual: jaleco(67, 'f', '#f0c7a2', '#8a5a32') });
      estudar(game, 68, 11, 5, 'up', 0.36, { mochila: false, visual: jaleco(68, 'f', '#a86b42', '#211613') });
      estudar(game, 69, 14, 5, 'up', 0.32, { mochila: false, visual: jaleco(69, 'm', '#c68a5c', '#4a2f1d') });
      andante(game, 94, {
        pts: [[3, 1.4], [7, 5.4], [3, 1.4]],
        a: 'parar', b: 'parar', olhar: 'left', espera0: 1,
        look: {
          body: 'f', skin: '#f4dece', hair: '#d6b25e', hairStyle: 'afro',
          shirt: '#f5f6f2', pants: '#515b64', shoes: '#eceff3',
          glasses: false, earrings: false, hat: 'headscarf', capColor: '#e75480', cap: null,
        },
      });
    },
    sala5(game) {
      const jaleco = (i, body, skin, hair) => Object.assign({}, visual(i), {
        body, skin, hair, hairStyle: body === 'f' ? 'curly' : 'short', cap: null,
        shirt: '#354d59', pants: '#515b64', shoes: '#eceff3',
        glasses: false, earrings: false,
      });
      const docente = professor(game, 9.2, 7.3, 'up', 112, false, 'professorVeterinaria');
      docente.acao = 'professorAula';
      const turma = [
        [2, 2, 'left'], [5, 4, 'right'], [2, 6, 'left'],
        [7, 2, 'left'], [10, 4, 'right'], [7, 6, 'left'],
        [12, 2, 'left'], [12, 4, 'left'], [12, 6, 'left'], // (a bancada C não tem banquetas do lado de cá: é o corredor do armário)
      ];
      turma.forEach(([tx, ty, dir], i) => {
        const id = 150 + i;
        const aluno = estudar(game, id, tx, ty, dir, 0.3, {
          mochila: false, jaleco: true,
          visual: jaleco(id, i % 2 ? 'f' : 'm', ['#d79b6a', '#f0c7a2', '#70462f'][i % 3], ['#2a1c16', '#8a5a32', '#15120f'][i % 3]),
        });
        if (aluno) aluno.atento = true;
      });
    },
    sala3citologia(game) {
      professor(game, 2.4, 4.2, 'right', 97);
      let id = 200;
      for (const x of [5, 9, 13]) {
        for (const y of [2, 4, 6]) {
          for (const [tx, dir] of [[x - 1, 'right'], [x + 1, 'left']]) {
            const aluno = estudar(game, id++, tx, y, dir, 0.22 + (id % 4) * 0.04);
            if (aluno) aluno.atento = true;
          }
        }
      }
    },
    sala4Aula(game) { aulaTradicional(game, 113); },
    sala6Aula(game) { aulaTradicional(game, 114); },
    sala8Aula(game) { aulaTradicional(game, 115); },
    sala7(game) {
      professor(game, 13.4, 4.5, 'left', 95, false, 'professorSala7');
      estudar(game, 100, 3, 2, 'right', 0.3);
      estudar(game, 101, 4, 4, 'up', 0.24);
      estudar(game, 102, 10, 2, 'right', 0.32);
      estudar(game, 103, 11, 4, 'up', 0.28);
      estudar(game, 104, 3, 6, 'right', 0.26);
      estudar(game, 105, 4, 8, 'up', 0.3);
      estudar(game, 106, 10, 6, 'right', 0.34);
      estudar(game, 107, 11, 8, 'up', 0.25);
    },
    sala9(game) {
      andante(game, 93, {
        pts: [[3.5, 6.35], [12.5, 6.35], [12.5, 6.55], [3.5, 6.55]], // (a linha 5 tem as cadeiras da reunião: os pés não encostam)
        a: 'parar', b: 'parar', olhar: 'down', espera0: 1,
      });
      andante(game, 96, {
        pts: [[3.5, 6.7], [12.5, 6.7], [12.5, 6.92], [3.5, 6.92]],
        a: 'parar', b: 'parar', olhar: 'up', espera0: 1,
      });
    },
  };

  // quem está na lista da equipe (data/equipe.js) mostra a credencial no E, em vez de conversar
  const daEquipe = (a) => (a && DL.Equipe && DL.game && DL.game.map ? DL.Equipe.doNpc(DL.game.map.id, a.n) : null);
  DL.FacAlunos = {
    // (para o toque no celular: ui/credencial.js procura o NPC tocado)
    atores: () => (V ? V.alunos : []),
    // o item de fala de quem está na lista da equipe abre a credencial (faculdade.js, use)
    credencial(game, e) { const eq = e && daEquipe(e.aluno); if (!eq || !DL.Credencial) return false; DL.Credencial.abrir(game, eq, e.aluno); return true; },
    iniciar(game, cena) {
      V = {
        t: 0, alunos: [], grupos: [], bemVindos: [],
        nav: new DL.NpcNavigation(game.scene),
      };
      if (CENAS[cena]) CENAS[cena](game);
    },
    atualizar(game, dt) {
      if (!V) return;
      V.t += dt;
      V.nav.begin(dt);
      for (const g of V.grupos) {
        g.t -= dt;
        if (g.t <= 0) {
          let n = Math.floor(Math.random() * g.membros.length);
          if (n === g.fala && g.membros.length > 1) n = (n + 1) % g.membros.length;
          g.fala = n; g.t = rnd(2.5, 6); g.pausa = Math.random() < 0.2; // às vezes ficam todos quietos
        }
        if (g.andante) {
          const todosEsperam = g.membros.every((m) => m.estado === 'espera_grupo');
          const algumEspera = g.membros.some((m) => m.estado === 'espera_grupo');
          if (g.estado === 'anda') {
            g.desyncT = algumEspera && !todosEsperam ? (g.desyncT || 0) + dt : 0;
            if (todosEsperam || g.desyncT > 6) {
              g.estado = 'para';
              g.desyncT = 0;
              g.pauseT = rnd(3.5, 6.5);
              for (const m of g.membros) { m.estado = 'espera_grupo'; m.moving = false; }
            }
          } else if (g.estado === 'para') {
            g.pauseT -= dt;
            if (g.pauseT <= 0) {
              g.ida = !g.ida;
              g.estado = 'anda';
              for (const m of g.membros) { m.ida = g.ida; m.k = 1; m.estado = 'anda'; m.pose = null; m.bloqueadoT = 0; }
            }
          }
          continue;
        }
        g.membros.forEach((a, k) => {
          const boca = !g.pausa && k === g.fala && Math.floor(V.t * 5 + k) % 2 === 0;
          a.pose = a.assento ? (boca ? 'sitT' : 'sitR') : boca ? 'talk' : null;
        });
      }
      for (const a of V.alunos) {
        a.tick(dt);
        if (a.acao === 'estuda') {
          a.t -= dt;
          if (a.t <= 0) { a.pausa = !a.pausa; a.t = a.pausa ? rnd(1.2, 3.5) : rnd(2, 6); }
          if (a.atento && a.pausa) a.pose = Math.floor(V.t * 0.7 + a.n) % 3 === 0 ? 'sitL' : 'sitR';
          else a.pose = a.pausa ? 'sitR' : Math.floor((V.t + a.n * 0.37) / a.ritmo) % 2 ? 'sitA' : 'sitB';
        } else if (a.acao === 'professorAula') {
          a.x = a.localFixo.x;
          a.y = a.localFixo.y;
          a.moving = false;
          // alterna entre apontar para a projeção do DataLab (esquerda) e explicar para a turma (direita)
          const fase = V.t % 9;
          if (fase < 3.6) {
            a.dir = 'left';
            a.pose = Math.floor(V.t * 2.2) % 2 ? 'pointUp' : 'point';
          } else {
            a.dir = 'right';
            a.pose = Math.floor(V.t * 2.4) % 3 === 0 ? 'gesture' : (Math.floor(V.t * 4) % 2 ? 'talk' : null);
          }
          a.e.ix = a.x; a.e.iy = a.y; a.e.py = a.y - 8;
        } else if (a.acao === 'professor') {
          a.x = a.localFixo.x;
          a.y = a.localFixo.y;
          a.moving = false;
          a.pose = Math.floor(V.t * 0.8) % 2 ? 'talk' : null;
          a.e.ix = a.x;
          a.e.iy = a.y;
          a.e.py = a.y - 8;
        } else if (a.acao === 'celular') {
          a.x = a.localFixo.x;
          a.y = a.localFixo.y;
          a.moving = false;
          a.pose = 'phone';
          a.e.ix = a.x; a.e.iy = a.y; a.e.py = a.y - 8;
        } else if (a.acao === 'bemvindo') {
          a.x = a.localFixo.x;
          a.y = a.localFixo.y;
          a.moving = false;
          a.pose = Math.floor(V.t * 0.8) % 2 ? 'talk' : null;
          a.e.ix = a.x;
          a.e.iy = a.y;
          a.e.py = a.y - 8;
        } else if (a.acao === 'anda') {
          passo(a, dt, game);
          a.e.ix = a.hidden || a.estado === 'sai' ? null : a.x;
          a.e.iy = a.y; a.e.py = a.y - 8;
        }
      }
    },
    // quem está à vista e pode abrir uma porta (para animarPortas)
    perto() { return V ? V.alunos.filter((a) => a.acao === 'anda' && !a.hidden) : []; },
    // aluno mais próximo do jogador (para conversar com E)
    pertoDoJogador(p, maxDist) {
      if (!V || !p) return null;
      let best = null, bd = maxDist || 22;
      for (const a of V.alunos) {
        if (a.hidden || a.estado === 'sai') continue;
        const d = Math.hypot(a.x - p.x, a.y - p.y);
        if (d < bd) { bd = d; best = a; }
      }
      return best;
    },
    conversar(game, a) {
      if (!a) return;
      const eq = daEquipe(a);
      if (eq && DL.Credencial) return DL.Credencial.abrir(game, eq, a);
      const falas = [
        'Já bebeu água no bebedouro do corredor?',
        'No quadro de giz do corredor dá para desenhar de verdade!',
        'Alguém deixou um violão ali no lounge; bora tocar!',
        'O Lab de ADS está com código rodando no VS Code.',
        'Canaã dos Carajás hoje está com um clima ótimo!',
        'Foque nos estudos, pois daqui a pouco tem intervalo!',
      ];
      // os funcionários falam as frases deles; quem está sentado não vira (a cadeira não gira junto)
      const f = FUNCIONARIOS[a.n], lista = a.falaKey && FALAS[a.falaKey] ? FALAS[a.falaKey] : f ? FALAS[f.fala] : a.acao === 'bemvindo' ? FALAS.bemvindo : falas;
      const msg = lista[Math.floor(Math.random() * lista.length)];
      if (!a.assento && a.acao !== 'professorAula') a.dir = DL.dirOf(game.player.x - a.x, game.player.y - a.y);
      if (a.acao === 'anda') { a.estado = 'para'; a.t = 2.2; a.moving = false; }
      if (DL.sfx) DL.sfx.blip();
      if (DL.fx) DL.fx.burst(a.x, a.y, 26, 'spark');
      const nome = f ? f.cargo.replace(/^[ao] /, '') : a.acao === 'professorAula' ? 'professor' : a.acao === 'bemvindo' ? 'recepção' : 'aluno';
      game.toast(nome[0].toUpperCase() + nome.slice(1) + ': “' + msg + '”');
    },
    // como o aluno/funcionário aparece na dica da tecla E
    rotulo(a) { const eq = daEquipe(a); if (eq) return 'Ver credencial – ' + eq.nome; const f = FUNCIONARIOS[a.n]; return f ? 'Falar com ' + f.cargo : a.acao === 'professorAula' ? 'Falar com o professor' : a.acao === 'bemvindo' ? 'Falar com a recepção' : 'Conversar com aluno'; },
    // o "..." em cima de quem está falando
    desenharFalas(g, sc) {
      if (!V) return;
      const quem = [];
      for (const gr of V.grupos) if (!gr.pausa && gr.membros[gr.fala] && !gr.membros[gr.fala].hidden) quem.push(gr.membros[gr.fala]);
      for (const a of V.alunos) if (a.acao === 'anda' && a.estado === 'para' && !a.emGrupo) quem.push(a);
      const professores = V.alunos.filter((a) => (a.acao === 'professor' || a.acao === 'professorAula') && !a.silencioso);
      const bemVindos = V.bemVindos || [];
      if (!quem.length && !professores.length && !bemVindos.length) return;
      DL.isoKit.isoT(g, sc);
      const branco = 'rgba(255,255,255,0.88)';
      for (const a of quem) {
        const X = Math.round(IX(a.x, a.y)), Y = Math.round(IY(a.x, a.y, a.z || 0)) - (a.assento ? 30 : 38);
        R(g, X - 5, Y - 4, 11, 6, branco); R(g, X - 1, Y + 2, 2, 1, branco);
        for (let k = 0; k < 3; k++) R(g, X - 3 + k * 3, Y - 2, 1, 1, Math.floor(V.t * 3) % 3 >= k ? '#3b4250' : '#b8bec7');
      }
      // professores e recepção: texto nítido em HTML (engine/baloes.js), posição vinda do mundo
      if (!DL.Baloes) return;
      professores.forEach((a, i) => {
        const falasProf = FALAS[a.falaKey || 'professor'];
        DL.Baloes.dizer('fac-prof-' + i, sc, a, falasProf[Math.floor(V.t / 4.2) % falasProf.length], { alto: 42 });
      });
      if (bemVindos.length) {
        const bx = bemVindos.reduce((s, a) => s + a.x, 0) / bemVindos.length;
        const by = bemVindos.reduce((s, a) => s + a.y, 0) / bemVindos.length;
        DL.Baloes.dizer('fac-bemvindo', sc, { x: bx, y: by }, FALAS.bemvindo[0], { alto: 38, prioridade: 1 });
      }
    },
  };
})();
