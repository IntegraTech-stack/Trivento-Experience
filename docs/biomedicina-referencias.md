# Biomedicina — leitura das referências (rodada 3)

As imagens NÃO estão em `referencias/` (lá só há prints de salas). Elas estão em `~/Downloads/` com nomes de
câmera (`1000324368.jpg` … `1000324380.jpg`): são prints de Reels do perfil **8bit_sciences**.
Associei pelo conteúdo. **Nenhuma imagem foi copiada para o jogo**: servem só como inspiração de
composição, ângulo, ordem dos acontecimentos e tipo de rótulo. Toda a arte do jogo é desenhada por código.

| Arquivo | Vídeo | Momento |
|---|---|---|
| 1000324368.jpg | "How Snake Venom Work" | cobra enrolada ao lado do pé, 2 marcas no tornozelo, selo "▶▶ 1 MIN" |
| 1000324369.jpg | idem | cobra levanta a cabeça, boca aberta, presas à mostra |
| 1000324370.jpg | idem | o bote: a cobra morde o tornozelo |
| 1000324373.jpg | idem | corte por dentro da pele, selo "▶ SLOW", duas presas perfurando |
| 1000324374.jpg | "How Bruise Work" | braço em close, a quina/viga de madeira por cima, mancha vermelha |
| 1000324377.jpg | idem | corte da pele, viga descendo com 3 setas brancas, "SLOW" |
| 1000324375.jpg | idem | a mancha roxa de perto, em anéis de roxo |
| 1000324378.jpg | "How bee stink work" | campo de flores, abelha voando ao lado da perna |
| 1000324380.jpg | idem | corte da pele com o ferrão farpado e o estojo de veneno |

## ref-cobra (3 prints de fora + 1 corte)
- **O que acontece:** uma cobra amarelo-oliva, enrolada no chão de terra, chega perto de um pé descalço;
  levanta a cabeça, abre a boca (presas brancas grandes, boca vermelha), dá o bote e morde o TORNOZELO.
  Depois aparecem duas marcas escuras com uma gota amarela (veneno) e a pele em volta avermelha.
- **Câmera:** plano baixo, fixo, na altura do chão. A perna entra pela direita, CORTADA SÓ PELA BORDA DA
  TELA (vem de cima, da calça arregaçada). A cobra ocupa o terço de baixo à esquerda.
- **Elementos:** floresta em 3 camadas de verde (troncos marrons com manchas, copas em blocos), raios de luz
  diagonais claros, partículas brancas no ar, chão de terra com pedrinhas (pontilhado), brotos de capim.
- **Rótulos:** selo no canto de cima-esquerda: "▶▶ MIN" (tempo acelerado) e "▶ SLOW" (câmera lenta),
  letra pixelada branca com contorno.
- **Corte por dentro:** visão lateral da pele em faixas: epiderme (células redondas rosadas em fileiras),
  derme (rosa com fibras onduladas), vaso sanguíneo (tubo vermelho com hemácias), gordura (bolhas amarelas),
  músculo (fibras longas em tubos, estriadas). Fundo de cima escuro. As DUAS PRESAS descem do maxilar
  (gengiva rosa, osso amarelo) e furam até a derme; o veneno amarelo sai pela ponta.
- **Ordem provável:** chão/floresta → cobra se aproxima → levanta a cabeça → bote (SLOW) → mordida →
  corte por dentro (presas, veneno, SLOW) → tempo passa (1 MIN) → marcas e vermelhidão por fora.

## ref-abelha (2 prints)
- **O que acontece:** uma abelha listrada (amarelo/preto, asas translúcidas) voa perto de uma perna; pousa e
  ferroa. No corte, o ferrão escuro com farpas fica cravado; o estojo de veneno (bolsinha clara) fica em
  cima, fora da pele; pontinhos amarelos (veneno) se espalham na derme.
- **Câmera:** perna em close à direita (bermuda cáqui por cima, perna cortada só pela borda da tela);
  à esquerda o campo de flores com morros e nuvens ao fundo (paralaxe). Céu azul-claro com raios de luz.
- **Rótulos:** "VENOM SAC" (estojo de veneno) e "BARBED STINGER" (ferrão com farpas), com linhas finas
  brancas ligando o texto ao objeto.
- **Camadas:** epiderme (células rosadas), derme rosa com fibras, nervos finos amarelos com bolinhas,
  vaso vermelho, uma faixa azul, gordura amarela em polígonos, pelo (fio marrom) atravessando.
- **Ordem provável:** campo → abelha voa em curvas → pousa → ferroada → corte (ferrão + estojo bombeando) →
  veneno espalha.

## ref-roxo (3 prints)
- **O que acontece:** uma peça grossa de madeira (viga/quina) bate no braço; depois, por dentro, a pressão
  amassa a pele e os capilares estouram (hemácias vazando); por fora a mancha cresce e escurece.
- **Câmera:** braço/mão em close, de cima, sobre fundo escuro quadriculado; a madeira entra pelo canto.
  No corte, a viga empurra a pele para baixo (a pele afunda na forma da viga).
- **Rótulos:** "EPIDERMIS", "DERMIS", "CAPILLARY" (vamos usar EPIDERME, DERME, CAPILAR) com linhas e um
  quadradinho na ponta; 3 setas brancas grandes apontando para baixo; selo "▶ SLOW".
- **Camadas:** epiderme (fileira de células), derme em listras rosadas onduladas, capilares vermelhos finos,
  gordura amarela em polígonos embaixo.
- **Mancha por fora:** anéis concêntricos em blocos (rosa → roxo claro → roxo → roxo escuro no centro).
- **Ordem provável:** braço → madeira desce (setas) → impacto → corte (pressão, capilar estoura, SLOW) →
  por fora a mancha cresce e muda de cor com o tempo.

## O que levamos para o jogo (sem copiar)
- Enquadramento baixo com a perna/braço cortados SÓ pela borda da tela e sempre ligados ao corpo.
- Floresta/campo em 3–4 camadas com paralaxe, raios de luz e partículas no ar.
- Selos de tempo no canto ("SLOW", "1 MIN", "1 DIA"...) e rótulos curtos com linha até o objeto.
- O corte lateral da pele em faixas (epiderme, derme, vaso, gordura, músculo) desenhado do nosso jeito.
- Paleta e estilo: os do jogo (paleta de 32 cores de `pixel.js`, contorno escuro, luz de cima-esquerda).
- Crédito de inspiração: perfil 8bit_sciences (anotado aqui; o jogo não tem tela de créditos própria da Biomedicina).
