/* Trivento Experience — VETERINÁRIA · os SUSTOS do cavalo (DL.Vet.SustosCavalo): as cenas que reacao.js toca em cada nível.

     1 DESCONFIADO   um olho abre devagar e encara; uma orelha deita
     2 ASSUSTADO     os dois olhos saltam, orelhas em pé, crina arrepiada
     3 PÂNICO        olhos gigantes, relincho com os beiços batendo, o abre-boca gira, a franja voa... e ele disfarça
   Cada nível tem 4 variações (reacao.js nunca repete a última). Por cima, o JEITO de cada cavalo: Trovão exagera tudo,
   Rapadura acha que é comida, Valentino só pensa na franja. Aqui só se mexe na POSE (Cav.POSE, em arte-cavalo.js):
   quando cada nível dispara está em dados-cavalo.js (CFG_CAVALO.REACAO e TEMPERAMENTO). */
(function () {
  'use strict';
  const DL = window.DL, Vet = DL.Vet, CFG = Vet.CFG_CAVALO, { lim, trecho, macio, mola, dois } = Vet.Reacao.AJUDA;
  const vez = (t, n) => Math.floor(t * n) % 2; // 0, 1, 0, 1... n vezes por segundo

  /* ================================================================ 1 · DESCONFIADO */
  // abre um olho (s: -1 o da esquerda da tela, 1 o da direita) e deita a orelha do mesmo lado
  function espia(p, t, s, dur, ox, oy) {
    const k = macio(trecho(t, 0.1, 0.1 + dur)), o = s < 0 ? p.olhoE : p.olhoD, c = s < 0 ? p.olhoD : p.olhoE;
    o.ab = Math.max(o.ab, 0.95 * k); o.pup = 0.72; o.ox = ox; o.oy = oy || 0; c.ab = Math.min(c.ab, 0.28);
    if (s < 0) { p.orE = 0.22 - 1.1 * k; p.sobE = 1.5 * k; p.sobD = -0.4 * k; } else { p.orD = 0.06 - 0.95 * k; p.sobD = 1.5 * k; p.sobE = -0.4 * k; }
    p.beico = 0; p.lingua = 0; p.baba = Math.min(p.baba, 0.2);
    return o;
  }
  const DESCONFIADO = [
    // olha de lado, direto para você
    (t, p) => { espia(p, t, 1, 0.5, t < 0.75 ? 0.3 : -0.95); },
    // confere a ferramenta lá embaixo e depois encara
    (t, p) => { espia(p, t, -1, 0.4, t < 0.9 ? 0.5 : 0.9, t < 0.9 ? 0.95 : 0); },
    // foi pego espiando: fecha depressa, espera... e abre de novo
    (t, p) => { const o = espia(p, t, 1, 0.25, -0.9); if (t > 0.7 && t < 1.1) { o.ab = 0; p.sobD = 0; } },
    // fareja: tem alguma coisa errada aqui
    (t, p) => { espia(p, t, -1, 0.45, 0.8); p.venta = vez(t, 5) ? 1 : 0.2; p.giro = 0.07 * trecho(t, 0.4, 0.7); p.orD = 0.8 * trecho(t, 0.5, 0.7); p.orGD = vez(t, 4) ? 1 : -1; },
  ];

  /* ================================================================ 2 · ASSUSTADO */
  // antecipa (aperta tudo), estoura em 2 quadros, segura uns 400 ms e assenta. devolve true quando já assentou
  function salta(p, t, e) {
    p.lingua = 0; p.baba = 0; p.beico = 0; p.boca = 'tremida';
    if (t < 0.1) { dois(p, (o) => { o.ab = 0; }); p.sobE = p.sobD = -1; p.sx = 1.1; p.sy = 0.91; p.orE = p.orD = -0.3; return false; }
    const pico = t < 0.2, segura = t < 0.6;
    dois(p, (o) => { o.ab = pico ? 1.4 : 1.2; o.esc = (pico ? 1.5 : segura ? 1.38 : 1.22) * e; o.pup = 0.26; o.ox = o.oy = 0; });
    p.orE = p.orD = 1.12 * mola(trecho(t, 0.1, 0.36)); p.orGE = p.orGD = 0; p.sobE = p.sobD = 1.7; p.venta = 1;
    p.arrepio = pico ? 0.75 : segura ? 0.6 : 0.35;
    if (pico) { p.sx = 0.94; p.sy = 1.09; p.dy = -4; }
    if (t > 0.5) p.gota = 0.08 + (((t - 0.5) * 0.8) % 0.9);
    return !segura;
  }
  const ASSUSTADO = [
    // congela, tremendo
    (t, p, e) => { if (salta(p, t, e)) p.dx = vez(t, 14); },
    // procura a saída: esquerda, direita, esquerda
    (t, p, e) => { if (salta(p, t, e)) { const s = [-1, 1, -1, 0][Math.floor((t - 0.6) / 0.27) % 4]; dois(p, (o) => { o.ox = s; }); p.orGE = p.orGD = s; } },
    // fica vesgo olhando a ferramenta e engole em seco
    (t, p, e) => { if (salta(p, t, e)) { dois(p, (o, s) => { o.oy = 0.95; o.ox = -s * 0.8; }); const f = (t - 0.6) % 1; p.dy = f > 0.3 && f < 0.45 ? 3 : 0; p.beico = f < 0.3 ? 0 : 0.4; } },
    // uma orelha desaba, a outra fica: "hã?!"
    (t, p, e) => { if (salta(p, t, e)) { p.orE = 1.12 - 1.5 * mola(trecho(t, 0.62, 0.86)); p.giro = 0.12 * trecho(t, 0.6, 0.74); p.olhoE.esc *= 0.85; } },
  ];

  /* ================================================================ 3 · PÂNICO: estoura, segura, e cada variação cai de um jeito */
  const PANICO = [
    // o abre-boca vira hélice
    (t, p, s) => { p.ferro.giro = s * t * 15; p.franja = s * 1.7; },
    // ele pula para fora da janelinha e volta espiando por baixo
    (t, p, s) => { p.franja = s * 0.5; p.ferro.giro = s * 0.4 * Math.sin(t * 40); p.dy = -10 - 200 * macio(trecho(t, 0.5, 0.65)); },
    // relincha com a cabeça para o alto, batendo os beiços
    (t, p, s) => { p.giro = s * 0.16 * Math.sin(t * 22); p.franja = -s * 1.6 * Math.cos(t * 16); p.ferro.giro = s * 0.55 * Math.sin(t * 36); p.beico = vez(t, 26) ? 1 : -1; },
    // cada olho aponta para um lado, e as orelhas giram feito antena
    (t, p, s) => { p.olhoE.ox = vez(t, 12) ? -1 : 0.4; p.olhoD.ox = vez(t, 12) ? 1 : -0.4; p.olhoE.oy = vez(t, 7) ? 0.8 : -0.8; p.olhoD.oy = -p.olhoE.oy; p.orGE = vez(t, 16) ? 1.5 : -1.5; p.orGD = -p.orGE; p.ferro.giro = s * 0.7 * Math.sin(t * 24); p.franja = s * 1.2; },
  ];
  // "...alguém viu?": o fim da cena é de cada um
  const DISFARCE = {
    // olha para os dois lados e assobia, ainda tremendo
    trovao(t, p, T) { dois(p, (o) => { o.ab = 1; o.pup = 0.6; o.esc = 1.12; o.ox = t < T.volta ? (vez(t, 4) ? -1 : 1) : 0.9; o.oy = t < T.volta ? 0 : -0.6; }); p.boca = t < T.volta ? 'tremida' : 'bico'; p.dx = t < T.disfarca ? vez(t, 16) : 0; p.gota = 0.1 + ((t * 0.9) % 0.9); },
    // farejou alguma coisa... é lanche? lambe os beiços e mastiga o ar
    rapadura(t, p, T) { dois(p, (o) => { o.ab = t < T.volta ? 1 : 0.7; o.pup = t < T.volta ? 0.7 : 1; o.esc = 1.05; o.ox = t < T.volta ? 0 : 0.5; o.oy = 0.7; }); p.venta = vez(t, 6); p.beico = t > T.volta ? Math.sin(t * 22) * 0.8 : 0; p.lingua = t > T.volta ? 1 : 0; p.baba = t > T.volta ? 0.7 : 0; },
    // a franja! joga de um lado, joga do outro, olhar de galã
    valentino(t, p, T) { const k = trecho(t, T.volta, T.disfarca); p.franja = t < T.volta ? -0.9 : Math.sin(k * Math.PI * 2) * 1.7; p.giro = -0.1 * Math.sin(k * Math.PI * 2); dois(p, (o) => { o.ab = t < T.volta ? 1 : 0.55; o.pup = 0.9; o.ox = t < T.volta ? 0 : -0.7; o.oy = t < T.volta ? -1 : 0; o.esc = 1; }); p.sobD = 1.6 * k; if (t > T.disfarca && t < T.disfarca + 0.25) p.olhoE.ab = 0; },
  };
  function panico(t, p, v, quem, e) {
    const T = CFG.REACAO.PANICO, s = v % 2 ? 1 : -1;
    p.lingua = 0; p.baba = 0; p.gota = 0; p.boca = 'tremida';
    if (t < T.estoura) { dois(p, (o) => { o.ab = 0; }); p.sx = 1.13; p.sy = 0.88; p.orE = p.orD = -0.6; p.sobE = p.sobD = -1; p.dy = 3; return; }
    if (t < T.segura) {
      const pico = t < T.estoura + 0.09;
      dois(p, (o) => { o.ab = 1.35; o.esc = (pico ? 1.9 : 1.72) * e; o.pup = 0.17; o.ox = o.oy = 0; });
      p.orE = p.orD = pico ? 1.25 : 1.15; p.sobE = p.sobD = 2.4; p.arrepio = 1; p.venta = 1; p.aberta = p.ferro.v ? 1 : 0.8;
      p.dx = vez(t, 26) ? 2 : -2; p.beico = vez(t, 22) ? 0.9 : -0.9; if (pico) { p.sx = 0.92; p.sy = 1.12; }
      PANICO[v](t, p, s); return;
    }
    // recompõe: a crina assenta, o abre-boca volta para o lugar, as orelhas descem
    const r = macio(trecho(t, T.segura, T.segura + 0.35));
    p.arrepio = 0.9 * (1 - r); p.orE = p.orD = 1.15 - 0.45 * r - 0.5 * trecho(t, T.volta, T.disfarca); p.sobE = p.sobD = 1.2 * (1 - trecho(t, T.volta, T.disfarca));
    p.ferro.giro = s * 0.35 * (1 - mola(trecho(t, T.segura, T.segura + 0.4))); p.franja = s * 1.2 * (1 - r); p.beico = 0;
    DISFARCE[quem](t, p, T);
    if (v === 1) p.dy = t < T.segura + 0.12 ? 210 : Math.round(210 - 142 * mola(trecho(t, T.segura + 0.12, T.segura + 0.4)) - 68 * mola(trecho(t, T.volta, T.volta + 0.3))); // (primeiro só os olhos)
    // dorme de novo, com uma espiadinha
    if (t > T.espia) { const f = trecho(t, T.espia, T.fim); p.orE = 0.3; p.orD = 0.15; p.boca = 'sono'; p.gota = 0; p.lingua = 0; p.dx = 0; p.olhoE.ab = 0; p.olhoD.ab = f > 0.35 && f < 0.75 ? 0.5 : 0; p.olhoD.ox = -0.9; p.olhoD.oy = 0; p.franja = 0; p.beico = 0; }
  }

  /* ================================================================ o que ele sente enquanto a ferramenta encosta */
  const JEITO = {
    // a grosa: a cabeça inteira vibra e os beiços batem junto
    vibra(t, p, n) { const k = Math.floor(t * 30); p.dx = (p.dx || 0) + (k % 2 ? 1 : -1); p.beico = k % 2 ? 0.7 : -0.7; if (n) return; p.baba = 0.3; p.orE = 0.3 + (k % 3) * 0.1; p.orD = 0.1 + ((k + 1) % 3) * 0.1; p.olhoE.ab = 0.5; p.olhoD.ab = 0.3; },
    // o jato de água: olhos apertados, beiço cuspindo
    molhado(t, p, n) { p.beico = Math.floor(t * 12) % 2 ? 0.7 : -0.4; if (n) return; p.baba = 0.9; p.olhoE.ab = 0.2; p.olhoD.ab = 0.12; p.sobE = p.sobD = -0.6; p.venta = 1; },
    // a lanterna na cara: um olho fecha, a pupila some
    luz(t, p, n) { if (n) return; p.olhoD.ab = 0.06; p.olhoE.ab = 0.4; p.olhoE.pup = 0.6; p.sobD = -0.7; },
    // a pinça puxando: a cara vai junto
    puxa(t, p, n) { p.giro = (p.giro || 0) + 0.05; p.beico = -0.7; if (n) return; p.olhoE.ab = 0.6; p.olhoD.ab = 0.5; p.olhoE.oy = p.olhoD.oy = 0.9; p.sobE = 0.8; p.sobD = 0.8; },
    // o extrator: a cabeça balança no ritmo
    balanca(t, p, n) { p.giro = (p.giro || 0) + 0.06 * Math.sin(t * 7); p.dx = (p.dx || 0) + Math.round(Math.sin(t * 7) * 3); if (n) return; p.olhoE.ab = 0.6; p.olhoD.ab = 0.6; dois(p, (o) => { o.ox = Math.sin(t * 7); }); },
    // cócegas: segura o riso
    cocega(t, p, n) { p.dy = (p.dy || 0) + [0, -2, 0, 1][Math.floor(t * 12) % 4]; p.beico = Math.sin(t * 26) * 0.8; if (n) return; p.olhoE.ab = p.olhoD.ab = 0.1; p.sobE = p.sobD = 1; p.giro = [0.05, 0, -0.05, 0][Math.floor(t * 6) % 4]; p.lingua = 1; },
  };

  Vet.SustosCavalo = function (quem) {
    const e = CFG.TEMPERAMENTO[quem].exagero;
    return {
      variacoes: [1, DESCONFIADO.length, ASSUSTADO.length, PANICO.length],
      1(t, p, v) {
        DESCONFIADO[v](t, p);
        if (quem === 'trovao' && t > 0.6) p.dx = vez(t, 12);
        if (quem === 'rapadura' && t > 0.9) { p.venta = vez(t, 6); p.lingua = t % 1.1 > 0.7 ? 1 : 0; }
        if (quem === 'valentino') { if (v % 2) p.sobE *= 1.4; else p.sobD *= 1.4; p.franja = 0.35 * Math.sin(t * 3); }
      },
      2(t, p, v) { ASSUSTADO[v](t, p, e); if (quem === 'valentino' && t > 0.1) p.franja = t < 0.6 ? 1.3 : 0.6; if (quem === 'trovao' && t > 0.6) p.dx = (p.dx || 0) + vez(t, 16); p.gota = lim(p.gota || 0, 0, 1); },
      3(t, p, v) { panico(t, p, v, quem, e); },
      jeito: JEITO,
    };
  };
})();
