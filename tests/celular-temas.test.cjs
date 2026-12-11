'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const repo = path.resolve(__dirname, '..'), src = (p) => fs.readFileSync(path.join(repo, p), 'utf8');
const flush = async () => { await new Promise(setImmediate); await new Promise((r) => setTimeout(r, 5)); };
const prefs = (tema = 'trivento', wallpaper = 'trivento', cor = '#123456') => ({ tema, wallpaper, cor });

function setup({ user = null, cache = {}, erroStorage = false, imagemErro = false, dimensoes = [1200, 600], jpeg = 'data:image/jpeg;base64,YWJj', esperaImagem = false, inicio } = {}) {
  const store = new Map(Object.entries(cache)), eventos = [], chamadas = [], canvases = [], revogadas = [], imagens = [];
  let callback, current = user;
  const f = { erroUpdate: false, esperaUpdate: null };
  class Node {
    constructor(tag = 'div') { this.tagName = tag.toUpperCase(); this.children = []; this.attrs = {}; this.dataset = {}; this.events = {};
      this.style = { setProperty(k, v) { this[k] = v; }, removeProperty(k) { delete this[k]; } }; this.className = '';
      const cls = new Set();
      this.classList = { add: (...a) => a.forEach((c) => cls.add(c)), remove: (...a) => a.forEach((c) => cls.delete(c)),
        toggle: (c, f) => (f === undefined ? (cls.has(c) ? cls.delete(c) : cls.add(c)) : (f ? cls.add(c) : cls.delete(c))),
        contains: (c) => cls.has(c) }; }
    getBoundingClientRect() { return { left: 0, top: 0, width: 320, height: 640, right: 320, bottom: 640 }; }
    insertBefore(n, ref) { n.parentNode = this; const i = ref ? this.children.indexOf(ref) : -1; if (i < 0) this.children.push(n); else this.children.splice(i, 0, n); return n; }
    append(...nodes) { nodes.forEach((n) => { n.parentNode = this; this.children.push(n); }); }
    appendChild(n) { this.append(n); return n; }
    replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
    prepend(n) { this.children.unshift(n); }
    remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter((n) => n !== this); }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return this.attrs[k] || null; }
    addEventListener(k, fn) { (this.events[k] ||= []).push(fn); }
    async fire(k) { for (const fn of this.events[k] || []) await fn({ preventDefault() {} }); }
    focus() {}
    matches(s) {
      if (s === '[data-phone-app]') return !!this.dataset.phoneApp;
      const m = s.match(/^\[data-phone-app="([^"]+)"\]$/); if (m) return this.dataset.phoneApp === m[1];
      if (s.startsWith('.')) return this.className.split(' ').includes(s.slice(1));
      return this.tagName.toLowerCase() === s;
    }
    querySelectorAll(s) { return this.children.flatMap((n) => [...(s.split(',').some((q) => n.matches(q.trim())) ? [n] : []), ...n.querySelectorAll(s)]); }
    querySelector(s) { return this.querySelectorAll(s)[0] || null; }
  }
  const root = new Node(), ids = {}, screen = new Node(); screen.className = 'phone__screen';
  for (const id of ['phoneHome', 'phoneAppView', 'phoneHeader', 'phoneTitle', 'phoneSubtitle', 'phoneBack', 'phoneClose']) ids[id] = new Node();
  const apps = new Node(); apps.className = 'phone__apps'; ids.phoneHome.appendChild(apps);
  const auth = {
    onAuthStateChange(fn) { callback = fn; },
    async getSession() { return { data: { session: current ? { user: current } : null } }; },
    async updateUser(payload) { chamadas.push(payload); if (f.esperaUpdate) await f.esperaUpdate;
      if (f.erroUpdate) return { error: Error('sem rede') };
      current = { ...current, user_metadata: { ...current.user_metadata, ...payload.data } };
      return { data: { user: current } };
    },
  };
  const DL = { game: {} };
  if (user || inicio) DL.Supa = { pronto: inicio || Promise.resolve({ client: { auth }, user }) };
  const winEvents = new Map();
  const window = { DL, dispatchEvent(e) { eventos.push(e); for (const fn of winEvents.get(e.type) || []) fn(e); },
    addEventListener(k, fn) { if (!winEvents.has(k)) winEvents.set(k, new Set()); winEvents.get(k).add(fn); },
    removeEventListener(k, fn) { winEvents.get(k)?.delete(fn); } };
  const document = { documentElement: root, getElementById: (id) => ids[id], querySelector: (s) => s === '.phone__screen' ? screen : null,
    createElement(tag) { const n = new Node(tag);
      if (tag === 'canvas') { canvases.push(n); n.getContext = () => ({ fillRect() {}, drawImage() {} }); n.toDataURL = (tipo, qualidade) => { n.tipo = tipo; n.qualidade = qualidade; return jpeg; }; }
      return n;
    } };
  const context = vm.createContext({ window, document, console: { warn() {}, error() {} }, setTimeout,
    CustomEvent: class { constructor(type, o) { this.type = type; this.detail = o.detail; } },
    URL: { createObjectURL: () => 'blob:imagem', revokeObjectURL: (v) => revogadas.push(v) },
    Image: class { constructor() { imagens.push(this); this.naturalWidth = dimensoes[0]; this.naturalHeight = dimensoes[1]; }
      set src(v) { if (!esperaImagem) queueMicrotask(() => imagemErro ? this.onerror() : this.onload()); } },
    localStorage: { getItem(k) { if (erroStorage) throw Error('bloqueado'); return store.get(k) || null; },
      setItem(k, v) { if (erroStorage) throw Error('quota'); store.set(k, v); }, removeItem(k) { store.delete(k); } },
  });
  vm.runInContext(src('assets/js/celular-temas.js'), context);
  return Object.assign(f, { T: DL.CelularTema, DL, store, root, eventos, chamadas, canvases, revogadas, imagens, ids, apps, winEvents,
    conta(u, evento = 'SIGNED_IN') { current = u; callback(evento, u ? { user: u } : null); },
    eventoAuth(evento, u) { callback(evento, u ? { user: u } : null); },
    auth,
    app() { vm.runInContext(src('assets/js/ui/celular-apps.js'), context); },
  });
}

test('padrão preserva cores/gradiente originais e define contrato global', async () => {
  const f = setup(); await flush();
  assert.equal(f.T.atual().tema, 'padrao'); assert.equal(f.T.atual().wallpaper, 'padrao');
  assert.match(f.root.style['--cel-carcaca'], /#1d292f, #090d13 28%, #101820 72%, #080b10/);
  assert.equal(f.root.style['--cel-acento'], '#56f2b1'); assert.equal(f.root.style['--cel-texto'], '#e4f0ed');
  assert.match(f.root.style['--cel-wallpaper'], /#112735/);
  assert.equal(f.root.attrs['data-cel-tema'], 'padrao');
  assert(f.eventos.some((e) => e.type === 'venti:cel-tema'));
  assert.equal(f.T.temas().find((t) => t.id === 'trivento').acento, '#fe0178');
  assert.equal(f.T.temas().find((t) => t.id === 'serra-dourada').carcaca, '#0b5a3c');
});

test('aplicar é imediato, parcial, valida IDs/cor e persiste offline', async () => {
  const f = setup(); await flush();
  f.T.aplicar({ tema: 'trivento' });
  assert.equal(f.root.style['--cel-acento'], '#fe0178');
  assert.equal(JSON.parse(f.store.get('venti-cel-tema:local')).tema, 'trivento');
  f.T.aplicar({ wallpaper: 'serra-dourada' }); assert.equal(f.T.atual().tema, 'trivento');
  f.T.aplicar({ tema: 'custom', cor: '#ABCDEF' }); assert.equal(f.root.style['--cel-carcaca'], '#abcdef');
  for (const v of [{ tema: 'url(evil)' }, { wallpaper: 'https://evil' }, { cor: 'red' }, { cor: '#111;url(x)' }, null]) f.T.aplicar(v);
  assert.equal(f.T.atual().tema, 'custom'); assert.equal(f.T.cor(), '#abcdef');
  const recarga = setup({ cache: Object.fromEntries(f.store) }); assert.equal(recarga.T.atual().tema, 'custom');
  assert.equal(f.chamadas.length, 0);
});

test('metadata carrega no login e salva só IDs/cor sem alterar skin', async () => {
  const f = setup({ user: { id: 'u1', user_metadata: { skin: 'marina', celular_tema: prefs() } } }); await flush();
  assert.equal(f.T.atual().tema, 'trivento');
  // (os fundos antigos, como 'ondas', saíram: agora vêm da Trivento Shop; um id antigo vira o Original)
  f.T.aplicar({ tema: 'serra-dourada', wallpaper: 'ondas' }); await flush();
  assert.deepEqual(Object.keys(f.chamadas[0].data), ['celular_tema']);
  assert.deepEqual(JSON.parse(JSON.stringify(f.chamadas[0].data.celular_tema)), prefs('serra-dourada', 'padrao'));
  assert.equal(JSON.parse(f.store.get('venti-cel-tema:u1')).pendente, false);
});

test('isolamento: conta nova e logout não herdam imagem/cor de outra conta', async () => {
  const f = setup({ user: { id: 'u1', user_metadata: { celular_tema: prefs() } },
    cache: { 'venti-cel-imagem:u1': 'data:image/jpeg;base64,YWJj' } }); await flush();
  assert(f.T.temFoto());
  f.conta({ id: 'u2', user_metadata: {} }); await flush();
  assert.equal(f.T.atual().tema, 'padrao'); assert.equal(f.T.temFoto(), false);
  f.T.aplicar({ tema: 'oceano' }); await flush();
  assert.equal(JSON.parse(f.store.get('venti-cel-tema:u2')).tema, 'oceano');
  assert.equal(JSON.parse(f.store.get('venti-cel-tema:u1')).tema, 'trivento');
  f.conta(null); await flush(); assert.equal(f.T.atual().tema, 'padrao');
});

test('upload rasteriza em JPEG de 400px, só local, com preview e remoção', async () => {
  const f = setup({ user: { id: 'u1', user_metadata: {} } }); await flush();
  await f.T.imagem({ type: 'image/png', size: 1000 }); await flush();
  assert.equal(f.canvases[0].width, 400); assert.equal(f.canvases[0].height, 200);
  assert.equal(f.canvases[0].tipo, 'image/jpeg'); assert.equal(f.canvases[0].qualidade, 0.82);
  assert.equal(f.store.get('venti-cel-imagem:u1'), 'data:image/jpeg;base64,YWJj');
  assert.equal(f.T.atual().wallpaper, 'custom'); assert.match(f.T.previaImagem(), /^url\(/);
  assert.match(f.root.style['--cel-wallpaper'], /^url\(/); assert.equal(f.revogadas.length, 1);
  assert(!JSON.stringify(f.chamadas).includes('base64')); assert.equal(f.chamadas[0].data.celular_tema.wallpaper, 'custom');
  f.T.aplicar({ wallpaper: 'ondas' }); f.T.removerImagem(); assert.equal(f.T.temFoto(), false);
  f.T.aplicar({ wallpaper: 'custom' }); f.T.removerImagem(); assert.equal(f.T.atual().wallpaper, 'padrao');
});

test('rejeita arquivo inválido, grande, imagem quebrada e quota; revoga URL', async () => {
  const f = setup(); await flush();
  for (const file of [null, { type: 'text/html', size: 20 }, { type: 'image/png', size: 0 }, { type: 'image/png', size: 6 * 1024 * 1024 }]) await assert.rejects(f.T.imagem(file));
  for (const op of [{ imagemErro: true }, { dimensoes: [10000, 10000] }, { jpeg: 'data:image/jpeg;base64,' + 'a'.repeat(400000) }, { erroStorage: true }]) {
    const g = setup(op); await flush();
    await assert.rejects(g.T.imagem({ type: 'image/png', size: 20 })); assert.equal(g.revogadas.length, 1);
  }
});

test('upload atrasado não vaza para outra conta', async () => {
  const f = setup({ user: { id: 'u1', user_metadata: {} }, esperaImagem: true }); await flush();
  const p = f.T.imagem({ type: 'image/jpeg', size: 20 });
  f.conta({ id: 'u2', user_metadata: {} }); await flush(); f.imagens[0].onload();
  await assert.rejects(p, /conta ou preferência mudou/); assert.equal(f.store.has('venti-cel-imagem:u2'), false);
});

test('falha de rede mantém pendência local e login tenta novamente; metadata maliciosa não vira CSS', async () => {
  const f = setup({ user: { id: 'u1', user_metadata: {} } }); await flush();
  f.erroUpdate = true; f.T.aplicar({ tema: 'trivento' }); await flush();
  assert.equal(JSON.parse(f.store.get('venti-cel-tema:u1')).pendente, true);
  const g = setup({ user: { id: 'u1', user_metadata: { celular_tema: prefs('oceano', 'ondas') } }, cache: Object.fromEntries(f.store) });
  await flush(); assert.equal(g.T.atual().tema, 'trivento'); assert.equal(g.chamadas.length, 1);
  const ruim = setup({ user: { id: 'u3', user_metadata: { celular_tema: prefs('custom', 'url(https://evil)', 'red') } } });
  await flush(); assert.equal(ruim.T.atual().tema, 'padrao'); assert(!ruim.root.style['--cel-wallpaper'].includes('evil'));
});

test('escolhas rápidas mantêm ordem; troca de conta cancela operações na fila', async () => {
  const f = setup({ user: { id: 'u1', user_metadata: {} } }); await flush();
  f.T.aplicar({ tema: 'trivento' }); f.T.aplicar({ tema: 'lavanda' }); await flush();
  assert.equal(f.chamadas.at(-1).data.celular_tema.tema, 'lavanda'); assert.equal(f.T.atual().tema, 'lavanda');
  f.T.aplicar({ tema: 'oceano' }); f.conta({ id: 'u2', user_metadata: {} }); await flush();
  assert.equal(f.T.atual().tema, 'padrao'); assert(!f.chamadas.some((p) => p.data.celular_tema.tema === 'oceano'));
});

test('escolha antes da sessão pronta prevalece e evento Auth atrasado não desfaz a mais nova', async () => {
  let resolve;
  const inicio = new Promise((r) => { resolve = r; });
  const user = { id: 'u1', user_metadata: { celular_tema: prefs('oceano', 'ondas') } };
  const f = setup({ user, inicio });
  f.T.aplicar({ tema: 'lavanda', wallpaper: 'anoitecer' });
  resolve({ client: { auth: f.auth }, user }); await flush();
  assert.equal(f.T.atual().tema, 'lavanda');
  assert.equal(f.chamadas.at(-1).data.celular_tema.tema, 'lavanda');
  f.eventoAuth('USER_UPDATED', user); await flush();
  assert.equal(f.T.atual().tema, 'lavanda', 'confere sessão atual em vez de carregar evento antigo');
});

test('app Temas registra botão, escolhas, cor, preview e remove listener ao voltar', async () => {
  const f = setup(); await flush(); f.app();
  const button = f.apps.querySelector('[data-phone-app="temas"]'); assert(button);
  await button.fire('click');
  assert.equal(f.ids.phoneTitle.textContent, 'Temas');
  const opcoes = f.ids.phoneAppView.querySelectorAll('.cel-temas__opcao'); assert(opcoes.length >= 10);
  await opcoes[1].fire('click'); assert.equal(f.T.atual().tema, 'trivento');
  assert.equal(opcoes[1].getAttribute('aria-pressed'), 'true');
  const cor = f.ids.phoneAppView.querySelectorAll('input').find((n) => n.type === 'color');
  cor.value = '#778899'; await cor.fire('change'); assert.equal(f.T.cor(), '#778899');
  const arquivo = f.ids.phoneAppView.querySelectorAll('input').find((n) => n.type === 'file');
  arquivo.files = [{ type: 'image/png', size: 100 }]; await arquivo.fire('change');
  assert.equal(f.T.temFoto(), true); assert.equal(f.ids.phoneAppView.querySelector('.cel-temas__foto').hidden, false);
  await f.ids.phoneBack.fire('click'); assert.equal(f.winEvents.get('venti:cel-tema').size, 0);
});

test('novos temas (dark, light, neon, cyberpunk, glass) aplicam tokens, prévia ao vivo e persistem', async () => {
  const f = setup({ user: { id: 'u9', user_metadata: {} } }); await flush(); f.app();
  const ids = f.T.temas().map((t) => t.id);
  for (const id of ['padrao', 'trivento', 'serra-dourada', 'oceano', 'lavanda', 'ambar', 'dark', 'light', 'neon', 'cyberpunk', 'glass', 'custom']) {
    assert(ids.includes(id), 'tema ausente: ' + id);
  }
  await f.apps.querySelector('[data-phone-app="temas"]').fire('click');
  const preview = f.ids.phoneAppView.querySelector('.cel-temas__preview');
  const badge = f.ids.phoneAppView.querySelector('.cel-temas__preview-badge');
  assert(preview && badge, 'prévia ao vivo deve existir');

  for (const [id, nome] of [['dark', 'Dark'], ['light', 'Light'], ['neon', 'Neon'], ['cyberpunk', 'Cyberpunk'], ['glass', 'Glass']]) {
    f.T.aplicar({ tema: id });
    assert.equal(f.root.attrs['data-cel-tema'], id);
    assert.equal(badge.textContent, nome);
    assert(f.root.style['--cel-superficie'], 'falta --cel-superficie em ' + id);
    assert(f.root.style['--cel-borda'], 'falta --cel-borda em ' + id);
    assert(f.root.style['--cel-blur'], 'falta --cel-blur em ' + id);
  }
  await flush();
  assert.equal(f.chamadas.at(-1).data.celular_tema.tema, 'glass');
  assert.equal(JSON.parse(f.store.get('venti-cel-tema:u9')).tema, 'glass');
  await f.ids.phoneBack.fire('click');
  assert.equal(f.winEvents.get('venti:cel-tema').size, 0);
});
