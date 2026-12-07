// Minigame de ADS "Fluxograma lógico" (assets/js/minigames/ads-fluxograma.js): node tests/ads-fluxograma.test.cjs [diretório-do-projeto]
// Confere, sem navegador, que cada fase tem solução, que as setas e os blocos batem com os caminhos dos testes
// e que a execução para no lugar certo quando falta bloco ou o bloco é errado.
const path = require('path'), fs = require('fs');
const repo = process.argv[2] || path.resolve(__dirname, '..');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('  FALHOU:', m); } };

global.window = { DL: {} };
new Function(fs.readFileSync(path.join(repo, 'assets/js/minigames/ads-fluxograma.js'), 'utf8'))();
const F = window.DL.AdsFluxograma;

console.log('1. as fases estão bem montadas');
ok(F && F.FASES.length === 3, 'três fases');
F.FASES.forEach((fase, i) => {
  const ids = new Set(fase.nos.map((n) => n.id));
  ok(ids.size === fase.nos.length, `fase ${i + 1}: ids de nós únicos`);
  const blocos = new Set(fase.blocos.map((b) => b.id));
  ok(blocos.size === fase.blocos.length, `fase ${i + 1}: ids de blocos únicos`);
  const espacos = fase.nos.filter((n) => n.espera);
  ok(espacos.length >= 3, `fase ${i + 1}: pelo menos 3 espaços para preencher`);
  ok(fase.blocos.length > espacos.length, `fase ${i + 1}: tem blocos de distração`);
  for (const n of espacos) {
    ok(blocos.has(n.espera), `fase ${i + 1}: o bloco ${n.espera} do espaço ${n.id} existe`);
    ok(typeof n.dica === 'string' && n.dica.length > 20, `fase ${i + 1}: o espaço ${n.id} tem dica`);
  }
  ok(new Set(espacos.map((n) => n.espera)).size === espacos.length, `fase ${i + 1}: cada bloco certo vai em um só espaço`);
  for (const b of fase.blocos) ok(F.TIPOS[b.tipo], `fase ${i + 1}: tipo conhecido para ${b.id}`);
  for (const a of fase.arestas) {
    ok(ids.has(a.de) && ids.has(a.para), `fase ${i + 1}: seta ${a.de}→${a.para} liga nós que existem`);
    ok(a.pts.every((p) => p[0] >= 0 && p[0] <= (fase.largura || 400) && p[1] >= 0 && p[1] <= fase.altura), `fase ${i + 1}: seta ${a.de}→${a.para} cabe no desenho`);
  }
  // nenhum bloco encosta em outro (espaço: o retângulo tracejado ou o bloco certo, o que for maior)
  const W = { term: 46, proc: 64, io: 66, dec: 75, loop: 74, slot: 68 }, Hh = { term: 14, proc: 17, io: 17, dec: 22, loop: 18, slot: 18 };
  const caixa = (n) => {
    const t = n.espera ? fase.blocos.find((b) => b.id === n.espera).tipo : n.tipo;
    const w = n.espera ? Math.max(W.slot, W[t]) : W[t], h = n.espera ? Math.max(Hh.slot, Hh[t]) : Hh[t];
    return [n.x - w, n.y - h, n.x + w, n.y + h];
  };
  for (const a of fase.nos) for (const b of fase.nos) if (a.id < b.id) {
    const A = caixa(a), B = caixa(b);
    ok(A[2] + 4 <= B[0] || B[2] + 4 <= A[0] || A[3] + 4 <= B[1] || B[3] + 4 <= A[1], `fase ${i + 1}: ${a.id} e ${b.id} não se encostam`);
  }
  for (const n of fase.nos) ok(n.y > 0 && n.y < fase.altura && n.x > 0 && n.x < (fase.largura || 400), `fase ${i + 1}: nó ${n.id} cabe no desenho`);
  for (const c of fase.cenarios) {
    ok(fase.nos.find((n) => n.id === c.caminho[0]).tipo === 'term', `fase ${i + 1}, "${c.nome}": começa num terminal`);
    ok(fase.nos.find((n) => n.id === c.caminho[c.caminho.length - 1]).tipo === 'term', `fase ${i + 1}, "${c.nome}": termina num terminal`);
    for (let k = 1; k < c.caminho.length; k++) ok(!!F.arestaDe(fase, c.caminho[k - 1], c.caminho[k]), `fase ${i + 1}, "${c.nome}": existe a seta ${c.caminho[k - 1]}→${c.caminho[k]}`);
  }
  // todo espaço é alcançado por algum teste (senão um bloco errado ali passaria)
  ok(F.ordemDosEspacos(fase).length === espacos.length, `fase ${i + 1}: todos os espaços são testados`);
});

console.log('2. a execução');
F.FASES.forEach((fase, i) => {
  const certo = {};
  fase.nos.filter((n) => n.espera).forEach((n) => { certo[n.id] = n.espera; });
  ok(F.avaliar(fase, certo).ok, `fase ${i + 1}: a solução passa em todos os testes`);
  const vazio = F.avaliar(fase, {});
  ok(!vazio.ok && vazio.falha.no === F.ordemDosEspacos(fase)[0] && /vazio/.test(vazio.falha.msg), `fase ${i + 1}: vazio para no primeiro espaço`);
  // cada distração, em cada espaço, é recusada com uma explicação
  for (const n of fase.nos.filter((x) => x.espera)) {
    for (const b of fase.blocos.filter((x) => x.id !== n.espera)) {
      const r = F.avaliar(fase, Object.assign({}, certo, { [n.id]: b.id }));
      ok(!r.ok && r.falha.no === n.id && r.falha.msg.length > 20, `fase ${i + 1}: ${b.id} no espaço ${n.id} é recusado`);
    }
  }
});
const f1 = F.FASES[0];
ok(/Se \/ Senão/.test(F.motivo(f1, f1.nos.find((n) => n.id === 'b'), 'x-desligar')), 'tipo errado: a mensagem diz o tipo que falta');
ok(/tipo está certo/.test(F.motivo(f1, f1.nos.find((n) => n.id === 'b'), 'x-chuva')), 'tipo certo, texto errado: a mensagem diz isso');

console.log('3. as estrelas');
ok(F.estrelas(0, 0) === 3 && F.estrelas(0, 1) === 3, 'sem dica e no máximo 1 erro: 3 estrelas');
ok(F.estrelas(1, 0) === 2 && F.estrelas(0, 3) === 2, 'um pouco de ajuda: 2 estrelas');
ok(F.estrelas(3, 2) === 1, 'muita ajuda: 1 estrela');

console.log(`\n${passes} ok, ${fails} falhas`);
process.exit(fails ? 1 : 0);
