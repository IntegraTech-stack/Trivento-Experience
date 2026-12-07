/* node tests/chat-sala-ui.test.cjs — UI do Chat da Sala + Balões Habbo + Bloqueio de Controles */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.join(__dirname, '..');
const uiCodigo = fs.readFileSync(path.join(raiz, 'assets/js/ui/chat-sala-ui.js'), 'utf8');
const gameCodigo = fs.readFileSync(path.join(raiz, 'assets/js/game.js'), 'utf8');

function criarDom() {
  const byId = new Map();
  class FakeClassList {
    constructor(el) { this.el = el; this.set = new Set(); }
    add(...cls) { for (const c of cls) this.set.add(c); }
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
      this.tagName = tag.toUpperCase();
      this.children = [];
      this.parentNode = null;
      this.attrs = {};
      this.style = {};
      this.listeners = new Map();
      this.classList = new FakeClassList(this);
      this.hidden = false;
      this.disabled = false;
      this.value = '';
      this.scrollTop = 0;
      this.scrollHeight = 100;
      this.clientHeight = 100;
      this._text = '';
      this._id = '';
    }
    set id(v) { this._id = v; if (v) byId.set(v, this); }
    get id() { return this._id; }
    set className(v) { this.classList.set = new Set(String(v || '').split(/\s+/).filter(Boolean)); }
    get className() { return Array.from(this.classList.set).join(' '); }
    set textContent(v) { this._text = String(v == null ? '' : v); }
    get textContent() { return this._text; }
    get firstChild() { return this.children[0] || null; }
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
    removeChild(ch) {
      const i = this.children.indexOf(ch);
      if (i >= 0) { this.children.splice(i, 1); ch.parentNode = null; }
      return ch;
    }
    remove() { if (this.parentNode) this.parentNode.removeChild(this); }
    addEventListener(ev, fn) {
      if (!this.listeners.has(ev)) this.listeners.set(ev, []);
      this.listeners.get(ev).push(fn);
    }
    dispatch(ev, payload = {}) {
      const e = Object.assign({
        target: this,
        preventDefault() {},
        stopPropagation() { this._stopped = true; },
      }, payload);
      for (const fn of (this.listeners.get(ev) || [])) fn(e);
      return e;
    }
    click() { if (!this.disabled) this.dispatch('click'); }
    focus() { this.dispatch('focus'); }
    blur() { this.dispatch('blur'); }
    getContext() {
      return {
        imageSmoothingEnabled: true,
        fillStyle: '',
        clearRect() {},
        drawImage() {},
        fillRect() {},
      };
    }
    set innerHTML(html) {
      const re = /id="([^"]+)"/g;
      let m;
      while ((m = re.exec(html))) {
        const id = m[1];
        const tag = id.includes('Input') ? 'input' : id.includes('Form') ? 'form' : id.includes('Toggle') || id.includes('Enviar') ? 'button' : 'div';
        const sub = new FakeEl(tag);
        sub.id = id;
        this.appendChild(sub);
      }
    }
    querySelector(sel) {
      if (sel.startsWith('#')) return byId.get(sel.slice(1)) || null;
      if (sel.startsWith('.')) {
        const cls = sel.slice(1);
        return this.children.find((c) => c.classList.contains(cls)) || null;
      }
      const m = sel.match(/^\[data-msg-id="([^"]+)"\]$/);
      if (m) return this.children.find((c) => c.getAttribute('data-msg-id') === m[1]) || null;
      return null;
    }
    querySelectorAll(sel) {
      if (sel.startsWith('.')) {
        const cls = sel.slice(1);
        return this.children.filter((c) => c.classList.contains(cls));
      }
      return [];
    }
  }

  const body = new FakeEl('body');
  const doc = {
    readyState: 'complete',
    body,
    activeElement: null,
    createElement: (tag) => new FakeEl(tag),
    getElementById: (id) => byId.get(id) || null,
  };
  return { byId, body, document: doc };
}

function montarChat({ salaInicial = 'global:aeroporto', enviarResp = null, suportaApagada = true } = {}) {
  const dom = criarDom();
  const chatListeners = new Map();
  const rtListeners = new Map();
  const winListeners = new Map();
  const enviadas = [];
  const digitandoCalls = [];
  let historicoChamado = 0;
  let unsubCount = 0;
  let salaAtual = salaInicial;
  let keysCleared = 0;

  const DL = {
    LOOKS: { player: { skin: '#c98e66', hair: '#1a1210' } },
    makeSheet: () => ({ down: { idle: {} } }),
    Avatar: { look: () => ({ skin: '#c98e66', hair: '#1a1210' }) },
    Supa: { pronto: Promise.resolve({ user: { id: 'u-local' } }) },
    game: {
      keys: { clear() { keysCleared++; } },
      player: { x: 100, y: 120, z: 0, hidden: false },
      scene: {
        worldToScreen: (x, y, z) => ({ x: x - y + 400, y: (x + y) / 2 - z + 200 }),
      },
    },
    Online: {
      Realtime: {
        on(ev, fn) {
          if (!rtListeners.has(ev)) rtListeners.set(ev, []);
          rtListeners.get(ev).push(fn);
        },
      },
      Remotos: {
        ator: (id) => (id === 'u-remoto' ? { x: 200, y: 150, z: 0, hidden: false } : null),
      },
    },
    ChatSala: {
      LIMITE: 150,
      sala: () => salaAtual,
      historico: async () => { historicoChamado++; return []; },
      digitando: (ativo) => { digitandoCalls.push(!!ativo); },
      enviar: async (texto) => {
        enviadas.push(texto);
        if (enviarResp) return enviarResp(texto);
        return { ok: true, msg: { id: 'm-' + enviadas.length, sala: salaAtual, userId: 'u-local', nickname: 'Eu', skin: 'player', texto, tipo: 'chat', minha: true } };
      },
      on(ev, fn) {
        if (!suportaApagada && ev === 'apagada') throw new Error('evento nao suportado');
        if (!chatListeners.has(ev)) chatListeners.set(ev, []);
        chatListeners.get(ev).push(fn);
        return () => { unsubCount++; };
      },
    },
  };

  const windowObj = {
    DL,
    innerWidth: 1280,
    innerHeight: 720,
    addEventListener(ev, fn) {
      if (!winListeners.has(ev)) winListeners.set(ev, []);
      winListeners.get(ev).push(fn);
    },
    removeEventListener(ev, fn) {
      const arr = winListeners.get(ev);
      if (!arr) return;
      const idx = arr.indexOf(fn);
      if (idx >= 0) arr.splice(idx, 1);
    },
  };

  vm.runInNewContext(uiCodigo, {
    window: windowObj,
    document: dom.document,
    setTimeout,
    clearTimeout,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    console,
  }, { filename: 'chat-sala-ui.js' });

  return {
    dom,
    DL,
    enviadas,
    digitandoCalls,
    getHistoricoChamado: () => historicoChamado,
    getUnsubCount: () => unsubCount,
    getKeysCleared: () => keysCleared,
    emitChat(ev, payload) {
      if (ev === 'sala') salaAtual = payload && payload.sala;
      for (const fn of (chatListeners.get(ev) || [])) fn(payload);
    },
    emitWindow(ev) {
      for (const fn of (winListeners.get(ev) || [])) fn({});
    },
  };
}

let ok = 0;
async function testar(nome, fn) {
  await fn();
  ok++;
  console.log('ok -', nome);
}

(async () => {
  await testar('chat efemero comeca limpo, limita a 50 e escapa XSS via textContent', async () => {
    const env = montarChat({ suportaApagada: false });
    await new Promise((r) => setTimeout(r, 10));

    assert.strictEqual(env.getHistoricoChamado(), 0, 'nao consulta historico do servidor');
    const root = env.dom.byId.get('chatSala');
    const lista = env.dom.byId.get('chatSalaLista');
    assert.strictEqual(root.hidden, false);
    assert.ok(env.dom.byId.get('chatSalaVazio').textContent.includes('somem quando você sai'));

    for (let i = 1; i <= 55; i++) {
      env.emitChat('mensagem', { id: 'h' + i, sala: 'global:aeroporto', userId: 'u2', nickname: 'Ana', skin: 'marina', texto: 'msg ' + i, tipo: 'chat', minha: false });
    }
    env.emitChat('mensagem', { id: 'hxss', sala: 'global:aeroporto', userId: 'u2', nickname: '<img src=x>', skin: 'marina', texto: '<script>alert(1)</script>', tipo: 'chat', minha: false });

    const linhas = lista.querySelectorAll('.chat-sala__linha');
    assert.strictEqual(linhas.length, 50, 'limita historico visual a 50 linhas');
    const ultima = linhas[linhas.length - 1];
    assert.strictEqual(ultima.children[0].textContent, '<img src=x>: ');
    assert.strictEqual(ultima.children[1].textContent, '<script>alert(1)</script>');
  });

  await testar('troca de sala, pagehide e desmontar limpam lista, baloes e desinscrevem listeners', async () => {
    const env = montarChat();
    await new Promise((r) => setTimeout(r, 10));
    env.emitChat('mensagem', { id: 'm1', sala: 'global:aeroporto', userId: 'u-remoto', nickname: 'Beto', texto: 'oi', tipo: 'chat' });
    assert.strictEqual(env.dom.byId.get('chatSala').hidden, false);
    assert.strictEqual(env.dom.byId.get('chatSalaLista').querySelectorAll('.chat-sala__linha').length, 1);
    assert.strictEqual(env.dom.byId.get('chatBaloes').children.length, 1);

    // Troca de sala -> comeca limpo
    env.emitChat('sala', { sala: 'global:faculdade' });
    assert.strictEqual(env.dom.byId.get('chatSalaLista').querySelectorAll('.chat-sala__linha').length, 0);
    assert.strictEqual(env.dom.byId.get('chatBaloes').children.length, 0);

    // pagehide -> limpa lista e baloes
    env.emitChat('mensagem', { id: 'm2', sala: 'global:faculdade', userId: 'u-remoto', nickname: 'Beto', texto: 'voltei', tipo: 'chat' });
    env.emitWindow('pagehide');
    assert.strictEqual(env.dom.byId.get('chatSalaLista').querySelectorAll('.chat-sala__linha').length, 0);
    assert.strictEqual(env.dom.byId.get('chatBaloes').children.length, 0);

    // Sair para mapa sem chat -> oculta
    env.emitChat('sala', { sala: null });
    assert.strictEqual(env.dom.byId.get('chatSala').hidden, true);

    // Desmontar -> desinscreve todos os listeners
    env.DL.ChatSalaUI.desmontar();
    assert.ok(env.getUnsubCount() >= 4);
  });

  await testar('mensagem de sistema e baloes estilo Habbo para local e remoto + apagada', async () => {
    const env = montarChat();
    await new Promise((r) => setTimeout(r, 10));

    env.emitChat('mensagem', { id: 's1', sala: 'global:aeroporto', tipo: 'sistema', texto: 'Caio entrou na sala' });
    env.emitChat('mensagem', { id: 'c1', sala: 'global:aeroporto', userId: 'u-remoto', nickname: 'Caio', skin: 'caio', tipo: 'chat', texto: 'Olá!' });
    env.emitChat('mensagem', { id: 'c2', sala: 'global:aeroporto', userId: 'u-local', nickname: 'Eu', skin: 'player', tipo: 'chat', texto: 'Tudo bem?', minha: true });

    const lista = env.dom.byId.get('chatSalaLista');
    const linhas = lista.querySelectorAll('.chat-sala__linha');
    assert.strictEqual(linhas.length, 3);
    assert.ok(linhas[0].classList.contains('chat-sala__linha--sistema'));
    assert.strictEqual(linhas[0].textContent, '[Sistema] Caio entrou na sala');

    const baloes = env.dom.byId.get('chatBaloes');
    assert.strictEqual(baloes.children.length, 2, 'um grupo de baloes por falante');

    env.emitChat('apagada', { id: 'c1' });
    assert.strictEqual(lista.querySelectorAll('.chat-sala__linha').length, 2);
    assert.strictEqual(baloes.children.length, 1, 'balao da mensagem apagada foi removido');
  });

  await testar('minimizar/expandir atualiza badge de nao lidas e foco bloqueia teclado do jogo', async () => {
    const env = montarChat();
    await new Promise((r) => setTimeout(r, 10));

    env.dom.byId.get('chatSalaToggle').click();
    assert.strictEqual(env.dom.byId.get('chatSala').classList.contains('is-minimized'), true);

    env.emitChat('mensagem', { id: 'm9', sala: 'global:aeroporto', userId: 'u-remoto', nickname: 'Caio', tipo: 'chat', texto: 'Oi' });
    assert.strictEqual(env.dom.byId.get('chatSalaBadge').hidden, false);
    assert.strictEqual(env.dom.byId.get('chatSalaBadge').textContent, '1');

    env.dom.byId.get('chatSalaToggle').click();
    assert.strictEqual(env.dom.byId.get('chatSalaBadge').hidden, true);

    const input = env.dom.byId.get('chatSalaInput');
    input.focus();
    assert.strictEqual(env.dom.body.classList.contains('chat-typing'), true);
    assert.strictEqual(env.getKeysCleared(), 1);

    input.value = 'Alô sala';
    let propagou = true;
    input.dispatch('keydown', { key: 'Enter', isComposing: false, stopPropagation() { propagou = false; } });
    await new Promise((r) => setTimeout(r, 10));
    assert.strictEqual(propagou, false);
    assert.deepStrictEqual(env.enviadas, ['Alô sala']);
    assert.strictEqual(input.value, '');

    input.dispatch('keydown', { key: 'Escape', stopPropagation() {} });
    assert.strictEqual(env.dom.body.classList.contains('chat-typing'), false);
  });

  await testar('game.js ignora teclas e movimento enquanto chat-typing esta ativo', async () => {
    const winListeners = new Map();
    let chatTyping = false;
    const DL = {
      T: 16,
      LOOKS: { player: {} },
      buildMap: () => ({ spawn: { x: 80, y: 80 }, portals: [], items: [] }),
      Scene: class {
        constructor() { this.cam = { x: 0, y: 0 }; this.t = 0; }
        stop() {} start() {} resize() {}
        screenDir(ix, iy) { return { x: ix, y: iy }; }
        moveActor(p, dx, dy) { p.x += dx; p.y += dy; }
        addPlayer(_l, x, y, dir) { return { x, y, dir, vx: 0, vy: 0, dist: 0, moving: false }; }
      },
      MAPS: { aeroporto: { id: 'aeroporto', name: 'Aeroporto', spawnDir: 'down' } },
    };
    const fakeEl = {
      className: '', textContent: '', innerHTML: '', hidden: false,
      classList: { toggle() {}, add() {}, remove() {} },
      setAttribute() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [],
    };
    vm.runInNewContext(gameCodigo, {
      window: {
        DL, innerWidth: 1280, innerHeight: 720,
        MutationObserver: class { observe() {} },
        addEventListener(ev, fn) {
          if (!winListeners.has(ev)) winListeners.set(ev, []);
          winListeners.get(ev).push(fn);
        },
      },
      document: {
        title: '', hidden: false, documentElement: {},
        body: { classList: { contains: (c) => c === 'chat-typing' && chatTyping, toggle() {}, add() {}, remove() {} } },
        getElementById: () => fakeEl, querySelector: () => null, addEventListener() {},
      },
      performance: { now: () => 0 }, requestAnimationFrame: () => 0, setTimeout, clearTimeout, console,
    }, { filename: 'game.js' });

    DL.game.loadMap('aeroporto');
    chatTyping = true;
    for (const fn of (winListeners.get('keydown') || [])) {
      fn({ code: 'KeyW', key: 'w', preventDefault() {}, target: {} });
    }
    assert.strictEqual(DL.game.keys.has('up'), false, 'tecla W ignorada enquanto digita no chat');

    const x0 = DL.game.player.x;
    DL.game.keys.add('right');
    DL.game.step(0.1);
    assert.strictEqual(DL.game.player.x, x0, 'jogador nao anda enquanto chat-typing esta ativo');
  });

  await testar('indicador de digitacao envia true/false no input, apaga no blur/envio/limpar e exibe mini-balao', async () => {
    const env = montarChat();
    await new Promise((r) => setTimeout(r, 10));

    const input = env.dom.byId.get('chatSalaInput');
    input.focus();

    // Teclas sem alterar texto nao disparam digitando(true)
    input.dispatch('keydown', { key: 'ArrowLeft', stopPropagation() {} });
    assert.deepStrictEqual(env.digitandoCalls, []);

    // Digitar texto dispara digitando(true)
    input.value = 'oi';
    input.dispatch('input');
    assert.deepStrictEqual(env.digitandoCalls, [true]);

    // Apagar todo o texto dispara digitando(false)
    input.value = '';
    input.dispatch('input');
    assert.deepStrictEqual(env.digitandoCalls, [true, false]);

    // Digitar de novo e enviar com Enter dispara digitando(false)
    input.value = 'tudo bem?';
    input.dispatch('input');
    input.dispatch('keydown', { key: 'Enter', isComposing: false, stopPropagation() {} });
    await new Promise((r) => setTimeout(r, 10));
    assert.deepStrictEqual(env.digitandoCalls, [true, false, true, false]);

    // Evento digitando remoto cria mini-balao com 3 pontinhos e some ao chegar mensagem
    const baloes = env.dom.byId.get('chatBaloes');
    env.emitChat('digitando', { userId: 'u-remoto', digitando: true, minha: false });
    assert.strictEqual(baloes.children.length, 1);
    const mini = baloes.children[0].querySelector('.chat-balao-digitando');
    assert.ok(mini, 'mini-balao de digitacao criado');
    assert.strictEqual(mini.children.length, 3, 'contem 3 pontinhos');

    // Mensagem do mesmo userId remove o mini-balao imediatamente e mostra o balao de fala
    env.emitChat('mensagem', { id: 'msg-r1', sala: 'global:aeroporto', userId: 'u-remoto', nickname: 'Caio', skin: 'caio', tipo: 'chat', texto: 'Cheguei!' });
    assert.strictEqual(baloes.children[0].querySelector('.chat-balao-digitando'), null, 'mini-balao removido ao chegar mensagem');
    assert.ok(baloes.children[0].querySelector('.chat-balao'), 'balao de fala exibido no lugar');

    // Blur garante digitando(false)
    input.value = 'rascunho';
    input.dispatch('input');
    input.blur();
    assert.strictEqual(env.digitandoCalls[env.digitandoCalls.length - 1], false);
  });

  console.log(ok + ' testes ok');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
