/* Perfil público: só Presence sanitizado; não consulta dados privados. */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  let overlay, nome, retrato, tag, clube, fecharBtn, focoAntes, jogoAntes, idAtual = null;
  function fechar() {
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    overlay.classList.remove('is-open');
    if (DL.game === jogoAntes) DL.game.locked = false;
    idAtual = null;
    if (focoAntes && focoAntes.isConnected && focoAntes.focus) focoAntes.focus();
  }
  function render(p) {
    nome.textContent = p.apelido || 'Jogador';
    if (DL.Avatar) DL.Avatar.desenharRetrato(retrato, p.skin);
    if (DL.Academico) DL.Academico.badge(tag, p);
    // a atlética (clã) do jogador, com as cores dela
    const a = DL.Atleticas && DL.Atleticas.get(p.atletica);
    clube.hidden = !a;
    if (a) { clube.textContent = a.completo; clube.style.setProperty('--atl-a', a.cores.fundo); clube.style.setProperty('--atl-b', a.cores.borda); }
  }
  function montar() {
    if (overlay) return;
    overlay = document.createElement('div');
    overlay.className = 'perfil-publico';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'perfilPublicoNome');
    overlay.hidden = true;
    overlay.innerHTML = '<section class="perfil-publico__card">' +
      '<button class="perfil-publico__fechar" type="button" aria-label="Fechar perfil público">X</button>' +
      '<canvas class="perfil-publico__avatar" width="96" height="90" aria-hidden="true"></canvas>' +
      '<h2 id="perfilPublicoNome"></h2><span class="academico-badge"></span><span class="atl-badge" hidden></span></section>';
    document.body.appendChild(overlay);
    nome = overlay.querySelector('h2');
    retrato = overlay.querySelector('canvas');
    tag = overlay.querySelector('.academico-badge');
    clube = overlay.querySelector('.atl-badge');
    fecharBtn = overlay.querySelector('button');
    fecharBtn.addEventListener('click', fechar);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) fechar(); });
  }
  function permitido() {
    const g = DL.game;
    return g && g.scene && !g.locked && !g.fade && !(DL.Menu && DL.Menu.aberto) &&
      !document.body.classList.contains('in-cutscene') && !(DL.Login && DL.Login.aberto);
  }
  function abrir(p) {
    if (!p || !permitido()) return;
    montar();
    focoAntes = document.activeElement;
    jogoAntes = DL.game;
    idAtual = p.id;
    render(p);
    jogoAntes.locked = true;
    if (jogoAntes.keys) jogoAntes.keys.clear();
    overlay.hidden = false;
    overlay.classList.add('is-open');
    fecharBtn.focus();
  }
  function iniciar() {
    const canvas = document.getElementById('game');
    if (!canvas) return;
    const alvo = (ev) => {
      const r = DL.Online && DL.Online.Remotos;
      if (!permitido() || !r) return null;
      const box = canvas.getBoundingClientRect();
      return r.perfilEm(DL.game.scene, ev.clientX - box.left, ev.clientY - box.top);
    };
    canvas.addEventListener('pointermove', (ev) => {
      canvas.classList.toggle('perfil-publico-alvo', ev.pointerType !== 'touch' && !!alvo(ev));
    });
    canvas.addEventListener('pointerleave', () => canvas.classList.remove('perfil-publico-alvo'));
    canvas.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0 || ev.isPrimary === false) return;
      const p = alvo(ev);
      if (!p) return;
      // Captura antes do joystick flutuante/câmera e de qualquer movimento no canvas.
      ev.preventDefault();
      ev.stopImmediatePropagation();
      canvas.classList.remove('perfil-publico-alvo');
      abrir(p);
    }, { capture: true, passive: false });
    canvas.addEventListener('click', (ev) => {
      if (!idAtual) return;
      ev.preventDefault(); ev.stopImmediatePropagation();
    }, true);
    window.addEventListener('keydown', (ev) => {
      if (!idAtual) return;
      if (ev.key === 'Escape') { ev.preventDefault(); fechar(); }
      else if (ev.key === 'Tab') { ev.preventDefault(); fecharBtn.focus(); }
      ev.stopImmediatePropagation();
    }, true);
    const R = DL.Online && DL.Online.Realtime;
    if (R) {
      R.on('sala', fechar);
      R.on('saiu', (p) => { if (p.id === idAtual) fechar(); });
      R.on('atualizou', (p) => { if (p.id === idAtual) render(p); });
    }
  }
  DL.PerfilPublico = { fechar, get aberto() { return !!idAtual; } };
  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
