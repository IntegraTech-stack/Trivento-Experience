/* node tests/avatar-looks.test.cjs — Presets de roupa do editor (assets/js/avatar-looks.js)
   Verifica: IDs válidos (inclusive os novos do contrato), sobrevivência ao sanitizar,
   cobertura dos IDs novos e estrutura dos presets. */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.join(__dirname, '..');
const ler = (arquivo) => fs.readFileSync(path.join(raiz, arquivo), 'utf8');

const BASE = {
  skin: '#c98e66',
  hairStyle: 'long',
  hair: '#1a1210',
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

const NOVOS = {
  topStyle: ['manga_longa', 'raglan', 'estampa', 'floral', 'cropped', 'henley'],
  outerwear: ['moletom_capuz', 'college', 'jeans', 'puffer', 'trench', 'militar', 'tech', 'esportiva'],
  bottomStyle: ['saia_jeans', 'vestido', 'shorts'],
};

const PERMITIDOS = [
  'topStyle', 'outerwear', 'bottomStyle', 'shirt', 'shirtAccent',
  'outerwearColor', 'pants', 'shoeStyle', 'shoes', 'shoeAccent',
];

const PROIBIDOS = [
  'skin', 'hair', 'hairStyle', 'hairAccent', 'faceStyle', 'eyeColor', 'body',
  'gordinho', 'beard', 'beardStyle', 'beardColor', 'glasses', 'glassesStyle',
  'glassesColor', 'hat', 'cap', 'capColor', 'earrings', 'headset', 'backpack',
  'backpackColor',
];

function montar() {
  const DL = { LOOKS: { player: Object.assign({}, BASE) } };
  const armazenamento = new Map();
  const contexto = vm.createContext({
    window: { DL },
    console,
    setTimeout,
    document: {},
    localStorage: {
      getItem: (chave) => (armazenamento.has(chave) ? armazenamento.get(chave) : null),
      setItem: (chave, valor) => armazenamento.set(chave, String(valor)),
      removeItem: (chave) => armazenamento.delete(chave),
    },
  });
  vm.runInContext(ler('assets/js/avatar-looks.js'), contexto, { filename: 'avatar-looks.js' });
  vm.runInContext(ler('assets/js/avatar-editor.js'), contexto, { filename: 'avatar-editor.js' });
  return { DL, Editor: DL.AvatarEditor, looks: DL.AVATAR_LOOKS };
}

let ok = 0;
function testar(nome, fn) {
  fn();
  ok++;
  console.log('ok -', nome);
}

const { DL, Editor, looks } = montar();

testar('DL.AVATAR_LOOKS é uma lista congelada com ~50 looks', () => {
  assert.ok(Array.isArray(looks), 'DL.AVATAR_LOOKS é uma lista');
  assert.ok(Object.isFrozen(looks), 'lista é congelada');
  assert.ok(looks.length >= 50, `esperava ~50 looks, veio ${looks.length}`);
  assert.strictEqual(looks, DL.AVATAR_LOOKS);
});

testar('cada preset tem id único, nome, grupo e look de roupa congelado', () => {
  const ids = new Set();
  for (const preset of looks) {
    assert.match(preset.id, /^[a-z0-9-]+$/, `id inválido: ${preset.id}`);
    assert.ok(!ids.has(preset.id), `id repetido: ${preset.id}`);
    ids.add(preset.id);
    assert.ok(typeof preset.nome === 'string' && preset.nome.trim(), `nome vazio: ${preset.id}`);
    assert.ok(['masc', 'fem', 'livre'].includes(preset.grupo), `grupo inválido: ${preset.id}`);
    assert.ok(preset.look && typeof preset.look === 'object' && !Array.isArray(preset.look), `look inválido: ${preset.id}`);
    assert.ok(Object.isFrozen(preset.look), `look não congelado: ${preset.id}`);
  }
});

testar('presets só usam campos de roupa e não trocam rosto, cabelo, corpo ou acessórios', () => {
  for (const preset of looks) {
    for (const campo of Object.keys(preset.look)) {
      assert.ok(PERMITIDOS.includes(campo), `${preset.id}: campo não permitido ${campo}`);
      assert.ok(!PROIBIDOS.includes(campo), `${preset.id}: preset não pode alterar ${campo}`);
    }
  }
});

testar('todo preset usa apenas IDs válidos nas listas do avatar-editor', () => {
  const listas = {
    topStyle: Editor.OPCOES.roupasSuperiores,
    outerwear: Editor.OPCOES.capasJaquetas,
    bottomStyle: Editor.OPCOES.roupasInferiores,
    shoeStyle: Editor.OPCOES.calcados,
  };
  for (const preset of looks) {
    for (const [campo, lista] of Object.entries(listas)) {
      assert.ok(lista.includes(preset.look[campo]), `${preset.id}: ${campo} inválido (${preset.look[campo]})`);
    }
  }
});

testar('os IDs novos do contrato estão no avatar-editor e são usados nos presets', () => {
  const usados = {
    topStyle: new Set(looks.map((p) => p.look.topStyle)),
    outerwear: new Set(looks.map((p) => p.look.outerwear)),
    bottomStyle: new Set(looks.map((p) => p.look.bottomStyle)),
  };
  assert.ok(Editor.OPCOES.roupasSuperiores.includes('manga_longa'), 'topStyle manga_longa no avatar-editor');
  for (const [campo, ids] of Object.entries(NOVOS)) {
    const lista = Editor.OPCOES[
      campo === 'topStyle' ? 'roupasSuperiores' : campo === 'outerwear' ? 'capasJaquetas' : 'roupasInferiores'
    ];
    for (const id of ids) {
      assert.ok(lista.includes(id), `${campo} ${id} no avatar-editor`);
      assert.ok(usados[campo].has(id), `${campo} ${id} usado em algum preset`);
    }
  }
});

testar('cores dos presets são hex válidos e todos os campos de roupa estão preenchidos', () => {
  for (const preset of looks) {
    for (const campo of ['shirt', 'shirtAccent', 'outerwearColor', 'pants', 'shoes']) {
      assert.match(preset.look[campo], /^#[0-9a-f]{6}$/i, `${preset.id}: ${campo} inválido`);
    }
    for (const campo of ['topStyle', 'outerwear', 'bottomStyle', 'shoeStyle']) {
      assert.strictEqual(typeof preset.look[campo], 'string', `${preset.id}: ${campo} ausente`);
    }
  }
});

testar('presets sobrevivem ao sanitizar do avatar-editor', () => {
  for (const preset of looks) {
    const bruto = Object.assign({}, BASE, preset.look);
    const look = Editor.sanitizar(bruto, BASE);
    for (const [campo, valor] of Object.entries(preset.look)) {
      assert.strictEqual(look[campo], valor, `${preset.id}: sanitizar perdeu ${campo}`);
    }
    assert.strictEqual(look.skin, BASE.skin, `${preset.id}: pele preservada`);
    assert.strictEqual(look.hairStyle, BASE.hairStyle, `${preset.id}: cabelo preservado`);
    assert.strictEqual(look.hair, BASE.hair, `${preset.id}: cor do cabelo preservada`);
  }
});

testar('há looks masculinos, femininos e livres', () => {
  const porGrupo = { masc: 0, fem: 0, livre: 0 };
  for (const preset of looks) porGrupo[preset.grupo]++;
  assert.ok(porGrupo.masc >= 25, `masc: ${porGrupo.masc}`);
  assert.ok(porGrupo.fem >= 25, `fem: ${porGrupo.fem}`);
  assert.ok(porGrupo.livre >= 1, `livre: ${porGrupo.livre}`);
});

console.log(`\n${ok} testes ok — ${looks.length} looks prontos`);
