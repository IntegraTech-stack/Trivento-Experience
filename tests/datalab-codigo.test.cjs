// Task de ADS no DataLab "DataCode" (assets/js/minigames/datalab-codigo*.js): node tests/datalab-codigo.test.cjs [diretório-do-projeto]
// Confere, sem navegador, que a fila da turma existe no banco do DataLab, que cada arquivo chega quebrado
// e que a correção da AJUDA (aplicada na linha indicada) faz o programa rodar.
const path = require('path'), fs = require('fs');
const repo = process.argv[2] || path.resolve(__dirname, '..');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('  FALHOU:', m); } };
const ler = (f) => fs.readFileSync(path.join(repo, f), 'utf8');

global.window = { DL: { Minigames: {} } };
global.addEventListener = () => {};
for (const f of ['datalab-codigo-desafios.js', 'datalab-codigo-banco.js', 'datalab-codigo.js']) new Function(ler('assets/js/minigames/' + f))();
const DL = window.DL, C = DL.DataLabCodigo;

console.log('1. a fila');
ok(C && C.FILA.length >= 9, 'pelo menos 9 chamados');
ok(new Set(C.FILA).size === C.FILA.length, 'sem chamado repetido');
ok(C.desafios().length === C.FILA.length, 'todos os chamados existem no banco do DataLab');
ok(new Set(C.desafios().map((c) => c.lang)).size === 3, 'Python, JavaScript e HTML');
ok(DL.Minigames.datalab_codigo && DL.Minigames.datalab_codigo.ranking === false && DL.Minigames.datalab_codigo.curso === 'ads', 'registrado sem ranking, curso ads');

console.log('2. cada chamado chega quebrado e a ajuda conserta');
for (const ch of C.desafios()) {
  ok(!DL.CODE_CHECK(ch, ch.code).ok, ch.id + ': o arquivo original não roda');
  ok(!DL.CODE_CHECK(ch, '').ok, ch.id + ': apagar tudo não conta');
  ok(ch.hint && ch.hint.line >= 1 && ch.hint.text, ch.id + ': tem ajuda com linha');
  if (ch.hint.show) continue; // ajuda de várias linhas (páginas escritas do zero): conferida pelo banco do DataLab
  const linhas = ch.code.split('\n'), velha = linhas[ch.hint.line - 1] || '';
  linhas[ch.hint.line - 1] = /^\s/.test(ch.hint.fix) ? ch.hint.fix : (velha.match(/^\s*/) || [''])[0] + ch.hint.fix;
  const r = DL.CODE_CHECK(ch, linhas.join('\n'));
  ok(r.ok, ch.id + ': com a correção da ajuda roda' + (r.ok ? '' : ' (' + r.msg + ')'));
}

console.log('3. ligação com o jogo');
const idx = ler('index.html'), sw = ler('sw.js');
const ordem = ['maps/datalab-saida.js', 'maps/datalab-ads.js', 'minigames/datalab-codigo-desafios.js', 'minigames/datalab-codigo-banco.js', 'minigames/datalab-codigo.js'].map((f) => idx.indexOf('assets/js/' + f));
ok(ordem.every((p) => p > 0) && ordem.every((p, i) => !i || p > ordem[i - 1]), 'index.html carrega na ordem: saída do DataLab → hub → desafios → banco → editor');
for (const f of ['/assets/js/maps/datalab-ads.js', '/assets/js/minigames/datalab-codigo.js', '/assets/css/datalab-codigo.css', '/assets/css/datalab-ads.css']) ok(sw.includes('"' + f + '"'), 'sw.js guarda ' + f);

console.log(`\n${passes} ok, ${fails} falhas`);
process.exit(fails ? 1 : 0);
