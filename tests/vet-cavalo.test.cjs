// node tests/vet-cavalo.test.cjs — o dentista do cavalo (assets/js/minigames/veterinaria/): textos, sustos em todas as etapas e a nota
const fs = require('fs'), path = require('path'), vm = require('vm');
const D = path.join(__dirname, '../assets/js/minigames/veterinaria/');
const nada = () => {};
global.window = { DL: { Bio: { R: nada, disco: nada, mk: () => ({ getContext: () => ({}) }), clamp: (v, a, b) => Math.max(a, Math.min(b, v)) } } };
for (const f of ['tinta', 'arte-cao', 'config', 'dados', 'placar', 'rosto', 'reacao', 'arte-campo', 'etapas', 'dados-cavalo', 'arte-cavalo', 'arte-boca', 'sustos-cavalo', 'etapas-cavalo', 'gestos-cavalo']) vm.runInThisContext(fs.readFileSync(D + f + '.js', 'utf8'), { filename: f + '.js' });
const Vet = window.DL.Vet, CFG = Vet.CFG_CAVALO, DA = Vet.DADOS_CAVALO, Boca = Vet.Boca;
let bons = 0, ruins = 0;
const ok = (c, s) => { if (c) bons++; else { ruins++; console.error('FALHA:', s); } };
const DT = 1 / 60;
const reacao = (q) => new Vet.Reacao({ cfg: CFG.REACAO, cenas: Vet.SustosCavalo(q) });

ok(DA.ETAPAS.length === 9 && new Set(DA.ETAPAS.map((e) => e.id)).size === 9, '9 etapas diferentes');
for (const e of DA.ETAPAS) ok(e.nome && e.faz && e.sabia && e.ferramenta && typeof Vet.EtapasCavalo[e.id] === 'function', 'etapa completa: ' + e.id);
ok(CFG.ID === 'vet_grandes', 'o ranking é o mesmo de sempre');
ok(CFG.TRANSICAO.fim <= 2, 'do cartão à boca em até 2 s');
ok(Object.keys(DA.PACIENTES).join() === Vet.Cav.ORDEM.join(), 'três cavalos, os mesmos nos textos e nos desenhos');
// a boca abre girando: nenhum ponto da mandíbula muda de distância
for (const ab of [0.25, 0.5, 1]) { const a = Boca.gira(60, 100, ab), b = Boca.gira(300, 120, ab); ok(Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1]) - Math.hypot(240, 20)) < 1e-6, 'a mandíbula não deforma (' + ab + ')'); }
ok(Boca.MOL(0)[0] - 78 > 60, 'há um vão vazio entre os incisivos e os dentes do fundo');
for (const q of Vet.Cav.ORDEM) for (const n of [1, 2, 3]) {
  const r = reacao(q), vistas = new Set(); let rep = 0, u = -1;
  for (let i = 0; i < 300; i++) { r.nivel = 0; r.entra(n); if (r.v === u) rep++; u = r.v; vistas.add(u); }
  ok(rep === 0 && vistas.size === 4, q + ', nível ' + n + ': 4 variações, nunca a mesma em seguida');
  let ruim = 0; const ve = (o) => { for (const k in o) { if (typeof o[k] === 'number' && !Number.isFinite(o[k])) ruim++; else if (o[k] && typeof o[k] === 'object') ve(o[k]); } };
  for (let v = 0; v < 4; v++) { r.nivel = n; r.v = v; for (let t = 0; t < 3.3; t += 0.02) { r.t = t; ve(r.aplica(Vet.Cav.POSE())); } }
  ok(!ruim, q + ', nível ' + n + ': poses sem número quebrado');
}
// EM TODAS AS ETAPAS: a mão desvairada passa pelos níveis e chega ao pânico; a mão parada não assusta
function mesa(r) {
  const m = { Z: 1, mundo: Vet.EtapasCavalo.mundo(), reacao: r, fim: false, v: 'E', vista: () => m.v, tam: () => ({ w: 399, h: 239 }), espelha: (x) => (m.v === 'D' ? 400 - x : x), dedo: () => false, vistaAgora: () => true, px: (x, y) => [x, y], unidade: (x, y) => [x, y], conclui() { m.fim = true; } };
  for (const f of ['som', 'fala', 'faisca', 'tremer']) m[f] = nada;
  return m;
}
const ONDE = { abreboca: [60, 92], lavagem: [200, 100], exame: [200, 105], restos: [213.5, 102], lobo: [145, 75], grosa: [220, 96], gancho: [150, 95], polimento: [220, 82], cenoura: [60, 100] };
for (const e of DA.ETAPAS) {
  const r = reacao('valentino'), m = mesa(r), P = ONDE[e.id]; if (e.id !== 'abreboca') { m.mundo.ab = m.mundo.alvo = 1; m.mundo.ferro = true; }
  const ps = Vet.EtapasCavalo[e.id](m), ev = []; let max = 0;
  for (let i = 0; i < 120; i++) { ps.update(DT); r.update(DT); max = Math.max(max, r.nivel); }
  ok(max === 0, e.id + ': sem tocar, ele dorme');
  for (let i = 0; i < 60 * 14 && max < 3; i++) {
    const k = i % 24; if (k === 0) ps.toque('down', ...P); ps.toque('move', P[0] + Math.sin(i * 1.3) * 60, P[1] + Math.cos(i * 0.9) * 22); if (k === 23) ps.toque('up', ...P);
    ps.update(DT); r.update(DT); let p = r.aplica(Vet.Cav.POSE()); if (ps.pose) p = ps.pose(p); if (ps.dica) ps.dica(); if (ps.ponta) ps.ponta(); void ps.faz; void ps.chama;
    for (const x of r.eventos()) { ev.push(x); if (x === 'panico') ps.larga(); } max = Math.max(max, r.nivel);
  }
  ok(max === 3 && ev.includes('desconfia') | ev.includes('susto'), e.id + ': a mão desvairada leva ao pânico (chegou a ' + max + ', ' + ev.join(',') + ')');
  for (const f of ['update', 'draw', 'toque', 'larga', 'dica', 'ponta']) ok(typeof ps[f] === 'function', e.id + ': tem ' + f);
}
{
  const J = { cfg: CFG, dados: DA }, tudo = Array(9).fill(1), f = Vet.Placar.calcula;
  const a = f({ notas: tudo, conforto: 100, tempo: 200 }, J); ok(a.total === 1000 && a.estrelas === 3, 'perfeito: 1000 e 3 estrelas');
  const z = f({ notas: [], conforto: 0, tempo: 9999 }, J); ok(z.total === 0 && z.estrelas === 1, 'tudo errado: 0 ponto, mas 1 estrela');
}
console.log(bons + ' ok, ' + ruins + ' falhas');
process.exit(ruins ? 1 : 0);
