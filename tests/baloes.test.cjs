// Balões de fala dos NPCs (assets/js/engine/baloes.js, posição na tela): node tests/baloes.test.cjs [diretório-do-projeto]
const path = require('path'), fs = require('fs');
const repo = process.argv[2] || path.resolve(__dirname, '..');
global.window = { DL: {} };
new Function(fs.readFileSync(path.join(repo, 'assets/js/engine/baloes.js'), 'utf8'))();
const { layout } = window.DL.Baloes;
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('  FALHOU:', m); } };
const dentro = (p, it, vw, vh, m = 8) => p.left >= m && p.top >= m && p.left + Math.min(it.w, vw - 2 * m) <= vw - m && p.top + it.h <= vh - m;
const cruza = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
const ret = (p, it) => ({ l: p.left, t: p.top, r: p.left + it.w, b: p.top + it.h });
const telas = [[390, 844], [360, 740], [844, 390], [768, 1024], [1440, 900]];

console.log('1. no meio da tela: em cima da cabeça, centrado, ponta no meio');
for (const [vw, vh] of telas) {
  const it = { ax: vw / 2, ay: vh / 2, fy: vh / 2 + 40, w: 120, h: 30 }, [p] = layout([it], vw, vh);
  ok(!p.hidden && p.lado === 'cima' && p.top + it.h <= it.ay, `${vw}x${vh}: acima da cabeça`);
  ok(Math.abs(p.left + it.w / 2 - it.ax) <= 1 && Math.abs(p.tail - it.w / 2) <= 1, `${vw}x${vh}: centrado`);
}

console.log('2. perto das bordas: o balão entra na tela e a ponta continua apontando para quem fala');
for (const [vw, vh] of telas) {
  for (const ax of [4, 30, vw - 30, vw - 4]) {
    const it = { ax, ay: vh / 2, fy: vh / 2 + 40, w: 200, h: 34 }, [p] = layout([it], vw, vh);
    ok(dentro(p, it, vw, vh), `${vw}x${vh} x=${ax}: dentro da tela (${p.left},${p.top})`);
    ok(Math.abs(p.left + p.tail - ax) <= 10 || p.tail === 10 || p.tail === it.w - 10, `${vw}x${vh} x=${ax}: ponta aponta (tail ${p.tail})`);
  }
  // cabeça encostada no topo: vai para baixo dos pés, ainda dentro da tela
  const it = { ax: vw / 2, ay: 12, fy: 52, w: 160, h: 34 }, [p] = layout([it], vw, vh);
  ok(p.lado === 'baixo' && p.top >= it.fy && dentro(p, it, vw, vh), `${vw}x${vh}: no topo, desce para baixo dos pés`);
}

console.log('3. quem fala fora da tela não ganha balão');
ok(layout([{ ax: -20, ay: 300, fy: 340, w: 100, h: 30 }], 390, 844)[0].hidden, 'à esquerda da tela');
ok(layout([{ ax: 200, ay: 900, fy: 940, w: 100, h: 30 }], 390, 844)[0].hidden, 'abaixo da tela');
ok(layout([{ ax: 200, ay: -80, fy: -40, w: 100, h: 30 }], 390, 844)[0].hidden, 'acima da tela');

console.log('4. vários balões perto: não se sobrepõem; o corpo do jogador fica livre');
for (const [vw, vh] of telas) {
  const itens = [0, 1, 2].map((k) => ({ ax: vw / 2 + k * 30, ay: vh / 2 + k * 6, fy: vh / 2 + 40, w: 150, h: 32 }));
  const jog = { l: vw / 2 - 10, r: vw / 2 + 10, t: vh / 2 - 90, b: vh / 2 - 40 }; // jogador logo acima dos NPCs
  const pos = layout(itens, vw, vh, [jog]), vis = pos.map((p, i) => [p, itens[i]]).filter(([p]) => !p.hidden);
  const rs = vis.map(([p, it]) => ret(p, it));
  ok(vis.length >= 2, `${vw}x${vh}: pelo menos 2 de 3 cabem (${vis.length})`);
  let sobre = 0; for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) if (cruza(rs[i], rs[j])) sobre++;
  ok(sobre === 0, `${vw}x${vh}: balões sem sobreposição`);
  ok(rs.every((r) => !cruza(r, jog)), `${vw}x${vh}: nenhum balão em cima do jogador`);
  ok(vis.every(([p, it]) => dentro(p, it, vw, vh)), `${vw}x${vh}: visíveis dentro da tela`);
}

console.log('5. coordenadas inteiras (texto nítido, sem meio pixel)');
const p = layout([{ ax: 200.37, ay: 400.61, fy: 440.2, w: 133, h: 31 }], 390, 844)[0];
ok(Number.isInteger(p.left) && Number.isInteger(p.top) && Number.isInteger(p.tail), 'left/top/tail inteiros');

console.log('6. interface ocupada em cima: vai para baixo/lado; sem lugar nenhum: oculto (nunca cobre jogador, UI ou outro balão)');
for (const [vw, vh] of telas) {
  const it = { ax: vw / 2, ay: 300, fy: 340, w: 140, h: 30 };
  const missao = { l: 0, t: 0, r: vw, b: 296 }; // missão/painel ocupando tudo em cima da cabeça
  const [p] = layout([it], vw, vh, [missao]);
  ok(!p.hidden && p.lado !== 'cima' && !cruza(ret(p, it), missao), `${vw}x${vh}: missão em cima → ${p.lado}`);
  const tudo = { l: 0, t: 0, r: vw, b: vh };
  ok(layout([it], vw, vh, [tudo])[0].hidden, `${vw}x${vh}: sem espaço → oculto`);
}
// vários balões disputando pouco espaço: os que não cabem ficam ocultos, os visíveis não se cruzam nem cobrem nada
for (const [vw, vh] of telas) {
  const itens = Array.from({ length: 8 }, (_, k) => ({ ax: vw / 2 + (k % 2) * 8, ay: 120 + k, fy: 160, w: 180, h: 34, prioridade: k === 7 ? 1 : 0 }));
  const evitar = [{ l: 0, t: 0, r: vw, b: 60 }, { l: vw / 2 - 10, r: vw / 2 + 10, t: 130, b: 170 }];
  const pos = layout(itens, vw, vh, evitar), vis = pos.map((p, i) => [p, itens[i]]).filter(([p]) => !p.hidden);
  let ruim = 0;
  for (let i = 0; i < vis.length; i++) {
    const a = ret(vis[i][0], vis[i][1]);
    if (evitar.some((e) => cruza(a, e)) || !dentro(vis[i][0], vis[i][1], vw, vh)) ruim++;
    for (let j = i + 1; j < vis.length; j++) if (cruza(a, ret(vis[j][0], vis[j][1]))) ruim++;
  }
  ok(ruim === 0, `${vw}x${vh}: ${vis.length}/8 visíveis sem cobrir nada`);
  ok(!pos[7].hidden, `${vw}x${vh}: o de maior prioridade aparece`);
}

console.log('7. medida do balão: mede de novo quando a tela muda, mesmo com o texto igual');
const { precisaMedir } = window.DL.Baloes;
const b = { txt: 'Oi!', geom: '390x844', w: 60 };
ok(!precisaMedir(b, 'Oi!', '390x844'), 'mesmo texto e mesma tela: usa o cache');
ok(precisaMedir(b, 'Oi!', '844x390'), 'girou o aparelho: mede de novo');
ok(precisaMedir(b, 'Oi!', '641x844'), 'passou do breakpoint (fonte/largura): mede de novo');
ok(precisaMedir(b, 'Olá!', '390x844'), 'texto novo: mede');
ok(precisaMedir({ txt: 'Oi!', geom: '390x844', w: 0 }, 'Oi!', '390x844'), 'medida zerada (estava escondido): mede de novo');

console.log(`\n${passes} ok, ${fails} falhas`);
process.exit(fails ? 1 : 0);
