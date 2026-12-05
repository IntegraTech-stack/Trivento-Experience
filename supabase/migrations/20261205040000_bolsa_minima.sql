-- Trivento Experience — BOLSA MÍNIMA: todo visitante cadastrado tem pelo menos 10% (decisão de 05/12/2026).
--
-- Faixas (só visitantes; nota de bolsa = contas + a primeira partida de minigame, congelada):
--   0 a 1.199 pontos → 10%  ·  1.200 a 1.999 → 20%  ·  2.000 ou mais → 30%
-- A faixa de 600 deixa de existir (a mínima já começa em 0). Alunos continuam sem bolsa.
--
-- O jogo não mostra nada disso (a bolsa é surpresa). O time de marketing vê a lista em bolsas_jogadores
-- (contato + nota + bolsa) e decide para quem mandar mensagem.

delete from public.bolsa_faixas where tipo = 'visitante' and min_pontos = 600;
insert into public.bolsa_faixas (tipo, min_pontos, percentual) values ('visitante', 0, 10)
  on conflict (tipo, min_pontos) do update set percentual = excluded.percentual;
