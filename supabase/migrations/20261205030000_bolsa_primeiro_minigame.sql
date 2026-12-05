-- Trivento Experience — BOLSA: só o PRIMEIRO minigame conta (decisão de 05/12/2026).
--
-- Regra
--   * A nota de bolsa de um jogador = pontos das contas (desafios tipo 'conta') + a nota da PRIMEIRA partida de
--     minigame que ele terminou, CONGELADA (convertida para a escala do ranking geral, 0 a desafios.pontos).
--   * Jogar de novo esse minigame, ou outros minigames, não muda a bolsa. Eles continuam valendo no ranking do
--     jogo (ranking_geral, ranking_curso, ranking_minigames): só não entram na bolsa.
--   * Máximo da nota de bolsa hoje: contas 2.700 + um minigame (até 300) = 3.000, a base das faixas de bolsa_faixas.
--   * Nos minigames de engenharia (bruto = total de estrelas), a primeira partida é a primeira fase vencida.
--
-- Como é surpresa, nada disso vai para o navegador: bolsa_minigame é fechada (sem policy, sem grant) e é gravada
-- por um gatilho em minigame_partidas, quando o servidor aceita a primeira partida (registrar_minigame grava
-- minigame_partidas.pontos só para resultado válido). A equipe vê o resultado em bolsas_jogadores.

create table public.bolsa_minigame (
  perfil_id   uuid primary key references public.perfis(id) on delete cascade,
  jogo_id     text not null references public.desafios(id),
  pontos      int  not null check (pontos >= 0),      -- na escala do ranking geral
  partida_id  uuid not null references public.minigame_partidas(id) on delete cascade,
  em          timestamptz not null default now()
);
comment on table public.bolsa_minigame is 'Primeira partida de minigame de cada jogador: a única que conta para a bolsa (congelada).';

alter table public.bolsa_minigame enable row level security;   -- sem policy: só a equipe e o gatilho
revoke all on public.bolsa_minigame from anon, authenticated;

-- grava a primeira partida aceita de cada jogador (as seguintes não mudam nada: on conflict do nothing)
create or replace function public.bolsa_guarda_primeiro_minigame() returns trigger
language plpgsql security definer set search_path = public as $$
declare d desafios;
begin
  if new.pontos is null or old.pontos is not null then return new; end if;
  select * into d from desafios where id = new.jogo_id;
  insert into bolsa_minigame (perfil_id, jogo_id, pontos, partida_id)
    values (new.perfil_id, new.jogo_id, round(new.pontos::numeric * d.pontos / d.bruto_max)::int, new.id)
    on conflict (perfil_id) do nothing;
  return new;
end $$;
revoke all on function public.bolsa_guarda_primeiro_minigame() from public, anon, authenticated;

create trigger bolsa_primeiro_minigame
  after update of pontos on public.minigame_partidas
  for each row execute function public.bolsa_guarda_primeiro_minigame();

-- lista da equipe: contato + pontos do ranking + nota de bolsa (contas + primeiro minigame) + bolsa ganha
drop view public.bolsas_jogadores;
create view public.bolsas_jogadores with (security_invoker = true) as
  with contas as (
    select t.perfil_id, sum(t.pontos)::int as pontos
    from public.tentativas t join public.desafios d on d.id = t.desafio_id
    where d.tipo = 'conta' and t.pontos > 0
    group by t.perfil_id
  ), nota as (
    select p.id, coalesce(c.pontos, 0) + coalesce(b.pontos, 0) as pontos_bolsa, b.jogo_id as minigame_bolsa, b.pontos as pontos_minigame_bolsa
    from public.perfis p
    left join contas c on c.perfil_id = p.id
    left join public.bolsa_minigame b on b.perfil_id = p.id
  )
  select r.apelido, r.tipo, c.nome, c.ra, c.email, c.whatsapp, cu.nome as curso_interesse,
         n.pontos_bolsa,
         coalesce((select max(f.percentual) from public.bolsa_faixas f
                   where f.tipo = r.tipo and n.pontos_bolsa >= f.min_pontos), 0) as bolsa_percentual,
         n.minigame_bolsa, n.pontos_minigame_bolsa,
         r.pontos as pontos_ranking,
         r.em as ultima_pontuacao_em, p.criado_em as cadastrado_em
  from public.ranking_geral r
  join nota n on n.id = r.id
  join public.perfis p on p.id = r.id
  join public.perfis_contato c on c.perfil_id = r.id
  left join public.cursos cu on cu.id = c.curso_interesse
  order by n.pontos_bolsa desc, r.em asc nulls last;

revoke all on public.bolsas_jogadores from anon, authenticated;
