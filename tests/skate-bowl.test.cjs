'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const BOWL = [{ cx: 320, cy: 361.6, rx: 40, ry: 52.8 }, { cx: 321.6, cy: 451.2, rx: 41.6, ry: 54.4 }];
const geo = { BOWL, bowlR(x, y) { return Math.min(...BOWL.map(e => Math.hypot((x-e.cx)/e.rx, (y-e.cy)/e.ry))); }, bowlZ(x, y) { const r = this.bowlR(x,y); return r >= 1 ? 0 : r <= .4 ? -18 : -18 * Math.cos((r-.4)/.6*Math.PI/2); } };
const listeners = new Map(); let raf, cancel = 0, callbacks = 0;
function element() {
  const children = new Map();
  return { style: {}, appendChild() {}, setAttribute() {}, getAttribute() {}, addEventListener() {}, removeEventListener() {}, remove() { this.removed = true; }, focus() {},
    querySelector(sel) { if (!children.has(sel)) children.set(sel, element()); return children.get(sel); }, querySelectorAll() { return []; } };
}
const document = { createElement: element, body: { appendChild() {} } };
const renderer = { criar() { return { transicao() {}, seguir() {}, comecar() {}, poligono() {}, linha() {}, billboard() {}, terminar() {} }; } };
const window = { DL: { PracaSkate: geo, SB3D: renderer }, addEventListener(k, fn) { listeners.set(k, fn); }, removeEventListener(k) { listeners.delete(k); }, requestAnimationFrame(fn) { raf = fn; return 1; }, cancelAnimationFrame() { cancel++; } };
vm.runInNewContext(fs.readFileSync(path.join(root, 'assets/js/minigames/skate-bowl.js'), 'utf8'), { window, document, console });
const api = window.DL.SkateBowl, f = api.fisica;
let state = f.criarEstado({ x:320,y:361.6 }, geo);
f.saltar(state, new Set());
assert.equal(state.manobra.nome, 'Ollie');
for (let i=0;i<100;i++) f.passo(state,.01,new Set(),geo);
assert.equal(state.ar, false); assert.equal(state.pontos,100); assert.equal(state.combo,1);
f.saltar(state,new Set(['ArrowLeft']));
for(let i=0;i<110;i++) f.passo(state,.01,new Set(),geo);
assert.equal(state.pontos,500); assert.equal(state.combo,2);
state = f.criarEstado({x:350,y:361.6},geo);
for(let i=0;i<20;i++) f.passo(state,.01,new Set(),geo);
assert.ok(state.vx < 0,'gravity accelerates toward the floor');
state = f.criarEstado({x:320,y:361.6},geo);
f.saltar(state,new Set(['ArrowUp'])); state.tempoAr=.01; state.z=-18; state.vz=-10;
f.passo(state,.01,new Set(),geo);
assert.equal(state.combo,0); assert.ok(state.queda>0,'unfinished rotation causes a bail');
for(const y of [361.6,406,451.2]) { const p=f.borda({x:320,y},geo); assert.ok(geo.bowlR(p.x,p.y)>1.05,'exit is outside both bowls'); }
const game={player:{},locked:false};
assert.equal(api.entrar(game,{x:320,y:361.6,aoSair(){callbacks++;}}),true);
assert.equal(game.locked,true); assert.equal(api.entrar(game,{}),false);
raf(0); for(let i=1;i<=35;i++) raf(i*50);
listeners.get('keydown')({code:'Escape',repeat:false,preventDefault(){},stopImmediatePropagation(){}});
for(let i=36;i<=65 && api.ativo();i++) raf(i*50);
assert.equal(api.ativo(),false); assert.equal(game.locked,false); assert.equal(callbacks,1); assert.equal(listeners.size,0);
assert.equal(api.entrar(game,{aoSair(){callbacks++;}}),true); api.sair(game);
assert.equal(callbacks,1,'map leave never calls the normal exit callback'); assert.ok(cancel>=2);
game.locked=true; api.entrar(game,{}); api.sair(game); assert.equal(game.locked,true,'restores previous lock');
console.log('Skate bowl: slope gravity, landing, combos, bail, exits, transition and listener cleanup OK');
// Exercise the actual renderer and scenery together, including the avatar billboard.
const noop = () => {};
const drawing = new Proxy({}, { get(o,k) {
  if (k in o) return o[k];
  if (/create.*Gradient/.test(k)) return () => ({addColorStop:noop});
  return noop;
} });
document.createElement = () => { const e=element(); e.getContext=()=>drawing; e.width=960; e.height=540; return e; };
geo.T=16; geo.BOWL_D=18; geo.bowlZ=geo.bowlZ.bind(geo);
geo.PISTA={x0:256,y0:64,x1:384,y1:512};
const renderContext=vm.createContext({window, document, console});
for(const file of ['streetball-3d.js','skate-bowl-cenario3d.js']) vm.runInContext(fs.readFileSync(path.join(root,'assets/js/minigames',file),'utf8'),renderContext);
const scene=window.DL.SB3D.criar(document.createElement('canvas'));
scene.transicao({alvo:[321,406,-8],dist:200,pitch:.75,yaw:0,fov:1},0);
scene.comecar(.016); scene.ceu(); window.DL.SkateBowlCenario.desenhar(scene,1,game);
scene.billboard(null,320,361.6,-16,{sombra:false}); scene.terminar();
assert.ok(scene.projetar(320,361.6,-18),'bowl floor projects inside the camera frustum');
console.log('Skate bowl: actual SB3D renderer and bowl scenery integration OK');
