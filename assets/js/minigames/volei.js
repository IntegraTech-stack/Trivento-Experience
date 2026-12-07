 /* Desafio original de vôlei: disputa lateral 1 × 1, inspirada em minijogos arcade. */
(function () {
  'use strict';

  const DL = window.DL || (window.DL = {});
  const L = DL.VoleiLogica;
  const W = 640, H = 360, REDE_X = 320, CHAO = 300;
  const MODOS = [
    { id: 'facil', descricao: 'O professor reage mais devagar.' },
    { id: 'medio', descricao: 'O professor acompanha melhor a bola.' },
    { id: 'dificil', descricao: 'O professor é rápido e alcança mais bolas.' },
  ];
  let painel = null, jogo = null, fase = 'fechado', modo = 'medio', partida = null;
  let canvas = null, g = null, placar = null, status = null, resultado = null, tituloResultado = null;
  let raf = 0, ultimoQuadro = 0, movimentoToque = 0, arrastando = false, hitPendente = false;
  let teclas = new Set(), marcadorAnterior = '', pontoAnterior = null;

  const $ = (seletor) => painel && painel.querySelector(seletor);
  const limitar = (n, min, max) => Math.max(min, Math.min(max, n));

  const HTML = `
    <div id="voleiPanel" class="panel volei mgp" role="dialog" aria-modal="true" aria-labelledby="voleiTitulo">
      <section class="volei__box mgp-box">
        ${DL.MgPadrao.cabecalho({ curso: 'Educação Física', titulo: 'Desafio do vôlei', tituloId: 'voleiTitulo', etapas: ['1 · Dificuldade', '2 · Partida', 'Resultado'], fechar: { attrs: 'data-volei-close' } })}
        <section class="volei__menu" data-volei-menu>
          <p>Enfrente o professor em uma partida rápida. Mova-se pelo seu lado da quadra e rebata a bola antes que ela toque o chão.</p>
          <h3>Escolha a dificuldade do professor</h3>
          <div class="volei__modes">
            ${MODOS.map((item) => `<button class="volei__mode" type="button" data-mode="${item.id}">
              <b>${L && L.MODOS[item.id] ? L.MODOS[item.id].nome : item.id}</b><span>${item.descricao}</span>
            </button>`).join('')}
          </div>
          <p class="volei__help">Primeiro a fazer 5 pontos vence. Use ←/→ ou A/D para se mover e Espaço para rebater. No celular, arraste no seu lado e toque em REBATER.</p>
        </section>
        <section class="volei__match" data-volei-match hidden>
          <div class="volei__score" aria-live="polite">
            <span>Professor</span><b data-score-professor>0</b><i>—</i><b data-score-jogador>0</b><span>Você</span>
          </div>
          <p class="volei__status" data-volei-status>Prepare-se para o saque.</p>
          <canvas class="volei__canvas" width="640" height="360" tabindex="0" aria-label="Partida de vôlei. Arraste para posicionar seu jogador e toque para rebater."></canvas>
          <div class="volei__controls" aria-label="Controles da partida">
            <button type="button" data-move="-1" aria-label="Mover para a esquerda">◀</button>
            <button type="button" class="volei__hit" data-hit>REBATER <kbd>Espaço</kbd></button>
            <button type="button" data-move="1" aria-label="Mover para a direita">▶</button>
          </div>
          <p class="volei__help">Dica: acompanhe a bola e rebata quando ela estiver perto do seu jogador.</p>
        </section>
        <section class="volei__result" data-volei-result hidden>
          <div class="volei__trophy" aria-hidden="true">🏐</div>
          <h3 data-volei-result-title></h3>
          <p data-volei-result-score></p>
          <div class="volei__result-actions">
            <button class="volei__primary" type="button" data-volei-again>Jogar de novo</button>
            <button class="volei__secondary" type="button" data-volei-modes>Trocar dificuldade</button>
            <button class="volei__secondary" type="button" data-volei-close>Voltar à quadra</button>
          </div>
        </section>
      </section>
    </div>`;

  function montar() {
    if (painel) return;
    document.body.insertAdjacentHTML('beforeend', HTML);
    painel = document.getElementById('voleiPanel');
    canvas = painel.querySelector('.volei__canvas');
    g = canvas.getContext('2d');
    placar = {
      professor: painel.querySelector('[data-score-professor]'),
      jogador: painel.querySelector('[data-score-jogador]'),
    };
    status = painel.querySelector('[data-volei-status]');
    resultado = painel.querySelector('[data-volei-result]');
    tituloResultado = painel.querySelector('[data-volei-result-title]');

    painel.querySelectorAll('[data-volei-close]').forEach((botao) => botao.addEventListener('click', fechar));
    painel.querySelectorAll('[data-mode]').forEach((botao) => botao.addEventListener('click', () => iniciar(botao.dataset.mode)));
    painel.querySelector('[data-volei-again]').addEventListener('click', () => iniciar(modo));
    painel.querySelector('[data-volei-modes]').addEventListener('click', mostrarModos);

    painel.querySelectorAll('[data-move]').forEach((botao) => {
      botao.addEventListener('pointerdown', (ev) => {
        movimentoToque = Number(botao.dataset.move);
        botao.setPointerCapture(ev.pointerId);
        ev.preventDefault();
      });
      botao.addEventListener('pointerup', soltarControles);
      botao.addEventListener('pointercancel', soltarControles);
    });
    painel.querySelector('[data-hit]').addEventListener('pointerdown', (ev) => {
      hitPendente = true;
      ev.preventDefault();
    });
    canvas.addEventListener('pointerdown', (ev) => {
      if (fase !== 'jogo') return;
      arrastando = true;
      canvas.setPointerCapture(ev.pointerId);
      posicionarPeloPonteiro(ev);
      hitPendente = true;
      ev.preventDefault();
    });
    canvas.addEventListener('pointermove', (ev) => { if (arrastando) posicionarPeloPonteiro(ev); });
    canvas.addEventListener('pointerup', soltarControles);
    canvas.addEventListener('pointercancel', soltarControles);
  }

  function soltarControles() {
    movimentoToque = 0;
    arrastando = false;
  }

  function posicionarPeloPonteiro(ev) {
    if (!partida) return;
    const r = canvas.getBoundingClientRect();
    const x = (ev.clientX - r.left) * W / r.width;
    if (x >= REDE_X) partida.posicionarJogador(x);
  }

  function mostrarModos() {
    fase = 'menu';
    cancelAnimationFrame(raf);
    partida = null;
    painel.querySelector('[data-volei-menu]').hidden = false;
    painel.querySelector('[data-volei-match]').hidden = true;
    resultado.hidden = true;
    status.textContent = '';
    DL.MgPadrao.etapa(painel, 1);
  }

  function iniciar(novoModo) {
    if (!L || !L.MODOS[novoModo]) throw new Error('Dificuldade de vôlei não disponível: ' + novoModo);
    modo = novoModo;
    partida = L.criar(modo);
    fase = 'jogo';
    teclas.clear();
    movimentoToque = 0;
    hitPendente = false;
    pontoAnterior = null;
    marcadorAnterior = '';
    painel.querySelector('[data-volei-menu]').hidden = true;
    painel.querySelector('[data-volei-match]').hidden = false;
    resultado.hidden = true;
    status.textContent = 'Prepare-se para o saque!';
    DL.MgPadrao.etapa(painel, 2);
    ultimoQuadro = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(quadro);
    canvas.focus({ preventScroll: true });
  }

  function atualizarPlacar(s) {
    const chave = s.pontosProfessor + ':' + s.pontosJogador;
    if (chave !== marcadorAnterior) {
      placar.professor.textContent = s.pontosProfessor;
      placar.jogador.textContent = s.pontosJogador;
      marcadorAnterior = chave;
    }
    if (s.ultimoPonto && s.ultimoPonto !== pontoAnterior) {
      status.textContent = s.ultimoPonto === 'jogador' ? 'Ponto seu! Prepare-se para a próxima bola.' : 'Ponto do professor. Acompanhe a próxima bola!';
      pontoAnterior = s.ultimoPonto;
    }
  }

  function quadro(agora) {
    if (fase !== 'jogo' || !partida) return;
    const dt = Math.min(0.05, Math.max(0, (agora - ultimoQuadro) / 1000));
    ultimoQuadro = agora;
    const movimentoTeclado = Number(teclas.has('direita')) - Number(teclas.has('esquerda'));
    const s = partida.atualizar(dt, {
      movimento: movimentoToque || movimentoTeclado,
      rebater: hitPendente,
    });
    hitPendente = false;
    atualizarPlacar(s);
    desenhar(g, s, agora / 1000);
    if (s.vencedor) return mostrarResultado(s);
    raf = requestAnimationFrame(quadro);
  }

  function mostrarResultado(s) {
    fase = 'resultado';
    resultado.hidden = false;
    DL.MgPadrao.etapa(painel, 3);
    tituloResultado.textContent = s.vencedor === 'jogador' ? 'Você venceu!' : 'O professor venceu!';
    painel.querySelector('[data-volei-result-score]').textContent =
      'Placar final: ' + s.pontosProfessor + ' × ' + s.pontosJogador + ' · ' + L.MODOS[modo].nome;
    painel.querySelector('[data-volei-again]').focus({ preventScroll: true });
    if (DL.sfx) DL.sfx[s.vencedor === 'jogador' ? 'chord' : 'blip']();
  }

  function fechar() {
    if (fase === 'fechado') return;
    fase = 'fechado';
    DL.MgPadrao.fecharIntro(painel.querySelector('.volei__box'));
    cancelAnimationFrame(raf);
    teclas.clear();
    soltarControles();
    painel.classList.remove('is-open');
    if (jogo) jogo.locked = false;
    partida = null;
  }

  function abrir(game) {
    montar();
    jogo = game || DL.game || null;
    if (jogo) {
      jogo.locked = true;
      if (jogo.keys) jogo.keys.clear();
    }
    mostrarModos();
    painel.classList.add('is-open');
    // a tela de início no padrão dos minigames (mg-padrao.js); por baixo fica a escolha da dificuldade
    DL.MgPadrao.intro(painel.querySelector('.volei__box'), {
      antes: painel.querySelector('[data-volei-menu]'), arte: 'volei',
      titulo: 'Você vai enfrentar o professor na quadra.',
      texto: 'Uma partida rápida de vôlei, 1 contra 1. Mova-se pelo seu lado da quadra e rebata a bola antes que ela toque o chão.',
      fases: [
        ['Fase 1 · Dificuldade', 'Escolha se o professor joga no fácil, no médio ou no difícil.'],
        ['Fase 2 · Partida', 'Quem fizer 5 pontos primeiro vence. ←/→ ou A/D para andar e Espaço para rebater.'],
      ],
      dica: 'No celular, arraste no seu lado da quadra para andar e toque em REBATER quando a bola chegar perto.',
      botao: 'Escolher a dificuldade',
      comecar: () => painel.querySelector('[data-mode="medio"]').focus({ preventScroll: true }),
    });
    if (DL.sfx) DL.sfx.blip();
  }

  function teclaDown(ev) {
    if (fase === 'fechado') return;
    if (ev.key === 'Escape') {
      fechar();
      ev.preventDefault();
      ev.stopImmediatePropagation();
      return;
    }
    if (fase !== 'jogo') return;
    const esquerda = ['ArrowLeft', 'KeyA'].includes(ev.code);
    const direita = ['ArrowRight', 'KeyD'].includes(ev.code);
    if (esquerda || direita) {
      teclas.add(esquerda ? 'esquerda' : 'direita');
      ev.preventDefault();
      ev.stopImmediatePropagation();
    } else if (['Space', 'Enter', 'KeyE'].includes(ev.code)) {
      if (!ev.repeat) hitPendente = true;
      ev.preventDefault();
      ev.stopImmediatePropagation();
    }
  }

  function teclaUp(ev) {
    if (fase === 'fechado') return;
    if (['ArrowLeft', 'KeyA'].includes(ev.code)) teclas.delete('esquerda');
    if (['ArrowRight', 'KeyD'].includes(ev.code)) teclas.delete('direita');
  }

  function desenhar(g, s, t) {
    g.clearRect(0, 0, W, H);
    const ceu = g.createLinearGradient(0, 0, 0, 225);
    ceu.addColorStop(0, '#9ed6ec'); ceu.addColorStop(1, '#e8f4e8');
    g.fillStyle = ceu; g.fillRect(0, 0, W, H);

    g.fillStyle = '#d1e5d6'; g.fillRect(0, 190, W, 45);
    g.fillStyle = '#73896f'; g.fillRect(0, 228, W, 8);
    for (let i = 0; i < 13; i++) {
      const x = 20 + i * 50;
      g.fillStyle = i % 2 ? '#f0f3e8' : '#f6d7a1';
      g.beginPath(); g.arc(x, 214 + (i % 2) * 5, 6, 0, Math.PI * 2); g.fill();
      g.fillStyle = i % 3 ? '#347b67' : '#b24e45';
      g.fillRect(x - 5, 220 + (i % 2) * 5, 10, 12);
    }

    g.fillStyle = '#2c7656'; g.fillRect(0, 238, W, 66);
    g.fillStyle = '#d77b3f'; g.fillRect(18, 245, W - 36, 48);
    g.fillStyle = '#e7934c'; g.fillRect(18, 245, REDE_X - 18, 48);
    g.fillStyle = '#d77b3f'; g.fillRect(REDE_X, 245, W - REDE_X - 18, 48);
    g.strokeStyle = '#fff4df'; g.lineWidth = 2;
    g.strokeRect(18, 245, W - 36, 48);
    g.beginPath(); g.moveTo(REDE_X, 245); g.lineTo(REDE_X, 293); g.stroke();
    g.beginPath(); g.ellipse(REDE_X, 269, 26, 13, 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#fff4df'; g.font = 'bold 12px system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText('SERRA DOURADA  ·  VÔLEI', W / 2, 286);

    g.fillStyle = 'rgba(31,67,58,0.35)';
    g.fillRect(18, 42, 10, 258);
    g.fillRect(W - 28, 42, 10, 258);
    g.fillRect(18, 42, W - 36, 10);
    g.strokeStyle = 'rgba(255,244,223,0.72)'; g.lineWidth = 2;
    g.strokeRect(18, 42, W - 36, 258);

    g.fillStyle = '#f2f1e7'; g.fillRect(REDE_X - 3, 157, 6, 91);
    g.fillStyle = '#8d4a36'; g.fillRect(REDE_X - 15, 157, 30, 4);
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 1;
    for (let y = 164; y < 246; y += 8) {
      g.beginPath(); g.moveTo(REDE_X - 3, y); g.lineTo(REDE_X + 3, y); g.stroke();
    }
    for (let x = REDE_X - 12; x < REDE_X + 12; x += 6) {
      g.beginPath(); g.moveTo(x, 161); g.lineTo(x, 247); g.stroke();
    }

    g.textAlign = 'center'; g.font = 'bold 11px system-ui, sans-serif';
    g.fillStyle = '#164a69'; g.fillText('PROFESSOR', 145, 105);
    g.fillStyle = '#145c3d'; g.fillText('VOCÊ', s.jogadorX, 105);
    desenharAtleta(g, s.professorX, CHAO, '#2f6d8b', '#273746', '#b97750', '#2a1c16', s.brilhoProfessor, t);
    desenharAtleta(g, s.jogadorX, CHAO, '#208251', '#263c35', '#d9a77d', '#38271f', s.brilhoJogador, t + 0.8);

    if (s.bola) desenharBola(g, s.bola, t);
    else {
      g.fillStyle = 'rgba(12,35,27,0.82)';
      g.fillRect(204, 124, 232, 34);
      g.fillStyle = '#fff'; g.font = 'bold 15px system-ui, sans-serif';
      g.fillText('PRÓXIMO SAQUE', W / 2, 146);
    }
  }

  function desenharAtleta(g, x, chao, camisa, calca, pele, cabelo, rebater, t) {
    const salto = rebater > 0 ? Math.sin((rebater / 0.24) * Math.PI) * 16 : Math.sin(t * 3 + x) * 1.2;
    const y = chao - salto;
    g.save();
    g.fillStyle = 'rgba(32,43,35,0.22)';
    g.beginPath(); g.ellipse(x, chao - 2, 21, 6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = calca; g.fillRect(x - 11, y - 36, 9, 14); g.fillRect(x + 2, y - 36, 9, 14);
    g.fillStyle = pele; g.fillRect(x - 11, y - 22, 9, 9); g.fillRect(x + 2, y - 22, 9, 9);
    g.fillStyle = '#e8e7dc'; g.fillRect(x - 12, y - 13, 11, 5); g.fillRect(x + 1, y - 13, 11, 5);
    g.fillStyle = camisa; g.fillRect(x - 15, y - 62, 30, 30);
    g.fillStyle = '#f4f3e8'; g.fillRect(x - 5, y - 55, 10, 3); g.fillRect(x - 5, y - 48, 10, 3);
    g.fillStyle = pele; g.fillRect(x - 22, y - 58, 7, 23); g.fillRect(x + 15, y - 58, 7, 23);
    g.fillRect(x - 11, y - 84, 22, 23);
    g.fillStyle = cabelo; g.fillRect(x - 12, y - 86, 24, 8); g.fillRect(x - 12, y - 81, 4, 8);
    g.fillStyle = '#272625'; g.fillRect(x - 6, y - 76, 2, 2); g.fillRect(x + 4, y - 76, 2, 2);
    g.restore();
  }

  function desenharBola(g, bola, t) {
    g.save();
    g.translate(bola.x, bola.y);
    g.rotate(t * 3);
    g.fillStyle = 'rgba(19,31,26,0.2)';
    g.beginPath(); g.ellipse(0, CHAO - bola.y + bola.raio - 1, 12, 4, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fffaf0'; g.strokeStyle = '#284c4b'; g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, bola.raio, 0, Math.PI * 2); g.fill(); g.stroke();
    g.strokeStyle = '#ec7a1c'; g.lineWidth = 2;
    g.beginPath(); g.arc(-3, 0, 7, -1.1, 1.1); g.stroke();
    g.beginPath(); g.arc(4, 0, 7, 2.1, 4.2); g.stroke();
    g.restore();
  }

  window.addEventListener('keydown', teclaDown, true);
  window.addEventListener('keyup', teclaUp, true);
  window.addEventListener('pointerup', soltarControles);

  DL.Volei = Object.freeze({ abrir, fechar, aberto: () => fase !== 'fechado' });
})();
