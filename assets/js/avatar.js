/* Avatar: looks locais do DataLab; Auth guarda somente user_metadata.skin (id).
   Cache preso à conta evita herdar a aparência do jogador anterior neste aparelho. */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  const KEY = 'venti-avatar', PADRAO = 'player';
  const catalogo = [
    { id: 'player', nome: 'Venti', look: Object.assign({}, DL.LOOKS.player) },
    { id: 'marina', nome: 'Marina', look: { skin: '#c98e66', hair: '#1a1210', hairStyle: 'bun', shirt: '#2f3a4d', pants: '#1b1f27', shoes: '#2b2f38', headset: true, badge: '#a0c3ec', lanyard: '#a0c3ec' } },
    { id: 'rafael', nome: 'Rafael', look: { skin: '#8d5a3b', hair: '#0f0b0a', hairStyle: 'cap', cap: '#ff7a17', shirt: '#3b4250', vest: '#5a6170', pants: '#2a3140', shoes: '#16181d', badge: '#a0c3ec' } },
    { id: 'julia', nome: 'Júlia', look: { skin: '#f5d3b8', hair: '#b8562c', hairStyle: 'long', shirt: '#a0c3ec', pants: '#2b2f3a', shoes: '#c4b5fd', badge: '#7c3aed', lanyard: '#7c3aed' } },
    { id: 'theo', nome: 'Theo', look: { skin: '#e0ac7e', hair: '#3a2a1f', hairStyle: 'curly', shirt: '#c4b5fd', pants: '#1f2430', shoes: '#ffc285', badge: '#ff7a17' } },
    { id: 'aurora', nome: 'Aurora', look: { skin: '#8d5a3b', hair: '#1a1210', hairStyle: 'afro', shirt: '#e75480', pants: '#232a36', shoes: '#eceff3', badge: '#ffc285' } },
    { id: 'caio', nome: 'Caio', look: { skin: '#c98e66', hair: '#2a1c16', hairStyle: 'buzz', shirt: '#2f8a78', pants: '#1f2430', shoes: '#eceff3', badge: '#a0c3ec' } },
    { id: 'bia', nome: 'Bia', look: { skin: '#f2c8a0', hair: '#b8562c', hairStyle: 'ponytail', shirt: '#f4ae43', pants: '#2b2f3a', shoes: '#c4b5fd', badge: '#7c3aed' } },
  ];
  const looks = new Map(catalogo.map((c) => [c.id, Object.freeze(c.look)]));
  const valido = (id) => typeof id === 'string' && looks.has(id);
  const normalizar = (id) => valido(id) ? id : PADRAO;
  let atual = PADRAO, usuario = null, contaVersao = 0, revisao = 0, salvando = 0;
  let fila = Promise.resolve();
  function ler() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (_) { return null; } }
  function gravar(id, uid) {
    try { localStorage.setItem(KEY, JSON.stringify({ skin: id, userId: uid || null })); } catch (_) { /* sem armazenamento */ }
  }
  // o visual com a camisa da atlética por cima (atleticas.js), quando o jogador está vestindo uma
  function comCamisa(look, atletica, num) {
    const A = DL.Atleticas;
    return atletica && A && typeof A.vestir === 'function' ? A.vestir(look, atletica, num) : look;
  }
  // cacheado: as cenas pedem o look a cada quadro; só muda em aplicar/reaplicar/carregar
  let lookCache = null;
  function meuLook() {
    if (lookCache) return lookCache;
    const A = DL.Atleticas, eu = A && A.atual ? A.atual() : null;
    const E = DL.AvatarEditor, base = looks.get(atual);
    return lookCache = comCamisa(E && E.temCustom(atual) ? E.obterLook(atual, base) : base, A && A.camisaVestida ? A.camisaVestida() : null, eu && eu.numero);
  }
  function vestirAtor() {
    const actor = DL.game && DL.game.player, look = meuLook();
    if (actor && actor.look !== look) {
      actor.look = look; actor.sheet = DL.makeSheet(look); actor._poseCache = null;
    }
  }
  function aplicar(id) {
    atual = normalizar(id); revisao++; lookCache = null;
    vestirAtor();
    const R = DL.Online && DL.Online.Realtime;
    if (R && R.atualizarAvatar) R.atualizarAvatar();
    if (DL.PerfilPainel && typeof DL.PerfilPainel.atualizar === 'function') DL.PerfilPainel.atualizar();
    return atual;
  }
  function carregar(user) {
    const next = user && typeof user.id === 'string' ? user : null;
    const eraVisitante = !usuario;
    if ((usuario && usuario.id) !== (next && next.id)) contaVersao++;
    usuario = next;
    if (DL.AvatarEditor && DL.AvatarEditor.carregar) DL.AvatarEditor.carregar(usuario);
    lookCache = null;
    const cache = ler(), uid = usuario && usuario.id;
    const metadata = usuario && usuario.user_metadata && usuario.user_metadata.skin;
    // a skin escolhida como visitante vai junto para a conta que entra sem skin própria (nem no metadata nem no
    // cache desta conta); só visitante -> conta, igual à roupa no AvatarEditor
    const herdaSkin = eraVisitante && !!uid && !valido(metadata) && !!cache && !cache.userId &&
      valido(cache.skin) && cache.skin !== PADRAO;
    const id = valido(metadata) ? metadata : herdaSkin || (cache && (cache.userId || null) === (uid || null) && valido(cache.skin)) ? cache.skin : PADRAO;
    aplicar(id); gravar(atual, uid);
    if (herdaSkin) DL.Avatar.salvar(atual).catch(() => {}); // sincroniza user_metadata.skin como na escolha normal
    // conta sem visual nenhum (nem skin nem personalização): fica com o personagem do primeiro acesso
    const custom = usuario && usuario.user_metadata && usuario.user_metadata.avatar_custom;
    if (usuario && !metadata && !custom && atual === PADRAO && DL.AvatarEditor &&
        !(DL.AvatarEditor.temAlgumCustom ? DL.AvatarEditor.temAlgumCustom() : DL.AvatarEditor.temCustom(PADRAO)) &&
        DL.PrimeiroAcesso && DL.PrimeiroAcesso.visualParaConta) DL.PrimeiroAcesso.visualParaConta();
    return atual;
  }
  DL.Avatar = {
    lista: () => catalogo.map(({ id, nome }) => ({ id, nome })),
    atual: () => atual,
    // look(id) = o visual do catálogo; look(id, atletica, numero) = com a camisa daquela atlética vestida;
    // custom = visual personalizado JÁ sanitizado (jogador remoto, via presence) no lugar do catálogo
    look: (id, atletica, num, custom) => comCamisa(custom && typeof custom === 'object' ? custom : looks.get(normalizar(id)), atletica, num),
    // o visual do próprio jogador agora (skin + camisa, se estiver vestindo)
    meuLook,
    // troca só a roupa do boneco (a camisa mudou); não mexe na skin escolhida
    reaplicar() { lookCache = null; vestirAtor(); if (DL.PerfilPainel && typeof DL.PerfilPainel.atualizar === 'function') DL.PerfilPainel.atualizar(); },
    desenharRetrato(canvas, id) {
      if (!canvas || typeof canvas.getContext !== 'function') return;
      const g = canvas.getContext('2d');
      if (!g) return;
      const key = normalizar(id), E = DL.AvatarEditor;
      const frame = DL.makeSheet(E && key === atual && E.temCustom(key) ? E.obterLook(key, looks.get(key)) : looks.get(key)).down.idle;
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.imageSmoothingEnabled = false;
      // Mesmo enquadramento frontal usado pelos retratos do chat (sprite 22x31).
      g.drawImage(frame, 3, 1, 16, 15, 0, 0, canvas.width, canvas.height);
      g.restore();
    },
    desenharPreview(canvas, id, dir) {
      if (!canvas || typeof canvas.getContext !== 'function') return;
      const g = canvas.getContext('2d');
      if (!g) return;
      const d = ['down', 'left', 'right', 'up'].includes(dir) ? dir : 'down';
      const key = normalizar(id), E = DL.AvatarEditor;
      if (E && (E.temCustom(key) || key === atual)) return E.desenharPreview(canvas, E.temCustom(key) ? E.obterLook(key, looks.get(key)) : looks.get(key), d);
      const frame = DL.makeSheet(looks.get(key))[d].idle;
      const w = canvas.width, h = canvas.height;
      const escala = Math.min(w / frame.width, h / frame.height);
      if (!(escala > 0)) return;
      const s = escala >= 1 ? Math.floor(escala) : escala;
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
      g.imageSmoothingEnabled = false;
      g.drawImage(frame, Math.floor((w - frame.width * s) / 2), Math.floor((h - frame.height * s) / 2), frame.width * s, frame.height * s);
      g.restore();
    },
    aplicar,
    salvar(id) {
      if (!valido(id)) return Promise.reject(new Error('Avatar inválido.'));
      aplicar(id); gravar(id, usuario && usuario.id);
      const versao = contaVersao, uid = usuario && usuario.id;
      salvando++;
      const tarefa = fila.catch(() => {}).then(async () => {
        const s = DL.Supa && await DL.Supa.pronto;
        if (versao !== contaVersao) throw new Error('A conta mudou. Escolha o avatar novamente.');
        if (!s) return id;
        const result = s.client.auth.getSession ? await s.client.auth.getSession() : { data: { session: { user: s.user } } };
        if (result.error) throw result.error;
        const user = result.data && result.data.session && result.data.session.user;
        if (!user || (uid && user.id !== uid) || versao !== contaVersao) throw new Error('Sessão encerrada.');
        const response = await s.client.auth.updateUser({ data: { skin: id } });
        if (response.error) throw response.error;
        if (versao !== contaVersao) throw new Error('A conta mudou.');
        // Uma resposta anterior não substitui uma escolha mais nova, nem o visual em uso.
        if (atual === id) gravar(id, user.id);
        return id;
      }).finally(() => { salvando--; });
      fila = tarefa;
      return tarefa;
    },
    carregar,
    resetar() {
      contaVersao++; usuario = null;
      try { localStorage.removeItem(KEY); } catch (_) { /* ok */ }
      if (DL.AvatarEditor && DL.AvatarEditor.resetar) DL.AvatarEditor.resetar();
      return aplicar(PADRAO);
    },
  };
  // o visual salvo do jogador (skin + personalização + camisa) para as cenas que desenham o próprio boneco
  DL.meuLook = () => meuLook();
  const cacheInicial = ler();
  if (cacheInicial && !cacheInicial.userId) aplicar(cacheInicial.skin);
  // Fora do callback Auth: não chamar o cliente Supabase dentro de onAuthStateChange.
  const inicial = revisao;
  // avatar-editor.js (e outros) vêm DEPOIS deste arquivo no index.html. Com a sessão já salva, DL.Supa.pronto
  // resolve entre um <script> e outro, antes de o AvatarEditor existir: carregar() pulava a personalização e o
  // boneco voltava ao padrão a cada reinício. Espera todos os scripts síncronos (DOMContentLoaded) antes de carregar.
  const scriptsProntos = typeof document !== 'undefined' && document.readyState === 'loading' && document.addEventListener
    ? new Promise((r) => document.addEventListener('DOMContentLoaded', r, { once: true })) : null;
  if (DL.Supa) Promise.all([DL.Supa.pronto, scriptsProntos]).then(([s]) => {
    if (!s) return;
    if (revisao === inicial) carregar(s.user);
    if (s.client.auth.onAuthStateChange) s.client.auth.onAuthStateChange((evento, session) => {
      setTimeout(() => {
        const user = session && session.user;
        // só o logout real apaga o visual salvo; INITIAL_SESSION de visitante e eventos transitórios sem user não
        if (!user) { if (evento === 'SIGNED_OUT') DL.Avatar.resetar(); return; }
        if (!usuario || usuario.id !== user.id || (evento === 'USER_UPDATED' && !salvando)) carregar(user);
      }, 0);
    });
  }).catch(() => {});
})();
