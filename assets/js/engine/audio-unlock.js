/* Existing maps keep private AudioContexts. Track construction centrally so all
   of them follow app visibility, without changing their gains or mute choices.
   Also: each context gets the player's volume (DL.Volume, below). */
(function () {
  'use strict';
  const Native = window.AudioContext || window.webkitAudioContext;
  if (!Native) return;
  const contexts = new Map();
  let unlocked = false, primer = null;
  function resume(record) { record.resume().catch(() => {}); }
  /* Volume do jogador (primeiro acesso / app Configurações: DL.Prefs): cada contexto ganha um volume
     geral entre o som e a saída real. Tudo é "efeitos"; os sons de ambiente (lago, DataLab) se marcam
     como "musica" com DL.Volume.canal(ctx, 'musica'). O botão Som (mudo) de cada mapa continua igual. */
  const ganhoDe = (canal) => {
    const P = window.DL && window.DL.Prefs, v = P && P.volume ? P.volume(canal) : 1;
    return v * v; // curva do ouvido: a metade do controle soa como "metade do volume"
  };
  function poeVolume(ctx, record) {
    try {
      const saida = ctx.destination, ganho = ctx.createGain();
      ganho.connect(saida);
      Object.defineProperty(ctx, 'destination', { configurable: true, get: () => ganho });
      record.ganho = ganho; record.canal = 'efeitos';
      ganho.gain.value = ganhoDe('efeitos');
    } catch (_) { /* sem volume próprio: o som toca como antes */ }
  }
  const DLv = window.DL = window.DL || {};
  DLv.Volume = {
    canal(ctx, canal) {
      const record = contexts.get(ctx);
      if (!record || !record.ganho) return;
      record.canal = canal === 'musica' ? 'musica' : 'efeitos';
      record.ganho.gain.value = ganhoDe(record.canal);
    },
    atualizar() {
      for (const [ctx, record] of contexts) {
        if (!record.ganho) continue;
        const v = ganhoDe(record.canal);
        try {
          const gg = record.ganho.gain, agora = ctx.currentTime;
          gg.cancelScheduledValues(agora);
          if (ctx.state === 'running') { gg.setValueAtTime(gg.value, agora); gg.linearRampToValueAtTime(v, agora + 0.08); } // sem estalo
          else gg.value = v;
        } catch (_) { record.ganho.gain.value = v; }
      }
    },
  };
  function track(ctx) {
    const record = { resume: ctx.resume.bind(ctx), suspend: ctx.suspend.bind(ctx), restore: false };
    contexts.set(ctx, record);
    poeVolume(ctx, record);
    ctx.resume = function () {
      if (document.hidden) { record.restore = true; return Promise.resolve(); }
      return record.resume();
    };
    ctx.addEventListener('statechange', () => {
      if (ctx.state === 'closed') contexts.delete(ctx);
      else if (document.hidden && ctx.state === 'running') { record.restore = true; record.suspend().catch(() => {}); }
    });
    if (document.hidden) { record.restore = ctx.state === 'running'; record.suspend().catch(() => {}); }
    else if (unlocked) resume(record);
    return ctx;
  }
  const Wrapped = new Proxy(Native, { construct(Target, args) { return track(Reflect.construct(Target, args)); } });
  if (window.AudioContext) window.AudioContext = Wrapped;
  if (window.webkitAudioContext) window.webkitAudioContext = Wrapped;
  function unlock() {
    if (document.hidden) return;
    unlocked = true;
    try {
      if (!primer) {
        primer = new Wrapped();
        const source = primer.createBufferSource();
        source.buffer = primer.createBuffer(1, 1, primer.sampleRate);
        source.connect(primer.destination);
        source.onended = () => { primer.close().catch(() => {}); };
        source.start(0);
      }
      for (const [ctx, record] of contexts) if (ctx.state === 'suspended' || ctx.state === 'interrupted') resume(record);
    } catch (_) { /* Audio is optional on unsupported/limited devices. */ }
  }
  window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
  window.addEventListener('keydown', unlock, { capture: true });
  document.addEventListener('visibilitychange', () => {
    for (const [ctx, record] of contexts) {
      if (document.hidden) {
        if (ctx.state === 'running' || ctx.state === 'interrupted') { record.restore = true; record.suspend().catch(() => {}); }
      } else if (record.restore) { record.restore = false; resume(record); }
    }
  });
})();
