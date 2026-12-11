// A roupa personalizada sobrevive a reinício do jogo e a eventos de Auth sem user (só o logout real apaga).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = (name) => fs.readFileSync('assets/js/' + name, 'utf8');
const flush = async () => { await new Promise(setImmediate); await new Promise((r) => setTimeout(r, 0)); };

// um "boot" do jogo: módulos novos num vm novo, com o localStorage (e a conta) que vierem de fora
function boot({ storage = new Map(), user = null, offline = false } = {}) {
  let currentUser = user;
  const authCallbacks = new Set();
  const client = {
    auth: {
      onAuthStateChange(fn) { authCallbacks.add(fn); return { data: { subscription: { unsubscribe() {} } } }; },
      async getSession() { return { data: { session: currentUser && { user: currentUser } } }; },
      async updateUser(payload) {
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
  console.log('avatar-persistencia: Auth sem user, logout, reinício (visitante e logado) e DL.meuLook OK');
})().catch((e) => { console.error(e); process.exitCode = 1; });
