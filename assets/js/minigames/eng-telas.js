/* Trivento Experience — as TELAS dos minigames de ENGENHARIA (Ponte, Acenda a cidade, Engrenagens), em cima do
   módulo comum dos minigames (ui-minigame.js, DL.MG): a mesma janela, barra do topo, fundo, fonte, botões,
   resultado, medalhas e figurinhas da Biomedicina.

   Daqui: as figurinhas da Engenharia (salvas em 'venti-minigames-figurinhas'), a partida de cada minigame (fases,
   cronômetro, dicas, ferramentas) e as telas FASES (o começo) e JOGO. O resultado, a figurinha e o álbum são as
   telas prontas do módulo comum.

   As estrelas: 1 por vencer + 1 pela velocidade (até o tempo-alvo da fase: fase.tempo.alvo, ou um terço do
   caminho entre o "ouro" e o "limite") + 1 pelo critério do jogo (def.resultado: orçamento, curto, erros).
   O XP, os recordes, o progresso e o ranking são os de sempre (comum.js): nada disso mudou de valor. */
(function () {
  'use strict';
  const DL = window.DL, E = DL.MiniEng, MG = DL.MG;
  if (!E || !MG) return;
  const C = MG.COR, R = MG.R, Px = () => DL.Bio.Px, Arte = () => DL.Bio.Arte;
  const ALT = MG.ALT_BARRA, LW = E.LW, LH = E.LH, U = MG.U;
  const clamp = MG.clamp, escreve = MG.escreve, cabe = MG.cabe;
  const SESS = {}; // id → a partida de cada minigame (fica montada enquanto a página está aberta)
  let A0 = null;   // a partida aberta agora

  /* ================================================================ as FIGURINHAS da Engenharia */
  // 3 por minigame, uma por fase: a da fase difícil é a LENDÁRIA (só sai no Difícil)
  const FIGURINHAS = [
    { id: 'eng_ponte_madeira', jogo: 'ponte', fase: 0, nome: 'Ponte de Madeira', raridade: 'comum', desenho: 'eng_ponte_madeira',
      frase: 'A madeira é leve e barata, mas aguenta pouco: boa para vãos curtos.' },
    { id: 'eng_ponte_trelica', jogo: 'ponte', fase: 1, nome: 'Ponte Treliçada', raridade: 'rara', desenho: 'eng_ponte_trelica',
      frase: 'Triângulos não se deformam: a treliça aguenta muito peso com pouco material.' },
    { id: 'eng_ponte_estaiada', jogo: 'ponte', fase: 2, nome: 'Ponte Estaiada', raridade: 'lendaria', desenho: 'eng_ponte_estaiada',
      frase: 'Cabos presos num mastro seguram a pista. Ex.: a Ponte Octavio Frias, em São Paulo.' },
    { id: 'eng_poste', jogo: 'cidade', fase: 0, nome: 'Rede Elétrica', raridade: 'comum', desenho: 'eng_poste',
      frase: 'Os fios levam a energia da usina até as casas, de poste em poste.' },
    { id: 'eng_trafo', jogo: 'cidade', fase: 1, nome: 'Transformador', raridade: 'rara', desenho: 'eng_trafo',
      frase: 'Baixa a alta tensão da linha para a tensão segura das casas (127 V ou 220 V).' },
    { id: 'eng_usina', jogo: 'cidade', fase: 2, nome: 'Usina', raridade: 'lendaria', desenho: 'eng_usina',
      frase: 'Na hidrelétrica, a água em queda gira as turbinas. Itaipu é uma das maiores do mundo.' },
    { id: 'eng_engrenagem', jogo: 'engrenagens', fase: 0, nome: 'Engrenagem', raridade: 'comum', desenho: 'eng_engrenagem',
      frase: 'Os dentes se encaixam e passam o giro adiante, no sentido contrário.' },
    { id: 'eng_esteira', jogo: 'engrenagens', fase: 1, nome: 'Esteira', raridade: 'rara', desenho: 'eng_esteira',
      frase: 'Leva as peças pela fábrica; a velocidade certa vem da relação das engrenagens.' },
    { id: 'eng_cambio', jogo: 'engrenagens', fase: 2, nome: 'Caixa de Câmbio', raridade: 'lendaria', desenho: 'eng_cambio',
      frase: 'Troca a relação das engrenagens: força para arrancar, velocidade na estrada.' },
  ];
  const figDa = (jogo, fase) => FIGURINHAS.find((f) => f.jogo === jogo && f.fase === fase) || null;
  const Figurinhas = MG.Colecao('venti-minigames-figurinhas', FIGURINHAS);

  // os desenhos (16 × 16 "pixels grandes", ampliados pelo tamanho da carta: MG.fig16)
  const fig = MG.fig16;
  const AGUA = (r, y) => { r(0, y, 16, 16 - y, '#3d7fd6'); r(2, y + 1, 3, 1, '#9cc6ff'); r(10, y + 2, 3, 1, '#9cc6ff'); };
  const BARRANCOS = (r, y) => { r(0, y, 3, 16 - y, '#8a5a3a'); r(0, y, 3, 1, '#3fae5a'); r(13, y, 3, 16 - y, '#8a5a3a'); r(13, y, 3, 1, '#3fae5a'); };
  function disco16(r, cx, cy, raio, cor) { for (let y = -raio; y <= raio; y++) { const w = Math.round(Math.sqrt(raio * raio - y * y)); r(cx - w, cy + y, 2 * w + 1, 1, cor); } }
  const DESENHOS = {
    eng_ponte_madeira: fig((r, ln) => {
      AGUA(r, 12); BARRANCOS(r, 9);
      r(1, 8, 14, 1, '#9a6634'); r(1, 9, 14, 1, '#5c3a24');
      r(4, 4, 9, 1, '#9a6634');
      ln(2, 8, 4, 4, '#9a6634'); ln(4, 4, 6, 8, '#c08850'); ln(6, 8, 8, 4, '#9a6634'); ln(8, 4, 10, 8, '#c08850'); ln(10, 8, 12, 4, '#9a6634'); ln(12, 4, 14, 8, '#c08850');
    }),
    eng_ponte_trelica: fig((r, ln) => {
      AGUA(r, 12); BARRANCOS(r, 9);
      r(1, 9, 14, 1, '#363b45'); r(1, 10, 14, 1, '#5d6573');
      r(3, 3, 10, 1, '#6f86a6');
      for (const x of [3, 6, 9, 12]) r(x, 3, 1, 6, '#6f86a6');
      ln(3, 8, 6, 3, '#a3b6d0'); ln(6, 8, 9, 3, '#a3b6d0'); ln(9, 3, 12, 8, '#a3b6d0'); ln(12, 3, 15, 8, '#a3b6d0'); ln(0, 8, 3, 3, '#a3b6d0');
      r(6, 7, 4, 2, '#d8433b'); r(7, 6, 2, 1, '#d8433b'); r(8, 6, 1, 1, '#9cc6ff'); r(6, 9, 1, 1, '#1b1422'); r(9, 9, 1, 1, '#1b1422');
    }),
    eng_ponte_estaiada: fig((r, ln, t) => {
      AGUA(r, 13);
      const cabo = '#4d5160';
      ln(7, 2, 1, 9, cabo); ln(7, 5, 4, 9, cabo); ln(8, 2, 14, 9, cabo); ln(8, 5, 11, 9, cabo);
      r(0, 10, 16, 1, '#5d6573'); r(0, 11, 16, 1, '#363b45');
      r(7, 1, 2, 12, '#c9ccd3'); r(7, 1, 1, 12, '#ffffff'); r(7, 13, 2, 3, '#8a8f99');
      r(7, 0, 2, 1, Math.floor(t * 2) % 2 ? '#d8433b' : '#ff9a8a');
    }),
    eng_poste: fig((r, ln, t) => {
      r(7, 2, 2, 14, '#8a5a3a'); r(7, 2, 1, 14, '#c08850');
      r(2, 3, 12, 1, '#5c3a24'); r(3, 2, 1, 1, '#9cc6ff'); r(12, 2, 1, 1, '#9cc6ff');
      ln(0, 6, 3, 2, '#1b1422'); ln(12, 2, 15, 6, '#1b1422');
      r(9, 7, 4, 1, '#4d5160'); r(12, 8, 2, 1, '#ffd23a');
      if (Math.floor(t * 1.5) % 3) { r(11, 9, 4, 1, '#ffe27a'); r(12, 10, 2, 1, '#ffe27a'); }
    }),
    eng_trafo: fig((r) => {
      r(7, 0, 2, 16, '#8a5a3a');
      r(3, 2, 1, 2, '#9cc6ff'); r(7, 2, 1, 2, '#9cc6ff'); r(11, 2, 1, 2, '#9cc6ff');
      r(2, 4, 11, 8, '#8a8f99'); r(2, 4, 11, 1, '#c9ccd3'); r(2, 11, 11, 1, '#4d5160');
      for (const x of [3, 5, 9, 11]) r(x, 6, 1, 4, '#c9ccd3');
      r(7, 6, 1, 2, '#ffd23a'); r(6, 7, 1, 1, '#ffd23a'); r(7, 8, 1, 1, '#ffd23a'); r(8, 8, 1, 2, '#ffd23a');
    }),
    eng_usina: fig((r, ln, t) => {
      r(0, 5, 6, 11, '#3d7fd6'); r(0, 5, 6, 1, '#9cc6ff');
      r(5, 3, 3, 13, '#c9ccd3'); r(4, 7, 1, 9, '#c9ccd3'); r(8, 8, 1, 8, '#8a8f99'); r(5, 3, 3, 1, '#ffffff');
      r(9, 13, 7, 3, '#3d7fd6'); r(8, 10 + (Math.floor(t * 6) % 3), 1, 1, '#9cc6ff'); r(9, 13, 2, 1, '#9cc6ff');
      ln(13, 1, 11, 11, '#4d5160'); ln(13, 1, 15, 11, '#4d5160'); r(11, 4, 5, 1, '#4d5160'); r(12, 7, 3, 1, '#4d5160');
      r(12, 0, 2, 1, '#ffd23a'); r(13, 0, 1, 2, '#ffd23a');
    }),
    eng_engrenagem: fig((r, ln, t) => {
      const giro = Math.floor(t * 3) % 2;
      const dentes = giro ? [[7, 1], [7, 13], [1, 7], [13, 7]] : [[3, 3], [11, 3], [3, 11], [11, 11]];
      const outros = giro ? [[3, 3], [11, 3], [3, 11], [11, 11]] : [[7, 1], [7, 13], [1, 7], [13, 7]];
      for (const [x, y] of dentes) r(x, y, 2, 2, '#8a919c');
      for (const [x, y] of outros) r(x, y, 2, 2, '#aab1bb');
      disco16(r, 8, 8, 5, '#aab1bb'); disco16(r, 8, 8, 3, '#6b717b'); r(7, 7, 2, 2, '#f29a2e'); r(6, 5, 2, 1, '#d8dde3');
    }),
    eng_esteira: fig((r, ln, t) => {
      r(3, 12, 1, 4, '#4d5160'); r(12, 12, 1, 4, '#4d5160');
      r(1, 10, 14, 2, '#363b45');
      const d = Math.floor(t * 6) % 3;
      for (let x = 2 + d; x < 14; x += 3) r(x, 10, 1, 1, '#8a8f99');
      r(0, 9, 2, 4, '#8a919c'); r(14, 9, 2, 4, '#8a919c');
      r(3, 6, 4, 4, '#c08850'); r(4, 6, 2, 4, '#e0cfa6'); r(9, 5, 5, 5, '#9a6634'); r(11, 5, 1, 5, '#e0cfa6');
    }),
    eng_cambio: fig((r) => {
      r(1, 5, 14, 10, '#4d5160'); r(1, 5, 14, 1, '#8a8f99'); r(2, 6, 12, 8, '#2a2e35');
      disco16(r, 5, 10, 3, '#ffd23a'); r(4, 9, 2, 2, '#c99a12');
      disco16(r, 10, 9, 2, '#c9ccd3'); r(10, 9, 1, 1, '#4d5160');
      r(7, 1, 2, 5, '#c9ccd3'); r(6, 0, 4, 2, '#1b1422'); r(7, 0, 1, 1, '#5d6573');
    }),
  };
  for (const k in DESENHOS) if (!MG.figuras[k]) MG.figuras[k] = DESENHOS[k];

  /* ================================================================ os ÍCONES das linhas (12 × 12, registrados no módulo comum) */
  const ICONES = {
    relogio: ['....kkkk....', '..kkwwwwkk..', '.kwwwkwwwwk.', '.kwwwkwwwwk.', 'kwwwwkwwwwwk', 'kwwwwkkkkwwk', 'kwwwwwwwwwwk', 'kwwwwwwwwwwk', '.kwwwwwwwwk.', '.kwwwwwwwwk.', '..kkwwwwkk..', '....kkkk....'],
    dinheiro: ['....kkkk....', '..kkyyyykk..', '.kyyykyyyyk.', '.kyykkkkyyk.', 'kyykykyyyyYk', 'kyyykkkyyyYk', 'kyyyykykyyYk', 'kyykkkkyyyYk', '.kyyykyyyYk.', '.kYyyyyyYYk.', '..kkYYYYkk..', '....kkkk....'],
    ponte: ['............', '.kk......kk.', '.kmk....kmk.', 'kkkkkkkkkkkk', 'kooooooooook', 'kkkkkkkkkkkk', '.kmk....kmk.', '.kmk....kmk.', '.kmkaaaakmk.', 'kkmkbbbbkmkk', 'kbbbbbbbbbbk', 'kkkkkkkkkkkk'],
    casa: ['.....kk.....', '....krrk....', '...krrrrk...', '..krrRRrrk..', '.krrrrrrrrk.', 'kkkkkkkkkkkk', '.kcccccccck.', '.kcyykcmmck.', '.kcyykcmmck.', '.kcccccmmck.', '.kcccccmmck.', '.kkkkkkkkkk.'],
    raio: ['.....kkkk...', '....kyyyk...', '...kyyyk....', '..kyyyk.....', '.kyyykkkk...', 'kyyyyyyyk...', 'kkkkyyyk....', '...kyyk.....', '..kyyk......', '.kyyk.......', '.kyk........', '.kk.........'],
    engrenagem: ['....kkkk....', '.kk.kxxk.kk.', 'kxxkkxxkkxxk', 'kxxxxxxxxxzk', '.kxxxkkxxzk.', 'kkxxk..kxzkk', 'kxxxk..kzzzk', '.kxxzkkzzzk.', 'kxxzzzzzzzzk', 'kzzkkzzkkzzk', '.kk.kzzk.kk.', '....kkkk....'],
  };
  MG.registraIcones(ICONES);
  const icone = (g, nome, x, y) => MG.icone(g, nome, x, y);

  /* ================================================================ a PARTIDA (o mesmo de antes: fases, cronômetro, dicas) */
  const NF = E.NOMES_FASE;
  function sessao(game, id) {
    let s = SESS[id];
    if (s) { s.game = game; return s; }
    const def = E.jogo(id);
    s = SESS[id] = { def, id, game, fase: 0, estado: 'edita', dicas: 0, crono: null, ferramentas: [], texto: '', tom: '', falhas: 0, curtos: 0, montada: false, pedeDica: false };
    const api = { LW, LH, DES: E.DES, SOM: E.SOM, fim: (ok, uso, texto, info) => fim(s, ok, uso, texto, info),
      msg: (html, tom) => { s.texto = String(html == null ? '' : html).replace(/<[^>]*>/g, ''); s.tom = tom || ''; },
      ferramentas: (lista) => { s.ferramentas = lista || []; s.botoesFerr = null; },
      atualizaInfo() {}, get estado() { return s.estado; } };
    s.jogo = def.criar(api);
    return s;
  }
  const novoCrono = () => ({ acum: 0, desde: null, iniciado: false, parado: false });
  function cronoInicia() { const c = A0 && A0.crono; if (!c || c.iniciado) return; c.iniciado = true; c.desde = performance.now(); }
  function cronoPausa() { const c = A0 && A0.crono; if (c && c.desde != null) { c.acum += performance.now() - c.desde; c.desde = null; } }
  function cronoContinua() { const c = A0 && A0.crono; if (c && c.iniciado && !c.parado && c.desde == null) c.desde = performance.now(); }
  const cronoMs = () => { const c = A0 && A0.crono; return c ? c.acum + (c.desde != null ? performance.now() - c.desde : 0) : 0; };
  const minSeg = (ms) => { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  function comecaFase(i) {
    const s = A0;
    s.fase = i; s.estado = 'edita'; s.dicas = 0; s.falhas = 0; s.curtos = 0; s.pedeDica = false; s.vaiResultado = null;
    s.ferramentas = []; s.botoesFerr = null;
    s.jogo.iniciar(i, s.def.fases[i]);
    s.crono = novoCrono();
    s.montada = true;
    s.texto = s.def.fases[i].objetivo || ''; s.tom = '';
    if (s.jogo.dica) s.jogo.dica(0, (s.def.fases[i].dicas || []).length);
  }
  // volta para uma fase que já estava montada (a mesma montagem, as mesmas dicas, o cronômetro de onde parou)
  function retomaFase() {
    const s = A0, f = s.def.fases[s.fase];
    if (s.estado !== 'edita') { s.jogo.parar(); s.estado = 'edita'; }
    s.vaiResultado = null;
    if (s.jogo.retomar) s.jogo.retomar();
    if (s.jogo.dica) s.jogo.dica(s.dicas, (f.dicas || []).length);
    if (!s.crono) s.crono = novoCrono();
    if (s.crono.parado) { s.crono.parado = false; }
    cronoContinua();
  }
  function botaoTestar() {
    const s = A0;
    if (!s || s.vaiResultado) return;
    if (s.estado === 'edita') {
      cronoInicia();
      const erro = s.jogo.testar();
      if (erro) { E.SOM.erro(); s.texto = erro; s.tom = 'bad'; return; }
      s.estado = 'testa';
      E.garantePartida(s.id); // (se a fase for vencida, o resultado vai para o ranking)
      s.texto = 'Testando…'; s.tom = '';
      E.SOM.testa();
    } else {
      // parar o teste (ou depois de não dar certo): volta a montar com o que já estava
      s.jogo.parar();
      s.estado = 'edita';
      s.texto = s.def.fases[s.fase].objetivo || ''; s.tom = '';
      E.SOM.para();
    }
  }
  function pedirDica() {
    const s = A0, lista = s.def.fases[s.fase].dicas || [];
    if (s.dicas >= lista.length) return;
    s.dicas++; s.pedeDica = false;
    if (s.jogo.dica) s.jogo.dica(s.dicas, lista.length);
    const texto = lista[s.dicas - 1];
    MG.cartao({ titulo: 'DICA ' + s.dicas + '/' + lista.length, texto });
  }
  // o minigame avisa o fim do teste: venceu (com quanto material) ou não (e por quê)
  function fim(s, ok, uso, texto, info) {
    if (s.estado !== 'testa') return;
    s.estado = 'fim';
    const f = s.def.fases[s.fase];
    if (!ok) {
      s.falhas++; if (info && info.curto) s.curtos++;
      const resta = s.dicas < (f.dicas || []).length;
      s.texto = (texto || 'Não deu certo. Ajuste e teste de novo.') + (resta ? ' Precisa de ajuda? Toque em Dica.' : '');
      s.tom = 'bad'; s.pedeDica = resta;
      E.SOM.derrota();
      return;
    }
    // venceu: o tempo para aqui (o que conta para as estrelas, o recorde e o XP)
    if (A0 === s) cronoPausa();
    s.crono.parado = true;
    const tempoMs = Math.max(1, Math.round(s.crono.acum));
    const T0 = f.tempo || E.TEMPO_PADRAO, alvo = (f.tempo && f.tempo.alvo) || Math.round(T0.ouro + (T0.limite - T0.ouro) / 3);
    const rapido = tempoMs / 1000 <= alvo;
    const doJogo = s.def.resultado ? s.def.resultado({ f, uso, info, falhas: s.falhas, curtos: s.curtos }) : [{ icone: 'estrela', nome: 'Fase vencida', valor: 'sim', ok: true }, { icone: 'coracao', nome: 'Sem erros', valor: s.falhas ? s.falhas + ' erros' : 'perfeito!', ok: !s.falhas }];
    const linhas = [doJogo[0], { icone: 'relogio', nome: 'Velocidade', valor: minSeg(tempoMs), ok: rapido }, doJogo[1]];
    const est = 1 + (linhas[1].ok ? 1 : 0) + (linhas[2].ok ? 1 : 0);
    const id = s.id, fase = s.fase, xp = E.calculaXp(fase, f, tempoMs, est);
    const rec = E.Progresso.recorde(id, fase), recorde = !rec || xp.total > rec.xp;
    const ganho = Math.max(0, xp.total - (rec ? rec.xp : 0));
    const xpAntes = E.Progresso.xpTotal(), nivelAntes = MG.nivel();
    E.gravaRecorde(id, fase, tempoMs, xp.total);
    E.salvaResultado({ minigame: id, fase, tempo_ms: tempoMs, estrelas: est, xp: xp.total });
    E.Progresso.vence(id, fase, est);
    E.pontuar(id, s.game); // (o total de estrelas também vale pontos no ranking do jogo: DL.Desafios)
    E.hudXp(true);
    const figura = figDa(id, fase), nova = figura ? Figurinhas.ganha(figura.id) : false;
    const lend = FIGURINHAS.find((x) => x.jogo === id && x.raridade === 'lendaria');
    const lendariaFora = fase < 2 && lend && !Figurinhas.tem(lend.id);
    s.montada = false;
    s.texto = texto || 'Fase vencida!'; s.tom = 'ok';
    E.SOM.vitoria();
    MG.banner(s.def.vitoria || 'FUNCIONOU!', C.verde, 1.3);
    s.vaiResultado = { t: 1.35, ctx: { s, f, fase, linhas, est, xp, ganho, rec, recorde, xpAntes, nivelAntes, figura, nova, lendariaFora, tempoMs } };
  }

  /* ================================================================ os botões e as caixas, no estilo da Biomedicina */
  // a medalha das estrelas (1 bronze, 2 prata, 3 ouro)
  const MEDALHA = ['medalha_bronze', 'medalha_prata', 'medalha_ouro'], NOME_MED = ['BRONZE', 'PRATA', 'OURO'];

  // "Ponte 2 · Rio Largo" (no celular em pé, se não couber: "Cidade 2 · Alta Tensão", depois "Cidade 2")
  function tituloFase(def, i) {
    const n = def.fases[i].nome || NF[i], curto = def.tituloCurto || def.titulo;
    return [def.titulo + ' ' + (i + 1) + ' · ' + n, curto + ' ' + (i + 1) + ' · ' + n, curto + ' ' + (i + 1) + ' · ' + NF[i], curto + ' ' + (i + 1)];
  }

  /* ================================================================ TELA 1: AS FASES (o começo) */
  function telaFases(selIni) {
    const s = A0, def = s.def, I = def.intro || {};
    const livre = (i) => i === 0 || E.Progresso.estrelas(def.id, i - 1) > 0;
    let sel = selIni != null ? selIni : s.montada ? s.fase : Math.max(0, [0, 1, 2].find((i) => livre(i) && !E.Progresso.estrelas(def.id, i)) ?? 2);
    if (!livre(sel)) sel = 0;
    function L() {
      const W = U.W, H = U.H;
      if (U.emPe) {
        const bw = W - 12, bh = 27, fig = [6, H - 26, bw, 20], comecar = [6, H - 54, bw, 24];
        const fases = (i) => [6, H - 58 - (3 - i) * (bh + 4), bw, bh];
        const card = [6, ALT + 6, bw, fases(0)[1] - ALT - 12];
        return { card, fases, comecar, fig };
      }
      const cx = Math.round(W * 0.56), cw = W - cx - 6, card = [6, ALT + 7, cx - 12, H - ALT - 13];
      const fases = (i) => [cx, ALT + 7 + i * 31, cw, 27];
      const comecar = [cx, ALT + 7 + 3 * 31 + 4, cw, 24], fig = [cx, comecar[1] + 30, cw, 20];
      return { card, fases, comecar, fig };
    }
    const botoesFase = def.fases.map((f, i) => {
      const b = new MG.Botao({ rotulo: '', r: () => L().fases(i), acao: () => {
        if (!livre(i)) { const r = L().fases(i); MG.flutua('Vença a fase ' + i + ' antes!', r[0] + r[2] / 2, r[1], C.vermelhoC); E.SOM.erro(); return; }
        sel = i;
      } });
      b.draw = function (g) {
        const [x, y, w, h] = this.rect(), d = this.apertado ? 1 : 0, ok = livre(i), on = sel === i, est = E.Progresso.estrelas(def.id, i);
        MG.caixa(g, x, y + d, w, h - d, on ? C.amarelo : ok ? C.creme : '#9c94a6', { sombra: !this.apertado });
        MG.disco(g, x + 11, y + d + Math.round(h / 2), 7, C.contorno); MG.disco(g, x + 11, y + d + Math.round(h / 2), 6, def.cor);
        escreve(g, String(i + 1), x + 11, y + d + Math.round(h / 2) - 3, def.corTexto || C.branco, { alinha: 'c' });
        escreve(g, cabe('Fase ' + (i + 1) + ' · ' + NF[i], w - 44), x + 22, y + d + 4, C.tinta);
        escreve(g, cabe(f.nome || '', w - 44), x + 22, y + d + 14, ok ? C.cinzaE : '#5b5366');
        if (!ok) Arte().icone(g, 'cadeado', x + w - 16, y + d + Math.round(h / 2 - 6));
        else if (est > 0) Px().draw(g, MEDALHA[Math.min(3, est) - 1], x + w - 11, y + d + Math.round(h / 2), { esc: 1 });
      };
      return b;
    });
    const comecar = new MG.Botao({ rotulo: 'Começar', icone: 'play', cor: C.verdeC, principal: true, pulsa: true, r: () => L().comecar,
      acao: () => { if (s.montada && s.fase === sel) retomaFase(); else comecaFase(sel); MG.ir(telaJogo()); } });
    const figBtn = new MG.Botao({ rotulo: 'Figurinhas', icone: 'livro', cor: C.amarelo, r: () => L().fig, acao: () => MG.ir(telaAlbum(() => telaFases(sel))) });
    return {
      titulo: () => [def.titulo + ' · ' + def.curso, def.titulo],
      botoes: botoesFase.concat([comecar, figBtn]),
      entrar() { cronoPausa(); },
      update() { comecar.rotulo = s.montada && s.fase === sel ? 'Continuar' : 'Começar'; figBtn.rotulo = 'Figurinhas ' + Figurinhas.total() + '/' + FIGURINHAS.length; },
      draw(g, t) {
        MG.fundoFesta(g, t * 0.4, U.W, U.H);
        const [x, y, w, h] = L().card;
        MG.caixa(g, x, y, w, h, C.creme);
        // a faixa do curso (na cor do minigame) e o "você é o engenheiro"
        R(g, x + 2, y + 2, w - 4, 3, def.cor);
        let yy = y + 9;
        const lim = y + h - 6;
        escreve(g, def.curso.toUpperCase(), x + 8, yy, C.cinzaE); yy += 13;
        const par = (txt, cor, ico) => {
          if (!txt) return;
          const tx = ico ? x + 22 : x + 8, ls = MG.quebra(txt, x + w - 8 - tx, 1);
          if (yy + 11 > lim) return;
          if (ico) icone(g, ico, x + 7, yy - 2);
          for (const l of ls) { if (yy + 11 > lim) break; escreve(g, l, tx, yy, cor); yy += 11; }
          yy += 4;
        };
        par(I.titulo || def.acao, C.verdeE);
        par(I.texto || def.ajuda, C.tinta);
        par(I.monte || def.ajuda, '#4d4256', 'play');
        par(I.teste, '#4d4256', 'relogio');
        par(I.dica || def.conceito, '#4d4256', 'lupa');
      },
    };
  }

  /* ================================================================ TELA 2: O JOGO */
  let segurando = false;
  function telaJogo() {
    const s = A0, def = s.def;
    function L() {
      const W = U.W, H = U.H;
      if (U.emPe) {
        const gx = Math.round((W - LW) / 2), gy = ALT + 26;
        const n = Math.max(1, s.ferramentas.length), fw = Math.floor((W - 12 - (n - 1) * 4) / n);
        const acoes = H - 24, testar = [6, H - 52, W - 12, 24], tw = Math.floor((W - 12 - 8) / 3);
        return {
          gx, gy, status: [6, ALT + 4, W - 12, 19],
          ferr: (i) => [6 + i * (fw + 4), gy + LH + 4, fw, 24],
          msg: [6, gy + LH + 32, W - 12, testar[1] - (gy + LH + 32) - 4],
          testar, dica: [6, acoes, tw, 20], recomecar: [6 + tw + 4, acoes, tw, 20], fases: [6 + 2 * (tw + 4), acoes, tw, 20],
        };
      }
      const gx = 6, gy = ALT + 6, cx = gx + LW + 8, cw = W - cx - 6;
      const bw = Math.floor((cw - 4) / 2);
      const fases = [cx, H - 24, cw, 18], linha2 = H - 46;
      const testar = [cx, linha2 - 28, cw, 24];
      const temMed = !!(s.jogo.medidor && s.jogo.medidor());
      const status = [cx, gy, cw, temMed ? 42 : 19];
      return {
        gx, gy, status,
        ferr: (i) => [cx, status[1] + status[3] + 5 + i * 26, cw, 23],
        msg: [gx, gy + LH + 5, LW, H - (gy + LH + 5) - 5],
        testar, dica: [cx, linha2, bw, 18], recomecar: [cx + bw + 4, linha2, cw - bw - 4, 18], fases,
      };
    }
    const testar = new MG.Botao({ rotulo: 'Testar', icone: 'play', cor: C.amarelo, principal: true, semClique: true, r: () => L().testar, acao: () => botaoTestar() });
    const dica = new MG.Botao({ rotulo: 'Dica', icone: 'lupa', cor: C.azulC, r: () => L().dica, acao: () => { cronoInicia(); pedirDica(); } });
    const recomecar = new MG.Botao({ rotulo: 'Recomeçar', cor: C.creme, r: () => L().recomecar, acao: () => { if (!s.vaiResultado) comecaFase(s.fase); } });
    const fases = new MG.Botao({ rotulo: 'Fases', icone: 'voltar', cor: C.cinzaC, r: () => L().fases, acao: () => { if (s.vaiResultado) return; if (s.estado !== 'edita') { s.jogo.parar(); s.estado = 'edita'; } MG.ir(telaFases(s.fase)); } });
    // os botões das ferramentas (materiais, tamanhos): refeitos quando o minigame manda uma lista nova
    function botoesFerr() {
      if (s.botoesFerr) return s.botoesFerr;
      s.botoesFerr = s.ferramentas.map((f, i) => {
        const b = new MG.Botao({ rotulo: '', r: () => L().ferr(i), acao: () => { cronoInicia(); if (s.estado === 'edita' && f.acao) f.acao(); } });
        b.draw = function (g, t) {
          const [x, y, w, h] = this.rect(), d = this.apertado ? 1 : 0, ok = f.ativo !== false && s.estado === 'edita';
          const sug = typeof f.sugere === 'function' ? f.sugere() : !!f.sugere;
          MG.caixa(g, x, y + d, w, h - d, f.sel ? C.amarelo : ok ? C.creme : '#b9b0a0', { sombra: !this.apertado });
          if (sug && Math.floor(t * 4) % 2) MG.caixa(g, x - 2, y - 2 + d, w + 4, h + 4 - d, 'rgba(255,255,255,0)', { borda: C.branco, sombra: false, luz: 'rgba(0,0,0,0)', escuro: 'rgba(0,0,0,0)' });
          const cy = y + d + Math.round(h / 2);
          if (f.forma === 'disco') { MG.disco(g, x + 9, cy, (f.raio || 3) + 1, C.contorno); MG.disco(g, x + 9, cy, f.raio || 3, f.cor); R(g, x + 9, cy, 1, 1, f.claro || C.cinzaE); }
          else { R(g, x + 4, cy - 3, 11, 6, C.contorno); R(g, x + 5, cy - 2, 9, 4, f.cor); R(g, x + 5, cy - 2, 9, 1, f.claro || f.cor); }
          const tx = x + 19, mw = w - 22;
          escreve(g, cabe(f.nome, mw), tx, y + d + 3, ok ? C.tinta : C.cinzaE);
          escreve(g, cabe(f.sub || '', mw), tx, y + d + 13, ok ? C.verdeE : C.cinzaE);
        };
        return b;
      });
      return s.botoesFerr;
    }
    const tl = {
      titulo: () => tituloFase(def, s.fase),
      get botoes() { return botoesFerr().concat([testar, dica, recomecar, fases]); },
      entrar() { cronoContinua(); segurando = false; },
      sair() { cronoPausa(); segurando = false; if (s.jogo.toque) s.jogo.toque('hover', -99, -99); },
      update(dt) {
        if (s.estado === 'testa' || s.jogo.sempre) s.jogo.atualizar(dt);
        if (s.vaiResultado) { s.vaiResultado.t -= dt; if (s.vaiResultado.t <= 0) { const ctx = s.vaiResultado.ctx; s.vaiResultado = null; MG.ir(telaResultado(ctx)); } }
        // os botões mudam com o estado (como o Testar/Parar/Corrigir de antes)
        const bloq = s.estado === 'edita' && s.jogo.podeTestar ? s.jogo.podeTestar() : null;
        testar.rotulo = s.estado === 'edita' ? 'Testar' : s.estado === 'testa' ? 'Parar' : s.vaiResultado ? 'Venceu!' : 'Corrigir';
        testar.icone = s.estado === 'edita' ? 'play' : s.estado === 'testa' ? 'xis' : 'voltar';
        testar.ativo = !bloq && !s.vaiResultado; testar.pulsa = s.estado === 'edita' && !bloq;
        const nd = (def.fases[s.fase].dicas || []).length;
        dica.ativo = s.dicas < nd && !s.vaiResultado; dica.visivel = nd > 0; dica.pulsa = s.pedeDica && dica.ativo;
        dica.rotulo = s.dicas >= nd ? 'Sem dica' : 'Dica ' + (s.dicas + 1) + '/' + nd;
        const Lo = L();
        recomecar.rotulo = MG.larg('Recomeçar', 1) + 8 <= Lo.recomecar[2] ? 'Recomeçar' : 'Refazer';
        dica.icone = MG.larg(dica.rotulo, 1) + 22 <= Lo.dica[2] ? 'lupa' : null;
      },
      draw(g, t) {
        Px().dither(g, 0, 0, U.W, U.H, '#24304e', '#202a45');
        const Lo = L();
        // o jogo (o canvas pequeno do minigame), com a moldura escura
        if (!s.off) { s.off = MG.mk(LW, LH); s.offg = s.off.getContext('2d'); }
        const og = s.offg;
        og.setTransform(1, 0, 0, 1, 0, 0); og.globalAlpha = 1; og.globalCompositeOperation = 'source-over'; og.imageSmoothingEnabled = false;
        s.jogo.desenhar(og, s.estado);
        R(g, Lo.gx - 2, Lo.gy - 2, LW + 4, LH + 4, C.contorno);
        g.drawImage(s.off, Lo.gx, Lo.gy);
        // o cronômetro, o recorde e o medidor (o orçamento da ponte)
        desenhaStatus(g, Lo.status);
        // a mensagem (o objetivo, o que deu errado, o que fazer) e o material usado
        desenhaMsg(g, Lo.msg);
      },
      toque(tipo, x, y) {
        const Lo = L(), lx = x - Lo.gx, ly = y - Lo.gy, noJogo = lx >= 0 && ly >= 0 && lx < LW && ly < LH;
        if (s.vaiResultado) return;
        if (tipo === 'down') {
          if (!noJogo) return;
          cronoInicia();
          if (s.estado === 'fim') { botaoTestar(); return; } // (depois de não dar certo, tocar no jogo volta a montar)
          if (s.estado !== 'edita') return;
          segurando = true;
          s.jogo.toque('down', lx, ly);
        } else if (tipo === 'move') { if (segurando && s.estado === 'edita') s.jogo.toque('move', lx, ly); }
        else if (tipo === 'hover') { if (s.estado === 'edita') s.jogo.toque('hover', noJogo ? lx : -99, noJogo ? ly : -99); }
        else if (tipo === 'up' || tipo === 'cancel') { if (segurando) { segurando = false; if (s.estado === 'edita') s.jogo.toque('up', lx, ly); } }
      },
    };
    function desenhaStatus(g, r) {
      const [x, y, w, h] = r, rec = E.Progresso.recorde(s.id, s.fase);
      MG.caixa(g, x, y, w, h, C.creme, { sombra: false });
      icone(g, 'relogio', x + 3, y + 3);
      escreve(g, E.fmtTempo(cronoMs()), x + 18, y + 6, C.tinta);
      if (rec) escreve(g, 'Rec ' + minSeg(rec.tempo_ms), x + w - 5, y + 6, C.cinzaE, { alinha: 'd' });
      const m = s.jogo.medidor ? s.jogo.medidor() : null;
      if (!m) return;
      if (U.emPe) return desenhaMedidor(g, m, x + 58, y + 2, w - 62, h - 4);
      desenhaMedidor(g, m, x + 4, y + 19, w - 8, h - 22);
    }
    function desenhaMedidor(g, m, x, y, w, h) {
      const v = m.valor.replace(/^R\$ /, '').replace(' / R$ ', '/'), est = !!m.estourou;
      if (U.emPe) {
        escreve(g, cabe(m.rotulo + ' R$ ' + v, w), x + w, y + 1, est ? C.vermelhoE : C.tinta, { alinha: 'd' });
        R(g, x, y + h - 3, w, 3, C.cremeE); R(g, x, y + h - 3, Math.round(w * clamp(m.frac, 0, 1)), 3, est ? C.vermelho : C.verde);
        return;
      }
      escreve(g, cabe(m.rotulo, w), x, y, C.cinzaE);
      escreve(g, cabe('R$ ' + v, w), x, y + 10, est ? C.vermelhoE : C.tinta);
      R(g, x, y + h - 3, w, 3, C.cremeE); R(g, x, y + h - 3, Math.round(w * clamp(m.frac, 0, 1)), 3, est ? C.vermelho : C.verde);
    }
    function desenhaMsg(g, r) {
      const [x, y, w, h] = r;
      if (h < 14) return;
      MG.caixa(g, x, y, w, h, C.cremeC, { sombra: false });
      const cor = s.tom === 'bad' ? C.vermelhoE : s.tom === 'ok' ? C.verdeE : C.tinta;
      const mat = s.jogo.material ? s.jogo.material() : '';
      const linhasMax = Math.max(1, Math.floor((h - 8 - (mat ? 11 : 0)) / 11));
      let ls = MG.quebra(s.texto || '', w - 12, 1);
      if (ls.length > linhasMax) { ls = ls.slice(0, linhasMax); ls[linhasMax - 1] = cabe(ls[linhasMax - 1] + '…', w - 12); }
      ls.forEach((l, i) => escreve(g, l, x + 6, y + 5 + i * 11, cor));
      if (mat && h >= 26) escreve(g, cabe(mat, w - 12), x + 6, y + h - 13, C.cinzaE);
    }
    return tl;
  }

  /* ================================================================ RESULTADO, FIGURINHA e ÁLBUM (telas prontas do módulo comum) */
  function telaResultado(ctx) {
    const { s, linhas, est, xp } = ctx, def = s.def;
    const rodape = [{ texto: NF[ctx.fase] + ' · ' + xp.total + ' XP · ' + (ctx.recorde ? 'RECORDE!' : 'recorde ' + ctx.rec.xp + ' XP'), cor: ctx.recorde ? Px().c('h') : C.tinta, ponto: def.cor }];
    const avisos = [{ texto: xp.base + ' da fase + ' + xp.tempo + ' de tempo + ' + xp.estrelas + ' de estrelas', cor: C.cinzaE }];
    if (ctx.rec) avisos.push({ texto: ctx.ganho ? 'Fase repetida: ganhou só a diferença do seu recorde (+' + ctx.ganho + ' XP).' : 'Fase repetida: só ganha XP quem bate o próprio recorde.', cor: C.cinzaE });
    if (ctx.lendariaFora) avisos.push({ texto: 'Figurinha LENDÁRIA: só no Difícil!', cor: Px().c('e') });
    return MG.telaResultado({ titulo: () => tituloFase(def, ctx.fase), linhas, estrelas: est, rodape, avisos, ganho: ctx.ganho, unidade: 'XP',
      placarAntes: ctx.xpAntes, nivelAntes: ctx.nivelAntes, nivelDepois: MG.nivel(),
      continuar: () => MG.ir(telaFigurinha(ctx)) });
  }
  function telaFigurinha(ctx) {
    const def = ctx.s.def, prox = ctx.fase < def.fases.length - 1;
    return MG.telaFigurinha({ figura: ctx.figura, nova: ctx.nova, botoes: [
      { rotulo: prox ? 'Próxima fase' : 'Jogar de novo', icone: 'play', principal: true, acao: () => { comecaFase(prox ? ctx.fase + 1 : ctx.fase); MG.ir(telaJogo()); } },
      { rotulo: 'Fases', icone: 'voltar', acao: () => MG.ir(telaFases(prox ? ctx.fase + 1 : ctx.fase)) },
    ] });
  }
  function telaAlbum(voltar) {
    return MG.telaAlbum({ titulo: 'Figurinhas da Engenharia', colecao: Figurinhas, voltar: () => MG.ir(voltar()),
      grupos: ['ponte', 'cidade', 'engrenagens'].map((id) => { const d = E.jogo(id); return { nome: d ? d.curso.replace('Engenharia ', '') : id, sub: d ? d.titulo : '', itens: FIGURINHAS.filter((f) => f.jogo === id) }; }),
      falta: (it) => 'Vença a fase ' + (it.fase + 1) + (it.fase === 2 ? ' (Difícil)' : '') });
  }

  /* ================================================================ abrir e fechar */
  function abrir(game, id) {
    if (MG.aberto()) MG.fechar();
    A0 = sessao(game, id);
    segurando = false;
    MG.abrir(game, telaFases(), { placar: E.Progresso.xpTotal(), rotulo: 'Minigame de Engenharia', aoFechar: aoFechar });
    E.pontuar(id, game); // estrelas de antes do cadastro (ou que não subiram sem rede) entram no ranking agora
  }
  function aoFechar() {
    const s = A0;
    if (s) {
      if (s.vaiResultado) s.vaiResultado = null; // (a vitória já foi salva; ela só não mostra o resultado)
      if (s.estado !== 'edita') { s.jogo.parar(); s.estado = 'edita'; } // (fechou no meio do teste: volta a montar)
      if (s.jogo.fechar) s.jogo.fechar();
    }
    cronoPausa();
    A0 = null;
  }
  // o nível do jogador conta as estrelas das 3 engenharias (até 27)
  MG.registraEstrelas(() => ['ponte', 'cidade', 'engrenagens'].reduce((a, id) => a + E.totalEstrelas(id), 0));

  DL.MiniEngUI = {
    abrir, fechar: () => { if (A0) MG.fechar(); }, aberto: () => !!A0 && MG.aberto(), Figurinhas, FIGURINHAS,
    get atual() { return A0; },
    // (para os testes)
    _tela: () => MG.telaAtual(), _U: U, _entrada: (t, x, y) => MG._entrada(t, x, y), _ir: (t) => MG.ir(t),
  };
})();
