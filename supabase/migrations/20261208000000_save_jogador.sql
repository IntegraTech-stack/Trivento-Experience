-- Venti Experience — último mapa e posição do jogador.
-- Sessões anônimas do Auth usam authenticated; anon (sem sessão) não acessa.
-- A conta excluída remove o save em cascata. Não há DELETE pelo cliente.
create table public.save_jogador (
  jogador_id      uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  mapa_atual      text check (mapa_atual in ('aeroporto', 'faculdade', 'rua', 'lago', 'datalab')),
  pos_x           double precision,
  pos_y           double precision,
  direcao         text,
  intro_concluida boolean not null default false,
  atualizado_em   timestamptz default now()
);

comment on table public.save_jogador is 'Último mapa e posição por jogador; cache local reconciliado por atualizado_em.';

alter table public.save_jogador enable row level security;

create policy "save: jogador lê o próprio"
  on public.save_jogador for select
  to authenticated
  using ((select auth.uid()) = jogador_id);

create policy "save: jogador grava o próprio"
  on public.save_jogador for insert
  to authenticated
  with check ((select auth.uid()) = jogador_id);

create policy "save: jogador atualiza o próprio"
  on public.save_jogador for update
  to authenticated
  using ((select auth.uid()) = jogador_id)
  with check ((select auth.uid()) = jogador_id);

revoke all on public.save_jogador from anon, authenticated;
grant select, insert, update on public.save_jogador to authenticated;
