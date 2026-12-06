/* Chat persistente da sala do Realtime. Carregar após online/realtimeManager.js.
   Postgres Changes entrega somente mensagens confirmadas pela RPC no servidor.
   Presence produz avisos de entrada efêmeros; nada é gravado pelo cliente.
   IDs são strings (UUID). Nenhum texto é interpretado como HTML. */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  const R = DL.Online && DL.Online.Realtime;
  const LIMITE = 150, HISTORICO = 50;
  const COLUNAS = 'id,sala,user_id,nickname,skin,mensagem,tipo,created_at';
  const listeners = new Map();
  const ERROS = {
    sem_sessao: 'Sem conexão com o servidor do chat.',
    sem_perfil: 'Faça seu cadastro para conversar na sala.',
    sala_invalida: 'Entre em um mapa online para conversar.',
    tamanho: 'A mensagem precisa ter de 1 a 150 caracteres.',
    rapido: 'Calma! Espere alguns segundos antes de mandar outra mensagem.',
    repetida: 'Você acabou de mandar essa mensagem.',
    bloqueada: 'Essa mensagem tem palavras não permitidas no chat.',
  };
  const falha = () => ({ ok: false, erro: 'Não foi possível enviar agora. Tente de novo.' });
  let atual = null, versao = 0, assinatura = null, ordemSistema = 0;
  let historicoLido = false;
  let conhecidas = new Map(), entregues = new Set(), apagadas = new Set();
  const digitacoes = new Map();
  function encerraDigitacao(userId) {
    const estado = digitacoes.get(userId);
    if (!estado) return;
    clearTimeout(estado.timer);
    digitacoes.delete(userId);
    emit('digitando', { userId, digitando: false, minha: estado.minha });
  }
  function recebeDigitacao(p) {
    if (!atual || !p || typeof p.userId !== 'string' || typeof p.digitando !== 'boolean' || typeof p.minha !== 'boolean') return;
    if (!p.digitando) { encerraDigitacao(p.userId); return; }
    const anterior = digitacoes.get(p.userId);
    if (anterior) clearTimeout(anterior.timer);
    const estado = { minha: p.minha, timer: null };
    digitacoes.set(p.userId, estado);
    if (!p.minha) estado.timer = setTimeout(() => {
      if (digitacoes.get(p.userId) === estado) encerraDigitacao(p.userId);
    }, 4000);
    if (!anterior) emit('digitando', { userId: p.userId, digitando: true, minha: p.minha });
  }
  const salaValida = (v) => typeof v === 'string' &&
    /^[^:\u0000-\u001f\u007f]{1,128}:(aeroporto|faculdade|rua|lago|datalab)$/.test(v) &&
    v.split(':')[0].trim() === v.split(':')[0] && !!v.split(':')[0].trim();

  function emit(evento, dado) {
    for (const fn of listeners.get(evento) || []) {
      try { fn(Object.assign({}, dado)); } catch (e) { console.warn('[ChatSala] listener:', e); }
    }
  }
  async function sessao() {
    try {
      const s = DL.Supa && await DL.Supa.pronto;
      if (!s || !s.client || !s.user) return null;
      if (!s.client.auth || !s.client.auth.getSession) return s;
      const { data, error } = await s.client.auth.getSession();
      return !error && data && data.session && data.session.user ? { client: s.client, user: data.session.user } : null;
    } catch (_) { return null; }
  }
  function msg(r, s, sala) {
    if (!r || r.id == null || r.sala !== sala || r.tipo !== 'chat' ||
        typeof r.user_id !== 'string' || typeof r.nickname !== 'string' ||
        typeof r.mensagem !== 'string' || !r.mensagem.length || Array.from(r.mensagem).length > LIMITE ||
        typeof r.created_at !== 'string' || !Number.isFinite(Date.parse(r.created_at))) return null;
    const skin = DL.Avatar && DL.Avatar.lista().some((v) => v.id === r.skin) ? r.skin : 'player';
    return { id: String(r.id), sala, userId: r.user_id, nickname: r.nickname, skin,
      texto: r.mensagem, tipo: 'chat', criadoEm: r.created_at, minha: r.user_id === s.user.id };
  }
  function lembra(m, nova) {
    if (!m || apagadas.has(m.id)) return;
    conhecidas.set(m.id, m);
    if (nova && !entregues.has(m.id)) {
      if (m.minha && R && R.publicarDigitando) R.publicarDigitando(false);
      encerraDigitacao(m.userId);
      entregues.add(m.id); emit('mensagem', m);
    }
    else if (!nova) entregues.add(m.id); // histórico não reaparece em balões via um INSERT atrasado
    limita(conhecidas, 500); limita(entregues, 1000);
  }
  function limita(colecao, max) {
    while (colecao.size > max) colecao.delete(colecao.keys().next().value);
  }
  async function leHistorico(sala, token, s, reconciliar) {
    const anteriores = new Map(conhecidas);
    const { data, error } = await s.client.from('mensagens_sala').select(COLUNAS).eq('sala', sala)
      .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(HISTORICO);
    if (token !== versao) return [];
    if (error) throw new Error('Não foi possível carregar o histórico da sala.');
    const registros = (data || []).slice().reverse().map((r) => msg(r, s, sala)).filter(Boolean);
    const ids = new Set(registros.map((m) => m.id));
    const corte = registros.length ? registros[0].criadoEm : null;
    // Recupera também exclusões perdidas enquanto o socket estava desconectado.
    // Só compara o que já conhecíamos antes do SELECT, preservando INSERTs em voo.
    for (const [id, m] of anteriores) {
      const naJanela = (data || []).length < HISTORICO || (corte && m.criadoEm >= corte);
      if (naJanela && !ids.has(id) && conhecidas.get(id) === m) {
        conhecidas.delete(id); apagadas.add(id); limita(apagadas, 500);
        emit('apagada', { id });
      }
    }
    const avisar = reconciliar && historicoLido;
    for (const m of registros) lembra(m, avisar);
    historicoLido = true;
    return Array.from(conhecidas.values()).sort((a, b) => a.criadoEm.localeCompare(b.criadoEm) || a.id.localeCompare(b.id))
      .slice(-HISTORICO).map((m) => Object.assign({}, m));
  }
  function desliga() {
    const anterior = assinatura; assinatura = null;
    if (anterior) {
      try { Promise.resolve(anterior.client.removeChannel(anterior.canal)).catch(() => {}); } catch (_) { /* offline */ }
    }
  }
  async function assina(sala, token) {
    const s = await sessao();
    if (!s || token !== versao || sala !== atual) return;
    try {
      const canal = s.client.channel('chat-sala-' + Math.random().toString(36).slice(2));
      assinatura = { client: s.client, canal };
      const ativa = () => token === versao && sala === atual && assinatura && assinatura.canal === canal;
      canal.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'mensagens_sala', filter: 'sala=eq.' + sala },
        (p) => { if (ativa()) lembra(msg(p.new, s, sala), true); })
        // Supabase não filtra DELETE por sala; só o id conhecido pode gerar apagada.
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'mensagens_sala' }, (p) => {
          if (!ativa() || !p.old || p.old.id == null) return;
          const id = String(p.old.id);
          apagadas.add(id); limita(apagadas, 500); // evita ressuscitar um SELECT ainda em voo
          if (!conhecidas.has(id)) return;
          conhecidas.delete(id);
          emit('apagada', { id });
        }).subscribe((estado) => {
          if (ativa() && estado === 'SUBSCRIBED') {
            // Fecha a janela entre SELECT e assinatura e recupera as últimas 50 na reconexão.
            leHistorico(sala, token, s, true).catch((e) => console.warn('[ChatSala] histórico:', e));
          }
        });
    } catch (e) { if (token === versao) desliga(); console.warn('[ChatSala] assinatura:', e); }
  }
  function troca(sala) {
    const proxima = salaValida(sala) ? sala : null;
    if (proxima === atual) return;
    for (const id of Array.from(digitacoes.keys())) encerraDigitacao(id);
    versao++;
    desliga();
    atual = proxima;
    conhecidas = new Map(); entregues = new Set(); apagadas = new Set();
    historicoLido = false;
    if (atual) assina(atual, versao);
    emit('sala', { sala: atual });
  }

  DL.ChatSala = {
    LIMITE,
    digitando(valor) {
      if (atual && typeof valor === 'boolean' && R && R.publicarDigitando) R.publicarDigitando(valor);
    },
    sala: () => atual,
    async historico() {
      const sala = atual, token = versao;
      if (!sala) return [];
      const s = await sessao();
      if (!s || token !== versao) return [];
      return leHistorico(sala, token, s, false);
    },
    async enviar(texto) {
      const sala = atual, token = versao;
      if (!sala) return { ok: false, erro: ERROS.sala_invalida };
      if (typeof texto !== 'string') return { ok: false, erro: ERROS.tamanho };
      const t = texto.trim();
      if (!t || Array.from(t).length > LIMITE) return { ok: false, erro: ERROS.tamanho };
      const s = await sessao();
      if (!s) return { ok: false, erro: ERROS.sem_sessao };
      if (token !== versao) return { ok: false, erro: 'A sala mudou. Envie novamente na sala atual.' };
      try {
        const { data, error } = await s.client.rpc('enviar_mensagem_sala', { p_sala: sala, p_texto: t });
        if (error) { console.warn('[ChatSala] envio falhou:', error.code || '', error.message); return falha(); }
        if (!data || !data.ok) return { ok: false, erro: ERROS[data && data.motivo] || 'Mensagem recusada.' };
        const m = msg(data.msg, s, sala);
        if (!m) return falha();
        if (token === versao) lembra(m, true); // RPC e INSERT ao vivo entregam a minha só uma vez
        return { ok: true, msg: m };
      } catch (e) { console.warn('[ChatSala] envio falhou:', e && e.message); return falha(); }
    },
    on(evento, fn) {
      if (!['mensagem', 'sala', 'apagada', 'digitando'].includes(evento) || typeof fn !== 'function') return () => {};
      if (!listeners.has(evento)) listeners.set(evento, new Set());
      listeners.get(evento).add(fn);
      return () => listeners.get(evento).delete(fn);
    },
  };
  if (R) {
    R.on('digitando', recebeDigitacao);
    R.on('saiu', (p) => encerraDigitacao(p.id));
    R.on('sala', (p) => troca(p.sala));
    R.on('entrou', (p) => {
      if (!atual || p.papel === 'polo') return;
      const nickname = String(p.apelido || 'Visitante');
      emit('mensagem', { id: 'sistema:' + (++ordemSistema), sala: atual, userId: p.id, nickname,
        skin: p.skin || 'player', texto: nickname + ' entrou na sala', tipo: 'sistema',
        criadoEm: new Date().toISOString(), minha: !!p.minha });
    });
    troca(R.sala ? R.sala() : null);
  }
})();
