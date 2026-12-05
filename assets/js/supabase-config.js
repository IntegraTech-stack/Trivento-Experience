/* Venti Experience — configuração PÚBLICA do Supabase (vai para o navegador e para o git).

   Preencha com os dados de Project Settings → API Keys:
     url   → https://<ref>.supabase.co
     chave → a chave PUBLICÁVEL (sb_publishable_...) ou a antiga "anon public"

   NUNCA coloque aqui a service_role / sb_secret_: ela ignora o RLS. O cliente (api/supabase.js)
   recusa chave secreta. Segredos ficam só em `supabase secrets set` (Edge Functions).

   Vazio = jogo offline (progresso só no localStorage).
   Para desenvolvimento local (supabase start): url 'http://127.0.0.1:54321' + a publishable key
   que o `supabase status` mostra. */
window.VENTI_SUPABASE = {
  url: 'https://polxiereogoxrwqoxogp.supabase.co',
  chave: 'sb_publishable_9SpWzby5j_rFCkfAgql28w_nod95ITZ',
};
