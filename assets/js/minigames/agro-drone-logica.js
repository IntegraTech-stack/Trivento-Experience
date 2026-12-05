/* Trivento Experience — minigame de AGRONOMIA "Herbicida na medida" · LÓGICA (sem DOM: roda no Node para os testes).
   A interface fica em agro-drone.js.

   FASE 1 · formulação (3 rodadas). O jogador põe o produto no tanque (L) e escolhe a calda por hectare (L/ha):
     dose total ideal  = dose recomendada (L/ha) × área (ha)
     dose por hectare  = produto no tanque ÷ área
     calda total       = calda por hectare × área
     concentração (%)  = produto ÷ calda total × 100   (= dose por ha ÷ calda por ha × 100)
   A nota vem do desvio percentual entre o produto colocado e a dose total ideal (pontosDose).
   A 3ª rodada é a dos talhões da missão: a calda total dela (+10% de margem) vira o tanque do drone.

   FASE 2 · drone. O jogador voa sobre a fazenda e liga/desliga o bico. O bico gasta calda numa vazão
   constante (como um drone de verdade): voando reto na velocidade máxima sobre área nova, o gasto bate
   exatamente com a calda por hectare; parado ou repassando, desperdiça. Só os talhões da missão contam
   para a cobertura; o resto é penalidade.

   PONTUAÇÃO: Fase 1 (até 300) + Fase 2 cobertura e precisão (até 400) + bônus de tempo (até 100) = até 800.
   No ranking geral do jogo esse resultado vale até 300 (a conversão é feita em desafios.js / no banco).

   Doses: valores DIDÁTICOS, baseados em faixas típicas de bula. Revisar com um professor de Agronomia. */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});

  const C = {
    // fase 1
    PONTOS_RODADA: 100,
    AJUDA_MAX: 70,            // quem pede para ver a resposta faz no máximo 70 na rodada
    CALDA_MIN: 10, CALDA_MAX: 20,   // faixa de calda para drone (L/ha)
    MARGEM_TANQUE: 0.25,      // o tanque leva a calda dos talhões + 25% para manobras
    // fase 2 (medidas em pixels do mapa: 1 ha = quadrado de 30 × 30 px)
    LARGURA: 480, ALTURA: 300, U: 30, PX_HA: 900, CEL: 3,
    RAIO: 7.5,                // meia faixa de aplicação (faixa = 15 px = meia quadra de 1 ha)
    VEL: 75,                  // velocidade máxima do drone (px/s)
    INICIO: [210, 262],       // heliponto da sede
    COBERTURA_META: 0.95,
    TEMPO_MAX: 90, TEMPO_BOM: 35,
    PTS_COBERTURA: 300, PTS_PRECISAO: 100, PTS_TEMPO: 100,
    PEN_FORA: 2,              // por % da área da missão pulverizada fora dos talhões
    PEN_APP: 4,               // idem, sobre o córrego / mata ciliar (APP)
    PEN_NAO_SOLICITADO: 3,    // idem, em talhão que não estava na missão
    PEN_DESPERDICIO: 1,       // por % do tanque gasto repassando ou parado com o bico ligado
    PEN_SEM_CALDA: 20,
    SOBRA_TOLERADA: 35, PEN_SOBRA_MAX: 20,   // sobra acima de 35% do tanque: −1 por ponto percentual (até −20)
    FLUXO_MIN: 0.3,           // o bico acompanha a velocidade, mas parado ainda solta 30% da vazão
    BRUTO_MAX: 800,
  };

  /* ================================================================ fase 1 */
  const RODADAS = [
    { cultura: 'Soja', alvo: 'capim-marmelada', produto: 'Glifosato 480 g/L', doseHa: 2.0, min: 1.5, max: 3.0, areas: [10, 12, 15, 18],
      nota: 'O glifosato é absorvido pelas folhas e controla gramíneas como o capim-marmelada na soja.' },
    { cultura: 'Milho', alvo: 'corda-de-viola', produto: 'Atrazina 500 g/L', doseHa: 4.0, min: 3.0, max: 5.0, areas: [6, 8, 9, 11],
      nota: 'A atrazina controla folhas largas, como a corda-de-viola, sem prejudicar o milho na dose certa.' },
    { cultura: 'Pastagem', alvo: 'picão-preto', produto: '2,4-D 806 g/L', doseHa: 1.5, min: 1.0, max: 2.0, missao: true,
      nota: 'O 2,4-D controla folhas largas como o picão-preto e preserva o capim do pasto.' },
  ];

  const arred = (v, casas) => { const k = Math.pow(10, casas == null ? 2 : casas); return Math.round(v * k) / k; };

  function formulacao({ produtoL, caldaHa, area }) {
    const caldaTotal = caldaHa * area;
    return {
      doseHa: area > 0 ? produtoL / area : 0,
      caldaTotal,
      concentracao: caldaTotal > 0 ? (produtoL / caldaTotal) * 100 : 0,
    };
  }
  const doseIdeal = (rodada) => arred(rodada.doseHa * rodada.area);
  const desvioPct = (produtoL, ideal) => (ideal > 0 ? ((produtoL - ideal) / ideal) * 100 : 100);

  // 100 na dose exata · 80 com 5% de desvio · cai até 0 em 30% (para mais ou para menos)
  function pontosDose(desvio) {
    const d = Math.abs(desvio);
    if (!Number.isFinite(d)) return 0;
    if (d <= 5) return Math.round(100 - 4 * d);
    if (d < 30) return Math.max(0, Math.round(80 - 3.2 * (d - 5)));
    return 0;
  }

  // 'abaixo' do mínimo da bula · 'acima' do máximo · 'ok'
  function avisoDose(rodada, doseHa) {
    if (doseHa < rodada.min - 1e-9) return 'abaixo';
    if (doseHa > rodada.max + 1e-9) return 'acima';
    return 'ok';
  }
  const avisoCalda = (caldaHa) => (caldaHa < C.CALDA_MIN ? 'baixa' : caldaHa > C.CALDA_MAX ? 'alta' : 'ok');

  function avaliarRodada(rodada, { produtoL, caldaHa, ajuda }) {
    const ideal = doseIdeal(rodada);
    const f = formulacao({ produtoL, caldaHa, area: rodada.area });
    const desvio = desvioPct(produtoL, ideal);
    let pontos = pontosDose(desvio);
    if (ajuda) pontos = Math.min(pontos, C.AJUDA_MAX);
    return { ideal, desvio, pontos, aviso: avisoDose(rodada, f.doseHa), calda: avisoCalda(caldaHa), formulacao: f };
  }

  /* ================================================================ mapa da fazenda (fase 2) */
  // talhões em quadras de 1 ha (30 px). Área = w × h hectares.
  const TALHOES = [
    { id: 'A', cultura: 'soja', x: 1, y: 1, w: 4, h: 3 },
    { id: 'B', cultura: 'milho', x: 6, y: 1, w: 3, h: 2 },
    { id: 'C', cultura: 'pastagem', x: 10, y: 1, w: 2, h: 3 },
    { id: 'D', cultura: 'pastagem', x: 1, y: 5, w: 3, h: 3 },
    { id: 'E', cultura: 'soja', x: 5, y: 5, w: 4, h: 2 },
    { id: 'F', cultura: 'pastagem', x: 10, y: 5, w: 2, h: 4 },
  ].map((t) => Object.assign(t, { ha: t.w * t.h, px: t.x * C.U, py: t.y * C.U, pw: t.w * C.U, ph: t.h * C.U }));
  const ESTRADA = { y0: 126, y1: 144, x1: 372 };
  const APP_X = 380;   // daqui para a direita: córrego e mata ciliar (área de preservação)
  const MISSOES = [['C', 'F'], ['C', 'D'], ['D', 'F']];
  const talhao = (id) => TALHOES.find((t) => t.id === id);
  const areaMissao = (alvos) => alvos.reduce((s, id) => s + talhao(id).ha, 0);

  // 0 fora (estrada, grama, sede) · 1 APP · 2 talhão fora da missão · 3 talhão da missão
  function classeEm(x, y, alvos) {
    for (const t of TALHOES) {
      if (x >= t.px && x < t.px + t.pw && y >= t.py && y < t.py + t.ph) return alvos.includes(t.id) ? 3 : 2;
    }
    return x >= APP_X ? 1 : 0;
  }

  /* ================================================================ partida */
  function rngPadrao() { return Math.random(); }
  const sortear = (lista, rng) => lista[Math.floor(rng() * lista.length) % lista.length];

  // monta as 3 rodadas (áreas sorteadas) e a missão do drone (a 3ª rodada usa a área dos talhões da missão)
  function montarPartida(rng) {
    rng = rng || rngPadrao;
    const alvos = sortear(MISSOES, rng).slice();
    const rodadas = RODADAS.map((r) => Object.assign({}, r, { area: r.missao ? areaMissao(alvos) : sortear(r.areas, rng) }));
    if (rodadas[2]) rodadas[2].talhoes = alvos;
    return { rodadas, missao: { alvos, areaHa: areaMissao(alvos) } };
  }

  const tanqueDaMissao = (caldaHa, areaHa) => arred(caldaHa * areaHa * (1 + C.MARGEM_TANQUE), 1);

  /* ================================================================ simulação do voo */
  function criarMissao({ alvos, caldaHa, tanqueL }) {
    const GW = C.LARGURA / C.CEL, GH = C.ALTURA / C.CEL, N = GW * GH;
    const classe = new Uint8Array(N), marcado = new Uint8Array(N);
    const totalAlvo = {};
    let celAlvo = 0;
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const k = j * GW + i, cx = (i + 0.5) * C.CEL, cy = (j + 0.5) * C.CEL;
      classe[k] = classeEm(cx, cy, alvos);
      if (classe[k] === 3) {
        celAlvo++;
        const t = TALHOES.find((tt) => cx >= tt.px && cx < tt.px + tt.pw && cy >= tt.py && cy < tt.py + tt.ph);
        totalAlvo[t.id] = (totalAlvo[t.id] || 0) + 1;
      }
    }
    const areaHa = areaMissao(alvos);
    const tanque0 = tanqueL != null ? tanqueL : tanqueDaMissao(caldaHa, areaHa);
    const litrosCel = (caldaHa * C.CEL * C.CEL) / C.PX_HA;
    const vazao = (caldaHa * 2 * C.RAIO * C.VEL) / C.PX_HA;   // L/s com o bico ligado na velocidade máxima
    const conta = [0, 0, 0, 0];                                 // células pulverizadas por classe
    const feitoAlvo = {};

    const s = {
      alvos: alvos.slice(), caldaHa, areaHa, GW, GH, classe, marcado, vazao,
      x: C.INICIO[0], y: C.INICIO[1], vx: 0, vy: 0,
      bico: false, tempo: 0, tanque: tanque0, tanque0, consumido: 0, fim: null,
      cobertura: () => (celAlvo ? conta[3] / celAlvo : 0),
      coberturaTalhao: (id) => (totalAlvo[id] ? (feitoAlvo[id] || 0) / totalAlvo[id] : 0),
      ligar(v) { if (!s.fim) s.bico = v == null ? !s.bico : !!v; if (s.tanque <= 0) s.bico = false; return s.bico; },
      encerrar(motivo) { if (!s.fim) { s.fim = motivo || 'encerrou'; s.bico = false; } },
      // dir: { x, y } entre -1 e 1 (teclado ou toque). Devolve as células novas deste passo, por classe.
      passo(dt, dir) {
        const novas = [];
        if (s.fim) return novas;
        dt = Math.max(0, Math.min(dt, 0.1));
        let dx = (dir && dir.x) || 0, dy = (dir && dir.y) || 0;
        const len = Math.hypot(dx, dy);
        if (len > 1) { dx /= len; dy /= len; }
        // controle fácil: a velocidade segue a direção quase na hora (leve suavização)
        const k = Math.min(1, dt * 14);
        s.vx += (dx * C.VEL - s.vx) * k;
        s.vy += (dy * C.VEL - s.vy) * k;
        const x0 = s.x, y0 = s.y;
        s.x = Math.max(4, Math.min(C.LARGURA - 4, s.x + s.vx * dt));
        s.y = Math.max(4, Math.min(C.ALTURA - 4, s.y + s.vy * dt));
        if (s.bico && s.tanque > 0) {
          // como nos drones agrícolas, a vazão acompanha a velocidade (mantém a calda por hectare)
          const ritmo = Math.max(C.FLUXO_MIN, Math.min(1, Math.hypot(s.x - x0, s.y - y0) / (C.VEL * dt || 1)));
          const gasto = Math.min(s.tanque, s.vazao * ritmo * dt);
          s.tanque -= gasto; s.consumido += gasto;
          pulverizarTrecho(x0, y0, s.x, s.y, novas);
          if (s.tanque <= 1e-9) { s.tanque = 0; s.bico = false; }
        }
        s.tempo = Math.min(C.TEMPO_MAX, s.tempo + dt);
        if (s.cobertura() >= C.COBERTURA_META) s.encerrar('meta');
        else if (s.tempo >= C.TEMPO_MAX) s.encerrar('tempo');
        else if (s.tanque <= 0) s.encerrar('calda');
        return novas;
      },
      estatisticas() {
        const marcadas = conta[0] + conta[1] + conta[2] + conta[3];
        return {
          cobertura: s.cobertura(), celAlvo, conta: conta.slice(), fim: s.fim, tempo: s.tempo,
          tanque0: s.tanque0, sobra: s.tanque, consumido: s.consumido,
          desperdicio: Math.max(0, s.consumido - marcadas * litrosCel),
        };
      },
    };

    function marcarCirculo(x, y, novas) {
      const r = C.RAIO, r2 = r * r;
      const i0 = Math.max(0, Math.floor((x - r) / C.CEL)), i1 = Math.min(GW - 1, Math.floor((x + r) / C.CEL));
      const j0 = Math.max(0, Math.floor((y - r) / C.CEL)), j1 = Math.min(GH - 1, Math.floor((y + r) / C.CEL));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const k = j * GW + i;
        if (marcado[k]) continue;
        const cx = (i + 0.5) * C.CEL - x, cy = (j + 0.5) * C.CEL - y;
        if (cx * cx + cy * cy > r2) continue;
        marcado[k] = 1;
        conta[classe[k]]++;
        if (classe[k] === 3) {
          const px = (i + 0.5) * C.CEL, py = (j + 0.5) * C.CEL;
          const t = TALHOES.find((tt) => px >= tt.px && px < tt.px + tt.pw && py >= tt.py && py < tt.py + tt.ph);
          feitoAlvo[t.id] = (feitoAlvo[t.id] || 0) + 1;
        }
        novas.push(k);
      }
    }
    function pulverizarTrecho(x0, y0, x1, y1, novas) {
      const passos = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (C.CEL * 0.75)));
      for (let p = 1; p <= passos; p++) marcarCirculo(x0 + ((x1 - x0) * p) / passos, y0 + ((y1 - y0) * p) / passos, novas);
    }
    return s;
  }

  /* ================================================================ pontuação da fase 2 e final */
  function pontosFase2(st) {
    const cob = st.cobertura;
    const fator = Math.min(1, cob / C.COBERTURA_META);
    const cobertura = Math.round(C.PTS_COBERTURA * fator);
    const pct = (cel) => (st.celAlvo ? (cel / st.celAlvo) * 100 : 0);
    const penalidades = [];
    const pen = (id, texto, valor) => { const v = Math.round(valor); if (v >= 1) penalidades.push({ id, texto, pontos: v }); };
    pen('fora', 'Pulverizou fora dos talhões', C.PEN_FORA * pct(st.conta[0]));
    pen('app', 'Pulverizou sobre o córrego (APP)', C.PEN_APP * pct(st.conta[1]));
    pen('nao-solicitado', 'Pulverizou talhão fora da missão', C.PEN_NAO_SOLICITADO * pct(st.conta[2]));
    pen('desperdicio', 'Desperdiçou calda (parado ou repassando)', st.tanque0 ? C.PEN_DESPERDICIO * (st.desperdicio / st.tanque0) * 100 : 0);
    if (st.fim === 'calda' && cob < C.COBERTURA_META) pen('sem-calda', 'A calda acabou antes de terminar', C.PEN_SEM_CALDA);
    const sobraPct = st.tanque0 ? (st.sobra / st.tanque0) * 100 : 0;
    if (sobraPct > C.SOBRA_TOLERADA) pen('sobra', 'Sobrou muita calda no tanque', Math.min(C.PEN_SOBRA_MAX, sobraPct - C.SOBRA_TOLERADA));
    const descontos = penalidades.reduce((s, p) => s + p.pontos, 0);
    const precisaoBase = Math.round(C.PTS_PRECISAO * fator);   // sem cobertura não há precisão a premiar
    const precisao = Math.max(0, precisaoBase - descontos);
    return { cobertura, coberturaPct: cob, precisaoBase, precisao, penalidades, descontos, total: cobertura + precisao, completa: cob >= C.COBERTURA_META };
  }

  // quanto menor o tempo, maior o bônus · só vale se a missão foi concluída (cobertura ≥ meta)
  function bonusTempo(tempo, completa) {
    if (!completa) return 0;
    const f = (C.TEMPO_MAX - tempo) / (C.TEMPO_MAX - C.TEMPO_BOM);
    return Math.round(C.PTS_TEMPO * Math.max(0, Math.min(1, f)));
  }

  function pontuacaoFinal({ rodadas, fase2, tempo }) {
    const fase1 = rodadas.reduce((s, r) => s + (r.pontos || 0), 0);
    const bonus = bonusTempo(tempo, fase2.completa);
    const total = Math.max(0, Math.min(C.BRUTO_MAX, fase1 + fase2.total + bonus));
    // o tempo só entra no ranking (desempate) quando a missão foi concluída; senão fica sem tempo
    return { fase1, fase2: fase2.total, bonus, total, tempo: fase2.completa ? arred(tempo, 1) : null };
  }

  DL.AgroDrone = {
    C, RODADAS, TALHOES, ESTRADA, APP_X, MISSOES,
    formulacao, doseIdeal, desvioPct, pontosDose, avisoDose, avisoCalda, avaliarRodada,
    talhao, areaMissao, classeEm, montarPartida, tanqueDaMissao, criarMissao,
    pontosFase2, bonusTempo, pontuacaoFinal, arred,
  };
})();
