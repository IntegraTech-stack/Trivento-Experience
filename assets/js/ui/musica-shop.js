/* Trivento Experience — as MÚSICAS da Trivento Shop (o tocador de fundo).

   Cada música tem DUAS versões:
     · original   o MP3 da música (com a cantora), em musicas/original/
     · game       uma batida lo-fi feita para o jogo (sem voz, mesmo BPM e tom), em musicas/game/
                  (.ogg; se o navegador não abrir .ogg, usa o .mp3 igual)
   Toca uma de cada vez, baixinho (VOLUME_FUNDO), em loop, com fade de 1 s ao começar e ao parar.

   PREÇO: precoXP: 0 = grátis. Trocou por um número maior que 0, a loja passa a cobrar esse XP da carteira
   (ui/carteira.js) e só libera se o jogador tiver XP suficiente.

   Guardado no localStorage ('trivento-musicas'): músicas liberadas, música + versão escolhidas,
   volume (0–100, multiplica o VOLUME_FUNDO) e ligado/desligado.
   O navegador não deixa tocar som sozinho ao abrir a página: se a música estava ligada, ela volta no
   primeiro clique/tecla do jogador. Aba escondida: o AudioContext é pausado (engine/audio-unlock.js) e o
   <audio> da versão original também, então nada acumula nem toca em dobro.
   Fica no canal "Música e ambiente" das Configurações (DL.Volume) e abaixa sozinha durante vídeo do
   YouTube ou chamada no celular (DL.MusicaShop.abafa).

   DL.MusicaShop = {
     MUSICAS, VOLUME_FUNDO,
     liberada(id)  comprar(id) → { ok } | { ok:false, motivo, falta }
     tocar(id, versao)  parar()  ligar(sim)  ligado()  volume(0..100?)  atual() → { id, versao } | null
     prepara(id)   começa a carregar a versão game antes (o menu de versões chama ao abrir)
     tocando() → { id, versao } | null  (o que está saindo agora)
     abafa(motivo, sim)
   }
   Avisa as mudanças com o evento window 'venti:musica'. */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});

  // ====== AS MÚSICAS DA LOJA — para cobrar XP, troque precoXP: 0 por um valor (ex.: precoXP: 300) ======
  const MUSICAS = [
    { id: 'farol', nome: 'Farol da educação', artista: 'Trivento Educação', precoXP: 0, cor: '#56f2b1',
      original: 'musicas/original/farol-da-educacao.mp3', game: 'musicas/game/farol-da-educacao-lofi.ogg', gameMp3: 'musicas/game/farol-da-educacao-lofi.mp3' },
    { id: 'tecendo', nome: 'Tecendo o futuro', artista: 'Trivento Educação', precoXP: 0, cor: '#ff9ccb',
      original: 'musicas/original/tecendo-o-futuro.mp3', game: 'musicas/game/tecendo-o-futuro-lofi.ogg', gameMp3: 'musicas/game/tecendo-o-futuro-lofi.mp3' },
    { id: 'meu-lugar', nome: 'Meu lugar', artista: 'Trivento Educação', precoXP: 0, cor: '#7cc4ff',
      original: 'musicas/original/meu-lugar.mp3', game: 'musicas/game/meu-lugar-lofi.ogg', gameMp3: 'musicas/game/meu-lugar-lofi.mp3' },
  ];
  const VOLUME_FUNDO = 1.4;   // volume de fundo. Era 0.3; aumentado a pedido (0.45 → 0.7 → 1.4).
                             // Acima de 1 passa do volume do arquivo: um limitador (abaixo) segura os picos para não distorcer.
  const FADE_ENTRA = 1.0;    // segundos de fade-in
  const FADE_SAI = 0.8;      // segundos de fade-out (ao parar ou trocar)
  const KEY = 'trivento-musicas';
  const VERSOES = { original: 'Versão Original', game: 'Versão Game (lo-fi)' };

  const porId = (id) => MUSICAS.find((m) => m.id === id) || null;

  // ------------------------------------------------------------------ o que fica salvo
  function le() {
    const p = { liberadas: [], atual: null, volume: 100, ligado: true };
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!v || typeof v !== 'object') return p;
      if (Array.isArray(v.liberadas)) p.liberadas = v.liberadas.filter((id) => porId(id));
      if (v.atual && porId(v.atual.id) && VERSOES[v.atual.versao]) p.atual = { id: v.atual.id, versao: v.atual.versao };
      if (Number.isFinite(v.volume)) p.volume = Math.max(0, Math.min(100, Math.round(v.volume)));
      if (typeof v.ligado === 'boolean') p.ligado = v.ligado;
    } catch (e) { /* começa do zero */ }
    return p;
  }
  let E = le();
  function grava() { try { localStorage.setItem(KEY, JSON.stringify(E)); } catch (e) { /* sem localStorage: só nesta visita */ } }
  const avisa = () => window.dispatchEvent(new CustomEvent('venti:musica', { detail: { atual: E.atual, ligado: E.ligado, volume: E.volume, tocando: tocando() } }));

  // ------------------------------------------------------------------ compra
  const idCarteira = (id) => 'musica-' + id;
  function liberada(id) {
    const m = porId(id);
    if (!m) return false;
    if (E.liberadas.includes(id)) return true;
    return !!(DL.Carteira && DL.Carteira.tem(idCarteira(id)));
  }
  function comprar(id) {
    const m = porId(id);
    if (!m) return { ok: false, motivo: 'invalido' };
    if (liberada(id)) return { ok: true, ja: true };
    const preco = Math.max(0, Math.round(Number(m.precoXP) || 0));
    if (preco > 0) {
      if (!DL.Carteira) return { ok: false, motivo: 'invalido' };
      const r = DL.Carteira.comprar(idCarteira(id), preco); // desconta o XP (só se tiver saldo)
      if (!r.ok && r.motivo !== 'ja') return r;
    }
    E.liberadas.push(id); grava(); avisa();
    return { ok: true };
  }

  // ------------------------------------------------------------------ o áudio
  let ctx = null, saida = null, abafador = null, medidor = null, voz = null, prep = null, gen = 0, pendente = false;
  // voz = a música que está tocando; prep = a que ainda está carregando (cancelada se o jogador trocar antes)
  const motivosAbafa = new Set();
  const buffers = new Map(); // só a versão game que está tocando (para não lotar a memória)
  function contexto() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC({ sampleRate: 48000, latencyHint: 'playback' }); } // 48 kHz = o mesmo das faixas game (loop sem reamostrar)
    catch (e) { try { ctx = new AC(); } catch (e2) { return null; } }
    if (DL.Volume) DL.Volume.canal(ctx, 'musica'); // segue "Música e ambiente" das Configurações
    abafador = ctx.createGain();
    // limitador: com o volume acima de 1, segura os picos (sem ele o som estoura/distorce)
    try {
      const lim = ctx.createDynamicsCompressor();
      lim.threshold.value = -3; lim.knee.value = 3; lim.ratio.value = 20; lim.attack.value = 0.003; lim.release.value = 0.25;
      abafador.connect(lim); lim.connect(ctx.destination);
    } catch (e) { abafador.connect(ctx.destination); }
    saida = ctx.createGain(); saida.connect(abafador);
    saida.gain.value = alvoVolume();
    try { medidor = ctx.createAnalyser(); medidor.fftSize = 2048; abafador.connect(medidor); } catch (e) { medidor = null; } // só mede (testes)
    abafador.gain.value = motivosAbafa.size ? 0 : 1;
    return ctx;
  }
  const alvoVolume = () => { const v = E.volume / 100; return VOLUME_FUNDO * v * v; }; // curva do ouvido
  function rampa(param, valor, seg) {
    const t = ctx.currentTime;
    try {
      param.cancelScheduledValues(t);
      param.setValueAtTime(param.value, t);
      param.linearRampToValueAtTime(valor, t + Math.max(0.02, seg));
    } catch (e) { param.value = valor; }
  }

  // Decodifica num OfflineAudioContext de 48 kHz: funciona antes do 1º clique (sem aviso de autoplay) e o
  // AudioBuffer serve para o contexto que toca. Guarda no máximo 2 faixas (a que toca + a próxima).
  let decod = null;
  function decodificador() {
    if (decod) return decod;
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    try { decod = OAC ? new OAC(2, 1, 48000) : contexto(); } catch (e) { decod = contexto(); }
    return decod;
  }
  function bufferGame(m) {
    if (buffers.has(m.id)) { const p = buffers.get(m.id); buffers.delete(m.id); buffers.set(m.id, p); return p; }
    const dc = decodificador();
    if (!dc) return Promise.reject(new Error('sem Web Audio'));
    const tenta = async (url) => {
      const r = await fetch(url);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const ab = await r.arrayBuffer();
      return await new Promise((ok, erro) => { const p = dc.decodeAudioData(ab, ok, erro); if (p && p.catch) p.catch(erro); });
    };
    const p = tenta(m.game).catch(() => tenta(m.gameMp3)); // .ogg não abriu: usa o .mp3
    buffers.set(m.id, p);
    p.catch(() => buffers.delete(m.id));
    while (buffers.size > 2) buffers.delete(buffers.keys().next().value);
    return p;
  }
  // começa a carregar a versão game antes do clique (menu de versões aberto, ou a última escolha ao abrir o jogo)
  function prepara(id) { const m = porId(id); if (m) bufferGame(m).catch(() => {}); }

  // apaga uma voz com fade e solta tudo dela
  function apaga(v, seg) {
    if (!v || v.morta) return Promise.resolve();
    v.morta = true;
    return new Promise((fim) => {
      try { rampa(v.ganho.gain, 0, seg); } catch (e) { /* ok */ }
      setTimeout(() => {
        try { if (v.fonte) { v.fonte.onended = null; v.fonte.stop(); } } catch (e) { /* já parou */ }
        try { if (v.el) { v.el.pause(); v.el.removeAttribute('src'); v.el.load(); } } catch (e) { /* ok */ }
        try { v.ganho.disconnect(); if (v.no) v.no.disconnect(); } catch (e) { /* ok */ }
        fim();
      }, Math.round(seg * 1000) + 40);
    });
  }

  async function inicia(id, versao) {
    const m = porId(id);
    if (!m || !contexto()) return false;
    const meu = ++gen;
    corta();
    const velha = voz; voz = null;
    if (velha) await apaga(velha, FADE_SAI); // para a anterior ANTES de começar a nova (nunca duas juntas)
    if (meu !== gen) return false;
    try { if (ctx.state !== 'running' && !document.hidden) await ctx.resume(); } catch (e) { /* tenta tocar mesmo assim */ }
    const v = { id, versao, ganho: ctx.createGain(), morta: false };
    v.ganho.gain.value = 0;
    v.ganho.connect(saida);
    prep = v;
    try {
      if (versao === 'game') {
        const b = await bufferGame(m);
        if (meu !== gen || v.morta) { apaga(v, 0.02); return false; }
        const f = ctx.createBufferSource();
        f.buffer = b; f.loop = true; // AudioBuffer em loop: emenda sem pausa
        f.connect(v.ganho); f.start();
        v.fonte = f;
      } else {
        const el = new Audio();
        el.preload = 'auto'; el.loop = true; el.src = m.original;
        v.el = el;
        v.no = ctx.createMediaElementSource(el);
        v.no.connect(v.ganho);
        await el.play(); // pode ser barrado pelo navegador (autoplay): cai no catch
        if (meu !== gen || v.morta) { apaga(v, 0.02); return false; }
      }
    } catch (e) {
      if (prep === v) prep = null;
      apaga(v, 0.02);
      if (meu === gen) {
        pendente = true; // tenta de novo no próximo clique/tecla
        if (e && e.name !== 'NotAllowedError') console.warn('[Trivento Shop] música não tocou:', e && e.message ? e.message : e);
      }
      return false;
    }
    if (prep === v) prep = null;
    voz = v; pendente = false;
    rampa(v.ganho.gain, 1, FADE_ENTRA);
    avisa();
    return true;
  }

  // cancela na hora a música que ainda estava carregando (ela nem chegou a soar: ganho 0)
  function corta() { const p = prep; prep = null; if (p) apaga(p, 0.02); }

  // ------------------------------------------------------------------ comandos
  function tocar(id, versao) {
    if (!porId(id) || !VERSOES[versao] || !liberada(id)) return false;
    E.atual = { id, versao }; E.ligado = true; grava();
    inicia(id, versao);
    avisa();
    return true;
  }
  function parar() {
    E.atual = null; grava();
    gen++; corta(); const v = voz; voz = null; pendente = false;
    if (v) apaga(v, FADE_SAI).then(avisa);
    avisa();
  }
  function ligar(sim) {
    E.ligado = !!sim; grava();
    if (E.ligado) { if (E.atual) inicia(E.atual.id, E.atual.versao); }
    else { gen++; corta(); const v = voz; voz = null; pendente = false; if (v) apaga(v, FADE_SAI).then(avisa); }
    avisa();
  }
  function volume(n) {
    if (n == null) return E.volume;
    E.volume = Math.max(0, Math.min(100, Math.round(Number(n) || 0))); grava();
    if (ctx && saida) rampa(saida.gain, alvoVolume(), 0.08);
    avisa();
    return E.volume;
  }
  function abafa(motivo, sim) {
    if (sim) motivosAbafa.add(motivo); else motivosAbafa.delete(motivo);
    if (ctx && abafador) rampa(abafador.gain, motivosAbafa.size ? 0 : 1, 0.6);
  }
  const tocando = () => (voz && !voz.morta ? { id: voz.id, versao: voz.versao } : null);

  // ------------------------------------------------------------------ volta ao abrir o jogo + aba escondida
  function gesto() {
    if (!pendente || !E.ligado || !E.atual || voz) return;
    pendente = false;
    inicia(E.atual.id, E.atual.versao);
  }
  if (E.ligado && E.atual && liberada(E.atual.id)) {
    pendente = true; // tocava da última vez: volta no 1º clique
    if (E.atual.versao === 'game') setTimeout(() => { if (pendente && E.atual) prepara(E.atual.id); }, 3000); // já deixa a batida pronta
  }
  window.addEventListener('pointerdown', gesto, { passive: true });
  window.addEventListener('keydown', gesto);
  document.addEventListener('visibilitychange', () => {
    const v = voz;
    if (!v || !v.el || v.morta) return;
    if (document.hidden) v.el.pause();
    else v.el.play().catch(() => { pendente = true; voz = null; apaga(v, 0.02); });
  });
  window.addEventListener('storage', (ev) => { if (ev.key === KEY) { const atual = E.atual; E = le(); E.atual = atual; avisa(); } });

  DL.MusicaShop = {
    MUSICAS, VOLUME_FUNDO, VERSOES,
    liberada, comprar, tocar, parar, ligar, volume, abafa, tocando, prepara,
    ligado: () => E.ligado,
    atual: () => (E.atual ? { id: E.atual.id, versao: E.atual.versao } : null),
    porId,
    // para testes: o nível do som que está saindo (0 = silêncio) e o estado do áudio
    _nivel() {
      if (!medidor) return 0;
      const a = new Float32Array(medidor.fftSize); medidor.getFloatTimeDomainData(a);
      let t = 0; for (let i = 0; i < a.length; i++) t += a[i] * a[i];
      return Math.sqrt(t / a.length);
    },
    _estado: () => ({ ctx: ctx ? ctx.state : null, sr: ctx ? ctx.sampleRate : 0, voz: voz ? { id: voz.id, versao: voz.versao, el: !!voz.el, t: voz.el ? voz.el.currentTime : null, pausado: voz.el ? voz.el.paused : null, loop: voz.fonte ? voz.fonte.loop : null, dur: voz.fonte ? voz.fonte.buffer.duration : null } : null, pendente, abafado: motivosAbafa.size, ganho: saida ? saida.gain.value : null }),
  };
})();
