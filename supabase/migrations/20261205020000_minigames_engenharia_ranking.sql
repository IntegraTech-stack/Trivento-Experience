-- Trivento Experience — minigames de engenharia (Sala 7: ponte, cidade, engrenagens) no ranking do jogo.
--
-- O total de estrelas das 3 fases (0 a 9) vira pontos no ranking geral: bruto_max 9 → até 100 pontos cada
-- (os três somam 300, como o minigame de Agronomia). O jogo registra pelo mesmo caminho dos outros minigames:
-- iniciar_minigame / registrar_minigame (migration 20261205010000_desafios_ranking.sql). As estrelas por fase
-- continuam em minigame_progresso (migration 20261205000000_minigame_progresso.sql).
--
-- duracao 3: entre abrir a partida (quando o teste começa) e registrar não há tempo mínimo (3 s − 3 s de folga).
-- Mantenha igual ao CATALOGO de assets/js/desafios.js (o teste tests/minigames-ranking.test.cjs confere).
--
-- Soma máxima do ranking geral passa de 3.000 para 3.300. As faixas da bolsa (bolsa_faixas) não mudam aqui.

insert into public.desafios (id, curso, pontos, tipo, duracao, bruto_max) values
  ('eng_ponte', 'engenharias', 100, 'minigame', 3, 9),
  ('eng_cidade', 'engenharias', 100, 'minigame', 3, 9),
  ('eng_engrenagens', 'engenharias', 100, 'minigame', 3, 9);
