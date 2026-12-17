/* Trivento Experience — VETERINÁRIA · as outras ETAPAS do dentista do cavalo (somadas a DL.Vet.EtapasCavalo; o contrato está em
   etapas-cavalo.js). Um gesto diferente em cada uma:

     lavagem    mirar e segurar: o jato solta o capim... e o que mais estiver lá
     exame      procurar no escuro: lanterna na testa e espelho (os problemas só aparecem no espelho)
     restos     agarrar e puxar devagar
     lobo       balançar de um lado para o outro, na força certa
     gancho     puxadinhas curtas para baixo, parando na hora certa
     polimento  fazer círculos até o dente dizer "plim"
     cenoura    tirar o abre-boca, dar a cenoura e tocar no ritmo da mastigação

   Os números estão em dados-cavalo.js (CFG_CAVALO). Posições: sempre as do lado esquerdo; m.espelha vira para o direito. */
(function () {
  'use strict';
  const DL = window.DL, Vet = DL.Vet, CFG = Vet.CFG_CAVALO, Bio = DL.Bio, R = Bio.R, Boca = Vet.Boca, Tinta = Vet.Tinta, Cav = Vet.Cav, Mao = Vet.Etapas.Mao, clamp = Bio.clamp;
  const E = Vet.EtapasCavalo, F = Tinta.F, SEIS = [0, 1, 2, 3, 4, 5], ESC = '#141018', ACO_L = '#2c3b46';
  const longe = (a, x, y) => Math.hypot(x - a[0], y - a[1]);
  const reta = (a, b) => Array.from({ length: 14 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / 13, a[1] + ((b[1] - a[1]) * i) / 13]);

  /* ================================================================ os desenhos soltos, guardados por tamanho */
  const guardados = new Map();
  // caixa: [largura, altura, x do ponto que segura, y dele]; d: espelhado
  function sprite(ch, Z, caixa, d, faz, linha) {
    ch += '|' + Z.toFixed(3) + (d ? 'D' : ''); let s = guardados.get(ch);
    if (!s) {
      const [w, h, ax, ay] = caixa, x = d ? w - ax : ax, T = new Tinta(Math.ceil(w * Z) + 2, Math.ceil(h * Z) + 2);
      T.em(x * Z + 1, ay * Z + 1, 0, d ? -Z : Z, Z, () => faz(T)); T.contorno(linha || ESC);
      s = { c: T.canvas(), ax: x * Z + 1, ay: ay * Z + 1 }; guardados.set(ch, s);
      if (guardados.size > 90) guardados.delete(guardados.keys().next().value);
    }
    return s;
  }
  const poe = (g, s, x, y) => g.drawImage(s.c, Math.round(x - s.ax), Math.round(y - s.ay));

  const PALHA = ['#6f7d2e', '#a89a3c', '#d9c35c', '#f0e08c'];
  function capim(Z, n, comp) { // um tufo: fios cruzados
    return sprite('capim' + n + '|' + comp, Z, [44, 30, 22, 15], false, (T) => {
      for (let i = 0; i < 9; i++) { const a = ((i * 47 + n * 61) % 100) / 100 * Math.PI, c = comp * (0.65 + ((i * 31 + n * 17) % 10) / 22), x = ((i * 13 + n * 5) % 9) - 4, y = ((i * 7 + n * 3) % 5) - 2; T.traco([[x - Math.cos(a) * c, y - Math.sin(a) * c * 0.55], [x + 1, y - 1], [x + Math.cos(a) * c, y + Math.sin(a) * c * 0.55]], 1.7, PALHA[(i + n) % 4]); }
    }, '#4a4a1a');
  }
  function preso(Z, sai, baixo) { // o capim entalado entre dois dentes: estica para fora conforme sai
    const k = Math.round(sai / 4) * 4, s = baixo ? -1 : 1;
    return sprite('preso' + k + s, Z, [30, 96, 15, 48], false, (T) => {
      // fios de capim seco, cada um para um lado, e uma espiguinha
      for (let i = 0; i < 8; i++) { const u = i - 3.5, v = ((i * 5) % 8) - 3.5; T.traco([[u * 0.5, -10 * s], [v * 0.7, (1 + k * 0.5) * s], [u * 1.1, (6 + k) * s], [v * (2.3 - k * 0.02), (10 + ((i * 3) % 7) + k) * s]], 1.5, PALHA[(i + 1) % 4]); }
      for (let i = 0; i < 4; i++) T.el(3 + (i % 2) * 2.4 - 1.2, (3 + i * 2.4 + k) * s, 1.8, 1.4, i % 2 ? PALHA[3] : PALHA[1]);
    }, '#4a4a1a');
  }
  // a cenoura: a ponta fica em (0, 0) e as folhas para trás. come: quanto já foi (0..1); gira: em oitavos de volta
  function cenoura(Z, d, come, gira) {
    const k = Math.round((come || 0) * 8) / 8, q = ((Math.round(gira || 0) % 8) + 8) % 8;
    return sprite('cenoura' + k + '|' + q, Z, [210, 210, 105, 105], d, (T) => T.em(0, 0, (q * Math.PI) / 4, 1, 1, () => T.em(gira == null ? 0 : 38, 0, 0, 1, 1, () => {
      const c = 74 * k; // (a mordida encurta pela ponta, e o que sobra encosta na boca)
      for (const [x, y] of [[-96, -13], [-101, -2], [-95, 10], [-88, -19], [-87, 16]]) T.forma(F.fio([[-72 + c, 0], [(x - 72) / 2 + c - 3, y * 0.7], [x + c, y]], 2.6, 3.4), [-106 + c, -26, -66 + c, 24], ['#2f7a35', '#4fa64a', '#7fd06a', '#b4ec94'], { R: 4, linha: '#1f4d22' });
      const corpo = F.tubo(-68, 0, -3, 0, 12.5, 3.4);
      T.forma(k ? (x, y) => Math.max(corpo(x - c, y), x - Math.abs((y % 6) - 3) * 0.6) : corpo, [-84 + c, -15, 3, 15], ['#b8500f', '#ee7a1e', '#ff9c3a', '#ffc676'], { R: 10, linha: '#6e2c08', id: 1 });
      for (const [x, y, w] of [[-60, -5, 7], [-50, 5, 8], [-39, -4, 6], [-28, 4, 6], [-16, -2, 4]]) T.traco([[x + c, y], [x + w + c, y]], 1.6, '#b8500f', { so: 1 });
    })));
  }

  /* ---------------- as ferramentas: a ponta em (0, 0); o cabo sai para a frente da boca e para baixo */
  const INCL = -0.46;
  const seringao = (Z, d, aperta) => sprite('seringa' + aperta, Z, [200, 130, 190, 14], d, (T) => T.em(0, 0, INCL, 1, 1, () => {
    const X = Cav.caixa, e = aperta ? 12 : 0;
    T.forma(F.tubo(-30, 0, -2, 0, 3.6, 2.2), [-34, -5, 2, 5], Cav.ACO, { R: 3, linha: ACO_L });
    T.forma(X(-170 + e, -3, 50, 6, 1), [-172 + e, -5, -116 + e, 5], Cav.ACO, { R: 3, linha: ACO_L });
    T.forma(X(-182 + e, -15, 9, 30, 4), [-184 + e, -17, -170 + e, 17], ['#8f2430', '#d8433b', '#f27a66', '#ffc0ae'], { R: 6, linha: '#5c131c' });
    T.forma(X(-126, -15, 98, 30, 5), [-128, -17, -26, 17], ['#9cc4cf', '#cfeaf0', '#eafafc', '#ffffff'], { R: 9, linha: '#4d7482', id: 1 });
    T.forma(X(-112 + e * 3, -12, 80 - e * 3, 24, 3), [-114 + e * 3, -14, -30, 14], ['#2d93a8', '#4fc0cc', '#86e2e0', '#c8fbf2'], { R: 8, so: 1 });
    for (let i = 0; i < 7; i++) T.traco([[-104 + i * 11, 13], [-104 + i * 11, i % 2 ? 7 : 4]], 1.5, '#2c5866', { so: 1 });
    T.traco([[-120, -9], [-36, -9]], 2.4, '#ffffff', { so: 1 });
  }));
  const pinca = (Z, d, fecha) => sprite('pinca' + fecha, Z, [190, 110, 182, 12], d, (T) => T.em(0, 0, INCL, 1, 1, () => {
    const a = fecha ? 1.6 : 7; for (const s of [-1, 1]) T.forma(F.fio([[0, s * a * 0.6], [-16, s * a], [-70, s * (a + 5)], [-176, s * 2.4]], 1.9, 3.6), [-182, -18, 4, 18], Cav.ACO, { R: 3, linha: ACO_L });
    for (const s of [-1, 1]) T.traco([[-60, s * (a + 4)], [-92, s * (a + 2.6)]], 2, '#4d6b78');
  }));
  const extrator = (Z, d, q) => sprite('extrator' + q, Z, [170, 150, 136, 18], d, (T) => T.em(0, 0, -0.95 + q * 0.07, 1, 1, () => {
    for (const s of [-1, 1]) {
      T.forma(F.fio([[-26, 0], [-44, s * 8], [-92, s * 11], [-128, s * 7]], 3.8, 4.6), [-136, -20, -20, 20], ['#8f2430', '#d8433b', '#f27a66', '#ffc0ae'], { R: 5, linha: '#5c131c' });
      T.forma(F.fio([[2, s * 4.2], [-10, s * 6.6], [-26, 0]], 2.4, 3.6), [-32, -12, 6, 12], Cav.ACO, { R: 3, linha: ACO_L });
    }
    T.el(-26, 0, 5, 5, Cav.ACO, { R: 4, linha: ACO_L }); T.el(-26, 0, 1.8, 1.8, ACO_L);
  }));
  const fina = (Z, d) => sprite('fina', Z, [190, 60, 170, 16], d, (T) => T.em(0, 0, -0.12, 1, 1, () => {
    const X = Cav.caixa; T.forma(F.tubo(-18, 0, -110, 0, 2.6), [-112, -4, -16, 4], Cav.ACO, { R: 3, linha: ACO_L });
    T.forma(X(-158, -7, 52, 14, 6), [-160, -9, -104, 9], ['#1f5c3a', '#3a9a5c', '#6fce86', '#b8f0bc'], { R: 7, linha: '#123a24' });
    T.forma(X(-22, -6, 36, 12, 2), [-24, -8, 16, 8], ['#6b7c88', '#93a7b3', '#b9cad3', '#e8f2f5'], { R: 5, linha: ACO_L, id: 1 }); for (let i = 0; i < 9; i++) T.traco([[-20 + i * 4, -5], [-17 + i * 4, 5]], 1, i % 2 ? '#e8f2f5' : '#4d6b78', { so: 1 });
  }));
  const escova = (Z, d, q) => sprite('escova' + q, Z, [210, 110, 190, 18], d, (T) => {
    T.em(0, 0, -0.3, 1, 1, () => { const X = Cav.caixa; T.forma(F.tubo(-8, 0, -112, 0, 3.2), [-114, -5, -6, 5], Cav.ACO, { R: 3, linha: ACO_L }); T.forma(X(-176, -9, 68, 18, 7), [-178, -11, -106, 11], ['#24477f', '#3d7fc0', '#78b6ec', '#c8e6ff'], { R: 8, linha: '#16294d' }); T.el(-120, -3, 3, 2.4, '#ffd84a'); });
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + q * 0.22, r = 14 + (i % 2) * 1.6; T.forma(F.tubo(Math.cos(a) * 6, Math.sin(a) * 6, Math.cos(a) * r, Math.sin(a) * r, 2.6, 2), [-18, -18, 18, 18], i % 2 ? '#ffffff' : '#bfe4f5'); }
    T.el(0, 0, 7, 7, ['#24477f', '#3d7fc0', '#78b6ec', '#c8e6ff'], { R: 6, linha: '#16294d' });
  });
  const cabo = (Z, d) => sprite('cabo', Z, [190, 110, 186, 6], d, (T) => T.em(0, 0, -0.5, 1, 1, () => {
    const X = Cav.caixa; T.forma(F.tubo(-18, 0, -104, 0, 2.8), [-108, -5, -14, 5], Cav.ACO, { R: 3, linha: ACO_L });
    T.forma(X(-172, -7, 72, 14, 6), [-174, -9, -98, 9], ['#24477f', '#3d7fc0', '#78b6ec', '#c8e6ff'], { R: 7, linha: '#16294d', id: 1 }); for (let i = 0; i < 4; i++) T.traco([[-120 - i * 9, -5], [-120 - i * 9, 5]], 2, '#24477f', { so: 1 });
  }));
  const lobo = (Z, d, q, oito) => sprite('lobo' + q + '|' + (oito || 0), Z, [44, 44, 22, 22], d, (T) => T.em(0, 0, q * 0.12 + ((oito || 0) * Math.PI) / 4, 1, 1, () => {
    if (oito != null) T.forma(F.tubo(0, -5, 0, -13, 3, 1.2), [-5, -16, 5, 0], ['#b89a68', '#d9c08c', '#eadbb4', '#fff6dc'], { R: 3, linha: '#7d5f34' });
    T.forma(F.fio([[0, -5], [0, 2], [0.6, 8]], 4.4, 2.2), [-7, -12, 7, 12], ['#c4a366', '#e6d29c', '#f7ecc6', '#fffdf0'], { R: 4, linha: '#7d5f34', luz: 0.1 });
  }));

  /* ================================================================ o que aparece na boca em qualquer etapa: sujeira, capim preso e o brilho */
  const ponto = (W, e) => (e.r === 'i' ? Boca.gira(e.x, e.y, W.ab) : [e.x, e.y]);
  // px(x, y): das unidades da boca para a tela, já na câmera daquela vista
  E.pintaMundo = function (g, vista, px, Z, W, t) {
    if (vista === 'F' || W.ab < 0.5) return;
    const lado = (x) => (vista === 'D' ? Boca.LARG - x : x);
    for (const s of W.presos) if (s.l === vista && !s.fora) { const [x, y] = ponto(W, s), [a, b] = px(lado(x + (s.dx || 0)), y); poe(g, preso(Z, s.sai || 0, s.r === 'i'), a, b); }
    for (const s of W.sujos) if (s.l === vista && s.v > 0) { const [x, y] = ponto(W, s), [a, b] = px(lado(x), y), tr = s.mexe > 0 ? (Math.floor(t * 30) % 2 ? 1 : -1) : 0; poe(g, capim(Z, s.n, 10 + Math.round(s.v * 3) * 2), a + tr, b); }
    // os dentes polidos: um reflexo que corre de um por um
    for (const r of 'si') for (const i of SEIS) {
      const d = W.dentes[vista + r + i]; if (!(d.brilho >= 1)) continue;
      const [a, b] = Boca.MOL(i), f = (t * 0.7 + i * 0.13 + (r === 'i' ? 0.4 : 0)) % 1, cx = (a + b) / 2, y0 = r === 's' ? 66 : 105;
      for (let k = 0; k < 14; k += 2) { const p = r === 's' ? [cx + 6 - k * 0.5, y0 + k * 1.4] : Boca.gira(cx + 6 - k * 0.5, y0 + k * 1.4, W.ab), [x, y] = px(lado(p[0]), p[1]); R(g, x, y, 2, 2, '#ffffff'); }
      if (f < 0.2) { const p = r === 's' ? [cx - 7, 70] : Boca.gira(cx - 7, 108, W.ab); estrelinha(g, ...px(lado(p[0]), p[1]), f < 0.1 ? 4 : 2); }
    }
  };
  function estrelinha(g, x, y, n, cor) { R(g, x - n, y, n * 2 + 1, 1, cor || '#ffffff'); R(g, x, y - n, 1, n * 2 + 1, cor || '#ffffff'); if (n > 2) R(g, x - 1, y - 1, 3, 3, cor || '#ffffff'); }

  /* ================================================================ peças das etapas */
  // em que parte mole a ferramenta encostou? (com a boca aberta, olhando de lado)
  function mole(m, x, y) {
    if (m.vista() === 'F') return null;
    const ex = m.espelha(x), j = Boca.desgira(ex, y, m.mundo.ab)[1];
    if (ex > 92 && ex < 345 && j > 70 && j < 89 && y > 103) return 'língua';
    if ((ex > 92 && ex < 345 && y > 44 && y < 61) || (ex > 92 && ex < 340 && j > 131 && j < 150) || (ex > 92 && ex < 138 && ((y > 56 && y < 76) || (j > 102 && j < 124)))) return 'gengiva';
    return null;
  }
  // a troca de lado: em qual botão tocar, e a frase que pede isso
  const nomeLado = (m, l) => Vet.DADOS_CAVALO.VISTAS[l][m.tam().w >= 300 ? 0 : 1];
  function guia(m, falta, acabou) { // falta(l): quantos faltam daquele lado
    const alvo = () => { const l = m.vista(); return acabou() || (l !== 'F' && falta(l)) ? null : falta(l === 'F' ? 'E' : l === 'E' ? 'D' : 'E') ? (l === 'F' ? 'E' : l === 'E' ? 'D' : 'E') : falta('E') ? 'E' : falta('D') ? 'D' : null; };
    return { alvo, faz: () => { const a = alvo(); return a ? 'Agora toque em "' + nomeLado(m, a) + '".' : null; } };
  }
  // a barra de quanto já foi, no alto da cena
  function barra(g, m, k, partes) { const l = 96, X = Math.round(m.tam().w / 2 - l / 2); R(g, X - 1, 4, l + 2, 8, ESC); R(g, X, 5, l, 6, '#f3ead2'); R(g, X, 5, Math.round(l * clamp(k, 0, 1)), 6, '#7ed07a'); for (let i = 1; i < partes; i++) R(g, X + Math.round((l * i) / partes), 5, 1, 6, ESC); }
  // o que voa para fora da boca: gota, capim, dente, cenoura
  class Voo {
    constructor() { this.l = []; }
    gota(x, y, vx, vy, v, cor, z) { if (this.l.length < 110) this.l.push({ x, y, vx, vy, v, cor, z: z || 2 }); }
    coisa(x, y, vx, vy, v, pinta) { this.l.push({ x, y, vx, vy, v, pinta, t: 0 }); }
    update(dt) { for (const p of this.l) { p.v -= dt; p.t += dt; p.vy += 230 * dt; p.x += p.vx * dt; p.y += p.vy * dt; } this.l = this.l.filter((p) => p.v > 0); }
    draw(g, m) { for (const p of this.l) { const [x, y] = m.px(p.x, p.y); if (p.pinta) p.pinta(g, x, y, p.t); else R(g, x, y, p.z, p.z, p.cor); } }
  }
  // o que todas têm: a mão, o relógio, os avisos sem repetir demais e a conta dos erros
  function base(m, C) {
    const o = {
      mao: new Mao(), t: 0, sobre: null, ligada: false, erro: 0, avisoT: 0, somT: 0, parado: 0, fim: -1, voo: new Voo(),
      avisa(s, cor, som) { if (o.avisoT > 0 || !o.sobre) return; o.avisoT = 1.2; if (som) m.som(som); m.fala(s, o.sobre[0], o.sobre[1] - 16, cor || '#ff9a78'); },
      som(n, cada, a) { if (o.somT <= 0) { o.somT = cada; m.som(n, a); } },
      // guarda a mão; no celular, a ferramenta fica um pouco acima do dedo
      pega(tipo, x, y, sobe) {
        const novo = [x, y - (m.dedo() ? (sobe == null ? 16 : sobe) : 0)];
        if (tipo === 'down' || !o.sobre) { o.mao.solta(...novo); } else if (tipo === 'move') o.mao.vai(...novo);
        o.sobre = novo; if (tipo === 'down') { o.ligada = true; m.som('pega'); } else if (tipo !== 'move') o.ligada = false;
      },
      // a mão pesada: pressa e desvio viram tensão (e nota mais baixa)
      sente(dt, desvio, folga) { const v = o.mao.vel; m.reacao.sente({ vel: v, boa: C.boa, desvio: desvio || 0, folga: folga || 1 }, dt); if (v > C.boa * 1.5) { o.erro += dt * 0.5; o.avisa('Devagar!', '#ffe27a'); } },
      jeito(n) { m.reacao.jeito = n; m.reacao.contato = 0.15; },
      tique(dt) { o.t += dt; o.avisoT -= dt; o.somT -= dt; o.parado += dt; o.voo.update(dt); if (o.ligada || o.sobre) o.mao.update(dt); },
      // fim: espera um instante e entrega a nota. devolve true enquanto estiver acabando
      acabando(dt, espera) { if (o.fim < 0) return false; const a = o.fim; o.fim += dt; if (a < espera && o.fim >= espera) m.conclui({ precisao: clamp(1 - o.erro / (C.perdoa || 5), 0, 1) }); return true; },
      livre: () => o.ligada && !!o.sobre && m.vistaAgora() && m.reacao.nivel < 3,
    };
    return o;
  }

  /* ================================================================ 2 · LAVAGEM: mira e segura */
  E.lavagem = function (m) {
    const C = CFG.LAVAGEM, W = m.mundo, o = base(m, C); let bomba = null, espuma = [], jorra = false;
    const falta = (l) => W.sujos.filter((s) => s.l === l && s.v > 0).length, total = W.sujos.length, G = guia(m, falta, () => !!bomba || o.fim >= 0);
    const FUNDO = () => Boca.gira(312, 84, W.ab), bico = (x, y) => [x + (m.vista() === 'D' ? 44 : -44), y + 24];
    function solta(s, x, y) {
      m.som('poc'); m.faisca(x, y, '#d9c35c', 8);
      for (let i = 0; i < 3; i++) { const q = i, n = s.n + i; o.voo.coisa(x, y, (Math.random() - 0.5) * 190, -90 - Math.random() * 90, 1.2, (g, a, b, t) => poe(g, capim(m.Z, (n + Math.floor(t * 12)) % 6, 10 + q), a, b)); }
      const n = total - falta('E') - falta('D');
      if (n === 3) m.fala('Quanto capim!', x, y - 14); else if (n === 8) m.fala('Tem um pasto aqui!', x, y - 14);
      if (!falta('E') && !falta('D')) { bomba = { v: 1, t: 0 }; m.som('espana'); }
    }
    return {
      ferramenta: 'seringa', mao: o.mao,
      get chama() { return G.alvo(); },
      get faz() { return bomba ? (o.fim < 0 ? 'Tem mais alguma coisa no fundo... Mire nela!' : 'Uma cenoura inteira?!') : G.faz(); },
      dica() { if (o.fim >= 0 || o.ligada || m.reacao.nivel || G.alvo()) return null; const s = bomba ? null : W.sujos.find((q) => q.l === m.vista() && q.v > 0); if (!bomba && total - falta('E') - falta('D') > 2) return null; const p = bomba ? FUNDO() : ponto(W, s), q = [m.espelha(p[0]), p[1]]; return [q, q, reta(q, q)]; },
      toque(tipo, x, y) { o.pega(tipo, x, y); }, larga() { o.ligada = false; }, ponta: () => (o.fim >= 0 ? null : o.sobre),
      update(dt) {
        o.tique(dt); jorra = false;
        for (const b of espuma) b.v -= dt; espuma = espuma.filter((b) => b.v > 0); for (const s of W.sujos) s.mexe = 0;
        if (bomba) bomba.t += dt;
        if (o.acabando(dt, 1.5) || !o.livre()) return;
        const [x, y] = o.sobre, ex = m.espelha(x); jorra = true; o.som('agua', 0.07);
        for (let i = 0; i < 2; i++) o.voo.gota(x, y, (Math.random() - 0.5) * 150, -30 - Math.random() * 70, 0.3 + Math.random() * 0.3, Math.random() < 0.5 ? '#c8fbf2' : '#4fc0cc');
        if (espuma.length < 40 && Math.random() < dt * 34) espuma.push({ x: x + (Math.random() - 0.5) * 26, y: y + (Math.random() - 0.5) * 18, v: 0.9 + Math.random() * 0.8, r: 1 + Math.floor(Math.random() * 3), l: m.vista() });
        o.sente(dt);
        if (m.vista() === 'F') { if (y < 42) { m.reacao.sobe(C.nariz * dt); o.erro += dt; o.avisa('No nariz, não!', null, 'mole'); } return; }
        if (longe([43, 36], ex, y) < 24) { m.reacao.sobe(C.nariz * dt); o.erro += dt; o.avisa('No nariz, não!', null, 'mole'); return; }
        if (y < 40) { m.reacao.sobe(C.cara * dt); o.erro += dt * 0.5; o.avisa('Banho é outro dia!'); return; }
        o.jeito('molhado');
        if (bomba) { if (longe(FUNDO(), ex, y) < C.alcance + 12) { bomba.v -= dt / C.cenoura; o.parado = 0; if (bomba.v <= 0) { o.fim = 0; o.ligada = false; m.som('plop'); m.som('mola'); m.tremer(0.25); m.fala('Uma cenoura inteira?!', 200, 60, '#ffd84a'); const s = m.vista() === 'D' ? 1 : -1; o.voo.coisa(m.espelha(FUNDO()[0]), FUNDO()[1], s * 118, -250, 2.2, (g, a, b, t) => poe(g, cenoura(m.Z * (1 + Math.min(4, Math.floor(t * 4)) * 0.25), false, 0, Math.floor(t * 14)), a, b)); } } return; }
        let perto = null, dm = C.alcance; for (const s of W.sujos) if (s.l === m.vista() && s.v > 0) { const p = ponto(W, s), q = longe(p, ex, y); if (q < dm) { dm = q; perto = s; } }
        if (perto) { o.parado = 0; perto.mexe = 1; perto.v -= dt / C.limpa; if (perto.v <= 0) solta(perto, ...((p) => [m.espelha(p[0]), p[1]])(ponto(W, perto))); }
        else if (ex > 346) { m.reacao.sobe(C.garganta * dt); o.avisa('Glub! Na garganta, não!', null, 'dreno'); o.erro += dt * 0.5; }
      },
      draw(g) {
        if (bomba && bomba.v > 0 && m.vista() !== 'F') { const p = FUNDO(), k = clamp(bomba.t * 3, 0, 1), tr = jorra ? (Math.floor(o.t * 34) % 2) * 2 : 0, [x, y] = m.px(m.espelha(p[0] - 26 * k - 20 * (1 - bomba.v)), p[1] - 4); poe(g, cenoura(m.Z, m.vista() !== 'D', 0), x + tr, y); }
        for (const b of espuma) if (b.l === m.vista()) { const [x, y] = m.px(b.x, b.y), r = b.v < 0.3 ? 1 : b.r; Bio.disco(g, x, y, r + 1, '#8fd6de'); Bio.disco(g, x, y, r, '#ffffff'); }
        o.voo.draw(g, m); if (o.fim < 0) barra(g, m, (total - falta('E') - falta('D')) / total, 2);
      },
      naMao(g, x, y, Z) {
        const d = m.vista() === 'D', [bx, by] = bico(0, 0), X = x + bx * Z, Y = y + by * Z;
        if (jorra) for (let i = 0; i < 13; i++) { const k = (i / 13 + o.t * 6) % 1, a = X + (x - X) * k, b = Y + (y - Y) * k - Math.sin(k * Math.PI) * 9 * Z, q = Math.max(2, Math.round((4 - k * 1.5) * Z)); R(g, Math.round(a - q / 2), Math.round(b - q / 2), q, q, i % 3 ? '#86e2e0' : '#ffffff'); }
        else { R(g, x - 5, y, 4, 1, '#ffffff'); R(g, x + 2, y, 4, 1, '#ffffff'); R(g, x, y - 5, 1, 4, '#ffffff'); R(g, x, y + 2, 1, 4, '#ffffff'); }
        poe(g, seringao(Z, d, jorra ? 1 : 0), X, Y);
      },
    };
  };

  /* ================================================================ 3 · EXAME: no escuro, com a lanterna na testa e o espelho */
  let noite = null;
  function escuro(w, h, r) { // um lençol escuro com o furo da lanterna no meio
    const ch = [w, h, r].join(); if (noite && noite.ch === ch) return noite.c;
    const c = Bio.mk(w * 2, h * 2), g = c.getContext('2d');
    for (let y = 0; y < h * 2; y++) { const d = Math.abs(y - h); for (const [q, a] of [[r, 0.3], [r * 1.18, 0.28], [r * 1.36, 0.42]]) { const m = d < q ? Math.round(Math.sqrt(q * q - d * d)) : 0; g.globalAlpha = a; if (m) { R(g, 0, y, w - m, 1, '#0a1020'); R(g, w + m, y, w - m, 1, '#0a1020'); } else R(g, 0, y, w * 2, 1, '#0a1020'); } }
    noite = { ch, c }; return c;
  }
  E.exame = function (m) {
    const C = CFG.EXAME, W = m.mundo, o = base(m, C), pr = (l) => { const s = W.presos.find((q) => q.l === l); return () => ponto(W, s); };
    const LISTA = [{ l: 'E', n: 'Gancho!', p: () => [149, 105] }, { l: 'E', n: 'Dente de lobo!', p: () => [145, 75] }, { l: 'E', n: 'Comida presa!', p: pr('E') }, { l: 'D', n: 'Comida presa!', p: pr('D') }, { l: 'D', n: 'Pontas afiadas!', p: () => Boca.gira(322, 84, W.ab) }];
    const falta = (l) => LISTA.filter((q) => q.l === l && !q.ok).length, G = guia(m, falta, () => o.fim >= 0); let alvo = null, foco = 0;
    return {
      ferramenta: 'espelho', mao: o.mao,
      get chama() { return G.alvo(); }, get faz() { return G.faz(); },
      dica() { if (o.fim >= 0 || o.sobre || G.alvo() || m.reacao.nivel) return null; const a = [m.espelha(290), 150], b = [m.espelha(155), 95]; return [a, b, reta(a, b)]; },
      toque(tipo, x, y) { o.pega(tipo, x, y, 24); }, larga() { o.ligada = false; foco = 0; }, ponta: () => (o.fim >= 0 ? null : o.sobre),
      update(dt) {
        o.tique(dt); if (o.acabando(dt, 0.7) || !o.sobre || !m.vistaAgora() || m.reacao.nivel === 3) return;
        const [x, y] = o.sobre, ex = m.espelha(x); if (m.vista() === 'F') { foco = 0; return; }
        // só conta com o espelho dentro da boca
        if (ex > 96 && ex < 350 && y > 52 && y < 205) { o.sente(dt); const z = mole(m, x, y); o.jeito(z === 'língua' ? 'cocega' : 'luz'); if (z === 'língua' && o.ligada) { m.reacao.sobe(C.mole * dt); o.erro += dt * 0.4; o.avisa('Espelho gelado na língua!', null, 'mole'); } }
        const perto = LISTA.filter((q) => q.l === m.vista() && !q.ok).map((q) => [longe(q.p(), ex, y), q]).sort((a, b) => a[0] - b[0])[0], a = perto && perto[0] < C.raio ? perto[1] : null;
        if (a !== alvo) { alvo = a; foco = 0; if (a) m.som('pinca'); }
        if (!alvo) return;
        o.parado = 0; foco += dt / C.olha;
        if (foco >= 1) { alvo.ok = true; foco = 0; const p = alvo.p(); m.som('estrela'); m.faisca(m.espelha(p[0]), p[1], '#ffd84a', 14); m.fala(alvo.n, m.espelha(p[0]), p[1] - 24, '#ffd84a'); alvo = null; if (!falta('E') && !falta('D')) o.fim = 0; }
      },
      draw(g) {
        const { w, h } = m.tam(), s = o.sobre || [200, 110], [x, y] = m.px(...s);
        if (o.sobre) copia(g, x, y, Math.round(21 * m.Z) / 1.7);
        if (o.fim < 0) g.drawImage(escuro(w, h, Math.round(66 * m.Z)), clamp(x, 0, w) - w, clamp(y, 0, h) - h);
        for (const q of LISTA) if (q.l === m.vista()) {
          const p = q.p(), [a, b] = m.px(m.espelha(p[0]), p[1]);
          if (q.ok) { const r = Math.round(13 * m.Z); for (let i = 0; i < 24; i++) { const n = (i / 24) * Math.PI * 2; R(g, Math.round(a + Math.cos(n) * r), Math.round(b + Math.sin(n) * r), 2, 2, '#ffd84a'); } }
          else if (o.parado > C.ajuda && Math.floor(o.t * 3) % 2) estrelinha(g, a, b, 3, '#ff9a78'); // (demorou: um brilhinho conta onde é)
        }
        const n = LISTA.filter((q) => q.ok).length, X = Math.round(w / 2 - LISTA.length * 6); if (o.fim < 0) LISTA.forEach((q, i) => { R(g, X + i * 12 - 1, 4, 11, 9, ESC); R(g, X + i * 12, 5, 9, 7, i < n ? '#ffd84a' : '#f3ead2'); });
      },
      naMao(g, x, y, Z) {
        const d = m.vista() === 'D', r = Math.round(21 * Z);
        // o cabo, para a frente e para baixo
        poe(g, cabo(Z, d), x, y);
        Bio.disco(g, x, y, r + 3, ESC); Bio.disco(g, x, y, r + 2, '#9fb3be'); Bio.disco(g, x, y, r, '#cfeaf0');
        // o reflexo: a própria cena, ampliada e ao contrário
        g.save(); g.imageSmoothingEnabled = false; g.beginPath(); for (let j = -r + 1; j < r; j++) { const c = Math.floor(Math.sqrt((r - 1) * (r - 1) - j * j)); g.rect(x - c, y + j, c * 2 + 1, 1); } g.clip();
        if (pedaco) { g.translate(x, y); g.scale(-1, 1); g.drawImage(pedaco, -r, -r, r * 2, r * 2); } g.restore();
        for (let i = 0; i < 5; i++) R(g, Math.round(x - r * 0.55 + i), Math.round(y - r * 0.35 - i * 2), 2, 2, 'rgba(255,255,255,0.75)');
        // os problemas só aparecem no espelho
        for (const a of LISTA) if (a.l === m.vista() && !a.ok) { const p = a.p(), [c, b] = m.tela(m.espelha(p[0]), p[1]), dist = Math.hypot(c - x, b - y); if (dist < r * 0.9) { const u = x - (c - x) * 0.6, v = y + (b - y) * 0.6, z = Math.floor(o.t * 6) % 2 ? 2 : 3; R(g, Math.round(u - z), Math.round(v - 8), z * 2, 10, '#ffffff'); R(g, Math.round(u - z + 1), Math.round(v - 7), z * 2 - 2, 8, '#ff5a4a'); R(g, Math.round(u - z), Math.round(v + 4), z * 2, 5, '#ffffff'); R(g, Math.round(u - z + 1), Math.round(v + 5), z * 2 - 2, 3, '#ff5a4a'); } }
        if (foco > 0) for (let i = 0; i < Math.round(foco * 40); i++) { const n = (i / 40) * Math.PI * 2 - Math.PI / 2; R(g, Math.round(x + Math.cos(n) * (r + 5)) - 1, Math.round(y + Math.sin(n) * (r + 5)) - 1, 3, 3, '#ffd84a'); }
      },
    };
  };
  // um pedacinho da cena (antes de escurecer), copiado para o espelho. x, y, q: em pixels da cena
  let pedaco = null;
  function copia(g, x, y, q) {
    const M = g.getTransform(), n = Math.max(4, Math.round(q * 2 * M.a)); if (!pedaco || pedaco.width !== n) pedaco = Bio.mk(n, n);
    const c = pedaco.getContext('2d'); c.imageSmoothingEnabled = false; c.clearRect(0, 0, n, n); c.drawImage(g.canvas, Math.round((x - q) * M.a + M.e), Math.round((y - q) * M.d + M.f), n, n, 0, 0, n, n);
  }

  /* ================================================================ 4 · COMIDA PRESA: agarra e puxa devagar */
  E.restos = function (m) {
    const C = CFG.RESTOS, W = m.mundo, o = base(m, C), falta = (l) => W.presos.filter((s) => s.l === l && !s.fora).length, G = guia(m, falta, () => o.fim >= 0); let pego = null, y0 = 0, x0 = 0;
    const dir = (s) => (s.r === 'i' ? -1 : 1), fim = (s) => { const p = ponto(W, s); return [m.espelha(p[0] + (s.dx || 0)), p[1] + dir(s) * (12 + (s.sai || 0))]; };
    function escapa() { const s = pego; pego = null; s.volta = true; s.dx = 0; m.reacao.sobe(C.escapou); o.erro += 0.7; m.som('estica'); m.tremer(0.06); m.fala('Escapou! Puxe devagar.', ...fim(s), '#ff9a78'); }
    return {
      ferramenta: 'pinca', mao: o.mao,
      get chama() { return G.alvo(); }, get faz() { return G.faz(); },
      dica() { if (o.fim >= 0 || pego || G.alvo() || m.reacao.nivel || W.presos.filter((s) => s.fora).length > 1) return null; const s = W.presos.find((q) => q.l === m.vista() && !q.fora); if (!s) return null; const a = fim(s), b = [a[0], a[1] + dir(s) * 44]; return [a, b, reta(a, b)]; },
      toque(tipo, x, y) {
        o.pega(tipo, x, y, 0); // (aqui a ponta fica no dedo: é preciso agarrar o capim)
        if (tipo === 'down') { const s = W.presos.filter((q) => q.l === m.vista() && !q.fora).map((q) => [longe(fim(q), ...o.sobre), q]).sort((a, b) => a[0] - b[0])[0]; if (s && s[0] < C.pega) { pego = s[1]; pego.volta = false; y0 = o.sobre[1] - dir(pego) * (pego.sai || 0); x0 = o.sobre[0]; m.som('pinca'); } else { const z = mole(m, ...o.sobre); if (z) { m.reacao.sobe(C.belisca); o.erro += 0.5; o.avisa(z === 'língua' ? 'Beliscou a língua!' : 'Beliscou a gengiva!', null, 'mole'); } } }
        else if (tipo !== 'move' && pego) { pego.volta = true; pego.dx = 0; pego = null; }
      },
      larga() { o.ligada = false; if (pego) { pego.volta = true; pego.dx = 0; pego = null; } },
      ponta: () => (o.fim >= 0 ? null : pego ? fim(pego) : o.sobre),
      update(dt) {
        o.tique(dt); for (const s of W.presos) if (s.volta) { s.sai = Math.max(0, s.sai - 60 * dt); if (!s.sai) s.volta = false; }
        if (o.acabando(dt, 0.7) || !pego || m.reacao.nivel === 3) return;
        const s = pego, quer = Math.max(0, (o.sobre[1] - y0) * dir(s)), lado = o.sobre[0] - x0; s.sai = s.sai || 0; s.dx = clamp(lado, -5, 5) * (m.vista() === 'D' ? -1 : 1);
        const anda = clamp(quer - s.sai, 0, C.ritmo * dt); s.sai += anda; o.jeito('puxa'); o.parado = 0;
        m.reacao.sente({ vel: o.mao.vel, boa: C.boa, desvio: Math.abs(lado), folga: C.corredor }, dt); if (Math.abs(lado) > C.corredor * 1.4) { o.erro += dt * 0.6; o.avisa('Cuidado com a gengiva!'); }
        if (anda > 0) o.som('estica', 0.28);
        if (quer - s.sai > C.folga) { escapa(); return; }
        if (s.sai >= C.sai) {
          const [x, y] = fim(s); s.fora = true; pego = null; m.som('plop'); m.faisca(x, y, '#d9c35c', 12); m.fala(['Saiu!', 'Esse estava aí desde ontem!', 'Que alívio!', 'Tudo limpo!'][W.presos.filter((q) => q.fora).length - 1] || 'Saiu!', x, y - 10, '#b8f0a0');
          for (let i = 0; i < 2; i++) o.voo.coisa(x, y, (i ? 80 : -70), -120, 1, (g, a, b, t) => poe(g, capim(m.Z, Math.floor(t * 12) % 6, 11), a, b));
          if (!falta('E') && !falta('D')) o.fim = 0;
        }
      },
      draw(g) {
        o.voo.draw(g, m); if (o.fim < 0) barra(g, m, W.presos.filter((s) => s.fora).length / W.presos.length, W.presos.length);
        if (pego) { // quanto já saiu: a régua ao lado do fio; fica vermelha se a mão corre na frente
          const p = ponto(W, pego), [x, y] = m.px(m.espelha(p[0] + 22), p[1]), s = dir(pego), L = Math.round(C.sai * m.Z), k = Math.round(pego.sai * m.Z), tenso = Math.max(0, (o.sobre[1] - y0) * s) - pego.sai > C.folga * 0.5; R(g, x - 1, s > 0 ? y - 1 : y - L - 1, 7, L + 2, ESC); R(g, x, s > 0 ? y : y - L, 5, L, '#f3ead2'); R(g, x, s > 0 ? y : y - k, 5, k, tenso ? '#e04a3f' : '#7ed07a');
        } else if (o.fim < 0 && m.vista() !== 'F') for (const q of W.presos) if (q.l === m.vista() && !q.fora) { const f = fim(q), [x, y] = m.px(f[0], f[1] + dir(q) * 13), s = dir(q), j = Math.floor(o.t * 4) % 2; for (let i = 0; i < 4; i++) R(g, x - i, y + s * (i + j), i * 2 + 1, 1, '#ffe27a'); }
      },
      naMao(g, x, y, Z) { poe(g, pinca(Z, m.vista() === 'D', pego || o.ligada ? 1 : 0), x, y); },
    };
  };

  /* ================================================================ 5 · DENTE DE LOBO: balança de um lado para o outro, na força certa */
  E.lobo = function (m) {
    const C = CFG.LOBO, W = m.mundo, o = base(m, C), P = [145, 75]; let preso2 = false, n = 0, lado = 0, off = 0;
    const L = W.dentes.Elobo, solto = () => n / C.vezes, aqui = () => m.vista() === 'E';
    function sai() {
      o.fim = 0; preso2 = false; o.ligada = false; m.som('plop'); m.tremer(0.12); m.faisca(...P, '#ffffff', 20); m.fala('Saiu inteirinho!', P[0] + 20, P[1] - 22, '#b8f0a0');
      o.voo.coisa(P[0], P[1], 62, -190, 1.7, (g, a, b, t) => { const q = lobo(m.Z * (1 + Math.min(3, Math.floor(t * 4)) * 0.4), false, 0, Math.floor(t * 12) % 8); poe(g, q, a, b); if (Math.floor(t * 8) % 2) estrelinha(g, Math.round(a + 8), Math.round(b - 8), 4); });
    }
    return {
      ferramenta: 'extrator', mao: o.mao,
      get chama() { return aqui() || o.fim >= 0 ? null : 'E'; },
      get faz() { return aqui() ? (L.pego && o.fim < 0 ? 'Balance para um lado e para o outro, sem passar do verde!' : null) : 'O dente de lobo está do outro lado: toque em "' + nomeLado(m, 'E') + '".'; },
      dica() { if (o.fim >= 0 || !aqui() || o.ligada || m.reacao.nivel || n > 2) return null; if (!L.pego) { const a = [220, 190]; return [a, P, reta(a, P)]; } const V = []; for (let i = 0; i <= 24; i++) V.push([P[0] + Math.sin((i / 24) * Math.PI * 4) * 22, P[1] + 6]); return [V[0], V[24], V]; },
      toque(tipo, x, y) {
        o.pega(tipo, x, y, 0); if (o.fim >= 0 || !aqui()) return;
        if (!L.pego && o.ligada && longe(P, ...o.sobre) < C.pega) { L.pego = true; L.fora = true; preso2 = true; m.som('clack'); m.tremer(0.05); m.fala('Peguei!', P[0] + 14, P[1] - 18); } // (daqui em diante o dente é desenhado aqui, balançando)
        else if (L.pego && tipo === 'down') preso2 = longe(P, ...o.sobre) < 60;
        if (tipo === 'up' || tipo === 'cancel') preso2 = false;
      },
      larga() { o.ligada = false; preso2 = false; },
      ponta: () => (o.fim >= 0 ? null : L.pego && aqui() ? [P[0] + off * 0.12, P[1] + 5] : o.sobre),
      update(dt) {
        o.tique(dt); if (o.acabando(dt, 1.3)) return;
        const quer = preso2 && o.livre() && aqui() ? clamp(o.sobre[0] - P[0], -C.max, C.max) : 0; off += (quer - off) * Math.min(1, dt * 18);
        if (!preso2 || !L.pego || !aqui()) { if (o.livre() && aqui() && !L.pego) { const z = mole(m, ...o.sobre); if (z === 'língua') { m.reacao.sobe(C.mole * dt); o.avisa('Na língua, não!', null, 'mole'); } } return; }
        const f = Math.abs(off), s = Math.sign(off); o.jeito('balanca'); o.parado = 0; o.sente(dt);
        if (f > C.verde[1]) { m.reacao.sobe(C.forte * ((f - C.verde[1]) / (C.max - C.verde[1])) * dt); o.erro += dt * 0.8; o.avisa('Força demais!', null, 'bzz'); }
        if (f > C.verde[0] && s !== lado) { lado = s; if (f <= C.verde[1] + 6) { n++; m.som('ponto', n - 1); m.faisca(P[0], P[1] - 6, '#ffc9c6', 5); if (n === Math.ceil(C.vezes / 2)) m.fala('Está soltando!', P[0] + 14, P[1] - 18, '#ffe27a'); if (n >= C.vezes) sai(); } }
      },
      draw(g) {
        if (aqui() && L.pego && o.fim < 0) { const q = clamp(Math.round((off / C.verde[1]) * (1.4 + solto() * 2.6)), -5, 5); const [x, y] = m.px(P[0], P[1] + solto() * 4); poe(g, lobo(m.Z, false, -q), x, y); }
        o.voo.draw(g, m); if (o.fim >= 0 || !aqui()) return;
        barra(g, m, solto(), C.vezes);
        // a barra de força: o meio é parado; verde dos dois lados; nas pontas, vermelho
        const w = 120, X = Math.round(m.tam().w / 2 - w / 2), k = w / 2 / C.max, meio = X + w / 2, [a, b] = C.verde; R(g, X - 2, 15, w + 4, 11, ESC); R(g, X, 17, w, 7, '#e04a3f'); R(g, Math.round(meio - b * k), 17, Math.round(b * 2 * k), 7, '#55b552'); R(g, Math.round(meio - a * k), 17, Math.round(a * 2 * k), 7, '#f3ead2');
        const px = Math.round(meio + off * k); R(g, px - 3, 14, 7, 13, ESC); R(g, px - 2, 15, 5, 11, '#ffffff');
      },
      naMao(g, x, y, Z) { poe(g, extrator(Z, m.vista() === 'D', L.pego ? clamp(Math.round(off / 8), -5, 5) : 0), x, y); },
    };
  };

  /* ================================================================ 7 · GANCHO: puxadinhas curtas para baixo; quem corre, passa do ponto */
  E.gancho = function (m) {
    const C = CFG.GANCHO, W = m.mundo, o = base(m, C), D = W.dentes.Es0, aqui = () => m.vista() === 'E', [a0] = Boca.MOL(0), BORDA = 89; let v = D.gancho > 0 ? D.gancho : 1, yA = null, quieto = 0, passou = false;
    const serve = () => v <= C.banda[1] && v >= C.banda[0];
    const acaba = () => { o.fim = 0; o.ligada = false; D.gancho = 0; m.som('plim'); m.faisca(a0 + 8, BORDA + 6, '#ffffff', 18); if (!passou) m.fala('Encaixou no desenho!', a0 + 20, BORDA - 30, '#b8f0a0'); };
    return {
      ferramenta: 'fina', mao: o.mao,
      get chama() { return aqui() || o.fim >= 0 ? null : 'E'; },
      get faz() { return aqui() ? (v < 0.45 && o.fim < 0 ? 'Está quase! Puxadinhas curtas e pare na faixa verde.' : null) : 'O gancho está do outro lado: toque em "' + nomeLado(m, 'E') + '".'; },
      dica() { if (o.fim >= 0 || !aqui() || o.ligada || m.reacao.nivel || v < 0.75) return null; const a = [a0 - 2, 82], b = [a0 - 2, 116]; return [a, b, reta(a, b)]; },
      toque(tipo, x, y) { o.pega(tipo, x, y, 0); if (tipo === 'down') yA = o.sobre[1]; else if (tipo !== 'move') { yA = null; if (o.fim < 0 && serve()) acaba(); } },
      larga() { o.ligada = false; yA = null; }, ponta: () => (o.fim >= 0 ? null : o.sobre),
      update(dt) {
        o.tique(dt); if (o.acabando(dt, 0.8) || !o.livre() || !aqui()) return;
        const [x, y] = o.sobre, em = x > a0 - 26 && x < a0 + 26 && y > 70 && y < 134, z = mole(m, x, y);
        if (!em) { yA = y; if (z) { m.reacao.sobe(C.mole * dt); o.erro += dt * 0.6; o.avisa(z === 'língua' ? 'Na língua, não!' : 'Cuidado com a gengiva!', null, 'mole'); } return; }
        o.jeito('vibra'); o.sente(dt); o.parado = 0;
        const desce = Math.max(0, y - (yA == null ? y : yA)); yA = y; quieto = desce > 0.3 ? 0 : quieto + dt;
        if (desce > 0) { v -= desce / C.curso; D.gancho = Math.max(0, v); o.som('raspa', 0.08, clamp(o.mao.vel / C.boa, 0, 1)); if (Math.random() < 0.6) o.voo.gota(a0 + (Math.random() - 0.3) * 14, BORDA + 8 + v * 12, (Math.random() - 0.5) * 60, -20, 0.5, '#fffdf0'); }
        if (v < C.banda[0]) { passou = true; o.erro += C.passou; m.reacao.sobe(C.susto); m.som('bzz'); m.fala('Passou um pouquinho do ponto!', a0 + 20, BORDA - 30, '#ff9a78'); acaba(); }
        else if (serve() && quieto > 0.22) acaba();
      },
      draw(g) {
        o.voo.draw(g, m); if (!aqui() || o.fim >= 0) return;
        // o molde: o contorno de como o dente tem de ficar
        const cor = Math.floor(o.t * 3) % 2 ? '#7dff9a' : '#ffffff', A = [[a0 - 3, 64], [a0 - 3, 101], [a0 + 33, 101], [a0 + 33, 64]]; for (let i = 0; i < 3; i++) { const [p, q] = [A[i], A[i + 1]], n = Math.round(longe(p, ...q) / 5); for (let j = 0; j <= n; j += 2) { const [x, y] = m.px(p[0] + ((q[0] - p[0]) * j) / n, p[1] + ((q[1] - p[1]) * j) / n); R(g, x, y, 2, 2, cor); } }
        // a régua: o que sobra do gancho, com a faixa verde onde é para parar
        const h = Math.round(Math.min(90, m.tam().h * 0.4)), X = Math.round(m.tam().w - 22), Y = 12, f = (k) => Y + Math.round((1 - (k - C.banda[0] * 1.6) / (1 - C.banda[0] * 1.6)) * h); R(g, X - 2, Y - 2, 13, h + 4, ESC); R(g, X, Y, 9, h, '#f3ead2'); R(g, X, f(C.banda[0]), 9, Y + h - f(C.banda[0]), '#e04a3f'); R(g, X, f(C.banda[1]), 9, f(C.banda[0]) - f(C.banda[1]), '#55b552');
        const q = f(clamp(v, C.banda[0] * 1.6, 1)); R(g, X - 6, q - 2, 18, 5, ESC); R(g, X - 5, q - 1, 16, 3, '#ffd84a');
      },
      naMao(g, x, y, Z) { poe(g, fina(Z, m.vista() === 'D'), x, y); },
    };
  };

  /* ================================================================ 8 · POLIMENTO: círculos em cada dente, até o plim */
  E.polimento = function (m) {
    const C = CFG.POLIMENTO, W = m.mundo, o = base(m, C), N = 24; let ang = null, roda = 0, ant = null, espuma = [];
    for (const l of 'ED') for (const r of 'si') for (const i of SEIS) W.dentes[l + r + i].brilho = W.dentes[l + r + i].brilho || 0;
    const falta = (l) => [...'si'].reduce((s, r) => s + SEIS.filter((i) => W.dentes[l + r + i].brilho < 1).length, 0), G = guia(m, falta, () => o.fim >= 0), feitos = () => N - falta('E') - falta('D');
    const meio = (r, i) => { const [a, b] = Boca.MOL(i); return r === 's' ? [(a + b) / 2, 80] : Boca.gira((a + b) / 2, 112, W.ab); };
    return {
      ferramenta: 'escova', mao: o.mao,
      get chama() { return G.alvo(); }, get faz() { return G.faz() || (feitos() > 5 ? null : 'Faça círculos em cada dente, até fazer plim.'); },
      dica() { if (o.fim >= 0 || o.ligada || G.alvo() || m.reacao.nivel || feitos() > 3) return null; const V = []; for (let i = 0; i <= 30; i++) { const p = meio('s', Math.min(5, 1 + Math.floor(i / 11))), n = (i / 30) * Math.PI * 6; V.push([m.espelha(p[0] + Math.cos(n) * 12), p[1] + Math.sin(n) * 10]); } return [V[0], V[30], V]; },
      toque(tipo, x, y) { o.pega(tipo, x, y); if (tipo === 'down') { ant = o.sobre; ang = null; } }, larga() { o.ligada = false; }, ponta: () => (o.fim >= 0 ? null : o.sobre),
      update(dt) {
        o.tique(dt); for (const b of espuma) { b.v -= dt; b.y -= 6 * dt; } espuma = espuma.filter((b) => b.v > 0); roda = Math.max(0, roda - dt * C.esquece);
        if (o.acabando(dt, 0.9) || !o.livre() || m.vista() === 'F') return;
        const [x, y] = o.sobre, ex = m.espelha(x);
        // quanto a mão está girando: a soma das viradas de direção
        if (ant && longe(ant, x, y) > 3) { const a = Math.atan2(y - ant[1], x - ant[0]); if (ang != null) { let d = Math.abs(a - ang); if (d > Math.PI) d = Math.PI * 2 - d; if (d < 2.2) roda = Math.min(3, roda + d); } ang = a; ant = [x, y]; }
        const z = mole(m, x, y); if (z) { o.jeito('cocega'); m.reacao.sobe(C.mole * dt); o.erro += dt * 0.5; o.avisa(z === 'língua' ? 'Na língua faz cócegas!' : 'Na gengiva faz cócegas!', null, 'mole'); return; }
        const perto = []; for (const r of 'si') for (const i of SEIS) { const p = meio(r, i), q = Math.hypot(p[0] - ex, (p[1] - y) * 0.8); if (q < C.alcance) perto.push([1 - q / C.alcance, r, i, p]); }
        if (!perto.length) { o.som('zum', 0.1, 0); return; }
        o.jeito('cocega'); o.sente(dt); o.som('zum', 0.08, clamp(roda / 2, 0, 1)); o.parado = 0; const giro = clamp(roda / C.volta, 0, 1);
        if (espuma.length < 46 && Math.random() < dt * 40) espuma.push({ x: x + (Math.random() - 0.5) * 30, y: y + (Math.random() - 0.5) * 24, v: 0.6 + Math.random() * 0.7, r: 1 + Math.floor(Math.random() * 2), l: m.vista() });
        for (const [k, r, i, p] of perto) {
          const d = W.dentes[m.vista() + r + i]; if (d.brilho >= 1) continue;
          d.brilho = Math.min(1, d.brilho + dt * C.brilha * (0.22 + 0.78 * giro) * (0.4 + 0.6 * k));
          if (d.brilho >= 1) { m.som('lisinho', feitos()); m.som('plim'); m.faisca(m.espelha(p[0]), p[1], '#ffffff', 10); m.fala('Plim!', m.espelha(p[0]), p[1] - 14, '#ffffff'); if (feitos() === N) { o.fim = 0; o.ligada = false; } }
        }
      },
      draw(g) {
        for (const b of espuma) if (b.l === m.vista()) { const [x, y] = m.px(b.x, b.y), r = b.v < 0.25 ? 1 : b.r; Bio.disco(g, x, y, r + 1, '#9fd0ea'); Bio.disco(g, x, y, r, '#ffffff'); }
        if (o.fim >= 0) return; barra(g, m, feitos() / N, 4);
        // quanto falta em cada dente que já começou
        if (m.vista() !== 'F') for (const r of 'si') for (const i of SEIS) { const b = W.dentes[m.vista() + r + i].brilho; if (b <= 0 || b >= 1) { if (!b && o.parado > 2 && feitos() > 3) { const p = meio(r, i), [x, y] = m.px(m.espelha(p[0]), p[1]); if (Math.floor(o.t * 3) % 2) R(g, x - 2, y - 2, 5, 5, '#ffe27a'); } continue; } const p = meio(r, i), [x, y] = m.px(m.espelha(p[0]), p[1] + (r === 's' ? -16 : 16)); R(g, x - 9, y - 1, 18, 4, ESC); R(g, x - 8, y, Math.round(16 * b), 2, '#86e2ff'); }
      },
      naMao(g, x, y, Z) { poe(g, escova(Z, m.vista() === 'D', o.ligada ? Math.floor(o.t * 24) % 2 : 0), x, y); },
    };
  };

  /* ================================================================ 9 · CENOURA: tira o abre-boca, dá a cenoura e toca no ritmo */
  E.cenoura = function (m) {
    const C = CFG.CENOURA, W = m.mundo, o = base(m, C), N = C.batidas, notas = Array.from({ length: N }, (_, i) => ({ t: C.espera + i * C.batida, ok: 0 }));
    let fase = 0, x0 = null, puxa = 0, relogio = 0, acertos = 0, mordida = 0, pulso = 0, nota = 0; // 0 tira o abre-boca · 1 dá a cenoura · 2 mastiga · 3 sorri
    const frente = () => m.vista() === 'F', boca = () => (frente() ? [200, 66] : [m.espelha(24), 90]), sai = () => (frente() ? null : m.vista() === 'D' ? 1 : -1);
    function tira() { fase = 1; W.ferro = false; W.alvo = 0; o.ligada = false; m.som('clack'); m.tremer(0.1); m.faisca(m.espelha(60), 92, '#d5e2e8', 16); m.fala('Ufa, que alívio!', 200, 60); }
    function come() { fase = 2; relogio = 0; o.ligada = false; m.som('cone'); m.fala('Croc!', ...boca(), '#ffd84a'); }
    function toca() {
      const q = notas.filter((b) => !b.ok).map((b) => [Math.abs(b.t - relogio), b]).sort((a, b) => a[0] - b[0])[0]; if (!q) return;
      if (q[0] < C.janela) { const bom = q[0] < C.janela * 0.45; q[1].ok = 1; acertos += bom ? 1 : 0.8; mordida = Math.max(mordida, (notas.indexOf(q[1]) + 1) / N); pulso = 0.25; m.som('cone'); m.som('ponto', Math.min(8, Math.floor(acertos))); m.fala(bom ? 'Croc!' : 'Nhac!', boca()[0] + (m.vista() === 'D' ? -50 : 50), 60, bom ? '#ffd84a' : '#ffffff'); for (let i = 0; i < 7; i++) o.voo.gota(...boca(), (Math.random() - 0.5) * 130, -50 - Math.random() * 60, 0.5, i % 3 ? '#ff9c3a' : '#ffc676'); }
      else { m.reacao.sobe(C.pressa); o.avisoT = 0; o.sobre = o.sobre || boca(); o.avisa(relogio < q[1].t ? 'Calma, espere a hora!' : 'Atrasou!', '#ffe27a', 'calma'); }
    }
    return {
      ferramenta: 'cenoura', mao: o.mao,
      get faz() { return ['Primeiro, puxe o abre-boca para fora.', 'Agora leve a cenoura até a boca!', 'Toque quando a cenourinha chegar no círculo!', 'Olha esse sorriso!'][fase]; },
      estado: () => ({ fase, relogio, notas }),
      cheia: () => fase === 3, // (a cena inteira vira o retrato dele)
      get afasta() { return fase < 3 ? 85 : 0; }, // (a câmera recua: abre espaço na frente da boca)
      dica() {
        if (o.ligada || m.reacao.nivel || fase > 1) return null; const b = boca();
        if (!fase) { const a = frente() ? [200, 110] : [m.espelha(80), 100], c = frente() ? [200, 180] : [m.espelha(14), 112]; return [a, c, reta(a, c)]; }
        const a = frente() ? [280, 190] : [m.espelha(90), 205]; return [a, b, reta(a, b)];
      },
      toque(tipo, x, y) {
        if (fase === 2) { if (tipo === 'down') toca(); return; }
        if (fase > 2) return;
        o.pega(tipo, x, y, 0);
        if (!fase) { if (tipo === 'down') x0 = o.sobre; else if (tipo === 'move' && o.ligada && x0) { puxa = frente() ? o.sobre[1] - x0[1] : (o.sobre[0] - x0[0]) * sai(); if (puxa > C.tira) tira(); } else if (tipo !== 'move') { x0 = null; puxa = 0; } return; }
        if (o.ligada && W.ab < 0.4 && longe(boca(), ...o.sobre) < C.pega) come();
      },
      larga() { o.ligada = false; x0 = null; }, ponta: () => (fase === 1 ? o.sobre : null),
      update(dt) {
        o.tique(dt); pulso = Math.max(0, pulso - dt);
        if (fase < 2 && o.livre()) m.reacao.sente({ vel: o.mao.vel, boa: C.boa, desvio: 0, folga: 1 }, dt);
        if (fase === 1) W.alvo = o.sobre && longe(boca(), ...o.sobre) < 90 ? 0.25 : 0; // (viu a cenoura, abriu a boca)
        else if (fase === 2) {
          if (m.reacao.nivel === 3) { W.alvo = 0.25; return; } // (o pânico para a música)
          relogio += dt; const f = (((relogio - C.espera) / C.batida) % 1 + 1) % 1; W.alvo = relogio < C.espera * 0.6 ? 0.18 : 0.25 * Math.pow(Math.sin(f * Math.PI), 2); // fecha bem na batida
          for (const b of notas) if (!b.ok && relogio - b.t > C.janela) { b.ok = -1; m.reacao.sobe(C.perdeu); o.avisoT = 0; }
          if (relogio > notas[N - 1].t + 0.7 && !m.reacao.nivel) { nota = clamp(acertos / N, 0, 1); fase = 3; relogio = 0; W.alvo = 0; m.reacao.desliga(); m.som('perfeito'); m.som('foto'); }
        } else if (fase === 3) { const a = relogio; relogio += dt; if (Math.floor(a * 3) !== Math.floor(relogio * 3) && relogio < 2.4) m.som('plim'); if (a < C.sorri && relogio >= C.sorri) m.conclui({ precisao: clamp(nota * 1.05, 0, 1) }); }
      },
      pose(p) {
        if (m.reacao.nivel || m.reacao.sai) return p;
        const os = (f) => { f(p.olhoE, -1); f(p.olhoD, 1); };
        if (fase === 3) { const pisca = relogio > 1.2 && relogio < 1.5; Object.assign(p, { boca: 'sorrisao', aberta: 0, beico: 0, lingua: 0, baba: 0, orE: 1, orD: 1, sobE: 1.2, sobD: 1.2, gota: 0, giro: 0.06 * Math.sin(relogio * 3), dy: -Math.round(3 * Math.abs(Math.sin(relogio * 6))), franja: 0.5 * Math.sin(relogio * 4) }); os((e) => Object.assign(e, { ab: 1.1, pup: 1.1, esc: 1.1, ox: 0, oy: 0 })); if (pisca) p.olhoD.ab = 0; }
        else if (fase === 2) { os((e) => Object.assign(e, { ab: pulso > 0 ? 0.15 : 0.75, pup: 1, oy: 0.2 })); p.orE = p.orD = 0.9; p.dx = Math.round(Math.sin(relogio * 5) * 2); p.baba = 0; p.sobE = p.sobD = 0.6; }
        else if (fase === 1) { const a = o.sobre ? clamp((o.sobre[0] - 200) / 160, -1, 1) : 0; os((e) => Object.assign(e, { ab: 0.95, pup: 1.15, esc: 1.1, ox: a, oy: 0.5 })); p.orE = p.orD = 1; p.venta = Math.floor(o.t * 6) % 2; p.lingua = o.t % 1 > 0.5 ? 1 : 0; p.baba = 0.7; }
        return p;
      },
      draw(g) {
        const { w, h } = m.tam(); o.voo.draw(g, m);
        if (fase === 2) {
          const b = boca(), [x, y] = m.px(...b); if (mordida < 0.99) poe(g, cenoura(m.Z, m.vista() === 'D', mordida), x + (pulso > 0 ? 2 : 0), y + (frente() ? 8 : 2)); // a cenoura some a cada mordida
          // a pista: as cenourinhas correm para o círculo
          const L = Math.min(w - 16, 220), X = Math.round((w - L) / 2), Y = 22, al = X + Math.round(L * 0.24), vel = (L * 0.76) / 1.9; R(g, X - 2, Y - 11, L + 4, 23, ESC); R(g, X, Y - 9, L, 19, '#2c4258'); R(g, X, Y, L, 1, '#46637f');
          const r = pulso > 0 ? 10 : 8; Bio.disco(g, al, Y, r + 1, '#ffffff'); Bio.disco(g, al, Y, r - 1, pulso > 0 ? '#7ed07a' : '#2c4258');
          for (const q of notas) { const nx = Math.round(al + (q.t - relogio) * vel); if (q.ok === 1 || nx < X + 5 || nx > X + L - 5) continue; const c = q.ok ? '#7b8794' : '#ff9c3a'; R(g, nx - 4, Y - 4, 9, 9, ESC); R(g, nx - 3, Y - 3, 7, 7, c); R(g, nx - 2, Y - 2, 2, 2, '#ffe0a8'); if (!q.ok) R(g, nx, Y - 7, 3, 3, '#4fa64a'); }
        }
        if (fase === 3) { // estrelas em volta do sorriso, e o clarão da foto
          for (let i = 0; i < 9; i++) { const f = (relogio * 0.9 + i * 0.23) % 1, a = i * 2.4; if (f < 0.6) estrelinha(g, Math.round(w / 2 + Math.cos(a) * w * 0.34), Math.round(h * 0.45 + Math.sin(a) * h * 0.36), f < 0.3 ? 6 : 3, i % 3 ? '#ffffff' : '#ffe27a'); }
          const b = Math.round(h * 0.6), e = Math.floor(relogio * 5) % 3; estrelinha(g, Math.round(w / 2 + [-18, 4, 20][e] * (h / 176)), b, 5);
          if (relogio < 0.25) { g.globalAlpha = 1 - relogio * 4; R(g, 0, 0, w, h, '#ffffff'); g.globalAlpha = 1; }
        }
      },
      naMao(g, x, y, Z) { poe(g, cenoura(Z, m.vista() === 'D', 0), x, y); },
    };
  };
})();
