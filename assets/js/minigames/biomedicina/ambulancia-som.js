/* Trivento Experience — BIOMEDICINA · OS SONS DA CUTSCENE DA AMBULÂNCIA (Web Audio, tudo sintetizado)

   Bio.AmbSom.liga()            cria os sons contínuos (sirene, motor, música) — volume zero até o filme pedir
   Bio.AmbSom.mix(estado)       a cada quadro: { sirene: { vol, tom, pan, modo: 'wail' | 'yelp' }, motor: { vol, rpm },
                                  musica: { vol, tensao 0..1 }, t (tempo do filme) }
   Bio.AmbSom.efeito(nome)      porta, bate, trava, freio, radio, bip, batida, rodinhas, buzina, whoosh, portaAuto
   Bio.AmbSom.desliga()         para tudo (fim do filme, Pular, sair do minigame)

   Os efeitos vão num contexto de áudio e a música em outro, para cada um seguir o seu volume das
   Configurações (DL.Volume, engine/audio-unlock.js). Só toca se o jogo tiver som (DL.sfx). */
(function () {
  'use strict';
  const DL = window.DL, Bio = DL.Bio;
  const S = (Bio.AmbSom = {});
  let fx = null, mu = null, vivo = null, ruido = null;

  function novoCtx(canal) {
    if (!DL.sfx) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { const c = new AC(); if (DL.Volume && canal === 'musica') DL.Volume.canal(c, 'musica'); return c; } catch (e) { return null; }
  }
  function acorda(c) { if (c && c.state === 'suspended') c.resume().catch(() => {}); }
  function bufRuido(c) {
    const n = c.sampleRate * 1.5, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  const alvo = (p, v, c, k) => { try { p.setTargetAtTime(v, c.currentTime, k || 0.03); } catch (e) { /* ok */ } };

  S.liga = function () {
    if (vivo) return;
    fx = fx || novoCtx('efeitos'); mu = mu || novoCtx('musica');
    if (!fx) return;
    acorda(fx); acorda(mu);
    ruido = ruido || bufRuido(fx);
    const c = fx, V = (vivo = { nos: [] });
    const guarda = (n) => { V.nos.push(n); return n; };
    // a SIRENE: onda quadrada + triângulo, filtro passa-baixa, ganho e panorâmico
    V.sG = guarda(c.createGain()); V.sG.gain.value = 0;
    V.sF = guarda(c.createBiquadFilter()); V.sF.type = 'lowpass'; V.sF.frequency.value = 2600; V.sF.Q.value = 0.7;
    V.sP = c.createStereoPanner ? guarda(c.createStereoPanner()) : null;
    V.s1 = guarda(c.createOscillator()); V.s1.type = 'square';
    V.s2 = guarda(c.createOscillator()); V.s2.type = 'triangle';
    const g1 = guarda(c.createGain()); g1.gain.value = 0.35; const g2 = guarda(c.createGain()); g2.gain.value = 0.8;
    V.s1.connect(g1); V.s2.connect(g2); g1.connect(V.sF); g2.connect(V.sF); V.sF.connect(V.sG);
    if (V.sP) { V.sG.connect(V.sP); V.sP.connect(c.destination); } else V.sG.connect(c.destination);
    V.s1.frequency.value = 700; V.s2.frequency.value = 700;
    V.s1.start(); V.s2.start();
    // o MOTOR: dente de serra grave + ruído filtrado
    V.mG = guarda(c.createGain()); V.mG.gain.value = 0;
    V.mF = guarda(c.createBiquadFilter()); V.mF.type = 'lowpass'; V.mF.frequency.value = 260;
    V.m1 = guarda(c.createOscillator()); V.m1.type = 'sawtooth'; V.m1.frequency.value = 42;
    V.m2 = guarda(c.createOscillator()); V.m2.type = 'square'; V.m2.frequency.value = 21;
    const gm2 = guarda(c.createGain()); gm2.gain.value = 0.4;
    V.mN = guarda(c.createBufferSource()); V.mN.buffer = ruido; V.mN.loop = true;
    const gN = guarda(c.createGain()); gN.gain.value = 0.25;
    V.m1.connect(V.mF); V.m2.connect(gm2); gm2.connect(V.mF); V.mN.connect(gN); gN.connect(V.mF); V.mF.connect(V.mG); V.mG.connect(c.destination);
    V.m1.start(); V.m2.start(); V.mN.start();
    // a MÚSICA (tensa): um tapete grave (2 serras desafinadas) + o baixo pulsando, num contexto próprio
    if (mu) {
      const m = mu;
      V.qG = m.createGain(); V.qG.gain.value = 0; V.qG.connect(m.destination);
      V.qF = m.createBiquadFilter(); V.qF.type = 'lowpass'; V.qF.frequency.value = 500; V.qF.connect(V.qG);
      V.q = [146.8, 147.6, 220.0, 174.6].map((f, i) => { const o = m.createOscillator(); o.type = i < 2 ? 'sawtooth' : 'triangle'; o.frequency.value = f; const g = m.createGain(); g.gain.value = i < 2 ? 0.16 : 0.1; o.connect(g); g.connect(V.qF); o.start(); return o; });
      V.bG = m.createGain(); V.bG.gain.value = 0; V.bG.connect(m.destination);
      V.prox = 0; // o próximo pulso do baixo (tempo do filme)
    }
  };

  // as notas do baixo (Ré menor, sobe um pouco com a tensão)
  const BAIXO = [73.4, 73.4, 87.3, 73.4, 98.0, 73.4, 87.3, 69.3];
  function pulsoBaixo(f, quando, vol) {
    if (!mu) return;
    const o = mu.createOscillator(), g = mu.createGain(), fl = mu.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = 420;
    g.gain.setValueAtTime(0.0001, quando); g.gain.exponentialRampToValueAtTime(vol, quando + 0.015); g.gain.exponentialRampToValueAtTime(0.0008, quando + 0.24);
    o.connect(fl); fl.connect(g); g.connect(vivo.bG); o.start(quando); o.stop(quando + 0.3);
  }

  S.mix = function (e) {
    if (!vivo || !fx) return;
    const V = vivo, c = fx, t = e.t || 0;
    // a sirene: wail (sobe e desce devagar) ou yelp (rápido); tom = efeito Doppler (1 = parado)
    const s = e.sirene || {}, vol = Math.max(0, s.vol || 0);
    let f;
    if (s.modo === 'yelp') { const p = (t * 3.2) % 1; f = 720 + 520 * (p < 0.5 ? p * 2 : 2 - p * 2); }
    else if (s.modo === 'hilo') f = Math.floor(t * 1.6) % 2 ? 760 : 980;
    else { const p = (t * 0.55) % 1; f = 640 + 640 * (0.5 - 0.5 * Math.cos(p * Math.PI * 2)); }
    f *= s.tom || 1;
    alvo(V.s1.frequency, f, c, 0.012); alvo(V.s2.frequency, f, c, 0.012);
    alvo(V.sG.gain, vol * 0.05, c, 0.05);
    alvo(V.sF.frequency, 900 + 2200 * Math.min(1, vol + 0.2), c, 0.05);
    if (V.sP) alvo(V.sP.pan, Math.max(-1, Math.min(1, s.pan || 0)), c, 0.05);
    // o motor
    const m = e.motor || {}, rpm = m.rpm == null ? 0.2 : m.rpm;
    alvo(V.m1.frequency, 36 + rpm * 60, c, 0.08); alvo(V.m2.frequency, 18 + rpm * 30, c, 0.08);
    alvo(V.mF.frequency, 180 + rpm * 420, c, 0.08);
    alvo(V.mG.gain, Math.max(0, m.vol || 0) * 0.06, c, 0.08);
    // a música: o tapete abre o filtro com a tensão; o baixo pulsa (colcheias, ~132 bpm)
    if (mu && V.qG) {
      const q = e.musica || {}, mv = Math.max(0, q.vol || 0), ten = q.tensao || 0;
      alvo(V.qG.gain, mv * 0.035, mu, 0.2); alvo(V.qF.frequency, 380 + ten * 1300, mu, 0.2);
      alvo(V.bG.gain, mv * (0.4 + ten * 0.6), mu, 0.1);
      const passo = 60 / 132 / 2;
      if (mv > 0.01) {
        if (V.prox < t - 0.5 || V.prox > t + 1) V.prox = Math.ceil(t / passo) * passo;
        while (V.prox < t + 0.15) {
          const i = Math.round(V.prox / passo), n = BAIXO[i % BAIXO.length] * (ten > 0.7 && i % 16 >= 8 ? 1.12246 : 1);
          pulsoBaixo(n, mu.currentTime + Math.max(0, V.prox - t), 0.11);
          V.prox += passo;
        }
      } else V.prox = t;
    }
  };

  // um tom curto
  function tom(f0, f1, dur, tipo, vol, atraso, ctx) {
    const c = ctx || fx; if (!c) return;
    const t = c.currentTime + (atraso || 0), o = c.createOscillator(), g = c.createGain();
    o.type = tipo || 'square'; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  // um sopro de ruído filtrado
  function sopro(freq, q, dur, vol, atraso, tipo) {
    const c = fx; if (!c || !ruido) return;
    const t = c.currentTime + (atraso || 0), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = ruido; f.type = tipo || 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.03, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f); f.connect(g); g.connect(c.destination); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  const EF = {
    porta: () => { sopro(1800, 1.2, 0.18, 0.05); tom(140, 70, 0.16, 'sine', 0.09, 0.02); }, // a porta abrindo (trinco + batente)
    bate: () => { tom(110, 45, 0.2, 'sine', 0.13); sopro(600, 0.8, 0.12, 0.06); }, // a porta fechando
    trava: () => { tom(1500, 1400, 0.03, 'square', 0.03); tom(900, 850, 0.04, 'square', 0.03, 0.05); }, // as pernas da maca travando
    rodinhas: () => { for (let i = 0; i < 4; i++) sopro(3200, 4, 0.05, 0.015, i * 0.09); },
    freio: () => { sopro(2600, 6, 0.55, 0.035); sopro(900, 1, 0.4, 0.03); },
    radio: () => { sopro(2200, 1.5, 0.16, 0.05); tom(1400, 1400, 0.07, 'square', 0.025, 0.18); sopro(2200, 1.5, 0.1, 0.03, 0.27); },
    bip: () => tom(1046, 1046, 0.09, 'sine', 0.05),
    alarme: () => { tom(1568, 1568, 0.1, 'square', 0.03); tom(1568, 1568, 0.1, 'square', 0.03, 0.16); tom(1175, 1175, 0.14, 'square', 0.03, 0.32); },
    batida: () => { tom(80, 50, 0.09, 'sine', 0.12); tom(72, 45, 0.09, 'sine', 0.09, 0.16); },
    buzina: () => { tom(392, 392, 0.22, 'square', 0.03); tom(494, 494, 0.22, 'square', 0.025); },
    whoosh: () => sopro(700, 0.6, 0.5, 0.05, 0, 'lowpass'),
    portaAuto: () => { sopro(500, 0.7, 0.6, 0.04, 0, 'lowpass'); tom(880, 880, 0.06, 'sine', 0.025, 0.02); },
    passo: () => tom(110, 50, 0.04, 'triangle', 0.035),
    acorde: () => { [293.7, 370, 440, 587.3].forEach((f, i) => tom(f, f, 1.6, 'triangle', 0.035, i * 0.06, mu || fx)); },
  };
  S.efeito = function (nome) { try { acorda(fx); acorda(mu); if (EF[nome]) EF[nome](); } catch (e) { /* sem som */ } };

  S.desliga = function () {
    if (!vivo) return;
    const V = vivo; vivo = null;
    const fim = (ctx, p) => { try { p.setTargetAtTime(0, ctx.currentTime, 0.05); } catch (e) { /* ok */ } };
    if (fx) { fim(fx, V.sG.gain); fim(fx, V.mG.gain); }
    if (mu && V.qG) { fim(mu, V.qG.gain); fim(mu, V.bG.gain); }
    setTimeout(() => {
      for (const n of V.nos) { try { if (n.stop) n.stop(); n.disconnect(); } catch (e) { /* ok */ } }
      if (V.q) for (const o of V.q) { try { o.stop(); o.disconnect(); } catch (e) { /* ok */ } }
      try { if (V.qG) V.qG.disconnect(); if (V.bG) V.bG.disconnect(); } catch (e) { /* ok */ }
    }, 400);
  };
})();
