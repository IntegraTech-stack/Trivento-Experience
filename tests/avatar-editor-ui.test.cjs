/* node tests/avatar-editor-ui.test.cjs — Modal de edição detalhada de avatar (assets/js/ui/avatar-editor-ui.js) */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.join(__dirname, '..');
const codigo = fs.readFileSync(path.join(raiz, 'assets/js/ui/avatar-editor-ui.js'), 'utf8');
const codigoLooks = fs.readFileSync(path.join(raiz, 'assets/js/avatar-looks.js'), 'utf8');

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
  faceStyles: ['padrao', 'sereno', 'determinado'],
  eyeColors: ['#121218', '#2e5d88'],
  bodies: [
    { id: '', nome: 'Padrão' },
    { id: 'm', nome: 'Masculino' },
    { id: 'f', nome: 'Feminino' },
  ],
  hairStyles: [
    { id: 'short', nome: 'Curto' },
    { id: 'long', nome: 'Longo' },
    { id: 'bun', nome: 'Coque' },
  ],
  hairColors: ['#1a1210', '#b8562c', '#eceff3'],
  hairAccents: ['#eceff3', '#ffd166'],
  beardStyles: ['', 'rala', 'bigode', 'cheia'],
  beardColors: ['#1a1210', '#3a2a1f'],
  topStyles: ['camiseta', 'gola_v', 'moletom', 'manga_longa', 'raglan', 'estampa', 'floral', 'cropped', 'henley'],
  shirtColors: ['#2f3a4d', '#e75480', '#a0c3ec'],
  shirtAccents: ['#eceff3', '#ffd166'],
  bottomStyles: ['calca', 'bermuda', 'saia', 'saia_jeans', 'vestido', 'shorts'],
  pantsColors: ['#1b1f27', '#2b2f3a', '#3d5a80'],
  shoeStyles: ['tenis', 'bota', 'cano_alto'],
  shoesColors: ['#16181d', '#2b2f38', '#eceff3'],
  shoeAccents: ['#eceff3', '#ff7a17'],
  hats: [
    { id: '', nome: 'Nenhum' },
    { id: 'cap', nome: 'Boné' },
    { id: 'beanie', nome: 'Gorro' },
  ],
  glassesStyles: ['', 'quadrado', 'redondo'],
  outerwears: ['', 'jaqueta', 'capa', 'moletom_capuz', 'college', 'jeans', 'puffer', 'trench', 'militar', 'tech', 'esportiva'],
  outerwearColors: ['#1f2430', '#3b4250', '#eceff3'],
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
  'avatarEditorFaceStyle',
  'avatarEditorBeardStyle',
  'avatarEditorTopStyle',
  'avatarEditorBottomStyle',
  'avatarEditorShoeStyle',
  'avatarEditorGlassesStyle',
  'avatarEditorOuterwear',
  'avatarEditorLooksFilters',
  'avatarEditorLooksGrid',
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
    if (/^avatarEditorPanel/.test(id) || /Tabs$/.test(id)) return 'div';
    if (/Swatches$/.test(id)) return 'div';
    if (/Canvas$/.test(id)) return 'canvas';
    if (/Btn$/.test(id)) return 'button';
    if (/Color$/.test(id)) return 'input';
    if (/(Style|Outerwear|Hat|Body)$/.test(id)) return 'select';
    if (/(Glasses|Beard|Earrings|Headset|Gordinho|Backpack)$/.test(id)) return 'input';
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
      this._hidden = false;
      this.disabled = false;
      this.checked = false;
      this.value = '';
      this._text = '';
      this._id = '';
      this._html = '';
    }
    set id(v) { this._id = v; if (v) byId.set(v, this); }
    get id() { return this._id; }
    set hidden(v) {
      this._hidden = !!v;
      if (v) this.attrs.hidden = '';
      else delete this.attrs.hidden;
    }
    get hidden() { return this._hidden; }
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
        const inicio = this._html.lastIndexOf('<', m.index);
        const abre = this._html.indexOf('>', m.index + m[0].length);
        if (inicio >= 0 && abre >= 0) {
          const tag = this._html.slice(inicio, abre + 1);
          const attrRe = /([A-Za-z0-9_-]+)="([^"]*)"/g;
          let attr;
          while ((attr = attrRe.exec(tag))) {
            if (attr[1] === 'id') continue;
            if (attr[1] === 'class') sub.className = attr[2];
            else sub.setAttribute(attr[1], attr[2]);
          }
          if (/\shidden(?=[\s>])/.test(tag)) sub.hidden = true;
        }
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
      const classes = Array.from(sel.matchAll(/\.([A-Za-z0-9_-]+)/g), (m) => m[1]);
      const atributo = sel.match(/\[([A-Za-z0-9_-]+)(?:="([^"]*)")?\]/);
      const achados = [];
      const combina = (el) => {
        if (classes.length && !classes.every((c) => el.classList.contains(c))) return false;
        if (atributo) {
          const valor = el.getAttribute(atributo[1]);
          if (valor == null) return false;
          if (atributo[2] != null && valor !== atributo[2]) return false;
        }
        return !!(classes.length || atributo);
      };
      const visitar = (node) => {
        for (const filho of node.children) {
          if (combina(filho)) achados.push(filho);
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
  const chamadas = { previews: [], salvos: [], limpos: [], obterLook: [], sanitizacoes: 0 };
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
      sanitizar(look, base) {
        chamadas.sanitizacoes++;
        return Object.assign({}, base, look);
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

  vm.runInNewContext(codigoLooks, {
    window: windowObj,
    document: dom.document,
    setTimeout,
    console: { warn: () => {}, error: () => {}, log: () => {} },
  }, { filename: 'avatar-looks.js' });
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

    const corpo = d.get('avatarEditorBody');
    assert.deepStrictEqual(corpo.children.map((o) => o.value), ['', 'm', 'f']);
    corpo.value = 'm';
    corpo.dispatch('change');
    assert.strictEqual(preview().look.body, 'm');
    corpo.value = 'f';
    corpo.dispatch('change');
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

  await testar('restaurar uma skin não apaga a roupa de outra (AvatarEditor real)', async () => {
    const env = montar();
    const { UI, dom, DL } = env;
    const store = new Map();
    DL.LOOKS = { player: Object.assign({}, LOOK_BASE) };
    vm.runInNewContext(fs.readFileSync(path.join(raiz, 'assets/js/avatar-editor.js'), 'utf8'), {
      window: { DL }, console: { warn: () => {}, error: () => {}, log: () => {} },
      localStorage: { getItem: (k) => store.get(k) || null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) },
    }, { filename: 'avatar-editor.js' });
    const E = DL.AvatarEditor;
    await E.salvar('player', { shirt: '#e75480' });
    await E.salvar('marina', { shirt: '#c4b5fd' });
    UI.abrir({ skinId: 'marina', skinNome: 'Marina' });
    dom.byId.get('avatarEditorResetBtn').click();
    await new Promise((r) => setTimeout(r, 0));
    assert.strictEqual(E.temCustom('marina'), false, 'a skin aberta volta ao padrão');
    assert.strictEqual(E.temCustom('player'), true, 'a roupa da outra skin continua');
    assert.strictEqual(JSON.parse(store.get('venti-avatar-custom')).items.player.shirt, '#e75480', 'e continua salva no aparelho');
  });

  await testar('restaurar nunca chama AvatarEditor.resetar (apagaria todas as skins)', async () => {
    const env = montar();
    const { UI, dom, DL } = env;
    let resetou = 0;
    delete DL.AvatarEditor.limpar;
    DL.AvatarEditor.resetar = () => { resetou++; };
    UI.abrir({ skinId: 'player', skinNome: 'Venti' });
    dom.byId.get('avatarEditorResetBtn').click();
    await new Promise((r) => setTimeout(r, 0));
    assert.strictEqual(resetou, 0);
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

  await testar('9 abas separadas alternam .is-active e deixam apenas 1 painel visível', async () => {
    const env = montar();
    const { UI, dom } = env;
    UI.abrir({ skinId: 'player', skinNome: 'Venti' });

    const modal = dom.byId.get('avatarEditorModal');
    const tabsBox = dom.byId.get('avatarEditorTabs');
    assert.ok(tabsBox, '#avatarEditorTabs existe');
    assert.strictEqual(tabsBox.getAttribute('role'), 'tablist');

    const abas = tabsBox.querySelectorAll('.avatar-editor__tab');
    const paineis = modal.querySelectorAll('.avatar-editor__panel');
    assert.strictEqual(abas.length, 9, '9 abas separadas');
    assert.strictEqual(paineis.length, 9, '9 painéis separados');
    assert.deepStrictEqual(
      abas.map((t) => t.dataset.tab),
      ['looks', 'rostos', 'cabelos', 'barbas', 'superiores', 'inferiores', 'calcados', 'acessorios', 'capas']
    );
    assert.ok(abas.every((t) => t.getAttribute('role') === 'tab'), 'todas as abas têm role=tab');
    assert.strictEqual(abas.filter((t) => t.classList.contains('is-active')).length, 1, 'abre com uma única aba ativa');
    assert.strictEqual(modal.querySelectorAll('.avatar-editor__panel[hidden]').length, 8, '8 painéis ocultos no início');

    for (const aba of abas) {
      aba.click();
      const ativas = abas.filter((t) => t.classList.contains('is-active'));
      assert.deepStrictEqual(ativas.map((t) => t.dataset.tab), [aba.dataset.tab]);
      const visiveis = paineis.filter((p) => !p.hidden);
      assert.strictEqual(visiveis.length, 1, `aba ${aba.dataset.tab}: apenas 1 painel visível`);
      assert.strictEqual(visiveis[0].id, aba.getAttribute('aria-controls'));
      assert.strictEqual(visiveis[0].getAttribute('role'), 'tabpanel');
      assert.strictEqual(modal.querySelectorAll('.avatar-editor__panel[hidden]').length, 8);
      assert.strictEqual(aba.getAttribute('aria-selected'), 'true');
    }
  });

  await testar('nomes PT dos IDs novos de roupas aparecem nos selects', async () => {
    const env = montar();
    const { UI, dom } = env;
    UI.abrir({ skinId: 'player', skinNome: 'Venti' });
    const opcoes = (id) => Object.fromEntries(dom.byId.get(id).children.map((o) => [o.value, o.textContent]));

    const tops = opcoes('avatarEditorTopStyle');
    assert.strictEqual(tops.manga_longa, 'Manga longa');
    assert.strictEqual(tops.raglan, 'Raglan');
    assert.strictEqual(tops.estampa, 'Estampa');
    assert.strictEqual(tops.floral, 'Floral');
    assert.strictEqual(tops.cropped, 'Cropped');
    assert.strictEqual(tops.henley, 'Henley');

    const capas = opcoes('avatarEditorOuterwear');
    assert.strictEqual(capas.moletom_capuz, 'Moletom com capuz');
    assert.strictEqual(capas.college, 'College');
    assert.strictEqual(capas.jeans, 'Jeans');
    assert.strictEqual(capas.puffer, 'Puffer');
    assert.strictEqual(capas.trench, 'Trench');
    assert.strictEqual(capas.militar, 'Militar');
    assert.strictEqual(capas.tech, 'Tech');
    assert.strictEqual(capas.esportiva, 'Esportiva');

    const baixos = opcoes('avatarEditorBottomStyle');
    assert.strictEqual(baixos.saia_jeans, 'Saia jeans');
    assert.strictEqual(baixos.vestido, 'Vestido');
    assert.strictEqual(baixos.shorts, 'Shorts');
  });

  await testar('aba Looks prontos aplica o preset no rascunho pelo sanitizar e filtra por grupo', async () => {
    const env = montar();
    const { UI, dom, DL, chamadas } = env;
    UI.abrir({ skinId: 'player', skinNome: 'Venti' });
    const d = dom.byId;
    const abaLooks = d.get('avatarEditorTabs').querySelectorAll('.avatar-editor__tab').find((t) => t.dataset.tab === 'looks');
    assert.ok(abaLooks, 'aba Looks prontos existe');
    abaLooks.click();

    const grid = d.get('avatarEditorLooksGrid');
    assert.ok(grid.children.length >= 50, `grade tem ${grid.children.length} looks`);
    assert.deepStrictEqual(
      d.get('avatarEditorLooksFilters').children.map((b) => b.dataset.filtro),
      ['todos', 'masc', 'fem', 'livre']
    );
    const card = grid.children.find((b) => b.dataset.preset === 'jaqueta-college');
    assert.ok(card, 'preset Jaqueta College existe');

    const antes = chamadas.sanitizacoes;
    card.click();
    assert.strictEqual(chamadas.sanitizacoes, antes + 1, 'aplicar preset passa pelo sanitizar');

    const look = env.ultimoPreview().look;
    assert.strictEqual(look.topStyle, 'camiseta');
    assert.strictEqual(look.outerwear, 'college');
    assert.strictEqual(look.outerwearColor, '#6b2d3b');
    assert.strictEqual(look.shirt, '#eceff3');
    assert.strictEqual(look.bottomStyle, 'calca');
    assert.strictEqual(look.hairStyle, LOOK_BASE.hairStyle, 'preset não troca o cabelo');
    assert.strictEqual(look.skin, LOOK_BASE.skin, 'preset não troca a pele');
    assert.strictEqual(d.get('avatarEditorOuterwear').value, 'college', 'select de capa sincronizado');
    assert.strictEqual(d.get('avatarEditorTopStyle').value, 'camiseta', 'select de peça superior sincronizado');
    assert.ok(card.classList.contains('is-active'), 'card do preset fica marcado');

    const fem = d.get('avatarEditorLooksFilters').children.find((b) => b.dataset.filtro === 'fem');
    fem.click();
    const esperados = Array.from(DL.AVATAR_LOOKS.filter((p) => p.grupo === 'fem'), (p) => p.id);
    const visiveis = d.get('avatarEditorLooksGrid').children.map((b) => b.dataset.preset);
    assert.deepStrictEqual(visiveis, esperados, 'filtro feminino mostra só os looks fem');
    const filtroFemAtivo = d.get('avatarEditorLooksFilters').children.find((b) => b.dataset.filtro === 'fem');
    assert.ok(filtroFemAtivo.classList.contains('is-active'));
    assert.strictEqual(d.get('avatarEditorLooksGrid').children[0].getAttribute('aria-pressed'), 'false');
  });

  await testar('novas opções por categoria atualizam o preview via DL.AvatarEditor', async () => {
    const env = montar();
    const { UI, dom } = env;
    UI.abrir({ skinId: 'player', skinNome: 'Venti' });
    const d = dom.byId;
    const abas = d.get('avatarEditorTabs').querySelectorAll('.avatar-editor__tab');
    const abrirAba = (id) => {
      const aba = abas.find((t) => t.dataset.tab === id);
      assert.ok(aba, `aba ${id} existe`);
      aba.click();
      return aba;
    };
    const mudar = (id, valor) => {
      const controle = d.get(id);
      assert.ok(controle, `#${id} existe`);
      controle.value = valor;
      controle.dispatch('change');
      return controle;
    };
    const preview = env.ultimoPreview;

    const casos = [
      ['rostos', 'avatarEditorFaceStyle', 'faceStyle', 'sereno'],
      ['cabelos', 'avatarEditorHairStyle', 'hairStyle', 'bun'],
      ['barbas', 'avatarEditorBeardStyle', 'beardStyle', 'bigode'],
      ['superiores', 'avatarEditorTopStyle', 'topStyle', 'gola_v'],
      ['inferiores', 'avatarEditorBottomStyle', 'bottomStyle', 'bermuda'],
      ['calcados', 'avatarEditorShoeStyle', 'shoeStyle', 'bota'],
      ['acessorios', 'avatarEditorGlassesStyle', 'glassesStyle', 'redondo'],
      ['capas', 'avatarEditorOuterwear', 'outerwear', 'jaqueta'],
    ];
    for (const [aba, id, campo, valor] of casos) {
      abrirAba(aba);
      mudar(id, valor);
      assert.strictEqual(preview().look[campo], valor, `#${id} atualiza ${campo} no preview`);
    }

    assert.strictEqual(preview().look.beard, true, 'estilo de barba liga a flag beard');
    assert.strictEqual(preview().look.glasses, true, 'estilo de óculos liga a flag glasses');
    assert.strictEqual(d.get('avatarEditorOuterwearColor').disabled, false, 'cor da capa habilita com capa escolhida');
    assert.strictEqual(d.get('avatarEditorTabs').querySelectorAll('.avatar-editor__tab.is-active').length, 1);
  });

  await testar('prévia visual: grades de estilos têm cards e o clique aplica a opção', async () => {
    const env = montar();
    const { UI, dom } = env;
    UI.abrir({ skinId: 'player', skinNome: 'Venti' });

    const grade = dom.byId.get('avatarEditorHairStyleGrid');
    assert.ok(grade, 'grade visual de cabelos existe');
    assert.strictEqual(grade.children.length, OPCOES.hairStyles.length, 'um card por estilo');
    assert.strictEqual(grade.children[0].children[0].tagName, 'CANVAS', 'card tem miniatura em canvas');
    assert.strictEqual(grade.children[1].dataset.value, 'long');
    assert.strictEqual(grade.children[1].getAttribute('aria-pressed'), 'true', 'card do estilo atual fica marcado');

    grade.children[0].click();
    assert.strictEqual(dom.byId.get('avatarEditorHairStyle').value, 'short', 'clique sincroniza o select');
    assert.strictEqual(env.ultimoPreview().look.hairStyle, 'short', 'clique atualiza o preview');
    assert.strictEqual(grade.children[0].getAttribute('aria-pressed'), 'true');
    assert.strictEqual(grade.children[1].getAttribute('aria-pressed'), 'false');

    for (const [id, chave] of [
      ['avatarEditorFaceStyleGrid', 'faceStyle'],
      ['avatarEditorBodyGrid', 'body'],
      ['avatarEditorBeardStyleGrid', 'beardStyle'],
      ['avatarEditorTopStyleGrid', 'topStyle'],
      ['avatarEditorBottomStyleGrid', 'bottomStyle'],
      ['avatarEditorShoeStyleGrid', 'shoeStyle'],
      ['avatarEditorHatGrid', 'hat'],
      ['avatarEditorGlassesStyleGrid', 'glassesStyle'],
      ['avatarEditorOuterwearGrid', 'outerwear'],
    ]) {
      const grid = dom.byId.get(id);
      assert.ok(grid && grid.children.length > 0, `grade ${chave} populada`);
    }
    assert.deepStrictEqual(
      dom.byId.get('avatarEditorBodyGrid').children.map((b) => b.dataset.value),
      ['', 'm', 'f'],
      'grade de corpo/gênero tem padrão, masculino e feminino'
    );
  });

  console.log(ok + ' testes ok');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
