/* Trivento Experience — PROJETO NO LOTE (Arquitetura) · os CÔMODOS e as FASES.

   1 quadradinho da grade = 1 metro. O lote é visto de cima: 'cima' é o fundo da tela, 'baixo' é a parte de baixo.

   TIPOS de cômodo:
     nome, cor          o nome e a cor na planta
     permanencia        sala, quartos, salas de aula, consultórios: precisam de janela (luz e ventilação natural)
     conecta            serve de passagem (corredor, sala, recepção): os outros cômodos se ligam por ele
     custo              R$ por m² (o orçamento soma área × custo)
     tamanhos           os tamanhos possíveis [largura, altura] em metros (o jogador troca com + e −)
     sol                { bom: lados do céu que dão pontos, ruim: lados que tiram um pouco } (N, L, S, O)

   FASE:
     nome, encomenda    o título e o pedido do cliente
     lote               { w, h } em metros
     ruas               os lados do lote que dão para a rua ('baixo', 'direita', 'cima', 'esquerda'). Esquina = 2 ruas
     norte              para que lado da tela aponta o norte ('cima', 'direita', 'baixo', 'esquerda')
     recuo              { frente, lateral, fundo } em metros (frente vale para todos os lados de rua)
     taxa               a taxa de ocupação máxima (0,5 = 50% do lote)
     orcamento          em R$
     entrada            { lado, pos }: a porta da frente fica na rua do 'lado', na coluna (ou linha) 'pos'
     comodos            [{ tipo, nome, opcional? }] os cômodos que a encomenda pede (opcional: o jogador decide)
     regras             (opcional) { corredorMin: largura mínima da circulação, banheiroPerto: metros até a entrada }
     cliente            quem faz o pedido: { nome, pedido (a fala no começo), retrato: { pele, cabelo, estilo, roupa,
                        acessorio }, nota: { 3, 2, 1, 0 } (o comentário no fim, por estrelas; 0 = reprovado) }
                        estilo: 'longo' | 'curto' | 'coque' | 'cacheado' · acessorio: 'oculos' | 'touca' | 'brinco' | null
     moradores          quem se muda e anda pela casa pronta: [{ tipo: 'adulto' | 'crianca' | 'cachorro', pele, cabelo,
                        estilo, roupa, calca }] (o primeiro é a cliente)
   Para pôr uma fase nova, copie uma das FASES e troque os números. */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});

  const TIPOS = {
    sala: { nome: 'Sala', cor: '#f2c46b', permanencia: true, conecta: true, custo: 2000, tamanhos: [[4, 4], [4, 5], [5, 5], [3, 4]], sol: { ruim: ['O'] } },
    quarto: { nome: 'Quarto', cor: '#8fc1e8', permanencia: true, custo: 2000, tamanhos: [[3, 3], [3, 4], [4, 4]], sol: { bom: ['L'] } },
    cozinha: { nome: 'Cozinha', cor: '#f29a76', custo: 2600, tamanhos: [[3, 3], [3, 4], [2, 4]] },
    banheiro: { nome: 'Banheiro', cor: '#9fe0d6', molhado: true, custo: 3000, tamanhos: [[2, 2], [2, 3]] },
    servico: { nome: 'Serviço', cor: '#c9c3e8', custo: 1800, tamanhos: [[2, 2], [2, 3]] },
    circulacao: { nome: 'Corredor', cor: '#e8e1d2', conecta: true, custo: 1500, tamanhos: [[1, 4], [1, 3], [1, 5], [1, 6], [2, 2]] },
    recepcao: { nome: 'Recepção', cor: '#f2c46b', permanencia: true, conecta: true, custo: 2200, tamanhos: [[4, 4], [5, 4]] },
    consultorio: { nome: 'Consultório', cor: '#8fc1e8', permanencia: true, custo: 2400, tamanhos: [[3, 3], [3, 4]] },
    banheiroAcessivel: { nome: 'WC acessível', cor: '#7fd1c4', molhado: true, custo: 3200, tamanhos: [[2, 3], [3, 3]] },
    corredorLargo: { nome: 'Corredor', cor: '#e8e1d2', conecta: true, circulacao: true, custo: 1500, tamanhos: [[2, 6], [1, 6], [2, 4], [2, 8], [1, 8]] },
    salaAula: { nome: 'Sala de aula', cor: '#a8d98a', permanencia: true, custo: 2200, tamanhos: [[5, 4], [5, 5], [6, 5]], sol: { bom: ['L', 'S'], ruim: ['O'] } },
    secretaria: { nome: 'Secretaria', cor: '#f2c46b', permanencia: true, custo: 2200, tamanhos: [[3, 3], [3, 4]] },
  };
  // (o corredor comum também é circulação)
  TIPOS.circulacao.circulacao = true;

  const FASES = [
    {
      nome: 'Casa pequena',
      cliente: { nome: 'Lia', pedido: 'Oi! Moro sozinha e quero uma casinha simples: sala, quarto, cozinha e banheiro.',
        retrato: { pele: '#f1c9a5', cabelo: '#7a3b1e', estilo: 'longo', roupa: '#3d7fd6', acessorio: 'brinco' },
        nota: { 3: 'Ficou perfeita! Já quero me mudar amanhã!', 2: 'Gostei muito! Só uns detalhes me incomodaram.', 1: 'Dá para morar... mas eu esperava mais.', 0: 'Assim não dá para morar. Vamos refazer?' } },
      moradores: [{ tipo: 'adulto', pele: '#f1c9a5', cabelo: '#7a3b1e', estilo: 'longo', roupa: '#3d7fd6', calca: '#2b2231' }],
 encomenda: 'Casa para um casal: sala, quarto, cozinha e banheiro.',
      lote: { w: 12, h: 15 }, ruas: ['baixo'], norte: 'cima',
      recuo: { frente: 3, lateral: 1, fundo: 2 }, taxa: 0.5, orcamento: 120000, entrada: { lado: 'baixo', pos: 5 },
      comodos: [{ tipo: 'sala', nome: 'Sala' }, { tipo: 'quarto', nome: 'Quarto' }, { tipo: 'cozinha', nome: 'Cozinha' }, { tipo: 'banheiro', nome: 'Banheiro' },
        { tipo: 'circulacao', nome: 'Corredor', opcional: true }],
    },
    {
      nome: 'Casa de esquina',
      cliente: { nome: 'Carla', pedido: 'Somos 4, temos um cachorro e eu trabalho em casa! Precisamos de 2 quartos e área de serviço.',
        retrato: { pele: '#c68a5c', cabelo: '#2a1c16', estilo: 'cacheado', roupa: '#3fae5a', acessorio: 'oculos' },
        nota: { 3: 'A família toda amou! Até o cachorro!', 2: 'Ficou boa! As crianças já escolheram os quartos.', 1: 'Cabe todo mundo, mas faltou carinho no projeto.', 0: 'Não dá para a família morar assim. Refaz?' } },
      moradores: [
        { tipo: 'adulto', pele: '#c68a5c', cabelo: '#2a1c16', estilo: 'cacheado', roupa: '#3fae5a', calca: '#2b2231' },
        { tipo: 'adulto', pele: '#a86b42', cabelo: '#1d1612', estilo: 'curto', roupa: '#d8433b', calca: '#3a4a6a' },
        { tipo: 'crianca', pele: '#b97750', cabelo: '#2a1c16', estilo: 'curto', roupa: '#ffd23a', calca: '#3d7fd6' },
        { tipo: 'crianca', pele: '#b97750', cabelo: '#2a1c16', estilo: 'longo', roupa: '#e86a8a', calca: '#2b2231' },
        { tipo: 'cachorro', roupa: '#b8864a' }],
 encomenda: 'Casa para família de 4 pessoas, num lote de esquina (duas frentes).',
      lote: { w: 15, h: 15 }, ruas: ['baixo', 'direita'], norte: 'direita',
      recuo: { frente: 3, lateral: 1, fundo: 2 }, taxa: 0.5, orcamento: 150000, entrada: { lado: 'baixo', pos: 5 },
      comodos: [{ tipo: 'sala', nome: 'Sala' }, { tipo: 'quarto', nome: 'Quarto casal' }, { tipo: 'quarto', nome: 'Quarto filhos' }, { tipo: 'cozinha', nome: 'Cozinha' },
        { tipo: 'banheiro', nome: 'Banheiro' }, { tipo: 'servico', nome: 'Serviço' }, { tipo: 'circulacao', nome: 'Corredor', opcional: true }, { tipo: 'circulacao', nome: 'Corredor 2', opcional: true }],
    },
    {
      nome: 'Lote estreito',
      cliente: { nome: 'Téo', pedido: 'Meu terreno é estreito e comprido. Dá para fazer algo bonito para mim e minha irmã?',
        retrato: { pele: '#e0ac7e', cabelo: '#121014', estilo: 'curto', roupa: '#f0832a', acessorio: null },
        nota: { 3: 'Nem parece um lote estreito! Ficou incrível!', 2: 'Bem aproveitado! Só uns ajustes e fica 10.', 1: 'Coube tudo, mas ficou meio apertado e escuro.', 0: 'Desse jeito não funciona. Vamos tentar de novo?' } },
      moradores: [
        { tipo: 'adulto', pele: '#e0ac7e', cabelo: '#121014', estilo: 'curto', roupa: '#f0832a', calca: '#2b2231' },
        { tipo: 'adulto', pele: '#e0ac7e', cabelo: '#121014', estilo: 'coque', roupa: '#7b4bc4', calca: '#3a4a6a' }],
 encomenda: 'Casa num lote estreito e comprido, sem recuo nas laterais (a casa pode encostar nos vizinhos).',
      lote: { w: 7, h: 22 }, ruas: ['baixo'], norte: 'esquerda',
      recuo: { frente: 4, lateral: 0, fundo: 3 }, taxa: 0.7, orcamento: 140000, entrada: { lado: 'baixo', pos: 2 },
      comodos: [{ tipo: 'sala', nome: 'Sala' }, { tipo: 'quarto', nome: 'Quarto 1' }, { tipo: 'quarto', nome: 'Quarto 2' }, { tipo: 'cozinha', nome: 'Cozinha' },
        { tipo: 'banheiro', nome: 'Banheiro' }, { tipo: 'circulacao', nome: 'Corredor', opcional: true }, { tipo: 'circulacao', nome: 'Corredor 2', opcional: true }],
    },
    {
      nome: 'Posto de saúde',
      cliente: { nome: 'Enfermeira Ana', pedido: 'Aqui vem muita gente de cadeira de rodas. Preciso de corredor largo e banheiro acessível pertinho da entrada!',
        retrato: { pele: '#8f5438', cabelo: '#1b100b', estilo: 'coque', roupa: '#f5f6f2', acessorio: 'touca' },
        nota: { 3: 'Todo mundo entra e circula sem dificuldade. Perfeito!', 2: 'Está bom! Só alguns pontos atrapalham os pacientes.', 1: 'Funciona, mas os pacientes vão sofrer um pouco.', 0: 'Assim os pacientes não conseguem ser atendidos. Refaz?' } },
      moradores: [
        { tipo: 'adulto', pele: '#8f5438', cabelo: '#1b100b', estilo: 'coque', roupa: '#f5f6f2', calca: '#f5f6f2' },
        { tipo: 'adulto', pele: '#f1c9a5', cabelo: '#c9ccd3', estilo: 'curto', roupa: '#8e5cc4', calca: '#4d5160' },
        { tipo: 'adulto', pele: '#c68a5c', cabelo: '#4a2f1d', estilo: 'longo', roupa: '#3d7fd6', calca: '#2b2231' }],
 encomenda: 'Posto de saúde com acessibilidade: corredor largo e banheiro acessível perto da entrada.',
      lote: { w: 17, h: 15 }, ruas: ['baixo'], norte: 'baixo',
      recuo: { frente: 4, lateral: 2, fundo: 2 }, taxa: 0.6, orcamento: 170000, entrada: { lado: 'baixo', pos: 8 },
      comodos: [{ tipo: 'recepcao', nome: 'Recepção' }, { tipo: 'consultorio', nome: 'Consultório 1' }, { tipo: 'consultorio', nome: 'Consultório 2' },
        { tipo: 'consultorio', nome: 'Vacinas' }, { tipo: 'banheiroAcessivel', nome: 'WC acessível' }, { tipo: 'corredorLargo', nome: 'Corredor' },
        { tipo: 'corredorLargo', nome: 'Corredor 2', opcional: true }],
      regras: { corredorMin: 2, banheiroPerto: 6 },
    },
    {
      nome: 'Escola pequena',
      cliente: { nome: 'Diretora Marta', pedido: 'Quero 3 salas de aula bem iluminadas, sem aquele sol forte da tarde em cima das crianças!',
        retrato: { pele: '#f0c7a2', cabelo: '#9a9aa3', estilo: 'coque', roupa: '#24508f', acessorio: 'oculos' },
        nota: { 3: 'As crianças vão adorar estudar aqui. Nota 10!', 2: 'Uma boa escola! Mas dá para melhorar.', 1: 'Dá para dar aula, mas não é o ideal.', 0: 'Esta escola não pode abrir assim. Vamos refazer?' } },
      moradores: [
        { tipo: 'adulto', pele: '#f0c7a2', cabelo: '#9a9aa3', estilo: 'coque', roupa: '#24508f', calca: '#2b2231' },
        { tipo: 'crianca', pele: '#8f5438', cabelo: '#1b100b', estilo: 'cacheado', roupa: '#d8433b', calca: '#24508f' },
        { tipo: 'crianca', pele: '#f1c9a5', cabelo: '#d9a64a', estilo: 'longo', roupa: '#3fae5a', calca: '#24508f' },
        { tipo: 'crianca', pele: '#c68a5c', cabelo: '#2a1c16', estilo: 'curto', roupa: '#ffd23a', calca: '#24508f' }],
 encomenda: 'Escola com 3 salas de aula viradas para a melhor luz (leste ou sul), secretaria, cozinha e banheiros.',
      lote: { w: 20, h: 17 }, ruas: ['baixo'], norte: 'direita',
      recuo: { frente: 4, lateral: 2, fundo: 2 }, taxa: 0.6, orcamento: 280000, entrada: { lado: 'baixo', pos: 9 },
      comodos: [{ tipo: 'salaAula', nome: 'Sala 1' }, { tipo: 'salaAula', nome: 'Sala 2' }, { tipo: 'salaAula', nome: 'Sala 3' }, { tipo: 'secretaria', nome: 'Secretaria' },
        { tipo: 'cozinha', nome: 'Merenda' }, { tipo: 'banheiroAcessivel', nome: 'WC acessível' }, { tipo: 'banheiro', nome: 'Banheiro' },
        { tipo: 'corredorLargo', nome: 'Corredor' }, { tipo: 'corredorLargo', nome: 'Corredor 2', opcional: true }, { tipo: 'corredorLargo', nome: 'Corredor 3', opcional: true }],
      regras: { corredorMin: 2, banheiroPerto: 8 },
    },
  ];

  DL.ArqLoteDados = { TIPOS, FASES };
})();
