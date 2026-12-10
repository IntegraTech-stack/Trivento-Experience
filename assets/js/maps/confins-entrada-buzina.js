/* Trivento Experience — a ENTRADA DE CONFINS: a buzina e os motoristas impacientes.
   Quando o jogador fica na faixa com veículos parados esperando por ele, os motoristas reclamam
   (o tempo só conta enquanto há veículo esperando):
     5 s    o primeiro da fila dá uma buzinadinha curta, com um ícone de buzina em cima dele;
     8 s    o motorista abre a janela, põe a cabeça para fora olhando para o jogador e fala (balão);
     12 s+  os outros da fila também buzinam e aparecem, um de cada vez, gesticulando.
   Saiu da faixa: as buzinas param, os motoristas voltam para dentro, o tempo zera e o trânsito segue;
   alguns agradecem com uma buzinadinha leve. Menu, celular, painel, filme ou troca de mapa: tudo some
   na hora, sem agradecimento.

   O som é gerado aqui (Web Audio, sem arquivos) no AudioContext do jogo (DL.sfx.contexto), mudo com o
   botão de som do jogo (localStorage 'venti-som'); no máximo 2 buzinas ao mesmo tempo. Carro, táxi e
   ônibus têm buzinas diferentes.
   A cabeça é o próprio personagem do jogo (DL.charFrame), cortada nos ombros. O motorista senta do lado
   esquerdo: se a câmera vê esse lado, a janela abaixa e ele põe a cabeça para fora; se não vê, a janela
   do passageiro (a que aparece) abaixa e ele se inclina lá dentro, visto pelo vão; no ônibus para a
   direita, ele aparece pelo para-brisa. Nunca passa pelo teto nem fica solto no ar.
   Usado por confins-entrada.js (inicia / passo / overlay / limpa) e confins-entrada-vida.js (depois:
   chamado logo depois do desenho de cada veículo, na mesma ordem de profundidade). */
(function () {
  'use strict';
  const DL = window.DL, K = DL.isoKit, T = DL.T, CA = DL.CEArte, L = CA.L, P = CA.P;
  const IX = (x, y) => x - y, IY = (x, y, z) => (x + y) / 2 - (z || 0);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const liso = (k) => k * k * (3 - 2 * k);

  const FX0 = P.faixa[0], FX1 = P.faixa[1];
  const VIAS = { pista: [L.PISTA[0] * T, L.PISTA[1] * T], av: [L.AV[0] * T, L.AV[1] * T] };
  const ETAPA = { buzina: 5, cabeca: 8, todos: 12 };

  // a cabine de cada tipo de carro (igual ao drawCarAt do lago): [começo, fim] do vidro, do teto e as alturas
  const CAB = [[-18, 12, -15, 8, 4.5, 9], [-28, 12, -26.5, 8, 4.5, 9], [-28, 14, -27, 11, 5, 11]];
  const ONI = { L: 74, W: 15 };

  // os motoristas: o mesmo boneco do jogo, com caras variadas
  const ROSTOS = [
    { skin: '#e0ac7e', hair: '#2a1c16', hairStyle: 'short', shirt: '#3f6fae', pants: '#1f2430', shoes: '#16181d', beardStyle: 'bigode' },
    { skin: '#a86f4c', hair: '#1a1210', hairStyle: 'buzz', shirt: '#e86a5a', pants: '#2a2f38', shoes: '#16181d' },
    { skin: '#f2c8a0', hair: '#8a5a2a', hairStyle: 'long', shirt: '#7ee0a1', pants: '#2a3140', shoes: '#16181d' },
    { skin: '#6b4430', hair: '#0f0b0a', hairStyle: 'afro', shirt: '#f2c14e', pants: '#3b4250', shoes: '#16181d' },
    { skin: '#d9a37a', hair: '#4a3020', hairStyle: 'careca', shirt: '#ffffff', pants: '#232a36', shoes: '#16181d', beardStyle: 'cheia', beardColor: '#4a3020' },
    { skin: '#c98e66', hair: '#2a1c16', hairStyle: 'short', hat: 'cap', shirt: '#c8262e', pants: '#1f2430', shoes: '#16181d' },
    { skin: '#f0c9a4', hair: '#c9a15a', hairStyle: 'bob', shirt: '#c4b5fd', pants: '#3a4a6a', shoes: '#16181d' },
    { skin: '#8a5a3c', hair: '#16100c', hairStyle: 'curly', shirt: '#2f6a4a', pants: '#2a2f38', shoes: '#16181d' },
    { skin: '#e8b88f', hair: '#7a7a7a', hairStyle: 'short', shirt: '#ff7a17', pants: '#d8d3c6', shoes: '#16181d', beardStyle: 'cavanhaque', beardColor: '#7a7a7a' },
    { skin: '#b07850', hair: '#2a1c16', hairStyle: 'ponytail', shirt: '#1f4fa0', pants: '#1f2430', shoes: '#16181d' },
  ];
  // o motorista do táxi e o do ônibus usam camisa de uniforme
  const UNIFORME = { taxi: '#f2c14e', onibus: '#d8dde4' };

  // as falas: curtas, engraçadas, educadas (nenhuma se repete logo em seguida)
  const FRASES = [
    'Ô, meu voo!', 'Bora, uai!', 'Vai acampar aí?', 'Tô atrasado, sô!', 'Ô trem demorado!',
    'Libera a faixa, por favor!', 'Meu avião não espera, uai!', 'Vai dar tempo do check-in?',
    'Faixa não é sala de espera!', 'Tô perdendo a conexão, sô!', 'Atravessa, por gentileza!',
    'Tá esperando o avião aí?', 'Uai, vai ou não vai?', 'Bora, que o voo é já!', 'Ô pressa, sô!',
  ];
  const FRASES_TAXI = ['Tem passageiro esperando!', 'A corrida tá marcada, sô!'];
  const FRASES_ONIBUS = ['O ônibus tá no horário, uai!', 'Tem gente esperando o ônibus!'];

  const S = { game: null, t: 0, relogio: 0, m5: false, m8: false, prox: 0, envolvidos: [], agr: [], usadas: [], slots: [], sons: [], nId: 0, estava: false };

  /* ------------------------------------------------------------------ */
  /* O som: buzinas feitas por código                                     */
  /* ------------------------------------------------------------------ */
  const somLigado = () => { try { return localStorage.getItem('venti-som') !== '0'; } catch (e) { return true; } };
  function contexto() {
    const f = DL.sfx && DL.sfx.contexto;
    const c = f ? f() : null;
    return c && c.state === 'running' ? c : null;
  }
  // timbres: duas notas (carro), mais aguda e fina (táxi), grave e cheia de ar (ônibus)
  const TIMBRE = {
    carro: { f: [392, 494], tipo: 'square', lp: 1700, vol: 0.05 },
    taxi: { f: [523, 659], tipo: 'square', lp: 2600, vol: 0.04 },
    onibus: { f: [147, 185, 220], tipo: 'sawtooth', lp: 900, vol: 0.065 },
  };
  // os jeitos de buzinar: [começo, duração] (s)
  const JEITO = {
    curta: [[0, 0.14]],
    normal: [[0, 0.34]],
    dupla: [[0, 0.12], [0.19, 0.22]],
    longa: [[0, 0.55]],
    leve: [[0, 0.06], [0.12, 0.06]],
  };
  const duracao = (j) => JEITO[j].reduce((m, [a, d]) => Math.max(m, a + d), 0);
  // há lugar para mais uma buzina agora? (no máximo 2 ao mesmo tempo; conta mesmo sem som, para o ícone
  // acompanhar sempre o que se ouviria)
  function temVaga() { S.slots = S.slots.filter((t) => t > S.relogio); return S.slots.length < 2; }
  function toca(tipo, jeito, vol, pan) {
    const c = contexto();
    if (!c || !somLigado()) return;
    const tb = TIMBRE[tipo], now = c.currentTime + 0.02;
    try {
      const out = c.createGain(); out.gain.value = tb.vol * vol;
      let dest = c.destination;
      if (c.createStereoPanner) { const pn = c.createStereoPanner(); pn.pan.value = clamp(pan, -0.8, 0.8); pn.connect(dest); dest = pn; }
      out.connect(dest);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = tb.lp; lp.Q.value = 0.8; lp.connect(out);
      const env = c.createGain(); env.gain.setValueAtTime(0, now); env.connect(lp);
      let fim = now;
      for (const [a, d] of JEITO[jeito]) {
        const t0 = now + a, t1 = t0 + d;
        env.gain.setValueAtTime(0, t0); env.gain.linearRampToValueAtTime(1, t0 + 0.012);
        env.gain.setValueAtTime(1, t1 - 0.025); env.gain.linearRampToValueAtTime(0, t1);
        fim = Math.max(fim, t1);
      }
      const oscs = tb.f.map((f, i) => {
        const o = c.createOscillator(), g = c.createGain();
        o.type = tb.tipo; o.frequency.value = f; o.detune.value = i % 2 ? 7 : -5;
        g.gain.value = 1 / tb.f.length;
        o.connect(g); g.connect(env); o.start(now); o.stop(fim + 0.05);
        return o;
      });
      const som = { out, oscs, fim, jeito };
      oscs[0].onended = () => { try { out.disconnect(); } catch (e) { /* já foi */ } S.sons = S.sons.filter((s) => s !== som); };
      S.sons.push(som);
    } catch (e) { /* sem som: fica o ícone */ }
  }
  // as buzinas param na hora (desce o volume em ~30 ms, sem estalo)
  function silencia() {
    for (const s of S.sons) {
      try {
        const c = s.out.context, t = c.currentTime;
        s.out.gain.cancelScheduledValues(t); s.out.gain.setTargetAtTime(0, t, 0.01);
        for (const o of s.oscs) o.stop(t + 0.06);
      } catch (e) { /* já parou */ }
    }
    S.sons = [];
    S.slots = [];
  }
  const tipoDe = (v) => (v.onibus ? 'onibus' : v.taxi ? 'taxi' : 'carro');
  // um veículo buzina (devolve false se já há 2 buzinando: tenta de novo depois)
  function buzina(v, jeito, leve) {
    if (!temVaga()) return false;
    const pl = S.game && S.game.player, d = pl ? Math.hypot(v.x - pl.x, v.y - pl.y) : 200;
    const vol = (leve ? 0.45 : 1) * clamp(1.15 - d / 520, 0.35, 1);
    const pan = pl ? (IX(v.x, v.y) - IX(pl.x, pl.y)) / 320 : 0;
    toca(tipoDe(v), jeito, vol, pan);
    S.slots.push(S.relogio + duracao(jeito));
    const m = mot(v);
    m.icone = 1; m.iconeLeve = !!leve;
    return true;
  }

  /* ------------------------------------------------------------------ */
  /* Quem está esperando o jogador                                        */
  /* ------------------------------------------------------------------ */
  // o jogo está parado para o jogador? (menu, celular, painel, filme, troca de mapa, aba escondida)
  function pausado(game) {
    const b = document.body.classList;
    return !!((DL.Menu && DL.Menu.aberto) || game.fade || game.locked || document.hidden ||
      b.contains('phone-open') || b.contains('in-cutscene') || b.contains('map-fade') || b.contains('menu-on') ||
      document.querySelector('.panel.is-open'));
  }
  // o jogador está na faixa (ou na beirinha dela, onde os carros já param)? devolve a via
  function naFaixa(pl) {
    if (!pl || pl.x < FX0 - 8 || pl.x > FX1 + 8) return null;
    for (const k of ['pista', 'av']) { const [y0, y1] = VIAS[k]; if (pl.y > y0 - 6 && pl.y < y1 + 8) return k; }
    return null;
  }
  // os veículos parados por causa do jogador nesta via, do mais perto da faixa para o mais longe:
  // o primeiro de cada faixa de rolamento (parado na linha) e a fila parada atrás dele
  function esperando(via) {
    const V = DL.CEVida.V, [y0, y1] = VIAS[via], out = [];
    const naVia = V.carros.filter((v) => v.y > y0 && v.y < y1 && v.espera <= 0 && !v.saindo && Math.abs(Math.sin(v.ang)) < 0.2);
    const parado = (v) => v.v < 4;
    for (const v of naVia) {
      const d = Math.cos(v.ang) > 0 ? 1 : -1, frente = v.x + d * v.len, linha = d > 0 ? FX0 - 10 : FX1 + 10, falta = (linha - frente) * d;
      if (!parado(v) || falta < -4 || falta > 70 || !['faixa', 'fila', 'pessoa'].includes(v.motivo)) continue;
      out.push(v);
      // a fila atrás dele (mesma faixa, mesmo sentido, encostados)
      let ult = v;
      for (;;) {
        const atras = naVia.filter((w) => w !== ult && Math.abs(w.y - ult.y) < 6 && Math.cos(w.ang) * d > 0 && (ult.x - w.x) * d > 0 && (ult.x - w.x) * d < ult.len + w.len + 34 && parado(w));
        if (!atras.length) break;
        atras.sort((a, b) => (b.x - a.x) * d);
        ult = atras[0];
        out.push(ult);
      }
    }
    const dist = (v) => (Math.cos(v.ang) > 0 ? FX0 - v.x : v.x - FX1);
    return out.sort((a, b) => dist(a) - dist(b));
  }

  /* ------------------------------------------------------------------ */
  /* Os motoristas                                                        */
  /* ------------------------------------------------------------------ */
  function mot(v) {
    if (v.mot) return v.mot;
    const look = Object.assign({}, ROSTOS[(Math.random() * ROSTOS.length) | 0]);
    if (v.taxi) look.shirt = UNIFORME.taxi;
    if (v.onibus) look.shirt = UNIFORME.onibus;
    v.mot = { id: ++S.nId, look, janela: 0, fora: 0, quer: false, gesto: false, fala: null, tFala: 0, icone: 0, iconeLeve: false, fase: rnd(0, 6) };
    return v.mot;
  }
  function falaNova(v) {
    const m = mot(v), lista = v.onibus ? FRASES_ONIBUS.concat(FRASES) : v.taxi ? FRASES_TAXI.concat(FRASES) : FRASES;
    const livres = lista.filter((f) => !S.usadas.includes(f));
    const f = (livres.length ? livres : lista)[(Math.random() * (livres.length || lista.length)) | 0];
    S.usadas.push(f); if (S.usadas.length > 6) S.usadas.shift();
    m.fala = f; m.tFala = 2.8;
  }
  function aparece(v, gesto) {
    const m = mot(v);
    if (!S.envolvidos.includes(v)) S.envolvidos.push(v);
    m.quer = true; m.gesto = m.gesto || gesto;
    falaNova(v);
  }
  // acabou (saiu da faixa, ou o jogo parou): todos para dentro, sem som; quem esperou muito pode agradecer
  function termina(agradece) {
    silencia();
    if (agradece && S.t >= ETAPA.buzina) {
      const quem = S.envolvidos.filter((v) => DL.CEVida.V.carros.includes(v));
      for (const v of quem) if (S.agr.length < 2 && Math.random() < 0.6) S.agr.push({ v, t: rnd(0.5, 1.3) + S.agr.length * 0.5 });
    }
    for (const v of DL.CEVida.V.carros) if (v.mot) { v.mot.quer = false; v.mot.gesto = false; v.mot.fala = null; v.mot.tFala = 0; v.mot.icone = 0; }
    S.t = 0; S.m5 = S.m8 = false; S.prox = 0; S.envolvidos = [];
    if (!agradece) S.agr = [];
  }

  function passo(game, dt) {
    if (!S.game || !DL.CEVida.V.game) return;
    dt = Math.min(dt, 0.05);
    S.relogio += dt;
    const parou = pausado(game), via = parou ? null : naFaixa(game.player);
    if (!via) { if (S.estava || S.t > 0) termina(!parou); S.estava = false; }
    else {
      S.estava = true;
      const fila = esperando(via).filter((v) => naTela(v));
      if (fila.length) {
        S.t += dt;
        const lider = fila[0];
        if (S.t >= ETAPA.buzina && !S.m5) S.m5 = buzina(lider, 'curta');
        if (S.t >= ETAPA.cabeca && !S.m8) { S.m8 = true; aparece(lider, false); }
        if (S.t >= ETAPA.todos && (S.prox -= dt) <= 0) {
          // o próximo da fila que ainda não apareceu: buzina e põe a cabeça para fora, gesticulando
          const prox = fila.find((v) => !S.envolvidos.includes(v));
          if (prox) {
            if (buzina(prox, Math.random() < 0.5 ? 'normal' : 'dupla')) { aparece(prox, true); mot(lider).gesto = true; S.prox = rnd(1.6, 2.4); }
            else S.prox = 0.25;
          } else {
            // já estão todos para fora: um deles buzina de novo e reclama outra vez
            const v = fila[(Math.random() * fila.length) | 0];
            if (buzina(v, v.onibus ? 'longa' : Math.random() < 0.5 ? 'normal' : 'dupla')) { if (mot(v).quer) falaNova(v); S.prox = rnd(2.4, 3.6); }
            else S.prox = 0.25;
          }
        }
      }
    }
    // os agradecimentos (buzinadinha leve, depois que o jogador saiu)
    for (const a of S.agr.slice()) {
      if ((a.t -= dt) > 0) continue;
      if (parou || !DL.CEVida.V.carros.includes(a.v)) { S.agr.splice(S.agr.indexOf(a), 1); continue; }
      if (buzina(a.v, 'leve', true)) S.agr.splice(S.agr.indexOf(a), 1); else a.t = 0.2;
    }
    // a janela abre, a cabeça sai (e o contrário), o tempo do balão e do ícone
    for (const v of DL.CEVida.V.carros) {
      const m = v.mot;
      if (!m) continue;
      if (m.quer) { m.janela = Math.min(1, m.janela + dt * 3); if (m.janela >= 1) m.fora = Math.min(1, m.fora + dt * 2.6); }
      else { m.fora = Math.max(0, m.fora - dt * 3.4); if (m.fora <= 0) m.janela = Math.max(0, m.janela - dt * 2.4); }
      if (m.tFala > 0) m.tFala = Math.max(0, m.tFala - dt);
      if (!m.quer) m.tFala = 0;
      if (m.icone > 0) m.icone = Math.max(0, m.icone - dt);
    }
  }
  function naTela(v) {
    const sc = S.game.scene, s = sc.S, sx = IX(v.x, v.y) * s - sc.ox, sy = IY(v.x, v.y, 0) * s - sc.oy;
    return sx > 10 && sx < sc.canvas.width - 10 && sy > 30 * s && sy < sc.canvas.height + 10 * s;
  }

  /* ------------------------------------------------------------------ */
  /* O desenho: a janela, a cabeça e o braço (junto com o veículo)        */
  /* ------------------------------------------------------------------ */
  // a geometria do motorista. Três jeitos, conforme o lado que a câmera vê:
  //   'fora'      o lado do motorista (o esquerdo) aparece: a janela abaixa e ele põe a cabeça para fora;
  //   'dentro'    o lado dele fica do lado de lá: a janela do passageiro (a que aparece) abaixa e ele se
  //               inclina lá dentro, visto pelo vão da janela (a cabeça nunca passa pelo teto);
  //   'parabrisa' o ônibus para a direita: o motorista aparece pelo para-brisa da frente.
  function posto(v) {
    if (v.onibus) {
      if (v.d < 0) return { modo: 'fora', x: v.x, y: v.y, ca: 1, sa: 0, u0: -ONI.L + 7, u1: -ONI.L + 19, uh: -ONI.L + 13, vj: ONI.W + 0.2, sinal: 1, z0: 19, z1: 30.5, frente: -1 };
      // (a frente em +L: a face da ponta é a que a câmera vê; o motorista senta à esquerda, no −y)
      return { modo: 'parabrisa', x: v.x, y: v.y, ca: 1, sa: 0, uh: ONI.L - 6, vh: -ONI.W + 6, zb: 16, frente: 1,
        vidro: [[ONI.L + 0.05, -ONI.W + 2, 14], [ONI.L + 0.05, ONI.W - 2, 14], [ONI.L + 0.05, ONI.W - 2, 32], [ONI.L + 0.05, -ONI.W + 2, 32]] };
    }
    const tipo = v.taxi ? 0 : clamp(v.tipo | 0, 0, 2), c = CAB[tipo], hb = tipo === 2 ? 16 : 14, meio = (c[2] + c[3]) / 2;
    const ca = Math.cos(v.ang), sa = Math.sin(v.ang), lado = ca - sa > 0 ? 1 : -1;
    const q = { x: v.x, y: v.y, ca, sa, u0: meio + 1, u1: c[3] - 2, uh: meio + 4.5, vj: 12.2, z0: hb + 0.8, z1: hb + c[5] - 0.8, hb, frente: 1 };
    // (a câmera vê o lado v = lado·13; o motorista vai do lado esquerdo, v negativo)
    if (lado < 0) return Object.assign(q, { modo: 'fora', sinal: -1 });
    return Object.assign(q, { modo: 'dentro', sinal: 1, zb: hb - 2.5 });
  }
  const ponto = (q, u, w, z) => [q.x + u * q.ca - w * q.sa, q.y + u * q.sa + w * q.ca, z];
  // (o carro é desenhado em posição inteira da tela: o que vai junto dele também)
  function presoAoCarro(g, sc, v) {
    K.isoT(g, sc);
    g.translate(Math.round(IX(v.x, v.y)) - IX(v.x, v.y), Math.round(IY(v.x, v.y, 0)) - IY(v.x, v.y, 0));
  }
  const vao = (q, k) => { const zt = q.z1, zb = q.z1 - liso(k) * (q.z1 - q.z0), w = q.sinal * q.vj; return [ponto(q, q.u0, w, zb), ponto(q, q.u1, w, zb), ponto(q, q.u1, w, zt), ponto(q, q.u0, w, zt)]; };
  // a janela abaixando: o vão escuro cresce de cima para baixo, com a borda do vidro descendo
  function janela(g, q, k) {
    const pts = vao(q, k);
    K.poly(g, pts, '#141a24');
    K.poly(g, [pts[0], pts[1], [pts[1][0], pts[1][1], pts[1][2] + 0.8], [pts[0][0], pts[0][1], pts[0][2] + 0.8]], '#5a7a9a');
  }
  // recorta o desenho num polígono do mundo (o vão da janela, o para-brisa)
  function recorta(g, pts) {
    g.beginPath();
    pts.forEach((p, i) => { const X = IX(p[0], p[1]), Y = IY(p[0], p[1], p[2]); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); });
    g.closePath();
    g.clip();
  }
  // o boneco do jogo cortado nos ombros (cache por cara, direção e boca)
  const CORTE = 19, CABECAS = new Map();
  function cabecaImg(look, dir, fala) {
    const k = look.skin + look.hair + look.hairStyle + (look.hat || '') + (look.beardStyle || '') + look.shirt + dir + fala;
    let c = CABECAS.get(k);
    if (c) return c;
    const f = DL.charFrame(look, dir, fala ? 'talk' : 'idle', false), C = DL.CHAR;
    c = DL.mk(C.FW, CORTE);
    c.getContext('2d').drawImage(f, 0, 0);
    CABECAS.set(k, c);
    return c;
  }
  // onde fica a base da cabeça (os ombros) agora, no mundo
  function baseCabeca(q, e) {
    if (q.modo === 'fora') return ponto(q, q.uh, q.sinal * (q.vj - 1.5 + 4 * e), q.z0 + 0.5);
    // inclina até encostar na janela do passageiro (visto de cima, quem está lá dentro aparece um pouco
    // acima e à direita do vão: por isso ele chega bem perto do vidro, com o rosto no meio do vão)
    if (q.modo === 'dentro') return ponto(q, q.uh, q.vj - 2.5 - 7 * (1 - e), q.zb + 0.8 * e);
    return ponto(q, q.uh, q.vh, q.zb + 1.5 * e);                                 // sobe um pouco atrás do para-brisa
  }
  function cabeca(g, v, q, m) {
    const e = liso(m.fora), base = baseCabeca(q, e), X = Math.round(IX(base[0], base[1])), Y = Math.round(IY(base[0], base[1], base[2]));
    // olha para o jogador (de frente se ele está mais ou menos embaixo; de lado se está longe para um lado)
    const pl = S.game && S.game.player, dx = pl ? IX(pl.x, pl.y) - X : 0;
    const dir = Math.abs(dx) < 26 ? 'down' : dx < 0 ? 'left' : 'right';
    const falando = m.tFala > 0.25 && Math.floor(S.relogio * 7 + m.fase) % 2 === 0;
    const img = cabecaImg(m.look, dir, falando), C = DL.CHAR;
    const bob = m.gesto && e > 0.9 ? Math.round(Math.sin(S.relogio * 9 + m.fase) * 0.6) : 0;
    // por fora: sai subindo pela janela (as linhas de cima primeiro); por dentro: o recorte do vão já esconde
    const linhas = q.modo === 'fora' ? Math.max(1, Math.round(CORTE * (0.25 + 0.75 * e))) : CORTE;
    g.drawImage(img, 0, 0, C.FW, linhas, X - C.AX, Y - linhas + bob, C.FW, linhas);
    // o braço gesticulando (do lado da frente do carro): sobe e desce, o punho balançando
    if (m.gesto && e > 0.75) {
      const fr = q.modo === 'fora' ? ponto(q, q.uh + 7 * q.frente, q.sinal * (q.vj + 2.5), q.z0 + 0.5) : [base[0] + 6 * q.ca * q.frente, base[1] + 6 * q.sa * q.frente, base[2]];
      const AXs = Math.round(IX(fr[0], fr[1])), AYs = Math.round(IY(fr[0], fr[1], fr[2]));
      const sobe = Math.round(4 + Math.sin(S.relogio * 11 + m.fase) * 2), lado = Math.round(Math.sin(S.relogio * 5.5 + m.fase));
      const sk = m.look.skin, ct = DL.charOutline ? DL.charOutline() : '#14161c';
      const R = (x, y, ww, hh, c) => { g.fillStyle = c; g.fillRect(x, y, ww, hh); };
      const ax = AXs + lado, top = AYs - 5 - sobe;
      R(ax - 2, top - 1, 4, sobe + 6, ct);           // contorno
      R(ax - 1, AYs - 4, 2, 4, m.look.shirt);        // a manga
      R(ax - 1, top + 2, 2, sobe + 2, sk);           // o antebraço
      R(ax - 2, top - 1, 4, 3, ct); R(ax - 1, top, 2, 2, sk); R(ax - 1, top + 1, 2, 1, DL.shade(sk, -0.16)); // o punho
    }
  }
  // chamado pelo desenho do veículo (confins-entrada-vida.js), logo depois do sprite
  function depois(g, sc, v) {
    const m = v.mot;
    if (!m || (m.janela <= 0 && m.fora <= 0)) return;
    const q = posto(v);
    g.save();
    presoAoCarro(g, sc, v);
    if (q.modo !== 'parabrisa' && m.janela > 0) janela(g, q, m.janela);
    if (m.fora > 0) {
      if (q.modo === 'dentro') recorta(g, vao(q, 1));
      if (q.modo === 'parabrisa') recorta(g, q.vidro.map((p) => ponto(q, p[0], p[1], p[2])));
      cabeca(g, v, q, m);
    }
    g.restore();
  }

  /* ------------------------------------------------------------------ */
  /* Por cima de tudo: o ícone de buzina e os balões                      */
  /* ------------------------------------------------------------------ */
  // o ícone: um balãozinho branco com uma corneta amarela e as ondas do som (pixel art)
  let ICONE = null;
  function icone() {
    if (ICONE) return ICONE;
    ICONE = CA.plana(17, 15, (g) => {
      const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
      const ct = '#1b1f27';
      R(1, 0, 15, 12, ct); R(0, 1, 17, 10, ct); R(1, 1, 15, 10, '#ffffff'); R(1, 10, 15, 1, '#d8dde4');
      R(6, 12, 4, 1, ct); R(7, 11, 2, 1, '#ffffff'); R(7, 13, 2, 1, ct); // a pontinha
      // a corneta: bocal, tubo e a boca larga
      R(2, 5, 2, 2, '#c9982a'); R(4, 5, 3, 2, '#f2c14e'); R(4, 5, 3, 1, '#ffe08a');
      R(7, 4, 1, 4, '#f2c14e'); R(8, 3, 1, 6, '#f2c14e'); R(9, 2, 1, 8, '#c9982a'); R(8, 3, 1, 1, '#ffe08a');
      // as ondas
      R(11, 4, 1, 1, ct); R(12, 5, 1, 2, ct); R(11, 7, 1, 1, ct);
      R(13, 2, 1, 1, ct); R(14, 3, 1, 6, ct); R(13, 9, 1, 1, ct);
    });
    return ICONE;
  }
  function overlay(g, sc) {
    if (!S.game || !DL.CEVida.V.game) return;
    const carros = DL.CEVida.V.carros, img = icone();
    g.save();
    K.isoT(g, sc);
    for (const v of carros) {
      const m = v.mot;
      if (!m || m.icone <= 0) continue;
      const alto = v.onibus ? 40 : 30, k = 1 - m.icone, pulo = Math.round(Math.sin(Math.min(1, k * 3) * Math.PI) * 3);
      const X = Math.round(IX(v.x, v.y)), Y = Math.round(IY(v.x, v.y, alto));
      g.globalAlpha = (m.iconeLeve ? 0.75 : 1) * clamp(m.icone / 0.2, 0, 1);
      const s = m.iconeLeve ? 0.75 : 1;
      g.drawImage(img, X - Math.round(img.width * s / 2), Y - Math.round(img.height * s) - pulo, Math.round(img.width * s), Math.round(img.height * s));
    }
    g.restore();
    // os balões: no máximo 2 ao mesmo tempo (os mais novos)
    const B = DL.Baloes;
    if (!B) return;
    const falando = carros.filter((v) => v.mot && v.mot.quer && v.mot.fora > 0.9 && v.mot.tFala > 0).sort((a, b) => b.mot.tFala - a.mot.tFala).slice(0, 2);
    for (const v of falando) {
      const base = baseCabeca(posto(v), 1);
      B.dizer('ce-motorista-' + v.mot.id, sc, { x: base[0], y: base[1], z: base[2] }, v.mot.fala, { alto: 18, prioridade: 2 });
    }
  }

  function inicia(game) {
    S.game = game; S.t = 0; S.m5 = S.m8 = false; S.prox = 0; S.envolvidos = []; S.agr = []; S.slots = []; S.estava = false;
  }
  function limpa() {
    silencia();
    S.game = null; S.t = 0; S.m5 = S.m8 = false; S.envolvidos = []; S.agr = []; S.estava = false;
  }
  // (para os testes) o estado de agora
  function estado() {
    const V = DL.CEVida.V;
    return {
      t: +S.t.toFixed(2), sons: S.sons.map((x) => x.jeito), vagas: S.slots.filter((t) => t > S.relogio).length,
      fora: V.carros.filter((v) => v.mot && v.mot.fora > 0).length, janelas: V.carros.filter((v) => v.mot && v.mot.janela > 0).length,
      icones: V.carros.filter((v) => v.mot && v.mot.icone > 0).length,
      falas: V.carros.filter((v) => v.mot && v.mot.quer && v.mot.tFala > 0).map((v) => v.mot.fala),
      agr: S.agr.length, envolvidos: S.envolvidos.length,
    };
  }

  DL.CEBuzina = { inicia, passo, overlay, depois, limpa, estado, esperando, naFaixa, ETAPA, FRASES };
})();
