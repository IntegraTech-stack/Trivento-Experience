/* Trivento Experience — janela do RANKING (P0 item 4).

     DL.RankingUI.abrir()  → abre (tecla R no jogo; o celular-menu do item 8 também deve chamar isto)
     DL.RankingUI.fechar()

   Mostra: ranking geral ou por curso e o progresso do jogador por curso. Só o APELIDO aparece (LGPD).
   Nada sobre bolsa aparece aqui: a bolsa é surpresa e é calculada no banco (supabase/migrations/). */
(function () {
  'use strict';
  const DL = window.DL;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const HTML = `
  <div id="rankingPanel" class="panel" role="dialog" aria-modal="true" aria-labelledby="rankingTitulo">
    <section class="panel__box ranking">
      <header class="panel__head">
        <div><span class="cadastro__marca">Trivento Experience</span><h2 id="rankingTitulo">Ranking dos desafios</h2></div>
        <button id="rankingFechar" class="btn btn--ghost" type="button">Fechar <kbd>Esc</kbd></button>
      </header>
      <div class="ranking__body">
        <div class="ranking__lista">
          <label class="ranking__filtro">Ver <select id="rankingCurso"></select></label>
          <ol id="rankingLinhas" class="ranking__linhas"></ol>
          <p id="rankingModo" class="ranking__nota" hidden></p>
        </div>
        <section class="ranking__eu">
          <h3 id="rankingEuTitulo">Seu progresso</h3>
          <div id="rankingEu" class="ranking__cursos"></div>
          <p class="ranking__nota"><button id="rankingTrocar" class="btn btn--ghost" type="button" hidden>Trocar jogador</button></p>
        </section>
      </div>
    </section>
  </div>`;

  let painel = null;
  function montar() {
    if (painel) return;
    document.body.insertAdjacentHTML('beforeend', HTML);
    painel = document.getElementById('rankingPanel');
    const sel = document.getElementById('rankingCurso');
    sel.innerHTML = '<option value="">Ranking geral</option>' + DL.Cursos.map((c) => `<option value="${c.id}">${esc(c.nome)}</option>`).join('');
    sel.onchange = () => desenhar();
    document.getElementById('rankingFechar').onclick = fechar;
    painel.addEventListener('click', (ev) => { if (ev.target === painel) fechar(); });
  }

  function skinDoJogador(l, eu) {
    if (eu && l.id === eu.id && DL.Avatar && typeof DL.Avatar.atual === 'function') {
      return DL.Avatar.atual();
    }
    const online = (DL.Online && DL.Online.Lobby && typeof DL.Online.Lobby.jogadores === 'function' && DL.Online.Lobby.jogadores())
      || (DL.Online && DL.Online.Realtime && typeof DL.Online.Realtime.jogadores === 'function' && DL.Online.Realtime.jogadores())
      || [];
    const achado = online.find((m) => m.id === l.id);
    if (achado && achado.skin) return achado.skin;
    const lista = DL.Avatar && typeof DL.Avatar.lista === 'function' ? DL.Avatar.lista() : [];
    if (!lista.length) return undefined;
    const chave = String(l.id || l.apelido || '');
    let h = 0;
    for (let i = 0; i < chave.length; i++) h = (h * 31 + chave.charCodeAt(i)) >>> 0;
    return lista[h % lista.length].id;
  }

  async function desenhar() {
    const curso = document.getElementById('rankingCurso').value || null;
    const eu = DL.Perfil && DL.Perfil.atual();
    const linhas = document.getElementById('rankingLinhas');
    let lista;
    try { lista = await DL.Ranking.listar({ curso }); }
    catch (e) {
      console.warn('[Trivento] ranking falhou', e);
      linhas.innerHTML = '<li class="ranking__vazio">Não foi possível carregar o ranking agora. Confira a internet.</li>';
      lista = null;
    }
    if (lista) {
      const top = lista.slice(0, 50);
      linhas.innerHTML = top.length ? top.map((l, i) => `
        <li class="${eu && l.id === eu.id ? 'is-eu' : ''}"><span class="ranking__pos">${i + 1}º</span>
          <canvas class="ranking__avatar" width="24" height="22" aria-hidden="true"></canvas>
          <span class="ranking__nome">${esc(l.apelido)}${eu && l.id === eu.id ? ' <small>(você)</small>' : ''}</span>
          <span class="ranking__tipo ranking__tipo--${l.tipo}">${l.tipo === 'aluno' ? 'Aluno' : 'Visitante'}</span>
          <span class="ranking__pts">${l.pontos} pts</span></li>`).join('')
        : '<li class="ranking__vazio">Ninguém pontuou aqui ainda. Seja o primeiro!</li>';
      if (top.length && DL.Avatar && typeof DL.Avatar.desenharRetrato === 'function') {
        const canvases = linhas.querySelectorAll('.ranking__avatar');
        top.forEach((l, i) => {
          if (canvases[i]) DL.Avatar.desenharRetrato(canvases[i], skinDoJogador(l, eu));
        });
      }
    }

    const modo = document.getElementById('rankingModo');
    modo.hidden = DL.Ranking.modo() !== 'local';
    modo.textContent = 'Modo de demonstração: o ranking mostra só os jogadores cadastrados neste aparelho.';

    const r = DL.Desafios.resumo();
    document.getElementById('rankingEuTitulo').textContent = eu
      ? `Seu progresso · ${eu.apelido} · ${r.total} pts (${r.concluidos}/${r.totalDesafios} desafios)`
      : 'Seu progresso';
    document.getElementById('rankingEu').innerHTML = eu ? DL.Cursos.map((c) => {
      const p = r.porCurso[c.id];
      return `<div class="ranking__curso${p.feitos === p.total ? ' is-ok' : ''}" title="${esc(c.sala)}">
        <b>${esc(c.nome)}</b><span>${p.feitos}/${p.total} · ${p.pontos} pts</span>
        <i style="--p:${p.total ? p.feitos / p.total : 0}"></i></div>`;
    }).join('') : '<p class="ranking__nota">Faça seu cadastro (aluno ou visitante) para pontuar. <button id="rankingCadastrar" class="btn" type="button">Cadastrar agora</button></p>';
    const trocar = document.getElementById('rankingTrocar');
    trocar.hidden = !eu;
    trocar.onclick = async () => {
      if (!window.confirm('Sair deste perfil para outra pessoa jogar neste aparelho?')) return;
      await DL.Perfil.sair();
      fechar();
      DL.Perfil.abrirCadastro();
    };
    const cad = document.getElementById('rankingCadastrar');
    if (cad) cad.onclick = () => { fechar(); DL.Perfil.abrirCadastro(); };
  }

  const aberto = () => !!(painel && painel.classList.contains('is-open'));
  function abrir() {
    montar();
    painel.classList.add('is-open');
    if (DL.game) { DL.game.locked = true; DL.game.keys.clear(); }
    desenhar();
    document.getElementById('rankingFechar').focus();
  }
  function fechar() {
    if (!aberto()) return;
    painel.classList.remove('is-open');
    if (DL.game) DL.game.locked = false;
  }
  DL.RankingUI = { abrir, fechar, aberto };

  // botão na tela (celular não tem tecla R) — só dentro da faculdade.
  // TODO(item 8): quando o celular-menu existir, ele chama DL.RankingUI.abrir() e este botão pode sair.
  const botao = document.createElement('button');
  botao.id = 'rankingBtn'; botao.type = 'button'; botao.className = 'ranking-btn'; botao.hidden = true;
  botao.innerHTML = '🏆 Ranking <kbd>R</kbd>';
  botao.onclick = () => { if (DL.game && !DL.game.locked) abrir(); };
  document.body.appendChild(botao);
  setInterval(() => {
    const g = DL.game, mapa = g && g.map;
    const id = (mapa && mapa.id) || '';
    botao.hidden = !(id.indexOf('faculdade') === 0 && !document.querySelector('.panel.is-open'));
  }, 400);

  window.addEventListener('keydown', (ev) => {
    if (aberto()) {
      if (ev.key === 'Escape' || ev.code === 'KeyR') { fechar(); ev.preventDefault(); }
      if (ev.target.tagName !== 'SELECT') ev.stopImmediatePropagation();
      return;
    }
    const tag = ev.target && ev.target.tagName;
    if (ev.code !== 'KeyR' || ev.repeat || tag === 'INPUT' || tag === 'TEXTAREA' || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const g = DL.game;
    if (!g || g.locked || document.querySelector('.panel.is-open') || document.body.classList.contains('menu-on')) return;
    abrir();
    ev.preventDefault();
    ev.stopImmediatePropagation();
  }, true);
})();
