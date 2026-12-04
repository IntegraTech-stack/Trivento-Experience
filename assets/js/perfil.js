/* Trivento Experience — PERFIL do jogador e a escolha ALUNO ou VISITANTE na chegada à faculdade (P0 item 5).

     DL.Perfil.atual()          → { id, tipo: 'aluno'|'visitante', apelido, nome, ra?, email?, whatsapp?, curso?,
                                    aceiteTermos, maioridade, criadoEm } ou null
     DL.Perfil.abrirCadastro(motivo)  → abre a janela (motivo: texto curto mostrado no topo, opcional)
     DL.Perfil.sair()           → esquece o perfil deste aparelho (para outra pessoa jogar na demo)

   Regras (plano, seção 6):
     Aluno     → nome, apelido e RA (só o formato é conferido no piloto).
     Visitante → nome, apelido, e-mail, WhatsApp (formatos validados) e curso de interesse, para a equipe entrar em contato.
     Aceite dos termos / política de privacidade é obrigatório. No ranking e no chat só aparece o APELIDO.
     Nada sobre bolsa aparece aqui: a bolsa é surpresa e é calculada no banco (supabase/schema.sql).

   A janela abre sozinha na primeira vez que o jogador entra no mapa 'faculdade' sem perfil.
   Quem fechar com "Agora não" explora normalmente, mas os desafios só pontuam depois do cadastro.

   Onde fica: com config.js preenchido, salvar() cria um usuário anônimo no Supabase Auth e grava `perfis`
   (apelido, tipo) e `perfis_contato` (nome, RA, e-mail, WhatsApp — sem leitura pelo navegador). Sem config,
   fica só no localStorage deste aparelho (demo). */
(function () {
  'use strict';
  const DL = window.DL;
  const KEY = 'trivento-perfil';

  const RA_OK = /^\d{6,12}$/;                         // RA: só números (formato; conferência real é fase 2)
  const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const soDigitos = (s) => String(s || '').replace(/\D/g, '');
  // WhatsApp: DDD válido (11 a 99) + celular com 9 dígitos começando em 9 (ou fixo com 8). Aceita +55 na frente.
  const normalizarWhats = (s) => soDigitos(s).replace(/^55(?=\d{10,11}$)/, '');
  const WHATS_OK = (s) => /^[1-9][1-9](9\d{8}|[2-5]\d{7})$/.test(normalizarWhats(s));

  function novoId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'p-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }
  function ler() { try { const p = JSON.parse(localStorage.getItem(KEY)); return p && p.id ? p : null; } catch (e) { return null; } }

  /* ---------------- janela ---------------- */
  const HTML = `
  <div id="cadastroPanel" class="panel cadastro-panel" role="dialog" aria-modal="true" aria-labelledby="cadastroTitulo">
    <section class="panel__box cadastro">
      <header class="panel__head">
        <div>
          <span class="cadastro__marca">Trivento Experience · Faculdade Serra Dourada</span>
          <h2 id="cadastroTitulo">Bem-vindo(a) à faculdade!</h2>
        </div>
        <button id="cadastroFechar" class="btn btn--ghost" type="button">Agora não</button>
      </header>
      <div class="cadastro__body">
        <p id="cadastroMotivo" class="cadastro__motivo" hidden></p>
        <div id="cadastroEscolha" class="cadastro__escolha">
          <p class="cadastro__intro">Antes de explorar, conte para a gente quem você é. Os desafios dos cursos somam pontos no ranking.</p>
          <div class="cadastro__cards">
            <button type="button" class="cadastro__card" data-tipo="aluno">
              <b>Sou aluno(a)</b>
              <span>Já estudo na Serra Dourada. Entro com nome e RA e participo do ranking.</span>
            </button>
            <button type="button" class="cadastro__card cadastro__card--destaque" data-tipo="visitante">
              <b>Sou visitante</b>
              <span>Quero conhecer a faculdade e os cursos. Informo meu e-mail e WhatsApp e participo do ranking.</span>
            </button>
          </div>
        </div>
        <form id="cadastroForm" class="cadastro__form" novalidate hidden>
          <button type="button" id="cadastroVoltar" class="cadastro__voltar">← trocar (aluno / visitante)</button>
          <div class="cadastro__grid">
            <label>Nome completo<input name="nome" autocomplete="name" maxlength="80" required></label>
            <label>Apelido no jogo <small>(aparece no ranking e no chat)</small><input name="apelido" maxlength="18" required></label>
            <label data-so="aluno">RA <small>(só números)</small><input name="ra" inputmode="numeric" maxlength="12"></label>
            <label data-so="visitante">E-mail<input name="email" type="email" autocomplete="email" maxlength="120"></label>
            <label data-so="visitante">WhatsApp<input name="whatsapp" type="tel" autocomplete="tel" inputmode="tel" placeholder="(94) 9 9999-9999" maxlength="20"></label>
            <label data-so="visitante">Curso de interesse<select name="curso"></select></label>
          </div>
          <label class="cadastro__check"><input type="checkbox" name="aceite">
            <span>Li e aceito os <a href="termos.html#termos" target="_blank" rel="noopener">termos de uso</a> e a
            <a href="termos.html#privacidade" target="_blank" rel="noopener">política de privacidade</a>. Autorizo a Faculdade Serra Dourada
            a guardar meus dados e minha pontuação no jogo e a entrar em contato comigo sobre cursos e benefícios.
            E-mail e WhatsApp não aparecem para outros jogadores.</span></label>
          <label class="cadastro__check"><input type="checkbox" name="maioridade">
            <span>Tenho 18 anos ou mais, ou tenho autorização do meu responsável para participar.</span></label>
          <p id="cadastroErro" class="cadastro__erro" role="alert" hidden></p>
          <div class="cadastro__acoes">
            <button id="cadastroEnviar" class="btn" type="submit">Entrar na faculdade</button>
          </div>
        </form>
      </div>
    </section>
  </div>`;

  let painel = null, tipo = null, game = null;

  function montar() {
    if (painel) return painel;
    document.body.insertAdjacentHTML('beforeend', HTML);
    painel = document.getElementById('cadastroPanel');
    const form = document.getElementById('cadastroForm');
    const sel = form.elements.curso;
    sel.innerHTML = '<option value="">Escolha um curso…</option>' +
      DL.Cursos.map((c) => `<option value="${c.id}">${c.nome}</option>`).join('');
    painel.querySelectorAll('.cadastro__card').forEach((b) => b.addEventListener('click', (ev) => {
      if (ev.target.closest('a')) return; // o link do regulamento abre sem escolher
      escolher(b.dataset.tipo);
    }));
    document.getElementById('cadastroVoltar').onclick = () => escolher(null);
    document.getElementById('cadastroFechar').onclick = () => fechar();
    form.addEventListener('submit', (ev) => { ev.preventDefault(); enviar(form); });
    return painel;
  }

  function escolher(t) {
    tipo = t;
    document.getElementById('cadastroEscolha').hidden = !!t;
    const form = document.getElementById('cadastroForm');
    form.hidden = !t;
    document.getElementById('cadastroErro').hidden = true;
    form.querySelectorAll('[data-so]').forEach((el) => { el.hidden = el.dataset.so !== t; });
    document.getElementById('cadastroTitulo').textContent =
      t === 'aluno' ? 'Cadastro de aluno(a)' : t === 'visitante' ? 'Cadastro de visitante' : 'Bem-vindo(a) à faculdade!';
    if (t) form.elements.nome.focus();
  }

  function erro(msg, campo) {
    const p = document.getElementById('cadastroErro');
    p.textContent = msg; p.hidden = false;
    if (campo) campo.focus();
    return false;
  }

  function enviar(form) {
    const f = form.elements, v = (n) => f[n].value.trim();
    if (v('nome').length < 3) return erro('Informe seu nome completo.', f.nome);
    if (v('apelido').length < 2) return erro('Escolha um apelido com pelo menos 2 letras.', f.apelido);
    if (DL.Chat && DL.Chat.palavraBloqueada && DL.Chat.palavraBloqueada(v('apelido'))) return erro('Escolha outro apelido.', f.apelido);
    const dados = { tipo, nome: v('nome'), apelido: v('apelido') };
    if (tipo === 'aluno') {
      if (!RA_OK.test(soDigitos(v('ra'))) || soDigitos(v('ra')) !== v('ra')) return erro('O RA deve ter de 6 a 12 números.', f.ra);
      dados.ra = v('ra');
    } else {
      if (!v('email')) return erro('Informe seu e-mail para a equipe da faculdade falar com você.', f.email);
      if (!EMAIL_OK.test(v('email'))) return erro('E-mail inválido. Confira o formato, por exemplo nome@email.com.', f.email);
      if (!v('whatsapp')) return erro('Informe seu WhatsApp para a equipe da faculdade falar com você.', f.whatsapp);
      if (!WHATS_OK(v('whatsapp'))) return erro('WhatsApp inválido. Use DDD + número, por exemplo (94) 9 9999-9999.', f.whatsapp);
      if (!v('curso')) return erro('Escolha o curso de interesse.', f.curso);
      Object.assign(dados, { email: v('email').toLowerCase(), whatsapp: normalizarWhats(v('whatsapp')), curso: v('curso') });
    }
    if (!f.aceite.checked) return erro('Para participar, aceite os termos de uso e a política de privacidade.', f.aceite);
    if (!f.maioridade.checked) return erro('Confirme a idade ou a autorização do responsável.', f.maioridade);
    Object.assign(dados, { aceiteTermos: new Date().toISOString(), maioridade: true });
    const botao = document.getElementById('cadastroEnviar');
    botao.disabled = true; botao.textContent = 'Salvando…';
    DL.Perfil.salvar(dados).then(() => {
      fechar();
      if (game) game.toast('Olá, ' + dados.apelido + '! Resolva os desafios das salas para subir no ranking (tecla R).', 'ok');
    }).catch((e) => {
      console.warn('[Trivento] cadastro falhou', e);
      erro('Não foi possível salvar seu cadastro agora. Confira a internet e tente de novo.');
    }).finally(() => { botao.disabled = false; botao.textContent = 'Entrar na faculdade'; });
  }

  function abrir(motivo) {
    montar();
    const m = document.getElementById('cadastroMotivo');
    m.textContent = motivo || ''; m.hidden = !motivo;
    escolher(null);
    painel.classList.add('is-open');
    if (game) { game.locked = true; game.keys && game.keys.clear(); }
    painel.querySelector('.cadastro__card').focus();
  }
  function fechar() {
    if (!painel) return;
    painel.classList.remove('is-open');
    if (game) game.locked = false;
  }
  const aberto = () => !!(painel && painel.classList.contains('is-open'));

  DL.Perfil = {
    atual: ler,
    abrirCadastro: abrir,
    aberto,
    // modo supabase: cria o usuário anônimo e grava perfil + contato no banco antes de liberar o jogo
    async salvar(dados) {
      const uid = DL.Backend ? await DL.Backend.criarPerfil(dados) : null;
      const p = Object.assign({ id: uid || novoId(), criadoEm: new Date().toISOString() }, dados);
      try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* sem localStorage: vale só nesta visita */ }
      if (DL.Desafios) await DL.Desafios.sincronizarPerfil();
      return p;
    },
    // esquece o perfil deste aparelho (outra pessoa vai jogar)
    async sair() {
      try { localStorage.removeItem(KEY); } catch (e) { /* ok */ }
      if (DL.Backend && DL.Backend.modo === 'supabase') {
        try { const sb = await DL.Backend.pronto(); await sb.auth.signOut(); } catch (e) { /* ok */ }
      }
    },
  };

  // o teclado fica com a janela enquanto ela está aberta (o jogo não anda nem interage ao digitar)
  window.addEventListener('keydown', (ev) => {
    if (!aberto()) return;
    if (ev.key === 'Escape') { fechar(); ev.preventDefault(); }
    ev.stopImmediatePropagation();
  }, true);

  // abre na chegada à faculdade (a primeira vez, sem perfil)
  function ligar() {
    game = DL.game;
    if (!game || game._perfilLigado) return;
    game._perfilLigado = true;
    if (ler() && DL.Desafios) DL.Desafios.sincronizarPerfil(); // modo supabase: traz os pontos do banco
    const load = game.loadMap.bind(game);
    let jaPerguntou = false;
    game.loadMap = function (id, spawn) {
      const r = load(id, spawn);
      if (id === 'faculdade' && !ler() && !jaPerguntou) {
        jaPerguntou = true;
        setTimeout(() => { if (!ler() && game.map === DL.MAPS.faculdade) abrir(); }, 600);
      }
      return r;
    };
  }
  if (DL.game) ligar(); else window.addEventListener('DOMContentLoaded', ligar);
})();
