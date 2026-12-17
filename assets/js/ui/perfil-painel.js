/* Venti Experience — Botão no HUD e Painel de Perfil + Seletor de Avatar + Logout (DL.PerfilPainel).
   Depende (opcionalmente, de forma defensiva): DL.Perfil, DL.Supa, DL.Avatar, DL.Online, DL.Login, DL.game. */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  const DIRS = ['down', 'left', 'right', 'up'];

  let btnHud = null;
  let btnIco = null;
  let btnNome = null;
  let btnTag = null;
  let preencherAcademico = null;
  let overlay = null;
  let el = {};

  let aberto = false;
  let lockedAntes = false;
  let listaSkins = [];
  let skinIdx = 0;
  let dirIdx = 0;
  let salvando = false;
  let saindo = false;
  let reiniciando = false;

  function texto(node, valor) {
    if (node) node.textContent = valor == null ? '' : String(valor);
  }

  function atualizarBotaoHud() {
    if (!btnHud) return;
    const p = DL.Perfil && typeof DL.Perfil.atual === 'function' ? DL.Perfil.atual() : null;
    const apelido = p && p.apelido ? String(p.apelido).trim() : '';
    texto(btnNome, apelido || 'Perfil');
    if (DL.Academico) DL.Academico.badge(btnTag, DL.Academico.atual());
    if (DL.Avatar && typeof DL.Avatar.desenharRetrato === 'function') {
      DL.Avatar.desenharRetrato(btnIco, DL.Avatar.atual());
    }
    btnHud.setAttribute('aria-label', apelido ? `Abrir perfil de ${apelido}` : 'Abrir painel de perfil');
  }

  function definirMensagem(msg, tipo) {
    if (!el.msg) return;
    texto(el.msg, msg || '');
    el.msg.className = 'perfil-panel__msg' + (tipo === 'ok' ? ' is-ok' : tipo === 'bad' ? ' is-bad' : '');
  }

  function desenharPreview() {
    if (!el.canvas || !listaSkins.length) return;
    const skin = listaSkins[skinIdx];
    const dir = DIRS[dirIdx] || 'down';
    texto(el.skinNome, `${skinIdx + 1}/${listaSkins.length} · ${skin.nome || skin.id}`);
    if (
      DL.AvatarEditor &&
      typeof DL.AvatarEditor.temCustom === 'function' &&
      DL.AvatarEditor.temCustom(skin.id) &&
      typeof DL.AvatarEditor.desenharPreview === 'function' &&
      typeof DL.AvatarEditor.obterLook === 'function'
    ) {
      const baseLook = DL.Avatar && typeof DL.Avatar.look === 'function' ? DL.Avatar.look(skin.id) : null;
      DL.AvatarEditor.desenharPreview(el.canvas, DL.AvatarEditor.obterLook(skin.id, baseLook), dir);
      return;
    }
    if (DL.Avatar && typeof DL.Avatar.desenharPreview === 'function') {
      DL.Avatar.desenharPreview(el.canvas, skin.id, dir);
    }
  }

  function carregarSkins() {
    const temAvatar = !!(DL.Avatar && typeof DL.Avatar.lista === 'function');
    listaSkins = temAvatar ? (DL.Avatar.lista() || []) : [];
    const atualId = temAvatar && typeof DL.Avatar.atual === 'function' ? DL.Avatar.atual() : null;
    const achado = listaSkins.findIndex((s) => s.id === atualId);
    skinIdx = achado >= 0 ? achado : 0;
    dirIdx = 0;

    const ativo = listaSkins.length > 0;
    if (el.prev) el.prev.disabled = !ativo;
    if (el.next) el.next.disabled = !ativo;
    if (el.dir) el.dir.disabled = !ativo;
    if (el.editar) el.editar.disabled = !ativo;
    if (el.salvar) el.salvar.disabled = !ativo;

    if (!ativo) {
      texto(el.skinNome, 'Seletor indisponível');
      return;
    }
    desenharPreview();
  }

  async function atualizarDados() {
    if (DL.Academico) {
      const tag = DL.Academico.atual();
      DL.Academico.badge(el.tag, tag);
      if (preencherAcademico) preencherAcademico(tag);
    }
    const perfil = DL.Perfil && typeof DL.Perfil.atual === 'function' ? DL.Perfil.atual() : null;
    texto(el.apelido, (perfil && perfil.apelido) || 'Sem cadastro');
    texto(el.nome, (perfil && perfil.nome) || '—');

    let supa = null;
    try {
      supa = DL.Supa && DL.Supa.pronto ? await Promise.resolve(DL.Supa.pronto) : null;
    } catch (_) {
      supa = null;
    }

    const user = supa && supa.user ? supa.user : null;
    if (!user) {
      texto(el.email, '—');
      texto(el.status, 'Offline');
    } else if (user.is_anonymous) {
      texto(el.email, (perfil && perfil.email) || 'Sessão anônima');
      texto(el.status, 'Visitante');
    } else {
      texto(el.email, user.email || (perfil && perfil.email) || '—');
      texto(el.status, 'Logado');
    }

    texto(el.polo, 'global');
    try {
      const rt = DL.Online && DL.Online.Realtime;
      if (rt && typeof rt.polo === 'function') {
        const pRt = rt.polo();
        if (pRt) texto(el.polo, pRt);
      } else if (DL.Online && DL.Online.PingCheck && typeof DL.Online.PingCheck.escolherPolo === 'function') {
        const escolhido = await DL.Online.PingCheck.escolherPolo();
        if (escolhido && escolhido.polo) texto(el.polo, escolhido.polo);
      }
    } catch (_) {
      texto(el.polo, 'global');
    }
  }

  async function salvarSkin() {
    if (salvando || !listaSkins.length || !DL.Avatar || typeof DL.Avatar.salvar !== 'function') return;
    const skin = listaSkins[skinIdx];
    salvando = true;
    if (el.salvar) el.salvar.disabled = true;
    definirMensagem('Salvando avatar…', '');
    try {
      await DL.Avatar.salvar(skin.id);
      definirMensagem(`Avatar "${skin.nome || skin.id}" salvo!`, 'ok');
    } catch (e) {
      definirMensagem((e && e.message) || 'Não foi possível salvar o avatar.', 'bad');
    } finally {
      salvando = false;
      if (el.salvar) el.salvar.disabled = !listaSkins.length;
      atualizarBotaoHud();
    }
  }

  function limparEstadoLocal() {
    const g = DL.game;
    if (g) {
      if (g.keys && typeof g.keys.clear === 'function') g.keys.clear();
      g.held = null;
    }
  }

  async function reiniciarPosicao() {
    if (reiniciando) return;
    reiniciando = true;
    if (el.reiniciarBtn) el.reiniciarBtn.disabled = true;
    definirMensagem('Reiniciando posição…', '');
    if (DL.game) DL.game.semSave = true; // senão o timer ou o pagehide do reload regravam a posição
    try {
      if (DL.Save && typeof DL.Save.reinicia === 'function') {
        await DL.Save.reinicia();
      }
      if (DL.Objetivos) DL.Objetivos.recomecarViagem();
      if (typeof window !== 'undefined' && window.location && typeof window.location.reload === 'function') {
        window.location.reload();
      }
    } catch (e) {
      definirMensagem((e && e.message) || 'Não foi possível reiniciar a posição.', 'bad');
      reiniciando = false;
      if (DL.game) DL.game.semSave = false;
      if (el.reiniciarBtn) el.reiniciarBtn.disabled = false;
    }
  }

  async function confirmarSaida() {
    if (saindo) return;
    saindo = true;
    if (el.confirmarSair) el.confirmarSair.disabled = true;
    if (el.cancelarSair) el.cancelarSair.disabled = true;
    definirMensagem('Encerrando sessão…', '');

    try {
      if (DL.Save && typeof DL.Save.salvaAgora === 'function' && DL.game && DL.game.map && DL.game.player) {
        DL.Save.salvaAgora({
          mapa: DL.game.map.id,
          x: DL.game.player.x,
          y: DL.game.player.y,
          direcao: DL.game.player.dir || 'down',
        });
      }
      if (DL.Online && DL.Online.Realtime && typeof DL.Online.Realtime.sair === 'function') {
        DL.Online.Realtime.sair();
      }
      if (DL.Avatar && typeof DL.Avatar.resetar === 'function') {
        DL.Avatar.resetar();
      }
      limparEstadoLocal();
      if (DL.Perfil && typeof DL.Perfil.sair === 'function') {
        await DL.Perfil.sair();
      } else if (DL.Supa && DL.Supa.pronto) {
        const s = await Promise.resolve(DL.Supa.pronto).catch(() => null);
        if (s && s.client && s.client.auth && s.client.auth.signOut) {
          await s.client.auth.signOut();
        }
      }
    } catch (e) {
      console.warn('[PerfilPainel] erro ao sair:', e && e.message ? e.message : e);
    } finally {
      saindo = false;
      if (el.confirmarSair) el.confirmarSair.disabled = false;
      if (el.cancelarSair) el.cancelarSair.disabled = false;
      atualizarBotaoHud();
      fechar();
      if (DL.Perfil && typeof DL.Perfil.abrirCadastro === 'function') {
        DL.Perfil.abrirCadastro('Você saiu da conta. Entre ou crie um perfil para continuar.');
      } else if (DL.Login && typeof DL.Login.abrir === 'function') {
        DL.Login.abrir(() => { atualizarBotaoHud(); }, { fechavel: true });
      }
    }
  }

  function construirDom() {
    if (btnHud) return;

    btnHud = document.createElement('button');
    btnHud.id = 'perfilHudBtn';
    btnHud.type = 'button';
    btnHud.className = 'perfil-hud-btn';
    btnIco = document.createElement('canvas');
    btnIco.width = 48;
    btnIco.height = 45;
    btnIco.className = 'perfil-hud-btn__ico';
    btnIco.setAttribute('aria-hidden', 'true');
    btnNome = document.createElement('span');
    btnNome.className = 'perfil-hud-btn__nome';
    btnHud.appendChild(btnIco);
    btnHud.appendChild(btnNome);
    btnTag = document.createElement('span');
    btnHud.appendChild(btnTag);
    btnHud.addEventListener('click', abrir);
    document.body.appendChild(btnHud);

    overlay = document.createElement('div');
    overlay.id = 'perfilPanel';
    overlay.className = 'perfil-panel';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'perfilPanelTitulo');
    overlay.hidden = true;
    overlay.innerHTML =
      '<div class="perfil-panel__box">' +
        '<header class="perfil-panel__head">' +
          '<h2 id="perfilPanelTitulo" class="perfil-panel__title">Perfil do Jogador</h2>' +
          '<button id="perfilPanelFechar" class="perfil-panel__close" type="button" aria-label="Fechar painel">×</button>' +
        '</header>' +
        '<div class="perfil-panel__body">' +
          '<div class="perfil-panel__main">' +
          '<section class="perfil-panel__info" aria-label="Dados da conta">' +
            '<div class="perfil-panel__item"><span class="perfil-panel__label">Apelido</span><strong id="perfilValApelido" class="perfil-panel__val"></strong></div>' +
            '<div class="perfil-panel__item"><span class="perfil-panel__label">Status</span><strong id="perfilValStatus" class="perfil-panel__val perfil-panel__val--ok"></strong></div>' +
            '<div class="perfil-panel__item"><span class="perfil-panel__label">Nome</span><span id="perfilValNome" class="perfil-panel__val"></span></div>' +
            '<div class="perfil-panel__item"><span class="perfil-panel__label">Polo conectado</span><span id="perfilValPolo" class="perfil-panel__val perfil-panel__val--breeze"></span></div>' +
            '<div class="perfil-panel__item perfil-panel__item--full"><span class="perfil-panel__label">E-mail da conta</span><span id="perfilValEmail" class="perfil-panel__val"></span></div>' +
          '</section>' +
          '<section class="perfil-panel__avatar" aria-label="Personalizar avatar">' +
            '<span class="perfil-panel__label">Aparência</span>' +
            '<div class="perfil-panel__avatar-stage">' +
              '<button id="perfilSkinPrev" class="perfil-panel__nav" type="button" aria-label="Skin anterior">&lt;</button>' +
              '<div class="perfil-panel__canvas-wrap">' +
                '<canvas id="perfilAvatarCanvas" class="perfil-panel__canvas" width="96" height="96"></canvas>' +
                '<button id="perfilAvatarDir" class="perfil-panel__dir" type="button" aria-label="Girar personagem">↻</button>' +
              '</div>' +
              '<button id="perfilSkinNext" class="perfil-panel__nav" type="button" aria-label="Próxima skin">&gt;</button>' +
            '</div>' +
            '<div class="perfil-panel__avatar-foot">' +
              '<span id="perfilSkinNome" class="perfil-panel__skin-name"></span>' +
              '<div class="perfil-panel__avatar-actions">' +
                '<button id="perfilAvatarEditarBtn" class="btn btn--ghost" type="button">Editar avatar</button>' +
                '<button id="perfilSkinSalvar" class="btn" type="button">Salvar avatar</button>' +
              '</div>' +
            '</div>' +
            '<div id="perfilPanelMsg" class="perfil-panel__msg" aria-live="polite"></div>' +
          '</section>' +
          '</div>' +
          '<section class="perfil-panel__future" aria-labelledby="perfilFuturoTitulo">' +
            '<h3 id="perfilFuturoTitulo" class="perfil-panel__label">Sua jornada acadêmica</h3>' +
            '<span id="perfilTag"></span>' +
            '<form id="perfilAcademicoForm" class="perfil-panel__academico">' +
              '<label for="perfilCurso">Curso</label><select id="perfilCurso" name="curso" required></select>' +
              '<label for="perfilPeriodo">Período</label><select id="perfilPeriodo" name="periodo" required></select>' +
              '<button id="perfilTagSalvar" class="btn" type="submit">Salvar curso e período</button>' +
              '<p id="perfilTagMsg" class="perfil-panel__msg" aria-live="polite"></p>' +
            '</form>' +
          '</section>' +
          '<section class="perfil-panel__logout">' +
            '<button id="perfilReiniciarBtn" class="btn btn--ghost perfil-panel__reset-btn" type="button">Reassistir Cutscene / Reiniciar Posição</button>' +
            '<button id="perfilSairBtn" class="btn btn--danger" type="button">Sair da Conta</button>' +
            '<div id="perfilSairConfirm" class="perfil-panel__confirm" hidden>' +
              '<span>Deseja sair da conta neste aparelho?</span>' +
              '<div class="perfil-panel__confirm-actions">' +
                '<button id="perfilSairCancelar" class="btn btn--ghost" type="button">Cancelar</button>' +
                '<button id="perfilSairConfirmar" class="btn btn--danger" type="button">Confirmar saída</button>' +
              '</div>' +
            '</div>' +
          '</section>' +
        '</div>' +
      '</div>';
    document.body.appendChild(overlay);

    el = {
      tag: overlay.querySelector('#perfilTag'),
      curso: overlay.querySelector('#perfilCurso'),
      periodo: overlay.querySelector('#perfilPeriodo'),
      tagSalvar: overlay.querySelector('#perfilTagSalvar'),
      tagMsg: overlay.querySelector('#perfilTagMsg'),
      fechar: overlay.querySelector('#perfilPanelFechar'),
      apelido: overlay.querySelector('#perfilValApelido'),
      status: overlay.querySelector('#perfilValStatus'),
      nome: overlay.querySelector('#perfilValNome'),
      polo: overlay.querySelector('#perfilValPolo'),
      email: overlay.querySelector('#perfilValEmail'),
      prev: overlay.querySelector('#perfilSkinPrev'),
      next: overlay.querySelector('#perfilSkinNext'),
      canvas: overlay.querySelector('#perfilAvatarCanvas'),
      dir: overlay.querySelector('#perfilAvatarDir'),
      skinNome: overlay.querySelector('#perfilSkinNome'),
      editar: overlay.querySelector('#perfilAvatarEditarBtn'),
      salvar: overlay.querySelector('#perfilSkinSalvar'),
      msg: overlay.querySelector('#perfilPanelMsg'),
      reiniciarBtn: overlay.querySelector('#perfilReiniciarBtn'),
      sairBtn: overlay.querySelector('#perfilSairBtn'),
      sairConfirm: overlay.querySelector('#perfilSairConfirm'),
      cancelarSair: overlay.querySelector('#perfilSairCancelar'),
      confirmarSair: overlay.querySelector('#perfilSairConfirmar'),
    };
    if (DL.Academico) {
      preencherAcademico = DL.Academico.selecionar(el.curso, el.periodo, DL.Academico.atual());
      DL.Academico.on((tag) => {
        atualizarBotaoHud();
        DL.Academico.badge(el.tag, tag);
        if (preencherAcademico) preencherAcademico(tag);
      });
    }
    overlay.querySelector('#perfilAcademicoForm').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (!DL.Academico || el.tagSalvar.disabled) return;
      el.tagSalvar.disabled = true;
      texto(el.tagMsg, 'Salvando…');
      try {
        await DL.Academico.salvar({ curso: el.curso.value, periodo: el.periodo.value });
        texto(el.tagMsg, 'Tag salva!');
      } catch (e) { texto(el.tagMsg, e.message || 'Não foi possível salvar a tag.'); }
      finally { el.tagSalvar.disabled = false; }
    });

    el.fechar.addEventListener('click', fechar);
    overlay.addEventListener('click', (ev) => {
      if (ev.target === overlay) fechar();
    });
    el.prev.addEventListener('click', () => {
      if (!listaSkins.length) return;
      skinIdx = (skinIdx - 1 + listaSkins.length) % listaSkins.length;
      desenharPreview();
      definirMensagem('', '');
    });
    el.next.addEventListener('click', () => {
      if (!listaSkins.length) return;
      skinIdx = (skinIdx + 1) % listaSkins.length;
      desenharPreview();
      definirMensagem('', '');
    });
    el.dir.addEventListener('click', () => {
      dirIdx = (dirIdx + 1) % DIRS.length;
      desenharPreview();
    });
    if (el.editar) {
      el.editar.addEventListener('click', () => {
        if (!listaSkins.length) return;
        const skin = listaSkins[skinIdx];
        if (DL.AvatarEditorUI && typeof DL.AvatarEditorUI.abrir === 'function') {
          DL.AvatarEditorUI.abrir({
            skinId: skin.id,
            skinNome: skin.nome,
            baseLook: DL.Avatar && typeof DL.Avatar.look === 'function' ? DL.Avatar.look(skin.id) : null,
            onSave: () => {
              desenharPreview();
              atualizarBotaoHud();
              definirMensagem(`Avatar "${skin.nome || skin.id}" personalizado e salvo!`, 'ok');
            },
            onReset: () => {
              desenharPreview();
              atualizarBotaoHud();
              definirMensagem(`Avatar "${skin.nome || skin.id}" restaurado ao padrão.`, 'ok');
            },
          });
        }
      });
    }
    el.salvar.addEventListener('click', salvarSkin);
    el.reiniciarBtn.addEventListener('click', reiniciarPosicao);
    el.sairBtn.addEventListener('click', () => {
      el.sairConfirm.hidden = false;
    });
    el.cancelarSair.addEventListener('click', () => {
      el.sairConfirm.hidden = true;
    });
    el.confirmarSair.addEventListener('click', confirmarSaida);

    atualizarBotaoHud();
  }

  function aoTeclar(ev) {
    if (!aberto) return;
    if (DL.AvatarEditorUI && DL.AvatarEditorUI.aberto) return;
    ev.stopImmediatePropagation();
    if (ev.key === 'Escape') {
      ev.preventDefault();
      fechar();
    }
  }

  function abrir() {
    construirDom();
    if (aberto) return;
    aberto = true;
    lockedAntes = !!(DL.game && DL.game.locked);
    if (DL.game) {
      DL.game.locked = true;
      if (DL.game.keys && typeof DL.game.keys.clear === 'function') DL.game.keys.clear();
    }
    el.sairConfirm.hidden = true;
    definirMensagem('', '');
    carregarSkins();
    atualizarDados();
    overlay.hidden = false;
    overlay.classList.add('is-open');
    el.fechar.focus();
  }

  function fechar() {
    if (!aberto || !overlay) return;
    aberto = false;
    overlay.classList.remove('is-open');
    overlay.hidden = true;
    if (DL.game && !lockedAntes && !(DL.Login && DL.Login.aberto)) {
      DL.game.locked = false;
    }
    atualizarBotaoHud();
  }

  window.addEventListener('keydown', aoTeclar, true);

  function iniciar() {
    construirDom();
    if (DL.Supa && DL.Supa.pronto) {
      Promise.resolve(DL.Supa.pronto).then((s) => {
        atualizarBotaoHud();
        if (s && s.client && s.client.auth && s.client.auth.onAuthStateChange) {
          s.client.auth.onAuthStateChange(() => setTimeout(atualizarBotaoHud, 0));
        }
      }).catch(() => {});
    }
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }

  DL.PerfilPainel = {
    abrir,
    fechar,
    atualizar: atualizarBotaoHud,
    get aberto() { return aberto; },
  };
})();
