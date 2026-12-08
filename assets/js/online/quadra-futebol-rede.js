/* Football shares the court transport lifecycle with basketball and volleyball. */
(function () {
  'use strict';
  const O = window.DL.Online;
  const idOK = (v) => typeof v === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(v);
  const nullableId = (v) => v === null || idOK(v);
  const teamOK = (v) => v === 'A' || v === 'B';
  function validarEvento(v) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
    switch (v.tipo) {
      case 'inicio': case 'alambrado': case 'ouro': return { tipo: v.tipo };
      case 'passe': return idOK(v.id) && nullableId(v.para) && typeof v.alto === 'boolean'
        ? { tipo: 'passe', id: v.id, para: v.para, alto: v.alto } : null;
      case 'chute': return idOK(v.id) && Number.isFinite(v.medidor) &&
        v.medidor >= 0 && v.medidor <= 1.15 && typeof v.verde === 'boolean'
        ? { tipo: 'chute', id: v.id, medidor: v.medidor, verde: v.verde } : null;
      case 'drible': return idOK(v.id) && ['corte', 'elastico'].includes(v.golpe)
        ? { tipo: 'drible', id: v.id, golpe: v.golpe } : null;
      case 'desarme': return idOK(v.id) && idOK(v.de) && ['bote', 'carrinho'].includes(v.golpe)
        ? { tipo: 'desarme', id: v.id, de: v.de, golpe: v.golpe } : null;
      case 'carrinho': return idOK(v.id) ? { tipo: 'carrinho', id: v.id } : null;
      case 'defesa': return teamOK(v.time) && nullableId(v.de)
        ? { tipo: 'defesa', time: v.time, de: v.de } : null;
      case 'trave': return ['trave', 'travessao'].includes(v.golpe)
        ? { tipo: 'trave', golpe: v.golpe } : null;
      case 'gol': return teamOK(v.time) && nullableId(v.id)
        ? { tipo: 'gol', time: v.time, id: v.id } : null;
      case 'fim': return teamOK(v.vencedor) ? { tipo: 'fim', vencedor: v.vencedor } : null;
      default: return null;
    }
  }
  O.QuadraFutebol = O.criarProtocoloQuadra({ logica: 'QuadraFutebolLogica',
    evento: 'quadra_futebol', publicar: 'publicarQuadraFutebol', validarEvento });
})();
