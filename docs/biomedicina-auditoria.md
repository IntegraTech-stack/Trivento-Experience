# Biomedicina — auditoria honesta (rodada 2)

Feita jogando as versões da rodada 1 (capturas em 1280×720 e celular em pé 390×844).

## O que está feio
- Cenas sem profundidade: fundos chapados (parede lisa + piso), quase sem sombra, sem luz, sem objeto de cena.
- O paciente na maca é uma tira de 54×12 px: não se lê como pessoa de longe, nem muda de expressão.
- Pessoas da abertura (pescador cortado na cintura, pessoa de 14 px no campo) não seguem os bonecos padrão
  do jogo, que são bem mais bonitos (`DL.makeSheet`, 22×31, contorno, andar em 4 direções).
- Frascos, tubos e máquina são caixas simples; o analisador é um retângulo com uma tela.
- Microscópio: as hemácias são discos iguais; o fundo da lâmina é rosa liso; o círculo não tem lente nem vida.
- Cores escolhidas na hora, arquivo por arquivo: sem paleta, sem rampas de luz/sombra.

## O que está confuso
- Cobra, fase 1: "Toque nas ações CERTAS" pressupõe que o jogador saiba o que é certo. Quem não é da área chuta.
- Cobra, fase 2 (exame): o jogador arrasta um tubo e assiste; não entende por que "não coagular" importa.
- Cobra, fase 3 (soro): os nomes "anti-botrópico/crotálico/elapídico" não dizem nada a um leigo; a única pista
  é uma faixa de texto "Cabeça triangular = jararaca", e a cobra da abertura nunca foi apresentada como pista.
- Não há indicação de "onde estou": nada mostra que são 3 etapas nem em qual delas o jogador está.
- Microscópio: não diz O QUE procurar antes de olhar. O "?" nas casinhas não ajuda a reconhecer o alvo.

## O que está chato
- Tudo é "tocar num cartão" ou "arrastar uma coisa para um lugar". Não há espaço, movimento, personagem.
- Nenhuma tensão: o paciente não piora, não há tempo, não há combo, não há surpresa.
- Aberturas curtas (6–7 s) e com um único plano fixo: parecem slides.
- Não há personagem que converse com o jogador; o feedback é um texto flutuante.

## Onde o jogador se perde
- Depois de um erro na fase de cartões não há explicação do porquê; só "MITO!".
- Ao fechar o cartão técnico não fica claro que a fase terminou.
- No microscópio, sem saber o que é um Plasmodium, o jogador toca ao acaso (e perde 25 pontos por toque).

## Pontuação sem sentido
- Pontos aparecem, mas não servem para nada: não há rank, recompensa ou comparação.
- Regras diferentes em cada lugar (cartão errado = 0, frasco errado = −50, célula normal = −25) e nenhuma explicada.
- Estrelas só contam erros; velocidade e acerto em sequência não valem nada.

## O que está lento
- Nada trava, mas a escala da cena da abertura redesenha o filme inteiro a cada quadro (ok); o campo da abelha
  pinta o gramado pixel a pixel por quadro (pode pesar em celular fraco) — passará a ser cache.

## As 10 mudanças de maior impacto (em ordem)
1. Sala de emergência JOGÁVEL: o boneco anda pelo hospital e vai às estações (maca, bancada, armário).
2. Missão sempre visível (ícone + 6 palavras) e trilha de etapas com ícones (1 Socorro › 2 Exame › 3 Soro).
3. Guia (enfermeira, boneco padrão) com balões curtos e rosto que muda; seta no chão para o próximo objetivo.
4. Pistas visuais no lugar de nomes: rótulo do soro com o desenho da cobra; quadro de PROCURADOS no microscópio.
5. Sistema de pixel art: paleta única de 32 cores em rampas, sprites por dados, contorno, sombra, animação.
6. Pontuação clara: número no lugar da ação, COMBO x2/x3, bônus de velocidade, resultado em 3 linhas + medalha.
7. Cutscenes em planos (aberto, close, câmera lenta), com ambulância e chegada ao Hospital 5 de Outubro.
8. Paciente que piora devagar (monitor cardíaco) e melhora ao acertar — tensão sem game over.
9. Microscópio com foco e lentes x10/x40, inércia ao arrastar, células com animação.
10. Rank (Estagiário › Técnico › Biomédico › Doutor(a)), conquistas, álbum com raridade e carta virando,
    e o relatório "O que você aprendeu".

## O novo fluxo (adaptado ao que já existe)
1. Sala 3 → maca vermelha → menu com cartazes ilustrados (Cobra, Abelha, Roxo) com medalha e estrelas.
2. Abertura em planos (12–15 s), terminando no pedido de socorro e em "Reconheça a cobra!".
3. Ambulância (10–12 s): paramédicos, viagem pela cidade do interior do Pará, Hospital 5 de Outubro.
4. Sala de emergência: o boneco anda; a enfermeira guia; a seta aponta a estação; o monitor mostra o paciente.
5. Estação 1 (maca): arrastar objetos certos para o paciente e os mitos para a lixeira.
6. Estação 2 (bancada): tubo → Analisador → "1 MIN" → Normal coagula × Paciente líquido.
7. Estação 3 (armário): frascos com a cobra desenhada no rótulo; arrastar o certo para o paciente.
8. Paciente estabiliza e agradece → resultado (Acertos, Velocidade, Sem erros, estrelas, medalha, rank).
9. "O que você aprendeu" (3 cartões) → figurinha virando → Jogar de novo / Voltar ao jogo.
10. Microscópio: quadro de PROCURADOS → lâmina com foco e lentes → mesmo resultado, rank e livro.
