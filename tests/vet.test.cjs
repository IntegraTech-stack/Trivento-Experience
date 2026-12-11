// Minigame de Medicina Veterinária (assets/js/minigames/vet-logica.js + vet-casos.js):
// pontuação como funções puras, etapas em sequência, estabilidade do paciente, agitação do cavalo, desgaste dental e ranking.
// node tests/vet.test.cjs [diretório-do-projeto]
const path = require('path'), fs = require('fs');
const repo = process.argv[2] || path.resolve(__dirname, '..');
global.window = { DL: {} };
for (const f of ['vet-casos.js', 'vet-logica.js']) new Function(fs.readFileSync(path.join(repo, 'assets/js/minigames', f), 'utf8'))();
const V = window.DL.VetLogica, CASOS = window.DL.VetCasos, C = V.C;
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('  FALHOU:', m); } };
const somaMax = (lista) => lista.reduce((s, e) => s + e.max, 0);
const etapasCheias = (defs) => defs.map((d) => ({ id: d.id, nome: d.nome, max: d.max, pontos: d.max, perdas: [], concluida: true }));

console.log('1. dados do professor (vet-casos.js) são válidos');
ok(V.validarCasos(CASOS).length === 0, 'validarCasos sem erros: ' + V.validarCasos(CASOS).join('; '));
ok(Object.keys(CASOS.PEQUENOS.pacientes).join() === 'cao,gato', 'pequenos: cão e gato');
ok(Object.keys(CASOS.GRANDES.cavalos).length === 2, 'grandes: dois cavalos');
for (const [id, p] of Object.entries(CASOS.PEQUENOS.pacientes)) ok(p.sinais.some((s) => s.alterado), id + ': pelo menos um sinal vital alterado para identificar');
ok(somaMax(C.PEQUENOS) + C.BONUS_MAX === C.BRUTO_MAX && somaMax(C.GRANDES) + C.BONUS_MAX === C.BRUTO_MAX, 'etapas (850) + bônus (150) = 1.000 nos dois modos');
ok(C.PEQUENOS.length === 5 && C.GRANDES.length === 5, '5 etapas em cada modo');

console.log('2. etapa correta e penalidade');
let e = V.pontuarEtapa(150, []);
ok(e.pontos === 150 && e.perdas.length === 0, 'etapa sem erro vale o máximo');
e = V.pontuarEtapa(150, [V.perda('Corte fora da linha', 20), V.perda('Corte fundo', 15)]);
ok(e.pontos === 115 && e.perdas.length === 2, 'perdas descontam e ficam com o motivo');
ok(e.perdas[0].texto === 'Corte fora da linha', 'motivo de cada perda é guardado');
ok(V.pontuarEtapa(100, [V.perda('x', 80), V.perda('y', 80)]).pontos === 0, 'etapa nunca fica negativa');
ok(V.pontuarEtapa(100, [V.perda('zero', 0)]).perdas.length === 0, 'perda de 0 ponto não aparece');
ok(V.etapaCorreta({ concluida: true, pontos: 75, max: 150 }) && !V.etapaCorreta({ concluida: true, pontos: 74, max: 150 }), 'correta = concluída com pelo menos metade dos pontos');
ok(!V.etapaCorreta({ concluida: false, pontos: 150, max: 150 }), 'etapa não concluída não é correta');

console.log('3. bônus de tempo');
const P = CASOS.PEQUENOS;
ok(V.bonusTempoBase(60, P.tempoBom, P.tempoMax) === 150 && V.bonusTempoBase(P.tempoBom, P.tempoBom, P.tempoMax) === 150, 'até o tempo bom: bônus cheio');
ok(V.bonusTempoBase(P.tempoMax, P.tempoBom, P.tempoMax) === 0 && V.bonusTempoBase(999, P.tempoBom, P.tempoMax) === 0, 'no tempo máximo: zero');
ok(V.bonusTempoBase((P.tempoBom + P.tempoMax) / 2, P.tempoBom, P.tempoMax) === 75, 'no meio do caminho: metade');
let antes = 999, desce = true;
for (let t = 0; t <= P.tempoMax; t += 5) { const b = V.bonusTempoBase(t, P.tempoBom, P.tempoMax); if (b > antes) desce = false; antes = b; }
ok(desce, 'quanto menor o tempo, maior (ou igual) o bônus');

console.log('4. pontuação final = etapas + bônus − penalidades');
let f = V.pontuacaoFinal({ etapas: etapasCheias(C.PEQUENOS), tempo: 100, tempoBom: P.tempoBom, tempoMax: P.tempoMax, penalidades: [] });
ok(f.total === 1000 && f.bonus === 150 && f.valeRanking, 'partida perfeita e rápida = 1.000');
f = V.pontuacaoFinal({ etapas: etapasCheias(C.PEQUENOS), tempo: 100, tempoBom: P.tempoBom, tempoMax: P.tempoMax,
  penalidades: [V.penalidadeContaminacao(2), V.penalidadeEstabilidade(80)] });
ok(f.penalidade === 2 * C.PEN_CONTAMINACAO + 10 && f.total === 1000 - f.penalidade, 'contaminação (2×15) e estabilidade 80% (−10) descontadas: ' + f.total);
ok(f.penalidades.every((p) => p.texto), 'toda penalidade tem motivo');
const metade = etapasCheias(C.PEQUENOS).map((x, i) => (i < 2 ? Object.assign(x, { pontos: Math.floor(x.max * 0.4) }) : x));
f = V.pontuacaoFinal({ etapas: metade, tempo: 100, tempoBom: P.tempoBom, tempoMax: P.tempoMax, penalidades: [] });
ok(f.corretas === 3 && f.bonus === 90, 'bônus só nas etapas corretas: 150 × 3/5 = 90');
f = V.pontuacaoFinal({ etapas: etapasCheias(C.PEQUENOS), tempo: 100, tempoBom: P.tempoBom, tempoMax: P.tempoMax,
  penalidades: [V.perda('muita coisa', 5000)] });
ok(f.total === 0, 'total nunca fica negativo');
ok(V.penalidadeContaminacao(0) === null && V.penalidadeEstabilidade(100) === null, 'sem contaminação / sem queda: sem penalidade');
ok(V.penalidadeContaminacao(50).pontos === C.MAX_CONTAMINACAO * C.PEN_CONTAMINACAO, 'contaminação tem teto');

console.log('5. falha por estabilidade zero');
const pac = V.criarPaciente();
pac.sangrar(100, 100, 'vaso', 3);
let seg = 0;
while (!pac.falhou && seg < 600) { pac.tick(0.5); seg += 0.5; }
ok(pac.falhou && pac.estabilidade === 0, 'vaso sangrando sem controle derruba a estabilidade a zero');
ok(/estabilidade/i.test(pac.motivo), 'a falha tem motivo: ' + pac.motivo);
ok(Math.abs(seg - 100 / (3 * C.DRENO)) <= 1, 'vaso de intensidade 3 leva cerca de ' + Math.round(100 / (3 * C.DRENO)) + ' s (' + seg + ' s)');
const etapasMeio = etapasCheias(C.PEQUENOS).map((x, i) => (i >= 2 ? Object.assign(x, { concluida: false }) : x));
f = V.pontuacaoFinal({ etapas: etapasMeio, tempo: 50, tempoBom: P.tempoBom, tempoMax: P.tempoMax, penalidades: [], falhou: true, motivo: pac.motivo });
ok(f.falhou && !f.valeRanking && f.bonus === 0, 'cirurgia que falhou: sem bônus e fora do ranking');
ok(f.somaEtapas === 300 && f.etapas[3].pontos === 0, 'etapas não concluídas valem zero');
ok(f.motivo === pac.motivo, 'o resultado mostra o motivo da falha');
const pac2 = V.criarPaciente();
const foco = pac2.sangrar(200, 200, 'vaso', 2);
ok(pac2.controlar(200, 200, 'compressa') === 'ferramenta', 'compressa não resolve vaso');
ok(pac2.controlar(200, 200, 'hemostatica') === 'ok' && pac2.focos.length === 0, 'pinça hemostática estanca o vaso');
pac2.sangrar(10, 10, 'capilar', 1);
ok(pac2.controlar(10, 10, 'compressa') === 'ok', 'compressa resolve sangramento capilar');
ok(pac2.controlar(300, 300, 'compressa') === 'nada', 'longe de foco: nada acontece');
pac2.tick(10);
ok(pac2.estabilidade === 100, 'sem sangramento a estabilidade não cai');
void foco;

console.log('6. não dá para pular etapas');
const proc = V.criarProcedimento(C.PEQUENOS);
ok(proc.atual.id === 'preparacao' && proc.estado('abertura') === 'bloqueada', 'começa na preparação; abertura bloqueada');
ok(proc.concluir('reparo', []) === false && proc.atual.id === 'preparacao', 'concluir etapa fora da vez é recusado');
ok(proc.concluir('preparacao', []) === true && proc.atual.id === 'abertura', 'concluir a atual libera a próxima');
ok(proc.concluir('preparacao', []) === false, 'não conclui duas vezes');
ok(proc.estado('preparacao') === 'concluida' && proc.estado('abertura') === 'atual' && proc.estado('acabamento') === 'bloqueada', 'estados das etapas');
for (const id of ['abertura', 'reparo', 'fechamento']) proc.concluir(id, []);
ok(!proc.completo && proc.pode('acabamento') && !proc.pode('reparo'), 'só a etapa atual pode ser feita');
proc.concluir('acabamento', [V.perda('fio curto', 30)]);
ok(proc.completo && proc.encerrado && proc.etapas[4].pontos === 70, 'procedimento completo, nota da última etapa aplicada');
const proc2 = V.criarProcedimento(C.PEQUENOS);
proc2.encerrar();
ok(!proc2.pode('preparacao') && proc2.concluir('preparacao', []) === false, 'procedimento encerrado (falha) não aceita mais etapas');

console.log('7. cronômetro');
const cr = V.criarCronometro(P.tempoMax);
cr.tick(5);
ok(cr.tempo === 0, 'parado não conta');
cr.iniciar(); cr.tick(1.5); cr.tick(2);
ok(Math.abs(cr.tempo - 3.5) < 1e-9, 'conta o tempo rodando');
const parado = cr.parar(); cr.tick(10);
ok(parado === 3.5 && cr.tempo === 3.5, 'para no fim e o tempo não muda mais');
const cr2 = V.criarCronometro(10); cr2.iniciar(); cr2.tick(25);
ok(cr2.esgotado && cr2.tempo === 10, 'para no limite (tempo esgotado)');

console.log('8. preparação, incisão, sutura, nós e corte do fio');
const cao = P.pacientes.cao;
const certos = {}; cao.sinais.forEach((s) => { certos[s.id] = s.alterado; });
ok(V.avaliarSinais(cao.sinais, certos).length === 0, 'sinais vitais identificados certo: sem perda');
ok(V.avaliarSinais(cao.sinais, {}).length === cao.sinais.filter((s) => s.alterado).length, 'cada alterado não marcado perde pontos');
ok(V.avaliarSinais(cao.sinais, Object.assign({}, certos, { fr: true })).length === 1, 'marcar normal como alterado perde pontos');
const g = V.criarGrade({ x: 0, y: 0, w: 100, h: 100 }, 10);
for (let y = 5; y < 100; y += 10) for (let x = 5; x < 100; x += 10) g.pintar(x, y, 8);
ok(g.cobertura() === 1, 'grade: pintar tudo cobre 100%');
ok(V.avaliarTricotomia({ cobertura: 1, excesso: 0 }).length === 0 && V.avaliarTricotomia({ cobertura: 0.9, excesso: 0 }).length === 1, 'tricotomia incompleta perde pontos');
ok(V.avaliarAntissepsia({ cobertura: 1, comecouNoCentro: false }).length === 1, 'antissepsia da periferia para o centro perde pontos');
const L = P.incisao;
const traco = (vel, dx) => { const pts = []; const len = L.y2 - L.y1; for (let i = 0; i <= 40; i++) pts.push({ x: L.x1 + (dx || 0), y: L.y1 + (len * i) / 40, t: (len * i) / 40 / vel }); return pts; };
let a = V.analisarIncisao([traco(200)], L);
ok(a.cobertura === 1 && a.fora === 0 && a.fundo === 0 && V.avaliarIncisao(a).length === 0, 'incisão na linha, ritmo bom: perfeita');
a = V.analisarIncisao([traco(40)], L);
ok(a.fundo > 0.9 && V.avaliarIncisao(a).some((p) => /fundo/.test(p.texto)), 'devagar demais: corte fundo');
a = V.analisarIncisao([traco(200, 30)], L);
ok(a.fora > 0.9 && a.cobertura === 0 && V.avaliarIncisao(a).some((p) => /fora da linha/.test(p.texto)), 'longe da linha: fora da linha e não abre');
a = V.analisarIncisao([traco(900)], L);
ok(a.raso > 0.9 && a.cobertura === 0, 'rápido demais: superficial, não abre');
ok(V.profundidade(100) === 'bom' && V.profundidade(10) === 'fundo' && V.profundidade(2000) === 'raso', 'profundidade pela velocidade');
const pts = V.pontosDeSutura(L, P.pontosSutura);
ok(pts.length === P.pontosSutura && pts.every((p) => p.x === L.x1 && p.y > L.y1 && p.y < L.y2), 'pontos de sutura sobre a incisão');
const ordem = P.camadas.map((c) => c.id);
ok(V.podeCamada(ordem, [], 'musculo') && !V.podeCamada(ordem, [], 'pele') && V.podeCamada(ordem, ['musculo', 'subcutaneo'], 'pele'), 'camadas na ordem: músculo, subcutâneo, pele');
ok(V.avaliarFechamento({ camadas: [{ nome: 'Pele', distancias: [1, 2, 3] }], foraDeOrdem: 1, ferramentaErrada: 0, tipo: 'interrompida' }).length === 1, 'camada fora de ordem perde pontos');
ok(V.avaliarNos(3, P.nos).length === 0 && V.avaliarNos(1, P.nos).length === 1 && V.avaliarNos(7, P.nos).length === 1, 'nós: poucos ou demais perdem pontos');
ok(V.avaliarCorteFio(4, P.corteFio).length === 0 && /curto/.test(V.avaliarCorteFio(1, P.corteFio)[0].texto) && /longo/.test(V.avaliarCorteFio(12, P.corteFio)[0].texto), 'corte do fio na distância certa');

console.log('9. sequência de ações (reparo / tratamento)');
const seq = V.criarSequencia([cao.reparo.acoes], CASOS.INSTRUMENTOS);
const a0 = cao.reparo.acoes[0], a1 = cao.reparo.acoes[1];
ok(seq.tentar('bisturi', a0.x, a0.y).resultado === 'ferramenta', 'instrumento errado é recusado');
ok(seq.tentar(a0.ferramenta, a0.x + 300, a0.y).resultado === 'fora', 'clique longe do ponto é recusado');
ok(seq.tentar(a0.ferramenta, a0.x, a0.y).resultado === 'ok', 'instrumento e ponto certos avançam');
const a2 = cao.reparo.acoes[2];
ok(seq.tentar(a2.ferramenta, a2.x, a2.y).resultado === 'fora' && seq.proximas()[0].id === a1.id, 'não pula a ordem dentro do reparo (a 3ª ação antes da 2ª é recusada)');
ok(seq.perdas.length >= 2 && /Instrumento inadequado/.test(seq.perdas[0].texto), 'cada erro vira uma perda com motivo');

console.log('10. odontologia: diagnóstico, limpeza, desgaste da ficha e oclusão');
const G = CASOS.GRANDES;
for (const [id, cav] of Object.entries(G.cavalos)) {
  const certo = cav.achados.map((x) => ({ dente: x.dente, tipo: x.tipo }));
  ok(V.avaliarDiagnostico(certo, cav.achados, G.tipos).perdas.length === 0, id + ': diagnóstico completo sem perda');
  const d = V.avaliarDiagnostico(certo.slice(1).concat([{ dente: '310', tipo: 'ponta' }]), cav.achados, G.tipos);
  ok(d.resultado.perdidos.length === 1 && d.resultado.falsos.length === 1 && d.perdas.length === 2, id + ': achado perdido e falso positivo perdem pontos');

  // limando com passadas calmas exatamente o que a ficha indica, o desgaste registrado no prontuário é o da ficha
  const ficha = V.fichaDesgaste(cav.achados), realizado = {};
  for (const fd of ficha) for (let i = 0; i < Math.round(fd.desgaste / C.PASSO_LIMA); i++) V.limar(realizado, fd.dente, false);
  const pr = V.prontuario(cav, { realizado, tratados: [], registro: 'adequada' });
  ok(pr.desgaste.length === ficha.length && pr.desgaste.every((x) => x.realizado === x.indicado), id + ': desgaste registrado = desgaste indicado na ficha');
  ok(pr.desgaste.every((x) => x.indicado === cav.achados.find((y) => y.dente === x.dente).desgaste), id + ': o indicado do prontuário vem da ficha do caso');
  ok(V.avaliarDesgaste(realizado, ficha, G.toleranciaDesgaste).perdas.length === 0, id + ': desgaste dentro do limite sem perda');
  ok(V.oclusaoAdequada(realizado, ficha, G.toleranciaDesgaste), id + ': com tudo limado, oclusão adequada');

  const demais = Object.assign({}, realizado); V.limar(demais, ficha[0].dente, true); V.limar(demais, ficha[0].dente, true);
  ok(V.avaliarDesgaste(demais, ficha, G.toleranciaDesgaste).perdas.some((p) => /excesso/.test(p.texto)), id + ': desgaste em excesso perde pontos');
  const errado = Object.assign({}, realizado, { 310: 1 });
  ok(V.avaliarDesgaste(errado, ficha, G.toleranciaDesgaste).perdas.some((p) => /sem indicação|não tinha indicação/.test(p.texto)), id + ': desgaste em região errada perde pontos');
  const pouco = Object.assign({}, realizado, { [ficha[0].dente]: 0 });
  ok(!V.oclusaoAdequada(pouco, ficha, G.toleranciaDesgaste), id + ': faltando limar, oclusão com interferência');
  ok(V.avaliarDesgaste(pouco, ficha, G.toleranciaDesgaste).perdas.some((p) => /insuficiente/.test(p.texto)), id + ': desgaste insuficiente perde pontos');
}
ok(V.limar({}, '108', true) === C.PASSO_LIMA_FORTE, 'passada forte tira 1 mm');
ok(V.avaliarLimpeza({ restante: 0, gengiva: 0 }).length === 0 && V.avaliarLimpeza({ restante: 0, gengiva: 2 }).length === 1, 'tocar a gengiva perde pontos');
ok(V.avaliarOclusao({ testouDireita: true, testouEsquerda: true, registro: 'adequada', adequada: true }).length === 0, 'oclusão testada dos dois lados e registrada certo');
ok(V.avaliarOclusao({ testouDireita: true, testouEsquerda: true, registro: 'adequada', adequada: false }).length === 1, 'registro de oclusão errado perde pontos');

console.log('11. agitação do cavalo');
const cav = V.criarCavalo({ sensibilidade: 1 });
ok(cav.agitar(40) === false && !cav.agitado, 'agitação baixa: sem aviso');
ok(cav.agitar(40, 'pressa') === true && cav.agitado && cav.episodios === 1, 'cruzou o limite: aviso e um episódio');
ok(cav.agitar(5) === false && cav.episodios === 1, 'continuar agitado não conta outro episódio');
cav.agitar(100);
ok(cav.parado, 'agitação máxima: o cavalo para por alguns segundos');
cav.tick(C.AGITA_PAUSA + 0.1);
ok(!cav.parado, 'depois da pausa volta');
cav.tick(30);
ok(cav.agitacao === 0, 'agitação cai com o tempo');
ok(V.criarCavalo({ sensibilidade: 2 }).agitar(36) === true, 'cavalo mais sensível agita mais rápido');
ok(V.penalidadeAgitacao(2).pontos === 2 * C.PEN_AGITACAO, 'cada episódio de agitação tira pontos');

console.log('12. ranking: por modo e geral (empate pelo menor tempo)');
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

// bisturi (regra nova): só a distância da linha conta; soltar no meio não é erro
ok(V.avaliarCorte({ tortos: 0, fundos: 0 }).length === 0, 'corte sem sair da linha: sem perdas');
ok(V.avaliarCorte({ tortos: 2, fundos: 0 })[0].pontos === 2 * V.C.CORTE.PEN_TORTO && /torto/.test(V.avaliarCorte({ tortos: 2, fundos: 0 })[0].texto), 'corte torto: perde por saída da linha');
ok(V.avaliarCorte({ tortos: 99, fundos: 99 }).every((p) => p.pontos <= 60), 'as perdas do corte têm teto');
ok(V.C.CORTE.perto < V.C.CORTE.cuidado && V.C.RITMO.dificil.seg >= 1, 'faixas do bisturi: perto < cuidado; profundidade só conta depois de 1 s');
console.log(`\n${passes} ok, ${fails} falhas`);
process.exit(fails ? 1 : 0);
