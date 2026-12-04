/* Venti Experience — o notebook da faculdade: uma área de trabalho no estilo Windows.
   Janelas que abrem, arrastam, minimizam, maximizam e fecham; barra de tarefas com menu Iniciar e relógio;
   VS Code (Explorer, abas, editor com cores, terminal integrado, pesquisa, Git e extensões), Terminal,
   Explorador de Arquivos, Bloco de Notas, Navegador e Lixeira.
   Tudo é local: os arquivos ficam no localStorage. O JavaScript dos alunos roda no MiniJS (abaixo),
   um interpretador próprio com lista de permissões — nada de eval nem new Function.
   Uso: DL.Notebook.abrir(game) · DL.Notebook.fechar() · DL.Notebook.aberto() */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});

  /* =================================================================== */
  /* MiniJS — interpretador de um JavaScript "de aula"                    */
  /* =================================================================== */
  const MiniJS = (() => {
    class MiniError extends Error {
      constructor(kind, msg, line) { super(msg); this.kind = kind; this.line = line; }
    }
    const KEYWORDS = new Set(['let', 'const', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'do', 'break',
      'continue', 'true', 'false', 'null', 'undefined', 'typeof', 'new', 'class', 'this', 'throw', 'try']);
    const PUNCT3 = ['===', '!==', '**=', '...'];
    const PUNCT2 = ['=>', '==', '!=', '<=', '>=', '&&', '||', '??', '++', '--', '+=', '-=', '*=', '/=', '%=', '**', '?.'];
    const PUNCT1 = '{}()[];,.:?+-*/%<>=!';
    const RE_NUM = /(?:0[xX][0-9a-fA-F]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/y;
    const RE_ID = /[A-Za-z_$\u00C0-\u00FF][\w$\u00C0-\u00FF]*/y;
    const ASSIGN_OPS = new Set(['=', '+=', '-=', '*=', '/=', '%=', '**=']);
    const PREC = { '??': 1, '||': 2, '&&': 3, '==': 4, '!=': 4, '===': 4, '!==': 4, '<': 5, '>': 5, '<=': 5, '>=': 5,
      '+': 6, '-': 6, '*': 7, '/': 7, '%': 7, '**': 8 };
    const unescape = (ch) => (ch === 'n' ? '\n' : ch === 't' ? '\t' : ch === 'r' ? '\r' : ch === '0' ? '\0' : ch === undefined ? '' : ch);

    function tokenize(src, line0) {
      const out = [], n = src.length;
      let i = 0, line = line0 || 1;
      while (i < n) {
        const c = src[i];
        if (c === '\n') { line++; i++; continue; }
        if (c === ' ' || c === '\t' || c === '\r' || c === '\u00a0' || c === '\f' || c === '\v') { i++; continue; }
        if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
        if (c === '/' && src[i + 1] === '*') {
          const end = src.indexOf('*/', i + 2);
          if (end < 0) throw new MiniError('SyntaxError', 'comentário /* sem o */ de fechamento', line);
          for (let k = i; k < end; k++) if (src[k] === '\n') line++;
          i = end + 2; continue;
        }
        if ((c >= '0' && c <= '9') || (c === '.' && src[i + 1] >= '0' && src[i + 1] <= '9')) {
          RE_NUM.lastIndex = i;
          const m = RE_NUM.exec(src);
          out.push({ t: 'num', v: Number(m[0]), line }); i += m[0].length; continue;
        }
        if (c === '"' || c === "'") {
          let s = '', j = i + 1;
          for (;;) {
            if (j >= n || src[j] === '\n') throw new MiniError('SyntaxError', 'texto (string) sem as aspas de fechamento', line);
            const ch = src[j];
            if (ch === c) break;
            if (ch === '\\') { s += unescape(src[j + 1]); j += 2; continue; }
            s += ch; j++;
          }
          out.push({ t: 'str', v: s, line }); i = j + 1; continue;
        }
        if (c === '`') {
          const quasis = [], exprs = [], startLine = line;
          let s = '', j = i + 1;
          for (;;) {
            if (j >= n) throw new MiniError('SyntaxError', 'template string sem a ` de fechamento', startLine);
            const ch = src[j];
            if (ch === '`') break;
            if (ch === '\\') { s += unescape(src[j + 1]); j += 2; continue; }
            if (ch === '$' && src[j + 1] === '{') {
              const exprLine = line;
              let depth = 1, k = j + 2;
              for (; k < n; k++) {
                if (src[k] === '{') depth++;
                else if (src[k] === '}' && !--depth) break;
                else if (src[k] === '\n') line++;
              }
              if (depth) throw new MiniError('SyntaxError', 'faltou fechar o ${ … } da template string', exprLine);
              quasis.push(s); s = '';
              exprs.push({ src: src.slice(j + 2, k), line: exprLine });
              j = k + 1; continue;
            }
            if (ch === '\n') line++;
            s += ch; j++;
          }
          quasis.push(s);
          out.push({ t: 'tpl', quasis, exprs, line: startLine }); i = j + 1; continue;
        }
        RE_ID.lastIndex = i;
        const id = RE_ID.exec(src);
        if (id) { out.push({ t: KEYWORDS.has(id[0]) ? 'kw' : 'id', v: id[0], line }); i += id[0].length; continue; }
        const p3 = src.substr(i, 3), p2 = src.substr(i, 2);
        if (PUNCT3.includes(p3)) { out.push({ t: 'p', v: p3, line }); i += 3; continue; }
        if (PUNCT2.includes(p2) && !(p2 === '?.' && src[i + 2] >= '0' && src[i + 2] <= '9')) { out.push({ t: 'p', v: p2, line }); i += 2; continue; }
        if (PUNCT1.includes(c)) { out.push({ t: 'p', v: c, line }); i++; continue; }
        throw new MiniError('SyntaxError', `caractere inesperado '${c}'`, line);
      }
      out.push({ t: 'eof', v: '', line });
      return out;
    }

    function parser(src, line0) {
      const toks = tokenize(src, line0);
      let p = 0;
      const peek = (o = 0) => toks[Math.min(p + o, toks.length - 1)];
      const isP = (v, o = 0) => { const t = peek(o); return (t.t === 'p' || t.t === 'kw') && t.v === v; };
      const eat = (v) => (isP(v) ? (p++, true) : false);
      const fail = (msg, t = peek()) => {
        const near = t.t === 'eof' ? ' (o código terminou antes)' : ` perto de '${t.t === 'str' ? '"' + t.v + '"' : t.t === 'tpl' ? '`…`' : t.v}'`;
        throw new MiniError('SyntaxError', msg + near, t.line);
      };
      const expect = (v) => { if (!eat(v)) fail(`esperava '${v}'`); };
      const ident = () => { const t = peek(); if (t.t !== 'id') fail('esperava um nome'); p++; return t.v; };
      const semi = () => { eat(';'); };

      function program() {
        const body = [];
        while (peek().t !== 'eof') body.push(statement());
        return { type: 'Block', body };
      }
      function block() {
        expect('{');
        const body = [];
        while (!isP('}')) { if (peek().t === 'eof') fail("faltou fechar com '}'"); body.push(statement()); }
        p++;
        return { type: 'Block', body };
      }
      function varDecl() {
        const t = peek(); p++;
        const decls = [];
        do {
          const name = ident();
          let init = null;
          if (eat('=')) init = assign();
          else if (t.v === 'const') fail(`a constante '${name}' precisa de um valor (const ${name} = …)`);
          decls.push({ name, init });
        } while (eat(','));
        return { type: 'Var', kind: t.v, decls, line: t.line };
      }
      function statement() {
        const t = peek();
        if (eat(';')) return { type: 'Empty', line: t.line };
        if (isP('{')) return block();
        if (isP('let') || isP('const') || isP('var')) { const s = varDecl(); semi(); return s; }
        if (eat('function')) { const name = ident(); return { type: 'FuncDecl', name, fn: fnRest(name, t.line), line: t.line }; }
        if (eat('return')) {
          let arg = null;
          if (!isP(';') && !isP('}') && peek().t !== 'eof' && peek().line === t.line) arg = expression();
          semi();
          return { type: 'Return', arg, line: t.line };
        }
        if (eat('if')) {
          expect('('); const test = expression(); expect(')');
          const cons = statement();
          const alt = eat('else') ? statement() : null;
          return { type: 'If', test, cons, alt, line: t.line };
        }
        if (eat('while')) { expect('('); const test = expression(); expect(')'); return { type: 'While', test, body: statement(), line: t.line }; }
        if (eat('do')) {
          const body = statement(); expect('while'); expect('('); const test = expression(); expect(')'); semi();
          return { type: 'DoWhile', test, body, line: t.line };
        }
        if (eat('for')) return forStmt(t);
        if (eat('break')) { semi(); return { type: 'Break', line: t.line }; }
        if (eat('continue')) { semi(); return { type: 'Continue', line: t.line }; }
        if (eat('throw')) { const arg = expression(); semi(); return { type: 'Throw', arg, line: t.line }; }
        if (isP('class') || isP('try')) fail(`'${t.v}' ainda não é suportado no laboratório`);
        const expr = expression(); semi();
        return { type: 'Expr', expr, line: t.line };
      }
      function forStmt(t) {
        expect('(');
        if ((isP('let') || isP('const') || isP('var')) && peek(1).t === 'id' && peek(2).t === 'id' && (peek(2).v === 'of' || peek(2).v === 'in')) {
          const kind = peek().v; p++;
          const name = ident(), of = peek().v === 'of'; p++;
          const iter = expression(); expect(')');
          return { type: 'ForOf', kind, name, of, iter, body: statement(), line: t.line };
        }
        let init = null;
        if (!isP(';')) init = (isP('let') || isP('const') || isP('var')) ? varDecl() : { type: 'Expr', expr: expression(), line: t.line };
        expect(';');
        const test = isP(';') ? null : expression(); expect(';');
        const update = isP(')') ? null : expression(); expect(')');
        return { type: 'For', init, test, update, body: statement(), line: t.line };
      }
      function params() {
        const ps = [];
        if (!isP(')')) {
          do {
            const rest = eat('...');
            const name = ident();
            const def = !rest && eat('=') ? assign() : null;
            ps.push({ name, def, rest });
          } while (eat(','));
        }
        expect(')');
        return ps;
      }
      function fnRest(name, line) { expect('('); const ps = params(); return { type: 'Fn', name, params: ps, body: block(), line }; }
      function arrowAhead() {
        if (peek().t === 'id' && isP('=>', 1)) return true;
        if (!isP('(')) return false;
        let d = 0, k = p;
        for (; k < toks.length; k++) {
          const t = toks[k];
          if (t.t === 'eof') return false;
          if (t.t === 'p' && t.v === '(') d++;
          else if (t.t === 'p' && t.v === ')' && !--d) break;
        }
        const nx = toks[k + 1];
        return !!nx && nx.t === 'p' && nx.v === '=>';
      }
      function arrow() {
        const line = peek().line;
        let ps;
        if (peek().t === 'id') ps = [{ name: ident() }];
        else { expect('('); ps = params(); }
        expect('=>');
        if (isP('{')) return { type: 'Fn', params: ps, body: block(), arrow: true, line };
        return { type: 'Fn', params: ps, expr: assign(), arrow: true, line };
      }
      function expression() { return assign(); }
      function assign() {
        if (arrowAhead()) return arrow();
        const left = cond(), t = peek();
        if (t.t === 'p' && ASSIGN_OPS.has(t.v)) {
          if (left.type !== 'Id' && !(left.type === 'Member' && !left.optional)) fail('não dá para atribuir um valor aqui');
          p++;
          return { type: 'Assign', op: t.v, target: left, value: assign(), line: t.line };
        }
        return left;
      }
      function cond() {
        const test = binary(1);
        if (!isP('?')) return test;
        const line = peek().line; p++;
        const a = assign(); expect(':');
        return { type: 'Cond', test, a, b: assign(), line };
      }
      function binary(min) {
        let left = unary();
        for (;;) {
          const t = peek();
          const pr = t.t === 'p' ? PREC[t.v] : 0;
          if (!pr || pr < min) break;
          p++;
          const right = binary(t.v === '**' ? pr : pr + 1);
          left = { type: t.v === '&&' || t.v === '||' || t.v === '??' ? 'Logical' : 'Binary', op: t.v, left, right, line: t.line };
        }
        return left;
      }
      function unary() {
        const t = peek();
        if (isP('!') || isP('-') || isP('+') || isP('typeof')) { p++; return { type: 'Unary', op: t.v, arg: unary(), line: t.line }; }
        if (isP('++') || isP('--')) {
          p++;
          const arg = unary();
          if (arg.type !== 'Id' && arg.type !== 'Member') fail(`'${t.v}' precisa de uma variável`);
          return { type: 'Update', op: t.v, prefix: true, arg, line: t.line };
        }
        return postfix();
      }
      function postfix() {
        const e = callMember(), t = peek();
        if ((isP('++') || isP('--')) && t.line === toks[p - 1].line) {
          if (e.type !== 'Id' && e.type !== 'Member') fail(`'${t.v}' precisa de uma variável`);
          p++;
          return { type: 'Update', op: t.v, prefix: false, arg: e, line: t.line };
        }
        return e;
      }
      function args() {
        const list = [];
        if (!isP(')')) {
          do {
            if (isP(')')) break;
            if (eat('...')) list.push({ type: 'Spread', arg: assign() }); else list.push(assign());
          } while (eat(','));
        }
        expect(')');
        return list;
      }
      function propName() {
        const t = peek();
        if (t.t === 'id' || t.t === 'kw') { p++; return t.v; }
        fail('esperava o nome de uma propriedade');
      }
      function callMember() {
        let e = primary();
        for (;;) {
          const t = peek();
          if (eat('.')) e = { type: 'Member', obj: e, prop: propName(), line: t.line };
          else if (eat('?.')) {
            if (eat('[')) { const prop = expression(); expect(']'); e = { type: 'Member', obj: e, prop, computed: true, optional: true, line: t.line }; }
            else if (eat('(')) e = { type: 'Call', callee: e, args: args(), optional: true, line: t.line };
            else e = { type: 'Member', obj: e, prop: propName(), optional: true, line: t.line };
          } else if (eat('[')) { const prop = expression(); expect(']'); e = { type: 'Member', obj: e, prop, computed: true, line: t.line }; }
          else if (eat('(')) e = { type: 'Call', callee: e, args: args(), line: t.line };
          else return e;
        }
      }
      function primary() {
        const t = peek();
        if (t.t === 'num' || t.t === 'str') { p++; return { type: 'Lit', v: t.v, line: t.line }; }
        if (t.t === 'tpl') {
          p++;
          return { type: 'Tpl', quasis: t.quasis, exprs: t.exprs.map((x) => parseExpr(x.src, x.line)), line: t.line };
        }
        if (t.t === 'id') { p++; return { type: 'Id', name: t.v, line: t.line }; }
        if (t.t === 'kw') {
          if (t.v === 'true' || t.v === 'false') { p++; return { type: 'Lit', v: t.v === 'true', line: t.line }; }
          if (t.v === 'null') { p++; return { type: 'Lit', v: null, line: t.line }; }
          if (t.v === 'undefined') { p++; return { type: 'Lit', v: undefined, line: t.line }; }
          if (t.v === 'function') {
            p++;
            const name = peek().t === 'id' ? ident() : '';
            return fnRest(name, t.line);
          }
          if (t.v === 'new' || t.v === 'this' || t.v === 'class') fail(`'${t.v}' ainda não é suportado no laboratório`);
        }
        if (eat('(')) { const e = expression(); expect(')'); return e; }
        if (eat('[')) {
          const items = [];
          while (!isP(']')) {
            if (eat('...')) items.push({ type: 'Spread', arg: assign() }); else items.push(assign());
            if (!eat(',')) break;
          }
          expect(']');
          return { type: 'Arr', items, line: t.line };
        }
        if (eat('{')) {
          const props = [];
          while (!isP('}')) {
            if (eat('...')) props.push({ spread: assign() });
            else {
              const k = peek();
              let key;
              if (k.t === 'id' || k.t === 'kw' || k.t === 'str') { p++; key = k.v; }
              else if (k.t === 'num') { p++; key = String(k.v); }
              else if (eat('[')) { key = { computed: expression() }; expect(']'); }
              else fail('esperava o nome de uma propriedade');
              if (eat(':')) props.push({ key, value: assign() });
              else if (isP('(') && typeof key === 'string') props.push({ key, value: fnRest(key, k.line) });
              else if (k.t === 'id') props.push({ key, value: { type: 'Id', name: key, line: k.line } });
              else fail("esperava ':'");
            }
            if (!eat(',')) break;
          }
          expect('}');
          return { type: 'Obj', props, line: t.line };
        }
        fail('expressão inesperada');
      }
      return {
        program,
        exprOnly() { const e = expression(); if (peek().t !== 'eof') fail('sobrou código na expressão'); return e; },
      };
    }
    const parse = (src) => parser(src, 1).program();
    const parseExpr = (src, line) => parser(src, line).exprOnly();

    const BLOCKED = new Set(['constructor', '__proto__', 'prototype', '__defineGetter__', '__defineSetter__',
      '__lookupGetter__', '__lookupSetter__', 'caller', 'callee', 'arguments']);
    const STR_M = new Set(['charAt', 'charCodeAt', 'includes', 'indexOf', 'lastIndexOf', 'slice', 'substring', 'toUpperCase',
      'toLowerCase', 'trim', 'trimStart', 'trimEnd', 'split', 'replace', 'replaceAll', 'startsWith', 'endsWith', 'repeat',
      'padStart', 'padEnd', 'concat', 'at', 'localeCompare', 'toString']);
    const ARR_M = new Set(['push', 'pop', 'shift', 'unshift', 'slice', 'splice', 'concat', 'join', 'indexOf', 'lastIndexOf',
      'includes', 'map', 'filter', 'reduce', 'reduceRight', 'forEach', 'find', 'findIndex', 'findLast', 'some', 'every',
      'sort', 'reverse', 'flat', 'fill', 'at', 'toString']);
    const NUM_M = new Set(['toFixed', 'toString', 'toPrecision', 'toLocaleString']);
    const isIndex = (k) => typeof k === 'number' ? Number.isInteger(k) && k >= 0 : /^\d+$/.test(k);
    const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    const BRK = { type: 'break' }, CNT = { type: 'continue' };

    function run(src, io, opts) {
      opts = opts || {};
      const maxSteps = opts.maxSteps || 400000, maxLogs = opts.maxLogs || 1500;
      let steps = 0, depth = 0, line = 1, logs = 0;
      const USER = new WeakSet(), SAFE = new WeakSet(), NAMES = new WeakMap(), PROPS = new WeakMap();
      const safe = (f, name, props) => { SAFE.add(f); NAMES.set(f, name); if (props) PROPS.set(f, props); return f; };

      function fmt(v, d, top) {
        if (typeof v === 'string') return top ? v : `'${v}'`;
        if (typeof v === 'function') return `[Function: ${NAMES.get(v) || 'anonymous'}]`;
        if (v === null || typeof v !== 'object') return Object.is(v, -0) ? '-0' : String(v);
        if (d > 2) return Array.isArray(v) ? '[Array]' : '[Object]';
        if (Array.isArray(v)) return v.length ? '[ ' + v.map((x) => fmt(x, d + 1, false)).join(', ') + ' ]' : '[]';
        const ks = Object.keys(v);
        return ks.length ? '{ ' + ks.map((k) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : `'${k}'`) + ': ' + fmt(v[k], d + 1, false)).join(', ') + ' }' : '{}';
      }
      const toStr = (v) => (typeof v === 'function' ? `function ${NAMES.get(v) || ''}() { … }` : String(v));
      const say = (kind) => safe((...a) => {
        if (++logs > maxLogs) throw new MiniError('RangeError', 'saída grande demais (console.log em excesso)', line);
        io.log(a.map((v) => fmt(v, 0, true)).join(' '), kind);
      }, 'log');
      const pick = (src, keys, prefix) => { const o = {}; for (const k of keys) o[k] = typeof src[k] === 'function' ? safe((...a) => src[k](...a), prefix + k) : src[k]; return Object.freeze(o); };
      const limitLen = (n) => { if (n > 100000) throw new MiniError('RangeError', 'tamanho grande demais para o laboratório', line); return n; };

      const G = {
        console: Object.freeze({ log: say('log'), info: say('log'), warn: say('warn'), error: say('error') }),
        Math: pick(Math, ['abs', 'ceil', 'floor', 'round', 'trunc', 'sign', 'sqrt', 'cbrt', 'pow', 'min', 'max', 'random', 'sin',
          'cos', 'tan', 'atan', 'atan2', 'log', 'log2', 'log10', 'exp', 'hypot', 'PI', 'E', 'SQRT2'], 'Math.'),
        JSON: Object.freeze({
          stringify: safe((v, _r, s) => JSON.stringify(v, null, typeof s === 'number' ? Math.min(s, 8) : typeof s === 'string' ? s.slice(0, 8) : undefined), 'stringify'),
          parse: safe((s) => JSON.parse(String(s)), 'parse'),
        }),
        Object: Object.freeze({
          keys: safe((o) => Object.keys(o), 'keys'), values: safe((o) => Object.values(o), 'values'),
          entries: safe((o) => Object.entries(o), 'entries'),
        }),
        Array: Object.freeze({
          isArray: safe((v) => Array.isArray(v), 'isArray'),
          from: safe((v, f) => {
            if (v && typeof v === 'object' && !Array.isArray(v)) limitLen(Number(v.length) || 0);
            return f ? Array.from(v, (x, i) => f(x, i)) : Array.from(v);
          }, 'from'),
        }),
        Number: safe((v) => Number(v), 'Number', { isInteger: safe((v) => Number.isInteger(v), 'isInteger'), parseFloat: safe((v) => parseFloat(v), 'parseFloat'), parseInt: safe((v, b) => parseInt(v, b), 'parseInt'), isNaN: safe((v) => Number.isNaN(v), 'isNaN') }),
        String: safe((v) => toStr(v), 'String'),
        Boolean: safe((v) => Boolean(v), 'Boolean'),
        parseInt: safe((v, b) => parseInt(v, b), 'parseInt'),
        parseFloat: safe((v) => parseFloat(v), 'parseFloat'),
        isNaN: safe((v) => isNaN(v), 'isNaN'),
        alert: safe((v) => io.log('[alerta] ' + toStr(v), 'warn'), 'alert'),
        NaN: NaN, Infinity: Infinity,
      };

      class Env {
        constructor(parent) { this.parent = parent; this.vars = new Map(); }
        lookup(name) { for (let e = this; e; e = e.parent) { const b = e.vars.get(name); if (b) return b; } return null; }
        declare(name, v, kind, ln) {
          const b = this.vars.get(name);
          if (b && !(kind === 'var' && b.kind === 'var') && kind !== 'fn') throw new MiniError('SyntaxError', `Identifier '${name}' has already been declared`, ln);
          this.vars.set(name, { v, kind });
        }
      }
      const root = new Env(null);
      for (const k of Object.keys(G)) root.vars.set(k, { v: G[k], kind: 'const' });
      const globalEnv = new Env(root);

      const tick = (n) => {
        if (++steps > maxSteps) throw new MiniError('RangeError', 'execução interrompida: passos demais (laço infinito?)', n.line || line);
        if (n.line) line = n.line;
      };
      const toIter = (v, ln) => {
        if (Array.isArray(v)) return v;
        if (typeof v === 'string') return Array.from(v);
        throw new MiniError('TypeError', `${fmt(v, 0, false)} is not iterable`, ln);
      };
      const nameOf = (c) => (c.type === 'Id' ? c.name : c.type === 'Member' ? nameOf(c.obj) + (c.computed ? '[…]' : '.' + c.prop) : c.type === 'Call' ? nameOf(c.callee) + '(…)' : 'expressão');

      function getMember(obj, key, ln) {
        if (obj === null || obj === undefined) throw new MiniError('TypeError', `Cannot read properties of ${obj} (reading '${String(key)}')`, ln);
        const k = typeof key === 'number' ? key : String(key);
        if (BLOCKED.has(String(k))) throw new MiniError('TypeError', `acesso a '${k}' bloqueado no laboratório`, ln);
        if (typeof obj === 'string') {
          if (k === 'length') return obj.length;
          if (isIndex(k)) return obj[k];
          if (STR_M.has(k)) {
            return safe((...a) => {
              if ((k === 'repeat' || k === 'padStart' || k === 'padEnd') && Number(a[0]) * (k === 'repeat' ? obj.length : 1) > 100000) limitLen(Infinity);
              return String.prototype[k].apply(obj, a);
            }, k);
          }
          return undefined;
        }
        if (Array.isArray(obj)) {
          if (k === 'length') return obj.length;
          if (isIndex(k)) return obj[k];
          if (ARR_M.has(k)) return safe((...a) => Array.prototype[k].apply(obj, a), k);
          return undefined;
        }
        if (typeof obj === 'number') return NUM_M.has(k) ? safe((...a) => Number.prototype[k].apply(obj, a), k) : undefined;
        if (typeof obj === 'function') { const pr = PROPS.get(obj); return pr && hasOwn(pr, k) ? pr[k] : undefined; }
        if (typeof obj === 'object') return hasOwn(obj, k) ? obj[k] : undefined;
        return undefined;
      }
      function setMember(obj, key, val, ln) {
        if (obj === null || obj === undefined) throw new MiniError('TypeError', `Cannot set properties of ${obj} (setting '${String(key)}')`, ln);
        const k = typeof key === 'number' ? key : String(key);
        if (BLOCKED.has(String(k))) throw new MiniError('TypeError', `acesso a '${k}' bloqueado no laboratório`, ln);
        if (Array.isArray(obj)) {
          if (k === 'length' || isIndex(k)) {
            if ((k === 'length' ? Number(val) : Number(k)) > 100000) limitLen(Infinity);
            obj[k] = val;
          }
          return val;
        }
        if (obj && typeof obj === 'object') {
          if (Object.isFrozen(obj)) throw new MiniError('TypeError', `Cannot assign to read only property '${k}'`, ln);
          obj[k] = val;
        }
        return val;
      }
      function binop(op, a, b, ln) {
        switch (op) {
          case '+': return a + b;
          case '-': return a - b;
          case '*': return a * b;
          case '/': return a / b;
          case '%': return a % b;
          case '**': return a ** b;
          case '==': return a == b; // eslint-disable-line eqeqeq
          case '!=': return a != b; // eslint-disable-line eqeqeq
          case '===': return a === b;
          case '!==': return a !== b;
          case '<': return a < b;
          case '>': return a > b;
          case '<=': return a <= b;
          case '>=': return a >= b;
          default: throw new MiniError('SyntaxError', `operador '${op}' não suportado`, ln);
        }
      }
      function makeFn(node, env, name) {
        const f = function (...a) { return invoke(node, env, a); };
        USER.add(f); NAMES.set(f, name || node.name || 'anonymous');
        return f;
      }
      function invoke(node, env, a) {
        if (depth >= 220) throw new MiniError('RangeError', 'Maximum call stack size exceeded (recursão sem fim?)', line);
        depth++;
        try {
          const local = new Env(env);
          node.params.forEach((pr, i) => {
            let v = pr.rest ? a.slice(i) : a[i];
            if (v === undefined && pr.def) v = ev(pr.def, local);
            local.declare(pr.name, v, 'let', node.line);
          });
          if (node.expr) return ev(node.expr, local);
          const c = execBody(node.body.body, local);
          return c && c.type === 'return' ? c.v : undefined;
        } finally { depth--; }
      }
      function ref(n, env) {
        if (n.type === 'Id') {
          const b = env.lookup(n.name);
          if (!b) throw new MiniError('ReferenceError', `${n.name} is not defined`, n.line);
          return {
            get: () => b.v,
            set: (v) => { if (b.kind === 'const' || b.kind === 'fn-const') throw new MiniError('TypeError', 'Assignment to constant variable.', n.line); b.v = v; return v; },
          };
        }
        const obj = ev(n.obj, env), key = n.computed ? ev(n.prop, env) : n.prop;
        return { get: () => getMember(obj, key, n.line), set: (v) => setMember(obj, key, v, n.line) };
      }
      function call(n, env) {
        let fn;
        if (n.callee.type === 'Member') {
          const obj = ev(n.callee.obj, env);
          if (n.callee.optional && obj == null) return undefined;
          fn = getMember(obj, n.callee.computed ? ev(n.callee.prop, env) : n.callee.prop, n.line);
        } else fn = ev(n.callee, env);
        if (n.optional && fn == null) return undefined;
        const a = [];
        for (const x of n.args) { if (x.type === 'Spread') a.push(...toIter(ev(x.arg, env), n.line)); else a.push(ev(x, env)); }
        if (typeof fn !== 'function' || !(USER.has(fn) || SAFE.has(fn))) throw new MiniError('TypeError', `${nameOf(n.callee)} is not a function`, n.line);
        line = n.line;
        return fn(...a);
      }
      function ev(n, env) {
        tick(n);
        switch (n.type) {
          case 'Lit': return n.v;
          case 'Tpl': { let s = n.quasis[0]; n.exprs.forEach((e, i) => { s += toStr(ev(e, env)) + n.quasis[i + 1]; }); return s; }
          case 'Id': { const b = env.lookup(n.name); if (!b) throw new MiniError('ReferenceError', `${n.name} is not defined`, n.line); return b.v; }
          case 'Arr': {
            const a = [];
            for (const x of n.items) { if (x.type === 'Spread') a.push(...toIter(ev(x.arg, env), n.line)); else a.push(ev(x, env)); }
            return a;
          }
          case 'Obj': {
            const o = {};
            for (const pr of n.props) {
              if (pr.spread) { const src = ev(pr.spread, env); if (src && typeof src === 'object') for (const k of Object.keys(src)) setMember(o, k, src[k], n.line); }
              else setMember(o, typeof pr.key === 'string' ? pr.key : ev(pr.key.computed, env), ev(pr.value, env), n.line);
            }
            return o;
          }
          case 'Fn': return makeFn(n, env, n.name);
          case 'Unary': {
            if (n.op === 'typeof') {
              if (n.arg.type === 'Id' && !env.lookup(n.arg.name)) return 'undefined';
              const v = ev(n.arg, env);
              return v === null ? 'object' : typeof v;
            }
            const v = ev(n.arg, env);
            return n.op === '!' ? !v : n.op === '-' ? -v : +v;
          }
          case 'Update': {
            const r = ref(n.arg, env), old = +r.get(), nv = n.op === '++' ? old + 1 : old - 1;
            r.set(nv);
            return n.prefix ? nv : old;
          }
          case 'Binary': return binop(n.op, ev(n.left, env), ev(n.right, env), n.line);
          case 'Logical': {
            const a = ev(n.left, env);
            if (n.op === '&&') return a ? ev(n.right, env) : a;
            if (n.op === '||') return a ? a : ev(n.right, env);
            return a !== null && a !== undefined ? a : ev(n.right, env);
          }
          case 'Cond': return ev(n.test, env) ? ev(n.a, env) : ev(n.b, env);
          case 'Assign': {
            const r = ref(n.target, env);
            if (n.op === '=') return r.set(ev(n.value, env));
            return r.set(binop(n.op.slice(0, -1), r.get(), ev(n.value, env), n.line));
          }
          case 'Member': {
            const o = ev(n.obj, env);
            if (n.optional && o == null) return undefined;
            return getMember(o, n.computed ? ev(n.prop, env) : n.prop, n.line);
          }
          case 'Call': return call(n, env);
          default: throw new MiniError('SyntaxError', 'expressão não suportada', n.line);
        }
      }
      function execBody(body, env) {
        for (const s of body) if (s.type === 'FuncDecl') env.declare(s.name, makeFn(s.fn, env, s.name), 'fn', s.line);
        for (const s of body) {
          if (s.type === 'FuncDecl') continue;
          const c = exec(s, env);
          if (c) return c;
        }
        return null;
      }
      function loopBody(s, env) {
        const c = exec(s, env);
        if (!c) return null;
        if (c === BRK) return BRK;
        if (c === CNT) return null;
        return c;
      }
      function exec(s, env) {
        tick(s);
        switch (s.type) {
          case 'Empty': return null;
          case 'Expr': ev(s.expr, env); return null;
          case 'Var': for (const d of s.decls) env.declare(d.name, d.init ? ev(d.init, env) : undefined, s.kind, s.line); return null;
          case 'Block': return execBody(s.body, new Env(env));
          case 'If': return ev(s.test, env) ? exec(s.cons, env) : s.alt ? exec(s.alt, env) : null;
          case 'While':
            while (ev(s.test, env)) { const c = loopBody(s.body, env); if (c === BRK) break; if (c) return c; }
            return null;
          case 'DoWhile':
            do { const c = loopBody(s.body, env); if (c === BRK) break; if (c) return c; } while (ev(s.test, env));
            return null;
          case 'For': {
            let le = new Env(env);
            if (s.init) exec(s.init, le);
            for (;;) {
              if (s.test && !ev(s.test, le)) break;
              const c = loopBody(s.body, le);
              if (c === BRK) break;
              if (c) return c;
              const next = new Env(env);
              for (const [k, b] of le.vars) next.vars.set(k, { v: b.v, kind: b.kind });
              le = next;
              if (s.update) ev(s.update, le);
            }
            return null;
          }
          case 'ForOf': {
            const src = ev(s.iter, env);
            let items;
            if (s.of) items = toIter(src, s.line);
            else if (src === null || src === undefined) items = [];
            else items = typeof src === 'string' || Array.isArray(src) ? Object.keys(src) : typeof src === 'object' ? Object.keys(src) : [];
            for (const v of items) {
              const e2 = new Env(env);
              e2.declare(s.name, v, s.kind, s.line);
              const c = loopBody(s.body, e2);
              if (c === BRK) break;
              if (c) return c;
            }
            return null;
          }
          case 'Return': return { type: 'return', v: s.arg ? ev(s.arg, env) : undefined };
          case 'Break': return BRK;
          case 'Continue': return CNT;
          case 'Throw': { const v = ev(s.arg, env); throw new MiniError('Uncaught', toStr(v && typeof v === 'object' && hasOwn(v, 'message') ? v.message : v), s.line); }
          default: throw new MiniError('SyntaxError', 'comando não suportado', s.line);
        }
      }

      try {
        execBody(parse(src).body, globalEnv);
        return { ok: true, steps };
      } catch (err) {
        if (err instanceof MiniError) return { ok: false, error: { kind: err.kind, msg: err.message, line: err.line }, steps };
        const msg = err && err.message ? err.message : String(err);
        const kind = /call stack/i.test(msg) ? 'RangeError' : (err && err.name) || 'Error';
        return { ok: false, error: { kind, msg, line }, steps };
      }
    }
    function check(src) {
      try { parse(src); return null; } catch (err) {
        if (err instanceof MiniError) return { kind: err.kind, msg: err.message, line: err.line };
        return { kind: 'SyntaxError', msg: String(err && err.message), line: 1 };
      }
    }
    return { run, check };
  })();
  DL.MiniJS = MiniJS;

  /* =================================================================== */
  /* Utilidades                                                          */
  /* =================================================================== */
  const $ = (id) => document.getElementById(id);
  const h = (tag, cls, html) => { const el = document.createElement(tag); if (cls) el.className = cls; if (html != null) el.innerHTML = html; return el; };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* cheio ou bloqueado */ } },
  };
  const blip = () => { if (DL.sfx && DL.sfx.blip) DL.sfx.blip(); };
  const isMobile = () => window.matchMedia && window.matchMedia('(max-width: 760px)').matches;
  const coarse = () => window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const debounce = (fn, ms) => { let t = 0; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  const ICON = {
    code: '<svg viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="5" fill="#1f86d6"/><path d="M15.8 4.5v15l3.7-1.9V6.4z" fill="#0b5fa8"/><path d="M15.8 4.5 7.2 12.4 4.5 10.3v3.4l2.7-2.1 8.6 7.9" fill="none" stroke="#fff" stroke-width="1.7" stroke-linejoin="round"/></svg>',
    term: '<svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="18" rx="3.5" fill="#20242c"/><rect x="2" y="3" width="20" height="4" rx="2" fill="#3a404c"/><path d="m6.5 11 3 2.4-3 2.4M11.5 16.5h5.5" fill="none" stroke="#e7ebf0" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    folder: '<svg viewBox="0 0 24 24"><path d="M2.5 6.5A1.8 1.8 0 0 1 4.3 4.7h5.2l2 2.1h8.2a1.8 1.8 0 0 1 1.8 1.8v9.3a1.8 1.8 0 0 1-1.8 1.8H4.3a1.8 1.8 0 0 1-1.8-1.8z" fill="#e8a82a"/><path d="M2.5 9.3h19v8.6a1.8 1.8 0 0 1-1.8 1.8H4.3a1.8 1.8 0 0 1-1.8-1.8z" fill="#ffcf5a"/></svg>',
    notes: '<svg viewBox="0 0 24 24"><rect x="4.5" y="3" width="15" height="18" rx="2" fill="#f4f6f8"/><rect x="4.5" y="3" width="15" height="3.4" rx="1.5" fill="#4f9be8"/><path d="M8 10.5h8M8 13.5h8M8 16.5h5" stroke="#7a8696" stroke-width="1.3" stroke-linecap="round"/></svg>',
    web: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="#1c9c86"/><circle cx="12" cy="12" r="9.5" fill="url(#g)" opacity=".0"/><path d="M2.6 12h18.8M12 2.5c3.3 3.4 3.3 15.6 0 19M12 2.5c-3.3 3.4-3.3 15.6 0 19M4.3 7h15.4M4.3 17h15.4" stroke="#dffbf4" stroke-width="1.2" fill="none"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M5.5 7.5h13l-1.1 12a1.8 1.8 0 0 1-1.8 1.6H8.4a1.8 1.8 0 0 1-1.8-1.6z" fill="#9fc2e6" opacity=".85"/><rect x="4" y="5" width="16" height="2.6" rx="1.2" fill="#d5e6f7"/><path d="M10 4h4" stroke="#d5e6f7" stroke-width="1.8" stroke-linecap="round"/><path d="M10 10.5v7M14 10.5v7" stroke="#5f86ad" stroke-width="1.2" stroke-linecap="round"/></svg>',
    pc: '<svg viewBox="0 0 24 24"><rect x="2.5" y="4" width="19" height="12.5" rx="1.8" fill="#3d7fd1"/><rect x="4" y="5.5" width="16" height="9.5" rx="1" fill="#8cc4ff"/><path d="M8 20h8M12 16.5V20" stroke="#c9d6e6" stroke-width="1.8" stroke-linecap="round"/></svg>',
    start: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="8.4" height="8.4" rx="1.4" fill="#4cc2ff"/><rect x="12.6" y="3" width="8.4" height="8.4" rx="1.4" fill="#3aa7f0"/><rect x="3" y="12.6" width="8.4" height="8.4" rx="1.4" fill="#2f95e8"/><rect x="12.6" y="12.6" width="8.4" height="8.4" rx="1.4" fill="#1f7fd8"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6" fill="none" stroke="currentColor" stroke-width="2"/><path d="m15 15 5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    wifi: '<svg viewBox="0 0 24 24"><path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.3a9.5 9.5 0 0 1 13 0M8.6 15.6a5 5 0 0 1 6.8 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="18.8" r="1.6" fill="currentColor"/></svg>',
    vol: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15 9a4.2 4.2 0 0 1 0 6M17.5 6.5a8 8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    bat: '<svg viewBox="0 0 24 24"><rect x="2.5" y="7" width="17" height="10" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="4.5" y="9" width="10" height="6" rx="1" fill="currentColor"/><path d="M21 10.5v3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    power: '<svg viewBox="0 0 24 24"><path d="M12 3.5v8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M7.2 6.4a7.5 7.5 0 1 0 9.6 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    min: '<svg viewBox="0 0 12 12"><path d="M2 6.5h8" stroke="currentColor" stroke-width="1.1"/></svg>',
    max: '<svg viewBox="0 0 12 12"><rect x="2" y="2" width="8" height="8" rx="1" fill="none" stroke="currentColor" stroke-width="1.1"/></svg>',
    unmax: '<svg viewBox="0 0 12 12"><rect x="2" y="3.8" width="6.2" height="6.2" rx="1" fill="none" stroke="currentColor" stroke-width="1.1"/><path d="M4 3.8V2.6A.6.6 0 0 1 4.6 2h4.8a.6.6 0 0 1 .6.6v4.8a.6.6 0 0 1-.6.6H8.2" fill="none" stroke="currentColor" stroke-width="1.1"/></svg>',
    close: '<svg viewBox="0 0 12 12"><path d="m2.5 2.5 7 7m0-7-7 7" stroke="currentColor" stroke-width="1.1"/></svg>',
    // barra de atividades do VS Code
    aFiles: '<svg viewBox="0 0 24 24"><path d="M14 3H7.5A1.5 1.5 0 0 0 6 4.5V17M10 7h7l3 3v9.5a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 10 19.5z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
    aSearch: '<svg viewBox="0 0 24 24"><circle cx="13.5" cy="10" r="5.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m9.5 14-5.5 5.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    aGit: '<svg viewBox="0 0 24 24"><circle cx="7" cy="5.5" r="2.2" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="7" cy="18.5" r="2.2" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="17" cy="8.5" r="2.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M7 7.7v8.6M17 10.7c0 4-10 3-10 5.6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
    aRun: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10-6.5z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><circle cx="6" cy="17" r="3.2" fill="#181a1f" stroke="currentColor" stroke-width="1.3"/><path d="M6 15.6v2.6M4.7 17h2.6" stroke="currentColor" stroke-width="1.1"/></svg>',
    aExt: '<svg viewBox="0 0 24 24"><path d="M4 9h6v6H4zM10 15h6v6h-6zM4 15h6v6H4z" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m14 4.5 4.3-1.4 1.4 4.3-4.3 1.4z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
    aUser: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
    aGear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  };

  /* =================================================================== */
  /* Arquivos (C:\Users\aluno)                                           */
  /* =================================================================== */
  const FS_KEY = 'venti_nb_fs_v2', GIT_KEY = 'venti_nb_git_v1', VSC_KEY = 'venti_nb_vscode_v1', RECENT_KEY = 'venti_nb_recent_v1';
  const OLD_NOTES_KEY = 'venti_ads_notas_v1';
  const ROOT = 'projeto-ads';
  const DESKTOP = 'Área de Trabalho';
  const DEFAULT_FILES = {
    'Documentos/notas.txt': 'Anotações da Aula de ADS:\n- Lógica de programação com JS\n- Sala 1 · Laboratório de Informática\n- Lembrete: beber água no bebedouro do corredor!\n',
    'Documentos/horario.txt': 'Segunda  19:00  Lógica de Programação\nTerça    19:00  Banco de Dados\nQuarta   19:00  Engenharia de Software\nQuinta   19:00  Redes de Computadores\nSexta    19:00  Projeto Integrador\n',
    [DESKTOP + '/leia-me.txt']: 'Bem-vindo ao notebook do Lab ADS!\n\nDicas:\n- Clique duas vezes nos ícones para abrir.\n- No VS Code, aperte F5 para executar o arquivo .js aberto.\n- No terminal, digite help para ver os comandos.\n',
    [ROOT + '/README.md']: '# Projeto ADS · Faculdade Serra Dourada\n\nExercícios de **Lógica de Programação** em JavaScript.\n\n## Como rodar\n\n- Abra um arquivo em `src/` e aperte **F5**\n- Ou no terminal: `node src/aula_logica.js`\n- `npm run dev` abre o `index.html` no navegador\n',
    [ROOT + '/package.json']: '{\n  "name": "projeto-ads",\n  "version": "1.0.0",\n  "description": "Exercícios de lógica do curso de ADS",\n  "scripts": {\n    "dev": "live-server",\n    "test": "node src/calculadora.js"\n  },\n  "author": "Turma de ADS"\n}\n',
    [ROOT + '/index.html']: '<!doctype html>\n<html lang="pt-BR">\n<head>\n  <meta charset="utf-8">\n  <title>Projeto ADS</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <main class="cartao">\n    <h1>Olá, Serra Dourada!</h1>\n    <p>Minha primeira página do curso de ADS.</p>\n    <ul>\n      <li>HTML para a estrutura</li>\n      <li>CSS para o estilo</li>\n      <li>JavaScript para a lógica</li>\n    </ul>\n  </main>\n</body>\n</html>\n',
    [ROOT + '/style.css']: 'body {\n  margin: 0;\n  min-height: 100vh;\n  display: grid;\n  place-items: center;\n  font-family: system-ui, sans-serif;\n  background: linear-gradient(135deg, #1b2a4a, #c9952b);\n}\n\n.cartao {\n  padding: 24px 32px;\n  border-radius: 16px;\n  background: #fffdf6;\n  color: #22252b;\n  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.3);\n}\n\nh1 {\n  color: #b07812;\n}\n',
    [ROOT + '/src/aula_logica.js']: '// Aula de Lógica de Programação - ADS\nfunction saudacao(nome) {\n  return "Bem-vindo ao Lab ADS, " + nome + "!";\n}\n\nfor (let i = 1; i <= 3; i++) {\n  console.log(i + ".", saudacao("Serra Dourada"));\n}\n',
    [ROOT + '/src/calculadora.js']: '// Calculadora com funções e testes simples\nconst somar = (a, b) => a + b;\nconst subtrair = (a, b) => a - b;\nconst multiplicar = (a, b) => a * b;\nconst dividir = (a, b) => (b === 0 ? "erro: divisão por zero" : a / b);\n\nfunction testar(nome, obtido, esperado) {\n  const ok = obtido === esperado;\n  console.log((ok ? "✔ " : "✘ ") + nome + " = " + obtido);\n}\n\ntestar("2 + 3", somar(2, 3), 5);\ntestar("10 - 4", subtrair(10, 4), 6);\ntestar("6 x 7", multiplicar(6, 7), 42);\ntestar("9 / 3", dividir(9, 3), 3);\ntestar("1 / 0", dividir(1, 0), "erro: divisão por zero");\n',
    [ROOT + '/src/notas_turma.js']: '// Média da turma com arrays e objetos\nconst alunos = [\n  { nome: "Ana", notas: [8.5, 9, 7.5] },\n  { nome: "Bruno", notas: [6, 5.5, 7] },\n  { nome: "Carla", notas: [10, 9.5, 9] },\n];\n\nconst media = (lista) => lista.reduce((s, n) => s + n, 0) / lista.length;\n\nfor (const aluno of alunos) {\n  const m = media(aluno.notas);\n  const situacao = m >= 7 ? "aprovado(a)" : "recuperação";\n  console.log(`${aluno.nome}: média ${m.toFixed(1)} · ${situacao}`);\n}\n\nconst aprovados = alunos.filter((a) => media(a.notas) >= 7).map((a) => a.nome);\nconsole.log("Aprovados:", aprovados);\n',
  };
  const DEFAULT_DIRS = [DESKTOP, 'Documentos', 'Downloads', ROOT, ROOT + '/src'];
  const listeners = new Set();
  const FS = {
    files: {}, dirs: new Set(), trash: [],
    load() {
      const d = store.get(FS_KEY, null);
      if (d && d.files) {
        this.files = d.files; this.dirs = new Set(d.dirs || []); this.trash = d.trash || [];
      } else {
        this.files = Object.assign({}, DEFAULT_FILES);
        this.dirs = new Set(DEFAULT_DIRS);
        try { const old = localStorage.getItem(OLD_NOTES_KEY); if (old) this.files['Documentos/notas.txt'] = old; } catch (_) { /* sem storage */ }
      }
      for (const dd of DEFAULT_DIRS.slice(0, 3)) this.dirs.add(dd);
      for (const f of Object.keys(this.files)) this.parents(f);
    },
    save() { store.set(FS_KEY, { files: this.files, dirs: [...this.dirs], trash: this.trash }); },
    changed() { this.save(); for (const fn of listeners) { try { fn(); } catch (err) { console.error(err); } } },
    parents(p) { const parts = p.split('/'); for (let i = 1; i < parts.length; i++) this.dirs.add(parts.slice(0, i).join('/')); },
    norm(path, cwd) {
      let p = String(path == null ? '' : path).trim().replace(/\\/g, '/');
      const home = /^c:\/users\/aluno\/?/i;
      if (home.test(p)) p = p.replace(home, '');
      else if (p === '~' || p.startsWith('~/')) p = p.slice(2);
      else if (/^c:\/?$/i.test(p)) p = '';
      else if (p.startsWith('/')) p = p.slice(1);
      else p = (cwd ? cwd + '/' : '') + p;
      const out = [];
      for (const seg of p.split('/')) { if (!seg || seg === '.') continue; if (seg === '..') out.pop(); else out.push(seg); }
      return out.join('/');
    },
    isFile(p) { return Object.prototype.hasOwnProperty.call(this.files, p); },
    isDir(p) { return p === '' || this.dirs.has(p); },
    read(p) { return this.isFile(p) ? this.files[p] : null; },
    write(p, text) { this.parents(p); this.files[p] = text; this.changed(); },
    mkdir(p) { if (!p) return; this.parents(p + '/x'); this.dirs.add(p); this.changed(); },
    list(dir) {
      const pre = dir ? dir + '/' : '', seen = new Map();
      const add = (rest, isDir) => { const name = rest.split('/')[0]; if (!seen.has(name)) seen.set(name, isDir || rest.includes('/')); else if (isDir) seen.set(name, true); };
      for (const d of this.dirs) if (d.startsWith(pre) && d !== dir) add(d.slice(pre.length), true);
      for (const f of Object.keys(this.files)) if (f.startsWith(pre)) add(f.slice(pre.length), false);
      return [...seen].map(([name, isDir]) => ({ name, dir: isDir, path: pre + name }))
        .sort((a, b) => (a.dir === b.dir ? a.name.localeCompare(b.name, 'pt-BR') : a.dir ? -1 : 1));
    },
    under(dir) { const pre = dir + '/', out = {}; for (const f of Object.keys(this.files)) if (f.startsWith(pre)) out[f] = this.files[f]; return out; },
    remove(p) {
      if (!p) return false;
      if (this.isFile(p)) {
        this.trash.unshift({ path: p, files: { [p]: this.files[p] }, dirs: [], when: Date.now() });
        delete this.files[p];
      } else if (this.dirs.has(p)) {
        const pre = p + '/', files = {}, dirs = [p];
        for (const f of Object.keys(this.files)) if (f.startsWith(pre)) { files[f] = this.files[f]; delete this.files[f]; }
        for (const d of [...this.dirs]) if (d === p || d.startsWith(pre)) { dirs.push(d); this.dirs.delete(d); }
        this.trash.unshift({ path: p, files, dirs, dir: true, when: Date.now() });
      } else return false;
      this.trash = this.trash.slice(0, 40);
      this.changed();
      return true;
    },
    restore(i) {
      const t = this.trash[i]; if (!t) return;
      this.trash.splice(i, 1);
      for (const d of t.dirs) this.dirs.add(d);
      for (const f of Object.keys(t.files)) { this.parents(f); this.files[f] = t.files[f]; }
      this.changed();
    },
    emptyTrash() { this.trash = []; this.changed(); },
    rename(from, to) {
      if (!from || !to || from === to || this.isFile(to) || this.dirs.has(to)) return false;
      if (this.isFile(from)) { this.parents(to); this.files[to] = this.files[from]; delete this.files[from]; }
      else if (this.dirs.has(from)) {
        const pre = from + '/';
        for (const f of Object.keys(this.files)) if (f.startsWith(pre)) { this.files[to + '/' + f.slice(pre.length)] = this.files[f]; delete this.files[f]; }
        for (const d of [...this.dirs]) if (d === from || d.startsWith(pre)) { this.dirs.delete(d); this.dirs.add(to + d.slice(from.length)); }
        this.parents(to + '/x');
      } else return false;
      this.changed();
      return true;
    },
    display(p) { return 'C:\\Users\\aluno' + (p ? '\\' + p.replace(/\//g, '\\') : ''); },
    base(p) { return p.split('/').pop(); },
    dir(p) { const i = p.lastIndexOf('/'); return i < 0 ? '' : p.slice(0, i); },
    ext(p) { const m = /\.([^./]+)$/.exec(p); return m ? m[1].toLowerCase() : ''; },
    size(p) { const t = this.read(p); return t == null ? 0 : new Blob([t]).size; },
  };
  const GIT = {
    base: {}, log: [],
    load() {
      const d = store.get(GIT_KEY, null);
      if (d && d.base) { this.base = d.base; this.log = d.log || []; return; }
      this.base = {};
      for (const k of Object.keys(DEFAULT_FILES)) if (k.startsWith(ROOT + '/')) this.base[k] = DEFAULT_FILES[k];
      this.log = [{ id: 'a1c9e3f', msg: 'Primeiro commit: estrutura do projeto', when: 'há 2 dias' }];
    },
    save() { store.set(GIT_KEY, { base: this.base, log: this.log }); },
    changes() {
      const cur = FS.under(ROOT), out = [];
      for (const p of Object.keys(cur)) { if (!(p in this.base)) out.push({ path: p, st: 'U' }); else if (this.base[p] !== cur[p]) out.push({ path: p, st: 'M' }); }
      for (const p of Object.keys(this.base)) if (!(p in cur)) out.push({ path: p, st: 'D' });
      return out.sort((a, b) => a.path.localeCompare(b.path));
    },
    status(p) { const c = this.changes().find((x) => x.path === p); return c ? c.st : ''; },
    commit(msg) {
      const id = Math.random().toString(16).slice(2, 9);
      this.base = FS.under(ROOT);
      this.log.unshift({ id, msg, when: new Date().toLocaleString('pt-BR') });
      this.log = this.log.slice(0, 30);
      this.save();
      FS.changed();
      return id;
    },
    discard(p) {
      if (p in this.base) { FS.parents(p); FS.files[p] = this.base[p]; } else delete FS.files[p];
      FS.changed();
    },
  };

  function runJS(src, print) {
    const res = MiniJS.run(src, { log: (text, kind) => print(text, kind === 'error' ? 'err' : kind === 'warn' ? 'warn' : '') });
    if (!res.ok) { const e = res.error; print(`${e.kind}: ${e.msg}${e.line ? `  (linha ${e.line})` : ''}`, 'err'); }
    return res;
  }

  /* =================================================================== */
  /* Comandos do terminal (o mesmo do VS Code e do app Terminal)         */
  /* =================================================================== */
  function splitArgs(line) {
    const out = [], re = /"([^"]*)"|'([^']*)'|(\S+)/g;
    let m;
    while ((m = re.exec(line))) out.push(m[1] != null ? m[1] : m[2] != null ? m[2] : m[3]);
    return out;
  }
  const HELP = [
    ['help', 'mostra esta ajuda'], ['ls / dir', 'lista arquivos'], ['cd <pasta>', 'entra numa pasta (cd .. volta)'],
    ['cat <arquivo>', 'mostra o conteúdo'], ['node <arquivo.js>', 'executa JavaScript'], ['code <arquivo>', 'abre no VS Code'],
    ['notepad <arquivo>', 'abre no Bloco de Notas'], ['mkdir / touch / rm', 'cria pasta, cria arquivo, apaga'],
    ['echo <texto> > arq', 'escreve num arquivo'], ['git status | log | commit -m "msg"', 'controle de versão'],
    ['npm run dev | test', 'scripts do package.json'], ['ping / ipconfig / whoami / date', 'rede e sistema'], ['cls', 'limpa a tela'],
  ];
  function runCommand(raw, t) {
    const line = raw.trim();
    if (!line) return;
    const argv = splitArgs(line), cmd0 = argv[0], cmd = cmd0.toLowerCase(), args = argv.slice(1);
    const say = (s, cls) => t.print(s, cls);
    const err = (s) => t.print(s, 'err');
    const path = (a) => FS.norm(a, t.cwd);
    const rel = (p) => (t.cwd && p.startsWith(t.cwd + '/') ? p.slice(t.cwd.length + 1) : FS.display(p));
    const inRepo = () => t.cwd === ROOT || t.cwd.startsWith(ROOT + '/');
    switch (cmd) {
      case 'help': case 'ajuda': case '?':
        say('Comandos disponíveis no Lab ADS:');
        for (const [c, d] of HELP) say('  ' + c.padEnd(34) + d, 'dim');
        return;
      case 'cls': case 'clear': t.clear(); return;
      case 'pwd': case 'get-location': say(FS.display(t.cwd)); return;
      case 'whoami': say('serradourada\\aluno'); return;
      case 'hostname': say('LAB-ADS-07'); return;
      case 'date': case 'get-date': say(new Date().toLocaleString('pt-BR', { dateStyle: 'full', timeStyle: 'medium' })); return;
      case 'ver': case 'winver': say('Serra Dourada OS · versão 24H2 (compilação do laboratório)'); return;
      case 'history': t.hist.forEach((c, i) => say(String(i + 1).padStart(3) + '  ' + c, 'dim')); return;
      case 'exit': if (t.exit) t.exit(); return;
      case 'echo': case 'write-host': case 'write-output': {
        const gt = args.findIndex((a) => a === '>' || a === '>>');
        if (gt >= 0 && args[gt + 1]) {
          const p = path(args[gt + 1]), text = args.slice(0, gt).join(' ') + '\n';
          if (FS.isDir(p)) return err('Não é possível escrever: ' + args[gt + 1] + ' é uma pasta.');
          FS.write(p, args[gt] === '>>' ? (FS.read(p) || '') + text : text);
          return;
        }
        say(args.join(' '));
        return;
      }
      case 'ls': case 'dir': case 'get-childitem': case 'gci': {
        const target = path(args.find((a) => !a.startsWith('-')) || '.');
        if (FS.isFile(target)) { say(FS.base(target)); return; }
        if (!FS.isDir(target)) return err(`ls: não foi possível encontrar o caminho '${FS.display(target)}' porque ele não existe.`);
        const items = FS.list(target);
        say('');
        say('    Diretório: ' + FS.display(target), 'dim');
        say('');
        say('Mode          Length  Name', 'dim');
        say('----          ------  ----', 'dim');
        for (const it of items) say((it.dir ? 'd----' : '-a---') + '  ' + (it.dir ? '' : String(FS.size(it.path))).padStart(13) + '  ' + it.name, it.dir ? 'dir' : '');
        if (!items.length) say('(pasta vazia)', 'dim');
        say('');
        return;
      }
      case 'cd': case 'set-location': case 'chdir': {
        const p = path(args[0] || '~');
        if (!FS.isDir(p)) return err(`cd: não foi possível encontrar o caminho '${FS.display(p)}' porque ele não existe.`);
        t.cwd = p;
        return;
      }
      case 'cat': case 'type': case 'get-content': case 'gc': {
        if (!args[0]) return err('cat: informe um arquivo. Ex.: cat README.md');
        const p = path(args[0]);
        if (FS.isDir(p)) return err(`cat: '${args[0]}' é uma pasta.`);
        const text = FS.read(p);
        if (text == null) return err(`cat: não foi possível encontrar o arquivo '${FS.display(p)}'.`);
        text.replace(/\n$/, '').split('\n').forEach((l) => say(l));
        return;
      }
      case 'mkdir': case 'md': case 'new-dir': {
        if (!args[0]) return err('mkdir: informe o nome da pasta.');
        const p = path(args[0]);
        if (FS.isFile(p) || FS.isDir(p)) return err(`mkdir: '${args[0]}' já existe.`);
        FS.mkdir(p); say('Pasta criada: ' + rel(p), 'ok');
        return;
      }
      case 'touch': case 'ni': case 'new-item': {
        const name = args.find((a) => !a.startsWith('-'));
        if (!name) return err('touch: informe o nome do arquivo.');
        const p = path(name);
        if (FS.isDir(p)) return err(`touch: '${name}' é uma pasta.`);
        if (!FS.isFile(p)) FS.write(p, '');
        say('Arquivo pronto: ' + rel(p), 'ok');
        return;
      }
      case 'rm': case 'del': case 'remove-item': case 'rmdir': case 'erase': {
        const name = args.find((a) => !a.startsWith('-'));
        if (!name) return err('rm: informe o arquivo ou pasta.');
        const p = path(name);
        if (!p) return err('rm: não é possível apagar a pasta do usuário.');
        if (!FS.remove(p)) return err(`rm: '${name}' não existe.`);
        say(`'${name}' foi movido para a Lixeira.`, 'dim');
        return;
      }
      case 'node': {
        if (!args[0]) { say('Welcome to Node.js v20 (laboratório). Use: node arquivo.js', 'dim'); return; }
        if (args[0] === '-v' || args[0] === '--version') { say('v20.11.1'); return; }
        const p = path(args[0]);
        const src = FS.read(p);
        if (src == null) return err(`Error: Cannot find module '${FS.display(p)}'`);
        runJS(src, say);
        return;
      }
      case 'code': {
        if (!args[0] || args[0] === '.') { t.open('vscode'); return; }
        const p = path(args[0]);
        if (FS.isDir(p)) return err('code: abra arquivos, não pastas (o VS Code já está na pasta projeto-ads).');
        if (!FS.isFile(p)) FS.write(p, '');
        t.open('vscode', p);
        return;
      }
      case 'notepad': case 'notepad.exe': {
        const p = args[0] ? path(args[0]) : undefined;
        if (p && !FS.isFile(p)) FS.write(p, '');
        t.open('notes', p);
        return;
      }
      case 'explorer': case 'explorer.exe': t.open('explorer', path(args[0] || '.')); return;
      case 'start': {
        const a = args[0] || '';
        if (/^https?:|\.br|\.com|localhost/.test(a)) { t.open('browser', a); return; }
        const p = path(a || '.');
        if (FS.isDir(p)) t.open('explorer', p);
        else if (FS.ext(p) === 'html' && p.startsWith(ROOT + '/')) t.open('browser', 'http://localhost:5500/' + p.slice(ROOT.length + 1));
        else if (FS.isFile(p)) t.openFile(p);
        else err(`start: '${a}' não foi encontrado.`);
        return;
      }
      case 'ping': {
        const host = args[0] || 'serradourada.edu.br';
        const off = !/serradourada|localhost|127\.0\.0\.1|192\.168/.test(host);
        say(`Disparando ${host} com 32 bytes de dados:`);
        if (off) { for (let i = 0; i < 4; i++) say('Esgotado o tempo limite do pedido (rede do laboratório só acessa o campus).', 'warn'); return; }
        for (let i = 0; i < 4; i++) say(`Resposta de 10.0.0.${host.includes('localhost') ? 1 : 12}: bytes=32 tempo=${(3 + Math.random() * 9).toFixed(0)}ms TTL=64`);
        say('Pacotes: Enviados = 4, Recebidos = 4, Perdidos = 0 (0% de perda)', 'ok');
        return;
      }
      case 'ipconfig': case 'ifconfig':
        say('Adaptador de Rede sem Fio Wi-Fi (SerraDourada-5G):');
        say('   Endereço IPv4. . . . . . . . : 192.168.20.47', 'dim');
        say('   Máscara de Sub-rede. . . . . : 255.255.255.0', 'dim');
        say('   Gateway Padrão . . . . . . . : 192.168.20.1', 'dim');
        return;
      case 'npm': {
        if (!inRepo()) return err('npm ERR! não encontrei package.json aqui. Use: cd projeto-ads');
        const sub = args.join(' ');
        if (sub === 'install' || sub === 'i') { say('up to date, audited 0 packages in 0.4s', 'ok'); say('found 0 vulnerabilities', 'dim'); return; }
        if (sub === 'run dev' || sub === 'start') {
          say('> projeto-ads@1.0.0 dev', 'dim'); say('> live-server', 'dim'); say('Servindo "./" em http://localhost:5500', 'ok');
          t.open('browser', 'http://localhost:5500/index.html');
          return;
        }
        if (sub === 'test' || sub === 'run test') {
          say('> projeto-ads@1.0.0 test', 'dim'); say('> node src/calculadora.js', 'dim');
          const src = FS.read(ROOT + '/src/calculadora.js');
          if (src == null) return err('Error: Cannot find module src/calculadora.js');
          runJS(src, say);
          return;
        }
        if (sub === '-v' || sub === '--version') { say('10.2.4'); return; }
        return err(`npm ERR! comando "${sub}" não existe. Tente: npm run dev, npm test, npm install`);
      }
      case 'git': {
        if (!inRepo()) return err('fatal: not a git repository (entre na pasta: cd projeto-ads)');
        const sub = (args[0] || '').toLowerCase();
        const ch = GIT.changes();
        if (sub === 'status') {
          say('On branch main');
          if (!ch.length) { say('nothing to commit, working tree clean', 'ok'); return; }
          say('Changes not staged for commit:');
          const tag = { M: 'modified:  ', U: 'new file:  ', D: 'deleted:   ' };
          for (const c of ch) say('        ' + tag[c.st] + c.path.slice(ROOT.length + 1), c.st === 'D' ? 'err' : c.st === 'U' ? 'ok' : 'warn');
          return;
        }
        if (sub === 'log') { for (const c of GIT.log) { say('commit ' + c.id, 'warn'); say('    ' + c.msg + '   (' + c.when + ')'); } return; }
        if (sub === 'branch') { say('* main', 'ok'); return; }
        if (sub === 'add') { say(ch.length ? `${ch.length} arquivo(s) preparado(s) para o commit.` : 'Nada para adicionar.', 'dim'); return; }
        if (sub === 'diff') { if (!ch.length) say('(sem diferenças)', 'dim'); for (const c of ch) say(`${c.st}  ${c.path.slice(ROOT.length + 1)}`); return; }
        if (sub === 'commit') {
          const mi = args.indexOf('-m'), msg = mi >= 0 ? args.slice(mi + 1).join(' ') : '';
          if (!msg) return err('Use: git commit -m "mensagem"');
          if (!ch.length) { say('nothing to commit, working tree clean', 'dim'); return; }
          const id = GIT.commit(msg);
          say(`[main ${id}] ${msg}`, 'ok'); say(` ${ch.length} file(s) changed`, 'dim');
          return;
        }
        if (sub === 'push' || sub === 'pull') { say('Everything up-to-date', 'dim'); return; }
        return err(`git: '${args[0] || ''}' não é um comando do git do laboratório. Tente: status, log, add, commit, diff, branch`);
      }
      default:
        err(`${cmd0}: O termo '${cmd0}' não é reconhecido como nome de cmdlet, função ou programa. Digite help.`);
    }
  }

  function createTerminal(host, opts) {
    const el = h('div', 'os-term');
    el.innerHTML = '<div class="os-term__out"></div><label class="os-term__line"><span class="os-term__ps"></span>' +
      '<input class="os-term__in" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Comando do terminal"></label>';
    host.appendChild(el);
    const out = el.querySelector('.os-term__out'), inp = el.querySelector('.os-term__in'), ps = el.querySelector('.os-term__ps');
    const t = {
      el, cwd: opts.cwd || '', hist: [], hi: 0,
      print(text, cls) {
        const d = h('div', 'os-term__l' + (cls ? ' is-' + cls : ''));
        d.textContent = text === '' ? '\u00a0' : text;
        out.appendChild(d);
        while (out.childElementCount > 800) out.firstChild.remove();
        el.scrollTop = el.scrollHeight;
      },
      clear() { out.textContent = ''; },
      prompt() { ps.textContent = 'PS ' + FS.display(t.cwd) + '>'; },
      focus() { inp.focus({ preventScroll: true }); },
      run(cmd) {
        t.print(ps.textContent + ' ' + cmd, 'cmd');
        try { runCommand(cmd, t); } catch (e) { t.print('Erro interno: ' + e.message, 'err'); }
        t.prompt();
        el.scrollTop = el.scrollHeight;
      },
      open: opts.open, openFile: opts.openFile, exit: opts.exit,
    };
    inp.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        const v = inp.value; inp.value = '';
        if (v.trim() && t.hist[t.hist.length - 1] !== v) t.hist.push(v);
        t.hi = t.hist.length;
        t.run(v); ev.preventDefault();
      } else if (ev.key === 'ArrowUp') {
        if (t.hi > 0) inp.value = t.hist[--t.hi];
        ev.preventDefault();
      } else if (ev.key === 'ArrowDown') {
        if (t.hi < t.hist.length - 1) inp.value = t.hist[++t.hi]; else { t.hi = t.hist.length; inp.value = ''; }
        ev.preventDefault();
      } else if (ev.key === 'Tab') {
        ev.preventDefault();
        const m = /(\S*)$/.exec(inp.value), word = m[1].replace(/\\/g, '/');
        const cut = word.lastIndexOf('/'), dirPart = cut >= 0 ? word.slice(0, cut + 1) : '', stem = word.slice(cut + 1).toLowerCase();
        const base = FS.norm(dirPart || '.', t.cwd);
        const hits = FS.isDir(base) ? FS.list(base).filter((it) => it.name.toLowerCase().startsWith(stem)) : [];
        if (hits.length === 1) inp.value = inp.value.slice(0, inp.value.length - word.length) + dirPart + hits[0].name + (hits[0].dir ? '/' : '');
        else if (hits.length > 1) { t.print(ps.textContent + ' ' + inp.value, 'cmd'); t.print(hits.map((x) => x.name + (x.dir ? '/' : '')).join('   '), 'dim'); }
      } else if (ev.key.toLowerCase() === 'l' && ev.ctrlKey) { t.clear(); ev.preventDefault(); }
    });
    el.addEventListener('click', () => { const s = window.getSelection && window.getSelection(); if (!s || s.isCollapsed) t.focus(); });
    t.print('Serra Dourada PowerShell 7.4 · Lab ADS', 'dim');
    t.print('Digite "help" para ver os comandos. Tab completa nomes de arquivos; ↑ repete comandos.', 'dim');
    t.print('');
    t.prompt();
    return t;
  }

  /* =================================================================== */
  /* Cores do editor                                                     */
  /* =================================================================== */
  const HL_RULES = {
    js: [[/\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)/, 'com'], [/`(?:\\[\s\S]|[^`\\])*`?|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?/, 'str'],
      [/\b(?:const|let|var|function|return|if|else|for|while|do|break|continue|new|typeof|of|in|class|import|export|from|async|await|try|catch|throw|switch|case|default)\b/, 'kw'],
      [/\b(?:true|false|null|undefined|this|NaN|Infinity)\b/, 'lit'], [/\b(?:console|Math|JSON|Object|Array|Number|String|document|window)\b/, 'obj'],
      [/\b\d+(?:\.\d+)?\b/, 'num'], [/[A-Za-z_$][\w$]*(?=\s*\()/, 'fn'], [/=>|[-+*/%=!<>&|?:]+/, 'op']],
    css: [[/\/\*[\s\S]*?(?:\*\/|$)/, 'com'], [/"[^"\n]*"?|'[^'\n]*'?/, 'str'], [/#[0-9a-fA-F]{3,8}\b/, 'num'],
      [/[\w-]+(?=\s*:[^{};]*[;}])/, 'prop'], [/[.#:]?[\w-]+(?=[^{};]*\{)/, 'sel'], [/-?\b\d+(?:\.\d+)?(?:px|rem|em|%|vh|vw|s|ms|deg|fr)?/, 'num']],
    json: [[/"(?:\\.|[^"\\\n])*"(?=\s*:)/, 'prop'], [/"(?:\\.|[^"\\\n])*"?/, 'str'], [/-?\b\d+(?:\.\d+)?\b/, 'num'], [/\b(?:true|false|null)\b/, 'lit']],
    md: [[/^#{1,6} .*$/, 'kw'], [/\*\*[^*\n]+\*\*/, 'lit'], [/`[^`\n]+`/, 'str'], [/^\s*(?:[-*]|\d+\.) /, 'num'], [/\[[^\]\n]*\]\([^)\n]*\)/, 'fn']],
  };
  const HL_RE = {};
  function highlight(text, lang) {
    if (lang === 'html') return hlHtml(text);
    const rules = HL_RULES[lang];
    if (!rules) return esc(text);
    const re = HL_RE[lang] || (HL_RE[lang] = new RegExp(rules.map((r) => '(' + r[0].source + ')').join('|'), 'gm'));
    re.lastIndex = 0;
    let out = '', last = 0, m;
    while ((m = re.exec(text))) {
      if (!m[0]) { re.lastIndex++; continue; }
      let gi = 1; while (m[gi] === undefined) gi++;
      out += esc(text.slice(last, m.index)) + `<span class="t-${rules[gi - 1][1]}">${esc(m[0])}</span>`;
      last = re.lastIndex;
    }
    return out + esc(text.slice(last));
  }
  function hlHtml(text) {
    const re = /<!--[\s\S]*?(?:-->|$)|<\/?[A-Za-z][\w-]*[^>]*>?|<!doctype[^>]*>?/gi;
    let out = '', last = 0, m;
    while ((m = re.exec(text))) {
      out += esc(text.slice(last, m.index));
      const seg = m[0];
      if (seg.startsWith('<!--')) out += `<span class="t-com">${esc(seg)}</span>`;
      else {
        const t = /^(<[/!]?)([\w-]+)([\s\S]*?)(\/?>)?$/.exec(seg);
        if (!t) out += esc(seg);
        else {
          out += `<span class="t-tag">${esc(t[1] + t[2])}</span>`;
          out += (t[3] || '').replace(/([^\s=]+)(=)?("[^"]*"?|'[^']*'?)?|(\s+)|([\s\S])/g, (all, a, eq, v, sp, other) => {
            if (sp || other) return esc(all);
            return `<span class="t-attr">${esc(a)}</span>` + (eq ? esc(eq) : '') + (v ? `<span class="t-str">${esc(v)}</span>` : '');
          });
          if (t[4]) out += `<span class="t-tag">${esc(t[4])}</span>`;
        }
      }
      last = re.lastIndex;
    }
    return out + esc(text.slice(last));
  }
  function formatCode(text, lang) {
    if (lang === 'json') { try { return JSON.stringify(JSON.parse(text), null, 2) + '\n'; } catch (_) { return null; } }
    if (lang !== 'js' && lang !== 'css') return null;
    let depth = 0;
    const out = [];
    for (const raw of text.split('\n')) {
      const line = raw.trim();
      if (!line) { out.push(''); continue; }
      const plain = line.replace(/(["'`])(?:\\.|(?!\1).)*\1/g, '""').replace(/\/\/.*$/, '');
      const lead = (/^[}\])]+/.exec(plain) || [''])[0].length;
      out.push('  '.repeat(Math.max(0, depth - lead)) + line);
      for (const ch of plain) { if (ch === '{' || ch === '[' || ch === '(') depth++; else if (ch === '}' || ch === ']' || ch === ')') depth = Math.max(0, depth - 1); }
    }
    return out.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\s*$/, '\n');
  }
  const LANG = { js: 'JavaScript', html: 'HTML', css: 'CSS', md: 'Markdown', json: 'JSON', txt: 'Texto sem Formatação' };
  const FILE_TAG = { js: ['JS', 'js'], html: ['<>', 'html'], css: ['#', 'css'], md: ['M↓', 'md'], json: ['{}', 'json'], txt: ['≡', 'txt'] };
  const fileIcon = (name) => { const t = FILE_TAG[FS.ext(name)] || ['•', 'other']; return `<i class="fi fi--${t[1]}">${esc(t[0])}</i>`; };

  /* =================================================================== */
  /* Sistema de janelas                                                  */
  /* =================================================================== */
  const OS = { built: false, booted: false, game: null, wins: new Map(), z: 20, focused: null, startOpen: false, ctxOwner: null,
    dialogs: [], recent: [], clockT: 0, wall: 0, sel: null };
  let els = {};

  function deskSize() { const r = els.desk.getBoundingClientRect(); return { w: r.width || 900, h: r.height || 520, left: r.left, top: r.top }; }
  function applyGeom(w) {
    const s = w.el.style;
    s.left = w.x + 'px'; s.top = w.y + 'px'; s.width = w.w + 'px'; s.height = w.h + 'px';
    w.el.classList.toggle('is-max', w.max);
    w.el.classList.toggle('is-min', w.min);
    const mb = w.el.querySelector('[data-w="max"]');
    if (mb) { mb.innerHTML = w.max ? ICON.unmax : ICON.max; mb.setAttribute('aria-label', w.max ? 'Restaurar' : 'Maximizar'); mb.title = mb.getAttribute('aria-label'); }
  }
  function openApp(id, arg) {
    build();
    const app = APPS[id];
    if (!app) return null;
    let w = OS.wins.get(id);
    if (w) {
      if (w.min) { w.min = false; applyGeom(w); }
      focus(w);
      if (arg !== undefined && w.api.open) w.api.open(arg);
      return w;
    }
    const d = deskSize(), n = OS.wins.size;
    w = { id, app, min: false, max: isMobile() || !!app.max, api: {} };
    w.w = Math.round(Math.min(app.w, d.w - 24)); w.h = Math.round(Math.min(app.h, d.h - 20));
    w.x = Math.round(clamp((d.w - w.w) / 2 + (n - 1) * 26, 6, Math.max(6, d.w - w.w - 6)));
    w.y = Math.round(clamp(18 + n * 22, 6, Math.max(6, d.h - w.h - 6)));
    const el = h('section', 'os-win is-opening' + (app.dark ? ' os-win--dark' : ''));
    el.dataset.app = id;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', app.name);
    el.innerHTML = `<header class="os-win__bar"><span class="os-win__ico">${ICON[app.icon]}</span><span class="os-win__title"></span>` +
      '<div class="os-win__slot"></div><div class="os-win__ctl">' +
      `<button type="button" data-w="min" aria-label="Minimizar" title="Minimizar">${ICON.min}</button>` +
      `<button type="button" data-w="max" aria-label="Maximizar" title="Maximizar">${ICON.max}</button>` +
      `<button type="button" data-w="close" class="is-close" aria-label="Fechar" title="Fechar">${ICON.close}</button></div></header>` +
      '<div class="os-win__body"></div><span class="os-win__grip" aria-hidden="true"></span>';
    w.el = el;
    w.body = el.querySelector('.os-win__body');
    w.slot = el.querySelector('.os-win__slot');
    w.titleEl = el.querySelector('.os-win__title');
    w.setTitle = (t) => { w.title = t; w.titleEl.textContent = t; el.setAttribute('aria-label', t); updateTasks(); };
    OS.wins.set(id, w);
    els.wins.appendChild(el);
    w.setTitle(app.name);
    wireWindow(w);
    applyGeom(w);
    try { w.api = app.mount(w.body, w, arg) || {}; } catch (e) { console.error(e); w.body.textContent = 'Este aplicativo travou: ' + e.message; }
    focus(w);
    setTimeout(() => el.classList.remove('is-opening'), 240);
    if (w.api.focus) setTimeout(() => w.api.focus(), 30);
    blip();
    return w;
  }
  function focus(w) {
    if (!w) return;
    if (OS.focused !== w) { OS.z += 1; w.el.style.zIndex = OS.z; }
    for (const o of OS.wins.values()) o.el.classList.toggle('is-focused', o === w);
    OS.focused = w;
    updateTasks();
  }
  function focusTop() {
    let best = null;
    for (const w of OS.wins.values()) if (!w.min && (!best || +w.el.style.zIndex > +best.el.style.zIndex)) best = w;
    OS.focused = null;
    if (best) focus(best); else { for (const o of OS.wins.values()) o.el.classList.remove('is-focused'); updateTasks(); }
  }
  function minimize(w) { w.min = true; applyGeom(w); if (OS.focused === w) focusTop(); updateTasks(); }
  function toggleMax(w) { if (isMobile()) return; w.max = !w.max; applyGeom(w); }
  function closeWin(w, force) {
    if (!w || !OS.wins.has(w.id)) return;
    if (!force && w.api.beforeClose && w.api.beforeClose() === false) return;
    if (w.api.destroy) w.api.destroy();
    OS.wins.delete(w.id);
    w.el.classList.add('is-closing');
    setTimeout(() => w.el.remove(), 170);
    if (OS.focused === w) focusTop();
    updateTasks();
  }
  function wireWindow(w) {
    const bar = w.el.querySelector('.os-win__bar');
    w.el.addEventListener('pointerdown', () => focus(w), true);
    w.el.querySelector('.os-win__ctl').addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.w === 'min') minimize(w);
      else if (b.dataset.w === 'max') toggleMax(w);
      else closeWin(w);
    });
    bar.addEventListener('dblclick', (ev) => { if (!ev.target.closest('button, input, .os-nodrag')) toggleMax(w); });
    bar.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0 || ev.target.closest('button, input, .os-nodrag') || isMobile()) return;
      const d = deskSize(), sx = ev.clientX, sy = ev.clientY;
      let ox = sx - d.left - w.x, oy = sy - d.top - w.y, moving = false;
      const move = (e) => {
        if (!moving) {
          if (Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) < 5) return;
          moving = true;
          w.el.classList.add('is-dragging');
          if (w.max) {
            const ratio = (sx - d.left) / d.w;
            w.max = false;
            w.x = Math.round(clamp(sx - d.left - w.w * ratio, 0, d.w - w.w)); w.y = 0;
            ox = sx - d.left - w.x; oy = sy - d.top - w.y;
          }
        }
        w.x = Math.round(clamp(e.clientX - d.left - ox, 80 - w.w, d.w - 80));
        w.y = Math.round(clamp(e.clientY - d.top - oy, 0, d.h - 34));
        applyGeom(w);
        els.snap.hidden = e.clientY - d.top > 3;
      };
      const up = (e) => {
        bar.removeEventListener('pointermove', move);
        bar.removeEventListener('pointerup', up);
        bar.removeEventListener('pointercancel', up);
        w.el.classList.remove('is-dragging');
        els.snap.hidden = true;
        if (moving && e.clientY - d.top <= 3) { w.y = 12; w.max = true; applyGeom(w); }
      };
      bar.setPointerCapture(ev.pointerId);
      bar.addEventListener('pointermove', move);
      bar.addEventListener('pointerup', up);
      bar.addEventListener('pointercancel', up);
    });
    const grip = w.el.querySelector('.os-win__grip');
    grip.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0 || w.max) return;
      ev.preventDefault();
      const d = deskSize(), sx = ev.clientX, sy = ev.clientY, w0 = w.w, h0 = w.h;
      const move = (e) => {
        w.w = Math.round(clamp(w0 + e.clientX - sx, w.app.minW || 340, d.w - w.x));
        w.h = Math.round(clamp(h0 + e.clientY - sy, w.app.minH || 220, d.h - w.y));
        applyGeom(w);
        if (w.api.resize) w.api.resize();
      };
      const up = () => { grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up); };
      grip.setPointerCapture(ev.pointerId);
      grip.addEventListener('pointermove', move);
      grip.addEventListener('pointerup', up);
      grip.addEventListener('pointercancel', up);
    });
  }

  /* diálogo dentro de uma janela (Salvar? Sobre…) */
  function dialog(w, o) {
    const ov = h('div', 'os-dlg');
    ov.innerHTML = `<div class="os-dlg__box" role="alertdialog" aria-label="${esc(o.title)}"><b>${esc(o.title)}</b><p>${esc(o.msg)}</p><div class="os-dlg__btns"></div></div>`;
    const btns = ov.querySelector('.os-dlg__btns');
    const done = (fn) => { ov.remove(); OS.dialogs = OS.dialogs.filter((x) => x !== entry); if (fn) fn(); };
    const entry = { cancel: () => done(o.buttons[o.buttons.length - 1].act) };
    o.buttons.forEach((b, i) => {
      const bt = h('button', 'os-btn' + (b.primary ? ' is-primary' : ''), esc(b.label));
      bt.type = 'button';
      bt.onclick = () => done(b.act);
      btns.appendChild(bt);
      if (i === 0) setTimeout(() => bt.focus(), 20);
    });
    OS.dialogs.push(entry);
    w.el.appendChild(ov);
  }

  /* menu (de contexto ou da barra de menus), em coordenadas da tela */
  function showMenu(x, y, items, owner) {
    const m = els.ctx;
    m.innerHTML = '';
    for (const it of items) {
      if (it === '-') { m.appendChild(h('div', 'os-ctx__sep')); continue; }
      const b = h('button', 'os-ctx__item', `<span>${esc(it.label)}</span>${it.key ? `<kbd>${esc(it.key)}</kbd>` : ''}`);
      b.type = 'button';
      b.setAttribute('role', 'menuitem');
      if (it.disabled) b.disabled = true;
      b.onclick = () => { hideMenu(); if (it.act) it.act(); };
      m.appendChild(b);
    }
    m.hidden = false;
    OS.ctxOwner = owner || null;
    const d = deskSize(), r = m.getBoundingClientRect();
    m.style.left = Math.round(clamp(x - d.left, 4, d.w - r.width - 4)) + 'px';
    m.style.top = Math.round(clamp(y - d.top, 4, d.h - r.height - 4)) + 'px';
    const first = m.querySelector('button:not(:disabled)');
    if (first && !coarse()) first.focus({ preventScroll: true });
  }
  function hideMenu() { if (els.ctx && !els.ctx.hidden) { els.ctx.hidden = true; if (OS.ctxOwner) OS.ctxOwner.classList.remove('is-open'); OS.ctxOwner = null; } }

  function toast(msg, kind) {
    if (!els.toasts) return;
    const t = h('div', 'os-toast' + (kind ? ' is-' + kind : ''), `<b>${kind === 'err' ? '⚠' : kind === 'ok' ? '✓' : 'ℹ'}</b><span>${esc(msg)}</span>`);
    els.toasts.appendChild(t);
    setTimeout(() => t.classList.add('is-out'), 2800);
    setTimeout(() => t.remove(), 3200);
    while (els.toasts.childElementCount > 3) els.toasts.firstChild.remove();
  }

  /* barra de tarefas */
  function updateTasks() {
    if (!els.tasks) return;
    const ids = Object.keys(APPS).filter((k) => APPS[k].pinned);
    for (const k of OS.wins.keys()) if (!ids.includes(k)) ids.push(k);
    els.tasks.innerHTML = '';
    for (const id of ids) {
      const app = APPS[id], w = OS.wins.get(id);
      const b = h('button', 'os-task' + (w ? ' is-running' : '') + (w && OS.focused === w && !w.min ? ' is-active' : ''), ICON[app.icon]);
      b.type = 'button';
      b.title = w ? w.title : app.name;
      b.setAttribute('aria-label', b.title + (w ? ' (aberto)' : ''));
      b.onclick = () => {
        blip();
        const ww = OS.wins.get(id);
        if (!ww) return openApp(id);
        if (ww.min) { ww.min = false; applyGeom(ww); focus(ww); } else if (OS.focused === ww) minimize(ww); else focus(ww);
      };
      els.tasks.appendChild(b);
    }
  }
  function tickClock() {
    const d = new Date();
    if (els.clock) els.clock.textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    if (els.date) els.date.textContent = d.toLocaleDateString('pt-BR');
  }

  /* menu Iniciar */
  function addRecent(p) { OS.recent = [p, ...OS.recent.filter((x) => x !== p)].slice(0, 6); store.set(RECENT_KEY, OS.recent); }
  function openFile(p) {
    addRecent(p);
    const e = FS.ext(p);
    if (e === 'txt' || e === '') return openApp('notes', p);
    return openApp('vscode', p);
  }
  function toggleStart(on) {
    OS.startOpen = on === undefined ? !OS.startOpen : on;
    els.start.hidden = !OS.startOpen;
    els.startBtn.classList.toggle('is-active', OS.startOpen);
    els.startBtn.setAttribute('aria-expanded', String(OS.startOpen));
    if (OS.startOpen) { els.startQ.value = ''; renderStart(); hideMenu(); if (!coarse()) setTimeout(() => els.startQ.focus(), 30); }
  }
  function renderStart() {
    const q = els.startQ.value.trim().toLowerCase();
    const grid = els.start.querySelector('.os-start__grid'), rec = els.start.querySelector('.os-start__rec');
    const secRec = els.start.querySelector('[data-sec="rec"]'), secPin = els.start.querySelector('[data-sec="pin"]');
    const appIds = Object.keys(APPS).filter((k) => !q || APPS[k].name.toLowerCase().includes(q));
    grid.innerHTML = '';
    for (const id of appIds) {
      const b = h('button', 'os-start__app', `${ICON[APPS[id].icon]}<small>${esc(APPS[id].name)}</small>`);
      b.type = 'button';
      b.onclick = () => { toggleStart(false); openApp(id); };
      grid.appendChild(b);
    }
    let files = q ? Object.keys(FS.files).filter((f) => FS.base(f).toLowerCase().includes(q)).slice(0, 6) : OS.recent.filter((f) => FS.isFile(f));
    if (!q && !files.length) files = [ROOT + '/src/aula_logica.js', 'Documentos/notas.txt', ROOT + '/index.html'].filter((f) => FS.isFile(f));
    secPin.textContent = q ? 'Aplicativos' : 'Fixado';
    secRec.textContent = q ? 'Arquivos' : 'Recomendado';
    rec.innerHTML = '';
    for (const f of files) {
      const b = h('button', 'os-start__file', `${fileIcon(f)}<span><b>${esc(FS.base(f))}</b><small>${esc(FS.display(FS.dir(f)))}</small></span>`);
      b.type = 'button';
      b.onclick = () => { toggleStart(false); openFile(f); };
      rec.appendChild(b);
    }
    if (q && !files.length && !appIds.length) rec.innerHTML = '<p class="os-start__none">Nenhum resultado para essa pesquisa.</p>';
  }

  /* ícones da área de trabalho */
  function renderIcons() {
    if (!els.icons) return;
    const items = [
      { app: 'pc', label: 'Este Computador', icon: 'pc', open: () => openApp('explorer', '') },
      { app: 'vscode', label: 'VS Code', icon: 'code' }, { app: 'terminal', label: 'Terminal', icon: 'term' },
      { app: 'explorer', label: 'projeto-ads', icon: 'folder', open: () => openApp('explorer', ROOT) },
      { app: 'notes', label: 'Notas.txt', icon: 'notes', open: () => openApp('notes', 'Documentos/notas.txt') },
      { app: 'browser', label: 'Portal ADS', icon: 'web' }, { app: 'trash', label: 'Lixeira', icon: 'trash' },
    ];
    for (const it of FS.list(DESKTOP)) items.push({ label: it.name, file: it.path, dir: it.dir });
    els.icons.innerHTML = '';
    for (const it of items) {
      const b = h('button', 'os-ico' + (OS.sel === (it.file || it.label) ? ' is-sel' : ''),
        (it.file ? (it.dir ? `<span class="os-ico__img">${ICON.folder}</span>` : `<span class="os-ico__img os-ico__img--file">${fileIcon(it.file)}</span>`) : `<span class="os-ico__img">${ICON[it.icon]}</span>`) +
        `<span class="os-ico__label">${esc(it.label)}</span>`);
      b.type = 'button';
      b.setAttribute('role', 'listitem');
      const open = () => { blip(); if (it.open) it.open(); else if (it.file) (it.dir ? openApp('explorer', it.file) : openFile(it.file)); else openApp(it.app); };
      b.onclick = () => { OS.sel = it.file || it.label; els.icons.querySelectorAll('.os-ico').forEach((x) => x.classList.toggle('is-sel', x === b)); if (coarse()) open(); };
      b.ondblclick = open;
      b.onkeydown = (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); open(); } };
      if (it.file) b.oncontextmenu = (ev) => { ev.preventDefault(); ev.stopPropagation(); showMenu(ev.clientX, ev.clientY, [{ label: 'Abrir', act: open }, { label: 'Excluir', act: () => FS.remove(it.file) }]); };
      els.icons.appendChild(b);
    }
  }
  const WALLS = ['os-wall-0', 'os-wall-1', 'os-wall-2'];
  function setWall(i) { OS.wall = i % WALLS.length; els.desk.classList.remove(...WALLS); els.desk.classList.add(WALLS[OS.wall]); store.set('venti_nb_wall_v1', OS.wall); }

  /* monta a estrutura (uma vez) */
  function build() {
    if (OS.built) return;
    const panel = $('notebookPanel');
    if (!panel) return;
    OS.built = true;
    FS.load(); GIT.load();
    OS.recent = store.get(RECENT_KEY, []);
    const q = (s) => panel.querySelector(s);
    els = {
      panel, screen: q('.os__screen'), desk: q('.os__desk'), icons: q('.os__icons'), wins: q('.os__wins'), bar: q('.os-bar'),
      tasks: q('.os-bar__tasks'), startBtn: q('.os-bar__start'), search: q('.os-bar__search'), clock: $('nbClock'), date: q('.os-bar__date'),
      peek: q('.os-bar__peek'), power: $('nbClose'),
    };
    els.start = h('div', 'os-start');
    els.start.hidden = true;
    els.start.setAttribute('role', 'menu');
    els.start.setAttribute('aria-label', 'Menu Iniciar');
    els.start.innerHTML = `<label class="os-start__search">${ICON.search}<input type="search" placeholder="Pesquise aplicativos e arquivos" aria-label="Pesquisar"></label>` +
      '<div class="os-start__sec" data-sec="pin">Fixado</div><div class="os-start__grid"></div>' +
      '<div class="os-start__sec" data-sec="rec">Recomendado</div><div class="os-start__rec"></div>' +
      `<footer class="os-start__foot"><span class="os-start__user"><i>A</i>Aluno ADS</span><button type="button" class="os-start__power" title="Desligar" aria-label="Desligar o notebook">${ICON.power}</button></footer>`;
    els.desk.appendChild(els.start);
    els.startQ = els.start.querySelector('input');
    els.ctx = h('div', 'os-ctx'); els.ctx.hidden = true; els.ctx.setAttribute('role', 'menu'); els.desk.appendChild(els.ctx);
    els.toasts = h('div', 'os-toasts'); els.toasts.setAttribute('aria-live', 'polite'); els.desk.appendChild(els.toasts);
    els.snap = h('div', 'os-snap'); els.snap.hidden = true; els.desk.appendChild(els.snap);
    els.boot = h('div', 'os-boot', `<div class="os-boot__logo">${ICON.start}</div><div class="os-boot__spin" aria-hidden="true"></div><small>Serra Dourada OS</small>`);
    els.boot.hidden = true;
    els.screen.appendChild(els.boot);
    setWall(store.get('venti_nb_wall_v1', 0));

    els.startQ.addEventListener('input', renderStart);
    els.startQ.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { const f = els.start.querySelector('.os-start__app, .os-start__file'); if (f) f.click(); } });
    els.start.querySelector('.os-start__power').onclick = () => showMenu(
      els.start.querySelector('.os-start__power').getBoundingClientRect().left, els.start.querySelector('.os-start__power').getBoundingClientRect().top - 90,
      [{ label: 'Suspender (fecha e guarda as janelas)', act: () => fechar() }, { label: 'Reiniciar', act: () => desligar(true) }, { label: 'Desligar', act: () => desligar(false) }]);
    els.startBtn.innerHTML = ICON.start;
    els.startBtn.onclick = () => { blip(); toggleStart(); };
    els.search.innerHTML = `${ICON.search}<span>Pesquisar</span>`;
    els.search.onclick = () => toggleStart(true);
    els.peek.onclick = () => {
      const open = [...OS.wins.values()].filter((w) => !w.min);
      if (open.length) { OS.peeked = open; open.forEach((w) => { w.min = true; applyGeom(w); }); focusTop(); }
      else if (OS.peeked) { OS.peeked.forEach((w) => { if (OS.wins.has(w.id)) { w.min = false; applyGeom(w); } }); focusTop(); OS.peeked = null; }
      updateTasks();
    };
    const sys = q('.os-bar__sys');
    if (sys) sys.innerHTML = `<span title="Wi-Fi: SerraDourada-5G">${ICON.wifi}</span><span title="Volume">${ICON.vol}</span><span title="Bateria: 86%">${ICON.bat}</span>`;
    els.power.innerHTML = ICON.power;
    els.power.onclick = () => fechar();

    els.desk.addEventListener('pointerdown', (ev) => {
      if (!els.ctx.hidden && !els.ctx.contains(ev.target) && !(OS.ctxOwner && OS.ctxOwner.contains(ev.target))) hideMenu();
      if (OS.startOpen && !els.start.contains(ev.target)) toggleStart(false);
      if (ev.target === els.desk || ev.target === els.icons || ev.target === els.wins) {
        OS.sel = null; els.icons.querySelectorAll('.is-sel').forEach((x) => x.classList.remove('is-sel'));
      }
    });
    els.bar.addEventListener('pointerdown', (ev) => {
      if (!els.ctx.hidden) hideMenu();
      if (OS.startOpen && !els.startBtn.contains(ev.target) && !els.search.contains(ev.target)) toggleStart(false);
    });
    els.desk.addEventListener('contextmenu', (ev) => {
      if (ev.target.closest('.os-win, .os-start, .os-ctx')) return;
      ev.preventDefault();
      showMenu(ev.clientX, ev.clientY, [
        { label: 'Atualizar', act: () => { renderIcons(); toast('Área de trabalho atualizada'); } },
        { label: 'Novo documento de texto', act: () => { let i = 1, p; do { p = `${DESKTOP}/Novo documento${i > 1 ? ' (' + i + ')' : ''}.txt`; i++; } while (FS.isFile(p)); FS.write(p, ''); openApp('notes', p); } },
        { label: 'Nova pasta', act: () => { let i = 1, p; do { p = `${DESKTOP}/Nova pasta${i > 1 ? ' (' + i + ')' : ''}`; i++; } while (FS.isDir(p)); FS.mkdir(p); } },
        '-',
        { label: 'Abrir no Terminal', act: () => openApp('terminal', DESKTOP) },
        { label: 'Trocar papel de parede', act: () => setWall(OS.wall + 1) },
      ]);
    });
    // teclas: tudo que nasce dentro do notebook fica no notebook (o jogo não anda nem interage)
    panel.addEventListener('keydown', (ev) => { ev.stopPropagation(); });
    window.addEventListener('keydown', onKeyCapture, true);
    listeners.add(() => { renderIcons(); if (OS.startOpen) renderStart(); });
    renderIcons();
    updateTasks();
    tickClock();
  }
  function closeTransient() {
    if (els.ctx && !els.ctx.hidden) { const o = OS.ctxOwner; hideMenu(); if (o) o.focus(); return true; }
    if (OS.dialogs.length) { OS.dialogs[OS.dialogs.length - 1].cancel(); return true; }
    if (OS.startOpen) { toggleStart(false); return true; }
    const f = OS.focused;
    return !!(f && !f.min && f.api.escape && f.api.escape());
  }
  function onKeyCapture(ev) {
    if (!aberto()) return;
    if (ev.key === 'Escape') {
      ev.stopPropagation(); ev.preventDefault();
      if (!closeTransient()) fechar();
      return;
    }
    // atalhos do "Windows": Ctrl+Esc abre o Iniciar; Alt+F4 fecha a janela da frente
    if (ev.key === 'F4' && ev.altKey && OS.focused) { ev.preventDefault(); ev.stopPropagation(); closeWin(OS.focused); }
  }
  function boot(then) {
    els.boot.hidden = false;
    els.boot.classList.remove('is-out');
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(() => {
      els.boot.classList.add('is-out');
      setTimeout(() => { els.boot.hidden = true; if (then) then(); }, 260);
    }, reduce ? 150 : 950);
  }

  function aberto() { const p = $('notebookPanel'); return !!(p && p.classList.contains('is-open')); }
  function abrir(game) {
    const panel = $('notebookPanel');
    if (!panel) return;
    OS.game = game || OS.game;
    build();
    panel.classList.add('is-open');
    if (OS.game) OS.game.locked = true;
    tickClock();
    clearInterval(OS.clockT);
    OS.clockT = setInterval(() => { if (!aberto()) { clearInterval(OS.clockT); return; } tickClock(); }, 10000);
    toggleStart(false);
    if (!OS.booted) {
      OS.booted = true;
      boot(() => { if (!OS.wins.size) openApp('vscode'); });
    } else {
      els.screen.classList.remove('is-wake'); void els.screen.offsetWidth; els.screen.classList.add('is-wake');
      if (OS.focused && OS.focused.api.focus) setTimeout(() => OS.focused.api.focus(), 40);
    }
    if (!OS.focused) els.screen.focus({ preventScroll: true });
  }
  function fechar() {
    const panel = $('notebookPanel');
    if (panel) panel.classList.remove('is-open');
    if (OS.built) { toggleStart(false); hideMenu(); }
    if (OS.game) OS.game.locked = false;
    if (document.activeElement && panel && panel.contains(document.activeElement)) document.activeElement.blur();
  }
  function desligar(reiniciar) {
    for (const w of [...OS.wins.values()]) closeWin(w, true);
    OS.booted = false;
    if (reiniciar) { OS.booted = true; boot(() => openApp('vscode')); return; }
    fechar();
  }

  /* =================================================================== */
  /* App: VS Code                                                        */
  /* =================================================================== */
  const EXTS = [
    { id: 'ptbr', name: 'Pacote de Idioma Português (Brasil)', pub: 'Comunidade', desc: 'Interface do editor em português.', tag: 'PT', color: '#2f7d4f' },
    { id: 'preview', name: 'Visualização ao Vivo', pub: 'Lab ADS', desc: 'Abre o HTML no navegador interno (localhost:5500) com F5.', tag: '◉', color: '#d0612b' },
    { id: 'format', name: 'Formatador Serra', pub: 'Lab ADS', desc: 'Arruma a indentação de JS, CSS e JSON (Shift+Alt+F).', tag: '✦', color: '#9d7d1c' },
    { id: 'theme', name: 'Tema Serra Dourada', pub: 'Venti Studio', desc: 'Tema escuro com detalhes dourados.', tag: '◐', color: '#c98d12' },
    { id: 'icons', name: 'Ícones de Arquivos', pub: 'Venti Studio', desc: 'Ícones coloridos por tipo de arquivo no Explorer.', tag: '▦', color: '#3f7fc8' },
    { id: 'words', name: 'Contador de Palavras', pub: 'Lab ADS', desc: 'Mostra quantas palavras o arquivo tem na barra de status.', tag: '#', color: '#6f52c4' },
  ];
  const VSC_BUF = new Map();
  let VSC = null;
  const saveVSC = () => store.set(VSC_KEY, VSC);
  function loadVSC() {
    if (VSC) return;
    VSC = Object.assign({ tabs: [ROOT + '/src/aula_logica.js'], active: ROOT + '/src/aula_logica.js', view: 'explorer', side: !isMobile(), panel: true,
      ptab: 'terminal', ph: 170, exts: { ptbr: 1 }, open: { [ROOT]: 1, [ROOT + '/src']: 1 }, cursors: {} }, store.get(VSC_KEY, {}));
  }

  function mountVSCode(body, w, arg) {
    loadVSC();
    VSC.tabs = VSC.tabs.filter((p) => FS.isFile(p) || VSC_BUF.has(p));
    if (VSC.active && !VSC.tabs.includes(VSC.active)) VSC.active = VSC.tabs[0] || null;
    const root = h('div', 'vsc');
    root.innerHTML =
      '<div class="vsc__main">' +
      '<nav class="vsc__act" aria-label="Barra de atividades">' +
      `<button type="button" data-view="explorer" title="Explorador (Ctrl+Shift+E)">${ICON.aFiles}</button>` +
      `<button type="button" data-view="search" title="Pesquisar (Ctrl+Shift+F)">${ICON.aSearch}</button>` +
      `<button type="button" data-view="scm" title="Controle do Código-Fonte">${ICON.aGit}<em class="vsc__badge" hidden></em></button>` +
      `<button type="button" data-view="run" title="Executar e Depurar">${ICON.aRun}</button>` +
      `<button type="button" data-view="ext" title="Extensões">${ICON.aExt}</button>` +
      `<span class="vsc__act-gap"></span><button type="button" data-act="account" title="Contas">${ICON.aUser}</button>` +
      `<button type="button" data-act="settings" title="Gerenciar">${ICON.aGear}</button></nav>` +
      '<aside class="vsc__side"></aside>' +
      '<section class="vsc__ed">' +
      '<div class="vsc__tabsrow"><div class="vsc__tabs" role="tablist"></div><div class="vsc__edacts">' +
      '<button type="button" data-cmd="run" title="Executar arquivo (F5)" class="vsc__run">▶</button>' +
      '<button type="button" data-cmd="format" title="Formatar documento (Shift+Alt+F)" class="vsc__fmt">✦</button>' +
      '<button type="button" data-cmd="more" title="Mais ações">⋯</button></div></div>' +
      '<div class="vsc__crumbs"></div>' +
      '<div class="vsc__code"><div class="vsc__gutter" aria-hidden="true"><div class="vsc__gin"></div></div>' +
      '<div class="vsc__area"><div class="vsc__cur" aria-hidden="true"></div><pre class="vsc__hl" aria-hidden="true"></pre>' +
      '<textarea class="vsc__ta" spellcheck="false" wrap="off" autocapitalize="off" autocomplete="off" autocorrect="off" aria-label="Editor de código"></textarea></div></div>' +
      '<div class="vsc__welcome"></div>' +
      '<div class="vsc__sash" aria-hidden="true"></div>' +
      '<div class="vsc__panel"><div class="vsc__ptabs" role="tablist">' +
      '<button type="button" data-ptab="problems">Problemas <em class="vsc__pcount">0</em></button>' +
      '<button type="button" data-ptab="output">Saída</button><button type="button" data-ptab="terminal">Terminal</button>' +
      '<span class="vsc__pacts"><button type="button" data-pact="clear" title="Limpar">⌫</button><button type="button" data-pact="close" title="Fechar painel">✕</button></span></div>' +
      '<div class="vsc__pbody"><div class="vsc__problems"></div><div class="vsc__output"></div><div class="vsc__term"></div></div></div>' +
      '</section></div>' +
      '<footer class="vsc__status"><span class="vsc__st-l"></span><span class="vsc__st-r"></span></footer>' +
      '<div class="vsc__palette" hidden><input type="text" spellcheck="false" autocomplete="off" aria-label="Paleta de comandos"><div class="vsc__plist" role="listbox"></div></div>';
    body.appendChild(root);
    const q = (s) => root.querySelector(s);
    const E = {
      act: q('.vsc__act'), side: q('.vsc__side'), tabs: q('.vsc__tabs'), crumbs: q('.vsc__crumbs'), code: q('.vsc__code'),
      gin: q('.vsc__gin'), area: q('.vsc__area'), cur: q('.vsc__cur'), hl: q('.vsc__hl'), ta: q('.vsc__ta'), welcome: q('.vsc__welcome'),
      panel: q('.vsc__panel'), sash: q('.vsc__sash'), problems: q('.vsc__problems'), output: q('.vsc__output'), term: q('.vsc__term'),
      stL: q('.vsc__st-l'), stR: q('.vsc__st-r'), pal: q('.vsc__palette'), palIn: q('.vsc__palette input'), palList: q('.vsc__plist'),
      badge: q('.vsc__badge'), pcount: q('.vsc__pcount'), ed: q('.vsc__ed'),
    };
    const LH = 20, PAD = 8;
    let problems = [], creating = null, searchQ = '', palMode = '', palSel = 0, lastLines = 0, extQ = '', installing = null;

    // menus no lugar do título da janela
    w.slot.innerHTML = '<div class="vsc__menus" role="menubar">' +
      ['Arquivo', 'Editar', 'Seleção', 'Ver', 'Executar', 'Terminal', 'Ajuda'].map((m) => `<button type="button" role="menuitem" data-menu="${m}">${m}</button>`).join('') +
      `</div><button type="button" class="vsc__cc os-nodrag" title="Ir para arquivo (Ctrl+P)">${ICON.search}<span>${ROOT}</span></button>`;
    w.titleEl.classList.add('is-hidden');
    const term = createTerminal(E.term, { cwd: ROOT, open: openApp, openFile, exit: () => togglePanel(false) });

    const out = (msg) => { const d = h('div', '', esc(`[${new Date().toLocaleTimeString('pt-BR')}] ${msg}`)); E.output.appendChild(d); E.output.scrollTop = E.output.scrollHeight; };
    const content = (p) => (VSC_BUF.has(p) ? VSC_BUF.get(p) : FS.read(p) || '');
    const dirty = (p) => VSC_BUF.has(p) && VSC_BUF.get(p) !== FS.read(p);
    const langOf = (p) => (p ? FS.ext(p) : '');
    const relp = (p) => (p.startsWith(ROOT + '/') ? p.slice(ROOT.length + 1) : FS.display(p));

    function setTitle() {
      const p = VSC.active;
      w.setTitle((p ? (dirty(p) ? '● ' : '') + FS.base(p) + ' - ' : '') + ROOT + ' - VS Code');
    }
    function openTab(p, opts) {
      if (!FS.isFile(p) && !VSC_BUF.has(p)) return;
      if (!VSC.tabs.includes(p)) VSC.tabs.push(p);
      stashCursor();
      VSC.active = p;
      addRecent(p);
      saveVSC();
      if (isMobile() && VSC.side) VSC.side = false;
      renderTabs(); loadEditor(); renderSide(); renderStatus(); setTitle();
      if (opts && opts.line) gotoLine(opts.line, opts.col || 1, opts.len || 0);
      else if (!coarse()) E.ta.focus({ preventScroll: true });
    }
    function stashCursor() { if (VSC.active && !E.ta.hidden) VSC.cursors[VSC.active] = [E.ta.selectionStart, E.ta.scrollTop]; }
    function closeTab(p, force) {
      if (!force && dirty(p)) {
        dialog(w, { title: 'VS Code', msg: `Deseja salvar as alterações feitas em ${FS.base(p)}?`, buttons: [
          { label: 'Salvar', primary: true, act: () => { save(p); closeTab(p, true); } },
          { label: 'Não Salvar', act: () => { VSC_BUF.delete(p); closeTab(p, true); } },
          { label: 'Cancelar' }] });
        return;
      }
      VSC_BUF.delete(p);
      const i = VSC.tabs.indexOf(p);
      if (i < 0) return;
      VSC.tabs.splice(i, 1);
      if (VSC.active === p) VSC.active = VSC.tabs[Math.min(i, VSC.tabs.length - 1)] || null;
      saveVSC();
      renderTabs(); loadEditor(); renderSide(); renderStatus(); setTitle(); checkProblems();
    }
    function save(p) {
      p = p || VSC.active;
      if (!p || !VSC_BUF.has(p)) return;
      FS.write(p, VSC_BUF.get(p));
      VSC_BUF.delete(p);
      out('Salvo: ' + relp(p));
      renderTabs(); setTitle(); renderStatus();
    }
    function saveAll() { for (const p of [...VSC_BUF.keys()]) save(p); }

    function renderTabs() {
      E.tabs.innerHTML = '';
      for (const p of VSC.tabs) {
        const t = h('div', 'vsc-tab' + (p === VSC.active ? ' is-active' : '') + (dirty(p) ? ' is-dirty' : ''),
          `${fileIcon(p)}<span>${esc(FS.base(p))}</span><button type="button" class="vsc-tab__x" aria-label="Fechar ${esc(FS.base(p))}" title="Fechar">✕</button>`);
        t.setAttribute('role', 'tab');
        t.setAttribute('aria-selected', String(p === VSC.active));
        t.tabIndex = 0;
        t.title = FS.display(p);
        t.onclick = (ev) => { if (ev.target.closest('.vsc-tab__x')) closeTab(p); else openTab(p); };
        t.onauxclick = (ev) => { if (ev.button === 1) closeTab(p); };
        t.onkeydown = (ev) => { if (ev.key === 'Enter') openTab(p); };
        E.tabs.appendChild(t);
        if (p === VSC.active) setTimeout(() => t.scrollIntoView({ block: 'nearest', inline: 'nearest' }), 0);
      }
      const ext = langOf(VSC.active);
      root.querySelector('.vsc__run').hidden = !VSC.active;
      root.querySelector('.vsc__fmt').hidden = !(VSC.exts.format && /^(js|css|json)$/.test(ext));
    }
    function loadEditor() {
      const p = VSC.active;
      const has = !!p;
      E.code.hidden = !has; E.crumbs.hidden = !has; E.welcome.hidden = has;
      if (!has) { renderWelcome(); return; }
      E.crumbs.innerHTML = (p.split('/').map((s, i, a) => (i === a.length - 1 ? `${fileIcon(s)}<b>${esc(s)}</b>` : `<span>${esc(s)}</span>`)).join('<i>›</i>'));
      E.ta.value = content(p);
      const c = VSC.cursors[p];
      if (c) { E.ta.setSelectionRange(Math.min(c[0], E.ta.value.length), Math.min(c[0], E.ta.value.length)); E.ta.scrollTop = c[1]; } else { E.ta.setSelectionRange(0, 0); E.ta.scrollTop = 0; }
      E.ta.scrollLeft = 0;
      lastLines = -1;
      paint(); syncScroll(); cursorLine();
    }
    function paint() {
      const text = E.ta.value, lang = langOf(VSC.active);
      E.hl.innerHTML = highlight(text, lang) + '\n';
      const lines = text.split('\n').length;
      if (lines !== lastLines) {
        lastLines = lines;
        let html = '';
        for (let i = 1; i <= lines; i++) html += `<div>${i}</div>`;
        E.gin.innerHTML = html;
      }
      markErrors();
    }
    function markErrors() {
      E.gin.querySelectorAll('.is-err').forEach((d) => d.classList.remove('is-err'));
      for (const pr of problems) if (pr.path === VSC.active && E.gin.children[pr.line - 1]) E.gin.children[pr.line - 1].classList.add('is-err');
    }
    function syncScroll() {
      const x = E.ta.scrollLeft, y = E.ta.scrollTop;
      E.hl.style.transform = `translate(${-x}px, ${-y}px)`;
      E.gin.style.transform = `translateY(${-y}px)`;
      E.cur.style.transform = `translateY(${-y}px)`;
    }
    function caret() {
      const v = E.ta.value, s = E.ta.selectionStart;
      const before = v.slice(0, s), ln = before.split('\n').length, col = s - before.lastIndexOf('\n');
      return { ln, col, sel: Math.abs(E.ta.selectionEnd - s) };
    }
    function cursorLine() {
      if (!VSC.active) return;
      const c = caret();
      E.cur.style.top = (PAD + (c.ln - 1) * LH) + 'px';
      const prev = E.gin.querySelector('.is-cur'); if (prev) prev.classList.remove('is-cur');
      const g = E.gin.children[c.ln - 1]; if (g) g.classList.add('is-cur');
      renderStatus(c);
    }
    function gotoLine(ln, col, len) {
      const lines = E.ta.value.split('\n');
      ln = clamp(ln, 1, lines.length);
      let pos = 0; for (let i = 0; i < ln - 1; i++) pos += lines[i].length + 1;
      pos += Math.max(0, (col || 1) - 1);
      E.ta.focus({ preventScroll: true });
      E.ta.setSelectionRange(pos, pos + (len || 0));
      E.ta.scrollTop = Math.max(0, (ln - 4) * LH);
      syncScroll(); cursorLine();
    }
    function insertText(text) {
      E.ta.focus({ preventScroll: true });
      let ok = false;
      try { ok = document.execCommand && document.execCommand('insertText', false, text); } catch (_) { ok = false; }
      if (!ok) { E.ta.setRangeText(text, E.ta.selectionStart, E.ta.selectionEnd, 'end'); onEdit(); }
    }
    function replaceAll(text, keepPos) {
      const pos = E.ta.selectionStart;
      E.ta.select();
      insertText(text);
      if (keepPos) { const p = Math.min(pos, text.length); E.ta.setSelectionRange(p, p); }
    }
    const lazyProblems = debounce(() => checkProblems(), 350);
    function onEdit() {
      const p = VSC.active; if (!p) return;
      const v = E.ta.value;
      if (v === FS.read(p)) VSC_BUF.delete(p); else VSC_BUF.set(p, v);
      paint(); cursorLine();
      const tab = E.tabs.querySelector('.vsc-tab.is-active');
      if (tab) tab.classList.toggle('is-dirty', dirty(p));
      setTitle();
      lazyProblems();
    }
    function checkProblems() {
      problems = [];
      for (const p of VSC.tabs) {
        const e = langOf(p), src = content(p);
        if (e === 'js') { const err = MiniJS.check(src); if (err) problems.push({ path: p, line: err.line || 1, msg: err.msg }); }
        else if (e === 'json') { try { JSON.parse(src); } catch (err) { problems.push({ path: p, line: 1, msg: err.message }); } }
      }
      E.pcount.textContent = problems.length;
      E.pcount.classList.toggle('is-bad', problems.length > 0);
      E.problems.innerHTML = problems.length ? '' : '<p class="vsc__empty">Nenhum problema foi detectado no workspace.</p>';
      for (const pr of problems) {
        const r = h('button', 'vsc-prob', `<i>⊗</i><span>${esc(pr.msg)}</span><small>${esc(FS.base(pr.path))} [Ln ${pr.line}]</small>`);
        r.type = 'button';
        r.onclick = () => openTab(pr.path, { line: pr.line });
        E.problems.appendChild(r);
      }
      markErrors(); renderStatus();
    }
    function renderStatus(c) {
      c = c || (VSC.active ? caret() : null);
      const ch = GIT.changes().length, p = VSC.active;
      E.stL.innerHTML = `<button type="button" data-view="scm" title="Branch main">⎇ main${ch ? '*' : ''}</button>` +
        `<button type="button" data-ptab="problems" title="Problemas">⊗ ${problems.length} &nbsp;⚠ 0</button>`;
      let r = '';
      if (p && c) {
        r += `<span>Ln ${c.ln}, Col ${c.col}${c.sel ? ` (${c.sel} selecionado${c.sel > 1 ? 's' : ''})` : ''}</span><span>Espaços: 2</span><span>UTF-8</span><span>LF</span>`;
        if (VSC.exts.words) r += `<span>${(content(p).match(/[\wÀ-ÿ]+/g) || []).length} palavras</span>`;
        r += `<span>${LANG[langOf(p)] || 'Texto'}</span>`;
      }
      if (VSC.exts.preview) r += '<span>◉ Visualização</span>';
      E.stR.innerHTML = r + '<span title="Notificações">🔔</span>';
      E.badge.hidden = !ch; E.badge.textContent = ch;
    }

    /* barra lateral */
    function renderSide() {
      E.act.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('is-on', VSC.side && b.dataset.view === VSC.view));
      root.classList.toggle('is-noside', !VSC.side);
      root.classList.toggle('vsc--gold', !!VSC.exts.theme);
      root.classList.toggle('vsc--icons', !!VSC.exts.icons);
      if (!VSC.side) return;
      const v = VSC.view;
      if (v === 'explorer') renderExplorer();
      else if (v === 'search') renderSearch();
      else if (v === 'scm') renderScm();
      else if (v === 'run') renderRun();
      else renderExt();
    }
    function sideHead(title, acts) {
      return `<header class="vsc-side__head"><span>${title}</span><span class="vsc-side__acts">${acts || ''}</span></header>`;
    }
    function renderExplorer() {
      E.side.innerHTML = sideHead('Explorador', '<button type="button" data-x="newfile" title="Novo Arquivo">＋</button><button type="button" data-x="newdir" title="Nova Pasta">⊞</button><button type="button" data-x="refresh" title="Atualizar">⟳</button><button type="button" data-x="collapse" title="Recolher Pastas">⊟</button>') +
        `<div class="vsc-sec"><b>Editores Abertos</b><span>${VSC.tabs.length}</span></div><div class="vsc-open"></div>` +
        `<div class="vsc-sec"><b>${ROOT.toUpperCase()}</b></div><div class="vsc-tree" role="tree"></div>`;
      const openList = E.side.querySelector('.vsc-open');
      for (const p of VSC.tabs) {
        const r = h('div', 'vsc-row vsc-row--open' + (p === VSC.active ? ' is-active' : ''), `<button type="button" class="vsc-row__x" title="Fechar">✕</button>${fileIcon(p)}<span>${esc(FS.base(p))}</span>${dirty(p) ? '<em class="vsc-dot"></em>' : ''}`);
        r.onclick = (ev) => (ev.target.closest('.vsc-row__x') ? closeTab(p) : openTab(p));
        openList.appendChild(r);
      }
      const tree = E.side.querySelector('.vsc-tree');
      const status = {};
      for (const c of GIT.changes()) status[c.path] = c.st;
      const target = creating && creating.dir;
      const walk = (dir, depth) => {
        if (creating && target === dir) tree.appendChild(newRow(depth));
        for (const it of FS.list(dir)) {
          const st = status[it.path] || (it.dir && Object.keys(status).some((k) => k.startsWith(it.path + '/')) ? '•' : '');
          const r = h('div', 'vsc-row' + (it.path === VSC.active ? ' is-active' : '') + (st ? ' is-git-' + (st === '•' ? 'dot' : st) : ''),
            `<span class="vsc-row__ind" style="width:${depth * 12}px"></span>` +
            (it.dir ? `<i class="vsc-chev${VSC.open[it.path] ? ' is-open' : ''}">›</i>${'<i class="fi fi--dir"></i>'}` : `<i class="vsc-chev is-none"></i>${fileIcon(it.name)}`) +
            `<span class="vsc-row__name">${esc(it.name)}</span>${!it.dir && dirty(it.path) ? '<em class="vsc-dot"></em>' : ''}<small class="vsc-row__st">${st && st !== '•' ? st : ''}</small>` +
            '<button type="button" class="vsc-row__del" title="Excluir">🗑</button>');
          r.setAttribute('role', 'treeitem');
          r.tabIndex = 0;
          r.dataset.path = it.path;
          const act = () => { if (it.dir) { VSC.open[it.path] = !VSC.open[it.path]; saveVSC(); renderSide(); } else openTab(it.path); };
          r.onclick = (ev) => { if (ev.target.closest('.vsc-row__del')) { ev.stopPropagation(); askDelete(it); } else act(); };
          r.onkeydown = (ev) => { if (ev.key === 'Enter') act(); if (ev.key === 'Delete') askDelete(it); };
          r.oncontextmenu = (ev) => {
            ev.preventDefault(); ev.stopPropagation();
            const dir = it.dir ? it.path : FS.dir(it.path);
            showMenu(ev.clientX, ev.clientY, [
              ...(it.dir ? [] : [{ label: 'Abrir', act }]),
              { label: 'Novo Arquivo…', act: () => startCreate(dir, false) }, { label: 'Nova Pasta…', act: () => startCreate(dir, true) },
              '-', { label: 'Abrir no Terminal Integrado', act: () => { togglePanel(true, 'terminal'); term.run('cd "' + FS.display(dir) + '"'); } },
              ...(it.dir ? [] : [{ label: 'Revelar no Explorador de Arquivos', act: () => openApp('explorer', FS.dir(it.path)) }]),
              '-', { label: 'Renomear…', act: () => startRename(it) }, { label: 'Excluir', act: () => askDelete(it) },
            ]);
          };
          tree.appendChild(r);
          if (it.dir && (VSC.open[it.path] || (creating && target && target.startsWith(it.path) && (VSC.open[it.path] = 1)))) walk(it.path, depth + 1);
        }
      };
      walk(ROOT, 0);
      const ni = tree.querySelector('input');
      if (ni) setTimeout(() => { ni.focus(); if (creating && creating.rename) ni.setSelectionRange(0, ni.value.replace(/\.[^.]+$/, '').length); }, 0);
      E.side.querySelector('.vsc-side__acts').onclick = (ev) => {
        const b = ev.target.closest('button'); if (!b) return;
        const dir = VSC.active && VSC.active.startsWith(ROOT + '/') ? FS.dir(VSC.active) : ROOT;
        if (b.dataset.x === 'newfile') startCreate(dir, false);
        else if (b.dataset.x === 'newdir') startCreate(dir, true);
        else if (b.dataset.x === 'collapse') { VSC.open = {}; saveVSC(); renderSide(); }
        else renderSide();
      };
    }
    function newRow(depth) {
      const r = h('div', 'vsc-row vsc-row--new', `<span class="vsc-row__ind" style="width:${depth * 12}px"></span><i class="vsc-chev is-none"></i>${creating.isDir ? '<i class="fi fi--dir"></i>' : fileIcon(creating.value || 'x')}<input type="text" spellcheck="false" aria-label="Nome">`);
      const inp = r.querySelector('input');
      inp.value = creating.value || '';
      inp.onkeydown = (ev) => {
        if (ev.key === 'Enter') { ev.preventDefault(); finishCreate(inp.value); }
      };
      inp.onblur = () => setTimeout(() => { if (creating && document.activeElement !== inp) { creating = null; renderSide(); } }, 120);
      return r;
    }
    function startCreate(dir, isDir) { VSC.side = true; VSC.view = 'explorer'; VSC.open[dir] = 1; creating = { dir, isDir }; renderSide(); }
    function startRename(it) { creating = { dir: FS.dir(it.path), isDir: it.dir, rename: it.path, value: it.name }; renderSide(); }
    function finishCreate(name) {
      const c = creating; creating = null;
      name = (name || '').trim().replace(/\\/g, '/');
      if (!c || !name || /(^|\/)\.\.?(\/|$)/.test(name)) { renderSide(); return; }
      const p = FS.norm(name, c.dir);
      if (c.rename) {
        if (!FS.rename(c.rename, p)) { toast('Já existe um item com esse nome.', 'err'); renderSide(); return; }
        VSC.tabs = VSC.tabs.map((t) => (t === c.rename ? p : t.startsWith(c.rename + '/') ? p + t.slice(c.rename.length) : t));
        if (VSC.active === c.rename) VSC.active = p;
        else if (VSC.active && VSC.active.startsWith(c.rename + '/')) VSC.active = p + VSC.active.slice(c.rename.length);
        saveVSC(); renderTabs(); loadEditor(); setTitle(); renderSide();
        return;
      }
      if (FS.isFile(p) || FS.isDir(p)) { toast(`Já existe "${name}" nesta pasta.`, 'err'); renderSide(); return; }
      if (c.isDir) { FS.mkdir(p); VSC.open[p] = 1; renderSide(); return; }
      FS.write(p, '');
      openTab(p);
    }
    function askDelete(it) {
      dialog(w, { title: 'Excluir', msg: `Tem certeza de que deseja excluir "${it.name}"${it.dir ? ' e todo o conteúdo' : ''}? Você pode restaurar pela Lixeira.`, buttons: [
        { label: 'Mover para a Lixeira', primary: true, act: () => {
          FS.remove(it.path);
          for (const t of [...VSC.tabs]) if (t === it.path || t.startsWith(it.path + '/')) { VSC_BUF.delete(t); closeTab(t, true); }
          toast(`"${it.name}" foi para a Lixeira`);
        } },
        { label: 'Cancelar' }] });
    }
    function renderSearch() {
      E.side.innerHTML = sideHead('Pesquisar') + '<div class="vsc-search"><input type="search" placeholder="Pesquisar" spellcheck="false" aria-label="Pesquisar nos arquivos"></div><div class="vsc-results"></div>';
      const inp = E.side.querySelector('input'), res = E.side.querySelector('.vsc-results');
      inp.value = searchQ;
      const go = () => {
        searchQ = inp.value;
        res.innerHTML = '';
        const qq = searchQ.toLowerCase();
        if (!qq) { res.innerHTML = '<p class="vsc__empty">Digite para pesquisar em todos os arquivos do projeto.</p>'; return; }
        let total = 0, nfiles = 0;
        for (const p of Object.keys(FS.under(ROOT)).sort()) {
          const lines = content(p).split('\n'), hits = [];
          lines.forEach((l, i) => { const at = l.toLowerCase().indexOf(qq); if (at >= 0) hits.push({ i, at, l }); });
          if (!hits.length) continue;
          nfiles++; total += hits.length;
          res.appendChild(h('div', 'vsc-rfile', `${fileIcon(p)}<b>${esc(FS.base(p))}</b><small>${esc(FS.dir(relp(p)))}</small><em>${hits.length}</em>`));
          for (const ht of hits.slice(0, 20)) {
            const s = Math.max(0, ht.at - 18), pre = ht.l.slice(s, ht.at), mid = ht.l.slice(ht.at, ht.at + qq.length), post = ht.l.slice(ht.at + qq.length, ht.at + qq.length + 40);
            const r = h('button', 'vsc-rline', `${s ? '…' : ''}${esc(pre.trimStart())}<mark>${esc(mid)}</mark>${esc(post)}`);
            r.type = 'button';
            r.onclick = () => openTab(p, { line: ht.i + 1, col: ht.at + 1, len: qq.length });
            res.appendChild(r);
          }
        }
        res.insertAdjacentHTML('afterbegin', `<p class="vsc-rsum">${total} resultado${total === 1 ? '' : 's'} em ${nfiles} arquivo${nfiles === 1 ? '' : 's'}</p>`);
      };
      inp.oninput = debounce(go, 120);
      go();
      if (!coarse()) setTimeout(() => inp.focus(), 0);
    }
    function renderScm() {
      const ch = GIT.changes();
      E.side.innerHTML = sideHead('Controle do Código-Fonte') +
        '<div class="vsc-scm"><textarea rows="2" placeholder="Mensagem (Ctrl+Enter para confirmar em \'main\')" aria-label="Mensagem do commit"></textarea>' +
        `<button type="button" class="os-btn is-primary vsc-scm__go"${ch.length ? '' : ' disabled'}>✓ Confirmar</button></div>` +
        `<div class="vsc-sec"><b>Alterações</b><span>${ch.length}</span></div><div class="vsc-changes"></div>` +
        `<div class="vsc-sec"><b>Histórico</b></div><div class="vsc-log">${GIT.log.slice(0, 6).map((c) => `<div><code>${esc(c.id)}</code> ${esc(c.msg)}<small>${esc(c.when)}</small></div>`).join('')}</div>`;
      const list = E.side.querySelector('.vsc-changes'), msg = E.side.querySelector('textarea');
      if (!ch.length) list.innerHTML = '<p class="vsc__empty">Nenhuma alteração. Edite e salve um arquivo do projeto.</p>';
      for (const c of ch) {
        const r = h('div', 'vsc-row is-git-' + c.st, `${fileIcon(c.path)}<span class="vsc-row__name">${esc(FS.base(c.path))}</span><small class="vsc-row__dir">${esc(FS.dir(relp(c.path)))}</small>` +
          '<button type="button" class="vsc-row__undo" title="Descartar alterações">↶</button>' + `<small class="vsc-row__st">${c.st}</small>`);
        r.onclick = (ev) => {
          if (ev.target.closest('.vsc-row__undo')) {
            dialog(w, { title: 'Descartar alterações', msg: `Descartar as alterações em ${FS.base(c.path)}? Isso não pode ser desfeito.`, buttons: [
              { label: 'Descartar', primary: true, act: () => { VSC_BUF.delete(c.path); GIT.discard(c.path); if (VSC.active === c.path) loadEditor(); if (!FS.isFile(c.path)) closeTab(c.path, true); } },
              { label: 'Cancelar' }] });
          } else if (c.st !== 'D') openTab(c.path);
        };
        list.appendChild(r);
      }
      const go = () => {
        if (!GIT.changes().length) return;
        const m = msg.value.trim();
        if (!m) { msg.focus(); toast('Escreva uma mensagem para o commit.', 'err'); return; }
        const id = GIT.commit(m);
        out(`git commit -m "${m}" → ${id}`);
        toast(`Commit ${id} criado na branch main`, 'ok');
      };
      E.side.querySelector('.vsc-scm__go').onclick = go;
      msg.onkeydown = (ev) => { if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); go(); } };
    }
    function renderRun() {
      const p = VSC.active, e = langOf(p);
      E.side.innerHTML = sideHead('Executar e Depurar') + '<div class="vsc-run">' +
        '<button type="button" class="os-btn is-primary">▶ Executar e Depurar</button>' +
        `<p>${p ? `Arquivo atual: <b>${esc(FS.base(p))}</b> (${LANG[e] || 'texto'})` : 'Abra um arquivo para executar.'}</p>` +
        '<p>Arquivos <b>.js</b> rodam no terminal com <code>node</code>. Arquivos <b>.html</b> abrem no navegador com a extensão <b>Visualização ao Vivo</b>.</p>' +
        '<p class="vsc__empty">Atalho: <kbd>F5</kbd></p></div>';
      E.side.querySelector('.os-btn').onclick = runActive;
    }
    function renderExt() {
      E.side.innerHTML = sideHead('Extensões') + '<div class="vsc-search"><input type="search" placeholder="Pesquisar extensões no Marketplace" spellcheck="false" aria-label="Pesquisar extensões"></div><div class="vsc-exts"></div>';
      const inp = E.side.querySelector('input'), box = E.side.querySelector('.vsc-exts');
      inp.value = extQ;
      const draw = () => {
        extQ = inp.value;
        const qq = extQ.toLowerCase();
        const list = EXTS.filter((x) => !qq || (x.name + ' ' + x.desc).toLowerCase().includes(qq));
        box.innerHTML = '';
        for (const sec of [['Instaladas', list.filter((x) => VSC.exts[x.id])], ['Recomendadas', list.filter((x) => !VSC.exts[x.id])]]) {
          if (!sec[1].length) continue;
          box.appendChild(h('div', 'vsc-sec', `<b>${sec[0]}</b><span>${sec[1].length}</span>`));
          for (const x of sec[1]) {
            const on = !!VSC.exts[x.id], busy = installing === x.id;
            const r = h('div', 'vsc-ext', `<i style="background:${x.color}">${esc(x.tag)}</i><div><b>${esc(x.name)}</b><p>${esc(x.desc)}</p>` +
              `<small>${esc(x.pub)}</small></div><button type="button" class="os-btn${on ? '' : ' is-primary'}"${busy ? ' disabled' : ''}>${busy ? (on ? 'Desinstalando…' : 'Instalando…') : on ? 'Desinstalar' : 'Instalar'}</button>`);
            r.querySelector('button').onclick = () => {
              if (installing) return;
              installing = x.id; draw();
              setTimeout(() => {
                installing = null;
                if (VSC.exts[x.id]) delete VSC.exts[x.id]; else VSC.exts[x.id] = 1;
                saveVSC();
                const now = !!VSC.exts[x.id];
                out(`[Extensões] ${x.name} ${now ? 'instalada' : 'desinstalada'}`);
                toast(`${x.name} ${now ? 'instalada' : 'desinstalada'}`, now ? 'ok' : '');
                renderSide(); renderTabs(); renderStatus();
              }, 900);
            };
            box.appendChild(r);
          }
        }
        if (!box.childElementCount) box.innerHTML = '<p class="vsc__empty">Nenhuma extensão encontrada.</p>';
      };
      inp.oninput = draw;
      draw();
    }
    function renderWelcome() {
      const recent = OS.recent.filter((p) => FS.isFile(p)).slice(0, 5);
      E.welcome.innerHTML = '<div class="vsc-welcome"><h2>VS Code</h2><p>Edição evoluída · Lab ADS</p><div class="vsc-welcome__cols"><div><h3>Iniciar</h3>' +
        '<button type="button" data-w="new">＋ Novo Arquivo…</button><button type="button" data-w="open">📄 Abrir Arquivo… <kbd>Ctrl+P</kbd></button>' +
        '<button type="button" data-w="term">&gt;_ Abrir Terminal</button><button type="button" data-w="ext">⊞ Explorar Extensões</button></div>' +
        `<div><h3>Recentes</h3>${recent.map((p) => `<button type="button" data-p="${esc(p)}">${fileIcon(p)} ${esc(FS.base(p))} <small>${esc(FS.dir(relp(p)))}</small></button>`).join('') || '<p class="vsc__empty">Nada ainda.</p>'}</div></div></div>`;
      E.welcome.onclick = (ev) => {
        const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.p) openTab(b.dataset.p);
        else if (b.dataset.w === 'new') startCreate(ROOT, false);
        else if (b.dataset.w === 'open') palette('');
        else if (b.dataset.w === 'term') togglePanel(true, 'terminal');
        else { VSC.view = 'ext'; VSC.side = true; renderSide(); }
      };
    }

    /* painel de baixo */
    function togglePanel(on, tab) {
      VSC.panel = on === undefined ? !VSC.panel : on;
      if (tab) VSC.ptab = tab;
      saveVSC();
      renderPanel();
      if (VSC.panel && VSC.ptab === 'terminal') setTimeout(() => term.focus(), 0);
    }
    function renderPanel() {
      E.panel.hidden = !VSC.panel; E.sash.hidden = !VSC.panel;
      E.panel.style.height = VSC.ph + 'px';
      root.querySelectorAll('[data-ptab]').forEach((b) => b.classList.toggle('is-on', b.closest('.vsc__ptabs') && b.dataset.ptab === VSC.ptab));
      E.problems.hidden = VSC.ptab !== 'problems'; E.output.hidden = VSC.ptab !== 'output'; E.term.hidden = VSC.ptab !== 'terminal';
    }
    E.sash.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      const sy = ev.clientY, h0 = VSC.ph, max = E.ed.getBoundingClientRect().height - 90;
      const move = (e) => { VSC.ph = Math.round(clamp(h0 - (e.clientY - sy), 80, Math.max(90, max))); E.panel.style.height = VSC.ph + 'px'; };
      const up = () => { E.sash.removeEventListener('pointermove', move); E.sash.removeEventListener('pointerup', up); saveVSC(); };
      E.sash.setPointerCapture(ev.pointerId);
      E.sash.addEventListener('pointermove', move);
      E.sash.addEventListener('pointerup', up);
    });

    /* executar */
    function runActive() {
      const p = VSC.active;
      if (!p) { toast('Abra um arquivo para executar.'); return; }
      const e = langOf(p);
      if (e === 'js') {
        if (dirty(p)) save(p);
        togglePanel(true, 'terminal');
        term.run('node ' + (relp(p).includes(' ') ? `"${relp(p)}"` : relp(p)));
        out('Executado: ' + relp(p));
        return;
      }
      if (e === 'html' || e === 'css') {
        if (!VSC.exts.preview) {
          toast('Instale "Visualização ao Vivo" para ver o HTML no navegador.');
          VSC.view = 'ext'; VSC.side = true; extQ = 'visualização'; renderSide();
          return;
        }
        if (dirty(p)) save(p);
        const page = e === 'html' && p.startsWith(ROOT + '/') ? p.slice(ROOT.length + 1) : 'index.html';
        openApp('browser', 'http://localhost:5500/' + page);
        out('Visualização ao Vivo: http://localhost:5500/' + page);
        return;
      }
      if (e === 'json' || e === 'md') { toast(`Não há depurador para ${LANG[e]}. Abra um .js ou .html.`); return; }
      toast('Nenhum depurador para este tipo de arquivo.');
    }
    function format() {
      const p = VSC.active; if (!p) return;
      if (!VSC.exts.format) { toast('Instale "Formatador Serra" para formatar documentos.'); VSC.view = 'ext'; VSC.side = true; renderSide(); return; }
      const f = formatCode(E.ta.value, langOf(p));
      if (f == null) { toast(langOf(p) === 'json' ? 'JSON inválido: corrija antes de formatar.' : 'Não há formatador para este tipo de arquivo.', 'err'); return; }
      if (f !== E.ta.value) replaceAll(f, true);
      out('Documento formatado: ' + relp(p));
    }
    function toggleComment() {
      const lang = langOf(VSC.active); if (lang !== 'js' && lang !== 'css') return;
      const v = E.ta.value, s = E.ta.selectionStart, e = E.ta.selectionEnd;
      const a = v.lastIndexOf('\n', s - 1) + 1, bEnd = v.indexOf('\n', e - (e > s && v[e - 1] === '\n' ? 1 : 0)), b = bEnd < 0 ? v.length : bEnd;
      const lines = v.slice(a, b).split('\n');
      let next;
      if (lang === 'js') {
        const all = lines.every((l) => !l.trim() || /^\s*\/\//.test(l));
        next = lines.map((l) => (!l.trim() ? l : all ? l.replace(/^(\s*)\/\/ ?/, '$1') : l.replace(/^(\s*)/, '$1// '))).join('\n');
      } else {
        const t = lines.join('\n'), m = /^(\s*)\/\*\s?([\s\S]*?)\s?\*\/\s*$/.exec(t);
        next = m ? m[1] + m[2] : `/* ${t.trim()} */`;
      }
      E.ta.setSelectionRange(a, b);
      insertText(next);
      E.ta.setSelectionRange(a, a + next.length);
    }
    function indentSel(out) {
      const v = E.ta.value, s = E.ta.selectionStart, e = E.ta.selectionEnd;
      const a = v.lastIndexOf('\n', s - 1) + 1, bEnd = v.indexOf('\n', e - (e > s && v[e - 1] === '\n' ? 1 : 0)), b = bEnd < 0 ? v.length : bEnd;
      const next = v.slice(a, b).split('\n').map((l) => (out ? l.replace(/^ {1,2}/, '') : '  ' + l)).join('\n');
      E.ta.setSelectionRange(a, b);
      insertText(next);
      E.ta.setSelectionRange(a, a + next.length);
    }

    /* paleta de comandos / ir para arquivo */
    const COMMANDS = () => [
      ['Arquivo: Novo Arquivo…', '', () => startCreate(VSC.active ? FS.dir(VSC.active) : ROOT, false)],
      ['Arquivo: Salvar', 'Ctrl+S', () => save()], ['Arquivo: Salvar Tudo', '', saveAll],
      ['Exibir: Fechar Editor', '', () => VSC.active && closeTab(VSC.active)],
      ['Exibir: Alternar Barra Lateral', 'Ctrl+B', () => { VSC.side = !VSC.side; saveVSC(); renderSide(); }],
      ['Exibir: Alternar Terminal', 'Ctrl+`', () => togglePanel(undefined, 'terminal')],
      ['Exibir: Mostrar Explorador', 'Ctrl+Shift+E', () => showView('explorer')], ['Exibir: Mostrar Pesquisa', 'Ctrl+Shift+F', () => showView('search')],
      ['Exibir: Mostrar Controle do Código-Fonte', '', () => showView('scm')], ['Exibir: Mostrar Extensões', 'Ctrl+Shift+X', () => showView('ext')],
      ['Executar: Iniciar sem Depuração', 'F5', runActive], ['Formatar Documento', 'Shift+Alt+F', format],
      ['Alternar Comentário de Linha', 'Ctrl+/', toggleComment], ['Terminal: Limpar', '', () => term.clear()],
      ['Git: Confirmar…', '', () => showView('scm')],
      ['Preferências: Tema de Cor', '', () => { if (!VSC.exts.theme) { toast('Instale "Tema Serra Dourada" em Extensões.'); showView('ext'); } else toast('Tema Serra Dourada ativo.'); }],
    ];
    function palette(mode) {
      palMode = mode; palSel = 0;
      E.pal.hidden = false;
      E.palIn.value = mode;
      E.palIn.placeholder = mode === '>' ? 'Digite o nome de um comando' : 'Pesquisar arquivos pelo nome (comece com > para comandos)';
      drawPalette();
      setTimeout(() => E.palIn.focus(), 0);
    }
    function paletteItems() {
      const v = E.palIn.value;
      if (v.startsWith('>')) {
        const qq = v.slice(1).trim().toLowerCase();
        return COMMANDS().filter((c) => c[0].toLowerCase().includes(qq)).map((c) => ({ label: c[0], key: c[1], run: c[2] }));
      }
      const qq = v.trim().toLowerCase();
      return Object.keys(FS.under(ROOT)).filter((p) => !qq || relp(p).toLowerCase().includes(qq)).slice(0, 30)
        .map((p) => ({ label: FS.base(p), sub: FS.dir(relp(p)), icon: fileIcon(p), run: () => openTab(p) }));
    }
    function drawPalette() {
      const items = paletteItems();
      palSel = clamp(palSel, 0, Math.max(0, items.length - 1));
      E.palList.innerHTML = '';
      items.forEach((it, i) => {
        const b = h('button', 'vsc-pitem' + (i === palSel ? ' is-sel' : ''), `${it.icon || ''}<span>${esc(it.label)}</span>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}${it.key ? `<kbd>${esc(it.key)}</kbd>` : ''}`);
        b.type = 'button';
        b.setAttribute('role', 'option');
        b.onmousedown = (ev) => ev.preventDefault();
        b.onclick = () => { closePalette(); it.run(); };
        E.palList.appendChild(b);
      });
      if (!items.length) E.palList.innerHTML = '<p class="vsc__empty">Nenhum resultado.</p>';
      const sel = E.palList.querySelector('.is-sel'); if (sel) sel.scrollIntoView({ block: 'nearest' });
    }
    function closePalette() { E.pal.hidden = true; if (VSC.active && !coarse()) E.ta.focus({ preventScroll: true }); }
    E.palIn.addEventListener('input', () => { palSel = 0; drawPalette(); });
    E.palIn.addEventListener('keydown', (ev) => {
      const items = paletteItems();
      if (ev.key === 'ArrowDown') { palSel = (palSel + 1) % Math.max(1, items.length); drawPalette(); ev.preventDefault(); }
      else if (ev.key === 'ArrowUp') { palSel = (palSel - 1 + items.length) % Math.max(1, items.length); drawPalette(); ev.preventDefault(); }
      else if (ev.key === 'Enter') { ev.preventDefault(); const it = items[palSel]; closePalette(); if (it) it.run(); }
    });
    E.palIn.addEventListener('blur', () => setTimeout(() => { if (!E.pal.contains(document.activeElement)) E.pal.hidden = true; }, 150));
    function showView(v) { VSC.view = v; VSC.side = true; saveVSC(); renderSide(); }

    /* menus da barra de título */
    const MENUS = {
      Arquivo: () => [{ label: 'Novo Arquivo…', act: () => startCreate(ROOT, false) }, { label: 'Abrir Arquivo…', key: 'Ctrl+P', act: () => palette('') }, '-',
        { label: 'Salvar', key: 'Ctrl+S', act: () => save(), disabled: !VSC.active || !dirty(VSC.active) }, { label: 'Salvar Tudo', act: saveAll }, '-',
        { label: 'Fechar Editor', act: () => VSC.active && closeTab(VSC.active), disabled: !VSC.active }, { label: 'Fechar Janela', key: 'Alt+F4', act: () => closeWin(w) }],
      Editar: () => [{ label: 'Desfazer', key: 'Ctrl+Z', act: () => { E.ta.focus(); document.execCommand('undo'); } }, { label: 'Refazer', key: 'Ctrl+Y', act: () => { E.ta.focus(); document.execCommand('redo'); } }, '-',
        { label: 'Localizar nos Arquivos', key: 'Ctrl+Shift+F', act: () => showView('search') }, { label: 'Alternar Comentário de Linha', key: 'Ctrl+/', act: toggleComment },
        { label: 'Formatar Documento', key: 'Shift+Alt+F', act: format }],
      'Seleção': () => [{ label: 'Selecionar Tudo', key: 'Ctrl+A', act: () => { E.ta.focus(); E.ta.select(); cursorLine(); } },
        { label: 'Ir para a Linha…', act: () => { const n = Number(window.prompt('Ir para a linha:', '1')); if (n) gotoLine(n, 1); } }],
      Ver: () => [{ label: 'Paleta de Comandos…', key: 'Ctrl+Shift+P', act: () => palette('>') }, '-',
        { label: 'Explorador', act: () => showView('explorer') }, { label: 'Pesquisar', act: () => showView('search') }, { label: 'Controle do Código-Fonte', act: () => showView('scm') },
        { label: 'Executar', act: () => showView('run') }, { label: 'Extensões', act: () => showView('ext') }, '-',
        { label: (VSC.side ? 'Ocultar' : 'Mostrar') + ' Barra Lateral', key: 'Ctrl+B', act: () => { VSC.side = !VSC.side; saveVSC(); renderSide(); } },
        { label: (VSC.panel ? 'Ocultar' : 'Mostrar') + ' Painel', key: 'Ctrl+J', act: () => togglePanel() }],
      Executar: () => [{ label: 'Iniciar Depuração', key: 'F5', act: runActive }, { label: 'Executar sem Depuração', key: 'Ctrl+F5', act: runActive }],
      Terminal: () => [{ label: 'Novo Terminal', key: 'Ctrl+`', act: () => togglePanel(true, 'terminal') }, { label: 'Executar Arquivo Ativo', act: runActive },
        { label: 'Limpar Terminal', act: () => { togglePanel(true, 'terminal'); term.clear(); } }],
      Ajuda: () => [{ label: 'Boas-vindas', act: () => { stashCursor(); VSC.active = null; renderTabs(); loadEditor(); setTitle(); } },
        { label: 'Atalhos do Teclado', act: () => dialog(w, { title: 'Atalhos', msg: 'F5 executa · Ctrl+S salva · Ctrl+P abre arquivo · Ctrl+Shift+P comandos · Ctrl+` terminal · Ctrl+B barra lateral · Ctrl+/ comenta · Shift+Alt+F formata', buttons: [{ label: 'OK', primary: true }] }) },
        { label: 'Sobre', act: () => dialog(w, { title: 'Sobre o VS Code', msg: 'Versão do laboratório · Serra Dourada OS. Editor, terminal, Git e extensões simulados para as aulas de ADS.', buttons: [{ label: 'OK', primary: true }] }) }],
    };
    const menubar = w.slot.querySelector('.vsc__menus');
    const openMenu = (b) => {
      menubar.querySelectorAll('.is-open').forEach((x) => x.classList.remove('is-open'));
      b.classList.add('is-open');
      const r = b.getBoundingClientRect();
      showMenu(r.left, r.bottom + 2, MENUS[b.dataset.menu](), b);
    };
    menubar.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-menu]'); if (!b) return;
      if (OS.ctxOwner === b) hideMenu(); else openMenu(b);
    });
    menubar.addEventListener('pointerover', (ev) => {
      const b = ev.target.closest('[data-menu]');
      if (b && OS.ctxOwner && OS.ctxOwner !== b && menubar.contains(OS.ctxOwner)) openMenu(b);
    });
    w.slot.querySelector('.vsc__cc').onclick = () => palette('');

    /* eventos */
    E.act.addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.view) {
        if (VSC.side && VSC.view === b.dataset.view) VSC.side = false; else { VSC.side = true; VSC.view = b.dataset.view; }
        saveVSC(); renderSide();
      } else if (b.dataset.act === 'settings') {
        const r = b.getBoundingClientRect();
        showMenu(r.right + 4, r.top - 60, [{ label: 'Paleta de Comandos…', act: () => palette('>') }, { label: 'Extensões', act: () => showView('ext') },
          { label: 'Tema de Cor', act: COMMANDS().find((c) => c[0].startsWith('Preferências'))[2] }]);
      } else toast('Conectado como aluno@serradourada.edu.br');
    });
    root.querySelector('.vsc__edacts').addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.cmd === 'run') runActive();
      else if (b.dataset.cmd === 'format') format();
      else {
        const r = b.getBoundingClientRect();
        showMenu(r.left - 160, r.bottom + 2, [{ label: 'Fechar Todos', act: () => { for (const p of [...VSC.tabs]) closeTab(p); } },
          { label: 'Fechar Salvos', act: () => { for (const p of [...VSC.tabs]) if (!dirty(p)) closeTab(p, true); } }, '-',
          { label: 'Revelar no Explorador', act: () => VSC.active && openApp('explorer', FS.dir(VSC.active)), disabled: !VSC.active }]);
      }
    });
    root.querySelector('.vsc__ptabs').addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.ptab) togglePanel(true, b.dataset.ptab);
      else if (b.dataset.pact === 'close') togglePanel(false);
      else if (VSC.ptab === 'terminal') term.clear(); else if (VSC.ptab === 'output') E.output.textContent = '';
    });
    root.querySelector('.vsc__status').addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.view) showView(b.dataset.view); else if (b.dataset.ptab) togglePanel(true, b.dataset.ptab);
    });
    E.ta.addEventListener('input', onEdit);
    E.ta.addEventListener('scroll', syncScroll);
    for (const t of ['click', 'keyup', 'select', 'focus']) E.ta.addEventListener(t, cursorLine);
    E.ta.addEventListener('keydown', (ev) => {
      const mod = ev.ctrlKey || ev.metaKey;
      if (ev.key === 'Tab' && !mod && !ev.altKey) {
        ev.preventDefault();
        const v = E.ta.value, s = E.ta.selectionStart, e = E.ta.selectionEnd;
        if (ev.shiftKey || v.slice(s, e).includes('\n')) indentSel(ev.shiftKey); else insertText('  ');
      } else if (ev.key === 'Enter' && !mod && !ev.altKey) {
        ev.preventDefault();
        const v = E.ta.value, s = E.ta.selectionStart;
        const ls = v.lastIndexOf('\n', s - 1) + 1, ind = /^[ \t]*/.exec(v.slice(ls, s))[0];
        const before = v[s - 1], after = v[s];
        const open = before === '{' || before === '[' || before === '(';
        if (open && (after === '}' || after === ']' || after === ')')) { insertText('\n' + ind + '  \n' + ind); const p = E.ta.selectionStart - ind.length - 1; E.ta.setSelectionRange(p, p); }
        else insertText('\n' + ind + (open ? '  ' : ''));
      } else if ((ev.key === '}' || ev.key === ']') && !mod) {
        const v = E.ta.value, s = E.ta.selectionStart, ls = v.lastIndexOf('\n', s - 1) + 1;
        if (s === E.ta.selectionEnd && /^ {2,}$/.test(v.slice(ls, s))) { ev.preventDefault(); E.ta.setSelectionRange(s - 2, s); insertText(ev.key); }
      }
    });
    root.addEventListener('keydown', (ev) => {
      const mod = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase();
      let hit = true;
      if (mod && k === 's') { if (ev.shiftKey) saveAll(); else save(); }
      else if (mod && ev.shiftKey && k === 'p') palette('>');
      else if (mod && !ev.shiftKey && k === 'p') palette('');
      else if (mod && ev.shiftKey && k === 'f') showView('search');
      else if (mod && ev.shiftKey && k === 'e') showView('explorer');
      else if (mod && ev.shiftKey && k === 'x') showView('ext');
      else if (mod && (ev.code === 'Backquote' || k === "'" || k === 'j')) togglePanel(undefined, k === 'j' ? undefined : 'terminal');
      else if (mod && k === 'b') { VSC.side = !VSC.side; saveVSC(); renderSide(); }
      else if (mod && (k === '/' || ev.code === 'Slash' || ev.code === 'IntlRo') && ev.target === E.ta) toggleComment();
      else if (ev.key === 'F5') runActive();
      else if (ev.shiftKey && ev.altKey && ev.code === 'KeyF') format();
      else hit = false;
      if (hit) ev.preventDefault();
    });

    if (arg) openTab(arg); else { renderTabs(); loadEditor(); renderSide(); setTitle(); }
    renderPanel(); checkProblems(); renderStatus();
    out('VS Code iniciado · pasta ' + ROOT);
    const onFs = () => {
      for (const p of [...VSC.tabs]) if (!FS.isFile(p) && !VSC_BUF.has(p)) closeTab(p, true);
      renderSide(); renderStatus();
    };
    listeners.add(onFs);

    return {
      open(p) { if (typeof p === 'string') openTab(p); },
      focus() { if (VSC.active && !coarse()) E.ta.focus({ preventScroll: true }); },
      escape() {
        if (!E.pal.hidden) { closePalette(); return true; }
        if (creating) { creating = null; renderSide(); return true; }
        return false;
      },
      beforeClose() {
        const d = VSC.tabs.filter(dirty);
        if (!d.length) return true;
        dialog(w, { title: 'VS Code', msg: `Você tem ${d.length} arquivo(s) sem salvar. Salvar antes de fechar?`, buttons: [
          { label: 'Salvar Tudo', primary: true, act: () => { saveAll(); closeWin(w, true); } },
          { label: 'Não Salvar', act: () => { d.forEach((p) => VSC_BUF.delete(p)); closeWin(w, true); } },
          { label: 'Cancelar' }] });
        return false;
      },
      destroy() { stashCursor(); saveVSC(); listeners.delete(onFs); },
    };
  }

  /* =================================================================== */
  /* App: Terminal                                                       */
  /* =================================================================== */
  function mountTerminal(body, w, arg) {
    body.classList.add('os-termapp');
    const tabs = h('div', 'os-termapp__tabs', `<span class="is-on">${ICON.term} Windows PowerShell</span>`);
    body.appendChild(tabs);
    const t = createTerminal(body, { cwd: typeof arg === 'string' && FS.isDir(arg) ? arg : '', open: openApp, openFile, exit: () => closeWin(w, true) });
    return {
      focus: () => t.focus(),
      open(p) { if (typeof p === 'string' && FS.isDir(p)) { t.cwd = p; t.prompt(); } t.focus(); },
    };
  }

  /* =================================================================== */
  /* App: Explorador de Arquivos                                         */
  /* =================================================================== */
  function mountExplorer(body, w, arg) {
    let cwd = typeof arg === 'string' && FS.isDir(arg) ? arg : '', back = [], fwd = [], sel = null, renaming = null;
    body.classList.add('fx');
    body.innerHTML = '<div class="fx__bar"><button type="button" data-n="back" title="Voltar">←</button><button type="button" data-n="fwd" title="Avançar">→</button>' +
      '<button type="button" data-n="up" title="Subir um nível">↑</button><div class="fx__addr"></div>' +
      `<label class="fx__find">${ICON.search}<input type="search" placeholder="Pesquisar" aria-label="Pesquisar nesta pasta"></label></div>` +
      '<div class="fx__cmd"><button type="button" data-c="new">＋ Novo</button><button type="button" data-c="del" title="Excluir">🗑 Excluir</button>' +
      '<button type="button" data-c="ren" title="Renomear">✎ Renomear</button><button type="button" data-c="term">&gt;_ Abrir no Terminal</button></div>' +
      '<div class="fx__main"><nav class="fx__nav"></nav><div class="fx__list" tabindex="0" role="grid"></div></div><footer class="fx__st"></footer>';
    const q = (s) => body.querySelector(s);
    const addr = q('.fx__addr'), list = q('.fx__list'), nav = q('.fx__nav'), st = q('.fx__st'), find = q('.fx__find input');
    const PLACES = [['', 'Este Computador', 'pc'], [DESKTOP, DESKTOP, 'folder'], ['Documentos', 'Documentos', 'folder'], ['Downloads', 'Downloads', 'folder'], [ROOT, ROOT, 'folder']];
    const go = (p, push = true) => { if (!FS.isDir(p)) return; if (push && p !== cwd) { back.push(cwd); fwd = []; } cwd = p; sel = null; find.value = ''; draw(); };
    const open = (it) => (it.dir ? go(it.path) : openFile(it.path));
    const typeName = (it) => (it.dir ? 'Pasta de arquivos' : ({ js: 'Arquivo JavaScript', html: 'Documento HTML', css: 'Folha de estilo CSS', md: 'Arquivo Markdown', json: 'Arquivo JSON', txt: 'Documento de Texto' }[FS.ext(it.name)] || 'Arquivo'));
    const kb = (n) => (n < 1024 ? n + ' bytes' : (n / 1024).toFixed(1).replace('.', ',') + ' KB');
    function draw() {
      w.setTitle((cwd ? FS.base(cwd) : 'Este Computador') + ' - Explorador de Arquivos');
      addr.innerHTML = `${ICON.pc}<button type="button" data-p="">Este Computador</button>` +
        (cwd ? cwd.split('/').map((s, i, a) => `<i>›</i><button type="button" data-p="${esc(a.slice(0, i + 1).join('/'))}">${esc(s)}</button>`).join('') : '');
      nav.innerHTML = PLACES.map(([p, l, ic]) => `<button type="button" data-p="${esc(p)}" class="${p === cwd ? 'is-on' : ''}">${ICON[ic]}<span>${esc(l)}</span></button>`).join('') +
        `<button type="button" data-trash="1">${ICON.trash}<span>Lixeira</span></button>`;
      const qq = find.value.trim().toLowerCase();
      const items = qq ? Object.keys(FS.files).filter((f) => (!cwd || f.startsWith(cwd + '/')) && FS.base(f).toLowerCase().includes(qq)).map((f) => ({ name: FS.base(f), path: f, dir: false }))
        : FS.list(cwd);
      list.innerHTML = '<div class="fx__row fx__row--head"><span>Nome</span><span>Tipo</span><span>Tamanho</span></div>';
      for (const it of items) {
        const r = h('div', 'fx__row' + (sel === it.path ? ' is-sel' : ''));
        r.setAttribute('role', 'row');
        r.tabIndex = -1;
        r.innerHTML = `<span class="fx__name">${it.dir ? ICON.folder : fileIcon(it.name)}${renaming === it.path ? `<input type="text" value="${esc(it.name)}" aria-label="Novo nome">` : `<b>${esc(it.name)}</b>`}</span>` +
          `<span>${typeName(it)}</span><span>${it.dir ? '' : kb(FS.size(it.path))}</span>`;
        r.onclick = () => { sel = it.path; list.querySelectorAll('.is-sel').forEach((x) => x.classList.remove('is-sel')); r.classList.add('is-sel'); status(items.length); if (coarse()) open(it); };
        r.ondblclick = () => open(it);
        r.oncontextmenu = (ev) => {
          ev.preventDefault(); ev.stopPropagation(); r.onclick();
          showMenu(ev.clientX, ev.clientY, [{ label: 'Abrir', act: () => open(it) },
            ...(it.dir ? [{ label: 'Abrir no Terminal', act: () => openApp('terminal', it.path) }] : [{ label: 'Abrir com VS Code', act: () => openApp('vscode', it.path) }, { label: 'Abrir com Bloco de Notas', act: () => openApp('notes', it.path) }]),
            '-', { label: 'Renomear', act: () => { renaming = it.path; draw(); } }, { label: 'Excluir', act: () => del(it.path) }]);
        };
        list.appendChild(r);
        const inp = r.querySelector('input');
        if (inp) {
          setTimeout(() => { inp.focus(); inp.setSelectionRange(0, it.dir ? it.name.length : it.name.replace(/\.[^.]+$/, '').length); }, 0);
          const done = (ok) => {
            if (renaming !== it.path) return;
            renaming = null;
            const nm = inp.value.trim();
            if (ok && nm && nm !== it.name && !/[\\/]/.test(nm)) { const to = (FS.dir(it.path) ? FS.dir(it.path) + '/' : '') + nm; if (!FS.rename(it.path, to)) toast('Já existe um item com esse nome.', 'err'); else sel = to; }
            draw();
          };
          inp.onkeydown = (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); done(true); } };
          inp.onblur = () => done(true);
        }
      }
      if (!items.length) list.insertAdjacentHTML('beforeend', `<p class="fx__empty">${qq ? 'Nenhum item corresponde à pesquisa.' : 'Esta pasta está vazia.'}</p>`);
      q('[data-n="back"]').disabled = !back.length; q('[data-n="fwd"]').disabled = !fwd.length; q('[data-n="up"]').disabled = !cwd;
      status(items.length);
    }
    function status(n) { st.textContent = `${n} ${n === 1 ? 'item' : 'itens'}${sel ? ' · 1 item selecionado' : ''}`; q('[data-c="del"]').disabled = !sel; q('[data-c="ren"]').disabled = !sel; }
    function del(p) { if (FS.remove(p)) { toast(`"${FS.base(p)}" foi para a Lixeira`); sel = null; } }
    function newItem(isDir) {
      const baseName = isDir ? 'Nova pasta' : 'Novo documento';
      let i = 1, p;
      do { p = (cwd ? cwd + '/' : '') + baseName + (i > 1 ? ` (${i})` : '') + (isDir ? '' : '.txt'); i++; } while (FS.isFile(p) || FS.isDir(p));
      if (isDir) FS.mkdir(p); else FS.write(p, '');
      sel = p; renaming = p; draw();
    }
    body.addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.p !== undefined) go(b.dataset.p);
      else if (b.dataset.trash) openApp('trash');
      else if (b.dataset.n === 'back' && back.length) { fwd.push(cwd); go(back.pop(), false); }
      else if (b.dataset.n === 'fwd' && fwd.length) { back.push(cwd); go(fwd.pop(), false); }
      else if (b.dataset.n === 'up' && cwd) go(FS.dir(cwd));
      else if (b.dataset.c === 'new') { const r = b.getBoundingClientRect(); showMenu(r.left, r.bottom + 2, [{ label: 'Pasta', act: () => newItem(true) }, { label: 'Documento de Texto', act: () => newItem(false) }]); }
      else if (b.dataset.c === 'del' && sel) del(sel);
      else if (b.dataset.c === 'ren' && sel) { renaming = sel; draw(); }
      else if (b.dataset.c === 'term') openApp('terminal', cwd);
    });
    list.addEventListener('contextmenu', (ev) => {
      if (ev.target.closest('.fx__row')) return;
      ev.preventDefault();
      showMenu(ev.clientX, ev.clientY, [{ label: 'Nova pasta', act: () => newItem(true) }, { label: 'Novo documento de texto', act: () => newItem(false) }, '-',
        { label: 'Abrir no Terminal', act: () => openApp('terminal', cwd) }, { label: 'Atualizar', act: draw }]);
    });
    list.addEventListener('keydown', (ev) => {
      if (ev.target.tagName === 'INPUT') return;
      if (ev.key === 'Delete' && sel) del(sel);
      else if (ev.key === 'F2' && sel) { renaming = sel; draw(); }
      else if (ev.key === 'Backspace' && cwd) go(FS.dir(cwd));
    });
    find.addEventListener('input', draw);
    const onFs = () => { if (!FS.isDir(cwd)) cwd = ''; if (!renaming) draw(); };
    listeners.add(onFs);
    draw();
    return { open(p) { if (typeof p === 'string') go(p); }, destroy() { listeners.delete(onFs); }, escape() { if (renaming) { renaming = null; draw(); return true; } return false; } };
  }

  /* =================================================================== */
  /* App: Bloco de Notas                                                 */
  /* =================================================================== */
  function mountNotes(body, w, arg) {
    let path = typeof arg === 'string' ? arg : 'Documentos/notas.txt', wrap = true, size = 14;
    body.classList.add('np');
    body.innerHTML = '<div class="np__menu"><button type="button" data-m="file">Arquivo</button><button type="button" data-m="edit">Editar</button><button type="button" data-m="view">Exibir</button></div>' +
      '<textarea class="np__ta" spellcheck="false" aria-label="Texto"></textarea><footer class="np__st"><span class="np__pos"></span><span class="np__zoom">100%</span><span>Windows (CRLF)</span><span>UTF-8</span><span class="np__saved"></span></footer>';
    const ta = body.querySelector('.np__ta'), pos = body.querySelector('.np__pos'), saved = body.querySelector('.np__saved'), zoom = body.querySelector('.np__zoom');
    const name = () => FS.base(path);
    const load = () => { ta.value = FS.read(path) || ''; w.setTitle(name() + ' - Bloco de Notas'); saved.textContent = 'Salvo'; caretPos(); };
    const persist = debounce(() => { FS.write(path, ta.value); saved.textContent = 'Salvo'; w.setTitle(name() + ' - Bloco de Notas'); }, 500);
    const caretPos = () => { const b = ta.value.slice(0, ta.selectionStart); pos.textContent = `Ln ${b.split('\n').length}, Col ${b.length - b.lastIndexOf('\n')} · ${ta.value.length} caracteres`; };
    const apply = () => { ta.style.whiteSpace = wrap ? 'pre-wrap' : 'pre'; ta.style.fontSize = size + 'px'; zoom.textContent = Math.round(size / 14 * 100) + '%'; };
    ta.addEventListener('input', () => { saved.textContent = 'Salvando…'; w.setTitle('*' + name() + ' - Bloco de Notas'); persist(); caretPos(); });
    for (const t of ['click', 'keyup']) ta.addEventListener(t, caretPos);
    ta.addEventListener('keydown', (ev) => {
      const mod = ev.ctrlKey || ev.metaKey;
      if (mod && ev.key.toLowerCase() === 's') { ev.preventDefault(); FS.write(path, ta.value); saved.textContent = 'Salvo'; w.setTitle(name() + ' - Bloco de Notas'); }
      else if (mod && (ev.key === '=' || ev.key === '+')) { ev.preventDefault(); size = Math.min(30, size + 2); apply(); }
      else if (mod && ev.key === '-') { ev.preventDefault(); size = Math.max(10, size - 2); apply(); }
    });
    const open = (p) => { FS.write(path, ta.value); path = p; if (!FS.isFile(p)) FS.write(p, ''); addRecent(p); load(); };
    body.querySelector('.np__menu').addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      const r = b.getBoundingClientRect();
      const txts = Object.keys(FS.files).filter((f) => FS.ext(f) === 'txt' && f !== path).slice(0, 8);
      const items = b.dataset.m === 'file' ? [
        { label: 'Novo', key: 'Ctrl+N', act: () => { let i = 1, p; do { p = `Documentos/Sem título${i > 1 ? ' ' + i : ''}.txt`; i++; } while (FS.isFile(p)); open(p); } },
        ...txts.map((f) => ({ label: 'Abrir ' + FS.base(f), act: () => open(f) })), '-',
        { label: 'Salvar', key: 'Ctrl+S', act: () => { FS.write(path, ta.value); saved.textContent = 'Salvo'; } },
        { label: 'Sair', act: () => closeWin(w) }]
        : b.dataset.m === 'edit' ? [{ label: 'Desfazer', key: 'Ctrl+Z', act: () => { ta.focus(); document.execCommand('undo'); } }, '-',
          { label: 'Selecionar tudo', key: 'Ctrl+A', act: () => { ta.focus(); ta.select(); } },
          { label: 'Data/hora', key: 'F5', act: () => { ta.focus(); ta.setRangeText(new Date().toLocaleString('pt-BR'), ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); } }]
          : [{ label: 'Aumentar zoom', key: 'Ctrl++', act: () => { size = Math.min(30, size + 2); apply(); } }, { label: 'Diminuir zoom', key: 'Ctrl+-', act: () => { size = Math.max(10, size - 2); apply(); } },
            { label: (wrap ? '✓ ' : '') + 'Quebra automática de linha', act: () => { wrap = !wrap; apply(); } }];
      showMenu(r.left, r.bottom + 2, items, b);
    });
    load(); apply(); addRecent(path);
    return { focus: () => { if (!coarse()) ta.focus({ preventScroll: true }); }, open(p) { if (typeof p === 'string' && p !== path) open(p); }, destroy() { FS.write(path, ta.value); } };
  }

  /* =================================================================== */
  /* App: Navegador                                                      */
  /* =================================================================== */
  function mountBrowser(body, w, arg) {
    let hist = [], hi = -1;
    body.classList.add('web');
    body.innerHTML = '<div class="web__bar"><button type="button" data-b="back" title="Voltar">←</button><button type="button" data-b="fwd" title="Avançar">→</button><button type="button" data-b="reload" title="Recarregar">⟳</button>' +
      '<form class="web__addr"><span class="web__lock">🔒</span><input type="text" spellcheck="false" autocomplete="off" aria-label="Endereço"></form><button type="button" data-b="home" title="Página inicial">⌂</button></div>' +
      '<div class="web__page"></div>';
    const addr = body.querySelector('input'), page = body.querySelector('.web__page'), lock = body.querySelector('.web__lock');
    const HOME = 'serra://nova-guia';
    const norm = (u) => {
      u = String(u || '').trim();
      if (!u) return HOME;
      if (/^serra:\/\//.test(u)) return u;
      if (/^localhost|^127\./.test(u)) u = 'http://' + u;
      if (!/^https?:\/\//.test(u)) u = /\.\w{2,}/.test(u) && !/\s/.test(u) ? 'https://' + u : 'serra://busca?q=' + encodeURIComponent(u);
      return u;
    };
    function nav(u, push = true) {
      u = norm(u);
      if (push) { hist = hist.slice(0, hi + 1); hist.push(u); hi = hist.length - 1; }
      addr.value = u === HOME ? '' : u;
      lock.textContent = /^https:/.test(u) ? '🔒' : /^http:/.test(u) ? 'ⓘ' : '⌂';
      body.querySelector('[data-b="back"]').disabled = hi <= 0;
      body.querySelector('[data-b="fwd"]').disabled = hi >= hist.length - 1;
      render(u);
    }
    function render(u) {
      page.innerHTML = '';
      page.className = 'web__page';
      let m;
      if (u === HOME) {
        w.setTitle('Nova guia - Navegador');
        page.classList.add('web__home');
        page.innerHTML = `<div class="web-home"><div class="web-home__logo">${ICON.web}</div><form class="web-home__q"><input type="search" placeholder="Pesquise ou digite um endereço" aria-label="Pesquisar"></form>` +
          '<div class="web-home__tiles"><button type="button" data-u="https://portal.serradourada.edu.br"><i>SD</i>Portal ADS</button>' +
          '<button type="button" data-u="http://localhost:5500/index.html"><i>5500</i>Meu projeto</button>' +
          '<button type="button" data-u="https://biblioteca.serradourada.edu.br"><i>📚</i>Biblioteca</button>' +
          '<button type="button" data-u="https://developer.mozilla.org"><i>MDN</i>Docs Web</button></div></div>';
        page.querySelector('form').onsubmit = (ev) => { ev.preventDefault(); nav(page.querySelector('input').value); };
      } else if (/^https:\/\/portal\.serradourada\.edu\.br/.test(u)) {
        w.setTitle('Portal ADS · Intranet - Navegador');
        page.innerHTML = '<div class="web-portal"><header><b>Faculdade Serra Dourada</b><span>Portal do Aluno · ADS · Canaã dos Carajás</span></header><div class="web-portal__grid">' +
          '<section><h3>Aula atual</h3><p>Lógica de Programação · Sala 1 (ADS)</p><small>Prof.ª responsável · 19:00–20:40</small></section>' +
          '<section><h3>Próxima aula</h3><p>Banco de Dados · 20:40</p><small>Laboratório 2</small></section>' +
          '<section><h3>Wi-Fi do campus</h3><p>SerraDourada-5G · sinal excelente</p><small>IP 192.168.20.47</small></section>' +
          '<section><h3>Projeto em destaque</h3><p>Venti Experience · mapa interativo</p><small>Turma de ADS</small></section></div>' +
          '<h3>Avisos</h3><ul><li>Prova de Lógica na próxima semana: revisar laços e funções.</li><li>Entrega do Projeto Integrador: enviar pelo Git até sexta.</li><li>Semana acadêmica: inscrições abertas na coordenação.</li></ul>' +
          '<h3>Notas parciais</h3><table><tr><th>Disciplina</th><th>N1</th><th>N2</th><th>Média</th></tr><tr><td>Lógica de Programação</td><td>8,5</td><td>9,0</td><td>8,8</td></tr><tr><td>Banco de Dados</td><td>7,0</td><td>8,0</td><td>7,5</td></tr><tr><td>Engenharia de Software</td><td>9,5</td><td>—</td><td>—</td></tr></table></div>';
      } else if ((m = /^http:\/\/(?:localhost|127\.0\.0\.1):5500\/?(.*)$/.exec(u))) {
        const rel = decodeURIComponent(m[1] || 'index.html').split('?')[0] || 'index.html';
        const p = ROOT + '/' + rel;
        w.setTitle(rel + ' - localhost:5500 - Navegador');
        const src = FS.read(p);
        if (src == null) { page.innerHTML = `<div class="web-err"><h2>Cannot GET /${esc(rel)}</h2><p>O arquivo não existe em ${esc(ROOT)}.</p></div>`; return; }
        const fr = document.createElement('iframe');
        fr.className = 'web__frame';
        fr.setAttribute('sandbox', '');
        fr.setAttribute('referrerpolicy', 'no-referrer');
        fr.title = 'Visualização de ' + rel;
        fr.srcdoc = FS.ext(p) === 'html' ? inlineCss(src, FS.dir(p)) : `<pre style="white-space:pre-wrap;font:13px monospace;padding:12px">${esc(src)}</pre>`;
        page.appendChild(fr);
      } else if (/^serra:\/\/busca/.test(u)) {
        const qq = decodeURIComponent(u.split('q=')[1] || '');
        w.setTitle(qq + ' - Pesquisa');
        page.innerHTML = `<div class="web-err"><h2>Pesquisa: “${esc(qq)}”</h2><p>A rede do laboratório só acessa os sites do campus.</p><p>Experimente <button type="button" class="os-link" data-u="https://portal.serradourada.edu.br">portal.serradourada.edu.br</button> ou <button type="button" class="os-link" data-u="http://localhost:5500/index.html">localhost:5500</button>.</p></div>`;
      } else {
        w.setTitle('Sem conexão - Navegador');
        page.innerHTML = '<div class="web-err"><div class="web-err__ico">⌁</div><h2>Não é possível acessar esse site</h2>' +
          `<p><b>${esc(u.replace(/^https?:\/\//, '').split('/')[0])}</b> está fora da rede do laboratório.</p><p>ERR_INTERNET_DISCONNECTED · use os sites do campus ou o seu projeto em localhost:5500.</p>` +
          '<button type="button" class="os-btn is-primary" data-u="serra://nova-guia">Voltar à página inicial</button></div>';
      }
    }
    function inlineCss(html, dir) {
      const withCss = html.replace(/<link\b[^>]*href=["']([^"']+\.css)["'][^>]*>/gi, (all, href) => {
        const css = FS.read(FS.norm(href, dir));
        return css == null ? '' : `<style>${css.replace(/<\/style/gi, '<\\/style')}</style>`;
      });
      return withCss.replace(/<script\b[\s\S]*?<\/script\s*>/gi, '');
    }
    body.querySelector('.web__addr').onsubmit = (ev) => { ev.preventDefault(); nav(addr.value); addr.blur(); };
    addr.addEventListener('focus', () => addr.select());
    body.addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.u) nav(b.dataset.u);
      else if (b.dataset.b === 'back' && hi > 0) nav(hist[--hi], false);
      else if (b.dataset.b === 'fwd' && hi < hist.length - 1) nav(hist[++hi], false);
      else if (b.dataset.b === 'reload') { page.classList.add('is-reload'); setTimeout(() => render(hist[hi]), 120); }
      else if (b.dataset.b === 'home') nav(HOME);
    });
    const onFs = () => { if (/localhost:5500/.test(hist[hi] || '')) render(hist[hi]); };
    listeners.add(onFs);
    nav(typeof arg === 'string' ? arg : 'https://portal.serradourada.edu.br');
    return { open(u) { if (typeof u === 'string') nav(u); }, destroy() { listeners.delete(onFs); } };
  }

  /* =================================================================== */
  /* App: Lixeira                                                        */
  /* =================================================================== */
  function mountTrash(body) {
    body.classList.add('fx', 'fx--trash');
    const draw = () => {
      body.innerHTML = `<div class="fx__cmd"><button type="button" data-t="empty"${FS.trash.length ? '' : ' disabled'}>🗑 Esvaziar Lixeira</button></div>` +
        '<div class="fx__list"><div class="fx__row fx__row--head"><span>Nome</span><span>Local original</span><span></span></div></div>';
      const list = body.querySelector('.fx__list');
      FS.trash.forEach((t, i) => {
        const r = h('div', 'fx__row', `<span class="fx__name">${t.dir ? ICON.folder : fileIcon(t.path)}<b>${esc(FS.base(t.path))}</b></span><span>${esc(FS.display(FS.dir(t.path)))}</span>` +
          `<span><button type="button" class="os-btn" data-i="${i}">Restaurar</button></span>`);
        list.appendChild(r);
      });
      if (!FS.trash.length) list.insertAdjacentHTML('beforeend', '<p class="fx__empty">A Lixeira está vazia.</p>');
    };
    body.addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.i !== undefined) { FS.restore(Number(b.dataset.i)); toast('Item restaurado', 'ok'); }
      else if (b.dataset.t === 'empty') FS.emptyTrash();
    });
    listeners.add(draw);
    draw();
    return { destroy() { listeners.delete(draw); } };
  }

  const APPS = {
    vscode: { name: 'VS Code', icon: 'code', w: 980, h: 590, minW: 480, minH: 300, mount: mountVSCode, pinned: true, dark: true },
    terminal: { name: 'Terminal', icon: 'term', w: 700, h: 420, mount: mountTerminal, pinned: true, dark: true },
    explorer: { name: 'Explorador de Arquivos', icon: 'folder', w: 780, h: 470, mount: mountExplorer, pinned: true },
    notes: { name: 'Bloco de Notas', icon: 'notes', w: 620, h: 430, mount: mountNotes, pinned: true },
    browser: { name: 'Navegador', icon: 'web', w: 900, h: 560, mount: mountBrowser, pinned: true },
    trash: { name: 'Lixeira', icon: 'trash', w: 640, h: 380, mount: mountTrash },
  };

  DL.Notebook = { abrir, fechar, aberto, desligar, openApp: (id, arg) => (aberto() ? openApp(id, arg) : null) };
})();
