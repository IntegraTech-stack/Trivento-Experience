/* Jogadores Online (DL.Online.Lobby) — visão agregada de quem está no jogo.

   Não abre canal próprio: junta as duas presenças que já existem.
     - DL.Fone (venti:fone): presença GLOBAL de quem tem cadastro, com mapa/polo/status e heartbeat.
     - DL.Online.Realtime (venti:<polo>:<mapa>): presença da SALA/instância atual, com o visual (av).
   "Na minha sala" vem do canal da sala (exato por instância); quem só aparece lá (ainda sem o Fone)
   também entra na lista geral. Tudo aqui já chegou validado pelos dois módulos.

     jogadores()     → [{ id, apelido, skin, av, papel, desde, hb, polo, mapa, sala, status, minha,
                          curso, periodo, atletica }]   status: 'jogando' | 'ausente' | 'menu'
     total()         → quantos online (inclui você)
     naMinhaSala()   → só quem está na sua sala e instância (você com minha: true)
     conectado()     → bool
     nomeMapa(id)    → rótulo legível ('faculdade-sala3' → 'Sala 3 · …', 'praca' → 'Praça Jovem')
     on(ev, fn)      → desinscrever. 'mudou' (lista) | 'entrou' (jogador) | 'saiu' (jogador) | 'conexao' ({ pronta }) */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  const Online = DL.Online || (DL.Online = {});
  const ouvintes = new Map();
  let atual = new Map(), agendado = false, ligado = false, ultimaConexao = null;
  let salaIds = new Set(); // ids presentes no canal da sala na última montagem

  function emit(ev, v) {
    for (const fn of ouvintes.get(ev) || []) { try { fn(v); } catch (e) { console.warn('[Lobby]', e); } }
  }
  const fone = () => DL.Fone || null;
  const rt = () => Online.Realtime || null;

  const NOMES = { rua: 'Rua da Faculdade', faculdade: 'Faculdade', 'quadra-futsal': 'Quadra de Futsal' };
  function nomeMapa(id) {
    if (typeof id !== 'string' || !id) return 'Em trânsito';
    if (NOMES[id]) return NOMES[id];
    const def = DL.MAPS && DL.MAPS[id];
    if (def && typeof def.name === 'string' && def.name.trim()) return def.name.trim().slice(0, 48);
    const sala = /^faculdade-sala(\d+)/.exec(id);
    if (sala) return 'Sala ' + sala[1];
    return id.charAt(0).toUpperCase() + id.slice(1).replace(/-/g, ' ');
  }

  function montar() {
    const F = fone(), R = rt();
    const eu = (F && F.eu && F.eu()) || null;
    const minhaSala = R && R.sala ? R.sala() : null;
    // fonte exata da sala/instância: só a presence do canal da sala, e só com ele conectado
    const daSala = new Map();
    if (R && R.jogadores && minhaSala && R.conectado && R.conectado()) for (const p of R.jogadores()) daSala.set(p.id, p);
    const [poloSala, mapaSala] = minhaSala ? minhaSala.split(':') : [null, null];
    salaIds = new Set(daSala.keys());
    const lista = new Map();
    for (const p of F && F.membros ? F.membros() : []) {
      const r = daSala.get(p.id);
      // na sala: o canal da sala manda (o Fone pode estar defasado logo após a troca de mapa)
      const polo = r ? poloSala : p.polo, mapa = r ? mapaSala : p.mapa;
      const sala = polo && mapa ? polo + ':' + mapa : null;
      lista.set(p.id, {
        id: p.id, apelido: p.apelido, skin: (r && r.skin) || p.skin, av: r ? r.av || null : null,
        papel: r ? r.papel : 'jogador', desde: p.desde || (r && r.desde) || 0, hb: p.hb,
        polo, mapa, sala,
        status: r && r.visivel === false ? 'ausente' : p.st || 'jogando',
        minha: p.id === eu || !!(r && r.minha),
        curso: p.curso || (r && r.curso) || null, periodo: p.periodo || (r && r.periodo) || null,
        atletica: p.atletica || (r && r.atletica) || null,
      });
    }
    // na sala mas fora do Fone (conectando, cliente antigo): ainda é alguém jogando com você
    for (const [id, r] of daSala) if (!lista.has(id)) {
      lista.set(id, { id, apelido: r.apelido, skin: r.skin, av: r.av || null, papel: r.papel, desde: r.desde, hb: null,
        polo: poloSala, mapa: mapaSala, sala: minhaSala, status: r.visivel === false ? 'ausente' : 'jogando', minha: !!r.minha,
        curso: r.curso || null, periodo: r.periodo || null, atletica: r.atletica || null });
    }
    return lista;
  }

  function ordenar(arr) {
    return arr.sort((a, b) => Number(b.minha) - Number(a.minha) || a.apelido.localeCompare(b.apelido, 'pt-BR') ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }
  const copia = (p) => Object.assign({}, p);
  const assinatura = (p) => JSON.stringify([p.apelido, p.skin, p.av, p.sala, p.status, p.minha, p.curso, p.periodo, p.atletica]);

  function atualizar() {
    agendado = false;
    const novo = montar(), antes = atual;
    atual = novo;
    let mudou = novo.size !== antes.size;
    for (const [id, p] of antes) if (!novo.has(id)) { mudou = true; emit('saiu', copia(p)); }
    for (const [id, p] of novo) {
      const velho = antes.get(id);
      if (!velho) { mudou = true; emit('entrou', copia(p)); }
      else if (!mudou && assinatura(velho) !== assinatura(p)) mudou = true;
    }
    const pronta = conectado();
    if (pronta !== ultimaConexao) { ultimaConexao = pronta; emit('conexao', { pronta }); }
    if (mudou) emit('mudou', jogadores());
  }
  // várias fontes disparam juntas (sync do Fone + sync da sala): junta num único recálculo
  function agendar() {
    if (agendado) return;
    agendado = true;
    Promise.resolve().then(atualizar);
  }

  function conectado() {
    const F = fone(), R = rt();
    return !!((F && F.conectado && F.conectado()) || (R && R.conectado && R.conectado()));
  }
  function jogadores() { return ordenar(Array.from(atual.values(), copia)); }
  // Só quem está na presence do canal da sala (mesma instância). Mesmo polo/mapa pelo Fone não basta:
  // pode ser outra instância ou um dado defasado.
  function naMinhaSala() {
    const R = rt();
    if (!R || !R.conectado || !R.conectado() || !R.sala || !R.sala()) return [];
    return jogadores().filter((p) => salaIds.has(p.id));
  }

  // Fone/Realtime podem carregar depois deste arquivo: liga assim que existirem.
  function ligar() {
    if (ligado) return true;
    const F = fone(), R = rt();
    if (!F || !F.on || !F.membros) return false;
    ligado = true;
    F.on('online', agendar);
    F.on('conexao', agendar);
    if (R && R.on) for (const ev of ['entrou', 'saiu', 'atualizou', 'sala', 'conexao']) R.on(ev, agendar);
    agendar();
    return true;
  }
  if (!ligar()) {
    const espera = setInterval(() => { if (ligar()) clearInterval(espera); }, 500);
    setTimeout(() => clearInterval(espera), 60000);
  }

  Online.Lobby = {
    jogadores, naMinhaSala, conectado, nomeMapa,
    total: () => atual.size,
    on(ev, fn) {
      if (typeof fn !== 'function') return () => {};
      if (!ouvintes.has(ev)) ouvintes.set(ev, new Set());
      ouvintes.get(ev).add(fn);
      return () => ouvintes.get(ev).delete(fn);
    },
  };
})();
