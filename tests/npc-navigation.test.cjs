// Regressões de navegação: node tests/npc-navigation.test.cjs [diretório-do-projeto]
const path = require('path'), fs = require('fs');
const repo = process.argv[2] || path.resolve(__dirname, '..');
const T = 16;
global.window = { DL: { T } };
const DL = window.DL;
class Actor { constructor(x, y) { this.x = x; this.y = y; this.dir = 'down'; this.dist = 0; this.moving = false; } }
DL.Actor = Actor;
new Function(fs.readFileSync(path.join(repo, 'assets/js/engine/npc-navigation.js'), 'utf8'))(); // só no teste (arquivo do projeto)
function scene(rows) {
  const H = rows.length, W = rows[0].length, solid = new Uint8Array(W * H);
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') solid[y * W + x] = 1; }));
  const sc = { world: { W, H, solid, version: 1, items: [] }, drawables: [], player: null };
  sc.solidAt = (x, y) => { const tx = Math.floor(x / T), ty = Math.floor(y / T); return tx < 0 || ty < 0 || tx >= W || ty >= H || solid[ty * W + tx] === 1; };
  sc.hits = (x, y) => sc.solidAt(x - 5, y - 4) || sc.solidAt(x + 5, y - 4) || sc.solidAt(x - 5, y - 0.5) || sc.solidAt(x + 5, y - 0.5);
  return sc;
}
const P = (tx, ty) => ({ x: tx * T + 8, y: ty * T + 10 });
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('  FALHOU:', m); } };
// simula: agentes [{a, goal, speed}], verifica invariantes a cada quadro
function sim(sc, nav, agents, frames, opts = {}) {
  const dt = 1 / 60; let wallHits = 0, minPen = 0, maxSearch = 0; const st = new Map();
  for (let f = 0; f < frames; f++) {
    if (opts.each) opts.each(f);
    nav.begin(dt);
    maxSearch = Math.max(maxSearch, nav.stats.frameSearches);
    for (const g of agents) {
      if (st.get(g.a) === 'arrived' && opts.stopOnArrive !== false) continue;
      const before = { x: g.a.x, y: g.a.y };
      const r = nav.move(g.a, g.goal, g.speed || 40, dt);
      st.set(g.a, r);
      if (sc.hits(g.a.x, g.a.y) && !g.embedded) { wallHits++; if (opts.debug) console.log('   hit', f, r, before, g.a.x, g.a.y, nav.info(g.a).status); }
      // segmento percorrido livre (amostra)
      for (let k = 1; k <= 4; k++) { const x = before.x + (g.a.x - before.x) * k / 4, y = before.y + (g.a.y - before.y) * k / 4; if (sc.hits(x, y) && !g.embedded) { wallHits++; if (opts.debug) console.log('   seg', f, r, before, g.a.x, g.a.y, 'stuck', nav.st.get(g.a).stuckT.toFixed(2)); } }
      if (!sc.hits(g.a.x, g.a.y)) g.embedded = false;
    }
    maxSearch = Math.max(maxSearch, nav.stats.frameSearches);
    const all = nav.actors;
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j], px = 10 - Math.abs(a.x - b.x), py = 6 - Math.abs(a.y - b.y);
      if (px > 0 && py > 0) minPen = Math.max(minPen, Math.min(px, py));
    }
    if (agents.every((g) => st.get(g.a) === 'arrived') && !opts.full) return { frames: f, st, wallHits, minPen, maxSearch };
  }
  return { frames, st, wallHits, minPen, maxSearch };
}
const add = (sc, a) => { sc.drawables.push(a); return a; };
const near = (a, p, d = 2) => Math.hypot(a.x - p.x, a.y - p.y) <= d;

console.log('1. desvio de parede em L, sem tocar parede');
{ const sc = scene(['##########', '#........#', '#.######.#', '#.#....#.#', '#.#....#.#', '#........#', '##########']);
  const nav = new DL.NpcNavigation(sc); const a = add(sc, new Actor(P(1, 1).x, P(1, 1).y)); const g = P(5, 3);
  const r = sim(sc, nav, [{ a, goal: g }], 1500);
  ok(r.st.get(a) === 'arrived' && near(a, g), 'chegou'); ok(r.wallHits === 0, 'tocou parede ' + r.wallHits);
  ok(nav.stats.searches <= 2, 'A* em cache (buscas=' + nav.stats.searches + ')'); ok(sc.npcNavigation === nav, 'registrado na cena'); }

console.log('2. não corta quina diagonal (passagem fechada na diagonal)');
{ const sc = scene(['#####', '#..##', '#.#.#', '##..#', '#####']);
  // (1,1)->(3,3): diagonais bloqueadas por (2,2) e quinas (2,1)/(1,2)? (2,1)='.' (1,2)='.'?? mapa: linha2 "#.#.#"
  const nav = new DL.NpcNavigation(sc); const a = add(sc, new Actor(P(1, 1).x, P(1, 1).y));
  const r = sim(sc, nav, [{ a, goal: P(3, 3) }], 600);
  ok(r.st.get(a) === 'unreachable', 'inalcançável sem cortar quina: ' + r.st.get(a)); ok(r.wallHits === 0, 'sem parede'); }

console.log('3. destino dentro de parede → ponto livre mais próximo');
{ const sc = scene(['#######', '#.....#', '#..#..#', '#.....#', '#######']);
  const nav = new DL.NpcNavigation(sc); const a = add(sc, new Actor(P(1, 1).x, P(1, 1).y));
  const r = sim(sc, nav, [{ a, goal: P(3, 2) }], 800);
  ok(r.st.get(a) === 'arrived' && nav.info(a).goal.adjusted, 'chegou ajustado'); ok(!sc.hits(a.x, a.y), 'livre'); }

console.log('4. região fechada → unreachable com backoff (não refaz A* todo quadro)');
{ const sc = scene(['#######', '#..#..#', '#..#..#', '#######']);
  const nav = new DL.NpcNavigation(sc); const a = add(sc, new Actor(P(1, 1).x, P(1, 1).y));
  const r = sim(sc, nav, [{ a, goal: P(5, 2) }], 120, { full: true, stopOnArrive: false });
  ok(r.st.get(a) === 'unreachable', 'unreachable'); ok(nav.stats.searches <= 3, 'backoff buscas=' + nav.stats.searches); }

console.log('5. contorna personagem parado no meio da sala');
{ const sc = scene(['#########', '#.......#', '#.......#', '#.......#', '#########']);
  const nav = new DL.NpcNavigation(sc); const a = add(sc, new Actor(P(1, 2).x, P(1, 2).y)); const b = add(sc, new Actor(P(4, 2).x, P(4, 2).y));
  const r = sim(sc, nav, [{ a, goal: P(7, 2) }], 900);
  ok(r.st.get(a) === 'arrived', 'chegou: ' + r.st.get(a)); ok(r.minPen === 0, 'sem sobrepor pés (pen=' + r.minPen.toFixed(2) + ')'); ok(r.wallHits === 0, 'sem parede'); }

console.log('6. corredor de 1 tile com nicho: dois se cruzam (um dá passagem)');
{ const sc = scene(['###########', '#####.#####', '#.........#', '###########']);
  const nav = new DL.NpcNavigation(sc); const a = add(sc, new Actor(P(1, 2).x, P(1, 2).y)); const b = add(sc, new Actor(P(9, 2).x, P(9, 2).y));
  const r = sim(sc, nav, [{ a, goal: P(9, 2) }, { a: b, goal: P(1, 2) }], 3000);
  ok(r.st.get(a) === 'arrived' && r.st.get(b) === 'arrived', 'ambos chegaram: ' + r.st.get(a) + '/' + r.st.get(b) + ' em ' + r.frames + ' quadros');
  ok(r.minPen === 0, 'sem sobreposição (pen=' + r.minPen.toFixed(2) + ')'); ok(r.wallHits === 0, 'sem parede ' + r.wallHits); }

console.log('6b. corredor VERTICAL de 1 tile com nicho: só passa se um ceder (refúgio)');
{ const sc = scene(['####', '#.##', '#.##', '#.##', '#..#', '#.##', '#.##', '#.##', '####']);
  const nav = new DL.NpcNavigation(sc); const a = add(sc, new Actor(P(1, 1).x, P(1, 1).y)); const b = add(sc, new Actor(P(1, 7).x, P(1, 7).y));
  const r = sim(sc, nav, [{ a, goal: P(1, 7) }, { a: b, goal: P(1, 1) }], 4000);
  ok(r.st.get(a) === 'arrived' && r.st.get(b) === 'arrived', 'ambos chegaram: ' + r.st.get(a) + '/' + r.st.get(b) + ' em ' + r.frames + ' quadros');
  ok(r.minPen === 0, 'sem sobreposição'); ok(r.wallHits === 0, 'sem parede'); }

console.log('7. jogador parado em corredor vertical de 1 tile: NPC espera sem atravessar; jogador sai e ele chega');
{ const sc = scene(['###', '#.#', '#.#', '#.#', '#.#', '#.#', '#.#', '###']);
  const nav = new DL.NpcNavigation(sc); const a = add(sc, new Actor(P(1, 1).x, P(1, 1).y)); const pl = new Actor(P(1, 4).x, P(1, 4).y); sc.player = pl; sc.drawables.push(pl);
  const r1 = sim(sc, nav, [{ a, goal: P(1, 6) }], 240, { full: true, stopOnArrive: false });
  ok(r1.st.get(a) === 'blocked', 'blocked: ' + r1.st.get(a)); ok(r1.minPen === 0, 'não invadiu o jogador'); ok(a.y < pl.y, 'não passou');
  ok(nav.blocks(pl, pl.x, a.y + 3) === true, 'blocks(): jogador não entra no NPC'); ok(nav.blocks(pl, pl.x, pl.y + 3) === false, 'blocks(): afastar-se é livre');
  sc.player = null; sc.drawables.pop(); nav.stop(a);
  const r2 = sim(sc, nav, [{ a, goal: P(1, 6) }], 900);
  ok(r2.st.get(a) === 'arrived', 'chegou depois'); }

console.log('7b. corredor horizontal: a caixa 10x6 deixa passar ao lado de alguém sentado no tile de cima');
{ const sc = scene(['#######', '###.###', '#.....#', '#######']); // sentado em (3,1), corredor na linha 2
  const nav = new DL.NpcNavigation(sc); const a = add(sc, new Actor(P(1, 2).x, P(1, 2).y)); const sent = add(sc, new Actor(P(3, 1).x, P(3, 1).y));
  const r = sim(sc, nav, [{ a, goal: P(5, 2) }], 600);
  ok(r.st.get(a) === 'arrived', 'passou: ' + r.st.get(a)); ok(r.minPen === 0, 'sem sobrepor'); }

console.log('7c. hidden não se move');
{ const sc = scene(['######', '#....#', '######']); const nav = new DL.NpcNavigation(sc); const a = add(sc, new Actor(P(1, 1).x, P(1, 1).y)); a.hidden = true;
  nav.begin(1 / 60); const r = nav.move(a, P(4, 1), 40); ok(r === 'blocked' && a.x === P(1, 1).x, 'parado: ' + r); }

console.log('8. mapa muda embaixo do ator (móvel aparece) → reposiciona sem cair em cima de outro e chega');
{ const sc = scene(['#######', '#.....#', '#.....#', '#.....#', '#######']);
  const nav = new DL.NpcNavigation(sc); const a = add(sc, new Actor(P(2, 2).x, P(2, 2).y)); const b = add(sc, new Actor(P(1, 2).x, P(1, 2).y));
  sc.world.solid[2 * 7 + 2] = 1; sc.world.version++; ok(sc.hits(a.x, a.y), 'ficou dentro do móvel');
  const r = sim(sc, nav, [{ a, goal: P(5, 3), embedded: true }], 900);
  ok(r.st.get(a) === 'arrived', 'chegou: ' + r.st.get(a)); ok(r.wallHits === 0, 'não atravessou'); ok(r.minPen === 0, 'não caiu em cima do outro'); ok(nav.st.get(a).recovered === 1, 'recuperou uma vez'); }

console.log('9. canWalk restringe (só a "calçada" da linha 1), inclusive trechos e destino');
{ const sc = scene(['#########', '#.......#', '#.......#', '#.......#', '#########']);
  const canWalk = (x, y) => Math.floor((y - 2) / T) === 1 || Math.floor((y - 0.5) / T) === 1 && Math.floor((y - 4) / T) === 1;
  const cw = (x, y) => Math.floor((y - 4) / T) === 1 && Math.floor((y - 0.5) / T) === 1;
  const nav = new DL.NpcNavigation(sc, { canWalk: cw }); const a = add(sc, new Actor(P(1, 1).x, P(1, 1).y)); let off = 0;
  const r = sim(sc, nav, [{ a, goal: P(7, 3) }], 900, { each: () => { if (!cw(a.x, a.y)) off++; } });
  ok(r.st.get(a) === 'arrived' && nav.info(a).goal.adjusted, 'chegou ajustado na calçada'); ok(off === 0, 'saiu da calçada ' + off); }

console.log('10. 24 NPCs com móveis: sem parede, limite de CPU, sem sobreposição nova');
{ const rows = ['####################', '#..................#', '#..##....##....##..#', '#..................#', '#.....######.......#', '#..................#', '#..##....##....##..#', '#..................#', '####################'];
  const sc = scene(rows); const nav = new DL.NpcNavigation(sc); const free = [];
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '.') free.push([x, y]); }));
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ag = []; const used = new Set();
  while (ag.length < 24) { const [x, y] = free[Math.floor(rnd() * free.length)]; if (used.has(x + ',' + y)) continue; used.add(x + ',' + y); ag.push({ a: add(sc, new Actor(P(x, y).x, P(x, y).y)) }); }
  const goals = new Set(); for (const g of ag) { let k; do { k = free[Math.floor(rnd() * free.length)]; } while (goals.has(k + '')); goals.add(k + ''); g.goal = P(k[0], k[1]); }
  const t0 = Date.now(); const r = sim(sc, nav, ag, 2400, { full: true, });
  const arrived = ag.filter((g) => r.st.get(g.a) === 'arrived').length;
  ok(r.wallHits === 0, 'parede ' + r.wallHits); ok(r.maxSearch <= 6, 'buscas/quadro ' + r.maxSearch); ok(r.minPen === 0, 'pen ' + r.minPen.toFixed(2));
  ok(arrived >= 20, 'chegaram ' + arrived + '/24'); for (const g of ag) if (r.st.get(g.a) !== 'arrived') console.log('   ', r.st.get(g.a), Math.round(g.a.x), Math.round(g.a.y), '->', g.goal, JSON.stringify(nav.info(g.a)).slice(0,160), nav.st.get(g.a).refuge ? 'REF' : '', 'ocupado por', nav.actors.filter((b) => b !== g.a && Math.hypot(b.x - g.goal.x, b.y - g.goal.y) < 12).length); console.log('   chegaram', arrived, '/24 · buscas', nav.stats.searches, '· ms', Date.now() - t0); }

console.log('11. grid percebe mudança em world.solid (porta fecha)');
{ const sc = scene(['#######', '#.....#', '#######']); const nav = new DL.NpcNavigation(sc); const a = add(sc, new Actor(P(1, 1).x, P(1, 1).y));
  const r = sim(sc, nav, [{ a, goal: P(5, 1) }], 600, { each: (f) => { if (f === 5) sc.world.solid[1 * 7 + 3] = 1; } });
  ok(r.st.get(a) === 'unreachable', 'percebeu a porta fechada: ' + r.st.get(a)); ok(r.wallHits === 0, 'não atravessou'); }

console.log('12. spawn tira de parede e de cima de outro');
{ const sc = scene(['######', '#....#', '#.##.#', '######']); const nav = new DL.NpcNavigation(sc);
  const a = add(sc, new Actor(P(2, 2).x, P(2, 2).y)); const b = add(sc, new Actor(P(1, 1).x, P(1, 1).y)); const c = add(sc, new Actor(P(1, 1).x + 2, P(1, 1).y));
  ok(nav.spawn(a) && !sc.hits(a.x, a.y), 'saiu da parede'); ok(nav.spawn(c) && nav._pen(c.x, c.y, b) === 0, 'saiu de cima do outro'); ok(nav.spawn(b) === false, 'válido fica'); }

console.log('13. bug da rua: dois parados lado a lado, cliente atrás deles indo para a frente (desvio lateral)');
{ const rows = []; for (let y = 0; y < 44; y++) rows.push(y === 0 || y === 43 ? '#'.repeat(32) : '#' + '.'.repeat(30) + '#');
  const sc = scene(rows); const nav = new DL.NpcNavigation(sc); const t = (x, y) => ({ x: x * T, y: y * T });
  const g1 = add(sc, new Actor(t(23.1, 37.8).x, t(23.1, 37.8).y)), g2 = add(sc, new Actor(t(24.2, 37.8).x, t(24.2, 37.8).y));
  const c1 = add(sc, new Actor(t(23.68, 38.18).x, t(23.68, 38.18).y)), c2 = add(sc, new Actor(t(24.6, 38.6).x, t(24.6, 38.6).y));
  const r = sim(sc, nav, [{ a: c1, goal: t(23.35, 36.2) }, { a: c2, goal: t(24.4, 36.0) }], 1800);
  ok(r.st.get(c1) === 'arrived' && r.st.get(c2) === 'arrived', 'ambos chegaram: ' + r.st.get(c1) + '/' + r.st.get(c2) + ' em ' + r.frames + ' quadros (' + JSON.stringify(nav.info(c1)).slice(0, 120) + ')');
  ok(r.minPen === 0, 'sem sobreposição'); ok(g1.x === t(23.1, 37.8).x && g2.x === t(24.2, 37.8).x, 'parados não foram empurrados'); }

console.log('14. personagem que aparece (hidden → visível) no mesmo quadro já bloqueia');
{ const sc = scene(['#######', '#.....#', '#######']); const nav = new DL.NpcNavigation(sc);
  const a = add(sc, new Actor(P(1, 1).x, P(1, 1).y)); const d = add(sc, new Actor(a.x + 10.5, a.y)); d.hidden = true;
  nav.begin(1 / 60); d.hidden = false; // apareceu na porta depois do begin
  nav.move(a, P(5, 1), 60); ok(nav._pen(a.x, a.y, d) === 0, 'não entrou no recém-aparecido'); }

console.log('15. contato sem espaço: bots aguardam sem girar nem tremer e retomam quando libera');
for (const vertical of [true, false]) {
  const sc = scene(vertical ? ['###', '#.#', '#.#', '#.#', '#.#', '#.#', '###'] : ['#########', '#.......#', '#########']);
  const nav = new DL.NpcNavigation(sc);
  const a = add(sc, new Actor(P(1, 1).x, P(1, 1).y));
  const goal = vertical ? P(1, 5) : P(7, 1);
  const b = add(sc, new Actor(goal.x, goal.y));
  let turns = 0, travel = 0, overlap = false, lastDir = a.dir;
  for (let f = 0; f < 1200; f++) {
    nav.begin(1 / 60);
    const x = a.x, y = a.y;
    nav.move(a, goal, 30); nav.move(b, P(1, 1), 30);
    overlap ||= Math.abs(a.x - b.x) < 10 && Math.abs(a.y - b.y) < 6;
    if (f > 300) { travel += Math.hypot(a.x - x, a.y - y); if (a.dir !== lastDir) turns++; }
    lastDir = a.dir;
  }
  ok(turns === 0, 'orientação estável no contato: ' + turns + ' giros');
  ok(travel < 0.1, 'espera sem tremedeira: ' + travel.toFixed(3) + ' px');
  ok(!overlap, 'contato não sobrepõe personagens');
  b.hidden = true;
  const result = sim(sc, nav, [{ a, goal, speed: 30 }], 900);
  ok(result.st.get(a) === 'arrived', 'retoma quando o caminho libera');
}

console.log(`\n${passes} ok, ${fails} falhas`);
process.exit(fails ? 1 : 0);
