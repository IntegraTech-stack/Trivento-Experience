/* Supabase Presence + Broadcast. Sem sessão, o jogo continua solo.
   Presence/broadcast são dados de clientes, não autorização para ações no banco. */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  const Online = DL.Online || (DL.Online = {});
  const listeners = new Map();
  const MAPAS_ONLINE = new Set(['aeroporto', 'faculdade', 'rua', 'lago', 'datalab', 'quadra-futsal', 'praca']);
  // Salas da faculdade (faculdade-sala1..9, aulas, citologia, coordenação): cada uma vira o próprio canal,
  // então só quem está na mesma sala se vê.
  const mapaOnline = (mapaId) => typeof mapaId === 'string' &&
    (MAPAS_ONLINE.has(mapaId) || /^faculdade-[a-z0-9-]+$/.test(mapaId));
  // O aeroporto é montado no boot, por trás do menu; já pode descobrir a sala.
  const permitido = (mapaId) => mapaOnline(mapaId) &&
    (mapaId === 'aeroporto' || !(DL.Menu && DL.Menu.aberto));
  let generation = 0, channel = null, client = null, userId = null;
  let salaAtual = null;
  let removendo = null;
  let members = new Map(), host = null, timer = null, ready = false;
  let lastPos = null, lastSent = -Infinity;
  let retrack = null;
  let ultimoTrack = null; // JSON da última presence publicada: track idêntico é pulado
  let localDigitando = false, digitandoEnviado = false, ultimoDigitando = -Infinity;
  const digitacoesRecebidas = new Map();
  const INTERVALO_DIGITANDO = 1500;
  const emotesRecebidos = new Map();
  const INTERVALO_EMOTE = 1000;
  let ultimoEmote = -Infinity, emoteEnviado = false;
  const courtRates = new Map();
  function courtPacket(value, sport) {
    if (!ready || !channel || !salaAtual || !salaAtual.endsWith(':praca') ||
        !value || !members.has(value.id) || value.sala !== salaAtual ||
        (value.tipo === 'estado' && value.id !== host)) return null;
    const wire = Online[sport];
    return wire && wire.validarPacote ? wire.validarPacote(value) : null;
  }
  function courtRate(p, direction, sport) {
    const key = direction + ':' + p.id + ':' + sport + ':' + p.tipo, now = Date.now();
    let r = courtRates.get(key);
    if (!r || now - r.t >= 1000) { r = { t: now, n: 0 }; courtRates.set(key, r); }
    const limit = p.tipo === 'pedido' ? 2 : p.tipo === 'estado' ? 25 : 40;
    return ++r.n <= limit;
  }
  const skinValida = (id) => DL.Avatar && DL.Avatar.lista().some((s) => s.id === id) ? id : 'player';
  const idOK = (v) => typeof v === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(v);
  const timeOK = (v) => Number.isSafeInteger(v) && v >= 0;
  const numberOK = (v) => Number.isFinite(v) && Math.abs(v) <= 1000000;
  function emotePayload(p) {
    if (!p || !idOK(p.id) || !timeOK(p.t) || p.t > 8640000000000000 ||
        p.t > Date.now() + 5000 || Date.now() - p.t > 30000) return null;
    const catalogo = DL.Emotes && DL.Emotes.CATALOGO;
    if (p.emote !== null && (typeof p.emote !== 'string' || !Array.isArray(catalogo) ||
        !catalogo.some((e) => e.id === p.emote))) return null;
    return { id: p.id, emote: p.emote, t: p.t };
  }
  function limparEmote(id) {
    emotesRecebidos.delete(id);
    if (id !== userId && DL.Emotes) DL.Emotes.cancelar(id);
  }
  function chatPayload(p) {
    if (!p || typeof p.id !== 'string' || !/^([a-zA-Z0-9_-]{1,128}):[a-zA-Z0-9_-]{8,128}$/.test(p.id) ||
        typeof p.texto !== 'string' || !p.texto.trim() || Array.from(p.texto).length > 150 ||
        !timeOK(p.t) || p.t > 8640000000000000) return null;
    return { id: p.id, texto: p.texto, t: p.t };
  }
  // (avatar online) o visual personalizado viaja como dados, nunca como sprite: só chaves do editor,
  // e cada valor tem de sobreviver intacto ao sanitizar; qualquer desvio descarta o av inteiro (fica a skin).
  function avatarPayload(av, skin) {
    const E = DL.AvatarEditor;
    if (!av || typeof av !== 'object' || Array.isArray(av) || !E || !Array.isArray(E.CHAVES) ||
        typeof E.sanitizar !== 'function') return null;
    const keys = Object.keys(av);
    // limite barato antes do sanitizar: payload inteiro <= 2 KB e nenhum texto acima de 32 caracteres
    let tamanho;
    try { tamanho = JSON.stringify(av).length; } catch (_) { return null; }
    if (!(tamanho <= 2048) || keys.some((k) => typeof av[k] === 'string' && av[k].length > 32)) return null;
    if (!keys.length || keys.length > E.CHAVES.length || keys.some((k) => !E.CHAVES.includes(k))) return null;
    let look;
    try { look = E.sanitizar(av, DL.Avatar && DL.Avatar.look ? DL.Avatar.look(skin) : undefined); } catch (_) { return null; }
    for (const k of keys) {
      const v = av[k];
      if (typeof v === 'string' ? look[k] !== v.toLowerCase() : look[k] !== v) return null;
    }
    return look;
  }
  // o próprio visual personalizado da skin atual, compacto (só as chaves do editor); sem custom -> null
  function meuAvatar(skin) {
    const E = DL.AvatarEditor;
    if (!E || !Array.isArray(E.CHAVES) || typeof E.temCustom !== 'function' || !E.temCustom(skin) || !DL.Avatar) return null;
    const look = E.obterLook(skin, DL.Avatar.look(skin)), av = {};
    for (const k of E.CHAVES) if (look[k] !== undefined) av[k] = look[k];
    return avatarPayload(av, skin) ? av : null;
  }
  function presence(id, p) {
    if (!idOK(id) || !p || typeof p.apelido !== 'string' || p.look !== 'player' ||
        !['jogador', 'polo'].includes(p.papel) || !timeOK(p.desde) ||
        (p.visivel !== undefined && typeof p.visivel !== 'boolean')) return null;
    const tag = DL.Academico ? DL.Academico.normalizar(p) : { curso: null, periodo: null };
    // a atlética (clã) e se está com a camisa: só ids do catálogo local (atleticas.js)
    const clube = DL.Atleticas ? DL.Atleticas.normalizar(p) : { atletica: null, camisa: false };
    const skin = skinValida(p.skin);
    return { id, apelido: p.apelido.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 18) || 'Visitante',
      look: 'player', skin, av: p.av === undefined ? null : avatarPayload(p.av, skin),
      papel: p.papel, desde: p.desde, visivel: p.visivel !== false, ...tag, ...clube };
  }
  const POSES_POS = new Set(['sitR', 'sitA', 'sitB']);
  function position(p) {
    if (!p || !idOK(p.id) || !numberOK(p.x) || !numberOK(p.y) ||
        !['up', 'down', 'left', 'right'].includes(p.dir) || typeof p.moving !== 'boolean' || !timeOK(p.t)) return null;
    const z = Number.isFinite(p.z) && p.z >= 0 && p.z <= 48 ? Math.round(p.z * 2) / 2 : 0;
    const naPraca = !!(salaAtual && salaAtual.endsWith(':praca'));
    // (academia) id do aparelho em que está treinando: só ids do catálogo local (praca-academia.js)
    const A = DL.PracaAcademia;
    const ac = naPraca && A && typeof A.remoto === 'function' && A.remoto(p.ac) ? p.ac : null;
    const pose = POSES_POS.has(p.pose) || (ac && A.poseValida(ac, p.pose)) ? p.pose : null;
    return { id: p.id, x: p.x, y: p.y, z, pose, dir: p.dir, moving: p.moving, t: p.t,
      sk: naPraca ? skatePayload(p.sk) : null, ac };
  }
  // Dados cosméticos: nunca aceitar sprites, poses arbitrárias ou referências da rede.
  // Pacotes antigos sem sk continuam válidos, e um sk inválido só remove o acessório.
  function skatePayload(sk) {
    if (!sk || !['skate', 'carrega'].includes(sk.m) ||
        !Number.isFinite(sk.z) || sk.z < 0 || sk.z > 128 ||
        !['x', 'y'].includes(sk.eixo) || typeof sk.flip !== 'boolean' ||
        ![null, 'wave', 'reach', 'sitB'].includes(sk.pose)) return null;
    return { m: sk.m, z: Math.round(sk.z * 2) / 2, eixo: sk.eixo, flip: sk.flip, pose: sk.pose };
  }
  const mesmoSkate = (a, b) => a === b || !!(a && b &&
    ['m', 'z', 'eixo', 'flip', 'pose'].every((k) => a[k] === b[k]));
  function emit(event, value) {
    for (const fn of listeners.get(event) || []) {
      try { fn(value); } catch (e) { console.warn('[Realtime] listener:', e); }
    }
  }
  function elect() {
    const sorted = Array.from(members.values()).sort((a, b) =>
      Number(b.visivel) - Number(a.visivel) || Number(b.papel === 'polo') - Number(a.papel === 'polo') || a.desde - b.desde || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const next = sorted.length ? sorted[0].id : null;
    if (next !== host) { host = next; emit('autoridade', host); }
  }
  function sync(c) {
    const next = new Map();
    for (const [id, entries] of Object.entries(c.presenceState())) {
      if (!Array.isArray(entries)) continue;
      // Várias abas da mesma conta contam como um jogador; a entrada mais antiga permanece.
      const valid = entries.map((p) => presence(id, p)).filter(Boolean).sort((a, b) => a.desde - b.desde);
      if (valid.length) next.set(id, valid[0]);
    }
    const previous = members;
    members = next;
    elect();
    for (const [id, p] of previous) if (!next.has(id)) {
      for (const key of courtRates.keys()) if (key.split(':')[1] === id) courtRates.delete(key);
      digitacoesRecebidas.delete(id);
      limparEmote(id);
      emit('saiu', Object.assign({}, p));
    }
    for (const [id, p] of next) if (!previous.has(id)) emit('entrou', Object.assign({}, p, { minha: id === userId }));
    for (const [id, p] of next) {
      const old = previous.get(id);
      if (old && (old.skin !== p.skin || old.apelido !== p.apelido || old.curso !== p.curso || old.periodo !== p.periodo ||
          old.atletica !== p.atletica || old.camisa !== p.camisa ||
          JSON.stringify(old.av) !== JSON.stringify(p.av))) emit('atualizou', Object.assign({}, p, { minha: id === userId }));
    }
  }
  function send(event, payload) {
    if (!channel || !ready) return;
    try { Promise.resolve(channel.send({ type: 'broadcast', event, payload })).catch(() => {}); } catch (_) { /* offline */ }
  }
  function publicarDigitando(valor) {
    if (typeof valor !== 'boolean' || !channel || !userId) return;
    if (localDigitando !== valor) {
      localDigitando = valor;
      emit('digitando', { userId, digitando: valor, minha: true });
    }
    if (!ready) return;
    const agora = Date.now();
    if (valor && agora - ultimoDigitando >= INTERVALO_DIGITANDO) {
      send('digitando', { userId, digitando: true });
      ultimoDigitando = agora; digitandoEnviado = true;
    } else if (!valor && digitandoEnviado) {
      // Parar é imediato; alternar true/false não contorna o limite dos true.
      send('digitando', { userId, digitando: false }); digitandoEnviado = false;
    }
  }
  function sair() {
    courtRates.clear();
    publicarDigitando(false); // best-effort no canal antigo, antes de removê-lo
    localDigitando = digitandoEnviado = false; ultimoDigitando = -Infinity;
    digitacoesRecebidas.clear();
    for (const id of emotesRecebidos.keys()) limparEmote(id);
    ultimoEmote = -Infinity; emoteEnviado = false;
    generation++;
    clearInterval(timer); timer = null;
    const old = channel, oldClient = client;
    channel = client = null; retrack = null; ultimoTrack = null; ready = false; lastPos = null; lastSent = -Infinity;
    if (salaAtual !== null) { salaAtual = null; emit('sala', { sala: null }); }
    const previous = members; members = new Map(); elect();
    for (const p of previous.values()) emit('saiu', Object.assign({}, p));
    userId = null;
    if (old && oldClient) {
      try {
        const desmonta = () => { if (typeof old.teardown === 'function') old.teardown(); };
        const tarefa = Promise.resolve(oldClient.removeChannel(old))
          .then((status) => { if (status !== 'ok') desmonta(); }).catch(desmonta).catch(() => {});
        const espera = removendo ? Promise.all([removendo, tarefa]) : tarefa;
        removendo = espera;
        espera.then(() => { if (removendo === espera) removendo = null; });
      } catch (_) { /* offline */ }
    }
  }
  async function entrar(mapaId) {
    sair();
    const token = generation;
    if (!permitido(mapaId)) return;
    try {
      let s = DL.Supa && await DL.Supa.pronto;
      if (DL.Academico) await DL.Academico.pronto;
      if (s && s.client.auth && s.client.auth.getSession) {
        const { data, error } = await s.client.auth.getSession();
        s = !error && data && data.session && data.session.user ? { client: s.client, user: data.session.user } : null;
      }
      if (token !== generation || !permitido(mapaId) || !s || !s.client || !s.user || !idOK(s.user.id)) return;
      let polo = null;
      try { if (Online.PingCheck) polo = await Online.PingCheck.escolherPolo(); } catch (_) { /* global */ }
      // supabase-js reutiliza canais pelo tópico enquanto removeChannel está em voo.
      // Esperar evita reusar uma assinatura antiga em aeroporto -> rua -> aeroporto.
      if (removendo) await removendo;
      if (token !== generation || !permitido(mapaId)) return;
      const sala = polo && typeof polo.polo === 'string' && polo.polo.length <= 128 &&
        polo.polo.trim() && !/[:\u0000-\u001f\u007f]/.test(polo.polo) ? polo.polo.trim() : 'global';
      client = s.client; userId = s.user.id;
      const desde = Date.now();
      const c = channel = client.channel('venti:' + sala + ':' + mapaId,
        { config: { presence: { key: userId }, broadcast: { self: false } } });
      salaAtual = sala + ':' + mapaId;
      emit('sala', { sala: salaAtual });
      const active = () => token === generation && channel === c;
      retrack = () => {
        if (!active() || !ready) return;
        const perfil = DL.Perfil && DL.Perfil.atual();
        const tag = DL.Academico ? DL.Academico.atual() : {};
        const clube = DL.Atleticas ? DL.Atleticas.atual() : {};
        const skin = skinValida(DL.Avatar && DL.Avatar.atual()), av = meuAvatar(skin);
        const p = presence(userId, { apelido: perfil && perfil.apelido || 'Visitante', look: 'player',
          skin, av: av || undefined, papel: 'jogador', desde,
          visivel: typeof document === 'undefined' || document.visibilityState === 'visible', ...tag, atletica: clube.atletica, camisa: clube.camisa });
        const pacote = { apelido: p.apelido, look: p.look, skin: p.skin, papel: p.papel, desde, visivel: p.visivel, curso: p.curso, periodo: p.periodo, atletica: p.atletica, camisa: p.camisa, ...(av && p.av ? { av } : {}) };
        // salvar no editor re-publica e o USER_UPDATED do Auth (avatar.js carregar -> aplicar) re-publicaria igual
        const json = JSON.stringify(pacote);
        if (json === ultimoTrack) return;
        ultimoTrack = json;
        try { Promise.resolve(c.track(pacote)).catch(() => {}); } catch (_) { /* offline */ }
      };
      for (const event of ['sync', 'join', 'leave']) c.on('presence', { event }, () => { if (active()) sync(c); });
      c.on('broadcast', { event: 'pos' }, ({ payload }) => {
        if (!active()) return;
        const p = position(payload);
        if (p && p.id !== userId && members.has(p.id)) emit('pos', p);
      });
      c.on('broadcast', { event: 'digitando' }, (pacote) => {
        if (!active() || !ready) return;
        const p = pacote && pacote.payload;
        if (!p || !idOK(p.userId) || typeof p.digitando !== 'boolean' ||
            p.userId === userId || !members.has(p.userId)) return;
        const anterior = digitacoesRecebidas.get(p.userId);
        const agora = Date.now();
        if (p.digitando && anterior && agora - anterior.ultimo < INTERVALO_DIGITANDO) return;
        if (!p.digitando && (!anterior || !anterior.digitando)) return;
        digitacoesRecebidas.set(p.userId, { digitando: p.digitando,
          ultimo: p.digitando ? agora : anterior.ultimo });
        emit('digitando', { userId: p.userId, digitando: p.digitando, minha: false });
      });
      c.on('broadcast', { event: 'player_emote' }, (pacote) => {
        if (!active() || !ready) return;
        const p = emotePayload(pacote && pacote.payload);
        if (!p || p.id === userId || !members.has(p.id) || !DL.Emotes ||
            typeof DL.Emotes.receber !== 'function') return;
        const anterior = emotesRecebidos.get(p.id), agora = Date.now();
        if (anterior && (p.t < anterior.t || (p.t === anterior.t && p.emote !== null))) return;
        // Cancelamento é imediato, mas não reinicia o cooldown dos disparos.
        if (p.emote === null) {
          if (!anterior || !anterior.ativo) return;
        } else if (anterior && agora - anterior.ultimo < INTERVALO_EMOTE) return;
        if (!DL.Emotes.receber(p.id, p.emote, p.t)) return;
        emotesRecebidos.set(p.id, { t: p.t, ativo: p.emote !== null,
          ultimo: p.emote === null ? anterior.ultimo : agora });
        emit('player_emote', p);
      });
      c.on('broadcast', { event: 'chat_mensagem' }, (pacote) => {
        if (!active() || !ready) return;
        const p = chatPayload(pacote && pacote.payload);
        if (!p) return;
        const autor = p.id.split(':')[0];
        if (autor === userId || !members.has(autor)) return;
        // Sem sender autenticado no SDK: só o membro indicado pelo id é usado.
        emit('chat_mensagem', { ...p, userId: autor, sala: salaAtual });
      });
      for (const [event, sport] of [['streetball', 'Streetball'], ['quadra_volei', 'QuadraVolei'], ['quadra_futebol', 'QuadraFutebol']]) {
        c.on('broadcast', { event }, (pacote) => {
          if (!active()) return;
          const p = courtPacket(pacote && pacote.payload, sport);
          if (!p || p.id === userId || !courtRate(p, 'rx', sport)) return;
          emit(event, p);
        });
      }
      c.on('broadcast', { event: 'estado' }, ({ payload: p }) => {
        if (!active() || !p || p.id !== host || !timeOK(p.t) || !Array.isArray(p.jogadores) ||
            p.jogadores.length > 1000 || !p.jogadores.every((id) => idOK(id) && members.has(id))) return;
        emit('estado', { jogadores: p.jogadores.slice(), t: p.t });
      });
      c.subscribe((status) => {
        if (!active()) return;
        if (status === 'CLOSED') { sair(); return; }
        ready = status === 'SUBSCRIBED';
        emit('conexao', { pronta: ready });
        if (ready) {
          ultimoTrack = null; // (re)inscrição: o servidor não tem nossa presence, publica de novo
          retrack();
          lastPos = null; lastSent = -Infinity;
          ultimoDigitando = -Infinity; digitandoEnviado = false;
          if (localDigitando) publicarDigitando(true);
        }
      });
      timer = setInterval(() => {
        if (active() && ready && host === userId) {
          const p = { jogadores: Array.from(members.keys()).sort(), t: Date.now() };
          send('estado', Object.assign({ id: userId }, p)); emit('estado', p);
        }
      }, 2000);
    } catch (_) { if (token === generation) sair(); }
  }
  Online.Realtime = {
    entrar, sair, permitido,
    publicarDigitando,
    publicarStreetball(value) {
      const p = courtPacket(value, 'Streetball');
      if (!p || p.id !== userId || !courtRate(p, 'tx', 'Streetball')) return false;
      send('streetball', p); return true;
    },
    publicarQuadraVolei(value) {
      const p = courtPacket(value, 'QuadraVolei');
      if (!p || p.id !== userId || !courtRate(p, 'tx', 'QuadraVolei')) return false;
      send('quadra_volei', p); return true;
    },
    publicarQuadraFutebol(value) {
      const p = courtPacket(value, 'QuadraFutebol');
      if (!p || p.id !== userId || !courtRate(p, 'tx', 'QuadraFutebol')) return false;
      send('quadra_futebol', p); return true;
    },
    publicarEmote(emote, t = Date.now()) {
      const p = emotePayload({ id: userId, emote, t }), agora = Date.now();
      if (!p || !ready || !channel) return false;
      if (emote === null) {
        if (!emoteEnviado) return false;
        emoteEnviado = false;
      } else {
        if (agora - ultimoEmote < INTERVALO_EMOTE) return false;
        ultimoEmote = agora; emoteEnviado = true;
      }
      send('player_emote', p); return true;
    },
    async publicarChat(payload) {
      const p = chatPayload(payload), c = channel, token = generation;
      if (!p || !ready || !c || !members.has(userId) || p.id.split(':')[0] !== userId) return false;
      const status = await c.send({ type: 'broadcast', event: 'chat_mensagem', payload: p });
      return token === generation && channel === c && status === 'ok';
    },
    sala: () => salaAtual, // sem o prefixo de transporte "venti:"
    conectado: () => ready,
    atualizarAvatar() { if (retrack) retrack(); },
    souAutoridade: () => !!userId && host === userId,
    autoridade: () => host,
    jogadores: () => Array.from(members.values(), (p) => Object.assign({}, p, { minha: p.id === userId })),
    on(event, fn) {
      if (typeof fn !== 'function') return () => {};
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(fn);
      return () => listeners.get(event).delete(fn);
    },
    publicarPosicao(actor) {
      if (!ready || !actor || actor.hidden || (DL.Menu && DL.Menu.aberto)) return;
      const sk = salaAtual && salaAtual.endsWith(':praca') && DL.PracaSkate && typeof DL.PracaSkate.publico === 'function'
        ? DL.PracaSkate.publico() : null;
      const ac = DL.PracaAcademia && typeof DL.PracaAcademia.publico === 'function' ? DL.PracaAcademia.publico() : null;
      const now = Date.now(), p = position({ id: userId, x: actor.x, y: actor.y, z: actor.z || 0, pose: actor.pose || null, dir: actor.dir, moving: actor.moving, t: now, sk, ac });
      if (!p || now - lastSent < 100) return;
      const changed = !lastPos || ['x', 'y', 'z', 'pose', 'dir', 'moving', 'ac'].some((k) => lastPos[k] !== p[k]) || !mesmoSkate(lastPos.sk, p.sk);
      if (!changed && now - lastSent < 2000) return;
      send('pos', p); lastPos = p; lastSent = now;
    },
  };
  window.addEventListener('pagehide', sair);
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', () => { if (retrack) retrack(); });
  }
  if (DL.Supa) Promise.resolve(DL.Supa.pronto).then((s) => {
    if (!s || !s.client.auth || !s.client.auth.onAuthStateChange) return;
    let conta = s.user && s.user.id;
    s.client.auth.onAuthStateChange((_evento, sessao) => {
      const id = sessao && sessao.user && sessao.user.id;
      if (id !== conta) { conta = id; sair(); }
    });
  }).catch(() => {});
})();
