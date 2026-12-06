/* Estado efêmero dos emotes. Sem DOM, canvas ou persistência. */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  const COOLDOWN_MS = 1000;
  const CATALOGO = Object.freeze([
    ['acenar', 'Acenar', 'danca', '👋', 2200, false],
    ['danca_pop', 'Dança Pop', 'danca', '🎵', 2000, true],
    ['giro', 'Giro / Breakdance', 'danca', '🌀', 1600, true],
    ['comemorar', 'Comemorar / Pulo', 'danca', '🎉', 2600, false],
    ['palmas', 'Bater Palmas', 'danca', '👏', 3000, false],
    ['pensando', 'Pensando', 'danca', '🤔', 3500, false],
    ['sentar', 'Sentar / Chill', 'danca', '🪑', 2400, true],
    ['coracao', 'Coração', 'reacao', '❤️', 2500, false],
    ['risada', 'Risada', 'reacao', '😂', 2500, false],
    ['joinha', 'Joinha', 'reacao', '👍', 2500, false],
    ['fogo', 'Hype / Fogo', 'reacao', '🔥', 2500, false],
    ['surpresa', 'Surpresa', 'reacao', '😲', 2500, false],
    ['sono', 'Sono', 'reacao', '💤', 2500, false],
    ['cafe', 'Café', 'reacao', '☕', 2500, false],
    ['trofeu', 'GG / Troféu', 'reacao', '🏆', 3000, false],
  ].map(([id, nome, tipo, icone, duracaoMs, loop]) => Object.freeze({ id, nome, tipo, icone, duracaoMs, loop })));
  const catalogo = new Map(CATALOGO.map((e) => [e.id, e]));
  const estados = new Map(), movimentos = new Map(), listeners = new Map();
  let ultimoDisparo = -Infinity;
  const alvoOK = (v) => typeof v === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(v);
  function emit(evento, alvo, emote, t) {
    for (const fn of Array.from(listeners.get(evento) || [])) {
      try { fn({ alvo, emote, t }); } catch (e) { console.warn('[Emotes] listener:', e); }
    }
  }
  function encerrar(alvo, t) {
    const atual = estados.get(alvo);
    if (!atual) return false;
    clearTimeout(atual.timer); estados.delete(alvo);
    emit('fim', alvo, atual.emote, t);
    return true;
  }
  function publicar(emote, t) {
    const r = DL.Online && DL.Online.Realtime;
    // A animação local independe da disponibilidade do transporte.
    try { if (r && r.publicarEmote) r.publicarEmote(emote, t); } catch (_) { /* solo */ }
  }
  function iniciar(alvo, emote, inicio) {
    encerrar(alvo, Date.now());
    const atual = { emote, inicio, fim: emote.loop ? null : inicio + emote.duracaoMs, timer: null };
    estados.set(alvo, atual);
    if (atual.fim !== null) atual.timer = setTimeout(() => {
      if (estados.get(alvo) === atual) encerrar(alvo, atual.fim);
    }, Math.max(0, atual.fim - Date.now()));
    emit('inicio', alvo, emote, inicio);
  }
  function cancelar(alvo = 'local') {
    const t = Date.now(), cancelou = encerrar(alvo, t);
    if (cancelou && alvo === 'local') publicar(null, t);
    return cancelou;
  }
  DL.Emotes = {
    CATALOGO, COOLDOWN_MS,
    disparar(emoteId) {
      const emote = catalogo.get(emoteId), t = Date.now();
      if (!emote) return { ok: false, motivo: 'emote_invalido' };
      if (t - ultimoDisparo < COOLDOWN_MS) return { ok: false, motivo: 'cooldown' };
      if (emote.tipo === 'danca' && movimentos.get('local')) return { ok: false, motivo: 'movimento' };
      ultimoDisparo = t;
      iniciar('local', emote, t); publicar(emote.id, t);
      return { ok: true, motivo: null };
    },
    cancelar,
    estado(alvo = 'local') {
      const atual = estados.get(alvo);
      if (!atual) return null;
      if (atual.fim !== null && Date.now() >= atual.fim) { encerrar(alvo, atual.fim); return null; }
      return { emote: atual.emote, inicio: atual.inicio, fim: atual.fim };
    },
    observarMovimento(alvo, moving) {
      if (!alvoOK(alvo) || typeof moving !== 'boolean') return;
      // Só o movimento local precisa ser lembrado para validar novos disparos.
      if (alvo === 'local') movimentos.set(alvo, moving);
      const atual = estados.get(alvo);
      if (moving && atual && atual.emote.tipo === 'danca') cancelar(alvo);
    },
    // Entrada exclusiva de remotos, validada também pelo transporte da sala.
    receber(alvo, emoteId, t) {
      if (!alvoOK(alvo) || alvo === 'local' || !Number.isSafeInteger(t) || t < 0) return false;
      const agora = Date.now();
      if (t > agora + 5000 || agora - t > 30000) return false;
      if (emoteId === null) { encerrar(alvo, agora); return true; }
      const emote = catalogo.get(emoteId);
      if (!emote) return false;
      const inicio = Math.min(t, agora);
      if (!emote.loop && inicio + emote.duracaoMs <= agora) return false;
      iniciar(alvo, emote, inicio); return true;
    },
    on(evento, fn) {
      if (!['inicio', 'fim'].includes(evento) || typeof fn !== 'function') return () => {};
      if (!listeners.has(evento)) listeners.set(evento, new Set());
      listeners.get(evento).add(fn);
      return () => DL.Emotes.off(evento, fn);
    },
    off(evento, fn) { const lista = listeners.get(evento); if (lista) lista.delete(fn); },
  };
})();
