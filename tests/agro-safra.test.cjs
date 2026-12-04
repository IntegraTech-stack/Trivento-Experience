// Minigame de Agronomia (assets/js/minigames/agro-safra.js): regras e calibração da pontuação com robôs.
// node tests/agro-safra.test.cjs [diretório-do-projeto]
const path = require('path'), fs = require('fs');
const repo = process.argv[2] || path.resolve(__dirname, '..');
global.window = { DL: { Minigames: {} } };
new Function(fs.readFileSync(path.join(repo, 'assets/js/minigames/agro-safra.js'), 'utf8'))();
const { criarSim, C } = window.DL.MinigameAgro;
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('  FALHOU:', m); } };
const semente = (n) => () => { n = (n * 16807) % 2147483647; return (n - 1) / 2147483646; };
const ACAO = { seca: 'irrigar', nitro: 'adubar', praga: 'bio' };

// robô: a cada `reacao` s faz uma ação; acerta a ferramenta com probabilidade `acerto`
function jogar(reacao, acerto, seed) {
  const rng = semente(seed), s = criarSim(semente(seed + 7));
  let espera = reacao;
  const dt = 1 / 60;
  while (!s.acabou) {
    s.update(dt);
    espera -= dt;
    if (espera > 0 || reacao === Infinity) continue;
    espera = reacao;
    const lim = C.PROBLEMA_LIMITE[0];
    // escolhe o canteiro mais urgente: problema mais antigo ou madura há mais tempo
    let melhor = -1, urg = -1;
    s.canteiros.forEach((c, i) => {
      if (c.morta) return;
      const u = c.problema ? c.probT / lim + 0.2 : c.fase === 3 ? c.madT / C.MADURA_LIMITE : -1;
      if (u > urg) { urg = u; melhor = i; }
    });
    if (melhor < 0) continue;
    const c = s.canteiros[melhor];
    const certa = c.problema ? ACAO[c.problema] : 'colher';
    const ferramentas = ['irrigar', 'adubar', 'bio', 'colher'].filter((f) => f !== certa);
    s.agir(melhor, rng() < acerto ? certa : ferramentas[Math.floor(rng() * 3)]);
  }
  return s;
}
const media = (reacao, acerto) => {
  const r = [1, 2, 3, 4, 5, 6, 7, 8].map((k) => jogar(reacao, acerto, k * 97).pontos());
  return Math.round(r.reduce((a, b) => a + b) / r.length);
};

console.log('1. regras básicas');
{
  const s = criarSim(semente(3));
  const i = 0, c = s.canteiros[i];
  c.problema = 'seca';
  ok(s.agir(i, 'irrigar') === C.PTS_MANEJO && !c.problema, 'irrigar resolve seca');
  c.problema = 'praga';
  ok(s.agir(i, 'adubar') === C.PTS_ERRO && c.saude === 2, 'ferramenta errada tira ponto e saúde');
  c.problema = null; c.fase = 3;
  const pts = s.agir(i, 'colher');
  ok(pts === C.PTS_COLHER + C.PTS_SAUDE * 2 && s.canteiros[i].fase === 0, 'colher planta madura e replanta');
  ok(s.score >= 0, 'pontuação nunca negativa');
}
{
  const s = criarSim(semente(5));
  s.canteiros[0].problema = 'nitro';
  for (let k = 0; k < 60 * 30; k++) s.update(1 / 60);
  ok(s.st.perdidas > 0, 'problema sem cuidado mata a planta');
  for (let k = 0; k < 60 * 40; k++) s.update(1 / 60);
  ok(s.acabou && s.t >= C.DURACAO, 'acaba em ' + C.DURACAO + 's');
}

console.log('2. calibração (média de 8 partidas)');
const parado = media(Infinity, 1), aleatorio = media(0.5, 0.25), medio = media(1.0, 0.8), bom = media(0.6, 0.95), perfeito = media(0.35, 1);
console.log(`   parado ${parado} · aleatório ${aleatorio} · médio ${medio} · bom ${bom} · perfeito ${perfeito}  (máx. ${C.PONTOS_MAX})`);
ok(parado === 0, 'quem não joga não pontua');
ok(aleatorio < 60, 'clicar a esmo rende pouco');
ok(medio >= 80 && medio <= 220, 'jogador médio fica no meio da escala');
ok(perfeito >= 240 && perfeito <= C.PONTOS_MAX, 'jogador perfeito chega perto do máximo');
ok(bom < perfeito, 'jogar melhor rende mais');

console.log(`\n${passes} ok, ${fails} falhas`);
process.exit(fails ? 1 : 0);
