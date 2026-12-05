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

  const navViewport = { width: 390, height: 844 };
  let navFrameObserver = null;
  let navFrameResizeHandler = null;
  const keys = { friends: 'venti-phone-friends-v1', chat: 'venti-phone-chat-v1', reports: 'venti-phone-reports-v1' };
  const apps = {
    tarefas: ['Tarefas', 'Atividades dos cursos', tasks],
    amigos: ['Amigos', 'Protótipo local', friends],
    chat: ['Chat', 'Protótipo local', chat],
    suporte: ['Suporte', 'Protótipo local', support],
    nav: ['NAV', 'Portal do aluno', nav],
  };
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
  function fitNavFrame(frame) {
    const bounds = view.getBoundingClientRect();
    const scale = Math.min(bounds.width / navViewport.width, bounds.height / navViewport.height);
    frame.style.setProperty('--nav-scale', String(scale));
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
    stopNavFrameResize();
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
      if (!frame) throw new Error('O quadro do NAV não foi criado.');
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
  }
  function renderHome() {
    stopNavFrameResize();
    screen.classList.remove('is-nav');
    const navExit = screen.querySelector('.phone__nav-exit');
    if (navExit) navExit.remove();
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
    view.appendChild(notice('Protótipo local: mensagens só aparecem neste navegador; o chat global ainda não está conectado.'));
    const valid = (item) => item && typeof item.text === 'string' && typeof item.at === 'string' && Number.isFinite(Date.parse(item.at));
    const state = readList(keys.chat, 'mensagens', valid);
    message(state.error);
    const log = el('div', 'phone__messages');
    log.setAttribute('role', 'log'); log.setAttribute('aria-label', 'Mensagens locais');
    const drawMessage = (item) => {
      const row = el('article', 'phone__message');
      const time = el('time', '', new Date(item.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
      time.dateTime = item.at;
      row.append(time, el('p', '', item.text)); log.appendChild(row);
    };
    if (state.data.length) state.data.slice(-30).forEach(drawMessage);
    else log.appendChild(el('p', 'phone__empty-list', 'Nenhuma mensagem local ainda.'));
    const form = el('form', 'phone__form phone__chat-form');
    const input = el('input', 'phone__input');
    input.maxLength = 300; input.required = true; input.autocomplete = 'off';
    input.placeholder = 'Escreva uma mensagem'; input.setAttribute('aria-label', 'Mensagem');
    const send = el('button', 'phone__small-button', 'Enviar');
    send.type = 'submit'; send.disabled = !!state.error;
    form.append(input, send);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      const current = readList(keys.chat, 'mensagens', valid);
      if (current.error) { message(current.error); return; }
      const item = { text, at: new Date().toISOString() };
      const error = saveList(keys.chat, 'mensagens', current.data.concat(item).slice(-300));
      if (error) { message(error); return; }
      const empty = log.querySelector('.phone__empty-list');
      if (empty) empty.remove();
      drawMessage(item); log.scrollTop = log.scrollHeight;
      input.value = '';
      message('Mensagem salva neste navegador; não foi enviada a outros jogadores.');
    });
    view.append(log, form);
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
  home.querySelectorAll('[data-phone-app]').forEach((button) => {
    button.addEventListener('click', () => renderApp(button.dataset.phoneApp));
  });
  back.addEventListener('click', renderHome);
})();