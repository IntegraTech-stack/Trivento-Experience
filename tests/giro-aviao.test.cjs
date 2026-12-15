// Etapa 4 (pilotar inclinando o celular): a conta da inclinação, a permissão do iPhone, o plano B e o voo.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const perto = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, m + ' (' + a.toFixed(2) + ' ≈ ' + b + ')');

function carrega(extra) {
  const ouvintes = {};
  const store = {};
  const window = Object.assign({
    addEventListener: (t, f) => { ouvintes[t] = f; }, removeEventListener: (t) => { delete ouvintes[t]; },
  }, extra || {});
  const ctx = vm.createContext({
    window, screen: { orientation: { angle: 90 } }, performance: { now: () => Date.now() }, setTimeout, Promise, Math, JSON, isFinite,
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
  });
  vm.runInContext(fs.readFileSync('assets/js/ui/giro-aviao.js', 'utf8'), ctx);
  return { G: window.DL.GiroAviao, ouvintes, store };
}

(async () => {
  // 1. a conta: deitado (tela a 90°), segurando inclinado para trás
  const { G } = carrega({ DeviceOrientationEvent: function () {} });
  const reto = G._converte(0, -50, 90);
  perto(reto.vira, 0, 0.01, 'deitado e reto: volante no zero');
  perto(reto.puxa, 40, 0.01, 'tela olhando 40° para cima');
  ok(G._converte(20, -50, 90).vira > 15, 'girar o celular para a direita vira para a direita');
  ok(G._converte(-20, -50, 90).vira < -15, 'para a esquerda, vira para a esquerda');
  ok(G._converte(0, -30, 90).puxa > reto.puxa, 'o topo para você (tela mais para cima): puxa');
  // deitado para o outro lado (270°): o mesmo gesto dá o mesmo comando
  const outro = G._converte(0, 50, 270);
  perto(outro.vira, 0, 0.01, 'deitado para o outro lado: volante no zero');
  ok(G._converte(-20, 50, 270).vira > 15, 'do outro lado, girar para a direita continua virando para a direita');
  // em pé (0°)
  perto(G._converte(50, 0, 0).vira, 0, 0.01, 'em pé: volante no zero');

  // 2. zona morta e limite
  ok(G._curva(0.05) === 0 && G._curva(-0.07) === 0, 'tremidinha não mexe');
  ok(G._curva(1) === 1 && G._curva(3) === 1 && G._curva(-3) === -1, 'passou do limite: comando inteiro, sem passar');
  ok(G._curva(0.5) > 0.3 && G._curva(0.5) < 0.6, 'meio caminho: meio comando');

  // 3. ligar, ler, calibrar, desligar
  const c = carrega({ DeviceOrientationEvent: function () {} });
  ok((await c.G.pedir()) === 'ok', 'Android (sem requestPermission): já pode');
  c.G.ligar();
  ok(typeof c.ouvintes.deviceorientation === 'function', 'ligar começa a ouvir o sensor');
  c.ouvintes.deviceorientation({ beta: 0, gamma: -50 });
  ok(c.G.calibrar(), 'calibra com a leitura atual');
  ok(JSON.parse(c.store['venti-giro-neutro']).puxa > 39, 'a calibragem fica guardada');
  c.ouvintes.deviceorientation({ beta: 25, gamma: -50 });
  await new Promise((r) => setTimeout(r, 30)); c.G.ler();
  await new Promise((r) => setTimeout(r, 400));
  ok(c.G.ler().x > 0.5, 'girou: o comando vai para a direita (suave, por tempo)');
  c.G.desligar();
  ok(!c.ouvintes.deviceorientation && c.G.ler().x === 0, 'desligar para de ouvir e zera');

  // 4. iPhone: pede permissão; negou → 'negado'; sem sensor → 'sem'
  const ios = carrega({ DeviceOrientationEvent: { requestPermission: () => Promise.resolve('denied') } });
  ok((await ios.G.pedir()) === 'negado', 'iPhone negou');
  const ios2 = carrega({ DeviceOrientationEvent: { requestPermission: () => Promise.resolve('granted') } });
  ok((await ios2.G.pedir()) === 'ok', 'iPhone deixou');
  const sem = carrega({});
  ok((await sem.G.pedir()) === 'sem' && !sem.G.suportado(), 'sem sensor');
  const mudo = carrega({ DeviceOrientationEvent: function () {} });
  mudo.G.ligar();
  ok((await mudo.G.esperaDados(150)) === false, 'sensor mudo: esperaDados dá false (vai para o leme)');

  // 5. o voo usa tudo isso só no celular, e para de ler na pausa e ao sair
  const JS = fs.readFileSync('assets/js/maps/cockpit.js', 'utf8');
  ok(/if \(toque\(\)\) escolha\('escolha'\); else iniciaVoo\(\);/.test(JS), 'a escolha aparece só no toque; no computador o INICIAR VOO é igual');
  ok(/Gi\.pedir\(\)\.then/.test(JS) && /dentro do toque/.test(JS), 'a permissão é pedida dentro do toque');
  ok(/Gi\.esperaDados\(1500\)/.test(JS), 'espera 1,5 s pela leitura antes de desistir');
  ok(/function pausa\(\) \{ S\.pausa = true; giroLiga\(false\);/.test(JS), 'a pausa para de ler o sensor');
  ok(/giroLiga\(false\); PASSO = null; MODO = 'leme';/.test(JS), 'sair do cockpit para de ler o sensor');
  ok(/\['Recalibrar o celular', recalibra\]/.test(JS), 'recalibrar na pausa');
  ok(/'Usar o leme'/.test(JS), 'o plano B é o leme, com uma frase simples');
  const HTML = fs.readFileSync('index.html', 'utf8'), SW = fs.readFileSync('sw.js', 'utf8');
  ok(HTML.indexOf('assets/js/ui/giro-aviao.js') > 0 && HTML.indexOf('assets/js/ui/giro-aviao.js') < HTML.indexOf('assets/js/maps/cockpit.js'), 'giro-aviao.js carrega antes do cockpit');
  ok(SW.includes('"/assets/js/ui/giro-aviao.js"'), 'giro-aviao.js no cache do celular');

  console.log(n + ' ok, 0 falhas');
})().catch((e) => { console.error(e); process.exit(1); });
