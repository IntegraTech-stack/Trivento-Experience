/* Trivento Experience — a FACHADA da Praça Jovem na rua (colada na faculdade, no lugar do antigo prédio do
   DataLab e dos jardins). A praça de verdade é uma sala própria (maps/praca.js, mapa 'praca'): aqui fica só
   o que se vê da calçada.

     · o pórtico com o letreiro de néon "PRAÇA JOVEM" (o jogador passa por baixo e a tela escurece, como na
       porta da faculdade; DL.RuaPraca.PORTAL são os tiles do gatilho, logo depois do letreiro)
     · a mureta verde da frente (canteiros com arbustos) e os postes da praça
     · a prévia bloqueada, atrás do alambrado: as quadras, a pista de skate com o bowl, a arquibancada e as
       mesas da convivência, com os refletores acesos e os muros de grafite no fundo. São os desenhos da sala
       (DL.Praca.arte), no arranjo antigo e mais apertado, que cabe aqui; sem gente e sem nada para usar:
       jogar, andar de skate e grafitar só dentro da sala

   Quem chama é a rua (maps/rua.js, carregado depois), com a mesma interface de antes:
     DL.RuaPraca.letra(x, y)  a letra do mapa nos tiles da fachada (ρ piso · X muro · J canteiro)
     .CHAO / .ANDA / .SOLIDOS  as cores dos pisos, os que se anda e os que bloqueiam
     .itens(items)            põe os objetos da fachada na lista do mapa
     .pintaChao(g, at) / .pocas(poca)   os detalhes do chão e as poças de luz
     .prepara(kit)            os sprites (com os desenhos da sala: DL.Praca.arte, de maps/praca.js)
     .enter · .update · .overlay · .useLabel · .use · .leave   (a fachada não tem interação)
     .PORTAL                  [{ tx, ty }] onde a rua troca para a sala 'praca'
     .NA_ENTRADA              o ponto da calçada, em frente ao pórtico, onde quem sai da praça aparece */
(function () {
  'use strict';
  const DL = window.DL, T = DL.T, R = DL.R, hash = DL.hash, K = DL.isoKit;

  /* ------------------------------------------------------------------ */
  /* Terreno (tiles)                                                     */
  /* ------------------------------------------------------------------ */
  const PRACA = { x0: 1, y0: 2, x1: 22, y1: 43 };
  const MURO_N = { x0: 1, y0: 2, x1: 22, y1: 3, h: 46 };    // o muro do fundo norte (pintado do lado sul)
  const MURO_O = { x0: 1, y0: 3, x1: 2, y1: 43, h: 46 };    // o muro do fundo oeste (pintado do lado leste)
  const ENTRADA = { y0: 20, y1: 25 };   // as linhas da passagem embaixo do letreiro (y0 ≤ ty < y1)
  const PORTAL_X = 20;                  // a coluna do gatilho (logo depois do letreiro, já dentro do pórtico)
  const CERCA_X = 20.2;                 // o alambrado que fecha a prévia
  const dentro = (b, x, y) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1;
  function letra(x, y) {
    if (!dentro(PRACA, x, y)) return null;
    if (y < MURO_N.y1 || x < MURO_O.x1) return 'X';
    if (x > 21) return 'ρ';                                                           // o piso da frente
    if (x > PORTAL_X) return y > ENTRADA.y0 && y < ENTRADA.y1 ? 'ρ' : 'J';        // a passagem do pórtico / o pé do alambrado
    return 'ρ';                                                                       // a prévia (só se vê: o alambrado fecha)
  }
  // as mesmas cores da sala (DL.FLOORS é de todos os mapas)
  const CHAO = { 'ρ': '#4a4d5b', 'θ': '#2c4363', 'ψ': '#7d6e52', 'γ': '#2e5631', 'σ': '#565b68', 'β': '#565b68' };
  const ANDA = 'ρ', SOLIDOS = '';
  const PORTAL = [];
  for (let ty = ENTRADA.y0; ty < ENTRADA.y1; ty++) PORTAL.push({ tx: PORTAL_X, ty });

  /* ------------------------------------------------------------------ */
  /* Os objetos                                                          */
  /* ------------------------------------------------------------------ */
  const LETREIRO = { x0: 20.8, x1: 21.4, y0: 19, y1: 26, z0: 38, z1: 74 };
  const CANTEIROS = [{ y0: 3, y1: 7 }, { y0: 9, y1: 12 }, { y0: 14, y1: 19 }, { y0: 26, y1: 31 }, { y0: 32, y1: 43 }].map((c) => Object.assign({ x: 21 }, c));
  const CERCAS = [{ x0: CERCA_X, y0: 3.1, x1: CERCA_X, y1: 19 }, { x0: CERCA_X, y0: 26, x1: CERCA_X, y1: 43 }];
  const arte = () => DL.Praca.arte;                     // (maps/praca.js carrega depois deste arquivo)
  const nada = () => null;
  const emPe = (g, sc, e) => arte().kit.emPe(g, sc, e);
  const desenha = (g, sc, e) => (e.spr ? arte().desenha(g, sc, e) : null);
  const desenhaLetreiro = (g, sc, e, t) => (e.spr ? arte().desenhaLetreiro(g, sc, e, t) : null);
  const desenhaLampiao = (g, sc, e) => arte().desenhaLampiao(g, sc, e);
  const desenhaRefletor = (g, sc, e) => arte().desenhaRefletor(g, sc, e);
  function itens(items) {
    const add = (o) => items.push(Object.assign({ tw: 1, th: 1, solid: false, isoH: 20 }, o));
    add({ id: 'PRACA-FACHADA-MURO-N', kind: 'praca-fachada', lado: 'N', b: MURO_N, tx: MURO_N.x0, ty: MURO_N.y0, tw: MURO_N.x1 - MURO_N.x0, th: 1, solid: true, isoH: 52, drawIso: desenha });
    add({ id: 'PRACA-FACHADA-MURO-O', kind: 'praca-fachada', lado: 'O', b: MURO_O, tx: MURO_O.x0, ty: MURO_O.y0, tw: 1, th: MURO_O.y1 - MURO_O.y0, solid: true, isoH: 52, drawIso: desenha });
    CERCAS.forEach((c, i) => add({ id: 'PRACA-FACHADA-CERCA-' + i, kind: 'praca-fachada', cerca: c, tx: Math.floor(c.x0), ty: Math.floor(c.y0), th: Math.ceil(c.y1) - Math.floor(c.y0), solid: true, isoH: 26,
      isoRect: [c.x0 * T - 0.6, c.y0 * T, c.x0 * T + 0.6, c.y1 * T], drawIso: desenha }));
    previa(add);
    // a mureta verde e os postes da frente
    CANTEIROS.forEach((c, i) => add({ id: 'PRACA-FACHADA-CANTEIRO-' + i, kind: 'praca-fachada', canteiro: c, tx: c.x, ty: c.y0, th: c.y1 - c.y0, solid: true, isoH: 20, drawIso: desenha }));
    const caixa = (tx, ty, w, h) => (DL.Colisao && DL.Colisao.caixaBase ? DL.Colisao.caixaBase(tx, ty, w, h) : undefined);
    for (const ty of [4, 10, 17, 29, 34]) add({ kind: 'praca-fachada-poste', tx: 20, ty, lado: 0, solid: true, isoH: 44, luz: true, hit: caixa(20, ty, 4, 4), drawIso: desenhaLampiao });
    // o pórtico: o letreiro em dois postes; embaixo dele é a passagem para dentro da praça
    // (o retângulo de ordem fica só na face da frente: quem passa embaixo ou atrás fica coberto pelo painel)
    add({ id: 'PRACA-FACHADA-LETREIRO', kind: 'praca-fachada', L0: LETREIRO, tx: 21, ty: 19, th: 7, isoH: 80, isoRect: [21.35 * T, 19 * T, 21.45 * T, 26 * T], drawIso: desenhaLetreiro });
    add({ kind: 'praca-fachada-poste-letreiro', tx: 21, ty: 19, solid: true, semOcupar: true, drawIso: nada });
    add({ kind: 'praca-fachada-poste-letreiro', tx: 21, ty: 25, solid: true, semOcupar: true, drawIso: nada });
    // as árvores da frente e as do canteiro junto da faculdade
    for (const [tx, ty, r] of [[20, 15, 14], [20, 26, 14], [18, 38, 15], [12, 38, 16], [7, 38, 15], [3, 37, 14]]) {
      add({ kind: 'rua-arvore', tx, ty, solid: true, raio: r, isoH: 90, hit: caixa(tx, ty, 8, 6), drawIso: emPe }); // (a rua põe a imagem)
    }
  }

  /* A prévia: os objetos da sala que se veem de fora, de volta ao arranjo antigo. Cada bloco da sala andou
     um tanto (DL.Praca.ZONAS); aqui ele volta: quadras, pista e convivência. A entrada da sala não entra
     (a fachada tem a dela). */
  const PREVIA = ['praca-cesta', 'praca-gol', 'praca-rede', 'praca-cerca', 'praca-pista', 'praca-arquibancada', 'praca-pingue',
    'praca-piquenique', 'praca-mastro', 'praca-lixeira', 'praca-refletor', 'praca-som'];
  function zona(x, y) { // (x, y) = o centro do objeto na sala, em tiles; devolve o deslocamento ou null
    const Z = DL.Praca.ZONAS;
    if (x < Z.CERCA_X + 0.5) return y < 14.5 ? [0, 0] : y < 25.5 ? [0, -Z.OV] : [0, -Z.OC];
    if (x >= 25) return null;
    return y >= 36.5 ? [-Z.CVX, -Z.CVY] : [-Z.PX, -Z.PY];
  }
  function desenhaPrevia(g, sc, e) {
    const s = e.spr || (e.spr = arte().sprite(e.orig));
    if (!s) return null;
    if (s.c) { K.isoT(g, sc); g.drawImage(s.c, s.X0 + e.dIX, s.Y0 + e.dIY); return null; } // (o sprite da sala, deslocado)
    e.img = s;
    return emPe(g, sc, e);
  }
  function previa(add) {
    const sala = DL.MAPS.praca;
    if (!sala || !DL.Praca) return;
    sala.items.forEach((o, i) => {
      if (!PREVIA.includes(o.kind)) return;
      const tw = o.tw || 1, th = o.th || 1, d = zona(o.tx + tw / 2, o.ty + th / 2);
      if (!d) return;
      const dx = d[0] * T, dy = d[1] * T;
      const e = { id: 'PRACA-PREVIA-' + (o.id || o.kind + '-' + i), kind: 'praca-previa', orig: { id: o.id, kind: o.kind, fim: o.fim, cor: o.cor },
        tx: o.tx + d[0], ty: o.ty + d[1], tw, th, solid: !!o.solid, isoH: o.isoH, rug: o.rug, semOcupar: true,
        dIX: dx - dy, dIY: (dx + dy) / 2, drawIso: desenhaPrevia };
      if (o.isoRect) e.isoRect = [o.isoRect[0] + dx, o.isoRect[1] + dy, o.isoRect[2] + dx, o.isoRect[3] + dy];
      if (o.kind === 'praca-refletor') { e.mira = [o.mira[0] + dx, o.mira[1] + dy]; e.drawIso = desenhaRefletor; }
      if (o.kind === 'praca-mastro') e.drawIso = (g2, sc, it) => arte().desenhaMastro(g2, sc, it);
      add(e);
    });
  }

  /* ------------------------------------------------------------------ */
  /* O chão e as luzes no chão                                           */
  /* ------------------------------------------------------------------ */
  const pedra = (X, Y) => Math.sin((X + 14 * Math.sin(Y / 26)) / 10) > 0.55;
  function pintaChao(g, at) {
    for (let ty = PRACA.y0; ty < PRACA.y1; ty++) for (let tx = PRACA.x0; tx < PRACA.x1; tx++) {
      const k = at(tx, ty), px = tx * T, py = ty * T;
      if (ty >= 36 && (k === 'ρ' || k === 'J')) {
        // junto da faculdade: o canteiro e o piso se encontram numa diagonal reta (os tiles dariam dentes)
        for (let j = 0; j < T; j += 2) for (let i = 0; i < T; i += 2) {
          const X = px + i, Y = py + j;
          if (X + 1 >= Y + 1 - 20 * T) R(g, X, Y, 2, 2, pedra(X, Y) ? '#5c5f6d' : CHAO['ρ']);
          else R(g, X, Y, 2, 2, hash(X * 3 + Y * 19) > 0.85 ? '#22402f' : '#1b3327');
        }
      } else if (k === 'ρ') {
        for (let j = 0; j < T; j += 2) for (let i = 0; i < T; i += 2) { const X = px + i, Y = py + j; if (pedra(X, Y)) R(g, X, Y, 2, 2, '#5c5f6d'); else if (hash(X * 13 + Y * 7) > 0.92) R(g, X, Y, 1, 1, '#42454f'); }
      }
    }
    // a prévia: o chão das quadras e da pista, copiado da sala para o arranjo antigo
    if (!DL.Praca) return;
    const C = arte().chao(), Z = DL.Praca.ZONAS;
    const copia = (sx0, sy0, sx1, sy1, dx, dy) => g.drawImage(C, sx0 * T, sy0 * T, (sx1 - sx0) * T, (sy1 - sy0) * T, (sx0 + dx) * T, (sy0 + dy) * T, (sx1 - sx0) * T, (sy1 - sy0) * T);
    copia(2, 3, 11, 13, 0, 0);                                         // basquete
    copia(2, 13 + Z.OV, 11, 21 + Z.OV, 0, -Z.OV);                      // vôlei de areia
    copia(2, 21 + Z.OC, 11, 36 + Z.OC, 0, -Z.OC);                      // society
    copia(12 + Z.PX, 3 + Z.PY, 20 + Z.PX, 31 + Z.PY, -Z.PX, -Z.PY);    // a pista e o bowl
  }
  function pocas(poca) {
    poca(6.5 * T, 8 * T, 90, '215,228,255', 0.13);      // os refletores nas quadras da prévia
    poca(6.5 * T, 17 * T, 80, '215,228,255', 0.12);
    poca(6.5 * T, 25 * T, 90, '215,228,255', 0.12); poca(6.5 * T, 31.5 * T, 90, '215,228,255', 0.12);
    poca(16.5 * T, 9 * T, 90, '215,228,255', 0.11);      // a parte de street
    poca(17 * T, 33.5 * T, 70, '255,190,120', 0.13);     // as mesas da convivência
    poca(22 * T, 23 * T, 50, '255,95,184', 0.1);         // o néon do letreiro na calçada
    poca(21.6 * T, 23 * T, 34, '79,240,255', 0.08);
  }

  /* ------------------------------------------------------------------ */
  /* Sprites e o resto da interface                                      */
  /* ------------------------------------------------------------------ */
  let PRONTO = null;
  function prepara() {
    if (PRONTO) return PRONTO;
    const A = arte();
    PRONTO = { N: A.muro(MURO_N, 'N'), O: A.muro(MURO_O, 'O'), letreiro: A.letreiro(LETREIRO), cerca: CERCAS.map(A.cerca), canteiro: CANTEIROS.map(A.canteiro) };
    return PRONTO;
  }
  function enter(game) {
    const Pr = prepara();
    for (const e of game.world.items) {
      if (e.kind !== 'praca-fachada') continue;
      if (e.lado) e.spr = Pr[e.lado];
      else if (e.cerca) e.spr = Pr.cerca[CERCAS.indexOf(e.cerca)];
      else if (e.canteiro) e.spr = Pr.canteiro[CANTEIROS.indexOf(e.canteiro)];
      else if (e.L0) e.spr = Pr.letreiro;
    }
  }
  const sem = () => {};

  DL.RuaPraca = { PRACA, letra, CHAO, ANDA, SOLIDOS, itens, pintaChao, pocas, prepara, enter, update: sem, overlay: sem,
    useLabel: () => undefined, use: () => false, leave: sem, estado: {},
    PORTAL, NA_ENTRADA: { x: 23.3 * T, y: 23 * T } };
})();
