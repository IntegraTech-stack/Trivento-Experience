/* Trivento Experience — a ENTRADA DO AEROPORTO DE CONFINS: o lado de fora, jogável.
   menu → filme de Confins (confins.js) → ESTE MAPA → a porta principal → o saguão (aeroporto.js)

   O jogador aparece na calçada de baixo, em frente à faixa de pedestres, olhando para o terminal. Só dá
   para atravessar as pistas pela faixa (fora dela o meio-fio bloqueia). Os carros param antes da faixa
   quando há alguém nela. A porta principal leva ao saguão (entra já do lado de dentro: a calçadinha do
   saguão era a parte de fora repetida; o código dela continua lá, e quem sair pela porta de vidro volta
   para cá).

   O desenho está em confins-entrada-arte.js (DL.CEArte). Aqui: o mapa, a colisão, a câmera, o fluxo, a
   vida (trânsito, pessoas com malas, o avião decolando de vez em quando).

   Testar: index.html?mapa=confins-entrada */
(function () {
  'use strict';
  const DL = window.DL, T = DL.T, K = DL.isoKit, CA = DL.CEArte, L = CA.L, P = CA.P;
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

  const ID = 'confins-entrada';
  const VIDA = DL.CEVida || null;
  const BUZ = DL.CEBuzina || null; // a buzina e os motoristas impacientes (confins-entrada-buzina.js)
  // onde o jogador aparece: na calçada de baixo, na frente da faixa, olhando para o terminal
  const INICIO = { x: P.porta, y: L.CB[0] * T + 22 };
  // de volta do saguão: na calçada do terminal, em frente à porta
  const NA_PORTA = { x: P.porta, y: P.fachada + 22 };
  // no saguão (aeroporto.js): logo depois da porta automática, já dentro da sala de lazer
  // (dois passos para dentro: na porta, a laje da marquise lá de fora cobria o jogador)
  // (as colunas vêm do próprio saguão: as salas ficaram mais largas e a porta andou para a direita)
  const AP = DL.Aeroporto, PORTA_SAGUAO = AP && AP.LAZER ? AP.LAZER.x1 : 48;
  const NO_SAGUAO = { px: (PORTA_SAGUAO - 4) * T + 4, py: 10 * T + 1, dir: 'left' };

  const st = { t: 0, fase: 'jogo', atravessou: false, entrou: false, voltou: false };
  let missaoAntes = null;

  // a câmera olha um pouco para cima (o terminal e o pátio ficam no alto da tela): px do mundo
  const LEAD = { baixo: 150, cima: 96 };
  // (com zoom a vista encolhe, mas o deslocamento é em px do mundo: sem limite, ele empurrava o jogador para
  // fora da tela. Fica no máximo LEAD_MAX da altura visível, e o jogador sempre longe da borda de baixo)
  const LEAD_MAX = 0.24;
  const limiteLead = (sc) => (sc && sc.S && sc.canvas ? LEAD_MAX * sc.canvas.height / sc.S : Infinity);
  function leadAgora(pl, sc) {
    const k = smooth(L.CB[0] * T, L.CT[1] * T, pl.y); // 0 na calçada de cima, 1 na de baixo
    const up = Math.min(lerp(LEAD.baixo, LEAD.cima, k), limiteLead(sc));
    return [-up, -up];
  }

  function missao() {
    const passos = [['Atravessar a avenida pela faixa de pedestres', st.atravessou], ['Entrar no terminal pela porta principal (E)', st.entrou]];
    $('missionSteps').innerHTML = passos.map(([s, ok]) => '<li class="' + (ok ? 'is-ok' : '') + '">' + s + '</li>').join('');
  }

  /* ------------------------------------------------------------------ */
  /* As peças do mapa                                                     */
  /* Cada peça: onde está (px), o sprite (PR[arte], pintado uma vez em    */
  /* prepara()), o que bloqueia (tiles) e a sombra/luz que deixa no chão.  */
  /* ------------------------------------------------------------------ */
  const SEM = {};       // host vazio: sem a sombra quadrada do motor embaixo
  const PR = {};        // os sprites prontos
  const ITENS = [];
  // Bases físicas conferidas nos desenhos, relativas a dx/dy (sem usar copa ou altura do sprite).
  const BASES_FISICAS = {
    coluna: [-3, -3, 3, 3], posteN: [-2, -2, 2, 2], posteS: [-2, -2, 2, 2],
    banco: [0, 0, 32, 10], lixeira: [-4, -4, 4, 4], carrinhos: [0, 0, 44, 12],
    canteiro: [0, 0, 28, 10], placaPedestre: [5, -2, 9, 2], placaTaxi: [2, -2, 6, 2], placaOnibus: [4, -2, 8, 2],
  };
  // poe um sprite: arte (chave em PR), deslocado (dx, dy) em px do mundo; r = o retângulo de chão (ordem de desenho)
  function peca(o) {
    const e = Object.assign({ kind: 'ce', tx: 0, ty: 0, tw: 1, th: 1, solid: false, host: SEM, dx: 0, dy: 0, isoH: 60 }, o);
    const base = BASES_FISICAS[e.arte];
    if (e.solid && !e.hit && base) e.hit = [e.dx + base[0], e.dy + base[1], e.dx + base[2], e.dy + base[3]];
    if (!e.drawIso) e.drawIso = (g, sc, it) => { const s = PR[it.arte]; if (s) CA.blit(g, sc, s, it.dx, it.dy); return null; };
    ITENS.push(e);
    return e;
  }
  // uma árvore (ou arbusto) de pé, de frente para a câmera
  function arvoreEm(x, y, H, seed, solida) {
    const e = peca({ arte: null, isoRect: [x - 3, y - 2, x + 3, y + 2], isoH: H + 10, tx: Math.floor(x / T), ty: Math.floor(y / T), solid: !!solida, sombra: { copa: [x, y, H, H * 0.32] },
      drawIso: (g, sc, it) => { const img = it.img || (it.img = CA.arvore(seed, H)); K.isoT(g, sc); g.drawImage(img, Math.round(x - y - img.width / 2), Math.round((x + y) / 2 - img.height)); return null; } });
    return e;
  }
  const TERM = L.TERM;
  // o terminal, as torres, o anexo
  peca({ id: 'TERMINAL', arte: 'terminal', isoRect: [TERM.x0 * T, TERM.y0 * T, TERM.x1 * T, TERM.y1 * T], isoH: TERM.h + 16, sombra: { caixa: [TERM.x0 * T, TERM.y0 * T, TERM.x1 * T, TERM.y1 * T, TERM.h] } });
  const [TA, TB] = L.TORRES;
  peca({ id: 'TORRES', arte: 'torres', isoRect: [TA.x0 * T, TA.y0 * T, TB.x1 * T, TB.y1 * T], isoH: TA.h + 10, sombras: [{ caixa: [TA.x0 * T, TA.y0 * T, TA.x1 * T, TA.y1 * T, TA.h] }, { caixa: [TB.x0 * T, TB.y0 * T, TB.x1 * T, TB.y1 * T, TB.h] }] });
  peca({ id: 'ANEXO', arte: 'anexo', isoRect: [L.ANEXO.x0 * T, L.ANEXO.y0 * T, L.ANEXO.x1 * T, L.ANEXO.y1 * T], isoH: L.ANEXO.h + 6, sombra: { caixa: [L.ANEXO.x0 * T, L.ANEXO.y0 * T, L.ANEXO.x1 * T, L.ANEXO.y1 * T, L.ANEXO.h] } });
  // a porta principal (abre sozinha quando alguém chega perto)
  const PORTA_ITEM = peca({ id: 'PORTA', kind: 'ce-porta', tx: L.PORTA[0], ty: TERM.y1 - 1, tw: 2, th: 1, isoRect: [P.porta - 16, P.fachada, P.porta + 16, P.fachada + 1], isoH: 30, open: 0,
    drawIso: (g, sc, e) => CA.portaPrincipal(g, sc, e.open) });
  // a cobertura de vidro da calçada (o retângulo de ordem é a viga da frente: quem está embaixo é desenhado antes
  // e aparece através do vidro) e as colunas
  const COB = CA.COB;
  peca({ id: 'COBERTURA', arte: 'cobertura', isoRect: [COB.x0, COB.y1 - 1, COB.x1, COB.y1], isoH: COB.z + 10 });
  for (const x of COB.colunas) peca({ arte: 'coluna', dx: x, dy: COB.y1 - 2, isoRect: [x - 3, COB.y1 - 5, x + 3, COB.y1 + 1], isoH: COB.z, tx: Math.floor(x / T), ty: L.CT_COB - 1, solid: true, sombra: { poste: [x, COB.y1 - 2, COB.z - 4, 0] } });
  // a calçada do terminal: vasos com palmeira, bancos, lixeiras, os carrinhos de bagagem
  const CT0 = L.CT[0];
  for (const tx of [47, 51, 61, 65, 79, 83, 91]) {
    const x = tx * T + 8, y = CT0 * T + 8;
    peca({ arte: 'vaso', dx: x, dy: y, tx, ty: CT0, solid: false, isoRect: [x - 7, y - 7, x + 7, y + 7], isoH: 40, sombra: { copa: [x, y, 26, 7] },
      drawIso: (g, sc, e) => { const v = PR.vaso; if (!v) return null; CA.blit(g, sc, v.s, x, y); if (v.pl) { K.isoT(g, sc); g.drawImage(v.pl, Math.round(x - y - v.pl.width / 2), Math.round((x + y) / 2 - 9 - v.pl.height)); } return null; } });
  }
  for (const tx of [43, 87, 93]) peca({ arte: 'banco', dx: tx * T, dy: CT0 * T + 3, tx, ty: CT0, tw: 2, solid: true, isoRect: [tx * T, CT0 * T + 3, tx * T + 32, CT0 * T + 13], isoH: 16 });
  for (const tx of [49, 59, 81, 95]) peca({ arte: 'lixeira', dx: tx * T + 8, dy: CT0 * T + 8, tx, ty: CT0, solid: true, isoRect: [tx * T + 4, CT0 * T + 4, tx * T + 12, CT0 * T + 12], isoH: 16 });
  peca({ arte: 'carrinhos', dx: 73 * T, dy: CT0 * T + 2, tx: 73, ty: CT0, tw: 3, solid: true, isoRect: [73 * T, CT0 * T + 2, 73 * T + 44, CT0 * T + 14], isoH: 18 });
  // as pontas das calçadas: sebe alta (a mata começa depois dela)
  for (const [tx, y0, y1] of [[L.XA, L.CT[0], L.CT[1]], [L.XB - 1, L.CT[0], L.CT[1]], [L.XA, L.CB[0], L.CB[1]], [L.XB - 1, L.CB[0], L.CB[1]]]) {
    peca({ arte: 'sebe' + (y1 - y0), dx: tx * T, dy: y0 * T, tx, ty: y0, th: y1 - y0, solid: true, isoRect: [tx * T, y0 * T, tx * T + T, y1 * T], isoH: 24 });
  }
  // postes: no canteiro (dois braços, um para cada pista), na calçada de baixo (um braço, para a avenida) e nas pontas da calçada do terminal
  const LUZES = [];
  const CANT_Y = (L.CANT[0] + 1) * T;
  for (let tx = 6; tx < L.W; tx += 10) {
    if (tx >= L.ILHA[0] - 1 && tx <= L.ILHA[1]) continue;
    const x = tx * T + 8;
    peca({ arte: 'poste2', dx: x, dy: CANT_Y, isoRect: [x - 2, CANT_Y - 2, x + 2, CANT_Y + 2], isoH: 66, sombra: { poste: [x, CANT_Y, 58, 3] } });
    LUZES.push([x, CANT_Y - 11, 46, 0.1], [x, CANT_Y + 11, 46, 0.1]);
  }
  for (const tx of [40, 50, 63, 84, 90, 100]) {
    const x = tx * T + 8, y = L.CB[0] * T + 3;
    peca({ arte: 'posteN', dx: x, dy: y, tx, ty: L.CB[0], solid: true, isoRect: [x - 2, y - 2, x + 2, y + 2], isoH: 66, sombra: { poste: [x, y, 58, 3] } });
    LUZES.push([x, y - 11, 48, 0.12]);
  }
  /* A faixa de serviço da calçada do terminal (linha L.CT_COB, fora da cobertura): postes, bancos virados para
     a rua, canteiros, lixeiras e as placas, num ritmo regular. Ficam LIVRES (ninguém tropeça):
       · a zona de embarque (colunas 48..62: os carros param ali e as pessoas descem com a mala)
       · o ponto de táxi (76..79: quem pega o táxi vai até o carro)
       · a rampa da faixa de pedestres (L.FAIXA ± 1) */
  const SV = L.CT_COB, SVY = SV * T;
  for (const tx of [40, 47, 63, 74, 84, 94, 101]) {
    const x = tx * T + 8, y = SVY + 8;
    peca({ arte: 'posteS', dx: x, dy: y, tx, ty: SV, solid: true, isoRect: [x - 2, y - 2, x + 2, y + 2], isoH: 66, sombra: { poste: [x, y, 58, 3] } });
    LUZES.push([x, y + 11, 46, 0.11]);
  }
  for (const tx of [42, 86, 96]) peca({ arte: 'banco', dx: tx * T, dy: SVY + 3, tx, ty: SV, tw: 2, solid: true, isoRect: [tx * T, SVY + 3, tx * T + 32, SVY + 13], isoH: 16, sombra: { caixa: [tx * T + 1, SVY + 3, tx * T + 31, SVY + 11, 8] } });
  for (const tx of [44, 88, 98]) peca({ arte: 'lixeira', dx: tx * T + 8, dy: SVY + 8, tx, ty: SV, solid: true, isoRect: [tx * T + 4, SVY + 4, tx * T + 12, SVY + 12], isoH: 16 });
  for (const tx of [37, 45, 64, 81, 89, 99]) peca({ arte: 'canteiro', dx: tx * T + 2, dy: SVY + 3, tx, ty: SV, tw: 2, solid: true, isoRect: [tx * T + 2, SVY + 3, tx * T + 30, SVY + 13], isoH: 22, sombra: { caixa: [tx * T + 2, SVY + 3, tx * T + 30, SVY + 13, 12] } });
  // as placas: travessia de pedestres dos dois lados da rampa e o ponto de táxi logo depois do lugar do embarque
  for (const tx of [L.FAIXA[0] - 2, L.FAIXA[1] + 1]) peca({ arte: 'placaPedestre', dx: tx * T + 1, dy: SVY + 12, tx, ty: SV, solid: true, isoRect: [tx * T, SVY + 10, tx * T + 16, SVY + 14], isoH: 46, sombra: { poste: [tx * T + 8, SVY + 12, 40, 0] } });
  peca({ arte: 'placaTaxi', dx: 79 * T + 2, dy: SVY + 12, tx: 79, ty: SV, solid: true, isoRect: [79 * T, SVY + 10, 79 * T + 30, SVY + 14], isoH: 40, sombra: { poste: [79 * T + 6, SVY + 12, 32, 0] } });
  // arbustos baixos no canteiro
  for (let tx = 2; tx < L.W - 1; tx += 3) {
    if (tx >= L.ILHA[0] - 1 && tx <= L.ILHA[1]) continue;
    if ((tx - 6) % 10 === 0 || (tx - 6) % 10 === 9 || (tx - 6) % 10 === 1) continue;
    const x = tx * T + 8, y = CANT_Y + (tx % 2 ? -4 : 4), sd = tx * 7;
    peca({ isoRect: [x - 6, y - 3, x + 6, y + 3], isoH: 16, drawIso: (g, sc, e) => { const img = e.img || (e.img = CA.quente(DL.Pecas.arbusto(sd, 18 + (tx % 3) * 3))); K.isoT(g, sc); g.drawImage(img, Math.round(x - y - img.width / 2), Math.round((x + y) / 2 - img.height + 1)); return null; } });
  }
  // as paradas de ônibus: na ilha do canteiro (sentido esquerda) e na calçada de baixo (sentido direita)
  const PARADA_O = { x: 77 * T, y: L.CANT[0] * T + 2 }, PARADA_L = { x: 57 * T, y: L.CB[1] * T - 20 };
  peca({ id: 'PARADA-O', arte: 'paradaS', dx: PARADA_O.x, dy: PARADA_O.y, tx: 77, ty: L.CANT[0], tw: 5, solid: true, isoRect: [PARADA_O.x, PARADA_O.y, PARADA_O.x + 72, PARADA_O.y + 18], isoH: 36, sombra: { laje: [PARADA_O.x, PARADA_O.y, PARADA_O.x + 72, PARADA_O.y + 18, 30] } });
  peca({ id: 'PARADA-L', arte: 'paradaN', dx: PARADA_L.x, dy: PARADA_L.y, tx: 57, ty: L.CB[1] - 1, tw: 5, solid: true, isoRect: [PARADA_L.x, PARADA_L.y, PARADA_L.x + 72, PARADA_L.y + 18], isoH: 36, sombra: { laje: [PARADA_L.x, PARADA_L.y, PARADA_L.x + 72, PARADA_L.y + 18, 30] } });
  peca({ arte: 'placaOnibus', dx: 82 * T + 2, dy: L.CANT[1] * T - 5, tx: 82, ty: L.CANT[1] - 1, solid: true, isoRect: [82 * T, L.CANT[1] * T - 7, 82 * T + 18, L.CANT[1] * T - 3], isoH: 46, sombra: { poste: [82 * T + 8, L.CANT[1] * T - 5, 40, 0] } });
  peca({ arte: 'placaOnibus', dx: 55 * T + 2, dy: L.CB[0] * T + 4, tx: 55, ty: L.CB[0], solid: true, isoRect: [55 * T, L.CB[0] * T + 2, 55 * T + 18, L.CB[0] * T + 6], isoH: 46, sombra: { poste: [55 * T + 8, L.CB[0] * T + 4, 40, 0] } });
  // lixeiras da calçada de baixo
  for (const tx of [45, 66, 88]) peca({ arte: 'lixeira', dx: tx * T + 8, dy: L.CB[1] * T - 8, tx, ty: L.CB[1] - 1, solid: true, isoRect: [tx * T + 4, L.CB[1] * T - 12, tx * T + 12, L.CB[1] * T - 4], isoH: 16 });

  // a praça: a fonte, árvores nos canteiros, bancos virados para os caminhos, flores e postes baixos
  const FT = CA.FONTE, PRC = L.PRACA;
  peca({ id: 'FONTE', arte: 'fonte', isoRect: [(FT.x - FT.r) * T, (FT.y - FT.r) * T, (FT.x + FT.r) * T, (FT.y + FT.r) * T], isoH: 40, sombra: { caixa: [(FT.x - 1.6) * T, (FT.y - 1.6) * T, (FT.x + 1.6) * T, (FT.y + 1.6) * T, 7] },
    drawIso: (g, sc, e) => { if (PR.fonte) CA.blit(g, sc, PR.fonte, 0, 0); CA.aguaFonte(g, sc, sc.t); return null; } });
  const andavel = (tx, ty) => !CA.SOLIDOS[CA.at(tx, ty)];
  for (let ty = PRC.y0; ty < PRC.y1; ty += 3) for (let tx = PRC.x0; tx < PRC.x1; tx += 3) {
    const jx = tx + 1, jy = ty + 1;
    if (andavel(jx, jy) || andavel(jx - 1, jy) || andavel(jx + 1, jy) || andavel(jx, jy - 1) || andavel(jx, jy + 1)) continue;
    if (Math.hypot(jx + 0.5 - FT.x, jy + 0.5 - FT.y) < FT.anel + 1) continue;
    const H = 38 + Math.floor(DL.hash(jx * 7 + jy * 13) * 16);
    arvoreEm(jx * T + 8 + (DL.hash(jx + jy) - 0.5) * 6, jy * T + 8 + (DL.hash(jx * 3 + jy) - 0.5) * 6, H, jx * 31 + jy * 17);
  }
  for (const [tx, ty0] of [[42, 48], [58, 48], [44, 52], [56, 52], [47, 44], [55, 44]]) {
    const ty = ty0 + L.DY;
    if (andavel(tx, ty) || andavel(tx + 1, ty)) continue;
    peca({ arte: 'bancoPraca', dx: tx * T + 3, dy: ty * T + 6, isoRect: [tx * T + 3, ty * T + 6, tx * T + 29, ty * T + 15], isoH: 16 });
  }
  for (const [tx, ty0, w, d] of [[45, 46, 2, 1], [55, 46, 2, 1], [45, 52, 1, 1], [57, 52, 1, 1]]) {
    const ty = ty0 + L.DY;
    if (andavel(tx, ty)) continue;
    peca({ arte: 'flores' + w + d, dx: tx * T + 2, dy: ty * T + 2, isoRect: [tx * T + 2, ty * T + 2, tx * T + w * T - 2, ty * T + d * T - 2], isoH: 10 });
  }
  for (const [tx, ty0] of [[42, 46], [60, 46], [42, 53], [60, 53]]) {
    const ty = ty0 + L.DY;
    if (andavel(tx, ty)) continue;
    const x = tx * T + 8, y = ty * T + 8;
    peca({ arte: 'posteP', dx: x, dy: y, isoRect: [x - 2, y - 2, x + 2, y + 2], isoH: 44, sombra: { poste: [x, y, 36, 3] } });
    LUZES.push([x, y, 34, 0.1]);
  }
  // o estacionamento: a sebe da frente, as guaritas e cancelas, as duas fileiras cobertas, a placa
  const EST = L.EST;
  // (com um portãozinho para quem vem a pé, no meio, longe da entrada e da saída dos carros: CA.P.portaoPe)
  for (const [a, b] of [[EST.x0 * T, L.ENTRA[0] * T - 4], [L.ENTRA[1] * T + 30, P.portaoPe - 14], [P.portaoPe + 14, L.SAI[0] * T - 30], [L.SAI[1] * T + 4, EST.x1 * T]]) {
    const k = 'sebeH' + Math.round(b - a);
    peca({ arte: k, sebeH: [a, b], dx: a, dy: EST.y0 * T + 1, isoRect: [a, EST.y0 * T + 1, b, EST.y0 * T + 9], isoH: 16 });
  }
  const CANC = { entra: { x: L.ENTRA[1] * T + 4, y: EST.y0 * T + 26, lado: -1, k: 0 }, sai: { x: L.SAI[0] * T - 4, y: EST.y0 * T + 26, lado: 1, k: 0 } };
  peca({ arte: 'guarita', dx: L.ENTRA[1] * T + 16, dy: EST.y0 * T + 20, isoRect: [L.ENTRA[1] * T + 4, EST.y0 * T + 10, L.ENTRA[1] * T + 28, EST.y0 * T + 30], isoH: 30, sombra: { caixa: [L.ENTRA[1] * T + 6, EST.y0 * T + 12, L.ENTRA[1] * T + 26, EST.y0 * T + 28, 26] } });
  peca({ arte: 'guarita', dx: L.SAI[0] * T - 16, dy: EST.y0 * T + 20, isoRect: [L.SAI[0] * T - 28, EST.y0 * T + 10, L.SAI[0] * T - 4, EST.y0 * T + 30], isoH: 30, sombra: { caixa: [L.SAI[0] * T - 26, EST.y0 * T + 12, L.SAI[0] * T - 6, EST.y0 * T + 28, 26] } });
  for (const c of [CANC.entra, CANC.sai]) peca({ isoRect: [c.x - 2, c.y - 2, c.x + 2, c.y + 2], isoH: 50, drawIso: (g, sc) => CA.cancela(g, sc, c.x, c.y, c.k, c.lado) });
  for (const [i, y0] of [[0, 800 + L.DY * T], [1, 848 + L.DY * T]]) peca({ arte: 'vagas' + i, isoRect: [EST.x0 * T + 8, y0, EST.x1 * T - 8, y0 + 34], isoH: 34, sombra: { laje: [EST.x0 * T + 8, y0 - 2, EST.x1 * T - 8, y0 + 36, 26] } });
  peca({ arte: 'placaEst', dx: 82 * T, dy: EST.y0 * T + 12, isoRect: [82 * T, EST.y0 * T + 10, 82 * T + 110, EST.y0 * T + 14], isoH: 44, sombra: { poste: [82 * T + 4, EST.y0 * T + 12, 34, 0] } });
  // o pátio: a cerca (em trechos) e os três aviões com as pontes de embarque
  for (let x = 0; x < L.W * T; x += 320) peca({ arte: 'cerca' + x, cerca: [x, Math.min(L.W * T, x + 320)], isoRect: [x, L.CERCA * T + 6, Math.min(L.W * T, x + 320), L.CERCA * T + 10], isoH: 30 });
  const AVIOES = [{ x: 52 * T, y: 8 * T }, { x: 72 * T, y: 8 * T }, { x: 92 * T, y: 8 * T }];
  AVIOES.forEach((a, i) => peca({ id: 'AVIAO-' + i, isoRect: [a.x - 110, a.y - 72, a.x + 110, L.TERM.y0 * T - 1], isoH: 70,
    drawIso: (g, sc) => { const v = PR['aviao' + i]; if (!v) return null; K.isoT(g, sc); g.globalAlpha = 0.28; g.drawImage(v.sb.c, v.sb.X0, v.sb.Y0); g.globalAlpha = 1; g.drawImage(v.s.c, v.s.X0, v.s.Y0); DL.AviaoModelo.vivo(g, v.s, v.s.X0, v.s.Y0, 0); g.drawImage(v.ponte.c, v.ponte.X0, v.ponte.Y0); return null; } }));
  // a mata das bordas (em blocos grandes; cada um é um sprite só)
  const MATAS = [
    [0, 15 * T, 31 * T, L.CT[1] * T], [31 * T, 21 * T, L.XA * T, L.CT[1] * T], [107 * T, 15 * T, L.W * T, L.CT[1] * T], [L.XB * T, 22 * T, 107 * T, L.CT[1] * T],
    [0, L.CB[0] * T, L.XA * T, L.H * T], [L.XA * T, PRC.y1 * T, PRC.x1 * T, L.H * T], [PRC.x1 * T, PRC.y0 * T, EST.x0 * T, L.H * T],
    [EST.x0 * T, EST.y1 * T, L.XB * T, L.H * T], [L.XB * T, L.CB[0] * T, L.W * T, L.H * T],
  ];
  MATAS.forEach(([x0, y0, x1, y1], i) => peca({ arte: 'mata' + i, mata: [x0, y0, x1, y1], isoRect: [x0, y0, x1, y1], isoH: 64 }));

  // a sebe (cerca viva): um bloco verde com o topo irregular
  function sebe(x0, y0, x1, y1, h) {
    return CA.isoSpr(x0, y0, x1, y1, h + 4, 3, (o, g) => {
      K.box(g, x0, y0, x1, y1, 0, h - 2, { s: '#4f7f34', e: '#3f6a2a', t: '#5e9440' });
      for (let x = x0 + 2; x < x1; x += 4) for (let y = y0 + 2; y < y1; y += 4) {
        const k = DL.hash(x * 3 + y * 7), z = h - 2 + k * 2.5;
        K.box(g, x - 2, y - 2, x + 2, y + 2, h - 3, z, { s: '#557f36', e: '#46702c', t: k < 0.4 ? '#6ea34a' : '#7db556' });
      }
    });
  }
  // pinta todos os sprites uma vez (na primeira entrada; depois ficam prontos)
  function prepara() {
    if (PR.pronto) return;
    const Q = CA;
    Object.assign(PR, {
      terminal: Q.terminal(), torres: Q.torres(), anexo: Q.anexo(), cobertura: Q.cobertura(), coluna: Q.coluna(),
      vaso: Q.vaso(7), banco: Q.banco(2), lixeira: Q.lixeira(), carrinhos: Q.carrinhos(6),
      placaTaxi: Q.placa(['TÁXI'], '#c98a12', 32), placaPedestre: Q.placaPedestre(), canteiro: Q.canteiro(28, 5),
      poste2: Q.poste(0), posteN: Q.poste(-1), posteS: Q.poste(1), posteP: Q.poste(1, 36),
      paradaS: Q.parada(1), paradaN: Q.parada(-1), placaOnibus: Q.placaOnibus(),
      fonte: Q.fonte(), bancoPraca: Q.bancoPraca(), flores21: Q.flores(28, 12, 3), flores11: Q.flores(12, 12, 9),
      guarita: Q.guarita(), vagas0: Q.coberturaVagas(L.EST.x0 * T + 8, L.EST.x1 * T - 8, 800 + L.DY * T, 3), vagas1: Q.coberturaVagas(L.EST.x0 * T + 8, L.EST.x1 * T - 8, 848 + L.DY * T, 11),
      placaEst: Q.placa(['Estacionamento'], '#1f4fa0', 34, 'E'),
    });
    for (const e of ITENS) {
      if (e.arte && e.arte.indexOf('sebe') === 0 && !PR[e.arte]) {
        if (e.sebeH) PR[e.arte] = sebe(0, 0, e.sebeH[1] - e.sebeH[0], 8, 14);
        else PR[e.arte] = sebe(0, 0, T, e.th * T, 22);
      }
      if (e.cerca && !PR[e.arte]) PR[e.arte] = Q.cerca(e.cerca[0], e.cerca[1]);
      if (e.mata && !PR[e.arte]) PR[e.arte] = Q.mata(e.mata[0], e.mata[1], e.mata[2], e.mata[3], 0.62, e.mata[0] + e.mata[1]).s;
    }
    const PINT = [{ nome: null, faixa: '#1f4fa0', faixa2: '#16387a', cauda: '#1f4fa0', winglet: '#1f4fa0', motor: '#1f4fa0', logo: false }, null, { nome: null, faixa: '#c8262e', faixa2: '#8f1a20', cauda: '#c8262e', winglet: '#c8262e', motor: null, logo: false }];
    AVIOES.forEach((a, i) => { PR['aviao' + i] = Q.aviaoParado(a.x, a.y, PINT[i]); });
    PR.pronto = true;
  }
  // as sombras das peças paradas e as poças de luz dos postes, pintadas no chão
  function sombrasELuzes(floor) {
    const lista = [];
    for (const e of ITENS) { if (e.sombra) lista.push(e.sombra); if (e.sombras) lista.push(...e.sombras); }
    CA.pintaSombras(floor, lista);
    CA.pintaLuzes(floor, LUZES);
  }

  function entrar(game) {
    if (st.fase !== 'jogo') return;
    st.fase = 'entrando'; st.entrou = true; missao();
    game.goTo('aeroporto', Object.assign({}, NO_SAGUAO));
  }

  DL.registerMap({
    id: ID,
    name: 'Aeroporto de Confins',
    tiles: CA.ROWS,
    solidTiles: CA.SOLIDOS,
    items: ITENS,
    spawn: [INICIO.x / T - 0.5, INICIO.y / T - 0.625],
    spawnDir: 'up',
    rooms: [],
    portals: [L.PORTA[0], L.PORTA[0] + 1].map((tx) => ({ tx, ty: L.TERM.y1 - 1, to: 'aeroporto', spawn: Object.assign({}, NO_SAGUAO) })),
    // (no celular a vista é pequena, ~13 tiles: o jogador fica quase no meio, só um pouco abaixo, olhando o terminal)
    camera: { tilesWide: 60, minTilesHigh: 11, noBase: true, pixelH: 540, minS: 1, lead: [-LEAD.baixo, -LEAD.baixo], mobileLead: [-22, -22] },

    enter(game) {
      const sc = game.scene, w = game.world, pl = game.player;
      const voltou = st.voltou; st.voltou = false;
      Object.assign(st, { t: 0, fase: 'jogo', entrou: false });
      prepara();
      CA.pintaChao(sc.floor);
      sombrasELuzes(sc.floor);
      // fora do mapa (só aparece numa tela muito larga): a mesma mata das bordas, nunca o vazio preto
      // (as ruas continuam, a mata fecha os lados e lá atrás do pátio fica a pista de pouso: DL.CEArte.pintaFora)
      sc.background = (g) => { g.fillStyle = CA.C.mato; g.fillRect(0, 0, sc.canvas.width, sc.canvas.height); CA.pintaFora(g, sc, sc.floor); };
      const porta = w.byId.PORTA; porta.ix = P.porta; porta.iy = P.fachada + 6; porta.useDist = 30;
      // a missão
      const box = $('mission'), tx = box.querySelector('p');
      if (missaoAntes == null) missaoAntes = tx.textContent;
      tx.textContent = 'Aeroporto de Confins, fim de tarde. Atravesse pela faixa e entre no terminal.';
      box.classList.remove('is-done');
      $('carry').classList.remove('is-on');
      missao();
      // a vida: o trânsito, as pessoas com malas, o avião decolando de vez em quando (confins-entrada-vida.js)
      CANC.entra.k = CANC.sai.k = 0;
      if (VIDA) VIDA.inicia(game, { canc: CANC });
      if (VIDA && BUZ) BUZ.inicia(game);
      // o jogador esbarra nos veículos e nas pessoas (se já estiver encostado, pode sair: nunca fica preso)
      sc.actorHits = (a, x, y) => {
        if (sc.hits(x, y)) return true;
        if (a !== game.player || !VIDA) return false;
        return VIDA.bloqueia(x, y) && !VIDA.bloqueia(a.x, a.y);
      };
      if (voltou) { pl.x = NA_PORTA.x; pl.y = NA_PORTA.y; pl.dir = 'down'; }
      else if (!game._restoringSave) { pl.x = INICIO.x; pl.y = INICIO.y; pl.dir = 'up'; }
      game.map.camera.lead = leadAgora(pl, sc);
      const ld = game.camLead();
      sc.cam.x = pl.x - 7 + ld[0]; sc.cam.y = pl.y - 7 + ld[1];
    },

    update(game, dt) {
      st.t += dt;
      const pl = game.player;
      if (VIDA) VIDA.passo(game, dt);
      if (VIDA && BUZ) BUZ.passo(game, dt);
      // a câmera sobe um pouco mais quando ele está na calçada de baixo (o terminal fica na tela)
      const alvo = leadAgora(pl, game.scene), ld = game.map.camera.lead, k = 1 - Math.exp(-dt * 2.5);
      ld[0] += (alvo[0] - ld[0]) * k; ld[1] += (alvo[1] - ld[1]) * k;
      // (o zoom muda a vista de uma vez: o limite vale na hora, sem esperar a suavização)
      const lim = limiteLead(game.scene);
      if (ld[0] < -lim) ld[0] = -lim;
      if (ld[1] < -lim) ld[1] = -lim;
      if (!st.atravessou && pl.y < L.CANT[0] * T && pl.y > P.fachada) { st.atravessou = true; missao(); }
      // a porta de correr abre quando alguém chega perto
      const porta = game.world.byId.PORTA, perto = Math.abs(pl.x - P.porta) < 30 && pl.y - P.fachada < 34;
      porta.open = clamp(porta.open + (perto ? 3 : -2) * dt, 0, 1);
    },

    useLabel(game, e) {
      if (st.fase !== 'jogo') return null;
      if (e.id === 'PORTA') return 'Entrar no terminal';
      return null;
    },
    use(game, e) {
      if (e.id === 'PORTA') entrar(game);
    },

    overlay(g, sc) {
      if (VIDA && BUZ) BUZ.overlay(g, sc); // o ícone de buzina em cima dos carros e os balões dos motoristas
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      const cw = sc.canvas.width, ch = sc.canvas.height;
      // entra do preto (quando não vem do filme, que tem a sua própria passagem)
      const preto = 1 - smooth(0, 0.7, st.t);
      if (preto > 0.003 && !DL.game.fade) { g.fillStyle = 'rgba(0,0,0,' + preto.toFixed(3) + ')'; g.fillRect(0, 0, cw, ch); }
      g.restore();
    },

    leave(game) {
      if (missaoAntes != null) { $('mission').querySelector('p').textContent = missaoAntes; $('missionSteps').innerHTML = ''; }
      game.scene.background = null;
      if (BUZ) BUZ.limpa();
      if (VIDA) VIDA.limpa();
    },
  });

  /* ------------------------------------------------------------------ */
  /* Ligação com o saguão (aeroporto.js, carregado antes). Feito daqui    */
  /* para não mexer no mapa dele: o saguão passa a começar do lado de     */
  /* dentro, e a calçadinha de fora dele (a parte repetida) leva de volta  */
  /* para cá. O código da calçada e da marquise continua lá.              */
  /* ------------------------------------------------------------------ */
  const ap = DL.MAPS.aeroporto;
  if (ap && !ap._confinsEntrada) {
    ap._confinsEntrada = true;
    ap.spawn = [NO_SAGUAO.px / T - 0.5, NO_SAGUAO.py / T - 0.625];
    ap.spawnDir = 'left';
    const volta = [];
    const CAL = (AP && AP.CALCADA) || { x0: 49, x1: 52, y0: 3, y1: 17 };
    for (let ty = CAL.y0; ty < CAL.y1; ty++) for (let tx = CAL.x0; tx < CAL.x1; tx++) volta.push({ tx, ty, to: ID });
    ap.portals = (ap.portals || []).concat(volta);
    const sairDe = ap.leave;
    ap.leave = function (game) {
      if (sairDe) sairDe.call(this, game);
      // saiu pela porta de vidro (pisou na calçada): aparece aqui na frente da porta
      const p = game.player;
      if (p && Math.floor(p.x / T) >= CAL.x0) st.voltou = true;
    };
  }

  DL.ConfinsEntrada = { st, L, P, INICIO, NA_PORTA, NO_SAGUAO };
})();
