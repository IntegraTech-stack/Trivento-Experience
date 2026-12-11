/* Trivento Experience — Modal de edição detalhada de avatar com 9 abas (DL.AvatarEditorUI).
   Depende (opcionalmente, de forma defensiva): DL.AvatarEditor, DL.Avatar, DL.makeSheet,
   DL.AVATAR_LOOKS. */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  const DIRS = ['down', 'left', 'right', 'up'];

  const ABAS = [
    { id: 'looks', nome: 'Looks prontos', panelId: 'avatarEditorPanelLooks' },
    { id: 'rostos', nome: 'Rosto e corpo', panelId: 'avatarEditorPanelRostos' },
    { id: 'cabelos', nome: 'Cabelos', panelId: 'avatarEditorPanelCabelos' },
    { id: 'barbas', nome: 'Barbas', panelId: 'avatarEditorPanelBarbas' },
    { id: 'superiores', nome: 'Superiores', panelId: 'avatarEditorPanelSuperiores' },
    { id: 'inferiores', nome: 'Inferiores', panelId: 'avatarEditorPanelInferiores' },
    { id: 'calcados', nome: 'Calçados', panelId: 'avatarEditorPanelCalcados' },
    { id: 'acessorios', nome: 'Acessórios', panelId: 'avatarEditorPanelAcessorios' },
    { id: 'capas', nome: 'Capas e Jaquetas', panelId: 'avatarEditorPanelCapas' },
  ];

  // Grades visuais: cada select de estilo ganha uma grade de miniaturas.
  const GRADES_ESTILO = [
    { campo: 'faceStyle', foco: 'cabeca' },
    { campo: 'body', foco: 'corpo' },
    { campo: 'hairStyle', foco: 'cabeca' },
    { campo: 'beardStyle', foco: 'cabeca' },
    { campo: 'topStyle', foco: 'torso' },
    { campo: 'bottomStyle', foco: 'pernas' },
    { campo: 'shoeStyle', foco: 'pes' },
    { campo: 'hat', foco: 'cabeca' },
    { campo: 'glassesStyle', foco: 'cabeca' },
    { campo: 'outerwear', foco: 'torso' },
  ];

  const ABA_DA_GRADE = {
    faceStyle: 'rostos',
    body: 'rostos',
    hairStyle: 'cabelos',
    beardStyle: 'barbas',
    topStyle: 'superiores',
    bottomStyle: 'inferiores',
    shoeStyle: 'calcados',
    hat: 'acessorios',
    glassesStyle: 'acessorios',
    outerwear: 'capas',
  };

  // Recorte do quadro do personagem (22x31) usado nas miniaturas.
  const MINIATURAS = {
    cabeca: { sx: 0, sy: 0, sw: 22, sh: 20, escala: 3 },
    torso: { sx: 0, sy: 12, sw: 22, sh: 15, escala: 3 },
    pernas: { sx: 0, sy: 20, sw: 22, sh: 11, escala: 3 },
    pes: { sx: 0, sy: 25, sw: 22, sh: 6, escala: 3 },
    corpo: { sx: 0, sy: 0, sw: 22, sh: 31, escala: 3 },
  };

  const OPCOES_FALLBACK = {
    skins: ['#f5d3b8', '#f2c8a0', '#e0ac7e', '#c98e66', '#a56943', '#8d5a3b', '#5c3824'],
    faceStyles: [
      { id: 'padrao', nome: 'Padrão' },
      { id: 'sereno', nome: 'Sereno' },
      { id: 'determinado', nome: 'Determinado' },
      { id: 'alegre', nome: 'Alegre' },
      { id: 'desconfiado', nome: 'Desconfiado' },
    ],
    eyeColors: ['#121218', '#3a2a1f', '#2e5d88', '#2f7a53', '#6b4226', '#7c3aed'],
    bodies: [
      { id: '', nome: 'Padrão' },
      { id: 'm', nome: 'Masculino' },
      { id: 'f', nome: 'Feminino' },
    ],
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
      { id: 'spiky', nome: 'Espetado' },
      { id: 'sidepart', nome: 'Dividido de lado' },
      { id: 'undercut', nome: 'Undercut' },
      { id: 'wavy', nome: 'Ondulado' },
      { id: 'twintails', nome: 'Maria-chiquinha' },
      { id: 'mohawk', nome: 'Moicano' },
    ],
    hairColors: ['#0f0b0a', '#1a1210', '#2a1c16', '#3a2a1f', '#6b4226', '#b8562c', '#d6a15d', '#eceff3', '#7c3aed', '#e75480'],
    hairAccents: ['#eceff3', '#ffd166', '#e75480', '#7c3aed', '#a0c3ec', '#ff7a17', '#2f8a78'],
    beardStyles: [
      { id: '', nome: 'Sem barba' },
      { id: 'rala', nome: 'Barba rala' },
      { id: 'bigode', nome: 'Bigode' },
      { id: 'cavanhaque', nome: 'Cavanhaque' },
      { id: 'media', nome: 'Barba média' },
      { id: 'cheia', nome: 'Barba cheia' },
    ],
    beardColors: ['#0f0b0a', '#1a1210', '#2a1c16', '#3a2a1f', '#6b4226', '#b8562c', '#eceff3'],
    topStyles: [
      { id: 'camiseta', nome: 'Camiseta' },
      { id: 'gola_v', nome: 'Gola V' },
      { id: 'listrada', nome: 'Listrada' },
      { id: 'polo', nome: 'Polo' },
      { id: 'xadrez', nome: 'Xadrez' },
      { id: 'moletom', nome: 'Moletom' },
      { id: 'regata', nome: 'Regata' },
      { id: 'social', nome: 'Social' },
      { id: 'manga_longa', nome: 'Manga longa' },
      { id: 'raglan', nome: 'Raglan' },
      { id: 'estampa', nome: 'Estampa' },
      { id: 'floral', nome: 'Floral' },
      { id: 'cropped', nome: 'Cropped' },
      { id: 'henley', nome: 'Henley' },
    ],
    shirtColors: ['#2f3a4d', '#3b4250', '#a0c3ec', '#c4b5fd', '#e75480', '#2f8a78', '#f4ae43', '#ff7a17', '#eceff3', '#1f2430'],
    shirtAccents: ['#eceff3', '#ffd166', '#1b1f27', '#e75480', '#a0c3ec', '#ff7a17'],
    bottomStyles: [
      { id: 'calca', nome: 'Calça reta' },
      { id: 'cargo', nome: 'Cargo' },
      { id: 'bermuda', nome: 'Bermuda' },
      { id: 'saia', nome: 'Saia' },
      { id: 'jogger', nome: 'Jogger' },
      { id: 'rasgada', nome: 'Jeans rasgada' },
      { id: 'saia_jeans', nome: 'Saia jeans' },
      { id: 'vestido', nome: 'Vestido' },
      { id: 'shorts', nome: 'Shorts' },
    ],
    pantsColors: ['#1b1f27', '#1f2430', '#232a36', '#2a3140', '#2b2f3a', '#4a3728', '#3d5a80', '#5a6170'],
    shoeStyles: [
      { id: 'tenis', nome: 'Tênis' },
      { id: 'cano_alto', nome: 'Cano alto' },
      { id: 'bota', nome: 'Bota' },
      { id: 'social', nome: 'Social' },
      { id: 'esportivo', nome: 'Esportivo' },
    ],
    shoesColors: ['#16181d', '#2b2f38', '#4a3728', '#eceff3', '#c4b5fd', '#ffc285', '#ff7a17'],
    shoeAccents: ['#eceff3', '#ffd166', '#ff7a17', '#a0c3ec', '#e75480', '#16181d'],
    hats: [
      { id: '', nome: 'Nenhum' },
      { id: 'cap', nome: 'Boné' },
      { id: 'beanie', nome: 'Gorro' },
      { id: 'headscarf', nome: 'Lenço' },
      { id: 'bucket', nome: 'Bucket' },
      { id: 'boina', nome: 'Boina' },
      { id: 'bandana', nome: 'Bandana' },
    ],
    glassesStyles: [
      { id: '', nome: 'Sem óculos' },
      { id: 'quadrado', nome: 'Quadrado' },
      { id: 'escuro', nome: 'Escuro' },
      { id: 'redondo', nome: 'Redondo' },
    ],
    outerwears: [
      { id: '', nome: 'Nenhuma' },
      { id: 'jaqueta', nome: 'Jaqueta' },
      { id: 'colete', nome: 'Colete' },
      { id: 'sobretudo', nome: 'Sobretudo' },
      { id: 'jaleco', nome: 'Jaleco' },
      { id: 'capa', nome: 'Capa' },
      { id: 'blazer', nome: 'Blazer' },
      { id: 'moletom_capuz', nome: 'Moletom com capuz' },
      { id: 'college', nome: 'College' },
      { id: 'jeans', nome: 'Jeans' },
      { id: 'puffer', nome: 'Puffer' },
      { id: 'trench', nome: 'Trench' },
      { id: 'militar', nome: 'Militar' },
      { id: 'tech', nome: 'Tech' },
      { id: 'esportiva', nome: 'Esportiva' },
    ],
    outerwearColors: ['#1f2430', '#3b4250', '#6b2d3b', '#2f5d46', '#4a3728', '#eceff3', '#7c3aed'],
  };

  // Nomes em PT dos IDs novos do contrato de roupas (avatar-editor.js guarda só os IDs).
  const NOMES_PT = {
    topStyle: {
      manga_longa: 'Manga longa',
      raglan: 'Raglan',
      estampa: 'Estampa',
      floral: 'Floral',
      cropped: 'Cropped',
      henley: 'Henley',
    },
    outerwear: {
      moletom_capuz: 'Moletom com capuz',
      college: 'College',
      jeans: 'Jeans',
      puffer: 'Puffer',
      trench: 'Trench',
      militar: 'Militar',
      tech: 'Tech',
      esportiva: 'Esportiva',
    },
    bottomStyle: {
      saia_jeans: 'Saia jeans',
      vestido: 'Vestido',
      shorts: 'Shorts',
    },
  };

  const LOOKS_FILTROS = [
    { id: 'todos', nome: 'Todos' },
    { id: 'masc', nome: 'Masculino' },
    { id: 'fem', nome: 'Feminino' },
    { id: 'livre', nome: 'Livre' },
  ];

  let modal = null;
  let el = {};
  let tabBtns = {};
  let tabPanels = {};
  let abaAtiva = 'rostos';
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
  let miniaturasPendentes = false;
  let looksFiltro = 'todos';
  let presetAtivoId = '';

  function comNomesPt(itens, mapa) {
    return (itens || []).map((raw) => {
      const item = normalizarItemOpcao(raw);
      return mapa && mapa[item.id] ? { id: item.id, nome: mapa[item.id] } : item;
    });
  }

  function obterOpcoes() {
    const ext = (DL.AvatarEditor && DL.AvatarEditor.OPCOES) || {};
    return {
      skins: ext.skins || ext.peles || OPCOES_FALLBACK.skins,
      faceStyles: ext.faceStyles || ext.rostos || OPCOES_FALLBACK.faceStyles,
      eyeColors: ext.eyeColors || ext.coresOlho || ext.coresOlhos || OPCOES_FALLBACK.eyeColors,
      bodies: ext.bodies || ext.corpos || OPCOES_FALLBACK.bodies,
      hairStyles: ext.hairStyles || ext.cabelos || OPCOES_FALLBACK.hairStyles,
      hairColors: ext.hairColors || ext.coresCabelo || OPCOES_FALLBACK.hairColors,
      hairAccents: ext.hairAccents || ext.coresMecha || ext.hairColors || ext.coresCabelo || OPCOES_FALLBACK.hairAccents,
      beardStyles: ext.beardStyles || ext.barbas || OPCOES_FALLBACK.beardStyles,
      beardColors: ext.beardColors || ext.coresBarba || ext.hairColors || ext.coresCabelo || OPCOES_FALLBACK.beardColors,
      topStyles: comNomesPt(ext.topStyles || ext.roupasSuperiores || ext.superiores || OPCOES_FALLBACK.topStyles, NOMES_PT.topStyle),
      shirtColors: ext.shirtColors || ext.coresRoupa || ext.coresCamisa || OPCOES_FALLBACK.shirtColors,
      shirtAccents: ext.shirtAccents || ext.coresDetalheCamisa || ext.shirtColors || ext.coresRoupa || OPCOES_FALLBACK.shirtAccents,
      bottomStyles: comNomesPt(ext.bottomStyles || ext.roupasInferiores || ext.inferiores || OPCOES_FALLBACK.bottomStyles, NOMES_PT.bottomStyle),
      pantsColors: ext.pantsColors || ext.coresCalca || OPCOES_FALLBACK.pantsColors,
      shoeStyles: ext.shoeStyles || ext.calcados || OPCOES_FALLBACK.shoeStyles,
      shoesColors: ext.shoesColors || ext.coresSapato || OPCOES_FALLBACK.shoesColors,
      shoeAccents: ext.shoeAccents || ext.coresDetalheSapato || ext.shoesColors || ext.coresSapato || OPCOES_FALLBACK.shoeAccents,
      hats: ext.hats || ext.chapeus || OPCOES_FALLBACK.hats,
      glassesStyles: ext.glassesStyles || ext.oculos || OPCOES_FALLBACK.glassesStyles,
      outerwears: comNomesPt(ext.outerwears || ext.capas || ext.jaquetas || OPCOES_FALLBACK.outerwears, NOMES_PT.outerwear),
      outerwearColors: ext.outerwearColors || ext.coresCapa || ext.coresJaqueta || OPCOES_FALLBACK.outerwearColors,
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
    return Object.assign({}, look || {});
  }

  function desenharPreview() {
    agendarMiniaturas();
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

  function selecionarAba(id) {
    abaAtiva = ABAS.some((a) => a.id === id) ? id : 'rostos';
    for (const aba of ABAS) {
      const ativo = aba.id === abaAtiva;
      const btn = tabBtns[aba.id];
      const panel = tabPanels[aba.id];
      if (btn) {
        btn.classList.toggle('is-active', ativo);
        btn.setAttribute('aria-selected', ativo ? 'true' : 'false');
      }
      if (panel) panel.hidden = !ativo;
    }
    agendarMiniaturas();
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

  function criarLookMiniatura(campo, valor) {
    const look = Object.assign({}, draft);
    look[campo] = valor;
    if (campo === 'beardStyle') look.beard = !!valor;
    if (campo === 'glassesStyle') look.glasses = !!valor;
    if (DL.AvatarEditor && typeof DL.AvatarEditor.sanitizar === 'function') {
      try {
        return DL.AvatarEditor.sanitizar(look, draft);
      } catch (_) { /* usa o look sem sanitizar */ }
    }
    return look;
  }

  function desenharMiniatura(canvas, look, foco) {
    if (!canvas || typeof canvas.getContext !== 'function' || typeof DL.charFrame !== 'function') return;
    const g = canvas.getContext('2d');
    if (!g) return;
    const mini = MINIATURAS[foco] || MINIATURAS.corpo;
    let frame;
    try {
      frame = DL.charFrame(look, 'down', 'idle', false);
    } catch (_) {
      return;
    }
    if (!frame) return;
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.imageSmoothingEnabled = false;
    g.drawImage(
      frame,
      mini.sx, mini.sy, mini.sw, mini.sh,
      0, 0, mini.sw * mini.escala, mini.sh * mini.escala
    );
    g.restore();
  }

  function atualizarMiniaturas() {
    for (const conf of GRADES_ESTILO) {
      const painel = tabPanels[ABA_DA_GRADE[conf.campo]];
      if (painel && painel.hidden) continue;
      const grid = el[conf.campo + 'Grid'];
      if (!grid || !grid.children) continue;
      for (const btn of grid.children) {
        const miniatura = btn && btn.children && btn.children[0];
        if (!miniatura || !btn.dataset || btn.dataset.value == null) continue;
        desenharMiniatura(miniatura, criarLookMiniatura(conf.campo, btn.dataset.value), conf.foco);
      }
    }
    if (tabPanels.looks && !tabPanels.looks.hidden) atualizarMiniaturasLooks();
  }

  function agendarMiniaturas() {
    if (miniaturasPendentes) return;
    miniaturasPendentes = true;
    const rodar = () => {
      miniaturasPendentes = false;
      atualizarMiniaturas();
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(rodar);
    else setTimeout(rodar, 16);
  }

  function obterLooks() {
    return Array.isArray(DL.AVATAR_LOOKS) ? DL.AVATAR_LOOKS : [];
  }

  function marcarPresetAtivo() {
    if (!el.looksGrid || !el.looksGrid.children) return;
    for (const btn of el.looksGrid.children) {
      if (!btn || !btn.classList || !btn.dataset || btn.dataset.preset == null) continue;
      const ativo = !!presetAtivoId && btn.dataset.preset === presetAtivoId;
      btn.classList.toggle('is-active', ativo);
      btn.setAttribute('aria-pressed', ativo ? 'true' : 'false');
    }
  }

  function limparPresetAtivo() {
    if (!presetAtivoId) return;
    presetAtivoId = '';
    marcarPresetAtivo();
  }

  function aplicarPreset(preset) {
    if (!preset || !preset.look || typeof preset.look !== 'object') return;
    const combinado = Object.assign({}, draft, preset.look);
    if (DL.AvatarEditor && typeof DL.AvatarEditor.sanitizar === 'function') {
      try {
        draft = clonarLook(DL.AvatarEditor.sanitizar(combinado, draft));
      } catch (_) {
        draft = combinado;
      }
    } else {
      draft = combinado;
    }
    presetAtivoId = preset.id;
    sincronizarControles();
    desenharPreview();
    marcarPresetAtivo();
  }

  function criarCardLook(preset) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'avatar-editor__look-card';
    btn.dataset.preset = preset.id;
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', preset.nome || preset.id);

    const mini = MINIATURAS.corpo;
    const canvas = document.createElement('canvas');
    canvas.width = mini.sw * mini.escala;
    canvas.height = mini.sh * mini.escala;
    canvas.className = 'avatar-editor__look-canvas';
    canvas.setAttribute('aria-hidden', 'true');

    const label = document.createElement('span');
    label.className = 'avatar-editor__look-name';
    label.textContent = preset.nome || preset.id;

    btn.appendChild(canvas);
    btn.appendChild(label);
    btn.addEventListener('click', () => aplicarPreset(preset));
    return btn;
  }

  function popularLooks() {
    if (el.looksFilters) {
      el.looksFilters.innerHTML = '';
      for (const filtro of LOOKS_FILTROS) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'avatar-editor__look-filter';
        btn.dataset.filtro = filtro.id;
        btn.textContent = filtro.nome;
        const ativo = filtro.id === looksFiltro;
        btn.classList.toggle('is-active', ativo);
        btn.setAttribute('aria-pressed', ativo ? 'true' : 'false');
        btn.addEventListener('click', () => {
          looksFiltro = filtro.id;
          popularLooks();
        });
        el.looksFilters.appendChild(btn);
      }
    }
    if (!el.looksGrid) return;
    el.looksGrid.innerHTML = '';
    const todos = obterLooks();
    const visiveis = todos.filter((preset) => looksFiltro === 'todos' || preset.grupo === looksFiltro);
    if (!visiveis.length) {
      const vazio = document.createElement('p');
      vazio.className = 'avatar-editor__hint';
      vazio.textContent = 'Nenhum look disponível.';
      el.looksGrid.appendChild(vazio);
      return;
    }
    for (const preset of visiveis) el.looksGrid.appendChild(criarCardLook(preset));
    marcarPresetAtivo();
  }

  function atualizarMiniaturasLooks() {
    if (!el.looksGrid || !el.looksGrid.children) return;
    const porId = Object.create(null);
    for (const preset of obterLooks()) porId[preset.id] = preset;
    for (const btn of el.looksGrid.children) {
      if (!btn || !btn.dataset || btn.dataset.preset == null) continue;
      const preset = porId[btn.dataset.preset];
      const canvas = btn.children && btn.children[0];
      if (!preset || !canvas) continue;
      desenharMiniatura(canvas, Object.assign({}, draft, preset.look), 'corpo');
    }
  }

  function atualizarCartoes(grid, valor) {
    if (!grid || !grid.children) return;
    const alvo = String(valor == null ? '' : valor);
    for (const btn of grid.children) {
      if (!btn || !btn.classList || !btn.dataset) continue;
      const ativo = btn.dataset.value === alvo;
      btn.classList.toggle('is-active', ativo);
      if (typeof btn.setAttribute === 'function') btn.setAttribute('aria-pressed', ativo ? 'true' : 'false');
    }
  }

  function preencherGrade(select, grid, itens, campo, foco) {
    if (!select || !grid) return;
    select.classList.add('avatar-editor__select--visual');
    grid.innerHTML = '';
    const mini = MINIATURAS[foco] || MINIATURAS.corpo;
    for (const raw of itens) {
      const { id, nome } = normalizarItemOpcao(raw);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'avatar-editor__style-card';
      btn.dataset.value = id;
      btn.setAttribute('aria-pressed', 'false');
      btn.setAttribute('aria-label', nome || id || 'Nenhum');

      const canvas = document.createElement('canvas');
      canvas.width = mini.sw * mini.escala;
      canvas.height = mini.sh * mini.escala;
      canvas.className = 'avatar-editor__style-canvas';
      canvas.setAttribute('aria-hidden', 'true');

      const label = document.createElement('span');
      label.className = 'avatar-editor__style-name';
      label.textContent = nome;

      btn.appendChild(canvas);
      btn.appendChild(label);
      btn.addEventListener('click', () => {
        if (typeof select._aplicar === 'function') {
          select._aplicar(id);
        } else {
          select.value = id;
          draft[campo] = id;
          desenharPreview();
        }
      });
      grid.appendChild(btn);
    }
  }

  function prepararEstilo(itens, campo, foco) {
    const select = el[campo];
    if (!select) return;
    preencherSelect(select, itens);
    preencherGrade(select, el[campo + 'Grid'], itens, campo, foco);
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
        limparPresetAtivo();
        draft[campo] = cor;
        if (inputColor) inputColor.value = normalizarCorHex(cor, inputColor.value);
        atualizarSwatchesAtivos(container, cor);
        desenharPreview();
      });
      container.appendChild(btn);
    }
  }

  function popularOpcoes() {
    const ops = obterOpcoes();
    preencherSwatches(el.skinSwatches, ops.skins, 'skin', null);
    prepararEstilo(ops.faceStyles, 'faceStyle', 'cabeca');
    preencherSwatches(el.eyeSwatches, ops.eyeColors, 'eyeColor', el.eyeColor);
    prepararEstilo(ops.bodies, 'body', 'corpo');

    prepararEstilo(ops.hairStyles, 'hairStyle', 'cabeca');
    preencherSwatches(el.hairSwatches, ops.hairColors, 'hair', el.hairColor);
    preencherSwatches(el.hairAccentSwatches, ops.hairAccents, 'hairAccent', el.hairAccent);

    prepararEstilo(ops.beardStyles, 'beardStyle', 'cabeca');
    preencherSwatches(el.beardSwatches, ops.beardColors, 'beardColor', el.beardColor);

    prepararEstilo(ops.topStyles, 'topStyle', 'torso');
    preencherSwatches(el.shirtSwatches, ops.shirtColors, 'shirt', el.shirtColor);
    preencherSwatches(el.shirtAccentSwatches, ops.shirtAccents, 'shirtAccent', el.shirtAccent);

    prepararEstilo(ops.bottomStyles, 'bottomStyle', 'pernas');
    preencherSwatches(el.pantsSwatches, ops.pantsColors, 'pants', el.pantsColor);

    prepararEstilo(ops.shoeStyles, 'shoeStyle', 'pes');
    preencherSwatches(el.shoesSwatches, ops.shoesColors, 'shoes', el.shoesColor);
    preencherSwatches(el.shoeAccentSwatches, ops.shoeAccents, 'shoeAccent', el.shoeAccent);

    prepararEstilo(ops.hats, 'hat', 'cabeca');
    prepararEstilo(ops.glassesStyles, 'glassesStyle', 'cabeca');

    prepararEstilo(ops.outerwears, 'outerwear', 'torso');
    preencherSwatches(el.outerwearSwatches, ops.outerwearColors, 'outerwearColor', el.outerwearColor);
    popularLooks();
  }

  function sincronizarControles() {
    if (el.skinNome) el.skinNome.textContent = skinNome || skinId;

    if (el.faceStyle) el.faceStyle.value = draft.faceStyle || 'padrao';
    if (el.eyeColor) el.eyeColor.value = normalizarCorHex(draft.eyeColor, '#121218');
    if (el.body) el.body.value = draft.body || '';
    if (el.gordinho) el.gordinho.checked = !!draft.gordinho;

    if (el.hairStyle) el.hairStyle.value = draft.hairStyle || 'short';
    if (el.hairColor) el.hairColor.value = normalizarCorHex(draft.hair, '#2a1c16');
    if (el.hairAccent) el.hairAccent.value = normalizarCorHex(draft.hairAccent, '#eceff3');

    if (el.beardStyle) el.beardStyle.value = draft.beardStyle || (draft.beard ? 'media' : '');
    if (el.beardColor) el.beardColor.value = normalizarCorHex(draft.beardColor || draft.hair, '#2a1c16');
    if (el.beard) el.beard.checked = !!draft.beard;

    if (el.topStyle) el.topStyle.value = draft.topStyle || 'camiseta';
    if (el.shirtColor) el.shirtColor.value = normalizarCorHex(draft.shirt, '#2f3a4d');
    if (el.shirtAccent) el.shirtAccent.value = normalizarCorHex(draft.shirtAccent, '#eceff3');

    if (el.bottomStyle) el.bottomStyle.value = draft.bottomStyle || 'calca';
    if (el.pantsColor) el.pantsColor.value = normalizarCorHex(draft.pants, '#1b1f27');

    if (el.shoeStyle) el.shoeStyle.value = draft.shoeStyle || 'tenis';
    if (el.shoesColor) el.shoesColor.value = normalizarCorHex(draft.shoes, '#2b2f38');
    if (el.shoeAccent) el.shoeAccent.value = normalizarCorHex(draft.shoeAccent, '#eceff3');

    if (el.hat) el.hat.value = draft.hat || '';
    if (el.hatColor) {
      el.hatColor.value = normalizarCorHex(draft.capColor || draft.cap, '#3b4250');
      el.hatColor.disabled = !draft.hat;
    }
    if (el.glassesStyle) el.glassesStyle.value = draft.glassesStyle || (draft.glasses ? 'quadrado' : '');
    if (el.glassesColor) {
      el.glassesColor.value = normalizarCorHex(draft.glassesColor, '#1c1f26');
      el.glassesColor.disabled = !draft.glasses && !draft.glassesStyle;
    }
    if (el.glasses) el.glasses.checked = !!draft.glasses;
    if (el.earrings) el.earrings.checked = !!draft.earrings;
    if (el.headset) el.headset.checked = !!draft.headset;
    if (el.backpack) el.backpack.checked = !!draft.backpack;
    if (el.backpackColor) {
      el.backpackColor.value = normalizarCorHex(draft.backpackColor, '#3b4250');
      el.backpackColor.disabled = !draft.backpack;
    }

    if (el.outerwear) el.outerwear.value = draft.outerwear || '';
    if (el.outerwearColor) {
      el.outerwearColor.value = normalizarCorHex(draft.outerwearColor, '#1f2430');
      el.outerwearColor.disabled = !draft.outerwear;
    }

    atualizarSwatchesAtivos(el.skinSwatches, draft.skin);
    atualizarSwatchesAtivos(el.eyeSwatches, draft.eyeColor);
    atualizarSwatchesAtivos(el.hairSwatches, draft.hair);
    atualizarSwatchesAtivos(el.hairAccentSwatches, draft.hairAccent);
    atualizarSwatchesAtivos(el.beardSwatches, draft.beardColor);
    atualizarSwatchesAtivos(el.shirtSwatches, draft.shirt);
    atualizarSwatchesAtivos(el.shirtAccentSwatches, draft.shirtAccent);
    atualizarSwatchesAtivos(el.pantsSwatches, draft.pants);
    atualizarSwatchesAtivos(el.shoesSwatches, draft.shoes);
    atualizarSwatchesAtivos(el.shoeAccentSwatches, draft.shoeAccent);
    atualizarSwatchesAtivos(el.outerwearSwatches, draft.outerwearColor);

    for (const conf of GRADES_ESTILO) {
      const select = el[conf.campo];
      atualizarCartoes(el[conf.campo + 'Grid'], select ? select.value : '');
    }
  }

  function vincularSelect(select, campo, onChangeExtra) {
    if (!select) return;
    const aplicar = (valor) => {
      limparPresetAtivo();
      select.value = valor;
      draft[campo] = valor;
      if (onChangeExtra) onChangeExtra(valor);
      atualizarCartoes(el[campo + 'Grid'], valor);
      desenharPreview();
    };
    select.addEventListener('change', () => aplicar(select.value));
    select._aplicar = aplicar;
  }

  function vincularCor(input, campo, swatches) {
    if (!input) return;
    input.addEventListener('input', () => {
      limparPresetAtivo();
      draft[campo] = input.value;
      if (swatches) atualizarSwatchesAtivos(swatches, input.value);
      desenharPreview();
    });
  }

  function vincularToggle(input, campo, onChangeExtra) {
    if (!input) return;
    input.addEventListener('change', () => {
      limparPresetAtivo();
      draft[campo] = !!input.checked;
      if (onChangeExtra) onChangeExtra(draft[campo]);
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
      limparPresetAtivo();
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
            '<div id="avatarEditorTabs" class="avatar-editor__tabs" role="tablist" aria-label="Categorias do avatar"></div>' +
            '<div id="avatarEditorPanelLooks" class="avatar-editor__panel" role="tabpanel" hidden>' +
              '<section class="avatar-editor__group">' +
                '<span class="avatar-editor__label">Looks prontos</span>' +
                '<p class="avatar-editor__hint">Aplica roupa e cores. Seu rosto, cabelo, corpo e acessórios continuam os mesmos.</p>' +
                '<div id="avatarEditorLooksFilters" class="avatar-editor__looks-filters" role="group" aria-label="Filtrar looks"></div>' +
                '<div id="avatarEditorLooksGrid" class="avatar-editor__looks-grid" role="group" aria-label="Looks prontos"></div>' +
              '</section>' +
            '</div>' +
            '<div id="avatarEditorPanelRostos" class="avatar-editor__panel" role="tabpanel">' +
              '<section class="avatar-editor__group">' +
                '<label class="avatar-editor__label" for="avatarEditorBody">Corpo / Gênero</label>' +
                '<p class="avatar-editor__hint">Masculino e feminino mudam a silhueta do personagem. Rosto, cabelo e acessórios continuam os mesmos.</p>' +
                '<select id="avatarEditorBody" class="avatar-editor__select"></select>' +
                '<div id="avatarEditorBodyGrid" class="avatar-editor__style-grid" role="group" aria-label="Corpo e gênero"></div>' +
                '<div class="avatar-editor__toggles">' +
                  '<label class="avatar-editor__toggle"><input id="avatarEditorGordinho" type="checkbox"> Corpo largo</label>' +
                '</div>' +
              '</section>' +
              '<section class="avatar-editor__group">' +
                '<span class="avatar-editor__label">Pele</span>' +
                '<div id="avatarEditorSkinSwatches" class="avatar-editor__swatches"></div>' +
              '</section>' +
              '<section class="avatar-editor__group">' +
                '<label class="avatar-editor__label" for="avatarEditorFaceStyle">Expressão do rosto</label>' +
                '<select id="avatarEditorFaceStyle" class="avatar-editor__select"></select>' +
                '<div id="avatarEditorFaceStyleGrid" class="avatar-editor__style-grid" role="group" aria-label="Expressão do rosto"></div>' +
              '</section>' +
              '<section class="avatar-editor__group">' +
                '<label class="avatar-editor__label" for="avatarEditorEyeColor">Cor dos olhos</label>' +
                '<div class="avatar-editor__color-row">' +
                  '<div id="avatarEditorEyeSwatches" class="avatar-editor__swatches"></div>' +
                  '<input id="avatarEditorEyeColor" class="avatar-editor__color" type="color" aria-label="Cor dos olhos">' +
                '</div>' +
              '</section>' +
            '</div>' +
            '<div id="avatarEditorPanelCabelos" class="avatar-editor__panel" role="tabpanel" hidden>' +
              '<section class="avatar-editor__group">' +
                '<label class="avatar-editor__label" for="avatarEditorHairStyle">Estilo do cabelo</label>' +
                '<select id="avatarEditorHairStyle" class="avatar-editor__select"></select>' +
                '<div id="avatarEditorHairStyleGrid" class="avatar-editor__style-grid" role="group" aria-label="Estilo do cabelo"></div>' +
              '</section>' +
              '<section class="avatar-editor__group">' +
                '<label class="avatar-editor__label" for="avatarEditorHairColor">Cor principal</label>' +
                '<div class="avatar-editor__color-row">' +
                  '<div id="avatarEditorHairSwatches" class="avatar-editor__swatches"></div>' +
                  '<input id="avatarEditorHairColor" class="avatar-editor__color" type="color" aria-label="Cor do cabelo">' +
                '</div>' +
              '</section>' +
              '<section class="avatar-editor__group">' +
                '<label class="avatar-editor__label" for="avatarEditorHairAccent">Mecha / Reflexo</label>' +
                '<div class="avatar-editor__color-row">' +
                  '<div id="avatarEditorHairAccentSwatches" class="avatar-editor__swatches"></div>' +
                  '<input id="avatarEditorHairAccent" class="avatar-editor__color" type="color" aria-label="Cor da mecha">' +
                '</div>' +
              '</section>' +
            '</div>' +
            '<div id="avatarEditorPanelBarbas" class="avatar-editor__panel" role="tabpanel" hidden>' +
              '<section class="avatar-editor__group">' +
                '<label class="avatar-editor__label" for="avatarEditorBeardStyle">Estilo da barba</label>' +
                '<select id="avatarEditorBeardStyle" class="avatar-editor__select"></select>' +
                '<div id="avatarEditorBeardStyleGrid" class="avatar-editor__style-grid" role="group" aria-label="Estilo da barba"></div>' +
                '<div class="avatar-editor__toggles">' +
                  '<label class="avatar-editor__toggle"><input id="avatarEditorBeard" type="checkbox"> Usar barba</label>' +
                '</div>' +
              '</section>' +
              '<section class="avatar-editor__group">' +
                '<label class="avatar-editor__label" for="avatarEditorBeardColor">Cor da barba</label>' +
                '<div class="avatar-editor__color-row">' +
                  '<div id="avatarEditorBeardSwatches" class="avatar-editor__swatches"></div>' +
                  '<input id="avatarEditorBeardColor" class="avatar-editor__color" type="color" aria-label="Cor da barba">' +
                '</div>' +
              '</section>' +
            '</div>' +
            '<div id="avatarEditorPanelSuperiores" class="avatar-editor__panel" role="tabpanel" hidden>' +
              '<section class="avatar-editor__group">' +
                '<label class="avatar-editor__label" for="avatarEditorTopStyle">Modelo da peça superior</label>' +
                '<select id="avatarEditorTopStyle" class="avatar-editor__select"></select>' +
                '<div id="avatarEditorTopStyleGrid" class="avatar-editor__style-grid" role="group" aria-label="Modelo da peça superior"></div>' +
              '</section>' +
              '<section class="avatar-editor__group">' +
                '<label class="avatar-editor__label" for="avatarEditorShirtColor">Cor principal</label>' +
                '<div class="avatar-editor__color-row">' +
                  '<div id="avatarEditorShirtSwatches" class="avatar-editor__swatches"></div>' +
                  '<input id="avatarEditorShirtColor" class="avatar-editor__color" type="color" aria-label="Cor da camisa">' +
                '</div>' +
              '</section>' +
              '<section class="avatar-editor__group">' +
                '<label class="avatar-editor__label" for="avatarEditorShirtAccent">Detalhe / Listras</label>' +
                '<div class="avatar-editor__color-row">' +
                  '<div id="avatarEditorShirtAccentSwatches" class="avatar-editor__swatches"></div>' +
                  '<input id="avatarEditorShirtAccent" class="avatar-editor__color" type="color" aria-label="Cor do detalhe da camisa">' +
                '</div>' +
              '</section>' +
            '</div>' +
            '<div id="avatarEditorPanelInferiores" class="avatar-editor__panel" role="tabpanel" hidden>' +
              '<section class="avatar-editor__group">' +
                '<label class="avatar-editor__label" for="avatarEditorBottomStyle">Modelo da peça inferior</label>' +
                '<select id="avatarEditorBottomStyle" class="avatar-editor__select"></select>' +
                '<div id="avatarEditorBottomStyleGrid" class="avatar-editor__style-grid" role="group" aria-label="Modelo da peça inferior"></div>' +
              '</section>' +
              '<section class="avatar-editor__group">' +
                '<label class="avatar-editor__label" for="avatarEditorPantsColor">Cor da calça / saia</label>' +
                '<div class="avatar-editor__color-row">' +
                  '<div id="avatarEditorPantsSwatches" class="avatar-editor__swatches"></div>' +
                  '<input id="avatarEditorPantsColor" class="avatar-editor__color" type="color" aria-label="Cor da calça">' +
                '</div>' +
              '</section>' +
            '</div>' +
            '<div id="avatarEditorPanelCalcados" class="avatar-editor__panel" role="tabpanel" hidden>' +
              '<section class="avatar-editor__group">' +
                '<label class="avatar-editor__label" for="avatarEditorShoeStyle">Modelo do calçado</label>' +
                '<select id="avatarEditorShoeStyle" class="avatar-editor__select"></select>' +
                '<div id="avatarEditorShoeStyleGrid" class="avatar-editor__style-grid" role="group" aria-label="Modelo do calçado"></div>' +
              '</section>' +
              '<section class="avatar-editor__group">' +
                '<label class="avatar-editor__label" for="avatarEditorShoesColor">Cor principal</label>' +
                '<div class="avatar-editor__color-row">' +
                  '<div id="avatarEditorShoesSwatches" class="avatar-editor__swatches"></div>' +
                  '<input id="avatarEditorShoesColor" class="avatar-editor__color" type="color" aria-label="Cor do sapato">' +
                '</div>' +
              '</section>' +
              '<section class="avatar-editor__group">' +
                '<label class="avatar-editor__label" for="avatarEditorShoeAccent">Detalhe / Solado</label>' +
                '<div class="avatar-editor__color-row">' +
                  '<div id="avatarEditorShoeAccentSwatches" class="avatar-editor__swatches"></div>' +
                  '<input id="avatarEditorShoeAccent" class="avatar-editor__color" type="color" aria-label="Cor do detalhe do sapato">' +
                '</div>' +
              '</section>' +
            '</div>' +
            '<div id="avatarEditorPanelAcessorios" class="avatar-editor__panel" role="tabpanel" hidden>' +
              '<section class="avatar-editor__group">' +
                '<label class="avatar-editor__label" for="avatarEditorHat">Chapéu / Touca</label>' +
                '<div class="avatar-editor__color-row">' +
                  '<select id="avatarEditorHat" class="avatar-editor__select"></select>' +
                  '<input id="avatarEditorHatColor" class="avatar-editor__color" type="color" aria-label="Cor do chapéu">' +
                '</div>' +
                '<div id="avatarEditorHatGrid" class="avatar-editor__style-grid" role="group" aria-label="Chapéu / Touca"></div>' +
              '</section>' +
              '<section class="avatar-editor__group">' +
                '<label class="avatar-editor__label" for="avatarEditorGlassesStyle">Óculos</label>' +
                '<div class="avatar-editor__color-row">' +
                  '<select id="avatarEditorGlassesStyle" class="avatar-editor__select"></select>' +
                  '<input id="avatarEditorGlassesColor" class="avatar-editor__color" type="color" aria-label="Cor dos óculos">' +
                '</div>' +
                '<div id="avatarEditorGlassesStyleGrid" class="avatar-editor__style-grid" role="group" aria-label="Óculos"></div>' +
                '<div class="avatar-editor__toggles">' +
                  '<label class="avatar-editor__toggle"><input id="avatarEditorGlasses" type="checkbox"> Usar óculos</label>' +
                  '<label class="avatar-editor__toggle"><input id="avatarEditorEarrings" type="checkbox"> Brincos</label>' +
                  '<label class="avatar-editor__toggle"><input id="avatarEditorHeadset" type="checkbox"> Headset</label>' +
                '</div>' +
              '</section>' +
              '<section class="avatar-editor__group">' +
                '<span class="avatar-editor__label">Mochila</span>' +
                '<div class="avatar-editor__color-row">' +
                  '<label class="avatar-editor__toggle"><input id="avatarEditorBackpack" type="checkbox"> Usar mochila</label>' +
                  '<input id="avatarEditorBackpackColor" class="avatar-editor__color" type="color" aria-label="Cor da mochila">' +
                '</div>' +
              '</section>' +
            '</div>' +
            '<div id="avatarEditorPanelCapas" class="avatar-editor__panel" role="tabpanel" hidden>' +
              '<section class="avatar-editor__group">' +
                '<label class="avatar-editor__label" for="avatarEditorOuterwear">Capa ou Jaqueta Extra</label>' +
                '<select id="avatarEditorOuterwear" class="avatar-editor__select"></select>' +
                '<div id="avatarEditorOuterwearGrid" class="avatar-editor__style-grid" role="group" aria-label="Capa ou Jaqueta Extra"></div>' +
              '</section>' +
              '<section class="avatar-editor__group">' +
                '<label class="avatar-editor__label" for="avatarEditorOuterwearColor">Cor da capa / jaqueta</label>' +
                '<div class="avatar-editor__color-row">' +
                  '<div id="avatarEditorOuterwearSwatches" class="avatar-editor__swatches"></div>' +
                  '<input id="avatarEditorOuterwearColor" class="avatar-editor__color" type="color" aria-label="Cor da capa ou jaqueta">' +
                '</div>' +
              '</section>' +
            '</div>' +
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
      tabs: modal.querySelector('#avatarEditorTabs'),
      looksFilters: modal.querySelector('#avatarEditorLooksFilters'),
      looksGrid: modal.querySelector('#avatarEditorLooksGrid'),
      skinSwatches: modal.querySelector('#avatarEditorSkinSwatches'),
      faceStyle: modal.querySelector('#avatarEditorFaceStyle'),
      faceStyleGrid: modal.querySelector('#avatarEditorFaceStyleGrid'),
      eyeSwatches: modal.querySelector('#avatarEditorEyeSwatches'),
      eyeColor: modal.querySelector('#avatarEditorEyeColor'),
      body: modal.querySelector('#avatarEditorBody'),
      bodyGrid: modal.querySelector('#avatarEditorBodyGrid'),
      gordinho: modal.querySelector('#avatarEditorGordinho'),
      hairStyle: modal.querySelector('#avatarEditorHairStyle'),
      hairStyleGrid: modal.querySelector('#avatarEditorHairStyleGrid'),
      hairSwatches: modal.querySelector('#avatarEditorHairSwatches'),
      hairColor: modal.querySelector('#avatarEditorHairColor'),
      hairAccentSwatches: modal.querySelector('#avatarEditorHairAccentSwatches'),
      hairAccent: modal.querySelector('#avatarEditorHairAccent'),
      beardStyle: modal.querySelector('#avatarEditorBeardStyle'),
      beardStyleGrid: modal.querySelector('#avatarEditorBeardStyleGrid'),
      beardSwatches: modal.querySelector('#avatarEditorBeardSwatches'),
      beardColor: modal.querySelector('#avatarEditorBeardColor'),
      beard: modal.querySelector('#avatarEditorBeard'),
      topStyle: modal.querySelector('#avatarEditorTopStyle'),
      topStyleGrid: modal.querySelector('#avatarEditorTopStyleGrid'),
      shirtSwatches: modal.querySelector('#avatarEditorShirtSwatches'),
      shirtColor: modal.querySelector('#avatarEditorShirtColor'),
      shirtAccentSwatches: modal.querySelector('#avatarEditorShirtAccentSwatches'),
      shirtAccent: modal.querySelector('#avatarEditorShirtAccent'),
      bottomStyle: modal.querySelector('#avatarEditorBottomStyle'),
      bottomStyleGrid: modal.querySelector('#avatarEditorBottomStyleGrid'),
      pantsSwatches: modal.querySelector('#avatarEditorPantsSwatches'),
      pantsColor: modal.querySelector('#avatarEditorPantsColor'),
      shoeStyle: modal.querySelector('#avatarEditorShoeStyle'),
      shoeStyleGrid: modal.querySelector('#avatarEditorShoeStyleGrid'),
      shoesSwatches: modal.querySelector('#avatarEditorShoesSwatches'),
      shoesColor: modal.querySelector('#avatarEditorShoesColor'),
      shoeAccentSwatches: modal.querySelector('#avatarEditorShoeAccentSwatches'),
      shoeAccent: modal.querySelector('#avatarEditorShoeAccent'),
      hat: modal.querySelector('#avatarEditorHat'),
      hatGrid: modal.querySelector('#avatarEditorHatGrid'),
      hatColor: modal.querySelector('#avatarEditorHatColor'),
      glassesStyle: modal.querySelector('#avatarEditorGlassesStyle'),
      glassesStyleGrid: modal.querySelector('#avatarEditorGlassesStyleGrid'),
      glassesColor: modal.querySelector('#avatarEditorGlassesColor'),
      glasses: modal.querySelector('#avatarEditorGlasses'),
      earrings: modal.querySelector('#avatarEditorEarrings'),
      headset: modal.querySelector('#avatarEditorHeadset'),
      backpack: modal.querySelector('#avatarEditorBackpack'),
      backpackColor: modal.querySelector('#avatarEditorBackpackColor'),
      outerwear: modal.querySelector('#avatarEditorOuterwear'),
      outerwearGrid: modal.querySelector('#avatarEditorOuterwearGrid'),
      outerwearSwatches: modal.querySelector('#avatarEditorOuterwearSwatches'),
      outerwearColor: modal.querySelector('#avatarEditorOuterwearColor'),
      resetBtn: modal.querySelector('#avatarEditorResetBtn'),
      cancelarBtn: modal.querySelector('#avatarEditorCancelarBtn'),
      salvarBtn: modal.querySelector('#avatarEditorSalvarBtn'),
    };

    tabBtns = {};
    tabPanels = {};
    for (const aba of ABAS) {
      const panel = modal.querySelector('#' + aba.panelId);
      if (panel) {
        panel.classList.add('avatar-editor__panel');
        tabPanels[aba.id] = panel;
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'avatarEditorTab_' + aba.id;
      btn.className = 'avatar-editor__tab';
      btn.textContent = aba.nome;
      btn.dataset.tab = aba.id;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-controls', aba.panelId);
      btn.setAttribute('aria-selected', 'false');
      btn.addEventListener('click', () => selecionarAba(aba.id));
      if (el.tabs) el.tabs.appendChild(btn);
      tabBtns[aba.id] = btn;
    }

    el.fecharBtn.addEventListener('click', fechar);
    el.cancelarBtn.addEventListener('click', fechar);
    modal.addEventListener('click', (ev) => {
      if (ev.target === modal) fechar();
    });
    el.dirBtn.addEventListener('click', () => {
      dirIdx = (dirIdx + 1) % DIRS.length;
      desenharPreview();
    });

    vincularSelect(el.faceStyle, 'faceStyle');
    vincularCor(el.eyeColor, 'eyeColor', el.eyeSwatches);
    vincularSelect(el.body, 'body');
    vincularToggle(el.gordinho, 'gordinho');

    vincularSelect(el.hairStyle, 'hairStyle');
    vincularCor(el.hairColor, 'hair', el.hairSwatches);
    vincularCor(el.hairAccent, 'hairAccent', el.hairAccentSwatches);

    vincularSelect(el.beardStyle, 'beardStyle', (val) => {
      draft.beard = !!val;
      if (el.beard) el.beard.checked = draft.beard;
    });
    vincularCor(el.beardColor, 'beardColor', el.beardSwatches);
    vincularToggle(el.beard, 'beard', (ativo) => {
      if (ativo && !draft.beardStyle) {
        draft.beardStyle = 'media';
        if (el.beardStyle) el.beardStyle.value = 'media';
      } else if (!ativo) {
        draft.beardStyle = '';
        if (el.beardStyle) el.beardStyle.value = '';
      }
      atualizarCartoes(el.beardStyleGrid, draft.beardStyle);
    });

    vincularSelect(el.topStyle, 'topStyle');
    vincularCor(el.shirtColor, 'shirt', el.shirtSwatches);
    vincularCor(el.shirtAccent, 'shirtAccent', el.shirtAccentSwatches);

    vincularSelect(el.bottomStyle, 'bottomStyle');
    vincularCor(el.pantsColor, 'pants', el.pantsSwatches);

    vincularSelect(el.shoeStyle, 'shoeStyle');
    vincularCor(el.shoesColor, 'shoes', el.shoesSwatches);
    vincularCor(el.shoeAccent, 'shoeAccent', el.shoeAccentSwatches);

    vincularSelect(el.hat, 'hat', (val) => {
      if (el.hatColor) el.hatColor.disabled = !val;
    });
    vincularCor(el.hatColor, 'capColor', null);

    vincularSelect(el.glassesStyle, 'glassesStyle', (val) => {
      draft.glasses = !!val;
      if (el.glasses) el.glasses.checked = draft.glasses;
      if (el.glassesColor) el.glassesColor.disabled = !draft.glasses;
    });
    vincularCor(el.glassesColor, 'glassesColor', null);
    vincularToggle(el.glasses, 'glasses', (ativo) => {
      if (ativo && !draft.glassesStyle) {
        draft.glassesStyle = 'quadrado';
        if (el.glassesStyle) el.glassesStyle.value = 'quadrado';
      } else if (!ativo) {
        draft.glassesStyle = '';
        if (el.glassesStyle) el.glassesStyle.value = '';
      }
      atualizarCartoes(el.glassesStyleGrid, draft.glassesStyle);
      if (el.glassesColor) el.glassesColor.disabled = !ativo;
    });

    vincularToggle(el.earrings, 'earrings');
    vincularToggle(el.headset, 'headset');
    vincularToggle(el.backpack, 'backpack', (ativo) => {
      if (el.backpackColor) el.backpackColor.disabled = !ativo;
    });
    vincularCor(el.backpackColor, 'backpackColor', null);

    vincularSelect(el.outerwear, 'outerwear', (val) => {
      if (el.outerwearColor) el.outerwearColor.disabled = !val;
    });
    vincularCor(el.outerwearColor, 'outerwearColor', el.outerwearSwatches);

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
    selecionarAba('rostos');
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
