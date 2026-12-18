/* Trivento Experience — AGRONOMIA · a etapa CONFERIR: alguns dias depois, de volta à lavoura.
     1. LUPA       toque nas 3 plantas marcadas: a lupa mostra o que aconteceu ali (praga indo para o céu de asinhas, a joaninha
                   a salvo ou não, a faixa que ficou sem calda, a praga que cresceu porque não foi controlada).
     2. CARÊNCIA   o calendário: a carência do produto cabe antes da colheita?
     3. TRÍPLICE LAVAGEM (só quem aplicou), 3 vezes: segure para pôr 1/4 de água no galão → sacuda (vai e vem) → despeje no
                   tanque. No fim, toque para furar o fundo: a embalagem volta para a revenda.
   Quem esperou confere com a lupa e marca a volta: no MIP a amostragem é semanal (1 semana é o certo). Números em Agro.CFG.CONFERIR. */
(function () {
  'use strict';
  const DL = window.DL, Agro = DL.Agro, Bio = DL.Bio, R = Bio.R, COR = Bio.COR, clamp = Bio.clamp;
  const escreve = (g, s, x, y, cor, o) => DL.MG.escreve(g, s, x, y, cor, o);
  const sorte = (a, b) => a + Math.random() * (b - a);

  Agro.Etapas.conferir = function (c) {
    const K = c.CFG.CONFERIR, TR = c.CFG.REACAO.TRANCO, op = c.op, rod = op.rodada, T = c.T, D = c.D, UI = Agro.UI, Arte = Agro.Arte, Bichos = Agro.Bichos;
    const aplicou = op.decisao === 'aplicar', pr = D.PRODUTOS[op.produto || T.certo], alvoOk = aplicou && pr.alvo.indexOf(rod.praga) >= 0;
    const cob = op.aplicacao ? op.aplicacao.cobertura : aplicou ? 0.8 : 0;
    // o que a lupa mostra em cada uma das 3 plantas
    const tipos = [0, 1, 2].map((i) => {
      if (!aplicou) return rod.esperar ? 'amigos' : 'viva';
      if (!alvoOk) return 'viva';
      if ((i === 1 && cob < 0.7) || (i === 2 && cob < 0.45)) return 'falha';
      return 'anjo';
    });
    const ruim = tipos.filter((k) => k === 'viva').length >= 2;
    const s = {
      fase: 'passa', t: 0, ft: 0, vistos: [-1, -1, -1], aberto: -1, fim: false, aperta: null,
      ciclo: 0, passo: 'encher', agua: 0, enche: false, sac: 0, arr: null, mexe: 0, vira: 0, furado: -1, notas: [], bolhas: [],
    };
    if (T.amigos.indexOf('abelha') >= 0) c.viu('abelha');
    // a volta ao talhão: amanhã (cedo demais), 1 semana (o certo, amostragem semanal), só na colheita (tarde demais)
    const VOLTA = [['Amanhã', 0.5, 'Cedo demais: a praga não muda num dia'], ['Em 1 semana', 1, 'Isso! Amostragem toda semana'], ['Na colheita', 0.15, 'Tarde: a praga pode passar do nível']];

    function geo() {
      const w = c.w(), h = c.h(), y = Math.round(h * 0.86);
      return { w, h, spots: [0.22, 0.5, 0.78].map((f) => [Math.round(w * f), y]), bolha: Math.round(Math.min(h * 0.42, w * 0.28)), by: Math.round(h * 0.8) };
    }
    const fase = (f) => { s.fase = f; s.ft = 0; };
    function revela(i, G) {
      if (s.vistos[i] >= 0) { s.aberto = i; return; }
      s.vistos[i] = 0; s.aberto = i;
      const [x, y] = G.spots[i], k = tipos[i], fy = y - G.bolha - 8;
      if (k === 'anjo') {
        c.som('anjo'); c.fala('Praga controlada!', x, fy, COR.verdeC);
        if (i === 0 && !pr.poupa) { c.fala('Ops... a joaninha também foi', x, fy + 12, '#ff9a78'); c.tranco(TR.inimigo * 0.6); }
      } else if (k === 'falha') { c.som('calma'); c.fala('Aqui a calda não chegou', x, fy, COR.amarelo); }
      else if (k === 'viva') { c.som('calma'); c.fala(aplicou ? 'Esse produto não pegou nela' : 'A praga cresceu...', x, fy, '#ff9a78'); c.tranco(TR.pressa); }
      else { c.som('plim'); c.fala('As joaninhas deram conta!', x, fy, COR.verdeC); }
    }
    function lavagemFeita() {
      const nota = s.notas.length ? s.notas.reduce((a, b) => a + b, 0) / s.notas.length : 1;
      s.fim = true;
      c.conclui({ precisao: 0.3 + 0.7 * nota, erro: 'Um quarto de água!' });
    }
    // o galão e o tanque da lavagem
    function lav(G) {
      const fw = Math.max(22, Math.round(G.h * 0.26)), fh = Math.round(fw * 1.45), fx = Math.round(G.w * 0.38 - fw / 2), fy = G.by - fh;
      const tw = Math.round(G.w * 0.22), th = Math.round(G.h * 0.4), tx = Math.round(G.w * 0.8 - tw / 2), ty = G.by - th;
      return { fw, fh, fx, fy, tw, th, tx, ty, gal: [fx - 6, fy - 6, fw + 12, fh + 12], tanque: [tx, ty, tw, th] };
    }

    return {
      get estado() { return s; },   // (para os testes)
      get sabia() { return aplicou ? null : 'No MIP a lavoura é amostrada toda semana: a praga abaixo do nível hoje pode passar dele em poucos dias.'; },
      get vista() { return s.fase === 'lavar' ? 'galpao' : 'proprio'; },
      get faz() {
        if (s.fase === 'passa') return 'Alguns dias depois...';
        if (s.fase === 'lupa' || s.fase === 'carencia') return 'Toque nas plantas marcadas para olhar com a lupa.';
        if (s.fase === 'agenda') return 'Abaixo do nível. Quando voltar para amostrar?';
        return { encher: 'Lavagem ' + (s.ciclo + 1) + '/3: segure para pôr 1/4 de água.', agitar: 'Sacuda o galão: vai e vem!', despejar: 'Toque no tanque para despejar a água.', furar: 'Agora fure o fundo: toque no galão.' }[s.passo];
      },
      update(dt) {
        if (s.fim) return;
        const G = geo(); s.t += dt; s.ft += dt;
        for (let i = s.bolhas.length - 1; i >= 0; i--) { const q = s.bolhas[i]; q.y -= 16 * dt; q.vida -= dt; if (q.vida <= 0) s.bolhas.splice(i, 1); }
        if (s.fase === 'passa') { if (s.ft > 1.9) fase('lupa'); return; }
        if (s.fase === 'lupa') {
          s.vistos.forEach((v, i) => { if (v >= 0) s.vistos[i] += dt; });
          if (s.vistos.every((v) => v > 1.2)) { if (aplicou) { fase('carencia'); const ok = pr.carencia <= T.colheita; c.fala('Carência ' + pr.carencia + ' dias · colheita em ' + T.colheita, G.w / 2, G.h * 0.2, ok ? COR.verdeC : '#ff9a78'); if (!ok) { c.fala('Não pode colher a tempo!', G.w / 2, G.h * 0.2 + 12, '#ff6b5e'); c.tranco(TR.decisao * 0.6); } else c.som('plim'); } else { s.aberto = -1; fase('agenda'); } }
          return;
        }
        if (s.fase === 'carencia') { if (s.ft > 2.2) fase('lavar'); return; }
        if (s.fase === 'agenda') return;
        // a lavagem
        s.mexe = Math.max(0, s.mexe - dt * 3);
        if (s.passo === 'encher' && s.enche) { s.agua = Math.min(1, s.agua + K.VAZAO * dt); if (Math.random() < 0.3) s.bolhas.push({ x: 0, y: 0, ox: sorte(-0.3, 0.3), vida: 0.5 }); }
        if (s.passo === 'despejar' && s.vira > 0) { s.vira += dt; s.agua = Math.max(0, s.agua - dt * 0.8); if (s.vira > 0.9) { s.vira = 0; s.agua = 0; s.ciclo++; s.passo = s.ciclo >= 3 ? 'furar' : 'encher'; c.som('plop'); } }
        if (s.furado >= 0) { s.furado += dt; if (s.furado > 1.4) lavagemFeita(); }
      },
      toque(tipo, x, y) {
        if (s.fim) return;
        const G = geo();
        if (s.fase === 'passa') { if (tipo === 'down' && s.ft > 0.6) fase('lupa'); return; }
        if (s.fase === 'agenda') {
          const rs = UI.fila(G.w, G.h, 3, 104), i = rs.findIndex((r) => UI.dentro(x, y, r));
          if (tipo === 'down') s.aperta = i;
          if (tipo === 'up') { if (i >= 0 && i === s.aperta) marca(i, G); s.aperta = null; }
          return;
        }
        if (s.fase === 'lupa' || s.fase === 'carencia') {
          if (tipo !== 'down') return;
          const i = G.spots.findIndex(([sx, sy]) => Math.abs(x - sx) < 26 && y > sy - 44 && y < sy + 14);
          if (i >= 0) revela(i, G); else s.aberto = -1;
          return;
        }
        const L = lav(G);
        if (s.passo === 'encher') {
          if (tipo === 'down') { s.enche = true; c.som('agua'); }
          else if ((tipo === 'up' || tipo === 'cancel') && s.enche) {
            s.enche = false;
            if (s.agua > 0.04) {
              const [a, b] = K.QUARTO, ok = s.agua >= a && s.agua <= b;
              s.notas.push(ok ? 1 : 0.55); c.fala(ok ? '1/4, certinho' : s.agua > b ? 'Água demais' : 'Pouca água', L.fx + L.fw / 2, L.fy - 8, ok ? COR.verdeC : COR.amarelo);
              s.passo = 'agitar'; s.sac = 0;
            }
          }
        } else if (s.passo === 'agitar') {
          if (tipo === 'down') s.arr = { ref: x, dir: 0 };
          else if (tipo === 'move' && s.arr) { const d = x - s.arr.ref; if (Math.abs(d) >= 8) { const dir = Math.sign(d); if (dir !== s.arr.dir) { s.arr.dir = dir; agita(L); } s.arr.ref = x; } }
          else s.arr = null;
        } else if (s.passo === 'despejar') {
          if (tipo === 'down' && s.vira <= 0 && (UI.dentro(x, y, L.tanque) || UI.dentro(x, y, L.gal))) { s.vira = 0.001; c.som('agua'); }
        } else if (s.passo === 'furar') {
          if (tipo === 'down' && s.furado < 0 && UI.dentro(x, y, L.gal)) { s.furado = 0; c.som('clack'); c.faisca(L.fx + L.fw / 2, L.fy + L.fh - 4, COR.branco, 8); c.fala('Furado! Volta para a revenda', L.fx + L.fw / 2, L.fy - 10, COR.verdeC); }
        }
      },
      tecla(ev) {
        const k = ev.key, G = geo();
        if (s.fase === 'lupa') { const n = parseInt(k, 10); if (n >= 1 && n <= 3) { revela(n - 1, G); return true; } return false; }
        if (s.fase === 'agenda') { const n = parseInt(k, 10); if (n >= 1 && n <= 3) { marca(n - 1, G); return true; } return false; }
        if (s.fase !== 'lavar') return false;
        const L = lav(G);
        if (s.passo === 'encher' && (k === ' ' || k === 'ArrowUp')) { s.enche = true; return true; }
        if (s.passo === 'agitar' && (k === 'ArrowLeft' || k === 'ArrowRight')) { agita(L); return true; }
        if (s.passo === 'despejar' && (k === 'Enter' || k === ' ') && s.vira <= 0) { s.vira = 0.001; return true; }
        if (s.passo === 'furar' && (k === 'Enter' || k === ' ') && s.furado < 0) { s.furado = 0; c.som('clack'); return true; }
        return false;
      },
      teclaSolta(ev) {
        if (s.fase === 'lavar' && s.passo === 'encher' && s.enche && (ev.key === ' ' || ev.key === 'ArrowUp')) this.toque('up', 0, 0);
      },
      solta() { s.enche = false; s.arr = null; },
      dica() {
        const G = geo();
        if (s.fase === 'lupa') { const i = s.vistos.findIndex((v) => v < 0); if (i < 0) return null; const [x, y] = G.spots[i]; return [[x, y - 14]]; }
        if (s.fase === 'agenda') { const r = UI.fila(G.w, G.h, 3, 104)[1]; return [[r[0] + r[2] / 2, r[1] + 10]]; }
        if (s.fase !== 'lavar') return null;
        const L = lav(G), cx = L.fx + L.fw / 2, cy = L.fy + L.fh / 2;
        if (s.passo === 'agitar') return [[cx - 24, cy], [cx + 24, cy], [cx - 24, cy], [cx + 24, cy]];
        if (s.passo === 'despejar') return [[L.tx + L.tw / 2, L.ty + 10]];
        return [[cx, cy]];
      },
      draw(g, w, h, t, acabou) {
        const G = geo();
        if (s.fase === 'lavar') return desenhaLavagem(g, G, t, acabou);
        c.lavoura(g, w, h, t, { murcha: ruim });
        // a passagem do tempo: escurece, o texto, e clareia
        if (s.fase === 'passa') {
          const k = s.ft < 0.4 ? s.ft / 0.4 : s.ft > 1.5 ? 1 - (s.ft - 1.5) / 0.4 : 1;
          g.fillStyle = 'rgba(18,14,24,' + (0.85 * clamp(k, 0, 1)) + ')'; g.fillRect(0, 0, w, h);
          g.globalAlpha = clamp(k, 0, 1);
          escreve(g, K.DIAS + ' dias depois...', w / 2, h / 2 - 8, COR.branco, { esc: 2, alinha: 'c' });
          g.globalAlpha = 1;
          return;
        }
        // as 3 plantas marcadas (o anel pulsa até ser vista) e a bolha da lupa
        G.spots.forEach(([x, y], i) => {
          const visto = s.vistos[i] >= 0, pula = visto ? 0 : Math.round(Math.abs(Math.sin(t * 4 + i)) * 4), ey = y - 44 - pula;
          // a sombrinha no chão, a lupa e o número (vista: o tique verde)
          g.fillStyle = 'rgba(27,20,34,0.35)'; g.fillRect(x - 7, y - 6, 14, 3);
          if (visto) UI.tique(g, x - 3, y - 36);
          else { Bio.Arte.icone(g, 'ag_lupa', x - 12, ey, 2); escreve(g, String(i + 1), x + 10, ey - 2, COR.amarelo, { contorno: COR.contorno }); }
        });
        if (s.aberto >= 0) bolha(g, G, s.aberto, t);
        if (s.fase === 'agenda') agenda(g, G, t, acabou);
      },
    };

    function marca(i, G) {
      if (s.fim) return;
      const nota = VOLTA[i][1];
      s.marcado = [1, 7, 13][i]; c.fala(VOLTA[i][2], G.w / 2, G.h * 0.78, nota >= 1 ? COR.verdeC : '#ff9a78'); c.som(nota >= 1 ? 'plim' : 'calma');
      if (nota < 0.3) c.tranco(TR.decisao * 0.5);
      s.fim = true; c.conclui({ precisao: nota, erro: 'Volte em 1 semana!' });
    }
    function agenda(g, G, t, acabou) {
      g.fillStyle = 'rgba(27,20,34,0.5)'; g.fillRect(0, 0, G.w, G.h);
      // o calendário de 2 semanas, com o dia de hoje
      const cw = Math.min(G.w - 20, 7 * 22 + 16), ch = 2 * 18 + 30, cx = Math.round(G.w / 2 - cw / 2), cy = Math.round(G.h * 0.12);
      Bio.caixa(g, cx, cy, cw, ch, COR.creme); R(g, cx + 2, cy + 2, cw - 4, 12, '#e04a3f');
      escreve(g, 'Monitoramento', cx + cw / 2, cy + 4, COR.branco, { alinha: 'c' });
      const q = Math.floor((cw - 16) / 7);
      for (let d = 0; d < 14; d++) {
        const x = cx + 8 + (d % 7) * q, y = cy + 18 + Math.floor(d / 7) * 18, hoje = d === 0;
        R(g, x, y, q - 2, 16, d === s.marcado ? COR.verdeC : hoje ? COR.amarelo : '#efe4c6'); escreve(g, String(d + 1), x + (q - 2) / 2, y + 4, COR.tinta, { alinha: 'c' });
      }
      if (acabou) return;
      UI.fila(G.w, G.h, 3, 104).forEach((r, i) => UI.botao(g, r, VOLTA[i][0], COR.creme, s.aperta === i));
      void t;
    }
    function agita(L) {
      s.sac++; s.mexe = 1; c.som('sacode');
      for (let i = 0; i < 3; i++) s.bolhas.push({ x: 0, y: 0, ox: sorte(-0.35, 0.35), vida: sorte(0.4, 0.8) });
      if (s.sac >= K.AGITA) { s.passo = 'despejar'; c.fala('Agitou bem!', L.fx + L.fw / 2, L.fy - 8, COR.verdeC); }
    }

    // a lupa: um quadro redondo em cima da planta, com o que aconteceu ali
    function bolha(g, G, i, t) {
      const [x, y] = G.spots[i], b = G.bolha, bx = clamp(Math.round(x - b / 2), 2, G.w - b - 2), by = Math.max(2, y - b - 30), k = tipos[i];
      R(g, x - 1, by + b, 3, y - 20 - by - b, '#4d5160');
      Bio.caixa(g, bx, by, b, b, '#f6ecd2');
      R(g, bx + 3, by + 3, b - 6, b - 6, ruim || k === 'viva' ? '#8a8a3a' : '#5f8f45');
      // a folha
      const cx = bx + b / 2, cy = by + b / 2, e = Math.max(0.5, Math.round((b / 70) * 4) / 4);
      for (let yy = -b * 0.3; yy < b * 0.3; yy++) { const ww = Math.round(Math.sqrt(Math.max(0, 1 - (yy / (b * 0.3)) ** 2)) * b * 0.36); R(g, Math.round(cx - ww), Math.round(cy + yy), ww * 2, 1, k === 'viva' ? '#9aa84a' : '#7cb543'); }
      R(g, Math.round(cx - b * 0.34), Math.round(cy), Math.round(b * 0.68), 1, '#4d8a35');
      if (k === 'viva') for (let j = 0; j < 5; j++) R(g, Math.round(cx - b * 0.2 + j * b * 0.09), Math.round(cy - b * 0.12 + ((j * 7) % 5) * 3), 3, 3, '#5f8f45'); // os furos
      const p = Bichos.POSE(); p.t = t; p.onda = t * 5; p.patas = t * 6;
      if (k === 'anjo') {
        p.anjo = 1; p.olho.ab = 0.1; p.boca = 'feliz';
        const sobe = (t * 10) % (b * 0.4);
        g.save(); g.beginPath(); g.rect(bx + 3, by + 3, b - 6, b - 6); g.clip();
        Bichos.desenha(g, rod.praga, p, e, cx, cy - sobe);
        const q = Bichos.POSE(); q.t = t;
        if (i === 0 && !pr.poupa) { q.anjo = 1; q.olho.ab = 0.1; q.boca = 'ops'; Bichos.desenha(g, 'joaninha', q, e * 0.8, cx + b * 0.22, cy + b * 0.25 - sobe * 0.6, true); }
        else { q.boca = 'feliz'; Bichos.desenha(g, 'joaninha', q, e * 0.8, cx + b * 0.22, cy + b * 0.25, true); }
        g.restore();
      } else if (k === 'falha' || k === 'viva') {
        p.boca = 'malandro'; p.sx = k === 'viva' ? 1.25 : 1; p.sy = k === 'viva' ? 1.2 : 1;
        Bichos.desenha(g, rod.praga, p, e, cx, cy);
      } else {
        const q = Bichos.POSE(); q.t = t; q.boca = 'feliz'; q.olho.grande = 1.2;
        p.boca = 'ops'; p.olho.grande = 1.3; p.sx = 0.8; p.sy = 0.8;
        Bichos.desenha(g, rod.praga, p, e * 0.8, cx - b * 0.15, cy + b * 0.1);
        Bichos.desenha(g, 'joaninha', q, e * 0.8, cx + b * 0.18, cy + b * 0.06, true);
        const v = Bichos.POSE(); v.t = t; v.asa = 1; Bichos.desenha(g, 'vespinha', v, e * 0.6, cx + b * 0.1, cy - b * 0.25);
      }
    }

    function desenhaLavagem(g, G, t, acabou) {
      const L = lav(G), w = G.w, h = G.h;
      R(g, 0, G.by, w, h - G.by, '#6e4428'); R(g, 0, G.by, w, 2, '#bf8a55'); R(g, 0, G.by + 2, w, 1, '#4a2c1c');
      // a torneira
      const tx = L.fx + Math.round(L.fw * 0.3);
      R(g, tx - 14, L.fy - 26, 18, 4, '#9fb0b4'); R(g, tx, L.fy - 26, 4, 10, '#9fb0b4'); R(g, tx - 16, L.fy - 30, 4, 10, '#6d7a84');
      if (s.passo === 'encher' && s.enche) for (let yy = L.fy - 16; yy < L.fy + 4; yy += 2) R(g, tx + 1, yy, 2, 2, '#9cc6ff');
      // o tanque do pulverizador (a água da lavagem volta para ele)
      R(g, L.tx - 1, L.ty - 1, L.tw + 2, L.th + 2, COR.contorno); R(g, L.tx, L.ty, L.tw, L.th, '#d9e2e4'); R(g, L.tx, L.ty, L.tw, 2, '#f4f8f8');
      R(g, L.tx + 4, L.ty - 4, L.tw - 8, 5, '#4d5160');
      escreve(g, 'Tanque', L.tx + L.tw / 2, L.ty + 6, COR.cinzaE, { alinha: 'c' });
      // o galão: sacode, vira para o tanque, ganha o furo
      const vira = s.vira > 0 ? clamp(s.vira / 0.35, 0, 1) * (s.vira > 0.7 ? clamp(1 - (s.vira - 0.7) / 0.2, 0, 1) : 1) : 0;
      const dx = Math.round(Math.sin(t * 40) * s.mexe * 3 + vira * (L.tx - L.fx - L.fw * 0.6)), dy = Math.round(-vira * L.fh * 0.5);
      Arte.frasco(g, L.fx + dx, L.fy + dy, L.fw, L.fh, pr, false);
      if (vira > 0.6) for (let yy = L.fy + dy + 6; yy < L.ty; yy += 2) R(g, L.fx + dx + 2 + ((yy >> 1) % 2), yy, 2, 2, '#9cc6ff');
      if (s.furado >= 0) { R(g, L.fx + dx + Math.round(L.fw / 2) - 2, L.fy + dy + L.fh - 5, 4, 3, COR.contorno); }
      // a régua do galão: quanto de água tem (a faixa verde é 1/4)
      const gx = L.fx + L.fw + 8, gy = L.fy + 4, gh = L.fh - 8, [a, b] = K.QUARTO;
      R(g, gx - 1, gy - 1, 7, gh + 2, COR.contorno); R(g, gx, gy, 5, gh, '#24303a');
      R(g, gx, gy + gh - Math.round(gh * b), 5, Math.round(gh * (b - a)), 'rgba(85,181,82,0.6)');
      const nv = Math.round(gh * s.agua); if (nv > 0) R(g, gx + 1, gy + gh - nv, 3, nv, '#9cc6ff');
      escreve(g, '1/4', gx + 8, gy + gh - Math.round(gh * (a + b) / 2) - 3, '#5dffa0', { contorno: COR.contorno });
      for (const q of s.bolhas) { const bx = L.fx + dx + L.fw / 2 + q.ox * L.fw, by2 = L.fy + dy + L.fh * 0.5 - (0.5 - q.vida) * 20; g.globalAlpha = clamp(q.vida * 2, 0, 1); R(g, Math.round(bx), Math.round(by2), 2, 2, '#ffffff'); }
      g.globalAlpha = 1;
      if (acabou) return;
      // as 3 lavagens
      for (let i = 0; i < 3; i++) { const on = i < s.ciclo; R(g, 8 + i * 12, 8, 9, 9, COR.contorno); R(g, 9 + i * 12, 9, 7, 7, on ? '#5dffa0' : '#4d5160'); }
      escreve(g, 'Tríplice lavagem', 46, 9, COR.branco, { contorno: COR.contorno });
    }
  };
})();
