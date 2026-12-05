// Minigame de Agronomia "Herbicida na medida" (assets/js/minigames/agro-drone-logica.js):
// funções puras de dose e pontuação, simulação do drone e calibração com robôs.
// node tests/agro-drone.test.cjs [diretório-do-projeto]
const path = require('path'), fs = require('fs');
const repo = process.argv[2] || path.resolve(__dirname, '..');
global.window = { DL: {} };
new Function(fs.readFileSync(path.join(repo, 'assets/js/minigames/agro-drone-logica.js'), 'utf8'))();
const A = window.DL.AgroDrone, C = A.C;
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('  FALHOU:', m); } };
const perto = (a, b, tol) => Math.abs(a - b) <= (tol == null ? 1e-9 : tol);

console.log('1. fórmula da dose');
const soja = Object.assign({}, A.RODADAS[0], { area: 12 });
ok(A.doseIdeal(soja) === 24, 'dose total = 2,0 L/ha × 12 ha = 24 L');
const f = A.formulacao({ produtoL: 24, caldaHa: 15, area: 12 });
ok(perto(f.doseHa, 2) && f.caldaTotal === 180, 'dose por ha 2,0 e calda total 180 L');
ok(perto(f.concentracao, (24 / 180) * 100), 'concentração = produto ÷ calda total × 100');
ok(perto(f.concentracao, (f.doseHa / 15) * 100), 'concentração = dose/ha ÷ calda/ha × 100');

console.log('2. pontos da dose');
ok(A.pontosDose(0) === 100, 'dose exata vale 100');
ok(A.pontosDose(5) === 80 && A.pontosDose(-5) === 80, '5% de desvio (para mais ou para menos) vale 80');
ok(A.pontosDose(2.5) === 90, '2,5% vale 90');
ok(A.pontosDose(4.9) >= 80, 'até 5% ainda dá 80+');
ok(A.pontosDose(17.5) === 40, '17,5% vale 40');
ok(A.pontosDose(30) === 0 && A.pontosDose(-45) === 0 && A.pontosDose(300) === 0, 'acima de 30% zera');
ok(A.pontosDose(NaN) === 0, 'valor inválido zera');
let antes = 101, desce = true;
for (let d = 0; d <= 40; d += 0.5) { const p = A.pontosDose(d); if (p > antes) desce = false; antes = p; }
ok(desce, 'quanto maior o desvio, menor (ou igual) a pontuação');

console.log('3. rodada: nota, ajuda e avisos educativos');
let r = A.avaliarRodada(soja, { produtoL: 24, caldaHa: 15 });
ok(r.pontos === 100 && r.aviso === 'ok' && r.calda === 'ok', 'dose exata: 100 sem aviso');
r = A.avaliarRodada(soja, { produtoL: 25.2, caldaHa: 15 });
ok(perto(r.desvio, 5) && r.pontos === 80, '25,2 L (5% a mais) vale 80');
ok(A.avaliarRodada(soja, { produtoL: 24, caldaHa: 15, ajuda: true }).pontos === C.AJUDA_MAX, 'vendo a resposta, no máximo ' + C.AJUDA_MAX);
ok(A.avaliarRodada(soja, { produtoL: 40, caldaHa: 15 }).aviso === 'acima', '40 L em 12 ha (3,3 L/ha) passa do máximo da bula');
ok(A.avaliarRodada(soja, { produtoL: 12, caldaHa: 15 }).aviso === 'abaixo', '12 L em 12 ha (1,0 L/ha) fica abaixo do mínimo');
ok(A.avaliarRodada(soja, { produtoL: 18, caldaHa: 15 }).aviso === 'ok', 'no limite mínimo (1,5 L/ha) não avisa');
ok(A.avaliarRodada(soja, { produtoL: 24, caldaHa: 6 }).calda === 'baixa' && A.avaliarRodada(soja, { produtoL: 24, caldaHa: 30 }).calda === 'alta', 'aviso de calda fora da faixa do drone');

console.log('4. partida: 3ª rodada = talhões da missão');
let semente = 7;
const rng = () => { semente = (semente * 16807) % 2147483647; return (semente - 1) / 2147483646; };
for (let i = 0; i < 20; i++) {
  const p = A.montarPartida(rng);
  ok(p.rodadas.length === 3 && p.rodadas[2].area === p.missao.areaHa, 'área da 3ª rodada = área da missão');
  ok(p.missao.alvos.every((id) => A.talhao(id).cultura === 'pastagem'), 'missão só com pastagem');
  ok(p.rodadas.every((rd) => Number.isInteger(A.doseIdeal(rd) * 2)), 'dose ideal cabe no passo de 0,5 L');
}
ok(A.tanqueDaMissao(15, 14) === 262.5, 'tanque = 15 L/ha × 14 ha + 25% = 262,5 L');

/* ---------------- robôs da fase 2 ---------------- */
// passadas em zigue-zague no sentido mais comprido do talhão, com o bico ligado só dentro dele
function rotaTalhao(t, folga) {
  const R = C.RAIO, pts = [];
  const vertical = t.ph >= t.pw;
  const n = Math.round((vertical ? t.pw : t.ph) / (2 * R));
  for (let k = 0; k < n; k++) {
    const c = (vertical ? t.px : t.py) + R + k * 2 * R;
    const a = (vertical ? t.py : t.px) + folga, b = (vertical ? t.py + t.ph : t.px + t.pw) - folga;
    const [p, q] = k % 2 ? [b, a] : [a, b];
    pts.push(vertical ? [c, p] : [p, c], vertical ? [c, q] : [q, c]);
  }
  return pts;
}
function jogar(alvos, opcoes) {
  const o = Object.assign({ folga: 3, ruido: 0, bicoSempre: false, dt: 1 / 60, desvio: null, seed: 3 }, opcoes);
  let sd = o.seed;
  const rnd = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
  const s = A.criarMissao({ alvos, caldaHa: 15 });
  const rota = [];
  // visita os alvos do mais perto ao mais longe da sede
  const ordem = alvos.slice().sort((a, b) => A.talhao(b).py - A.talhao(a).py);
  for (const id of ordem) {
    const pts = rotaTalhao(A.talhao(id), o.folga);
    rota.push({ p: pts[0], bico: o.bicoSempre });
    pts.forEach((p, i) => i && rota.push({ p, bico: true }));
  }
  if (o.desvio) rota.splice(1, 0, { p: o.desvio, bico: true });   // passa pulverizando por onde não devia
  let i = 0;
  while (!s.fim && i < rota.length) {
    const w = rota[i];
    s.ligar(!!(w.bico || o.bicoSempre));
    const dx = w.p[0] - s.x, dy = w.p[1] - s.y, d = Math.hypot(dx, dy);
    if (d < 1.5) { i++; continue; }
    const j = o.ruido ? (rnd() - 0.5) * o.ruido : 0;
    const v = Math.min(1, d / 6);
    s.passo(o.dt, { x: (dx / d) * v + j, y: (dy / d) * v - j });
  }
  if (!s.fim) s.encerrar();
  const st = s.estatisticas();
  const f2 = A.pontosFase2(st);
  return { s, st, f2, bonus: A.bonusTempo(st.tempo, f2.completa) };
}

console.log('5. drone: só os talhões da missão contam');
let j = jogar(['C', 'F']);
ok(j.f2.completa && j.s.fim === 'meta', 'robô bom completa a missão (cobertura ' + (j.st.cobertura * 100).toFixed(1) + '%)');
ok(j.st.conta[2] === 0 && j.st.conta[1] === 0, 'robô bom não toca outro talhão nem a APP');
ok(j.st.sobra >= 0 && j.st.sobra < j.st.tanque0 * C.SOBRA_TOLERADA / 100, 'sobra pouca calda (sem penalidade)');
const s0 = A.criarMissao({ alvos: ['C', 'F'], caldaHa: 15 });
s0.x = A.talhao('A').px + 40; s0.y = A.talhao('A').py + 40; s0.ligar(true);
for (let k = 0; k < 60; k++) s0.passo(1 / 60, { x: 1, y: 0 });
ok(s0.cobertura() === 0 && s0.estatisticas().conta[2] > 0, 'pulverizar talhão fora da missão não conta cobertura e vira penalidade');
const s1 = A.criarMissao({ alvos: ['C', 'F'], caldaHa: 15 });
s1.ligar(true);
for (let k = 0; k < 60; k++) s1.passo(1 / 60, { x: 0, y: 0 });
ok(s1.estatisticas().desperdicio > 0 && s1.cobertura() === 0, 'parado com o bico ligado: desperdício');
const s2 = A.criarMissao({ alvos: ['C', 'F'], caldaHa: 15, tanqueL: 5 });
s2.ligar(true);
for (let k = 0; k < 600 && !s2.fim; k++) s2.passo(1 / 60, { x: 0, y: 0 });
ok(s2.fim === 'calda' && s2.tanque === 0 && !s2.bico, 'sem calda: missão acaba e o bico desliga');
ok(A.pontosFase2(s2.estatisticas()).penalidades.some((p) => p.id === 'sem-calda'), 'penalidade de ficar sem calda');
const s3 = A.criarMissao({ alvos: ['C', 'F'], caldaHa: 15 });
for (let k = 0; k < C.TEMPO_MAX * 10 + 20 && !s3.fim; k++) s3.passo(0.1, { x: 0, y: 0 });
ok(s3.fim === 'tempo' && s3.tempo === C.TEMPO_MAX, 'cronômetro para no tempo máximo');
ok(A.pontosFase2(s3.estatisticas()).total === 0, 'sem pulverizar nada, fase 2 vale 0');

console.log('6. tempo e pontuação final');
ok(A.bonusTempo(C.TEMPO_BOM, true) === 100 && A.bonusTempo(10, true) === 100, 'rápido: bônus cheio');
ok(A.bonusTempo(C.TEMPO_MAX, true) === 0, 'no tempo máximo: sem bônus');
ok(A.bonusTempo(50, true) > A.bonusTempo(70, true), 'menos tempo, mais bônus');
ok(A.bonusTempo(20, false) === 0, 'missão incompleta não ganha bônus');
const fin = A.pontuacaoFinal({ rodadas: [{ pontos: 100 }, { pontos: 90 }, { pontos: 80 }], fase2: { total: 350, completa: true }, tempo: C.TEMPO_BOM });
ok(fin.fase1 === 270 && fin.fase2 === 350 && fin.bonus === 100 && fin.total === 720, 'final = fase 1 + fase 2 + bônus de tempo');
ok(fin.tempo === C.TEMPO_BOM, 'missão concluída: o tempo vai para o ranking');
ok(A.pontuacaoFinal({ rodadas: [], fase2: { total: 100, completa: false }, tempo: 3 }).tempo === null, 'missão incompleta: sem tempo no ranking (não ganha desempate)');
ok(C.PONTOS_RODADA * 3 + C.PTS_COBERTURA + C.PTS_PRECISAO + C.PTS_TEMPO === C.BRUTO_MAX, 'máximo 800');

console.log('7. calibração com robôs (missões C+F, C+D, D+F)');
for (const alvos of A.MISSOES) {
  const bom = jogar(alvos);
  const medio = jogar(alvos, { ruido: 1.2, folga: 0, seed: 11 });
  const relaxado = jogar(alvos, { bicoSempre: true, folga: -6 });
  const errado = jogar(alvos, { desvio: [A.talhao('E').px + 60, A.talhao('E').py + 30] });
  const t = (x) => (x.f2.total + x.bonus) + ' (' + (x.st.cobertura * 100).toFixed(0) + '%, ' + x.st.tempo.toFixed(1) + ' s, ' + x.st.fim + ', sobra ' + (x.st.sobra / x.st.tanque0 * 100).toFixed(0) + '%)';
  console.log('   ' + alvos.join('+') + ': bom ' + t(bom) + ' · médio ' + t(medio) + ' · bico sempre ligado ' + t(relaxado) + ' · passou por cima da soja ' + t(errado));
  ok(bom.f2.total + bom.bonus >= 440, alvos + ': robô bom faz 440+ na fase 2');
  ok(relaxado.f2.total < bom.f2.total - 40, alvos + ': deixar o bico ligado no caminho custa caro');
  ok(errado.f2.penalidades.some((p) => p.id === 'nao-solicitado'), alvos + ': passar sobre a soja é penalizado');
}

console.log(`\n${passes} ok, ${fails} falhas`);
process.exit(fails ? 1 : 0);
