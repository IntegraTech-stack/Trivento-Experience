# MOODBOARD · Agronomia, fase 1 (Inseticidas / MIP)

Pesquisa feita em 2026-12-18, antes de desenhar qualquer coisa. As referências servem **só de estudo**: proporção, paleta,
sombreado e linguagem visual. Nenhum arquivo de terceiros foi copiado, traçado, importado ou usado no jogo. Toda a arte final
é original e desenhada em código, com o pincel `Vet.Tinta` (formas com 4 tons) e retângulos de pixel, como no cachorro e no cavalo.

Como olhei: as páginas foram abertas em Chrome headless e fotografadas (prints de estudo fora do repositório). Os PDFs técnicos
da Embrapa e da ANDEF foram baixados e lidos página por página. Onde só li texto, sem ver imagem, isso está escrito.

---

## 0 · Regras gerais (valem para tudo)

1. **O mesmo pincel dos bichos da clínica.** Volumes redondos, luz vindo de cima à esquerda, **4 tons por material**
   (sombra → base → luz → brilho). Contorno de 1 px na cor mais escura da **própria** rampa (nunca preto puro), igual ao
   `contorno: '#4a2318'` do Caramelo.
2. **Escala inteira, sem blur.** Os sprites são desenhados no tamanho final, em múltiplos inteiros. Nada de `imageSmoothing`.
3. **Fundo calmo, ação forte** (Slynyrd, Pixelblog 62). O cenário usa cores dessaturadas e pouco contraste. Só o que se toca
   (insetos, planta sacudida, bico, proveta) tem contraste alto e contorno escuro.
4. **Teste da silhueta** (a folha de silhuetas do Pixel Gnome Bug Pack): toda praga e todo inimigo natural tem que ser
   reconhecido **pintado de preto** em 16×16. Se duas silhuetas se confundem, uma delas muda.
5. **Fim de tarde, a hora certa.** A luz quente não é só bonita: a Embrapa e a FAPESP recomendam pulverizar no fim da tarde,
   quando as abelhas trabalham menos. O céu do jogo ensina a regra sem uma palavra.
6. **Personagens = bonecos do jogo.** O agrônomo é o boneco padrão (`DL.charFrame`). O EPI é desenhado como peças que se
   encaixam na grade dele, nunca como um boneco em alta resolução.

### Paleta mestra (hex), alinhada à da clínica

A interface usa a paleta comum dos minigames (`MG.COR`): contorno `#1b1422`, tinta `#2b2231`, creme `#f6ecd2`,
amarelo `#ffd23a`, laranja `#f0832a`. As rampas novas puxam para o laranja e o dourado da clínica e da Lospec
*Pumpkin Patch 15* / *Summers Past-16* (ver o item 7).

| Material | sombra | base | luz | brilho | contorno |
|---|---|---|---|---|---|
| Folha de soja | `#2f5b2a` | `#4d8a35` | `#7cb543` | `#b8df6a` | `#1f3a1d` |
| Folha de milho | `#3a5f22` | `#5f8f2c` | `#8fbf3c` | `#cfe57a` | `#24401a` |
| Folha de feijão-caupi | `#2a5540` | `#3f7d4e` | `#6aa85e` | `#a9d683` | `#1b3a2b` |
| Solo | `#4a2c1c` | `#6e4428` | `#94603a` | `#bf8a55` | `#2e1a10` |
| Palha / capim seco | `#8a6a32` | `#b8903f` | `#dcb85c` | `#f2dc8e` | `#5a4420` |
| Céu de fim de tarde (faixas, de cima para baixo) | `#3d5f9a` | `#6f8fc0` | `#f2b77a` | `#ffd9a0` | sol `#fff0a6` |

---

## 1 · Lavoura (soja, milho, feijão-caupi, fileiras, solo, horizonte, cerca, porteira)

**Consultei:**
- Wikipedia, *Soybean*: foto de vagens maduras na haste. https://en.wikipedia.org/wiki/Soybean
- Wikipedia PT, *Milho*: espigas e foto de lavoura jovem em fileiras. https://pt.wikipedia.org/wiki/Milho
- Wikipedia PT, *Feijão-fradinho* (*Vigna unguiculata*): prancha botânica com folha trifoliolada, flor lilás e vagem longa. https://pt.wikipedia.org/wiki/Feij%C3%A3o-fradinho
- Embrapa Soja, *Caderneta de campo para monitoramento*, 2ª ed., tabela dos estádios VE a R8 (texto lido). https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1133611/1/caderneta-monitoramento-2-edicao.pdf
- itch.io, *Charming Crops* (smallmak): 5 estádios por cultura, contorno escuro e leitura em 16 px. https://smallmak.itch.io/charming-crops
- itch.io, *Pixel Farm – Crops Growing Stages* (Skab): 4 estádios. O preview tem marca d'água e é pequeno: serviu pouco. https://pixelsbyskab.itch.io/pixel-farm-crops-growing
- Slynyrd, *Pixelblog 62 – Landscape Backgrounds*: profundidade com até 16 cores por cena, fundo que não briga com a ação. https://www.slynyrd.com/blog/2026/5/27/pixelblog-62-landscape-backgrounds

**Regras:**
1. **Cada cultura tem a sua silhueta.** Soja: folhas de **3 folíolos** ovais e haste reta, com vagens peludas em cachinho a
   partir de R3. Milho: folhas longas e arqueadas, alternadas, o **cartucho** (o cone de folhas no topo, onde a lagarta se
   esconde) e o pendão no fim. Caupi: 3 folíolos maiores e pontudos, flor lilás e **vagem longa e fina** pendurada.
2. **4 estádios legíveis:** plântula (2 folhas) → vegetativo → florescimento (pontos de flor) → enchimento (vagens ou espiga).
   A diferença entre eles tem que aparecer na silhueta, não só na cor.
3. **Fileiras em perspectiva com 3 camadas de parallax** (0,2 / 0,5 / 1,0). As linhas convergem para um ponto no horizonte.
   Quanto mais longe, mais névoa quente (mistura com `#f2b77a`) e menos detalhe: as plantas viram faixas de 2 tons.
   No horizonte entram cerca de arame e porteira em 2 tons, silo e galpão em silhueta.

---

## 2 · Pragas (lagarta-da-soja, lagarta-do-cartucho, percevejos, mosca-branca), "fofas e levemente nojentas"

**Consultei:**
- Wikimedia Commons, busca *Spodoptera frugiperda larva*: 2 fotos da lagarta (corpo listrado marrom-acinzentado) e o dano no cartucho do milho. https://commons.wikimedia.org/w/index.php?search=Spodoptera+frugiperda+larva&title=Special:MediaSearch&type=image
- Embrapa, *Monitoramento da lagarta-do-cartucho* (texto da busca: larva com o "Y" invertido na cabeça). https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/884427/1/Monitoramentodalagarta.pdf
- Wikipedia, *Anticarsia gemmatalis*: só a mariposa adulta. O Commons não tem foto da lagarta, então a lagarta foi estudada pelo texto da Embrapa e da Agrolink. https://en.wikipedia.org/wiki/Anticarsia_gemmatalis · https://www.agrolink.com.br/problemas/lagarta-da-soja_37.html
- Wikipedia PT, *Euschistus heros* (percevejo-marrom): foto do adulto em cima da folha. https://pt.wikipedia.org/wiki/Euschistus_heros
- Revista Cultivar, percevejo-marrom e barriga-verde (*Dichelops melacanthus*) (texto). https://revistacultivar.com.br/index.php/artigos/controle-de-percevejos-em-soja-e-milho
- Wikimedia Commons, *Bemisia tabaci adult*: 8 fotos de adultos e colônias embaixo da folha. https://commons.wikimedia.org/w/index.php?search=Bemisia+tabaci+adult&title=Special:MediaSearch&type=image
- Embrapa, mosca-branca no feijão-caupi (Boletim 123, texto). https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1112993/1/Boletim123AtividadadeAlimentacaoOviposicaoBemisia.pdf
- itch.io, *Pixel Universe – Bugs* (Deirk): lagarta 16/24/32 px com segmentos redondos e pontos de cor. https://deirkart.itch.io/pixel-universe-bugs
- itch.io, *Pixel Gnome – Bug Pack*: insetos de 16×16 com contorno e a folha de silhuetas. https://pixelgnome.itch.io/bugs

**Regras:**
1. **Proporção fofa:** cabeça com **35 a 40% do corpo**. Olhos de **3×3 px** em 32 px (2×2 em 16 px) com **1 px de brilho**
   branco no canto de cima. **O "nojento" é leve:** 1 px de brilho úmido verde-claro no dorso, uma pequena gota, olhar meio
   preguiçoso ou espertinho. Nada de patas demais, nada de sangue.
2. **Cada praga com a marca de campo que o aluno precisa aprender:**
   - lagarta-do-cartucho: marrom-acinzentada, com o **"Y" invertido claro na cabeça** e **4 pontinhos escuros em quadrado**
     no fim do corpo;
   - lagarta-da-soja: **verde, com listras claras no comprimento**, e se debate quando é tocada;
   - percevejo-marrom: **escudo** (pentágono) com **2 espinhos laterais** e a meia-lua clara no dorso;
   - percevejo-barriga-verde: costas marrons e **barriga verde**, que aparece quando ele cai de costas no pano;
   - mosca-branca: **minúscula** (≤ 6 px no campo), **asas brancas em telhadinho** sobre o corpo amarelo, sempre em grupo
     **embaixo da folha**, e sobe numa nuvenzinha quando a planta é sacudida.
3. **Rampas:**
   - lagarta-da-soja `#3e6b1e` `#6fa32e` `#a6d24a` `#e2f59a`, listra `#f4f0d0`;
   - lagarta-do-cartucho `#3f2c26` `#6b4a3a` `#93705a` `#c2a088`, cabeça `#2a1d1a` com o Y `#e8d8b0`;
   - percevejo-marrom `#4a2d1a` `#7a4d2c` `#a8723f` `#d3a065`; barriga-verde, ventre `#5f8f2c` `#7fb53a`;
   - mosca-branca, asa `#cfd6c8` `#eef2e4` `#ffffff`, corpo `#f2e27a`.

   As pragas puxam para tons terrosos e esverdeados, mais frios que os do item 3.

---

## 3 · Inimigos naturais e polinizadores (joaninha, vespinha parasitoide, abelha, colmeia)

**Consultei:**
- Wikipedia PT, *Cycloneda sanguinea* (joaninha brasileira): foto. https://pt.wikipedia.org/wiki/Cycloneda_sanguinea
- Embrapa, *Predadores e parasitoides* (folder) e DOC 169 da Embrapa Hortaliças, sobre joaninha comendo pulgão (texto). https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/931099/1/111205ncofolderPredadoreseParasitoides.pdf
- Wikipedia, *Trichogramma*: foto da fêmea sobre ovos de lagarta (Noctuidae). https://en.wikipedia.org/wiki/Trichogramma
- Embrapa Milho e Sorgo, *Trichogramma* contra a lagarta-do-cartucho (texto). https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/482100/1/circ30.pdf
- Wikimedia Commons, *parasitoid wasp caterpillar*: casulos brancos de vespinha em cima da lagarta. https://commons.wikimedia.org/w/index.php?search=parasitoid+wasp+caterpillar&title=Special:MediaSearch&type=image
- Wikipedia PT, *Apis mellifera*: foto da abelha numa flor amarela. https://pt.wikipedia.org/wiki/Apis_mellifera
- Wikipedia, *Langstroth hive*: caixas de madeira empilhadas sobre um cavalete. https://en.wikipedia.org/wiki/Langstroth_hive
- Embrapa e IDR-Paraná, boas práticas com abelhas: fim de tarde, floração, deriva, aviso de 48 h (texto). https://idrparana.pr.gov.br/system/files/publico/Diversos/2024/BoasPraticasIntegracaoAgriculturaApicultura29abril24.pdf
- itch.io, *Pixel Gnome – Bug Pack*: joaninha e abelha em 16×16. https://pixelgnome.itch.io/bugs

**Regras:**
1. **Os bons são mais simpáticos:** mais redondos, cores mais quentes e saturadas, olhos **maiores** (4×4 em 32 px) com
   **2 brilhos** e um sorrisinho de 1 px. As pragas nunca sorriem: no máximo um sorriso torto.
2. **Precisão que vira detalhe de jogo:**
   - a joaninha comum no Brasil (*Cycloneda sanguinea*) é **vermelha lisa, sem pintas**, com cabeça preta e manchas brancas.
     É inconfundível, e "joaninha sem pinta" vira curiosidade;
   - a vespinha *Trichogramma* é **amarela, de olhos vermelhos** e minúscula (menos de 1 mm). No jogo ela aparece ampliada numa
     bolha de lupa, botando ovo no ovo da praga;
   - a abelha tem **listras de 2 px**, tórax peludo (pontilhado de 1 px) e asas transparentes com 1 px de brilho;
   - a colmeia são **caixas Langstroth de madeira empilhadas**, não a colmeia "gota" de desenho animado.
3. **Rampas:**
   - joaninha `#8c1d22` `#d0342c` `#f06a4a` `#ffb08a`, cabeça e pronoto `#1d1418`, manchas `#ffffff`;
   - vespinha `#c98a1a` `#f0b52a` `#ffd860`, olho `#d23a2a`, asa `#e8f4ff` (alfa 0,6);
   - abelha `#3a2410` `#d99a1c` `#f6c443` `#ffe38a`, listra `#2b1c14`, asa `#dff6ff`;
   - colmeia (madeira) `#7a4a24` `#a8662c` `#cf8f45` `#f0c27a`, a mesma madeira da clínica.

---

## 4 · Medição de produto e calda (proveta, copo medidor, galão, tanque, funil, embalagem e rótulo)

**Consultei:**
- Wikipedia, *Graduated cylinder*: foto de 4 provetas (10, 25, 50 e 100 mL) e o desenho do menisco. https://en.wikipedia.org/wiki/Graduated_cylinder
- Univ. Wisconsin, *Reading a graduated cylinder* (texto). https://www2.chem.wisc.edu/deptfiles/genchem/lab/labdocs/modules/gradcyl/gradread.htm
- Anvisa / Revista Cultivar / Gazeta do Povo: faixa colorida do rótulo por categoria toxicológica, RDC 294 e 296/2019 (texto). https://revistacultivar.com.br/index.php/noticias/anvisa-aprova-novo-marco-regulatorio-para-agroquimicos · https://www.gazetadopovo.com.br/agronegocio/anvisa-adota-padrao-internacional-e-reclassifica-risco-de-agroquimicos/
- IMA-SC / inpEV: tríplice lavagem (¼ de água, 30 s agitando, despejar no tanque, 3 vezes, furar o fundo) (texto). https://ima.sc.gov.br/index.php/downloads/qualidade-ambiental/residuos-solidos/penso-logo-destino/3529-apresentacao-institucional-inpev
- Wikimedia Commons, *knapsack sprayer*: galões e pulverizadores costais (formas de embalagem e tanque). https://commons.wikimedia.org/w/index.php?search=knapsack+sprayer&title=Special:MediaSearch&type=image

**Regras:**
1. **Proveta legível em pixel:** cilindro alto e estreito (proporção 1:6), **base hexagonal** e bico de despejo. A graduação
   tem **traço longo a cada 10, curto a cada 5 e número a cada 50**. Vidro = 1 px de brilho branco na borda esquerda, mais o
   fundo atrás em 30% de alfa. O **menisco é uma curva de 1 px mais escura, e a leitura é no ponto mais baixo, na altura dos
   olhos**: no jogo, uma linha fina marca o fundo da curva e a zona verde fica ao lado da escala.
2. **Embalagem genérica, sem marca:** galão branco com alça (`#d9e2e4` `#f4f8f8`), rótulo creme e a **faixa colorida embaixo**
   pela categoria toxicológica (vermelha `#e04a3f`, amarela `#f6c443`, azul `#3d7fd6`, verde `#55b552` para os de baixo
   risco/biológicos). O rótulo traz um ícone, não um texto pequeno ilegível. Nomes de produto **fictícios**.
3. **Calda** = líquido verde-água translúcido (`#4db3b5` `#86d6d2`, alfa 0,8) que gira devagar no tanque. Despejar e agitar
   cabem em 2 ou 3 quadros de animação, com borbulha de 1 px.

---

## 5 · EPI (macacão/jaleco e calça, luvas, botas, respirador, viseira, boné árabe, avental)

**Consultei:**
- ANDEF, *Manual de boas práticas no uso de EPIs* (páginas 14, 15, 21 e 23 vistas): ilustrações de viseira, boné árabe
  sobre a viseira, respirador, **avental amarelo**, jaleco claro e a ordem de tirar. https://www.segurancadotrabalho.ufv.br/wp-content/uploads/2019/03/ANDEF_MANUAL_BOAS_PRATICAS_NO_USO_DE_EPIs_web.pdf
- UFV, *POP do kit agroquímico* (texto). https://www.segurancadotrabalho.ufv.br/wp-content/uploads/2021/04/pop_epi_43_kit_agroquimico.pdf
- Governo de Goiás / Ceasa, ordem de vestir (texto). https://goias.gov.br/ceasa/o-uso-dos-epis-na-lavoura-2/
- Agrolink, *O agricultor e os EPIs*, ordem de vestir (texto). https://www.agrolink.com.br/agrolinkfito/artigo/o-agricultor-e-os-epis_53584.html
- **Bloqueado:** o Commons não tem foto de aplicador com EPI completo (a busca voltou vazia).

**Regras:**
1. **Ordem de vestir usada no jogo**, a que as 3 fontes têm em comum: **calça → jaleco → botas → avental → respirador →
   viseira → boné árabe (por cima da viseira) → luvas por último**. As fontes divergem na posição das botas e do respirador:
   marcar para o professor conferir. Errar a ordem custa pouco. Esquecer uma peça custa o contratempo cômico.
2. **Cada peça é um encaixe na grade do boneco padrão,** com a silhueta que muda o boneco: o boné árabe cobre a nuca e desce
   nos ombros, a viseira é um retângulo azulado de 1 px de brilho na frente do rosto, o avental amarelo vai do peito ao
   joelho, e as luvas e botas mudam a cor das pontas.
3. **Rampas (cores das ilustrações da ANDEF, adaptadas):**
   - jaleco e calça claros `#c9d6da` `#e6eef0` `#ffffff`;
   - avental `#c99a12` `#ffd23a` `#fff0a6`, o mesmo amarelo da interface: fica claro que é a "peça de proteção";
   - luvas nitrílicas `#2f7a4a` `#4fae6a` `#86d6a0`;
   - botas de PVC `#2c3b46` `#4d6270` `#7a8f9c`;
   - boné árabe `#b8a27a` `#ddc9a0` `#f2e6c8`;
   - respirador `#4d5160` `#6d7a84` com filtro `#d6812a`;
   - viseira `#bfe8ff` (alfa 0,45) com brilho `#ffffff`.

---

## 6 · Equipamento (autopropelido, barra, trator, costal, bicos em leque, mangueiras)

**Consultei:**
- Wikimedia Commons, *self-propelled sprayer*: ~10 fotos de autopropelidos de rodas altas e finas, cabine na frente, tanque no meio e barra dobrada atrás. https://commons.wikimedia.org/w/index.php?search=self-propelled+sprayer&title=Special:MediaSearch&type=image
- Wikipedia, *Sprayer*: trator com pulverizador de barra aberta no campo. https://en.wikipedia.org/wiki/Sprayer
- Wikimedia Commons, *flat fan nozzle spray*: desenho do bico em leque (ponta com fenda em "V", jato em triângulo). https://commons.wikimedia.org/w/index.php?search=flat+fan+nozzle+spray&title=Special:MediaSearch&type=image
- Wikimedia Commons, *knapsack sprayer*: costais (tanque nas costas, alavanca, lança). https://commons.wikimedia.org/w/index.php?search=knapsack+sprayer&title=Special:MediaSearch&type=image
- Agrolink, *Pulverizadores agrícolas* (barra seca e úmida, texto). https://www.agrolink.com.br/agrolinkfito/tecnologia-de-aplicacao/aplicacao-terrestre/pulverizadores-agricolas_479484.html
- OpenGameArt, *Farm life* (Laurinetta, CC-BY 4.0 / CC0): tratores em pixel visto de cima. Só estudo de leitura de veículo pequeno. https://opengameart.org/content/farm-life

**Regras:**
1. **Autopropelido = "aranha alta".** Rodas **altas e finas** (o vão livre passa por cima da lavoura), cabine de vidro na
   frente, tanque branco no meio e **barra longa** atrás, que abre como asas. Visto de cima no jogo: a barra é a peça mais
   larga da tela, com bicos a cada 4 px.
2. **Bico em leque = triângulo de névoa** (cerca de 110°) saindo de cada bico. As faixas vizinhas se **sobrepõem um pouco**,
   e é isso que dá cobertura sem falha. Gota grande = traço curto e reto. Gota fina = pontinhos que o vento carrega.
3. **Cores próprias, sem lembrar marca:** nada de verde com amarelo, vermelho de trator ou laranja forte de fabricante.
   Chassi petróleo da clínica `#1f6f78` `#2f939a` `#4db3b5` `#86d6d2`, tanque `#d9e2e4` `#f4f8f8`, pneus `#2b2231` `#4d5160`,
   detalhes no amarelo da interface.

---

## 7 · Tempo e ambiente (biruta, nuvens, fim de tarde, poeira, gotículas e névoa, arco-íris, rio, mata ciliar, galpão, silo)

**Consultei:**
- Wikipedia PT, *Biruta*: foto, e o texto "em pé, vento forte; caída na vertical, sem vento". https://pt.wikipedia.org/wiki/Biruta
- Aegro, citando a Andef: vento ideal de **3 a 10 km/h**, barra a cerca de 50 cm do alvo (texto). https://aegro.com.br/blog/deriva/
- UFV, estudo em túnel de vento: a deriva cresce com o vento (texto). https://locus.ufv.br/server/api/core/bitstreams/1668ecbb-87e9-4a67-8d64-52670cbbb809/content
- Agência FAPESP: aplicar fora do pico das abelhas reduz a mortalidade (texto). https://agencia.fapesp.br/39896
- Lospec, *Pumpkin Patch 15* (Jude Buffum): `#18221c` `#2e3124` `#444127` `#304446` `#2e4d52` `#3f5f65` `#63635f` `#4f6c63` `#9b5c43` `#66896b` `#908d5e` `#b18d56` `#969874` `#dc8b4d` `#fdb156`. https://lospec.com/palette-list/pumpkin-patch-15
- Lospec, *Summers Past-16* (keidding): `#320011` `#5f3a60` `#876672` `#b7a39d` `#ece8c2` `#6db7c3` `#5e80b2` `#627057` `#8da24e` `#d2cb3e` `#f7d554` `#e8bf92` `#e78c5b` `#c66f5e` `#c33846` `#933942`. https://lospec.com/palette-list/summers-past-16
- Slynyrd, *Pixelblog 62* (já citado no item 1).

**Regras:**
1. **A biruta é o medidor de vento:** cone listrado laranja `#f0832a` e branco, em 3 ângulos legíveis. Caída = calmo demais
   (abaixo de 3 km/h: inversão térmica, a gota fina fica no ar). Meio erguida = **ideal**. Esticada e tremendo = **parar**.
   Ela balança com o vento de verdade do jogo.
2. **Luz de fim de tarde:** céu em faixas (item 0), sombras longas para a direita, borda quente de 1 px (`#ffd9a0`) do lado
   do sol em plantas e máquinas. Da Lospec veio a ideia de casar o **dourado e o laranja com um petróleo escuro** nas sombras
   (`#2e4d52` / `#304446`), e não usar cinza.
3. **Gotículas e deriva:** gotas de 1 px `#dff6ff` / `#bfe8ff`, que somem em ~0,4 s. A névoa é pontilhada (dither) e não usa
   alfa suave. O **arco-íris** aparece só contra o sol: 6 faixas de 1 px, em alfa 0,35, dentro do leque. O rio usa
   `#24508f` `#3d7fd6` `#9cc6ff` com brilho em traços de 2 px que correm. A mata ciliar usa as sombras da soja, mais escuras
   (`#1f3a1d` `#2f5b2a`). Galpão e silo ficam em silhueta no horizonte (3 tons dessaturados).

---

## 8 · Interface (HUD, medidores, cards, botões, ícones)

**Consultei:**
- itch.io, *Farming GUI* (The Game Smith): moldura de inventário com borda chanfrada de 2 px, barra segmentada, botões +/−, ícones em quadro. https://smallmak.itch.io/farming-gui
- itch.io, *UI HUD pixel art* (shabtai) (texto). https://shabtai.itch.io/ui-hud
- itch.io, *Pixel Gnome – Bug Pack*: cartela de ícones em quadros arredondados (referência para o Bestiário). https://pixelgnome.itch.io/bugs
- O próprio jogo: a tela da clínica (barra de ferramentas embaixo, janela do rosto, eletro, conforto). É o padrão a seguir.

**Regras:**
1. **No máximo 4 elementos de HUD:** etapa (3/6) na barra de cima, a **janela "olho do campo"** no lugar da janela do rosto,
   o **medidor de pragas × nível de ação** no lugar do eletro e a **barra de ferramentas** embaixo. Nada flutua no meio da ação.
2. **Medidores segmentados** (blocos de 6 px com 1 px de vão, como o conforto da clínica). O nível de ação é **uma linha
   vertical** com bandeirinha. Verde, amarelo e vermelho só ali.
3. **Cards de escolha = os cartões da clínica** (moldura creme, contorno `#1b1422`, sombra de 2 px), com ícones de 12×12
   para "poupa abelhas", "poupa inimigos naturais", "carência" e "modo de ação". As figurinhas do Bestiário usam quadro de
   cantos arredondados e silhueta preta enquanto não foram encontradas (a ideia da folha de silhuetas do Pixel Gnome).

---

## 9 · Pano de batida

**Consultei:**
- Embrapa Soja, *Caderneta de campo para monitoramento*, 2ª ed., página "Monitoramento da lavoura", lida inteira. https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1133611/1/caderneta-monitoramento-2-edicao.pdf
- Embrapa, *Caderneta MIP* (texto). https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1077323/1/CadernetaMIP.pdf
- Embrapa, capítulo de amostragem de pragas da soja (texto, pano vertical × horizontal). https://www.alice.cnptia.embrapa.br/alice/bitstream/doc/945528/1/Capitulo9.pdf
- Revista Cultura Agronômica (UNESP, 2021), batida horizontal × vertical (texto). https://ojs.unesp.br/index.php/rculturaagronomica/article/download/2446-8355.2021v30n1p66-77/pdf
- **Bloqueado:** o Commons não tem foto do pano de batida (a busca voltou vazia). A aparência saiu da descrição da Embrapa.

**Regras (do texto da Embrapa, virando desenho):**
1. **Pano claro de 1 metro** (no jogo, branco-creme `#f4f0e0` com dobras `#d8d0b8`), estendido **entre duas fileiras**, em
   perspectiva de trapézio. Os insetos escuros ficam com contraste máximo em cima dele: é por isso que ele é claro.
2. **O gesto é o método:** sacudir a planta **com força** sobre o pano → insetos e folhinhas **caem e quicam** → contar.
   Os percevejos ficam parados ou caem de costas (a barriga verde aparece), as lagartas se contorcem e a mosca-branca sobe
   em vez de cair. **Manhã cedo** é o melhor horário para os percevejos: a amostragem acontece com luz fria de manhã, e a
   aplicação no fim da tarde. O jogo usa as duas horas do dia.
3. **O nível de ação aparece como contagem no pano.** Por exemplo, percevejo na soja: **2 por pano** para grão (Embrapa Soja).
   A lagarta-da-soja depende de lagartas grandes (> 1,5 cm) e de desfolha (30% no vegetativo, 15% no reprodutivo). Os números
   finais do jogo ficam em `config` e são **didáticos, marcados para o professor conferir**, como no cachorro e no cavalo.

---

## Licenças e o que não foi usado

| Fonte | Licença anotada | Usado no jogo? |
|---|---|---|
| Pixel Gnome Bug Pack | pague o quanto quiser; licença não lida na página | não, só estudo |
| Pixel Universe Bugs (Deirk) | pago, US$ 2+ | não |
| Charming Crops / Farming GUI (The Game Smith) | pagos; uso em jogo permitido, sem redistribuir nem treinar IA | não |
| Pixel Farm Crops (Skab) | pago | não |
| OpenGameArt Farm life | CC-BY 4.0 / CC0 | não |
| Lospec (paletas) | paletas públicas, só hex como inspiração | as rampas são próprias |
| Wikipedia / Commons | CC-BY-SA e outras, por foto | não, só anatomia |
| Embrapa / ANDEF / UFV / Anvisa | direitos reservados (Lei 9.610) | não: só o conteúdo técnico, reescrito e para conferir |

Fontes que falharam ou bloquearam: Wikimedia Commons sem resultado para pano de batida, EPI de aplicador e lagarta de
*Anticarsia*; preview do pacote da Skab pequeno e com marca d'água; a página do inpEV apareceu só citada (usei o IMA-SC e a
Agrolink). As fotos da Embrapa dentro dos PDFs de monitoramento só foram lidas como texto, menos a caderneta, que vi.
