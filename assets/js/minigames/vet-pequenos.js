/* Trivento Experience — minigame de MEDICINA VETERINÁRIA · MODO 1: PEQUENOS ANIMAIS (cirurgia).
   Janela, cronômetro, resultado e ranking: vet.js · regras e pontuação: vet-logica.js · casos: vet-casos.js.

   Etapas (só a atual fica liberada):
     1. Preparação  → escolher o paciente, aferir os sinais vitais, tricotomia e antissepsia (depois: campo estéril)
     2. Abertura    → incisão com o bisturi sobre a linha (ritmo: devagar aprofunda, rápido fica superficial)
     3. Reparo      → sequência do caso (ligadura do vaso no cão, sutura da alça no gato)
     4. Fechamento  → tipo de sutura e camadas em ordem (músculo, subcutâneo, pele)
     5. Acabamento  → nós, corte do fio e checagem de sangramento
   Sangramento derruba a estabilidade; com zero, a cirurgia falha. */
(function () {
  'use strict';
  const DL = window.DL, V = DL.VetLogica, C = V.C, P = DL.VetCasos.PEQUENOS, INST = DL.VetCasos.INSTRUMENTOS;
  const BANDEJA = ['tricotomo', 'antisseptico', 'bisturi', 'compressa', 'hemostatica', 'anatomica', 'clamp', 'portaAgulha', 'tesoura', 'seringa'];
  const AREA = P.areaCirurgica, LINHA = P.incisao;
  const CENTRO = { x: (LINHA.x1 + LINHA.x2) / 2, y: (LINHA.y1 + LINHA.y2) / 2 };
  const CORPO = { x: 250, y: 90, w: 300, h: 330 };          // onde há pelo (para medir tricotomia fora da área)
  const CAVIDADE = { x: CENTRO.x, y: CENTRO.y, rx: 105, ry: 92 };
  const MM = 16;                                              // px por mm na lupa do acabamento
  const NO = { x: 250, y: 250 };                              // nó na lupa

  let api = null, s = null;   // s = estado da partida
  const nome = (id) => (INST[id] ? INST[id].nome : id);

  /* ================================================================ estado */
  function novoEstado() {
    return {
      proc: V.criarProcedimento(C.PEQUENOS),
      paciente: V.criarPaciente(),
      caso: null, chaveCaso: null,
      tarefa: 'paciente',
      perdas: [],                     // perdas acumuladas da etapa atual
      contaminacoes: 0, ultimaContaminacao: -9,
      esteril: false, flash: 0,
      // preparação
      sinaisAferidos: {}, sinaisMarcados: {},
      grade: V.criarGrade(AREA, 10), gradeFora: V.criarGrade(CORPO, 10), antis: V.criarGrade(AREA, 10),
      antisInicio: null,
      // abertura
      tracos: [], traco: null, acumFundo: 0, acumFora: 0, focosErro: 0, profAgora: null, aberto: false, sangrouTrecho: {}, velAgora: null,
      // reparo
      seq: null, focoLesao: null, ajuda: {},
      // fechamento
      tipoSutura: null, camadaAtiva: null, camadasFeitas: [], camadas: {}, foraDeOrdem: 0, ferramentaErrada: 0,
      pontos: V.pontosDeSutura(LINHA, P.pontosSutura), dentroPonto: null, strokeTemPonto: false,
      // acabamento
      nos: 0, corteMm: null, checado: false, focosNaChecagem: 0,
      // ponteiro
      ponteiro: null, errouNoTraco: false, gotas: [],
    };
  }

  /* ================================================================ ciclo */
  const MODO = {
    iniciar(a) {
      api = a; s = novoEstado(); ultimaTarefa = null;
      api.ferramentas(BANDEJA);
      api.etapas(s.proc);
      renderLado();
    },
    sair() { s = null; },
    quadro(dt) {
      if (!s) return;
      if (s.proc.atual) s.paciente.tick(dt);
      s.flash = Math.max(0, s.flash - dt);
      for (const g of s.gotas) { g.t += dt; g.x += g.vx * dt; g.y += g.vy * dt; g.vy += 220 * dt; }
      s.gotas = s.gotas.filter((g) => g.t < 0.7);
      for (const f of s.paciente.focos) if (f.tipo === 'vaso' && Math.random() < dt * f.intensidade * 4) {
        s.gotas.push({ x: f.x, y: f.y, vx: (Math.random() - 0.5) * 90, vy: -60 - Math.random() * 80, t: 0 });
      }
      if (s.paciente.falhou && !s.fim) terminar(true, s.paciente.motivo);
    },
    tempoEsgotado() { if (s && !s.fim) terminar(true, 'Tempo esgotado: a cirurgia passou de ' + api.fmtRelogio(P.tempoMax) + ' e foi interrompida.'); },
    hud() {
      const e = s.paciente.estabilidade, sang = s.paciente.sangramento();
      return {
        medidor: { nome: 'Estabilidade do paciente', valor: e, nivel: e > 60 ? 'ok' : e > 30 ? 'alerta' : 'perigo' },
        extra: { nome: 'Sangramento', valor: sang <= 0 ? 'Nenhum' : sang < 1 ? 'Leve' : sang < 2.5 ? 'Moderado' : 'Intenso',
          nivel: sang <= 0 ? 'ok' : sang < 1 ? 'alerta' : 'perigo' },
        pontos: s.proc.etapas.reduce((t, x) => t + (x.concluida ? x.pontos : 0), 0),
      };
    },
    ponteiro(tipo, p) { if (s && !s.fim) ponteiro(tipo, p); },
    // o caso clínico (vet.js) já escolheu o paciente
    escolher(id) { if (s && P.pacientes[id] && s.tarefa === 'paciente') escolherPaciente(id); },
    desenhar(g, t, px) { if (s) desenhar(g, t, px); },
    estado: () => s,   // para os testes de navegador
  };
  DL.VetModos = DL.VetModos || {};
  DL.VetModos.pequenos = MODO;

  function perder(texto, pontos) { s.perdas.push(V.perda(texto, pontos)); }
  function concluirEtapa(id, extras) {
    const perdas = s.perdas.concat(extras || []);
    if (!s.proc.concluir(id, perdas)) return false;
    s.perdas = [];
    api.etapas(s.proc);
    api.som('chord');
    return true;
  }

  function terminar(falhou, motivo) {
    s.fim = true;
    s.proc.encerrar();
    const pens = [V.penalidadeContaminacao(s.contaminacoes), V.penalidadeEstabilidade(s.paciente.minimo)].filter(Boolean);
    const final = V.pontuacaoFinal({ etapas: s.proc.etapas, tempo: api.tempo, tempoBom: P.tempoBom, tempoMax: P.tempoMax, penalidades: pens, falhou, motivo });
    api.etapas(s.proc);
    api.fim(final, resumoCirurgia(falhou));
  }
  function resumoCirurgia(falhou) {
    const c = s.caso, esc = api.esc;
    if (!c) return '';
    const linhas = [
      ['Paciente', c.nome + ' · ' + c.especie + ', ' + c.idade + ', ' + c.peso],
      ['Procedimento', c.procedimento],
      ['Sutura', s.tipoSutura ? P.suturas[s.tipoSutura].nome : '—'],
      ['Nós na pele', s.nos ? s.nos + ' (indicado ' + P.nos.min + ' a ' + P.nos.max + ')' : '—'],
      ['Fio cortado a', s.corteMm != null ? s.corteMm + ' mm do nó (indicado ' + P.corteFio.min + ' a ' + P.corteFio.max + ' mm)' : '—'],
      ['Checagem de sangramento', s.checado ? (s.focosNaChecagem ? s.focosNaChecagem + ' foco(s) ativo(s)' : 'sem sangramento ✓') : '—'],
      ['Estabilidade', Math.round(s.paciente.estabilidade) + '% no fim · pior momento ' + Math.round(s.paciente.minimo) + '%'],
    ];
    return `<section class="vet__parte vet__parte--resumo">
      <h4>${falhou ? 'Prontuário cirúrgico (interrompido)' : 'Resultado da cirurgia'} <b>${esc(c.nome)}</b></h4>
      <dl class="vet__dl">${linhas.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    </section>`;
  }

  /* ================================================================ painel lateral (tarefa atual): pouco texto */
  /* Cada tarefa mostra só: o nome com uma explicação curta entre parênteses, UMA frase de instrução e o progresso.
     As regras extras ficam num "? Dica" (fechado); a ficha do paciente, num "Ficha" recolhido.
     No começo de cada tarefa, a mãozinha fantasma mostra o movimento uma vez e o instrumento certo pisca. */
  function cabecalho(titulo, texto) {
    return `<div class="vet__tarefa"><h3>${api.esc(titulo)}</h3>${texto ? `<p>${texto}</p>` : ''}</div>`;
  }
  const dica = (itens) => `<details class="vet__dica"><summary>? Dica</summary>${itens.map((t) => `<p>${t}</p>`).join('')}</details>`;
  function fichaPaciente() {
    const c = s.caso;
    if (!c) return '';
    return `<details class="vet__ficha"><summary>Ficha · ${api.esc(c.nome)}</summary>
      <p>${api.esc(c.especie)}, ${api.esc(c.peso)}. ${api.esc(c.queixa)}</p><p>Procedimento: ${api.esc(c.procedimento)}</p></details>`;
  }
  // a mãozinha e o instrumento de cada tarefa (mostrados uma vez, quando a tarefa começa)
  let ultimaTarefa = null;
  function ensina() {
    const chave = s.tarefa + (s.tarefa === 'reparo' && s.seq ? ':' + s.seq.feitas.length : '');
    if (chave === ultimaTarefa) return;
    ultimaTarefa = chave;
    const A0 = AREA, L0 = LINHA, cx = CENTRO.x, cy = CENTRO.y;
    const zigue = [[A0.x + 10, A0.y + 15], [A0.x + A0.w - 10, A0.y + 35], [A0.x + 10, A0.y + 60], [A0.x + A0.w - 10, A0.y + 85]];
    const prox = s.seq && s.seq.proximas()[0];
    const G = {
      tricotomia: ['tricotomo', zigue], antissepsia: ['antisseptico', [[cx, cy], [cx + 30, cy - 30], [cx + 45, cy + 20], [cx - 40, cy + 40]]],
      incisao: ['bisturi', [[L0.x1, L0.y1], [L0.x2, L0.y2]]], reparo: [prox ? prox.ferramenta : null, prox ? [[prox.x - 30, prox.y - 30], [prox.x, prox.y]] : null],
      camadas: ['portaAgulha', s.pontos ? [[s.pontos[0].x - 30, s.pontos[0].y - 20], [s.pontos[0].x, s.pontos[0].y]] : null],
      nos: ['portaAgulha', [[NO.x - 40, NO.y - 30], [NO.x, NO.y]]], corte: ['tesoura', [[NO.x + 40, NO.y - 30], [NO.x + Math.round((P.corteFio.min + P.corteFio.max) / 2) * MM, NO.y]]],
    }[s.tarefa];
    if (api.certa) api.certa(G ? G[0] : null);
    if (G && G[1] && api.gesto) api.gesto(G[1], s.tarefa === 'incisao' ? 1.8 : 1.3);
  }

  function renderLado() {
    const esc = api.esc;
    ensina();
    if (s.tarefa === 'paciente') {
      api.lado(cabecalho('Paciente (quem vai operar)', 'Escolha o paciente de hoje.') + `
        <div class="vet__escolhas">${Object.entries(P.pacientes).map(([id, c], i) => `
          <button type="button" class="vet__escolha" data-pac="${id}" ${i === 0 ? 'data-primario' : ''}><b>${esc(c.nome)} · ${esc(c.especie)}</b><span>${esc(c.peso)}</span></button>`).join('')}</div>`);
      api.$('vetLado').querySelectorAll('[data-pac]').forEach((b) => { b.onclick = () => escolherPaciente(b.dataset.pac); });
      return;
    }
    if (s.tarefa === 'sinais') {
      const todos = s.caso.sinais.every((x) => s.sinaisAferidos[x.id]);
      api.lado(cabecalho('Sinais vitais (checar a saúde)', 'Afira cada sinal e marque os que estão alterados.') + `
        <ul class="vet__sinais">${s.caso.sinais.map((x) => {
          const af = s.sinaisAferidos[x.id];
          return `<li class="${af ? 'is-aferido' : ''}">
            <span class="vet__sinal-nome">${esc(x.nome)}</span>
            ${af ? `<span class="vet__sinal-valor"><b>${esc(x.valor)}</b> <small>(normal ${esc(x.referencia)})</small></span>
              <label class="vet__marca-alterado"><input type="checkbox" data-alt="${x.id}" ${s.sinaisMarcados[x.id] ? 'checked' : ''}> Alterado</label>`
            : `<button type="button" class="vet__btn vet__btn--mini" data-aferir="${x.id}">Aferir</button>`}
          </li>`;
        }).join('')}</ul>
        <button type="button" class="vet__btn vet__btn--largo" id="vetSinaisOk" ${todos ? 'data-primario' : 'disabled'}>Confirmar</button>` +
        dica(['Alterado = fora do normal (o valor normal aparece entre parênteses).']) + fichaPaciente());
      const l = api.$('vetLado');
      l.querySelectorAll('[data-aferir]').forEach((b) => { b.onclick = () => { s.sinaisAferidos[b.dataset.aferir] = true; api.som('blip'); renderLado(); }; });
      l.querySelectorAll('[data-alt]').forEach((c) => { c.onchange = () => { s.sinaisMarcados[c.dataset.alt] = c.checked; }; });
      api.$('vetSinaisOk').onclick = confirmarSinais;
      return;
    }
    if (s.tarefa === 'tricotomia' || s.tarefa === 'antissepsia') {
      const tri = s.tarefa === 'tricotomia';
      const cob = Math.round((tri ? s.grade.cobertura() : s.antis.cobertura()) * 100);
      const pode = cob >= C.COBERTURA_MIN * 100;
      api.lado(cabecalho(tri ? 'Tricotomia (tirar os pelos)' : 'Antissepsia (limpar a pele)',
        tri ? 'Passe o tricótomo sobre a área tracejada.' : 'Pinte do centro para as bordas, com o antisséptico.') + `
        <div class="vet__progresso"><span>${tri ? 'Área tosada' : 'Área limpa'}</span><b id="vetCob">${cob}%</b><div class="vet__barra"><i id="vetCobBarra" style="width:${cob}%"></i></div></div>
        <button type="button" class="vet__btn vet__btn--largo" id="vetCobOk" ${pode ? 'data-primario' : 'disabled'}>${tri ? 'Concluir' : 'Concluir e pôr o campo'}</button>` +
        dica(tri ? ['Libera com ' + Math.round(C.COBERTURA_MIN * 100) + '% da área.', 'Evite tosar muito além do tracejado.']
          : ['Comece pelo centro (onde será o corte) e vá para as bordas.', 'O antisséptico só vale na pele já tosada.', 'Depois vem o campo: o lençol verde estéril.']) + fichaPaciente());
      api.$('vetCobOk').onclick = tri ? concluirTricotomia : concluirAntissepsia;
      return;
    }
    if (s.tarefa === 'incisao') {
      const cob = Math.round(V.analisarIncisao(s.tracos, LINHA, api.faixa).cobertura * 100);
      api.lado(cabecalho('Incisão (cortar a pele)', 'Arraste o bisturi pela linha laranja, num ritmo constante.') + `
        <div class="vet__progresso"><span>Linha aberta</span><b id="vetCob">${cob}%</b><div class="vet__barra"><i id="vetCobBarra" style="width:${cob}%"></i></div></div>` +
        dica(['O medidor ao lado do bisturi mostra o ritmo: fique no verde.', 'Devagar demais o corte fica fundo e sangra; rápido demais não abre.', 'Parado, o bisturi não corta.', 'Fique sobre a linha.', 'Se sangrar: compressa (pequeno) ou pinça hemostática (vaso).']) + fichaPaciente());
      return;
    }
    if (s.tarefa === 'reparo') {
      const r = s.caso.reparo, feitas = s.seq.feitas.length;
      const curto = s.chaveCaso === 'cao' ? 'Ligadura (fechar o vaso)' : 'Sutura da alça (fechar o furo)';
      const prox = r.acoes[feitas], inst = prox && INST[prox.ferramenta] ? INST[prox.ferramenta].nome : '';
      api.lado(cabecalho(curto, prox ? 'Passo ' + (feitas + 1) + ' de ' + r.acoes.length + ': ' + esc(prox.texto) + '.' : 'Pronto!') + `
        ${prox ? `<p class="vet__selo">Use: ${esc(inst)}${api.nivel !== 'dificil' ? ' · toque no anel amarelo' : ''}</p>` : ''}
        <div class="vet__progresso"><span>Passos</span><b>${feitas}/${r.acoes.length}</b><div class="vet__barra"><i style="width:${Math.round((feitas / r.acoes.length) * 100)}%"></i></div></div>` +
        dica([esc(r.explicacao)].concat(r.acoes.map((a, i) => (i + 1) + '. ' + esc(a.texto))).concat(['No Difícil, o ponto certo só aparece depois de um erro.'])) + fichaPaciente());
      return;
    }
    if (s.tarefa === 'sutura-tipo') {
      api.lado(cabecalho('Sutura (escolher o ponto)', 'Escolha o tipo de sutura para as três camadas.') + `
        <div class="vet__escolhas">${Object.entries(P.suturas).map(([id, x], i) => `
          <button type="button" class="vet__escolha" data-sut="${id}" ${i === 0 ? 'data-primario' : ''}><b>${esc(x.nome)}</b><small>${esc(x.texto)}</small></button>`).join('')}</div>` + fichaPaciente());
      api.$('vetLado').querySelectorAll('[data-sut]').forEach((b) => { b.onclick = () => { s.tipoSutura = b.dataset.sut; s.tarefa = 'camadas'; api.som('blip'); renderLado(); }; });
      return;
    }
    if (s.tarefa === 'camadas') {
      const cont = s.tipoSutura === 'continua';
      api.lado(cabecalho('Fechamento (costurar em camadas)', cont ? 'Escolha a camada e arraste pelos pontos, sem soltar.' : 'Escolha a camada e toque em cada ponto marcado.') + `
        <div class="vet__camadas">${P.camadas.map((c) => {
          const feita = s.camadasFeitas.includes(c.id), ativa = s.camadaAtiva === c.id;
          const n = s.camadas[c.id] ? s.camadas[c.id].distancias.length : 0;
          return `<button type="button" class="vet__camada${feita ? ' is-feita' : ''}${ativa ? ' is-ativa' : ''}" data-cam="${c.id}" ${feita ? 'disabled' : ''}>
            <i style="background:${c.cor}"></i><span><b>${esc(c.nome)}</b><small>${ativa || feita ? n + '/' + s.pontos.length + ' pontos' : esc(c.fio)}</small></span></button>`;
        }).join('')}</div>` +
        dica(['A ordem importa: de dentro para fora (músculo, subcutâneo, pele).', 'Use o porta-agulha.', esc(P.suturas[s.tipoSutura].nome) + ': ' + esc(P.suturas[s.tipoSutura].texto)]) + fichaPaciente());
      api.$('vetLado').querySelectorAll('[data-cam]').forEach((b) => { b.onclick = () => escolherCamada(b.dataset.cam); });
      return;
    }
    if (s.tarefa === 'nos') {
      api.lado(cabecalho('Nós (amarrar o fio)', 'Toque no nó, na lupa, uma vez para cada laçada.') + `
        <div class="vet__progresso"><span>Laçadas</span><b>${s.nos}</b></div>
        <button type="button" class="vet__btn vet__btn--largo" id="vetNosOk" ${s.nos ? 'data-primario' : 'disabled'}>Nós prontos</button>` + dica([esc(P.nos.texto)]) + fichaPaciente());
      api.$('vetNosOk').onclick = () => { s.tarefa = 'corte'; api.som('blip'); renderLado(); };
      return;
    }
    if (s.tarefa === 'corte') {
      api.lado(cabecalho('Corte do fio (aparar a sobra)', 'Toque no fio, na lupa, no trecho verde da régua.') + dica([esc(P.corteFio.texto)]) + fichaPaciente());
      return;
    }
    if (s.tarefa === 'checagem') {
      api.lado(cabecalho('Checagem (conferir tudo)', s.checado ? 'Tudo conferido: finalize a cirurgia.' : 'Antes de liberar o paciente, confira a ferida.') + `
        ${s.checado ? `<p class="vet__resultado ${s.focosNaChecagem ? 'is-ruim' : 'is-bom'}">${s.focosNaChecagem ? 'Alerta ativo encontrado (' + s.focosNaChecagem + ').' : 'Ferida limpa e bem fechada.'}</p>
          <button type="button" class="vet__btn vet__btn--largo" id="vetFinalizar" data-primario>Finalizar cirurgia</button>`
          : '<button type="button" class="vet__btn vet__btn--largo" id="vetChecar" data-primario>Checar a ferida</button>'}` + fichaPaciente());
      if (s.checado) api.$('vetFinalizar').onclick = finalizar;
      else api.$('vetChecar').onclick = () => { s.checado = true; s.focosNaChecagem = s.paciente.focos.length; api.som('blip'); renderLado(); };
    }
  }
  function atualizarCobertura(valor) {
    const b = api.$('vetCob'), barra = api.$('vetCobBarra'), ok = api.$('vetCobOk');
    const pct = Math.round(valor * 100);
    if (b) b.textContent = pct + '%';
    if (barra) barra.style.width = pct + '%';
    if (ok && ok.disabled && valor >= C.COBERTURA_MIN) { ok.disabled = false; ok.setAttribute('data-primario', ''); }
  }

  /* ================================================================ etapa 1 · preparação */
  function escolherPaciente(id) {
    s.chaveCaso = id; s.caso = P.pacientes[id];
    s.tarefa = 'sinais';
    api.som('blip');
    api.aviso(s.caso.nome + ' está na mesa. Afira os sinais vitais.', 'ok');
    renderLado();
  }
  function confirmarSinais() {
    const perdas = V.avaliarSinais(s.caso.sinais, s.sinaisMarcados);
    s.perdas.push(...perdas);
    const notas = s.caso.sinais.filter((x) => x.alterado).map((x) => x.nota).filter(Boolean);
    api.aviso(perdas.length ? 'Avaliação com erros. ' + (notas[0] || '') : 'Avaliação correta! ' + (notas[0] || ''), perdas.length ? 'alerta' : 'ok', 4.5);
    s.tarefa = 'tricotomia';
    renderLado();
  }
  function concluirTricotomia() {
    const cob = s.grade.cobertura();
    const foraCelulas = s.gradeFora.cobertura() * s.gradeFora.v.length - cob * s.grade.v.length;
    s.perdas.push(...V.avaliarTricotomia({ cobertura: cob, excesso: Math.max(0, foraCelulas) / s.grade.v.length }));
    s.tarefa = 'antissepsia';
    api.som('blip');
    renderLado();
  }
  function concluirAntissepsia() {
    s.perdas.push(...V.avaliarAntissepsia({ cobertura: s.antis.cobertura(), comecouNoCentro: !!(s.antisInicio && s.antisInicio.centro) }));
    s.esteril = true;
    if (!concluirEtapa('preparacao')) return;
    s.tarefa = 'incisao';
    api.aviso('Campo cirúrgico posicionado: só a janela do campo é estéril.', 'ok', 3.5);
    renderLado();
  }

  /* ================================================================ ponteiro */
  const naJanela = (p) => V.dentro({ x: AREA.x - 6, y: AREA.y - 6, w: AREA.w + 12, h: AREA.h + 12 }, p.x, p.y);
  function contaminar() {
    if (api.tempo - s.ultimaContaminacao < 1) return;
    s.ultimaContaminacao = api.tempo;
    s.contaminacoes++;
    s.flash = 0.6;
    api.som('blip');
    api.aviso('Contaminação! Você tocou fora do campo estéril.', 'alerta', 2.6);
    if (api.reagir) api.reagir('grave');
  }

  function ponteiro(tipo, p) {
    s.ponteiro = p;
    if (tipo === 'hover' || tipo === 'leave') return;
    const f = api.ferramenta;
    if (tipo === 'down') {
      if (!f) { if (s.tarefa !== 'paciente' && s.tarefa !== 'sinais') api.aviso('Escolha um instrumento na barra de baixo (teclas 1–9 e 0).', 'info'); return; }
      const lupa = s.tarefa === 'nos' || s.tarefa === 'corte' || s.tarefa === 'checagem';
      if (s.esteril && !lupa && !naJanela(p)) { contaminar(); return; }
      // controlar sangramento com compressa ou pinça (em qualquer etapa depois da incisão)
      if ((f === 'compressa' || f === 'hemostatica') && s.tarefa !== 'reparo' && controlarFoco(p, f)) return;
    }
    switch (s.tarefa) {
      case 'tricotomia': return pintar(tipo, p, f, 'tricotomo');
      case 'antissepsia': return pintar(tipo, p, f, 'antisseptico');
      case 'incisao': return incisao(tipo, p, f);
      case 'reparo': if (tipo === 'down') reparo(p, f); return;
      case 'camadas': return suturar(tipo, p, f);
      case 'nos': if (tipo === 'down') darNo(p, f); return;
      case 'corte': if (tipo === 'down') cortarFio(p, f); return;
      default:
    }
  }

  function controlarFoco(p, f) {
    const foco = s.paciente.focoEm(p.x, p.y);
    if (!foco || foco === s.focoLesao) return false;
    const r = s.paciente.controlar(p.x, p.y, f);
    if (r === 'ok') { api.aviso('Sangramento controlado.', 'ok'); api.som('blip'); return true; }
    if (r === 'ferramenta') {
      const certo = nome(V.FERRAMENTA_FOCO[foco.tipo]);
      perder('Sangramento tratado com o instrumento errado (' + nome(f) + '; o certo era ' + certo + ')', C.PEN_FERRAMENTA);
      api.aviso(foco.tipo === 'vaso' ? 'É um vaso: use a pinça hemostática.' : 'Sangramento pequeno: use a compressa.', 'alerta', 2.6);
      return true;
    }
    return false;
  }

  function pintar(tipo, p, f, certo) {
    if (tipo === 'down') s.errouNoTraco = false;
    if (f !== certo) {
      if (tipo === 'down' && !s.errouNoTraco) {
        s.errouNoTraco = true;
        perder('Instrumento inadequado na ' + (certo === 'tricotomo' ? 'tricotomia' : 'antissepsia') + ': ' + nome(f), C.PEN_FERRAMENTA);
        api.aviso(certo === 'tricotomo' && f === 'antisseptico' ? 'Primeiro a tricotomia, depois a antissepsia.' : 'Use o ' + nome(certo) + ' nesta tarefa.', 'alerta');
      }
      return;
    }
    if (tipo !== 'down' && tipo !== 'move') return;
    if (certo === 'tricotomo') {
      s.grade.pintar(p.x, p.y, 16);
      s.gradeFora.pintar(p.x, p.y, 16);
      atualizarCobertura(s.grade.cobertura());
    } else {
      if (!s.antisInicio && V.dentro(AREA, p.x, p.y)) s.antisInicio = { x: p.x, y: p.y, centro: Math.abs(p.x - CENTRO.x) < 40 && Math.abs(p.y - CENTRO.y) < 70 };
      // antisséptico só conta na pele tosada
      s.antis.pintar(p.x, p.y, 16);
      for (let i = 0; i < s.antis.v.length; i++) if (!s.grade.v[i]) s.antis.v[i] = 0;
      atualizarCobertura(s.antis.cobertura());
    }
  }

  /* ================================================================ etapa 2 · abertura */
  /* O BISTURI: o ritmo é a velocidade MÉDIA dos últimos ~0,4 s de movimento (não a de cada evento do mouse, que
     oscila muito). Parado, o bisturi não corta e não conta como "devagar". A faixa de ritmo vem da dificuldade
     (V.C.RITMO). O aviso só aparece depois de ~0,7 s seguidos fora da faixa (e no máximo 1 a cada 2 s); um corte
     FUNDO de verdade (devagar demais por tempo suficiente) sangra, no máximo uma vez por trecho da linha. */
  const JANELA_RITMO = 0.4, TRECHOS = 4;
  function velMedia(tr) {
    const ult = tr[tr.length - 1];
    let dist = 0, k = tr.length - 1;
    while (k > 0 && ult.t - tr[k - 1].t <= JANELA_RITMO) { dist += Math.hypot(tr[k].x - tr[k - 1].x, tr[k].y - tr[k - 1].y); k--; }
    const span = ult.t - tr[k].t;
    return span < 0.06 ? null : dist / span;   // (pouco tempo ainda: sem medida)
  }
  function incisao(tipo, p, f) {
    const fx = api.faixa;
    if (tipo === 'down') {
      if (f !== 'bisturi') {
        perder('Instrumento inadequado para a incisão: ' + nome(f), C.PEN_FERRAMENTA);
        api.aviso('A incisão é feita com o bisturi.', 'alerta');
        return;
      }
      s.traco = [{ x: p.x, y: p.y, t: p.t, v: null }];
      s.tracos.push(s.traco);
      s.foraDesde = null; s.fundoDesde = null; s.velAgora = null; s.bomDesde = null;
      return;
    }
    if (!s.traco) return;
    if (tipo === 'move') {
      const a = s.traco[s.traco.length - 1];
      if (Math.hypot(p.x - a.x, p.y - a.y) < 1.5) return;   // parado (ou quase): não corta
      const pt = { x: p.x, y: p.y, t: p.t, v: null };
      s.traco.push(pt);
      // pausas não contam: se passou muito tempo desde o último ponto, a média recomeça daqui
      if (p.t - a.t > 0.25) { s.traco.splice(s.traco.length - 1, 1); s.traco = [pt]; s.tracos.push(s.traco); s.foraDesde = s.fundoDesde = null; return; }
      const v = velMedia(s.traco);
      pt.v = v;
      if (v == null) return;
      s.velAgora = v;
      const dl = V.distanciaSegmento(p.x, p.y, LINHA), fora = dl.d > LINHA.tolerancia;
      s.profAgora = fora ? 'fora' : V.profundidade(v, fx);
      const t = p.t;
      if (s.profAgora === 'bom') { s.foraDesde = s.fundoDesde = null; if (!s.bomDesde) s.bomDesde = t; if (t - s.bomDesde > 0.6 && !s.disseBoa) { s.disseBoa = api.feedback && api.feedback('Boa!', 'ok', p); } return; }
      s.bomDesde = null;
      if (s.profAgora === 'fora') {
        s.acumFora += Math.hypot(p.x - a.x, p.y - a.y);
        if (api.feedback) api.feedback('Fora da linha', 'erro', p);
        const tr0 = Math.min(TRECHOS - 1, Math.max(0, Math.floor(dl.t * TRECHOS)));
        if (s.acumFora >= 40 && !s.sangrouTrecho[tr0]) { s.acumFora = 0; s.sangrouTrecho[tr0] = true; s.focosErro++; s.paciente.sangrar(p.x, p.y, 'capilar', 0.4, 'incisao'); api.aviso('Fora da linha marcada!', 'alerta'); if (api.reagir) api.reagir('grave'); }
        return;
      }
      // fundo ou raso: só depois de ~0,7 s seguidos fora da faixa
      if (!s.foraDesde) s.foraDesde = t;
      const tempoFora = t - s.foraDesde;
      if (tempoFora >= fx.aviso && api.feedback) api.feedback(s.profAgora === 'fundo' ? 'Mais leve' : 'Mais firme', 'aviso', p);
      if (s.profAgora === 'fundo') {
        if (!s.fundoDesde) s.fundoDesde = t;
        const tr0 = Math.min(TRECHOS - 1, Math.max(0, Math.floor(dl.t * TRECHOS)));
        if (t - s.fundoDesde >= fx.sangra && !s.sangrouTrecho[tr0]) {
          s.sangrouTrecho[tr0] = true; s.fundoDesde = null; s.focosErro++;
          s.paciente.sangrar(p.x, p.y, 'vaso', 0.7, 'incisao');
          api.aviso('Corte fundo demais: atingiu um vaso!', 'alerta');
          if (api.reagir) api.reagir('grave');
        }
      } else s.fundoDesde = null;
      return;
    }
    if (tipo === 'up') {
      s.traco = null; s.profAgora = null; s.velAgora = null; s.foraDesde = s.fundoDesde = null;
      const an = V.analisarIncisao(s.tracos, LINHA, fx);
      atualizarCobertura(an.cobertura);
      if (an.cobertura >= C.INCISAO_COBERTURA) {
        if (!concluirEtapa('abertura', V.avaliarIncisao(an))) return;
        s.aberto = true;
        iniciarReparo();
      } else if (an.raso > 0.4 && api.feedback) api.feedback('Mais firme', 'aviso', p);
    }
  }

  /* ================================================================ etapa 3 · reparo */
  function iniciarReparo() {
    const r = s.caso.reparo, si = r.sangramentoInicial;
    s.seq = V.criarSequencia([r.acoes], INST);
    s.focoLesao = s.paciente.sangrar(si.x, si.y, si.tipo, si.intensidade, 'lesao');
    s.tarefa = 'reparo';
    api.aviso(si.tipo === 'vaso' ? 'Cavidade aberta: sangramento ativo! Aja rápido.' : 'Cavidade aberta: alça intestinal lesionada.', 'alerta', 3.2);
    renderLado();
  }
  function reparo(p, f) {
    // sangramentos de erros (não da lesão) também podem ser controlados aqui
    if ((f === 'compressa' || f === 'hemostatica') && controlarFoco(p, f)) return;
    const prox = s.seq.proximas()[0];
    const r = s.seq.tentar(f, p.x, p.y);
    if (r.resultado === 'ok') {
      api.som('blip');
      if (r.acao.estanca && s.focoLesao) s.paciente.estancar(s.focoLesao, r.acao.estanca);
      if (!s.paciente.focos.includes(s.focoLesao)) s.focoLesao = null;
      if (s.seq.concluida) {
        if (s.focoLesao) { s.paciente.estancar(s.focoLesao, 1); s.focoLesao = null; }
        s.perdas.push(...s.seq.perdas);
        if (!concluirEtapa('reparo')) return;
        s.tarefa = 'sutura-tipo';
        api.aviso('Reparo concluído! Hora de fechar.', 'ok', 3);
      }
      renderLado();
      return;
    }
    if (r.resultado === 'ferramenta') {
      api.aviso('Instrumento errado para este passo.', 'alerta');
      // instrumento cortante no lugar errado piora o sangramento
      if (f === 'bisturi' || f === 'tesoura') { s.paciente.sangrar(p.x, p.y, 'capilar', 0.5, 'erro'); if (api.reagir) api.reagir('grave'); }
    } else if (r.resultado === 'fora') {
      api.aviso('Não é aqui. Leia o passo atual no painel.', 'info');
      if (prox) { s.ajuda[prox.id] = (s.ajuda[prox.id] || 0) + 1; renderLado(); }
      if (f === 'bisturi' || f === 'tesoura') s.paciente.sangrar(p.x, p.y, 'capilar', 0.4, 'erro');
    }
  }

  /* ================================================================ etapa 4 · fechamento */
  function escolherCamada(id) {
    const ordem = P.camadas.map((c) => c.id);
    if (s.camadaAtiva && s.camadaAtiva !== id && s.camadas[s.camadaAtiva] && s.camadas[s.camadaAtiva].distancias.length) {
      api.aviso('Termine a camada atual antes de trocar.', 'info');
      return;
    }
    if (!V.podeCamada(ordem, s.camadasFeitas, id)) {
      s.foraDeOrdem++;
      api.aviso('Ordem errada! Feche primeiro ' + P.camadas.find((c) => !s.camadasFeitas.includes(c.id)).nome.toLowerCase() + '.', 'alerta', 3);
      api.som('blip');
      return;
    }
    s.camadaAtiva = id;
    s.camadas[id] = s.camadas[id] || { id, nome: P.camadas.find((c) => c.id === id).nome, distancias: [], interrupcoes: 0 };
    api.som('blip');
    renderLado();
  }
  function suturar(tipo, p, f) {
    if (!s.camadaAtiva) { if (tipo === 'down') api.aviso('Escolha a camada no painel ao lado.', 'info'); return; }
    const cam = s.camadas[s.camadaAtiva];
    const i = cam.distancias.length, alvo = s.pontos[i];
    if (tipo === 'down' && f !== 'portaAgulha') {
      s.ferramentaErrada++;
      api.aviso('Suture com o porta-agulha.', 'alerta');
      return;
    }
    if (f !== 'portaAgulha' || !alvo) return;
    const d = Math.hypot(p.x - alvo.x, p.y - alvo.y);
    if (s.tipoSutura === 'interrompida') {
      if (tipo !== 'down') return;
      if (d > C.RAIO_PONTO) { api.aviso('Clique sobre o próximo ponto marcado.', 'info'); return; }
      registrarPonto(cam, d);
      return;
    }
    // contínua: um traço só passando pelos pontos
    if (tipo === 'down') { s.strokeTemPonto = false; s.dentroPonto = null; s.emTraco = true; }
    if (!s.emTraco) return;
    if (tipo === 'down' || tipo === 'move') {
      if (d <= C.RAIO_PONTO) s.dentroPonto = Math.min(s.dentroPonto == null ? Infinity : s.dentroPonto, d);
      else if (s.dentroPonto != null) { registrarPonto(cam, s.dentroPonto); s.dentroPonto = null; s.strokeTemPonto = true; }
    }
    if (tipo === 'up') {
      if (s.dentroPonto != null) { registrarPonto(cam, s.dentroPonto); s.strokeTemPonto = true; }
      s.dentroPonto = null; s.emTraco = false;
      if (s.camadas[cam.id] && !s.camadasFeitas.includes(cam.id) && s.strokeTemPonto && cam.distancias.length < s.pontos.length) {
        cam.interrupcoes++;
        api.aviso('Na contínua, passe por todos os pontos sem soltar.', 'info');
      }
    }
  }
  function registrarPonto(cam, d) {
    cam.distancias.push(d);
    api.som('blip');
    if (cam.distancias.length >= s.pontos.length) {
      s.camadasFeitas.push(cam.id);
      s.camadaAtiva = null;
      api.aviso(cam.nome + ' fechado(a).', 'ok');
      if (s.camadasFeitas.length === P.camadas.length) {
        const perdas = V.avaliarFechamento({ camadas: P.camadas.map((c) => s.camadas[c.id]), foraDeOrdem: s.foraDeOrdem, ferramentaErrada: s.ferramentaErrada, tipo: s.tipoSutura });
        if (!concluirEtapa('fechamento', perdas)) return;
        s.tarefa = 'nos';
        api.aviso('Camadas fechadas. Agora os nós da pele.', 'ok', 3);
      }
    }
    renderLado();
  }

  /* ================================================================ etapa 5 · acabamento */
  function darNo(p, f) {
    if (Math.hypot(p.x - NO.x, p.y - NO.y) > 40) { api.aviso('Clique no nó, dentro da lupa.', 'info'); return; }
    if (f !== 'portaAgulha') { perder('Instrumento inadequado para dar os nós: ' + nome(f), C.PEN_FERRAMENTA); api.aviso('Os nós são feitos com o porta-agulha.', 'alerta'); return; }
    s.nos++;
    api.som('blip');
    renderLado();
  }
  function cortarFio(p, f) {
    const naLinha = Math.abs(p.y - NO.y) <= 16 && p.x > NO.x && p.x <= NO.x + 15 * MM + 6;
    if (!naLinha) { api.aviso('Clique sobre o fio, à direita do nó.', 'info'); return; }
    if (f !== 'tesoura') { perder('Instrumento inadequado para cortar o fio: ' + nome(f), C.PEN_FERRAMENTA); api.aviso('Corte o fio com a tesoura.', 'alerta'); return; }
    s.corteMm = Math.max(0, Math.min(15, Math.round((p.x - NO.x) / MM)));
    api.som('blip');
    api.aviso('Fio cortado a ' + s.corteMm + ' mm do nó.', 'ok');
    s.tarefa = 'checagem';
    renderLado();
  }
  function finalizar() {
    const extras = V.avaliarNos(s.nos, P.nos).concat(V.avaliarCorteFio(s.corteMm, P.corteFio), V.avaliarSangramentoFinal(s.focosNaChecagem));
    if (!concluirEtapa('acabamento', extras)) return;
    terminar(false, '');
  }

  /* ================================================================ desenho (pixel art, no padrão da Biomedicina) */
  /* Tudo nas coordenadas de sempre (800 × 500); px (vet.js) converte para os pixels do campo, sem suavizar.
     Nada de sangue: os "sangramentos" da regra aparecem como alertas amarelos pulsando; o corte e os pontos
     são linhas simples. */
  const K_ = '#1b1422';
  const TONS = (base) => ({ e: sombra(base, -0.32), m: base, c: sombra(base, 0.22) });
  function sombra(hex, k) {
    const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
    return '#' + [f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join('');
  }
  function desenhar(g, t, px) {
    // o piso da sala, o foco de luz e a mesa cirúrgica de aço (com borda e sombra)
    px.R(0, 0, api.W, api.H, '#16352d');
    for (let y = 0; y < api.H; y += 25) px.R(0, y, api.W, 2.5, '#13302a');
    px.elipse(400, 250, 340, 236, '#1c4237');
    px.R(170, 36, 460, 440, '#0c211c');
    px.R(175, 30, 450, 440, '#6b7880'); px.R(180, 34, 440, 430, '#9aa8ae'); px.R(186, 40, 428, 418, '#b8c3c8');
    px.R(186, 40, 428, 3, '#dfe7ea'); px.R(186, 452, 428, 6, '#8a979d');
    if (!s.caso) {
      px.texto('Escolha o paciente no painel ao lado', 400, 240, '#e9f2ee');
      px.texto('>', 560, 262, '#ffd23a');
      return;
    }
    desenharAnimal(px, t);
    if (s.esteril) desenharCampo(px, t);
    if (s.aberto && !s.proc.etapas[3].concluida && s.tarefa !== 'camadas') desenharCavidade(px, t);
    else if (s.tarefa === 'camadas' || s.proc.etapas[3].concluida) desenharFerida(px);
    else desenharPele(px, t);
    desenharFocos(px, t);
    desenharAlvo(px, t);
    if (s.tarefa === 'nos' || s.tarefa === 'corte' || s.tarefa === 'checagem') desenharLupa(px, t);
    if (s.flash > 0 && Math.floor(s.flash * 10) % 2) { px.contorno(4, 4, api.W - 8, api.H - 8, '#ff5a4f'); px.contorno(10, 10, api.W - 20, api.H - 20, '#ff5a4f'); }
    desenharCursor(px);
  }

  // o paciente de barriga para cima (decúbito dorsal), visto de cima: patas, cabeça grande, pelagem em 3 tons
  function membro(px, x1, y1, x2, y2, larg, cor) {
    px.linha(x1, y1, x2, y2, K_, Math.round(larg * px.K) + 2);
    px.linha(x1, y1, x2, y2, cor.m, Math.round(larg * px.K));
    px.linha(x1 - 4, y1 - 4, x2 - 4, y2 - 4, cor.c, 1);
  }
  function cabeca(px, t) {
    const c = s.caso, gato = s.chaveCaso === 'gato', P = TONS(c.pelo), E = TONS(c.peloEscuro);
    const r = gato ? 42 : 50, ry = gato ? 36 : 44;
    // orelhas (atrás da cabeça)
    if (gato) for (const sx of [-1, 1]) { px.linha(400 + sx * 18, 48, 400 + sx * 40, 22, K_, 6); px.linha(400 + sx * 22, 48, 400 + sx * 38, 28, E.m, 4); }
    else for (const sx of [-1, 1]) { px.elipse(400 + sx * 46, 74, 16, 30, K_); px.elipse(400 + sx * 46, 74, 13, 27, E.m); px.elipse(400 + sx * 44, 66, 7, 14, E.c); }
    px.elipse(400, 72, r + 3, ry + 3, K_); px.elipse(400, 72, r, ry, P.m); px.elipse(388, 60, r * 0.55, ry * 0.45, P.c);
    px.elipse(400, 100, r * 0.5, ry * 0.28, P.e);
    // olhos fechadinhos (anestesiado) e a máscara de anestesia com o tubo
    for (const sx of [-1, 1]) px.R(400 + sx * 18 - 6, 64, 12, 3, K_);
    px.elipse(400, 44, 18, 13, K_); px.elipse(400, 44, 16, 11, '#c8e6f0'); px.elipse(396, 41, 7, 4, '#ffffff');
    px.R(398, 4, 5, 30, '#6b8a96'); px.R(398, 4, 2, 30, '#9cc6d8');
    void t;
  }
  function rabo(px, t) {
    const c = s.caso, gato = s.chaveCaso === 'gato', P = TONS(c.peloEscuro), mexe = Math.round(Math.sin(t * 2) * 4);
    const xm = gato ? 470 : 432, xf = gato ? 520 : 470, e = gato ? 6 : 8;
    px.linha(400, 410, xm, 448 + mexe, K_, e + 2); px.linha(xm, 448 + mexe, xf, 452 + mexe, K_, e + 2);
    px.linha(400, 410, xm, 448 + mexe, P.m, e); px.linha(xm, 448 + mexe, xf, 452 + mexe, P.m, e);
    px.linha(xm, 446 + mexe, xf - 2, 449 + mexe, P.c, 1);
  }
  function desenharAnimal(px, t) {
    const c = s.caso, gato = s.chaveCaso === 'gato', P = TONS(c.pelo), E = TONS(c.peloEscuro);
    // as quatro patas abertas, com a amarração em cada uma, e o rabo
    for (const [x1, y1, x2, y2] of [[300, 150, 215, 95], [500, 150, 585, 95], [300, 360, 220, 430], [500, 360, 580, 430]]) {
      membro(px, x1, y1, x2, y2, gato ? 26 : 34, E);
      px.linha(x2 - 9, y2 - 5, x2 + 9, y2 + 5, '#efe7da', 2);
    }
    rabo(px, t);
    cabeca(px, t);
    // o tronco: contorno, base, luz em cima à esquerda, sombra embaixo à direita
    const rx = gato ? 130 : 145;
    px.elipse(400, 255, rx + 4, 169, K_);
    px.elipse(400, 255, rx, 165, P.m);
    px.elipse(380, 222, rx * 0.72, 112, P.c);
    px.elipse(418, 300, rx * 0.7, 96, P.m);
    px.elipse(430, 330, rx * 0.5, 70, P.e);
    px.elipse(400, 262, rx * 0.42, 120, P.m);
    // os pelinhos (onde ainda não foi tosado)
    for (let i = 0; i < 160; i++) {
      const a = (i * 2.399) % (Math.PI * 2), r0 = ((i * 37) % 100) / 100;
      const x = 400 + Math.cos(a) * r0 * 128, y = 255 + Math.sin(a) * r0 * 150;
      if (s.grade.marcada(x, y)) continue;
      px.ponto(x, y, i % 3 ? P.e : P.c);
    }
    // a pele tosada e o antisséptico (as células da grade)
    const gr = s.grade;
    for (let l = 0; l < gr.lins; l++) for (let k = 0; k < gr.cols; k++) {
      if (!gr.v[l * gr.cols + k]) continue;
      const x = gr.ret.x + k * gr.cel, y = gr.ret.y + l * gr.cel;
      px.R(x, y, gr.cel, gr.cel, s.antis.v[l * gr.cols + k] ? '#e3a684' : c.pele);
    }
    const fo = s.gradeFora;
    for (let l = 0; l < fo.lins; l++) for (let k = 0; k < fo.cols; k++) {
      if (!fo.v[l * fo.cols + k]) continue;
      const x = fo.ret.x + k * fo.cel, y = fo.ret.y + l * fo.cel;
      if (V.dentro(AREA, x + 1, y + 1)) continue;
      if (Math.hypot((x - 400) / rx, (y - 255) / 165) > 1) continue;
      px.R(x, y, fo.cel, fo.cel, c.pele);
    }
    if (!s.esteril && (s.tarefa === 'tricotomia' || s.tarefa === 'antissepsia' || s.tarefa === 'sinais')) {
      px.tracejado(AREA.x, AREA.y, AREA.x + AREA.w, AREA.y, '#ED721B'); px.tracejado(AREA.x, AREA.y + AREA.h, AREA.x + AREA.w, AREA.y + AREA.h, '#ED721B');
      px.tracejado(AREA.x, AREA.y, AREA.x, AREA.y + AREA.h, '#ED721B'); px.tracejado(AREA.x + AREA.w, AREA.y, AREA.x + AREA.w, AREA.y + AREA.h, '#ED721B');
      px.texto('área cirúrgica', AREA.x + AREA.w / 2, AREA.y - 14, '#ffb35a');
      if (s.tarefa === 'antissepsia') {
        const pulsa = Math.floor(t * 4) % 2;
        px.disco(CENTRO.x, CENTRO.y, pulsa ? 12 : 9, '#ED721B'); px.disco(CENTRO.x, CENTRO.y, pulsa ? 6 : 4, '#ffd23a');
        px.texto('comece aqui', CENTRO.x, CENTRO.y + 30, '#ffb35a');
      }
    }
  }

  // o lençol verde cirúrgico (o campo): cobre tudo menos a janela; a cabeça com a máscara e o rabo ficam de fora
  function desenharCampo(px, t) {
    const J = { x: AREA.x - 6, y: AREA.y - 6, w: AREA.w + 12, h: AREA.h + 12 }, L = { e: '#1d5a4a', m: '#2d7c66', c: '#3f9a7f', l: '#6cc4a2' };
    const parte = (x, y, w, h) => { if (w > 0 && h > 0) px.R(x, y, w, h, L.m); };
    parte(186, 110, 428, J.y - 110); parte(186, J.y + J.h, 428, 452 - J.y - J.h); parte(186, J.y, J.x - 186, J.h); parte(J.x + J.w, J.y, 614 - J.x - J.w, J.h);
    // as dobras (faixas escuras) e o brilho do pano
    for (let x = 200; x < 614; x += 46) { px.R(x, 110, 5, J.y - 110, L.e); px.R(x, J.y + J.h, 5, 452 - J.y - J.h, L.e); if (x < J.x || x > J.x + J.w) px.R(x, J.y, 5, J.h, L.e); }
    px.R(186, 110, 428, 5, L.c); px.R(186, 115, 428, 2, L.l); px.R(186, 446, 428, 6, L.e);
    // a borda da janela e as pinças de campo nos cantos
    px.contorno(J.x - 3, J.y - 3, J.w + 6, J.h + 6, L.e); px.contorno(J.x - 1, J.y - 1, J.w + 2, J.h + 2, '#123d32');
    for (const [x, y] of [[J.x, J.y], [J.x + J.w, J.y], [J.x, J.y + J.h], [J.x + J.w, J.y + J.h]]) { px.disco(x, y, 9, K_); px.disco(x, y, 7, '#d5dde0'); px.disco(x, y, 3, L.m); }
    // a cabeça (com a máscara) e o rabo aparecendo para fora do lençol
    cabeca(px, t);
    rabo(px, t);
    px.texto('campo estéril', J.x + J.w / 2, J.y + J.h + 22, '#bfe7d3');
  }

  // a linha da incisão e os traços do bisturi (linhas simples, sem nada gráfico)
  function desenharPele(px, t) {
    if (s.tarefa !== 'incisao') return;
    px.tracejado(LINHA.x1, LINHA.y1, LINHA.x2, LINHA.y2, '#ED721B');
    px.tracejado(LINHA.x1 + 2.5, LINHA.y1, LINHA.x2 + 2.5, LINHA.y2, '#ED721B');
    const fx = api.faixa;
    for (const tr of s.tracos) {
      for (let i = 1; i < tr.length; i++) {
        const a = tr[i - 1], b = tr[i];
        const vel = b.v != null ? b.v : (fx.fundo + fx.raso) / 2;
        const fora = V.distanciaSegmento(b.x, b.y, LINHA).d > LINHA.tolerancia, prof = V.profundidade(vel, fx);
        px.linha(a.x, a.y, b.x, b.y, fora ? '#7d5a8a' : prof === 'raso' ? '#d9a58c' : prof === 'fundo' ? '#7a3a3a' : '#b5524f', prof === 'fundo' ? 2 : 1);
      }
    }
    // o medidor de ritmo ao lado do cursor: lento (amarelo) · faixa verde · rápido (amarelo); a marca é o ritmo agora
    if (s.traco && s.ponteiro) {
      const p = s.ponteiro, x = p.x + 26, y = p.y - 50, w = 100, h = 14;
      const max = fx.raso * 1.5, kx = (v) => Math.max(0, Math.min(1, Math.log(1 + v) / Math.log(1 + max)));
      px.R(x - 2.5, y - 2.5, w + 5, h + 5, K_);
      px.R(x, y, w * kx(fx.fundo), h, '#f3c86a'); px.R(x + w * kx(fx.fundo), y, w * (kx(fx.raso) - kx(fx.fundo)), h, '#5fbf86'); px.R(x + w * kx(fx.raso), y, w * (1 - kx(fx.raso)), h, '#f3c86a');
      px.R(x, y, w, 2.5, 'rgba(255,255,255,0.4)');
      if (s.velAgora != null) { const mx = x + w * kx(s.velAgora); px.R(mx - 2.5, y - 7.5, 5, h + 15, '#ffffff'); px.R(mx - 2.5, y - 7.5, 5, 2.5, K_); }
      px.texto('ritmo', x + w / 2, y - 14, '#ffffff');
    }
    void t;
  }

  // a cavidade aberta (fofa, sem nada gráfico): o fundo rosado, os órgãos arredondados com contorno, os afastadores
  function desenharCavidade(px, t) {
    const Q = CAVIDADE;
    px.elipse(Q.x, Q.y, Q.rx + 14, Q.ry + 14, s.caso.pele);
    px.elipse(Q.x, Q.y, Q.rx + 7, Q.ry + 7, '#f2d38a');
    px.elipse(Q.x, Q.y, Q.rx + 2, Q.ry + 2, '#7a4a5a');
    px.elipse(Q.x, Q.y, Q.rx, Q.ry, '#e9a2a6');
    px.elipse(Q.x - 20, Q.y - 26, Q.rx * 0.7, Q.ry * 0.5, '#f2b8b8');
    // as alças ao fundo (bolinhas rosa com brilho)
    for (const [x, y, r] of [[330, 190, 26], [350, 320, 30], [470, 320, 26], [300, 260, 22], [480, 180, 20]]) { px.disco(x, y, r + 2, '#b86a72'); px.disco(x, y, r, '#f0a8a8'); px.disco(x - r * 0.35, y - r * 0.35, r * 0.3, '#ffd0d0'); }
    if (s.chaveCaso === 'cao') {
      // o baço (roxinho) e o ramo da artéria esplênica (um tubinho)
      px.elipse(410, 290, 82, 28, '#4a2a4a'); px.elipse(410, 290, 78, 24, '#a86a9a'); px.elipse(395, 282, 50, 10, '#c890bc');
      px.linha(372, 214, 452, 226, K_, 6); px.linha(452, 226, 512, 252, K_, 6);
      px.linha(372, 214, 452, 226, '#d96a8a', 4); px.linha(452, 226, 512, 252, '#d96a8a', 4);
      px.linha(372, 212, 452, 224, '#ffb3c8', 1); px.linha(452, 224, 512, 250, '#ffb3c8', 1);
      px.texto('baço', 345, 318, '#ffffff'); px.texto('vaso (a. esplênica)', 455, 140, '#ffffff');
    } else {
      // a alça intestinal (um tubo rosado com listrinhas) e o furinho a fechar
      px.linha(300, 250, 500, 250, K_, 16); px.linha(300, 250, 500, 250, '#f2b0ac', 13); px.linha(300, 244, 500, 244, '#ffd6d2', 2);
      for (let x = 312; x < 500; x += 16) px.linha(x, 238, x, 262, '#d98a86', 1);
      if (!s.seq || s.seq.feitas.indexOf('ponto1') < 0) { px.elipse(400, 250, 5, 11, K_); px.elipse(400, 250, 3, 8, '#5a3a3a'); }
      px.texto('alça intestinal (jejuno)', 400, 204, '#ffffff');
    }
    desenharAcoesFeitas(px, t);
    // os afastadores de aço
    for (const sx of [-1, 1]) { const x = Q.x + sx * (Q.rx + 4); px.R(x - 12.5, Q.y - 28.5, 25, 57, K_); px.R(x - 10, Q.y - 26, 20, 52, '#c9d2d6'); px.R(x - 10, Q.y - 26, 20, 5, '#eef1f4'); }
  }
  function desenharAcoesFeitas(px, t) {
    if (!s.seq) return;
    const r = s.caso.reparo, feitas = new Set(s.seq.feitas), fimPincas = feitas.has('secao') || feitas.has('teste');
    for (const a of r.acoes) {
      if (!feitas.has(a.id)) continue;
      if (a.ferramenta === 'hemostatica' && !fimPincas) desenharPinca(px, a.x, a.y);
      if (a.ferramenta === 'clamp' && !fimPincas) desenharClamp(px, a.x, a.y);
      if (a.ferramenta === 'compressa' && a.id === 'isolar') for (const [x, y] of [[310, 205], [490, 205], [310, 295], [490, 295]]) { px.R(x - 18, y - 14, 36, 28, K_); px.R(x - 16, y - 12, 32, 24, '#f6f2e6'); px.R(x - 16, y - 2, 32, 3, '#d8d2c6'); }
      if (a.ferramenta === 'portaAgulha') {
        if (a.id === 'ligadura') for (const dx of [-10, 10]) { px.elipse(a.x + dx, a.y + dx * 0.3, 5, 11, '#2b2440'); px.elipse(a.x + dx, a.y + dx * 0.3, 2.5, 7, '#d96a8a'); }
        else px.linha(a.x - 10, a.y, a.x + 10, a.y, '#2b2440', 2);
      }
    }
    // o próximo ponto (dica depois de um erro de posição)
    void t;
  }
  function desenharPinca(px, x, y) {
    px.linha(x - 3, y - 8, x + 20, y + 60, K_, 3); px.linha(x + 3, y - 8, x + 28, y + 56, K_, 3);
    px.linha(x - 3, y - 8, x + 20, y + 60, '#e9ecef', 1); px.linha(x + 3, y - 8, x + 28, y + 56, '#e9ecef', 1);
    px.anel(x + 20, y + 68, 7, '#e9ecef', 2); px.anel(x + 34, y + 62, 7, '#e9ecef', 2);
  }
  function desenharClamp(px, x, y) {
    for (const [a, b, c, d] of [[x, y - 26, x, y + 26], [x, y + 26, x + 26, y + 80], [x + 6, y - 26, x + 6, y + 26], [x + 6, y + 26, x + 40, y + 76]]) { px.linha(a, b, c, d, K_, 3); px.linha(a, b, c, d, '#d6dde0', 1); }
  }

  // o fechamento em camadas: a abertura vai estreitando e os pontos de cada camada aparecem como linhas coloridas
  function desenharFerida(px) {
    const c = s.caso, feitas = s.camadasFeitas;
    const fundo = !feitas.includes('musculo') ? '#e9a2a6' : !feitas.includes('subcutaneo') ? '#f2c6a0' : !feitas.includes('pele') ? '#f2d38a' : c.pele;
    if (!feitas.includes('pele')) { px.elipse(CENTRO.x, CENTRO.y, 22, 92, '#7a4a5a'); px.elipse(CENTRO.x, CENTRO.y, 20, 90, '#f2d38a'); px.elipse(CENTRO.x, CENTRO.y, 13, 85, fundo); }
    else px.linha(LINHA.x1, LINHA.y1, LINHA.x2, LINHA.y2, '#b5524f', 1);
    for (const cam of P.camadas) {
      const reg = s.camadas[cam.id];
      if (!reg || !reg.distancias.length) continue;
      if (feitas.includes('pele') && cam.id !== 'pele') continue;
      const n = reg.distancias.length;
      for (let i = 0; i < n; i++) {
        const p = s.pontos[i];
        if (s.tipoSutura === 'continua') { px.linha(p.x - 16, p.y - 6, p.x + 16, p.y + 6, K_, 3); px.linha(p.x - 16, p.y - 6, p.x + 16, p.y + 6, cam.cor, 1); if (i) { const q = s.pontos[i - 1]; px.linha(q.x + 16, q.y + 6, p.x - 16, p.y - 6, cam.cor, 1); } }
        else { px.linha(p.x - 16, p.y, p.x + 16, p.y, K_, 3); px.linha(p.x - 16, p.y, p.x + 16, p.y, cam.cor, 1); px.disco(p.x + 19, p.y, 3, cam.cor); }
      }
    }
    if (s.camadaAtiva) {
      const reg = s.camadas[s.camadaAtiva];
      s.pontos.forEach((p, i) => { if (i < reg.distancias.length) return; px.anel(p.x, p.y, 8, i === reg.distancias.length ? '#ffd23a' : 'rgba(255,255,255,0.8)', i === reg.distancias.length ? 2 : 1); });
    }
  }

  // o alvo do passo do reparo (por cima de tudo): sempre no Fácil e no Médio; no Difícil, só depois de errar o lugar
  function desenharAlvo(px, t) {
    if (s.tarefa !== 'reparo' || !s.seq) return;
    const prox = s.seq.proximas()[0];
    if (!prox || !(s.ajuda[prox.id] || api.nivel !== 'dificil')) return;
    const pul = Math.floor(t * 3) % 2, r = Math.max(prox.r, 16) + (pul ? 4 : 0);
    px.anel(prox.x, prox.y, r + 2.5, '#1b1422', 2); px.anel(prox.x, prox.y, r, '#ffd23a', 2);
    px.disco(prox.x, prox.y, 3, '#ffd23a');
    const nm = INST[prox.ferramenta] ? INST[prox.ferramenta].nome : '';
    px.texto(nm, prox.x, prox.y + r + 22, '#ffd23a');
  }

  // os "sangramentos" da regra, sem sangue: um alerta amarelo pulsando com "!" (o de vaso, maior e com anel)
  function desenharFocos(px, t) {
    for (const f of s.paciente.focos) {
      const pulso = Math.floor(t * (f.tipo === 'vaso' ? 8 : 4) + f.id) % 2, r = 9 + f.intensidade * 6 + pulso * 2;
      px.disco(f.x, f.y, r + 3, K_); px.disco(f.x, f.y, r, '#f0832a'); px.disco(f.x, f.y, r * 0.65, '#ffd23a');
      px.R(f.x - 2.5, f.y - 9, 5, 11, K_); px.R(f.x - 2.5, f.y + 4, 5, 5, K_);
      if (f.tipo === 'vaso') px.anel(f.x, f.y, r + 9, pulso ? '#ffd23a' : '#f0832a', 1);
    }
  }

  // a lupa do acabamento: a pele, o ponto, o nó (cresce a cada laçada), o fio, a régua em mm
  function desenharLupa(px, t) {
    px.g.globalAlpha = 0.4; px.R(0, 0, api.W, api.H, '#000000'); px.g.globalAlpha = 1;
    const cx = 400, cy = 250, R0 = 200;
    px.disco(cx, cy, R0 + 10, '#e9f2ee'); px.disco(cx, cy, R0 + 5, K_); px.disco(cx, cy, R0, s.caso.pele);
    px.disco(cx - 60, cy - 80, 40, sombra(s.caso.pele, 0.25));
    px.linha(cx - R0 + 10, cy + 40, cx + R0 - 10, cy + 40, '#b5524f', 1);
    px.linha(NO.x, NO.y, NO.x - 24, cy + 60, '#1f2a33', 2); px.linha(NO.x - 24, cy + 60, NO.x - 10, cy + 90, '#1f2a33', 2);
    const n = Math.min(s.nos, 8);
    for (let i = 0; i < n; i++) { px.elipse(NO.x - 6 + i * 3, NO.y, 9, 12, '#1f2a33'); px.elipse(NO.x - 6 + i * 3, NO.y, 4, 7, s.caso.pele); }
    if (s.tarefa === 'nos' && Math.floor(t * 4) % 2) px.anel(NO.x, NO.y, 30, '#ED721B', 2);
    const fim = s.corteMm == null ? NO.x + 15 * MM : NO.x + s.corteMm * MM;
    px.linha(NO.x + 8, NO.y, fim, NO.y + 2, '#1f2a33', 2);
    if (s.tarefa !== 'nos') {
      const ok = P.corteFio;
      px.R(NO.x + ok.min * MM, NO.y + 17, (ok.max - ok.min) * MM, 6, '#5fbf86');
      for (let mm = 0; mm <= 15; mm++) { const x = NO.x + mm * MM; px.R(x, NO.y + 22, 2.5, mm % 5 ? 8 : 15, '#4d6359'); if (mm % 5 === 0) px.texto(mm + ' mm', x, NO.y + 50, '#2b2231'); }
    }
    if (s.corteMm != null) px.disco(fim, NO.y + 2, 5, '#ED721B');
    px.texto('Lupa · ponto de pele', cx, cy - R0 - 22, '#ffffff');
    if (s.tarefa === 'checagem' && s.checado) px.texto(s.focosNaChecagem ? '! alerta ativo' : 'sem alerta: tudo certo', cx, cy + R0 - 40, s.focosNaChecagem ? '#ffb35a' : '#9ee6a6');
  }

  // o instrumento na mão (o mesmo ícone da bandeja)
  function desenharCursor(px) {
    const p = s.ponteiro, f = api.ferramenta;
    if (!p || !f || !DL.VetArte) return;
    DL.VetArte.instrumento(px.g, f, Math.round(p.x * px.K) + 4, Math.round(p.y * px.K) + 4);
  }
})();
