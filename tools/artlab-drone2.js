/* ART LAB · Drone de precisão, parte 2 (seções 10 a 16): manchas, bichos, cenário, partículas, HUD e a cena montada. */
(function () {
  const A = DL.Drone.Arte, C = DL.Drone.Campo, Mn = DL.Drone.Manchas, B = DL.Drone.Bichos, Ce = DL.Drone.Cenario, MG = DL.MG;
  const CLARO = '#e8edd6', ESCURO = '#1e2622', FUNDO = '#14161c';
  let t = 0;
  function prepara(id, w, h) { const cv = document.getElementById(id); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; return g; }
  function txt(g, s, x, y, c) { g.fillStyle = c || '#c8c0aa'; g.font = '11px monospace'; g.fillText(s, x, y); }
  const tmp = document.createElement('canvas'), gt = tmp.getContext('2d');
  function ampliado(g, w, h, k, x, y, fn) { tmp.width = w; tmp.height = h; gt.imageSmoothingEnabled = false; gt.clearRect(0, 0, w, h); fn(gt); g.drawImage(tmp, 0, 0, w, h, x, y, w * k, h * k); }

  /* 10 · manchas de longe */
  const CULT = ['soja', 'milho', 'caupi'], TIPOS = [['praga'], ['daninha'], ['seca'], ['nutriente'], ['alarme', 'sombra'], ['alarme', 'terra']];
  const PW = 76, PH = 60;
  const gml = prepara('ml', 20 + TIPOS.length * (PW * 2 * 2 + 14), 20 + 6 * (PH * 2 + 18));
  function s10() {
    gml.fillStyle = FUNDO; gml.fillRect(0, 0, gml.canvas.width, gml.canvas.height);
    CULT.forEach((cult, ci) => [0, 0.6].forEach((sutil, si) => TIPOS.forEach(([tipo, v], ti) => {
      const m = { tipo, x: tipo === 'seca' ? PW - 8 : PW / 2, y: PH / 2, r: tipo === 'alarme' ? 7 : tipo === 'nutriente' ? 16 : 18, sutil, var: v };
      const cv = Mn.campo(cult, 2, PW, PH, [m]), mp = C.mapa(PW, PH, Mn.vigor([m], PW, PH));
      const x = 10 + ti * (PW * 4 + 14), y = 16 + (ci * 2 + si) * (PH * 2 + 18);
      gml.drawImage(cv, 0, 0, PW, PH, x, y, PW * 2, PH * 2);
      gml.drawImage(mp.canvas(4), 0, 0, PW, PH, x + PW * 2 + 2, y, PW * 2, PH * 2);
      if (ci === 0 && si === 0) txt(gml, tipo + (v ? ' (' + v + ')' : ''), x, 12);
      if (ti === 0) txt(gml, cult + (sutil ? ' sutil' : ''), x + 2, y + PH * 2 + 12, '#9fd0ff');
    })));
  }

  /* 11 · manchas de perto */
  const gmf = prepara('mf', 20 + 6 * 240, 20 + 3 * 186 + 120);
  function s11() {
    gmf.fillStyle = FUNDO; gmf.fillRect(0, 0, gmf.canvas.width, gmf.canvas.height);
    CULT.forEach((cult, ci) => TIPOS.forEach(([tipo, v], ti) => {
      const x = 10 + ti * 240, y = 16 + ci * 186;
      ampliado(gmf, 112, 80, 2, x, y, (g) => Mn.foto(g, 0, 0, 112, 80, cult, tipo, { t, var: v }));
      if (ci === 0) txt(gmf, tipo + (v ? ' (' + v + ')' : ''), x, 12);
    }));
    const y = 16 + 3 * 186;
    txt(gmf, 'careta da planta: 0 tranquila · 1 desconfiada · 2 assustada · 3 pânico', 10, y);
    for (let n = 0; n < 4; n++) ampliado(gmf, 40, 12, 8, 10 + n * 340, y + 6, (g) => { g.drawImage(DL.Agro.Lavoura.planta('soja', 2, 0, false), 0, -14); Mn.careta(g, 20, 4, n, Math.floor(t * 8)); });
  }

  /* 12 · bichos */
  const gbi = prepara('bi', 1500, 560);
  function s12() {
    gbi.fillStyle = FUNDO; gbi.fillRect(0, 0, gbi.canvas.width, gbi.canvas.height);
    // vaca: 4 níveis, animados, 1x (sobre grama) e 4x
    for (let n = 0; n < 4; n++) {
      const f = Math.floor(t * (n === 3 ? 10 : 3)) % 4;
      ampliado(gbi, 40, 32, 4, 10 + n * 172, 18, (g) => { g.fillStyle = '#6f9a4a'; g.fillRect(0, 0, 40, 32); g.drawImage(B.vaca(n, f), 0, 0); });
      txt(gbi, ['pastando', 'olha para cima', 'arregalada', 'pânico'][n], 10 + n * 172, 12);
    }
    // vaca espelhada (para a esquerda) e em 1x
    gbi.fillStyle = '#6f9a4a'; gbi.fillRect(10, 160, 180, 40);
    for (let n = 0; n < 4; n++) gbi.drawImage(B.vaca(n, Math.floor(t * 3) % 4), 12 + n * 44, 164);
    gbi.save(); gbi.translate(260, 0); gbi.scale(-1, 1); gbi.fillStyle = '#6f9a4a'; gbi.fillRect(0, 160, 50, 40); gbi.drawImage(B.vaca(1, 0), 4, 164); gbi.restore();
    txt(gbi, '1x e espelhada', 10, 214);
    // passarinho: 4 níveis × asas, 4x; e as 8 direções em 1x
    for (let n = 0; n < 4; n++) ampliado(gbi, 20, 20, 4, 720 + n * 90, 18, (g) => { g.fillStyle = '#6f9a4a'; g.fillRect(0, 0, 20, 20); g.drawImage(B.ave(n, Math.floor(t * (n === 3 ? 14 : 6)) & 1, 0), 0, 0); });
    gbi.fillStyle = '#6f9a4a'; gbi.fillRect(720, 110, 180, 24);
    for (let d = 0; d < 8; d++) gbi.drawImage(B.ave(0, Math.floor(t * 6) & 1, d), 722 + d * 22, 112);
    txt(gbi, 'passarinho: 4 níveis (4x) e 8 direções (1x)', 720, 12);
    // abelha: 4 níveis 8x, e um enxame em volta da colmeia em 1x e 3x
    for (let n = 0; n < 4; n++) ampliado(gbi, 11, 11, 8, 10 + n * 96, 240, (g) => { g.fillStyle = CLARO; g.fillRect(0, 0, 11, 11); g.drawImage(B.abelha(n, Math.floor(t * 18) & 1), 0, 0); });
    txt(gbi, 'abelha: 4 níveis (8x)', 10, 234);
    ampliado(gbi, 60, 50, 3, 420, 240, (g) => {
      g.fillStyle = '#6f9a4a'; g.fillRect(0, 0, 60, 50); g.drawImage(B.colmeia(), 14, 9);
      for (let i = 0; i < 6; i++) { const a = t * (1.2 + i * 0.2) + i, x = 30 + Math.cos(a) * (12 + i * 2), y = 25 + Math.sin(a * 1.3) * (8 + i); g.drawImage(B.abelha(0, Math.floor(t * 18 + i) & 1), Math.round(x - 5), Math.round(y - 5)); }
    });
    txt(gbi, 'enxame na colmeia (3x)', 420, 234);
    for (let f = 0; f < 4; f++) ampliado(gbi, 9, 9, 6, 640 + f * 60, 240, (g) => { g.fillStyle = CLARO; g.fillRect(0, 0, 9, 9); g.drawImage(B.pena(f), 0, 0); });
    txt(gbi, 'pena (4 quadros, 6x)', 640, 234);
  }

  /* 13 · cenário */
  const gce = prepara('ce', 1500, 400);
  function s13() {
    gce.fillStyle = FUNDO; gce.fillRect(0, 0, gce.canvas.width, gce.canvas.height);
    const it = [
      ['base', () => Ce.heliponto()], ['estação', () => Ce.estacao(Math.floor(t * 2), 2)], ['galões', null], ['árvore', () => Ce.arvore(0)], ['árvore 2', () => Ce.arvore(1)],
      ['poste', () => Ce.poste()], ['meteo', () => Ce.meteo(Math.floor(t * 10))], ['pluv.', () => Ce.pluviometro()], ['placa 3', () => Ce.placa(3)], ['biruta', () => Ce.biruta(2, Math.floor(t * 8), 1)],
    ];
    let x = 10;
    it.forEach(([nome, f]) => {
      gce.fillStyle = '#6f9a4a'; gce.fillRect(x, 18, 44, 44);
      if (f) { const c = f(); gce.drawImage(c, x + 22 - c.width / 2, 40 - c.height / 2); gce.drawImage(c, 0, 0, c.width, c.height, x, 74, c.width * 3, c.height * 3); }
      else ['inseticida', 'herbicida', 'agua', 'fertilizante'].forEach((k, i) => { const c = Ce.galao(k); gce.drawImage(c, x + 2 + i * 10, 33); gce.drawImage(c, 0, 0, 12, 14, x + (i % 2) * 40, 74 + Math.floor(i / 2) * 44, 36, 42); });
      txt(gce, nome, x, 12);
      x += 140;
    });
    gce.fillStyle = '#6f9a4a'; gce.fillRect(10, 220, 600, 120);
    gce.drawImage(Ce.galpao(80, 50), 20, 230); gce.drawImage(Ce.estufa(90, 46), 120, 232);
    gce.drawImage(Ce.poste(), 240, 240); gce.drawImage(Ce.poste(), 380, 250); Ce.fio(gce, 247, 243, 387, 253); Ce.fio(gce, 247, 249, 387, 259);
    txt(gce, 'galpão · estufa · fio entre postes (1x)', 10, 214);
    ampliado(gce, 200, 60, 3, 640, 220, (g) => { g.drawImage(gce.canvas, 20, 228, 200, 60, 0, 0, 200, 60); });
  }

  /* 14 · partículas */
  const gpa = prepara('pa', 1500, 230);
  function s14() {
    gpa.fillStyle = FUNDO; gpa.fillRect(0, 0, gpa.canvas.width, gpa.canvas.height);
    let x = 10;
    const mostra = (c, nome) => { ampliado(gpa, 13, 13, 8, x, 18, (g) => { g.fillStyle = '#4f7a3a'; g.fillRect(0, 0, 13, 13); g.drawImage(c, Math.floor((13 - c.width) / 2), Math.floor((13 - c.height) / 2)); }); txt(gpa, nome, x, 12); x += 112; };
    const q = Math.floor(t * 6) % 3;
    ['inseticida', 'herbicida', 'agua', 'fertilizante'].forEach((k) => { mostra(Ce.particula('gota', 0, k), 'gota'); mostra(Ce.particula('nevoa', q, k), 'névoa'); mostra(Ce.particula('deriva', q, k), 'deriva'); });
    mostra(Ce.particula('poeira', q), 'poeira'); mostra(Ce.particula('brilho', Math.floor(t * 4) % 2), 'brilho');
  }

  /* 15 · HUD */
  const ghu = prepara('hu', 1500, 460);
  const NOMES = Object.keys(Ce.ICONES);
  function s15() {
    ghu.fillStyle = FUNDO; ghu.fillRect(0, 0, ghu.canvas.width, ghu.canvas.height);
    NOMES.forEach((n, i) => { MG.icone(ghu, n, 10 + i * 64, 18); MG.icone(ghu, n, 26 + i * 64, 18, 3); txt(ghu, n.slice(3), 10 + i * 64, 70); });
    // o HUD montado sobre o campo, 2x: altímetro, cronômetro, bateria, tanque, minimapa, cobertura e os botões de toque
    ampliado(ghu, 330, 180, 2, 10, 84, (g) => {
      g.drawImage(Mn.campo('soja', 2, 330, 180, [{ tipo: 'praga', x: 120, y: 90, r: 18 }]), 0, 0);
      const placa = (x, y, w, h) => { g.fillStyle = '#1b1422'; g.fillRect(x - 1, y - 1, w + 2, h + 2); g.fillStyle = 'rgba(32,24,42,0.9)'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(x, y, w, 1); };
      // esquerda em cima: altímetro
      placa(4, 4, 74, 22); MG.icone(g, 'dr_drone', 7, 9); Ce.altimetro(g, 22, 8, 2); MG.escreve(g, 'MÉDIA', 40, 10, '#ffd166');
      // centro: etapa e cronômetro
      placa(130, 4, 70, 14); MG.escreve(g, '1/2 · 0:31', 165, 7, '#f6ecd2', { alinha: 'c' });
      // direita em cima: bateria e tanque
      placa(250, 4, 76, 26); MG.icone(g, 'dr_bateria', 252, 5); Ce.pilha(g, 266, 7, 56, 6, 0.7, '#7ee089'); MG.icone(g, 'dr_tanque', 252, 17); Ce.pilha(g, 266, 19, 56, 6, 0.35, '#7cc0f4');
      // embaixo: a cobertura do mapa com a marca dos 80%
      placa(70, 166, 150, 10); g.fillStyle = '#3a3346'; g.fillRect(72, 168, 146, 6); g.fillStyle = '#6fb143'; g.fillRect(72, 168, Math.round(146 * ((t * 0.08) % 1)), 6); g.fillStyle = '#ffffff'; g.fillRect(72 + Math.round(146 * 0.8), 166, 1, 10);
      // o minimapa (direita embaixo) com a biruta
      placa(268, 120, 58, 40); g.drawImage(C.mapa(56, 38, Mn.vigor([{ tipo: 'praga', x: 20, y: 18, r: 7 }], 56, 38)).canvas(4), 269, 121); g.fillStyle = '#ff6fb3'; g.fillRect(286, 135, 2, 2); MG.icone(g, 'dr_vento', 270, 147);
      // os botões de toque (direita): subir/descer, liberar, inspecionar
      const bt = (x, y, ic) => { g.fillStyle = '#1b1422'; MG.disco ? MG.disco(g, x, y, 12, '#1b1422') : 0; MG.disco(g, x, y, 11, '#f6ecd2'); MG.icone(g, ic, x - 6, y - 6); };
      bt(300, 64, 'dr_subir'); bt(300, 92, 'dr_descer'); bt(270, 78, 'dr_gota'); bt(240, 92, 'lupa');
      A.sombra(g, 150, 70, { alt: 2 }); A.drone(g, 150, 70, { cor: 'rosa', alt: 2, t, carga: 'inseticida', nivel: 0.6 });
    });
  }

  /* 16 · a cena montada */
  const gcn = prepara('cn', 760, 420);
  const CW = 360, CH = 200;
  const manchas = [{ tipo: 'praga', x: 120, y: 70, r: 16 }, { tipo: 'daninha', x: 220, y: 140, r: 16 }, { tipo: 'seca', x: 300, y: 60, r: 14 }, { tipo: 'alarme', x: 70, y: 150, r: 6, var: 'sombra' }];
  function s16() {
    ampliado(gcn, CW + 20, CH + 10, 2, 0, 0, (g) => {
      g.fillStyle = '#5f8a3e'; g.fillRect(0, 0, CW + 20, CH + 10);
      g.drawImage(Mn.campo('soja', 2, 300, 170, manchas.map((m) => Object.assign({}, m, { x: m.x - 40, y: m.y - 20 }))), 40, 20);
      g.fillStyle = '#7a5a36'; g.fillRect(40, 16, 300, 2); g.fillRect(40, 192, 300, 2);
      g.drawImage(Ce.heliponto(), 0, 80); g.drawImage(Ce.estacao(Math.floor(t * 2), 2), 4, 124); g.drawImage(Ce.galao('inseticida'), 22, 146);
      g.drawImage(Ce.arvore(0), 30, 150); g.drawImage(Ce.meteo(Math.floor(t * 10)), 4, 30); g.drawImage(Ce.pluviometro(), 12, 58); g.drawImage(Ce.biruta(1, Math.floor(t * 8), 1), 0, 0);
      g.drawImage(Ce.placa(3), 42, 2); g.drawImage(Ce.poste(), 340, 4); g.drawImage(Ce.poste(), 340, 180); Ce.fio(g, 347, 11, 347, 187);
      g.drawImage(B.colmeia(), 340, 100); for (let i = 0; i < 4; i++) { const a = t * 1.4 + i * 1.6; g.drawImage(B.abelha(0, Math.floor(t * 18 + i) & 1), Math.round(352 + Math.cos(a) * 9 - 5), Math.round(116 + Math.sin(a) * 7 - 5)); }
      const q = (t * 0.05) % 1, ax = -20 + q * (CW + 60);
      g.globalAlpha = 0.25; g.drawImage(B.ave(0, 0, 0), Math.round(ax + 8), 52); g.globalAlpha = 1; g.drawImage(B.ave(0, Math.floor(t * 6) & 1, 0), Math.round(ax), 40);
      const dx = 200 + Math.sin(t * 0.6) * 60, dy = 100 + Math.cos(t * 0.4) * 40;
      A.sombra(g, dx, dy, { alt: 2 }); A.drone(g, dx, dy, { cor: 'rosa', alt: 2, t, lx: Math.cos(t * 0.6) > 0 ? 1 : -1, carga: 'inseticida', nivel: 0.8 });
    });
  }

  let ult = performance.now(), feitos = false;
  function laco(agora) {
    t += Math.min(0.1, (agora - ult) / 1000); ult = agora;
    if (!feitos) { s10(); feitos = true; }
    s11(); s12(); s13(); s14(); s15(); s16();
    requestAnimationFrame(laco);
  }
  requestAnimationFrame(laco);
})();
