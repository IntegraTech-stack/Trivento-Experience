/* DataLab — the code challenges of the special help desk tickets (helpdesk.js → codigo.js, the DataCode editor).
   A customer has a small file with a syntax error (or asks for a simple HTML page); only the player can help.
   Each challenge: the file, the customer's message, what to do, the broken code, the hint the AJUDA button shows,
   what the program prints once it works, and `must`: what the fixed file must still have (so that erasing
   everything doesn't count as fixing it).
   DL.CODE_CHECK(challenge, code) reads the code the way the language would and answers
     { ok: true, out }                      — it runs: `out` is what the terminal shows
     { ok: false, line, msg, kind }         — the error, the line it is on (1-based, or 0 when unknown)
   The readers are small on purpose: Python (brackets, strings, ':' after def/if/for…, indentation), JavaScript
   (brackets and strings with their lines, then the browser's own parser) and HTML (tags opened and closed,
   attribute quotes). Works in the browser and in Node (tests/sim-codigo.js). */
(function (root) {
  'use strict';
  const DL = root.DL || (root.DL = {});

  /* ------------------------------------------------------------------ */
  /* The challenges                                                      */
  /* ------------------------------------------------------------------ */
  const C = [
    /* ---------- Python ---------- */
    {
      id: 'py_dois_pontos', lang: 'python', file: 'saudacao.py', company: 'Padaria Pão Quente',
      subject: 'Script de boas-vindas dá erro',
      ask: 'Oi! Fiz um programinha em Python para dar boas-vindas aos clientes da padaria, mas ele nem roda. Diz "SyntaxError". Pode olhar?',
      task: 'Faça o programa rodar sem erro.',
      code: 'def saudacao(nome)\n    return "Olá, " + nome + "! O pão saiu agora."\n\nprint(saudacao("Ana"))\nprint(saudacao("Bruno"))\n',
      hint: { line: 1, text: 'Em Python, toda linha que começa com def termina com dois-pontos ( : ).', fix: 'def saudacao(nome):' },
      out: 'Olá, Ana! O pão saiu agora.\nOlá, Bruno! O pão saiu agora.',
      must: [[/def\s+saudacao\s*\(\s*nome\s*\)\s*:/, 'A função saudacao(nome) precisa continuar existindo.'], [/print\s*\(\s*saudacao\s*\(\s*"Ana"\s*\)\s*\)/, 'O print da Ana sumiu.']],
    },
    {
      id: 'py_parenteses', lang: 'python', file: 'pedido.py', company: 'Mercado Bom Preço',
      subject: 'Conta do pedido não roda',
      ask: 'Bom dia! Esse script soma o pedido do cliente, mas aparece "\'(\' was never closed". Não sei programar direito… me ajuda?',
      task: 'Corrija o erro para o total aparecer.',
      code: 'precos = [12.5, 8.0, 30.0]\ntotal = sum(precos)\nprint("Total do pedido: R$", total\nprint("Obrigado pela compra!")\n',
      hint: { line: 3, text: 'O print da linha 3 abriu um parêntese ( e não fechou. Coloque ) no fim da linha.', fix: 'print("Total do pedido: R$", total)' },
      out: 'Total do pedido: R$ 50.5\nObrigado pela compra!',
      must: [[/sum\s*\(\s*precos\s*\)/, 'A soma dos preços (sum) precisa continuar no código.'], [/print\s*\(\s*"Total do pedido: R\$"\s*,\s*total\s*\)/, 'O print do total precisa continuar.']],
    },
    {
      id: 'py_recuo', lang: 'python', file: 'estoque.py', company: 'Padaria Pão Quente',
      subject: 'Aviso de estoque com erro',
      ask: 'O programa que avisa se ainda tem pão está dando "IndentationError". O que é isso?? 😅',
      task: 'Arrume o recuo (os espaços no começo da linha) para o programa rodar.',
      code: 'estoque = 3\n\nif estoque > 0:\nprint("Tem pão fresquinho!")\nelse:\n    print("Acabou o pão")\n',
      hint: { line: 4, text: 'O que fica "dentro" do if precisa de 4 espaços no começo da linha.', fix: '    print("Tem pão fresquinho!")' },
      out: 'Tem pão fresquinho!',
      must: [[/if\s+estoque\s*>\s*0\s*:/, 'O if do estoque precisa continuar.'], [/\n[ \t]+print\s*\(\s*"Tem pão fresquinho!"\s*\)/, 'O print "Tem pão fresquinho!" precisa ficar dentro do if.']],
    },
    /* ---------- JavaScript ---------- */
    {
      id: 'js_chave', lang: 'javascript', file: 'desconto.js', company: 'Ótica Visão',
      subject: 'Calculadora de desconto travou',
      ask: 'Olá! A calculadora de desconto do nosso site parou. O console mostra "Unexpected end of input". Consegue consertar?',
      task: 'Corrija o código para o desconto ser calculado.',
      code: 'function calcularDesconto(preco) {\n  const desconto = preco * 0.1;\n  return preco - desconto;\n\nconsole.log(calcularDesconto(200));\n',
      errLine: 1, // the error points at the { left open; the fix goes after the return
      hint: { line: 4, text: 'A função abriu uma chave { na linha 1 e nunca fechou. Coloque } depois do return.', fix: '}', show: '  return preco - desconto;\n}' },
      out: '180',
      must: [[/function\s+calcularDesconto\s*\(\s*preco\s*\)/, 'A função calcularDesconto precisa continuar.'], [/console\.log\s*\(\s*calcularDesconto\s*\(\s*200\s*\)\s*\)/, 'O console.log precisa continuar.']],
    },
    {
      id: 'js_aspas', lang: 'javascript', file: 'boasvindas.js', company: 'Hotel Mirante',
      subject: 'Mensagem do site com erro',
      ask: 'Boa tarde! Mexi na mensagem de boas-vindas do site do hotel e agora ela não aparece mais. Diz "Invalid or unexpected token".',
      task: 'Encontre o texto que ficou sem fechar as aspas.',
      code: 'const hotel = "Hotel Mirante;\nconst quartos = 12;\nconsole.log("Bem-vindo ao " + hotel);\nconsole.log("Quartos livres: " + quartos);\n',
      hint: { line: 1, text: 'O texto "Hotel Mirante abriu aspas e não fechou. Coloque " antes do ponto e vírgula.', fix: 'const hotel = "Hotel Mirante";' },
      out: 'Bem-vindo ao Hotel Mirante\nQuartos livres: 12',
      must: [[/const\s+hotel\s*=\s*"Hotel Mirante"/, 'O nome do hotel precisa continuar "Hotel Mirante".'], [/console\.log\s*\(\s*"Bem-vindo ao "\s*\+\s*hotel\s*\)/, 'A mensagem de boas-vindas precisa continuar.']],
    },
    {
      id: 'js_virgula', lang: 'javascript', file: 'pedido.js', company: 'Agência Pixel',
      subject: 'Objeto do pedido quebrado',
      ask: 'Oi! Montei o pedido em JavaScript e dá "Unexpected identifier". Olhei várias vezes e não achei 🤔',
      task: 'Corrija o objeto pedido para o total aparecer.',
      code: 'const pedido = {\n  item: "Café",\n  quantidade: 2\n  preco: 8\n};\n\nconsole.log(pedido.item, "-", pedido.quantidade * pedido.preco);\n',
      errLine: 4, // the parser trips on the next line (preco); the comma goes on the line before
      hint: { line: 3, text: 'Num objeto, cada linha separa da próxima com vírgula. Falta a vírgula depois do 2.', fix: '  quantidade: 2,' },
      out: 'Café - 16',
      must: [[/quantidade\s*:\s*2\s*,/, 'A quantidade precisa continuar 2.'], [/preco\s*:\s*8/, 'O preço precisa continuar 8.'], [/console\.log\s*\(/, 'O console.log precisa continuar.']],
    },
    /* ---------- HTML ---------- */
    {
      id: 'html_fecha', lang: 'html', file: 'index.html', company: 'Clínica Vida',
      subject: 'Página da clínica toda errada',
      ask: 'Oi! O título da página da clínica fechou errado e agora a página inteira fica gigante. Pode corrigir o HTML?',
      task: 'Feche a tag do título com a tag certa.',
      code: '<!DOCTYPE html>\n<html>\n  <body>\n    <h1>Clínica Vida</h2>\n    <p>Consultas de segunda a sábado.</p>\n    <p>Telefone: (11) 4002-8922</p>\n  </body>\n</html>\n',
      hint: { line: 4, text: 'O título abriu com <h1>, então precisa fechar com </h1> (e não </h2>).', fix: '    <h1>Clínica Vida</h1>' },
      must: [[/<h1>\s*Clínica Vida\s*<\/h1>/, 'O título "Clínica Vida" precisa continuar em um <h1>.'], [/<p>[^<]*segunda a sábado[^<]*<\/p>/, 'O parágrafo das consultas sumiu.']],
    },
    {
      id: 'html_aspas', lang: 'html', file: 'index.html', company: 'Escola Saber',
      subject: 'Logo da escola sumiu do site',
      ask: 'Olá! A imagem do logo da escola não aparece mais e o texto alternativo sumiu. Acho que mexi errado no HTML…',
      task: 'Corrija a tag <img> para o logo voltar.',
      code: '<!DOCTYPE html>\n<html>\n  <body>\n    <img src="logo.png alt="Logo da Escola Saber">\n    <h1>Escola Saber</h1>\n    <p>Matrículas abertas!</p>\n  </body>\n</html>\n',
      hint: { line: 4, text: 'O src="logo.png abriu aspas e não fechou. Feche as aspas depois de logo.png.', fix: '    <img src="logo.png" alt="Logo da Escola Saber">' },
      must: [[/<img\s+src="logo\.png"\s+alt="Logo da Escola Saber"\s*\/?>/, 'A imagem precisa ter src="logo.png" e alt="Logo da Escola Saber".'], [/<h1>\s*Escola Saber\s*<\/h1>/, 'O título precisa continuar.']],
    },
    {
      id: 'html_fazer', lang: 'html', file: 'index.html', company: 'Transportes Rota Sul', make: true,
      subject: 'Quer uma página simples',
      ask: 'Oi! Preciso de uma página bem simples para a transportadora: um título com o nome "Rota Sul" e um parágrafo dizendo que a gente entrega em todo o estado. Consegue fazer?',
      task: 'Escreva um <h1> com "Rota Sul" e um <p> com uma frase sobre as entregas.',
      code: '<!DOCTYPE html>\n<html>\n  <body>\n    <!-- escreva aqui: um título <h1> e um parágrafo <p> -->\n\n  </body>\n</html>\n',
      hint: { line: 5, text: 'Escreva as duas linhas abaixo do comentário, dentro do <body>.', fix: '    <h1>Rota Sul</h1>\n    <p>Entregamos em todo o estado!</p>' },
      must: [[/<h1>\s*[^<]*Rota Sul[^<]*<\/h1>/i, 'Falta o título: <h1>Rota Sul</h1>'], [/<p>\s*[^<\s][^<]*<\/p>/, 'Falta o parágrafo: <p>sua frase</p>']],
    },
  ];
  DL.CODE_CHALLENGES = C;
  DL.CODE_LANG = {
    python: { name: 'Python', icon: 'py', color: '#ffd43b' },
    javascript: { name: 'JavaScript', icon: 'js', color: '#f7df1e' },
    html: { name: 'HTML', icon: 'html', color: '#e44d26' },
  };

  /* ------------------------------------------------------------------ */
  /* Python                                                              */
  /* ------------------------------------------------------------------ */
  const PAIR = { ')': '(', ']': '[', '}': '{' };
  const BLOCK = /^(def|if|elif|else|for|while|class|try|except|finally|with)\b/;
  function lintPython(code) {
    const lines = code.replace(/\t/g, '    ').split('\n');
    const stack = [];
    let prevColon = null, prevIndent = 0;
    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i], n = i + 1;
      const startsInside = stack.length > 0;
      // scan the characters: strings, comments, brackets
      let q = null, body = '';
      for (let k = 0; k < raw.length; k++) {
        const ch = raw[k];
        if (q) { if (ch === '\\') { k++; continue; } if (ch === q) q = null; continue; }
        if (ch === '#') break;
        if (ch === '"' || ch === "'") { q = ch; body += ch; continue; }
        if ('([{'.indexOf(ch) >= 0) stack.push({ ch, line: n });
        else if (PAIR[ch]) {
          const top = stack.pop();
          if (!top) return { line: n, kind: 'SyntaxError', msg: "unmatched '" + ch + "'" };
          if (top.ch !== PAIR[ch]) return { line: n, kind: 'SyntaxError', msg: "closing parenthesis '" + ch + "' does not match opening parenthesis '" + top.ch + "'" + (top.line !== n ? ' on line ' + top.line : '') };
        }
        body += ch;
      }
      if (q) return { line: n, kind: 'SyntaxError', msg: 'unterminated string literal (detected at line ' + n + ')' };
      const text = body.trim();
      if (!text || startsInside) continue;
      const indent = raw.length - raw.replace(/^\s+/, '').length;
      // a block needs its body indented; an indented line with no block above it is an error too
      if (prevColon && indent <= prevIndent) return { line: n, kind: 'IndentationError', msg: "expected an indented block after '" + prevColon.word + "' statement on line " + prevColon.line };
      if (!prevColon && indent > prevIndent && i > 0) return { line: n, kind: 'IndentationError', msg: 'unexpected indent' };
      const m = text.match(BLOCK);
      if (m && stack.length === 0 && !/:$/.test(text)) return { line: n, kind: 'SyntaxError', msg: "expected ':'" };
      prevColon = m && /:$/.test(text) ? { word: m[1], line: n } : null;
      prevIndent = indent;
      // a statement that goes on in the next line (an open bracket) keeps the indentation it started with
    }
    if (stack.length) { const top = stack[stack.length - 1]; return { line: top.line, kind: 'SyntaxError', msg: "'" + top.ch + "' was never closed" }; }
    if (prevColon) return { line: prevColon.line, kind: 'SyntaxError', msg: "expected an indented block after '" + prevColon.word + "' statement on line " + prevColon.line };
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* JavaScript                                                          */
  /* ------------------------------------------------------------------ */
  function lintJs(code) {
    const lines = code.split('\n');
    const stack = [];
    let q = null, block = false;
    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i], n = i + 1;
      for (let k = 0; k < raw.length; k++) {
        const ch = raw[k], nx = raw[k + 1];
        if (block) { if (ch === '*' && nx === '/') { block = false; k++; } continue; }
        if (q) { if (ch === '\\') { k++; continue; } if (ch === q) q = null; continue; }
        if (ch === '/' && nx === '/') break;
        if (ch === '/' && nx === '*') { block = true; k++; continue; }
        if (ch === '"' || ch === "'" || ch === '`') { q = ch; continue; }
        if ('([{'.indexOf(ch) >= 0) stack.push({ ch, line: n });
        else if (PAIR[ch]) {
          const top = stack.pop();
          if (!top || top.ch !== PAIR[ch]) return { line: n, kind: 'SyntaxError', msg: "Unexpected token '" + ch + "'" };
        }
      }
      // a "…" or '…' string ends on its own line (a `…` one may go on)
      if (q && q !== '`') return { line: n, kind: 'SyntaxError', msg: 'Invalid or unexpected token' };
    }
    if (q) return { line: lines.length, kind: 'SyntaxError', msg: 'Unterminated template literal' };
    if (stack.length) { const top = stack[stack.length - 1]; return { line: top.line, kind: 'SyntaxError', msg: "Unexpected end of input ('" + top.ch + "' aberto na linha " + top.line + ' não foi fechado)' }; }
    // the rest: the engine's own parser (parsing only, nothing runs)
    try { new Function(code); } catch (e) {
      return { line: prefixLine(lines, e.message) || guessLine(code, e), kind: 'SyntaxError', msg: e.message };
    }
    return null;
  }
  // the parser doesn't say the line: read the code up to each line (closing the brackets still open there, so a
  // cut in the middle of a block isn't an error); the first cut that already fails, with the same message as the
  // whole file, is the line of the error
  function openers(text) {
    const st = [];
    let q = null, block = false;
    for (let k = 0; k < text.length; k++) {
      const ch = text[k], nx = text[k + 1];
      if (block) { if (ch === '*' && nx === '/') { block = false; k++; } continue; }
      if (q) { if (ch === '\\') { k++; continue; } if (ch === q || (ch === '\n' && q !== '`')) q = null; continue; }
      if (ch === '/' && nx === '/') { const e = text.indexOf('\n', k); if (e < 0) break; k = e; continue; }
      if (ch === '/' && nx === '*') { block = true; k++; continue; }
      if (ch === '"' || ch === "'" || ch === '`') { q = ch; continue; }
      if ('([{'.indexOf(ch) >= 0) st.push(ch);
      else if (PAIR[ch]) st.pop();
    }
    return st;
  }
  const CLOSE = { '(': ')', '[': ']', '{': '}' };
  function prefixLine(lines, full) {
    let first = 0;
    for (let k = 1; k <= lines.length; k++) {
      const text = lines.slice(0, k).join('\n');
      try { new Function(text + '\n' + openers(text).reverse().map((c) => CLOSE[c]).join('')); } catch (e) {
        if (e.message === full) return k;
        if (!first) first = k;
      }
    }
    return first;
  }
  // the parser doesn't say the line: try the line where its "Unexpected identifier 'x'" points
  function guessLine(code, e) {
    const m = /'([^']+)'/.exec(e.message || '');
    if (!m) return 0;
    const lines = code.split('\n');
    for (let i = 0; i < lines.length; i++) if (new RegExp('(^|[^\\w$])' + m[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^\\w$]|$)').test(lines[i])) return i + 1;
    return 0;
  }

  /* ------------------------------------------------------------------ */
  /* HTML                                                                */
  /* ------------------------------------------------------------------ */
  const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
  function lintHtml(code) {
    const lineAt = (idx) => code.slice(0, idx).split('\n').length;
    const stack = [];
    const re = /<!--[\s\S]*?-->|<!DOCTYPE[^>]*>|<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^>]*)>/g;
    let m;
    while ((m = re.exec(code))) {
      if (!m[2]) continue;
      const close = !!m[1], tag = m[2].toLowerCase(), attrs = m[3] || '', n = lineAt(m.index);
      if ((attrs.match(/"/g) || []).length % 2) return { line: n, kind: 'Erro', msg: 'a tag <' + tag + '> tem aspas abertas que não foram fechadas' };
      if (/<\s*$/.test(attrs) || attrs.indexOf('<') >= 0) return { line: n, kind: 'Erro', msg: 'a tag <' + tag + '> não foi fechada com >' };
      if (close) {
        if (VOID.has(tag)) continue;
        const top = stack[stack.length - 1];
        if (top && top.tag === tag) { stack.pop(); continue; }
        const deep = stack.map((x) => x.tag).lastIndexOf(tag);
        if (top && deep >= 0) return { line: top.line, kind: 'Erro', msg: 'a tag <' + top.tag + '> da linha ' + top.line + ' não foi fechada antes de </' + tag + '>' };
        if (top) return { line: n, kind: 'Erro', msg: '</' + tag + '> fecha uma tag que não foi aberta (a última aberta foi <' + top.tag + '>, na linha ' + top.line + ')' };
        return { line: n, kind: 'Erro', msg: '</' + tag + '> fecha uma tag que não foi aberta' };
      }
      if (!VOID.has(tag) && !/\/\s*$/.test(attrs)) stack.push({ tag, line: n });
    }
    if (stack.length) { const top = stack[stack.length - 1]; return { line: top.line, kind: 'Erro', msg: 'a tag <' + top.tag + '> da linha ' + top.line + ' não foi fechada' }; }
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* Checking a challenge                                                */
  /* ------------------------------------------------------------------ */
  const LINT = { python: lintPython, javascript: lintJs, html: lintHtml };
  DL.CODE_CHECK = function (ch, code) {
    code = String(code == null ? '' : code).replace(/\r\n?/g, '\n');
    const err = LINT[ch.lang](code);
    if (err) return Object.assign({ ok: false }, err);
    // what the fixed file must have; a 3rd/4th item = the line and the language's error (a name typed wrong…)
    for (const [re, why, line, kind] of ch.must || []) if (!re.test(code)) return { ok: false, line: line || 0, kind: kind || 'Ainda não', msg: why };
    return { ok: true, out: (typeof ch.out === 'function' ? ch.out(code) : ch.out) || '' };
  };
  DL.CODE_LINT = LINT;
})(typeof window !== 'undefined' ? window : globalThis);
