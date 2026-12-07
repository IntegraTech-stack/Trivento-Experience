/* Trivento Experience — Task 1 de ADS: Code Review Rápido (Caça ao Erro Visual).
   Aberto pelo notebook da Sala de ADS (faculdade-salas.js → DL.Minigame.abrir('ads_codereview')). */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  const ID = 'ads_codereview';
  const TITULO = 'Code Review Rápido';

  const ARQUIVOS = [
    {
      nome: '01_autenticacao.js',
      objetivo: 'Validar acesso de estudante no portal acadêmico',
      linhas: [
        { codigo: 'function podeAcessarPortal(usuario) {' },
        { codigo: '  if (!usuario) return false;' },
        {
          codigo: '  if (usuario.perfil = "aluno") {',
          erro: true,
          corrigido: '  if (usuario.perfil === "aluno") {',
          dica: 'Verifique o operador de comparação na linha 3: "=" atribui valor em vez de comparar.',
          explicacao: 'Usar "=" dentro do if sobrescreve usuario.perfil com "aluno" e sempre resulta em verdadeiro. O correto é "===".',
          opcoes: [
            { texto: 'if (usuario.perfil === "aluno") {', certa: true },
            { texto: 'if (usuario.perfil = "estudante") {', certa: false },
            { texto: 'if (usuario.perfil !== usuario) {', certa: false },
          ],
        },
        { codigo: '    return usuario.ativo === true;' },
        { codigo: '  }' },
        { codigo: '  return false;' },
        { codigo: '}' },
      ],
    },
    {
      nome: '02_desconto.js',
      objetivo: 'Calcular bolsa de 20% para média >= 8.5',
      linhas: [
        { codigo: 'function calcularMensalidade(valor, media) {' },
        { codigo: '  let final = valor;' },
        {
          codigo: '  if (media > 8.5) {',
          erro: true,
          corrigido: '  if (media >= 8.5) {',
          dica: 'Atenção à regra de negócio na linha 3: quem tira exatamente 8.5 também ganha bolsa!',
          explicacao: 'Com ">" o aluno que tirou 8.5 ficaria de fora. O operador ">=" inclui o valor limite.',
          opcoes: [
            { texto: 'if (media >= 8.5) {', certa: true },
            { texto: 'if (media < 8.5) {', certa: false },
            { texto: 'if (media == 8.0) {', certa: false },
          ],
        },
        {
          codigo: '    final = valor * 0.20;',
          erro: true,
          corrigido: '    final = valor * 0.80;',
          dica: 'Na linha 4, 20% de desconto não significa pagar só 20% do valor total.',
          explicacao: 'Descontar 20% significa cobrar 80% (valor * 0.80), e não 20% (valor * 0.20).',
          opcoes: [
            { texto: 'final = valor * 0.80;', certa: true },
            { texto: 'final = valor + 0.20;', certa: false },
            { texto: 'final = valor / 0.20;', certa: false },
          ],
        },
        { codigo: '  }' },
        { codigo: '  return Number(final.toFixed(2));' },
        { codigo: '}' },
      ],
    },
    {
      nome: '03_fila_pedidos.js',
      objetivo: 'Somar os itens válidos de um carrinho',
      linhas: [
        { codigo: 'function somarItens(itens) {' },
        { codigo: '  let total = 0;' },
        {
          codigo: '  for (let i = 0; i <= itens.length; i++) {',
          erro: true,
          corrigido: '  for (let i = 0; i < itens.length; i++) {',
          dica: 'Olhe o limite do laço na linha 3: índices de array vão de 0 até length - 1.',
          explicacao: 'Usar "<=" acessa itens[itens.length], que é undefined e quebra ao ler .preco.',
          opcoes: [
            { texto: 'for (let i = 0; i < itens.length; i++) {', certa: true },
            { texto: 'for (let i = 1; i <= itens.length; i++) {', certa: false },
            { texto: 'for (let i = 0; i > itens.length; i++) {', certa: false },
          ],
        },
        { codigo: '    if (itens[i].preco > 0) total += itens[i].preco;' },
        { codigo: '  }' },
        {
          codigo: '  return itens;',
          erro: true,
          corrigido: '  return total;',
          dica: 'Confira o valor retornado na linha 6: a função deve devolver a soma calculada.',
          explicacao: 'Retornar "itens" devolve o array original em vez da soma acumulada em "total".',
          opcoes: [
            { texto: 'return total;', certa: true },
            { texto: 'return i;', certa: false },
            { texto: 'return 0;', certa: false },
          ],
        },
        { codigo: '}' },
      ],
    },
  ];

  let painel = null;
  let conteudo = null;
  let game = null;
  let fase = 'fechado';
  let arquivoIdx = 0;
  let linhaSelecionada = null;
  let linhaDica = null;
  let dicaAberta = false;
  let corrigidos = new Set();
  let tentativas = 0;
  let errosTentativa = 0;
  let inicioMs = 0;
  let feedback = { tipo: '', texto: '' };

  DL.Minigames = DL.Minigames || {};
  DL.Minigames[ID] = {
    titulo: TITULO,
    curso: 'ads',
    ranking: false,
    abrir: (jogo) => abrir(jogo),
    aberto: () => fase !== 'fechado',
  };

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
  const som = (nome) => { try { if (DL.sfx && DL.sfx[nome]) DL.sfx[nome](); } catch (e) { /* sem som */ } };

  const totalErros = () => ARQUIVOS.reduce((acc, arq) => acc + arq.linhas.filter((l) => l.erro).length, 0);
  const chaveLinha = (aIdx, lIdx) => aIdx + ':' + lIdx;

  function destacarSintaxe(codigo) {
    let html = esc(codigo);
    html = html.replace(/(&quot;[^&]*&quot;)/g, '<span class="tok-str">$1</span>');
    html = html.replace(/\b(function|return|if|let|const|for|true|false)\b/g, '<span class="tok-kw">$1</span>');
    html = html.replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="tok-num">$1</span>');
    html = html.replace(/(===|!==|&lt;=|&gt;=|\+=|\+\+|&lt;|&gt;|=)/g, '<span class="tok-op">$1</span>');
    return html;
  }

  const HTML = `
  <div id="adscrPanel" class="panel adscr" role="dialog" aria-modal="true" aria-labelledby="adscrTitulo">
    <section class="adscr__box" id="adscrBox">
      <header class="adscr__head">
        <div class="adscr__titulo">
          <span class="adscr__marca">Desafio · ADS · Serra Dourada</span>
          <h2 id="adscrTitulo">${TITULO}</h2>
        </div>
        <div class="adscr__head-acoes">
          <button id="adscrDicaBtn" class="adscr__dica-btn" type="button" aria-label="Dica" title="Pedir uma dica">? <span>Dica</span></button>
          <button id="adscrFechar" class="adscr__fechar" type="button" aria-label="Fechar">Fechar <kbd>Esc</kbd></button>
        </div>
      </header>
      <div class="adscr__progresso" id="adscrProgresso">
        <div class="adscr__barra" aria-hidden="true"><div class="adscr__barra-fill" id="adscrBarraFill"></div></div>
        <span class="adscr__status-txt" id="adscrStatusTxt">0 / ${totalErros()} bugs</span>
      </div>
      <div class="adscr__dica-balao" id="adscrDicaBalao" role="status" hidden>
        <span class="adscr__dica-icone" aria-hidden="true">?</span>
        <div id="adscrDicaTexto"></div>
        <button id="adscrDicaFechar" class="adscr__dica-fechar" type="button" aria-label="Fechar dica">×</button>
      </div>
      <div id="adscrConteudo" class="adscr__conteudo"></div>
    </section>
  </div>`;

  function montar() {
    if (painel) return;
    document.body.insertAdjacentHTML('beforeend', HTML);
    painel = $('adscrPanel');
    conteudo = $('adscrConteudo');
    $('adscrFechar').onclick = fechar;
    $('adscrDicaBtn').onclick = alternarDica;
    $('adscrDicaFechar').onclick = esconderDica;
    painel.addEventListener('click', (ev) => {
      if (ev.target === painel) fechar();
    });
    window.addEventListener('keydown', onKeyDown);
  }

  function onKeyDown(ev) {
    if (fase === 'fechado') return;
    if (ev.key === 'Escape') {
      ev.preventDefault();
      fechar();
    } else if (ev.key === 'Enter' && (fase === 'inicio' || fase === 'fim')) {
      const btn = conteudo && conteudo.querySelector('[data-primario]');
      if (btn) { ev.preventDefault(); btn.click(); }
    }
  }

  function abrir(jogo) {
    montar();
    game = jogo || DL.game || null;
    if (game) {
      game.locked = true;
      if (game.keys) game.keys.clear();
    }
    painel.classList.add('is-open');
    telaInicio();
  }

  function fechar() {
    if (!painel || fase === 'fechado') return;
    fase = 'fechado';
    esconderDica();
    painel.classList.remove('is-open');
    if (game) game.locked = false;
  }

  function atualizarProgresso() {
    const total = totalErros();
    const feitos = corrigidos.size;
    const pct = total ? Math.round((feitos / total) * 100) : 0;
    const fill = $('adscrBarraFill');
    const txt = $('adscrStatusTxt');
    if (fill) fill.style.width = pct + '%';
    if (txt) txt.textContent = `${feitos} / ${total} bugs corrigidos`;
  }

  function esconderDica() {
    dicaAberta = false;
    linhaDica = null;
    const balao = $('adscrDicaBalao');
    const btn = $('adscrDicaBtn');
    if (balao) balao.hidden = true;
    if (btn) btn.classList.remove('is-ativo');
    if (fase === 'jogo') renderEditor();
  }

  function alternarDica() {
    if (dicaAberta) return esconderDica();
    dicaAberta = true;
    const balao = $('adscrDicaBalao');
    const txt = $('adscrDicaTexto');
    const btn = $('adscrDicaBtn');
    if (fase === 'inicio') {
      txt.textContent = 'Leia cada linha com calma: procure operadores errados (= em vez de ===), limites de loop e variáveis de retorno.';
      linhaDica = null;
    } else if (fase === 'fim') {
      txt.textContent = 'Todos os bugs foram corrigidos! Você pode jogar novamente ou voltar à sala de ADS.';
      linhaDica = null;
    } else {
      const arq = ARQUIVOS[arquivoIdx];
      const pendente = arq.linhas.findIndex((l, idx) => l.erro && !corrigidos.has(chaveLinha(arquivoIdx, idx)));
      if (pendente >= 0) {
        linhaDica = pendente;
        txt.textContent = arq.linhas[pendente].dica;
      } else {
        linhaDica = null;
        txt.textContent = 'Este arquivo já está limpo! Clique em "Avançar arquivo" para revisar o próximo.';
      }
      renderEditor();
    }
    if (balao) balao.hidden = false;
    if (btn) btn.classList.add('is-ativo');
    som('blip');
  }

  function telaInicio() {
    fase = 'inicio';
    corrigidos = new Set();
    arquivoIdx = 0;
    linhaSelecionada = null;
    tentativas = 0;
    errosTentativa = 0;
    feedback = { tipo: '', texto: '' };
    esconderDica();
    atualizarProgresso();

    conteudo.innerHTML = `
      <div class="adscr__card">
        <h3>Bem-vindo ao Code Review do Laboratório de ADS</h3>
        <p>Antes de publicar o sistema acadêmico, você precisa revisar <strong>${ARQUIVOS.length} arquivos</strong> e corrigir <strong>${totalErros()} bugs</strong> escondidos no código.</p>
        <ol class="adscr__passos">
          <li><strong>Inspecione o editor:</strong> leia as linhas numeradas no painel estilo VS Code.</li>
          <li><strong>Toque na linha suspeita:</strong> ao clicar em uma linha com erro, escolha a correção certa no menu rápido.</li>
          <li><strong>Precisa de ajuda?</strong> clique no botão <strong>[ ? Dica ]</strong> no topo para iluminar a linha que merece atenção.</li>
        </ol>
        <div class="adscr__acoes">
          <button type="button" class="adscr__btn" id="adscrComecar" data-primario>Iniciar Code Review <kbd>Enter</kbd></button>
        </div>
      </div>`;
    $('adscrComecar').onclick = iniciarJogo;
    $('adscrComecar').focus({ preventScroll: true });
  }

  function iniciarJogo() {
    fase = 'jogo';
    inicioMs = Date.now();
    arquivoIdx = 0;
    linhaSelecionada = null;
    feedback = { tipo: '', texto: '' };
    esconderDica();
    atualizarProgresso();
    renderEditor();
  }

  function arquivoConcluido(aIdx) {
    return ARQUIVOS[aIdx].linhas.every((l, idx) => !l.erro || corrigidos.has(chaveLinha(aIdx, idx)));
  }

  function renderEditor() {
    const arq = ARQUIVOS[arquivoIdx];
    const pendentesArq = arq.linhas.filter((l, idx) => l.erro && !corrigidos.has(chaveLinha(arquivoIdx, idx))).length;
    const concluido = pendentesArq === 0;

    const tabsHtml = ARQUIVOS.map((a, idx) => {
      const ok = arquivoConcluido(idx);
      const cls = ['adscr__tab', idx === arquivoIdx ? 'is-atual' : '', ok ? 'is-ok' : ''].filter(Boolean).join(' ');
      return `<span class="${cls}">${ok ? '✓ ' : ''}${esc(a.nome)}</span>`;
    }).join('');

    const linhasHtml = arq.linhas.map((l, idx) => {
      const chave = chaveLinha(arquivoIdx, idx);
      const jaCorrigida = corrigidos.has(chave);
      const textoCodigo = jaCorrigida ? l.corrigido : l.codigo;
      const cls = [
        'adscr__linha',
        linhaSelecionada === idx ? 'is-selecionada' : '',
        linhaDica === idx && !jaCorrigida ? 'is-dica' : '',
        jaCorrigida ? 'is-corrigida' : '',
      ].filter(Boolean).join(' ');
      const badge = jaCorrigida ? '<span class="adscr__badge adscr__badge--ok">Corrigida</span>' : '';
      return `<button type="button" class="${cls}" data-linha="${idx}" aria-label="Linha ${idx + 1}">
        <span class="adscr__num">${idx + 1}</span>
        <code class="adscr__codigo">${destacarSintaxe(textoCodigo)}</code>
        ${badge}
      </button>`;
    }).join('');

    let painelHtml = '';
    if (concluido) {
      const ultimo = arquivoIdx === ARQUIVOS.length - 1;
      painelHtml = `
        <h4>Arquivo aprovado!</h4>
        <p class="adscr__painel-sub">Todos os bugs de <strong>${esc(arq.nome)}</strong> foram corrigidos.</p>
        <div class="adscr__feedback" data-tipo="ok">${esc(feedback.texto || 'Código limpo e pronto para o próximo passo.')}</div>
        <button type="button" class="adscr__btn adscr__btn--verde" id="adscrProximoArq" data-primario>
          ${ultimo ? 'Concluir Code Review' : 'Avançar arquivo →'}
        </button>`;
    } else if (linhaSelecionada !== null && arq.linhas[linhaSelecionada] && arq.linhas[linhaSelecionada].erro && !corrigidos.has(chaveLinha(arquivoIdx, linhaSelecionada))) {
      const linhaObj = arq.linhas[linhaSelecionada];
      const opcoesHtml = linhaObj.opcoes.map((op, i) => `
        <button type="button" class="adscr__opcao" data-opcao="${i}">
          <code>${destacarSintaxe(op.texto)}</code>
        </button>`).join('');
      painelHtml = `
        <h4>Correção · Linha ${linhaSelecionada + 1}</h4>
        <p class="adscr__painel-sub">Escolha a substituição correta para esta linha:</p>
        <div class="adscr__opcoes-lista">${opcoesHtml}</div>
        <div class="adscr__feedback" data-tipo="${esc(feedback.tipo)}" ${feedback.texto ? '' : 'hidden'}>${esc(feedback.texto)}</div>`;
    } else {
      painelHtml = `
        <h4>Inspeção rápida</h4>
        <p class="adscr__painel-sub">Toque diretamente na linha com erro no editor ao lado para abrir as opções de correção.</p>
        <div class="adscr__feedback" data-tipo="${esc(feedback.tipo)}" ${feedback.texto ? '' : 'hidden'}>${esc(feedback.texto)}</div>`;
    }

    conteudo.innerHTML = `
      <div class="adscr__workspace">
        <div class="adscr__editor">
          <div class="adscr__tabs" role="tablist" aria-label="Arquivos do review">${tabsHtml}</div>
          <div class="adscr__editor-meta">
            <span>Objetivo: <strong>${esc(arq.objetivo)}</strong></span>
            <span>${pendentesArq} bug(s) restante(s)</span>
          </div>
          <div class="adscr__linhas">${linhasHtml}</div>
        </div>
        <aside class="adscr__painel-opcoes" aria-live="polite">
          ${painelHtml}
        </aside>
      </div>`;

    conteudo.querySelectorAll('[data-linha]').forEach((btn) => {
      btn.onclick = () => selecionarLinha(Number(btn.dataset.linha), btn);
    });
    conteudo.querySelectorAll('[data-opcao]').forEach((btn) => {
      btn.onclick = () => aplicarOpcao(Number(btn.dataset.opcao), btn);
    });
    const prox = $('adscrProximoArq');
    if (prox) prox.onclick = avancarArquivo;
  }

  function selecionarLinha(idx, btnEl) {
    const arq = ARQUIVOS[arquivoIdx];
    const linha = arq.linhas[idx];
    const chave = chaveLinha(arquivoIdx, idx);

    if (corrigidos.has(chave)) {
      linhaSelecionada = null;
      feedback = { tipo: 'ok', texto: `Linha ${idx + 1} já foi corrigida.` };
      renderEditor();
      return;
    }

    if (!linha.erro) {
      linhaSelecionada = null;
      feedback = { tipo: 'info', texto: `Linha ${idx + 1} está correta! Procure em outra linha.` };
      som('blip');
      renderEditor();
      const novoBtn = conteudo.querySelector(`[data-linha="${idx}"]`);
      if (novoBtn) novoBtn.classList.add('is-erro-shake');
      return;
    }

    linhaSelecionada = idx;
    feedback = { tipo: '', texto: '' };
    som('blip');
    renderEditor();
  }

  function aplicarOpcao(opIdx, btnEl) {
    const arq = ARQUIVOS[arquivoIdx];
    const linha = arq.linhas[linhaSelecionada];
    const opcao = linha && linha.opcoes[opIdx];
    if (!opcao) return;

    tentativas += 1;
    if (opcao.certa) {
      corrigidos.add(chaveLinha(arquivoIdx, linhaSelecionada));
      if (linhaDica === linhaSelecionada) esconderDica();
      linhaSelecionada = null;
      feedback = { tipo: 'ok', texto: linha.explicacao };
      atualizarProgresso();
      som('ok');
      renderEditor();
    } else {
      errosTentativa += 1;
      feedback = { tipo: 'erro', texto: 'Essa opção ainda mantém um erro. Observe bem a lógica da linha.' };
      som('erro');
      renderEditor();
      const alvo = conteudo.querySelector(`[data-opcao="${opIdx}"]`);
      if (alvo) alvo.classList.add('is-errada');
    }
  }

  function avancarArquivo() {
    esconderDica();
    if (arquivoIdx < ARQUIVOS.length - 1) {
      arquivoIdx += 1;
      linhaSelecionada = null;
      feedback = { tipo: '', texto: '' };
      som('blip');
      renderEditor();
    } else {
      telaFim();
    }
  }

  function telaFim() {
    fase = 'fim';
    esconderDica();
    const segs = Math.max(1, Math.round((Date.now() - inicioMs) / 1000));
    const precisao = tentativas > 0 ? Math.max(0, Math.round(((tentativas - errosTentativa) / tentativas) * 100)) : 100;

    conteudo.innerHTML = `
      <div class="adscr__card">
        <h3>Code Review Aprovado!</h3>
        <p>Você revisou todos os arquivos da sala de ADS e garantiu código limpo e seguro antes do deploy.</p>
        <div class="adscr__resumo-grid">
          <div class="adscr__metrica"><b>${corrigidos.size}/${totalErros()}</b><span>Bugs corrigidos</span></div>
          <div class="adscr__metrica"><b>${precisao}%</b><span>Precisão</span></div>
          <div class="adscr__metrica"><b>${segs}s</b><span>Tempo total</span></div>
        </div>
        <div class="adscr__acoes">
          <button type="button" class="adscr__btn adscr__btn--ghost" id="adscrSair">Voltar à sala</button>
          <button type="button" class="adscr__btn" id="adscrDeNovo" data-primario>Jogar de novo <kbd>Enter</kbd></button>
        </div>
      </div>`;
    $('adscrSair').onclick = fechar;
    $('adscrDeNovo').onclick = telaInicio;
    $('adscrDeNovo').focus({ preventScroll: true });
    som('ok');
  }
})();
