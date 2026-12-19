/* Trivento Experience — DRONE DE PRECISÃO · ETAPA 1 · MAPEAR (DL.Drone.Mapear).
   Voar em faixas sobre o talhão: a câmera do drone revela o MAPA DE SAÚDE (tipo NDVI) por baixo do véu. Cada altura revela
   uma faixa de largura diferente e um detalhe diferente: ALTA = faixa larga e quadradões de 16 px (rápido, borrado);
   BAIXA = faixa estreita e quadradinhos de 4 px (lento, nítido). Uma mancha "aparece" quando boa parte dela foi mapeada
   (as pequenas — o alarme falso e as sutis — só com MÉDIA ou BAIXA). A meta é 80% do talhão; dá para concluir antes.
   O mapa revelado fica num canvas do tamanho do talhão (cada quadradinho de 4 px é copiado uma vez por nível de detalhe):
   nada é redesenhado inteiro a cada quadro.
   Pousar só na base (BAIXA → Q em cima do H): troca a bateria, se a missão tiver uma reserva. */
(function () {
  'use strict';
  const DL = window.DL, Dr = DL.Drone, Bio = DL.Bio, MG = DL.MG;
  const CFG = Dr.CFG, CM = CFG.MAPEAR, ALT = CFG.ALTURA, C = Dr.Campo, Mn = Dr.Manchas;
  const R = Bio.R, COR = Bio.COR, clamp = Bio.clamp;
  const escreve = (g, s, x, y, cor, o) => MG.escreve(g, s, x, y, cor, o);
  const NIVEL = [0, 3, 2, 1];          // o nível de detalhe que cada altura dá (3 = o melhor)
  const CEL = 4;

  Dr.Mapear = function (c) {
    const { M, dr, ms } = c, nx = Math.ceil(M.tw / CEL), ny = Math.ceil(M.th / CEL), tot = nx * ny;
    const nivel = new Uint8Array(tot), vis = document.createElement('canvas'); vis.width = M.tw; vis.height = M.th;
    const gv = vis.getContext('2d');
    let feitas = 0, t = 0, brilhos = [], trocas = 0, troca = 0, emergencia = false, acabou = false, ditos = {};
    const achadas = new Set(), marcas = [];
    // as células de cada mancha (para saber quanto dela já foi mapeado)
    const celulas = M.manchas.map((m) => { const l = []; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) if (Mn.dentro(m, x * CEL + 2, y * CEL + 2)) l.push(y * nx + x); return l; });
    const pequena = (m) => m.tipo === 'alarme' || m.sutil > 0;
    const diz = (k, txt, expr) => { if (ditos[k]) return; ditos[k] = true; c.radio(txt, expr); };

    function revela() {
      const a = Math.round(dr.alt);
      if (a < 1 || Math.abs(dr.alt - a) > 0.25) return 0;
      const rx = dr.x - M.tx, ry = dr.y - M.ty, r = ALT.FAIXA[a] / 2, L = NIVEL[a], res = ALT.RES[a], src = M.mapa.canvas(res);
      if (rx < -r || ry < -r || rx > M.tw + r || ry > M.th + r) return 0;
      let novas = 0;
      for (let y = Math.max(0, Math.floor((ry - r) / CEL)); y <= Math.min(ny - 1, Math.floor((ry + r) / CEL)); y++) for (let x = Math.max(0, Math.floor((rx - r) / CEL)); x <= Math.min(nx - 1, Math.floor((rx + r) / CEL)); x++) {
        const k = y * nx + x;
        if (nivel[k] >= L || Math.hypot(x * CEL + 2 - rx, y * CEL + 2 - ry) > r) continue;
        if (!nivel[k]) { feitas++; novas++; }
        nivel[k] = L;
        gv.drawImage(src, x * CEL, y * CEL, CEL, CEL, x * CEL, y * CEL, CEL, CEL);
        brilhos.push({ x: x * CEL, y: y * CEL, v: 0.3 });
        if (Math.random() < 0.06) c.particula({ tipo: 'ponto', x: M.tx + x * CEL + 2, y: M.ty + y * CEL + 2, vx: (Math.random() - 0.5) * 14, vy: -8 - Math.random() * 10, t: 0, dura: 0.5, cor: C.corClasse(M.mapa.classe(x * CEL, y * CEL, res)) });
      }
      return novas;
    }
    function procura() {
      M.manchas.forEach((m, i) => {
        if (achadas.has(m.id)) return;
        const l = celulas[i], precisa = pequena(m) ? CM.DETALHE_PEQUENA : 1;
        let bom = 0, visto = 0; for (const k of l) { if (nivel[k]) visto++; if (nivel[k] >= precisa) bom++; }
        if (bom >= l.length * CM.ACHA) {
          achadas.add(m.id); marcas.push({ m, t: 0 });
          c.som('dr_achou'); c.fala('Mancha no mapa!', M.tx + m.x, M.ty + m.y - m.r, COR.amarelo); c.brilho(M.tx + m.x, M.ty + m.y);
          if (achadas.size === 1) diz('primeira', 'Achou uma! Vamos ver de perto na etapa 2. Continue mapeando.', 'feliz');
        } else if (pequena(m) && visto >= l.length * CM.ACHA && !ditos.pequena) diz('pequena', 'Tem algo pequeno ali... lá do alto fica borrado. Desça para ver melhor!', 'focado');
      });
    }
    function conclui(porque) {
      if (acabou) return; acabou = true;
      const cob = feitas / tot, achou = M.manchas.filter((m) => achadas.has(m.id)).map((m) => m.id);
      let det = 0, n = 0; for (const v of nivel) if (v) { det += v; n++; }
      const res = { cobertura: cob, detalhe: n ? det / n / 3 : 0, achadas: achou, batidas: dr.batidas, sustos: M.sustos || 0, tempo: t, emergencia, trocas, porque };
      const pct = Math.round(cob * 100) + '%';
      c.conclui(res, porque === 'bateria' ? ['Pouso de emergência', 'Mapa com ' + pct + ' · ' + achou.length + ' manchas'] : cob >= CM.META ? ['Mapa pronto!', pct + ' do talhão · ' + achou.length + ' manchas no mapa'] : ['Mapa parcial', pct + ' do talhão · ' + achou.length + ' manchas no mapa']);
      M.mapaFeito = { nivel, vis, achadas: new Set(achadas), nx, ny };
    }

    const bConcluir = new Bio.Botao({ rotulo: 'Concluir mapa', cor: COR.creme, visivel: false,
      r: () => { const w = 92, [cx, cy, cw] = c.op.l.cena; return [Math.round(cx + cw / 2 - w / 2), cy + 4, w, 18]; },
      acao: () => conclui('botao') });

    const e = {
      botoes: [bConcluir],
      podePousar: () => Math.hypot(dr.x - M.base.x, dr.y - M.base.y) < M.base.r,
      naoPousa: () => diz('pousa' + Math.floor(t / 8), 'Aqui não dá para pousar: só na base, no H.', 'focado'),
      ocupa: (x, y) => { if (!bConcluir.visivel) return false; const [a, b, w, h] = bConcluir.rect(); return x >= a - 4 && y >= b - 4 && x < a + w + 4 && y < b + h + 4; },
      bateu(h) {
        if (h.tipo === 'ave') diz('ave', 'Cuidado com os passarinhos! Eles voam na altura MÉDIA.', 'assustado');
        else diz('bate' + h.tipo, h.tipo === 'arvore' ? 'Opa! Voando BAIXO, a árvore está no caminho. Suba um pouco.' : 'Opa! O fio do poste! Lá embaixo tem obstáculo: suba.', 'assustado');
        c.fala(h.tipo === 'ave' ? 'Pi-piu!' : 'Toc!', h.x, h.y, '#ff9a78');
      },
      update(dt) {
        if (acabou) return;
        t += dt;
        brilhos = brilhos.filter((b) => (b.v -= dt) > 0);
        // a troca de bateria (pousado na base)
        if (troca > 0) { troca -= dt; if (troca <= 0) { dr.bateria = 1; trocas++; M.cheias = 1; dr.altAlvo = 2; c.poeira(dr.x, dr.y); c.som('dr_decola'); c.radio('Bateria nova! De volta ao trabalho.', 'feliz', 2.4); } return; }
        if (dr.alt < 0.05 && dr.altAlvo === 0) {
          if (dr.bateria <= 0) { conclui('bateria'); return; }
          if (trocas < ms.trocas) { troca = CM.TROCA_DURA; c.som('dr_troca'); c.poeira(dr.x, dr.y); return; }
          c.radio(ms.trocas ? 'Já usamos a bateria reserva. Decolando de novo!' : 'Nesta missão não tem bateria reserva, mas a sua dá para o mapa todo!', 'focado', 2.6);
          dr.altAlvo = 1;
        }
        if (revela()) { if ((e.tic = (e.tic || 0) - dt) <= 0) { e.tic = 0.09; c.som('dr_scan'); } }
        procura();
        const cob = feitas / tot;
        bConcluir.visivel = t > CM.CONCLUIR;
        bConcluir.cor = cob >= CM.META ? COR.amarelo : COR.creme; bConcluir.principal = cob >= CM.META;
        // as falas do Tony (uma vez cada)
        if (t > 1.2) diz('faixas', ms.n === 1 ? 'Voe em faixas, ida e volta, como quem corta grama. A câmera pinta o mapa de saúde.' : ms.n === 2 ? 'Vento mais forte hoje: lá no alto ele empurra mais. E atenção aos fios no carreador!' : 'Vento forte e manchas pequenas. Use o ALTO para cobrir e o BAIXO para conferir.', 'normal');
        if (t > 12 && ms.n === 1) diz('alturas', 'Dica: ALTA mapeia rápido, mas borrado. BAIXA vê tudo, mas é devagar.', 'focado');
        if (cob >= CM.META) diz('meta', 'Mapa bom! Já pode concluir, ou caprichar mais um pouco.', 'feliz');
        if (dr.bateria < CM.BATERIA_BAIXA && dr.bateria > 0) diz('bat', ms.trocas > trocas ? 'Bateria baixa! Volte para a base e pouse no H (desça até o chão).' : 'Bateria baixa! Termine o mapa logo.', 'preocupado');
        if (dr.bateria <= 0 && dr.altAlvo > 0) { emergencia = true; dr.altAlvo = 0; dr.semGasto = true; c.radio('Acabou a bateria! Pouso de emergência...', 'assustado', 2.4); c.som('dr_bateria'); }
        if ((M.sustos || 0) > (e.sustos || 0)) { e.sustos = M.sustos; diz('vaca' + Math.min(2, M.sustos), M.sustos === 1 ? 'Muuu! Voando baixo, o barulho assusta as vacas. Suba um pouco perto do pasto.' : 'De novo a vaca! Lá do alto ela nem liga.', 'semGraca'); }
        if (t >= ms.tempoMapa) conclui('tempo');
        if (dr.bateria < CM.BATERIA_BAIXA && (e.bip = (e.bip || 0) - dt) <= 0) { e.bip = 1.2; c.som('dr_bateria'); }
      },
      // o mapa revelado sobre a lavoura (com o véu escuro no que ainda não foi visto)
      chao(g, tt) {
        const { tx, ty, tw, th } = M;
        g.globalAlpha = C.VEU.alfa; g.fillStyle = C.VEU.cor; g.fillRect(tx, ty, tw, th); g.globalAlpha = 1;
        g.globalAlpha = 0.74; g.drawImage(vis, tx, ty); g.globalAlpha = 1;
        for (const b of brilhos) { g.fillStyle = b.v > 0.15 ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.2)'; g.fillRect(tx + b.x, ty + b.y, CEL, CEL); }
        // a faixa da câmera embaixo do drone: o contorno pontilhado do que está sendo mapeado
        const a = Math.round(dr.alt);
        if (a >= 1 && !acabou) {
          const r = ALT.FAIXA[a] / 2, n = Math.round(r * 3);
          for (let i = 0; i < n; i++) { if ((i + Math.floor(tt * 10)) % 3) continue; const an = (i / n) * Math.PI * 2; g.fillStyle = '#eafff2'; g.fillRect(Math.round(dr.x + Math.cos(an) * r), Math.round(dr.y + Math.sin(an) * r), 1, 1); }
        }
        // as manchas achadas: um anel amarelo pulsando no começo, depois um pino
        for (const mk of marcas) {
          mk.t += 1 / 60;
          const x = tx + mk.m.x, y = ty + mk.m.y, rr = mk.m.r + 3 + (mk.t < 1 ? Math.round((1 - mk.t) * 8) : 0);
          if (mk.t < 1.6) for (let i = 0; i < 40; i++) { if (i % 2) continue; const an = (i / 40) * Math.PI * 2; g.fillStyle = '#ffd166'; g.fillRect(Math.round(x + Math.cos(an) * rr), Math.round(y + Math.sin(an) * rr), 1, 1); }
          const py = y - mk.m.r - 6 + (Math.sin(tt * 4 + mk.m.id) > 0.6 ? -1 : 0);
          R(g, x - 3, py - 3, 7, 7, COR.contorno); R(g, x - 2, py - 2, 5, 5, '#ffd166'); R(g, x - 1, py - 1, 1, 1, '#ffffff'); R(g, x, py + 4, 1, 3, COR.contorno);
        }
      },
      hud(g, cena, tt) {
        const [cx, cy, cw, ch] = cena, cob = feitas / tot, toque = c.ctl.toqueTela;
        // a cobertura, embaixo no meio, com a marca da meta
        const bw = Math.min(180, cw - (toque ? 200 : 140)), bx = Math.round(cx + (cw - bw) / 2), by = cy + ch - 16;
        c.placa(g, bx - 3, by - 11, bw + 6, 21);
        escreve(g, 'Mapa ' + Math.floor(cob * 100) + '% · ' + achadas.size + (achadas.size === 1 ? ' mancha' : ' manchas'), bx, by - 9, COR.branco);
        const falta = ms.tempoMapa - t;
        if (falta < CM.AVISO_TEMPO) escreve(g, Math.ceil(falta) + ' s', bx + bw, by - 9, Math.floor(tt * 4) % 2 ? '#ff6b5e' : '#ffd166', { alinha: 'd' });
        R(g, bx, by, bw, 6, '#3a3346'); R(g, bx, by, Math.round(bw * cob), 6, cob >= CM.META ? '#7ee089' : '#6fb143'); R(g, bx, by, Math.round(bw * cob), 1, 'rgba(255,255,255,0.35)');
        R(g, bx + Math.round(bw * CM.META), by - 2, 1, 10, '#ffffff');
        // o minimapa (embaixo da bateria): o talhão, o que já foi mapeado, a base, o drone e o vento
        const mw = 74, k = mw / M.W, mh = Math.round(M.H * k), mx = cx + cw - mw - 6, my = cy + 26;
        c.placa(g, mx - 2, my - 2, mw + 4, mh + 4);
        R(g, mx, my, mw, mh, '#4f7434');
        R(g, mx + Math.round(M.tx * k), my + Math.round(M.ty * k), Math.round(M.tw * k), Math.round(M.th * k), '#2c3a4a');
        g.imageSmoothingEnabled = false; g.drawImage(vis, mx + Math.round(M.tx * k), my + Math.round(M.ty * k), Math.round(M.tw * k), Math.round(M.th * k));
        R(g, mx + Math.round(M.base.x * k) - 1, my + Math.round(M.base.y * k) - 1, 3, 3, '#ffffff');
        if (Math.floor(tt * 5) % 2) R(g, mx + Math.round(dr.x * k) - 1, my + Math.round(dr.y * k) - 1, 3, 3, '#ff6fb3');
        // a seta do vento
        const w = M.ventoBase, wn = Math.hypot(w[0], w[1]) || 1, ox = mx + 7, oy = my + mh - 7;
        for (let i = -4; i <= 4; i++) R(g, Math.round(ox + w[0] / wn * i), Math.round(oy + w[1] / wn * i), 1, 1, '#ffffff');
        R(g, Math.round(ox + w[0] / wn * 5) - 1, Math.round(oy + w[1] / wn * 5) - 1, 2, 2, '#ffffff');
        // a troca de bateria
        if (troca > 0) { const q = 1 - troca / CM.TROCA_DURA; c.placa(g, Math.round(cx + cw / 2 - 60), Math.round(cy + ch * 0.25), 120, 22); escreve(g, 'Trocando a bateria', cx + cw / 2, Math.round(cy + ch * 0.25) + 3, COR.amarelo, { alinha: 'c' }); R(g, Math.round(cx + cw / 2 - 54), Math.round(cy + ch * 0.25) + 14, Math.round(108 * q), 4, '#7ee089'); }
      },
      sai() {},
    };
    return e;
  };
})();
