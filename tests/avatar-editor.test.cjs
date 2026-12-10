const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = (name) => fs.readFileSync(name, 'utf8');
function harness({ offline = false, blocked = false } = {}) {
  const storage = new Map(), updates = [];
  const user = { id:'acct-a', user_metadata:{} };
  const client = { auth:{ async getSession(){return {data:{session:{user}}};}, async updateUser(v){updates.push(v); return {data:{}};} } };
  const DL = { LOOKS:{player:{skin:'#f5d3b8',hair:'#1a1210',hairStyle:'short',shirt:'#2f3a4d',pants:'#1b1f27',shoes:'#2b2f38'}},
    makeSheet(look){return Object.fromEntries(['down','left','right','up'].map(dir=>[dir,{idle:{width:22,height:31,look,dir}}]));} };
  const context = vm.createContext({window:{DL},console,Promise,setTimeout,document:{},localStorage:{getItem(k){if(blocked)throw Error('blocked');return storage.get(k)||null;},setItem(k,v){if(blocked)throw Error('blocked');storage.set(k,v);},removeItem(k){if(blocked)throw Error('blocked');storage.delete(k);}}});
  DL.Supa={pronto:Promise.resolve(offline?null:{client,user})};
  vm.runInContext(read('assets/js/avatar-editor.js'),context);
  return {DL,storage,updates,context,user};
}
(async()=>{
  const h=harness(), E=h.DL.AvatarEditor, base=h.DL.LOOKS.player;
  assert.equal(E.OPCOES.peles.length,7);
  assert.deepEqual(Array.from(E.OPCOES.cabelos,x=>x.id),['short','bun','long','curly','buzz','ponytail','afro','bob','careca']);
  assert.deepEqual(Array.from(E.OPCOES.chapeus,x=>x.id),['','cap','beanie','headscarf']);
  assert.deepEqual(Array.from(E.OPCOES.corpos,x=>x.id),['','m','f']);
  const safe=E.sanitizar({skin:'invalid',shirt:'#ABCDEF',hairStyle:'wat',glasses:'yes',beard:true,hat:'bad'},base);
  assert.equal(safe.skin,base.skin); assert.equal(safe.shirt,'#abcdef'); assert.equal(safe.hairStyle,'short'); assert.equal(safe.glasses,false); assert.equal(safe.beard,true); assert.equal(safe.hat,''); assert(Object.isFrozen(safe));
  assert.equal(E.sanitizar({hairStyle:'cap'},{...base,hairStyle:'cap'}).hairStyle,'cap');
  const drawn=[], canvas={width:110,height:155,getContext(){return {save(){},restore(){},setTransform(){},clearRect(){},drawImage(...args){drawn.push(args);}}}};
  E.desenharPreview(canvas,safe,'left'); assert.equal(drawn[0][0].dir,'left'); assert.deepEqual(drawn[0].slice(1),[0,0,110,155]);
  E.carregar(h.user); await E.salvar('player',{hair:'#123456',glasses:true}); assert(E.temCustom('player')); assert.equal(E.obterLook('player',base).hair,'#123456'); assert.equal(h.updates.length,1);
  await E.limpar('player'); assert(!E.temCustom('player'));
  E.carregar({id:'acct-a',user_metadata:{avatar_custom:{julia:{skin:'#abcdef'}}}}); assert(E.temCustom('julia'));
  E.carregar({id:'acct-b',user_metadata:{}}); assert(!E.temCustom('julia'),'não herda customização de outra conta');
  const off=harness({offline:true}); off.DL.AvatarEditor.carregar(null); await off.DL.AvatarEditor.salvar('player',{skin:'#abcdef'}); assert(off.DL.AvatarEditor.temCustom('player'));
  const blocked=harness({offline:true,blocked:true}); await blocked.DL.AvatarEditor.salvar('player',{skin:'#abcdef'}); assert(blocked.DL.AvatarEditor.temCustom('player'));
  const integ=harness({offline:true}), DL=integ.DL;
  vm.runInContext(read('assets/js/avatar.js'),integ.context);
  assert.equal(Object.keys(DL.Avatar).length,11);
  await DL.AvatarEditor.salvar('player',{hair:'#abcdef'}); assert.equal(DL.Avatar.meuLook().hair,'#abcdef');
  console.log('avatar-editor: opções, sanitização, preview, persistência, isolamento/offline e integração OK');
})().catch(e=>{console.error(e);process.exitCode=1;});
