# Quadra de Vôlei Online (Praça Jovem)

Sistema de vôlei de areia online (`1v1`, `2v2`, `3v3`) na Praça Jovem, construído sobre a mesma base de fila ("Got Next"), sincronização WebSocket e câmera de transmissão da Quadra de Basquete.

## Arquivos
- **Motor de regras (puro):** `assets/js/minigames/quadra-volei-logica.js` (`DL.QuadraVoleiLogica`)
- **Rede / Realtime:** `assets/js/online/quadra-volei-rede.js` (`DL.Online.QuadraVolei`)
- **Runtime / Câmera / HUD:** `assets/js/minigames/quadra-volei.js` (`DL.QuadraVolei`)
- **Estilos:** `assets/css/quadra-volei.css`
- **Integração no mapa:** `assets/js/maps/praca.js`, `index.html`, `sw.js`

## Fila ("Got Next") e Regras de Set
- **6 spots no chão:** `A1..A3` (lado norte, `y < 48`) e `B1..B3` (lado sul, `y > 48`) na calçada lateral (`x = 12.6 * T`).
- **Modos:** `1v1`, `2v2` (5s de contagem) e `3v3` (3s de contagem) com balanceamento automático.
- **Set:** até `15` pontos (vantagem mínima de 2 pontos), rally point e rodízio de sacador.

## Controles
- **WASD / Setas:** mover
- **Shift:** correr
- **Espaço / Botão esquerdo:** saque (segurar e soltar na zona verde para saque viagem) / salto de cortada junto à rede (com timing bar)
- **F:** manchete (1º toque) / levantamento (2º toque) / largadinha no ar
- **Shift + F:** peixinho (mergulho defensivo)
- **Ctrl / Botão direito:** bloqueio na rede
- **Esc:** sair da fila ou da partida
