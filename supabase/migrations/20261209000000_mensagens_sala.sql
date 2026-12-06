-- Chat por sala: leitura com sessão; escrita exclusivamente pela RPC.
-- Entradas do Presence são avisos efêmeros no cliente, nunca INSERT de sistema.
create table public.mensagens_sala (
  id         uuid primary key default gen_random_uuid(),
  sala       text not null check (
    sala ~ '^[^:[:cntrl:]]{1,128}:(aeroporto|faculdade|rua|lago|datalab)$'
    and split_part(sala, ':', 1) = btrim(split_part(sala, ':', 1))
    and btrim(split_part(sala, ':', 1)) <> ''
  ),
  user_id    uuid not null references public.perfis (id) on delete cascade,
  nickname   text not null check (char_length(nickname) between 2 and 18),
  skin       text not null check (skin in ('player', 'marina', 'rafael', 'julia', 'theo', 'aurora', 'caio', 'bia')),
  mensagem   text not null check (char_length(mensagem) between 1 and 150),
  tipo       text not null default 'chat' check (tipo in ('chat', 'sistema')),
  created_at timestamptz not null default now()
);
create index mensagens_sala_recentes on public.mensagens_sala (sala, created_at desc);
create index mensagens_sala_autor on public.mensagens_sala (user_id, created_at desc);
create index mensagens_sala_limpeza on public.mensagens_sala (created_at);

alter table public.mensagens_sala enable row level security;
create policy "chat da sala: jogadores leem"
  on public.mensagens_sala for select to authenticated using (true);
revoke all on public.mensagens_sala from public, anon, authenticated;
grant select on public.mensagens_sala to authenticated;

create or replace function public.enviar_mensagem_sala(p_sala text, p_texto text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  meu_nick text;
  minha_skin text;
  t text := btrim(regexp_replace(coalesce(p_texto, ''), '[[:cntrl:]]', ' ', 'g'));
  agora timestamptz;
  m public.mensagens_sala;
begin
  if uid is null then return jsonb_build_object('ok', false, 'motivo', 'sem_sessao'); end if;
  if p_sala is null or p_sala !~ '^[^:[:cntrl:]]{1,128}:(aeroporto|faculdade|rua|lago|datalab)$'
     or split_part(p_sala, ':', 1) <> btrim(split_part(p_sala, ':', 1))
     or btrim(split_part(p_sala, ':', 1)) = '' then
    return jsonb_build_object('ok', false, 'motivo', 'sala_invalida');
  end if;
  -- O avatar do perfil é armazenado pelo projeto em Auth.user_metadata.skin.
  -- Só lemos o ID cosmético, nunca retornamos outros metadados do Auth.
  select p.apelido, u.raw_user_meta_data ->> 'skin' into meu_nick, minha_skin
    from public.perfis p join auth.users u on u.id = p.id where p.id = uid;
  if meu_nick is null then return jsonb_build_object('ok', false, 'motivo', 'sem_perfil'); end if;
  if minha_skin is null or minha_skin not in ('player', 'marina', 'rafael', 'julia', 'theo', 'aurora', 'caio', 'bia') then
    minha_skin := 'player';
  end if;
  t := regexp_replace(t, '\s{2,}', ' ', 'g');
  if char_length(t) = 0 or char_length(t) > 150 then
    return jsonb_build_object('ok', false, 'motivo', 'tamanho');
  end if;

  -- Serializa envios da mesma conta: duas abas/RPCs concorrentes não furam o ritmo.
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 20261209));
  agora := clock_timestamp();
  if exists (select 1 from public.mensagens_sala where user_id = uid and created_at > agora - interval '2 seconds')
     or (select count(*) from public.mensagens_sala where user_id = uid and created_at > agora - interval '1 minute') >= 15 then
    return jsonb_build_object('ok', false, 'motivo', 'rapido');
  end if;
  if exists (select 1 from public.mensagens_sala where user_id = uid and mensagem = t and created_at > agora - interval '30 seconds') then
    return jsonb_build_object('ok', false, 'motivo', 'repetida');
  end if;
  if public.chat_palavra_bloqueada(t) then return jsonb_build_object('ok', false, 'motivo', 'bloqueada'); end if;

  delete from public.mensagens_sala where created_at < agora - interval '30 days';
  insert into public.mensagens_sala (sala, user_id, nickname, skin, mensagem, tipo, created_at)
    values (p_sala, uid, meu_nick, minha_skin, t, 'chat', agora) returning * into m;
  return jsonb_build_object('ok', true, 'msg', to_jsonb(m));
end $$;
revoke all on function public.enviar_mensagem_sala(text, text) from public, anon;
grant execute on function public.enviar_mensagem_sala(text, text) to authenticated;

-- INSERT é filtrado por sala no cliente. DELETE chega só com PK sob RLS:
-- o cliente só notifica exclusões de IDs conhecidos na sala atual.
alter publication supabase_realtime add table public.mensagens_sala;
