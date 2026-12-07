/* Console didático do DataLab: navegação das lições, histórico e progresso local.
   O hub datalab-ads.js registra esta atividade na MESA-02. */
(function () {
  'use strict';
  const DL = window.DL, C = DL.DataLabConsoleCore, KEY = 'venti-datalab-console-v1';
  let saved = {}, loaded = false, panel, game, wasLocked, previousFocus, current, lastId;
  let storageFailed = false, historyIndex = 0, draft = '';
  const sessions = new Map(), transcripts = new Map(), histories = new Map();
  const $ = (selector) => panel.querySelector(selector);
  function load() {
    if (loaded) return;
    loaded = true;
    try { saved = C.restore(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (_) { saved = {}; }
  }
  function progresso() { load(); return C.progress(saved); }
  function persist() {
    const next = C.snapshot(current);
    if (JSON.stringify(saved[current.lesson.id]) === JSON.stringify(next)) return;
    saved[current.lesson.id] = next;
    try { localStorage.setItem(KEY, JSON.stringify(saved)); storageFailed = false; } catch (_) { storageFailed = true; }
    DL.DataLabADS.atualizar();
  }
  function print(lines, tone = 'normal') {
    const entries = transcripts.get(current.lesson.id);
    for (const text of lines) entries.push({ text: String(text), tone });
    if (entries.length > 260) entries.splice(0, entries.length - 260);
    renderOutput();
  }
  function renderOutput() {
    const out = $('[data-output]'), stick = out.scrollHeight - out.scrollTop - out.clientHeight < 45;
    out.replaceChildren();
    for (const entry of transcripts.get(current.lesson.id)) {
      const line = document.createElement('div'); line.className = entry.tone; line.textContent = entry.text || '\u00a0'; out.append(line);
    }
    if (stick) out.scrollTop = out.scrollHeight;
  }
  function selectLesson(id) {
    const lesson = C.lessons.find((l) => l.id === id);
    if (!lesson) return;
    lastId = id;
    if (!sessions.has(id)) sessions.set(id, C.session(id, saved[id]));
    if (!histories.has(id)) histories.set(id, []);
    if (!transcripts.has(id)) transcripts.set(id, [
      { text: 'DataLab · Console do servidor · Linux simulado', tone: 'ok' },
      { text: 'admin@srv-01 · ' + lesson.title, tone: 'm' },
      { text: 'Digite help para ver os comandos. Esta aula usa uma cópia local do SRV-01.', tone: 'm' },
    ]);
    current = sessions.get(id); historyIndex = histories.get(id).length; draft = '';
    $('[data-lesson]').value = id; $('[data-command]').value = ''; $('[data-answer]').value = '';
    $('[data-hint]').hidden = true; $('[data-help]').setAttribute('aria-expanded', 'false');
    renderOutput(); $('[data-output]').scrollTop = $('[data-output]').scrollHeight; renderGuide();
  }
  function renderGuide() {
    const i = C.index(current), lesson = current.lesson, p = progresso();
    $('[data-total]').textContent = p.feitas + ' / ' + p.total + ' lições concluídas';
    $('[data-goal]').textContent = lesson.summary;
    $('[data-steps]').replaceChildren();
    lesson.steps.forEach((step, k) => {
      const li = document.createElement('li'); li.className = k < i ? 'is-done' : k === i ? 'is-current' : '';
      if (k === i) li.setAttribute('aria-current', 'step');
      const mark = document.createElement('span'); mark.className = 'dlc-term__chk'; mark.textContent = k < i ? '✓' : String(k + 1); mark.setAttribute('aria-hidden', 'true');
      const text = document.createElement('span'); text.textContent = step.text;
      li.append(mark, text); $('[data-steps]').append(li);
    });
    const question = lesson.steps[i]?.type === 'answer';
    $('[data-answer-form]').hidden = !question;
    $('[data-answer]').setAttribute('aria-label', question ? lesson.steps[i].text : 'Resposta do passo');
    $('[data-next]').hidden = i < lesson.steps.length;
    $('[data-next]').textContent = p.feitas === p.total ? 'Todas concluídas · voltar à sala' : 'Continuar para outra lição →';
    $('[data-status]').textContent = storageFailed ? 'Progresso nesta visita. O navegador não permitiu salvar no armazenamento local.'
      : i === lesson.steps.length ? '✓ Lição concluída. Progresso salvo neste navegador.' : 'Passo ' + (i + 1) + ' de ' + lesson.steps.length + ' · progresso salvo ao avançar';
    for (const opt of $('[data-lesson]').options) {
      const l = C.lessons.find((v) => v.id === opt.value);
      const s = sessions.get(l.id) || C.session(l.id, saved[l.id]);
      opt.textContent = (C.index(s) === l.steps.length ? '✓ ' : '') + l.title;
    }
  }
  function run(line, asAnswer = false) {
    line = String(line ?? '').trim().slice(0, asAnswer ? 60 : 240);
    if (!line) return;
    const before = C.index(current), history = histories.get(current.lesson.id);
    if (!asAnswer) { history.push(line); if (history.length > 60) history.shift(); historyIndex = history.length; }
    print([(asAnswer ? 'resposta: ' : 'admin@srv-01:~$ ') + line], 'p');
    const result = asAnswer ? C.answer(current, line) : C.execute(current, line);
    if (result.close) return fechar();
    if (result.clear) { transcripts.set(current.lesson.id, []); renderOutput(); }
    else print(result.out, result.tone);
    const after = C.index(current);
    // Salva também comandos válidos fora de ordem, como no ran do terminal original.
    persist();
    if (after > before) {
      print([after === current.lesson.steps.length ? '✓ Lição concluída: ' + current.lesson.title : '✓ Passo concluído. Próximo: ' + current.lesson.steps[after].text], 'ok');
      $('[data-hint]').hidden = true; $('[data-help]').setAttribute('aria-expanded', 'false');
    }
    renderGuide();
    if (asAnswer && after === before) { $('[data-answer]').select(); $('[data-answer]').focus(); }
    else if (current.lesson.steps[after]?.type === 'answer') $('[data-answer]').focus({ preventScroll: true });
    else if (after === current.lesson.steps.length) $('[data-next]').focus({ preventScroll: true });
    else $('[data-command]').focus({ preventScroll: true });
  }
  function createPanel() {
    if (panel) return;
    panel = document.createElement('dialog'); panel.id = 'datalabConsolePanel'; panel.className = 'datalab-console'; panel.setAttribute('aria-labelledby', 'datalabConsoleTitle');
    panel.innerHTML = '<section class="dlc-term"><div class="dlc-term__main"><header class="dlc-term__bar"><span class="dlc-term__lights" aria-hidden="true"><i></i><i></i><i></i></span><div class="dlc-term__where"><h2 id="datalabConsoleTitle">Console do servidor</h2><small>SRV-01 · admin · Linux</small></div><button type="button" data-close aria-label="Fechar console do servidor">Fechar · Esc</button></header>' +
      '<div class="dlc-term__out" data-output role="log" aria-live="polite" aria-relevant="additions" aria-label="Saída do terminal" tabindex="0"></div>' +
      '<form class="dlc-term__line" data-command-form autocomplete="off"><span class="dlc-term__p">admin@srv-01:~$</span><input data-command aria-label="Comando do terminal" maxlength="240" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Digite um comando"><button type="submit">Enviar</button></form></div>' +
      '<aside class="dlc-term__side"><label for="datalabConsoleLesson">Aulas · iniciante</label><select id="datalabConsoleLesson" data-lesson></select><span class="dlc-term__eyebrow" data-total></span><p class="dlc-term__goal" data-goal></p><ol class="dlc-term__steps" data-steps></ol>' +
      '<form class="dlc-term__answer" data-answer-form autocomplete="off" hidden><input data-answer maxlength="60" placeholder="Sua resposta" spellcheck="false"><button type="submit">Responder</button></form>' +
      '<button type="button" data-help aria-expanded="false" aria-controls="datalabConsoleHint">? Dica · precisa de ajuda?</button><section id="datalabConsoleHint" class="dlc-term__hint" data-hint hidden><p data-hint-text></p><code data-hint-command></code><button type="button" data-fill>Usar comando</button></section>' +
      '<p class="dlc-term__status" data-status role="status"></p><button type="button" class="dlc-term__next" data-next hidden>Próxima lição →</button><p class="dlc-term__note">↑ / ↓ histórico · Enter envia · Esc fecha.<br>Simulação local para aprender: nada altera o servidor da missão.</p></aside></section>';
    document.body.append(panel);
    for (const l of C.lessons) { const opt = document.createElement('option'); opt.value = l.id; opt.textContent = l.title; $('[data-lesson]').append(opt); }
    $('[data-command-form]').addEventListener('submit', (ev) => { ev.preventDefault(); const inp = $('[data-command]'), value = inp.value; inp.value = ''; run(value); });
    $('[data-answer-form]').addEventListener('submit', (ev) => { ev.preventDefault(); run($('[data-answer]').value, true); });
    $('[data-lesson]').addEventListener('change', (ev) => selectLesson(ev.target.value));
    $('[data-close]').addEventListener('click', fechar);
    panel.addEventListener('cancel', (ev) => { ev.preventDefault(); fechar(); });
    panel.addEventListener('close', () => { if (game) fechar(); });
    // O terminal fica com as teclas antes dos atalhos WASD/E/zoom do mapa.
    panel.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if (ev.key === 'Escape') { ev.preventDefault(); fechar(); }
      else if (ev.key === 'Enter' && ev.target.matches('[data-command], [data-answer]')) {
        ev.preventDefault(); ev.target.closest('form').requestSubmit();
      }
    });
    panel.addEventListener('keyup', (ev) => ev.stopPropagation());
    $('[data-help]').addEventListener('click', () => {
      const hint = C.hint(current); $('[data-hint]').hidden = false; $('[data-help]').setAttribute('aria-expanded', 'true');
      $('[data-hint-text]').textContent = hint.text; $('[data-hint-command]').textContent = hint.cmd; $('[data-fill]').hidden = !hint.cmd;
    });
    $('[data-fill]').addEventListener('click', () => { $('[data-command]').value = C.hint(current).cmd; $('[data-command]').focus(); });
    $('[data-next]').addEventListener('click', () => {
      const first = C.lessons.find((l) => C.index(sessions.get(l.id) || C.session(l.id, saved[l.id])) < l.steps.length);
      if (first) { selectLesson(first.id); $('[data-command]').focus(); } else fechar();
    });
    $('[data-command]').addEventListener('keydown', (ev) => {
      if (!['ArrowUp', 'ArrowDown'].includes(ev.key)) return;
      ev.preventDefault(); const history = histories.get(current.lesson.id), inp = ev.target;
      if (historyIndex === history.length) draft = inp.value;
      historyIndex = Math.max(0, Math.min(history.length, historyIndex + (ev.key === 'ArrowUp' ? -1 : 1)));
      inp.value = historyIndex < history.length ? history[historyIndex] : draft;
    });
  }
  function fitViewport() {
    if (!panel?.open) return;
    const h = window.visualViewport?.height || window.innerHeight;
    panel.style.setProperty('--dlc-vh', h + 'px');
    panel.classList.toggle('is-compact', h < 500);
  }
  function abrir(g) {
    load(); createPanel(); if (panel.open) return;
    game = g; wasLocked = !!g.locked; previousFocus = document.activeElement; g.locked = true;
    g.keys?.clear();
    if (g.player) { g.player.moving = false; g.player.vx = g.player.vy = 0; }
    const first = C.lessons.find((l) => C.index(C.session(l.id, saved[l.id])) < l.steps.length);
    panel.showModal(); fitViewport(); selectLesson(lastId || first?.id || C.lessons[0].id);
    window.visualViewport?.addEventListener('resize', fitViewport); window.addEventListener('resize', fitViewport);
    $('[data-command]').focus({ preventScroll: true });
  }
  function fechar() {
    if (!game) return;
    const g = game; game = null;
    window.visualViewport?.removeEventListener('resize', fitViewport); window.removeEventListener('resize', fitViewport);
    if (panel.open) panel.close(); g.locked = wasLocked;
    if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
  }
  DL.DataLabConsole = { abrir, fechar, progresso, ranking: false, aberto: () => !!panel?.open };
  DL.DataLabADS.registrar({ id: 'datalab_console', mesa: 'MESA-02', titulo: 'Console do servidor',
    rotulo: 'Aulas de terminal · Console do servidor', ranking: false, abrir, progresso });
})();
