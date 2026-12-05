/* Existing maps keep private AudioContexts. Track construction centrally so all
   of them follow app visibility, without changing their gains or mute choices. */
(function () {
  'use strict';
  const Native = window.AudioContext || window.webkitAudioContext;
  if (!Native) return;
  const contexts = new Map();
  let unlocked = false, primer = null;
  function resume(record) { record.resume().catch(() => {}); }
  function track(ctx) {
    const record = { resume: ctx.resume.bind(ctx), suspend: ctx.suspend.bind(ctx), restore: false };
    contexts.set(ctx, record);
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
