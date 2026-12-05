-- Venti Experience — progresso do jogador (unidades da Trivento Educação liberadas).
--
-- Modelo de segurança
--   * Todo jogador tem uma sessão Supabase (login anônimo; dá para vincular e-mail depois).
--     Usuário anônimo usa o papel `authenticated`, com is_anonymous = true no JWT.
--   * O papel `anon` (sem sessão) não acessa o progresso.
--   * RLS: cada jogador lê e grava só as próprias linhas. Não há UPDATE nem DELETE pelo cliente:
--     o progresso só cresce. Apagar a conta (Edge Function excluir-jogador) remove tudo em cascata.
--   * unidade_id tem FK para public.unidades: o cliente não grava ids inventados.

-- ---------------------------------------------------------------------------
-- Catálogo de unidades (leitura pública, escrita só via migration/painel)
-- ---------------------------------------------------------------------------
create table public.unidades (
  id      text primary key check (id ~ '^[a-z0-9_-]{1,32}$'),
  cidade  text not null,
  uf      text not null,
  nome    text not null,
  ordem   smallint not null default 0,
  ativa   boolean not null default false
);

comment on table public.unidades is 'Unidades da Trivento Educação que aparecem no mapa do check-in.';

alter table public.unidades enable row level security;

create policy "unidades: leitura pública"
  on public.unidades for select
  to anon, authenticated
  using (true);

revoke all on public.unidades from anon, authenticated;
grant select on public.unidades to anon, authenticated;

insert into public.unidades (id, cidade, uf, nome, ordem, ativa) values
  ('canaa',    'Canaã dos Carajás', 'PA', 'Faculdade Serra Dourada', 1, true),
  ('altamira', 'Altamira',          'PA', 'Faculdade Serra Dourada', 2, false),
  ('lorena',   'Lorena',            'SP', 'Unidade Lorena',          3, false),
  ('u4',       'Unidade 4',         '--', 'a definir',               4, false);

-- ---------------------------------------------------------------------------
-- Progresso do jogador
-- ---------------------------------------------------------------------------
create table public.progresso_jogador (
  jogador_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  unidade_id  text not null references public.unidades (id) on update cascade,
  liberada_em timestamptz not null default now(),
  primary key (jogador_id, unidade_id)
);

comment on table public.progresso_jogador is 'Unidades liberadas por jogador. Só cresce; apagada em cascata com a conta.';

alter table public.progresso_jogador enable row level security;

create policy "progresso: jogador lê o próprio"
  on public.progresso_jogador for select
  to authenticated
  using ((select auth.uid()) = jogador_id);

create policy "progresso: jogador grava o próprio"
  on public.progresso_jogador for insert
  to authenticated
  with check ((select auth.uid()) = jogador_id);

-- só SELECT e INSERT; nada para anon; liberada_em vem do servidor
revoke all on public.progresso_jogador from anon, authenticated;
grant select on public.progresso_jogador to authenticated;
grant insert (jogador_id, unidade_id) on public.progresso_jogador to authenticated;
