/* Venti Experience — tela de LOGIN e CRIAÇÃO DE CONTA (assets/js/ui/login.js + assets/css/login.css).

   A tela abre na chegada à faculdade (perfil.js) e conversa com o Supabase do jogo
   (DL.Supa, assets/js/api/supabase.js). Também é o cadastro ALUNO ou VISITANTE da Trivento (DL.Perfil,
   assets/js/perfil.js, que guarda o perfil e as regras):
     Entrar                → conta que já existe. Se a conta ainda não tem cadastro, pede apelido e RA ("Completar").
     Criar conta           → aluno(a): nome, apelido, RA, e-mail, senha e aceite dos termos.
     Entrar como visitante → sem senha: nome, apelido, e-mail, WhatsApp, curso de interesse e aceite dos termos.
     Continuar como <apelido> → quem já tem cadastro neste aparelho.

   API pública:

     DL.Login.abrir(onSuccess, opcoes) → mostra a tela; onSuccess(usuario) é chamado ao entrar, criar conta
                                 ou cadastrar como visitante (usuario = null para visitante / continuar).
                                 opcoes: { motivo: texto no topo, fechavel: mostra "Agora não" e aceita Esc,
                                           aoFechar: chamado quando fecha sem entrar } (usado dentro do jogo)
     DL.Login.fechar()         → esconde a tela sem chamar onSuccess
     DL.Login.aberto           → true enquanto a tela está na frente

   Sem DL.Supa — ou quando DL.Supa.pronto resolve null (modo offline) — o formulário avisa em
   português e o botão "Entrar como visitante" deixa jogar com o progresso local, sem quebrar nada.

   Enquanto aberto, o login é dono do teclado: um listener em captura no window (como o menu.js)
   impede o jogo de receber keydown. A digitação e o Enter nos campos continuam funcionando —
   o Enter é tratado aqui mesmo e envia o formulário ativo.

   Este arquivo precisa ser carregado antes de quem abre o menu (main.js), para o listener de
   teclado ficar registrado antes do listener do menu. */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});

  const MIN_NOME = 2;
  const MIN_SENHA = 6;
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const MSG_OFFLINE = 'Sem conexão com o servidor. Você pode entrar como visitante — o progresso fica salvo neste navegador.';

  /* ---------- erros do Supabase em português amigável ---------- */
  const TRADUCOES = [
    ['invalid login credentials', 'E-mail ou senha incorretos.'],
    ['invalid_grant', 'E-mail ou senha incorretos.'],
    ['user not found', 'E-mail ou senha incorretos.'],
    ['email not confirmed', 'Confirme seu e-mail antes de entrar. Procure a mensagem que enviamos.'],
    ['user already registered', 'Este e-mail já tem uma conta. Tente entrar.'],
    ['already registered', 'Este e-mail já tem uma conta. Tente entrar.'],
    ['password should be at least', 'A senha precisa ter pelo menos 6 caracteres.'],
    ['password is too short', 'A senha precisa ter pelo menos 6 caracteres.'],
    ['unable to validate email', 'E-mail inválido. Confira e tente de novo.'],
    ['signups not allowed', 'A criação de contas está desativada no momento.'],
    ['email rate limit exceeded', 'Muitas tentativas de e-mail. Aguarde alguns minutos e tente de novo.'],
    ['over_email_send_rate_limit', 'Muitas tentativas de e-mail. Aguarde alguns minutos e tente de novo.'],
    ['rate limit', 'Muitas tentativas. Aguarde um instante antes de tentar de novo.'],
    ['invalid email or password', 'E-mail ou senha incorretos.'],
    ['network request failed', 'Não foi possível conectar. Verifique sua internet e tente de novo.'],
    ['failed to fetch', 'Não foi possível conectar. Verifique sua internet e tente de novo.'],
    ['load failed', 'Não foi possível conectar. Verifique sua internet e tente de novo.'],
    ['offline', 'Sem conexão com o servidor.'],
  ];

  function traduzErro(erro) {
    const bruto = erro && (erro.message || erro.error_description || erro.msg);
    const texto = String(bruto || erro || '').toLowerCase();
    for (let i = 0; i < TRADUCOES.length; i++) {
      if (texto.indexOf(TRADUCOES[i][0]) !== -1) return TRADUCOES[i][1];
    }
    return 'Não foi possível concluir. Tente de novo em instantes.';
  }

  /* ---------- pedaços de HTML do cadastro aluno/visitante ---------- */
  function campo(id, nome, rotulo, tipo, extra) {
    return '<div class="login__campo">' +
      '<label for="' + id + '">' + rotulo + '</label>' +
      '<div class="login__entrada"><input id="' + id + '" name="' + nome + '" type="' + tipo + '" ' + (extra || '') + '></div>' +
    '</div>';
  }
  function aceites(sufixo) {
    return '<label class="login__check" for="loginAceite' + sufixo + '"><input type="checkbox" id="loginAceite' + sufixo + '" name="aceite">' +
        '<span>Li e aceito os <a href="termos.html#termos" target="_blank" rel="noopener">termos de uso</a> e a ' +
        '<a href="termos.html#privacidade" target="_blank" rel="noopener">política de privacidade</a>. Autorizo a Faculdade Serra Dourada ' +
        'a guardar meus dados e minha pontuação no jogo e a entrar em contato comigo sobre cursos e benefícios. ' +
        'Meus dados de contato não aparecem para outros jogadores.</span></label>' +
      '<label class="login__check" for="loginIdade' + sufixo + '"><input type="checkbox" id="loginIdade' + sufixo + '" name="maioridade">' +
        '<span>Tenho 18 anos ou mais, ou tenho autorização do meu responsável para participar.</span></label>';
  }
  function camposAcademicos(sufixo) {
    return '<div class="login__campo"><label for="loginCursoAluno' + sufixo + '">Curso</label>' +
      '<div class="login__entrada"><select id="loginCursoAluno' + sufixo + '" name="curso" required></select></div></div>' +
      '<div class="login__campo"><label for="loginPeriodo' + sufixo + '">Período</label>' +
      '<div class="login__entrada"><select id="loginPeriodo' + sufixo + '" name="periodo" required></select></div></div>';
  }
  // valores de um formulário no formato que DL.Perfil.validar espera
  function camposDe(form) {
    const f = form.elements, v = function (n) { return f[n] ? f[n].value : ''; };
    return {
      nome: v('nome'), apelido: v('apelido'), ra: v('ra'), email: v('email'), whatsapp: v('whatsapp'), curso: v('curso'), periodo: v('periodo'),
      aceite: !!(f.aceite && f.aceite.checked), maioridade: !!(f.maioridade && f.maioridade.checked),
    };
  }
  // mostra o primeiro problema do cadastro e põe o foco no campo
  function problema(form, erro) {
    const alvo = erro.campo && form.elements[erro.campo];
    if (alvo) { marcar(alvo, false); focar(alvo); }
    aviso(erro.msg, 'erro');
    return true;
  }

  /* ---------- estado e elementos ---------- */
  const st = {
    aberto: false,
    modo: 'entrar',
    enviando: false,
    seq: 0,          // invalida respostas que chegam depois de fechar (ou de outra tentativa)
    onSuccess: null,
    focoAntes: null,
    fechavel: false,
    aoFechar: null,
    conta: null,     // modo 'completar': a conta que entrou sem cadastro
  };
  const el = {};

  function perto(alvo, seletor) {
    return alvo && alvo.closest ? alvo.closest(seletor) : null;
  }

  function supa() {
    try {
      if (!DL.Supa || !DL.Supa.pronto) return Promise.resolve(null);
      return Promise.resolve(DL.Supa.pronto).catch(function () { return null; });
    } catch (e) {
      return Promise.resolve(null);
    }
  }

  /* ---------- montagem do DOM ---------- */
  function montar() {
    if (el.root) return;

    const root = document.createElement('div');
    root.id = 'login';
    root.className = 'login';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'loginTitulo');
    root.setAttribute('aria-hidden', 'true');
    root.inert = true;
    root.innerHTML =
      '<div class="login__card">' +
        '<header class="login__topo">' +
          '<span class="login__marca">Venti Experience</span>' +
          '<h2 class="login__titulo" id="loginTitulo">Sua conta</h2>' +
          '<p class="login__sub">Entre para salvar seu progresso ou crie uma conta nova.</p>' +
        '</header>' +

        '<div class="login__continuar" id="loginContinuarBox" hidden>' +
          '<button type="button" class="login__enviar" id="loginContinuar">Continuar como <span id="loginContinuarNome"></span></button>' +
          '<small class="login__nota">ou entre com outro cadastro abaixo</small>' +
        '</div>' +

        '<div class="login__abas" role="tablist" aria-label="Entrar ou criar conta">' +
          '<button type="button" id="loginAbaEntrar" class="login__aba" role="tab" aria-selected="true" aria-controls="loginFormEntrar" data-modo="entrar">Entrar</button>' +
          '<button type="button" id="loginAbaCriar" class="login__aba" role="tab" aria-selected="false" aria-controls="loginFormCriar" data-modo="criar" tabindex="-1">Criar conta</button>' +
        '</div>' +

        '<p class="login__aviso" id="loginAviso" role="alert" aria-live="assertive" aria-atomic="true"></p>' +

        '<form class="login__form" id="loginFormEntrar" role="tabpanel" aria-labelledby="loginAbaEntrar" novalidate>' +
          '<div class="login__campo">' +
            '<label for="loginEmail">E-mail</label>' +
            '<div class="login__entrada">' +
              '<input id="loginEmail" name="email" type="email" inputmode="email" autocomplete="email" spellcheck="false" placeholder="voce@exemplo.com" required>' +
            '</div>' +
          '</div>' +
          '<div class="login__campo">' +
            '<label for="loginSenha">Senha</label>' +
            '<div class="login__entrada">' +
              '<input id="loginSenha" name="senha" type="password" autocomplete="current-password" placeholder="mínimo 6 caracteres" required minlength="6">' +
              '<button type="button" class="login__olho" data-olho="loginSenha" aria-pressed="false" aria-label="Mostrar senha">ver</button>' +
            '</div>' +
          '</div>' +
          '<button class="login__enviar" type="submit" data-rotulo="Entrar">Entrar</button>' +
        '</form>' +

        '<form class="login__form" id="loginFormCriar" role="tabpanel" aria-labelledby="loginAbaCriar" novalidate hidden>' +
          '<p class="login__dica">Conta de <b>aluno(a)</b> da Faculdade Serra Dourada. Visitante? Use “Entrar como visitante”, lá embaixo.</p>' +
          '<div class="login__campo">' +
            '<label for="loginNome">Nome completo</label>' +
            '<div class="login__entrada">' +
              '<input id="loginNome" name="nome" type="text" autocomplete="name" maxlength="80" placeholder="Seu nome e sobrenome" required>' +
            '</div>' +
          '</div>' +
          campo('loginApelidoCriar', 'apelido', 'Apelido no jogo', 'text', 'maxlength="18" autocomplete="nickname" placeholder="aparece no ranking"') +
          campo('loginRa', 'ra', 'RA', 'text', 'inputmode="numeric" maxlength="12" placeholder="só números"') +
          camposAcademicos('Criar') +
          '<div class="login__campo">' +
            '<label for="loginEmailCriar">E-mail</label>' +
            '<div class="login__entrada">' +
              '<input id="loginEmailCriar" name="email" type="email" inputmode="email" autocomplete="email" spellcheck="false" placeholder="voce@exemplo.com" required>' +
            '</div>' +
          '</div>' +
          '<div class="login__campo">' +
            '<label for="loginSenhaCriar">Senha</label>' +
            '<div class="login__entrada">' +
              '<input id="loginSenhaCriar" name="senha" type="password" autocomplete="new-password" placeholder="mínimo 6 caracteres" required minlength="6">' +
              '<button type="button" class="login__olho" data-olho="loginSenhaCriar" aria-pressed="false" aria-label="Mostrar senha">ver</button>' +
            '</div>' +
          '</div>' +
          '<div class="login__campo">' +
            '<label for="loginSenhaConf">Confirmar senha</label>' +
            '<div class="login__entrada">' +
              '<input id="loginSenhaConf" name="confirmacao" type="password" autocomplete="new-password" placeholder="repita a senha" required minlength="6">' +
              '<button type="button" class="login__olho" data-olho="loginSenhaConf" aria-pressed="false" aria-label="Mostrar senha">ver</button>' +
            '</div>' +
          '</div>' +
          aceites('Criar') +
          '<button class="login__enviar" type="submit" data-rotulo="Criar conta">Criar conta</button>' +
        '</form>' +

        // visitante: sem senha, com contato para a equipe da faculdade
        '<form class="login__form" id="loginFormVisitante" aria-labelledby="loginTitulo" novalidate hidden>' +
          '<button type="button" class="login__voltar" data-voltar>← voltar</button>' +
          '<p class="login__dica">Quer conhecer a faculdade e os cursos? Jogue sem senha. A equipe da Serra Dourada pode falar com você pelo e-mail ou WhatsApp.</p>' +
          campo('loginNomeVis', 'nome', 'Nome completo', 'text', 'autocomplete="name" maxlength="80" placeholder="Seu nome e sobrenome"') +
          campo('loginApelidoVis', 'apelido', 'Apelido no jogo', 'text', 'maxlength="18" autocomplete="nickname" placeholder="aparece no ranking"') +
          campo('loginEmailVis', 'email', 'E-mail', 'email', 'inputmode="email" autocomplete="email" spellcheck="false" maxlength="120" placeholder="voce@exemplo.com"') +
          campo('loginWhats', 'whatsapp', 'WhatsApp', 'tel', 'inputmode="tel" autocomplete="tel" maxlength="20" placeholder="(94) 9 9999-9999"') +
          '<div class="login__campo">' +
            '<label for="loginCurso">Curso de interesse</label>' +
            '<div class="login__entrada"><select id="loginCurso" name="curso"></select></div>' +
          '</div>' +
          aceites('Vis') +
          '<button class="login__enviar" type="submit" data-rotulo="Entrar como visitante">Entrar como visitante</button>' +
        '</form>' +

        // conta que entrou sem cadastro de aluno (ex.: criada antes do cadastro existir)
        '<form class="login__form" id="loginFormCompletar" aria-labelledby="loginTitulo" novalidate hidden>' +
          '<p class="login__dica">Falta pouco: complete seu cadastro de aluno(a) para participar do ranking.</p>' +
          campo('loginNomeComp', 'nome', 'Nome completo', 'text', 'autocomplete="name" maxlength="80"') +
          campo('loginApelidoComp', 'apelido', 'Apelido no jogo', 'text', 'maxlength="18" autocomplete="nickname" placeholder="aparece no ranking"') +
          campo('loginRaComp', 'ra', 'RA', 'text', 'inputmode="numeric" maxlength="12" placeholder="só números"') +
          camposAcademicos('Comp') +
          aceites('Comp') +
          '<button class="login__enviar" type="submit" data-rotulo="Salvar cadastro">Salvar cadastro</button>' +
          '<button type="button" class="login__voltar" data-voltar>← entrar com outra conta</button>' +
        '</form>' +

        '<footer class="login__rodape" id="loginRodape">' +
          '<button type="button" class="login__visitante" id="loginVisitante">Entrar como visitante</button>' +
          '<small class="login__nota">Visitante: sem senha. Informe e-mail e WhatsApp para a equipe da faculdade falar com você.</small>' +
          '<button type="button" class="login__visitante" id="loginSemCadastro" hidden>Jogar sem cadastro (não entra no ranking)</button>' +
          '<button type="button" class="login__visitante" id="loginFechar" hidden>Agora não</button>' +
        '</footer>' +
      '</div>';

    (document.body || document.documentElement).appendChild(root);

    el.root = root;
    el.card = root.querySelector('.login__card');
    el.aviso = root.querySelector('#loginAviso');

    el.abaEntrar = root.querySelector('#loginAbaEntrar');
    el.abaCriar = root.querySelector('#loginAbaCriar');
    el.formEntrar = root.querySelector('#loginFormEntrar');
    el.formCriar = root.querySelector('#loginFormCriar');

    el.emailEntrar = root.querySelector('#loginEmail');
    el.senhaEntrar = root.querySelector('#loginSenha');
    el.btnEntrar = el.formEntrar.querySelector('.login__enviar');

    el.nomeCriar = root.querySelector('#loginNome');
    el.emailCriar = root.querySelector('#loginEmailCriar');
    el.senhaCriar = root.querySelector('#loginSenhaCriar');
    el.confCriar = root.querySelector('#loginSenhaConf');
    el.btnCriar = el.formCriar.querySelector('.login__enviar');

    el.visitar = root.querySelector('#loginVisitante');
    el.formVis = root.querySelector('#loginFormVisitante');
    el.btnVis = el.formVis.querySelector('.login__enviar');
    el.formComp = root.querySelector('#loginFormCompletar');
    el.btnComp = el.formComp.querySelector('.login__enviar');
    el.abas = root.querySelector('.login__abas');
    el.continuarBox = root.querySelector('#loginContinuarBox');
    el.continuar = root.querySelector('#loginContinuar');
    el.semCadastro = root.querySelector('#loginSemCadastro');
    el.fecharBtn = root.querySelector('#loginFechar');
    el.titulo = root.querySelector('#loginTitulo');
    el.sub = root.querySelector('.login__sub');
    const cursos = (DL.Cursos || []).map(function (c) { return '<option value="' + c.id + '">' + c.nome + '</option>'; }).join('');
    root.querySelector('#loginCurso').innerHTML = '<option value="">Escolha um curso…</option>' + cursos;
    if (DL.Academico) {
      DL.Academico.selecionar(el.formCriar.elements.curso, el.formCriar.elements.periodo);
      el.academicoComp = DL.Academico.selecionar(el.formComp.elements.curso, el.formComp.elements.periodo);
    }
    el.olhos = Array.prototype.slice.call(root.querySelectorAll('[data-olho]'));
    el.senhas = [el.senhaEntrar, el.senhaCriar, el.confCriar];
    el.campos = Array.prototype.slice.call(root.querySelectorAll('input, select'));

    root.addEventListener('click', aoClicar);
    root.addEventListener('input', aoDigitar);
    root.addEventListener('submit', aoSubmeter);
  }

  /* ---------- abrir / fechar ---------- */
  function abrir(onSuccess, opcoes) {
    montar();
    const o = opcoes || {};
    if (st.aberto) {
      if (typeof onSuccess === 'function') st.onSuccess = onSuccess;
      focar(st.modo === 'entrar' ? el.emailEntrar : el.nomeCriar);
      return;
    }

    st.aberto = true;
    st.onSuccess = typeof onSuccess === 'function' ? onSuccess : null;
    st.fechavel = !!o.fechavel;
    st.aoFechar = typeof o.aoFechar === 'function' ? o.aoFechar : null;
    st.focoAntes = document.activeElement;
    st.seq++;

    carregando(false);
    trocarModo('entrar', false);
    limparAviso();
    if (o.motivo) aviso(o.motivo, 'ok');
    el.fecharBtn.hidden = !st.fechavel;
    el.semCadastro.hidden = true;
    // quem já tem cadastro neste aparelho só continua
    const perfil = DL.Perfil && DL.Perfil.atual();
    el.continuarBox.hidden = !perfil;
    if (perfil) document.getElementById('loginContinuarNome').textContent = perfil.apelido;

    el.root.inert = false;
    el.root.setAttribute('aria-hidden', 'false');
    el.root.classList.add('is-open');
    document.body.classList.add('login-on');
    focar(perfil ? el.continuar : el.emailEntrar);
  }

  // "Agora não" / Esc (só quando aberto de dentro do jogo)
  function fecharPeloJogador() {
    const cb = st.aoFechar;
    fechar();
    if (cb) { try { cb(); } catch (e) { console.error('[Login] aoFechar falhou:', e); } }
  }

  function fechar() {
    if (!el.root || !st.aberto) return;
    st.aberto = false;
    st.onSuccess = null;
    st.aoFechar = null;
    st.conta = null;
    st.seq++; // respostas pendentes não vão mais mexer na tela
    st.enviando = false;

    el.root.classList.remove('is-open');
    el.root.setAttribute('aria-hidden', 'true');
    el.root.inert = true;
    document.body.classList.remove('login-on');

    carregando(false);
    limparAviso();
    resetarSenhas();
    el.campos.forEach(function (campo) { campo.removeAttribute('aria-invalid'); });

    const antes = st.focoAntes;
    st.focoAntes = null;
    if (antes && antes !== document.body && document.contains(antes) && typeof antes.focus === 'function') {
      try { antes.focus(); } catch (e) { /* o elemento de antes pode ter sumido */ }
    }
  }

  function concluir(usuario) {
    const cb = st.onSuccess;
    fechar();
    if (cb) {
      try { cb(usuario); } catch (e) { console.error('[Login] onSuccess falhou:', e); }
    }
    if (usuario && DL.Save && DL.game && typeof DL.game.restaurarSave === 'function') {
      const local = typeof DL.Save.local === 'function' ? DL.Save.local() : null;
      if (local && local.intro_concluida === true) {
        DL.game.restaurarSave(local);
      } else if (typeof DL.Save.carrega === 'function') {
        Promise.resolve(DL.Save.carrega()).then((save) => {
          if (save && save.intro_concluida === true) DL.game.restaurarSave(save);
        }).catch(() => {});
      }
    }
  }

  /* ---------- abas e senhas ---------- */
  const MODOS = {
    entrar: { titulo: 'Sua conta', sub: 'Entre para salvar seu progresso ou crie uma conta nova.' },
    criar: { titulo: 'Sua conta', sub: 'Entre para salvar seu progresso ou crie uma conta nova.' },
    visitante: { titulo: 'Sou visitante', sub: 'Conheça a faculdade, resolva os desafios e entre no ranking.' },
    completar: { titulo: 'Seu cadastro', sub: 'Só mais alguns dados para participar do ranking.' },
  };
  function trocarModo(modo, focarPrimeiro) {
    if (!MODOS[modo]) return;
    st.modo = modo;
    const entrar = modo === 'entrar', criar = modo === 'criar', abas = entrar || criar;

    el.abaEntrar.setAttribute('aria-selected', entrar ? 'true' : 'false');
    el.abaCriar.setAttribute('aria-selected', criar ? 'true' : 'false');
    el.abaEntrar.tabIndex = entrar ? 0 : -1;
    el.abaCriar.tabIndex = criar ? 0 : -1;
    el.formEntrar.hidden = !entrar;
    el.formCriar.hidden = !criar;
    el.formVis.hidden = modo !== 'visitante';
    el.formComp.hidden = modo !== 'completar';
    el.abas.hidden = !abas;
    el.visitar.hidden = !abas;
    el.visitar.nextElementSibling.hidden = !abas;
    if (!abas) el.continuarBox.hidden = true;
    el.titulo.textContent = MODOS[modo].titulo;
    el.sub.textContent = MODOS[modo].sub;

    // o nome escolhido no primeiro acesso (ui/primeiro-acesso.js) já vem como apelido, se o campo estiver vazio
    const PF = window.DL && window.DL.Prefs, nomePA = PF && PF.nome ? PF.nome() : '';
    if (nomePA) [el.formCriar, el.formVis, el.formComp].forEach((f) => {
      const a = f && f.elements && f.elements.apelido;
      if (a && !a.value) a.value = nomePA;
    });

    limparAviso();
    const primeiro = { entrar: el.emailEntrar, criar: el.nomeCriar, visitante: el.formVis.elements.nome, completar: el.formComp.elements.apelido }[modo];
    if (focarPrimeiro !== false) focar(primeiro);
  }

  function alternarSenha(botao) {
    const input = document.getElementById(botao.getAttribute('data-olho'));
    if (!input) return;
    const mostrando = input.type === 'text';
    input.type = mostrando ? 'password' : 'text';
    botao.setAttribute('aria-pressed', mostrando ? 'false' : 'true');

    const label = input.labels && input.labels[0] ? input.labels[0].textContent.trim() : 'Senha';
    botao.setAttribute('aria-label', (mostrando ? 'Mostrar ' : 'Ocultar ') + label.toLowerCase());
    botao.textContent = mostrando ? 'ver' : 'ocultar';

    focar(input);
    const fim = input.value.length;
    try { input.setSelectionRange(fim, fim); } catch (e) { /* alguns tipos não aceitam seleção */ }
  }

  function resetarSenhas() {
    el.senhas.forEach(function (input) { input.value = ''; });
    el.olhos.forEach(function (botao) {
      const input = document.getElementById(botao.getAttribute('data-olho'));
      if (input) input.type = 'password';
      botao.setAttribute('aria-pressed', 'false');
      const label = input && input.labels && input.labels[0] ? input.labels[0].textContent.trim() : 'Senha';
      botao.setAttribute('aria-label', 'Mostrar ' + label.toLowerCase());
      botao.textContent = 'ver';
    });
  }

  /* ---------- mensagens, foco e carregamento ---------- */
  function aviso(texto, tipo) {
    el.aviso.textContent = texto || '';
    el.aviso.className = 'login__aviso' + (tipo ? ' is-' + tipo : '');
  }

  function limparAviso() {
    aviso('', '');
  }

  function focar(campo) {
    if (!campo) return;
    try { campo.focus({ preventScroll: false }); } catch (e) { campo.focus(); }
  }

  function marcar(campo, valido) {
    if (valido) campo.removeAttribute('aria-invalid');
    else campo.setAttribute('aria-invalid', 'true');
  }

  function carregando(ligado, rotulo) {
    st.enviando = !!ligado;
    el.card.setAttribute('aria-busy', ligado ? 'true' : 'false');

    el.btnEntrar.disabled = !!ligado;
    el.btnCriar.disabled = !!ligado;
    el.btnVis.disabled = !!ligado;
    el.btnComp.disabled = !!ligado;
    el.continuar.disabled = !!ligado;
    el.abaEntrar.disabled = !!ligado;
    el.abaCriar.disabled = !!ligado;
    el.visitar.disabled = !!ligado;
    el.olhos.forEach(function (botao) { botao.disabled = !!ligado; });

    el.btnEntrar.textContent = ligado && st.modo === 'entrar' ? (rotulo || 'Entrando…') : (el.btnEntrar.getAttribute('data-rotulo') || 'Entrar');
    el.btnCriar.textContent = ligado && st.modo === 'criar' ? (rotulo || 'Criando conta…') : (el.btnCriar.getAttribute('data-rotulo') || 'Criar conta');
    el.btnVis.textContent = ligado && st.modo === 'visitante' ? (rotulo || 'Salvando…') : el.btnVis.getAttribute('data-rotulo');
    el.btnComp.textContent = ligado && st.modo === 'completar' ? (rotulo || 'Salvando…') : el.btnComp.getAttribute('data-rotulo');
  }

  function formularioAtivo() {
    return { criar: el.formCriar, visitante: el.formVis, completar: el.formComp }[st.modo] || el.formEntrar;
  }

  // o Tab não escapa para os botões do jogo atrás do card
  function focaveis() {
    const lista = el.root.querySelectorAll('button, input, select, a[href], [tabindex]:not([tabindex="-1"])');
    return Array.prototype.filter.call(lista, function (no) {
      return !no.disabled && no.tabIndex !== -1 && !perto(no, '[hidden]');
    });
  }

  function enviar(form) {
    if (st.enviando) return;
    if (form === el.formCriar) enviarCriar();
    else if (form === el.formVis) enviarVisitante();
    else if (form === el.formComp) enviarCompletar();
    else enviarEntrar();
  }

  /* ---------- evento: Entrar ---------- */
  function enviarEntrar() {
    const email = el.emailEntrar.value.trim();
    if (!EMAIL_RE.test(email)) {
      marcar(el.emailEntrar, false);
      focar(el.emailEntrar);
      aviso('Digite um e-mail válido. Exemplo: voce@exemplo.com.', 'erro');
      return;
    }
    marcar(el.emailEntrar, true);

    const senha = el.senhaEntrar.value;
    if (senha.length < MIN_SENHA) {
      marcar(el.senhaEntrar, false);
      focar(el.senhaEntrar);
      aviso('A senha precisa ter pelo menos ' + MIN_SENHA + ' caracteres.', 'erro');
      return;
    }
    marcar(el.senhaEntrar, true);
    limparAviso();

    const seq = ++st.seq;
    carregando(true, 'Entrando…');

    supa().then(function (s) {
      if (seq !== st.seq || !st.aberto) return null;
      if (!s || !s.client) {
        carregando(false);
        aviso(MSG_OFFLINE, 'erro');
        return null;
      }
      return s.client.auth.signInWithPassword({ email: email, password: senha }).then(function (r) {
        if (r && r.error) throw r.error;
        const usuario = r && r.data && r.data.user;
        if (!usuario) throw new Error('login sem usuário na resposta');
        return depoisDeEntrar(usuario, seq);
      });
    }).catch(function (e) {
      if (seq !== st.seq) return;
      carregando(false);
      aviso(traduzErro(e), 'erro');
    });
  }

  /* ---------- evento: Criar conta ---------- */
  function enviarCriar() {
    const nome = el.nomeCriar.value.trim();
    if (nome.length < MIN_NOME) {
      marcar(el.nomeCriar, false);
      focar(el.nomeCriar);
      aviso('Digite seu nome (pelo menos ' + MIN_NOME + ' letras).', 'erro');
      return;
    }
    marcar(el.nomeCriar, true);

    const email = el.emailCriar.value.trim();
    if (!EMAIL_RE.test(email)) {
      marcar(el.emailCriar, false);
      focar(el.emailCriar);
      aviso('Digite um e-mail válido. Exemplo: voce@exemplo.com.', 'erro');
      return;
    }
    marcar(el.emailCriar, true);

    const senha = el.senhaCriar.value;
    if (senha.length < MIN_SENHA) {
      marcar(el.senhaCriar, false);
      focar(el.senhaCriar);
      aviso('A senha precisa ter pelo menos ' + MIN_SENHA + ' caracteres.', 'erro');
      return;
    }
    marcar(el.senhaCriar, true);

    const confirmacao = el.confCriar.value;
    if (confirmacao !== senha) {
      marcar(el.confCriar, false);
      focar(el.confCriar);
      aviso('As senhas não conferem. Digite a mesma senha nos dois campos.', 'erro');
      return;
    }
    marcar(el.confCriar, true);

    // cadastro de aluno (apelido, RA, termos): regras em DL.Perfil
    const campos = camposDe(el.formCriar);
    campos.email = email;
    const erroCadastro = DL.Perfil && DL.Perfil.validar('aluno', campos);
    if (erroCadastro) { problema(el.formCriar, erroCadastro); return; }
    const tag = DL.Academico && DL.Academico.normalizar(campos);
    if (!tag || !tag.curso) { problema(el.formCriar, { campo: 'periodo', msg: 'Escolha seu curso e um período válido.' }); return; }
    const aluno = DL.Perfil ? DL.Perfil.dados('aluno', campos) : null;
    limparAviso();

    const seq = ++st.seq;
    carregando(true, 'Criando conta…');

    supa().then(function (s) {
      if (seq !== st.seq || !st.aberto) return null;
      if (!s || !s.client) {
        carregando(false);
        aviso(MSG_OFFLINE, 'erro');
        return null;
      }
      return s.client.auth.signUp({
        email: email,
        password: senha,
        // o cadastro vai junto: se a confirmação de e-mail estiver ligada, ele é salvo no primeiro login
        options: { data: Object.assign(aluno ? { nome: nome, apelido: aluno.apelido, tipo: 'aluno', ra: aluno.ra, aceite: aluno.aceiteTermos } : { nome: nome }, tag) },
      }).then(function (r) {
        if (r && r.error) throw r.error;
        const dados = (r && r.data) || {};
        const usuario = dados.user;
        const sessao = dados.session;

        if (sessao && usuario) {
          if (DL.Academico) DL.Academico.carregar(usuario);
          return salvarCadastro(aluno, usuario, seq);
        }
        if (usuario) {
          // confirmação de e-mail ativada: a conta existe, mas só entra depois de confirmar
          carregando(false);
          trocarModo('entrar', false);
          el.emailEntrar.value = email;
          aviso('Conta criada! Enviamos um link de confirmação para ' + email + '. Confirme o e-mail e depois entre aqui.', 'ok');
          focar(el.emailEntrar);
          return;
        }
        throw new Error('cadastro sem resposta do servidor');
      });
    }).catch(function (e) {
      if (seq !== st.seq) return;
      carregando(false);
      aviso(traduzErro(e), 'erro');
    });
  }

  /* ---------- cadastro (DL.Perfil) ---------- */
  // grava o perfil na conta da sessão e entra. Se o servidor recusar, oferece jogar sem cadastro.
  function salvarCadastro(dados, usuario, seq) {
    if (!dados || !DL.Perfil) { concluir(usuario); return null; }
    carregando(true, 'Salvando…');
    return DL.Perfil.salvar(dados).then(function () {
      if (seq !== st.seq || !st.aberto) return;
      concluir(usuario);
    }).catch(function (e) {
      if (seq !== st.seq) return;
      console.warn('[Login] cadastro não salvo:', e && e.message);
      carregando(false);
      if (usuario && st.modo === 'criar') { st.conta = usuario; trocarModo('completar', false); preencherCompletar(usuario, dados); }
      aviso('Não foi possível salvar seu cadastro agora. Tente de novo em instantes.', 'erro');
      el.semCadastro.hidden = false;
    });
  }

  // entrou numa conta: usa o cadastro dela; se não tiver, salva o que veio do "Criar conta" ou pede para completar
  function depoisDeEntrar(usuario, seq) {
    if (DL.Academico) DL.Academico.carregar(usuario);
    if (!DL.Perfil) { concluir(usuario); return null; }
    return Promise.resolve(DL.Perfil.trocouConta(usuario)).then(function () { return DL.Perfil.daConta(usuario); }).then(function (perfil) {
      if (seq !== st.seq || !st.aberto) return null;
      if (perfil) { concluir(usuario); return null; }
      const meta = usuario.user_metadata || {};
      if (meta.tipo === 'aluno' && meta.apelido && meta.ra && meta.aceite) {
        return salvarCadastro(DL.Perfil.dados('aluno', { nome: meta.nome, apelido: meta.apelido, ra: meta.ra, email: usuario.email }), usuario, seq);
      }
      carregando(false);
      st.conta = usuario;
      trocarModo('completar', true);
      preencherCompletar(usuario, null);
      aviso('Falta pouco: complete seu cadastro de aluno(a).', 'ok');
      return null;
    });
  }

  function preencherCompletar(usuario, dados) {
    const f = el.formComp.elements, meta = (usuario && usuario.user_metadata) || {};
    if (el.academicoComp) el.academicoComp(meta);
    if (!f.nome.value) f.nome.value = (dados && dados.nome) || meta.nome || '';
    if (!f.apelido.value) f.apelido.value = (dados && dados.apelido) || meta.apelido || '';
    if (!f.ra.value) f.ra.value = (dados && dados.ra) || meta.ra || '';
  }

  function enviarCompletar() {
    const campos = camposDe(el.formComp);
    const erro = DL.Perfil.validar('aluno', campos);
    if (erro) { problema(el.formComp, erro); return; }
    const tag = DL.Academico && DL.Academico.normalizar(campos);
    if (!tag || !tag.curso) { problema(el.formComp, { campo: 'periodo', msg: 'Escolha seu curso e um período válido.' }); return; }
    if (st.conta && st.conta.email) campos.email = st.conta.email;
    limparAviso();
    const seq = ++st.seq;
    carregando(true, 'Salvando…');
    DL.Academico.salvar(tag, st.conta && st.conta.id).then(function () {
      if (seq !== st.seq || !st.aberto) return;
      return salvarCadastro(DL.Perfil.dados('aluno', campos), st.conta, seq);
    }).catch(function (e) {
      if (seq !== st.seq) return;
      carregando(false);
      aviso(e.message || 'Não foi possível salvar sua tag.', 'erro');
    });
  }

  /* ---------- visitante (sem senha) ---------- */
  function visitante() {
    if (st.enviando) return;
    trocarModo('visitante', true);
  }

  function enviarVisitante() {
    if (!DL.Perfil) { concluir(null); return; }
    const campos = camposDe(el.formVis);
    const erro = DL.Perfil.validar('visitante', campos);
    if (erro) { problema(el.formVis, erro); return; }
    limparAviso();
    const seq = ++st.seq;
    carregando(true, 'Salvando…');
    // o visitante não fica preso à conta de outra pessoa: se havia uma conta com e-mail aberta, troca por
    // uma sessão anônima nova. Offline, o cadastro fica só neste aparelho.
    supa().then(function (s) {
      if (!s || !s.client) return null;
      return s.client.auth.getSession().then(function (r) {
        const u = r && r.data && r.data.session && r.data.session.user;
        if (u && u.is_anonymous) return u;
        return (u ? s.client.auth.signOut() : Promise.resolve()).then(function () {
          return s.client.auth.signInAnonymously().then(function (a) { if (a.error) throw a.error; return a.data.user; });
        });
      }).then(function (u) { return DL.Perfil.trocouConta(u); });
    }).then(function () {
      if (seq !== st.seq || !st.aberto) return null;
      return salvarCadastro(DL.Perfil.dados('visitante', campos), null, seq);
    }).catch(function (e) {
      if (seq !== st.seq) return;
      carregando(false);
      aviso(traduzErro(e), 'erro');
      el.semCadastro.hidden = false;
    });
  }

  /* ---------- eventos ---------- */
  function aoClicar(ev) {
    const alvo = ev.target;
    const olho = perto(alvo, '[data-olho]');
    if (olho) { alternarSenha(olho); return; }

    const aba = perto(alvo, '[data-modo]');
    if (aba) {
      if (!st.enviando && aba.getAttribute('data-modo') !== st.modo) trocarModo(aba.getAttribute('data-modo'), true);
      return;
    }

    if (perto(alvo, '#loginVisitante')) {
      if (!st.enviando) visitante();
      return;
    }
    if (perto(alvo, '[data-voltar]')) { if (!st.enviando) { st.conta = null; trocarModo('entrar', true); } return; }
    if (perto(alvo, '#loginContinuar')) { if (!st.enviando) concluir(null); return; }
    if (perto(alvo, '#loginSemCadastro')) { if (!st.enviando) concluir(null); return; }
    if (perto(alvo, '#loginFechar')) { if (!st.enviando) fecharPeloJogador(); }
  }

  function aoDigitar(ev) {
    if (ev.target && ev.target.removeAttribute) ev.target.removeAttribute('aria-invalid');
  }

  function aoSubmeter(ev) {
    ev.preventDefault();
    if (st.enviando) return;
    if (ev.target === el.formCriar) enviarCriar();
    else if (ev.target === el.formEntrar) enviarEntrar();
    else if (ev.target === el.formVis) enviarVisitante();
    else if (ev.target === el.formComp) enviarCompletar();
  }

  // Captura no window: o jogo (e o menu) não recebem keydown enquanto o login está aberto.
  // A digitação segue pelo comportamento padrão do navegador; o Enter é enviado aqui.
  function aoTeclar(ev) {
    if (!st.aberto || !el.root) return;

    if (ev.key === 'Enter' || ev.code === 'NumpadEnter') {
      const alvo = ev.target;
      const form = formularioAtivo();
      const ehBotao = perto(alvo, 'button, a, [role="tab"]');
      const noForm = alvo && (alvo === form || alvo.form === form);
      if (!ehBotao && alvo.tagName !== 'SELECT' && noForm && !st.enviando && form) {
        ev.preventDefault();
        enviar(form);
      }
    } else if (ev.key === 'Tab') {
      const lista = focaveis();
      if (lista.length) {
        const atual = lista.indexOf(document.activeElement);
        if (ev.shiftKey && atual <= 0) {
          ev.preventDefault();
          focar(lista[lista.length - 1]);
        } else if (!ev.shiftKey && (atual === -1 || atual === lista.length - 1)) {
          ev.preventDefault();
          focar(lista[0]);
        }
      }
    } else if (ev.key === 'Escape') {
      // com opcoes.fechavel (como na chegada à faculdade), Esc = "Agora não"
      ev.preventDefault();
      if (st.fechavel && !st.enviando) fecharPeloJogador();
    }

    ev.stopImmediatePropagation();
  }

  window.addEventListener('keydown', aoTeclar, true);

  /* ---------- API ---------- */
  DL.Login = {
    abrir: abrir,
    fechar: fechar,
    get aberto() { return st.aberto; },
  };
})();
