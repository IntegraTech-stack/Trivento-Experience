// node tests/vet-cirurgia.test.cjs — o sistema de reação da cirurgia do cachorrinho (veterinaria/reacao.js)
const fs = require('fs'), path = require('path'), vm = require('vm');
const D = path.join(__dirname, '../assets/js/minigames/veterinaria/');
global.window = { DL: { Bio: { R() {} } } };
for (const f of ['tinta', 'arte-cao', 'config', 'dados', 'placar', 'rosto', 'reacao', 'arte-campo', 'etapas']) vm.runInThisContext(fs.readFileSync(D + f + '.js', 'utf8'), { filename: f + '.js' });
const Vet = window.DL.Vet, C = Vet.CFG.REACAO;
let bons = 0, ruins = 0;
const ok = (c, s) => { if (c) bons++; else { ruins++; console.error('FALHA:', s); } };
const DT = 1 / 60;
// roda s segundos com a mesma mão; devolve o maior nível e os eventos
function roda(r, s, mao) { let m = 0; const ev = []; for (let t = 0; t < s; t += DT) { if (mao) r.sente(mao, DT); r.update(DT); r.aplica(new Vet.Sono().pose()); m = Math.max(m, r.nivel); ev.push(...r.eventos()); } return { m, ev }; }
const mao = (vel, desvio) => ({ vel, desvio, boa: 40, folga: 3 });

ok(roda(new Vet.Reacao(), 10, mao(36, 2)).m === 0, 'mão calma em cima da linha: ele nunca acorda');
ok(roda(new Vet.Reacao(), 0.5, mao(62, 0)).m === 1, 'um pouco de pressa: um olho abre');
ok(roda(new Vet.Reacao(), 1, mao(220, 0)).m === 3, 'muita pressa: pânico em menos de 1 s');
ok(roda(new Vet.Reacao(), 2, mao(20, 12)).m >= 2, 'bem fora da linha, mesmo devagar: susto');
{
  const r = new Vet.Reacao(), a = roda(r, 1.5, mao(110, 0));
  ok(a.ev.indexOf('susto') >= 0 && a.ev.indexOf('susto') < a.ev.indexOf('panico'), 'assusta antes de entrar em pânico');
  const b = { ev: [] }; while (r.nivel) b.ev.push(...roda(r, DT).ev);
  ok(r.nivel === 0 && b.ev.includes('recompos') && r.tensao === 0, 'depois do pânico ele se recompõe e zera');
  ok(roda(r, C.DESCANSO * 0.6, mao(300, 20)).m === 0, 'descanso: logo depois do pânico não reage');
  ok(roda(r, 2, mao(300, 20)).m === 3, 'passado o descanso, reage de novo');
}
{ // histerese: a tensão parada entre o limite de descer e o de subir não fica trocando de nível
  const r = new Vet.Reacao(); let trocas = 0, n = 0;
  r.tensao = 50; r.calma = -99; r.update(DT);
  for (let i = 0; i < 600; i++) { r.tensao = 40 + Math.sin(i) * 7; r.calma = -99; r.update(DT); if (r.nivel !== n) { trocas++; n = r.nivel; } }
  ok(trocas <= 2 && r.nivel === 2, 'histerese: sem pisca-pisca de nível (' + trocas + ')');
}
for (const n of [1, 2, 3]) {
  const r = new Vet.Reacao(), vistas = new Set(); let rep = 0, u = -1;
  for (let i = 0; i < 300; i++) { r.nivel = 0; r.entra(n); if (r.v === u) rep++; u = r.v; vistas.add(u); }
  ok(rep === 0 && vistas.size === 4, 'nível ' + n + ': 4 variações, nunca a mesma em seguida');
}
{ // toda pose é desenhável: nenhum número quebrado em nenhum momento de nenhuma variação
  let ruim = 0;
  const ve = (o) => { for (const k in o) { if (typeof o[k] === 'number' && !Number.isFinite(o[k])) ruim++; else if (o[k] && typeof o[k] === 'object') ve(o[k]); } };
  for (const n of [1, 2, 3]) for (let v = 0; v < 4; v++) { const r = new Vet.Reacao(); r.nivel = n; r.v = v; for (let t = 0; t < 3.2; t += 0.02) { r.t = t; ve(r.aplica(new Vet.Sono().pose())); } }
  ok(ruim === 0, 'poses sem número quebrado');
}
for (const e of Vet.DADOS.ETAPAS) ok(e.nome && e.faz && e.sabia && e.ferramenta, 'etapa completa: ' + e.id);
ok(Vet.DADOS.ETAPAS.length === 11, '11 etapas');
// a NOTA
{
  const N = 11, tudo = Array(N).fill(1), f = Vet.Placar.calcula;
  ok(f({ notas: tudo, conforto: 100, tempo: 100 }).total === 1000 && f({ notas: tudo, conforto: 100, tempo: 100 }).estrelas === 3, 'perfeito: 1000 e 3 estrelas');
  const z = f({ notas: [], conforto: 0, tempo: 9999 }); ok(z.total === 0 && z.estrelas === 1, 'tudo errado: 0 ponto, mas 1 estrela');
  ok(f({ notas: tudo.map(() => 0.6), conforto: 60, tempo: 300 }).estrelas === 2, 'mediano: 2 estrelas');
}
// EM TODAS AS ETAPAS: mão desvairada leva ao pânico, ninguém trava e nada quebra
for (const e of Vet.DADOS.ETAPAS) {
  const r = new Vet.Reacao(), m = { Z: 2, mundo: Vet.Campo.mundo(), reacao: r, cores: Vet.Cao.RACAS.pug, px: (x, y) => [x, y], conclui() { m.fim = true; } };
  for (const f of ['som', 'fala', 'faisca', 'tosa', 'molha', 'tufo', 'poeira', 'tremer', 'tiraPano', 'acorda', 'lambe']) m[f] = () => {};
  m.mundo.a = m.mundo.b = 1;
  // onde a mão pega em cada etapa
  const P = { tosa: [147, 85], antissepsia: [147, 85], campo: [188, 56], marcacao: Vet.Campo.linha[0], incisao: Vet.Campo.linha[0], musculo: [154, 80], limpeza: [150, 87], reducao: [145, 65], fixacao: [164, 139], fechamento: [126, 78], curativo: [182, 136] }[e.id];
  const ps = Vet.Etapas[e.id](m); let max = 0, ev = [], t = 0;
  if (e.id === 'fixacao') for (const y of [74, 100]) { ps.toque('down', 164, 139); for (let i = 0; i <= 60; i++) { ps.toque('move', 164 - i / 6, 139 + (y - 139) * i / 60); ps.update(DT); } ps.toque('up', 154, y); }
  if (e.id === 'fechamento') { ps.toque('down', 170, 126); for (let i = 0; i <= 60; i++) { ps.toque('move', 170 + 33 * i / 60, 126 - 14 * i / 60); ps.update(DT); } ps.toque('up', 203, 112); for (let i = 0; i < 60; i++) ps.update(DT); }
  for (let i = 0; i < 60 * 14 && max < 3; i++) {
    const k = i % 24; t += DT;
    if (e.id === 'fixacao') { if (i % 110 === 0) ps.toque('down', ...Vet.Campo.furo(0)); }
    else if (e.id === 'fechamento') { const n = m.mundo.pontosP.length, l = Vet.Campo.linha, a = m.mundo.pontosM.length < 6 ? [126 + m.mundo.pontosM.length * 11.4, 87 + (m.mundo.pontosM.length % 2 ? 9 : -9)] : (() => { const q = l[Math.round(((n + 0.5) / 8) * (l.length - 1))] || l[0]; return [q[0], q[1] + (n % 2 ? 7 : -7)]; })(); ps.toque('down', ...a); }
    else { if (k === 0) ps.toque('down', ...P); ps.toque('move', P[0] + Math.sin(i * 1.3) * 22, P[1] + (e.id === 'marcacao' || e.id === 'incisao' ? 0 : Math.cos(i * 0.9) * 10)); if (k === 23) ps.toque('up', ...P); }
    ps.update(DT); r.update(DT); r.aplica(new Vet.Sono().pose()); if (ps.dica) ps.dica(); if (ps.ponta) ps.ponta(); for (const x of r.eventos()) { ev.push(x); if (x === 'panico') ps.larga(); } max = Math.max(max, r.nivel);
  }
  ok(max === 3 && ev.includes('desconfia') || max === 3 && ev.includes('susto'), e.id + ': a mão desvairada leva ao pânico (chegou a ' + max + ', ' + ev.join(',') + ')');
  ok(typeof ps.update === 'function' && typeof ps.draw === 'function' && typeof ps.toque === 'function' && typeof ps.larga === 'function', e.id + ': etapa completa');
}
console.log(bons + ' ok, ' + ruins + ' falhas');
process.exit(ruins ? 1 : 0);
