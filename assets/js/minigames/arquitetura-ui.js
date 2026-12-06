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
  }

  function fechar() {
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

  window.addEventListener('arqobra:entregue', () => {
    if (!st.aberto) return;
    if (st.dom) st.dom.dicaBalao.hidden = true;
    atualizar();
    atualizarModo();
  });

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
