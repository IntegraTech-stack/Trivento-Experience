const test = require('node:test');
const assert = require('node:assert/strict');
const { criar } = require('../assets/js/minigames/streetball-3d.js');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function scene() {
  const draws = [];
  const noop = () => {};
  const g = new Proxy({ drawImage: (img, ...args) => draws.push({ img, args }) },
    { get: (o, k) => k in o ? o[k] : noop });
  return { cena: criar({ width: 640, height: 360, getContext: () => g }), draws };
}

test('calçada grande não cobre a quadra e marcações ficam sobre os pisos', () => {
  const pinturas = [];
  const g = new Proxy({ fill() { pinturas.push(this.fillStyle); } },
    { get: (o, k) => k in o ? o[k] : () => {} });
  const cena = criar({ width: 640, height: 360, getContext: () => g });
  cena.comecar(0);
  // Mesmo adicionada antes dos pisos, a marcação pertence à camada superior.
  cena.discoChao(104, 100, 6, 3, '#ffffff');
  // O centro da calçada fica mais perto da câmera que o da quadra:
  // ordenar esses pisos por profundidade faria o cinza cobrir o terracota.
  cena.chao([[16, 32, 0], [480, 32, 0], [480, 544, 0], [16, 544, 0]], '#4a4d5b');
  cena.chao([[40, 64, 0], [168, 64, 0], [168, 240, 0], [40, 240, 0]], '#8d5846');
  cena.chao([[86, 64, 0], [122, 64, 0], [122, 102, 0], [86, 102, 0]], '#9b6248');
  cena.terminar();
  assert.deepEqual(pinturas, ['#4a4d5b', '#8d5846', '#9b6248', '#ffffff']);
});

test('perspectiva afunila o fundo e projeta altura real acima do chão', () => {
  const { cena } = scene();
  cena.comecar(0);
  const fundo = cena.projetar(152, 70, 0).sx - cena.projetar(56, 70, 0).sx;
  const frente = cena.projetar(152, 128, 0).sx - cena.projetar(56, 128, 0).sx;
  assert(frente > fundo);
  assert(cena.projetar(104, 100, 24).sy < cena.projetar(104, 100, 0).sy);
  assert.equal(cena.projetar(104, 1000, 0), null, 'pontos atrás da câmera são descartados');
});

test('transição interpola pan, zoom e inclinação até o destino', () => {
  const { cena } = scene();
  const antes = { ...cena.camera, alvo: [...cena.camera.alvo] };
  const destino = { alvo: [120, 120, 5], dist: 220, pitch: 0.9, yaw: 0.3, fov: 1 };
  cena.transicao(destino, 1);
  cena.comecar(0.5);
  assert(cena.emTransicao());
  assert(cena.camera.dist > antes.dist && cena.camera.dist < destino.dist);
  assert(cena.camera.pitch > antes.pitch && cena.camera.pitch < destino.pitch);
  assert(cena.camera.alvo[0] > antes.alvo[0] && cena.camera.alvo[0] < destino.alvo[0]);
  cena.comecar(0.5);
  assert(!cena.emTransicao());
  assert.deepEqual(cena.camera, destino);
});

test('billboards permanecem em pé e objetos próximos ocluem os distantes', () => {
  const { cena, draws } = scene();
  const perto = { width: 22, height: 31 }, longe = { width: 22, height: 31 };
  cena.comecar(0);
  const a = cena.billboard(perto, 104, 128, 0);
  const b = cena.billboard(longe, 104, 70, 0);
  cena.terminar();
  assert.equal(draws[0].img, longe);
  assert.equal(draws[1].img, perto);
  assert(a.h > b.h);
  assert(Math.abs(a.w / a.h - 22 / 31) < 1e-10);
  assert.equal(a.topo, a.sy - a.h);
  for (const d of draws) assert(d.args.every(Number.isFinite));
});

test('cenário usa as imagens originais dos muros da praça sem repetir ou espelhar o grafite', () => {
  const norte = { width: 464, height: 46 }, oeste = { width: 640, height: 46 };
  const DL = { T: 16, Praca: { arte: { muroTextura: (lado) => lado === 'N' ? norte : oeste } } };
  const context = vm.createContext({ window: { DL } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets/js/minigames/streetball-cenario3d.js'), 'utf8'), context);
  const paredes = [];
  const c = new Proxy({ parede: (...args) => paredes.push(args) }, { get: (o, k) => o[k] || (() => {}) });
  DL.SB3DCenario.desenhar(c, 1);
  const n = paredes.filter((p) => p[6].img === norte), o = paredes.filter((p) => p[6].img === oeste);
  assert.equal(n.length, 1, 'imagem norte usada uma vez, sem recriar a arte');
  assert.equal(o.length, 1, 'imagem oeste usada uma vez, sem repetir em cada segmento');
  assert(n[0][0] < n[0][2] && n[0][1] === n[0][3], 'grafite norte vai de oeste para leste');
  assert(o[0][1] > o[0][3] && o[0][0] === o[0][2], 'grafite oeste vai de sul para norte');
});

test('academia de fundo fica ao sul da pista, com grade azul e três entradas abertas', () => {
  const DL={T:16};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../assets/js/minigames/streetball-cenario3d.js'),'utf8'),{window:{DL}});
  for(const quadra of ['basquete','volei']) {
    const floors=[],rails=[];
    const c=new Proxy({chao:(pts,style)=>floors.push({pts,style}),linha:(a,b,cor)=>{if(cor==='#2785c7')rails.push([a,b]);}},
      {get:(o,k)=>o[k]||(()=>{})});
    DL.SB3DCenario.desenhar(c,0,null,{quadra});
    const gym=floors.filter(f=>f.style==='#355b54');assert.equal(gym.length,1);
    assert.deepEqual(Array.from(gym[0].pts,p=>Array.from(p)),[[304,512,-.04],[416,512,-.04],[416,592,-.04],[304,592,-.04]]);
    assert.ok(rails.length>0,'grade azul aparece no fundo');
    for(const [a,b] of rails) {
      const crosses=(v0,v1,lo,hi)=>Math.min(v0,v1)<hi&&Math.max(v0,v1)>lo;
      if(a[1]===512&&b[1]===512)assert.ok(!crosses(a[0],b[0],352,368),'portão norte aberto');
      if(a[0]===304&&b[0]===304||a[0]===416&&b[0]===416)assert.ok(!crosses(a[1],b[1],544,560),'portões laterais abertos');
    }
  }
});
