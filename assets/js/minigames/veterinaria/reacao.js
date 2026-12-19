/* Trivento Experience — VETERINÁRIA · o SISTEMA DE REAÇÃO (DL.Vet.Reacao): a alma do minigame. Um só, usado em TODAS as etapas.

   A etapa conta o que a mão do jogador está fazendo:  reacao.sente({ vel, desvio, boa, folga }, dt)
     vel     velocidade do cursor, já suavizada (unidades do cachorro por segundo)      boa    até quanto é calmo
     desvio  distância da linha guia (unidades)                                        folga  até quanto é perdoado
   Isso vira TENSÃO (0 a 100), que sobe com a pressa e o desvio e desce sozinha. A tensão escolhe o NÍVEL, com histerese
   (para subir precisa passar de um limite; para descer, cair bem abaixo dele):
     0 dormindo · 1 desconfiado (um olho abre) · 2 assustado (os dois saltam) · 3 pânico (a máscara voa)
   Cada nível tem 4 variações, sorteadas sem repetir a última. O pânico é uma cena fechada: estoura, segura, disfarça,
   puxa a máscara de volta com a patinha e finge que nada aconteceu; depois há um descanso, sem reação.

   aplica(pose) mexe na pose do sono. eventos() devolve o que acabou de acontecer: 'desconfia', 'susto', 'panico', 'ufa',
   'recompos'. Não desenha e não toca som: quem usa decide. Todos os números ficam em CFG.REACAO (config.js). */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {}), Vet = (DL.Vet = DL.Vet || {});
  const C = () => Vet.CFG.REACAO;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const trecho = (t, a, b) => lim((t - a) / (b - a), 0, 1);
  const macio = (k) => k * k * (3 - 2 * k);
  // passa um pouco do ponto e volta (o "overshoot" dos desenhos animados)
  const mola = (k) => { const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };

  const dois = (p, f) => { f(p.olhoE, -1); f(p.olhoD, 1); };
  function fechaBolha(p) { p.bolha = 0; }

  /* ================================================================ 1 · DESCONFIADO: um olho abre devagar */
  function espia(p, t, lado, abre, ox, oy) {
    const o = lado < 0 ? p.olhoE : p.olhoD, k = macio(trecho(t, 0.12, 0.12 + abre));
    fechaBolha(p);
    o.ab = 0.66 * k; o.pup = 0.75; o.ox = ox; o.oy = oy || 0;
    if (lado < 0) { p.sobE = 1.5 * k; p.sobD = -0.4 * k; } else { p.sobD = 1.5 * k; p.sobE = -0.4 * k; }
    return o;
  }
  const DESCONFIADO = [
    // olha de lado, para o jogador
    (t, p) => { espia(p, t, 1, 0.45, t < 0.7 ? 0 : -0.95); },
    // o outro olho; confere a ferramenta e depois encara
    (t, p) => { espia(p, t, -1, 0.4, t < 1 ? 0.95 : 0, t < 1 ? 0.7 : 0.1); },
    // foi pego espiando: fecha depressa, espera... e abre de novo
    (t, p) => { const o = espia(p, t, 1, 0.25, -0.9); if (t > 0.75 && t < 1.15) { o.ab = 0; p.sobD = 0; } },
    // pisca devagar, de quem não acredita no que está vendo
    (t, p) => { const o = espia(p, t, -1, 0.5, 0.8), f = t % 1.6; if (t > 1 && f > 1.15) o.ab *= Math.abs(f - 1.375) / 0.225; p.giro = 0.07 * trecho(t, 0.4, 0.7); },
  ];

  /* ================================================================ 2 · ASSUSTADO: os dois olhos saltam */
  function salta(p, t) {
    fechaBolha(p); p.mascara.nevoa = t < 0.1 ? 0.3 : 1;
    if (t < 0.1) { dois(p, (o) => { o.ab = 0; }); p.sx = 1.1; p.sy = 0.9; p.sobE = p.sobD = -0.8; p.orE = p.orD = 0; return false; } // antecipa: aperta tudo
    const pico = t < 0.2, k = mola(trecho(t, 0.1, 0.32));
    dois(p, (o) => { o.ab = pico ? 1.4 : 1.15; o.esc = pico ? 1.3 : 1.12; o.pup = 0.3; });
    if (pico) { p.sx = 0.95; p.sy = 1.1; p.dy = -3; }
    p.sobE = p.sobD = 1.6; p.orE = p.orD = Math.max(0, k);
    p.boca = 'tremida'; p.gota = t < 0.35 ? 0 : 0.08 + (((t - 0.35) * 0.8) % 0.9);
    return t > 0.55;
  }
  const ASSUSTADO = [
    // congela, tremendo
    (t, p) => { if (salta(p, t)) p.dx = Math.floor(t * 12) % 2; },
    // procura a saída: esquerda, direita, esquerda
    (t, p) => { if (salta(p, t)) { const s = [-1, 1, -1, 0][Math.floor((t - 0.55) / 0.28) % 4]; dois(p, (o) => { o.ox = s; }); } },
    // olha fixo para baixo, para a ferramenta, e engole em seco
    (t, p) => { if (salta(p, t)) { dois(p, (o, s) => { o.oy = 0.9; o.ox = -s * 0.4; }); const f = (t - 0.55) % 1.1; p.boca = f < 0.25 ? 'oh' : 'tremida'; p.dy = f > 0.25 && f < 0.4 ? 2 : 0; } },
    // uma orelha cai, a outra fica: cabeça torta de "hã?!"
    (t, p) => { if (salta(p, t)) { p.orE = 1 - mola(trecho(t, 0.6, 0.85)); p.giro = 0.12 * trecho(t, 0.55, 0.7); p.boca = 'oh'; } },
  ];

  /* ================================================================ 3 · PÂNICO: a cena inteira */
  // para onde a máscara voa em cada variação: [dx, dy, giro] no pico e depois pendurada
  const VOOS = [
    { pico: [48, -34, 1.3], fica: [40, 30, 0.7] },      // sai girando para a direita
    { pico: [0, -62, 0.1], fica: [2, -44, 0.2] },       // vira chapeuzinho
    { pico: [-50, -18, -1.5], fica: [-40, 32, -0.8] },  // voa para a esquerda
    { pico: [0, 52, 0], fica: [0, 34, 0.15] },          // pula para baixo e fica de babador
  ];
  function panico(t, p, v) {
    const T = C().PANICO, voo = VOOS[v], m = p.mascara;
    fechaBolha(p); p.gota = 0;
    const poe = (a, k0, b) => { const k = k0; m.dx = a[0] + (b[0] - a[0]) * k; m.dy = a[1] + (b[1] - a[1]) * k; m.giro = a[2] + (b[2] - a[2]) * k; };
    if (t < T.estoura) { dois(p, (o) => { o.ab = 0; }); p.sx = 1.1; p.sy = 0.9; p.sobE = p.sobD = -1; m.nevoa = 0.5; p.dy = 2; return; }
    m.nevoa = 0;
    if (t < T.segura) { // estourou: os olhos quase enchem a janela
      const pico = t < T.estoura + 0.1;
      p.sx = p.sy = 1.15; p.dy = pico ? -5 : -2; p.dx = Math.floor(t * 24) % 2 ? 1 : -1;
      dois(p, (o) => { o.ab = 1.3; o.esc = pico ? 1.85 : 1.7; o.pup = 0.2; });
      p.sobE = p.sobD = 2.4; p.orE = p.orD = pico ? 1.25 : 1.1; p.boca = 'grito'; p.gota = 0.15 + 0.7 * trecho(t, T.estoura, T.segura);
      poe([0, 0, 0], mola(trecho(t, T.estoura, T.estoura + 0.14)), voo.pico);
      return;
    }
    // "...alguém viu?"
    const r = trecho(t, T.segura, T.segura + 0.25);
    p.orE = p.orD = 1.1 * (1 - r); p.sobE = p.sobD = 1.2 * (1 - trecho(t, T.volta, T.disfarca)); p.boca = t < T.patinha ? 'tremida' : 'sono';
    dois(p, (o) => { o.ab = 1; o.pup = 0.55; o.esc = 1.1; });
    if (t < T.patinha) dois(p, (o) => { o.ox = t < T.segura + 0.22 ? -1 : 1; });
    else { const alvo = voo.fica; dois(p, (o) => { o.pup = 0.75; o.ox = lim(alvo[0] / 40, -1, 1); o.oy = lim(alvo[1] / 40, -1, 1); }); }
    // a patinha sobe, agarra a máscara e põe de volta
    const cai = macio(trecho(t, T.segura, T.segura + 0.2)), puxa = mola(trecho(t, T.volta, T.encaixa));
    if (t < T.volta) poe(voo.pico, cai, voo.fica); else poe(voo.fica, puxa, [0, 0, 0]);
    const sobe = macio(trecho(t, T.patinha, T.volta)), some = macio(trecho(t, T.encaixa + 0.1, T.disfarca));
    if (sobe > 0 && some < 1) p.pata = { v: 1, x: m.dx + 10, y: m.dy + 22 + 70 * (1 - sobe) + 80 * some };
    // assobia olhando para o lado, e "dorme" com uma espiadinha no fim
    if (t >= T.encaixa) { m.nevoa = 0.35; dois(p, (o) => { o.ox = t < T.encaixa + 0.3 ? 0.9 : -0.9; o.oy = -0.5; o.pup = 0.8; o.ab = 0.85; o.esc = 1; }); p.boca = 'oh'; }
    if (t >= T.disfarca) { p.boca = 'sono'; dois(p, (o) => { o.ab = 0; }); if (t > T.espia && t < T.espia + 0.32) { p.olhoD.ab = 0.5; p.olhoD.ox = -0.9; p.olhoD.oy = 0; p.sobD = 1; } }
  }

  /* ================================================================ o JEITO de cada ferramenta, enquanto ela encosta */
  // máquina = cócegas; clorexidina gelada = arrepio; furadeira = vibra junto. Só por cima do sono e dos níveis 1 e 2
  const JEITO = {
    cocegas(t, p, n) { p.dy = (p.dy || 0) + [0, -2, 0, 1][Math.floor(t * 12) % 4]; if (n) return; fechaBolha(p); p.mascara.nevoa = 0.5; p.boca = 'sorriso'; p.bochecha = 1; p.sobE = p.sobD = 0.75; p.giro = [0.05, 0, -0.05, 0][Math.floor(t * 6) % 4]; },
    arrepio(t, p, n) { p.dx = (p.dx || 0) + (Math.floor(t * 20) % 2 ? 1 : -1); if (n) return; fechaBolha(p); p.mascara.nevoa = 0.6; p.boca = 'tremida'; p.orE = p.orD = 0.3; p.sobE = p.sobD = 0.5; },
    vibra(t, p, n) { const k = Math.floor(t * 30); p.dx = (p.dx || 0) + (k % 2 ? 1 : -1); p.dy = (p.dy || 0) + (k % 4 < 2 ? 1 : -1); if (n) return; fechaBolha(p); p.mascara.nevoa = 0.5; p.boca = 'tremida'; p.bochecha = k % 2; },
  };

  // mistura duas poses (k = 0: a, 1: b): para voltar ao sono sem pulo
  function mistura(a, b, k) {
    const o = {};
    for (const n in a) {
      const x = a[n], y = b[n];
      if (typeof x === 'number') o[n] = x + ((typeof y === 'number' ? y : n === 'sx' || n === 'sy' ? 1 : 0) - x) * k;
      else if (x && typeof x === 'object') o[n] = y ? mistura(x, y, k) : x;
      else o[n] = k < 0.5 ? x : y;
    }
    for (const n in b) if (!(n in a)) o[n] = b[n];
    return o;
  }

  const CAO = { variacoes: [1, DESCONFIADO.length, ASSUSTADO.length, VOOS.length], 1: (t, p, v) => DESCONFIADO[v](t, p), 2: (t, p, v) => ASSUSTADO[v](t, p), 3: (t, p, v) => panico(t, p, v), jeito: JEITO };

  Vet.Reacao = class {
    // o: { cfg, cenas } (sem nada: o cachorrinho). cenas = { variacoes: [1, n, n, n], 1(t, p, v), 2(t, p, v), 3(t, p, v), jeito }
    constructor(o) { this.C = (o && o.cfg) || C(); this.cenas = (o && o.cenas) || CAO; this.tensao = 0; this.nivel = 0; this.t = 0; this.v = 0; this.ultima = [0, -1, -1, -1]; this.descanso = 0; this.sai = null; this.ev = []; this.contas = [0, 0, 0, 0]; this.sensivel = 1; this.jeito = null; this.contato = 0; this.tempo = 0; }
    // a mão do jogador, a cada quadro em que a ferramenta encosta
    sente(m, dt) {
      const c = this.C;
      if (this.nivel === 3 || this.descanso > 0) return;
      const pressa = Math.max(0, m.vel - m.boa) / m.boa, torto = Math.max(0, (m.desvio || 0) - m.folga) / m.folga;
      this.sobe((Math.min(c.PRESSA.max, pressa) * c.PRESSA.peso + Math.min(c.DESVIO.max, torto) * c.DESVIO.peso) * dt);
    }
    // um tranco de uma vez (encostou onde não devia, escorregou)
    sobe(v) { if (this.nivel === 3 || this.descanso > 0 || !(v > 0)) return; this.tensao = Math.min(100, this.tensao + v * this.sensivel); this.calma = 0; }
    entra(n) {
      const antes = this.nivel, c = this.C;
      if (n < antes) { this.sai = { pose: this.ultPose, t: 0 }; if (antes === 2) this.ev.push('ufa'); if (antes === 3) { this.ev.push('recompos'); this.tensao = 0; this.descanso = c.DESCANSO; this.sai = null; } }
      else this.sai = null;
      this.nivel = n; this.t = 0;
      if (!n) return;
      do this.v = Math.floor(Math.random() * this.cenas.variacoes[n]); while (this.v === this.ultima[n]);
      this.ultima[n] = this.v;
      if (n > antes) { this.contas[n]++; this.ev.push(['', 'desconfia', 'susto', 'panico'][n]); }
    }
    update(dt) {
      const c = this.C, n = this.nivel;
      this.tempo += dt; this.contato = Math.max(0, this.contato - dt);
      this.t += dt; this.descanso = Math.max(0, this.descanso - dt);
      if (this.sai) { this.sai.t += dt; if (this.sai.t >= c.SAIDA) this.sai = null; }
      if (n === 3) { if (this.t >= c.PANICO.fim) this.entra(0); return; }
      this.calma = (this.calma || 0) + dt;
      if (this.calma > c.ESPERA) this.tensao = Math.max(0, this.tensao - c.ALIVIO * dt);
      // sobe um degrau por vez (o olho abre antes de saltar), a não ser que o tranco seja grande
      if (this.tensao >= c.SOBE[3] && (n === 2 ? this.t > 0.3 : this.tensao >= 100)) this.entra(3);
      else if (this.tensao >= c.SOBE[2] && n < 2 && (n === 1 ? this.t > 0.2 : true)) this.entra(2);
      else if (this.tensao >= c.SOBE[1] && n < 1) this.entra(1);
      else if (n && this.tensao < c.DESCE[n] && this.t > c.MINIMO[n]) this.entra(n - 1);
    }
    eventos() { const e = this.ev; this.ev = []; return e; }
    // no começo de um susto a animação roda a todo quadro (os 2–3 quadros do estouro)
    get rapido() { return (this.nivel >= 2 && this.t < 0.4) || (this.nivel === 3 && this.t > this.C.PANICO.patinha && this.t < this.C.PANICO.disfarca); }
    // o jeito da ferramenta que está encostada agora (ou null)
    get sentindo() { return this.contato > 0 && this.nivel < 3 ? this.jeito : null; }
    // o paciente acordou de vez (fim da cirurgia): não reage mais
    desliga() { this.nivel = 0; this.tensao = 0; this.sai = null; this.jeito = null; this.descanso = 1e9; this.ev = []; }
    get forte() { return this.nivel === 3 && this.t >= this.C.PANICO.estoura && this.t < this.C.PANICO.segura; }
    aplica(sono) {
      let p = sono;
      const n = this.nivel;
      if (n) {
        this.cenas[n](this.t, p, this.v);
      }
      if (this.sentindo) this.cenas.jeito[this.jeito](this.tempo, p, n);
      if (this.sai && this.sai.pose) p = mistura(this.sai.pose, p, macio(this.sai.t / this.C.SAIDA));
      this.ultPose = p;
      return p;
    }
  };
  Vet.Reacao.VARIACOES = CAO.variacoes;
  Vet.Reacao.AJUDA = { lim, trecho, macio, mola, dois };   // (as curvas, para as cenas de outros pacientes)
})();
