/* Trivento Experience — AGRONOMIA · CONFIGURAÇÃO (DL.Agro.CFG): todos os números de ajuste da fase 1 (inseticidas) num lugar só.
   Os níveis de ação e as doses são DIDÁTICOS: CONFERIR COM O PROFESSOR (ver MOODBOARD.md, item 9). */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {}), Agro = (DL.Agro = DL.Agro || {});
  Agro.CFG = {
    ID: 'agro_drone',             // o mesmo ranking de sempre (fase 1 + drone, até 800); a fase 1 vale até 300
    TELA: { teto: 560 },
    PAUSA_ETAPA: 3.4, PULA: 0.8,  // o respiro entre as etapas, com a curiosidade (um toque pula, depois de PULA segundos)
    AJUSTE: () => /^(127\.0\.0\.1|localhost)$/.test(location.hostname) || location.protocol === 'file:',
    ANIM_FPS: 12,                 // os bichos e as plantas se mexem a 12 quadros por segundo (o jogo segue a 60)
    TRANSICAO: { fim: 1.7 },      // segundos: da escolha do talhão ao primeiro gesto (a câmera desce sobre a lavoura)
    ABELHAS: { inicio: 100 },     // a barra "abelhas felizes" (como o conforto do cachorro)
    CHANCE_ESPERAR: 0.34,         // em ~1 de cada 3 rodadas a praga está ABAIXO do nível de ação: o certo é não aplicar
    /* ---------------- O SISTEMA DE REAÇÃO (o mesmo de reacao.js): quem reage são as abelhas e as joaninhas */
    REACAO: {
      SUAVIZA: 0.09,
      PRESSA: { peso: 80, max: 3.5 },
      DESVIO: { peso: 45, max: 3 },
      ALIVIO: 26, ESPERA: 0.3,
      SOBE: [0, 18, 48, 84], DESCE: [0, 7, 28, 0],
      MINIMO: [0, 1.3, 1.2, 0],
      SAIDA: 0.35, DESCANSO: 1.6,
      // a cena do pânico, em segundos: estoura, segura (~400 ms no auge), fogem, voltam, se ajeitam, disfarçam
      PANICO: { estoura: 0.12, segura: 0.52, patinha: 1.15, volta: 1.45, encaixa: 1.8, disfarca: 2.35, espia: 2.6, fim: 3.1 },
      ABELHAS: [0, 4, 12, 26],                    // quanto cada nível tira das "abelhas felizes"
      // os trancos de uma vez (somados à tensão, 0 a 100)
      TRANCO: { inimigo: 34, produtoErrado: 70, deriva: 22, dose: 40, semEPI: 30, decisao: 55, pressa: 18, banho: 46, parado: 12 },
      SENTE: { folga: 0.25 },                    // a barra fora da altura certa: até quanto é perdoado (fração de 50 cm)
    },
    /* ---------------- AMOSTRAR (o pano de batida) */
    AMOSTRAR: {
      SACUDIDAS: 3,               // quantas sacudidas soltam todos os bichos de uma moita
      VAI_VEM: 9,                 // px que o dedo anda para um lado antes de contar como uma sacudida
      QUEDA: 0.55,                // segundos da queda até o pano (com dois quiques)
      FOGE: 2.4,                  // px por segundo (× escala) que a lagarta anda no pano; se sair do pano, escapou
      MOSCA_SOBE: 1.4,            // segundos que a mosca-branca fica no ar antes de pousar no pano
      RAIO: 11,                   // px (× escala) do toque em volta do bicho
    },
    /* ---------------- ESCOLHER (o produto) */
    ESCOLHER: { quase: 0.7, ruim: 0.4, errado: 0.1 },   // a nota do produto que não é o ideal: ok sem problema / com problema / não pega a praga
    /* ---------------- PREPARAR (EPI, proveta e tanque). As doses são DIDÁTICAS (mL na proveta): CONFERIR COM O PROFESSOR */
    PREPARAR: {
      EPI_TEMPO: 30,              // segundos para vestir as 8 peças
      DOSE: { soja: [45, 55], milho: [60, 70], caupi: [25, 32] },   // a zona verde da proveta (mL)
      VAZAO: 15,                  // mL por segundo enquanto segura
      TANQUE: 6.5,                // segundos para o tanque encher de água
      METADE: [0.4, 0.62],        // a hora certa de pôr o produto: com o tanque pela metade de água
      PESO: { epi: 0.45, medir: 0.35, tanque: 0.2 },
      CALDA: 15,                  // L/ha da calda (vai para o tanque do drone): 15 na dose certa, de 10 a 20
    },
    /* ---------------- CONFERIR (dias depois + tríplice lavagem) */
    CONFERIR: { DIAS: 3, QUARTO: [0.2, 0.32], AGITA: 4, VAZAO: 0.22 },   // QUARTO: 1/4 do galão de água; VAZAO: galão por segundo
    /* ---------------- APLICAR (o pulverizador). Ajuste aqui: tudo o que a etapa mede vem destes números */
    APLICAR: {
      FAIXAS: 4,                  // quantas passadas cobrem o talhão (vai e volta)
      BICOS: 8,                   // bicos por faixa (cada um faz um leque)
      LINHAS: 60,                 // a grade de cobertura (linhas ao longo da passada)
      KMH: 90,                    // quantos km/h vale "uma passada inteira por segundo" (só para mostrar)
      VEL_BOA: 15, VEL_OK: [10, 20], VEL_MAX: 32,   // km/h: a velocidade certa, a faixa boa e o máximo
      ACELERA: 3,                 // quão rápido a máquina chega na velocidade pedida
      PUXA: 2.2,                  // o dedo à frente da máquina: cada 10% da passada pede PUXA × 10% por segundo
      ALTURA: { cm: 50, min: 30, max: 100, passo: 10, ok: [40, 60] },   // a barra: 50 cm acima das plantas é o ideal
      DERIVA: { k: 0.035, de: 3, max: 0.75, alcance: 0.06 },   // fração perdida = k × (vento − de) × altura²; alcance: px da tela por km/h por segundo (× largura)
      VENTO: { ideal: [3, 10], aviso: 1.2, rajadaCada: [6, 11], rajadaDura: [1.6, 2.6], onda: 1.6 },
      DOSE: { falha: 0.6, excesso: 1.9 },   // abaixo = falha; acima = excesso (desperdício e fitotoxidez)
      MANOBRA: 1.3,               // segundos para virar no fim da passada
      PRAGAS: 10, JOANINHAS: 3, ABELHAS: 3, RAIO_ABELHA: 0.09,   // quantos bichos no talhão; o raio em que a abelha sente o banho (× largura)
      COMBO: 10,                  // a passada é dividida em 10 trechos; cada trecho bom seguido soma 1 no combo
      PESO: { cobertura: 0.7, deriva: 1.2, combo: 0.1 },
    },
    /* ---------------- a nota da rodada (até 300 pontos) */
    PLACAR: { etapas: 170, abelhas: 60, decisao: 50, tempo: 20, tempoBom: 150, tempoRuim: 330, estrelas: [0, 150, 245] },
  };
})();
