/* Trivento Experience — AGRONOMIA · ETAPA 1 · IDENTIFICAR (DL.Agro.Identificar). A lavoura na tela inteira, vista de cima. Os
   bichos andam, voam e saem de baixo das folhas. O jogador toca nas PRAGAS; os AMIGOS (joaninha, vespinha, abelha, crisopa)
   ficam em paz. Cada praga pega dá pontos e combo; tocar num amigo ou deixar uma praga sair da tela custa pontos. Acaba quando
   todas as pragas foram resolvidas ou o tempo acaba. Números em CFG.IDENTIFICAR e CFG.BICHO; textos em DADOS.CULTURAS.

     const e = Agro.Identificar(c)   c = { k, w(), h(), som(n, a), fala(s, x, y, cor), faisca(x, y, cor, n), tremer(f), hitstop(n), conclui(res) }
     e.update(dt) · e.draw(g, w, h, t) · e.hud(g, cena, t) · e.toque(tipo, x, y) · e.dica() · e.ativa · e.faz · e.sabia
   Tudo em px da lavoura (0..w, 0..h). */
(function () {
  'use strict';
  const DL = window.DL, Agro = DL.Agro, Bio = DL.Bio;
  const CFG = Agro.CFG, D = Agro.DADOS, I = Agro.Insetos, La = Agro.Lavoura;
  const R = Bio.R, COR = Bio.COR, clamp = Bio.clamp, larg = Bio.larg;
  const escreve = (g, s, x, y, cor, o) => DL.MG.escreve(g, s, x, y, cor, o);
  const rnd = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
  const giro = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
  const embaralha = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // a lavoura de cada plantação: distância entre as fileiras e entre as plantas (px)
  const GRADE = { soja: [26, 22], milho: [30, 26], caupi: [28, 24] };
  const FPS = { anda: 10, voa: 22, parado: 4, susto: 14, pego: 10, ofendida: 6 };
  const MARGEM = 14;

  Agro.Identificar = function (c) {
    const k = c.k, C = CFG.IDENTIFICAR, Q = C[k], B = CFG.BICHO, CU = D.CULTURAS[k], BE = D.BESTIARIO;
    const e = { nome: 'Identificar', faz: 'Toque só nas pragas. Os amigos ajudam: deixe em paz!', sabia: CU.sabia1, ativa: false };
    const bichos = [], voando = [];
    const st = { t: 0, resta: Q.tempo, nasceu: 0, achadas: 0, principais: 0, amigos: 0, escaparam: 0, combo: 0, comboT: 0, comboMax: 0,
      pontos: 0, vazios: 0, vistos: {}, ficha: null, mouse: null, fim: 0, proxNasce: 0.4, ultimoAviso: 99, mostraPontos: 0, sacode: [] };
    e.st = st;
    // a ordem das pragas: metade é a principal, a primeira é sempre ela (para a ficha aparecer cedo)
    const fila = [];
    const nP = Math.round(Q.pragas * C.PRINCIPAL);
    for (let i = 1; i < nP; i++) fila.push(CU.principal);
    for (let i = 0; fila.length < Q.pragas - 1; i++) fila.push(CU.outras[i % CU.outras.length]);
    embaralha(fila).unshift(CU.principal);
    const intervalo = (Q.tempo * 0.7) / Q.pragas;

    /* ---------------- a lavoura: o chão pronto num canvas e as plantas (cada uma balança 1 px de vez em quando) */
    let campo = null, plantas = [], tamanho = '';
    function monta(w, h) {
      if (tamanho === w + 'x' + h) return;
      tamanho = w + 'x' + h;
      campo = document.createElement('canvas'); campo.width = w; campo.height = h;
      const g = campo.getContext('2d'), tile = La.chao(k);
      for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) g.drawImage(tile, x, y);
      const [fy, fx] = GRADE[k];
      plantas = [];
      for (let lin = 0, y = Math.round(fy * 0.4); y < h + 14; lin++, y += fy) {
        for (let x = (lin % 2 ? fx / 2 : 0) - 6; x < w + 14; x += fx) {
          const est = k === 'milho' && Math.random() < 0.25 ? 1 : 2;
          plantas.push({ x: Math.round(x + rnd(-2, 2)), y: Math.round(y + rnd(-1.5, 1.5)), c: La.planta(k, est, Math.floor(Math.random() * 4), false), fase: Math.random() * TAU });
        }
      }
    }
    const plantaPerto = () => plantas.filter((p) => p.x > 24 && p.x < c.w() - 24 && p.y > 24 && p.y < c.h() - 34);

    /* ---------------- os bichos */
    function nasce(tipo, o) {
      o = o || {};
      const inf = BE[tipo], ii = I.INFO[tipo], w = c.w(), h = c.h(), praga = !!ii.praga, voa = !!ii.voa;
      let x, y, esconde = 0;
      if (o.x != null) { x = o.x; y = o.y; }
      else if (!o.borda && !voa && Math.random() < 0.55) { const L = plantaPerto(), p = L[Math.floor(Math.random() * L.length)] || { x: w / 2, y: h / 2 }; x = p.x + rnd(-3, 3); y = p.y + rnd(-3, 3); esconde = rnd(C.ESCONDE[0], C.ESCONDE[1]); }
      else {
        const lado = Math.floor(Math.random() * 4);
        x = lado === 0 ? -10 : lado === 1 ? w + 10 : rnd(30, w - 30); y = lado === 2 ? -10 : lado === 3 ? h + 10 : rnd(30, h - 40);
      }
      const b = { tipo, praga, principal: tipo === CU.principal, x, y, ang: Math.atan2(h / 2 - y, w / 2 - x) + rnd(-0.6, 0.6), v: inf.vel * (praga ? Q.vel : 1), voa,
        alt: voa && !o.pousado ? 1 : 0, anim: Math.random() * 10, alvo: null, troca: 0, esconde, vida: praga ? rnd(Q.fica[0], Q.fica[1]) : Infinity,
        saindo: false, r: Agro.Reacao.bicho(), ev: null, pausa: o.pousado ? rnd(0.5, 2) : 0, tam: ii.tam, medo: null, susto: 9, fora: 0, pulo: 0, seed: Math.random() * 10 };
      if (b.esconde) b.ang = Math.random() * TAU;
      if (!praga) st.vistos[tipo] = 1;   // (o Bestiário: os amigos que apareceram e as pragas que você pegou)
      novoAlvo(b);
      bichos.push(b);
      return b;
    }
    function novoAlvo(b) {
      const w = c.w(), h = c.h();
      if (b.voa && Math.random() < 0.45) { const L = plantaPerto(), p = L[Math.floor(Math.random() * L.length)]; if (p) { b.alvo = [p.x + rnd(-4, 4), p.y + rnd(-4, 4)]; b.vaiPousar = true; b.troca = 8; return; } }
      b.vaiPousar = false;
      const d = b.voa ? rnd(40, 110) : rnd(18, 60), a = b.ang + rnd(-1.4, 1.4);
      b.alvo = [clamp(b.x + Math.cos(a) * d, MARGEM + 6, w - MARGEM - 6), clamp(b.y + Math.sin(a) * d, MARGEM + 6, h - MARGEM - 14)];
      b.troca = rnd(2.5, 6);
    }
    const vivas = () => bichos.filter((b) => b.praga && !b.ev).length;
    const naTela = (b, m) => b.x > -m && b.y > -m && b.x < c.w() + m && b.y < c.h() + m;

    // os amigos já estão lá quando a etapa começa (uns andando, uns pousados)
    for (let i = 0; i < Q.amigos; i++) { const t = CU.amigos[i % CU.amigos.length]; nasce(t, { x: rnd(40, Math.max(60, c.w() - 40)), y: rnd(30, Math.max(50, c.h() - 50)), pousado: Math.random() < 0.6 }); }

    function nascePraga() {
      const tipo = fila[st.nasceu]; if (!tipo) return;
      // o pulgão vem em turminha (cada um conta)
      const turma = tipo === 'pulgao' ? Math.min(3, Q.pragas - st.nasceu, 1 + Math.floor(Math.random() * 3)) : 1;
      const b = nasce(tipo); st.nasceu++;
      for (let i = 1; i < turma; i++) { const o = nasce('pulgao', { x: b.x + rnd(-9, 9), y: b.y + rnd(-9, 9) }); o.esconde = b.esconde + i * 0.3; o.ang = b.ang; st.nasceu++; }
    }

    /* ---------------- o movimento de cada bicho (o nível da reação manda) */
    function move(b, dt) {
      const w = c.w(), h = c.h();
      b.r.update(dt);
      for (const ev of b.r.eventos()) {
        if (ev === 'susto') { b.susto = 0; if (b.voa && !b.alt) b.decola = 1; }
        if (ev === 'panico') { b.susto = 0; if (b.voa) b.decola = 1; c.som('zumbido'); }
      }
      b.susto += dt;
      if (b.ev) { b.ev.t += dt; b.anim += dt * FPS[b.ev.tipo]; return; }
      if (b.esconde > 0) { b.esconde -= dt; b.anim += dt * FPS.parado; return; }
      const n = b.r.nivel;
      if (b.praga && !b.saindo) { b.vida -= dt; if (b.vida <= 0) { b.saindo = true; const ds = [b.x, w - b.x, b.y, h - b.y], m = ds.indexOf(Math.min(...ds)); b.alvo = [[-30, b.y], [w + 30, b.y], [b.x, -30], [b.x, h + 30]][m]; } }
      // decolar e pousar (quem voa)
      if (b.voa) { const quer = b.decola || n >= 2 || b.pausa <= 0 ? 1 : 0; b.alt = clamp(b.alt + (quer ? 3 : -2.5) * dt, 0, 1); if (b.alt >= 1) b.decola = 0; }
      // para onde vai
      let alvo = b.alvo, vel = b.v * B.CORRE[n];
      if (n >= 2 && b.medo) { const a = Math.atan2(b.y - b.medo[1], b.x - b.medo[0]); alvo = [b.x + Math.cos(a) * 80, b.y + Math.sin(a) * 80]; }
      else if (n === 1) vel = 0;
      else if (b.pausa > 0 && !b.saindo) { b.pausa -= dt; vel = 0; if (b.voa && b.alt > 0.05) vel = b.v * 0.5; }
      else if (!b.saindo) {
        b.troca -= dt;
        const d = Math.hypot(alvo[0] - b.x, alvo[1] - b.y);
        if (d < 4 || b.troca <= 0) {
          if (b.vaiPousar || (!b.voa && Math.random() < 0.5)) b.pausa = b.voa ? rnd(1.6, 4) : rnd(0.6, 2.2);
          novoAlvo(b); alvo = b.alvo;
        }
      }
      if (b.voa && b.alt < 0.95 && n < 2 && !b.saindo) vel = b.alt < 0.1 ? 0 : vel;
      // a cigarrinha anda aos pulos
      if (I.INFO[b.tipo].pula) { b.pulo -= dt; if (b.pulo < -rnd(0.7, 1.6)) b.pulo = 0.32; vel = b.pulo > 0 ? vel * 3.2 : 0; }
      if (vel > 0) {
        const quer = Math.atan2(alvo[1] - b.y, alvo[0] - b.x), vira = (b.voa ? 5 : 3.2) * dt * (n >= 2 ? 2 : 1);
        b.ang += clamp(giro(b.ang, quer), -vira, vira);
        if (b.voa && b.alt > 0.5) b.ang += Math.sin(st.t * 6 + b.seed) * 1.6 * dt;
        b.x += Math.cos(b.ang) * vel * dt; b.y += Math.sin(b.ang) * vel * dt;
      } else if (n === 1 && st.mouse) {
        // desconfiado: vira devagar para o cursor
        const quer = Math.atan2(st.mouse[1] - b.y, st.mouse[0] - b.x); b.ang += clamp(giro(b.ang, quer), -1.5 * dt, 1.5 * dt);
      }
      const est = estadoDe(b);
      b.anim += dt * FPS[est] * (est === 'anda' ? clamp(vel / Math.max(1, b.v), 0.6, 2) : 1);
      // saiu da tela
      if (!naTela(b, 16)) {
        if (b.praga && (b.saindo || n >= 2)) { escapou(b); return; }
        if (!b.praga) { if (b.fora <= 0) b.fora = rnd(2.5, 4.5); }
        else { b.x = clamp(b.x, -14, w + 14); b.y = clamp(b.y, -14, h + 14); novoAlvo(b); }
      }
      if (b.fora > 0) { b.fora -= dt; if (b.fora <= 0) { const o = nasce(b.tipo, { borda: true }); o.r = b.r; bichos.splice(bichos.indexOf(b), 1); } }
    }
    function estadoDe(b) {
      if (b.ev) return b.ev.tipo;
      if (b.esconde > 0) return 'parado';
      if (b.susto < 0.3 && b.r.nivel >= 2) return 'susto';
      if (b.voa && b.alt > 0.4) return 'voa';
      if (I.INFO[b.tipo].pula && b.pulo > 0) return 'anda';
      return b.pausa > 0 || b.r.nivel === 1 ? 'parado' : 'anda';
    }
    function escapou(b) {
      bichos.splice(bichos.indexOf(b), 1);
      st.escaparam++; st.pontos += C.PONTOS.escapou; st.combo = 0;
      c.som('ag_escapou'); c.fala('Escapou!', clamp(b.x, 30, c.w() - 30), clamp(b.y, 20, c.h() - 20), '#ff9a78');
    }

    /* ---------------- o toque */
    const raio = (b) => Math.max(b.tam * 0.45 + C.RAIO, C.DEDO / (Bio.K || 1)) * (b.esconde > 0 ? 0.75 : 1);
    function acha(x, y) {
      let melhor = null, dm = Infinity;
      for (const b of bichos) {
        if (b.ev || b.fora > 0) continue;
        const by = b.y - (b.voa ? b.alt * 4 : 0), d = Math.hypot(b.x - x, by - y) / raio(b);
        if (d < 1 && d < dm) { dm = d; melhor = b; }
      }
      return melhor;
    }
    function assusta(x, y, raioS, forca, menos) {
      for (const b of bichos) { if (b === menos || b.ev) continue; const d = Math.hypot(b.x - x, b.y - y); if (d < raioS) { b.r.sobe(forca * (1 - d / raioS) + 6); b.medo = [x, y]; } }
    }
    function pega(b) {
      b.ev = { tipo: 'pego', t: 0 };
      st.achadas++; if (b.principal) st.principais++; st.vistos[b.tipo] = 1;
      st.combo = Math.min(C.PONTOS.comboMax, st.combo + 1); st.comboT = C.PONTOS.comboDura; st.comboMax = Math.max(st.comboMax, st.combo);
      const p = (b.principal ? C.PONTOS.principal : C.PONTOS.praga) * st.combo;
      st.pontos += p;
      c.som('ag_pega', st.combo); if (st.combo >= 2) c.som('ag_combo');
      c.fala('+' + p + (st.combo >= 2 ? '  x' + st.combo : ''), b.x, b.y - 12, st.combo >= 3 ? COR.amarelo : COR.branco);
      c.faisca(b.x, b.y, b.principal ? COR.amarelo : '#bff59a', b.principal ? 16 : 10);
      if (b.principal) c.hitstop(2);
      assusta(b.x, b.y, B.VIZINHO_RAIO, B.VIZINHO, b);
      if (b.principal && !st.ficha) { st.ficha = { t: 0, tipo: b.tipo }; c.som('ag_ficha'); }
      sacode(b.x, b.y);
    }
    function ofende(b) {
      b.ev = { tipo: 'ofendida', t: 0, fala: BE[b.tipo].fala[Math.floor(Math.random() * BE[b.tipo].fala.length)] };
      st.amigos++; st.pontos += C.PONTOS.amigo; st.combo = 0;
      c.som('ag_ofende'); c.tremer(0.1);
      c.fala(String(C.PONTOS.amigo), b.x, b.y - 14, '#ff6b5e');
      assusta(b.x, b.y, B.VIZINHO_RAIO, B.VIZINHO, b);
    }
    function sacode(x, y) { for (const p of plantas) if (Math.abs(p.x - x) < 22 && Math.abs(p.y - y) < 22) p.sacode = 0.35; }

    e.toque = function (tipo, x, y) {
      if (tipo === 'move' || tipo === 'down') st.mouse = [x, y];
      if (tipo === 'cancel') st.mouse = null;
      if (tipo !== 'down' || !e.ativa || st.fim) return;
      const b = acha(x, y);
      if (!b) { st.vazios++; c.som('ag_vazio'); c.faisca(x, y, '#d8c49a', 4); assusta(x, y, B.VAZIO_RAIO, B.VAZIO); sacode(x, y); return; }
      if (b.praga) pega(b); else ofende(b);
    };

    /* ---------------- o tempo */
    e.update = function (dt) {
      if (!e.ativa) return;
      monta(c.w(), c.h());
      st.t += dt;
      if (!st.fim) {
        st.resta = Math.max(0, st.resta - dt);
        if (st.resta <= 10 && Math.ceil(st.resta) !== st.ultimoAviso && st.resta > 0) { st.ultimoAviso = Math.ceil(st.resta); if (st.ultimoAviso <= 3) c.som('tic'); }
        st.proxNasce -= dt;
        if (st.proxNasce <= 0 && st.nasceu < Q.pragas && vivas() < Q.juntas) { nascePraga(); st.proxNasce = intervalo * rnd(0.7, 1.2); }
        // todas resolvidas, ou o tempo acabou
        if ((st.nasceu >= Q.pragas && vivas() === 0 && !bichos.some((b) => b.ev && b.praga)) || st.resta <= 0) { st.fim = 0.01; c.som('ag_apito'); }
      } else if ((st.fim += dt) > 0.9 && !st.concluiu) { st.concluiu = true; c.conclui(resultado()); }
      if (st.comboT > 0 && (st.comboT -= dt) <= 0) st.combo = 0;
      // o cursor perto deixa o bicho desconfiado (e, se ficar muito, assustado)
      if (st.mouse) for (const b of bichos) { if (b.ev || b.esconde > 0) continue; const d = Math.hypot(b.x - st.mouse[0], b.y - st.mouse[1]); if (d < B.PERTO_RAIO) { b.r.sobe(B.PERTO * dt * (1 - d / B.PERTO_RAIO)); if (!b.medo || b.r.nivel < 2) b.medo = st.mouse.slice(); } }
      for (const b of bichos.slice()) {
        move(b, dt);
        if (b.ev && b.ev.tipo === 'pego' && b.ev.t > 0.32) { bichos.splice(bichos.indexOf(b), 1); voando.push({ tipo: b.tipo, x: b.x, y: b.y, t: 0, dir: Math.round(b.ang / (Math.PI / 8)) & 15 }); }
        if (b.ev && b.ev.tipo === 'ofendida' && b.ev.t > 1.5) { b.ev = null; b.r.sobe(B.TOCADO); b.medo = [b.x + rnd(-5, 5), b.y + 10]; b.decola = 1; }
      }
      for (const v of voando.slice()) if ((v.t += dt) > 0.55) voando.splice(voando.indexOf(v), 1);
      for (const p of plantas) if (p.sacode > 0) p.sacode -= dt;
      if (st.ficha) st.ficha.t += dt;
      st.mostraPontos += (st.pontos - st.mostraPontos) * Math.min(1, dt * 8);
    };
    function resultado() {
      const total = Math.max(1, st.nasceu), prec = clamp(st.achadas / total - st.amigos * 0.08, 0, 1);
      return { etapa: 'identificar', achadas: st.achadas, total: st.nasceu, principais: st.principais, amigos: st.amigos, escaparam: st.escaparam + vivas(),
        comboMax: st.comboMax, vistos: Object.keys(st.vistos), pontos: Math.max(0, st.pontos), precisao: prec, estrelas: C.ESTRELAS.filter((v) => prec >= v).length, tempo: Q.tempo - st.resta };
    }
    e.resultado = resultado;

    /* ---------------- o desenho */
    const sombra = (g, x, y, r) => { g.fillStyle = 'rgba(20,14,10,0.28)'; g.fillRect(Math.round(x - r), Math.round(y), r * 2, 2); g.fillRect(Math.round(x - r + 1), Math.round(y - 1), r * 2 - 2, 4); };
    function pose(b) {
      const est = estadoDe(b);
      return { estado: est, f: Math.floor(b.anim), nivel: b.ev ? 0 : b.r.nivel, dir: Math.round(b.ang / (Math.PI / 8)) & 15 };
    }
    function desenhaBicho(g, b) {
      const sobe = b.voa ? Math.round(b.alt * 4) : 0, pul = I.INFO[b.tipo].pula && b.pulo > 0 ? Math.round(Math.sin((b.pulo / 0.32) * Math.PI) * 4) : 0;
      if (sobe || pul) sombra(g, b.x, b.y + 3, Math.max(2, Math.round(b.tam * 0.18)));
      I.desenha(g, b.tipo, pose(b), b.x, b.y - sobe - pul);
    }
    e.draw = function (g, w, h, t) {
      monta(w, h);
      g.drawImage(campo, 0, 0);
      // quem está escondido fica embaixo das folhas
      for (const b of bichos) if (b.esconde > 0 && !b.fora) I.desenha(g, b.tipo, pose(b), b.x + (Math.floor(t * 6 + b.seed) % 5 === 0 ? 1 : 0), b.y);
      for (const p of plantas) {
        const bal = p.sacode > 0 ? (Math.floor(p.sacode * 30) % 2 ? 1 : -1) : Math.sin(t * 1.3 + p.fase + p.x * 0.02) > 0.86 ? 1 : 0;
        g.drawImage(p.c, p.x - 20 + bal, p.y - 20);
      }
      // os do chão primeiro, depois os que voam
      for (const b of bichos) if (!(b.esconde > 0) && !b.fora && !(b.voa && b.alt > 0.3)) desenhaBicho(g, b);
      for (const b of bichos) if (!(b.esconde > 0) && !b.fora && b.voa && b.alt > 0.3) desenhaBicho(g, b);
      // o balão do amigo ofendido
      for (const b of bichos) if (b.ev && b.ev.tipo === 'ofendida') balao(g, b.ev.fala, b.x, b.y - 16, w);
      // o bicho pego subindo até o contador (embaixo, à esquerda)
      for (const v of voando) {
        const q = clamp(v.t / 0.55, 0, 1), x = v.x + (16 - v.x) * q * q, y = v.y + (h - 12 - v.y) * q - Math.sin(q * Math.PI) * 24;
        I.desenha(g, v.tipo, { estado: 'pego', f: Math.floor(v.t * 10), dir: v.dir }, x, y);
      }
    };
    function balao(g, s, x, y, w) {
      const lw = larg(s, 1) + 8, bx = Math.round(clamp(x - lw / 2, 2, w - lw - 2)), by = Math.round(Math.max(2, y - 14));
      R(g, bx, by, lw, 13, COR.contorno); R(g, bx + 1, by + 1, lw - 2, 11, COR.branco);
      R(g, Math.round(x) - 1, by + 13, 3, 1, COR.contorno); R(g, Math.round(x), by + 12, 1, 2, COR.branco); R(g, Math.round(x), by + 14, 1, 1, COR.contorno);
      escreve(g, s, bx + 4, by + 3, COR.tinta);
    }

    /* ---------------- o HUD (em px da tela; cena = [x, y, w, h] da lavoura) */
    e.hud = function (g, cena, t) {
      const [cx, cy, cw, ch] = cena;
      // o tempo: uma barra fina em cima, que fica vermelha no fim
      const k2 = st.resta / Q.tempo, cor = k2 > 0.4 ? '#5dd47a' : k2 > 0.15 ? COR.amarelo : '#ff6b5e';
      R(g, cx, cy, cw, 3, 'rgba(20,14,26,0.7)'); R(g, cx, cy, Math.round(cw * k2), 3, cor); R(g, cx, cy, Math.round(cw * k2), 1, 'rgba(255,255,255,0.5)');
      const seg = Math.ceil(st.resta), pisca = st.resta <= 10 && Math.floor(t * 4) % 2;
      escreve(g, Math.floor(seg / 60) + ':' + String(seg % 60).padStart(2, '0'), cx + cw - 4, cy + 6, pisca ? '#ff6b5e' : COR.branco, { alinha: 'd', contorno: COR.contorno });
      // o contador: a praga principal, quantas achou e o combo
      const px = cx + 3, py = cy + ch - 24, pw = 98;
      g.fillStyle = 'rgba(20,14,26,0.78)'; g.fillRect(px, py, pw, 21); R(g, px, py, pw, 1, '#5dd47a');
      g.save(); g.beginPath(); g.rect(px, py, 28, 21); g.clip();
      // (o bicho comprido mostra a frente, com a cara)
      I.desenha(g, CU.principal, { estado: 'parado', f: Math.floor(t * 3), dir: 0 }, px + 14 - Math.max(0, Math.round((I.INFO[CU.principal].tam - 24) / 2)), py + 11);
      g.restore();
      escreve(g, st.achadas + '/' + Q.pragas + ' pragas', px + 30, py + 3, COR.branco);
      escreve(g, String(Math.round(st.mostraPontos)) + ' pts', px + 30, py + 12, COR.amarelo);
      if (st.combo >= 2) { escreve(g, 'x' + st.combo, px + pw - 3, py + 12, st.combo >= 4 ? '#ff9a3a' : COR.amarelo, { alinha: 'd' }); R(g, px + 1, py + 20, Math.round((pw - 2) * st.comboT / C.PONTOS.comboDura), 1, COR.amarelo); }
      // a legenda do começo: quem é praga e quem é amigo
      if (st.t < C.LEGENDA) legenda(g, cena, clamp(Math.min(st.t / 0.3, (C.LEGENDA - st.t) / 0.4), 0, 1), t);
      // a ficha da praga principal (na primeira vez que pega)
      if (st.ficha && st.ficha.t < C.FICHA) ficha(g, cena, clamp(Math.min(st.ficha.t / 0.25, (C.FICHA - st.ficha.t) / 0.3), 0, 1), t);
    };
    function legenda(g, cena, a, t) {
      const [cx, cy, cw, ch] = cena, pr = [CU.principal].concat(CU.outras), am = CU.amigos, passo = 32;
      const lado = (lista) => 40 + lista.length * passo, dois = lado(pr) + lado(am) + 10 <= cw - 8;
      const lw = dois ? lado(pr) + lado(am) + 10 : Math.max(lado(pr), lado(am)) + 6, lh = dois ? 30 : 58, x0 = cx + Math.round((cw - lw) / 2), y0 = cy + ch - lh - 28 + Math.round((1 - a) * 12);
      g.globalAlpha = a;
      g.fillStyle = 'rgba(20,14,26,0.82)'; g.fillRect(x0, y0, lw, lh);
      const linha = (lista, nome, cor, x, y) => {
        R(g, x, y + 1, 36, 26, cor === '#ff6b5e' ? 'rgba(255,107,94,0.16)' : 'rgba(93,212,122,0.16)');
        escreve(g, nome, x + 18, y + 10, cor, { alinha: 'c' });
        lista.forEach((tp, i) => { g.save(); g.beginPath(); g.rect(x + 38 + i * passo, y, passo, 28); g.clip(); I.desenha(g, tp, { estado: 'parado', f: Math.floor(t * 4 + i), dir: 0 }, x + 38 + i * passo + passo / 2, y + 14); g.restore(); });
      };
      linha(pr, 'PRAGA', '#ff6b5e', x0 + 3, y0 + 1);
      if (dois) linha(am, 'AMIGO', '#5dd47a', x0 + 3 + lado(pr) + 10, y0 + 1); else linha(am, 'AMIGO', '#5dd47a', x0 + 3, y0 + 29);
      g.globalAlpha = 1;
    }
    function ficha(g, cena, a, t) {
      // (na tela estreita a frase quebra em 2 linhas; o cartão fica abaixo do relógio)
      const [cx, cy, cw] = cena, b = BE[st.ficha.tipo], fw = Math.min(cw - 10, Math.max(larg(b.ficha, 1), larg(b.nome, 1)) + 46), L = Bio.quebra(b.ficha, fw - 44, 1).slice(0, 2);
      const fh = 21 + L.length * 9, x0 = cx + Math.round((cw - fw) / 2), y0 = cy + 16 - Math.round((1 - a) * (fh + 18));
      Bio.caixa(g, x0, y0, fw, fh, COR.creme);
      g.save(); g.beginPath(); g.rect(x0 + 2, y0 + 2, 36, fh - 4); g.clip();
      I.desenha(g, st.ficha.tipo, { estado: 'parado', f: Math.floor(t * 4), dir: 0 }, x0 + 20, y0 + Math.round(fh / 2));
      g.restore();
      escreve(g, b.nome, x0 + 40, y0 + 5, COR.azulE);
      L.forEach((ln, i) => escreve(g, ln, x0 + 40, y0 + 16 + i * 9, COR.tinta));
    }
    // a mãozinha da primeira vez: em cima da primeira praga que estiver à vista
    e.dica = function () { const b = bichos.find((q) => q.praga && !q.ev && !(q.esconde > 0) && naTela(q, -10)); return b ? [[b.x, b.y]] : null; };
    e.cursor = () => (st.mouse && acha(st.mouse[0], st.mouse[1]) ? 'pointer' : 'crosshair');
    e.bichos = bichos;   // (para os testes)
    e.pega = (b) => (b.praga ? pega(b) : ofende(b));
    return e;
  };
})();
