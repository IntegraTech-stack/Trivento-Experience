'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const criarDom = require('./helpers/ui-dom.cjs');
const dom = criarDom(), callbacks = {}, keys = {}, portraits = [];
const canvas = new dom.El('canvas'); canvas.id = 'game'; dom.document.body.appendChild(canvas);
const pessoa = { id: 'remote', minha: false, apelido: '<img onerror=alert(1)>', skin: 'marina', curso: 'ads', periodo: 4,
  email: 'privado@example.com', ra: '123456', whatsapp: '99999999999' };
const scene = { S: 2, dpr: 2, mapW: 1000, mapH: 1000, remoteActors: [], drawables: [],
  worldToScreen: (x, y, z) => ({ x, y: y - z }) };
const DL = { LOOKS: { player: {} }, makeSheet: () => ({}),
  Actor: class { constructor(look, x, y) { Object.assign(this, { look, x, y, z: 0 }); } },
  game: { scene, locked: false, keys: { clear() { keys.cleared = true; } } },
  Avatar: { look: () => ({}), desenharRetrato: (c, id) => portraits.push(id) },
  Online: { Realtime: { on: (e, fn) => { (callbacks[e] ||= []).push(fn); }, jogadores: () => [pessoa] } } };
const window = { DL, addEventListener: (e, fn) => { (keys[e] ||= []).push(fn); } };
const context = vm.createContext({ window, document: dom.document, setTimeout, performance: { now: () => 1000 }, console });
for (const f of ['academico.js', 'online/jogadores-remotos.js', 'ui/perfil-publico.js']) {
  vm.runInContext(fs.readFileSync('assets/js/' + f, 'utf8'), context);
}
const emit = (event, p) => (callbacks[event] || []).forEach((fn) => fn(p));
const R = DL.Online.Remotos;
R.conectar(scene);
emit('pos', { id: 'remote', x: 100, y: 100, dir: 'down', moving: false, t: 1 });
const actor = scene.remoteActors[0];
assert.equal(R.perfilEm(scene, 100, 80).id, 'remote', 'hit test usa a projeção e escala CSS');
assert.equal(R.perfilEm(scene, 200, 200), null);
assert.equal(R.perfilEm(scene, 100, 80).email, undefined, 'API de hit não devolve dados privados');
actor.hidden = true; assert.equal(R.perfilEm(scene, 100, 80), null); actor.hidden = false;
scene.iso = true; scene.pickAt = () => ({ kind: 'parede' });
assert.equal(R.perfilEm(scene, 100, 80), null, 'objeto em frente bloqueia o clique');
scene.pickAt = () => actor;
let movement = 0;
canvas.addEventListener('pointerdown', () => movement++);
canvas.dispatch('pointermove', { clientX: 100, clientY: 80, pointerType: 'mouse' });
assert(canvas.classList.contains('perfil-publico-alvo'));
const down = canvas.dispatch('pointerdown', { clientX: 100, clientY: 80, pointerType: 'touch' });
assert(down.defaultPrevented && down.stopped);
assert.equal(movement, 0, 'não inicia joystick/câmera ao tocar em outro jogador');
assert(DL.PerfilPublico.aberto && DL.game.locked && keys.cleared);
assert.equal(portraits.at(-1), 'marina');
const modal = dom.document.querySelector('.perfil-publico');
assert.equal(modal.querySelector('h2').textContent, pessoa.apelido, 'apelido é texto literal');
assert.equal(modal.querySelector('span').textContent, '[ADS • 4º Período]');
assert(!/email|whatsapp|123456|privado@example/.test(modal.markup));
assert.equal(modal.querySelectorAll('button').length, 1, 'sem controles privados');
emit('atualizou', { ...pessoa, curso: null, periodo: null, skin: 'bia' });
assert.equal(modal.querySelector('span').textContent, '[DESENVOLVEDOR]'); assert.equal(portraits.at(-1), 'bia');
const esc = { key: 'Escape', preventDefault() {}, stopImmediatePropagation() {} };
keys.keydown.forEach((fn) => fn(esc)); assert(!DL.PerfilPublico.aberto && !DL.game.locked);
// Fora de um personagem, eventos do mapa continuam chegando.
scene.pickAt = () => null;
canvas.dispatch('pointerdown', { clientX: 200, clientY: 200 }); assert.equal(movement, 1);
scene.pickAt = () => actor;
DL.game.locked = true;
canvas.dispatch('pointerdown', { clientX: 100, clientY: 80 }); assert(!DL.PerfilPublico.aberto);
DL.game.locked = false;
canvas.dispatch('pointerdown', { clientX: 100, clientY: 80 });
emit('sala', { sala: null }); assert(!DL.PerfilPublico.aberto && !DL.game.locked);
console.log('perfil-publico: hit/oclusão, cursor, toque sem movimento, XSS, privacidade, tags, Escape e saída de sala OK');
