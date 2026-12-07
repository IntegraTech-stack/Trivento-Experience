/* Trivento Experience — BIOMEDICINA · a ARTE comum (DL.Bio.Arte): ícones, mãozinha, selos ✓/✗, estrelas,
   figurinhas do álbum. Tudo em pixel art desenhado por código (linhas de texto → pixels), com contorno escuro,
   no estilo dos bonecos do jogo. As cenas de cada minigame ficam nos arquivos deles (emergencia-arte.js,
   microscopio-arte.js), que acrescentam desenhos em Bio.Arte.figuras (as figurinhas). */
(function () {
  'use strict';
  const DL = window.DL, Bio = DL.Bio, C = Bio.COR, R = Bio.R;
  const A = (Bio.Arte = Bio.Arte || {});

  // paleta das letras dos desenhos
  const P = {
    k: C.contorno, w: '#ffffff', c: C.creme, e: C.cremeE, y: C.amarelo, Y: C.amareloE, r: C.vermelho, R: C.vermelhoE, p: C.vermelhoC,
    g: C.verde, G: C.verdeE, l: C.verdeC, b: C.azul, B: C.azulE, a: C.azulC, v: C.roxo, V: C.roxoC, s: '#f2c8a0', S: '#c98e66',
    m: '#8a5a3a', M: '#5c3a24', o: C.laranja, z: C.cinza, Z: C.cinzaE, x: C.cinzaC, n: '#3a2a1e', t: '#7fd4e8', T: '#3a9ab8',
  };
  A.P = P;

  /* ---------------------------------------------------------------- ícones 12 × 12 */
  const ICONES = {
    xis: ['............', '.kk......kk.', 'krrk....krrk', '.krrk..krrk.', '..krrkkrrk..', '...krrrrk...', '...krrrrk...', '..krrkkrrk..', '.krrk..krrk.', 'krrk....krrk', '.kk......kk.', '............'],
    estrela: ['.....kk.....', '....kyyk....', '....kyyk....', 'kkkkkyykkkkk', 'kyyyyyyyyyyk', '.kyyyyyyyyk.', '..kyyyyyyk..', '..kyyyyyyk..', '.kyyykkyyyk.', '.kyyk..kyyk.', 'kyyk....kyyk', 'kkk......kkk'],
    coracao: ['............', '.kkk...kkk..', 'kpprk.kprrk.', 'kprrrkrrrrk.', 'krrrrrrrrRk.', 'krrrrrrrrRk.', '.krrrrrrRk..', '..krrrrRk...', '...krrRk....', '....kRk.....', '.....k......', '............'],
    livro: ['............', '.kkkkk.kkkkk', 'kccccckeccck', 'kckkcckckkck', 'kccccckeccck', 'kckkcckckkck', 'kccccckeccck', 'kckkcckckkck', 'kccccckeccck', 'kkkkkkkkkkkk', '.kbbbbbbbbk.', '..kkkkkkkk..'],
    voltar: ['............', '....kk......', '...kyk......', '..kyykkkkkk.', '.kyyyyyyyyyk', 'kyyyyyyyyyyk', '.kyyyyyyyyyk', '..kyykkkkkk.', '...kyk......', '....kk......', '............', '............'],
    play: ['............', '..kk........', '..kyk.......', '..kyyk......', '..kyyyk.....', '..kyyyyk....', '..kyyyyk....', '..kyyyk.....', '..kyyk......', '..kyk.......', '..kk........', '............'],
    cadeado: ['............', '....kkkk....', '...kzzzzk...', '..kzk..kzk..', '..kzk..kzk..', '.kkkkkkkkkk.', '.kyyyyyyyyk.', '.kyyykkyyyk.', '.kyyykkyyyk.', '.kyyyyyyyyk.', '.kYYYYYYYYk.', '.kkkkkkkkkk.'],
    lupa: ['............', '...kkkk.....', '..kaaaak....', '.kawaaaak...', '.kaaaaaak...', '.kaaaaaak...', '..kaaaak....', '...kkkkkk...', '.......kkk..', '........kkk.', '.........kk.', '............'],
    microscopio: ['....kk......', '...kzzk.....', '...kxzk.....', '....kzzk....', '...kkkzzk...', '..kZZk.zk...', '..kZk..kzk..', '...k..kkzk..', '.....kzzzk..', '....kkkkkk..', '..kzzzzzzzk.', '..kkkkkkkkk.'],
    sirene: ['....kkkk....', '...kpppk....', '..kprrrrk...', '..krrrrrk...', '..krrwrrk...', '..krrrrrk...', '.kkkkkkkkk..', '.kzzzzzzzk..', '.kkkkkkkkk..', '............', '............', '............'],
    cobra: ['............', '.....kkk....', '....kgggk...', '...kglgkgk..', '...kggggrk..', '....kkkgk...', '.......kgk..', '..kkk..kgk..', '.kgggkkggk..', 'kgGkggggk...', '.kk.kkkk....', '............'],
    abelha: ['....k..k....', '.kk..kk..kk.', 'kaak.kk.kaak', 'kaaakyykaaak', '.kkkykkykkk.', '..kyykkyyk..', '..kkkyykkk..', '..kyykkyyk..', '...kkyykk...', '....kkkk....', '.....kk.....', '......k.....'],
    roxo: ['............', '...kkkkk....', '..kssssk....', '.kssVVVsk...', '.ksVvvvVsk..', '.ksVvvvVsk..', '.ksVvvVVsk..', '..ksVVVsk...', '..kssssk....', '...kkkk.....', '............', '............'],
  };
  // ícones das ações (cartões): 12 × 12, ampliados 2×
  Object.assign(ICONES, {
    deitar: ['............', '............', '............', '.kk.........', 'ksskkkkkkkk.', 'kssbbbbbbbbk', '.kkbbbbbbbbk', '..kkkkkkkkk.', '.kzzzzzzzzzk', '.kkkkkkkkkkk', '.kk......kk.', '............'],
    anel: ['............', '....kkkk....', '...kyyyyk...', '..kyYkkYyk..', '..kyk..kyk..', '..kyk..kyk..', '..kyYkkYyk..', '...kyyyyk...', '....kkkk....', '.....kk.....', '....kmmk....', '...kmmmmk...'],
    faca: ['............', '.........kk.', '........kxk.', '.......kxxk.', '......kxxk..', '.....kxxk...', '....kxxk....', '...kkxk.....', '..kmmk......', '.kmmk.......', 'kmmk........', '.kk.........'],
    boca: ['............', '............', '..kkkkkkk...', '.kpppppppk..', 'krrrrrrrrrk.', 'krkkkkkkkrk.', 'krkwwwwwkrk.', 'krkkkkkkkrk.', '.krrrrrrrk..', '..kkkkkkk...', '............', '............'],
    cartaozinho: ['............', '............', '.kkkkkkkkkk.', '.kbbbbbbbbk.', '.kbyybbbbbk.', '.kbyybbbbbk.', '.kbbbbbbbbk.', '.kbwwwwwwbk.', '.kbbbbbbbbk.', '.kkkkkkkkkk.', '............', '............'],
    agua: ['.....k......', '....kak.....', '...kaak.....', '..kaaaak....', '..kawaak....', '.kaawaaak...', '.kaaaaaak...', '.kaaaaaak...', '..kaaaak....', '...kkkk.....', '.kz.kz.kz...', '............'],
    dedos: ['....k.k.....', '...ksksk....', '...ksksk.k..', '...kskskksk.', '.k.ksksksk..', 'ksksssssssk.', '.kssssssssk.', '..kssssssk..', '..kssssssk..', '...kssssk...', '...kSSSSk...', '...kkkkk....'],
    pasta: ['............', '..........k.', '.........kwk', '..kkkkkkkkwk', '.kwwwwwwwkk.', 'kwbbwwbbwk..', 'kwwwwwwwwk..', '.kkkkkkkkk..', '............', '............', '............', '............'],
    gelo: ['............', '...kkkkkk...', '..kaaaaaak..', '..kawwaaak..', '..kaaaaaak..', '..kkkkkkkk..', '.kccccccccck', '.kceceeceeck', '.kccccccccck', '..kkkkkkkk..', '............', '............'],
    braco: ['..kk........', '.kssk.......', '.kssk.......', '.kssk..k....', '.ksskkkak...', '.ksssskaak..', '..kssssk....', '...kssssk...', '....kssssk..', '.....kSSSk..', '......kkk...', '............'],
    esfregar: ['............', '.kk..kk..kk.', 'krrkkrrkkrrk', '.kk..kk..kk.', '............', '..kkkkkkkk..', '.kssssssssk.', 'ksssssssssk.', 'kssSSSSSssk.', '.kssssssssk.', '..kkkkkkkk..', '............'],
    agulha: ['............', '..........k.', '.........kxk', '........kxk.', '.......kxk..', '......kxk...', '.....kak....', '....kaak....', '...kaak.....', '..kkkk......', '.kzk........', 'k...........'],
    seringa: ['............', '........k...', '.......kxk..', '......kaak..', '.....kaaak..', '....kaaak...', '...kaaak....', '..kkkkk.....', '.kzk.k......', 'kzk.........', 'kk..........', '............'],
    vitamina: ['............', '....kkkk....', '...kooook...', '..kooowook..', '..kooooook..', '..koooooook.', '..kyyyyyyk..', '..kyyyyyyk..', '..kyyyyyyk..', '...kkkkkk...', '............', '............'],
    // (sinais de alerta da abelha)
    rosto: ['...kkkkkk...', '..kssssssk..', '.kssssssssk.', 'kssksssskssk', 'kpsssssssspk', 'kppssssssppk', 'kpsskkkksspk', '.kssssssssk.', '..kssssssk..', '...kkkkkk...', '............', '............'],
    pulmao: ['.....kk.....', '.....kk.....', '..kkkkkkkk..', '.kpprkkrppk.', 'kpprrkkrrppk', 'kprrrkkrrrpk', 'kprrrkkrrrpk', 'kprrRkkRrrpk', 'kprRRkkRRrpk', '.kRRk..kRRk.', '..kk....kk..', '............'],
    manchas: ['............', '.kkkkkkkkkk.', 'kssssssssssk', 'ksrrssssrssk', 'ksrrsssrrrsk', 'kssssrrssssk', 'ksssrrrssrsk', 'ksrssssssssk', 'ksrrsssrrssk', 'kssssssssssk', '.kkkkkkkkkk.', '............'],
    coceira: ['..k.....k...', '...k...k....', '............', '.kkkkkkkkkk.', 'kssssssssssk', 'ksssspppsssk', 'ksssprrpsssk', 'ksssspppsssk', 'kssssssssssk', '.kkkkkkkkkk.', '...k...k....', '..k.....k...'],
    // (rodada 3: o laboratório do antídoto)
    anticorpo: ['.kk......kk.', 'kyyk....kyyk', '.kbbk..kbbk.', '..kbbkkbbk..', '...kbbbbk...', '....kbbk....', '....kbbk....', '....kbbk....', '....kbbk....', '....kbbk....', '....kkkk....', '............'],
    lab: ['....kkkk....', '....kwxk....', '....kwxk....', '...kwxxxk...', '...kxxxxk...', '..kxxxxxxk..', '..kggggggk..', '.kgglgggggk.', '.kgggggglgk.', 'kgglgggggggk', 'kkkkkkkkkkkk', '............'],
    cha: ['............', '...k.k......', '....k.k.....', '..kkkkkkk...', '..kcccccckk.', '..kcmmmmck.k', '..kcmmmmck.k', '..kcmmmmckk.', '...kccccck..', '..kkkkkkkkk.', '............', '............'],
  });
  const ICO_CACHE = {};
  // ícone 12 × 12 (esc 1 ou 2) com o canto de cima-esquerda em x, y
  A.icone = function (g, nome, x, y, esc) {
    const m = ICONES[nome];
    if (!m) return;
    const k = esc || 1, chave = nome + k;
    let c = ICO_CACHE[chave];
    if (!c) { c = ICO_CACHE[chave] = Bio.mk(12 * k, 12 * k); Bio.mapa(c.getContext('2d'), m, 0, 0, P, k); }
    g.drawImage(c, Math.round(x), Math.round(y));
  };
  A.temIcone = (nome) => !!ICONES[nome];

  /* ---------------------------------------------------------------- a mãozinha da dica */
  const MAO = ['....kk......', '...kwwk.....', '...kwwk.....', '...kwwkkk...', '...kwwkwwkk.', '.kkkwwkwwkwk', 'kwwkwwwwwkwk', 'kwwwwwwwwwwk', '.kwwwwwwwwwk', '..kwwwwwwwk.', '...kwwwwwk..', '...kkkkkkk..'];
  A.mao = (g, x, y) => { const c = Bio.spr('mao', 12, 12, (gg) => Bio.mapa(gg, MAO, 0, 0, P)); g.drawImage(c, x - 4, y); };

  /* ---------------------------------------------------------------- selos ✓ e ✗ (16 × 16) */
  const CHECK = ['................', '.....kkkkkk.....', '...kkggggggkk...', '..kgggggggggGk..', '.kgggggggggkkGk.', '.kggggggggkwkGk.', 'kggggggggkwwkGGk', 'kgkkgggggkwkgGGk', 'kgkwkgggkwwkgGGk', 'kggkwkgkwwkggGGk', '.kggkwkwwkggGGk.', '.kGggkwwkggGGGk.', '..kGGgkkgGGGGk..', '...kkGGGGGGkk...', '.....kkkkkk.....', '................'];
  const CRUZ = ['................', '.....kkkkkk.....', '...kkrrrrrrkk...', '..krrrrrrrrrRk..', '.krrkkrrrrkkrRk.', '.krkwwkrrkwwkRk.', 'krrkwwwkkwwwkRRk', 'krrrkwwwwwwkrRRk', 'krrrrkwwwwkrrRRk', 'krrrkwwwwwwkrRRk', '.krkwwwkkwwwkRk.', '.kRkwwkRRkwwkRk.', '..kRkkRRRRkkRk..', '...kkRRRRRRkk...', '.....kkkkkk.....', '................'];
  A.selo = (g, certo, x, y) => {
    const c = Bio.spr(certo ? 'selo-ok' : 'selo-x', 16, 16, (gg) => Bio.mapa(gg, certo ? CHECK : CRUZ, 0, 0, P));
    g.drawImage(c, Math.round(x), Math.round(y));
  };

  /* ---------------------------------------------------------------- estrela grande (resultado) */
  const ESTRELA = ['.......kk.......', '......kyyk......', '......kyyk......', '.....kyyyyk.....', 'kkkkkkyywyykkkkk', 'kyyyyyywwyyyyyYk', '.kyyyyyyyyyyyYk.', '..kyyyyyyyyyYk..', '...kyyyyyyyYk...', '...kyyyyyyyYk...', '..kyyyyYYyyyYk..', '..kyyyYkkYyyYk..', '.kyyYYk..kYYyYk.', '.kyYkk....kkYYk.', 'kYkk........kkYk', 'kk............kk'];
  A.estrelaGrande = function (g, cx, cy, on, k) {
    const c = Bio.spr(on ? 'estrela-on' : 'estrela-off', 16, 16, (gg) => {
      Bio.mapa(gg, ESTRELA, 0, 0, on ? P : Object.assign({}, P, { y: '#4d4458', Y: '#3a3344', w: '#5d5468' }));
    });
    const s = Math.max(0.01, k == null ? 1 : k) * 2, w = 16 * s;
    g.drawImage(c, Math.round(cx - w / 2), Math.round(cy - w / 2), Math.round(w), Math.round(w));
  };

  /* ---------------------------------------------------------------- FIGURINHAS (álbum) */
  // Cada item do álbum (dados) tem desenho: 'nome'. A arte está em A.figuras[nome](g, cx, cy, tam, t).
  A.figuras = A.figuras || {};
  // a figurinha: moldura creme com cantinho dobrado e o desenho no meio. tam = lado em px. silhueta: escura com "?"
  A.figurinha = function (g, item, x, y, tam, t, silhueta) {
    x = Math.round(x); y = Math.round(y);
    Bio.caixa(g, x, y, tam, tam, silhueta ? '#2d2536' : C.cremeC, { sombra: true, borda: silhueta ? '#0d0a12' : C.contorno });
    const f = A.figuras[item.desenho];
    if (silhueta) {
      const s = sombraDe(item, tam);
      if (s) g.drawImage(s, x, y);
      Bio.escreve(g, '?', x + tam / 2, y + tam / 2 - 3, '#8d7fa3', { alinha: 'c', esc: tam >= 40 ? 2 : 1 });
      return;
    }
    if (f) { g.save(); g.beginPath(); g.rect(x + 2, y + 2, tam - 4, tam - 4); g.clip(); f(g, x + tam / 2, y + tam / 2, tam - 6, t || 0); g.restore(); }
    // brilho no canto
    R(g, x + tam - 6, y + 3, 2, 1, 'rgba(255,255,255,0.8)'); R(g, x + tam - 5, y + 4, 1, 2, 'rgba(255,255,255,0.6)');
  };
  // a silhueta: o desenho preenchido de escuro (guardado)
  const SOMBRAS = new Map();
  function sombraDe(item, tam) {
    const ch = item.id + ':' + tam;
    if (SOMBRAS.has(ch)) return SOMBRAS.get(ch);
    const f = A.figuras[item.desenho];
    if (!f) return null;
    const c = Bio.mk(tam, tam), g = c.getContext('2d');
    f(g, tam / 2, tam / 2, tam - 6, 0);
    g.globalCompositeOperation = 'source-in';
    R(g, 0, 0, tam, tam, '#1a1420');
    SOMBRAS.set(ch, c);
    return c;
  }
})();
