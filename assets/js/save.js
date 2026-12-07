/* Venti Experience — save por conta. O jogo decide quando salvar/carregar.
   local() e salvaAgora() são síncronos; a identidade vem de DL.Supa.pronto.
   Sem identidade conhecida, local() retorna null e não há cache compartilhado.
   beforeunload: o backup local é imediato; a rede é apenas best-effort. */
(function () {
  'use strict';
  const DL = window.DL;
  const MAPAS = ['aeroporto', 'faculdade', 'rua', 'lago', 'datalab'];
  const COLUNAS = 'mapa_atual,pos_x,pos_y,direcao,intro_concluida,atualizado_em';
  let sessao = null;
  const envios = new Map();

  const pronto = DL.Supa ? Promise.resolve(DL.Supa.pronto).then((s) => {
    sessao = s && s.user && s.user.id ? s : null;
    // Só acompanha a identidade; não instala timers nem eventos do jogo.
    if (s && s.client.auth && s.client.auth.onAuthStateChange) {
      s.client.auth.onAuthStateChange((_evento, atual) => {
        sessao = atual && atual.user ? { client: s.client, user: atual.user } : null;
      });
    }
  }).catch((e) => avisa(e)) : Promise.resolve();

  function avisa(e) { console.warn('[Save] Supabase indisponível:', e && e.message); }
  function normaliza(v) {
    if (!v || typeof v !== 'object' || typeof v.intro_concluida !== 'boolean' ||
        typeof v.atualizado_em !== 'string' || !Number.isFinite(Date.parse(v.atualizado_em))) return null;
    if (v.intro_concluida) {
      if (!MAPAS.includes(v.mapa) || !Number.isFinite(v.x) || !Number.isFinite(v.y)) return null;
    } else if (v.mapa !== null || v.x !== null || v.y !== null) return null;
    if (v.direcao !== null && typeof v.direcao !== 'string') return null;
    return { mapa: v.mapa, x: v.x, y: v.y, direcao: v.direcao,
      intro_concluida: v.intro_concluida, atualizado_em: v.atualizado_em };
  }
  function le(s) {
    if (!s) return null;
    try { return normaliza(JSON.parse(localStorage.getItem('venti-save:' + s.user.id))); }
    catch (e) { return null; }
  }
  function grava(s, v) {
    try { localStorage.setItem('venti-save:' + s.user.id, JSON.stringify(v)); }
    catch (e) { /* armazenamento bloqueado/cheio: ainda tenta o remoto */ }
  }
  function assinatura(v) { return JSON.stringify([v.mapa, v.x, v.y, v.direcao, v.intro_concluida]); }
  function fila(s) {
    if (!envios.has(s.user.id)) envios.set(s.user.id, { ultimo: null, alvo: null, pendentes: 0, promessa: Promise.resolve() });
    return envios.get(s.user.id);
  }
  function envia(s, v) {
    const f = fila(s), a = assinatura(v);
    if (f.pendentes ? f.alvo === a : f.ultimo === a) return f.promessa;
    const executar = async () => {
      try {
        const { error } = await s.client.from('save_jogador').upsert({
          jogador_id: s.user.id, mapa_atual: v.mapa, pos_x: v.x, pos_y: v.y,
          direcao: v.direcao, intro_concluida: v.intro_concluida, atualizado_em: v.atualizado_em,
        }, { onConflict: 'jogador_id' });
        if (error) throw error;
        f.ultimo = a;
      } catch (e) { avisa(e); } // falha permite repetir o envio e preserva o cache
      finally { f.pendentes--; }
    };
    const ocupada = f.pendentes > 0;
    f.pendentes++;
    f.alvo = a;
    // Sem fila, inicia já (salvaAgora não precisa esperar outra microtask).
    f.promessa = ocupada ? f.promessa.then(executar) : executar();
    return f.promessa;
  }
  function prepara(s, estado, reset) {
    if (!s || (!reset && (!estado || !MAPAS.includes(estado.mapa) ||
        !Number.isFinite(estado.x) || !Number.isFinite(estado.y) ||
        (estado.direcao != null && typeof estado.direcao !== 'string')))) return null;
    const v = reset ? { mapa: null, x: null, y: null, direcao: null, intro_concluida: false }
      : { mapa: estado.mapa, x: estado.x, y: estado.y, direcao: estado.direcao || null, intro_concluida: true };
    const anterior = le(s);
    // Parado não renova o timestamp, para não vencer outro aparelho sem mudança.
    v.atualizado_em = anterior && assinatura(anterior) === assinatura(v) ? anterior.atualizado_em
      : new Date(Math.max(Date.now(), anterior ? Date.parse(anterior.atualizado_em) + 1 : 0)).toISOString();
    grava(s, v);
    return v;
  }
  function salva(estado) {
    const s = sessao, v = prepara(s, estado, false);
    return v ? envia(s, v).then(() => v) : Promise.resolve(null);
  }

  DL.Save = {
    async carrega() {
      await pronto;
      const s = sessao;
      if (!s) return null;
      let escolhido = le(s);
      try {
        const { data, error } = await s.client.from('save_jogador').select(COLUNAS).eq('jogador_id', s.user.id).maybeSingle();
        if (error) throw error;
        if (sessao !== s) return le(sessao);
        const remoto = data && normaliza({ mapa: data.mapa_atual, x: data.pos_x, y: data.pos_y,
          direcao: data.direcao, intro_concluida: data.intro_concluida, atualizado_em: data.atualizado_em });
        const local = le(s); // relê: um save pode ter ocorrido durante o SELECT
        escolhido = local;
        const f = fila(s);
        if (local && (!remoto || Date.parse(local.atualizado_em) > Date.parse(remoto.atualizado_em))) {
          await envia(s, local);
        } else if (remoto) {
          if (!f.pendentes) f.ultimo = assinatura(remoto);
          escolhido = remoto;
          grava(s, remoto);
        }
      } catch (e) { avisa(e); }
      return sessao === s ? le(s) || escolhido : le(sessao);
    },
    local() { return le(sessao); },
    salva(estado) {
      // Após a inicialização, o backup acontece antes de devolver a Promise.
      return sessao ? salva(estado) : pronto.then(() => salva(estado));
    },
    salvaAgora(estado) {
      const s = sessao, v = prepara(s, estado, false);
      if (v) envia(s, v);
      return v;
    },
    async reinicia() {
      await pronto;
      const s = sessao, v = prepara(s, null, true);
      if (v) await envia(s, v);
    },
  };
})();
