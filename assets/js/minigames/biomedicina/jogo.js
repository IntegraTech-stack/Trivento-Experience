/* Trivento Experience — BIOMEDICINA · CLAREZA E GAMIFICAÇÃO (rodada 2). Vale para os 2 minigames.

   Bio.Jogo (J):
     J.comecar / J.acerto / J.erro / J.tick   a partida: pontos no lugar da ação, COMBO (x1 x2 x3), tempo
     J.Missao     a faixa do topo: ícone grande + 1 frase curta + as ETAPAS com ícones (onde estou) + botão "?"
     J.Guia       a enfermeira que fala em balões curtos (com rosto: feliz, preocupada, comemorando)
     J.Ajuda      aprender fazendo: a mão mostra a ação na 1ª vez; a SETA aponta o objetivo; parado 8 s →
                  dica automática (seta mais forte e a guia fala); o "?" mostra de novo
     J.fim        o fim: RESULTADO (3 linhas = 3 estrelas, medalha, rank, conquistas) → "O QUE VOCÊ
                  APRENDEU" (3 cartões) → FIGURINHAS (carta virando) → Jogar de novo / Voltar
     J.rank       Estagiário › Técnico › Biomédico › Doutor(a), pela soma das melhores estrelas
   As regras (pontos, combo, bônus, tempo da dica) ficam em dados-emergencias.js (D.REGRAS). */
(function () {
  'use strict';
  const DL = window.DL, Bio = DL.Bio, C = Bio.COR, R = Bio.R, Px = Bio.Px;
  const J = (Bio.Jogo = {});
  // O PERFIL: quem está usando a moldura agora (DL.Moldura.abrir(game, tela, { perfil })). Sem perfil = a Biomedicina.
  //   perfil = { dados: { REGRAS, NIVEIS, RANKS, CONQUISTAS, album }, salvo: Bio.criaSalvo('chave'),
  //              grupos: ['volei'] (somam estrelas para o rank), verifica(ctx, ganha) (as conquistas), guia: look }
  const PF = () => Bio.perfil || null;
  const D = () => (PF() && PF().dados) || DL.BioDados;
  const S = () => (PF() && PF().salvo) || Bio.salvo;
  J.S = S;
  const REG = () => D().REGRAS;
  const A = () => Bio.Arte;

  /* ================================================================ OS NÍVEIS (rodada 3, Fase 5; dados em D.NIVEIS) */
  // J.dificuldade: 'facil' | 'normal' | 'dificil' | 'plantao' (fica salvo). J.nivel(): a linha de D.NIVEIS
  Object.defineProperty(J, 'dificuldade', { get: () => S().nivel(), set: (v) => S().escolheNivel(v), enumerable: true });
  J.nivel = (id) => { const L = D().NIVEIS || []; return L.find((n) => n.id === (id || J.dificuldade)) || L[1] || {}; };
  // um nível com "libera" só abre com medalha naquele nível (ou num mais difícil)
  J.liberado = function (n) {
    if (!n || !n.libera) return true;
    const L = D().NIVEIS, i = L.findIndex((x) => x.id === n.libera);
    return L.slice(i).some((x) => x.id !== n.id && S().medalhaEm(x.id));
  };
  // o botão do nível (para os menus): toca para trocar (Fácil › Normal › Difícil › Plantão)
  J.seletorNivel = function (r) {
    const b = new Bio.Botao({ rotulo: '', r, acao: () => {
      const L = D().NIVEIS, i = L.findIndex((n) => n.id === J.dificuldade);
      for (let k = 1; k <= L.length; k++) {
        const n = L[(i + k) % L.length];
        if (J.liberado(n)) { J.dificuldade = n.id; Bio.som('cartao'); return; }
        const rr = r(), dono = J.nivel(n.libera);
        Bio.flutua(n.nome + ': ganhe medalha no ' + dono.nome, rr[0] + rr[2] / 2, rr[1] - 6, C.vermelhoC);
      }
    } });
    b.draw = function (g, t) {
      const [x, y, w, h] = this.rect(), d = this.apertado ? 1 : 0, N = J.nivel(), cy = y + d + Math.round(h / 2);
      Bio.caixa(g, x, y + d, w, h - d, C.creme, { sombra: !this.apertado });
      Bio.disco(g, x + 9, cy, 5, Px.K); Bio.disco(g, x + 9, cy, 4, N.cor);
      Bio.escreve(g, 'Nível: ' + N.nome, x + 17, cy - 4, C.tinta);
      // a setinha (toque para trocar)
      const ax = x + w - 9; for (let i2 = 0; i2 < 4; i2++) R(g, ax + i2, cy - 3 + i2, 1, 7 - 2 * i2, C.tinta);
      const pl = D().NIVEIS.find((n) => n.libera);
      if (pl && !J.liberado(pl) && w > 120) A().icone(g, 'cadeado', ax - 16, cy - 6, 1);
    };
    return b;
  };

  /* ================================================================ A PARTIDA (pontos, combo, tempo) */
  let P = null;
  J.comecar = function (o) {
    Bio.pontos.zera();
    P = Object.assign({ t: 0, combo: 0, maxCombo: 0, acertos: 0, erros: 0, errosMito: 0, ativo: true, comboT: 0, nivel: J.dificuldade, complicacoes: 0, ajudas: 0 }, o);
    J.ui.relogio = null; J.ui.flash = 0;
    return P;
  };
  J.partida = () => P;
  J.mult = () => { if (!P) return 1; const c = REG().combo; return c[Math.min(c.length - 1, Math.max(0, P.combo - 1))]; };
  J.tick = function (dt) { if (P && P.ativo && !Bio.cartaoAberto()) P.t += dt; if (P) P.comboT = Math.max(0, P.comboT - dt); };
  // um acerto: soma pontos × combo no lugar da ação, faíscas, "hit-stop"
  J.acerto = function (x, y, o) {
    o = o || {};
    if (!P) J.comecar({});
    P.combo++; P.acertos++; P.maxCombo = Math.max(P.maxCombo, P.combo); P.comboT = 1.2;
    const m = J.mult(), n = Math.round(((o.base || REG().acerto) * m * (J.nivel(P.nivel).mult || 1)) / 10) * 10;
    Bio.pontos.soma(n, x, y - 8);
    if (m > 1) Bio.flutua('COMBO x' + m, x, y + 4, m >= 3 ? Px.c('e') : Px.c('d'));
    Bio.estoura(x, y, [Px.c('d'), Px.c('f'), Px.c(8)], 12, { forma: 'faisca', v: 70 });
    Bio.estoura(x, y, [Px.c('c'), Px.c('v')], 6, { forma: 'mais', cima: true, v: 50 });
    Bio.hitstop(3);
    Bio.som('certo');
    return n;
  };
  // um erro: NÃO tira pontos; quebra o combo e conta para a estrela "Sem erros"
  J.erro = function (x, y, texto, o) {
    o = o || {};
    if (!P) J.comecar({});
    const tinha = P.combo;
    P.combo = 0; P.erros++; if (o.mito) P.errosMito++;
    Bio.pontos.erros++;
    // no Normal pra cima, errar custa TEMPO (nunca pontos): soma no cronômetro e tira do relógio da piora
    const custo = J.nivel(P.nivel).custoErro || 0;
    if (custo && !o.semCusto) { P.t += custo; if (J.ui.relogio) J.ui.relogio.t = Math.max(0.5, J.ui.relogio.t - custo); Bio.flutua('+' + custo + 's', x + 18, y + 12, Px.c(7)); }
    if (texto) Bio.flutua(texto, x, y, Px.c('r'), o.grande ? 2 : 1);
    if (tinha >= 2) Bio.flutua('combo perdido', x, y + 12, Px.c(7));
    Bio.tremer(0.18);
    Bio.som('errado');
  };

  /* ================================================================ A FAIXA DA MISSÃO (topo) */
  // altura da faixa; as telas começam a desenhar o jogo abaixo de J.topo()
  // em pé (tela estreita) a faixa ganha 2 linhas: a frase inteira em cima e as etapas embaixo (nada cortado)
  J.alt = () => (Bio.W < 260 ? 36 : 24);
  Object.defineProperty(J, 'ALT', { get: () => J.alt(), enumerable: true });
  // a FAIXA DO PACIENTE (logo abaixo da missão, só na emergência): quem é, o que tem, a saúde e o relógio
  // (tela baixa, celular deitado: uma linha só, 12 px; senão 2 linhas com o rosto, 18 px)
  J.altPac = () => (Bio.H < 240 ? 12 : 18);
  J.temPaciente = () => !!(J.ui && J.ui.ativo && (J.ui.faixa || (J.ui.saude && J.ui.paciente)));
  J.temFaixa = J.temPaciente;
  J.topo = () => Bio.ALT_BARRA + 3 + J.alt() + 2 + (J.temPaciente() ? J.altPac() + 1 : 0);
  J.Missao = class {
    constructor(o) { Object.assign(this, { etapas: [], atual: 0, icone: 'sirene', texto: '', t: 0, troca: 0 }, o);
      const self = this;
      this.botao = new Bio.Botao({ rotulo: '?', cor: Px.c('i'), r: () => { const y = Bio.ALT_BARRA + 4; return J.alt() > 24 ? [Bio.W - 24, y + 18, 20, 15] : [Bio.W - 24, y, 20, J.alt() - 2]; }, acao: () => self.ajuda && self.ajuda() });
    }
    set(icone, texto) { if (texto !== this.texto) { this.troca = 0; Bio.som('cartao'); } this.icone = icone; this.texto = texto; }
    etapa(i) { if (i !== this.atual) { this.atual = i; this.troca = 0; } }
    update(dt) { this.t += dt; this.troca += dt; }
    draw(g) {
      this._quadro = performance.now();
      const W = Bio.W, y = Bio.ALT_BARRA + 3, h = J.alt(), t = this.t, duas = h > 24, hl = duas ? 19 : h;
      // a faixa
      R(g, 0, y - 1, W, h + 2, Px.K);
      Px.transicao(g, 0, y, W, h, Bio.tc('faixa'), Bio.tc('faixa2'));
      R(g, 0, y, W, 1, Bio.tc('linha'));
      // o ícone grande num selo amarelo (pula quando a missão troca)
      const pula = this.troca < 0.4 ? Math.round(Math.sin(this.troca * 20) * 2) : 0;
      const iy = y + Math.round(hl / 2), ir = duas ? 9 : 11;
      Bio.disco(g, 13, iy, ir, Px.K); Bio.disco(g, 13, iy, ir - 1, Px.c('d')); Bio.disco(g, 12, iy - 1, ir - 4, Px.c('f'));
      if (A().temIcone(this.icone)) A().icone(g, this.icone, 7, iy - 6 + pula, 1);
      if (duas) R(g, 4, y + hl, W - 8, 1, Bio.tc('linha'));
      // as etapas (à direita): bolinhas com ícone; feita = ✓ verde; agora = amarela pulsando
      const n = this.etapas.length, cw = W >= 300 ? 22 : duas ? 20 : 14, ex0 = duas ? Math.round((W - n * cw) / 2) : W - 28 - n * cw;
      this.etapas.forEach((e, i) => {
        const cx = ex0 + i * cw + cw / 2, cy = duas ? y + hl + 8 : y + h / 2, feita = i < this.atual, agora = i === this.atual;
        if (i > 0) R(g, cx - cw + 5, cy, cw - 10, 1, feita || agora ? Px.c('c') : Bio.tc('linha'));
        const r = duas ? (agora ? 6 + Math.round((Math.sin(t * 6) + 1) / 2) : 5) : agora ? 8 + Math.round((Math.sin(t * 6) + 1) / 2) : 7;
        Bio.disco(g, cx, cy, r + 1, Px.K); Bio.disco(g, cx, cy, r, feita ? Px.c('x') : agora ? Px.c('d') : Bio.tc('linha'));
        if (feita) { R(g, cx - 3, cy, 2, 2, Px.c(8)); R(g, cx - 1, cy + 1, 2, 2, Px.c(8)); R(g, cx + 1, cy - 2, 2, 3, Px.c(8)); R(g, cx + 3, cy - 3, 1, 2, Px.c(8)); }
        else if (W >= 300 && e.icone && A().temIcone(e.icone)) { g.globalAlpha = agora ? 1 : 0.5; A().icone(g, e.icone, cx - 6, cy - 6, 1); g.globalAlpha = 1; }
        else Bio.escreve(g, String(i + 1), cx + 1, cy - 3, agora ? Px.K : Bio.tc('apagado'), { alinha: 'c' });
      });
      // a frase da missão (some e volta quando troca)
      const k = Math.min(1, this.troca / 0.25), maxW = duas ? W - 28 - 4 : ex0 - 30;
      g.globalAlpha = k;
      let s = this.texto;
      while (s.length > 4 && Bio.larg(s, 1) > maxW) s = s.slice(0, -2) + '…';
      Bio.escreve(g, s, 28, y + Math.round(hl / 2) - 3 + Math.round((1 - k) * 4), Px.c(8), { sombra: Px.K });
      g.globalAlpha = 1;
      // o combo (selo piscando ao lado das etapas)
      const m = J.mult();
      if (m > 1 && P && P.combo > 1) {
        const bx = duas ? 4 : ex0 - 30, by = duas ? y + hl + 2 : y + 4;
        R(g, bx - 1, by - 1, 26, duas ? 15 : h - 6, Px.K); R(g, bx, by, 24, duas ? 13 : h - 8, m >= 3 ? Px.c('e') : Px.c('s'));
        Bio.escreve(g, 'x' + m, bx + 12, by + 4, Px.c('f'), { alinha: 'c', sombra: Px.K });
      }
    }
  };

  /* ================================================================ A FAIXA DE STATUS (abaixo da missão, durante a partida)
     Um rosto + 2 linhas (quem / o quê) + uma barra (0..1) + um texto à direita. Fica numa faixa própria (J.topo já
     desconta a altura): não cobre a cena. Na emergência é o PACIENTE (nome, caso, saúde, "piora em"); outro minigame
     põe J.ui.faixa = { look, humor, nome, sub, v (0..1 ou null), direita, corDireita, alerta } (ou uma função que
     devolve isso a cada quadro). */
  J.dadosFaixa = function (t) {
    const f = J.ui.faixa;
    if (f) return typeof f === 'function' ? f(t) : f;
    const s = J.ui.saude, pac = J.ui.paciente; if (!s || !pac) return null;
    const rl = J.ui.relogio, seg = rl ? Math.max(0, Math.ceil(rl.t)) : 0;
    const alerta = !!(rl && !s.parada && rl.t < 10);
    return { look: pac.look, humor: s.parada ? 'feliz' : 'preocupada', nome: pac.nome, sub: pac.caso, v: s.v, coracao: true,
      direita: s.parada ? 'ESTÁVEL' : rl ? (Bio.W >= 300 ? 'piora em ' : '') + Math.floor(seg / 60) + ':' + String(seg % 60).padStart(2, '0') : '',
      corDireita: s.parada ? Px.c('c') : alerta && Math.floor(t * 4) % 2 ? Px.c('r') : alerta ? '#ffffff' : Bio.tc('sub') };
  };
  J.desenhaFaixa = function (g, t) {
    const f = J.dadosFaixa(t); if (!f) return;
    const W = Bio.W, y = Bio.ALT_BARRA + 3 + J.alt() + 2, h = J.altPac(), K = Px.K, fina = h < 18;
    R(g, 0, y - 1, W, h + 2, K); R(g, 0, y, W, h, Bio.tc('status')); R(g, 0, y, W, 1, Bio.tc('status2'));
    // o rosto; na faixa fina, só o alto da cabeça (cabelo e olhos)
    const fw = f.look ? (fina ? 12 : 17) : 0, fh = h - 2;
    if (f.look) {
      R(g, 3, y + 1, fw, fh, '#cde9e4'); g.save(); g.beginPath(); g.rect(3, y + 1, fw, fh); g.clip();
      Px.rosto(g, f.look, fina ? 1 : 3, fina ? y - 1 : y + 2, 1, f.humor || 'feliz', t); g.restore();
      R(g, 2, y + 1, 1, fh, K); R(g, 3 + fw, y + 1, 1, fh, K);
    }
    // a barra e o texto (à direita)
    const txtR = f.direita || '', temBarra = typeof f.v === 'number';
    const bw = temBarra ? (W >= 300 ? 56 : 36) : 0, tw = fina && txtR ? Bio.larg(txtR, 1) + 6 : 0, bx = W - bw - 6 - tw, by = y + 3;
    if (temBarra) {
      const v = Math.max(0, Math.min(1, f.v)), baixa = v < 0.3 && Math.floor(t * 4) % 2;
      if (f.coracao) Px.draw(g, 'coracao', bx - 7, by - 1, { quadro: Math.floor(t * (1 + (1 - v) * 2)) % 2, sombra: false });
      R(g, bx - 1, by, bw + 2, 7, K); R(g, bx, by + 1, bw, 5, Bio.tc('poço'));
      R(g, bx, by + 1, Math.round(bw * v), 5, f.corBarra || (baixa ? Px.c(8) : v < 0.35 ? Px.c('r') : v < 0.7 ? Px.c('d') : Px.c('c')));
      R(g, bx, by + 1, Math.round(bw * v), 1, 'rgba(255,255,255,0.4)');
    }
    if (txtR) Bio.escreve(g, txtR, W - 5, fina || !temBarra ? y + (fina ? 3 : Math.round(h / 2) - 3) : y + 11, f.corDireita || Bio.tc('sub'), { alinha: 'd' });
    // as 2 linhas (cortadas com "…" se faltar espaço)
    const x0 = 3 + fw + (f.look ? 5 : 3), fimX = temBarra ? bx - 12 : W - 8 - (txtR ? Bio.larg(txtR, 1) + 6 : 0), maxW = fimX - x0;
    const corta = (str) => { let q = String(str || ''); while (q.length > 3 && Bio.larg(q, 1) > maxW) q = q.slice(0, -2) + '…'; return q; };
    if (fina) { Bio.escreve(g, corta(f.sub ? f.nome + ' · ' + f.sub : f.nome), x0, y + 3, '#ffe08a'); return; }
    Bio.escreve(g, corta(f.nome), x0, f.sub ? y + 2 : y + Math.round(h / 2) - 3, '#ffe08a');
    if (f.sub) Bio.escreve(g, corta(f.sub), x0, y + 10, Bio.tc('sub'));
  };
  J.desenhaSaude = J.desenhaFaixa; // (o nome antigo)

  /* ================================================================ A INTERFACE COMUM (missão + guia em todas as telas da partida) */
  // J.ui.ativo: ligada do começo da partida até o resultado. As telas antigas (fases) usam a faixa da
  // missão no lugar da sua instrução (E.instrucao chama J.instrucao); a guia fica no canto.
  J.ui = { ativo: false, missao: null, guia: null, ocioso: 0 };
  J.ligaUI = function (o) {
    J.ui.missao = new J.Missao(Object.assign({ ajuda: () => J.pedeAjuda(true) }, o && o.missao));
    J.ui.guia = new J.Guia(o && o.guia);
    J.ui.ativo = true; J.ui.ocioso = 0; J.ui.saude = null; J.ui.paciente = null; J.ui.estacao = null; J.ui.faixa = null;
    return J.ui;
  };
  J.desligaUI = () => { J.ui.ativo = false; J.ui.estacao = null; };
  // a estação aberta agora (a sala põe { titulo, curto, voltar } ao entrar numa estação): a barra de cima mostra
  // o título dela e o botão "Sala" (volta sem terminar)
  J.estacao = () => (J.ui.ativo ? J.ui.estacao || null : null);
  // a ajuda da tela atual (o botão "?" e a dica automática chamam isto)
  J.pedeAjuda = function (manual) {
    const tela = Bio.telaAtual && Bio.telaAtual();
    J.ui.ocioso = 0;
    // no Difícil e no Plantão o "?" tem uso limitado (um único pedido de ajuda)
    const N = J.nivel(P && P.nivel);
    if (manual && P && N.ajudas != null) {
      if (P.ajudas >= N.ajudas) { if (J.ui.guia) J.ui.guia.fala('Sem mais ajuda no ' + N.nome + '. Você consegue!', 'preocupada'); Bio.som('errado'); return; }
      P.ajudas++;
      Bio.flutua('Ajuda usada (' + (N.ajudas - P.ajudas) + ' restante)', Bio.W - 60, J.topo() + 4, Px.c(7));
    }
    if (tela && tela.ajuda) tela.ajuda(true);
    else if (J.ui.guia) J.ui.guia.fala(J.ui.missao ? J.ui.missao.texto : 'Você consegue!', 'fala');
  };
  J.tocou = () => { J.ui.ocioso = 0; };
  J.passo = function (dt, tela) {
    J.tick(dt);
    if (!J.ui.ativo) return;
    if (J.ui.missao) J.ui.missao.update(dt);
    if (J.ui.guia) J.ui.guia.update(dt);
    // a saúde do paciente piora devagar (nunca chega a zero: não existe game over)
    const s = J.ui.saude, N = J.nivel(P && P.nivel);
    if (s && !s.parada && !Bio.cartaoAberto() && !(tela && tela.semRelogio)) s.v = Math.max(0.12, s.v - (N.piora != null ? N.piora : REG().pioraPorSegundo) * dt);
    // o relógio "piora em": acabou = COMPLICAÇÃO (sem game over: a saúde cai, conta como erro, o relógio volta)
    const rl = J.ui.relogio;
    if (rl && s && !s.parada && !Bio.cartaoAberto() && !(tela && tela.semRelogio)) { rl.t -= dt; if (rl.t <= 0) J.complicacao(); }
    J.ui.flash = Math.max(0, (J.ui.flash || 0) - dt);
    if (Bio.cartaoAberto() || (tela && tela.semAjuda)) { J.ui.ocioso = 0; return; }
    J.ui.ocioso += dt;
    const ocioso = N.ocioso !== undefined ? N.ocioso : REG().ocioso;
    if (ocioso != null && J.ui.ocioso > ocioso) J.pedeAjuda(false);
  };
  // liga o relógio da piora (a sala chama no começo e a cada estação concluída)
  J.relogio = function () { const N = J.nivel(P && P.nivel); if (!N.tempoPiora) { J.ui.relogio = null; return; } J.ui.relogio = { t: N.tempoPiora, max: N.tempoPiora }; };
  J.complicacao = function (motivo) {
    const N = J.nivel(P && P.nivel), s = J.ui.saude, rl = J.ui.relogio;
    if (P) P.complicacoes++;
    if (s) s.v = Math.max(0.12, s.v - (N.complicacao || 0.15));
    if (rl) rl.t = Math.round(rl.max * 0.75);
    J.ui.flash = 0.7;
    Bio.banner('COMPLICAÇÃO!', C.vermelho, 1.6); Bio.tremer(0.3);
    J.erro(Bio.W / 2, J.topo() + 46, null, { semCusto: true });
    if (J.ui.guia) J.ui.guia.fala(motivo || 'Ele piorou! Precisamos ser mais rápidos.', 'preocupada');
  };
  // a faixa da missão no lugar da instrução das telas antigas: devolve onde o conteúdo começa
  J.instrucao = function (g, texto) {
    const m = J.ui.missao;
    if (texto && m.texto !== texto) m.set(m.icone, texto);
    m.draw(g);
    return J.topo();
  };
  J.desenhaUI = function (g, t, tela) {
    if (!J.ui.ativo || !tela || tela.semUI) return;
    // a tela pisca em vermelho na complicação
    if (J.ui.flash > 0 && Math.floor(J.ui.flash * 8) % 2) { g.globalAlpha = 0.25; R(g, 0, 0, Bio.W, Bio.H, '#e04a3f'); g.globalAlpha = 1; }
    // a guia: no canto (as telas com a sala desenham a guia elas mesmas e marcam tela.guiaNaCena)
    if (J.ui.guia && !tela.guiaNaCena) J.ui.guia.draw(g);
    if (J.desenhaSaude && J.ui.missao && performance.now() - (J.ui.missao._quadro || 0) < 250) J.desenhaSaude(g, t);
  };
  J.botoesUI = function (tela) {
    if (!J.ui.ativo || !tela || tela.semUI || !J.ui.missao || performance.now() - (J.ui.missao._quadro || 0) > 250) return [];
    return [J.ui.missao.botao];
  };

  /* ================================================================ A GUIA (enfermeira com balão) */
  J.Guia = class {
    constructor(o) { Object.assign(this, { look: (PF() && PF().guia) || Px.LOOKS.enfermeira, texto: '', humor: 'feliz', t: 0, ft: 0, dur: 0, fila: [] }, o); }
    // fala (máx. ~12 palavras). humor: 'feliz' | 'preocupada' | 'comemora' | 'fala'
    fala(texto, humor, dur) {
      if (!texto) return;
      this.texto = texto; this.humor = humor || 'feliz'; this.ft = 0; this.dur = dur || Math.max(2.6, texto.length * 0.07);
    }
    calada() { this.texto = ''; }
    update(dt) { this.t += dt; if (this.texto) { this.ft += dt; if (this.ft > this.dur + 0.3) this.texto = ''; } }
    falando() { return !!this.texto && this.ft < this.dur; }
    // o humor do rosto agora (enquanto fala, a boca mexe)
    rostoAgora() { return this.texto && this.ft < this.texto.length / 30 ? 'fala' : this.humor; }
    // desenha só o balão sobre um ponto da cena (a guia está na sala); ou, sem ponto, o retrato no canto
    draw(g, ponto) {
      const t = this.t;
      if (!this.texto) return;
      const n = Math.min(this.texto.length, Math.floor(this.ft * 30)), s = this.texto.slice(0, n);
      const k = Math.min(1, this.ft / 0.15) * (this.ft > this.dur ? Math.max(0, 1 - (this.ft - this.dur) / 0.3) : 1);
      if (ponto) { Px.balao(g, s || ' ', ponto[0], ponto[1], { maxW: Math.min(150, Bio.W - 20), k }); return; }
      g.globalAlpha = k;
      const [rx, ry] = this.retrato(g, t);
      g.globalAlpha = 1;
      // o balão à direita do retrato (o rabinho aponta para o rosto)
      const ls = Bio.quebra(s || ' ', Math.min(170, Bio.W - 60) - 10, 1), bh = ls.length * 11 + 7;
      Px.balao(g, s || ' ', rx + 40, ry + bh + 5, { maxW: Math.min(170, Bio.W - 60), k, x0: rx + 38 });
    }
    // o retrato (só enquanto fala): logo abaixo da faixa da missão, à esquerda
    retrato(g, t) {
      const x = 4, y = J.topo() + 2;
      R(g, x - 1, y - 1, 36, 36, Px.K); Px.dither(g, x, y, 34, 34, '#cde9e4', '#bfe0da');
      Px.rosto(g, this.look, x + 1, y + 3, 2, this.rostoAgora(), t);
      R(g, x, y + 31, 34, 3, Px.c('x'));
      return [x, y];
    }
  };

  /* ================================================================ AJUDA (aprender fazendo) */
  // { alvo: () => [x, y], destino: () => [x, y] (para arrastar), texto, chave, guia }
  J.Ajuda = class {
    constructor(o) { Object.assign(this, { ocioso: 0, forte: false, ligada: true }, o); this.primeira(); }
    primeira() {
      if (!this.alvo) return;
      const a = this.alvo, d = this.destino;
      if (d) Bio.dicaArrasta(() => a()[0], () => a()[1], () => d()[0], () => d()[1], this.chave);
      else Bio.dica(() => a()[0], () => a()[1], this.chave);
    }
    acao() { this.ocioso = 0; this.forte = false; }
    troca(o) { Object.assign(this, o); this.acao(); this.primeira(); }
    mostra() {
      if (!this.alvo) return;
      const a = this.alvo, d = this.destino;
      if (d) Bio.dicaArrasta(() => a()[0], () => a()[1], () => d()[0], () => d()[1]);
      else Bio.dica(() => a()[0], () => a()[1]);
      if (this.guia && this.texto) this.guia.fala(this.texto, 'fala');
      this.forte = true; this.ocioso = 0;
    }
    update(dt) {
      if (!this.ligada || Bio.cartaoAberto()) return;
      this.ocioso += dt;
      const oc = J.nivel(P && P.nivel).ocioso; if (oc !== null && this.ocioso > (oc || REG().ocioso)) { this.mostra(); }
    }
    draw(g, t) {
      if (!this.ligada || !this.alvo) return;
      const [x, y] = (this.seta || this.alvo)();
      Px.seta(g, x, y - 6, t, this.forte);
    }
  };

  /* ================================================================ RANK */
  J.estrelasTotais = function () {
    const s = S().le(), grupos = (PF() && PF().grupos) || ['emerg', 'laminas'];
    let n = 0;
    for (const gr of grupos) for (const k in s[gr] || {}) n += s[gr][k];
    return n;
  };
  J.rank = function (est) {
    const n = est == null ? J.estrelasTotais() : est, L = D().RANKS;
    let i = 0;
    for (let k = 0; k < L.length; k++) if (n >= L[k].estrelas) i = k;
    const prox = L[i + 1];
    return { i, nome: L[i].nome, n, prox: prox ? prox.estrelas : null, de: L[i].estrelas, proxNome: prox ? prox.nome : null };
  };
  // o selo do rank (para menus e resultado): (x, y) canto; devolve a largura
  J.seloRank = function (g, x, y, t, rk) {
    rk = rk || J.rank();
    return DL.MG.selo(g, x, y, rk); // (o mesmo desenho, no módulo comum dos minigames)
  };

  /* ================================================================ CONQUISTAS */
  J.verifica = function (ctx) {
    const novas = [], ganha = (id) => { if (S().conquista(id)) novas.push((D().CONQUISTAS || []).find((c) => c.id === id)); };
    if (PF()) { if (PF().verifica) PF().verifica(ctx, ganha); return novas.filter(Boolean); }
    if (ctx.grupo === 'emerg' && (ctx.id === 'cobra' || ctx.id === 'abelha') && !ctx.errosMito) ganha('sem_mitos');
    if (ctx.grupo === 'emerg' && !ctx.erros) ganha('mao_de_ouro');
    if (ctx.grupo === 'laminas' && !ctx.erros) ganha('olho_de_aguia');
    if (D().emergencias.every((e) => S().estrelas('emerg', e.id) > 0)) ganha('salvou_3');
    if (ctx.maxCombo >= 3) ganha('combo_x3');
    if (ctx.rapido) ganha('relampago');
    if (D().album.every((it) => S().tem(it.id))) ganha('colecionador');
    if (ctx.maxCombo >= 5) ganha('combo_x5');
    if (ctx.chavePrimeira) ganha('chave_primeira');
    if (ctx.grupo === 'emerg' && (ctx.nivel === 'dificil' || ctx.nivel === 'plantao') && !ctx.complicacoes) ganha('sem_complicacao');
    if (ctx.nivel === 'plantao') ganha('plantao_completo');
    return novas.filter(Boolean);
  };

  /* ================================================================ CARTAS (figurinhas com raridade) */
  // (a carta e as raridades ficam no módulo comum dos minigames: o mesmo desenho de antes)
  J.RAR = DL.MG.RAR;
  // k: 0 = de costas, 1 = de frente (o meio da virada achata a carta). verso: mostra a frase técnica
  J.carta = DL.MG.carta;

  /* ================================================================ O FIM: resultado → aprendeu → figurinhas */
  // o: { titulo, grupo: 'emerg' | 'laminas', id, aprendeu: [{ icone, titulo, texto }], itens: [ids],
  //      deNovo(), voltar(), voltarRotulo }
  J.fim = function (o) {
    J.desligaUI();
    const r = REG(), p = P || J.comecar({});
    p.ativo = false;
    const N = J.nivel(p.nivel), alvo = Math.round((o.tempoAlvo || 120) * (o.tempoFixo ? 1 : N.tempoAlvo || 1)), rapido = p.t <= alvo, semErros = p.erros === 0;
    // (o.linhas / o.estrelas: um minigame com outra pontuação manda as suas 3 linhas, cada uma { icone, nome,
    //  valor, ok, bonus }, e as estrelas; sem isso valem Acertos / Velocidade / Sem erros)
    const estrelas = o.estrelas || 1 + (rapido ? 1 : 0) + (semErros ? 1 : 0);
    const antes = J.rank();
    const plantao = (D().NIVEIS || []).find((n) => n.libera), plantaoAntes = plantao ? J.liberado(plantao) : true;
    S().vence(o.grupo, o.id, estrelas);
    S().venceNivel(o.grupo, o.id, N.id, estrelas);
    // figurinhas LENDÁRIAS só no Difícil e no Plantão
    const lendaria = (id) => { const it = (D().album || []).find((x) => x.id === id); return it && it.raridade === 'lendaria'; };
    const itens = (o.itens || []).filter((id) => N.raras || !lendaria(id));
    const rarasFora = (o.itens || []).filter((id) => !N.raras && lendaria(id) && !S().tem(id)).length;
    const novosItens = itens.filter((id) => S().ganha(id));
    const complicacoes = (p.complicacoes || 0) + (p.semComplicacao === false ? 1 : 0);
    const conquistas = J.verifica({ grupo: o.grupo, id: o.id, erros: p.erros, errosMito: p.errosMito, rapido, maxCombo: p.maxCombo, nivel: N.id, chavePrimeira: !!p.chavePrimeira, complicacoes });
    const liberouPlantao = plantao && !plantaoAntes && J.liberado(plantao);
    const depois = J.rank();
    const linhas = o.linhas || [
      { icone: 'estrela', nome: 'Acertos', valor: p.acertos + '', ok: true, bonus: 0 },
      { icone: 'play', nome: 'Velocidade', valor: tempoTxt(p.t), ok: rapido, bonus: rapido ? r.bonusRapido : 0 },
      { icone: 'coracao', nome: 'Sem erros', valor: p.erros ? p.erros + (p.erros === 1 ? ' erro' : ' erros') : 'perfeito!', ok: semErros, bonus: semErros ? r.bonusSemErros : 0 },
    ];
    // o ranking local (5 melhores) deste desafio neste nível, com os bônus que a tela vai somar
    const total = Bio.pontos.valor + linhas.reduce((a, L) => a + L.bonus, 0);
    const posicao = S().placar(o.grupo + ':' + o.id + ':' + N.id, total);
    const ctx = { o, p, estrelas, linhas, novosItens, conquistas, antes, depois, N, total, posicao, rarasFora, liberouPlantao };
    return telaResultado(ctx);
  };
  const tempoTxt = (s) => { s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  function fundoFim(g, t) { Bio.fundoFesta(g, t); }
  function telaResultado(ctx) {
    const { o, linhas, estrelas } = ctx;
    let t = 0, vistas = 0, somou = 0;
    const medalha = ['medalha_bronze', 'medalha_prata', 'medalha_ouro'][estrelas - 1];
    const nomeMed = ['BRONZE', 'PRATA', 'OURO'][estrelas - 1];
    function caixa() { const W = Bio.W, H = Bio.H, cw = Math.min(W - 12, 300), ch = Math.min(H - Bio.ALT_BARRA - 8, Bio.emPe() ? 330 : 210); return [Math.round((W - cw) / 2), Bio.ALT_BARRA + 4 + Math.round((H - Bio.ALT_BARRA - 8 - ch) / 2), cw, ch]; }
    const seguir = new Bio.Botao({ rotulo: 'Continuar', icone: 'play', cor: Px.c('d'), principal: true, pulsa: true,
      r: () => { const [x, y, w, h] = caixa(); return [x + w / 2 - 50, y + h - 26, 100, 20]; },
      acao: () => { if (t < 2.4) { t = 2.4; return; } Bio.ir(telaAprendeu(ctx)); } });
    // sem "o que você aprendeu" e sem figurinhas: o resultado já termina com Jogar de novo / Voltar
    const curto = !(o.aprendeu && o.aprendeu.length) && !(o.itens && o.itens.length);
    // (caixa estreita: os dois botões vão um embaixo do outro, na largura toda, para nenhum rótulo cortar)
    const rotVoltar = o.voltarRotulo || 'Voltar';
    const pilha = () => { const w = caixa()[2], bw = Math.min(130, Math.floor((w - 24) / 2)); return curto && Math.max(Bio.larg('Jogar de novo', 1) + 26, Bio.larg(rotVoltar, 1) + 14) > bw; };
    const rBotao = (i) => () => { const [x, y, w, h] = caixa(); if (pilha()) { const bw = Math.min(160, w - 20); return [Math.round(x + (w - bw) / 2), y + h - 48 + i * 23, bw, 20]; } const bw = Math.min(130, Math.floor((w - 24) / 2)); return [i ? x + w / 2 + 4 : x + w / 2 - bw - 4, y + h - 26, bw, 20]; };
    const fimBotoes = curto ? [
      new Bio.Botao({ rotulo: 'Jogar de novo', icone: 'play', cor: Px.c('d'), principal: true, r: rBotao(0), acao: () => { if (t < 2.4) { t = 2.4; return; } if (o.deNovo) o.deNovo(); } }),
      new Bio.Botao({ rotulo: rotVoltar, cor: Px.c(7), r: rBotao(1), acao: () => { if (t < 2.4) { t = 2.4; return; } if (o.voltar) o.voltar(); else Bio.fechar(); } }),
    ] : [seguir];
    return {
      titulo: o.titulo, pontos: true, botoes: fimBotoes,
      entrar() { t = 0; Bio.som('fase'); },
      update(dt) {
        t += dt;
        const n = Math.min(3, Math.floor((t - 0.4) / 0.45) + 1);
        if (t > 0.4 && n > vistas) {
          vistas = n; const L = linhas[n - 1], [x, y] = posLinha(n - 1);
          if (L.ok) { Bio.estoura(x + 10, y + 5, [Px.c('d'), Px.c('f')], 12, { forma: 'faisca' }); Bio.som('estrela'); }
          if (L.bonus && somou < n) { Bio.pontos.soma(L.bonus, x + 120, y); }
          somou = n;
        }
        if (t > 1.9 && t - dt <= 1.9) { const [x, y, w] = caixa(); Bio.estoura(x + w - 34, y + 40, [Px.c('d'), Px.c(8)], 24, { v: 90 }); Bio.som('fase'); }
        if (t > 2.3 && t - dt <= 2.3 && ctx.depois.i > ctx.antes.i) Bio.banner('SUBIU: ' + ctx.depois.nome.toUpperCase() + '!', Px.c('h'), 2);
        if (t > 3.2 && t - dt <= 3.2 && ctx.liberouPlantao) { Bio.banner('PLANTÃO LIBERADO!', C.vermelho, 2.4); const [x, y, w] = caixa(); Bio.estoura(x + w / 2, y + 30, [C.vermelho, Px.c('d'), Px.c(8)], 40, { v: 130 }); }
      },
      draw(g) {
        fundoFim(g, t);
        const [x, y, w, h] = caixa();
        Bio.caixa(g, x, y, w, h, C.creme);
        Bio.escreve(g, estrelas === 3 ? 'PERFEITO!' : estrelas === 2 ? 'MUITO BEM!' : 'CONCLUÍDO!', x + 10, y + 8, C.verdeE, { esc: w > 220 ? 2 : 1 });
        // as 3 linhas, cada uma com a sua estrela
        const lw = larguraLinhas();
        linhas.forEach((L, i) => {
          if (i >= vistas) return;
          const [lx, ly] = posLinha(i);
          R(g, lx, ly - 3, lw, 15, i % 2 ? 'rgba(0,0,0,0.04)' : 'rgba(0,0,0,0.08)');
          A().icone(g, L.icone, lx + 2, ly - 1, 1);
          Bio.escreve(g, L.nome, lx + 18, ly + 2, C.tinta);
          // (linha estreita: o valor perde o "!" e, se ainda encostar no nome, vira só a estrela)
          let val = L.valor; if (Bio.larg(L.nome + '  ' + val, 1) > lw - 38) val = String(val).replace(/!$/, '');
          if (Bio.larg(L.nome + '  ' + val, 1) <= lw - 38) Bio.escreve(g, val, lx + lw - 20, ly + 2, L.ok ? C.verdeE : C.cinzaE, { alinha: 'd' });
          A().estrelaGrande(g, lx + lw - 9, ly + 4, L.ok, Bio.saidaVolta(Math.min(1, (t - 0.4 - i * 0.45) / 0.3)) * 0.42);
        });
        // a medalha (cai e balança)
        if (t > 1.7) {
          const k = Bio.saidaVolta(Math.min(1, (t - 1.7) / 0.4)), mx = x + w - 34, my = y + (Bio.emPe() ? 30 : 40) - Math.round((1 - k) * 30);
          Px.draw(g, medalha, mx, my + Math.round(Math.sin(t * 3) * 1), { esc: 3, sombra: false });
          Bio.escreve(g, nomeMed, mx, my + 20, C.tinta, { alinha: 'c' });
        }
        // o rank e as conquistas novas
        if (t > 2.2) {
          const ry = posLinha(3)[1] + 4;
          const seloW = J.seloRank(g, x + 10, ry, t, ctx.depois) || 80;
          var fimConq = ry + 14; // (até onde vão as conquistas: o aviso das lendárias não pode cair em cima)
          // (não passa por cima da linha do nível: as que não cabem viram "+N conquistas" na última vaga)
          let cabem = 0; while (ry + 20 + cabem * 14 + 10 <= y + h - (pilha() ? 63 : 40) - 10) cabem++;
          const nC = ctx.conquistas.length, mostra = nC > cabem ? Math.max(0, cabem - 1) : nC;
          ctx.conquistas.slice(0, mostra).forEach((c, i) => {
            const cy = ry + 20 + i * 14;
            fimConq = cy + 10;
            A().icone(g, c.icone, x + 10, cy, 1);
            Bio.escreve(g, 'Conquista: ' + c.nome, x + 26, cy + 3, Px.c('h'));
          });
          if (nC && cabem === 0) { const txt = '+' + nC + (nC === 1 ? ' conquista' : ' conquistas'); if (x + 10 + seloW + 8 + Bio.larg(txt, 1) <= x + w - 70) Bio.escreve(g, txt, x + 10 + seloW + 8, ry + 3, Px.c('h')); }
          if (mostra < nC && cabem > 0) { const cy = ry + 20 + mostra * 14; fimConq = cy + 10; Bio.escreve(g, '+' + (nC - mostra) + (mostra ? ' conquistas' : ' conquistas novas'), x + 26, cy + 3, Px.c('h')); }
          // o nível, o ranking local e o aviso das lendárias
          const N = ctx.N, ny = y + h - (pilha() ? 63 : 40);
          Bio.disco(g, x + 15, ny + 3, 4, Px.K); Bio.disco(g, x + 15, ny + 3, 3, N.cor);
          const pos = ctx.posicao === 1 ? 'RECORDE!' : ctx.posicao ? ctx.posicao + 'º no ranking' : 'fora do top 5';
          // (caixa estreita: a posição no ranking desce para a linha de baixo, em vez de passar da borda)
          const linha1 = N.nome + ' · ' + Math.round(ctx.total) + ' pts', cor = ctx.posicao === 1 ? Px.c('h') : C.tinta;
          if (Bio.larg(linha1 + ' · ' + pos, 1) <= w - 31) Bio.escreve(g, linha1 + ' · ' + pos, x + 23, ny, cor);
          else { Bio.escreve(g, linha1, x + 23, ny - 5, cor); Bio.escreve(g, pos, x + 23, ny + 5, cor); }
          if (ctx.rarasFora && Bio.W >= 260) {
            const aviso = 'Figurinha LENDÁRIA: só no Difícil!', aw = Bio.larg(aviso, 1);
            if (ny - 12 > fimConq) Bio.escreve(g, aviso, x + w - 8, ny - 12, Px.c('e'), { alinha: 'd' });
            else if (x + 10 + seloW + 8 < x + w - 8 - aw) Bio.escreve(g, aviso, x + w - 8, posLinha(3)[1] + 8, Px.c('e'), { alinha: 'd' });
          }
        }
      },
    };
    function posLinha(i) { const [x, y] = caixa(); return [x + 10, y + (Bio.emPe() ? 70 : 34) + i * 18]; }
    function larguraLinhas() { const [, , w] = caixa(); return Bio.emPe() ? w - 20 : w - 80; }
  }

  function telaAprendeu(ctx) {
    const { o } = ctx;
    let t = 0;
    const cartoes = (o.aprendeu || []).slice(0, 3);
    function rect(i) {
      const W = Bio.W, H = Bio.H, emPe = Bio.emPe(), n = cartoes.length;
      if (emPe) { const w = Math.min(W - 16, 220), h = Math.floor((H - Bio.ALT_BARRA - 70) / n) - 6; return [Math.round((W - w) / 2), Bio.ALT_BARRA + 30 + i * (h + 6), w, h]; }
      const w = Math.floor((W - 16 - (n - 1) * 8) / n), h = Math.min(120, H - Bio.ALT_BARRA - 66);
      return [8 + i * (w + 8), Bio.ALT_BARRA + 30, w, h];
    }
    const seguir = new Bio.Botao({ rotulo: 'Continuar', icone: 'play', cor: Px.c('d'), principal: true, pulsa: true, r: () => [Bio.W / 2 - 50, Bio.H - 26, 100, 20],
      acao: () => Bio.ir(telaFigurinhas(ctx)) });
    return {
      titulo: 'O que você aprendeu', botoes: [seguir],
      entrar() { t = 0; },
      update(dt) { const a = Math.floor((t - 0.2) / 0.4); t += dt; const b = Math.floor((t - 0.2) / 0.4); if (b > a && b >= 0 && b < cartoes.length) Bio.som('cartao'); },
      draw(g) {
        Px.dither(g, 0, 0, Bio.W, Bio.H, Bio.tc('fundo'), Bio.tc('fundo2'));
        Bio.escreve(g, 'O QUE VOCÊ APRENDEU', Bio.W / 2, Bio.ALT_BARRA + 10, Px.c('d'), { alinha: 'c', sombra: Px.K });
        cartoes.forEach((c, i) => {
          const k = Bio.saidaVolta(Math.min(1, Math.max(0, (t - 0.2 - i * 0.4) / 0.35)));
          if (k <= 0) return;
          const [x, y, w, h] = rect(i), yy = y + Math.round((1 - k) * 20);
          g.globalAlpha = Math.min(1, k);
          Bio.caixa(g, x, yy, w, h, C.cremeC);
          R(g, x + 2, yy + 2, w - 4, 3, [Px.c('e'), Px.c('u'), Px.c('c')][i % 3]);
          const emPe = Bio.emPe();
          if (c.celula) { const ix = emPe ? x + 18 : x + w / 2, iy = yy + 22; R(g, ix - 13, iy - 13, 26, 26, Px.K); R(g, ix - 12, iy - 12, 24, 24, '#f7dde3'); g.save(); g.beginPath(); g.rect(ix - 12, iy - 12, 24, 24); g.clip(); g.translate(ix, iy); g.scale(2, 2); A().celula(g, c.celula, 0, 0, t, 1); g.restore(); }
          else if (A().temIcone(c.icone)) A().icone(g, c.icone, emPe ? x + 6 : x + w / 2 - 12, emPe ? yy + 10 : yy + 10, 2);
          const tx = emPe ? x + 36 : x + 6, ty = emPe ? yy + 8 : yy + 38, tw = emPe ? w - 42 : w - 12;
          Bio.escreve(g, c.titulo, emPe ? tx : x + w / 2, ty, C.tinta, { alinha: emPe ? 'e' : 'c' });
          Bio.paragrafo(g, c.texto, tx, ty + 13, tw, '#4d4256');
          g.globalAlpha = 1;
        });
      },
    };
  }

  function telaFigurinhas(ctx) {
    const { o, novosItens } = ctx;
    const itens = (o.itens || []).map((id) => D().item(id)).filter(Boolean);
    let t = 0;
    const vira = itens.map(() => ({ k: 0, verso: false }));
    function rect(i) {
      const W = Bio.W, H = Bio.H, n = itens.length, gap = 8;
      const h = Math.min(H - Bio.ALT_BARRA - 76, 120), w = Math.min(Math.round(h * 0.72), Math.floor((W - 16 - (n - 1) * gap) / Math.max(1, n)));
      const tot = n * w + (n - 1) * gap;
      return [Math.round((W - tot) / 2) + i * (w + gap), Bio.ALT_BARRA + 32, w, Math.round(Math.min(h, w * 1.45))];
    }
    const botoes = [
      new Bio.Botao({ rotulo: 'Jogar de novo', cor: Px.c('d'), principal: true, r: () => [Bio.W / 2 - 104, Bio.H - 26, 100, 20], acao: () => o.deNovo && o.deNovo() }),
      new Bio.Botao({ rotulo: o.voltarRotulo || 'Voltar ao jogo', cor: Px.c(7), r: () => [Bio.W / 2 + 4, Bio.H - 26, 100, 20], acao: () => (o.voltar ? o.voltar() : Bio.fechar()) }),
    ];
    return {
      titulo: 'Figurinhas', botoes,
      entrar() { t = 0; },
      update(dt) {
        t += dt;
        vira.forEach((v, i) => {
          const alvo = t > 0.5 + i * 0.5 ? 1 : 0, antes = v.k;
          v.k = Math.min(alvo, v.k + dt * 2.2);
          if (antes < 0.5 && v.k >= 0.5) { const [x, y, w, h] = rect(i); Bio.estoura(x + w / 2, y + h / 2, [Px.c('d'), Px.c('f'), Px.c(8)], 16, { forma: 'faisca' }); Bio.som('estrela'); }
        });
      },
      draw(g) {
        Px.dither(g, 0, 0, Bio.W, Bio.H, '#2a1d3e', '#251a37');
        Bio.escreve(g, itens.length ? (novosItens.length ? 'FIGURINHA NOVA!' : 'SUAS FIGURINHAS') : 'TUDO PRONTO!', Bio.W / 2, Bio.ALT_BARRA + 10, Px.c('d'), { alinha: 'c', sombra: Px.K });
        itens.forEach((it, i) => {
          const [x, y, w, h] = rect(i), v = vira[i];
          J.carta(g, it, x + w / 2, y + h / 2, w, h, v.k, t, v.verso);
          if (novosItens.includes(it.id) && v.k >= 1) Bio.escreve(g, 'NOVA', x + w / 2, y - 9, Px.c('c'), { alinha: 'c', sombra: Px.K });
        });
        if (itens.length && t > 1.5) Bio.escreve(g, 'Toque na carta para virar', Bio.W / 2, Bio.H - 40, Px.c(7), { alinha: 'c' });
      },
      toque(tipo, x, y) {
        if (tipo !== 'down') return;
        itens.forEach((it, i) => { if (Bio.dentro(x, y, rect(i)) && vira[i].k >= 1) { vira[i].verso = !vira[i].verso; Bio.som('cartao'); } });
      },
    };
  }
})();
