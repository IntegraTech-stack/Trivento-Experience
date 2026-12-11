# Biomedicina — como criar variações (só editando os arquivos de dados)

Os dois minigames leem tudo de dois arquivos:

- `assets/js/minigames/biomedicina/dados-emergencias.js` — os cenários do **EMERGÊNCIA!**
- `assets/js/minigames/biomedicina/dados-laminas.js` — as lâminas do **CAÇA NO MICROSCÓPIO** e o **álbum**

Não precisa mexer em mais nada para criar um cenário ou uma lâmina nova. Depois de salvar, recarregue o
jogo (Ctrl+F5) e teste. Escreva frases curtas e marque todo texto técnico com `// CONFERIR COM O PROFESSOR`.

---

## 1. Um NOVO cenário de emergência (ex.: queimadura)

Desde a rodada 2, cada cenário é: **abertura** (um filme curto) → **ambulância** (opcional) → a **SALA
JOGÁVEL** (o jogador anda com o boneco e cuida do paciente em ESTAÇÕES) → resultado.

1. Abra `dados-emergencias.js` e copie um cenário inteiro (do `{` com `id: 'abelha'` até o `},` dele).
2. Cole no fim da lista `D.emergencias` (antes do `];`).
3. Troque:
   - `id`: um nome curto sem espaço, ex. `'queimadura'` (é usado para salvar as estrelas).
   - `nome` (no cartaz do menu), `titulo` (em cima da tela), `cor`, `cartaz` (frase curta do cartaz).
   - `icone`: um dos ícones prontos (lista em `arte.js`, objeto `ICONES`: `sirene`, `gelo`, `agua`,
     `braco`, `coracao`, `seringa`, `vitamina`...). Cenário sem ilustração própria mostra o ícone grande.
   - `ativo: true` (com `false` aparece "Em breve" com cadeado).
4. A **abertura**: use `tipo: 'simples'` (o ícone grande + as falas). `ate` = o segundo em que a fala
   termina. Fala que começa com "AI!" fica vermelha.
   ```js
   abertura: { tipo: 'simples', falas: [
     { ate: 1.5, texto: 'Fazendo o almoço...' },
     { ate: 3.0, texto: 'AI! Queimou a mão!' },
     { ate: 4.5, texto: 'Vamos ajudar!' },
   ] },
   ambulancia: false, // true = o filme da ambulância até o Hospital Municipal Daniel Gonçalves
   ```
5. A **sala**:
   ```js
   sala: {
     tipo: 'enfermaria',            // 'hospital' (com monitor e armário) ou 'enfermaria'
     titulo: 'Sala de primeiros socorros', machucado: 'braco',   // 'tornozelo' | 'braco' | 'roxo'
     paciente: { shirt: '#3d7fd6' },  // (opcional) a roupa/cabelo do paciente (mesmo formato do boneco)
     boasVindas: 'Vamos cuidar dessa mão!', agradece: 'Obrigado!', estabiliza: 'TUDO CERTO!',
     estacoes: [ /* na ordem; veja abaixo */ ],
   },
   ```
6. As **estações** (cada uma num lugar da sala: `onde` = `'maca'`, `'bancada'`, `'armario'`
   (só hospital), `'monitor'` (só hospital) ou `'quadro'`; não repita o mesmo lugar):
   - `maca` — ARRASTAR: o que ajuda vai no paciente, MITO vai na lixeira vermelha (com o "NÃO!").
     ```js
     { onde: 'maca', tipo: 'maca', nome: 'Maca', icone: 'agua', ir: 'Vá até a maca',
       missao: 'Arraste: paciente ou lixeira', fala: 'O que ajuda? Mito vai pro lixo!',
       dica: 'Arraste cada ficha até o lugar certo.',
       itens: [
         // CONFERIR COM O PROFESSOR
         { nome: 'Água corrente fria', icone: 'agua', certo: true },
         { nome: 'Passar pasta de dente', icone: 'pasta', certo: false, erro: 'Pasta é MITO! Vai pro lixo.' },
       ],
       tecnico: { titulo: 'VOCÊ SABIA?', texto: 'Texto curto. No máximo duas frases.' } },
     ```
   - `frascos` — TOCAR no frasco certo: `frascos: [{ nome, cor, figura ou icone, certo, erro }]`
     (`figura` = um desenho de `pixel.js`, ex. `'cobra_jararaca'`; `icone` = um ícone de `arte.js`).
   - `fase` — usa uma fase pronta: `fase: { tipo: 'cartoes' | 'exame' | 'capilares' | 'linhaTempo', ... }`
     (os campos de cada uma estão no topo de `dados-emergencias.js`).
   - Textos: `ir` e `missao` com **até 6 palavras**; `fala` e `dica` da enfermeira com **até 12 palavras**.
7. O fim: `tempoAlvo` (segundos para a estrela de Velocidade), `aprendeu` (3 cartões do
   "O que você aprendeu": `{ icone, titulo, texto }`) e `item` (a figurinha ganha; veja o passo 3).

## 2. Uma NOVA lâmina do microscópio

1. Abra `dados-laminas.js` e copie uma lâmina da lista `D.laminas`.
2. Cole no fim da lista e troque:
   - `id`: o próximo número (4, 5...). Ela abre quando a anterior for concluída.
   - `nome`, `cor` (o fundo da lâmina, um rosa/lilás/bege claro), `tamanho: [largura, altura]`
     (maior que o círculo; 440 × 330 é um bom começo).
   - `tempo`: segundos (ex. `120`) ou `null` para sem tempo. Acabar o tempo NÃO perde a lâmina: só tira a
     estrela de Velocidade. `tempoAlvo`: segundos para essa estrela quando não há `tempo`.
   - `normais`: o que NÃO vale ponto, ex. `{ tipo: 'hemacia', qtd: 200 }`. Tocar num normal quebra o combo
     (não tira pontos) e a enfermeira explica.
   - `alvos`: o que vale ponto, ex. `{ tipo: 'giardia', qtd: 1 }`. Cada alvo vira um cartaz de PROCURADO.
   - `aprendeu`: 3 tipos de alvo para o relatório "O que você aprendeu".
3. Tipos que já têm desenho: normais `hemacia`, `leucocito`, `plaqueta`, `bolha`, `poeira`;
   alvos `plasmodium`, `trypanosoma`, `falciforme`, `cocos`, `bacilos`, `espirilos`, `giardia`.
   O texto do cartão de cada um fica em `D.elementos`, com `dica` (a frase do cartaz, 1 linha curta) e,
   para os bem pequenos, `lente: 40` (só dá para marcar com a lente x40).
4. Um organismo NOVO precisa de desenho em `microscopio-arte.js` (objeto `TIPOS`) — aí já é código.

## 3. Uma NOVA figurinha no álbum

Na lista `D.album` de `dados-laminas.js`, adicione:
```js
{ id: 'queimadura', raridade: 'comum', grupo: 'emergencia', nome: 'Queimadura', desenho: 'soro', frase: 'Frase curta. // CONFERIR' },
```
- `raridade`: `'comum'` (moldura cinza), `'rara'` (azul) ou `'lendaria'` (dourada, com brilho).
- `grupo`: `'emergencia'` (álbum do EMERGÊNCIA!) ou `'microscopio'` (Livro de descobertas).
- `desenho`: um dos desenhos prontos (`soro`, `adrenalina`, `hematoma`, ou o nome de um organismo).

## 4. Pontos, combo, estrelas, rank e conquistas

Tudo em `dados-emergencias.js`:
- `D.REGRAS`: acerto `100` × combo (`x1`, `x2`, `x3`); bônus de velocidade e de "sem erros" (`300`);
  `ocioso: 8` (segundos parado até a dica automática); `pioraPorSegundo` (a saúde na sala; nunca chega a zero).
  **Errar nunca tira pontos**: quebra o combo e conta para a estrela "Sem erros".
- Estrelas = as 3 linhas do resultado (Acertos · Velocidade · Sem erros). Medalha: 3 = ouro, 2 = prata, 1 = bronze.
- `D.RANKS`: Estagiário › Técnico › Biomédico › Doutor(a), pela soma das melhores estrelas.
- `D.CONQUISTAS`: nome, ícone e descrição (a regra de cada uma está em `jogo.js`, `J.verifica`).

## 5. Testar rápido

- No navegador, abra o jogo com `?biomed=emergencia` ou `?biomed=microscopio` no fim do endereço
  para abrir o minigame direto. `?biomed=galeria` mostra a galeria de arte (paleta, sprites, bonecos).
- Para zerar o progresso salvo: no console do navegador, `localStorage.removeItem('trivento-biomedicina')`.
