/* Trivento Experience — minigame de ADS "Fluxograma lógico" (Task 3 da sala de ADS).

   O jogador monta um fluxograma: arrasta blocos lógicos coloridos (Processar, Se / Senão, Loop, Entrada) da
   bandeja para os espaços vazios e aperta "Executar". A energia sai do Início e corre pelas setas, um teste de
   cada vez (ex.: cartão válido e cartão inválido); se chega num espaço vazio ou num bloco errado, para ali e
   explica o porquê. Com todos os testes passando, a fase é vencida (1 a 3 estrelas: dicas usadas e execuções
   com erro tiram estrelas).

   Interação: arrastar e soltar (mouse e toque, Pointer Events) ou tocar no bloco e depois no espaço (também
   com Tab + Enter). Tocar num bloco já colocado devolve ele à bandeja. Botão [?] Dica: destaca o próximo
   espaço obrigatório do fluxo e o bloco que vai nele, com um balão explicando.

   Janela própria (como era o antigo agro-drone.js): DL.Minigames.ads_fluxograma = { titulo, curso, abrir, aberto },
   aberta pelo notebook da 4ª fileira da Sala 1 (faculdade-salas.js → DL.Minigame.abrir('ads_fluxograma')).
   Cores: as da Serra Dourada (trivento.css). Progresso (estrelas por fase) no localStorage. */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});
  const ID = 'ads_fluxograma', TITULO = 'Fluxograma lógico';
  const KEY = 'trivento-ads-fluxograma';
  const SVGNS = 'http://www.w3.org/2000/svg';

  /* ================================================================ os blocos */
  const TIPOS = {
    proc: { nome: 'Processar', desc: 'uma ação que o sistema executa' },
    dec: { nome: 'Se / Senão', desc: 'uma pergunta com dois caminhos: Sim ou Não' },
    loop: { nome: 'Loop', desc: 'repete um trecho enquanto houver o que repetir' },
    io: { nome: 'Entrada', desc: 'o sistema lê um dado (cartão, senha...)' },
  };
  // metade da largura e da altura de cada forma, em unidades do desenho (viewBox de 400 de largura)
  const MEIO = { term: [46, 14], proc: [64, 17], io: [66, 17], dec: [75, 22], loop: [74, 18], slot: [68, 18] };

  /* ================================================================ as fases
     nós: { id, tipo, texto, x, y } fixos, ou { id, espera: idDoBloco, x, y, dica } = espaço vazio
     arestas: { de, para, pts: [[x, y]...], rotulo?, lx?, ly? }   largura do desenho: 400, ou fase.largura   cenarios: o caminho da energia em cada teste */
  const FASES = [
    {
      titulo: 'Catraca da faculdade',
      missao: 'Monte a rotina que libera a catraca só para quem tem cartão válido.',
      altura: 345,
      nos: [
        { id: 'ini', tipo: 'term', texto: 'Início', x: 200, y: 26 },
        { id: 'a', espera: 'ler', x: 200, y: 88, dica: 'Antes de decidir qualquer coisa, a catraca precisa LER um dado do aluno: é um bloco de Entrada.' },
        { id: 'b', espera: 'valido', x: 200, y: 166, dica: 'Aqui o fluxo se divide em Sim e Não: é uma decisão (Se / Senão) sobre o cartão.' },
        { id: 'c', espera: 'liberar', x: 92, y: 248, dica: 'No caminho do "Sim" o cartão é válido: a ação é abrir a passagem.' },
        { id: 'd', tipo: 'proc', texto: 'Mostrar "Acesso\nnegado"', x: 308, y: 248 },
        { id: 'fim', tipo: 'term', texto: 'Fim', x: 200, y: 322 },
      ],
      arestas: [
        { de: 'ini', para: 'a', pts: [[200, 40], [200, 66]] },
        { de: 'a', para: 'b', pts: [[200, 106], [200, 144]] },
        { de: 'b', para: 'c', pts: [[125, 166], [92, 166], [92, 226]], rotulo: 'Sim', lx: 108, ly: 158 },
        { de: 'b', para: 'd', pts: [[275, 166], [308, 166], [308, 226]], rotulo: 'Não', lx: 292, ly: 158 },
        { de: 'c', para: 'fim', pts: [[92, 266], [92, 322], [154, 322]] },
        { de: 'd', para: 'fim', pts: [[308, 266], [308, 322], [246, 322]] },
      ],
      cenarios: [
        { nome: 'Cartão válido', caminho: ['ini', 'a', 'b', 'c', 'fim'] },
        { nome: 'Cartão inválido', caminho: ['ini', 'a', 'b', 'd', 'fim'] },
      ],
      blocos: [
        { id: 'ler', tipo: 'io', texto: 'Ler o cartão\ndo aluno' },
        { id: 'valido', tipo: 'dec', texto: 'Cartão\nválido?' },
        { id: 'liberar', tipo: 'proc', texto: 'Liberar a\ncatraca' },
        { id: 'x-desligar', tipo: 'proc', texto: 'Desligar a\ncatraca' },
        { id: 'x-chuva', tipo: 'dec', texto: 'Está\nchovendo?' },
        { id: 'x-repetir', tipo: 'loop', texto: 'Repetir\n10 vezes' },
      ],
    },
    {
      titulo: 'Pedidos da lanchonete',
      missao: 'O caixa atende a fila inteira: calcula cada pedido e só manda para a cozinha o que foi pago.',
      altura: 425,
      nos: [
        { id: 'ini', tipo: 'term', texto: 'Início', x: 200, y: 26 },
        { id: 'L', espera: 'cada', x: 200, y: 88, dica: 'O caixa atende VÁRIOS pedidos, um de cada vez: a rotina começa com um Loop que percorre a fila.' },
        { id: 'P', espera: 'total', x: 200, y: 160, dica: 'Para cada pedido, primeiro o sistema faz uma conta: um bloco Processar.' },
        { id: 'D', espera: 'pago', x: 200, y: 236, dica: 'Depois do total, o fluxo se divide em Sim e Não: o pagamento foi aprovado?' },
        { id: 'S', espera: 'cozinha', x: 92, y: 312, dica: 'Pagamento aprovado (Sim): o pedido segue para ser preparado.' },
        { id: 'N', tipo: 'proc', texto: 'Avisar o\ncliente', x: 308, y: 312 },
        { id: 'fim', tipo: 'term', texto: 'Fim', x: 200, y: 398 },
      ],
      arestas: [
        { de: 'ini', para: 'L', pts: [[200, 40], [200, 66]] },
        { de: 'L', para: 'P', pts: [[200, 106], [200, 138]], rotulo: 'Próximo', lx: 236, ly: 124 },
        { de: 'P', para: 'D', pts: [[200, 178], [200, 214]] },
        { de: 'D', para: 'S', pts: [[125, 236], [92, 236], [92, 290]], rotulo: 'Sim', lx: 108, ly: 228 },
        { de: 'D', para: 'N', pts: [[275, 236], [308, 236], [308, 290]], rotulo: 'Não', lx: 292, ly: 228 },
        { de: 'S', para: 'L', pts: [[92, 330], [92, 356], [20, 356], [20, 88], [126, 88]] },
        { de: 'N', para: 'L', pts: [[308, 330], [308, 356], [20, 356], [20, 88], [126, 88]] },
        { de: 'L', para: 'fim', pts: [[274, 88], [384, 88], [384, 398], [246, 398]], rotulo: 'Fila vazia', lx: 330, ly: 80 },
      ],
      cenarios: [
        { nome: 'Pedido pago', caminho: ['ini', 'L', 'P', 'D', 'S', 'L', 'fim'] },
        { nome: 'Pagamento recusado', caminho: ['ini', 'L', 'P', 'D', 'N', 'L', 'fim'] },
      ],
      blocos: [
        { id: 'cada', tipo: 'loop', texto: 'Para cada pedido\nda fila' },
        { id: 'total', tipo: 'proc', texto: 'Calcular o\ntotal' },
        { id: 'pago', tipo: 'dec', texto: 'Pagamento\naprovado?' },
        { id: 'cozinha', tipo: 'proc', texto: 'Enviar para\na cozinha' },
        { id: 'x-senha', tipo: 'loop', texto: 'Enquanto a\nsenha errar' },
        { id: 'x-cartao', tipo: 'dec', texto: 'Cartão\nválido?' },
        { id: 'x-ler', tipo: 'io', texto: 'Ler o cartão\ndo aluno' },
        { id: 'x-fechar', tipo: 'proc', texto: 'Fechar a\nlanchonete' },
      ],
    },
    {
      titulo: 'Login no portal do aluno',
      missao: 'O aluno tem 3 tentativas para acertar a senha; depois disso, a conta é bloqueada.',
      altura: 462, largura: 420,
      nos: [
        { id: 'ini', tipo: 'term', texto: 'Início', x: 200, y: 26 },
        { id: 'Z', tipo: 'proc', texto: 'tentativas = 0', x: 200, y: 84 },
        { id: 'L', espera: 'enquanto', x: 200, y: 150, dica: 'O aluno pode tentar até 3 vezes: um Loop repete a leitura enquanto ainda houver tentativas.' },
        { id: 'I', espera: 'ler', x: 200, y: 220, dica: 'Dentro do loop, primeiro o portal LÊ o que o aluno digitou: é uma Entrada.' },
        { id: 'D', espera: 'senha', x: 200, y: 294, dica: 'Agora o portal decide: a senha confere? Sim abre o portal, Não conta mais um erro.' },
        { id: 'S', tipo: 'proc', texto: 'Abrir o portal\ndo aluno', x: 308, y: 370 },
        { id: 'N', espera: 'somar', x: 92, y: 370, dica: 'Senha errada: antes de voltar ao loop, o sistema CONTA mais uma tentativa.' },
        { id: 'B', espera: 'bloquear', x: 346, y: 212, dica: 'Depois de 3 erros o loop termina: por segurança, a conta é bloqueada.' },
        { id: 'fim2', tipo: 'term', texto: 'Fim', x: 346, y: 262 },
        { id: 'fim', tipo: 'term', texto: 'Fim', x: 308, y: 440 },
      ],
      arestas: [
        { de: 'ini', para: 'Z', pts: [[200, 40], [200, 65]] },
        { de: 'Z', para: 'L', pts: [[200, 101], [200, 128]] },
        { de: 'L', para: 'I', pts: [[200, 168], [200, 198]], rotulo: 'Repete', lx: 230, ly: 186 },
        { de: 'I', para: 'D', pts: [[200, 238], [200, 272]] },
        { de: 'D', para: 'S', pts: [[275, 294], [308, 294], [308, 348]], rotulo: 'Sim', lx: 292, ly: 286 },
        { de: 'D', para: 'N', pts: [[125, 294], [92, 294], [92, 348]], rotulo: 'Não', lx: 108, ly: 286 },
        { de: 'N', para: 'L', pts: [[92, 388], [92, 412], [20, 412], [20, 150], [126, 150]] },
        { de: 'L', para: 'B', pts: [[274, 150], [346, 150], [346, 190]], rotulo: '3 erros', lx: 310, ly: 142 },
        { de: 'B', para: 'fim2', pts: [[346, 230], [346, 246]] },
        { de: 'S', para: 'fim', pts: [[308, 388], [308, 424]] },
      ],
      cenarios: [
        { nome: 'Acerta a senha', caminho: ['ini', 'Z', 'L', 'I', 'D', 'S', 'fim'] },
        { nome: 'Erra 3 vezes', caminho: ['ini', 'Z', 'L', 'I', 'D', 'N', 'L', 'I', 'D', 'N', 'L', 'I', 'D', 'N', 'L', 'B', 'fim2'] },
      ],
      blocos: [
        { id: 'enquanto', tipo: 'loop', texto: 'Enquanto\ntentativas < 3' },
        { id: 'ler', tipo: 'io', texto: 'Ler usuário\ne senha' },
        { id: 'senha', tipo: 'dec', texto: 'Senha\ncorreta?' },
        { id: 'somar', tipo: 'proc', texto: 'Somar 1 às\ntentativas' },
        { id: 'bloquear', tipo: 'proc', texto: 'Bloquear a\nconta' },
        { id: 'x-pedido', tipo: 'loop', texto: 'Para cada pedido\nda fila' },
        { id: 'x-pago', tipo: 'dec', texto: 'Pagamento\naprovado?' },
        { id: 'x-catraca', tipo: 'proc', texto: 'Liberar a\ncatraca' },
      ],
    },
  ];

  /* ================================================================ regras (sem DOM: dá para testar no Node) */
  const blocoDe = (fase, id) => fase.blocos.find((b) => b.id === id) || null;
  const noDe = (fase, id) => fase.nos.find((n) => n.id === id) || null;
  const arestaDe = (fase, de, para) => fase.arestas.find((a) => a.de === de && a.para === para) || null;
  // os espaços na ordem em que a energia passa por eles (o primeiro teste, depois o que só os outros alcançam)
  function ordemDosEspacos(fase) {
    const vistos = [];
    for (const c of fase.cenarios) for (const id of c.caminho) { const n = noDe(fase, id); if (n && n.espera && vistos.indexOf(id) < 0) vistos.push(id); }
    return vistos;
  }
  // por que o bloco colocado não serve neste espaço ('' = serve)
  function motivo(fase, no, idBloco) {
    if (!no.espera || idBloco === no.espera) return '';
    const certo = blocoDe(fase, no.espera), b = idBloco ? blocoDe(fase, idBloco) : null;
    if (!b) return 'A energia chegou num espaço vazio: ela não atravessa um bloco que falta.';
    if (b.tipo !== certo.tipo) return 'Aqui não cabe ' + TIPOS[b.tipo].nome + ': este ponto do fluxo precisa de ' + TIPOS[certo.tipo].nome + ' (' + TIPOS[certo.tipo].desc + ').';
    return 'O tipo está certo (' + TIPOS[b.tipo].nome + '), mas "' + b.texto.replace(/\n/g, ' ') + '" não faz sentido nesta rotina.';
  }
  // roda os testes: { ok, falha: { cenario, passo, no, msg } | null }
  function avaliar(fase, colocados) {
    for (let c = 0; c < fase.cenarios.length; c++) {
      const cam = fase.cenarios[c].caminho;
      for (let i = 0; i < cam.length; i++) {
        const no = noDe(fase, cam[i]), m = motivo(fase, no, colocados[no.id]);
        if (m) return { ok: false, falha: { cenario: c, passo: i, no: no.id, msg: m } };
      }
    }
    return { ok: true, falha: null };
  }
  function estrelas(dicas, erros) {
    const pen = dicas + Math.max(0, erros - 1);
    return pen === 0 ? 3 : pen <= 2 ? 2 : 1;
  }

  /* ================================================================ progresso */
  function leProgresso() {
    let v = {};
    try { v = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { v = {}; }
    const out = {};
    FASES.forEach((f, i) => { const e = +v[i]; if (e >= 1 && e <= 3) out[i] = e; });
    return out;
  }
  function gravaEstrelas(i, e) {
    const v = leProgresso();
    if (!(v[i] >= e)) v[i] = e;
    try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (err) { /* sem localStorage: vale só nesta visita */ }
    return v;
  }
  const liberada = (i, prog) => i === 0 || !!prog[i - 1];

  DL.AdsFluxograma = { FASES, TIPOS, avaliar, motivo, ordemDosEspacos, estrelas, arestaDe };

  /* ================================================================ a janela */
  if (typeof document === 'undefined') return;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const som = (nome) => { try { if (DL.sfx && DL.sfx[nome]) DL.sfx[nome](); } catch (e) { /* sem som */ } };
  const calmo = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
  const umaLinha = (t) => t.replace(/\n/g, ' ');

  const HTML = `
  <div id="flxPanel" class="panel flx mgp" role="dialog" aria-modal="true" aria-labelledby="flxTitulo">
    <section class="flx__box mgp-box">
      ${DL.MgPadrao.cabecalho({ curso: 'ADS', titulo: TITULO, tituloId: 'flxTitulo', etapas: ['1 · Catraca', '2 · Lanchonete', '3 · Login'], dica: { id: 'flxDica', attrs: 'aria-expanded="false" aria-controls="flxBalao"' }, fechar: { id: 'flxFechar' } })}
      <div class="flx__progresso" aria-hidden="true"><i id="flxBarra"></i></div>
      <div id="flxConteudo" class="flx__conteudo"></div>
    </section>
  </div>`;

  let painel = null, conteudo = null, game = null, tela = 'fechado';
  // a partida: fase, onde está cada bloco, bloco selecionado, dicas, execuções com erro, rodando
  let P = null, execucao = 0, arr = null, engoleClique = false;

  function montar() {
    if (painel) return;
    document.body.insertAdjacentHTML('beforeend', HTML);
    painel = $('flxPanel'); conteudo = $('flxConteudo');
    $('flxFechar').onclick = fechar;
    $('flxDica').onclick = dica;
    painel.addEventListener('click', (ev) => { if (ev.target === painel) fechar(); });
  }
  function abrir(jogo) {
    montar();
    game = jogo || DL.game || null;
    if (game) { game.locked = true; if (game.keys) game.keys.clear(); }
    painel.classList.add('is-open');
    telaFases();
    // a tela de início no padrão dos minigames (mg-padrao.js); por baixo fica a lista das fases
    DL.MgPadrao.intro(painel.querySelector('.flx__box'), {
      antes: conteudo, arte: 'fluxo',
      titulo: 'Você vai montar os fluxogramas da faculdade.',
      texto: 'Um fluxograma é o mapa de uma rotina: cada bloco é um passo e as setas mostram a ordem. Arraste os blocos para os espaços vazios e aperte Executar.',
      fases: FASES.map((f, i) => ['Fase ' + (i + 1) + ' · ' + f.titulo, i === 0 ? 'A energia sai do Início e precisa chegar ao Fim em todos os testes.' : 'Libera quando você vence a fase anterior.']),
      dica: 'No celular, toque no bloco e depois no espaço. O botão "? Dica" mostra o próximo passo (mas custa estrela).',
      botao: 'Ver as fases',
      comecar: primario,
    });
  }
  function fechar() {
    if (!painel || tela === 'fechado') return;
    execucao++; soltaArraste();
    tela = 'fechado';
    DL.MgPadrao.fecharIntro(painel.querySelector('.flx__box'));
    painel.classList.remove('is-open');
    if (game) game.locked = false;
  }
  function primario() { const b = conteudo.querySelector('[data-primario]:not([disabled])'); if (b) b.focus({ preventScroll: true }); }
  function barra(k) { $('flxBarra').style.width = Math.round(Math.max(0, Math.min(1, k)) * 100) + '%'; }
  const estrelasHTML = (n) => '<span class="flx__estrelas" aria-label="' + (n || 0) + ' de 3 estrelas">' + [1, 2, 3].map((i) => '<i class="' + (i <= n ? 'is-on' : '') + '">★</i>').join('') + '</span>';

  /* ---------------------------------------------------------------- tela das fases */
  function telaFases() {
    tela = 'fases'; P = null;
    $('flxDica').hidden = true;
    DL.MgPadrao.etapa(painel, 0);
    const prog = leProgresso(), feitas = Object.keys(prog).length;
    barra(feitas / FASES.length);
    const proxima = Math.min(FASES.length - 1, FASES.findIndex((f, i) => !prog[i]) < 0 ? 0 : FASES.findIndex((f, i) => !prog[i]));
    conteudo.innerHTML = `
      <div class="flx__intro">
        <p>Um <b>fluxograma</b> é o mapa de uma rotina: cada bloco é um passo e as setas mostram a ordem. Arraste os blocos
        coloridos para os <b>espaços vazios</b> e aperte <b>Executar</b>: a energia sai do Início e precisa chegar ao Fim em todos os testes.</p>
        <ul class="flx__legenda">
          ${Object.keys(TIPOS).map((t) => `<li><span class="flx__forma flx__forma--${t}" aria-hidden="true"></span><b>${TIPOS[t].nome}</b><small>${TIPOS[t].desc}</small></li>`).join('')}
        </ul>
        <p class="flx__obs">No celular, toque no bloco e depois no espaço. Ficou em dúvida? O botão <b>[?] Dica</b> mostra o próximo passo (mas custa estrela).</p>
      </div>
      <ol class="flx__fases">
        ${FASES.map((f, i) => {
          const ok = liberada(i, prog);
          return `<li><button type="button" class="flx__fase${ok ? '' : ' is-bloqueada'}" data-fase="${i}" ${ok ? '' : 'disabled'} ${i === proxima ? 'data-primario' : ''}>
            <span class="flx__faseN">Fase ${i + 1}</span><b>${esc(f.titulo)}</b>${ok ? estrelasHTML(prog[i]) : '<small>🔒 vença a fase anterior</small>'}</button></li>`;
        }).join('')}
      </ol>`;
    conteudo.querySelectorAll('[data-fase]').forEach((b) => { b.onclick = () => comecar(+b.dataset.fase); });
    primario();
  }

  /* ---------------------------------------------------------------- o jogo */
  function comecar(i) {
    const fase = FASES[i];
    // a bandeja embaralhada (sempre a mesma ordem para a mesma fase: dá para combinar com o colega)
    const ordem = fase.blocos.map((b, k) => ({ b, k: Math.sin((k + 1) * 91.7 + i * 13.3) })).sort((a, b) => a.k - b.k).map((o) => o.b.id);
    P = { i, fase, ordem, colocados: {}, sel: null, dicas: new Set(), erros: 0, rodando: false, aceso: null, falhou: null, testes: fase.cenarios.map(() => '') };
    tela = 'jogo';
    $('flxDica').hidden = false;
    DL.MgPadrao.etapa(painel, i + 1);
    conteudo.innerHTML = `
      <div class="flx__jogo">
        <div class="flx__missao">
          <span class="flx__faseN">Fase ${i + 1} de ${FASES.length}</span>
          <h3>${esc(fase.titulo)}</h3>
          <p>${esc(fase.missao)}</p>
          <ul class="flx__testes" id="flxTestes"></ul>
        </div>
        <div class="flx__area">
          <div class="flx__quadro" id="flxQuadro">
            <svg id="flxSvg" class="flx__svg" viewBox="0 0 ${fase.largura || 400} ${fase.altura}" role="group" aria-label="Fluxograma: ${esc(fase.titulo)}"></svg>
            <div id="flxBalao" class="flx__balao" role="status" hidden><button type="button" class="flx__balaoX" aria-label="Fechar a dica">×</button><p></p></div>
          </div>
          <aside class="flx__bandeja" aria-label="Blocos lógicos">
            <h4>Blocos <small>arraste ou toque</small></h4>
            <div id="flxBlocos" class="flx__blocos"></div>
          </aside>
        </div>
        <p id="flxStatus" class="flx__status" aria-live="polite"></p>
        <footer class="flx__rodape">
          <button id="flxVoltar" class="flx__sec" type="button">← Fases</button>
          <button id="flxLimpar" class="flx__sec" type="button">Limpar</button>
          <button id="flxExecutar" class="flx__primario" type="button" data-primario>▶ Executar</button>
        </footer>
      </div>`;
    $('flxVoltar').onclick = () => { execucao++; telaFases(); };
    $('flxLimpar').onclick = () => { if (P.rodando) return; P.colocados = {}; P.sel = null; mudou(); status('Tudo de volta na bandeja.'); };
    $('flxExecutar').onclick = executar;
    painel.querySelector('.flx__balaoX').onclick = () => balao(null);
    desenhar();
    status('Arraste um bloco para um espaço vazio (ou toque no bloco e depois no espaço).');
    primario();
  }
  function status(txt, tipo) { const s = $('flxStatus'); if (!s) return; s.textContent = txt || ''; s.className = 'flx__status' + (tipo ? ' is-' + tipo : ''); }
  // qualquer mudança apaga a energia da última execução e a dica
  function mudou() { P.aceso = null; P.falhou = null; P.testes = P.fase.cenarios.map(() => ''); balao(null); desenhar(); }

  /* ---------------------------------------------------------------- desenho (SVG) */
  function el(tag, attrs, pai) {
    const e = document.createElementNS(SVGNS, tag);
    for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (pai) pai.appendChild(e);
    return e;
  }
  function forma(tipo, x, y, pai, cls) {
    const [w, h] = MEIO[tipo];
    if (tipo === 'term') return el('rect', { x: x - w, y: y - h, width: 2 * w, height: 2 * h, rx: h, class: cls }, pai);
    if (tipo === 'proc') return el('rect', { x: x - w, y: y - h, width: 2 * w, height: 2 * h, rx: 3, class: cls }, pai);
    if (tipo === 'slot') return el('rect', { x: x - w, y: y - h, width: 2 * w, height: 2 * h, rx: 8, class: cls }, pai);
    const pts = tipo === 'io' ? [[x - w + 10, y - h], [x + w, y - h], [x + w - 10, y + h], [x - w, y + h]]
      : tipo === 'dec' ? [[x, y - h], [x + w, y], [x, y + h], [x - w, y]]
        : [[x - w + 12, y - h], [x + w - 12, y - h], [x + w, y], [x + w - 12, y + h], [x - w + 12, y + h], [x - w, y]];
    return el('polygon', { points: pts.map((p) => p.join(',')).join(' '), class: cls }, pai);
  }
  function texto(t, x, y, pai, cls) {
    const linhas = String(t).split('\n'), tx = el('text', { x, y: y - (linhas.length - 1) * 5.5 + 3.4, class: cls }, pai);
    linhas.forEach((l, k) => { const s = el('tspan', { x, dy: k ? 11 : 0 }, tx); s.textContent = l; });
    return tx;
  }
  const caminhoD = (pts) => 'M' + pts.map((p) => p.join(' ')).join(' L');

  function desenhar() {
    const svg = $('flxSvg'); if (!svg) return;
    const fase = P.fase;
    svg.textContent = '';
    const defs = el('defs', {}, svg);
    const pat = el('pattern', { id: 'flxGrade', width: 16, height: 16, patternUnits: 'userSpaceOnUse' }, defs);
    el('circle', { cx: 1, cy: 1, r: 0.8, class: 'flx-grade' }, pat);
    for (const [id, cls] of [['flxSeta', 'flx-seta'], ['flxSetaOn', 'flx-seta is-on']]) {
      const m = el('marker', { id, viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
      el('path', { d: 'M0 0 L8 4 L0 8 z', class: cls }, m);
    }
    el('rect', { x: 0, y: 0, width: fase.largura || 400, height: fase.altura, fill: 'url(#flxGrade)' }, svg);
    // as setas (com a luz da energia por cima, apagada)
    const gA = el('g', { class: 'flx-arestas' }, svg);
    P.luz = {};
    for (const a of fase.arestas) {
      const k = a.de + '>' + a.para, on = P.aceso && P.aceso.arestas.has(k);
      el('path', { d: caminhoD(a.pts), class: 'flx-aresta' + (on ? ' is-on' : ''), 'marker-end': on ? 'url(#flxSetaOn)' : 'url(#flxSeta)' }, gA);
      if (a.rotulo) texto(a.rotulo, a.lx, a.ly, gA, 'flx-rotulo');
    }
    const gL = el('g', { class: 'flx-luzes' }, svg);
    for (const a of fase.arestas) P.luz[a.de + '>' + a.para] = el('path', { d: caminhoD(a.pts), class: 'flx-luz' }, gL);
    // os blocos
    const gN = el('g', { class: 'flx-nos' }, svg), dicaNo = P.dicaNo;
    fase.nos.forEach((n) => {
      const on = P.aceso && P.aceso.nos.has(n.id), erro = P.falhou === n.id;
      if (!n.espera) {
        const g = el('g', { class: 'flx-no flx-no--' + n.tipo + (on ? ' is-on' : '') }, gN);
        forma(n.tipo, n.x, n.y, g, 'flx-forma');
        texto(n.texto, n.x, n.y, g, 'flx-txt');
        return;
      }
      const idB = P.colocados[n.id], b = idB ? blocoDe(fase, idB) : null;
      const g = el('g', { class: 'flx-no flx-slot' + (b ? ' is-cheio flx-no--' + b.tipo : '') + (on ? ' is-on' : '') + (erro ? ' is-erro' : '') + (dicaNo === n.id ? ' is-dica' : '') + (P.sel && !b ? ' is-pronto' : ''),
        'data-slot': n.id, tabindex: 0, role: 'button',
        'aria-label': b ? 'Espaço com o bloco ' + TIPOS[b.tipo].nome + ': ' + umaLinha(b.texto) + '. Toque para devolver à bandeja.' : 'Espaço vazio. ' + (P.sel ? 'Toque para colocar o bloco selecionado.' : 'Selecione um bloco antes.') }, gN);
      if (b) { forma(b.tipo, n.x, n.y, g, 'flx-forma'); texto(b.texto, n.x, n.y, g, 'flx-txt'); }
      else { forma('slot', n.x, n.y, g, 'flx-forma'); texto('?', n.x, n.y - 2, g, 'flx-txt flx-txt--vazio'); texto('solte um bloco', n.x, n.y + 10, g, 'flx-txt flx-txt--mini'); }
      g.addEventListener('click', () => cliqueEspaco(n.id));
      g.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); cliqueEspaco(n.id); } });
      g.addEventListener('pointerdown', (ev) => { if (P.colocados[n.id]) comecaArraste(ev, P.colocados[n.id], n.id, g); });
    });
    desenharBandeja();
    desenharTestes();
    const n = fase.nos.filter((x) => x.espera).length, cheios = Object.keys(P.colocados).length;
    barra(n ? cheios / n : 0);
  }
  function blocoHTML(b) {
    return `<span class="flx__forma flx__forma--${b.tipo}" aria-hidden="true"></span><span class="flx-bloco__txt">${esc(b.texto).replace(/\n/g, '<br>')}</span><small>${TIPOS[b.tipo].nome}</small>`;
  }
  function desenharBandeja() {
    const box = $('flxBlocos'); if (!box) return;
    const usados = new Set(Object.values(P.colocados));
    box.innerHTML = P.ordem.filter((id) => !usados.has(id)).map((id) => {
      const b = blocoDe(P.fase, id);
      return `<button type="button" class="flx-bloco flx-bloco--${b.tipo}${P.sel === id ? ' is-sel' : ''}${P.dicaBloco === id ? ' is-dica' : ''}" data-bloco="${id}" aria-pressed="${P.sel === id}">${blocoHTML(b)}</button>`;
    }).join('') || '<p class="flx__vazio">Todos os blocos estão no fluxograma.</p>';
    box.querySelectorAll('[data-bloco]').forEach((btn) => {
      btn.addEventListener('pointerdown', (ev) => comecaArraste(ev, btn.dataset.bloco, null, btn));
      btn.addEventListener('click', () => {
        if (engoleClique) { engoleClique = false; return; }
        if (P.rodando) return;
        P.sel = P.sel === btn.dataset.bloco ? null : btn.dataset.bloco;
        desenhar();
        if (P.sel) { status('Bloco "' + umaLinha(blocoDe(P.fase, P.sel).texto) + '" selecionado: agora toque num espaço vazio.'); const q = $('flxBlocos').querySelector('[data-bloco="' + P.sel + '"]'); if (q) q.focus({ preventScroll: true }); }
        som('blip');
      });
    });
  }
  function desenharTestes() {
    const ul = $('flxTestes'); if (!ul) return;
    ul.innerHTML = P.fase.cenarios.map((c, k) => `<li class="${P.testes[k] ? 'is-' + P.testes[k] : ''}">Teste ${k + 1}: ${esc(c.nome)}<b>${P.testes[k] === 'ok' ? '✓' : P.testes[k] === 'erro' ? '✗' : P.testes[k] === 'rodando' ? '…' : ''}</b></li>`).join('');
  }

  /* ---------------------------------------------------------------- colocar e tirar blocos */
  function colocar(slot, idB) {
    for (const s in P.colocados) if (P.colocados[s] === idB) delete P.colocados[s];
    P.colocados[slot] = idB;
    P.sel = null; P.dicaNo = null; P.dicaBloco = null;
    som('blip');
    const b = blocoDe(P.fase, idB);
    mudou();
    status('"' + umaLinha(b.texto) + '" (' + TIPOS[b.tipo].nome + ') colocado.' + (faltam() ? ' Faltam ' + faltam() + ' espaço(s).' : ' Tudo preenchido: aperte Executar!'), faltam() ? '' : 'ok');
    if (!faltam()) { const ex = $('flxExecutar'); if (ex) ex.classList.add('is-chamando'); }
  }
  function tirar(slot) {
    const idB = P.colocados[slot]; if (!idB) return;
    delete P.colocados[slot];
    P.sel = null;
    mudou();
    status('"' + umaLinha(blocoDe(P.fase, idB).texto) + '" voltou para a bandeja.');
  }
  const faltam = () => P.fase.nos.filter((n) => n.espera && !P.colocados[n.id]).length;
  function cliqueEspaco(slot) {
    if (engoleClique) { engoleClique = false; return; }
    if (!P || P.rodando) return;
    if (P.sel) return colocar(slot, P.sel);
    if (P.colocados[slot]) return tirar(slot);
    status('Escolha um bloco na bandeja primeiro (ou arraste um até aqui).');
  }

  /* ---------------------------------------------------------------- arrastar e soltar (mouse e toque) */
  function comecaArraste(ev, idB, origem, alvoEl) {
    if (!P || P.rodando || (ev.button != null && ev.button !== 0)) return;
    arr = { idB, origem, x0: ev.clientX, y0: ev.clientY, id: ev.pointerId, alvoEl, fantasma: null, sobre: null };
    window.addEventListener('pointermove', moveArraste, { passive: false });
    window.addEventListener('pointerup', soltaArraste);
    window.addEventListener('pointercancel', cancelaArraste);
  }
  function espacoEm(x, y) {
    const e = document.elementFromPoint(x, y), g = e && e.closest ? e.closest('[data-slot]') : null;
    return g && painel.contains(g) ? g : null;
  }
  function moveArraste(ev) {
    if (!arr || ev.pointerId !== arr.id) return;
    const dx = ev.clientX - arr.x0, dy = ev.clientY - arr.y0;
    if (!arr.fantasma) {
      if (Math.hypot(dx, dy) < 6) return;
      const b = blocoDe(P.fase, arr.idB);
      arr.fantasma = document.createElement('div');
      arr.fantasma.className = 'flx-bloco flx-bloco--' + b.tipo + ' flx-fantasma';
      arr.fantasma.innerHTML = blocoHTML(b);
      document.body.appendChild(arr.fantasma);
      arr.alvoEl.classList.add('is-arrastando');
      painel.classList.add('is-arrastando');
      balao(null);
    }
    ev.preventDefault();
    arr.fantasma.style.transform = 'translate(' + (ev.clientX - 60) + 'px,' + (ev.clientY - 26) + 'px) rotate(-3deg)';
    const g = espacoEm(ev.clientX, ev.clientY);
    if (g !== arr.sobre) { if (arr.sobre) arr.sobre.classList.remove('is-alvo'); arr.sobre = g; if (g) g.classList.add('is-alvo'); }
  }
  function soltaArraste(ev) {
    window.removeEventListener('pointermove', moveArraste);
    window.removeEventListener('pointerup', soltaArraste);
    window.removeEventListener('pointercancel', cancelaArraste);
    const a = arr; arr = null;
    if (!a || !a.fantasma) return;
    a.fantasma.remove();
    a.alvoEl.classList.remove('is-arrastando');
    painel.classList.remove('is-arrastando');
    engoleClique = true; setTimeout(() => { engoleClique = false; }, 0);
    if (!ev || tela !== 'jogo') return;
    const g = espacoEm(ev.clientX, ev.clientY);
    if (g) colocar(g.dataset.slot, a.idB);
    else if (a.origem) tirar(a.origem);
  }
  function cancelaArraste() { soltaArraste(null); }

  /* ---------------------------------------------------------------- a dica */
  // revela: é a dica pedida (destaca também o bloco certo na bandeja); sem revela, só aponta o espaço (ex.: onde a energia parou)
  function balao(no, txt, revela) {
    const bx = $('flxBalao'), btn = $('flxDica');
    if (P) { P.dicaNo = no ? no.id : null; P.dicaBloco = revela && no && no.espera ? no.espera : null; }
    if (!bx) return;
    if (!txt) {
      bx.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.classList.remove('is-on');
      painel.querySelectorAll('.is-dica').forEach((e) => e.classList.remove('is-dica'));
      return;
    }
    bx.querySelector('p').innerHTML = txt;
    bx.hidden = false; btn.setAttribute('aria-expanded', String(!!revela)); btn.classList.toggle('is-on', !!revela);
    // o balão aponta para o espaço (em cima ou embaixo dele, dentro do quadro)
    const svg = $('flxSvg'), q = $('flxQuadro');
    if (no) {
      const r = svg.getBoundingClientRect(), rq = q.getBoundingClientRect(), k = r.width / (P.fase.largura || 400);
      const x = r.left - rq.left + no.x * k + q.scrollLeft, y = r.top - rq.top + no.y * k + q.scrollTop;
      // (embaixo do espaço, para não tampar o bloco de cima, que costuma já estar preenchido; em cima só perto do fim)
      const cima = no.y > P.fase.altura * 0.62;
      bx.classList.toggle('is-cima', cima);
      bx.style.left = Math.max(8, Math.min(q.clientWidth - 8 - Math.min(280, q.clientWidth - 16), x - 140)) + 'px';
      bx.style.top = (cima ? y - 30 * k : y + 26 * k) + 'px';
      bx.style.setProperty('--seta', Math.max(14, Math.min(266, x - parseFloat(bx.style.left))) + 'px');
      bx.style.transform = cima ? 'translateY(-100%)' : 'none';
      const slot = svg.querySelector('[data-slot="' + no.id + '"]');
      if (slot && slot.scrollIntoView) slot.scrollIntoView({ block: 'nearest', behavior: calmo() ? 'auto' : 'smooth' });
    } else { bx.classList.remove('is-cima'); bx.style.left = '12px'; bx.style.top = '12px'; bx.style.transform = 'none'; bx.style.setProperty('--seta', '24px'); }
    desenhar();
  }
  function dica() {
    if (!P || tela !== 'jogo' || P.rodando) return;
    if (!$('flxBalao').hidden && $('flxDica').classList.contains('is-on')) return balao(null);
    const alvo = ordemDosEspacos(P.fase).map((id) => noDe(P.fase, id)).find((n) => P.colocados[n.id] !== n.espera);
    som('blip');
    if (!alvo) return balao(null, '<b>Tudo certo por aqui!</b> Aperte <b>Executar</b> para ver a energia passar pelo fluxo.');
    P.dicas.add(alvo.id);
    const certo = blocoDe(P.fase, alvo.espera), errado = P.colocados[alvo.id];
    balao(alvo, (errado ? '<b>Este bloco não serve aqui.</b> ' : '') + esc(alvo.dica) +
      `<span class="flx__balaoBloco">Próximo bloco: <span class="flx__forma flx__forma--${certo.tipo}" aria-hidden="true"></span><b>${TIPOS[certo.tipo].nome}</b> · ${esc(umaLinha(certo.texto))}</span>`, true);
    status('Dica usada (' + P.dicas.size + '): o espaço e o bloco certos estão piscando.');
  }

  /* ---------------------------------------------------------------- executar: a energia corre pelo fluxo */
  function acende(el, ms) {
    if (!el) return Promise.resolve();
    const len = el.getTotalLength ? el.getTotalLength() : 100;
    el.style.strokeDasharray = len + ' ' + len;
    el.classList.add('is-on');
    if (calmo() || !el.animate) { el.style.strokeDashoffset = 0; return dorme(calmo() ? 40 : ms); }
    return el.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: ms, easing: 'linear', fill: 'forwards' }).finished.catch(() => {});
  }
  async function executar() {
    if (!P || P.rodando || tela !== 'jogo') return;
    if (faltam() === P.fase.nos.filter((n) => n.espera).length) return status('Coloque blocos nos espaços vazios antes de executar.', 'erro');
    const minha = ++execucao, fase = P.fase;
    P.rodando = true; P.sel = null; balao(null);
    painel.classList.add('is-rodando');
    const ex = $('flxExecutar'); ex.disabled = true; ex.classList.remove('is-chamando');
    const res = avaliar(fase, P.colocados);
    P.aceso = { nos: new Set(), arestas: new Set() }; P.falhou = null;
    P.testes = fase.cenarios.map(() => '');
    som('blip');
    for (let c = 0; c < fase.cenarios.length; c++) {
      const cam = fase.cenarios[c].caminho;
      P.aceso = { nos: new Set(), arestas: new Set() };
      P.testes[c] = 'rodando';
      desenhar();
      status('Teste ' + (c + 1) + ': ' + fase.cenarios[c].nome + '…');
      const ate = res.falha && res.falha.cenario === c ? res.falha.passo : cam.length - 1;
      const ritmo = cam.length > 9 ? 0.6 : 1;
      for (let i = 0; i <= ate; i++) {
        if (minha !== execucao) return;
        // acende o bloco onde a energia está (sem redesenhar tudo a cada passo)
        P.aceso.nos.add(cam[i]);
        marcaNo(cam[i]);
        if (i === ate && res.falha && res.falha.cenario === c) break;
        if (i < cam.length - 1) {
          const k = cam[i] + '>' + cam[i + 1];
          P.aceso.arestas.add(k);
          await acende(P.luz[k], Math.max(160, Math.min(520, comprimento(arestaDe(fase, cam[i], cam[i + 1])) * 2.4)) * ritmo);
        }
      }
      if (minha !== execucao) return;
      if (res.falha && res.falha.cenario === c) {
        P.falhou = res.falha.no; P.testes[c] = 'erro'; P.erros++;
        P.rodando = false; painel.classList.remove('is-rodando');
        desenhar();
        ex.disabled = false;
        som('erro');
        status('✗ ' + res.falha.msg, 'erro');
        balao(noDe(fase, res.falha.no), '<b>A energia parou aqui.</b> ' + esc(res.falha.msg));
        return;
      }
      P.testes[c] = 'ok';
      desenharTestes();
      await dorme(calmo() ? 60 : 380);
    }
    if (minha !== execucao) return;
    // venceu: tudo aceso
    P.aceso = { nos: new Set(fase.nos.map((n) => n.id)), arestas: new Set(fase.arestas.map((a) => a.de + '>' + a.para)) };
    desenhar();
    painel.classList.remove('is-rodando');
    status('✓ A energia passou por todo o fluxo em todos os testes!', 'ok');
    som('ok');
    await dorme(calmo() ? 200 : 900);
    if (minha !== execucao) return;
    P.rodando = false;
    vitoria();
  }
  function comprimento(a) { let s = 0; for (let k = 1; k < a.pts.length; k++) s += Math.hypot(a.pts[k][0] - a.pts[k - 1][0], a.pts[k][1] - a.pts[k - 1][1]); return s; }
  function marcaNo(id) {
    const fase = P.fase, i = fase.nos.findIndex((n) => n.id === id);
    const g = $('flxSvg').querySelectorAll('.flx-nos > .flx-no')[i];
    if (g) g.classList.add('is-on');
  }

  /* ---------------------------------------------------------------- vitória */
  function vitoria() {
    const e = estrelas(P.dicas.size, P.erros), i = P.i;
    const prog = gravaEstrelas(i, e);
    tela = 'vitoria';
    $('flxDica').hidden = true;
    barra(Object.keys(prog).length / FASES.length);
    const ultima = i === FASES.length - 1;
    conteudo.innerHTML = `
      <div class="flx__vitoria">
        <span class="flx__faseN">Fase ${i + 1} · ${esc(P.fase.titulo)}</span>
        <h3>Fluxo funcionando!</h3>
        ${estrelasHTML(e).replace('flx__estrelas', 'flx__estrelas flx__estrelas--grande')}
        <ul class="flx__resumo">
          <li><span>Testes que passaram</span><b>${P.fase.cenarios.length} de ${P.fase.cenarios.length}</b></li>
          <li><span>Execuções com erro</span><b>${P.erros}</b></li>
          <li><span>Dicas usadas</span><b>${P.dicas.size}</b></li>
        </ul>
        <p class="flx__obs">${e === 3 ? 'Perfeito: sem dicas e de primeira (ou quase).' : 'Dicas e execuções com erro tiram estrelas. Jogue de novo para tentar as 3!'}
        ${ultima ? ' Você montou as três rotinas: catraca, lanchonete e login!' : ''}</p>
        <div class="flx__acoes">
          ${ultima ? '' : '<button id="flxProxima" class="flx__primario" type="button" data-primario>Próxima fase →</button>'}
          <button id="flxDeNovo" class="${ultima ? 'flx__primario' : 'flx__sec'}" type="button" ${ultima ? 'data-primario' : ''}>Jogar de novo</button>
          <button id="flxFases" class="flx__sec" type="button">Ver as fases</button>
        </div>
      </div>`;
    if (!ultima) $('flxProxima').onclick = () => comecar(i + 1);
    $('flxDeNovo').onclick = () => comecar(i);
    $('flxFases').onclick = telaFases;
    if (game && game.toast) game.toast('Fluxograma: fase ' + (i + 1) + ' vencida · ' + '★'.repeat(e), 'ok');
    primario();
  }

  /* ---------------------------------------------------------------- teclado */
  function onTecla(ev) {
    if (tela === 'fechado') return;
    ev.stopImmediatePropagation();
    if (ev.key === 'Escape') {
      ev.preventDefault();
      if (arr) return cancelaArraste();
      if ($('flxBalao') && !$('flxBalao').hidden) return balao(null);
      if (P && P.sel) { P.sel = null; desenhar(); return; }
      return fechar();
    }
    if ((ev.key === '?' || ev.key === 'h' || ev.key === 'H') && tela === 'jogo') { ev.preventDefault(); return dica(); }
    if (ev.key === 'Enter' && !ev.repeat && DL.MgPadrao.temIntro(painel.querySelector('.flx__box'))) { ev.preventDefault(); DL.MgPadrao.enter(painel.querySelector('.flx__box')); return; }
    if (ev.key === 'Enter' && !ev.repeat) {
      const t = ev.target;
      if (t && (t.tagName === 'BUTTON' || (t.closest && t.closest('[data-slot]')))) return;
      const b = conteudo.querySelector('[data-primario]:not([disabled])');
      if (b) { b.click(); ev.preventDefault(); }
    }
  }
  window.addEventListener('keydown', onTecla, true);
  window.addEventListener('resize', () => { if (P && $('flxBalao') && !$('flxBalao').hidden) balao(null); });

  DL.Minigames = DL.Minigames || {};
  // ranking: false → não vale pontos no ranking (sem linha no CATALOGO de desafios.js nem migration; o progresso
  // fica só nas estrelas do localStorage). Para pontuar, precisa de autorização para a migration (ver desafios.js).
  DL.Minigames[ID] = { titulo: TITULO, curso: 'ads', ranking: false, abrir: (jogo) => abrir(jogo), aberto: () => tela !== 'fechado' };
})();
