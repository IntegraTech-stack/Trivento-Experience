/* Trivento Experience — minigame de MEDICINA VETERINÁRIA · LÓGICA (sem DOM: roda no Node para os testes).
   Casos e textos: vet-casos.js (DL.VetCasos) · telas: vet.js, vet-pequenos.js, vet-grandes.js.

   PONTUAÇÃO (os dois modos, até 1.000):
     final = soma das 5 etapas (até 850) + bônus de tempo (até 150) − penalidades
     • cada etapa começa no máximo dela e perde pontos por erro (cada perda tem um motivo, mostrado no resultado);
     • bônus de tempo: cheio até tempoBom, cai em linha reta até zero em tempoMax, e só vale nas etapas
       corretas (etapa concluída com pelo menos metade dos pontos): bônus × corretas ÷ 5;
     • penalidades gerais: contaminação, queda de estabilidade (pequenos), episódios de agitação (grandes);
     • procedimento interrompido (estabilidade zero ou tempo esgotado): sem bônus e fora do ranking.
   No ranking geral do JOGO cada modo vale até 150 (a conversão é feita em desafios.js / no banco).

   RANKING: mais pontos primeiro; empate → menor tempo; depois quem fez primeiro.
   Ranking geral da Veterinária = recorde em Pequenos + recorde em Grandes (tempo = soma dos tempos). */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});

  const C = {
    BRUTO_MAX: 1000,
    BONUS_MAX: 150,
    ETAPA_CORRETA: 0.5,         // fração mínima dos pontos da etapa para ela contar como correta (bônus de tempo)
    PEQUENOS: [
      { id: 'preparacao', nome: 'Preparação', max: 150 },
      { id: 'abertura', nome: 'Abertura', max: 150 },
      { id: 'reparo', nome: 'Reparo', max: 250 },
      { id: 'fechamento', nome: 'Fechamento', max: 200 },
      { id: 'acabamento', nome: 'Sutura e acabamento', max: 100 },
    ],
    GRANDES: [
      { id: 'avaliacao', nome: 'Contenção e avaliação', max: 200 },
      { id: 'limpeza', nome: 'Limpeza', max: 150 },
      { id: 'limagem', nome: 'Limagem', max: 250 },
      { id: 'tratamento', nome: 'Tratamento', max: 150 },
      { id: 'finalizacao', nome: 'Finalização', max: 100 },
    ],
    // paciente (pequenos)
    DRENO: 0.6,                 // % de estabilidade perdidos por segundo, por unidade de sangramento
    RECUPERA: 0.4,              // % por segundo recuperados sem nenhum sangramento (fluidoterapia)
    PEN_ESTABILIDADE: 0.5,      // pontos perdidos por ponto percentual abaixo de 100 (pior momento)
    PEN_CONTAMINACAO: 15, MAX_CONTAMINACAO: 6,
    // erros comuns às etapas
    PEN_FERRAMENTA: 15,         // instrumento inadequado
    PEN_FORA: 5,                // clique fora do ponto certo
    // tricotomia e antissepsia
    COBERTURA_MIN: 0.9,         // fração mínima da área para liberar a próxima tarefa
    // incisão
    VEL_FUNDO: 70,              // px/s: abaixo disso a lâmina aprofunda
    VEL_RASO: 520,              // px/s: acima disso o corte fica superficial (não abre)
    // ONDE AJUSTAR · O BISTURI (regra simples): só conta ficar PERTO DA LINHA, em pixels da TELA.
    //   até `perto` = perfeito · até `cuidado` = "Cuidado" (amarelo, sem penalidade) · mais longe por `foraSeg`
    //   segundos seguidos = corte torto (perde PEN_TORTO, até MAX_TORTO, e pode sangrar 1× por trecho).
    //   `ima`: no Fácil, o bisturi é puxado para a linha (0 = sem ímã, 1 = gruda na linha).
    CORTE: { perto: 6, cuidado: 12, foraSeg: 0.3, ima: { facil: 0.5, medio: 0, dificil: 0 }, PEN_TORTO: 10, MAX_TORTO: 60, PEN_FUNDO: 15, MAX_FUNDO: 60 },
    // a PROFUNDIDADE (só no Difícil): o ritmo é a velocidade MÉDIA dos últimos 0,4 s (px/s do campo). A faixa verde é
    // larga; só é erro ficar mais devagar que `fundo` por `seg` segundos seguidos (parado não conta). Mais rápido
    // que `raso`, o corte fica superficial: não abre, mas também não é erro.
    RITMO: {
      dificil: { fundo: 30, raso: 1000, aviso: 0.5, seg: 1.0 },
    },
    INCISAO_COBERTURA: 0.9,
    // sutura
    RAIO_PONTO: 22,
    // cavalo (grandes)
    AGITA_DECAI: 7,             // pontos de agitação que caem por segundo
    AGITA_ALERTA: 70,           // a partir daqui: aviso e (ao cruzar) um episódio de agitação
    AGITA_PAUSA: 3,             // segundos parado quando a agitação chega a 100
    PEN_AGITACAO: 15, MAX_EPISODIOS: 6,
    VEL_RAPIDO: 900,            // px/s: movimento rápido demais perto do cavalo
    PASSO_LIMA: 0.5, PASSO_LIMA_FORTE: 1.0,
  };

  const soma = (lista, f) => lista.reduce((s, x) => s + (f ? f(x) : x), 0);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const arred1 = (v) => Math.round(v * 10) / 10;
  const fmtMm = (v) => (Math.round(v * 10) / 10).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' mm';

  /* ================================================================ pontuação (funções puras) */
  const perda = (texto, pontos) => ({ texto, pontos: Math.max(0, Math.round(pontos)) });

  // nota de uma etapa: máximo − perdas (nunca abaixo de zero)
  function pontuarEtapa(max, perdas) {
    const lista = (perdas || []).filter((p) => p && p.pontos > 0);
    return { max, perdas: lista, pontos: Math.max(0, max - soma(lista, (p) => p.pontos)) };
  }
  const etapaCorreta = (e) => !!(e && e.concluida && e.pontos >= e.max * C.ETAPA_CORRETA);

  // bônus "cheio" pelo tempo: bonusMax até tempoBom, cai em linha reta até 0 em tempoMax
  function bonusTempoBase(tempo, tempoBom, tempoMax, bonusMax) {
    const max = bonusMax == null ? C.BONUS_MAX : bonusMax;
    if (!Number.isFinite(tempo) || tempo < 0) return 0;
    if (tempo <= tempoBom) return max;
    if (tempo >= tempoMax) return 0;
    return Math.round((max * (tempoMax - tempo)) / (tempoMax - tempoBom));
  }

  // etapas: [{ id, nome, max, pontos, perdas, concluida }] · penalidades: [{ texto, pontos }]
  function pontuacaoFinal({ etapas, tempo, tempoBom, tempoMax, penalidades, falhou, motivo, bonusMax }) {
    const lista = etapas.map((e) => Object.assign({}, e, { pontos: e.concluida ? e.pontos : 0 }));
    const somaEtapas = soma(lista, (e) => e.pontos);
    const corretas = lista.filter(etapaCorreta).length;
    const base = falhou ? 0 : bonusTempoBase(tempo, tempoBom, tempoMax, bonusMax);
    const bonus = lista.length ? Math.round((base * corretas) / lista.length) : 0;
    const pens = (penalidades || []).filter((p) => p && p.pontos > 0);
    const penalidade = soma(pens, (p) => p.pontos);
    const total = clamp(somaEtapas + bonus - penalidade, 0, C.BRUTO_MAX);
    return { etapas: lista, somaEtapas, corretas, bonusBase: base, bonus, penalidades: pens, penalidade, total,
      tempo: arred1(tempo || 0), falhou: !!falhou, motivo: motivo || '', valeRanking: !falhou };
  }

  /* ================================================================ ranking */
  const semTempo = (t) => (t == null || !Number.isFinite(+t) ? Infinity : +t);
  function compararRanking(a, b) {
    return b.pontos - a.pontos || semTempo(a.tempo) - semTempo(b.tempo) || (a.em || Infinity) - (b.em || Infinity);
  }
  const ordenarRanking = (linhas) => linhas.filter((l) => l && l.pontos > 0).slice().sort(compararRanking);

  // soma dos dois recordes de cada jogador (quem só jogou um modo entra com 0 no outro)
  function rankingGeral(pequenos, grandes) {
    const porId = new Map();
    const juntar = (lista, campo) => {
      for (const l of lista || []) {
        if (!l || !(l.pontos > 0)) continue;
        const r = porId.get(l.id) || { id: l.id, apelido: l.apelido, tipo: l.tipo, pontos: 0, tempo: 0, pequenos: 0, grandes: 0, em: 0 };
        r[campo] = l.pontos;
        r.pontos += l.pontos;
        r.tempo = arred1(r.tempo + (Number.isFinite(+l.tempo) && l.tempo != null ? +l.tempo : 0));
        r.em = Math.max(r.em, l.em || 0);
        if (!r.apelido) r.apelido = l.apelido;
        porId.set(l.id, r);
      }
    };
    juntar(pequenos, 'pequenos');
    juntar(grandes, 'grandes');
    return Array.from(porId.values()).sort(compararRanking);
  }

  // posição com empate (mesmos pontos e tempo dividem a posição)
  function comPosicao(linhas) {
    let pos = 0;
    return linhas.map((l, i) => {
      const a = linhas[i - 1];
      if (!a || a.pontos !== l.pontos || semTempo(a.tempo) !== semTempo(l.tempo)) pos = i + 1;
      return Object.assign({ pos }, l);
    });
  }

  /* ================================================================ procedimento: etapas em sequência */
  // Só a etapa atual pode ser feita; concluir libera a próxima. Não há como pular.
  function criarProcedimento(definicoes) {
    const etapas = definicoes.map((d) => ({ id: d.id, nome: d.nome, max: d.max, pontos: 0, perdas: [], concluida: false }));
    let atual = 0, encerrado = false;
    return {
      etapas,
      get indice() { return atual; },
      get atual() { return encerrado ? null : etapas[atual] || null; },
      get completo() { return etapas.every((e) => e.concluida); },
      get encerrado() { return encerrado; },
      estado(id) {
        const i = etapas.findIndex((e) => e.id === id);
        if (i < 0) return null;
        return etapas[i].concluida ? 'concluida' : i === atual && !encerrado ? 'atual' : 'bloqueada';
      },
      pode(id) { return !encerrado && !!etapas[atual] && etapas[atual].id === id; },
      // resultado: { perdas } → aplica a nota e libera a próxima. Recusa (false) se não for a etapa atual.
      concluir(id, perdas) {
        if (!this.pode(id)) return false;
        const e = etapas[atual];
        Object.assign(e, pontuarEtapa(e.max, perdas), { concluida: true });
        atual++;
        if (atual >= etapas.length) encerrado = true;
        return true;
      },
      encerrar() { encerrado = true; },
    };
  }

  /* ================================================================ cronômetro */
  function criarCronometro(limite) {
    let tempo = 0, rodando = false;
    return {
      get tempo() { return tempo; },
      get rodando() { return rodando; },
      get restante() { return limite ? Math.max(0, limite - tempo) : Infinity; },
      get esgotado() { return !!limite && tempo >= limite; },
      iniciar() { rodando = true; },
      parar() { rodando = false; return tempo; },
      tick(dt) { if (rodando && dt > 0) tempo = limite ? Math.min(limite, tempo + dt) : tempo + dt; return tempo; },
    };
  }

  /* ================================================================ paciente (estabilidade e sangramento) */
  // foco.tipo: 'capilar' (compressa resolve) · 'vaso' (pinça hemostática resolve)
  const FERRAMENTA_FOCO = { capilar: 'compressa', vaso: 'hemostatica' };
  function criarPaciente(opcoes) {
    const o = Object.assign({ estabilidade: 100 }, opcoes);
    let id = 0;
    const p = {
      estabilidade: o.estabilidade, minimo: o.estabilidade, focos: [], falhou: false, motivo: '',
      sangramento() { return soma(this.focos, (f) => f.intensidade); },
      sangrar(x, y, tipo, intensidade, origem) {
        const f = { id: ++id, x, y, tipo: tipo === 'vaso' ? 'vaso' : 'capilar', intensidade: Math.max(0, intensidade || 1), origem: origem || '' };
        this.focos.push(f);
        return f;
      },
      // reduz (fração de 0 a 1) ou estanca um foco
      estancar(foco, fracao) {
        if (!foco) return;
        foco.intensidade *= 1 - clamp(fracao == null ? 1 : fracao, 0, 1);
        if (foco.intensidade < 0.05) this.focos = this.focos.filter((f) => f !== foco);
      },
      focoEm(x, y, raio) {
        const r = raio || 26;
        let melhor = null, dMin = Infinity;
        for (const f of this.focos) { const d = Math.hypot(f.x - x, f.y - y); if (d <= r && d < dMin) { melhor = f; dMin = d; } }
        return melhor;
      },
      // tentativa de controlar um foco: 'ok' | 'ferramenta' (instrumento errado) | 'nada'
      controlar(x, y, ferramenta) {
        const f = this.focoEm(x, y);
        if (!f) return 'nada';
        if (FERRAMENTA_FOCO[f.tipo] !== ferramenta) return 'ferramenta';
        this.estancar(f, 1);
        return 'ok';
      },
      tick(dt) {
        if (this.falhou || !(dt > 0)) return;
        const s = this.sangramento();
        if (s > 0) this.estabilidade -= s * C.DRENO * dt;
        else this.estabilidade = Math.min(100, this.estabilidade + C.RECUPERA * dt);
        this.minimo = Math.min(this.minimo, this.estabilidade);
        if (this.estabilidade <= 0) {
          this.estabilidade = 0; this.minimo = 0; this.falhou = true;
          this.motivo = 'A estabilidade do paciente chegou a zero: o sangramento não foi controlado a tempo.';
        }
      },
    };
    return p;
  }
  // penalidade pela pior estabilidade da cirurgia
  function penalidadeEstabilidade(minimo) {
    const perdido = Math.max(0, 100 - minimo);
    return perdido >= 1 ? perda('Estabilidade do paciente caiu para ' + Math.round(minimo) + '%', perdido * C.PEN_ESTABILIDADE) : null;
  }
  const penalidadeContaminacao = (n) => (n > 0
    ? perda('Contaminação: tocou fora do campo estéril (' + n + '×)', Math.min(n, C.MAX_CONTAMINACAO) * C.PEN_CONTAMINACAO) : null);

  /* ================================================================ cavalo (agitação) */
  function criarCavalo(opcoes) {
    const o = Object.assign({ sensibilidade: 1 }, opcoes);
    return {
      agitacao: 0, episodios: 0, pausa: 0, sensibilidade: o.sensibilidade, motivos: [],
      get agitado() { return this.agitacao >= C.AGITA_ALERTA; },
      get parado() { return this.pausa > 0; },
      // soma agitação; devolve true quando começa um episódio novo (cruzou o limite de alerta)
      agitar(qtd, motivo) {
        const antes = this.agitacao;
        this.agitacao = clamp(this.agitacao + qtd * this.sensibilidade, 0, 100);
        let novo = false;
        if (antes < C.AGITA_ALERTA && this.agitacao >= C.AGITA_ALERTA) {
          this.episodios++; novo = true;
          if (motivo) this.motivos.push(motivo);
        }
        if (this.agitacao >= 100 && !this.pausa) this.pausa = C.AGITA_PAUSA;
        return novo;
      },
      tick(dt) {
        if (!(dt > 0)) return;
        if (this.pausa > 0) { this.pausa = Math.max(0, this.pausa - dt); if (!this.pausa) this.agitacao = 55; return; }
        this.agitacao = Math.max(0, this.agitacao - C.AGITA_DECAI * dt);
      },
    };
  }
  const penalidadeAgitacao = (n) => (n > 0
    ? perda('Cavalo agitado por pressa ou força excessiva (' + n + '×)', Math.min(n, C.MAX_EPISODIOS) * C.PEN_AGITACAO) : null);

  /* ================================================================ grade de cobertura (tricotomia, antissepsia, tártaro) */
  // retângulo { x, y, w, h } dividido em células; 'pintar' marca as células dentro do pincel
  function criarGrade(ret, cel) {
    const c = cel || 10, cols = Math.ceil(ret.w / c), lins = Math.ceil(ret.h / c);
    const v = new Uint8Array(cols * lins);
    return {
      ret, cel: c, cols, lins, v,
      pintar(x, y, raio) {
        let novas = 0;
        const r = raio || 14;
        const c0 = Math.floor((x - r - ret.x) / c), c1 = Math.floor((x + r - ret.x) / c);
        const l0 = Math.floor((y - r - ret.y) / c), l1 = Math.floor((y + r - ret.y) / c);
        for (let l = Math.max(0, l0); l <= Math.min(lins - 1, l1); l++) {
          for (let k = Math.max(0, c0); k <= Math.min(cols - 1, c1); k++) {
            const cx = ret.x + (k + 0.5) * c, cy = ret.y + (l + 0.5) * c;
            if (Math.hypot(cx - x, cy - y) <= r && !v[l * cols + k]) { v[l * cols + k] = 1; novas++; }
          }
        }
        return novas;
      },
      marcada(x, y) {
        const k = Math.floor((x - ret.x) / c), l = Math.floor((y - ret.y) / c);
        return k >= 0 && l >= 0 && k < cols && l < lins && !!v[l * cols + k];
      },
      cobertura() { let n = 0; for (let i = 0; i < v.length; i++) n += v[i]; return v.length ? n / v.length : 0; },
    };
  }
  const dentro = (ret, x, y) => x >= ret.x && y >= ret.y && x <= ret.x + ret.w && y <= ret.y + ret.h;

  /* ================================================================ etapa 1 · preparação */
  // marcados: { idSinal: true/false } (true = jogador marcou como alterado)
  function avaliarSinais(sinais, marcados) {
    const perdas = [];
    for (const s of sinais) {
      const m = !!(marcados && marcados[s.id]);
      if (m && !s.alterado) perdas.push(perda(s.nome + ' estava dentro da referência (' + s.referencia + ')', 15));
      if (!m && s.alterado) perdas.push(perda(s.nome + ' alterado(a) não identificado(a) (' + s.valor + ')', 20));
    }
    return perdas;
  }
  // tricotomia: cobertura da área marcada e quanto passou para fora (excesso, em fração da área)
  function avaliarTricotomia({ cobertura, excesso }) {
    const perdas = [];
    if (cobertura < 0.98) perdas.push(perda('Tricotomia incompleta (' + Math.round(cobertura * 100) + '% da área)', (0.98 - cobertura) * 200));
    // a borda do tricótomo sempre passa um pouco da linha: só conta excesso acima de 40% da área
    if (excesso > 0.4) perdas.push(perda('Tricotomia muito além da área marcada', Math.min(20, (excesso - 0.4) * 50)));
    return perdas;
  }
  function avaliarAntissepsia({ cobertura, comecouNoCentro }) {
    const perdas = [];
    if (cobertura < 0.98) perdas.push(perda('Antissepsia incompleta (' + Math.round(cobertura * 100) + '% da área)', (0.98 - cobertura) * 200));
    if (!comecouNoCentro) perdas.push(perda('Antissepsia deve começar pelo centro (local da incisão) e ir para a periferia', 15));
    return perdas;
  }

  /* ================================================================ etapa 2 · incisão */
  function distanciaSegmento(px, py, l) {
    const dx = l.x2 - l.x1, dy = l.y2 - l.y1, len2 = dx * dx + dy * dy;
    const t = len2 ? clamp(((px - l.x1) * dx + (py - l.y1) * dy) / len2, 0, 1) : 0;
    return { d: Math.hypot(px - (l.x1 + t * dx), py - (l.y1 + t * dy)), t };
  }
  // classifica um pedaço do traço do bisturi pela velocidade: 'fundo' | 'bom' | 'raso'
  // faixa: { fundo, raso } da dificuldade (sem faixa: os limites de sempre, C.VEL_FUNDO e C.VEL_RASO)
  const profundidade = (vel, faixa) => (vel < (faixa ? faixa.fundo : C.VEL_FUNDO) ? 'fundo' : vel > (faixa ? faixa.raso : C.VEL_RASO) ? 'raso' : 'bom');

  // tracos: [[{ x, y, t (s) }]] · linha: { x1, y1, x2, y2, tolerancia }
  // (os pontos podem trazer v: a velocidade MÉDIA dos últimos ~400 ms, medida durante o corte; sem v, usa a do trecho)
  function analisarIncisao(tracos, linha, faixa) {
    const BINS = 60, bins = new Uint8Array(BINS);
    let total = 0, fora = 0, fundo = 0, raso = 0, somaD = 0, nD = 0;
    for (const tr of tracos || []) {
      for (let i = 1; i < tr.length; i++) {
        const a = tr[i - 1], b = tr[i];
        const len = Math.hypot(b.x - a.x, b.y - a.y), dt = Math.max(1e-3, b.t - a.t);
        const vel = b.v != null ? b.v : len / dt;
        // lâmina parada: sem faixa (as regras de antes), aprofunda e conta como corte fundo; com faixa, não corta nem conta
        if (len < 0.5 && faixa) continue;
        const peso = len < 0.5 ? Math.min(12, dt * 30) : len;
        const m = distanciaSegmento((a.x + b.x) / 2, (a.y + b.y) / 2, linha);
        total += peso;
        const prof = len < 0.5 ? 'fundo' : profundidade(vel, faixa);
        if (m.d > linha.tolerancia) { fora += peso; continue; }
        somaD += m.d * peso; nD += peso;
        if (prof === 'fundo') fundo += peso;
        if (prof === 'raso') { raso += peso; continue; }
        const t0 = distanciaSegmento(a.x, a.y, linha).t, t1 = distanciaSegmento(b.x, b.y, linha).t;
        for (let k = Math.floor(Math.min(t0, t1) * BINS); k <= Math.min(BINS - 1, Math.floor(Math.max(t0, t1) * BINS)); k++) bins[k] = 1;
      }
    }
    let marcadas = 0;
    for (let k = 0; k < BINS; k++) marcadas += bins[k];
    return {
      cobertura: marcadas / BINS,
      fora: total ? fora / total : 0,
      fundo: total ? fundo / total : 0,
      raso: total ? raso / total : 0,
      desvioMedio: nD ? somaD / nD : 0,
      tracos: (tracos || []).filter((t) => t.length > 1).length,
    };
  }
  function avaliarIncisao(a) {
    const perdas = [];
    if (a.fora > 0.02) perdas.push(perda('Corte fora da linha marcada (' + Math.round(a.fora * 100) + '% do traço)', Math.min(60, a.fora * 150)));
    if (a.fundo > 0.05) perdas.push(perda('Corte fundo demais (' + Math.round(a.fundo * 100) + '% do traço)', Math.min(60, a.fundo * 150)));
    if (a.desvioMedio > 3) perdas.push(perda('Precisão: incisão desviou em média ' + a.desvioMedio.toFixed(1).replace('.', ',') + ' px da linha', Math.min(30, (a.desvioMedio - 3) * 5)));
    if (a.tracos > 2) perdas.push(perda('Incisão em ' + a.tracos + ' traços (bordas irregulares)', Math.min(30, (a.tracos - 2) * 10)));
    return perdas;
  }

  // a regra nova do bisturi: { tortos (saídas da linha), fundos (cortes fundos no Difícil) } → perdas
  function avaliarCorte(r) {
    const perdas = [], k = C.CORTE;
    if (r.tortos > 0) perdas.push(perda('Corte torto: saiu da linha ' + r.tortos + (r.tortos === 1 ? ' vez' : ' vezes'), Math.min(k.MAX_TORTO, r.tortos * k.PEN_TORTO)));
    if (r.fundos > 0) perdas.push(perda('Corte fundo demais (' + r.fundos + (r.fundos === 1 ? ' vez' : ' vezes') + ')', Math.min(k.MAX_FUNDO, r.fundos * k.PEN_FUNDO)));
    return perdas;
  }

  /* ================================================================ etapas 3 e 4 (grandes) · sequência de ações */
  // grupos: [[{ id, texto, ferramenta, x, y, r }]] — dentro do grupo a ordem é obrigatória; grupos em qualquer ordem
  function criarSequencia(grupos, nomes) {
    const gs = grupos.map((acoes) => ({ acoes, i: 0 }));
    const nome = (id) => (nomes && nomes[id] ? nomes[id].nome : id);
    const seq = {
      perdas: [], feitas: [],
      get concluida() { return gs.every((g) => g.i >= g.acoes.length); },
      proximas() { return gs.filter((g) => g.i < g.acoes.length).map((g) => g.acoes[g.i]); },
      // → { resultado: 'ok' | 'ferramenta' | 'fora' | 'fim', acao }
      tentar(ferramenta, x, y) {
        if (this.concluida) return { resultado: 'fim' };
        const pendentes = gs.filter((g) => g.i < g.acoes.length);
        let alvo = null, dMin = Infinity;
        for (const g of pendentes) {
          const a = g.acoes[g.i], d = Math.hypot(a.x - x, a.y - y);
          if (d <= a.r && d < dMin) { alvo = g; dMin = d; }
        }
        if (!alvo) {
          this.perdas.push(perda('Clique fora do ponto indicado', C.PEN_FORA));
          return { resultado: 'fora', acao: pendentes[0].acoes[pendentes[0].i] };
        }
        const a = alvo.acoes[alvo.i];
        if (a.ferramenta !== ferramenta) {
          this.perdas.push(perda('Instrumento inadequado: ' + nome(ferramenta) + ' em vez de ' + nome(a.ferramenta) + ' (' + a.texto.toLowerCase() + ')', C.PEN_FERRAMENTA));
          return { resultado: 'ferramenta', acao: a };
        }
        alvo.i++;
        this.feitas.push(a.id);
        return { resultado: 'ok', acao: a };
      },
    };
    return seq;
  }

  /* ================================================================ etapa 4 · fechamento */
  // pontos de sutura distribuídos ao longo da incisão
  function pontosDeSutura(linha, n) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      out.push({ x: linha.x1 + (linha.x2 - linha.x1) * t, y: linha.y1 + (linha.y2 - linha.y1) * t });
    }
    return out;
  }
  // a camada só pode começar se as anteriores (na ordem do caso) já foram fechadas
  function podeCamada(ordem, feitas, id) {
    const i = ordem.indexOf(id);
    return i >= 0 && !feitas.includes(id) && ordem.slice(0, i).every((c) => feitas.includes(c));
  }
  // camadas: [{ id, nome, distancias: [px], interrupcoes }] · foraDeOrdem: tentativas de pular camada
  function avaliarFechamento({ camadas, foraDeOrdem, ferramentaErrada, tipo }) {
    const perdas = [];
    if (foraDeOrdem) perdas.push(perda('Tentou fechar camada fora de ordem (' + foraDeOrdem + '×): a ordem é músculo, subcutâneo e pele', foraDeOrdem * 15));
    if (ferramentaErrada) perdas.push(perda('Instrumento inadequado para suturar (' + ferramentaErrada + '×)', ferramentaErrada * C.PEN_FERRAMENTA));
    for (const c of camadas) {
      const media = c.distancias.length ? soma(c.distancias) / c.distancias.length : C.RAIO_PONTO;
      if (media > 5) perdas.push(perda(c.nome + ': pontos fora da marcação (média ' + media.toFixed(1).replace('.', ',') + ' px)', Math.min(25, (media - 5) * 2.5)));
      if (tipo === 'continua' && c.interrupcoes) perdas.push(perda(c.nome + ': sutura contínua interrompida (' + c.interrupcoes + '×)', Math.min(20, c.interrupcoes * 5)));
    }
    return perdas;
  }

  /* ================================================================ etapa 5 · nós, corte do fio e sangramento */
  function avaliarNos(n, ref) {
    if (n < ref.min) return [perda('Poucos nós (' + n + '): o ponto pode soltar. Indicado: ' + ref.min + ' a ' + ref.max, 40)];
    if (n > ref.max) return [perda('Nós em excesso (' + n + '): mais material estranho no tecido. Indicado: ' + ref.min + ' a ' + ref.max, Math.min(20, (n - ref.max) * 10))];
    return [];
  }
  function avaliarCorteFio(mm, ref) {
    if (mm < ref.min) return [perda('Fio cortado curto demais (' + mm + ' mm): o nó pode desatar', 30)];
    if (mm > ref.max) return [perda('Fio cortado longo demais (' + mm + ' mm): incomoda e o animal pode puxar', 20)];
    return [];
  }
  function avaliarSangramentoFinal(focos) {
    return focos > 0 ? [perda('Sangramento ainda ativo na checagem final (' + focos + ' foco' + (focos > 1 ? 's' : '') + ')', Math.min(30, focos * 15))] : [];
  }

  /* ================================================================ grandes · diagnóstico */
  // marcados: [{ dente, tipo }] · achados: [{ dente, tipo }] (do caso)
  function avaliarDiagnostico(marcados, achados, tipos) {
    const nomeTipo = (t) => (tipos && tipos[t] ? tipos[t].nome : t);
    const perdas = [];
    const resultado = { corretos: [], tipoErrado: [], falsos: [], perdidos: [] };
    for (const a of achados) {
      const m = marcados.find((x) => x.dente === a.dente);
      if (!m) { resultado.perdidos.push(a); perdas.push(perda('Não identificou: ' + nomeTipo(a.tipo) + ' em ' + rotuloDente(a.dente), 25)); }
      else if (m.tipo !== a.tipo) { resultado.tipoErrado.push(a); perdas.push(perda(rotuloDente(a.dente) + ': marcou ' + nomeTipo(m.tipo) + ', mas era ' + nomeTipo(a.tipo), 15)); }
      else resultado.corretos.push(a);
    }
    for (const m of marcados) {
      if (!achados.some((a) => a.dente === m.dente)) { resultado.falsos.push(m); perdas.push(perda('Alteração marcada em ' + rotuloDente(m.dente) + ', que estava normal', 15)); }
    }
    return { perdas, resultado };
  }
  function rotuloDente(id) {
    if (id === 'bochecha-d') return 'bochecha direita';
    if (id === 'bochecha-e') return 'bochecha esquerda';
    return 'dente ' + id;
  }

  /* ================================================================ grandes · limpeza */
  // restante: fração de tártaro que sobrou (0 a 1) · gengiva: toques na gengiva · ferramenta errada
  function avaliarLimpeza({ restante, gengiva, ferramentaErrada }) {
    const perdas = [];
    if (restante > 0.05) perdas.push(perda('Tártaro não removido por completo (' + Math.round(restante * 100) + '% restante)', Math.min(80, restante * 160)));
    if (gengiva) perdas.push(perda('Instrumento atingiu a gengiva (' + gengiva + '×)', Math.min(60, gengiva * 10)));
    if (ferramentaErrada) perdas.push(perda('Instrumento inadequado para a limpeza (' + ferramentaErrada + '×)', ferramentaErrada * C.PEN_FERRAMENTA));
    return perdas;
  }

  /* ================================================================ grandes · limagem (desgaste) */
  // ficha: [{ dente, desgaste }] (só pontas e ganchos) · realizado: { dente: mm }
  const fichaDesgaste = (achados) => achados.filter((a) => a.tipo === 'ponta' || a.tipo === 'gancho').map((a) => ({ dente: a.dente, tipo: a.tipo, desgaste: a.desgaste }));
  function limar(realizado, dente, forte) {
    realizado[dente] = arred1((realizado[dente] || 0) + (forte ? C.PASSO_LIMA_FORTE : C.PASSO_LIMA));
    return realizado[dente];
  }
  function avaliarDesgaste(realizado, ficha, tol) {
    const t = tol == null ? 0.5 : tol;
    const perdas = [], porDente = [];
    const pts = ficha.length ? 250 / ficha.length : 0;
    for (const f of ficha) {
      const r = realizado[f.dente] || 0, dif = arred1(r - f.desgaste);
      porDente.push({ dente: f.dente, indicado: f.desgaste, realizado: r, dif });
      if (dif > t) perdas.push(perda('Desgaste em excesso no ' + f.dente + ' (' + fmtMm(r) + ' de ' + fmtMm(f.desgaste) + '): risco de expor a polpa', Math.min(pts, (dif - t) * 30 + 15)));
      else if (dif < -t) perdas.push(perda('Desgaste insuficiente no ' + f.dente + ' (' + fmtMm(r) + ' de ' + fmtMm(f.desgaste) + ')', Math.min(pts, (-dif - t) * 25 + 10)));
    }
    for (const d of Object.keys(realizado)) {
      if (realizado[d] > 0 && !ficha.some((f) => f.dente === d)) perdas.push(perda('Limou o dente ' + d + ', que não tinha indicação (' + fmtMm(realizado[d]) + ')', Math.min(40, 15 + realizado[d] * 10)));
    }
    return { perdas, porDente };
  }
  // oclusão adequada = nenhum dente da ficha ficou abaixo do desgaste indicado (fora da tolerância)
  const oclusaoAdequada = (realizado, ficha, tol) => ficha.every((f) => (realizado[f.dente] || 0) >= f.desgaste - (tol == null ? 0.5 : tol));
  function avaliarOclusao({ testouDireita, testouEsquerda, registro, adequada }) {
    const perdas = [];
    if (!testouDireita || !testouEsquerda) perdas.push(perda('Teste de excursão lateral incompleto (faltou um dos lados)', 30));
    if (registro !== (adequada ? 'adequada' : 'interferencia')) perdas.push(perda('Oclusão registrada errada no prontuário', 50));
    return perdas;
  }
  // prontuário: o que fica registrado do atendimento (o desgaste vem do que foi feito, ao lado do que a ficha indica)
  function prontuario(caso, { realizado, tratados, registro, diagnostico }) {
    const ficha = fichaDesgaste(caso.achados);
    return {
      paciente: caso.nome,
      achados: caso.achados.map((a) => ({ dente: a.dente, tipo: a.tipo })),
      identificados: diagnostico ? diagnostico.corretos.length : 0,
      desgaste: ficha.map((f) => ({ dente: f.dente, tipo: f.tipo, indicado: f.desgaste, realizado: realizado[f.dente] || 0 })),
      extras: Object.keys(realizado).filter((d) => !ficha.some((f) => f.dente === d)).map((d) => ({ dente: d, realizado: realizado[d] })),
      tratamentos: tratados || [],
      oclusao: registro || null,
    };
  }

  /* ================================================================ conferência dos dados do professor */
  // devolve a lista de problemas (vazia = dados válidos); usada nos testes e avisada no console
  function validarCasos(V) {
    const erros = [];
    if (!V || !V.PEQUENOS || !V.GRANDES) return ['DL.VetCasos incompleto'];
    const inst = V.INSTRUMENTOS || {};
    for (const [id, p] of Object.entries(V.PEQUENOS.pacientes || {})) {
      if (!p.sinais || !p.sinais.length) erros.push(id + ': sem sinais vitais');
      for (const a of (p.reparo && p.reparo.acoes) || []) if (!inst[a.ferramenta]) erros.push(id + ': instrumento desconhecido ' + a.ferramenta);
    }
    for (const [id, c] of Object.entries(V.GRANDES.cavalos || {})) {
      for (const a of c.achados || []) {
        if (!V.GRANDES.tipos[a.tipo]) erros.push(id + ': tipo de achado desconhecido ' + a.tipo);
        if ((a.tipo === 'ponta' || a.tipo === 'gancho') && !(a.desgaste > 0 && Math.abs(a.desgaste * 2 - Math.round(a.desgaste * 2)) < 1e-9)) erros.push(id + ': desgaste do ' + a.dente + ' precisa ser múltiplo de 0,5 mm');
        for (const t of a.tratamento || []) if (!inst[t]) erros.push(id + ': item de tratamento desconhecido ' + t);
        if ((a.tipo === 'ferida' || a.tipo === 'carie') && !(a.tratamento && a.tratamento.length)) erros.push(id + ': ' + a.dente + ' sem tratamento');
      }
    }
    return erros;
  }

  DL.VetLogica = {
    C, perda, pontuarEtapa, etapaCorreta, bonusTempoBase, pontuacaoFinal,
    compararRanking, ordenarRanking, rankingGeral, comPosicao,
    criarProcedimento, criarCronometro, criarPaciente, criarCavalo, FERRAMENTA_FOCO,
    penalidadeEstabilidade, penalidadeContaminacao, penalidadeAgitacao,
    criarGrade, dentro, avaliarSinais, avaliarTricotomia, avaliarAntissepsia,
    distanciaSegmento, profundidade, analisarIncisao, avaliarIncisao, avaliarCorte,
    criarSequencia, pontosDeSutura, podeCamada, avaliarFechamento,
    avaliarNos, avaliarCorteFio, avaliarSangramentoFinal,
    avaliarDiagnostico, rotuloDente, avaliarLimpeza, fichaDesgaste, limar, avaliarDesgaste, oclusaoAdequada, avaliarOclusao, prontuario,
    validarCasos, fmtMm,
  };
})();
