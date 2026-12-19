/* Trivento Experience — VETERINÁRIA · TEXTOS (DL.Vet.DADOS).

   ⚠️ CONFERIR COM O PROFESSOR: os textos técnicos deste arquivo (nome das etapas, instrução e "curiosidade") são
   educativos e simplificados, e ainda NÃO foram revisados pelo curso de Medicina Veterinária. Para corrigir, mude só aqui. */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {}), Vet = (DL.Vet = DL.Vet || {});
  Vet.DADOS = {
    TITULO: 'Clínica Veterinária',
    CASO: 'Tórax instável: costelas fraturadas',
    AVISO: 'Na vida real ele dorme fundo, com anestesia e remédio para dor: não sente nada.',
    PACIENTES: {
      caramelo: { nome: 'Paçoca', raca: 'Vira-lata caramelo', jeito: 'Já comeu o TCC do dono.' },
      golden: { nome: 'Mel', raca: 'Golden retriever', jeito: 'Faz amizade até com o bisturi.' },
      pug: { nome: 'Seu Osvaldo', raca: 'Pug', jeito: 'Ronca mais alto que o monitor.' },
    },
    // a legenda da foto do susto, pelo nível (0 = não acordou nenhuma vez)
    LEGENDAS: [
      ['Dormiu feito um anjo.', 'Nem sonhou que foi operado.'],
      ['"Estou de olho em você."', '"Continue. Finja que não estou aqui."'],
      ['"Que barulhinho foi esse?"', '"Você já fez isso antes, né?"', '"Cadê o meu dono?"'],
      ['"EU VI TUDO, DOUTOR!"', '"Isso não estava no contrato!"', '"Quem apagou a anestesia?!"'],
    ],
    // na ordem da cirurgia. faz = a única linha de instrução que aparece
    ETAPAS: [
      { id: 'tosa', nome: 'Tricotomia', icone: 'vt_maquina', ferramenta: 'Máquina de tosa', faz: 'Passe a máquina e tire todo o pelo da área.', sabia: 'Raspar o pelo só na hora da cirurgia diminui o risco de infecção.' },
      { id: 'antissepsia', nome: 'Antissepsia', icone: 'vt_gaze', ferramenta: 'Gaze com clorexidina', faz: 'Limpe em espiral: do centro para fora.', sabia: 'Do centro para fora, para não trazer sujeira de volta ao lugar do corte.' },
      { id: 'campo', nome: 'Campo cirúrgico', icone: 'vt_pano', ferramenta: 'Pano estéril', faz: 'Arraste o pano até encaixar.', sabia: 'O pano estéril deixa exposta só a área que será operada.' },
      { id: 'marcacao', nome: 'Marcação', icone: 'vt_caneta', ferramenta: 'Caneta cirúrgica', faz: 'Ligue os pontos com a caneta.', sabia: 'Marcar antes ajuda a fazer um corte do tamanho certo, seguindo as costelas.' },
      { id: 'incisao', nome: 'Incisão da pele', icone: 'vt_bisturi', ferramenta: 'Bisturi', faz: 'Corte em cima da linha: devagar e reto.', sabia: 'Um corte limpo e único cicatriza melhor do que vários cortes curtos.' },
      { id: 'musculo', nome: 'Acesso muscular', icone: 'vt_afastador', ferramenta: 'Afastador', faz: 'Separe o músculo e prenda o afastador.', sabia: 'Separar as fibras, em vez de cortar, machuca menos e recupera mais rápido.' },
      { id: 'limpeza', nome: 'Limpeza da fratura', icone: 'vt_pinca', ferramenta: 'Pinça e soro', faz: 'Pegue as lascas sem encostar em volta.', sabia: 'Lavar com soro morno tira restos de osso e evita que o paciente esfrie.' },
      { id: 'reducao', nome: 'Redução', icone: 'vt_osso', ferramenta: 'Pinça de osso', faz: 'Arraste e gire a costela até encaixar.', sabia: 'Reduzir é pôr o osso de volta no lugar. Só depois ele é fixado.' },
      { id: 'fixacao', nome: 'Fixação', icone: 'vt_furadeira', ferramenta: 'Placa e parafusos', faz: 'Segure para apertar. Solte no verde!', sabia: 'O titânio é leve, forte e bem aceito pelo corpo: a placa pode ficar lá para sempre.' },
      { id: 'fechamento', nome: 'Fechamento', icone: 'vt_sutura', ferramenta: 'Dreno e sutura', faz: 'Ponha o dreno e costure em zigue-zague.', sabia: 'O dreno tira o ar de dentro do tórax, para o pulmão abrir direito de novo.' },
      { id: 'curativo', nome: 'Curativo e acordar', icone: 'vt_curativo', ferramenta: 'Curativo', faz: 'Cole o curativo e tire a máscara.', sabia: 'Numa cirurgia de tórax de verdade, o oxigênio vai por um tubo na traqueia. A máscara aqui é de brincadeira.' },
    ],
  };
})();
