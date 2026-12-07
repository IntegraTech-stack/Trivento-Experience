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
    desenhar(g, t) { if (s) desenhar(g, t); },
    geometria: { DENTES, FRENTE, GENGIVA, BOCA },   // posições na tela (800 × 500), usadas pelos testes de navegador
    estado: () => s,
  };
  DL.VetModos = DL.VetModos || {};
  DL.VetModos.grandes = MODO;

  function perder(texto, pontos) { s.perdas.push(V.perda(texto, pontos)); }
  function agitar(qtd, motivo) {
    if (!s.cavalo) return;
    if (s.cavalo.agitar(qtd, motivo)) { api.aviso('Cavalo agitado! ' + (motivo || 'Vá com calma.'), 'alerta', 3); api.som('blip'); }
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
      <table><thead><tr><th>Dente</th><th>Alteração</th><th>Ficha (indicado)</th><th>Realizado</th></tr></thead><tbody>${linhas}</tbody></table>
      <ul style="margin-top:8px">${trat}</ul>
    </section>`;
  }
  function fichaCaso(aberta) {
    if (!s.caso) return '';
    const esc = api.esc;
    if (!s.diagnostico) {
      return `<details class="vet__ficha"><summary>Ficha · ${esc(s.caso.nome)}</summary><p>${esc(s.caso.queixa)}</p><p><b>Temperamento:</b> ${esc(s.caso.temperamento)}</p></details>`;
    }
    return `<details class="vet__ficha" ${aberta ? 'open' : ''}><summary>Ficha do caso · ${esc(s.caso.nome)}</summary>
      <table><thead><tr><th>Local</th><th>Alteração</th><th>Indicação</th></tr></thead><tbody>
      ${s.caso.achados.map((a) => `<tr><td>${esc(a.dente.startsWith('bochecha') ? V.rotuloDente(a.dente) : a.dente)}</td><td>${esc(G.tipos[a.tipo].nome)}</td>
        <td>${a.desgaste ? 'limar ' + V.fmtMm(a.desgaste) : a.tratamento ? a.tratamento.map((t) => esc(nome(t))).join(' → ') : 'remover'}</td></tr>`).join('')}
      </tbody></table></details>`;
  }

  /* ================================================================ painel lateral */
  function cabecalho(titulo, texto) {
    const e = s.proc.atual;
    return `<div class="vet__tarefa"><span class="vet__tarefa-etapa">Etapa ${s.proc.indice + 1} de 5 · ${api.esc(e ? e.nome : '')}</span>
      <h3>${api.esc(titulo)}</h3>${texto ? `<p>${texto}</p>` : ''}</div>`;
  }
  function renderLado() {
    const esc = api.esc, l = () => api.$('vetLado');
    switch (s.tarefa) {
      case 'cavalo':
        api.lado(cabecalho('Escolha o cavalo', 'Qual paciente chegou hoje para a odontologia?') + `
          <div class="vet__escolhas">${Object.entries(G.cavalos).map(([id, c], i) => `
            <button type="button" class="vet__escolha" data-cav="${id}" ${i === 0 ? 'data-primario' : ''}>
              <b>🐎 ${esc(c.nome)}</b><span>${esc(c.raca)} · ${esc(c.sexo)}, ${esc(c.idade)}</span>
              <small>${esc(c.queixa)}</small><small><b>Temperamento:</b> ${esc(c.temperamento)}</small>
            </button>`).join('')}</div>`);
        l().querySelectorAll('[data-cav]').forEach((b) => { b.onclick = () => escolherCavalo(b.dataset.cav); });
        return;
      case 'contencao':
        api.lado(cabecalho('Contenção', 'Como conter o cavalo com segurança para o exame da boca?') + `
          <div class="vet__escolhas">
            <button type="button" class="vet__escolha" data-cont="sedacao" data-primario><b>Cabresto + sedação leve</b><small>Aplicada pelo veterinário; o cavalo fica tranquilo e em pé.</small></button>
            <button type="button" class="vet__escolha" data-cont="curto"><b>Amarrar a cabeça bem curta</b><small>Prende a cabeça firme no tronco de contenção.</small></button>
            <button type="button" class="vet__escolha" data-cont="nenhuma"><b>Sem contenção</b><small>Alguém segura o cabresto com a mão.</small></button>
          </div>` + fichaCaso());
        l().querySelectorAll('[data-cont]').forEach((b) => { b.onclick = () => escolherContencao(b.dataset.cont); });
        return;
      case 'especulo':
        api.lado(cabecalho('Abrir a boca', 'Escolha o <b>espéculo</b> na barra e clique na boca do cavalo para posicioná-lo.') + fichaCaso());
        return;
      case 'diagnostico': {
        api.lado(cabecalho('Exame da boca', 'Escolha o tipo de alteração e clique no dente (ou na bochecha) onde você a vê. Clique de novo para desmarcar.') + `
          <div class="vet__tipos">${Object.entries(G.tipos).map(([id, x]) => `<button type="button" class="vet__tipo${s.tipoMarca === id ? ' is-on' : ''}" data-tipo="${id}" title="${esc(x.texto)}"><i style="background:${x.cor}"></i>${esc(x.nome)}</button>`).join('')}</div>
          <p class="vet__obs">${esc(G.tipos[s.tipoMarca].texto)}</p>
          <ul class="vet__marcados">${s.marcados.length ? s.marcados.map((m, i) => `<li><span>${esc(V.rotuloDente(m.dente))} · ${esc(G.tipos[m.tipo].nome)}</span><button type="button" data-tirar="${i}" aria-label="Desmarcar">✕</button></li>`).join('') : '<li><span>Nenhuma alteração marcada ainda.</span></li>'}</ul>
          <button type="button" class="vet__btn vet__btn--largo" id="vetDiagOk" ${s.marcados.length ? 'data-primario' : 'disabled'}>Concluir avaliação</button>` + fichaCaso());
        l().querySelectorAll('[data-tipo]').forEach((b) => { b.onclick = () => { s.tipoMarca = b.dataset.tipo; renderLado(); }; });
        l().querySelectorAll('[data-tirar]').forEach((b) => { b.onclick = () => { s.marcados.splice(+b.dataset.tirar, 1); renderLado(); }; });
        api.$('vetDiagOk').onclick = concluirDiagnostico;
        return;
      }
      case 'limpeza': {
        const rest = Math.round(restanteTartaro() * 100);
        api.lado(cabecalho('Limpeza do tártaro', 'Com o <b>raspador</b> ou a <b>escova rotativa</b>, passe sobre o tártaro (amarelo). Não encoste na gengiva (rosa).') + `
          <div class="vet__progresso"><span>Tártaro restante</span><b id="vetCob">${rest}%</b><div class="vet__barra"><i id="vetCobBarra" style="width:${rest}%"></i></div></div>
          <button type="button" class="vet__btn vet__btn--largo" id="vetLimpOk" ${rest <= 30 ? 'data-primario' : 'disabled'}>Concluir limpeza</button>
          <p class="vet__obs">Movimentos curtos e calmos. Pressa agita o cavalo.</p>` + fichaCaso());
        api.$('vetLimpOk').onclick = concluirLimpeza;
        return;
      }
      case 'limagem': {
        const ficha = V.fichaDesgaste(s.caso.achados);
        api.lado(cabecalho('Limagem (flutuação)', 'Com a <b>grosa</b>, arraste para lá e para cá sobre o dente. Passada calma: 0,5 mm · passada rápida: 1 mm e agita o cavalo.') + `
          <table class="vet__tabela-lima"><thead><tr><th>Dente</th><th>Ficha</th><th>Feito</th></tr></thead><tbody id="vetLimaTabela">${linhasLima(ficha)}</tbody></table>
          <button type="button" class="vet__btn vet__btn--largo" id="vetLimaOk" data-primario>Concluir limagem</button>
          <p class="vet__obs">Lime só os dentes da ficha, exatamente o indicado.</p>` + fichaCaso(false));
        api.$('vetLimaOk').onclick = concluirLimagem;
        return;
      }
      case 'tratamento': {
        const prox = s.seq.proximas();
        api.lado(cabecalho('Tratamento das lesões', 'Escolha o item certo na barra e clique na lesão. Cada lesão tem os passos na ordem da ficha.') + `
          <ul class="vet__marcados">${s.caso.achados.filter((a) => a.tratamento).map((a) => {
            const feito = s.tratados.includes(a.dente);
            const prx = prox.find((x) => x.dente === a.dente);
            return `<li><span>${esc(G.tipos[a.tipo].nome)} · ${esc(V.rotuloDente(a.dente))}${prx ? ' — agora: <b>' + esc(prx.textoCurto) + '</b>' : ''}</span><b>${feito ? '✓' : ''}</b></li>`;
          }).join('')}</ul>` + fichaCaso(true));
        return;
      }
      case 'oclusao':
        api.lado(cabecalho('Teste de oclusão', 'Arraste a <b>mandíbula</b> (arcada de baixo) para a esquerda e para a direita, até o fim, para checar se as arcadas deslizam.') + `
          <ul class="vet__marcados"><li><span>← Excursão para a esquerda</span><b>${s.testouEsq ? '✓' : ''}</b></li><li><span>Excursão para a direita →</span><b>${s.testouDir ? '✓' : ''}</b></li></ul>
          <p class="vet__obs">Depois registre o resultado no prontuário:</p>
          <div class="vet__opcoes">
            <button type="button" class="vet__btn vet__btn--ghost" data-ocl="adequada" ${s.testouEsq && s.testouDir ? '' : 'disabled'}>Oclusão adequada</button>
            <button type="button" class="vet__btn vet__btn--ghost" data-ocl="interferencia" ${s.testouEsq && s.testouDir ? '' : 'disabled'}>Com interferência</button>
          </div>
          <button type="button" class="vet__btn vet__btn--mini vet__btn--ghost" id="vetPularTeste">Registrar sem testar</button>` + fichaCaso());
        l().querySelectorAll('[data-ocl]').forEach((b) => { b.onclick = () => registrarOclusao(b.dataset.ocl); });
        api.$('vetPularTeste').onclick = () => { l().querySelectorAll('[data-ocl]').forEach((b) => { b.disabled = false; }); };
        return;
      case 'prontuario':
        api.lado(cabecalho('Prontuário', 'Confira o registro do atendimento e finalize.') + htmlProntuario(false) + `
          <button type="button" class="vet__btn vet__btn--largo" id="vetRegistrar" data-primario>Registrar no prontuário e finalizar</button>`);
        api.$('vetRegistrar').onclick = finalizar;
        return;
      default:
    }
  }
  function linhasLima(ficha) {
    const tol = G.toleranciaDesgaste;
    const linhas = ficha.map((f) => {
      const r = s.realizado[f.dente] || 0, dif = r - f.desgaste;
      const cls = Math.abs(dif) <= tol ? (Math.abs(dif) < 0.01 ? 'is-ok' : '') : dif > 0 ? 'is-ruim' : '';
      return `<tr><td>${f.dente} <small>${G.tipos[f.tipo].nome.toLowerCase()}</small></td><td>${V.fmtMm(f.desgaste)}</td><td class="${cls}">${V.fmtMm(r)}</td></tr>`;
    });
    for (const d of Object.keys(s.realizado)) if (!ficha.some((f) => f.dente === d)) linhas.push(`<tr><td>${d} <small>sem indicação</small></td><td>—</td><td class="is-ruim">${V.fmtMm(s.realizado[d])}</td></tr>`);
    return linhas.join('');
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
      const tab = api.$('vetLimaTabela');
      if (tab) tab.innerHTML = linhasLima(V.fichaDesgaste(s.caso.achados));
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

  /* ================================================================ desenho */
  function rr(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function texto(g, t, x, y, cor, tam, alinhar, peso) {
    g.font = (peso || '600') + ' ' + (tam || 12) + 'px system-ui, sans-serif';
    g.textAlign = alinhar || 'center'; g.textBaseline = 'middle';
    g.fillStyle = cor; g.fillText(t, x, y);
  }

  function desenhar(g, t) {
    const W = api.W, H = api.H;
    g.fillStyle = '#e6efe9'; g.fillRect(0, 0, W, H);
    if (s.tarefa === 'cavalo' || s.tarefa === 'contencao' || s.tarefa === 'especulo') desenharPerfil(g, t);
    else if (s.tarefa === 'limpeza') desenharFrente(g, t);
    else if (s.tarefa === 'oclusao' || s.tarefa === 'prontuario') desenharOclusao(g, t);
    else desenharOdontograma(g, t);
    // tremor quando agitado
    if (s.cavalo && s.cavalo.agitado) {
      g.strokeStyle = 'rgba(179,38,30,' + (0.35 + 0.25 * Math.sin(t * 12)) + ')'; g.lineWidth = 8; g.strokeRect(4, 4, W - 8, H - 8);
    }
    if (s.cavalo && s.cavalo.parado) {
      g.fillStyle = 'rgba(110,20,16,0.45)'; g.fillRect(0, 0, W, H);
      texto(g, 'Cavalo agitado: espere ' + Math.ceil(s.cavalo.pausa) + ' s', W / 2, H / 2, '#fff', 24, 'center', '800');
    }
    desenharCursor(g);
  }

  function desenharPerfil(g, t) {
    // baia com o cavalo de perfil
    g.fillStyle = '#c9b48a'; g.fillRect(0, 380, api.W, 120);
    g.fillStyle = '#8b6b45';
    for (let x = 0; x < api.W; x += 60) g.fillRect(x, 60, 8, 320);
    g.fillRect(0, 60, api.W, 10); g.fillRect(0, 200, api.W, 8);
    if (!s.caso) {
      texto(g, 'Escolha o cavalo no painel ao lado →', 400, 250, '#044C34', 20, 'center', '700');
      return;
    }
    const c = s.caso, bob = s.cavalo ? Math.sin(t * (s.cavalo.agitado ? 14 : 1.5)) * (s.cavalo.agitado ? 4 : 1.5) : 0;
    g.save(); g.translate(0, bob);
    // pescoço
    g.fillStyle = c.pelagem;
    g.beginPath(); g.moveTo(170, 500); g.quadraticCurveTo(220, 250, 360, 170); g.lineTo(450, 200); g.quadraticCurveTo(340, 300, 360, 500); g.closePath(); g.fill();
    // crina
    g.fillStyle = c.crina;
    g.beginPath(); g.moveTo(178, 470); g.quadraticCurveTo(222, 240, 360, 158); g.lineTo(372, 178); g.quadraticCurveTo(250, 260, 210, 480); g.closePath(); g.fill();
    // cabeça
    g.fillStyle = c.pelagem;
    g.beginPath(); g.moveTo(350, 170); g.quadraticCurveTo(420, 140, 470, 170); g.lineTo(630, 290); g.quadraticCurveTo(650, 330, 610, 350);
    g.lineTo(560, 345); g.quadraticCurveTo(470, 300, 420, 290); g.quadraticCurveTo(380, 260, 350, 170); g.closePath(); g.fill();
    // orelhas, olho, narina, boca
    g.beginPath(); g.moveTo(380, 160); g.lineTo(392, 105); g.lineTo(410, 150); g.fill();
    g.fillStyle = '#1b120b'; g.beginPath(); g.ellipse(462, 196, 9, 7, 0.4, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(465, 194, 2, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2b1d12'; g.beginPath(); g.ellipse(612, 300, 8, 5, 0.6, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#2b1d12'; g.lineWidth = 3; g.beginPath(); g.moveTo(560, 335); g.quadraticCurveTo(590, 330, 616, 338); g.stroke();
    // cabresto
    g.strokeStyle = '#ED721B'; g.lineWidth = 6;
    g.beginPath(); g.moveTo(420, 160); g.lineTo(440, 300); g.stroke();
    g.beginPath(); g.moveTo(440, 262); g.quadraticCurveTo(540, 255, 590, 280); g.stroke();
    if (s.contencao) { g.strokeStyle = '#6b4a2a'; g.lineWidth = 3; g.beginPath(); g.moveTo(440, 300); g.quadraticCurveTo(300, 420, 120, 380); g.stroke(); }
    // espéculo
    if (s.tarefa === 'especulo') {
      g.strokeStyle = 'rgba(237,114,27,' + (0.5 + 0.4 * Math.sin(t * 5)) + ')'; g.lineWidth = 3; g.setLineDash([6, 5]);
      g.beginPath(); g.arc(BOCA.x, BOCA.y, BOCA.r, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
      texto(g, 'boca', BOCA.x, BOCA.y + BOCA.r + 14, '#a24b0c', 12);
    }
    g.restore();
    const tc = { sedacao: 'Contido: cabresto + sedação leve', curto: 'Contido: cabeça amarrada curta', nenhuma: 'Sem contenção' }[s.contencao];
    if (tc) texto(g, tc, 20, 30, '#044C34', 14, 'left', '700');
  }

  function desenharOdontograma(g, t) {
    // boca aberta vista de cima: palato, língua, gengivas, bochechas
    rr(g, 10, 80, 780, 340, 40); g.fillStyle = '#c9707e'; g.fill();
    g.fillStyle = '#e3a0a7'; rr(g, 60, 100, 680, 100, 18); g.fill(); rr(g, 60, 300, 680, 100, 18); g.fill();   // gengivas
    g.fillStyle = '#d4848f'; g.beginPath(); g.ellipse(400, 250, 300, 38, 0, 0, Math.PI * 2); g.fill();          // língua
    texto(g, 'língua', 400, 250, '#8a3a46', 12);
    texto(g, 'ARCADA SUPERIOR', 400, 92, '#fff', 11, 'center', '700');
    texto(g, 'ARCADA INFERIOR', 400, 410, '#fff', 11, 'center', '700');
    texto(g, 'lado direito do cavalo', 182, 60, '#4d6359', 12);
    texto(g, 'lado esquerdo do cavalo', 612, 60, '#4d6359', 12);
    const ficha = s.caso ? V.fichaDesgaste(s.caso.achados) : [];
    const hover = s.ponteiro ? denteEm(s.ponteiro, 4) : null;
    for (const d of DENTES) {
      const achado = s.caso.achados.find((a) => a.dente === d.id);
      if (d.tipo === 'bochecha') {
        rr(g, d.x, d.y, d.w, d.h, 12); g.fillStyle = '#b85e6c'; g.fill();
        texto(g, 'bochecha', d.x + d.w / 2, d.y + d.h + 12, '#4d6359', 10);
        if (achado && achado.tipo === 'ferida' && !s.tratados.includes(d.id)) {
          const perto = dente(achado.perto), y = perto ? perto.y + perto.h / 2 : d.y + d.h / 2;
          g.fillStyle = '#d64561'; g.beginPath(); g.ellipse(d.x + d.w / 2, y, 11, 16, 0, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#f7d36b'; g.beginPath(); g.ellipse(d.x + d.w / 2, y, 5, 8, 0, 0, Math.PI * 2); g.fill();
        } else if (achado && s.tratados.includes(d.id)) {
          g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(d.x + d.w / 2, d.y + d.h / 2, 10, 14, 0, 0, Math.PI * 2); g.fill();
        }
      } else {
        rr(g, d.x, d.y, d.w, d.h, d.tipo === 'molar' ? 6 : 4);
        g.fillStyle = '#fbf6e8'; g.fill();
        g.strokeStyle = '#cbbf9f'; g.lineWidth = 1; g.stroke();
        if (d.tipo === 'molar') { g.strokeStyle = '#e1d6b8'; g.beginPath(); g.moveTo(d.x + 6, d.y + d.h / 2); g.lineTo(d.x + d.w - 6, d.y + d.h / 2); g.stroke(); }
        if (achado) desenharAchado(g, d, achado, ficha);
        if (s.realizado[d.id] && !ficha.some((f) => f.dente === d.id)) { g.fillStyle = 'rgba(179,38,30,0.35)'; rr(g, d.x + 3, d.y + 3, d.w - 6, d.h - 6, 4); g.fill(); }
        texto(g, d.id, d.x + d.w / 2, d.row === 'sup' ? d.y - 9 : d.y + d.h + 10, '#fff', d.tipo === 'molar' ? 11 : 9, 'center', '700');
      }
      const marca = s.marcados.find((m) => m.dente === d.id);
      if (s.tarefa === 'diagnostico' && marca) {
        g.strokeStyle = G.tipos[marca.tipo].cor; g.lineWidth = 4; rr(g, d.x - 4, d.y - 4, d.w + 8, d.h + 8, 8); g.stroke();
        g.fillStyle = G.tipos[marca.tipo].cor; g.beginPath(); g.arc(d.x + d.w, d.y, 7, 0, Math.PI * 2); g.fill();
        texto(g, '✓', d.x + d.w, d.y + 0.5, '#fff', 10, 'center', '800');
      }
      if (hover === d && (s.tarefa === 'diagnostico' || s.tarefa === 'limagem' || s.tarefa === 'tratamento')) {
        g.strokeStyle = 'rgba(4,76,52,0.7)'; g.lineWidth = 2; rr(g, d.x - 2, d.y - 2, d.w + 4, d.h + 4, 7); g.stroke();
      }
    }
    // espéculo nas bordas
    g.strokeStyle = '#9aa3a7'; g.lineWidth = 6;
    g.beginPath(); g.moveTo(12, 250); g.lineTo(60, 250); g.moveTo(740, 250); g.lineTo(788, 250); g.stroke();
    if (s.tarefa === 'tratamento' && s.seq) {
      for (const a of s.seq.proximas()) {
        g.strokeStyle = 'rgba(237,114,27,' + (0.45 + 0.35 * Math.sin(t * 5)) + ')'; g.lineWidth = 2.5;
        g.beginPath(); g.arc(a.x, a.y, a.r, 0, Math.PI * 2); g.stroke();
      }
    }
  }
  function desenharAchado(g, d, a, ficha) {
    const f = ficha.find((x) => x.dente === d.id);
    const resto = f ? Math.max(0, 1 - (s.realizado[d.id] || 0) / f.desgaste) : 1;
    if (a.tipo === 'ponta' && resto > 0) {
      const tam = 12 * resto, y = d.row === 'sup' ? d.y : d.y;   // ponta na borda voltada para a bochecha/língua
      g.fillStyle = G.tipos.ponta.cor;
      g.beginPath(); g.moveTo(d.x + 6, y); g.lineTo(d.x + d.w / 2, y - tam); g.lineTo(d.x + d.w - 6, y); g.closePath(); g.fill();
    }
    if (a.tipo === 'gancho' && resto > 0) {
      const tam = 16 * resto;
      const frente = (d.id.endsWith('06') ? 1 : -1) * (d.id[0] === '1' || d.id[0] === '4' ? 1 : -1);   // 06 aponta para o centro, 11 para fora
      const x = frente > 0 ? d.x + d.w : d.x;
      g.fillStyle = G.tipos.gancho.cor;
      g.beginPath(); g.moveTo(x, d.y + 8); g.lineTo(x + frente * tam, d.y + d.h / 2); g.lineTo(x, d.y + d.h - 8); g.closePath(); g.fill();
    }
    if (a.tipo === 'carie' && !s.tratados.includes(d.id)) {
      const feito = s.seq ? s.seq.feitas.includes(d.id + '-0') : false;
      g.fillStyle = feito ? '#e9e0c6' : G.tipos.carie.cor;
      g.beginPath(); g.ellipse(d.x + d.w / 2, d.y + d.h / 2, 9, 12, 0, 0, Math.PI * 2); g.fill();
    } else if (a.tipo === 'carie') {
      g.fillStyle = '#d9e4e8'; g.beginPath(); g.ellipse(d.x + d.w / 2, d.y + d.h / 2, 9, 12, 0, 0, Math.PI * 2); g.fill();
    }
    if (a.tipo === 'tartaro' && !s.proc.etapas[1].concluida) {
      g.fillStyle = G.tipos.tartaro.cor;
      if (d.row === 'inf') rr(g, d.x + 1, d.y + d.h - 16, d.w - 2, 15, 4); else rr(g, d.x + 1, d.y + 1, d.w - 2, 15, 4);
      g.fill();
    }
    if (f && (s.realizado[d.id] || 0) > f.desgaste + G.toleranciaDesgaste) {   // passou do ponto: polpa exposta
      g.fillStyle = '#c0392b'; g.beginPath(); g.arc(d.x + d.w / 2, d.y + d.h / 2, 5, 0, Math.PI * 2); g.fill();
    }
  }

  function desenharFrente(g) {
    rr(g, 60, 20, 680, 450, 40); g.fillStyle = '#7d3640'; g.fill();
    texto(g, 'Vista aproximada · incisivos e caninos', 400, 12, '#044C34', 13, 'center', '700');
    for (const r of ['sup', 'inf']) { const gg = GENGIVA[r]; rr(g, xsFrente.x0 - 20, gg.y, xsFrente.x1 - xsFrente.x0 + 40, gg.h, 14); g.fillStyle = '#e88a98'; g.fill(); }
    texto(g, 'gengiva', xsFrente.x1 + 50, GENGIVA.sup.y + 17, '#fff', 11);
    texto(g, 'gengiva', xsFrente.x1 + 50, GENGIVA.inf.y + 17, '#fff', 11);
    for (const d of FRENTE) {
      rr(g, d.x, d.y, d.w, d.h, 10); g.fillStyle = '#fbf6e8'; g.fill();
      g.strokeStyle = '#cbbf9f'; g.lineWidth = 1.5; g.stroke();
      texto(g, d.id, d.x + d.w / 2, d.row === 'sup' ? d.y + d.h - 12 : d.y + 14, '#b0a37f', 11, 'center', '700');
    }
    for (const t of s.tartaro) {
      const gr = t.grade;
      for (let l = 0; l < gr.lins; l++) for (let k = 0; k < gr.cols; k++) {
        if (gr.v[l * gr.cols + k]) continue;
        g.fillStyle = (k + l) % 3 ? '#b8963b' : '#a5832e';
        g.fillRect(gr.ret.x + k * gr.cel, gr.ret.y + l * gr.cel, gr.cel + 0.5, gr.cel + 0.5);
      }
    }
  }

  function desenharOclusao(g, t) {
    texto(g, 'Teste de excursão lateral (vista de frente)', 400, 30, '#044C34', 15, 'center', '700');
    const lim = limiteJaw();
    // arcada superior (fixa)
    rr(g, 220, 110, 360, 110, 30); g.fillStyle = '#b07a6a'; g.fill();
    g.fillStyle = '#fbf6e8';
    for (let i = 0; i < 12; i++) rr(g, 236 + i * 28, 196, 22, 26, 4), g.fill();
    // mandíbula (móvel)
    g.save(); g.translate(s.jaw, 0);
    rr(g, 220, 250, 360, 110, 30); g.fillStyle = '#9c6a5c'; g.fill();
    g.fillStyle = '#fbf6e8';
    for (let i = 0; i < 12; i++) rr(g, 236 + i * 28, 228, 22, 26, 4), g.fill();
    texto(g, '⟵ arraste a mandíbula ⟶', 400, 310, '#fff', 14, 'center', '700');
    g.restore();
    if (s.travou > 0) {
      g.fillStyle = 'rgba(192,57,43,' + (s.travou / 0.6) + ')';
      const x = s.jaw > 0 ? 560 + s.jaw : 240 + s.jaw;
      g.beginPath(); g.arc(x, 225, 16, 0, Math.PI * 2); g.fill();
    }
    // trilho
    g.fillStyle = '#c9dbd2'; rr(g, 300, 400, 200, 10, 5); g.fill();
    g.fillStyle = '#2ea062'; rr(g, 400 - lim * 1.2, 400, lim * 2.4, 10, 5); g.fill();
    g.fillStyle = '#ED721B'; g.beginPath(); g.arc(400 + s.jaw * 1.2, 405, 9, 0, Math.PI * 2); g.fill();
    texto(g, s.testouEsq ? '✓ esquerda' : 'esquerda', 270, 405, s.testouEsq ? '#044C34' : '#4d6359', 12, 'right');
    texto(g, s.testouDir ? 'direita ✓' : 'direita', 530, 405, s.testouDir ? '#044C34' : '#4d6359', 12, 'left');
    if (s.tarefa === 'prontuario') texto(g, 'Registrado: ' + (s.registro === 'adequada' ? 'oclusão adequada' : 'com interferência'), 400, 460, '#044C34', 15, 'center', '700');
    void t;
  }

  function desenharCursor(g) {
    const p = s.ponteiro, f = api.ferramenta;
    if (!p || !f) return;
    g.font = '18px system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillStyle = '#13281f'; g.fillText(INST[f].icone, p.x + 10, p.y + 12);
  }
})();
