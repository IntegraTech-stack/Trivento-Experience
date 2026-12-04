/* Trivento Experience — configuração do backend.
   Preencha com os dados do projeto Supabase (Project Settings → API). A chave "anon public" PODE ficar aqui:
   quem protege os dados são as regras RLS de supabase/schema.sql. NUNCA coloque a service_role key aqui.
   Com os dois campos vazios, o jogo roda em modo local (localStorage, só para demonstração). */
window.TRIVENTO_CONFIG = {
  supabaseUrl: '',      // ex.: 'https://abcdefgh.supabase.co'
  supabaseAnonKey: '',  // ex.: 'eyJhbGciOi...'
};
