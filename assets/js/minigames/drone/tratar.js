/* Trivento Experience — DRONE DE PRECISÃO · ETAPA 2 · DIAGNOSTICAR E TRATAR (DL.Drone.Tratar).
   As manchas que o mapa achou viram pinos no campo. Para cada uma:
     1 · tocar no pino (ou Espaço com o drone em cima) → a FOTO de perto que a câmera tirou no mapeamento
     2 · escolher a CAUSA entre 3 (✓/✗ com uma linha de explicação)
     3 · escolher a CARGA (produtos fictícios do jogo; "Nenhuma carga" para o alarme falso)
     4 · voar até a mancha e SEGURAR Espaço (ou o botão da gota) para liberar
   O jato cai com o vento: quanto mais alto, mais largo e mais ele anda (a deriva). Produto fora da mancha é desperdício;
   na colmeia irrita as abelhas, na lavoura do vizinho é reclamação. O tanque tem uma recarga nas missões 2 e 3 (pousar no H).
   A dose fica numa grade de 4 px do mundo inteiro: dá a cobertura de cada mancha e o desperdício.
   Tratar.nota(op) → os 4 critérios (diagnóstico 30, carga 25, precisão 25, economia 20) e os pontos (até CFG.PONTOS). */
(function () {
  'use strict';
  const DL = window.DL, Dr = DL.Drone, Bio = DL.Bio, MG = DL.MG;
  const CFG = Dr.CFG, AP = CFG.APLICAR, ALT = CFG.ALTURA, Mn = Dr.Manchas, C = Dr.Campo, Ce = Dr.Cenario, A = Dr.Arte;
  const R = Bio.R, COR = Bio.COR, clamp = Bio.clamp, larg = Bio.larg;
  const escreve = (g, s, x, y, cor, o) => MG.escreve(g, s, x, y, cor, o);
  const CEL = 4, FATOR = 10;
  const EXPLICA = {
    praga: 'Folhas furadas e lagartas: é praga. Inseticida só na mancha.',
    daninha: 'Outra planta no meio da lavoura, disputando água e luz: é daninha.',
    seca: 'Solo rachado e folhas murchas: falta água ali.',
    nutriente: 'Folhas amarelas por igual, sem bicho e sem seca: falta nutriente.',
    sombra: 'Era só a sombra da árvore! As plantas estão bem.',
    terra: 'Era só uma falha no plantio, com uma pedra. Nada a tratar.',
  };

  Dr.Tratar = function (c) {
    const { M, dr, ms, op } = c, F = M.mapaFeito || { achadas: new Set() };
    const gx = Math.ceil(M.W / CEL), gy = Math.ceil(M.H / CEL), dose = new Float32Array(gx * gy), dono = new Int8Array(gx * gy).fill(-1);
    const dep = document.createElement('canvas'); dep.width = M.W; dep.height = M.H; const gd = dep.getContext('2d');
    // as manchas: em quais células cada uma está (no mundo)
    const ms2 = M.manchas.map((m) => {
      const cel = [];
      for (let y = Math.floor((M.ty + m.y - m.r - 8) / CEL); y <= Math.ceil((M.ty + m.y + m.r + 8) / CEL); y++) for (let x = Math.floor((M.tx + m.x - m.r - 8) / CEL); x <= Math.ceil((M.tx + m.x + m.r + 8) / CEL); x++) {
        if (x < 0 || y < 0 || x >= gx || y >= gy) continue;
        if (Mn.dentro(m, x * CEL + 2 - M.tx, y * CEL + 2 - M.ty)) { cel.push(y * gx + x); dono[y * gx + x] = m.id; }
      }
      return { m, cel, achada: F.achadas.has(m.id), estado: 'nova', causa: null, carga: undefined, cobre: 0, cura: 0 };
    });
    const vistas = ms2.filter((k) => k.achada);
    let t = 0, tanque = ms.tanque, recargas = 0, recarga = 0, liberando = false, painel = null, acabou = false, fimT = -1, ditos = {};
    const pl = { x: 0, y: 0, nivel: 0, feliz: 0 };
    let total = 0, util = 0, abelhas = 0, vizinho = 0, avisoA = 0, avisoV = 0, som = 0, tudoT = -1;
    const diz = (k, txt, expr) => { if (ditos[k]) return; ditos[k] = true; c.radio(txt, expr); };
    dr.semGasto = true; dr.bateria = 1; dr.carga = null; dr.nivel = 1;

    /* ---------------- o painel da foto: causa → carga */
    const sobre = () => vistas.find((k) => Math.hypot(dr.x - (M.tx + k.m.x), dr.y - (M.ty + k.m.y)) < k.m.r + 4);
    function abre(k) {
      if (painel || k.estado !== 'nova') return;
      const outras = Object.keys(CFG.CAUSAS).filter((x) => x !== k.m.tipo).sort(() => Math.random() - 0.5).slice(0, 2);
      painel = { k, fase: 'causa', opcoes: [k.m.tipo].concat(outras).sort(() => Math.random() - 0.5), resp: null, respT: 0, t: 0 };
      c.ctl.desligado = true; c.ctl.solta(); para(); c.som('dr_foto');
    }
    function escolhe(i) {
      if (!painel || painel.resp) return;
      const k = painel.k;
      if (painel.fase === 'causa') {
        const esc = painel.opcoes[i], certo = esc === k.m.tipo;
        k.causa = esc; painel.resp = { i, certo }; painel.respT = AP.RESPOSTA + (certo ? 0 : 0.8);
        c.som(certo ? 'dr_certo' : 'dr_errado');
      } else {
        const esc = CFG.CARGAS[i].id, certo = esc === CFG.CAUSAS[k.m.tipo].carga;
        k.carga = esc; painel.resp = { i, certo }; painel.respT = AP.RESPOSTA;
        c.som(certo ? 'dr_certo' : 'dr_errado');
      }
    }
    function avanca() {
      const k = painel.k;
      if (painel.fase === 'causa') { painel.fase = 'carga'; painel.resp = null; return; }
      painel = null; c.ctl.desligado = false;
      if (k.carga == null) {
        k.estado = 'resolvida';
        if (k.m.tipo === 'alarme') { c.fala('Economia!', M.tx + k.m.x, M.ty + k.m.y - k.m.r, COR.amarelo); c.brilho(M.tx + k.m.x, M.ty + k.m.y); diz('alarme', 'Boa! Alarme falso não leva produto nenhum. Isso é economia.', 'feliz'); }
        else diz('semcarga', 'Hmm, essa mancha ficou sem tratamento...', 'preocupado');
      } else {
        k.estado = 'carregada'; dr.carga = k.carga;
        diz('voe', c.ctl.toqueTela ? 'Agora voe até a mancha e segure o botão da gota para liberar.' : 'Agora voe até a mancha e segure Espaço para liberar.', 'normal');
        if (k.m.tipo === 'alarme') diz('alarmeC', 'Tem certeza? Ali as plantas pareciam bem...', 'focado');
      }
    }
    // os botões do painel (até 5): o lugar vem do desenho do painel
    const opc = [0, 1, 2, 3, 4].map((i) => {
      const b = new Bio.Botao({ rotulo: '', cor: COR.creme, visivel: false, r: () => (painel && painel.ret ? painel.ret.op(i) : [0, 0, 1, 1]), acao: () => escolhe(i) });
      b.draw = function (g) {
        if (!painel || i >= (painel.fase === 'causa' ? 3 : 5)) return;
        const [x, y0, w, h] = this.rect(), y = y0 + (this.apertado ? 1 : 0), r = painel.resp, eu = r && r.i === i;
        const certoAqui = r && painel.fase === 'causa' ? painel.opcoes[i] === painel.k.m.tipo : r && CFG.CARGAS[i].id === CFG.CAUSAS[painel.k.m.tipo].carga;
        const fundo = eu ? (r.certo ? COR.verdeC : COR.vermelhoC) : r && !r.certo && certoAqui ? '#d8f4d0' : COR.creme;
        Bio.caixa(g, x, y, w, h, fundo, { borda: eu ? (r.certo ? COR.verdeE : COR.vermelhoE) : COR.contorno });
        let tx = x + 6;
        if (painel.fase === 'carga') { const id = CFG.CARGAS[i].id; if (id) g.drawImage(Ce.galao(id), x + 3, y + Math.round((h - 14) / 2)); else { R(g, x + 5, y + h / 2 - 4, 8, 8, COR.contorno); R(g, x + 6, y + h / 2 - 3, 6, 6, '#ffffff'); R(g, x + 7, y + h / 2 - 1, 4, 2, '#d8604f'); } tx = x + 18; }
        const nome = painel.fase === 'causa' ? CFG.CAUSAS[painel.opcoes[i]].nome : CFG.CARGAS[i].nome;
        escreve(g, nome, tx, y + Math.round((h - 7) / 2), COR.tinta);
        if (eu && Bio.Arte && Bio.Arte.selo) Bio.Arte.selo(g, r.certo, x + w - 12, y - 3);
      };
      return b;
    });

    /* ---------------- liberar */
    function para() { if (liberando) { liberando = false; c.som('dr_jato_fim'); } }
    function libera(dt) {
      const a = Math.max(1, Math.min(3, Math.round(dr.alt)));
      if (tanque <= 0) { para(); diz('vazio' + recargas, ms.recargas > recargas ? 'Tanque vazio! Pouse no H para recarregar.' : 'Tanque vazio! Acabou o produto desta missão.', 'preocupado'); return; }
      const gasto = Math.min(tanque, AP.VAZAO * dt); tanque -= gasto;
      const w = Dr.Mundo.vento(M, op.t), q = AP.QUEDA[a] * ALT.DERIVA[a], px = dr.x + w[0] * q, py = dr.y + w[1] * q, r = AP.RAIO[a];
      // a dose nas células do jato (mais no meio)
      const cel = [];
      for (let y = Math.floor((py - r) / CEL); y <= Math.floor((py + r) / CEL); y++) for (let x = Math.floor((px - r) / CEL); x <= Math.floor((px + r) / CEL); x++) { if (x < 0 || y < 0 || x >= gx || y >= gy) continue; const d = Math.hypot(x * CEL + 2 - px, y * CEL + 2 - py); if (d <= r) cel.push([y * gx + x, 1.25 - d / r * 0.5]); }
      const soma = cel.reduce((s, e) => s + e[1], 0) || 1, cor = A.CARGAS[dr.carga] || A.CARGAS.agua;
      let errado = null;
      for (const [k, pe] of cel) {
        const inc = gasto * FATOR * pe / soma, antes = dose[k]; dose[k] += inc; total += inc;
        const id = dono[k], alvo = id >= 0 ? ms2[id] : null;
        if (alvo && alvo.m.tipo !== 'alarme') util += Math.max(0, Math.min(inc, 1.5 - antes));
        // a planta reclama: produto errado na mancha, ou herbicida na lavoura sã
        const naLavoura = px > M.tx && py > M.ty && px < M.tx + M.tw && py < M.ty + M.th;
        if (!errado && ((alvo && CFG.CAUSAS[alvo.m.tipo].carga !== dr.carga) || (!alvo && dr.carga === 'herbicida' && naLavoura))) errado = alvo ? [M.tx + alvo.m.x, M.ty + alvo.m.y] : [px, py];
        // o chão manchado da cor do produto (pontilhado que fecha com a dose)
        const x = (k % gx) * CEL, y = Math.floor(k / gx) * CEL;
        if (antes < 0.4 && dose[k] >= 0.4) { gd.fillStyle = cor[2]; gd.fillRect(x, y, 1, 1); gd.fillRect(x + 2, y + 2, 1, 1); }
        if (antes < 1 && dose[k] >= 1) { gd.fillStyle = cor[1]; gd.fillRect(x + 2, y, 1, 1); gd.fillRect(x, y + 2, 1, 1); gd.fillStyle = cor[3]; gd.fillRect(x + 1, y + 1, 1, 1); }
      }
      if (errado) { if (!pl.r || !pl.r.nivel) { pl.x = errado[0]; pl.y = errado[1]; } Dr.Reacao.planta(pl, 0).sobe(95 * dt); }   // (a careta fica onde começou a reclamar)
      // as gotas caindo e a névoa no chão
      for (let i = 0; i < 2; i++) {
        const sx = dr.x + (Math.random() - 0.5) * 16, sy = dr.y - dr.alt * 3 + (Math.random() - 0.5) * 8, an = Math.random() * 6.28, rr = Math.random() * r, ex = px + Math.cos(an) * rr, ey = py + Math.sin(an) * rr, du = Math.max(0.25, AP.QUEDA[a] * 0.6);
        c.particula({ tipo: 'img', x: sx, y: sy, vx: (ex - sx) / du, vy: (ey - sy) / du, t: 0, dura: du, ox: 2, oy: 2, img: () => Ce.particula('gota', 0, dr.carga) });
      }
      if (Math.random() < dt * 8) c.particula({ tipo: 'img', x: px + (Math.random() - 0.5) * r, y: py + (Math.random() - 0.5) * r, vx: w[0] * 0.5, vy: w[1] * 0.5, t: 0, dura: 0.7, ox: a === 3 ? 4 : 2, oy: a === 3 ? 4 : 2, img: (p) => Ce.particula(a === 3 ? 'deriva' : 'nevoa', Math.floor(p.t * 5) % 3, dr.carga) });
      if ((som -= dt) <= 0) { som = 0.16; c.som('dr_jato'); }
      // a deriva: na colmeia e no vizinho
      const V = M.vizinho;
      avisoA -= dt; avisoV -= dt;
      if (Math.hypot(px - M.colmeia.x, py - M.colmeia.y) < M.colmeia.r + r * 0.5 && avisoA <= 0) {
        avisoA = AP.AVISO; abelhas++; M.picada = 70;
        c.som('dr_abelha'); c.fala('Bzzzz!', M.colmeia.x, M.colmeia.y - 12, '#ffa848'); c.tremer(2);
        diz('abelha' + Math.min(abelhas, 2), abelhas === 1 ? 'As abelhas! O produto derivou para a colmeia. Desça e voe longe dela.' : 'De novo nas abelhas! Mais baixo, a deriva é menor.', 'assustado');
      }
      if (px > V.x && px < V.x + V.w && py > V.y && py < V.y + V.h && avisoV <= 0) {
        avisoV = AP.AVISO; vizinho++;
        c.som('dr_errado'); c.fala('Ei! Minha lavoura!', clamp(px, V.x + 30, V.x + V.w - 30), py - 8, '#ff9a78');
        diz('vizinho' + Math.min(vizinho, 2), vizinho === 1 ? 'Opa, caiu produto no vizinho! O vento leva a nuvem: compense voando mais baixo.' : 'De novo no vizinho...', 'preocupado');
      }
    }

    /* ---------------- o fim */
    function conclui(porque) {
      if (acabou) return; acabou = true; para(); painel = null; c.ctl.desligado = false;
      const res = { porque, tempo: t, manchas: ms2.map((k) => ({ id: k.m.id, tipo: k.m.tipo, achada: k.achada, causa: k.causa, carga: k.carga, cobre: k.cobre, estado: k.estado })), total, util, abelhas, vizinho, recargas, tanque };
      const n = Dr.Tratar.nota(M, res);
      res.nota = n;
      c.conclui(res, [n.estrelas >= 3 ? 'Missão perfeita!' : n.estrelas >= 2 ? 'Muito bem!' : n.estrelas >= 1 ? 'Missão cumprida' : 'Dá para melhorar', n.pontos + ' pontos · ' + Math.round(n.economiaPct * 100) + '% menos produto que o trator']);
    }

    const bConcluir = new Bio.Botao({ rotulo: 'Concluir', cor: COR.creme, visivel: false,
      r: () => { const w = 70, [cx, cy, cw] = op.l.cena; return [Math.round(cx + cw / 2 - w / 2), cy + 4, w, 18]; }, acao: () => conclui('botao') });

    const e = {
      temAcao: true, iconeAcao: 'dr_gota',
      escondeControles: () => !!painel,
      baloes: () => (pl.r ? [[pl.x + (pl.ox || 0), pl.y + (pl.oy || 0) - 20, pl.r]] : []),
      botoes: [bConcluir].concat(opc),
      tanque: () => tanque / ms.tanque,
      podePousar: () => Math.hypot(dr.x - M.base.x, dr.y - M.base.y) < M.base.r,
      naoPousa: () => diz('pousa' + Math.floor(t / 8), 'Pousar só na base, no H.', 'focado'),
      ocupa: (x, y) => { if (!bConcluir.visivel) return false; const [a, b, w, h] = bConcluir.rect(); return x >= a - 4 && y >= b - 4 && x < a + w + 4 && y < b + h + 4; },
      acao() {
        if (painel || acabou) return;
        const k = sobre();
        if (k && k.estado === 'nova') { abre(k); return; }
        if (!dr.carga) { diz('semcargaAinda', 'Primeiro toque num pino para ver a mancha e escolher a carga.', 'focado'); return; }
        if (dr.alt < 0.5) return;
        liberando = true; c.som('dr_jato');
      },
      acaoSolta: () => para(),
      toca(wx, wy) {
        if (painel || acabou) return;
        const k = vistas.find((q) => q.estado === 'nova' && Math.hypot(wx - (M.tx + q.m.x), wy - (M.ty + q.m.y + -q.m.r - 6)) < 12 || q.estado === 'nova' && Math.hypot(wx - (M.tx + q.m.x), wy - (M.ty + q.m.y)) < q.m.r + 4);
        if (k) abre(k);
      },
      tecla(ev) {
        if (!painel) return false;
        const n = painel.fase === 'causa' ? 3 : 5, i = '12345'.indexOf(ev.key);
        if (i >= 0 && i < n) { escolhe(i); return true; }
        return true;    // (com o painel aberto as setas não voam)
      },
      update(dt) {
        if (acabou) return;
        t += dt;
        for (const b of opc) b.visivel = !!painel && opc.indexOf(b) < (painel.fase === 'causa' ? 3 : 5);
        if (painel) { painel.t += dt; if (painel.resp && (painel.respT -= dt) <= 0) avanca(); }
        // o tanque troca de compartimento sozinho em cima de uma mancha com carga escolhida
        const k = sobre();
        if (k && k.estado !== 'nova' && k.carga) dr.carga = k.carga;
        dr.nivel = tanque / ms.tanque;
        if (liberando && !c.ctl.segura) para();
        if (liberando) libera(dt);
        // a careta da planta: a reação dela, e o sorriso de quem foi tratada certo
        if (pl.r) { Dr.Reacao.planta(pl, dt); Dr.Reacao.avisa(M, 'planta', pl.r, pl.x, pl.y - 14); }
        pl.feliz = Math.max(0, pl.feliz - dt);
        if (pl.obrigada > 0 && (pl.obrigada -= dt) <= 0) c.fala('Obrigada!', pl.x, pl.y - 14, '#a8f0b0');   // (o tempo da piada: um respiro depois do "Tratada!")
        // o produto no chão desbota devagar (a dose continua contando; só o desenho some)
        if ((e.desbota = (e.desbota || 0) - dt) <= 0) { e.desbota = 0.25; gd.globalCompositeOperation = 'destination-out'; gd.fillStyle = 'rgba(0,0,0,0.045)'; gd.fillRect(0, 0, M.W, M.H); gd.globalCompositeOperation = 'source-over'; }
        // a cobertura de cada mancha; tratada → a planta se recupera
        for (const q of ms2) {
          if (q.m.tipo === 'alarme' || !q.cel.length) continue;
          let ok = 0; for (const i of q.cel) if (dose[i] >= 1) ok++;
          q.cobre = ok / q.cel.length;
          if (q.estado === 'carregada' && q.cobre >= AP.TRATADA) {
            q.estado = 'tratada'; c.som('dr_tratou'); c.brilho(M.tx + q.m.x, M.ty + q.m.y); para();
            const certa = q.carga === CFG.CAUSAS[q.m.tipo].carga;
            c.fala(certa ? 'Tratada!' : 'Tratada... com a carga errada', M.tx + q.m.x, M.ty + q.m.y - q.m.r, certa ? COR.verdeC : '#ffb0a0');
            if (certa && !(pl.r && pl.r.nivel)) { pl.x = M.tx + q.m.x; pl.y = M.ty + q.m.y; pl.feliz = 1.8; pl.obrigada = 0.45; }
          }
          if (q.estado === 'tratada') q.cura = Math.min(1, q.cura + dt * 0.6);
        }
        // a recarga (pousado no H)
        if (recarga > 0) { recarga -= dt; if (recarga <= 0) { tanque = ms.tanque; recargas++; dr.altAlvo = 2; c.poeira(dr.x, dr.y); c.som('dr_decola'); c.radio('Tanque cheio! Voltando.', 'feliz', 2.2); } }
        else if (dr.alt < 0.05 && dr.altAlvo === 0) {
          if (recargas < ms.recargas && tanque < ms.tanque * 0.98) { recarga = AP.RECARGA; c.som('dr_troca'); }
          else { c.radio(ms.recargas ? (recargas ? 'Já usamos a recarga desta missão.' : 'O tanque ainda está cheio!') : 'Nesta missão não tem recarga: economize produto!', 'focado', 2.4); dr.altAlvo = 1; }
        }
        // as falas
        if (t > 0.6) diz('comeca', vistas.length ? (vistas.length < ms2.length ? 'O mapa deixou ' + (ms2.length - vistas.length) + (ms2.length - vistas.length > 1 ? ' manchas' : ' mancha') + ' de fora... Vamos tratar as que achamos. Toque num pino.' : 'Bateria trocada! Agora toque num pino para ver a mancha de perto.') : 'O mapa não achou nenhuma mancha... nada para tratar.', vistas.length ? 'normal' : 'preocupado');
        if (!vistas.length && t > 3) conclui('vazio');
        const pendentes = vistas.filter((q) => q.estado === 'nova' || q.estado === 'carregada');
        bConcluir.visivel = !painel && (t > AP.CONCLUIR || !pendentes.length);
        bConcluir.cor = pendentes.length ? COR.creme : COR.amarelo; bConcluir.principal = !pendentes.length;
        if (vistas.length && !pendentes.length) { if (tudoT < 0) { tudoT = t; diz('tudo', 'Tudo resolvido! Missão quase pronta.', 'comemorando'); } if (t - tudoT > 2.4) conclui('tudo'); }
        if (t >= ms.tempoTratar) conclui('tempo');
      },
      chao(g, tt) {
        // as plantas tratadas se recuperam: a lavoura saudável volta por cima da mancha
        g.globalAlpha = 0.7; g.drawImage(dep, 0, 0); g.globalAlpha = 1;
        for (const q of ms2) if (q.cura > 0) { g.globalAlpha = q.cura; g.drawImage(cura(q), M.tx + q.m.x - q.m.r - 8, M.ty + q.m.y - q.m.r - 8); g.globalAlpha = 1; }
        // o jato: o círculo pontilhado onde ele vai cair (com o vento), para mirar
        if (dr.carga && dr.alt > 0.5 && !acabou) {
          const a = Math.max(1, Math.min(3, Math.round(dr.alt))), w = Dr.Mundo.vento(M, op.t), q = AP.QUEDA[a] * ALT.DERIVA[a], px = dr.x + w[0] * q, py = dr.y + w[1] * q, r = AP.RAIO[a], cor = (A.CARGAS[dr.carga] || A.CARGAS.agua)[liberando ? 3 : 2], n = Math.round(r * 3);
          for (let i = 0; i < n; i++) { if ((i + Math.floor(tt * 10)) % 3 === 0) continue; const an = (i / n) * Math.PI * 2; g.fillStyle = cor; g.fillRect(Math.round(px + Math.cos(an) * r), Math.round(py + Math.sin(an) * r), 1, 1); }
          g.fillStyle = cor; g.fillRect(Math.round(px), Math.round(py), 1, 1);
        }
        // os pinos
        for (const q of vistas) pino(g, q, tt);
        // a careta (por cima da mancha)
        if (pl.nivel > 0 || pl.feliz > 0) {   // (em dobro, escala inteira: tem de ler de longe)
          const pula = pl.nivel === 3 ? Math.floor(tt * 16) % 2 : pl.feliz > 0 ? -Math.round(Math.abs(Math.sin(tt * 9)) * 2) : 0;
          // (foge de baixo do drone: escorrega para o lado oposto, devagar, para não sumir sob o corpo dele)
          const ddx = pl.x - dr.x, ddy = pl.y - dr.y, d = Math.hypot(ddx, ddy) || 1, quer = d < 24 ? 24 - d : 0;
          pl.ox = (pl.ox || 0) + ((ddx / d) * quer - (pl.ox || 0)) * 0.12; pl.oy = (pl.oy || 0) + ((ddy / d) * quer - (pl.oy || 0)) * 0.12;
          g.save(); g.translate(Math.round(pl.x + pl.ox), Math.round(pl.y + pl.oy + pula)); g.scale(2, 2);
          Mn.careta(g, 0, 0, pl.feliz > 0 && !pl.nivel ? 0 : pl.nivel, Math.floor(tt * 8)); g.restore();
        }
      },
      hud(g, cena, tt) {
        const [cx, cy, cw, ch] = cena;
        // embaixo: quantas resolvidas e o tempo que falta
        const feitas = vistas.filter((q) => q.estado === 'tratada' || q.estado === 'resolvida').length, txt = 'Manchas resolvidas: ' + feitas + '/' + vistas.length;
        const bw = Math.max(larg(txt, 1) + 10, 120), bx = Math.round(cx + (cw - bw) / 2), by = cy + ch - 16;
        c.placa(g, bx, by - 3, bw, 13); escreve(g, txt, bx + 5, by, COR.branco);
        const falta = ms.tempoTratar - t;
        if (falta < CFG.MAPEAR.AVISO_TEMPO) escreve(g, Math.ceil(falta) + ' s', bx + bw + 6, by, Math.floor(tt * 4) % 2 ? '#ff6b5e' : '#ffd166', { contorno: COR.contorno });
        // o minimapa com o mapa de saúde e os pinos
        const mw = 74, k = mw / M.W, mh = Math.round(M.H * k), mx = cx + cw - mw - 6, my = cy + 38;
        c.placa(g, mx - 2, my - 2, mw + 4, mh + 4); R(g, mx, my, mw, mh, '#4f7434');
        R(g, mx + Math.round(M.tx * k), my + Math.round(M.ty * k), Math.round(M.tw * k), Math.round(M.th * k), '#2c3a4a');
        if (F.vis) g.drawImage(F.vis, mx + Math.round(M.tx * k), my + Math.round(M.ty * k), Math.round(M.tw * k), Math.round(M.th * k));
        for (const q of vistas) R(g, mx + Math.round((M.tx + q.m.x) * k) - 1, my + Math.round((M.ty + q.m.y) * k) - 1, 3, 3, q.estado === 'tratada' || q.estado === 'resolvida' ? '#7ee089' : '#ffd166');
        R(g, mx + Math.round(M.colmeia.x * k) - 1, my + Math.round(M.colmeia.y * k) - 1, 2, 2, '#ffa848');
        if (Math.floor(tt * 5) % 2) R(g, mx + Math.round(dr.x * k) - 1, my + Math.round(dr.y * k) - 1, 3, 3, '#ff6fb3');
        const w = M.ventoBase, wn = Math.hypot(w[0], w[1]) || 1, ox = mx + 7, oy = my + mh - 7;
        for (let i = -4; i <= 4; i++) R(g, Math.round(ox + w[0] / wn * i), Math.round(oy + w[1] / wn * i), 1, 1, '#ffffff');
        R(g, Math.round(ox + w[0] / wn * 5) - 1, Math.round(oy + w[1] / wn * 5) - 1, 2, 2, '#ffffff');
        if (recarga > 0) { const q = 1 - recarga / AP.RECARGA; c.placa(g, Math.round(cx + cw / 2 - 60), Math.round(cy + ch * 0.25), 120, 22); escreve(g, 'Recarregando o tanque', cx + cw / 2, Math.round(cy + ch * 0.25) + 3, COR.amarelo, { alinha: 'c' }); R(g, Math.round(cx + cw / 2 - 54), Math.round(cy + ch * 0.25) + 14, Math.round(108 * q), 4, '#7cc0f4'); }
        if (painel) desenhaPainel(g, cena, tt);
      },
      sai() { para(); c.ctl.desligado = false; },
      depura: () => ({ ms2, painel, tanque, liberando }),   // (para os testes)
    };

    /* ---------------- os pinos: "?" amarelo (nova) · gota da cor da carga (carregada) · ✓ verde (resolvida) */
    function pino(g, q, tt) {
      const x = M.tx + q.m.x, y = M.ty + q.m.y - q.m.r - 8 + (q.estado === 'nova' && Math.sin(tt * 4 + q.m.id) > 0.5 ? -1 : 0);
      const cor = q.estado === 'nova' ? '#ffd166' : q.estado === 'carregada' ? A.CARGAS[q.carga][2] : q.estado === 'tratada' || (q.estado === 'resolvida' && q.m.tipo === 'alarme') ? '#7ee089' : '#b0a8b8';
      R(g, x - 5, y - 5, 11, 11, COR.contorno); R(g, x - 4, y - 4, 9, 9, cor); R(g, x - 4, y - 4, 9, 1, 'rgba(255,255,255,0.5)'); R(g, x, y + 6, 1, 4, COR.contorno);
      const k = COR.contorno;
      if (q.estado === 'nova') { for (const [a, b] of [[-1, -2], [0, -3], [1, -3], [2, -2], [2, -1], [1, 0], [0, 1], [0, 3]]) R(g, x + a, y + b, 1, 1, k); }
      else if (q.estado === 'carregada') { R(g, x, y - 2, 1, 1, k); R(g, x - 1, y - 1, 3, 1, k); R(g, x - 2, y, 5, 2, k); R(g, x - 1, y + 2, 3, 1, k); }
      else for (const [a, b] of [[-2, 0], [-1, 1], [0, 2], [1, 1], [2, 0], [3, -1], [3, -2]]) R(g, x + a - 1, y + b, 1, 1, k);
      // o anel do alcance quando o drone está em cima (Espaço inspeciona)
      if (q.estado === 'nova' && sobre() === q) { const n = 40; for (let i = 0; i < n; i += 2) { const an = (i / n) * Math.PI * 2 + tt; g.fillStyle = '#ffd166'; g.fillRect(Math.round(x + Math.cos(an) * (q.m.r + 3)), Math.round(M.ty + q.m.y + Math.sin(an) * (q.m.r + 3)), 1, 1); } }
    }
    // a lavoura sã no formato da mancha (a cura)
    const CURA = new Map();
    function cura(q) {
      let cv = CURA.get(q.m.id);
      if (!cv) {
        const m = q.m, s = m.r * 2 + 16, lav = C.lavoura(ms.cult, 2, M.tw, M.th);
        cv = document.createElement('canvas'); cv.width = cv.height = s; const g = cv.getContext('2d');
        g.drawImage(lav, m.x - m.r - 8, m.y - m.r - 8, s, s, 0, 0, s, s);
        const d = g.getImageData(0, 0, s, s);
        for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) if (!Mn.dentro(m, m.x - m.r - 8 + x, m.y - m.r - 8 + y) || ((x + y) % 2 && !Mn.dentro(Object.assign({}, m, { r: m.r - 3 }), m.x - m.r - 8 + x, m.y - m.r - 8 + y))) d.data[(y * s + x) * 4 + 3] = 0;
        g.putImageData(d, 0, 0); CURA.set(m.id, cv);
      }
      return cv;
    }

    /* ---------------- o painel desenhado (px da tela) */
    const foto = document.createElement('canvas'); foto.width = 112; foto.height = 80; const gf = foto.getContext('2d');
    function desenhaPainel(g, cena, tt) {
      const [cx, cy, cw, ch] = cena, k = painel.k, n = painel.fase === 'causa' ? 3 : 5;
      const esc = ch >= 240 && cw >= 420 ? 2 : 1, pw = 112 * esc, ph = 80 * esc, colW = Math.min(150, cw - pw - 34), bh = n === 3 ? 20 : 16, gap = 3;
      const W = pw + colW + 20, opH = n * bh + (n - 1) * gap, H = Math.max(ph, opH + 14) + 34 + (painel.resp && painel.fase === 'causa' ? 18 : 0), x = Math.round(cx + (cw - W) / 2), y = Math.round(cy + Math.max(26, (ch - H) / 2));
      g.globalAlpha = 0.5; R(g, cx, cy, cw, ch, '#07040c'); g.globalAlpha = 1;
      Bio.caixa(g, x, y, W, H, '#2c4258');
      escreve(g, painel.fase === 'causa' ? 'Foto da mancha · o que está acontecendo?' : 'Qual carga levar? (produtos fictícios)', x + 8, y + 7, COR.amarelo, { sombra: COR.contorno });
      // a foto (a careta da planta fica mais nervosa se a resposta for errada)
      Mn.foto(gf, 0, 0, 112, 80, ms.cult, k.m.tipo, { t: tt, var: k.m.var || (k.m.id % 4), nivel: painel.resp && !painel.resp.certo ? 2 : 0 });
      const fx = x + 8, fy = y + 22;
      R(g, fx - 1, fy - 1, pw + 2, ph + 2, COR.contorno); g.drawImage(foto, 0, 0, 112, 80, fx, fy, pw, ph);
      const ox = fx + pw + 8, oy = fy + Math.max(0, Math.round((ph - opH - 14) / 2));
      painel.ret = { op: (i) => [ox, oy + i * (bh + gap), colW, bh] };
      if (!painel.resp && !c.ctl.toqueTela) escreve(g, ['1', '2', '3', '4', '5'].slice(0, n).join(' · ') + ' no teclado', ox, oy + opH + 4, '#a8b8c8');
      // a explicação, embaixo de tudo
      if (painel.resp && painel.fase === 'causa') { const ex = EXPLICA[k.m.tipo === 'alarme' ? k.m.var || 'terra' : k.m.tipo]; Bio.quebra((painel.resp.certo ? 'Isso! ' : 'Não... ') + ex, W - 16, 1).slice(0, 2).forEach((s, i) => escreve(g, s, x + 8, fy + ph + 5 + i * 10, painel.resp.certo ? '#a8f0b0' : '#ffb0a0')); }
    }
    return e;
  };

  /* ================================================================ a nota da missão */
  Dr.Tratar.nota = function (M, r) {
    const P = CFG.PESO, todas = r.manchas, tratar = todas.filter((q) => q.tipo !== 'alarme');
    const diag = todas.filter((q) => q.causa === q.tipo).length / todas.length;
    const carga = todas.filter((q) => q.carga !== undefined && q.carga === CFG.CAUSAS[q.tipo].carga).length / todas.length;
    const cob = tratar.length ? tratar.reduce((s, q) => s + Math.min(1, q.cobre / AP.TRATADA), 0) / tratar.length : 1;
    const prec = Math.max(0, cob - r.abelhas * CFG.PERDE.abelha - r.vizinho * CFG.PERDE.vizinho);
    // economia: o trator passaria dose 1 no talhão inteiro; o drone gastou "total". O desperdício (fora das manchas) tira.
    const trator = (M.tw * M.th) / 16, econ = clamp(1 - r.total / trator, 0, 1), perde = r.total > 0 ? 1 - r.util / r.total : 0;
    const economia = clamp(econ * cob * (1 - Math.max(0, perde - CFG.PERDE.borda)), 0, 1);   // (a borda do jato sempre passa um pouco da mancha: até PERDE.borda é perdoado)
    const frac = (diag * P.diagnostico + carga * P.carga + prec * P.precisao + economia * P.economia) / 100;
    const est = CFG.ESTRELAS.filter((e) => frac >= e).length;
    return { diag, carga, prec, economia, frac, pontos: Math.round(frac * CFG.PONTOS), estrelas: est, economiaPct: econ, desperdicio: perde, cobertura: cob };
  };
})();
