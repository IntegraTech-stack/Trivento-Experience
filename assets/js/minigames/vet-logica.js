/* Trivento Experience — MEDICINA VETERINÁRIA · as contas do RANKING (DL.VetLogica; sem tela: roda no Node para os testes).
   Mais pontos primeiro; empate → menor tempo; depois quem fez primeiro. Ranking geral da Veterinária = recorde em Pequenos +
   recorde em Grandes (tempo = soma dos tempos). A nota de cada atendimento está em veterinaria/placar.js. */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});
  const arred1 = (v) => Math.round(v * 10) / 10;

  /* ================================================================ ranking */
  const semTempo = (t) => (t == null || !Number.isFinite(+t) ? Infinity : +t);
  function compararRanking(a, b) {
    return b.pontos - a.pontos || semTempo(a.tempo) - semTempo(b.tempo) || (a.em || Infinity) - (b.em || Infinity);
  }
  const ordenarRanking = (linhas) => linhas.filter((l) => l && l.pontos > 0).slice().sort(compararRanking);

  // soma dos dois recordes de cada jogador (quem só jogou um modo entra com 0 no outro)
  function rankingGeral(pequenos, grandes) {
    const porId = new Map();
    const juntar = (lista, campo) => {
      for (const l of lista || []) {
        if (!l || !(l.pontos > 0)) continue;
        const r = porId.get(l.id) || { id: l.id, apelido: l.apelido, tipo: l.tipo, pontos: 0, tempo: 0, pequenos: 0, grandes: 0, em: 0 };
        r[campo] = l.pontos;
        r.pontos += l.pontos;
        r.tempo = arred1(r.tempo + (Number.isFinite(+l.tempo) && l.tempo != null ? +l.tempo : 0));
        r.em = Math.max(r.em, l.em || 0);
        if (!r.apelido) r.apelido = l.apelido;
        porId.set(l.id, r);
      }
    };
    juntar(pequenos, 'pequenos');
    juntar(grandes, 'grandes');
    return Array.from(porId.values()).sort(compararRanking);
  }

  // posição com empate (mesmos pontos e tempo dividem a posição)
  function comPosicao(linhas) {
    let pos = 0;
    return linhas.map((l, i) => {
      const a = linhas[i - 1];
      if (!a || a.pontos !== l.pontos || semTempo(a.tempo) !== semTempo(l.tempo)) pos = i + 1;
      return Object.assign({ pos }, l);
    });
  }

  DL.VetLogica = { compararRanking, ordenarRanking, rankingGeral, comPosicao };
})();
