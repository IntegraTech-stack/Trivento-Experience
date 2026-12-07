// Câmera do celular/tablet (assets/js/engine/camera-mobile.js): node tests/camera-mobile.test.cjs [diretório-do-projeto]
// (a posição real do jogador na tela, com o limite das bordas do mapa, é medida no navegador: worldToScreen)
const path = require('path'), fs = require('fs');
const repo = process.argv[2] || path.resolve(__dirname, '..');
global.window = { DL: {} };
new Function(fs.readFileSync(path.join(repo, 'assets/js/engine/camera-mobile.js'), 'utf8'))();
const CM = window.DL.CamMobile;
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('  FALHOU:', m); } };

const telas = [
  ['iPhone SE em pé', 375, 667, 2], ['iPhone 12 em pé', 390, 844, 3], ['Android 360 em pé', 360, 740, 3], ['iPhone Max em pé', 430, 932, 3],
  ['iPhone 12 deitado', 844, 390, 3], ['iPhone SE deitado', 667, 375, 2], ['iPad mini em pé', 768, 1024, 2], ['iPad deitado', 1024, 768, 2], ['tablet 800x1280', 800, 1280, 2],
];
// mapas: [nome, pixelH?, minS, lead]
const mapas = [['faculdade', true, 2, [-48, 48]], ['salas', true, 2, null], ['rua/lago', true, 1, null], ['datalab', false, 2, null]];

console.log('1. escala inteira, mundo visível confortável em todas as telas');
for (const [nome, w, h, dpr] of telas) {
  for (const [mapa, pixel, minS] of mapas) {
    let vw, vh, P;
    if (pixel) {
      const p = CM.planoPixel(w, h, minS);
      ok(Number.isInteger(p.P) && Number.isInteger(p.S) && Number.isInteger(p.k) && p.S >= minS && p.P === p.S * p.k, `${nome}/${mapa}: P=S×k inteiros (${JSON.stringify(p)})`);
      vw = p.cw / p.S; vh = p.ch / p.S; P = p.P;
    } else {
      const p = CM.planoAparelho(w, h, Math.min(dpr, 2), minS);
      ok(Number.isInteger(p.S) && p.S >= minS, `${nome}/${mapa}: S inteiro`);
      vw = p.cw / p.S; vh = p.ch / p.S; P = p.S / Math.min(dpr, 2);
    }
    const menor = Math.min(vw, vh);
    // nem perto demais (o antigo em pé: ~97 px do mundo de largura) nem longe demais (personagem minúsculo)
    ok(menor >= 150, `${nome}/${mapa}: mostra pelo menos ~9 tiles no lado menor (${vw.toFixed(0)}×${vh.toFixed(0)})`);
    ok(menor <= 420, `${nome}/${mapa}: não afasta demais (${vw.toFixed(0)}×${vh.toFixed(0)})`);
    ok(24 * P >= 34, `${nome}/${mapa}: personagem (24 px do mundo) com ≥ 34 px CSS (${24 * P})`);
  }
}

console.log('2. lead da faculdade: some na vista estreita, inteiro na larga (desktop igual)');
ok(CM.fatorLead(195) < 0.25, 'celular em pé quase sem lead');
ok(CM.fatorLead(360) === 1 && CM.fatorLead(720) === 1, 'vista de desktop: lead inteiro');
ok(CM.fatorLead(100) === 0, 'vista muito estreita: sem lead');
ok(CM.lead({ _camMobile: false, canvas: { width: 300 }, S: 2 }, [-48, 48]).join() === '-48,48', 'desktop (sem câmera mobile): lead original');
ok(CM.lead(null, null).join() === '0,0', 'mapa sem lead');

console.log('3. reorientação: girar o aparelho dá a mesma escala de mundo (sem salto de zoom)');
ok(CM.planoPixel(390, 844, 2).P === CM.planoPixel(844, 390, 2).P, 'iPhone 12: mesmo P em pé e deitado');
ok(CM.planoPixel(768, 1024, 2).P === CM.planoPixel(1024, 768, 2).P || Math.abs(CM.planoPixel(768, 1024, 2).P - CM.planoPixel(1024, 768, 2).P) === 1, 'iPad: P igual ou vizinho');

console.log('4. ativo só com toque, fora de filme/menu');
window.matchMedia = (q) => ({ matches: q === '(pointer: coarse)' && global.__toque });
window.DL.zoomAtivo = () => !global.__filme;
global.__toque = true; global.__filme = false;
ok(CM.ativo({ camFree: false }) === true, 'toque, jogo: ativo');
ok(CM.ativo({ camFree: true }) === false, 'câmera de cinema (camFree): não mexe');
global.__filme = true; ok(CM.ativo({ camFree: false }) === false, 'in-cutscene/menu: não mexe');
global.__toque = false; global.__filme = false; ok(CM.ativo({ camFree: false }) === false, 'desktop (mouse): não mexe');

console.log('5. joystick virtual: deadzone 0.15, normalização [-1, 1] e clamp');
const j0 = CM.joystickVetor(5, 0, 50, 0.15);
ok(j0.x === 0 && j0.y === 0 && j0.mag === 0, 'dentro da deadzone 0.15: vetor zerado');
const j1 = CM.joystickVetor(100, 0, 50, 0.15);
ok(Math.abs(j1.x - 1) < 1e-9 && j1.y === 0 && j1.kx === 50, 'além do raio: clamp no máximo 1');
const j2 = CM.joystickVetor(30, -40, 50, 0.15);
ok(Math.abs(Math.hypot(j2.x, j2.y) - 1) < 1e-9, 'diagonal no raio: magnitude unitária');

console.log('6. faculdade no mobile: enquadramento central em todas as larguras, inclusive landscape');
const vm = require('vm');
const faculdade = fs.readFileSync(path.join(repo, 'assets/js/maps/faculdade.js'), 'utf8');
const camera = vm.runInNewContext('(' + faculdade.match(/camera:\s*(\{[^\n}]*mobileLead[^\n}]*\})/)[1] + ')');
const document = {
  getElementById: () => null, querySelector: () => null, addEventListener() {},
  body: { classList: { contains: () => false } },
};
const gameWindow = { DL: { CamMobile: CM }, addEventListener() {} };
vm.runInNewContext(fs.readFileSync(path.join(repo, 'assets/js/game.js'), 'utf8'), { window: gameWindow, document, console });
const game = gameWindow.DL.game;
game.map = { camera };
for (const [nome, w, h] of telas) {
  const plano = CM.planoPixel(w, h, 2);
  game.scene = { _camMobile: true, canvas: { width: plano.cw }, S: plano.S };
  const lead = game.camLead();
  ok(lead[0] === 0 && lead[1] === 0, `${nome}: sem deslocamento do personagem para o lado do prédio`);
}
game.scene._camMobile = false;
ok(game.camLead().join() === '-48,48', 'faculdade no desktop preserva enquadramento original');
game.scene._camMobile = true;
game.map = { camera: { lead: [20, 10] } };
const esperado = CM.lead(game.scene, [20, 10]);
ok(game.camLead().join() === esperado.join(), 'outros mapas preservam adaptação anterior');

console.log(`\n${passes} ok, ${fails} falhas`);
process.exit(fails ? 1 : 0);
