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
      tracos: [], traco: null, acumFundo: 0, acumFora: 0, focosErro: 0, profAgora: null, aberto: false,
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
      api = a; s = novoEstado();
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
    desenhar(g, t) { if (s) desenhar(g, t); },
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

  /* ================================================================ painel lateral (tarefa atual) */
  function cabecalho(titulo, texto) {
    const e = s.proc.atual;
    const i = s.proc.indice + 1;
    return `<div class="vet__tarefa"><span class="vet__tarefa-etapa">Etapa ${i} de 5 · ${api.esc(e ? e.nome : '')}</span>
      <h3>${api.esc(titulo)}</h3>${texto ? `<p>${texto}</p>` : ''}</div>`;
  }
  function fichaPaciente() {
    const c = s.caso;
    if (!c) return '';
    return `<details class="vet__ficha"><summary>Ficha · ${api.esc(c.nome)} (${api.esc(c.especie)}, ${api.esc(c.peso)})</summary>
      <p>${api.esc(c.queixa)}</p><p><b>Procedimento:</b> ${api.esc(c.procedimento)}</p></details>`;
  }

  function renderLado() {
    const esc = api.esc;
    if (s.tarefa === 'paciente') {
      api.lado(cabecalho('Escolha o paciente', 'Quem vai para a cirurgia hoje?') + `
        <div class="vet__escolhas">${Object.entries(P.pacientes).map(([id, c], i) => `
          <button type="button" class="vet__escolha" data-pac="${id}" ${i === 0 ? 'data-primario' : ''}>
            <b>${id === 'cao' ? '🐕' : '🐈'} ${esc(c.nome)} · ${esc(c.especie)}</b>
            <span>${esc(c.raca)}, ${esc(c.idade)}, ${esc(c.peso)}</span>
            <small>${esc(c.queixa)}</small>
          </button>`).join('')}</div>`);
      api.$('vetLado').querySelectorAll('[data-pac]').forEach((b) => { b.onclick = () => escolherPaciente(b.dataset.pac); });
      return;
    }
    if (s.tarefa === 'sinais') {
      const todos = s.caso.sinais.every((x) => s.sinaisAferidos[x.id]);
      api.lado(cabecalho('Sinais vitais', 'Afira cada parâmetro e marque os que estão <b>fora da referência</b>.') + `
        <ul class="vet__sinais">${s.caso.sinais.map((x) => {
          const af = s.sinaisAferidos[x.id];
          return `<li class="${af ? 'is-aferido' : ''}">
            <span class="vet__sinal-nome">${esc(x.nome)}</span>
            ${af ? `<span class="vet__sinal-valor"><b>${esc(x.valor)}</b><small>ref. ${esc(x.referencia)}</small></span>
              <label class="vet__marca-alterado"><input type="checkbox" data-alt="${x.id}" ${s.sinaisMarcados[x.id] ? 'checked' : ''}> Alterado</label>`
            : `<button type="button" class="vet__btn vet__btn--mini" data-aferir="${x.id}">Aferir</button>`}
          </li>`;
        }).join('')}</ul>
        <button type="button" class="vet__btn vet__btn--largo" id="vetSinaisOk" ${todos ? 'data-primario' : 'disabled'}>Confirmar avaliação</button>` + fichaPaciente());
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
      api.lado(cabecalho(tri ? 'Tricotomia' : 'Antissepsia',
        tri ? 'Com o <b>tricótomo</b>, arraste sobre a área tracejada para remover os pelos. Evite tosar muito além dela.'
          : 'Com o <b>antisséptico</b>, pinte a área tosada <b>começando pelo centro</b> (onde será a incisão) e indo para as bordas.') + `
        <div class="vet__progresso"><span>Área ${tri ? 'tosada' : 'com antisséptico'}</span><b id="vetCob">${cob}%</b><div class="vet__barra"><i id="vetCobBarra" style="width:${cob}%"></i></div></div>
        <button type="button" class="vet__btn vet__btn--largo" id="vetCobOk" ${pode ? 'data-primario' : 'disabled'}>${tri ? 'Concluir tricotomia' : 'Concluir antissepsia e colocar o campo'}</button>
        <p class="vet__obs">Libera com ${Math.round(C.COBERTURA_MIN * 100)}% da área; quanto mais completa, menos pontos perdidos.</p>` + fichaPaciente());
      api.$('vetCobOk').onclick = tri ? concluirTricotomia : concluirAntissepsia;
      return;
    }
    if (s.tarefa === 'incisao') {
      api.lado(cabecalho('Incisão de pele', 'Com o <b>bisturi</b>, arraste sobre a linha laranja de uma ponta à outra.') + `
        <ul class="vet__lista">
          <li><b>Ritmo:</b> devagar demais o corte fica <b>fundo</b> (sangra); rápido demais fica <b>superficial</b> e não abre.</li>
          <li>Fique sobre a linha: cortar fora dela tira pontos.</li>
          <li>Se sangrar: <b>compressa</b> para sangramento pequeno, <b>pinça hemostática</b> para vaso.</li>
        </ul>
        <div class="vet__progresso"><span>Linha aberta</span><b id="vetCob">${Math.round(V.analisarIncisao(s.tracos, LINHA).cobertura * 100)}%</b><div class="vet__barra"><i id="vetCobBarra" style="width:${Math.round(V.analisarIncisao(s.tracos, LINHA).cobertura * 100)}%"></i></div></div>` + fichaPaciente());
      return;
    }
    if (s.tarefa === 'reparo') {
      const r = s.caso.reparo, prox = s.seq.proximas()[0];
      const feitas = s.seq.feitas.length, total = r.acoes.length;
      api.lado(cabecalho(r.titulo, esc(r.explicacao)) + `
        <ol class="vet__acoes-lista">${r.acoes.map((a, i) => `<li class="${i < feitas ? 'is-feita' : i === feitas ? 'is-atual' : ''}">
          <span>${esc(a.texto)}</span>${i === feitas ? `<small>Instrumento: escolha na barra</small>` : ''}</li>`).join('')}</ol>
        <p class="vet__obs">${feitas} de ${total} passos.${prox && s.ajuda[prox.id] ? ' Dica: o ponto certo está destacado.' : ''}</p>` + fichaPaciente());
      return;
    }
    if (s.tarefa === 'sutura-tipo') {
      api.lado(cabecalho('Escolha o tipo de sutura', 'Ela será usada nas três camadas.') + `
        <div class="vet__escolhas">${Object.entries(P.suturas).map(([id, x], i) => `
          <button type="button" class="vet__escolha" data-sut="${id}" ${i === 0 ? 'data-primario' : ''}><b>${esc(x.nome)}</b><small>${esc(x.texto)}</small></button>`).join('')}</div>` + fichaPaciente());
      api.$('vetLado').querySelectorAll('[data-sut]').forEach((b) => { b.onclick = () => { s.tipoSutura = b.dataset.sut; s.tarefa = 'camadas'; api.som('blip'); renderLado(); }; });
      return;
    }
    if (s.tarefa === 'camadas') {
      const cont = s.tipoSutura === 'continua';
      api.lado(cabecalho('Fechamento em camadas', `Escolha a camada e, com o <b>porta-agulha</b>, ${cont ? '<b>arraste sem soltar</b> passando por todos os pontos marcados' : 'clique em <b>cada ponto</b> marcado'}.`) + `
        <p class="vet__selo">${esc(P.suturas[s.tipoSutura].nome)}</p>
        <div class="vet__camadas">${P.camadas.map((c) => {
          const feita = s.camadasFeitas.includes(c.id), ativa = s.camadaAtiva === c.id;
          const n = s.camadas[c.id] ? s.camadas[c.id].distancias.length : 0;
          return `<button type="button" class="vet__camada${feita ? ' is-feita' : ''}${ativa ? ' is-ativa' : ''}" data-cam="${c.id}" ${feita ? 'disabled' : ''}>
            <i style="background:${c.cor}"></i><span><b>${esc(c.nome)}</b><small>${esc(c.fio)}${ativa || feita ? ' · ' + n + '/' + s.pontos.length + ' pontos' : ''}</small></span>${feita ? '✓' : ''}</button>`;
        }).join('')}</div>
        <p class="vet__obs">A ordem importa: feche de dentro para fora.</p>` + fichaPaciente());
      api.$('vetLado').querySelectorAll('[data-cam]').forEach((b) => { b.onclick = () => escolherCamada(b.dataset.cam); });
      return;
    }
    if (s.tarefa === 'nos') {
      api.lado(cabecalho('Nós da sutura de pele', 'Com o <b>porta-agulha</b>, clique no nó (na lupa) para cada laçada.') + `
        <p class="vet__obs">${esc(P.nos.texto)}</p>
        <div class="vet__contador"><span>Laçadas</span><b>${s.nos}</b></div>
        <button type="button" class="vet__btn vet__btn--largo" id="vetNosOk" ${s.nos ? 'data-primario' : 'disabled'}>Nós prontos</button>` + fichaPaciente());
      api.$('vetNosOk').onclick = () => { s.tarefa = 'corte'; api.som('blip'); renderLado(); };
      return;
    }
    if (s.tarefa === 'corte') {
      api.lado(cabecalho('Corte do fio', 'Com a <b>tesoura</b>, clique no fio, na lupa, onde quer cortar. A régua mostra a distância do nó em mm.') + `
        <p class="vet__obs">${esc(P.corteFio.texto)}</p>` + fichaPaciente());
      return;
    }
    if (s.tarefa === 'checagem') {
      api.lado(cabecalho('Checagem final', s.checado ? 'Checagem feita. Confira o resultado e finalize.' : 'Antes de liberar o paciente, confira se não há sangramento.') + `
        ${s.checado ? `<p class="vet__resultado ${s.focosNaChecagem ? 'is-ruim' : 'is-bom'}">${s.focosNaChecagem ? '⚠️ Sangramento ativo encontrado (' + s.focosNaChecagem + ').' : '✓ Sem sangramento. Ferida limpa e bem fechada.'}</p>
          <button type="button" class="vet__btn vet__btn--largo" id="vetFinalizar" data-primario>Finalizar cirurgia</button>`
          : '<button type="button" class="vet__btn vet__btn--largo" id="vetChecar" data-primario>Checar sangramento</button>'}` + fichaPaciente());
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
  function incisao(tipo, p, f) {
    if (tipo === 'down') {
      if (f !== 'bisturi') {
        perder('Instrumento inadequado para a incisão: ' + nome(f), C.PEN_FERRAMENTA);
        api.aviso('A incisão é feita com o bisturi.', 'alerta');
        return;
      }
      s.traco = [{ x: p.x, y: p.y, t: p.t }];
      s.tracos.push(s.traco);
      return;
    }
    if (!s.traco) return;
    if (tipo === 'move') {
      const a = s.traco[s.traco.length - 1];
      if (Math.hypot(p.x - a.x, p.y - a.y) < 2 && p.t - a.t < 0.08) return;
      s.traco.push({ x: p.x, y: p.y, t: p.t });
      const len = Math.hypot(p.x - a.x, p.y - a.y), vel = len / Math.max(1e-3, p.t - a.t);
      const d = V.distanciaSegmento(p.x, p.y, LINHA).d;
      s.profAgora = d > LINHA.tolerancia ? 'fora' : V.profundidade(vel);
      if (s.profAgora === 'fundo') s.acumFundo += Math.max(len, 4);
      if (s.profAgora === 'fora') s.acumFora += len;
      if (s.acumFundo >= 30 && s.focosErro < 4) { s.acumFundo = 0; s.focosErro++; s.paciente.sangrar(p.x, p.y, 'vaso', 0.7, 'incisao'); api.aviso('Corte fundo demais: atingiu um vaso!', 'alerta'); }
      if (s.acumFora >= 40 && s.focosErro < 4) { s.acumFora = 0; s.focosErro++; s.paciente.sangrar(p.x, p.y, 'capilar', 0.4, 'incisao'); api.aviso('Fora da linha marcada!', 'alerta'); }
      return;
    }
    if (tipo === 'up') {
      s.traco = null; s.profAgora = null;
      const a = V.analisarIncisao(s.tracos, LINHA);
      atualizarCobertura(a.cobertura);
      if (a.cobertura >= C.INCISAO_COBERTURA) {
        if (!concluirEtapa('abertura', V.avaliarIncisao(a))) return;
        s.aberto = true;
        iniciarReparo();
      } else if (a.raso > 0.4) api.aviso('Corte superficial: vá um pouco mais devagar.', 'info');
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
      if (f === 'bisturi' || f === 'tesoura') { s.paciente.sangrar(p.x, p.y, 'capilar', 0.5, 'erro'); }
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
    // piso e mesa
    const piso = g.createLinearGradient(0, 0, 0, H);
    piso.addColorStop(0, '#16352d'); piso.addColorStop(1, '#0f2620');
    g.fillStyle = piso; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,230,0.06)';
    g.beginPath(); g.ellipse(400, 250, 330, 230, 0, 0, Math.PI * 2); g.fill();
    rr(g, 175, 30, 450, 440, 24); g.fillStyle = '#9aa8ae'; g.fill();
    rr(g, 183, 38, 434, 424, 20); g.fillStyle = '#b8c3c8'; g.fill();

    if (!s.caso) {
      texto(g, 'Escolha o paciente no painel ao lado →', 400, 250, '#e9f2ee', 18);
      desenharMonitor(g, t);
      return;
    }
    desenharAnimal(g, t);
    if (s.esteril) desenharCampo(g);
    if (s.aberto && !s.proc.etapas[3].concluida && s.tarefa !== 'camadas') desenharCavidade(g, t);
    else if (s.tarefa === 'camadas' || s.proc.etapas[3].concluida) desenharFerida(g);
    else desenharPele(g, t);
    desenharFocos(g, t);
    if (s.tarefa === 'nos' || s.tarefa === 'corte' || s.tarefa === 'checagem') desenharLupa(g, t);
    desenharMonitor(g, t);
    if (s.flash > 0) { g.strokeStyle = 'rgba(230,40,30,' + (s.flash / 0.6) + ')'; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, H - 10); }
    desenharCursor(g);
  }

  function desenharAnimal(g, t) {
    const c = s.caso, gato = s.chaveCaso === 'gato';
    // cabeça (no topo), membros abertos (decúbito dorsal) e cauda
    g.fillStyle = c.peloEscuro;
    for (const [x1, y1, x2, y2] of [[300, 150, 215, 95], [500, 150, 585, 95], [300, 360, 220, 430], [500, 360, 580, 430]]) {
      g.lineCap = 'round'; g.strokeStyle = c.peloEscuro; g.lineWidth = gato ? 26 : 34;
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      g.strokeStyle = '#efe7da'; g.lineWidth = 3; g.beginPath(); g.moveTo(x2 - 8, y2 - 4); g.lineTo(x2 + 8, y2 + 4); g.stroke();   // amarração
    }
    g.strokeStyle = c.peloEscuro; g.lineWidth = gato ? 14 : 18;
    g.beginPath(); g.moveTo(400, 410); g.quadraticCurveTo(gato ? 470 : 430, 450, gato ? 520 : 470, 452); g.stroke();
    g.fillStyle = c.pelo;
    g.beginPath(); g.ellipse(400, 72, gato ? 42 : 50, gato ? 36 : 44, 0, 0, Math.PI * 2); g.fill();
    // orelhas
    g.fillStyle = c.peloEscuro;
    if (gato) { for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(400 + sx * 18, 44); g.lineTo(400 + sx * 40, 24); g.lineTo(400 + sx * 38, 56); g.fill(); } }
    else { for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(400 + sx * 44, 70, 12, 26, sx * 0.4, 0, Math.PI * 2); g.fill(); } }
    // máscara de anestesia
    g.fillStyle = 'rgba(200,230,240,0.85)'; g.beginPath(); g.ellipse(400, 46, 16, 12, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#6b8a96'; g.lineWidth = 3; g.beginPath(); g.moveTo(400, 36); g.lineTo(400, 4); g.stroke();
    // tronco com pelo
    g.fillStyle = c.pelo;
    g.beginPath(); g.ellipse(400, 255, gato ? 130 : 145, 165, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = c.peloEscuro; g.lineWidth = 1.2;
    for (let i = 0; i < 160; i++) {
      const a = (i * 2.399) % (Math.PI * 2), r = ((i * 37) % 100) / 100;
      const x = 400 + Math.cos(a) * r * 128, y = 255 + Math.sin(a) * r * 150;
      if (s.grade.marcada(x, y)) continue;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y + 6); g.stroke();
    }
    // pele tosada e antisséptico (células da grade)
    const gr = s.grade;
    for (let l = 0; l < gr.lins; l++) for (let k = 0; k < gr.cols; k++) {
      if (!gr.v[l * gr.cols + k]) continue;
      const x = gr.ret.x + k * gr.cel, y = gr.ret.y + l * gr.cel;
      g.fillStyle = c.pele; g.fillRect(x, y, gr.cel + 0.5, gr.cel + 0.5);
      if (s.antis.v[l * gr.cols + k]) { g.fillStyle = 'rgba(205,110,70,0.38)'; g.fillRect(x, y, gr.cel + 0.5, gr.cel + 0.5); }
    }
    const fo = s.gradeFora;
    for (let l = 0; l < fo.lins; l++) for (let k = 0; k < fo.cols; k++) {
      if (!fo.v[l * fo.cols + k]) continue;
      const x = fo.ret.x + k * fo.cel, y = fo.ret.y + l * fo.cel;
      if (V.dentro(AREA, x + 1, y + 1)) continue;
      if (Math.hypot((x - 400) / (gato ? 130 : 145), (y - 255) / 165) > 1) continue;
      g.fillStyle = c.pele; g.fillRect(x, y, fo.cel + 0.5, fo.cel + 0.5);
    }
    if (!s.esteril && (s.tarefa === 'tricotomia' || s.tarefa === 'antissepsia' || s.tarefa === 'sinais')) {
      g.setLineDash([7, 5]); g.strokeStyle = '#ED721B'; g.lineWidth = 2.5;
      g.strokeRect(AREA.x, AREA.y, AREA.w, AREA.h); g.setLineDash([]);
      texto(g, 'área cirúrgica', AREA.x + AREA.w / 2, AREA.y - 10, '#ED721B', 12);
      if (s.tarefa === 'antissepsia') {
        g.fillStyle = 'rgba(237,114,27,' + (0.25 + 0.15 * Math.sin(t * 4)) + ')';
        g.beginPath(); g.arc(CENTRO.x, CENTRO.y, 10, 0, Math.PI * 2); g.fill();
        texto(g, 'comece aqui', CENTRO.x, CENTRO.y + 22, '#a24b0c', 11);
      }
    }
  }

  function desenharCampo(g) {
    const J = { x: AREA.x - 6, y: AREA.y - 6, w: AREA.w + 12, h: AREA.h + 12 };
    g.save();
    g.beginPath(); g.rect(0, 0, api.W, api.H); g.rect(J.x + J.w, J.y, -J.w, J.h);
    g.fillStyle = '#2d7c66'; g.fill('evenodd');
    g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 2;
    for (let x = 30; x < api.W; x += 46) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 30, api.H); g.stroke(); }
    g.restore();
    g.strokeStyle = '#1d5a4a'; g.lineWidth = 4; g.strokeRect(J.x, J.y, J.w, J.h);
    for (const [x, y] of [[J.x, J.y], [J.x + J.w, J.y], [J.x, J.y + J.h], [J.x + J.w, J.y + J.h]]) {   // pinças de campo
      g.strokeStyle = '#d5dde0'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.stroke();
    }
    texto(g, 'campo estéril', J.x + J.w / 2, J.y + J.h + 14, '#bfe7d3', 11);
  }

  function desenharPele(g, t) {
    if (s.tarefa !== 'incisao') return;
    g.setLineDash([8, 6]); g.strokeStyle = '#ED721B'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(LINHA.x1, LINHA.y1); g.lineTo(LINHA.x2, LINHA.y2); g.stroke(); g.setLineDash([]);
    for (const tr of s.tracos) {
      for (let i = 1; i < tr.length; i++) {
        const a = tr[i - 1], b = tr[i];
        const vel = Math.hypot(b.x - a.x, b.y - a.y) / Math.max(1e-3, b.t - a.t);
        const fora = V.distanciaSegmento(b.x, b.y, LINHA).d > LINHA.tolerancia;
        const prof = V.profundidade(vel);
        g.strokeStyle = fora ? '#c0392b' : prof === 'raso' ? 'rgba(160,60,60,0.45)' : prof === 'fundo' ? '#7d0f14' : '#a3202a';
        g.lineWidth = prof === 'fundo' ? 5 : prof === 'raso' ? 1.5 : 3;
        g.lineCap = 'round'; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      }
    }
    // medidor de profundidade ao lado do bisturi
    if (s.traco && s.ponteiro) {
      const p = s.ponteiro, x = p.x + 18, y = p.y - 34;
      rr(g, x, y, 14, 68, 4); g.fillStyle = 'rgba(0,0,0,0.55)'; g.fill();
      const cores = { raso: '#f3c86a', bom: '#5fbf86', fundo: '#e74c3c', fora: '#e74c3c' };
      const altura = { raso: 18, bom: 38, fundo: 62, fora: 62 }[s.profAgora || 'bom'];
      g.fillStyle = cores[s.profAgora || 'bom']; g.fillRect(x + 3, y + 65 - altura, 8, altura);
      texto(g, { raso: 'raso', bom: 'ok', fundo: 'fundo', fora: 'fora' }[s.profAgora || 'bom'], x + 7, y - 9, '#fff', 11);
    }
    void t;
  }

  function desenharCavidade(g, t) {
    const K = CAVIDADE;
    g.fillStyle = s.caso.pele; g.beginPath(); g.ellipse(K.x, K.y, K.rx + 12, K.ry + 12, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f2d38a'; g.beginPath(); g.ellipse(K.x, K.y, K.rx + 5, K.ry + 5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#8e2f3e'; g.beginPath(); g.ellipse(K.x, K.y, K.rx, K.ry, 0, 0, Math.PI * 2); g.fill();
    g.save();
    g.beginPath(); g.ellipse(K.x, K.y, K.rx, K.ry, 0, 0, Math.PI * 2); g.clip();
    // alças ao fundo
    g.fillStyle = '#d98c8c';
    for (const [x, y, r] of [[330, 190, 26], [350, 320, 30], [470, 320, 26], [300, 260, 22], [480, 180, 20]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = 'rgba(120,40,50,0.35)'; g.lineWidth = 2;
    for (const [x, y, r] of [[330, 190, 26], [350, 320, 30], [470, 320, 26]]) { g.beginPath(); g.arc(x, y, r * 0.6, 0.4, 2.6); g.stroke(); }
    if (s.chaveCaso === 'cao') {
      // baço e o ramo da artéria esplênica
      g.fillStyle = '#5e1424';
      g.beginPath(); g.ellipse(410, 290, 78, 24, 0.22, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#8f2236'; g.lineWidth = 9; g.lineCap = 'round';
      g.beginPath(); g.moveTo(372, 214); g.quadraticCurveTo(452, 228, 512, 252); g.stroke();
      g.strokeStyle = '#c23b52'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(372, 214); g.quadraticCurveTo(452, 228, 512, 252); g.stroke();
      texto(g, 'baço', 360, 300, '#f6d7dc', 12);
      texto(g, 'ramo da a. esplênica', 470, 214, '#f6d7dc', 11);
    } else {
      // alça intestinal com a perfuração
      g.strokeStyle = '#e8a3a0'; g.lineWidth = 34; g.lineCap = 'round';
      g.beginPath(); g.moveTo(300, 250); g.lineTo(500, 250); g.stroke();
      g.strokeStyle = 'rgba(160,70,80,0.35)'; g.lineWidth = 2;
      for (let x = 312; x < 500; x += 16) { g.beginPath(); g.moveTo(x, 236); g.quadraticCurveTo(x + 4, 250, x, 264); g.stroke(); }
      if (!s.seq || s.seq.feitas.indexOf('ponto1') < 0) { g.fillStyle = '#3d1b14'; g.beginPath(); g.ellipse(400, 250, 5, 11, 0, 0, Math.PI * 2); g.fill(); }
      texto(g, 'alça intestinal (jejuno)', 400, 214, '#f6d7dc', 11);
    }
    desenharAcoesFeitas(g, t);
    g.restore();
    // afastadores
    g.fillStyle = '#c9d2d6';
    for (const sx of [-1, 1]) { rr(g, K.x + sx * (K.rx + 4) - 10, K.y - 26, 20, 52, 5); g.fill(); }
  }

  function desenharAcoesFeitas(g, t) {
    if (!s.seq) return;
    const r = s.caso.reparo;
    const feitas = new Set(s.seq.feitas);
    const fimPincas = feitas.has('secao') || feitas.has('teste');
    for (const a of r.acoes) {
      if (!feitas.has(a.id)) continue;
      if (a.ferramenta === 'hemostatica' && !fimPincas) desenharPinca(g, a.x, a.y, '#d6dde0');
      if (a.ferramenta === 'clamp' && !fimPincas) desenharClamp(g, a.x, a.y);
      if (a.ferramenta === 'compressa' && a.id === 'isolar') {
        g.fillStyle = 'rgba(250,250,245,0.9)';
        for (const [x, y] of [[310, 205], [490, 205], [310, 295], [490, 295]]) { g.fillRect(x - 16, y - 12, 32, 24); }
      }
      if (a.ferramenta === 'portaAgulha') {
        g.strokeStyle = '#2b2440'; g.lineWidth = 2.5;
        if (a.id === 'ligadura') { for (const dx of [-10, 10]) { g.beginPath(); g.ellipse(a.x + dx, a.y + dx * 0.3, 3, 9, 0.3, 0, Math.PI * 2); g.stroke(); } }
        else { g.beginPath(); g.moveTo(a.x - 9, a.y); g.lineTo(a.x + 9, a.y); g.stroke(); }
      }
    }
    // próximo ponto (dica depois de um erro de posição)
    const prox = s.seq.proximas()[0];
    if (prox && s.ajuda[prox.id]) {
      g.strokeStyle = 'rgba(255,200,120,' + (0.5 + 0.4 * Math.sin(t * 6)) + ')'; g.lineWidth = 2.5;
      g.beginPath(); g.arc(prox.x, prox.y, prox.r, 0, Math.PI * 2); g.stroke();
    }
  }
  function desenharPinca(g, x, y, cor) {
    g.strokeStyle = cor; g.lineWidth = 3; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - 3, y - 8); g.lineTo(x + 20, y + 60); g.moveTo(x + 3, y - 8); g.lineTo(x + 28, y + 56); g.stroke();
    g.beginPath(); g.arc(x + 20, y + 68, 7, 0, Math.PI * 2); g.arc(x + 34, y + 62, 7, 0, Math.PI * 2); g.stroke();
  }
  function desenharClamp(g, x, y) {
    g.strokeStyle = '#d6dde0'; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y - 26); g.lineTo(x, y + 26); g.lineTo(x + 26, y + 80); g.stroke();
    g.beginPath(); g.moveTo(x + 6, y - 26); g.lineTo(x + 6, y + 26); g.lineTo(x + 40, y + 76); g.stroke();
  }

  function desenharFerida(g) {
    const c = s.caso;
    const feitas = s.camadasFeitas;
    const fundo = !feitas.includes('musculo') ? '#8e2f3e' : !feitas.includes('subcutaneo') ? '#a8434f' : !feitas.includes('pele') ? '#f2d38a' : c.pele;
    const aberta = !feitas.includes('pele');
    if (aberta) {
      g.fillStyle = '#f2d38a'; g.beginPath(); g.ellipse(CENTRO.x, CENTRO.y, 22, 92, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = fundo; g.beginPath(); g.ellipse(CENTRO.x, CENTRO.y, 14, 86, 0, 0, Math.PI * 2); g.fill();
    } else {
      g.strokeStyle = '#b5524f'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(LINHA.x1, LINHA.y1); g.lineTo(LINHA.x2, LINHA.y2); g.stroke();
    }
    // pontos de cada camada (a última camada fechada fica por cima)
    for (const cam of P.camadas) {
      const reg = s.camadas[cam.id];
      if (!reg || !reg.distancias.length) continue;
      if (feitas.includes('pele') && cam.id !== 'pele') continue;
      const n = reg.distancias.length;
      g.strokeStyle = cam.cor; g.lineWidth = cam.id === 'pele' ? 2.5 : 2;
      if (s.tipoSutura === 'continua') {
        g.beginPath();
        for (let i = 0; i < n; i++) { const p = s.pontos[i]; g[i ? 'lineTo' : 'moveTo'](p.x - 16, p.y - 6); g.lineTo(p.x + 16, p.y + 6); }
        g.stroke();
      } else {
        for (let i = 0; i < n; i++) {
          const p = s.pontos[i];
          g.beginPath(); g.moveTo(p.x - 16, p.y); g.lineTo(p.x + 16, p.y); g.stroke();
          g.beginPath(); g.arc(p.x + 18, p.y, 2.5, 0, Math.PI * 2); g.stroke();
        }
      }
    }
    // marcações da camada ativa
    if (s.camadaAtiva) {
      const reg = s.camadas[s.camadaAtiva];
      s.pontos.forEach((p, i) => {
        if (i < reg.distancias.length) return;
        g.strokeStyle = i === reg.distancias.length ? '#ED721B' : 'rgba(255,255,255,0.7)';
        g.lineWidth = i === reg.distancias.length ? 3 : 1.5;
        g.beginPath(); g.arc(p.x, p.y, 7, 0, Math.PI * 2); g.stroke();
      });
    }
  }

  function desenharFocos(g, t) {
    for (const f of s.paciente.focos) {
      const pulso = 1 + 0.15 * Math.sin(t * (f.tipo === 'vaso' ? 9 : 4) + f.id);
      const r = (6 + f.intensidade * 6) * pulso;
      g.fillStyle = 'rgba(150,10,20,0.75)'; g.beginPath(); g.arc(f.x, f.y, r, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(220,30,40,0.9)'; g.beginPath(); g.arc(f.x, f.y, r * 0.55, 0, Math.PI * 2); g.fill();
      if (f.tipo === 'vaso') { g.strokeStyle = 'rgba(255,220,220,0.8)'; g.lineWidth = 1.5; g.beginPath(); g.arc(f.x, f.y, r + 4, 0, Math.PI * 2); g.stroke(); }
    }
    g.fillStyle = 'rgba(200,20,30,0.9)';
    for (const d of s.gotas) { g.beginPath(); g.arc(d.x, d.y, 2.2, 0, Math.PI * 2); g.fill(); }
  }

  function desenharLupa(g, t) {
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, api.W, api.H);
    const cx = 400, cy = 250, R = 200;
    g.save();
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.clip();
    g.fillStyle = s.caso.pele; g.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    g.strokeStyle = '#b5524f'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx - R, cy + 40); g.lineTo(cx + R, cy + 40); g.stroke();
    // ponto de pele atravessando a incisão
    g.strokeStyle = '#1f2a33'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(NO.x, NO.y); g.quadraticCurveTo(NO.x - 30, cy + 40, NO.x - 10, cy + 90); g.stroke();
    // nó: cresce a cada laçada
    const n = Math.min(s.nos, 8);
    for (let i = 0; i < n; i++) { g.strokeStyle = '#1f2a33'; g.lineWidth = 4; g.beginPath(); g.ellipse(NO.x - 6 + i * 3, NO.y, 7, 10, 0.5, 0, Math.PI * 2); g.stroke(); }
    if (s.tarefa === 'nos') {
      g.strokeStyle = 'rgba(237,114,27,' + (0.5 + 0.4 * Math.sin(t * 5)) + ')'; g.lineWidth = 3;
      g.beginPath(); g.arc(NO.x, NO.y, 30, 0, Math.PI * 2); g.stroke();
    }
    // fio solto e régua (mm)
    const fim = s.corteMm == null ? NO.x + 15 * MM : NO.x + s.corteMm * MM;
    g.strokeStyle = '#1f2a33'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(NO.x + 8, NO.y); g.lineTo(fim, NO.y + 2); g.stroke();
    if (s.tarefa !== 'nos') {
      for (let mm = 0; mm <= 15; mm++) {
        const x = NO.x + mm * MM;
        g.strokeStyle = '#4d6359'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(x, NO.y + 22); g.lineTo(x, NO.y + (mm % 5 ? 30 : 36)); g.stroke();
        if (mm % 5 === 0) texto(g, mm + ' mm', x, NO.y + 48, '#4d6359', 11);
      }
      const ok = P.corteFio;
      g.fillStyle = 'rgba(46,160,98,0.25)'; g.fillRect(NO.x + ok.min * MM, NO.y + 18, (ok.max - ok.min) * MM, 6);
    }
    if (s.corteMm != null) { g.fillStyle = '#ED721B'; g.beginPath(); g.arc(fim, NO.y + 2, 4, 0, Math.PI * 2); g.fill(); }
    g.restore();
    g.strokeStyle = '#e9f2ee'; g.lineWidth = 8; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
    texto(g, 'Lupa · ponto de pele', cx, cy - R - 14, '#e9f2ee', 13);
    if (s.tarefa === 'checagem' && s.checado) {
      texto(g, s.focosNaChecagem ? '⚠ sangramento ativo' : '✓ sem sangramento', cx, cy + R - 30, s.focosNaChecagem ? '#c0392b' : '#044C34', 18, 'center', '800');
    }
  }

  function desenharMonitor(g, t) {
    const x = 640, y = 14, w = 148, h = 96;
    rr(g, x, y, w, h, 8); g.fillStyle = '#0b1714'; g.fill();
    g.strokeStyle = '#2c4a42'; g.lineWidth = 2; g.stroke();
    const est = s.paciente.estabilidade;
    const fcBase = s.caso ? parseInt(s.caso.sinais[0].valor, 10) : 120;
    const fc = Math.round(fcBase + (100 - est) * 0.6);
    g.strokeStyle = est > 30 ? '#4be08a' : '#ff5a4f'; g.lineWidth = 1.6;
    g.beginPath();
    for (let i = 0; i <= 90; i++) {
      const fase = ((i / 90) * 2 + t * fc / 60) % 1;
      const pico = fase > 0.42 && fase < 0.5 ? (fase < 0.46 ? -22 : 14) : fase > 0.6 && fase < 0.7 ? -4 : 0;
      g[i ? 'lineTo' : 'moveTo'](x + 8 + i, y + 40 + pico);
    }
    g.stroke();
    texto(g, 'FC', x + 112, y + 16, '#4be08a', 10, 'left');
    texto(g, String(fc), x + 112, y + 34, '#4be08a', 18, 'left', '800');
    texto(g, 'Estab.', x + 8, y + 74, '#cfe9de', 10, 'left');
    g.fillStyle = '#20302b'; g.fillRect(x + 46, y + 69, 92, 10);
    g.fillStyle = est > 60 ? '#4be08a' : est > 30 ? '#f3c86a' : '#ff5a4f'; g.fillRect(x + 46, y + 69, 92 * est / 100, 10);
  }

  function desenharCursor(g) {
    const p = s.ponteiro, f = api.ferramenta;
    if (!p || !f) return;
    g.font = '18px system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillStyle = '#fff'; g.fillText(INST[f].icone, p.x + 10, p.y + 12);
  }
})();
