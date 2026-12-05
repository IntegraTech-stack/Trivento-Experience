// Todo script e CSS que o index.html carrega precisa estar no cache do app (sw.js → PRECACHE):
// senão, instalado como app e sem internet, o jogo abre faltando pedaços. node tests/pwa-cache.test.cjs [diretório-do-projeto]
const path = require('path'), fs = require('fs');
const repo = process.argv[2] || path.resolve(__dirname, '..');
const src = (f) => fs.readFileSync(path.join(repo, f), 'utf8');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('  FALHOU:', m); } };

const html = src('index.html'), sw = src('sw.js');
const usados = Array.from(html.matchAll(/(?:src|href)="(assets\/[^"]+\.(?:js|css)(?:\?[^"]*)?)"/g)).map((m) => '/' + m[1]);
const lista = new Set(JSON.parse(sw.match(/const PRECACHE = (\[[\s\S]*?\]);/)[1]));
console.log('1. ' + usados.length + ' arquivos do index.html, ' + lista.size + ' no cache do app');
for (const u of usados) ok(lista.has(u), u + ' é carregado pelo index.html mas não está no PRECACHE do sw.js');
for (const u of lista) if (!u.includes('?') && u !== '/index.html' && u !== '/') ok(fs.existsSync(path.join(repo, u)), u + ' está no PRECACHE mas o arquivo não existe (a instalação do app falharia)');
ok(/const RELEASE = '[^']+'/.test(sw), 'sw.js tem RELEASE (troque a cada deploy com arquivo mudado)');

console.log(`\n${passes} ok, ${fails} falhas`);
process.exit(fails ? 1 : 0);
