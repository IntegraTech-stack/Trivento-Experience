/* Volleyball uses the same room session as streetball, with an isolated protocol. */
(function () {
  'use strict';
  const O = window.DL.Online;
  const idOK = (v) => typeof v === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(v);
  const teamOK = (v) => v === 'A' || v === 'B';
  const golpes = ['manchete', 'levantamento', 'cortada', 'largada', 'bloqueio', 'peixinho'];
  const motivos = ['chao', 'fora', 'rede', 'toques', 'dois_toques', 'saque_fora'];
  function validarEvento(v) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
    switch (v.tipo) {
      case 'inicio': return { tipo: 'inicio' };
      case 'saque': return idOK(v.id) && typeof v.viagem === 'boolean'
        ? { tipo: 'saque', id: v.id, viagem: v.viagem } : null;
      case 'toque': return idOK(v.id) && teamOK(v.time) && Number.isInteger(v.n) &&
        v.n >= 0 && v.n <= 3 && golpes.includes(v.golpe)
        ? { tipo: 'toque', id: v.id, time: v.time, n: v.n, golpe: v.golpe } : null;
      case 'rede': return idOK(v.id) ? { tipo: 'rede', id: v.id } : null;
      case 'ponto': return teamOK(v.time) && motivos.includes(v.motivo)
        ? { tipo: 'ponto', time: v.time, motivo: v.motivo } : null;
      case 'fim': return teamOK(v.vencedor) ? { tipo: 'fim', vencedor: v.vencedor } : null;
      default: return null;
    }
  }
  O.QuadraVolei = O.criarProtocoloQuadra({ logica: 'QuadraVoleiLogica',
    evento: 'quadra_volei', publicar: 'publicarQuadraVolei', validarEvento });
})();
