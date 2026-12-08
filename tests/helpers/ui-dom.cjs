/* DOM mínimo para testes de integração de formulários e eventos, sem navegador. */
module.exports = function criarDom() {
  const byId = new Map();
  const document = { readyState: 'complete', contains: () => true };
  class El {
    constructor(tag) {
      this.tagName = tag.toUpperCase(); this.attrs = {}; this.children = []; this.listeners = new Map();
      this.value = ''; this.disabled = false; this.hidden = false; this.checked = false; this.style = {};
      const cls = new Set();
      this.classList = { add: (...xs) => xs.forEach((x) => cls.add(x)), remove: (...xs) => xs.forEach((x) => cls.delete(x)),
        contains: (x) => cls.has(x), toggle(x, yes) { if (yes ?? !cls.has(x)) cls.add(x); else cls.delete(x); }, values: cls };
    }
    set className(v) { this.classList.values.clear(); String(v).split(/\s+/).filter(Boolean).forEach((x) => this.classList.add(x)); }
    get className() { return [...this.classList.values].join(' '); }
    set id(v) { this.attrs.id = v; byId.set(v, this); }
    get id() { return this.attrs.id; }
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = v; if (k === 'class') this.className = v; if (k === 'value') this.value = v; }
    getAttribute(k) { return this.attrs[k] ?? null; }
    removeAttribute(k) { delete this.attrs[k]; }
    appendChild(node) { node.parentNode = this; this.children.push(node); return node; }
    removeChild(node) {
      const i = this.children.indexOf(node);
      if (i >= 0) this.children.splice(i, 1);
      node.parentNode = null;
      return node;
    }
    replaceChildren(...nodes) {
      for (const n of this.children) n.parentNode = null;
      this.children = [];
      for (const n of nodes) this.appendChild(n);
    }
    get nextElementSibling() { const a = this.parentNode.children; return a[a.indexOf(this) + 1]; }
    get isConnected() { return true; }
    get elements() { return Object.fromEntries(this.querySelectorAll('input,select').map((n) => [n.attrs.name, n])); }
    get form() { return this.parentNode && (this.parentNode.tagName === 'FORM' ? this.parentNode : this.parentNode.form); }
    set innerHTML(html) {
      this.markup = html; this.children = [];
      const stack = [this];
      for (const m of html.matchAll(/<(\/?)([\w-]+)([^>]*)>/g)) {
        if (m[1]) { if (stack.length > 1) stack.pop(); continue; }
        const node = new El(m[2]);
        for (const a of m[3].matchAll(/([\w-]+)(?:="([^"]*)")?/g)) node.setAttribute(a[1], a[2] || '');
        stack.at(-1).appendChild(node);
        if (!['input', 'img', 'br', 'hr', 'meta', 'link'].includes(m[2])) stack.push(node);
      }
    }
    matches(sel) {
      if (sel.startsWith('#')) return this.id === sel.slice(1);
      if (sel.startsWith('.')) return this.classList.contains(sel.slice(1));
      const attr = sel.match(/^\[([^=\]]+)(?:="([^"]*)")?\]$/);
      if (attr) return attr[2] === undefined ? attr[1] in this.attrs : this.attrs[attr[1]] === attr[2];
      return this.tagName === sel.toUpperCase();
    }
    closest(sel) { return sel.split(',').some((s) => this.matches(s.trim())) ? this : this.parentNode && this.parentNode.closest(sel); }
    querySelectorAll(sel) {
      return this.children.flatMap((n) => [...(sel.split(',').some((s) => n.matches(s.trim())) ? [n] : []), ...n.querySelectorAll(sel)]);
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    addEventListener(type, fn, opt) {
      if (!this.listeners.has(type)) this.listeners.set(type, []);
      this.listeners.get(type).push({ fn, capture: opt === true || !!(opt && opt.capture) });
    }
    dispatch(type, data = {}) {
      const e = { target: this, button: 0, isPrimary: true, preventDefault() { this.defaultPrevented = true; },
        stopImmediatePropagation() { this.stopped = true; }, ...data };
      for (const { fn } of [...(this.listeners.get(type) || [])].sort((a, b) => Number(b.capture) - Number(a.capture))) {
        fn(e); if (e.stopped) break;
      }
      return e;
    }
    focus() { document.activeElement = this; }
    getBoundingClientRect() { return { left: 0, top: 0, width: 800, height: 600 }; }
  }
  document.body = new El('body'); document.documentElement = document.body; document.activeElement = document.body;
  document.createElement = (tag) => new El(tag);
  document.getElementById = (id) => byId.get(id) || null;
  document.querySelector = (sel) => document.body.querySelector(sel);
  document.querySelectorAll = (sel) => document.body.querySelectorAll(sel);
  return { document, El, byId };
};
