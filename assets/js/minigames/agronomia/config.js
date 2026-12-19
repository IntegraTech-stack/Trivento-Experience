/* Trivento Experience — AGRONOMIA · CONFIGURAÇÃO (DL.Agro.CFG): todos os números de ajuste da fase 1 (inseticidas) num lugar só.
   As doses e as zonas são DIDÁTICAS (medidas fictícias): CONFERIR COM O PROFESSOR. */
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
    /* ================ AS 2 ETAPAS: identificar → combater */
    /* ---------------- ETAPA 1 · IDENTIFICAR: a lavoura cheia, os bichos andando; tocar só nas pragas */
    IDENTIFICAR: {
      // por plantação (dificuldade subindo): segundos, quantas pragas no total, quantas ao mesmo tempo, quantos amigos,
      // a velocidade (× a base de cada bicho) e quanto tempo uma praga fica antes de ir embora (s)
      soja: { tempo: 75, pragas: 10, juntas: 4, amigos: 4, vel: 0.85, fica: [14, 20] },
      milho: { tempo: 85, pragas: 12, juntas: 5, amigos: 4, vel: 1, fica: [12, 17] },
      caupi: { tempo: 95, pragas: 14, juntas: 6, amigos: 5, vel: 1.15, fica: [10, 15] },
      PRINCIPAL: 0.5,             // fração das pragas que é a praga principal da plantação
      ESCONDE: [0.8, 2.4],        // segundos que um bicho que nasce embaixo da folha leva para sair
      RAIO: 4,                    // px a mais em volta do bicho para o toque pegar (o raio é metade do tamanho + isto)
      DEDO: 22,                   // px de tela no mínimo para o raio do toque (44 px de dedo / 2), dividido pela escala
      PONTOS: { praga: 10, principal: 15, amigo: -15, escapou: -8, comboMax: 5, comboDura: 3.5 },
      FICHA: 4.5,                 // segundos que a ficha da praga principal fica na tela
      LEGENDA: 5.5,               // segundos que a legenda (pragas × amigos) fica embaixo, no começo
      ESTRELAS: [0.5, 0.75, 0.92],// precisão para 1, 2 e 3 estrelas
    },
    /* ---------------- ETAPA 2 · COMBATER: produto → EPI → medir → trator (4 momentos, sem telas no meio) */
    COMBATER: {
      FAIXA_TITULO: 1.6,          // segundos da faixinha "2/4 · Vestir o EPI" quando o momento troca
      DESLIZA: 0.4,               // segundos da passagem de um momento para o outro (a cena desliza)
      PESO: { produto: 40, epi: 40, medir: 40, trator: 120 },   // quanto cada momento vale (soma 240 = precisão 1)
      PRODUTO: { erro: 20, fala: 2.4 },                         // cada escolha errada tira isto; o bicho/planta fica falando 2,4 s
      EPI: { tempo: 14, recusa: 6 },                            // segundos para vestir as 6 peças (depois disso vale menos); cada "ir sem EPI" tira 6
      // MEDIR: a zona verde da proveta (fração de 0 a 1 = 0 a 10 medidas FICTÍCIAS), mais estreita a cada plantação. CONFERIR COM O PROFESSOR
      MEDIR: { soja: [0.44, 0.58], milho: [0.6, 0.71], caupi: [0.28, 0.37], VAZAO: [0.1, 0.46], RAMPA: 1.4, PINGA: 0.02, ESPERA: 0.5, erro: 12 },
      // TRATOR: o talhão (faixas de FAIXA px, comprimento em px), a calda que sobra além do necessário (fração),
      // quantas abelhas visitam a borda e os obstáculos dentro da lavoura
      TRATOR: {
        soja: { faixas: 3, comp: 300, sobra: 0.18, abelhas: 1, pedras: 1, pocas: 1, tocos: 0 },
        milho: { faixas: 4, comp: 320, sobra: 0.14, abelhas: 2, pedras: 2, pocas: 1, tocos: 1 },
        caupi: { faixas: 4, comp: 340, sobra: 0.11, abelhas: 3, pedras: 2, pocas: 2, tocos: 2 },
        FAIXA: 60,                // px: a barra aberta cobre 61 px (Lavoura.BARRA × 2 + 1)
        MARGEM: 46,               // px de carreador (a estrada de terra) em volta do talhão, até a cerca
        CELULA: 5,                // px de cada quadradinho da conta da cobertura
        VEL: 46, VIRA: 2.6, ACELERA: 3.2,   // px/s, rad/s, quão rápido chega na velocidade
        POCA: 0.45,               // × a velocidade dentro da poça
        CORPO: 10,                // raio do trator para bater (px)
        REPETE: 1.4,              // um quadradinho pulverizado de novo depois disto (s) conta como sobreposição
        PRONTO: 0.99,             // cobertura que termina sozinha
        TERMINA: [0.85, 100],     // o botão "Terminar" aparece com esta cobertura ou depois destes segundos
        SOBRE_OK: 0.07,           // sobreposição perdoada (as bordas das passadas sempre encostam um pouco)
        PERDE: { sobre: 3, abelha: 14, batida: 5 },   // quanto cada coisa tira do trator: × fração sobreposta acima da perdoada × peso; por abelha; por batida
        ABELHA_RAIO: 14, ABELHA_PERTO: 46, ABELHA_SUSTO: 30,   // px: a barra pega a abelha; o trator perto assusta (tensão por segundo)
      },
      CALDA: 15,                  // L/ha da calda que vai para o tanque do drone: 15 com a dose no meio da zona verde (de 12 a 18)
      ESTRELAS: [0.5, 0.75, 0.9],
    },
    /* ---------------- A TELA FINAL: pontos (de 300) para 1, 2 e 3 estrelas */
    FINAL: { ESTRELAS: [120, 190, 250] },
    /* ---------------- A REAÇÃO DE CADA BICHO (o mesmo motor do cachorro e do cavalo: Vet.Reacao, tensão 0–100 → nível 0 a 3)
       0 tranquilo · 1 desconfiado (para e olha) · 2 assustado (estica e achata, corre) · 3 pânico (foge voando ou correndo) */
    BICHO: {
      SUAVIZA: 0.1, PRESSA: { peso: 0, max: 0 }, DESVIO: { peso: 0, max: 0 },
      ALIVIO: 32, ESPERA: 0.35,
      SOBE: [0, 22, 52, 84], DESCE: [0, 9, 30, 0],
      MINIMO: [0, 0.7, 0.6, 0],
      SAIDA: 0.25, DESCANSO: 1.4,
      PANICO: { estoura: 0.1, segura: 0.4, patinha: 1.1, volta: 1.4, encaixa: 1.7, disfarca: 2.1, espia: 2.3, fim: 2.7 },
      // os sustos (somados à tensão): o cursor perto (por segundo), um toque no vazio perto, pegar um vizinho, ser tocado (amigo)
      PERTO: 34, PERTO_RAIO: 22, VAZIO: 40, VAZIO_RAIO: 34, VIZINHO: 26, VIZINHO_RAIO: 26, TOCADO: 100,
      CORRE: [1, 1, 1.7, 2.4],    // × a velocidade em cada nível
    },
  };
})();
