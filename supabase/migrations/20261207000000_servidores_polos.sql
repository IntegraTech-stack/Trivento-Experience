-- Venti Experience — modo online: servidores dos polos (PCs em Canaã, SP, MG...) para o matchmaking.
--
-- Como funciona
--   * Cada polo tem uma linha aqui. O PC do polo roda servidor-polo/heartbeat.mjs, que entra com uma conta
--     Supabase própria (e-mail/senha, nunca a service role) e chama heartbeat_polo a cada 10 s.
--   * A equipe liga a conta ao polo pelo painel: Table Editor → servidores_polos → host_id = id do usuário.
--   * O jogo lê a view servidores_polos_online (status online E heartbeat nos últimos 30 s, ou seja, 3 batidas
--     perdidas e o polo some), mede o ping de cada url_endpoint e entra na sala do polo mais rápido
--     (assets/js/online/pingCheck.js). Sem polo online, todos vão para a sala 'global' e um jogador vira o host.
--
-- Segurança
--   * Leitura pública (anon e authenticated) só das colunas públicas; host_id não sai.
--   * Escrita só por heartbeat_polo, só na linha do próprio host, e nunca por sessão anônima.
--   * Criar/apagar polos e trocar o host: só a equipe (painel / service role).

create table public.servidores_polos (
  id                 uuid primary key default gen_random_uuid(),
  polo               text not null unique check (polo ~ '^[a-z0-9-]{2,30}$'),   -- vira o nome da sala no Realtime
  nome               text not null check (char_length(nome) between 2 and 60),
  url_endpoint       text check (url_endpoint ~ '^https://[A-Za-z0-9.-]+(:[0-9]{1,5})?(/[A-Za-z0-9._~/-]*)?$'),
  status             text not null default 'offline' check (status in ('online', 'offline', 'manutencao')),
  ultima_atualizacao timestamptz,
  host_id            uuid unique references auth.users(id) on delete set null
);

insert into public.servidores_polos (polo, nome) values
  ('canaa', 'Polo Canaã dos Carajás'),
  ('sp', 'Polo São Paulo'),
  ('mg', 'Polo Minas Gerais');

alter table public.servidores_polos enable row level security;
create policy "polos: leitura pública" on public.servidores_polos for select to anon, authenticated using (true);

revoke all on public.servidores_polos from anon, authenticated;
grant select (id, polo, nome, url_endpoint, status, ultima_atualizacao) on public.servidores_polos to anon, authenticated;

create view public.servidores_polos_online with (security_invoker = true) as
  select id, polo, nome, url_endpoint, ultima_atualizacao
  from public.servidores_polos
  where status = 'online' and url_endpoint is not null
    and ultima_atualizacao > now() - interval '30 seconds';
revoke all on public.servidores_polos_online from anon, authenticated;
grant select on public.servidores_polos_online to anon, authenticated;

-- batida do PC do polo (a cada 10 s). Devolve o polo, para o programa mostrar no log de qual polo ele é.
create or replace function public.heartbeat_polo(p_url_endpoint text, p_status text default 'online')
returns json language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  url text := rtrim(btrim(coalesce(p_url_endpoint, '')), '/');
  r servidores_polos;
begin
  if uid is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    return json_build_object('ok', false, 'motivo', 'sem_conta');
  end if;
  if p_status not in ('online', 'offline', 'manutencao') then
    return json_build_object('ok', false, 'motivo', 'status');
  end if;
  if url !~ '^https://[A-Za-z0-9.-]+(:[0-9]{1,5})?(/[A-Za-z0-9._~/-]*)?$' then
    return json_build_object('ok', false, 'motivo', 'url');
  end if;
  update servidores_polos set url_endpoint = url, status = p_status, ultima_atualizacao = now()
    where host_id = uid returning * into r;
  if r.id is null then return json_build_object('ok', false, 'motivo', 'sem_polo'); end if;
  return json_build_object('ok', true, 'polo', r.polo, 'status', r.status);
end $$;
revoke all on function public.heartbeat_polo(text, text) from public, anon;
grant execute on function public.heartbeat_polo(text, text) to authenticated;
