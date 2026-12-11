/* Venti Experience — MINIGAMES DE ENGENHARIA: a parte comum aos três (ponte.js, cidade.js, engrenagens.js).
   Ficam nas mesas redondas da Sala 7 (maps/faculdade-salas.js, itens7): Civil, Elétrica e Mecânica.

   Daqui sai, igual para os três:
     a janela     o painel de pixel art no visual dos minigames de Biomedicina fica em ui-minigame.js
                  (DL.MiniEngUI): barra do topo, fases, cronômetro, dicas, resultado, medalhas e figurinhas
     a tela       o jogo desenha num canvas pequeno (240 × 150), ampliado em escala inteira lá na janela
     as fases     Fácil, Médio e Difícil; a próxima abre quando a anterior é vencida
     as estrelas  1 a 3, como na Biomedicina: 1 por vencer + 1 pela velocidade + 1 pelo critério do jogo
                  (Ponte: dentro do orçamento; Elétrica: sem curto; Mecânica: sem erros). Quem conta é a
                  janela (ui-minigame.js), com o def.resultado(...) de cada minigame
     o progresso  fases vencidas e estrelas no localStorage ('venti-minigames')
     a mesa       a plaquinha com o nome do curso e o objeto em cima da mesa (maquete, lâmpada, engrenagem)

   o ranking    o total de estrelas das 3 fases vale pontos no ranking do jogo (DL.Desafios, desafios.js):
                o desafio é 'eng_' + id (ou def.desafio) e precisa estar no CATALOGO e numa migration
                (o teste tests/minigames-ranking.test.cjs avisa se faltar)

   Cada minigame se registra com DL.MiniEng.registrar({ id, curso, curto, cor, acao, titulo, conceito, ajuda,
   fases, criar(api), resultado(o), desafio? }); criar devolve { iniciar(fase), atualizar(dt), desenhar(g),
   toque(tipo, x, y), testar(), parar(), material() } e, quando o teste acaba, chama api.fim(ok, uso, mensagem,
   info). As ferramentas (materiais, tamanhos) vão para a janela com api.ferramentas([...]).

   O tempo e o XP (para o ranking que virá) também ficam aqui, iguais para os três:
     cronômetro  conta da primeira mexida na fase até a vitória (performance.now); pausa com o painel
                 fechado ou na tela das fases; só "Recomeçar" (ou começar a fase de novo) zera
     XP          base pela dificuldade + bônus de tempo (fase.tempo = { ouro, limite }, em segundos) +
                 bônus por estrela (veja XP logo abaixo); repetir uma fase só dá a diferença quando bate o
                 próprio recorde de XP daquela fase
     resultados  cada vitória vira { minigame, fase, tempo_ms, estrelas, xp, data } (salvaResultado)

   Atalho para testar: index.html?minigame=ponte (ou cidade, ou engrenagens). */
(function () {
  'use strict';
  const DL = window.DL, R = DL.R, A = DL.Arte;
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
    estrela: () => { tom(880, 0.08, 'triangle', 0.035); tom(1320, 0.12, 'triangle', 0.035, 0.06); },
    cartao: () => tom(620, 0.08, 'triangle', 0.03),
    // (a janela: ui-minigame.js)
    fanfarra: () => [523, 659, 784, 1046].forEach((f, i) => tom(f, 0.13, 'square', 0.03, i * 0.09)),      // a medalha
    moeda: () => { tom(988, 0.05, 'square', 0.025); tom(1319, 0.09, 'square', 0.025, 0.05); },             // o XP subindo
    virar: () => { ruido(0.07, 0.05, 3000); tom(740, 0.06, 'triangle', 0.025, 0.05); },                    // a carta virando
    passa: () => ruido(0.12, 0.035, 1600),                                                                  // trocar de tela
    seleciona: () => tom(523, 0.05, 'square', 0.025),                                                       // escolher fase/material
    testa: () => { tom(392, 0.07, 'square', 0.03); tom(523, 0.07, 'square', 0.03, 0.07); tom(659, 0.1, 'square', 0.03, 0.14); },
    para: () => { tom(523, 0.07, 'square', 0.03); tom(392, 0.1, 'square', 0.03, 0.07); },
    // (a ponte) a buzina do carro (bi-bi!) e a do caminhão (mais grave), e a viga rangendo perto do limite
    buzina: (grave) => { const f = grave ? 233 : 415; for (const d of [0, 0.16]) { tom(f, 0.11, 'square', 0.03, d); tom(f * 1.26, 0.11, 'square', 0.02, d); } },
    rangido: () => { const c = audio(); if (!c) return; const t0 = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(150, t0); o.frequency.linearRampToValueAtTime(95, t0 + 0.22);
      g.gain.setValueAtTime(0.025, t0); g.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.25); o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + 0.27); },
    motor, // motor(true, força 0..1) liga/acelera; motor(false) desliga
  };
  /* O motor: um ronco contínuo (dente de serra grave com filtro e um tremor), enquanto o carro anda (ponte) ou
     as engrenagens giram. Desliga sozinho se ninguém pedir de novo em 0,4 s (fechou a janela, trocou de aba). */
  let MOT = null;
  function motor(liga, forca) {
    if (!liga) { if (MOT) { const m = MOT; MOT = null; try { m.g.gain.setTargetAtTime(0, m.c.currentTime, 0.06); setTimeout(() => { try { m.o.stop(); m.lfo.stop(); } catch (e) { /* já parou */ } }, 400); } catch (e) { /* tudo bem */ } } return; }
    const c = audio(); if (!c) return;
    const k = Math.max(0, Math.min(1, forca == null ? 0.5 : forca));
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
  /* A janela (o painel de pixel art no visual da Biomedicina) fica em    */
  /* minigames/ui-minigame.js (DL.MiniEngUI): fases, cronômetro, dicas,   */
  /* resultado, medalhas e figurinhas. Daqui ela usa o progresso, o XP,   */
  /* os recordes e o ranking (iguais para os três).                      */
  /* ------------------------------------------------------------------ */
  const JOGOS = {};
  const fmtTempo = (ms) => { const s = Math.floor(ms / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  // o XP de uma vitória: base pela dificuldade + bônus de tempo + bônus por estrela
  function calculaXp(fase, f, tempoMs, est) {
    const base = XP.base[fase] || XP.base[0], T0 = f.tempo || TEMPO_PADRAO, s = tempoMs / 1000;
    const k = s <= T0.ouro ? 1 : s >= T0.limite ? 0 : 1 - (s - T0.ouro) / (T0.limite - T0.ouro);
    const tempo = Math.round(base * XP.bonusTempo * k), estrelas = XP.porEstrela * est;
    return { base, tempo, estrelas, total: base + tempo + estrelas };
  }
  // guarda o recorde da fase (o menor tempo e o maior XP, cada um o seu)
  function gravaRecorde(id, fase, tempoMs, xp) {
    const r = leRecordes(), rec = r[id] && r[id][fase];
    r[id] = r[id] || {};
    r[id][fase] = { tempo_ms: rec ? Math.min(rec.tempo_ms, tempoMs) : tempoMs, xp: rec ? Math.max(rec.xp, xp) : xp };
    gravaRecordes(r);
  }
  // o XP total do jogador (os 3 minigames somados), num cantinho do HUD do jogo
  let HUD = null;
  // (agora é o SELO DE XP da carteira, ui/carteira.js: mostra o saldo para gastar na Trivento Shop)
  function hudXp(pisca) {
    if (DL.Carteira && DL.Carteira.selo) return DL.Carteira.selo(pisca);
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
  const UI = () => DL.MiniEngUI;
  function abrir(game, id) {
    if (!JOGOS[id]) throw new Error('Minigame não encontrado: ' + id);
    if (!UI()) throw new Error('A janela dos minigames (ui-minigame.js) não carregou');
    return UI().abrir(game, id);
  }
  function fechar() { if (UI()) UI().fechar(); }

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
    LW, LH, Progresso, SOM, DES, NOMES_FASE, TEMPO_PADRAO,
    registrar(def) { JOGOS[def.id] = def; },
    // ranking (Trivento)
    desafioDe, totalEstrelas, pontuar, garantePartida,
    jogo: (id) => JOGOS[id],
    ids: () => IDS.filter((id) => JOGOS[id]),
    abrir,
    fechar,
    aberto: () => !!(UI() && UI().aberto()),
    // a dica do E na mesa
    dica: (id) => (JOGOS[id] ? JOGOS[id].curso + ' · ' + JOGOS[id].acao : null),
    desenharMesa,
    engrenagemTela,
    get atual() { return UI() ? UI().atual : null; }, // (para os testes)
    XP, salvaResultado, calculaXp, gravaRecorde, hudXp, fmtTempo,
  };
  // o XP total aparece no HUD desde o começo, se o jogador já tiver algum
  if (typeof document !== 'undefined' && document.body) hudXp(false);
  else if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('DOMContentLoaded', () => hudXp(false));
})();
