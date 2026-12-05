/* Venti Experience — as PEÇAS do terminal grande do aeroporto (aeroporto.js monta o mapa com elas).

   Cada função pinta UMA vez um sprite isométrico (DL.Aeroporto.isoSpr: { c, X0, Y0 }) no lugar do mundo
   que recebe (px de chão); o mapa só copia o sprite a cada quadro. As partes que mexem (o vapor do café,
   as malas da esteira, a luz do portal do raio-X, o relógio) são desenhadas por aeroporto.js por cima.

   Zonas: check-in (balcões com balança e esteira, fitas, plastificador), serviços (informações, totens,
   mapa "Você está aqui", carrinhos, esteira de bagagem, locadora, achados e perdidos, posto médico, táxi),
   segurança (raio-X com esteira e bandejas, portal detector), alimentação (cafeteria completa, sucos e
   açaí), lojas (livraria, lembranças de Canaã e Carajás, farmácia), conforto (bebedouro, caixas
   eletrônicos, sala VIP envidraçada, área infantil, lixeiras de reciclagem, extintor) e as placas
   suspensas que indicam o caminho. */
(function () {
  'use strict';
  const DL = window.DL, R = DL.R, K = DL.isoKit, A = DL.Arte, hash = DL.hash, shade = DL.shade;
  const AP = () => DL.Aeroporto;
  const ROSA = '#fe0178', ROSA_ESC = '#b3004f', ROSA_CLARO = '#ff7ab8';
  // texto 3 × 5 com TODOS os acentos (a fonte do painel de destinos, aeroporto-mapa.js); k = 2 só maiúsculas sem acento raro
  const txt = (g, s, x, y, k, cor) => (k === 1 && DL.MapaBrasil ? DL.MapaBrasil.fonte.texto(g, s, x, y, cor, 0) : A.text(g, s, x, y, k, cor));
  const txtW = (s, k) => A.textW(s, k);
  const iso = (x0, y0, x1, y1, alt, pad, fn) => AP().isoSpr(x0, y0, x1, y1, alt, pad, fn);
  const plana = (w, h, fn) => AP().plana(w, h, fn);
  const IX = (x, y) => x - y, IY = (x, y, z) => (x + y) / 2 - (z || 0);
  // as cores das caixas: s = face sul (+y, a mais clara), e = face leste (+x), t = o tampo
  const cx3 = (c, k) => ({ s: c, e: shade(c, -(k || 0.18)), t: shade(c, 0.16) });
  const C = {
    aco: { s: '#c8ccd2', e: '#9aa3b0', t: '#e9ecef' }, cromo: { s: '#d8dde3', e: '#9aa3b0', t: '#ffffff' },
    escuro: { s: '#3a3f47', e: '#2a2e35', t: '#5d6573' }, preto: { s: '#202329', e: '#16181d', t: '#2e3239' },
    branco: { s: '#f2efe9', e: '#d6d0c5', t: '#f7f5f0' }, creme: { s: '#ece8e1', e: '#cbc5b9', t: '#f7f5f0' },
    madeira: { s: '#a8743e', e: '#84562c', t: '#c48c54' }, madeiraEsc: { s: '#6e4628', e: '#55341c', t: '#8a5a34' },
    borracha: { s: '#3a3f47', e: '#2a2e35', t: '#22252b' }, rosa: { s: ROSA, e: ROSA_ESC, t: ROSA_CLARO },
    vidro: { s: 'rgba(176,208,238,0.30)', e: 'rgba(150,186,222,0.30)', t: 'rgba(220,236,250,0.35)' },
  };
  const tela = (w, h, fn) => plana(w, h, (g) => { R(g, 0, 0, w, h, '#0d1320'); fn(g); });

  /* ------------------------------------------------------------------ */
  /* CHECK-IN                                                            */
  /* ------------------------------------------------------------------ */
  // os balcões: guichês de 32 px (xs = onde cada um começa), com a esteira e a balança entre eles
  const Y0B = 50, Y1B = 64;
  function checkin(xs) {
    const xa = xs[0] - 6, xb = xs[xs.length - 1] + 38;
    const visor = plana(9, 5, (g) => { R(g, 0, 0, 9, 5, '#0a0f0a'); txt(g, '23', 1, 0, 1, '#7ee0a1'); });
    return iso(xa, 38, xb, 66, 36, 3, (o, g) => {
      K.box(g, xs[0] - 2, Y0B, xs[xs.length - 1] + 34, Y1B, 0, 2, { s: '#6b717b', e: '#4a505b', t: '#8a919c' });
      xs.forEach((x, i) => {
        if (i < xs.length - 1) {
          // a esteira de bagagem (borracha) com a balança na frente e o visor dos quilos
          const bx = x + 32, bx1 = xs[i + 1];
          K.box(g, bx, Y0B + 1, bx1, Y1B, 0, 5, C.aco);
          K.box(g, bx + 1, Y0B + 2, bx1 - 1, Y1B - 1, 5, 6, { s: '#2a2e35', e: '#1d2026', t: '#22252b' });
          for (let y = Y0B + 4; y < Y1B - 1; y += 3) K.line(g, [bx + 1, y, 6.05], [bx1 - 1, y, 6.05], '#34383f');
          K.box(g, bx + 2, Y1B - 5, bx1 - 2, Y1B - 1, 6, 6.6, { s: '#9aa3b0', e: '#7d8590', t: '#c8ccd2' }); // a plataforma da balança
          K.box(g, bx + 6, Y1B - 1, bx + 10, Y1B, 0, 12, C.escuro);
          o.parede(visor, [bx + 3.5, Y1B + 0.05, 12], [1, 0, 0]);
        }
        K.box(g, x, Y0B, x + 32, Y1B, 0, 16, { s: '#f2efe9', e: '#d6d0c5', t: '#cfc6b6' });
        K.box(g, x, Y0B - 2, x + 32, Y0B + 1, 16, 21, C.creme);                       // o anteparo de trás
        K.poly(g, [[x, Y1B, 11], [x + 32, Y1B, 11], [x + 32, Y1B, 9], [x, Y1B, 9]], ROSA);
        K.poly(g, [[x, Y1B, 9], [x + 32, Y1B, 9], [x + 32, Y1B, 8], [x, Y1B, 8]], ROSA_ESC);
        K.box(g, x + 8, Y0B + 1, x + 20, Y0B + 3, 21, 29, C.escuro);                  // o monitor (de costas)
        K.box(g, x + 22, Y0B + 5, x + 27, Y0B + 9, 16, 18, { s: '#3a3f47', e: '#2a2e35', t: '#5d6573' }); // o leitor
        K.box(g, x + 3, Y0B + 4, x + 7, Y0B + 8, 16, 17, { s: '#ffffff', e: '#d8d8d8', t: '#ffffff' });  // as etiquetas
      });
      K.box(g, xs[0] - 6, 38, xs[0] - 2, Y1B, 0, 22, C.creme);
      K.box(g, xs[xs.length - 1] + 34, 38, xs[xs.length - 1] + 38, Y1B, 0, 22, C.creme);
    });
  }
  function logosCheckin(xs) {
    const img = plana(12, 12, (g) => AP().logo(g, 6, 6, 5));
    return iso(xs[0] - 6, 38, xs[xs.length - 1] + 38, 66, 36, 3, (o) => { for (const x of xs) o.parede(img, [x + 10, Y1B, 21], [1, 0, 0]); });
  }
  // fita organizadora: postes cromados com fita rosa, ao longo de x (y fixo) ou de y (x fixo)
  function fita(pts) {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    return iso(Math.min(...xs) - 3, Math.min(...ys) - 3, Math.max(...xs) + 3, Math.max(...ys) + 3, 18, 3, (o, g) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        if (a[2] === 0) continue; // (um vão na fita)
        K.line(g, [a[0], a[1], 12], [b[0], b[1], 12], ROSA);
        K.line(g, [a[0], a[1], 11], [b[0], b[1], 11], ROSA_ESC);
      }
      for (const [x, y] of pts) {
        K.box(g, x - 2, y - 2, x + 2, y + 2, 0, 1, C.escuro);
        K.box(g, x - 0.5, y - 0.5, x + 0.5, y + 0.5, 1, 13, C.cromo);
        K.box(g, x - 1, y - 1, x + 1, y + 1, 13, 14, { s: '#e9ecef', e: '#b9c0c9', t: '#ffffff' });
      }
    });
  }
  const linhaPostes = (x0, x1, y, passo) => { const p = []; for (let x = x0; x <= x1 + 0.1; x += passo || 16) p.push([x, y]); return p; };
  // o plastificador de malas: base redonda, a mala girando embrulhada em filme verde e o braço do rolo
  function plastificador(cx, cy) {
    return iso(cx - 12, cy - 12, cx + 12, cy + 12, 40, 3, (o, g) => {
      K.box(g, cx - 11, cy - 11, cx + 11, cy + 11, 0, 4, { s: '#2f6a4a', e: '#24523a', t: '#3c8a5c' });
      const n = 16, pts = [];
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; pts.push([cx + Math.cos(a) * 8, cy + Math.sin(a) * 8, 4.05]); }
      K.poly(g, pts, '#5d6573');
      K.box(g, cx - 4, cy - 3, cx + 4, cy + 3, 4, 20, { s: '#7ee0a1', e: '#4fae78', t: '#a8f0c4' });             // a mala embrulhada
      for (let z = 6; z < 20; z += 3) K.line(g, [cx - 4, cy + 3.05, z], [cx + 4, cy + 3.05, z + 1], 'rgba(255,255,255,0.55)');
      K.box(g, cx + 8, cy - 2, cx + 10, cy, 4, 34, C.aco);                                                     // a coluna
      K.box(g, cx + 5, cy - 3, cx + 10, cy + 1, 14, 22, { s: '#e9ecef', e: '#9aa3b0', t: '#ffffff' });           // o rolo de filme
      const placa = plana(26, 9, (g2) => { R(g2, 0, 0, 26, 9, '#2f6a4a'); txt(g2, 'PLÁSTICO', 1, 2, 1, '#ffffff'); });
      K.box(g, cx - 11, cy + 9, cx - 10, cy + 11, 4, 30, C.aco);
      o.parede(placa, [cx - 11, cy + 11.05, 38], [1, 0, 0]);
    });
  }

  /* ------------------------------------------------------------------ */
  /* SERVIÇOS DO SAGUÃO                                                  */
  /* ------------------------------------------------------------------ */
  // o balcão de informações: oito lados, branco com faixa rosa, o "i" num poste e o monitor
  function infoDesk(cx, cy) {
    const placa = plana(22, 22, (g) => { AP().logo(g, 11, 11, 10, '#ffffff'); });
    const iPlaca = plana(14, 14, (g) => { A.disc(g, 7, 7, 7, '#2a5a9a'); R(g, 6, 3, 2, 2, '#ffffff'); R(g, 6, 6, 2, 5, '#ffffff'); R(g, 5, 6, 1, 1, '#ffffff'); R(g, 5, 10, 4, 1, '#ffffff'); });
    void placa;
    return iso(cx - 18, cy - 14, cx + 18, cy + 14, 64, 3, (o, g) => {
      const anel = (r, z, cor) => { const p = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8, z]); } return p; };
      const base = anel(16, 0), topo = anel(16, 16);
      for (let i = 0; i < 8; i++) {
        const a = base[i], b = base[(i + 1) % 8], mx = (a[0] + b[0]) / 2 - cx, my = (a[1] + b[1]) / 2 - cy;
        if (mx + my < -2) continue;
        const k = 0.78 + 0.22 * Math.max(-1, Math.min(1, (mx * 0.55 + my * 0.8) / 14));
        K.poly(g, [a, b, [b[0], b[1], 16], [a[0], a[1], 16]], AP().luz('#f2efe9', k));
        K.poly(g, [[a[0], a[1], 11], [b[0], b[1], 11], [b[0], b[1], 9], [a[0], a[1], 9]], ROSA);
      }
      K.poly(g, topo, '#cfc6b6');
      K.poly(g, anel(11, 16.05), '#b9b0a0');
      K.box(g, cx - 5, cy - 5, cx + 3, cy - 3, 16, 24, C.escuro);
      K.box(g, cx + 6, cy - 1, cx + 8, cy + 1, 16, 50, C.aco);
      o.parede(iPlaca, [cx + 0, cy + 1.05, 62], [1, 0, 0]);
      const tx = plana(46, 8, (g2) => { R(g2, 0, 0, 46, 8, '#2a5a9a'); txt(g2, 'INFORMAÇÕES', 2, 2, 1, '#ffffff'); });
      o.parede(tx, [cx - 16, cy + 12.9, 15], [1, 0, 0]);
    });
  }
  // o totem de autoatendimento (tela de pé)
  function totem(cx, cy) {
    const t = tela(14, 22, (g) => {
      R(g, 0, 0, 14, 4, ROSA);
      for (let i = 0; i < 4; i++) { R(g, 2, 6 + i * 4, i === 0 ? 9 : 7, 1, i === 0 ? '#ffd27a' : '#58627a'); R(g, 11, 6 + i * 4, 1, 1, i === 0 ? '#7ee0a1' : '#58627a'); }
    });
    return iso(cx - 6, cy - 4, cx + 6, cy + 4, 40, 3, (o, g) => {
      K.box(g, cx - 5, cy - 3, cx + 5, cy + 3, 0, 2, C.escuro);
      K.box(g, cx - 7, cy - 1, cx + 7, cy + 1, 2, 34, { s: '#e9ecef', e: '#b9c0c9', t: '#ffffff' });
      o.parede(t, [cx - 7, cy + 1.05, 32], [1, 0, 0]);
    });
  }
  // o mapa "Você está aqui": a planta do terminal (zonas coloridas) e o ponto vermelho
  function mapaAqui(cx, cy, zonas, aqui, W, H) {
    const mw = 52, mh = 26, kx = mw / W, ky = mh / H;
    const img = plana(56, 38, (g) => {
      R(g, 0, 0, 56, 38, '#1b2230'); R(g, 0, 0, 56, 7, '#2a5a9a');
      txt(g, 'VOCÊ ESTÁ AQUI', 2, 1, 1, '#ffffff');
      R(g, 2, 9, mw, mh, '#e8e2d6');
      for (const z of zonas) R(g, 2 + Math.round(z.x0 * kx), 9 + Math.round(z.y0 * ky), Math.max(1, Math.round((z.x1 - z.x0) * kx)), Math.max(1, Math.round((z.y1 - z.y0) * ky)), z.cor);
      R(g, 2 + Math.round(aqui[0] * kx) - 1, 9 + Math.round(aqui[1] * ky) - 1, 3, 3, '#e82030');
      R(g, 2 + Math.round(aqui[0] * kx), 9 + Math.round(aqui[1] * ky), 1, 1, '#ffffff');
    });
    return iso(cx - 31, cy - 4, cx + 31, cy + 4, 52, 3, (o, g) => {
      K.box(g, cx - 28, cy - 2, cx - 26, cy + 2, 0, 48, C.aco);
      K.box(g, cx + 26, cy - 2, cx + 28, cy + 2, 0, 48, C.aco);
      K.box(g, cx - 30, cy - 1, cx + 30, cy + 1, 8, 50, C.escuro);
      o.parede(img, [cx - 28, cy + 1.05, 48], [1, 0, 0]);
    });
  }
  // carrinhos de bagagem encaixados um no outro (n), ao longo de x
  function carrinhos(x0, y0, n) {
    return iso(x0 - 2, y0 - 2, x0 + 14 + n * 5, y0 + 12, 22, 3, (o, g) => {
      for (let i = n - 1; i >= 0; i--) {
        const x = x0 + i * 5;
        for (const wx of [x + 1, x + 11]) for (const wy of [y0, y0 + 9]) K.box(g, wx, wy, wx + 2, wy + 1, 0, 2, C.preto);
        K.box(g, x, y0 + 1, x + 14, y0 + 9, 3, 4, { s: '#9aa3b0', e: '#7d8590', t: '#c8ccd2' });           // a base
        K.box(g, x + 12, y0, x + 13, y0 + 10, 4, 18, C.aco);                                                // a grade
        K.line(g, [x + 13, y0, 18], [x + 13, y0 + 10, 18], '#e9ecef');
        K.box(g, x + 12, y0 - 1, x + 14, y0 + 11, 18, 19, { s: '#e86a5a', e: '#c8504a', t: '#ff8a7a' });   // a alça vermelha
      }
    });
  }
  // a esteira de restituição de bagagem: anel de aço com a lona de borracha (as malas andam por cima)
  function esteiraBase(x0, y0, x1, y1) {
    return iso(x0 - 2, y0 - 2, x1 + 2, y1 + 2, 16, 3, (o, g) => {
      K.box(g, x0, y0, x1, y1, 0, 6, C.aco);
      K.box(g, x0 + 2, y0 + 2, x1 - 2, y1 - 2, 6, 7, { s: '#2a2e35', e: '#1d2026', t: '#25292f' });
      K.box(g, x0 + 10, y0 + 10, x1 - 10, y1 - 10, 7, 11, { s: '#d8dde3', e: '#aeb5bf', t: '#eef1f4' });   // a ilha do meio
      K.box(g, x0 + 12, y0 + 12, x1 - 12, y1 - 12, 11, 12, { s: '#b9c0c9', e: '#8a929c', t: '#9aa3b0' });
    });
  }
  // o painel CHEGADAS (lista pintada), pendurado no teto
  function chegadas(cx, cy) { // (o painel CHEGADAS, pendurado)
    const t = tela(64, 34, (g) => {
      R(g, 0, 0, 64, 8, '#15203a'); txt(g, 'CHEGADAS', 3, 2, 1, '#ffc285');
      const l = [['BELÉM', 'POUSOU', '#7ee0a1'], ['MARABÁ', 'POUSOU', '#7ee0a1'], ['BRASÍLIA', '17:35', '#ffd27a'], ['PALMAS', '18:05', '#ffd27a']];
      l.forEach(([c, s, cor], i) => { txt(g, c, 2, 10 + i * 6, 1, '#e8e2d6'); txt(g, s, 62 - txtW(s, 1), 10 + i * 6, 1, cor); });
    });
    // pendurado no teto (cabos), como o de partidas
    return iso(cx - 34, cy - 3, cx + 34, cy + 3, 110, 3, (o, g) => {
      K.box(g, cx - 34, cy - 1, cx + 34, cy + 1, 56, 92, C.escuro);
      o.parede(t, [cx - 32, cy + 1.05, 90], [1, 0, 0]);
      for (const px of [cx - 28, cx + 28]) K.line(g, [px, cy, 92], [px, cy, 110], '#7d8590');
    });
  }
  // balcão de serviço com a placa em dois postes: tipo = locadora | achados | medico | taxi
  const SERVICO = {
    locadora: { nome: 'LOCADORA', cor: '#2a5a9a', icone: (g, x, y) => { R(g, x, y + 2, 9, 3, '#ffffff'); R(g, x + 2, y, 5, 2, '#ffffff'); R(g, x + 1, y + 5, 2, 1, '#0d1320'); R(g, x + 6, y + 5, 2, 1, '#0d1320'); } },
    achados: { nome: 'ACHADOS E PERDIDOS', cor: '#c8701e', icone: (g, x, y) => { R(g, x + 1, y, 5, 1, '#ffffff'); R(g, x + 5, y + 1, 1, 2, '#ffffff'); R(g, x + 3, y + 3, 2, 1, '#ffffff'); R(g, x + 3, y + 5, 2, 1, '#ffffff'); } },
    medico: { nome: 'POSTO MÉDICO', cor: '#f4f1ea', texto: '#c8262e', icone: (g, x, y) => { R(g, x + 2, y, 3, 7, '#e82030'); R(g, x, y + 2, 7, 3, '#e82030'); } },
    taxi: { nome: 'TÁXI', cor: '#f7c843', texto: '#1b2230', icone: (g, x, y) => { R(g, x, y + 2, 9, 3, '#1b2230'); R(g, x + 2, y, 5, 2, '#1b2230'); R(g, x + 3, y - 1, 3, 1, '#1b2230'); } },
  };
  function balcaoServico(x0, y0, x1, y1, tipo) {
    const s = SERVICO[tipo], w = x1 - x0 + 6, tc = s.texto || '#ffffff';
    const pl = plana(w, 11, (g) => {
      R(g, 0, 0, w, 11, s.cor); R(g, 0, 10, w, 1, shade(s.cor === '#f4f1ea' ? '#c8c2b4' : s.cor, -0.3));
      s.icone(g, 2, 2);
      const nm = s.nome, k = txtW(nm, 1) > w - 15 ? 1 : 1;
      txt(g, nm, 13, 3, k, tc);
    });
    return iso(x0 - 4, y0 - 4, x1 + 4, y1 + 2, 56, 3, (o, g) => {
      K.box(g, x0, y0, x1, y1, 0, 15, C.branco);
      K.poly(g, [[x0, y1, 12], [x1, y1, 12], [x1, y1, 9], [x0, y1, 9]], s.cor === '#f4f1ea' ? '#e82030' : s.cor);
      K.box(g, x0, y0 - 1, x1, y0 + 3, 15, 17, { s: '#cfc6b6', e: '#b9b0a0', t: '#e0d8c8' });
      K.box(g, x0 + 4, y0 + 1, x0 + 14, y0 + 3, 17, 24, C.escuro);
      for (const px of [x0 - 2, x1 + 1]) K.box(g, px, y0 - 1, px + 1, y0, 0, 50, C.aco);
      K.box(g, x0 - 3, y0 - 1, x1 + 3, y0, 40, 51, { s: s.cor, e: shade(s.cor === '#f4f1ea' ? '#c8c2b4' : s.cor, -0.2), t: s.cor });
      o.parede(pl, [x0 - 3, y0 + 0.05, 51], [1, 0, 0]);
    });
  }

  /* ------------------------------------------------------------------ */
  /* SEGURANÇA: raio-X (esteira com roletes, túnel, bandejas, monitor)   */
  /* e o portal detector de metais (a luz verde/vermelha é desenhada à parte) */
  /* ------------------------------------------------------------------ */
  function raioX(x0, x1, y0, y1, tx0, tx1) {
    return iso(x0 - 4, y0 - 14, x1 + 4, y1 + 4, 36, 3, (o, g) => {
      // a esteira de roletes, de um lado a outro
      K.box(g, x0, y0, x1, y1, 0, 9, C.aco);
      K.box(g, x0, y0 + 1, x1, y1 - 1, 9, 10, { s: '#5d6573', e: '#454b55', t: '#6b717b' });
      for (let x = x0 + 2; x < x1; x += 3) K.line(g, [x, y0 + 1, 10.05], [x, y1 - 1, 10.05], '#3a3f47');
      K.box(g, x0, y0 - 1, x1, y0, 9, 12, C.aco); // a guia de trás
      // o túnel do raio-X (cinza-azulado, com a cortina de borracha e a faixa de aviso)
      K.box(g, tx0, y0 - 3, tx1, y1 + 3, 0, 30, { s: '#8a9ab0', e: '#6b7a90', t: '#aab8cc' });
      K.poly(g, [[tx0 + 3, y1 + 3.05, 24], [tx1 - 3, y1 + 3.05, 24], [tx1 - 3, y1 + 3.05, 21], [tx0 + 3, y1 + 3.05, 21]], '#f7c843');
      for (let x = tx0 + 4; x < tx1 - 4; x += 4) K.poly(g, [[x, y1 + 3.06, 24], [x + 2, y1 + 3.06, 24], [x + 2, y1 + 3.06, 21], [x, y1 + 3.06, 21]], '#1b2230');
      // a boca do túnel (a cortina)
      for (const bx of [tx0, tx1]) for (let y = y0; y < y1; y += 2) K.line(g, [bx, y + 0.5, 10], [bx, y + 0.5, 20], '#2a2e35');
      // o monitor do agente (do lado de dentro) e a pilha de bandejas (do lado de fora)
      K.box(g, tx0 - 14, y0 - 12, tx0 - 4, y0 - 6, 0, 14, C.escuro);
      K.box(g, tx0 - 13, y0 - 11, tx0 - 5, y0 - 9, 14, 22, { s: '#1b2230', e: '#15181f', t: '#2a2e35' });
      for (let k = 0; k < 4; k++) K.box(g, x1 - 13, y1 + 4, x1 - 1, y1 + 12, k * 2, k * 2 + 1.6, { s: '#5d6573', e: '#454b55', t: '#7d8590' });
    });
  }
  // o portal detector de metais (o arco); x fixo (atravessa-se ao longo de x)
  function portal(cx, cy) {
    return iso(cx - 4, cy - 9, cx + 4, cy + 9, 44, 3, (o, g) => {
      for (const y of [cy - 9, cy + 7]) K.box(g, cx - 3, y, cx + 3, y + 2, 0, 38, { s: '#e9ecef', e: '#b9c0c9', t: '#ffffff' });
      K.box(g, cx - 3, cy - 9, cx + 3, cy + 9, 36, 41, { s: '#e9ecef', e: '#b9c0c9', t: '#ffffff' });
      K.poly(g, [[cx + 3.05, cy + 9, 39], [cx + 3.05, cy - 9, 39], [cx + 3.05, cy - 9, 38], [cx + 3.05, cy + 9, 38]], ROSA);
    });
  }
  // a bandeja cinza (com uma mochila dentro) que passa na esteira
  function bandeja() {
    return iso(-6, -4, 6, 4, 12, 2, (o, g) => {
      K.box(g, -6, -4, 6, 4, 0, 2, { s: '#7d8590', e: '#5d6573', t: '#9aa3b0' });
      K.box(g, -4, -2.5, 3, 2.5, 2, 7, { s: '#2f4f7e', e: '#25406a', t: '#3c6096' });
      K.box(g, -1, -2.5, 2, 2.5, 7, 8, { s: '#ff7a17', e: '#c85a10', t: '#ff9a4a' });
    });
  }
  // a divisória de vidro da segurança (ao longo de y, em x fixo), com os vãos (lista de [y0, y1])
  function divisoria(x, y0, y1, vaos, alt) {
    return iso(x - 2, y0, x + 2, y1, alt + 2, 2, (o, g) => {
      const dentro = (y) => vaos.some(([a, b]) => y >= a && y < b);
      for (let y = y0; y < y1; y += 16) {
        if (dentro(y + 8)) continue;
        K.poly(g, [[x + 2, y + 16, 2], [x + 2, y, 2], [x + 2, y, alt - 2], [x + 2, y + 16, alt - 2]], 'rgba(170,200,232,0.20)', false);
        K.line(g, [x + 2, y + 12, alt - 5], [x + 2, y + 8, alt - 14], 'rgba(255,255,255,0.35)');
        K.box(g, x - 1, y - 1, x + 1, y + 1, 0, alt, C.aco);
        if (!dentro(y + 24)) K.box(g, x - 1, y + 15, x + 1, y + 17, 0, alt, C.aco);
        K.box(g, x - 1, y, x + 1, y + 16, alt - 2, alt, { s: '#e9ecef', e: '#b9c0c9', t: '#ffffff' });
        K.box(g, x - 1, y, x + 1, y + 16, 0, 2, { s: '#4a505b', e: '#353a43', t: '#6b717b' });
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* LOJAS (encostadas na parede de trás)                                */
  /* ------------------------------------------------------------------ */
  // a estante na parede: prateleiras com produtos (cores por tipo)
  const PRODUTOS = {
    livraria: ['#e86a5a', '#4a7ac8', '#f2c14e', '#2f6a4a', '#c4b5fd', '#ff7a17', '#f4f1ea', '#8a5a30'],
    lembrancas: [ROSA, '#c8703a', '#2f8a44', '#ffd27a', '#f4f1ea', '#8a3e22', ROSA_CLARO],
    farmacia: ['#f4f1ea', '#7ee0a1', '#a0c3ec', '#ffffff', '#e86a5a', '#2f9e8f'],
  };
  function estante(x0, x1, y0, tipo, seed) {
    const cores = PRODUTOS[tipo], fundo = tipo === 'farmacia' ? '#eef4f0' : tipo === 'livraria' ? '#7a5030' : '#efe6d8';
    return iso(x0, y0, x1, y0 + 10, 50, 3, (o, g) => {
      K.box(g, x0, y0, x1, y0 + 8, 0, 46, { s: fundo, e: shade(fundo, -0.2), t: shade(fundo, 0.1) });
      for (let z = 6; z < 46; z += 10) {
        K.box(g, x0, y0 + 2, x1, y0 + 9, z - 1, z, { s: '#ffffff', e: '#c8c2b4', t: '#f7f5f0' });
        // os produtos na prateleira: livros (finos e altos), caixinhas, lembranças
        let x = x0 + 1;
        let i = 0;
        while (x < x1 - 2) {
          const h = hash(seed * 13 + z * 7 + i * 3), w = tipo === 'livraria' ? 1 + Math.floor(h * 2) : 2 + Math.floor(h * 3), alt = tipo === 'livraria' ? 5 + Math.floor(h * 3) : 3 + Math.floor(h * 4);
          const c = cores[Math.floor(hash(seed + i * 11 + z) * cores.length)];
          K.box(g, x, y0 + 4, Math.min(x + w, x1 - 1), y0 + 8, z, z + alt, cx3(c, 0.22));
          x += w + (tipo === 'livraria' ? 0 : 1); i++;
        }
      }
    });
  }
  // o balcão do caixa da loja (com a registradora)
  function balcaoLoja(x0, x1, y0, cor) {
    const y1 = y0 + 10;
    return iso(x0 - 2, y0 - 2, x1 + 2, y1 + 2, 30, 3, (o, g) => {
      K.box(g, x0, y0, x1, y1, 0, 15, C.madeira);
      K.poly(g, [[x0, y1, 12], [x1, y1, 12], [x1, y1, 10], [x0, y1, 10]], cor);
      K.box(g, x0, y0, x1, y1, 15, 16, { s: '#e9e2d4', e: '#c8c0b0', t: '#f2ece0' });
      K.box(g, x1 - 12, y0 + 2, x1 - 4, y0 + 7, 16, 19, C.escuro);
      K.box(g, x1 - 11, y0 + 2, x1 - 5, y0 + 3, 19, 24, { s: '#1b2230', e: '#15181f', t: '#2a2e35' });
    });
  }
  // a gôndola de revistas (livraria): bancada inclinada com capas
  function revistas(x0, y0) {
    const capas = ['#e86a5a', '#4a7ac8', '#f2c14e', ROSA, '#2f6a4a', '#c4b5fd'];
    return iso(x0 - 2, y0 - 2, x0 + 22, y0 + 14, 26, 3, (o, g) => {
      K.box(g, x0, y0, x0 + 20, y0 + 12, 0, 10, C.madeiraEsc);
      for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) {
        const x = x0 + 1 + i * 5, y = y0 + 1 + r * 4, c = capas[(r * 4 + i) % capas.length];
        K.box(g, x, y, x + 4, y + 3, 10 + r * 3, 11 + r * 3, { s: c, e: shade(c, -0.2), t: shade(c, 0.25) });
      }
    });
  }
  // a mesa de lembranças: miniaturas da serra de Carajás, canecas e camisetas rosa
  function mesaLembrancas(x0, y0) {
    return iso(x0 - 2, y0 - 2, x0 + 22, y0 + 14, 30, 3, (o, g) => {
      K.box(g, x0, y0, x0 + 20, y0 + 12, 0, 11, C.madeira);
      K.box(g, x0, y0, x0 + 20, y0 + 12, 11, 12, { s: '#efe6d8', e: '#c8c0b0', t: '#f7f0e4' });
      const X = IX(x0 + 6, y0 + 6), Y = IY(x0 + 6, y0 + 6, 12);
      for (let j = 0; j < 8; j++) { R(g, X - j, Y - 8 + j, 1 + 2 * j, 1, j < 2 ? '#f0c890' : j < 5 ? '#c8703a' : '#8a3e22'); }
      K.box(g, x0 + 12, y0 + 2, x0 + 15, y0 + 5, 12, 16, { s: '#ffffff', e: '#d8d8d8', t: '#f0f0f0' });
      K.box(g, x0 + 16, y0 + 2, x0 + 19, y0 + 5, 12, 16, { s: ROSA, e: ROSA_ESC, t: ROSA_CLARO });
      K.box(g, x0 + 11, y0 + 7, x0 + 19, y0 + 11, 12, 13.5, { s: ROSA, e: ROSA_ESC, t: ROSA_CLARO });
    });
  }

  /* ------------------------------------------------------------------ */
  /* CAFETERIA: balcão de trás (máquina de espresso, moedor, xícaras),   */
  /* balcão da frente com a vitrine (pão de queijo e bolos) e o caixa     */
  /* ------------------------------------------------------------------ */
  function cafeFundo(x0, x1, y0) {
    return iso(x0, y0, x1, y0 + 12, 44, 3, (o, g) => {
      K.box(g, x0, y0, x1, y0 + 10, 0, 16, C.madeiraEsc);
      K.box(g, x0, y0, x1, y0 + 11, 16, 17, { s: '#3a3f47', e: '#2a2e35', t: '#4a505b' });
      // a máquina de espresso (cromada, duas bocas, luzes vermelhas)
      const mx = x0 + 34;
      K.box(g, mx, y0 + 1, mx + 30, y0 + 9, 17, 36, { s: '#d8dde3', e: '#9aa3b0', t: '#eef1f4' });
      K.box(g, mx, y0 + 1, mx + 30, y0 + 9, 36, 37, { s: '#8a929c', e: '#6b717b', t: '#a9afb8' });
      for (let i = 0; i < 4; i++) K.box(g, mx + 3 + i * 7, y0 + 2, mx + 7 + i * 7, y0 + 7, 37, 39, { s: '#f4f1ea', e: '#d6d0c5', t: '#ffffff' }); // xícaras em cima
      for (const bx of [mx + 6, mx + 20]) {
        K.box(g, bx, y0 + 8, bx + 4, y0 + 11, 24, 27, C.preto);                 // o porta-filtro
        K.box(g, bx + 1, y0 + 9, bx + 3, y0 + 11, 17, 20, { s: '#ffffff', e: '#d8d8d8', t: '#6a4428' }); // a xícara embaixo
      }
      K.poly(g, [[mx + 2, y0 + 9.05, 33], [mx + 28, y0 + 9.05, 33], [mx + 28, y0 + 9.05, 31], [mx + 2, y0 + 9.05, 31]], '#c8262e');
      // o moedor e os potes de grão
      K.box(g, x0 + 10, y0 + 2, x0 + 18, y0 + 8, 17, 28, C.preto);
      K.box(g, x0 + 11, y0 + 3, x0 + 17, y0 + 7, 28, 34, { s: 'rgba(120,70,40,0.85)', e: 'rgba(90,50,30,0.85)', t: '#5a3a20' });
      for (let i = 0; i < 3; i++) K.box(g, x0 + 72 + i * 9, y0 + 2, x0 + 78 + i * 9, y0 + 8, 17, 26, { s: 'rgba(220,230,240,0.7)', e: 'rgba(180,190,205,0.7)', t: '#6a4428' });
      // a pia e o liquidificador
      K.box(g, x1 - 28, y0 + 2, x1 - 18, y0 + 8, 16.5, 17.2, { s: '#9aa3b0', e: '#7d8590', t: '#7d8590' });
      K.box(g, x1 - 12, y0 + 2, x1 - 6, y0 + 8, 17, 30, { s: 'rgba(230,240,250,0.75)', e: 'rgba(190,205,220,0.75)', t: '#ffffff' });
    });
  }
  function cafeFrente(x0, x1, y0) {
    const y1 = y0 + 12, vx1 = x0 + 52;
    return iso(x0 - 2, y0 - 2, x1 + 2, y1 + 2, 40, 3, (o, g) => {
      K.box(g, x0, y0, x1, y1, 0, 16, C.madeira);
      for (let x = x0 + 6; x < x1; x += 8) K.line(g, [x, y1 + 0.05, 2], [x, y1 + 0.05, 14], '#84562c');
      K.box(g, x0, y0, x1, y1, 16, 17, { s: '#3a3f47', e: '#2a2e35', t: '#4a505b' });
      // a vitrine: vidro com prateleiras, pão de queijo (bolinhas douradas) e fatias de bolo
      K.box(g, x0 + 2, y0 + 1, vx1, y1 - 1, 17, 18, { s: '#d8dde3', e: '#9aa3b0', t: '#eef1f4' });
      for (let i = 0; i < 8; i++) {
        const px = x0 + 5 + (i % 4) * 5 + (i > 3 ? 2 : 0), py = y0 + 3 + (i > 3 ? 4 : 0);
        K.box(g, px, py, px + 3, py + 3, 18, 20, { s: '#e8b048', e: '#c88a2c', t: '#ffd27a' });
      }
      for (let i = 0; i < 3; i++) {
        const px = x0 + 28 + i * 8, cor = ['#6a3a20', '#f4f1ea', ROSA_CLARO][i];
        K.box(g, px, y0 + 3, px + 6, y0 + 8, 18, 22, { s: '#f2e6c8', e: '#d8c8a0', t: cor });
        K.line(g, [px, y0 + 8.05, 20], [px + 6, y0 + 8.05, 20], cor);
      }
      K.box(g, x0 + 2, y0 + 1, vx1, y0 + 2, 17, 30, C.vidro);
      K.box(g, x0 + 2, y1 - 2, vx1, y1 - 1, 17, 30, C.vidro);
      K.box(g, vx1 - 1, y0 + 1, vx1, y1 - 1, 17, 30, C.vidro);
      K.box(g, x0 + 2, y0 + 1, vx1, y1 - 1, 30, 31, { s: 'rgba(220,236,250,0.4)', e: 'rgba(180,200,220,0.4)', t: 'rgba(230,242,252,0.35)' });
      // o caixa e o pote de gorjeta... sem dinheiro: um vaso de flor
      K.box(g, x1 - 22, y0 + 2, x1 - 12, y0 + 8, 17, 21, C.escuro);
      K.box(g, x1 - 21, y0 + 2, x1 - 13, y0 + 3, 21, 27, { s: '#1b2230', e: '#15181f', t: '#2a2e35' });
      K.box(g, x1 - 8, y0 + 3, x1 - 5, y0 + 6, 17, 21, { s: '#f4f1ea', e: '#d6d0c5', t: '#2f6a4a' });
      const X = IX(x1 - 6.5, y0 + 4.5), Y = IY(x1 - 6.5, y0 + 4.5, 21);
      R(g, X - 1, Y - 3, 3, 2, '#e86a5a'); R(g, X, Y - 4, 1, 1, '#ffd27a'); R(g, X, Y - 1, 1, 2, '#2f8a44');
    });
  }
  // a mesinha redonda do café (uma xícara pode ser desenhada por cima)
  function mesaCafe(cx, cy) {
    return iso(cx - 7, cy - 7, cx + 7, cy + 7, 18, 3, (o, g) => {
      K.box(g, cx - 3, cy - 3, cx + 3, cy + 3, 0, 1, C.escuro);
      K.box(g, cx - 1, cy - 1, cx + 1, cy + 1, 1, 12, C.escuro);
      const n = 14, pts = [];
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; pts.push([cx + Math.cos(a) * 6.5, cy + Math.sin(a) * 6.5, 12]); }
      K.poly(g, pts.map((p) => [p[0], p[1], 11]), '#84562c');
      K.poly(g, pts, '#c48c54');
      K.poly(g, pts.map((p) => [cx + (p[0] - cx) * 0.5, cy + (p[1] - cy) * 0.5, 12.05]), '#d8a06a');
    });
  }
  // a cadeirinha do café: face = para onde quem senta olha (L: +x, O: -x)
  function cadeiraCafe(cx, cy, face) {
    const d = face === 'L' ? 1 : -1;
    return iso(cx - 6, cy - 6, cx + 6, cy + 6, 22, 3, (o, g) => {
      for (const [x, y] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) K.box(g, cx + x - 0.5, cy + y - 0.5, cx + x + 0.5, cy + y + 0.5, 0, 8, C.escuro);
      K.box(g, cx - 5, cy - 5, cx + 5, cy + 5, 8, 10, { s: '#2f6a4a', e: '#24523a', t: '#3c8a5c' });
      if (d > 0) K.box(g, cx - 5, cy - 5, cx - 3, cy + 5, 10, 20, { s: '#2f6a4a', e: '#24523a', t: '#3c8a5c' });
      else K.box(g, cx + 3, cy - 5, cx + 5, cy + 5, 10, 20, { s: '#2f6a4a', e: '#24523a', t: '#3c8a5c' });
    });
  }

  /* ------------------------------------------------------------------ */
  /* SUCOS E AÇAÍ: balcão com as frutas e os refresqueiros               */
  /* ------------------------------------------------------------------ */
  function sucosFundo(x0, x1, y0) {
    return iso(x0, y0, x1, y0 + 10, 44, 3, (o, g) => {
      K.box(g, x0, y0, x1, y0 + 9, 0, 16, { s: '#2f9e8f', e: '#237a6e', t: '#3cb8a6' });
      K.box(g, x0, y0, x1, y0 + 10, 16, 17, { s: '#f4f1ea', e: '#d6d0c5', t: '#ffffff' });
      // a geladeira de garrafinhas
      K.box(g, x1 - 22, y0 + 1, x1 - 2, y0 + 9, 17, 42, { s: 'rgba(190,220,240,0.75)', e: '#9aa3b0', t: '#e9ecef' });
      for (let z = 21; z < 40; z += 6) for (let i = 0; i < 6; i++) K.box(g, x1 - 21 + i * 3, y0 + 6, x1 - 19 + i * 3, y0 + 8, z, z + 4, cx3(['#ff7a17', '#7ee0a1', '#8a2a8a', '#f2c14e'][(i + z) % 4], 0.2));
      // o liquidificador e a pilha de copos
      K.box(g, x0 + 6, y0 + 2, x0 + 12, y0 + 8, 17, 30, { s: 'rgba(230,240,250,0.75)', e: 'rgba(190,205,220,0.75)', t: '#ffffff' });
      K.box(g, x0 + 7, y0 + 3, x0 + 11, y0 + 7, 17, 24, { s: '#8a2a8a', e: '#6a1a6a', t: '#a84aa8' });
      K.box(g, x0 + 16, y0 + 3, x0 + 20, y0 + 7, 17, 29, { s: '#f4f1ea', e: '#d6d0c5', t: '#ffffff' });
    });
  }
  function sucosFrente(x0, x1, y0) {
    const y1 = y0 + 12;
    return iso(x0 - 2, y0 - 2, x1 + 2, y1 + 2, 40, 3, (o, g) => {
      K.box(g, x0, y0, x1, y1, 0, 16, { s: '#f4f1ea', e: '#d6d0c5', t: '#ffffff' });
      K.poly(g, [[x0, y1, 12], [x1, y1, 12], [x1, y1, 8], [x0, y1, 8]], '#2f9e8f');
      for (let x = x0 + 4; x < x1 - 2; x += 10) { // frutas pintadas na frente
        const X = IX(x, y1), Y = IY(x, y1, 6);
        R(g, X, Y - 2, 3, 3, ['#ff7a17', '#f2c14e', '#e86a5a', '#8a2a8a'][((x - x0) / 10) % 4]); R(g, X + 1, Y - 3, 1, 1, '#2f8a44');
      }
      K.box(g, x0, y0, x1, y1, 16, 17, { s: '#3cb8a6', e: '#2f9e8f', t: '#5ad0be' });
      // os três refresqueiros (laranja, maracujá, açaí)
      [['#ff8a2a', '#ffb060'], ['#f2c14e', '#ffe08a'], ['#6a1a6a', '#8a3a8a']].forEach(([c, c2], i) => {
        const bx = x0 + 6 + i * 13;
        K.box(g, bx, y0 + 2, bx + 9, y0 + 9, 17, 20, C.aco);
        K.box(g, bx + 1, y0 + 3, bx + 8, y0 + 8, 20, 32, { s: c, e: shade(c, -0.2), t: c2 });
        K.box(g, bx + 1, y0 + 3, bx + 8, y0 + 8, 32, 34, C.aco);
        K.box(g, bx + 3, y0 + 8, bx + 5, y0 + 10, 21, 23, C.escuro);
      });
      // a bacia de frutas (abacaxi, laranjas, banana)
      const fx = x1 - 16, fy = y0 + 6;
      K.box(g, fx - 6, fy - 4, fx + 6, fy + 4, 17, 19, C.madeira);
      const X = IX(fx, fy), Y = IY(fx, fy, 19);
      R(g, X - 5, Y - 3, 4, 3, '#ff7a17'); R(g, X - 1, Y - 4, 4, 4, '#ff8a2a'); R(g, X + 3, Y - 3, 3, 3, '#f2c14e');
      R(g, X + 1, Y - 10, 3, 6, '#d8a030'); R(g, X + 1, Y - 13, 1, 3, '#2f8a44'); R(g, X + 3, Y - 12, 1, 2, '#3c9a54');
    });
  }

  /* ------------------------------------------------------------------ */
  /* CONFORTO                                                            */
  /* ------------------------------------------------------------------ */
  // bebedouro de aço na parede da esquerda (frente para +x), com o bico mais baixo (acessível)
  function bebedouro(x0, y0) {
    return iso(x0, y0, x0 + 8, y0 + 14, 30, 3, (o, g) => {
      K.box(g, x0, y0 + 1, x0 + 7, y0 + 13, 14, 24, C.cromo);
      K.box(g, x0, y0 + 2, x0 + 6, y0 + 6, 9, 15, C.cromo);
      K.box(g, x0 + 4, y0 + 8, x0 + 7, y0 + 11, 24, 25, { s: '#5aa0e8', e: '#4a80c8', t: '#a8d8ff' });
      K.box(g, x0 + 3, y0 + 3, x0 + 6, y0 + 5, 15, 16, { s: '#5aa0e8', e: '#4a80c8', t: '#a8d8ff' });
    });
  }
  // dois caixas eletrônicos encostados na parede da esquerda (frente para +x)
  function caixas(x0, y0) {
    const frente = plana(14, 30, (g) => {
      R(g, 0, 0, 14, 30, '#2a5a9a'); R(g, 0, 0, 14, 6, '#1f4478');
      txt(g, 'ATM', 2, 1, 1, '#ffffff');
      R(g, 2, 8, 10, 8, '#0d1320'); R(g, 3, 9, 6, 1, '#7ee0a1'); R(g, 3, 11, 4, 1, '#58627a');
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) R(g, 3 + i * 3, 18 + j * 3, 2, 2, '#c8ccd2');
      R(g, 2, 27, 10, 1, '#0d1016');
    });
    return iso(x0, y0, x0 + 12, y0 + 32, 36, 3, (o, g) => {
      for (const y of [y0, y0 + 16]) {
        K.box(g, x0, y + 1, x0 + 11, y + 15, 0, 30, { s: '#1f4478', e: '#2a5a9a', t: '#3a6aaa' });
        o.parede(frente, [x0 + 11.05, y + 15, 30], [0, -1, 0]);
      }
    });
  }
  // extintor vermelho na parede (frente para +y), com a placa
  function extintor(x, y) {
    return iso(x - 3, y, x + 3, y + 5, 34, 2, (o, g) => {
      K.box(g, x - 2, y + 1, x + 2, y + 4, 4, 16, { s: '#d8262e', e: '#a81a22', t: '#ff4a52' });
      K.box(g, x - 1, y + 1, x + 1, y + 3, 16, 19, C.preto);
      K.box(g, x - 3, y, x + 3, y + 1, 22, 30, { s: '#d8262e', e: '#a81a22', t: '#ff4a52' });
      K.line(g, [x - 1, y + 1.05, 27], [x + 1, y + 1.05, 27], '#ffffff'); K.line(g, [x, y + 1.05, 28], [x, y + 1.05, 24], '#ffffff');
    });
  }
  // as lixeiras de reciclagem: papel (azul), plástico (vermelha), metal (amarela), vidro (verde)
  function lixeiras(x0, y0) {
    const cores = ['#2a5a9a', '#c8262e', '#f2c14e', '#2f8a44'];
    return iso(x0, y0, x0 + 30, y0 + 8, 18, 3, (o, g) => {
      cores.forEach((c, i) => {
        const x = x0 + i * 7.5;
        K.box(g, x, y0 + 1, x + 6.5, y0 + 7, 0, 13, cx3(c, 0.25));
        K.box(g, x, y0 + 1, x + 6.5, y0 + 7, 13, 14, { s: shade(c, -0.35), e: shade(c, -0.45), t: '#16181d' });
        K.line(g, [x + 2, y0 + 7.05, 9], [x + 4.5, y0 + 7.05, 9], '#ffffff');
      });
    });
  }
  // a fileira de poltronas com tomadas entre elas (frente para +y); n lugares a partir de (x0, y0)
  const ESTOFADO = { s: '#2f4f7e', e: '#25406a', t: '#3c6096' };
  function poltronas(x0, y0, n) {
    const T = DL.T, x1 = x0 + n * T;
    return iso(x0 - 2, y0, x1 + 2, y0 + T, 24, 3, (o, g) => {
      K.box(g, x0 + 2, y0 + 7, x0 + 4, y0 + 10, 0, 6, { s: '#5d6573', e: '#454b55', t: '#7d8590' });
      K.box(g, x1 - 4, y0 + 7, x1 - 2, y0 + 10, 0, 6, { s: '#5d6573', e: '#454b55', t: '#7d8590' });
      K.box(g, x0 + 1, y0 + 7, x1 - 1, y0 + 10, 5, 7, { s: '#9aa3b0', e: '#7d8590', t: '#c8ccd2' });
      for (let i = 0; i < n; i++) {
        const x = x0 + i * T;
        K.box(g, x + 2, y0 + 4, x + 14, y0 + 6, 8, 21, ESTOFADO);
        K.box(g, x + 2, y0 + 6, x + 14, y0 + 14, 7, 10, ESTOFADO);
        K.box(g, x, y0 + 5, x + 2, y0 + 13, 7, 14, { s: '#b9c0c9', e: '#8a929c', t: '#e9ecef' });
        // a tomada (com a luzinha verde) na frente do braço
        if (i % 2 === 1) { K.poly(g, [[x - 0.5, y0 + 13.05, 12], [x + 2.5, y0 + 13.05, 12], [x + 2.5, y0 + 13.05, 9], [x - 0.5, y0 + 13.05, 9]], '#2a2e35'); K.line(g, [x + 1, y0 + 13.1, 11], [x + 1, y0 + 13.1, 11], '#7ee0a1'); }
      }
      K.box(g, x1 - 2, y0 + 5, x1, y0 + 13, 7, 14, { s: '#b9c0c9', e: '#8a929c', t: '#e9ecef' });
    });
  }

  /* ------------------------------------------------------------------ */
  /* SALA VIP envidraçada e ÁREA INFANTIL                                */
  /* ------------------------------------------------------------------ */
  // a sala VIP: vidro baixo nas duas faces que dão para o saguão (y = y0 e x = x1), sofás, bar, planta
  function vip(x0, y0, x1, y1, porta) {
    const alt = 30;
    return iso(x0, y0 - 2, x1 + 3, y1, 60, 3, (o, g) => {
      // o bar (balcão escuro com as garrafas)
      K.box(g, x0 + 4, y0 + 8, x0 + 10, y0 + 56, 0, 16, C.madeiraEsc);
      K.box(g, x0 + 4, y0 + 8, x0 + 10, y0 + 56, 16, 17, { s: '#d8c8a0', e: '#b8a880', t: '#e8dab0' });
      for (let i = 0; i < 5; i++) K.box(g, x0 + 6, y0 + 14 + i * 8, x0 + 8, y0 + 16 + i * 8, 17, 23, cx3(['#2f8a44', '#c8703a', '#5aa0e8', '#e86a5a', '#ffd27a'][i], 0.3));
      // os sofás (dois, de couro marrom) e a mesinha de centro
      const sofa = (sx, sy) => {
        K.box(g, sx, sy, sx + 30, sy + 12, 0, 9, { s: '#7a4a2c', e: '#5e3820', t: '#8e5a38' });
        K.box(g, sx, sy, sx + 30, sy + 3, 9, 18, { s: '#8e5a38', e: '#6e4228', t: '#a06a44' });
        K.box(g, sx, sy, sx + 3, sy + 12, 9, 14, { s: '#8e5a38', e: '#6e4228', t: '#a06a44' });
        K.box(g, sx + 27, sy, sx + 30, sy + 12, 9, 14, { s: '#8e5a38', e: '#6e4228', t: '#a06a44' });
      };
      sofa(x0 + 24, y0 + 16); sofa(x0 + 60, y0 + 16);
      K.box(g, x0 + 40, y0 + 40, x0 + 72, y0 + 52, 0, 8, { s: '#e9ecef', e: '#b9c0c9', t: '#ffffff' });
      K.box(g, x0 + 52, y0 + 44, x0 + 56, y0 + 48, 8, 11, { s: '#f4f1ea', e: '#d6d0c5', t: '#6a4428' });
      // o vidro (y = y0, x de x0 a x1; x = x1, y de y0 a y1), com a porta (vão em x = x1: porta = [ya, yb])
      for (let x = x0; x < x1; x += 16) {
        K.poly(g, [[x, y0, 2], [x + 16, y0, 2], [x + 16, y0, alt - 2], [x, y0, alt - 2]], 'rgba(176,208,238,0.18)', false);
        K.line(g, [x + 5, y0, alt - 5], [x + 9, y0, alt - 14], 'rgba(255,255,255,0.35)');
        K.box(g, x - 1, y0 - 1, x + 1, y0 + 1, 0, alt, C.aco);
      }
      K.box(g, x0, y0 - 1, x1, y0 + 1, alt - 2, alt, { s: '#e9ecef', e: '#b9c0c9', t: '#ffffff' });
      for (let y = y0; y < y1; y += 16) {
        const vao = porta && y + 8 >= porta[0] && y + 8 < porta[1];
        if (!vao) {
          K.poly(g, [[x1 + 1, y + 16, 2], [x1 + 1, y, 2], [x1 + 1, y, alt - 2], [x1 + 1, y + 16, alt - 2]], 'rgba(160,196,232,0.16)', false);
          K.line(g, [x1 + 1, y + 11, alt - 5], [x1 + 1, y + 7, alt - 14], 'rgba(255,255,255,0.32)');
        }
        K.box(g, x1 - 1, y - 1, x1 + 1, y + 1, 0, alt, C.aco);
      }
      K.box(g, x1 - 1, y0, x1 + 1, y1, alt - 2, alt, { s: '#e9ecef', e: '#b9c0c9', t: '#ffffff' });
      // a placa SALA VIP em cima da porta
      if (porta) {
        const pl = plana(30, 9, (g2) => { R(g2, 0, 0, 30, 9, '#1b2230'); R(g2, 0, 8, 30, 1, '#ffd27a'); txt(g2, 'SALA VIP', 2, 2, 1, '#ffd27a'); });
        K.box(g, x1 - 1, porta[0] - 6, x1 + 1, porta[1] + 6, alt, alt + 10, C.escuro);
        o.parede(pl, [x1 + 1.05, porta[1] + 7, alt + 10], [0, -1, 0]);
      }
    });
  }
  // o escorregador da área infantil (amarelo e azul)
  function escorregador(x0, y0) {
    return iso(x0 - 2, y0 - 2, x0 + 30, y0 + 14, 30, 3, (o, g) => {
      K.box(g, x0, y0, x0 + 10, y0 + 12, 0, 18, { s: '#4a7ac8', e: '#3a5aa0', t: '#6a9ae8' });
      for (let z = 3; z < 18; z += 4) K.line(g, [x0, y0 + 12.05, z], [x0 + 10, y0 + 12.05, z], '#ffffff');
      K.poly(g, [[x0 + 10, y0 + 3, 18], [x0 + 28, y0 + 3, 2], [x0 + 28, y0 + 9, 2], [x0 + 10, y0 + 9, 18]], '#f2c14e');
      K.poly(g, [[x0 + 10, y0 + 9, 18], [x0 + 28, y0 + 9, 2], [x0 + 28, y0 + 9, 0], [x0 + 10, y0 + 9, 16]], '#c9982a');
      K.box(g, x0, y0, x0 + 10, y0 + 2, 18, 24, { s: '#e86a5a', e: '#c8504a', t: '#ff8a7a' });
    });
  }
  // os blocos de espuma coloridos (letras de brinquedo)
  function blocos(x0, y0) {
    const cores = ['#e86a5a', '#f2c14e', '#7ee0a1', '#4a7ac8', ROSA_CLARO, '#c4b5fd'];
    return iso(x0 - 2, y0 - 2, x0 + 20, y0 + 16, 20, 3, (o, g) => {
      [[0, 0, 0], [7, 0, 0], [3, 7, 0], [0, 0, 6], [10, 8, 0], [4, 1, 6]].forEach(([x, y, z], i) => {
        const c = cores[i % cores.length];
        K.box(g, x0 + x, y0 + y, x0 + x + 6, y0 + y + 6, z, z + 6, cx3(c, 0.22));
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* PLACAS SUSPENSAS (padrão de aeroporto: fundo escuro, letra amarela) */
  /* ------------------------------------------------------------------ */
  // linhas: [{ t: 'CHECK-IN', s: '←' | '→' | '↑' | '↓' }]; a placa olha para +y, ao longo de x
  function seta(g, x, y, s, cor) {
    const P = (a, b, w, h) => R(g, x + a, y + b, w, h, cor);
    if (s === '←') { P(1, 2, 6, 1); P(1, 1, 1, 3); P(2, 0, 1, 5); }
    else if (s === '→') { P(0, 2, 6, 1); P(5, 1, 1, 3); P(4, 0, 1, 5); }
    else if (s === '↑') { P(2, 1, 1, 5); P(1, 1, 3, 1); P(0, 2, 5, 1); }
    else if (s === '↓') { P(2, 0, 1, 5); P(1, 4, 3, 1); P(0, 3, 5, 1); }
  }
  function placa(cx, cy, linhas, cor) {
    const corFundo = cor || '#1b2230', corTxt = cor ? '#1b2230' : '#f7c843';
    const w = Math.max(...linhas.map((l) => txtW(l.t, 1) + (l.s ? 10 : 0))) + 8, h = linhas.length * 8 + 4;
    const img = plana(w, h, (g) => {
      R(g, 0, 0, w, h, corFundo); R(g, 0, h - 1, w, 1, shade(corFundo === '#1b2230' ? '#3a4250' : corFundo, -0.3));
      linhas.forEach((l, i) => {
        const y = 3 + i * 8;
        if (l.s === '←' || l.s === '↑') { seta(g, 3, y, l.s, corTxt); txt(g, l.t, 12, y, 1, corTxt); }
        else if (l.s) { txt(g, l.t, 4, y, 1, corTxt); seta(g, w - 9, y, l.s, corTxt); }
        else txt(g, l.t, 4, y, 1, corTxt);
        if (i) R(g, 3, y - 2, w - 6, 1, 'rgba(255,255,255,0.12)');
      });
    });
    const z1 = 88, z0 = z1 - h;
    return iso(cx - w / 2 - 2, cy - 2, cx + w / 2 + 2, cy + 2, 104, 3, (o, g) => {
      K.box(g, cx - w / 2, cy - 1, cx + w / 2, cy + 1, z0, z1, { s: corFundo, e: shade(corFundo === '#1b2230' ? '#3a4250' : corFundo, -0.2), t: '#5d6573' });
      o.parede(img, [cx - w / 2, cy + 1.05, z1], [1, 0, 0]);
      for (const px of [cx - w / 2 + 4, cx + w / 2 - 4]) K.line(g, [px, cy, z1], [px, cy, 104], '#7d8590');
    });
  }

  /* ------------------------------------------------------------------ */
  /* PORTÕES: o balcão do portão com a tela (número, destino ou FECHADO) */
  /* ------------------------------------------------------------------ */
  function balcaoPortao(x0, y0, numero, destino, aberto) {
    const x1 = x0 + 32, y1 = y0 + 10;
    // o aberto tem o quadro largo (com o destino); o fechado, um pequeno (só não esbarra no do lado)
    const tw = aberto ? 76 : 44, bx = aberto ? x0 - 22 : x0 - 6;
    const t = tela(tw, 20, (g) => {
      R(g, 0, 0, tw, 1, '#2a2f38');
      txt(g, 'PORTÃO ' + numero, 4, 4, 1, aberto ? '#ffd27a' : '#7d8590');
      if (aberto) { AP().logo(g, 68, 6, 4); txt(g, destino, 4, 13, 1, '#ffffff'); }
      else txt(g, 'FECHADO', 4, 13, 1, '#e86a5a');
    });
    return iso(bx - 2, y0 - 4, Math.max(x1, bx + tw) + 2, y1, 60, 3, (o, g) => {
      K.box(g, x0, y0, x1, y1, 0, 15, aberto ? { s: '#f2efe9', e: '#d6d0c5', t: '#cfc6b6' } : { s: '#d6d0c5', e: '#b8b0a3', t: '#c0b8aa' });
      K.poly(g, [[x0, y1, 10], [x1, y1, 10], [x1, y1, 8], [x0, y1, 8]], aberto ? ROSA : '#7d8590');
      if (aberto) { K.box(g, x0 + 4, y0 + 1, x0 + 14, y0 + 3, 15, 22, C.escuro); K.box(g, x0 + 20, y0 + 4, x0 + 25, y0 + 8, 15, 17, C.escuro); }
      K.box(g, x0 + 14, y0 + 2, x0 + 16, y0 + 4, 15, 38, C.aco);
      K.box(g, bx, y0, bx + tw, y0 + 2, 38, 58, { s: '#2a2f38', e: '#1d2026', t: '#3a3f47' });
      o.parede(t, [bx, y0 + 2.05, 58], [1, 0, 0]);
    });
  }

  DL.AeroLojas = {
    checkin, logosCheckin, fita, linhaPostes, plastificador, infoDesk, totem, mapaAqui, carrinhos, esteiraBase, chegadas, balcaoServico,
    raioX, portal, bandeja, divisoria, estante, balcaoLoja, revistas, mesaLembrancas, cafeFundo, cafeFrente, mesaCafe, cadeiraCafe,
    sucosFundo, sucosFrente, bebedouro, caixas, extintor, lixeiras, poltronas, vip, escorregador, blocos, placa, balcaoPortao,
  };
})();
