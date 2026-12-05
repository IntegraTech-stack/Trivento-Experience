/* Trivento Experience — minigame de AGRONOMIA "Herbicida na medida" · INTERFACE.
   Contas, pontuação e simulação do voo: agro-drone-logica.js (DL.AgroDrone).
   Pontos, recorde e ranking: desafios.js (DL.Desafios / DL.Ranking), local ou Supabase.

   Telas: início (instruções da Fase 1) → 3 rodadas de dose (cada uma com retorno) → instruções da Fase 2
   → voo do drone → resultado com o detalhamento e o ranking do minigame.
   Aberto pela mesa do professor da Sala 6 (faculdade-salas.js → DL.Minigame.abrir('agro_drone')). */
(function () {
  'use strict';
  const DL = window.DL, L = DL.AgroDrone, C = L.C;
  const ID = 'agro_drone', TITULO = 'Herbicida na medida';
  const W = C.LARGURA, H = C.ALTURA, ESCALA = 2;   // o canvas desenha em 2× para o texto ficar nítido

  let painel, conteudo, game = null, fase = 'fechado';
  let partida = null, servidor = null, rodada = 0, resultados = [], escolha = null;
  let sim = null, raf = 0, ultimo = 0, fundo = null, cobertura = null, covDados = null, covSujo = false;
  let toque = null, alerta = { texto: '', ate: 0, tipo: '' }, parado = 0, avisos = {}, particulas = [], rumo = 0;
  const teclas = new Set();

  DL.Minigames = DL.Minigames || {};
  DL.Minigames[ID] = { titulo: TITULO, curso: 'agronomia', abrir: (jogo) => abrir(jogo), aberto: () => fase !== 'fechado' };

  /* ================================================================ utilidades */
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (v, casas) => (+v || 0).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
  const fmtL = (v) => { const r = Math.round(v * 10) / 10; return fmt(r, Number.isInteger(r) ? 0 : 1); };
  const fmtS = (t) => fmt(t, 1) + ' s';
  const lerNumero = (txt) => { const v = parseFloat(String(txt).replace(/\s/g, '').replace(',', '.')); return Number.isFinite(v) ? v : null; };
  const som = (nome) => { try { if (DL.sfx && DL.sfx[nome]) DL.sfx[nome](); } catch (e) { /* sem som */ } };
  const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const celularPequeno = () => window.innerWidth < 640 || Math.min(window.innerWidth, window.innerHeight) < 480;

  const AVISOS_DOSE = {
    acima: 'Acima do máximo da bula: risco de fitotoxicidade (a cultura pode "queimar") e de contaminar o solo e a água.',
    abaixo: 'Abaixo do mínimo da bula: o controle fica ineficaz e a planta daninha pode sobreviver e criar resistência.',
  };
  const AVISOS_CALDA = {
    baixa: 'Pouca água: as gotas ficam concentradas demais e cobrem mal as folhas.',
    alta: 'Água demais para um drone: o tanque esvazia rápido e o voo rende menos.',
  };

  /* ================================================================ janela */
  const HTML = `
  <div id="agroPanel" class="panel agro" role="dialog" aria-modal="true" aria-labelledby="agroTitulo">
    <section class="agro__box" id="agroBox">
      <header class="agro__head">
        <div class="agro__titulo"><span class="agro__marca">Desafio · Agronomia</span><h2 id="agroTitulo">${TITULO}</h2></div>
        <ol class="agro__etapas" id="agroEtapas" aria-label="Etapas">
          <li data-e="1">1 · Dose</li><li data-e="2">2 · Drone</li><li data-e="3">Resultado</li>
        </ol>
        <button id="agroFechar" class="agro__fechar" type="button" aria-label="Fechar">Fechar <kbd>Esc</kbd></button>
      </header>
      <div id="agroConteudo" class="agro__conteudo"></div>
    </section>
  </div>`;

  function montar() {
    if (painel) return;
    document.body.insertAdjacentHTML('beforeend', HTML);
    painel = $('agroPanel'); conteudo = $('agroConteudo');
    $('agroFechar').onclick = fechar;
  }
  function etapa(n) {
    painel.querySelectorAll('#agroEtapas li').forEach((li) => {
      const e = +li.dataset.e;
      li.classList.toggle('is-on', e === n);
      li.classList.toggle('is-feita', e < n);
    });
    $('agroBox').classList.toggle('is-voo', fase === 'voo');
  }
  function mostrar(html, n) {
    conteudo.innerHTML = html;
    conteudo.scrollTop = 0;
    etapa(n);
    const p = conteudo.querySelector('[data-primario]');
    if (p) p.focus({ preventScroll: true });
  }

  function abrir(jogo) {
    montar();
    game = jogo || DL.game || null;
    if (game) { game.locked = true; if (game.keys) game.keys.clear(); }
    painel.classList.add('is-open');
    telaInicio();
  }
  function fechar() {
    if (!painel || fase === 'fechado') return;
    cancelAnimationFrame(raf);
    fase = 'fechado';
    teclas.clear(); toque = null;
    painel.classList.remove('is-open');
    $('agroBox').classList.remove('is-voo');
    if (game) game.locked = false;
  }

  /* ================================================================ início (instruções da fase 1) */
  function telaInicio() {
    fase = 'inicio';
    mostrar(`
      <div class="agro__tela agro__intro">
        <div class="agro__intro-arte" aria-hidden="true"><canvas id="agroCapa" width="${W * ESCALA}" height="${H * ESCALA}"></canvas></div>
        <div class="agro__intro-texto">
          <h3>Você é o agrônomo da fazenda-escola.</h3>
          <p>As plantas daninhas estão competindo com as lavouras. Prepare o herbicida na medida certa e aplique com o drone.</p>
          <ol class="agro__fases">
            <li><b>Fase 1 · Dose</b><span>Leia a ficha técnica e coloque no tanque a quantidade certa de herbicida. São 3 rodadas.</span></li>
            <li><b>Fase 2 · Drone</b><span>Pilote o drone e pulverize só os talhões marcados, sem desperdiçar calda.</span></li>
          </ol>
          <p class="agro__dica">💡 Não precisa saber agronomia: a ficha mostra a conta e o medidor avisa se a dose está boa.</p>
          <button class="agro__btn" id="agroIr" type="button" data-primario>Começar a Fase 1 <kbd>Enter</kbd></button>
        </div>
      </div>`, 1);
    const capa = $('agroCapa');
    if (capa) desenharFazendaEm(capa.getContext('2d'), [], true);
    $('agroIr').onclick = novaPartida;
  }

  function novaPartida() {
    partida = L.montarPartida();
    resultados = [];
    rodada = 0;
    servidor = DL.Desafios ? DL.Desafios.iniciarMinigame(ID) : Promise.resolve(null);
    telaRodada();
  }

  /* ================================================================ fase 1 · rodadas de dose */
  function telaRodada() {
    fase = 'rodada';
    const r = partida.rodadas[rodada];
    const ideal = L.doseIdeal(r);
    const maxProduto = Math.ceil(r.max * 1.6 * r.area);
    escolha = { produtoL: 0, caldaHa: 15, ajuda: false, dica: false };
    const escalaMax = r.max * 1.6;
    const pct = (v) => Math.max(0, Math.min(100, (v / escalaMax) * 100));
    const talhoes = r.talhoes ? ` (talhões ${r.talhoes.join(' e ')})` : '';
    mostrar(`
      <div class="agro__rodada">
        <aside class="agro__ficha" aria-label="Ficha técnica">
          <header><span>Ficha técnica</span><b>Rodada ${rodada + 1} de ${partida.rodadas.length}</b></header>
          <dl>
            <div><dt>Cultura</dt><dd>${esc(r.cultura)}${esc(talhoes)}</dd></div>
            <div><dt>Planta daninha</dt><dd>${esc(r.alvo)}</dd></div>
            <div><dt>Herbicida</dt><dd>${esc(r.produto)}</dd></div>
            <div class="is-destaque"><dt>Dose recomendada</dt><dd>${fmt(r.doseHa, 1)} L/ha</dd></div>
            <div><dt>Faixa da bula</dt><dd>${fmt(r.min, 1)} a ${fmt(r.max, 1)} L/ha</dd></div>
            <div class="is-destaque"><dt>Área do talhão</dt><dd>${fmt(r.area, 0)} ha</dd></div>
          </dl>
          <p class="agro__nota">${esc(r.nota)}</p>
          ${r.missao ? '<p class="agro__nota agro__nota--missao">🚁 Esta é a calda que vai no drone na Fase 2.</p>' : ''}
          <p class="agro__didatico">Valores didáticos, baseados em faixas típicas de bula.</p>
        </aside>

        <section class="agro__controles">
          <div class="agro__passo">
            <h4><span class="agro__num">1</span> Quanto herbicida vai no tanque?</h4>
            <p class="agro__conta">Dose recomendada × área = <b>${fmt(r.doseHa, 1)} L/ha × ${fmt(r.area, 0)} ha</b> = <b class="agro__interroga">?</b></p>
            <div class="agro__ajuste">
              <button type="button" class="agro__passinho" data-alvo="produto" data-d="-0.5" aria-label="Menos 0,5 litro">−</button>
              <input type="range" id="agroProduto" min="0" max="${maxProduto}" step="0.5" value="0" aria-label="Herbicida no tanque (litros)">
              <button type="button" class="agro__passinho" data-alvo="produto" data-d="0.5" aria-label="Mais 0,5 litro">+</button>
              <label class="agro__campo"><input type="text" inputmode="decimal" id="agroProdutoN" value="0" aria-label="Herbicida no tanque (litros)"><span>L</span></label>
            </div>
          </div>

          <div class="agro__passo">
            <h4><span class="agro__num">2</span> Quanta água (calda) por hectare?</h4>
            <p class="agro__sub">Drones aplicam pouca água: o ideal fica entre ${C.CALDA_MIN} e ${C.CALDA_MAX} L/ha.</p>
            <div class="agro__ajuste">
              <button type="button" class="agro__passinho" data-alvo="calda" data-d="-1" aria-label="Menos 1 litro por hectare">−</button>
              <div class="agro__trilho">
                <input type="range" id="agroCalda" min="5" max="30" step="1" value="15" aria-label="Calda por hectare (L/ha)">
                <span class="agro__faixa-boa" style="left:${((C.CALDA_MIN - 5) / 25) * 100}%;width:${((C.CALDA_MAX - C.CALDA_MIN) / 25) * 100}%"></span>
              </div>
              <button type="button" class="agro__passinho" data-alvo="calda" data-d="1" aria-label="Mais 1 litro por hectare">+</button>
              <label class="agro__campo"><input type="text" inputmode="decimal" id="agroCaldaN" value="15" aria-label="Calda por hectare (L/ha)"><span>L/ha</span></label>
            </div>
          </div>

          <div class="agro__calc" aria-live="polite">
            <div class="agro__medidor" aria-hidden="true">
              <span class="z z--abaixo" style="width:${pct(r.min)}%"></span>
              <span class="z z--ok" style="left:${pct(r.min)}%;width:${pct(r.max) - pct(r.min)}%"></span>
              <span class="z z--acima" style="left:${pct(r.max)}%;width:${100 - pct(r.max)}%"></span>
              <i class="agro__recomendada" style="left:${pct(r.doseHa)}%" title="Dose recomendada"></i>
              <b class="agro__ponteiro" id="agroPonteiro" style="left:0%"></b>
            </div>
            <div class="agro__medidor-rotulos" aria-hidden="true"><span>pouco</span><span>faixa da bula</span><span>demais</span></div>
            <ul class="agro__valores">
              <li><span>Dose por hectare</span><b id="agroVDose">0 L/ha</b><small>produto ÷ área</small></li>
              <li><span>Calda total</span><b id="agroVCalda">0 L</b><small>calda/ha × área</small></li>
              <li><span>Concentração</span><b id="agroVConc">0%</b><small>produto ÷ calda total</small></li>
            </ul>
            <p class="agro__aviso" id="agroAviso"></p>
          </div>

          <div class="agro__ajuda" id="agroAjudaTexto" hidden>
            <p>Para cada hectare vão <b>${fmt(r.doseHa, 1)} L</b>. O talhão tem <b>${fmt(r.area, 0)} hectares</b>.
               Então multiplique: ${fmt(r.doseHa, 1)} × ${fmt(r.area, 0)}. Ajuste até o ponteiro ficar na marca laranja do medidor.</p>
            <button type="button" class="agro__link" id="agroResposta">Mostrar a resposta (a rodada passa a valer no máximo ${C.AJUDA_MAX})</button>
          </div>

          <div class="agro__acoes">
            <button type="button" class="agro__btn agro__btn--ghost" id="agroAjuda">💡 Me ajuda</button>
            <button type="button" class="agro__btn" id="agroConfirmar" data-primario>Confirmar dose <kbd>Enter</kbd></button>
          </div>
        </section>
      </div>`, 1);

    const prod = $('agroProduto'), prodN = $('agroProdutoN'), calda = $('agroCalda'), caldaN = $('agroCaldaN');
    const limitar = (v, min, max, passo) => Math.max(min, Math.min(max, Math.round(v / passo) * passo));
    function atualizar(origem) {
      if (origem !== 'texto') { prodN.value = fmtL(escolha.produtoL); caldaN.value = fmt(escolha.caldaHa, 0); }
      prod.value = escolha.produtoL; calda.value = escolha.caldaHa;
      const f = L.formulacao({ produtoL: escolha.produtoL, caldaHa: escolha.caldaHa, area: r.area });
      $('agroVDose').textContent = fmt(f.doseHa, 2) + ' L/ha';
      $('agroVCalda').textContent = fmtL(f.caldaTotal) + ' L';
      $('agroVConc').textContent = fmt(f.concentracao, 1) + '%';
      $('agroPonteiro').style.left = pct(f.doseHa) + '%';
      const aviso = L.avisoDose(r, f.doseHa), ac = L.avisoCalda(escolha.caldaHa);
      const el = $('agroAviso');
      let txt = '', tipo = '';
      if (escolha.produtoL <= 0) { txt = 'Comece colocando o herbicida no tanque (passo 1).'; tipo = 'info'; }
      else if (aviso !== 'ok') { txt = '⚠️ ' + AVISOS_DOSE[aviso]; tipo = 'alerta'; }
      else if (ac !== 'ok') { txt = '💧 ' + AVISOS_CALDA[ac]; tipo = 'info'; }
      else { txt = '✅ Dose dentro da faixa da bula.'; tipo = 'ok'; }
      el.textContent = txt;
      el.dataset.tipo = tipo;
    }
    prod.oninput = () => { escolha.produtoL = +prod.value; atualizar(); };
    calda.oninput = () => { escolha.caldaHa = +calda.value; atualizar(); };
    prodN.oninput = () => { const v = lerNumero(prodN.value); if (v != null) { escolha.produtoL = Math.max(0, Math.min(maxProduto, v)); atualizar('texto'); } };
    caldaN.oninput = () => { const v = lerNumero(caldaN.value); if (v != null) { escolha.caldaHa = Math.max(5, Math.min(30, v)); atualizar('texto'); } };
    prodN.onblur = caldaN.onblur = () => atualizar();
    conteudo.querySelectorAll('.agro__passinho').forEach((b) => {
      b.onclick = () => {
        const d = +b.dataset.d;
        if (b.dataset.alvo === 'produto') escolha.produtoL = limitar(escolha.produtoL + d, 0, maxProduto, 0.5);
        else escolha.caldaHa = limitar(escolha.caldaHa + d, 5, 30, 1);
        atualizar();
      };
    });
    $('agroAjuda').onclick = () => { escolha.dica = true; $('agroAjudaTexto').hidden = false; $('agroAjuda').disabled = true; };
    $('agroResposta').onclick = () => {
      escolha.ajuda = true;
      escolha.produtoL = ideal;
      $('agroResposta').outerHTML = `<p class="agro__resposta">Resposta: ${fmt(r.doseHa, 1)} × ${fmt(r.area, 0)} = <b>${fmtL(ideal)} L</b></p>`;
      atualizar();
    };
    $('agroConfirmar').onclick = confirmarDose;
    atualizar();
  }

  function confirmarDose() {
    const r = partida.rodadas[rodada];
    const av = L.avaliarRodada(r, escolha);
    resultados[rodada] = Object.assign({ rodada: r, escolha: Object.assign({}, escolha) }, av);
    som(av.pontos >= 80 ? 'chord' : 'blip');
    telaRetorno(resultados[rodada]);
  }

  function telaRetorno(res) {
    fase = 'retorno';
    const r = res.rodada, ultimaRodada = rodada >= partida.rodadas.length - 1;
    const d = res.desvio;
    const titulo = res.pontos === 100 ? 'Dose exata! 🎯' : res.pontos >= 80 ? 'Muito perto!' : res.pontos >= 40 ? 'Quase lá' : 'Errou a mão';
    const desvio = Math.abs(d) < 0.05 ? 'na medida certa' : `${fmt(Math.abs(d), 1)}% ${d > 0 ? 'a mais' : 'a menos'}`;
    const f = res.formulacao;
    const avisoDose = res.aviso !== 'ok' ? `<p class="agro__aviso" data-tipo="alerta">⚠️ ${esc(AVISOS_DOSE[res.aviso])}</p>` : '';
    const avisoCalda = res.calda !== 'ok' ? `<p class="agro__aviso" data-tipo="info">💧 ${esc(AVISOS_CALDA[res.calda])}</p>` : '';
    mostrar(`
      <div class="agro__tela agro__retorno">
        <div class="agro__selo ${res.pontos >= 80 ? 'is-bom' : res.pontos >= 40 ? 'is-medio' : 'is-ruim'}"><b>+${res.pontos}</b><span>pontos</span></div>
        <h3>${titulo}</h3>
        <div class="agro__conferencia">
          <p><span>Dose certa</span><b>${fmt(r.doseHa, 1)} L/ha × ${fmt(r.area, 0)} ha = ${fmtL(res.ideal)} L</b></p>
          <p><span>Você colocou</span><b>${fmtL(res.escolha.produtoL)} L (${desvio})</b></p>
          <p><span>Calda</span><b>${fmt(res.escolha.caldaHa, 0)} L/ha × ${fmt(r.area, 0)} ha = ${fmtL(f.caldaTotal)} L · concentração ${fmt(f.concentracao, 1)}%</b></p>
        </div>
        ${avisoDose}${avisoCalda}
        ${res.escolha.ajuda ? `<p class="agro__obs">Você viu a resposta: a rodada valeu no máximo ${C.AJUDA_MAX}.</p>` : ''}
        <button type="button" class="agro__btn" id="agroSeguir" data-primario>${ultimaRodada ? 'Ir para a Fase 2' : 'Próxima rodada'} <kbd>Enter</kbd></button>
      </div>`, 1);
    $('agroSeguir').onclick = () => {
      if (ultimaRodada) telaBriefing();
      else { rodada++; telaRodada(); }
    };
  }

  /* ================================================================ fase 2 · instruções */
  function missaoAtual() {
    const res = resultados[partida.rodadas.length - 1];
    const caldaHa = res.escolha.caldaHa;
    return { alvos: partida.missao.alvos, areaHa: partida.missao.areaHa, caldaHa, tanqueL: L.tanqueDaMissao(caldaHa, partida.missao.areaHa) };
  }

  function telaBriefing() {
    fase = 'briefing';
    const m = missaoAtual();
    const nomes = m.alvos.join(' e ');
    const aviso = celularPequeno()
      ? `<p class="agro__aviso" data-tipo="alerta">📱 Esta fase é melhor num computador ou tablet: a tela do celular é pequena para pilotar o drone.</p>`
      : '';
    mostrar(`
      <div class="agro__tela agro__brief">
        <div class="agro__brief-mapa"><canvas id="agroPrevia" width="${W * ESCALA}" height="${H * ESCALA}" aria-label="Mapa da fazenda com os talhões da missão em laranja"></canvas></div>
        <div class="agro__brief-texto">
          <h3>Fase 2 · Aplicação com drone</h3>
          <p class="agro__missao">Missão: pulverizar os talhões <b>${nomes}</b> (pastagem com picão-preto, ${fmt(m.areaHa, 0)} ha), marcados em laranja.</p>
          <p class="agro__tanque">Tanque: <b>${fmtL(m.tanqueL)} L</b> de calda <small>(${fmt(m.caldaHa, 0)} L/ha × ${fmt(m.areaHa, 0)} ha + ${Math.round(C.MARGEM_TANQUE * 100)}% de margem para manobras)</small></p>
          <ul class="agro__teclas">
            <li><span><kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd> ou <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span> pilotar</li>
            <li><span><kbd>Espaço</kbd></span> liga e desliga o bico</li>
            <li class="agro__tablet"><span>Tablet</span> segure o dedo no mapa para o drone ir até lá; o botão 💧 liga o bico</li>
          </ul>
          <ul class="agro__regras">
            <li>✅ Cubra <b>${Math.round(C.COBERTURA_META * 100)}%</b> dos talhões marcados: o cronômetro para sozinho.</li>
            <li>⛔ Desligue o bico fora deles, principalmente sobre o córrego (área de preservação).</li>
            <li>💧 Não pare nem repasse com o bico ligado: isso desperdiça calda.</li>
            <li>⏱ Quanto mais rápido, maior o bônus. Tempo máximo: ${C.TEMPO_MAX} s.</li>
          </ul>
          ${aviso}
          <button type="button" class="agro__btn" id="agroDecolar" data-primario>Começar a missão <kbd>Enter</kbd></button>
        </div>
      </div>`, 2);
    desenharFazendaEm($('agroPrevia').getContext('2d'), m.alvos, true);
    $('agroDecolar').onclick = telaVoo;
  }

  /* ================================================================ fase 2 · voo */
  function telaVoo() {
    fase = 'voo';
    const m = missaoAtual();
    sim = L.criarMissao(m);
    mostrar(`
      <div class="agro__voo">
        <div class="agro__hud">
          <div class="agro__hud-item"><span>Tempo</span><b id="agroHTempo">0,0 s</b></div>
          <div class="agro__hud-item agro__hud-barra"><span>Cobertura <small>meta ${Math.round(C.COBERTURA_META * 100)}%</small></span>
            <div class="agro__barra"><i id="agroHCobBar"></i><em style="left:${C.COBERTURA_META * 100}%"></em></div><b id="agroHCob">0%</b></div>
          <div class="agro__hud-item agro__hud-barra"><span>Tanque</span>
            <div class="agro__barra agro__barra--tanque"><i id="agroHTanqueBar" style="width:100%"></i></div><b id="agroHTanque">${fmtL(m.tanqueL)} L</b></div>
          <div class="agro__hud-item"><span>Bico</span><b id="agroHBico" class="agro__bico-off">desligado</b></div>
        </div>
        <div class="agro__palco" id="agroPalco">
          <canvas id="agroCanvas" width="${W * ESCALA}" height="${H * ESCALA}" tabindex="-1" aria-label="Mapa da fazenda visto de cima, com o drone"></canvas>
          <div class="agro__alerta" id="agroAlerta" role="status" aria-live="assertive"></div>
          <div class="agro__fim-voo" id="agroFimVoo" hidden></div>
        </div>
        <div class="agro__comandos">
          <button type="button" class="agro__btn agro__btn--bico" id="agroBico">💧 Bico <kbd>Espaço</kbd></button>
          <span class="agro__talhoes" id="agroTalhoes"></span>
          <button type="button" class="agro__btn agro__btn--ghost" id="agroEncerrar">Encerrar missão</button>
        </div>
      </div>`, 2);
    $('agroBico').onclick = (ev) => { alternarBico(); ev.currentTarget.blur(); };
    $('agroEncerrar').onclick = () => { if (sim && !sim.fim) sim.encerrar('encerrou'); };
    const canvas = $('agroCanvas');
    const ponto = (ev) => { const r = canvas.getBoundingClientRect(); return { x: ((ev.clientX - r.left) * W) / r.width, y: ((ev.clientY - r.top) * H) / r.height }; };
    canvas.addEventListener('pointerdown', (ev) => { toque = ponto(ev); canvas.setPointerCapture(ev.pointerId); ev.preventDefault(); });
    canvas.addEventListener('pointermove', (ev) => { if (toque) toque = ponto(ev); });
    const soltar = () => { toque = null; };
    canvas.addEventListener('pointerup', soltar);
    canvas.addEventListener('pointercancel', soltar);
    canvas.focus({ preventScroll: true });

    fundo = document.createElement('canvas');
    fundo.width = W * ESCALA; fundo.height = H * ESCALA;
    desenharFazendaEm(fundo.getContext('2d'), m.alvos, false);
    cobertura = document.createElement('canvas');
    cobertura.width = sim.GW; cobertura.height = sim.GH;
    covDados = cobertura.getContext('2d').createImageData(sim.GW, sim.GH);
    covSujo = false;
    alerta = { texto: '', ate: 0, tipo: '' }; parado = 0; avisos = {}; particulas = []; rumo = 0; toque = null; teclas.clear();
    ajustarCanvas();
    ultimo = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(quadro);
  }

  function ajustarCanvas() {
    const palco = $('agroPalco'), canvas = $('agroCanvas');
    if (!palco || !canvas) return;
    const r = palco.getBoundingClientRect();
    const k = Math.max(0.1, Math.min(r.width / W, r.height / H));
    canvas.style.width = Math.floor(W * k) + 'px';
    canvas.style.height = Math.floor(H * k) + 'px';
  }
  window.addEventListener('resize', () => { if (fase === 'voo') ajustarCanvas(); });

  function alternarBico() {
    if (!sim || sim.fim) return;
    if (sim.tanque <= 0) return avisar('O tanque está vazio.', 'alerta');
    sim.ligar();
    som('blip');
  }
  function avisar(texto, tipo, segundos) {
    alerta = { texto, tipo: tipo || 'info', ate: performance.now() + (segundos || 1.6) * 1000 };
  }

  const DIR = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
  function direcao() {
    if (toque) {
      const dx = toque.x - sim.x, dy = toque.y - sim.y, d = Math.hypot(dx, dy);
      if (d < 2) return { x: 0, y: 0 };
      const v = Math.min(1, d / 10);
      return { x: (dx / d) * v, y: (dy / d) * v };
    }
    let x = 0, y = 0;
    teclas.forEach((c) => { if (DIR[c]) { x += DIR[c][0]; y += DIR[c][1]; } });
    return { x: Math.sign(x), y: Math.sign(y) };
  }

  const COR_COB = { 0: [235, 70, 50, 150], 1: [220, 30, 30, 185], 2: [235, 70, 50, 150], 3: [70, 170, 255, 120] };
  function quadro(agora) {
    if (fase !== 'voo' || !sim) return;
    const dt = Math.min(0.05, (agora - ultimo) / 1000);
    ultimo = agora;
    if (!document.hidden && !sim.fim) {
      const antesTanque = sim.tanque;
      const novas = sim.passo(dt, direcao());
      const conta = [0, 0, 0, 0];
      for (const k of novas) {
        const cl = sim.classe[k];
        conta[cl]++;
        const c = COR_COB[cl], o = k * 4;
        covDados.data[o] = c[0]; covDados.data[o + 1] = c[1]; covDados.data[o + 2] = c[2]; covDados.data[o + 3] = c[3];
      }
      if (novas.length) covSujo = true;
      if (conta[1]) avisar('Bico ligado sobre o córrego! Área de preservação: desligue (Espaço).', 'alerta');
      else if (conta[2]) avisar('Esse talhão não está na missão! Desligue o bico.', 'alerta');
      else if (conta[0] > 2) avisar('Fora do talhão: desligue o bico no caminho.', 'alerta');
      // parado com o bico ligado
      const vel = Math.hypot(sim.vx, sim.vy);
      parado = sim.bico && vel < 8 ? parado + dt : 0;
      if (parado > 0.5) avisar('Drone parado com o bico ligado: desperdício de calda!', 'alerta');
      if (!avisos.pouca && sim.tanque0 && sim.tanque / sim.tanque0 < 0.15 && antesTanque > 0) { avisos.pouca = true; avisar('Calda acabando!', 'info', 2); }
      for (const id of sim.alvos) {
        if (!avisos[id] && sim.coberturaTalhao(id) >= C.COBERTURA_META) { avisos[id] = true; avisar('Talhão ' + id + ' pulverizado ✓', 'ok', 1.8); som('chord'); }
      }
      if (vel > 5) rumo = Math.atan2(sim.vy, sim.vx) + Math.PI / 2;
      // gotas
      if (sim.bico) for (let i = 0; i < 3; i++) {
        const a = Math.random() * Math.PI * 2, r = Math.random() * C.RAIO;
        particulas.push({ x: sim.x + Math.cos(a) * r * 0.4, y: sim.y + Math.sin(a) * r * 0.4, vx: Math.cos(a) * r * 2.4, vy: Math.sin(a) * r * 2.4, vida: 0.35 });
      }
    }
    particulas = particulas.filter((p) => { p.vida -= dt; p.x += p.vx * dt; p.y += p.vy * dt; return p.vida > 0; });
    desenharVoo(agora / 1000);
    atualizarHud(agora);
    if (sim.fim) return terminarVoo();
    raf = requestAnimationFrame(quadro);
  }

  function atualizarHud(agora) {
    const cob = sim.cobertura();
    $('agroHTempo').textContent = fmtS(sim.tempo);
    $('agroHTempo').classList.toggle('is-urgente', C.TEMPO_MAX - sim.tempo <= 10);
    $('agroHCob').textContent = Math.floor(cob * 100) + '%';
    $('agroHCobBar').style.width = Math.min(100, cob * 100) + '%';
    const t = sim.tanque0 ? sim.tanque / sim.tanque0 : 0;
    $('agroHTanque').textContent = fmtL(sim.tanque) + ' L';
    $('agroHTanqueBar').style.width = t * 100 + '%';
    $('agroHTanqueBar').classList.toggle('is-baixo', t < 0.15);
    const bico = $('agroHBico');
    bico.textContent = sim.bico ? 'ligado' : 'desligado';
    bico.className = sim.bico ? 'agro__bico-on' : 'agro__bico-off';
    $('agroBico').classList.toggle('is-on', sim.bico);
    $('agroTalhoes').textContent = sim.alvos.map((id) => 'Talhão ' + id + ': ' + Math.floor(sim.coberturaTalhao(id) * 100) + '%').join(' · ');
    const el = $('agroAlerta');
    const ativo = alerta.texto && agora < alerta.ate;
    el.textContent = ativo ? alerta.texto : '';
    el.dataset.tipo = ativo ? alerta.tipo : '';
    el.classList.toggle('is-on', !!ativo);
  }

  function terminarVoo() {
    som(sim.fim === 'meta' ? 'chord' : 'blip');
    const txt = { meta: 'Missão concluída! ✓', tempo: 'Tempo esgotado!', calda: 'A calda acabou!', encerrou: 'Missão encerrada.' }[sim.fim] || 'Fim!';
    const aviso = $('agroFimVoo');
    if (aviso) { aviso.textContent = txt; aviso.hidden = false; }
    fase = 'pos-voo';
    setTimeout(() => { if (fase === 'pos-voo') telaFim(); }, 1300);
  }

  /* ================================================================ resultado + ranking */
  async function telaFim() {
    fase = 'fim';
    const st = sim.estatisticas();
    const f2 = L.pontosFase2(st);
    const final = L.pontuacaoFinal({ rodadas: resultados, fase2: f2, tempo: st.tempo });
    const linhasRodadas = resultados.map((res, i) => `<li><span>Rodada ${i + 1} · ${esc(res.rodada.cultura)}</span><b>${res.pontos}</b></li>`).join('');
    const pens = f2.penalidades.map((p) => `<li class="is-pen"><span>${esc(p.texto)}</span><b>−${p.pontos}</b></li>`).join('');
    const tempoTxt = f2.completa ? `Missão concluída em <b>${fmtS(st.tempo)}</b>.` : `Missão não concluída (cobertura abaixo de ${Math.round(C.COBERTURA_META * 100)}%): sem bônus.`;
    mostrar(`
      <div class="agro__fim">
        <div class="agro__fim-esq">
          <div class="agro__total"><span>Pontuação final</span><b>${final.total}</b><small>de ${C.BRUTO_MAX}</small></div>
          <section class="agro__parte">
            <h4>Fase 1 · Dosagem <b>${final.fase1} / ${C.PONTOS_RODADA * resultados.length}</b></h4>
            <ul>${linhasRodadas}</ul>
          </section>
          <section class="agro__parte">
            <h4>Fase 2 · Cobertura e precisão <b>${final.fase2} / ${C.PTS_COBERTURA + C.PTS_PRECISAO}</b></h4>
            <ul>
              <li><span>Cobertura dos talhões: ${fmt(st.cobertura * 100, 0)}%</span><b>${f2.cobertura}</b></li>
              <li><span>Precisão</span><b>${f2.precisaoBase}</b></li>
              ${pens}
              ${f2.penalidades.length ? '' : '<li class="is-ok"><span>Aplicação limpa, sem penalidades</span><b>✓</b></li>'}
            </ul>
          </section>
          <section class="agro__parte">
            <h4>Bônus de tempo <b>${final.bonus} / ${C.PTS_TEMPO}</b></h4>
            <p>${tempoTxt}</p>
          </section>
        </div>
        <div class="agro__fim-dir">
          <section class="agro__ranking">
            <h4>🏆 Ranking · ${TITULO}</h4>
            <p class="agro__salvo" id="agroSalvo">Salvando sua pontuação…</p>
            <div id="agroRanking" class="agro__tabela"><p class="agro__obs">Carregando…</p></div>
          </section>
          <div class="agro__acoes">
            <button type="button" class="agro__btn" id="agroDeNovo" data-primario>Jogar de novo <kbd>Enter</kbd></button>
            <button type="button" class="agro__btn agro__btn--ghost" id="agroSair">Voltar à sala</button>
          </div>
        </div>
      </div>`, 3);
    $('agroDeNovo').onclick = novaPartida;
    $('agroSair').onclick = fechar;

    let res = { motivo: 'falha' };
    if (DL.Desafios) {
      try { res = await DL.Desafios.registrarMinigame(ID, final.total, servidor, final.tempo); }
      catch (e) { console.warn('[Trivento] registrar agro_drone', e); }
    }
    if (fase !== 'fim') return;
    const salvo = $('agroSalvo');
    if (res.motivo === 'recorde') {
      salvo.textContent = `Novo recorde! +${res.ganho} pontos no ranking geral do jogo (tecla R).`;
      if (game && game.toast) game.toast('+' + res.ganho + ' pts · Agronomia', 'ok');
    } else if (res.motivo === 'sem-recorde') {
      const rj = res.recordeJogo;
      salvo.textContent = res.melhorouJogo ? 'Novo recorde no ranking do minigame: mesmos pontos, em menos tempo!'
        : rj ? `Seu recorde continua ${rj.pontos} pontos${rj.tempo != null ? ' em ' + fmtS(rj.tempo) : ''}. Tente de novo!` : 'Pontuação registrada.';
    } else if (res.motivo === 'sem-perfil') salvo.textContent = 'Sem cadastro, a pontuação não entra no ranking. Abra o ranking (tecla R) e toque em “Cadastrar agora”.';
    else salvo.textContent = 'Sem conexão com o servidor: a pontuação não foi registrada.';
    salvo.dataset.tipo = res.motivo;
    mostrarRanking();
  }

  async function mostrarRanking() {
    const caixa = $('agroRanking');
    if (!caixa || !DL.Ranking || !DL.Ranking.listarMinigame) return;
    let linhas = [];
    try { linhas = await DL.Ranking.listarMinigame(ID); }
    catch (e) { console.warn('[Trivento] ranking agro_drone', e); caixa.innerHTML = '<p class="agro__obs">Não foi possível carregar o ranking.</p>'; return; }
    if (fase !== 'fim' || !$('agroRanking')) return;
    if (!linhas.length) { caixa.innerHTML = '<p class="agro__obs">Ninguém no ranking ainda. Seja o primeiro!</p>'; return; }
    const eu = DL.Perfil && DL.Perfil.atual() ? DL.Perfil.atual().id : null;
    // empate em pontos e tempo divide a posição
    let pos = 0;
    const comPos = linhas.map((l, i) => {
      const a = linhas[i - 1];
      if (!a || a.pontos !== l.pontos || a.tempo !== l.tempo) pos = i + 1;
      return Object.assign({ pos }, l);
    });
    let visiveis = comPos.slice(0, 10);
    const minha = comPos.find((l) => l.id === eu);
    if (minha && minha.pos > 10 && !visiveis.includes(minha)) visiveis = visiveis.concat([{ reticencias: true }, minha]);
    caixa.innerHTML = `<table>
      <thead><tr><th>#</th><th>Jogador</th><th>Pontos</th><th>Tempo</th></tr></thead>
      <tbody>${visiveis.map((l) => l.reticencias ? '<tr class="is-gap"><td colspan="4">…</td></tr>'
        : `<tr class="${l.id === eu ? 'is-eu' : ''}"><td>${l.pos}º</td><td>${esc(l.apelido)}${l.id === eu ? ' <small>(você)</small>' : ''}</td><td>${l.pontos}</td><td>${l.tempo == null ? '—' : fmtS(l.tempo)}</td></tr>`).join('')}</tbody>
    </table>${DL.Ranking.modo && DL.Ranking.modo() === 'local' ? '<p class="agro__obs">Modo demonstração: ranking deste aparelho.</p>' : ''}`;
  }

  /* ================================================================ desenho da fazenda (vista de cima) */
  const CORES = {
    grama: '#7aa556', gramaE: '#6b9649', gramaC: '#8db866',
    estrada: '#cdb98d', estradaE: '#b39d6e', trilha: '#bba679',
    mata: '#3b6a39', copa: ['#2f5a2e', '#3f7a3a', '#4f8c45', '#5b9a4c'],
    agua: '#3f86b8', aguaC: '#62acd9', brilho: '#bfe4f5',
    soja: '#3d7d33', sojaL: '#5aa244', milho: '#86a63a', milhoL: '#a9c757', milhoE: '#6c8a2a',
    pasto: '#94bf5e', pastoE: '#7ead4f', pastoC: '#acd174',
    verde: '#044C34', laranja: '#ED721B', claro: '#E9F2EE',
  };
  const NOME_CULTURA = { soja: 'Soja', milho: 'Milho', pastagem: 'Pastagem' };
  const xCorrego = (y) => 428 + Math.sin(y / 28) * 13 + Math.sin(y / 9) * 2.5;

  function caixaArred(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }

  // capa = true: desenha também o drone parado (capa e prévia)
  function desenharFazendaEm(g, alvos, capa) {
    g.setTransform(ESCALA, 0, 0, ESCALA, 0, 0);
    g.imageSmoothingEnabled = true;
    // grama
    g.fillStyle = CORES.grama; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 1600; i++) {
      g.fillStyle = hash(i) > 0.5 ? CORES.gramaE : CORES.gramaC;
      g.fillRect(Math.floor(hash(i + 0.37) * W), Math.floor(hash(i + 0.71) * H), 1.5, 1.5);
    }
    // estradas de terra
    const E = L.ESTRADA;
    g.fillStyle = CORES.estrada;
    g.fillRect(0, E.y0, E.x1, E.y1 - E.y0);
    g.fillRect(126, E.y1, 16, H - E.y1);
    g.fillRect(126, 268, 40, 14);
    g.fillStyle = CORES.trilha;
    g.fillRect(0, E.y0 + 4, E.x1, 1.5); g.fillRect(0, E.y1 - 5, E.x1, 1.5);
    g.fillRect(130, E.y1, 1.5, H - E.y1); g.fillRect(137, E.y1, 1.5, H - E.y1);
    g.fillStyle = CORES.estradaE;
    g.fillRect(0, E.y0, E.x1, 1); g.fillRect(0, E.y1 - 1, E.x1, 1);
    // mata ciliar (APP) e córrego
    g.fillStyle = CORES.mata; g.fillRect(L.APP_X, 0, W - L.APP_X, H);
    for (let i = 0; i < 170; i++) {
      const x = L.APP_X + 4 + hash(i * 3.1) * (W - L.APP_X - 6), y = hash(i * 7.3) * H;
      if (Math.abs(x - xCorrego(y)) < 11) continue;
      const r = 4 + hash(i * 1.7) * 5;
      g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.arc(x + 1.5, y + 2, r, 0, Math.PI * 2); g.fill();
      g.fillStyle = CORES.copa[Math.floor(hash(i * 5.9) * 4)]; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.45, 0, Math.PI * 2); g.fill();
    }
    const corrego = (largura, cor) => {
      g.strokeStyle = cor; g.lineWidth = largura; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath();
      for (let y = -4; y <= H + 4; y += 3) { const x = xCorrego(y); if (y < 0) g.moveTo(x, y); else g.lineTo(x, y); }
      g.stroke();
    };
    corrego(13, '#2f6f9c'); corrego(10, CORES.agua); corrego(5, CORES.aguaC);
    g.strokeStyle = CORES.brilho; g.lineWidth = 0.8; g.setLineDash([3, 7]);
    g.beginPath(); for (let y = 0; y <= H; y += 3) { const x = xCorrego(y) - 1.5; if (!y) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke();
    g.setLineDash([]);
    etiqueta(g, 'Córrego · APP', 430, 290, 'rgba(4,76,52,0.85)', '#fff', true);
    // sede da fazenda
    g.fillStyle = '#c9b383'; caixaArred(g, 150, 218, 124, 80, 6); g.fill();
    telhado(g, 158, 226, 36, 26, '#a3412c', '#7f2f1f');
    telhado(g, 236, 228, 30, 22, '#d06b3a', '#a8522a');
    g.fillStyle = '#e9e3d0'; g.beginPath(); g.arc(205, 236, 5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#b8b09a'; g.lineWidth = 1; g.stroke();
    const [hx, hy] = C.INICIO;
    g.fillStyle = '#8f989b'; g.beginPath(); g.arc(hx, hy, 13, 0, Math.PI * 2); g.fill();
    g.strokeStyle = CORES.laranja; g.lineWidth = 1.5; g.beginPath(); g.arc(hx, hy, 11, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#fff'; g.font = '700 10px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('H', hx, hy + 0.5);
    // talhões
    for (const t of L.TALHOES) talhao(g, t, alvos.includes(t.id), alvos.length > 0);
    if (capa) {
      for (const id of alvos) contornoAlvo(g, L.talhao(id), 0);
      desenharDrone(g, hx, hy, 0, 0.6, false, 1);
    }
  }

  function telhado(g, x, y, w, h, cor, sombra) {
    g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(x + 2, y + 3, w, h);
    g.fillStyle = cor; g.fillRect(x, y, w, h);
    g.fillStyle = sombra; g.fillRect(x, y + h / 2, w, h / 2);
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x, y + h / 2 - 0.5, w, 1);
  }

  function talhao(g, t, alvo, temMissao) {
    const { px: x, py: y, pw: w, ph: h } = t;
    g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(x + 1.5, y + 2, w, h);
    g.save();
    g.beginPath(); g.rect(x, y, w, h); g.clip();
    if (t.cultura === 'soja') {
      g.fillStyle = CORES.soja; g.fillRect(x, y, w, h);
      for (let yy = y + 2; yy < y + h; yy += 5) {
        g.fillStyle = CORES.sojaL; g.fillRect(x, yy, w, 2);
        for (let xx = x + (yy % 3); xx < x + w; xx += 3) { g.fillStyle = hash(xx * 13 + yy) > 0.5 ? '#6db552' : '#4a8f3a'; g.fillRect(xx, yy - 0.5, 1.5, 1.5); }
      }
    } else if (t.cultura === 'milho') {
      g.fillStyle = CORES.milhoE; g.fillRect(x, y, w, h);
      for (let xx = x + 1; xx < x + w; xx += 5) {
        g.fillStyle = CORES.milho; g.fillRect(xx, y, 3, h);
        for (let yy = y + 1; yy < y + h; yy += 3) { g.fillStyle = hash(xx * 7 + yy * 3) > 0.6 ? CORES.milhoL : '#97b748'; g.fillRect(xx + 0.5, yy, 2, 1.2); }
      }
    } else {
      g.fillStyle = CORES.pasto; g.fillRect(x, y, w, h);
      for (let i = 0; i < (w * h) / 9; i++) {
        const xx = x + hash(i * 2.3 + x) * w, yy = y + hash(i * 4.1 + y) * h;
        g.fillStyle = hash(i * 9.7 + x + y) > 0.5 ? CORES.pastoE : CORES.pastoC;
        g.fillRect(xx, yy, 2, 1.5);
      }
      // picão-preto (flor branca com miolo amarelo) só onde precisa aplicar
      if (alvo || !temMissao) {
        for (let i = 0; i < (w * h) / 70; i++) {
          const xx = x + 3 + hash(i * 6.1 + x * 3) * (w - 6), yy = y + 3 + hash(i * 3.7 + y * 5) * (h - 6);
          g.fillStyle = '#fbfbf2'; g.fillRect(xx - 1, yy, 3, 1); g.fillRect(xx, yy - 1, 1, 3);
          g.fillStyle = '#f2c230'; g.fillRect(xx, yy, 1, 1);
        }
      }
    }
    g.restore();
    g.strokeStyle = 'rgba(30,60,25,0.55)'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    // etiqueta
    const texto = alvo ? `${t.id} · ALVO · ${t.ha} ha` : `${t.id} · ${NOME_CULTURA[t.cultura]} · ${t.ha} ha`;
    etiqueta(g, texto, x + 3, y + 3, alvo ? CORES.laranja : 'rgba(233,242,238,0.92)', alvo ? '#fff' : CORES.verde, false);
    if (!alvo && temMissao && t.cultura === 'pastagem') etiqueta(g, '✓ já aplicado', x + 3, y + 15, 'rgba(4,76,52,0.8)', '#fff', false);
  }

  function etiqueta(g, texto, x, y, fundoCor, cor, centro) {
    g.font = '600 7.5px system-ui, sans-serif';
    const w = g.measureText(texto).width + 7, h = 11;
    const x0 = centro ? x - w / 2 : x;
    g.fillStyle = fundoCor; caixaArred(g, x0, y - (centro ? h / 2 : 0), w, h, 3); g.fill();
    g.fillStyle = cor; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(texto, x0 + 3.5, y - (centro ? 0 : -h / 2) + 0.3);
  }

  function contornoAlvo(g, t, tempo) {
    g.save();
    g.strokeStyle = CORES.laranja; g.lineWidth = 2;
    g.setLineDash([5, 4]); g.lineDashOffset = -tempo * 14;
    g.strokeRect(t.px - 1, t.py - 1, t.pw + 2, t.ph + 2);
    g.restore();
  }

  function desenharVoo(tempo) {
    const canvas = $('agroCanvas');
    if (!canvas) return;
    const g = canvas.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(fundo, 0, 0);
    g.setTransform(ESCALA, 0, 0, ESCALA, 0, 0);
    if (covSujo) { cobertura.getContext('2d').putImageData(covDados, 0, 0); covSujo = false; }
    g.imageSmoothingEnabled = false;
    g.drawImage(cobertura, 0, 0, W, H);
    g.imageSmoothingEnabled = true;
    for (const id of sim.alvos) if (sim.coberturaTalhao(id) < C.COBERTURA_META) contornoAlvo(g, L.talhao(id), tempo);
    // faixa de aplicação
    g.beginPath(); g.arc(sim.x, sim.y, C.RAIO, 0, Math.PI * 2);
    if (sim.bico) { g.fillStyle = 'rgba(140,210,255,0.28)'; g.fill(); g.strokeStyle = 'rgba(200,240,255,0.9)'; g.lineWidth = 0.8; g.stroke(); }
    else { g.setLineDash([2, 2]); g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 0.7; g.stroke(); g.setLineDash([]); }
    for (const p of particulas) {
      g.fillStyle = `rgba(200,236,255,${Math.max(0, p.vida / 0.35) * 0.9})`;
      g.fillRect(p.x - 0.6, p.y - 0.6, 1.2, 1.2);
    }
    desenharDrone(g, sim.x, sim.y, rumo, tempo, sim.bico, sim.tanque0 ? sim.tanque / sim.tanque0 : 0);
  }

  function desenharDrone(g, x, y, angulo, tempo, bico, nivel) {
    // sombra no chão
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.beginPath(); g.ellipse(x + 5, y + 8, 9, 6, 0, 0, Math.PI * 2); g.fill();
    g.save();
    g.translate(x, y); g.rotate(angulo);
    g.strokeStyle = '#2a2f37'; g.lineWidth = 2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-7, -7); g.lineTo(7, 7); g.moveTo(-7, 7); g.lineTo(7, -7); g.stroke();
    const giro = tempo * 38;
    for (const [rx, ry, s] of [[-7, -7, 1], [7, -7, -1], [-7, 7, -1], [7, 7, 1]]) {
      g.fillStyle = 'rgba(210,220,230,0.28)';
      g.beginPath(); g.arc(rx, ry, 4.4, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 0.6; g.stroke();
      const a = giro * s;
      g.strokeStyle = 'rgba(40,44,50,0.85)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(rx - Math.cos(a) * 4, ry - Math.sin(a) * 4); g.lineTo(rx + Math.cos(a) * 4, ry + Math.sin(a) * 4); g.stroke();
      g.fillStyle = '#1d2026'; g.beginPath(); g.arc(rx, ry, 1, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#23272e'; caixaArred(g, -4.5, -5.5, 9, 11, 2.5); g.fill();
    g.fillStyle = CORES.laranja; g.fillRect(-4.5, -1.2, 9, 2.2);
    // tanque (mostra o nível de calda)
    g.fillStyle = '#0e3b52'; g.beginPath(); g.arc(0, 3, 2.3, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#7fd0f5'; g.beginPath(); g.arc(0, 3, 2.3 * Math.max(0.15, Math.sqrt(Math.max(0, nivel))), 0, Math.PI * 2); g.fill();
    // luz da frente
    g.fillStyle = bico ? (Math.floor(tempo * 6) % 2 ? '#7fd8ff' : '#e6f8ff') : '#62f29b';
    g.beginPath(); g.arc(0, -4.3, 1.1, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  /* ================================================================ teclado */
  function onTecla(ev) {
    if (fase === 'fechado') return;
    ev.stopImmediatePropagation();
    const desce = ev.type === 'keydown';
    if (desce && ev.key === 'Escape') { fechar(); ev.preventDefault(); return; }
    if (fase === 'voo' || fase === 'pos-voo') {
      if (DIR[ev.code]) { if (desce) teclas.add(ev.code); else teclas.delete(ev.code); ev.preventDefault(); return; }
      if (ev.code === 'Space') { if (desce && !ev.repeat) alternarBico(); ev.preventDefault(); }
      return;
    }
    if (desce && ev.key === 'Enter' && !ev.repeat) {
      if (ev.target && ev.target.tagName === 'BUTTON') return;   // o próprio botão já responde ao Enter
      const b = conteudo.querySelector('[data-primario]:not([disabled])');
      if (b) { b.click(); ev.preventDefault(); }
    }
  }
  window.addEventListener('keydown', onTecla, true);
  window.addEventListener('keyup', onTecla, true);
  window.addEventListener('blur', () => teclas.clear());
})();
