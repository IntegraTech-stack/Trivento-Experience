/* Trivento Experience — Looks prontos do editor de avatar (DL.AVATAR_LOOKS).
   Presets das roupas novas: cada item troca apenas peças e cores. Rosto, cabelo,
   corpo e acessórios do jogador continuam os mesmos. Os IDs seguem o contrato de
   roupas (topStyle, outerwear e bottomStyle) e passam pelo sanitizar ao aplicar. */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});

  // Campos de roupa comuns. `outerwear: ''` limpa uma jaqueta que estivesse em
  // uso para o preset vestir exatamente o look escolhido.
  function roupa(topStyle, shirt, shirtAccent, outerwear, outerwearColor, bottomStyle, pants, shoes, extra) {
    return Object.assign({
      topStyle,
      shirt,
      shirtAccent,
      outerwear,
      outerwearColor,
      bottomStyle,
      pants,
      shoeStyle: 'tenis',
      shoes,
    }, extra || {});
  }

  function look(id, nome, grupo, pecas) {
    return { id, nome, grupo, look: pecas };
  }

  const looks = [
    // Imagem "Roupas do dia a dia" — 25 looks.
    look('camiseta-basica', 'Camiseta Básica', 'masc',
      roupa('camiseta', '#2b2b2b', '#eceff3', '', '#3b4250', 'calca', '#3b4250', '#eceff3')),
    look('camiseta-branca', 'Camiseta Branca', 'masc',
      roupa('camiseta', '#eceff3', '#d8dde6', '', '#3b4250', 'calca', '#2b2f3a', '#eceff3')),
    look('camiseta-cinza', 'Camiseta Cinza', 'masc',
      roupa('camiseta', '#8a8f98', '#d8dde6', '', '#3b4250', 'calca', '#232a36', '#eceff3')),
    look('camiseta-preta', 'Camiseta Preta', 'masc',
      roupa('estampa', '#1b1f27', '#eceff3', '', '#3b4250', 'calca', '#1b1f27', '#eceff3')),
    look('camiseta-colorida', 'Camiseta Colorida', 'masc',
      roupa('camiseta', '#3d6fb6', '#a0c3ec', '', '#3b4250', 'calca', '#1b1f27', '#eceff3')),
    look('polo-casual', 'Polo Casual', 'masc',
      roupa('polo', '#26324f', '#eceff3', '', '#3b4250', 'calca', '#3b4250', '#eceff3')),
    look('polo-claro', 'Polo Claro', 'masc',
      roupa('polo', '#a8c8e8', '#eceff3', '', '#3b4250', 'calca', '#2b2f3a', '#eceff3')),
    look('camiseta-listrada', 'Camiseta Listrada', 'masc',
      roupa('listrada', '#eceff3', '#26324f', '', '#3b4250', 'calca', '#1b1f27', '#eceff3')),
    look('camiseta-manga-longa', 'Camiseta Manga Longa', 'masc',
      roupa('manga_longa', '#1b1f27', '#2b2f3a', '', '#3b4250', 'calca', '#2b2f3a', '#eceff3')),
    look('moletom-basico', 'Moletom Básico', 'masc',
      roupa('moletom', '#1b1f27', '#2b2f3a', '', '#3b4250', 'calca', '#1b1f27', '#eceff3')),
    look('moletom-capuz', 'Moletom com Capuz', 'masc',
      roupa('camiseta', '#2b2f3a', '#5a6170', 'moletom_capuz', '#5a6170', 'calca', '#1b1f27', '#eceff3')),
    look('blusa-esportiva', 'Blusa Esportiva', 'masc',
      roupa('camiseta', '#3d6fb6', '#a0c3ec', 'esportiva', '#26324f', 'calca', '#1b1f27', '#eceff3')),
    look('jaqueta-jeans', 'Jaqueta Jeans', 'masc',
      roupa('camiseta', '#eceff3', '#d8dde6', 'jeans', '#3d5a80', 'calca', '#232a36', '#eceff3')),
    look('jaqueta-college', 'Jaqueta College', 'masc',
      roupa('camiseta', '#eceff3', '#f4ae43', 'college', '#6b2d3b', 'calca', '#2b2f3a', '#eceff3')),
    look('jaqueta-casual', 'Jaqueta Casual', 'masc',
      roupa('camiseta', '#2b2f3a', '#eceff3', 'jaqueta', '#4a5a3a', 'calca', '#232a36', '#eceff3')),
    look('jaqueta-inverno', 'Jaqueta Inverno', 'masc',
      roupa('camiseta', '#2b2f3a', '#3b4250', 'puffer', '#1b1f27', 'calca', '#1b1f27', '#eceff3')),
    look('casaco-longo', 'Casaco Longo', 'masc',
      roupa('camiseta', '#eceff3', '#a0c3ec', 'sobretudo', '#3d5a80', 'calca', '#232a36', '#eceff3')),
    look('casaco-trench', 'Casaco Trench', 'masc',
      roupa('camiseta', '#eceff3', '#c9b18c', 'trench', '#c9b18c', 'calca', '#4a3728', '#eceff3')),
    look('casaco-militar', 'Casaco Militar', 'masc',
      roupa('camiseta', '#2b2f3a', '#4a5a3a', 'militar', '#4a5a3a', 'calca', '#232a36', '#eceff3')),
    look('jaqueta-tech', 'Jaqueta Tech', 'masc',
      roupa('camiseta', '#3b4250', '#a0c3ec', 'tech', '#1b1f27', 'calca', '#1b1f27', '#eceff3')),
    look('camisa-xadrez', 'Camisa Xadrez', 'masc',
      roupa('xadrez', '#6b2d3b', '#1b1f27', '', '#3b4250', 'calca', '#1b1f27', '#eceff3')),
    look('camisa-social', 'Camisa Social', 'masc',
      roupa('social', '#eceff3', '#d8dde6', '', '#3b4250', 'calca', '#1b1f27', '#1b1f27')),
    look('camisa-polo-listrada', 'Camisa Polo Listrada', 'masc',
      roupa('listrada', '#26324f', '#eceff3', '', '#3b4250', 'calca', '#2b2f3a', '#eceff3')),
    look('camisa-floral', 'Camisa Floral', 'masc',
      roupa('floral', '#1b1f27', '#e75480', '', '#3b4250', 'calca', '#2b2f3a', '#eceff3')),
    look('camisa-estilosa', 'Camisa Estilosa', 'masc',
      roupa('estampa', '#1b1f27', '#eceff3', '', '#3b4250', 'calca', '#1b1f27', '#eceff3')),

    // Imagem "Roupas femininas" — 25 looks.
    look('camiseta-basica-fem', 'Camiseta Básica', 'fem',
      roupa('camiseta', '#1b1f27', '#eceff3', '', '#3b4250', 'calca', '#3d5a80', '#eceff3')),
    look('camiseta-branca-fem', 'Camiseta Branca', 'fem',
      roupa('camiseta', '#eceff3', '#d8dde6', '', '#3b4250', 'calca', '#3d5a80', '#eceff3')),
    look('camiseta-colorida-fem', 'Camiseta Colorida', 'fem',
      roupa('camiseta', '#e75480', '#f4ae43', '', '#3b4250', 'calca', '#3d5a80', '#eceff3')),
    look('blusa-listrada-fem', 'Blusa Listrada', 'fem',
      roupa('listrada', '#eceff3', '#26324f', '', '#3b4250', 'calca', '#3d5a80', '#eceff3')),
    look('polo-feminina', 'Polo Feminina', 'fem',
      roupa('polo', '#26324f', '#d8dde6', '', '#3b4250', 'calca', '#3d5a80', '#eceff3')),
    look('moletom-basico-fem', 'Moletom Básico', 'fem',
      roupa('moletom', '#26324f', '#3b4250', '', '#3b4250', 'calca', '#3d5a80', '#eceff3')),
    look('moletom-rosa', 'Moletom Rosa', 'fem',
      roupa('moletom', '#e75480', '#f4ae43', '', '#3b4250', 'calca', '#3d5a80', '#eceff3')),
    look('moletom-roxo', 'Moletom Roxo', 'fem',
      roupa('moletom', '#7c6ab0', '#c4b5fd', '', '#3b4250', 'calca', '#3d5a80', '#eceff3')),
    look('jaqueta-jeans-fem', 'Jaqueta Jeans', 'fem',
      roupa('camiseta', '#eceff3', '#d8dde6', 'jeans', '#3d5a80', 'calca', '#3d5a80', '#eceff3')),
    look('jaqueta-college-fem', 'Jaqueta College', 'fem',
      roupa('camiseta', '#eceff3', '#eceff3', 'college', '#9e2a2b', 'calca', '#3d5a80', '#eceff3')),
    look('jaqueta-tech-fem', 'Jaqueta Tech', 'fem',
      roupa('camiseta', '#3b4250', '#a0c3ec', 'tech', '#1b1f27', 'calca', '#3d5a80', '#eceff3')),
    look('casaco-longo-fem', 'Casaco Longo', 'fem',
      roupa('camiseta', '#eceff3', '#c9b18c', 'sobretudo', '#c9b18c', 'calca', '#3d5a80', '#eceff3')),
    look('casaco-invernal', 'Casaco Invernal', 'fem',
      roupa('camiseta', '#2b2f3a', '#3b4250', 'puffer', '#1b1f27', 'calca', '#1b1f27', '#eceff3')),
    look('vestido-casual', 'Vestido Casual', 'fem',
      roupa('camiseta', '#3d6fb6', '#a0c3ec', '', '#3b4250', 'vestido', '#3d6fb6', '#eceff3')),
    look('vestido-floral', 'Vestido Floral', 'fem',
      roupa('camiseta', '#eceff3', '#e75480', '', '#3b4250', 'vestido', '#eceff3', '#eceff3')),
    look('saia-blusa', 'Saia + Blusa', 'fem',
      roupa('camiseta', '#eceff3', '#d8dde6', '', '#3b4250', 'saia', '#2b2f3a', '#eceff3')),
    look('saia-jeans', 'Saia Jeans', 'fem',
      roupa('camiseta', '#a0c3ec', '#eceff3', '', '#3b4250', 'saia_jeans', '#6f9fc8', '#eceff3')),
    look('calca-looks', 'Calça Looks', 'fem',
      roupa('camiseta', '#1b1f27', '#eceff3', '', '#3b4250', 'calca', '#1b1f27', '#eceff3')),
    look('conjunto-esportivo', 'Conjunto Esportivo', 'fem',
      roupa('camiseta', '#2b2f3a', '#e75480', 'esportiva', '#1b1f27', 'jogger', '#1b1f27', '#eceff3')),
    look('look-estudante', 'Look Estudante', 'fem',
      roupa('social', '#eceff3', '#d8dde6', '', '#3b4250', 'saia', '#2b2f3a', '#1b1f27')),
    look('look-casual', 'Look Casual', 'fem',
      roupa('camiseta', '#eceff3', '#4a5a3a', 'jaqueta', '#4a5a3a', 'calca', '#3d5a80', '#eceff3')),
    look('look-despojado', 'Look Despojado', 'fem',
      roupa('cropped', '#eceff3', '#e75480', '', '#3b4250', 'shorts', '#5a6170', '#eceff3')),
    look('look-elegante', 'Look Elegante', 'fem',
      roupa('camiseta', '#1b1f27', '#3b4250', '', '#3b4250', 'calca', '#1b1f27', '#1b1f27')),
    look('look-verao', 'Look de Verão', 'fem',
      roupa('cropped', '#a0c3ec', '#eceff3', '', '#3b4250', 'shorts', '#3d5a80', '#eceff3')),
    look('look-inverno', 'Look de Inverno', 'fem',
      roupa('camiseta', '#2b2f3a', '#6b2d3b', 'puffer', '#6b2d3b', 'calca', '#1b1f27', '#1b1f27')),

    // Variações unissex das imagens (raglan e henley) e tipos da 3ª imagem
    // (cropped + saia envelope), sem copiar a arte de referência.
    look('raglan-azul', 'Raglan Azul', 'livre',
      roupa('raglan', '#eceff3', '#3d5a80', '', '#3b4250', 'calca', '#2b2f3a', '#eceff3')),
    look('henley-marinho', 'Henley Marinho', 'livre',
      roupa('henley', '#26324f', '#eceff3', '', '#3b4250', 'calca', '#2b2f3a', '#1b1f27')),
    look('cropped-rosa', 'Cropped Rosa', 'fem',
      roupa('cropped', '#e75480', '#f4ae43', '', '#3b4250', 'shorts', '#3d5a80', '#eceff3')),
    look('cropped-branco', 'Cropped Branco', 'fem',
      roupa('cropped', '#eceff3', '#e75480', '', '#3b4250', 'saia_jeans', '#6f9fc8', '#eceff3')),
    look('cropped-saia-envelope', 'Cropped + Saia Envelope', 'fem',
      roupa('cropped', '#eceff3', '#e75480', '', '#3b4250', 'saia', '#9e2a2b', '#4a3728')),
  ];

  DL.AVATAR_LOOKS = Object.freeze(looks.map((item) => Object.freeze({
    id: item.id,
    nome: item.nome,
    grupo: item.grupo,
    look: Object.freeze(Object.assign({}, item.look)),
  })));
})();
