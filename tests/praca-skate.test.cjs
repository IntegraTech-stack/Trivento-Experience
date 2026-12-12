'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const noop = () => {};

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
  const key=code=>map.key(game,{code,repeat:false,preventDefault:noop});
  const move=(x,y)=>{ player.x=x*16;player.y=y*16;player.vx=player.vy=0;const s=DL.Praca.estado.sk;if(s){s.ultX=player.x;s.ultY=player.y;s.vx=s.vy=0;} };
  return {DL,map,world,scene,player,game,drawing,document,messages,tick,key,move,get state(){return DL.Praca.estado;}};
}

test('skate detects a thin obstacle between the four foot corners outside the ramps', () => {
  const h = setup();
  h.move(20, 18); h.tick(); h.key('Space'); h.tick();
  assert.ok(h.state.sk, 'skate is active');
  const { x, y } = h.world.spawn;
  assert.equal(h.scene.hits(x, y), false, 'entry floor starts clear');
  h.world.add({ id: 'TEST-THIN', kind: 'poste', tx: Math.floor(x / 16), ty: Math.floor(y / 16),
    solid: true, hit: [x - 1, y - 3, x + 1, y - 1] });
  assert.equal(h.scene.actorHits(h.player, x, y), true, 'AABB detects the pole between corner samples');
  h.world.remove(h.world.byId['TEST-THIN']);
  assert.equal(h.scene.actorHits(h.player, x, y), false, 'removal restores the open entry');
  h.map.leave(h.game);
});

test('bowl removido, pista ampliada e área dos aparelhos conectada à entrada', () => {
  const h=setup(),{world}=h;
  assert.equal(h.DL.SkateBowl,undefined);
  assert.ok(!world.tiles.includes('β'));
  assert.ok(!world.items.some(e=>/bowl/i.test(e.id||'')));
  assert.equal(world.tiles[20*world.W+24],'σ','antiga academia agora é pista');
  assert.equal(world.tiles[34*world.W+22],'α','academia ocupa o espaço vazio ao sul da pista');
  // (ampliação) a academia cresceu para oeste até x=16; x 12-15 segue calçada entre ela e o campo
  for(let y=32;y<37;y++)for(let x=12;x<16;x++)assert.equal(world.tiles[y*world.W+x],'ρ','corredor de calçada entre o campo e a academia');
  const gates=new Set(['22,32','16,34','25,34']);
  for(let y=32;y<37;y++)for(let x=16;x<26;x++) {
    const edge=x===16||x===25||y===32||y===36,gate=gates.has(x+','+y),k=y*world.W+x;
    assert.equal(world.tiles[k],edge&&!gate?'Φ':'α','grade sólida só no anel, com aberturas nos portões');
    if(edge&&!gate)assert.equal(world.solid[k],1);
    if(gate)assert.equal(world.solid[k],0,'portão não é bloqueado por aparelho');
  }
  assert.ok(!world.items.some(e=>/ARQUIBANCADA/.test(e.id||'')),'arquibancada e seus assentos removidos');
  for (const [x,y] of [[20,21],[20,25],[20,30]]) assert.equal(world.tiles[y*world.W+x],'σ','antigas bacias são piso plano');
  const seen=new Set(), queue=[[Math.floor(world.spawn.x/16),Math.floor(world.spawn.y/16)]];
  for(let i=0;i<queue.length;i++) {
    const [x,y]=queue[i],k=y*world.W+x;
    if(x<0||y<0||x>=world.W||y>=world.H||seen.has(k)||world.solid[k])continue;
    seen.add(k);queue.push([x+1,y],[x-1,y],[x,y+1],[x,y-1]);
  }
  world.tiles.forEach((tile,k)=>{if((tile==='σ'||tile==='α')&&!world.solid[k])assert.ok(seen.has(k),'todo piso livre da pista/academia é alcançável');});
  for(const [x,y] of [[22,32],[16,34],[25,34]]) {
    assert.ok(seen.has(y*world.W+x),'portão alcançável desde a entrada');
    assert.ok(!h.scene.hits((x+.5)*16,(y+.6)*16),'os pés passam pelo portão');
  }
  for(const suffix of ['BARRA','PARALELAS','REMADA','ROTACAO','SUPINO','AGACHAMENTO','HALTERES','LEGPRESS','BICICLETA','ABDOMINAL','CAMINHADA','SACO','PLACA','PARALELAS-2','BARRA-2','LEGPRESS-2','HALTERES-2']) {
    const e=world.byId['PRACA-ACAD-'+suffix];assert.ok(e,suffix+' existe');
    assert.ok(Number.isFinite(e.ix)&&Number.isFinite(e.iy));
    assert.ok(!h.scene.hits(e.ix,e.iy),suffix+' pode ser usado sem ficar preso');
    assert.ok(e.tx>=16&&e.tx<26&&e.ty>=32&&e.ty<37,suffix+' está na nova academia');
    assert.ok(seen.has(Math.floor(e.iy/16)*world.W+Math.floor(e.ix/16)),suffix+' tem ponto de interação alcançável');
  }
  for(const id of ['PRACA-KICKER','PRACA-PIRAMIDE','PRACA-RAIL','PRACA-CAIXOTE']) assert.ok(world.byId[id],id+' integrado');
  for(const e of world.items) if(e.drawIso)e.drawIso(h.drawing,h.scene,e,0);
  h.map.overlay(h.drawing,h.scene);
  h.map.leave(h.game);
});

test('entra carregando, monta só por comando e guarda ao sair da pista', () => {
  const h=setup();h.move(20,18);h.tick();
  assert.equal(h.state.sk,null);assert.equal(h.state.carrega,true);assert.equal(h.state.shapeJ.on,false);
  h.tick();assert.equal(h.state.sk,null,'não monta automaticamente ao entrar');
  h.map.overlay(h.drawing,h.scene);
  const button=h.document.getElementById('praca-skate-btn');assert.ok(button);assert.equal(button.hidden,false);
  button.click();assert.ok(h.state.sk);assert.equal(h.state.carrega,false);
  h.key('KeyE');assert.equal(h.state.sk,null);assert.equal(h.state.carrega,true);
  h.tick();assert.equal(h.state.sk,null,'não remonta automaticamente após descer');
  h.key('Space');assert.ok(h.state.sk);assert.equal(h.state.carrega,false);
  h.move(26,18);h.tick();assert.equal(h.state.sk,null);assert.equal(h.state.carrega,false);
  assert.equal(button.hidden,true);assert.equal(h.state.shapeJ.on,false);
  h.move(20,18);h.tick();assert.equal(h.state.sk,null);assert.equal(h.state.carrega,true,'reentrar traz o skate na mão');
  h.map.leave(h.game);assert.equal(h.state.sk,null);assert.equal(button.hidden,true);
});

test('Espaço faz ollie e direções escolhem flips e varial no ar', () => {
  const choices=[['left','Kickflip'],['right','Heelflip'],['up','Pop shove-it'],['down','Varial flip'],
    ['up,left','Hardflip'],['up,right','Impossible'],['down,left','Varial kickflip'],['down,right','360 flip'],['','Tre flip']];
  for(const [keys,name] of choices) {
    const h=setup();h.move(20,18);h.tick();
    h.key('Space');assert.ok(h.state.sk,'primeiro Espaço monta');
    h.key('Space');assert.equal(h.state.sk.chao,false);assert.ok(h.state.sk.vz>0);
    h.game.keys=new Set(keys?keys.split(','):[]);h.key('Space');
    assert.equal(h.state.sk.manobra.n,name);
    for(let i=0;i<90;i++)h.tick(1/120);
    assert.equal(h.state.sk.chao,true);assert.ok(h.state.sk.pts>0,name+' completa e pontua');
    h.map.leave(h.game);
  }
});

test('novos rail e caixote recebem grind ao aterrissar sobre eles', () => {
  for(const [x,y,height] of [[19,26.4,5],[19,29.1,6]]) {
    const h=setup();h.move(x,y+2/16);h.tick();h.key('Space');
    const s=h.state.sk;assert.ok(s);s.chao=false;s.z=height+1;s.vz=-60;s.vx=70;
    h.tick();assert.ok(s.grind,'aterrissou em grind em y='+y);assert.equal(s.z,height);
    assert.equal(s.grind.eixo,'x');h.key('Space');assert.equal(s.grind,null);assert.ok(s.vz>0,'ollie sai do grind');
    h.map.leave(h.game);
  }
});

test('kicker sobe e lança para o ar ao sair pelo lado alto', () => {
  const h=setup();h.move(18.1,20.2);h.tick();h.key('Space');
  const s=h.state.sk;assert.ok(s);s.vx=110;
  let highest=0,air=false;
  for(let i=0;i<45;i++) { h.player.vx=74*(1-Math.exp(-1/120*14));h.game.keys=new Set(['right']);h.tick(1/120);highest=Math.max(highest,s.z);if(!s.chao&&s.vz>0)air=true; }
  assert.ok(highest>=7,'subiu o kicker');assert.ok(air,'lip lança o skate');
  h.map.leave(h.game);
});

test('nova academia fica fora da pista e exercício termina devolvendo o controle', () => {
  const h=setup(),e=h.world.byId['PRACA-ACAD-BARRA'];
  h.move(20,18);h.tick();assert.equal(h.state.carrega,true);
  h.move(e.ix/16,e.iy/16);h.tick();
  assert.equal(h.state.carrega,false);assert.equal(h.state.sk,null);
  assert.ok(h.map.useLabel(h.game,e));h.map.use(h.game,e);
  assert.equal(h.game.locked,true);h.tick();assert.ok(h.player.pose,'exercício animado');
  assert.equal(h.document.getElementById('praca-skate-btn').hidden,true,'botão não interrompe a série');
  for(let i=0;i<195;i++)h.tick();
  assert.equal(h.game.locked,false);assert.equal(h.player.pose,null);assert.equal(h.player.z,0);
  assert.equal(h.state.carrega,false);assert.equal(h.document.getElementById('praca-skate-btn').hidden,true);
  assert.ok(!h.scene.hits(h.player.x,h.player.y),'jogador continua em corredor livre');
  h.map.leave(h.game);
});

test('assets e cache não carregam o antigo runtime 3D', () => {
  const html=read('index.html'),sw=read('sw.js'),scenery=read('assets/js/minigames/streetball-cenario3d.js');
  assert.ok(!/skate-bowl|sk3d/.test(html+sw));assert.ok(!/modoSkate/.test(scenery));
  for(const file of ['assets/js/minigames/skate-bowl.js','assets/js/minigames/skate-bowl-cenario3d.js','assets/css/skate-bowl.css','tests/skate-bowl.test.cjs'])assert.equal(fs.existsSync(path.join(root,file)),false);
  for(const file of ['assets/js/maps/praca-academia.js','assets/js/minigames/streetball-cenario3d.js']) {assert.ok(html.includes(file+'?v=acad-3'));assert.ok(sw.includes('/'+file+'?v=acad-3'));}
  const plazaAsset = html.match(/src="(assets\/js\/maps\/praca\.js\?v=[^"]+)"/);
  assert.ok(plazaAsset, 'plaza script is versioned');
  assert.ok(sw.includes('/' + plazaAsset[1]), 'cache contains the current plaza script version');
  for(const file of ['assets/css/skate-praca.css','assets/js/online/realtimeManager.js','assets/js/online/jogadores-remotos.js']) {assert.ok(html.includes(file+'?v=acad-2'));assert.ok(sw.includes('/'+file+'?v=acad-2'));}
  assert.ok(html.indexOf('maps/praca-academia.js')<html.indexOf('maps/praca.js'));
});

test('sair da praça durante exercício limpa pose e não deixa o jogador travado', () => {
  const h=setup(),e=h.world.byId['PRACA-ACAD-BARRA'];
  h.move(e.ix/16,e.iy/16);h.tick();h.map.use(h.game,e);h.tick();
  assert.equal(h.game.locked,true);assert.ok(h.player.pose);
  h.map.leave(h.game);
  assert.equal(h.game.locked,false);assert.equal(h.player.pose,null);assert.equal(h.player.z,0);
});

test('skate remoto aparece sob os pés, acompanha manobra e some ao guardar', () => {
  const h=setup();
  const actor=new h.DL.Actor(h.DL.LOOKS.player,20*16,18*16,'right');
  h.scene.remoteActors=[actor];h.scene.drawables.push(actor);
  actor.skate={m:'skate',z:8,eixo:'y',flip:true,pose:'reach'};actor.moving=true;h.tick();
  const shape=h.state.shapesR.find(s=>s.on);assert.ok(shape,'shape separado acompanha o amigo');
  assert.equal(shape.bx,actor.x);assert.equal(shape.by,actor.y);assert.equal(shape.bz,8);
  assert.equal(shape.eixo,'y');assert.equal(shape.flip,true);
  assert.equal(actor.z,10.5);assert.equal(actor.pose,'reach');assert.equal(actor.moving,false);
  shape.drawIso(h.drawing,h.scene,shape,0);
  actor.skate={m:'carrega',z:0,eixo:'x',flip:false,pose:null};h.tick();
  assert.ok(h.state.shapesR.every(s=>!s.on));assert.equal(actor.z,0);assert.equal(actor.pose,null);
  h.map.overlay(h.drawing,h.scene);
  actor.skate=null;h.tick();assert.equal(actor.z,0);assert.equal(actor.pose,null);
  h.scene.remoteActors=[];h.tick();assert.ok(h.state.shapesR.every(s=>!s.on),'saída de amigo não deixa skate órfão');
  h.map.leave(h.game);
});

test('estado público distingue guardar, carregar e andar sem expor estado interno', () => {
  const h=setup();assert.equal(h.DL.PracaSkate.publico(),null);
  h.move(20,18);h.tick();assert.equal(h.DL.PracaSkate.publico().m,'carrega');
  h.key('Space');h.tick();
  const s=h.state.sk;s.z=9.3;
  const p=h.DL.PracaSkate.publico();assert.equal(p.m,'skate');assert.equal(p.z,9.5);
  assert.deepEqual(Object.keys(p).sort(),['eixo','flip','m','pose','z']);
  p.z=500;assert.equal(s.z,9.3,'snapshot não muda a física local');
  s.z=0;h.move(26,18);h.tick();assert.equal(h.DL.PracaSkate.publico(),null);
  h.map.leave(h.game);assert.equal(h.DL.PracaSkate.publico(),null);
});

test('ala nova (oeste) da academia: estações repetidas funcionam como as originais', () => {
  const h=setup();
  for(const [nova,orig] of [['PARALELAS-2','PARALELAS'],['BARRA-2','BARRA'],['LEGPRESS-2','LEGPRESS'],['HALTERES-2','HALTERES']]) {
    const e=h.world.byId['PRACA-ACAD-'+nova],o=h.world.byId['PRACA-ACAD-'+orig];assert.ok(e,nova+' existe');
    assert.ok(e.tx>=16&&e.tx<19,nova+' fica na ala nova');
    assert.equal(h.world.solid[e.ty*h.world.W+e.tx],1,nova+' tem colisão');
    assert.equal(h.map.useLabel(h.game,e),h.map.useLabel(h.game,o),nova+' usa o mesmo exercício');
    h.move(e.ix/16,e.iy/16);h.tick();
    assert.ok(!h.scene.hits(h.player.x,h.player.y),nova+' tem ponto de uso livre');
    const before=h.messages.length;h.map.use(h.game,e);assert.equal(h.game.locked,true,nova+' começa a série');
    for(let i=0;i<35;i++)h.tick(.1);
    assert.equal(h.game.locked,false,nova+' devolve controle');
    assert.ok(h.messages.slice(before).some(m=>/\d+\s+repetições/.test(String(m[0]))),nova+' conclui a série');
  }
  const placa=h.world.byId['PRACA-ACAD-PLACA'];h.map.use(h.game,placa);
  assert.ok(h.messages.some(m=>/16 aparelhos/.test(String(m[0]))),'a placa conta os 16 aparelhos');
  h.map.leave(h.game);
});

test('doze exercícios distintos ficam acessíveis, animam e completam séries com repetições', () => {
  const h=setup(),names=['BARRA','PARALELAS','REMADA','ROTACAO','SUPINO','AGACHAMENTO','HALTERES','LEGPRESS','BICICLETA','ABDOMINAL','CAMINHADA','SACO'];
  const labels=new Set(),completed=new Set(),animations=new Set();
  for(const name of names) {
    const e=h.world.byId['PRACA-ACAD-'+name];assert.ok(e,name+' existe');
    h.move(e.ix/16,e.iy/16);h.tick();
    assert.ok(!h.scene.hits(h.player.x,h.player.y),name+' tem ponto de uso livre');
    const label=h.map.useLabel(h.game,e);assert.ok(label,name+' tem rótulo');labels.add(label);
    const before=h.messages.length;h.map.use(h.game,e);assert.equal(h.game.locked,true,name+' começa a série');
    const frames=[];
    for(let i=0;i<35;i++) {
      h.tick(.1);
      if(i<25)frames.push([h.player.pose,Math.round(h.player.z*10)/10,h.player.dir]);
      h.map.overlay(h.drawing,h.scene);
      assert.ok(Number.isFinite(h.player.z),name+' não gera altura inválida');
    }
    animations.add(JSON.stringify(frames));
    assert.equal(h.game.locked,false,name+' devolve controle');
    assert.equal(h.player.pose,null);assert.equal(h.player.z,0);
    const messages=h.messages.slice(before).map(m=>String(m[0]));
    assert.ok(messages.length>=2,name+' informa início e conclusão');
    const result=messages.find(m=>/\d+\s+repetições/.test(m));
    assert.ok(result,name+' informa quantidade de repetições');completed.add(result);
  }
  assert.equal(labels.size,12,'cada exercício tem um rótulo próprio');
  assert.equal(completed.size,12,'cada série identifica o exercício concluído');
  assert.ok(animations.size>=6,'variedade de movimentos, não só troca dos rótulos');
  const plaque=h.world.byId['PRACA-ACAD-PLACA'];h.map.use(h.game,plaque);assert.equal(h.game.locked,false,'ler placa não inicia exercício');
  const npcs=h.scene.drawables.filter(a=>a instanceof h.DL.Actor&&a!==h.player&&a.x>20*16&&a.x<25*16&&a.y>33*16&&a.y<36*16);
  assert.ok(npcs.length>=3,'três NPCs treinam dentro da academia');
  for(const a of npcs)for(const name of names) {
    const e=h.world.byId['PRACA-ACAD-'+name];
    assert.ok(Math.hypot(a.x-e.ix,a.y-e.iy)>=5,'NPC não ocupa ponto de uso de aparelho livre');
  }
  h.map.leave(h.game);
});
