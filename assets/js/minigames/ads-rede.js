/* Task ADS: Cabos e Ping. Integração isolada com a Sala 1 e painel DOM acessível. */
(function () {
  'use strict';
  const DL = window.DL, L = DL.AdsRedeLogic;
  let painel, game, estado, etapa = 0, selecionado = null, arrasto = null;
  let bloqueioAnterior = false, focoAnterior, ocupado = false, timer = null, frame = null, observer = null;
  let dicas = 0, testes = 0;
  const SVG = 'http://www.w3.org/2000/svg';
  const $ = (s) => painel.querySelector(s);
  function avisar(texto) { $('[data-status]').textContent = texto; }
  function criarPainel() {
    if (painel) return;
    painel = document.createElement('dialog');
    painel.id = 'adsRedePanel'; painel.className = 'ads-rede mgp mgp-box';
    painel.setAttribute('aria-labelledby', 'adsRedeTitulo');
    painel.innerHTML = DL.MgPadrao.cabecalho({ curso: 'ADS', titulo: 'Cabos e Ping', tituloId: 'adsRedeTitulo', dica: { attrs: 'data-action="dica" aria-label="Dica contextual" aria-controls="adsRedeDica" aria-expanded="false"' }, fechar: { attrs: 'data-action="fechar"' } }) +
      '<div class="ads-rede__body"><ol class="ads-rede__steps"><li>01 · Conectar o rack</li><li>02 · Rotear o pacote</li><li>03 · Rede online</li></ol><aside id="adsRedeDica" class="ads-rede__hint" role="status" hidden></aside><div data-content></div><div class="ads-rede__footer"><p data-status class="ads-rede__status" role="status" aria-live="polite"></p><button type="button" data-action="reiniciar">Recomeçar</button><button type="button" class="ads-rede__primary" data-action="avancar"></button></div></div>';
    document.body.append(painel);
    painel.addEventListener('cancel', (ev) => { ev.preventDefault(); fechar(); });
    painel.addEventListener('click', clicar);
    painel.addEventListener('pointerdown', iniciarArrasto);
    painel.addEventListener('pointermove', moverArrasto);
    painel.addEventListener('pointerup', terminarArrasto);
    painel.addEventListener('pointercancel', cancelarArrasto);
    painel.addEventListener('lostpointercapture', cancelarArrasto);
    painel.addEventListener('close', () => { if (game) fechar(); });
  }
  function svgPath(d) {
    const svg = document.createElementNS(SVG, 'svg'); svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(SVG, 'path'); p.setAttribute('d', d); svg.append(p);
    return svg;
  }
  function cabosUI() {
    const area = document.createElement('div'); area.className = 'ads-rede__patch';
    const wires = document.createElementNS(SVG, 'svg'); wires.classList.add('ads-rede__wires'); wires.setAttribute('aria-hidden', 'true'); area.append(wires);
    for (const lado of ['origem', 'destino']) {
      const coluna = document.createElement('div'); coluna.className = 'ads-rede__ports';
      const titulo = document.createElement('h4'); titulo.textContent = lado === 'origem' ? 'SWITCH · SAÍDAS' : 'RACK · ENTRADAS'; coluna.append(titulo);
      const lista = lado === 'origem' ? L.CABOS : [L.CABOS[2], L.CABOS[0], L.CABOS[3], L.CABOS[1]];
      for (const c of lista) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'ads-rede__port';
        b.dataset[lado] = c.id; b.dataset.tom = c.tom;
        b.setAttribute('aria-label', (lado === 'origem' ? 'Saída ' : 'Entrada ') + c.codigo + ', ' + c.nome + (estado.cabos[c.id] ? ', conectada' : ''));
        b.innerHTML = '<span>' + c.codigo + ' · ' + c.nome + '<small>' + (lado === 'origem' ? 'RJ45 / switch' : 'Servidor / AP') + '</small></span><i aria-hidden="true"></i>';
        if (estado.cabos[c.id]) b.classList.add('is-connected');
        if (lado === 'origem') { b.disabled = !!estado.cabos[c.id]; b.setAttribute('aria-pressed', 'false'); }
        coluna.append(b);
      }
      area.append(coluna);
    }
    return area;
  }
  function rotaUI() {
    const area = document.createElement('div'); area.className = 'ads-rede__grid'; area.setAttribute('role', 'group'); area.setAttribute('aria-label', 'Rede de roteamento: cinco colunas e quatro linhas');
    estado.nos.forEach((no, i) => {
      const gira = ['reta', 'curva'].includes(no.tipo), b = document.createElement(gira ? 'button' : 'div');
      b.className = 'ads-rede__node'; b.dataset.no = String(i); b.dataset.tipo = no.tipo;
      if (gira) {
        b.type = 'button';
        const nomes = ['cima', 'direita', 'baixo', 'esquerda'];
        b.setAttribute('aria-label', 'Girar nó: linha ' + (Math.floor(i / 5) + 1) + ', coluna ' + (i % 5 + 1) + '. Liga ' + L.portas(no).map((d) => nomes[d]).join(' e '));
        const ends = [[50, 0], [100, 50], [50, 100], [0, 50]];
        const d = L.portas(no).map((p) => 'M50 50L' + ends[p].join(' ')).join('');
        b.append(svgPath(d));
      } else { b.textContent = no.tipo === 'cliente' ? 'PC →' : no.tipo === 'nuvem' ? '☁ Nuvem' : '▥ Firewall'; }
      area.append(b);
    });
    return area;
  }
  function render(focoNo) {
    if (!painel.open) return;
    selecionado = null; arrasto = null;
    $('[data-action=dica]').setAttribute('aria-expanded', 'false');
    $('#adsRedeDica').hidden = true;
    const content = $('[data-content]'); content.replaceChildren();
    const h = document.createElement('h3'), intro = document.createElement('p'); intro.className = 'ads-rede__intro';
    h.textContent = ['O Wi-Fi do laboratório caiu.', 'Agora, encontre uma rota livre.', 'Conexão restabelecida!'][etapa];
    intro.textContent = ['Religue as quatro portas. Arraste um cabo ou toque na saída e depois na entrada de mesmo número.',
      'Clique nos nós para girá-los 90°. Una as trilhas do PC à nuvem e evite os firewalls.',
      'O rack está conectado e o pacote chegou à nuvem. O laboratório voltou a ficar online.'][etapa];
    content.append(h, intro);
    if (etapa === 0) {
      content.append(cabosUI());
      const meter = document.createElement('div'); meter.className = 'ads-rede__meter';
      const count = Object.keys(estado.cabos).length;
      meter.setAttribute('role', 'progressbar'); meter.setAttribute('aria-label', 'Cabos conectados'); meter.setAttribute('aria-valuemin', '0'); meter.setAttribute('aria-valuemax', '4'); meter.setAttribute('aria-valuenow', String(count));
      const fill = document.createElement('span'); fill.style.width = count * 25 + '%'; meter.append(fill); content.append(meter);
      avisar(count + ' de 4 cabos conectados. Números e nomes identificam cada par.');
      frame = requestAnimationFrame(desenharCabos);
    } else if (etapa === 1) {
      content.append(rotaUI());
      const leg = document.createElement('p'); leg.className = 'ads-rede__legend'; leg.textContent = '↻ Um clique = ¼ de volta · ▥ Firewall = passagem bloqueada'; content.append(leg);
      avisar('Alinhe as trilhas e envie um ping para verificar o caminho.');
    } else {
      const fim = document.createElement('div'); fim.className = 'ads-rede__success';
      const icon = document.createElement('strong'); icon.textContent = '✓ ONLINE';
      const stats = document.createElement('p'); stats.textContent = estado.movimentos + ' ajustes · ' + testes + ' teste(s) de ping · ' + dicas + ' dica(s)'; fim.append(icon, stats); content.append(fim);
      avisar('Missão concluída. Cabos conectam os equipamentos; a rota entrega o pacote.');
    }
    painel.querySelectorAll('.ads-rede__steps li').forEach((el, i) => { if (i === etapa) el.setAttribute('aria-current', 'step'); else el.removeAttribute('aria-current'); });
    const next = $('[data-action=avancar]'); next.textContent = ['Ir para o roteamento →', 'Enviar ping →', 'Voltar à sala'][etapa]; next.disabled = etapa === 0 && !L.cabeado(estado);
    if (focoNo != null) $('[data-no="' + focoNo + '"]')?.focus();
  }
  function selecionar(id) {
    if (ocupado || estado.cabos[id]) return;
    selecionado = id;
    painel.querySelectorAll('[data-origem]').forEach((el) => { el.classList.toggle('is-selected', el.dataset.origem === id); el.setAttribute('aria-pressed', String(el.dataset.origem === id)); });
    avisar('Cabo selecionado. Escolha a entrada com o mesmo número e nome.');
  }
  function ligar(destino) {
    if (!selecionado || ocupado) return;
    if (!L.conectar(estado, selecionado, destino)) { avisar('Essa porta pertence a outro equipamento. Combine número e nome e tente novamente.'); return; }
    render();
    if (L.cabeado(estado)) { avisar('Rack conectado! Agora você pode configurar o roteamento.'); $('[data-action=avancar]').focus(); }
    else painel.querySelector('[data-origem]:not(:disabled)')?.focus();
  }
  function ponto(el, area) {
    const r = el.getBoundingClientRect(), a = area.getBoundingClientRect();
    return { x: r.left - a.left + (el.dataset.origem ? r.width - 16 : 16), y: r.top - a.top + r.height / 2 };
  }
  function desenharCabos() {
    frame = null;
    if (!painel.open || etapa !== 0) return;
    const area = $('.ads-rede__patch'), svg = $('.ads-rede__wires');
    svg.replaceChildren();
    const r = area.getBoundingClientRect(); svg.setAttribute('viewBox', '0 0 ' + r.width + ' ' + r.height);
    for (const c of L.CABOS) {
      if (!estado.cabos[c.id] && !(arrasto && selecionado === c.id && arrasto.moveu)) continue;
      const a = ponto($('[data-origem=' + c.id + ']'), area);
      const b = estado.cabos[c.id] ? ponto($('[data-destino=' + c.id + ']'), area) : { x: arrasto.x - r.left, y: arrasto.y - r.top };
      const p = document.createElementNS(SVG, 'path'); p.dataset.tom = c.tom;
      if (!estado.cabos[c.id]) p.classList.add('is-draft');
      const bend = Math.max(25, Math.abs(b.x - a.x) / 2);
      p.setAttribute('d', 'M' + a.x + ',' + a.y + ' C' + (a.x + bend) + ',' + a.y + ' ' + (b.x - bend) + ',' + b.y + ' ' + b.x + ',' + b.y); svg.append(p);
    }
  }
  function iniciarArrasto(ev) {
    const origem = ev.target.closest('[data-origem]');
    if (!origem || origem.disabled || ev.button !== 0 || !ev.isPrimary) return;
    selecionar(origem.dataset.origem);
    arrasto = { id: ev.pointerId, origem, x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY, moveu: false };
    origem.setPointerCapture(ev.pointerId);
  }
  function moverArrasto(ev) {
    if (!arrasto || arrasto.id !== ev.pointerId) return;
    arrasto.x = ev.clientX; arrasto.y = ev.clientY;
    arrasto.moveu ||= Math.hypot(ev.clientX - arrasto.x0, ev.clientY - arrasto.y0) > 5;
    if (arrasto.moveu) { ev.preventDefault(); if (frame == null) frame = requestAnimationFrame(desenharCabos); }
  }
  function terminarArrasto(ev) {
    if (!arrasto || arrasto.id !== ev.pointerId) return;
    const destino = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-destino]');
    arrasto = null;
    if (destino && painel.contains(destino)) ligar(destino.dataset.destino);
    else desenharCabos();
  }
  function cancelarArrasto() { arrasto = null; if (painel.open && etapa === 0) desenharCabos(); }
  function clicar(ev) {
    const b = ev.target.closest('button');
    if (!b || !painel.contains(b)) return;
    if (b.dataset.action === 'fechar') return fechar();
    if (ocupado && b.dataset.action !== 'dica') return;
    if (b.dataset.origem) return selecionar(b.dataset.origem);
    if (b.dataset.destino) { if (!selecionado) avisar('Primeiro selecione uma saída do switch.'); else ligar(b.dataset.destino); return; }
    if (b.dataset.no != null) { L.girar(estado, +b.dataset.no); render(+b.dataset.no); return; }
    if (b.dataset.action === 'reiniciar') { estado = L.criar(); etapa = 0; dicas = testes = 0; render(); painel.querySelector('[data-origem]')?.focus(); return; }
    if (b.dataset.action === 'dica') {
      dicas++;
      const ajuda = etapa === 2 ? { texto: 'Rede recuperada! Recomece para praticar novamente.' } : L.dica(estado);
      $('#adsRedeDica').textContent = ajuda.texto; $('#adsRedeDica').hidden = false; b.setAttribute('aria-expanded', 'true');
      painel.querySelectorAll('.is-hint').forEach((el) => el.classList.remove('is-hint'));
      if (ajuda.cabo) { $('[data-origem=' + ajuda.cabo + ']').classList.add('is-hint'); $('[data-destino=' + ajuda.cabo + ']').classList.add('is-hint'); }
      if (ajuda.no != null) $('[data-no="' + ajuda.no + '"]').classList.add('is-hint');
      return;
    }
    if (b.dataset.action === 'avancar') {
      if (etapa === 0 && L.cabeado(estado)) { etapa = 1; render(); painel.querySelector('button[data-no]')?.focus(); }
      else if (etapa === 1) enviarPing();
      else if (etapa === 2) fechar();
    }
  }
  function enviarPing() {
    const resultado = L.testar(estado); testes++; ocupado = true;
    painel.querySelectorAll('[data-no], [data-action=avancar], [data-action=reiniciar]').forEach((el) => { if (el.tagName === 'BUTTON') el.disabled = true; });
    avisar('Ping enviado… acompanhando o pacote até a nuvem.');
    let i = 0;
    const passo = () => {
      if (!painel.open) return;
      painel.querySelectorAll('.is-packet').forEach((el) => el.classList.remove('is-packet'));
      if (i < resultado.caminho.length) {
        $('[data-no="' + resultado.caminho[i++] + '"]').classList.add('is-packet');
        timer = setTimeout(passo, window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 240); return;
      }
      timer = null; ocupado = false;
      if (resultado.ok) { etapa = 2; if (DL.Objetivos) DL.Objetivos.concluir('mg:' + ID); render(); $('[data-action=avancar]').focus(); }
      else {
        render();
        const mensagens = { firewall: 'Pacote bloqueado por um firewall. Contorne o obstáculo e tente novamente.', borda: 'O pacote saiu da rede. Gire o último nó para manter a trilha dentro do painel.', desconectado: 'A trilha está interrompida. As duas pontas dos nós vizinhos precisam se encontrar.', loop: 'O pacote entrou em um ciclo. Abra um caminho até a nuvem.', cabos: 'Conecte todos os cabos antes de enviar o ping.' };
        avisar(mensagens[resultado.motivo]);
        const erro = resultado.bloqueio ?? resultado.caminho.at(-1);
        if (erro != null) $('[data-no="' + erro + '"]').classList.add('is-failed');
        $('[data-action=avancar]').focus();
      }
    };
    passo();
  }
  function abrir(g) {
    criarPainel();
    if (painel.open) return;
    game = g; bloqueioAnterior = !!g.locked; focoAnterior = document.activeElement; g.locked = true;
    if (g.player) { g.player.moving = false; g.player.vx = g.player.vy = 0; }
    estado = L.criar(); etapa = 0; dicas = testes = 0; ocupado = false;
    painel.showModal(); render(); $('[data-action=dica]').focus();
    // a tela de início no padrão dos minigames (mg-padrao.js); por baixo já fica a primeira etapa
    DL.MgPadrao.intro(painel, {
      antes: $('.ads-rede__body'), arte: 'rede',
      titulo: 'O Wi-Fi do laboratório caiu.',
      texto: 'Você é o técnico de redes de plantão. Religue os cabos do rack e leve o pacote até a internet para a turma voltar a estudar.',
      fases: [
        ['Fase 1 · Conectar o rack', 'Ligue cada saída do switch na entrada do mesmo número. Arraste o cabo ou toque nas duas pontas.'],
        ['Fase 2 · Rotear o pacote', 'Gire os nós para abrir um caminho do PC até a nuvem, desviando dos firewalls, e envie o ping.'],
      ],
      dica: 'Os números e os nomes identificam cada par de portas. O botão "? Dica" mostra o próximo passo.',
      botao: 'Começar a Fase 1',
      comecar: () => { $('[data-action=dica]').focus(); if (frame == null) frame = requestAnimationFrame(desenharCabos); },
    });
    observer = new ResizeObserver(() => { if (frame == null) frame = requestAnimationFrame(desenharCabos); }); observer.observe(painel);
  }
  function fechar() {
    if (!game) return;
    const g = game; game = null;
    DL.MgPadrao.fecharIntro(painel);
    clearTimeout(timer); cancelAnimationFrame(frame); timer = frame = null;
    observer?.disconnect(); observer = null; arrasto = null; selecionado = null; ocupado = false;
    if (painel.open) painel.close();
    g.locked = bloqueioAnterior;
    if (focoAnterior?.isConnected) focoAnterior.focus();
  }
  DL.AdsRede = { abrir, fechar, aberto: () => !!painel?.open };
  DL.Minigames = DL.Minigames || {};
  const ID = 'ads_rede';
  DL.Minigames[ID] = { titulo: 'Cabos e Ping', curso: 'ads', ranking: false, abrir, fechar,
    aberto: () => !!painel?.open };

  // Console na segunda bancada, coluna 5, reservado para a Task 2 no plano da equipe.
  const mapa = DL.MAPS['faculdade-sala1'];
  if (!mapa) return;
  mapa.items.push({ id: 'ADS-REDE', kind: 'ads-rede-console', host: 'ADS-1', tx: 5, ty: 7, solid: false,
    ponto: [5 * DL.T + 8, 7 * DL.T + 28], isoH: 26, isoRect: [4 * DL.T, 7 * DL.T, 8 * DL.T, 8 * DL.T],
    drawIso(g, sc, e) {
      const K = DL.isoKit, x = e.px + 1, y = e.py + 3;
      K.isoT(g, sc); K.box(g, x, y, x + 14, y + 9, 18, 25, { s: '#0b5a3c', e: '#073e2b', t: '#247550' });
      for (let i = 0; i < 4; i++) K.box(g, x + 2 + i * 3, y + 9, x + 4 + i * 3, y + 10, 20, 22, { s: '#ec7a1c', e: '#ec7a1c', t: '#ffb56c' });
      return null;
    } });
  const use = mapa.use, label = mapa.useLabel, leave = mapa.leave, key = mapa.key;
  mapa.use = function (g, e) { if (e.id === 'ADS-REDE') return DL.Minigame.abrir(ID, g); return use?.call(this, g, e); };
  mapa.useLabel = function (g, e) { return e.id === 'ADS-REDE' ? 'Restaurar a rede · Cabos e Ping' : label?.call(this, g, e); };
  mapa.leave = function (g) { fechar(); return leave?.call(this, g); };
  mapa.key = function (g, ev) { if (painel?.open) { if (ev.key === 'Escape') { ev.preventDefault(); fechar(); } return true; } return key?.call(this, g, ev); };
})();
