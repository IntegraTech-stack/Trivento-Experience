/* Trivento Experience — a ARENA DAS ATLÉTICAS, no fundo sul da Praça Jovem (mapa 'praca', maps/praca.js).

   Uma área só das atléticas, depois do canteiro que fecha a convivência (passa-se pelos lados):
     · o PAREDÃO: os bandeirões gigantes de cada atlética, cada um num pórtico de metal com dois refletores
       acesos de baixo para cima. Ficam na beira sul do canteiro, virados para a arena: atrás deles não anda
       ninguém, então eles não tapam nada da praça
     · o MURO DA ARENA (oeste), com o letreiro "ARENA DAS ATLÉTICAS" em néon e as faixas das quatro cores
     · o BRASÃO no chão (um círculo em quatro gomos) com a torcida cantando, cada um com a sua camisa
     · a BARRACA de filiação (mesa com as camisas, arara no fundo, um veterano atendendo): E abre o painel
       (ui/atleticas-painel.js); E num bandeirão abre o painel naquela atlética
     · a TRILHA pintada no chão, do pórtico da praça até a arena, nas cores das atléticas

   As atléticas (nomes, cores, mascotes e camisas) vêm de atleticas.js; aqui só fica o lugar.
   Este arquivo carrega ANTES de praca.js, que chama os ganchos abaixo (itens, entra, atualiza, rotulo, usa...).
   A arena e o canteiro (ARENA e SEBE) são desenhados nos tiles por praca.js: os números daqui seguem os de lá.
   O desenho usa as ferramentas da praça (DL.Praca.arte.kit), que só existem depois: tudo é feito na primeira vez
   que aparece na tela. */
(function () {
  'use strict';
  const DL = window.DL, T = DL.T, R = DL.R;
  const IX = (x, y) => x - y, IY = (x, y, z) => (x + y) / 2 - (z || 0);
  const K = () => DL.isoKit, KIT = () => DL.Praca.arte.kit, AT = () => DL.Atleticas;

  // o lugar (tiles). A arena vai de y = 46 a 57 e de x = 2 a 29 (praca.js: ARENA); o canteiro, de y = 43 a 46
  const PAREDAO = { y: 46.3, x0: 5, passo: 5, larg: 4, z0: 2, z1: 72, topo: 76 };   // um pórtico a cada 5 tiles
  const PANO = { w: 60, h: 70 };                                     // o bandeirão gigante, em px
  const MURO = { x: 2, y0: 43, y1: 57, h: 58 };                      // o muro da arena (a face leste aparece)
  const TENDA = { x0: 23.15, y0: 50.15, x1: 25.85, y1: 51.85, beiral: 44, topo: 46 };
  const MESA = { y0: 51.05, y1: 51.7 };                              // a mesa ocupa a frente (sul) da barraca
  const RODA = { x: 14.5, y: 52.2, r: 2.4 };                        // o brasão pintado no chão
  const ATENDE = [24.5, 52.55];                                      // onde o jogador fica para falar na mesa
  const TRILHA = [[26.4, 24.5], [26.4, 44.4], [24, 47.6], [17, 50.2]];  // do pórtico até a arena (pontos em tiles)

  // os pórticos, do oeste para o leste (um por atlética)
  function portico(i) { const x0 = PAREDAO.x0 + i * PAREDAO.passo; return { x0, x1: x0 + PAREDAO.larg, cx: x0 + PAREDAO.larg / 2 }; }

  /* ------------------------------------------------------------------ */
  /* O paredão de bandeirões                                             */
  /* ------------------------------------------------------------------ */
  const METAL = { s: '#3a3f4a', e: '#2e323b', t: '#555b68' };
  function fazPortico(a, i) {
    const k = K(), p = portico(i), y = PAREDAO.y * T, x0 = p.x0 * T, x1 = p.x1 * T, zt = PAREDAO.topo;
    return KIT().isoSpr(x0 - 2, y - 3, x1 + 2, y + 14, zt + 4, 8, (o, g) => {
      // os dois postes e a travessa de cima
      k.box(g, x0 + 0.5, y - 1.2, x0 + 2.3, y + 0.6, 0, zt, METAL);
      k.box(g, x1 - 2.3, y - 1.2, x1 - 0.5, y + 0.6, 0, zt, METAL);
      k.box(g, x0 + 0.5, y - 1, x1 - 0.5, y + 0.4, zt - 2.5, zt, METAL);
      // o pano, preso na travessa (a imagem fica de frente para o sul)
      const img = DL.mk(PANO.w, PANO.h + 3), gi = img.getContext('2d'), xp = (x0 + x1) / 2 - PANO.w / 2;
      AT().arte.bandeira(gi, a.id, 0, 0, PANO.w, PANO.h, 3, 2);
      o.parede(img, [xp, y + 0.7, PAREDAO.z1], [1, 0, 0]);
      // as argolas do pano na travessa
      for (let s = 3; s < PANO.w; s += 9) k.line(g, [xp + s, y + 0.8, PAREDAO.z1], [xp + s, y + 0.2, zt - 2.5], '#c9ced6', 0.7);
      // os dois refletores no chão, apontados para o pano
      for (const x of [x0 + 9, x1 - 9]) {
        k.box(g, x - 2.5, y + 9, x + 2.5, y + 12, 0, 2, METAL);
        k.box(g, x - 2, y + 9.5, x + 2, y + 11.5, 2, 5, { s: '#fff1c4', e: '#2e323b', t: '#3a3f4a' });
      }
      o.noite(0.22);
    });
  }
  // a luz dos refletores no pano (por cima do desenho, a cada quadro: pulsa de leve como luz de estádio)
  function luzPortico(g, e, t) {
    const p = portico(e.ordem), y = PAREDAO.y * T, k = 0.85 + 0.15 * Math.sin(t * 1.7 + e.ordem);
    g.globalCompositeOperation = 'lighter';
    for (const x of [p.x0 * T + 9, p.x1 * T - 9]) {
      const X = IX(x, y + 10.5), Y = IY(x, y + 10.5, 4), X2 = IX(x, y + 1), Y2 = IY(x, y + 1, 46);
      g.globalAlpha = 0.07 * k; g.fillStyle = '#fff3d6';
      g.beginPath(); g.moveTo(X - 2, Y); g.lineTo(X2 - 22, Y2); g.lineTo(X2 + 22, Y2 - 6); g.lineTo(X + 2, Y); g.closePath(); g.fill();
      g.globalAlpha = 0.5 * k; g.drawImage(KIT().halo(), X2 - 26, Y2 - 26, 52, 52);
      g.globalAlpha = 0.9; g.drawImage(KIT().halo(), X - 5, Y - 5, 10, 10);
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }

  /* ------------------------------------------------------------------ */
  /* O muro da arena com o letreiro                                       */
  /* ------------------------------------------------------------------ */
  function fazMuro() {
    const k = K(), x = MURO.x * T, y0 = MURO.y0 * T, y1 = MURO.y1 * T, h = MURO.h, w = y1 - y0;
    // a face leste (a imagem anda do sul para o norte, como o muro oeste da praça)
    const img = DL.mk(w, h), gi = img.getContext('2d'), lista = AT().lista();
    R(gi, 0, 0, w, h, '#2b2838');
    for (let yy = 0; yy < h; yy += 10) { R(gi, 0, yy, w, 1, '#252232'); for (let xx = ((yy / 10) % 2) * 10; xx < w; xx += 20) R(gi, xx, yy, 1, 10, '#252232'); }
    // as faixas das quatro cores embaixo e em cima
    lista.forEach((a, i) => { const fw = w / lista.length; R(gi, Math.round(i * fw), h - 6, Math.ceil(fw), 4, a.cores.fundo); R(gi, Math.round(i * fw), 2, Math.ceil(fw), 2, a.cores.fundo); });
    // o letreiro (o brilho do néon é desenhado por cima a cada quadro)
    const A = DL.Arte, mx = Math.round(w * 0.42);
    const neon = (s, yy, cor, k2) => { const tw = A.textW(s, k2), xx = mx - (tw >> 1); for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) A.text(gi, s, xx + dx, yy + dy, k2, '#15151b'); A.text(gi, s, xx, yy, k2, cor); };
    neon('ARENA DAS', 12, '#7df9ff', 2); neon('ATLÉTICAS', 28, '#ff5fb8', 3);
    // os quatro mascotes pequenos dos dois lados
    lista.forEach((a, i) => AT().arte.emblema(gi, a.id, (i < 2 ? 14 + i * 18 : w - 50 + (i - 2) * 18), 22, 1));
    return KIT().isoSpr(x - 2, y0, x, y1, h + 4, 8, (o, g) => {
      k.box(g, x - 3, y0, x, y1, 0, h, { s: '#34313f', e: '#3a3747', t: '#4a4658' });
      o.parede(img, [x, y1, h], [0, -1, 0]);
      k.box(g, x - 3.5, y0, x + 0.6, y1, h, h + 2, { s: '#4a4658', e: '#55516a', t: '#6a6680' });
      o.noite(0.15);
    });
  }
  function luzMuro(g, t) {
    const x = MURO.x * T, w = (MURO.y1 - MURO.y0) * T, yc = MURO.y1 * T - w * 0.42, f = (t % 5.3) < 0.07 ? 0.5 : 1;
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.35 * f; g.drawImage(KIT().halo(), IX(x, yc) - 80, IY(x, yc, 38) - 34, 160, 68);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }

  /* ------------------------------------------------------------------ */
  /* A barraca                                                           */
  /* ------------------------------------------------------------------ */
  const PALHA = { s: '#4a505c', e: '#3a3f4a', t: '#6a707c' };
  function poste(k, g, x, y, h) { k.box(g, x - 0.7, y - 0.7, x + 0.7, y + 0.7, 0, h, PALHA); }
  // o fundo: os dois postes de trás e a arara com as camisas penduradas (vistas de frente, viradas para o sul)
  function fazFundo() {
    const k = K(), x0 = TENDA.x0 * T, x1 = TENDA.x1 * T, y = TENDA.y0 * T;
    return KIT().isoSpr(x0 - 2, y - 2, x1 + 2, y + 4, TENDA.topo, 6, (o, g) => {
      poste(k, g, x0, y, TENDA.beiral); poste(k, g, x1, y, TENDA.beiral);
      const ya = y + 2.5;
      k.box(g, x0 + 2, ya - 0.5, x0 + 3, ya + 0.5, 0, 25, PALHA); k.box(g, x1 - 3, ya - 0.5, x1 - 2, ya + 0.5, 0, 25, PALHA);
      k.line(g, [x0 + 2, ya, 25], [x1 - 2, ya, 25], '#9aa3ad', 1);
      const lista = AT().lista(), passo = (x1 - x0 - 6) / lista.length;
      lista.forEach((a, i) => {
        const xa = x0 + 3.5 + i * passo, xb = xa + passo - 1.6, c = a.camisa, yy = ya + 0.3;
        k.poly(g, [[xa, yy, 24], [xb, yy, 24], [xb, yy, 13], [xa, yy, 13]], c.cor);
        k.poly(g, [[xa - 1.5, yy, 24], [xa, yy, 24], [xa, yy, 20], [xa - 1.5, yy, 21]], c.cor);      // as mangas
        k.poly(g, [[xb, yy, 24], [xb + 1.5, yy, 24], [xb + 1.5, yy, 21], [xb, yy, 20]], c.cor);
        k.poly(g, [[xa, yy + 0.05, 18.5], [xb, yy + 0.05, 18.5], [xb, yy + 0.05, 16.5], [xa, yy + 0.05, 16.5]], c.faixa);
        k.line(g, [(xa + xb) / 2 - 1, yy + 0.1, 24], [(xa + xb) / 2 + 1, yy + 0.1, 24], c.gola, 0.8);
        k.line(g, [(xa + xb) / 2, yy, 25], [(xa + xb) / 2, yy, 24], '#c9ced6', 0.6);           // o cabide
      });
      o.noite(0.3);
    });
  }
  // a frente: mesa com as camisas dobradas, os postes da frente e a lona listrada (gazebo alto, para quem atende
  // aparecer embaixo)
  function fazFrente() {
    const k = K(), x0 = TENDA.x0 * T, x1 = TENDA.x1 * T, y0 = TENDA.y0 * T, y1 = TENDA.y1 * T, zb = TENDA.beiral, zt = TENDA.topo;
    const lista = AT().lista();
    return KIT().isoSpr(x0 - 3, y0 - 3, x1 + 3, y1 + 3, zt + 2, 6, (o, g) => {
      const mx0 = x0 + 1.5, mx1 = x1 - 1.5, my0 = MESA.y0 * T, my1 = MESA.y1 * T;
      k.box(g, mx0, my0, mx1, my1, 0, 11, { s: '#eef1f5', e: '#d9dde3', t: '#f6f8fa' });
      const fatia = (mx1 - mx0) / lista.length;
      lista.forEach((a, i) => {
        const xa = mx0 + i * fatia, xb = xa + fatia;
        k.poly(g, [[xa, my1 + 0.05, 1], [xb, my1 + 0.05, 1], [xb, my1 + 0.05, 8], [xa, my1 + 0.05, 8]], a.cores.fundo);
        const cx0 = xa + 1.2, cx1 = xb - 1.2, cy0 = my0 + 1.5, cy1 = my1 - 1.5;
        k.box(g, cx0, cy0, cx1, cy1, 11, 12.6, { s: DL.shade(a.camisa.cor, -0.2), e: DL.shade(a.camisa.cor, -0.1), t: a.camisa.cor });
        k.poly(g, [[cx0, cy0 + 2.4, 12.65], [cx1, cy0 + 2.4, 12.65], [cx1, cy0 + 3.6, 12.65], [cx0, cy0 + 3.6, 12.65]], a.camisa.faixa);
      });
      poste(k, g, x0, y1, zb); poste(k, g, x1, y1, zb);
      const ax0 = x0 - 1, ax1 = x1 + 1, ay0 = y0 - 1, ay1 = y1 + 1, n = 8, passo = (ax1 - ax0) / n;
      k.box(g, ax0, ay0, ax1, ay1, zb, zt, { s: '#e6e9ee', e: '#d2d6dd', t: '#f4f6f9' });
      for (let i = 0; i < n; i += 2) {
        const c = lista[(i >> 1) % lista.length].cores.fundo, xa = ax0 + i * passo, xb = xa + passo;
        k.poly(g, [[xa, ay0, zt + 0.05], [xb, ay0, zt + 0.05], [xb, ay1, zt + 0.05], [xa, ay1, zt + 0.05]], c);
        k.poly(g, [[xa, ay1, zt], [xb, ay1, zt], [xb, ay1, zb], [xa, ay1, zb]], DL.shade(c, -0.15));
      }
      const placa = DL.mk(Math.round(ax1 - ax0), 7), gp = placa.getContext('2d');
      R(gp, 0, 0, placa.width, 7, '#f4f6f9'); R(gp, 0, 6, placa.width, 1, '#c9ced6');
      const txt = 'FILIAÇÃO', tw = DL.Arte.textW(txt, 1);
      DL.Arte.text(gp, txt, (placa.width - tw) >> 1, 1, 1, '#22252c');
      lista.forEach((a, i) => { R(gp, 2 + i * 2, 2, 1, 3, a.cores.fundo); R(gp, placa.width - 9 + i * 2, 2, 1, 3, a.cores.fundo); });
      o.parede(placa, [ax0, ay1, zb], [1, 0, 0]);
      const lado = (ay1 - ay0) / lista.length;
      lista.forEach((a, i) => {
        const yb = ay1 - i * lado, ya = yb - lado;
        k.poly(g, [[ax1, yb, zt], [ax1, ya, zt], [ax1, ya, zb - 4], [ax1, (ya + yb) / 2, zb - 6], [ax1, yb, zb - 4]], a.cores.fundo);
      });
      o.noite(0.28);
    });
  }

  /* ------------------------------------------------------------------ */
  /* O chão: o piso da arena, o brasão e a trilha desde o pórtico         */
  /* ------------------------------------------------------------------ */
  function pintaChao(g, at) {
    if (!AT()) return;
    const lista = AT().lista();
    // o piso da arena: placas escuras com junta e uma borda dourada em volta
    for (let ty = 46; ty < 57; ty++) for (let tx = 2; tx < 29; tx++) {
      if (at && at(tx, ty) !== 'λ') continue;
      const px = tx * T, py = ty * T;
      R(g, px, py, T, 1, '#35324a'); R(g, px, py, 1, T, '#35324a');
      if ((tx + ty) % 2 === 0) R(g, px + 1, py + 1, T - 1, T - 1, '#423e54');
    }
    R(g, 2 * T + 3, 46 * T + 20, 1, 11 * T - 24, '#b8922e'); R(g, 29 * T - 4, 46 * T + 20, 1, 11 * T - 24, '#b8922e');
    R(g, 2 * T + 3, 57 * T - 4, 27 * T - 7, 1, '#b8922e');
    // o brasão: um círculo em quatro gomos, com aro branco e o centro claro
    const cx = RODA.x * T, cy = RODA.y * T, r = RODA.r * T;
    for (let y = -r - 3; y <= r + 3; y++) for (let x = -r - 3; x <= r + 3; x++) {
      const d = Math.hypot(x, y);
      if (d > r + 3) continue;
      let cor;
      if (d > r + 1) cor = '#e4e8ee';
      else if (d > r - 2) cor = '#1b1a24';
      else if (d < 8) cor = d < 6 ? '#e4e8ee' : '#1b1a24';
      else { const ang = (Math.atan2(y, x) + Math.PI * 2.25) % (Math.PI * 2); cor = lista[Math.floor(ang / (Math.PI / 2)) % lista.length].cores.fundo; }
      R(g, Math.round(cx + x), Math.round(cy + y), 1, 1, cor);
    }
    // a tinta gasta (a roda é muito pisada)
    for (let i = 0; i < 160; i++) { const a = DL.hash(i * 13 + 5) * Math.PI * 2, d = DL.hash(i * 7 + 1) * r; R(g, Math.round(cx + Math.cos(a) * d), Math.round(cy + Math.sin(a) * d), 1, 1, 'rgba(40,40,52,0.5)'); }
    // a trilha: tracinhos nas cores das atléticas, do pórtico até a arena
    let n = 0;
    for (let i = 0; i < TRILHA.length - 1; i++) {
      const [ax, ay] = TRILHA[i], [bx, by] = TRILHA[i + 1], L = Math.hypot(bx - ax, by - ay) * T;
      for (let s = 0; s < L; s += 9) {
        const u = s / L, x = (ax + (bx - ax) * u) * T, y = (ay + (by - ay) * u) * T;
        if (at && at(Math.floor(x / T), Math.floor(y / T)) === 'J') continue;
        R(g, Math.round(x) - 2, Math.round(y) - 2, 4, 4, lista[n++ % lista.length].cores.fundo);
        R(g, Math.round(x) - 2, Math.round(y) - 2, 4, 1, 'rgba(255,255,255,0.35)');
      }
    }
  }
  function pocas(poca) {
    for (let i = 0; i < (AT() ? AT().lista().length : 0); i++) poca(portico(i).cx * T, (PAREDAO.y + 1.4) * T, 46, '255,236,200', 0.16);   // os refletores
    poca(24.5 * T, 51.6 * T, 56, '255,214,150', 0.15);                // a barraca
    poca(RODA.x * T, RODA.y * T, 70, '255,190,140', 0.09);            // o brasão
    poca(3 * T, 50 * T, 70, '255,95,184', 0.08);                      // o néon do muro
  }

  /* ------------------------------------------------------------------ */
  /* Os objetos                                                          */
  /* ------------------------------------------------------------------ */
  const SPR = {};
  const sprite = (id, fazer) => SPR[id] || (SPR[id] = fazer());
  const desenha = (id, fazer, luz) => (g, sc, e, t) => { const s = sprite(id, fazer); K().isoT(g, sc); g.drawImage(s.c, s.X0, s.Y0); if (luz) luz(g, e, t || 0); return null; };
  function itens(add) {
    const lista = AT() ? AT().lista() : [];
    // o paredão (um pórtico por atlética; o tile embaixo do pano é sólido)
    lista.forEach((a, i) => {
      const p = portico(i);
      add({ id: 'PRACA-PORTICO-' + a.id, kind: 'praca-portico', ordem: i, tx: p.x0, ty: 46, tw: PAREDAO.larg, solid: true, isoH: PAREDAO.topo,
        isoRect: [p.x0 * T, (PAREDAO.y - 0.1) * T, p.x1 * T, (PAREDAO.y + 0.1) * T], drawIso: desenha('portico-' + a.id, () => fazPortico(a, i), luzPortico) });
      // E na frente do pano: o painel já aberto naquela atlética
      add({ id: 'PRACA-BANDEIRAO-' + a.id, kind: 'praca-bandeirao', atletica: a.id, tx: Math.floor(p.cx), ty: 47, semOcupar: true,
        useDist: 30, pontoE: [p.cx * T, (PAREDAO.y + 1.5) * T], drawIso: () => null });
    });
    add({ id: 'PRACA-ARENA-MURO', kind: 'praca-arena-muro', tx: 1, ty: MURO.y0, th: MURO.y1 - MURO.y0, solid: true, isoH: MURO.h,
      isoRect: [(MURO.x - 0.2) * T, MURO.y0 * T, MURO.x * T, MURO.y1 * T], drawIso: desenha('muro', fazMuro, (g, e, t) => luzMuro(g, t)) });
    // a barraca (o veterano fica entre o fundo e a frente: as duas peças têm retângulos de ordem separados)
    add({ id: 'PRACA-TENDA-FUNDO', kind: 'praca-tenda', tx: 23, ty: 50, tw: 3, solid: true, isoH: TENDA.topo,
      isoRect: [TENDA.x0 * T, TENDA.y0 * T, TENDA.x1 * T, TENDA.y0 * T + 3], drawIso: desenha('fundo', fazFundo) });
    add({ id: 'PRACA-TENDA', kind: 'praca-tenda', tx: 23, ty: 51, tw: 3, solid: true, isoH: TENDA.topo,
      isoRect: [TENDA.x0 * T, MESA.y0 * T, TENDA.x1 * T, TENDA.y1 * T], drawIso: desenha('frente', fazFrente) });
    // E na mesa: o painel das atléticas (o ponto de E vai no lugar em entra(): DL.itemGeom põe outro ao montar)
    add({ id: 'PRACA-ATLETICAS', kind: 'praca-atleticas', tx: 24, ty: 52, semOcupar: true, useDist: 26,
      pontoE: ATENDE.map((v) => v * T), drawIso: () => null });
  }

  /* ------------------------------------------------------------------ */
  /* A gente da arena: o veterano da barraca e a torcida                  */
  /* ------------------------------------------------------------------ */
  const L = (o) => Object.assign({ pants: '#232a36', shoes: '#eceff3' }, o);
  const veste = (look, id, n) => (AT() ? AT().vestir(look, id, n) : look);
  const TORCIDA = [
    { look: () => veste(L({ skin: '#c98e66', hair: '#1a1210', hairStyle: 'buzz', body: 'm' }), 'furia', 7), x: 12.9, y: 51.4, dir: 'right', canta: 0 },
    { look: () => veste(L({ skin: '#f2c8a0', hair: '#b8562c', hairStyle: 'ponytail', body: 'f' }), 'selva', 11), x: 16.1, y: 51.5, dir: 'left', canta: 1.1 },
    { look: () => veste(L({ skin: '#8d5a3b', hair: '#0f0b0a', hairStyle: 'afro', body: 'f' }), 'mare', 23), x: 14.4, y: 54.0, dir: 'up', canta: 0.5 },
    { look: () => veste(L({ skin: '#e0ac7e', hair: '#3a2a1f', hairStyle: 'curly', body: 'm' }), 'luar', 9), x: 15.9, y: 53.4, dir: 'left', canta: 1.6 },
    { look: () => veste(L({ skin: '#a86b42', hair: '#211613', hairStyle: 'short', body: 'm' }), 'mare', 4), x: 13.0, y: 53.3, dir: 'right', canta: 0.8 },
    { look: () => veste(L({ skin: '#f5d3b3', hair: '#4a2f1d', hairStyle: 'bob', body: 'f' }), 'furia', 17), x: 7.6, y: 48.4, dir: 'up', aponta: true },
    { look: () => veste(L({ skin: '#c68a5c', hair: '#121014', hairStyle: 'cap', cap: '#4b2380', body: 'm' }), 'luar', 30), x: 22.4, y: 48.5, dir: 'up', aponta: true },
  ];
  const VETERANO = { look: L({ skin: '#a86f4c', hair: '#2a1c16', hairStyle: 'cap', cap: '#ff7a17', shirt: '#f4f6f9', listras: '#c9ced6', badge: '#ff7a17', lanyard: '#ff7a17', body: 'm' }), x: 24.5, y: 50.95 };
  const FALAS = ['Bora vestir a camisa!', 'Escolhe a sua e vem pro clã!', 'Cada atlética tem seu bandeirão.', 'Filiação aberta!'];
  const S = { on: false };
  function entra(game, sc, ator) {
    S.on = true; S.t = 0; S.fala = 0; S.festa = null; S.ouviu = false;
    for (const e of game.world.items) if (e.pontoE) { e.ix = e.pontoE[0]; e.iy = e.pontoE[1]; }
    S.vet = ator(sc, VETERANO.look, VETERANO.x, VETERANO.y, 'down', 'seller');
    S.torcida = TORCIDA.map((p) => ({ a: ator(sc, p.look(), p.x, p.y, p.dir, 'player'), p }));
  }
  const naArena = (pl) => pl && pl.y > 46.2 * T;
  function atualiza(game, dt) {
    if (!S.on) return;
    S.t += dt;
    const t = S.t, festa = S.festa && S.festa.t > 0, pl = game.player;
    if (S.festa) S.festa.t -= dt;
    for (const k of S.torcida) {
      const a = k.a;
      if (k.p.aponta) a.pose = (t % 4) < 1.6 ? 'reach' : (t % 4) < 2.2 ? 'wave' : null;
      else {
        const f = (t * (festa ? 2.6 : 1.4) + k.p.canta) % 2;
        a.pose = festa ? (Math.floor(t * 5 + k.p.canta * 3) % 2 ? 'danceA' : 'danceB') : f < 0.5 ? 'wave' : f < 0.9 ? 'waveB' : f < 1.4 ? 'talk' : null;
      }
      a.tick(dt);
    }
    // o veterano conversa com quem chega perto da mesa
    const perto = pl && Math.hypot(pl.x - ATENDE[0] * T, pl.y - ATENDE[1] * T) < 40;
    S.vet.pose = perto && Math.floor(t * 4) % 2 ? 'talk' : (t % 7) < 0.8 ? 'wave' : null;
    S.vet.tick(dt);
    if (perto && !S.ouviu) { S.ouviu = true; S.fala = (S.fala + 1) % FALAS.length; }
    if (!perto) S.ouviu = false;
    // a primeira vez que o jogador entra na arena
    if (naArena(pl) && !S.chegou && !game.locked) {
      S.chegou = true;
      game.toast('Arena das Atléticas! Aperte E num bandeirão para conhecer a atlética, ou na barraca para se filiar.', 'ok');
    }
    // confete nas cores da atlética de quem se filiou
    if (festa && DL.fx) {
      S.festa.f -= dt;
      if (S.festa.f <= 0) {
        S.festa.f = 0.05;
        const a = AT().get(S.festa.id), cores = [a.cores.fundo, a.camisa.faixa, a.cores.borda, '#ffffff'];
        DL.fx.spawn(S.festa.x + (Math.random() - 0.5) * 24, S.festa.y + (Math.random() - 0.5) * 24, 40, { vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, vz: 10 + Math.random() * 20, g: 70, life: 1.1, color: cores[Math.floor(Math.random() * cores.length)], size: 1.5 });
      }
    }
  }
  function overlay(g) {
    if (!S.on) return;
    // a lâmpada da barraca
    const x = 24.5 * T, y = 51 * T, X = IX(x, y), Y = IY(x, y, TENDA.beiral - 3);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.7; g.drawImage(KIT().halo(), X - 14, Y - 14, 28, 28);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    R(g, Math.round(X), Math.round(Y), 1, 2, '#fff1d0');
    // o balão do veterano quando o jogador chega perto (acima da lona)
    if (S.ouviu && S.vet) {
      const a = S.vet, txt = FALAS[S.fala].toUpperCase(), X2 = Math.round(a.x - a.y), Y2 = Math.round((a.x + a.y) / 2) - TENDA.topo - 10;
      const w = DL.Arte.textW(txt, 1) + 6;
      R(g, X2 - (w >> 1), Y2 - 5, w, 9, 'rgba(255,255,255,0.92)'); R(g, X2 - 1, Y2 + 4, 2, 2, 'rgba(255,255,255,0.92)');
      DL.Arte.text(g, txt, X2 - (w >> 1) + 3, Y2 - 3, 1, '#22252c');
    }
  }
  function sai() { S.on = false; S.festa = null; }

  /* ------------------------------------------------------------------ */
  /* E (praça → painel)                                                   */
  /* ------------------------------------------------------------------ */
  function rotulo(game, e) {
    if (!e) return undefined;
    if (e.kind === 'praca-atleticas') {
      const eu = AT() && AT().atual(), a = eu && AT().get(eu.atletica);
      return a ? 'Atlética ' + a.nome + ': sua camisa e seu clã' : 'Filiar-se a uma atlética';
    }
    if (e.kind === 'praca-bandeirao') { const a = AT() && AT().get(e.atletica); return a ? 'Conhecer a ' + a.completo : null; }
    return undefined;
  }
  function usa(game, e) {
    if (!e || (e.kind !== 'praca-atleticas' && e.kind !== 'praca-bandeirao')) return false;
    if (!DL.AtleticasPainel) { game.toast('A barraca das atléticas ainda está sendo montada. Tente de novo.'); return true; }
    if (game.player) game.player.dir = 'up';   // os bandeirões e a mesa ficam ao norte
    DL.AtleticasPainel.abrir({ foco: e.atletica || null });
    return true;
  }
  // quando o jogador se filia na praça: a torcida comemora e cai confete com as cores do clã
  function festa(id) {
    const pl = DL.game && DL.game.player;
    if (!S.on || !pl || !AT() || !AT().get(id)) return;
    S.festa = { id, t: 3, f: 0, x: pl.x, y: pl.y };
  }

  DL.PracaAtleticas = { itens, entra, atualiza, overlay, sai, rotulo, usa, festa, pintaChao, pocas,
    LUGAR: { PAREDAO, PANO, MURO, TENDA, RODA, ATENDE, TRILHA }, portico };
})();
