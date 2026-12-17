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
      nome: 'Casa pequena', encomenda: 'Casa para um casal: sala, quarto, cozinha e banheiro.',
      lote: { w: 12, h: 15 }, ruas: ['baixo'], norte: 'cima',
      recuo: { frente: 3, lateral: 1, fundo: 2 }, taxa: 0.5, orcamento: 120000, entrada: { lado: 'baixo', pos: 5 },
      comodos: [{ tipo: 'sala', nome: 'Sala' }, { tipo: 'quarto', nome: 'Quarto' }, { tipo: 'cozinha', nome: 'Cozinha' }, { tipo: 'banheiro', nome: 'Banheiro' },
        { tipo: 'circulacao', nome: 'Corredor', opcional: true }],
    },
    {
      nome: 'Casa de esquina', encomenda: 'Casa para família de 4 pessoas, num lote de esquina (duas frentes).',
      lote: { w: 15, h: 15 }, ruas: ['baixo', 'direita'], norte: 'direita',
      recuo: { frente: 3, lateral: 1, fundo: 2 }, taxa: 0.5, orcamento: 150000, entrada: { lado: 'baixo', pos: 5 },
      comodos: [{ tipo: 'sala', nome: 'Sala' }, { tipo: 'quarto', nome: 'Quarto casal' }, { tipo: 'quarto', nome: 'Quarto filhos' }, { tipo: 'cozinha', nome: 'Cozinha' },
        { tipo: 'banheiro', nome: 'Banheiro' }, { tipo: 'servico', nome: 'Serviço' }, { tipo: 'circulacao', nome: 'Corredor', opcional: true }, { tipo: 'circulacao', nome: 'Corredor 2', opcional: true }],
    },
    {
      nome: 'Lote estreito', encomenda: 'Casa num lote estreito e comprido, sem recuo nas laterais (a casa pode encostar nos vizinhos).',
      lote: { w: 7, h: 22 }, ruas: ['baixo'], norte: 'esquerda',
      recuo: { frente: 4, lateral: 0, fundo: 3 }, taxa: 0.7, orcamento: 140000, entrada: { lado: 'baixo', pos: 2 },
      comodos: [{ tipo: 'sala', nome: 'Sala' }, { tipo: 'quarto', nome: 'Quarto 1' }, { tipo: 'quarto', nome: 'Quarto 2' }, { tipo: 'cozinha', nome: 'Cozinha' },
        { tipo: 'banheiro', nome: 'Banheiro' }, { tipo: 'circulacao', nome: 'Corredor', opcional: true }, { tipo: 'circulacao', nome: 'Corredor 2', opcional: true }],
    },
    {
      nome: 'Posto de saúde', encomenda: 'Posto de saúde com acessibilidade: corredor largo e banheiro acessível perto da entrada.',
      lote: { w: 17, h: 15 }, ruas: ['baixo'], norte: 'baixo',
      recuo: { frente: 4, lateral: 2, fundo: 2 }, taxa: 0.6, orcamento: 170000, entrada: { lado: 'baixo', pos: 8 },
      comodos: [{ tipo: 'recepcao', nome: 'Recepção' }, { tipo: 'consultorio', nome: 'Consultório 1' }, { tipo: 'consultorio', nome: 'Consultório 2' },
        { tipo: 'consultorio', nome: 'Vacinas' }, { tipo: 'banheiroAcessivel', nome: 'WC acessível' }, { tipo: 'corredorLargo', nome: 'Corredor' },
        { tipo: 'corredorLargo', nome: 'Corredor 2', opcional: true }],
      regras: { corredorMin: 2, banheiroPerto: 6 },
    },
    {
      nome: 'Escola pequena', encomenda: 'Escola com 3 salas de aula viradas para a melhor luz (leste ou sul), secretaria, cozinha e banheiros.',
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
