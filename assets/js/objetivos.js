/* Trivento Experience — OBJETIVOS: o "!" que mostra para onde ir, do aeroporto até as atividades das salas.

   Não é um sistema de tarefas novo: cada "!" está ligado a uma tarefa que já existe e pergunta a ELA se terminou.
     · viagem      Confins (faixa → porta) → check-in → Portão 1 → carro no lago → porta da faculdade
     · faculdade   "!" na porta de cada sala com tarefa pendente; dentro dela, em cada atividade; com a sala
                   completa, na porta de saída (se ainda falta alguma coisa em outra sala)
     · DataLab     rack (servidor → switch → cabo/terminal) e as mesas de DL.DataLabADS.tasks()
   As tarefas das salas saem dos próprios itens do mapa (kind 'atividade-aula', 'minigame', 'minigame-eng'...):
   atividade nova numa sala ganha o "!" sozinha.

   Quem diz que terminou: DL.Desafios (contas), DL.MiniEng.Progresso, DL.DataLabADS, Bio.salvo, MG.melhor. O que
   não ficava salvo em lugar nenhum é avisado com DL.Objetivos.concluir('mg:<id>') e guardado aqui, por conta
   (localStorage 'venti-objetivos:<usuário>'), junto com a passagem comprada (não se perde ao recarregar).
   Minigame com várias fases: vencer a primeira já conta como tarefa feita (as outras são extras).

     DL.Objetivos.concluir(id)          marca e apaga o "!" na hora
     DL.Objetivos.feito(id)             → true/false
     DL.Objetivos.alvos(game)           → [{ id, x, y, z }] (px do mundo) do mapa atual
     DL.Objetivos.desenhar(g, sc, game) chamado pelo overlay do jogo (game.js)
   "Dicas de missão" desligadas nas Configurações escondem o "!" também. */
(function () {
  'use strict';
  const DL = window.DL, T = DL.T || 16;
  const BASE = 'venti-objetivos:';
  const lerJSON = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };

  /* ================================================================ o que fica salvo */
  let uid = null, E = null, versao = 0;
  const chave = () => BASE + (uid || 'local');
  const objeto = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  function normaliza(v) {
    v = objeto(v);
    const viagem = objeto(v.viagem), p = viagem.passagem, feitos = {};
    for (const k of Object.keys(objeto(v.feitos))) if (v.feitos[k]) feitos[k] = 1;
    return { feitos, viagem: {
      passagem: p && typeof p === 'object' && typeof p.assento === 'string' ? { assento: p.assento } : null,
      chegou: viagem.chegou === true } };
  }
  const estado = () => E || (E = normaliza(lerJSON(chave())));
  function grava() {
    versao++;
    try { localStorage.setItem(chave(), JSON.stringify(estado())); } catch (e) { /* sem localStorage: vale só nesta visita */ }
  }
  function trocaConta(id) {
    id = id || null;
    if (id === uid) return;
    // o que foi feito antes de a conta responder passa para ela (uma vez só)
    const antes = uid ? null : estado();
    uid = id; E = null; versao++;
    const agora = estado(), v = antes && antes.viagem;
    if (id && antes && (Object.keys(antes.feitos).length || v.passagem || v.chegou)) {
      Object.assign(agora.feitos, antes.feitos);
      agora.viagem.passagem = agora.viagem.passagem || v.passagem;
      agora.viagem.chegou = agora.viagem.chegou || v.chegou;
      grava();
      try { localStorage.removeItem(BASE + 'local'); } catch (e) { /* ok */ }
    }
  }
  if (DL.Supa && DL.Supa.pronto) Promise.resolve(DL.Supa.pronto).then((s) => {
    if (!s) return;
    trocaConta(s.user && s.user.id);
    if (s.client && s.client.auth && s.client.auth.onAuthStateChange)
      s.client.auth.onAuthStateChange((_ev, atual) => trocaConta(atual && atual.user && atual.user.id));
  }).catch(() => { /* offline: fica o 'local' */ });

  function concluir(id) {
    if (!id || estado().feitos[id]) return;
    estado().feitos[id] = 1;
    grava();
  }

  /* ================================================================ cada tarefa pergunta a quem já sabe */
  const algum = (o) => Object.keys(objeto(o)).some((k) => +o[k] > 0);
  const melhor = (id) => { const m = DL.MG && DL.MG.melhor && DL.MG.melhor(id); return !!(m && m.estrelas > 0); };
  const recorde = (id) => !!(DL.Desafios && DL.Desafios.recorde && DL.Desafios.recorde(id) > 0);
  const bio = (grupo) => { const s = DL.Bio && DL.Bio.salvo; return !!s && algum(s.le()[grupo]); };
  const tasksLab = () => (DL.DataLabADS && DL.DataLabADS.tasks ? DL.DataLabADS.tasks() : []);
  function taskFeita(t) { try { const p = t.progresso(); return !!p && p.total > 0 && p.feitas >= p.total; } catch (e) { return false; } }
  // só o que tem regra própria; os outros minigames usam o recorde (ranking ou deste aparelho)
  const PROPRIOS = {
    vet_pequenos: () => ['vet_pequenos', 'vet_grandes'].some((id) => recorde(id) || melhor(id)), // (a mesma mesa abre os dois)
    ads_fluxograma: () => algum(lerJSON('trivento-ads-fluxograma')),
    arq_lote: () => { const v = objeto(lerJSON('trivento-arq-lote')); return Array.isArray(v.notas) && v.notas.some((n) => n >= 50); },
    ads_phishing: () => recorde('ads_phishing'), // (perder todas as vidas também grava recorde local: ali quem avisa é o jogo)
    bio_emergencia: () => bio('emerg'),
    bio_microscopio: () => bio('laminas'),
    datalab: () => tasksLab().every(taskFeita),
  };
  function feito(id) {
    if (estado().feitos[id]) return true;
    const i = id.indexOf(':'), tipo = id.slice(0, i), n = id.slice(i + 1);
    if (tipo === 'conta') return !!(DL.Desafios && DL.Desafios.estado(n) !== 'aberto');
    if (tipo === 'eng') return !!(DL.MiniEng && DL.MiniEng.Progresso.vencidas(n) > 0);
    if (tipo === 'mg') return PROPRIOS[n] ? PROPRIOS[n]() : recorde(n) || melhor(n);
    return false;
  }

  /* ================================================================ que tarefa é este item do mapa? */
  const POR_ITEM = { 'BIO-MACA': 'mg:bio_emergencia', 'BIO-BANCADA': 'mg:bio_microscopio', 'ADS-PORTAL-DATALAB': 'mg:datalab', 'ADS-REDE': 'mg:ads_rede',
    'PROFESSOR-VOLEI': 'mg:volei', 'AULA-4-BOLA-FUTSAL': 'mg:volei' };
  function tarefaDe(e) {
    if (POR_ITEM[e.id]) return POR_ITEM[e.id];
    if (e.kind === 'atividade-aula' && e.atividadeId) return 'conta:' + e.atividadeId;
    if (e.kind === 'minigame' && e.minigameId) return 'mg:' + e.minigameId;
    if (e.kind === 'minigame-eng' && e.variant) return 'eng:' + e.variant;
    return null;
  }
  const tarefasDoMapa = (id) => {
    const m = DL.MAPS && DL.MAPS[id];
    return Array.from(new Set(((m && m.items) || []).map(tarefaDe).filter(Boolean)));
  };
  const salaPendente = (id) => tarefasDoMapa(id).some((t) => !feito(t));
  const salasPendentes = () => Object.keys(DL.MAPS || {}).filter((id) => /^faculdade-/.test(id) && salaPendente(id));

  /* ================================================================ onde o "!" fica (px do mundo) */
  const AJUSTE = { // z = altura; x/y = onde, quando o desenho não está no tile do item
    'BIO-MACA': { z: 66 }, 'BIO-BANCADA': { z: 66 }, 'PROFESSOR-VOLEI': { z: 36 }, BALCAO: { z: 46 }, PORTAO: { z: 48 },
    'rua-porta': { z: 44 }, // (por kind)
  };
  function alvoDe(e) {
    const a = AJUSTE[e.id] || AJUSTE[e.kind] || {}, r = e.isoRect;
    const porta = r && !e.host && /porta|^ap$/.test(e.kind || '');
    const px = e.px != null ? e.px : e.tx * T, py = e.py != null ? e.py : e.ty * T;
    let x = px + (e.tw || 1) * T / 2, y = py + (e.th || 1) * T / 2;
    if (porta) { x = (r[0] + r[2]) / 2; y = (r[1] + r[3]) / 2; }
    else if (e.mx != null) { x = e.mx; y = e.my; }
    return { id: e.id, x, y, z: a.z != null ? a.z : (e.isoH || 30) + 5 };
  }

  /* ================================================================ os objetivos de cada mapa → ids dos itens */
  const fase = (o) => (o && o.st) || {};
  const ROTEIRO = {
    'confins-entrada'() {
      const C = DL.ConfinsEntrada;
      if (estado().viagem.chegou) return [];
      // primeiro a faixa de pedestres, depois a porta do terminal
      if (C && !fase(C).atravessou) return [{ id: 'FAIXA', x: C.P.porta, y: C.L.CANT[0] * T, z: 8 }];
      return ['PORTA'];
    },
    aeroporto() {
      if (estado().viagem.chegou) return [];
      return [fase(DL.Aeroporto).passagem ? 'PORTAO' : 'BALCAO'];
    },
    lago: () => ['CARRO'],
    rua: () => (estado().feitos['viagem:faculdade'] && !salasPendentes().length ? [] : ['PORTA']),
    faculdade: (game) => game.world.items.filter((e) => e.kind === 'porta' && e.to && salaPendente(e.to)),
    'quadra-futsal': () => (feito('mg:volei') ? (salasPendentes().length ? ['VOLTAR-SALA-4'] : []) : ['PROFESSOR-VOLEI']),
    datalab(game) {
      const D = DL.DataLabADS, out = [];
      for (const t of tasksLab()) {
        if (taskFeita(t)) continue;
        if (!t.fixa) { out.push(D.NO_MAPA[t.mesa]); continue; }
        // o rack: pegar a peça na bancada → instalar → a outra peça → abrir o rack (cabo e terminal)
        const id = DL.DCSala ? DL.DCSala.ALUNO : 'RACK-01', rack = game.world.byId[id], un = (rack && rack.units) || [];
        const caixas = [['BOX-SERVER', 'server'], ['BOX-SWITCH', 'switch']];
        const naMao = caixas.some(([c, u]) => !game.world.byId[c] && !un.includes(u));
        const proxima = caixas.find(([c]) => game.world.byId[c]);
        out.push(!naMao && proxima ? proxima[0] : id);
      }
      // tudo feito: a porta de volta para a Sala 1 (só para quem veio de lá; senão ela leva ao site)
      if (!out.length && D && D.veio() && salasPendentes().length) out.push('PORTA-RUA');
      return out;
    },
  };
  function daSala(game) {
    const faltam = game.world.items.filter((e) => { const t = tarefaDe(e); return t && !feito(t); });
    return faltam.length || !salasPendentes().length ? faltam : ['PORTA'];
  }
  function calcula(game) {
    const id = game.map.id, f = ROTEIRO[id] || (/^faculdade-/.test(id) ? daSala : null);
    if (!f) return [];
    const out = [];
    for (const o of f(game)) {
      if (o && o.z != null && !o.kind) { out.push(o); continue; }
      const e = typeof o === 'string' ? game.world.byId[o] : o;
      // só onde dá para interagir agora (o próprio mapa responde: filme, embarque, porta fechada... = sem "!")
      if (e && game.map.useLabel && game.map.useLabel(game, e)) out.push(alvoDe(e));
    }
    return out;
  }

  // a conta toda é feita 4 vezes por segundo (ou na hora em que algo muda), não a cada quadro
  let cache = { game: null, mapa: null, t: -1, v: -1, lista: [] };
  function alvos(game) {
    if (!game || !game.map || !game.world) return [];
    const t = (game.scene && game.scene.t) || 0;
    if (cache.mundo !== game.world || cache.v !== versao || t < cache.t || t - cache.t > 0.25) {
      if (cache.mundo !== game.world) aoEntrar(game.map.id);
      cache = { mundo: game.world, t, v: versao, lista: calcula(game) };
    }
    return cache.lista;
  }
  function aoEntrar(mapa) {
    const E0 = estado(), naFac = /^(faculdade|datalab|quadra-futsal)/.test(mapa);
    if (!E0.viagem.chegou && (naFac || mapa === 'rua' || mapa === 'praca')) { E0.viagem.chegou = true; E0.viagem.passagem = null; grava(); }
    if (naFac) concluir('viagem:faculdade');
  }

  /* ================================================================ o desenho */
  const FORMA = ['.###.', '.###.', '.###.', '.###.', '.###.', '.###.', '..#..', '..#..', '.....', '.###.', '.###.'];
  const LW = 7, LH = 13;
  let arte = null;
  function pintaArte() {
    const c = DL.mk(LW, LH), g = c.getContext('2d');
    const poe = (cor, dx, dy) => { g.fillStyle = cor; FORMA.forEach((l, j) => { for (let i = 0; i < 5; i++) if (l[i] === '#') g.fillRect(i + 1 + dx, j + 1 + dy, 1, 1); }); };
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) poe('#2a1c08', dx, dy);
    poe('#ffc93c', 0, 0);
    g.fillStyle = '#fff3b0'; g.fillRect(2, 1, 1, 6); g.fillRect(2, 10, 1, 1);
    const h = DL.mk(32, 32), hg = h.getContext('2d'), gr = hg.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,205,70,0.55)'); gr.addColorStop(0.5, 'rgba(255,205,70,0.2)'); gr.addColorStop(1, 'rgba(255,205,70,0)');
    hg.fillStyle = gr; hg.fillRect(0, 0, 32, 32);
    return { c, h };
  }
  let mq = null;
  const parado = () => { if (!mq && window.matchMedia) mq = window.matchMedia('(prefers-reduced-motion: reduce)'); return !!(mq && mq.matches); };
  const temClasse = (el, c) => !!(el && el.classList && el.classList.contains(c));

  // os quadros fixos do HUD (px da tela): um "!" atrás deles não seria visto. Medidos 2 vezes por segundo.
  const HUD = ['mission', 'minimapa', 'controlsDock', 'perfilHudBtn'];
  let caixas = [], caixasT = -1;
  function medeHud(t) {
    if (caixasT >= 0 && t >= caixasT && t - caixasT < 0.5) return;
    caixasT = t; caixas = [];
    for (const id of HUD) {
      const el = document.getElementById(id), r = el && !el.hidden && el.getBoundingClientRect();
      if (r && r.width && r.height) caixas.push(r);
    }
  }
  const coberto = (X, Y, folga, dpr) => caixas.some((r) => X + folga > r.left * dpr && X - folga < r.right * dpr && Y + folga > r.top * dpr && Y - folga < r.bottom * dpr);

  function desenhar(g, sc, game) {
    const lista = alvos(game), d = document;
    if (!lista.length || !sc.iso || game.player.hidden) return;
    if (temClasse(d.body, 'in-cutscene') || temClasse(d.documentElement, 'a11y-sem-dicas')) return;
    if (!arte) arte = pintaArte();
    const cw = sc.canvas.width, ch = sc.canvas.height, S = sc.S, dpr = sc.dpr || 1;
    // de longe (zoom afastado, tela pequena) o "!" nunca fica menor que ~32 px da tela
    const k = Math.max(S, Math.ceil((32 * dpr) / LH)), w = LW * k, h = LH * k, t = sc.t || 0, calmo = parado();
    medeHud(t);
    const naTela = [];
    let longe = null;
    for (const a of lista) {
      const X = (a.x - a.y) * S - sc.ox, Y = ((a.x + a.y) / 2 - a.z) * S - sc.oy;
      if (X > w && X < cw - w && Y > h && Y < ch && !coberto(X, Y - h / 2, w, dpr)) { naTela.push([a, X, Y]); continue; }
      const dist = Math.hypot(a.x - game.player.x, a.y - game.player.y);
      if (!longe || dist < longe.dist) longe = { dist, X, Y };
    }
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    const exclama = (x, y, halo) => {
      const H = h * 2.2;
      g.globalAlpha = halo; g.drawImage(arte.h, x - H / 2, y - h / 2 - H / 2, H, H); g.globalAlpha = 1;
      g.drawImage(arte.c, Math.round(x - w / 2), Math.round(y - h), w, h);
    };
    for (const [a, X, Y] of naTela) {
      const f = a.x * 0.05 + a.y * 0.03; // (cada um no seu tempo)
      exclama(X, Y + (calmo ? 0 : Math.round(Math.sin(t * 3 + f) * 1.6) * S), calmo ? 0.8 : 0.75 + 0.25 * Math.sin(t * 3 + f));
    }
    // nenhum à vista: uma seta aponta o mais perto (numa elipse: longe dos cantos, onde ficam o minimapa e os botões)
    if (!naTela.length && longe) {
      const ang = Math.atan2(longe.Y - ch / 2, longe.X - cw / 2), c = Math.cos(ang), s = Math.sin(ang);
      const pulso = calmo ? 0 : Math.sin(t * 4) * 2 * S;
      let q = 1; // (quadro do HUD no caminho: a seta vem mais para perto do centro)
      while (q > 0.3 && coberto(cw / 2 + c * cw * 0.36 * q, ch / 2 + s * ch * 0.32 * q, h * 1.4, dpr)) q -= 0.05;
      const x = cw / 2 + c * (cw * 0.36 * q + pulso), y = ch / 2 + s * (ch * 0.32 * q + pulso);
      exclama(x, y + h / 2, 0.9);
      const r0 = h * 0.8, r1 = h * 1.25, l = h * 0.32;
      const ponta = (e) => {
        g.beginPath();
        g.moveTo(x + c * (r1 + e), y + s * (r1 + e));
        g.lineTo(x + c * (r0 - e) - s * (l + e), y + s * (r0 - e) + c * (l + e));
        g.lineTo(x + c * (r0 - e) + s * (l + e), y + s * (r0 - e) - c * (l + e));
        g.closePath(); g.fill();
      };
      g.fillStyle = '#2a1c08'; ponta(k);
      g.fillStyle = '#ffc93c'; ponta(0);
    }
    g.restore();
  }

  DL.Objetivos = {
    concluir, feito, alvos, desenhar, tarefaDe, tarefasDoMapa, salasPendentes,
    /* a passagem: fica salva até chegar à faculdade (recarregar no saguão ou no meio do voo não faz comprar de novo) */
    passagem: () => (estado().viagem.chegou ? null : estado().viagem.passagem),
    comprouPassagem(assento) { if (estado().viagem.chegou) return; estado().viagem.passagem = { assento: String(assento || '') }; grava(); },
    // "Reiniciar posição" (perfil): a viagem recomeça; as atividades feitas continuam feitas
    recomecarViagem() { estado().viagem = { passagem: null, chegou: false }; delete estado().feitos['viagem:faculdade']; grava(); },
  };
})();
