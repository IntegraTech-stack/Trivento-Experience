# HUD: minimapa, chat e tutorial

O minimapa ocupa o canto inferior esquerdo, antes reservado ao chat. Ele usa os tiles, objetos, portais, jogador e atores remotos já presentes na cena, sem novas consultas de rede. A camada estática fica em cache por mundo/versão; a posição do jogador é desenhada a 10 fps. O botão do cabeçalho recolhe o minimapa e salva a preferência neste navegador.

O chat fica no canto inferior direito, acima do celular ou dos botões de toque. Moedas/XP e tutorial compartilham um grupo na faixa inferior central, com o saldo acima das instruções. As dicas de interação e mensagens ficam acima desse grupo, acompanhando sua altura. Em telas de toque, as instruções de teclado permanecem ocultas, como antes.

O X do tutorial aparece com o mouse sobre o quadro ou com foco por teclado. A preferência é salva imediatamente em `venti-tutorial-controles-oculto-v1`. Ao recarregar, o tutorial começa oculto para impedir que apareça por um instante antes da leitura da preferência. Se o armazenamento estiver indisponível, o X ainda funciona durante a sessão. `DL.TutorialControles.mostrar()` restaura as instruções. O estado recolhido do minimapa usa `venti-minimapa-recolhido`.

As molduras, cores e botões seguem o estilo Sunset Pixel Art existente. O layout tem ajustes para telas médias, celulares deitados, áreas seguras e interface ampliada. As animações respeitam a preferência de movimento reduzido.

## Arquivos

- Novos: `assets/js/ui/minimapa.js`, `assets/css/minimapa.css`, `assets/js/ui/tutorial-controles.js`.
- Alterados: `assets/css/chat-sala.css`, `assets/css/game.css`, `assets/css/minigames.css`, `assets/js/ui/carteira.js`, `index.html`, `sw.js`.
- Testes novos: `tests/minimapa.test.cjs`, `tests/tutorial-controles.test.cjs`.

## Validação

Os 74 arquivos de teste passaram, incluindo o envio, foco, minimização e troca de sala do chat. O minimapa passou em 50 verificações; o tutorial foi testado com armazenamento bloqueado, atualização por outra aba, cancelamento da animação e movimento reduzido.

No Edge foram conferidos os layouts 1366×768, 800×600, 844×390 e 640×320, com minimapa, saldo, tutorial, chat e controles sem sobreposição. Também foi conferida a interface ampliada a 120% em 800×600. O X apareceu por foco, devolveu o foco ao jogo ao fechar e a preferência permaneceu após recarregar; o recolhimento do minimapa também persistiu. A verificação visual do chat usou sua interface existente sem uma sessão real de multiplayer.

Implementação coordenada: Claude Code trabalhou no minimapa; Antigravity no layout inicial do chat e tutorial; Codex consolidou os componentes, persistência, responsividade e integração. Alterações locais, sem commit ou push nesta tarefa.
