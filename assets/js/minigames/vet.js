/* Trivento Experience — minigame de MEDICINA VETERINÁRIA "Clínica Veterinária" · JANELA E TELAS COMUNS.

   Telas: início (escolha do modo) → instruções do modo → procedimento (5 etapas, cronômetro) → resultado + ranking.
   Ranking: por modo (Pequenos / Grandes) e geral da Veterinária (soma dos dois recordes).
   Os modos ficam em vet-pequenos.js e vet-grandes.js (DL.VetModos); regras e pontuação em vet-logica.js;
   casos e textos clínicos em vet-casos.js (arquivo para o professor revisar).

   Pontos, recorde e ranking: desafios.js (DL.Desafios / DL.Ranking). Com o Supabase configurado e o jogador
   logado (login do menu), as partidas vão para minigame_partidas / ranking_minigames; sem Supabase, tudo fica
   no localStorage deste aparelho (o próprio desafios.js decide: não há nada a trocar aqui).
   Aberto pela mesa cirúrgica da Sala 5 (faculdade-salas.js → DL.Minigame.abrir('vet_pequenos')). */
(function () {
  'use strict';
  const DL = window.DL, V = DL.VetLogica, CASOS = DL.VetCasos;
  const ID_PEQ = 'vet_pequenos';
  const ID_GRA = 'vet_grandes';
  const TITULO = 'Clínica Veterinária';
  const W = 800, H = 500;
  const MODOS = { pequenos: { id: ID_PEQ, casos: CASOS.PEQUENOS, icone: '🐕' }, grandes: { id: ID_GRA, casos: CASOS.GRANDES, icone: '🐎' } };

  let painel, conteudo, game = null, tela = 'fechado';
  let modo = null, sessao = null, raf = 0, ultimo = 0, partida = null, resultadoAtual = null, abaRanking = 'pequenos';
  let canvas = null, ctx = null, ferramenta = null, ferramentasAtuais = [], alerta = { texto: '', ate: 0, tipo: '' };

  DL.VetModos = DL.VetModos || {};
  const registro = { titulo: TITULO, curso: 'medvet', abrir: (jogo) => abrir(jogo), aberto: () => tela !== 'fechado' };
  DL.Minigames = DL.Minigames || {};
  DL.Minigames[ID_PEQ] = registro;
  DL.Minigames[ID_GRA] = registro;

  /* ================================================================ utilidades */
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const som = (nome) => { try { if (DL.sfx && DL.sfx[nome]) DL.sfx[nome](); } catch (e) { /* sem som */ } };
  const fmtRelogio = (s) => { const t = Math.max(0, Math.floor(s)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  const fmtS = (t) => (Math.round(t * 10) / 10).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' s';
  // celular: tela pequena. Tablet e computador jogam normalmente.
  const celular = () => Math.min(window.innerWidth, window.innerHeight) < 500 || window.innerWidth < 640;

  /* ================================================================ janela */
  const HTML = `
  <div id="vetPanel" class="panel vet mgp" role="dialog" aria-modal="true" aria-labelledby="vetTitulo">
    <section class="vet__box mgp-box" id="vetBox">
      <header class="vet__head">
        <button id="vetVoltar" class="vet__voltar" type="button">← Voltar</button>
        <div class="vet__titulo"><span class="vet__marca">Desafio · Medicina Veterinária</span><h2 id="vetTitulo">${TITULO}</h2></div>
        <ol class="vet__etapas" id="vetEtapas" aria-label="Etapas"></ol>
        <button id="vetFechar" class="vet__fechar" type="button" aria-label="Fechar">Fechar <kbd>Esc</kbd></button>
      </header>
      <div id="vetConfirma" class="vet__confirma" hidden>
        <span>Abandonar o procedimento? O progresso desta partida será perdido.</span>
        <button type="button" class="vet__btn vet__btn--mini" id="vetConfirmaSim">Sim, sair</button>
        <button type="button" class="vet__btn vet__btn--mini vet__btn--ghost" id="vetConfirmaNao">Continuar</button>
      </div>
      <div id="vetConteudo" class="vet__conteudo"></div>
    </section>
  </div>`;

  function montar() {
    if (painel) return;
    document.body.insertAdjacentHTML('beforeend', HTML);
    painel = $('vetPanel'); conteudo = $('vetConteudo');
    $('vetFechar').onclick = () => pedirSaida(fechar);
    $('vetVoltar').onclick = voltar;
    $('vetConfirmaNao').onclick = () => { $('vetConfirma').hidden = true; };
  }
  function mostrar(html, titulo) {
    conteudo.innerHTML = html;
    conteudo.scrollTop = 0;
    $('vetTitulo').textContent = titulo || TITULO;
    $('vetConfirma').hidden = true;
    $('vetBox').classList.toggle('is-jogo', tela === 'jogo');
    if (tela !== 'jogo') etapas(null);
    const p = conteudo.querySelector('[data-primario]');
    if (p) p.focus({ preventScroll: true });
  }
  function etapas(proc) {
    const ol = $('vetEtapas');
    if (!proc) { ol.innerHTML = ''; ol.hidden = true; return; }
    ol.hidden = false;
    ol.innerHTML = proc.etapas.map((e, i) => {
      const st = proc.estado(e.id);
      return `<li class="is-${st}" title="${esc(e.nome)}${st === 'bloqueada' ? ' (bloqueada: termine a etapa anterior)' : ''}">${st === 'bloqueada' ? '🔒 ' : ''}${i + 1} · ${esc(e.nome)}</li>`;
    }).join('');
  }

  function abrir(jogo) {
    montar();
    game = jogo || DL.game || null;
    if (game) { game.locked = true; if (game.keys) game.keys.clear(); }
    painel.classList.add('is-open');
    telaInicio();
    // a tela de início no padrão dos minigames (mg-padrao.js); por baixo já fica a escolha do atendimento
    DL.MgPadrao.intro($('vetBox'), {
      antes: conteudo, arte: 'vet',
      titulo: 'Você é o veterinário de plantão.',
      texto: 'Os pacientes do Hospital Veterinário precisam de você no centro cirúrgico. Siga cada etapa do procedimento com cuidado e no tempo certo.',
      fases: [
        ['Fase 1 · Escolha o atendimento', 'Pequenos animais (cirurgia em cão ou gato) ou grandes animais (dentes de um cavalo).'],
        ['Fase 2 · Procedimento', 'Faça as 5 etapas do procedimento na ordem, antes de o tempo acabar. Cada etapa libera a próxima.'],
      ],
      dica: 'Não precisa saber veterinária: cada etapa explica o que fazer e avisa quando algo sai errado.',
      botao: 'Escolher o atendimento',
      comecar: () => { const p = conteudo.querySelector('[data-primario]'); if (p) p.focus({ preventScroll: true }); },
    });
  }
  function pararSessao() {
    cancelAnimationFrame(raf);
    if (sessao && modo && modo.sair) { try { modo.sair(); } catch (e) { console.warn('[Trivento] vet sair', e); } }
    sessao = null; canvas = null; ctx = null;
  }
  function fechar() {
    if (!painel || tela === 'fechado') return;
    pararSessao();
    tela = 'fechado';
    DL.MgPadrao.fecharIntro($('vetBox'));
    painel.classList.remove('is-open');
    $('vetBox').classList.remove('is-jogo');
    if (game) game.locked = false;
  }
  // durante o procedimento, sair pede confirmação (dentro da janela, sem diálogo do navegador)
  function pedirSaida(acao) {
    if (tela !== 'jogo' || !sessao || sessao.terminou) { acao(); return; }
    $('vetConfirma').hidden = false;
    $('vetConfirmaSim').onclick = () => { $('vetConfirma').hidden = true; acao(); };
    $('vetConfirmaSim').focus();
  }
  function voltar() {
    if (tela === 'inicio' || tela === 'celular') { fechar(); return; }
    pedirSaida(() => { pararSessao(); telaInicio(); });
  }

  /* ================================================================ início: escolha do modo */
  function telaInicio() {
    pararSessao();
    if (celular()) { telaCelular(); return; }
    tela = 'inicio';
    const cartao = (chave) => {
      const m = MODOS[chave], c = m.casos;
      const rec = DL.Desafios && DL.Desafios.recordeJogo ? DL.Desafios.recordeJogo(m.id) : null;
      return `<button type="button" class="vet__cartao" data-modo="${chave}" ${chave === 'pequenos' ? 'data-primario' : ''}>
        <span class="vet__cartao-arte" aria-hidden="true"><canvas width="360" height="200" data-capa="${chave}"></canvas></span>
        <span class="vet__cartao-texto">
          <b>${esc(c.titulo)}</b>
          <small>${esc(c.subtitulo)} · ${chave === 'pequenos' ? 'cão ou gato' : 'cavalo'}</small>
          <span>${esc(c.descricao)}</span>
          <span class="vet__cartao-meta"><span>⏱ até ${fmtRelogio(c.tempoMax)}</span><span>5 etapas</span>${rec ? `<span>Seu recorde: ${rec.pontos}</span>` : ''}</span>
        </span>
      </button>`;
    };
    mostrar(`
      <div class="vet__inicio">
        <p class="vet__lead">Você está no centro cirúrgico do Hospital Veterinário. Escolha o atendimento:</p>
        <div class="vet__cartoes">${cartao('pequenos')}${cartao('grandes')}</div>
        <div class="vet__acoes vet__acoes--centro">
          <button type="button" class="vet__btn vet__btn--ghost" id="vetVerRanking">🏆 Ver ranking</button>
        </div>
        <p class="vet__obs">Conteúdo educativo e simplificado para o jogo. Revisado pelo curso de Medicina Veterinária.</p>
      </div>`);
    conteudo.querySelectorAll('[data-modo]').forEach((b) => { b.onclick = () => telaInstrucoes(b.dataset.modo); });
    conteudo.querySelectorAll('[data-capa]').forEach((cv) => desenharCapa(cv, cv.dataset.capa));
    $('vetVerRanking').onclick = () => telaRanking();
  }

  function telaCelular() {
    tela = 'celular';
    mostrar(`
      <div class="vet__celular">
        <div class="vet__celular-icone" aria-hidden="true">💻</div>
        <h3>Use um computador ou tablet</h3>
        <p>A Clínica Veterinária precisa de uma tela maior para os instrumentos e o campo cirúrgico. Abra o jogo num computador ou tablet para jogar.</p>
        <button type="button" class="vet__btn" id="vetCelularSair" data-primario>Voltar à sala</button>
      </div>`);
    $('vetCelularSair').onclick = fechar;
  }

  /* ================================================================ instruções do modo */
  function telaInstrucoes(chave) {
    pararSessao();
    tela = 'instrucoes';
    modo = DL.VetModos[chave];
    const c = MODOS[chave].casos;
    mostrar(`
      <div class="vet__instrucoes">
        <div class="vet__instrucoes-arte" aria-hidden="true"><canvas width="360" height="200" data-capa="${chave}"></canvas></div>
        <div>
          <span class="vet__selo">${esc(c.subtitulo)}</span>
          <h3>${esc(c.titulo)}: como jogar</h3>
          <ol class="vet__passos">${V.C[chave === 'pequenos' ? 'PEQUENOS' : 'GRANDES'].map((e) => `<li><b>${esc(e.nome)}</b></li>`).join('')}</ol>
          <ul class="vet__regras">${c.instrucoes.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
          <p class="vet__dica">⏱ Tempo máximo: <b>${fmtRelogio(c.tempoMax)}</b>. O cronômetro começa ao clicar em Começar.</p>
          <div class="vet__acoes">
            <button type="button" class="vet__btn vet__btn--ghost" id="vetTrocar">Trocar de modo</button>
            <button type="button" class="vet__btn" id="vetComecar" data-primario>Começar <kbd>Enter</kbd></button>
          </div>
        </div>
      </div>`, c.titulo);
    conteudo.querySelectorAll('[data-capa]').forEach((cv) => desenharCapa(cv, cv.dataset.capa));
    $('vetTrocar').onclick = telaInicio;
    $('vetComecar').onclick = () => comecar(chave);
  }

  /* ================================================================ procedimento */
  function comecar(chave) {
    pararSessao();
    if (celular()) { telaCelular(); return; }
    tela = 'jogo';
    modo = DL.VetModos[chave];
    const m = MODOS[chave], c = m.casos;
    mostrar(`
      <div class="vet__jogo">
        <div class="vet__hud">
          <div class="vet__hud-item"><span>Tempo <small>(máx. ${fmtRelogio(c.tempoMax)})</small></span><b id="vetTempo">0:00</b></div>
          <div class="vet__hud-item vet__hud-barra"><span id="vetMedidorNome">—</span><div class="vet__barra"><i id="vetMedidor"></i></div><b id="vetMedidorValor">—</b></div>
          <div class="vet__hud-item"><span id="vetExtraNome">—</span><b id="vetExtra">—</b></div>
          <div class="vet__hud-item"><span>Pontos das etapas</span><b id="vetPontos">0</b></div>
        </div>
        <div class="vet__area">
          <div class="vet__palco" id="vetPalco">
            <canvas id="vetCanvas" width="${W * 2}" height="${H * 2}" tabindex="0" aria-label="Campo do procedimento"></canvas>
            <div class="vet__alerta" id="vetAlerta" role="status" aria-live="polite"></div>
            <div class="vet__fim-palco" id="vetFimPalco" hidden></div>
          </div>
          <aside class="vet__lado" id="vetLado"></aside>
        </div>
        <div class="vet__ferramentas" id="vetFerramentas" role="toolbar" aria-label="Instrumentos"></div>
      </div>`, c.titulo);
    canvas = $('vetCanvas'); ctx = canvas.getContext('2d');
    ligarPonteiro(canvas);
    ferramenta = null; ferramentasAtuais = [];
    const cron = V.criarCronometro(c.tempoMax);
    partida = DL.Desafios ? DL.Desafios.iniciarMinigame(m.id) : Promise.resolve(null);
    sessao = { chave, cron, terminou: false, id: m.id };
    modo.iniciar(api, sessao);
    cron.iniciar();
    ultimo = performance.now();
    raf = requestAnimationFrame(quadro);
  }

  function quadro(agora) {
    if (!sessao) return;
    const dt = Math.min(0.05, (agora - ultimo) / 1000);
    ultimo = agora;
    if (!sessao.terminou) {
      sessao.cron.tick(dt);
      if (sessao.cron.esgotado) modo.tempoEsgotado();
    }
    if (!sessao) return;   // o modo pode ter encerrado a sessão
    modo.quadro(dt, agora / 1000);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    modo.desenhar(ctx, agora / 1000);
    desenharAlerta(agora);
    atualizarHud();
    raf = requestAnimationFrame(quadro);
  }
  function atualizarHud() {
    const t = $('vetTempo');
    if (!t) return;
    t.textContent = fmtRelogio(sessao.cron.tempo);
    t.classList.toggle('is-urgente', sessao.cron.restante <= 30);
    const h = modo.hud();
    $('vetMedidorNome').textContent = h.medidor.nome;
    const barra = $('vetMedidor');
    barra.style.width = Math.max(0, Math.min(100, h.medidor.valor)) + '%';
    barra.dataset.nivel = h.medidor.nivel || 'ok';
    $('vetMedidorValor').textContent = Math.round(h.medidor.valor) + '%';
    $('vetExtraNome').textContent = h.extra.nome;
    const ex = $('vetExtra');
    ex.textContent = h.extra.valor;
    ex.dataset.nivel = h.extra.nivel || 'ok';
    $('vetPontos').textContent = h.pontos;
  }

  // ponteiro → coordenadas do campo (800 × 500)
  function ligarPonteiro(cv) {
    let preso = false;
    const pos = (ev, r) => {
      r = r || cv.getBoundingClientRect();
      const t = ev.timeStamp > 0 ? ev.timeStamp : performance.now();
      return { x: ((ev.clientX - r.left) / r.width) * W, y: ((ev.clientY - r.top) / r.height) * H, t: t / 1000 };
    };
    cv.addEventListener('pointerdown', (ev) => {
      if (!sessao || sessao.terminou) return;
      preso = true;
      try { cv.setPointerCapture(ev.pointerId); } catch (e) { /* sem captura */ }
      modo.ponteiro('down', pos(ev));
      ev.preventDefault();
    });
    // o navegador junta vários movimentos num evento por quadro: os juntados (coalesced) mantêm o traço fiel
    // (importante no vaivém da grosa e no ritmo do bisturi)
    cv.addEventListener('pointermove', (ev) => {
      if (!sessao || sessao.terminou) return;
      if (!preso) { modo.ponteiro('hover', pos(ev)); return; }
      const r = cv.getBoundingClientRect();
      const lista = ev.getCoalescedEvents ? ev.getCoalescedEvents() : [];
      for (const e of lista.length ? lista : [ev]) { if (!sessao || sessao.terminou) return; modo.ponteiro('move', pos(e, r)); }
    });
    const soltar = (ev) => { if (!preso) return; preso = false; if (sessao && !sessao.terminou) modo.ponteiro('up', pos(ev)); };
    cv.addEventListener('pointerup', soltar);
    cv.addEventListener('pointercancel', soltar);
    cv.addEventListener('pointerleave', () => { if (!preso && sessao && !sessao.terminou) modo.ponteiro('leave', null); });
  }

  /* ---------------- api entregue aos modos ---------------- */
  const api = {
    W, H, esc, som, fmtS, fmtRelogio, CASOS, V,
    get ferramenta() { return ferramenta; },
    get tempo() { return sessao ? sessao.cron.tempo : 0; },
    // barra de instrumentos: ids de CASOS.INSTRUMENTOS (teclas 1–9)
    ferramentas(ids, selecionada) {
      ferramentasAtuais = ids || [];
      if (!ferramentasAtuais.includes(ferramenta)) ferramenta = selecionada || null;
      const barra = $('vetFerramentas');
      if (!barra) return;
      barra.innerHTML = ferramentasAtuais.length ? ferramentasAtuais.map((id, i) => {
        const f = CASOS.INSTRUMENTOS[id];
        return `<button type="button" class="vet__ferramenta${id === ferramenta ? ' is-on' : ''}" data-f="${id}" title="${esc(f.dica)}" aria-pressed="${id === ferramenta}">
          <span class="vet__ferramenta-icone" aria-hidden="true">${f.icone}</span><span>${esc(f.nome)}</span>${i < 10 ? `<kbd>${(i + 1) % 10}</kbd>` : ''}</button>`;
      }).join('') : '<p class="vet__obs">Sem instrumentos nesta tarefa.</p>';
      barra.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => api.escolher(b.dataset.f); });
    },
    escolher(id) {
      if (!ferramentasAtuais.includes(id)) return;
      ferramenta = id;
      som('blip');
      const barra = $('vetFerramentas');
      if (barra) barra.querySelectorAll('[data-f]').forEach((b) => { const on = b.dataset.f === id; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
      if (modo.ferramentaEscolhida) modo.ferramentaEscolhida(id);
    },
    lado(html) {
      const l = $('vetLado');
      if (!l) return null;
      l.innerHTML = html;
      return l;
    },
    $: (id) => $(id),
    aviso(texto, tipo, segundos) { alerta = { texto, tipo: tipo || 'info', ate: performance.now() + (segundos || 2.4) * 1000 }; },
    etapas(proc) { etapas(proc); },
    // fim do procedimento: para o cronômetro e mostra o resultado
    fim(final, extra) {
      if (!sessao || sessao.terminou) return;
      sessao.terminou = true;
      sessao.cron.parar();
      som(final.falhou ? 'blip' : 'chord');
      const aviso = $('vetFimPalco');
      if (aviso) {
        aviso.innerHTML = final.falhou ? `<b>Procedimento interrompido</b><span>${esc(final.motivo)}</span>` : '<b>Procedimento concluído! ✓</b>';
        aviso.hidden = false;
        aviso.dataset.tipo = final.falhou ? 'falha' : 'ok';
      }
      const fer = $('vetFerramentas');
      if (fer) fer.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      const s = sessao;
      setTimeout(() => { if (sessao === s) telaResultado(final, extra); }, final.falhou ? 2600 : 1400);
    },
  };

  function desenharAlerta(agora) {
    const el = $('vetAlerta');
    if (!el) return;
    const on = alerta.texto && agora < alerta.ate;
    if (el.textContent !== (on ? alerta.texto : '')) el.textContent = on ? alerta.texto : '';
    el.classList.toggle('is-on', !!on);
    el.dataset.tipo = alerta.tipo;
  }

  /* ================================================================ resultado */
  async function telaResultado(final, extra) {
    const chave = sessao ? sessao.chave : 'pequenos';
    const m = MODOS[chave];
    pararSessao();
    tela = 'resultado';
    resultadoAtual = { chave, final };
    const secaoEtapa = (e) => `
      <section class="vet__parte${e.concluida ? '' : ' is-pendente'}">
        <h4>${esc(e.nome)} <b>${e.pontos} / ${e.max}</b></h4>
        <ul>${!e.concluida ? '<li class="is-pen"><span>Etapa não realizada</span><b>0</b></li>'
          : e.perdas.length ? e.perdas.map((p) => `<li class="is-pen"><span>${esc(p.texto)}</span><b>−${p.pontos}</b></li>`).join('')
            : '<li class="is-ok"><span>Sem erros nesta etapa</span><b>✓</b></li>'}</ul>
      </section>`;
    mostrar(`
      <div class="vet__fim">
        <div class="vet__fim-esq">
          ${final.falhou ? `<div class="vet__falha"><b>Procedimento interrompido</b><span>${esc(final.motivo)}</span></div>` : ''}
          <div class="vet__total"><span>Pontuação final</span><b>${final.total}</b><small>de ${V.C.BRUTO_MAX}</small></div>
          <p class="vet__conta">Etapas <b>${final.somaEtapas}</b> + bônus de tempo <b>${final.bonus}</b> − penalidades <b>${final.penalidade}</b> · tempo <b>${fmtS(final.tempo)}</b></p>
          ${final.etapas.map(secaoEtapa).join('')}
          <section class="vet__parte">
            <h4>Bônus de tempo <b>${final.bonus} / ${V.C.BONUS_MAX}</b></h4>
            <p>${final.falhou ? 'Sem bônus: o procedimento não foi concluído.'
              : `Concluído em ${fmtS(final.tempo)}: bônus de ${final.bonusBase} pelo tempo × ${final.corretas} de ${final.etapas.length} etapas corretas.`}</p>
          </section>
          <section class="vet__parte">
            <h4>Penalidades <b>−${final.penalidade}</b></h4>
            <ul>${final.penalidades.length ? final.penalidades.map((p) => `<li class="is-pen"><span>${esc(p.texto)}</span><b>−${p.pontos}</b></li>`).join('')
              : '<li class="is-ok"><span>Nenhuma penalidade</span><b>✓</b></li>'}</ul>
          </section>
          ${extra || ''}
        </div>
        <div class="vet__fim-dir">
          <section class="vet__ranking">
            <h4>🏆 Ranking · ${esc(m.casos.titulo)}</h4>
            <p class="vet__salvo" id="vetSalvo">${final.valeRanking ? 'Salvando sua pontuação…' : 'Procedimento interrompido: esta partida não entra no ranking.'}</p>
            <div id="vetRankingTabela" class="vet__tabela"><p class="vet__obs">Carregando…</p></div>
          </section>
          <div class="vet__acoes vet__acoes--coluna">
            <button type="button" class="vet__btn" id="vetDeNovo" data-primario>Jogar de novo <kbd>Enter</kbd></button>
            <button type="button" class="vet__btn vet__btn--ghost" id="vetOutroModo">Trocar de modo</button>
            <button type="button" class="vet__btn vet__btn--ghost" id="vetRankingCompleto">Ranking completo</button>
          </div>
        </div>
      </div>`, 'Resultado · ' + m.casos.titulo);
    $('vetDeNovo').onclick = () => telaInstrucoes(chave);
    $('vetOutroModo').onclick = telaInicio;
    $('vetRankingCompleto').onclick = () => telaRanking(chave);

    if (final.valeRanking) {
      let res = { motivo: 'falha' };
      if (DL.Desafios) {
        try { res = await DL.Desafios.registrarMinigame(m.id, final.total, partida, final.tempo); }
        catch (e) { console.warn('[Trivento] registrar ' + m.id, e); }
      }
      if (tela !== 'resultado' || resultadoAtual.final !== final) return;
      const salvo = $('vetSalvo');
      if (res.motivo === 'recorde') {
        salvo.textContent = `Novo recorde! +${res.ganho} pontos no ranking geral do jogo (tecla R).`;
        if (game && game.toast) game.toast('+' + res.ganho + ' pts · Medicina Veterinária', 'ok');
      } else if (res.motivo === 'sem-recorde') {
        const rj = res.recordeJogo;
        salvo.textContent = res.melhorouJogo ? 'Novo recorde no ranking deste modo!'
          : rj ? `Seu recorde continua ${rj.pontos} pontos${rj.tempo != null ? ' em ' + fmtS(rj.tempo) : ''}. Tente de novo!` : 'Pontuação registrada.';
      } else if (res.motivo === 'sem-perfil') salvo.textContent = 'Sem cadastro, a pontuação não entra no ranking. Abra o ranking (tecla R) e toque em “Cadastrar agora”.';
      else salvo.textContent = 'Sem conexão com o servidor: a pontuação não foi registrada.';
      salvo.dataset.tipo = res.motivo;
    } else $('vetSalvo').dataset.tipo = 'falha';
    tabelaRanking($('vetRankingTabela'), chave, 10);
  }

  /* ================================================================ ranking */
  async function linhasRanking(chave) {
    if (!DL.Ranking || !DL.Ranking.listarMinigame) return [];
    if (chave === 'geral') {
      const [p, g] = await Promise.all([DL.Ranking.listarMinigame(ID_PEQ), DL.Ranking.listarMinigame(ID_GRA)]);
      return V.rankingGeral(p, g);
    }
    return V.ordenarRanking(await DL.Ranking.listarMinigame(MODOS[chave].id));
  }
  async function tabelaRanking(caixa, chave, limite) {
    if (!caixa) return;
    let linhas;
    try { linhas = await linhasRanking(chave); }
    catch (e) { console.warn('[Trivento] ranking vet', e); caixa.innerHTML = '<p class="vet__obs">Não foi possível carregar o ranking.</p>'; return; }
    if (!caixa.isConnected) return;
    if (!linhas.length) { caixa.innerHTML = '<p class="vet__obs">Ninguém no ranking ainda. Seja o primeiro!</p>'; return; }
    const eu = DL.Perfil && DL.Perfil.atual() ? DL.Perfil.atual().id : null;
    const comPos = V.comPosicao(linhas);
    let visiveis = comPos.slice(0, limite);
    const minha = comPos.find((l) => l.id === eu);
    if (minha && minha.pos > limite && !visiveis.includes(minha)) visiveis = visiveis.concat([{ reticencias: true }, minha]);
    const geral = chave === 'geral', cols = geral ? 6 : 4;
    caixa.innerHTML = `<table>
      <thead><tr><th>#</th><th>Jogador</th>${geral ? '<th>Peq.</th><th>Gr.</th>' : ''}<th>Pontos</th><th>Tempo</th></tr></thead>
      <tbody>${visiveis.map((l) => l.reticencias ? `<tr class="is-gap"><td colspan="${cols}">…</td></tr>`
        : `<tr class="${l.id === eu ? 'is-eu' : ''}"><td>${l.pos}º</td><td>${esc(l.apelido)}${l.id === eu ? ' <small>(você)</small>' : ''}</td>${geral ? `<td>${l.pequenos || '—'}</td><td>${l.grandes || '—'}</td>` : ''}<td>${l.pontos}</td><td>${l.tempo == null ? '—' : fmtS(l.tempo)}</td></tr>`).join('')}</tbody>
    </table>${DL.Ranking.modo && DL.Ranking.modo() === 'local' ? '<p class="vet__obs">Modo demonstração: ranking deste aparelho.</p>' : ''}`;
  }
  function telaRanking(chave) {
    pararSessao();
    tela = 'ranking';
    abaRanking = chave || abaRanking;
    const abas = [['pequenos', '🐕 Pequenos Animais'], ['grandes', '🐎 Grandes Animais'], ['geral', '🏆 Geral da Veterinária']];
    mostrar(`
      <div class="vet__rank">
        <div class="vet__abas" role="tablist">${abas.map(([id, nome]) => `<button type="button" role="tab" class="vet__aba" data-aba="${id}" aria-selected="${id === abaRanking}">${nome}</button>`).join('')}</div>
        <p class="vet__obs" id="vetRankDesc"></p>
        <div id="vetRankTabela" class="vet__tabela vet__tabela--grande"><p class="vet__obs">Carregando…</p></div>
        <div class="vet__acoes">
          <button type="button" class="vet__btn" id="vetRankVoltar" data-primario>Escolher modo</button>
        </div>
      </div>`, 'Ranking · ' + TITULO);
    const desc = {
      pequenos: 'Melhor partida de cada jogador na cirurgia de pequenos animais. Empate: menor tempo.',
      grandes: 'Melhor partida de cada jogador na odontologia equina. Empate: menor tempo.',
      geral: 'Recorde em Pequenos + recorde em Grandes. Empate: menor soma dos tempos.',
    };
    const trocar = (id) => {
      abaRanking = id;
      conteudo.querySelectorAll('[data-aba]').forEach((b) => b.setAttribute('aria-selected', b.dataset.aba === id));
      $('vetRankDesc').textContent = desc[id];
      $('vetRankTabela').innerHTML = '<p class="vet__obs">Carregando…</p>';
      tabelaRanking($('vetRankTabela'), id, 20);
    };
    conteudo.querySelectorAll('[data-aba]').forEach((b) => { b.onclick = () => trocar(b.dataset.aba); });
    $('vetRankVoltar').onclick = telaInicio;
    trocar(abaRanking);
  }

  /* ================================================================ capas dos cartões */
  function desenharCapa(cv, chave) {
    const g = cv.getContext('2d'), w = cv.width, h = cv.height;
    const fundo = g.createLinearGradient(0, 0, 0, h);
    fundo.addColorStop(0, chave === 'pequenos' ? '#0b6447' : '#5b8a4a');
    fundo.addColorStop(1, chave === 'pequenos' ? '#044C34' : '#3d6a35');
    g.fillStyle = fundo; g.fillRect(0, 0, w, h);
    if (chave === 'pequenos') {
      // mesa cirúrgica com o foco de luz e o campo verde
      g.fillStyle = 'rgba(255,255,240,0.18)';
      g.beginPath(); g.ellipse(w / 2, h / 2 + 10, 150, 70, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#8fa3ad'; g.fillRect(70, 120, 220, 16);
      g.fillStyle = '#2f8f6f'; g.fillRect(80, 92, 200, 30);
      g.fillStyle = '#f0c9b0'; g.fillRect(160, 98, 50, 18);
      g.strokeStyle = '#ED721B'; g.setLineDash([4, 3]); g.lineWidth = 2;
      g.beginPath(); g.moveTo(170, 107); g.lineTo(200, 107); g.stroke(); g.setLineDash([]);
      g.font = '54px serif'; g.textAlign = 'center'; g.fillText('🐕', 70, 80); g.fillText('🐈', 300, 80);
      // luz cirúrgica
      g.fillStyle = '#dfe7ea'; g.beginPath(); g.ellipse(w / 2, 26, 46, 14, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fffbe0'; g.beginPath(); g.ellipse(w / 2, 30, 30, 7, 0, 0, Math.PI * 2); g.fill();
    } else {
      g.fillStyle = '#7aa556'; g.fillRect(0, 150, w, 50);
      g.font = '96px serif'; g.textAlign = 'center'; g.fillText('🐎', w / 2 - 40, 150);
      // dentes estilizados
      g.fillStyle = '#fbf6e8';
      for (let i = 0; i < 6; i++) { g.fillRect(230 + i * 18, 60, 14, 22); g.fillRect(230 + i * 18, 90, 14, 22); }
      g.fillStyle = '#ED721B';
      g.beginPath(); g.moveTo(230 + 2 * 18 + 14, 60); g.lineTo(230 + 2 * 18 + 20, 66); g.lineTo(230 + 2 * 18 + 14, 72); g.fill();
    }
  }

  /* ================================================================ teclado */
  function onTecla(ev) {
    if (tela === 'fechado') return;
    ev.stopImmediatePropagation();
    if (ev.type !== 'keydown') return;
    if (ev.key === 'Enter' && !ev.repeat && DL.MgPadrao.temIntro($('vetBox'))) { ev.preventDefault(); DL.MgPadrao.enter($('vetBox')); return; }
    if (ev.key === 'Escape') {
      if (!$('vetConfirma').hidden) $('vetConfirma').hidden = true;
      else if (tela === 'jogo') voltar();
      else fechar();
      ev.preventDefault();
      return;
    }
    if (tela === 'jogo' && sessao && !sessao.terminou) {
      const n = parseInt(ev.key, 10), idx = n === 0 ? 9 : n - 1;
      if (n >= 0 && n <= 9 && ferramentasAtuais[idx] && !(ev.target && /INPUT|TEXTAREA/.test(ev.target.tagName))) { api.escolher(ferramentasAtuais[idx]); ev.preventDefault(); return; }
      if (modo.tecla && modo.tecla(ev)) { ev.preventDefault(); return; }
    }
    if (ev.key === 'Enter' && !ev.repeat) {
      if (ev.target && ev.target.tagName === 'BUTTON') return;   // o próprio botão já responde ao Enter
      const b = conteudo.querySelector('[data-primario]:not([disabled])');
      if (b) { b.click(); ev.preventDefault(); }
    }
  }
  window.addEventListener('keydown', onTecla, true);
  window.addEventListener('keyup', (ev) => { if (tela !== 'fechado') ev.stopImmediatePropagation(); }, true);
  window.addEventListener('resize', () => { if (tela === 'inicio' && celular()) telaCelular(); });

  const problemas = V.validarCasos(CASOS);
  if (problemas.length) console.warn('[Trivento] vet-casos.js com problemas:', problemas);
})();
