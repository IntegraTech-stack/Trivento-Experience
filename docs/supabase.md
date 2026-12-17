# Supabase: arquitetura, segurança e onde ficam as APIs

## Onde fica cada coisa

| Camada | Pasta | O que vai lá |
|---|---|---|
| Banco (tabelas, RLS, funções SQL) | `supabase/migrations/` | Um `.sql` por mudança, com data no nome. É a única forma de mudar o schema. |
| API de servidor (lógica com segredos) | `supabase/functions/<nome>/index.ts` | Edge Functions (Deno). Usam a chave de serviço, que o Supabase injeta sozinho. |
| Código compartilhado das functions | `supabase/functions/_shared/` | CORS com lista de origens, helpers. |
| Cliente no navegador | `assets/js/api/supabase.js` | `DL.Supa`: cria o cliente e a sessão anônima e chama as functions. |
| Config pública do front | `api/supabase-config.js` (função Vercel, servida em `/api/supabase-config`) | Lê URL + chave **publicável/anon** das variáveis de ambiente do Vercel (integração Supabase). Nada de chave no código. |
| Biblioteca | `assets/vendor/supabase.js` | supabase-js com versão fixa (ver `assets/vendor/VERSOES.md`). |
| Config do projeto/CLI | `supabase/config.toml` | Auth anônima ligada, rate limit, functions. |

Regra prática:
- Ler e gravar dados do próprio jogador: direto do front pelo `DL.Supa`, protegido por RLS.
- Precisa de segredo, de outro serviço (pagamento, e-mail) ou de passar por cima do RLS: crie uma Edge Function.

## Modelo de segurança

- **Login anônimo**: cada jogador ganha uma sessão sem cadastro (`signInAnonymously`). No banco ele aparece como `authenticated` com `is_anonymous = true`.
- **RLS em todas as tabelas.** `progresso_jogador` permite só `SELECT` e `INSERT` das próprias linhas (`auth.uid() = jogador_id`). Não há UPDATE nem DELETE pelo cliente. `anon` não acessa nada além do catálogo `unidades`.
- **`minigame_progresso`** (minigames de engenharia da Sala 7): uma linha por jogador, minigame e fase, com as melhores estrelas. O jogo grava pela função `registra_minigame` (SECURITY INVOKER, com o RLS do jogador); um trigger garante que as estrelas só sobem. Permite `SELECT`, `INSERT` e `UPDATE` só das estrelas das próprias linhas; sem DELETE; apagada em cascata com a conta.
- **Chaves**
  - Publicável (`sb_publishable_...`): pública, vai no front.
  - Secreta (`sb_secret_...` / service_role): **nunca** no front nem no git. Nas Edge Functions hospedadas ela já vem em `SUPABASE_SERVICE_ROLE_KEY`. O cliente recusa chave secreta se alguém colar uma na config.
- **CSP** (`index.html`): só scripts do próprio site (sem inline, sem CDN), rede só para `*.supabase.co`, iframes só do portal do aluno.
- **Cabeçalhos** (`vercel.json`): nosniff, `X-Frame-Options: DENY`, HSTS, Permissions-Policy.
- **`.vercelignore`**: `supabase/`, `tests/`, `docs/` e as fotos de referência não são publicados.
- **Edge Functions**: `verify_jwt = true` e CORS só para `ALLOWED_ORIGINS`.
- **Offline**: sem config ou sem rede, o jogo segue no `localStorage` e sincroniza depois (o progresso só cresce, então a sincronização é uma união).

## Colocar no ar

1. Painel do Supabase → Authentication → Sign In / Providers → ligar **Allow anonymous sign-ins**. Recomendado: ligar CAPTCHA (Turnstile) contra criação em massa de contas.
2. `npx supabase@2 login` e `npx supabase@2 link --project-ref <ref>`
3. `npx supabase@2 db push`: aplica `supabase/migrations/`.
4. `npx supabase@2 secrets set ALLOWED_ORIGINS="https://venti-experience.vercel.app"`
5. `npx supabase@2 functions deploy excluir-jogador`
6. Vercel → Integrations → Supabase (ou Settings → Environment Variables): `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` (ou `SUPABASE_PUBLISHABLE_KEY`). Depois, redeploy. A função recusa chave secreta.

O `config.toml` foi gerado pela CLI 2.x (a 3.x usa `config.jsonc`). Use `npx supabase@2` até migrar.

## Desafios, ranking, cadastro aluno/visitante e bolsa (Trivento, P0 itens 4 e 5)

Migration: `supabase/migrations/20261205010000_desafios_ranking.sql`. Front: `assets/js/desafios.js` (`DL.Desafios`, `DL.Ranking`, `DL.Backend`) e `assets/js/perfil.js` (`DL.Perfil`).

- **Quem é o jogador**: o mesmo usuário do Auth que o `DL.Supa` abre (anônimo ou a conta da tela de login). `perfis.id = auth.users.id`, então a Edge Function `excluir-jogador` apaga tudo em cascata.
- **Cadastro aluno/visitante** (na tela de login, `ui/login.js`, que abre na primeira chegada à faculdade sem cadastro; "Agora não" deixa explorar sem pontuar): aluno usa "Criar conta" (nome, apelido, RA, e-mail, senha) ou "Entrar"; visitante usa "Entrar como visitante", sem senha (nome, apelido, e-mail, WhatsApp, curso de interesse; fica numa sessão anônima). Os dois aceitam os termos. Conta antiga sem cadastro completa apelido e RA depois de entrar. Grava pela função `criar_perfil`; as regras de validação ficam em `DL.Perfil.validar` (`assets/js/perfil.js`).
- **Tabelas**: `cursos`, `desafios` (catálogo), `desafios_gabarito` (fechada), `perfis` (só apelido/tipo, leitura pública), `perfis_contato` (fechada: nome, RA, e-mail, WhatsApp), `tentativas` (pontos), `minigame_partidas` (fechada), `minigame_recordes`, `bolsa_faixas` (fechada).
- **Funções (security definer)**: `criar_perfil`, `responder_desafio` (confere a resposta no servidor, limite de 20/min e 5 erros), `iniciar_minigame` e `registrar_minigame` (confere duração e pontuação máxima; grava o recorde do minigame e o do ranking geral).
- **Views públicas** (só apelido): `ranking_geral`, `ranking_curso`, `ranking_minigames`.
- **Bolsa** (surpresa: nada no front): só visitantes; faixas em `bolsa_faixas`: 0 a 1.199 pontos → 10% (todo visitante cadastrado tem a mínima, mesmo com 0), 1.200 → 20%, 2.000 → 30% (migration `20261205040000_bolsa_minima.sql`). O time de marketing decide, pela lista, para quem mandar mensagem. A nota de bolsa é **contas + a primeira partida de minigame que o jogador terminou, congelada** (tabela fechada `bolsa_minigame`, gravada por gatilho em `minigame_partidas`; migration `20261205030000_bolsa_primeiro_minigame.sql`). Os outros minigames, e repetir o primeiro, valem só no ranking do jogo. Máximo da nota de bolsa: 3.000. A equipe vê contato, `pontos_bolsa`, `bolsa_percentual`, qual minigame contou e os pontos do ranking na view `bolsas_jogadores` (painel do Supabase ou service role).
- **Offline**: sem `DL.Supa`, tudo segue no `localStorage` (ranking do aparelho).

### Ligar um minigame ao ranking (todos os minigames, daqui para frente)

1. Uma linha no `CATALOGO` de `assets/js/desafios.js`: `id: { curso, pontos, tipo: 'minigame', duracao, brutoMax }` (`pontos` = quanto vale no ranking geral; `brutoMax` = maior pontuação da partida; `duracao` = segundos mínimos entre iniciar e registrar).
2. A mesma linha em `public.desafios`, numa **migration nova** (versão diferente de todas as outras).
3. No jogo: `DL.Desafios.iniciarMinigame(id)` no começo e `DL.Desafios.registrarMinigame(id, bruto, partida, tempo)` no fim. Vale o recorde (só a diferença soma). Quem usa a base `DL.Minigame` (`ui/minigame.js`) ou a base de engenharia `DL.MiniEng` (`minigames/comum.js`, desafio `eng_<id>`, bruto = total de estrelas) já faz isso sozinho.

Regra de pontos: os minigames de um curso somam no máximo 300 no ranking geral (ranking até **3.600**: contas 2.700 + Agronomia 300 + Engenharias 3 × 100 + Medicina Veterinária 2 × 150). Para a bolsa só conta a primeira partida de minigame (nota máxima de bolsa **3.000**); as faixas são absolutas, revise `bolsa_faixas` se esse máximo mudar.

`node tests/minigames-ranking.test.cjs` falha se um minigame do código não estiver no CATALOGO ou numa migration, se os números divergirem, se duas migrations tiverem a mesma versão ou se a nota máxima de bolsa mudar sem atualizar o teste.

Medicina Veterinária (Sala 5, "Clínica Veterinária"): dois modos, `vet_pequenos` (cirurgia) e `vet_grandes` (odontologia equina), cada um com o seu ranking em `ranking_minigames`. O ranking geral da Veterinária (recorde em Pequenos + recorde em Grandes, desempate pela soma dos tempos) é montado no navegador a partir dessas duas listas. Textos para o professor revisar: `dados.js` (cachorro) e `dados-cavalo.js`, em `assets/js/minigames/veterinaria/`.

Testes: `node tests/desafios.test.cjs`, `node tests/perfil.test.cjs`, `node tests/agro-drone.test.cjs`, `node tests/vet.test.cjs`, `node tests/vet-cirurgia.test.cjs`, `node tests/vet-cavalo.test.cjs`, `node tests/minigames-ranking.test.cjs`.

## Chat global (app do celular)

Migration: `supabase/migrations/20261206000000_chat_global.sql`. Front: `assets/js/chat.js` (`DL.Chat`) e o app "Chat global" em `assets/js/ui/celular-apps.js`.

- **Tabela `chat_mensagens`**: leitura por qualquer jogador com sessão; gravação só pela função `enviar_chat`, e só para quem tem perfil (o apelido vem do perfil no servidor). Quem não tem cadastro lê e vê o botão de cadastro.
- **Limites no servidor**: 1 a 300 caracteres, 1 mensagem a cada 2 s, 15 por minuto, sem repetir a mesma mensagem em 30 s.
- **Palavras proibidas**: tabela fechada `chat_palavras_bloqueadas` (minúsculas, sem acento). A equipe adiciona ou remove palavras pelo painel (Table Editor); vale na hora, sem deploy. O texto é normalizado (acentos, `0→o`, `3→e`, letras repetidas) antes da comparação.
- **Moderação**: apagar a linha em `chat_mensagens` pelo painel some com a mensagem na tela de todos (Realtime).
- **Ao vivo**: a tabela está na publicação `supabase_realtime`. Mensagens com mais de 30 dias são apagadas a cada envio.

## Desenvolvimento local

`npx supabase@2 start` (precisa de Docker). Copie `.env.example` para `.env.local` (URL `http://127.0.0.1:54321` + a publishable key do `supabase status`) e rode `npx vercel dev`. Com `python -m http.server 5500` o `/api` não existe e o jogo roda offline.

Testes: `node tests/progresso.test.cjs`, `node tests/minigames-progresso.test.cjs` e `node tests/supabase-config-api.test.cjs`.

## Save do jogador

Migration: `supabase/migrations/20261208000000_save_jogador.sql`. Front: `assets/js/save.js` (`DL.Save`).

- **Tabela `save_jogador`**: uma linha por conta do Auth, com mapa, posição, direção, intro concluída e timestamp. RLS permite SELECT, INSERT e UPDATE apenas da própria linha; sem DELETE pelo cliente e sem acesso para `anon`. A exclusão da conta remove o save em cascata.
- **Backup por conta**: `venti-save:<userId>` no localStorage. `carrega()` aguarda `DL.Supa.pronto` e reconcilia com o Supabase pelo `atualizado_em` mais recente; `local()` só lê o backup da identidade conhecida (antes de resolver a sessão, retorna null).
- **Gravação**: `salva({mapa, x, y, direcao})` grava localmente de imediato após identificar a sessão e envia apenas mudanças. Falhas de rede mantêm o backup para nova tentativa. `salvaAgora(estado)` faz o backup síncrono e tenta enviar, sem garantia de rede ao fechar a aba. Mapas aceitos: aeroporto, faculdade, rua, lago e datalab.
- **Reset**: `reinicia()` grava mapa, posição e direção nulos com `intro_concluida=false`, também com timestamp para sincronizar entre aparelhos. O módulo não instala timers nem hooks do jogo.
- **Teste**: `node tests/save.test.cjs`. A migration precisa ser aplicada ao Supabase antes de usar a persistência remota.

## Chat da sala (efêmero)

Dados: `assets/js/chat-sala.js` (`DL.ChatSala`) e `assets/js/online/realtimeManager.js`. O chat usa exclusivamente o evento Broadcast `chat_mensagem` do canal ativo `venti:polo:mapa`, com `self:false`; a própria mensagem é emitida localmente. Não cria canal adicional, não chama RPC nem SELECT e não usa tabela, Postgres Changes ou localStorage. A migration `20261209000000_mensagens_sala.sql` foi removida antes de qualquer aplicação remota. O chat global do celular continua com sua arquitetura própria.

- **Memória**: até 50 mensagens (incluindo avisos de entrada) em um array do módulo, em ordem de recebimento. `historico()` permanece por compatibilidade e devolve uma Promise com cópias desse array, sem rede. Ao trocar de sala, sair, fazer logout ou receber pagehide, o array é apagado. Voltar a uma sala não recupera mensagens anteriores.
- **Protocolo**: payload estrito `{id, texto, t}`; o ID é `userId:nonce`. O prefixo deve corresponder a um membro atual do Presence. O Realtime descarta autor ausente, eco próprio e payload inválido. Nickname e skin são lidos exclusivamente do membro do Presence, ignorando campos adicionais enviados. O SDK usado pelo projeto não fornece remetente autenticado no envelope Broadcast: o prefixo é uma convenção do cliente e não impede personificação por clientes alterados. Garantir autoria exigiria validação de servidor e outro protocolo.
- **Validação local**: texto string não vazio, até 150 caracteres Unicode, deduplicação de IDs durante a visita à sala, 1 mensagem/2 s e 15/min por remetente tanto no envio quanto no recebimento. O relógio local controla o limite, não o timestamp recebido. Enviar exige sessão atual e perfil da mesma conta. O filtro básico usa a lista inicial de `20261206000000_chat_global.sql`, normalizando acentos, leet e letras repetidas e comparando palavras inteiras. Alterar a lista no banco não atualiza automaticamente esta cópia; é necessário atualizar o cliente. Estas validações são cooperativas e não substituem regras de servidor.
- **Ciclo de vida**: os listeners específicos da sala são removidos com off e os timers de digitação cancelados na troca. O Realtime remove o canal anterior e ignora callbacks de gerações antigas. Logout/troca de conta também desconectam. Não há assinatura ou timer de consulta ao banco.
- **Contrato**: `sala()`, `enviar(texto)`, `on(evento, fn)`, `LIMITE = 150`, `digitando(bool)` e `historico()`; eventos `mensagem`, `sala`, `digitando`. O evento `apagada` foi removido: não existem mensagens persistidas nem eventos DELETE. Mensagens preservam `id, sala, userId, nickname, skin, texto, tipo, criadoEm, minha`. Avisos de entrada são efêmeros via Presence. Digitação usa Broadcast, expira em 4 s e é limpa quando chega mensagem ou o jogador sai.
- **Testes**: `node --test tests/*.test.cjs`. A suíte verifica os módulos ChatSala e Realtime juntos e falha caso tentem usar APIs de banco. Não é necessária migration para o chat da sala.
