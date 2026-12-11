'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../assets/js/ui/celular-tutorial.js'), 'utf8');
const flush = () => new Promise(setImmediate);
function setup(user = null, cache = {}, storageError = false) {
  const store = new Map(Object.entries(cache)), calls = [], nodes = [], events = {};
  let callback, current = user, opened = false, interval;
  const network = { offline: false };
  class Node {
    constructor() { this.children = []; this.style = {}; this.events = {}; this.classList = { add() {}, remove() {} }; }
    append(...n) { this.children.push(...n); }
    appendChild(n) { this.append(n); }
    insertBefore(n) { this.append(n); }
    remove() { this.removed = true; }
    setAttribute() {}
    addEventListener(e, fn) { this.events[e] = fn; }
    focus() {}
    getBoundingClientRect() { return { left: 20, top: 200, width: 50, height: 60 }; }
    click() { this.events.click({ stopPropagation() {} }); }
  }
  const body = new Node(), anchor = new Node(); anchor.parentNode = body;
  const auth = {
    onAuthStateChange(fn) { callback = fn; },
    async getSession() { return { data: { session: current ? { user: current } : null } }; },
    async updateUser(p) { calls.push(p); return network.offline ? { error: Error('offline') } : {}; },
  };
  const DL = { Supa: { pronto: Promise.resolve({ user, client: { auth } }) }, Celular: {
    abrir() { opened = true; return true; }, podeAbrir: () => true, aberto: () => opened,
    home() {}, abrirApp(id) { calls.push(id); },
  } };
  const window = { DL, innerWidth: 800, addEventListener(e, fn) { events[e] = fn; }, setInterval(fn) { interval = fn; } };
  vm.runInNewContext(source, { window, document: { body, getElementById: (id) => id === 'phoneToggle' ? anchor : null,
    querySelector: () => new Node(), createElement() { const n = new Node(); nodes.push(n); return n; } },
    localStorage: { getItem(k) { if (storageError) throw Error(); return store.get(k); }, setItem(k, v) { if (storageError) throw Error(); store.set(k, v); } },
    setTimeout, Promise });
  return { DL, store, calls, nodes, body, events, network, tick: () => interval(),
    account(u) { current = u; callback('SIGNED_IN', u ? { user: u } : null); },
    click(text) { const n = nodes.filter((n) => n.textContent === text).at(-1); assert.ok(n, text); n.click(); } };
}
test('guia navega apps, volta e conclui com cache e metadata da conta', async () => {
  const s = setup({ id: 'a' }); await flush();
  s.DL.CelularTutorial.iniciar();
  s.click('Avançar'); s.click('Avançar'); assert.ok(s.calls.includes('tarefas'));
  s.click('Avançar'); assert.ok(s.calls.includes('config'));
  s.click('Voltar'); s.click('Avançar'); s.click('Avançar'); assert.ok(s.calls.includes('temas'));
  s.click('Concluir'); await flush();
  assert.equal(s.DL.CelularTutorial.concluido(), true);
  assert.equal(s.store.get('venti-cel-tutorial:a'), 'true');
  assert.equal(s.calls.find((c) => c.data)?.data.celular_tutorial, true);
});
test('pular persiste; troca de conta e logout não herdam conclusão', async () => {
  const s = setup({ id: 'a' }); await flush();
  s.DL.CelularTutorial.iniciar(); s.click('Pular'); await flush();
  s.account({ id: 'b' }); assert.equal(s.DL.CelularTutorial.concluido(), false);
  s.account(null); assert.equal(s.DL.CelularTutorial.concluido(), false);
  s.account({ id: 'a' }); assert.equal(s.DL.CelularTutorial.concluido(), true);
});
test('metadata restaura conclusão e cache local é reenviado no próximo acesso', async () => {
  const s = setup({ id: 'a', user_metadata: { celular_tutorial: true } }); await flush(); s.tick();
  assert.equal(s.DL.CelularTutorial.concluido(), true);
  assert.equal(s.nodes.some((n) => n.textContent === '?' && !n.hidden), false);
  const retry = setup({ id: 'a' }, { 'venti-cel-tutorial:a': 'true' }); await flush();
  assert.equal(retry.calls[0].data.celular_tutorial, true);
});
test('falha remota preserva conclusão e retorno da rede tenta sincronizar', async () => {
  const s = setup({ id: 'a' }); await flush(); s.network.offline = true;
  s.DL.CelularTutorial.iniciar(); s.click('Pular'); await flush();
  assert.equal(s.store.get('venti-cel-tutorial:a'), 'true');
  assert.equal(s.DL.CelularTutorial.concluido(), true);
  s.network.offline = false; s.events.online(); await flush();
  assert.equal(s.calls.filter((c) => c.data).length, 2);
});
test('storage bloqueado não impede tutorial e fechar não marca conclusão', async () => {
  const s = setup(null, {}, true); await flush();
  s.DL.CelularTutorial.iniciar(); s.events['venti:cel-fechou']();
  assert.equal(s.DL.CelularTutorial.concluido(), false);
  s.DL.CelularTutorial.iniciar(); s.click('Pular');
  assert.equal(s.DL.CelularTutorial.concluido(), true);
});
