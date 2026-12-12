# Auditoria de colisões

## Diagnóstico

O jogo usa cenário isométrico 2.5D e coordenadas de chão em pixels. Os modelos e sprites não são corpos físicos. O movimento usa uma caixa nos pés do personagem, com largura de 10 px e altura de 3,5 px, sobre tiles de 16 px.

Antes desta revisão, `buildMap().add()` atribuía `solid: true` a qualquer objeto sem configuração explícita. `blockItem()` arredondava a área do objeto para tiles inteiros. Plantas e vasos pequenos podiam bloquear passagens completas, e objetos fracionários ocupavam mais chão que sua base visível. A colisão de quatro pontos também podia ignorar um obstáculo menor que o espaço entre os cantos dos pés.

O movimento separava os eixos e tentava corrigir quinas com deslocamentos laterais. A revisão mantém o deslizamento e verifica deslocamentos grandes em passos curtos para evitar atravessar caixas finas. A velocidade tangencial é preservada quando o outro eixo bloqueia.

Há comportamentos específicos que continuam necessários: cadeiras das salas usam `bloco`, a obra de arquitetura usa sua própria matriz, Confins adiciona veículos e pedestres dinâmicos e a praça trata a altura das rampas e o skate. Os jogadores remotos são visuais, com interpolação de rede, e não bloqueiam o jogador local.

## Contrato de objetos

- `solid: true`: estrutura sólida por padrão, ocupando os tiles de `tx`, `ty`, `tw`, `th`.
- `solid: false`: visual ou interação sem bloqueio de chão.
- `hit: [x0, y0, x1, y1]`: caixa física em pixels do mundo, separada da aparência e da ordenação visual. `bloco` permanece como alternativa legada.
- `colisao: 'decorativa'`: desativa a colisão, inclusive de uma caixa definida no objeto.
- `DL.Colisao.caixaBase(tx, ty, w, h, tw, th, dx, dy)`: cria caixa centrada na base; dimensões e deslocamentos são em pixels. Valores opcionais permitem acompanhar a posição real do tronco ou poste no sprite.

A prioridade é decoração explícita, caixa fina, `solid` explícito, catálogo fechado de decorações e padrão sólido. O catálogo não adivinha a função de objetos pelo nome. Plantas e vasos revisados nos mapas recebem configuração explícita; paredes, cercas e mobiliário continuam bloqueando.

Os mapas revisados incluem faculdade e suas salas, rua, praça e fachada, aeroporto, entrada de Confins e DataLab. Em Confins, colunas, postes, bancos, lixeiras, placas e canteiros grandes usam bases medidas em coordenadas locais; vasos decorativos deixam o chão livre. No DataLab, as quatro plantas deixam de bloquear o tile. Troncos e bancos da rua/praça usam bases menores; os postes da rua têm deslocamento próprio para acompanhar o pé desenhado fora do centro do sprite.

`world.solid` preserva a grade usada por consumidores legados e buscas de navegação. `world.solidFisico` contém terreno e objetos que ainda ocupam tiles inteiros. As caixas finas são consultadas em índice espacial por tile, invalidado por `world.version`; `add`, `remove` e `scene.refreshWorld()` atualizam essa versão. Ao mudar uma caixa diretamente, chame `refreshWorld()`.

O mesmo item fino não bloqueia novamente um tile inteiro na física do jogador. As caixas de `bloco` também são verificadas pelo núcleo, mantendo compatibilidade com a extensão das salas.

## Depuração local

Sirva o projeto em `localhost` ou `127.0.0.1`. Use **F8** ou o botão “Colisões” para alternar; `?mapa=faculdade&menu=0&colisoes=1` inicia a visualização ligada. `file:` e o loopback IPv6 também são aceitos. Um parâmetro na URL não libera o recurso em domínio de produção ou endereço de rede.

Amarelo representa terreno sólido, rosa objetos na grade, azul caixas finas, verde decorações e branco os pés do jogador. **Alt + clique** no chão identifica o sólido sob o ponto. O controle permite ocultar decorações. As cores e rótulos são uma sobreposição de desenvolvimento e não alteram os modelos.

O inspetor usa `scene.colisoes()` e `scene.colisaoEm(x, y)`. Suas caixas estáticas são armazenadas por cena/versão e o desenho descarta caixas fora da tela. Com o recurso desligado, não há consultas de colisão nem desenho adicional. As extensões dinâmicas de veículos, pedestres e alturas do skate continuam sob responsabilidade dos mapas; a sobreposição identifica as caixas estáticas do mundo.

## Verificação

Os testes focados são `collision-engine.test.cjs`, `map-collisions.test.cjs` e `collision-debug.test.cjs`. Eles cobrem decoração, sólidos preservados, AABB de obstáculos estreitos, vãos livres, deslizamento, colisão em quinas, deslocamentos grandes, atualização do índice e restrição do depurador ao desenvolvimento.

Os testes existentes de faculdade, navegação de NPCs, praça, skate, portões e atores remotos complementam a regressão. Não foi introduzida física entre jogadores. A colisão depende das coordenadas do mundo, sem vínculo com a resolução ou qualidade visual; o projeto atual não oferece três perfis de gráficos Low/Medium/Ultra a serem alterados.

Na verificação desta entrega, os 72 arquivos de teste foram executados; um teste que fixava a versão antiga do script da praça foi atualizado para conferir a versão atual no cache e passou na reexecução. No Edge, faculdade, sala 1, rua, praça, aeroporto, entrada de Confins e DataLab carregaram e renderizaram com o depurador ativo, sem bloquear os pontos iniciais. Na rua, escalas 1, 2 e 3 preservaram o resultado da colisão; um ator remoto simulado sobreposto ao jogador também não bloqueou seus pés.

O skate também consulta a área completa dos pés fora das rampas, evitando que um poste fino caiba entre os quatro cantos. A altura das rampas e corrimãos mantém o tratamento específico da pista.

Para homologar em sessão real, percorra plantas e vasos, contorne postes e troncos, passe entre bancos e paredes e repita movimentos diagonais. Teste com dois jogadores conectados e com skate nas rampas. Testes automatizados de rede não substituem essa homologação com duas sessões reais.
