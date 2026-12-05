-- Trivento Experience — desafios dos cursos, pontos, ranking, cadastro aluno/visitante e bolsa (P0 itens 4 e 5).
-- Aplicar como as outras migrations: npx supabase@2 db push  (ver docs/supabase.md).
--
-- Ideias principais
--  * O jogador é o usuário do Supabase Auth que o DL.Supa já abre (sessão anônima ou conta com e-mail, tela de login).
--    perfis.id = auth.users.id; apagar a conta (Edge Function excluir-jogador) apaga tudo em cascata.
--  * Contato (nome, RA, e-mail, WhatsApp) fica em perfis_contato, que o navegador não lê.
--  * O navegador não grava pontos: chama responder_desafio / registrar_minigame (security definer), que conferem no servidor.
--  * A BOLSA é surpresa: a regra fica só aqui (bolsa_faixas) e o resultado só na view bolsas_jogadores,
--    que só a equipe vê (painel do Supabase / service role). Nada disso vai para o jogo.

-- ================================================================ cursos e desafios
create table public.cursos (
  id   text primary key,
  nome text not null
);

create table public.desafios (
  id     text primary key,            -- mesmo id de ATIVIDADES_AULA / CATALOGO (assets/js/desafios.js)
  curso  text not null references public.cursos(id),
  pontos int  not null check (pontos > 0),  -- conta: valor do acerto · minigame: quanto o recorde vale no ranking geral
  tipo    text not null default 'conta' check (tipo in ('conta', 'minigame')),
  duracao   int,   -- minigame: duração mínima da partida (s)
  bruto_max int,   -- minigame: pontuação máxima da partida (o ranking geral recebe bruto × pontos ÷ bruto_max)
  check (tipo = 'conta' or (duracao > 0 and bruto_max > 0))
);

-- gabarito: um valor (com tolerância e alternativas) ou uma lista (ex.: x; y; z). Sem acesso pelo navegador.
create table public.desafios_gabarito (
  desafio_id text primary key references public.desafios(id) on delete cascade,
  aceitos    numeric[] not null,
  tolerancia numeric   not null default 0.0001,
  lista      boolean   not null default false
);

-- ================================================================ perfis
create table public.perfis (
  id          uuid primary key references auth.users(id) on delete cascade,
  tipo        text not null check (tipo in ('aluno', 'visitante')),
  apelido     text not null check (char_length(apelido) between 2 and 18),
  sexo_avatar text,                   -- item 9
  pele_avatar text,                   -- item 9
  criado_em   timestamptz not null default now()
);

create table public.perfis_contato (
  perfil_id        uuid primary key references public.perfis(id) on delete cascade,
  nome             text not null check (char_length(nome) between 3 and 80),
  ra               text check (ra ~ '^\d{6,12}$'),
  email            text check (email ~* '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$'),
  whatsapp         text check (whatsapp ~ '^[1-9][1-9](9\d{8}|[2-5]\d{7})$'),   -- DDD + número, só dígitos
  curso_interesse  text references public.cursos(id),
  aceite_termos_em timestamptz not null,
  maioridade_ok    boolean not null,
  check (ra is not null or (email is not null and whatsapp is not null and curso_interesse is not null))
);

-- ================================================================ tentativas (base do ranking e da bolsa)
create table public.tentativas (
  id         bigint generated always as identity primary key,
  perfil_id  uuid not null references public.perfis(id) on delete cascade,
  desafio_id text not null references public.desafios(id),
  acerto     boolean not null,
  pontos     int not null default 0,
  revelado   boolean not null default false,
  criado_em  timestamptz not null default now()
);
create index on public.tentativas (perfil_id, desafio_id);
create unique index tentativas_um_ponto on public.tentativas (perfil_id, desafio_id) where pontos > 0;

-- partidas de minigame: o servidor marca o início para recusar resultados impossíveis
create table public.minigame_partidas (
  id           uuid primary key default gen_random_uuid(),
  perfil_id    uuid not null references public.perfis(id) on delete cascade,
  jogo_id      text not null references public.desafios(id),
  iniciada_em  timestamptz not null default now(),
  pontos       int,
  terminada_em timestamptz
);
create index on public.minigame_partidas (perfil_id, iniciada_em);

-- ranking próprio de cada minigame: o melhor resultado de cada jogador (pontos brutos e tempo)
create table public.minigame_recordes (
  perfil_id uuid not null references public.perfis(id) on delete cascade,
  jogo_id   text not null references public.desafios(id),
  pontos    int  not null check (pontos >= 0),
  tempo     numeric(6,1) check (tempo >= 0),   -- desempate: menor tempo
  em        timestamptz not null default now(),
  primary key (perfil_id, jogo_id)
);

-- ================================================================ ranking público (só apelido)
create view public.ranking_geral with (security_invoker = false) as
  select p.id, p.apelido, p.tipo, coalesce(sum(t.pontos), 0)::int as pontos,
         max(t.criado_em) filter (where t.pontos > 0) as em
  from public.perfis p left join public.tentativas t on t.perfil_id = p.id
  group by p.id
  order by pontos desc, em asc nulls last;

create view public.ranking_curso with (security_invoker = false) as
  select p.id, p.apelido, p.tipo, d.curso, sum(t.pontos)::int as pontos, max(t.criado_em) as em
  from public.tentativas t join public.perfis p on p.id = t.perfil_id join public.desafios d on d.id = t.desafio_id
  where t.pontos > 0
  group by p.id, d.curso
  order by d.curso, pontos desc, em asc;

create view public.ranking_minigames with (security_invoker = false) as
  select r.jogo_id, p.id, p.apelido, p.tipo, r.pontos, r.tempo, r.em
  from public.minigame_recordes r join public.perfis p on p.id = r.perfil_id
  where r.pontos > 0
  order by r.jogo_id, r.pontos desc, r.tempo asc nulls last, r.em asc;

-- ================================================================ BOLSA (só a equipe vê)
-- Faixas por pontuação (a soma máxima hoje é 3.000 pontos: contas 4 × 200 + 19 × 100, minigames 300).
-- Só VISITANTES ganham bolsa (decisão de 04/12/2026): alunos aparecem com 0%.
create table public.bolsa_faixas (
  tipo       text not null check (tipo = 'visitante'),
  min_pontos int  not null check (min_pontos >= 0),
  percentual int  not null check (percentual between 0 and 30),
  primary key (tipo, min_pontos)
);
insert into public.bolsa_faixas (tipo, min_pontos, percentual) values
  ('visitante', 600, 10), ('visitante', 1200, 20), ('visitante', 2000, 30);

-- Lista para a equipe: contato + pontuação + bolsa ganha. Abra em Table Editor / SQL Editor ou exporte CSV.
create view public.bolsas_jogadores with (security_invoker = true) as
  select r.apelido, r.tipo, c.nome, c.ra, c.email, c.whatsapp, cu.nome as curso_interesse,
         r.pontos,
         coalesce((select max(f.percentual) from public.bolsa_faixas f
                   where f.tipo = r.tipo and r.pontos >= f.min_pontos), 0) as bolsa_percentual,
         r.em as ultima_pontuacao_em, p.criado_em as cadastrado_em
  from public.ranking_geral r
  join public.perfis p on p.id = r.id
  join public.perfis_contato c on c.perfil_id = r.id
  left join public.cursos cu on cu.id = c.curso_interesse
  order by r.pontos desc, r.em asc nulls last;

-- ================================================================ acesso (RLS + grants)
alter table public.cursos            enable row level security;
alter table public.desafios          enable row level security;
alter table public.desafios_gabarito enable row level security;   -- sem policy: fechado
alter table public.perfis            enable row level security;
alter table public.perfis_contato    enable row level security;   -- sem policy: fechado (grava só por criar_perfil)
alter table public.tentativas        enable row level security;
alter table public.bolsa_faixas      enable row level security;   -- sem policy: fechado
alter table public.minigame_partidas enable row level security;   -- sem policy: só pelas funções
alter table public.minigame_recordes enable row level security;   -- grava só por registrar_minigame

create policy "cursos: leitura pública"    on public.cursos     for select to anon, authenticated using (true);
create policy "desafios: leitura pública"  on public.desafios   for select to anon, authenticated using (true);
create policy "perfis: leitura pública"    on public.perfis     for select to anon, authenticated using (true);   -- só apelido/tipo/avatar
create policy "perfis: jogador edita o próprio" on public.perfis for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "tentativas: jogador lê as próprias" on public.tentativas for select to authenticated using ((select auth.uid()) = perfil_id);
create policy "recordes: jogador lê os próprios"   on public.minigame_recordes for select to authenticated using ((select auth.uid()) = perfil_id);

-- tudo fechado por padrão; abre só o necessário. Gravação de perfil, pontos e recordes: só pelas funções abaixo.
revoke all on public.cursos, public.desafios, public.desafios_gabarito, public.perfis, public.perfis_contato,
  public.tentativas, public.minigame_partidas, public.minigame_recordes, public.bolsa_faixas from anon, authenticated;
revoke all on public.ranking_geral, public.ranking_curso, public.ranking_minigames, public.bolsas_jogadores from anon, authenticated;
grant select on public.cursos, public.desafios, public.perfis to anon, authenticated;
grant update (apelido, sexo_avatar, pele_avatar) on public.perfis to authenticated;
grant select on public.tentativas, public.minigame_recordes to authenticated;
grant select on public.ranking_geral, public.ranking_curso, public.ranking_minigames to anon, authenticated;

-- ================================================================ cadastro (perfil + contato numa transação)
create or replace function public.criar_perfil(
  p_tipo text, p_apelido text, p_nome text, p_ra text, p_email text, p_whatsapp text,
  p_curso text, p_aceite timestamptz, p_maioridade boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sem sessão'; end if;
  if p_aceite is null or not coalesce(p_maioridade, false) then raise exception 'aceite obrigatório'; end if;
  insert into perfis (id, tipo, apelido) values (uid, p_tipo, btrim(p_apelido))
    on conflict (id) do update set tipo = excluded.tipo, apelido = excluded.apelido;
  insert into perfis_contato (perfil_id, nome, ra, email, whatsapp, curso_interesse, aceite_termos_em, maioridade_ok)
    values (uid, btrim(p_nome), nullif(p_ra, ''), lower(nullif(btrim(p_email), '')), nullif(p_whatsapp, ''),
            nullif(p_curso, ''), p_aceite, p_maioridade)
    on conflict (perfil_id) do update set nome = excluded.nome, ra = excluded.ra, email = excluded.email,
      whatsapp = excluded.whatsapp, curso_interesse = excluded.curso_interesse,
      aceite_termos_em = excluded.aceite_termos_em, maioridade_ok = excluded.maioridade_ok;
  return uid;
end $$;
revoke all on function public.criar_perfil(text, text, text, text, text, text, text, timestamptz, boolean) from public, anon;
grant execute on function public.criar_perfil(text, text, text, text, text, text, text, timestamptz, boolean) to authenticated;

-- ================================================================ conferência da resposta no servidor
create or replace function public.responder_desafio(p_desafio text, p_resposta text, p_revelar boolean default false)
returns json language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  g desafios_gabarito;
  d desafios;
  nums numeric[];
  certo boolean := false;
  erros int;
  max_tentativas constant int := 5;
begin
  if uid is null or not exists (select 1 from perfis where id = uid) then
    return json_build_object('motivo', 'sem-perfil', 'pontos', 0);
  end if;
  select * into d from desafios where id = p_desafio;
  select * into g from desafios_gabarito where desafio_id = p_desafio;
  if d.id is null or g.desafio_id is null then return json_build_object('motivo', 'sem-pontos', 'pontos', 0); end if;

  -- limite contra robôs: 20 respostas por minuto
  if (select count(*) from tentativas where perfil_id = uid and criado_em > now() - interval '1 minute') >= 20 then
    return json_build_object('motivo', 'falha', 'pontos', 0);
  end if;
  if exists (select 1 from tentativas where perfil_id = uid and desafio_id = p_desafio and pontos > 0) then
    return json_build_object('motivo', 'repetido', 'pontos', 0);
  end if;
  if exists (select 1 from tentativas where perfil_id = uid and desafio_id = p_desafio and revelado) then
    return json_build_object('motivo', 'revelado', 'pontos', 0);
  end if;
  select count(*) into erros from tentativas where perfil_id = uid and desafio_id = p_desafio and not acerto and not revelado;
  if erros >= max_tentativas then return json_build_object('motivo', 'bloqueado', 'pontos', 0); end if;

  if p_revelar then
    insert into tentativas (perfil_id, desafio_id, acerto, revelado) values (uid, p_desafio, false, true);
    return json_build_object('motivo', 'revelado', 'pontos', 0);
  end if;

  -- números da resposta ("0,8591", "1; 2; -1", "16,24%")
  select array_agg(replace(m[1], ',', '.')::numeric order by ord) into nums
  from regexp_matches(coalesce(p_resposta, ''), '([-+]?(?:\d+(?:[.,]\d+)?|[.,]\d+))', 'g') with ordinality as r(m, ord);

  if nums is not null then
    if g.lista then
      certo := array_length(nums, 1) = array_length(g.aceitos, 1)
        and not exists (select 1 from generate_subscripts(g.aceitos, 1) i where abs(nums[i] - g.aceitos[i]) > g.tolerancia);
    else
      certo := array_length(nums, 1) = 1 and exists (select 1 from unnest(g.aceitos) a where abs(nums[1] - a) <= g.tolerancia);
    end if;
  end if;

  insert into tentativas (perfil_id, desafio_id, acerto, pontos)
  values (uid, p_desafio, certo, case when certo then d.pontos else 0 end);

  return json_build_object('motivo', case when certo then 'ok' else 'erro' end,
                           'pontos', case when certo then d.pontos else 0 end,
                           'curso', d.curso,
                           'restantes', case when certo then null else max_tentativas - erros - 1 end);
end $$;
revoke all on function public.responder_desafio(text, text, boolean) from public, anon;
grant execute on function public.responder_desafio(text, text, boolean) to authenticated;

-- ================================================================ minigames: início e resultado da partida
create or replace function public.iniciar_minigame(p_jogo text)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); pid uuid;
begin
  if uid is null or not exists (select 1 from perfis where id = uid) then raise exception 'sem perfil'; end if;
  if not exists (select 1 from desafios where id = p_jogo and tipo = 'minigame') then raise exception 'minigame inexistente'; end if;
  -- no máximo 10 partidas começadas por minuto
  if (select count(*) from minigame_partidas where perfil_id = uid and iniciada_em > now() - interval '1 minute') >= 10 then
    raise exception 'devagar';
  end if;
  insert into minigame_partidas (perfil_id, jogo_id) values (uid, p_jogo) returning id into pid;
  return pid;
end $$;

-- Fim da partida. p_bruto: pontuação da partida (0 a bruto_max) · p_tempo: segundos (desempate do ranking do minigame).
-- Grava dois recordes: o do ranking do minigame (minigame_recordes, pontos brutos + tempo) e o do ranking geral
-- (a linha de tentativas com pontos > 0, convertida para 0 a desafios.pontos).
create or replace function public.registrar_minigame(p_partida uuid, p_bruto int, p_tempo numeric default null)
returns json language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); m minigame_partidas; d desafios; antes int; geral int; rec minigame_recordes; melhorou boolean := false;
begin
  select * into m from minigame_partidas where id = p_partida and perfil_id = uid for update;
  if m.id is null or m.terminada_em is not null then return json_build_object('motivo', 'falha', 'ganho', 0); end if;
  select * into d from desafios where id = m.jogo_id;
  -- a partida tem que ter durado o mínimo (folga de 3 s), não pode ter ficado aberta horas,
  -- e o tempo informado não pode ser maior que o tempo real desde o início
  if now() < m.iniciada_em + make_interval(secs => d.duracao - 3) or now() > m.iniciada_em + interval '15 minutes'
     or p_bruto is null or p_bruto < 0 or p_bruto > d.bruto_max
     or (p_tempo is not null and (p_tempo < 0 or p_tempo > extract(epoch from now() - m.iniciada_em) + 2)) then
    update minigame_partidas set terminada_em = now() where id = m.id;
    return json_build_object('motivo', 'falha', 'ganho', 0);
  end if;
  update minigame_partidas set pontos = p_bruto, terminada_em = now() where id = m.id;

  -- ranking do minigame: mais pontos; empate → menor tempo
  select * into rec from minigame_recordes where perfil_id = uid and jogo_id = d.id for update;
  if not found then
    if p_bruto > 0 then
      insert into minigame_recordes (perfil_id, jogo_id, pontos, tempo) values (uid, d.id, p_bruto, round(p_tempo, 1));
      melhorou := true;
    end if;
  elsif p_bruto > rec.pontos or (p_bruto = rec.pontos and coalesce(p_tempo, 1e9) < coalesce(rec.tempo, 1e9)) then
    update minigame_recordes set pontos = p_bruto, tempo = round(p_tempo, 1), em = now() where perfil_id = uid and jogo_id = d.id;
    melhorou := true;
  end if;

  -- ranking geral: vale o recorde convertido; só a diferença soma
  geral := round(p_bruto::numeric * d.pontos / d.bruto_max);
  select pontos into antes from tentativas where perfil_id = uid and desafio_id = d.id and pontos > 0;
  if geral = 0 or (antes is not null and geral <= antes) then
    return json_build_object('motivo', 'sem-recorde', 'ganho', 0, 'recorde', coalesce(antes, 0), 'melhorou', melhorou);
  end if;
  if antes is null then
    insert into tentativas (perfil_id, desafio_id, acerto, pontos) values (uid, d.id, true, geral);
  else
    update tentativas set pontos = geral, criado_em = now() where perfil_id = uid and desafio_id = d.id and pontos > 0;
  end if;
  return json_build_object('motivo', 'recorde', 'ganho', geral - coalesce(antes, 0), 'recorde', geral, 'melhorou', melhorou);
end $$;
revoke all on function public.iniciar_minigame(text) from public, anon;
revoke all on function public.registrar_minigame(uuid, int, numeric) from public, anon;
grant execute on function public.iniciar_minigame(text) to authenticated;
grant execute on function public.registrar_minigame(uuid, int, numeric) to authenticated;

-- ================================================================ dados iniciais
insert into public.cursos (id, nome) values
  ('ads', 'ADS'), ('engenharias', 'Engenharias'), ('biomedicina', 'Biomedicina'), ('fisioterapia', 'Fisioterapia'),
  ('medvet', 'Medicina Veterinária'), ('edfisica', 'Educação Física'), ('agronomia', 'Agronomia'), ('arquitetura', 'Arquitetura');

-- minigames: duração mínima (s) e pontuação máxima da partida. Mantenha igual ao CATALOGO de assets/js/desafios.js.
insert into public.desafios (id, curso, pontos, tipo, duracao, bruto_max) values
  ('agro_drone', 'agronomia', 300, 'minigame', 15, 800);

insert into public.desafios (id, curso, pontos) values
  ('integral', 'engenharias', 200), ('algebra', 'engenharias', 200), ('oscilador', 'engenharias', 200), ('probabilidade', 'ads', 200),
  ('eng_ohm', 'engenharias', 100), ('eng_vazao', 'engenharias', 100),
  ('ads_binario', 'ads', 100), ('ads_laco', 'ads', 100),
  ('bio_diluicao', 'biomedicina', 100), ('bio_neubauer', 'biomedicina', 100),
  ('fisio_karvonen', 'fisioterapia', 100), ('fisio_adm', 'fisioterapia', 100),
  ('vet_dose', 'medvet', 100), ('vet_hidratacao', 'medvet', 100),
  ('ef_frequencia', 'edfisica', 100), ('ef_velocidade', 'edfisica', 100), ('ef_imc', 'edfisica', 100),
  ('agro_populacao', 'agronomia', 100), ('agro_irrigacao', 'agronomia', 100), ('agro_adubo', 'agronomia', 100),
  ('arq_escala', 'arquitetura', 100), ('arq_area', 'arquitetura', 100), ('arq_rampa', 'arquitetura', 100);

insert into public.desafios_gabarito (desafio_id, aceitos, tolerancia, lista) values
  ('integral', '{0.859141}', 0.0002, false),
  ('algebra', '{1,2,-1}', 0.000001, true),
  ('probabilidade', '{0.162393,16.2393}', 0.001, false),   -- aceita 0,1624 ou 16,24 (%)
  ('oscilador', '{0.223607}', 0.0001, false),
  ('eng_ohm', '{1}', 0.0001, false), ('eng_vazao', '{4}', 0.0001, false),
  ('ads_binario', '{182}', 0.0001, false), ('ads_laco', '{55}', 0.0001, false),
  ('bio_diluicao', '{40}', 0.0001, false), ('bio_neubauer', '{2500}', 0.0001, false),
  ('fisio_karvonen', '{142}', 0.0001, false), ('fisio_adm', '{115}', 0.0001, false),
  ('vet_dose', '{3}', 0.0001, false), ('vet_hidratacao', '{320}', 0.0001, false),
  ('ef_frequencia', '{120}', 0.0001, false), ('ef_velocidade', '{9}', 0.0001, false), ('ef_imc', '{22.857}', 0.02, false),
  ('agro_populacao', '{25000}', 0.0001, false), ('agro_irrigacao', '{30000}', 0.0001, false), ('agro_adubo', '{300}', 0.0001, false),
  ('arq_escala', '{4.5}', 0.0001, false), ('arq_area', '{96}', 0.0001, false), ('arq_rampa', '{9}', 0.0001, false);
