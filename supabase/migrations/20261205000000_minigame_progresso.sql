-- Venti Experience — progresso dos minigames de engenharia (mesas redondas da Sala 7):
-- fases vencidas e estrelas de cada jogador. O jogo: assets/js/minigames/comum.js (DL.MiniEng.Progresso).
--
-- Modelo de segurança (o mesmo de 20261204000000_progresso_jogador.sql)
--   * Todo jogador tem uma sessão Supabase (login anônimo): papel `authenticated`.
--   * O papel `anon` (sem sessão) não acessa nada daqui.
--   * RLS: cada jogador lê e grava só as próprias linhas. Sem DELETE pelo cliente.
--   * As estrelas só sobem: o trigger guarda sempre a maior, mesmo se alguém mandar um UPDATE direto.
--   * Apagar a conta (Edge Function excluir-jogador) remove tudo em cascata.
--   * O jogo grava pela função registra_minigame (uma linha por fase: insere ou melhora as estrelas).

create table public.minigame_progresso (
  jogador_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  minigame      text not null check (minigame in ('ponte', 'cidade', 'engrenagens')),
  fase          smallint not null check (fase between 0 and 2),        -- 0 fácil, 1 médio, 2 difícil
  estrelas      smallint not null check (estrelas between 1 and 3),
  vencida_em    timestamptz not null default now(),
  atualizada_em timestamptz not null default now(),
  primary key (jogador_id, minigame, fase)
);

comment on table public.minigame_progresso is 'Minigames de engenharia: fases vencidas e as melhores estrelas de cada jogador. Só melhora; apagada em cascata com a conta.';

alter table public.minigame_progresso enable row level security;

create policy "minigames: jogador lê o próprio"
  on public.minigame_progresso for select
  to authenticated
  using ((select auth.uid()) = jogador_id);

create policy "minigames: jogador grava o próprio"
  on public.minigame_progresso for insert
  to authenticated
  with check ((select auth.uid()) = jogador_id);

create policy "minigames: jogador melhora o próprio"
  on public.minigame_progresso for update
  to authenticated
  using ((select auth.uid()) = jogador_id)
  with check ((select auth.uid()) = jogador_id);

-- as estrelas só sobem; jogador, minigame, fase e a data da vitória não mudam
create function public.minigame_progresso_so_sobe() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.jogador_id := old.jogador_id;
  new.minigame   := old.minigame;
  new.fase       := old.fase;
  new.vencida_em := old.vencida_em;
  new.estrelas   := greatest(old.estrelas, new.estrelas);
  new.atualizada_em := case when new.estrelas > old.estrelas then now() else old.atualizada_em end;
  return new;
end;
$$;

create trigger minigame_progresso_so_sobe
  before update on public.minigame_progresso
  for each row execute function public.minigame_progresso_so_sobe();

-- só SELECT, INSERT (sem as datas nem o jogador: vêm do servidor) e UPDATE das estrelas; nada para anon
revoke all on public.minigame_progresso from anon, authenticated;
grant select on public.minigame_progresso to authenticated;
grant insert (minigame, fase, estrelas) on public.minigame_progresso to authenticated;
grant update (estrelas) on public.minigame_progresso to authenticated;

-- o que o jogo chama (supabase.rpc('registra_minigame', ...)): registra a fase vencida ou melhora as
-- estrelas, nunca piora. SECURITY INVOKER: roda com o RLS do próprio jogador.
create function public.registra_minigame(p_minigame text, p_fase integer, p_estrelas integer) returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.minigame_progresso (minigame, fase, estrelas)
  values (p_minigame, p_fase, p_estrelas)
  on conflict (jogador_id, minigame, fase)
  do update set estrelas = greatest(public.minigame_progresso.estrelas, excluded.estrelas);
$$;

revoke all on function public.registra_minigame(text, integer, integer) from public, anon;
grant execute on function public.registra_minigame(text, integer, integer) to authenticated;
