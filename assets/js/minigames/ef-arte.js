/* Trivento Experience — EDUCAÇÃO FÍSICA · as peças comuns dos minigames da quadra (vôlei e xadrez), no padrão
   dos minigames (PADRAO_MINIGAMES.md). Os dois usam a moldura comum (DL.Moldura) e o DL.Padrao.

   Daqui sai:
     Ef.LOOKS        o professor e o Rafa: os mesmos bonecos da quadra (maps/quadra-futsal.js)
     Ef.perfil(id)   o perfil de cada minigame (salvamento próprio, níveis, guia)
     Ef.ginasio(...) o fundo: o ginásio por dentro, com as cores da fachada do Ginásio Poliesportivo de Canaã dos
                     Carajás (parede branca com venezianas, faixa verde, parede marrom), arquibancada com torcida
     ícones novos    'bola' (vôlei), 'peao', 'rei' e 'xadrez' (registrados no Arte da moldura) */
(function () {
  'use strict';
  const DL = window.DL, M = DL.Moldura;
  if (!M || !DL.Padrao) return;
  const R = M.R, Ef = (DL.EfArte = {});

  // (os mesmos looks de maps/quadra-futsal.js: o professor de vôlei e o jogador da mesa de xadrez)
  Ef.LOOKS = {
    professor: { body: 'm', skin: '#b97750', hair: '#2a1c16', hairStyle: 'short', shirt: '#2f6d8b', listras: '#f4f3e8', pants: '#273746', shorts: '#273746', shoes: '#eceff3' },
    rafa: { body: 'm', skin: '#bd805d', hair: '#2c211c', hairStyle: 'curly', shirt: '#315f91', listras: '#edf2f4', pants: '#263747', shorts: '#263747', shoes: '#eceff3' },
  };

  const NIVEIS_VOLEI = [
    { id: 'facil', nome: 'Fácil', cor: '#3fae5a', mult: 1 },
    { id: 'medio', nome: 'Médio', cor: '#4ea2e3', mult: 1 },
    { id: 'dificil', nome: 'Difícil', cor: '#e0a33a', mult: 1 },
  ];
  const CACHE = {};
  Ef.perfil = function (id) {
    if (CACHE[id]) return CACHE[id];
    const P = DL.Padrao;
    if (id === 'volei') CACHE[id] = P.perfil({ nome: 'Vôlei', chave: 'trivento-ef-volei', grupos: ['volei'], niveis: NIVEIS_VOLEI, guia: Ef.LOOKS.professor,
      regras: { ocioso: 12 }, textoSair: 'O placar desta partida se perde.' });
    else CACHE[id] = P.perfil({ nome: 'Xadrez', chave: 'trivento-ef-xadrez', grupos: ['xadrez'], niveis: [{ id: 'normal', nome: 'Normal', cor: '#4ea2e3', mult: 1 }],
      guia: Ef.LOOKS.rafa, regras: { ocioso: 20 }, textoSair: 'Esta partida de xadrez se perde.' });
    return CACHE[id];
  };

  /* ---------------------------------------------------------------- ícones 12 × 12 */
  const A = M.Arte;
  A.novoIcone('bola', ['............', '....kkkk....', '..kkwwwokk..', '.kwwwwooowk.', '.kwwwoowwwk.', 'kwwwoowwwwok', 'kowwowwwwook', 'koowowwwoowk', '.kwoowwoowk.', '.kwwwooowwk.', '..kkwwwwkk..', '....kkkk....']);
  A.novoIcone('peao', ['............', '.....kk.....', '....kwwk....', '....kwwk....', '.....kk.....', '....kwwk....', '....kwek....', '...kwwwek...', '...kwwwek...', '..kwwwwwek..', '..kkkkkkkk..', '............']);
  A.novoIcone('rei', ['.....kk.....', '....kyyk....', '.....kk.....', '...kkyykk...', '..kyyyyyYk..', '..kyyyyyYk..', '...kyyyYk...', '....kyYk....', '...kyyyYk...', '..kyyyyyYk..', '..kkkkkkkk..', '............']);
  A.novoIcone('xadrez', ['kkkkkkkkkkkk', 'kwwwMMMwwwMk', 'kwwwMMMwwwMk', 'kwwwMMMwwwMk', 'kMMMwwwMMMwk', 'kMMMwwwMMMwk', 'kMMMwwwMMMwk', 'kwwwMMMwwwMk', 'kwwwMMMwwwMk', 'kwwwMMMwwwMk', 'kMMMwwwMMMwk', 'kkkkkkkkkkkk']);

  /* ---------------------------------------------------------------- o ginásio por dentro */
  // (x, y, w, h): a área; piso = a linha do chão (em px). Tudo em blocos de pixel, sem degradê liso.
  const TORCIDA = ['#e8c15a', '#c4553c', '#1f7f96', '#8e5cc4', '#2f6d8b', '#e27a36', '#278878', '#cf4d65', '#376bba', '#74a844', '#f4f3e8'];
  const PELE = ['#f2c8a0', '#c68a5c', '#e0ac7e', '#a86b42', '#b97750', '#d6a77a', '#9d6242'];
  Ef.ginasio = function (g, x, y, w, h, piso, t, o) {
    o = o || {};
    // parede de cima: branca, com a fileira de venezianas (como na fachada)
    R(g, x, y, w, h, '#e9ebe6');
    const vy = y + 4;
    for (let vx = x + 4; vx < x + w - 4; vx += 26) {
      R(g, vx, vy, 22, 9, '#b9bdb6'); for (let k = 0; k < 4; k++) R(g, vx + 1, vy + 1 + k * 2, 20, 1, '#8f948c');
    }
    // a faixa verde com o nome
    const fy = vy + 13;
    R(g, x, fy, w, 9, '#5f9a52'); R(g, x, fy, w, 1, '#7db36f'); R(g, x, fy + 8, w, 1, '#3f6f38');
    if (w >= 200) M.escreve(g, 'GINÁSIO POLIESPORTIVO', x + w / 2, fy + 1, '#ffffff', { alinha: 'c' });
    // a parede marrom de baixo
    const my = fy + 9;
    R(g, x, my, w, Math.max(0, piso - my), '#8a6a5a'); R(g, x, my, w, 1, '#a3826f');
    // a arquibancada (degraus de concreto) com a torcida, entre a faixa e o chão
    const degraus = Math.max(0, Math.min(o.degraus != null ? o.degraus : 4, Math.floor((piso - my - 6) / 8)));
    for (let d = 0; d < degraus; d++) {
      const dy = piso - 6 - (d + 1) * 8;
      R(g, x, dy + 6, w, 2, '#9fa29a'); R(g, x, dy + 7, w, 1, '#7c7f78');
      // as pessoas (cabeça + camiseta), algumas pulam um pouquinho
      for (let px = x + 3 + (d % 2) * 5; px < x + w - 4; px += 9) {
        const i = Math.abs(((px * 7 + d * 13) | 0)) % TORCIDA.length, falta = (px * 3 + d * 5) % 11 === 0;
        if (falta) continue;
        const pula = o.vibra && (Math.floor(t * 4 + px) % 5 === 0) ? -1 : 0;
        R(g, px, dy + 2 + pula, 5, 4, TORCIDA[i]); R(g, px + 1, dy - 1 + pula, 3, 3, PELE[(i + d) % PELE.length]);
      }
    }
    // o rodapé (placas de propaganda azuis) e o chão
    R(g, x, piso - 6, w, 6, '#2c5aa8'); for (let k = x + 6; k < x + w; k += 40) R(g, k, piso - 4, 24, 2, '#ffd23a');
    R(g, x, piso, w, Math.max(0, y + h - piso), '#c46a3a');
  };
  // o fundo das aberturas: o teto escuro do ginásio (estrutura e refletores) atrás do título, e o ginásio embaixo
  Ef.fundoAbertura = function (g, W, H, t, o) {
    const ty = Math.min(H - 60, M.emPe() ? 70 : 66);
    R(g, 0, 0, W, ty, '#232a40');
    for (let x = 0; x < W; x += 24) { R(g, x, 0, 1, ty, '#2c3550'); R(g, x, Math.round(ty * 0.35), 24, 1, '#2c3550'); }
    // os refletores (piscam de leve, um de cada vez)
    for (let x = 12, i = 0; x < W - 6; x += 48, i++) {
      if (Math.abs(x - W / 2) < W * 0.22) continue; // (o meio fica livre para o título e o subtítulo)
      const on = Math.floor(t * 1.5 + i) % 7 !== 0;
      R(g, x - 4, ty - 7, 9, 4, '#1b1422'); R(g, x - 3, ty - 6, 7, 2, on ? '#fff4c2' : '#8a8f99');
      if (on) { g.globalAlpha = 0.12; R(g, x - 8, ty - 3, 17, 3, '#fff4c2'); g.globalAlpha = 1; }
    }
    Ef.ginasio(g, 0, ty, W, H - ty, H - 22, t, Object.assign({ degraus: 6, vibra: true }, o));
  };
})();
