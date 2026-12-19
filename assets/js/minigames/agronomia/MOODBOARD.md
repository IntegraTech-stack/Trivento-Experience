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

---
---

# PARTE 2 · O drone de precisão (Agricultura de precisão com o drone Trivento)

Pesquisa feita em 2026-12-19, antes de desenhar o drone novo. Valem todas as regras da parte 1 (item 0): 4 tons por material,
contorno colorido de 1 px, luz de cima à esquerda, escala inteira, fundo calmo e ação forte. As páginas foram abertas em Chrome
headless e fotografadas para estudo (prints fora do repositório). Nada de terceiros entra no jogo.

## D0 · O grid (medido no jogo, para igualar)

A janela é a mesma `DL.Bio` do cachorro, do cavalo e da agronomia: até **560 px de arte** na largura (`TELA.teto`), ampliada
em **escala inteira** (2× numa tela de 1280). Os tamanhos aprovados que o drone segue:

| Sprite aprovado | Quadro | Drone (novo) |
|---|---|---|
| inseto (`arte-insetos.js`) | 48 × 48 | abelha e ave de cima: **16 a 24 px** dentro de quadro 32 |
| planta (`arte-lavoura.js`) | 40 × 40 | a lavoura do mapa reaproveita as plantas e o chão (32 × 32) da fase 1 |
| trator, de cima | 96 px | **drone: quadro 64 × 64**, corpo ~28 px, envergadura com hélices ~56 px |
| vaca (nova) | — | **32 × 24** de cima, mesma escala do trator |

O drone é menor que o trator (na vida real ele tem ~2,5 m de envergadura e o trator é maior). Com 56 px ele ainda lê o
logo e as luzes, e na altura ALTA ele encolhe por **troca de sprite** (64 → 48), nunca por escala fracionada.

---

## D1 · O drone agrícola de pulverização (de cima, de lado e de frente; base; bateria; controle)

**Consultei:**
- DJI Agriculture, *Agras T50*: foto de capa do drone pulverizando no fim de tarde, ficha técnica (tanque de 40 L em HDPE,
  2 atomizadores centrífugos atrás, faixa de 4 a 11 m a 3 m de altura). https://ag.dji.com/t50 · ficha: https://coptrz.com/wp-content/uploads/2024/07/DJI-AGRAS-T50.pdf
- Ohio State University (CFAES), *Drones Spraying Pesticides: Opportunities and Challenges*: foto de **hexacóptero**,
  tanque branco no centro, 6 braços, bico vermelho **embaixo de cada motor**, trem de pouso de 4 pernas, e o controle
  remoto com 2 antenas na mão do piloto. https://cfaes.osu.edu/fact-sheet/drones-spraying-pesticides-opportunities-and-challenges
- UF/IFAS, *AE611* (drones de pulverização): foto de baixo, com o **leque de névoa** saindo dos bicos e a deriva indo
  com o vento; sumário com herbicida, inseticida, fertilizante e **água para irrigação** como cargas. https://ask.ifas.ufl.edu/publication/AE611
- Wikipedia, *Agricultural drone*: foto do drone sobre um **reboque-base** (bancada, gerador, tanques de recarga). https://en.wikipedia.org/wiki/Agricultural_drone
- itch.io, *Free Drones Pack Pixel Art* (CraftPix): drones pequenos de lado com **2 quadros de hélice** e bloco de luz
  ciano; bom para ver o que **não** fazer (silhueta genérica de robô, sem tanque). https://free-game-assets.itch.io/free-drones-pack-pixel-art

**Regras:**
1. **Hexacóptero em X, visto de cima.** Corpo central em losango arredondado, o **tanque redondo no meio** (o elemento mais
   claro), 6 braços finos e escuros, motor no fim de cada braço. Embaixo de cada motor, 1 px de bico rosa (como os bicos
   vermelhos da foto da OSU). A frente é marcada por **2 LEDs verdes** e a traseira por **2 vermelhos** (padrão de navegação).
2. **Hélice girando = 3 quadros**, não um borrão: quadro A (pá em diagonal), quadro B (pá na outra diagonal) e quadro C (disco
   pontilhado em dither, 40% dos pixels). Em voo rápido fica só o disco. Os 6 rotores ficam fora de fase (cada um começa num quadro).
3. **Sombra no chão** = a silhueta do drone com **borda dura** e transparência fixa por altura (0,42 → 0,16), deslocada para
   baixo à direita. BAIXA: sombra grande, forte e colada no drone. ALTA: pequena, fraca e longe. É o principal indicador de
   altura, antes do HUD. *(Na rodada 1 a sombra era dither: em cima da lavoura parecia sujeira, então virou silhueta translúcida.)*
4. **Inclina ao acelerar:** o corpo desloca 1 px para o lado do movimento, e os 2 rotores daquele lado ficam 1 px menores
   (efeito de perspectiva barato). **Decolagem e pouso** em 6 quadros: a sombra encolhe e cresce, e a poeira sai em anel
   de 1 px.
5. **Base de pouso** = um H pintado sobre uma lona quadrada (como o heliponto do reboque da Wikipedia). Do lado fica a
   **estação de bateria** (caixa com 3 baterias e LEDs de carga) e o **galão de recarga**. A troca de bateria é uma animação
   de ~1 s: o braço do técnico entra, a bateria sai e entra, LED verde.
6. **Controle remoto** (OSU: 2 antenas, 2 sticks, tela no meio): aparece só como ícone no HUD e na tela de início.

### A pintura da Trivento (do próprio jogo, nada inventado)

A identidade já está no código: `DL.logoTrivento(g, cx, cy, r, anel)` (círculo **rosa `#fe0178`** com os triângulos brancos,
em `maps/aeroporto.js`; abaixo de r = 6 ele vira o triângulo simples) e a pintura `PINTURA_TRIVENTO` do avião
(`maps/aeroporto-aviao.js`: faixa rosa `#fe0178` / `#b3004f`, nome "TRIVENTO EDUCAÇÃO"). A interface do jogo usa o
pôr do sol (vinho `#4A2545` `#5D2E46`, contorno `#2B1429`, dourado `#FFD166` `#F4A261` `#FFE8A3`).

- O **logo vai em cima do tanque** (r = 5 a 7 px, legível a 1×), com anel branco de 1 px.
- Nos braços vai uma faixa rosa de 2 px. Na lateral (de lado), "TRIVENTO" em letra de 3 px só na tela de início, onde o drone aparece grande.

| Rampa (sombra → base → luz → brilho), contorno | | | | | |
|---|---|---|---|---|---|
| Rosa Trivento | `#6e0032` | `#b3004f` | `#fe0178` | `#ff6fb3` | cont. `#3e0820` |
| Casco branco | `#8f8794` | `#c9c2c9` | `#eeeaee` | `#ffffff` | cont. `#3a2440` |
| Braço / motor (carbono) | `#1e2029` | `#2f333f` | `#4a5060` | `#7a8396` | cont. `#14151b` |
| Tanque (translúcido) | `#9fb3b8` | `#cfe0e3` | `#eef7f8` | `#ffffff` | + a cor da carga dentro |
| LEDs | frente `#3dff8a` | trás `#ff3b4a` | status `#ffd166` | | |

**As 3 cores na tela de início:** (1) **Rosa Trivento**: casco branco com faixas rosa (a padrão). (2) **Vinho pôr do sol**: casco
vinho `#4A2545`/`#5D2E46` com faixas douradas `#FFD166` e logo rosa. (3) **Dourado**: casco branco com faixas `#F4A261`/`#FFD166` e logo rosa.
O logo nunca muda de cor.

---

## D2 · O mapa de vigor (NDVI) em pixel art

**Consultei:**
- Esri, *ArcGIS Pro, NDVI Colorized function*: o mapa padrão **NDVI3** pinta **vermelho e laranja = sem vegetação, amarelo =
  pouca a moderada, verde = vegetação densa e vigorosa**; exemplo com pivôs verdes sobre fundo laranja. https://pro.arcgis.com/en/pro-app/3.6/help/analysis/raster-functions/ndvi-colorized-function.htm
- Wikipedia, *Normalized difference vegetation index*: imagem "Precision Agriculture NDVI 4 cm/pixel" (talhão inteiro com
  **listras das fileiras** visíveis no mapa) e a legenda em degraus da NOAA. https://en.wikipedia.org/wiki/Normalized_difference_vegetation_index
- OpenWeather, *Discover NDVI and its practical uses in agriculture* (texto): um talhão de várias cores pede visita ao campo;
  **verde forte no meio de uma área fraca pode ser planta daninha**, e listras amarelas leves podem ser só o jeito de semear.
  https://openweather.co.uk/blog/post//discover-ndvi-and-its-practical-uses-agriculture
- Revista Pesquisa FAPESP, *Drones mapeiam áreas rurais* (texto): softwares da Embrapa Instrumentação usam cores para indicar
  falhas, pragas, deficiência hídrica e problemas de solo. https://revistapesquisa.fapesp.br/drones-mapeiam-areas-rurais/

**Regras:**
1. **7 classes em degraus, não gradiente.** Pixel art não tem rampa contínua: o mapa é uma grade de células de **4 × 4 px**
   (o detalhe da altura BAIXA). Cada célula recebe 1 das 7 cores. Na MÉDIA as células viram 8 × 8 e na ALTA 16 × 16 (por isso
   a ALTA "só mostra a cor").
2. **Borda suave sem borrão:** entre duas classes vizinhas, a célula da borda usa **dither de xadrez** com as duas cores.
   Nunca dá um salto de 2 classes (verde → vermelho sem passar pelo amarelo).
3. **As fileiras aparecem no mapa** (como na foto de 4 cm/pixel): 1 linha mais escura a cada 2 células, na direção do plantio.
   É isso que deixa a **deficiência de nutriente** (faixas regulares ao longo das fileiras) legível.
4. **Revelar é satisfatório:** a faixa que o drone acabou de varrer **acende** (a classe + 1 de brilho por 0,3 s), um traço de
   **linha de varredura** clara passa sob o drone e saem faíscas de 1 px na cor da célula. Onde ainda não foi mapeado fica a
   foto normal da lavoura, com uma película azulada `#24304e` a 35%.
5. **Daninha engana o NDVI** (OpenWeather): a mancha de daninha no mapa é **verde-escura demais e com textura diferente**,
   não vermelha. Isso vira pista do jogo: "verde demais também é sinal".

**Paleta do mapa** (do pior para o melhor), testada para não brigar com o rosa do drone:
`#8e2433` `#c8432f` `#ec7a2c` `#f4c542` `#b9d24a` `#6fb143` `#2f7d3a` · daninha `#1f5e3a` com pontilhado `#3f8f4a` ·
não mapeado: foto + `#24304e` a 35%. O vermelho do mapa é tijolo (`#c8432f`), nunca o rosa da marca.

---

## D3 · A lavoura de cima e as manchas (praga, daninha, seca, nutriente, alarme falso)

**Consultei:**
- Revista Cultivar, *Eficiência de princípios ativos no controle de Spodoptera albula em soja* (texto): lagartas em
  **reboleiras de cerca de 12 m de diâmetro**, "ilhas" irregulares de infestação, desfolha no terço de cima, nervuras preservadas.
  https://revistacultivar.com.br/artigos/eficiencia-de-principios-ativos-no-controle-de-spodoptera-albula-em-soja
- Centro Paula Souza, estudo de caso em soja (Ourinhos, SP) (texto): pragas concentradas **"na forma de reboleiras"**,
  amostragem georreferenciada. https://ric.cps.sp.gov.br/bitstream/123456789/39806/1/mecanizacaoemagriculturadeprecisao_2025_2_afonsomariano_estudodecasodadistribuicao.pdf
- Aegro, *Lagarta-das-folhas*: folha **esqueletizada**. https://aegro.com.br/blog/lagarta-das-folhas/
- Embrapa (Algodão e Soja), capítulos sobre plantas daninhas (texto): a daninha **compete com a cultura por água, luz e nutrientes**.
  https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/262668/1/COMPLEXO.pdf · https://www.alice.cnptia.embrapa.br/alice/bitstream/doc/1146841/1/Cap-Manejo.pdf
- A lavoura de cima já aprovada na parte 1 (soja, milho e feijão-caupi em 40 px, chão de 32 px): é a base de todas as manchas.

**Regras (cada causa com uma forma e uma textura próprias, para a altura BAIXA mostrar a diferença):**
1. **Praga:** reboleira **arredondada de borda irregular** (círculo com "mordidas"), plantas com folhas **furadas** (1 px de
   chão aparecendo dentro da folha). De perto: lagartinhas e folha roída.
2. **Daninha:** forma **irregular e espalhada**. As plantas são **mais altas** (sombra maior) e de **outra silhueta** (folha
   estreita de capim no meio da soja, folha larga no meio do milho), num verde diferente `#1f5e3a`/`#3f8f4a`. De perto: plantas
   estranhas entre as da cultura.
3. **Falta de água:** sempre **na borda do talhão ou no morrinho** (ponto alto). O **solo fica claro e rachado**
   (`#d9b98a` com rachaduras de 1 px `#9c7a50`) e as plantas ficam menores e cinza-esverdeadas. De perto: folha murcha (caída) e chão seco.
4. **Deficiência de nutriente:** **faixas amarelas retas e regulares, alinhadas às fileiras** (uma sim, uma não, ou 3 seguidas).
   De perto: a folha toda amarela por igual (sem furos, sem murcha).
5. **Alarme falso:** mancha **pequena** de **sombra** (de uma árvore ou de uma nuvem que passa) ou de **terra exposta** num
   trecho sem planta. No mapa parece "ruim", mas de perto a planta está **saudável**. Ensina a conferir antes de aplicar.
6. **Missões mais difíceis:** a borda das manchas fica mais suave e entram **pares parecidos** (seca × nutriente, os dois
   amarelados; praga × alarme falso, os dois pequenos), o que exige descer para a BAIXA ou inspecionar.

---

## D4 · Os bichos: aves, vacas, abelhas e colmeia (de cima, fofos)

**Consultei:**
- itch.io, *Cute Fantasy RPG – Update 4: Farm Animals* (Kenmi): **abelhas de 16 px** com listras de 2 px e asa branca, colmeia
  e caixa de abelha de cima, cercas. https://kenmi-art.itch.io/cute-fantasy-rpg/devlog/742909/cute-fantasy-update-4-farm-animals
- itch.io, *Farming: Ranch – 16x16* (Tolee Mi): **vacas vistas de cima** em 4 direções (de costas é um retângulo malhado com
  orelhas), animação de comer, sombra verde-escura. https://tolee-mi.itch.io/ranch
- itch.io, *Cow – Top-down pixel art animal* (SanctumPixel): 6 cores de vaca em quadro 64 × 64, com **mancha branca na cara**
  que lê de longe. https://sanctumpixel.itch.io/cow-top-down-pixel-art-animal
- Wikipedia PT, *Colmeia*: forma das caixas de abelha (texto e foto). https://pt.wikipedia.org/wiki/Colmeia
- A parte 1 deste moodboard (item 3: abelha com listras de 2 px, tórax pontilhado e asa com brilho), que continua valendo.

**Regras:**
1. **Vaca de cima, 32 × 24:** malhada (branco `#f4efe6` e marrom `#5a3a2a`), **focinho rosa** e **orelhas** que se mexem. O que
   lê de cima é o **retângulo do corpo + a cabeça**. Ela **olha para cima**: a cabeça gira e aparece a cara de frente (2 olhos e
   o focinho), que é o gancho da reação.
2. **Aves:** passarinho de **12 px** em **V** de asas (2 quadros), com a sombra no chão. Cruzam a tela em linha (obstáculo da
   etapa 1). Na reação, a pena solta e cai rodando.
3. **Abelhas:** 8 px no campo, sempre **em grupo de 3 a 6** perto da **colmeia** (caixa de madeira de 20 × 16, de cima: tampa
   com 4 tábuas e o alvado com abelhinhas entrando). Quando são atingidas pela deriva, **saem em nuvem** e fazem cara feia.
4. **Fofura padrão do jogo:** olhos de 2 × 2 com 1 px de brilho, nenhum bicho morre ou se machuca. O pior que acontece é susto,
   tosse cômica ou correr para longe.

---

## D5 · O campo experimental da faculdade (galpão, estufa, placas, pluviômetro, estação, biruta)

**Consultei:**
- Embrapa Informática, *Estações agrometeorológicas automáticas* (texto): sensores de temperatura e umidade, **anemômetro**,
  radiômetro, **pluviômetro** e umidade do solo. https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/61592/1/estacoesagrometautomatic.pdf
- Wikipedia PT, *Biruta*: foto, e o texto "cone horizontal = vento forte; inclinado = fraco; caído = sem vento". https://pt.wikipedia.org/wiki/Biruta
- Wikipedia PT, *Pluviômetro*: forma (funil sobre cilindro num poste baixo). https://pt.wikipedia.org/wiki/Pluvi%C3%B4metro
- UNESP Jaboticabal (texto): estação automática dentro da área experimental da faculdade. https://repositorio.unesp.br/bitstreams/b4d75c2f-8fb0-4364-b133-426f1bd8942a/download

**Regras:**
1. **Campo experimental = parcelas.** Talhões retangulares com **placas de identificação** brancas em estaca ("PARCELA 3 ·
   SOJA"), corredores de grama entre eles, uma **cerca** em volta e a lavoura vizinha (de outro dono) do outro lado da cerca.
2. **Estação meteorológica** (mastro com anemômetro de 3 conchas girando, caixinha branca e painel solar) + **pluviômetro** + **biruta**:
   ficam juntos num canto, perto da base. A **biruta mostra o vento de verdade do jogo** (mesmas regras da parte 1, item 7)
   e é o obstáculo alto mais perigoso na altura BAIXA.
3. **Galpão e estufa** ficam na borda da tela, cortados pela moldura (fundo calmo): telhado de zinco em faixas, estufa com
   reflexo branco em diagonal. O poste com fio e as árvores são os outros obstáculos.
4. **Tudo dessaturado** perto da lavoura viva, para o mapa e o drone serem as únicas coisas fortes da tela.

---

## D6 · HUD de simulação e de drone

**Consultei:**
- VP0, *DJI drone controller app UI template* (texto): telemetria **nas bordas**, bateria, altura e distância "de relance nos
  cantos de cima", **mapa pequeno com o drone e o ponto de volta**, aviso claro de bateria baixa pedindo retorno. https://vp0.com/blogs/dji-drone-controller-app-ui-template
- Rocketbrush, *Designing practical and pretty HUD in video games* (texto): dados principais nos **cantos de baixo** para
  deixar a ação livre; minimapa e bússola como navegação. https://rocketbrush.com/blog/designing-practical-and-pretty-hud-in-video-games
- Wayline, *Game UI & HUD Pixel Art, lição 1* (texto): a UI "lê na hora, sai do caminho e pertence ao mesmo mundo", **uma paleta e uma escala**. https://www.wayline.io/learn/game-ui-art/0
- itch.io devlog de jogo de drone (texto): o **altímetro** é o que o piloto mais precisa quando não dá para julgar a altura pela imagem. https://itch.io/post/7866578
- O próprio jogo: as placas do HUD do trator (`placa()` em `combater.js`), já aprovadas.

**Regras:**
1. **No máximo 5 peças de HUD, todas nas bordas:** em cima à esquerda, **altímetro de 3 degraus** (ícone de drone + 3 barrinhas,
   a ativa acesa, e o nome BAIXA/MÉDIA/ALTA); em cima no centro, a **etapa + cronômetro** discreto; em cima à direita,
   **bateria e tanque** como 2 pilhas segmentadas (blocos de 6 px, vão de 1 px, como a parte 1). Embaixo à direita, o
   **minimapa** (a cobertura do mapa em 1 px por célula + o ponto da base). Embaixo, a **barra de cobertura** com a marca dos 80%.
2. **Vento** = a seta da biruta no canto do minimapa (3 tamanhos), não um número.
3. **As cores de alerta** são as do mapa (âmbar e tijolo), piscando a 2 Hz só quando falta menos de 20%.
4. **Os botões de toque** (direita: subir/descer, liberar, inspecionar) usam os botões padrão `Bio.Botao` em tamanho de dedo
   (≥ 44 px de tela). O joystick é o mesmo **joystick flutuante** do trator.
5. Tudo usa as placas já aprovadas: creme `#f6ecd2`, contorno `#1b1422`, sombra de 2 px.

---

## D7 · Licenças das referências do drone e o que falhou

| Fonte | Licença anotada | Usado no jogo? |
|---|---|---|
| DJI (site e ficha T50) | direitos reservados | não, só forma e dados técnicos |
| OSU CFAES, UF/IFAS | direitos reservados (fotos creditadas) | não, só anatomia do drone |
| Wikipedia / Commons | CC-BY-SA e outras, por foto | não |
| Esri ArcGIS (documentação) | direitos reservados | não, só a convenção de cores |
| OpenWeather, Rocketbrush, VP0, Wayline | direitos reservados | não, só texto |
| Kenmi Cute Fantasy, Tolee Mi Ranch, SanctumPixel Cow | pagos; uso em jogo do comprador, sem redistribuir | não, só estudo de leitura |
| CraftPix Free Drones Pack | licença CraftPix (gratuita com condições) | não |
| Revista Cultivar, Aegro, Centro Paula Souza, Embrapa | direitos reservados (Lei 9.610) | não: só o conteúdo técnico, reescrito |

**O que falhou ou não serviu:** o Wikimedia Commons não tem foto clara de drone pulverizando nem do drone visto de cima (a busca
voltou fotos de estande e de pulverizador de chão). A vista de cima saiu das fotos de baixo e de lado (OSU, UF/IFAS, DJI) e da
ficha técnica (posição dos bicos e do tanque). Também não achei imagem aérea pública de reboleira com licença clara: a forma
veio do texto (Cultivar, Centro Paula Souza). A página "8 directional drone robot" (hormelz, CC0) era um robô de chão: descartada.
O artigo da OpenWeather só mostrou o texto no print (as imagens do NDVI não carregaram).

**Curiosidades aprovadas para o jogo** (só as que têm fonte acima, sem números do mundo real):
- "Plantas daninhas competem com a cultura por água, luz e nutrientes." (Embrapa)
- "Plantas saudáveis refletem mais luz infravermelha, e é isso que os mapas de vigor mostram." (Wikipedia NDVI, Esri)
- "Deriva é o desvio do produto para fora do alvo, e o vento e a altura aumentam esse desvio." (Embrapa Algodão, Aegro/Andef)
- "Pragas costumam aparecer em reboleiras: manchas que começam pequenas e crescem." (Cultivar, Centro Paula Souza)
- "Um talhão de várias cores no mapa pede uma visita ao campo antes de qualquer aplicação." (OpenWeather)
