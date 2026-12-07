# Biomedicina — balanceamento dos níveis (rodada 3, Fase 5)

Todos os números ficam nos DADOS: `D.NIVEIS` e `D.EVENTOS` (dados-emergencias.js) e `DL.BioDados.antidoto.niveis`
(dados-antidoto.js). Mudou um número aqui? Mude lá também.

## Como escolher o nível
Botão **"Nível: …"** no menu da EMERGÊNCIA! e na bancada do microscópio (toque para trocar). O nível fica salvo.
**Plantão** começa trancado: abre com uma medalha (qualquer) no Normal ou no Difícil.

## Emergência (sala) e microscópio

| | Fácil | Normal | Difícil | Plantão |
|---|---|---|---|---|
| Relógio "piora em" (s, recomeça a cada estação) | 120 | 80 | 55 | 40 |
| Saúde cai por segundo | 0,006 | 0,012 | 0,018 | 0,024 |
| Complicação (relógio acabou): saúde cai | 0,12 | 0,18 | 0,22 | 0,26 |
| Dica automática parado (s) | 6 | 9 | não tem | não tem |
| Botão "?" | sem limite | sem limite | 1 vez | 1 vez |
| Eventos na sala (s entre eles) | não tem | 45–70 | 28–45 | 18–30 |
| Prazo para resolver um evento (s) | — | 10 | 8 | 6 |
| Erro custa tempo (s) | 0 | 2 | 5 | 8 |
| Multiplicador de pontos | ×1 | ×1,5 | ×2 | ×3 |
| Tempo-alvo da estrela de Velocidade | ×1,4 | ×1 | ×0,85 | ×0,75 |
| Microscópio: iscas (células normais) | ×0,7 | ×1 | ×1,4 | ×1,8 |
| Microscópio: relógio da lâmina (s) | — | — | 150 | 110 |
| Microscópio: faixa de foco nítido | 0,10 | 0,07 | 0,05 | 0,04 |
| Figurinhas LENDÁRIAS | não | não | sim | sim |

Regras que valem em todos: errar **nunca tira pontos** (quebra o combo, conta erro e, do Normal para cima, custa tempo);
**não existe game over** (a saúde para em 12%; a complicação piora o paciente e conta como erro).

Eventos (sorteados; tocar no "!" resolve, +50 × nível; passou do prazo = a saúde cai e conta erro):
alarme do monitor (−0,08), paciente agitado na maca (−0,10), faltou gaze no armário (−0,06).
Não aparece evento no lugar da estação que o jogador precisa usar agora.

## Laboratório do Antídoto (dados-antidoto.js)

| | Fácil | Normal | Difícil | Plantão |
|---|---|---|---|---|
| Toxinas | 2 | 3 | 3 (uma escondida) | 4 (com uma intrusa) |
| Iscas na lente | 0 | 2 | parecidas | 5 |
| Peças para escolher | 3 | 4 | 5 | 6 |
| Dicas no Montar | sempre | ao pedir | nunca | nunca |
| Dose (vezes a encher) | 4 | 5 | 7 | 8 |
| Velocidade do marcador | 0,8 | 1,05 | 1,35 | 1,6 |
| Faixa verde | 34% | 26% | 20% | 17% |

## Por que esses números
- **Fácil** precisa ser possível para quem nunca viu o jogo: relógio longo (2 min por estação), dica aos 6 s, sem
  eventos, faixa de foco larga, poucas iscas.
- **Normal** é o jogo da rodada 2 (os números de antes ficaram iguais) mais eventos raros.
- **Difícil** tira a dica automática e limita o "?" a uma vez; o relógio de 55 s ainda dá tempo de andar e fazer a estação
  com calma, mas sem parar.
- **Plantão** é para quem já tem medalha: 40 s por estação, eventos frequentes, erro custa 8 s.

## Testes feitos (2026-12-07)
Cobra e abelha, do começo do laboratório até "PACIENTE ESTÁVEL!", nos 4 níveis (Chrome sem janela, ações simuladas):
todos terminam, sem erros no console. Pontos de uma partida perfeita (só LAB + aplicar): Fácil ~3,5 mil, Normal ~6,5 mil,
Difícil ~9 mil, Plantão ~16 mil. No Plantão parado, o relógio acaba aos 40 s (complicação) e o evento ignorado custa 8 s.
**A testar com alunos:** se o Plantão está difícil demais para 40 s; se o Fácil precisa de mais tempo no celular.
