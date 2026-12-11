// A roupa personalizada sobrevive a reinício do jogo e a eventos de Auth sem user (só o logout real apaga).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = (name) => fs.readFileSync('assets/js/' + name, 'utf8');
const flush = async () => { await new Promise(setImmediate); await new Promise((r) => setTimeout(r, 0)); };

// um "boot" do jogo: módulos novos num vm novo, com o localStorage (e a conta) que vierem de fora
function boot({ storage = new Map(), user = null, offline = false, gate = null } = {}) {
  let currentUser = user;
  const authCallbacks = new Set();
  const client = {
    auth: {
      onAuthStateChange(fn) { authCallbacks.add(fn); return { data: { subscription: { unsubscribe() {} } } }; },
      async getSession() { return { data: { session: currentUser && { user: currentUser } } }; },
      async updateUser(payload) {
        if (gate) await gate; // segura a sincronização (corrida com USER_UPDATED antigo)
        currentUser = Object.assign({}, currentUser, { user_metadata: Object.assign({}, currentUser.user_metadata, payload.data) });
        return { data: { user: currentUser } };
      },
    },
  };
  const DL = { T: 16, Supa: { pronto: Promise.resolve(offline ? null : { client, user }) }, makeSheet: (look) => ({ look }) };
  const context = vm.createContext({ window: { DL, addEventListener() {} }, console, setTimeout,
    localStorage: { getItem: (k) => storage.get(k) || null, setItem: (k, v) => storage.set(k, v), removeItem: (k) => storage.delete(k) } });
  for (const name of ['engine/world.js', 'avatar-editor.js', 'avatar.js']) vm.runInContext(read(name), context);
  return { DL, E: DL.AvatarEditor, storage, user: () => currentUser,
    auth(event, next) { currentUser = next; for (const fn of authCallbacks) fn(event, next ? { user: next } : null); } };
}

(async () => {
  { // (a) eventos sem user que não são SIGNED_OUT não apagam a roupa; SIGNED_OUT apaga
    const t = boot({ user: { id: 'u1', user_metadata: {} } }); await flush();
    await t.E.salvar('player', { shirt: '#e75480', outerwear: 'puffer' });
    assert(t.E.temCustom('player'));
    for (const evento of ['INITIAL_SESSION', 'TOKEN_REFRESHED', 'USER_UPDATED']) {
      t.auth(evento, null); await flush();
      assert(t.E.temCustom('player'), evento + ' sem user não apaga a personalização');
      assert(t.storage.has('venti-avatar-custom') && JSON.parse(t.storage.get('venti-avatar-custom')).items.player, evento + ' não limpa o localStorage');
      assert.equal(t.DL.meuLook().shirt, '#e75480');
    }
    t.auth('SIGNED_OUT', null); await flush();
    assert(!t.E.temCustom('player'), 'logout real apaga'); assert(!t.storage.has('venti-avatar'));
  }
  { // (b) salvar e reiniciar o jogo (vm novo, mesmo localStorage): a roupa continua — visitante offline
    const storage = new Map();
    const a = boot({ storage, offline: true }); await flush();
    await a.E.salvar('player', { shirt: '#e75480', hat: 'beanie' });
    const b = boot({ storage, offline: true }); await flush();
    assert(b.E.temCustom('player'), 'visitante: roupa salva sobrevive ao reinício');
    assert.equal(b.DL.meuLook().shirt, '#e75480'); assert.equal(b.DL.meuLook().hat, 'beanie');
  }
  { // (b) conta logada: reinício com o metadata atualizado e com metadata vazio/antigo não perde a roupa local
    const storage = new Map();
    const a = boot({ storage, user: { id: 'u2', user_metadata: {} } }); await flush();
    await a.E.salvar('player', { shirt: '#2f8a78' });
    const b = boot({ storage, user: a.user() }); await flush();
    assert.equal(b.DL.meuLook().shirt, '#2f8a78', 'reinício logado mantém a roupa (metadata sincronizado)');
    const d = boot({ storage, user: { id: 'u2', user_metadata: {} } }); await flush();
    assert.equal(d.DL.meuLook().shirt, '#2f8a78', 'metadata sem avatar_custom não sobrescreve');
    d.auth('INITIAL_SESSION', null); await flush();
    assert.equal(d.DL.meuLook().shirt, '#2f8a78');
    // limpar em outro aparelho sincroniza {}: com login o metadata manda, e {} limpa o local
    const c = boot({ storage, user: { id: 'u2', user_metadata: { avatar_custom: {} } } }); await flush();
    assert(!c.E.temCustom('player'), 'metadata {} limpa a personalização local (limpar propaga entre aparelhos)');
  }
  { // a abertura detecta o visual que chegou com o Auth: carregar(user) com custom troca o objeto de DL.meuLook()
    const t = boot({ offline: true }); await flush();
    const antes = t.DL.meuLook();
    t.DL.Avatar.carregar({ id: 'u3', user_metadata: { avatar_custom: { player: { shirt: '#e75480' } } } });
    const depois = t.DL.meuLook();
    assert.notEqual(depois, antes, 'objeto novo após carregar(user) com custom'); assert.equal(depois.shirt, '#e75480');
    assert.equal(t.DL.meuLook(), depois, 'e estável depois disso');
  }
  { // troca de cenário: DL.meuLook é estável entre quadros e acompanha o que foi salvo
    const t = boot({ offline: true }); await flush();
    assert.equal(t.DL.meuLook(), t.DL.meuLook(), 'mesmo objeto a cada quadro (sem refazer sprites)');
    await t.E.salvar('player', { shirt: '#c4b5fd' });
    assert.equal(t.DL.meuLook().shirt, '#c4b5fd', 'salvar invalida o cache');
  }
  { // "Usar suas configurações salvas? -> Sim": 1º acesso feito, roupa do editor, reinício com e sem login
    // PrimeiroAcesso simulado como o real: visualParaConta veste o personagem do 1º acesso via AvatarEditor.salvar
    const PRIMEIRO = { shirt: '#2f8a78', hair: '#d6a15d' };
    const comPrimeiroAcesso = (t) => { t.DL.PrimeiroAcesso = { visualParaConta() {
      if (!t.E.temAlgumCustom()) t.E.salvar('player', PRIMEIRO).catch(() => {}); } }; return t; };
    // visitante: 1º acesso + editor; reinicia já logado numa conta que nunca sincronizou visual
    const storage = new Map();
    const a = boot({ storage, offline: true }); await flush();
    await a.E.salvar('player', PRIMEIRO);                               // terminar() do 1º acesso
    await a.E.salvar('player', { shirt: '#e75480', outerwear: 'puffer' }); // o editor
    const b = comPrimeiroAcesso(boot({ storage, user: { id: 'u4', user_metadata: {} } })); await flush(); await flush();
    assert.equal(b.DL.meuLook().shirt, '#e75480', 'reinício logado (conta sem visual) mantém a roupa do editor');
    assert.equal(b.DL.meuLook().outerwear, 'puffer');
    assert(b.user().user_metadata.avatar_custom && b.user().user_metadata.avatar_custom.player, 'a roupa herdada sobe para a conta');
    // reinício de novo, mesma conta: continua
    const c = comPrimeiroAcesso(boot({ storage, user: b.user() })); await flush(); await flush();
    assert.equal(c.DL.meuLook().shirt, '#e75480');
    // visitante que faz login no meio do jogo (SIGNED_IN depois do boot)
    const st2 = new Map();
    const v = comPrimeiroAcesso(boot({ storage: st2, offline: false, user: null })); await flush();
    await v.E.salvar('player', { shirt: '#c4b5fd' });
    v.auth('SIGNED_IN', { id: 'u5', user_metadata: {} }); await flush(); await flush();
    assert.equal(v.DL.meuLook().shirt, '#c4b5fd', 'login no meio do jogo não troca a roupa pelo personagem do 1º acesso');
    // conta realmente sem visual nenhum (nem local nem conta): aí sim veste o personagem do 1º acesso
    const n = comPrimeiroAcesso(boot({ storage: new Map(), user: { id: 'u6', user_metadata: {} } })); await flush(); await flush();
    assert.equal(n.DL.meuLook().shirt, PRIMEIRO.shirt);
    // contas diferentes não herdam a roupa uma da outra
    const st3 = new Map();
    const x = boot({ storage: st3, user: { id: 'u7', user_metadata: {} } }); await flush();
    await x.E.salvar('player', { shirt: '#e75480' });
    const y = boot({ storage: st3, user: { id: 'u8', user_metadata: {} } }); await flush();
    assert(!y.E.temCustom('player'), 'roupa de outra conta não vaza');
  }
  { // herança em outra skin (marina): o personagem do 1º acesso não é vestido por cima
    const PRIMEIRO = { shirt: '#2f8a78' };
    const storage = new Map();
    const a = boot({ storage, offline: true }); await flush();
    a.DL.Avatar.aplicar('marina'); await a.E.salvar('marina', { shirt: '#e75480' });
    const b = boot({ storage, user: { id: 'u9', user_metadata: {} } });
    let vestiu = false;
    b.DL.PrimeiroAcesso = { visualParaConta() { vestiu = true; if (!b.E.temAlgumCustom()) b.E.salvar('player', PRIMEIRO).catch(() => {}); } };
    await flush(); await flush();
    assert(b.E.temAlgumCustom() && b.E.temCustom('marina'), 'a roupa herdada na skin marina continua');
    assert(!vestiu && !b.E.temCustom('player'), 'visualParaConta não roda (nem veste) com custom em outra skin');
  }
  { // corrida: USER_UPDATED antigo com avatar_custom {} chega antes do sync da herança terminar
    const storage = new Map();
    const a = boot({ storage, offline: true }); await flush();
    await a.E.salvar('player', { shirt: '#e75480' });
    let solta; const gate = new Promise((r) => { solta = r; });
    const b = boot({ storage, user: { id: 'u10', user_metadata: {} }, gate }); await flush();
    assert.equal(b.DL.meuLook().shirt, '#e75480', 'herdou');
    b.auth('USER_UPDATED', { id: 'u10', user_metadata: { avatar_custom: {} } }); await flush();
    assert.equal(b.DL.meuLook().shirt, '#e75480', 'USER_UPDATED antigo não apaga a herança com o sync pendente');
    solta(); await flush(); await flush();
    assert.equal(b.user().user_metadata.avatar_custom.player.shirt, '#e75480', 'a herança subiu para a conta');
    b.auth('USER_UPDATED', { id: 'u10', user_metadata: { avatar_custom: {} } }); await flush();
    assert(!b.E.temAlgumCustom(), 'sync concluído: o metadata volta a mandar (limpar em outro aparelho propaga)');
  }
  { // a skin escolhida como visitante vai junto para a conta sem skin própria
    const storage = new Map();
    const a = boot({ storage, offline: true }); await flush();
    await a.DL.Avatar.salvar('marina'); await a.E.salvar('marina', { shirt: '#e75480', outerwear: 'college' });
    const b = boot({ storage, user: { id: 'u11', user_metadata: {} } }); await flush(); await flush();
    assert.equal(b.DL.Avatar.atual(), 'marina', 'reboot logado mantém a skin do visitante');
    assert.equal(b.DL.meuLook().shirt, '#e75480'); assert.equal(b.DL.meuLook().outerwear, 'college');
    assert.equal(b.user().user_metadata.skin, 'marina', 'a skin herdada sincroniza na conta (Avatar.salvar)');
    const c = boot({ storage, user: b.user() }); await flush(); await flush();
    assert.equal(c.DL.Avatar.atual(), 'marina', 'reboot de novo: continua');
    assert.equal(c.DL.meuLook().shirt, '#e75480');
    // conta com skin própria no metadata não é afetada
    const st2 = new Map();
    const v = boot({ storage: st2, offline: true }); await flush();
    await v.DL.Avatar.salvar('marina');
    const d = boot({ storage: st2, user: { id: 'u12', user_metadata: { skin: 'theo' } } }); await flush(); await flush();
    assert.equal(d.DL.Avatar.atual(), 'theo', 'skin do metadata da conta prevalece');
    assert.equal(d.user().user_metadata.skin, 'theo', 'e não é sobrescrita');
    // conta com cache próprio não é afetada
    const st3 = new Map();
    const e1 = boot({ storage: st3, user: { id: 'u13', user_metadata: {} } }); await flush();
    await e1.DL.Avatar.salvar('bia');
    const e2 = boot({ storage: st3, user: { id: 'u13', user_metadata: {} } }); await flush(); await flush();
    assert.equal(e2.DL.Avatar.atual(), 'bia', 'cache da própria conta prevalece');
  }
  { // ordem real do index.html: avatar.js ANTES de avatar-editor.js; com sessão já salva, DL.Supa.pronto
    // resolve entre um script e outro (reproduzido no Edge com o supabase-js real: AvatarEditor ainda não existia)
    const storage = new Map();
    const a = boot({ storage, user: { id: 'u14', user_metadata: {} } }); await flush();
    await a.E.salvar('player', { shirt: '#e75480', outerwear: 'puffer' });
    const user = a.user(), doc = { readyState: 'loading', handlers: [], addEventListener(ev, fn) { if (ev === 'DOMContentLoaded') this.handlers.push(fn); } };
    const DL = { T: 16, Supa: { pronto: Promise.resolve({ client: { auth: { onAuthStateChange() {}, getSession: async () => ({ data: { session: { user } } }), updateUser: async () => ({ data: { user } }) } }, user }) },
      makeSheet: (look) => ({ look }) };
    const context = vm.createContext({ window: { DL, addEventListener() {} }, console, setTimeout, document: doc,
      localStorage: { getItem: (k) => storage.get(k) || null, setItem: (k, v) => storage.set(k, v), removeItem: (k) => storage.delete(k) } });
    vm.runInContext(read('engine/world.js'), context);
    vm.runInContext(read('avatar.js'), context);
    await flush(); await flush();                       // a sessão resolve antes do próximo <script>
    vm.runInContext(read('avatar-editor.js'), context);
    doc.readyState = 'interactive'; for (const fn of doc.handlers) fn();
    await flush(); await flush();
    assert.equal(DL.meuLook().outerwear, 'puffer', 'boot com sessão salva carrega a roupa mesmo com avatar-editor.js depois');
    assert.equal(DL.meuLook().shirt, '#e75480');
  }
  console.log('avatar-persistencia: Auth sem user, logout, reinício (visitante e logado) e DL.meuLook OK');
})().catch((e) => { console.error(e); process.exitCode = 1; });
