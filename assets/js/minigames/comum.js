/* Venti Experience — MINIGAMES DE ENGENHARIA: a parte comum aos três (ponte.js, cidade.js, engrenagens.js).
   Ficam nas mesas redondas da Sala 7 (maps/faculdade-salas.js, itens7): Civil, Elétrica e Mecânica.

   Daqui sai, igual para os três:
     o painel     abre por cima do jogo (game.locked), fecha com Esc ou Fechar; funciona com toque, mouse e teclado
     a tela       um canvas pequeno (240 × 150) ampliado com pixels nítidos, no estilo do jogo
     as fases     Fácil, Médio e Difícil; a próxima abre quando a anterior é vencida
     as estrelas  1 a 3, pelo material gasto (fase.estrelas = [até quanto dá 3, até quanto dá 2])
     o progresso  fases vencidas e estrelas no localStorage ('venti-minigames')
     a mesa       a plaquinha com o nome do curso e o objeto em cima da mesa (maquete, lâmpada, engrenagem)

   o ranking    o total de estrelas das 3 fases vale pontos no ranking do jogo (DL.Desafios, desafios.js):
                o desafio é 'eng_' + id (ou def.desafio) e precisa estar no CATALOGO e numa migration
                (o teste tests/minigames-ranking.test.cjs avisa se faltar)

   Cada minigame se registra com DL.MiniEng.registrar({ id, curso, curto, cor, acao, titulo, conceito, ajuda,
   fases, criar(api), desafio? }); criar devolve { iniciar(fase), atualizar(dt), desenhar(g), toque(tipo, x, y),
   testar(), parar(), material() } e, quando o teste acaba, chama api.fim(ok, uso, mensagem).

   O tempo e o XP (para o ranking que virá) também ficam aqui, iguais para os três:
     cronômetro  conta da primeira mexida na fase até a vitória (performance.now); pausa com o painel
                 fechado; ajustar depois de vencer continua no mesmo cronômetro; só "Recomeçar" zera
     XP          base pela dificuldade + bônus de tempo (fase.tempo = { ouro, limite }, em segundos) +
                 bônus por estrela (veja XP logo abaixo); repetir uma fase só dá a diferença quando bate o
                 próprio recorde de XP daquela fase
     resultados  cada vitória vira { minigame, fase, tempo_ms, estrelas, xp, data } (salvaResultado)

   Atalho para testar: index.html?minigame=ponte (ou cidade, ou engrenagens). */
(function () {
  'use strict';
  const DL = window.DL, R = DL.R, A = DL.Arte;
  const $ = (id) => document.getElementById(id);
  const LW = 240, LH = 150;
  const NOMES_FASE = ['Fácil', 'Médio', 'Difícil'];
  // ONDE AJUSTAR O XP: base por fase (fácil, médio, difícil), bônus de tempo máximo (1 = +100% da base, no
  // "tempo ouro" da fase, caindo até 0 no "tempo limite") e quanto vale cada estrela. Os tempos de cada fase
  // ficam em fase.tempo, no arquivo de cada minigame.
  const XP = { base: [100, 200, 300], bonusTempo: 1, porEstrela: 50 };
  const TEMPO_PADRAO = { ouro: 60, limite: 300 };

  /* ------------------------------------------------------------------ */
  /* O progresso (fases vencidas e estrelas)                              */
  /*                                                                      */
  /* A API é síncrona: o localStorage é o cache e responde na hora. Com   */
  /* Supabase (DL.Supa, assets/js/api/supabase.js) o progresso também vai */
  /* para a tabela public.minigame_progresso (migration                   */
  /* 20261205000000_minigame_progresso.sql), pela função registra_minigame, */
  /* para seguir o jogador em outro aparelho. Como as estrelas só sobem,  */
  /* sincronizar é ficar com a maior de cada fase (local × remoto).        */
  /* Sem config, sem rede ou antes da migration: segue só no localStorage. */
  /* ------------------------------------------------------------------ */
  const KEY = 'venti-minigames';
  const IDS = ['ponte', 'cidade', 'engrenagens'];
  const valido = (id, fase, est) => IDS.indexOf(id) >= 0 && [0, 1, 2].indexOf(+fase) >= 0 && [1, 2, 3].indexOf(+est) >= 0;
  let CACHE = null; // (lido uma vez: a lâmpada da mesa pergunta a cada quadro)
  function leTudo() {
    if (CACHE) return CACHE;
    let v = {};
    try { v = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { v = {}; }
    // só o que faz sentido (o localStorage pode ter sido mexido)
    CACHE = {};
    for (const id of IDS) for (const f of [0, 1, 2]) { const e = v[id] && +v[id][f]; if (valido(id, f, e)) (CACHE[id] = CACHE[id] || {})[f] = e; }
    return CACHE;
  }
  function grava(v) { CACHE = v; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* sem localStorage: vale só nesta visita */ } }
  // grava no Supabase (a função só melhora as estrelas). Falha de rede não perde nada: fica no cache
  // e sobe na próxima sincronização.
  function enviaRemoto(linhas) {
    if (!DL.Supa || !linhas.length) return Promise.resolve();
    return DL.Supa.pronto.then((s) => {
      if (!s) return;
      return Promise.all(linhas.map((r) => s.client.rpc('registra_minigame', { p_minigame: r.minigame, p_fase: r.fase, p_estrelas: r.estrelas })
        .then(({ error }) => { if (error) console.warn('[Minigames] não gravou no Supabase:', error.message); })));
    }).catch((e) => console.warn('[Minigames] não gravou no Supabase:', e && e.message));
  }
  function sincroniza() {
    if (!DL.Supa) return Promise.resolve(false);
    return DL.Supa.pronto.then((s) => {
      if (!s) return false;
      return s.client.from('minigame_progresso').select('minigame, fase, estrelas').then(({ data, error }) => {
        if (error) { console.warn('[Minigames] não leu do Supabase:', error.message); return false; }
        const t = leTudo(), remoto = {};
        let mudou = false;
        for (const r of data || []) {
          if (!valido(r.minigame, r.fase, r.estrelas)) continue;
          (remoto[r.minigame] = remoto[r.minigame] || {})[r.fase] = r.estrelas;
          if ((t[r.minigame] && t[r.minigame][r.fase] || 0) < r.estrelas) { (t[r.minigame] = t[r.minigame] || {})[r.fase] = r.estrelas; mudou = true; }
        }
        if (mudou) grava(t);
        // sobe o que o servidor ainda não tem (ou tem com menos estrelas)
        const sobe = [];
        for (const id of Object.keys(t)) for (const f of Object.keys(t[id])) if ((remoto[id] && remoto[id][f] || 0) < t[id][f]) sobe.push({ minigame: id, fase: +f, estrelas: t[id][f] });
        return enviaRemoto(sobe).then(() => true);
      });
    }).catch((e) => { console.warn('[Minigames] sincronização falhou:', e && e.message); return false; });
  }
  /* Recordes (melhor tempo e melhor XP de cada fase) e o histórico de resultados, para o ranking.
     TODO(Supabase): mandar cada resultado para uma tabela de resultados por jogador (ex.:
     public.minigame_resultados { jogador_id, minigame, fase, tempo_ms, estrelas, xp, criado_em }, só
     INSERT pelo jogador, com RLS) e o ranking ler de lá (melhor tempo por fase, XP total). VALIDAR NO
     SERVIDOR antes de entrar no ranking: o tempo vem do performance.now do navegador, mas o jogador pode
     mexer no JavaScript. Então: recusar tempos menores que o mínimo possível da fase (o próprio teste já leva
     alguns segundos), recalcular o XP no servidor a partir do tempo e das estrelas (não confiar no xp
     enviado), conferir minigame/fase/estrelas válidos e limitar quantos resultados por minuto. */
  const KEY_REC = 'venti-minigames-recordes', KEY_RES = 'venti-minigames-resultados', MAX_RES = 200;
  let RECS = null;
  function leRecordes() {
    if (RECS) return RECS;
    let v = {};
    try { v = JSON.parse(localStorage.getItem(KEY_REC) || '{}') || {}; } catch (e) { v = {}; }
    RECS = {};
    for (const id of IDS) for (const f of [0, 1, 2]) {
      const r = v[id] && v[id][f];
      if (r && +r.tempo_ms > 0 && +r.xp >= 0) (RECS[id] = RECS[id] || {})[f] = { tempo_ms: Math.round(+r.tempo_ms), xp: Math.round(+r.xp) };
    }
    return RECS;
  }
  function gravaRecordes(v) { RECS = v; try { localStorage.setItem(KEY_REC, JSON.stringify(v)); } catch (e) { /* tudo bem */ } }
  // a função única de salvar um resultado (cada vitória). Hoje: localStorage; depois: Supabase (TODO acima).
  function salvaResultado(r) {
    const linha = { minigame: r.minigame, fase: r.fase, tempo_ms: Math.round(r.tempo_ms), estrelas: r.estrelas, xp: r.xp, data: r.data || new Date().toISOString() };
    try {
      let lista = JSON.parse(localStorage.getItem(KEY_RES) || '[]');
      if (!Array.isArray(lista)) lista = [];
      lista.push(linha);
      if (lista.length > MAX_RES) lista = lista.slice(-MAX_RES);
      localStorage.setItem(KEY_RES, JSON.stringify(lista));
    } catch (e) { /* sem localStorage: fica só o recorde desta visita */ }
    return linha;
  }
  const xpTotal = () => { const r = leRecordes(); let t = 0; for (const id in r) for (const f in r[id]) t += r[id][f].xp; return t; };

  const Progresso = {
    estrelas(id, fase) { const p = leTudo()[id]; return (p && p[fase]) || 0; },
    recorde(id, fase) { const r = leRecordes()[id]; return (r && r[fase]) || null; },
    xpTotal,
    resultados() { try { const l = JSON.parse(localStorage.getItem(KEY_RES) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } },
    vencidas(id) { const p = leTudo()[id] || {}; return Object.keys(p).filter((k) => p[k] > 0).length; },
    vence(id, fase, est) {
      if (!valido(id, fase, est)) return;
      const t = leTudo(); t[id] = t[id] || {};
      if ((t[id][fase] || 0) < est) { t[id][fase] = est; grava(t); enviaRemoto([{ minigame: id, fase: +fase, estrelas: +est }]); }
    },
    sincronizado: null, // Promise<boolean>: true quando o Supabase respondeu
  };
  Progresso.sincronizado = sincroniza();

  /* ------------------------------------------------------------------ */
  /* Ranking do jogo (Trivento): o total de estrelas (0 a 9) vira pontos  */
  /* no ranking geral, pelo mesmo caminho dos outros minigames            */
  /* (DL.Desafios.iniciarMinigame / registrarMinigame). Vale o recorde:   */
  /* só manda quando o total vale mais do que o já salvo.                 */
  /* ------------------------------------------------------------------ */
  const desafioDe = (id) => (JOGOS[id] && JOGOS[id].desafio) || ('eng_' + id);
  const totalEstrelas = (id) => [0, 1, 2].reduce((s, f) => s + Progresso.estrelas(id, f), 0);
  const partidas = {}; // desafio → { promessa, em }: uma partida aberta no servidor por jogo, até ser usada
  function garantePartida(id) {
    const D = DL.Desafios;
    if (!D) return null;
    const d = desafioDe(id), p = partidas[d];
    if (p && Date.now() - p.em < 14 * 60 * 1000) return p.promessa; // o servidor aceita até 15 min
    partidas[d] = { promessa: D.iniciarMinigame(d), em: Date.now() };
    return partidas[d].promessa;
  }
  let avisouCadastro = false;
  function pontuar(id, game) {
    const D = DL.Desafios;
    if (!D) return Promise.resolve(null);
    const d = desafioDe(id), total = totalEstrelas(id);
    if (!total || D.paraGeral(d, total) <= D.recorde(d)) return Promise.resolve(null);
    const partida = garantePartida(id);
    delete partidas[d]; // o servidor fecha a partida ao registrar
    return Promise.resolve(D.registrarMinigame(d, total, partida)).then((r) => {
      const curso = D.info(d) ? DL.nomeCurso(D.info(d).curso) : '';
      if (r && r.motivo === 'recorde' && game && game.toast) game.toast('+' + r.ganho + ' pts · ' + curso, 'ok');
      else if (r && r.motivo === 'sem-perfil' && !avisouCadastro && game && game.toast) {
        avisouCadastro = true;
        game.toast('Faça seu cadastro (ranking, tecla R) para as estrelas valerem pontos.', 'ok');
      }
      return r;
    }).catch((e) => { console.warn('[Minigames] não foi para o ranking:', e && e.message); return null; });
  }

  /* ------------------------------------------------------------------ */
  /* Som (Web Audio, curto); respeita o botão de som do jogo             */
  /* ------------------------------------------------------------------ */
  let ac = null;
  function audio() {
    try { if (localStorage.getItem('venti-som') === '0') return null; } catch (e) { /* tudo bem */ }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ac = ac || new AC(); } catch (e) { return null; }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  }
  function tom(f, d, tipo, vol, atraso) {
    const c = audio(); if (!c) return;
    const t0 = c.currentTime + (atraso || 0), o = c.createOscillator(), g = c.createGain();
    o.type = tipo || 'square'; o.frequency.value = f;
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
  const SOM = {
    clique: () => tom(660, 0.06, 'square', 0.03),
    tira: () => tom(330, 0.07, 'square', 0.03),
    erro: () => tom(160, 0.18, 'square', 0.035),
    vitoria: () => { tom(523, 0.12, 'square', 0.04); tom(659, 0.12, 'square', 0.04, 0.12); tom(784, 0.24, 'square', 0.04, 0.24); },
    derrota: () => { tom(330, 0.16, 'square', 0.035); tom(247, 0.3, 'square', 0.035, 0.16); },
    quebra: () => ruido(0.18, 0.08, 2200),
    splash: () => ruido(0.6, 0.1, 900),
    faisca: () => ruido(0.12, 0.06, 4000),
    zap: () => tom(880, 0.05, 'sawtooth', 0.02),
  };

  /* ------------------------------------------------------------------ */
  /* Ajudas de desenho para os minigames (pixel art no canvas pequeno)   */
  /* ------------------------------------------------------------------ */
  const txt = (g, s, x, y, cor, k) => A.text(g, String(s).toUpperCase(), Math.round(x), Math.round(y), k || 1, cor);
  const txtW = (s, k) => A.textW(String(s).toUpperCase(), k || 1);
  // linha de pixels (Bresenham), grossura w
  function linha(g, x0, y0, x1, y1, cor, w) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, k = w || 1, o = Math.floor((k - 1) / 2);
    let e = dx + dy;
    g.fillStyle = cor;
    for (;;) {
      g.fillRect(x0 - o, y0 - o, k, k);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }
  function disco(g, cx, cy, r, cor) { A.disc(g, Math.round(cx), Math.round(cy), Math.round(r), cor); }
  const DES = { txt, txtW, linha, disco, R };

  /* ------------------------------------------------------------------ */
  /* O painel                                                            */
  /* ------------------------------------------------------------------ */
  const JOGOS = {};
  let P = null, A0 = null; // P: o painel (DOM); A0: o minigame aberto { def, jogo, fase, estado, game }
  function painel() {
    if (P) return P;
    const el = document.createElement('div');
    el.id = 'mgPanel';
    el.className = 'panel mg mgp';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'mgTitulo');
    el.innerHTML =
      '<div class="panel__box mg__box mgp-box">' +
      // o cabeçalho no padrão dos minigames (mg-padrao.js); curso e título entram ao abrir
      DL.MgPadrao.cabecalho({ curso: '', titulo: '', tituloId: 'mgTitulo', fechar: { id: 'mgFechar', attrs: 'data-a="fechar"' } }).replace('<header class="mgp-head">', '<header class="mgp-head panel__head">') +
      '<div class="mg__corpo">' +
      '<nav class="mg__fases" aria-label="Fases"></nav>' +
      '<div class="mg__status"><div class="mg__medidor" hidden><span class="mg__medrot"></span><b class="mg__medval"></b><i class="mg__medbarra"><i></i></i></div>' +
      '<div class="mg__crono" aria-label="Tempo"><span class="mg__relogio">00:00</span><small class="mg__rec"></small></div></div>' +
      '<div class="mg__palco"><canvas class="mg__tela" width="' + LW + '" height="' + LH + '"></canvas></div>' +
      '<div class="mg__barra"></div>' +
      '<div class="mg__info"><span class="mg__material"></span><span class="mg__ajuda"></span></div>' +
      '<div class="mg__resultado" hidden><div class="mg__estrelas" aria-live="polite"></div><div class="mg__placar"></div><p class="mg__conceito"></p></div>' +
      '<div class="mg__dica" hidden aria-live="polite"><b>Dicas</b><ol></ol></div>' +
      '<footer class="panel__foot"><div class="panel__msg mg__msg" aria-live="polite"></div>' +
      '<div class="mg__botoes"><button class="btn btn--ghost mg__dicabtn" type="button">Dica</button>' +
      '<button class="btn btn--ghost mg__recomecar" type="button">Recomeçar</button>' +
      '<button class="btn mg__proxima" type="button" hidden>Próxima fase</button>' +
      '<button class="btn mg__testar" type="button">Testar</button></div></footer>' +
      '</div></div>';
    document.body.appendChild(el);
    const q = (s) => el.querySelector(s);
    P = { el, box: q('.mg__box'), corpo: q('.mg__corpo'), curso: q('.mgp-head__marca'), titulo: q('#mgTitulo'), fases: q('.mg__fases'), tela: q('.mg__tela'),
      barra: q('.mg__barra'), material: q('.mg__material'), ajuda: q('.mg__ajuda'), resultado: q('.mg__resultado'),
      estrelas: q('.mg__estrelas'), conceito: q('.mg__conceito'), msg: q('.mg__msg'), testar: q('.mg__testar'),
      recomecar: q('.mg__recomecar'), proxima: q('.mg__proxima'), fechar: q('#mgFechar'),
      dica: q('.mg__dica'), dicaLista: q('.mg__dica ol'), dicaBtn: q('.mg__dicabtn'), placar: q('.mg__placar'),
      medidor: q('.mg__medidor'), medrot: q('.mg__medrot'), medval: q('.mg__medval'), medbarra: q('.mg__medbarra i'),
      relogio: q('.mg__relogio'), rec: q('.mg__rec') };
    P.g = P.tela.getContext('2d');
    P.g.imageSmoothingEnabled = false;
    P.fechar.onclick = () => fechar();
    P.testar.onclick = () => botaoTestar();
    P.recomecar.onclick = () => { if (A0) { SOM.clique(); comecaFase(A0.fase); } };
    P.proxima.onclick = () => { if (A0 && A0.fase < 2) { SOM.clique(); comecaFase(A0.fase + 1); } };
    P.dicaBtn.onclick = () => mostraDica();
    el.addEventListener('click', (ev) => { if (ev.target === el) fechar(); });
    // toque, mouse e caneta: tudo pelos pointer events, em coordenadas da tela pequena
    const pos = (ev) => { const r = P.tela.getBoundingClientRect(); return [((ev.clientX - r.left) * LW) / r.width, ((ev.clientY - r.top) * LH) / r.height]; };
    let segurando = false;
    P.barra.addEventListener('pointerdown', () => cronoInicia());
    P.tela.addEventListener('pointerdown', (ev) => {
      cronoInicia();
      if (A0 && A0.estado === 'fim') botaoTestar(); // depois do resultado, tocar na tela volta a montar
      if (!A0 || A0.estado !== 'edita') return;
      ev.preventDefault();
      segurando = true;
      try { P.tela.setPointerCapture(ev.pointerId); } catch (e) { /* tudo bem */ }
      const [x, y] = pos(ev); A0.jogo.toque('down', x, y); atualizaInfo();
    });
    P.tela.addEventListener('pointermove', (ev) => {
      if (!A0 || A0.estado !== 'edita') return;
      const [x, y] = pos(ev); A0.jogo.toque(segurando ? 'move' : 'hover', x, y);
    });
    const solta = (ev) => {
      if (!segurando) return;
      segurando = false;
      if (!A0 || A0.estado !== 'edita') return;
      const [x, y] = pos(ev); A0.jogo.toque('up', x, y); atualizaInfo();
    };
    P.tela.addEventListener('pointerup', solta);
    P.tela.addEventListener('pointercancel', solta);
    P.tela.addEventListener('pointerleave', (ev) => { if (!segurando && A0 && A0.estado === 'edita') A0.jogo.toque('hover', -99, -99); void ev; });
    return P;
  }
  // enquanto o painel está aberto, o teclado é dele (o jogo atrás está travado)
  // (só o keydown: o soltar das teclas segue para o jogo, senão uma tecla de andar segurada ao abrir
  //  ficaria "presa" e o boneco sairia andando sozinho depois de fechar)
  function tecla(ev) {
    if (!A0) return;
    ev.stopImmediatePropagation();
    if (ev.key === 'Enter' && !ev.repeat && DL.MgPadrao.temIntro(P.box)) { ev.preventDefault(); DL.MgPadrao.enter(P.box); return; }
    if (ev.code === 'Escape') { ev.preventDefault(); fechar(); }
  }
  /* O cronômetro da fase (performance.now: o relógio do jogo, que o jogador não muda mexendo no relógio do
     aparelho). acum = ms já contados; desde = quando voltou a contar (null = parado). */
  const novoCrono = () => ({ acum: 0, desde: null, iniciado: false, parado: false });
  function cronoInicia() { const c = A0 && A0.crono; if (!c || c.iniciado) return; c.iniciado = true; c.desde = performance.now(); }
  function cronoPausa() { const c = A0 && A0.crono; if (c && c.desde != null) { c.acum += performance.now() - c.desde; c.desde = null; } }
  function cronoContinua() { const c = A0 && A0.crono; if (c && c.iniciado && !c.parado && c.desde == null) c.desde = performance.now(); }
  const cronoMs = () => { const c = A0 && A0.crono; return c ? c.acum + (c.desde != null ? performance.now() - c.desde : 0) : 0; };
  const fmtTempo = (ms) => { const s = Math.floor(ms / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  let relogioTxt = '';
  function mostraRelogio() {
    const t = fmtTempo(cronoMs());
    if (t !== relogioTxt) { relogioTxt = t; P.relogio.textContent = t; }
  }
  function mostraRecorde() {
    const r = Progresso.recorde(A0.def.id, A0.fase);
    P.rec.textContent = r ? 'Recorde ' + fmtTempo(r.tempo_ms) : '';
  }
  // o XP de uma vitória: base pela dificuldade + bônus de tempo + bônus por estrela
  function calculaXp(fase, f, tempoMs, est) {
    const base = XP.base[fase] || XP.base[0], T0 = f.tempo || TEMPO_PADRAO, s = tempoMs / 1000;
    const k = s <= T0.ouro ? 1 : s >= T0.limite ? 0 : 1 - (s - T0.ouro) / (T0.limite - T0.ouro);
    const tempo = Math.round(base * XP.bonusTempo * k), estrelas = XP.porEstrela * est;
    return { base, tempo, estrelas, total: base + tempo + estrelas };
  }
  function estrelasHtml(n) { let s = ''; for (let i = 0; i < 3; i++) s += '<i class="mg__estrela' + (i < n ? ' is-on' : '') + '" aria-hidden="true"></i>'; return s; }
  function desenhaFases() {
    const { def } = A0;
    P.fases.innerHTML = '';
    def.fases.forEach((f, i) => {
      const b = document.createElement('button');
      const est = Progresso.estrelas(def.id, i), livre = i === 0 || Progresso.estrelas(def.id, i - 1) > 0;
      b.type = 'button';
      b.className = 'mg__fase' + (i === A0.fase ? ' is-sel' : '') + (est ? ' is-ok' : '');
      b.disabled = !livre;
      b.setAttribute('aria-label', 'Fase ' + (i + 1) + ', ' + NOMES_FASE[i] + (est ? ', ' + est + ' estrelas' : livre ? '' : ', bloqueada'));
      b.innerHTML = '<span>' + (i + 1) + ' · ' + NOMES_FASE[i] + '</span><span class="mg__mini">' + (livre ? estrelasHtml(est) : '<em>bloqueada</em>') + '</span>';
      b.onclick = () => { if (livre && i !== A0.fase) { SOM.clique(); comecaFase(i); } };
      P.fases.appendChild(b);
    });
  }
  function atualizaInfo() {
    if (!A0) return;
    P.material.textContent = A0.jogo.material();
    // o medidor do topo (ex.: o orçamento da ponte) e o Testar desligado quando o minigame não deixa testar
    const m = A0.jogo.medidor ? A0.jogo.medidor() : null;
    P.medidor.hidden = !m;
    if (m) {
      P.medrot.textContent = m.rotulo; P.medval.textContent = m.valor;
      P.medbarra.style.width = Math.min(100, Math.round(m.frac * 100)) + '%';
      P.medidor.classList.toggle('is-estourou', !!m.estourou);
    }
    const bloq = A0.estado === 'edita' && A0.jogo.podeTestar ? A0.jogo.podeTestar() : null;
    P.testar.disabled = !!bloq;
    P.testar.title = bloq || '';
  }
  function msg(html, tom) { P.msg.innerHTML = tom ? '<span class="' + tom + '">' + html + '</span>' : html; }
  function comecaFase(i) {
    A0.fase = i;
    A0.estado = 'edita';
    P.resultado.hidden = true;
    P.proxima.hidden = true;
    P.testar.textContent = 'Testar';
    P.barra.innerHTML = '';
    A0.jogo.iniciar(i, A0.def.fases[i]);
    A0.crono = novoCrono(); relogioTxt = '';
    A0.dicas = 0;
    P.dica.hidden = true;
    P.dicaLista.innerHTML = '';
    atualizaBotaoDica();
    P.ajuda.textContent = A0.def.fases[i].ajuda || A0.def.ajuda;
    msg(A0.def.fases[i].objetivo || '');
    desenhaFases();
    atualizaInfo();
    mostraRecorde();
  }
  // reabre um minigame que já estava montado (MEMORIA): a mesma fase, as mesmas peças e as dicas já vistas
  function retomaFase() {
    const f = A0.def.fases[A0.fase], lista = f.dicas || [];
    A0.estado = 'edita';
    P.resultado.hidden = true;
    P.proxima.hidden = true;
    P.testar.textContent = 'Testar';
    P.ajuda.textContent = f.ajuda || A0.def.ajuda;
    msg(f.objetivo || '');
    P.dicaLista.innerHTML = '';
    lista.slice(0, A0.dicas).forEach((t) => { const li = document.createElement('li'); li.textContent = t; P.dicaLista.appendChild(li); });
    P.dica.hidden = !A0.dicas;
    atualizaBotaoDica();
    if (A0.jogo.dica) A0.jogo.dica(A0.dicas, lista.length);
    P.barra.innerHTML = '';
    if (A0.jogo.retomar) A0.jogo.retomar(); // (o minigame redesenha os botões dele, como a paleta das engrenagens)
    if (!A0.crono) A0.crono = novoCrono();
    A0.crono.parado = false; relogioTxt = '';
    cronoContinua(); // (pausado quando fechou o painel: volta a contar de onde parou)
    desenhaFases();
    atualizaInfo();
    mostraRecorde();
  }
  function botaoTestar() {
    if (!A0) return;
    if (A0.estado === 'edita') {
      cronoInicia();
      const erro = A0.jogo.testar();
      if (erro) { SOM.erro(); msg(erro, 'bad'); return; }
      A0.estado = 'testa';
      garantePartida(A0.def.id); // (se a fase for vencida, o resultado vai para o ranking)
      P.testar.textContent = 'Parar';
      msg('Testando…');
      SOM.clique();
    } else {
      // parar o teste (ou depois do resultado): volta a montar com o que já estava. Depois de vencer, o
      // cronômetro continua de onde parou (melhorar a ponte conta tempo); um tempo novo só com "Recomeçar".
      A0.jogo.parar();
      A0.estado = 'edita';
      if (A0.crono && A0.crono.parado) { A0.crono.parado = false; cronoContinua(); }
      P.testar.textContent = 'Testar';
      P.resultado.hidden = true;
      P.proxima.hidden = true;
      msg(A0.def.fases[A0.fase].objetivo || '');
      atualizaInfo();
    }
    atualizaInfo();
  }
  // o minigame avisa o fim do teste: venceu (com quanto material) ou não (e por quê)
  function fim(ok, uso, texto) {
    if (!A0 || A0.estado !== 'testa') return;
    A0.estado = 'fim';
    const f = A0.def.fases[A0.fase];
    P.testar.textContent = ok ? 'Montar de novo' : 'Corrigir';
    if (ok) {
      const est = uso <= f.estrelas[0] ? 3 : uso <= f.estrelas[1] ? 2 : 1;
      // o tempo para aqui (o que conta para o recorde e para o XP)
      cronoPausa(); A0.crono.parado = true;
      const tempoMs = Math.max(1, Math.round(A0.crono.acum));
      const id = A0.def.id, fase = A0.fase, xp = calculaXp(fase, f, tempoMs, est);
      const rec = Progresso.recorde(id, fase), novoTempo = !rec || tempoMs < rec.tempo_ms;
      // repetir uma fase só dá XP se bater o próprio recorde de XP dela (e só a diferença): sem farmar
      const ganho = Math.max(0, xp.total - (rec ? rec.xp : 0));
      const r = leRecordes(); r[id] = r[id] || {};
      r[id][fase] = { tempo_ms: rec ? Math.min(rec.tempo_ms, tempoMs) : tempoMs, xp: rec ? Math.max(rec.xp, xp.total) : xp.total };
      gravaRecordes(r);
      salvaResultado({ minigame: id, fase, tempo_ms: tempoMs, estrelas: est, xp: xp.total });
      Progresso.vence(id, fase, est);
      pontuar(id, A0.game); // (o total de estrelas também vale pontos no ranking do jogo: DL.Desafios)
      P.estrelas.innerHTML = estrelasHtml(est) + '<span>' + (est === 3 ? 'Perfeito: pouco material!' : est === 2 ? 'Muito bom! Dá para gastar menos.' : 'Funcionou! Tente gastar menos material.') + '</span>';
      placar({ tempoMs, recordeMs: rec ? rec.tempo_ms : null, novoTempo, xp, ganho, repetida: !!rec });
      mostraRecorde();
      hudXp(true);
      // o placar fica à vista (a caixa rola até ele se precisar)
      requestAnimationFrame(mostraResultado);
      P.conceito.textContent = A0.def.conceito;
      P.resultado.hidden = false;
      P.proxima.hidden = A0.fase >= 2;
      msg(texto || 'Fase vencida!', 'ok');
      SOM.vitoria();
      desenhaFases();
    } else {
      const resta = A0.dicas < (f.dicas || []).length;
      msg((texto || 'Não deu certo. Ajuste e teste de novo.') + (resta ? ' <span class="mg__pede">Precisa de ajuda? Toque em Dica.</span>' : ''), 'bad');
      P.dicaBtn.classList.toggle('is-pulsa', resta);
      SOM.derrota();
    }
  }
  // rola a caixa até o resultado ficar à vista acima do rodapé fixo (sem esconder o começo dele)
  function mostraResultado() {
    if (P.resultado.hidden) return;
    const box = P.box, foot = box.querySelector('.panel__foot'), r = P.resultado.getBoundingClientRect(), b = box.getBoundingClientRect();
    const fundo = foot ? foot.getBoundingClientRect().top : b.bottom, falta = r.bottom - fundo + 8, folga = r.top - b.top - 8;
    if (falta > 0) box.scrollTo({ top: box.scrollTop + Math.min(falta, folga), behavior: 'smooth' });
  }
  // o placar da vitória: tempo, recorde (com o selo NOVO RECORDE!) e o XP ganho contando
  function placar(o) {
    const linhas =
      '<div class="mg__linha"><span>Tempo</span><b>' + fmtTempo(o.tempoMs) + '</b>' + (o.novoTempo ? '<em class="mg__selo">NOVO RECORDE!</em>' : '') + '</div>' +
      '<div class="mg__linha"><span>Seu recorde</span><b>' + fmtTempo(o.novoTempo ? o.tempoMs : o.recordeMs) + '</b></div>' +
      '<div class="mg__linha mg__linha--xp"><span>XP ganho</span><b class="mg__xpnum">+0</b>' +
      '<small>' + o.xp.base + ' da fase + ' + o.xp.tempo + ' de tempo + ' + o.xp.estrelas + ' de estrelas = ' + o.xp.total + '</small></div>' +
      (o.repetida && !o.ganho ? '<p class="mg__aviso">Fase repetida: só ganha XP quem bate o próprio recorde (seu melhor nesta fase vale mais).</p>'
        : o.repetida ? '<p class="mg__aviso">Fase repetida: você ganhou a diferença para o seu recorde anterior.</p>' : '');
    P.placar.innerHTML = linhas;
    const el = P.placar.querySelector('.mg__xpnum'), t0 = performance.now(), dur = 900;
    const conta = (now) => {
      const k = Math.min(1, (now - t0) / dur), v = Math.round(o.ganho * (1 - Math.pow(1 - k, 3)));
      el.textContent = '+' + v;
      if (k < 1 && P.placar.contains(el)) requestAnimationFrame(conta);
    };
    requestAnimationFrame(conta);
  }
  // o XP total do jogador (os 3 minigames somados), num cantinho do HUD do jogo
  let HUD = null;
  function hudXp(pisca) {
    const total = xpTotal();
    if (!total) { if (HUD) HUD.hidden = true; return; }
    if (!HUD) {
      HUD = document.createElement('div');
      HUD.id = 'mgXp'; HUD.className = 'mg-xp'; HUD.setAttribute('aria-live', 'polite');
      HUD.innerHTML = '<i aria-hidden="true"></i><span></span>';
      document.body.appendChild(HUD);
    }
    HUD.hidden = false;
    HUD.querySelector('span').textContent = 'XP ' + String(total).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    HUD.title = 'XP dos minigames de engenharia';
    if (pisca) { HUD.classList.remove('is-novo'); void HUD.offsetWidth; HUD.classList.add('is-novo'); }
  }

  /* As dicas: cada fase tem algumas (fase.dicas), mostradas uma de cada vez; a última costuma vir com um
     desenho na tela (o minigame recebe jogo.dica(n, total) e desenha a solução tracejada) */
  function mostraDica() {
    if (!A0) return;
    const lista = A0.def.fases[A0.fase].dicas || [];
    if (A0.dicas >= lista.length) return;
    A0.dicas++;
    const li = document.createElement('li');
    li.textContent = lista[A0.dicas - 1];
    P.dicaLista.appendChild(li);
    P.dica.hidden = false;
    if (A0.jogo.dica) A0.jogo.dica(A0.dicas, lista.length);
    P.dicaBtn.classList.remove('is-pulsa');
    atualizaBotaoDica();
    SOM.clique();
  }
  function atualizaBotaoDica() {
    const total = (A0.def.fases[A0.fase].dicas || []).length;
    P.dicaBtn.hidden = !total;
    P.dicaBtn.disabled = A0.dicas >= total;
    P.dicaBtn.classList.remove('is-pulsa');
    P.dicaBtn.textContent = A0.dicas >= total ? 'Sem mais dicas' : 'Dica ' + (A0.dicas + 1) + '/' + total;
    if (A0.jogo.dica && !A0.dicas) A0.jogo.dica(0, total);
  }
  let raf = 0, ant = 0;
  function quadro(now) {
    if (!A0) return;
    const dt = Math.min(0.05, (now - ant) / 1000 || 0);
    ant = now;
    if (A0.estado === 'testa' || A0.jogo.sempre) A0.jogo.atualizar(dt);
    mostraRelogio();
    const g = P.g;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    A0.jogo.desenhar(g, A0.estado);
    raf = requestAnimationFrame(quadro);
  }
  // o que já estava montado em cada minigame (enquanto a página está aberta): fechar sem querer não apaga
  const MEMORIA = {};
  function abrir(game, id) {
    const def = JOGOS[id];
    if (!def) throw new Error('Minigame não encontrado: ' + id);
    painel();
    if (A0) fechar();
    const api = { LW, LH, DES, SOM, fim, msg, atualizaInfo, barra: P.barra, get estado() { return A0 && A0.estado; } };
    const mem = MEMORIA[id];
    A0 = mem ? { def, jogo: mem.jogo, fase: mem.fase, estado: 'edita', game, dicas: mem.dicas, crono: mem.crono } : { def, jogo: def.criar(api), fase: 0, estado: 'edita', game };
    P.box.style.setProperty('--mg-cor', def.cor);
    P.curso.textContent = 'Desafio · ' + def.curso;
    P.titulo.textContent = def.titulo;
    if (game) game.locked = true;
    P.el.classList.add('is-open');
    if (mem) retomaFase();
    else {
      // começa na primeira fase ainda não vencida (que já esteja liberada)
      let f = 0;
      while (f < 2 && Progresso.estrelas(id, f) > 0) f++;
      comecaFase(f);
    }
    window.addEventListener('keydown', tecla, true);
    ant = performance.now();
    raf = requestAnimationFrame(quadro);
    pontuar(id, game); // estrelas de antes do cadastro (ou que não subiram sem rede) entram no ranking agora
    // a tela de início no padrão dos minigames (mg-padrao.js): por baixo já fica a fase montada
    const I = def.intro || {};
    DL.MgPadrao.intro(P.box, {
      antes: P.corpo, arte: def.id,
      titulo: I.titulo || def.acao, texto: I.texto || def.ajuda,
      fases: [['Fase 1 · Monte', I.monte || def.ajuda], ['Fase 2 · Teste', I.teste || 'Aperte Testar para ver se funciona. São 3 níveis: fácil, médio e difícil.']],
      dica: I.dica || def.conceito,
      botao: mem ? 'Continuar de onde parou' : 'Começar',
      comecar: () => P.testar.focus({ preventScroll: true }),
    });
  }
  function fechar() {
    if (!A0) return;
    const game = A0.game;
    if (A0.estado !== 'edita') A0.jogo.parar(); // (fechou no meio do teste: volta a montar com o que estava)
    if (A0.jogo.fechar) A0.jogo.fechar();
    cronoPausa(); // (o cronômetro pausa com o painel fechado)
    MEMORIA[A0.def.id] = { jogo: A0.jogo, fase: A0.fase, dicas: A0.dicas || 0, crono: A0.crono };
    A0 = null;
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', tecla, true);
    DL.MgPadrao.fecharIntro(P.box);
    P.el.classList.remove('is-open');
    if (game) game.locked = false;
  }

  /* ------------------------------------------------------------------ */
  /* A mesa (Sala 7): a plaquinha com o curso e o objeto em cima          */
  /* ------------------------------------------------------------------ */
  const PLACAS = {};
  function placa(def) {
    if (PLACAS[def.id]) return PLACAS[def.id];
    const w = txtW(def.curto) + 6, c = DL.mk(w, 9), g = c.getContext('2d');
    R(g, 0, 0, w, 9, def.cor); R(g, 0, 8, w, 1, DL.shade(def.cor, -0.3)); R(g, 0, 0, w, 1, DL.shade(def.cor, 0.3));
    txt(g, def.curto, 3, 2, def.corTexto || '#ffffff');
    return (PLACAS[def.id] = c);
  }
  const IX = (x, y) => x - y, IY = (x, y, z) => (x + y) / 2 - (z || 0);
  // e.mx, e.my: o centro do tampo da mesa (px do chão); o tampo fica na altura 15
  function desenharMesa(g, sc, e) {
    const def = JOGOS[e.variant];
    if (!def) return null;
    const K = DL.isoKit, Z = 15, cx = e.mx, cy = e.my;
    K.isoT(g, sc);
    // o objeto, na parte de trás do tampo (a folha da atividade continua no meio)
    if (def.id === 'ponte') {
      // a maquete da ponte: base de madeira, dois pilares e a treliça laranja dos dois lados
      const x0 = cx - 13, x1 = cx + 1, y0 = cy - 7, y1 = cy - 3;
      K.box(g, x0, y0, x1, y1, Z, Z + 1, { s: '#b98a55', e: '#9a6f40', t: '#d9ad75' });
      K.box(g, x0, y0, x0 + 2, y1, Z + 1, Z + 4, { s: '#8a919c', e: '#6b717b', t: '#aab1bb' });
      K.box(g, x1 - 2, y0, x1, y1, Z + 1, Z + 4, { s: '#8a919c', e: '#6b717b', t: '#aab1bb' });
      K.box(g, x0, y0 + 0.5, x1, y1 - 0.5, Z + 4, Z + 4.6, { s: '#4a505b', e: '#3a3f47', t: '#5d6573' });
      for (const y of [y0 + 0.5, y1 - 0.5]) {
        K.line(g, [x0, y, Z + 4.6], [x1, y, Z + 4.6], def.cor, 0.8);
        K.line(g, [x0 + 2, y, Z + 8], [x1 - 2, y, Z + 8], def.cor, 0.8);
        for (let k = 0; k < 4; k++) { const a = x0 + (k * (x1 - x0)) / 4, b = x0 + ((k + 1) * (x1 - x0)) / 4; K.line(g, [a, y, Z + 4.6], [(a + b) / 2, y, Z + 8], def.cor, 0.7); K.line(g, [(a + b) / 2, y, Z + 8], [b, y, Z + 4.6], def.cor, 0.7); }
      }
    } else if (def.id === 'cidade') {
      // a lâmpada: acende quando alguma fase da Elétrica já foi vencida
      const x = cx - 6, y = cy - 5, acesa = Progresso.vencidas('cidade') > 0;
      K.box(g, x - 3, y - 3, x + 3, y + 3, Z, Z + 2, { s: '#3a3f47', e: '#2a2e35', t: '#5d6573' });
      K.box(g, x - 1.5, y - 1.5, x + 1.5, y + 1.5, Z + 2, Z + 5, { s: '#b9c0c9', e: '#9aa3b0', t: '#d8dde3' });
      const X = IX(x, y), Y = IY(x, y, Z + 9);
      if (acesa) {
        g.save(); g.globalCompositeOperation = 'lighter';
        const gr = g.createRadialGradient(X, Y, 0, X, Y, 14);
        gr.addColorStop(0, 'rgba(255,225,120,0.75)'); gr.addColorStop(1, 'rgba(255,200,80,0)');
        g.fillStyle = gr; g.fillRect(X - 14, Y - 14, 28, 28); g.restore();
      }
      disco(g, X, Y, 4, acesa ? '#ffe27a' : '#cfd6dc');
      disco(g, X - 1, Y - 1, 1, '#ffffff');
      R(g, Math.round(X) - 1, Math.round(Y) + 1, 3, 1, acesa ? '#ffb02e' : '#9aa3b0');
    } else {
      // a engrenagem em pé num suporte, girando devagar
      const x = cx - 6, y = cy - 5;
      K.box(g, x - 4, y - 2, x + 4, y + 2, Z, Z + 1.5, { s: '#3a3f47', e: '#2a2e35', t: '#5d6573' });
      K.box(g, x - 0.7, y - 0.7, x + 0.7, y + 0.7, Z + 1.5, Z + 7, { s: '#8a919c', e: '#6b717b', t: '#aab1bb' });
      engrenagemTela(g, IX(x, y), IY(x, y, Z + 9), 6, 8, (sc.t || 0) * 0.8, '#aab1bb', '#6b717b', def.cor);
    }
    // a plaquinha com o nome do curso, em pé sobre dois palitos, atrás do objeto
    const pl = placa(def), px0 = cx - pl.width / 2, py = cy - 10, zb = Z + 13;
    K.line(g, [px0 + 2, py, Z], [px0 + 2, py, zb], '#5d6573', 0.8);
    K.line(g, [px0 + pl.width - 2, py, Z], [px0 + pl.width - 2, py, zb], '#5d6573', 0.8);
    K.setMap(g, sc, [px0, py + 0.05, zb + 9], [1, 0, 0], [0, 0, -1]);
    g.drawImage(pl, 0, 0);
    K.isoT(g, sc);
    return null;
  }
  // uma engrenagem vista de frente (na tela): raio r, n dentes, ângulo a
  function engrenagemTela(g, cx, cy, r, n, a, cor, corEsc, cubo) {
    g.save();
    g.translate(cx, cy); g.rotate(a);
    g.fillStyle = cor;
    g.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const ang = (i / (n * 2)) * Math.PI * 2, rr = i % 2 ? r : r + 1.6;
      const a0 = ang - Math.PI / (n * 2) * 0.55, a1 = ang + Math.PI / (n * 2) * 0.55;
      if (i === 0) g.moveTo(Math.cos(a0) * rr, Math.sin(a0) * rr); else g.lineTo(Math.cos(a0) * rr, Math.sin(a0) * rr);
      g.lineTo(Math.cos(a1) * rr, Math.sin(a1) * rr);
    }
    g.closePath(); g.fill();
    g.fillStyle = corEsc; g.beginPath(); g.arc(0, 0, r * 0.55, 0, Math.PI * 2); g.fill();
    g.fillStyle = cubo || cor; g.beginPath(); g.arc(0, 0, r * 0.3, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  DL.MiniEng = {
    LW, LH, Progresso, SOM, DES,
    registrar(def) { JOGOS[def.id] = def; },
    // ranking (Trivento)
    desafioDe, totalEstrelas, pontuar,
    jogo: (id) => JOGOS[id],
    abrir,
    fechar,
    aberto: () => !!A0,
    // a dica do E na mesa
    dica: (id) => (JOGOS[id] ? JOGOS[id].curso + ' · ' + JOGOS[id].acao : null),
    desenharMesa,
    engrenagemTela,
    get atual() { return A0; }, // (para os testes)
    XP, salvaResultado, calculaXp,
  };
  // o XP total aparece no HUD desde o começo, se o jogador já tiver algum
  if (typeof document !== 'undefined' && document.body) hudXp(false);
  else if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('DOMContentLoaded', () => hudXp(false));
})();
