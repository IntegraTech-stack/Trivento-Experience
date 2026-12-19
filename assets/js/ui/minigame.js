/* Trivento Experience — BASE COMUM dos minigames dos cursos.

   Cada curso registra o seu jogo em DL.Minigames[id] e a sala chama DL.Minigame.abrir(id, game).
   A base cuida de: janela, tela de início (instruções), loop, tempo, teclado, toque, barra de ferramentas,
   tela de resultado e envio da pontuação (DL.Desafios.iniciarMinigame / registrarMinigame).

   Contrato de um minigame:
     DL.Minigames.meu_jogo = {
       titulo, curso,                 // curso = id de DL.Cursos
       duracao,                       // segundos
       largura, altura,               // tamanho do canvas em "pixels de arte" (é ampliado sem borrar)
       instrucoes,                    // HTML curto da tela de início
       ferramentas: [{ id, rotulo, icone, tecla }],   // opcional: barra de botões (tecla = '1', '2'...)
       criar(api) → {                 // api: { ferramenta(), largura, altura }
         update(dt), draw(g, t),
         tocar(x, y),                 // clique/toque em coordenadas do canvas
         tecla(acao),                 // 'cima' | 'baixo' | 'esquerda' | 'direita' | 'acao'
         pontos(),                    // pontuação atual (HUD)
         resultado() → { pontos, linhas: [texto], dica }
       }
     }
   A pontuação final vale como RECORDE do jogador naquele minigame (pode jogar de novo para melhorar).
   Para pontuar, o id precisa estar no CATALOGO de desafios.js e numa migration (ver o passo a passo lá).

   Minigame com janela própria (várias fases, formulários...): registre DL.Minigames[id] = { titulo, curso, abrir(game), aberto() }
   e cuide da tela e da pontuação nele mesmo (ex.: minigames/drone/ e minigames/agronomia/). */
(function () {
  'use strict';
  const DL = window.DL;
  DL.Minigames = DL.Minigames || {};
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const HTML = `
  <div id="minigamePanel" class="panel" role="dialog" aria-modal="true" aria-labelledby="minigameTitulo">
    <section class="panel__box minigame">
      <header class="panel__head">
        <div><span id="minigameCurso" class="cadastro__marca"></span><h2 id="minigameTitulo"></h2></div>
        <button id="minigameFechar" class="btn btn--ghost" type="button">Fechar <kbd>Esc</kbd></button>
      </header>
      <div class="minigame__hud" aria-live="off">
        <span>⏱ <b id="minigameTempo">60</b>s</span>
        <span>Pontos <b id="minigamePontos">0</b></span>
        <span id="minigameRecorde"></span>
      </div>
      <div class="minigame__palco">
        <canvas id="minigameCanvas"></canvas>
        <div id="minigameInicio" class="minigame__tela">
          <div id="minigameInstrucoes" class="minigame__instrucoes"></div>
          <button id="minigameComecar" class="btn" type="button">Começar <kbd>Enter</kbd></button>
        </div>
        <div id="minigameFim" class="minigame__tela" hidden>
          <h3 id="minigameFimTitulo">Fim de jogo!</h3>
          <p class="minigame__total"><b id="minigameFimPontos">0</b> pontos</p>
          <ul id="minigameFimLinhas" class="minigame__linhas"></ul>
          <p id="minigameFimRanking" class="minigame__ranking"></p>
          <p id="minigameDica" class="minigame__dica"></p>
          <div class="minigame__acoes">
            <button id="minigameDeNovo" class="btn" type="button">Jogar de novo <kbd>Enter</kbd></button>
            <button id="minigameSair" class="btn btn--ghost" type="button">Voltar à sala</button>
          </div>
        </div>
      </div>
      <div id="minigameFerramentas" class="minigame__ferramentas" role="toolbar" aria-label="Ferramentas"></div>
    </section>
  </div>`;

  let painel, canvas, g, def, inst, game, raf = 0, ultimo = 0, restante = 0, fase = 'fechado', ferramenta = null, partida = null, idAtual = null;
  const $ = (id) => document.getElementById(id);

  function montar() {
    if (painel) return;
    document.body.insertAdjacentHTML('beforeend', HTML);
    painel = $('minigamePanel'); canvas = $('minigameCanvas'); g = canvas.getContext('2d');
    $('minigameFechar').onclick = fechar;
    $('minigameSair').onclick = fechar;
    $('minigameComecar').onclick = comecar;
    $('minigameDeNovo').onclick = comecar;
    canvas.addEventListener('pointerdown', (ev) => {
      if (fase !== 'jogo' || !inst || !inst.tocar) return;
      const r = canvas.getBoundingClientRect();
      inst.tocar((ev.clientX - r.left) * def.largura / r.width, (ev.clientY - r.top) * def.altura / r.height);
      ev.preventDefault();
    });
  }

  // cabe o canvas no palco sem distorcer (escala inteira quando dá, para o pixel art ficar nítido)
  function ajustar() {
    if (!painel || !def) return;
    const palco = canvas.parentElement.getBoundingClientRect();
    let k = Math.min(palco.width / def.largura, palco.height / def.altura);
    if (k >= 2) k = Math.floor(k);
    canvas.style.width = Math.floor(def.largura * k) + 'px';
    canvas.style.height = Math.floor(def.altura * k) + 'px';
  }
  window.addEventListener('resize', () => { if (fase !== 'fechado') ajustar(); });

  function escolher(id) {
    ferramenta = id;
    painel.querySelectorAll('.minigame__ferramenta').forEach((b) => b.classList.toggle('is-on', b.dataset.id === id));
  }

  function hudRecorde() {
    const r = DL.Desafios && DL.Desafios.recorde(idAtual);
    $('minigameRecorde').textContent = r ? 'Seu recorde ' + r : '';
  }

  function abrir(id, jogo) {
    const proprio = DL.Minigames[id];
    if (!proprio) throw new Error('Minigame não encontrado: ' + id);
    // minigame com janela própria (ex.: agro_drone): ele cuida de tudo, inclusive da pontuação
    if (typeof proprio.abrir === 'function') return proprio.abrir(jogo || DL.game);
    def = proprio;
    montar();
    idAtual = id; game = jogo || DL.game;
    canvas.width = def.largura; canvas.height = def.altura;
    $('minigameCurso').textContent = 'Desafio · ' + DL.nomeCurso(def.curso);
    $('minigameTitulo').textContent = def.titulo;
    $('minigameInstrucoes').innerHTML = def.instrucoes;
    $('minigameTempo').textContent = def.duracao;
    $('minigamePontos').textContent = '0';
    hudRecorde();
    const barra = $('minigameFerramentas');
    barra.innerHTML = (def.ferramentas || []).map((f) => `<button type="button" class="minigame__ferramenta" data-id="${esc(f.id)}">
      <span class="minigame__icone" aria-hidden="true">${f.icone}</span><span>${esc(f.rotulo)}</span>${f.tecla ? `<kbd>${esc(f.tecla)}</kbd>` : ''}</button>`).join('');
    barra.hidden = !(def.ferramentas && def.ferramentas.length);
    barra.querySelectorAll('button').forEach((b) => { b.onclick = () => escolher(b.dataset.id); });
    escolher(def.ferramentas && def.ferramentas[0] ? def.ferramentas[0].id : null);
    // fundo parado atrás das instruções
    inst = def.criar(api());
    inst.draw(g, 0);
    $('minigameInicio').hidden = false; $('minigameFim').hidden = true;
    fase = 'inicio';
    painel.classList.add('is-open');
    ajustar();
    if (game) { game.locked = true; game.keys.clear(); }
    $('minigameComecar').focus();
  }

  const api = () => ({ ferramenta: () => ferramenta, escolher, largura: def.largura, altura: def.altura });

  function comecar() {
    inst = def.criar(api());
    restante = def.duracao;
    $('minigameInicio').hidden = true; $('minigameFim').hidden = true;
    fase = 'jogo';
    partida = DL.Desafios ? DL.Desafios.iniciarMinigame(idAtual) : Promise.resolve(null);
    ultimo = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(quadro);
    canvas.focus && canvas.focus();
  }

  function quadro(agora) {
    if (fase !== 'jogo') return;
    const dt = Math.min(0.05, (agora - ultimo) / 1000);
    ultimo = agora;
    if (!document.hidden) {
      restante = Math.max(0, restante - dt);
      inst.update(dt, 1 - restante / def.duracao);
      inst.draw(g, agora / 1000);
      $('minigameTempo').textContent = Math.ceil(restante);
      $('minigamePontos').textContent = Math.max(0, Math.round(inst.pontos()));
      painel.classList.toggle('is-urgente', restante <= 10);
    }
    if (restante <= 0) return terminar();
    raf = requestAnimationFrame(quadro);
  }

  async function terminar() {
    fase = 'fim';
    painel.classList.remove('is-urgente');
    const r = inst.resultado();
    $('minigameFimPontos').textContent = r.pontos;
    $('minigameFimLinhas').innerHTML = (r.linhas || []).map((l) => `<li>${esc(l)}</li>`).join('');
    $('minigameDica').textContent = r.dica ? '💡 ' + r.dica : '';
    const rk = $('minigameFimRanking');
    rk.textContent = 'Salvando pontuação…';
    $('minigameFim').hidden = false;
    $('minigameDeNovo').focus();
    if (!DL.Desafios) { rk.textContent = ''; return; }
    const res = await DL.Desafios.registrarMinigame(idAtual, r.pontos, partida);
    if (res.motivo === 'recorde') {
      rk.textContent = '🏆 Novo recorde! +' + res.ganho + ' pontos no ranking (R para ver).';
      if (game) game.toast('+' + res.ganho + ' pts · ' + DL.nomeCurso(def.curso), 'ok');
    } else if (res.motivo === 'sem-recorde') rk.textContent = 'Seu recorde continua ' + res.recorde + ' pontos. Tente de novo!';
    else if (res.motivo === 'sem-perfil') rk.textContent = 'Sem cadastro, a pontuação não entra no ranking. Abra o ranking (tecla R) e toque em “Cadastrar agora”.';
    else rk.textContent = 'Sem conexão com o servidor: a pontuação não foi registrada.';
    hudRecorde();
  }

  function fechar() {
    if (!painel || fase === 'fechado') return;
    cancelAnimationFrame(raf);
    fase = 'fechado';
    painel.classList.remove('is-open', 'is-urgente');
    if (game) game.locked = false;
  }

  DL.Minigame = {
    abrir, fechar,
    aberto: () => fase !== 'fechado' || Object.keys(DL.Minigames).some((k) => DL.Minigames[k].aberto && DL.Minigames[k].aberto()),
  };

  const DIR = { ArrowUp: 'cima', KeyW: 'cima', ArrowDown: 'baixo', KeyS: 'baixo', ArrowLeft: 'esquerda', KeyA: 'esquerda', ArrowRight: 'direita', KeyD: 'direita' };
  window.addEventListener('keydown', (ev) => {
    if (fase === 'fechado') return;
    ev.stopImmediatePropagation();
    if (ev.key === 'Escape') { fechar(); ev.preventDefault(); return; }
    if (fase !== 'jogo') {
      if ((ev.key === 'Enter' || ev.code === 'Space') && ev.target.tagName !== 'BUTTON') { comecar(); ev.preventDefault(); }
      return;
    }
    const f = (def.ferramentas || []).find((x) => x.tecla && x.tecla === ev.key);
    if (f) { escolher(f.id); ev.preventDefault(); return; }
    if (DIR[ev.code] && inst.tecla) { inst.tecla(DIR[ev.code]); ev.preventDefault(); return; }
    if ((ev.code === 'Space' || ev.code === 'Enter' || ev.code === 'KeyE') && inst.tecla) { inst.tecla('acao'); ev.preventDefault(); }
  }, true);
})();
