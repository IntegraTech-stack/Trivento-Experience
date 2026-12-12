/* Trivento Experience — a CARTEIRA de XP (o dinheiro da Trivento Shop).

   O dinheiro do jogo é o XP ganho nos minigames. O saldo é sempre:
       saldo = XP ganho − XP gasto na loja
   e o XP GANHO nunca diminui: comprar não mexe no ranking, nos recordes, nem na bolsa (o gasto fica à parte).

   De onde vem o XP ganho (tudo o que o jogo já guarda, somado na hora):
     · minigames de engenharia (DL.MiniEng.Progresso.xpTotal: 100 a 450 XP por fase)
     · DataCode, as missões de código do DataLab (DL.DataLabCodigo.xpTotal: 100 por missão, 25 com ajuda)
     · os outros minigames do ranking (DL.Desafios, tipo 'minigame', fora os de engenharia, que já
       entram acima): o recorde de cada um no ranking geral (agro_drone, vet_pequenos, vet_grandes...)

   As compras ficam neste navegador (localStorage), como o XP dos minigames hoje.
   TODO(Supabase): guardar as compras no perfil, junto do XP, quando o XP também for para a conta.

   DL.Carteira = {
     ganho()  gasto()  saldo()          números inteiros de XP
     tem(id)                            já comprou esse item?
     compras()                          { id: { preco, em } }
     comprar(id, preco)                 → { ok: true } | { ok: false, motivo: 'ja' | 'saldo' | 'invalido', falta }
   }
   Toda mudança avisa com o evento window 'venti:carteira' (detail: { saldo }). */
(function () {
  'use strict';
  const DL = window.DL = window.DL || {};
  const KEY = 'trivento-shop-compras';
  const ID_OK = /^[a-z0-9-]{1,40}$/;

  function le() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || '{}');
      if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
      const limpo = {};
      for (const id in v) {
        const c = v[id];
        if (ID_OK.test(id) && c && Number.isFinite(c.preco) && c.preco >= 0) limpo[id] = { preco: Math.round(c.preco), em: +c.em || 0 };
      }
      return limpo;
    } catch (e) { return {}; }
  }
  function grava(v) {
    try { localStorage.setItem(KEY, JSON.stringify(v)); return true; } catch (e) { return false; }
  }
  const num = (v) => (Number.isFinite(v) && v > 0 ? Math.round(v) : 0);

  function ganho() {
    let t = 0;
    try { if (DL.MiniEng && DL.MiniEng.Progresso) t += num(DL.MiniEng.Progresso.xpTotal()); } catch (e) { /* sem minigames */ }
    try { if (DL.DataLabCodigo && DL.DataLabCodigo.xpTotal) t += num(DL.DataLabCodigo.xpTotal()); } catch (e) { /* sem DataCode */ }
    try {
      const D = DL.Desafios;
      if (D && D.ids) for (const id of D.ids()) {
        const info = D.info(id);
        if (info && info.tipo === 'minigame' && info.curso !== 'engenharias') t += num(D.recorde(id));
      }
    } catch (e) { /* sem ranking */ }
    return t;
  }
  function gasto() { const c = le(); let t = 0; for (const id in c) t += c[id].preco; return t; }
  const saldo = () => Math.max(0, ganho() - gasto());
  const avisa = () => window.dispatchEvent(new CustomEvent('venti:carteira', { detail: { saldo: saldo() } }));

  DL.Carteira = {
    ganho, gasto, saldo,
    tem: (id) => !!le()[id],
    compras: le,
    comprar(id, preco) {
      if (!ID_OK.test(String(id)) || !Number.isFinite(preco) || preco < 0) return { ok: false, motivo: 'invalido' };
      const c = le();
      if (c[id]) return { ok: false, motivo: 'ja' };
      const s = saldo();
      if (s < preco) return { ok: false, motivo: 'saldo', falta: Math.round(preco - s) };
      c[id] = { preco: Math.round(preco), em: Date.now() };
      if (!grava(c)) return { ok: false, motivo: 'invalido' };
      avisa();
      return { ok: true };
    },
  };
  // (outra aba comprou: atualiza esta)
  window.addEventListener('storage', (ev) => { if (ev.key === KEY) avisa(); });

  /* ------------------------------------------------------------------ */
  /* O SELO DE XP no canto da tela: mostra o SALDO (o que dá para gastar  */
  /* na Trivento Shop). Ganhou XP: o selo pisca e sobe um "+N"; gastou:  */
  /* o número desce. Fica no mesmo lugar do antigo contador dos           */
  /* minigames (#mgXp, minigames.css), com as mesmas regras de esconder. */
  /* ------------------------------------------------------------------ */
  let SELO = null, ultimo = null;
  const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  function moeda() {
    // a moedinha dourada com "XP" (pixel art 13 × 13)
    const c = document.createElement('canvas'); c.width = 13; c.height = 13; c.className = 'xp-selo__moeda';
    const g = c.getContext('2d'), R = (x, y, w, h, cor) => { g.fillStyle = cor; g.fillRect(x, y, w, h); };
    R(3, 0, 7, 13, '#b8862a'); R(0, 3, 13, 7, '#b8862a'); R(1, 1, 11, 11, '#b8862a');
    R(3, 1, 7, 11, '#ffd23a'); R(1, 3, 11, 7, '#ffd23a'); R(2, 2, 9, 9, '#ffd23a');
    R(3, 1, 5, 1, '#fff3c0'); R(1, 3, 1, 4, '#fff3c0'); R(2, 2, 1, 1, '#fff3c0');
    R(11, 4, 1, 6, '#d9a82b'); R(4, 11, 6, 1, '#d9a82b');
    const F = { X: ['#.#', '#.#', '.#.', '#.#', '#.#'], P: ['##.', '#.#', '##.', '#..', '#..'] };
    [['X', 2], ['P', 7]].forEach(([l, x0]) => F[l].forEach((row, j) => { for (let i = 0; i < 3; i++) if (row[i] === '#') R(x0 + i, 4 + j, 1, 1, '#6a4a10'); }));
    return c;
  }
  function selo(pisca) {
    if (typeof document === 'undefined' || !document.body) return;
    if (!SELO) {
      SELO = document.createElement('div');
      SELO.id = 'mgXp'; SELO.className = 'mg-xp xp-selo';
      SELO.setAttribute('role', 'status'); SELO.setAttribute('aria-live', 'polite');
      SELO.innerHTML = '<span class="xp-selo__num"><b></b><small>XP</small></span><em class="xp-selo__mais" aria-hidden="true"></em>';
      SELO.prepend(moeda());
      const dock = document.getElementById('controlsDock');
      (dock || document.body).appendChild(SELO);
    }
    const s = saldo();
    SELO.hidden = false;
    SELO.querySelector('b').textContent = fmt(s);
    SELO.title = 'Seu saldo: ' + fmt(s) + ' XP para gastar na Trivento Shop (aeroporto). Ganhe mais nos minigames.';
    SELO.setAttribute('aria-label', 'Saldo de XP: ' + fmt(s));
    if (ultimo != null && s > ultimo) {
      const m = SELO.querySelector('.xp-selo__mais');
      m.textContent = '+' + fmt(s - ultimo);
      m.classList.remove('is-on'); void m.offsetWidth; m.classList.add('is-on');
      pisca = true;
    }
    if (pisca) { SELO.classList.remove('is-novo'); void SELO.offsetWidth; SELO.classList.add('is-novo'); }
    ultimo = s;
  }
  DL.Carteira.selo = selo;
  // o XP ganho muda em vários lugares (minigames, DataCode, ranking): confere de leve a cada 2 s
  const vigia = () => { if (!document.hidden && SELO) { const s = saldo(); if (s !== ultimo) selo(false); } };
  window.addEventListener('venti:carteira', () => selo(false));
  const comeca = () => { selo(false); setInterval(vigia, 2000); };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', comeca, { once: true });
    else comeca();
  }
})();
