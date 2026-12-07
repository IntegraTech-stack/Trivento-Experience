# Servidor do Polo (`servidor-polo`)

Programa Node.js sem dependências externas que roda no PC de cada polo presencial (ex.: Canaã, SP, MG) para:

1. Expor um endpoint mínimo `GET /ping` (HTTP `204`) com CORS restrito às origens configuradas.
2. Autenticar no Supabase com a conta do polo (e-mail/senha, usando apenas `SUPABASE_ANON_KEY`, nunca `service_role`).
3. Enviar o heartbeat (`online` a cada 10 segundos) pela RPC `public.heartbeat_polo` e marcar `offline` ao encerrar (`SIGINT` / `SIGTERM`).

## Pré-requisitos

- **Node.js 18+** (recomendado 20+ ou 22+, com `fetch` nativo).
- **Túnel HTTPS** com certificado válido apontando para a porta local (ex.: **Cloudflare Tunnel**).

## Por que o endpoint precisa ser HTTPS?

O jogo roda no navegador em HTTPS (ex.: Vercel). Navegadores bloqueiam requisições de uma página HTTPS para um endereço `http://` (*mixed content*), e o `DL.Online.PingCheck` recusa URLs que não sejam `https://` (exceto `localhost`/`127.0.0.1` em desenvolvimento).

Com o **Cloudflare Tunnel** (`cloudflared`), você expõe `http://127.0.0.1:8787` em um domínio `https://...` com certificado válido sem precisar abrir portas no roteador:

```bash
# Exemplo rápido (túnel temporário para testes):
cloudflared tunnel --url http://127.0.0.1:8787

# Em produção, use um túnel nomeado com subdomínio fixo (ex.: https://polo-canaa.seudominio.com).
```

## Como instalar e rodar no PC do polo

1. Entre na pasta `servidor-polo/`:
   ```bash
   cd servidor-polo
   ```
2. Copie `.env.example` para `.env`:
   ```bash
   cp .env.example .env
   ```
   *(No Windows PowerShell: `Copy-Item .env.example .env`)*
3. Preencha o `.env` com:
   - `SUPABASE_URL` e `SUPABASE_ANON_KEY` (chave pública/anon — **nunca** use `service_role` / `sb_secret_`).
   - `POLO_EMAIL` e `POLO_SENHA` da conta criada para este polo.
   - `POLO_URL`: a URL `https://...` pública do túnel deste polo.
   - `POLO_PORTA`: porta local do `/ping` (padrão `8787`).
   - `ALLOWED_ORIGINS`: origens permitidas no CORS (ex.: `https://venti-experience.vercel.app,http://127.0.0.1:5500`). **Obrigatório** para que o navegador aceite a resposta do `GET /ping` (`Access-Control-Allow-Origin` para a origem exata do site); sem a origem listada aqui, o `pingCheck.js` (`mode: 'cors'`) falha e o polo é ignorado.
4. Inicie o serviço:
   ```bash
   node heartbeat.mjs
   ```

Para encerrar corretamente (enviando status `offline` antes de sair), use `Ctrl+C` (`SIGINT`) ou `SIGTERM`.

## Como a equipe liga a conta ao polo no Supabase

O `heartbeat_polo` atualiza a linha da tabela `public.servidores_polos` onde `host_id = auth.uid()`. Por isso, antes de colocar o PC do polo no ar:

1. No painel do Supabase, acesse **Authentication → Users** e crie (ou localize) o usuário do polo com `POLO_EMAIL` e `POLO_SENHA`.
2. Copie o **User UID** (`id` UUID) desse usuário.
3. Acesse **Table Editor → `servidores_polos`**, localize (ou crie) a linha do polo correspondente (ex.: `polo = 'Canaã'`) e cole esse UUID na coluna `host_id`.
4. Salve. A partir desse momento, o `heartbeat.mjs` passa a atualizar `url_endpoint`, `status` e `ultima_atualizacao` dessa linha automaticamente.
