/* Trivento Experience — VETERINÁRIA · o CACHORRINHO na clínica (DL.Vet.Fluxo): escolher → (até 2 s) → a operação.

   A janela é a moldura comum dos minigames (DL.Moldura). O que todo atendimento tem (escolha, layout, pausa, painéis,
   calibragem) está em mesa.js; as regras de cada etapa, em etapas.js; aqui fica o que é do cachorro: a chegada na mesa, o
   corpo, o campo cirúrgico, a máscara e a lambida.
     Fluxo.abrir(game)         abre na escolha
     Fluxo.operar(raca)        vai para a mesa com esse paciente */
(function () {
  'use strict';
  const DL = window.DL, Vet = DL.Vet, Bio = DL.Bio, CFG = Vet.CFG, D = Vet.DADOS, Cao = Vet.Cao, Cena = Vet.Cena, Som = Vet.Som, Tinta = Vet.Tinta, Mesa = Vet.Mesa;
  const R = Bio.R, COR = Bio.COR, clamp = Bio.clamp, NOME = 'Medicina Veterinária';
  const escreve = (g, s, x, y, cor, o) => DL.MG.escreve(g, s, x, y, cor, o);
  const Fluxo = (Vet.Fluxo = {});
  let game = null, saindoPara = null, volta = null;

  // (qual: qual atendimento; sem nada, o cachorrinho)
  Fluxo.abrir = function (jogo, qual) {
    game = jogo || DL.game || null; saindoPara = null;
    Bio.abrir(game, Mesa.escolha(qual || J), { nome: NOME, tema: 'padrao', cheia: true, teto: CFG.TELA.teto, aoSair: aoFechar });
  };
  function aoFechar() {
    Tinta.solta();
    const f = saindoPara; saindoPara = null;
    if (f) f();
  }
  // o ranking e as figurinhas vivem na outra janela (vet.js): fecha esta e abre lá
  Fluxo.outraJanela = (nome, de) => { volta = de; saindoPara = () => DL.VetUI.abrirEm(game, nome, de && de !== J ? 'grandes' : 'pequenos'); Bio.fechar(); };
  Fluxo.voltar = (jogo) => Fluxo.abrir(jogo, volta);
  Fluxo.aberto = () => Bio.aberto() && Bio.nome === NOME;
  Fluxo.escolher = () => Mesa.escolher(J);
  Fluxo.operar = (raca, op) => Mesa.operar(J, raca, op);

  /* ================================================================ a escolha */
  const JEITO = {
    caramelo(t, p) { p.rabo = Math.sin(t * 15) * 0.42; p.lingua = 1; p.pulo = -2 * Math.abs(Math.sin(t * 7.5)); },
    golden(t, p) { p.giro = 0.26 * (Math.floor(t / 1.3) % 2 ? -1 : 1) * Bio.saidaVolta(Math.min(1, (t % 1.3) / 0.22)); p.orE = p.orD = 0.1; p.sobE = p.sobD = 0.8; },
    pug(t, p) {
      const f = t % 2.4, k = f < 0.5 ? f / 0.5 : f < 1.5 ? 1 : f < 1.8 ? (1.8 - f) / 0.3 : 0;
      if (k > 0.3) { p.boca = 'bocejo'; p.olhoE.ab = p.olhoD.ab = 0; p.sobE = p.sobD = 1; }
      p.pulo = -3 * k; p.giro = -0.1 * k;
    },
  };
  const FUNDO = { caramelo: ['#8fd0c4', '#6db8ab'], golden: ['#a9cdf0', '#84b1de'], pug: ['#f3b9c4', '#e09aa9'] };

  // a alta: quais cachorrinhos já saíram (a figurinha do gatinho sai quando os três tiverem) e as figurinhas, na ordem de preferência
  const FIM = {
    chave: 'trivento-vet-operados',
    figurinhas: (est, todos) => [est === 3 && 'vet_ouro', todos && 'vet_gatinho', 'vet_paciente_feliz', est >= 2 && 'vet_bisturi', 'vet_estetoscopio'],
  };

  const J = (Vet.JogoCao = {
    cfg: CFG, dados: D, etapas: Vet.Etapas, ordem: Cao.ORDEM, textoSair: 'A cirurgia em andamento se perde.',
    sono: () => new Vet.Sono(), reacao: () => new Vet.Reacao(), mundo: () => Vet.Campo.mundo(),
    ferramenta: (...a) => Vet.Campo.ferramenta(...a),
    escolha: {
      som: 'latido', fundo: FUNDO, jeito: JEITO, pergunta: ['Quem vai operar hoje?', 'Quem vai para a mesa de cirurgia hoje?'],
      pose(t, i) { const p = Cao.POSE(), bt = (t + i * 1.7) % 4.3; p.olhoE.ab = p.olhoD.ab = bt < 0.12 ? 0 : 1; p.boca = 'sorriso'; p.resp = 1 + Math.sin(t * 2.4 + i); return p; },
      pinta(T, raca, p, w, h, esc) { T.em(Math.round(w / 2 - 2 * esc), h - 3, 0, esc, esc, () => Cao.sentado(T, raca, p)); },
      enfeite(g, x, y) { for (const [dx, dy, s] of [[0, 0, 3], [-1, -2, 1], [1, -3, 1], [3, -2, 1]]) R(g, x + dx, y + dy, s, s, 'rgba(255,255,255,0.35)'); }, // patinhas
      botoes: () => [
        { rotulo: 'Cavalo', icone: 'vt_cavalo', acao: () => Mesa.escolher(Vet.JogoCavalo) },
        { rotulo: 'Ranking', icone: 'estrela', acao: () => Fluxo.outraJanela('ranking') },
        { rotulo: 'Figurinhas', icone: 'livro', acao: () => Fluxo.outraJanela('album') },
      ],
    },
    // a janelinha do rosto: o fundo e a foto do fim
    fundoRosto(f) {
      const c = Bio.mk(f, f), g = c.getContext('2d'), m = Math.round(f * 0.42), y = Math.round(f * 0.8);
      R(g, 0, 0, f, f, '#4f9aa0'); Bio.disco(g, f / 2, m, Math.round(f * 0.46), '#5ba8ac'); Bio.disco(g, f / 2, m, Math.round(f * 0.34), '#6cb8ba');
      R(g, 0, y, f, f - y, '#5aa3c4'); R(g, 0, y, f, 2, '#8fd0e6'); R(g, 0, y - 1, f, 1, '#2f6f8f'); // o travesseirinho
      for (let x = 4; x < f; x += 9) R(g, x, y + 7 + (x % 2) * 3, 3, 1, '#7dbcd8');
      return c;
    },
    retrato: (raca, f) => new Vet.Rosto({ raca, w: f, h: f, x: f / 2, y: f * 0.55, esc: f / 116, tubo: [14, 84], max: 2 }),
    cria, fim: FIM,
  });

  /* ================================================================ a câmera */
  // a câmera: quantos px vale uma unidade do cachorro, e a unidade que cai no canto da cena
  function camera(w, h) {
    const Z = Math.min(w / 150, h / 118, Math.max(w / 282, 1.2)), C = CFG.CAMPO, vis = w / Z;
    return { Z, ox: vis >= 240 ? 139 - vis / 2 : C.x + C.w / 2 - vis / 2, oy: 93 - h / Z / 2 };
  }

  /* ================================================================ o paciente na mesa */
  function cria(op, base) {
    const tr = CFG.TRANSICAO, raca = op.raca, mesa = base.mesa;
    Object.assign(op, { tufos: [], babas: [], lambe: null, poeira: [] });

    function monta(l, w, h) {
      const cam = op.cam, C = Cao.CABECA;
      op.dog = new Cao.Deitado(raca, w, h, cam.Z, cam.ox, cam.oy);
      op.dog.longe(); op.dog.corpo(0); op.dog.rabo(1); op.dog.rabo(2); op.dog.perto(0);
      op.fila = op.dog.fila();
      op.sala = Cena.sala(w, h, Math.round((70 - cam.oy) * cam.Z));
      // a cabeça na mesa
      const e = C.esc * cam.Z, hw = Math.ceil(230 * e), hh = Math.ceil(170 * e);
      op.hx = Math.round((C.x - cam.ox) * cam.Z - hw / 2); op.hy = Math.round((C.y - cam.oy) * cam.Z - hh * 0.45);
      op.cabeca = new Vet.Rosto({ raca, w: hw, h: hh, x: hw / 2, y: hh * 0.45, esc: e, giro: C.giro, tubo: [-24, 74], max: 40 });
      // a janela do rostinho
      const f = l.rosto[2] - 8;
      op.close = new Vet.Rosto({ raca, w: f, h: f, x: f / 2, y: f * 0.55, esc: f / 116, tubo: [14, 84], max: 50 });
      // as imagens do campo, feitas na primeira vez que precisam (e adiantadas pela fila, enquanto a pessoa tosa)
      const feito = {}, M = op.mundo, partes = Vet.Campo.camadas(w, h, cam), FAZ = {
        tosada: () => Vet.Campo.peleTosada(w, h, cam, raca),
        molhada: () => { const s = op.arte('tosada'), c = Bio.mk(w, h), q = c.getContext('2d'); q.drawImage(s, 0, 0); q.globalCompositeOperation = 'source-atop'; R(q, 0, 0, w, h, 'rgba(226,92,140,0.3)'); for (let y = 0; y < h; y += 9) for (let x = (y % 2) * 8; x < w; x += 17) R(q, x, y, 4, 1, 'rgba(255,255,255,0.75)'); return c; },
        pele: () => Vet.Campo.pele(w, h, cam), pano: () => Vet.Campo.pano(w, h, cam, raca), musculo: () => partes.musculo(), fundo0: () => partes.fundo[0](), fundo1: () => partes.fundo[1](), fundo2: () => partes.fundo[2](),
        camadas: () => ({ musculo: op.arte('musculo'), fundo: [0, 1, 2].map((k) => op.arte('fundo' + k)) }),
      };
      op.arte = (n) => feito[n] || (feito[n] = FAZ[n]());
      // o que já foi tosado e molhado, refeito quando a tela muda de tamanho
      op.camTosa = Bio.mk(w, h); op.camMolha = Bio.mk(w, h);
      if (M.tosado) mesa.tosa(); else for (const [x, y] of M.tosas) carimba('camTosa', 'tosada', x, y);
      if (M.molhado) mesa.molha(); else for (const [x, y] of M.molhas) carimba('camMolha', 'molhada', x, y);
      // os rostos dos sustos, prontos antes da hora (esticado, amassado, perto)
      for (const r of [op.close, op.cabeca]) for (const [sx, sy, or] of [[1.1, 0.9, 0], [0.95, 1.1, 1], [1.15, 1.15, 1.1], [1, 1, 1]]) op.fila.push(() => { const p = Cao.POSE(); p.sx = sx; p.sy = sy; p.orE = p.orD = or; p.mascara.v = 1; r.quadro(p); });
      for (const n of ['molhada', 'pano', 'pele', 'musculo', 'fundo0', 'fundo1', 'fundo2']) op.fila.push(() => op.arte(n));
    }

    /* ---------------- o que as etapas podem usar, além do que toda mesa tem (mesa.js) */
    const carimba = (cam, arte, x, y) => { const [a, b] = mesa.px(x, y); Vet.Campo.carimbo(op[cam].getContext('2d'), op.arte(arte), a, b, Math.round(8.6 * op.cam.Z)); };
    const ajudas = {
      cores: Cao.RACAS[raca],
      // tosa e molha: um carimbo por onde a mão passa; sem ponto, a área inteira
      tosa(x, y) { const M = op.mundo; if (x == null) { M.tosado = true; M.tosas = []; op.camTosa.getContext('2d').drawImage(op.arte('tosada'), 0, 0); } else { M.tosas.push([x, y]); carimba('camTosa', 'tosada', x, y); } },
      molha(x, y) { const M = op.mundo; if (x == null) { M.molhado = true; M.molhas = []; op.camMolha.getContext('2d').drawImage(op.arte('molhada'), 0, 0); } else { M.molhas.push([x, y]); carimba('camMolha', 'molhada', x, y); } },
      // um tufo de pelo voando (unidades do cachorro: cai na mesa e fica um pouco)
      tufo(x, y, cores) { if (op.tufos.length > 70) op.tufos.shift(); const s = Math.random() < 0.5 ? -1 : 1; op.tufos.push({ x, y, vx: s * (14 + Math.random() * 46), vy: -50 - Math.random() * 46, chao: 138 + Math.random() * 18, v: 4 + Math.random() * 3, c: cores, k: Math.floor(Math.random() * 3) }); },
      poeira: () => levantaPoeira(),
      tiraPano() { op.mundo.panoSai = 0; Som.toca('pano'); },
      acorda() { op.reacao.desliga(); op.acordou = true; },
      lambe() { op.lambe = { t: 0, s: op.babas.length % 2 ? -1 : 1 }; Som.toca('lambida'); },
    };

    /* ---------------- o paciente chegando: cai na mesa, quica, a máscara desce, o olho pesa */
    function chegada() {
      const t = op.tr; let dy = 0;
      if (t < tr.cai) dy = -Math.round((1 - (t / tr.cai) * (t / tr.cai)) * (op.l.cena[3] + 10));
      else if (t < tr.quica) dy = -Math.round(Math.sin(((t - tr.cai) / (tr.quica - tr.cai)) * Math.PI) * 7 * op.cam.Z);
      const m = clamp((t - tr.mascaraDe) / (tr.mascaraAte - tr.mascaraDe), 0, 1);
      return { dy, m: Bio.saidaVolta(m), tem: t >= tr.mascaraDe, s: clamp((t - tr.sonoDe) / (tr.sonoAte - tr.sonoDe), 0, 1) };
    }
    function pose() {
      if (base.pronto()) { const p = op.reacao.aplica(op.sono.pose()); return op.passo && op.passo.pose ? op.passo.pose(p) : p; }
      const c = chegada(), p = Cao.POSE();
      p.olhoE.ab = p.olhoD.ab = [1, 0.75, 0.9, 0.45, 0.6, 0.2, 0][Math.floor(c.s * 6)];
      p.boca = c.s < 0.4 ? 'sorriso' : 'sono'; p.lingua = c.tem ? 0 : 1;
      // ele acompanha a máscara chegando, e fica vesgo olhando para ela
      if (c.tem && c.s <= 0) { p.olhoE.oy = p.olhoD.oy = c.m < 0.8 ? -1 : 0.8; p.olhoE.ox = 0.6; p.olhoD.ox = -0.6; p.sobE = p.sobD = 1; }
      if (op.tr < tr.quica) p.orE = p.orD = op.tr < tr.cai ? 0.9 : 0.5;
      p.mascara = { v: c.tem ? 1 : 0, dx: 0, dy: -100 * (1 - c.m), giro: 0, nevoa: c.s * 0.8 };
      return p;
    }
    function levantaPoeira() {
      const Z = op.cam.Z, y = (150 - op.cam.oy) * Z;
      for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1; op.poeira.push({ x: (160 + s * 80 - op.cam.ox) * Z, y: y - (i % 5) * 2, vx: s * (30 + i * 7), vy: -8 - (i % 4) * 5, v: 0.25 + (i % 4) * 0.08, r: 2 + (i % 3) }); }
    }

    function passa(dt) {
      const M = op.mundo; M.choque = Math.max(0, M.choque - dt);
      if (M.panoSai != null && (M.panoSai += dt) > 0.7) M.semPano = true;
      for (const p of op.tufos) { p.v -= dt; if (p.y < p.chao || p.vy < 0) { p.vy += 150 * dt; p.x += (p.vx + Math.sin(p.v * 7) * 14) * dt; p.y += Math.min(p.vy, 46) * dt; p.vx *= 0.985; } }
      op.tufos = op.tufos.filter((p) => p.v > 0);
      if (op.lambe && (op.lambe.t += dt) > 0.42) { if (op.lambe.t - dt <= 0.42) { op.babas.push({ v: 4, s: op.lambe.s }); if (op.babas.length > 2) op.babas[op.babas.length - 3].v = Math.min(0.4, op.babas[op.babas.length - 3].v); } if (op.lambe.t > 0.62) op.lambe = null; }
      for (const b of op.babas) b.v = Math.max(0, b.v - dt);
      for (const p of op.poeira) { p.v -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; }
      op.poeira = op.poeira.filter((p) => p.v > 0);
    }

    function zzz(g, x, y) {
      for (let i = 0; i < 2; i++) { const f = (op.sono.t / CFG.SONO.ciclo + i * 0.5) % 1; if (f > 0.8) continue; escreve(g, i ? 'z' : 'Z', Math.round(x + Math.sin(f * 7) * 3 + f * 8), Math.round(y - f * 18), COR.branco, { contorno: '#24506b' }); }
    }
    function cena(g, t, p, dorme, rapido) {
      const [, , , ch] = op.l.cena, c = chegada(), dy = dorme ? 0 : c.dy, Z = op.cam.Z, rx = op.reacao, pulo = rx.nivel === 3 && rx.t > 0.12 && rx.t < 0.34 ? -Math.round(Math.sin(((rx.t - 0.12) / 0.22) * Math.PI) * 7 * Z) : 0;
      // a mesa e o paciente
      g.drawImage(op.sala, 0, 0);
      Cena.sombra(g, (160 - op.cam.ox) * Z, (146 - op.cam.oy) * Z, Math.round(94 * Z), Math.round(13 * Z), clamp(1 + dy / (ch * 1.6), 0.3, 1));
      const cp = op.sono.corpo(), sente = dorme ? rx.sentindo : null, M = op.mundo;
      if (sente === 'cocegas') { cp.pata = 1 + (Math.floor(op.t * 10) % 2); cp.rabo = [1, 2, 3, 2][Math.floor(op.t * 10) % 4]; }
      if (op.acordou) cp.rabo = [0, 1, 2, 3, 4, 3, 2, 1][Math.floor(op.t * 14) % 8];
      g.save(); if (sente) g.translate(Math.floor(op.t * (sente === 'vibra' ? 30 : 16)) % 2, 0);
      op.dog.desenha(g, dorme ? cp : { resp: 0, pata: 0, rabo: op.tr < tr.quica ? 1 : 1 + (Math.floor(op.t * 8) % 2) }, dy);
      // a área tosada e molhada; depois, o pano com o campo aberto
      const posto = M.pano && !M.pano[0] && !M.pano[1] && (op.etapa > 2 || op.acaba > 0), sai = M.panoSai == null ? 0 : M.panoSai;
      if (!posto || sai) { g.drawImage(op.camTosa, 0, 0); g.drawImage(op.camMolha, 0, 0); }
      g.restore();
      if (posto && !sai) Vet.Campo.dentroDoCampo(g, op.cam, M, op.arte, op.sono.ar, t);
      if (M.pano && !M.semPano) g.drawImage(op.arte('pano'), Math.round((M.pano[0] + sai * sai * 160) * Z), Math.round((M.pano[1] - sai * sai * 420) * Z));
      if (M.pano) Vet.Campo.porCima(g, op.cam, M, t);
      if (op.passo && dorme) op.passo.draw(g, t);
      for (const q of op.tufos) { const [x, y] = mesa.px(q.x, q.y), z = Math.max(1, Math.round(Z)); if (q.v < 0.6 && Math.floor(q.v * 16) % 2) continue; R(g, x - 2 * z, y, 4 * z, 2 * z, q.c[0]); R(g, x - z, y - z, 3 * z, 2 * z, q.c[1]); R(g, x + (q.k - 1) * z, y - 2 * z, z, 2 * z, q.c[2]); R(g, x - 3 * z, y + z, z, z, q.c[1]); }
      op.cabeca.desenha(g, op.hx, op.hy + dy + pulo, p, op.t, rapido);
      for (const q of op.poeira) R(g, q.x, q.y, q.r, q.r, '#dcebf0');
      if (dorme && !rx.nivel && !rx.descanso && !sente) zzz(g, op.hx + op.cabeca.w * 0.6, op.hy + op.cabeca.h * 0.2);
    }
    // a mãozinha fantasma na janela do rosto (tirar a máscara)
    function maoNoRosto(g, l) {
      const L = base.pronto() && op.passo && op.passo.dicaRosto && op.passo.dicaRosto(); if (!L) return;
      const f = op.t % 1.9, k = clamp((f - 0.3) / 1.1, 0, 1), p = L[Math.round(k * (L.length - 1))], c = op.close;
      if (Math.floor(op.t * 3) % 2) { const [a, b, w] = l.rosto; for (const [x, y, u, v] of [[a, b, w, 2], [a, b + w - 2, w, 2], [a, b, 2, w], [a + w - 2, b, 2, w]]) R(g, x, y, u, v, COR.amarelo); }
      if (f < 1.7) Bio.Arte.mao(g, Math.round(l.rosto[0] + 4 + c.x + p[0] * c.esc), Math.round(l.rosto[1] + 4 + c.y + p[1] * c.esc));
    }

    return {
      camera, monta, mesa: ajudas, pose, passa, cena,
      centro: () => { const C = CFG.CAMPO; return [C.x + C.w / 2, C.y + 20, C.y + C.h / 2]; },
      depressa: () => op.tr > tr.mascaraDe && op.tr < tr.mascaraAte,
      chegando(a, b) {
        if (a < tr.cai && b >= tr.cai) { Som.toca('cai'); Som.toca('mola'); Bio.tremer(0.18); levantaPoeira(); }
        if (a < tr.mascaraDe && b >= tr.mascaraDe) Som.toca('chega');
      },
      balao: () => [op.hx + op.cabeca.w * 0.5, op.hy + 6],
      rosto(g, x, y, lado, p, rapido) { op.close.desenha(g, x, y, p, op.t, rapido); },
      naLente(g, l) {
        maoNoRosto(g, l);
        for (const b of op.babas) if (b.v > 0) Cena.baba(g, l.W, l.H, b);
        if (op.lambe) Cena.lambida(g, l.W, l.H, clamp(op.lambe.t / 0.62, 0, 1), op.lambe.s);
      },
      // puxar a máscara: na janelinha ou no próprio paciente
      toque(tipo, x, y, na) {
        if (!op.passo.toqueRosto) return false;
        const [cx, cy] = op.l.cena, [rx0, ry0, f] = op.l.rosto, c = op.close, k = op.cabeca;
        if (tipo === 'down') op.noRosto = x >= rx0 && y >= ry0 && x < rx0 + f && y < ry0 + f ? 1 : na ? 2 : 0;
        if (op.noRosto) op.passo.toqueRosto(tipo, op.noRosto === 1 ? (x - rx0 - 4 - c.x) / c.esc : (x - cx - op.hx - k.x) / k.esc, op.noRosto === 1 ? (y - ry0 - 4 - c.y) / c.esc : (y - cy - op.hy - k.y) / k.esc);
        return false;
      },
    };
  }
})();
