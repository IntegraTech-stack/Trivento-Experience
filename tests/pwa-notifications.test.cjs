'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
function setup({ permission = 'default', supported = true, saved = false } = {}) {
  const storage = new Map(saved ? [['trivento-notifications-v1', '1']] : []);
  const sent = [], events = {};
  let requests = 0;
  const document = { visibilityState: 'hidden' };
  const Notification = { permission, async requestPermission() { requests++; this.permission = permission === 'denied' ? 'denied' : 'granted'; return this.permission; } };
  const reg = { active: {}, async showNotification(...args) { sent.push(args); } };
  const window = { isSecureContext: supported, Notification, ServiceWorkerRegistration: { prototype: { showNotification() {} } },
    DL: { Online: { Realtime: { on(e, f) { events[e] = f; } } } } };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'assets/js/ui/pwa-notifications.js'), 'utf8'), {
    window, document, Notification, navigator: { serviceWorker: { async getRegistration() { return reg; } } },
    localStorage: { getItem: (k) => storage.get(k), setItem: (k, v) => storage.set(k, v) }
  });
  return { api: window.DL.Notifications, document, sent, events, requests: () => requests, storage };
}
const flush = () => new Promise((resolve) => setImmediate(resolve));
test('nenhuma permissão automática; gesto ativa e teste usa notificação persistente', async () => {
  const f = setup(); assert.equal(f.requests(), 0); assert.equal(f.api.state().enabled, false);
  await f.api.activate(); assert.equal(f.requests(), 1); assert.equal(f.api.state().enabled, true);
  assert.equal(await f.api.test(), true); assert.equal(f.sent.length, 1);
  assert.equal(f.sent[0][1].data.url, '/');
});
test('negação e navegador indisponível nunca enviam notificações', async () => {
  const denied = setup({ permission: 'denied' }); await assert.rejects(denied.api.activate(), /bloqueadas/);
  assert.equal(await denied.api.test(), false);
  const missing = setup({ supported: false }); await assert.rejects(missing.api.activate(), /não oferece/);
  assert.equal(missing.requests(), 0);
});
test('entrada real só avisa em segundo plano, com adesão e limite de frequência', async () => {
  const f = setup({ permission: 'granted', saved: true });
  f.events.entrou({ minha: true }); await flush(); assert.equal(f.sent.length, 0);
  f.document.visibilityState = 'visible'; f.events.entrou({ minha: false }); await flush(); assert.equal(f.sent.length, 0);
  f.document.visibilityState = 'hidden';
  f.events.entrou({ minha: false }); f.events.entrou({ minha: false }); await flush();
  assert.equal(f.sent.length, 1);
  f.events.entrou({ minha: false }); await flush(); assert.equal(f.sent.length, 1);
  const off = setup({ permission: 'granted' }); off.events.entrou({ minha: false }); await flush(); assert.equal(off.sent.length, 0);
});
test('clique reutiliza aba do jogo e ignora URL externa nos dados', async () => {
  const handlers = {}; let focused = 0, opened = 0;
  const self = { location: { origin: 'https://trivento.test' }, addEventListener: (e, f) => handlers[e] = f,
    clients: { matchAll: async () => [{ url: 'https://trivento.test/termos.html', focus() { throw Error('wrong tab'); } }, { url: 'https://trivento.test/', focus() { focused++; } }], openWindow(url) { assert.equal(url, '/'); opened++; } } };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), { self, URL, Set });
  let pending;
  const event = { notification: { close() {}, data: { url: 'https://evil.test/' } }, waitUntil(p) { pending = p; } };
  handlers.notificationclick(event); await pending; assert.equal(focused, 1); assert.equal(opened, 0);
  self.clients.matchAll = async () => []; handlers.notificationclick(event); await pending; assert.equal(opened, 1);
});
