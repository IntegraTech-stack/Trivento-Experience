/* Trivento Experience — minigame de AGRONOMIA "Herbicida na medida" · INTERFACE.
   Contas, pontuação e simulação do voo: agro-drone-logica.js (DL.AgroDrone) — nada disso mudou.
   Pontos, recorde e ranking: desafios.js (DL.Desafios / DL.Ranking), local ou Supabase.

   No padrão dos minigames (módulo comum ui-minigame.js, DL.MG): a mesma janela de pixel art da Biomedicina, da
   Engenharia e da Veterinária. A arte (a lavoura de lado, as plantas, o solo, o céu, a fazenda vista de cima e o
   drone) fica em agro-arte.js (DL.AgroArte).

   Telas: início → 3 rodadas de dose (cada uma com retorno: as plantas reagem) → instruções da Fase 2 → voo do
   drone → resultado (3 critérios, medalha, nível, figurinha) → de novo.
   As REAÇÕES da lavoura: dose abaixo da bula → as daninhas continuam; dose acima → a planta murcha e amarela;
   dose certa → ela brota e balança. Calda demais → chuva; de menos → sol forte.
   O painel de cada rodada continua em HTML (os mesmos controles e contas), desenhado em pixel pelo
   MG.PainelHTML; o medidor da dose é desenhado na cena (o HTML dele fica escondido: data-mg-oculto).
   Aberto pela mesa do professor da Sala 6 (faculdade-salas.js → DL.Minigame.abrir('agro_drone')). */
(function () {
  'use strict';
  const DL = window.DL, L = DL.AgroDrone, C = L.C, MG = DL.MG;
  const ID = 'agro_drone', TITULO = 'Herbicida na medida';
  const W = C.LARGURA, H = C.ALTURA;
  const COR = MG.COR, R = MG.R, escreve = MG.escreve, ALT = MG.ALT_BARRA, U = MG.U;
  const Px = () => DL.Bio.Px, A = () => DL.AgroArte;

  let game = null, aberto = false;
  let partida = null, servidor = null, rodada = 0, resultados = [], escolha = null;
  let sim = null, cobertura = null, covDados = null, covSujo = false;
  let toque = null, alerta = { texto: '', ate: 0, tipo: '' }, parado = 0, avisos = {}, particulas = [], rumo = 0;
  let conteudo = null, painel = null, cenaEstado = null;
  const teclas = new Set();

  DL.Minigames = DL.Minigames || {};
  DL.Minigames[ID] = { titulo: TITULO, curso: 'agronomia', abrir: (jogo) => abrir(jogo), aberto: () => aberto };

  /* ================================================================ utilidades */
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (v, casas) => (+v || 0).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
  const fmtL = (v) => { const r = Math.round(v * 10) / 10; return fmt(r, Number.isInteger(r) ? 0 : 1); };
  const fmtS = (t) => fmt(t, 1) + ' s';
  const lerNumero = (txt) => { const v = parseFloat(String(txt).replace(/\s/g, '').replace(',', '.')); return Number.isFinite(v) ? v : null; };
  const CULTURA = (nome) => (/milho/i.test(nome) ? 'milho' : /past/i.test(nome) ? 'pastagem' : 'soja');

  const AVISOS_DOSE = {
    acima: 'Acima do máximo da bula: risco de fitotoxicidade (a cultura pode "queimar") e de contaminar o solo e a água.',
    abaixo: 'Abaixo do mínimo da bula: o controle fica ineficaz e a planta daninha pode sobreviver e criar resistência.',
  };
  const AVISOS_CALDA = {
    baixa: 'Pouca água: as gotas ficam concentradas demais e cobrem mal as folhas.',
    alta: 'Água demais para um drone: o tanque esvazia rápido e o voo rende menos.',
  };

  /* ================================================================ figurinhas da Agronomia */
  // a lendária ("Safra de Ouro") só sai com 3 estrelas (PERFEITO!)
  const FIGURINHAS = [
    { id: 'agro_broto', nome: 'Primeiro Broto', raridade: 'comum', desenho: 'agro_broto', frase: 'Semente, broto, planta e fruto: cada fase pede um cuidado.', quando: 'Termine uma partida' },
    { id: 'agro_gota', nome: 'Gota na Medida', raridade: 'comum', desenho: 'agro_gota', frase: 'Dose por hectare × área: a conta que protege a lavoura e o solo.', quando: 'Acerte as 3 doses' },
    { id: 'agro_drone', nome: 'Drone', raridade: 'rara', desenho: 'agro_drone', frase: 'O drone aplica pouca água, na faixa certa, só onde precisa.', quando: 'Conclua a missão do drone' },
    { id: 'agro_trator', nome: 'Trator', raridade: 'rara', desenho: 'agro_trator', frase: 'Sem desperdício: nada de calda no córrego nem fora do talhão.', quando: 'Partida sem desperdício' },
    { id: 'agro_safra', nome: 'Safra de Ouro', raridade: 'lendaria', desenho: 'agro_safra', frase: 'Dose certa, voo rápido e nenhum desperdício: colheita perfeita!', quando: 'Faça um PERFEITO! (3 estrelas)' },
  ];
  const Figurinhas = MG.Colecao('trivento-figurinhas-agro', FIGURINHAS);

  /* ================================================================ abrir e fechar */
  function abrir(jogo) {
    game = jogo || DL.game || null;
    aberto = true;
    if (!conteudo) { conteudo = document.createElement('div'); conteudo.id = 'agroConteudo'; conteudo.hidden = true; document.body.appendChild(conteudo); painel = MG.PainelHTML(conteudo); }
    MG.abrir(game, telaInicio(), { rotulo: 'Minigame de Agronomia', placar: 0, base: [600, 660, 330, 370], aoFechar: aoFechar });
  }
  function aoFechar() { aberto = false; sim = null; teclas.clear(); toque = null; window.removeEventListener('keyup', soltaTecla, true); }
  function mostrar(html) { conteudo.innerHTML = html; painel.topo(); }

  // o layout das telas com cena: a lavoura à esquerda, o painel (HTML desenhado em pixel) à direita
  function LC() {
    if (U.emPe) { const ch = Math.round((U.H - ALT) * 0.36); return { cena: [6, ALT + 6, U.W - 12, ch], painel: [6, ALT + 10 + ch, U.W - 12, U.H - ALT - 16 - ch] }; }
    const cw = Math.round(U.W * 0.47);
    return { cena: [6, ALT + 6, cw, U.H - ALT - 12], painel: [cw + 12, ALT + 6, U.W - cw - 18, U.H - ALT - 12] };
  }
  function moldura(g, r) { const [x, y, w, h] = r; R(g, x - 2, y - 2, w + 4, h + 4, COR.contorno); }
  // uma tela "cena + painel": o painel é o HTML de agora; cena(g, r, t) desenha a esquerda
  function telaComPainel(titulo, cena, extra) {
    let segura = false;
    return Object.assign({
      titulo,
      draw(g, t) {
        Px().dither(g, 0, 0, U.W, U.H, '#24304e', '#202a45');
        const Lo = LC();
        moldura(g, Lo.cena); cena(g, Lo.cena, t);
        const [px, py, pw, ph] = Lo.painel;
        MG.caixa(g, px, py, pw, ph, COR.creme);
        painel.draw(g, px + 5, py + 5, pw - 8, ph - 10, t);
      },
      toque(tipo, x, y) {
        if (tipo === 'down') { segura = painel.toque('down', x, y); return; }
        if (segura) { painel.toque(tipo, x, y); if (tipo === 'up' || tipo === 'cancel') segura = false; }
      },
      roda(dy, x, y) { return MG.dentro(x, y, LC().painel) ? painel.roda(dy) : false; },
      tecla(ev) { if (ev.key === 'Enter' && !ev.repeat) { const b = painel.principal(); if (b) { MG.SOM.clique(); b.click(); return true; } } return false; },
    }, extra || {});
  }

  /* ================================================================ início (instruções da fase 1) */
  function telaInicio() {
    mostrar(`
      <h3>Você é o agrônomo da fazenda-escola.</h3>
      <p>As plantas daninhas estão competindo com as lavouras. Prepare o herbicida na medida certa e aplique com o drone.</p>
      <ol>
        <li><b>Fase 1 · Dose</b> Leia a ficha técnica e coloque no tanque a quantidade certa de herbicida. São 3 rodadas.</li>
        <li><b>Fase 2 · Drone</b> Pilote o drone e pulverize só os talhões marcados, sem desperdiçar calda.</li>
      </ol>
      <p class="agro__obs">Não precisa saber agronomia: a ficha mostra a conta e o medidor avisa se a dose está boa.</p>
      <button type="button" id="agroIr" data-primario>Começar a Fase 1</button>
      <button type="button" id="agroVerRanking">Ranking</button>
      <button type="button" id="agroVerFig">Figurinhas ${Figurinhas.total()}/${FIGURINHAS.length}</button>`);
    $('agroIr').onclick = novaPartida;
    $('agroVerRanking').onclick = () => MG.ir(telaRanking());
    $('agroVerFig').onclick = () => MG.ir(telaAlbum());
    return telaComPainel([TITULO + ' · Agronomia', TITULO], (g, r, t) => {
      // a lavoura crescendo em loop (semente → broto → planta → fruto)
      const k = (t * 0.25) % 1.4;
      A().cena(g, r[0], r[1], r[2], r[3], t, { cultura: 'soja', estagio: 3, cresce: Math.min(1, k), saude: 'ok', ceu: 'sol', balanca: k > 1 ? 1 : 0 });
    });
  }

  function novaPartida() {
    partida = L.montarPartida();
    resultados = [];
    rodada = 0;
    servidor = DL.Desafios ? DL.Desafios.iniciarMinigame(ID) : Promise.resolve(null);
    MG.ir(telaRodada());
  }

  /* ================================================================ fase 1 · rodadas de dose */
  function telaRodada() {
    const r = partida.rodadas[rodada];
    const ideal = L.doseIdeal(r);
    const maxProduto = Math.ceil(r.max * 1.6 * r.area);
    escolha = { produtoL: 0, caldaHa: 15, ajuda: false, dica: false };
    const talhoes = r.talhoes ? ` (talhões ${r.talhoes.join(' e ')})` : '';
    mostrar(`
      <span class="agro__etapa">Fase 1 · Rodada ${rodada + 1} de ${partida.rodadas.length}</span>
      <h4>Ficha técnica</h4>
      <dl>
        <div><dt>Cultura</dt><dd>${esc(r.cultura)}${esc(talhoes)}</dd></div>
        <div><dt>Planta daninha</dt><dd>${esc(r.alvo)}</dd></div>
        <div><dt>Herbicida</dt><dd>${esc(r.produto)}</dd></div>
        <div><dt>Dose recomendada</dt><dd>${fmt(r.doseHa, 1)} L/ha</dd></div>
        <div><dt>Faixa da bula</dt><dd>${fmt(r.min, 1)} a ${fmt(r.max, 1)} L/ha</dd></div>
        <div><dt>Área do talhão</dt><dd>${fmt(r.area, 0)} ha</dd></div>
      </dl>
      <p class="agro__obs">${esc(r.nota)}${r.missao ? ' Esta é a calda que vai no drone na Fase 2.' : ''}</p>
      <div class="agro__passo">
        <h4>1 · Quanto herbicida vai no tanque?</h4>
        <p>Dose recomendada × área = ${fmt(r.doseHa, 1)} L/ha × ${fmt(r.area, 0)} ha = ?</p>
        <div class="agro__ajuste">
          <button type="button" class="agro__passinho" data-alvo="produto" data-d="-0.5" aria-label="Menos 0,5 litro">−</button>
          <input type="range" id="agroProduto" min="0" max="${maxProduto}" step="0.5" value="0" aria-label="Herbicida no tanque (litros)">
          <button type="button" class="agro__passinho" data-alvo="produto" data-d="0.5" aria-label="Mais 0,5 litro">+</button>
          <label class="agro__campo"><input type="text" inputmode="decimal" id="agroProdutoN" value="0"><span>L</span></label>
        </div>
      </div>
      <div class="agro__passo">
        <h4>2 · Quanta água (calda) por hectare?</h4>
        <p>Drones aplicam pouca água: o ideal fica entre ${C.CALDA_MIN} e ${C.CALDA_MAX} L/ha.</p>
        <div class="agro__ajuste">
          <button type="button" class="agro__passinho" data-alvo="calda" data-d="-1" aria-label="Menos 1 litro por hectare">−</button>
          <input type="range" id="agroCalda" min="5" max="30" step="1" value="15" aria-label="Calda por hectare (L/ha)">
          <button type="button" class="agro__passinho" data-alvo="calda" data-d="1" aria-label="Mais 1 litro por hectare">+</button>
          <label class="agro__campo"><input type="text" inputmode="decimal" id="agroCaldaN" value="15"><span>L/ha</span></label>
        </div>
      </div>
      <ul class="agro__valores">
        <li><span>Dose por hectare</span> <b id="agroVDose">0 L/ha</b></li>
        <li><span>Calda total</span> <b id="agroVCalda">0 L</b></li>
        <li><span>Concentração</span> <b id="agroVConc">0%</b></li>
      </ul>
      <p class="agro__aviso" id="agroAviso"></p>
      <div class="agro__ajuda" id="agroAjudaTexto" hidden>
        <p>Para cada hectare vão ${fmt(r.doseHa, 1)} L. O talhão tem ${fmt(r.area, 0)} hectares. Então multiplique: ${fmt(r.doseHa, 1)} × ${fmt(r.area, 0)}. Ajuste até o ponteiro ficar na marca laranja do medidor.</p>
        <button type="button" id="agroResposta">Mostrar a resposta (a rodada passa a valer no máximo ${C.AJUDA_MAX})</button>
      </div>
      <button type="button" id="agroAjuda">Me ajuda</button>
      <button type="button" id="agroConfirmar" data-primario>Confirmar dose</button>`);

    const prod = $('agroProduto'), prodN = $('agroProdutoN'), calda = $('agroCalda'), caldaN = $('agroCaldaN');
    const limitar = (v, min, max, passo) => Math.max(min, Math.min(max, Math.round(v / passo) * passo));
    function atualizar(origem) {
      if (origem !== 'texto') { prodN.value = fmtL(escolha.produtoL); caldaN.value = fmt(escolha.caldaHa, 0); }
      prod.value = escolha.produtoL; calda.value = escolha.caldaHa;
      const f = L.formulacao({ produtoL: escolha.produtoL, caldaHa: escolha.caldaHa, area: r.area });
      $('agroVDose').textContent = fmt(f.doseHa, 2) + ' L/ha';
      $('agroVCalda').textContent = fmtL(f.caldaTotal) + ' L';
      $('agroVConc').textContent = fmt(f.concentracao, 1) + '%';
      const aviso = L.avisoDose(r, f.doseHa), ac = L.avisoCalda(escolha.caldaHa);
      const el = $('agroAviso');
      let txt = '', tipo = '';
      if (escolha.produtoL <= 0) { txt = 'Comece colocando o herbicida no tanque (passo 1).'; tipo = ''; }
      else if (aviso !== 'ok') { txt = AVISOS_DOSE[aviso]; tipo = 'is-ruim'; }
      else if (ac !== 'ok') { txt = AVISOS_CALDA[ac]; tipo = 'agro__obs'; }
      else { txt = 'Dose dentro da faixa da bula.'; tipo = 'is-bom'; }
      el.textContent = txt;
      el.className = 'agro__aviso ' + tipo;
      // a lavoura reage na hora: sem herbicida (sementes), abaixo (daninhas), acima (murcha), certa (saudável)
      const antes = cenaEstado && cenaEstado.saude;
      cenaEstado = { cultura: CULTURA(r.cultura), doseHa: f.doseHa, caldaHa: escolha.caldaHa, aviso, calda: ac,
        estagio: escolha.produtoL <= 0 ? 1 : 2, saude: escolha.produtoL <= 0 ? 'daninha' : aviso === 'abaixo' ? 'daninha' : aviso === 'acima' ? 'murcha' : 'ok',
        ceu: ac === 'alta' ? 'chuva' : ac === 'baixa' ? 'sol' : escolha.produtoL > 0 && aviso !== 'ok' ? 'nuvem' : 'sol', balanca: aviso === 'ok' && escolha.produtoL > 0 ? 0.6 : 0 };
      if (antes && antes !== cenaEstado.saude) { if (cenaEstado.saude === 'murcha') MG.SOM.murcha(); else if (cenaEstado.saude === 'ok') MG.SOM.brota(); }
    }
    prod.oninput = () => { escolha.produtoL = +prod.value; atualizar(); };
    calda.oninput = () => { escolha.caldaHa = +calda.value; atualizar(); };
    prodN.oninput = () => { const v = lerNumero(prodN.value); if (v != null) { escolha.produtoL = Math.max(0, Math.min(maxProduto, v)); atualizar('texto'); } };
    caldaN.oninput = () => { const v = lerNumero(caldaN.value); if (v != null) { escolha.caldaHa = Math.max(5, Math.min(30, v)); atualizar('texto'); } };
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
      $('agroResposta').outerHTML = `<p class="is-bom">Resposta: ${fmt(r.doseHa, 1)} × ${fmt(r.area, 0)} = ${fmtL(ideal)} L</p>`;
      atualizar();
    };
    $('agroConfirmar').onclick = confirmarDose;
    cenaEstado = null;
    atualizar();
    return telaComPainel(['Fase 1 · Dose · Rodada ' + (rodada + 1) + '/' + partida.rodadas.length, 'Dose ' + (rodada + 1) + '/' + partida.rodadas.length], (g, rc, t) => {
      const [x, y, w, h] = rc, gh = 34;
      A().cena(g, x, y, w, h - gh, t, cenaEstado || {});
      medidorDose(g, [x, y + h - gh, w, gh], r, cenaEstado ? cenaEstado.doseHa : 0);
    });
  }
  // o medidor da dose (na cena): pouco · faixa da bula · demais; a marca laranja é a dose recomendada
  function medidorDose(g, rc, r, dose) {
    const [x, y, w, h] = rc, esc0 = r.max * 1.6, k = (v) => Math.max(0, Math.min(1, v / esc0));
    R(g, x, y, w, h, '#16212e');
    const bx = x + 8, bw = w - 16, by = y + 12;
    R(g, bx - 1, by - 1, bw + 2, 10, COR.contorno);
    R(g, bx, by, Math.round(bw * k(r.min)), 8, '#e8c860');
    R(g, bx + Math.round(bw * k(r.min)), by, Math.round(bw * (k(r.max) - k(r.min))), 8, '#3fae5a');
    R(g, bx + Math.round(bw * k(r.max)), by, bw - Math.round(bw * k(r.max)), 8, '#d8433b');
    R(g, bx, by, bw, 2, 'rgba(255,255,255,0.3)');
    const rx = bx + Math.round(bw * k(r.doseHa)); R(g, rx - 1, by - 3, 3, 14, '#ED721B');
    const px = bx + Math.round(bw * k(dose)); R(g, px - 3, by + 9, 7, 2, COR.branco); R(g, px - 2, by + 11, 5, 1, COR.branco); R(g, px - 1, by + 12, 3, 1, COR.branco); R(g, px, by - 2, 1, 12, COR.branco);
    escreve(g, 'pouco', bx, y + 1, '#e8c860'); escreve(g, 'faixa da bula', bx + bw / 2, y + 1, '#9ee6a6', { alinha: 'c' }); escreve(g, 'demais', bx + bw, y + 1, '#ff9a8a', { alinha: 'd' });
  }

  function confirmarDose() {
    const r = partida.rodadas[rodada];
    const av = L.avaliarRodada(r, escolha);
    resultados[rodada] = Object.assign({ rodada: r, escolha: Object.assign({}, escolha) }, av);
    if (av.pontos >= 80) MG.SOM.estrela(); else MG.SOM.clique();
    MG.ir(telaRetorno(resultados[rodada]));
  }

  function telaRetorno(res) {
    const r = res.rodada, ultimaRodada = rodada >= partida.rodadas.length - 1;
    const d = res.desvio;
    const titulo = res.pontos === 100 ? 'Dose exata!' : res.pontos >= 80 ? 'Muito perto!' : res.pontos >= 40 ? 'Quase lá' : 'Errou a mão';
    const desvio = Math.abs(d) < 0.05 ? 'na medida certa' : `${fmt(Math.abs(d), 1)}% ${d > 0 ? 'a mais' : 'a menos'}`;
    const f = res.formulacao;
    mostrar(`
      <span class="agro__etapa">Fase 1 · Rodada ${rodada + 1} de ${partida.rodadas.length}</span>
      <h3>${titulo} +${res.pontos} pontos</h3>
      <dl>
        <div><dt>Dose certa</dt><dd>${fmt(r.doseHa, 1)} L/ha × ${fmt(r.area, 0)} ha = ${fmtL(res.ideal)} L</dd></div>
        <div><dt>Você colocou</dt><dd>${fmtL(res.escolha.produtoL)} L (${desvio})</dd></div>
        <div><dt>Calda</dt><dd>${fmt(res.escolha.caldaHa, 0)} L/ha × ${fmt(r.area, 0)} ha = ${fmtL(f.caldaTotal)} L · concentração ${fmt(f.concentracao, 1)}%</dd></div>
      </dl>
      ${res.aviso !== 'ok' ? `<p class="is-ruim">${esc(AVISOS_DOSE[res.aviso])}</p>` : ''}
      ${res.calda !== 'ok' ? `<p class="agro__obs">${esc(AVISOS_CALDA[res.calda])}</p>` : ''}
      ${res.escolha.ajuda ? `<p class="agro__obs">Você viu a resposta: a rodada valeu no máximo ${C.AJUDA_MAX}.</p>` : ''}
      <button type="button" id="agroSeguir" data-primario>${ultimaRodada ? 'Ir para a Fase 2' : 'Próxima rodada'}</button>`);
    $('agroSeguir').onclick = () => { if (ultimaRodada) MG.ir(telaBriefing()); else { rodada++; MG.ir(telaRodada()); } };
    MG.placar.soma(res.pontos);
    // a reação: acerto → brota (até o fruto) e balança; erro → murcha e amarela
    const bom = res.pontos >= 80, ruim = res.pontos < 40;
    const e = { cultura: CULTURA(r.cultura), estagio: bom ? 3 : 2, saude: ruim ? (res.aviso === 'abaixo' ? 'daninha' : 'murcha') : 'ok', ceu: res.calda === 'alta' ? 'chuva' : ruim ? 'nuvem' : 'sol', balanca: bom ? 9 : 0 };
    let t0 = null;
    if (bom) setTimeout(() => { if (aberto) MG.SOM.brota(); }, 300); else if (ruim) setTimeout(() => { if (aberto) MG.SOM.murcha(); }, 300);
    return telaComPainel(['Rodada ' + (rodada + 1) + ' · ' + titulo, titulo], (g, rc, t) => {
      if (t0 == null) t0 = t;
      const k = Math.min(1, (t - t0) / 1.6);
      A().cena(g, rc[0], rc[1], rc[2], rc[3], t, Object.assign({ cresce: bom ? k : 1 }, e));
      // o selo dos pontos em cima da cena
      MG.caixa(g, rc[0] + 6, rc[1] + 6, 58, 22, bom ? COR.verdeC : ruim ? COR.vermelhoC : COR.amarelo);
      escreve(g, '+' + res.pontos, rc[0] + 35, rc[1] + 13, COR.tinta, { alinha: 'c' });
    });
  }

  /* ================================================================ fase 2 · instruções */
  function missaoAtual() {
    const res = resultados[partida.rodadas.length - 1];
    const caldaHa = res.escolha.caldaHa;
    return { alvos: partida.missao.alvos, areaHa: partida.missao.areaHa, caldaHa, tanqueL: L.tanqueDaMissao(caldaHa, partida.missao.areaHa) };
  }
  function telaBriefing() {
    const m = missaoAtual();
    mostrar(`
      <span class="agro__etapa">Fase 2 · Aplicação com drone</span>
      <h4>Missão: pulverizar os talhões ${m.alvos.join(' e ')}</h4>
      <p>Pastagem com picão-preto, ${fmt(m.areaHa, 0)} ha, marcados em laranja.</p>
      <p>Tanque: ${fmtL(m.tanqueL)} L de calda (${fmt(m.caldaHa, 0)} L/ha × ${fmt(m.areaHa, 0)} ha + ${Math.round(C.MARGEM_TANQUE * 100)}% de margem para manobras).</p>
      <ul>
        <li>Setas ou W A S D: pilotar. Espaço: liga e desliga o bico.</li>
        <li>No toque: segure o dedo no mapa para o drone ir até lá; o botão Bico liga a calda.</li>
        <li>Cubra ${Math.round(C.COBERTURA_META * 100)}% dos talhões marcados: o cronômetro para sozinho.</li>
        <li>Desligue o bico fora deles, principalmente sobre o córrego (área de preservação).</li>
        <li>Não pare nem repasse com o bico ligado: isso desperdiça calda.</li>
        <li>Quanto mais rápido, maior o bônus. Tempo máximo: ${C.TEMPO_MAX} s.</li>
      </ul>
      <button type="button" id="agroDecolar" data-primario>Começar a missão</button>`);
    $('agroDecolar').onclick = () => MG.ir(telaVoo());
    return telaComPainel(['Fase 2 · Aplicação com drone', 'Fase 2 · Drone'], (g, rc, t) => {
      const [x, y, w, h] = rc, faz = A().fazenda(m.alvos, true);
      R(g, x, y, w, h, '#16212e');
      const k = Math.max(0.25, Math.min(w / W, h / H)), esc0 = k >= 1 ? 1 : 0.5, fw = W * esc0, fh = H * esc0;
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      g.imageSmoothingEnabled = false; g.drawImage(faz, Math.round(x + (w - fw) / 2), Math.round(y + (h - fh) / 2), fw, fh);
      const [hx, hy] = C.INICIO;
      A().drone(g, x + (w - fw) / 2 + hx * esc0, y + (h - fh) / 2 + hy * esc0 - 3 * Math.sin(t * 3), 0, t, false, 1);
      g.restore();
    });
  }

  /* ================================================================ fase 2 · voo */
  function telaVoo() {
    const m = missaoAtual();
    sim = L.criarMissao(m);
    cobertura = MG.mk(sim.GW, sim.GH);
    covDados = cobertura.getContext('2d').createImageData(sim.GW, sim.GH);
    covSujo = false;
    alerta = { texto: '', ate: 0, tipo: '' }; parado = 0; avisos = {}; particulas = []; rumo = 0; toque = null; teclas.clear();
    window.addEventListener('keyup', soltaTecla, true);
    let fimEm = null;
    // o layout: o mapa (1:1 quando cabe; senão pela metade) e o painel de instrumentos
    const Lv = () => {
      const esc0 = U.W - 12 >= W + 108 && U.H - ALT - 10 >= H ? 1 : 0.5, mw = W * esc0, mh = H * esc0;
      if (U.emPe) return { esc: esc0, mapa: [Math.round((U.W - mw) / 2), ALT + 6, mw, mh], hud: [6, ALT + 12 + mh, U.W - 12, U.H - ALT - 18 - mh] };
      return { esc: esc0, mapa: [6, ALT + 6, mw, mh], hud: [12 + mw, ALT + 6, U.W - mw - 18, U.H - ALT - 12] };
    };
    const bico = new MG.Botao({ rotulo: 'Bico', icone: 'play', cor: COR.azulC, principal: true, semClique: true, r: () => { const [x, y, w, h] = Lv().hud; return U.emPe ? [x, y + h - 26, Math.floor(w / 2) - 2, 22] : [x, y + h - 52, w, 22]; }, acao: () => alternarBico() });
    const encerrar = new MG.Botao({ rotulo: 'Encerrar', icone: 'xis', cor: COR.creme, r: () => { const [x, y, w, h] = Lv().hud; return U.emPe ? [x + Math.floor(w / 2) + 2, y + h - 26, Math.ceil(w / 2) - 2, 22] : [x, y + h - 26, w, 22]; }, acao: () => { if (sim && !sim.fim) sim.encerrar('encerrou'); } });
    return {
      titulo: ['Fase 2 · Drone · Talhões ' + m.alvos.join(' e '), 'Fase 2 · Drone'], botoes: [bico, encerrar],
      update(dt) {
        if (!sim) return;
        if (!sim.fim) passoVoo(dt, Lv());
        particulas = particulas.filter((p) => { p.vida -= dt; p.x += p.vx * dt; p.y += p.vy * dt; return p.vida > 0; });
        bico.rotulo = sim.bico ? 'Bico ligado' : 'Bico'; bico.cor = sim.bico ? COR.verdeC : COR.azulC;
        if (sim.fim && fimEm == null) {
          fimEm = 0; MG.SOM.motor(false);
          const txt = { meta: 'MISSÃO CONCLUÍDA!', tempo: 'TEMPO ESGOTADO!', calda: 'A CALDA ACABOU!', encerrou: 'MISSÃO ENCERRADA' }[sim.fim] || 'FIM!';
          MG.banner(txt, sim.fim === 'meta' ? COR.verde : COR.laranja, 1.3);
          if (sim.fim === 'meta') MG.SOM.vitoria(); else MG.SOM.derrota();
        }
        if (fimEm != null) { fimEm += dt; if (fimEm > 1.4 && fimEm - dt <= 1.4) MG.ir(telaFim()); }
      },
      draw(g, t) {
        Px().dither(g, 0, 0, U.W, U.H, '#24304e', '#202a45');
        if (!sim) return;
        const Lo = Lv();
        moldura(g, Lo.mapa);
        desenharVoo(g, Lo, t);
        desenharHud(g, Lo.hud, t);
      },
      toque(tipo, x, y) {
        const Lo = Lv(), [mx, my, mw, mh] = Lo.mapa, p = { x: (x - mx) / Lo.esc, y: (y - my) / Lo.esc };
        if (tipo === 'down') { if (MG.dentro(x, y, Lo.mapa)) toque = p; return; }
        if (tipo === 'move') { if (toque) toque = { x: Math.max(0, Math.min(W, p.x)), y: Math.max(0, Math.min(H, p.y)) }; return; }
        if (tipo === 'up' || tipo === 'cancel') toque = null;
        void mw; void mh;
      },
      tecla(ev) {
        if (DIR[ev.code]) { teclas.add(ev.code); return true; }
        if (ev.code === 'Space') { if (!ev.repeat) alternarBico(); return true; }
        return false;
      },
      sair() { teclas.clear(); toque = null; MG.SOM.motor(false); window.removeEventListener('keyup', soltaTecla, true); },
    };
  }
  function soltaTecla(ev) { if (DIR[ev.code]) { teclas.delete(ev.code); } }

  function alternarBico() {
    if (!sim || sim.fim) return;
    if (sim.tanque <= 0) return avisar('O tanque está vazio.', 'alerta');
    sim.ligar();
    if (sim.bico) MG.SOM.testa(); else MG.SOM.para();
  }
  function avisar(texto, tipo, segundos) { alerta = { texto, tipo: tipo || 'info', ate: performance.now() + (segundos || 1.6) * 1000 }; }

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
  function passoVoo(dt) {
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
    const vel = Math.hypot(sim.vx, sim.vy);
    parado = sim.bico && vel < 8 ? parado + dt : 0;
    if (parado > 0.5) avisar('Drone parado com o bico ligado: desperdício de calda!', 'alerta');
    if (!avisos.pouca && sim.tanque0 && sim.tanque / sim.tanque0 < 0.15 && antesTanque > 0) { avisos.pouca = true; avisar('Calda acabando!', 'info', 2); }
    for (const id of sim.alvos) {
      if (!avisos[id] && sim.coberturaTalhao(id) >= C.COBERTURA_META) { avisos[id] = true; avisar('Talhão ' + id + ' pulverizado!', 'ok', 1.8); MG.SOM.estrela(); }
    }
    if (vel > 5) rumo = Math.atan2(sim.vy, sim.vx) + Math.PI / 2;
    MG.SOM.motor(true, Math.min(1, 0.35 + vel / 120));
    if (sim.bico) for (let i = 0; i < 3; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * C.RAIO;
      particulas.push({ x: sim.x + Math.cos(a) * r * 0.4, y: sim.y + Math.sin(a) * r * 0.4, vx: Math.cos(a) * r * 2.4, vy: Math.sin(a) * r * 2.4, vida: 0.35 });
    }
  }
  function desenharVoo(g, Lo, t) {
    const [x, y, w, h] = Lo.mapa, e = Lo.esc;
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.imageSmoothingEnabled = false;
    g.drawImage(A().fazenda(sim.alvos, false), x, y, w, h);
    if (covSujo) { cobertura.getContext('2d').putImageData(covDados, 0, 0); covSujo = false; }
    g.drawImage(cobertura, x, y, w, h);
    g.translate(x, y); g.scale(e, e);
    for (const id of sim.alvos) if (sim.coberturaTalhao(id) < C.COBERTURA_META) A().contornoAlvo(g, L.talhao(id), t);
    // a faixa de aplicação (um anel de pixels) e as gotinhas
    const n = 26;
    for (let i = 0; i < n; i++) { if (!sim.bico && i % 2) continue; const a = (i / n) * Math.PI * 2; R(g, sim.x + Math.cos(a) * C.RAIO, sim.y + Math.sin(a) * C.RAIO, 1, 1, sim.bico ? '#c8f0ff' : 'rgba(255,255,255,0.8)'); }
    for (const p of particulas) { g.globalAlpha = Math.max(0, p.vida / 0.35) * 0.9; R(g, p.x, p.y, 1, 1, '#c8ecff'); }
    g.globalAlpha = 1;
    A().drone(g, sim.x, sim.y, rumo, t, sim.bico, sim.tanque0 ? sim.tanque / sim.tanque0 : 0);
    g.restore();
    // o aviso (embaixo do mapa)
    if (alerta.texto && performance.now() < alerta.ate) {
      const cor = alerta.tipo === 'ok' ? COR.verdeC : alerta.tipo === 'alerta' ? COR.vermelhoC : COR.creme;
      const ls = MG.quebra(MG.limpaTexto(alerta.texto), w - 24, 1).slice(0, 2), hh = ls.length * 10 + 8, yy = y + h - hh - 4;
      MG.caixa(g, x + 6, yy, w - 12, hh, cor, { sombra: false });
      ls.forEach((l, i) => escreve(g, l, x + w / 2, yy + 4 + i * 10, COR.tinta, { alinha: 'c' }));
    }
  }
  function desenharHud(g, r, t) {
    const [x, y, w] = r;
    MG.caixa(g, x, y, w, r[3], COR.creme);
    let yy = y + 6;
    const urg = C.TEMPO_MAX - sim.tempo <= 10 && Math.floor(t * 3) % 2;
    MG.icone(g, 'relogio', x + 5, yy - 1); escreve(g, fmtS(sim.tempo), x + 20, yy + 2, urg ? COR.vermelhoE : COR.tinta); yy += 16;
    const barra = (rot, v, meta, cor) => {
      escreve(g, rot, x + 5, yy, COR.cinzaE); yy += 10;
      R(g, x + 5, yy, w - 10, 7, COR.contorno); R(g, x + 6, yy + 1, w - 12, 5, COR.cremeE); R(g, x + 6, yy + 1, Math.round((w - 12) * Math.max(0, Math.min(1, v))), 5, cor);
      if (meta != null) R(g, x + 6 + Math.round((w - 12) * meta), yy - 1, 1, 9, COR.tinta);
      yy += 11;
    };
    const cob = sim.cobertura(), tq = sim.tanque0 ? sim.tanque / sim.tanque0 : 0;
    barra('Cobertura ' + Math.floor(cob * 100) + '%', cob, C.COBERTURA_META, COR.verde);
    barra('Tanque ' + fmtL(sim.tanque) + ' L', tq, null, tq < 0.15 ? COR.vermelho : COR.azul);
    escreve(g, 'Bico: ' + (sim.bico ? 'ligado' : 'desligado'), x + 5, yy, sim.bico ? COR.verdeE : COR.cinzaE); yy += 13;
    for (const id of sim.alvos) { if (yy > r[1] + r[3] - (U.emPe ? 34 : 60)) break; escreve(g, 'Talhão ' + id + ': ' + Math.floor(sim.coberturaTalhao(id) * 100) + '%', x + 5, yy, COR.tinta); yy += 11; }
  }

  /* ================================================================ resultado (3 critérios, medalha, figurinha) + ranking */
  function telaFim() {
    const st = sim.estatisticas();
    const f2 = L.pontosFase2(st);
    const final = L.pontuacaoFinal({ rodadas: resultados, fase2: f2, tempo: st.tempo });
    // os critérios (a pontuação é a de sempre; as estrelas só leem o que já foi medido)
    const certas = resultados.filter((x) => x.pontos >= 80).length, talh = sim.alvos.filter((id) => sim.coberturaTalhao(id) >= C.COBERTURA_META).length;
    const saudaveis = certas + talh, total = resultados.length + sim.alvos.length;
    const rapido = !!f2.completa && final.bonus >= C.PTS_TEMPO / 2;
    const limpo = !f2.penalidades.length && resultados.every((x) => x.aviso === 'ok');
    const linhas = [
      { icone: 'estrela', nome: 'Colheita', valor: saudaveis + '/' + total, ok: !!f2.completa },
      { icone: 'relogio', nome: 'Velocidade', valor: f2.completa ? MG.minSeg(st.tempo * 1000) : 'sem tempo', ok: rapido },
      { icone: 'estrela', nome: 'Sem desperdício', valor: limpo ? 'perfeito!' : (f2.penalidades.length + resultados.filter((x) => x.aviso !== 'ok').length) + ' erros', ok: limpo },
    ];
    const est = 1 + (rapido ? 1 : 0) + (limpo && f2.completa ? 1 : 0);
    const antes = MG.melhor(ID), nivelAntes = MG.nivel();
    const recorde = !antes || final.total > antes.xp;
    MG.salvaResultado({ minigame: ID, fase: 0, tempo_ms: st.tempo * 1000, estrelas: est, xp: final.total });
    MG.gravaMelhor(ID, { estrelas: est, xp: final.total, tempo_ms: st.tempo * 1000 });
    // a figurinha: a primeira nova que ele merece (a de ouro só com 3 estrelas)
    const cands = [est === 3 && 'agro_safra', f2.completa && 'agro_drone', limpo && 'agro_trator', certas === resultados.length && 'agro_gota', 'agro_broto'].filter(Boolean);
    const fid = cands.find((x) => !Figurinhas.tem(x)) || cands[0], figura = FIGURINHAS.find((f) => f.id === fid), nova = Figurinhas.ganha(fid);
    const rodape = [{ texto: 'Agronomia · ' + final.total + ' pts · ' + (recorde ? 'RECORDE!' : 'recorde ' + antes.xp), cor: recorde ? Px().c('h') : COR.tinta, ponto: COR.verde }];
    const avisos = [{ texto: 'Dose ' + final.fase1 + ' + drone ' + final.fase2 + ' + tempo ' + final.bonus + (f2.completa ? '' : ' (missão não concluída: sem bônus)'), cor: COR.cinzaE }];
    const salvo = { texto: 'Salvando sua pontuação…', cor: COR.azulE };
    avisos.push(salvo);
    if (!Figurinhas.tem('agro_safra') && est < 3) avisos.push({ texto: 'Figurinha LENDÁRIA: só no PERFEITO! (3 estrelas)', cor: Px().c('e') });
    if (DL.Desafios) {
      Promise.resolve().then(() => DL.Desafios.registrarMinigame(ID, final.total, servidor, final.tempo)).then((res) => {
        if (res && res.motivo === 'recorde') { salvo.texto = 'Novo recorde! +' + res.ganho + ' pontos no ranking geral (tecla R).'; if (game && game.toast) game.toast('+' + res.ganho + ' pts · Agronomia', 'ok'); }
        else if (res && res.motivo === 'sem-recorde') { const rj = res.recordeJogo; salvo.texto = res.melhorouJogo ? 'Novo recorde no ranking do minigame!' : rj ? 'Seu recorde continua ' + rj.pontos + ' pontos.' : 'Pontuação registrada.'; }
        else if (res && res.motivo === 'sem-perfil') salvo.texto = 'Sem cadastro, a pontuação não entra no ranking (tecla R: Cadastrar).';
        else salvo.texto = 'Sem conexão com o servidor: a pontuação não foi registrada.';
      }).catch((e) => { console.warn('[Trivento] registrar agro_drone', e); salvo.texto = 'Sem conexão: a pontuação não foi registrada.'; });
    } else salvo.texto = 'Pontuação registrada neste aparelho.';
    return MG.telaResultado({ titulo: ['Resultado · ' + TITULO, 'Resultado'], linhas, estrelas: est, rodape, avisos, ganho: final.total - MG.placar.valor, unidade: 'pts', nivelAntes, nivelDepois: MG.nivel(),
      continuar: () => MG.ir(MG.telaFigurinha({ figura, nova, botoes: [
        { rotulo: 'Jogar de novo', icone: 'play', principal: true, acao: () => { MG.placar.zera(0); novaPartida(); } },
        { rotulo: 'Voltar à sala', icone: 'voltar', acao: () => MG.fechar() },
      ] })) });
  }
  function telaRanking() {
    return MG.telaRanking({ titulo: 'Ranking · ' + TITULO, voltar: () => MG.ir(telaInicio()), fmtTempo: fmtS,
      abas: [{ id: 'agro', nome: 'Agronomia', desc: 'Melhor partida de cada jogador. Empate: menor tempo.', carregar: () => (DL.Ranking && DL.Ranking.listarMinigame ? DL.Ranking.listarMinigame(ID) : Promise.resolve([])) }] });
  }
  function telaAlbum() {
    return MG.telaAlbum({ titulo: 'Figurinhas da Agronomia', colecao: Figurinhas, voltar: () => MG.ir(telaInicio()), falta: (it) => it.quando,
      grupos: [{ nome: 'Lavoura', sub: 'dose e drone', itens: FIGURINHAS.slice(0, 4) }, { nome: 'Lendária', sub: 'só no PERFEITO!', itens: FIGURINHAS.slice(4) }] });
  }

  // o nível do jogador conta a melhor nota (estrelas) da Agronomia
  MG.registraEstrelas(() => (MG.melhor(ID) || {}).estrelas || 0);
  DL.AgroUI = { figurinhas: Figurinhas, FIGURINHAS, sim: () => sim, aberto: () => aberto, partida: () => partida, resultados: () => resultados }; // (para os testes)
  window.addEventListener('blur', () => teclas.clear());
})();
