# Quadra de Futebol Society Online (Praça Jovem)

Sistema de futebol street / society online (`1v1`, `2v2`, `3v3`) na Praça Jovem, estendendo a base de fila ("Got Next"), sincronização WebSocket e câmera de transmissão utilizada nas quadras de Basquete e Vôlei.

## Arquivos
- **Motor de regras (puro):** `assets/js/minigames/quadra-futebol-logica.js` (`DL.QuadraFutebolLogica`)
- **Rede / Realtime:** `assets/js/online/quadra-futebol-rede.js` (`DL.Online.QuadraFutebol`)
- **Runtime / Câmera / HUD:** `assets/js/minigames/quadra-futebol.js` (`DL.QuadraFutebol`)
- **Estilos:** `assets/css/quadra-futebol.css`
- **Integração no mapa:** `assets/js/maps/praca.js`, `index.html`, `sw.js`

## Fila ("Got Next") e Regras de Partida
- **6 spots no chão:** `A1..A3` (Time A, norte) e `B1..B3` (Time B, sul) na calçada ao lado do campo (`x = 12.6 * T`).
- **Modos:** `1v1`, `2v2` (5s de contagem) e `3v3` (3s de contagem) com balanceamento automático e goleiros IA em ambos os gols.
- **Partida:** 3 minutos (`180s`) ou quem fizer `5` gols primeiro. Em caso de empate ao fim do tempo, entra em **Gol de Ouro** (próximo gol vence).

## Controles
- **WASD / Setas:** mover
- **Shift:** correr
- **Espaço / Botão esquerdo:** chute (com Shot Meter; sem posse = bote; `Shift + Espaço` sem posse = carrinho)
- **F:** passe rasteiro
- **R:** lançamento / cavadinha
- **Q / E:** corte seco / elástico (`E` sem bola = bote)
- **Ctrl / Botão direito:** contenção defensiva
- **Esc:** sair da fila ou da partida
