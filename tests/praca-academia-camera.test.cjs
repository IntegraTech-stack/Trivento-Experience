'use strict';
// Câmera do treino: ao usar um aparelho o zoom (DL.zoom, zoom.js) aproxima no jogador e, ao terminar
// a série ou sair do mapa, volta ao zoom que o jogador tinha antes.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const noop = () => {};

// mesmo harness de tests/praca-academia-remada.test.cjs
function setup() {
  const drawing = new Proxy({}, { get(o, key) {
    if (key in o) return o[key];
    if (key === 'createRadialGradient' || key === 'createLinearGradient') return () => ({ addColorStop: noop });
    if (key === 'measureText') return s => ({ width: String(s).length * 6 });
    return noop;
  } });
  const elements = new Map();
  function element() {
    return { style: {}, hidden: false, classList: {add:noop,remove:noop,toggle:noop,contains:()=>false},
      appendChild(e) { if (e.id) elements.set(e.id, e); }, append:noop, remove:noop, setAttribute:noop,
      querySelector() { return element(); }, querySelectorAll() { return []; }, textContent:'', innerHTML:'',
      addEventListener:noop, removeEventListener:noop, click:noop,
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
    'engine/npc-navigation.js','engine/zoom.js','maps/arte.js','maps/abertura-pecas.js','atleticas.js','maps/rua-praca.js',
    'maps/praca-atleticas.js','maps/praca-academia.js','maps/praca.js','maps/rua.js']) {
    vm.runInContext(read('assets/js/'+file),context,{filename:file});
  }
  const map=DL.MAPS.praca, world=DL.buildMap(map);
  const scene=Object.assign(Object.create(DL.Scene.prototype),{world,o:{},drawables:world.items.slice(),
    floor:DL.mk(world.W*16,world.H*16),cam:{x:0,y:0},canvas:element(),S:1,ox:0,oy:0});
  const player=scene.addPlayer(DL.LOOKS.player,world.spawn.x,world.spawn.y,map.spawnDir);
  const game={world,scene,player,locked:false,keys:new Set(),toast:noop};
  DL.game=game; map.enter(game);
  const tick=(dt=1/60)=>map.update(game,dt);
  const move=(x,y)=>{ player.x=x*16;player.y=y*16;player.vx=player.vy=0;const s=DL.Praca.estado.sk;if(s){s.ultX=player.x;s.ultY=player.y;s.vx=s.vy=0;} };
  return {DL,map,world,player,game,tick,move};
}

const IDS = ['PRACA-ACAD-REMADA-CABO','PRACA-ACAD-SUPINO','PRACA-ACAD-AGACHAMENTO','PRACA-ACAD-EXTENSORA'];

test('usar um aparelho aproxima a câmera e ela volta ao normal no fim da série', () => {
  const h=setup(),e=h.world.byId['PRACA-ACAD-REMADA-CABO'],z=h.DL.zoom;
  assert.ok(z && h.DL.Zoom,'zoom.js carregado');
  assert.equal(z.alvo,1,'zoom normal antes');
  h.move(e.ix/16,e.iy/16);h.tick();h.map.use(h.game,e);
  assert.equal(h.game.locked,true);
  assert.equal(z.alvo,2,'aproxima (alvo 2×) ao começar');
  // a transição é suave: z anda até o alvo pelo DL.Zoom.suaviza, sem salto
  const z1=h.DL.Zoom.suaviza(z.z,z.alvo,1/60,h.DL.Zoom.CFG.TAU);
  assert.ok(z1>1&&z1<2,'primeiro quadro fica entre 1 e 2 ('+z1+')');
  let t=0;while(h.game.locked&&t<10){h.tick(.05);t+=.05;}
  assert.equal(h.game.locked,false,'série terminou');
  assert.equal(z.alvo,1,'volta ao zoom anterior');
  h.map.leave(h.game);
});

test('respeita o zoom do jogador: mais perto que 2× não afasta, e restaura o valor dele', () => {
  const h=setup(),e=h.world.byId['PRACA-ACAD-REMADA-CABO'],z=h.DL.zoom;
  z.alvo=z.bruto=3;
  h.move(e.ix/16,e.iy/16);h.tick();h.map.use(h.game,e);
  assert.equal(z.alvo,3,'já estava mais perto: mantém');
  h.map.leave(h.game);
  assert.equal(z.alvo,3);
  const h2=setup(),e2=h2.world.byId['PRACA-ACAD-REMADA-CABO'],zz=h2.DL.zoom;
  zz.alvo=zz.bruto=1.5;
  h2.move(e2.ix/16,e2.iy/16);h2.tick();h2.map.use(h2.game,e2);
  assert.equal(zz.alvo,2);
  let t=0;while(h2.game.locked&&t<10){h2.tick(.05);t+=.05;}
  assert.equal(zz.alvo,1.5,'restaura o zoom que o jogador tinha');
  h2.map.leave(h2.game);
});

test('sair da praça no meio da série devolve a câmera', () => {
  const h=setup(),e=h.world.byId['PRACA-ACAD-REMADA-CABO'],z=h.DL.zoom;
  h.move(e.ix/16,e.iy/16);h.tick();h.map.use(h.game,e);h.tick(.1);
  assert.equal(z.alvo,2);
  h.map.leave(h.game);
  assert.equal(z.alvo,1,'zoom normal depois de sair');
});

test('placa não mexe na câmera; aparelhos das referências aproximam', () => {
  const h=setup(),z=h.DL.zoom;
  h.map.use(h.game,h.world.byId['PRACA-ACAD-PLACA']);
  assert.equal(z.alvo,1,'placa só mostra mensagem');
  for (const id of IDS) {
    const e=h.world.byId[id];
    assert.ok(e,id+' existe');
    h.move(e.ix/16,e.iy/16);h.tick();h.map.use(h.game,e);
    assert.equal(z.alvo,2,id+' aproxima');
    let t=0;while(h.game.locked&&t<10){h.tick(.05);t+=.05;}
    assert.equal(z.alvo,1,id+' volta');
  }
  h.map.leave(h.game);
});

test('jogador mexe no zoom durante a série: ao terminar o zoom dele é mantido', () => {
  const h=setup(),e=h.world.byId['PRACA-ACAD-REMADA-CABO'],z=h.DL.zoom;
  h.move(e.ix/16,e.iy/16);h.tick();h.map.use(h.game,e);
  assert.equal(z.alvo,2);
  // roda do mouse durante a série (mesmo caminho de Zoom.passo: +1 nível)
  z.alvo=z.bruto=3;
  let t=0;while(h.game.locked&&t<10){h.tick(.05);t+=.05;}
  assert.equal(h.game.locked,false);
  assert.equal(z.alvo,3,'mantém o zoom escolhido pelo jogador');
  // a próxima série volta a aproximar/restaurar normalmente
  h.map.use(h.game,e);
  assert.equal(z.alvo,3,'já perto: mantém');
  t=0;while(h.game.locked&&t<10){h.tick(.05);t+=.05;}
  assert.equal(z.alvo,3);
  h.map.leave(h.game);
});

test('troca de mapa no meio da série (game.loadMap → map.leave) devolve a câmera', () => {
  const h=setup(),e=h.world.byId['PRACA-ACAD-SUPINO'],z=h.DL.zoom;
  h.move(e.ix/16,e.iy/16);h.tick();h.map.use(h.game,e);h.tick(.1);
  assert.equal(z.alvo,2);
  h.map.leave(h.game); // é o que loadMap chama em teleporte/portal/troca de mapa
  assert.equal(z.alvo,1,'zoom normal no mapa novo');
  assert.equal(h.game.locked,false);
  assert.equal(h.player.pose,null);
  // nova entrada na praça e nova série funcionam
  h.map.enter(h.game);
  h.move(e.ix/16,e.iy/16);h.tick();h.map.use(h.game,e);
  assert.equal(z.alvo,2);
  h.map.leave(h.game);
  assert.equal(z.alvo,1);
});
