// Etapa 3 (leme no voo, celular): o leme no lugar das 4 setas, com valores intermediários; teclado igual.
const assert = require('node:assert/strict');
const fs = require('node:fs');

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const JS = fs.readFileSync('assets/js/maps/cockpit.js', 'utf8');
const CSS = fs.readFileSync('assets/css/cockpit.css', 'utf8');

// a curva do leme, tirada do próprio arquivo: zona morta no meio, valores intermediários, inteiro na borda
const corpo = JS.match(/const LEME_MORTA = [\d.]+;\s*function lemeValor\(v\) \{[\s\S]*?\n  \}/);
ok(corpo, 'lemeValor existe');
const lemeValor = new Function(corpo[0] + '\nreturn lemeValor;')();
ok(lemeValor(0) === 0 && lemeValor(0.05) === 0 && lemeValor(-0.09) === 0, 'tremida perto do centro não mexe');
const meio = lemeValor(0.5);
ok(meio > 0.2 && meio < 0.8, 'meio caminho dá um valor intermediário (' + meio.toFixed(2) + ')');
ok(lemeValor(1) === 1 && lemeValor(-1) === -1, 'na borda, comando inteiro');
ok(lemeValor(0.3) < lemeValor(0.6) && lemeValor(0.6) < lemeValor(0.9), 'quanto mais longe, mais forte');
ok(lemeValor(-0.5) === -lemeValor(0.5), 'os dois lados iguais');

// as entradas: o teclado continua tudo ou nada; o leme soma com a sensibilidade e fica entre -1 e 1
ok(/let ix = \(tem\('ArrowRight', 'KeyD', 'dir'\) \? 1 : 0\) - \(tem\('ArrowLeft', 'KeyA', 'esq'\) \? 1 : 0\);/.test(JS), 'teclado ←→/AD igual');
ok(/let iy = \(tem\('ArrowDown', 'KeyS', 'puxa'\) \? 1 : 0\) - \(tem\('ArrowUp', 'KeyW', 'empurra'\) \? 1 : 0\);/.test(JS), 'teclado ↑↓/WS igual');
ok(/ix = clamp\(ix \+ IN\.leme\.x \* s, -1, 1\)/.test(JS) && /iy = clamp\(iy \+ IN\.leme\.y \* s, -1, 1\)/.test(JS), 'leme com sensibilidade, limitado a -1..1');
ok(/Pr\.SENSIB\[Pr\.ler\(\)\.sensib\]/.test(JS), 'a sensibilidade vem do DL.Prefs (Configurações → Avião)');

// a tela: o leme no lugar das setas; o 360 do outro lado; o cartão explica o leme no toque
ok(!/class="ck-cruz"/.test(JS) && !/\.ck-cruz/.test(CSS), 'as 4 setas saíram');
ok(/id="ckLeme"/.test(JS) && /^\.ck-leme \{/m.test(CSS), 'o leme está na tela');
ok(/\.ck-leme \{[^}]*left:/.test(CSS) && /\.ck-360 \{[^}]*right:/.test(CSS), 'leme à esquerda, 360 à direita');
ok(/<i>Leme<\/i> arraste para os lados/.test(JS), 'o cartão do celular fala do leme');
ok(/<kbd>←<\/kbd><kbd>→<\/kbd> ou <kbd>A<\/kbd><kbd>D<\/kbd> inclinar e virar/.test(JS), 'o cartão do computador continua igual');
ok(/IN\.leme\.x = 0; IN\.leme\.y = 0; \};/.test(JS), 'perdeu o foco / pausa: o leme solta');
ok(/\.ck-ui\.is-toque \.ck-pausa \{[^}]*height: 44px/.test(CSS), 'a pausa no toque tem 44 px');

// cache
const HTML = fs.readFileSync('index.html', 'utf8'), SW = fs.readFileSync('sw.js', 'utf8');
const v = (HTML.match(/maps\/cockpit\.js\?v=([\w-]+)/) || [])[1];
ok(v && SW.includes('"/assets/js/maps/cockpit.js?v=' + v + '"'), 'cockpit.js novo no cache');
const vc = (HTML.match(/css\/cockpit\.css\?v=([\w-]+)/) || [])[1];
ok(vc && SW.includes('"/assets/css/cockpit.css?v=' + vc + '"'), 'cockpit.css novo no cache');

console.log(n + ' ok, 0 falhas');
