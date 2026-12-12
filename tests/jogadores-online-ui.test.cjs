/* node tests/jogadores-online-ui.test.cjs — Comportamento da UI Jogadores Online (embutida e modal) */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.join(__dirname, '..');
const uiCodigo = fs.readFileSync(path.join(raiz, 'assets/js/ui/jogadores-online.js'), 'utf8');

function criarDom() {
  const byId = new Map();
  class FakeClassList {
    constructor(el) { this.el = el; this.set = new Set(); }
    add(...cls) { for (const c of cls) if (c) this.set.add(c); }
    remove(...cls) { for (const c of cls) this.set.delete(c); }
    toggle(c, force) {
      if (force === undefined) {
        if (this.set.has(c)) { this.set.delete(c); return false; }
        this.set.add(c); return true;
      }
      if (force) this.set.add(c); else this.set.delete(c);
      return !!force;
    }
    contains(c) { return this.set.has(c); }
  }

  class FakeEl {
    constructor(tag) {
      this.tagName = String(tag || 'DIV').toUpperCase();
      this.children = [];
      this.parentNode = null;
      this.attrs = {};
      this.dataset = {};
      this.style = { setProperty(k, v) { this[k] = v; } };
      this.listeners = new Map();
      this.classList = new FakeClassList(this);
      this.hidden = false;
      this.value = '';
      this.width = 0;
      this.height = 0;
      this._text = '';
      this._id = '';
      this.focused = false;
    }
    set id(v) { this._id = v; if (v) byId.set(v, this); }
    get id() { return this._id; }
    set className(v) { this.classList.set = new Set(String(v || '').split(/\s+/).filter(Boolean)); }
    get className() { return Array.from(this.classList.set).join(' '); }
    set textContent(v) { this._text = String(v == null ? '' : v); }
    get textContent() {
      if (this.children.length === 0) return this._text;
      return this._text + this.children.map((c) => c.textContent).join('');
    }
    get firstChild() { return this.children[0] || null; }
    get isConnected() { return !!this.parentNode; }
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = v; }
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
    appendChild(ch) { ch.parentNode = this; this.children.push(ch); return ch; }
    insertBefore(ch, ref) {
      ch.parentNode = this;
      const idx = ref ? this.children.indexOf(ref) : -1;
      if (idx >= 0) this.children.splice(idx, 0, ch);
      else this.children.push(ch);
      return ch;
    }
    replaceChild(next, old) {
      const idx = this.children.indexOf(old);
      if (idx < 0) return this.appendChild(next);
      old.parentNode = null;
      next.parentNode = this;
      this.children[idx] = next;
      return old;
    }
    removeChild(ch) {
      const i = this.children.indexOf(ch);
      if (i >= 0) { this.children.splice(i, 1); ch.parentNode = null; }
      return ch;
    }
    focus() { this.focused = true; document.activeElement = this; }
    addEventListener(ev, fn) {
      if (!this.listeners.has(ev)) this.listeners.set(ev, []);
      this.listeners.get(ev).push(fn);
    }
    dispatch(ev, payload = {}) {
      const e = Object.assign({
        target: this,
        preventDefault() {},
        stopImmediatePropagation() { this._stopped = true; },
      }, payload);
      for (const fn of (this.listeners.get(ev) || [])) fn(e);
      return e;
    }
    findAll(pred, acc = []) {
      if (pred(this)) acc.push(this);
      for (const ch of this.children) ch.findAll(pred, acc);
      return acc;
    }
    find(pred) {
      if (pred(this)) return this;
      for (const ch of this.children) {
        const hit = ch.find(pred);
        if (hit) return hit;
      }
      return null;
    }
  }

  const body = new FakeEl('body');
  const windowListeners = new Map();
  const document = {
    body,
    activeElement: null,
    createElement: (t) => new FakeEl(t),
    createTextNode: (t) => {
      const n = new FakeEl('#text');
      n.textContent = t;
      return n;
    },
    getElementById: (id) => byId.get(id) || null,
  };
  const windowObj = {
    document,
    addEventListener(ev, fn) {
      if (!windowListeners.has(ev)) windowListeners.set(ev, []);
      windowListeners.get(ev).push(fn);
    },
    dispatch(ev, payload = {}) {
      const e = Object.assign({
        preventDefault() {},
        stopImmediatePropagation() { this._stopped = true; },
      }, payload);
      for (const fn of (windowListeners.get(ev) || [])) fn(e);
      return e;
    },
  };
  return { document, windowObj, body };
}

function criarLobbyMock(inicial) {
  let lista = inicial.slice();
  let conectado = true;
  let salaAtual = 'polo1:praca';
  const listeners = new Map();

  function emit(ev, arg) {
    for (const fn of (listeners.get(ev) || [])) fn(arg);
  }

  return {
    salaAtual: () => salaAtual,
    setSala: (s) => { salaAtual = s; },
    setConectado: (v) => { conectado = v; emit('conexao', { pronta: v }); },
    entrar: (p) => { lista = lista.concat([p]); emit('entrou', p); emit('mudou', lista.slice()); },
    sair: (id) => {
      const saiu = lista.find((p) => p.id === id);
      lista = lista.filter((p) => p.id !== id);
      if (saiu) emit('saiu', saiu);
      emit('mudou', lista.slice());
    },
    api: {
      jogadores: () => lista.slice(),
      total: () => lista.length,
      naMinhaSala: () => lista.filter((p) => p.sala === salaAtual),
      conectado: () => conectado,
      nomeMapa: (id) => ({ praca: 'Praça Jovem', 'faculdade-sala3': 'Sala 3', lago: 'Lago' }[id] || id),
      on(ev, fn) {
        if (!listeners.has(ev)) listeners.set(ev, []);
        listeners.get(ev).push(fn);
        return () => {
          const arr = listeners.get(ev) || [];
          const i = arr.indexOf(fn);
          if (i >= 0) arr.splice(i, 1);
        };
      },
      listenerCount: (ev) => (listeners.get(ev) || []).length,
    },
  };
}

function montarAmbiente(jogadoresIniciais) {
  const { document, windowObj, body } = criarDom();
  const lobbyMock = criarLobbyMock(jogadoresIniciais);
  const avataresDesenhados = [];
  const academicoCalls = [];
  let keysCleared = 0;

  windowObj.DL = {
    game: {
      locked: false,
      keys: { clear() { keysCleared += 1; } },
    },
    Avatar: {
      desenharRetrato(canvas, skin) {
        avataresDesenhados.push({ canvas, skin });
      },
    },
    Academico: {
      badge(el, p) {
        academicoCalls.push(p.id);
        el.hidden = !p.curso;
        el.textContent = p.curso ? `${p.curso} · ${p.periodo || 1}º` : '';
      },
    },
    Atleticas: {
      get(id) {
        return id === 'lobos' ? { completo: 'Atlética Lobos', cores: { fundo: '#111', borda: '#222' } } : null;
      },
    },
    Online: {
      Realtime: { sala: () => lobbyMock.salaAtual() },
      Lobby: lobbyMock.api,
    },
  };

  const timeouts = new Map();
  const intervals = new Map();
  let nextTimerId = 1;
  const ctx = vm.createContext({
    window: windowObj,
    document,
    setTimeout: (fn) => { const id = nextTimerId++; timeouts.set(id, fn); return id; },
    clearTimeout: (id) => { timeouts.delete(id); },
    setInterval: (fn) => { const id = nextTimerId++; intervals.set(id, fn); return id; },
    clearInterval: (id) => { intervals.delete(id); },
    Date,
    Math,
    Number,
    String,
    Array,
    Set,
    Map,
  });

  vm.runInContext(uiCodigo, ctx);
  return {
    DL: windowObj.DL,
    document,
    windowObj,
    body,
    lobbyMock,
    avataresDesenhados,
    academicoCalls,
    getKeysCleared: () => keysCleared,
    activeTimerCount: () => timeouts.size + intervals.size,
    flushTimeouts() {
      const fns = Array.from(timeouts.entries());
      timeouts.clear();
      for (const [, fn] of fns) fn();
    },
  };
}

const BASE_JOGADORES = [
  { id: 'u1', apelido: 'Abner', skin: 'padrao', av: 'padrao', desde: Date.now() - 120000, sala: 'polo1:praca', mapa: 'praca', status: 'jogando', minha: true, curso: 'ADS', periodo: 3, atletica: 'lobos' },
  { id: 'u2', apelido: 'Pedro', skin: 'skate', av: 'skate', desde: Date.now() - 60000, sala: 'polo1:praca', mapa: 'praca', status: 'jogando', minha: false, curso: 'Vet' },
  { id: 'u3', apelido: 'Lucas', skin: 'nerd', av: 'nerd', desde: Date.now() - 300000, sala: 'polo1:lago', mapa: 'lago', status: 'ausente', minha: false },
];

// 1. Modo embutido: montar(view) -> cleanup()
{
  const env = montarAmbiente(BASE_JOGADORES);
  const view = env.document.createElement('div');
  env.body.appendChild(view);

  const cleanup = env.DL.JogadoresOnline.montar(view);
  assert.strictEqual(typeof cleanup, 'function', 'montar(view) deve retornar função cleanup');
  assert.strictEqual(env.DL.game.locked, false, 'montar embutido não deve mexer em DL.game.locked');
  assert.strictEqual(env.document.getElementById('jogadoresOnlineOverlay'), null, 'não deve criar overlay modal');

  const panel = view.find((n) => n.classList.contains('jo-panel--embedded'));
  assert(panel, 'deve montar .jo-panel--embedded dentro de view');
  assert(panel.textContent.includes('3 online'), 'deve exibir total de jogadores online');
  assert(panel.textContent.includes('Na minha sala2'), 'deve exibir seção Na minha sala com 2 jogadores');
  assert(panel.textContent.includes('Você'), 'deve identificar o próprio jogador como Você');
  assert(env.avataresDesenhados.length >= 3, 'deve desenhar avatares via DL.Avatar.desenharRetrato');

  // Foco em um card deve ser preservado após re-render em tempo real
  const roomGrid = panel.findAll((n) => n.classList.contains('jo-grid'))[0];
  const abnerCard = roomGrid.find((n) => n.classList.contains('jo-card') && n.textContent.includes('Abner'));
  abnerCard.focus();
  assert.strictEqual(env.document.activeElement, abnerCard);

  // Atualização em tempo real: entrou e saiu
  env.lobbyMock.entrar({
    id: 'u4', apelido: 'Gabriel', skin: 'padrao', desde: Date.now(),
    sala: 'polo1:praca', mapa: 'praca', status: 'jogando', minha: false,
  });
  assert(env.document.activeElement && env.document.activeElement.textContent.includes('Abner'),
    'foco no card de Abner deve ser preservado após reconcileList');
  assert(panel.textContent.includes('4 online'), 'deve atualizar contador ao entrar jogador');
  assert(panel.textContent.includes('Gabriel'), 'deve exibir novo jogador em tempo real');

  const gabrielCard = panel.find((n) => n.classList.contains('jo-card') && n.textContent.includes('Gabriel'));
  assert(gabrielCard && gabrielCard.classList.contains('is-entering'), 'card recém-chegado deve receber fade-in');

  env.lobbyMock.sair('u3');
  assert(panel.textContent.includes('3 online'), 'deve atualizar contador ao sair jogador');
  const lucasCard = panel.find((n) => n.classList.contains('jo-card') && n.textContent.includes('Lucas'));
  assert(lucasCard && lucasCard.classList.contains('is-leaving'), 'card que saiu deve receber fade-out antes da remoção');

  // Busca por nickname/sala
  const search = panel.find((n) => n.classList.contains('jo-search'));
  search.value = 'Pedro';
  search.dispatch('input');
  env.flushTimeouts();
  const allGrid = panel.findAll((n) => n.classList.contains('jo-grid'))[1];
  assert.strictEqual(allGrid.children.length, 1, 'busca deve filtrar Todos os jogadores');
  assert(allGrid.textContent.includes('Pedro'), 'resultado da busca deve conter Pedro');

  // Detalhes inline ao clicar no jogador + Escape/foco no modo embutido
  const pedroCard = allGrid.find((n) => n.classList.contains('jo-card'));
  pedroCard.focus();
  pedroCard.dispatch('click');
  const detailBox = panel.find((n) => n.classList.contains('jo-detail'));
  assert.strictEqual(detailBox.hidden, false, 'clique no card deve abrir detalhes inline');
  assert(detailBox.textContent.includes('Pedro'), 'detalhe deve mostrar nickname');
  assert(env.academicoCalls.includes('u2'), 'detalhe deve chamar DL.Academico.badge');
  const detailClose = panel.find((n) => n.classList.contains('jo-detail__close'));
  assert.strictEqual(env.document.activeElement, detailClose, 'abrir detalhe deve focar botão fechar');

  const escEv = panel.dispatch('keydown', { key: 'Escape' });
  assert.strictEqual(detailBox.hidden, true, 'Escape no modo embutido deve fechar detalhe inline');
  assert.strictEqual(escEv._stopped, true, 'Escape no detalhe deve interromper propagação');
  assert.strictEqual(env.document.activeElement, pedroCard, 'fechar detalhe deve restaurar foco no card');

  // Cleanup remove DOM, listeners e timers
  cleanup();
  assert.strictEqual(view.children.length, 0, 'cleanup() deve remover painel do container');
  assert.strictEqual(env.lobbyMock.api.listenerCount('entrou'), 0, 'cleanup() deve desinscrever listeners');
  assert.strictEqual(env.activeTimerCount(), 0, 'cleanup() deve limpar todos os timers');
}

// 2. Modo modal: abrir() / Escape / fechar() e preservação de game.locked
{
  const env = montarAmbiente(BASE_JOGADORES);
  env.DL.JogadoresOnline.abrir();
  assert.strictEqual(env.DL.JogadoresOnline.aberto, true, 'abrir() deve marcar aberto = true');
  assert.strictEqual(env.DL.game.locked, true, 'abrir() deve travar DL.game.locked quando destravado');
  assert.strictEqual(env.getKeysCleared(), 1, 'abrir() deve limpar teclas do jogo');

  const overlay = env.document.getElementById('jogadoresOnlineOverlay');
  const firstCard = overlay.find((n) => n.classList.contains('jo-card'));
  firstCard.dispatch('click');
  const detailBox = overlay.find((n) => n.classList.contains('jo-detail'));
  assert.strictEqual(detailBox.hidden, false, 'detalhe deve abrir no modo modal');

  // Primeiro Escape fecha só o detalhe
  env.windowObj.dispatch('keydown', { key: 'Escape' });
  assert.strictEqual(detailBox.hidden, true, 'primeiro Escape deve fechar apenas o detalhe');
  assert.strictEqual(env.DL.JogadoresOnline.aberto, true, 'modal deve permanecer aberto após fechar detalhe');

  // Segundo Escape fecha o modal e destrava o jogo
  env.windowObj.dispatch('keydown', { key: 'Escape' });
  assert.strictEqual(env.DL.JogadoresOnline.aberto, false, 'segundo Escape deve fechar o modal');
  assert.strictEqual(env.DL.game.locked, false, 'fechar() deve destravar quando foi travado pelo próprio modal');

  // Se já estava travado (ex: celular aberto), fechar() não deve destravar
  env.DL.game.locked = true;
  env.DL.JogadoresOnline.abrir();
  env.DL.JogadoresOnline.fechar();
  assert.strictEqual(env.DL.game.locked, true, 'fechar() não deve destravar game.locked se já estava travado antes');
}

// Closing while the same player leaves both lists must cancel every animation.
{
  const env = montarAmbiente(BASE_JOGADORES);
  const view = env.document.createElement('div');
  const cleanup = env.DL.JogadoresOnline.montar(view);
  env.lobbyMock.sair('u2');
  cleanup();
  assert.strictEqual(env.activeTimerCount(), 0, 'cleanup during departure must cancel timers in both lists');
}

console.log('jogadores-online-ui.test.cjs: OK');
