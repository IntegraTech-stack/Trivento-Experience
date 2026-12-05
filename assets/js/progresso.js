/* Venti Experience — o PROGRESSO do jogador: quais unidades da Trivento Educação já estão liberadas.
   O check-in do aeroporto (maps/aeroporto.js) acende no mapa os pontos das unidades liberadas.
   No começo só Canaã dos Carajás.

     DL.Progresso.liberadas()      → ['canaa', ...]  (ids das unidades: canaa, altamira, lorena, u4)
     DL.Progresso.libera(id)       → libera mais uma (e devolve a lista nova)
     DL.Progresso.estaLiberada(id) → true / false
     DL.Progresso.sincronizado     → Promise<boolean>: true quando o Supabase respondeu

   A API é síncrona: o localStorage é o cache local e responde na hora. Com Supabase configurado
   (DL.Supa, assets/js/api/supabase.js) o progresso também vai para a tabela public.progresso_jogador,
   para seguir o jogador em outro aparelho. Como o progresso só cresce, sincronizar é unir o local
   com o remoto. Quando isso muda a lista, o evento 'venti:progresso' é disparado em window. */
(function () {
  'use strict';
  const DL = window.DL;
  const KEY = 'venti-progresso';
  const SEMPRE = ['canaa']; // liberada desde o começo
  const ID_OK = /^[a-z0-9_-]{1,32}$/; // o mesmo check da tabela public.unidades

  function le() {
    try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string' && ID_OK.test(x)) : []; }
    catch (e) { return []; }
  }
  function grava(lista) {
    try { localStorage.setItem(KEY, JSON.stringify(lista)); } catch (e) { /* sem localStorage: vale só nesta visita */ }
  }
  function avisa() {
    try { window.dispatchEvent(new CustomEvent('venti:progresso', { detail: DL.Progresso.liberadas() })); } catch (e) { /* ok */ }
  }

  // grava no Supabase (idempotente: ON CONFLICT DO NOTHING). Falha de rede não perde nada: fica no
  // cache local e sobe na próxima sincronização.
  function enviaRemoto(ids) {
    if (!DL.Supa || !ids.length) return Promise.resolve();
    return DL.Supa.pronto.then((s) => {
      if (!s) return;
      return s.client.from('progresso_jogador')
        .upsert(ids.map((unidade_id) => ({ unidade_id })), { onConflict: 'jogador_id,unidade_id', ignoreDuplicates: true })
        .then(({ error }) => { if (error) console.warn('[Progresso] não gravou no Supabase:', error.message); });
    }).catch((e) => console.warn('[Progresso] não gravou no Supabase:', e && e.message));
  }

  function sincroniza() {
    if (!DL.Supa) return Promise.resolve(false);
    return DL.Supa.pronto.then((s) => {
      if (!s) return false;
      return s.client.from('progresso_jogador').select('unidade_id').then(({ data, error }) => {
        if (error) { console.warn('[Progresso] não leu do Supabase:', error.message); return false; }
        const remoto = (data || []).map((r) => r.unidade_id).filter((x) => typeof x === 'string' && ID_OK.test(x));
        const local = le();
        const novos = remoto.filter((id) => local.indexOf(id) < 0);
        if (novos.length) { grava(local.concat(novos)); avisa(); }
        return enviaRemoto(local.filter((id) => remoto.indexOf(id) < 0)).then(() => true);
      });
    }).catch((e) => { console.warn('[Progresso] sincronização falhou:', e && e.message); return false; });
  }

  DL.Progresso = {
    liberadas() { return Array.from(new Set(SEMPRE.concat(le()))); },
    estaLiberada(id) { return this.liberadas().indexOf(id) >= 0; },
    libera(id) {
      if (typeof id !== 'string' || !ID_OK.test(id)) return this.liberadas();
      const l = le();
      if (l.indexOf(id) < 0) { l.push(id); grava(l); enviaRemoto([id]); }
      return this.liberadas();
    },
    sincronizado: null,
  };
  DL.Progresso.sincronizado = sincroniza();
})();
