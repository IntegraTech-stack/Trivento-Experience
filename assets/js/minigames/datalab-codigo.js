/* Trivento Experience — Task de ADS no DataLab: DataCode (MESA-01 da sala do DataLab, ver maps/datalab-ads.js).
   Os "atendimentos especiais" do DataLab original: um cliente manda um arquivo com erro de sintaxe (Python,
   JavaScript ou HTML) e só você conserta. O editor e as regras vêm do DataLab (codigo.js); os desafios e a
   checagem também (datalab-codigo-desafios.js + datalab-codigo-banco.js, cópias de lá: DL.CODE_CHALLENGES,
   DL.CODE_CHECK, DL.CODE_LANG).
   Aqui há uma fila fixa de chamados para a turma de ADS, em ordem de dificuldade. Resolver sem ajuda vale
   100 XP; com o botão AJUDA, 25 XP. O progresso fica no localStorage. Sem ranking (ranking: false). */
(function () {
  'use strict';
  const DL = window.DL;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const ID = 'datalab_codigo', KEY = 'trivento-datalab-codigo', TITULO = 'DataCode · Chamados de código';
  const XP = { full: 100, help: 25 };

  // a fila da turma: do mais simples ao mais difícil, nas 3 linguagens
  const FILA = [
    'py_dois_pontos', 'py_parenteses', 'py_recuo', 'js_aspas', 'html_fecha', 'py_if_dp',
    'js_chave', 'html_aspas', 'py_for_dp', 'js_if_paren', 'py_nome_errado', 'html_fazer_lista',
  ];
  const NOMES = ['Ana Souza', 'Bruno Lima', 'Carla Mendes', 'Diego Rocha', 'Eduarda Alves', 'Felipe Costa', 'Gabi Ribeiro',
    'Hugo Martins', 'Isabela Nunes', 'João Pedro', 'Karina Dias', 'Lucas Ferreira'];
  const desafios = () => {
    const todos = DL.CODE_CHALLENGES || [];
    return FILA.map((id) => todos.find((c) => c.id === id)).filter(Boolean);
  };

  /* ------------------------------------------------------------------ */
  /* Progresso                                                           */
  /* ------------------------------------------------------------------ */
  function lerProg() {
    try { const p = JSON.parse(localStorage.getItem(KEY) || '{}'); return p && typeof p === 'object' ? p : {}; } catch (e) { return {}; }
  }
  function gravarProg(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* modo privado */ } }
  const prog = lerProg();
  const feitos = () => desafios().filter((c) => prog[c.id] && prog[c.id].ok).length;
  const xpTotal = () => desafios().reduce((s, c) => s + (prog[c.id] && prog[c.id].ok ? (prog[c.id].ajuda ? XP.help : XP.full) : 0), 0);

  /* ------------------------------------------------------------------ */
  /* Realce de sintaxe e o texto do erro (iguais ao DataLab)             */
  /* ------------------------------------------------------------------ */
  const KW = {
    python: /^(?:def|return|if|elif|else|for|while|in|and|or|not|import|from|class|True|False|None|try|except|with|as|pass|break|continue|lambda)$/,
    javascript: /^(?:const|let|var|function|return|if|else|for|while|of|in|new|true|false|null|undefined|class|this|import|export|from|async|await)$/,
  };
  const BUILTIN = { python: /^(?:print|sum|len|range|str|int|float|input|list|dict)$/, javascript: /^(?:console|Math|document|window|JSON)$/ };
  function hlCode(line, lang) {
    let h = '', i = 0;
    const kw = KW[lang], bi = BUILTIN[lang];
    while (i < line.length) {
      const rest = line.slice(i);
      let m;
      if ((lang === 'python' && (m = /^#.*/.exec(rest))) || (lang === 'javascript' && (m = /^\/\/.*/.exec(rest)))) { h += '<i class="t-c">' + esc(m[0]) + '</i>'; break; }
      if ((m = /^("(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|`(?:\\.|[^`\\])*`?)/.exec(rest))) { h += '<i class="t-s">' + esc(m[0]) + '</i>'; i += m[0].length; continue; }
      if ((m = /^\d+(?:\.\d+)?/.exec(rest))) { h += '<i class="t-n">' + m[0] + '</i>'; i += m[0].length; continue; }
      if ((m = /^[A-Za-z_$][\w$]*/.exec(rest))) {
        const w = m[0], after = line.slice(i + w.length), prevDot = line[i - 1] === '.';
        const cls = kw.test(w) ? 't-k' : bi.test(w) ? 't-b' : /^\s*\(/.test(after) ? 't-f' : prevDot ? 't-p' : /^\s*:/.test(after) && lang === 'javascript' ? 't-p' : '';
        h += cls ? '<i class="' + cls + '">' + w + '</i>' : w;
        i += w.length;
        continue;
      }
      h += esc(line[i]);
      i++;
    }
    return h;
  }
  function hlHtml(line) {
    let h = '', i = 0;
    while (i < line.length) {
      const rest = line.slice(i);
      let m;
      if ((m = /^<!--.*?(?:-->|$)/.exec(rest))) { h += '<i class="t-c">' + esc(m[0]) + '</i>'; i += m[0].length; continue; }
      if ((m = /^<!DOCTYPE[^>]*>?/i.exec(rest))) { h += '<i class="t-k">' + esc(m[0]) + '</i>'; i += m[0].length; continue; }
      if ((m = /^<\/?[A-Za-z][\w-]*/.exec(rest))) {
        h += '<i class="t-t">' + esc(m[0]) + '</i>';
        i += m[0].length;
        while (i < line.length && line[i] !== '>' && line[i] !== '<') {
          const r = line.slice(i);
          let a;
          if ((a = /^"[^"]*"?/.exec(r))) { h += '<i class="t-s">' + esc(a[0]) + '</i>'; i += a[0].length; continue; }
          if ((a = /^[A-Za-z-]+/.exec(r))) { h += '<i class="t-a">' + a[0] + '</i>'; i += a[0].length; continue; }
          h += esc(line[i]);
          i++;
        }
        if (line[i] === '>') { h += '<i class="t-t">&gt;</i>'; i++; }
        continue;
      }
      h += esc(line[i]);
      i++;
    }
    return h;
  }
  const hl = (line, lang) => (lang === 'html' ? hlHtml(line) : hlCode(line, lang));
  function errText(ch, code, r) {
    const lines = code.split('\n'), src = r.line ? lines[r.line - 1] || '' : '';
    if (r.kind === 'Ainda não') return [['warn', '✗ Ainda não está certo: ' + r.msg]];
    if (ch.lang === 'python') {
      const caret = r.kind === 'IndentationError' ? '^'.repeat(Math.min(5, src.trim().length || 1)) : ' '.repeat(src.trim().length) + '^';
      return [['dim', 'Traceback (most recent call last):'], ['', '  File "' + ch.file + '", line ' + r.line], ['', '    ' + src.trim()], ['err', '    ' + caret], ['err', r.kind + ': ' + r.msg]];
    }
    if (ch.lang === 'javascript') return [['', ch.file + (r.line ? ':' + r.line : '')], ['', src], ['err', '^'], ['', ''], ['err', 'Uncaught ' + r.kind + ': ' + r.msg]];
    return [['err', ch.file + (r.line ? ':' + r.line : '') + '  ✗ ' + r.msg]];
  }
  const CMD = { python: (f) => 'python ' + f, javascript: (f) => 'node ' + f, html: (f) => 'abrir ' + f + ' no navegador' };
  const iconeLang = (L) => (L.icon === 'html' ? '&lt;&gt;' : L.icon.toUpperCase());

  /* ------------------------------------------------------------------ */
  /* Janela                                                              */
  /* ------------------------------------------------------------------ */
  let ov = null, root = null, game = null, tela = 'fechado';
  const S = { ch: null, n: 0, code: '', helped: false, err: 0, ask: false, done: false, ran: false };
  const $ = (id) => document.getElementById(id);

  function montar() {
    if (ov) return;
    ov = document.createElement('div');
    ov.className = 'dlc-ov';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', TITULO);
    ov.innerHTML = '<div class="cd" id="dlcRoot"></div>';
    document.body.appendChild(ov);
    root = $('dlcRoot');
    ov.addEventListener('click', clique);
  }

  const barra = (nome, extra) => '<header class="cd__title"><span class="cd__dots" aria-hidden="true"><i></i><i></i><i></i></span>' +
    '<span class="cd__name"><b>DataCode</b> — ' + nome + '</span>' + (extra || '') +
    '<button class="cd__x" type="button" data-cd="close" aria-label="Fechar o DataCode">×</button></header>';

  function telaLista() {
    tela = 'lista';
    const lista = desafios(), n = feitos();
    root.classList.add('is-lista');
    root.innerHTML = barra('Fila de chamados', '<span class="cd__ticket">Turma de ADS · ' + n + '/' + lista.length + ' resolvidos</span>') +
      '<div class="dlc">' +
        '<div class="dlc__intro"><div><span class="cd__eyebrow">Central de Atendimento · DataLab</span>' +
          '<h2>Clientes com código quebrado</h2>' +
          '<p>Cada chamado é um arquivo de um cliente que não roda. Abra, ache o erro, conserte e clique em <b>Executar</b>. ' +
          'Sem ajuda: <b>' + XP.full + ' XP</b> · com o botão AJUDA: <b>' + XP.help + ' XP</b>.</p></div>' +
          '<div class="dlc__xp"><span class="cd__eyebrow">Seu XP</span><b>' + xpTotal() + '</b><i style="--p:' + Math.round(100 * n / Math.max(1, lista.length)) + '%"></i></div></div>' +
        '<ol class="dlc__lista">' + lista.map((c, i) => {
          const L = DL.CODE_LANG[c.lang], p = prog[c.id] || {};
          const st = p.ok ? (p.ajuda ? 'Resolvido · com ajuda' : 'Resolvido') : p.code ? 'Em andamento' : 'Aguardando';
          return '<li><button type="button" class="dlc-item' + (p.ok ? ' is-ok' : '') + '" data-cd="abrir" data-i="' + i + '" style="--d:' + (i * 35) + 'ms">' +
            '<em class="cd__lang cd__lang--' + L.icon + '">' + iconeLang(L) + '</em>' +
            '<span class="dlc-item__txt"><b>#' + (101 + i) + ' · ' + esc(c.subject) + '</b><small>' + esc(c.company) + ' · ' + esc(c.file) + '</small></span>' +
            '<span class="dlc-st' + (p.ok ? ' is-ok' : p.code ? ' is-wip' : '') + '">' + st + '</span></button></li>';
        }).join('') + '</ol>' +
      '</div>' +
      '<footer class="cd__status"><span><i class="cd__sdot"></i>DataLab · Trivento</span><span>' + n + ' de ' + lista.length + ' chamados</span><span class="cd__keys">Esc fecha</span></footer>';
    setTimeout(() => { const b = root.querySelector('.dlc-item:not(.is-ok)') || root.querySelector('.dlc-item'); if (b && !DL.MOBILE) b.focus({ preventScroll: true }); }, 60);
  }

  function telaEditor(i) {
    const ch = desafios()[i];
    if (!ch) return;
    const p = prog[ch.id] || {};
    S.ch = ch; S.n = i; S.code = p.ok ? (p.code || ch.code) : (p.code != null ? p.code : ch.code); S.helped = !!p.ajuda;
    S.err = 0; S.ask = false; S.done = false; S.ran = false;
    tela = 'editor';
    root.classList.remove('is-lista');
    const L = DL.CODE_LANG[ch.lang], nome = NOMES[i % NOMES.length], ini = nome.split(' ').map((w) => w[0]).slice(0, 2).join('');
    const pasta = 'cliente-' + ch.company.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    root.innerHTML = barra(esc(ch.file), '<span class="cd__ticket">Atendimento especial #' + (101 + i) + ' · só você</span>') +
      '<div class="cd__body">' +
        '<nav class="cd__act" aria-hidden="true"><i class="is-on"><svg viewBox="0 0 16 16"><path d="M3 1h6l4 4v10H3z M9 1v4h4" /></svg></i><i><svg viewBox="0 0 16 16"><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5 14 14" /></svg></i><i><svg viewBox="0 0 16 16"><path d="M5 3l8 5-8 5z" /></svg></i></nav>' +
        '<aside class="cd__files"><span class="cd__eyebrow">Explorador</span><span class="cd__folder">▾ ' + esc(pasta) + '</span>' +
          '<span class="cd__file is-on"><em class="cd__lang cd__lang--' + L.icon + '">' + iconeLang(L) + '</em>' + esc(ch.file) + '</span>' +
          '<button type="button" class="dlc__voltar" data-cd="lista">← Fila de chamados</button></aside>' +
        '<section class="cd__main">' +
          '<div class="cd__tabs"><span class="cd__tab"><em class="cd__lang cd__lang--' + L.icon + '">' + iconeLang(L) + '</em>' + esc(ch.file) + '<b id="dlcDirty" hidden>●</b></span>' +
            '<button type="button" class="cd__run" data-cd="run" title="Executar (Ctrl+Enter)"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3l8 5-8 5z" /></svg>Executar</button></div>' +
          '<div class="cd__ed"><ol class="cd__gut" id="dlcGut" aria-hidden="true"></ol><div class="cd__code"><pre class="cd__hl" id="dlcHl" aria-hidden="true"></pre>' +
            '<textarea id="dlcIn" spellcheck="false" autocomplete="off" autocapitalize="off" wrap="off" aria-label="Código de ' + esc(ch.file) + '"></textarea></div></div>' +
          '<div class="cd__panel' + (ch.lang === 'html' ? ' has-view' : '') + '"><div class="cd__pane"><span class="cd__ptab">Terminal</span><pre class="cd__term" id="dlcTerm" aria-live="polite"></pre></div>' +
            (ch.lang === 'html' ? '<div class="cd__pane"><span class="cd__ptab">Prévia da página</span><iframe class="cd__view" id="dlcView" sandbox="" title="Prévia da página"></iframe></div>' : '') + '</div>' +
        '</section>' +
        '<aside class="cd__side">' +
          '<button type="button" class="dlc__voltar dlc__voltar--m" data-cd="lista">← Fila de chamados</button>' +
          '<div class="cd__cust"><span class="cd__av" aria-hidden="true">' + esc(ini) + '</span><p><b>' + esc(nome) + '</b><span>' + esc(ch.company) + '</span></p></div>' +
          '<p class="cd__bubble">' + esc(ch.ask) + '</p>' +
          '<span class="cd__eyebrow">Sua tarefa</span><p class="cd__task">' + esc(ch.task) + '</p>' +
          '<div class="cd__reward" id="dlcReward"></div>' +
          '<button type="button" class="cd__go" data-cd="run"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3l8 5-8 5z" /></svg>Executar o código<small>Ctrl + Enter</small></button>' +
          '<div class="cd__helpbox" id="dlcHelp"></div>' +
          '<button type="button" class="cd__reset" data-cd="reset">Restaurar o arquivo original</button>' +
        '</aside>' +
      '</div>' +
      '<footer class="cd__status"><span><i class="cd__sdot"></i>' + L.name + '</span><span id="dlcPos">Ln 1, Col 1</span><span>UTF-8</span><span class="cd__keys">Ctrl+Enter executa · Esc volta</span></footer>' +
      '<div class="cd__win" id="dlcWin" hidden></div>';
    const ta = $('dlcIn');
    ta.value = S.code;
    ta.addEventListener('input', () => { S.code = ta.value; S.err = 0; paint(); dirty(); salvarRascunho(); });
    ta.addEventListener('scroll', sync);
    ta.addEventListener('keyup', pos);
    ta.addEventListener('click', pos);
    paint(); reward(); helpBox(); dirty();
    term(p.ok ? [['ok', '✓ Você já resolveu este chamado. Pode rodar de novo à vontade.']] : [['dim', 'Clique em Executar (ou Ctrl+Enter) para rodar o código.']]);
    setTimeout(() => { if (tela === 'editor' && !DL.MOBILE) ta.focus({ preventScroll: true }); }, 60);
  }

  let rascunhoT = 0;
  function salvarRascunho() {
    clearTimeout(rascunhoT);
    rascunhoT = setTimeout(() => {
      const p = prog[S.ch.id] || (prog[S.ch.id] = {});
      if (!p.ok) { p.code = S.code === S.ch.code ? undefined : S.code; gravarProg(prog); }
    }, 400);
  }
  function paint() {
    const ta = $('dlcIn'), ch = S.ch, lines = ta.value.split('\n'), hint = S.helped ? ch.hint.line : 0;
    $('dlcHl').innerHTML = lines.map((l, i) => '<span class="cd-l' + (S.err === i + 1 ? ' is-err' : '') + (hint === i + 1 ? ' is-hint' : '') + '">' + (hl(l, ch.lang) || ' ') + '</span>').join('\n') + '\n';
    $('dlcGut').innerHTML = lines.map((l, i) => '<li class="' + (S.err === i + 1 ? 'is-err' : hint === i + 1 ? 'is-hint' : '') + '">' + (i + 1) + '</li>').join('');
    sync();
  }
  function sync() {
    const ta = $('dlcIn');
    if (!ta) return;
    $('dlcHl').style.transform = 'translate(' + -ta.scrollLeft + 'px,' + -ta.scrollTop + 'px)';
    $('dlcGut').style.transform = 'translateY(' + -ta.scrollTop + 'px)';
  }
  function pos() {
    const ta = $('dlcIn'), before = ta.value.slice(0, ta.selectionStart).split('\n');
    $('dlcPos').textContent = 'Ln ' + before.length + ', Col ' + (before[before.length - 1].length + 1);
  }
  function dirty() { const d = $('dlcDirty'); if (d) d.hidden = S.code === S.ch.code; }
  function term(rows) {
    const el = $('dlcTerm');
    el.innerHTML = rows.map(([cls, txt]) => '<span class="' + (cls ? 'is-' + cls : '') + '">' + esc(txt) + '</span>').join('\n');
    el.scrollTop = el.scrollHeight;
  }
  function reward() {
    $('dlcReward').innerHTML = '<span class="cd__eyebrow">Recompensa</span>' + (S.helped
      ? '<b><s>' + XP.full + ' XP</s> ' + XP.help + ' XP</b><small>Você usou a ajuda</small>'
      : '<b>' + XP.full + ' XP</b><small>Resolvendo sem ajuda</small>');
  }
  // AJUDA: o primeiro clique pergunta, o segundo mostra a linha e como fica
  function helpBox() {
    const ch = S.ch, box = $('dlcHelp');
    if (S.helped) {
      box.innerHTML = '<div class="cd__hint"><span class="cd__eyebrow">Ajuda · linha ' + ch.hint.line + '</span><p>' + esc(ch.hint.text) + '</p>' +
        (ch.hint.learn ? '<span class="cd__eyebrow">Entenda</span><p class="cd__learn">' + esc(ch.hint.learn) + '</p>' : '') +
        '<span class="cd__eyebrow">Como fica</span><pre>' + (ch.hint.show || ch.hint.fix).split('\n').map((l) => hl(l, ch.lang)).join('\n') + '</pre></div>';
      return;
    }
    box.innerHTML = S.ask
      ? '<div class="cd__confirm"><p>Com a ajuda você ganha só <b>' + XP.help + ' XP</b> (em vez de ' + XP.full + ').</p><button type="button" class="cd__help is-yes" data-cd="help-yes">Sim, mostrar a ajuda</button><button type="button" class="cd__no" data-cd="help-no">Vou tentar sozinho</button></div>'
      : '<button type="button" class="cd__help" data-cd="help"><span class="cd__qm" aria-hidden="true">?</span><span>AJUDA<small>mostra onde está o erro · recompensa cai para ' + XP.help + ' XP</small></span></button>';
  }
  function mostrarAjuda() {
    S.helped = true; S.ask = false;
    const p = prog[S.ch.id] || (prog[S.ch.id] = {});
    if (!p.ok) { p.ajuda = true; gravarProg(prog); }
    helpBox(); reward(); paint();
    const ta = $('dlcIn');
    ta.scrollTop = Math.max(0, (S.ch.hint.line - 4) * 20);
    sync();
    if (DL.sfx) DL.sfx.blip();
  }

  function run() {
    if (S.done || tela !== 'editor') return;
    const ch = S.ch, code = $('dlcIn').value;
    S.ran = true;
    term([['cmd', '$ ' + CMD[ch.lang](ch.file)], ['dim', '…']]);
    const r = DL.CODE_CHECK(ch, code);
    if (ch.lang === 'html') $('dlcView').srcdoc = code.replace(/<script[\s\S]*?<\/script>/gi, '');
    const alvo = ch;
    setTimeout(() => {
      if (tela !== 'editor' || S.ch !== alvo) return;
      if (!r.ok) {
        S.err = r.line || 0;
        term([['cmd', '$ ' + CMD[ch.lang](ch.file)]].concat(errText(ch, code, r)));
        paint();
        const ed = root.querySelector('.cd__ed');
        if (ed) { ed.classList.remove('is-shake'); void ed.offsetWidth; ed.classList.add('is-shake'); }
        return;
      }
      S.err = 0; paint();
      const out = ch.lang === 'html' ? [['ok', '✓ Página aberta sem erros — veja a prévia ao lado.']] : (r.out ? String(r.out).split('\n').map((l) => ['', l]) : []).concat([['ok', '✓ O programa rodou sem erros.']]);
      term([['cmd', '$ ' + CMD[ch.lang](ch.file)]].concat(out));
      vitoria(code);
    }, 380);
  }
  function vitoria(code) {
    S.done = true;
    const ch = S.ch, p = prog[ch.id] || (prog[ch.id] = {}), novo = !p.ok;
    if (novo) { p.ok = true; p.ajuda = !!S.helped; }
    p.code = code;
    gravarProg(prog);
    if (DL.DataLabADS) DL.DataLabADS.atualizar();
    const xp = p.ajuda ? XP.help : XP.full, lista = desafios(), prox = lista.findIndex((c) => !(prog[c.id] && prog[c.id].ok));
    const nome = NOMES[S.n % NOMES.length].split(' ')[0], tudo = prox < 0;
    const w = $('dlcWin');
    w.innerHTML = '<div class="cd__wcard"><span class="cd__wok" aria-hidden="true">✓</span><b>' + (tudo ? 'Fila zerada!' : 'Código consertado!') + '</b>' +
      '<p>' + esc(nome) + ': "Funcionou! Muito obrigado 🙌"</p>' +
      '<div class="cd__wxp"><span>' + (novo ? '+' + xp + ' XP' : 'Já resolvido') + '</span><span>' + feitos() + '/' + lista.length + ' chamados</span></div>' +
      (p.ajuda ? '<small>Com ajuda. Sem ajuda seriam ' + XP.full + ' XP.</small>' : '<small>Sem ajuda: recompensa cheia.</small>') +
      (tudo ? '<small>Você resolveu todos os chamados de código da turma de ADS. 🎉</small>' : '') +
      (prox >= 0 ? '<button type="button" class="cd__go" data-cd="abrir" data-i="' + prox + '">Próximo chamado →</button>' : '') +
      '<button type="button" class="cd__no" data-cd="lista">Voltar para a fila</button></div>';
    w.hidden = false;
    if (game) game.toast(novo ? 'Chamado resolvido! +' + xp + ' XP' : 'Chamado resolvido de novo.', 'ok');
    if (DL.sfx) DL.sfx.blip();
  }

  function clique(ev) {
    if (ev.target === ov) return fechar();
    const b = ev.target.closest('[data-cd]');
    if (!b) return;
    const a = b.dataset.cd;
    if (a === 'close') return fechar();
    if (a === 'lista') return telaLista();
    if (a === 'abrir') { if (DL.sfx) DL.sfx.blip(); return telaEditor(+b.dataset.i); }
    if (a === 'run') return run();
    if (a === 'help') { S.ask = true; return helpBox(); }
    if (a === 'help-no') { S.ask = false; return helpBox(); }
    if (a === 'help-yes') return mostrarAjuda();
    if (a === 'reset') {
      const ta = $('dlcIn');
      ta.value = S.code = S.ch.code; S.err = 0; paint(); dirty(); salvarRascunho();
      term([['dim', 'Arquivo restaurado.']]);
      if (!DL.MOBILE) ta.focus();
    }
  }

  // o editor fica com o teclado enquanto está aberto (o jogo não anda nem abre painéis ao digitar)
  addEventListener('keydown', (ev) => {
    if (tela === 'fechado') return;
    ev.stopImmediatePropagation();
    if (ev.code === 'Escape') { ev.preventDefault(); return tela === 'editor' ? telaLista() : fechar(); }
    if (tela !== 'editor') return;
    const ta = $('dlcIn');
    if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') { ev.preventDefault(); return run(); }
    if (ev.target !== ta) return;
    const ind = S.ch.lang === 'python' ? '    ' : '  ';
    if (ev.key === 'Tab') {
      ev.preventDefault();
      if (ev.shiftKey) {
        const s = ta.value.lastIndexOf('\n', ta.selectionStart - 1) + 1, lead = ta.value.slice(s).match(/^ {1,4}/);
        if (lead) { const n = Math.min(lead[0].length, ind.length); ta.setRangeText('', s, s + n, 'end'); }
      } else ta.setRangeText(ind, ta.selectionStart, ta.selectionEnd, 'end');
      ta.dispatchEvent(new Event('input'));
      return;
    }
    if (ev.key === 'Enter' && !ev.shiftKey) {
      // mantém o recuo; um nível a mais depois de ':' (Python) ou '{' (JavaScript)
      ev.preventDefault();
      const s = ta.value.lastIndexOf('\n', ta.selectionStart - 1) + 1, line = ta.value.slice(s, ta.selectionStart);
      let lead = (line.match(/^\s*/) || [''])[0];
      if ((S.ch.lang === 'python' && /:\s*$/.test(line)) || (S.ch.lang === 'javascript' && /\{\s*$/.test(line))) lead += ind;
      ta.setRangeText('\n' + lead, ta.selectionStart, ta.selectionEnd, 'end');
      ta.dispatchEvent(new Event('input'));
      pos();
    }
  }, true);

  function abrir(jogo) {
    if (!DL.CODE_CHECK || !DL.CODE_CHALLENGES) throw new Error('DataCode: faltam os desafios (datalab-codigo-desafios.js)');
    game = jogo || DL.game;
    montar();
    telaLista();
    ov.classList.add('is-open');
    if (game) { game.locked = true; if (game.keys) game.keys.clear(); }
  }
  function fechar() {
    if (tela === 'fechado') return;
    tela = 'fechado';
    ov.classList.remove('is-open');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (game) game.locked = false;
  }

  DL.DataLabCodigo = { abrir, fechar, aberto: () => tela !== 'fechado', FILA, XP, desafios, feitos, xpTotal };
  DL.Minigames = DL.Minigames || {};
  DL.Minigames[ID] = { titulo: TITULO, curso: 'ads', ranking: false, abrir: (jogo) => abrir(jogo), aberto: () => tela !== 'fechado' };
  if (DL.DataLabADS) {
    DL.DataLabADS.registrar({
      id: ID, mesa: 'MESA-01', titulo: 'DataCode · chamados de código', rotulo: 'Task de ADS · DataCode (chamados de código)',
      abrir: (jogo) => DL.Minigame && DL.Minigame.abrir ? DL.Minigame.abrir(ID, jogo) : abrir(jogo),
      progresso: () => ({ feitas: feitos(), total: desafios().length }),
    });
  }
})();
