/* Trivento Experience — DRONE DE PRECISÃO · a TELA DO JOGO (DL.Drone.Jogo): o campo inteiro com a câmera seguindo o drone,
   e as 2 etapas uma depois da outra (no meio, só uma passagem de até 2 s):
     1 · MAPEAR (mapear.js)       2 · DIAGNOSTICAR E TRATAR (tratar.js)
   Aqui ficam: o mundo e o drone (dividem as 2 etapas), a câmera, a chegada (decolagem), o HUD comum (altura, bateria,
   cronômetro da missão), o rádio do Tony, as partículas, a pausa e o som (Esc/P e M), e o fim.
   Cada etapa recebe o contexto c e devolve { update(dt), chao(g, t), sobre(g, t), hud(g, cena, t), toque?, tecla?, botoes?, sai? }.
     Jogo.abrir(n, cor)   começa a missão n (1, 2, 3) com o drone dessa cor */
(function () {
  'use strict';
  const DL = window.DL, Dr = DL.Drone, Bio = DL.Bio, PJ = DL.PainelJogo, MG = DL.MG;
  const CFG = Dr.CFG, A = Dr.Arte, Ce = Dr.Cenario, Mundo = Dr.Mundo, Voo = Dr.Voo, Som = Dr.Som;
  const R = Bio.R, COR = Bio.COR, clamp = Bio.clamp, larg = Bio.larg;
  const escreve = (g, s, x, y, cor, o) => MG.escreve(g, s, x, y, cor, o);
  const Jogo = (Dr.Jogo = { op: null });
  const ETAPAS = () => [Dr.Mapear, Dr.Tratar].filter(Boolean);
  const NOMES = ['Mapear', 'Diagnosticar e tratar'];
  const relogio = (s) => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  let GRAMA = null;
  function grama(g) {
    if (!GRAMA) {
      const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), rnd = (k) => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
      q.fillStyle = '#5f8a3e'; q.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 300; i++) { q.fillStyle = ['#557c38', '#6f9a4a', '#4f7434', '#7aa452'][i % 4]; q.fillRect(Math.floor(rnd(i * 1.3) * 64), Math.floor(rnd(i * 2.7 + 9) * 64), 1, 1); }
      GRAMA = g.createPattern(c, 'repeat');
    }
    return GRAMA;
  }
  Jogo.abrir = function (n, cor) { Bio.textoSair = 'A missão em andamento se perde.'; Bio.ir(tela(n, cor)); };

  function tela(n, cor) {
    const ms = CFG.MISSOES[n - 1], M = Mundo.novo(ms), dr = Voo.novo(M, cor);
    const op = { n, ms, M, dr, t: 0, tr: 0, etapa: 0, passo: null, pausado: false, acaba: 0, resultados: [], fim: null, fx: [], radio: null, cam: [0, 0], mision: 0, l: null };
    const layout = () => { const W = Bio.W, H = Bio.H, bar = 20; return { W, H, bar, pe: Bio.emPe(), cena: [0, bar, W, H - bar] }; };
    op.l = layout();
    const chegou = () => op.tr >= CFG.CHEGADA;

    /* ---------------- os controles (os mesmos nas 2 etapas) */
    const ctl = Voo.Controles({
      acao: () => op.passo && op.passo.acao && op.passo.acao(),
      acaoSolta: () => op.passo && op.passo.acaoSolta && op.passo.acaoSolta(),
      podePousar: () => op.passo && op.passo.podePousar ? op.passo.podePousar() : false,
      naoPousa: () => { if (op.passo && op.passo.naoPousa) op.passo.naoPousa(); },
      mudou: (a) => { Som.toca('dr_altura', a); },
      ativo: () => chegou() && !op.pausado && !op.fim && !(op.acaba > 0),
      livre: (x, y) => !(op.passo && op.passo.ocupa && op.passo.ocupa(x, y)),
      solta: (j) => { if (!j.moveu && op.passo && op.passo.toca) { const [wx, wy] = tela2mundo(j.ox, j.oy); op.passo.toca(wx, wy, j.ox, j.oy); } },
    });
    ctl.dr = dr; op.ctl = ctl;
    const tela2mundo = (x, y) => [x - op.l.cena[0] + op.cam[0], y - op.l.cena[1] + op.cam[1]];

    /* ---------------- o contexto das etapas */
    const c = {
      op, M, dr, ctl, ms,
      som: (nome, a) => Som.toca(nome, a),
      // texto subindo no mundo (x, y do mundo)
      fala(s, x, y, cor) { const [cx, cy] = op.l.cena; Bio.flutua(s, clamp(cx + x - op.cam[0], larg(s, 1) / 2 + 4, op.l.W - larg(s, 1) / 2 - 4), cy + y - op.cam[1] - 14, cor || COR.branco); },
      faisca(x, y, cor, k) { const [cx, cy] = op.l.cena; Bio.estoura(cx + x - op.cam[0], cy + y - op.cam[1], cor, k || 10); },
      poeira(x, y) { for (let i = 0; i < 3; i++) op.fx.push({ tipo: 'poeira', x, y, t: -i * 0.08, dura: 0.45 }); },
      brilho(x, y) { op.fx.push({ tipo: 'brilho', x, y, t: 0, dura: 0.5 }); },
      particula(p) { op.fx.push(p); },
      radio(texto, expr, dura) { if (op.radio && op.radio.texto === texto) return; op.radio = { texto, expr: expr || 'normal', t: 0, dura: dura || Math.max(3.2, texto.length * 0.06) }; Som.toca('dr_radio'); },
      tremer: (f) => Bio.tremer(f),
      tempoMissao: () => op.mision,
      conclui(res, veredito) {
        op.resultados[op.etapa] = res;
        op.veredito = veredito; op.acaba = CFG.TRANSICAO; ctl.solta();
        Som.toca('dr_etapa');
      },
    };
    const FALAS = {
      vaca: { susto: ['', '', 'Muu?!', ''], panico: ['MUUU!', 'Muu-muu-muu!', 'MUUU?!'], recompos: '...nhac' },
      ave: { susto: ['Piu?', '', '', 'Piu!'], panico: ['PIU!!', 'Piu-piu-piu!', 'PIUUU!'] },
      abelhas: { susto: ['Bzz!', 'Bzz!', 'Bzzz?!', 'Bzz!'], panico: ['BZZZZ!!', 'BZZ-BZZ!', 'BZZZ!!!'], recompos: 'bzz...' },
      planta: { susto: ['Ai!', 'Ei!', 'Ui!', 'Ai!'], panico: ['Socorro!', 'Isso não!', 'AAAI!'], ufa: 'Ufa.' },
    };
    M.aoEvento = (quem, ev, x, y, v) => {
      const F = FALAS[quem] || {}, txt = Array.isArray(F[ev]) ? F[ev][v % F[ev].length] : F[ev];
      if (txt) c.fala(txt, x, y, ev === 'panico' ? '#ff9a78' : ev === 'susto' ? COR.amarelo : '#e8e0f0');
      if (ev === 'susto' || ev === 'panico') Som.toca({ vaca: 'dr_muu', ave: 'dr_piu', abelhas: 'dr_abelha', planta: 'dr_ai' }[quem], ev === 'panico' ? 1 : 0);
      if (quem === 'abelhas' && ev === 'panico') c.radio('Fuja das abelhas! Elas cansam logo e voltam para a caixa.', 'assustado', 2.6);
    };
    function comeca(i) { op.etapa = i; op.passo = ETAPAS()[i](c); op.acaba = 0; op.veredito = null; ctl.mostraAcao = !!op.passo.temAcao; ctl.rotuloAcao = op.passo.iconeAcao || 'dr_gota'; }
    function proxima() { if (op.etapa + 1 < ETAPAS().length) comeca(op.etapa + 1); else acaba(); }
    comeca(0);

    /* ---------------- a pausa e o som */
    const PZ = PJ.Pausa({ Som, pode: () => chegou() && !op.fim, muda: (v) => { op.pausado = v; ctl.solta(); },
      extras: [{ rotulo: 'Começar de novo', acao: () => Jogo.abrir(n, cor) }, { rotulo: 'Outra missão', acao: () => Dr.Fluxo.escolher() }] });
    const sumiu = () => { if (document.hidden) PZ.pausa(true); };

    /* ---------------- o fim */
    const LONGE = { x: -9999, y: -9999, alt: 0, vx: 0, vy: 0 };
    function acaba() { M.aoEvento = null; op.fim = Dr.Final(op); ctl.mostraAcao = false; ctl.solta(); Som.toca('dr_etapa'); }

    /* ---------------- a câmera: segue o drone com um pouco de folga; mundo menor que a tela fica no meio */
    function camera(dt, ja) {
      const [, , cw, ch] = op.l.cena, alvo = [dr.x + dr.vx * 0.35 - cw / 2, dr.y + dr.vy * 0.35 - ch / 2];
      for (let i = 0; i < 2; i++) {
        const tam = i ? ch : cw, mundo = i ? M.H : M.W;
        // (a câmera passa um pouco da borda do mundo: o que fica na beirada não some embaixo do HUD)
        // (embaixo passa mais: o pasto com as vacas fica acima da barra do mapa e do rádio)
        const folga = i ? 24 : Math.min(96, Math.round(cw * 0.18)), baixo = i ? Math.min(78, Math.round(ch * 0.3)) : folga;
        alvo[i] = mundo + folga + baixo <= tam ? (mundo - tam) / 2 : clamp(alvo[i], -folga, mundo - tam + baixo);
        op.cam[i] = ja ? alvo[i] : op.cam[i] + (alvo[i] - op.cam[i]) * (1 - Math.exp(-4 * dt));
      }
    }
    camera(0, true);

    /* ---------------- desenhar o mundo */
    function mundo(g, t) {
      Mundo.desenhaFundo(g, M, t);
      if (op.passo && op.passo.chao) op.passo.chao(g, t);
      const alto = dr.alt >= 1.5;
      if (!alto) Voo.desenha(g, dr, t);
      Mundo.desenhaAlto(g, M, t);
      if (dr.alt >= 2.5) Mundo.desenhaAves(g, M, t);
      if (alto) Voo.desenha(g, dr, t);
      if (dr.alt < 2.5) Mundo.desenhaAves(g, M, t);
      Mundo.desenhaAbelhas(g, M, t);
      // os balões "?", "!" e "!!" de quem está reagindo
      const bal = [];
      for (const v of M.vacas) if (v.r) bal.push([v.x, v.y - 18, v.r]);
      for (const v of M.aves) if (v.r) bal.push([v.x, v.y - 13, v.r]);
      if (M.rAbelhas) bal.push([M.colmeia.x, M.colmeia.y - 22, M.rAbelhas]);
      if (op.passo && op.passo.baloes) for (const b of op.passo.baloes()) bal.push(b);
      for (const [x, y, r] of bal) PJ.balao(g, x, y, 1, r, CFG.REACAO.PANICO);
      // as partículas (do mundo)
      for (const p of op.fx) {
        if (p.t < 0) continue;
        const q = p.t / p.dura;
        if (p.tipo === 'poeira') { const cv = Ce.particula('poeira', Math.min(2, Math.floor(q * 3))); g.globalAlpha = 1 - q * 0.6; g.drawImage(cv, 0, 0, 13, 13, Math.round(p.x - 13 - q * 6), Math.round(p.y - 13 - q * 4), Math.round(26 + q * 12), Math.round(26 + q * 8)); g.globalAlpha = 1; }
        else if (p.tipo === 'brilho') { const cv = Ce.particula('brilho', Math.floor(p.t * 8) % 2); g.drawImage(cv, Math.round(p.x - 2), Math.round(p.y - 2 - q * 6)); }
        else if (p.tipo === 'ponto') { g.fillStyle = p.cor; g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
        else if (p.tipo === 'img') { g.drawImage(p.img(p), Math.round(p.x - p.ox), Math.round(p.y - p.oy)); }
      }
      if (op.passo && op.passo.sobre) op.passo.sobre(g, t);
    }

    /* ---------------- o HUD comum: altura (esquerda), bateria (direita), cronômetro (embaixo, discreto) */
    function placa(g, x, y, w, h) { R(g, x - 1, y - 1, w + 2, h + 2, COR.contorno); g.fillStyle = 'rgba(32,24,42,0.9)'; g.fillRect(x, y, w, h); R(g, x, y, w, 1, 'rgba(255,255,255,0.14)'); R(g, x, y + h - 1, w, 1, 'rgba(0,0,0,0.3)'); }
    c.placa = placa;
    function hudComum(g, cena, t) {
      const [cx, cy, cw] = cena, a = Math.round(dr.altAlvo);
      // a altura
      placa(g, cx + 4, cy + 4, 78, 22);
      MG.icone(g, 'dr_drone', cx + 7, cy + 9); Ce.altimetro(g, cx + 22, cy + 8, a);
      escreve(g, CFG.ALTURA.NOMES[a], cx + 40, cy + 11, ['#c8c0d8', '#ff6fb3', '#ffd166', '#7cc0f4'][a]);
      // a bateria (pisca baixa) e, se a etapa usa, o tanque
      const temTanque = op.passo && op.passo.tanque != null, ph = temTanque ? 26 : 14, px = cx + cw - 82;
      placa(g, px, cy + 4, 78, ph);
      const baixa = dr.bateria < CFG.MAPEAR.BATERIA_BAIXA;
      MG.icone(g, 'dr_bateria', px + 2, cy + 5);
      if (!baixa || Math.floor(t * 4) % 2) Ce.pilha(g, px + 16, cy + 8, 56, 6, dr.bateria, baixa ? '#ff6b5e' : '#7ee089');
      if (temTanque) { MG.icone(g, 'dr_tanque', px + 2, cy + 17); Ce.pilha(g, px + 16, cy + 20, 56, 6, op.passo.tanque(), '#7cc0f4'); }
      // o rádio do Tony
      if (op.radio) radio(g, cena, t);
    }
    function radio(g, cena, t) {
      const r = op.radio, [cx, cy, cw] = cena, entra = clamp(r.t / 0.2, 0, 1), sai = clamp((r.dura - r.t) / 0.25, 0, 1), k = Math.min(entra, sai);
      if (k <= 0) return;
      const w = Math.min(cw - 16, 250), linhas = Bio.quebra(r.texto, w - 40, 1), h = Math.max(30, linhas.length * 10 + 14), x = Math.round(cx + (cw - w) / 2), y = Math.round(cy + op.l.cena[3] - h - 34 + (1 - k) * (h + 36));
      if (ctl.toqueTela && x < 90) return radioTopo(g, cena, linhas, k);
      placa(g, x, y, w, h);
      g.save(); g.beginPath(); g.rect(x + 2, y + 2, 28, h - 4); g.clip();
      R(g, x + 2, y + 2, 28, h - 4, '#3a5a78');
      if (DL.Tony && DL.Tony.rosto) DL.Tony.rosto(g, x + 16, y + h - 2, 'tony', { expr: r.expr, boca: r.t < r.texto.length * 0.045 ? (Math.floor(r.t * 12) % 3) : 0, escala: 1 / 3, t: r.t });
      g.restore();
      escreve(g, 'TONY · rádio', x + 34, y + 3, '#ffd166');
      linhas.forEach((s, i) => escreve(g, s, x + 34, y + 13 + i * 10, COR.branco));
    }
    function radioTopo(g, cena, linhas, k) {
      const [cx, cy, cw] = cena, w = cw - 180, x = cx + 90, h = linhas.length * 10 + 6, y = cy + 32;
      g.globalAlpha = k; placa(g, x, y, w, h); linhas.forEach((s, i) => escreve(g, s, x + 4, y + 3 + i * 10, COR.branco)); g.globalAlpha = 1;
    }

    /* ---------------- a chegada e a passagem entre as etapas */
    function faixa(g, cena, titulo, sub, a) {
      const [cx, cy, cw, ch] = cena;
      g.globalAlpha = a;
      g.fillStyle = 'rgba(27,20,34,0.72)'; g.fillRect(cx, cy + Math.round(ch * 0.3) - 8, cw, 42);
      escreve(g, titulo, cx + cw / 2, cy + Math.round(ch * 0.3), COR.branco, { esc: 2, alinha: 'c', sombra: COR.contorno });
      escreve(g, sub, cx + cw / 2, cy + Math.round(ch * 0.3) + 20, COR.amarelo, { alinha: 'c', contorno: COR.contorno });
      g.globalAlpha = 1;
    }

    return {
      op, titulo: 'Agricultura de precisão', semBarra: true,
      get botoes() { return op.fim ? op.fim.botoes.concat(PZ.botoes.slice(1, 2)) : op.pausado || !chegou() || op.acaba > 0 || !op.passo || !op.passo.botoes ? PZ.botoes : PZ.botoes.concat(op.passo.botoes); },
      emPartida: () => !op.fim,
      entrar() { op.l = layout(); Jogo.op = op; ctl.liga(); // (vindo da fase 1: a mesma partida do ranking e a nota dela somam; jogar de novo começa uma partida só do drone)
        const ctx = Dr.Fluxo.ctx || {};
        if (ctx.servidor && !ctx.usado) { ctx.usado = true; op.partida = ctx.servidor; op.fase1 = +ctx.fase1 || 0; }
        else op.partida = DL.Desafios && DL.Desafios.iniciarMinigame ? DL.Desafios.iniciarMinigame(CFG.ID) : Promise.resolve(null); document.addEventListener('visibilitychange', sumiu); },
      sair() { ctl.desliga(); Som.para && Som.para(); document.removeEventListener('visibilitychange', sumiu); if (op.passo && op.passo.sai) op.passo.sai(); if (Jogo.op === op) Jogo.op = null; },
      redimensiona() { op.l = layout(); camera(0, true); },
      tecla(ev) {
        if (Bio.confirmandoSair()) return false;
        if (ev.key === 'Escape' || ev.key === 'p' || ev.key === 'P') { if (!op.fim) PZ.pausa(!op.pausado); return true; }
        if (ev.key === 'm' || ev.key === 'M') { PZ.som(); return true; }
        // (no resultado, o Espaço que ainda estava apertado no jato não pode apertar "Jogar de novo" sozinho)
        if (op.fim && (ev.repeat || op.fim.t < 1.2)) return true;
        if (op.pausado || op.fim || !chegou() || op.acaba > 0) return false;
        if (op.passo && op.passo.tecla && op.passo.tecla(ev)) return true;
        return ctl.tecla(ev);
      },
      teclaSolta(ev) { ctl.teclaSolta(ev); },
      update(dt) {
        if (op.pausado) return;
        op.t += dt; ctl.update(dt);
        for (const p of op.fx) { p.t += dt; if (p.vx != null) { p.x += p.vx * dt; p.y += p.vy * dt; } }
        op.fx = op.fx.filter((p) => p.t < p.dura);
        if (op.radio && (op.radio.t += dt) > op.radio.dura) op.radio = null;
        if (op.fim) { op.fim.update(dt); Mundo.anima(M, dt, op.t, LONGE); return; }   // (os bichos se acalmam: o drone já não conta)
        if (!chegou()) {
          // a chegada: o drone liga os motores e decola para a MÉDIA
          op.tr += Math.min(dt, 0.1);
          if (op.tr > CFG.CHEGADA * 0.45 && dr.altAlvo === 0) { dr.altAlvo = 2; c.poeira(dr.x, dr.y); Som.toca('dr_decola'); }
          Voo.update(dr, dt, M, op.t, [0, 0]); camera(dt); Mundo.anima(M, dt, op.t, dr);
          return;
        }
        if (op.acaba > 0) { Voo.update(dr, dt, M, op.t, [0, 0]); camera(dt); Mundo.anima(M, dt, op.t, dr); if ((op.acaba -= dt) <= 0) proxima(); return; }
        op.mision += dt;
        const bateu = Voo.update(dr, dt, M, op.t, ctl.dir());
        if (bateu) { Bio.tremer(3); Som.toca('dr_bate'); if (bateu.ave) bateu.ave.bateu = true; if (op.passo && op.passo.bateu) op.passo.bateu(bateu); }
        Mundo.anima(M, dt, op.t, dr);
        camera(dt);
        if (op.passo) op.passo.update(dt);
        // o zumbido dos rotores (mais agudo alto e rápido)
        if (dr.gira > 0.3 && (op.zumbe = (op.zumbe || 0) - dt) <= 0) { op.zumbe = 0.14; Som.toca('dr_rotor', dr.alt / 3 + Math.hypot(dr.vx, dr.vy) / 300); }
      },
      draw(g, t) {
        const l = op.l, [cx, cy, cw, ch] = l.cena;
        g.save(); g.beginPath(); g.rect(cx, cy, cw, ch); g.clip();
        g.translate(Math.round(cx - op.cam[0]), Math.round(cy - op.cam[1]));
        // fora do mundo: a mesma grama, em ladrilho (a câmera pode passar um pouco da borda)
        g.fillStyle = grama(g); g.fillRect(Math.floor(op.cam[0]) - 2, Math.floor(op.cam[1]) - 2, cw + 4, ch + 4);
        mundo(g, op.t);
        g.restore();
        if (chegou() && op.passo && op.passo.hud && !op.fim) { hudComum(g, l.cena, t); op.passo.hud(g, l.cena, t); if (!(op.acaba > 0) && !(op.passo.escondeControles && op.passo.escondeControles())) ctl.desenha(g, t); }
        // o cronômetro da missão (discreto, embaixo à esquerda)
        if (chegou() && !op.fim) escreve(g, relogio(op.mision), cx + 5, cy + ch - 10, 'rgba(255,255,255,0.75)', { contorno: COR.contorno });
        if (!chegou()) { const k = clamp(op.tr / CFG.CHEGADA, 0, 1); faixa(g, l.cena, 'Missão ' + n + ' · ' + ms.nome, 'Etapa 1 · Mapear a lavoura', k < 0.75 ? 1 : 1 - (k - 0.75) / 0.25); }
        if (op.acaba > 0 && op.veredito) { const k = clamp(op.acaba / CFG.TRANSICAO, 0, 1), a = k > 0.85 ? (1 - k) / 0.15 : k < 0.15 ? k / 0.15 : 1; faixa(g, l.cena, op.veredito[0], op.veredito[1], a); }
        const nn = (op.etapa + 1) + '/2';
        PJ.topo(g, l, ['Missão ' + n + ' · Etapa ' + nn + ' · ' + NOMES[op.etapa] + ' · ' + ms.nome, 'Missão ' + n + ' · ' + nn + ' ' + NOMES[op.etapa], nn + ' ' + NOMES[op.etapa]]);
        if (op.fim) op.fim.draw(g, t);
        if (op.pausado) PZ.draw(g);
      },
      toque(tipo, x, y) {
        const [cx, cy, cw, ch] = op.l.cena, na = x >= cx && y >= cy && x < cx + cw && y < cy + ch;
        if (op.fim) { op.fim.toque(tipo, x, y); return; }
        if (op.pausado || !chegou() || op.acaba > 0 || !op.passo) return;
        if (op.passo.toqueTela && op.passo.toqueTela(tipo, x, y)) return;
        ctl.toque(tipo, x, y, na);
      },
    };
  }
})();
