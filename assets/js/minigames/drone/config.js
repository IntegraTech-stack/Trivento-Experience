/* Trivento Experience — DRONE DE PRECISÃO · CONFIGURAÇÃO (DL.Drone.CFG): todos os números de ajuste num lugar só.
   As 3 missões, as 3 alturas, o voo, a bateria, o vento, o mapeamento e (depois) o diagnóstico e a aplicação.
   Medidas de mundo em px (1 px = 1 px do jogo, escala inteira), tempos em segundos. */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {}), Dr = (DL.Drone = DL.Drone || {});
  Dr.CFG = {
    ID: 'agro_drone',                 // o mesmo ranking de sempre: fase 1 (até 300) + drone (até 500) = 800
    PONTOS: 500,                      // o drone vale até isto (dividido pelos pesos de PESO, no fim)
    TELA: { teto: 560 },
    AJUSTE: () => /^(127\.0\.0\.1|localhost)$/.test(location.hostname) || location.protocol === 'file:',
    ANIM_FPS: 12,
    CORES: ['trivento', 'serra'],   // (as pinturas: Dr.Arte.CORES)
    CHEGADA: 1.6,                     // a câmera desce e o drone decola (s)
    TRANSICAO: 1.8,                   // entre as etapas (no máximo 2 s)

    /* ---------------- as 3 ALTURAS (índice 1, 2, 3; o 0 é pousado) */
    ALTURA: {
      NOMES: ['POUSADO', 'BAIXA', 'MÉDIA', 'ALTA'],
      FAIXA: [0, 30, 50, 82],         // px: a largura da faixa que a câmera mapeia
      RES: [0, 4, 8, 16],             // px: o tamanho do quadradinho do mapa que sai (BAIXA = muito detalhe)
      VEL: [0, 82, 96, 108],          // px/s: velocidade máxima
      DERIVA: [0, 0.35, 0.7, 1],      // × o vento: quanto o vento empurra o drone (e, na etapa 2, o produto)
      GASTO: [0, 1, 1, 1.15],         // × o gasto de bateria
      TROCA: 2.6,                     // alturas por segundo na subida/descida
    },
    VOO: { ACEL: 420, FREIO: 5.5, CORPO: 8, BATE: 0.7, PERDE_BATIDA: 0.05, INCLINA: 0.9 },

    /* ---------------- as 3 MISSÕES: a dificuldade sobe sem aumentar o tempo */
    MISSOES: [
      { n: 1, cult: 'soja', nome: 'Soja', dif: 1, campo: [420, 260], vento: 5, bateria: 90, trocas: 0, tempoMapa: 52, tanque: 100, recargas: 0, tempoTratar: 70,
        manchas: ['praga', 'seca', 'alarme'], sutis: 0, arvores: 1, postes: 0, aves: 0, vacas: 2 },
      { n: 2, cult: 'milho', nome: 'Milho', dif: 2, campo: [460, 270], vento: 10, bateria: 34, trocas: 1, tempoMapa: 52, tanque: 90, recargas: 1, tempoTratar: 75,
        manchas: ['praga', 'daninha', 'nutriente', 'alarme'], sutis: 1, arvores: 2, postes: 3, aves: 1, vacas: 3 },
      { n: 3, cult: 'caupi', nome: 'Feijão-caupi', dif: 3, campo: [480, 280], vento: 16, bateria: 30, trocas: 1, tempoMapa: 55, tanque: 85, recargas: 1, tempoTratar: 80,
        manchas: ['praga', 'daninha', 'seca', 'nutriente', 'alarme'], sutis: 2, arvores: 2, postes: 4, aves: 2, vacas: 3 },
    ],
    MUNDO: { ESQ: 76, TOPO: 34, DIR: 64, BAIXO: 64 },   // px de terreno em volta do talhão (base à esquerda, pasto embaixo)
    MANCHA: { R: [16, 22], R_ALARME: 8, AFASTA: 22 },     // raio das manchas e a distância mínima entre elas (px)

    /* ---------------- ETAPA 1 · MAPEAR */
    MAPEAR: {
      META: 0.8,                      // a cobertura que a missão pede
      CONCLUIR: 4,                    // o botão "Concluir mapa" aparece depois disto (s)
      ACHA: 0.45,                     // fração da mancha mapeada para ela "aparecer" no mapa
      DETALHE_PEQUENA: 2,             // a mancha pequena (alarme, sutil) só aparece mapeada em MÉDIA ou BAIXA (2 = res 8)
      BATERIA_BAIXA: 0.25, TROCA_DURA: 1.4,
      AVISO_TEMPO: 10,
    },
    /* ---------------- ETAPA 2 · DIAGNOSTICAR E TRATAR */
    // a causa de cada mancha e a carga certa (produtos FICTÍCIOS do jogo; o alarme falso não leva carga nenhuma)
    CAUSAS: {
      praga: { nome: 'Praga', carga: 'inseticida' },
      daninha: { nome: 'Planta daninha', carga: 'herbicida' },
      seca: { nome: 'Falta de água', carga: 'agua' },
      nutriente: { nome: 'Falta de nutriente', carga: 'fertilizante' },
      alarme: { nome: 'Alarme falso', carga: null },
    },
    CARGAS: [
      { id: 'inseticida', nome: 'Inseticida' }, { id: 'herbicida', nome: 'Herbicida' }, { id: 'agua', nome: 'Água' },
      { id: 'fertilizante', nome: 'Fertilizante líquido' }, { id: null, nome: 'Nenhuma carga' },
    ],
    APLICAR: {
      VAZAO: 11,                      // unidades do tanque por segundo liberando (o tanque da missão: MISSOES[].tanque)
      RAIO: [0, 9, 14, 21],           // px: o raio do jato no chão em cada altura (alto = largo e menos preciso)
      QUEDA: [0, 0.45, 0.9, 1.4],     // s: o tempo de queda das gotas (× o vento × DERIVA = quanto a nuvem anda)
      DOSE: 1,                        // dose que trata um quadradinho (VAZAO × segundos / área do jato vira dose)
      TRATADA: 0.7,                   // fração da mancha com dose para ela contar como tratada
      COLMEIA: 26,                    // px: produto caindo a menos disto da colmeia irrita as abelhas
      AVISO: 1.6,                     // s entre dois avisos de deriva (abelha, vizinho)
      RECARGA: 1.4,                   // s da recarga do tanque na base
      CONCLUIR: 8,                    // s até o botão "Concluir" aparecer (aparece antes se todas as manchas foram resolvidas)
      RESPOSTA: 1.1,                  // s que o ✓ / ✗ da escolha fica na tela antes de seguir
    },
    PESO: { diagnostico: 30, carga: 25, precisao: 25, economia: 20 },
    ESTRELAS: [0.5, 0.75, 0.9],
    PERDE: { abelha: 0.12, vizinho: 0.08, borda: 0.4 },   // cada deriva tira isto da precisão (fração); o desperdício até "borda" é perdoado
    /* ---------------- a REAÇÃO (o mesmo motor do cachorro, do cavalo e da lavoura: Vet.Reacao) */
    REACAO: {
      SUAVIZA: 0.1, PRESSA: { peso: 0, max: 0 }, DESVIO: { peso: 0, max: 0 },
      ALIVIO: 26, ESPERA: 0.5,
      SOBE: [0, 20, 50, 84], DESCE: [0, 8, 28, 0],
      MINIMO: [0, 0.9, 0.8, 0],
      SAIDA: 0.25, DESCANSO: 2,
      PANICO: { estoura: 0.12, segura: 0.45, patinha: 1.1, volta: 1.4, encaixa: 1.7, disfarca: 2.2, espia: 2.4, fim: 2.8 },
    },
    ANIMAIS: {
      VACA: { PERTO: [0, 60, 40, 0], SOBE: 55, DESCE: 18 },    // px por altura (BAIXA assusta de longe; ALTA não assusta)
      AVE: { VEL: 46, RAIO: 11, ALTURA: 2, INTERVALO: [7, 12] },// a ave cruza na altura MÉDIA (bate se o drone estiver nela)
    },
  };
})();
