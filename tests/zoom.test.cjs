// Zoom do jogador (assets/js/engine/zoom.js): node tests/zoom.test.cjs [diretório-do-projeto]
// (a transição na tela, com a câmera e o jogador parado no lugar, é conferida no navegador)
const path = require('path'), fs = require('fs');
const repo = process.argv[2] || path.resolve(__dirname, '..');
let relogio = 0;
global.window = { DL: {}, performance: { now: () => relogio } };
global.performance = window.performance;
global.document = { body: { classList: { contains: () => !!global.__filme } } };
new Function(fs.readFileSync(path.join(repo, 'assets/js/engine/zoom.js'), 'utf8'))();
const DL = window.DL, Z = DL.Zoom, st = DL.zoom;
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('  FALHOU:', m); } };
const perto = (a, b, e = 1e-9) => Math.abs(a - b) <= e;

// uma cena mínima: resize = a escala base de sempre + zoomAplicar (como iso.js / camera-mobile.js / faculdade.js)
function cena(w, h, k0, S0, pixel) {
  const lista = new Set();
  const sc = {
    canvas: { width: 0, height: 0, classList: { add: (c) => lista.add(c), remove: (c) => lista.delete(c) } },
    resize() {
      if (pixel) { this.canvas.width = Math.ceil(w / k0); this.canvas.height = Math.ceil(h / k0); this.dpr = this.canvas.width / w; }
      else { this.canvas.width = w * 2; this.canvas.height = h * 2; this.dpr = 2; }
      this.S = S0;
      DL.zoomAplicar(this, { width: w, height: h }, k0, S0, pixel);
    },
  };
  sc.resize();
  return sc;
}
const anda = (sc, seg, fps = 60) => { for (let i = 0; i < seg * fps; i++) { relogio += 1000 / fps; Z.atualizar(sc, 1 / fps); } };
const zera = (sc) => { Z.passo(sc, 0); anda(sc, 2); };

console.log('1. níveis: P inteiro entre P0 e P0 × 3');
ok(JSON.stringify(Z.limites(2)) === '{"min":2,"max":6}', 'P0 2 → 2..6');
ok(Z.nivel(3, 1.4) === 4 && Z.nivel(3, 10) === 9 && Z.nivel(3, 0.1) === 3, 'nivel arredonda e respeita os limites');
ok(perto(Z.passoAlvo(2, 1, 1), 1.5) && perto(Z.passoAlvo(2, 3, 1), 3) && Z.passoAlvo(2, 2.5, 0) === 1, 'passo: +1 nível, trava no máximo, 0 volta ao normal');
ok(perto(Z.passoAlvo(2, 1, -1), 1), 'passo: não afasta além do normal');

console.log('2. suavização: contínua, independente do fps, termina exatamente no alvo');
const tempoAte = (fps, frac) => { let z = 1, t = 0; while (Math.log(z) < Math.log(3) * frac) { z = Z.suaviza(z, 3, 1 / fps, Z.CFG.TAU); t += 1 / fps; } return t; };
ok(Math.abs(tempoAte(30, 0.9) - tempoAte(144, 0.9)) < 0.04, `90% do caminho em ~o mesmo tempo a 30 e a 144 fps (${tempoAte(30, 0.9).toFixed(3)} × ${tempoAte(144, 0.9).toFixed(3)} s)`);
ok(tempoAte(60, 0.95) < 0.35, `chega a 95% em menos de 0,35 s (${tempoAte(60, 0.95).toFixed(3)} s)`);
let z = 1, maxSalto = 0;
for (let i = 0; i < 120; i++) { const n = Z.suaviza(z, 3, 1 / 60, Z.CFG.TAU); maxSalto = Math.max(maxSalto, n / z); z = n; }
ok(z === 3, 'encaixa no alvo exato');
ok(maxSalto < 1.25, `nenhum quadro cresce mais de 25% (maior: ${((maxSalto - 1) * 100).toFixed(1)}%)`);
ok(Z.suaviza(2, 2, 1 / 60, 0.1) === 2 && Z.suaviza(2, 3, 0, 0.1) === 2, 'parado fica parado; dt 0 não anda');

console.log('3. elástico: dentro dos limites igual, fora estica no máximo ~12%');
ok(Z.elastico(2, 1, 3) === 2, 'dentro: igual');
ok(Z.elastico(30, 1, 3) <= 3 * Math.exp(Z.CFG.ELASTICO) + 1e-9 && Z.elastico(3.3, 1, 3) > 3, 'acima: estica pouco e com resistência');
ok(Z.elastico(0.01, 1, 3) >= Math.exp(-Z.CFG.ELASTICO) - 1e-9 && Z.elastico(0.9, 1, 3) < 1, 'abaixo: idem');

console.log('4. geometria: parado sempre nítido; em movimento S fixo e k fracionário');
const base = { w: 1280, h: 720, k0: 2, S0: 1, pixel: true, cw0: 640, ch0: 360, dpr0: 0.5 };
for (let P = 2; P <= 6; P++) {
  const p = Z.plano(P, base), k = P / p.S;
  ok(Number.isInteger(p.S) && Number.isInteger(k) && p.S >= 1, `P ${P}: S ${p.S} e k ${k} inteiros`);
}
const pm = Z.plano(2.7, base);
ok(pm.S === 1 && pm.cw === Math.ceil(1280 / 2.7), 'P 2,7 (transição): S = S0, tela interna do tamanho certo');
const pa = Z.plano(5.5, { w: 1280, h: 720, k0: 1, S0: 4, pixel: false, cw0: 2560, ch0: 1440, dpr0: 2 });
ok(pa.S === 5.5 && pa.cw === 2560 && pa.dpr === 2, 'tela na resolução do aparelho: só S muda');

console.log('5. roda do mouse: um nível por clique, com transição (antes: salto na hora)');
let sc = cena(1280, 720, 2, 1, true);
ok(sc.zoomP === 2 && sc.canvas.width === 640, 'começa no normal (P0 2, tela interna 640)');
Z.roda(sc, { deltaY: -100, deltaMode: 0 });
relogio += 16; Z.atualizar(sc, 1 / 60);
ok(sc.zoomP > 2 && sc.zoomP < 3 && sc._zoomMovendo, `primeiro quadro depois do clique: valor intermediário (${sc.zoomP.toFixed(3)})`);
anda(sc, 1);
ok(sc.zoomP === 3 && !sc._zoomMovendo && Number.isInteger(sc.zoomP / sc.S), 'assenta em P 3, nítido, parado');
for (let i = 0; i < 10; i++) Z.roda(sc, { deltaY: -100, deltaMode: 0 });
anda(sc, 1.5);
ok(sc.zoomP === 6, 'giro rápido: soma níveis e trava no máximo (3×)');
Z.roda(sc, { deltaY: 3, deltaMode: 1 }); anda(sc, 1);
ok(sc.zoomP === 5, 'Firefox (3 linhas) = um clique');
zera(sc);
ok(sc.zoomP === 2, 'tecla 0: volta ao normal');

console.log('6. touchpad: a sensibilidade acompanha a distância rolada (antes: um nível por evento)');
for (let i = 0; i < 40; i++) { relogio += 10; Z.roda(sc, { deltaY: -4, deltaMode: 0 }); }
anda(sc, 1);
ok(sc.zoomP === 3, `160 px de rolagem = 1 nível (P ${sc.zoomP})`);
for (let i = 0; i < 10; i++) { relogio += 10; Z.roda(sc, { deltaY: -4, deltaMode: 0 }); }
relogio += 600;
for (let i = 0; i < 10; i++) { relogio += 10; Z.roda(sc, { deltaY: -4, deltaMode: 0 }); }
anda(sc, 1);
ok(sc.zoomP === 3, 'resto pequeno é esquecido depois de uma pausa (dois gestos de 40 px não somam um nível)');
zera(sc);

console.log('7. pinça do touchpad (wheel + ctrl): contínua e assenta num nível ao parar');
for (let i = 0; i < 6; i++) { relogio += 12; Z.roda(sc, { deltaY: -8, deltaMode: 0, ctrlKey: true }); Z.atualizar(sc, 0.012); }
ok(st.gesto && sc._zoomMovendo && sc.zoomP > 2 && !Number.isInteger(sc.zoomP), `durante o gesto: escala contínua (${sc.zoomP.toFixed(3)})`);
anda(sc, 1);
ok(!st.gesto && Number.isInteger(sc.zoomP) && sc.zoomP >= 3, `ao parar: assenta em nível nítido (P ${sc.zoomP})`);
for (let i = 0; i < 60; i++) { relogio += 12; Z.roda(sc, { deltaY: -20, deltaMode: 0, ctrlKey: true }); Z.atualizar(sc, 0.012); }
ok(sc.zoomP > 6 && sc.zoomP <= 6 * Math.exp(Z.CFG.ELASTICO) + 1e-6, `além do máximo estica pouco (${sc.zoomP.toFixed(2)})`);
anda(sc, 1);
ok(sc.zoomP === 6, 'e volta ao máximo ao soltar');
zera(sc);

console.log('8. pinça no toque: segue os dedos, assenta ao soltar');
Z.pincaInicio(sc, 100); Z.pincaMove(sc, 180); anda(sc, 0.5);
ok(st.gesto && perto(sc.zoomP, 3.6, 0.02), `dedos 1,8× mais longe: escala 1,8× (P ${sc.zoomP.toFixed(3)}), mesmo parados`);
Z.pincaFim(sc); anda(sc, 1);
ok(sc.zoomP === 4 && !st.gesto, 'soltou: nível mais perto (P 4)');
zera(sc);

console.log('9. filmes e menu: sem zoom na hora; ao voltar, o zoom do jogador volta com transição');
Z.passo(sc, 1); Z.passo(sc, 1); anda(sc, 1);
ok(sc.zoomP === 4, 'P 4 antes do filme');
global.__filme = true; Z.atualizar(sc, 1 / 60);
ok(sc.zoomP === 2 && sc.canvas.width === 640, 'filme: escala normal no mesmo quadro');
global.__filme = false; Z.atualizar(sc, 1 / 60); relogio += 16; Z.atualizar(sc, 1 / 60);
ok(sc.zoomP > 2 && sc.zoomP < 4, `fim do filme: volta deslizando (${sc.zoomP.toFixed(3)})`);
anda(sc, 1);
ok(sc.zoomP === 4, 'e chega no zoom de antes');

console.log('10. troca de mapa: a razão continua e assenta num nível da escala do mapa novo');
const sc2 = cena(1280, 720, 3, 1, true);
ok(sc2.zoomP === 6 && !sc2._zoomMovendo, `mapa com P0 3: razão 2× → P 6, nítido, sem transição (P ${sc2.zoomP})`);
zera(sc2);

console.log(`\n${passes} ok, ${fails} falhas`);
process.exit(fails ? 1 : 0);
