/* Trivento Experience — VETERINÁRIA · o DENTISTA DO CAVALO (DL.Vet.JogoCavalo): escolher → (até 2 s) → a boca, bem de perto.

   O que todo atendimento tem (escolha, layout, pausa, painéis, calibragem) está em mesa.js. Aqui fica o que é do cavalo: a
   sedação, a boca (arte-boca.js) com a troca de lado, o rosto ao vivo na janelinha e a vida de quem está sedado. Os textos e
   os números estão em dados-cavalo.js; os gestos de cada etapa, em etapas-cavalo.js e gestos-cavalo.js; os sustos, em sustos-cavalo.js. */
(function () {
  'use strict';
  const DL = window.DL, Vet = DL.Vet, Bio = DL.Bio, CFG = Vet.CFG_CAVALO, D = Vet.DADOS_CAVALO, Cav = Vet.Cav, Boca = Vet.Boca, Som = Vet.Som, Tinta = Vet.Tinta, Mesa = Vet.Mesa, A = Bio.Arte;
  const R = Bio.R, COR = Bio.COR, clamp = Bio.clamp, entre = (a) => a[0] + Math.random() * (a[1] - a[0]);
  const { trecho, macio, mola, dois } = Vet.Reacao.AJUDA;
  const escreve = (g, s, x, y, cor, o) => DL.MG.escreve(g, s, x, y, cor, o);

  /* ================================================================ os ícones das ferramentas (12 × 12) */
  const IC = {
    vt_abreboca: ['............', '.kkkkkk.....', 'kZzzzzZkk...', '.kkkkkkzZk..', '......kkzZk.', '........kyyk', '........kyyk', '......kkzZk.', '.kkkkkkzZk..', 'kZzzzzZkk...', '.kkkkkk.....', '............'],
    vt_cao: ['............', '..kk....kk..', '.kMMkkkkMMk.', 'kMMmmmmmmMMk', 'kMMmkmmkmMMk', 'kMkmkmmkmkMk', '.kkmmccmmkk.', '..kmckkcmk..', '..kcckkcck..', '...kcppck...', '....kkkk....', '............'],
    vt_seringa: ['..........k.', '.........kzk', '.......kkzk.', '......kkzkk.', '.....ktkk...', '....kttwk...', '...ktttk....', '..kwttk.....', '..kkwk......', '..kzk.......', '.kzk........', 'kk..........'],
    vt_espelho: ['....kkkk....', '...kttttk...', '..kttwwttk..', '..ktwwtttk..', '..kttttttk..', '...kttttk...', '....kkkk....', '....kzk.....', '...kzk......', '..kzk.......', '.kzk........', '.kk.........'],
    vt_dente: ['............', '..kkk.kkk...', '.kwwwkwwwk..', '.kwwwwwwck..', '.kwwwwwwck..', '.kwwwwwck...', '..kwwwwck...', '..kwckwck...', '..kwckwck...', '..kck.kck...', '..kk..kk....', '............'],
    vt_grosa: ['............', '............', 'kkkkkk......', 'kZkZkZkkk...', 'kkZkZkzzzkkk', 'kZkZkZzzbbbk', 'kkkkkkkkbBbk', '......k.kbbk', '........kbBk', '........kbbk', '........kkkk', '............'],
    vt_gancho: ['............', 'kkkkkkkkkkk.', 'kwwwwwwwwck.', 'kwwwwwwwwck.', 'kwwwwwwwcck.', 'kwwwwkkkkk..', 'kwwwck......', 'kwwck.......', 'kwck........', 'kck.........', 'kk..........', '............'],
    vt_polidor: ['..kkkk......', '.ktwtwk.....', '.kwtwtk.....', '.ktwtwk.....', '..kkkkk.....', '....kzzk....', '.....kzzk...', '......kbbk..', '.......kbbk.', '........kbbk', '.........kkk', '............'],
    vt_cenoura: ['.......k.k..', '......kgkgk.', '.....kgkggk.', '......kggkk.', '....kkokkgk.', '...kooook...', '..koooOk....', '..kooOk.....', '.kooOk......', '.koOk.......', 'kOkk........', 'kk..........'],
  };
  for (const k in IC) A.novoIcone(k, IC[k]);

  /* ================================================================ os sons do cavalo */
  const M = () => DL.MG.SOM, VOZ = { trovao: 1.18, rapadura: 0.72, valentino: 1 };
  for (const [n, f] of Object.entries({
    relincho: (q) => { const k = VOZ[q] || 1; for (let i = 0; i < 9; i++) M().tom((1180 - i * 78 + (i % 2) * 130) * k, 0.065, 'sawtooth', 0.016, i * 0.052, (1060 - i * 78) * k); },
    relinchao: (q) => { const k = VOZ[q] || 1; for (let i = 0; i < 14; i++) M().tom((1480 - i * 70 + (i % 2) * 210) * k, 0.06, 'sawtooth', 0.026, 0.1 + i * 0.05, (1250 - i * 64) * k); M().ruido(0.5, 0.05, 900); },
    raspa: (v) => { M().tom(150 + 120 * (v || 0), 0.08, 'sawtooth', 0.012); M().ruido(0.07, 0.012 + 0.02 * (v || 0), 3200 + 1500 * (v || 0)); },
    motor: () => M().tom(118, 0.1, 'sawtooth', 0.008),
    lisinho: (i) => M().tom(660 * Math.pow(2, [0, 2, 4, 5, 7, 9, 11, 12][(i || 0) % 8] / 12), 0.12, 'triangle', 0.035),
    mole: () => M().tom(200, 0.12, 'sine', 0.05, 0, 420),
    bufa: () => { for (let i = 0; i < 5; i++) M().ruido(0.05, 0.02, 420 + (i % 2) * 180, i * 0.055); },
    plic: () => { M().tom(1700, 0.04, 'sine', 0.05, 0, 2500); M().tom(2400, 0.05, 'sine', 0.03, 0.05); },
    derrete: () => M().tom(620, 0.6, 'triangle', 0.03, 0, 150),
    desaba: () => { M().ruido(0.1, 0.06, 380); M().tom(130, 0.14, 'sine', 0.06, 0, 70); },
    vira: () => M().ruido(0.12, 0.02, 1400),
    range: (k) => { M().tom(820 + 60 * (k || 0), 0.03, 'square', 0.022); M().tom(150 + 14 * (k || 0), 0.1, 'triangle', 0.035, 0.02); },
  })) Som.novo(n, f);

  /* ================================================================ a vida de quem está sedado */
  class Sono {
    constructor() { this.t = 0; const S = CFG.SONO; this.p = {}; for (const k of ['pisca', 'orelha', 'beico', 'fareja', 'mastiga']) this.p[k] = entre(S[k]); this.lado = 1; }
    update(dt) {
      const ev = [], DUR = { pisca: 0.9, orelha: 1.5, beico: 0.7, fareja: 0.8, mastiga: 2.2 };
      this.t += dt;
      for (const k in DUR) { const a = this.p[k]; this.p[k] -= dt; if (a > 0 && this.p[k] <= 0) { if (k === 'beico') ev.push('bufa'); if (k === 'orelha') this.lado *= -1; } if (this.p[k] < -DUR[k]) this.p[k] = entre(CFG.SONO[k]); }
      return ev;
    }
    // quanto já andou do gesto k (0..1), ou -1
    anda(k, dur) { return this.p[k] < 0 ? Math.min(1, -this.p[k] / dur) : -1; }
    get ar() { return 0.5 - 0.5 * Math.cos((this.t / CFG.SONO.ciclo) * Math.PI * 2); }
    pose() {
      const p = Cav.POSE(), pi = this.anda('pisca', 0.9), or = this.anda('orelha', 1.5), be = this.anda('beico', 0.7), fa = this.anda('fareja', 0.8), ma = this.anda('mastiga', 2.2);
      const f = pi < 0 ? 1 : Math.abs(pi * 2 - 1);
      p.olhoE.ab = 0.44 * f; p.olhoD.ab = 0.34 * clamp(f * 1.2 - 0.1, 0, 1); // (um olho pesa mais que o outro)
      p.olhoE.ox = Math.sin(this.t * 0.5) * 0.35; p.olhoD.ox = -0.2 + Math.sin(this.t * 0.5 + 0.6) * 0.3; p.olhoE.oy = p.olhoD.oy = 0.25;
      p.orE = 0.22; p.orD = 0.06; p.boca = 'sono'; p.baba = 0.45 + 0.35 * Math.sin(this.t * 0.7); p.dy = this.ar > 0.5 ? -1 : 0;
      if (or >= 0) { const k = Math.sin(or * Math.PI); if (this.lado > 0) { p.orD = 0.06 + 0.75 * k; p.orGD = Math.sin(or * 9) * 1.2; } else { p.orE = 0.22 + 0.6 * k; p.orGE = Math.sin(or * 9) * 1.2; } }
      if (be >= 0) p.beico = Math.floor(be * 10) % 2 ? 0.7 : -0.7;
      if (fa >= 0) p.venta = Math.floor(fa * 5) % 2 ? 1 : 0.2;
      if (ma >= 0) { p.beico = Math.sin(ma * Math.PI * 6) * 0.6; p.mastiga = Math.abs(Math.sin(ma * Math.PI * 6)); p.lingua = 0; }
      return p;
    }
  }

  /* ================================================================ o pintor do rosto (rosto.js guarda os quadros) */
  const q = (v, n) => Math.round((v || 0) * n) / n;
  const PINTOR = {
    arredonda(p) {
      const o = (a) => ({ ab: q(a.ab, 8), pup: q(a.pup, 8), ox: q(a.ox, 4), oy: q(a.oy, 4), esc: q(a.esc, 10), raiva: q(a.raiva, 4) });
      return { olhoE: o(p.olhoE), olhoD: o(p.olhoD), sobE: q(p.sobE, 4), sobD: q(p.sobD, 4), orE: q(p.orE, 10), orD: q(p.orD, 10), orGE: q(p.orGE, 2), orGD: q(p.orGD, 2), boca: p.boca, aberta: q(p.aberta, 12), venta: q(p.venta, 2), beico: q(p.beico, 3), lingua: q(p.lingua, 2), franja: q(p.franja, 3), arrepio: q(p.arrepio, 3), baba: q(p.baba, 6), gota: q(p.gota, 8), dx: Math.round(p.dx || 0), dy: Math.round(p.dy || 0), giro: q(p.giro, 24), sx: q(p.sx == null ? 1 : p.sx, 20), sy: q(p.sy == null ? 1 : p.sy, 20), ferro: { v: p.ferro.v ? 1 : 0, giro: q(p.ferro.giro, 8) } };
    },
    pinta(T, quem, p) { Cav.cabeca(T, quem, p); },
  };
  // (a cabeça de frente vai das orelhas, -90, ao queixo aberto, +90)
  const rosto = (quem, f, max) => new Vet.Rosto({ raca: quem, w: f, h: f, x: f / 2 - 2, y: f * 0.5, esc: f / 182, max: max || 60, pintor: PINTOR });

  /* ================================================================ a escolha */
  const JEITO = {
    // Trovão se assusta com a sombra, olha para os dois lados... e disfarça
    trovao(t, p) { const f = t % 2.6; if (f < 0.9) { const s = f < 0.12 ? 0 : [-1, 1, -1][Math.floor((f - 0.12) / 0.27)] || 0; dois(p, (o) => { o.ab = 1.2; o.esc = 1.2; o.pup = 0.4; o.ox = s; }); p.arrepio = 0.4; p.orE = p.orD = 1.15; p.boca = 'tremida'; p.pulo = f < 0.14 ? -4 : 0; p.dx = Math.floor(t * 14) % 2; } else { dois(p, (o) => { o.ox = 0.8; o.oy = -0.5; }); p.boca = 'bico'; } },
    // Rapadura fareja você atrás de comida e lambe os beiços
    rapadura(t, p) { const f = t % 2; p.venta = Math.floor(t * 7) % 2 ? 1 : 0; p.beico = Math.sin(t * 14) * 0.8; p.dx = Math.round(Math.sin(t * 3) * 4); p.pulo = -2 * Math.abs(Math.sin(t * 6)); p.lingua = f > 1.2 ? 1 : 0; p.baba = 0.6; p.sobE = p.sobD = 1; },
    // Valentino joga a franja e pisca para a câmera
    valentino(t, p) { const f = t % 2.4; p.franja = f < 0.7 ? Math.sin((f / 0.7) * Math.PI) * 1.5 : 0.15; p.giro = f < 0.7 ? -0.14 * Math.sin((f / 0.7) * Math.PI) : 0.05; if (f > 0.9 && f < 1.5) { p.olhoD.ab = 0; p.sobE = 1.4; } p.boca = f > 1.2 ? 'sorrisao' : 'sorriso'; },
  };
  const J = (Vet.JogoCavalo = {
    cfg: CFG, dados: D, etapas: Vet.EtapasCavalo, ordem: Cav.ORDEM,
    sono: () => new Sono(), reacao(quem) { const x = new Vet.Reacao({ cfg: CFG.REACAO, cenas: Vet.SustosCavalo(quem) }); x.sensivel = CFG.TEMPERAMENTO[quem].sensivel; return x; }, mundo: () => Vet.EtapasCavalo.mundo(),
    sons: { susto: 'relincho', panico: 'relinchao' },
    ferramenta(g, nome, x, y, Z, passo) { if (passo.naMao) passo.naMao(g, x, y, Z); },
    escolha: {
      som: 'relincho', fundo: { trovao: ['#8ecae0', '#e0b97c'], rapadura: ['#a8d8a0', '#e0b97c'], valentino: ['#d9b5e8', '#e0b97c'] }, jeito: JEITO, pergunta: ['Quem vai ao dentista?', 'Quem vai ao dentista hoje?'],
      sombra: false, palco: [158, 190, 194],
      pose(t, i) { const p = Cav.POSE(), bt = (t + i * 1.7) % 4.3; p.olhoE.ab = p.olhoD.ab = bt < 0.12 ? 0 : 1; p.dy = Math.round(Math.sin(t * 2 + i)); return p; },
      pinta(T, quem, p, w, h, esc) { T.em(Math.round(w / 2), h - 6 * esc, 0, esc, esc, () => Cav.busto(T, quem, p)); },
      enfeite(g, x, y) { R(g, x, y, 1, 4, 'rgba(255,255,255,0.4)'); R(g, x + 4, y, 1, 4, 'rgba(255,255,255,0.4)'); R(g, x + 1, y - 1, 3, 1, 'rgba(255,255,255,0.4)'); }, // ferraduras
      botoes: () => [
        { rotulo: 'Cachorro', icone: 'vt_cao', acao: () => Mesa.escolher(Vet.JogoCao) },
        { rotulo: 'Ranking', icone: 'estrela', acao: () => Vet.Fluxo.outraJanela('ranking', J) },
        { rotulo: 'Figurinhas', icone: 'livro', acao: () => Vet.Fluxo.outraJanela('album', J) },
      ],
    },
    fundoRosto(f) {
      const c = Bio.mk(f, f), g = c.getContext('2d'), m = Math.round(f * 0.42);
      R(g, 0, 0, f, f, '#4f9690'); for (let y = 0; y < f; y += 14) { R(g, 0, y, f, 13, (y / 14) % 2 ? '#4f9690' : '#57a099'); R(g, 0, y, f, 1, '#78bcb1'); }
      g.globalAlpha = 0.25; Bio.disco(g, f / 2, m, Math.round(f * 0.46), '#a8e0d0'); Bio.disco(g, f / 2, m, Math.round(f * 0.34), '#d0f4e4'); g.globalAlpha = 1;
      return c;
    },
    retrato: (quem, f) => rosto(quem, f, 2), outro: 'Outro cavalo',
    cria, fim: {
      chave: 'trivento-vet-cavalos',
      figurinhas: (est, todos, op) => [est === 3 && 'vet_ouro', op.reacao.contas[3] === 0 && 'vet_cavalo', est >= 2 && 'vet_lima', 'vet_ferradura'],
    },
  });

  /* ================================================================ o paciente na cadeira do dentista */
  const VISTAS = ['E', 'F', 'D'];
  function cria(op, base) {
    const tr = CFG.TRANSICAO, quem = op.raca, mesa = base.mesa, MU = op.mundo;
    let cams = null, busto = null, boca = null, tela = null, de = 'E', viraT = 9, babaT = 0, recua = 0, retrato = null;
    op.vista = 'E'; op.babas = [];

    // a câmera de cada vista. Em pé (celular) a boca enche a largura (de 8 a 365: do focinho ao último dente de baixo); deitado, cabe tudo
    function camera(w, h) {
      const pe = w < h * 1.3, Z = pe ? w / 357 : Math.min(w / Boca.LARG, h / Boca.ALT), vw = w / Z, vh = h / Z, oy = pe ? Boca.ALT / 2 - vh * 0.52 : (Boca.ALT - vh) / 2, o = pe ? 8 : (Boca.LARG - vw) / 2;
      cams = { E: { Z, ox: o, oy }, D: { Z, ox: Boca.LARG - o - vw, oy }, F: { Z, ox: (Boca.LARG - vw) / 2, oy } };
      const c = cams[op.vista]; return { Z: c.Z, ox: c.ox - (op.vista === 'F' ? 0 : op.vista === 'D' ? -recua : recua), oy: c.oy };
    }
    const estado = (vista) => ({ vista, ab: MU.ab, ferro: MU.ferro, dentes: MU.dentes, lingua: MU.lingua, giro: op.reacao.forte && base.pronto() ? [0, 0.125, 0, -0.125][Math.floor(op.t * 20) % 4] : 0 }); // (no pânico o abre-boca sacode)
    function monta(l, w, h) {
      boca = new Boca(quem, w, h, cams.E); tela = { w, h };
      op.close = rosto(quem, l.rosto[2] - 8);
      const e = Math.min(h / 176, w / 150);
      retrato = null; busto = new Vet.Rosto({ raca: quem, w, h, x: w / 2, y: h * 0.52, esc: e, max: 30, pintor: PINTOR });
      adianta();
    }
    // os quadros da boca abrindo, pintados aos poucos enquanto a pessoa pega a ferramenta
    function adianta() {
      op.fila.length = 0;
      const poe = (vista, ab, ferro) => { const e = Object.assign(estado(vista), { ab, ferro, giro: 0 }); for (const [ch, f, c] of boca.lista(e)) op.fila.push(() => { const b = boca; b.cam = cams[vista]; b.camada(ch, vista === 'D', f, c); }); };
      poe('E', MU.ab, MU.ferro);
      if (MU.ab < 1) for (const j of [0, 1]) for (let k = 2 - j; k <= Boca.PASSOS; k += 2) poe('E', k / Boca.PASSOS, true); // (primeiro os cliques; depois os meios)
      for (const v of ['F', 'D']) poe(v, MU.ab, MU.ferro), poe(v, 1, true);
      // os rostos dos sustos, prontos antes da hora
      const ps = Vet.SustosCavalo(quem);
      for (const [n, t] of [[2, 0.05], [2, 0.15], [2, 0.4], [3, 0.05], [3, 0.15], [3, 0.4], [2, 0.9], [3, 1]]) op.fila.push(() => { const p = op.sono.pose(); p.aberta = 1; p.ferro.v = 1; ps[n](t, p, 0); op.close.quadro(p); });
    }
    function pinta(g, vista) {
      const e = estado(vista), k = Math.round(e.ab * Boca.PASSOS);
      boca.cam = cams[vista];
      if (k % 2 && !boca.tem(e)) e.ab = (k + (MU.alvo < MU.ab ? -1 : 1)) / Boca.PASSOS; // (o quadro do meio ainda não ficou pronto: vai direto ao clique)
      boca.desenha(g, e);
      const c = cams[vista]; Vet.EtapasCavalo.pintaMundo(g, vista, (x, y) => [Math.round((x - c.ox) * c.Z), Math.round((y - c.oy) * c.Z)], c.Z, MU, op.t); // (o capim, a comida presa, o brilho)
    }

    /* ---------------- a troca de lado: três botões, sempre no mesmo lugar */
    const abas = () => { const w = op.l.cena[2], h = op.l.cena[3], larga = w >= 300, bw = larga ? 90 : Math.min(54, Math.floor((w - 12) / 3)), x0 = Math.round((w - bw * 3 - 6) / 2); return VISTAS.map((v, i) => ({ v, r: [x0 + i * (bw + 3), h - 18, bw, 15], s: D.VISTAS[v][larga ? 0 : 1] })); };
    const cheia = () => !!(op.passo && op.passo.cheia && op.passo.cheia());
    const qualAba = (x, y) => cheia() ? null : abas().find(({ r: [ax, ay, aw, ah] }) => { const u = x - op.l.cena[0], v = y - op.l.cena[1]; return u >= ax - 1 && v >= ay - 3 && u < ax + aw + 2 && v < ay + ah + 3; });
    function vai(v) { if (v === op.vista) return; de = op.vista; op.vista = v; viraT = 0; miraCam(); Som.toca('vira'); }
    // a câmera da mão acompanha o recuo da cena (a etapa da cenoura abre espaço na frente da boca)
    const recuo = () => (op.vista === 'F' ? 0 : op.vista === 'D' ? -1 : 1) * recua;
    function miraCam() { const c = cams[op.vista]; op.cam = { Z: c.Z, ox: c.ox - recuo(), oy: c.oy }; }
    function desenhaAbas(g) {
      for (const { v, r: [x, y, w, h], s } of abas()) { const on = v === op.vista, chama = op.passo && op.passo.chama === v && Math.floor(op.t * 4) % 2; Bio.caixa(g, x, y, w, h, on ? COR.amarelo : chama ? COR.verdeC : COR.creme, { sombra: false }); escreve(g, s, x + Math.round(w / 2), y + 4, on ? COR.tinta : COR.azulE, { alinha: 'c' }); }
    }

    /* ---------------- as poses do rosto */
    function pose() {
      if (base.pronto()) {
        const s = op.sono.pose(); s.aberta = clamp(MU.ab, 0, 1); s.ferro.v = MU.ferro ? 1 : 0;
        if (!MU.ab && s.mastiga) s.aberta = 0.16 * s.mastiga;
        const p = op.reacao.aplica(s); if (!MU.ab && op.reacao.nivel < 3) p.aberta = Math.min(p.aberta, 0.2);
        return op.passo && op.passo.pose ? op.passo.pose(p) : p;
      }
      const t = op.tr, p = Cav.POSE(), k = trecho(t, tr.grogue, tr.desaba);
      if (t < tr.plic) { dois(p, (o) => { o.ox = t > tr.entra ? 0.9 : 0; o.ab = t > tr.entra ? 1.1 : 1; }); p.sobE = p.sobD = t > tr.entra ? 1.2 : 0; }
      else if (t < tr.grogue) { dois(p, (o) => { o.ab = 1.25; o.esc = 1.2; o.pup = 0.35; }); p.orE = p.orD = 1.2; p.boca = 'bico'; }
      else { // a cara derrete: as pálpebras pesam uma de cada vez, as orelhas caem, um olho para cada lado
        p.olhoE.ab = 1 - 0.56 * k; p.olhoD.ab = 1 - 0.68 * macio(k); p.olhoE.ox = -0.9 * k; p.olhoD.ox = 0.9 * k; p.olhoE.oy = 0.5 * k; p.olhoD.oy = -0.3 * k;
        p.orE = 1 - 0.78 * mola(k); p.orD = 1 - 0.95 * mola(clamp(k * 1.3 - 0.15, 0, 1)); p.boca = 'sono'; p.lingua = k > 0.5 ? 1 : 0; p.baba = k > 0.6 ? (k - 0.6) * 2 : 0;
        p.giro = k > 0.45 ? 2 / 24 : 0; p.dx = Math.round(Math.sin(k * 9) * 3 * k); // (só dois giros: cada um custa um desenho novo)
      }
      return p;
    }

    function seringa(g, t, w, h) { // a picadinha de mentira: entra, aperta, sai. Um "plic" e uma estrelinha
      const k = t < tr.plic ? macio(trecho(t, tr.entra * 0.7, tr.plic)) : 1 - macio(trecho(t, tr.grogue, tr.grogue + 0.2)); if (k <= 0) return;
      const z = Math.max(1, Math.round(h / 130)), x = Math.round(w * 0.5 + h * 0.3 + (1 - k) * w * 0.4), y = Math.round(h * 0.72), B = (a, b, c, d, cor) => R(g, x + a * z, y + b * z, c * z, d * z, cor), ap = t > tr.plic ? 8 : 0;
      B(0, 2, 12, 1, '#d5e2e8'); B(11, -3, 33, 11, '#141018'); B(12, -2, 31, 9, '#dff4f8'); B(12, -2, 22 - ap * 2, 9, '#7fd08c'); B(12, -1, 31, 2, '#ffffff'); for (let i = 0; i < 5; i++) B(17 + i * 5, 4, 1, 3, '#4d6b78');
      B(43, 0, 14 - ap, 5, '#9fb3be'); B(56 - ap, -6, 4, 17, '#141018'); B(57 - ap, -5, 2, 15, '#d8433b');
      if (t > tr.plic && t < tr.grogue + 0.1) escreve(g, 'plic!', x - 4, y - 22 * z, COR.branco, { esc: 2, alinha: 'c', contorno: COR.contorno });
    }
    // a cena da chegada: ele entra, "plic", derrete, a cabeça desce... e a câmera mergulha na boca
    function chegada(g, p) {
      const t = op.tr, w = tela.w, h = tela.h;
      if (t >= tr.corta) { const k = macio(trecho(t, tr.corta, tr.fim)), z = 1.5 - 0.5 * k; g.save(); g.imageSmoothingEnabled = false; const cx = w * 0.2, cy = h * 0.4; g.translate(cx, cy); g.scale(z, z); g.translate(-cx, -cy); pinta(g, 'E'); g.restore(); R(g, 0, 0, w, Math.round((h / 2) * (1 - k)), '#141018'); R(g, 0, h - Math.round((h / 2) * (1 - k)), w, Math.round((h / 2) * (1 - k)) + 1, '#141018'); return; }
      boca.cam = cams.F; g.drawImage(boca.camada('parede', false, Boca.parede), 0, 0);
      const dy = Math.round((1 - mola(trecho(t, 0, tr.entra))) * h * 0.9 + (t > tr.desaba ? macio(trecho(t, tr.desaba, tr.corta - 0.06)) * h * 0.16 : 0));
      busto.desenha(g, 0, dy, p, op.t, false);
      // o apoio acolchoado onde a cabeça descansa
      const y = Math.round(h * 0.93), aw = Math.round(w * 0.36); R(g, Math.round(w / 2 - aw / 2) - 1, y - 1, aw + 2, h, '#141018'); R(g, Math.round(w / 2 - aw / 2), y, aw, h, '#3d7fb0'); R(g, Math.round(w / 2 - aw / 2), y, aw, 3, '#8fc6ea');
      seringa(g, t, w, h);
      if (t > tr.corta - 0.14) { const k = trecho(t, tr.corta - 0.14, tr.corta), b = Math.round((h / 2) * k); R(g, 0, 0, w, b, '#141018'); R(g, 0, h - b, w, b, '#141018'); }
    }

    /* ---------------- cada quadro */
    function passa(dt) {
      viraT += dt;
      const quer = (op.passo && op.passo.afasta) || 0; if (quer !== recua) { recua += clamp(quer - recua, -260 * dt, 260 * dt); miraCam(); }
      if (MU.alvo != null) { const v = CFG.ABREBOCA.abre * dt; MU.ab += clamp(MU.alvo - MU.ab, -v, v); }
      // a língua mexe sozinha de vez em quando, mole
      const f = op.sono.t % 5.2; MU.lingua = MU.ab > 0.3 ? (f > 4.3 ? Math.round(Math.sin(((f - 4.3) / 0.9) * Math.PI) * 3) * 1.5 : 0) : 0;
      const rx = op.reacao; // no susto a língua se encolhe; no pânico, ela bate solta
      if (MU.ab > 0.3 && rx.nivel === 2) MU.lingua = rx.t < 0.6 ? 4 : 2 + (Math.floor(rx.t * 14) % 2);
      if (MU.ab > 0.3 && rx.nivel === 3 && rx.t > 0.12 && rx.t < 0.8) MU.lingua = Math.floor(rx.t * 18) % 2 ? 6 : 0;
      for (const b of op.babas) b.v = Math.max(0, b.v - dt);
      op.babas = op.babas.filter((b) => b.v > 0);
      if (op.reacao.nivel === 3 && op.reacao.t > 0.3 && babaT <= 0) { babaT = 3; op.babas.push({ v: 3, s: Math.random() < 0.5 ? -1 : 1 }); }
      babaT -= dt;
    }
    function cena(g, t, p, pronto) {
      if (!pronto) { chegada(g, p); return; }
      if (cheia()) { // o retrato: ele inteiro, de frente, olhando para a câmera
        boca.cam = cams.F; g.drawImage(boca.camada('parede', false, Boca.parede), 0, 0); if (!retrato) retrato = new Vet.Rosto({ raca: quem, w: tela.w, h: tela.h, x: tela.w / 2, y: tela.h * 0.45, esc: Math.min(tela.h / 205, tela.w / 130), max: 24, pintor: PINTOR }); retrato.desenha(g, 0, 0, p, op.t, false); op.passo.draw(g, t); return;
      }
      const w = tela.w, k = macio(clamp(viraT / CFG.VISTA.troca, 0, 1)), rx = op.reacao;
      const treme = rx.nivel === 3 && rx.t > 0.12 && rx.t < 0.8 ? (Math.floor(t * 30) % 2 ? 2 : -2) : 0;
      if (k < 1) { // a câmera dá a volta na cabeça: a vista nova empurra a antiga
        const s = VISTAS.indexOf(op.vista) > VISTAS.indexOf(de) ? 1 : -1, d = Math.round(w * k);
        g.save(); g.translate(-s * d, 0); pinta(g, de); g.restore(); g.save(); g.translate(s * (w - d), 0); pinta(g, op.vista); g.restore();
      } else { if (treme) R(g, 0, 0, w, tela.h, '#4f9690'); g.save(); g.translate(treme, 0); const rc = Math.round(recuo() * cams.E.Z); if (rc) g.drawImage(boca.camada('parede', false, Boca.parede), 0, 0); g.translate(rc, 0); pinta(g, op.vista); g.translate(-rc, 0); if (op.passo && op.passo.draw) op.passo.draw(g, t); g.restore(); }
      desenhaAbas(g);
    }

    const ajudas = {
      vista: () => op.vista, tam: () => tela, vai,
      // a mão em coordenadas do lado esquerdo, mesmo quando se olha o direito (é o espelho)
      dedo: () => !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches), vistaAgora: () => viraT > CFG.VISTA.troca,
      espelha: (x) => (op.vista === 'D' ? Boca.LARG - x : x),
      imagem(ch, vista) { const e = Object.assign(estado(vista || op.vista), { ab: 0, ferro: true, giro: 0 }), i = boca.lista(e).find((c) => c[0].startsWith(ch)); boca.cam = cams[e.vista]; return boca.camada(i[0], e.vista === 'D', i[1], i[2]); },
    };
    return {
      camera, monta, mesa: ajudas, pose, passa, cena,
      centro: () => (cheia() ? [...base.mesa.unidade(tela.w / 2, tela.h * 0.06), base.mesa.unidade(0, tela.h * 0.4)[1]] : [200, 96, 110]),
      depressa: () => op.tr > tr.plic && op.tr < tr.plic + 0.1,
      comeca(e) {
        if (e.id === 'lavagem') boca.enxuga(70);
        // a boca da mastigação (sem o abre-boca), adiantada enquanto a pessoa pole
        if (e.id === 'polimento') for (const k of [0, 2, 4, 1, 3]) for (const [ch, f, c] of boca.lista(Object.assign(estado('E'), { ab: k / Boca.PASSOS, ferro: false, giro: 0 }))) if (/^(int|lin|pele)/.test(ch)) op.fila.push(() => { boca.cam = cams.E; boca.camada(ch, false, f, c); });
        if (e.id !== 'abreboca') { MU.ferro = true; if (MU.alvo == null || MU.alvo < 1) MU.alvo = 1; } },
      chegou: () => D.CHEGADA[quem],
      chegando(a, b) {
        const em = (x) => a < x && b >= x;
        if (em(tr.entra * 0.5)) Som.toca('bufa');
        if (em(tr.plic)) Som.toca('plic');
        if (em(tr.grogue)) Som.toca('derrete');
        if (em(tr.corta - 0.1)) { Som.toca('desaba'); Bio.tremer(0.12); }
      },
      balao: () => [tela.w * 0.5, 14],
      rosto(g, x, y, lado, p, rapido) { op.close.desenha(g, x, y, p, op.t, rapido); },
      botao: (x, y) => !!qualAba(x, y),
      naLente(g, l) { for (const b of op.babas) Vet.Cena.baba(g, l.W, l.H, b); },
      // as setas do teclado também trocam o lado
      tecla(ev) { const s = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (!s) return false; vai(VISTAS[clamp(VISTAS.indexOf(op.vista) + s, 0, 2)]); return true; },
      toque(tipo, x, y, na) {
        if (tipo !== 'down' || !na) return false;
        const a = qualAba(x, y);
        if (!a) return false;
        vai(a.v); return true;
      },
    };
  }
})();
