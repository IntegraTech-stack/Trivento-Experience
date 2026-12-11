/* Trivento Experience — Arquitetura (Sala 8): HUD, Prancheta, Catálogo e Controles.
   Conecta window.ArqObra.Logica (estado/metas/orçamento) e window.ArqObra.Cena (canvas/modo/teletransporte).
   Funciona em desktop (mouse + tecla R) e mobile (toque/arraste sem conflitar com o joystick virtual). */
(function () {
  'use strict';

  const Arq = (window.ArqObra = window.ArqObra || {});
  const L = () => Arq.Logica;
  const C = () => Arq.Cena;

  const ROT_LABEL = { N: 'Norte ↑', L: 'Leste →', S: 'Sul ↓', O: 'Oeste ←' };
  const ROT_CURTA = { N: 'N ↑', L: 'L →', S: 'S ↓', O: 'O ←' };

  const ICONES = {
    'piso-madeira': '<svg viewBox="0 0 32 24" width="32" height="24" aria-hidden="true"><rect x="2" y="3" width="28" height="18" rx="3" fill="#b47842" stroke="#6f431d" stroke-width="1.5"/><path d="M2 9h28M2 15h28M12 3v6M22 9v6M10 15v6" stroke="#7d4c22" stroke-width="1.2"/></svg>',
    'piso-porcelanato': '<svg viewBox="0 0 32 24" width="32" height="24" aria-hidden="true"><rect x="2" y="3" width="28" height="18" rx="3" fill="#e6ecea" stroke="#9db2aa" stroke-width="1.5"/><path d="M16 3v18M2 12h28" stroke="#b8c9c2" stroke-width="1.2"/></svg>',
    'piso-cimento': '<svg viewBox="0 0 32 24" width="32" height="24" aria-hidden="true"><rect x="2" y="3" width="28" height="18" rx="3" fill="#8b9498" stroke="#5a6368" stroke-width="1.5"/><circle cx="10" cy="10" r="1.2" fill="#6f787c"/><circle cx="22" cy="14" r="1.4" fill="#6f787c"/></svg>',
    'piso-grama': '<svg viewBox="0 0 32 24" width="32" height="24" aria-hidden="true"><rect x="2" y="3" width="28" height="18" rx="3" fill="#4f9a53" stroke="#2d6731" stroke-width="1.5"/><path d="M8 14l2-4 2 4M16 15l2-5 2 5M23 13l1.5-3 1.5 3" stroke="#7ee0a1" stroke-width="1.3" fill="none" stroke-linecap="round"/></svg>',
    'parede': '<svg viewBox="0 0 32 24" width="32" height="24" aria-hidden="true"><rect x="3" y="4" width="26" height="16" rx="2" fill="#efe4cf" stroke="#a69577" stroke-width="1.5"/><path d="M3 10h26M3 15h26M11 4v6M21 4v6M16 10v5M10 15v5M22 15v5" stroke="#c3b397" stroke-width="1.1"/></svg>',
    'porta': '<svg viewBox="0 0 32 24" width="32" height="24" aria-hidden="true"><rect x="8" y="2" width="16" height="20" rx="2" fill="#8c542b" stroke="#573114" stroke-width="1.5"/><rect x="11" y="5" width="10" height="7" rx="1" fill="#a86a3b"/><circle cx="21" cy="13" r="1.4" fill="#ec7a1c"/></svg>',
    'janela': '<svg viewBox="0 0 32 24" width="32" height="24" aria-hidden="true"><rect x="4" y="4" width="24" height="16" rx="2" fill="#9bd1f2" stroke="#5d4229" stroke-width="2"/><path d="M16 4v16M4 12h24" stroke="#5d4229" stroke-width="1.5"/><path d="M7 8l4-2M19 16l5-3" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/></svg>',
    'sofa': '<svg viewBox="0 0 32 24" width="32" height="24" aria-hidden="true"><rect x="4" y="7" width="24" height="11" rx="3" fill="#0f7a50" stroke="#044c34" stroke-width="1.4"/><rect x="2" y="10" width="4" height="9" rx="1.5" fill="#0b5a3c"/><rect x="26" y="10" width="4" height="9" rx="1.5" fill="#0b5a3c"/><rect x="6" y="12" width="20" height="6" rx="2" fill="#7ee0a1" opacity="0.45"/></svg>',
    'mesa-centro': '<svg viewBox="0 0 32 24" width="32" height="24" aria-hidden="true"><rect x="4" y="7" width="24" height="8" rx="2" fill="#c9884f" stroke="#6f431d" stroke-width="1.5"/><path d="M7 15v5M25 15v5" stroke="#6f431d" stroke-width="2" stroke-linecap="round"/></svg>',
    'poltrona': '<svg viewBox="0 0 32 24" width="32" height="24" aria-hidden="true"><rect x="8" y="6" width="16" height="12" rx="3" fill="#ec7a1c" stroke="#9d4707" stroke-width="1.4"/><rect x="6" y="10" width="4" height="9" rx="1.5" fill="#c95c0d"/><rect x="22" y="10" width="4" height="9" rx="1.5" fill="#c95c0d"/></svg>',
    'estante': '<svg viewBox="0 0 32 24" width="32" height="24" aria-hidden="true"><rect x="6" y="2" width="20" height="20" rx="2" fill="#915b30" stroke="#563216" stroke-width="1.5"/><path d="M6 8h20M6 14h20" stroke="#563216" stroke-width="1.4"/><rect x="9" y="4" width="4" height="4" fill="#ec7a1c"/><rect x="14" y="10" width="5" height="4" fill="#7ee0a1"/></svg>',
    'planta': '<svg viewBox="0 0 32 24" width="32" height="24" aria-hidden="true"><path d="M11 14h10l-2 7h-6z" fill="#ec7a1c" stroke="#9d4707" stroke-width="1.3"/><path d="M16 14V7M16 11c-4-4-7-2-6 1 2 1 4 1 6-1zm0-2c4-4 7-2 6 1-2 1-4 1-6-1z" fill="#7ee0a1" stroke="#0b5a3c" stroke-width="1.2"/></svg>',
    'tapete': '<svg viewBox="0 0 32 24" width="32" height="24" aria-hidden="true"><rect x="3" y="5" width="26" height="14" rx="2" fill="#0b5a3c" stroke="#ec7a1c" stroke-width="1.8"/><rect x="7" y="8" width="18" height="8" rx="1" fill="none" stroke="#7ee0a1" stroke-width="1.2"/></svg>',
  };

  const moeda = (n) => 'R$ ' + Math.max(0, Math.round(Number(n) || 0)).toLocaleString('pt-BR');
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };

  const st = {
    aberto: false,
    recolhida: false,
    categoria: 'Pisos',
    ferramenta: 'construir',
    itemId: 'piso-madeira',
    rot: 'N',
    modo: false,
    offLogica: null,
    avisoTimer: null,
    dom: null,
  };

  function buildDom() {
    if (st.dom) return st.dom;

    const root = el('div', 'arq-hud');
    root.id = 'arqObraHud';
    root.hidden = true;
    root.setAttribute('aria-label', 'Interface de reforma de Arquitetura');

    // 1. Barra superior de ações
    const topbar = el('div', 'arq-topbar');

    const btnConstruir = el('button', 'arq-btn arq-btn--construir');
    btnConstruir.type = 'button';
    btnConstruir.innerHTML = '<span>Modo Construção</span><kbd class="arq-kbd">B</kbd>';
    btnConstruir.addEventListener('click', () => setModoConstrucao(!st.modo));

    const btnDica = el('button', 'arq-btn arq-btn--dica', '?');
    btnDica.type = 'button';
    btnDica.title = 'Mostrar dica de reforma';
    btnDica.setAttribute('aria-label', 'Dica da reforma');
    btnDica.addEventListener('click', mostrarDica);

    const btnVoltar = el('button', 'arq-btn arq-btn--voltar', 'Voltar para a Faculdade');
    btnVoltar.type = 'button';
    btnVoltar.addEventListener('click', pedirSaida);

    const btnEntregar = el('button', 'arq-btn arq-btn--entregar', 'Entregar Obra');
    btnEntregar.type = 'button';
    btnEntregar.disabled = true;
    btnEntregar.addEventListener('click', entregar);

    topbar.append(btnConstruir, btnDica, btnVoltar, btnEntregar);

    // 2. Prancheta do Cliente (retrátil)
    const prancheta = el('section', 'arq-prancheta');
    prancheta.setAttribute('aria-label', 'Prancheta do Cliente');

    const pranHead = el('button', 'arq-prancheta__head');
    pranHead.type = 'button';
    pranHead.setAttribute('aria-expanded', 'true');

    const pranTituloBox = el('span');
    const pranMarca = el('span', 'arq-prancheta__marca', 'Serra Dourada · Arquitetura');
    const pranTitulo = el('span', 'arq-prancheta__titulo', 'Prancheta do Cliente');
    pranTituloBox.append(pranMarca, pranTitulo);

    const pranResumo = el('span', 'arq-prancheta__resumo');
    const pillMetas = el('span', 'arq-pill', '0/5');
    const pillSaldo = el('span', 'arq-pill arq-pill--saldo', 'R$ 6.000');
    const pranSeta = el('span', 'arq-prancheta__seta', '▾');
    pranResumo.append(pillMetas, pillSaldo, pranSeta);
    pranHead.append(pranTituloBox, pranResumo);

    pranHead.addEventListener('click', () => {
      st.recolhida = !st.recolhida;
      prancheta.classList.toggle('is-recolhida', st.recolhida);
      pranHead.setAttribute('aria-expanded', String(!st.recolhida));
    });

    const pranBody = el('div', 'arq-prancheta__body');
    const pranDesc = el('p', 'arq-prancheta__desc');

    const orcBox = el('div', 'arq-orcamento');
    const orcLinha = el('div', 'arq-orcamento__linha');
    const orcLabel = el('span', '', 'Saldo disponível');
    const orcValor = el('b', '', 'R$ 6.000');
    orcLinha.append(orcLabel, orcValor);
    const orcBarra = el('div', 'arq-orcamento__barra');
    const orcFill = el('i');
    orcFill.style.width = '100%';
    orcBarra.append(orcFill);
    orcBox.append(orcLinha, orcBarra);

    const checklist = el('ol', 'arq-checklist');
    pranBody.append(pranDesc, orcBox, checklist);
    prancheta.append(pranHead, pranBody);

    // 3. Balão de Dica
    const dicaBalao = el('div', 'arq-dica-balao');
    dicaBalao.hidden = true;
    dicaBalao.setAttribute('role', 'status');
    const dicaTextoBox = el('div');
    const dicaTag = el('span', 'arq-dica-balao__tag', 'Dica do Projeto');
    const dicaTexto = el('span', '');
    dicaTextoBox.append(dicaTag, dicaTexto);
    const dicaFechar = el('button', 'arq-dica-balao__fechar', '×');
    dicaFechar.type = 'button';
    dicaFechar.setAttribute('aria-label', 'Fechar dica');
    dicaFechar.addEventListener('click', () => { dicaBalao.hidden = true; });
    dicaBalao.append(dicaTextoBox, dicaFechar);

    // 4. Aviso flutuante
    const avisoBox = el('div', 'arq-aviso');
    avisoBox.hidden = true;
    avisoBox.setAttribute('role', 'status');

    // 5. Dock de Construção (catálogo + ferramentas)
    const dock = el('section', 'arq-dock');
    dock.hidden = true;
    dock.setAttribute('aria-label', 'Catálogo de construção');

    const dockTopo = el('div', 'arq-dock__topo');
    const abas = el('div', 'arq-abas');
    abas.setAttribute('role', 'tablist');

    const ferramentas = el('div', 'arq-ferramentas');
    const btnPincel = el('button', 'arq-tool is-ativa', 'Pincel');
    btnPincel.type = 'button';
    btnPincel.addEventListener('click', () => selecionarFerramenta('construir'));

    const btnDemolir = el('button', 'arq-tool arq-tool--demolir', 'Martelo');
    btnDemolir.type = 'button';
    btnDemolir.title = 'Demolir bloco ou vender móvel';
    btnDemolir.addEventListener('click', () => selecionarFerramenta('demolir'));

    const btnGirar = el('button', 'arq-tool arq-tool--girar');
    btnGirar.type = 'button';
    btnGirar.title = 'Rotacionar objeto (R)';
    btnGirar.innerHTML = '<span class="arq-rot-txt">N ↑</span><kbd class="arq-kbd">R</kbd>';
    btnGirar.addEventListener('click', rotacionar);

    ferramentas.append(btnPincel, btnDemolir, btnGirar);
    dockTopo.append(abas, ferramentas);

    const itens = el('div', 'arq-itens');
    dock.append(dockTopo, itens);

    // 6. Modal de confirmação ao sair sem entregar
    const modal = el('div', 'arq-modal');
    modal.hidden = true;
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'arqModalTitulo');

    const modalBox = el('div', 'arq-modal__box');
    const modalMarca = el('span', 'arq-modal__marca', 'Casa em Reforma · Sala 8');
    const modalTitulo = el('h3', '', 'Voltar para a Faculdade?');
    modalTitulo.id = 'arqModalTitulo';
    const modalTexto = el('p', '', 'A reforma ainda não foi entregue ao cliente. Você pode continuar construindo agora ou voltar para a Sala 8 e retomar depois.');
    const modalAcoes = el('div', 'arq-modal__acoes');

    const modalFicar = el('button', 'arq-btn arq-btn--primario', 'Continuar Construindo');
    modalFicar.type = 'button';
    modalFicar.addEventListener('click', fecharModal);

    const modalSair = el('button', 'arq-btn arq-btn--perigo', 'Sair para a Faculdade');
    modalSair.type = 'button';
    modalSair.addEventListener('click', () => {
      fecharModal();
      const cena = C();
      if (cena && typeof cena.sair === 'function') cena.sair();
    });

    modalAcoes.append(modalFicar, modalSair);
    modalBox.append(modalMarca, modalTitulo, modalTexto, modalAcoes);
    modal.append(modalBox);
    modal.addEventListener('click', (ev) => { if (ev.target === modal) fecharModal(); });

    root.append(topbar, prancheta, dicaBalao, avisoBox, dock, modal);
    document.body.appendChild(root);

    st.dom = {
      root, btnConstruir, btnDica, btnVoltar, btnEntregar,
      prancheta, pranDesc, pillMetas, pillSaldo, orcValor, orcFill, checklist,
      dicaBalao, dicaTexto, avisoBox,
      dock, abas, itens, btnPincel, btnDemolir, btnGirar,
      rotTxt: btnGirar.querySelector('.arq-rot-txt'),
      modal, modalFicar,
    };
    return st.dom;
  }

  function renderAbas() {
    const lg = L(), dom = st.dom;
    if (!lg || !dom) return;
    dom.abas.innerHTML = '';
    for (const cat of lg.categorias) {
      const btn = el('button', 'arq-aba' + (cat === st.categoria ? ' is-ativa' : ''), cat);
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(cat === st.categoria));
      btn.addEventListener('click', () => {
        st.categoria = cat;
        const primeiro = lg.catalogo.find((i) => i.categoria === cat);
        if (primeiro) {
          st.itemId = primeiro.id;
          st.ferramenta = 'construir';
        }
        syncCenaSelecao();
        renderAbas();
        renderItens();
        renderFerramentas();
      });
      dom.abas.appendChild(btn);
    }
  }

  function renderItens() {
    const lg = L(), dom = st.dom;
    if (!lg || !dom) return;
    const saldo = lg.saldo;
    dom.itens.innerHTML = '';
    const lista = lg.catalogo.filter((i) => i.categoria === st.categoria);
    for (const item of lista) {
      const sel = st.ferramenta === 'construir' && st.itemId === item.id;
      const caro = item.preco > saldo;
      const card = el('button', 'arq-item' + (sel ? ' is-sel' : '') + (caro ? ' is-caro' : ''));
      card.type = 'button';
      card.title = item.nome + ' — ' + moeda(item.preco);

      const icone = el('span', 'arq-item__icone');
      icone.innerHTML = ICONES[item.id] || '';
      const nome = el('span', 'arq-item__nome', item.nome);
      const meta = el('span', 'arq-item__meta');
      meta.append(el('span', '', moeda(item.preco)));
      if (item.width > 1 || item.height > 1) {
        meta.append(el('span', 'arq-item__tam', item.width + '×' + item.height));
      }

      card.append(icone, nome, meta);
      card.addEventListener('click', () => {
        st.itemId = item.id;
        st.ferramenta = 'construir';
        if (!st.modo) setModoConstrucao(true);
        syncCenaSelecao();
        renderItens();
        renderFerramentas();
      });
      dom.itens.appendChild(card);
    }
  }

  function renderFerramentas() {
    const dom = st.dom;
    if (!dom) return;
    dom.btnPincel.classList.toggle('is-ativa', st.ferramenta === 'construir');
    dom.btnDemolir.classList.toggle('is-ativa', st.ferramenta === 'demolir');
    dom.rotTxt.textContent = ROT_CURTA[st.rot] || st.rot;
    dom.btnGirar.title = 'Rotacionar objeto (' + (ROT_LABEL[st.rot] || st.rot) + ') · Tecla R';
  }

  function syncCenaSelecao() {
    const cena = C();
    if (!cena || typeof cena.setSelecao !== 'function') return;
    cena.setSelecao({ ferramenta: st.ferramenta, itemId: st.itemId, rot: st.rot });
  }

  function setModoConstrucao(on) {
    st.modo = !!on;
    const cena = C();
    if (cena && typeof cena.setModoConstrucao === 'function') {
      st.modo = cena.setModoConstrucao(st.modo);
    }
    if (st.modo && !st.itemId) {
      const lg = L();
      const first = lg && lg.catalogo[0];
      if (first) st.itemId = first.id;
    }
    if (st.modo) syncCenaSelecao();
    atualizarModo();
  }

  function atualizarModo() {
    const dom = st.dom;
    if (!dom) return;
    dom.btnConstruir.classList.toggle('is-ativo', st.modo);
    dom.btnConstruir.innerHTML = st.modo
      ? '<span>Construindo: ON</span><kbd class="arq-kbd">B</kbd>'
      : '<span>Modo Construção</span><kbd class="arq-kbd">B</kbd>';
    dom.dock.hidden = !st.modo;
  }

  function selecionarFerramenta(ferramenta) {
    st.ferramenta = ferramenta === 'demolir' ? 'demolir' : 'construir';
    if (!st.modo) setModoConstrucao(true);
    syncCenaSelecao();
    renderFerramentas();
    renderItens();
  }

  function rotacionar() {
    const cena = C();
    if (cena && typeof cena.girar === 'function') {
      st.rot = cena.girar();
    } else {
      const rots = (L() && L().rotacoes) || ['N', 'L', 'S', 'O'];
      st.rot = rots[(rots.indexOf(st.rot) + 1) % rots.length];
    }
    renderFerramentas();
    return st.rot;
  }

  function atualizar() {
    const lg = L(), dom = st.dom;
    if (!lg || !dom) return;
    const state = lg.getState();
    const metas = lg.getChecklist();
    const okCount = metas.filter((m) => m.ok).length;
    const tudoOk = okCount === metas.length;

    dom.pranDesc.textContent = lg.briefing.texto;
    dom.pillMetas.textContent = okCount + '/' + metas.length;

    const saldoTxt = moeda(state.saldo);
    dom.pillSaldo.textContent = saldoTxt;
    dom.orcValor.textContent = saldoTxt + ' / ' + moeda(state.orcamento);
    const pct = state.orcamento > 0 ? Math.max(0, Math.min(100, (state.saldo / state.orcamento) * 100)) : 0;
    dom.orcFill.style.width = pct + '%';

    dom.pillSaldo.classList.toggle('is-baixo', pct > 0 && pct <= 25);
    dom.pillSaldo.classList.toggle('is-critico', state.saldo < 100);

    dom.checklist.innerHTML = '';
    for (const m of metas) {
      const li = el('li', 'arq-check' + (m.ok ? ' is-ok' : ''));
      li.append(
        el('span', 'arq-check__box', m.ok ? '[✓]' : '[ ]'),
        el('span', '', m.texto),
        el('span', 'arq-check__prog', m.atual + '/' + m.total)
      );
      dom.checklist.appendChild(li);
    }

    if (state.entregue) {
      dom.btnEntregar.disabled = true;
      dom.btnEntregar.classList.remove('is-pronto');
      dom.btnEntregar.textContent = 'Obra Entregue ✓';
      dom.btnConstruir.disabled = true;
    } else {
      dom.btnEntregar.disabled = !tudoOk;
      dom.btnEntregar.classList.toggle('is-pronto', tudoOk);
      dom.btnEntregar.textContent = 'Entregar Obra';
      dom.btnEntregar.title = tudoOk ? 'Finalizar e entregar a reforma' : 'Complete todas as metas da prancheta para entregar';
      dom.btnConstruir.disabled = false;
    }

    renderItens();
    renderFerramentas();
  }

  function mostrarDica() {
    const lg = L(), cena = C(), dom = st.dom;
    if (!lg || !dom) return;
    const dica = lg.getHint();
    dom.dicaTexto.textContent = dica.texto;
    dom.dicaBalao.hidden = false;
    if (dica.celula && cena && typeof cena.destacarCelula === 'function') {
      cena.destacarCelula(dica.celula, 5);
    }
  }

  function aviso(texto, tom) {
    const dom = st.dom;
    if (!dom || !texto) return;
    dom.avisoBox.textContent = texto;
    dom.avisoBox.className = 'arq-aviso' + (tom === 'bad' ? ' is-bad' : tom === 'ok' ? ' is-ok' : '');
    dom.avisoBox.hidden = false;
    clearTimeout(st.avisoTimer);
    st.avisoTimer = setTimeout(() => { if (st.dom) st.dom.avisoBox.hidden = true; }, 2400);
  }

  function fecharModal() {
    if (st.dom) st.dom.modal.hidden = true;
  }

  function pedirSaida() {
    const lg = L(), cena = C(), dom = st.dom;
    if (lg && lg.entregue) {
      if (cena && typeof cena.sair === 'function') cena.sair();
      return;
    }
    if (!dom) return;
    dom.modal.hidden = false;
    dom.modalFicar.focus();
  }

  function entregar() {
    const cena = C(), lg = L();
    if (cena && typeof cena.entregar === 'function') {
      cena.entregar();
    } else if (lg) {
      const r = lg.entregar();
      if (!r.ok) aviso(r.motivo, 'bad');
    }
  }

  function abrir() {
    const dom = buildDom();
    st.aberto = true;
    document.body.classList.add('arq-obra-on');
    dom.root.hidden = false;
    dom.dicaBalao.hidden = true;
    dom.avisoBox.hidden = true;
    dom.modal.hidden = true;

    st.recolhida = window.innerWidth <= 720;
    dom.prancheta.classList.toggle('is-recolhida', st.recolhida);

    const cena = C();
    if (cena && typeof cena.modoConstrucao === 'function') {
      st.modo = cena.modoConstrucao();
    } else {
      st.modo = false;
    }
    if (cena && typeof cena.selecao === 'function') {
      const sel = cena.selecao();
      if (sel.ferramenta) st.ferramenta = sel.ferramenta;
      if (sel.itemId) st.itemId = sel.itemId;
      if (sel.rot) st.rot = sel.rot;
    }
    if (!st.itemId && L() && L().catalogo[0]) {
      st.itemId = L().catalogo[0].id;
    }

    if (st.offLogica) { st.offLogica(); st.offLogica = null; }
    if (L() && typeof L().onChange === 'function') {
      st.offLogica = L().onChange(() => atualizar());
    }

    renderAbas();
    atualizar();
    atualizarModo();
    if (inicioObra == null && !(L() && L().entregue)) inicioObra = performance.now();
    pxIniciar();
  }

  function fechar() {
    pxParar();
    st.aberto = false;
    document.body.classList.remove('arq-obra-on');
    clearTimeout(st.avisoTimer);
    if (st.offLogica) { st.offLogica(); st.offLogica = null; }
    if (st.dom) {
      st.dom.root.hidden = true;
      st.dom.modal.hidden = true;
      st.dom.dicaBalao.hidden = true;
      st.dom.avisoBox.hidden = true;
    }
  }

  function key(ev) {
    if (!st.aberto) return false;
    if (st.dom && !st.dom.modal.hidden) {
      if (ev.code === 'Escape') {
        fecharModal();
        ev.preventDefault();
        return true;
      }
      return false;
    }
    const t = ev.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return false;
    if (ev.code === 'KeyR' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      rotacionar();
      ev.preventDefault();
      return true;
    }
    return false;
  }

  window.addEventListener('arqobra:modo', (ev) => {
    if (!st.aberto || !ev.detail) return;
    st.modo = !!ev.detail.ativo;
    if (st.modo && !st.itemId && L() && L().catalogo[0]) {
      st.itemId = L().catalogo[0].id;
      syncCenaSelecao();
    }
    atualizarModo();
  });

  window.addEventListener('arqobra:selecao', (ev) => {
    if (!st.aberto || !ev.detail) return;
    if (ev.detail.ferramenta) st.ferramenta = ev.detail.ferramenta;
    if ('itemId' in ev.detail && ev.detail.itemId) st.itemId = ev.detail.itemId;
    if (ev.detail.rot) st.rot = ev.detail.rot;
    renderFerramentas();
    renderItens();
  });

  window.addEventListener('arqobra:entregue', (ev) => {
    const saldo = ev && ev.detail ? ev.detail.saldo : null;
    // o resultado padrão (3 critérios, medalha, figurinha) abre depois que a cena volta para a faculdade
    setTimeout(() => mostrarResultado(saldo), 1700);
    if (!st.aberto) return;
    if (st.dom) st.dom.dicaBalao.hidden = true;
    atualizar();
    atualizarModo();
  });

  /* ================================================================ a HUD em PIXEL (o padrão dos minigames) */
  /* O HTML acima continua existindo (leitores de tela, os mesmos cliques e handlers), mas fica invisível: a HUD é
     DESENHADA num canvas por cima do mapa, com a fonte, as caixas e os botões do módulo comum (DL.MG, como na
     Biomedicina e na Engenharia), em escala inteira de pixels. Um toque num painel vai para o mesmo botão do HTML
     (el.click()); fora dos painéis, o toque segue para o mapa (construir, andar). */
  const DLm = window.DL || {};
  const MGm = () => DLm.MG;
  const PX = { cv: null, g: null, W: 0, H: 0, M: 1, raf: 0, alvos: [], paineis: [], pressionado: null, rolar: 0 };
  function pxMontar() {
    if (PX.cv || !MGm()) return;
    const cv = document.createElement('canvas');
    cv.className = 'arq-pixel';
    cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    PX.cv = cv; PX.g = cv.getContext('2d');
    // o toque: só o que cai num painel é da HUD (captura); o resto segue para o mapa
    const pos = (ev) => [(ev.clientX * (window.devicePixelRatio || 1)) / PX.M, (ev.clientY * (window.devicePixelRatio || 1)) / PX.M];
    const noPainel = (x, y) => PX.paineis.some((r) => x >= r[0] && y >= r[1] && x < r[0] + r[2] && y < r[1] + r[3]);
    window.addEventListener('pointerdown', (ev) => {
      if (!st.aberto || (MGm() && MGm().aberto())) return;
      const [x, y] = pos(ev);
      if (!noPainel(x, y)) return;
      ev.stopPropagation(); ev.preventDefault();
      PX.pressionado = PX.alvos.find((a) => x >= a.r[0] && y >= a.r[1] && x < a.r[0] + a.r[2] && y < a.r[1] + a.r[3]) || null;
    }, true);
    window.addEventListener('pointerup', (ev) => {
      if (!st.aberto || !PX.pressionado) return;
      const [x, y] = pos(ev), a = PX.pressionado;
      PX.pressionado = null;
      ev.stopPropagation(); ev.preventDefault();
      if (x >= a.r[0] && y >= a.r[1] && x < a.r[0] + a.r[2] && y < a.r[1] + a.r[3] && a.el && !a.el.disabled) { MGm().SOM.clique(); a.el.click(); }
    }, true);
    window.addEventListener('click', (ev) => { if (st.aberto && !(MGm() && MGm().aberto()) && noPainel(...pos(ev))) { ev.stopPropagation(); ev.preventDefault(); } }, true);
    window.addEventListener('wheel', (ev) => { if (st.aberto && noPainel(...pos(ev))) { PX.rolar = Math.max(0, PX.rolar + ev.deltaY * 0.3); ev.preventDefault(); ev.stopPropagation(); } }, { capture: true, passive: false });
  }
  function pxAjustar() {
    const dpr = window.devicePixelRatio || 1, vw = window.innerWidth, vh = window.innerHeight;
    const M = Math.max(1, Math.round(dpr * (Math.min(vw, vh) < 500 ? 1.5 : 2)));
    PX.M = M; PX.W = Math.floor((vw * dpr) / M); PX.H = Math.floor((vh * dpr) / M);
    if (PX.cv.width !== PX.W * M || PX.cv.height !== PX.H * M) { PX.cv.width = PX.W * M; PX.cv.height = PX.H * M; }
    PX.cv.style.width = (PX.W * M) / dpr + 'px'; PX.cv.style.height = (PX.H * M) / dpr + 'px';
  }
  function pxIniciar() {
    pxMontar();
    if (!PX.cv) return;
    if (st.dom) st.dom.root.classList.add('is-pixel');
    PX.cv.hidden = false;
    cancelAnimationFrame(PX.raf);
    const laco = (t) => { if (!st.aberto) return; PX.raf = requestAnimationFrame(laco); const mg = MGm() && MGm().aberto(); PX.cv.hidden = !!mg; if (mg) return; try { pxDesenhar(t / 1000); } catch (e) { console.error('[Arquitetura] HUD em pixel', e); } };
    PX.raf = requestAnimationFrame(laco);
  }
  function pxParar() { cancelAnimationFrame(PX.raf); if (PX.cv) PX.cv.hidden = true; PX.alvos = []; PX.paineis = []; }

  // os ícones dos itens do catálogo, em pixel (16 × 12), com contorno escuro
  const ICO_PX = {
    'piso-madeira': (g, R) => { R(0, 0, 16, 12, '#1b1422'); R(1, 1, 14, 10, '#b47842'); for (const y of [4, 8]) R(1, y, 14, 1, '#7d4c22'); R(6, 1, 1, 3, '#7d4c22'); R(11, 5, 1, 3, '#7d4c22'); R(4, 9, 1, 2, '#7d4c22'); R(1, 1, 14, 1, '#d69a62'); },
    'piso-porcelanato': (g, R) => { R(0, 0, 16, 12, '#1b1422'); R(1, 1, 14, 10, '#e6ecea'); R(8, 1, 1, 10, '#b8c9c2'); R(1, 6, 14, 1, '#b8c9c2'); R(2, 2, 3, 1, '#ffffff'); },
    'piso-cimento': (g, R) => { R(0, 0, 16, 12, '#1b1422'); R(1, 1, 14, 10, '#8b9498'); R(4, 4, 1, 1, '#6f787c'); R(11, 7, 2, 1, '#6f787c'); R(7, 9, 1, 1, '#a6aeb2'); },
    'piso-grama': (g, R) => { R(0, 0, 16, 12, '#1b1422'); R(1, 1, 14, 10, '#4f9a53'); for (const x of [3, 7, 11]) { R(x, 5, 1, 3, '#7ee0a1'); R(x + 1, 4, 1, 2, '#7ee0a1'); } },
    parede: (g, R) => { R(0, 1, 16, 10, '#1b1422'); R(1, 2, 14, 8, '#efe4cf'); R(1, 5, 14, 1, '#c3b397'); R(1, 8, 14, 1, '#c3b397'); R(5, 2, 1, 3, '#c3b397'); R(10, 5, 1, 3, '#c3b397'); },
    porta: (g, R) => { R(4, 0, 8, 12, '#1b1422'); R(5, 1, 6, 11, '#8c542b'); R(6, 2, 4, 3, '#a86a3b'); R(9, 7, 1, 1, '#ec7a1c'); },
    janela: (g, R) => { R(1, 1, 14, 10, '#5d4229'); R(2, 2, 12, 8, '#9bd1f2'); R(8, 2, 1, 8, '#5d4229'); R(2, 6, 12, 1, '#5d4229'); R(3, 3, 2, 1, '#ffffff'); },
    sofa: (g, R) => { R(1, 3, 14, 8, '#1b1422'); R(2, 4, 12, 5, '#0f7a50'); R(1, 6, 2, 5, '#0b5a3c'); R(13, 6, 2, 5, '#0b5a3c'); R(3, 7, 10, 2, '#7ee0a1'); },
    'mesa-centro': (g, R) => { R(1, 3, 14, 5, '#1b1422'); R(2, 4, 12, 3, '#c9884f'); R(2, 4, 12, 1, '#e0a56c'); R(3, 8, 1, 3, '#6f431d'); R(12, 8, 1, 3, '#6f431d'); },
    poltrona: (g, R) => { R(3, 2, 10, 9, '#1b1422'); R(4, 3, 8, 6, '#ec7a1c'); R(3, 5, 2, 6, '#c95c0d'); R(11, 5, 2, 6, '#c95c0d'); R(5, 4, 3, 1, '#ffb070'); },
    estante: (g, R) => { R(3, 0, 10, 12, '#1b1422'); R(4, 1, 8, 10, '#915b30'); R(4, 4, 8, 1, '#563216'); R(4, 8, 8, 1, '#563216'); R(5, 2, 2, 2, '#ec7a1c'); R(8, 5, 3, 3, '#7ee0a1'); },
    planta: (g, R) => { R(5, 7, 6, 5, '#1b1422'); R(6, 8, 4, 3, '#ec7a1c'); R(7, 2, 2, 6, '#0b5a3c'); R(4, 3, 3, 2, '#7ee0a1'); R(9, 2, 3, 2, '#7ee0a1'); R(6, 0, 4, 2, '#3fae5a'); },
    tapete: (g, R) => { R(0, 2, 16, 9, '#ec7a1c'); R(1, 3, 14, 7, '#0b5a3c'); R(3, 5, 10, 3, '#7ee0a1'); R(4, 6, 8, 1, '#0b5a3c'); },
  };
  function iconeItem(g, id, x, y, k) {
    const f = ICO_PX[id], R = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(x + a * k, y + b * k, w * k, h * k); };
    if (f) f(g, R); else R(0, 0, 16, 12, '#8a919c');
  }

  function pxDesenhar(t) {
    const M0 = MGm(), lg = L(), dom = st.dom;
    if (!M0 || !lg || !dom) return;
    pxAjustar();
    const g = PX.g, C0 = M0.COR, R = M0.R, esc = M0.escreve, cabe = M0.cabe, W = PX.W, H = PX.H, ALT = M0.ALT_BARRA;
    g.setTransform(PX.M, 0, 0, PX.M, 0, 0); g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, W, H);
    PX.alvos = []; PX.paineis = [];
    const alvo = (r, el) => PX.alvos.push({ r, el });
    const painel = (r) => PX.paineis.push(r);
    const botao = (r, rot, el, cor, o) => {
      o = o || {};
      const ap = PX.pressionado && PX.pressionado.el === el ? 1 : 0, off = el && el.disabled;
      M0.caixa(g, r[0], r[1] + ap, r[2], r[3] - ap, off ? C0.cinza : cor, { sombra: !ap });
      if (o.pulsa && !off) { g.globalAlpha = 0.25 + 0.25 * Math.sin(t * 5); M0.caixa(g, r[0] - 2, r[1] - 2, r[2] + 4, r[3] + 4, 'rgba(255,255,255,0)', { borda: C0.branco, sombra: false, luz: 'rgba(0,0,0,0)', escuro: 'rgba(0,0,0,0)' }); g.globalAlpha = 1; }
      let tx = r[0] + r[2] / 2;
      if (o.icone) { M0.icone(g, o.icone, Math.round(r[0] + 4), Math.round(r[1] + r[3] / 2 - 6 + ap)); tx += 6; }
      esc(g, cabe(rot, r[2] - (o.icone ? 20 : 6)), tx, r[1] + Math.round(r[3] / 2 - 3.5) + ap, off ? C0.cinzaE : C0.tinta, { alinha: 'c' });
      if (el) alvo(r, el);
    };
    const metas = lg.getChecklist(), ok = metas.filter((m) => m.ok).length, state = lg.getState();

    // 1. a barra do topo (igual à dos minigames): o título, o placar das metas e os botões
    g.globalAlpha = 0.86; R(g, 0, 0, W, ALT + 2, '#120e18'); g.globalAlpha = 1; R(g, 0, ALT + 2, W, 1, C0.contorno);
    painel([0, 0, W, ALT + 3]);
    const sairR = [W - 52, 3, 49, ALT - 3];
    botao(sairR, 'Sair', dom.btnVoltar, C0.creme, { icone: 'xis' });
    const estreito = W < 320;
    const entR = estreito ? [sairR[0] - 58, 3, 54, ALT - 3] : [sairR[0] - 66, 3, 62, ALT - 3];
    botao(entR, state.entregue ? 'Entregue' : 'Entregar', dom.btnEntregar, ok === metas.length ? C0.verdeC : C0.creme, { pulsa: ok === metas.length && !state.entregue });
    const dicaR = [entR[0] - 20, 3, 16, ALT - 3];
    botao(dicaR, '?', dom.btnDica, C0.azulC);
    const conR = estreito ? [dicaR[0] - 46, 3, 42, ALT - 3] : [dicaR[0] - 78, 3, 74, ALT - 3];
    botao(conR, estreito ? 'Obra' : st.modo ? 'Construindo' : 'Construir', dom.btnConstruir, st.modo ? C0.amarelo : C0.creme);
    // o placar: as metas cumpridas (com a estrela)
    const ps = ok + '/' + metas.length, pw = M0.larg(ps, 1) + 30, pxx = conR[0] - pw - 4;
    M0.caixa(g, pxx, 3, pw, 15, C0.creme, { sombra: false }); M0.icone(g, 'estrela', pxx + 3, 5); esc(g, ps, pxx + pw - 5, 7, C0.tinta, { alinha: 'd' });
    const titMax = pxx - 10, tit = W >= 420 ? 'Casa em Reforma · Arquitetura' : 'Reforma';
    if (titMax > 30) esc(g, cabe(tit, titMax), 6, 6, C0.amarelo, { sombra: C0.contorno });

    // 2. a PRANCHETA do cliente (à esquerda; recolhe no toque do cabeçalho)
    const prW = Math.min(190, Math.round(W * (W < 360 ? 0.94 : 0.42))), prX = 4, prY = ALT + 6;
    const head = dom.prancheta.querySelector('.arq-prancheta__head');
    let ph = 26;
    const corpo = [];
    if (!st.recolhida) {
      const lsDesc = M0.quebra(lg.briefing.texto, prW - 14, 1);
      corpo.push({ h: lsDesc.length * 10 + 4, draw: (y) => lsDesc.forEach((l, i) => esc(g, l, prX + 7, y + i * 10, '#4d4256')) });
      corpo.push({ h: 24, draw: (y) => {
        esc(g, 'Saldo', prX + 7, y, C0.cinzaE); esc(g, 'R$ ' + Math.round(state.saldo).toLocaleString('pt-BR'), prX + prW - 7, y, state.saldo < 100 ? C0.vermelhoE : C0.tinta, { alinha: 'd' });
        const k = state.orcamento ? Math.max(0, Math.min(1, state.saldo / state.orcamento)) : 0;
        R(g, prX + 7, y + 11, prW - 14, 6, C0.contorno); R(g, prX + 8, y + 12, prW - 16, 4, C0.cremeE); R(g, prX + 8, y + 12, Math.round((prW - 16) * k), 4, k <= 0.25 ? C0.vermelho : C0.verde);
      } });
      for (const m of metas) {
        const ls = M0.quebra(m.texto, prW - 44, 1);
        corpo.push({ h: ls.length * 10 + 3, draw: (y) => {
          R(g, prX + 7, y, 9, 9, C0.contorno); R(g, prX + 8, y + 1, 7, 7, m.ok ? C0.verdeC : C0.cremeC);
          if (m.ok) { R(g, prX + 9, y + 4, 1, 2, C0.verdeE); R(g, prX + 10, y + 5, 1, 2, C0.verdeE); R(g, prX + 11, y + 2, 1, 4, C0.verdeE); R(g, prX + 12, y + 1, 1, 2, C0.verdeE); }
          ls.forEach((l, i) => esc(g, l, prX + 20, y + 1 + i * 10, m.ok ? C0.verdeE : C0.tinta));
          esc(g, m.atual + '/' + m.total, prX + prW - 7, y + 1, C0.cinzaE, { alinha: 'd' });
        } });
      }
      ph += corpo.reduce((a, c) => a + c.h + 3, 0) + 6;
    }
    const maxH = H - prY - (st.modo ? 92 : 8);
    ph = Math.min(ph, Math.max(26, maxH));
    M0.caixa(g, prX, prY, prW, ph, C0.creme);
    painel([prX, prY, prW + 2, ph + 2]);
    R(g, prX + 2, prY + 2, prW - 4, 3, '#ec7a1c');
    esc(g, cabe('Prancheta do Cliente', prW - 60), prX + 7, prY + 9, C0.verdeE);
    esc(g, st.recolhida ? '+' : '-', prX + prW - 9, prY + 9, C0.tinta, { alinha: 'c' });
    esc(g, ok + '/' + metas.length, prX + prW - 18, prY + 9, C0.cinzaE, { alinha: 'd' });
    alvo([prX, prY, prW, 22], head);
    if (!st.recolhida) {
      g.save(); g.beginPath(); g.rect(prX + 2, prY + 24, prW - 4, ph - 28); g.clip();
      let y = prY + 26;
      for (const c of corpo) { c.draw(y); y += c.h + 3; }
      g.restore();
    }

    // 3. o balão de DICA (embaixo da prancheta)
    if (!dom.dicaBalao.hidden) {
      const dw = Math.min(prW + 30, W - 8), ls = M0.quebra(dom.dicaTexto.textContent, dw - 26, 1), dh = ls.length * 10 + 22, dy = Math.min(prY + ph + 6, H - dh - (st.modo ? 96 : 6));
      M0.caixa(g, prX, dy, dw, dh, '#fff6c8'); painel([prX, dy, dw + 2, dh + 2]);
      esc(g, 'DICA DO PROJETO', prX + 7, dy + 5, C0.amareloE);
      ls.forEach((l, i) => esc(g, l, prX + 7, dy + 16 + i * 10, C0.tinta));
      botao([prX + dw - 16, dy + 3, 13, 13], 'x', dom.dicaBalao.querySelector('button'), C0.creme);
    }

    // 4. o AVISO (no alto, no meio)
    if (!dom.avisoBox.hidden && dom.avisoBox.textContent) {
      const aw = Math.min(W - 16, 280), ls = M0.quebra(MGm().limpaTexto(dom.avisoBox.textContent), aw - 14, 1).slice(0, 3), ah = ls.length * 10 + 8, ax = Math.round((W - aw) / 2), ay = ALT + 8;
      const cor = /is-bad/.test(dom.avisoBox.className) ? C0.vermelhoC : /is-ok/.test(dom.avisoBox.className) ? C0.verdeC : C0.creme;
      M0.caixa(g, ax, ay, aw, ah, cor); ls.forEach((l, i) => esc(g, l, W / 2, ay + 4 + i * 10, C0.tinta, { alinha: 'c' }));
    }

    // 5. o CATÁLOGO (embaixo, no modo construção): categorias, ferramentas e os itens
    if (st.modo && !dom.dock.hidden) {
      const dw = Math.min(W - 8, 420), dx = Math.round((W - dw) / 2), duas = dw < 330, dh = duas ? 106 : 86, dy = H - dh - 4;
      M0.caixa(g, dx, dy, dw, dh, C0.creme); painel([dx, dy, dw + 2, dh + 2]);
      const abas = Array.from(dom.abas.children), fer = [dom.btnPincel, dom.btnDemolir, dom.btnGirar];
      // (tela estreita: as categorias numa linha e as ferramentas na outra)
      const fw = duas ? Math.floor((dw - 12 - (fer.length - 1) * 3) / fer.length) : 54, aw = Math.floor((dw - 12 - (duas ? 0 : fer.length * (fw + 3)) - (abas.length - 1) * 3) / abas.length);
      abas.forEach((b, i) => botao([dx + 6 + i * (aw + 3), dy + 5, aw, 16], b.textContent.replace('Paredes/Aberturas', 'Paredes'), b, /is-ativa/.test(b.className) ? C0.amarelo : C0.cremeC));
      fer.forEach((b, i) => botao(duas ? [dx + 6 + i * (fw + 3), dy + 25, fw, 16] : [dx + dw - 6 - (fer.length - i) * (fw + 3) + 3, dy + 5, fw, 16], i === 2 ? (dom.rotTxt.textContent || 'R').replace(/[↑→↓←]/g, '').trim() + ' (R)' : b.textContent, b, /is-ativa/.test(b.className) ? C0.verdeC : C0.cremeC));
      // os itens (cartões com o ícone em pixel, o nome e o preço); rola para o lado se não couber
      const cards = Array.from(dom.itens.children), cw = 66, cy = dy + (duas ? 46 : 26), chh = 55;
      const total = cards.length * (cw + 4), vis = dw - 12;
      PX.rolar = Math.max(0, Math.min(PX.rolar, Math.max(0, total - vis)));
      g.save(); g.beginPath(); g.rect(dx + 6, cy - 2, vis, chh + 4); g.clip();
      lg.catalogo.filter((i) => i.categoria === st.categoria).forEach((item, i) => {
        const b = cards[i]; if (!b) return;
        const x = dx + 6 + i * (cw + 4) - PX.rolar, sel = /is-sel/.test(b.className), caro = /is-caro/.test(b.className);
        const ap = PX.pressionado && PX.pressionado.el === b ? 1 : 0;
        M0.caixa(g, x, cy + ap, cw, chh - ap, sel ? C0.amarelo : caro ? '#d9cfc0' : C0.cremeC, { sombra: !ap });
        iconeItem(g, item.id, x + Math.round(cw / 2) - 16, cy + 4 + ap, 2);
        esc(g, cabe(item.nome, cw - 6), x + cw / 2, cy + 30 + ap, caro ? C0.cinzaE : C0.tinta, { alinha: 'c' });
        esc(g, 'R$ ' + item.preco, x + cw / 2, cy + 41 + ap, caro ? C0.vermelhoE : C0.verdeE, { alinha: 'c' });
        if (x + cw > dx + 6 && x < dx + 6 + vis) alvo([Math.max(x, dx + 6), cy, Math.min(cw, dx + 6 + vis - x), chh], b);
      });
      g.restore();
      if (total > vis) { const k = vis / total; R(g, dx + 6, dy + dh - 4, vis, 2, 'rgba(0,0,0,0.12)'); R(g, dx + 6 + (PX.rolar / total) * vis, dy + dh - 4, Math.max(10, vis * k), 2, C0.cinzaE); }
    }

    // 6. a caixa "Voltar para a Faculdade?" (escurece o resto)
    if (!dom.modal.hidden) {
      g.globalAlpha = 0.55; R(g, 0, 0, W, H, '#07040c'); g.globalAlpha = 1;
      painel([0, 0, W, H]);
      const mw = Math.min(W - 16, 260), texto = dom.modal.querySelector('p').textContent, ls = M0.quebra(texto, mw - 20, 1), mh = 40 + ls.length * 10 + 30, mx = Math.round((W - mw) / 2), my = Math.round((H - mh) / 2);
      M0.caixa(g, mx, my, mw, mh, C0.creme);
      esc(g, 'CASA EM REFORMA · SALA 8', mx + 10, my + 8, C0.cinzaE);
      esc(g, 'Voltar para a Faculdade?', mx + 10, my + 20, C0.verdeE);
      ls.forEach((l, i) => esc(g, l, mx + 10, my + 34 + i * 10, C0.tinta));
      const [bFicar, bSair] = dom.modal.querySelectorAll('button'), bw = Math.floor((mw - 26) / 2);
      botao([mx + 10, my + mh - 26, bw, 20], 'Continuar', bFicar, C0.verdeC);
      botao([mx + mw - 10 - bw, my + mh - 26, bw, 20], 'Sair', bSair, C0.vermelhoC);
    }
  }

  /* ---------------------------------------------------------------- o RESULTADO padrão ao entregar a obra */
  // ONDE AJUSTAR: o tempo-alvo da estrela "Velocidade" e a folga do orçamento (fração do orçamento que sobra)
  const ARQ_TEMPO_ALVO = 300, ARQ_FOLGA = 0.1;
  const FIG_ARQ = [
    { id: 'arq_planta', nome: 'Planta Baixa', raridade: 'comum', desenho: 'arq_planta', frase: 'O desenho visto de cima: paredes, portas e janelas na escala certa.', quando: 'Entregue uma reforma' },
    { id: 'arq_janela', nome: 'Janela de Luz', raridade: 'rara', desenho: 'arq_janela', frase: 'Luz natural deixa o ambiente acolhedor e economiza energia.', quando: 'Entregue rápido' },
    { id: 'arq_sofa', nome: 'Sofá Aconchegante', raridade: 'rara', desenho: 'arq_sofa', frase: 'Bom projeto é o que cabe no orçamento e no gosto do cliente.', quando: 'Entregue com folga no orçamento' },
    { id: 'arq_ouro', nome: 'Arquiteto de Ouro', raridade: 'lendaria', desenho: 'arq_ouro', frase: 'Todas as metas, rápido e dentro do orçamento: obra perfeita!', quando: 'Faça um PERFEITO! (3 estrelas)' },
  ];
  let FIGS_ARQ = null, inicioObra = null;
  function figuras() {
    const M0 = MGm(); if (!M0) return null;
    if (FIGS_ARQ) return FIGS_ARQ;
    const f16 = M0.fig16;
    Object.assign(M0.figuras, {
      arq_planta: f16((r) => { r(1, 1, 14, 14, '#e8f0f8'); for (let i = 1; i < 15; i += 3) { r(i, 1, 1, 14, '#c9dbea'); r(1, i, 14, 1, '#c9dbea'); } r(2, 2, 12, 1, '#2c5aa8'); r(2, 2, 1, 12, '#2c5aa8'); r(2, 13, 12, 1, '#2c5aa8'); r(13, 2, 1, 12, '#2c5aa8'); r(8, 2, 1, 7, '#2c5aa8'); r(2, 8, 4, 1, '#2c5aa8'); r(9, 9, 4, 1, '#2c5aa8'); r(5, 13, 3, 1, '#e8f0f8'); }),
      arq_janela: f16((r, ln, t) => { r(2, 1, 12, 13, '#5d4229'); r(3, 2, 10, 11, '#9bd1f2'); r(8, 2, 1, 11, '#5d4229'); r(3, 7, 10, 1, '#5d4229'); r(4, 3, 2, 1, '#ffffff'); r(1, 14, 14, 2, '#c9884f'); if (Math.floor(t * 2) % 2) r(10, 4, 2, 2, '#ffe27a'); }),
      arq_sofa: f16((r) => { r(1, 5, 14, 8, '#1b1422'); r(2, 6, 12, 5, '#0f7a50'); r(1, 8, 3, 6, '#0b5a3c'); r(12, 8, 3, 6, '#0b5a3c'); r(4, 9, 8, 3, '#7ee0a1'); r(5, 7, 3, 2, '#ec7a1c'); r(2, 14, 1, 2, '#563216'); r(13, 14, 1, 2, '#563216'); }),
      arq_ouro: f16((r, ln, t) => { r(2, 6, 12, 9, '#f6c443'); r(3, 7, 10, 7, '#ffe27a'); r(1, 5, 14, 2, '#d6812a'); ln(1, 5, 8, 0, '#d6812a'); ln(15, 5, 8, 0, '#d6812a'); r(7, 9, 2, 5, '#c99a12'); r(4, 8, 2, 2, '#ffffff'); r(10, 8, 2, 2, '#ffffff'); if (Math.floor(t * 3) % 2) { r(0, 1, 1, 1, '#ffffff'); r(15, 2, 1, 1, '#ffffff'); } }),
    });
    FIGS_ARQ = M0.Colecao('trivento-figurinhas-arq', FIG_ARQ);
    M0.registraEstrelas(() => (M0.melhor('arq_reforma') || {}).estrelas || 0);
    return FIGS_ARQ;
  }
  function mostrarResultado(saldo) {
    const M0 = MGm(), lg = L(); if (!M0 || !lg) return;
    const col = figuras(), C0 = M0.COR, Px0 = DLm.Bio && DLm.Bio.Px;
    const metas = lg.getChecklist(), ok = metas.filter((m) => m.ok).length, orc = lg.getState().orcamento;
    const tempo = inicioObra ? (performance.now() - inicioObra) / 1000 : 0;
    const rapido = tempo > 0 && tempo <= ARQ_TEMPO_ALVO, folga = saldo != null ? saldo : lg.getState().saldo, dentro = folga >= orc * ARQ_FOLGA;
    const linhas = [
      { icone: 'estrela', nome: 'Metas cumpridas', valor: ok + '/' + metas.length, ok: ok === metas.length },
      { icone: 'relogio', nome: 'Velocidade', valor: M0.minSeg(tempo * 1000), ok: rapido },
      { icone: 'dinheiro', nome: 'Dentro do orçamento', valor: 'R$ ' + Math.round(folga).toLocaleString('pt-BR'), ok: dentro },
    ];
    const est = 1 + (rapido ? 1 : 0) + (dentro ? 1 : 0), antes = M0.melhor('arq_reforma'), nivelAntes = M0.nivel();
    const recorde = !antes || est > antes.estrelas || (est === antes.estrelas && antes.tempo_ms && tempo * 1000 < antes.tempo_ms);
    M0.salvaResultado({ minigame: 'arq_reforma', fase: 0, tempo_ms: tempo * 1000, estrelas: est, xp: 0 });
    M0.gravaMelhor('arq_reforma', { estrelas: est, xp: 0, tempo_ms: tempo * 1000 });
    const cands = [est === 3 && 'arq_ouro', dentro && 'arq_sofa', rapido && 'arq_janela', 'arq_planta'].filter(Boolean);
    const fid = cands.find((x) => !col.tem(x)) || cands[0], figura = FIG_ARQ.find((f) => f.id === fid), nova = col.ganha(fid);
    const avisos = [{ texto: 'Sobrou R$ ' + Math.round(folga).toLocaleString('pt-BR') + ' de R$ ' + orc.toLocaleString('pt-BR') + ' (a meta é sobrar ' + Math.round(ARQ_FOLGA * 100) + '%).', cor: C0.cinzaE }];
    if (!col.tem('arq_ouro') && est < 3) avisos.push({ texto: 'Figurinha LENDÁRIA: só no PERFEITO! (3 estrelas)', cor: Px0 ? Px0.c('e') : C0.laranja });
    const game = DLm.game;
    M0.abrir(game, M0.telaResultado({ titulo: ['Obra entregue · Arquitetura', 'Obra entregue'], linhas, estrelas: est, avisos, nivelAntes, nivelDepois: M0.nivel(),
      rodape: [{ texto: 'Reforma · ' + M0.minSeg(tempo * 1000) + ' · ' + (recorde ? 'RECORDE!' : 'melhor: ' + antes.estrelas + ' estrelas'), cor: recorde && Px0 ? Px0.c('h') : C0.tinta, ponto: '#ec7a1c' }],
      continuar: () => M0.ir(M0.telaFigurinha({ figura, nova, botoes: [{ rotulo: 'Fechar', icone: 'voltar', principal: true, acao: () => M0.fechar() }] })) }),
      { rotulo: 'Resultado da Arquitetura', placar: est });
    inicioObra = null;
  }

  Arq.UI = {
    abrir,
    fechar,
    atualizar,
    setModoConstrucao,
    rotacionar,
    mostrarDica,
    pedirSaida,
    entregar,
    aviso,
    key,
    get aberto() { return st.aberto; },
  };
})();
