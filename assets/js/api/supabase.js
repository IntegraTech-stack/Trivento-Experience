/* Venti Experience — o cliente Supabase do jogo (DL.Supa).

   Depende de: assets/vendor/supabase.js (supabase-js, versão fixa) e assets/js/supabase-config.js
   (window.VENTI_SUPABASE = { url, chave }), carregados antes deste arquivo.

   Só vão para o navegador a URL do projeto e a chave PUBLICÁVEL (sb_publishable_... ou a antiga
   "anon"). Elas são públicas por design: quem protege os dados é o RLS das migrations.
   A service_role / sb_secret_ NUNCA vem para cá: fica só nos secrets das Edge Functions.

   Sem config (ou sem rede) o jogo segue offline: DL.Supa.pronto resolve com null e cada módulo
   continua no localStorage.

     DL.Supa.pronto            → Promise<{ client, user } | null>   (sessão anônima garantida)
     DL.Supa.funcao(nome, body) → chama uma Edge Function com o JWT do jogador */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  const cfg = window.VENTI_SUPABASE || {};

  function chaveSecreta(k) {
    if (/^sb_secret_/.test(k)) return true;
    try { // chave antiga em JWT: recusa role service_role
      const p = JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      return p && p.role === 'service_role';
    } catch (e) { return false; }
  }

  function iniciar() {
    const url = typeof cfg.url === 'string' ? cfg.url.trim() : '';
    const chave = typeof cfg.chave === 'string' ? cfg.chave.trim() : '';
    if (!url || !chave) return Promise.resolve(null); // modo offline
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$|^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)) {
      console.error('[Supa] URL do Supabase inválida em supabase-config.js'); return Promise.resolve(null);
    }
    if (chaveSecreta(chave)) {
      console.error('[Supa] chave SECRETA no front-end — recusada. Use a chave publicável e troque a secreta no painel.');
      return Promise.resolve(null);
    }
    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
      console.warn('[Supa] supabase-js não carregou; seguindo offline'); return Promise.resolve(null);
    }

    const client = window.supabase.createClient(url, chave, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'venti-auth' },
    });

    return client.auth.getSession()
      .then(({ data }) => (data && data.session) ? data.session
        : client.auth.signInAnonymously().then(({ data: d, error }) => { if (error) throw error; return d.session; }))
      .then((session) => (session && session.user ? { client, user: session.user } : null))
      .catch((e) => { console.warn('[Supa] sem sessão, seguindo offline:', e && e.message); return null; });
  }

  const pronto = iniciar();

  DL.Supa = {
    pronto,
    funcao(nome, body) {
      return pronto.then((s) => {
        if (!s) throw new Error('offline');
        return s.client.functions.invoke(nome, { body: body || {} }).then(({ data, error }) => { if (error) throw error; return data; });
      });
    },
  };
})();
