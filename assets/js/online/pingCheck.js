/* Venti Experience — roteamento por latência para servidores de polo (DL.Online.PingCheck).
   Banco: view public.servidores_polos_online (id, polo, url_endpoint, ultima_atualizacao).

     DL.Online.PingCheck.listar()       -> Promise<Array<{ id, polo, url_endpoint, ultima_atualizacao }>>
     DL.Online.PingCheck.medir(url)     -> Promise<number>  (mediana de 2 amostras após 1 aquecimento, ou Infinity)
     DL.Online.PingCheck.escolherPolo() -> Promise<{ id, polo, url, ping } | null>  (cache de 60 s) */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  const Online = DL.Online || (DL.Online = {});

  const TIMEOUT_MS = 1500;
  const CACHE_MS = 60000;
  const AMOSTRAS = 3; // 1ª descartada (aquecimento), mediana das restantes

  let cacheResultado = null;
  let cacheExpiraEm = 0;

  function normalizarUrl(url) {
    if (typeof url !== 'string') return null;
    const limpa = url.trim().replace(/\/+$/, '');
    if (!limpa) return null;
    try {
      const parsed = new URL(limpa);
      if (parsed.protocol === 'https:') return limpa;
      if (parsed.protocol === 'http:' && (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost')) {
        return limpa;
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  function sessao() {
    if (!DL.Supa || !DL.Supa.pronto) return Promise.resolve(null);
    return Promise.resolve(DL.Supa.pronto).catch(() => null);
  }

  async function listar() {
    try {
      const s = await sessao();
      if (!s || !s.client) return [];
      const { data, error } = await s.client
        .from('servidores_polos_online')
        .select('id, polo, url_endpoint, ultima_atualizacao');
      if (error) {
        console.warn('[PingCheck] erro ao listar polos:', error.message || error);
        return [];
      }
      return Array.isArray(data) ? data : [];
    } catch (e) {
      console.warn('[PingCheck] falha ao listar polos:', e && e.message ? e.message : e);
      return [];
    }
  }

  async function medirAmostra(endpoint) {
    if (typeof fetch !== 'function') return Infinity;
    const temAbort = typeof AbortController === 'function';
    const controller = temAbort ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), TIMEOUT_MS) : null;
    const t0 = typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now();
    try {
      const opts = { method: 'GET', mode: 'cors', cache: 'no-store' };
      if (controller) opts.signal = controller.signal;
      const resp = await fetch(endpoint, opts);
      if (!resp || !resp.ok) return Infinity;
      const t1 = typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now();
      const dt = t1 - t0;
      return Number.isFinite(dt) && dt >= 0 ? dt : Infinity;
    } catch (e) {
      return Infinity;
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  }

  function mediana(valores) {
    if (!valores.length) return Infinity;
    const ordenados = valores.slice().sort((a, b) => a - b);
    const meio = Math.floor(ordenados.length / 2);
    if (ordenados.length % 2 === 1) return ordenados[meio];
    return (ordenados[meio - 1] + ordenados[meio]) / 2;
  }

  async function medir(url) {
    try {
      const base = normalizarUrl(url);
      if (!base) return Infinity;
      const endpoint = base + '/ping';
      const amostras = [];
      for (let i = 0; i < AMOSTRAS; i++) {
        const dt = await medirAmostra(endpoint);
        if (i > 0) amostras.push(dt); // descarta a 1ª (aquecimento)
      }
      return mediana(amostras);
    } catch (e) {
      console.warn('[PingCheck] erro ao medir latência:', e && e.message ? e.message : e);
      return Infinity;
    }
  }

  async function escolherPolo() {
    try {
      const agora = Date.now();
      if (agora < cacheExpiraEm) return cacheResultado;

      const polos = await listar();
      if (!polos.length) {
        cacheResultado = null;
        cacheExpiraEm = Date.now() + CACHE_MS;
        return null;
      }

      const resultados = await Promise.all(
        polos.map(async (p) => {
          const urlLimpa = normalizarUrl(p && p.url_endpoint);
          if (!urlLimpa) return null;
          const ping = await medir(urlLimpa);
          if (!Number.isFinite(ping)) return null;
          return { id: p.id, polo: p.polo, url: urlLimpa, ping };
        })
      );

      let melhor = null;
      for (const r of resultados) {
        if (!r) continue;
        if (!melhor || r.ping < melhor.ping) melhor = r;
      }

      cacheResultado = melhor;
      cacheExpiraEm = Date.now() + CACHE_MS;
      return melhor;
    } catch (e) {
      console.warn('[PingCheck] erro ao escolher polo:', e && e.message ? e.message : e);
      return null;
    }
  }

  Online.PingCheck = {
    listar,
    medir,
    escolherPolo,
  };
})();
