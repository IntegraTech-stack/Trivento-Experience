'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const noop = () => {};

// mesmo harness de tests/praca-skate.test.cjs
function setup() {
  const drawing = new Proxy({}, { get(o, key) {
    if (key in o) return o[key];
    if (key === 'createRadialGradient' || key === 'createLinearGradient') return () => ({ addColorStop: noop });
    if (key === 'measureText') return s => ({ width: String(s).length * 6 });
    return noop;
  } });
  const elements = new Map();
  function element() {
    const handlers = new Map();
    return { style: {}, hidden: false, classList: {add:noop,remove:noop,toggle:noop,contains:()=>false},
      appendChild(e) { if (e.id) elements.set(e.id, e); }, append:noop, remove:noop, setAttribute:noop,
      querySelector() { return element(); }, querySelectorAll() { return []; }, textContent:'', innerHTML:'',
      addEventListener(key,fn) { handlers.set(key,fn); }, removeEventListener:noop,
      click() { if (handlers.has('click')) handlers.get('click')({preventDefault:noop}); },
      width:960, height:540, getContext:()=>drawing };
  }
  const document = { createElement:element, body:element(), getElementById(id) {
    if (id === 'praca-skate-btn') return elements.get(id) || null;
    if (!elements.has(id)) elements.set(id, element());
    return elements.get(id);
  } };
  const DL = {};
  const context = vm.createContext({window:{DL,addEventListener:noop},document,console,
    localStorage:{getItem:()=>null,setItem:noop},performance:{now:()=>0},setTimeout,clearTimeout});
  for (const file of ['engine/sprites.js','engine/moveis.js','engine/world.js','engine/scene.js','engine/iso.js',
    'engine/npc-navigation.js','maps/arte.js','maps/abertura-pecas.js','atleticas.js','maps/rua-praca.js',
    'maps/praca-atleticas.js','maps/praca-academia.js','maps/praca.js','maps/rua.js']) {
    vm.runInContext(read('assets/js/'+file),context,{filename:file});
  }
  const map=DL.MAPS.praca, world=DL.buildMap(map);
  const scene=Object.assign(Object.create(DL.Scene.prototype),{world,o:{},drawables:world.items.slice(),
    floor:DL.mk(world.W*16,world.H*16),cam:{x:0,y:0},canvas:element(),S:1,ox:0,oy:0});
  const player=scene.addPlayer(DL.LOOKS.player,world.spawn.x,world.spawn.y,map.spawnDir);
  const messages=[];
  const game={world,scene,player,locked:false,keys:new Set(),toast:(...m)=>messages.push(m)};
  DL.game=game; map.enter(game);
  const tick=(dt=1/60)=>map.update(game,dt);
  const move=(x,y)=>{ player.x=x*16;player.y=y*16;player.vx=player.vy=0;const s=DL.Praca.estado.sk;if(s){s.ultX=player.x;s.ultY=player.y;s.vx=s.vy=0;} };
  return {DL,map,world,scene,player,game,drawing,document,messages,tick,move};
}

const ID = 'PRACA-ACAD-REMADA-CABO';
const GATES = new Set(['22,32','16,34','25,34']);

test('remada sentada existe, é sólida e tem o cabo como item que não ocupa', () => {
  const h=setup(),{world}=h,e=world.byId[ID];
  assert.ok(e,'aparelho existe');
  assert.equal(e.tx,19);assert.equal(e.ty,35);
  assert.ok(e.solid,'aparelho é sólido');
  assert.equal(world.solid[e.ty*world.W+e.tx],1,'tile do aparelho bloqueia');
  assert.ok(Math.abs(e.ix-20.4*16)<1e-6,'ix = 20.4*16');
  assert.ok(Math.abs(e.iy-35.2*16)<1e-6,'iy = 35.2*16');
  const cabo=world.byId[ID+'-CABO'];
  assert.ok(cabo,'item do cabo existe');
  assert.ok(!cabo.solid,'cabo não ocupa espaço');
  for(const it of world.items) if(it.drawIso) it.drawIso(h.drawing,h.scene,it,0);
  h.map.overlay(h.drawing,h.scene);
  h.map.leave(h.game);
});

test('ponto de uso livre, fora dos portões e sem coincidir com outro aparelho', () => {
  const h=setup(),{world}=h,e=world.byId[ID];
  const ux=Math.floor(e.ix/16),uy=Math.floor(e.iy/16);
  assert.equal(world.solid[uy*world.W+ux],0,'tile do ponto de uso não é sólido');
  assert.ok(!h.scene.hits(e.ix,e.iy),'pés livres no ponto de uso');
  assert.ok(!GATES.has(ux+','+uy),'ponto de uso não fica em portão');
  assert.ok(ux>=16&&ux<26&&uy>=32&&uy<37,'ponto de uso dentro da academia');
  for(const o of world.items) {
    if(o===e||!/^PRACA-ACAD-/.test(o.id||'')||o.id===ID+'-CABO') continue;
    if(o.solid) assert.ok(!(o.tx===ux&&o.ty===uy),'ponto de uso não cai sobre '+o.id);
    if(Number.isFinite(o.ix)&&Number.isFinite(o.iy))
      assert.ok(Math.hypot(o.ix-e.ix,o.iy-e.iy)>=5,'ponto de uso distinto de '+o.id+' ('+(o.ix/16).toFixed(2)+','+(o.iy/16).toFixed(2)+' tile '+o.tx+','+o.ty+')');
  }
  h.map.leave(h.game);
});

test('série de remada sentada anima, termina e devolve o controle', () => {
  const h=setup(),{player,game}=h,e=h.world.byId[ID];
  h.move(e.ix/16,e.iy/16);h.tick();
  assert.equal(h.map.useLabel(game,e),'Fazer remada sentada');
  const before=h.messages.length;
  h.map.use(game,e);
  assert.equal(game.locked,true,'série trava o jogador');
  const poses=new Set();
  for(let i=0;i<40;i++) {
    h.tick(.1);
    if(!game.locked) break;
    poses.add(player.pose);
    assert.equal(player.z,3,'sentado no banco (z=3)');
    assert.equal(player.dir,'left','virado para a polia');
    h.map.overlay(h.drawing,h.scene);
  }
  assert.ok(poses.has('sitB')&&poses.has('sitR'),'pose alterna sitB/sitR: '+[...poses].join(','));
  for(let i=0;i<10&&game.locked;i++) h.tick(.1);
  assert.equal(game.locked,false,'controle devolvido após ~4.2s');
  assert.equal(player.pose,null);assert.equal(player.z,0);
  assert.ok(Math.abs(player.x-e.ix)<1e-6&&Math.abs(player.y-e.iy)<1e-6,'volta ao ponto de uso');
  const msgs=h.messages.slice(before).map(m=>String(m[0]));
  assert.ok(msgs.some(m=>/Remada sentada: 12 repeti[cç][oõ]es/.test(m)),'toast de conclusão: '+msgs.join(' | '));
  assert.ok(!h.scene.hits(player.x,player.y),'termina em piso livre');
  h.map.leave(game);
});

test('série termina em ~4.2s (não antes de 3.8s)', () => {
  const h=setup(),{game}=h,e=h.world.byId[ID];
  h.move(e.ix/16,e.iy/16);h.tick();h.map.use(game,e);
  let t=0;while(game.locked&&t<10){h.tick(.05);t+=.05;}
  assert.ok(t>=3.8&&t<=4.6,'duração '+t.toFixed(2)+'s');
  h.map.leave(game);
});

test('placa conta 17 aparelhos', () => {
  const h=setup();
  h.map.use(h.game,h.world.byId['PRACA-ACAD-PLACA']);
  assert.ok(h.messages.some(m=>/17 aparelhos/.test(String(m[0]))));
  h.map.leave(h.game);
});

test('sair da praça no meio da remada limpa o estado', () => {
  const h=setup(),e=h.world.byId[ID];
  h.move(e.ix/16,e.iy/16);h.tick();h.map.use(h.game,e);h.tick(.1);
  assert.equal(h.game.locked,true);
  h.map.leave(h.game);
  assert.equal(h.game.locked,false);assert.equal(h.player.pose,null);assert.equal(h.player.z,0);
});
