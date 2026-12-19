// Medicina Veterinária: o ranking por atendimento e o geral (assets/js/minigames/vet-logica.js). node tests/vet.test.cjs [diretório-do-projeto]
const path = require('path'), fs = require('fs');
const repo = process.argv[2] || path.resolve(__dirname, '..');
global.window = { DL: {} };
new Function(fs.readFileSync(path.join(repo, 'assets/js/minigames/vet-logica.js'), 'utf8'))();
const V = window.DL.VetLogica;
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('  FALHOU:', m); } };

console.log('ranking: por modo e geral (empate pelo menor tempo)');
const pq = [
  { id: 'a', apelido: 'Ana', pontos: 800, tempo: 200, em: 1 },
  { id: 'b', apelido: 'Bia', pontos: 800, tempo: 150, em: 2 },
  { id: 'c', apelido: 'Caio', pontos: 900, tempo: 300, em: 3 },
  { id: 'z', apelido: 'Zé', pontos: 0, tempo: 10, em: 4 },
];
const ord = V.ordenarRanking(pq);
ok(ord.map((l) => l.id).join() === 'c,b,a', 'mais pontos primeiro; empate → menor tempo; zero fica de fora');
ok(V.compararRanking({ pontos: 500, tempo: 100, em: 5 }, { pontos: 500, tempo: 100, em: 9 }) < 0, 'empate total → quem fez primeiro');
ok(V.compararRanking({ pontos: 500, tempo: null }, { pontos: 500, tempo: 400 }) > 0, 'sem tempo fica atrás no empate');
const posicoes = V.comPosicao([{ pontos: 9, tempo: 1 }, { pontos: 9, tempo: 1 }, { pontos: 8, tempo: 1 }]);
ok(posicoes.map((l) => l.pos).join() === '1,1,3', 'empate em pontos e tempo divide a posição');
const gr = [
  { id: 'a', apelido: 'Ana', pontos: 700, tempo: 120, em: 5 },
  { id: 'b', apelido: 'Bia', pontos: 700, tempo: 200, em: 6 },
  { id: 'd', apelido: 'Dani', pontos: 950, tempo: 100, em: 7 },
];
const geral = V.rankingGeral(pq, gr);
ok(geral.map((l) => l.id).join() === 'a,b,d,c', 'geral = soma dos dois modos; empate (1.500) → menor soma de tempos: ' + geral.map((l) => l.id + ':' + l.pontos + '/' + l.tempo).join(' '));
ok(geral[0].pontos === 1500 && geral[0].tempo === 320 && geral[0].pequenos === 800 && geral[0].grandes === 700, 'geral guarda os dois recordes e soma os tempos');
ok(geral.find((l) => l.id === 'c').grandes === 0 && geral.find((l) => l.id === 'd').pequenos === 0, 'quem jogou só um modo entra com 0 no outro');
ok(!geral.some((l) => l.id === 'z'), 'quem não pontuou não aparece');

console.log(`\n${passes} ok, ${fails} falhas`);
process.exit(fails ? 1 : 0);
