/* Corpo/gênero: silhuetas diferentes para 'm' e 'f' no motor de sprites.
   Renderiza o quadro base (antes do contorno) num canvas falso e compara os
   pixels ocupados do tronco/pernas em cada direção. Também garante que o
   'Corpo largo' (gordinho) continua alargando a silhueta. */
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const raiz = path.join(__dirname, '..');
const codigoSprites = fs.readFileSync(path.join(raiz, 'assets/js/engine/sprites.js'), 'utf8');

const BASE = {
  skin: '#c98e66',
  hair: '#1a1210',
  hairStyle: 'short',
  faceStyle: 'padrao',
  eyeColor: '#121218',
  shirt: '#2f3a4d',
  shirtAccent: '#eceff3',
  pants: '#1b1f27',
  shoes: '#2b2f38',
  outerwearColor: '#1f2430',
  topStyle: 'camiseta',
  outerwear: '',
  bottomStyle: 'calca',
  shoeStyle: 'tenis',
};

const DIRECOES = ['down', 'right', 'up'];
const REGIAO_CORPO = { x0: 3, x1: 18, y0: 12, y1: 25 };

function criarMotor() {
  const estado = { criados: [] };
  const document = {
    createElement() {
      const canvas = {
        width: 0,
        height: 0,
        rects: [],
        getContext() {
          const ctx = {
            fillStyle: '#000',
            globalCompositeOperation: 'source-over',
            fillRect(x, y, w, h) { canvas.rects.push({ x, y, w, h, cor: ctx.fillStyle }); },
            clearRect(x, y, w, h) { canvas.rects.push({ x, y, w, h, limpar: true }); },
            drawImage() {},
            translate() {},
            scale() {},
          };
          return ctx;
        },
      };
      estado.criados.push(canvas);
      return canvas;
    },
  };
  const context = vm.createContext({ window: { DL: {} }, document });
  vm.runInContext(codigoSprites, context, { filename: 'sprites.js' });
  const DL = context.window.DL;
  return {
    render(look, dir, pose) {
      estado.criados = [];
      DL.charFrame(look, dir, pose || 'idle', false);
      return estado.criados[0];
    },
  };
}

function pixelsOcupados(canvas) {
  const ocupados = new Set();
  for (const r of canvas.rects) {
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        const chave = x + ',' + y;
        if (r.limpar) ocupados.delete(chave);
        else ocupados.add(chave);
      }
    }
  }
  return ocupados;
}

function somenteCorpo(ocupados) {
  const corpo = new Set();
  for (const chave of ocupados) {
    const [x, y] = chave.split(',').map(Number);
    if (x >= REGIAO_CORPO.x0 && x <= REGIAO_CORPO.x1 && y >= REGIAO_CORPO.y0 && y <= REGIAO_CORPO.y1) {
      corpo.add(chave);
    }
  }
  return corpo;
}

function coresDesenhadas(canvas) {
  return new Set(canvas.rects.filter((r) => !r.limpar).map((r) => r.cor));
}

function diferenca(a, b) {
  let total = 0;
  for (const chave of a) if (!b.has(chave)) total++;
  for (const chave of b) if (!a.has(chave)) total++;
  return total;
}

const motor = criarMotor();
const corpoDe = (body, dir, pose, extra) => somenteCorpo(pixelsOcupados(
  motor.render(Object.assign({}, BASE, { body }, extra || {}), dir, pose)
));
let ok = 0;

function testar(nome, fn) {
  fn();
  ok++;
  console.log('ok -', nome);
}

testar('corpo masculino, feminino e padrão renderizam sem erro nas 3 direções', () => {
  for (const body of ['', 'm', 'f']) {
    for (const dir of DIRECOES) {
      const pixels = corpoDe(body, dir);
      assert.ok(pixels.size > 0, `${body || 'padrão'} ${dir}: quadro vazio`);
    }
  }
});

testar('masculino e feminino têm silhuetas de corpo diferentes em todas as direções', () => {
  for (const dir of DIRECOES) {
    const dif = diferenca(corpoDe('m', dir), corpoDe('f', dir));
    assert.ok(dif >= 6, `${dir}: m x f difere em só ${dif} pixels do corpo`);
  }
});

testar('corpo padrão continua neutro e diferente de masculino/feminino quando há escolha', () => {
  for (const dir of DIRECOES) {
    const n = corpoDe('', dir);
    const m = corpoDe('m', dir);
    const f = corpoDe('f', dir);
    assert.ok(diferenca(n, m) + diferenca(n, f) + diferenca(m, f) >= 6, `${dir}: padrão/m/f iguais demais`);
  }
});

testar('sentado também diferencia masculino e feminino', () => {
  const dif = diferenca(corpoDe('m', 'right', 'sitR'), corpoDe('f', 'right', 'sitR'));
  assert.ok(dif >= 6, `sentado: m x f difere em só ${dif} pixels`);
});

testar('corpo largo (gordinho) continua alargando a silhueta', () => {
  for (const dir of DIRECOES) {
    const dif = diferenca(corpoDe('m', dir), corpoDe('m', dir, 'idle', { gordinho: true }));
    assert.ok(dif >= 4, `${dir}: gordinho difere em só ${dif} pixels`);
  }
});

testar('silhueta feminina permanece distinta nas roupas e poses do jogo', () => {
  const roupas = [
    ['camiseta', { topStyle: 'camiseta' }],
    ['regata', { topStyle: 'regata' }],
    ['cropped', { topStyle: 'cropped', bottomStyle: 'shorts' }],
    ['vestido', { bottomStyle: 'vestido' }],
    ['saia', { bottomStyle: 'saia' }],
    ['saia jeans', { bottomStyle: 'saia_jeans' }],
    ['college', { outerwear: 'college' }],
    ['moletom com capuz', { outerwear: 'moletom_capuz' }],
    ['jeans', { outerwear: 'jeans' }],
    ['puffer', { outerwear: 'puffer' }],
    ['trench', { outerwear: 'trench' }],
    ['militar', { outerwear: 'militar' }],
    ['tech', { outerwear: 'tech' }],
    ['esportiva', { outerwear: 'esportiva' }],
  ];
  const poses = ['idle', 'sitR', 'reach', 'danceA'];
  for (const [nome, roupa] of roupas) {
    for (const dir of DIRECOES) {
      for (const pose of poses) {
        const masc = corpoDe('m', dir, pose, roupa);
        const fem = corpoDe('f', dir, pose, roupa);
        assert.ok(masc.size > 0 && fem.size > 0, nome + ' ' + dir + ' ' + pose + ': quadro vazio');
        assert.ok(diferenca(masc, fem) >= 2, nome + ' ' + dir + ' ' + pose + ': silhuetas iguais');
      }
    }
  }
  for (const dir of DIRECOES) {
    assert.ok(corpoDe('f', dir, 'idle', { gordinho: true, outerwear: 'college' }).size > 0,
      dir + ': female wide body with jacket renders');
  }
});

testar('look com roupa college nao desenha cracha, cordao ou colete do uniforme', () => {
  const look = Object.assign({}, BASE, {
    outerwear: 'college',
    outerwearColor: '#6b2d3b',
    shirtAccent: '#eceff3',
    vest: '#08e620',
    lanyard: '#08e621',
    badge: '#ff7a17',
  });
  const cores = coresDesenhadas(motor.render(look, 'down', 'idle'));
  assert.ok(!cores.has('#ff7a17'), 'cracha nao deve aparecer sob jaqueta college');
  assert.ok(!cores.has('#08e621'), 'cordao nao deve aparecer sob jaqueta college');
  assert.ok(!cores.has('#08e620'), 'colete nao deve aparecer sob jaqueta college');
});

testar('NPC sem roupa do editor preserva cracha e colete', () => {
  const look = Object.assign({}, BASE, {
    topStyle: '',
    bottomStyle: '',
    outerwear: '',
    vest: '#08e620',
    badge: '#ff7a17',
  });
  const cores = coresDesenhadas(motor.render(look, 'down', 'idle'));
  assert.ok(cores.has('#ff7a17'), 'NPC sem roupa do editor mantem o cracha');
  assert.ok(cores.has('#08e620'), 'NPC sem roupa do editor mantem o colete');
});

console.log(`\n${ok} testes ok — silhuetas de corpo/gênero`);
