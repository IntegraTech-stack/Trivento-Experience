# Biomedicina — bugs das cutscenes (rodada 3, Fase 1)

Como reproduzir: kit de captura headless (Chrome) com a "tira de filme" (vários instantes numa imagem):
`?bio=emergencia&fase=cobra:ab&tira=0.5,2,4,...` (cobra), `abelha:ab`, `roxo:ab`, `cobra:amb` (ambulância);
`&vp=390x844` simula celular em pé. Tempos em segundos do filme.

## Cobra (cenas.js, abertura ≈14 s)
| # | Momento | Bug | Causa provável |
|---|---|---|---|
| C1 | 6,4–11,0 s | **A PERNA DO PESCADOR É UM RETÂNGULO SOLTO** (calça + bota, 30 px) flutuando no meio da tela, sem corpo em cima e sem chegar à borda. | `planoCapim` desenha calça e bota com `R(...)` em coordenadas absolutas (`by-30`, `by-9`), sem hierarquia: nada liga a perna ao quadril/corpo. |
| C2 | 9,9–11,0 s | No susto a perna inteira SOBE 4 px e descola do chão (bota no ar, sem joelho dobrar). | `sobe` soma a mesma constante em todas as peças: translada o bloco em vez de dobrar joelho/tornozelo. |
| C3 | 9,6–10,1 s | A mordida acerta a BOTA, não o tornozelo; o "tornozelo à mostra" é uma faixa de 3 px quase invisível. | Alvo da cobra = `bx - 2` (borda da bota), não um ponto do corpo. |
| C4 | 8,6–10,0 s | Selo "SLOW" cobre o texto "AI! Socorro!" (celular) e encosta na barra de título. | Posição fixa `ALT_BARRA + 6`, a mesma linha das falas. |
| C5 | 11,0–14,0 s | Close do tornozelo = fundo liso cor de pele com um círculo; não há pé nem perna. | Plano desenhado como "papel de parede" sem anatomia. |
| C6 | 11,2–14 s | A cabeça da cobra em destaque usa pixels 3× maiores que os do resto da cena (mistura de escalas). | `Px.draw(..., { esc: 3 })` DENTRO da cena já ampliada por `u` → pixel 6× ao lado de pixel 2×. |
| C7 | 0–6,4 s | Linha da vara começa num ponto fixo (`px+5, mY-13`) e não na mão do boneco; no plano médio (esc 2) fica no ombro. | Vara com coordenadas independentes do boneco. |
| C8 | 3,0–6,4 s (celular) | No plano médio o pescador fica colado na borda esquerda. | `px = SW*0.3` sem margem para a largura do boneco em esc 2. |

## Ambulância (cenas.js, ≈11,6 s)
| # | Momento | Bug | Causa provável |
|---|---|---|---|
| A1 | 0–2,5 s | A "maca" é uma linha de 1 px no ar entre os paramédicos, fora das mãos; aos 0,5 s passa da borda esquerda. | Maca com coordenadas próprias (`x-2, chao-15`), sem ligação às mãos. |
| A2 | 2,3–3,0 s | O paramédico da frente se sobrepõe ao pescador (corpos um em cima do outro). | Destino `px - 44` ignora a largura dos bonecos. |
| A3 | 3,0 s → | O pescador nunca deita na maca: a ambulância sai "vazia" (quebra de continuidade). | Não existe ação "deitar na maca". |
| A4 | 7,4–10 s | Na chegada as portas não abrem e a maca não entra; a traseira da ambulância fica fora da tela. | Plano termina com a ambulância parada em `SW/2-60`. |

## Abelha (emergencia.js, abertura antiga 7,2 s)
| # | Momento | Bug | Causa provável |
|---|---|---|---|
| B1 | 0–3 s | Pessoa de frente enquanto "anda para a direita"; abelha de 6 px quase invisível. | Boneco 'down'; abelha em escala 1 na cena pequena. |
| B2 | 3–5,6 s | Corte da pele com CÉU AZUL em cima (a pele parece paisagem) e ferrão boiando. | `cortePele` reaproveita o céu do campo. |
| B3 | 6–7,2 s | Faixa da sirene cobre as pernas da pessoa. | Faixa em `H-56` por cima da cena, sem reservar espaço. |
| B4 | — | Não há "1 MIN" nem câmera lenta; corte brusco por flash branco. | Abertura curta da rodada 1. |

## Roxo (emergencia.js, abertura antiga 7,2 s)
| # | Momento | Bug | Causa provável |
|---|---|---|---|
| R1 | 1,3–2,6 s | Selo "PAFT!" encosta no texto "PAFT! O braço na quina!". | Mesmo ponto fixo do selo SLOW. |
| R2 | 1,4 s | O braço "bate" na quina mas o boneco está de frente, longe da mesa (o anel aparece no ar). | Impacto num ponto da mesa, não no braço. |
| R3 | 2,9 s | Rótulo "DERME" aparece primeiro no canto e depois pula de lugar. | Posição calculada com `cam` do quadro anterior. |
| R4 | — | Não há a mancha mudando de cor com "1 DIA / 3 DIAS / 7 DIAS". | Não implementado. |

## CAUSA RAIZ (comum a todas)
1. **Sem hierarquia de personagem:** perna, bota, maca, vara e braço são retângulos com coordenadas
   absolutas, calculadas cada uma por si. Qualquer animação (susto, andar, levantar) move uma peça e
   esquece as outras → partes soltas.
2. **Sem linha do tempo:** cada cena é um `if (t < 3.0) ... else if (t < 6.4)` com números mágicos;
   selos, falas e rótulos usam posições fixas e se sobrepõem.
3. **Mistura de escalas:** sprites ampliados (esc 2–3) dentro de uma cena já ampliada por `u`.
4. **Ordem de desenho manual** (capim, cobra, bota) sem camadas nomeadas.

## Correção (Fases 2–3)
- `rig.js`: boneco por ARTICULAÇÕES (quadril → joelho → tornozelo → pé; ombro → cotovelo → mão;
  pescoço → cabeça). Cada osso começa exatamente onde o anterior termina; poses são só ângulos.
- `cine.js`: linha do tempo com planos, keyframes com easing, câmera (zoom inteiro), camadas nomeadas
  (fundo, meio, personagens, frente, efeitos, interface), SLOW/1 MIN, tremor, flash, cortes e fades;
  selos e falas em faixas reservadas; MODO DE DEPURAÇÃO (tecla D ou `?biodebug=1`).
- Toda a cena usa UMA escala de pixel por plano (sem sprites ampliados dentro da cena).
