# Streetball da Praça Jovem

O basquete usa a sala `praca` e o canal Supabase Realtime existente, via WebSocket. Não cria tabelas, migrations ou outro canal por partida.

## Componentes

- `assets/js/minigames/streetball-logica.js`: regras determinísticas, fila de seis spots, times equilibrados de 1 a 3 jogadores, estamina, posse, arremessos, passes, defesa e placar.
- `assets/js/minigames/streetball.js`: controles, HUD, visão da quadra, espectadores e ciclo da partida. A Praça chama seus hooks de entrada, atualização, teclado, desenho e saída.
- `assets/js/online/streetball-rede.js`: validação do protocolo e sessão de transporte. Reutiliza a eleição e os membros de `online/realtimeManager.js`.

O membro eleito da sala executa as regras; os demais enviam comandos e recebem snapshots. Não há simulação física independente em cada cliente. A autoridade pode ser um espectador. A perda de autoridade encerra a partida, pois o snapshot de desenho não contém um checkpoint completo da física. A fila pode formar uma nova partida após o encerramento.

## Controles

Entre em um dos spots luminosos da calçada para aguardar. Times com o mesmo tamanho iniciam a contagem; 1v1 e 2v2 aguardam 5 segundos e 3v3 aguarda 3 segundos. Andar para fora ou usar Esc permite deixar a fila.

| Controle | Ação |
| --- | --- |
| WASD / setas | Mover |
| Shift | Correr |
| Espaço / botão esquerdo | Segurar e soltar arremesso; toco/rebote sem bola |
| F | Passe |
| Ctrl + F | Passe picado |
| Q / E / Z / X | Crossover / giro / pernas / costas |
| Ctrl / botão direito | Postura defensiva |
| R | Roubo |
| Esc / Sair | Deixar fila ou partida |

A partida vai até 11 pontos; cestas dentro do arco valem 1 e fora valem 2. Após roubar ou pegar um rebote defensivo, leve a bola para fora do arco antes de arremessar. A janela verde do medidor fica entre 0,78 e 0,90.

## Transporte e limites

As mensagens carregam versão, sala, ID do membro, sequência e tipo. Comandos aceitos: `spot`, `entrada` e `sair`. Estados aceitos: `fila`, `partida` e `encerrar`. Entrada e snapshots usam os validadores das regras. Estados só são aceitos do membro eleito; comandos só são aceitos de membros presentes na Praça. O host aplica comandos somente aos participantes correspondentes.

Limites: seis participantes, 16 eventos por snapshot, mensagens de até 24 KiB de texto JSON, até 40 comandos e 25 mensagens de estado por segundo por membro, duas solicitações de sincronização por segundo. O runtime envia entradas a aproximadamente 20 Hz e snapshots a 12 Hz; eventos críticos podem antecipar o envio. Sequências antigas e callbacks de salas anteriores são descartados. Espectadores pedem o estado atual ao entrar.

### Fronteira de confiança

Presence e Broadcast são dados enviados por clientes. O SDK usado neste projeto não fornece uma identidade autenticada de remetente em cada callback Broadcast. Conferir o ID declarado contra o Presence e a autoridade impede pacotes acidentais de salas erradas, mas não impede que um cliente modificado se passe por outro membro. A autoridade no navegador também pode alterar a simulação. Este modo não implementa proteção contra trapaças nem resultados competitivos persistidos no banco.

Uma competição com resultados confiáveis exige um processo servidor que autentique cada conexão e execute as regras. O serviço atual `servidor-polo/heartbeat.mjs` fornece descoberta e ping; ele não executa o basquete. Nenhuma credencial de servidor deve ser colocada no frontend.

## Verificação

Execute `node --test tests/*.test.cjs`. Os testes de regras cobrem filas/modos, determinismo, estamina, arremesso verde, bandeja/enterrada, passes, interceptação, roubo, limpeza, toco, rebote e validação. Os testes de transporte executam dois ou mais clientes com o Realtime real e um transporte simulado para verificar autoridade, espectadores, limites, replay e saída de sala.

Os testes com canvas simulado verificam execução de código, não aparência visual ou latência de uma conexão real. A validação visual e uma partida em dispositivos distintos devem ser feitas separadamente. Nenhum navegador é aberto pelos testes.
