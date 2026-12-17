/* Venti Experience — salas da faculdade que abrem em mapas separados.
   Referências: pasta "foto sala".
     Sala 1 (sala de ADS)       paredes cinza, piso de porcelanato bege, 5 fileiras de mesas pretas encostadas na
                                parede da direita, cadeiras pretas dos dois lados, notebooks com o fundo de tela
                                colorido; na parede da esquerda, a projeção e o quadro de acrílico; no fundo, a
                                porta de madeira com visor, a placa de saída, os interruptores e o ar.
     Sala 2 (lab. da saúde)     parede azul-petróleo com os ícones (em cima) e azulejo branco (embaixo); na parede
                                amarela, a bancada com pias e os 2 ares; 4 bancadas altas de granito com banquetas,
                                os modelos de anatomia, os armários cinza e a mesa do professor.
     Sala 4 (laboratório de microscópios) bancadas compridas, microscópios, banquetas e paredes amarelas.
     Sala 5 (laboratório de Medicina Veterinária) bancadas altas, banquetas, modelos de ossos e animais.
     Sala 7 (sala de aula)        mesas redondas brancas, cadeiras cinzas com assento laranja, quatro atividades acadêmicas,
                                  mesa do professor, aparelhos de ar-condicionado e painéis coloridos da faculdade.
   A visão é a das fotos: a parede do fundo da foto é a parede do fundo do mapa.
   Usa as peças de faculdade.js (DL.FacKit); por isso vem depois dele no index.html. */
(function () {
  'use strict';
  const DL = window.DL, T = DL.T, R = DL.R, shade = DL.shade, hash = DL.hash, F = DL.FacKit;
  const { pecas3d, sombra3d, caixa, roda, chao, caixaTela } = F;
  const ALT = 44; // altura das paredes do fundo (a mesma do motor)

  /* ------------------------------------------------------------------ */
  /* Pisos: '1' bege (Sala 1) · '2' cinza (Sala 2) · '3' e '4' nos laboratórios · '5' na Sala 7 · '6' na coordenação · '7' no lab. veterinário */
  /* ------------------------------------------------------------------ */
  // placas de 2 × 2 tiles, manchinhas leves e a junta fina
  const porcelanato = (base, junta) => (g, px, py, x, y) => {
    const pl = hash((x >> 1) * 31 + (y >> 1) * 57), c = shade(base, (pl - 0.5) * 0.05);
    R(g, px, py, T, T, c);
    for (let i = 0; i < 5; i++) {
      const a = hash(x * 41 + y * 17 + i * 5), b = hash(x * 7 + y * 53 + i * 11);
      R(g, px + Math.floor(a * 13), py + Math.floor(b * 15), 3, 1, shade(c, i % 2 ? 0.05 : -0.04));
    }
    if (x % 2 === 0) R(g, px, py, 1, T, junta);
    if (y % 2 === 0) R(g, px, py, T, 1, junta);
  };
  DL.FLOORS['1'] = porcelanato('#c3bbab', '#aaa293');
  DL.FLOORS['2'] = porcelanato('#a5a39c', '#bcb59e');
  DL.FLOORS['3'] = porcelanato('#b5b2aa', '#85857f');
  DL.FLOORS['4'] = porcelanato('#d7d9d4', '#bfc2bd');
  DL.FLOORS['5'] = porcelanato('#e5e7e4', '#d2d5d2');
  DL.FLOORS['7'] = porcelanato('#d8dcda', '#bec4c1');
  DL.FLOORS['8'] = porcelanato('#d7d9d4', '#c1c4c0');
  DL.FLOORS['6'] = (g, px, py, x, y) => {
    const base = shade('#d7c49f', (hash(x * 31 + y * 57) - 0.5) * 0.045);
    R(g, px, py, T, T, base);
    for (let row = 4; row < T; row += 4) {
      R(g, px, py + row, T, 1, 'rgba(111,83,48,0.2)');
      const start = (y + row / 4) % 2 ? 0 : 8;
      for (let col = start; col < T; col += 16) R(g, px + col, py + row - 3, 1, 4, 'rgba(111,83,48,0.17)');
    }
  };

  /* ------------------------------------------------------------------ */
  /* Paredes: a face inteira é uma imagem pintada uma vez                 */
  /* ------------------------------------------------------------------ */
  // eixo 'n': parede do fundo (linha y = lin, de a0 a a1, esquerda → direita na tela)
  // eixo 'o': parede da esquerda (coluna x = lin; a imagem vai de a1, perto da câmera, até a0, no fundo)
  // (o retângulo fica DENTRO da parede: tudo o que está na sala é desenhado depois dela)
  function painel(eixo, lin, a0, a1, pintar) {
    let img = null;
    const n = eixo === 'n';
    return {
      kind: 'painel', wall: true, solid: false, tx: n ? a0 / T : 0, ty: n ? lin / T : a0 / T, isoH: 46,
      isoRect: n ? [a0, lin - 0.5, a1, lin] : [lin - 0.5, a0, lin, a1],
      drawIso(g, sc) {
        if (!img) { img = DL.mk(a1 - a0, ALT); pintar(img.getContext('2d'), a1 - a0); }
        if (n) DL.isoKit.setMap(g, sc, [a0, lin, ALT], [1, 0, 0], [0, 0, -1]);
        else DL.isoKit.setMap(g, sc, [lin, a1, ALT], [0, -1, 0], [0, 0, -1]);
        g.drawImage(img, 0, 0);
        return n ? caixaTela(a0, lin - 1, a1, lin, 0, ALT) : caixaTela(lin - 1, a0, lin, a1, 0, ALT);
      },
    };
  }
  // a borda do forro no alto da parede
  function forro(g, W) {
    R(g, 0, 0, W, 3, '#f1f1f0');
    for (let i = 0; i < W; i += 8) R(g, i, 0, 1, 3, '#d9d9d8');
    R(g, 0, 3, W, 1, 'rgba(0,0,0,0.14)');
  }
  // luz do teto: a parede fica um pouco mais escura perto do chão
  function sombraParede(g, W, forte) {
    const gr = g.createLinearGradient(0, 0, 0, ALT);
    gr.addColorStop(0, 'rgba(255,255,255,0.06)'); gr.addColorStop(0.4, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,' + forte + ')');
    g.fillStyle = gr; g.fillRect(0, 0, W, ALT);
  }
  function arSplit(g, x, y, w) {
    R(g, x + 1, y + 9, w, 1, 'rgba(0,0,0,0.16)');
    R(g, x + 1, y, w - 2, 1, '#ffffff');
    R(g, x, y + 1, w, 8, '#eef0f2');
    R(g, x + w - 1, y + 1, 1, 8, '#c9ced5');
    R(g, x + 2, y + 2, w - 8, 1, '#dde1e6');
    R(g, x + 2, y + 5, w - 4, 3, '#4b525b');                         // a saída de ar
    for (let i = 4; i < w - 3; i += 3) R(g, x + i, y + 5, 1, 3, '#8a929c');
    R(g, x + w - 5, y + 3, 2, 1, '#7ee0a1');
  }
  function tomada(g, x, y) { R(g, x, y, 4, 4, '#f7f7f4'); R(g, x, y + 3, 4, 1, '#c9c9c6'); R(g, x + 1, y + 1, 2, 1, '#8a8d91'); }

  /* ================================================================== */
  /* Móveis                                                              */
  /* ================================================================== */
  // cadeira de escritório preta, de encosto arredondado e base de rodinhas (as 2 salas)
  function cadeiraPreta(g, e) {
    const { c, b } = chao(e), cor = '#2f3137', f = e.face, tk = e.tuck || 0, met = '#4a4d53';
    sombra3d(g, c, b, f, tk, 6.5);
    const base = [];
    for (let i = 0; i < 5; i++) {
      const t = (i / 5) * Math.PI * 2 + 0.3, a = 5.4 * Math.sin(t), d = 5.4 * Math.cos(t);
      base.push({ perna: [0, 0, a, d], z0: 2, z1: 1.2, cor: met, ordem: -20 + d * 0.1 });
      base.push({ p: roda(0.8, 6, a, d), z0: 0, z1: 1.2, cor: '#1b1c1f', ordem: -19 + d * 0.1 });
    }
    pecas3d(g, c, b, f, tk, [
      ...base,
      { perna: [0, 0, 0, 0], z0: 2, z1: 8, cor: met, grossa: 2, ordem: -10 },
      { p: caixa(-4.4, 4.4, -4, 4.2), z0: 8, z1: 10, cor, topo: '#454850', lado: -0.2 },            // assento
      { perna: [0, -4.8, 0, -4.8], z0: 8, z1: 12, cor: '#1b1c1f', grossa: 2 },                      // haste do encosto
      { p: caixa(-3.6, 3.6, -5.4, -4.2), z0: 11.5, z1: 12.5, cor, lado: -0.16 },                    // encosto (cantos arredondados)
      { p: caixa(-4.6, 4.6, -5.4, -4.2), z0: 12.5, z1: 18.5, cor, lado: -0.1, topo: '#4b4e56' },
      { p: caixa(-3.6, 3.6, -5.4, -4.2), z0: 18.5, z1: 19.6, cor, lado: -0.06, topo: '#565962' },
    ]);
  }
  // banqueta alta do laboratório: assento redondo, 4 pernas cinza abertas e o aro de apoio
  function banqueta(g, e) {
    const { c, b } = chao(e), f = e.face, tk = e.tuck || 0, met = '#8b9197', metE = '#6a7076', p = 3.6, q = 2.4, k = 3.2;
    sombra3d(g, c, b, f, tk, 5.5);
    pecas3d(g, c, b, f, tk, [
      { perna: [-p, -p, -q, -q], z0: 0, z1: 11, cor: metE }, { perna: [p, -p, q, -q], z0: 0, z1: 11, cor: metE },
      { perna: [-k, -k, k, -k], z0: 4, z1: 4, cor: metE }, { perna: [-k, -k, -k, k], z0: 4, z1: 4, cor: metE },
      { perna: [k, -k, k, k], z0: 4, z1: 4, cor: met }, { perna: [-k, k, k, k], z0: 4, z1: 4, cor: met },
      { perna: [-p, p, -q, q], z0: 0, z1: 11, cor: met }, { perna: [p, p, q, q], z0: 0, z1: 11, cor: met },
      { p: roda(4.2, 14), z0: 11, z1: 13, cor: '#3b3e44', topo: '#51555c', lado: -0.2, ordem: 30 },
    ]);
  }

  // Sala 1: fileira de mesas pretas (2 módulos de 2 tiles), com as laterais fechadas até o chão
  function desenharMesaPreta(g, sc, e) {
    const K = DL.isoKit, x0 = e.px, x1 = e.px + e.tw * T, y0 = e.py + 1, y1 = e.py + T - 1, Z = DL.isoSurfaceTop(e);
    const lado = { s: '#1f2024', e: '#17181b', t: '#2c2e33' }, xm = (x0 + x1) / 2;
    K.isoT(g, sc);
    K.box(g, x0, y0 + 1, x0 + 1.5, y1 - 1, 0, Z - 1.5, lado);
    K.box(g, x0 + 2, y0 + 7, x1 - 1.5, y0 + 8, 4, Z - 1.5, { s: '#191a1d', e: '#141518', t: '#222327' }); // saia do meio
    K.box(g, xm - 1.5, y0 + 1, xm + 1.5, y1 - 1, 0, Z - 1.5, lado);
    K.box(g, x1 - 1.5, y0 + 1, x1, y1 - 1, 0, Z - 1.5, lado);
    K.box(g, x0, y0, x1, y1, Z - 1.5, Z, { s: '#26282c', e: '#1c1d21', t: '#35373c' });
    K.line(g, [x0, y1, Z], [x1, y1, Z], 'rgba(255,255,255,0.26)');
    K.line(g, [xm, y0, Z], [xm, y1, Z], 'rgba(0,0,0,0.45)');                      // a junta dos módulos
    for (const [a, w] of [[10, 12], [42, 10]]) K.poly(g, [[x0 + a, y0 + 3, Z], [x0 + a + w, y0 + 3, Z], [x0 + a + w - 4, y1 - 3, Z], [x0 + a - 4, y1 - 3, Z]], 'rgba(255,255,255,0.035)', false); // reflexo das lâmpadas
    return caixaTela(x0, y0, x1, y1, 0, Z);
  }
  // notebook em cima da mesa. e.costas: aberto para quem senta atrás da mesa (aparece a tampa);
  // e.tela: cor do fundo de tela (com o escudo da faculdade) ou nada = tela apagada
  function desenharNotebook(g, sc, e) {
    const K = DL.isoKit, c = e.px + 8, Z = e.surfaceZ == null ? DL.isoSurfaceTop(e.host) : e.surfaceZ, yd = e.py + 8, w = 5;
    K.isoT(g, sc);
    const base = { s: '#17181b', e: '#101113', t: '#4a4d53' };
    if (e.costas) {
      K.box(g, c - w, yd - 6, c + w, yd, Z, Z + 0.8, base);
      K.poly(g, [[c - w, yd, Z + 0.5], [c + w, yd, Z + 0.5], [c + w, yd + 1.8, Z + 8], [c - w, yd + 1.8, Z + 8]], '#1a1b1f');
      K.line(g, [c - w, yd + 1.8, Z + 8], [c + w, yd + 1.8, Z + 8], '#63676e');
      K.poly(g, [[c - 1, yd + 1, Z + 4], [c + 1, yd + 1, Z + 4], [c + 1, yd + 1, Z + 5], [c - 1, yd + 1, Z + 5]], '#8a8f97', false);
    } else {
      const P = (u, z) => [c + u, yd - (z / 8) * 1.8, Z + z];                      // (a tela inclinada para trás)
      K.poly(g, [P(-w, 0.5), P(w, 0.5), P(w, 8), P(-w, 8)], '#0d0e10');
      K.poly(g, [P(-w + 0.6, 1.4), P(w - 0.6, 1.4), P(w - 0.6, 7.5), P(-w + 0.6, 7.5)], e.tela || '#1c1f24', false);
      if (e.tela) {
        K.poly(g, [P(-1.2, 3.4), P(0, 2.6), P(1.2, 3.4), P(1.2, 6), P(-1.2, 6)], '#ffffff', false); // o escudo
        K.poly(g, [P(-w + 0.6, 1.4), P(w - 0.6, 1.4), P(w - 0.6, 2), P(-w + 0.6, 2)], 'rgba(0,0,0,0.35)', false); // barra de tarefas
      } else K.poly(g, [P(-3, 7.5), P(-0.5, 7.5), P(-3, 3), P(-4.4, 3)], 'rgba(255,255,255,0.07)', false);
      K.line(g, P(-w, 8), P(w, 8), '#5d6168');
      K.box(g, c - w, yd, c + w, yd + 6, Z, Z + 0.8, base);
      K.poly(g, [[c - w + 1, yd + 0.8, Z + 0.8], [c + w - 1, yd + 0.8, Z + 0.8], [c + w - 1, yd + 3.4, Z + 0.8], [c - w + 1, yd + 3.4, Z + 0.8]], '#24262a', false); // teclado
      K.poly(g, [[c - 1.5, yd + 4, Z + 0.8], [c + 1.5, yd + 4, Z + 0.8], [c + 1.5, yd + 5.4, Z + 0.8], [c - 1.5, yd + 5.4, Z + 0.8]], '#3b3e44', false);
    }
    return caixaTela(c - w, yd - 6, c + w, yd + 6, Z, Z + 8);
  }
  // o TOTEM do minigame "Caça ao Phishing" (phishing/game.js) na Sala 1: pé, coluna, a tela vermelha com
  // o envelope fisgado pelo anzol e o "!" amarelo flutuando em cima (o mesmo do totem do mapa da faculdade)
  const EXCL_PHISH = ['###', '###', '###', '###', '###', '.#.', '.#.', '...', '###', '###'];
  let haloPhish = null;
  function desenharTotemPhishing(g, sc, e, t) {
    const K = DL.isoKit, x = e.px + 8, y = e.py + 8, Z = 22, ZT = 38;
    t = t || 0;
    K.isoT(g, sc);
    K.box(g, x - 6, y - 5, x + 6, y + 5, 0, 2, { s: '#2a2d33', e: '#1f2126', t: '#3a3e46' });        // o pé
    K.box(g, x - 1.5, y - 1.5, x + 1.5, y + 1.5, 2, Z, { s: '#4a4f58', e: '#3a3e46', t: '#5d636d' }); // a coluna
    K.box(g, x - 7, y - 1, x + 7, y + 2, Z, ZT, { s: '#1b1d22', e: '#15161a', t: '#30333a' });        // a moldura da tela
    // a tela (na face da frente): fundo vermelho, o envelope e o anzol
    const P = (u, z) => [x + u, y + 2.05, z];
    K.poly(g, [P(-6.2, Z + 1), P(6.2, Z + 1), P(6.2, ZT - 1), P(-6.2, ZT - 1)], '#c23a33', false);
    K.poly(g, [P(-6.2, ZT - 3.2), P(6.2, ZT - 3.2), P(6.2, ZT - 1), P(-6.2, ZT - 1)], '#8f231e', false);
    K.poly(g, [P(-4, Z + 3), P(3, Z + 3), P(3, Z + 9), P(-4, Z + 9)], '#f6ecd2', false);
    K.poly(g, [P(-4, Z + 9), P(-0.5, Z + 6), P(3, Z + 9)], '#d9c79a', false);
    K.line(g, P(4.5, ZT - 3.4), P(4.5, Z + 8), '#e6e8ec');
    K.line(g, P(4.5, Z + 8), P(3.2, Z + 6.5), '#e6e8ec');
    K.line(g, P(-6.2, ZT - 1), P(6.2, ZT - 1), 'rgba(255,255,255,0.35)');
    // o "!" amarelo, flutuando e pulsando em cima do totem
    const mx = x, my = y, X = Math.round(mx - my), Y = Math.round((mx + my) / 2) - ZT - 18 + Math.round(Math.sin(t * 3) * 2), bx = X - 3;
    if (!haloPhish) {
      haloPhish = DL.mk(16, 16);
      const hg = haloPhish.getContext('2d'), gr = hg.createRadialGradient(8, 8, 0, 8, 8, 8);
      gr.addColorStop(0, 'rgba(255,210,60,0.9)'); gr.addColorStop(0.35, 'rgba(255,210,60,0.35)'); gr.addColorStop(1, 'rgba(255,210,60,0)');
      hg.fillStyle = gr; hg.fillRect(0, 0, 16, 16);
    }
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5 + 0.2 * Math.sin(t * 6); g.drawImage(haloPhish, bx - 7, Y - 4, 20, 20); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    const px = (cor, dx, dy) => EXCL_PHISH.forEach((row, j) => { for (let i = 0; i < 3; i++) if (row[i] === '#') R(g, bx + 1 + i + dx, Y + j + dy, 1, 1, cor); });
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) px('#2a1c08', dx, dy);
    px('#f2c14e', 0, 0); R(g, bx + 1, Y, 1, 5, '#fff2a8');
    return caixaTela(x - 7, y - 5, x + 7, y + 5, 0, ZT);
  }
  // o TOTEM do minigame "Projeto no Lote" (arquitetura/game.js) na Sala 8 · Arquitetura (AULAS[8].totem): o mesmo pé
  // e a mesma coluna do totem do phishing, a tela azul com uma plantinha baixa e o "!" amarelo flutuando em cima
  const EXCL_ARQ = ['###', '###', '###', '###', '###', '.#.', '.#.', '...', '###', '###'];
  let haloArq = null;
  function desenharTotemArquitetura(g, sc, e, t) {
    const K = DL.isoKit, x = e.px + 8, y = e.py + 8, Z = 22, ZT = 38;
    t = t || 0;
    K.isoT(g, sc);
    K.box(g, x - 6, y - 5, x + 6, y + 5, 0, 2, { s: '#2a2d33', e: '#1f2126', t: '#3a3e46' });
    K.box(g, x - 1.5, y - 1.5, x + 1.5, y + 1.5, 2, Z, { s: '#4a4f58', e: '#3a3e46', t: '#5d636d' });
    K.box(g, x - 7, y - 1, x + 7, y + 2, Z, ZT, { s: '#1b1d22', e: '#15161a', t: '#30333a' });
    // a tela: fundo azul de planta, o lote (linha clara) e três cômodos coloridos
    const P = (u, z) => [x + u, y + 2.05, z];
    K.poly(g, [P(-6.2, Z + 1), P(6.2, Z + 1), P(6.2, ZT - 1), P(-6.2, ZT - 1)], '#24508f', false);
    K.poly(g, [P(-5, Z + 2.5), P(5, Z + 2.5), P(5, ZT - 2.5), P(-5, ZT - 2.5)], '#3d7fd6', false);
    K.poly(g, [P(-4.2, Z + 8), P(-0.6, Z + 8), P(-0.6, ZT - 3.5), P(-4.2, ZT - 3.5)], '#f2c46b', false);
    K.poly(g, [P(0, Z + 8), P(4.2, Z + 8), P(4.2, ZT - 3.5), P(0, ZT - 3.5)], '#8fc1e8', false);
    K.poly(g, [P(-4.2, Z + 3.5), P(4.2, Z + 3.5), P(4.2, Z + 7.4), P(-4.2, Z + 7.4)], '#f29a76', false);
    K.line(g, P(-6.2, ZT - 1), P(6.2, ZT - 1), 'rgba(255,255,255,0.35)');
    const X = Math.round(x - y), Y = Math.round((x + y) / 2) - ZT - 18 + Math.round(Math.sin(t * 3 + 1) * 2), bx = X - 3;
    if (!haloArq) {
      haloArq = DL.mk(16, 16);
      const hg = haloArq.getContext('2d'), gr = hg.createRadialGradient(8, 8, 0, 8, 8, 8);
      gr.addColorStop(0, 'rgba(255,210,60,0.9)'); gr.addColorStop(0.35, 'rgba(255,210,60,0.35)'); gr.addColorStop(1, 'rgba(255,210,60,0)');
      hg.fillStyle = gr; hg.fillRect(0, 0, 16, 16);
    }
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5 + 0.2 * Math.sin(t * 6); g.drawImage(haloArq, bx - 7, Y - 4, 20, 20); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    const px = (cor, dx, dy) => EXCL_ARQ.forEach((row, j) => { for (let i = 0; i < 3; i++) if (row[i] === '#') R(g, bx + 1 + i + dx, Y + j + dy, 1, 1, cor); });
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) px('#2a1c08', dx, dy);
    px('#f2c14e', 0, 0); R(g, bx + 1, Y, 1, 5, '#fff2a8');
    return caixaTela(x - 7, y - 5, x + 7, y + 5, 0, ZT);
  }
  function desenharDesktopCoordenacao(g, sc, e) {
    const K = DL.isoKit, x = e.px + 8, y = e.py + 8, Z = 16;
    const preto = { s: '#202429', e: '#121519', t: '#353b41' };
    K.isoT(g, sc);
    K.box(g, x - 8, y - 4, x - 4, y + 4, Z, Z + 9,
      { s: '#252a2e', e: '#171b1e', t: '#3b4247' });
    K.box(g, x - 3.8, y - 2, x - 3.4, y + 2, Z + 2, Z + 7, { s: '#111519', e: '#111519', t: '#111519' });
    K.line(g, [x - 3.3, y - 1, Z + 7], [x - 3.3, y - 1, Z + 7.8], '#7ec8dc');
    K.box(g, x - 2, y - 1.5, x + 2, y + 1.5, Z, Z + 2, preto);
    K.box(g, x - 1.5, y - 5, x + 1.5, y + 5, Z + 2, Z + 12, preto);
    K.poly(g, [[x + 1.6, y - 4, Z + 4], [x + 1.6, y + 4, Z + 4],
      [x + 1.6, y + 4, Z + 10], [x + 1.6, y - 4, Z + 10]], '#153f54', false);
    K.poly(g, [[x + 1.7, y - 3.2, Z + 4.8], [x + 1.7, y + 3.2, Z + 4.8],
      [x + 1.7, y + 3.2, Z + 8.8], [x + 1.7, y - 3.2, Z + 8.8]], '#63b6cf', false);
    K.line(g, [x + 1.8, y - 2.5, Z + 8], [x + 1.8, y + 1.5, Z + 8], '#d4f1f5');
    K.box(g, x + 3, y - 4, x + 9, y + 3, Z, Z + 0.8,
      { s: '#252a2e', e: '#171b1e', t: '#555e64' });
    for (let k = 0; k < 4; k++) K.line(g, [x + 3.5, y - 3 + k * 1.3, Z + 0.9], [x + 8.5, y - 3 + k * 1.3, Z + 0.9], '#92999d');
    K.box(g, x + 4, y + 4, x + 6, y + 6, Z, Z + 1,
      { s: '#343a3e', e: '#24292d', t: '#626b70' });
    return caixaTela(x - 10, y - 8, x + 11, y + 8, 0, Z + 14);
  }

  // Sala 2: granito claro com pintinhas (pintado uma vez por tamanho)
  const GRANITOS = {};
  function tampoGranito(w, h) {
    const k = w + 'x' + h;
    if (!GRANITOS[k]) {
      const cv = (GRANITOS[k] = DL.mk(w, h)), g = cv.getContext('2d');
      R(g, 0, 0, w, h, '#cfcec7');
      for (let i = 0; i < w * h * 0.22; i++) R(g, Math.floor(hash(i * 13 + 5) * w), Math.floor(hash(i * 29 + 11) * h), 1, 1, ['#dfded8', '#b9b9b3', '#a3a49f', '#dbd9d0', '#c2bfb3'][i % 5]);
      R(g, 0, h - 1, w, 1, '#eeede8'); R(g, w - 1, 0, 1, h, '#e4e3dd');
    }
    return GRANITOS[k];
  }
  function granitoEm(g, sc, x0, y0, x1, y1, z0, z1) {
    const K = DL.isoKit;
    K.box(g, x0, y0, x1, y1, z0, z1, { s: '#aaa9a2', e: '#8f8f89', t: '#cdccc4' });
    K.setMap(g, sc, [x0, y0, z1], [1, 0, 0], [0, 1, 0]);
    g.drawImage(tampoGranito(x1 - x0, y1 - y0), 0, 0);
    K.isoT(g, sc);
  }
  // bancada alta: tampo de granito, estrutura de metal cinza e as tomadas embaixo do tampo
  function desenharBancada(g, sc, e) {
    const K = DL.isoKit, x0 = e.px + 1, x1 = e.px + T - 1, y0 = e.py, y1 = e.py + e.th * T - 1, Z = DL.isoSurfaceTop(e);
    const met = { s: '#566067', e: '#434c52', t: '#6b757c' }, L = y1 - y0;
    const pes = L > 2 * T ? [y0 + 1, y0 + L / 2 - 1, y1 - 3] : [y0 + 1, y1 - 3];
    K.isoT(g, sc);
    for (const y of pes) {
      K.box(g, x0 + 1, y, x0 + 3, y + 2, 0, Z - 2, met);
      K.box(g, x0 + 3, y + 0.5, x1 - 3, y + 1.5, 3, 4.5, met);                     // travessa de baixo
      K.box(g, x1 - 3, y, x1 - 1, y + 2, 0, Z - 2, met);
    }
    K.box(g, (x0 + x1) / 2 - 0.5, y0 + 1, (x0 + x1) / 2 + 0.5, y1 - 2, 3, 4.5, met); // travessa comprida
    K.box(g, x0 + 1, y0 + 1, x1 - 1, y1 - 1, Z - 4, Z - 2, met);
    for (let y = y0 + 8; y < y1 - 4; y += T) K.poly(g, [[x1 - 1, y, Z - 3.8], [x1 - 1, y + 3, Z - 3.8], [x1 - 1, y + 3, Z - 2], [x1 - 1, y, Z - 2]], '#dfe2e4', false);
    granitoEm(g, sc, x0, y0, x1, y1, Z - 2, Z);
    return caixaTela(x0, y0, x1, y1, 0, Z);
  }
  // a bancada da parede amarela: portas cinza-claras, uma aberta (com o modelo laranja), tampo de granito e 2 pias
  function desenharBalcaoPia(g, sc, e) {
    const K = DL.isoKit, x0 = e.px, x1 = e.px + 13, y0 = e.py, y1 = e.py + e.th * T, Z = 14;
    const face = (ya, yb, za, zb, cor) => K.poly(g, [[x1, ya, za], [x1, yb, za], [x1, yb, zb], [x1, ya, zb]], cor, false);
    K.isoT(g, sc);
    K.box(g, x0, y0, x1, y1, 1.5, Z - 2, { s: '#b4b7bb', e: '#a7aaaf', t: '#c9cbce' });
    face(y0, y1, 0, 1.5, '#4c4f53');                                               // o vão dos pés
    for (let k = 0, y = y0; y < y1; k++, y += 8) {
      if (k === 4 || k === 5) {                                                    // o armário aberto
        face(y, y + 8, 2, Z - 2.5, '#6f7276'); face(y, y + 8, 6.5, 7.2, '#e6e7e8');
        if (k === 5) { face(y + 1, y + 5, 7.2, 9.6, '#e2662b'); face(y + 1.5, y + 4.5, 7.2, 7.8, '#3a8fd0'); }
        continue;
      }
      face(y + 0.5, y + 7.5, 2, Z - 2.5, '#b9bcc1');
      face(y + (k % 2 ? 1.5 : 5.5), y + (k % 2 ? 2.5 : 6.5), Z - 5, Z - 4, '#6f7378'); // puxador
    }
    for (const y of [y0 + 32, y0 + 48]) K.poly(g, [[x1, y, 2], [x1 + 5, y + (y === y0 + 32 ? -1 : 1), 2], [x1 + 5, y + (y === y0 + 32 ? -1 : 1), Z - 2.5], [x1, y, Z - 2.5]], '#c6c9cd'); // as portas abertas
    granitoEm(g, sc, x0, y0, x1 + 1, y1, Z - 2, Z);
    K.box(g, x0, y0, x0 + 1, y1, Z, Z + 1.5, { s: '#b3b2aa', e: '#bdbcb4', t: '#dddcd5' }); // o frontão
    for (const y of [y0 + 6, y0 + 25]) {                                           // cubas e torneiras
      K.poly(g, [[x0 + 3, y, Z], [x0 + 11, y, Z], [x0 + 11, y + 9, Z], [x0 + 3, y + 9, Z]], '#7f868c', false);
      K.poly(g, [[x0 + 4, y + 1, Z], [x0 + 11, y + 1, Z], [x0 + 11, y + 9, Z], [x0 + 4, y + 9, Z]], '#a9b0b6', false);
      K.line(g, [x0 + 2, y + 4.5, Z], [x0 + 2, y + 4.5, Z + 5], '#e8ecef', 1);
      K.line(g, [x0 + 2, y + 4.5, Z + 5], [x0 + 6, y + 4.5, Z + 4], '#c3c9ce', 1);
    }
    return caixaTela(x0, y0, x1 + 1, y1, 0, Z + 5);
  }
  // armários cinza baixos (as portas dão para dentro da sala), com os modelos em cima
  const Z_ARM = 22;
  function desenharArmario(g, sc, e) {
    const K = DL.isoKit, x0 = e.px + 4, x1 = e.px + T, y0 = e.py, y1 = e.py + e.th * T;
    K.isoT(g, sc);
    K.box(g, x0, y0, x1, y1, 0, Z_ARM, { s: '#a9adb2', e: '#8f9398', t: '#c6c9cd' });
    K.box(g, x0, y0, x0 + 0.8, y1, 0, Z_ARM, { s: '#bfc3c7', t: '#d4d7da' });
    for (let y = y0 + 2 * T; y < y1; y += 2 * T) { K.line(g, [x1, y, 0], [x1, y, Z_ARM], '#767a7f'); K.line(g, [x0, y, Z_ARM], [x1, y, Z_ARM], '#9a9ea3'); }
    K.line(g, [x1, y0, Z_ARM], [x1, y1, Z_ARM], 'rgba(255,255,255,0.35)');
    return caixaTela(x0, y0, x1, y1, 0, Z_ARM);
  }
  // mesa do professor: branca, com o controle e o cabo em cima
  function desenharMesaProf(g, sc, e) {
    const K = DL.isoKit, x0 = e.px + 1, x1 = e.px + T - 1, y0 = e.py + 1, y1 = e.py + e.th * T - 1, Z = DL.isoSurfaceTop(e);
    const c = { s: '#c3c6ca', e: '#a6aaaf', t: '#e6e8ea' };
    K.isoT(g, sc);
    K.box(g, x0, y0, x1, y0 + 1.5, 0, Z - 1.5, c);
    K.box(g, x0 + 2, y0 + 1.5, x0 + 3, y1 - 1.5, 4, Z - 1.5, c);
    K.box(g, x0, y1 - 1.5, x1, y1, 0, Z - 1.5, c);
    K.box(g, x0, y0, x1, y1, Z - 1.5, Z, c);
    K.poly(g, [[x0 + 8, y1 - 9, Z], [x0 + 10, y1 - 9, Z], [x0 + 10, y1 - 4, Z], [x0 + 8, y1 - 4, Z]], '#25272b', false);
    const cabo = [[4, 4], [8, 3], [10, 6], [7, 9], [4, 7], [6, 5]];
    for (let i = 1; i < cabo.length; i++) K.line(g, [x0 + cabo[i - 1][0], y0 + cabo[i - 1][1], Z], [x0 + cabo[i][0], y0 + cabo[i][1], Z], '#1d1f22', 0.8);
    return caixaTela(x0, y0, x1, y1, 0, Z);
  }

  /* ------------------------------------------------------------------ */
  /* Modelos de anatomia (em cima das bancadas e dos armários)            */
  /* ------------------------------------------------------------------ */
  const AZUL = '#4fa3dc', PELE = '#e3b08c', PELE_E = '#c48f6c', MUSC = '#b3302c', MUSC_C = '#d4574c', MUSC_E = '#84211f', OSSO = '#e6dcc0', OSSO_E = '#b7aa86';
  // c = meio; r = a linha do tampo (na bancada) ou do alto do armário
  const apoio = (e) => ({ c: e.px + 8, r: e.py - 1 - (e.sobe || 0) }); // (sobe: o armário é mais alto que a bancada)
  const base = (g, c, r, w) => { R(g, c - (w >> 1), r - 1, w, 2, AZUL); R(g, c - (w >> 1), r + 1, w, 1, '#2f78ad'); };
  // desenho em linhas de texto: cada letra é uma cor
  const CORES = { p: PELE, P: PELE_E, m: MUSC, M: MUSC_C, e: MUSC_E, o: OSSO, O: OSSO_E, w: '#f4efe6', k: '#2a2226', b: '#3f6fb8', r: '#e7a0b0', R: '#c97a8e', y: '#d9a441', c: '#5a2a26', C: '#7d3d35', g: '#8d949a' };
  const letras = (g, x, y, linhas) => linhas.forEach((l, j) => { for (let i = 0; i < l.length; i++) if (CORES[l[i]]) R(g, x + i, y + j, 1, 1, CORES[l[i]]); });
  function modelo(larg, linhas) {
    return (g, e) => {
      const { c, r } = apoio(e);
      base(g, c, r, larg);
      letras(g, c - (linhas[0].length >> 1), r - 1 - linhas.length, linhas);
    };
  }
  const suporte = (g, c, r, alto) => { base(g, c, r, 8); R(g, c + 3, r - alto, 1, alto - 1, '#c9ced2'); R(g, c - 1, r - alto, 4, 1, '#c9ced2'); };
  const MODELOS = {
    'm-olho': modelo(6, ['.wwww.', 'wwmmww', 'wbkbMw', 'wbbbMw', 'wwwwww', '.wwww.', '..gg..']),
    'm-cerebro': modelo(8, ['...rrr..', '..rRrRr.', '.rRrRrRr', 'rRrRrRrr', 'rRrRrRrr', '.rRrRrRr', '..rRrRr.', '...rrr..']),
    'm-cranio': modelo(8, ['.ooooo..', 'oooommo.', 'ooommmoO', 'okookooO', 'okookooO', '.ooooOO.', '.owowO..']),
    'm-cabeca': modelo(8, ['..ppp...', '.ppppp..', '.pppppP.', '.ppppPP.', 'pppppPP.', '.pppPP..', '..pPP...', '.pppPP..']),
    'm-musculo': modelo(10, ['..rrrr..', '.rRrrRr.', 'mrrRrrrm', 'mMmmMmme', 'mkwmkwme', 'mMmmmMme', '.mwwwme.', '..mmme..', '..bmem..', '.mbmemm.']),
    'm-coracao': modelo(8, ['..bb.mm..', '..bbmm.b.', '.mbMmmbb.', 'mMMmmmmb.', 'mMmmymme.', '.mmmyme..', '..mmee...', '...me....']),
    'm-figado': modelo(6, ['.ccccc..', 'cCCcccc.', 'cCccccck', '.cccckk.', '..ckk...']),
    'm-torso': modelo(12, ['....rrpp....', '...mrrppp...', '...mkmpkp...', '...mMmppp...', '....mmpp....', '..mmbmpppp..', '.mMmbmppppp.', 'mmMmmmpppppp', 'mememmppppPp', 'mememmppppPp', 'mm.mMmpppP.p', '...mymppPp..', '...myypppp..', '...mmyppPp..', '...emmpppP..', '..mmmmppppP.', '..mmemppPpP.', '..mme..ppP..']),
    'm-osso'(g, e) {
      const { c, r } = apoio(e);
      suporte(g, c, r, 23);
      letras(g, c - 3, r - 23, ['.oooO..', 'oooOO..', '.ooO...', '..oO...', '..oO...', '..oO...', '..oO...', '..oO...', '.ooO...', '..oO...', '.o.O...', '.o.O...', '.o.O...', '.o.O...', '..oO...', '.oooO..', '.o.oO..', '.o.o...']);
    },
    'm-braco'(g, e) {
      const { c, r } = apoio(e);
      suporte(g, c, r, 23);
      letras(g, c - 3, r - 23, ['.mmmm..', 'mMMmme.', 'mMmmme.', 'mMmme..', '.mMme..', '.mMme..', '.mmme..', '.mwme..', '.mMme..', '.mMe...', '.mme...', '.mme...', '.mwe...', '..me...', '.mme...', '.m.me..', '.m.m...']);
    },
    'm-pe': modelo(8, ['..mm....', '..mMe...', '..mMe...', '.mmMmm..', 'mmMmmmme', '.oooooo.']),
    'm-mao': modelo(6, ['.m.m.', 'mm.mm', 'mMmmm', '.mMme', '.mMe.', '..me.', '..me.']),
    'm-corpo': modelo(8, ['...mm......', '...Mm...mmm', '..mmmmmmm..', '.mmMme.....', '.mmMme.....', '.m.wme.....', '.m.mme.....', '...mme.....', '...m.m.....', '...M.m.....', '...m.m.....', '...m.m.....', '..mm.mm....']),
    'm-pelve': modelo(10, ['.mmm..ooo.', 'mrrmmmooO.', 'mrRRmmMoO.', '.mryymmO..', '.mmrrmm...', '..oomm....']),
    'm-pescoco': modelo(8, ['...rrr..', '..mrRrm.', '..mmkmm.', '..mMmmw.', '...mmm..', '...Mme..', '..mMmem.', '.mmMmmmm']),
    // copinho de água e caixa branca e verde (Sala 1)
    copo(g, e) {
      const { c, r } = apoio(e);
      R(g, c - 2, r - 5, 4, 5, '#cfe3ef'); R(g, c - 2, r - 5, 4, 1, '#ffffff'); R(g, c - 2, r - 3, 4, 1, '#4f86c6'); R(g, c + 1, r - 4, 1, 4, '#a9c4d6');
    },
    'caixa-ads'(g, e) {
      const { c, r } = apoio(e);
      R(g, c - 6, r - 5, 11, 6, '#e9ebec'); R(g, c + 4, r - 5, 1, 6, '#b9bec2'); R(g, c - 6, r - 1, 11, 2, '#2f9a5c');
      R(g, c - 4, r - 9, 8, 4, '#f4f5f5'); R(g, c + 3, r - 9, 1, 4, '#c9ced1'); R(g, c - 2, r - 8, 3, 1, '#8a929a');
      R(g, c + 6, r - 1, 2, 2, '#2f55c8');                                          // o mouse azul
    },
  };
  function cadeiraAulaAvatar(g, e) {
    const x = e.px + 8, b = e.py + 13, cor = e.color || '#ed6428', corTopo = e.colorTop || '#ff8751';
    R(g, x - 4, b - 21, 8, 13, '#626c72');
    R(g, x - 3, b - 20, 6, 11, 'rgba(177,185,188,0.82)');
    for (let y = b - 18; y < b - 9; y += 2) R(g, x - 3, y, 6, 1, '#788287');
    R(g, x - 5, b - 9, 10, 3, cor);
    R(g, x - 4, b - 8, 8, 1, corTopo);
    R(g, x - 1, b - 6, 2, 5, '#777f83');
    R(g, x - 5, b - 2, 10, 1, '#626a6f');
    for (const dx of [-5, 4]) R(g, x + dx, b - 1, 2, 2, '#282d31');
  }
  const ARTE = Object.assign({ 'cadeira-preta': cadeiraPreta, 'cadeira-aula': cadeiraAulaAvatar, banqueta }, MODELOS);
  const desenhoAntes = DL.drawItem;
  DL.drawItem = function (g, e, t) {
    const f = ARTE[e.kind];
    return f ? f(g, e, t) : desenhoAntes(g, e, t);
  };

  /* ------------------------------------------------------------------ */
  /* Assentos encostados nas mesas                                        */
  /* ------------------------------------------------------------------ */
  // Os assentos ficam meio embaixo da mesa e bloqueiam só o pedaço que ocupam (e.bloco, em px), e não o tile
  // inteiro: assim dá para andar entre as fileiras. (ver colisaoFina)
  const DIR = { L: [1, 0], S: [0, 1], O: [-1, 0], N: [0, -1] };
  function assento(kind, tx, ty, face, tuck, meia) {
    const [fx, fy] = DIR[face], cx = tx * T + 8 + fx * tuck, cy = ty * T + 8 + fy * tuck;
    const r = [Math.max(tx * T, cx - meia), Math.max(ty * T, cy - meia), Math.min(tx * T + T, cx + meia), Math.min(ty * T + T, cy + meia)];
    return { kind, face, tuck, tx, ty, solid: false, isoRect: r, bloco: r, isoH: 24 };
  }
  const cadeira = (tx, ty, face, tuck) => assento('cadeira-preta', tx, ty, face, tuck == null ? 5 : tuck, 5.5);
  const banco = (tx, ty, face) => assento('banqueta', tx, ty, face, 5, 4.5);
  function colisaoFina(sc) {
    const blocos = sc.world.items.filter((e) => e.bloco).map((e) => e.bloco);
    sc.solidAt = function (x, y) {
      return Object.getPrototypeOf(this).solidAt.call(this, x, y) || blocos.some((r) => x > r[0] && x < r[2] && y > r[1] && y < r[3]);
    };
  }
  // (o retângulo no chão é o da mesa inteira: sempre depois dela, sem ciclo na ordem de desenho com as cadeiras;
  //  posto na montagem da sala, ver 'sala')
  const sobre = (host, kind, tx, ty, extra) => Object.assign({ kind, host, tx, ty, solid: false }, extra);
  const ver = (dica, texto) => ({ dica, texto });
  // o ponto onde a dica "E" aparece (px do mapa)
  const ponto = (x, y) => ({ ponto: [x, y] });

  /* ================================================================== */
  /* Sala 1                                                              */
  /* ================================================================== */
  // mapa: colunas 1 a 7; linhas 2 a 18 (a porta fica no vão 'P' da parede do fundo)
  const S1 = { W: 9, H: 20, y0: 2, y1: 19, porta: 2, cor: '#b3b3ba' };
  const FILEIRAS = [4, 7, 10, 13, 16]; // linha de cada fileira de mesas (colunas 4 a 7)

  function pintarFundo1(g, W, x0) {
    R(g, 0, 0, W, ALT, S1.cor);
    sombraParede(g, W, 0.16);
    forro(g, W);
    R(g, 0, ALT - 4, W, 4, '#eeeeec'); R(g, 0, ALT - 1, W, 1, '#c4c4c2');
    if (x0 !== 3 * T) return;
    // à direita da porta: os interruptores e, mais adiante, o ar
    for (const x of [4, 8, 12]) { R(g, x, 23, 3, 5, '#f4f4f2'); R(g, x + 1, 24, 1, 2, '#9b9ea3'); }
    arSplit(g, 16, 6, 40);
  }
  function pintarEsquerda1(g, W) {
    R(g, 0, 0, W, ALT, shade(S1.cor, -0.07));
    sombraParede(g, W, 0.2);
    forro(g, W);
    R(g, 0, ALT - 4, W, 4, '#e2e2e1'); R(g, 0, ALT - 1, W, 1, '#b9b9b8');
    // A projeção é desenhada separadamente, preservando a resolução da captura oficial.
    // o quadro de avisos de acrílico, preso por 4 botões de metal
    const ax = 216, ay = 10;
    R(g, ax, ay, 24, 25, 'rgba(225,232,238,0.45)'); R(g, ax, ay, 24, 1, 'rgba(255,255,255,0.7)'); R(g, ax + 23, ay, 1, 25, 'rgba(70,76,84,0.45)'); R(g, ax, ay + 24, 24, 1, 'rgba(70,76,84,0.45)');
    for (const [dx, dy] of [[1, 1], [21, 1], [1, 22], [21, 22]]) R(g, ax + dx, ay + dy, 2, 2, '#6b7077');
    R(g, ax + 5, ay + 4, 8, 10, '#f3f3f1'); R(g, ax + 6, ay + 5, 6, 4, '#4e565f'); R(g, ax + 6, ay + 10, 5, 1, '#9aa0a6'); R(g, ax + 6, ay + 12, 4, 1, '#9aa0a6');
    R(g, ax + 15, ay + 5, 5, 7, '#e9e8e2');
  }
  // Captura local da landing oficial: a aula funciona mesmo sem conexão.
  const PROJECAO_DATALAB = 'assets/img/datalab-landing.png';
  let imagemDataLab = null, painelDataLab = null, jogoDataLab = null;
  function projetarDataLab(g, sc) {
    if (!imagemDataLab) {
      imagemDataLab = new Image();
      imagemDataLab.src = PROJECAO_DATALAB;
    }
    // A parede oeste usa coordenadas de altura; a tela mantém a proporção 16:9.
    DL.isoKit.setMap(g, sc, [T + 0.1, 230, 37], [0, -1, 0], [0, 0, -1]);
    R(g, -1, -1, 132, 34, '#d8d5c9');
    R(g, 0, 0, 130, 32, '#111a29');
    if (imagemDataLab.complete && imagemDataLab.naturalWidth) {
      g.save();
      g.imageSmoothingEnabled = true;
      g.drawImage(imagemDataLab, 0, 0, imagemDataLab.naturalWidth, imagemDataLab.naturalHeight, 36.5, 0, 57, 32);
      g.restore();
    }
    g.fillStyle = '#3dffa2'; g.font = 'bold 4px monospace';
    g.fillText('DATALAB', 3, 7);
    g.font = '2.2px monospace'; g.fillStyle = '#e6ecf5';
    g.fillText('OPERE UM', 3, 12); g.fillText('DATACENTER', 3, 15);
    g.fillStyle = '#808ba6'; g.fillText('Um rack de', 3, 20); g.fillText('cada vez.', 3, 23);
    g.fillStyle = '#3dffa2'; g.font = '2px monospace';
    g.fillText('datalab.app.br', 98, 8);
    g.fillStyle = '#c3ccd9'; g.fillText('REDES', 98, 15); g.fillText('SERVIDORES', 98, 19); g.fillText('INCIDENTES', 98, 23);
    // Brilho discreto do projetor, sem recompor texturas ou criar objetos por frame.
    R(g, 0, 0, 130, 32, 'rgba(215,239,255,' + (0.035 + Math.sin(sc.t * 1.8) * 0.008) + ')');
    return caixaTela(T, 100, T + 1, 230, 4, 38);
  }
  function fecharProjecaoDataLab() {
    if (painelDataLab && painelDataLab.open) painelDataLab.close();
    if (jogoDataLab) { jogoDataLab.locked = false; jogoDataLab = null; }
  }
  function abrirProjecaoDataLab(game) {
    if (!painelDataLab) {
      const estilo = document.createElement('style');
      estilo.textContent = '.aula-datalab{box-sizing:border-box;width:min(1000px,94vw);max-height:92dvh;overflow:auto;padding:16px;border:1px solid #46506b;border-radius:10px;background:#0d1424;color:#e6ecf5;font:14px/1.5 monospace}.aula-datalab::backdrop{background:rgba(0,0,0,.78)}.aula-datalab header{display:flex;align-items:center;gap:12px;justify-content:space-between}.aula-datalab h2{margin:0;color:#3dffa2;font-size:18px}.aula-datalab img{display:block;width:100%;height:auto;margin:12px 0}.aula-datalab a{color:#3dffa2}.aula-datalab button{padding:9px 14px;cursor:pointer;color:#e6ecf5;background:#262f46;border:1px solid #808ba6;border-radius:5px}';
      document.head.appendChild(estilo);
      painelDataLab = document.createElement('dialog');
      painelDataLab.className = 'aula-datalab';
      painelDataLab.setAttribute('aria-labelledby', 'aulaDataLabTitulo');
      painelDataLab.innerHTML = '<header><h2 id="aulaDataLabTitulo">Aula de ADS · DataLab</h2><button type="button" autofocus>Voltar à aula · Esc</button></header>' +
        '<img src="' + PROJECAO_DATALAB + '" width="1280" height="720" alt="Landing oficial do DataLab: datacenter em pixel art, título verde e menu Jogar, Sobre o jogo, Como jogar e Créditos.">' +
        '<p>O professor apresenta o DataLab: construa e opere um datacenter, configure redes e servidores e resolva incidentes.</p>' +
        '<a href="https://www.datalab.app.br/" target="_blank" rel="noopener noreferrer">Visitar o site oficial do DataLab ↗</a>';
      painelDataLab.querySelector('button').onclick = fecharProjecaoDataLab;
      painelDataLab.addEventListener('cancel', (ev) => { ev.preventDefault(); fecharProjecaoDataLab(); });
      painelDataLab.addEventListener('close', () => { if (jogoDataLab) { jogoDataLab.locked = false; jogoDataLab = null; } });
      document.body.appendChild(painelDataLab);
    }
    jogoDataLab = game; game.locked = true; game.keys.clear();
    painelDataLab.showModal();
  }
  // a porta de madeira escura com o visor comprido de vidro; em cima, a placa verde de saída
  function desenharPortaAds(g, sc, e) {
    const K = DL.isoKit, x0 = e.px, x1 = e.px + T, y0 = e.py + 12, y1 = y0 + 4, ym = y1 - 1, Hd = 28;
    const bat = { s: '#6d3a20', e: '#4e2815', t: '#8a4e2d' }, par = { s: S1.cor, e: shade(S1.cor, -0.25), t: shade(S1.cor, 0.38) };
    K.isoT(g, sc);
    K.poly(g, [[x0 + 1, y0, 0], [x1 - 1, y0, 0], [x1 - 1, y0, Hd], [x0 + 1, y0, Hd]], '#17120e');
    const ab = Math.max(0, Math.min(1, e.open || 0)) * 1.35, A = [x0 + 2, ym], at = (k, z) => [A[0] + 12 * k * Math.cos(ab), A[1] - 12 * k * Math.sin(ab), z];
    K.poly(g, [at(0, 0), at(1, 0), at(1, Hd), at(0, Hd)], ab < 0.7 ? '#9a5630' : '#74401f');
    K.poly(g, [at(0.22, 7), at(0.42, 7), at(0.42, 23), at(0.22, 23)], '#dfe6ea', false);
    K.line(g, at(0.34, 21), at(0.28, 11), 'rgba(255,255,255,0.8)');
    K.line(g, at(0.88, 12), at(0.88, 14.5), '#d9dde1', 1);
    K.box(g, x0, y0, x0 + 1.5, y1, 0, Hd + 1.5, bat);
    K.box(g, x1 - 1.5, y0, x1, y1, 0, Hd + 1.5, bat);
    K.box(g, x0, y0, x1, y1, Hd, Hd + 1.5, bat);
    K.box(g, x0, y0, x1, y1, Hd + 1.5, ALT, par);
    const S = (u, z) => [x0 + u, y1, z];
    K.poly(g, [S(0, 41), S(T, 41), S(T, ALT), S(0, ALT)], '#f1f1f0', false);
    K.poly(g, [S(4.5, 32), S(11.5, 32), S(11.5, 36.5), S(4.5, 36.5)], '#2f9a5c', false);          // a placa de saída
    K.poly(g, [S(5.5, 33), S(7, 33), S(7, 35.5), S(5.5, 35.5)], '#ffffff', false);
    K.poly(g, [S(8, 33.8), S(10.6, 33.8), S(10.6, 34.8), S(8, 34.8)], '#ffffff', false);
    return caixaTela(x0, y0, x1, y1, 0, ALT);
  }

  function itens1() {
    const out = [], MAG = '#d81b84', AMA = '#f0b016', AZ = '#1a6fc0';
    out.push(painel('n', 2 * T, T, 2 * T, (g, W) => pintarFundo1(g, W, T)));
    out.push(painel('n', 2 * T, 3 * T, 8 * T, (g, W) => pintarFundo1(g, W, 3 * T)));
    out.push(painel('o', T, S1.y0 * T, S1.y1 * T, pintarEsquerda1));
    out.push({ id: 'ADS-PROJECAO', kind: 'painel', wall: true, solid: false, tx: 1, ty: 8, isoH: 38, isoRect: [T, 100, T + 0.1, 230], drawIso: projetarDataLab, dica: 'Assistir à apresentação do DataLab', ponto: [T + 15, 10 * T] });
    FILEIRAS.forEach((y, k) => {
      out.push({ id: 'ADS-' + k, kind: 'table', variant: 'office', tx: 4, ty: y, tw: 4, drawIso: desenharMesaPreta, isoH: 20 });
      for (let x = 4; x <= 7; x++) { out.push(cadeira(x, y - 1, 'S')); out.push(cadeira(x, y + 1, 'N')); }
    });
    // as cadeiras da ponta, do lado do corredor
    out.push(cadeira(3, FILEIRAS[3], 'L', 4), cadeira(3, FILEIRAS[4], 'L', 4));
    // [fileira, coluna, cor da tela ou null (apagada), costas]
    const NOTES = [
      [0, 4, AMA], [0, 6, null, true], [0, 7, null],
      [1, 4, AZ], [1, 6, AZ], [1, 7, AMA],
      [2, 5, MAG], [2, 7, null],
      [3, 5, null], [3, 6, null, true], [3, 7, null],
      [4, 4, null, true], [4, 5, null], [4, 7, null],
    ];
    for (const [k, x, tela, costas] of NOTES) {
      const y = FILEIRAS[k];
      out.push(sobre('ADS-' + k, 'notebook-ads', x, y, Object.assign({ tela, costas: !!costas, drawIso: desenharNotebook, isoH: 24, glow: tela ? 'rgba(150,170,220,0.03)' : undefined },
        ver('Ver o notebook', tela ? 'Notebook ligado, com o escudo da Serra Dourada na tela.' : 'Notebook do laboratório, com a tela apagada.'), ponto(x * T + 8, costas ? y * T - 12 : y * T + 28))));
    }
    // desafios de ADS nos lugares vagos da 3ª fileira
    out.push(folhaDesafio('ADS-2', 'ads_binario', 4, FILEIRAS[2], 18, 4 * T + 8, FILEIRAS[2] * T + 28));
    out.push(folhaDesafio('ADS-2', 'ads_laco', 6, FILEIRAS[2], 18, 6 * T + 8, FILEIRAS[2] * T + 28));
    // Task 1 ADS (Code Review Rápido) no notebook vago: fileira 0, coluna 5
    out.push(sobre('ADS-0', 'minigame', 5, FILEIRAS[0], Object.assign(
      { id: 'ADS-0-CODEREVIEW', minigameId: 'ads_codereview', tela: '#7ee0a1', costas: false, drawIso: desenharNotebook, isoH: 24, glow: 'rgba(126,224,161,0.08)' },
      ver('Jogar · Code Review Rápido', 'Task de ADS: encontre e corrija os erros escondidos no código.'),
      ponto(5 * T + 8, FILEIRAS[0] * T + 28),
    )));
    out.push(sobre('ADS-2', 'caixa-ads', 4, FILEIRAS[2], ponto(4 * T - 8, FILEIRAS[2] * T + 8)));
    out.push(sobre('ADS-4', 'copo', 6, FILEIRAS[4]));
    // Task 3 ADS (Fluxograma lógico, minigames/ads-fluxograma.js) no notebook vago: fileira 3, coluna 4 (tela laranja)
    out.push(sobre('ADS-3', 'minigame', 4, FILEIRAS[3], Object.assign(
      { id: 'ADS-3-FLUXOGRAMA', minigameId: 'ads_fluxograma', tela: '#ec7a1c', costas: false, drawIso: desenharNotebook, isoH: 24, glow: 'rgba(236,122,28,0.08)' },
      ver('Jogar · Fluxograma lógico', 'Task de ADS: monte o fluxograma arrastando os blocos e faça a energia chegar ao fim.'),
      ponto(4 * T + 8, FILEIRAS[3] * T + 28),
    )));
    // minigame "Caça ao Phishing" (phishing/game.js): o totem com o "!" no meio da parede da esquerda, depois da
    // projeção do DataLab (o portal do DataLab fica no chão em (2,17): longe o bastante para o E não confundir)
    const mgPhish = DL.Minigames && DL.Minigames.ads_phishing;
    out.push(Object.assign({ id: 'ADS-PHISHING', kind: 'minigame', minigameId: 'ads_phishing', tx: 1, ty: 15, solid: true, drawIso: desenharTotemPhishing, isoH: 40 },
      ver('Jogar · ' + (mgPhish ? mgPhish.titulo : 'Caça ao Phishing'), 'Task de ADS: confie nas mensagens verdadeiras e reporte os golpes.'),
      ponto(2 * T + 8, 15 * T + 8)));
    out.push({ kind: 'ponto', solid: false, wall: true, tx: 1, ty: 4, drawIso: () => null, dica: 'Ler os avisos', texto: 'Quadro de avisos da sala de ADS.', ponto: [T + 10, 4.5 * T] });
    out.push({ id: 'PORTA', kind: 'porta', sala: 1, tx: S1.porta, ty: 1, solid: false, drawIso: desenharPortaAds, isoRect: [S1.porta * T, T + 12, S1.porta * T + T, 2 * T], isoH: 48, to: 'faculdade', toSpawn: F.VOLTA[1], ponto: [S1.porta * T + 8, 2 * T + 8] });
    return out;
  }

  /* ================================================================== */
  /* Sala 2                                                              */
  /* ================================================================== */
  // mapa: colunas 1 a 16; linhas 1 a 8; a porta fica na parede da frente
  const S2 = { W: 18, H: 10, porta: 8, azul: '#0c5c74', amarelo: '#c6a034', azulejo: '#e4e6e9' };
  const BANCADAS = [4, 7, 10, 13]; // coluna de cada bancada (linhas 1 a 5)
  const FAIXA = 23;                // até esta linha a parede é colorida; para baixo, azulejo branco

  // os ícones da parede azul-petróleo (7 × 7) e a cor da bolinha de cada um, na ordem da foto
  const ICONES = [
    ['#1f9b98', ['.....x.', '....x.x', '..xx.x.', '.x.x.x.', '.xxx...', 'x.x....', '.x.....']],  // articulação
    ['#0a4a5f', ['..x.x..', '.xx.x.x', '.xx.x.x', 'x.xxxxx', 'xxxxxx.', '.xxxx..', '..xx...']],  // mão
    ['#2f80e8', ['...xx..', '..x.xx.', '.xxxx.x', 'x.x...x', 'x..x..x', '.x...x.', '..xxx..']],  // coração
    ['#c4962a', ['xx...xx', 'xx...xx', 'xxx.xxx', '.xx.xx.', '.xx.xx.', '.xx.xx.', '.xx.xx.']],  // pés
    ['#1f9b98', ['.xx.xx.', 'x..x..x', 'x..x..x', 'xxx.xxx', '.x.x.x.', '..x.x..', '...x...']],  // batimento
    ['#0a4a5f', ['.......', '..xxxx.', '.x.x.xx', 'xx.xx.x', 'x.x..xx', '.xxxxx.', '....x..']],  // cérebro
    ['#0a4a5f', ['..x....', '..x.xx.', '..xx..x', '.x....x', 'x....x.', 'x.xxx..', '.x.....']],  // estômago
    ['#2f80e8', ['.x.x.x.', '.......', '..xxx..', '.x.x.x.', 'x.xxx.x', '.x.x.x.', '..xxx..']],  // olho
    ['#c4962a', ['...x...', '...x...', '.xxxxx.', 'xx.x.xx', 'x.x.x.x', 'x.x.x.x', 'xx...xx']],  // pulmões
  ];
  function azulejos(g, W, esc) {
    R(g, 0, FAIXA, W, ALT - FAIXA, shade(S2.azulejo, -esc));
    for (let x = 0; x < W; x += 24) R(g, x, FAIXA, 1, ALT - FAIXA, shade(S2.azulejo, -esc - 0.05));
    R(g, 0, FAIXA + 10, W, 1, shade(S2.azulejo, -esc - 0.05));
    R(g, 0, FAIXA, W, 1, 'rgba(255,255,255,0.5)');
  }
  function pintarFundo2(g, W) {
    azulejos(g, W, 0);
    R(g, 0, 0, W, FAIXA, S2.azul);
    // as linhas de impressão digital
    const cs = []; for (let i = 0; i < 9; i++) cs.push([i * 32 + hash(i * 7 + 2) * 14, 4 + hash(i * 11 + 5) * 16]);
    for (let y = 4; y < FAIXA; y++) for (let x = 0; x < W; x++) {
      let m = 1e9;
      for (const [a, b] of cs) m = Math.min(m, Math.hypot((x - a) * 0.8, (y - b) * 1.3) + 1.2 * Math.sin(x * 0.23 + y * 0.4));
      if (Math.floor(m + 40) % 3 === 0) R(g, x, y, 1, 1, '#146d86');
    }
    for (let k = 0, x = 12; x < W - 6; k++, x += 18) {
      const [cor, des] = ICONES[k % ICONES.length], cy = 13;
      for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) if (dx * dx + dy * dy <= 38) R(g, x + dx, cy + dy, 1, 1, cor);
      des.forEach((l, j) => { for (let i = 0; i < 7; i++) if (l[i] === 'x') R(g, x - 3 + i, cy - 3 + j, 1, 1, '#eef6f6'); });
    }
    R(g, 34, 5, 12, 1, 'rgba(255,255,255,0.35)'); R(g, 150, 5, 12, 1, 'rgba(255,255,255,0.25)'); // reflexo das lâmpadas
    R(g, 201, 3, 2, ALT - 3, '#9ba1a6'); R(g, 203, 3, 1, ALT - 3, '#6d7379');                    // o cano
    sombraParede(g, W, 0.12);
    forro(g, W);
  }
  // letras 5 × 7 da frase da parede amarela (com contorno de sombra)
  const LETRAS = {
    P: ['1110', '1001', '1001', '1110', '1000', '1000', '1000'], r: ['0000', '0000', '1011', '1100', '1000', '1000', '1000'],
    á: ['0010', '0100', '0110', '0001', '0111', '1001', '0111'], t: ['0100', '0100', '1110', '0100', '0100', '0100', '0011'],
    i: ['1', '0', '1', '1', '1', '1', '1'], c: ['0000', '0000', '0111', '1000', '1000', '1000', '0111'],
    a: ['0000', '0000', '0110', '0001', '0111', '1001', '0111'], s: ['0000', '0000', '0111', '1000', '0110', '0001', '1110'],
    2: ['0110', '1001', '0001', '0010', '0100', '1000', '1111'],
  };
  function frase(g, s, x, y, cor) {
    for (const ch of s) {
      const l = LETRAS[ch];
      if (l) l.forEach((ln, j) => { for (let i = 0; i < ln.length; i++) if (ln[i] === '1') R(g, x + i, y + j, 1, 1, cor); });
      x += l ? l[0].length + 1 : 3;
    }
  }
  const NOME_PAREDE = 'Práticas 2'; // (na foto só aparece o fim do nome: "…cas 2")
  function pintarEsquerda2(g, W) {
    azulejos(g, W, 0.06);
    R(g, 0, 0, W, FAIXA, S2.amarelo);
    frase(g, NOME_PAREDE, 43, 13, '#9c7c1f'); frase(g, NOME_PAREDE, 42, 12, '#f3f1ea');
    arSplit(g, 10, 5, 28); arSplit(g, W - 36, 5, 28);
    // (à esquerda as tomadas; perto das pias, o papel-toalha e os saboneteiros)
    for (const x of [12, 30, 48]) tomada(g, x, 24);
    R(g, W - 42, 21, 8, 6, '#f7f8f8'); R(g, W - 42, 26, 8, 1, '#aeb3b7'); R(g, W - 40, 25, 4, 1, '#d5d8da');
    for (const x of [W - 31, W - 12]) { R(g, x, 21, 4, 6, '#f7f8f8'); R(g, x, 26, 4, 1, '#aeb3b7'); R(g, x + 1, 22, 2, 1, '#a9b0b5'); }
    sombraParede(g, W, 0.16);
    R(g, 0, 0, W, ALT, 'rgba(0,0,0,0.04)');
    forro(g, W);
  }

  function itens2() {
    const out = [];
    out.push(painel('n', T, T, 17 * T, pintarFundo2));
    out.push(painel('o', T, T, 9 * T, pintarEsquerda2));
    out.push(Object.assign({ id: 'PIA', kind: 'balcao-pia', tx: 1, ty: 1, th: 7, drawIso: desenharBalcaoPia, isoH: 24 }, ver('Usar a pia', 'Lavar bem as mãos antes e depois da aula prática!'), ponto(2 * T + 8, 2 * T)));
    BANCADAS.forEach((x, k) => {
      out.push({ id: 'LAB-' + k, kind: 'table', variant: 'standing', tx: x, ty: 1, th: 5, drawIso: desenharBancada, isoH: 24 });
      for (let y = 2; y <= 5; y++) { out.push(banco(x - 1, y, 'L')); out.push(banco(x + 1, y, 'O')); }
    });
    // a mesinha mais baixa na ponta da primeira bancada
    out.push({ id: 'LAB-BAIXA', kind: 'table', variant: 'office', tx: BANCADAS[0], ty: 6, drawIso: desenharBancada, isoH: 18 });
    const M = (k, kind, y, dica, texto, anatomiaId) => {
      const dados = Object.assign(ver(dica, texto), ponto(BANCADAS[k] * T + 27, y * T + 8));
      if (anatomiaId) dados.anatomiaId = anatomiaId;
      out.push(sobre('LAB-' + k, kind, BANCADAS[k], y, dados));
    };
    M(1, 'm-olho', 1, 'Ver o olho', 'Modelo didático do olho humano; interaja para ver um corte ilustrado e identificar suas estruturas.', 'olho');
    M(1, 'm-cranio', 2, 'Ver o crânio', 'Modelo de crânio, com um músculo da mastigação em vermelho.');
    M(1, 'm-musculo', 3, 'Ver a cabeça', 'Modelo dos músculos da cabeça e do cérebro.');
    M(1, 'm-coracao', 4, 'Ver o coração', 'Modelo de coração humano, ampliado.');
    M(1, 'm-figado', 5, 'Ver o fígado', 'Modelo de fígado.');
    M(2, 'm-mao', 1, 'Ver a mão', 'Modelo dos músculos da mão.');
    M(2, 'm-braco', 2, 'Ver o braço', 'Modelo dos músculos do braço.');
    M(2, 'm-osso', 3, 'Ver os ossos humanos', 'Modelo didático do esqueleto humano; interaja para ver a ilustração e identificar os principais ossos.', 'ossos-humanos');
    M(2, 'm-torso', 5, 'Ver o torso', 'Torso de anatomia: metade músculos, metade pele.');
    M(3, 'm-cabeca', 2, 'Ver a cabeça', 'Modelo de cabeça.');
    M(3, 'm-pe', 4, 'Ver o pé', 'Modelo dos músculos do pé.');
    M(3, 'm-cerebro', 1, 'Ver o cérebro', 'Modelo didático do cérebro humano; interaja para ver uma ilustração e conhecer suas principais regiões.', 'cerebro');
    // desafios de Fisioterapia na primeira bancada (vazia)
    out.push(folhaDesafio('LAB-0', 'fisio_karvonen', BANCADAS[0], 2, 22, BANCADAS[0] * T + 27, 2 * T + 8));
    out.push(folhaDesafio('LAB-0', 'fisio_adm', BANCADAS[0], 4, 22, BANCADAS[0] * T + 27, 4 * T + 8));
    // armários no fim da sala, com modelos em cima
    const rArm = [16 * T, T, 17 * T, 6 * T];
    out.push({ id: 'ARMARIO', kind: 'table', variant: 'standing', tx: 16, ty: 1, th: 5, drawIso: desenharArmario, isoRect: rArm, isoH: 24 });
    [['m-corpo', 1, 'Ver o corpo', 'Modelo pequeno dos músculos do corpo inteiro.'], ['m-pelve', 3, 'Ver a pelve', 'Modelo de pelve em corte.'], ['m-pescoco', 5, 'Ver o pescoço', 'Modelo de cabeça e pescoço em corte.']].forEach(([kind, y, d, t]) =>
      out.push(sobre('ARMARIO', kind, 16, y, Object.assign({ sobe: Z_ARM - 17 }, ver(d, t), ponto(16 * T - 8, y * T + 8)))));
    // a mesa do professor e a cadeira
    out.push(Object.assign({ id: 'PROF', kind: 'table', variant: 'office', tx: 13, ty: 7, th: 2, drawIso: desenharMesaProf, isoH: 18 }, ver('Ver a mesa do professor', 'O controle do projetor e o cabo HDMI.'), ponto(13 * T - 6, 8 * T)));
    out.push(assento('cadeira-preta', 14, 7, 'O', 2, 5.5));
    out.push({ id: 'PORTA', kind: 'porta', front: true, sala: 2, tx: S2.porta, ty: 9, solid: false, drawIso: F.desenharPorta, isoRect: [S2.porta * T, 9 * T, S2.porta * T + T, 9 * T + 4], isoH: 36, to: 'faculdade', toSpawn: F.VOLTA[2], ponto: [S2.porta * T + 8, 9 * T - 6] });
    return out;
  }

  /* ================================================================== */
  /* Sala 3 · Laboratório de engenharia                                  */
  /* ================================================================== */
  const S3 = { W: 18, H: 10, porta: 8 };
  function pintarFundo3(g, W) {
    R(g, 0, 0, W, ALT, '#bb7655');
    for (let x = 0; x < W; x += 4) {
      R(g, x, 4, 1, ALT - 18, '#98583e');
      R(g, x + 1, 4, 1, ALT - 18, '#cf8c68');
    }
    R(g, 0, ALT - 13, W, 13, '#ececea');
    R(g, 0, ALT - 14, W, 1, '#d4d3cf');
    g.save();
    const selos = [
      ['#08788c', 4.2, 0], ['#086b83', 4.5, 2], ['#73377f', 4.9, 3],
      ['#9d3e25', 5.1, 3], ['#08788c', 5.3, 0], ['#086b83', 5.5, 1],
      ['#73377f', 5.8, 3], ['#9d3e25', 6, 1], ['#08788c', 6.2, 2],
      ['#086b83', 6.4, 0], ['#08788c', 6.6, 2],
    ];
    for (let i = 0; i < selos.length; i++) {
      const [cor, r, icone] = selos[i], x = 12 + i * 26.4, y = 18;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fillStyle = cor;
      g.fill();
      g.strokeStyle = 'rgba(238,242,238,0.78)';
      g.lineWidth = 0.55;
      g.stroke();
      g.strokeStyle = 'rgba(238,242,238,0.92)';
      g.fillStyle = 'rgba(238,242,238,0.92)';
      g.lineWidth = 0.75;
      if (icone === 0) {
        g.beginPath();
        g.moveTo(x - r * 0.22, y - r * 0.58); g.lineTo(x + r * 0.22, y - r * 0.58);
        g.lineTo(x + r * 0.22, y - r * 0.16); g.lineTo(x + r * 0.48, y + r * 0.45);
        g.lineTo(x - r * 0.48, y + r * 0.45); g.lineTo(x - r * 0.22, y - r * 0.16);
        g.closePath(); g.stroke();
        g.beginPath(); g.moveTo(x - r * 0.3, y + r * 0.12); g.lineTo(x + r * 0.3, y + r * 0.12); g.stroke();
      } else if (icone === 1) {
        g.beginPath();
        g.moveTo(x - r * 0.5, y + r * 0.4); g.lineTo(x + r * 0.45, y + r * 0.4);
        g.lineTo(x + r * 0.45, y + r * 0.1); g.lineTo(x - r * 0.18, y + r * 0.1);
        g.lineTo(x - r * 0.18, y - r * 0.12); g.lineTo(x + r * 0.24, y - r * 0.55);
        g.stroke();
        g.beginPath(); g.arc(x + r * 0.24, y - r * 0.55, r * 0.14, 0, Math.PI * 2); g.fill();
      } else {
        const n = icone === 3 ? 6 : 3;
        const nodes = Array.from({ length: n }, (_, j) => {
          const a = -Math.PI / 2 + j * Math.PI * 2 / n, d = r * 0.42;
          return [Math.cos(a) * d, Math.sin(a) * d];
        });
        g.beginPath();
        nodes.forEach(([dx, dy], j) => {
          if (j === 0) g.moveTo(x + dx, y + dy);
          else g.lineTo(x + dx, y + dy);
        });
        g.closePath(); g.stroke();
        nodes.forEach(([dx, dy]) => {
          g.beginPath(); g.arc(x + dx, y + dy, r * 0.09, 0, Math.PI * 2); g.fill();
        });
      }
    }
    g.restore();
    forro(g, W);
  }
  function pintarLado3(g, W) {
    R(g, 0, 0, W, ALT, '#d57a22');
    for (let x = 8; x < W; x += 32) R(g, x, 8, 1, ALT - 24, '#bc681d');
    R(g, 0, ALT - 13, W, 13, '#ececea');
    arSplit(g, 7, 6, 30);
    arSplit(g, W - 37, 6, 30);
    g.save();
    g.fillStyle = 'rgba(248,238,224,0.92)';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 7px Arial, sans-serif';
    g.fillText('Espaço de', W / 2, 18);
    g.font = 'bold 8px Arial, sans-serif';
    g.fillText('Práticas 3', W / 2, 28);
    g.restore();
    forro(g, W);
  }
  function pintarFundo4(g, W) {
    const rodape = ALT - 14;
    R(g, 0, 0, W, ALT, '#d2cf9d');
    for (let x = 4; x < W; x += 6) {
      g.strokeStyle = x % 3 ? 'rgba(126,119,72,0.2)' : 'rgba(255,255,220,0.28)';
      g.lineWidth = 0.6;
      g.beginPath();
      g.moveTo(x, 4);
      g.bezierCurveTo(x + 2, 10, x - 1, 18, x + 1, rodape);
      g.stroke();
    }
    R(g, 0, rodape, W, ALT - rodape, '#f4f4f1');
    R(g, 0, rodape, W, 1, '#d0d1cb');
    for (let x = 0; x < W; x += 16) R(g, x, rodape + 1, 1, ALT - rodape - 1, '#e1e2de');
    for (let y = rodape + 7; y < ALT; y += 7) R(g, 0, y, W, 1, '#e1e2de');
    const cores = ['#08788c', '#2051b4', '#9d7829', '#b64d32', '#184f77', '#996d1e'];
    for (let i = 0; i < 11; i++) {
      const x = 12 + i * (W - 24) / 10, y = 14, r = 4.2;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
      g.fillStyle = cores[i % cores.length]; g.fill();
      g.strokeStyle = 'rgba(250,248,232,0.9)'; g.lineWidth = 0.7; g.stroke();
      g.strokeStyle = 'rgba(250,248,232,0.95)'; g.lineWidth = 0.65;
      if (i % 3 === 0) {
        g.beginPath(); g.ellipse(x, y, 2.5, 1.1, -0.5, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.ellipse(x, y, 1.1, 2.5, 0.5, 0, Math.PI * 2); g.stroke();
      } else if (i % 3 === 1) {
        g.beginPath(); g.moveTo(x - 2, y + 2); g.lineTo(x + 1, y - 2); g.lineTo(x + 3, y - 2); g.stroke();
        g.beginPath(); g.arc(x + 1, y - 2, 0.8, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.moveTo(x - 2, y + 2); g.lineTo(x + 2, y + 2); g.stroke();
      } else {
        g.beginPath(); g.moveTo(x - 2, y - 1); g.lineTo(x, y - 2); g.lineTo(x + 2, y - 1);
        g.lineTo(x + 2, y + 1); g.lineTo(x, y + 2); g.lineTo(x - 2, y + 1); g.closePath(); g.stroke();
        g.beginPath(); g.arc(x, y, 0.6, 0, Math.PI * 2); g.fillStyle = '#fff9e8'; g.fill();
      }
    }
    forro(g, W);
  }
  function pintarLado4(g, W) {
    const rodape = ALT - 14;
    R(g, 0, 0, W, ALT, '#b69525');
    for (let x = 7; x < W; x += 14) R(g, x, 5, 1, rodape - 5, 'rgba(116,88,18,0.22)');
    R(g, 0, rodape, W, ALT - rodape, '#f4f4f1');
    R(g, 0, rodape, W, 1, '#d0d1cb');
    for (let y = rodape + 7; y < ALT; y += 7) R(g, 0, y, W, 1, '#e1e2de');
    for (let x = 0; x < W; x += 16) R(g, x, rodape + 1, 1, ALT - rodape - 1, '#e1e2de');
    g.save();
    g.fillStyle = '#f1e8c1';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 6px Arial, sans-serif';
    g.fillText('Espaço de', 40, 19);
    g.font = 'bold 7px Arial, sans-serif';
    g.fillText('Práticas 4', 40, 27);
    g.restore();
    arSplit(g, W - 39, 6, 32);
    forro(g, W);
  }
  function desenharEquipamento3(g, sc, e) {
    const K = DL.isoKit, x = e.px + 8, y = e.py + 8, Z = DL.isoSurfaceTop(e.host);
    const branco = { s: '#c4c9cc', e: '#a5aaad', t: '#edf0f1' };
    K.isoT(g, sc);
    if (e.variant === 'centrifuga') {
      K.box(g, x - 7, y - 5, x + 7, y + 5, Z, Z + 8, branco);
      K.box(g, x - 7, y - 5, x + 7, y + 5, Z + 8, Z + 10, { s: '#542574', e: '#39184f', t: '#7d42a0' });
      K.box(g, x - 5, y - 4, x + 5, y + 4, Z + 10, Z + 12, { s: '#603080', e: '#49205f', t: '#8b54a9' });
      K.poly(g, [[x - 4, y + 5, Z + 2], [x + 3, y + 5, Z + 2], [x + 3, y + 5, Z + 6], [x - 4, y + 5, Z + 6]], '#342b37', false);
      K.line(g, [x - 2, y + 5.2, Z + 4], [x + 1, y + 5.2, Z + 4], '#d6c6df');
      return caixaTela(x - 8, y - 6, x + 8, y + 7, Z, Z + 12);
    }
    if (e.variant === 'autoclave') {
      K.box(g, x - 7, y - 7, x + 7, y + 7, Z, Z + 15, branco);
      K.box(g, x - 5, y - 7.5, x + 4, y - 6.5, Z + 3, Z + 12, { s: '#d7dcde', e: '#b5bcc0', t: '#f5f6f5' });
      K.box(g, x + 4, y - 6, x + 6, y - 3, Z + 7, Z + 12, { s: '#353b40', e: '#252a2e', t: '#5d666b' });
      K.poly(g, [[x - 3, y - 7.6, Z + 4], [x + 2, y - 7.6, Z + 4], [x + 2, y - 7.6, Z + 6], [x - 3, y - 7.6, Z + 6]], '#1887a0', false);
      K.line(g, [x - 3, y - 7.7, Z + 10], [x + 2, y - 7.7, Z + 10], '#9ba4a7');
      return caixaTela(x - 8, y - 8, x + 8, y + 8, Z, Z + 15);
    }
    if (e.variant === 'proveta') {
      const alturas = [8, 12, 17];
      alturas.forEach((h, i) => {
        const cx = x - 5 + i * 5;
        K.box(g, cx - 2, y - 1, cx + 2, y + 2, Z, Z + 2, { s: '#075eaa', e: '#064b90', t: '#1685d0' });
        K.box(g, cx - 1, y, cx + 1, y + 1, Z + 2, Z + h, { s: '#9ab7bf', e: '#76949d', t: 'rgba(223,241,245,0.78)' });
        K.line(g, [cx - 0.5, y + 1.1, Z + h - 2], [cx + 0.5, y + 1.1, Z + h - 2], '#e8f4f5');
        for (let mark = 4; mark < h - 1; mark += 3) K.line(g, [cx - 0.8, y + 1.1, Z + mark], [cx + 0.5, y + 1.1, Z + mark], '#d9e8e9');
      });
      return caixaTela(x - 9, y - 2, x + 9, y + 3, Z, Z + 18);
    }
    if (e.variant === 'pipeta') {
      for (let i = 0; i < 3; i++) {
        const yy = y - 3 + i * 3, z = Z + 2 + i * 0.5;
        K.box(g, x - 7, yy - 0.7, x - 3, yy + 0.7, z, z + 1.8, { s: '#087f77', e: '#06665f', t: '#29b7a4' });
        K.box(g, x - 3, yy - 0.5, x + 5, yy + 0.5, z, z + 1.2, { s: '#c8cdd0', e: '#aeb4b8', t: '#f4f5f4' });
        K.box(g, x + 5, yy - 0.25, x + 8, yy + 0.25, z + 0.4, z + 1, { s: '#abb3b8', e: '#8c969c', t: '#e5e9e9' });
      }
      K.box(g, x - 6, y - 4, x - 5, y + 4, Z, Z + 2, { s: '#33383c', e: '#25292c', t: '#555b5e' });
      K.box(g, x + 6, y - 4, x + 7, y + 4, Z, Z + 2, { s: '#33383c', e: '#25292c', t: '#555b5e' });
      return caixaTela(x - 9, y - 5, x + 9, y + 5, Z, Z + 5);
    }
    if (e.variant === 'balanca') {
      K.box(g, x - 7, y - 5, x + 7, y + 5, Z, Z + 4, branco);
      K.box(g, x - 5, y - 4, x + 5, y + 3, Z + 4, Z + 5, { s: '#b4b8bb', e: '#92999d', t: '#e5e7e7' });
      K.box(g, x - 4, y + 3.5, x + 4, y + 4.5, Z + 1, Z + 3, { s: '#42494e', e: '#30363a', t: '#566168' });
      K.poly(g, [[x - 2, y + 4.6, Z + 1.5], [x + 2, y + 4.6, Z + 1.5], [x + 2, y + 4.6, Z + 2.5], [x - 2, y + 4.6, Z + 2.5]], '#7fd4d9', false);
      return caixaTela(x - 8, y - 6, x + 8, y + 6, Z, Z + 5);
    }
    if (e.variant === 'rack') {
      K.box(g, x - 7, y - 4, x + 7, y + 4, Z, Z + 2, { s: '#07539a', e: '#06447f', t: '#147ac4' });
      for (let i = -5; i <= 5; i += 2) {
        K.box(g, x + i - 0.5, y - 3, x + i + 0.5, y + 3, Z + 2, Z + 6, { s: '#b5dce2', e: '#87b8c2', t: '#e2f2f3' });
        K.line(g, [x + i, y - 2.8, Z + 6], [x + i, y + 2.8, Z + 6], '#e8f3f4');
      }
      return caixaTela(x - 8, y - 5, x + 8, y + 5, Z, Z + 6);
    }
    K.box(g, x - 6, y - 4, x + 6, y + 4, Z, Z + 10, branco);
    K.box(g, x - 5, y - 5, x + 5, y - 4, Z + 10, Z + 13, { s: '#92999d', e: '#7b8286', t: '#d8dfe2' });
    K.poly(g, [[x - 3, y - 4.5, Z + 11], [x + 3, y - 4.5, Z + 11], [x + 3, y - 4.5, Z + 12.5], [x - 3, y - 4.5, Z + 12.5]], '#087d96', false);
    K.line(g, [x - 4, y + 2, Z + 10.1], [x + 4, y + 2, Z + 10.1], '#f8f8f6');
    return caixaTela(x - 6, y - 5, x + 6, y + 4, Z, Z + 13);
  }
  function desenharBancadaMicro(g, sc, e) {
    const K = DL.isoKit, x0 = e.px + 1, x1 = e.px + (e.tw || 1) * T - 1;
    const y0 = e.py + 1, y1 = e.py + (e.th || 1) * T - 1, Z = DL.isoSurfaceTop(e);
    const metal = { s: '#4d555b', e: '#343b40', t: '#68727a' };
    K.isoT(g, sc);
    if (e.axis === 'y') {
      for (let y = y0 + 4; y < y1 - 2; y += 3 * T) {
        K.box(g, x0 + 1, y, x0 + 3, y + 2, 0, Z - 2, metal);
        K.box(g, x1 - 3, y, x1 - 1, y + 2, 0, Z - 2, metal);
        K.box(g, x0 + 3, y + 0.5, x1 - 3, y + 1.5, 4, 5, metal);
      }
      K.box(g, x0 + 1, y0 + 1, x0 + 3, y0 + 3, 0, Z - 2, metal);
      K.box(g, x1 - 3, y0 + 1, x1 - 1, y0 + 3, 0, Z - 2, metal);
      K.box(g, x0 + 1, y1 - 3, x0 + 3, y1 - 1, 0, Z - 2, metal);
      K.box(g, x1 - 3, y1 - 3, x1 - 1, y1 - 1, 0, Z - 2, metal);
    } else {
      for (let x = x0 + 4; x < x1 - 2; x += 3 * T) {
        K.box(g, x, y0 + 1, x + 2, y0 + 3, 0, Z - 2, metal);
        K.box(g, x, y1 - 3, x + 2, y1 - 1, 0, Z - 2, metal);
        K.box(g, x + 1, y0 + 2, x + 2, y1 - 2, 4, 5, metal);
      }
    }
    K.box(g, x0 + 2, y0 + 2, x1 - 2, y1 - 2, Z - 4, Z - 2, metal);
    granitoEm(g, sc, x0, y0, x1, y1, Z - 2, Z);
    return caixaTela(x0, y0, x1, y1, 0, Z);
  }
  function desenharMicroscopio(g, sc, e) {
    const K = DL.isoKit, x = e.px + 8, y = e.py + 8, Z = DL.isoSurfaceTop(e.host);
    const branco = { s: '#c7ccd0', e: '#9fa6aa', t: '#f5f6f5' };
    const preto = { s: '#22262a', e: '#111417', t: '#41474c' };
    K.isoT(g, sc);
    K.box(g, x - 5, y + 3, x + 5, y + 6, Z, Z + 1.5, preto);
    K.box(g, x - 3, y - 2, x + 4, y + 1, Z + 5, Z + 6, preto);
    K.poly(g, [[x - 3, y + 4, Z + 1], [x - 1, y - 3, Z + 9], [x + 1, y - 4, Z + 10], [x + 3, y - 2, Z + 8], [x + 1, y + 4, Z + 2]], '#e6e9e9', false);
    K.box(g, x - 2, y - 5, x + 3, y - 3, Z + 8, Z + 11, branco);
    K.box(g, x - 4, y - 7, x - 1, y - 5, Z + 10, Z + 12, preto);
    K.box(g, x + 1, y - 7, x + 4, y - 5, Z + 10, Z + 12, preto);
    K.box(g, x - 3, y - 2, x - 1, y, Z + 4, Z + 7, preto);
    K.box(g, x + 2, y - 3, x + 4, y - 1, Z + 4, Z + 7, { s: '#30353a', e: '#202428', t: '#596168' });
    K.box(g, x + 3, y - 2, x + 5, y + 1, Z + 6, Z + 8, preto);
    K.box(g, x - 4, y - 1, x - 2, y + 1, Z + 6, Z + 7, { s: '#444a4f', e: '#30353a', t: '#686f74' });
    if (e.covered) {
      K.poly(g, [[x - 7, y - 7, Z + 1], [x - 4, y - 9, Z + 14], [x + 3, y - 9, Z + 14], [x + 7, y - 6, Z + 1]], 'rgba(244,247,247,0.5)', false);
      K.poly(g, [[x - 7, y - 7, Z + 1], [x + 7, y - 6, Z + 1], [x + 6, y + 6, Z + 1], [x - 6, y + 6, Z + 1]], 'rgba(238,244,246,0.38)', false);
      K.line(g, [x - 4, y - 9, Z + 13], [x - 5, y + 4, Z + 1], 'rgba(255,255,255,0.8)');
      K.line(g, [x + 3, y - 9, Z + 13], [x + 5, y + 3, Z + 1], 'rgba(255,255,255,0.75)');
    }
    return caixaTela(x - 8, y - 9, x + 8, y + 7, Z, Z + 15);
  }
  function desenharPreviaEquipamento(canvas, item, nome) {
    const g = canvas.getContext('2d');
    if (!g || typeof item.drawIso !== 'function') throw new Error('Ilustração do equipamento indisponível.');
    const w = canvas.width, h = canvas.height, S = item.kind === 'microscopio' ? 6 : 4;
    const preview = Object.assign({}, item, { px: 32, py: 32 });
    const Z = DL.isoSurfaceTop(item.host);
    const altura = item.kind === 'microscopio' ? 15 : ({
      centrifuga: 12, autoclave: 15, proveta: 18, pipeta: 5, balanca: 5, rack: 6, analisador: 13,
    }[item.variant] || 18);
    const x = preview.px + 8, y = preview.py + 8;
    const centerX = x - y, centerY = (x + y) / 2 - Z - altura / 2;
    const sc = { S, ox: S * centerX - w / 2, oy: S * centerY - h / 2 };
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#080d13';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.beginPath();
    g.ellipse(w / 2, h * 0.79, 45, 7, 0, 0, Math.PI * 2);
    g.fill();
    g.save();
    item.drawIso(g, sc, preview);
    g.restore();
    canvas.setAttribute('aria-label', 'Ilustração do equipamento: ' + nome);
  }
  const LAMINAS = [
    { nome: 'Cocos em colônia', tipo: 'cocos', fundo: '#f0eafa', borda: '#b3a3d8', cores: ['#6b3ca8', '#8e56c0', '#4f378b'], quantidade: 105,
      descricao: 'Campo ilustrativo com pequenos cocos agrupados. As formas oscilam suavemente para representar movimento.' },
    { nome: 'Bacilos', tipo: 'bacilos', fundo: '#eaf5f2', borda: '#9ac6bd', cores: ['#237d79', '#46a18e', '#225d70'], quantidade: 72,
      descricao: 'Bacilos esquemáticos em diferentes orientações, com deslocamento e rotação contínuos.' },
    { nome: 'Espirilos', tipo: 'espirilos', fundo: '#f5f0e7', borda: '#d3b98d', cores: ['#a65d28', '#c07a39', '#75502f'], quantidade: 48,
      descricao: 'Formas espiraladas abstratas atravessam o campo em trajetórias curtas e animadas.' },
    { nome: 'Amostra mista', tipo: 'mista', fundo: '#eaf0f6', borda: '#9bb7cb', cores: ['#6844a2', '#27858d', '#a85b42'], quantidade: 88,
      descricao: 'Composição original de formas arredondadas, alongadas e espiraladas em movimento.' },
  ];
  let quadroMicroscopio = 0;
  function gerarLamina(id) {
    const perfil = LAMINAS[(id - 1) % LAMINAS.length];
    let estado = Math.imul(id + 1, 0x45d9f3b) >>> 0;
    const aleatorio = () => { estado = (Math.imul(estado, 1664525) + 1013904223) >>> 0; return estado / 4294967296; };
    const celulas = [];
    for (let i = 0; i < perfil.quantidade; i++) {
      const angulo = aleatorio() * Math.PI * 2, distancia = Math.sqrt(aleatorio()) * 0.9;
      const tipo = perfil.tipo === 'mista' ? ['cocos', 'bacilos', 'espirilos'][Math.floor(aleatorio() * 3)] : perfil.tipo;
      celulas.push({
        x: Math.cos(angulo) * distancia, y: Math.sin(angulo) * distancia,
        fase: aleatorio() * Math.PI * 2, angulo: aleatorio() * Math.PI * 2,
        velocidade: 0.45 + aleatorio() * 1.2, deriva: 1.5 + aleatorio() * 3.5,
        tamanho: 1.8 + aleatorio() * 2.8, tipo, cor: perfil.cores[i % perfil.cores.length],
        grupo: 3 + Math.floor(aleatorio() * 4),
      });
    }
    return { perfil, celulas, id };
  }
  function desenharLamina(canvas, lamina, tempo) {
    const g = canvas.getContext('2d'), w = canvas.width, h = canvas.height, cx = w / 2, cy = h / 2, raio = Math.min(w, h) * 0.455;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#05070c'; g.fillRect(0, 0, w, h);
    g.save();
    g.beginPath(); g.arc(cx, cy, raio, 0, Math.PI * 2); g.clip();
    const fundo = g.createRadialGradient(cx, cy, raio * 0.12, cx, cy, raio);
    fundo.addColorStop(0, '#ffffff'); fundo.addColorStop(1, lamina.perfil.fundo);
    g.fillStyle = fundo; g.fillRect(cx - raio, cy - raio, raio * 2, raio * 2);
    g.globalAlpha = 0.16; g.fillStyle = lamina.perfil.borda;
    for (let i = 0; i < 80; i++) {
      const x = ((i * 73 + lamina.id * 31) % 997) / 997, y = ((i * 191 + lamina.id * 53) % 991) / 991;
      g.beginPath(); g.arc(cx + (x * 2 - 1) * raio, cy + (y * 2 - 1) * raio, 1 + (i % 3), 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 0.95;
    for (const c of lamina.celulas) {
      const x = cx + c.x * raio + Math.sin(tempo * c.velocidade + c.fase) * c.deriva;
      const y = cy + c.y * raio + Math.cos(tempo * c.velocidade * 0.83 + c.fase) * c.deriva;
      const rot = c.angulo + Math.sin(tempo * c.velocidade + c.fase) * 0.22, r = c.tamanho;
      g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = c.cor; g.strokeStyle = lamina.perfil.borda;
      if (c.tipo === 'cocos') {
        for (let j = 0; j < c.grupo; j++) {
          const a = j * Math.PI * 2 / c.grupo + c.fase + tempo * 0.22, d = r * 0.9;
          const ox = Math.cos(a) * d, oy = Math.sin(a) * d;
          g.beginPath(); g.arc(ox, oy, r * 0.55, 0, Math.PI * 2); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.42)';
          g.beginPath(); g.arc(ox - r * 0.15, oy - r * 0.18, r * 0.14, 0, Math.PI * 2); g.fill();
          g.fillStyle = c.cor;
        }
      } else if (c.tipo === 'bacilos') {
        g.beginPath(); g.ellipse(0, 0, r * 1.8, r * 0.64, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.48)'; g.lineWidth = Math.max(0.7, r * 0.18);
        g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); g.stroke();
        g.strokeStyle = c.cor; g.lineWidth = 0.8; g.beginPath(); g.moveTo(r * 1.7, 0);
        for (let j = 1; j <= 8; j++) g.lineTo(r * (1.7 + j * 0.42), Math.sin(tempo * 3 + c.fase + j * 0.8) * r * 0.5);
        g.stroke();
      } else {
        g.strokeStyle = c.cor; g.lineWidth = Math.max(1.2, r * 0.65); g.lineCap = 'round'; g.beginPath();
        for (let j = 0; j <= 16; j++) {
          const t = j / 16, px = (t - 0.5) * r * 5, py = Math.sin(t * Math.PI * 5 + tempo * 1.4 + c.fase) * r * 0.72;
          if (j === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.stroke();
      }
      g.restore();
    }
    g.restore();
    g.beginPath(); g.arc(cx, cy, raio, 0, Math.PI * 2); g.strokeStyle = '#397db5'; g.lineWidth = 5; g.stroke();
    g.beginPath(); g.arc(cx, cy, raio - 4, 0, Math.PI * 2); g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1; g.stroke();
  }
  function fecharMicroscopio(game) {
    const panel = document.getElementById('microscopePanel');
    if (quadroMicroscopio) cancelAnimationFrame(quadroMicroscopio);
    quadroMicroscopio = 0;
    if (panel) panel.classList.remove('is-open');
    if (game) game.locked = false;
  }
  function abrirMicroscopio(game, item) {
    const panel = document.getElementById('microscopePanel'), canvas = document.getElementById('microscopeCanvas');
    const deviceCanvas = document.getElementById('microscopeDeviceCanvas');
    const title = document.getElementById('microscopeTitle'), description = document.getElementById('microscopeDescription');
    const close = document.getElementById('microscopeClose');
    if (!panel || !canvas || !deviceCanvas || !title || !description || !close) throw new Error('Painel do microscópio incompleto.');
    if (quadroMicroscopio) cancelAnimationFrame(quadroMicroscopio);
    const lamina = gerarLamina(item.sampleId || 1), inicio = performance.now();
    title.textContent = 'Microscópio · Lâmina ' + String(lamina.id).padStart(2, '0') + ' · ' + lamina.perfil.nome;
    description.textContent = lamina.perfil.descricao;
    desenharPreviaEquipamento(deviceCanvas, item, 'Microscópio');
    close.onclick = () => fecharMicroscopio(game);
    game.locked = true;
    panel.classList.add('is-open');
    const movimentoReduzido = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const desenhar = (agora) => {
      if (!panel.classList.contains('is-open')) { quadroMicroscopio = 0; return; }
      desenharLamina(canvas, lamina, (agora - inicio) / 1000);
      if (!movimentoReduzido) quadroMicroscopio = requestAnimationFrame(desenhar);
    };
    if (movimentoReduzido) desenhar(inicio);
    else quadroMicroscopio = requestAnimationFrame(desenhar);
  }
  const INTERACOES_ENGENHARIA = {
    centrifuga: {
      titulo: 'Centrífuga',
      label: 'Simular centrifugação',
      info: 'A centrífuga separa componentes de uma amostra pela rotação. Antes de um ciclo real, os tubos precisam estar balanceados e a tampa fechada.',
      botao: (item) => item.cicloDemonstrado ? 'Repetir demonstração' : 'Simular ciclo',
      estado: (item) => item.cicloDemonstrado ? 'A demonstração do ciclo já foi concluída.' : '',
      executar(item) {
        item.cicloDemonstrado = true;
        return 'Demonstração concluída: balanceamento e tampa fechada são etapas essenciais. Nenhum ciclo real foi executado.';
      },
    },
    proveta: {
      titulo: 'Provetas graduadas',
      label: 'Ler o volume',
      info: 'A proveta mede o volume de líquidos. Para líquidos transparentes, alinhe os olhos ao menisco e leia sua parte inferior; a leitura mostrada é simulada.',
      botao: () => 'Registrar leitura simulada',
      estado: (item) => item.leituraSimulada ? 'Leitura didática anterior: 25 mL.' : '',
      executar(item) {
        item.leituraSimulada = true;
        return 'Leitura simulada: 25 mL. Observe o fundo do menisco na altura dos olhos; o valor não vem de uma amostra real.';
      },
    },
    pipeta: {
      titulo: 'Micropipetas',
      label: 'Praticar pipetagem',
      info: 'Micropipetas transferem pequenos volumes ajustáveis e usam ponteira compatível. Nesta prática, 100 µL é apenas um valor ilustrativo; a faixa correta depende do modelo.',
      botao: (item) => item.etapaPipeta ? 'Transferir amostra fictícia' : 'Ajustar volume didático',
      estado: (item) => item.etapaPipeta ? 'Volume didático selecionado: 100 µL.' : item.pipetagemFeita ? 'Uma transferência simulada já foi concluída.' : '',
      executar(item) {
        if (!item.etapaPipeta) {
          item.etapaPipeta = true;
          return 'Volume didático ajustado para 100 µL. Confirme a faixa do modelo real antes de qualquer uso.';
        }
        item.etapaPipeta = false;
        item.pipetagemFeita = true;
        return 'Transferência simulada concluída. Use uma ponteira limpa para cada amostra e opere o êmbolo sem forçar.';
      },
    },
    analisador: {
      titulo: 'Analisador de bancada',
      label: 'Simular análise',
      info: 'Um analisador processa amostras conforme o método, os reagentes e a calibração do modelo. O valor exibido aqui é fictício e não representa diagnóstico ou medição.',
      botao: (item) => item.analiseSimulada ? 'Repetir análise simulada' : 'Executar análise simulada',
      estado: (item) => item.analiseSimulada ? 'Último resultado didático: 0,42 u.a. (simulado).' : '',
      executar(item) {
        item.analiseSimulada = true;
        return 'Resultado fictício: 0,42 u.a. A unidade e a interpretação reais dependem do equipamento e do método.';
      },
    },
    autoclave: {
      titulo: 'Autoclave',
      label: 'Conhecer a autoclave',
      info: 'A autoclave esteriliza materiais compatíveis com vapor sob pressão. O ciclo real exige protocolo validado; nunca abra o equipamento enquanto houver pressão ou calor.',
      botao: (item) => item.precaucaoAutoclave ? 'Rever precauções' : 'Ver demonstração segura',
      estado: (item) => item.precaucaoAutoclave ? 'Demonstração educativa concluída; nenhum ciclo real foi iniciado.' : '',
      executar(item) {
        item.precaucaoAutoclave = true;
        return 'Demonstração: aguarde o ciclo terminar e confirme a despressurização antes de abrir. Esta interação não esteriliza materiais.';
      },
    },
    balanca: {
      titulo: 'Balança de precisão',
      label: 'Tarar e pesar',
      info: 'Para uma pesagem, coloque um recipiente adequado na balança e use a tara antes da amostra. Evite correntes de ar e aguarde a leitura estabilizar.',
      botao: (item) => item.etapaPesagem === 1 ? 'Pesar amostra fictícia' : item.etapaPesagem === 2 ? 'Reiniciar demonstração' : 'Tarar recipiente vazio',
      estado: (item) => item.etapaPesagem === 1 ? 'Recipiente vazio tarado; falta a pesagem simulada.' : item.etapaPesagem === 2 ? 'Massa didática anterior: 2,50 g.' : '',
      executar(item) {
        item.etapaPesagem = (item.etapaPesagem || 0) + 1;
        if (item.etapaPesagem === 1) return 'Tara registrada na simulação. Agora pese a amostra fictícia.';
        if (item.etapaPesagem === 2) return 'Massa simulada: 2,50 g. Esse resultado não vem de uma medição real.';
        item.etapaPesagem = 0;
        return 'Demonstração reiniciada. Coloque um recipiente vazio antes de tarar.';
      },
    },
    rack: {
      titulo: 'Suporte para tubos',
      label: 'Organizar tubos',
      info: 'O suporte mantém os tubos na vertical e ajuda a organizar as amostras. Identifique cada tubo e preserve a correspondência entre rótulo e registro.',
      botao: (item) => item.tubosOrganizados ? 'Desfazer organização' : 'Organizar tubos',
      estado: (item) => item.tubosOrganizados ? 'Tubos organizados por identificação.' : '',
      executar(item) {
        item.tubosOrganizados = !item.tubosOrganizados;
        return item.tubosOrganizados
          ? 'Tubos organizados: mantenha cada amostra identificada e rastreável.'
          : 'Organização desfeita. Sem identificação, não é possível rastrear as amostras com segurança.';
      },
    },
  };
  function fecharEquipamentoEngenharia(game) {
    const panel = document.getElementById('engEquipmentPanel');
    if (panel) panel.classList.remove('is-open');
    if (game) game.locked = false;
  }
  function abrirEquipamentoEngenharia(game, item) {
    const config = INTERACOES_ENGENHARIA[item.variant];
    const panel = document.getElementById('engEquipmentPanel');
    const title = document.getElementById('engEquipmentTitle');
    const info = document.getElementById('engEquipmentInfo');
    const feedback = document.getElementById('engEquipmentFeedback');
    const preview = document.getElementById('engEquipmentPreview');
    const close = document.getElementById('engEquipmentClose');
    const action = document.getElementById('engEquipmentAction');
    if (!config || !panel || !title || !info || !feedback || !preview || !close || !action)
      throw new Error('Interação do equipamento de engenharia incompleta.');
    title.textContent = config.titulo;
    info.textContent = config.info;
    feedback.textContent = config.estado(item);
    action.textContent = config.botao(item);
    desenharPreviaEquipamento(preview, item, config.titulo);
    close.onclick = () => fecharEquipamentoEngenharia(game);
    action.onclick = () => {
      feedback.textContent = config.executar(item);
      action.textContent = config.botao(item);
      if (DL.sfx) DL.sfx.blip();
    };
    panel.onclick = (ev) => {
      if (ev.target === panel) fecharEquipamentoEngenharia(game);
    };
    game.locked = true;
    panel.classList.add('is-open');
    action.focus();
  }
  function itens3() {
    const out = [];
    out.push(painel('n', T, T, 17 * T, pintarFundo3));
    out.push(painel('o', T, T, 9 * T, pintarLado3));
    const bancadas = [4, 7, 10, 13];
    bancadas.forEach((x, k) => {
      const host = 'ENG-BANCADA-' + k;
      out.push({ id: host, kind: 'table', variant: 'standing', tx: x, ty: 1, th: 5, drawIso: desenharBancada, isoH: 24 });
      for (let y = 2; y <= 5; y++) {
        out.push(banco(x - 1, y, 'L'));
        out.push(banco(x + 1, y, 'O'));
      }
    });
    const aparelhos = [
      [0, 2, 'centrifuga', 'Usar a centrífuga', 'Centrífuga de bancada com tampa roxa.'],
      [0, 4, 'proveta', 'Ver as provetas', 'Provetas graduadas com bases azuis.'],
      [1, 2, 'pipeta', 'Ver as micropipetas', 'Micropipetas de volume variável no suporte.'],
      [1, 4, 'analisador', 'Usar o analisador', 'Analisador de bancada com painel digital.'],
      [2, 2, 'autoclave', 'Ver a autoclave', 'Autoclave de bancada para esterilização de materiais.'],
      [2, 4, 'balanca', 'Usar a balança', 'Balança de precisão para pesagem de amostras.'],
      [3, 2, 'rack', 'Ver o suporte de tubos', 'Suporte azul com tubos de ensaio.'],
      [3, 4, 'pipeta', 'Ver as micropipetas', 'Micropipetas separadas para as atividades práticas.'],
    ];
    aparelhos.forEach(([mesa, y, variant, dica, texto]) => {
      const x = bancadas[mesa], host = 'ENG-BANCADA-' + mesa;
      out.push(Object.assign(sobre(host, 'equipamento-engenharia', x, y, {
        variant, drawIso: desenharEquipamento3, isoH: 20,
      }), ver(dica, texto), ponto(x * T + 8, y * T + 8)));
    });
    // desafios de Engenharia no fim de duas bancadas
    out.push(folhaDesafio('ENG-BANCADA-0', 'eng_ohm', bancadas[0], 5, 22));
    out.push(folhaDesafio('ENG-BANCADA-2', 'eng_vazao', bancadas[2], 5, 22));
    out.push({ id: 'ENG-ARMARIO', kind: 'table', variant: 'standing', tx: 16, ty: 1, th: 5,
      drawIso: desenharArmario, isoRect: [16 * T, T, 17 * T, 6 * T], isoH: 24,
      dica: 'Ver o armário', texto: 'Armário de equipamentos do laboratório de engenharia.' });
    out.push({ id: 'PORTA', kind: 'porta', front: true, sala: 3, tx: S3.porta, ty: 9, solid: false,
      drawIso: F.desenharPorta, isoRect: [S3.porta * T, 9 * T, S3.porta * T + T, 9 * T + 4], isoH: 36,
      to: 'faculdade', toSpawn: F.VOLTA[3], ponto: [S3.porta * T + 8, 9 * T - 6] });
    return out;
  }

  /* ================================================================== */
  /* Sala 3 · Aula prática de Citologia Clínica (outro corredor)          */
  /* ================================================================== */
  const SC = { W: 18, H: 10, porta: 3 };
  function pintarFundoCitologia(g, W) {
    R(g, 0, 0, W, ALT, '#f3f4f1');
    R(g, 0, 7, W, 19, '#efc3bb');
    for (let x = 70; x < W; x += 16) {
      R(g, x, 7, 2, 19, '#d89b93');
      g.beginPath();
      g.arc(x + 8, 17, 3.2, 0, Math.PI * 2);
      g.fillStyle = x % 3 ? '#f5e3d6' : '#f8d5ca';
      g.fill();
      g.fillStyle = '#d8847d';
      g.fillRect(x + 7, 16, 2, 2);
    }
    R(g, 0, ALT - 13, W, 13, '#e6e9e6');
    R(g, 0, ALT - 14, W, 1, '#c6cbc8');
    R(g, 5, 6, 58, 31, '#262d32');
    R(g, 7, 8, 54, 27, '#dae3e1');
    R(g, 8, 9, 52, 4, '#466a70');
    g.fillStyle = '#f5f5ee';
    g.textBaseline = 'top';
    g.font = 'bold 3px Arial, sans-serif';
    g.fillText('CITOLOGIA CLINICA', 11, 10, 45);
    for (const [x, cor] of [[17, '#d88579'], [32, '#8da7a0'], [47, '#d6ae6e']]) {
      g.beginPath();
      g.arc(x, 23, 5, 0, Math.PI * 2);
      g.fillStyle = cor;
      g.fill();
      g.beginPath();
      g.arc(x, 23, 2, 0, Math.PI * 2);
      g.fillStyle = '#f1ded2';
      g.fill();
    }
    g.fillStyle = '#45534f';
    g.font = '2.5px Arial, sans-serif';
    g.fillText('CELULAS · TECIDOS · DIAGNOSTICO', 10, 30, 48);
    forro(g, W);
  }
  function pintarLadoCitologia(g, W) {
    R(g, 0, 0, W, ALT, '#f0f2ef');
    R(g, 0, 8, W, 5, '#e7b6ad');
    R(g, 0, ALT - 13, W, 13, '#e4e7e4');
    R(g, 0, ALT - 14, W, 1, '#c6cbc8');
    for (let x = 8; x < W; x += 16) R(g, x, 17, 1, ALT - 33, 'rgba(177,184,179,0.42)');
    arSplit(g, Math.max(8, W - 38), 15, 29);
    forro(g, W);
  }
  function itensCitologia() {
    const out = [
      painel('n', T, T, (SC.W - 1) * T, pintarFundoCitologia),
      painel('o', T, T, SC.porta * T, pintarLadoCitologia),
      painel('o', T, (SC.porta + 1) * T, (SC.H - 1) * T, pintarLadoCitologia),
    ];
    for (const [i, x] of [5, 9, 13].entries()) {
      out.push({ id: 'CITO-BANCADA-' + i, kind: 'table', variant: 'standing', axis: 'y',
        tx: x, ty: 1, th: 6, drawIso: desenharBancadaMicro, isoH: 24 });
      for (const y of [2, 4, 6]) {
        out.push(banco(x - 1, y, 'L'));
        out.push(banco(x + 1, y, 'O'));
      }
    }
    // desafios de Biomedicina entre os microscópios
    out.push(folhaDesafio('CITO-BANCADA-0', 'bio_diluicao', 5, 3, 22));
    out.push(folhaDesafio('CITO-BANCADA-1', 'bio_neubauer', 9, 5, 22));
    out.push({ id: 'PORTA', kind: 'porta', sala: 3, lado: 'o', tx: 0, ty: SC.porta, solid: false,
      drawIso: F.desenharPortaLado, isoRect: [T, SC.porta * T, T + 0.5, (SC.porta + 1) * T], isoH: 36,
      to: 'faculdade', toSpawn: [15, 11] });
    return out;
  }

  /* ================================================================== */
  /* Salas 4, 6 e 8 · salas de aula tradicionais                         */
  /* ================================================================== */
  const AULAS = {
    4: { nome: 'Sala 4 · Educação Física', materia: 'Educação Física', id: 'faculdade-sala4-aula', cena: 'sala4Aula',
      atividades: ['ef_frequencia', 'ef_velocidade', 'ef_imc'],
      madeira: '#c4aa67', veio: '#a98e50', luz: '#ddc982', sombra: '#7b6538' },
    6: { nome: 'Sala 6 · Agronomia', materia: 'Agronomia', id: 'faculdade-sala6-aula', cena: 'sala6Aula',
      atividades: ['agro_populacao', 'agro_irrigacao', 'agro_adubo'],
      minigame: { id: 'agro_drone', desenho: (g, sc, e) => desenharDroneMesa(g, sc, e) },
      madeira: '#9b482b', veio: '#74331f', luz: '#b7643f', sombra: '#5d2e20' },
    8: { nome: 'Sala 8 · Arquitetura', materia: 'Arquitetura', id: 'faculdade-sala8-aula', cena: 'sala8Aula',
      atividades: ['arq_escala', 'arq_area', 'arq_rampa'],
      totem: { id: 'arq_lote', titulo: 'Projeto no Lote', tx: 15, ty: 6, desenho: (g, sc, e, t) => desenharTotemArquitetura(g, sc, e, t) },
      madeira: '#b18a53', veio: '#8a693e', luz: '#c5a36b', sombra: '#674d31' },
  };
  function pintarForroAula(g, W) {
    R(g, 0, 0, W, 10, '#f2f3f1');
    for (let x = 0; x < W; x += 16) R(g, x, 0, 1, 10, '#d4d7d5');
    for (let y = 0; y <= 10; y += 5) R(g, 0, y, W, 1, '#d4d7d5');
    for (const x of [22, 104, 186]) {
      R(g, x, 3, 25, 2, '#ffffff');
      R(g, x + 2, 5, 21, 1, 'rgba(177,185,183,0.65)');
    }
  }
  function pintarFundoAula(g, W, aula) {
    R(g, 0, 0, W, ALT, '#f0f1ef');
    pintarForroAula(g, W);
    sombraParede(g, W, 0.1);
    const x0 = Math.floor(W * 0.42), y0 = 11, x1 = W - 5, y1 = ALT - 8;
    R(g, x0 - 2, y0 - 1, x1 - x0 + 4, y1 - y0 + 2, aula.sombra);
    R(g, x0, y0, x1 - x0, y1 - y0, aula.madeira);
    for (let x = x0 + 3; x < x1 - 1; x += 4) {
      R(g, x, y0 + 1, 1, y1 - y0 - 2, x % 8 ? aula.veio : aula.luz);
      if (x % 3 === 0) R(g, x + 1, y0 + 4, 1, y1 - y0 - 8, 'rgba(250,244,223,0.12)');
    }
    R(g, x0, y1 - 2, x1 - x0, 1, aula.sombra);
    g.beginPath();
    g.arc(x1 - 15, y0 + 8, 7, 0, Math.PI * 2);
    g.fillStyle = aula.sombra;
    g.fill();
    g.beginPath();
    g.arc(x1 - 15, y0 + 8, 4, 0, Math.PI * 2);
    g.fillStyle = '#e7dfc7';
    g.fill();
    g.fillStyle = '#52452f';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 2.4px Arial, sans-serif';
    g.fillText('SERRA DOURADA', x1 - 15, y0 + 8, 13);
    g.textAlign = 'left';
    g.fillStyle = '#f6f1e4';
    g.font = 'bold 3px Arial, sans-serif';
    g.fillText('GRANDES IDEIAS NASCEM AQUI', x0 + 6, y0 + 16, Math.max(12, x1 - x0 - 30));
    R(g, 0, ALT - 7, W, 7, '#e3e5e2');
    R(g, 0, ALT - 8, W, 1, '#c6cbc8');
  }
  function pintarLadoAula(g, W) {
    R(g, 0, 0, W, ALT, '#f0f1ef');
    pintarForroAula(g, W);
    sombraParede(g, W, 0.1);
    R(g, 0, ALT - 7, W, 7, '#e3e5e2');
    R(g, 0, ALT - 8, W, 1, '#c6cbc8');
  }
  function desenharCarteiraAula(g, sc, e) {
    const K = DL.isoKit, x = e.px + 8, y = e.py + 8, z = 17;
    const metal = { s: '#4d5358', e: '#343a3f', t: '#71787d' };
    K.isoT(g, sc);
    for (const [dx, dy] of [[-5, -3], [4, -3], [-5, 3], [4, 3]])
      K.box(g, x + dx, y + dy, x + dx + 1.4, y + dy + 1.4, 0, z - 2, metal);
    K.line(g, [x - 5, y + 3, 3], [x + 5, y + 3, 3], '#4a5055');
    K.line(g, [x - 5, y - 3, 3], [x + 5, y - 3, 3], '#4a5055');
    K.box(g, x - 7, y - 5, x + 7, y + 5, z - 2, z,
      { s: '#aeb2b1', e: '#898e8e', t: '#f5f5f1' });
    K.box(g, x - 7, y - 5, x + 7, y + 5, z, z + 1.5,
      { s: '#c7c9c7', e: '#b2b5b3', t: '#fffefa' });
    K.line(g, [x - 5, y - 3, z + 1.6], [x + 5, y - 3, z + 1.6], '#ffffff');
    return caixaTela(x - 8, y - 6, x + 8, y + 6, 0, z + 2);
  }
  function itensAulaTradicional(n, volta) {
    const aula = AULAS[n], out = [
      painel('n', T, T, (SC.W - 1) * T, (g, W) => pintarFundoAula(g, W, aula)),
      painel('o', T, T, (SC.H - 1) * T, pintarLadoAula),
      { id: 'AULA-' + n + '-MESA-PROF', kind: 'table', tx: 8, ty: 1, tw: 2, th: 1,
        solid: true, drawIso: desenharMesaProfessor, isoH: 22 },
    ];
    if (n === 4) {
      out.push({ id: 'AULA-4-MESA-QUADRA', kind: 'table', variant: 'small', tx: 1, ty: 1, tw: 2, th: 1,
        solid: true });
      out.push(sobre('AULA-4-MESA-QUADRA', 'placa-quadra', 1, 1, {
        id: 'AULA-4-PLACA-QUADRA', drawIso: desenharPlacaQuadra, drawZ: 20, isoH: 35,
      }));
      out.push(sobre('AULA-4-MESA-QUADRA', 'bola-futsal', 2, 1, {
        id: 'AULA-4-BOLA-FUTSAL', drawIso: desenharBolaFutsal, drawZ: 20, isoH: 29,
        useDist: 28, ponto: [2 * T + 8, T + 8],
      }));
    }
    let cadeira = 0;
    for (const y of [3, 5, 7]) for (const x of [3, 5, 7, 11, 13]) {
      const indice = cadeira++;
      const id = 'AULA-' + n + '-CARTEIRA-' + indice;
      out.push({ id, kind: 'table', tx: x, ty: y, solid: true, drawIso: desenharCarteiraAula, isoH: 22 });
      out.push(Object.assign(assento('cadeira-aula', x, y + 1, 'N', 4, 5.5), {
        id: id + '-CADEIRA', color: '#697177', colorSide: '#535a60', colorTop: '#81888d',
        drawIso: desenharCadeiraAula,
      }));
      const tarefa = [1, 7, 13].indexOf(indice);
      if (tarefa !== -1) {
        const atividadeId = aula.atividades[tarefa], atividade = ATIVIDADES_AULA[atividadeId];
        if (!atividade) throw new Error('Atividade de ' + aula.materia + ' não encontrada: ' + atividadeId);
        out.push(Object.assign(
          sobre(id, 'atividade-aula', x, y, { atividadeId, drawIso: desenharFolhaAtividade, drawZ: 20, isoH: 24 }),
          { id: id + '-ATIVIDADE' },
          ver('Resolver tarefa · ' + aula.materia, 'Tarefa interativa de ' + aula.materia + '. Informe sua resposta e confira o desenvolvimento.'),
          ponto(x * T + 8, y * T + 8),
        ));
      }
    }
    // minigame do curso em cima da mesa do professor (Trivento)
    if (aula.minigame) {
      const mg = DL.Minigames && DL.Minigames[aula.minigame.id];
      out.push(Object.assign(
        sobre('AULA-' + n + '-MESA-PROF', 'minigame', 8.5, 1, { minigameId: aula.minigame.id, drawIso: aula.minigame.desenho, drawZ: 20, isoH: 32 }),
        { id: 'AULA-' + n + '-MINIGAME' },
        ver('Jogar · ' + (mg ? mg.titulo : 'minigame'), 'Minigame de ' + aula.materia + ': jogue e some pontos no ranking.'),
        ponto(9 * T, 2 * T + 8),
      ));
    }
    // minigame do curso num TOTEM com "!" (como o "Caça ao Phishing" da Sala 1): aula.totem = { id, titulo, tx, ty, desenho }
    if (aula.totem) {
      const mg = DL.Minigames && DL.Minigames[aula.totem.id], { tx, ty } = aula.totem;
      out.push(Object.assign({ id: 'AULA-' + n + '-TOTEM', kind: 'minigame', minigameId: aula.totem.id, tx, ty, solid: true, drawIso: aula.totem.desenho, isoH: 40 },
        ver('Jogar · ' + (mg ? mg.titulo : aula.totem.titulo), 'Minigame de ' + aula.materia + '.'),
        ponto(tx * T + 8, (ty + 1) * T + 8)));
    }
    out.push({ id: 'PORTA', kind: 'porta', sala: n, lado: 'l', tx: SC.W - 1, ty: SC.porta, solid: false,
      drawIso: F.desenharPortaLado,
      isoRect: [(SC.W - 1) * T, SC.porta * T, (SC.W - 1) * T + 4, (SC.porta + 1) * T],
      isoH: 36, to: 'faculdade', toSpawn: volta });
    return out;
  }

  /* ================================================================== */
  /* Sala 4 · Laboratório dos Microscópios                               */
  /* ================================================================== */
  const S4 = { W: 18, H: 10, porta: 8 };
  function itens4() {
    const out = [
      painel('n', T, T, 17 * T, pintarFundo4),
      painel('o', T, T, 9 * T, pintarLado4),
    ];
    let amostraId = 1;
    const bancadas = [
      { id: 'A', tx: 2, face: 'O', assentoX: 3, assentos: [2, 5, 7], trechos: [{ ty: 1, th: 7, microscopios: [2, 5, 7] }] },
      { id: 'B', tx: 5, face: 'O', assentoX: 6, assentos: [2, 7], trechos: [{ ty: 1, th: 2, microscopios: [2] }, { ty: 6, th: 2, microscopios: [7] }] },
      { id: 'C', tx: 12, face: 'L', assentoX: 11, assentos: [2, 5, 7], trechos: [{ ty: 1, th: 7, microscopios: [2, 5, 7] }] },
      { id: 'D', tx: 15, face: 'L', assentoX: 14, assentos: [2, 5, 7], trechos: [{ ty: 1, th: 7, microscopios: [2, 5, 7] }] },
    ];
    bancadas.forEach((b) => {
      b.trechos.forEach((trecho, j) => {
        const host = 'MICRO-BANCADA-' + b.id + '-' + j;
        out.push({ id: host, kind: 'table', variant: 'standing', tx: b.tx, ty: trecho.ty, th: trecho.th, axis: 'y',
          drawIso: desenharBancadaMicro, isoH: 24 });
        trecho.microscopios.forEach((y, i) => {
          out.push(Object.assign(sobre(host, 'microscopio', b.tx, y, {
            covered: (b.id === 'A' && i === 2) || (b.id === 'D' && i === 1),
            drawIso: desenharMicroscopio, isoH: 18, sampleId: amostraId++,
          }), ver('Observar a lâmina', 'Observar a amostra no microscópio.'), ponto(b.tx * T + 8, y * T + 8)));
        });
      });
      for (const y of b.assentos) out.push(banco(b.assentoX, y, b.face));
    });
    out.push({
      id: 'PORTA', kind: 'porta', front: true, sala: 4, tx: S4.porta, ty: 9, solid: false,
      drawIso: F.desenharPorta, isoRect: [S4.porta * T, 9 * T, S4.porta * T + T, 9 * T + 4], isoH: 36,
      to: 'faculdade', toSpawn: F.VOLTA[4], ponto: [S4.porta * T + 8, 9 * T - 6],
    });
    return out;
  }

  /* ================================================================== */
  /* Sala 5 · Laboratório de Medicina Veterinária                        */
  /* ================================================================== */
  const S5 = { W: 18, H: 10, porta: 8 };
  const OSSOS_CANINO = [
    { nome: 'Crânio', detalhe: 'Protege o encéfalo e sustenta as estruturas da face.' },
    { nome: 'Mandíbula', detalhe: 'Osso móvel da face; articula-se com o crânio e participa da mastigação.' },
    { nome: 'Vértebras cervicais', detalhe: 'Formam a região do pescoço e permitem a movimentação da cabeça.' },
    { nome: 'Vértebras torácicas', detalhe: 'Articulam-se com as costelas na região do tórax.' },
    { nome: 'Vértebras lombares', detalhe: 'Sustentam a região dorsal e permitem flexão do tronco.' },
    { nome: 'Sacro', detalhe: 'Une a coluna à pelve por meio das articulações sacroilíacas.' },
    { nome: 'Vértebras caudais', detalhe: 'Compõem a cauda e variam em número entre espécies.' },
    { nome: 'Costelas', detalhe: 'Formam a caixa torácica e protegem órgãos do tórax.' },
    { nome: 'Escápula', detalhe: 'Osso plano que conecta o membro torácico ao tronco por músculos.' },
    { nome: 'Úmero', detalhe: 'Osso do braço, entre a escápula e o antebraço.' },
    { nome: 'Rádio e ulna', detalhe: 'Ossos do antebraço que conectam o úmero ao carpo.' },
    { nome: 'Pelve', detalhe: 'Conecta os membros pélvicos à coluna e transmite forças da locomoção.' },
    { nome: 'Fêmur', detalhe: 'Osso da coxa, entre a pelve e a patela/tíbia.' },
    { nome: 'Tíbia e fíbula', detalhe: 'Ossos da perna, entre o joelho e o tarso.' },
    { nome: 'Carpos, metacarpos e falanges', detalhe: 'Conjunto de ossos do punho e dos dedos da pata dianteira.' },
    { nome: 'Tarsos, metatarsos e falanges', detalhe: 'Conjunto de ossos do jarrete e dos dedos da pata traseira.' },
  ];
  function pintarFundo5(g, W) {
    R(g, 0, 0, W, ALT, '#e8ebe8');
    R(g, 0, 4, W, 24, '#0b6076');
    for (let x = 0; x < W; x += 12) R(g, x, 4, 1, 24, 'rgba(255,255,255,0.12)');
    for (let i = 0; i < 11; i++) {
      const x = 12 + i * (W - 24) / 10, y = 16, r = 4;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
      g.fillStyle = ['#1b7785', '#326f91', '#857d59'][i % 3]; g.fill();
      g.strokeStyle = '#e9f1eb'; g.lineWidth = 0.7; g.stroke();
      g.strokeStyle = '#f5f2e7'; g.lineWidth = 0.8;
      if (i % 3 === 0) {
        g.beginPath(); g.arc(x, y, 1.7, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.moveTo(x - 2.8, y + 2.3); g.lineTo(x, y + 0.5); g.lineTo(x + 2.8, y + 2.3); g.stroke();
      } else if (i % 3 === 1) {
        g.beginPath(); g.moveTo(x - 2, y - 2); g.lineTo(x + 2, y + 2); g.moveTo(x + 2, y - 2); g.lineTo(x - 2, y + 2); g.stroke();
      } else {
        g.beginPath(); g.moveTo(x, y - 3); g.lineTo(x + 2, y); g.lineTo(x, y + 3); g.lineTo(x - 2, y); g.closePath(); g.stroke();
      }
    }
    R(g, 0, 29, W, 1, '#c6ceca');
    R(g, 0, ALT - 13, W, 13, '#f4f4f1');
    for (let x = 0; x < W; x += 16) R(g, x, ALT - 12, 1, 12, '#e0e3df');
    for (let y = ALT - 6; y < ALT; y += 6) R(g, 0, y, W, 1, '#e0e3df');
    forro(g, W);
  }
  function pintarLado5(g, W) {
    R(g, 0, 0, W, ALT, '#e5e8e5');
    R(g, 0, 5, W, 12, '#0b6076');
    R(g, 0, 17, W, 1, '#c39a48');
    R(g, 0, ALT - 13, W, 13, '#f4f4f1');
    for (let y = ALT - 12; y < ALT; y += 6) R(g, 0, y, W, 1, '#e0e3df');
    for (let x = 0; x < W; x += 16) R(g, x, ALT - 12, 1, 12, '#e0e3df');
    g.save();
    g.fillStyle = '#f1f3eb'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 5px Arial, sans-serif'; g.fillText('MEDICINA VETERINÁRIA', W / 2, 10);
    g.restore();
    forro(g, W);
  }
  function desenharBancadaVet(g, sc, e) {
    const K = DL.isoKit, x0 = e.px + 1, x1 = e.px + (e.tw || 2) * T - 1;
    const y0 = e.py, y1 = e.py + e.th * T - 1, Z = 26, L = y1 - y0;
    const metal = { s: '#566168', e: '#444e54', t: '#758087' };
    K.isoT(g, sc);
    for (const y of [y0 + 1, y0 + L / 2 - 1, y1 - 3]) {
      for (const x of [x0 + 1, x1 - 3]) K.box(g, x, y, x + 2, y + 2, 0, Z - 2, metal);
      K.box(g, x0 + 3, y + 0.5, x1 - 3, y + 1.5, 3, 4.5, metal);
    }
    K.box(g, x0 + 2, y0 + 1, x0 + 3, y1 - 2, 3, 4.5, metal);
    K.box(g, x0 + 1, y0 + 1, x1 - 1, y1 - 1, Z - 2, Z, { s: '#aeb4b6', e: '#91999c', t: '#d8dcdd' });
    granitoEm(g, sc, x0 + 1, y0 + 1, x1 - 1, y1 - 1, Z - 2, Z);
    return caixaTela(x0, y0, x1, y1, 0, Z);
  }
  // mesa cirúrgica (minigame de Medicina Veterinária): tampo inox sobre coluna, campo verde e um cãozinho de pelúcia
  function desenharMesaCirurgicaVet(g, sc, e) {
    const K = DL.isoKit, x0 = e.px + 2, x1 = e.px + e.tw * T - 2, y0 = e.py + 2, y1 = e.py + e.th * T - 2, Z = 20;
    const inox = { s: '#8e989d', e: '#737c81', t: '#c9d0d3' };
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    K.isoT(g, sc);
    K.box(g, cx - 6, cy - 3, cx + 6, cy + 3, 0, 2, { s: '#4c5559', e: '#3c4447', t: '#5f686c' });
    K.box(g, cx - 2, cy - 2, cx + 2, cy + 2, 2, Z - 2, inox);
    K.box(g, x0, y0, x1, y1, Z - 2, Z, inox);
    K.box(g, x0 + 3, y0 + 1, x1 - 3, y1 - 1, Z, Z + 0.6, { s: '#24715c', e: '#1d5a4a', t: '#2d8a6f' });
    // paciente (pelúcia) sobre o campo
    K.box(g, cx - 7, cy - 3, cx + 5, cy + 3, Z + 0.6, Z + 4, { s: '#8c5d31', e: '#714a26', t: '#b07a45' });
    K.box(g, cx + 5, cy - 2.5, cx + 10, cy + 2.5, Z + 1, Z + 6, { s: '#8c5d31', e: '#714a26', t: '#c08a55' });
    K.box(g, cx - 1, cy - 1, cx + 2, cy + 1, Z + 4, Z + 4.3, '#f0c9b0');
    // sem foco cirúrgico suspenso: desenhado junto da mesa, ele ficava por cima de quem senta no banco atrás
    return caixaTela(x0, y0, x1, y1, 0, Z + 7);
  }
  function desenharModeloVet(g, sc, e) {
    const K = DL.isoKit, x = e.px + 8, y = e.py + 8, Z = 26;
    const bone = { s: '#b8aa91', e: '#9e9078', t: '#f1e6d0' };
    K.isoT(g, sc);
    K.box(g, x - 7, y - 5, x + 7, y + 5, Z, Z + 1, { s: '#526875', e: '#465964', t: '#71828a' });
    if (e.variant.indexOf('taxidermia-') === 0) {
      const especie = e.variant.slice('taxidermia-'.length);
      const pelo = especie === 'coruja' ? '#b77b42' : especie === 'raposa' ? '#bc6032' : '#9a7952';
      const claro = especie === 'coruja' ? '#e5d6b7' : especie === 'raposa' ? '#f0d7b4' : '#d8c29a';
      K.box(g, x - 4, y - 2, x + 3, y + 3, Z + 1, Z + 5, { s: '#513c32', e: '#382b28', t: pelo });
      K.box(g, x - 7, y - 1, x - 4, y + 2, Z + 2, Z + 4, { s: '#513c32', e: '#382b28', t: pelo });
      K.box(g, x + 3, y - 3, x + 7, y + 1, Z + 2, Z + 6, { s: '#513c32', e: '#382b28', t: claro });
      if (especie === 'coruja') {
        K.box(g, x + 3, y - 5, x + 4, y - 3, Z + 4, Z + 7, pelo);
        K.box(g, x + 6, y - 5, x + 7, y - 3, Z + 4, Z + 7, pelo);
        K.box(g, x + 4, y - 2, x + 5, y - 1, Z + 6, Z + 7, '#e5bd45');
        K.box(g, x + 6, y - 2, x + 7, y - 1, Z + 6, Z + 7, '#e5bd45');
      } else {
        K.box(g, x + 3, y - 5, x + 4, y - 2, Z + 3, Z + 7, pelo);
        K.box(g, x + 6, y - 5, x + 7, y - 2, Z + 3, Z + 7, pelo);
        K.box(g, x + 5, y - 2, x + 6, y - 1, Z + 5, Z + 6, '#332923');
      }
      for (const dx of [-3, 1]) {
        K.line(g, [x + dx, y + 2, Z + 2], [x + dx - 1, y + 4, Z + 1], '#67513e', 1.5);
        K.line(g, [x + dx + 2, y + 2, Z + 2], [x + dx + 3, y + 4, Z + 1], '#67513e', 1.5);
      }
      if (especie !== 'coruja') K.line(g, [x - 4, y + 1, Z + 3], [x - 7, y + 4, Z + 4], pelo, 2);
    } else if (e.variant.indexOf('esqueleto-') === 0) {
      const species = e.variant.slice('esqueleto-'.length), c = '#f0e2c7';
      const boneLine = (x1, y1, x2, y2, width) => K.line(g, [x + x1, y + y1, Z + 3], [x + x2, y + y2, Z + 3], c, width || 1.2);
      const joint = (cx, cy, r) => K.box(g, x + cx - r, y + cy - r, x + cx + r, y + cy + r, Z + 2, Z + 4, bone);
      const ribWidth = species === 'bovino' ? 5.5 : 4.5;
      K.box(g, x - 2.3, y - 10, x + 2.2, y - 6, Z + 2, Z + 6, bone);
      K.box(g, x - 1.5, y - 6, x + 2.8, y - 4.3, Z + 2, Z + 4, bone);
      K.box(g, x - 1, y - 9, x, y - 8, Z + 5, Z + 6, '#50483d');
      K.box(g, x + 1, y - 9, x + 2, y - 8, Z + 5, Z + 6, '#50483d');
      boneLine(-1.6, -6.5, 2.8, -5.3, 1.1);
      if (species === 'bovino') {
        boneLine(-1.5, -8, -3.2, -10.5, 1.2);
        boneLine(1.3, -8, 3.1, -10.5, 1.2);
      }
      for (let i = 0; i < 7; i++) {
        const yy = -3.8 + i * 1.45, width = ribWidth * (i < 5 ? 1 : 0.7);
        joint(0, yy, 0.65);
        if (i < 6) {
          boneLine(-0.2, yy, -width, yy + 0.9, 0.9);
          boneLine(-width, yy + 0.9, -width + 0.7, yy + 1.7, 0.9);
          boneLine(0.2, yy, width, yy + 0.9, 0.9);
          boneLine(width, yy + 0.9, width - 0.7, yy + 1.7, 0.9);
        }
      }
      boneLine(0, -3, 0, 6, 1.6);
      boneLine(-1, 5.2, 0, 6.7, 1.3); boneLine(1, 5.2, 0, 6.7, 1.3);
      for (const side of [-1, 1]) {
        boneLine(side * 1.3, -2, side * 3.2, -0.5, 1.1);
        joint(side * 3.2, -0.5, 0.8);
        boneLine(side * 3.2, -0.5, side * 4.3, 2.1, 1.1);
        boneLine(side * 4.3, 2.1, side * 4.9, 4.6, 0.9);
        boneLine(side * 4.9, 4.6, side * 3.7, 5.6, 0.8);
        boneLine(side * 2.8, 4.8, side * 4, 6, 0.9);
        boneLine(side * 4, 6, side * 5, 8.6, 1.1);
        boneLine(side * 5, 8.6, side * 4, 10.2, 0.8);
        boneLine(side * 4, 10.2, side * 2.8, 10.6, 0.8);
        joint(side * 4, 2.1, 0.65); joint(side * 5, 8.6, 0.65);
      }
      boneLine(0, 6.5, 0, 9.2, 1.5);
      if (species === 'felino') {
        boneLine(0, 9.2, -1.1, 11.6, 1.1);
        boneLine(-1.1, 11.6, 0.6, 13.5, 0.9);
      } else if (species === 'bovino') {
        boneLine(0, 9.2, 0.6, 11.2, 1.1);
      } else {
        boneLine(0, 9.2, 1.2, 10.7, 1);
      }
    } else if (e.variant.indexOf('cranio-') === 0) {
      const especie = e.variant.slice('cranio-'.length);
      K.box(g, x - 4, y - 3, x + 3, y + 3, Z + 1, Z + 5, bone);
      K.box(g, x + 2, y - 2, x + 6, y + 2, Z + 2, Z + 4, bone);
      K.box(g, x - 3, y - 4, x - 1, y - 2, Z + 4, Z + 5, '#544e45');
      K.box(g, x + 1, y - 4, x + 3, y - 2, Z + 4, Z + 5, '#544e45');
      K.line(g, [x + 4, y - 1, Z + 3], [x + 5, y + 1, Z + 3], '#776b58', 1);
      if (especie === 'bovino') {
        K.line(g, [x - 3, y - 2, Z + 4], [x - 6, y - 4, Z + 7], '#eee1c6', 1.5);
        K.line(g, [x + 2, y - 2, Z + 4], [x + 5, y - 4, Z + 7], '#eee1c6', 1.5);
      }
    } else if (e.variant === 'vertebras' || e.variant === 'coluna') {
      for (const dy of [-3, 0, 3]) {
        K.box(g, x - 1.5, y + dy - 1, x + 1.5, y + dy + 1, Z + 1, Z + 4, bone);
        K.box(g, x - 4, y + dy - 0.5, x - 1.5, y + dy + 0.5, Z + 2, Z + 3, bone);
        K.box(g, x + 1.5, y + dy - 0.5, x + 4, y + dy + 0.5, Z + 2, Z + 3, bone);
      }
    } else if (e.variant === 'femur' || e.variant === 'ossos-asa') {
      K.box(g, x - 1, y - 4, x + 1, y + 4, Z + 2, Z + 3.5, bone);
      for (const dy of [-4, 3]) K.box(g, x - 3, y + dy, x + 3, y + dy + 2, Z + 1, Z + 4, bone);
      if (e.variant === 'ossos-asa') {
        K.line(g, [x - 3, y - 3, Z + 3], [x + 3, y + 3, Z + 3], '#ede1c9', 1);
        K.line(g, [x + 3, y - 3, Z + 3], [x - 3, y + 3, Z + 3], '#ede1c9', 1);
      }
    } else if (e.variant === 'costelas') {
      K.box(g, x - 1, y - 4, x + 1, y + 4, Z + 1, Z + 3, bone);
      for (const dy of [-3, -1, 1, 3]) {
        K.line(g, [x - 1, y + dy, Z + 2], [x - 4, y + dy - 1, Z + 2], '#f0e5d0', 1.5);
        K.line(g, [x - 4, y + dy - 1, Z + 2], [x - 3, y + dy + 1, Z + 2], '#f0e5d0', 1.5);
        K.line(g, [x + 1, y + dy, Z + 2], [x + 4, y + dy - 1, Z + 2], '#f0e5d0', 1.5);
        K.line(g, [x + 4, y + dy - 1, Z + 2], [x + 3, y + dy + 1, Z + 2], '#f0e5d0', 1.5);
      }
    } else if (e.variant === 'pelve') {
      K.box(g, x - 1, y - 3, x + 1, y + 3, Z + 1, Z + 4, bone);
      K.line(g, [x - 1, y - 2, Z + 3], [x - 5, y - 4, Z + 3], '#f0e5d0', 2);
      K.line(g, [x - 5, y - 4, Z + 3], [x - 4, y + 2, Z + 3], '#f0e5d0', 2);
      K.line(g, [x + 1, y - 2, Z + 3], [x + 5, y - 4, Z + 3], '#f0e5d0', 2);
      K.line(g, [x + 5, y - 4, Z + 3], [x + 4, y + 2, Z + 3], '#f0e5d0', 2);
    } else if (e.variant === 'vertebras' || e.variant === 'coluna') {
      for (const dy of [-3, 0, 3]) {
        K.box(g, x - 1.5, y + dy - 1, x + 1.5, y + dy + 1, Z + 1, Z + 4, bone);
        K.box(g, x - 4, y + dy - 0.5, x - 1.5, y + dy + 0.5, Z + 2, Z + 3, bone);
        K.box(g, x + 1.5, y + dy - 0.5, x + 4, y + dy + 0.5, Z + 2, Z + 3, bone);
      }
    } else {
      K.box(g, x - 1, y - 3, x + 1, y + 3, Z + 1, Z + 3, bone);
      K.box(g, x - 5, y - 1, x + 5, y + 1, Z + 1, Z + 3, bone);
      for (const dx of [-4, 3]) {
        K.line(g, [x + dx, y, Z + 2], [x + dx - 1, y + 4, Z + 1], '#f0e5d0', 1.5);
        K.line(g, [x + dx, y, Z + 2], [x + dx + 1, y - 4, Z + 1], '#f0e5d0', 1.5);
      }
      K.box(g, x + 4, y - 4, x + 7, y - 1, Z + 1, Z + 3, bone);
    }
    return caixaTela(x - 7, y - 5, x + 7, y + 5, 0, Z + 8);
  }
  function marcadoresOssosVet(item) {
    const gato = item.variant.indexOf('felino') >= 0;
    return [
      [156, 162], [202, 197], [221, 161], [292, 152], [376, 152], [429, 174], [gato ? 523 : 500, gato ? 143 : 163],
      [321, 211], [244, 191], [257, 230], [261, 270], [421, 197], [425, 226], [449, 258], [264, 293], [425, 290],
    ];
  }
  function desenharEsqueletoVet(canvas, item) {
    const g = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    const bovino = item.variant.indexOf('bovino') >= 0, gato = item.variant.indexOf('felino') >= 0;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#f1ede2'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e6dfd0'; g.fillRect(16, 16, w - 32, h - 32);
    g.strokeStyle = '#d1c7b4'; g.lineWidth = 1;
    for (let x = 28; x < w; x += 24) { g.beginPath(); g.moveTo(x, 16); g.lineTo(x, h - 16); g.stroke(); }
    for (let y = 28; y < h; y += 24) { g.beginPath(); g.moveTo(16, y); g.lineTo(w - 16, y); g.stroke(); }
    const bone = '#f0dfb8', shadeBone = '#776343', detail = '#9b8968';
    const line = (x1, y1, x2, y2, width) => {
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2);
      g.strokeStyle = shadeBone; g.lineWidth = width + 2; g.lineCap = 'round'; g.stroke();
      g.strokeStyle = bone; g.lineWidth = width; g.stroke();
    };
    const joint = (x, y, r) => {
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = shadeBone; g.fill();
      g.beginPath(); g.arc(x, y, r - 1.5, 0, Math.PI * 2); g.fillStyle = bone; g.fill();
    };
    const dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = detail; g.fill(); };
    g.fillStyle = '#8d806c'; g.font = 'bold 16px Arial, sans-serif'; g.textAlign = 'left';
    g.fillText('ESQUELETO ANIMAL · VISTA LATERAL', 28, 42);
    g.font = '12px Arial, sans-serif'; g.fillStyle = '#6f6658'; g.fillText(item.especie || 'Modelo didático', 28, 62);
    g.beginPath(); g.ellipse(324, 218, bovino ? 157 : 133, 82, 0, 0, Math.PI * 2);
    g.fillStyle = 'rgba(80,65,43,0.055)'; g.fill();

    // Crânio, focinho, mandíbula e dentes.
    g.beginPath(); g.ellipse(157, 157, bovino ? 34 : gato ? 27 : 31, 25, -0.15, 0, Math.PI * 2);
    g.fillStyle = bone; g.fill(); g.strokeStyle = shadeBone; g.lineWidth = 2.4; g.stroke();
    g.beginPath(); g.moveTo(174, 158); g.lineTo(bovino ? 231 : gato ? 207 : 218, 172);
    g.lineTo(bovino ? 229 : gato ? 207 : 215, 181); g.lineTo(174, 178); g.closePath();
    g.fillStyle = bone; g.fill(); g.strokeStyle = shadeBone; g.stroke();
    g.beginPath(); g.ellipse(151, 154, 7, 8, 0, 0, Math.PI * 2); g.fillStyle = '#5c5140'; g.fill();
    g.beginPath(); g.ellipse(151, 154, 3.5, 4.5, 0, 0, Math.PI * 2); g.fillStyle = '#28251f'; g.fill();
    g.beginPath(); g.moveTo(176, 178); g.quadraticCurveTo(194, 187, 216, 184); g.lineTo(210, 191);
    g.quadraticCurveTo(188, 192, 172, 181); g.closePath(); g.fillStyle = bone; g.fill(); g.strokeStyle = shadeBone; g.lineWidth = 1.5; g.stroke();
    for (let i = 0; i < 5; i++) line(185 + i * 5, 179 + i * 0.7, 184 + i * 5, 184 + i * 0.5, 1);
    if (bovino) {
      line(139, 143, 125, 121, 5); line(169, 140, 180, 118, 5);
      g.beginPath(); g.ellipse(126, 120, 4, 7, -0.55, 0, Math.PI * 2); g.fillStyle = '#d7c8a9'; g.fill();
      g.beginPath(); g.ellipse(180, 117, 4, 7, 0.55, 0, Math.PI * 2); g.fill();
    }

    // Vértebras cervicais, torácicas, lombares e sacrais.
    line(190, 172, 238, 177, 6);
    const spineY = (x) => 177 + Math.sin((x - 238) / 190 * Math.PI) * (bovino ? 5 : 2);
    for (let x = 231; x <= 425; x += 9) {
      const y = spineY(x);
      joint(x, y, x < 272 ? 4.2 : 4.6);
      line(x, y - 4, x + 1, y - 9, 1.5);
    }
    line(425, spineY(425), 455, 178, 5);

    // Costelas pareadas, cartilagens e esterno.
    const ribCount = bovino ? 9 : 8;
    for (let i = 0; i < ribCount; i++) {
      const x = 271 + i * 12, y = spineY(x), endX = x + (bovino ? 24 : 20) - i * 0.25;
      g.beginPath(); g.moveTo(x, y + 1); g.bezierCurveTo(x - 1, 202, endX + 7, 224, endX, 244 - i * 0.6);
      g.strokeStyle = shadeBone; g.lineWidth = 6; g.stroke();
      g.strokeStyle = bone; g.lineWidth = 3.5; g.stroke();
      g.beginPath(); g.moveTo(x + 2, y + 2); g.bezierCurveTo(x + 4, 204, endX + 10, 226, endX, 244 - i * 0.6);
      g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 0.8; g.stroke();
    }
    line(268, 244, 363, 241, 4);
    for (let x = 275; x <= 355; x += 16) joint(x, 243, 2.5);

    // Escápula, úmero, rádio/ulna, carpo e dedos anteriores.
    g.beginPath(); g.moveTo(256, 183); g.lineTo(241, 216); g.lineTo(271, 225); g.lineTo(275, 194); g.closePath();
    g.fillStyle = 'rgba(240,223,184,0.86)'; g.fill(); g.strokeStyle = shadeBone; g.lineWidth = 2; g.stroke();
    line(264, 215, 251, 244, 7); joint(251, 244, 5);
    line(251, 244, 258, 275, 5); line(258, 275, 274, 282, 4);
    for (let i = 0; i < 4; i++) { line(270 + i * 4, 281, 270 + i * 4, 290, 2.6); dot(270 + i * 4, 290, 1.6); }
    line(273, 217, 282, 244, 5); joint(282, 244, 4);
    line(282, 244, 279, 273, 4); line(279, 273, 290, 281, 3);

    // Pelve, fêmur, patela, tíbia/fíbula, tarso e falanges posteriores.
    g.beginPath(); g.moveTo(400, 180); g.lineTo(434, 195); g.lineTo(444, 214); g.lineTo(414, 221);
    g.lineTo(391, 202); g.closePath(); g.fillStyle = 'rgba(240,223,184,0.86)'; g.fill();
    g.strokeStyle = shadeBone; g.lineWidth = 2.5; g.stroke();
    line(414, 207, 392, 234, 8); joint(392, 234, 5);
    line(392, 234, 410, 258, 6); joint(410, 258, 4);
    line(410, 258, 401, 282, 4); line(401, 282, 420, 286, 4);
    for (let i = 0; i < 4; i++) { line(416 + i * 4, 285, 417 + i * 4, 293, 2.6); dot(417 + i * 4, 293, 1.6); }
    line(432, 210, 446, 237, 6); joint(446, 237, 4);
    line(446, 237, 438, 263, 4); line(438, 263, 452, 270, 3);
    for (let i = 0; i < 3; i++) line(450 + i * 3, 269, 451 + i * 3, 278, 2.2);

    // Cauda articulada: curta no bovino, longa e flexível no felino.
    const tail = gato ? [[455, 178], [480, 165], [501, 145], [515, 122], [531, 107]] :
      bovino ? [[455, 178], [466, 191], [472, 208], [478, 222], [485, 229]] :
        [[455, 178], [472, 172], [489, 166], [501, 157], [511, 149]];
    for (let i = 0; i < tail.length - 1; i++) {
      line(tail[i][0], tail[i][1], tail[i + 1][0], tail[i + 1][1], Math.max(2, 4 - i * 0.4));
      joint(tail[i + 1][0], tail[i + 1][1], Math.max(1.5, 3 - i * 0.35));
    }

    const markers = marcadoresOssosVet(item);
    markers.forEach(([mx, my], i) => {
      const active = item.highlightBone === i;
      g.beginPath(); g.arc(mx, my, active ? 12 : 9, 0, Math.PI * 2);
      g.fillStyle = active ? '#d76c42' : '#0b6076'; g.fill();
      g.strokeStyle = '#fffaf0'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#fff'; g.font = 'bold 10px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(i + 1), mx, my + 0.5);
    });
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#6f6658'; g.font = '11px Arial, sans-serif'; g.textAlign = 'right';
    g.fillText('Ilustração anatômica educativa · não representa uma fotografia de espécime real', w - 24, h - 22);
  }
  function desenharAnimalVet(canvas, item) {
    const g = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#f1ede2'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e6dfd0'; g.fillRect(18, 18, w - 36, h - 36);
    const coruja = item.variant.indexOf('coruja') >= 0;
    const raposa = item.variant.indexOf('raposa') >= 0;
    const coelho = item.variant.indexOf('coelho') >= 0;
    const fur = coruja ? '#9a6337' : raposa ? '#bd6031' : coelho ? '#99928a' : '#9a7952';
    const pale = coruja ? '#e5d5b5' : raposa ? '#f1d6b3' : coelho ? '#e7e0d4' : '#d8c29a';
    g.fillStyle = '#8d806c'; g.font = 'bold 17px Arial, sans-serif'; g.textAlign = 'left';
    g.fillText('ANIMAL EMPALHADO · MODELO DIDÁTICO', 32, 48);
    g.fillStyle = '#6f6658'; g.font = '13px Arial, sans-serif'; g.fillText(item.especie || 'Espécime didático', 32, 70);
    g.fillStyle = '#725337'; g.fillRect(177, 298, 286, 15);
    g.fillStyle = '#9b754a'; g.fillRect(193, 288, 254, 10);
    if (coruja) {
      g.fillStyle = fur; g.beginPath(); g.ellipse(320, 207, 72, 94, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(260, 145); g.lineTo(269, 88); g.lineTo(300, 137); g.fill();
      g.beginPath(); g.moveTo(340, 137); g.lineTo(371, 88); g.lineTo(380, 145); g.fill();
      g.fillStyle = pale; g.beginPath(); g.ellipse(300, 154, 34, 37, 0, 0, Math.PI * 2); g.ellipse(340, 154, 34, 37, 0, 0, Math.PI * 2); g.fill();
      for (const x of [300, 340]) { g.beginPath(); g.arc(x, 153, 12, 0, Math.PI * 2); g.fillStyle = '#d6ad43'; g.fill(); g.beginPath(); g.arc(x, 153, 5, 0, Math.PI * 2); g.fillStyle = '#28251f'; g.fill(); }
      g.fillStyle = '#d38f35'; g.beginPath(); g.moveTo(320, 168); g.lineTo(308, 184); g.lineTo(332, 184); g.closePath(); g.fill();
      for (const x of [306, 320, 334]) { g.strokeStyle = pale; g.lineWidth = 5; g.beginPath(); g.moveTo(x, 260); g.lineTo(x - 5, 282); g.stroke(); }
    } else {
      g.fillStyle = fur; g.beginPath(); g.ellipse(311, 205, 112, 64, -0.05, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(407, 174, 53, 44, -0.3, 0, Math.PI * 2); g.fill();
      if (coelho) {
        g.fillStyle = fur; g.beginPath(); g.ellipse(388, 112, 13, 43, -0.2, 0, Math.PI * 2); g.ellipse(421, 109, 13, 46, 0.18, 0, Math.PI * 2); g.fill();
        g.fillStyle = pale; g.beginPath(); g.ellipse(388, 111, 5, 31, -0.2, 0, Math.PI * 2); g.ellipse(421, 108, 5, 34, 0.18, 0, Math.PI * 2); g.fill();
      } else {
        g.beginPath(); g.moveTo(379, 142); g.lineTo(387, 92); g.lineTo(414, 139); g.fill();
        g.beginPath(); g.moveTo(421, 139); g.lineTo(459, 103); g.lineTo(451, 156); g.fill();
      }
      g.fillStyle = pale; g.beginPath(); g.ellipse(435, 185, 29, 15, -0.18, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#2c2922'; g.beginPath(); g.arc(417, 163, 4, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(456, 178, 5, 0, Math.PI * 2); g.fill();
      g.fillStyle = pale; g.beginPath(); g.ellipse(coelho ? 199 : 227, 197, coelho ? 16 : 50, coelho ? 16 : 25, 0.5, 0, Math.PI * 2); g.fill();
      for (const x of [255, 282, 350, 377]) { g.strokeStyle = fur; g.lineWidth = 13; g.beginPath(); g.moveTo(x, 236); g.lineTo(x - 4, 286); g.stroke(); }
    }
    g.fillStyle = '#6f6658'; g.font = '12px Arial, sans-serif';
    const nota = coruja ? 'Modelo de ave taxidermizada para estudo de plumagem e morfologia.' :
      raposa ? 'Modelo de mamífero para observar crânio, pelagem, patas e adaptação ao ambiente.' :
        'Modelo de mamífero para observar a forma corporal e as adaptações das patas.';
    g.fillText(nota, 32, 345);
    g.fillText('Peça demonstrativa; não é um animal vivo nem uma fotografia de espécime real.', 32, 365);
  }
  const PARTES_CEREBRO = [
    { nome: 'Lobo frontal', detalhe: 'Participa do planejamento, da tomada de decisões, da linguagem e do controle de movimentos voluntários.', marcador: [184, 169] },
    { nome: 'Lobo parietal', detalhe: 'Integra informações sensoriais, como toque, temperatura e posição do corpo.', marcador: [286, 132] },
    { nome: 'Lobo temporal', detalhe: 'Relaciona-se à audição, à memória e à compreensão da linguagem.', marcador: [292, 218] },
    { nome: 'Lobo occipital', detalhe: 'É a principal região de processamento das informações visuais.', marcador: [393, 166] },
    { nome: 'Cerebelo', detalhe: 'Ajuda a coordenar o equilíbrio, a postura e a precisão dos movimentos.', marcador: [430, 250] },
    { nome: 'Tronco encefálico', detalhe: 'Conecta o encéfalo à medula espinhal e participa de funções vitais automáticas.', marcador: [368, 270] },
  ];
  const PARTES_OLHO = [
    { nome: 'Córnea', detalhe: 'Camada transparente anterior que protege o olho e inicia a refração da luz.', marcador: [188, 198] },
    { nome: 'Íris', detalhe: 'Parte colorida que regula a quantidade de luz que entra pela pupila.', marcador: [231, 199] },
    { nome: 'Cristalino', detalhe: 'Lente natural que ajusta o foco da imagem sobre a retina.', marcador: [274, 200] },
    { nome: 'Retina', detalhe: 'Tecido sensível à luz que transforma estímulos luminosos em sinais nervosos.', marcador: [405, 172] },
    { nome: 'Nervo óptico', detalhe: 'Leva os sinais visuais da retina em direção ao cérebro.', marcador: [476, 208] },
  ];
  const PARTES_OSSOS_HUMANOS = [
    { nome: 'Crânio', detalhe: 'Protege o encéfalo e dá suporte às estruturas da face.', marcador: [320, 80] },
    { nome: 'Clavícula', detalhe: 'Liga o esterno ao ombro e ajuda a estabilizar a cintura escapular.', marcador: [292, 128] },
    { nome: 'Costelas e esterno', detalhe: 'Formam a caixa torácica, que protege o coração e os pulmões.', marcador: [320, 174] },
    { nome: 'Coluna vertebral', detalhe: 'Sustenta o tronco e protege a medula espinhal.', marcador: [320, 225] },
    { nome: 'Úmero', detalhe: 'Osso do braço, entre o ombro e o cotovelo.', marcador: [272, 164] },
    { nome: 'Rádio e ulna', detalhe: 'Ossos do antebraço, entre o cotovelo e o punho.', marcador: [260, 213] },
    { nome: 'Pelve', detalhe: 'Conecta o tronco aos membros inferiores e protege órgãos pélvicos.', marcador: [320, 253] },
    { nome: 'Fêmur', detalhe: 'Osso da coxa e o mais longo do corpo humano.', marcador: [299, 293] },
    { nome: 'Patela', detalhe: 'Osso anterior do joelho que protege a articulação e auxilia sua extensão.', marcador: [300, 324] },
    { nome: 'Tíbia e fíbula', detalhe: 'Ossos da perna que ligam o joelho ao tornozelo.', marcador: [296, 356] },
  ];
  function desenharAnatomiaHumana(canvas, item) {
    const g = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#f3efe6'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#29313a'; g.font = 'bold 16px sans-serif'; g.textAlign = 'center';
    g.fillText(item.anatomiaId === 'cerebro' ? 'CÉREBRO HUMANO · VISTA LATERAL' : item.anatomiaId === 'olho' ? 'OLHO HUMANO · CORTE ESQUEMÁTICO' : 'ESQUELETO HUMANO · VISTA ANTERIOR', w / 2, 30);
    g.font = '12px sans-serif'; g.fillStyle = '#5c646b';
    g.fillText('Ilustração educativa, não diagnóstica', w / 2, h - 17);
    if (item.anatomiaId === 'cerebro') {
      const contorno = () => {
        g.beginPath();
        g.moveTo(132, 194); g.bezierCurveTo(120, 157, 145, 123, 181, 113);
        g.bezierCurveTo(205, 91, 247, 99, 269, 108); g.bezierCurveTo(302, 91, 345, 102, 361, 117);
        g.bezierCurveTo(399, 112, 432, 138, 442, 168); g.bezierCurveTo(460, 201, 438, 225, 412, 235);
        g.bezierCurveTo(381, 251, 342, 247, 311, 240); g.bezierCurveTo(270, 258, 226, 247, 205, 235);
        g.bezierCurveTo(168, 238, 139, 221, 132, 194); g.closePath();
      };
      g.save(); contorno(); g.clip();
      g.fillStyle = '#e99eae'; g.fillRect(120, 92, 130, 180);
      g.fillStyle = '#d790a8'; g.fillRect(250, 92, 110, 180);
      g.fillStyle = '#c77b98'; g.fillRect(360, 92, 100, 180);
      g.fillStyle = '#d987a0'; g.fillRect(240, 194, 125, 78);
      g.restore();
      contorno(); g.strokeStyle = '#87515e'; g.lineWidth = 3; g.stroke();
      g.strokeStyle = 'rgba(126,65,84,0.65)'; g.lineWidth = 2;
      for (const [x, y] of [[174, 151], [219, 131], [273, 122], [323, 135], [380, 143], [212, 202], [281, 222], [350, 205], [395, 184]]) {
        g.beginPath(); g.moveTo(x - 15, y); g.bezierCurveTo(x - 8, y - 14, x + 7, y + 13, x + 15, y - 2); g.stroke();
      }
      g.beginPath(); g.ellipse(419, 244, 27, 18, -0.25, 0, Math.PI * 2); g.fillStyle = '#d8a0ad'; g.fill(); g.strokeStyle = '#87515e'; g.lineWidth = 2; g.stroke();
      for (let y = 237; y < 254; y += 6) { g.beginPath(); g.moveTo(399, y); g.quadraticCurveTo(418, y - 5, 439, y); g.stroke(); }
      g.beginPath(); g.moveTo(358, 222); g.quadraticCurveTo(366, 248, 363, 279); g.lineTo(379, 279); g.quadraticCurveTo(380, 250, 399, 232); g.closePath();
      g.fillStyle = '#bd8791'; g.fill(); g.strokeStyle = '#87515e'; g.stroke();
    } else if (item.anatomiaId === 'olho') {
      g.beginPath(); g.ellipse(312, 201, 128, 88, 0, 0, Math.PI * 2); g.fillStyle = '#fffdf8'; g.fill(); g.strokeStyle = '#526b78'; g.lineWidth = 4; g.stroke();
      g.beginPath(); g.ellipse(313, 201, 111, 70, 0, 0, Math.PI * 2); g.fillStyle = '#d9eaf0'; g.fill();
      g.beginPath(); g.ellipse(192, 201, 25, 63, 0, 0, Math.PI * 2); g.fillStyle = '#b7e0e8'; g.fill(); g.strokeStyle = '#526b78'; g.lineWidth = 3; g.stroke();
      g.beginPath(); g.ellipse(232, 201, 25, 37, 0, 0, Math.PI * 2); g.fillStyle = '#51a2a3'; g.fill(); g.strokeStyle = '#2c6570'; g.lineWidth = 3; g.stroke();
      g.beginPath(); g.ellipse(240, 201, 10, 23, 0, 0, Math.PI * 2); g.fillStyle = '#202b36'; g.fill();
      g.beginPath(); g.ellipse(274, 201, 20, 39, 0, 0, Math.PI * 2); g.fillStyle = '#f4df9a'; g.strokeStyle = '#ab8d48'; g.lineWidth = 2; g.fill(); g.stroke();
      g.beginPath(); g.ellipse(312, 201, 119, 78, 0, -0.95, 0.95); g.strokeStyle = '#cd5b63'; g.lineWidth = 7; g.stroke();
      g.beginPath(); g.moveTo(434, 195); g.lineTo(487, 208); g.lineTo(434, 221); g.closePath(); g.fillStyle = '#f0d7b4'; g.fill(); g.strokeStyle = '#8d7457'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#38434c'; g.font = '13px sans-serif'; g.textAlign = 'center'; g.fillText('frente', 190, 294); g.fillText('fundo do olho', 404, 294);
    } else {
      const osso = (x1, y1, x2, y2, largura) => {
        g.lineCap = 'round'; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2);
        g.strokeStyle = '#a29474'; g.lineWidth = largura + 4; g.stroke();
        g.strokeStyle = '#f4ecd5'; g.lineWidth = largura; g.stroke();
      };
      const junta = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = '#f4ecd5'; g.strokeStyle = '#a29474'; g.lineWidth = 2; g.fill(); g.stroke(); };
      g.beginPath(); g.ellipse(320, 81, 24, 29, 0, 0, Math.PI * 2); g.fillStyle = '#f4ecd5'; g.strokeStyle = '#a29474'; g.lineWidth = 3; g.fill(); g.stroke();
      g.beginPath(); g.arc(312, 80, 5, 0, Math.PI * 2); g.arc(328, 80, 5, 0, Math.PI * 2); g.fillStyle = '#7e735e'; g.fill();
      osso(320, 111, 320, 248, 7); osso(288, 127, 352, 127, 6);
      for (let i = 0; i < 5; i++) {
        const y = 143 + i * 13;
        g.beginPath(); g.moveTo(320, y); g.quadraticCurveTo(292, y + 2, 286, y + 13); g.moveTo(320, y); g.quadraticCurveTo(348, y + 2, 354, y + 13);
        g.strokeStyle = '#b2a27e'; g.lineWidth = 4; g.stroke();
      }
      osso(288, 129, 268, 169, 6); osso(268, 169, 260, 212, 5); osso(275, 170, 271, 212, 4);
      osso(352, 129, 372, 169, 6); osso(372, 169, 380, 212, 5); osso(365, 170, 369, 212, 4);
      junta(268, 169, 7); junta(372, 169, 7); junta(260, 212, 5); junta(380, 212, 5);
      osso(299, 245, 341, 245, 7); osso(299, 245, 291, 294, 7); osso(341, 245, 349, 294, 7);
      osso(291, 294, 298, 324, 6); osso(349, 294, 342, 324, 6); junta(291, 294, 7); junta(349, 294, 7);
      osso(298, 324, 294, 367, 5); osso(306, 324, 306, 367, 4); osso(342, 324, 346, 367, 5); osso(334, 324, 334, 367, 4);
      osso(294, 367, 280, 374, 5); osso(346, 367, 360, 374, 5);
      for (let i = 0; i < 3; i++) { osso(254 + i * 4, 213, 250 + i * 5, 223, 2); osso(386 + i * 4, 213, 390 + i * 5, 223, 2); }
    }
    (item.partes || []).forEach((parte, index) => {
      const [x, y] = parte.marcador, active = item.highlightPart === index;
      g.beginPath(); g.arc(x, y, active ? 12 : 10, 0, Math.PI * 2);
      g.fillStyle = active ? '#d34f3f' : '#267487'; g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#ffffff'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(index + 1), x, y + 0.5);
    });
    g.textBaseline = 'alphabetic';
  }
  function abrirModeloAnatomico(game, item) {
    const panel = document.getElementById('anatomyPanel');
    const canvas = document.getElementById('anatomyCanvas');
    const title = document.getElementById('anatomyTitle');
    const description = document.getElementById('anatomyDescription');
    const legendTitle = document.getElementById('anatomyLegendTitle');
    const list = document.getElementById('anatomyList');
    const close = document.getElementById('anatomyClose');
    if (!panel || !canvas || !title || !description || !legendTitle || !list || !close) throw new Error('Painel anatômico incompleto.');
    const stuffed = item.variant && item.variant.indexOf('taxidermia-') === 0;
    const humanTitles = { cerebro: 'Cérebro humano', olho: 'Olho humano', 'ossos-humanos': 'Esqueleto humano' };
    const modelTitle = item.titulo || humanTitles[item.anatomiaId] || 'Modelo anatômico didático';
    title.textContent = modelTitle;
    description.textContent = item.texto;
    canvas.setAttribute('aria-label', 'Ilustração educativa do modelo: ' + modelTitle);
    if (item.anatomiaId) {
      const partes = item.anatomiaId === 'cerebro' ? PARTES_CEREBRO : item.anatomiaId === 'olho' ? PARTES_OLHO : PARTES_OSSOS_HUMANOS;
      item.partes = partes;
      desenharAnatomiaHumana(canvas, item);
      legendTitle.textContent = item.anatomiaId === 'ossos-humanos' ? 'Ossos humanos identificados' : 'Partes identificadas';
      list.innerHTML = '';
      const selecionarParte = (index) => {
        item.highlightPart = index;
        desenharAnatomiaHumana(canvas, item);
        Array.from(list.children).forEach((row, i) => {
          row.classList.toggle('is-highlighted', i === index);
          row.setAttribute('aria-pressed', i === index ? 'true' : 'false');
        });
      };
      partes.forEach((parte, i) => {
        const row = document.createElement('li'), strong = document.createElement('strong'), span = document.createElement('span');
        strong.textContent = parte.nome; span.textContent = parte.detalhe;
        row.tabIndex = 0; row.setAttribute('role', 'button');
        row.setAttribute('aria-pressed', item.highlightPart === i ? 'true' : 'false');
        if (item.highlightPart === i) row.classList.add('is-highlighted');
        row.onclick = () => selecionarParte(i);
        row.onkeydown = (ev) => {
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); selecionarParte(i); }
        };
        row.append(strong, span); list.appendChild(row);
      });
      canvas.onclick = (ev) => {
        const bounds = canvas.getBoundingClientRect();
        const cx = (ev.clientX - bounds.left) * canvas.width / bounds.width;
        const cy = (ev.clientY - bounds.top) * canvas.height / bounds.height;
        const marker = partes.reduce((nearest, part, index) => {
          const d = Math.hypot(part.marcador[0] - cx, part.marcador[1] - cy);
          return d < nearest.d ? { index, d } : nearest;
        }, { index: -1, d: 20 });
        if (marker.index >= 0) {
          selecionarParte(marker.index);
          list.children[marker.index].scrollIntoView({ block: 'nearest' });
        }
      };
    } else if (stuffed) {
      desenharAnimalVet(canvas, item);
      canvas.onclick = null;
      legendTitle.textContent = 'Identificação do modelo';
      list.innerHTML = '';
      for (const [label, value] of [['Espécie', item.especie], ['Observação', item.texto], ['Uso didático', 'A peça permite observar características externas sem dissecar ou manipular um animal vivo.']]) {
        const row = document.createElement('li'), strong = document.createElement('strong'), span = document.createElement('span');
        strong.textContent = label; span.textContent = value; row.append(strong, span); list.appendChild(row);
      }
    } else {
      desenharEsqueletoVet(canvas, item);
      legendTitle.textContent = 'Ossos identificados';
      list.innerHTML = '';
      const bones = item.bones || OSSOS_CANINO;
      const selecionarOsso = (index) => {
        item.highlightBone = index;
        desenharEsqueletoVet(canvas, item);
        Array.from(list.children).forEach((row, i) => {
          row.classList.toggle('is-highlighted', i === index);
          row.setAttribute('aria-pressed', i === index ? 'true' : 'false');
        });
      };
      bones.forEach((osso, i) => {
        const row = document.createElement('li'), strong = document.createElement('strong'), span = document.createElement('span');
        strong.textContent = osso.nome; span.textContent = osso.detalhe;
        row.tabIndex = 0;
        row.setAttribute('role', 'button');
        row.setAttribute('aria-pressed', item.highlightBone === i ? 'true' : 'false');
        if (item.highlightBone === i) row.classList.add('is-highlighted');
        row.onclick = () => selecionarOsso(i);
        row.onkeydown = (ev) => {
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); selecionarOsso(i); }
        };
        row.append(strong, span); list.appendChild(row);
      });
      canvas.onclick = (ev) => {
        const bounds = canvas.getBoundingClientRect();
        const cx = (ev.clientX - bounds.left) * canvas.width / bounds.width;
        const cy = (ev.clientY - bounds.top) * canvas.height / bounds.height;
        const marker = marcadoresOssosVet(item).reduce((nearest, point, index) => {
          const d = Math.hypot(point[0] - cx, point[1] - cy);
          return d < nearest.d ? { index, d } : nearest;
        }, { index: -1, d: 18 });
        if (marker.index >= 0) {
          selecionarOsso(marker.index);
          list.children[marker.index].scrollIntoView({ block: 'nearest' });
        }
      };
    }
    close.onclick = () => fecharModeloAnatomico(game);
    game.locked = true;
    panel.classList.add('is-open');
    if (DL.sfx) DL.sfx.blip();
  }
  function fecharModeloAnatomico(game) {
    const panel = document.getElementById('anatomyPanel');
    if (panel) panel.classList.remove('is-open');
    if (game) game.locked = false;
  }
  function itens5() {
    const out = [
      painel('n', T, T, 17 * T, pintarFundo5),
      painel('o', T, T, 9 * T, pintarLado5),
    ];
    const ossosBovino = OSSOS_CANINO.map((osso, i) => ({
      nome: i === 0 ? 'Crânio bovino' : i === 1 ? 'Mandíbula' : osso.nome,
      detalhe: i === 0 ? 'O crânio protege o encéfalo; os chifres se apoiam nos processos ósseos frontais.' :
        i === 7 ? 'As costelas bovinas formam a caixa torácica e se articulam às vértebras torácicas.' :
          i === 12 ? 'O fêmur conecta a pelve ao joelho e sustenta parte do peso corporal.' : osso.detalhe,
    }));
    const bancadas = [
      { id: 'A', tx: 3, specimens: [
        { variant: 'esqueleto-canino', y: 1.7, titulo: 'Esqueleto de cão', especie: 'Cão doméstico', texto: 'Modelo anatômico de um cão em vista lateral. Os números na ilustração correspondem à lista de ossos; selecione também um osso exposto para destacar sua região.', bones: OSSOS_CANINO },
        { variant: 'cranio-canino', y: 2.95, titulo: 'Crânio canino', especie: 'Cão doméstico', texto: 'Observe a caixa craniana, as órbitas, a mandíbula e o focinho. O formato dos dentes está relacionado à alimentação da espécie.', bones: OSSOS_CANINO, highlightBone: 0 },
        { variant: 'femur', y: 4.15, titulo: 'Fêmur canino', especie: 'Cão doméstico', texto: 'Osso longo da coxa, entre a articulação do quadril e o joelho. Trabalha com músculos e articulações durante a locomoção.', bones: OSSOS_CANINO, highlightBone: 12 },
        { variant: 'taxidermia-raposa', y: 5.35, titulo: 'Raposa empalhada', especie: 'Raposa · modelo taxidermizado', texto: 'A peça didática permite observar a forma do crânio, a pelagem e a estrutura das patas de um mamífero.', stuffed: true },
      ] },
      { id: 'B', tx: 8, specimens: [
        { variant: 'esqueleto-bovino', y: 1.7, titulo: 'Esqueleto bovino', especie: 'Bovino', texto: 'Modelo anatômico bovino em vista lateral. A lista identifica os principais ossos do esqueleto e suas funções.', bones: ossosBovino },
        { variant: 'cranio-bovino', y: 2.95, titulo: 'Crânio bovino', especie: 'Bovino', texto: 'Compare o crânio bovino com o canino: a forma do focinho, da dentição e dos processos frontais varia entre espécies.', bones: ossosBovino, highlightBone: 0 },
        { variant: 'costelas', y: 4.15, titulo: 'Costelas bovinas', especie: 'Bovino', texto: 'As costelas articulam-se com as vértebras torácicas, formando a caixa que protege coração e pulmões.', bones: ossosBovino, highlightBone: 7 },
        { variant: 'taxidermia-coruja', y: 5.35, titulo: 'Coruja empalhada', especie: 'Coruja · modelo taxidermizado', texto: 'Modelo de ave para observar o formato das asas, a plumagem, os olhos voltados para a frente e as patas.', stuffed: true },
      ] },
      { id: 'C', tx: 13, specimens: [
        { variant: 'esqueleto-felino', y: 1.7, titulo: 'Esqueleto de gato', especie: 'Gato doméstico', texto: 'Modelo de esqueleto felino em vista lateral. Compare a coluna flexível, os membros e as patas com os demais modelos.', bones: OSSOS_CANINO },
        { variant: 'cranio-felino', y: 2.95, titulo: 'Crânio felino', especie: 'Gato doméstico', texto: 'Observe as órbitas, o focinho curto e a mandíbula. A dentição dos felinos é adaptada para cortar e prender alimento.', bones: OSSOS_CANINO, highlightBone: 0 },
        { variant: 'pelve', y: 4.15, titulo: 'Pelve e membro posterior', especie: 'Modelo comparativo', texto: 'A pelve liga os membros posteriores à coluna. A articulação do quadril permite movimentos amplos do membro.', bones: OSSOS_CANINO, highlightBone: 11 },
        { variant: 'taxidermia-coelho', y: 5.35, titulo: 'Coelho empalhado', especie: 'Coelho · modelo taxidermizado', texto: 'Modelo de mamífero para observar as proporções corporais, as patas e características externas da espécie.', stuffed: true },
      ] },
    ];
    bancadas.forEach((b) => {
      const host = 'VET-BANCADA-' + b.id;
      out.push({ id: host, kind: 'table', variant: 'vet', tx: b.tx, ty: 1, tw: 2, th: 5,
        solid: true, drawIso: desenharBancadaVet, isoH: 28 });
      for (const specimen of b.specimens) {
        const tx = b.tx + 0.5;
        out.push(Object.assign(sobre(host, 'modelo-veterinario', tx, specimen.y, Object.assign({}, specimen, {
          drawIso: desenharModeloVet, isoH: 34,
          useDist: 30, // (o modelo fica no meio da bancada de 2 tiles: de qualquer lado dá para examinar)
        })), ver('Examinar ' + specimen.titulo.toLowerCase(), specimen.texto), ponto(tx * T + 8, specimen.y * T + 8)));
      }
      for (const y of [2, 4, 6]) {
        out.push(banco(b.tx - 1, y, 'L'));
        // (o lado de cá da bancada C é o corredor até o armário e o desafio dela: sem banquetas ali)
        if (b.id !== 'C') out.push(banco(b.tx + 2, y, 'O'));
      }
    });
    // desafios de Medicina Veterinária: ao lado dos modelos, na metade direita das bancadas A e C
    out.push(folhaDesafio('VET-BANCADA-A', 'vet_dose', bancadas[0].tx + 1.3, 3.55, 26));
    out.push(folhaDesafio('VET-BANCADA-C', 'vet_hidratacao', bancadas[2].tx + 1.3, 3.55, 26));
    // minigame "Clínica Veterinária" (minigames/vet.js): mesa cirúrgica no espaço livre perto da porta
    const mgVet = DL.Minigames && DL.Minigames.vet_pequenos;
    out.push(Object.assign({
      id: 'VET-MESA-CIRURGICA', kind: 'minigame', minigameId: 'vet_pequenos', tx: 12, ty: 7, tw: 3, th: 1, solid: true,
      drawIso: desenharMesaCirurgicaVet, isoH: 26,
    }, ver('Jogar · ' + (mgVet ? mgVet.titulo : 'Clínica Veterinária'), 'Minigame de Medicina Veterinária: cirurgia em pequenos animais ou odontologia equina.'),
    ponto(13.5 * T, 7 * T + 8)));
    out.push(Object.assign({
      id: 'VET-ARMARIO', kind: 'armario-vet', tx: 16, ty: 1, th: 5, solid: true,
      drawIso: desenharArmario, isoH: 26,
    }, ver('Ver o armário', 'Armário de apoio para guardar materiais didáticos e modelos anatômicos.'),
    ponto(16 * T + 8, 4 * T + 8)));
    out.push({
      id: 'PORTA', kind: 'porta', front: true, sala: 5, tx: S5.porta, ty: 9, solid: false,
      drawIso: F.desenharPorta, isoRect: [S5.porta * T, 9 * T, S5.porta * T + T, 9 * T + 4], isoH: 36,
      to: 'faculdade', toSpawn: F.VOLTA[5], ponto: [S5.porta * T + 8, 9 * T - 6],
    });
    return out;
  }

  /* ================================================================== */
  /* Sala 7 · Sala de aula                                               */
  /* ================================================================== */
  const S7 = { W: 18, H: 10, porta: 3 };
  const S9 = { W: 20, H: 12, porta: 4 };
  const numeroPt = (valor, casas) => valor.toFixed(casas).replace('.', ',');
  function lerNumeroResposta(texto) {
    const match = String(texto).trim().match(/^([-+]?(?:\d+(?:[.,]\d+)?|[.,]\d+))\s*(%|m)?$/i);
    if (!match) return null;
    const numero = Number(match[1].replace(',', '.'));
    return Number.isFinite(numero) ? { numero, unidade: (match[2] || '').toLowerCase() } : null;
  }
  function lerListaNumerica(texto) {
    return (String(texto).match(/[-+]?(?:\d+(?:[.,]\d+)?|[.,]\d+)/g) || [])
      .map((valor) => Number(valor.replace(',', '.')));
  }
  function atividadeNumerica(config) {
    const tolerancia = config.tolerancia == null ? 0.0001 : config.tolerancia;
    return {
      materia: config.materia,
      titulo: config.titulo,
      pergunta: config.pergunta,
      placeholder: config.placeholder,
      cor: config.cor,
      validar(texto) {
        const entrada = lerNumeroResposta(texto);
        return !!entrada && !entrada.unidade && Math.abs(entrada.numero - config.valor) <= tolerancia;
      },
      resolver() { return { passos: config.passos, resposta: config.resposta }; },
    };
  }
  const ATIVIDADES_AULA = {
    integral: {
      materia: 'Cálculo I',
      titulo: 'Integral por substituição',
      pergunta: 'Calcule ∫₀¹ x · e^(x²) dx.',
      placeholder: 'Ex.: 0,8591',
      cor: '#d94d3d',
      validar(texto) {
        const entrada = lerNumeroResposta(texto);
        return !!entrada && !entrada.unidade && Math.abs(entrada.numero - (Math.E - 1) / 2) <= 0.0002;
      },
      resolver() {
        const resposta = (Math.E - 1) / 2;
        return {
          passos: [
            'Use u = x²; então du = 2x dx e x dx = du/2.',
            'Com os novos limites, x = 0 → u = 0 e x = 1 → u = 1.',
            'A integral fica (1/2)∫₀¹ eᵘ du = (1/2)[eᵘ]₀¹ = (e − 1)/2.',
          ],
          resposta: `(e − 1)/2 ≈ ${numeroPt(resposta, 4)}`,
        };
      },
    },
    algebra: {
      materia: 'Álgebra Linear',
      titulo: 'Sistema linear por eliminação',
      pergunta: 'Resolva o sistema:\n2x + y − z = 5\nx + 3y + 2z = 5\n3x − y + z = 0.',
      placeholder: 'Ex.: 1; 2; -1 (x; y; z)',
      cor: '#367bb8',
      validar(texto) {
        const valores = lerListaNumerica(texto);
        return valores.length === 3 && [1, 2, -1].every((valor, i) => Math.abs(valores[i] - valor) <= 0.000001);
      },
      resolver() {
        const matriz = [[2, 1, -1, 5], [1, 3, 2, 5], [3, -1, 1, 0]];
        for (let j = 0; j < 4; j++) {
          matriz[1][j] -= 0.5 * matriz[0][j];
          matriz[2][j] -= 1.5 * matriz[0][j];
        }
        for (let j = 0; j < 4; j++) matriz[2][j] += matriz[1][j];
        const z = matriz[2][3] / matriz[2][2];
        const y = (matriz[1][3] - matriz[1][2] * z) / matriz[1][1];
        const x = (matriz[0][3] - matriz[0][1] * y - matriz[0][2] * z) / matriz[0][0];
        const fmt = (n) => Number.isInteger(n) ? String(n) : String(Number(n.toFixed(2))).replace('.', ',');
        const linhas = matriz.map((linha) => `[${linha.map(fmt).join(', ')}]`).join('  ');
        return {
          passos: [
            'Na matriz aumentada, aplique R₂ ← R₂ − (1/2)R₁ e R₃ ← R₃ − (3/2)R₁.',
            'Depois, aplique R₃ ← R₃ + R₂. Matriz triangular resultante: ' + linhas + '.',
            `Retro-substituindo: z = ${fmt(z)}; 2,5y + 2,5z = 2,5, então y = ${fmt(y)}; 2x + y − z = 5, então x = ${fmt(x)}.`,
          ],
          resposta: `x = ${fmt(x)}, y = ${fmt(y)}, z = ${fmt(z)}`,
        };
      },
    },
    probabilidade: {
      materia: 'Probabilidade e Estatística',
      titulo: 'Teorema de Bayes',
      pergunta: 'Uma condição afeta 2% da população. Um teste tem sensibilidade de 95% e especificidade de 90%. Dado um resultado positivo, qual é a probabilidade de a pessoa realmente ter a condição?',
      placeholder: 'Ex.: 16,24% ou 0,1624',
      cor: '#8a62b5',
      validar(texto) {
        const entrada = lerNumeroResposta(texto);
        if (!entrada || entrada.unidade === 'm') return false;
        const probabilidade = entrada.unidade === '%' || entrada.numero > 1 ? entrada.numero / 100 : entrada.numero;
        return Math.abs(probabilidade - 0.1623931623931624) <= 0.00015;
      },
      resolver() {
        const prevalencia = 0.02, sensibilidade = 0.95, falsoPositivo = 1 - 0.9;
        const positivosVerdadeiros = prevalencia * sensibilidade;
        const positivosFalsos = (1 - prevalencia) * falsoPositivo;
        const resposta = positivosVerdadeiros / (positivosVerdadeiros + positivosFalsos);
        return {
          passos: [
            `P(condição e positivo) = 0,02 × 0,95 = ${numeroPt(positivosVerdadeiros, 4)}.`,
            `P(positivo sem condição) = 0,98 × 0,10 = ${numeroPt(positivosFalsos, 4)}.`,
            `Por Bayes, P(condição | positivo) = ${numeroPt(positivosVerdadeiros, 4)} ÷ (${numeroPt(positivosVerdadeiros, 4)} + ${numeroPt(positivosFalsos, 4)}).`,
          ],
          resposta: `${numeroPt(resposta * 100, 2)}%`,
        };
      },
    },
    oscilador: {
      materia: 'Física II · Oscilações',
      titulo: 'Oscilador massa-mola',
      pergunta: 'Uma massa de 2 kg está presa a uma mola de constante k = 18 N/m. No instante inicial, x₀ = 0,10 m e v₀ = 0,60 m/s. Determine x(t) e a amplitude do movimento. Para conferir, informe apenas a amplitude final em metros.',
      placeholder: 'Ex.: 0,2236 m',
      cor: '#32826a',
      validar(texto) {
        const entrada = lerNumeroResposta(texto);
        return !!entrada && entrada.unidade !== '%' &&
          Math.abs(entrada.numero - Math.hypot(0.1, 0.6 / Math.sqrt(18 / 2))) <= 0.0001;
      },
      resolver() {
        const massa = 2, k = 18, x0 = 0.1, v0 = 0.6;
        const omega = Math.sqrt(k / massa), coeficienteSeno = v0 / omega;
        const amplitude = Math.hypot(x0, coeficienteSeno);
        return {
          passos: [
            `A frequência angular é ω = √(k/m) = √(18/2) = ${numeroPt(omega, 2)} rad/s.`,
            `A solução geral é x(t) = x₀ cos(ωt) + (v₀/ω) sen(ωt). Substituindo os dados: x(t) = ${numeroPt(x0, 2)} cos(${numeroPt(omega, 2)}t) + ${numeroPt(coeficienteSeno, 2)} sen(${numeroPt(omega, 2)}t) m.`,
            `A amplitude é A = √(x₀² + (v₀/ω)²) = ${numeroPt(amplitude, 4)} m.`,
          ],
          resposta: `x(t) = ${numeroPt(x0, 2)} cos(${numeroPt(omega, 0)}t) + ${numeroPt(coeficienteSeno, 2)} sen(${numeroPt(omega, 0)}t) m; amplitude A ≈ ${numeroPt(amplitude, 4)} m.`,
        };
      },
    },
    ef_frequencia: atividadeNumerica({
      materia: 'Educação Física', titulo: 'Zona de esforço moderado',
      pergunta: 'Uma pessoa de 20 anos usa a estimativa FCmáx = 220 − idade. Qual é 60% da FCmáx, em bpm? Informe apenas o número.',
      placeholder: 'Somente o número · Ex.: 120', cor: '#2f6d8b', valor: 120,
      passos: [
        'FCmáx estimada = 220 − 20 = 200 bpm.',
        '60% de 200 = 0,60 × 200 = 120 bpm.',
        'A fórmula fornece apenas uma estimativa didática, não uma prescrição de treino.',
      ],
      resposta: '120 bpm',
    }),
    ef_velocidade: atividadeNumerica({
      materia: 'Educação Física', titulo: 'Velocidade média na corrida',
      pergunta: 'Uma aluna corre 1,2 km em 8 minutos. Qual é a velocidade média em km/h? Informe apenas o número.',
      placeholder: 'Somente o número · Ex.: 9', cor: '#2f6d8b', valor: 9,
      passos: [
        'Converta o tempo: 8 minutos = 8 ÷ 60 horas.',
        'Velocidade média = distância ÷ tempo = 1,2 ÷ (8/60) = 9 km/h.',
      ],
      resposta: '9 km/h',
    }),
    ef_imc: atividadeNumerica({
      materia: 'Educação Física', titulo: 'Índice de massa corporal',
      pergunta: 'Uma pessoa tem massa de 70 kg e altura de 1,75 m. Calcule o IMC em kg/m². Informe apenas o número.',
      placeholder: 'Somente o número · Ex.: 22,86', cor: '#2f6d8b', valor: 70 / (1.75 * 1.75), tolerancia: 0.02,
      passos: [
        'IMC = massa ÷ altura².',
        'IMC = 70 ÷ (1,75 × 1,75) ≈ 22,86 kg/m².',
        'O IMC é um indicador geral e não avalia sozinho a composição corporal.',
      ],
      resposta: '22,86 kg/m²',
    }),
    agro_populacao: atividadeNumerica({
      materia: 'Agronomia', titulo: 'População de plantas por hectare',
      pergunta: 'Uma cultura usa espaçamento de 0,8 m entre linhas e 0,5 m entre plantas. Quantas plantas cabem teoricamente em 1 hectare (10.000 m²)? Informe apenas o número.',
      placeholder: 'Somente o número · Ex.: 25000', cor: '#54783b', valor: 25000,
      passos: [
        'Área por planta = 0,8 × 0,5 = 0,4 m².',
        'População teórica = 10.000 ÷ 0,4 = 25.000 plantas por hectare.',
      ],
      resposta: '25.000 plantas/ha',
    }),
    agro_irrigacao: atividadeNumerica({
      materia: 'Agronomia', titulo: 'Volume de irrigação',
      pergunta: 'Uma lâmina de 6 mm será aplicada em 0,5 hectare. Sabendo que 1 mm equivale a 1 L/m², qual volume de água será usado? Informe apenas o número de litros.',
      placeholder: 'Somente o número · Ex.: 30000', cor: '#54783b', valor: 30000,
      passos: [
        '0,5 hectare = 5.000 m².',
        'Cada milímetro corresponde a 1 L/m²; portanto, 6 mm = 6 L/m².',
        'Volume = 6 × 5.000 = 30.000 litros.',
      ],
      resposta: '30.000 L',
    }),
    agro_adubo: atividadeNumerica({
      materia: 'Agronomia', titulo: 'Dose de fertilizante nitrogenado',
      pergunta: 'O plano requer 60 kg de nitrogênio por hectare. O fertilizante contém 20% de nitrogênio. Quantos kg do produto aplicar por hectare? Informe apenas o número.',
      placeholder: 'Somente o número · Ex.: 300', cor: '#54783b', valor: 300,
      passos: [
        'A fração de nitrogênio do produto é 20% = 0,20.',
        'Dose do produto = nutriente desejado ÷ fração = 60 ÷ 0,20 = 300 kg/ha.',
      ],
      resposta: '300 kg/ha',
    }),
    arq_escala: atividadeNumerica({
      materia: 'Arquitetura', titulo: 'Leitura de escala 1:100',
      pergunta: 'Em uma planta na escala 1:100, uma parede mede 4,5 cm no papel. Qual é o comprimento real em metros? Informe apenas o número.',
      placeholder: 'Somente o número · Ex.: 4,5', cor: '#a45a3a', valor: 4.5,
      passos: [
        'Na escala 1:100, 1 cm no desenho representa 100 cm reais.',
        '4,5 × 100 = 450 cm = 4,5 m.',
      ],
      resposta: '4,5 m',
    }),
    arq_area: atividadeNumerica({
      materia: 'Arquitetura', titulo: 'Área de um ambiente',
      pergunta: 'Um ambiente retangular mede 8 m por 12 m na dimensão real. Qual é sua área em m²? Informe apenas o número.',
      placeholder: 'Somente o número · Ex.: 96', cor: '#a45a3a', valor: 96,
      passos: [
        'Área do retângulo = comprimento × largura.',
        'Área = 12 × 8 = 96 m².',
      ],
      resposta: '96 m²',
    }),
    arq_rampa: atividadeNumerica({
      materia: 'Arquitetura', titulo: 'Desenvolvimento horizontal de rampa',
      pergunta: 'Em um exercício de projeto, uma rampa tem proporção 1:12. Para vencer um desnível de 0,75 m, qual deve ser o desenvolvimento horizontal? Informe o valor em metros, apenas o número.',
      placeholder: 'Somente o número · Ex.: 9', cor: '#a45a3a', valor: 9,
      passos: [
        'A proporção 1:12 indica 12 unidades horizontais para cada unidade vertical.',
        'Desenvolvimento horizontal = 0,75 × 12 = 9 m.',
      ],
      resposta: '9 m',
    }),
    // ---- Trivento: desafios dos cursos que ainda não tinham (pontos em desafios.js) ----
    ads_binario: atividadeNumerica({
      materia: 'ADS', titulo: 'Binário para decimal',
      pergunta: 'Converta o número binário 10110110 para decimal. Informe apenas o número.',
      placeholder: 'Somente o número · Ex.: 150', cor: '#3f6fd1', valor: 182,
      passos: [
        'Cada posição vale uma potência de 2: 128, 64, 32, 16, 8, 4, 2, 1.',
        'Somando as posições com 1: 128 + 32 + 16 + 4 + 2 = 182.',
      ],
      resposta: '182',
    }),
    ads_laco: atividadeNumerica({
      materia: 'ADS', titulo: 'Contando execuções de um laço',
      pergunta: 'Quantas vezes "cont = cont + 1" é executado?\n\nfor i de 1 até 10:\n    for j de i até 10:\n        cont = cont + 1\n\nInforme apenas o número.',
      placeholder: 'Somente o número · Ex.: 45', cor: '#3f6fd1', valor: 55,
      passos: [
        'Para i = 1 o laço interno roda 10 vezes; para i = 2, 9 vezes; … ; para i = 10, 1 vez.',
        'Total = 10 + 9 + … + 1 = 10 × 11 ÷ 2 = 55.',
      ],
      resposta: '55 execuções',
    }),
    eng_ohm: atividadeNumerica({
      materia: 'Engenharias', titulo: 'Circuito em série',
      pergunta: 'Uma fonte de 12 V alimenta dois resistores em série, de 4 Ω e 8 Ω. Qual é a corrente no circuito, em ampères? Informe apenas o número.',
      placeholder: 'Somente o número · Ex.: 2', cor: '#c9772b', valor: 1,
      passos: [
        'Em série as resistências se somam: R = 4 + 8 = 12 Ω.',
        'Pela Lei de Ohm, I = V ÷ R = 12 ÷ 12 = 1 A.',
      ],
      resposta: '1 A',
    }),
    eng_vazao: atividadeNumerica({
      materia: 'Engenharias', titulo: 'Velocidade em uma tubulação',
      pergunta: 'Uma tubulação conduz 0,02 m³/s de água e tem seção de 0,005 m². Qual é a velocidade média do escoamento, em m/s? Informe apenas o número.',
      placeholder: 'Somente o número · Ex.: 3', cor: '#c9772b', valor: 4,
      passos: [
        'Pela equação da continuidade, Q = v × A.',
        'v = Q ÷ A = 0,02 ÷ 0,005 = 4 m/s.',
      ],
      resposta: '4 m/s',
    }),
    bio_diluicao: atividadeNumerica({
      materia: 'Biomedicina', titulo: 'Diluição de solução',
      pergunta: 'Você tem 10 mL de uma solução a 2 mol/L e precisa diluí-la para 0,5 mol/L. Qual será o volume final, em mL? Informe apenas o número.',
      placeholder: 'Somente o número · Ex.: 25', cor: '#b04a7a', valor: 40,
      passos: [
        'Na diluição, C₁ × V₁ = C₂ × V₂.',
        'V₂ = (2 × 10) ÷ 0,5 = 40 mL.',
      ],
      resposta: '40 mL',
    }),
    bio_neubauer: atividadeNumerica({
      materia: 'Biomedicina', titulo: 'Contagem na câmara de Neubauer',
      pergunta: 'Na câmara de Neubauer você contou 100 células nos 4 quadrantes grandes (cada um com 0,1 µL). A amostra foi diluída 1:10. Quantas células há por µL na amostra original? Informe apenas o número.',
      placeholder: 'Somente o número · Ex.: 1000', cor: '#b04a7a', valor: 2500,
      passos: [
        'Volume contado = 4 × 0,1 µL = 0,4 µL.',
        'Células por µL na suspensão diluída = 100 ÷ 0,4 = 250.',
        'Corrigindo a diluição 1:10: 250 × 10 = 2.500 células/µL.',
      ],
      resposta: '2.500 células/µL',
    }),
    fisio_karvonen: atividadeNumerica({
      materia: 'Fisioterapia', titulo: 'Frequência cardíaca de treino (Karvonen)',
      pergunta: 'Um paciente de 30 anos tem FC de repouso de 70 bpm. Usando FCmáx = 220 − idade e a fórmula de Karvonen, qual é a FC alvo para 60% de intensidade? Informe apenas o número.',
      placeholder: 'Somente o número · Ex.: 130', cor: '#2b8a83', valor: 142,
      passos: [
        'FCmáx = 220 − 30 = 190 bpm.',
        'FC de reserva = 190 − 70 = 120 bpm.',
        'FC alvo = 70 + 0,60 × 120 = 142 bpm.',
      ],
      resposta: '142 bpm',
    }),
    fisio_adm: atividadeNumerica({
      materia: 'Fisioterapia', titulo: 'Amplitude de movimento do joelho',
      pergunta: 'Na goniometria, o joelho do paciente não estende totalmente (para em 10° de flexão) e flexiona até 125°. Qual é a amplitude de movimento total, em graus? Informe apenas o número.',
      placeholder: 'Somente o número · Ex.: 120', cor: '#2b8a83', valor: 115,
      passos: [
        'A amplitude é a diferença entre a posição final e a inicial do movimento.',
        'ADM = 125° − 10° = 115°.',
      ],
      resposta: '115°',
    }),
    vet_dose: atividadeNumerica({
      materia: 'Medicina Veterinária', titulo: 'Dose de medicamento para um cão',
      pergunta: 'Um cão de 15 kg precisa de 10 mg/kg de um medicamento com concentração de 50 mg/mL. Quantos mL devem ser administrados? Informe apenas o número.',
      placeholder: 'Somente o número · Ex.: 2,5', cor: '#7a5a2f', valor: 3,
      passos: [
        'Dose total = 15 kg × 10 mg/kg = 150 mg.',
        'Volume = 150 mg ÷ 50 mg/mL = 3 mL.',
      ],
      resposta: '3 mL',
    }),
    vet_hidratacao: atividadeNumerica({
      materia: 'Medicina Veterinária', titulo: 'Déficit de hidratação',
      pergunta: 'Um gato de 4 kg chegou com 8% de desidratação. Qual é o déficit de líquido, em mL? (Use déficit = peso × % de desidratação.) Informe apenas o número.',
      placeholder: 'Somente o número · Ex.: 250', cor: '#7a5a2f', valor: 320,
      passos: [
        'Déficit (L) = 4 kg × 0,08 = 0,32 L.',
        '0,32 L = 320 mL.',
      ],
      resposta: '320 mL',
    }),
  };
  // folha de desafio em cima de uma mesa/bancada de laboratório
  function folhaDesafio(host, atividadeId, x, y, z, px, py) {
    const atividade = ATIVIDADES_AULA[atividadeId];
    if (!atividade) throw new Error('Atividade não encontrada: ' + atividadeId);
    return Object.assign(
      sobre(host, 'atividade-aula', x, y, { atividadeId, drawIso: desenharFolhaAtividade, drawZ: z, isoH: z + 4 }),
      { id: host + '-DESAFIO-' + atividadeId },
      ver('Resolver desafio · ' + atividade.materia, 'Desafio de ' + atividade.materia + ': informe sua resposta e some pontos no ranking.'),
      ponto(px == null ? x * T + 8 : px, py == null ? y * T + 8 : py),
    );
  }
  function fecharAtividade(game) {
    const panel = document.getElementById('atividadePanel');
    if (panel) panel.classList.remove('is-open');
    if (game) game.locked = false;
  }
  const NAV_ALUNO_URL = 'https://aluno.triventoeducacao.com.br/login';
  function fecharComputadorCoordenacao(game) {
    const panel = document.getElementById('coordComputerPanel');
    const frame = document.getElementById('coordComputerFrame');
    if (!panel || !frame) throw new Error('Painel do computador da coordenação não encontrado.');
    panel.classList.remove('is-open');
    frame.src = 'about:blank';
    if (game) game.locked = false;
  }
  function abrirComputadorCoordenacao(game) {
    const panel = document.getElementById('coordComputerPanel');
    const frame = document.getElementById('coordComputerFrame');
    const close = document.getElementById('coordComputerClose');
    if (!panel || !frame || !close) throw new Error('Painel do computador da coordenação não encontrado.');
    frame.src = NAV_ALUNO_URL;
    close.onclick = () => fecharComputadorCoordenacao(game);
    panel.onclick = (event) => {
      if (event.target === panel) fecharComputadorCoordenacao(game);
    };
    game.locked = true;
    panel.classList.add('is-open');
    close.focus();
  }
  function abrirAtividade(game, item) {
    const panel = document.getElementById('atividadePanel');
    const materia = document.getElementById('atividadeMateria');
    const titulo = document.getElementById('atividadeTitle');
    const pergunta = document.getElementById('atividadeQuestion');
    const resolver = document.getElementById('atividadeSolve');
    const rascunho = document.getElementById('atividadeRascunho');
    const entrada = document.getElementById('atividadeRespostaManual');
    const conferir = document.getElementById('atividadeConferir');
    const feedback = document.getElementById('atividadeFeedback');
    const fechar = document.getElementById('atividadeClose');
    const resultado = document.getElementById('atividadeResultado');
    const passos = document.getElementById('atividadePassos');
    const resposta = document.getElementById('atividadeResposta');
    const atividade = ATIVIDADES_AULA[item.atividadeId];
    if (!panel || !materia || !titulo || !pergunta || !resolver || !rascunho || !entrada || !conferir || !feedback ||
        !fechar || !resultado || !passos || !resposta) {
      throw new Error('Painel de atividades incompleto.');
    }
    if (!atividade) throw new Error('Atividade de sala não encontrada: ' + item.atividadeId);
    materia.textContent = atividade.materia;
    titulo.textContent = atividade.titulo;
    pergunta.textContent = atividade.pergunta;
    rascunho.value = '';
    entrada.value = '';
    entrada.placeholder = atividade.placeholder;
    feedback.textContent = '';
    feedback.className = 'atividade__feedback';
    feedback.hidden = true;
    passos.replaceChildren();
    resposta.textContent = '';
    resultado.hidden = true;
    // Trivento: pontos e ranking (desafios.js)
    const D = DL.Desafios, info = D && D.info(item.atividadeId);
    const nivel = panel.querySelector('.atividade__nivel');
    const textoEstado = () => {
      if (!info) return 'Desafio · nível universitário';
      const cab = 'Desafio · ' + DL.nomeCurso(info.curso) + ' · ' + info.pontos + ' pts';
      if (!DL.Perfil || !DL.Perfil.atual()) return cab + ' · cadastre-se para pontuar';
      const st = D.estado(item.atividadeId);
      if (st === 'concluido') return cab + ' · ✓ concluído';
      if (st === 'revelado') return cab + ' · resolução vista (não pontua mais)';
      if (st === 'bloqueado') return cab + ' · tentativas esgotadas';
      return cab + ' · ' + D.tentativasRestantes(item.atividadeId) + ' tentativas';
    };
    if (nivel) nivel.textContent = textoEstado();
    resolver.textContent = info && D.estado(item.atividadeId) === 'aberto' && DL.Perfil && DL.Perfil.atual()
      ? 'Ver resolução (perde os pontos)' : 'Calcular automaticamente';
    const mostrar = (correta, texto, extra) => {
      feedback.className = 'atividade__feedback ' + (correta ? 'is-correct' : 'is-try');
      feedback.textContent = (correta
        ? 'Resposta correta!'
        : texto ? 'Ainda não bate. Revise seus passos.'
          : 'Digite uma resposta final para conferir.') + (extra || '');
      feedback.hidden = false;
    };
    conferir.onclick = async () => {
      const texto = entrada.value.trim();
      let correta = !!(texto && atividade.validar(texto));
      if (!info || !texto) return mostrar(correta, texto);
      conferir.disabled = true;
      let r;
      try { r = await D.responder(item.atividadeId, texto, correta); } finally { conferir.disabled = false; }
      if (!panel.classList.contains('is-open')) return; // fechou enquanto o servidor respondia
      if (r.motivo === 'ok' || r.motivo === 'erro') correta = r.motivo === 'ok'; // no modo supabase, quem decide é o servidor
      let extra = '';
      if (r.motivo === 'ok') {
        extra = ' +' + r.pontos + ' pontos em ' + DL.nomeCurso(r.curso) + '! (R para ver o ranking)';
        game.toast('+' + r.pontos + ' pts · ' + DL.nomeCurso(r.curso), 'ok');
        if (DL.sfx) DL.sfx.blip();
      } else if (r.motivo === 'erro') {
        extra = r.restantes > 0 ? ' Restam ' + r.restantes + ' tentativas valendo pontos.' : ' As tentativas valendo pontos acabaram.';
      } else if (r.motivo === 'sem-perfil' && correta) extra = ' Faça o cadastro para esse acerto valer pontos.';
      else if (r.motivo === 'revelado' && correta) extra = ' (Sem pontos: a resolução já tinha sido vista.)';
      else if (r.motivo === 'bloqueado' && correta) extra = ' (Sem pontos: as tentativas acabaram.)';
      else if (r.motivo === 'falha') extra = ' (Sem conexão com o servidor: a pontuação não foi registrada. Tente de novo.)';
      if (nivel) nivel.textContent = textoEstado();
      mostrar(correta, texto, extra);
      if (correta && r.motivo === 'sem-perfil') {
        setTimeout(() => { fecharAtividade(game); DL.Perfil.abrirCadastro('Você acertou! Cadastre-se para os próximos acertos valerem pontos no ranking.'); }, 1400);
      }
    };
    resolver.onclick = () => {
      if (info && D.estado(item.atividadeId) === 'aberto' && DL.Perfil && DL.Perfil.atual()) {
        if (!window.confirm('Ver a resolução faz este desafio deixar de valer pontos. Continuar?')) return;
        D.revelar(item.atividadeId);
        if (nivel) nivel.textContent = textoEstado();
        resolver.textContent = 'Calcular automaticamente';
      }
      const solucao = atividade.resolver();
      passos.replaceChildren(...solucao.passos.map((texto) => {
        const passo = document.createElement('li');
        passo.textContent = texto;
        return passo;
      }));
      resposta.textContent = solucao.resposta;
      feedback.hidden = true;
      resultado.hidden = false;
    };
    fechar.onclick = () => fecharAtividade(game);
    panel.onclick = (event) => {
      if (event.target === panel) fecharAtividade(game);
    };
    game.locked = true;
    panel.classList.add('is-open');
    rascunho.focus();
  }
  DL.Atividades = {
    listar() {
      return Object.keys(ATIVIDADES_AULA).map((id) => {
        const atividade = ATIVIDADES_AULA[id];
        return { id, materia: atividade.materia, titulo: atividade.titulo };
      });
    },
    abrir(id, game) {
      const atividade = ATIVIDADES_AULA[id];
      const jogador = game || DL.game;
      if (!atividade) throw new Error('Atividade não encontrada: ' + id);
      if (!jogador) throw new Error('O jogo ainda não está pronto para abrir atividades.');
      abrirAtividade(jogador, { atividadeId: id });
    },
  };
  function pintarFaixaTeto(g, W) {
    R(g, 0, 0, W, 9, '#f2f3f1');
    for (let x = 0; x < W; x += 16) R(g, x, 0, 1, 9, '#d9dcda');
    for (let y = 0; y < 9; y += 8) R(g, 0, y, W, 1, '#d9dcda');
  }
  function pintarBanner(g, x, y, w, h, fundo, detalhe, titulo, chamada) {
    R(g, x, y, w, h, fundo);
    R(g, x, y, w, 2, detalhe);
    R(g, x + 3, y + 4, 9, h - 8, detalhe);
    R(g, x + 5, y + 6, 5, h - 12, '#f3f0e5');
    g.fillStyle = '#f5f4ed';
    g.textBaseline = 'top';
    g.font = 'bold 4px Arial, sans-serif';
    g.fillText(titulo, x + 15, y + 5, w - 18);
    g.font = '3px Arial, sans-serif';
    g.fillText(chamada, x + 15, y + 12, w - 18);
    g.fillText('SERRA DOURADA', x + 15, y + 19, w - 18);
  }
  function pintarFundo7(g, W) {
    R(g, 0, 0, W, ALT, '#f3f4f2');
    pintarFaixaTeto(g, W);
    sombraParede(g, W, 0.13);
    R(g, 0, ALT - 5, W, 5, '#eceeeb');
    R(g, 0, ALT - 1, W, 1, '#c6cac7');
    forro(g, W);
    arSplit(g, 22, 12, 38);
    arSplit(g, 91, 12, 38);
    pintarBanner(g, W - 65, 12, 60, 29, '#087348', '#ec572d', 'INOVAR', 'Ideias que transformam');
  }
  function pintarLado7(g, W) {
    R(g, 0, 0, W, ALT, '#f0f1ef');
    pintarFaixaTeto(g, W);
    sombraParede(g, W, 0.16);
    R(g, 0, ALT - 5, W, 5, '#e7e9e7');
    R(g, 0, ALT - 1, W, 1, '#c2c6c3');
    forro(g, W);
    arSplit(g, 16, 12, 38);
    pintarBanner(g, W - 74, 12, 68, 29, '#f0d95e', '#743456', 'APRENDER', 'Desafios em soluções');
  }
  function pintarTetoCoord(g, W) {
    R(g, 0, 0, W, 14, '#f7f8f6');
    for (let x = 0; x < W; x += 16) R(g, x, 0, 1, 14, '#d8dcd9');
    for (let y = 0; y <= 14; y += 7) R(g, 0, y, W, 1, '#d8dcd9');
    for (const x of [36, 112, 188, 236]) {
      R(g, x, 3, 34, 3, '#ffffff');
      R(g, x + 2, 6, 30, 1, 'rgba(183,194,188,0.6)');
    }
  }
  function pintarParedeCoord(g, W) {
    R(g, 0, 0, W, ALT, '#e8eeea');
    pintarTetoCoord(g, W);
    sombraParede(g, W, 0.1);
    R(g, 0, ALT - 5, W, 5, '#d8dfdb');
    R(g, 0, ALT - 2, W, 1, '#c6cfca');
    for (const x of [28, 94, 160, 226]) {
      R(g, x, 24, 3, 5, '#f7f8f6');
      R(g, x + 1, 25, 1, 2, '#c4ccc7');
    }
    for (const x of [54, 166]) {
      R(g, x, 32, 24, 1, 'rgba(255,255,255,0.38)');
      R(g, x + 5, 33, 14, 1, 'rgba(145,160,151,0.14)');
    }
  }
  function discoMesa(g, K, cx, cy, z, raio, cor) {
    const pontos = Array.from({ length: 24 }, (_, i) => {
      const a = i * Math.PI * 2 / 24;
      return [cx + Math.cos(a) * raio, cy + Math.sin(a) * raio, z];
    });
    K.poly(g, pontos, cor, false);
  }
  function desenharMesaAula(g, sc, e) {
    const K = DL.isoKit, cx = e.px + T, cy = e.py + T, z = 15;
    K.isoT(g, sc);
    discoMesa(g, K, cx, cy, 0, 15, 'rgba(25,31,34,0.12)');
    discoMesa(g, K, cx, cy, 1, 4, '#aeb3b4');
    K.box(g, cx - 1.5, cy - 1.5, cx + 1.5, cy + 1.5, 1, z - 2,
      { s: '#92999b', e: '#777e80', t: '#c4c9c9' });
    discoMesa(g, K, cx, cy, z - 2, 15, '#c9cdcc');
    discoMesa(g, K, cx, cy, z, 15, '#fbfbf9');
    K.line(g, [cx - 9, cy - 6, z + 0.3], [cx + 8, cy - 6, z + 0.3], 'rgba(255,255,255,0.9)');
    return caixaTela(e.px, e.py, e.px + 2 * T, e.py + 2 * T, 0, z + 2);
  }
  function desenharCadeiraAula(g, sc, e) {
    const K = DL.isoKit, direcao = { N: [0, -1], S: [0, 1], L: [1, 0], O: [-1, 0] };
    const cor = e.color || '#d94d20', corLado = e.colorSide || '#bd3b17', corTopo = e.colorTop || '#fa7132';
    const [fx, fy] = direcao[e.face] || [0, 1], px = e.px + 8 + fx * (e.tuck || 0), py = e.py + 8 + fy * (e.tuck || 0);
    const bx = px - fx * 4, by = py - fy * 4, lx = -fy, ly = fx;
    K.isoT(g, sc);
    K.poly(g, Array.from({ length: 12 }, (_, i) => {
      const a = i * Math.PI * 2 / 12;
      return [px + Math.cos(a) * 6, py + Math.sin(a) * 6, 0];
    }), 'rgba(25,31,34,0.14)', false);
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      const wx = px + Math.cos(a) * 5, wy = py + Math.sin(a) * 5;
      K.line(g, [px, py, 2], [wx, wy, 1], '#656b70');
      K.box(g, wx - 1, wy - 1, wx + 1, wy + 1, 0, 1.5,
        { s: '#292e33', e: '#1d2226', t: '#454b50' });
    }
    K.box(g, px - 1.2, py - 1.2, px + 1.2, py + 1.2, 1, 7,
      { s: '#777e82', e: '#565d61', t: '#9aa1a4' });
    K.box(g, px - 5, py - 4, px + 5, py + 4, 7, 9,
      { s: cor, e: corLado, t: corTopo });
    const a = [bx - lx * 5, by - ly * 5], b = [bx + lx * 5, by + ly * 5];
    K.poly(g, [[a[0], a[1], 10], [b[0], b[1], 10], [b[0], b[1], 21], [a[0], a[1], 21]],
      'rgba(103,111,116,0.78)', false);
    for (let z = 12; z < 21; z += 2) K.line(g, [a[0], a[1], z], [b[0], b[1], z], 'rgba(215,220,220,0.58)');
    K.line(g, [a[0], a[1], 10], [a[0], a[1], 21], '#747b80');
    K.line(g, [b[0], b[1], 10], [b[0], b[1], 21], '#747b80');
    return caixaTela(e.px, e.py, e.px + T, e.py + T, 0, 22);
  }
  function desenharMesaProfessor(g, sc, e) {
    const K = DL.isoKit, x0 = e.px + 2, x1 = e.px + e.tw * T - 2;
    const y0 = e.py + 2, y1 = e.py + e.th * T - 2, z = 20;
    K.isoT(g, sc);
    K.box(g, x0 + 2, y0 + 2, x1 - 2, y1 - 2, 0, z - 2,
      { s: '#e1e3e3', e: '#c5c9ca', t: '#f1f2f1' });
    K.box(g, x0, y0, x1, y1, z - 2, z,
      { s: '#d4d7d7', e: '#b8bdbd', t: '#ffffff' });
    K.box(g, x0 + 8, y0 + 5, x0 + 17, y0 + 9, z, z + 1,
      { s: '#9ca4a7', e: '#777f83', t: '#d8dcdd' });
    return caixaTela(x0, y0, x1, y1, 0, z + 2);
  }
  function desenharPlacaQuadra(g, sc, e) {
    const K = DL.isoKit, x = e.px + 8, y = e.py + 8, z = DL.isoSurfaceTop(e.host);
    K.isoT(g, sc);
    K.box(g, x - 5, y - 2, x - 4, y - 1, z, z + 5, { s: '#70502c', e: '#50391f', t: '#9c7139' });
    K.box(g, x + 4, y - 2, x + 5, y - 1, z, z + 5, { s: '#70502c', e: '#50391f', t: '#9c7139' });
    K.box(g, x - 8, y - 2, x + 8, y - 1, z + 5, z + 14,
      { s: '#8a5a2c', e: '#624020', t: '#d8a34d' });
    K.box(g, x - 7, y - 1.8, x + 7, y - 1.2, z + 6, z + 13,
      { s: '#f1d89b', e: '#c4a66a', t: '#fff0bd' });
    g.fillStyle = '#49331d';
    g.font = 'bold 4px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('quadra', x - (y - 1.2), (x + y - 1.2) / 2 - z - 9.5, 14);
    return caixaTela(x - 9, y - 3, x + 9, y, 0, z + 15);
  }
  function desenharBolaFutsal(g, sc, e) {
    const K = DL.isoKit, x = e.px + 8, y = e.py + 8, z = DL.isoSurfaceTop(e.host), r = 4;
    const sx = x - y, sy = (x + y) / 2 - z - r;
    K.isoT(g, sc);
    g.beginPath();
    g.ellipse(sx, sy, r, r, 0, 0, Math.PI * 2);
    const luz = g.createRadialGradient(sx - 1.5, sy - 1.5, 0.5, sx, sy, r);
    luz.addColorStop(0, '#ffffff');
    luz.addColorStop(0.7, '#e8e9e7');
    luz.addColorStop(1, '#aeb3b4');
    g.fillStyle = luz;
    g.fill();
    g.strokeStyle = '#303438';
    g.lineWidth = 0.7;
    g.stroke();
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * Math.PI * 2 / 5;
      const px = sx + Math.cos(a) * 1.3, py = sy + Math.sin(a) * 1.3;
      if (i) g.lineTo(px, py); else g.moveTo(px, py);
    }
    g.closePath();
    g.fillStyle = '#303438';
    g.fill();
    return caixaTela(x - r, y - r, x + r, y + r, z, z + r * 2);
  }
  // drone agrícola sobre a mesa do professor (minigame de Agronomia): corpo, tanque, 4 braços com hélices
  function desenharDroneMesa(g, sc, e) {
    const K = DL.isoKit, cx = e.px + 8, cy = e.py + 8, z = e.drawZ || 20;
    K.isoT(g, sc);
    // pés de pouso
    K.box(g, cx - 4, cy - 3, cx - 3, cy + 3, z, z + 2, { s: '#3a3f46', e: '#2b2f35', t: '#555b63' });
    K.box(g, cx + 3, cy - 3, cx + 4, cy + 3, z, z + 2, { s: '#3a3f46', e: '#2b2f35', t: '#555b63' });
    // braços em X
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x = cx + dx * 6, y = cy + dy * 5;
      K.line(g, [cx, cy, z + 4], [x, y, z + 4.5], '#2a2f37');
      K.box(g, x - 1, y - 1, x + 1, y + 1, z + 4, z + 5.5, { s: '#2a2f37', e: '#1f2329', t: '#454b54' });
      K.box(g, x - 2.6, y - 2.6, x + 2.6, y + 2.6, z + 5.5, z + 5.8, { s: 'rgba(190,200,210,0.55)', e: 'rgba(170,180,190,0.55)', t: 'rgba(220,228,235,0.6)' });
    }
    // corpo laranja com tanque azul
    K.box(g, cx - 3, cy - 2.5, cx + 3, cy + 2.5, z + 2, z + 5, { s: '#d9661a', e: '#b4520f', t: '#ED721B' });
    K.box(g, cx - 1.5, cy - 1.5, cx + 1.5, cy + 1.5, z + 5, z + 6.5, { s: '#4f9fcb', e: '#3b86b0', t: '#8fd0f0' });
    return caixaTela(cx - 9, cy - 8, cx + 9, cy + 8, 0, z + 12);
  }
  function desenharFolhaAtividade(g, sc, e) {
    const K = DL.isoKit, cx = e.px + 8, cy = e.py + 8, z = e.drawZ || 17;
    const atividade = ATIVIDADES_AULA[e.atividadeId];
    K.isoT(g, sc);
    K.box(g, cx - 6, cy - 4, cx + 6, cy + 4, z, z + 1,
      { s: '#d8d6cf', e: '#bab9b4', t: '#fffef9' });
    K.line(g, [cx - 4, cy - 2, z + 1.1], [cx + 4, cy - 2, z + 1.1], atividade.cor);
    K.line(g, [cx - 4, cy, z + 1.1], [cx + 2, cy, z + 1.1], '#8f9699');
    K.line(g, [cx - 4, cy + 2, z + 1.1], [cx + 3, cy + 2, z + 1.1], '#8f9699');
    return caixaTela(cx - 6, cy - 4, cx + 6, cy + 4, 0, z + 2);
  }
  function desenharMesaCoordenacao(g, sc, e) {
    const K = DL.isoKit, x0 = e.px + 2, x1 = e.px + e.tw * T - 2;
    const y0 = e.py + 2, y1 = e.py + e.th * T - 2, z = 15;
    K.isoT(g, sc);
    K.box(g, x0 + 2, y0 + 3, x0 + 7, y1 - 2, 0, z - 1,
      { s: '#9e8058', e: '#7d6548', t: '#b89a70' });
    K.box(g, x1 - 6, y0 + 2, x1 - 2, y0 + 5, 0, z - 1,
      { s: '#9e8058', e: '#7d6548', t: '#b89a70' });
    K.box(g, x1 - 6, y1 - 5, x1 - 2, y1 - 2, 0, z - 1,
      { s: '#9e8058', e: '#7d6548', t: '#b89a70' });
    K.box(g, x0, y0, x1, y1, z - 1, z + 1,
      { s: '#bc9d70', e: '#a38259', t: '#dfc59c' });
    K.line(g, [x0 + 1, y1 - 1, z + 1], [x1 - 1, y1 - 1, z + 1], 'rgba(255,255,255,0.5)');
    K.box(g, x0 + 9, y0 + 13, x0 + 11, y1 - 5, z + 1, z + 6,
      { s: '#a9b0ad', e: '#909995', t: '#d8ddda' });
    K.box(g, x0 + 17, y0 + 5, x0 + 19, y1 - 13, z + 1, z + 6,
      { s: '#a9b0ad', e: '#909995', t: '#d8ddda' });
    return caixaTela(x0, y0, x1, y1, 0, z + 12);
  }
  function desenharCadeiraCoordenacao(g, sc, e) {
    const K = DL.isoKit, cx = e.px + 8, cy = e.py + 8, face = e.face === 'S' ? [0, 1] : e.face === 'L' ? [1, 0] : e.face === 'O' ? [-1, 0] : [0, -1];
    const [fx, fy] = face, lx = -fy, ly = fx;
    K.isoT(g, sc);
    K.poly(g, Array.from({ length: 12 }, (_, i) => {
      const a = i * Math.PI * 2 / 12;
      return [cx + Math.cos(a) * 7, cy + Math.sin(a) * 5, 0];
    }), 'rgba(45,53,49,0.14)', false);
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5, wx = cx + Math.cos(a) * 6, wy = cy + Math.sin(a) * 5;
      K.line(g, [cx, cy, 2], [wx, wy, 1], '#b6bfbb');
      K.box(g, wx - 1, wy - 1, wx + 1, wy + 1, 0, 1.5,
        { s: '#555e59', e: '#414944', t: '#858e88' });
    }
    K.box(g, cx - 1.2, cy - 1.2, cx + 1.2, cy + 1.2, 1, 7,
      { s: '#c4cbc7', e: '#9ca5a0', t: '#e8ece9' });
    K.box(g, cx - 5, cy - 4, cx + 5, cy + 4, 7, 9,
      { s: '#dce2de', e: '#aeb8b2', t: '#f6f8f6' });
    const bx = cx - fx * 4, by = cy - fy * 4;
    const a = [bx - lx * 4, by - ly * 4], b = [bx + lx * 4, by + ly * 4];
    K.poly(g, [[a[0], a[1], 9], [b[0], b[1], 9], [b[0], b[1], 18], [a[0], a[1], 18]], '#e6ebe8');
    K.line(g, [a[0], a[1], 9], [a[0], a[1], 18], '#aab4ae');
    K.line(g, [b[0], b[1], 9], [b[0], b[1], 18], '#aab4ae');
    for (let z = 11; z < 18; z += 2) K.line(g, [a[0], a[1], z], [b[0], b[1], z], 'rgba(120,134,126,0.58)');
    for (const side of [-1, 1]) {
      const ax = cx + lx * side * 4, ay = cy + ly * side * 4;
      K.line(g, [ax, ay, 8], [ax, ay, 11], '#c3cbc6');
      K.line(g, [ax, ay, 11], [ax - fx * 3, ay - fy * 3, 11], '#c3cbc6');
    }
    return caixaTela(cx - 8, cy - 8, cx + 8, cy + 8, 0, 20);
  }
  function desenharTelevisaoCoordenacao(g, sc, e) {
    const K = DL.isoKit, z0 = 25, z1 = 41;
    K.isoT(g, sc);
    if (e.parede === 'n') {
      const x0 = e.px + 1, x1 = e.px + 31, y = e.py + 0.5;
      K.poly(g, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], '#171b20');
      K.poly(g, [[x0 + 2, y - 0.2, z0 + 2], [x1 - 2, y - 0.2, z0 + 2],
        [x1 - 2, y - 0.2, z1 - 2], [x0 + 2, y - 0.2, z1 - 2]], '#173d50', false);
      K.line(g, [x0 + 5, y - 0.3, z0 + 6], [x1 - 5, y - 0.3, z0 + 6], '#70b5c5');
      K.line(g, [x0 + 5, y - 0.3, z0 + 9], [x0 + 15, y - 0.3, z0 + 9], '#d7e9e9');
      K.line(g, [x0 + 5, y - 0.3, z0 + 12], [x0 + 23, y - 0.3, z0 + 12], '#799aa4');
      return caixaTela(x0, y - 1, x1, y + 1, 0, z1 + 1);
    }
    const x = e.px + 0.5, y0 = e.py + 1, y1 = e.py + 31;
    K.poly(g, [[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]], '#171b20');
    K.poly(g, [[x + 0.2, y0 + 2, z0 + 2], [x + 0.2, y1 - 2, z0 + 2],
      [x + 0.2, y1 - 2, z1 - 2], [x + 0.2, y0 + 2, z1 - 2]], '#173d50', false);
    K.line(g, [x + 0.3, y0 + 5, z0 + 6], [x + 0.3, y1 - 5, z0 + 6], '#70b5c5');
    K.line(g, [x + 0.3, y0 + 5, z0 + 9], [x + 0.3, y0 + 15, z0 + 9], '#d7e9e9');
    K.line(g, [x + 0.3, y0 + 5, z0 + 12], [x + 0.3, y0 + 23, z0 + 12], '#799aa4');
    return caixaTela(x - 1, y0, x + 1, y1, 0, z1 + 1);
  }
  function desenharArmarioSuspensoCoordenacao(g, sc, e) {
    const K = DL.isoKit, z0 = 22, z1 = 37;
    K.isoT(g, sc);
    const x0 = e.px, x1 = e.px + e.tw * T, y0 = e.py - 1.5, y1 = e.py - 0.3;
    K.box(g, x0, y0, x1, y1, z0, z1, { s: '#929c9a', e: '#77817f', t: '#c4ccca' });
    const front = y1 - 0.2, mid = (x0 + x1) / 2;
    K.poly(g, [[x0 + 2, front, z0 + 2], [x1 - 2, front, z0 + 2],
      [x1 - 2, front, z1 - 2], [x0 + 2, front, z1 - 2]], '#b9c2bf', false);
    K.line(g, [mid, front - 0.1, z0 + 2], [mid, front - 0.1, z1 - 2], '#89928f');
    for (const x of [mid - 1.5, mid + 1.5])
      K.line(g, [x, front - 0.2, z0 + 8], [x, front - 0.2, z0 + 10], '#596360', 1);
    return caixaTela(x0, y0, x1, y1, z0, z1);
  }
  function desenharVasoCoordenacao(g, sc, e) {
    const K = DL.isoKit, x = e.px + 8, y = e.py + 8;
    K.isoT(g, sc);
    for (const [dx, dy, cor] of [
      [-7, -4, '#39744d'], [-5, 5, '#4b8c5a'], [-1, -7, '#63a86a'],
      [3, 6, '#33734c'], [6, -3, '#4c945d'], [1, 1, '#72b46f'],
    ]) {
      K.line(g, [x, y, 5], [x + dx, y + dy, 19], '#427e4e');
      K.poly(g, [[x, y, 7], [x + dx * 0.35 - 2, y + dy * 0.35, 12],
        [x + dx, y + dy, 19], [x + dx * 0.35 + 2, y + dy * 0.35, 13]], cor, false);
    }
    K.box(g, x - 4.5, y - 4.5, x + 4.5, y + 4.5, 5, 6,
      { s: '#947c65', e: '#75604e', t: '#c0a184' });
    K.box(g, x - 4, y - 4, x + 4, y + 4, 0, 5,
      { s: '#8a725c', e: '#695644', t: '#ad9072' });
    K.box(g, x - 3, y - 3, x + 3, y + 3, 5, 5.5,
      { s: '#3d3027', e: '#3d3027', t: '#45362b' });
    return caixaTela(x - 10, y - 10, x + 10, y + 10, 0, 22);
  }
  function desenharMesaCafeCoordenacao(g, sc, e) {
    const K = DL.isoKit, x0 = e.px + 1, x1 = e.px + 15, y0 = e.py + 1, y1 = e.py + 15, z = 14;
    K.isoT(g, sc);
    for (const [x, y] of [[x0 + 1, y0 + 1], [x1 - 3, y0 + 1], [x0 + 1, y1 - 3], [x1 - 3, y1 - 3]])
      K.box(g, x, y, x + 2, y + 2, 0, z - 2, { s: '#8a6746', e: '#6f5037', t: '#ae8961' });
    K.box(g, x0, y0, x1, y1, z - 2, z,
      { s: '#a47a51', e: '#805d3d', t: '#d0aa7e' });
    return caixaTela(x0, y0, x1, y1, 0, z + 2);
  }
  function desenharMesaReuniaoCoordenacao(g, sc, e) {
    const K = DL.isoKit, cx = e.px + e.tw * T / 2, cy = e.py + e.th * T / 2, z = 17, raio = 27;
    K.isoT(g, sc);
    discoMesa(g, K, cx, cy, 0, raio + 2, 'rgba(25,31,34,0.12)');
    for (const [dx, dy] of [[-17, -8], [15, -8], [-17, 6], [15, 6]])
      K.box(g, cx + dx, cy + dy, cx + dx + 2, cy + dy + 2, 0, z - 2,
        { s: '#7d8587', e: '#626b6e', t: '#a8afb0' });
    const ring = Array.from({ length: 24 }, (_, i) => {
      const a = i * Math.PI * 2 / 24;
      return [cx + Math.cos(a) * raio, cy + Math.sin(a) * raio];
    });
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      K.poly(g, [[a[0], a[1], z - 2], [b[0], b[1], z - 2],
        [b[0], b[1], z], [a[0], a[1], z]], i % 2 ? '#9a744f' : '#a98058', false);
    }
    discoMesa(g, K, cx, cy, z, raio, '#d8b98f');
    for (const dx of [-10, 10]) {
      const x = cx + dx;
      discoMesa(g, K, x, cy - 1, z + 0.4, 1.3, '#252a2e');
    }
    return caixaTela(e.px + 2, e.py + 2, e.px + e.tw * T - 2, e.py + e.th * T - 2, 0, z + 2);
  }
  function desenharMesaCentroCoordenacao(g, sc, e) {
    const K = DL.isoKit, x0 = e.px + 1, x1 = e.px + e.tw * T - 1;
    const y0 = e.py + 2, y1 = e.py + e.th * T - 2, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, z = 11;
    K.isoT(g, sc);
    for (const [x, y] of [[cx - 5, cy - 2], [cx + 4, cy - 2], [cx - 5, cy + 1], [cx + 4, cy + 1]])
      K.box(g, x, y, x + 1.5, y + 1.5, 0, z - 2, { s: '#806043', e: '#674d36', t: '#a17a53' });
    K.poly(g, Array.from({ length: 24 }, (_, i) => {
      const a = i * Math.PI * 2 / 24;
      return [cx + Math.cos(a) * (x1 - x0) * 0.48, cy + Math.sin(a) * (y1 - y0) * 0.42, z - 2];
    }), '#b9956c', false);
    K.poly(g, Array.from({ length: 24 }, (_, i) => {
      const a = i * Math.PI * 2 / 24;
      return [cx + Math.cos(a) * (x1 - x0) * 0.48, cy + Math.sin(a) * (y1 - y0) * 0.42, z];
    }), '#e1c49d', false);
    return caixaTela(x0, y0, x1, y1, 0, z + 2);
  }
  function desenharSofaCoordenacao(g, sc, e) {
    const K = DL.isoKit, x0 = e.px + 2, x1 = e.px + e.tw * T - 2;
    const y0 = e.py + 2, y1 = e.py + e.th * T - 2, z = 7, frente = y1 - 2;
    const deLado = e.face === 'O';
    K.isoT(g, sc);
    for (const x of [x0 + 3, x1 - 5])
      K.box(g, x, y0 + 3, x + 2, y1 - 2, 0, z - 1, { s: '#8c714f', e: '#70583d', t: '#b18e63' });
    K.box(g, x0 + 2, y0 + 1, x1 - 2, y0 + 5, z, z + 4,
      { s: '#d8dedb', e: '#bfc8c3', t: '#f5f7f5' });
    K.box(g, deLado ? x1 - 6 : x0 + 2, deLado ? y0 + 1 : y0 + 5,
      deLado ? x1 - 2 : x1 - 2, deLado ? y1 - 1 : y0 + 9, z + 4, z + 11,
      { s: '#d8dedb', e: '#bfc8c3', t: '#f5f7f5' });
    K.box(g, x0 + 1, y0 + 5, x1 - 1, frente, z, z + 4,
      { s: '#d4dbd7', e: '#b6c0ba', t: '#f0f3f0' });
    const meio = (x0 + x1) / 2;
    if (deLado) {
      K.box(g, x0 + 5, y0 + 2, x1 - 6, (y0 + y1) / 2 - 0.5, z + 4, z + 7,
        { s: '#e1e6e3', e: '#c4cdc8', t: '#fbfcfa' });
      K.box(g, x0 + 5, (y0 + y1) / 2 + 0.5, x1 - 6, y1 - 2, z + 4, z + 7,
        { s: '#e1e6e3', e: '#c4cdc8', t: '#fbfcfa' });
    } else {
      K.box(g, x0 + 2, y0 + 5, meio - 0.5, frente - 1, z + 4, z + 7,
        { s: '#e1e6e3', e: '#c4cdc8', t: '#fbfcfa' });
      K.box(g, meio + 0.5, y0 + 5, x1 - 2, frente - 1, z + 4, z + 7,
        { s: '#e1e6e3', e: '#c4cdc8', t: '#fbfcfa' });
    }
    K.box(g, x0, y0 + 3, x0 + 3, frente, z + 1, z + 9,
      { s: '#d3dad6', e: '#b1bdb6', t: '#f2f5f2' });
    K.box(g, x1 - 3, y0 + 3, x1, frente, z + 1, z + 9,
      { s: '#d3dad6', e: '#b1bdb6', t: '#f2f5f2' });
    return caixaTela(x0, y0, x1, y1, 0, z + 12);
  }
  function desenharPainelMadeiraCoord(g, sc, e) {
    const K = DL.isoKit, x0 = e.px, x1 = e.px + e.tw * T, y = e.py + 0.3, z0 = 20, z1 = 47;
    K.isoT(g, sc);
    K.poly(g, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], '#70452e', false);
    K.poly(g, [[x0 + 1, y - 0.2, z0 + 1], [x1 - 1, y - 0.2, z0 + 1],
      [x1 - 1, y - 0.2, z1 - 1], [x0 + 1, y - 0.2, z1 - 1]], '#9a6845', false);
    for (let x = x0 + 3; x < x1 - 1; x += 3)
      K.line(g, [x, y - 0.4, z0 + 2], [x, y - 0.4, z1 - 2], '#533522');
    return caixaTela(x0, y - 1, x1, y + 1, 0, z1 + 1);
  }
  function desenharPainelAzulCoord(g, sc, e) {
    const K = DL.isoKit, x0 = e.px, x1 = e.px + e.tw * T, y = e.py + 0.2, z0 = 19, z1 = 46;
    K.isoT(g, sc);
    K.poly(g, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], '#06427d', false);
    for (let x = x0 + 2; x < x1; x += 5) {
      const points = [];
      for (let j = 0; j <= 6; j++) points.push([x + Math.sin(j * 0.8 + x) * 1.6, y - 0.3, z0 + 2 + j * 4]);
      for (let j = 1; j < points.length; j++) K.line(g, points[j - 1], points[j], 'rgba(57,137,213,0.42)');
    }
    for (let j = 0; j < 4; j++) {
      const yy = y - 0.5, zz = z0 + 7 + j * 4, len = j === 0 ? 17 : 10 + (j % 2) * 6;
      K.line(g, [x1 - 29, yy, zz], [x1 - 29 + len, yy, zz], '#e8f0f3');
    }
    return caixaTela(x0, y - 1, x1, y + 1, 0, z1 + 1);
  }
  function desenharQuadroCoord(g, sc, e) {
    const K = DL.isoKit, x = e.px + 0.4, y0 = e.py + 1, y1 = e.py + e.th * T - 1, z0 = 22, z1 = 42;
    K.isoT(g, sc);
    K.poly(g, [[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]], '#947954');
    K.poly(g, [[x + 0.3, y0 + 2, z0 + 2], [x + 0.3, y1 - 2, z0 + 2],
      [x + 0.3, y1 - 2, z1 - 2], [x + 0.3, y0 + 2, z1 - 2]], '#ede8d9', false);
    K.poly(g, [[x + 0.5, y0 + 3, z0 + 5], [x + 0.5, y1 - 3, z0 + 5],
      [x + 0.5, y1 - 3, z0 + 7], [x + 0.5, y0 + 3, z0 + 7]], '#c9d2d0', false);
    return caixaTela(x - 1, y0, x + 1, y1, z0, z1);
  }
  function desenharPoltronaCoordenacao(g, sc, e) {
    const K = DL.isoKit, cx = e.px + 8, cy = e.py + 8, z = 7;
    const face = e.face === 'S' ? [0, 1] : e.face === 'L' ? [1, 0] : e.face === 'O' ? [-1, 0] : [0, -1];
    const [fx, fy] = face, lx = -fy, ly = fx;
    const bx = cx - fx * 4, by = cy - fy * 4;
    K.isoT(g, sc);
    for (const [x, y] of [[cx - 4, cy - 4], [cx + 3, cy - 4], [cx - 4, cy + 3], [cx + 3, cy + 3]])
      K.box(g, x, y, x + 1.5, y + 1.5, 0, z - 2, { s: '#8b704f', e: '#6f583e', t: '#b08d63' });
    K.box(g, cx - 6, cy - 6, cx + 6, cy + 6, z - 1, z + 3,
      { s: '#d3dad6', e: '#b3beb8', t: '#f3f6f3' });
    K.box(g, bx - 3, by - 3, bx + 3, by + 3, z + 3, z + 11,
      { s: '#d9dfdc', e: '#bdc7c1', t: '#f5f7f5' });
    for (const side of [-1, 1]) {
      const ax = cx + lx * side * 5, ay = cy + ly * side * 5;
      K.box(g, ax - 1, ay - 1, ax + 1, ay + 1, z, z + 5,
        { s: '#d1d8d4', e: '#b3beb8', t: '#edf1ee' });
    }
    K.box(g, bx - 4, by - 4, bx + 4, by + 4, z + 2, z + 4,
      { s: '#e1e6e3', e: '#c4cdc8', t: '#fbfcfa' });
    return caixaTela(cx - 8, cy - 8, cx + 8, cy + 8, 0, z + 12);
  }
  function desenharCafeteiraCoordenacao(g, sc, e) {
    const K = DL.isoKit, x = e.px + 8, y = e.py + 8, z = 14;
    K.isoT(g, sc);
    K.box(g, x - 5, y - 4, x + 5, y + 5, z, z + 1,
      { s: '#252a30', e: '#14181d', t: '#414951' });
    K.box(g, x - 4, y - 4, x + 4, y + 1, z + 1, z + 9,
      { s: '#30363d', e: '#1e242a', t: '#555e66' });
    K.box(g, x + 2, y - 3, x + 3.5, y, z + 2, z + 7,
      { s: '#7b9aa3', e: '#526c75', t: '#b3d3d9' });
    K.box(g, x - 2, y - 3, x + 1, y - 2, z + 6, z + 8,
      { s: '#15191e', e: '#15191e', t: '#7ac4d1' });
    K.box(g, x - 1, y + 1, x + 1, y + 2, z + 5, z + 7,
      { s: '#20252a', e: '#14181c', t: '#3c444b' });
    K.box(g, x - 3, y + 2, x + 3, y + 5, z + 1, z + 2,
      { s: '#343a40', e: '#1d2227', t: '#626b73' });
    K.box(g, x - 1.5, y + 2, x + 1.5, y + 4, z + 2, z + 5,
      { s: '#e1e3df', e: '#b7bcb9', t: '#f5f4ed' });
    K.box(g, x - 1.2, y + 2, x + 1.2, y + 2.7, z + 5, z + 5.5,
      { s: '#563a27', e: '#563a27', t: '#765139' });
    K.line(g, [x - 3, y + 1, z + 9], [x + 3, y + 1, z + 9], '#707982');
    return caixaTela(x - 6, y - 5, x + 6, y + 6, 0, z + 10);
  }
  function itens7() {
    const out = [
      painel('n', T, T, (S7.W - 1) * T, pintarFundo7),
      painel('o', T, T, S7.porta * T, pintarLado7),
      painel('o', T, (S7.porta + 1) * T, (S7.H - 1) * T, pintarLado7),
    ];
    const mesas = [[4, 2], [11, 2], [4, 6], [11, 6]];
    const atividadeIds = ['integral', 'algebra', 'probabilidade', 'oscilador'];
    // (minigames de engenharia, assets/js/minigames/) da esquerda para a direita na tela: Civil na mesa 3,
    // Elétrica na mesa 1 e Mecânica na mesa 2. A atividade de cada mesa continua lá, no meio do tampo.
    const minigameDaMesa = { 2: 'ponte', 0: 'cidade', 1: 'engrenagens' };
    mesas.forEach(([x, y], i) => {
      const id = 'AULA-MESA-' + (i + 1);
      out.push({ id, kind: 'table', tx: x, ty: y, tw: 2, th: 2, solid: true,
        drawIso: desenharMesaAula, isoH: 20 });
      for (const [dx, dy, face] of [[0, -1, 'S'], [0, 2, 'N'], [-1, 0, 'L'], [2, 0, 'O']]) {
        const seat = assento('cadeira-aula', x + dx, y + dy, face, 3, 5.5);
        out.push(Object.assign(seat, { id: id + '-CADEIRA-' + face, color: '#ed6428', drawIso: desenharCadeiraAula }));
      }
      const atividadeId = atividadeIds[i], atividade = ATIVIDADES_AULA[atividadeId];
      out.push(Object.assign(
        sobre(id, 'atividade-aula', x + 1, y + 1, { atividadeId, drawIso: desenharFolhaAtividade, isoH: 22 }),
        { id: id + '-ATIVIDADE' },
        ver('Fazer atividade · ' + atividade.materia, 'Desafio de nível universitário · ' + atividade.materia + '.'),
        ponto((x + 1) * T + 8, (y + 1) * T + 8),
      ));
      // o minigame: a plaquinha do curso e o objeto na parte de trás do tampo. O E fica no canto livre atrás
      // da mesa (entre as duas cadeiras de trás, onde costuma ter aluno sentado: ali o minigame fica mais perto)
      const minigame = minigameDaMesa[i];
      if (minigame) out.push(Object.assign(
        sobre(id, 'minigame-eng', x, y, { variant: minigame, mx: (x + 1) * T, my: (y + 1) * T, isoH: 40, useDist: 18,
          drawIso: (g, sc, e) => (DL.MiniEng ? DL.MiniEng.desenharMesa(g, sc, e) : null) }),
        { id: id + '-MINIGAME' },
        ponto(x * T - 8, y * T - 8),
      ));
    });
    out.push({ id: 'MESA-PROFESSOR', kind: 'table', variant: 'office', tx: 14, ty: 4, tw: 2, th: 1,
      drawIso: desenharMesaProfessor, isoH: 22 });
    out.push({ id: 'PORTA', kind: 'porta', sala: 7, lado: 'o', tx: 0, ty: S7.porta, solid: false,
      drawIso: F.desenharPortaLado, isoRect: [T, S7.porta * T, T + 0.5, (S7.porta + 1) * T],
      isoH: 36, to: 'faculdade', toSpawn: F.VOLTA[7] });
    return out;
  }
  function itensCoordenacao() {
    // (correção) os móveis de chão bloqueiam como nas outras salas (antes o jogador atravessava vasos, cadeiras,
    // sofá e poltronas); TVs, quadros e os armários colados na parede do fundo continuam sem colisão

    const out = [
      painel('n', T, T, (S9.W - 1) * T, pintarParedeCoord),
      painel('o', T, T, S9.porta * T, pintarParedeCoord),
      painel('o', T, (S9.porta + 1) * T, (S9.H - 1) * T, pintarParedeCoord),
    ];
    out.push(
      { id: 'COORD-ARMARIO-1', kind: 'armario-coord', tx: 2, ty: 1, tw: 1.25, solid: false,
        drawIso: desenharArmarioSuspensoCoordenacao, isoRect: [2 * T, T - 1, 3.25 * T, T + 1], isoH: 40 },
      { id: 'COORD-ARMARIO-2', kind: 'armario-coord', tx: 3.5, ty: 1, tw: 1.25, solid: false,
        drawIso: desenharArmarioSuspensoCoordenacao, isoRect: [3.5 * T, T - 1, 4.75 * T, T + 1], isoH: 40 },
      { id: 'COORD-ARMARIO-DIREITA-1', kind: 'armario-coord', tx: 7.1, ty: 1, tw: 1, solid: false,
        drawIso: desenharArmarioSuspensoCoordenacao, isoRect: [7.1 * T, T - 1, 8.1 * T, T + 1], isoH: 40 },
      { id: 'COORD-ARMARIO-DIREITA-2', kind: 'armario-coord', tx: 8.2, ty: 1, tw: 1, solid: false,
        drawIso: desenharArmarioSuspensoCoordenacao, isoRect: [8.2 * T, T - 1, 9.2 * T, T + 1], isoH: 40 },
      { id: 'COORD-TV-FUNDO', kind: 'tv-coord', parede: 'n', tx: 5, ty: 1, tw: 2, solid: false,
        drawIso: desenharTelevisaoCoordenacao, isoRect: [5 * T, T - 1, 7 * T, T + 1], isoH: 52 },
      { id: 'COORD-TV-LATERAL', kind: 'tv-coord', parede: 'o', tx: 1, ty: 7, th: 2, solid: false,
        drawIso: desenharTelevisaoCoordenacao, isoRect: [T - 1, 7 * T, T + 1, 9 * T], isoH: 52 },
      { id: 'COORD-PAINEL-MADEIRA', kind: 'decoracao-parede', tx: 4.7, ty: 1, tw: 2.6, solid: false,
        drawIso: desenharPainelMadeiraCoord, isoH: 48 },
      { id: 'COORD-PAINEL-AZUL', kind: 'decoracao-parede', tx: 9.5, ty: 1, tw: 9, solid: false,
        drawIso: desenharPainelAzulCoord, isoH: 47 },
      { id: 'COORD-QUADRO', kind: 'decoracao-parede', tx: 1, ty: 2, th: 2, solid: false,
        drawIso: desenharQuadroCoord, isoH: 43 },
    );
    for (const [i, [x, y]] of [[2, 2], [14, 2], [3, 9], [18, 9]].entries()) // (o de baixo em 3,9: em 2,9 ele fechava a mesa do computador e em 1,9 a cadeira do canto)
      out.push({ id: 'COORD-PLANTA-' + (i + 1), kind: 'planta-coord', tx: x, ty: y, solid: false,
        drawIso: desenharVasoCoordenacao, isoH: 24 });
    const postos = [[2, 7], [7, 7], [12, 7]];
    postos.forEach(([x, y], i) => {
      const mesaId = 'COORD-MESA-' + (i + 1);
      out.push({ id: mesaId, kind: 'table', tx: x, ty: y, tw: 2, th: 2, solid: true,
        drawIso: desenharMesaCoordenacao, isoH: 27 });
      for (let cadeira = 0; cadeira < 2; cadeira++) {
        out.push({ id: 'COORD-CADEIRA-' + (i + 1) + '-' + (cadeira + 1), kind: 'cadeira-coord',
          tx: x + 2, ty: y + cadeira, face: 'O', solid: true,
          drawIso: desenharCadeiraCoordenacao, isoH: 20 });
        out.push({ id: 'COORD-CADEIRA-' + (i + 1) + '-' + (cadeira + 3), kind: 'cadeira-coord',
          tx: x - 1, ty: y + cadeira, face: 'L', solid: true,
          drawIso: desenharCadeiraCoordenacao, isoH: 20 });
      }
      out.push({ id: 'COORD-NOTEBOOK-' + (i + 1), kind: 'notebook', host: mesaId, tx: x, ty: y,
        surfaceZ: 16, tela: '#234f69', solid: false, drawIso: desenharNotebook, isoH: 26 });
      out.push({ id: 'COORD-DESKTOP-' + (i + 1), kind: 'desktop-coord', host: mesaId, tx: x + 0.8, ty: y + 0.8,
        solid: false, drawIso: desenharDesktopCoordenacao, isoH: 30 });
    });
    out.push({ id: 'COORD-SOFA', kind: 'sofa-coord', tx: 16.5, ty: 3.5, tw: 2, th: 1, face: 'O',
      solid: true, drawIso: desenharSofaCoordenacao, isoH: 20 });
    out.push({ id: 'COORD-MESA-CENTRO', kind: 'table', variant: 'center', tx: 15, ty: 5, tw: 2, th: 1,
      solid: true, drawIso: desenharMesaCentroCoordenacao, isoH: 14 });
    for (const [id, tx, ty, face] of [['1', 15, 3.5, 'L'], ['2', 6, 5, 'O']])
      out.push({ id: 'COORD-POLTRONA-' + id, kind: 'poltrona-coord', tx, ty, face, solid: true,
        drawIso: desenharPoltronaCoordenacao, isoH: 20 });
    out.push({ id: 'COORD-MESA-REUNIAO', kind: 'table', variant: 'meeting', tx: 8, ty: 3, tw: 4, th: 2,
      solid: true, drawIso: desenharMesaReuniaoCoordenacao, isoH: 22 });
    for (const [id, tx, ty, face] of [
      ['1', 8.5, 2, 'S'], ['2', 10.5, 2, 'S'], ['3', 8.5, 5, 'N'], ['4', 10.5, 5, 'N'],
      ['5', 7, 3.5, 'L'], ['6', 12, 3.5, 'O'],
    ])
      out.push({ id: 'COORD-REUNIAO-CADEIRA-' + id, kind: 'cadeira-coord', tx, ty, face, solid: true,
        drawIso: desenharCadeiraCoordenacao, isoH: 20 });
    out.push({ id: 'COORD-MESA-CAFE', kind: 'table', variant: 'small', tx: 18, ty: 7,
      solid: true, drawIso: desenharMesaCafeCoordenacao, isoH: 18 });
    out.push({ id: 'COORD-CAFETEIRA', kind: 'cafeteira-coord', host: 'COORD-MESA-CAFE', tx: 18, ty: 7,
      solid: false, drawIso: desenharCafeteiraCoordenacao, isoH: 26 });
    out.push({ id: 'PORTA', kind: 'porta', sala: 9, lado: 'o', tx: 0, ty: S9.porta, solid: false,
      drawIso: F.desenharPortaLado, isoRect: [T, S9.porta * T, T + 0.5, (S9.porta + 1) * T],
      isoH: 36, to: 'faculdade', toSpawn: F.VOLTA[9] });
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* Os mapas                                                            */
  /* ------------------------------------------------------------------ */
  const rep = (c, n) => c.repeat(n);
  const tiles1 = [rep('#', S1.W), '##1' + rep('#', S1.W - 3), ...Array(S1.y1 - S1.y0).fill('#' + rep('1', S1.W - 2) + '#'), rep('#', S1.W)];
  const tiles2 = [rep('#', S2.W), ...Array(8).fill('#' + rep('2', S2.W - 2) + '#'), rep('#', S2.porta) + 'o' + rep('#', S2.W - S2.porta - 1)];
  const tiles3 = [rep('#', S3.W), ...Array(8).fill('#' + rep('3', S3.W - 2) + '#'), rep('#', S3.porta) + 'o' + rep('#', S3.W - S3.porta - 1)];
  const tiles4 = [rep('#', S4.W), ...Array(8).fill('#' + rep('4', S4.W - 2) + '#'), rep('#', S4.porta) + 'o' + rep('#', S4.W - S4.porta - 1)];
  const tiles5 = [rep('#', S5.W), ...Array(8).fill('#' + rep('7', S5.W - 2) + '#'), rep('#', S5.porta) + 'o' + rep('#', S5.W - S5.porta - 1)];
  const tilesCitologia = [rep('#', SC.W), ...Array.from({ length: SC.H - 2 }, (_, i) =>
    (i + 1 === SC.porta ? 'o' : '#') + rep('8', SC.W - 2) + '#'), rep('#', SC.W)];
  const tilesAulas = [rep('#', SC.W), ...Array.from({ length: SC.H - 2 }, (_, i) =>
    '#' + rep('5', SC.W - 2) + (i + 1 === SC.porta ? 'o' : '#')), rep('#', SC.W)];
  const tiles7 = [rep('#', S7.W), ...Array.from({ length: S7.H - 2 }, (_, i) =>
    (i + 1 === S7.porta ? 'o' : '#') + rep('5', S7.W - 2) + '#'), rep('#', S7.W)];
  const tiles9 = [rep('#', S9.W), ...Array.from({ length: S9.H - 2 }, (_, i) =>
    (i + 1 === S9.porta ? 'o' : '#') + rep('6', S9.W - 2) + '#'), rep('#', S9.W)];

  // Uma vez, depois que o motor monta as paredes: as bordas baixas da frente ficam na cor da sala (o motor usa um
  // azul padrão) e em pedaços de 1 tile (a borda inteira, de tão comprida, fazia o motor achar que todo mundo
  // estava atrás dela e desenhar os alunos transparentes); na Sala 1, sai o vão que sobrava atrás da porta.
  function ajustarParedes(sc, o) {
    const st = sc._isoSt;
    if (!st || st._salas) return;
    st._salas = true;
    const estilo = sc.world.rooms[0].style, runs = [];
    for (const r of st.runs) {
      if (r.r[1] < (o.fundo || 0)) continue;
      if (r.style) { runs.push(r); continue; }
      const [x0, y0, x1, y1] = r.r;
      for (let y = y0; y < y1; y += T) for (let x = x0; x < x1; x += T) runs.push(Object.assign({}, r, { style: estilo, r: [x, y, Math.min(x + T, x1), Math.min(y + T, y1)] }));
    }
    st.runs = runs;
  }
  function sala(n, o) {
    const nome = o.nome || 'Sala ' + n + ' · ' + F.NOME_SALA[n], itens = o.itens();
    for (const e of itens) if (e.host) {
      const m = itens.find((h) => h.id === e.host);
      e.isoRect = m.isoRect || [m.tx * T, m.ty * T, (m.tx + (m.tw || 1)) * T, (m.ty + (m.th || 1)) * T];
    }
    DL.registerMap({
      id: o.id || 'faculdade-sala' + n,
      name: nome,
      tiles: o.tiles,
      items: itens,
      rooms: [Object.assign({ style: { wall: 'sala' + n, wallColor: o.cor, light: 'bright' } }, o.area)],
      spawn: o.spawn,
      spawnDir: o.dir,
      portals: [{ tx: o.porta[0], ty: o.porta[1], to: o.voltaMapa || 'faculdade', spawn: o.volta || F.VOLTA[n] }],
      camera: { tilesWide: 20, minTilesHigh: 9, pixelH: 480, minS: 2 },
      enter(game) {
        F.prepararSalas(game);
        F.esconderMissao(true);
        F.afastarCamera(game.scene);
        colisaoFina(game.scene);
        for (const e of game.world.items) {
          if (e.ponto) { e.ix = e.ponto[0]; e.iy = e.ponto[1]; }
          else if (e.kind === 'cafeteira-coord') { e.ix = e.px + 8; e.iy = e.py + 8; }
          else if (e.lado) { e.ix = e.lado === 'l' ? e.px - 7 : e.px + T + 7; e.iy = e.py + 10; }
          else if (e.kind === 'cadeira-preta' || e.kind === 'cadeira-aula' || e.kind === 'banqueta' ||
            e.kind === 'cadeira-coord' || e.kind === 'poltrona-coord' || e.kind === 'sofa-coord') {
            e.ix = e.tx * T + 8; e.iy = e.ty * T + 8;
          }
        }
        game.toast(nome);
        DL.FacAlunos.iniciar(game, o.cena || 'sala' + n);
      },
      leave(game) {
        F.esconderMissao(false);
        fecharProjecaoDataLab();
        fecharMicroscopio(game);
        fecharModeloAnatomico(game);
        fecharEquipamentoEngenharia(game);
        fecharAtividade(game);
        fecharComputadorCoordenacao(game);
        if (DL.MiniEng) DL.MiniEng.fechar();
        const np = document.getElementById('notebookPanel');
        if (np) np.classList.remove('is-open');
        if (game) game.locked = false;
      },
      key(game, ev) {
        if (painelDataLab && painelDataLab.open) {
          if (ev.key === 'Escape') { fecharProjecaoDataLab(); ev.preventDefault(); }
          return true;
        }
        const cp = document.getElementById('coordComputerPanel');
        if (cp && cp.classList.contains('is-open')) {
          if (ev.key === 'Escape') { fecharComputadorCoordenacao(game); ev.preventDefault(); }
          return true;
        }
        const ap = document.getElementById('atividadePanel');
        if (ap && ap.classList.contains('is-open')) {
          if (ev.key === 'Escape') { fecharAtividade(game); ev.preventDefault(); }
          return true;
        }
        const mp = document.getElementById('microscopePanel');
        if (mp && mp.classList.contains('is-open')) {
          if (ev.key === 'Escape') { fecharMicroscopio(game); ev.preventDefault(); }
          return true;
        }
        const anatomyPanel = document.getElementById('anatomyPanel');
        if (anatomyPanel && anatomyPanel.classList.contains('is-open')) {
          if (ev.key === 'Escape') { fecharModeloAnatomico(game); ev.preventDefault(); }
          return true;
        }
        const ep = document.getElementById('engEquipmentPanel');
        if (ep && ep.classList.contains('is-open')) {
          if (ev.key === 'Escape') { fecharEquipamentoEngenharia(game); ev.preventDefault(); }
          return true;
        }
        const np = document.getElementById('notebookPanel');
        if (np && np.classList.contains('is-open')) {
          if (ev.key === 'Escape') { np.classList.remove('is-open'); game.locked = false; ev.preventDefault(); }
          return true;
        }
        return false;
      },
      update(game, dt) {
        ajustarParedes(game.scene, o);
        DL.FacAlunos.atualizar(game, dt);
        F.animarPortas(game, dt);
      },
      overlay(g, sc) {
        DL.FacAlunos.desenharFalas(g, sc);
        for (const armario of sc.drawables.filter((e) => e.kind === 'armario-coord'))
          desenharArmarioSuspensoCoordenacao(g, sc, armario);
        const tvFundo = sc.drawables.find((e) => e.id === 'COORD-TV-FUNDO');
        if (tvFundo) desenharTelevisaoCoordenacao(g, sc, tvFundo);
      },
      useLabel: (game, e) => {
        if (e.id === 'ADS-PROJECAO') return 'Assistir à apresentação do DataLab';
        if (e.id === 'AULA-4-BOLA-FUTSAL') return 'Entrar na quadra de futsal';
        if (e.id === 'PORTA') return o.rotuloSaida || 'Voltar ao corredor';
        if (e.id && (e.id.indexOf('COORD-NOTEBOOK-') === 0 || e.id.indexOf('COORD-DESKTOP-') === 0)) return 'Acessar NAV Aluno';
        if (e.kind === 'cafeteira-coord') return 'Tomar um cafezinho';
        if (e.kind === 'minigame-eng') return DL.MiniEng ? DL.MiniEng.dica(e.variant) : null;
        if (e.kind === 'equipamento-engenharia') {
          const config = INTERACOES_ENGENHARIA[e.variant];
          if (!config) throw new Error('Interação não definida para o equipamento de engenharia: ' + e.variant);
          return config.label;
        }
        return F.useLabel(game, e);
      },
      use(game, e) {
        if (e.id === 'ADS-PROJECAO') return abrirProjecaoDataLab(game);
        if (e.id === 'AULA-4-BOLA-FUTSAL') {
          if (DL.sfx) DL.sfx.blip();
          // (antes da quadra, a cutscene da Kombi da Trivento até o ginásio: maps/ida-quadra.js)
          return game.goTo(DL.MAPS && DL.MAPS['ida-quadra'] ? 'ida-quadra' : 'quadra-futsal', [4, 9]);
        }
        if (e.id && (e.id.indexOf('COORD-NOTEBOOK-') === 0 || e.id.indexOf('COORD-DESKTOP-') === 0)) {
          if (DL.sfx) DL.sfx.blip();
          return abrirComputadorCoordenacao(game);
        }
        if (e.kind === 'cafeteira-coord') {
          if (DL.sfx) DL.sfx.blip();
          game.player.anim = { kind: 'drink', t: 1.5, fxT: 0 };
          return game.toast('Você tomou um cafezinho. Bom trabalho!', 'ok');
        }
        if (e.kind === 'minigame-eng' && DL.MiniEng) { if (DL.sfx) DL.sfx.blip(); return DL.MiniEng.abrir(game, e.variant); }
        if (e.kind === 'microscopio') return abrirMicroscopio(game, e);
        if (e.anatomiaId || e.kind === 'modelo-veterinario') return abrirModeloAnatomico(game, e);
        if (e.kind === 'equipamento-engenharia') return abrirEquipamentoEngenharia(game, e);
        if (e.kind === 'minigame') {
          if (DL.sfx) DL.sfx.blip();
          return DL.Minigame.abrir(e.minigameId, game);
        }
        if (e.kind === 'atividade-aula') {
          if (DL.sfx) DL.sfx.blip();
          return abrirAtividade(game, e);
        }
        return F.use(game, e);
      },
    });
  }
  sala(1, { tiles: tiles1, itens: itens1, cor: S1.cor, area: { x: 1, y: 1, w: 7, h: 18 }, spawn: [S1.porta, 3], dir: 'down', porta: [S1.porta, 1], fundo: 2 * T - 4 });
  sala(2, { tiles: tiles2, itens: itens2, cor: '#d9dbde', area: { x: 1, y: 1, w: 16, h: 8 }, spawn: [S2.porta, 7], dir: 'up', porta: [S2.porta, 9] });
  sala(3, { tiles: tiles3, itens: itens3, cor: '#bb7655', area: { x: 1, y: 1, w: 16, h: 8 }, spawn: [S3.porta, 7], dir: 'up', porta: [S3.porta, 9] });
  sala(4, { tiles: tiles4, itens: itens4, cor: '#cdd2ce', area: { x: 1, y: 1, w: 16, h: 8 }, spawn: [S4.porta, 7], dir: 'up', porta: [S4.porta, 9] });
  sala(5, { tiles: tiles5, itens: itens5, cor: '#e5e9e6', area: { x: 1, y: 1, w: 16, h: 8 }, spawn: [S5.porta, 7], dir: 'up', porta: [S5.porta, 9] });
  sala(3, { id: 'faculdade-sala3-citologia', nome: 'Sala 3 · Aula prática de Citologia Clínica',
    tiles: tilesCitologia, itens: itensCitologia, cor: '#f0c4bd', area: { x: 1, y: 1, w: 16, h: 8 },
    spawn: [2, SC.porta], dir: 'right', porta: [0, SC.porta], voltaMapa: 'faculdade', volta: [15, 11],
    rotuloSaida: 'Voltar ao corredor junto à Sala 5', cena: 'sala3citologia' });
  for (const n of [4, 6, 8]) {
    const aula = AULAS[n], volta = { 4: [17, 11], 6: [17, 7], 8: [17, 3] }[n];
    sala(n, { id: aula.id, nome: aula.nome, tiles: tilesAulas, itens: () => itensAulaTradicional(n, volta),
      cor: '#f0f1ef', area: { x: 1, y: 1, w: 16, h: 8 }, spawn: [15, SC.porta], dir: 'left',
      porta: [SC.W - 1, SC.porta], voltaMapa: 'faculdade', volta,
      rotuloSaida: 'Voltar ao corredor junto à Sala ' + n, cena: aula.cena });
  }
  sala(7, { tiles: tiles7, itens: itens7, cor: '#f3f4f2', area: { x: 1, y: 1, w: 16, h: 8 },
    spawn: [2, 3], dir: 'left', porta: [1, 3] });
  sala(9, { id: 'faculdade-coordenacao', nome: 'Sala da Coordenação', tiles: tiles9, itens: itensCoordenacao,
    cor: '#e8eeea', area: { x: 1, y: 1, w: S9.W - 2, h: S9.H - 2 },
    spawn: [2, 4], dir: 'right', porta: [1, S9.porta], volta: F.VOLTA[9], rotuloSaida: 'Voltar à faculdade' });
})();
