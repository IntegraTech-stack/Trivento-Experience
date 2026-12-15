// Etapa 2 (celular em tela cheia com as Configurações deitadas): as preferências novas do avião, o app usando
// o mesmo DL.Prefs/montarConfig, a tela cheia só no toque e os arquivos novos no cache do celular.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

// DL.Prefs num DOM mínimo
function prefs(guardado) {
  const store = guardado ? { 'venti-primeiro-acesso': JSON.stringify(guardado) } : {};
  const estilo = { setProperty() {} };
  const cls = new Set();
  const documentElement = { style: estilo, classList: { toggle: (c, v) => (v ? cls.add(c) : cls.delete(c)) } };
  const window = { DL: {}, dispatchEvent() {} };
  const ctx = vm.createContext({
    window, document: { documentElement, readyState: 'complete', styleSheets: [], querySelectorAll: () => [] },
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    CustomEvent: function (t, o) { this.type = t; this.detail = o && o.detail; }, JSON, Math, Number, Object, String, Array,
  });
  vm.runInContext(fs.readFileSync('assets/js/ui/preferencias.js', 'utf8'), ctx);
  return { P: window.DL.Prefs, store };
}

// 1. padrão: leme na tela, sensibilidade média
{
  const { P } = prefs();
  ok(P.ler().aviao === 'leme', 'controle do avião começa no leme');
  ok(P.ler().sensib === 'm', 'sensibilidade começa média');
  ok(P.SENSIB.b < P.SENSIB.m && P.SENSIB.m < P.SENSIB.a, 'baixa < média < alta');
}
// 2. guarda e lê de volta; valores estranhos voltam ao padrão
{
  const { P, store } = prefs();
  P.salvar({ aviao: 'giro', sensib: 'a' });
  const salvo = JSON.parse(store['venti-primeiro-acesso']);
  ok(salvo.aviao === 'giro' && salvo.sensib === 'a', 'grava controle e sensibilidade');
  const { P: P2 } = prefs({ aviao: 'foguete', sensib: 9, botoes: 'g', feito: true });
  ok(P2.ler().aviao === 'leme' && P2.ler().sensib === 'm', 'valor inválido volta ao padrão');
  ok(P2.ler().botoes === 'g', 'as outras escolhas continuam');
}

// 3. o app usa o mesmo montarConfig (sem segundo sistema) e só deita no toque
const APPS = fs.readFileSync('assets/js/ui/celular-apps.js', 'utf8');
const PA = fs.readFileSync('assets/js/ui/primeiro-acesso.js', 'utf8');
const HZ = fs.readFileSync('assets/js/ui/hud-zonas.js', 'utf8');
const CSS = fs.readFileSync('assets/css/config-cheia.css', 'utf8');
ok(/montarConfig\(view, \{ naHora: true, abas \}\)/.test(APPS), 'o app Configurações usa DL.PrimeiroAcesso.montarConfig');
ok(/const abas = !!\(DL\.HudZonas && DL\.HudZonas\.ativo\(\)\)/.test(APPS), 'categorias deitadas só com a HUD de toque (computador igual)');
ok(/stopApp = cfg && cfg\.desmontar/.test(APPS), 'fechar o app chama desmontar (antes dava erro no console)');
for (const cat of ['som', 'tamanhos', 'visual', 'aviao']) ok(PA.includes("['" + cat + "'"), 'categoria ' + cat);
ok(/if \(o\.naHora && !o\.abas\)/.test(PA), 'no computador o rodapé com Padrão continua igual');
ok(/cheia\(true\); \/\/ antes de abrir/.test(HZ), 'o ⚙ liga a tela cheia antes de abrir (a subida já é a da tela cheia)');
ok(/venti:cel-home/.test(HZ) && /venti:cel-fechou/.test(HZ), 'voltar ao menu do celular ou fechar desliga a tela cheia');
ok(/document\.body\.classList\.toggle\('phone-cheia', !!on && ligado\)/.test(HZ), 'tela cheia só com a HUD de toque ligada');
ok(/^body\.phone-cheia \.phone \{/m.test(CSS) && /100dvh \/ var\(--a11y-ui, 1\)/.test(CSS), 'o celular cobre a tela, descontando o zoom da interface');
ok(/\.phone__close::before \{ content: "Voltar ao jogo"/.test(CSS), 'botão grande "Voltar ao jogo"');

// 4. arquivos novos no index e no cache
const HTML = fs.readFileSync('index.html', 'utf8'), SW = fs.readFileSync('sw.js', 'utf8');
ok(/assets\/css\/config-cheia\.css\?v=\d+/.test(HTML), 'index.html carrega config-cheia.css');
ok(SW.includes('"/assets/css/config-cheia.css"'), 'sw.js guarda config-cheia.css');

console.log(n + ' ok, 0 falhas');
