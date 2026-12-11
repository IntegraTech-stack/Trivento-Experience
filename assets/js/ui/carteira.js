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
})();
