/* node tests/avatar-editor-ui.test.cjs — Modal de edição detalhada de avatar (assets/js/ui/avatar-editor-ui.js) */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.join(__dirname, '..');
const codigo = fs.readFileSync(path.join(raiz, 'assets/js/ui/avatar-editor-ui.js'), 'utf8');

const LOOK_BASE = {
  skin: '#c98e66',
  hairStyle: 'long',
  hair: '#1a1210',
  shirt: '#2f3a4d',
  pants: '#1b1f27',
  shoes: '#2b2f38',
  hat: '',
  capColor: '#3b4250',
  body: '',
  glasses: false,
  beard: false,
  earrings: false,
  headset: true,
  gordinho: false,
};

const OPCOES = {
  skins: ['#f5d3b8', '#e0ac7e', '#c98e66', '#8d5a3b'],
  hairStyles: [
    { id: 'short', nome: 'Curto' },
    { id: 'long', nome: 'Longo' },
    { id: 'bun', nome: 'Coque' },
  ],
  hairColors: ['#1a1210', '#b8562c', '#eceff3'],
  shirtColors: ['#2f3a4d', '#e75480', '#a0c3ec'],
  pantsColors: ['#1b1f27', '#2b2f3a', '#3d5a80'],
  shoesColors: ['#16181d', '#2b2f38', '#eceff3'],
  hats: [
    { id: '', nome: 'Nenhum' },
    { id: 'cap', nome: 'Boné' },
    { id: 'beanie', nome: 'Gorro' },
  ],
  bodies: [
    { id: '', nome: 'Padrão' },
    { id: 'f', nome: 'Feminino' },
  ],
};

const IDS_OBRIGATORIOS = [
  'avatarEditorFecharBtn',
  'avatarEditorCanvas',
  'avatarEditorDirBtn',
  'avatarEditorHairStyle',
  'avatarEditorHairColor',
  'avatarEditorShirtColor',
  'avatarEditorPantsColor',
  'avatarEditorShoesColor',
  'avatarEditorHat',
  'avatarEditorHatColor',
  'avatarEditorBody',
  'avatarEditorGlasses',
  'avatarEditorBeard',
  'avatarEditorEarrings',
  'avatarEditorHeadset',
  'avatarEditorGordinho',
  'avatarEditorResetBtn',
  'avatarEditorCancelarBtn',
  'avatarEditorSalvarBtn',
];

function criarDom(byId) {
  class FakeClassList {
    constructor() { this.set = new Set(); }
    add(...cls) { for (const c of cls) this.set.add(c); }
    remove(...cls) { for (const c of cls) this.set.delete(c); }
    contains(c) { return this.set.has(c); }
    toggle(c, force) {
      const ativo = force === undefined ? !this.set.has(c) : !!force;
      if (ativo) this.set.add(c); else this.set.delete(c);
      return ativo;
    }
  }
  function tagDoId(id) {
    if (/Swatches$/.test(id)) return 'div';
    if (/Canvas$/.test(id)) return 'canvas';
    if (/Btn$/.test(id)) return 'button';
    if (/Color$/.test(id)) return 'input';
    if (/(HairStyle|Hat|Body)$/.test(id)) return 'select';
    if (/(Glasses|Beard|Earrings|Headset|Gordinho)$/.test(id)) return 'input';
    return 'span';
  }
  class FakeEl {
    constructor(tag) {
      this.tagName = String(tag).toUpperCase();
      this.children = [];
      this.attrs = {};
      this.listeners = new Map();
      this.classList = new FakeClassList();
      this.dataset = {};
      this.style = {};
      this.hidden = false;
      this.disabled = false;
      this.checked = false;
      this.value = '';
      this._text = '';
      this._id = '';
      this._html = '';
    }
    set id(v) { this._id = v; if (v) byId.set(v, this); }
    get id() { return this._id; }
    set textContent(v) { this._text = String(v == null ? '' : v); }
    get textContent() { return this._text; }
    set className(v) {
      this.classList.set = new Set(String(v || '').split(/\s+/).filter(Boolean));
    }
    get className() { return Array.from(this.classList.set).join(' '); }
    set innerHTML(html) {
      this._html = String(html || '');
      this.children = [];
      const re = /id="([^"]+)"/g;
      let m;
      while ((m = re.exec(this._html))) {
        const sub = new FakeEl(tagDoId(m[1]));
        sub.id = m[1];
        const abre = this._html.indexOf('>', m.index + m[0].length);
        const fecha = abre >= 0 ? this._html.indexOf('<', abre + 1) : -1;
        if (abre >= 0 && fecha > abre) {
          const conteudo = this._html.slice(abre + 1, fecha).trim();
          if (conteudo && !conteudo.includes('<')) sub.textContent = conteudo;
        }
        this.children.push(sub);
      }
    }
    get innerHTML() { return this._html; }
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = v; }
    getAttribute(k) { return this.attrs[k] == null ? null : this.attrs[k]; }
    appendChild(ch) { this.children.push(ch); return ch; }
    addEventListener(ev, fn) {
      if (!this.listeners.has(ev)) this.listeners.set(ev, []);
      this.listeners.get(ev).push(fn);
    }
    dispatch(ev, payload = {}) {
      const e = Object.assign({
        target: this,
        currentTarget: this,
        defaultPrevented: false,
        propagationStopped: false,
        preventDefault() { e.defaultPrevented = true; },
        stopPropagation() { e.propagationStopped = true; },
        stopImmediatePropagation() { e.propagationStopped = true; },
      }, payload);
      for (const fn of (this.listeners.get(ev) || [])) fn(e);
      return e;
    }
    click() { if (!this.disabled) this.dispatch('click'); }
    focus() {}
    querySelector(sel) {
      if (sel.startsWith('#')) return byId.get(sel.slice(1)) || null;
      return null;
    }
    querySelectorAll(sel) {
      const classe = sel.startsWith('.') ? sel.slice(1) : null;
      const achados = [];
      const visitar = (node) => {
        for (const filho of node.children) {
          if (!classe || filho.classList.contains(classe)) achados.push(filho);
          visitar(filho);
        }
      };
      visitar(this);
      return achados;
    }
  }

  const body = new FakeEl('body');
  return {
    byId,
    body,
    document: {
      readyState: 'complete',
      body,
      activeElement: null,
      createElement: (tag) => new FakeEl(tag),
    },
  };
}

function montar() {
  const byId = new Map();
  const dom = criarDom(byId);
  const winListeners = new Map();
  const chamadas = { previews: [], salvos: [], limpos: [], obterLook: [] };
  let skinAtual = 'player';
  let lookAtual = Object.assign({}, LOOK_BASE);

  const DL = {
    Avatar: {
      atual: () => skinAtual,
      look: (id) => Object.assign({}, lookAtual),
      salvar: async (id) => { skinAtual = id; return id; },
    },
    AvatarEditor: {
      OPCOES,
      obterLook(id, base) {
        chamadas.obterLook.push({ id, base });
        return Object.assign({}, lookAtual);
      },
      desenharPreview(canvas, look, dir) {
        chamadas.previews.push({ canvas, look: Object.assign({}, look), dir });
      },
      salvar(id, look) {
        chamadas.salvos.push({ id, look: Object.assign({}, look) });
        return Promise.resolve(look);
      },
      limpar(id) {
        chamadas.limpos.push(id);
        return Promise.resolve();
      },
    },
  };

  const windowObj = {
    DL,
    addEventListener(ev, fn) {
      if (!winListeners.has(ev)) winListeners.set(ev, []);
      winListeners.get(ev).push(fn);
    },
  };

  vm.runInNewContext(codigo, {
    window: windowObj,
    document: dom.document,
    setTimeout,
    console: { warn: () => {}, error: () => {}, log: () => {} },
  }, { filename: 'avatar-editor-ui.js' });

  return {
    DL,
    UI: DL.AvatarEditorUI,
    dom,
    chamadas,
    byId,
    winListeners,
    ultimoPreview: () => chamadas.previews[chamadas.previews.length - 1],
    teclar(key) {
      const eventos = [];
      for (const fn of (winListeners.get('keydown') || [])) {
        const ev = {
          key,
          defaultPrevented: false,
          propagationStopped: false,
          preventDefault() { ev.defaultPrevented = true; },
          stopImmediatePropagation() { ev.propagationStopped = true; },
        };
        fn(ev);
        eventos.push(ev);
      }
      return eventos;
    },
  };
}

let ok = 0;
async function testar(nome, fn) {
  await fn();
  ok++;
  console.log('ok -', nome);
}

(async () => {
  await testar('contrato e abertura montam o modal com todos os controles e preview inicial', async () => {
    const env = montar();
    const { UI, dom, chamadas } = env;

    assert.deepStrictEqual(Object.keys(UI).sort(), ['aberto', 'abrir', 'fechar']);
    assert.strictEqual(UI.aberto, false);

    UI.abrir({ skinId: 'player', skinNome: 'Venti' });

    assert.strictEqual(UI.aberto, true);
    const modal = dom.byId.get('avatarEditorModal');
    assert.ok(modal, 'modal #avatarEditorModal criado');
    assert.ok(modal.classList.contains('avatar-editor'));
    assert.strictEqual(modal.hidden, false);
    assert.ok(modal.classList.contains('is-open'));
    for (const id of IDS_OBRIGATORIOS) {
      assert.ok(dom.byId.get(id), `#${id} existe no modal`);
    }
    assert.strictEqual(dom.byId.get('avatarEditorSkinNome').textContent, 'Venti');

    assert.deepStrictEqual(chamadas.obterLook[0].id, 'player');
    assert.strictEqual(chamadas.previews.length, 1);
    assert.strictEqual(chamadas.previews[0].dir, 'down');
    assert.deepStrictEqual(chamadas.previews[0].look, LOOK_BASE);

    const hairStyle = dom.byId.get('avatarEditorHairStyle');
    assert.deepStrictEqual(hairStyle.children.map((o) => o.value), ['short', 'long', 'bun']);
    assert.strictEqual(hairStyle.value, 'long', 'select reflete o look atual');

    const swatches = dom.byId.get('avatarEditorHairSwatches');
    assert.strictEqual(swatches.children.length, 3);
    const ativo = swatches.children.filter((b) => b.classList.contains('is-active'));
    assert.strictEqual(ativo.length, 1);
    assert.strictEqual(ativo[0].dataset.cor, '#1a1210');
    assert.strictEqual(dom.byId.get('avatarEditorHairColor').value, '#1a1210');
    assert.strictEqual(dom.byId.get('avatarEditorHatColor').disabled, true, 'cor do chapéu desabilitada sem chapéu');
  });

  await testar('estilo, cores, chapéu e acessórios atualizam o preview via DL.AvatarEditor', async () => {
    const env = montar();
    const { UI, dom, chamadas } = env;
    UI.abrir({ skinId: 'player', skinNome: 'Venti' });
    const d = dom.byId;
    const preview = env.ultimoPreview;

    d.get('avatarEditorHairStyle').value = 'bun';
    d.get('avatarEditorHairStyle').dispatch('change');
    assert.strictEqual(preview().look.hairStyle, 'bun');

    const swatchCabelo = d.get('avatarEditorHairSwatches').children.find((b) => b.dataset.cor === '#b8562c');
    assert.ok(swatchCabelo, 'swatch de cabelo existe');
    swatchCabelo.click();
    assert.strictEqual(preview().look.hair, '#b8562c');
    assert.strictEqual(d.get('avatarEditorHairColor').value, '#b8562c');
    assert.ok(swatchCabelo.classList.contains('is-active'));

    d.get('avatarEditorShirtColor').value = '#e75480';
    d.get('avatarEditorShirtColor').dispatch('input');
    assert.strictEqual(preview().look.shirt, '#e75480');

    const swatchCalca = d.get('avatarEditorPantsSwatches').children.find((b) => b.dataset.cor === '#3d5a80');
    swatchCalca.click();
    assert.strictEqual(preview().look.pants, '#3d5a80');
    assert.strictEqual(d.get('avatarEditorPantsColor').value, '#3d5a80');

    d.get('avatarEditorShoesColor').value = '#eceff3';
    d.get('avatarEditorShoesColor').dispatch('input');
    assert.strictEqual(preview().look.shoes, '#eceff3');

    const swatchPele = d.get('avatarEditorSkinSwatches').children.find((b) => b.dataset.cor === '#8d5a3b');
    swatchPele.click();
    assert.strictEqual(preview().look.skin, '#8d5a3b');

    d.get('avatarEditorHat').value = 'cap';
    d.get('avatarEditorHat').dispatch('change');
    assert.strictEqual(preview().look.hat, 'cap');
    assert.strictEqual(d.get('avatarEditorHatColor').disabled, false);
    d.get('avatarEditorHatColor').value = '#ff7a17';
    d.get('avatarEditorHatColor').dispatch('input');
    assert.strictEqual(preview().look.capColor, '#ff7a17');

    d.get('avatarEditorBody').value = 'f';
    d.get('avatarEditorBody').dispatch('change');
    assert.strictEqual(preview().look.body, 'f');

    d.get('avatarEditorGlasses').checked = true;
    d.get('avatarEditorGlasses').dispatch('change');
    assert.strictEqual(preview().look.glasses, true);

    d.get('avatarEditorBeard').checked = true;
    d.get('avatarEditorBeard').dispatch('change');
    assert.strictEqual(preview().look.beard, true);

    d.get('avatarEditorEarrings').checked = true;
    d.get('avatarEditorEarrings').dispatch('change');
    assert.strictEqual(preview().look.earrings, true);

    d.get('avatarEditorHeadset').checked = false;
    d.get('avatarEditorHeadset').dispatch('change');
    assert.strictEqual(preview().look.headset, false);

    d.get('avatarEditorGordinho').checked = true;
    d.get('avatarEditorGordinho').dispatch('change');
    assert.strictEqual(preview().look.gordinho, true);

    d.get('avatarEditorDirBtn').click();
    assert.strictEqual(preview().dir, 'left', 'girar personagem redesenha em outra direção');
  });

  await testar('salvar envia o look editado para DL.AvatarEditor.salvar e fecha', async () => {
    const env = montar();
    const { UI, dom, chamadas } = env;
    const salvosCb = [];
    UI.abrir({ skinId: 'player', skinNome: 'Venti', onSave: (look) => salvosCb.push(look) });
    const d = dom.byId;

    d.get('avatarEditorHairStyle').value = 'bun';
    d.get('avatarEditorHairStyle').dispatch('change');
    d.get('avatarEditorGlasses').checked = true;
    d.get('avatarEditorGlasses').dispatch('change');

    const btn = d.get('avatarEditorSalvarBtn');
    btn.click();
    await new Promise((r) => setTimeout(r, 0));

    assert.strictEqual(chamadas.salvos.length, 1);
    assert.strictEqual(chamadas.salvos[0].id, 'player');
    assert.strictEqual(chamadas.salvos[0].look.hairStyle, 'bun');
    assert.strictEqual(chamadas.salvos[0].look.glasses, true);
    assert.strictEqual(salvosCb.length, 1);
    assert.strictEqual(salvosCb[0].hairStyle, 'bun');

    assert.strictEqual(UI.aberto, false);
    const modal = d.get('avatarEditorModal');
    assert.strictEqual(modal.hidden, true);
    assert.strictEqual(modal.classList.contains('is-open'), false);
    assert.strictEqual(btn.disabled, false, 'botão salvar é reabilitado');
  });

  await testar('restaurar chama DL.AvatarEditor.limpar e volta ao look base', async () => {
    const env = montar();
    const { UI, dom, chamadas } = env;
    let resets = 0;
    UI.abrir({ skinId: 'player', skinNome: 'Venti', onReset: () => { resets++; } });
    const d = dom.byId;

    const swatchCabelo = d.get('avatarEditorHairSwatches').children.find((b) => b.dataset.cor === '#b8562c');
    swatchCabelo.click();
    d.get('avatarEditorGlasses').checked = true;
    d.get('avatarEditorGlasses').dispatch('change');
    assert.notStrictEqual(env.ultimoPreview().look.hair, LOOK_BASE.hair);

    d.get('avatarEditorResetBtn').click();
    await new Promise((r) => setTimeout(r, 0));

    assert.deepStrictEqual(chamadas.limpos, ['player']);
    assert.strictEqual(resets, 1);
    assert.strictEqual(d.get('avatarEditorHairColor').value, '#1a1210');
    assert.strictEqual(d.get('avatarEditorGlasses').checked, false);
    assert.strictEqual(env.ultimoPreview().look.hair, LOOK_BASE.hair);
    assert.strictEqual(env.ultimoPreview().look.glasses, false);
    const ativo = d.get('avatarEditorHairSwatches').children.filter((b) => b.classList.contains('is-active'));
    assert.strictEqual(ativo.length, 1);
    assert.strictEqual(ativo[0].dataset.cor, '#1a1210');
    assert.strictEqual(UI.aberto, true, 'restaurar mantém o editor aberto');
  });

  await testar('Escape fecha o modal e interrompe a propagação', async () => {
    const env = montar();
    const { UI, dom } = env;
    UI.abrir({ skinId: 'player', skinNome: 'Venti' });
    const modal = dom.byId.get('avatarEditorModal');
    assert.strictEqual(UI.aberto, true);

    const eventos = env.teclar('Escape');
    assert.strictEqual(eventos.length, 1);
    assert.strictEqual(eventos[0].defaultPrevented, true);
    assert.strictEqual(eventos[0].propagationStopped, true);
    assert.strictEqual(UI.aberto, false);
    assert.strictEqual(modal.hidden, true);
    assert.strictEqual(modal.classList.contains('is-open'), false);

    UI.fechar();
    assert.strictEqual(UI.aberto, false, 'fechar é idempotente');
  });

  console.log(ok + ' testes ok');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
