/* Trivento Room — "linha telefônica" do jogo (DL.Fone).

   Um canal de presença do Supabase para o jogo inteiro (venti:fone): cada jogador COM CADASTRO aparece
   online com apelido, personagem e estado ('livre' | 'chamada'). Pelo mesmo canal vão os avisos da
   ligação (chamar / resposta / cancelar), endereçados a um jogador.

   Os avisos de broadcast não são autenticados pelo Supabase: só servem para tocar o celular. A ligação
   em si é direta entre os dois aparelhos (DL.Ponte); quem atende confere quem abriu a sala.

     DL.Fone.on(evento, fn)  'online' (lista mudou) | 'conexao' (bool) | 'chamada' {id, de, apelido, skin, codigo}
                             'resposta' {id, de, r: 'atender'|'recusar'|'ocupado'} | 'cancelada' {id, de, perdida}
                             'atendidaAqui' {id} (outra aba sua atendeu/recusou)
     DL.Fone.online()        → [{ id, apelido, skin, estado }] sem você
     DL.Fone.membros()       → todos (inclusive você) com { mapa, polo, st, hb, curso, periodo, atletica } quando
                               o cliente os envia (campos opcionais: clientes antigos continuam válidos). Base do
                               DL.Online.Lobby (Jogadores Online).
   Anti-fantasma: além do timeout do próprio Presence, cada cliente re-publica um contador (hb) a cada
   25s; quem manda hb e passa 75s sem um novo (medido pela hora local de RECEBIMENTO, não pelo relógio
   do outro) sai da lista.
     DL.Fone.pessoa(id)      → presença de alguém ou null
     DL.Fone.eu()            → seu id (ou null)
     DL.Fone.conectado()     → bool
     DL.Fone.chamar(para, codigo) → id da chamada (ou null)
     DL.Fone.responder(id, para, r) / DL.Fone.cancelar(id, para, perdida)
     DL.Fone.estado(valor)   'livre' | 'chamada'
     DL.Fone.contatos.listar() / adicionar(p) / remover(id) / tem(id)
     DL.Fone.perdidas.listar() / adicionar(p) / limpar() */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  const TOPICO = 'venti:fone';
  const K_CONTATOS = 'trivento-room-contatos-v1';
  const K_PERDIDAS = 'trivento-room-perdidas-v1';
  const idOK = (v) => typeof v === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(v);
  const chamadaOK = (v) => typeof v === 'string' && /^[a-f0-9]{16}$/.test(v);
  const codigoOK = (v) => typeof v === 'string' && /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/.test(v);
  const limpaNome = (s) => String(s || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 18) || 'Jogador';
  const skinOK = (id) => DL.Avatar && DL.Avatar.lista().some((s) => s.id === id) ? id : 'player';

  const ouvintes = new Map();
  function emit(ev, v) {
    for (const fn of ouvintes.get(ev) || []) { try { fn(v); } catch (e) { console.warn('[Fone]', e); } }
  }

  let canal = null, cliente = null, meuId = null, pronto = false, conectando = false;
  let membros = new Map(), meuEstado = 'livre', desde = Date.now();
  // presença enriquecida (Jogadores Online): heartbeat e onde cada um está
  const HB_MS = 25000, EXPIRA_MS = 75000;
  let meuHb = 0, ultimoHb = 0, ultimoLocal = '';
  const vistos = new Map(); // 'id|aba' -> { hb, t } (t = hora local em que o hb daquela aba mudou)
  const mapaOK = (v) => typeof v === 'string' && /^[a-z0-9-]{1,48}$/.test(v) ? v : null;
  const poloOK = (v) => typeof v === 'string' && v.length <= 40 && v.trim() && !/[:\u0000-\u001f\u007f]/.test(v) ? v.trim() : null;
  const stOK = (v) => ['jogando', 'ausente', 'menu'].includes(v) ? v : null;
  const hbOK = (v) => Number.isSafeInteger(v) && v >= 0 ? v : null;

  function perfil() { return DL.Perfil && DL.Perfil.atual ? DL.Perfil.atual() : null; }

  function presenca(id, p) {
    if (!idOK(id) || !p || typeof p.apelido !== 'string' || !['livre', 'chamada'].includes(p.estado)) return null;
    const tag = DL.Academico && DL.Academico.normalizar ? DL.Academico.normalizar(p) : { curso: null, periodo: null };
    const clube = DL.Atleticas && DL.Atleticas.normalizar ? DL.Atleticas.normalizar(p) : { atletica: null };
    return { id, apelido: limpaNome(p.apelido), skin: skinOK(p.skin), estado: p.estado, desde: Number(p.desde) || 0,
      mapa: mapaOK(p.mapa), polo: poloOK(p.polo), st: stOK(p.st), hb: hbOK(p.hb),
      ref: typeof p.presence_ref === 'string' && p.presence_ref.length <= 64 ? p.presence_ref : null,
      curso: tag.curso || null, periodo: tag.periodo || null, atletica: clube.atletica || null };
  }
  // Heartbeat por ABA (presence_ref): uma aba congelada com hb alto não esconde a aba nova que pulsa,
  // e as abas mortas saem antes de escolher onde a pessoa está.
  const chaveAba = (id, v, i) => id + '|' + (v.ref || 'd' + v.desde + ':' + i);
  function abaViva(id, v, i, agora, usadas) {
    const k = chaveAba(id, v, i);
    usadas.add(k);
    if (id === meuId || v.hb === null) return true; // você mesmo; clientes antigos dependem do timeout do Presence
    const visto = vistos.get(k);
    if (!visto || visto.hb !== v.hb) { vistos.set(k, { hb: v.hb, t: agora }); return true; }
    if (agora - visto.t <= EXPIRA_MS) return true;
    visto.morta = true; // já excluída: o podar não precisa re-sincronizar por ela de novo
    return false;
  }
  function sync() {
    if (!canal) return;
    const novo = new Map(), agora = Date.now(), usadas = new Set();
    for (const [id, lista] of Object.entries(canal.presenceState())) {
      if (!Array.isArray(lista)) continue;
      const validas = lista.map((p) => presenca(id, p))
        .map((v, i) => v && abaViva(id, v, i, agora, usadas) ? v : null).filter(Boolean);
      if (!validas.length) continue; // todas as abas fantasmas (ou inválidas)
      const p = Object.assign({}, validas.slice().sort((a, b) => a.desde - b.desde)[0]);
      // várias abas da mesma conta: se alguma está em chamada, a pessoa está ocupada
      if (validas.some((v) => v.estado === 'chamada')) p.estado = 'chamada';
      // a aba ativa (visível/jogando) decide onde a pessoa está; senão a mais recente
      const ativa = validas.find((v) => v.st === 'jogando') || validas.slice().sort((a, b) => b.desde - a.desde)[0];
      p.mapa = ativa.mapa; p.polo = ativa.polo; p.st = ativa.st;
      const hbs = validas.map((v) => v.hb).filter((v) => v !== null);
      p.hb = hbs.length ? Math.max(...hbs) : null;
      delete p.ref;
      novo.set(id, p);
    }
    for (const k of vistos.keys()) if (!usadas.has(k)) vistos.delete(k);
    membros = novo;
    for (const p of membros.values()) contatos.atualizar(p);
    emit('online', online());
  }
  // re-sincroniza só quando alguma aba ainda contada como viva venceu o prazo
  function podar() {
    if (!canal) return;
    const agora = Date.now();
    for (const v of vistos.values()) if (!v.morta && agora - v.t > EXPIRA_MS) { sync(); return; }
  }
  function local() {
    const g = DL.game, R = DL.Online && DL.Online.Realtime;
    const sala = R && R.sala ? R.sala() : null;
    const menu = !!(DL.Menu && DL.Menu.aberto);
    const oculto = typeof document !== 'undefined' && document.visibilityState === 'hidden';
    return { mapa: mapaOK(g && g.map && g.map.id) || undefined,
      polo: (typeof sala === 'string' && poloOK(sala.split(':')[0])) || undefined,
      st: oculto ? 'ausente' : menu ? 'menu' : 'jogando' };
  }
  function rastrear() {
    if (!canal || !pronto) return;
    const pf = perfil(), onde = local();
    const tag = DL.Academico && DL.Academico.atual ? DL.Academico.atual() : {};
    const clube = DL.Atleticas && DL.Atleticas.atual ? DL.Atleticas.atual() : {};
    ultimoLocal = JSON.stringify(onde); ultimoHb = Date.now();
    try {
      Promise.resolve(canal.track({ apelido: limpaNome(pf && pf.apelido), skin: DL.Avatar ? DL.Avatar.atual() : 'player',
        estado: meuEstado, desde, ...onde, hb: ++meuHb,
        curso: tag.curso || undefined, periodo: tag.periodo || undefined, atletica: clube.atletica || undefined })).catch(() => {});
    } catch (e) { /* offline */ }
  }
  // heartbeat + mudança de mapa/status: re-publica só quando precisa
  function pulso() {
    if (!canal || !pronto) return;
    if (Date.now() - ultimoHb >= HB_MS || JSON.stringify(local()) !== ultimoLocal) rastrear();
    podar();
  }
  function enviar(payload) {
    if (!canal || !pronto) return false;
    try { Promise.resolve(canal.send({ type: 'broadcast', event: 'fone', payload })).catch(() => {}); return true; }
    catch (e) { return false; }
  }
  function receber(p) {
    if (!p || p.para !== meuId || !idOK(p.de) || !chamadaOK(p.id)) {
      // outra aba da MESMA conta respondeu: para de tocar aqui também
      if (p && p.de === meuId && p.tipo === 'resposta' && chamadaOK(p.id)) emit('atendidaAqui', { id: p.id });
      return;
    }
    const t = Number(p.t);
    if (!Number.isFinite(t) || Math.abs(Date.now() - t) > 90000) return;
    if (p.tipo === 'chamar') {
      const quem = membros.get(p.de);
      if (!quem || !codigoOK(p.codigo)) return; // só quem está online pode tocar o seu celular
      emit('chamada', { id: p.id, de: p.de, apelido: quem.apelido, skin: quem.skin, codigo: p.codigo });
    } else if (p.tipo === 'resposta' && ['atender', 'recusar', 'ocupado'].includes(p.r)) {
      emit('resposta', { id: p.id, de: p.de, r: p.r });
    } else if (p.tipo === 'cancelar') {
      emit('cancelada', { id: p.id, de: p.de, perdida: !!p.perdida });
    }
  }

  function desconectar() {
    const c = canal, cl = cliente;
    canal = null; cliente = null; pronto = false; meuId = null;
    membros = new Map(); vistos.clear(); ultimoLocal = ''; ultimoHb = 0;
    if (c && cl) { try { Promise.resolve(cl.removeChannel(c)).catch(() => {}); } catch (e) { /* ok */ } }
    emit('conexao', false); emit('online', []);
  }

  async function conectar() {
    if (canal || conectando || !perfil() || !DL.Supa) return;
    conectando = true;
    try {
      const s = await DL.Supa.pronto;
      if (!s || !s.client || !s.user || !idOK(s.user.id) || canal) return;
      const pf = perfil();
      if (!pf || pf.id !== s.user.id) return;
      cliente = s.client; meuId = s.user.id; desde = Date.now();
      const c = canal = cliente.channel(TOPICO, { config: { presence: { key: meuId }, broadcast: { self: false } } });
      for (const ev of ['sync', 'join', 'leave']) c.on('presence', { event: ev }, () => { if (canal === c) sync(); });
      c.on('broadcast', { event: 'fone' }, (pacote) => { if (canal === c && pronto) receber(pacote && pacote.payload); });
      c.subscribe((status) => {
        if (canal !== c) return;
        if (status === 'SUBSCRIBED') { pronto = true; rastrear(); emit('conexao', true); }
        else if (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          const era = pronto; pronto = false;
          // sem canal confiável: nada de snapshot antigo parecendo conectado (o rejoin re-sincroniza)
          membros = new Map(); vistos.clear(); ultimoLocal = '';
          if (era) emit('conexao', false);
          emit('online', []);
          if (status === 'CLOSED') desconectar();
        }
      });
    } catch (e) { console.warn('[Fone] sem conexão:', e && e.message); }
    finally { conectando = false; }
  }

  // Liga quando o jogador tiver cadastro; confere de tempos em tempos (cadastro feito depois, troca de conta).
  function vigiar() {
    const pf = perfil();
    if (!pf && canal) desconectar();
    else if (pf && canal && meuId && pf.id !== meuId) desconectar();
    if (pf && !canal) conectar();
    else if (pf && canal && pronto) {
      const nome = limpaNome(pf.apelido), eu = membros.get(meuId);
      if (eu && (eu.apelido !== nome || eu.skin !== skinOK(DL.Avatar && DL.Avatar.atual()))) rastrear();
    }
  }
  setInterval(vigiar, 5000);
  setTimeout(vigiar, 800);
  setInterval(pulso, 2500);
  window.addEventListener('pagehide', desconectar);
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', () => { if (canal && pronto) rastrear(); });
  }
  // troca de sala/instância: atualiza na hora (o pulso cobre as trocas de mapa fora do online)
  setTimeout(() => {
    const R = DL.Online && DL.Online.Realtime;
    if (R && R.on) R.on('sala', () => { if (canal && pronto && JSON.stringify(local()) !== ultimoLocal) rastrear(); });
  }, 0);

  // ---- contatos (como na agenda do telefone: só você precisa adicionar) ----
  function lerObj(k) { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } }
  function gravarObj(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  const dono = () => meuId || (perfil() && perfil().id) || '';
  const contatos = {
    listar() {
      const lista = lerObj(K_CONTATOS)[dono()];
      return Array.isArray(lista) ? lista.filter((c) => c && idOK(c.id)).map((c) => ({ id: c.id, apelido: limpaNome(c.apelido), skin: skinOK(c.skin) })) : [];
    },
    tem(id) { return contatos.listar().some((c) => c.id === id); },
    adicionar(p) {
      if (!p || !idOK(p.id) || p.id === dono() || !dono()) return false;
      const tudo = lerObj(K_CONTATOS), lista = contatos.listar();
      if (lista.some((c) => c.id === p.id)) return true;
      if (lista.length >= 100) return false;
      lista.push({ id: p.id, apelido: limpaNome(p.apelido), skin: skinOK(p.skin) });
      tudo[dono()] = lista;
      const ok = gravarObj(K_CONTATOS, tudo);
      if (ok) emit('online', online());
      return ok;
    },
    remover(id) {
      const tudo = lerObj(K_CONTATOS);
      tudo[dono()] = contatos.listar().filter((c) => c.id !== id);
      gravarObj(K_CONTATOS, tudo); emit('online', online());
    },
    atualizar(p) { // apelido/personagem mudaram: guarda o mais recente
      if (!dono()) return;
      const tudo = lerObj(K_CONTATOS), lista = contatos.listar();
      const c = lista.find((x) => x.id === p.id);
      if (!c || (c.apelido === p.apelido && c.skin === p.skin)) return;
      c.apelido = p.apelido; c.skin = p.skin; tudo[dono()] = lista; gravarObj(K_CONTATOS, tudo);
    },
  };
  const perdidas = {
    listar() {
      const lista = lerObj(K_PERDIDAS)[dono()];
      return Array.isArray(lista) ? lista.filter((c) => c && idOK(c.id) && Number.isFinite(c.t)) : [];
    },
    adicionar(p) {
      if (!dono()) return;
      const tudo = lerObj(K_PERDIDAS);
      tudo[dono()] = [{ id: p.id, apelido: limpaNome(p.apelido), skin: skinOK(p.skin), t: Date.now() }].concat(perdidas.listar()).slice(0, 20);
      gravarObj(K_PERDIDAS, tudo); emit('perdidas', perdidas.listar());
    },
    limpar() { const tudo = lerObj(K_PERDIDAS); delete tudo[dono()]; gravarObj(K_PERDIDAS, tudo); emit('perdidas', []); },
  };

  function online() { return Array.from(membros.values()).filter((p) => p.id !== meuId); }
  function novoId() {
    const b = new Uint8Array(8); crypto.getRandomValues(b);
    return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  }

  DL.Fone = {
    on(ev, fn) {
      if (!ouvintes.has(ev)) ouvintes.set(ev, new Set());
      ouvintes.get(ev).add(fn);
      return () => ouvintes.get(ev).delete(fn);
    },
    online, eu: () => meuId, conectado: () => !!canal && pronto,
    membros: () => Array.from(membros.values(), (p) => Object.assign({}, p)),
    pessoa: (id) => membros.get(id) || null,
    conectar: vigiar,
    chamar(para, codigo) {
      if (!idOK(para) || !codigoOK(codigo)) return null;
      const id = novoId();
      return enviar({ tipo: 'chamar', id, de: meuId, para, codigo, t: Date.now() }) ? id : null;
    },
    responder(id, para, r) { return enviar({ tipo: 'resposta', id, de: meuId, para, r, t: Date.now() }); },
    cancelar(id, para, perdida) { return enviar({ tipo: 'cancelar', id, de: meuId, para, perdida: !!perdida, t: Date.now() }); },
    estado(v) {
      if (!['livre', 'chamada'].includes(v) || v === meuEstado) return;
      meuEstado = v; rastrear();
    },
    contatos, perdidas,
  };
})();
