/* Venti Experience — chat global do jogo (DL.Chat). Tela: app "Chat global" do celular (ui/celular-apps.js).
   Banco: supabase/migrations/20261206000000_chat_global.sql (tabela chat_mensagens + função enviar_chat).

     DL.Chat.disponivel()      → Promise<boolean>  há sessão no Supabase (senão o chat fica fora do ar)
     DL.Chat.recentes()        → Promise<msg[]>    as últimas 50, da mais antiga para a mais nova
     DL.Chat.enviar(texto)     → Promise<{ ok, msg?, erro? }>  o servidor confere tamanho, ritmo e palavras
     DL.Chat.assinar({ nova, apagada }) → Promise<() => void>   ao vivo (Realtime); a função devolvida desliga

   msg = { id, apelido, texto, criadoEm, minha }. O apelido vem do perfil no servidor; quem não tem cadastro só lê. */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  const LIMITE = 50;
  const ERROS = {
    sem_sessao: 'Sem conexão com o servidor do chat.',
    sem_perfil: 'Faça seu cadastro para conversar no chat global.',
    tamanho: 'A mensagem precisa ter de 1 a 300 caracteres.',
    rapido: 'Calma! Espere alguns segundos antes de mandar outra mensagem.',
    repetida: 'Você acabou de mandar essa mensagem.',
    bloqueada: 'Essa mensagem tem palavras não permitidas no chat.',
  };

  const sessao = () => (DL.Supa ? DL.Supa.pronto.catch(() => null) : Promise.resolve(null));
  const meuId = (s) => (s && s.user && s.user.id) || '';
  function msg(r, s) {
    return { id: Number(r.id), apelido: String(r.apelido || ''), texto: String(r.texto || ''),
      criadoEm: r.criado_em, minha: !!r.autor_id && r.autor_id === meuId(s) };
  }

  DL.Chat = {
    LIMITE,
    disponivel: () => sessao().then((s) => !!s),

    async recentes() {
      const s = await sessao();
      if (!s) throw new Error(ERROS.sem_sessao);
      const { data, error } = await s.client.from('chat_mensagens')
        .select('id, autor_id, apelido, texto, criado_em').order('id', { ascending: false }).limit(LIMITE);
      if (error) throw error;
      return data.reverse().map((r) => msg(r, s));
    },

    async enviar(texto) {
      const t = String(texto || '').trim();
      if (!t || t.length > 300) return { ok: false, erro: ERROS.tamanho };
      const s = await sessao();
      if (!s) return { ok: false, erro: ERROS.sem_sessao };
      const { data, error } = await s.client.rpc('enviar_chat', { p_texto: t });
      if (error) { console.warn('[Chat] envio falhou:', error.message); return { ok: false, erro: 'Não foi possível enviar agora. Tente de novo.' }; }
      if (!data || !data.ok) return { ok: false, motivo: data && data.motivo, erro: ERROS[data && data.motivo] || 'Mensagem recusada.' };
      return { ok: true, msg: msg(Object.assign({ autor_id: meuId(s) }, data), s) };
    },

    async assinar(cb) {
      const s = await sessao();
      if (!s) return () => {};
      const canal = s.client.channel('chat-global-' + Math.random().toString(36).slice(2))
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_mensagens' },
          (p) => { if (cb.nova && p.new) cb.nova(msg(p.new, s)); })
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'chat_mensagens' },
          (p) => { if (cb.apagada && p.old && p.old.id != null) cb.apagada(Number(p.old.id)); })
        .subscribe((estado) => { if (cb.estado) cb.estado(estado); });
      return () => { s.client.removeChannel(canal).catch(() => {}); };
    },
  };
})();
