-- Trivento Experience — minigame de Medicina Veterinária "Clínica Veterinária" (Sala 5) no ranking do jogo.
--
-- Dois modos, cada um com o seu ranking (ranking_minigames, jogo_id abaixo) e valendo até 150 no ranking geral
-- (juntos, 300: o mesmo teto por curso de Agronomia e Engenharias):
--   vet_pequenos · cirurgia de pequenos animais (cão / gato)
--   vet_grandes  · odontologia equina
-- bruto_max 1000 = pontuação máxima da partida (5 etapas até 850 + bônus de tempo até 150 − penalidades).
-- duracao 20: o servidor recusa resultado registrado menos de 20 s (− 3 s de folga) depois de iniciar_minigame.
-- O jogo registra pelo mesmo caminho dos outros minigames: iniciar_minigame / registrar_minigame
-- (migration 20261205010000_desafios_ranking.sql). O ranking geral da Veterinária (soma dos dois recordes)
-- é montado no navegador a partir de ranking_minigames: não precisa de view nova.
-- Mantenha igual ao CATALOGO de assets/js/desafios.js (o teste tests/minigames-ranking.test.cjs confere).
--
-- Soma máxima do ranking geral passa de 3.300 para 3.600. A bolsa não muda: continua contas + a PRIMEIRA
-- partida de minigame (até 300), e um modo da Veterinária vale no máximo 150 (bolsa_faixas fica igual).

insert into public.desafios (id, curso, pontos, tipo, duracao, bruto_max) values
  ('vet_pequenos', 'medvet', 150, 'minigame', 20, 1000),
  ('vet_grandes', 'medvet', 150, 'minigame', 20, 1000);
