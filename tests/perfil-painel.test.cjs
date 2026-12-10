/* node tests/perfil-painel.test.cjs — UI do Painel de Perfil + Avatar + Logout (assets/js/ui/perfil-painel.js) */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.join(__dirname, '..');
const codigo = fs.readFileSync(path.join(raiz, 'assets/js/ui/perfil-painel.js'), 'utf8');

function criarDom() {
  const byId = new Map();
  class FakeClassList {
    constructor(el) { this.el = el; this.set = new Set(); }
    add(...cls) { for (const c of cls) this.set.add(c); }
    remove(...cls) { for (const c of cls) this.set.delete(c); }
    contains(c) { return this.set.has(c); }
  }
  class FakeEl {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.children = [];
      this.attrs = {};
      this.listeners = new Map();
      this.classList = new FakeClassList(this);
      this.hidden = false;
      this.disabled = false;
      this._text = '';
      this._id = '';
    }
    set id(v) { this._id = v; if (v) byId.set(v, this); }
    get id() { return this._id; }
    set textContent(v) { this._text = String(v == null ? '' : v); }
    get textContent() { return this._text; }
    set className(v) {
      this.classList.set = new Set(String(v || '').split(/\s+/).filter(Boolean));
    }
    get className() { return Array.from(this.classList.set).join(' '); }
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = v; }
    getAttribute(k) { return this.attrs[k] || null; }
    appendChild(ch) { this.children.push(ch); return ch; }
    addEventListener(ev, fn) {
      if (!this.listeners.has(ev)) this.listeners.set(ev, []);
      this.listeners.get(ev).push(fn);
    }
    dispatch(ev, payload = {}) {
      const e = Object.assign({ target: this, preventDefault() {}, stopImmediatePropagation() {} }, payload);
      for (const fn of (this.listeners.get(ev) || [])) fn(e);
    }
    click() { if (!this.disabled) this.dispatch('click'); }
    focus() {}
    set innerHTML(html) {
      // Registra os ids declarados no markup do painel para querySelector('#...')
      this.children = [];
      const re = /id="([^"]+)"/g;
      let m;
      while ((m = re.exec(html))) {
        const sub = new FakeEl(m[1].includes('Canvas') ? 'canvas' : m[1].includes('Btn') || m[1].includes('Fechar') || m[1].includes('Prev') || m[1].includes('Next') || m[1].includes('Dir') || m[1].includes('Salvar') || m[1].includes('Cancelar') || m[1].includes('Confirmar') ? 'button' : 'span');
        sub.id = m[1];
        // Texto simples imediatamente dentro do elemento (ex.: "Editar avatar")
        const abre = html.indexOf('>', m.index + m[0].length);
        const fecha = abre >= 0 ? html.indexOf('<', abre + 1) : -1;
        if (abre >= 0 && fecha > abre) {
          const conteudo = html.slice(abre + 1, fecha).trim();
          if (conteudo && !conteudo.includes('<')) sub.textContent = conteudo;
        }
        this.children.push(sub);
      }
    }
    querySelector(sel) {
      if (sel.startsWith('#')) return byId.get(sel.slice(1)) || null;
      return null;
    }
  }

  const body = new FakeEl('body');
  return {
    byId,
    document: {
      readyState: 'complete',
      body,
      createElement: (tag) => new FakeEl(tag),
    },
  };
}

function montar({ perfil = null, supaUser = null, avatar = true, polo = null } = {}) {
  const dom = criarDom();
  const winListeners = new Map();
  const previews = [];
  const retratos = [];
  const salvos = [];
  const chamadas = { rtSair: 0, avatarReset: 0, perfilSair: 0, abrirCadastro: 0, salvaAgora: [], reinicia: 0, reload: 0, editorAbrir: [] };
  let skinAtual = 'player';
  let keysCleared = false;

  const DL = {
    game: {
      locked: false,
      held: 'item',
      map: { id: 'faculdade' },
      player: { x: 120, y: 240, dir: 'up' },
      keys: { clear() { keysCleared = true; } },
    },
    Save: {
      salvaAgora(estado) { chamadas.salvaAgora.push({ estado, antesDeSair: chamadas.perfilSair }); },
      async reinicia() { chamadas.reinicia++; },
    },
    Perfil: {
      atual: () => perfil,
      async sair() { chamadas.perfilSair++; },
      abrirCadastro() { chamadas.abrirCadastro++; },
    },
    Supa: {
      pronto: Promise.resolve(supaUser ? { user: supaUser, client: { auth: {} } } : null),
    },
    Online: {
      PingCheck: {
        async escolherPolo() { return polo; },
      },
      Realtime: {
        sair() { chamadas.rtSair++; },
      },
    },
  };

  if (avatar) {
    DL.Avatar = {
      lista: () => [{ id: 'player', nome: 'Venti' }, { id: 'marina', nome: 'Marina' }],
      atual: () => skinAtual,
      desenharRetrato: (canvas, id) => retratos.push({ canvas, id }),
      desenharPreview: (canvas, id, dir) => previews.push({ canvas, id, dir }),
      salvar: async (id) => {
        if (id === 'erro') throw new Error('Falha simulada');
        skinAtual = id;
        salvos.push(id);
        return id;
      },
      resetar: () => { chamadas.avatarReset++; skinAtual = 'player'; },
    };
    DL.AvatarEditorUI = {
      abrir(opts) { chamadas.editorAbrir.push(opts); },
      fechar() {},
      get aberto() { return false; },
    };
  }

  const windowObj = {
    DL,
    location: {
      reload() { chamadas.reload++; },
    },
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
  }, { filename: 'perfil-painel.js' });

  return {
    dom, DL, previews, retratos, salvos, chamadas,
    getKeysCleared: () => keysCleared,
    dispararTecla(key) {
      let parado = false;
      const ev = {
        key,
        preventDefault() {},
        stopImmediatePropagation() { parado = true; },
      };
      for (const fn of (winListeners.get('keydown') || [])) fn(ev);
      return parado;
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
  await testar('botao HUD mostra apelido seguro e abrir pausa o jogo', async () => {
    const env = montar({
      perfil: { id: '1', apelido: '<Ana>', nome: 'Ana Silva', tipo: 'aluno' },
      supaUser: { id: '1', email: 'ana@trivento.edu.br', is_anonymous: false },
      polo: { id: 'p1', polo: 'Canaã', url: 'https://canaa.test', ping: 20 },
    });
    const btn = env.dom.byId.get('perfilHudBtn');
    assert.ok(btn);
    assert.strictEqual(btn.children[1].textContent, '<Ana>');
    assert.strictEqual(btn.children[0].tagName, 'CANVAS');
    assert.strictEqual(env.retratos[0].id, 'player');

    env.DL.PerfilPainel.abrir();
    await new Promise((r) => setTimeout(r, 0));

    assert.strictEqual(env.DL.PerfilPainel.aberto, true);
    assert.strictEqual(env.DL.game.locked, true);
    assert.strictEqual(env.getKeysCleared(), true);
    assert.strictEqual(env.dom.byId.get('perfilValApelido').textContent, '<Ana>');
    assert.strictEqual(env.dom.byId.get('perfilValEmail').textContent, 'ana@trivento.edu.br');
    assert.strictEqual(env.dom.byId.get('perfilValStatus').textContent, 'Logado');
    assert.strictEqual(env.dom.byId.get('perfilValPolo').textContent, 'Canaã');
  });

  await testar('seletor de skin gira, alterna e salva via DL.Avatar', async () => {
    const env = montar({ perfil: { id: '1', apelido: 'Beto' } });
    env.DL.PerfilPainel.abrir();
    await new Promise((r) => setTimeout(r, 0));

    assert.strictEqual(env.previews[0].id, 'player');
    assert.strictEqual(env.previews[0].dir, 'down');

    env.dom.byId.get('perfilSkinNext').click();
    env.dom.byId.get('perfilAvatarDir').click();
    assert.strictEqual(env.previews[2].id, 'marina');
    assert.strictEqual(env.previews[2].dir, 'left');

    env.dom.byId.get('perfilSkinSalvar').click();
    await new Promise((r) => setTimeout(r, 0));
    assert.deepStrictEqual(env.salvos, ['marina']);
    assert.strictEqual(env.retratos[env.retratos.length - 1].id, 'marina');
    assert.ok(env.dom.byId.get('perfilPanelMsg').textContent.includes('Marina'));
  });

  await testar('botao Editar avatar fica antes de Salvar, desabilita sem DL.Avatar e abre com a skin atual', async () => {
    const env = montar({ perfil: { id: '1', apelido: 'Dora' } });
    env.DL.PerfilPainel.abrir();
    await new Promise((r) => setTimeout(r, 0));

    const overlay = env.dom.byId.get('perfilPanel');
    const editar = env.dom.byId.get('perfilAvatarEditarBtn');
    const salvar = env.dom.byId.get('perfilSkinSalvar');
    assert.ok(editar, 'botao Editar avatar existe no HTML gerado do painel');
    assert.ok(salvar, 'botao Salvar avatar existe');
    assert.strictEqual(editar.textContent, 'Editar avatar');
    assert.ok(overlay.children.indexOf(editar) >= 0, 'Editar avatar faz parte do HTML do painel');
    assert.ok(overlay.children.indexOf(editar) < overlay.children.indexOf(salvar), 'Editar avatar aparece antes (a esquerda) de Salvar avatar');
    assert.strictEqual(editar.disabled, false);

    env.dom.byId.get('perfilSkinNext').click();
    editar.click();
    assert.strictEqual(env.chamadas.editorAbrir.length, 1);
    const opts = env.chamadas.editorAbrir[0];
    const valores = typeof opts === 'string' ? [opts] : Object.values(opts || {});
    assert.ok(valores.includes('marina'), 'abre o editor com a skin atual do seletor (marina)');

    const semAvatar = montar({ avatar: false });
    semAvatar.DL.PerfilPainel.abrir();
    await new Promise((r) => setTimeout(r, 0));
    assert.strictEqual(semAvatar.dom.byId.get('perfilAvatarEditarBtn').disabled, true);
    semAvatar.dom.byId.get('perfilAvatarEditarBtn').click();
    assert.strictEqual(semAvatar.chamadas.editorAbrir.length, 0, 'sem DL.Avatar nao abre o editor');
  });

  await testar('modo defensivo sem DL.Avatar nao quebra', async () => {
    const env = montar({ avatar: false });
    env.DL.PerfilPainel.abrir();
    await new Promise((r) => setTimeout(r, 0));
    assert.strictEqual(env.dom.byId.get('perfilSkinSalvar').disabled, true);
    assert.strictEqual(env.dom.byId.get('perfilValStatus').textContent, 'Offline');
    assert.strictEqual(env.dom.byId.get('perfilValPolo').textContent, 'global');
  });

  await testar('ESC fecha painel e libera DL.game.locked; logout pede confirmacao e limpa tudo', async () => {
    const env = montar({
      perfil: { id: '1', apelido: 'Caio' },
      supaUser: { id: '1', is_anonymous: true },
    });
    env.DL.PerfilPainel.abrir();
    assert.strictEqual(env.dispararTecla('Escape'), true);
    assert.strictEqual(env.DL.PerfilPainel.aberto, false);
    assert.strictEqual(env.DL.game.locked, false);

    env.DL.PerfilPainel.abrir();
    env.dom.byId.get('perfilSairBtn').click();
    assert.strictEqual(env.dom.byId.get('perfilSairConfirm').hidden, false);

    env.dom.byId.get('perfilSairConfirmar').click();
    await new Promise((r) => setTimeout(r, 0));
    assert.strictEqual(env.chamadas.rtSair, 1);
    assert.strictEqual(env.chamadas.avatarReset, 1);
    assert.strictEqual(env.chamadas.perfilSair, 1);
    assert.strictEqual(env.chamadas.abrirCadastro, 1);
    assert.strictEqual(env.chamadas.salvaAgora.length, 1);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(env.chamadas.salvaAgora[0])), {
      estado: { mapa: 'faculdade', x: 120, y: 240, direcao: 'up' },
      antesDeSair: 0,
    });
    assert.strictEqual(env.DL.game.held, null);
    assert.strictEqual(env.DL.PerfilPainel.aberto, false);
  });

  await testar('botao Reassistir Cutscene / Reiniciar Posicao chama DL.Save.reinicia e recarrega', async () => {
    const env = montar({ perfil: { id: '1', apelido: 'Caio' } });
    env.DL.PerfilPainel.abrir();
    const btn = env.dom.byId.get('perfilReiniciarBtn');
    assert.ok(btn);
    btn.click();
    await new Promise((r) => setTimeout(r, 0));
    assert.strictEqual(env.chamadas.reinicia, 1);
    assert.strictEqual(env.chamadas.reload, 1);
  });

  console.log(ok + ' testes ok');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
