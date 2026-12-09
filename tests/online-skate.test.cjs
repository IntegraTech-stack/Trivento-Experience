'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, 'assets/js', file), 'utf8');
const skate = (overrides = {}) => ({m:'skate',z:2.5,eixo:'x',flip:false,pose:null,...overrides});

async function setup(map = 'praca') {
  let now=10000, localSk=null;
  const channels=[];
  const client={channel() {
    const handlers={};
    const c={sent:[],state:{},on(type,filter,fn){handlers[type+':'+filter.event]=fn;return c;},
      subscribe(fn){c.status=fn;},track:()=>Promise.resolve(),send(p){c.sent.push(p);return Promise.resolve('ok');},
      presenceState:()=>c.state,fire(type,event,p){handlers[type+':'+event](p);}};
    channels.push(c);return c;
  },removeChannel:()=>Promise.resolve('ok')};
  const DL={T:16,makeSheet:()=>({}),renderFloor:()=>({}),LOOKS:{player:{}},
    Supa:{pronto:Promise.resolve({client,user:{id:'local'}})},
    PracaSkate:{publico:()=>localSk}};
  const context=vm.createContext({window:{DL,addEventListener(){}},console,
    Date:{now:()=>now},performance:{now:()=>now},setInterval:()=>1,clearInterval(){}});
  for(const file of ['online/realtimeManager.js','engine/scene.js','online/jogadores-remotos.js'])vm.runInContext(read(file),context,{filename:file});
  const R=DL.Online.Realtime;
  await R.entrar(map);
  const c=channels.at(-1);c.status('SUBSCRIBED');
  c.state={local:[{apelido:'Eu',look:'player',papel:'jogador',desde:1}],peer:[{apelido:'Amigo',look:'player',papel:'jogador',desde:2}]};
  c.fire('presence','sync');
  DL.Scene.prototype.resize=function(){};
  const scene=new DL.Scene({getContext:()=>({})},{world:{id:map,W:40,H:60,items:[]}});
  DL.Online.Remotos.conectar(scene);
  let sequence=0;
  const receive=(sk,extra={})=>c.fire('broadcast','pos',{payload:{id:'peer',x:320,y:320,dir:'right',moving:false,t:++sequence,sk,...extra}});
  return {DL,R,c,scene,receive,advance:dt=>now+=dt,setSk:s=>localSk=s,
    sent:()=>c.sent.filter(p=>p.event==='pos'),update:()=>DL.Online.Remotos.update(scene,1/60)};
}

test('publica skate, altura quantizada e mudança de modo mesmo sem mudar posição', async () => {
  const h=await setup(),actor={x:320,y:320,dir:'right',moving:false};
  const sk=skate({z:12.24});h.setSk(sk);h.R.publicarPosicao(actor);
  assert.equal(h.sent().at(-1).payload.sk.z,12);
  h.advance(100);h.setSk({...sk});h.R.publicarPosicao(actor);
  assert.equal(h.sent().length,1,'mesmo estado não gera spam');
  sk.z=12.26;h.setSk(sk);h.R.publicarPosicao(actor);
  assert.equal(h.sent().length,2);assert.equal(h.sent().at(-1).payload.sk.z,12.5);
  for(const change of [{eixo:'y'},{flip:true},{pose:'wave'},{m:'carrega',z:0,flip:false,pose:null}]) {
    h.advance(100);Object.assign(sk,change);h.setSk(sk);h.R.publicarPosicao(actor);
    assert.equal(h.sent().at(-1).payload.sk.m,sk.m);
    assert.equal(h.sent().at(-1).payload.sk.eixo,sk.eixo);
    assert.equal(h.sent().at(-1).payload.sk.flip,sk.flip);
    assert.equal(h.sent().at(-1).payload.sk.pose,sk.pose);
  }
  assert.equal(h.sent().length,6,'cada alteração visual é publicada');
  h.setSk(null);h.R.publicarPosicao(actor);assert.equal(h.sent().length,6,'limite de 10 Hz também se aplica ao skate');
  h.advance(100);h.R.publicarPosicao(actor);assert.equal(h.sent().at(-1).payload.sk,null);
  h.R.sair();
});

test('valida campos cosméticos e aceita posições legadas sem skate', async () => {
  const h=await setup(),packets=[];h.R.on('pos',p=>packets.push(p));
  h.receive(skate({sprite:'url-externa',extra:{qualquer:true}}));
  assert.deepEqual(Object.keys(packets.at(-1).sk).sort(),['eixo','flip','m','pose','z']);
  for(const invalid of [null,undefined,'skate',{},skate({m:'admin'}),skate({z:NaN}),skate({z:Infinity}),
    skate({z:-1}),skate({z:129}),skate({z:'12'}),skate({eixo:'z'}),skate({flip:1}),skate({pose:'script'})]) {
    h.receive(invalid);assert.equal(packets.at(-1).sk,null);
    h.advance(110);h.update();assert.equal(h.scene.remoteActors[0].skate,null,'pacote inválido não deixa acessório antigo');
  }
  h.receive(skate(),{x:NaN});assert.ok(Number.isFinite(packets.at(-1).x),'posição inválida continua rejeitada');
  h.R.sair();
});

test('remoto interpola altura e posição no mesmo relógio, descarta pacotes antigos e limpa ao desmontar', async () => {
  const h=await setup();h.receive(skate({z:2.5}));h.update();
  const actor=h.scene.remoteActors[0];assert.equal(actor.skate.z,2.5);
  h.advance(100);h.receive(skate({z:22.5,eixo:'y',flip:true,pose:'wave'}),{x:340});
  h.advance(50);h.update();assert.equal(actor.x,330);assert.equal(actor.skate.z,12.5);
  assert.equal(actor.skate.flip,false,'mudança discreta não adianta o pacote seguinte');
  h.advance(50);h.update();assert.equal(actor.x,340);assert.equal(actor.skate.z,22.5);assert.equal(actor.skate.flip,true);
  h.receive(null,{t:1,x:500});h.update();assert.equal(actor.skate.z,22.5,'estado atrasado não remove o skate');
  h.receive(skate({m:'carrega',z:0,pose:null}));h.advance(100);h.update();assert.equal(actor.skate.m,'carrega');
  h.receive(null);h.advance(100);h.update();assert.equal(actor.skate,null,'desmontagem remove estado remoto');
  h.c.state={local:h.c.state.local};h.c.fire('presence','sync');assert.equal(h.scene.remoteActors.length,0);
  h.R.sair();
});

test('fora da praça não publica nem aplica skate, e troca de cena remove os atores', async () => {
  const h=await setup('rua');h.setSk(skate());h.R.publicarPosicao({x:10,y:20,dir:'down',moving:false});
  assert.equal(h.sent().at(-1).payload.sk,null);
  h.receive(skate());h.update();assert.equal(h.scene.remoteActors[0].skate,null);
  const next=new h.DL.Scene({getContext:()=>({})},{world:{id:'praca',W:40,H:60,items:[]}});
  h.DL.Online.Remotos.conectar(next);assert.equal(h.scene.remoteActors.length,0);assert.equal(next.remoteActors.length,0);
  h.R.sair();
});
