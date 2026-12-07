/* Trivento Experience — BIOMEDICINA · as ENTRADAS dos minigames no jogo.

   Os dois ficam na sala de Biomedicina: mapa 'faculdade-sala3-citologia' (Sala 3 · Citologia Clínica).
   · a MACA DE PRIMEIROS SOCORROS no canto da frente, à direita → "EMERGÊNCIA!"
   · a BANCADA com o microscópio, logo atrás dela, no mesmo lado → "CAÇA NO MICROSCÓPIO"

   O mapa NÃO foi editado: este arquivo (carregado depois dele) acrescenta os objetos na lista de itens e
   "embrulha" use / useLabel / leave do mapa (o mesmo jeito que rua.js usa com a faculdade).
   Cada um tem uma placa com uma setinha pulando em cima (o indicador).

   Os minigames abrem por cima do jogo: o jogador fica parado exatamente onde estava e volta para lá.
   Atalho de teste: index.html?mapa=faculdade-sala3-citologia&biomed=emergencia  (ou &biomed=microscopio) */
(function () {
  'use strict';
  const DL = window.DL, T = DL.T, Bio = DL.Bio;

  /* ================================================================ a placa "BIOMEDICINA" (o indicador) */
  // desenhada no espaço isométrico (depois de isoT): (X, Y) = o ponto embaixo da placa, em px iso
  function placa(g, X, Y, t, txt, cor, corC) {
    const F = DL.MapaBrasil && DL.MapaBrasil.fonte;
    txt = txt || 'BIOMEDICINA'; cor = cor || '#2f9a5c'; corC = corC || '#5cc77f';
    const w = (F ? F.largura(txt, 0) : 43) + 14, h = 11, pula = Math.round(Math.sin(t * 3) * 1.5);
    const x = Math.round(X - w / 2), y = Math.round(Y - h - 9 + pula);
    // a seta amarela pulando, apontando para baixo
    const ay = Math.round(Y - 7 + Math.abs(Math.sin(t * 4)) * -3);
    g.fillStyle = '#1b1422'; g.fillRect(X - 3, ay - 1, 7, 4); g.fillRect(X - 2, ay + 3, 5, 1); g.fillRect(X - 1, ay + 4, 3, 1);
    g.fillStyle = '#ffd23a'; g.fillRect(X - 2, ay, 5, 2); g.fillRect(X - 1, ay + 2, 3, 1); g.fillRect(X, ay + 3, 1, 1);
    // a plaquinha verde com borda escura
    g.fillStyle = 'rgba(126,230,160,0.18)'; g.fillRect(x - 3, y - 3, w + 6, h + 6);
    g.fillStyle = '#1b1422'; g.fillRect(x, y - 1, w, h + 2); g.fillRect(x - 1, y, w + 2, h);
    g.fillStyle = cor; g.fillRect(x, y, w, h);
    g.fillStyle = corC; g.fillRect(x, y, w, 1);
    // a cruzinha branca e o texto
    g.fillStyle = '#ffffff'; g.fillRect(x + 3, y + 4, 5, 1); g.fillRect(x + 5, y + 2, 1, 5);
    if (F) F.texto(g, txt, x + 10, y + 3, '#ffffff', 0);
  }
  const iso = (x, y, z) => [x - y, (x + y) / 2 - (z || 0)];

  /* ================================================================ a MACA de primeiros socorros (EMERGÊNCIA!) */
  const MACA = { tx: 16, ty: 6, tw: 1, th: 2 };
  function desenhaMaca(g, sc, e) {
    const K = DL.isoKit, x0 = e.px + 2, x1 = e.px + T - 2, y0 = e.py + 2, y1 = e.py + e.th * T - 2, Z = 12, cx = (x0 + x1) / 2;
    const t = (DL.game && DL.game.scene && DL.game.scene.t) || performance.now() / 1000;
    const metal = { s: '#9aa3ab', e: '#727b83', t: '#c7ccd0' };
    K.isoT(g, sc);
    // as rodinhas, os pés e a estrutura
    for (const [x, y] of [[x0 + 1, y0 + 1], [x1 - 1, y0 + 1], [x0 + 1, y1 - 1], [x1 - 1, y1 - 1]]) {
      K.box(g, x - 1, y - 1, x + 1, y + 1, 0, 2, { s: '#22262a', e: '#111417', t: '#41474c' });
      K.box(g, x - 0.5, y - 0.5, x + 0.5, y + 0.5, 2, Z - 1, metal);
    }
    K.box(g, x0, y0, x1, y1, Z - 2, Z, metal);
    // o colchão (azul-claro de hospital) e o travesseiro
    K.box(g, x0 + 0.5, y0 + 0.5, x1 - 0.5, y1 - 0.5, Z, Z + 3, { s: '#7fb2d8', e: '#5a8db5', t: '#cfe6f5' });
    K.box(g, x0 + 2, y0 + 1.5, x1 - 2, y0 + 7, Z + 3, Z + 5, { s: '#e6e6e0', e: '#c9c9c2', t: '#ffffff' });
    // a maleta de primeiros socorros (vermelha com cruz branca) em cima
    K.box(g, cx - 4, y1 - 12, cx + 4, y1 - 5, Z + 3, Z + 8, { s: '#d8433b', e: '#a82c26', t: '#ef6a5f' });
    K.box(g, cx - 0.6, y1 - 10, cx + 0.6, y1 - 7, Z + 8, Z + 8.3, { s: '#fff', e: '#fff', t: '#fff' });
    K.box(g, cx - 2, y1 - 9.1, cx + 2, y1 - 7.9, Z + 8, Z + 8.3, { s: '#fff', e: '#fff', t: '#fff' });
    // o suporte de soro com a bolsinha
    const sx = x0 - 1, sy = y0 + 2;
    K.line(g, [sx, sy, 0], [sx, sy, 34], '#9aa3ab', 1);
    K.line(g, [sx - 3, sy, 34], [sx + 3, sy, 34], '#9aa3ab', 1);
    K.box(g, sx + 1, sy - 1.5, sx + 3, sy + 1.5, 24, 31, { s: '#bfe3f2', e: '#94c4d8', t: '#e6f6fc' });
    // a placa com a seta (vermelha: emergência)
    const [X, Y] = iso(cx, (y0 + y1) / 2, Z + 30);
    placa(g, Math.round(X), Math.round(Y), t, 'EMERGÊNCIA!', '#c8322c', '#ef6a5f');
    const [Xa, Ya] = iso(x0 - 3, y1, 0), [Xb] = iso(x1, y0, 0);
    return { rect: [Math.round(Xa) - 2, Math.round(Y) - 26, Math.round(Xb) + 2, Math.round(Ya) + 4] };
  }

  /* ================================================================ a BANCADA do microscópio (CAÇA NO MICROSCÓPIO) */
  const BANCADA = { tx: 16, ty: 2, tw: 1, th: 3 };
  function desenhaBancada(g, sc, e) {
    const K = DL.isoKit, x0 = e.px + 1, x1 = e.px + T - 1, y0 = e.py + 1, y1 = e.py + e.th * T - 1, Z = 17, cx = (x0 + x1) / 2;
    const t = (DL.game && DL.game.scene && DL.game.scene.t) || performance.now() / 1000;
    const metal = { s: '#4d555b', e: '#343b40', t: '#68727a' };
    K.isoT(g, sc);
    // pés e o tampo branco com a faixa verde da Biomedicina na frente
    for (const [x, y] of [[x0 + 2, y0 + 2], [x1 - 2, y0 + 2], [x0 + 2, y1 - 2], [x1 - 2, y1 - 2]]) K.box(g, x - 1, y - 1, x + 1, y + 1, 0, Z - 2, metal);
    K.box(g, x0 + 2, y0 + 2, x1 - 2, y1 - 2, 4, 5, metal);
    K.box(g, x0, y0, x1, y1, Z - 3, Z, { s: '#2f9a5c', e: '#257a49', t: '#f4f6f5' });
    // o microscópio (branco e preto, olhando para a sala)
    const my = y0 + 18;
    K.box(g, cx - 3, my - 4, cx + 3, my + 4, Z, Z + 2, { s: '#22262a', e: '#111417', t: '#41474c' });
    K.box(g, cx + 1, my - 1, cx + 3, my + 1, Z + 2, Z + 14, { s: '#c7ccd0', e: '#9fa6aa', t: '#f5f6f5' });
    K.box(g, cx - 3, my - 2, cx + 1, my + 2, Z + 6, Z + 7, { s: '#22262a', e: '#111417', t: '#41474c' });
    K.box(g, cx - 2.5, my - 1.5, cx + 0.5, my - 0.5, Z + 7, Z + 7.3, { s: '#f7d9df', e: '#f7d9df', t: '#f7d9df' });
    K.box(g, cx - 2, my - 1, cx + 1, my + 1, Z + 9, Z + 13, { s: '#c7ccd0', e: '#9fa6aa', t: '#f5f6f5' });
    K.box(g, cx - 2, my - 1, cx + 0, my + 1, Z + 13, Z + 17, { s: '#22262a', e: '#111417', t: '#41474c' });
    // lâminas e um frasquinho roxo de corante
    for (let i = 0; i < 3; i++) K.box(g, x0 + 3, y0 + 4 + i * 3, x1 - 4, y0 + 5 + i * 3, Z, Z + 0.6, { s: '#bcd8e4', e: '#a7c4d0', t: '#e6f4fa' });
    K.box(g, cx - 2, y1 - 10, cx + 1, y1 - 7, Z, Z + 6, { s: '#7b4bc4', e: '#5a3394', t: '#c8a8f5' });
    // a placa com a seta
    const [X, Y] = iso(cx, (y0 + y1) / 2, Z + 26);
    placa(g, Math.round(X), Math.round(Y), t, 'MICROSCÓPIO');
    const [Xa, Ya] = iso(x0, y1, 0), [Xb] = iso(x1, y0, 0);
    return { rect: [Math.round(Xa) - 2, Math.round(Y) - 26, Math.round(Xb) + 2, Math.round(Ya) + 4] };
  }
  const sala = DL.MAPS['faculdade-sala3-citologia'];
  if (sala) {
    sala.items.push({ id: 'BIO-BANCADA', kind: 'bio-bancada', tx: BANCADA.tx, ty: BANCADA.ty, tw: BANCADA.tw, th: BANCADA.th, solid: true, isoH: 46,
      drawIso: desenhaBancada, ponto: [BANCADA.tx * T - 3, (BANCADA.ty + 1.5) * T], useDist: 22 });
    sala.items.push({ id: 'BIO-MACA', kind: 'bio-maca', tx: MACA.tx, ty: MACA.ty, tw: MACA.tw, th: MACA.th, solid: true, isoH: 46,
      drawIso: desenhaMaca, ponto: [MACA.tx * T - 3, (MACA.ty + 1) * T], useDist: 22 });
    const useLabel = sala.useLabel, use = sala.use, leave = sala.leave;
    sala.useLabel = function (game, e) {
      if (e.id === 'BIO-BANCADA') return 'Biomedicina: CAÇA NO MICROSCÓPIO';
      if (e.id === 'BIO-MACA') return 'Biomedicina: EMERGÊNCIA!';
      return useLabel.call(this, game, e);
    };
    sala.use = function (game, e) {
      if (e.id === 'BIO-BANCADA') { if (DL.sfx) DL.sfx.blip(); return Bio.Microscopio.abrir(game); }
      if (e.id === 'BIO-MACA') { if (DL.sfx) DL.sfx.blip(); return Bio.Emergencia.abrir(game); }
      return use.call(this, game, e);
    };
    sala.leave = function (game) { if (Bio.aberto && Bio.aberto()) Bio.fechar(); return leave.call(this, game); };
  }

  /* ================================================================ atalho de teste (?biomed=emergencia | microscopio) */
  const pedido = new URLSearchParams(location.search).get('biomed');
  if (pedido) {
    const tenta = (n) => {
      const game = DL.game;
      if (!game || !game.map || !game.scene) { if (n > 0) setTimeout(() => tenta(n - 1), 250); return; }
      if (pedido === 'emergencia') Bio.Emergencia.abrir(game);
      else if (pedido === 'microscopio') Bio.Microscopio.abrir(game);
      else if (pedido === 'galeria') Bio.abrir(game, Bio.Px.galeria()); // (a galeria de arte: modo de teste)
    };
    window.addEventListener('load', () => setTimeout(() => tenta(40), 300));
  }
})();
