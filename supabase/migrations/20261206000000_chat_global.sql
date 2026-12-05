-- Venti Experience — chat global do jogo (app "Chat global" do celular, assets/js/chat.js → DL.Chat).
--
-- Modelo de segurança
--   * Ler: qualquer jogador com sessão (todo jogador tem uma, mesmo anônima). O papel `anon` não lê.
--   * Escrever: só pela função enviar_chat, e só quem tem perfil (cadastro aluno/visitante). O apelido
--     vem do perfil no servidor: ninguém manda mensagem com o nome de outro.
--   * Limites no servidor: 1 a 300 caracteres, 1 mensagem a cada 2 s, 15 por minuto, sem repetir a mesma
--     mensagem em 30 s, e palavras de chat_palavras_bloqueadas recusadas (a equipe edita a lista pelo painel).
--   * Moderação: a equipe apaga mensagens pelo painel (service role); o jogo some com elas na hora (Realtime).
--   * Mensagens com mais de 30 dias são apagadas a cada envio. Apagar a conta apaga as mensagens (cascata).
--   * Ao vivo: a tabela entra na publicação supabase_realtime; o Realtime respeita o RLS de leitura.

create table public.chat_mensagens (
  id        bigint generated always as identity primary key,
  autor_id  uuid not null references public.perfis(id) on delete cascade,
  apelido   text not null check (char_length(apelido) between 2 and 18),
  texto     text not null check (char_length(texto) between 1 and 300),
  criado_em timestamptz not null default now()
);
create index chat_mensagens_criado_em on public.chat_mensagens (criado_em desc);
create index chat_mensagens_autor on public.chat_mensagens (autor_id, criado_em desc);

-- uma palavra (ou expressão) por linha, em minúsculas e sem acento; vale como palavra inteira
create table public.chat_palavras_bloqueadas (
  palavra text primary key check (palavra = lower(palavra) and char_length(palavra) between 2 and 40)
);
insert into public.chat_palavras_bloqueadas (palavra) values
  ('porra'), ('caralho'), ('buceta'), ('puta'), ('puto'), ('fdp'), ('vsf'), ('pqp'), ('cuzao'), ('arrombado'),
  ('viado'), ('retardado'), ('vagabunda'), ('foder'), ('fodase'), ('foda-se'),
  ('desgracado'), ('merda'), ('xoxota'), ('punheta');

alter table public.chat_mensagens           enable row level security;
alter table public.chat_palavras_bloqueadas enable row level security;   -- sem policy: fechado

create policy "chat: jogadores leem" on public.chat_mensagens for select to authenticated using (true);

revoke all on public.chat_mensagens, public.chat_palavras_bloqueadas from anon, authenticated;
grant select on public.chat_mensagens to authenticated;

-- texto normalizado para comparar com a lista: minúsculas, sem acento, sem repetição de letras (poooorra → porra)
create or replace function public.chat_normaliza(p text)
returns text language sql immutable set search_path = public as $$
  select regexp_replace(
           translate(lower(coalesce(p, '')),
             'áàâãäéèêëíìîïóòôõöúùûüçñ@4310$',
             'aaaaaeeeeiiiiooooouuuucnaaeios'),
           '([a-z])\1+', '\1', 'g')
$$;

create or replace function public.chat_palavra_bloqueada(p text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from chat_palavras_bloqueadas b
    where chat_normaliza(p) ~ ('(^|[^a-z0-9])' || regexp_replace(chat_normaliza(b.palavra), '([.*+?^${}()|\[\]\\-])', '\\\1', 'g') || '($|[^a-z0-9])')
  )
$$;
revoke all on function public.chat_palavra_bloqueada(text) from public, anon;
grant execute on function public.chat_palavra_bloqueada(text) to authenticated;   -- o cadastro confere o apelido

create or replace function public.enviar_chat(p_texto text)
returns json language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  meu_apelido text;
  t text := btrim(regexp_replace(coalesce(p_texto, ''), '[[:cntrl:]]', ' ', 'g'));
  m chat_mensagens;
begin
  if uid is null then return json_build_object('ok', false, 'motivo', 'sem_sessao'); end if;
  select apelido into meu_apelido from perfis where id = uid;
  if meu_apelido is null then return json_build_object('ok', false, 'motivo', 'sem_perfil'); end if;
  t := regexp_replace(t, '\s{2,}', ' ', 'g');
  if char_length(t) = 0 or char_length(t) > 300 then return json_build_object('ok', false, 'motivo', 'tamanho'); end if;
  if exists (select 1 from chat_mensagens where autor_id = uid and criado_em > now() - interval '2 seconds')
     or (select count(*) from chat_mensagens where autor_id = uid and criado_em > now() - interval '1 minute') >= 15 then
    return json_build_object('ok', false, 'motivo', 'rapido');
  end if;
  if exists (select 1 from chat_mensagens where autor_id = uid and texto = t and criado_em > now() - interval '30 seconds') then
    return json_build_object('ok', false, 'motivo', 'repetida');
  end if;
  if chat_palavra_bloqueada(t) then return json_build_object('ok', false, 'motivo', 'bloqueada'); end if;

  delete from chat_mensagens where criado_em < now() - interval '30 days';
  insert into chat_mensagens (autor_id, apelido, texto) values (uid, meu_apelido, t) returning * into m;
  return json_build_object('ok', true, 'id', m.id, 'apelido', m.apelido, 'texto', m.texto, 'criado_em', m.criado_em);
end $$;
revoke all on function public.enviar_chat(text) from public, anon;
grant execute on function public.enviar_chat(text) to authenticated;

-- ao vivo (Realtime). Com o id no DELETE o jogo some com a mensagem apagada pela moderação.
alter publication supabase_realtime add table public.chat_mensagens;
