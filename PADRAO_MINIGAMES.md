# Padrão dos minigames — Trivento Experience

O modelo é a **Emergência da Biomedicina** (o Hospital Municipal Daniel Gonçalves). Todo minigame novo, ou
refeito, segue o que está aqui. Não invente outro estilo: use as peças prontas.

As peças:

| Peça | Arquivo | O que faz |
|---|---|---|
| `DL.Moldura` | `assets/js/minigames/biomedicina/molde.js` | a janela: canvas de pixel art, barra de cima, Sair, voltar, troca de tela, botões, cartão, dica, efeitos, sons, salvamento |
| `DL.Moldura.Jogo` | `assets/js/minigames/biomedicina/jogo.js` | a partida: pontos e combo, faixa da missão, guia com balão, faixa de status, dica automática, resultado |
| `DL.Moldura.Px` / `.Arte` | `biomedicina/pixel.js`, `biomedicina/arte.js` | os desenhos: paleta, bonecos, rosto, balão, ícones, medalhas, estrelas |
| `DL.Padrao` | `assets/js/minigames/padrao-minigame.js` | o atalho: perfil, abertura, "Como jogar", partida e resultado em poucas chamadas |
| `DL.MG` | `assets/js/minigames/ui-minigame.js` | a base de tudo (fonte, caixa, cores). Não mude: outros minigames usam |

Só um minigame fica aberto por vez. Sem perfil, a moldura é a da Biomedicina; com perfil, é do minigame que abriu.

---

## 1. Abertura

- A primeira tela é a **abertura**: título grande (fonte 3×, branco com contorno escuro), uma frase amarela
  embaixo ("Escolha o desafio") e **cartões de escolha**.
- Cada cartão tem: ilustração em pixel art (ou ícone 3× num fundo de cor), nome (2× se couber), até 2 linhas de
  frase e as **3 estrelas** do melhor resultado. Cartão bloqueado: cinza, cadeado e "Em breve".
- Deitado: cartões lado a lado. Em pé: um embaixo do outro, ilustração à esquerda.
- Botões de baixo (no máximo 3): centralizados, 28 px acima do fim (ex.: Nível, Como jogar, Voltar).
- Os cartões entram subindo, um depois do outro (0,3 s entre eles).
- Pronto: `Padrao.telaAbertura({ titulo, subtitulo, opcoes, escolher, botoes: Padrao.botoesBaixo([...]) })`.

## 2. Instruções

- Ensina **jogando**: a faixa da missão diz o que fazer agora, a guia fala em balões curtos (até ~12 palavras),
  a mãozinha mostra onde tocar/arrastar na 1ª vez. Parado 8 s: a dica volta sozinha (seta mais forte).
- O botão **"?"** na faixa da missão mostra a dica de novo.
- Jogo de ação (precisa saber os controles antes): **cartões "COMO JOGAR"** antes de começar, 1 a 2 frases cada,
  no máximo 3 cartões, o último com o botão "Jogar!". Aparecem sozinhos só na 1ª vez
  (`Padrao.primeiraVez(perfil, 'comoJogar')`); depois, pelo botão "Como jogar" da abertura.
- Pronto: `Padrao.comoJogar([{ texto }, { texto }], () => DL.Moldura.ir(partida()))`.

## 3. HUD (de cima para baixo)

1. **Barra de cima** (18 px lógicos): título à esquerda (amarelo), pontos (estrela + número) e **Sair** à direita.
   O título encolhe sozinho: use `tituloCurto: ['versão média', 'curta']`; nunca fica cortado no meio.
2. **Faixa da missão** (24 px; em tela estreita, 36 px em 2 linhas): selo amarelo com o ícone, a frase do que
   fazer agora e as **etapas** (bolinhas: feita = ✓ verde, agora = amarela pulsando). O selo "x2/x3" do combo
   aparece junto. O "?" fica na ponta direita.
3. **Faixa de status** (18 px; 12 px em tela baixa): rosto, 2 linhas (quem / o quê), uma barra e um texto à
   direita. Na emergência: paciente, saúde, "piora em 1:18". Em outro jogo: o placar, a vez de quem, o tempo.
   `ui.faixa = { look, nome, sub, v, direita }` (ou uma função, para mudar a cada quadro).
4. **O jogo** começa em `DL.Moldura.Jogo.topo()`. Nada do jogo fica embaixo das faixas.

A guia: retrato 34×34 logo abaixo das faixas, à esquerda, com o balão à direita (ou o balão sobre o boneco,
quando ele está na cena). Na Biomedicina é a enfermeira; no perfil, `guia: look` (bonecos padrão do jogo; só o
Tony tem visual próprio).

## 4. Posição dos botões

- **Sair**: sempre no canto de cima à direita, na barra.
- **Voltar** (de uma estação para a sala, de uma fase para o mapa): canto de cima à esquerda, na barra, com seta.
  Em tela estreita fica só a seta. Pelo `ui.estacao = { titulo, curto, rotulo, voltar }`.
- **Ação principal** (Continuar, Jogar de novo, Entendi): amarela, embaixo e no centro, pulsando de leve.
- Botões de escolha (cartões): no meio da tela, grandes.
- Ação secundária: cinza ou creme, ao lado (ou embaixo, se não couber) da principal.
- **Toque**: todo botão aceita o dedo numa área de **44 px** de tela, mesmo que o desenho seja menor.

## 5. Botão de sair

- Fora da partida (abertura, resultado): sai direto e devolve o jogador ao mesmo lugar do mapa.
- **No meio da partida**: pergunta "Sair agora?" + uma frase (perfil `textoSair`, ex.: "O progresso desta
  partida se perde.") com **[Continuar]** (amarelo, principal) e **[Sair]** (vermelho). Esc abre e fecha a pergunta.
- Tocar Sair várias vezes rápido não pula a pergunta.

## 6. Pausa

- A pergunta "Sair agora?" **congela** o jogo (nada anda, o relógio para).
- Cartão aberto ("Você sabia?", "Como jogar"): o tempo da partida para e a tela de baixo não recebe toques.
- App em segundo plano: o laço para e, na volta, o passo de tempo é limitado (não pula o jogo para frente).
- Não há botão de pausa separado: a pergunta de sair é a pausa.

## 7. Fontes e tamanhos

- Só a fonte de pixel do jogo (`DL.MG.escreve`, modo clássico). Tamanhos em **escala inteira**: 1× para textos,
  2× para nomes e títulos de cartão, 3× para o título da abertura.
- Linha de texto: 9 a 12 px lógicos. Nunca corte palavra no meio: quebre a linha (`quebra`) ou encurte com "…".
- Português correto, com acentos. Frases curtas.

## 8. Tamanho da tela e pixels

- O canvas tem o lado menor com ~170 a 230 px lógicos e é ampliado em **escala inteira** (2× no celular, 4× no
  monitor), sem suavizar (`image-rendering: pixelated`). Deitado ou em pé, as telas se desenham a partir de
  `DL.Moldura.W` e `.H`.
- Proibido: círculos lisos, cantos arredondados de CSS, desfoque, sombra suave, degradê liso, emoji, ícone vetorial.
  Sombra é bloco de pixel; degradê é em faixas (`Px.transicao`, `Px.dither`).

## 9. Paleta

As cores de interface (`DL.MG.COR`):

| Uso | Cor |
|---|---|
| contorno / fundo | `#1b1422` / `#120e18` |
| texto | `#2b2231` (tinta), `#4d5160` (secundário) |
| papel (caixas, cartões) | `#f6ecd2` (creme), `#fffaf0` (claro) |
| principal / destaque | `#ffd23a` (amarelo) |
| certo | `#3fae5a`, escuro `#257a3b`, claro `#9ee6a6` |
| errado | `#d8433b`, claro `#ff9a8a` |
| informação | `#3d7fd6` (azul) |
| faixas do HUD | `#2c3550` → `#232a40`, linha `#47557a`, status `#1d2338` |

Os desenhos usam as 32 cores de `Px.PAL` (rampas de 3–4 tons).

## 10. Acerto e erro

- **Acerto** (`Jogo.acerto(x, y)`): pontos × combo **no lugar da ação**, faíscas, um quadro congelado
  ("hit-stop"), som "certo". Combo: 1º acerto x1, 2º x2, do 3º em diante x3.
- **Erro** (`Jogo.erro(x, y, texto)`): **não tira pontos**; quebra o combo, a tela treme de leve, som "errado".
  Uma palavra só onde errou (ou nenhuma); a explicação vem no balão da guia. Nunca dois textos de erro juntos.
- Nunca existe "game over": o jogo dificulta (tempo, piora), mas sempre dá para terminar.

## 11. Sons

Sons curtos sintetizados (`DL.Moldura.som(nome)`), bem baixos, só se o jogo tem som ligado:
`clique` (botão), `pega` (pegar para arrastar), `certo`, `errado`, `cartao` (cartão/missão nova), `fase` (fim de
etapa, banner), `estrela` (cada estrela no resultado), `bip`. Música própria é opcional e para ao sair.

## 12. Transições

- Troca de tela: escurece em 0,22 s, troca, clareia em 0,25 s (`DL.Moldura.ir(tela)`).
- Cartões e janelas entram subindo com um pequeno "passa e volta" (0,3 s).
- Banner (faixa grande) para momentos especiais: "COMPLICAÇÃO!", "SUBIU: TÉCNICO!".
- Cutscene: tela inteira, sem barra (`semBarra`), com Sair disponível.

## 13. Tela de resultado

- Caixa creme no centro sobre o fundo de festa.
- Título: "PERFEITO!" (3 estrelas), "MUITO BEM!" (2) ou "CONCLUÍDO!" (1).
- **3 linhas = 3 estrelas**, uma por vez: Acertos · Velocidade (dentro do tempo-alvo) · Sem erros. Um minigame com
  outra regra manda as suas 3 linhas (`linhas`) e as estrelas (`estrelas`), sem mudar a pontuação dele.
- Medalha (bronze, prata, ouro) caindo à direita, o selo do **rank**, as conquistas novas ("+N conquistas" se
  não couberem), o nível e a posição no ranking local (top 5, "RECORDE!").
- Fim: **Continuar** → "O que você aprendeu" (até 3 cartões) → figurinhas → Jogar de novo / Voltar. Sem
  "aprendeu" e sem figurinhas: o próprio resultado termina com **Jogar de novo** e **Voltar**.
- Pronto: `Padrao.resultado({ titulo, grupo, id, tempoAlvo, deNovo, voltar, voltarRotulo })`.

## 14. Recompensa

- Pontos da partida + bônus (rápido +300, sem erros +300) somados na tela de resultado.
- Estrelas guardadas por desafio e por nível (o melhor fica). A soma das estrelas sobe o **rank**.
- Conquistas (uma vez cada), figurinhas (Biomedicina), ranking local por nível.
- Salvamento: cada minigame tem a sua chave (`Padrao.perfil({ chave })`); nunca apague nem renomeie a chave de um
  minigame já publicado (é o progresso dos jogadores).

## 15. Celular

- Testar sempre em **360×640, 390×844, 844×390, 768×1024 e 1366×768**.
- Em pé: missão em 2 linhas, faixa de status com 2 linhas, cartões um embaixo do outro, botões empilhados se não
  couberem lado a lado. Deitado baixo: faixa de status de 1 linha.
- Girar a tela no meio da partida: tudo se redesenha, nada se perde.
- Nada de botões do HUD do mapa por cima: enquanto a moldura está aberta, o corpo recebe `moldura-aberta` e o HUD
  do jogo some.
- Toque, mouse e caneta (pointer events); arrastar funciona com o dedo; teclado: Esc = sair.

---

## Como fazer um minigame novo (resumo)

```js
const perfil = DL.Padrao.perfil({ nome: 'Vôlei', chave: 'trivento-volei', grupos: ['volei'],
  niveis: [{ id: 'facil', nome: 'Fácil', cor: '#3fae5a' }, { id: 'medio', nome: 'Médio', cor: '#4ea2e3' }, { id: 'dificil', nome: 'Difícil', cor: '#e0a33a' }],
  guia: lookDoProfessor });
const M = DL.Moldura;
const abertura = () => DL.Padrao.telaAbertura({ titulo: 'VÔLEI', subtitulo: 'Escolha a dificuldade', opcoes, escolher: (op) => comecar(op) });
function comecar(op) {
  DL.Padrao.comoJogar([{ texto: 'Mova o jogador e rebata a bola.' }], () => M.ir(partida(op)));
}
function partida(op) {
  const ui = DL.Padrao.partida({ grupo: 'volei', id: op.id, etapas: [...], icone: 'play', texto: 'Faça 5 pontos',
    faixa: () => ({ nome: 'Professor 2 × 3 Você', sub: 'Primeiro a 5 vence', v: null, direita: 'Seu saque' }) });
  return { titulo: 'Vôlei · Partida', pontos: true, update(dt) { ... }, draw(g, t) { ...; ui.missao.draw(g); }, toque(tipo, x, y) { ... } };
}
DL.Padrao.abrir(game, abertura(), perfil);
```

Uma tela é `{ titulo, tituloCurto, pontos, entrar(), sair(), update(dt), draw(g, t), toque(tipo, x, y), botoes,
semBarra, semUI }`. O jogo desenha a partir de `M.Jogo.topo()`.

---

## Lista de checagem (todo minigame, antes de entregar)

**Abertura e instruções**
- [ ] Abre pela abertura padrão (título grande, cartões de escolha com 3 estrelas, botões embaixo).
- [ ] Ensina jogando: missão com etapas, guia com balão, mãozinha na 1ª vez, "?" funciona, dica automática.
- [ ] Jogo de ação tem "Como jogar" (até 3 cartões curtos), sozinho só na 1ª vez.

**HUD e botões**
- [ ] Barra de cima com título (sem corte), pontos e Sair no canto direito.
- [ ] Faixa da missão e faixa de status no lugar padrão; o jogo começa em `Jogo.topo()` e nada fica por baixo.
- [ ] Voltar (se houver) no canto esquerdo da barra.
- [ ] Ação principal amarela, embaixo, no centro. Todo botão com área de toque de 44 px.

**Sair e pausa**
- [ ] Sair no meio da partida pergunta "Sair agora?"; Continuar volta exatamente de onde parou.
- [ ] A pergunta e os cartões congelam o jogo e o relógio.
- [ ] Sair devolve o jogador ao mesmo lugar do mapa, com o controle de volta.

**Visual**
- [ ] Só pixel art, escala inteira, sem suavizar. Sem círculo liso, canto arredondado, desfoque, sombra suave,
      degradê liso, emoji ou ícone vetorial.
- [ ] Cores da paleta; fonte de pixel em 1×/2×/3×; português com acentos; nenhum texto cortado.
- [ ] Bonecos padrão do jogo (só o Tony com visual próprio).

**Jogo**
- [ ] Acerto: pontos no lugar, faísca, som. Erro: não tira pontos, quebra combo, uma mensagem só.
- [ ] Sem game over. Regras e pontuação do minigame preservadas.
- [ ] Resultado padrão: 3 linhas/3 estrelas, medalha, rank, Jogar de novo e Voltar.
- [ ] Progresso salvo na chave do minigame; jogar de novo não apaga o melhor resultado.

**Testes**
- [ ] 360×640, 390×844, 844×390, 768×1024 e 1366×768, com prints.
- [ ] Certo, errado, repetir, sair no meio, entrar de novo, toques rápidos repetidos, girar a tela.
- [ ] Nenhum som, relógio ou tela "preso" depois de sair. Console sem erros.
- [ ] `for f in tests/*.test.cjs; do node "$f"; done` passa; arquivo novo em `index.html` e no `sw.js` (RELEASE novo).
