/* Trivento Experience — BIOMEDICINA · A SALA JOGÁVEL (rodada 2)

   Uma sala vista de cima (3/4) onde o jogador ANDA com o boneco do jogo:
     • 'hospital'   → "Hospital 5 de Outubro — Emergência" (cobra, abelha): maca + monitor cardíaco,
                      bancada com o ANALISADOR, armário dos soros
     • 'enfermaria' → sala de primeiros socorros (roxo): maca, bancada com a lupa, quadro na parede
   A enfermeira guia (balão), a SETA aponta a próxima estação, a saúde do paciente piora devagar
   (sem game over). Tocar no chão anda; tocar numa estação anda até ela e abre o "de perto".

   As estações vêm do cenário (dados-emergencias.js → sala.estacoes), cada uma com { onde, tipo, ... }:
     tipo 'maca'    arrastar: o que AJUDA vai para o paciente, MITO vai para a lixeira vermelha
     tipo 'frascos' tocar no frasco certo (os rótulos têm desenhos: cabeça triangular, chocalho, anéis)
     tipo 'fase'    uma fase pronta de emergencia.js (exame, cartões, capilares, linha do tempo) */
(function () {
  'use strict';
  const DL = window.DL, Bio = DL.Bio, C = Bio.COR, R = Bio.R, Px = Bio.Px, J = Bio.Jogo;
  const S = (Bio.Sala = {});
  const EA = () => Bio.EArte;
  const WW = 320, WH = 150, PISO = 48; // o mundo da sala (px lógicos) e onde a parede acaba

  /* ================================================================ OS LUGARES DA SALA */
  // r: onde tocar · p: onde o jogador para · enf: onde a enfermeira fica · seta: onde a seta aponta
  const LUGAR = {
    maca: { r: [20, 54, 92, 50], p: [68, 116], enf: [116, 104], seta: [62, 66], olha: 'up' },
    bancada: { r: [132, 6, 70, 60], p: [167, 76], enf: [212, 80], seta: [167, 18], olha: 'up' },
    armario: { r: [234, 0, 58, 64], p: [263, 76], enf: [226, 84], seta: [263, 6], olha: 'up' },
    quadro: { r: [100, 4, 34, 50], p: [118, 70], enf: [94, 80], seta: [118, 10], olha: 'up' },
    monitor: { r: [0, 24, 30, 44], p: [10, 112], enf: [40, 118], seta: [15, 24], olha: 'up' },
    // rodada 3: o LABORATÓRIO DO ANTÍDOTO (bancada molecular, entre a maca e a bancada)
    lab: { r: [96, 4, 36, 60], p: [114, 76], enf: [146, 96], seta: [114, 8], olha: 'up' },
  };
  S.LUGAR = LUGAR;
  // o que não se atravessa (pegada no chão)
  const BLOQ = [[20, 70, 86, 30], [4, 56, 22, 10], [98, 50, 32, 14], [132, 44, 70, 22], [234, 50, 58, 16], [298, 56, 18, 8]];

  /* ================================================================ QUEM ANDA */
  class Andador {
    constructor(look, x, y) { Object.assign(this, { look, x, y, dir: 'up', alvo: null, vel: 82, t: 0, estado: 'parado', chegou: null }); }
    vai(x, y, cb) { this.alvo = [Bio.clamp(x, 8, WW - 8), Bio.clamp(y, PISO + 10, WH - 4)]; this.chegou = cb || null; }
    andando() { return !!this.alvo; }
    update(dt) {
      this.t += dt;
      if (!this.alvo) return;
      const dx = this.alvo[0] - this.x, dy = this.alvo[1] - this.y, d = Math.hypot(dx, dy);
      if (d < 1.5) { this.x = this.alvo[0]; this.y = this.alvo[1]; this.alvo = null; const cb = this.chegou; this.chegou = null; if (cb) cb(); return; }
      const p = Math.min(d, this.vel * dt);
      let nx = this.x + (dx / d) * p, ny = this.y + (dy / d) * p;
      // desliza pelos móveis (testa cada eixo)
      if (bate(nx, this.y)) nx = this.x;
      if (bate(nx, ny)) ny = this.y;
      if (nx === this.x && ny === this.y) { // travou: contorna por baixo
        ny = Math.min(WH - 4, this.y + this.vel * dt);
        if (bate(this.x, ny)) { this.alvo = null; const cb = this.chegou; this.chegou = null; if (cb) cb(); return; }
      }
      this.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      this.x = nx; this.y = ny;
    }
    draw(g, ox, oy, estado) { Px.boneco(g, this.look, ox + this.x, oy + this.y, { dir: this.dir, estado: this.alvo ? 'anda' : estado || 'parado', t: this.t }); }
  }
  function bate(x, y) { for (const b of BLOQ) if (x > b[0] - 4 && x < b[0] + b[2] + 4 && y > b[1] && y < b[1] + b[3] + 3) return true; return false; }

  /* ================================================================ O DESENHO DA SALA */
  const FUNDOS = new Map();
  function fundo(tipo) {
    if (FUNDOS.has(tipo)) return FUNDOS.get(tipo);
    const c = Bio.mk(WW, WH), g = c.getContext('2d'), hosp = tipo === 'hospital';
    // a parede
    const pa = hosp ? ['#a9cfc9', '#cfe6e2', '#e3f2ef'] : ['#e0c79f', '#f3e3c8', '#fbf1de'];
    R(g, 0, 0, WW, PISO, pa[1]);
    for (let x = 0; x < WW; x += 24) R(g, x, 0, 1, PISO - 8, pa[0]);
    R(g, 0, PISO - 10, WW, 2, pa[2]); R(g, 0, PISO - 8, WW, 8, pa[0]); R(g, 0, PISO - 1, WW, 1, Px.K);
    // o chão
    if (hosp) {
      for (let y = PISO; y < WH; y += 12) for (let x = 0; x < WW; x += 12) R(g, x, y, 12, 12, ((x + y) / 12) % 2 ? '#e4eaef' : '#d8e0e7');
      g.globalAlpha = 0.5; for (let y = PISO; y < WH; y += 12) R(g, 0, y, WW, 1, '#c3ccd6'); g.globalAlpha = 1;
    } else {
      for (let y = PISO; y < WH; y += 7) { R(g, 0, y, WW, 7, y % 14 ? '#c99a62' : '#bf8f58'); R(g, 0, y + 6, WW, 1, '#a87a45'); for (let x = (y * 3) % 40; x < WW; x += 40) R(g, x, y, 1, 6, '#a87a45'); }
    }
    // a sombra da parede no chão
    g.globalAlpha = 0.18; R(g, 0, PISO, WW, 4, '#000'); g.globalAlpha = 1;
    // a porta (à direita)
    R(g, 296, 6, 22, PISO - 6, Px.K); R(g, 298, 8, 18, PISO - 8, hosp ? '#5b6a86' : '#86512e'); R(g, 298, 8, 18, 2, hosp ? '#7d8fb0' : '#a86c3a');
    R(g, 300, 14, 14, 10, hosp ? '#aee3f7' : '#f3d9a8'); R(g, 312, 30, 2, 3, Px.c('d'));
    // a placa / o quadro / o relógio
    if (hosp) {
      R(g, 54, 6, 46, 14, Px.K); R(g, 55, 7, 44, 12, Px.c(8)); R(g, 57, 9, 8, 8, Px.c('e')); R(g, 60, 10, 2, 6, Px.c(8)); R(g, 58, 12, 6, 2, Px.c(8));
      Bio.escreve(g, 'PS', 82, 9, Px.c('e'), { alinha: 'c' });
      relogio(g, 220, 16);
      // janela
      R(g, 108, 6, 22, 24, Px.K); R(g, 109, 7, 20, 22, '#f2a14a'); R(g, 109, 7, 20, 8, '#e8746a'); R(g, 109, 21, 20, 8, '#5b6a86'); R(g, 118, 7, 2, 22, Px.K); R(g, 109, 17, 20, 1, Px.K);
    } else {
      // o pôster da cruz e o quadro branco
      R(g, 40, 8, 26, 28, Px.K); R(g, 41, 9, 24, 26, Px.c(8)); R(g, 49, 13, 8, 18, Px.c('e')); R(g, 44, 18, 18, 8, Px.c('e'));
      R(g, 102, 8, 32, 24, Px.K); R(g, 103, 9, 30, 22, '#fbfbf6'); R(g, 103, 30, 30, 2, '#9ca6b8');
      R(g, 106, 13, 5, 3, '#d8433b'); R(g, 113, 13, 5, 3, '#7b4bc4'); R(g, 120, 13, 5, 3, '#5fae4a'); R(g, 127, 13, 5, 3, '#e8c23a');
      R(g, 106, 20, 24, 1, '#9ca6b8'); R(g, 106, 24, 16, 1, '#9ca6b8');
      relogio(g, 220, 16);
      // a janela com o fim de tarde
      R(g, 160, 6, 30, 24, Px.K); R(g, 161, 7, 28, 22, '#f6c27a'); R(g, 161, 7, 28, 8, '#ef8f6a'); R(g, 175, 7, 1, 22, Px.K);
    }
    FUNDOS.set(tipo, c);
    return c;
  }
  function relogio(g, cx, cy) { Bio.disco(g, cx, cy, 7, Px.K); Bio.disco(g, cx, cy, 6, Px.c(8)); R(g, cx, cy - 4, 1, 4, Px.K); R(g, cx, cy, 3, 1, Px.K); }

  // os móveis (desenhados a cada quadro, na ordem da profundidade)
  function moveis(sala, tipo) {
    const hosp = tipo === 'hospital', L = [];
    // MACA (com o paciente)
    L.push({ base: 98, draw: (g, ox, oy, t) => {
      const x = ox + 22, y = oy + 66;
      R(g, x + 4, y + 30, 2, 4, Px.K); R(g, x + 78, y + 30, 2, 4, Px.K); // pés
      Px.movel(g, x, y, 84, 22, 10, ['#5b6a86', '#9ca6b8', '#dbe1ea', '#ffffff']);
      R(g, x + 3, y + 2, 78, 18, '#4ea2e3'); R(g, x + 3, y + 2, 78, 2, '#aee3f7'); // colchão
      R(g, x + 5, y + 5, 14, 12, Px.c(8)); R(g, x + 5, y + 15, 14, 2, '#c3ccd6'); // travesseiro
      paciente(g, sala, x + 40, y + 11, 1, t);
      // lençol nas pernas
      if (!sala.sentou) { R(g, x + 46, y + 3, 30, 16, '#eef4f6'); R(g, x + 46, y + 3, 30, 1, Px.c(8)); R(g, x + 46, y + 18, 30, 1, '#c3ccd6'); machucado(g, sala, x + 40, y + 11, 1, t, true); }
    } });
    if (hosp) {
      // MONITOR cardíaco no pedestal
      L.push({ base: 64, draw: (g, ox, oy, t) => {
        const x = ox + 6, y = oy + 30;
        R(g, x + 8, y + 18, 2, 16, Px.K); R(g, x + 3, y + 33, 12, 2, Px.K);
        R(g, x - 1, y - 1, 20, 18, Px.K); R(g, x, y, 18, 16, '#3b4250'); R(g, x + 2, y + 2, 14, 10, '#0f2a1e');
        ecg(g, x + 2, y + 2, 14, 10, t, sala.saude.v);
        R(g, x + 2, y + 13, 3, 2, Math.floor(t * 2) % 2 ? Px.c('c') : '#1f5a2f'); R(g, x + 12, y + 13, 4, 2, Px.c('e'));
      } });
      // suporte de soro
      if (!sala.lugar.lab) L.push({ base: 92, draw: (g, ox, oy) => { const x = ox + 112, y = oy + 50; R(g, x, y, 1, 42, Px.c(6)); R(g, x - 4, y, 9, 1, Px.c(6)); R(g, x - 4, y + 1, 4, 7, Px.K); R(g, x - 3, y + 2, 2, 5, '#aee3f7'); R(g, x - 4, y + 41, 9, 2, Px.K); } });
    } else {
      // vaso de planta e a cadeira
      L.push({ base: 64, draw: (g, ox, oy, t) => { const x = ox + 8, y = oy + 42; R(g, x + 2, y + 14, 10, 8, Px.K); R(g, x + 3, y + 15, 8, 6, '#c66b3a'); Bio.disco(g, x + 7, y + 8, 7, Px.K); Bio.disco(g, x + 7, y + 8, 6, '#3fae5a'); R(g, x + 4 + Math.round(Math.sin(t) * 1), y + 4, 2, 2, '#9fdc78'); } });
    }
    // BANCADA
    L.push({ base: 66, draw: (g, ox, oy, t) => {
      const x = ox + 132, y = oy + 30;
      Px.movel(g, x, y, 70, 14, 20, hosp ? ['#596278', '#9ca6b8', '#eef4f6', '#ffffff'] : ['#6b4426', '#8a5a34', '#c99a62', '#e3bb88'], { gavetas: 2 });
      if (sala.lugar.bancada === 'lupa') {
        // a lupa de bancada (luminária com lente)
        R(g, x + 30, y - 16, 2, 22, Px.K); R(g, x + 24, y + 4, 14, 3, Px.K);
        Bio.disco(g, x + 31, y - 18, 8, Px.K); Bio.disco(g, x + 31, y - 18, 7, '#aee3f7'); R(g, x + 27, y - 22, 3, 2, Px.c(8));
      } else {
        // o analisador pequeno e a estante de tubos
        R(g, x + 16, y - 14, 30, 18, Px.K); R(g, x + 17, y - 13, 28, 16, '#c7ccd6'); R(g, x + 26, y - 11, 16, 9, '#173a2e');
        if (Math.floor(t * 2) % 2) R(g, x + 28, y - 7, 12, 1, Px.c('c'));
        R(g, x + 19, y - 10, 3, 3, Px.c('c'));
        R(g, x + 52, y - 4, 14, 8, Px.K); for (let i = 0; i < 3; i++) { R(g, x + 54 + i * 4, y - 10, 3, 10, Px.K); R(g, x + 55 + i * 4, y - 6, 1, 5, Px.c('w')); }
      }
    } });
    if (sala.lugar.lab) {
      // LABORATÓRIO DO ANTÍDOTO: a placa "LAB", a centrífuga, a estante de tubos e o frasco de anticorpos
      L.push({ base: 66, draw: (g, ox, oy, t) => {
        const x = ox + 98, y = oy + 34;
        R(g, x + 4, oy + 6, 24, 11, Px.K); R(g, x + 5, oy + 7, 22, 9, '#7b4bc4'); Bio.escreve(g, 'LAB', x + 16, oy + 8, '#ffffff', { alinha: 'c' });
        Px.movel(g, x, y, 32, 12, 18, ['#3f4a66', '#7d89a6', '#dbe1ea', '#ffffff']);
        // a centrífuga (gira quando o laboratório está em uso)
        Bio.disco(g, x + 9, y - 4, 6, Px.K); Bio.disco(g, x + 9, y - 4, 5, '#c7ccd6');
        const a = t * (sala.labAtivo ? 14 : 1.5); R(g, Math.round(x + 9 + Math.cos(a) * 3) - 1, Math.round(y - 4 + Math.sin(a) * 2) - 1, 2, 2, Px.c('r'));
        // o frasco de anticorpos (Y) com a luz
        R(g, x + 19, y - 12, 8, 13, Px.K); R(g, x + 20, y - 8, 6, 8, '#7fd4e8'); R(g, x + 21, y - 11, 4, 3, '#eef4f6');
        R(g, x + 22, y - 6, 1, 3, Px.c(8)); R(g, x + 21, y - 7, 1, 1, Px.c(8)); R(g, x + 23, y - 7, 1, 1, Px.c(8));
        if (Math.floor(t * 2) % 2) R(g, x + 28, y - 2, 2, 2, Px.c('c'));
      } });
    }
    if (hosp) {
      // ARMÁRIO dos soros (portas de vidro)
      L.push({ base: 66, draw: (g, ox, oy) => {
        const x = ox + 236, y = oy + 4;
        Px.movel(g, x, y, 54, 8, 52, ['#596278', '#c3ccd6', '#eef4f6', '#ffffff']);
        R(g, x + 3, y + 11, 23, 30, Px.K); R(g, x + 28, y + 11, 23, 30, Px.K);
        R(g, x + 4, y + 12, 21, 28, '#d7eef6'); R(g, x + 29, y + 12, 21, 28, '#d7eef6');
        R(g, x + 4, y + 25, 46, 1, Px.c(6));
        const cores = ['#e0a33a', '#3fae5a', '#d8433b', '#3d7fd6', '#8a5a3a', '#f0832a'];
        cores.forEach((c, i) => { const vx = x + 7 + (i % 3) * 6 + (i % 3 > 1 ? 0 : 0) + (i >= 3 ? 25 : 0), vy = y + 15 + (i >= 3 ? 0 : 0); R(g, vx, vy, 4, 8, Px.K); R(g, vx + 1, vy + 3, 2, 4, c); R(g, vx + 1, vy + 1, 2, 1, Px.c(7)); });
        R(g, x + 6, y + 30, 18, 8, Px.c(7)); R(g, x + 31, y + 30, 18, 8, Px.c(7));
        R(g, x + 24, y + 26, 1, 3, Px.c(5)); R(g, x + 29, y + 26, 1, 3, Px.c(5));
        R(g, x + 24, y + 44, 6, 6, Px.c('e')); R(g, x + 26, y + 45, 2, 4, Px.c(8)); R(g, x + 25, y + 46, 4, 2, Px.c(8));
      } });
    }
    return L;
  }
  // a linha do coração no monitor (rápida e vermelha quando a saúde está baixa)
  function ecg(g, x, y, w, h, t, v) {
    const bpm = 70 + (1 - v) * 70, fase = (t * bpm) / 60, cor = v < 0.35 ? Px.c('r') : Px.c('c');
    for (let i = 0; i < w; i++) {
      const f = (fase - (w - i) * 0.06) % 1, f2 = f < 0 ? f + 1 : f;
      let yy = h / 2;
      if (f2 > 0.1 && f2 < 0.14) yy = h / 2 - 4; else if (f2 >= 0.14 && f2 < 0.18) yy = h / 2 + 3; else if (f2 > 0.3 && f2 < 0.38) yy = h / 2 - 1;
      R(g, x + i, y + Math.round(yy), 1, 1, cor);
    }
  }
  // o paciente deitado (ou sentado agradecendo, no fim)
  function paciente(g, sala, cx, cy, e, t) {
    const L = sala.lookPaciente;
    if (sala.sentou) { Px.boneco(g, L, cx - 10 * e, cy + 8 * e, { estado: 'acena', t, esc: e, sombra: false }); return; }
    Px.deitado(g, L, cx, cy, { esc: e, t });
  }
  // o machucado de cada cenário, desenhado em cima do paciente deitado (cabeça à esquerda)
  function machucado(g, sala, cx, cy, e, t, lencol) {
    const m = sala.machucado, pisca = 0.6 + 0.4 * Math.sin(t * 5);
    if (m === 'tornozelo') {
      // as duas marquinhas da picada no tornozelo (e o inchaço)
      const x = Math.round(cx + 11 * e), y = Math.round(cy - 3 * e);
      if (lencol) { R(g, x + 2 * e, y - e, 6 * e, 5 * e, '#efbf94'); R(g, x + 2 * e, y - e, 6 * e, e, Px.K); }
      g.globalAlpha = pisca; R(g, x + 3 * e, y, 2 * e, e, '#e8746a'); g.globalAlpha = 1;
      R(g, x + 4 * e, y + e, e, e, Px.c('w')); R(g, x + 6 * e, y + e, e, e, Px.c('w'));
    } else if (m === 'braco') {
      const x = Math.round(cx + 1 * e), y = Math.round(cy + 6 * e);
      g.globalAlpha = pisca; R(g, x - e, y - e, 4 * e, 3 * e, '#f08a7a'); g.globalAlpha = 1; R(g, x, y, e, e, Px.c('w'));
    } else if (m === 'roxo') {
      const x = Math.round(cx + 1 * e), y = Math.round(cy + 6 * e);
      R(g, x - e, y - e, 4 * e, 3 * e, '#7b4bc4'); R(g, x, y, 2 * e, e, '#a37be0');
    }
  }
  S.paciente = paciente; S.machucado = machucado;

  /* ================================================================ A TELA DA SALA */
  // cen.sala: { tipo, estacoes: [...], rotuloSaude } · fim(): quando estabiliza
  S.tela = function (cen, fim) {
    const def = cen.sala, tipo = def.tipo || 'hospital', ests = def.estacoes;
    const sala = {
      etapa: 0, sentou: false, lugar: {}, machucado: def.machucado || (cen.id === 'cobra' ? 'tornozelo' : cen.id === 'roxo' ? 'roxo' : 'braco'),
      lookPaciente: Object.assign({}, Px.LOOKS.paciente, def.paciente || {}),
      saude: { v: def.saude0 == null ? 0.45 : def.saude0, alvo: 0 },
    };
    ests.forEach((e) => { sala.lugar[e.onde] = e.objeto || e.onde; });
    const eu = new Andador(Px.LOOKS.jogador, 300, 128), enf = new Andador(Px.LOOKS.enfermeira, 150, 110);
    eu.dir = 'left'; enf.dir = 'down';
    const ui = J.ligaUI({ missao: { etapas: ests.map((e) => ({ icone: e.icone })), icone: ests[0].icone, texto: ests[0].ir } });
    ui.saude = sala.saude; ui.rotuloSaude = def.rotuloSaude || 'Paciente'; ui.lookPaciente = sala.lookPaciente;
    const lista = moveis(sala, tipo);
    let t = 0, fimT = -1, abrindo = false, cam = [0, 0];
    const atual = () => ests[sala.etapa];

    function vista() {
      const top = J.topo(), W = Bio.W, H = Bio.H, vh = H - top;
      const cx = W >= WW ? -Math.round((W - WW) / 2) : Bio.clamp(Math.round(eu.x - W / 2), 0, WW - W);
      const cy = vh >= WH ? -Math.round((vh - WH) / 2) : Bio.clamp(Math.round(eu.y - vh / 2), 0, WH - vh);
      return { ox: -cx, oy: top - cy, top };
    }
    function enfVaiPara(e) { const l = LUGAR[e.onde]; enf.vai(l.enf[0], l.enf[1]); }
    // chegou na estação: abre o "de perto"
    function abre(e) {
      if (abrindo) return;
      abrindo = true; Bio.semDica();
      const volta = () => {
        abrindo = false; sala.etapa++;
        sala.saude.v = Math.min(1, sala.saude.v + 0.2);
        ui.missao.etapa(sala.etapa);
        if (sala.etapa >= ests.length) { estabiliza(); }
        else { ui.missao.set(atual().icone, atual().ir); enfVaiPara(atual()); ui.guia.fala(atual().falaIr || 'Muito bem! Agora: ' + atual().nome.toLowerCase() + '.', 'comemora'); }
        Bio.ir(tela);
      };
      ui.missao.set(e.icone, e.missao);
      const mec = S.estacoes[e.tipo];
      const prox = mec ? mec(cen, e, volta, sala) : null;
      if (prox) { if (e.fala) ui.guia.fala(e.fala, 'fala'); Bio.ir(prox); } else volta();
    }
    function estabiliza() {
      fimT = 0; sala.sentou = true; sala.saude.parada = true; ui.missao.set('coracao', def.estabiliza || 'Paciente estável!');
      ui.guia.fala(def.agradece ? 'Conseguimos! Ele está estável.' : 'Conseguimos!', 'comemora');
    }
    const tela = {
      titulo: def.titulo || cen.titulo, pontos: true, guiaNaCena: true,
      get semAjuda() { return fimT >= 0 || abrindo; },
      entrar() {
        if (t === 0) { enfVaiPara(atual()); ui.guia.fala(def.boasVindas || 'Rápido! Vá até a ' + atual().nome.toLowerCase() + '.', 'preocupada', 3.5); }
      },
      ajuda() {
        if (fimT >= 0) return;
        const e = atual(), l = LUGAR[e.onde], v = vista();
        Bio.dica(v.ox + l.seta[0], v.oy + l.seta[1] + 22);
        ui.guia.fala(e.dica || e.ir, 'fala');
      },
      update(dt) {
        // a missão da sala é sempre o 'ir' da próxima estação (uma tela que fechou pode ter deixado o texto dela)
        if (fimT < 0 && !abrindo && sala.etapa < ests.length && Bio.telaAtual() === tela && ui.missao.texto !== atual().ir) ui.missao.set(atual().icone, atual().ir);
        t += dt; eu.update(dt); enf.update(dt);
        // a saúde piora devagar (nunca chega a zero) e melhora no fim
        const s = sala.saude;
        if (fimT >= 0) {
          s.v = Math.min(1, s.v + dt * 0.6); fimT += dt;
          if (fimT > 0.6 && fimT - dt <= 0.6) { Bio.estoura(Bio.W / 2, Bio.H / 2, [Px.c('d'), Px.c('c'), Px.c(8), Px.c('u')], 40, { v: 120 }); Bio.som('fase'); Bio.banner(def.estabiliza || 'PACIENTE ESTÁVEL!', C.verde, 2); }
          if (fimT > 3.4 && fimT < 50) { fimT = 50; fim(); }
        }
        // o coração do monitor apita quando a saúde está baixa
        if (tipo === 'hospital' && s.v < 0.3 && fimT < 0) { const b = (t * (70 + (1 - s.v) * 70)) / 60; if (Math.floor(b) !== Math.floor(b - dt * (70 + (1 - s.v) * 70) / 60)) Bio.som('bip'); }
      },
      draw(g) {
        const v = vista(), W = Bio.W, H = Bio.H;
        // fora do mundo: continua a parede e o chão
        const bg = fundo(tipo);
        R(g, 0, v.top, W, H - v.top, tipo === 'hospital' ? '#d8e0e7' : '#bf8f58');
        R(g, 0, v.top, W, Math.max(0, v.oy + PISO - v.top), tipo === 'hospital' ? '#cfe6e2' : '#f3e3c8');
        g.drawImage(bg, v.ox, v.oy);
        // a seta e o brilho da próxima estação
        const e = fimT < 0 ? atual() : null;
        if (e) { const l = LUGAR[e.onde]; Px.brilho(g, v.ox + l.r[0], v.oy + l.r[1], l.r[2], l.r[3], t, Px.c('d')); }
        // móveis + pessoas, pela profundidade
        const coisas = lista.map((m) => ({ base: m.base, draw: () => m.draw(g, v.ox, v.oy, t) }));
        coisas.push({ base: eu.y, draw: () => eu.draw(g, v.ox, v.oy, fimT >= 0 ? 'comemora' : 'parado') });
        coisas.push({ base: enf.y, draw: () => enf.draw(g, v.ox, v.oy, fimT >= 0 ? 'comemora' : ui.guia.falando() ? 'fala' : 'parado') });
        coisas.sort((a, b) => a.base - b.base).forEach((c) => c.draw());
        if (e) {
          const l = LUGAR[e.onde], sx = v.ox + l.seta[0];
          Px.seta(g, sx, v.oy + l.seta[1], t, J.ui.ocioso > 4);
          // fora da tela: uma seta na borda mostrando o lado
          if (sx < 4 || sx > W - 4) { const dir = sx < 4 ? -1 : 1, bx = dir < 0 ? 6 : W - 7, by = v.oy + 90, p = Math.round(Math.sin(t * 6) * 2) * dir; for (let i = 0; i < 6; i++) R(g, bx + p - dir * i, by - 5 + i, 1, 11 - 2 * i, Px.K); for (let i = 1; i < 5; i++) R(g, bx + p - dir * i, by - 4 + i, 1, 9 - 2 * i, Px.c('d')); }
        }
        // os balões: a enfermeira e (no fim) o paciente
        ui.guia.draw(g, [v.ox + enf.x, v.oy + enf.y - 32]);
        if (fimT > 0.8) Px.balao(g, def.agradece || 'Obrigado!', v.ox + 52, v.oy + 50, { maxW: 110, k: Math.min(1, (fimT - 0.8) / 0.2) });
        ui.missao.draw(g);
      },
      toque(tipo2, x, y) {
        if (tipo2 !== 'down' || fimT >= 0 || abrindo) return;
        const v = vista(), wx = x - v.ox, wy = y - v.oy;
        if (y < v.top) return;
        // tocou na enfermeira: ela repete a missão
        if (Math.abs(wx - enf.x) < 9 && wy > enf.y - 30 && wy < enf.y + 2) { ui.guia.fala(atual().dica || atual().ir, 'fala'); return; }
        // tocou numa estação?
        for (const k in LUGAR) {
          const l = LUGAR[k];
          if (!Bio.dentro(wx, wy, l.r)) continue;
          const e = ests.find((s) => s.onde === k);
          if (!e) continue;
          const i = ests.indexOf(e);
          eu.vai(l.p[0], l.p[1], () => {
            eu.dir = l.olha;
            if (i === sala.etapa) abre(e);
            else if (i < sala.etapa) ui.guia.fala('Já cuidamos disso!', 'feliz');
            else ui.guia.fala('Primeiro: ' + atual().nome.toLowerCase() + '!', 'fala');
          });
          return;
        }
        // o chão: anda até lá
        eu.vai(wx, wy);
        Bio.estoura(x, y, [Px.c(8)], 4, { forma: 'poeira', v: 20 });
      },
      _teste: { eu, enf, sala, abre: () => abre(atual()), lugar: (k) => { const v = vista(), l = LUGAR[k]; return [v.ox + l.r[0] + l.r[2] / 2, v.oy + l.r[1] + l.r[3] / 2]; } },
    };
    return tela;
  };

  /* ================================================================ AS ESTAÇÕES ("de perto") */
  S.estacoes = {};
  // FASE PRONTA: usa as fases de emergencia.js
  S.estacoes.fase = function (cen, e, fim) {
    const E = Bio.Emergencia, mec = E.fases[e.fase.tipo];
    return mec ? mec(cen, e.fase, fim) : null;
  };

  // MACA: arrastar cada coisa — o que ajuda vai para o paciente, MITO vai para a lixeira
  S.estacoes.maca = function (cen, e, fim, sala) {
    const ui = J.ui, itens = Bio.embaralha(e.itens.map((x) => Object.assign({}, x)));
    let t = 0, feitos = 0, fimT = -1, chomp = 0, naoT = 0;
    const aplicados = [];
    function L() {
      const W = Bio.W, H = Bio.H, top = J.topo(), emPe = Bio.emPe();
      const e3 = W >= 300 && H >= 190 ? 3 : 2;
      const lix = Px.tam('lixeira', e3);
      const cw = Math.floor((emPe ? W - 20 : W * 0.5 - 18) / 2), ch = 42;
      if (emPe) {
        const mr = [10, top + 34, W - 20 - lix[0] - 8, 90];
        return { e3: 2, pac: [mr[0] + mr[2] / 2, mr[1] + mr[3] / 2], mrect: mr, lix: [W - lix[0] - 8, top + 40, lix[0], lix[1]], cel: (i) => [8 + (i % 2) * (cw + 4), H - 2 * (ch + 4) - 6 + Math.floor(i / 2) * (ch + 4), cw, ch] };
      }
      const mx = 8, my = top + 6, mw = Math.round(W * 0.5) - 14, mh = H - my - 8, rx = mx + mw + 10;
      return { e3, pac: [mx + mw / 2, my + mh / 2], mrect: [mx, my, mw, mh], lix: [W - lix[0] - 14, my + 2, lix[0], lix[1]], cel: (i) => [rx + (i % 2) * (cw + 4), H - 2 * (ch + 4) - 4 + Math.floor(i / 2) * (ch + 4), cw, ch] };
    }
    const arr = itens.map((it, i) => new Bio.Arrastavel({ x: 0, y: 0, w: 60, h: 44, it, i,
      desenha: (g, x, y, tt, a) => { if (a.ativo) chip(g, x, y, a.w, a.h, it, tt, a.pegando); },
      soltar: (a, cx, cy) => {
        const l = L(), noPac = Bio.dentro(cx, cy, l.mrect), noLixo = Bio.dentro(cx, cy, [l.lix[0] - 8, l.lix[1] - 8, l.lix[2] + 16, l.lix[3] + 16]);
        if (!noPac && !noLixo) return false;
        if (noPac && it.certo) { a.ativo = false; aplicados.push(it); feitos++; J.acerto(cx, cy); if (it.feedback && !/^Certo/.test(it.feedback)) Bio.flutua(it.feedback, cx, cy + 12, Px.c('c')); sala.saude.v = Math.min(1, sala.saude.v + 0.05); ui.guia.fala(it.fala || 'Isso ajuda!', 'feliz', 1.6); checa(); return true; }
        if (noLixo && !it.certo) { a.ativo = false; feitos++; chomp = 0.5; J.acerto(l.lix[0] + l.lix[2] / 2, l.lix[1]); Bio.flutua('Mito no lixo!', l.lix[0] + l.lix[2] / 2, l.lix[1] + l.lix[3] + 6, Px.c('d')); Bio.estoura(l.lix[0] + l.lix[2] / 2, l.lix[1] + 4, [Px.c(6), Px.c(7)], 8, { forma: 'poeira' }); checa(); return true; }
        if (noPac && !it.certo) { naoT = 1.1; a.devolve(true); J.erro(cx, cy - 10, 'NÃO!', { grande: true, mito: true }); Bio.flash(Px.c('w'), 0.12); ui.guia.fala(it.erro || 'Isso é MITO! Vai para o lixo.', 'preocupada'); return true; }
        a.devolve(true); J.erro(cx, cy - 10, 'Esse ajuda!'); ui.guia.fala('Esse ajuda o paciente! Ponha na maca.', 'preocupada'); return true;
      } }));
    function checa() { if (feitos >= itens.length) { fimT = 0; ui.guia.fala(e.falaFim || 'Muito bem! Paciente cuidado.', 'comemora'); } }
    // (o molde reordena a lista ao pegar: a posição de cada ficha vem do seu próprio a.i)
    function posiciona() { const l = L(); arr.forEach((a) => { const r = l.cel(a.i); a.w = r[2]; a.h = r[3]; a.casa = [r[0], r[1]]; if (!a.pegando && !a.voltando) { a.x = r[0]; a.y = r[1]; } }); }
    const tela = {
      titulo: cen.titulo + ' · ' + e.nome, pontos: true, arrastaveis: arr,
      entrar() { t = 0; posiciona(); const l = L(), a = arr[0]; Bio.dicaArrasta(() => a.x + a.w / 2, () => a.y + a.h / 2, () => (a.it.certo ? l.pac[0] : l.lix[0] + l.lix[2] / 2), () => (a.it.certo ? l.pac[1] : l.lix[1] + l.lix[3] / 2), 'maca-arrasta'); },
      redimensiona() { posiciona(); },
      ajuda() {
        const a = arr.find((x) => x.ativo); if (!a) return;
        const l = L();
        Bio.dicaArrasta(() => a.x + a.w / 2, () => a.y + a.h / 2, () => (a.it.certo ? l.pac[0] : l.lix[0] + l.lix[2] / 2), () => (a.it.certo ? l.pac[1] : l.lix[1] + l.lix[3] / 2));
        ui.guia.fala(a.it.certo ? 'Esse ajuda! Arraste até o paciente.' : 'Esse é mito! Jogue na lixeira.', 'fala');
      },
      update(dt) {
        t += dt; chomp = Math.max(0, chomp - dt); naoT = Math.max(0, naoT - dt); posiciona();
        if (fimT >= 0) { fimT += dt; if (fimT > 1.2 && fimT < 10) { fimT = 10; if (e.tecnico) Bio.cartao(e.tecnico, fim); else fim(); } }
      },
      draw(g) {
        const l = L(), W = Bio.W, H = Bio.H, top = J.topo();
        Px.dither(g, 0, top, W, H - top, '#d8e0e7', '#d2dae2');
        // a maca de perto
        const [mx, my, mw, mh] = l.mrect;
        R(g, mx - 1, my - 1, mw + 2, mh + 2, Px.K); R(g, mx, my, mw, mh, '#4ea2e3'); R(g, mx, my, mw, 3, '#aee3f7');
        R(g, mx + 6, my + mh / 2 - 14, 22, 28, Px.c(8));
        const e3 = l.e3;
        Px.deitado(g, sala.lookPaciente, l.pac[0], l.pac[1], { esc: e3, t });
        machucado(g, sala, l.pac[0], l.pac[1], e3, t, false);
        // o que já foi aplicado (ícones em volta do paciente)
        aplicados.forEach((it, i) => { const x = mx + 8 + i * 18, y = my + mh - 18; R(g, x - 1, y - 1, 16, 16, Px.K); R(g, x, y, 14, 14, Px.c(8)); if (Bio.Arte.temIcone(it.icone)) Bio.Arte.icone(g, it.icone, x + 1, y + 1, 1); });
        // a cara do paciente: aflito → aliviado
        if (naoT > 0) { const k = Math.floor(naoT * 10) % 2; Bio.escreve(g, 'NÃO!', l.pac[0], my + 6, k ? Px.c('w') : Px.c(8), { alinha: 'c', esc: 3, contorno: Px.K }); }
        // a lixeira dos mitos
        const [lx, ly] = l.lix;
        Px.draw(g, 'lixeira', lx + l.lix[2] / 2, ly + l.lix[3], { esc: e3, quadro: chomp > 0 ? 1 : 0 });
        Bio.escreve(g, 'MITOS', lx + l.lix[2] / 2, ly + l.lix[3] + 2, Px.c('w'), { alinha: 'c', contorno: Px.K });
        // a bandeja
        const c0 = l.cel(0); R(g, c0[0] - 2, c0[1] - 5, W - c0[0] - 4, 1, '#9ca6b8');
        Bio.escreve(g, 'ARRASTE:', c0[0], c0[1] - 14, C.tinta);
        J.ui.missao.draw(g);
      },
    };
    return tela;
  };
  // a fichinha de uma coisa (ícone + nome)
  function chip(g, x, y, w, h, it, t, pega) {
    Bio.caixa(g, x, y, w, h, pega ? Px.c('f') : C.cremeC);
    if (Bio.Arte.temIcone(it.icone)) Bio.Arte.icone(g, it.icone, x + 4, y + Math.round(h / 2) - 12, 2);
    const ls = Bio.quebra(it.nome, w - 34, 1).slice(0, 4), y0 = y + Math.round(h / 2 - ls.length * 4.5) + 1;
    ls.forEach((s, i) => Bio.escreve(g, s, x + 31, y0 + i * 9, C.tinta));
  }

  // ARMÁRIO: os frascos com desenhos nos rótulos — tocar no certo
  S.estacoes.frascos = function (cen, e, fim) {
    const ui = J.ui, fr = Bio.embaralha(e.frascos.map((x) => Object.assign({ treme: 0, certoT: -1 }, x)));
    let t = 0, fimT = -1;
    function L() {
      const W = Bio.W, H = Bio.H, top = J.topo(), n = fr.length, emPe = Bio.emPe();
      const e3 = H - top > 150 ? 3 : 2, fw = 16 * e3, fh = 26 * e3;
      const passo = Math.min(fw + 80, Math.floor((W - 20) / n)), x0 = Math.round((W - passo * n) / 2 + passo / 2 - fw / 2);
      const y = emPe ? top + 90 : top + Math.max(16, Math.round((H - top - fh - 56) / 2));
      return { e3, fw, fh, y, pos: (i) => [x0 + i * passo, y] };
    }
    const tela = {
      titulo: cen.titulo + ' · ' + e.nome, pontos: true,
      entrar() { t = 0; const l = L(), i = 0; Bio.dica(() => L().pos(i)[0] + l.fw / 2, () => L().pos(i)[1] + l.fh / 2, 'frascos'); },
      ajuda() { ui.guia.fala(e.dica || 'Leia o desenho do rótulo!', 'fala'); const l = L(), i = fr.findIndex((x) => x.certo); Bio.dica(l.pos(i)[0] + l.fw / 2, l.pos(i)[1] + l.fh + 20); },
      update(dt) {
        t += dt; fr.forEach((f) => { f.treme = Math.max(0, f.treme - dt); if (f.certoT >= 0) f.certoT += dt; });
        if (fimT >= 0) { fimT += dt; if (fimT > 1.4 && fimT < 10) { fimT = 10; if (e.tecnico) Bio.cartao(e.tecnico, fim); else fim(); } }
      },
      draw(g) {
        const l = L(), W = Bio.W, H = Bio.H, top = J.topo();
        // o armário aberto: fundo de madeira clara e a prateleira
        Px.dither(g, 0, top, W, H - top, '#e7eef3', '#dfe7ee');
        R(g, 8, top + 4, W - 16, H - top - 8, Px.K); R(g, 9, top + 5, W - 18, H - top - 10, '#f4f8fa');
        R(g, 9, l.y + l.fh + 2, W - 18, 3, '#9ca6b8'); R(g, 9, l.y + l.fh + 5, W - 18, 1, Px.K);
        fr.forEach((f, i) => {
          const [x, y] = l.pos(i), dx = f.treme > 0 ? Math.round(Math.sin(f.treme * 50) * 3) : 0, sobe = f.certoT >= 0 ? -Math.round(Math.min(8, f.certoT * 30)) : Math.round(Math.sin(t * 2 + i) * 1);
          if (f.certoT >= 0) Px.brilho(g, x - 4, y - 4 + sobe, l.fw + 8, l.fh + 8, t, Px.c('c'));
          g.save(); g.translate(x + dx, y + sobe); g.scale(l.e3, l.e3); EA().frasco(g, 0, 0, f.cor, t); g.restore();
          // o rótulo com o desenho (embaixo do frasco)
          const rw = Math.max(l.fw + 36, Bio.larg(f.nome, 1) + 8), rx = Math.round(x + l.fw / 2 - rw / 2), ry = y + l.fh + 9, rh = 40;
          Bio.caixa(g, rx, ry, rw, rh, C.cremeC);
          if (f.figura) Px.draw(g, f.figura, rx + rw / 2, ry + 15, { esc: rw > 80 ? 2 : 1, t });
          else if (f.icone && Bio.Arte.temIcone(f.icone)) Bio.Arte.icone(g, f.icone, rx + rw / 2 - 12, ry + 3, 2);
          Bio.escreve(g, f.nome, rx + rw / 2, ry + rh - 10, C.tinta, { alinha: 'c' });
        });
        J.ui.missao.draw(g);
      },
      toque(tipo, x, y) {
        if (tipo !== 'down' || fimT >= 0) return;
        const l = L();
        fr.forEach((f, i) => {
          const [fx, fy] = l.pos(i);
          if (!Bio.dentro(x, y, [fx - 18, fy - 4, l.fw + 36, l.fh + 54])) return;
          if (f.certo) { f.certoT = 0; fimT = 0; J.acerto(fx + l.fw / 2, fy); ui.guia.fala(e.falaFim || 'Isso! O remédio certo.', 'comemora'); }
          else { f.treme = 0.5; J.erro(fx + l.fw / 2, fy - 6, f.erro || 'Esse não!', { grande: Bio.W >= 260 }); ui.guia.fala(e.dica || 'Olhe o desenho do rótulo!', 'preocupada'); }
        });
      },
    };
    return tela;
  };

  /* ================================================================ A SAÚDE (no canto, durante a partida) */
  J.desenhaSaude = function (g, t) {
    const s = J.ui.saude; if (!s) return;
    const w = Bio.W >= 300 ? 70 : 52, x = Bio.W - w - 6, y = J.topo() + 3;
    R(g, x - 13, y - 1, w + 15, 11, Px.K); R(g, x - 12, y, w + 13, 9, '#2c3550');
    const baixa = s.v < 0.3 && Math.floor(t * 4) % 2;
    Px.draw(g, 'coracao', x - 6, y + 1, { quadro: Math.floor(t * (1 + (1 - s.v) * 2)) % 2, sombra: false });
    R(g, x, y + 2, w - 2, 5, '#141826');
    R(g, x, y + 2, Math.round((w - 2) * s.v), 5, baixa ? Px.c(8) : s.v < 0.35 ? Px.c('r') : s.v < 0.7 ? Px.c('d') : Px.c('c'));
    R(g, x, y + 2, Math.round((w - 2) * s.v), 1, 'rgba(255,255,255,0.4)');
  };
})();
