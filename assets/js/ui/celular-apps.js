(() => {
  'use strict';
  const DL = window.DL, game = DL && DL.game;
  const home = document.getElementById('phoneHome'), view = document.getElementById('phoneAppView');
  const header = document.getElementById('phoneHeader'), title = document.getElementById('phoneTitle');
  const subtitle = document.getElementById('phoneSubtitle'), back = document.getElementById('phoneBack');
  const screen = document.querySelector('.phone__screen');
  const close = document.getElementById('phoneClose');
  if (!DL || !game || !home || !view || !header || !title || !subtitle || !back || !screen || !close)
    throw new Error('Interface dos aplicativos do celular incompleta.');

  // Largura de celular em pé para o portal (layout mobile dele); a altura acompanha a tela do celular.
  const navViewport = { width: 400, height: 680 };
  let navFrameObserver = null;
  let navFrameResizeHandler = null;
  const keys = { friends: 'venti-phone-friends-v1', reports: 'venti-phone-reports-v1' };
  let stopApp = null; // desliga o que o app aberto deixou ligado (ex.: o chat ao vivo)
  const apps = {
    tarefas: ['Tarefas', 'Atividades dos cursos', tasks],
    online: ['Jogadores Online', 'Quem está jogando agora', () => {
      if (!DL.JogadoresOnline) { view.appendChild(notice('A lista de jogadores não está disponível agora.', true)); return; }
      stopApp = DL.JogadoresOnline.montar(view);
    }],
    amigos: ['Amigos', 'Contatos e quem está online', friends],
    room: ['Trivento Room', 'Videochamada no jogo', () => {
      // A sala fica num bloco próprio (não é apagado ao trocar de app): a chamada e o vídeo continuam.
      if (!DL.Room) { view.appendChild(notice('A videochamada não está disponível agora.', true)); return; }
      view.hidden = true;
      DL.Room.mostrar();
      stopApp = () => DL.Room.esconder();
    }],
    chat: ['Chat global', 'Todos os jogadores', chat],
    suporte: ['Suporte', 'Protótipo local', support],
    nav: ['NAV', 'Portal do aluno', nav],
    temas: ['Temas', 'Personalize seu celular', temas],
    // as mesmas opções da tela de configuração do primeiro acesso (ui/primeiro-acesso.js); grava na hora
    config: ['Configurações', 'Letras, botões e som', () => {
      if (!DL.PrimeiroAcesso) { view.appendChild(notice('As configurações não estão disponíveis agora.', true)); return; }
      // no celular (HUD de toque) o app abre em tela cheia, deitado: categorias de um lado, opções do outro
      const abas = !!(DL.HudZonas && DL.HudZonas.ativo());
      const cfg = DL.PrimeiroAcesso.montarConfig(view, { naHora: true, abas });
      stopApp = cfg && cfg.desmontar; // (antes guardava o objeto inteiro, e fechar o app dava erro no console)
    }],
    // o WhatsApp real das faculdades (ui/celular-whatsapp.js; os números ficam em data/contatos.js)
    whatsapp: ['WhatsApp', 'Fale com a faculdade', () => {
      if (!DL.CelWhats || !DL.Contatos) { view.appendChild(notice('O WhatsApp não está disponível agora.', true)); return; }
      DL.CelWhats.montar(view, { title, subtitle, aoFechar: (f) => { stopApp = f; } });
    }],
    lembretes: ['Lembretes', 'Notificações neste dispositivo', () => {
      if (DL.Notifications) DL.Notifications.mount(view);
      else view.appendChild(notice('Lembretes indisponíveis neste momento.', true));
    }],
  };
  function stopCurrentApp() {
    if (stopApp) { const stop = stopApp; stopApp = null; try { stop(); } catch (error) { console.error('[celular] Erro ao fechar app.', error); } }
  }
  function stopNavFrameResize() {
    if (navFrameObserver) {
      navFrameObserver.disconnect();
      navFrameObserver = null;
    }
    if (navFrameResizeHandler) {
      window.removeEventListener('resize', navFrameResizeHandler);
      navFrameResizeHandler = null;
    }
  }
  // Tela cheia: a página ocupa a largura inteira da tela do celular (sem cortes nas laterais) e a altura
  // do iframe cresce até o fim da tela; o portal rola por dentro.
  function fitNavFrame(frame) {
    // Tamanho de layout (clientWidth/Height): não é afetado pelas animações de transform
    // da abertura do celular/app, que fariam getBoundingClientRect medir a tela encolhida.
    const bounds = { width: view.clientWidth, height: view.clientHeight };
    if (!bounds.width || !bounds.height) return;
    const scale = Math.min(1, bounds.width / navViewport.width);
    frame.style.setProperty('--nav-scale', String(scale));
    frame.style.width = `${navViewport.width}px`;
    frame.style.height = `${Math.ceil(bounds.height / scale)}px`;
    frame.style.left = `${Math.max(0, (bounds.width - navViewport.width * scale) / 2)}px`;
  }
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }
  function notice(text, error) { return el('p', 'phone__notice' + (error ? ' is-error' : ''), text); }
  function message(text) {
    let node = view.querySelector('.phone__status-message');
    if (!node) {
      node = el('p', 'phone__status-message');
      node.setAttribute('role', 'status');
      node.setAttribute('aria-live', 'polite');
      view.prepend(node);
    }
    node.textContent = text;
  }
  // Transições estilo iOS: o app cresce a partir do ícone tocado e encolhe de volta ao voltar.
  const semMovimento = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let ultimoIcone = null;
  function origemDoIcone(id) {
    const icon = home.querySelector('[data-phone-app="' + id + '"] .phone__app-icon');
    if (!icon || typeof icon.getBoundingClientRect !== 'function' || typeof screen.getBoundingClientRect !== 'function') return '50% 40%';
    const tela = screen.getBoundingClientRect();
    if (!tela || !tela.width) return '50% 40%';
    const r = icon.getBoundingClientRect();
    if (!r.width) return '50% 40%';
    return (r.left + r.width / 2 - tela.left) + 'px ' + (r.top + r.height / 2 - tela.top) + 'px';
  }
  function anima(node, frames, opcoes) {
    if (!node || semMovimento() || typeof node.animate !== 'function') return null;
    try { return node.animate(frames, opcoes); } catch (_) { return null; }
  }
  function splash(id) {
    const icon = home.querySelector('[data-phone-app="' + id + '"] .phone__app-icon');
    if (!icon || semMovimento()) return;
    const node = el('div', 'phone__splash');
    node.setAttribute('aria-hidden', 'true');
    const copia = icon.cloneNode(true);
    copia.className = icon.className + ' phone__splash-icon';
    node.append(copia, el('span', 'phone__loader'));
    screen.appendChild(node);
    window.setTimeout(() => { node.classList.add('is-out'); window.setTimeout(() => node.remove(), 260); }, 260);
  }
  function emitir(nome, detail) {
    try { window.dispatchEvent(new CustomEvent(nome, { detail })); } catch (_) { /* ok */ }
  }
  function som(tipo) { if (DL.Celular && DL.Celular.som) DL.Celular.som(tipo); }
  function renderApp(id) {
    const app = apps[id];
    if (!app) return;
    const vindoDaHome = !home.hidden;
    ultimoIcone = id;
    stopCurrentApp();
    stopNavFrameResize();
    screen.querySelectorAll('.phone__nav-exit').forEach((control) => control.remove());
    home.hidden = true;
    view.hidden = false;
    view.replaceChildren();
    header.classList.add('is-app');
    back.hidden = false;
    title.textContent = app[0];
    subtitle.textContent = app[1];
    app[2]();
    screen.classList.toggle('is-nav', id === 'nav');
    if (id === 'nav') {
      const frame = view.querySelector('.phone__nav-frame');
      if (!frame) throw new Error('A interface de navegação do NAV não foi criada.');
      const fit = () => fitNavFrame(frame);
      fit();
      if (typeof ResizeObserver === 'function') {
        navFrameObserver = new ResizeObserver(fit);
        navFrameObserver.observe(view);
      } else {
        navFrameResizeHandler = fit;
        window.addEventListener('resize', fit);
      }
    }
    const focusTarget = id === 'nav' ? screen.querySelector('.phone__nav-exit') : back;
    if (focusTarget) focusTarget.focus();
    screen.classList.add('is-app-open');
    screen.dataset.app = id;
    if (vindoDaHome) {
      const alvo = view.hidden ? null : view;
      const origem = origemDoIcone(id);
      if (alvo) {
        alvo.style.transformOrigin = origem;
        anima(alvo, [
          { transform: 'scale(.18)', opacity: 0, borderRadius: '40px' },
          { transform: 'scale(1)', opacity: 1, borderRadius: '0px' },
        ], { duration: 380, easing: 'cubic-bezier(.2,.9,.25,1.05)' });
      }
      anima(header, [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: 80, easing: 'ease-out', fill: 'backwards' });
      if (id !== 'nav') splash(id);
    } else {
      anima(view, [{ opacity: 0, transform: 'translateX(14px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' });
    }
    som('app');
    emitir('venti:cel-app', { id });
  }
  function renderHome() {
    stopCurrentApp();
    stopNavFrameResize();
    screen.classList.remove('is-nav');
    screen.querySelectorAll('.phone__nav-exit').forEach((control) => control.remove());
    view.hidden = true;
    home.hidden = false;
    view.replaceChildren();
    header.classList.remove('is-app');
    back.hidden = true;
    title.textContent = 'Menu';
    subtitle.textContent = 'Venti Experience';
    const estavaEmApp = screen.classList.contains('is-app-open');
    screen.classList.remove('is-app-open');
    delete screen.dataset.app;
    atualizaWidget();
    if (estavaEmApp) {
      // O app "volta" para o ícone: o menu reaparece com leve zoom de profundidade.
      home.style.transformOrigin = ultimoIcone ? origemDoIcone(ultimoIcone) : '50% 50%';
      anima(home, [
        { transform: 'scale(1.12)', opacity: 0, filter: 'blur(4px)' },
        { transform: 'scale(1)', opacity: 1, filter: 'blur(0)' },
      ], { duration: 340, easing: 'cubic-bezier(.2,.9,.25,1)' });
      som('voltar');
    }
    emitir('venti:cel-home');
  }
  // Widget da tela inicial: hora e data grandes, atualizados ao abrir o menu.
  const homeWidget = el('div', 'phone__widget-clock');
  homeWidget.setAttribute('aria-hidden', 'true');
  const widgetHora = el('strong', 'phone__widget-time'), widgetData = el('span', 'phone__widget-date');
  homeWidget.append(widgetHora, widgetData);
  home.prepend(homeWidget);
  function atualizaWidget() {
    const agora = new Date();
    widgetHora.textContent = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const data = agora.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    widgetData.textContent = data.charAt(0).toUpperCase() + data.slice(1);
  }
  atualizaWidget();
  function readList(key, label, valid) {
    try {
      const raw = localStorage.getItem(key), data = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(data) || !data.every(valid)) throw new Error('Dados inválidos.');
      return { data, error: '' };
    } catch (error) {
      console.error('[celular] Erro ao ler ' + label + '.', error);
      return { data: [], error: 'Não foi possível ler ' + label + ' salvos neste navegador.' };
    }
  }
  function saveList(key, label, data) {
    try { localStorage.setItem(key, JSON.stringify(data)); return ''; }
    catch (error) {
      console.error('[celular] Erro ao salvar ' + label + '.', error);
      return 'Não foi possível salvar ' + label + ' neste navegador.';
    }
  }
  function tasks() {
    view.appendChild(notice('Atividades cadastradas no jogo. Use Resolver para abrir um exercício.'));
    if (!DL.Atividades || typeof DL.Atividades.listar !== 'function') {
      view.appendChild(notice('O catálogo de atividades não está disponível.', true));
      return;
    }
    let list;
    try { list = DL.Atividades.listar(); }
    catch (error) {
      console.error('[celular] Erro ao carregar atividades.', error);
      view.appendChild(notice('Não foi possível carregar as atividades.', true));
      return;
    }
    if (!list.length) { view.appendChild(notice('Ainda não há atividades cadastradas.')); return; }
    const cards = el('div', 'phone__task-list');
    list.forEach((task) => {
      const card = el('article', 'phone__task'), copy = el('div', 'phone__task-copy');
      copy.append(el('small', '', task.materia), el('strong', '', task.titulo));
      const button = el('button', 'phone__small-button', 'Resolver');
      button.type = 'button';
      button.addEventListener('click', () => {
        close.click();
        window.setTimeout(() => {
          try { DL.Atividades.abrir(task.id, game); }
          catch (error) {
            console.error('[celular] Erro ao abrir atividade.', error);
            game.toast('Não foi possível abrir essa atividade.', 'bad');
          }
        }, 340);
      });
      card.append(copy, button); cards.appendChild(card);
    });
    view.appendChild(cards);
  }
  // Amigos = agenda de contatos (só você precisa adicionar). Quem está online vem do DL.Fone.
  function friends() {
    const F = DL.Fone, IC = DL.RoomIcones;
    if (!F || !IC) { view.appendChild(notice('Os contatos não estão disponíveis agora.', true)); return; }
    if (!(DL.Perfil && DL.Perfil.atual())) {
      view.appendChild(notice('Faça seu cadastro para ver quem está online, salvar contatos e fazer videochamadas.'));
      const join = el('button', 'phone__small-button', 'Fazer cadastro');
      join.type = 'button';
      join.addEventListener('click', () => {
        close.click();
        window.setTimeout(() => { if (DL.Perfil) DL.Perfil.abrirCadastro('Faça seu cadastro para salvar contatos.'); }, 340);
      });
      view.appendChild(join);
      return;
    }
    F.conectar();
    const box = el('div', 'room-amigos');
    view.appendChild(box);
    const retrato = (skin) => {
      const c = el('canvas', 'room-avatar'); c.width = 32; c.height = 30; c.setAttribute('aria-hidden', 'true');
      if (DL.Avatar) DL.Avatar.desenharRetrato(c, skin);
      return c;
    };
    const mini = (icone, rotulo, cls) => {
      const b = el('button', 'room-botao room-mini ' + (cls || '')); b.type = 'button';
      b.appendChild(IC.el(icone)); b.setAttribute('aria-label', rotulo); b.title = rotulo;
      return b;
    };
    function draw() {
      if (box.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
      box.replaceChildren();
      if (!F.conectado()) box.appendChild(el('p', 'room-msg', 'Conectando ao servidor do jogo…'));
      // meus contatos
      const s1 = el('section', 'room-sec');
      s1.appendChild(el('h2', '', 'Meus contatos'));
      const ul = el('ul', 'room-lista');
      const lista = F.contatos.listar();
      if (!lista.length) ul.appendChild(el('li', 'room-vazio', 'Nenhum contato ainda. Toque em + ao lado de quem está online.'));
      lista.sort((a, b) => Number(!!F.pessoa(b.id)) - Number(!!F.pessoa(a.id)) || a.apelido.localeCompare(b.apelido))
        .forEach((c) => {
          const p = F.pessoa(c.id);
          const li = el('li', 'room-contato' + (p ? '' : ' is-offline'));
          const txt = el('div', 'room-contato__txt');
          const estado = !p ? 'offline' : p.estado === 'chamada' ? 'em chamada' : 'online';
          txt.append(el('strong', '', p ? p.apelido : c.apelido),
            el('small', 'room-contato__estado is-' + (!p ? 'offline' : p.estado), estado));
          li.append(retrato(p ? p.skin : c.skin), txt);
          if (p) {
            const call = mini('video', 'Videochamada com ' + p.apelido, 'room-mini--verde');
            call.addEventListener('click', () => {
              renderApp('room');
              if (DL.Room) DL.Room.ligar(p);
            });
            li.appendChild(call);
          }
          const rm = mini('remover', 'Remover ' + c.apelido + ' dos contatos', 'room-mini--apagado');
          rm.addEventListener('click', () => { F.contatos.remover(c.id); });
          li.appendChild(rm);
          ul.appendChild(li);
        });
      s1.appendChild(ul);
      // online agora (quem ainda não é contato)
      const s2 = el('section', 'room-sec');
      s2.appendChild(el('h2', '', 'Online agora'));
      const ul2 = el('ul', 'room-lista');
      const outros = F.online().filter((p) => !F.contatos.tem(p.id));
      if (!outros.length) ul2.appendChild(el('li', 'room-vazio', F.conectado() ? 'Ninguém novo online agora.' : '…'));
      outros.slice(0, 40).forEach((p) => {
        const li = el('li', 'room-contato');
        const txt = el('div', 'room-contato__txt');
        txt.append(el('strong', '', p.apelido), el('small', 'room-contato__estado is-' + p.estado, p.estado === 'chamada' ? 'em chamada' : 'online'));
        const add = mini('mais', 'Adicionar ' + p.apelido + ' aos contatos', 'room-mini--verde');
        add.addEventListener('click', () => {
          if (!F.contatos.adicionar(p)) message('Não foi possível salvar o contato (limite de 100).');
          else message(p.apelido + ' foi adicionado aos seus contatos.');
        });
        li.append(retrato(p.skin), txt, add);
        ul2.appendChild(li);
      });
      s2.appendChild(ul2);
      box.append(s1, s2,
        el('p', 'room-dica', 'Os contatos ficam salvos neste aparelho, na sua conta. A outra pessoa não precisa aceitar.'));
    }
    draw();
    const off1 = F.on('online', draw), off2 = F.on('conexao', draw);
    stopApp = () => { off1(); off2(); };
  }
  function chat() {
    const log = el('div', 'phone__messages');
    log.setAttribute('role', 'log'); log.setAttribute('aria-label', 'Mensagens do chat global'); log.setAttribute('aria-live', 'polite');
    const status = el('p', 'phone__empty-list', 'Conectando ao chat...');
    log.appendChild(status);
    const form = el('form', 'phone__form phone__chat-form');
    const input = el('input', 'phone__input');
    input.maxLength = 300; input.required = true; input.autocomplete = 'off';
    input.placeholder = 'Mensagem para todos'; input.setAttribute('aria-label', 'Mensagem para o chat global');
    const send = el('button', 'phone__small-button', 'Enviar');
    send.type = 'submit'; send.disabled = true; input.disabled = true;
    form.append(input, send);
    view.append(notice('Chat aberto a todos os jogadores. Seja gentil: mensagens ofensivas são bloqueadas e podem ser apagadas.'), log, form);

    let ativo = true, desligar = null;
    const ids = new Set();
    stopApp = () => { ativo = false; if (desligar) desligar(); };
    const nearBottom = () => log.scrollHeight - log.scrollTop - log.clientHeight < 40;
    function draw(item, forceScroll) {
      if (ids.has(item.id)) return;
      const stick = forceScroll || nearBottom();
      ids.add(item.id);
      if (status.isConnected) status.remove();
      const row = el('article', 'phone__message' + (item.minha ? ' is-mine' : ''));
      row.dataset.id = String(item.id);
      const head = el('div', 'phone__message-head');
      const time = el('time', '', new Date(item.criadoEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
      time.dateTime = item.criadoEm;
      head.append(el('strong', '', item.minha ? 'Você' : item.apelido), time);
      row.append(head, el('p', '', item.texto)); log.appendChild(row);
      while (log.querySelectorAll('.phone__message').length > 200) log.querySelector('.phone__message').remove();
      if (stick) log.scrollTop = log.scrollHeight;
    }
    function erase(id) {
      const row = log.querySelector('.phone__message[data-id="' + id + '"]');
      if (row) row.remove();
    }
    function canWrite() {
      const perfil = DL.Perfil && DL.Perfil.atual();
      if (perfil) { input.disabled = false; send.disabled = false; return; }
      const join = el('button', 'phone__small-button', 'Fazer cadastro para conversar');
      join.type = 'button';
      join.addEventListener('click', () => {
        close.click();
        window.setTimeout(() => { if (DL.Perfil) DL.Perfil.abrirCadastro('Faça seu cadastro para conversar no chat global.'); }, 340);
      });
      form.replaceWith(join);
    }

    if (!DL.Chat) { status.textContent = 'O chat global não está disponível.'; return; }
    DL.Chat.disponivel().then(async (online) => {
      if (!ativo) return;
      if (!online) { status.textContent = 'Sem conexão com o servidor: o chat global precisa de internet.'; return; }
      // assina antes de buscar o histórico para não perder mensagens que chegam no meio (ids repetidos são ignorados)
      const stop = await DL.Chat.assinar({ nova: (item) => draw(item), apagada: erase });
      if (!ativo) { stop(); return; }
      desligar = stop;
      const list = await DL.Chat.recentes();
      if (!ativo) return;
      list.forEach((item) => draw(item, true));
      if (!ids.size) status.textContent = 'Nenhuma mensagem ainda. Diga oi!';
      canWrite();
      if (!input.disabled) input.focus();
    }).catch((error) => {
      console.error('[celular] Erro no chat global.', error);
      if (ativo) status.textContent = 'Não foi possível carregar o chat agora.';
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const text = input.value.trim();
      if (!text || send.disabled) return;
      send.disabled = true;
      try {
        const result = await DL.Chat.enviar(text);
        if (!ativo) return;
        if (!result.ok) { message(result.erro); return; }
        input.value = ''; message('');
        draw(result.msg, true);
      } finally { if (ativo) { send.disabled = false; input.focus(); } }
    });
  }
  function support() {
    view.appendChild(notice('Protótipo local: relatos ficam salvos neste navegador e ainda não são enviados à equipe.'));
    const valid = (item) => item && ['bug', 'problema', 'sugestao'].includes(item.type) &&
      typeof item.text === 'string' && typeof item.at === 'string' && Number.isFinite(Date.parse(item.at));
    const state = readList(keys.reports, 'relatos', valid);
    message(state.error);
    const form = el('form', 'phone__form phone__support-form');
    const typeLabel = el('label', 'phone__field-label', 'Tipo de relato');
    const select = el('select', 'phone__input');
    [['bug', 'Bug'], ['problema', 'Problema técnico'], ['sugestao', 'Sugestão']].forEach(([value, label]) => {
      const option = el('option', '', label); option.value = value; select.appendChild(option);
    });
    typeLabel.appendChild(select);
    const textLabel = el('label', 'phone__field-label', 'O que aconteceu?');
    const text = el('textarea', 'phone__input');
    text.rows = 3; text.maxLength = 1000; text.required = true; text.placeholder = 'Descreva o problema...';
    textLabel.appendChild(text);
    const submit = el('button', 'phone__small-button', 'Salvar relato');
    submit.type = 'submit'; submit.disabled = !!state.error;
    form.append(typeLabel, textLabel, submit);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const description = text.value.trim();
      if (!description) return;
      const current = readList(keys.reports, 'relatos', valid);
      if (current.error) { message(current.error); return; }
      const report = { type: select.value, text: description, at: new Date().toISOString() };
      const reports = current.data.concat(report).slice(-100);
      const error = saveList(keys.reports, 'relatos', reports);
      if (error) { message(error); return; }
      text.value = '';
      message('Relato salvo neste navegador. Ele ainda não foi enviado à equipe.');
      drawReports(reports);
    });
    view.appendChild(form);
    drawReports(state.data);
  }
  function drawReports(reports) {
    const previous = view.querySelector('.phone__report-list');
    if (previous) previous.remove();
    if (!reports.length) return;
    const list = el('div', 'phone__report-list');
    reports.slice(-5).reverse().forEach((report) => {
      const card = el('article', 'phone__report');
      card.append(el('strong', '', report.type), el('p', '', report.text));
      list.appendChild(card);
    });
    view.appendChild(list);
  }
  function nav() {
    const exit = el('button', 'phone__nav-exit', '\u2190');
    exit.type = 'button';
    exit.setAttribute('aria-label', 'Sair do NAV e voltar aos aplicativos');
    exit.title = 'Voltar aos aplicativos';
    exit.addEventListener('click', renderHome);
    const frame = el('iframe', 'phone__nav-frame');
    frame.width = navViewport.width;
    frame.height = navViewport.height;
    frame.src = 'https://aluno.triventoeducacao.com.br/login';
    frame.title = 'Portal NAV Aluno';
    frame.referrerPolicy = 'no-referrer'; frame.loading = 'lazy';
    view.append(frame);
    screen.append(exit);
  }
  function temas() {
    if (DL.CelularTema && typeof DL.CelularTema.montar === 'function') {
      const parar = DL.CelularTema.montar(view);
      if (typeof parar === 'function') stopApp = parar;
      return;
    }
    temasLegado();
  }
  function temasLegado() {
    const T = DL.CelularTema;
    if (!T) { view.appendChild(notice('Os temas não estão disponíveis agora.', true)); return; }
    const box = el('section', 'cel-temas');
    box.appendChild(el('p', 'cel-temas__intro', 'Sua escolha aparece no celular e no widget. Imagens pessoais ficam só neste navegador.'));
    const status = el('p', 'cel-temas__status'); status.setAttribute('role', 'status');
    const cores = el('div', 'cel-temas__grade'), fundos = el('div', 'cel-temas__grade cel-temas__grade--fundos');
    const botoesTema = [], botoesFundo = [];
    for (const t of T.temas().filter((t) => t.id !== 'custom')) {
      const button = el('button', 'cel-temas__opcao'); button.type = 'button';
      const amostra = el('span', 'cel-temas__cor'); amostra.style.background = t.carcaca;
      button.append(amostra, el('span', '', t.nome));
      button.addEventListener('click', () => { T.aplicar({ tema: t.id }); status.textContent = 'Tema aplicado.'; });
      botoesTema.push([button, t.id]); cores.appendChild(button);
    }
    for (const w of T.wallpapers().filter((w) => w.id !== 'custom')) {
      const button = el('button', 'cel-temas__opcao'); button.type = 'button';
      const amostra = el('span', 'cel-temas__fundo'); amostra.style.background = w.background;
      button.append(amostra, el('span', '', w.nome));
      button.addEventListener('click', () => { T.aplicar({ wallpaper: w.id }); status.textContent = 'Papel de parede aplicado.'; });
      botoesFundo.push([button, w.id]); fundos.appendChild(button);
    }
    const corLabel = el('label', 'cel-temas__campo', 'Sua cor');
    const cor = el('input'); cor.type = 'color'; cor.value = T.cor();
    cor.setAttribute('aria-label', 'Cor personalizada do celular');
    cor.addEventListener('change', () => { T.aplicar({ tema: 'custom', cor: cor.value }); status.textContent = 'Cor personalizada aplicada.'; });
    corLabel.appendChild(cor);
    const fotoLabel = el('label', 'cel-temas__campo', 'Sua imagem (até 5 MB)');
    const arquivo = el('input'); arquivo.type = 'file'; arquivo.accept = 'image/*';
    arquivo.setAttribute('aria-label', 'Escolher imagem para o papel de parede'); fotoLabel.appendChild(arquivo);
    const fotoPreview = el('div', 'cel-temas__foto'); fotoPreview.setAttribute('aria-label', 'Prévia da sua imagem');
    const usarFoto = el('button', 'phone__small-button', 'Usar minha imagem'); usarFoto.type = 'button';
    usarFoto.addEventListener('click', () => T.aplicar({ wallpaper: 'custom' }));
    const removerFoto = el('button', 'phone__small-button', 'Remover imagem'); removerFoto.type = 'button';
    removerFoto.addEventListener('click', () => { T.removerImagem(); status.textContent = 'Imagem removida deste navegador.'; });
    let aberto = true;
    arquivo.addEventListener('change', async () => {
      const file = arquivo.files && arquivo.files[0]; if (!file) return;
      arquivo.disabled = true; status.textContent = 'Preparando imagem…';
      try { await T.imagem(file); if (aberto) status.textContent = 'Imagem aplicada e guardada só neste navegador.'; }
      catch (e) { if (aberto) status.textContent = e.message || 'Não foi possível usar essa imagem.'; }
      finally { if (aberto) { arquivo.disabled = false; arquivo.value = ''; } }
    });
    const atualizar = () => {
      const escolha = T.atual();
      for (const [button, id] of botoesTema) button.setAttribute('aria-pressed', String(escolha.tema === id));
      for (const [button, id] of botoesFundo) button.setAttribute('aria-pressed', String(escolha.wallpaper === id));
      cor.value = T.cor();
      const temFoto = T.temFoto();
      fotoPreview.hidden = !temFoto; usarFoto.hidden = !temFoto; removerFoto.hidden = !temFoto;
      fotoPreview.style.background = temFoto ? T.previaImagem() : '';
      usarFoto.setAttribute('aria-pressed', String(escolha.wallpaper === 'custom'));
    };
    box.append(el('h2', '', 'Cores'), cores, corLabel, el('h2', '', 'Papéis de parede'), fundos,
      fotoLabel, fotoPreview, usarFoto, removerFoto, status);
    view.appendChild(box); atualizar();
    window.addEventListener('venti:cel-tema', atualizar);
    stopApp = () => { aberto = false; window.removeEventListener('venti:cel-tema', atualizar); };
  }
  // O app se registra sem depender de alterações no HTML estático do telefone.
  if (!home.querySelector('[data-phone-app="temas"]')) {
    const button = el('button', 'phone__app'); button.type = 'button'; button.dataset.phoneApp = 'temas';
    button.setAttribute('role', 'listitem');
    const icon = el('span', 'phone__app-icon phone__app-icon--temas', '⚙'); icon.setAttribute('aria-hidden', 'true');
    button.append(icon, el('span', '', 'Temas')); (home.querySelector('.phone__apps') || home).appendChild(button);
  }
  if (!home.querySelector('[data-phone-app="config"]') && DL.PrimeiroAcesso) {
    const button = el('button', 'phone__app'); button.type = 'button'; button.dataset.phoneApp = 'config';
    button.setAttribute('role', 'listitem');
    const icon = el('span', 'phone__app-icon phone__app-icon--config', 'Aa'); icon.setAttribute('aria-hidden', 'true');
    button.append(icon, el('span', '', 'Configurações')); (home.querySelector('.phone__apps') || home).appendChild(button);
  }
  if (!home.querySelector('[data-phone-app="lembretes"]')) {
    const button = el('button', 'phone__app'); button.type = 'button'; button.dataset.phoneApp = 'lembretes';
    button.setAttribute('role', 'listitem');
    const icon = el('span', 'phone__app-icon phone__app-icon--reminders', '🔔'); icon.setAttribute('aria-hidden', 'true');
    button.append(icon, el('span', '', 'Lembretes')); (home.querySelector('.phone__apps') || home).appendChild(button);
  }
  if (!home.querySelector('[data-phone-app="room"]') && DL.RoomIcones) {
    const button = el('button', 'phone__app'); button.type = 'button'; button.dataset.phoneApp = 'room';
    button.setAttribute('role', 'listitem');
    const icon = el('span', 'phone__app-icon phone__app-icon--room'); icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = DL.RoomIcones.svg('app');
    button.append(icon, el('span', '', 'Trivento Room'));
    const grade = home.querySelector(".phone__apps") || home;
    grade.insertBefore(button, grade.children[2] || null); // logo depois de Amigos
  }
  if (!home.querySelector('[data-phone-app="whatsapp"]') && DL.CelWhats) {
    const button = el('button', 'phone__app'); button.type = 'button'; button.dataset.phoneApp = 'whatsapp';
    button.setAttribute('role', 'listitem');
    const icon = el('span', 'phone__app-icon phone__app-icon--whatsapp'); icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = DL.CelWhats.icone();
    button.append(icon, el('span', '', 'WhatsApp'));
    const grade = home.querySelector('.phone__apps') || home;
    grade.insertBefore(button, grade.children[1] || null); // logo depois de Tarefas
  }
  // Dock fixo no rodapé da tela inicial (como no iOS) com os apps mais usados; o resto fica na grade.
  const grade = home.querySelector('.phone__apps');
  const dock = el('div', 'phone__dock');
  dock.setAttribute('role', 'list');
  dock.setAttribute('aria-label', 'Apps favoritos');
  ['tarefas', 'whatsapp', 'chat', 'config'].forEach((id) => {
    const button = grade && grade.querySelector('[data-phone-app="' + id + '"]');
    if (button) dock.appendChild(button);
  });
  const nota = home.querySelector('.phone__local-note');
  if (dock.children.length) home.insertBefore(dock, nota ? nota.nextSibling : null);
  // Entrada escalonada dos ícones e feedback de toque (afunda e solta com mola).
  home.querySelectorAll('[data-phone-app]').forEach((button, i) => {
    button.style.setProperty('--i', String(i));
    button.addEventListener('pointerdown', () => { button.classList.add('is-pressed'); som('toque'); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => button.addEventListener(ev, () => button.classList.remove('is-pressed')));
    button.addEventListener('click', () => renderApp(button.dataset.phoneApp));
  });
  // Indicadores (badge numérico) sobre o ícone de um app: DL.Celular.badge('chat', 3); 0 remove.
  function badge(id, n) {
    const button = home.querySelector('[data-phone-app="' + id + '"]');
    if (!button) return;
    let node = button.querySelector('.phone__badge');
    const total = Math.max(0, Math.floor(Number(n) || 0));
    if (!total) { if (node) { node.classList.add('is-out'); window.setTimeout(() => node.remove(), 200); } return; }
    if (!node) { node = el('span', 'phone__badge'); node.setAttribute('aria-label', total + ' novas'); button.appendChild(node); }
    node.textContent = total > 99 ? '99+' : String(total);
    node.classList.remove('is-bump'); void node.offsetWidth; node.classList.add('is-bump');
  }
  back.addEventListener('click', renderHome);
  window.addEventListener('venti:cel-fechou', () => {
    if (screen.dataset.app === 'online') stopCurrentApp();
  });
  window.addEventListener('venti:cel-abriu', () => {
    if (screen.dataset.app === 'online' && !stopApp) renderApp('online');
    atualizaWidget();
    if (!home.hidden) home.classList.remove('is-entering'), void home.offsetWidth, home.classList.add('is-entering');
  });
  // Um app de outro arquivo entra na grade por aqui (ex.: ui/celular-teletransporte.js).
  // def: { nome, sub, icone (elemento), montar(view, api), antesDe }; api.parar(fn) = o que desligar ao sair do app.
  function registrarApp(id, def) {
    apps[id] = [def.nome, def.sub, () => def.montar(view, { parar: (fn) => { stopApp = fn; }, home: renderHome })];
    let button = home.querySelector('[data-phone-app="' + id + '"]');
    if (button) return button;
    button = el('button', 'phone__app'); button.type = 'button'; button.dataset.phoneApp = id;
    button.setAttribute('role', 'listitem');
    const icon = el('span', 'phone__app-icon phone__app-icon--' + id); icon.setAttribute('aria-hidden', 'true');
    if (def.icone) icon.appendChild(def.icone);
    button.append(icon, el('span', '', def.nome));
    const grade = home.querySelector('.phone__apps') || home, antes = def.antesDe && grade.querySelector('[data-phone-app="' + def.antesDe + '"]');
    grade.insertBefore(button, antes || null); // (def.antesDe: o id do app que fica logo depois)
    button.style.setProperty('--i', String(home.querySelectorAll('[data-phone-app]').length));
    button.addEventListener('pointerdown', () => { button.classList.add('is-pressed'); som('toque'); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => button.addEventListener(ev, () => button.classList.remove('is-pressed')));
    button.addEventListener('click', () => renderApp(id));
    return button;
  }
  DL.Celular = Object.assign(DL.Celular || {}, {
    registrarApp,
    abrirApp(id) { if (apps[id]) renderApp(id); },
    home() { if (!home.hidden) return; renderHome(); },
    appAtual: () => (home.hidden ? (screen.dataset.app || null) : null),
    badge,
  });
})();
