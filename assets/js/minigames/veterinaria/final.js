/* Trivento Experience — VETERINÁRIA · o FIM da cirurgia (DL.Vet.Fluxo.fim): a alta, com estrelas, tempo, precisão, sustos
   e a "foto" do maior susto. Salva do mesmo jeito dos outros minigames: ranking (desafios.js, id vet_pequenos), o melhor
   resultado (DL.MG) e a figurinha (a mesma coleção da Veterinária, em vet.js). */
(function () {
  'use strict';
  const DL = window.DL, Vet = DL.Vet, Bio = DL.Bio, MG = DL.MG, CFG = Vet.CFG, D = Vet.DADOS, Cao = Vet.Cao, Cena = Vet.Cena, Som = Vet.Som;
  const R = Bio.R, COR = Bio.COR, clamp = Bio.clamp, Botao = Bio.Botao, larg = Bio.larg;
  const escreve = (g, s, x, y, cor, o) => MG.escreve(g, s, x, y, cor, o);
  const CHAVE_OPERADOS = 'trivento-vet-operados';

  // quais cachorrinhos já tiveram alta (a figurinha do gatinho sai quando os três tiverem)
  function marcaOperado(raca) {
    let v = {};
    try { v = JSON.parse(localStorage.getItem(CHAVE_OPERADOS) || '{}') || {}; v[raca] = 1; localStorage.setItem(CHAVE_OPERADOS, JSON.stringify(v)); } catch (e) { v[raca] = 1; }
    return Cao.ORDEM.every((k) => v[k]);
  }
  // a figurinha: a primeira nova que a pessoa merece
  function figurinha(est, todos) {
    const c = DL.VetUI && DL.VetUI.figurinhas; if (!c) return null;
    const id = [est === 3 && 'vet_ouro', todos && 'vet_gatinho', 'vet_paciente_feliz', est >= 2 && 'vet_bisturi', 'vet_estetoscopio'].filter(Boolean).find((x) => !c.tem(x));
    return id && c.ganha(id) ? DL.VetUI.FIGURINHAS.find((f) => f.id === id) : null;
  }
  function registra(op, nota, salvo) {
    const diz = (s) => { salvo.texto = s; };
    if (!DL.Desafios) return diz('Pontuação guardada neste aparelho.');
    Promise.resolve().then(() => DL.Desafios.registrarMinigame(CFG.ID, nota.total, op.partida, op.tempo)).then((r) => {
      if (r && r.motivo === 'recorde') { diz('Novo recorde! +' + r.ganho + ' no ranking geral'); if (DL.game && DL.game.toast) DL.game.toast('+' + r.ganho + ' pts · Medicina Veterinária', 'ok'); }
      else if (r && r.motivo === 'sem-recorde') diz(r.melhorouJogo ? 'Novo recorde neste minigame!' : r.recordeJogo ? 'Seu recorde: ' + r.recordeJogo.pontos + ' pontos' : 'Pontuação registrada.');
      else if (r && r.motivo === 'sem-perfil') diz('Sem cadastro, não entra no ranking.');
      else diz('Sem conexão: a pontuação não foi registrada.');
    }).catch((e) => { console.warn('[Trivento] registrar ' + CFG.ID, e); diz('Sem conexão: a pontuação não foi registrada.'); });
  }

  Vet.Fluxo.fim = (op) => Bio.ir(telaFim(op));
  function telaFim(op) {
    const P = D.PACIENTES[op.raca], s = op.reacao.contas, sustos = s[2] + s[3], nota = Vet.Placar.calcula({ notas: op.notas, conforto: op.conforto, tempo: op.tempo });
    const foto = op.foto || { nivel: 0, pose: null }, leg = D.LEGENDAS[foto.nivel], sorte = Math.random(), salvo = { texto: 'Salvando sua pontuação...' };
    const seg = Math.round(op.tempo), tempo = Math.floor(seg / 60) + ':' + String(seg % 60).padStart(2, '0');
    const LINHAS = [['Tempo', tempo], ['Precisão', nota.precisao + '%'], ['Sustos', sustos ? String(sustos) : 'nenhum!'], ['Pontos', String(nota.total)]];
    let t = 0, vistas = 0, clicou = false, img = null, lado = 0, figura = null;

    // a foto: o mesmo rosto da janela, na pose guardada
    function revela(f) {
      if (img && lado === f) return img;
      const r = new Vet.Rosto({ raca: op.raca, w: f, h: f, x: f / 2, y: f * 0.55, esc: f / 116, tubo: [14, 84], max: 2 });
      let p = foto.pose; if (!p) { p = new Vet.Sono().pose(); }
      const c = Bio.mk(f, f), g = c.getContext('2d'); g.drawImage(op.fazFundo(f), 0, 0); g.drawImage(r.quadro(p), 0, 0);
      const e = f > 90 ? 3 : 2; if (foto.nivel) escreve(g, ['', '?', '!', '!!'][foto.nivel], f - (foto.nivel === 3 ? 8 : 5) * e + 2, 5, ['', COR.branco, COR.amarelo, '#ff6b5e'][foto.nivel], { esc: e, alinha: 'c', contorno: COR.contorno });
      lado = f; return (img = c);
    }
    // o layout: deitado = foto à esquerda; em pé = tudo numa coluna
    function L() {
      const W = Bio.W, H = Bio.H, y0 = Bio.ALT_BARRA + 5;
      if (Bio.emPe()) { const w = W - 10, h = H - y0 - 5, f = clamp(h - 226, 56, Math.min(130, w - 30)); return { pe: true, x: 5, y: y0, w, h, f, fx: Math.round(W / 2 - f / 2 - 5), fy: y0 + 56, tx: 15, tw: w - 20, ty: y0 + 56 + f + 30 }; }
      const w = Math.min(W - 12, 430), h = Math.min(H - y0 - 5, 222), x = Math.round((W - w) / 2), y = y0 + Math.round((H - y0 - 5 - h) / 2), f = clamp(h - 74, 60, 150);
      return { x, y, w, h, f, fx: x + 10, fy: y + 10, tx: x + f + 32, tw: w - f - 42, ty: y + 68 };
    }
    const r = (i) => () => { const l = L(); if (l.pe) return [l.x + 8, l.y + l.h - 68 + i * 22, l.w - 16, 19]; const w = Math.floor((l.w - 24) / 3); return [l.x + 8 + i * (w + 4), l.y + l.h - 28, w, 21]; };
    const pronta = () => t > 0.5;
    return {
      titulo: 'Alta do paciente', tituloCurto: ['Alta'], resultado: { nota, sustos, foto, get figura() { return figura; }, salvo },
      botoes: [
        new Botao({ rotulo: 'Jogar de novo', cor: COR.amarelo, principal: true, r: r(0), acao: () => pronta() && Vet.Fluxo.operar(op.raca) }),
        new Botao({ rotulo: 'Outro paciente', cor: COR.creme, r: r(1), acao: () => pronta() && Vet.Fluxo.escolher() }),
        new Botao({ rotulo: 'Sair', cor: COR.creme, r: r(2), acao: () => Bio.fechar() }),
      ],
      entrar() {
        Som.toca('bom'); figura = figurinha(nota.estrelas, marcaOperado(op.raca));
        MG.salvaResultado({ minigame: CFG.ID, fase: 0, tempo_ms: Math.round(op.tempo * 1000), estrelas: nota.estrelas, xp: nota.total });
        MG.gravaMelhor(CFG.ID, { estrelas: nota.estrelas, xp: nota.total, tempo_ms: Math.round(op.tempo * 1000) });
        registra(op, nota, salvo);
      },
      redimensiona() { img = null; },
      update(dt) {
        t += dt;
        if (!clicou && t > 0.35) { clicou = true; Som.toca('foto'); }
        const n = Math.min(nota.estrelas, Math.floor((t - 0.9) / 0.38) + 1);
        if (t > 0.9 && n > vistas) { vistas = n; const [x, y] = estrela(n - 1); Bio.estoura(x, y, COR.amarelo, 18); Som.toca(n === 3 ? 'perfeito' : 'estrela'); }
      },
      draw(g, tt) {
        MG.fundoFesta(g, tt, Bio.W, Bio.H);
        const l = L(); Bio.caixa(g, l.x, l.y, l.w, l.h, COR.creme);
        // a foto, com a moldura de revelação na hora
        const fw = l.f + 10; R(g, l.fx + 2, l.fy + 3, fw, l.f + 26, 'rgba(40,20,30,0.28)'); R(g, l.fx - 1, l.fy - 1, fw + 2, l.f + 28, COR.contorno); R(g, l.fx, l.fy, fw, l.f + 26, '#ffffff');
        R(g, l.fx + 5, l.fy + 5, l.f, l.f, '#141018'); if (clicou) { g.drawImage(revela(l.f), l.fx + 5, l.fy + 5); const k = clamp(1 - (t - 0.35) / 0.45, 0, 1); if (k > 0) { g.globalAlpha = k; R(g, l.fx + 5, l.fy + 5, l.f, l.f, '#ffffff'); g.globalAlpha = 1; } }
        const cabem = leg.filter((s) => Bio.quebra(s, fw - 4, 1).length <= 2), q = Bio.quebra((cabem.length ? cabem : leg)[Math.floor(sorte * (cabem.length || leg.length))], fw - 4, 1).slice(0, 2); q.forEach((s, i) => escreve(g, s, l.fx + fw / 2, l.fy + l.f + (q.length > 1 ? 7 : 12) + i * 9, COR.tinta, { alinha: 'c' }));
        // o título e as estrelas
        const cx = l.pe ? Bio.W / 2 : l.tx + l.tw / 2, tit = P.nome + ' teve alta!';
        escreve(g, tit, cx, l.y + 8, COR.verdeE, { alinha: 'c', esc: !l.pe && larg(tit, 2) <= l.tw ? 2 : 1 });
        for (let i = 0; i < 3; i++) { const [x, y] = estrela(i), on = i < vistas; Bio.Arte.estrelaGrande(g, x, y, on, on ? Bio.saidaVolta(clamp((t - 0.9 - i * 0.38) / 0.3, 0, 1)) : 1); }
        // os números (em duas colunas quando falta altura)
        const cols = l.pe ? 2 : 1, lw = Math.floor((l.tw - (cols - 1) * 8) / cols), pass = l.pe ? 13 : clamp(Math.floor((l.h - 68 - 32 - 24) / 4), 10, 14);
        LINHAS.forEach(([a, b], i) => { const x = l.tx + (i % cols) * (lw + 8), y = l.ty + Math.floor(i / cols) * pass; escreve(g, a, x, y, COR.cinzaE); escreve(g, b, x + lw, y, i === 3 ? COR.azulE : COR.tinta, { alinha: 'd' }); R(g, x, y + 9, lw, 1, 'rgba(90,60,60,0.18)'); });
        const y0 = l.ty + Math.ceil(4 / cols) * pass + 2, fim = l.y + l.h - (l.pe ? 70 : 31), A = Bio.quebra(salvo.texto, l.tw, 1).slice(0, 2), B = Bio.quebra(D.AVISO, l.tw, 1), cabe = y0 + (figura ? 24 : 0) + (A.length + B.length) * 10 + 2 <= fim, vezA = cabe || Math.floor(tt / 4) % 2 === 0; let y = y0;
        if (figura && vezA) { MG.figurinha(g, figura, l.tx, y, 20, tt); escreve(g, 'Figurinha nova!', l.tx + 25, y + 1, COR.laranja); escreve(g, figura.nome, l.tx + 25, y + 11, COR.tinta); y += 24; }
        // embaixo: o que aconteceu no ranking e o lembrete; sem lugar para os dois, eles se revezam
        const poe = (L, cor) => { for (const s of L) { if (y + 8 > fim) return; escreve(g, s, l.tx, y, cor); y += 10; } };
        if (vezA) { poe(A, COR.azulE); y += 2; } if (cabe || !vezA) poe(B, COR.cinzaE);
      },
    };
    function estrela(i) { const l = L(), cx = l.pe ? Bio.W / 2 : l.tx + l.tw / 2; return [Math.round(cx + (i - 1) * 32), l.y + (l.pe ? 36 : 45) - (i === 1 ? 2 : 0)]; }
  }
})();
