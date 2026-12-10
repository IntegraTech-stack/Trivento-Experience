/* Trivento Experience — Modal de edição detalhada de avatar (DL.AvatarEditorUI).
   Depende (opcionalmente, de forma defensiva): DL.AvatarEditor, DL.Avatar, DL.makeSheet. */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  const DIRS = ['down', 'left', 'right', 'up'];

  const OPCOES_FALLBACK = {
    skins: ['#f5d3b8', '#f2c8a0', '#e0ac7e', '#c98e66', '#8d5a3b', '#5c3824'],
    hairStyles: [
      { id: 'short', nome: 'Curto' },
      { id: 'long', nome: 'Longo' },
      { id: 'bob', nome: 'Chanel' },
      { id: 'bun', nome: 'Coque' },
      { id: 'ponytail', nome: 'Rabo de cavalo' },
      { id: 'curly', nome: 'Cacheado' },
      { id: 'afro', nome: 'Afro' },
      { id: 'buzz', nome: 'Raspado' },
      { id: 'careca', nome: 'Careca' },
    ],
    hairColors: ['#0f0b0a', '#1a1210', '#2a1c16', '#3a2a1f', '#6b4226', '#b8562c', '#e6be6a', '#d8dde6', '#7c3aed', '#e75480'],
    shirtColors: ['#2f3a4d', '#3b4250', '#a0c3ec', '#c4b5fd', '#e75480', '#2f8a78', '#f4ae43', '#ff7a17', '#eceff3', '#1f2430'],
    pantsColors: ['#1b1f27', '#1f2430', '#232a36', '#2a3140', '#2b2f3a', '#4a3728', '#3d5a80', '#111318'],
    shoesColors: ['#16181d', '#2b2f38', '#4a3728', '#eceff3', '#c4b5fd', '#ffc285', '#ff7a17'],
    hats: [
      { id: '', nome: 'Nenhum' },
      { id: 'cap', nome: 'Boné' },
      { id: 'beanie', nome: 'Gorro' },
      { id: 'headscarf', nome: 'Lenço' },
    ],
    bodies: [
      { id: '', nome: 'Padrão' },
      { id: 'm', nome: 'Masculino' },
      { id: 'f', nome: 'Feminino' },
    ],
  };

  let modal = null;
  let el = {};
  let aberto = false;
  let salvando = false;
  let dirIdx = 0;
  let skinId = 'player';
  let skinNome = '';
  let baseLook = {};
  let draft = {};
  let onSaveCb = null;
  let onResetCb = null;
  let focoAnterior = null;

  function obterOpcoes() {
    const ext = (DL.AvatarEditor && DL.AvatarEditor.OPCOES) || {};
    return {
      skins: ext.skins || ext.pele || OPCOES_FALLBACK.skins,
      hairStyles: ext.hairStyles || ext.cabelos || OPCOES_FALLBACK.hairStyles,
      hairColors: ext.hairColors || ext.coresCabelo || OPCOES_FALLBACK.hairColors,
      shirtColors: ext.shirtColors || ext.coresCamisa || OPCOES_FALLBACK.shirtColors,
      pantsColors: ext.pantsColors || ext.coresCalca || OPCOES_FALLBACK.pantsColors,
      shoesColors: ext.shoesColors || ext.coresSapato || OPCOES_FALLBACK.shoesColors,
      hats: ext.hats || ext.chapeus || OPCOES_FALLBACK.hats,
      bodies: ext.bodies || ext.corpos || OPCOES_FALLBACK.bodies,
    };
  }

  function normalizarCorHex(cor, fallback) {
    if (typeof cor === 'string' && /^#[0-9a-f]{6}$/i.test(cor.trim())) {
      return cor.trim().toLowerCase();
    }
    return fallback || '#000000';
  }

  function normalizarItemOpcao(item) {
    if (typeof item === 'string') return { id: item, nome: item };
    const id = item && (item.id != null ? item.id : item.valor != null ? item.valor : item.value);
    const nome = item && (item.nome || item.label || id);
    return { id: id == null ? '' : String(id), nome: nome == null ? '' : String(nome) };
  }

  function normalizarCorOpcao(item) {
    if (typeof item === 'string') return { cor: item, nome: item };
    const cor = item && (item.cor || item.hex || item.valor || item.id || '#000000');
    const nome = item && (item.nome || item.label || cor);
    return { cor: String(cor), nome: String(nome) };
  }

  function clonarLook(look) {
    return Object.assign(
      {
        skin: '#f5d3b8',
        hairStyle: 'short',
        hair: '#2a1c16',
        shirt: '#2f3a4d',
        pants: '#1b1f27',
        shoes: '#2b2f38',
        hat: '',
        capColor: '#3b4250',
        body: '',
        glasses: false,
        beard: false,
        earrings: false,
        headset: false,
        gordinho: false,
      },
      look || {}
    );
  }

  function desenharPreview() {
    if (!el.canvas) return;
    const dir = DIRS[dirIdx] || 'down';
    if (DL.AvatarEditor && typeof DL.AvatarEditor.desenharPreview === 'function') {
      DL.AvatarEditor.desenharPreview(el.canvas, draft, dir);
      return;
    }
    if (typeof DL.makeSheet !== 'function' || typeof el.canvas.getContext !== 'function') return;
    const g = el.canvas.getContext('2d');
    if (!g) return;
    const sheet = DL.makeSheet(draft);
    const frame = sheet && sheet[dir] && sheet[dir].idle;
    if (!frame) return;
    const w = el.canvas.width;
    const h = el.canvas.height;
    const escala = Math.min(w / frame.width, h / frame.height);
    if (!(escala > 0)) return;
    const s = escala >= 1 ? Math.floor(escala) : escala;
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, h);
    g.imageSmoothingEnabled = false;
    g.drawImage(
      frame,
      Math.floor((w - frame.width * s) / 2),
      Math.floor((h - frame.height * s) / 2),
      frame.width * s,
      frame.height * s
    );
    g.restore();
  }

  function preencherSelect(select, itens) {
    if (!select) return;
    select.innerHTML = '';
    for (const raw of itens) {
      const { id, nome } = normalizarItemOpcao(raw);
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = nome;
      select.appendChild(opt);
    }
  }

  function preencherSwatches(container, cores, campo, inputColor) {
    if (!container) return;
    container.innerHTML = '';
    for (const raw of cores) {
      const { cor, nome } = normalizarCorOpcao(raw);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'avatar-editor__swatch';
      btn.dataset.campo = campo;
      btn.dataset.cor = cor.toLowerCase();
      btn.style.backgroundColor = cor;
      btn.setAttribute('aria-label', `${campo}: ${nome}`);
      btn.setAttribute('aria-pressed', 'false');
      btn.addEventListener('click', () => {
        draft[campo] = cor;
        if (inputColor) inputColor.value = normalizarCorHex(cor, inputColor.value);
        atualizarSwatchesAtivos(container, cor);
        desenharPreview();
      });
      container.appendChild(btn);
    }
  }

  function atualizarSwatchesAtivos(container, corAtual) {
    if (!container) return;
    const alvo = String(corAtual || '').toLowerCase();
    const botoes = container.querySelectorAll ? container.querySelectorAll('.avatar-editor__swatch') : [];
    for (const btn of botoes) {
      const ativo = btn.dataset.cor === alvo;
      btn.classList.toggle('is-active', ativo);
      btn.setAttribute('aria-pressed', ativo ? 'true' : 'false');
    }
  }

  function popularOpcoes() {
    const ops = obterOpcoes();
    preencherSwatches(el.skinSwatches, ops.skins, 'skin', null);
    preencherSelect(el.hairStyle, ops.hairStyles);
    preencherSwatches(el.hairSwatches, ops.hairColors, 'hair', el.hairColor);
    preencherSwatches(el.shirtSwatches, ops.shirtColors, 'shirt', el.shirtColor);
    preencherSwatches(el.pantsSwatches, ops.pantsColors, 'pants', el.pantsColor);
    preencherSwatches(el.shoesSwatches, ops.shoesColors, 'shoes', el.shoesColor);
    preencherSelect(el.hat, ops.hats);
    preencherSelect(el.body, ops.bodies);
  }

  function sincronizarControles() {
    if (el.skinNome) el.skinNome.textContent = skinNome || skinId;
    if (el.hairStyle) el.hairStyle.value = draft.hairStyle || 'short';
    if (el.hairColor) el.hairColor.value = normalizarCorHex(draft.hair, '#2a1c16');
    if (el.shirtColor) el.shirtColor.value = normalizarCorHex(draft.shirt, '#2f3a4d');
    if (el.pantsColor) el.pantsColor.value = normalizarCorHex(draft.pants, '#1b1f27');
    if (el.shoesColor) el.shoesColor.value = normalizarCorHex(draft.shoes, '#2b2f38');
    if (el.hat) el.hat.value = draft.hat || '';
    if (el.hatColor) {
      el.hatColor.value = normalizarCorHex(draft.capColor || draft.cap, '#3b4250');
      el.hatColor.disabled = !draft.hat;
    }
    if (el.body) el.body.value = draft.body || '';
    if (el.glasses) el.glasses.checked = !!draft.glasses;
    if (el.beard) el.beard.checked = !!draft.beard;
    if (el.earrings) el.earrings.checked = !!draft.earrings;
    if (el.headset) el.headset.checked = !!draft.headset;
    if (el.gordinho) el.gordinho.checked = !!draft.gordinho;

    atualizarSwatchesAtivos(el.skinSwatches, draft.skin);
    atualizarSwatchesAtivos(el.hairSwatches, draft.hair);
    atualizarSwatchesAtivos(el.shirtSwatches, draft.shirt);
    atualizarSwatchesAtivos(el.pantsSwatches, draft.pants);
    atualizarSwatchesAtivos(el.shoesSwatches, draft.shoes);
  }

  function vincularCor(input, campo, swatches) {
    if (!input) return;
    input.addEventListener('input', () => {
      draft[campo] = input.value;
      if (swatches) atualizarSwatchesAtivos(swatches, input.value);
      desenharPreview();
    });
  }

  function vincularToggle(input, campo) {
    if (!input) return;
    input.addEventListener('change', () => {
      draft[campo] = !!input.checked;
      desenharPreview();
    });
  }

  async function salvar() {
    if (salvando) return;
    salvando = true;
    if (el.salvarBtn) el.salvarBtn.disabled = true;
    try {
      const lookFinal = Object.assign({}, draft);
      if (DL.AvatarEditor && typeof DL.AvatarEditor.salvar === 'function') {
        await DL.AvatarEditor.salvar(skinId, lookFinal);
      }
      if (
        DL.Avatar &&
        typeof DL.Avatar.atual === 'function' &&
        DL.Avatar.atual() !== skinId &&
        typeof DL.Avatar.salvar === 'function'
      ) {
        await DL.Avatar.salvar(skinId);
      }
      if (typeof onSaveCb === 'function') onSaveCb(lookFinal);
      fechar();
    } catch (e) {
      console.warn('[AvatarEditorUI] erro ao salvar:', e && e.message ? e.message : e);
    } finally {
      salvando = false;
      if (el.salvarBtn) el.salvarBtn.disabled = false;
    }
  }

  async function restaurarPadrao() {
    try {
      if (DL.AvatarEditor && typeof DL.AvatarEditor.limpar === 'function') {
        await DL.AvatarEditor.limpar(skinId);
      } else if (DL.AvatarEditor && typeof DL.AvatarEditor.resetar === 'function') {
        await DL.AvatarEditor.resetar(skinId);
      }
      draft = clonarLook(baseLook);
      sincronizarControles();
      desenharPreview();
      if (typeof onResetCb === 'function') onResetCb();
    } catch (e) {
      console.warn('[AvatarEditorUI] erro ao restaurar:', e && e.message ? e.message : e);
    }
  }

  function construirDom() {
    if (modal) return;
    modal = document.createElement('div');
    modal.id = 'avatarEditorModal';
    modal.className = 'avatar-editor';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'avatarEditorTitulo');
    modal.hidden = true;
    modal.innerHTML =
      '<div class="avatar-editor__box">' +
        '<header class="avatar-editor__head">' +
          '<h2 id="avatarEditorTitulo" class="avatar-editor__title">Editar Avatar</h2>' +
          '<button id="avatarEditorFecharBtn" class="avatar-editor__close" type="button" aria-label="Fechar editor">×</button>' +
        '</header>' +
        '<div class="avatar-editor__body">' +
          '<div class="avatar-editor__preview-col">' +
            '<div class="avatar-editor__canvas-wrap">' +
              '<canvas id="avatarEditorCanvas" class="avatar-editor__canvas" width="96" height="96"></canvas>' +
              '<button id="avatarEditorDirBtn" class="avatar-editor__dir" type="button" aria-label="Girar personagem">↻</button>' +
            '</div>' +
            '<span id="avatarEditorSkinNome" class="avatar-editor__skin-name"></span>' +
          '</div>' +
          '<div class="avatar-editor__controls">' +
            '<section class="avatar-editor__group">' +
              '<span class="avatar-editor__label">Pele</span>' +
              '<div id="avatarEditorSkinSwatches" class="avatar-editor__swatches"></div>' +
            '</section>' +
            '<section class="avatar-editor__group">' +
              '<label class="avatar-editor__label" for="avatarEditorHairStyle">Cabelo</label>' +
              '<select id="avatarEditorHairStyle" class="avatar-editor__select"></select>' +
              '<div class="avatar-editor__color-row">' +
                '<div id="avatarEditorHairSwatches" class="avatar-editor__swatches"></div>' +
                '<input id="avatarEditorHairColor" class="avatar-editor__color" type="color" aria-label="Cor do cabelo">' +
              '</div>' +
            '</section>' +
            '<section class="avatar-editor__group">' +
              '<span class="avatar-editor__label">Roupas</span>' +
              '<div class="avatar-editor__sub">' +
                '<label class="avatar-editor__sublabel" for="avatarEditorShirtColor">Camisa</label>' +
                '<div class="avatar-editor__color-row">' +
                  '<div id="avatarEditorShirtSwatches" class="avatar-editor__swatches"></div>' +
                  '<input id="avatarEditorShirtColor" class="avatar-editor__color" type="color" aria-label="Cor da camisa">' +
                '</div>' +
              '</div>' +
              '<div class="avatar-editor__sub">' +
                '<label class="avatar-editor__sublabel" for="avatarEditorPantsColor">Calça</label>' +
                '<div class="avatar-editor__color-row">' +
                  '<div id="avatarEditorPantsSwatches" class="avatar-editor__swatches"></div>' +
                  '<input id="avatarEditorPantsColor" class="avatar-editor__color" type="color" aria-label="Cor da calça">' +
                '</div>' +
              '</div>' +
              '<div class="avatar-editor__sub">' +
                '<label class="avatar-editor__sublabel" for="avatarEditorShoesColor">Sapato</label>' +
                '<div class="avatar-editor__color-row">' +
                  '<div id="avatarEditorShoesSwatches" class="avatar-editor__swatches"></div>' +
                  '<input id="avatarEditorShoesColor" class="avatar-editor__color" type="color" aria-label="Cor do sapato">' +
                '</div>' +
              '</div>' +
            '</section>' +
            '<section class="avatar-editor__group">' +
              '<span class="avatar-editor__label">Acessórios</span>' +
              '<div class="avatar-editor__sub">' +
                '<label class="avatar-editor__sublabel" for="avatarEditorHat">Chapéu / Touca</label>' +
                '<div class="avatar-editor__color-row">' +
                  '<select id="avatarEditorHat" class="avatar-editor__select"></select>' +
                  '<input id="avatarEditorHatColor" class="avatar-editor__color" type="color" aria-label="Cor do chapéu">' +
                '</div>' +
              '</div>' +
              '<div class="avatar-editor__sub">' +
                '<label class="avatar-editor__sublabel" for="avatarEditorBody">Traço facial</label>' +
                '<select id="avatarEditorBody" class="avatar-editor__select"></select>' +
              '</div>' +
              '<div class="avatar-editor__toggles">' +
                '<label class="avatar-editor__toggle"><input id="avatarEditorGlasses" type="checkbox"> Óculos</label>' +
                '<label class="avatar-editor__toggle"><input id="avatarEditorBeard" type="checkbox"> Barba</label>' +
                '<label class="avatar-editor__toggle"><input id="avatarEditorEarrings" type="checkbox"> Brincos</label>' +
                '<label class="avatar-editor__toggle"><input id="avatarEditorHeadset" type="checkbox"> Headset</label>' +
                '<label class="avatar-editor__toggle"><input id="avatarEditorGordinho" type="checkbox"> Corpo largo</label>' +
              '</div>' +
            '</section>' +
          '</div>' +
        '</div>' +
        '<footer class="avatar-editor__foot">' +
          '<button id="avatarEditorResetBtn" class="btn btn--ghost" type="button">Restaurar padrão</button>' +
          '<div class="avatar-editor__foot-actions">' +
            '<button id="avatarEditorCancelarBtn" class="btn btn--ghost" type="button">Cancelar</button>' +
            '<button id="avatarEditorSalvarBtn" class="btn" type="button">Aplicar e salvar</button>' +
          '</div>' +
        '</footer>' +
      '</div>';
    document.body.appendChild(modal);

    el = {
      fecharBtn: modal.querySelector('#avatarEditorFecharBtn'),
      canvas: modal.querySelector('#avatarEditorCanvas'),
      dirBtn: modal.querySelector('#avatarEditorDirBtn'),
      skinNome: modal.querySelector('#avatarEditorSkinNome'),
      skinSwatches: modal.querySelector('#avatarEditorSkinSwatches'),
      hairStyle: modal.querySelector('#avatarEditorHairStyle'),
      hairSwatches: modal.querySelector('#avatarEditorHairSwatches'),
      hairColor: modal.querySelector('#avatarEditorHairColor'),
      shirtSwatches: modal.querySelector('#avatarEditorShirtSwatches'),
      shirtColor: modal.querySelector('#avatarEditorShirtColor'),
      pantsSwatches: modal.querySelector('#avatarEditorPantsSwatches'),
      pantsColor: modal.querySelector('#avatarEditorPantsColor'),
      shoesSwatches: modal.querySelector('#avatarEditorShoesSwatches'),
      shoesColor: modal.querySelector('#avatarEditorShoesColor'),
      hat: modal.querySelector('#avatarEditorHat'),
      hatColor: modal.querySelector('#avatarEditorHatColor'),
      body: modal.querySelector('#avatarEditorBody'),
      glasses: modal.querySelector('#avatarEditorGlasses'),
      beard: modal.querySelector('#avatarEditorBeard'),
      earrings: modal.querySelector('#avatarEditorEarrings'),
      headset: modal.querySelector('#avatarEditorHeadset'),
      gordinho: modal.querySelector('#avatarEditorGordinho'),
      resetBtn: modal.querySelector('#avatarEditorResetBtn'),
      cancelarBtn: modal.querySelector('#avatarEditorCancelarBtn'),
      salvarBtn: modal.querySelector('#avatarEditorSalvarBtn'),
    };

    el.fecharBtn.addEventListener('click', fechar);
    el.cancelarBtn.addEventListener('click', fechar);
    modal.addEventListener('click', (ev) => {
      if (ev.target === modal) fechar();
    });
    el.dirBtn.addEventListener('click', () => {
      dirIdx = (dirIdx + 1) % DIRS.length;
      desenharPreview();
    });

    el.hairStyle.addEventListener('change', () => {
      draft.hairStyle = el.hairStyle.value;
      desenharPreview();
    });
    el.hat.addEventListener('change', () => {
      draft.hat = el.hat.value;
      if (el.hatColor) el.hatColor.disabled = !draft.hat;
      desenharPreview();
    });
    el.body.addEventListener('change', () => {
      draft.body = el.body.value;
      desenharPreview();
    });

    vincularCor(el.hairColor, 'hair', el.hairSwatches);
    vincularCor(el.shirtColor, 'shirt', el.shirtSwatches);
    vincularCor(el.pantsColor, 'pants', el.pantsSwatches);
    vincularCor(el.shoesColor, 'shoes', el.shoesSwatches);
    vincularCor(el.hatColor, 'capColor', null);

    vincularToggle(el.glasses, 'glasses');
    vincularToggle(el.beard, 'beard');
    vincularToggle(el.earrings, 'earrings');
    vincularToggle(el.headset, 'headset');
    vincularToggle(el.gordinho, 'gordinho');

    el.resetBtn.addEventListener('click', restaurarPadrao);
    el.salvarBtn.addEventListener('click', salvar);
  }

  function aoTeclar(ev) {
    if (!aberto) return;
    ev.stopImmediatePropagation();
    if (ev.key === 'Escape') {
      ev.preventDefault();
      fechar();
    }
  }

  function abrir(opts) {
    const o = opts || {};
    construirDom();
    focoAnterior = document.activeElement || null;
    skinId = o.skinId || (DL.Avatar && typeof DL.Avatar.atual === 'function' ? DL.Avatar.atual() : 'player');
    skinNome = o.skinNome || skinId;
    baseLook = o.baseLook || (DL.Avatar && typeof DL.Avatar.look === 'function' ? DL.Avatar.look(skinId) : null) || {};
    onSaveCb = typeof o.onSave === 'function' ? o.onSave : null;
    onResetCb = typeof o.onReset === 'function' ? o.onReset : null;

    const customLook =
      DL.AvatarEditor && typeof DL.AvatarEditor.obterLook === 'function'
        ? DL.AvatarEditor.obterLook(skinId, baseLook)
        : baseLook;
    draft = clonarLook(customLook);
    dirIdx = 0;

    popularOpcoes();
    sincronizarControles();
    desenharPreview();

    aberto = true;
    modal.hidden = false;
    modal.classList.add('is-open');
    if (el.fecharBtn && typeof el.fecharBtn.focus === 'function') el.fecharBtn.focus();
  }

  function fechar() {
    if (!aberto || !modal) return;
    aberto = false;
    modal.classList.remove('is-open');
    modal.hidden = true;
    if (focoAnterior && typeof focoAnterior.focus === 'function') {
      try {
        focoAnterior.focus();
      } catch (_) {}
    }
    focoAnterior = null;
  }

  window.addEventListener('keydown', aoTeclar, true);

  DL.AvatarEditorUI = {
    abrir,
    fechar,
    get aberto() {
      return aberto;
    },
  };
})();
