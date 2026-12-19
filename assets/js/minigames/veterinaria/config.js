/* Trivento Experience — VETERINÁRIA · CONFIGURAÇÃO (DL.Vet.CFG): todos os números de ajuste do minigame num lugar só. */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {}), Vet = (DL.Vet = DL.Vet || {});
  Vet.CFG = {
    ID: 'vet_pequenos',           // o id do ranking (o mesmo de sempre: os recordes antigos continuam valendo)
    CHAVE_MUDO: 'trivento-vet-mudo',
    TELA: { teto: 560 },          // largura máxima da tela de arte no computador (a moldura usa 400 por padrão)
    PAUSA_ETAPA: 3.4, PULA: 0.8,  // o respiro entre as etapas, com a curiosidade (um toque pula, depois de PULA segundos)
    COMECA: 0,                    // a etapa em que a operação abre (0 = a primeira)
    AJUSTE: () => /^(127\.0\.0\.1|localhost)$/.test(location.hostname) || location.protocol === 'file:',
    ANIM_FPS: 12,                 // os cachorros se mexem a 12 quadros por segundo (o jogo segue a 60)
    // segundos: da escolha à mesa (tudo em até 2 s)
    TRANSICAO: { cai: 0.36, quica: 0.58, mascaraDe: 0.5, mascaraAte: 0.88, sonoDe: 0.88, sonoAte: 1.42, fim: 1.46 },
    SONO: { ciclo: 3.4, estouraBolha: 4, orelha: [5, 10], pata: [7, 13], rabo: [8, 15] },  // respiração e os sonhos
    ECG: { bpm: 72, volume: 0.011 },
    CONFORTO: { inicio: 100 },
    // o campo cirúrgico, nas unidades do cachorro deitado (arte-cao.js): em cima das costelas
    /* ---------------- O SISTEMA DE REAÇÃO (reacao.js): mexa aqui para deixar o paciente mais bravo ou mais calmo */
    REACAO: {
      SUAVIZA: 0.09,                              // segundos: quanto a velocidade da mão é suavizada
      PRESSA: { peso: 90, max: 3.5 },             // tensão por segundo a cada "1× acima" da velocidade boa
      DESVIO: { peso: 45, max: 3 },               // tensão por segundo a cada "1× acima" da folga da linha
      ALIVIO: 30, ESPERA: 0.25,                   // quanto desce por segundo, e depois de quantos segundos de calma
      SOBE: [0, 18, 48, 84], DESCE: [0, 7, 28, 0], // histerese: o limite para entrar em cada nível e para sair dele
      MINIMO: [0, 1.3, 1.2, 0],                   // quanto cada nível fica em cena, no mínimo (segundos)
      SAIDA: 0.35, DESCANSO: 1.6,                 // voltar ao sono; e a folga depois do pânico
      // a cena do pânico, em segundos desde o começo
      PANICO: { estoura: 0.12, segura: 0.62, patinha: 1.05, volta: 1.35, encaixa: 1.65, disfarca: 2.25, espia: 2.55, fim: 3.1 },
      BPM: [72, 88, 124, 168],                    // os batimentos em cada nível
      CONFORTO: [0, 0, 4, 12],                    // quanto cada susto custa
    },
    // unidades do cachorro: boa = velocidade calma; folga = desvio perdoado; perde = saiu da linha; pega = raio da argola
    INCISAO: { boa: 40, folga: 3.2, perde: 13, pega: 13, alcance: 16, escapou: 26, ruim: 6, basta: 0.92, abre: 0.7 },
    LIMPEZA: { bate: 34 },                        // o tranco de encostar a pinça no osso
    // torque: a força sobe ritmo + força × acelera por segundo; solte entre verde[0] e verde[1]; em 100, espana; vermelho = tensão por segundo passando do verde
    FIXACAO: { verde: [58, 84], ritmo: 38, acelera: 0.5, vermelho: 150, espanou: 45 },
    // costura: um ponto a cada batida (segundos), com a janela de acerto; pressa = o tranco de um ponto corrido
    COSTURA: { batida: 0.7, janela: 0.32, raio: 8, pressa: 14 },
    // a nota final: até 1000 (o ranking é o mesmo de sempre). tempo: cheio até tempoBom segundos, zero em tempoRuim
    PLACAR: { precisao: 600, conforto: 250, tempo: 150, tempoBom: 150, tempoRuim: 420, estrelas: [0, 560, 820] },
    CAMPO: { x: 96, y: 48, w: 116, h: 78 },
  };
})();
