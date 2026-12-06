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

  const navViewport = { width: 480, height: 680 };
  let navFrameObserver = null;
  let navFrameResizeHandler = null;
  const keys = { friends: 'venti-phone-friends-v1', reports: 'venti-phone-reports-v1' };
  let stopApp = null; // desliga o que o app aberto deixou ligado (ex.: o chat ao vivo)
  const apps = {
    tarefas: ['Tarefas', 'Atividades dos cursos', tasks],
    amigos: ['Amigos', 'Protótipo local', friends],
    chat: ['Chat global', 'Todos os jogadores', chat],
    suporte: ['Suporte', 'Protótipo local', support],
    nav: ['NAV', 'Portal do aluno', nav],
    temas: ['Temas', 'Personalize seu celular', temas],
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
  function fitNavFrame(frame, pan) {
    const bounds = view.getBoundingClientRect();
    const scale = Math.min(1, bounds.height / navViewport.height) * 0.94;
    const maxPan = Math.max(0, navViewport.width * scale - bounds.width);
    frame.style.setProperty('--nav-scale', String(scale));
    frame.style.left = `${-maxPan * Number(pan.value) / 100}px`;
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
  function renderApp(id) {
    const app = apps[id];
    if (!app) return;
    stopCurrentApp();
    stopNavFrameResize();
    screen.querySelectorAll('.phone__nav-exit, .phone__nav-pan').forEach((control) => control.remove());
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
      const pan = screen.querySelector('.phone__nav-pan');
      if (!frame || !pan) throw new Error('A interface de navegação do NAV não foi criada.');
      const fit = () => fitNavFrame(frame, pan);
      pan.value = '100';
      pan.addEventListener('input', fit);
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
  }
  function renderHome() {
    stopCurrentApp();
    stopNavFrameResize();
    screen.classList.remove('is-nav');
    screen.querySelectorAll('.phone__nav-exit, .phone__nav-pan').forEach((control) => control.remove());
    view.hidden = true;
    home.hidden = false;
    view.replaceChildren();
    header.classList.remove('is-app');
    back.hidden = true;
    title.textContent = 'Menu';
    subtitle.textContent = 'Venti Experience';
  }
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
  function friends() {
    view.appendChild(notice('Protótipo local: contatos ficam apenas neste navegador. Convites online ainda não são enviados.'));
    const state = readList(keys.friends, 'contatos', (item) => typeof item === 'string');
    message(state.error);
    const form = el('form', 'phone__form phone__friend-form');
    const input = el('input', 'phone__input');
    input.type = 'text'; input.maxLength = 36; input.required = true;
    input.autocomplete = 'off'; input.placeholder = 'Nome do contato';
    input.setAttribute('aria-label', 'Nome do contato');
    const add = el('button', 'phone__small-button', 'Adicionar');
    add.type = 'submit'; add.disabled = !!state.error || state.data.length >= 100;
    form.append(input, add);
    const list = el('ul', 'phone__contact-list');
    list.id = 'phoneContacts';
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const name = input.value.trim();
      if (!name) return;
      const current = readList(keys.friends, 'contatos', (item) => typeof item === 'string');
      if (current.error) { message(current.error); return; }
      if (current.data.length >= 100) { message('Limite de 100 contatos locais atingido.'); return; }
      if (current.data.some((item) => item.toLocaleLowerCase() === name.toLocaleLowerCase())) {
        message('Esse contato já está na lista.'); return;
      }
      const error = saveList(keys.friends, 'contatos', current.data.concat(name));
      if (error) { message(error); return; }
      input.value = '';
      message('Contato salvo localmente. Nenhum convite foi enviado.');
      drawFriends();
    });
    view.append(form, list);
    drawFriends();
  }
  function drawFriends() {
    const list = view.querySelector('#phoneContacts');
    if (!list) return;
    list.replaceChildren();
    const state = readList(keys.friends, 'contatos', (item) => typeof item === 'string');
    if (state.error) return;
    if (!state.data.length) { list.appendChild(el('li', 'phone__empty-list', 'Nenhum contato salvo.')); return; }
    state.data.forEach((name) => {
      const row = el('li', 'phone__contact'), label = el('span', '', name);
      const remove = el('button', 'phone__remove-button', '×');
      remove.type = 'button'; remove.setAttribute('aria-label', 'Remover ' + name);
      remove.addEventListener('click', () => {
        const current = readList(keys.friends, 'contatos', (item) => typeof item === 'string');
        if (current.error) { message(current.error); return; }
        const error = saveList(keys.friends, 'contatos', current.data.filter((item) => item !== name));
        if (error) { message(error); return; }
        drawFriends();
      });
      row.append(label, remove); list.appendChild(row);
    });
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
    const pan = el('input', 'phone__nav-pan');
    pan.type = 'range';
    pan.min = '0';
    pan.max = '100';
    pan.step = '1';
    pan.value = '100';
    pan.setAttribute('aria-label', 'Mover o NAV para a esquerda ou direita');
    pan.title = 'Arraste para ver as laterais do NAV';
    view.append(frame);
    screen.append(exit, pan);
  }
  function temas() {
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
  if (!home.querySelector('[data-phone-app="lembretes"]')) {
    const button = el('button', 'phone__app'); button.type = 'button'; button.dataset.phoneApp = 'lembretes';
    button.setAttribute('role', 'listitem');
    const icon = el('span', 'phone__app-icon phone__app-icon--reminders', '🔔'); icon.setAttribute('aria-hidden', 'true');
    button.append(icon, el('span', '', 'Lembretes')); (home.querySelector('.phone__apps') || home).appendChild(button);
  }
  home.querySelectorAll('[data-phone-app]').forEach((button) => {
    button.addEventListener('click', () => renderApp(button.dataset.phoneApp));
  });
  back.addEventListener('click', renderHome);
})();
