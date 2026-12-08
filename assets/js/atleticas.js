/* Trivento Experience — as ATLÉTICAS (clãs dos alunos).
   Cada atlética tem nome, mascote, lema, cores, bandeirão e camisa oficial. O aluno se filia a uma
   (no Espaço das Atléticas da Praça Jovem: maps/praca-atleticas.js) e ganha a camisa, que pode vestir ou guardar.

   ATENÇÃO: as quatro atléticas abaixo são FICTÍCIAS e provisórias (nomes, bandeirões e camisas).
   Para pôr as reais, troque o CATALOGO: ids novos invalidam as filiações antigas (o jogador volta a "sem atlética").

   A filiação fica em user_metadata da conta (atletica, camisa), como a tag acadêmica (academico.js), e num cache
   local preso à conta. Vai no Presence (online/realtimeManager.js), então os outros veem a camisa vestida.
   Nada daqui é permissão: é só identidade visual. */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  const KEY = 'trivento-atletica';

  // o mascote em pixel art (13 x 12): '.' vazio, as outras letras são as cores de "paleta"
  const CATALOGO = Object.freeze([
    {
      id: 'furia', nome: 'Fúria', mascote: 'Lobo', lema: 'Ninguém caça sozinho.',
      cores: { fundo: '#b3202a', borda: '#15151b', texto: '#ffffff', claro: '#e8505a' },
      camisa: { cor: '#1c1c22', faixa: '#d32f2f', gola: '#d32f2f', numero: '#ffffff' },
      paleta: { d: '#2a2d36', g: '#8a93a3', w: '#e8ecf2', e: '#ffd23f', n: '#111114' },
      emblema: ['d...........d', 'dd.........dd', 'dgd.......dgd', 'dggd.....dggd', 'dgggdddddgggd', 'dgggggggggggd',
        'dggeegggeeggd', 'dgggggggggggd', '.dggwwwwwggd.', '..dgwwnwwgd..', '...dwwwwwd...', '....ddddd....'],
    },
    {
      id: 'mare', nome: 'Maré', mascote: 'Tubarão', lema: 'Juntos somos onda.',
      cores: { fundo: '#1e5bb8', borda: '#f2f6fb', texto: '#ffffff', claro: '#5a9cf0' },
      camisa: { cor: '#2563c4', faixa: '#ffffff', gola: '#ffffff', numero: '#ffffff' },
      paleta: { d: '#0d2a55', b: '#4a8ae0', w: '#eef4fb', e: '#111114', m: '#7a1f2b', t: '#ffffff' },
      emblema: ['......d......', '.....dbd.....', '....dbbbd....', '..ddbbbbbdd..', '.dbbbbbbbbbd.', 'dbbebbbbbebbd',
        'dbbbbbbbbbbbd', 'dbwwwwwwwwwbd', 'dwmtmtmtmtmwd', '.dwmmmmmmmwd.', '..dwwwwwwwd..', '...ddddddd...'],
    },
    {
      id: 'selva', nome: 'Selva', mascote: 'Onça', lema: 'Garra até o fim.',
      cores: { fundo: '#1f7a3a', borda: '#f2b705', texto: '#ffe14a', claro: '#3fae5e' },
      camisa: { cor: '#f2b705', faixa: '#1f7a3a', gola: '#1f7a3a', numero: '#1f7a3a' },
      paleta: { d: '#3a2510', y: '#f2b234', s: '#5a3a12', e: '#2fbf5a', w: '#fff4dc', n: '#2a1a10' },
      emblema: ['.dd.......dd.', 'dyyd.....dyyd', 'dyyydddddyyyd', 'dyysyyyyysyyd', 'dyyyyyyyyyyyd', 'dyseeyyyeesyd',
        'dyyyyyyyyyyyd', '.dysywwwysyd.', '..dywwnwwyd..', '...dwwwwwd...', '....dwwwd....', '.....ddd.....'],
    },
    {
      id: 'luar', nome: 'Luar', mascote: 'Coruja', lema: 'A noite é nossa.',
      cores: { fundo: '#4b2380', borda: '#ff8a1f', texto: '#ffd9a8', claro: '#7a4bb8' },
      camisa: { cor: '#4b2380', faixa: '#ff8a1f', gola: '#ff8a1f', numero: '#ffd9a8' },
      paleta: { d: '#22113a', b: '#8a5cc8', o: '#ff9a2a', k: '#111114', y: '#ffc94a', l: '#d6bdf3', v: '#9a72d4' },
      emblema: ['dd.........dd', 'dbd.......dbd', 'dbbdddddddbbd', 'dbooobbbooobd', 'dbokobbbokobd', 'dbooobybooobd',
        'dbbbbbybbbbbd', '.dblllllllbd.', '.dblvlvlvlbd.', '..dblllllbd..', '...dbbbbbd...', '....ddddd....'],
    },
  ].map((a) => Object.freeze(Object.assign(a, { completo: 'Atlética ' + a.nome }))));
  const porId = new Map(CATALOGO.map((a) => [a.id, a]));
  const get = (id) => (typeof id === 'string' && porId.get(id)) || null;
  const valida = (id) => (get(id) ? id : null);
  function normalizar(d) {
    const atletica = valida(d && d.atletica);
    return { atletica, camisa: !!(atletica && d.camisa === true) };
  }

  // o número da camisa: fixo por conta (1 a 99)
  function numero(uid) {
    if (typeof uid !== 'string' || !uid) return 10;
    let h = 7;
    for (let i = 0; i < uid.length; i++) h = (Math.imul(h, 31) + uid.charCodeAt(i)) | 0;
    return 1 + (Math.abs(h) % 99);
  }

  /* ------------------------------------------------------------------ */
  /* A camisa no boneco (engine/sprites.js desenha L.camisa)             */
  /* ------------------------------------------------------------------ */
  // o mesmo objeto de visual para a mesma combinação: makeSheet guarda a folha por objeto
  const VESTIDOS = new WeakMap();
  function vestir(base, id, num) {
    const a = get(id);
    if (!a || !base) return base;
    let m = VESTIDOS.get(base);
    if (!m) { m = new Map(); VESTIDOS.set(base, m); }
    const n = Number.isInteger(num) && num > 0 && num < 100 ? num : 10, k = a.id + ':' + n;
    let look = m.get(k);
    if (!look) {
      const c = a.camisa;
      look = Object.freeze(Object.assign({}, base, {
        shirt: c.cor, vest: null, lanyard: null, badge: null, listras: null,
        camisa: Object.freeze({ faixa: c.faixa, gola: c.gola, numero: c.numero, n }),
      }));
      m.set(k, look);
    }
    return look;
  }

  /* ------------------------------------------------------------------ */
  /* A arte (bandeirão, emblema e camisa grande do painel)               */
  /* ------------------------------------------------------------------ */
  const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  function emblema(g, id, x, y, k) {
    const a = get(id);
    if (!a) return;
    k = k || 1;
    a.emblema.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const c = a.paleta[row[i]]; if (c) R(g, x + i * k, y + j * k, k, k, c); } });
  }
  const EMB_W = 13, EMB_H = 12;
  const texto = (g, s, x, y, k, c) => { if (DL.Arte) DL.Arte.text(g, s, x, y, k, c); };
  const larg = (s, k) => (DL.Arte ? DL.Arte.textW(s, k) : s.length * 4 * k - k);
  // o bandeirão (w x h px): pano na cor da atlética, barras na borda, o mascote e o nome embaixo.
  // e = escala do mascote e t = escala do nome (1 no painel; a arena da praça usa o bandeirão gigante, 3 e 2)
  function bandeira(g, id, x, y, w, h, e, t) {
    const a = get(id);
    if (!a) return;
    e = e || 1; t = t || 1;
    const c = a.cores, nome = a.nome.toUpperCase(), bd = Math.max(1, t);
    R(g, x, y, w, h, c.fundo);
    R(g, x, y, w, 2 * bd, c.borda); R(g, x, y + h - 2 * bd, w, 2 * bd, c.borda);
    R(g, x, y, bd, h, c.borda); R(g, x + w - bd, y, bd, h, c.borda);
    // as listras diagonais de fundo (pano de torcida)
    const ps = 6 * bd;
    for (let i = -h; i < w; i += ps) for (let j = 0; j < h - 4 * bd; j++) { const px = x + i + j; if (px >= x + bd && px < x + w - bd && (j % ps) < ps / 2) R(g, px, y + 2 * bd + j, 1, 1, c.claro); }
    const ew = EMB_W * e, eh = EMB_H * e, ex = x + ((w - ew) >> 1), ey = y + 2 * bd + 2 * e;
    R(g, ex - e, ey - e, ew + 2 * e, eh + 2 * e, c.fundo);
    emblema(g, id, ex, ey, e);
    const tw = larg(nome, t), ty = y + h - 7 * t - 2 * bd;
    R(g, x + ((w - tw) >> 1) - 2 * t, ty - 2 * t, tw + 4 * t, 9 * t, c.borda);
    texto(g, nome, x + ((w - tw) >> 1), ty, t, c.fundo === c.borda ? c.texto : c.fundo);
    // as franjas de baixo
    for (let i = 1; i < w - 1; i += 2) R(g, x + i, y + h, 1, 1 + bd, c.borda);
  }
  // a camisa grande (40 x 40) vista de frente ou de costas, para o painel; o canvas pode ter qualquer tamanho
  const DIG = { 0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['##.', '..#', '.#.', '#..', '###'], 3: ['##.', '..#', '.#.', '..#', '##.'],
    4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '##.', '..#', '##.'], 6: ['.##', '#..', '###', '#.#', '###'], 7: ['###', '..#', '.#.', '.#.', '.#.'],
    8: ['###', '#.#', '###', '#.#', '###'], 9: ['###', '#.#', '###', '..#', '##.'] };
  function digitos(g, n, cx, y, k, cor) {
    const s = String(n), w = s.length * 4 * k - k;
    let x = Math.round(cx - w / 2);
    for (const ch of s) { DIG[ch].forEach((row, j) => { for (let i = 0; i < 3; i++) if (row[i] === '#') R(g, x + i * k, y + j * k, k, k, cor); }); x += 4 * k; }
  }
  function desenharCamisa(canvas, id, op) {
    const a = get(id);
    if (!canvas || !a || typeof canvas.getContext !== 'function') return;
    const g = canvas.getContext('2d');
    if (!g) return;
    op = op || {};
    const W = 40, H = 40, s = Math.max(1, Math.floor(Math.min(canvas.width / W, canvas.height / H)));
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); g.imageSmoothingEnabled = false;
    g.setTransform(s, 0, 0, s, Math.floor((canvas.width - W * s) / 2), Math.floor((canvas.height - H * s) / 2));
    const c = a.camisa, esc = DL.shade ? (h, k) => DL.shade(h, k) : (h) => h, borda = '#15151b';
    const corpo = [[12, 6, 16, 32]], mangas = [[3, 8, 9, 12], [28, 8, 9, 12]];
    // contorno, mangas, corpo
    for (const [x, y, w, h] of mangas.concat(corpo)) R(g, x - 1, y - 1, w + 2, h + 2, borda);
    for (const [x, y, w, h] of mangas) { R(g, x, y, w, h, c.cor); R(g, x, y + h - 3, w, 3, c.faixa); }
    R(g, 3, 8, 9, 1, esc(c.cor, 0.18)); R(g, 28, 8, 9, 1, esc(c.cor, 0.18));
    R(g, 12, 6, 16, 32, c.cor);
    R(g, 12, 6, 1, 32, esc(c.cor, 0.14)); R(g, 27, 6, 1, 32, esc(c.cor, -0.25)); R(g, 12, 37, 16, 1, esc(c.cor, -0.25));
    if (op.lado === 'costas') {
      R(g, 15, 5, 10, 2, c.gola); R(g, 12, 6, 16, 3, c.faixa);
      const nome = String(op.apelido || '').toUpperCase().slice(0, 7);
      if (nome) texto(g, nome, Math.round(20 - larg(nome, 1) / 2), 12, 1, c.numero);
      digitos(g, op.numero || 10, 20, 20, 3, c.numero);
    } else {
      // gola em V, o mascote no peito e a faixa logo abaixo
      R(g, 16, 5, 8, 2, c.gola); R(g, 17, 7, 6, 1, c.gola); R(g, 18, 8, 4, 1, c.gola);
      emblema(g, id, 13, 10, 1);
      R(g, 12, 24, 16, 3, c.faixa);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  /* ------------------------------------------------------------------ */
  /* A filiação do jogador                                               */
  /* ------------------------------------------------------------------ */
  let usuario = null, estado = normalizar(null), versao = 0, fila = Promise.resolve();
  const listeners = new Set();
  function lerCache() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (_) { return null; } }
  function gravarCache(d, uid) { try { localStorage.setItem(KEY, JSON.stringify({ atletica: d.atletica, camisa: d.camisa, userId: uid || null })); } catch (_) { /* sem armazenamento */ } }
  function avisar() {
    const copia = atual();
    for (const fn of listeners) { try { fn(copia); } catch (e) { console.warn('[Atleticas]', e); } }
    // o boneco troca de camisa e os outros jogadores ficam sabendo
    if (DL.Avatar && typeof DL.Avatar.reaplicar === 'function') DL.Avatar.reaplicar();
    const r = DL.Online && DL.Online.Realtime;
    if (r && r.atualizarAvatar) r.atualizarAvatar();
  }
  function definir(d) {
    const n = normalizar(d), mudou = n.atletica !== estado.atletica || n.camisa !== estado.camisa;
    estado = n;
    if (mudou) avisar();
  }
  function carregar(user) {
    const next = user && typeof user.id === 'string' ? user : null;
    if ((usuario && usuario.id) !== (next && next.id)) versao++;
    usuario = next;
    const uid = usuario && usuario.id, meta = usuario && usuario.user_metadata, cache = lerCache();
    const d = meta && Object.prototype.hasOwnProperty.call(meta, 'atletica') ? meta
      : cache && (cache.userId || null) === (uid || null) ? cache : null;
    definir(d);
    gravarCache(estado, uid);
  }
  function atual() {
    const uid = usuario && usuario.id;
    return { atletica: estado.atletica, camisa: estado.camisa, numero: numero(uid) };
  }
  // grava na conta (e no cache já na hora, para o boneco trocar sem esperar a rede)
  function salvar(d) {
    const n = normalizar(d), uid = usuario && usuario.id, token = versao;
    definir(n); gravarCache(n, uid);
    const tarefa = fila.catch(() => {}).then(async () => {
      const s = DL.Supa && await DL.Supa.pronto;
      if (token !== versao) throw new Error('A conta mudou. Abra o espaço das atléticas de novo.');
      if (!s || !s.client) return atual();     // offline: fica no aparelho
      const sessao = await s.client.auth.getSession();
      if (sessao.error) throw sessao.error;
      const user = sessao.data && sessao.data.session && sessao.data.session.user;
      if (!user || (uid && user.id !== uid) || token !== versao) throw new Error('Sessão encerrada.');
      const r = await s.client.auth.updateUser({ data: { atletica: n.atletica, camisa: n.camisa } });
      if (r.error) throw r.error;
      return atual();
    });
    fila = tarefa;
    return tarefa;
  }

  const cacheInicial = lerCache();
  if (cacheInicial && !cacheInicial.userId) estado = normalizar(cacheInicial);
  const pronto = Promise.resolve(DL.Supa && DL.Supa.pronto).then((s) => {
    carregar(s && s.user);
    if (s && s.client.auth.onAuthStateChange) s.client.auth.onAuthStateChange((_ev, sessao) => {
      // nenhuma chamada Auth dentro de onAuthStateChange
      setTimeout(() => {
        const user = sessao && sessao.user;
        if (!user || !usuario || user.id !== usuario.id) carregar(user);
      }, 0);
    });
    return s;
  }).catch(() => null);

  DL.Atleticas = {
    lista: () => CATALOGO,
    get, valida, normalizar, numero, pronto,
    atual,
    // o id da atlética cuja camisa o jogador está vestindo (ou null)
    camisaVestida: () => (estado.camisa ? estado.atletica : null),
    vestir,
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    filiar(id) { if (!get(id)) return Promise.reject(new Error('Atlética inválida.')); return salvar({ atletica: id, camisa: true }); },
    vestirCamisa(sim) { if (!estado.atletica) return Promise.reject(new Error('Filie-se a uma atlética primeiro.')); return salvar({ atletica: estado.atletica, camisa: !!sim }); },
    sair() { return salvar({ atletica: null, camisa: false }); },
    carregar,
    // quantos jogadores online (nesta sala) são de cada atlética, contando você
    online() {
      const r = DL.Online && DL.Online.Realtime, cont = {};
      for (const a of CATALOGO) cont[a.id] = 0;
      const lista = r && typeof r.jogadores === 'function' ? r.jogadores() : [];
      let eu = false;
      for (const p of lista) { if (p.minha) eu = true; const id = p.minha ? estado.atletica : valida(p.atletica); if (id) cont[id]++; }
      if (!eu && estado.atletica) cont[estado.atletica]++;
      return cont;
    },
    arte: { emblema, bandeira, desenharCamisa, EMB_W, EMB_H },
  };
})();
