/* Venti Experience — quadra de futsal acessada pela bola da Sala 4. */
(function () {
  'use strict';
  const DL = window.DL, T = DL.T, K = DL.isoKit;
  const W = 26, H = 18, COURT = { x: 5, y: 5, w: 16, h: 8 };
  const tiles = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) =>
    x === 0 || y === 0 || x === W - 1 || y === H - 1 ? '#' : '.').join(''));

  function pintarQuadra(canvas) {
    const g = canvas.getContext('2d');
    if (!g) throw new Error('Não foi possível desenhar o piso da quadra.');
    const areaX = T, areaY = T, areaW = (W - 2) * T, areaH = (H - 2) * T;
    const x0 = COURT.x * T + 2, y0 = COURT.y * T + 2;
    const x1 = (COURT.x + COURT.w) * T - 2, y1 = (COURT.y + COURT.h) * T - 2;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    g.save();
    g.fillStyle = '#147b43';
    g.fillRect(areaX, areaY, areaW, areaH);
    for (let y = areaY; y < areaY + areaH; y += 32) {
      g.fillStyle = ((y / 32) | 0) % 2 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.025)';
      g.fillRect(areaX, y, areaW, 16);
    }

    g.fillStyle = '#df6f1c';
    g.fillRect(x0, y0, x1 - x0, y1 - y0);
    for (let x = x0 + 16; x < x1; x += 32) {
      g.fillStyle = ((x / 32) | 0) % 2 ? 'rgba(255,206,132,0.045)' : 'rgba(120,49,12,0.035)';
      g.fillRect(x, y0, 16, y1 - y0);
    }

    g.strokeStyle = '#f5f2df';
    g.lineWidth = 1.5;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeRect(x0, y0, x1 - x0, y1 - y0);
    g.beginPath();
    g.moveTo(cx, y0);
    g.lineTo(cx, y1);
    g.stroke();
    g.beginPath();
    g.ellipse(cx, cy, 17, 17, 0, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#f5f2df';
    for (const x of [cx, x0 + 34, x1 - 34]) {
      g.beginPath();
      g.arc(x, cy, 1.5, 0, Math.PI * 2);
      g.fill();
    }
    const areaDepth = 35, areaHalf = 29;
    g.strokeRect(x0, cy - areaHalf, areaDepth, areaHalf * 2);
    g.strokeRect(x1 - areaDepth, cy - areaHalf, areaDepth, areaHalf * 2);
    g.setLineDash([4, 3]);
    g.beginPath();
    g.arc(x0 + areaDepth, cy, 27, -Math.PI / 2, Math.PI / 2);
    g.stroke();
    g.beginPath();
    g.arc(x1 - areaDepth, cy, 27, Math.PI / 2, Math.PI * 1.5);
    g.stroke();
    g.setLineDash([]);
    g.restore();
  }

  function desenharTraves(g, sc, e) {
    const x = e.id === 'TRAVE-ESQUERDA' ? e.px + 2 : e.px - 2, cy = e.py + 8, z = 1, half = 17;
    K.isoT(g, sc);
    for (const dy of [-half, half]) {
      K.line(g, [x, cy + dy, z], [x, cy + dy, z + 13], '#f4f3e7', 1.5);
    }
    K.line(g, [x, cy - half, z + 13], [x, cy + half, z + 13], '#f4f3e7', 1.5);
    K.line(g, [x, cy - half, z + 1], [x, cy + half, z + 1], '#8e9690', 0.8);
    for (let dy = -half + 5; dy < half; dy += 7) {
      K.line(g, [x, cy + dy, z + 1], [x, cy + dy, z + 12], 'rgba(223,232,218,0.55)', 0.55);
    }
  }

  function desenharCerca(g, sc, e) {
    K.isoT(g, sc);
    const frente = e.axis === 'x';
    const x0 = frente ? e.px + 2 : e.px - 2;
    const x1 = frente ? e.px + e.tw * T - 2 : x0;
    const y0 = frente ? e.py - 2 : e.py;
    const y1 = frente ? y0 : e.py + e.th * T - 2;
    const postes = frente ? x1 - x0 : y1 - y0;
    for (const z of [2, 8, 16]) K.line(g, [x0, y0, z], [x1, y1, z], '#b9c5b9', z === 16 ? 1.2 : 0.75);
    for (let d = 0; d <= postes; d += 8) {
      const x = frente ? x0 + d : x0, y = frente ? y0 : y0 + d;
      K.line(g, [x, y, 2], [x, y, 16], '#aab6ab', 0.55);
    }
  }

  function desenharSaida(g, sc, e) {
    const x = e.px + 8, y = e.py + 8;
    K.isoT(g, sc);
    K.box(g, x - 6, y - 3, x + 6, y + 3, 0, 3, { s: '#35433b', e: '#29372f', t: '#75877a' });
    K.box(g, x - 4, y - 2, x + 4, y + 2, 3, 19, { s: '#3f9e66', e: '#276b46', t: '#a5e0b3' });
    K.box(g, x - 2, y - 1, x + 2, y + 1, 19, 21, { s: '#29734a', e: '#1e5838', t: '#d9f3dd' });
  }

  function desenharMesaXadrez(g, sc, e) {
    K.isoT(g, sc);
    const x0 = e.px + 2, y0 = e.py + 2, x1 = e.px + e.tw * T - 2, y1 = e.py + e.th * T - 2;
    for (const [x, y] of [[x0 + 2, y0 + 2], [x1 - 5, y0 + 2], [x0 + 2, y1 - 5], [x1 - 5, y1 - 5]]) {
      K.box(g, x, y, x + 3, y + 3, 0, 15, { s: '#513c2b', e: '#3e2d21', t: '#765638' });
    }
    K.box(g, x0, y0, x1, y1, 15, 18, { s: '#533a28', e: '#392719', t: '#8b6842' });
    const bx = e.px + 4, by = e.py + 4, tamanho = 24, casa = tamanho / 8;
    K.box(g, bx - 1, by - 1, bx + tamanho + 1, by + tamanho + 1, 18, 19,
      { s: '#3f2b1d', e: '#2c1f16', t: '#4b321f' });
    const pecas = ['rnbqkbnr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RNBQKBNR'];
    for (let linha = 0; linha < 8; linha++) {
      for (let coluna = 0; coluna < 8; coluna++) {
        const x = bx + coluna * casa, y = by + linha * casa;
        const claro = (linha + coluna) % 2 === 0;
        K.poly(g, [[x, y, 19], [x + casa, y, 19], [x + casa, y + casa, 19], [x, y + casa, 19]],
          claro ? '#dfd0aa' : '#4b654f');
        const peca = pecas[linha][coluna];
        if (peca !== '.') {
          const cx = x + casa / 2, cy = y + casa / 2, branca = peca === peca.toUpperCase();
          K.box(g, cx - 0.7, cy - 0.7, cx + 0.7, cy + 0.7, 19, 21,
            branca ? { s: '#f5ead0', e: '#c4ae80', t: '#fff8e8' } : { s: '#1e2923', e: '#121a16', t: '#33443a' });
        }
      }
    }
  }

  function desenharCadeiraXadrez(g, sc, e) {
    K.isoT(g, sc);
    const x = e.px, y = e.py;
    for (const [dx, dy] of [[3, 3], [11, 3], [3, 11], [11, 11]]) {
      K.box(g, x + dx, y + dy, x + dx + 2, y + dy + 2, 0, 7,
        { s: '#65472c', e: '#49331f', t: '#89623b' });
    }
    K.box(g, x + 2, y + 2, x + 14, y + 14, 7, 9,
      { s: '#a2703d', e: '#80562f', t: '#c49155' });
    const encostoY = e.face === 'S' ? y + 1 : y + 12;
    K.box(g, x + 2, encostoY, x + 14, encostoY + 2, 9, 21,
      { s: '#694728', e: '#53391f', t: '#a57441' });
  }

  const items = [
    { id: 'TRAVE-ESQUERDA', kind: 'quadra-trave', tx: COURT.x, ty: 8, tw: 1, th: 2, solid: true,
      isoRect: [COURT.x * T - 1, 8 * T - 1, COURT.x * T + 1, 10 * T + 1], isoH: 17, drawIso: desenharTraves },
    { id: 'TRAVE-DIREITA', kind: 'quadra-trave', tx: COURT.x + COURT.w, ty: 8, tw: 1, th: 2, solid: true,
      isoRect: [(COURT.x + COURT.w) * T - 1, 8 * T - 1, (COURT.x + COURT.w) * T + 1, 10 * T + 1], isoH: 17, drawIso: desenharTraves },
    { id: 'CERCA-FRENTE', kind: 'quadra-cerca', tx: COURT.x, ty: COURT.y + COURT.h, tw: COURT.w, th: 1,
      axis: 'x', solid: true, isoRect: [COURT.x * T, (COURT.y + COURT.h) * T, (COURT.x + COURT.w) * T, (COURT.y + COURT.h) * T + 1],
      isoH: 19, drawIso: desenharCerca },
    { id: 'CERCA-LATERAL', kind: 'quadra-cerca', tx: COURT.x + COURT.w, ty: COURT.y, tw: 1, th: COURT.h,
      axis: 'y', solid: true, isoRect: [(COURT.x + COURT.w) * T, COURT.y * T, (COURT.x + COURT.w) * T + 1, (COURT.y + COURT.h) * T],
      isoH: 19, drawIso: desenharCerca },
    { id: 'XADREZ-MESA', kind: 'table', tx: 22, ty: 2, tw: 2, th: 2, solid: true, useWhenSeated: true,
      ix: 23 * T + 8, iy: 3 * T + 8, useDist: 64, isoH: 21, drawIso: desenharMesaXadrez },
    { id: 'XADREZ-CADEIRA-JOGADOR', kind: 'xadrez-cadeira', tx: 22, ty: 1, face: 'S', solid: false, isoH: 22, drawIso: desenharCadeiraXadrez },
    { id: 'XADREZ-CADEIRA-NPC', kind: 'xadrez-cadeira', tx: 22, ty: 4, face: 'N', solid: true, /* (correção: dava para atravessar a cadeira do adversário) */ isoH: 22, drawIso: desenharCadeiraXadrez },
    { id: 'PROFESSOR-VOLEI', kind: 'volei-interacao', tx: 13, ty: 6, solid: false, drawIso: () => null, useDist: 30 },
    { id: 'VOLTAR-SALA-4', kind: 'quadra-saida', tx: 2, ty: 8, solid: false, drawIso: desenharSaida, isoH: 23, useDist: 28 },
  ];

  let uniformeTemporario = null, aquecimento = null;

  function vestirJogador(game) {
    const jogador = game.player;
    if (!jogador || typeof DL.makeSheet !== 'function') return;
    if (uniformeTemporario && uniformeTemporario.jogador === jogador) {
      if (jogador.look !== uniformeTemporario.look) {
        jogador.look = uniformeTemporario.look;
        jogador.sheet = DL.makeSheet(uniformeTemporario.look);
        jogador._poseCache = null;
      }
      return;
    }

    restaurarUniformeJogador();
    const lookAtual = DL.Avatar && typeof DL.Avatar.atual === 'function' && typeof DL.Avatar.look === 'function'
      ? DL.Avatar.look(DL.Avatar.atual())
      : jogador.look;
    const uniforme = Object.assign({}, lookAtual || jogador.look, {
      shirt: '#1c704d',
      listras: '#f4f3e8',
      pants: '#e8e4d7',
      shorts: '#e8e4d7',
      shoes: '#f4f3e8',
      badge: null,
      lanyard: null,
      vest: null,
      cap: null,
    });
    uniformeTemporario = {
      jogador,
      look: uniforme,
      lookOriginal: jogador.look,
      sheetOriginal: jogador.sheet,
      poseCacheOriginal: jogador._poseCache,
    };
    jogador.look = uniforme;
    jogador.sheet = DL.makeSheet(uniforme);
    jogador._poseCache = null;
  }

  function restaurarUniformeJogador() {
    if (!uniformeTemporario) return;
    const salvo = uniformeTemporario;
    const lookAtual = DL.Avatar && typeof DL.Avatar.meuLook === 'function' ? DL.Avatar.meuLook()
      : DL.Avatar && typeof DL.Avatar.atual === 'function' && typeof DL.Avatar.look === 'function'
      ? DL.Avatar.look(DL.Avatar.atual())
      : salvo.lookOriginal;
    const look = lookAtual || salvo.lookOriginal;
    salvo.jogador.look = look;
    salvo.jogador.sheet = look === salvo.lookOriginal ? salvo.sheetOriginal : DL.makeSheet(look);
    salvo.jogador._poseCache = look === salvo.lookOriginal ? salvo.poseCacheOriginal : null;
    uniformeTemporario = null;
  }

  function lookAluno(body, skin, hair, hairStyle, shirt, shorts, listras) {
    return { body, skin, hair, hairStyle, shirt, listras, pants: shorts, shorts, shoes: '#eceff3' };
  }

  function colocarPessoas(game) {
    const pessoas = [
      { x: 7, y: 7, dir: 'right', atividade: 'corrida', rota: [[7, 7], [10, 7], [10, 11], [7, 11]], velocidade: 25,
        look: lookAluno('f', '#f2c8a0', '#1d1612', 'ponytail', '#e8c15a', '#3a4a6a', '#fff8df') },
      { x: 16, y: 7, dir: 'left', atividade: 'corrida', rota: [[16, 7], [19, 7], [19, 11], [16, 11]], velocidade: 24,
        look: lookAluno('m', '#c68a5c', '#4a2f1d', 'curly', '#c4553c', '#232a36', '#f4e8d9') },
      { x: 11, y: 9, dir: 'right', atividade: 'corrida', rota: [[11, 9], [15, 9]], velocidade: 22,
        look: lookAluno('m', '#e0ac7e', '#121014', 'buzz', '#1f7f96', '#4b4b4b', '#e5f3ed') },
      { x: 11, y: 11, dir: 'right', atividade: 'corrida', rota: [[11, 11], [15, 11]], velocidade: 23,
        look: lookAluno('f', '#a86b42', '#7a4e2a', 'bun', '#8e5cc4', '#3a4a6a', '#f0e9fa') },
      { x: 6, y: 6, dir: 'down', atividade: 'alongamento',
        look: lookAluno('m', '#b97750', '#2a1c16', 'short', '#2f6d8b', '#273746', '#f4f3e8') },
      { x: 20, y: 6, dir: 'down', atividade: 'alongamento',
        look: lookAluno('f', '#d6a77a', '#4a2f1d', 'ponytail', '#e27a36', '#303c4b', '#fff0dc') },
      { x: 6, y: 12, dir: 'up', atividade: 'alongamento',
        look: lookAluno('m', '#9d6242', '#1d1612', 'buzz', '#278878', '#263c35', '#e5f3ed') },
      { x: 20, y: 12, dir: 'up', atividade: 'aquecimento',
        look: lookAluno('f', '#f2c8a0', '#351c2a', 'bun', '#cf4d65', '#3a3042', '#fce8ee') },
      { x: 10, y: 6, dir: 'down', atividade: 'aquecimento',
        look: lookAluno('m', '#d19a70', '#34241c', 'short', '#376bba', '#273746', '#e8efff') },
      { x: 16, y: 6, dir: 'down', atividade: 'aquecimento',
        look: lookAluno('f', '#b87951', '#211711', 'ponytail', '#74a844', '#354b2b', '#f1f5df') },
    ];
    const fasesAlongamento = [
      { pose: 'reach', duracao: 2.4 }, { pose: null, duracao: 0.6 },
      { pose: 'wave', duracao: 2.4 }, { pose: null, duracao: 0.6 },
    ];
    const fasesAquecimento = [
      { pose: 'warmupA', duracao: 0.35 }, { pose: 'warmupB', duracao: 0.35 },
    ];
    const alunos = [];
    const professor = new DL.Actor({
      body: 'm', skin: '#b97750', hair: '#2a1c16', hairStyle: 'short',
      shirt: '#2f6d8b', listras: '#f4f3e8', pants: '#273746', shorts: '#273746', shoes: '#eceff3',
    }, 13 * T + 8, 6 * T + 8, 'down');
    professor.pose = 'talk';
    professor.navIgnore = true;
    game.scene.drawables.push(professor);

    for (const pessoa of pessoas) {
      const ator = new DL.Actor(pessoa.look, pessoa.x * T + 8, pessoa.y * T + 8, pessoa.dir);
      ator.atividadeQuadra = pessoa.atividade;
      const fases = pessoa.atividade === 'alongamento' ? fasesAlongamento : fasesAquecimento;
      const pontos = pessoa.rota && pessoa.rota.map(([x, y]) => ({ x: x * T + 8, y: y * T + 10 }));
      const rotina = {
        ator,
        atividade: pessoa.atividade,
        pontos,
        alvo: 1,
        velocidade: pessoa.velocidade,
        fases,
        fase: 0,
        tempo: fases[0].duracao,
      };
      if (pontos) ator.pose = null;
      else {
        ator.navIgnore = true;
        ator.pose = fases[0].pose;
      }
      alunos.push(rotina);
      game.scene.drawables.push(ator);
    }

    const limite = {
      x0: COURT.x * T + 10,
      y0: COURT.y * T + 10,
      x1: (COURT.x + COURT.w) * T - 10,
      y1: (COURT.y + COURT.h) * T - 10,
    };
    aquecimento = {
      nav: new DL.NpcNavigation(game.scene, {
        canWalk: (x, y) => x >= limite.x0 && x <= limite.x1 && y >= limite.y0 && y <= limite.y1,
      }),
      alunos,
    };
    const interacao = game.world.byId['PROFESSOR-VOLEI'];
    if (interacao) { interacao.ix = 13 * T + 8; interacao.iy = 6 * T + 8; }
    const jogadorDaMesa = new DL.Actor({
      body: 'm', skin: '#bd805d', hair: '#2c211c', hairStyle: 'curly',
      shirt: '#315f91', listras: '#edf2f4', pants: '#263747', shorts: '#263747', shoes: '#eceff3',
    }, 22 * T + 8, 4 * T + 8, 'up');
    jogadorDaMesa.pose = 'sitR';
    jogadorDaMesa.z = 8;
    jogadorDaMesa.navIgnore = true;
    game.scene.drawables.push(jogadorDaMesa);
  }

  function atualizarAquecimento(dt) {
    if (!aquecimento) return;
    const delta = Math.max(0, Math.min(Number(dt) || 0, 0.1));
    if (!delta) return;
    aquecimento.nav.begin(delta);
    for (const rotina of aquecimento.alunos) {
      if (rotina.pontos) {
        const alvo = rotina.pontos[rotina.alvo];
        const status = aquecimento.nav.move(rotina.ator, alvo, rotina.velocidade, delta);
        if (status === 'arrived') {
          rotina.alvo = (rotina.alvo + 1) % rotina.pontos.length;
          rotina.ator.pose = null;
        }
        continue;
      }

      rotina.tempo -= delta;
      if (rotina.tempo <= 0) {
        rotina.fase = (rotina.fase + 1) % rotina.fases.length;
        rotina.tempo += rotina.fases[rotina.fase].duracao;
        rotina.ator.pose = rotina.fases[rotina.fase].pose;
      }
    }
  }

  function pararAquecimento(game) {
    if (!aquecimento) return;
    for (const rotina of aquecimento.alunos) aquecimento.nav.forget(rotina.ator);
    if (game && game.scene && game.scene.npcNavigation === aquecimento.nav) game.scene.npcNavigation = null;
    aquecimento = null;
  }

  function desenharDestaqueProfessor(g, sc) {
    K.isoT(g, sc);
    const x = 13 * T + 8, y = 6 * T + 8;
    const bx = Math.round(x - y - 5), by = Math.round((x + y) / 2 - 47 + Math.sin((sc.t || 0) * 4) * 1.5);
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.fillRect(bx + 1, by + 2, 11, 15);
    g.fillStyle = '#ffd54a';
    g.fillRect(bx, by, 11, 14);
    g.fillStyle = '#754214';
    g.fillRect(bx + 1, by + 1, 9, 12);
    g.fillStyle = '#fff0a8';
    g.fillRect(bx + 2, by + 2, 7, 10);
    g.fillStyle = '#754214';
    g.font = 'bold 12px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('!', bx + 5.5, by + 7);
    g.fillStyle = '#ffd54a';
    g.fillRect(bx + 4, by + 14, 3, 2);
  }

  DL.registerMap({
    id: 'quadra-futsal',
    name: 'Quadra de futsal',
    tiles,
    items,
    spawn: [4, 9],
    spawnDir: 'right',
    portals: [],
    rooms: [{ x: 1, y: 1, w: W - 2, h: H - 2,
      style: { wall: 'quadra-futsal', wallColor: '#deddd2', light: 'bright' } }],
    camera: { tilesWide: 20, minTilesHigh: 9, pixelH: 480, minS: 2 },
    enter(game) {
      if (typeof DL.NpcNavigation !== 'function') throw new Error('A navegação dos alunos da quadra não carregou.');
      DL.FacKit.prepararSalas(game);
      DL.FacKit.esconderMissao(true);
      pintarQuadra(game.scene.floor);
      colocarPessoas(game);
      vestirJogador(game);
      game.world.byId['VOLTAR-SALA-4'].ix = 2 * T + 8;
      game.world.byId['VOLTAR-SALA-4'].iy = 8 * T + 8;
      game.toast('Quadra de futsal');
    },
    leave(game) {
      if (DL.Volei && DL.Volei.aberto()) DL.Volei.fechar();
      if (DL.Xadrez && DL.Xadrez.aberto()) DL.Xadrez.fechar();
      pararAquecimento(game);
      restaurarUniformeJogador();
      DL.FacKit.esconderMissao(false);
    },
    update(game, dt) {
      vestirJogador(game);
      atualizarAquecimento(dt);
    },
    overlay(g, sc) {
      desenharDestaqueProfessor(g, sc);
    },
    background(g) {
      g.fillStyle = '#5c6159';
      g.fillRect(0, 0, g.canvas.width, g.canvas.height);
    },
    useLabel(game, e) {
      const cadeiraJogador = game.world.byId['XADREZ-CADEIRA-JOGADOR'];
      if (e.id === 'XADREZ-CADEIRA-JOGADOR') return game.player && game.player.sitting === cadeiraJogador ? '' : 'Sentar para jogar xadrez';
      if (e.id === 'XADREZ-MESA') return game.player && game.player.sitting === cadeiraJogador ? 'Jogar xadrez com Rafa' : '';
      if (e.id === 'PROFESSOR-VOLEI') return 'Desafiar o professor no vôlei';
      return e.id === 'VOLTAR-SALA-4' ? 'Voltar para a sala de Educação Física' : '';
    },
    use(game, e) {
      if (e.id === 'XADREZ-CADEIRA-JOGADOR') {
        game.sit(e);
        return;
      }
      if (e.id === 'XADREZ-MESA') {
        const cadeiraJogador = game.world.byId['XADREZ-CADEIRA-JOGADOR'];
        if (!game.player || game.player.sitting !== cadeiraJogador) {
          game.toast('Sente-se na cadeira para jogar xadrez.');
          return;
        }
        if (!DL.Xadrez) throw new Error('O desafio de xadrez não carregou.');
        return DL.Xadrez.abrir(game);
      }
      if (e.id === 'PROFESSOR-VOLEI') {
        if (!DL.Volei) throw new Error('O desafio de vôlei não carregou.');
        return DL.Volei.abrir(game);
      }
      if (e.id !== 'VOLTAR-SALA-4') return;
      if (DL.sfx) DL.sfx.blip();
      game.goTo('faculdade-sala4-aula', [10, 2]);
    },
  });
})();
