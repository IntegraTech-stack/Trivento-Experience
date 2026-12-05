/* Venti Experience — tela de LOGIN e CRIAÇÃO DE CONTA (assets/js/ui/login.js + assets/css/login.css).

   A tela sobe SOBRE o menu (as nuvens continuam animando atrás) e conversa com o Supabase do jogo
   (DL.Supa, assets/js/api/supabase.js). API pública:

     DL.Login.abrir(onSuccess) → mostra a tela; onSuccess(usuario) é chamado ao entrar ou criar conta
                                 (usuario = null em "Entrar como visitante")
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

  /* ---------- estado e elementos ---------- */
  const st = {
    aberto: false,
    modo: 'entrar',
    enviando: false,
    seq: 0,          // invalida respostas que chegam depois de fechar (ou de outra tentativa)
    onSuccess: null,
    focoAntes: null,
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
          '<div class="login__campo">' +
            '<label for="loginNome">Nome</label>' +
            '<div class="login__entrada">' +
              '<input id="loginNome" name="nome" type="text" autocomplete="name" maxlength="60" placeholder="Como quer ser chamado(a)?" required>' +
            '</div>' +
          '</div>' +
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
          '<button class="login__enviar" type="submit" data-rotulo="Criar conta">Criar conta</button>' +
        '</form>' +

        '<footer class="login__rodape">' +
          '<button type="button" class="login__visitante" id="loginVisitante">Entrar como visitante</button>' +
          '<small class="login__nota">Visitante: o progresso fica salvo só neste navegador.</small>' +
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
    el.olhos = Array.prototype.slice.call(root.querySelectorAll('[data-olho]'));
    el.senhas = [el.senhaEntrar, el.senhaCriar, el.confCriar];
    el.campos = [el.emailEntrar, el.senhaEntrar, el.nomeCriar, el.emailCriar, el.senhaCriar, el.confCriar];

    root.addEventListener('click', aoClicar);
    root.addEventListener('input', aoDigitar);
    root.addEventListener('submit', aoSubmeter);
  }

  /* ---------- abrir / fechar ---------- */
  function abrir(onSuccess) {
    montar();
    if (st.aberto) {
      if (typeof onSuccess === 'function') st.onSuccess = onSuccess;
      focar(st.modo === 'entrar' ? el.emailEntrar : el.nomeCriar);
      return;
    }

    st.aberto = true;
    st.onSuccess = typeof onSuccess === 'function' ? onSuccess : null;
    st.focoAntes = document.activeElement;
    st.seq++;

    carregando(false);
    trocarModo('entrar', false);
    limparAviso();

    el.root.inert = false;
    el.root.setAttribute('aria-hidden', 'false');
    el.root.classList.add('is-open');
    document.body.classList.add('login-on');
    focar(el.emailEntrar);
  }

  function fechar() {
    if (!el.root || !st.aberto) return;
    st.aberto = false;
    st.onSuccess = null;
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
  }

  /* ---------- abas e senhas ---------- */
  function trocarModo(modo, focarPrimeiro) {
    if (modo !== 'entrar' && modo !== 'criar') return;
    st.modo = modo;
    const entrar = modo === 'entrar';

    el.abaEntrar.setAttribute('aria-selected', entrar ? 'true' : 'false');
    el.abaCriar.setAttribute('aria-selected', entrar ? 'false' : 'true');
    el.abaEntrar.tabIndex = entrar ? 0 : -1;
    el.abaCriar.tabIndex = entrar ? -1 : 0;
    el.formEntrar.hidden = !entrar;
    el.formCriar.hidden = entrar;

    limparAviso();
    if (focarPrimeiro !== false) focar(entrar ? el.emailEntrar : el.nomeCriar);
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
    el.abaEntrar.disabled = !!ligado;
    el.abaCriar.disabled = !!ligado;
    el.visitar.disabled = !!ligado;
    el.olhos.forEach(function (botao) { botao.disabled = !!ligado; });

    el.btnEntrar.textContent = ligado && st.modo === 'entrar' ? (rotulo || 'Entrando…') : (el.btnEntrar.getAttribute('data-rotulo') || 'Entrar');
    el.btnCriar.textContent = ligado && st.modo === 'criar' ? (rotulo || 'Criando conta…') : (el.btnCriar.getAttribute('data-rotulo') || 'Criar conta');
  }

  function formularioAtivo() {
    return st.modo === 'criar' ? el.formCriar : el.formEntrar;
  }

  // o Tab não escapa para os botões do jogo atrás do card
  function focaveis() {
    const lista = el.root.querySelectorAll('button, input, a[href], [tabindex]:not([tabindex="-1"])');
    return Array.prototype.filter.call(lista, function (no) {
      return !no.disabled && no.tabIndex !== -1 && !perto(no, '[hidden]');
    });
  }

  function enviar(form) {
    if (st.enviando) return;
    if (st.modo === 'criar' && form === el.formCriar) enviarCriar();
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
        concluir(usuario);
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
        options: { data: { nome: nome } },
      }).then(function (r) {
        if (r && r.error) throw r.error;
        const dados = (r && r.data) || {};
        const usuario = dados.user;
        const sessao = dados.session;

        if (sessao && usuario) {
          concluir(usuario);
          return;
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

  /* ---------- visitante ---------- */
  function visitante() {
    if (st.enviando) return;
    // "sem login": o jogo continua com o progresso local. Se havia uma sessão online,
    // ela segue como está — o visitante não apaga dados de ninguém.
    concluir(null);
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
    }
  }

  function aoDigitar(ev) {
    if (ev.target && ev.target.removeAttribute) ev.target.removeAttribute('aria-invalid');
  }

  function aoSubmeter(ev) {
    ev.preventDefault();
    if (st.enviando) return;
    if (ev.target === el.formCriar) enviarCriar();
    else if (ev.target === el.formEntrar) enviarEntrar();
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
      if (!ehBotao && noForm && !st.enviando && form) {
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
      // Login é obrigatório antes de abrir as nuvens (ou use "Entrar como visitante")
      ev.preventDefault();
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
