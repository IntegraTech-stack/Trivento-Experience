/* Trivento Experience — minigame de MEDICINA VETERINÁRIA · MODO 2: GRANDES ANIMAIS (odontologia equina).
   Janela, cronômetro, resultado e ranking: vet.js · regras e pontuação: vet-logica.js · casos: vet-casos.js.

   Etapas (só a atual fica liberada):
     1. Contenção e avaliação → escolher o cavalo, contenção, espéculo e marcar as alterações no odontograma
     2. Limpeza               → remover o tártaro (raspador ou escova rotativa) sem atingir a gengiva
     3. Limagem               → limar pontas e ganchos até o desgaste da ficha (passada calma 0,5 mm, rápida 1 mm)
     4. Tratamento            → itens certos, na ordem, para cada ferida e cárie
     5. Finalização           → teste de oclusão (excursão lateral) e registro no prontuário
   Pressa, força excessiva e toques na gengiva agitam o cavalo (aviso + pontos a menos). */
(function () {
  'use strict';
  const DL = window.DL, V = DL.VetLogica, C = V.C, G = DL.VetCasos.GRANDES, INST = DL.VetCasos.INSTRUMENTOS;
  const BANDEJA = ['especulo', 'raspador', 'escova', 'grosa', 'clorexidina', 'pomada', 'cureta', 'restaurador', 'antibiotico'];
  const ITENS_TRAT = ['clorexidina', 'pomada', 'cureta', 'restaurador', 'antibiotico', 'grosa'];
  const BOCA = { x: 598, y: 318, r: 46 };   // boca do cavalo na vista de perfil
  const PASSADA = 40;                         // px de movimento da grosa = uma passada

  let api = null, s = null;
  const nome = (id) => (INST[id] ? INST[id].nome : id);

  /* ================================================================ odontograma (vista de cima, padrão dos fichários) */
  const DENTES = (() => {
    const out = [];
    const bloco = (ids, x0, y, w, h, gap, row, tipo) => ids.forEach((id, i) => out.push({ id, x: x0 + i * (w + gap), y, w, h, row, tipo }));
    bloco(['111', '110', '109', '108', '107', '106'], 70, 118, 34, 64, 4, 'sup', 'molar');
    bloco(['104'], 318, 130, 14, 40, 0, 'sup', 'canino');
    bloco(['103', '102', '101'], 340, 126, 16, 46, 3, 'sup', 'incisivo');
    bloco(['201', '202', '203'], 404, 126, 16, 46, 3, 'sup', 'incisivo');
    bloco(['204'], 468, 130, 14, 40, 0, 'sup', 'canino');
    bloco(['206', '207', '208', '209', '210', '211'], 500, 118, 34, 64, 4, 'sup', 'molar');
    bloco(['411', '410', '409', '408', '407', '406'], 70, 318, 34, 64, 4, 'inf', 'molar');
    bloco(['404'], 318, 330, 14, 40, 0, 'inf', 'canino');
    bloco(['403', '402', '401'], 340, 328, 16, 46, 3, 'inf', 'incisivo');
    bloco(['301', '302', '303'], 404, 328, 16, 46, 3, 'inf', 'incisivo');
    bloco(['304'], 468, 330, 14, 40, 0, 'inf', 'canino');
    bloco(['306', '307', '308', '309', '310', '311'], 500, 318, 34, 64, 4, 'inf', 'molar');
    out.push({ id: 'bochecha-d', x: 20, y: 100, w: 38, h: 100, row: 'sup', tipo: 'bochecha' });
    out.push({ id: 'bochecha-e', x: 742, y: 100, w: 38, h: 100, row: 'sup', tipo: 'bochecha' });
    return out;
  })();
  const dente = (id) => DENTES.find((d) => d.id === id);
  const centro = (d) => ({ x: d.x + d.w / 2, y: d.y + d.h / 2 });
  // dente sob o ponteiro; com folga, os vizinhos se sobrepõem: vale o de centro mais próximo
  function denteEm(p, folga, filtro) {
    const f = folga || 3;
    let melhor = null, dMin = Infinity;
    for (const d of DENTES) {
      if (filtro && !filtro(d)) continue;
      if (p.x < d.x - f || p.x > d.x + d.w + f || p.y < d.y - f || p.y > d.y + d.h + f) continue;
      const c = centro(d), dist = Math.hypot(p.x - c.x, p.y - c.y);
      if (dist < dMin) { melhor = d; dMin = dist; }
    }
    return melhor;
  }

  // vista aproximada dos dentes da frente (limpeza)
  const FRENTE = (() => {
    const ordem = ['04', '03', '02', '01', null, '01', '02', '03', '04'];
    const larg = (c) => (c === '04' ? 44 : 58), gap = 8;
    const total = ordem.reduce((t, c) => t + (c ? larg(c) + gap : 12), 0) - gap;
    const out = [];
    for (const row of ['sup', 'inf']) {
      let x = 400 - total / 2, lado = row === 'sup' ? '1' : '4';
      for (const c of ordem) {
        if (!c) { x += 12; lado = row === 'sup' ? '2' : '3'; continue; }
        const w = larg(c), h = c === '04' ? 92 : 118;
        const y = row === 'sup' ? 74 + (c === '04' ? 14 : 0) : 300 + (c === '04' ? 12 : 0);
        out.push({ id: lado + c, x, y, w, h, row });
        x += w + gap;
      }
    }
    return out;
  })();
  const GENGIVA = { sup: { y: 40, h: 34 }, inf: { y: 418, h: 34 } };
  const xsFrente = { x0: Math.min.apply(null, FRENTE.map((d) => d.x)), x1: Math.max.apply(null, FRENTE.map((d) => d.x + d.w)) };

  /* ================================================================ estado */
  function novoEstado() {
    return {
      proc: V.criarProcedimento(C.GRANDES),
      cavalo: null, caso: null, chave: null,
      tarefa: 'cavalo', perdas: [],
      contencao: null, especulo: false,
      tipoMarca: 'ponta', marcados: [], diagnostico: null,
      tartaro: [], gengiva: 0, ultimaGengiva: -9, ferramentaErradaLimpeza: 0,
      realizado: {}, passadas: [],
      seq: null, tratados: [],
      jaw: 0, jawInicio: null, testouDir: false, testouEsq: false, travou: 0, registro: null,
      ponteiro: null, ultimoClique: -9, arrasto: null, errouNoTraco: false, ultimaRapida: -9,
    };
  }

  /* ================================================================ ciclo */
  const MODO = {
    iniciar(a) {
      api = a; s = novoEstado();
      api.ferramentas(BANDEJA);
      api.etapas(s.proc);
      renderLado();
    },
    sair() { s = null; },
    quadro(dt) {
      if (!s) return;
      if (s.cavalo) {
        const antes = s.cavalo.parado;
        s.cavalo.tick(dt);
        if (antes && !s.cavalo.parado) api.aviso('O cavalo se acalmou. Continue com calma.', 'ok');
      }
      s.travou = Math.max(0, s.travou - dt);
    },
    tempoEsgotado() { if (s && !s.fim) terminar(true, 'Tempo esgotado: o atendimento passou de ' + api.fmtRelogio(G.tempoMax) + ' e foi interrompido.'); },
    hud() {
      const a = s.cavalo ? s.cavalo.agitacao : 0;
      const estado = !s.cavalo ? '—' : s.cavalo.parado ? 'Acalmando…' : a >= C.AGITA_ALERTA ? 'Agitado!' : a >= 40 ? 'Inquieto' : 'Calmo';
      return {
        medidor: { nome: 'Agitação do cavalo', valor: a, nivel: a < 40 ? 'ok' : a < C.AGITA_ALERTA ? 'alerta' : 'perigo' },
        extra: { nome: s.caso ? s.caso.nome : 'Cavalo', valor: estado, nivel: a < 40 ? 'ok' : a < C.AGITA_ALERTA ? 'alerta' : 'perigo' },
        pontos: s.proc.etapas.reduce((t, x) => t + (x.concluida ? x.pontos : 0), 0),
      };
    },
    ponteiro(tipo, p) { if (s && !s.fim) ponteiro(tipo, p); },
    // o caso clínico (vet.js) já escolheu o cavalo
    escolher(id) { if (s && G.cavalos[id] && s.tarefa === 'cavalo') escolherCavalo(id); },
    desenhar(g, t, px) { if (s) desenhar(g, t, px); },
    geometria: { DENTES, FRENTE, GENGIVA, BOCA },   // posições na tela (800 × 500), usadas pelos testes de navegador
    estado: () => s,
  };
  DL.VetModos = DL.VetModos || {};
  DL.VetModos.grandes = MODO;

  function perder(texto, pontos) { s.perdas.push(V.perda(texto, pontos)); }
  function agitar(qtd, motivo) {
    if (!s.cavalo) return;
    if (s.cavalo.agitar(qtd, motivo)) { api.aviso('Cavalo agitado! ' + (motivo || 'Vá com calma.'), 'alerta', 3); api.som('blip'); if (api.reagir) api.reagir('grave'); }
  }
  function concluirEtapa(id, extras) {
    if (!s.proc.concluir(id, s.perdas.concat(extras || []))) return false;
    s.perdas = [];
    api.etapas(s.proc);
    api.som('chord');
    return true;
  }
  function terminar(falhou, motivo) {
    s.fim = true;
    s.proc.encerrar();
    const pens = [V.penalidadeAgitacao(s.cavalo ? s.cavalo.episodios : 0)].filter(Boolean);
    const final = V.pontuacaoFinal({ etapas: s.proc.etapas, tempo: api.tempo, tempoBom: G.tempoBom, tempoMax: G.tempoMax, penalidades: pens, falhou, motivo });
    api.etapas(s.proc);
    api.fim(final, htmlProntuario(true));
  }

  /* ================================================================ prontuário */
  function htmlProntuario(paraResultado) {
    if (!s.caso) return '';
    const esc = api.esc, pr = V.prontuario(s.caso, { realizado: s.realizado, tratados: s.tratados, registro: s.registro, diagnostico: s.diagnostico && s.diagnostico.resultado });
    const tol = G.toleranciaDesgaste;
    const linhas = pr.desgaste.map((d) => {
      const ok = Math.abs(d.realizado - d.indicado) <= tol;
      return `<tr><td>${esc(d.dente)}</td><td>${esc(G.tipos[d.tipo].nome)}</td><td>${V.fmtMm(d.indicado)}</td><td class="${ok ? 'is-ok' : 'is-ruim'}">${V.fmtMm(d.realizado)}</td></tr>`;
    }).join('') + pr.extras.map((d) => `<tr><td>${esc(d.dente)}</td><td>sem indicação</td><td>—</td><td class="is-ruim">${V.fmtMm(d.realizado)}</td></tr>`).join('');
    const trat = s.caso.achados.filter((a) => a.tratamento).map((a) => {
      const feito = s.tratados.includes(a.dente);
      return `<li class="${feito ? 'is-ok' : 'is-pen'}"><span>${esc(G.tipos[a.tipo].nome)} · ${esc(V.rotuloDente(a.dente))}: ${a.tratamento.map((t) => esc(nome(t))).join(' → ')}</span><b>${feito ? '✓' : '—'}</b></li>`;
    }).join('');
    const ocl = pr.oclusao ? (pr.oclusao === 'adequada' ? 'Adequada' : 'Com interferência') : '—';
    return `<section class="vet__parte vet__parte--resumo">
      <h4>${paraResultado ? 'Prontuário' : 'Prontuário (prévia)'} <b>${esc(s.caso.nome)}</b></h4>
      <dl class="vet__dl">
        <div><dt>Paciente</dt><dd>${esc(s.caso.nome)} · ${esc(s.caso.raca)}, ${esc(s.caso.sexo)}, ${esc(s.caso.idade)}</dd></div>
        <div><dt>Queixa</dt><dd>${esc(s.caso.queixa)}</dd></div>
        <div><dt>Alterações identificadas</dt><dd>${s.diagnostico ? s.diagnostico.resultado.corretos.length + ' de ' + s.caso.achados.length : '—'}</dd></div>
        <div><dt>Oclusão registrada</dt><dd>${ocl}</dd></div>
      </dl>
      <table><thead><tr><th>Dente</th><th>Alteração</th><th>Ficha</th><th>Feito</th></tr></thead><tbody>${linhas}</tbody></table>
      <ul style="margin-top:8px">${trat}</ul>
    </section>`;
  }
  /* ================================================================ painel lateral: pouco texto */
  /* Cada tarefa: o nome com uma explicação curta entre parênteses, UMA frase ("Agora: ...") e, quando há várias
     tarefas, a lista com check (✓ feita, ▶ atual, · pendente; uma linha cada). As regras extras ficam no "? Dica"
     (fechado) e a ficha do caso, numa tabela de verdade (Local | Alteração | O que fazer), no "Ficha" (fechado).
     "Etapa X de 5" fica só na barra do topo. O instrumento certo pisca na bandeja no Fácil e no Médio (api.certa). */
  const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const local = (id) => maiuscula(V.rotuloDente(id));
  function cabecalho(titulo, texto) {
    return `<div class="vet__tarefa"><h3>${api.esc(titulo)}</h3>${texto ? `<p>${texto}</p>` : ''}</div>`;
  }
  const dica = (itens) => `<details class="vet__dica"><summary>? Dica</summary>${itens.map((t) => `<p>${t}</p>`).join('')}</details>`;
  function fichaCaso() {
    if (!s.caso) return '';
    const esc = api.esc;
    if (!s.diagnostico) {
      return `<details class="vet__ficha"><summary>Ficha · ${esc(s.caso.nome)}</summary><p>${esc(s.caso.queixa)}</p><p>Temperamento: ${esc(s.caso.temperamento)}</p></details>`;
    }
    return `<details class="vet__ficha"><summary>Ficha · ${esc(s.caso.nome)}</summary>
      <table><thead><tr><th>Local</th><th>Alteração</th><th>O que fazer</th></tr></thead><tbody>
      ${s.caso.achados.map((a) => `<tr><td>${esc(a.dente.startsWith('bochecha') ? local(a.dente) : a.dente)}</td><td>${esc(G.tipos[a.tipo].nome)}</td>
        <td>${a.desgaste ? 'limar ' + V.fmtMm(a.desgaste) : a.tratamento ? a.tratamento.map((t) => esc(nome(t))).join(' → ') : 'remover'}</td></tr>`).join('')}
      </tbody></table></details>`;
  }
  // a lista de tarefas com check: [{ texto, estado: 'ok' | 'atual' | 'pendente' | 'erro' }]
  const tarefas = (lista) => `<ul class="vet__marcados">${lista.map((x) => `<li class="${x.estado === 'ok' ? 'is-ok' : x.estado === 'atual' ? 'is-atual' : x.estado === 'erro' ? 'is-pen' : ''}">${api.esc(x.texto)}</li>`).join('')}</ul>`;
  // limagem: o dente da vez é o primeiro da ficha que ainda não chegou ao indicado
  function limaAtual() {
    const ficha = V.fichaDesgaste(s.caso.achados);
    return ficha.find((f) => (s.realizado[f.dente] || 0) < f.desgaste - 0.01) || null;
  }
  // o alvo da tarefa atual (o dente que pisca, com o número): limagem e tratamento
  function alvoAtual() {
    if (!s || !s.caso) return null;
    if (s.tarefa === 'limagem') { const f = limaAtual(); return f ? f.dente : null; }
    if (s.tarefa === 'tratamento' && s.seq) { const p = s.seq.proximas()[0]; return p ? p.dente : null; }
    return null;
  }
  function renderLado() {
    const esc = api.esc, l = () => api.$('vetLado');
    switch (s.tarefa) {
      case 'cavalo':
        if (api.certa) api.certa(null);
        api.lado(cabecalho('Paciente (quem vai atender)', 'Escolha o cavalo de hoje.') + `
          <div class="vet__escolhas">${Object.entries(G.cavalos).map(([id, c], i) => `
            <button type="button" class="vet__escolha" data-cav="${id}" ${i === 0 ? 'data-primario' : ''}><b>${esc(c.nome)}</b><span>${esc(c.raca)} · ${esc(c.peso)}</span></button>`).join('')}</div>`);
        l().querySelectorAll('[data-cav]').forEach((b) => { b.onclick = () => escolherCavalo(b.dataset.cav); });
        return;
      case 'contencao':
        if (api.certa) api.certa(null);
        api.lado(cabecalho('Contenção (segurar com segurança)', 'Escolha como conter o cavalo para o exame da boca.') + `
          <div class="vet__escolhas">
            <button type="button" class="vet__escolha" data-cont="sedacao" data-primario><b>Cabresto + sedação leve</b></button>
            <button type="button" class="vet__escolha" data-cont="curto"><b>Amarrar a cabeça bem curta</b></button>
            <button type="button" class="vet__escolha" data-cont="nenhuma"><b>Sem contenção</b></button>
          </div>` + dica(['Sedação leve: aplicada pelo veterinário; o cavalo fica tranquilo e em pé.', 'Cabeça presa curta deixa o cavalo inseguro.', 'Sem contenção: risco para o cavalo e para a equipe.']) + fichaCaso());
        l().querySelectorAll('[data-cont]').forEach((b) => { b.onclick = () => escolherContencao(b.dataset.cont); });
        return;
      case 'especulo':
        if (api.certa) api.certa('especulo');
        api.lado(cabecalho('Espéculo (abrir a boca)', 'Agora: pegue o Espéculo e toque na boca do cavalo.') + fichaCaso());
        return;
      case 'diagnostico': {
        if (api.certa) api.certa(null);
        api.lado(cabecalho('Exame (achar as alterações)', 'Escolha o tipo e toque no dente (ou na bochecha) onde você o vê.') + `
          <div class="vet__tipos">${Object.entries(G.tipos).map(([id, x]) => `<button type="button" class="vet__tipo${s.tipoMarca === id ? ' is-on' : ''}" data-tipo="${id}"><i style="background:${x.cor}"></i>${esc(x.nome)}</button>`).join('')}</div>
          ${tarefas(s.marcados.map((m) => ({ texto: local(m.dente) + ' · ' + G.tipos[m.tipo].nome, estado: 'pendente' })))}
          <button type="button" class="vet__btn vet__btn--largo" id="vetDiagOk" ${s.marcados.length ? 'data-primario' : 'disabled'}>Concluir exame</button>` +
          dica(Object.values(G.tipos).map((x) => esc(x.nome) + ': ' + esc(x.texto)).concat(['Toque de novo no mesmo dente para desmarcar.'])) + fichaCaso());
        l().querySelectorAll('[data-tipo]').forEach((b) => { b.onclick = () => { s.tipoMarca = b.dataset.tipo; renderLado(); }; });
        api.$('vetDiagOk').onclick = concluirDiagnostico;
        return;
      }
      case 'limpeza': {
        if (api.certa) api.certa('raspador');
        const rest = Math.round(restanteTartaro() * 100);
        api.lado(cabecalho('Limpeza (tirar o tártaro)', 'Agora: com o Raspador, passe sobre o amarelo sem tocar a gengiva.') + `
          <div class="vet__progresso"><span>Tártaro restante</span><b id="vetCob">${rest}%</b><div class="vet__barra"><i id="vetCobBarra" style="width:${rest}%"></i></div></div>
          <button type="button" class="vet__btn vet__btn--largo" id="vetLimpOk" ${rest <= 30 ? 'data-primario' : 'disabled'}>Concluir limpeza</button>` +
          dica(['A escova rotativa também serve: é mais rápida, mas exige mão leve.', 'Gengiva é a faixa rosa: encostar nela agita o cavalo.', 'Movimentos curtos e calmos. Pressa agita o cavalo.', 'Libera com 70% do tártaro removido.']) + fichaCaso());
        api.$('vetLimpOk').onclick = concluirLimpeza;
        return;
      }
      case 'limagem': {
        if (api.certa) api.certa('grosa');
        const ficha = V.fichaDesgaste(s.caso.achados), atual = limaAtual(), tol = G.toleranciaDesgaste;
        const lista = ficha.map((f) => {
          const r = s.realizado[f.dente] || 0;
          return { texto: 'Dente ' + f.dente + ' · ' + V.fmtMm(r).replace(' mm', '') + ' de ' + V.fmtMm(f.desgaste), estado: r > f.desgaste + tol ? 'erro' : r >= f.desgaste - 0.01 ? 'ok' : f === atual ? 'atual' : 'pendente' };
        });
        for (const d of Object.keys(s.realizado)) if (!ficha.some((f) => f.dente === d)) lista.push({ texto: 'Dente ' + d + ' · sem indicação', estado: 'erro' });
        api.lado(cabecalho('Limagem (gastar as pontas)', atual ? 'Agora: Dente ' + atual.dente + ' · limar ' + esc(V.fmtMm(atual.desgaste)) + ' com a Grosa.' : 'Tudo limado: conclua a limagem.') +
          tarefas(lista) + `
          <button type="button" class="vet__btn vet__btn--largo" id="vetLimaOk" ${atual ? '' : 'data-primario'}>Concluir limagem</button>` +
          dica(['Arraste a grosa para lá e para cá sobre o dente que pisca.', 'Passada calma: 0,5 mm. Passada rápida: 1 mm e agita o cavalo.', 'Lime só os dentes da lista, exatamente o indicado.']) + fichaCaso());
        api.$('vetLimaOk').onclick = concluirLimagem;
        return;
      }
      case 'tratamento': {
        const prox = s.seq.proximas()[0];
        if (api.certa) api.certa(prox ? prox.ferramenta : null);
        // a lista: o local de cada lesão e, embaixo, os passos dela (uma linha cada)
        const grupos = s.caso.achados.filter((x) => x.tratamento).map((a) => `<p class="vet__obs">${esc(local(a.dente))}</p>` + tarefas(a.tratamento.map((item, i) => {
          const id = a.dente + '-' + i;
          return { texto: (i + 1) + '. ' + nome(item), estado: s.seq.feitas.includes(id) ? 'ok' : prox && prox.id === id ? 'atual' : 'pendente' };
        }))).join('');
        api.lado(cabecalho('Tratamento (cuidar das lesões)', prox ? 'Agora: ' + esc(local(prox.dente)) + ' · ' + esc(nome(prox.ferramenta)) + '.' : 'Pronto!') + grupos +
          dica(['Escolha o item na barra e toque na lesão que pisca.', 'Cada lesão tem os passos na ordem da ficha.', 'Antibiótico injetável não é indicado aqui.']) + fichaCaso());
        return;
      }
      case 'oclusao':
        if (api.certa) api.certa(null);
        api.lado(cabecalho('Oclusão (testar a mordida)', 'Agora: arraste a mandíbula até o fim, para os dois lados.') +
          tarefas([{ texto: 'Para a esquerda', estado: s.testouEsq ? 'ok' : 'atual' }, { texto: 'Para a direita', estado: s.testouDir ? 'ok' : s.testouEsq ? 'atual' : 'pendente' }]) + `
          <div class="vet__opcoes">
            <button type="button" class="vet__btn vet__btn--ghost" data-ocl="adequada" ${s.testouEsq && s.testouDir ? '' : 'disabled'}>Oclusão adequada</button>
            <button type="button" class="vet__btn vet__btn--ghost" data-ocl="interferencia" ${s.testouEsq && s.testouDir ? '' : 'disabled'}>Com interferência</button>
          </div>
          <button type="button" class="vet__btn vet__btn--mini vet__btn--ghost" id="vetPularTeste">Registrar sem testar</button>` +
          dica(['Se as arcadas deslizam até o fim, a oclusão está adequada.', 'Se trava no meio, ainda há ponta ou gancho atrapalhando.']) + fichaCaso());
        l().querySelectorAll('[data-ocl]').forEach((b) => { b.onclick = () => registrarOclusao(b.dataset.ocl); });
        api.$('vetPularTeste').onclick = () => { l().querySelectorAll('[data-ocl]').forEach((b) => { b.disabled = false; }); };
        return;
      case 'prontuario':
        if (api.certa) api.certa(null);
        api.lado(cabecalho('Prontuário (registrar)', 'Confira o registro e finalize.') + `
          <button type="button" class="vet__btn vet__btn--largo" id="vetRegistrar" data-primario>Registrar e finalizar</button>` + htmlProntuario(false));
        api.$('vetRegistrar').onclick = finalizar;
        return;
      default:
    }
  }

  /* ================================================================ etapa 1 · contenção e avaliação */
  function escolherCavalo(id) {
    s.chave = id; s.caso = G.cavalos[id];
    s.cavalo = V.criarCavalo({ sensibilidade: s.caso.sensibilidade });
    s.tarefa = 'contencao';
    api.som('blip');
    renderLado();
  }
  function escolherContencao(tipo) {
    s.contencao = tipo;
    if (tipo === 'curto') { perder('Contenção inadequada: cabeça amarrada curta deixa o cavalo inseguro', 20); agitar(45, 'A cabeça presa curta assusta o cavalo.'); }
    else if (tipo === 'nenhuma') { perder('Sem contenção: risco para o cavalo e para a equipe', 30); agitar(55, 'Sem contenção o cavalo fica inquieto.'); }
    else api.aviso('Cavalo contido e tranquilo.', 'ok');
    s.tarefa = 'especulo';
    renderLado();
  }
  function concluirDiagnostico() {
    s.diagnostico = V.avaliarDiagnostico(s.marcados, s.caso.achados, G.tipos);
    s.perdas.push(...s.diagnostico.perdas);
    if (!concluirEtapa('avaliacao')) return;
    const r = s.diagnostico.resultado;
    api.aviso(r.corretos.length + ' de ' + s.caso.achados.length + ' alterações certas. A ficha completa está no painel.', r.corretos.length === s.caso.achados.length ? 'ok' : 'info', 4);
    iniciarLimpeza();
  }

  /* ================================================================ etapa 2 · limpeza */
  function iniciarLimpeza() {
    s.tartaro = s.caso.achados.filter((a) => a.tipo === 'tartaro').map((a) => {
      const d = FRENTE.find((x) => x.id === a.dente);
      if (!d) return null;
      const h = 34, ret = d.row === 'inf' ? { x: d.x, y: d.y + d.h - h, w: d.w, h } : { x: d.x, y: d.y, w: d.w, h };
      return { dente: a.dente, ret, grade: V.criarGrade(ret, 6) };
    }).filter(Boolean);
    s.tarefa = 'limpeza';
    api.ferramentas(BANDEJA);
    renderLado();
  }
  const restanteTartaro = () => (s.tartaro.length ? 1 - s.tartaro.reduce((t, x) => t + x.grade.cobertura(), 0) / s.tartaro.length : 0);
  function concluirLimpeza() {
    const extras = V.avaliarLimpeza({ restante: restanteTartaro(), gengiva: s.gengiva, ferramentaErrada: s.ferramentaErradaLimpeza });
    if (!concluirEtapa('limpeza', extras)) return;
    s.tarefa = 'limagem';
    api.aviso('Agora a limagem: confira a ficha no painel.', 'info', 3);
    renderLado();
  }

  /* ================================================================ etapa 3 · limagem */
  function concluirLimagem() {
    const ficha = V.fichaDesgaste(s.caso.achados);
    const r = V.avaliarDesgaste(s.realizado, ficha, G.toleranciaDesgaste);
    if (!concluirEtapa('limagem', r.perdas)) return;
    iniciarTratamento();
  }

  /* ================================================================ etapa 4 · tratamento */
  function iniciarTratamento() {
    const grupos = s.caso.achados.filter((a) => a.tratamento).map((a) => {
      const d = dente(a.dente), c = centro(d);
      return a.tratamento.map((item, i) => ({
        id: a.dente + '-' + i, dente: a.dente, ferramenta: item, x: c.x, y: c.y, r: Math.max(d.w, d.h) / 2 + 8,
        texto: nome(item) + ' em ' + V.rotuloDente(a.dente), textoCurto: nome(item),
      }));
    });
    s.seq = V.criarSequencia(grupos, INST);
    s.tarefa = 'tratamento';
    api.ferramentas(ITENS_TRAT);
    renderLado();
  }
  function tratar(p, f) {
    const r = s.seq.tentar(f, p.x, p.y);
    if (r.resultado === 'ok') {
      api.som('blip');
      const restantes = s.seq.proximas().filter((x) => x.dente === r.acao.dente);
      if (!restantes.length) { s.tratados.push(r.acao.dente); api.aviso(V.rotuloDente(r.acao.dente) + ' tratado(a).', 'ok'); }
      if (s.seq.concluida) {
        s.perdas.push(...s.seq.perdas);
        if (!concluirEtapa('tratamento')) return;
        s.tarefa = 'oclusao';
        api.ferramentas([]);
        api.aviso('Lesões tratadas. Falta checar a oclusão.', 'ok', 3);
      }
      renderLado();
    } else if (r.resultado === 'ferramenta') {
      api.aviso(f === 'antibiotico' ? 'Antibiótico injetável não é indicado aqui.' : 'Item errado para este passo. Veja a ficha.', 'alerta');
      if (f === 'grosa') agitar(15, 'Grosa sobre a lesão machuca.');
    } else if (r.resultado === 'fora') {
      api.aviso('Clique sobre uma lesão a tratar (dente ou bochecha).', 'info');
    }
  }

  /* ================================================================ etapa 5 · oclusão e prontuário */
  const limiteJaw = () => (V.oclusaoAdequada(s.realizado, V.fichaDesgaste(s.caso.achados), G.toleranciaDesgaste) ? 80 : 28);
  function registrarOclusao(r) {
    s.registro = r;
    api.som('blip');
    s.tarefa = 'prontuario';
    renderLado();
  }
  function finalizar() {
    const adequada = V.oclusaoAdequada(s.realizado, V.fichaDesgaste(s.caso.achados), G.toleranciaDesgaste);
    const extras = V.avaliarOclusao({ testouDireita: s.testouDir, testouEsquerda: s.testouEsq, registro: s.registro, adequada });
    if (!concluirEtapa('finalizacao', extras)) return;
    terminar(false, '');
  }

  /* ================================================================ ponteiro */
  function ponteiro(tipo, p) {
    const anterior = s.ponteiro;
    s.ponteiro = p;
    if (tipo === 'hover' || tipo === 'leave') return;
    const f = api.ferramenta;
    if (s.cavalo && s.cavalo.parado) { if (tipo === 'down') api.aviso('Espere o cavalo se acalmar…', 'alerta'); return; }
    if (tipo === 'down') {
      // cliques afobados agitam
      if (s.cavalo && api.tempo - s.ultimoClique < 0.22 && s.tarefa !== 'diagnostico') agitar(6, 'Movimentos afobados.');
      s.ultimoClique = api.tempo;
      s.errouNoTraco = false;
      s.arrasto = { x: p.x, y: p.y, t: p.t, ultimo: p, percorrido: 0, inicioPassada: p.t, dente: null };
    }
    // movimento rápido demais com instrumento na boca
    if (tipo === 'move' && anterior && s.cavalo && f && s.tarefa !== 'oclusao') {
      const vel = Math.hypot(p.x - anterior.x, p.y - anterior.y) / Math.max(1e-3, p.t - anterior.t);
      if (vel > C.VEL_RAPIDO * 1.6 && api.tempo - s.ultimaRapida > 0.4 && s.tarefa !== 'limagem') { s.ultimaRapida = api.tempo; agitar(10, 'Movimento brusco.'); }
    }
    switch (s.tarefa) {
      case 'especulo': if (tipo === 'down') posicionarEspeculo(p, f); return;
      case 'diagnostico': if (tipo === 'down') marcar(p); return;
      case 'limpeza': return limpar(tipo, p, f);
      case 'limagem': return lima(tipo, p, f);
      case 'tratamento': if (tipo === 'down') tratar(p, f); return;
      case 'oclusao': return mandibula(tipo, p);
      default:
    }
  }
  function posicionarEspeculo(p, f) {
    if (Math.hypot(p.x - BOCA.x, p.y - BOCA.y) > BOCA.r + 20) { api.aviso('Clique na boca do cavalo.', 'info'); return; }
    if (f !== 'especulo') {
      perder('Instrumento inadequado para abrir a boca: ' + (f ? nome(f) : 'nenhum'), C.PEN_FERRAMENTA);
      agitar(18, 'Instrumento errado na boca.');
      api.aviso('Para abrir a boca, use o espéculo.', 'alerta');
      return;
    }
    s.especulo = true;
    s.tarefa = 'diagnostico';
    api.ferramentas([]);
    api.som('chord');
    api.aviso('Espéculo posicionado. Examine a boca.', 'ok');
    renderLado();
  }
  function marcar(p) {
    const d = denteEm(p, 4);
    if (!d) return;
    const i = s.marcados.findIndex((m) => m.dente === d.id);
    if (i >= 0 && s.marcados[i].tipo === s.tipoMarca) s.marcados.splice(i, 1);
    else if (i >= 0) s.marcados[i].tipo = s.tipoMarca;
    else s.marcados.push({ dente: d.id, tipo: s.tipoMarca });
    api.som('blip');
    renderLado();
  }
  function limpar(tipo, p, f) {
    if (f !== 'raspador' && f !== 'escova') {
      if (tipo === 'down' && f) {
        s.ferramentaErradaLimpeza++;
        api.aviso('Para o tártaro, use o raspador ou a escova rotativa.', 'alerta');
        if (f === 'grosa') agitar(15, 'Grosa nos dentes da frente machuca.');
      }
      return;
    }
    if (tipo !== 'down' && tipo !== 'move') return;
    // gengiva
    const naGengiva = ['sup', 'inf'].some((r) => p.y >= GENGIVA[r].y && p.y <= GENGIVA[r].y + GENGIVA[r].h) && p.x >= xsFrente.x0 && p.x <= xsFrente.x1;
    if (naGengiva) {
      if (api.tempo - s.ultimaGengiva > 0.6) {
        s.ultimaGengiva = api.tempo; s.gengiva++;
        agitar(18, 'O instrumento atingiu a gengiva.');
        api.aviso('Cuidado: isso é gengiva!', 'alerta');
      }
      return;
    }
    const raio = f === 'escova' ? 15 : 10;
    for (const t of s.tartaro) t.grade.pintar(p.x, p.y, raio);
    if (f === 'escova' && tipo === 'move' && s.arrasto) {
      const a = s.arrasto.ultimo, vel = Math.hypot(p.x - a.x, p.y - a.y) / Math.max(1e-3, p.t - a.t);
      if (vel > 700 && api.tempo - s.ultimaRapida > 0.5) { s.ultimaRapida = api.tempo; agitar(8, 'Escova rápida demais vibra e incomoda.'); }
    }
    if (s.arrasto) s.arrasto.ultimo = p;
    const rest = restanteTartaro();
    const b = api.$('vetCob'), barra = api.$('vetCobBarra'), ok = api.$('vetLimpOk');
    if (b) b.textContent = Math.round(rest * 100) + '%';
    if (barra) barra.style.width = Math.round(rest * 100) + '%';
    if (ok && ok.disabled && rest <= 0.3) { ok.disabled = false; ok.setAttribute('data-primario', ''); }
  }
  function lima(tipo, p, f) {
    const d = denteEm(p, 12, (x) => x.tipo === 'molar');
    if (tipo === 'down' && f !== 'grosa') {
      if (d && f) { perder('Instrumento inadequado na limagem: ' + nome(f), C.PEN_FERRAMENTA); api.aviso('A limagem é feita com a grosa.', 'alerta'); }
      return;
    }
    if (f !== 'grosa' || !s.arrasto) return;
    if (tipo === 'down') { s.arrasto.dente = d ? d.id : null; return; }
    if (tipo !== 'move') return;
    const a = s.arrasto.ultimo;
    if (d && d.id !== s.arrasto.dente) { s.arrasto.dente = d.id; s.arrasto.percorrido = 0; s.arrasto.inicioPassada = p.t; }
    s.arrasto.ultimo = p;
    if (!d) return;
    s.arrasto.percorrido += Math.hypot(p.x - a.x, p.y - a.y);
    if (s.arrasto.percorrido >= PASSADA) {
      const dt = Math.max(1e-3, p.t - s.arrasto.inicioPassada), vel = s.arrasto.percorrido / dt;
      const forte = vel > C.VEL_RAPIDO;
      V.limar(s.realizado, d.id, forte);
      s.passadas.push({ dente: d.id, forte, t: api.tempo });
      if (forte) agitar(22, 'Força excessiva na grosa.');
      else agitar(3);
      api.som('blip');
      s.arrasto.percorrido -= PASSADA; s.arrasto.inicioPassada = p.t;   // a sobra conta para a próxima passada
      renderLado();
    }
  }
  function mandibula(tipo, p) {
    if (tipo === 'down') { s.jawInicio = { x: p.x, jaw: s.jaw }; return; }
    if (tipo === 'up') { s.jawInicio = null; return; }
    if (tipo !== 'move' || !s.jawInicio) return;
    const lim = limiteJaw();
    let j = s.jawInicio.jaw + (p.x - s.jawInicio.x);
    if (Math.abs(j) >= lim) { j = Math.sign(j) * lim; if (lim < 80 && !s.travou) { s.travou = 0.6; api.aviso('Travou! Há um contato atrapalhando o deslize.', 'alerta'); } }
    s.jaw = j;
    const antes = s.testouDir + s.testouEsq;
    if (j >= lim - 2) s.testouDir = true;
    if (j <= -lim + 2) s.testouEsq = true;
    if (s.testouDir + s.testouEsq !== antes) { api.som('blip'); renderLado(); }
  }

  /* ================================================================ desenho (pixel art, no padrão da Biomedicina) */
  /* Tudo nas coordenadas de sempre (800 × 500); px (vet.js) converte para os pixels do campo, sem suavizar. */
  const K_ = '#1b1422';
  function tom(hex, k) {
    const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
    return '#' + [f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join('');
  }
  // caixa com contorno escuro (dente, gengiva, bochecha...): base, luz em cima, sombra embaixo
  function bloco(px, x, y, w, h, cor, luz) {
    px.R(x - 2.5, y - 2.5, w + 5, h + 5, K_);
    px.R(x, y, w, h, cor);
    if (luz !== false) { px.R(x, y, w, Math.max(2.5, h * 0.18), tom(cor, 0.25)); px.R(x, y + h - Math.max(2.5, h * 0.16), w, Math.max(2.5, h * 0.16), tom(cor, -0.18)); }
  }

  function desenhar(g, t, px) {
    px.R(0, 0, api.W, api.H, '#e6efe9');
    if (s.tarefa === 'cavalo' || s.tarefa === 'contencao' || s.tarefa === 'especulo') desenharPerfil(px, t);
    else if (s.tarefa === 'limpeza') desenharFrente(px, t);
    else if (s.tarefa === 'oclusao' || s.tarefa === 'prontuario') desenharOclusao(px, t);
    else desenharOdontograma(px, t);
    // agitado: a borda pisca em vermelho; parado: a tela escurece com o aviso
    if (s.cavalo && s.cavalo.agitado && Math.floor(t * 8) % 2) { px.contorno(4, 4, api.W - 8, api.H - 8, '#b3261e'); px.contorno(10, 10, api.W - 20, api.H - 20, '#b3261e'); }
    if (s.cavalo && s.cavalo.parado) {
      px.g.globalAlpha = 0.5; px.R(0, 0, api.W, api.H, '#3a0a08'); px.g.globalAlpha = 1;
      px.texto('Cavalo agitado: espere ' + Math.ceil(s.cavalo.pausa) + ' s', api.W / 2, api.H / 2, '#ffffff');
    }
    desenharCursor(px);
  }

  // a baia com o cavalo de perfil (pescoço, crina, cabeça com luz e sombra, cabresto laranja)
  function desenharPerfil(px, t) {
    px.R(0, 0, api.W, 380, '#d9c9a2');
    for (let y = 0; y < 380; y += 30) px.R(0, y, api.W, 2.5, '#cdb98e');
    px.R(0, 380, api.W, 120, '#c9b48a'); px.R(0, 380, api.W, 5, '#b39b70');
    for (let i = 0; i < 40; i++) px.R((i * 97) % 800, 395 + ((i * 53) % 90), 10, 2.5, '#e2d4a8');   // palha
    for (let x = 0; x < api.W; x += 60) { px.R(x, 60, 10, 320, '#5c4027'); px.R(x, 60, 3, 320, '#8b6b45'); }
    px.R(0, 60, api.W, 12, '#5c4027'); px.R(0, 60, api.W, 4, '#8b6b45'); px.R(0, 200, api.W, 10, '#5c4027'); px.R(0, 200, api.W, 3, '#8b6b45');
    if (!s.caso) { px.texto('Escolha o cavalo no painel ao lado', 400, 250, '#044C34'); return; }
    const c = s.caso, ag = s.cavalo && s.cavalo.agitado, bob = s.cavalo ? Math.round(Math.sin(t * (ag ? 14 : 1.5)) * (ag ? 4 : 1.5)) : 0;
    const Pm = c.pelagem, Pe = tom(c.pelagem, -0.3), Pc = tom(c.pelagem, 0.22), Cr = c.crina;
    const sob = (pts) => pts.map(([x, y]) => [x, y + bob]);
    // o pescoço e a crina
    const pescoco = sob([[170, 500], [190, 360], [250, 240], [360, 170], [450, 200], [380, 280], [350, 380], [360, 500]]);
    px.poli(pescoco.map(([x, y]) => [x - 4, y - 4]), K_); px.poli(pescoco, Pm);
    px.poli(sob([[200, 420], [240, 290], [330, 200], [360, 190], [300, 260], [260, 360], [250, 430]]), Pc);
    px.poli(sob([[178, 470], [200, 330], [262, 230], [360, 158], [372, 178], [280, 250], [220, 360], [210, 480]]), Cr);
    // a crina em FIOS (cabelo, não blocos): cada fio desce ondulando do alto do pescoço, com luz e sombra
    const CrC = tom(Cr, 0.3), CrE = tom(Cr, -0.3);
    for (let i = 0; i < 26; i++) {
      const u = i / 25, sx = 362 - u * 168, sy = 162 + u * 190, L = 50 + (i % 4) * 14;
      let ax = sx, ay = sy + bob;
      for (let j = 1; j <= 8; j++) {
        const bx = sx + (j / 8) * L * 0.55 + Math.sin(j * 0.9 + i) * 6, by = sy + (j / 8) * L + bob;
        px.linha(ax, ay, bx, by, j % 3 === 1 ? CrC : i % 2 ? CrE : Cr, 1);
        ax = bx; ay = by;
      }
    }
    // a cabeça: contorno, base, luz na testa, sombra na bochecha
    const cab = sob([[350, 170], [420, 145], [470, 168], [630, 290], [640, 322], [610, 350], [560, 345], [470, 300], [420, 290], [372, 255]]);
    px.poli(cab.map(([x, y]) => [x - 4, y - 4]), K_); px.poli(cab.map(([x, y]) => [x + 4, y + 4]), K_); px.poli(cab, Pm);
    px.poli(sob([[380, 170], [430, 152], [470, 172], [600, 270], [560, 268], [460, 210], [400, 200]]), Pc);
    px.poli(sob([[430, 260], [520, 300], [560, 340], [470, 300]]), Pe);
    px.poli(sob([[560, 300], [630, 290], [640, 322], [610, 350], [560, 345]]), tom(Pm, 0.35));  // o focinho mais claro
    // as orelhas (em pé; para trás quando agitado)
    const orelha = ag ? sob([[370, 165], [330, 128], [395, 150]]) : sob([[380, 160], [392, 102], [410, 150]]);
    px.poli(orelha.map(([x, y]) => [x - 3, y - 3]), K_); px.poli(orelha, Pm); px.poli(orelha.map(([x, y], i) => (i === 1 ? [x, y + 10] : [x + (i ? -3 : 3), y])), Pe);
    // o olho (calmo ou arregalado), a narina e a boca
    if (ag) { px.elipse(462, 196 + bob, 12, 11, K_); px.elipse(462, 196 + bob, 10, 9, '#ffffff'); px.disco(464, 197 + bob, 4, K_); px.R(463, 193 + bob, 2.5, 2.5, '#ffffff'); }
    else { px.elipse(462, 196 + bob, 10, 8, K_); px.R(456, 190 + bob, 5, 5, '#ffffff'); }
    px.elipse(612, 300 + bob, 9, 6, K_); px.linha(560, 335 + bob, 616, 338 + bob, K_, 1);
    // o cabresto (laranja) e a corda da contenção
    px.linha(420, 160 + bob, 440, 300 + bob, '#ED721B', 2); px.linha(440, 262 + bob, 590, 280 + bob, '#ED721B', 2);
    if (s.contencao) { px.linha(440, 300 + bob, 300, 380, '#6b4a2a', 1); px.linha(300, 380, 120, 380, '#6b4a2a', 1); }
    if (s.tarefa === 'especulo' && Math.floor(t * 4) % 2) { px.anel(BOCA.x, BOCA.y, BOCA.r, '#ED721B', 2); px.texto('boca', BOCA.x, BOCA.y + BOCA.r + 18, '#a24b0c'); }
    const tc = { sedacao: 'Contido: cabresto + sedação leve', curto: 'Contido: cabeça amarrada curta', nenhuma: 'Sem contenção' }[s.contencao];
    if (tc) px.texto(tc, 20 + 220, 30, '#ffffff');
  }

  // a boca aberta vista de cima: palato, gengivas, língua, bochechas e os dentes (com os achados).
  // Rótulos inteiros, na fonte do jogo, sem sobrepor nada. O número do dente aparece SÓ no dente da tarefa atual
  // (que pisca com contorno amarelo) e no dente sob o mouse.
  function desenharOdontograma(px, t) {
    bloco(px, 10, 80, 780, 340, '#c9707e', false); px.R(10, 80, 780, 10, '#d98a96');
    bloco(px, 60, 100, 680, 100, '#e3a0a7'); bloco(px, 60, 300, 680, 100, '#e3a0a7');
    px.elipse(400, 250, 232, 34, '#a85a66'); px.elipse(400, 250, 230, 32, '#d4848f'); px.elipse(385, 243, 150, 11, '#e6a2ab');
    px.texto('Língua', 400, 252, '#ffe0e4');
    px.texto('Arcada superior', 400, 91, '#ffffff'); px.texto('Arcada inferior', 400, 412, '#ffffff');
    px.texto('Lado direito do cavalo', 182, 62, '#ffffff'); px.texto('Lado esquerdo do cavalo', 612, 62, '#ffffff');
    const ficha = s.caso ? V.fichaDesgaste(s.caso.achados) : [], hover = s.ponteiro ? denteEm(s.ponteiro, 4) : null, alvo = alvoAtual();
    const pisca = Math.floor(t * 3) % 2;
    for (const d of DENTES) {
      const achado = s.caso.achados.find((a) => a.dente === d.id);
      if (d.tipo === 'bochecha') {
        bloco(px, d.x, d.y, d.w, d.h, '#b85e6c');
        if (achado && achado.tipo === 'ferida' && !s.tratados.includes(d.id)) {
          const perto = dente(achado.perto), y = perto ? perto.y + perto.h / 2 : d.y + d.h / 2;
          px.elipse(d.x + d.w / 2, y, 13, 18, K_); px.elipse(d.x + d.w / 2, y, 11, 16, '#f0832a'); px.elipse(d.x + d.w / 2, y, 5, 8, '#ffd23a');   // a ferida: um alerta, sem nada gráfico
        } else if (achado && s.tratados.includes(d.id)) px.elipse(d.x + d.w / 2, d.y + d.h / 2, 10, 14, '#f6ecd2');
      } else {
        bloco(px, d.x, d.y, d.w, d.h, '#fbf6e8');
        if (d.tipo === 'molar') px.R(d.x + 6, d.y + d.h / 2, d.w - 12, 2.5, '#e1d6b8');
        if (achado) desenharAchado(px, d, achado, ficha);
        if (s.realizado[d.id] && !ficha.some((f) => f.dente === d.id)) px.R(d.x + 3, d.y + 3, d.w - 6, d.h - 6, '#e7b9a8');
      }
      const marca = s.marcados.find((m) => m.dente === d.id);
      if (s.tarefa === 'diagnostico' && marca) { const cor = G.tipos[marca.tipo].cor; px.contorno(d.x - 5, d.y - 5, d.w + 10, d.h + 10, cor); px.contorno(d.x - 7.5, d.y - 7.5, d.w + 15, d.h + 15, cor); px.disco(d.x + d.w, d.y, 9, K_); px.disco(d.x + d.w, d.y, 7, cor); }
      if (hover === d && (s.tarefa === 'diagnostico' || s.tarefa === 'limagem' || s.tarefa === 'tratamento')) px.contorno(d.x - 3, d.y - 3, d.w + 6, d.h + 6, '#044C34');
      // o dente da tarefa atual: contorno amarelo piscando
      if (alvo === d.id && pisca) { px.contorno(d.x - 5, d.y - 5, d.w + 10, d.h + 10, K_); px.contorno(d.x - 7.5, d.y - 7.5, d.w + 15, d.h + 15, '#ffd23a'); px.contorno(d.x - 10, d.y - 10, d.w + 20, d.h + 20, '#ffd23a'); }
    }
    // os rótulos das bochechas (inteiros, encostados nas bordas, sem cobrir a língua)
    px.texto('Bochecha', 14, 216, '#ffffff', 'e'); px.texto('Bochecha', 786, 216, '#ffffff', 'd');
    // o número: só no alvo e no dente sob o mouse (por cima de tudo)
    for (const id of [alvo, hover && hover.id]) {
      const d = id && dente(id);
      if (!d || d.tipo === 'bochecha') continue;
      px.texto(d.id, d.x + d.w / 2, d.row === 'sup' ? d.y - 14 : d.y + d.h + 14, id === alvo ? '#ffd23a' : '#ffffff');
    }
    // o espéculo nas bordas
    px.R(12, 246, 48, 8, '#6b717b'); px.R(740, 246, 48, 8, '#6b717b'); px.R(12, 246, 48, 3, '#c9ccd3'); px.R(740, 246, 48, 3, '#c9ccd3');
  }
  function desenharAchado(px, d, a, ficha) {
    const f = ficha.find((x) => x.dente === d.id), resto = f ? Math.max(0, 1 - (s.realizado[d.id] || 0) / f.desgaste) : 1;
    if (a.tipo === 'ponta' && resto > 0) { const tam = 12 * resto; px.poli([[d.x + 6, d.y], [d.x + d.w / 2, d.y - tam], [d.x + d.w - 6, d.y]], G.tipos.ponta.cor); }
    if (a.tipo === 'gancho' && resto > 0) {
      const tam = 16 * resto, frente = (d.id.endsWith('06') ? 1 : -1) * (d.id[0] === '1' || d.id[0] === '4' ? 1 : -1), x = frente > 0 ? d.x + d.w : d.x;
      px.poli([[x, d.y + 8], [x + frente * tam, d.y + d.h / 2], [x, d.y + d.h - 8]], G.tipos.gancho.cor);
    }
    if (a.tipo === 'carie' && !s.tratados.includes(d.id)) { const feito = s.seq ? s.seq.feitas.includes(d.id + '-0') : false; px.elipse(d.x + d.w / 2, d.y + d.h / 2, 9, 12, feito ? '#e9e0c6' : G.tipos.carie.cor); }
    else if (a.tipo === 'carie') px.elipse(d.x + d.w / 2, d.y + d.h / 2, 9, 12, '#d9e4e8');
    if (a.tipo === 'tartaro' && !s.proc.etapas[1].concluida) { if (d.row === 'inf') px.R(d.x + 1, d.y + d.h - 16, d.w - 2, 15, G.tipos.tartaro.cor); else px.R(d.x + 1, d.y + 1, d.w - 2, 15, G.tipos.tartaro.cor); }
    if (f && (s.realizado[d.id] || 0) > f.desgaste + G.toleranciaDesgaste) px.disco(d.x + d.w / 2, d.y + d.h / 2, 6, '#f0832a');   // passou do ponto (alerta)
  }

  // a vista de frente (incisivos e caninos) com o tártaro em grade
  function desenharFrente(px) {
    bloco(px, 60, 20, 680, 450, '#7d3640', false);
    px.texto('Vista aproximada · incisivos e caninos', 400, 8, '#ffffff');
    for (const r of ['sup', 'inf']) { const gg = GENGIVA[r]; bloco(px, xsFrente.x0 - 20, gg.y, xsFrente.x1 - xsFrente.x0 + 40, gg.h, '#e88a98'); }
    px.texto('gengiva', xsFrente.x1 + 50, GENGIVA.sup.y + 17, '#ffffff'); px.texto('gengiva', xsFrente.x1 + 50, GENGIVA.inf.y + 17, '#ffffff');
    const sob = s.ponteiro ? FRENTE.find((d) => s.ponteiro.x >= d.x && s.ponteiro.x <= d.x + d.w && s.ponteiro.y >= d.y && s.ponteiro.y <= d.y + d.h) : null;
    for (const d of FRENTE) bloco(px, d.x, d.y, d.w, d.h, '#fbf6e8');
    if (sob) px.texto(sob.id, sob.x + sob.w / 2, sob.row === 'sup' ? sob.y + sob.h - 16 : sob.y + 18, '#4d4256');
    for (const tt of s.tartaro) {
      const gr = tt.grade;
      for (let l = 0; l < gr.lins; l++) for (let k = 0; k < gr.cols; k++) {
        if (gr.v[l * gr.cols + k]) continue;
        px.R(gr.ret.x + k * gr.cel, gr.ret.y + l * gr.cel, gr.cel, gr.cel, (k + l) % 3 ? '#b8963b' : '#a5832e');
      }
    }
  }

  // o teste de oclusão (vista de frente): a arcada de cima fixa, a mandíbula arrasta no trilho
  function desenharOclusao(px, t) {
    px.texto('Teste de excursão lateral (vista de frente)', 400, 30, '#ffffff');
    const lim = limiteJaw();
    bloco(px, 220, 110, 360, 110, '#b07a6a');
    for (let i = 0; i < 12; i++) bloco(px, 236 + i * 28, 196, 22, 26, '#fbf6e8');
    const j = s.jaw;
    bloco(px, 220 + j, 250, 360, 110, '#9c6a5c');
    for (let i = 0; i < 12; i++) bloco(px, 236 + i * 28 + j, 228, 22, 26, '#fbf6e8');
    px.texto('< arraste a mandíbula >', 400 + j, 312, '#ffffff');
    if (s.travou > 0 && Math.floor(t * 10) % 2) { const x = j > 0 ? 560 + j : 240 + j; px.disco(x, 225, 18, K_); px.disco(x, 225, 16, '#f0832a'); }
    bloco(px, 300, 400, 200, 10, '#c9dbd2', false); px.R(400 - lim * 1.2, 400, lim * 2.4, 10, '#2ea062');
    px.disco(400 + j * 1.2, 405, 11, K_); px.disco(400 + j * 1.2, 405, 9, '#ED721B');
    px.texto(s.testouEsq ? 'esquerda ok' : 'esquerda', 240, 405, s.testouEsq ? '#ffffff' : '#ffffff');
    px.texto(s.testouDir ? 'direita ok' : 'direita', 560, 405, s.testouDir ? '#ffffff' : '#ffffff');
    if (s.tarefa === 'prontuario') px.texto('Registrado: ' + (s.registro === 'adequada' ? 'oclusão adequada' : 'com interferência'), 400, 460, '#ffffff');
  }

  function desenharCursor(px) {
    const p = s.ponteiro, f = api.ferramenta;
    if (!p || !f || !DL.VetArte) return;
    DL.VetArte.instrumento(px.g, f, Math.round(p.x * px.K) + 4, Math.round(p.y * px.K) + 4);
  }
})();
