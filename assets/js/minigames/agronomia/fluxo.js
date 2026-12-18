/* Trivento Experience — AGRONOMIA · o FLUXO da fase 1 (DL.Agro.Fluxo): Iniciar → escolher o talhão → (até 2 s) → jogo → fim
   → drone. Sem telas no meio. A escolha usa a mesma tela da clínica (Vet.Mesa.escolha), com os cartões dos talhões: a planta,
   a praga principal e a dificuldade; passar o mouse faz a lavoura balançar e a praga aparecer.
     Fluxo.abrir(game)        abre na escolha do talhão (é o que a mesa do professor da Sala 6 chama)
     Fluxo.escolher()         volta para a escolha
     Fluxo.drone(op, nota)    fecha esta janela e abre a fase 2 (agro-drone.js) com a mesma partida */
(function () {
  'use strict';
  const DL = window.DL, Agro = DL.Agro, Bio = DL.Bio, Vet = DL.Vet, Mesa = Vet.Mesa, Tinta = Vet.Tinta;
  const CFG = Agro.CFG, D = Agro.DADOS, Arte = Agro.Arte, Bichos = Agro.Bichos;
  const R = Bio.R, NOME = 'Agronomia';
  const Fluxo = (Agro.Fluxo = {});
  let game = null, saindoPara = null;

  Fluxo.abrir = function (jogo) {
    game = jogo || DL.game || null; saindoPara = null;
    Bio.abrir(game, Mesa.escolha(J), { nome: NOME, tema: 'padrao', cheia: true, teto: CFG.TELA.teto, aoSair: aoFechar });
  };
  function aoFechar() {
    Tinta.solta(); Arte.solta(); Bichos.solta();
    const f = saindoPara; saindoPara = null;
    if (f) f();
  }
  Fluxo.aberto = () => Bio.aberto() && Bio.nome === NOME;
  Fluxo.escolher = () => Mesa.escolher(J);
  // o ranking e as figurinhas ficam na janela do drone (agro-drone.js): fecha esta e abre lá
  Fluxo.outraJanela = (qual) => { saindoPara = () => DL.AgroUI.abrirEm(game, qual); Bio.fechar(); };
  Fluxo.drone = (op, nota) => {
    op.foiDrone = true;
    saindoPara = () => DL.AgroUI.abrirDrone(game, { fase1: nota.total, caldaHa: op.caldaHa, servidor: op.partida, certo: nota.certo });
    Bio.fechar();
  };

  /* ================================================================ a escolha do talhão */
  const DIF = ['', 'Fácil', 'Médio', 'Difícil'];
  const PACIENTES = {};
  for (const k of D.ORDEM) { const T = D.TALHOES[k]; PACIENTES[k] = { nome: T.nome, raca: T.praga + ' · ' + DIF[T.dif], jeito: T.dica }; }
  // a praga principal de cada talhão, para o cartão
  const PRAGA = { soja: 'lagarta_soja', milho: 'lagarta_cartucho', caupi: 'mosca_branca' };
  // passar o mouse: a lavoura balança mais e a praga aparece fazendo graça
  const JEITO = {
    soja(t, p) { p.b = Math.sin(t * 7) * 2.6; p.praga = 1; p.onda = t * 9; p.boca = 'malandro'; },
    milho(t, p) { p.b = Math.sin(t * 6) * 2.4; p.praga = 1; p.onda = t * 7; p.boca = Math.floor(t * 2) % 2 ? 'malandro' : 'feliz'; },
    caupi(t, p) { p.b = Math.sin(t * 8) * 2.8; p.praga = 1; p.asa = 1; p.voo = Math.sin(t * 5) * 3; p.boca = 'malandro'; },
  };
  const FUNDO = { soja: ['#9ac7e8', '#7cb543'], milho: ['#f2c48a', '#8fbf3c'], caupi: ['#c8b4e0', '#6aa85e'] };

  const J = (Agro.JogoCampo = {
    cfg: CFG, dados: { TITULO: D.TITULO, PACIENTES, ETAPAS: D.ETAPAS }, ordem: D.ORDEM, tituloCurto: ['Agronomia'],
    operar: (J0, k) => Agro.Campo.abrir(k),
    escolha: {
      som: 'campo', fundo: FUNDO, jeito: JEITO, pergunta: D.PERGUNTA, palco: [96, 84, 90], sombra: false,
      pose(t, i) { return { b: Math.round(Math.sin(t * 2 + i) * 4) / 4, praga: 0, onda: 0, boca: 'feliz', ab: (t + i * 1.7) % 4.3 < 0.12 ? 0 : 1, asa: 0, voo: 0 }; },
      pinta(T, k, p, w, h, esc) {
        // o chão, a planta no meio e a praga na frente (com o mouse em cima)
        T.em(Math.round(w / 2), h - 3, 0, esc, esc, () => {
          T.forma((x, y) => Math.max(Math.abs(x) - 44, Math.abs(y - 2) - 4), [-46, -4, 46, 8], ['#4a2c1c', '#6e4428', '#94603a', '#bf8a55']);
          for (const dx of [-28, 28]) T.em(dx, 0, 0, 0.7, 0.7, () => Arte.pintaPlanta(T, k, p.b * 0.7, { vagens: true }));
          Arte.pintaPlanta(T, k, p.b, { vagens: true, praga: k === 'milho' ? 'cartucho' : k === 'caupi' ? 'mosca' : null });
        });
        T.contorno(Arte.LINHA[k]);
        if (p.praga) {
          const q = Bichos.POSE(); q.onda = p.onda; q.boca = p.boca; q.asa = p.asa; q.t = p.onda / 9; q.olho.ab = p.ab; q.olho.ox = -0.6;
          const e2 = esc * 0.75;
          T.em(Math.round(w / 2 + 22 * esc), Math.round(h - 14 * esc - (p.voo || 0) * esc), 0, -e2, e2, () => Bichos.pinta(T, PRAGA[k], q));
          T.contorno(Bichos.LINHA[PRAGA[k]]);
        }
      },
      enfeite(g, x, y) { R(g, x, y, 2, 1, 'rgba(255,255,255,0.45)'); R(g, x + 1, y - 1, 1, 3, 'rgba(255,255,255,0.3)'); }, // brilhinhos de sol
      botoes: () => [
        { rotulo: 'Sair', icone: 'xis', acao: () => Bio.fechar() },
        { rotulo: 'Ranking', icone: 'estrela', acao: () => Fluxo.outraJanela('ranking') },
        { rotulo: 'Figurinhas', icone: 'livro', acao: () => Fluxo.outraJanela('album') },   // (a 3ª vira "Álbum" na tela estreita)
      ],
    },
  });

  /* ================================================================ atalho de teste (só no endereço local) */
  // ?agro=aplicar&talhao=caupi abre direto nessa etapa; ?agro=1 abre na escolha
  const url = new URLSearchParams(location.search), pede = url.get('agro');
  if (pede && CFG.AJUSTE()) {
    const espera = setInterval(() => {
      if (!(DL.game && DL.game.map)) return;
      clearInterval(espera);
      setTimeout(() => {
        Fluxo.abrir(DL.game);
        const k = D.TALHOES[url.get('talhao')] ? url.get('talhao') : 'soja';
        if (D.ETAPAS.some((e) => e.id === pede)) Agro.Campo.abrir(k, { comeca: pede });
      }, 600);
    }, 300);
  }
})();
