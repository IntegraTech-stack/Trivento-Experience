(function () {
  'use strict';
  const DL = window.DL = window.DL || {};
  const KEY = 'venti-avatar-custom';
  const OPCOES = Object.freeze({
    peles: Object.freeze(['#f5d3b8','#f2c8a0','#e0ac7e','#c98e66','#a56943','#8d5a3b','#5c3824'].map((cor, i) => Object.freeze({ id: 'pele' + (i + 1), nome: ['Muito clara','Clara','Média clara','Média','Média escura','Escura','Muito escura'][i], cor }))),
    rostos: Object.freeze(['padrao','sardas','corado','serio','olho_grande','cilios']), coresOlhos: Object.freeze(['#121218','#2b1710','#315c9b','#54833f','#6b4c9a','#6b8e9b']),
    cabelos: Object.freeze(['short','bun','long','curly','buzz','ponytail','afro','bob','careca','baguncado','franja','moicano','dividido','trancas','topete'].map((id) => Object.freeze({ id, nome: ({short:'Curto',bun:'Coque',long:'Longo',curly:'Cacheado',buzz:'Raspado',ponytail:'Rabo de cavalo',afro:'Afro',bob:'Chanel',careca:'Careca',baguncado:'Bagunçado',franja:'Franja',moicano:'Moicano',dividido:'Dividido',trancas:'Tranças',topete:'Topete'})[id] }))),
    barbas: Object.freeze(['','rala','bigode','cavanhaque','media','cheia']), coresBarba: Object.freeze(['#1a1210','#3a2a1f','#6b4226','#b8562c','#d8dde6']),
    roupasSuperiores: Object.freeze(['camiseta','gola_v','listrada','polo','xadrez','moletom','regata','social','manga_longa','raglan','estampa','floral','cropped','henley']), coresDetalheRoupa: Object.freeze(['#f4ae43','#e75480','#a0c3ec','#c4b5fd','#eceff3','#2f8a78']),
    roupasInferiores: Object.freeze(['calca','cargo','bermuda','saia','jogger','rasgada','saia_jeans','vestido','shorts']),
    calcados: Object.freeze(['tenis','cano_alto','bota','social','esportivo']), coresDetalheSapato: Object.freeze(['#f4ae43','#e75480','#a0c3ec','#c4b5fd','#eceff3']),
    chapeus: Object.freeze([['','Nenhum'],['cap','Boné'],['beanie','Gorro'],['headscarf','Lenço'],['bucket','Bucket'],['boina','Boina'],['bandana','Bandana']].map(([id,nome]) => Object.freeze({id,nome}))),
    oculos: Object.freeze(['','quadrado','escuro','redondo']), coresOculos: Object.freeze(['#1c1f26','#3b4250','#a0c3ec','#e75480']),
    corpos: Object.freeze([['','Padrão'],['m','Masculino'],['f','Feminino']].map(([id,nome]) => Object.freeze({id,nome}))),
    capasJaquetas: Object.freeze(['','jaqueta','colete','sobretudo','jaleco','capa','blazer','moletom_capuz','college','jeans','puffer','trench','militar','tech','esportiva']),
    coresCabelo: Object.freeze(['#1a1210','#3a2a1f','#b8562c','#d6a15d','#eceff3','#6b4f3a','#2f1e16','#e75480']),
    coresRoupa: Object.freeze(['#2f3a4d','#3b4250','#a0c3ec','#c4b5fd','#e75480','#f4ae43','#2f8a78','#eceff3']),
    coresCalca: Object.freeze(['#1b1f27','#2b2f3a','#2a3140','#232a36','#3b4250','#5a6170']),
    coresSapato: Object.freeze(['#16181d','#2b2f38','#eceff3','#c4b5fd','#ffc285','#a0c3ec']),
    coresChapeu: Object.freeze(['#3b4250','#ff7a17','#e75480','#a0c3ec','#c4b5fd','#2f8a78']),
    coresMochila: Object.freeze(['#3b4250','#ff7a17','#e75480','#a0c3ec','#c4b5fd','#2f8a78']),
    coresCapaJaqueta: Object.freeze(['#3b4250','#5a6170','#a0c3ec','#c4b5fd','#e75480','#eceff3'])
  });
  const HEX = /^#[0-9a-f]{6}$/i;
  const CORES = ['skin','hair','hairAccent','eyeColor','beardColor','shirt','shirtAccent','pants','shoes','shoeAccent','cap','capColor','glassesColor','backpackColor','outerwearColor','vest','listras','shorts'];
  const BOOLS = ['glasses','beard','earrings','headset','backpack','gordinho'];
  const WHITELISTS = { faceStyle:OPCOES.rostos, hairStyle:OPCOES.cabelos.map(x=>x.id), beardStyle:OPCOES.barbas, topStyle:OPCOES.roupasSuperiores, bottomStyle:OPCOES.roupasInferiores, shoeStyle:OPCOES.calcados, hat:OPCOES.chapeus.map(x=>x.id), glassesStyle:OPCOES.oculos, outerwear:OPCOES.capasJaquetas, body:['','m','f'] };
  // chaves que o editor controla (o look personalizado que viaja na presence online usa só estas)
  const CHAVES = Object.freeze([...CORES, ...BOOLS, ...Object.keys(WHITELISTS)]);
  let account = null;
  let herancaPendente = null; // { uid } enquanto a roupa herdada do visitante sobe para a conta
  let customs = Object.create(null);
  function storageRead() { try { const x = JSON.parse(localStorage.getItem(KEY) || 'null'); return x && x.userId === (account || null) && x.items && typeof x.items === 'object' ? x.items : Object.create(null); } catch (_) { return Object.create(null); } }
  function storageWrite() { try { localStorage.setItem(KEY, JSON.stringify({ userId: account || null, items: customs })); } catch (_) {} }
  function freezeLook(x) { return Object.freeze(x); }
  function sanitizar(raw, baseLook) {
    const base = baseLook || (DL.LOOKS && DL.LOOKS.player) || {};
    raw = raw && typeof raw === 'object' ? raw : {};
    const out = Object.assign({}, base);
    for (const key of CORES) {
      const v = raw[key];
      if (HEX.test(v || '')) out[key] = v.toLowerCase();
      else if (!HEX.test(out[key] || '')) delete out[key];
    }
    for (const [key, allowed] of Object.entries(WHITELISTS)) {
      const compatibleCapStyle = key === 'hairStyle' && out[key] === 'cap' && base.hairStyle === 'cap';
      if (typeof raw[key] === 'string' && (allowed.includes(raw[key]) || (key === 'hairStyle' && raw[key] === 'cap' && base.hairStyle === 'cap'))) out[key] = raw[key];
      else if (!allowed.includes(out[key]) && !compatibleCapStyle) out[key] = key === 'hairStyle' ? 'short' : '';
    }
    for (const key of BOOLS) if (typeof raw[key] === 'boolean') out[key] = raw[key]; else if (typeof out[key] !== 'boolean') out[key] = false;
    if (typeof raw.beardStyle === 'string' && WHITELISTS.beardStyle.includes(raw.beardStyle)) out.beard = !!raw.beardStyle;
    else if (typeof raw.beard === 'boolean') out.beard = raw.beard;
    if (typeof raw.glassesStyle === 'string' && WHITELISTS.glassesStyle.includes(raw.glassesStyle)) out.glasses = !!raw.glassesStyle;
    else if (typeof raw.glasses === 'boolean') out.glasses = raw.glasses;
    if (out.beard && !out.beardStyle) out.beardStyle = 'cheia';
    if (out.glasses && !out.glassesStyle) out.glassesStyle = 'quadrado';
    return freezeLook(out);
  }
  function temCustom(id) { return !!(id && customs[id]); }
  // alguma skin personalizada (a herança pode estar em outra skin que não a 'player')
  function temAlgumCustom() { return Object.keys(customs).length > 0; }
  function obterLook(id, baseLook) { return temCustom(id) ? sanitizar(customs[id], baseLook) : baseLook; }
  function desenharPreview(canvas, look, dir) {
    if (!canvas || typeof canvas.getContext !== 'function' || !DL.makeSheet) return;
    const g = canvas.getContext('2d'); if (!g) return;
    const d = ['down','left','right','up'].includes(dir) ? dir : 'down';
    const frame = DL.makeSheet(sanitizar(look))[d].idle, w = canvas.width, h = canvas.height;
    const scale = Math.min(w / frame.width, h / frame.height); if (!(scale > 0)) return;
    const s = scale >= 1 ? Math.floor(scale) : scale;
    g.save(); g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,w,h); g.imageSmoothingEnabled = false;
    g.drawImage(frame, Math.floor((w-frame.width*s)/2), Math.floor((h-frame.height*s)/2), frame.width*s, frame.height*s); g.restore();
  }
  function userId(user) { return user && typeof user.id === 'string' ? user.id : null; }
  function carregar(user) {
    const id = userId(user);
    let herdou = false;
    // a herança ainda subindo para a conta: um USER_UPDATED antigo (avatar_custom {}) não pode apagá-la
    if (id !== account) {
      // a roupa feita como visitante (1º acesso + editor) vai junto para a conta que entra sem roupa própria
      // neste aparelho; só visitante -> conta, nunca de uma conta para outra
      const visitante = account === null ? customs : null;
      account = id; customs = storageRead();
      if (id && visitante && Object.keys(visitante).length && !Object.keys(customs).length) {
        customs = Object.assign(Object.create(null), visitante); herdou = true;
      }
    }
    const data = user && user.user_metadata && user.user_metadata.avatar_custom;
    // com login, o metadata é a fonte da verdade quando existe (inclusive {}: limpar propaga para os outros aparelhos)
    if (herdou) {
      storageWrite(); // conta sem visual: guarda e sobe a roupa herdada
      const pendente = herancaPendente = { uid: id };
      Promise.resolve(syncSupa(id)).finally(() => { if (herancaPendente === pendente) herancaPendente = null; });
    } else if (data && typeof data === 'object' && !Array.isArray(data) && !(herancaPendente && herancaPendente.uid === id)) {
      customs = Object.assign(Object.create(null), data); storageWrite();
    }
    return customs;
  }
  function resetar() { herancaPendente = null; account = null; customs = Object.create(null); storageWrite(); return true; }
  async function syncSupa(uid) {
    try {
      const s = DL.Supa && await DL.Supa.pronto;
      if (s && s.client && s.client.auth && s.client.auth.updateUser) {
        const session = s.client.auth.getSession ? await s.client.auth.getSession() : { data:{ session:{ user:s.user } } };
        const user = session && session.data && session.data.session && session.data.session.user;
        if (user && (!uid || user.id === uid) && account === uid) await s.client.auth.updateUser({ data:{ avatar_custom: Object.assign({}, customs) } });
      }
    } catch (_) { /* persistência local continua disponível offline */ }
  }
  // os outros jogadores online passam a ver o visual novo (re-publica a presence)
  function publicarOnline() {
    const R = DL.Online && DL.Online.Realtime;
    if (R && typeof R.atualizarAvatar === 'function') R.atualizarAvatar();
  }
  async function salvar(id, raw) {
    if (typeof id !== 'string' || !id) return Promise.reject(new Error('Skin inválida.'));
    const base = DL.Avatar && typeof DL.Avatar.look === 'function' ? DL.Avatar.look(id) : undefined;
    const look = sanitizar(raw, base);
    customs[id] = look; storageWrite();
    await syncSupa(account);
    if (DL.Avatar && typeof DL.Avatar.reaplicar === 'function') DL.Avatar.reaplicar();
    publicarOnline();
    return look;
  }
  async function limpar(id) {
    delete customs[id]; storageWrite();
    await syncSupa(account);
    if (DL.Avatar && typeof DL.Avatar.reaplicar === 'function') DL.Avatar.reaplicar();
    publicarOnline();
  }
  DL.AvatarEditor = Object.freeze({ OPCOES, CHAVES, sanitizar, desenharPreview, obterLook, temCustom, temAlgumCustom, salvar, limpar, carregar, resetar });
  try { customs = storageRead(); } catch (_) {}
})();
