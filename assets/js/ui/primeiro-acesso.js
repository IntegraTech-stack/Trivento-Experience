/* Trivento Experience — o PRIMEIRO ACESSO: duas telas entre as nuvens do menu, antes do jogo.

   Jogar → as nuvens abrem na CONFIGURAÇÃO, em passos (uma escolha por vez, com prévia feita de pedaços reais
   da tela do jogo, e um Resumo no fim) → Continuar → fecham e abrem no PERSONAGEM → Começar → fecham e
   abrem no jogo. Nas próximas vezes, ao Jogar: "Usar suas configurações salvas?" (Sim, jogar / Mudar).

   As nuvens são as do menu (menu.js chama DL.PrimeiroAcesso.iniciar(cena) com cena.abrir(fim),
   cena.fechar(fim), cena.entrar() e cena.root). As escolhas ficam em DL.Prefs (preferencias.js); o
   personagem vira o visual do boneco padrão (avatar-editor.js, skin 'player').

   O mesmo bloco de opções da configuração é usado no app Configurações do celular:
     DL.PrimeiroAcesso.montarConfig(elemento, { naHora: true })  → { caixa, padrao, primeiro(), desmontar() }
     Com { abas: true } (celular deitado, tela cheia): categorias de um lado (Som, Tamanhos, Visual, Avião),
     as opções da categoria no meio e a prévia do outro lado.

   Mouse, toque e teclado: Tab passa de grupo em grupo, as setas escolhem dentro do grupo, Enter confirma.
   A opção escolhida fica com borda grossa e um ✓; o foco tem contorno próprio. */
(function () {
  'use strict';
  const DL = window.DL, P = DL && DL.Prefs;
  if (!DL || !P) return;

  const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };
  let uid = 0;
  const novoId = (p) => 'pa-' + p + '-' + (++uid);
  const reduz = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const bip = () => { try { if (DL.sfx && DL.sfx.blip) DL.sfx.blip(); } catch (_) { /* sem som */ } };

  /* ------------------------------------------------------------------ */
  /* Peças de interface                                                  */
  /* ------------------------------------------------------------------ */
  // um grupo de escolha única (radiogroup): botões grandes; setas trocam; Home/End vão às pontas
  // opcoes: [[valor, texto, { cor, ico }]]
  // o: { cores, dica, rotuloId (o título fica fora do grupo), grande (botões grandes com desenho),
  //      aoOlhar(v | null) (mouse por cima, toque ou foco: a prévia muda na hora), aoEnter() (Enter escolhe e avança) }
  function grupo(rotulo, opcoes, valor, aoEscolher, o) {
    o = o || {};
    const box = el('div', 'pa-grupo' + (o.cores ? ' pa-grupo--cores' : '') + (o.grande ? ' pa-grupo--grande' : ''));
    const id = o.rotuloId || novoId('g');
    const lista = el('div', 'pa-grupo__opcoes');
    lista.setAttribute('role', 'radiogroup'); lista.setAttribute('aria-labelledby', id);
    if (!o.rotuloId) {
      const tit = el('span', 'pa-grupo__rotulo', rotulo); tit.id = id;
      if (o.dica) { const d = el('span', 'pa-grupo__dica', o.dica); d.id = id + 'd'; lista.setAttribute('aria-describedby', d.id); box.append(tit, d); }
      else box.append(tit);
    }
    const olha = (v) => { if (o.aoOlhar) o.aoOlhar(v); };
    const botoes = opcoes.map(([v, txt, extra]) => {
      const b = el('button', 'pa-op' + (o.cores ? ' pa-op--cor' : '') + (o.grande ? ' pa-op--grande' : ''));
      b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.v = String(v);
      if (o.cores) {
        b.style.setProperty('--cor', extra.cor);
        b.setAttribute('aria-label', txt); b.title = txt;
        b.appendChild(el('span', 'pa-op__marca', '✓')).setAttribute('aria-hidden', 'true');
      } else {
        if (extra && extra.ico) b.appendChild(el('span', 'pa-op__ico pa-op__ico--' + extra.ico)).setAttribute('aria-hidden', 'true');
        b.appendChild(el('span', 'pa-op__marca', '✓')).setAttribute('aria-hidden', 'true');
        b.appendChild(el('span', 'pa-op__txt', txt));
      }
      b.addEventListener('click', () => escolhe(v, true));
      if (o.aoOlhar) {
        b.addEventListener('pointerenter', () => olha(v));
        b.addEventListener('pointerleave', () => olha(null));
        b.addEventListener('focus', () => olha(v));
        b.addEventListener('blur', () => olha(null));
      }
      lista.appendChild(b);
      return b;
    });
    let atual = valor;
    function marca(v) {
      atual = v;
      botoes.forEach((b) => {
        const sim = b.dataset.v === String(v);
        b.setAttribute('aria-checked', sim ? 'true' : 'false');
        b.tabIndex = sim ? 0 : -1;
        b.classList.toggle('is-on', sim);
      });
    }
    function escolhe(v, avisa) { marca(v); if (avisa) aoEscolher(v); }
    lista.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' && o.aoEnter) {
        const b = ev.target.closest && ev.target.closest('.pa-op');
        const k = botoes.indexOf(b);
        if (k < 0) return;
        ev.preventDefault(); ev.stopPropagation();
        escolhe(opcoes[k][0], true);
        o.aoEnter();
        return;
      }
      const i = botoes.findIndex((b) => b.dataset.v === String(atual));
      let j = -1;
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') j = (i + 1) % botoes.length;
      else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') j = (i - 1 + botoes.length) % botoes.length;
      else if (ev.key === 'Home') j = 0;
      else if (ev.key === 'End') j = botoes.length - 1;
      if (j < 0) return;
      ev.preventDefault(); ev.stopPropagation();
      escolhe(opcoes[j][0], true);
      botoes[j].focus();
    });
    box.appendChild(lista);
    marca(valor);
    return { box, set: (v) => marca(v), primeiro: () => botoes.find((b) => b.tabIndex === 0) || botoes[0] };
  }
  // controle deslizante de volume (0 a 100, de 10 em 10)
  function deslizante(rotulo, valor, aoMudar, aoSoltar, aoEnter) {
    const box = el('div', 'pa-grupo pa-grupo--volume');
    const id = novoId('v');
    const lab = el('label', 'pa-grupo__rotulo', rotulo); lab.htmlFor = id;
    const linha = el('div', 'pa-vol');
    const inp = el('input', 'pa-vol__barra'); inp.type = 'range'; inp.id = id; inp.min = '0'; inp.max = '100'; inp.step = '10';
    const val = el('output', 'pa-vol__valor'); val.htmlFor = id;
    const mostra = (v) => {
      inp.value = String(v); val.textContent = v + '%';
      inp.style.setProperty('--cheio', v + '%');
      inp.setAttribute('aria-valuetext', v === 0 ? 'Desligado' : v + ' por cento');
    };
    inp.addEventListener('input', () => { const v = +inp.value; mostra(v); aoMudar(v); });
    inp.addEventListener('change', () => { if (aoSoltar) aoSoltar(+inp.value); });
    inp.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if (ev.key === 'Enter' && aoEnter) { ev.preventDefault(); aoEnter(); }
    });
    linha.append(inp, val);
    box.append(lab, linha);
    mostra(valor);
    return { box, set: mostra };
  }
  function botao(txt, cls, aoClicar, rotuloAria) {
    const b = el('button', 'pa-btn ' + (cls || ''), txt);
    b.type = 'button';
    if (rotuloAria) b.setAttribute('aria-label', rotuloAria);
    b.addEventListener('click', aoClicar);
    return b;
  }

  /* ------------------------------------------------------------------ */
  /* O bloco de opções da configuração (tela 1 e app do celular)         */
  /* ------------------------------------------------------------------ */
  const TAMANHOS = [['p', 'Pequeno'], ['m', 'Médio'], ['g', 'Grande']];
  const LIGA = [[true, 'Ligado'], [false, 'Desligado']];
  // o: { naHora: grava cada mudança (celular); senão só mostra (a tela grava no Continuar/Começar) }
  function montarConfig(destino, o) {
    o = o || {};
    const muda = (parte) => { if (o.naHora) P.salvar(parte); else P.usar(parte); };
    const c = P.ler();
    const caixa = el('div', 'pa-cfg' + (o.naHora ? ' pa-cfg--celular' : ''));
    const col = el('div', 'pa-cfg__opcoes');
    const gU = grupo('Tamanho da interface', TAMANHOS, c.ui, (v) => muda({ ui: v }));
    const gL = grupo('Tamanho das letras', TAMANHOS, c.letra, (v) => muda({ letra: v }));
    const gB = grupo('Tamanho dos botões', TAMANHOS, c.botoes, (v) => muda({ botoes: v }));
    const gC = grupo('Alto contraste', LIGA, c.contraste, (v) => muda({ contraste: v }));
    const gD = grupo('Dicas de missão', LIGA, c.dicas, (v) => muda({ dicas: v }), { dica: 'O quadro da missão e os avisos de onde ir.' });
    const vM = deslizante('Música e ambiente', c.musica, (v) => muda({ musica: v }));
    const vE = deslizante('Efeitos', c.efeitos, (v) => muda({ efeitos: v }), () => bip());
    col.append(gU.box, gL.box, gB.box, gC.box, gD.box, vM.box, vE.box);

    // a prévia: muda na hora (as letras e o contraste valem para a página toda; o botão segue o tamanho escolhido)
    const previa = el('aside', 'pa-previa');
    previa.setAttribute('aria-label', 'Prévia');
    previa.append(el('span', 'pa-previa__rotulo', 'Prévia'),
      el('p', 'pa-previa__txt', 'Olá! Os textos do jogo vão ficar assim.'),
      (() => { const b = el('button', 'pa-previa__btn', 'Botão de exemplo'); b.type = 'button'; b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); return b; })());

    const padrao = botao('Padrão', 'pa-btn--leve', () => {
      const d = P.padrao();
      const parte = { letra: d.letra, ui: d.ui, botoes: d.botoes, contraste: d.contraste, dicas: d.dicas, musica: d.musica, efeitos: d.efeitos };
      muda(parte);
      gL.set(d.letra); gU.set(d.ui); gB.set(d.botoes); gC.set(d.contraste); gD.set(d.dicas); vM.set(d.musica); vE.set(d.efeitos);
      if (DL.game && DL.game.toast && o.naHora) DL.game.toast('Configurações originais de volta.', 'ok');
    }, 'Padrão: voltar às configurações originais');

    if (o.abas) montarAbas(caixa, col, previa, { gU, gL, gB, gC, gD, vM, vE }, muda, c, padrao);
    else caixa.append(col, previa);
    destino.appendChild(caixa);
    if (o.naHora && !o.abas) { const r = el('div', 'pa-cfg__rodape'); r.appendChild(padrao); destino.appendChild(r); }
    return { caixa, padrao, primeiro: () => gU.primeiro(), desmontar: () => caixa.remove() };
  }

  // a versão deitada (celular em tela cheia): categorias | opções | prévia
  const SENSIB = [['b', 'Baixa'], ['m', 'Média'], ['a', 'Alta']];
  const CONTROLE = [['leme', 'Leme na tela'], ['giro', 'Inclinar o celular']];
  function montarAbas(caixa, col, previa, g, muda, c, padrao) {
    caixa.classList.add('pa-cfg--abas');
    const gA = grupo('Controle do avião', CONTROLE, c.aviao, (v) => muda({ aviao: v }), { dica: 'Como pilotar no voo. Dá para trocar antes de decolar.' });
    const gS = grupo('Sensibilidade', SENSIB, c.sensib, (v) => muda({ sensib: v }), { dica: 'O quanto o avião responde ao leme ou à inclinação.' });
    // calibrar a inclinação (só onde existe o sensor): o jeito de segurar agora vira o "avião reto"
    const gK = el('div', 'pa-grupo pa-grupo--calibra');
    gK.append(el('span', 'pa-grupo__rotulo', 'Calibrar a inclinação'), el('span', 'pa-grupo__dica', 'Segure o celular do jeito que vai pilotar e toque em Calibrar. Também dá para calibrar antes de decolar.'));
    const kStatus = el('span', 'pa-grupo__dica pa-calibra__status');
    kStatus.setAttribute('role', 'status');
    const kBt = botao('Calibrar', 'pa-calibra__bt', () => {
      const Gi = DL.GiroAviao;
      if (!Gi || !Gi.suportado()) { kStatus.textContent = 'Este aparelho não tem o sensor de inclinação.'; return; }
      kStatus.textContent = 'Lendo a inclinação…';
      Gi.pedir().then((r) => {
        if (r !== 'ok') { kStatus.textContent = r === 'negado' ? 'O celular não deu permissão. Use o leme na tela.' : 'Este aparelho não tem o sensor de inclinação.'; return; }
        const jaLigado = Gi.ligado();
        Gi.ligar();
        return Gi.esperaDados(1500).then((tem) => {
          const ok = tem && Gi.calibrar();
          if (!jaLigado) Gi.desligar();
          kStatus.textContent = ok ? 'Pronto! Calibrado.' : 'O sensor de inclinação não respondeu. Use o leme na tela.';
        });
      });
    });
    gK.append(kBt, kStatus);
    if (typeof window.DeviceOrientationEvent === 'undefined') gK.hidden = true;
    col.append(gA.box, gS.box, gK);
    const CATS = [
      ['som', 'Som', [g.vM.box, g.vE.box]],
      ['tamanhos', 'Tamanhos', [g.gU.box, g.gB.box, g.gL.box]],
      ['visual', 'Visual', [g.gC.box, g.gD.box]],
      ['aviao', 'Avião', [gA.box, gS.box].concat(typeof window.DeviceOrientationEvent === 'undefined' ? [] : [gK])],
    ];
    const nav = el('div', 'pa-cfg__abas');
    nav.setAttribute('role', 'tablist'); nav.setAttribute('aria-orientation', 'vertical'); nav.setAttribute('aria-label', 'Categorias');
    col.id = novoId('painel'); col.setAttribute('role', 'tabpanel');
    const abas = CATS.map(([id, nome]) => {
      const b = el('button', 'pa-cfg__aba', nome);
      b.type = 'button'; b.id = novoId('aba'); b.dataset.cat = id;
      b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', col.id);
      b.addEventListener('click', () => mostra(id));
      nav.appendChild(b);
      return b;
    });
    function mostra(id) {
      CATS.forEach(([cid, , caixas]) => caixas.forEach((x) => { x.hidden = cid !== id; }));
      abas.forEach((b) => {
        const sim = b.dataset.cat === id;
        b.classList.toggle('is-on', sim); b.setAttribute('aria-selected', String(sim)); b.tabIndex = sim ? 0 : -1;
        if (sim) col.setAttribute('aria-labelledby', b.id);
      });
      caixa.dataset.cat = id;
      col.scrollTop = 0;
    }
    nav.addEventListener('keydown', (ev) => {
      const i = abas.indexOf(document.activeElement);
      if (i < 0) return;
      const j = ev.key === 'ArrowDown' ? (i + 1) % abas.length : ev.key === 'ArrowUp' ? (i - 1 + abas.length) % abas.length : -1;
      if (j < 0) return;
      ev.preventDefault(); ev.stopPropagation();
      mostra(abas[j].dataset.cat); abas[j].focus();
    });
    // a prévia ganha um pedaço da HUD (joystick, ícone e Interagir) no tamanho escolhido
    const hud = el('div', 'pa-previa__hud');
    hud.setAttribute('aria-hidden', 'true');
    hud.append(el('span', 'pa-previa__joy'), el('span', 'pa-previa__ico'), el('span', 'pa-previa__usar', 'Interagir'));
    previa.appendChild(hud);
    // "Padrão" fica no pé da coluna das categorias
    padrao.classList.add('pa-cfg__padrao');
    nav.appendChild(padrao);
    caixa.append(nav, col, previa);
    mostra('tamanhos');
  }

  /* ------------------------------------------------------------------ */
  /* O boneco grande (gira para os lados)                                */
  /* ------------------------------------------------------------------ */
  const DIRS = ['down', 'left', 'up', 'right'];
  const NOMES_DIR = { down: 'de frente', left: 'virado para a esquerda', up: 'de costas', right: 'virado para a direita' };
  function boneco() {
    const box = el('div', 'pa-boneco');
    const palco = el('div', 'pa-boneco__palco');
    const cv = el('canvas', 'pa-boneco__cv'); cv.width = 34; cv.height = 40;
    cv.setAttribute('role', 'img');
    palco.tabIndex = 0;
    palco.appendChild(cv);
    const esq = botao('◀', 'pa-btn--gira', () => gira(1), 'Girar para a esquerda');
    const dir = botao('▶', 'pa-btn--gira', () => gira(-1), 'Girar para a direita');
    const linha = el('div', 'pa-boneco__gira');
    linha.append(esq, el('span', 'pa-boneco__dica', 'Girar'), dir);
    box.append(palco, linha);
    const g = cv.getContext('2d');
    let d = 0, look = null, folha = null, raf = 0, t0 = 0, piscaEm = 2.5;
    function desenha(now) {
      raf = 0;
      if (!folha || !box.isConnected) return;
      const t = (now - t0) / 1000;
      const pisca = !reduz() && (t % piscaEm) > piscaEm - 0.14;
      const f = folha[DIRS[d]][pisca && DIRS[d] !== 'up' ? 'blink' : 'idle'];
      g.clearRect(0, 0, cv.width, cv.height);
      // o chãozinho: sombra oval em pixels
      g.fillStyle = 'rgba(42, 15, 46, 0.28)';
      g.fillRect(9, 36, 16, 2); g.fillRect(11, 35, 12, 1); g.fillRect(11, 38, 12, 1);
      g.drawImage(f, 6, 7);
      raf = requestAnimationFrame(desenha);
    }
    function gira(k) {
      d = (d + k + DIRS.length) % DIRS.length;
      cv.setAttribute('aria-label', 'Prévia do personagem, ' + NOMES_DIR[DIRS[d]]);
      if (!raf) raf = requestAnimationFrame(desenha);
    }
    // arrastar para os lados também gira
    let arrasto = null;
    palco.addEventListener('pointerdown', (ev) => { arrasto = { x: ev.clientX, id: ev.pointerId }; try { palco.setPointerCapture(ev.pointerId); } catch (_) { /* ok */ } });
    palco.addEventListener('pointermove', (ev) => {
      if (!arrasto || ev.pointerId !== arrasto.id) return;
      const dx = ev.clientX - arrasto.x;
      if (Math.abs(dx) >= 36) { gira(dx > 0 ? 1 : -1); arrasto.x = ev.clientX; }
    });
    const solta = () => { arrasto = null; };
    palco.addEventListener('pointerup', solta); palco.addEventListener('pointercancel', solta);
    palco.addEventListener('keydown', (ev) => {
      if (ev.key === 'ArrowLeft') gira(1); else if (ev.key === 'ArrowRight') gira(-1); else return;
      ev.preventDefault(); ev.stopPropagation();
    });
    palco.setAttribute('aria-label', 'Personagem: use as setas para girar');
    return {
      box,
      veste(l) {
        if (l !== look) { look = l; folha = DL.makeSheet ? DL.makeSheet(l) : null; }
        t0 = t0 || performance.now();
        gira(0);
      },
      para() { if (raf) cancelAnimationFrame(raf); raf = 0; },
    };
  }

  /* ------------------------------------------------------------------ */
  /* As prévias do passo a passo: pedaços de verdade da tela do jogo     */
  /* ------------------------------------------------------------------ */
  // Cada prévia é uma "telinha" do jogo (um palco de W×H px que encolhe ou cresce para caber) com o cenário
  // em pixel art atrás e cópias dos elementos reais por cima: as mesmas classes do jogo (mission, chat-sala,
  // keys, phone, touch-controls, perfil-hud-btn, phone-widget, chat-balao, hint), então ficam iguais ao jogo.
  // primeiro-acesso.css só tira o position: fixed delas e põe cada uma no seu canto do palco.
  // A prévia é só para ver: fica inert e fora do Tab.
  const TAM_ICO = [['p', 'Pequeno', { ico: 'p' }], ['m', 'Médio', { ico: 'm' }], ['g', 'Grande', { ico: 'g' }]];
  const LIGA_ICO = [[false, 'Desligado', { ico: 'off' }], [true, 'Ligado', { ico: 'on' }]];
  const toque = () => !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const NPC = { nome: '', pele: 3, cabelo: 3, corCabelo: 0, roupa: 1 };

  // o cenário: um pedaço do DataLab ao pôr do sol (desenhado uma vez por tamanho, em pixels de 4 px)
  const CENAS = new Map();
  function pintaCena(cw, ch) {
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const g = c.getContext('2d');
    const chao = Math.round(ch * 0.52);
    g.fillStyle = '#3a2040'; g.fillRect(0, 0, cw, chao);
    g.fillStyle = '#331c39'; for (let x = 6; x < cw; x += 12) g.fillRect(x, 0, 1, chao - 5);
    // janelas com o céu do menu
    const CEU = ['#3a1e48', '#5a2448', '#8a2c44', '#a8323e', '#d0503a', '#f07a2a', '#f9a83a'];
    const jh = Math.max(10, Math.round(chao * 0.46)), jw = Math.max(14, Math.round(cw * 0.12)), jy = Math.round(chao * 0.18);
    for (const fx of [0.12, 0.5]) {
      const jx = Math.round(cw * fx);
      g.fillStyle = '#24122a'; g.fillRect(jx - 1, jy - 1, jw + 2, jh + 2);
      for (let i = 0; i < jh; i++) { g.fillStyle = CEU[Math.min(CEU.length - 1, Math.floor(i / jh * CEU.length))]; g.fillRect(jx, jy + i, jw, 1); }
      g.fillStyle = '#fde28a'; g.fillRect(jx + Math.round(jw * 0.62), jy + jh - 4, 4, 2); g.fillRect(jx + Math.round(jw * 0.62) - 1, jy + jh - 3, 6, 1);
      g.fillStyle = '#24122a'; g.fillRect(jx + Math.floor(jw / 2), jy, 1, jh);
      g.fillStyle = '#4a2a50'; g.fillRect(jx - 1, jy + jh + 1, jw + 2, 1);
    }
    g.fillStyle = '#22101f'; g.fillRect(0, chao - 4, cw, 4);
    g.fillStyle = '#4a2a50'; g.fillRect(0, chao - 5, cw, 1);
    // o chão em losangos (isométrico)
    const img = g.createImageData(cw, ch - chao), d = img.data;
    for (let y = 0; y < ch - chao; y++) for (let x = 0; x < cw; x++) {
      const a = x + 2 * y, b = x - 2 * y + 4096;
      let r = 104, gg = 72, bb = 108;
      if (((Math.floor(a / 16) + Math.floor(b / 16)) & 1) === 0) { r = 92; gg = 62; bb = 97; }
      if (a % 16 === 0 || b % 16 === 0) { r = 78; gg = 50; bb = 82; }
      const sombra = Math.max(0, 1 - y / 10) * 26; // perto da parede é mais escuro
      const k = (x * 4) + y * cw * 4;
      d[k] = r - sombra; d[k + 1] = gg - sombra; d[k + 2] = bb - sombra; d[k + 3] = 255;
    }
    g.putImageData(img, 0, chao);
    // um rack com luzinhas e uma planta
    const rx = Math.round(cw * 0.78), rh = Math.round(chao * 0.62), ry = chao - rh + 2;
    g.fillStyle = '#120c16'; g.fillRect(rx - 1, ry - 1, 18, rh + 1);
    g.fillStyle = '#1e1624'; g.fillRect(rx, ry, 16, rh);
    for (let y = ry + 2; y < ry + rh - 2; y += 4) {
      g.fillStyle = '#2d2335'; g.fillRect(rx + 2, y, 12, 3);
      g.fillStyle = ((y >> 2) & 1) ? '#56f2b1' : '#f9a83a'; g.fillRect(rx + 11, y + 1, 1, 1);
    }
    const px = Math.round(cw * 0.06), py = chao + 2;
    g.fillStyle = '#9e4716'; g.fillRect(px, py - 5, 7, 5); g.fillStyle = '#c86a2a'; g.fillRect(px, py - 5, 7, 1);
    g.fillStyle = '#2f8a78'; g.fillRect(px + 1, py - 10, 5, 5); g.fillRect(px - 1, py - 8, 2, 2); g.fillRect(px + 6, py - 9, 2, 3);
    g.fillStyle = '#3fae8a'; g.fillRect(px + 2, py - 12, 2, 3); g.fillRect(px + 4, py - 9, 1, 2);
    return c;
  }
  // o canvas do cenário ocupa o pai inteiro; o palco o repinta quando a telinha muda de formato (pixels sempre quadrados)
  function pintaNoTamanho(c, w, h) {
    const cw = Math.max(8, Math.round(w / 4)), ch = Math.max(8, Math.round(h / 4)), k = cw + 'x' + ch;
    if (c.width === cw && c.height === ch && c.dataset.pintado) return;
    if (!CENAS.has(k)) { if (CENAS.size > 24) CENAS.clear(); CENAS.set(k, pintaCena(cw, ch)); }
    c.width = cw; c.height = ch; c.dataset.pintado = '1';
    c.getContext('2d').drawImage(CENAS.get(k), 0, 0);
  }
  function cenario(w, h) {
    const c = el('canvas', 'pa-pv__cena');
    pintaNoTamanho(c, w, h);
    return c;
  }
  // um boneco padrão (a mesma folha do jogo), parado, k vezes maior
  function figura(per, k, dir) {
    const cv = el('canvas', 'pa-pv__boneco');
    const folha = DL.makeSheet ? DL.makeSheet(lookDe(per)) : null;
    if (!folha) return cv;
    const f = folha[dir || 'down'].idle;
    cv.width = f.width; cv.height = f.height;
    cv.getContext('2d').drawImage(f, 0, 0);
    cv.style.width = f.width * k + 'px'; cv.style.height = f.height * k + 'px';
    return cv;
  }
  // o rosto do boneco num quadradinho (ícone do balão e do botão de perfil)
  function rosto(per, w, h) {
    const cv = el('canvas'); cv.width = w; cv.height = h;
    const folha = DL.makeSheet ? DL.makeSheet(lookDe(per)) : null;
    if (folha) {
      const f = folha.down.idle, g = cv.getContext('2d');
      g.imageSmoothingEnabled = false;
      const lado = Math.min(f.width, Math.round(f.height * 0.5));
      g.drawImage(f, Math.round((f.width - lado) / 2), 0, lado, lado, 0, 0, w, h);
    }
    return cv;
  }
  function palco(w, h, cls) {
    const box = el('div', 'pa-pv ' + (cls || ''));
    box.setAttribute('aria-hidden', 'true'); box.inert = true;
    const tela = el('div', 'pa-pv__tela');
    tela.style.width = w + 'px'; tela.style.height = h + 'px';
    box.appendChild(tela);
    // a telinha preenche a caixa toda: no mínimo W×H px do palco; sobra de um lado vira mais cenário
    const ajusta = () => {
      const bw = box.clientWidth, bh = box.clientHeight;
      if (!bw || !bh) return;
      let k = bh / h, tw = bw / k, th = h;
      if (tw < w) { k = bw / w; tw = w; th = bh / k; }
      tela.style.width = Math.round(tw) + 'px'; tela.style.height = Math.round(th) + 'px';
      tela.style.transform = 'translate(-50%, -50%) scale(' + k.toFixed(4) + ')';
      tela.querySelectorAll('canvas.pa-pv__cena').forEach((c) => { const pai = c.parentNode; pintaNoTamanho(c, pai.offsetWidth, pai.offsetHeight); });
    };
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(ajusta) : null;
    if (ro) ro.observe(box); else window.addEventListener('resize', ajusta);
    requestAnimationFrame(ajusta);
    return {
      box, tela,
      // pr: { l, t, r, b } em px do palco; origem do aumentar/diminuir; escala: segue --pv-k
      poe(n, pr, origem, escala) {
        const w = el('div', 'pa-pv__peca' + (escala ? ' pa-pv__ui' : ''));
        for (const [k, lado] of [['l', 'left'], ['t', 'top'], ['r', 'right'], ['b', 'bottom']]) if (pr[k] != null) w.style[lado] = typeof pr[k] === 'number' ? pr[k] + 'px' : pr[k];
        if (origem) w.style.transformOrigin = origem;
        w.appendChild(n); tela.appendChild(w);
        return w;
      },
      fim() {
        box.querySelectorAll('button, input').forEach((n) => { n.tabIndex = -1; });
        return this;
      },
      para() { if (ro) ro.disconnect(); else window.removeEventListener('resize', ajusta); },
    };
  }
  // ---- cópias dos elementos do jogo ----
  function missao() {
    const m = el('section', 'mission');
    const cab = el('div', 'mission__head'); cab.appendChild(el('h1', '', 'Missão'));
    const ol = el('ol');
    const a = el('li', 'is-ok', 'Pegue o servidor no depósito'); const b = el('li', '', 'Coloque o servidor no rack');
    ol.append(a, b);
    m.append(cab, el('p', '', 'Ligue o servidor do DataLab'), ol);
    return m;
  }
  function chatSala(linhas, comForm) {
    const c = el('div', 'chat-sala');
    const cab = el('div', 'chat-sala__head'), w = el('span', 'chat-sala__titulo-wrap');
    w.append(el('i', 'chat-sala__dot'), el('span', 'chat-sala__titulo', 'Chat da sala'));
    cab.appendChild(w);
    const lista = el('div', 'chat-sala__lista');
    for (const [nick, txt] of linhas) { const l = el('div', 'chat-sala__linha'); l.append(el('span', 'chat-sala__nick', nick + ': '), document.createTextNode(txt)); lista.appendChild(l); }
    c.append(cab, lista);
    if (comForm !== false) {
      const f = el('div', 'chat-sala__form');
      const i = el('input', 'chat-sala__input'); i.readOnly = true; i.placeholder = 'Escreva uma mensagem…';
      f.append(i, el('button', 'chat-sala__enviar', 'Enviar'));
      c.appendChild(f);
    }
    return c;
  }
  function teclas() {
    const k = el('div', 'keys');
    k.innerHTML = '<kbd>WASD</kbd> andar · <kbd>E</kbd> interagir · <kbd>M</kbd> monitor';
    return k;
  }
  function celularAberto() {
    const ph = el('section', 'phone'), sc = el('div', 'phone__screen');
    const notch = el('div', 'phone__notch'); notch.appendChild(el('i'));
    const st = el('div', 'phone__status');
    st.append(el('span', '', '12:30'), (() => { const s = el('span', 'phone__status-icons'); s.innerHTML = '<i class="phone__signal"></i><span>4G</span><i class="phone__battery"><b></b></i>'; return s; })());
    const ct = el('div', 'phone__content'), home = el('div', 'phone__home-screen'), apps = el('div', 'phone__apps');
    for (const [cls, ico, nome] of [['tasks', '✓', 'Tarefas'], ['friends', '+', 'Amigos'], ['chat', '...', 'Chat'], ['support', '!', 'Suporte'], ['temas', '⚙', 'Temas'], ['config', 'Aa', 'Config.']]) {
      const a = el('span', 'phone__app'); a.append(el('span', 'phone__app-icon phone__app-icon--' + cls, ico), el('span', '', nome)); apps.appendChild(a);
    }
    home.appendChild(apps); ct.appendChild(home);
    sc.append(notch, st, ct);
    ph.appendChild(sc);
    return ph;
  }
  function celularFechado() {
    const b = el('button', 'phone-widget');
    b.innerHTML = '<span class="phone-widget__shell"><span class="phone-widget__screen"><span class="phone-widget__notch"><i></i></span>'
      + '<span class="phone-widget__bar"><span class="phone-widget__brand">Venti</span><span class="phone-widget__dot"></span></span></span></span>';
    return b;
  }
  function dica(txt) { const h = el('div', 'hint is-on'); h.innerHTML = txt; return h; }
  const textoDica = (quem) => (toque() ? 'Toque em <b>Interagir</b> para falar com ' + quem : 'Aperte <kbd>E</kbd> para falar com ' + quem);

  // 1. Tamanho da interface: missão, chat, barra de teclas e celular aberto
  function previaInterface() {
    const W = 860, H = 460, pl = palco(W, H, 'pa-pv--interface');
    pl.tela.appendChild(cenario(W, H));
    pl.poe(figura(P.ler().personagem, 5, 'down'), { l: 'calc(50% - 55px)', t: 200 });
    pl.poe(missao(), { l: 16, t: 16 }, 'top left', true);
    pl.poe(chatSala([['Bia', 'Alguém viu o cabo de rede?'], ['Rafa', 'Tá no depósito!'], ['Kai', 'Bora ligar o rack!']]), { l: 16, b: 16 }, 'bottom left', true);
    pl.poe(teclas(), { r: 230, b: 16 }, 'bottom right', true);
    pl.poe(celularAberto(), { r: 20, b: 16 }, 'bottom right', true);
    pl.fim();
    return { box: pl.box, para: pl.para, mostra(v) { pl.tela.style.setProperty('--pv-k', P.UI[v] || 1); } };
  }
  // 2. Tamanho das letras: a Bia falando num balão do jogo
  function previaLetras() {
    const W = 480, H = 250, pl = palco(W, H, 'pa-pv--letras');
    pl.tela.appendChild(cenario(W, H));
    pl.poe(figura(NPC, 4, 'right'), { l: 'calc(50% - 100px)', t: 128 });
    pl.poe(figura(P.ler().personagem, 4, 'left'), { l: 'calc(50% + 20px)', t: 128 });
    const b = el('div', 'chat-balao'), av = rosto(NPC, 20, 20); av.className = 'chat-balao__avatar';
    const corpo = el('div', 'chat-balao__corpo');
    corpo.append(el('span', 'chat-balao__nick', 'Bia '), el('span', 'chat-balao__texto', 'Oi! Bem-vindo ao DataLab. Vamos ligar o servidor juntos?'));
    b.append(av, corpo);
    pl.poe(b, { l: 'calc(50% - 56px)', b: 132 }, 'bottom center').classList.add('pa-pv__balao');
    pl.fim();
    return { box: pl.box, para: pl.para, mostra(v) { pl.tela.style.setProperty('--a11y-letra', P.LETRA[v] || 1); } };
  }
  // 3. Tamanho dos botões: menu (perfil), celular, interagir, zoom e o joystick
  function previaBotoes() {
    const W = 760, H = 420, pl = palco(W, H, 'pa-pv--botoes');
    pl.tela.appendChild(cenario(W, H));
    pl.poe(figura(P.ler().personagem, 4, 'down'), { l: 'calc(50% - 44px)', t: 190 });
    const menu = el('button', 'perfil-hud-btn'), ico = rosto(P.ler().personagem, 48, 45);
    ico.className = 'perfil-hud-btn__ico';
    menu.append(ico, el('span', 'perfil-hud-btn__nome', 'Menu'));
    pl.poe(menu, { r: 16, t: 16 }, 'top right', true);
    const joy = el('div', 'touch-controls__joystick'); joy.appendChild(el('span', 'touch-controls__joystick-knob'));
    pl.poe(joy, { l: 20, b: 20 }, 'bottom left', true);
    const acoes = el('div', 'touch-controls__actions'), atalhos = el('div', 'touch-controls__shortcuts'), zoom = el('div', 'touch-controls__zoom');
    atalhos.append(el('button', 'touch-controls__action touch-controls__action--shortcut', 'Comer'));
    const usar = el('button', 'touch-controls__action touch-controls__action--use is-active', 'Interagir');
    zoom.append(el('button', 'touch-controls__action', '−'), el('button', 'touch-controls__action', '+'));
    acoes.append(atalhos, usar, zoom);
    pl.poe(acoes, { r: 20, b: 20 }, 'bottom right', true);
    pl.poe(celularFechado(), { l: 'calc(50% + 90px)', b: 0 }, 'bottom center', true);
    pl.fim();
    return { box: pl.box, para: pl.para, mostra(v) { pl.tela.style.setProperty('--pv-k', P.BOTOES[v] || 1); } };
  }
  // 4. Alto contraste: o mesmo pedaço do jogo, desligado e ligado, lado a lado
  function previaContraste() {
    const W = 760, H = 320, pl = palco(W, H, 'pa-pv--contraste');
    const lados = {};
    for (const [chave, nome, x] of [[false, 'Desligado', 0], [true, 'Ligado', W / 2]]) {
      const lado = el('div', 'pa-pv__lado pa-pv__lado--' + (chave ? 'on' : 'off'));
      lado.style.left = x ? '50%' : '0'; lado.style.width = '50%';
      lado.appendChild(cenario(W / 2, H));
      const fig = figura(NPC, 4, 'down'); fig.classList.add('pa-pv__abs'); fig.style.right = '48px'; fig.style.top = '96px';
      const c = chatSala([['Bia', 'O servidor já ligou?'], ['Rafa', 'Falta o cabo azul!']], false);
      const cw = el('div', 'pa-pv__abs'); cw.style.left = '14px'; cw.style.bottom = '14px'; cw.appendChild(c);
      const hw = el('div', 'pa-pv__abs pa-pv__dica'); hw.appendChild(dica(textoDica('a Bia')));
      const tag = el('span', 'pa-pv__etiqueta', nome);
      lado.append(fig, hw, cw, tag);
      pl.tela.appendChild(lado);
      lados[chave] = lado;
    }
    pl.fim();
    return { box: pl.box, para: pl.para, mostra(v) { lados[true].classList.toggle('is-foco', !!v); lados[false].classList.toggle('is-foco', !v); } };
  }
  // 5. Dicas de missão: o quadro da missão e o aviso de onde interagir aparecem e somem
  function previaDicas() {
    const W = 640, H = 340, pl = palco(W, H, 'pa-pv--dicas');
    pl.tela.appendChild(cenario(W, H));
    pl.poe(figura(P.ler().personagem, 4, 'right'), { l: 'calc(50% - 100px)', t: 168 });
    pl.poe(figura(NPC, 4, 'left'), { l: 'calc(50% + 12px)', t: 168 });
    pl.poe(missao(), { l: 14, t: 14 }, 'top left').classList.add('pa-pv__some');
    pl.poe(dica(textoDica('a Bia')), { l: 0, r: 0, b: 18 }).classList.add('pa-pv__some', 'pa-pv__dica');
    pl.fim();
    return { box: pl.box, para: pl.para, mostra(v) { pl.tela.classList.toggle('sem-dicas', !v); } };
  }
  // 6. Som: dois medidores que acendem conforme o volume e pulam quando o som toca
  function previaSom() {
    const W = 560, H = 230, pl = palco(W, H, 'pa-pv--som');
    pl.tela.appendChild(cenario(W, H));
    const med = {};
    for (const [canal, ico, nome, x] of [['musica', '♪', 'Música e ambiente', -240], ['efeitos', '✦', 'Efeitos', 20]]) {
      const m = el('div', 'pa-som');
      const barras = el('div', 'pa-som__barras');
      for (let i = 0; i < 10; i++) { const b = el('i'); b.style.height = (8 + i * 4) + 'px'; barras.appendChild(b); }
      m.append(el('span', 'pa-som__ico', ico), el('span', 'pa-som__nome', nome), barras);
      pl.poe(m, { l: 'calc(50% + ' + x + 'px)', t: 52 });
      med[canal] = m;
    }
    pl.fim();
    return {
      box: pl.box, para: pl.para,
      mostra(c) {
        for (const canal of ['musica', 'efeitos']) {
          const n = Math.round(c[canal] / 10);
          med[canal].querySelectorAll('i').forEach((b, i) => b.classList.toggle('is-on', i < n));
          med[canal].classList.toggle('is-mudo', n === 0);
        }
      },
      toca(canal) {
        const m = med[canal];
        m.classList.remove('is-tocando'); void m.offsetWidth; m.classList.add('is-tocando');
      },
    };
  }

  // os sons de exemplo: uma notinha de música (canal Música) e o blip do jogo (canal Efeitos)
  const SONS = {};
  function ctxSom(canal) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!SONS[canal]) {
      try { SONS[canal] = new AC(); } catch (_) { return null; }
      if (DL.Volume && DL.Volume.canal) DL.Volume.canal(SONS[canal], canal);
    }
    const c = SONS[canal];
    if (c.state === 'suspended') c.resume().catch(() => {});
    return c;
  }
  function nota(c, f, t, dur, vol, tipo) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = tipo || 'triangle'; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function tocaExemplo(canal) {
    const c = ctxSom(canal);
    if (!c) return;
    const t = c.currentTime + 0.01;
    if (canal === 'musica') [523.25, 659.25, 783.99].forEach((f, i) => nota(c, f, t + i * 0.11, 0.32, 0.09));
    else { nota(c, 520, t, 0.09, 0.06, 'sine'); nota(c, 760, t + 0.05, 0.08, 0.05, 'sine'); }
  }
  function fechaSons() { for (const k of Object.keys(SONS)) { try { SONS[k].close(); } catch (_) { /* ok */ } delete SONS[k]; } }

  /* ------------------------------------------------------------------ */
  /* As telas                                                            */
  /* ------------------------------------------------------------------ */
  const NOMES_SORTEIO = ['Alex', 'Sam', 'Kai', 'Luca', 'Ariel', 'Noah', 'Dani', 'Rafa', 'Cris', 'Jô', 'Mika', 'Lou'];
  let cena = null, raiz = null, painel = null, ocupado = false, bonecoAtual = null, rascunho = null;
  const lookCache = new Map(); // um objeto por combinação (makeSheet guarda a folha por objeto)
  function lookDe(per) {
    const k = [per.pele, per.cabelo, per.corCabelo, per.roupa].join('.');
    if (!lookCache.has(k)) lookCache.set(k, Object.freeze(P.look(per)));
    return lookCache.get(k);
  }

  function criaRaiz() {
    if (raiz && raiz.isConnected) return raiz;
    raiz = el('div', 'pa');
    // o teclado das telas não chega ao jogo por trás (Enter/Espaço pulariam o filme)
    raiz.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && painel && painel.dataset.tela === 'personagem') { ev.preventDefault(); irPara('config'); }
      if (ev.key === 'Escape' && painel && painel.dataset.tela === 'passos' && wz.voltar) { ev.preventDefault(); wz.voltar(); }
      // o Tab gira dentro do painel (não vai parar nos botões do jogo escondidos atrás)
      if (ev.key === 'Tab' && painel) {
        const focaveis = [...painel.querySelectorAll('button, input, [tabindex="0"]')].filter((n) => !n.disabled && n.tabIndex >= 0 && n.offsetParent !== null);
        if (focaveis.length) {
          const i = focaveis.indexOf(document.activeElement);
          if (ev.shiftKey && i <= 0) { ev.preventDefault(); focaveis[focaveis.length - 1].focus(); }
          else if (!ev.shiftKey && (i === focaveis.length - 1 || i < 0)) { ev.preventDefault(); focaveis[0].focus(); }
        }
      }
      ev.stopPropagation();
    });
    raiz.addEventListener('keyup', (ev) => ev.stopPropagation());
    (cena.root || document.body).appendChild(raiz);
    return raiz;
  }
  function esconde(fim) {
    if (bonecoAtual) { bonecoAtual.para(); bonecoAtual = null; }
    if (wz.previa) { wz.previa.para(); wz.previa = null; }
    if (!painel) { if (fim) fim(); return; }
    const p = painel; painel = null;
    p.classList.add('is-saindo');
    setTimeout(() => { p.remove(); if (fim) fim(); }, reduz() ? 0 : 220);
  }
  function mostra(p, foco) {
    painel = p;
    raiz.appendChild(p);
    requestAnimationFrame(() => { p.classList.add('is-on'); const f = foco && foco(); if (f) f.focus({ preventScroll: true }); });
  }
  // fecha as nuvens, troca a tela e abre de novo
  function irPara(tela) {
    if (ocupado) return;
    ocupado = true;
    esconde(() => cena.fechar(() => {
      cena.abrir(() => { if (!painel) montaTela(tela); ocupado = false; });
      // a tela aparece um pouco antes do fim da abertura
      setTimeout(() => { if (!painel && ocupado) montaTela(tela); }, reduz() ? 0 : 750);
    }));
  }
  // a configuração volta direto no resumo depois que ele já foi visto (Voltar da tela do personagem)
  function montaTela(tela) { if (tela === 'config') telaConfig(wz.resumoVisto ? RESUMO : 0); else telaPersonagem(); }
  function base(tela, titulo, sub) {
    const p = el('section', 'pa-painel pa-painel--' + tela);
    p.dataset.tela = tela;
    p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true');
    const h = el('h2', 'pa-painel__titulo', titulo); h.id = novoId('t');
    p.setAttribute('aria-labelledby', h.id);
    const corpo = el('div', 'pa-painel__corpo'), rodape = el('div', 'pa-painel__rodape');
    p.append(h);
    if (sub) p.appendChild(el('p', 'pa-painel__sub', sub));
    p.append(corpo, rodape);
    return { p, corpo, rodape };
  }

  /* ------------------------------------------------------------------ */
  /* A configuração em passos: uma escolha por vez, depois o resumo      */
  /* ------------------------------------------------------------------ */
  const PASSOS = [
    { chave: 'ui', nome: 'Tamanho da interface', titulo: 'Escolha o tamanho da interface', sub: 'O chat, o quadro da missão, a barra de teclas e o celular.', opcoes: TAM_ICO, previa: previaInterface },
    { chave: 'letra', nome: 'Tamanho das letras', titulo: 'Escolha o tamanho das letras', sub: 'As falas dos personagens, o chat e as janelas.', opcoes: TAM_ICO, previa: previaLetras },
    { chave: 'botoes', nome: 'Tamanho dos botões', titulo: 'Escolha o tamanho dos botões', sub: 'Os botões que você aperta por cima do jogo.', opcoes: TAM_ICO, previa: previaBotoes },
    { chave: 'contraste', nome: 'Alto contraste', titulo: 'Quer usar alto contraste?', sub: 'Fundo preto e letras brancas: mais fácil de ler.', opcoes: LIGA_ICO, previa: previaContraste },
    { chave: 'dicas', nome: 'Dicas de missão', titulo: 'Quer ver as dicas de missão?', sub: 'O quadro da missão e o aviso de onde interagir.', opcoes: LIGA_ICO, previa: previaDicas },
    { chave: 'som', nome: 'Som', titulo: 'Ajuste o som', sub: 'Mexa nas barras para ouvir um exemplo.', som: true, previa: previaSom },
  ];
  const TAM_NOME = { p: 'Pequeno', m: 'Médio', g: 'Grande' };
  function valorTexto(passo, c) {
    if (passo.som) return 'Música ' + c.musica + '% · Efeitos ' + c.efeitos + '%';
    const v = c[passo.chave];
    return typeof v === 'boolean' ? (v ? 'Ligado' : 'Desligado') : TAM_NOME[v];
  }
  // i: 0..5 = passo; RESUMO = o resumo. resumoVisto: já chegou ao resumo (Voltar do personagem volta para ele).
  // editando: veio do Editar do resumo (o passo tem só "Pronto", que volta ao resumo)
  const RESUMO = PASSOS.length;
  const wz = { i: 0, resumoVisto: false, editando: false, previa: null, voltar: null };

  function telaConfig(inicio) {
    wz.i = inicio == null ? 0 : inicio;
    const p = el('section', 'pa-painel pa-painel--passos');
    p.dataset.tela = 'passos';
    p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true');
    // o progresso: bolinhas + "Passo 2 de 6"
    const prog = el('div', 'pa-prog');
    const bolas = el('div', 'pa-prog__bolas'); bolas.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < PASSOS.length; i++) bolas.appendChild(el('i', 'pa-prog__bola'));
    const passoTxt = el('span', 'pa-prog__txt');
    prog.append(bolas, passoTxt);
    const corpo = el('div', 'pa-painel__corpo pa-wz');
    const rodape = el('div', 'pa-painel__rodape');
    const bVolta = botao('◀ Voltar', 'pa-btn--leve', () => voltar());
    const bVai = botao('Próximo ▶', 'pa-btn--forte', () => avancar());
    rodape.append(bVolta, bVai);
    p.append(prog, corpo, rodape);

    function voltar() {
      if (wz.editando || wz.i === RESUMO) { if (wz.i === RESUMO) mostraPasso(RESUMO - 1, 'esq'); else mostraPasso(RESUMO, 'esq'); return; }
      if (wz.i > 0) mostraPasso(wz.i - 1, 'esq');
    }
    function avancar() {
      if (wz.i === RESUMO) { irPara('personagem'); return; }
      if (wz.editando) { mostraPasso(RESUMO, 'dir'); return; }
      mostraPasso(wz.i + 1, 'dir');
    }
    wz.voltar = voltar;

    function mostraPasso(i, dir) {
      if (wz.previa) { wz.previa.para(); wz.previa = null; }
      if (i === RESUMO) { wz.resumoVisto = true; wz.editando = false; }
      wz.i = i;
      // progresso
      [...bolas.children].forEach((b, k) => {
        b.classList.toggle('is-feita', i === RESUMO || k < i);
        b.classList.toggle('is-atual', k === i);
      });
      passoTxt.textContent = i === RESUMO ? 'Resumo' : 'Passo ' + (i + 1) + ' de ' + PASSOS.length;
      // conteúdo
      const c = el('div', 'pa-wz__passo' + (dir && !reduz() ? ' pa-wz__passo--' + dir : ''));
      const h = el('h2', 'pa-wz__titulo'); h.id = novoId('t');
      p.setAttribute('aria-labelledby', h.id);
      let foco = null;
      if (i === RESUMO) foco = montaResumo(c, h);
      else foco = montaPasso(PASSOS[i], c, h);
      corpo.replaceChildren(c);
      corpo.scrollTop = 0;
      // rodapé
      const primeiro = i === 0 && !wz.editando;
      bVolta.style.visibility = primeiro ? 'hidden' : '';
      bVolta.textContent = wz.editando ? '◀ Resumo' : '◀ Voltar';
      bVai.textContent = i === RESUMO ? 'Continuar ▶' : wz.editando ? 'Pronto ✓' : i === RESUMO - 1 ? 'Ver resumo ▶' : 'Próximo ▶';
      bVai.setAttribute('aria-label', i === RESUMO ? 'Continuar para o personagem' : bVai.textContent.replace(/[▶✓]/g, '').trim());
      if (bVolta.style.visibility !== 'hidden') bVolta.setAttribute('aria-label', wz.editando ? 'Voltar ao resumo' : 'Voltar ao passo anterior');
      const alvo = foco || bVai;
      if (painel === p) requestAnimationFrame(() => alvo.focus({ preventScroll: true }));
      return alvo;
    }
    function montaPasso(passo, c, h) {
      h.textContent = passo.titulo;
      const sub = el('p', 'pa-wz__sub', passo.sub);
      const pv = passo.previa(); wz.previa = pv;
      const cfg = P.ler();
      if (passo.som) {
        pv.mostra(cfg);
        let ult = { musica: 0, efeitos: 0 };
        const mexe = (canal, v, sempre) => {
          P.usar({ [canal]: v });
          pv.mostra(P.ler());
          const agora = performance.now();
          if (v > 0 && (sempre || agora - ult[canal] > 260)) { ult[canal] = agora; tocaExemplo(canal); pv.toca(canal); }
        };
        const vM = deslizante('Música e ambiente', cfg.musica, (v) => mexe('musica', v), (v) => mexe('musica', v, true), avancar);
        const vE = deslizante('Efeitos', cfg.efeitos, (v) => mexe('efeitos', v), (v) => mexe('efeitos', v, true), avancar);
        const linha = el('div', 'pa-wz__volumes'); linha.append(vM.box, vE.box);
        c.append(h, sub, pv.box, linha);
        return vM.box.querySelector('input');
      }
      let atual = cfg[passo.chave];
      pv.mostra(atual);
      const g = grupo(passo.nome, passo.opcoes, atual, (v) => {
        atual = v;
        P.usar({ [passo.chave]: v });
        pv.mostra(v);
        bip();
      }, { rotuloId: h.id, grande: true, aoOlhar: (v) => pv.mostra(v == null ? atual : v), aoEnter: avancar });
      c.append(h, sub, pv.box, g.box);
      return g.primeiro();
    }
    function montaResumo(c, h) {
      h.textContent = 'Resumo';
      const cfg = P.ler();
      const lista = el('dl', 'pa-resumo');
      PASSOS.forEach((passo, k) => {
        const linha = el('div', 'pa-resumo__linha');
        const editar = botao('Editar', 'pa-btn--leve pa-btn--editar', () => { wz.editando = true; mostraPasso(k, 'esq'); }, 'Editar ' + passo.nome.toLowerCase());
        linha.append(el('dt', 'pa-resumo__nome', passo.nome), el('dd', 'pa-resumo__valor', valorTexto(passo, cfg)), editar);
        lista.appendChild(linha);
      });
      c.append(h, el('p', 'pa-wz__sub', 'Confira suas escolhas. Dá para mudar depois, no app Configurações do celular do jogo.'), lista);
      return null; // o foco vai para o Continuar
    }
    const foco = mostraPasso(wz.i, null);
    mostra(p, () => foco);
  }

  function telaPersonagem() {
    const O = P.OPCOES;
    rascunho = rascunho || Object.assign({}, P.ler().personagem);
    const per = rascunho;
    const { p, corpo, rodape } = base('personagem', 'Seu personagem', null);
    const bon = boneco(); bonecoAtual = bon;
    const lado = el('div', 'pa-escolhas');

    // nome
    const gNome = el('div', 'pa-grupo pa-grupo--nome');
    const idN = novoId('n');
    const lab = el('label', 'pa-grupo__rotulo', 'Nome'); lab.htmlFor = idN;
    const linha = el('div', 'pa-nome');
    const inp = el('input', 'pa-nome__campo'); inp.id = idN; inp.type = 'text'; inp.maxLength = P.NOME_MAX;
    inp.autocomplete = 'nickname'; inp.spellcheck = false; inp.placeholder = 'Como quer ser chamado(a)?';
    inp.setAttribute('enterkeyhint', 'done');
    const conta = el('span', 'pa-nome__conta'); conta.setAttribute('aria-hidden', 'true');
    const erro = el('p', 'pa-nome__erro'); erro.id = idN + 'e'; erro.setAttribute('role', 'alert');
    inp.setAttribute('aria-describedby', erro.id);
    const contar = () => { conta.textContent = inp.value.length + '/' + P.NOME_MAX; };
    inp.value = per.nome || '';
    inp.addEventListener('input', () => { per.nome = inp.value; contar(); erro.textContent = ''; inp.removeAttribute('aria-invalid'); });
    inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); inp.blur(); } });
    contar();
    linha.append(inp, conta);
    gNome.append(lab, linha, erro);

    const atualiza = () => bon.veste(lookDe(per));
    const cores = (lista) => lista.map(([cor, nome], i) => [i, nome, { cor }]);
    const gPele = grupo('Tom de pele', cores(O.peles), per.pele, (v) => { per.pele = v; atualiza(); }, { cores: true });
    const gCab = grupo('Cabelo', O.cabelos.map(([, nome], i) => [i, nome]), per.cabelo, (v) => { per.cabelo = v; atualiza(); });
    const gCorC = grupo('Cor do cabelo', cores(O.coresCabelo), per.corCabelo, (v) => { per.corCabelo = v; atualiza(); }, { cores: true });
    const gRoupa = grupo('Cor da roupa', cores(O.roupas), per.roupa, (v) => { per.roupa = v; atualiza(); }, { cores: true });
    lado.append(gNome, gPele.box, gCab.box, gCorC.box, gRoupa.box);
    corpo.append(bon.box, lado);

    const sorteia = () => {
      const r = (n) => Math.floor(Math.random() * n);
      per.pele = r(O.peles.length); per.cabelo = r(O.cabelos.length); per.corCabelo = r(O.coresCabelo.length); per.roupa = r(O.roupas.length);
      if (!inp.value.trim()) { per.nome = NOMES_SORTEIO[r(NOMES_SORTEIO.length)]; inp.value = per.nome; contar(); }
      gPele.set(per.pele); gCab.set(per.cabelo); gCorC.set(per.corCabelo); gRoupa.set(per.roupa);
      atualiza();
    };
    const comecar = () => {
      const nome = inp.value.replace(/\s+/g, ' ').trim();
      let msg = '';
      if (nome.length < 2) msg = 'Escreva um nome com pelo menos 2 letras.';
      else if (DL.Chat && DL.Chat.palavraBloqueada && DL.Chat.palavraBloqueada(nome)) msg = 'Escolha outro nome.';
      if (msg) { erro.textContent = msg; inp.setAttribute('aria-invalid', 'true'); inp.focus(); return; }
      per.nome = nome;
      terminar(per);
    };
    rodape.append(
      botao('◀ Voltar', 'pa-btn--leve', () => irPara('config')),
      botao('Aleatório', 'pa-btn--leve pa-btn--dado', sorteia, 'Aleatório: sortear tudo'),
      el('span', 'pa-passo', 'Último passo'),
      botao('Começar ▶', 'pa-btn--forte', comecar));
    atualiza();
    mostra(p, () => inp);
  }

  // grava tudo, veste o boneco e entra no jogo
  function vestir(per) {
    const look = P.look(per);
    try {
      if (DL.AvatarEditor && DL.AvatarEditor.salvar) DL.AvatarEditor.salvar('player', look).catch(() => {});
      if (DL.Avatar && DL.Avatar.salvar) DL.Avatar.salvar('player').catch(() => {});
    } catch (e) { console.error('[primeiro acesso] visual', e); }
  }
  function terminar(per) {
    if (ocupado) return;
    ocupado = true;
    P.salvar({ personagem: per });
    vestir(per);
    esconde(() => cena.fechar(() => { sair(); cena.entrar(); }));
  }
  function sair() {
    if (raiz) raiz.remove();
    raiz = painel = null; rascunho = null; ocupado = false;
    wz.voltar = null; fechaSons();
  }

  // "Usar suas configurações salvas?" (sobre as nuvens fechadas)
  function pergunta() {
    const { p, corpo, rodape } = base('pergunta', 'Usar suas configurações salvas?', null);
    const per = P.ler().personagem;
    const bon = boneco(); bonecoAtual = bon;
    bon.box.classList.add('pa-boneco--mini');
    corpo.append(bon.box, el('p', 'pa-painel__sub', per.nome ? 'Olá de novo, ' + per.nome + '!' : 'Olá de novo!'));
    // o visual salvo de verdade (editor/conta), não o personagem antigo do 1º acesso
    bon.veste((DL.meuLook && DL.meuLook()) || lookDe(per));
    const sim = botao('Sim, jogar', 'pa-btn--forte', () => {
      if (ocupado) return;
      ocupado = true;
      esconde(() => { sair(); cena.entrar(); });
    });
    const mudar = botao('Mudar', 'pa-btn--leve', () => {
      if (ocupado) return;
      ocupado = true;
      wz.resumoVisto = false; wz.editando = false;
      esconde(() => cena.abrir(() => { if (!painel) telaConfig(0); ocupado = false; }));
      setTimeout(() => { if (!painel && ocupado) telaConfig(0); }, reduz() ? 0 : 750);
    });
    rodape.append(mudar, sim);
    mostra(p, () => sim);
  }

  DL.PrimeiroAcesso = {
    iniciar(c) {
      cena = c; ocupado = false; rascunho = null;
      wz.i = 0; wz.resumoVisto = false; wz.editando = false;
      criaRaiz();
      if (P.feito()) { setTimeout(pergunta, reduz() ? 0 : 600); return; } // depois que o título do menu some
      ocupado = true;
      cena.abrir(() => { if (!painel) telaConfig(0); ocupado = false; });
      setTimeout(() => { if (!painel && ocupado) telaConfig(0); }, reduz() ? 0 : 750);
    },
    montarConfig(destino, o) { const m = montarConfig(destino, o); return m.desmontar; },
    // (avatar.js) a conta que entra sem visual próprio fica com o personagem do primeiro acesso
    // nunca por cima de um visual que já existe neste aparelho (só a escolha explícita em "Mudar" troca)
    visualParaConta() {
      const E = DL.AvatarEditor;
      const temVisual = E && (E.temAlgumCustom ? E.temAlgumCustom() : E.temCustom && E.temCustom('player'));
      if (P.feito() && !temVisual) vestir(P.ler().personagem);
    },
  };
})();
