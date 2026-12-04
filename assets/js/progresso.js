/* Venti Experience — o PROGRESSO do jogador: quais unidades da Trivento Educação já estão liberadas.
   O check-in do aeroporto (maps/aeroporto.js) acende no mapa os pontos das unidades liberadas.
   No começo só Canaã dos Carajás.

     DL.Progresso.liberadas()      → ['canaa', ...]  (ids das unidades: canaa, altamira, lorena, u4)
     DL.Progresso.libera(id)       → libera mais uma (e devolve a lista nova)
     DL.Progresso.estaLiberada(id) → true / false

   Por enquanto fica no localStorage deste navegador.
   TODO(Supabase): gravar e ler da tabela de progresso do jogador no Supabase (ex.: progresso_jogador
   { jogador_id, unidade_id, liberada_em }), para o progresso seguir o jogador em outro aparelho.
   Quando isso existir, troque só le() e grava() aqui; quem usa DL.Progresso não muda. */
(function () {
  'use strict';
  const DL = window.DL;
  const KEY = 'venti-progresso';
  const SEMPRE = ['canaa']; // liberada desde o começo

  function le() {
    try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; }
    catch (e) { return []; }
  }
  function grava(lista) {
    try { localStorage.setItem(KEY, JSON.stringify(lista)); } catch (e) { /* sem localStorage: vale só nesta visita */ }
  }

  DL.Progresso = {
    liberadas() { return Array.from(new Set(SEMPRE.concat(le()))); },
    estaLiberada(id) { return this.liberadas().indexOf(id) >= 0; },
    libera(id) {
      const l = le();
      if (id && l.indexOf(id) < 0 && SEMPRE.indexOf(id) < 0) { l.push(id); grava(l); }
      return this.liberadas();
    },
  };
})();
