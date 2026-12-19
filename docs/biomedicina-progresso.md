# Biomedicina — progresso dos minigames

## RODADA 3 (prompt-rodada-3-completo.md) — cutscenes sem bugs, Laboratório do Antídoto, desafio

Se a conversa reiniciar: leia esta tabela e siga da primeira fase não concluída. Sem commit/push.

| Fase | O quê | Status |
|---|---|---|
| 1 | Diagnóstico dos bugs + leitura das referências | concluída |
| 2 | Base de cutscene: rig (personagem por articulações) + linha do tempo + depuração | concluída |
| 3 | Pixel art + cutscenes novas (cobra, abelha, roxo, ambulância) | concluída |
| 4 | Laboratório do Antídoto (cobra e abelha) | concluída |
| 5 | Dificuldade, tempo, eventos, pontuação, microscópio mais difícil | concluída (falta parte do microscópio) |
| 6 | Sala de emergência e interface | pendente |
| 7 | Testes e revisão final (sem commit) | pendente |

**Fase 1 — feito.** `docs/biomedicina-referencias.md` (as 9 imagens de referência estão em `~/Downloads/`,
não em `referencias/`; associadas pelo conteúdo; nada copiado para o jogo) e `docs/biomedicina-bugs-cutscenes.md`
(bugs com o momento em segundos e a CAUSA RAIZ). Bug da perna: em `cenas.js/planoCapim` a calça e a bota
eram retângulos em coordenadas absolutas, sem corpo nem hierarquia; no susto o bloco inteiro subia.
Como ver: kit headless com a "tira de filme" (`sonda.js ?tira=...`, `&vp=390x844` para celular).

**Fases 2 e 3 — feito.** Arquivos novos em `assets/js/minigames/biomedicina/`:
`rig.js` (boneco por articulações: quadril→tronco→pescoço→cabeça, ombro→cotovelo→mão, quadril→joelho→tornozelo→pé;
IK de 2 ossos para mãos e pés; poses parado, anda, corre, pesca, assustado, caído, deitado, comemora, carrega, aponta),
`cine.js` (linha do tempo: planos, transições, keyframes com easing, camadas fundo/meio/personagens/frente/efeitos,
SLOW e selos "1 MIN/1 DIA", rótulos e balões, botão Pular, escala inteira), `cenas-arte.js` (cenários e objetos
desenhados por código), `dados-cenas.js` (tempos, falas, selos e rótulos — tudo em dados), `cenas.js` reescrito
(as 4 cutscenes). Registrados no `index.html` e no `sw.js` (RELEASE 2026-12-06-biomedicina-6).
O bug da perna acabou porque a perna agora é o mesmo osso do corpo: o pé é calculado a partir do quadril.
Verificado em monitor (1620×940), tablet (820×1180) e celular em pé (390×844).
**Depuração escondida:** tecla **D** (ou `?biodebug=1`) durante a cutscene: P/espaço pausa, ←/→ quadro a quadro,
−/+ velocidade, C salva a foto do quadro.

**Fase 4 — feito.** `dados-antidoto.js` (níveis, toxinas, formatos, textos) + `antidoto.js` (estações `antidoto` no LAB e
`aplicar` na maca). Cobra: Maca › Bancada (exame) › LAB › Maca (aplicar). Abelha: + LAB em "MODO EDUCATIVO" depois da
adrenalina. Passos: reconhecer a cobra (amostra errada = aviso), achar as toxinas na lente (cinzas = erro; no Difícil uma
fica escondida), montar o Y (peça complementar; erro mostra a comparação lado a lado), encher no ritmo até a DOSE, aplicar
(no sangue cada Y gruda na sua toxina e a célula de defesa "come"; faltou = COMPLICAÇÃO, volta ao LAB, sem game over).
Sala ganhou o lugar "LAB". Figurinhas "Antídoto (cobra)" e "Antídoto (abelha)". Nível por `Bio.Jogo.dificuldade`
(seletor fica para a Fase 5). Testado em Fácil, Normal, Difícil (com complicação) e Plantão, cobra e abelha, sem erros.
Como ver: `http://127.0.0.1:8765/?biomed=emergencia` (servidor local) → Cobra → vá ao LAB depois da bancada.

**Correções depois do teste com mouse (2026-12-07):** o tubo do exame de sangue só encaixava numa fenda minúscula
(agora vale soltar em qualquer parte do ANALISADOR; arrastáveis pequenos têm área de toque de 24 px); as telas do LAB
começam abaixo do retrato da enfermeira e da barra de saúde (a barra de ritmo do Produzir ficava escondida); nomes das
cobras quebram linha; seringa na bandeja; a missão da sala volta a mostrar a próxima estação. Cutscenes: o rig usa as
proporções "cabeçudas" dos bonecos do jogo (Rig.MC); os closes de perna/pé/braço usam as longas (o.real → Rig.MR).

**Fase 5 — feito.** Níveis Fácil/Normal/Difícil/Plantão por dados (`D.NIVEIS`; Plantão abre com medalha no Normal,
com banner "PLANTÃO LIBERADO!"); botão "Nível" nos dois menus; estrelas e medalhas POR NÍVEL; relógio "PIORA EM" ao lado
da saúde (recomeça a cada estação; acabou = COMPLICAÇÃO: tela pisca, saúde cai, conta erro); eventos na sala
(`D.EVENTOS`: alarme do monitor, paciente agitado, faltou gaze); "?" limitado a 1 no Difícil/Plantão; dica automática só
no Fácil/Normal; erro custa tempo; pontos × nível; paciente com pele/cabelo sorteados (`D.VARIACOES`); ranking local
(5 melhores por desafio e nível, "RECORDE!" no resultado); lendárias só no Difícil+; conquistas novas (Chave certa,
Imparável, Tudo sob controle, Plantão completo). Microscópio: mais iscas, relógio e foco mais exigente por nível, erro
custa tempo. Valores: docs/biomedicina-balanceamento.md.
**Fase 5 — ficou para depois (microscópio):** lâmina que "seca", sujeira na lâmina, pedidos do médico em ordem, o
desafio "Laudo" e o Plantão de lâminas em sequência.

**Correção (2026-12-07) — a última etapa da emergência não abria.** Na sala, clicar na maca procurava a PRIMEIRA
estação da maca; na cobra e na abelha a maca tem duas ("Arraste" no começo e "Aplique o antídoto" no fim), então a
última respondia "Já cuidamos disso!" e nunca abria. Agora vale a estação atual (e o lugar dela tem prioridade quando
os retângulos da maca e do LAB se encostam). Na etapa de aplicar: soltar a seringa vale pela agulha OU pelo corpo
perto do círculo (errou = aviso "No círculo verde!"), a animação do sangue ficou ~2× mais rápida e o relógio
"PIORA EM"/saúde param enquanto o jogador só assiste (`tela.semRelogio`).
**Tela da maca de perto refeita** (`Bio.Sala.macaPerto`): piso, maca com armação/rodas/grades, colchão, travesseiro
sob a cabeça, manta nos pés, soro pingando com o tubo até o braço, monitor com o batimento da saúde; paciente maior
(até 4×), suor com dor e coração no fim; anel no machucado; fichas aplicadas com ✓. Usada também nos "Sinais de
alerta" (abelha). A picada no tornozelo e o roxo/braço estavam desenhados fora do corpo: posições corrigidas.
**Tela da injeção:** a mão era um "cotoco" (uma elipse); agora tem palma, 4 dedos com nós e unhas, polegar, tendões,
antebraço que afina até o pulso (desenhado coluna a coluna, sem serrilhado) e a manga do avental; usa a pele sorteada.

## RODADA 2 (prompt-melhoria.md) — qualidade, clareza e diversão

| Fase | O quê | Status |
|---|---|---|
| 1 | Auditoria honesta (`docs/biomedicina-auditoria.md`) | concluída |
| 2 | Sistema de pixel art (paleta, sprites, bonecos, efeitos, galeria) | concluída |
| 3 | Clareza e gamificação (missão, etapas, guia, combo, medalha, rank, conquistas, álbum, relatório) | concluída |
| 4 | EMERGÊNCIA! Cobra refeito (abertura, ambulância, sala de emergência jogável) | concluída |
| 5 | CAÇA NO MICROSCÓPIO refeito (procurados, foco, lentes) | concluída |
| 6 | Abelha e Roxo no novo padrão + menu com cartazes | concluída |
| 7 | Acabamento e desempenho | concluída |
| 8 | Revisão final (sem commit) | concluída |

**Fase 2 — feito.** `pixel.js` (Bio.Px): paleta de 32 cores, sprites com contorno e cache, sombra, xadrez,
brilho, seta, balão, móveis 3/4, paralaxe, os BONECOS PADRÃO do jogo (DL.makeSheet) com estados e deitado.
`molde.js` ganhou hit-stop, flash e partículas faísca/gota/poeira. Ver: `?biomed=galeria` (2 páginas).

**Fase 3 — feito.** `jogo.js` (Bio.Jogo): faixa da MISSÃO com ícone + etapas + "?", GUIA (enfermeira com
rosto e balão), dica automática após 8 s parado, COMBO x2/x3 (erro quebra o combo e NÃO tira pontos),
resultado com 3 linhas = 3 estrelas + MEDALHA + RANK + CONQUISTAS, "O que você aprendeu" (3 cartões) e
figurinhas com raridade que viram (também no Álbum). Regras em `dados-emergencias.js` (D.REGRAS, RANKS, CONQUISTAS).

**Fase 4 — feito.** `cenas.js`: abertura da cobra (~14 s, planos alternados, SLOW, close no tornozelo,
"Reconheça a cobra!") e AMBULÂNCIA (~11,5 s, cidade do interior ao entardecer, HOSPITAL 5 DE OUTUBRO).
`sala.js`: a SALA JOGÁVEL (o boneco anda, a enfermeira guia, seta, monitor cardíaco, saúde que piora sem
game over) com as estações maca (arrastar: ajuda → paciente, mito → lixeira com "NÃO!"), bancada (tubo →
ANALISADOR → 1 MIN) e armário (frascos com cobras nos rótulos). Abelha e Roxo já usam a sala (Fase 6 revisa).
Como ver: entre na sala de Biomedicina → maca EMERGÊNCIA! → Cobra (ou `?biomed=emergencia`).

**Fase 5 — feito.** Microscópio: quadro de PROCURADOS (cartaz com a célula + dica de 1 linha), arrastar com
inércia, rodinha de FOCO (borrado em blocos → nítido com faísca; só marca nítido), lente x10/x40 (Plasmodium
e espirilos pedem x40), células com 2 quadros de animação, guia no toque em célula normal, combo/medalha/
"O que você aprendeu", mapa maior. Mantidos: 3 lâminas, ordem de liberação, salvamento, tempo da lâmina 3
(agora sem game over: acabar o tempo só tira a estrela de Velocidade). Bancada com medalhas e o rank.

**Fase 6 — feito.** Abelha (com ambulância) e Roxo (direto na sala de primeiros socorros) usam a sala
jogável com estações próprias; as pessoas das aberturas viraram o boneco padrão. Menu com cartazes
ilustrados (cena em miniatura, frase, 3 estrelas e a medalha).

**Fase 7 — feito.** Toques aleatórios em todas as telas sem erro; a interface da partida desliga ao sair;
som só por Bio.som; docs `biomedicina-conferir.md` (textos novos) e `biomedicina-como-criar-variacoes.md`
(formato da sala/estações, regras de pontos) atualizados. 11/11 testes passando.

**Fase 8 — feito.** Revisão final sem commit: fora da Biomedicina mudaram só `index.html` (scripts) e
`sw.js` (PRECACHE + RELEASE `2026-12-06-biomedicina-5`).

---

## RODADA 1 (prompt-completo.md)

Se a conversa for reiniciada: leia este arquivo e continue da primeira fase não concluída.
Regra: **sem commit, push, branch, merge, rebase ou pull.**

## Fases

| Fase | O quê | Status |
|---|---|---|
| A | Reconhecimento (só leitura) | concluída |
| B | Arquitetura e esqueleto | concluída |
| C | Emergência: Cobra | concluída |
| D | Microscópio: mecânica base (Lâmina 1) | concluída |
| E | Microscópio: lâminas 2 e 3 + Livro | concluída |
| F | Emergência: Abelha | concluída |
| G | Emergência: Roxo (hematoma) | concluída |
| H | Acabamento geral | concluída |
| I | Revisão final | concluída |

## Descobertas (Fase A)

**Tecnologia.** HTML + canvas 2D puro, sem framework nem build. Entrada: `index.html` carrega os
scripts em ordem (`<script src>`); tudo pendura em `window.DL`. Cada script novo precisa entrar
também no `PRECACHE` do `sw.js` (e trocar o `RELEASE`), senão `tests/pwa-cache.test.cjs` falha.
Testes: `node tests/<nome>.test.cjs` (sem npm). Para rodar: servir a pasta (ex.: `python -m http.server`)
e abrir `index.html`. Atalhos: `?mapa=rua`, `?mapa=faculdade-sala3-citologia`, `?menu=0`.

**Mapas.** `DL.registerMap({ id, tiles, items, enter, use, useLabel, overlay, leave, key })`
(`engine/world.js`). Troca de mapa: `game.goTo(id, spawn)` (fade) ou `game.loadMap`. O jogador
interage com `E`/botão "Interagir" no item mais perto que tenha `ix/iy` e um `useLabel`.
Fluxo: menu → aeroporto → pista → cabine → cockpit (voo por anéis) → chegada → lago → rua
(Faculdade Serra Dourada + DataLab) → faculdade → salas.

**Minigames (modelo).** O voo do avião é um mapa inteiro (cockpit.js). O modelo mais próximo do
que precisamos é o de "janela própria": `DL.Minigames[id] = { titulo, curso, abrir(game), aberto() }`
(ex.: o antigo `minigames/agro-drone.js`, hoje `minigames/drone/`): um painel por cima do jogo, `game.locked = true` enquanto aberto
(o jogador fica parado no mesmo lugar), `Esc`/Fechar devolvem o controle. Há também a base
`ui/minigame.js` (canvas + tempo) e `minigames/comum.js` (engenharia, estrelas 1–3 no localStorage).

**Bonecos e paleta.** `engine/sprites.js`: `DL.charFrame(look, dir, pose)` devolve o boneco
(22×31) já com contorno escuro; `DL.LOOKS.player` tem as cores. Mapas usam `DL.isoKit` (box, poly)
para objetos isométricos. Fonte de pixels 5×7 com acentos: `DL.MapaBrasil.fonte` (aeroporto-mapa.js).

**Diálogos / Tony / toque.** Balões HTML (`engine/baloes.js`), `game.toast(texto)`. Tony só no
cockpit. Teclado + joystick e botão "Interagir" no celular (game.js).

**Pontos, coleção, som, salvamento.** Ranking/pontos: `desafios.js` (precisa de catálogo +
migration Supabase — fora do escopo). Progresso de minigames: localStorage (`venti-minigames`) +
Supabase com lista fixa de ids. **Não existe álbum/coleção.** Som: `DL.sfx` (WebAudio sintetizado:
blip, door, water, chord...).

**Onde entrar.**
- (a) FORA: mapa `rua`, na calçada em frente à Faculdade Serra Dourada / DataLab — uma tenda
  "Biomedicina" de primeiros socorros.
- (b) DENTRO: `faculdade-sala3-citologia` (Sala 3 · Aula prática de Citologia Clínica, que já é a
  sala de Biomedicina em `desafios.js`) — uma bancada com microscópio e placa "Biomedicina".
- As entradas são acrescentadas por um arquivo novo que "embrulha" `use/useLabel/enter` desses
  mapas (mesmo truque que `rua.js` usa com a faculdade), sem editar os arquivos dos mapas.

## Decisões
- Pasta própria: `assets/js/minigames/biomedicina/` + `assets/css/biomedicina.css`.
- Janela própria (painel) por cima do jogo, canvas de pixel art em escala inteira; tamanho lógico
  se adapta à tela (em pé ou deitado).
- Salvamento: localStorage `trivento-biomedicina` dentro de try/catch (o salvamento do jogo
  tem lista fixa de minigames no Supabase; não mexemos nele).
- Não entra no ranking (exigiria migration no Supabase).

## Arquivos criados / alterados
Novos (pasta `assets/js/minigames/biomedicina/`):
- `molde.js` — DL.Bio: janela, laço, toque, fade, componentes (Botão, Cartão técnico, Dica de toque,
  Cartão de ação, Arrastar e soltar, Barra de saúde, Pontos, partículas, faixa, tremor), tela de resultado,
  som (só se o jogo tem DL.sfx), salvamento `trivento-biomedicina` (localStorage + try/catch)
- `arte.js` — ícones, mãozinha, selos ✓/✗, estrelas, moldura das figurinhas
- `dados-emergencias.js` — DADOS do EMERGÊNCIA! (cenários, fases, cartões, textos técnicos)
- `dados-laminas.js` — DADOS do microscópio (elementos, lâminas) e a lista do ÁLBUM
- `album.js` — tela do Álbum / Livro de descobertas
- `emergencia.js` — EMERGÊNCIA!: menu, sequência abertura → fases → resultado; mecânicas `cartoes`, `exame`,
  `frasco`, `capilares`, `linhaTempo`; aberturas `cobra`, `abelha`, `roxo` e `simples`
- `emergencia-arte.js` — arte: pescaria, jararaca, campo de flores, pessoa andando, abelha, corte da pele,
  braço de perto, sala de casa, paciente na maca, laboratório, analisador, tubos, béquer, frascos, hospital,
  figurinhas
- `microscopio-arte.js` — microscópio da bancada, células e micro-organismos, máscara redonda, figurinhas
- `microscopio.js` — CAÇA NO MICROSCÓPIO: bancada, visão do microscópio, resultado
- `entradas.js` — a maca (EMERGÊNCIA!) e a bancada (microscópio), as duas na Sala 3 de Biomedicina
  (embrulha use/useLabel/leave do mapa)
- `assets/css/biomedicina.css`
- `docs/biomedicina-progresso.md` (este), `docs/biomedicina-conferir.md`, `docs/biomedicina-como-criar-variacoes.md`

Alterados (só o necessário):
- `index.html` — +1 `<link>` do CSS e +10 `<script>` (antes do menu/login)
- `sw.js` — os arquivos novos no PRECACHE e RELEASE novo (exigido por tests/pwa-cache.test.cjs)

## Como testar
- Servir a pasta e abrir `index.html?mapa=faculdade-sala3-citologia&menu=0` (Sala 3 · Citologia, a sala de
  Biomedicina): no canto direito da frente, a maca com a placa vermelha "EMERGÊNCIA!"; logo atrás, a
  bancada com a placa verde "MICROSCÓPIO" → chegar perto e `E` / "Interagir".
- Atalhos: `&biomed=emergencia` ou `&biomed=microscopio` abrem o minigame direto.
- `node tests/<nome>.test.cjs` (todos passam).

### Fase C (Cobra) — testado
Abertura 6 s (pescaria → cobra chega → "Cuidado!" → bote com flash e selo SLOW → marcas e inchaço →
sirene "Leve ele ao hospital!"), "Pular". Fase 1 cartões 2×2 (certo verde ✓ +100; errado treme ✗ "MITO!"),
cartão VOCÊ SABIA?. Fase 2 arrastar o tubo (volta se soltar longe) → analisando 3 s com selo 1 MIN →
Normal coagula / Paciente NÃO coagula! → +100 → cartão COAGULAÇÃO. Fase 3 arrastar frasco (errado: treme,
✗, frase, volta, −50 mínimo 0; certo: "+" verdes, barra enche, pé desincha, FASE CONCLUÍDA!) → cartão do soro
→ resultado (estrelas por erros, figurinha "Soro anti-botrópico" no álbum). Testado em 1280×720 e celular
em pé 390×844.

### Fases D e E (Microscópio) — testado
Bancada → "Olhar no microscópio" → visão redonda (zoom 2×) com a lâmina maior que o círculo: arrastar move,
limites nas bordas, minimapa (tocar/arrastar nele também move). Elementos em posições sorteadas a cada
partida, tremendo 1 px. Toque curto: alvo = anel verde, +100, cartão técnico; normal = anel cinza, frase,
−25 (mínimo 0). "Achados: n/N" com casinhas "?" que mostram o bichinho achado. Ao achar tudo: faixa
LÂMINA CONCLUÍDA! → resultado (estrelas por erros, figurinhas novas no Livro, próxima lâmina liberada).
Lâmina 2 (Bactérias) e 3 (Parasitas, barra de tempo de 120 s que para com o cartão aberto; ao zerar:
O TEMPO ACABOU!). Cadeado: "Conclua a anterior!". Progresso salvo em localStorage `trivento-biomedicina`.

### Fase F (Abelha) — testado
Abertura 7 s: campo de flores, a pessoa passeando, a abelha voa em zigue-zague até o braço e pica ("Ai! Uma
abelha!"), corte da pele com o ferrão de farpas, o estojo de veneno pulsando e o veneno espalhando, rótulos
ESTOJO DE VENENO e FERRÃO COM FARPAS, sirene. Fase 1 cartões com o braço de perto (o ferrão some quando acha
"Raspar"). Fase 2 sinais de alerta (paciente com rosto inchado, manchas, falta de ar). Fase 3 Adrenalina.
4 ícones novos: rosto, pulmão, manchas, coceira.

### Fase G (Roxo) — testado
Abertura 7 s: correndo pela sala, bate o braço na quina da mesa (PAFT!), corte da pele com EPIDERME, DERME e
CAPILAR, o capilar estoura e o sangue vaza. Fase 1 tocar nos 3 capilares estourados (de 6; gotinhas pingando;
ao tocar o sangue vaza). Fase 2 linha do tempo arrastando vermelho → roxo → verde → amarelo (errado: "Ainda
não!", volta). Fase 3 primeiros cuidados com o braço roxo na sala. Os 3 cenários ativos no menu.

### Fase H (Acabamento) — feito
Fade entre todas as telas; sons via `DL.sfx` (o jogo já tinha); partículas nos acertos, tremor nos erros;
celular em pé (390×844) e monitor (1280×720) conferidos em todas as telas; teste de estresse (40 toques
aleatórios por vez, fechar no meio com Esc, reabrir, trocar de minigame) sem erro e sem deixar o jogo
travado; piscinas fixas de partículas/textos e sprites em cache (nada criado a cada quadro no desenho
principal). Criados `docs/biomedicina-conferir.md` e `docs/biomedicina-como-criar-variacoes.md`.

### Fase I (Revisão final) — feito
- Mapas carregados um a um (aeroporto, pista, cabine, cockpit, chegada, lago, rua, faculdade, sala 3,
  DataLab): nenhum erro de console além do aviso do service worker ao abrir por `file://` (já existia).
- Entradas conferidas: rua → "Biomedicina: EMERGÊNCIA!" na tenda; sala 3 → "Biomedicina: CAÇA NO MICROSCÓPIO".
- Os 11 testes `node tests/*.test.cjs` passam.
- `git status`: alterados só `index.html` e `sw.js`; o resto é novo (pasta biomedicina, css, 3 docs).
- Sem commit/push (regra do pedido).

Pendências / limites conhecidos:
- Testado em Chrome sem tela (headless) em 1280×720 e 390×844; vale um teste num celular de verdade.
- Os pontos da Biomedicina não entram no ranking (precisaria de migration no Supabase).
- Os textos técnicos aguardam o professor (`docs/biomedicina-conferir.md`).
- Ganchos de teste deixados no código (inofensivos): `?biomed=`, `Bio.entrada`, `Bio._avanca`, `tela._teste`.

### Ajuste pedido depois da Fase I (2026-12-06)
Os dois minigames ficam na sala de Biomedicina: a tenda da rua foi removida e o EMERGÊNCIA! agora abre
numa maca de primeiros socorros (placa vermelha) no canto da Sala 3, ao lado da bancada do microscópio
(placa verde "MICROSCÓPIO"). O mapa `rua` não tem mais nada da Biomedicina.
