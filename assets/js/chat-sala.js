/* Chat efêmero: só Broadcast no canal da sala. Nada no banco/localStorage.
   O prefixo userId:nonce do id aponta para o membro do Presence; Broadcast
   não oferece prova autenticada do remetente (ver docs/supabase.md). */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {}), R = DL.Online && DL.Online.Realtime;
  const LIMITE = 150, listeners = new Map(), digitacoes = new Map();
  // Mesma lista inicial da migration 20261206000000_chat_global.sql.
  const PALAVRAS = ['porra', 'caralho', 'buceta', 'puta', 'puto', 'fdp', 'vsf', 'pqp', 'cuzao', 'arrombado',
    'viado', 'retardado', 'vagabunda', 'foder', 'fodase', 'foda-se', 'desgracado', 'merda', 'xoxota', 'punheta'];
  const ERROS = {
    sem_sessao: 'Sem conexão com o servidor do chat.', sem_perfil: 'Faça seu cadastro para conversar na sala.',
    sala_invalida: 'Entre em um mapa online para conversar.', tamanho: 'A mensagem precisa ter de 1 a 150 caracteres.',
    rapido: 'Calma! Espere alguns segundos antes de mandar outra mensagem.',
    bloqueada: 'Essa mensagem tem palavras não permitidas no chat.',
  };
  let atual = null, versao = 0, mensagens = [], ids = new Set(), ritmos = new Map(), offs = [], sistema = 0;
  const salaValida = (v) => typeof v === 'string' &&
    /^[^:\u0000-\u001f\u007f]{1,128}:(aeroporto|faculdade|rua|lago|datalab|praca)$/.test(v);
  function emit(evento, dado) {
    for (const fn of listeners.get(evento) || []) {
      try { fn({ ...dado }); } catch (e) { console.warn('[ChatSala] listener:', e); }
    }
  }
  function encerraDigitacao(userId) {
    const estado = digitacoes.get(userId); if (!estado) return;
    clearTimeout(estado.timer); digitacoes.delete(userId);
    emit('digitando', { userId, digitando: false, minha: estado.minha });
  }
  function recebeDigitacao(p) {
    if (!atual || !p || typeof p.userId !== 'string' || typeof p.digitando !== 'boolean' || typeof p.minha !== 'boolean') return;
    if (!p.digitando) { encerraDigitacao(p.userId); return; }
    const anterior = digitacoes.get(p.userId); if (anterior) clearTimeout(anterior.timer);
    const estado = { minha: p.minha, timer: null }; digitacoes.set(p.userId, estado);
    if (!p.minha) estado.timer = setTimeout(() => {
      if (digitacoes.get(p.userId) === estado) encerraDigitacao(p.userId);
    }, 4000);
    if (!anterior) emit('digitando', { userId: p.userId, digitando: true, minha: p.minha });
  }
  function normaliza(texto) {
    return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[@4310$]/g, (c) => ({ '@': 'a', '4': 'a', '3': 'e', '1': 'i', '0': 'o', '$': 's' })[c])
      .replace(/([a-z])\1+/g, '$1');
  }
  const proibidas = PALAVRAS.map((p) => new RegExp('(^|[^a-z0-9])' + normaliza(p).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9])'));
  function textoValido(v) {
    if (typeof v !== 'string' || Array.from(v).length > LIMITE) return null;
    const t = v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
    return t || null;
  }
  function bloqueada(t) { const n = normaliza(t); return proibidas.some((r) => r.test(n)); }
  function reserva(userId) {
    const agora = Date.now(), tempos = (ritmos.get(userId) || []).filter((t) => agora - t < 60000);
    if (tempos.length >= 15 || (tempos.length && agora - tempos[tempos.length - 1] < 2000)) return false;
    tempos.push(agora); ritmos.set(userId, tempos); return true;
  }
  function guarda(m) {
    if (ids.has(m.id)) return;
    ids.add(m.id); mensagens.push(m); if (mensagens.length > 50) mensagens.shift();
    if (m.tipo === 'chat') {
      if (m.minha && R && R.publicarDigitando) R.publicarDigitando(false);
      encerraDigitacao(m.userId);
    }
    emit('mensagem', m);
  }
  function membro(id) { return R && R.jogadores().find((p) => p.id === id); }
  function mensagem(p, pessoa, minha) {
    return { id: p.id, sala: atual, userId: pessoa.id, nickname: pessoa.apelido, skin: pessoa.skin || 'player',
      ...(DL.Academico ? DL.Academico.normalizar(pessoa) : {}),
      texto: p.texto, tipo: 'chat', criadoEm: new Date(p.t).toISOString(), minha };
  }
  function recebe(p) {
    if (!atual || !p || p.sala !== atual || typeof p.id !== 'string' || ids.has(p.id)) return;
    const pessoa = membro(p.userId), texto = textoValido(p.texto);
    if (!pessoa || pessoa.minha || !texto || bloqueada(texto) || !Number.isSafeInteger(p.t) || p.t < 0 || p.t > 8640000000000000) return;
    if (!reserva(pessoa.id)) return;
    guarda(mensagem({ ...p, texto }, pessoa, false));
  }
  function troca(sala) {
    const proxima = salaValida(sala) ? sala : null;
    if (proxima === atual) return;
    for (const off of offs) off(); offs = [];
    for (const id of Array.from(digitacoes.keys())) encerraDigitacao(id);
    versao++; atual = proxima; mensagens = []; ids = new Set(); ritmos = new Map();
    if (atual && R) {
      offs.push(R.on('chat_mensagem', recebe), R.on('digitando', recebeDigitacao),
        R.on('saiu', (p) => encerraDigitacao(p.id)), R.on('entrou', (p) => {
          if (p.papel === 'polo') return;
          const nickname = String(p.apelido || 'Visitante');
          guarda({ id: 'sistema:' + (++sistema), sala: atual, userId: p.id, nickname, skin: p.skin || 'player',
            texto: nickname + ' entrou na sala', tipo: 'sistema', criadoEm: new Date().toISOString(), minha: !!p.minha });
        }));
    }
    emit('sala', { sala: atual });
  }
  async function sessao() {
    try {
      const s = DL.Supa && await DL.Supa.pronto; if (!s || !s.client || !s.user) return null;
      if (!s.client.auth || !s.client.auth.getSession) return s;
      const { data, error } = await s.client.auth.getSession();
      return !error && data && data.session && data.session.user ? { client: s.client, user: data.session.user } : null;
    } catch (_) { return null; }
  }
  DL.ChatSala = {
    LIMITE, sala: () => atual,
    historico: () => Promise.resolve(mensagens.map((m) => ({ ...m }))),
    digitando(valor) { if (atual && typeof valor === 'boolean' && R && R.publicarDigitando) R.publicarDigitando(valor); },
    async enviar(texto) {
      const sala = atual, token = versao;
      const erro = (motivo) => ({ ok: false, motivo, erro: ERROS[motivo] });
      if (!sala) return erro('sala_invalida');
      const t = textoValido(texto); if (!t) return erro('tamanho'); if (bloqueada(t)) return erro('bloqueada');
      const s = await sessao(); if (!s) return erro('sem_sessao');
      if (token !== versao) return erro('sala_invalida');
      const perfil = DL.Perfil && DL.Perfil.atual();
      if (!perfil || perfil.id !== s.user.id) return erro('sem_perfil');
      const eu = membro(s.user.id);
      if (!eu || !eu.minha || !R.publicarChat) return erro('sem_sessao');
      if (!reserva(eu.id)) return erro('rapido');
      const nonce = window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID() : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
      const p = { id: eu.id + ':' + nonce, texto: t, t: Date.now() };
      try {
        const ok = await R.publicarChat(p);
        if (token !== versao) return erro('sala_invalida');
        if (!ok) return erro('sem_sessao');
        const m = mensagem(p, eu, true); guarda(m); return { ok: true, msg: { ...m } };
      } catch (e) {
        console.warn('[ChatSala] envio falhou:', e && e.message);
        return { ok: false, erro: 'Não foi possível enviar agora. Tente de novo.' };
      }
    },
    on(evento, fn) {
      if (!['mensagem', 'sala', 'digitando'].includes(evento) || typeof fn !== 'function') return () => {};
      if (!listeners.has(evento)) listeners.set(evento, new Set()); listeners.get(evento).add(fn);
      return () => listeners.get(evento).delete(fn);
    },
  };
  if (R) { R.on('sala', (p) => troca(p.sala)); troca(R.sala()); }
  window.addEventListener('pagehide', () => troca(null));
})();
