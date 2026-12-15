// Núcleo de colisão: classificação (world.js), caixas finas, deslizamento e consulta de debug (scene.js).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const DL = { T: 16, itemGeom() {}, makeSheet: () => ({}), renderFloor: () => ({}) };
const ctx = vm.createContext({ window: { DL }, console, performance: { now: () => 0 }, document: { addEventListener() {} } });
vm.runInContext(fs.readFileSync('assets/js/engine/world.js', 'utf8'), ctx);
vm.runInContext(fs.readFileSync('assets/js/engine/scene.js', 'utf8'), ctx);
const T = DL.T;
let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };

// sala 12 × 8 cercada de parede
const sala = (items, extra) => DL.buildMap(Object.assign({ id: 't', tiles: [
  '############',
  '#..........#',
  '#..........#',
  '#..........#',
  '#..........#',
  '#..........#',
  '#..........#',
  '############',
], items }, extra));
function cena(world) {
  const sc = Object.create(DL.Scene.prototype);
  sc.world = world;
  return sc;
}
const ator = (x, y) => ({ x, y, vx: 0, vy: 0 });
const idx = (w, tx, ty) => ty * w.W + tx;

// 1. classificação
{
  const w = sala([
    { id: 'MESA', kind: 'table', tx: 2, ty: 2, tw: 2 },                       // padrão: sólido na grade
    { id: 'TAP', kind: 'tapete', tx: 5, ty: 2, tw: 2, th: 2 },                // catálogo: decorativo
    { id: 'TAP-SOLIDO', kind: 'tapete', tx: 8, ty: 2, solid: true },          // solid explícito vence o catálogo
    { id: 'RUG', kind: 'xyz', rug: true, tx: 9, ty: 2 },                      // rug: true é piso
    { id: 'POSTE', kind: 'poste', tx: 2, ty: 5, solid: true, hit: DL.Colisao.caixaBase(2, 5, 4, 4) },
    { id: 'CADEIRA', kind: 'cadeira-preta', tx: 6, ty: 5, solid: false, bloco: [6 * T + 3, 5 * T + 3, 6 * T + 13, 5 * T + 13] },
    { id: 'DECO', kind: 'poste', tx: 9, ty: 5, colisao: 'decorativa', hit: [9 * T, 5 * T, 10 * T, 6 * T] },
    { id: 'PLANTA', kind: 'planta-alta', tx: 10, ty: 5 },                     // fora do catálogo: segue sólido (sem adivinhar por nome)
    { id: 'FRAC', kind: 'x', tx: 3.5, ty: 3.5 },                              // fracionário ainda cobre as células inteiras
  ]);
  const c = (id) => w.byId[id]._colisao;
  ok(c('MESA') === 'grade' && w.solid[idx(w, 2, 2)] && w.solid[idx(w, 3, 2)] && w.solidFisico[idx(w, 3, 2)], 'sólido padrão continua na grade');
  ok(c('TAP') === 'decorativa' && !w.solid[idx(w, 5, 2)] && w.byId.TAP.solid === false, 'tapete do catálogo não bloqueia');
  ok(c('TAP-SOLIDO') === 'grade' && w.solidFisico[idx(w, 8, 2)], 'solid explícito vence o catálogo');
  ok(c('RUG') === 'decorativa', 'rug: true é decorativo');
  ok(c('POSTE') === 'fina' && w.solid[idx(w, 2, 5)] && !w.solidFisico[idx(w, 2, 5)], 'sólido com hit: fino para o jogador, tile para o NPC');
  ok(c('CADEIRA') === 'fina' && !w.solid[idx(w, 6, 5)] && !w.solidFisico[idx(w, 6, 5)], 'bloco legado com solid:false: fino, fora da navegação (como antes)');
  ok(c('DECO') === 'decorativa' && !w.collisionAt(9 * T + 8, 5 * T + 8, 0, 0), "colisao: 'decorativa' vence o hit");
  ok(c('PLANTA') === 'grade', 'kind desconhecido não é inferido por substring');
  ok(w.solid[idx(w, 3, 3)] && w.solid[idx(w, 4, 4)], 'posição fracionária cobre células inteiras');
}

// 2. caixas finas, consulta e debug
{
  const hit = [5 * T + 6, 3 * T + 6, 5 * T + 10, 3 * T + 10]; // poste de 4 × 4 px no meio do tile
  const w = sala([{ id: 'POSTE', kind: 'poste', tx: 5, ty: 3, solid: true, hit }]);
  const sc = cena(w);
  ok(sc.solidAt(5 * T + 8, 3 * T + 8), 'ponto dentro da caixa colide');
  ok(!sc.solidAt(5 * T + 2, 3 * T + 2), 'resto do tile do poste é livre');
  ok(sc.hits(5 * T + 8, 3 * T + 10), 'pé de 10 px sobre um poste de 4 px colide (caixa inteira, não só cantos)');
  ok(!sc.hits(5 * T + 8, 3 * T + 5.9), 'pé logo acima do poste passa');
  const em = sc.colisaoEm(5 * T + 8, 3 * T + 8);
  ok(em && em.id === 'POSTE' && em.tipo === 'fina' && em.rect.join() === hit.join(), 'colisaoEm identifica o objeto');
  ok(sc.colisaoEm(0, 0).tipo === 'tile', 'parede aparece como tile');
  ok(sc.colisaoEm(3 * T, 3 * T) === null, 'chão livre: null');
  const boxes = sc.colisoes();
  ok(boxes.some((b) => b.id === 'POSTE' && b.tipo === 'fina') && boxes.some((b) => b.tipo === 'tile'), 'colisoes() lista tiles e caixas finas');
  // remove/add mantêm o índice
  w.remove(w.byId.POSTE);
  ok(!sc.solidAt(5 * T + 8, 3 * T + 8) && !w.solid[idx(w, 5, 3)], 'remover tira caixa e tile de navegação');
  w.add({ id: 'NOVO', kind: 'lixeira', tx: 5, ty: 3, solid: true, hit });
  ok(sc.colisaoEm(5 * T + 8, 3 * T + 8).id === 'NOVO', 'add atualiza o índice');
}

// 3. deslizamento
{
  const w = sala([{ id: 'BLOCO', kind: 'caixa', tx: 6, ty: 2, th: 4 }]); // coluna sólida x 6, y 2..5
  const sc = cena(w);
  // diagonal contra a coluna: x para, y continua e a velocidade tangencial fica
  const a = ator(6 * T - 6, 4 * T); a.vx = 50; a.vy = 30;
  const y0 = a.y;
  for (let i = 0; i < 10; i++) sc.moveActor(a, 1, 1);
  ok(a.x <= 6 * T - 5 && a.x >= 6 * T - 6, 'não atravessa nem recua');
  ok(a.y === y0 + 10, 'desliza no eixo livre a cada passo');
  ok(a.vy === 30 && a.vx === 0, 'só o eixo que bateu perde velocidade');
  // reto contra a quina de cima: o empurrãozinho contorna
  const b = ator(6 * T - 6, 2 * T + 2);
  let passou = false;
  for (let i = 0; i < 40 && !passou; i++) { sc.moveActor(b, 1, 0); passou = b.x > 7 * T + 5; }
  ok(passou, 'contorna a quina andando reto');
  // corredor de exatamente o pé + folga: passa
  const w2 = sala([{ id: 'A', kind: 'p', tx: 4, ty: 3, solid: true, hit: [4 * T, 3 * T, 4 * T + 8, 3 * T + 8] },
    { id: 'B', kind: 'p', tx: 5, ty: 3, solid: true, hit: [5 * T + 12, 3 * T, 5 * T + 20, 3 * T + 8] }]);
  const sc2 = cena(w2), c = ator(4 * T + 18, 2 * T);
  for (let i = 0; i < 40; i++) sc2.moveActor(c, 0, 1);
  ok(c.y > 4 * T + 4, 'passa entre dois postes com vão visualmente livre');
  // sem nunca entrar em sólido
  const d = ator(3 * T, 3 * T);
  for (let i = 0; i < 300; i++) { sc.moveActor(d, Math.cos(i) * 2, Math.sin(i * 1.7) * 2); ok(!sc.hits(d.x, d.y), 'nunca termina dentro de sólido'); }
}

// 4. compatibilidade: mundo sem solidFisico (testes/mapas antigos) e solidAt sobrescrito pelo mapa
{
  const w = { W: 4, H: 4, solid: new Uint8Array(16) };
  w.solid[5] = 1;
  const sc = cena(w);
  ok(sc.solidAt(T + 1, T + 1) && !sc.solidAt(2 * T + 1, 2 * T + 1), 'world sem solidFisico usa world.solid');
  ok(!sc.hits(3 * T, 3 * T + 8), 'sem collisionAt: só a grade');
  const sw = sala([]), s2 = cena(sw), extra = [3 * T, 3 * T, 4 * T, 4 * T];
  s2.solidAt = function (x, y) { return Object.getPrototypeOf(this).solidAt.call(this, x, y) || (x > extra[0] && x < extra[2] && y > extra[1] && y < extra[3]); };
  ok(s2.hits(3 * T + 8, 3 * T + 8), 'override de solidAt do mapa continua valendo em hits()');
}

// 5. sem tunneling com deslocamento grande (dt alto, skate) e encosta limitado
{
  const w = sala([{ id: 'POSTE', kind: 'poste', tx: 5, ty: 3, solid: true, hit: [5 * T + 6, 3 * T, 5 * T + 9, 3 * T + 16] }]);
  const sc = cena(w);
  const a = ator(4 * T, 3 * T + 8);
  sc.moveActor(a, 40, 0); // 40 px num quadro: antes pulava o poste de 3 px
  ok(a.x + 5 <= 5 * T + 6 && a.x + 5 > 5 * T + 5, 'para rente ao poste fino, sem atravessar');
  const b = ator(9 * T, 3 * T + 8);
  sc.moveActor(b, 60, 0);
  ok(b.x + 5 <= 11 * T && b.x + 5 > 11 * T - 1, 'para rente à parede');
  ok(!sc.hits(a.x, a.y) && !sc.hits(b.x, b.y), 'nenhum termina dentro de sólido');
  const c = ator(5 * T + 0.9, 3 * T + 8); // pé a 0,1 px do poste
  const x0 = c.x;
  sc.encosta(c, 0.1, 'x');
  ok(c.x - x0 <= 0.1 + 1e-9, 'encosta nunca anda mais que o pedido');
  const d = ator(4 * T, 3 * T + 8); d.vx = 0; d.vy = 0;
  sc.moveActor(d, 10, 0);
  ok(d.x === 4 * T + 10, 'vx zerado pelo chamador não impede os passos seguintes');
}

// 6. debug: tipos normalizados e footprint real arredondado
{
  const w = sala([{ id: 'MESA', kind: 'table', tx: 2.5, ty: 2.5 }, { id: 'SF', kind: 'x', tx: 6, ty: 2, solid: false }]);
  const sc = cena(w), bx = sc.colisoes();
  const mesa = bx.find((b) => b.id === 'MESA');
  ok(mesa.tipo === 'solida' && mesa.rect.join() === [2 * T, 2 * T, 4 * T, 4 * T].join(), 'item na grade: solida, com os tiles inteiros que a física bloqueia');
  ok(bx.find((b) => b.id === 'SF').tipo === 'decorativa', 'solid:false sem caixa aparece como decorativa');
  ok(sc.colisaoEm(2 * T + 1, 2 * T + 1).tipo === 'solida' && sc.colisaoEm(2 * T + 1, 2 * T + 1).id === 'MESA', 'colisaoEm normaliza e acha o dono');
}

// 7. ator que já começa dentro de um sólido consegue sair (não fica preso pelos passos curtos)
{
  const w = sala([{ id: 'M', kind: 'm', tx: 4, ty: 3 }]);
  const sc = cena(w), a = ator(4 * T + 8, 3 * T + 8);
  ok(sc.hits(a.x, a.y), 'começa dentro');
  sc.moveActor(a, -30, 0);
  ok(!sc.hits(a.x, a.y) && a.x === 4 * T + 8 - 30, 'sai andando');
}

// 8. caixaBase centrada no footprint (base dos sprites em px + 8, py + 8), com deslocamento opcional
{
  ok(DL.Colisao.caixaBase(2, 3, 4, 4).join() === [2 * T + 6, 3 * T + 6, 2 * T + 10, 3 * T + 10].join(), 'centro do tile');
  ok(DL.Colisao.caixaBase(2, 3, 6, 4, 2, 1).join() === [3 * T - 3, 3 * T + 6, 3 * T + 3, 3 * T + 10].join(), 'centro de footprint 2 × 1');
  ok(DL.Colisao.caixaBase(2, 3, 4, 4, 1, 1, -3.5, 3.5).join() === [2 * T + 2.5, 3 * T + 9.5, 2 * T + 6.5, 3 * T + 13.5].join(), 'offset do sprite');
}

// 9. nudge nunca termina dentro de sólido (repro do Codex: o vão em k=3 não vale para o passo de 1,1 px)
{
  const sc = cena(sala([]));
  sc.actorHits = (_a, x, y) => (x > 0.5 && y < 3) || (y > 0.2 && y < 1.5);
  const a = { x: 0, y: 0, vx: 1, vy: 0 };
  sc.nudge(a, 1, 'y');
  ok(!sc.actorHits(a, a.x, a.y), 'posição depois do nudge é livre');
  // caminho lateral bloqueado no meio: não pula a faixa
  const b = { x: 0, y: 0, vx: 0, vy: 0 };
  sc.actorHits = (_a, x, y) => (x > 0.5 && y < 4) || (y > 0.6 && y < 0.9);
  const y0 = b.y;
  sc.nudge(b, 5, 'y');
  ok(b.y === y0 || !sc.actorHits(b, b.x, b.y) && !(b.y > 0.6), 'não atravessa faixa no caminho lateral');
}
// 10. sobreposto não atravessa parede indo mais fundo
{
  const w = sala([{ id: 'MURO', kind: 'm', tx: 4, ty: 1, tw: 2, th: 6 }]); // muro de 32 px
  const sc = cena(w), a = ator(4 * T + 4, 3 * T + 8); // pé entrou 4 px pela esquerda
  sc.moveActor(a, 40, 0);
  ok(a.x <= 4 * T + 4, 'não atravessa o muro para a direita');
  sc.moveActor(a, -10, 0);
  ok(!sc.hits(a.x, a.y), 'sai pelo lado de onde entrou');
}

console.log('collision-engine: ' + n + ' ok');
