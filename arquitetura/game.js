/* Trivento Experience — minigame de ARQUITETURA "PROJETO NO LOTE".

   No padrão dos minigames (módulo comum ui-minigame.js, DL.MG), como o "Caça ao Phishing": a mesma janela de pixel
   art, a barra do topo com o placar e o "Sair", os botões, o cartão "Entendi", o resultado e as figurinhas.
   Os cômodos e as fases ficam em fases.js (DL.ArqLoteDados), para pôr mais depois.

   Como se joga: o lote é visto de cima, numa grade (1 quadradinho = 1 m). O jogador ARRASTA os cômodos da lista para
   dentro do lote (mouse ou dedo), gira com R (ou o botão "Girar"), troca o tamanho com + e - e tira com Delete (ou
   arrastando de volta para a lista). Em "Entregar projeto" vem a nota de 0 a 100:
     Iluminação 20 · Ventilação 20 · Circulação 20 · Legislação (recuos e ocupação) 20 · Custo 20
   e um cartão para cada regra quebrada, com o cômodo piscando em vermelho na planta.

   As regras (as mesmas contas da nota, em avaliar()):
     · recuos: nas faixas listradas (frente, laterais, fundo) não se constrói
     · taxa de ocupação: a área construída não passa do máximo da fase
     · janela: sala, quartos (e salas de aula, consultórios...) precisam de uma parede para fora. Parede encostada
       em outro cômodo não tem janela; parede na DIVISA do lote (recuo 0, sem rua) também não
     · sol: quarto com janela para o leste (sol da manhã) ganha; sala só para o oeste (sol forte da tarde) perde um pouco
     · circulação: a porta da frente (a seta) dá num corredor, na sala ou na recepção; cada cômodo precisa encostar
       num corredor/sala ligado à entrada (o banheiro também pode abrir para um quarto: suíte)
     · banheiro não abre para a cozinha (se ele só encosta na cozinha, a porta dele seria lá)
     · acessibilidade (fases 4 e 5): corredor com pelo menos 2 m e o banheiro acessível perto da entrada
     · orçamento: área × custo do m² de cada cômodo

   Aberto por DL.Minigames.arq_lote.abrir(game) (o totem da Sala 1) ou pela página arquitetura/index.html. */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {}), MG = DL.MG, { TIPOS, FASES } = DL.ArqLoteDados;
  const ID = 'arq_lote', TITULO = 'Projeto no Lote';
  const COR = MG.COR, R = MG.R, escreve = MG.escreve, larg = MG.larg, ALT = MG.ALT_BARRA, U = MG.U;
  const Px = () => DL.Bio && DL.Bio.Px;
  const calmo = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // a fonte de pixels do jogo não tem o "²" (m²): ele entra aqui enquanto a página roda (só o desenho, 6 px de
  // largura como as outras letras). Nada muda no arquivo da fonte.
  (function () {
    const F = DL.MapaBrasil && DL.MapaBrasil.fonte;
    if (!F || F.comQuadrado) return;
    const Q = ['###..', '..#..', '###..', '#....', '###..', '.....', '.....'], orig = F.texto;
    F.texto = function (g, s, x, y, cor, tam) {
      s = String(s);
      if ((tam == null ? 1 : tam) !== 1 || s.indexOf('²') < 0) return orig(g, s, x, y, cor, tam);
      const partes = s.split('²');
      partes.forEach((pt, i) => {
        if (pt) x = orig(g, pt, x, y, cor, 1);
        if (i < partes.length - 1) { g.fillStyle = cor; Q.forEach((r, j) => { for (let k = 0; k < 5; k++) if (r[k] === '#') g.fillRect(x + k, y + j, 1, 1); }); x += 6; }
      });
      return x;
    };
    F.comQuadrado = true;
  })();
  const reais = (v) => 'R$ ' + Math.round(v).toLocaleString('pt-BR');

  /* ================================================================ as REGRAS (puras: dá para testar sem tela) */
  const LADOS = ['cima', 'direita', 'baixo', 'esquerda'], CARD = ['N', 'L', 'S', 'O'];
  const NOME_CARD = { N: 'norte', L: 'leste', S: 'sul', O: 'oeste' };
  const OPOSTO = { cima: 'baixo', baixo: 'cima', direita: 'esquerda', esquerda: 'direita' };
  // o lado do céu (N, L, S, O) para onde um lado da tela aponta
  const cardinal = (lado, norte) => CARD[(LADOS.indexOf(lado) - LADOS.indexOf(norte) + 4) % 4];
  function recuoDe(fase, lado) {
    if (fase.ruas.includes(lado)) return fase.recuo.frente;
    return lado === OPOSTO[fase.ruas[0]] ? fase.recuo.fundo : fase.recuo.lateral;
  }
  function geometria(fase) {
    const W = fase.lote.w, H = fase.lote.h, rec = {};
    for (const l of LADOS) rec[l] = recuoDe(fase, l);
    const area = { x0: rec.esquerda, y0: rec.cima, x1: W - rec.direita, y1: H - rec.baixo };
    const e = fase.entrada;
    const ent = e.lado === 'baixo' ? [e.pos, area.y1 - 1] : e.lado === 'cima' ? [e.pos, area.y0] : e.lado === 'direita' ? [area.x1 - 1, e.pos] : [area.x0, e.pos];
    return { W, H, rec, area, ent };
  }
  const dims = (p) => { const [a, b] = TIPOS[p.tipo].tamanhos[p.tam]; return p.rot ? [b, a] : [a, b]; };
  const posta = (p) => p.x != null;
  function contem(p, x, y) { const [w, h] = dims(p); return x >= p.x && y >= p.y && x < p.x + w && y < p.y + h; }
  function celulas(p) { const [w, h] = dims(p), out = []; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) out.push([p.x + i, p.y + j]); return out; }
  function mapaDe(pecas, exceto) { const m = new Map(); for (const p of pecas) if (posta(p) && p !== exceto) for (const [x, y] of celulas(p)) m.set(x + ',' + y, p); return m; }
  // cabe ali? (dentro do lote e sem encostar por cima de outro cômodo)
  function cabe(fase, pecas, p, x, y, w, h) {
    if (x < 0 || y < 0 || x + w > fase.lote.w || y + h > fase.lote.h) return false;
    const m = mapaDe(pecas, p);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (m.has((x + i) + ',' + (y + j))) return false;
    return true;
  }
  function noRecuo(G, p) { const [w, h] = dims(p); return p.x < G.area.x0 || p.y < G.area.y0 || p.x + w > G.area.x1 || p.y + h > G.area.y1; }
  // as células logo do lado de fora de um lado do cômodo
  function borda(p, lado) {
    const [w, h] = dims(p), out = [];
    if (lado === 'cima') for (let i = 0; i < w; i++) out.push([p.x + i, p.y - 1]);
    if (lado === 'baixo') for (let i = 0; i < w; i++) out.push([p.x + i, p.y + h]);
    if (lado === 'esquerda') for (let j = 0; j < h; j++) out.push([p.x - 1, p.y + j]);
    if (lado === 'direita') for (let j = 0; j < h; j++) out.push([p.x + w, p.y + j]);
    return out;
  }
  // as janelas de um cômodo: os lados com pelo menos 1 m livre para fora (não vale parede na divisa sem rua)
  function janelasDe(fase, mapa, p) {
    const janelas = [], divisa = [];
    for (const lado of LADOS) {
      const cs = borda(p, lado), dentro = cs.filter(([x, y]) => x >= 0 && y >= 0 && x < fase.lote.w && y < fase.lote.h);
      const livre = dentro.filter(([x, y]) => !mapa.has(x + ',' + y));
      if (livre.length) janelas.push({ lado, livre });
      else if (!dentro.length) { if (fase.ruas.includes(lado)) janelas.push({ lado, livre: cs }); else divisa.push(lado); }
    }
    return { janelas, divisa };
  }
  // os dois encostam (dividem uma parede)? devolve o trecho da parede em comum
  function parede(a, b) {
    const [aw, ah] = dims(a), [bw, bh] = dims(b);
    const sx = Math.min(a.x + aw, b.x + bw) - Math.max(a.x, b.x), sy = Math.min(a.y + ah, b.y + bh) - Math.max(a.y, b.y);
    if ((a.x + aw === b.x || b.x + bw === a.x) && sy > 0) { const x = a.x + aw === b.x ? b.x : a.x; return { x0: x, y0: Math.max(a.y, b.y), x1: x, y1: Math.max(a.y, b.y) + sy }; }
    if ((a.y + ah === b.y || b.y + bh === a.y) && sx > 0) { const y = a.y + ah === b.y ? b.y : a.y; return { x0: Math.max(a.x, b.x), y0: y, x1: Math.max(a.x, b.x) + sx, y1: y }; }
    return null;
  }
  // a circulação: quem está ligado à entrada e por qual porta
  function circulacao(fase, pecas) {
    const G = geometria(fase), ps = pecas.filter(posta);
    const entrada = ps.find((p) => contem(p, G.ent[0], G.ent[1])) || null;
    const alcance = new Set(), portas = new Map();
    if (entrada) {
      alcance.add(entrada);
      const fila = [entrada];
      while (fila.length) {
        const a = fila.shift();
        for (const b of ps) if (!alcance.has(b) && TIPOS[b.tipo].conecta && parede(a, b)) { alcance.add(b); portas.set(b, a); fila.push(b); }
      }
    }
    const ligado = new Set(alcance);
    for (const p of ps) {
      if (ligado.has(p)) continue;
      const c = [...alcance].find((q) => (TIPOS[q.tipo].conecta || q === entrada) && parede(p, q));
      if (c) { ligado.add(p); portas.set(p, c); }
    }
    // suíte: o banheiro pode abrir para um quarto ligado
    for (const p of ps) {
      if (ligado.has(p) || !TIPOS[p.tipo].molhado) continue;
      const q = ps.find((x) => x.tipo === 'quarto' && ligado.has(x) && parede(p, x));
      if (q) { ligado.add(p); portas.set(p, q); }
    }
    return { G, entrada, ligado, portas };
  }

  // a NOTA (0 a 100) e os problemas (cada um com os cômodos que piscam)
  function avaliar(fase, pecas) {
    const ps = pecas.filter(posta), mapa = mapaDe(ps), C = circulacao(fase, pecas), G = C.G;
    const problemas = [], dicas = [];
    const nomeDe = (p) => p.nome;
    const J = new Map(ps.map((p) => [p, janelasDe(fase, mapa, p)]));
    const cards = (p) => J.get(p).janelas.map((j) => cardinal(j.lado, fase.norte));
    // ---- iluminação e ventilação
    const perm = ps.filter((p) => TIPOS[p.tipo].permanencia);
    const comJanela = perm.filter((p) => J.get(p).janelas.length);
    for (const p of perm) if (!J.get(p).janelas.length) {
      const divisa = J.get(p).divisa.length > 0;
      problemas.push({ ids: [p.id], peso: 9, cat: 'iluminacao', titulo: 'SEM JANELA',
        texto: (divisa ? 'O cômodo "' + nomeDe(p) + '" só tem paredes encostadas em outros cômodos ou na divisa do lote (na divisa não pode ter janela). '
          : 'O cômodo "' + nomeDe(p) + '" não tem janela: todas as paredes encostam em outros cômodos. ') + 'Cômodo de permanência precisa de luz e ventilação natural.' });
    }
    const frac = (a, b) => (b ? a / b : 1);
    let ilum = 14 * frac(comJanela.length, perm.length);
    const comSol = perm.filter((p) => TIPOS[p.tipo].sol && TIPOS[p.tipo].sol.bom);
    if (comSol.length) {
      const bons = comSol.filter((p) => cards(p).some((c) => TIPOS[p.tipo].sol.bom.includes(c)));
      ilum += 6 * frac(bons.length, comSol.length);
      for (const p of comSol) if (!bons.includes(p)) {
        const lados = TIPOS[p.tipo].sol.bom.map((c) => NOME_CARD[c]).join(' ou ');
        dicas.push('"' + nomeDe(p) + '" sem janela para o ' + lados + (p.tipo === 'quarto' ? ': o sol da manhã é o melhor para acordar e secar a umidade.' : ': é a luz mais confortável para estudar, sem o sol forte da tarde.'));
      }
    } else ilum += 6;
    for (const p of ps) {
      const ruim = TIPOS[p.tipo].sol && TIPOS[p.tipo].sol.ruim;
      if (!ruim) continue;
      const cs = cards(p);
      if (cs.length && cs.every((c) => ruim.includes(c))) {
        ilum -= 3;
        problemas.push({ ids: [p.id], peso: 3, cat: 'iluminacao', titulo: 'SOL DA TARDE', texto: 'A janela do cômodo "' + nomeDe(p) + '" só dá para o oeste: o sol da tarde é forte e esquenta muito. Prefira outra face, ou pelo menos mais uma janela.' });
      }
    }
    const molhados = ps.filter((p) => TIPOS[p.tipo].molhado), cozinhas = ps.filter((p) => p.tipo === 'cozinha');
    let vent = 14 * frac(comJanela.length, perm.length);
    vent += 3 * frac(cozinhas.filter((p) => J.get(p).janelas.length).length, cozinhas.length);
    vent += 3 * frac(molhados.filter((p) => J.get(p).janelas.length).length, molhados.length);
    for (const p of molhados) if (!J.get(p).janelas.length) dicas.push('"' + nomeDe(p) + '" sem janela: vai precisar de exaustor. Com uma parede para fora ele ventila sozinho.');
    for (const p of cozinhas) if (!J.get(p).janelas.length) dicas.push('"' + nomeDe(p) + '" sem janela: a fumaça e o cheiro ficam presos.');
    // ---- circulação
    let circ = 20;
    if (!C.entrada) {
      circ = 0;
      problemas.push({ ids: [], peso: 10, cat: 'circulacao', titulo: 'SEM ENTRADA', texto: 'Nenhum cômodo está na porta da frente (a seta). A entrada precisa dar num corredor, na sala ou na recepção.' });
    } else {
      if (!TIPOS[C.entrada.tipo].conecta) {
        circ -= 5;
        problemas.push({ ids: [C.entrada.id], peso: 4, cat: 'circulacao', titulo: 'ENTRADA', texto: 'A porta da frente dá direto no cômodo "' + nomeDe(C.entrada) + '". O melhor é entrar por um corredor, pela sala ou pela recepção.' });
      }
      const soltos = ps.filter((p) => !C.ligado.has(p));
      circ -= 10 * soltos.length;
      for (const p of soltos) problemas.push({ ids: [p.id], peso: 8, cat: 'circulacao', titulo: 'SEM PASSAGEM', texto: 'O cômodo "' + nomeDe(p) + '" não se liga à entrada. Ele precisa encostar num corredor (ou na sala) que chegue até a porta da frente.' });
    }
    for (const b of molhados) {
      const porta = C.portas.get(b), coz = cozinhas.find((c) => parede(b, c));
      if (coz && (!porta || porta.tipo === 'cozinha')) {
        circ -= 8;
        problemas.push({ ids: [b.id, coz.id], peso: 7, cat: 'circulacao', titulo: 'BANHEIRO NA COZINHA', texto: 'O "' + nomeDe(b) + '" só encosta na cozinha: a porta dele abriria para lá. Por higiene, o banheiro deve abrir para o corredor.' });
      }
    }
    const reg = fase.regras || {};
    if (reg.corredorMin) for (const p of ps.filter((x) => TIPOS[x.tipo].circulacao)) {
      if (Math.min(...dims(p)) < reg.corredorMin) {
        circ -= 6;
        problemas.push({ ids: [p.id], peso: 6, cat: 'circulacao', titulo: 'ACESSIBILIDADE', texto: 'O "' + nomeDe(p) + '" tem só 1 m de largura. Aqui ele precisa de pelo menos ' + reg.corredorMin + ' m para passar cadeira de rodas e maca.' });
      }
    }
    if (reg.banheiroPerto) for (const p of ps.filter((x) => x.tipo === 'banheiroAcessivel')) {
      const d = Math.min(...celulas(p).map(([x, y]) => Math.abs(x - G.ent[0]) + Math.abs(y - G.ent[1])));
      if (d > reg.banheiroPerto) {
        circ -= 6;
        problemas.push({ ids: [p.id], peso: 6, cat: 'circulacao', titulo: 'ACESSIBILIDADE', texto: 'O "' + nomeDe(p) + '" está a ' + d + ' m da entrada. O banheiro acessível precisa ficar perto dela (até ' + reg.banheiroPerto + ' m).' });
      }
    }
    // ---- legislação: recuos e taxa de ocupação
    let leg = 20;
    const invasores = ps.filter((p) => noRecuo(G, p));
    for (const p of invasores) {
      leg -= 10;
      problemas.push({ ids: [p.id], peso: 8, cat: 'legislacao', titulo: 'RECUO', texto: 'O cômodo "' + nomeDe(p) + '" invade o recuo (a faixa listrada). Nos recuos não se constrói: eles deixam luz, ar e espaço entre a casa, a rua e os vizinhos.' });
    }
    const construida = ps.reduce((s, p) => s + dims(p)[0] * dims(p)[1], 0), maxArea = Math.floor(fase.taxa * fase.lote.w * fase.lote.h);
    if (construida > maxArea) {
      leg -= 12;
      problemas.push({ ids: ps.map((p) => p.id), peso: 7, cat: 'legislacao', titulo: 'OCUPAÇÃO', texto: 'A construção tem ' + construida + ' m², mas o máximo do lote é ' + maxArea + ' m² (taxa de ocupação de ' + Math.round(fase.taxa * 100) + '%). Use cômodos menores.' });
    }
    // ---- custo
    const custo = ps.reduce((s, p) => s + dims(p)[0] * dims(p)[1] * TIPOS[p.tipo].custo, 0);
    let cust = 20;
    if (custo > fase.orcamento) {
      cust = Math.max(0, 20 * (1 - ((custo - fase.orcamento) / fase.orcamento) * 2.5));
      problemas.push({ ids: [], peso: 5, cat: 'custo', titulo: 'ORÇAMENTO', texto: 'O projeto custa ' + reais(custo) + ', mas o orçamento é ' + reais(fase.orcamento) + '. Cômodos maiores custam mais (área × preço do m²).' });
    }
    const lim = (v) => Math.max(0, Math.min(20, Math.round(v)));
    const cat = { iluminacao: lim(ilum), ventilacao: lim(vent), circulacao: lim(circ), legislacao: lim(leg), custo: lim(cust) };
    const nota = cat.iluminacao + cat.ventilacao + cat.circulacao + cat.legislacao + cat.custo;
    problemas.sort((a, b) => b.peso - a.peso);
    // 3 estrelas só sem problema grave (falta de janela, de passagem, recuo, ocupação, banheiro na cozinha...)
    const grave = problemas.some((pr) => pr.peso >= 6);
    return { nota, cat, problemas, dicas, construida, maxArea, custo, estrelas: nota >= 85 && !grave ? 3 : nota >= 65 ? 2 : 1, passou: nota >= 50 };
  }
  const CATS = [['iluminacao', 'Iluminação'], ['ventilacao', 'Ventilação'], ['circulacao', 'Circulação'], ['legislacao', 'Legislação'], ['custo', 'Custo']];

  /* ================================================================ o progresso (neste aparelho) */
  const KEY = 'trivento-arq-lote';
  const progresso = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return Array.isArray(v.notas) ? v : { notas: [] }; } catch (e) { return { notas: [] }; } };
  function guardaNota(i, nota) { const p = progresso(); p.notas[i] = Math.max(p.notas[i] || 0, nota); try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* ok */ } return p; }
  const liberada = (i) => i === 0 || (progresso().notas[i - 1] || 0) >= 50;
  const estrelasDe = (n) => (!n ? 0 : n >= 85 ? 3 : n >= 65 ? 2 : 1);

  /* ================================================================ figurinhas */
  const FIGURINHAS = [
    { id: 'arq_trena', nome: 'Trena', raridade: 'comum', desenho: 'arq_trena', frase: 'Medir antes de construir: 1 quadradinho, 1 metro.', quando: 'Entregue um projeto' },
    { id: 'arq_bussola', nome: 'Bússola', raridade: 'comum', desenho: 'arq_bussola', frase: 'Quarto com janela para o leste acorda com o sol da manhã.', quando: 'Ganhe a nota máxima de iluminação' },
    { id: 'arq_planta', nome: 'Planta Aprovada', raridade: 'rara', desenho: 'arq_planta', frase: 'Recuo, ocupação e circulação em dia: projeto aprovado na prefeitura!', quando: 'Tire 85 ou mais numa fase' },
    { id: 'arq_obra', nome: 'Obra Prima', raridade: 'lendaria', desenho: 'arq_obra', frase: 'Cinco projetos, cinco terrenos: você pensa como arquiteto!', quando: 'Passe nas 5 fases' },
  ];
  const Figurinhas = MG.Colecao('trivento-figurinhas-arq-lote', FIGURINHAS);
  const f16 = MG.fig16;
  Object.assign(MG.figuras, {
    arq_trena: f16((r) => { r(2, 5, 9, 8, '#1b1422'); r(3, 6, 7, 6, '#ffd23a'); r(5, 8, 3, 2, '#1b1422'); r(11, 9, 4, 2, '#e8e1d2'); for (let i = 11; i < 15; i += 2) r(i, 9, 1, 1, '#4d5160'); r(3, 6, 7, 1, '#fff6c8'); }),
    arq_bussola: f16((r, ln, t) => {
      r(3, 2, 10, 1, '#1b1422'); r(2, 3, 1, 10, '#1b1422'); r(13, 3, 1, 10, '#1b1422'); r(3, 13, 10, 1, '#1b1422'); r(3, 3, 10, 10, '#f6ecd2');
      r(7, 4, 2, 4, '#d8433b'); r(7, 8, 2, 4, '#4d5160'); r(7, 7, 2, 2, '#1b1422');
      if (Math.floor(t * 2) % 2) r(12, 2, 1, 1, '#ffffff');
    }),
    arq_planta: f16((r) => {
      r(1, 2, 14, 12, '#24508f'); r(2, 3, 12, 10, '#3d7fd6');
      r(3, 4, 5, 4, '#9cc6ff'); r(9, 4, 4, 4, '#9cc6ff'); r(3, 9, 10, 3, '#9cc6ff'); r(8, 5, 1, 6, '#ffffff'); r(3, 8, 10, 1, '#ffffff');
      r(10, 10, 4, 4, '#3fae5a'); r(11, 12, 1, 1, '#ffffff'); r(12, 11, 1, 1, '#ffffff');
    }),
    arq_obra: f16((r, ln, t) => {
      r(2, 7, 12, 8, '#1b1422'); r(3, 8, 10, 6, '#f6ecd2'); r(1, 6, 14, 2, '#c99a12'); r(3, 4, 10, 2, '#c99a12'); r(5, 2, 6, 2, '#ffd23a');
      r(7, 10, 2, 4, '#8a5a35'); r(4, 9, 2, 2, '#9cc6ff'); r(10, 9, 2, 2, '#9cc6ff');
      if (Math.floor(t * 3) % 2) { r(1, 1, 1, 1, '#ffffff'); r(14, 3, 1, 1, '#ffffff'); }
    }),
  });

  /* ================================================================ abrir e fechar */
  let game = null, aberto = false, opcoes = {}, conteudo = null, painel = null;
  function abrir(jogo, o) {
    game = jogo || DL.game || null;
    opcoes = o || {};
    aberto = true;
    if (!conteudo) { conteudo = document.createElement('div'); conteudo.id = 'arqLoteConteudo'; conteudo.hidden = true; document.body.appendChild(conteudo); painel = MG.PainelHTML(conteudo); }
    MG.abrir(game, telaInicio(), { rotulo: 'Minigame de Arquitetura: ' + TITULO, placar: 0, base: [560, 640, 320, 360], aoFechar });
  }
  function aoFechar() {
    aberto = false;
    if (opcoes.aoFechar) try { opcoes.aoFechar(); } catch (e) { console.warn('[Projeto no Lote] aoFechar', e); }
  }
  function mostrar(html) { conteudo.innerHTML = html; painel.topo(); }
  const $ = (id) => document.getElementById(id);
  function fundo(g) { const P = Px(); if (P && P.dither) P.dither(g, 0, 0, U.W, U.H, '#1c2540', '#18203a'); else R(g, 0, 0, U.W, U.H, '#1a2240'); }
  // uma tela com o painel (HTML desenhado em pixel); cena(g, r, t) opcional à esquerda (em pé: em cima)
  function telaPainel(titulo, cena, extra) {
    let segura = false;
    const lay = () => {
      if (!cena) { const w = Math.min(U.W - 16, 360); return { painel: [Math.round((U.W - w) / 2), ALT + 8, w, U.H - ALT - 14] }; }
      if (U.emPe) { const ch = Math.round((U.H - ALT) * 0.34); return { cena: [6, ALT + 6, U.W - 12, ch], painel: [6, ALT + 12 + ch, U.W - 12, U.H - ALT - 18 - ch] }; }
      const cw = Math.round(U.W * 0.42);
      return { cena: [6, ALT + 6, cw, U.H - ALT - 12], painel: [cw + 12, ALT + 6, U.W - cw - 18, U.H - ALT - 12] };
    };
    return Object.assign({
      titulo,
      draw(g, t) {
        fundo(g);
        const L = lay();
        if (L.cena) { const [x, y, w, h] = L.cena; MG.caixa(g, x - 2, y - 2, w + 4, h + 4, '#24304e'); cena(g, L.cena, t); }
        const [px, py, pw, ph] = L.painel;
        MG.caixa(g, px, py, pw, ph, COR.creme);
        painel.draw(g, px + 5, py + 5, pw - 8, ph - 10, t);
      },
      toque(tipo, x, y) {
        if (tipo === 'down') { segura = painel.toque('down', x, y); return; }
        if (segura) { painel.toque(tipo, x, y); if (tipo === 'up' || tipo === 'cancel') segura = false; }
      },
      roda(dy) { return painel.roda(dy); },
      tecla(ev) { if (ev.key === 'Enter' && !ev.repeat) { const b = painel.principal(); if (b) { MG.SOM.clique(); b.click(); return true; } } return false; },
    }, extra || {});
  }

  /* ================================================================ desenho da PLANTA */
  let listras = null;
  function padraoListras(g) {
    if (listras) return listras;
    const c = MG.mk(6, 6), q = c.getContext('2d');
    q.fillStyle = '#d6c08f'; q.fillRect(0, 0, 6, 6);
    q.fillStyle = '#b8955a'; for (let i = 0; i < 6; i++) { q.fillRect(i, 5 - i, 1, 1); }
    listras = g.createPattern(c, 'repeat');
    return listras;
  }
  // o layout do lote dentro do retângulo r = [x, y, w, h]: a célula (cs) e a origem do lote (ox, oy)
  function layoutLote(fase, r) {
    const M = 16, cs = Math.max(6, Math.floor(Math.min((r[2] - 2 * M) / fase.lote.w, (r[3] - 2 * M) / fase.lote.h)));
    const lw = cs * fase.lote.w, lh = cs * fase.lote.h;
    return { cs, ox: Math.round(r[0] + (r[2] - lw) / 2), oy: Math.round(r[1] + (r[3] - lh) / 2), lw, lh, r };
  }
  function bussola(g, cx, cy, norte, t) {
    MG.disco(g, cx, cy, 12, COR.contorno); MG.disco(g, cx, cy, 11, COR.creme);
    const k = LADOS.indexOf(norte), dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    for (let i = 0; i < 4; i++) {
      const [dx, dy] = dirs[(k + i) % 4], c = CARD[i];
      escreve(g, c, cx + dx * 7 - 2, cy + dy * 7 - 3, c === 'N' ? COR.vermelhoE : COR.tinta);
    }
    // a agulha apontando para o norte
    const [nx, ny] = dirs[k];
    for (let s = 1; s <= 4; s++) R(g, cx + nx * s - (ny ? 0 : 0), cy + ny * s, 1, 1, COR.vermelho);
    R(g, cx, cy, 1, 1, COR.contorno);
    // o sol da manhã no leste
    const [lx, ly] = dirs[(k + 1) % 4], sx = cx + lx * 17, sy = cy + ly * 17, p = calmo() ? 0 : Math.floor(t * 2) % 2;
    MG.disco(g, sx, sy, 3, '#ffd23a'); if (p) { R(g, sx - 5, sy, 2, 1, '#ffd23a'); R(g, sx + 4, sy, 2, 1, '#ffd23a'); R(g, sx, sy - 5, 1, 2, '#ffd23a'); R(g, sx, sy + 4, 1, 2, '#ffd23a'); }
  }
  // desenha o terreno, as ruas, os recuos, a entrada, os cômodos (com janelas e portas) e a bússola
  // o: { pisca: Set de ids (em vermelho), sel (peça selecionada), fantasma: { p, x, y, ok } }
  function desenhaPlanta(g, fase, pecas, L, t, o) {
    o = o || {};
    const G = geometria(fase), { cs, ox, oy, lw, lh } = L, r = L.r;
    // a grama em volta e as ruas
    R(g, r[0], r[1], r[2], r[3], '#5d8f46');
    for (let j = r[1]; j < r[1] + r[3]; j += 4) for (let i = r[0] + ((j / 4) % 2) * 2; i < r[0] + r[2]; i += 7) R(g, i, j, 1, 1, '#6fa356');
    const rua = 12;
    for (const lado of fase.ruas) {
      let x, y, w, h;
      if (lado === 'baixo') { x = r[0]; y = oy + lh + 2; w = r[2]; h = rua; }
      else if (lado === 'cima') { x = r[0]; y = oy - 2 - rua; w = r[2]; h = rua; }
      else if (lado === 'direita') { x = ox + lw + 2; y = r[1]; w = rua; h = r[3]; }
      else { x = ox - 2 - rua; y = r[1]; w = rua; h = r[3]; }
      R(g, x, y, w, h, '#4a4f58');
      if (w > h) for (let i = x; i < x + w; i += 8) R(g, i, y + h / 2, 4, 1, '#f2d16b'); else for (let j = y; j < y + h; j += 8) R(g, x + w / 2, j, 1, 4, '#f2d16b');
      if (lado === 'baixo') R(g, x, y - 2, w, 2, '#c9c3b5'); if (lado === 'cima') R(g, x, y + h, w, 2, '#c9c3b5');
      if (lado === 'direita') R(g, x - 2, y, 2, h, '#c9c3b5'); if (lado === 'esquerda') R(g, x + w, y, 2, h, '#c9c3b5');
    }
    // o lote, a grade e os recuos listrados
    R(g, ox - 1, oy - 1, lw + 2, lh + 2, COR.contorno);
    R(g, ox, oy, lw, lh, '#efe4c8');
    g.fillStyle = padraoListras(g);
    const a = G.area;
    if (a.y0 > 0) g.fillRect(ox, oy, lw, a.y0 * cs);
    if (a.y1 < G.H) g.fillRect(ox, oy + a.y1 * cs, lw, (G.H - a.y1) * cs);
    if (a.x0 > 0) g.fillRect(ox, oy, a.x0 * cs, lh);
    if (a.x1 < G.W) g.fillRect(ox + a.x1 * cs, oy, (G.W - a.x1) * cs, lh);
    for (let i = 1; i < G.W; i++) R(g, ox + i * cs, oy, 1, lh, 'rgba(60,40,20,0.09)');
    for (let j = 1; j < G.H; j++) R(g, ox, oy + j * cs, lw, 1, 'rgba(60,40,20,0.09)');
    // a linha da área onde pode construir (tracejada)
    const ax = ox + a.x0 * cs, ay = oy + a.y0 * cs, aw = (a.x1 - a.x0) * cs, ah = (a.y1 - a.y0) * cs;
    for (let i = 0; i < aw; i += 4) { R(g, ax + i, ay, 2, 1, '#8a6a3a'); R(g, ax + i, ay + ah - 1, 2, 1, '#8a6a3a'); }
    for (let j = 0; j < ah; j += 4) { R(g, ax, ay + j, 1, 2, '#8a6a3a'); R(g, ax + aw - 1, ay + j, 1, 2, '#8a6a3a'); }
    // os rótulos dos recuos
    const rotRec = (s, x, y) => { if (larg(s, 1) + 4 < r[2]) escreve(g, s, x, y, '#6b4f24', { alinha: 'c' }); };
    if (a.y1 < G.H && (G.H - a.y1) * cs >= 11) rotRec('recuo ' + G.rec.baixo + ' m', ox + lw / 2, oy + a.y1 * cs + Math.round(((G.H - a.y1) * cs - 7) / 2));
    // a entrada: a seta na rua até a porta
    const [ex, ey] = G.ent, el = fase.entrada.lado, ecx = ox + ex * cs + cs / 2, ecy = oy + ey * cs + cs / 2;
    const seta = (x0, y0, x1, y1) => {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let i = 0; i <= n; i += 1) R(g, Math.round(x0 + ((x1 - x0) * i) / n) - 1, Math.round(y0 + ((y1 - y0) * i) / n) - 1, 3, 3, '#d8433b');
    };
    if (el === 'baixo') { seta(ecx, oy + lh + 8, ecx, ecy + cs / 2); R(g, ecx - 4, ecy + cs / 2 - 1, 9, 3, '#d8433b'); }
    else if (el === 'direita') { seta(ox + lw + 8, ecy, ecx + cs / 2, ecy); R(g, ecx + cs / 2 - 1, ecy - 4, 3, 9, '#d8433b'); }
    else if (el === 'cima') { seta(ecx, oy - 8, ecx, ecy - cs / 2); }
    else { seta(ox - 8, ecy, ecx - cs / 2, ecy); }
    // os cômodos
    const ps = pecas.filter(posta), mapa = mapaDe(ps), C = circulacao(fase, pecas);
    for (const p of ps) desenhaComodo(g, fase, p, L, mapa, C, t, o);
    // a porta da frente (no cômodo da entrada)
    if (el === 'baixo') R(g, ecx - 3, oy + ey * cs + cs - 2, 7, 3, '#8a5a35');
    // a bússola no canto de cima à direita do terreno
    bussola(g, r[0] + r[2] - 16, r[1] + 16, fase.norte, t);
    // o cômodo sendo arrastado (fantasma)
    if (o.fantasma) {
      const f = o.fantasma, [w, h] = dims(f.p);
      g.globalAlpha = 0.8;
      const x = f.solto ? f.px : ox + f.x * cs, y = f.solto ? f.py : oy + f.y * cs;
      R(g, x, y, w * cs, h * cs, TIPOS[f.p.tipo].cor);
      g.globalAlpha = 1;
      const cor = f.solto ? COR.cinzaE : f.ok ? COR.verde : COR.vermelho;
      R(g, x, y, w * cs, 2, cor); R(g, x, y + h * cs - 2, w * cs, 2, cor); R(g, x, y, 2, h * cs, cor); R(g, x + w * cs - 2, y, 2, h * cs, cor);
      if (!f.solto && f.recuo) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const cx = f.x + i, cy = f.y + j; if (cx < a.x0 || cy < a.y0 || cx >= a.x1 || cy >= a.y1) { g.globalAlpha = 0.45; R(g, x + i * cs, y + j * cs, cs, cs, COR.vermelho); g.globalAlpha = 1; } }
      rotulo(g, f.p, x, y, w * cs, h * cs);
    }
  }
  function rotulo(g, p, x, y, w, h) {
    const [cw, ch] = dims(p), nome = MG.cabe(p.nome, w - 4), medida = cw + '×' + ch;
    if (h >= 22) { escreve(g, nome, x + w / 2, y + h / 2 - 9, COR.tinta, { alinha: 'c' }); if (larg(medida, 1) <= w - 2) escreve(g, medida, x + w / 2, y + h / 2 + 2, '#6b5a40', { alinha: 'c' }); }
    else escreve(g, nome, x + w / 2, y + h / 2 - 3, COR.tinta, { alinha: 'c' });
  }
  function desenhaComodo(g, fase, p, L, mapa, C, t, o) {
    const { cs, ox, oy } = L, [w, h] = dims(p), x = ox + p.x * cs, y = oy + p.y * cs, W = w * cs, H = h * cs;
    if (o.ocultar === p) return;
    R(g, x, y, W, H, TIPOS[p.tipo].cor);
    R(g, x + 2, y + 2, W - 4, 1, 'rgba(255,255,255,0.35)');
    // as paredes (2 px), as janelas (azul, no meio do trecho livre) e a porta (para quem dá a passagem)
    R(g, x, y, W, 2, '#3a3140'); R(g, x, y + H - 2, W, 2, '#3a3140'); R(g, x, y, 2, H, '#3a3140'); R(g, x + W - 2, y, 2, H, '#3a3140');
    const J = janelasDe(fase, mapa, p);
    for (const j of J.janelas) {
      const cel = j.livre[Math.floor(j.livre.length / 2)], comp = Math.max(4, Math.round(cs * 0.7));
      if (j.lado === 'cima' || j.lado === 'baixo') { const jx = ox + cel[0] * cs + Math.round((cs - comp) / 2), jy = j.lado === 'cima' ? y : y + H - 2; R(g, jx, jy, comp, 2, '#7fd8ff'); R(g, jx, jy + (j.lado === 'cima' ? 0 : 1), comp, 1, '#ffffff'); }
      else { const jy = oy + cel[1] * cs + Math.round((cs - comp) / 2), jx = j.lado === 'esquerda' ? x : x + W - 2; R(g, jx, jy, 2, comp, '#7fd8ff'); R(g, jx + (j.lado === 'esquerda' ? 0 : 1), jy, 1, comp, '#ffffff'); }
    }
    const q = C.portas.get(p);
    if (q) {
      const pa = parede(p, q);
      if (pa) {
        const comp = Math.max(4, Math.round(cs * 0.6));
        if (pa.x0 === pa.x1) { const py = oy + Math.round(((pa.y0 + pa.y1) / 2) * cs - comp / 2); R(g, ox + pa.x0 * cs - 2, py, 4, comp, '#a8743f'); }
        else { const px = ox + Math.round(((pa.x0 + pa.x1) / 2) * cs - comp / 2); R(g, px, oy + pa.y0 * cs - 2, comp, 4, '#a8743f'); }
      }
    }
    rotulo(g, p, x, y, W, H);
    if (o.sel === p) { const k = calmo() || Math.floor(t * 3) % 3 ? 1 : 0; if (k) { R(g, x - 2, y - 2, W + 4, 1, COR.amarelo); R(g, x - 2, y + H + 1, W + 4, 1, COR.amarelo); R(g, x - 2, y - 2, 1, H + 4, COR.amarelo); R(g, x + W + 1, y - 2, 1, H + 4, COR.amarelo); } }
    if (o.pisca && o.pisca.has(p.id)) {
      const on = calmo() ? 1 : Math.floor(t * 4) % 2;
      g.globalAlpha = on ? 0.55 : 0.2; R(g, x, y, W, H, COR.vermelho); g.globalAlpha = 1;
      R(g, x - 1, y - 1, W + 2, 2, COR.vermelhoE); R(g, x - 1, y + H - 1, W + 2, 2, COR.vermelhoE); R(g, x - 1, y - 1, 2, H + 2, COR.vermelhoE); R(g, x + W - 1, y - 1, 2, H + 2, COR.vermelhoE);
    }
  }

  /* ================================================================ INÍCIO */
  function plantaEnfeite(g, r, t) {
    const f = FASES[0], ps = [
      { id: 'a', tipo: 'sala', nome: 'Sala', tam: 0, rot: false, x: 3, y: 8 },
      { id: 'b', tipo: 'quarto', nome: 'Quarto', tam: 0, rot: false, x: 7, y: 5 },
      { id: 'c', tipo: 'cozinha', nome: 'Cozinha', tam: 0, rot: false, x: 3, y: 5 },
      { id: 'd', tipo: 'circulacao', nome: '', tam: 0, rot: false, x: 6, y: 5 },
      { id: 'e', tipo: 'banheiro', nome: 'WC', tam: 0, rot: false, x: 7, y: 8 },
    ];
    desenhaPlanta(g, f, ps, layoutLote(f, r), t, {});
  }
  function telaInicio() {
    const melhor = progresso().notas;
    const botoes = [
      new MG.Botao({ rotulo: 'Jogar', icone: 'play', principal: true, cor: COR.amarelo, r: () => pos(0), acao: () => MG.ir(telaFases()) }),
      new MG.Botao({ rotulo: 'Como jogar', icone: 'livro', cor: COR.creme, r: () => pos(1), acao: () => MG.ir(telaComoJogar()) }),
      new MG.Botao({ rotulo: 'Figurinhas ' + Figurinhas.total() + '/' + FIGURINHAS.length, icone: 'estrela', cor: COR.creme, r: () => pos(2), acao: () => MG.ir(telaAlbum()) }),
    ];
    function area() { return U.emPe ? [10, ALT + 70, U.W - 20, Math.round(U.H * 0.36)] : [U.W - 250, ALT + 14, 236, U.H - ALT - 28]; }
    function pos(i) {
      const w = 130, h = 20;
      if (U.emPe) return [Math.round(U.W / 2 - w / 2), U.H - 86 + i * 26, w, h];
      const cx = Math.round((U.W - 250) / 2);
      return [cx - w / 2, Math.round(U.H * 0.55) + i * 26, w, h];
    }
    return {
      titulo: [TITULO + ' · Arquitetura', TITULO], botoes,
      draw(g, t) {
        fundo(g);
        const a = area();
        MG.caixa(g, a[0] - 3, a[1] - 3, a[2] + 6, a[3] + 6, COR.contorno, { sombra: true });
        plantaEnfeite(g, a, t);
        const cx = U.emPe ? U.W / 2 : (U.W - 250) / 2, ty = U.emPe ? ALT + 14 : ALT + 46;
        const grande = larg('PROJETO NO LOTE', 2) <= (U.emPe ? U.W : U.W - 260) - 12;
        escreve(g, 'PROJETO NO LOTE', cx, ty, COR.amarelo, { esc: grande ? 2 : 1, alinha: 'c', contorno: COR.contorno });
        escreve(g, 'Arquitetura e Urbanismo', cx, ty + (grande ? 22 : 13), COR.azulC, { alinha: 'c', sombra: COR.contorno });
        const linhas = U.emPe ? ['Arraste os cômodos para dentro', 'do lote e cumpra as regras.'] : ['Arraste os cômodos para dentro do lote', 'e cumpra as regras do terreno.'];
        linhas.forEach((s, i) => escreve(g, s, cx, ty + (grande ? 38 : 28) + i * 11, COR.creme, { alinha: 'c', sombra: COR.contorno }));
        const feitas = melhor.filter((n) => n >= 50).length;
        if (!U.emPe) escreve(g, 'Fases concluídas: ' + feitas + '/' + FASES.length, cx, U.H - 14, COR.cinzaC, { alinha: 'c' });
      },
    };
  }

  /* ================================================================ COMO JOGAR */
  function telaComoJogar() {
    mostrar(`
      <h3>Como jogar</h3>
      <p>Você recebe um terreno visto de cima e uma encomenda. Cada quadradinho da grade é 1 metro.</p>
      <ul>
        <li><b>Arrastar:</b> pegue um cômodo da lista e solte dentro do lote (mouse ou dedo).</li>
        <li><b>Girar:</b> tecla R ou o botão "Girar".</li>
        <li><b>Tamanho:</b> teclas + e - ou o botão "Tamanho".</li>
        <li><b>Tirar:</b> Delete, ou arraste o cômodo de volta para a lista.</li>
        <li><b>Entregar:</b> quando todos os cômodos estiverem no lote, clique em "Entregar projeto".</li>
      </ul>
      <h3>As regras do lote</h3>
      <ul>
        <li><b>Recuos:</b> nas faixas listradas (frente, laterais e fundo) não se constrói.</li>
        <li><b>Taxa de ocupação:</b> a área construída não pode passar do máximo do lote.</li>
        <li><b>Janela:</b> sala, quartos, salas de aula e consultórios precisam de pelo menos uma parede para fora (luz e ventilação). Parede encostada em outro cômodo, ou na divisa com o vizinho, não tem janela. As janelas aparecem em azul na planta.</li>
        <li><b>Sol:</b> a bússola mostra o norte e o sol da manhã (leste). Quarto com janela para o leste ganha pontos. Sala só com janela para o oeste perde um pouco (sol forte da tarde).</li>
        <li><b>Circulação:</b> a seta vermelha é a porta da frente. Ela deve dar num corredor, na sala ou na recepção, e todo cômodo precisa encostar num corredor (ou na sala) ligado a ela. As portas aparecem em marrom.</li>
        <li><b>Banheiro:</b> não pode abrir direto para a cozinha.</li>
        <li><b>Acessibilidade (posto e escola):</b> corredor com pelo menos 2 m e banheiro acessível perto da entrada.</li>
        <li><b>Orçamento:</b> cada cômodo custa área × preço do m².</li>
      </ul>
      <h3>A nota</h3>
      <p>De 0 a 100: Iluminação, Ventilação, Circulação, Legislação e Custo (20 cada). Com 50 você passa para a próxima fase; com 65, 2 estrelas; com 85, 3.</p>
      <button type="button" id="arqJogar" data-primario>Jogar</button>
      <button type="button" id="arqVoltar">Voltar</button>`);
    $('arqJogar').onclick = () => MG.ir(telaFases());
    $('arqVoltar').onclick = () => MG.ir(telaInicio());
    return telaPainel(['Como jogar · ' + TITULO, 'Como jogar']);
  }

  /* ================================================================ escolher a FASE */
  function telaFases() {
    const notas = progresso().notas;
    const botoes = FASES.map((f, i) => new MG.Botao({
      rotulo: (i + 1) + '. ' + f.nome, cor: liberada(i) ? (notas[i] >= 50 ? COR.verdeC : COR.amarelo) : COR.cinza, ativo: liberada(i), principal: i === Math.min(FASES.length - 1, notas.filter((n) => n >= 50).length),
      r: () => { const w = Math.min(220, U.W - 40), h = 22; return [Math.round(U.W / 2 - w / 2), ALT + 34 + i * 30, w, h]; },
      acao: () => MG.ir(telaFase(i)),
    }));
    botoes.push(new MG.Botao({ rotulo: 'Voltar', icone: 'voltar', cor: COR.creme, r: () => [Math.round(U.W / 2 - 50), U.H - 28, 100, 20], acao: () => MG.ir(telaInicio()) }));
    return {
      titulo: ['Escolha a fase · ' + TITULO, 'Fases'], botoes,
      draw(g) { fundo(g); escreve(g, 'Escolha o terreno', U.W / 2, ALT + 14, COR.amarelo, { alinha: 'c', sombra: COR.contorno }); },
      depois(g) {
        FASES.forEach((f, i) => {
          const [x, y, w] = botoes[i].rect(), e = estrelasDe(notas[i]);
          for (let k = 0; k < 3; k++) { g.globalAlpha = k < e ? 1 : 0.25; MG.icone(g, 'estrela', x + w + 4 + k * 13, y + 5); }
          g.globalAlpha = 1;
          if (!liberada(i)) MG.icone(g, 'cadeado', x - 16, y + 5);
          else if (notas[i]) escreve(g, notas[i] + '', x - 6, y + 8, COR.cinzaC, { alinha: 'd' });
        });
      },
    };
  }

  /* ================================================================ a FASE (o projeto) */
  function novasPecas(fase) { return fase.comodos.map((c, i) => ({ id: 'c' + i, tipo: c.tipo, nome: c.nome, opcional: !!c.opcional, tam: 0, rot: false, x: null, y: null })); }
  function telaFase(iFase) {
    const fase = FASES[iFase], pecas = novasPecas(fase);
    let sel = null, arrasto = null, ponteiro = [-99, -99], estado = 'projeto', pisca = new Set(), aviso = null;
    // o layout: o terreno à esquerda (em pé: em cima) e o painel com a encomenda e a lista à direita
    function lay() {
      if (U.emPe) { const th = Math.round((U.H - ALT) * 0.52); return { terreno: [4, ALT + 4, U.W - 8, th], painel: [4, ALT + 8 + th, U.W - 8, U.H - ALT - 12 - th] }; }
      const tw = Math.round(U.W * 0.56);
      return { terreno: [4, ALT + 4, tw, U.H - ALT - 8], painel: [tw + 8, ALT + 4, U.W - tw - 12, U.H - ALT - 8] };
    }
    const faltam = () => pecas.filter((p) => !p.opcional && !posta(p));
    const B = (o) => new MG.Botao(Object.assign({ cor: COR.creme }, o));
    const bGirar = B({ rotulo: 'Girar R', r: () => botaoPos(0), acao: () => girar() });
    const bTam = B({ rotulo: 'Tamanho +', r: () => botaoPos(1), acao: () => tamanho(1) });
    const bEntregar = B({ rotulo: 'Entregar projeto', principal: true, cor: COR.amarelo, r: () => botaoPos(2), acao: () => entregar() });
    function botaoPos(i) {
      const P = lay().painel, x = P[0] + 6, w = P[2] - 12, by = P[1] + P[3] - 26;
      if (i === 2) return [x, by, w, 20];
      const hw = Math.floor((w - 4) / 2);
      return [x + i * (hw + 4), by - 24, hw, 20];
    }
    // as linhas da lista de cômodos (para clicar e arrastar)
    function linhasLista() {
      const P = lay().painel, topo = topoLista(), out = [], duas = U.emPe || pecas.length > 7;
      const cols = duas ? 2 : 1, cw = Math.floor((P[2] - 12 - (cols - 1) * 4) / cols);
      pecas.forEach((p, i) => { const c = i % cols, l = Math.floor(i / cols); out.push({ p, r: [P[0] + 6 + c * (cw + 4), topo + l * 13, cw, 12] }); });
      return out;
    }
    let topoListaY = 0;
    const topoLista = () => topoListaY;

    function infoLote() {
      const ps = pecas.filter(posta), area = ps.reduce((s, p) => s + dims(p)[0] * dims(p)[1], 0), custo = ps.reduce((s, p) => s + dims(p)[0] * dims(p)[1] * TIPOS[p.tipo].custo, 0);
      return { area, maxArea: Math.floor(fase.taxa * fase.lote.w * fase.lote.h), custo };
    }
    function desenhaPainel(g, t) {
      const P = lay().painel;
      MG.caixa(g, P[0], P[1], P[2], P[3], COR.creme);
      let y = P[1] + 6;
      const x = P[0] + 6, w = P[2] - 12;
      if (!U.emPe) {
        escreve(g, 'Fase ' + (iFase + 1) + ' · ' + fase.nome, x, y, COR.verdeE); y += 12;
        MG.quebra(fase.encomenda, w, 1).forEach((l) => { escreve(g, l, x, y, COR.tinta); y += 10; });
        y += 2;
      }
      const I = infoLote(), G = geometria(fase);
      const linha = (s, cor) => { escreve(g, MG.cabe(s, w), x, y, cor || COR.cinzaE); y += 10; };
      linha('Ocupação: ' + I.area + ' de ' + I.maxArea + ' m² (' + Math.round(fase.taxa * 100) + '%)', I.area > I.maxArea ? COR.vermelhoE : COR.cinzaE);
      linha('Custo: ' + reais(I.custo) + ' de ' + reais(fase.orcamento), I.custo > fase.orcamento ? COR.vermelhoE : COR.cinzaE);
      if (!U.emPe) {
        const fr = fase.ruas.length > 1 ? 'frentes' : 'frente';
        linha('Recuos: ' + fr + ' ' + fase.recuo.frente + ' · laterais ' + fase.recuo.lateral + ' · fundo ' + fase.recuo.fundo + ' m');
        if (fase.regras && fase.regras.corredorMin) linha('Corredor mín. ' + fase.regras.corredorMin + ' m · WC acessível até ' + fase.regras.banheiroPerto + ' m da entrada');
      } else linha('Recuos: frente ' + fase.recuo.frente + ' · lat. ' + fase.recuo.lateral + ' · fundo ' + fase.recuo.fundo + ' m');
      y += 2;
      topoListaY = y;
      for (const { p, r } of linhasLista()) {
        const on = posta(p), [cw, ch] = dims(p);
        R(g, r[0], r[1], r[2], r[3], sel === p ? '#fff3b0' : on ? '#e6dcc4' : '#fffaf0');
        R(g, r[0], r[1], 9, r[3], TIPOS[p.tipo].cor); R(g, r[0] + 8, r[1], 1, r[3], COR.contorno);
        const nome = MG.cabe(p.nome + (p.opcional ? '*' : ''), r[2] - 44);
        escreve(g, nome, r[0] + 12, r[1] + 3, on ? COR.cinzaE : COR.tinta);
        escreve(g, cw + '×' + ch, r[0] + r[2] - 3, r[1] + 3, on ? COR.verdeE : COR.cinzaE, { alinha: 'd' });
      }
      const fl = faltam().length;
      bEntregar.ativo = !fl && estado === 'projeto';
      bEntregar.rotulo = fl ? 'Faltam ' + fl + ' cômodo' + (fl > 1 ? 's' : '') : 'Entregar projeto';
      bGirar.ativo = bTam.ativo = !!sel && estado === 'projeto';
      const dicaY = botaoPos(0)[1] - 11;
      if (!U.emPe && dicaY > y + 4) escreve(g, MG.cabe(pecas.some((p) => p.opcional) ? '* opcional · R gira · + - tamanho' : 'R gira · + - tamanho · Del tira', w), x, dicaY, COR.cinzaE);
    }

    // girar e trocar o tamanho (do selecionado, ou do que está sendo arrastado): só se continuar cabendo
    function muda(p, fn) {
      const antes = { tam: p.tam, rot: p.rot };
      fn(p);
      if (posta(p) && !(arrasto && arrasto.p === p)) {
        const [w, h] = dims(p);
        if (!cabe(fase, pecas, p, p.x, p.y, w, h)) { Object.assign(p, antes); MG.flutua('Não cabe aqui', ponteiro[0], ponteiro[1] - 10, COR.vermelhoC); MG.SOM.erro(); return; }
      }
      MG.SOM.seleciona();
    }
    const girar = () => { const p = (arrasto && arrasto.p) || sel; if (p) muda(p, (q) => { q.rot = !q.rot; }); };
    const tamanho = (d) => { const p = (arrasto && arrasto.p) || sel; if (p) muda(p, (q) => { const n = TIPOS[q.tipo].tamanhos.length; q.tam = (q.tam + d + n) % n; }); };
    function tira(p) { if (!p) return; p.x = p.y = null; if (sel === p) sel = null; MG.SOM.passa(); }

    // de ponteiro para célula do lote
    function celula(px, py, p, dx, dy) {
      const L = layoutLote(fase, lay().terreno);
      return [Math.round((px - dx - L.ox) / L.cs), Math.round((py - dy - L.oy) / L.cs), L];
    }
    function noTerreno(x, y) { return MG.dentro(x, y, lay().terreno); }

    function entregar() {
      if (estado !== 'projeto' || faltam().length) return;
      sel = null; estado = 'avaliando';
      const res = avaliar(fase, pecas), fila = res.problemas.slice(0, 6);
      MG.SOM.testa();
      const proximo = () => {
        if (!fila.length) { pisca = new Set(); MG.ir(telaFimFase(iFase, res, pecas)); return; }
        const pr = fila.shift();
        pisca = new Set(pr.ids);
        MG.cartao({ titulo: pr.titulo, texto: pr.texto, cor: pr.cat === 'custo' ? COR.amarelo : COR.vermelhoC }, proximo);
      };
      if (!fila.length) { MG.banner('PROJETO APROVADO!', COR.verde, 1.2); MG.SOM.fanfarra(); setTimeout(proximo, 1300); }
      else proximo();
    }

    const tela = {
      titulo: () => ['Fase ' + (iFase + 1) + ' · ' + fase.nome + ' · ' + TITULO, 'Fase ' + (iFase + 1) + ' · ' + fase.nome],
      botoes: [bGirar, bTam, bEntregar],
      entrar() { if (U.emPe) MG.cartao({ titulo: 'FASE ' + (iFase + 1) + ' · ' + fase.nome.toUpperCase(), texto: fase.encomenda, cor: COR.azulC }); else MG.banner('Fase ' + (iFase + 1) + ' · ' + fase.nome, COR.azul, 1.2); },
      draw(g, t) {
        fundo(g);
        const T = lay().terreno, L = layoutLote(fase, T);
        let fantasma = null;
        if (arrasto && arrasto.moveu) {
          const [w, h] = dims(arrasto.p);
          if (noTerreno(ponteiro[0], ponteiro[1])) {
            const [cx, cy] = celula(ponteiro[0], ponteiro[1], arrasto.p, arrasto.dx, arrasto.dy);
            const ok = cabe(fase, pecas, arrasto.p, cx, cy, w, h);
            const pr = Object.assign({}, arrasto.p, { x: cx, y: cy });
            fantasma = { p: arrasto.p, x: cx, y: cy, ok, recuo: ok && noRecuo(geometria(fase), pr) };
          } else fantasma = { p: arrasto.p, solto: true, px: ponteiro[0] - arrasto.dx, py: ponteiro[1] - arrasto.dy };
        }
        desenhaPlanta(g, fase, pecas, L, t, { pisca, sel, fantasma, ocultar: arrasto && arrasto.moveu ? arrasto.p : null });
        desenhaPainel(g, t);
      },
      toque(tipo, x, y) {
        ponteiro = [x, y];
        if (estado !== 'projeto') return;
        if (tipo === 'down') {
          // na lista?
          const item = linhasLista().find((l) => MG.dentro(x, y, l.r));
          if (item) {
            sel = item.p;
            const L = layoutLote(fase, lay().terreno), [w, h] = dims(item.p);
            arrasto = { p: item.p, dx: Math.round((w * L.cs) / 2), dy: Math.round((h * L.cs) / 2), x0: x, y0: y, moveu: false };
            return;
          }
          // um cômodo no lote?
          if (noTerreno(x, y)) {
            const L = layoutLote(fase, lay().terreno), cx = Math.floor((x - L.ox) / L.cs), cy = Math.floor((y - L.oy) / L.cs);
            const p = pecas.find((q) => posta(q) && contem(q, cx, cy));
            if (p) { sel = p; arrasto = { p, dx: x - (L.ox + p.x * L.cs), dy: y - (L.oy + p.y * L.cs), x0: x, y0: y, moveu: false }; return; }
            sel = null;
          }
        } else if (tipo === 'move' && arrasto) {
          if (Math.abs(x - arrasto.x0) + Math.abs(y - arrasto.y0) > 3) arrasto.moveu = true;
        } else if ((tipo === 'up' || tipo === 'cancel') && arrasto) {
          const a = arrasto; arrasto = null;
          if (!a.moveu || tipo === 'cancel') return;
          if (noTerreno(x, y)) {
            const [cx, cy] = celula(x, y, a.p, a.dx, a.dy), [w, h] = dims(a.p);
            if (cabe(fase, pecas, a.p, cx, cy, w, h)) { a.p.x = cx; a.p.y = cy; MG.SOM.clique(); }
            else { MG.flutua('Não cabe aqui', x, y - 10, COR.vermelhoC); MG.SOM.erro(); }
          } else if (posta(a.p)) tira(a.p);
        }
      },
      tecla(ev) {
        if (estado !== 'projeto') return false;
        if (ev.repeat) return true;
        if (ev.code === 'KeyR') { girar(); return true; }
        if (ev.key === '+' || ev.key === '=' || ev.code === 'NumpadAdd') { tamanho(1); return true; }
        if (ev.key === '-' || ev.code === 'NumpadSubtract') { tamanho(-1); return true; }
        if (ev.key === 'Delete' || ev.key === 'Backspace') { tira(sel); return true; }
        return false;
      },
      _teste: () => ({ estado, fase: iFase, pecas, sel, L: (({ cs, ox, oy }) => ({ cs, ox, oy }))(layoutLote(fase, lay().terreno)), lista: linhasLista().map((l) => ({ nome: l.p.nome, r: l.r })) }), // (para os testes)
    };
    return tela;
  }

  /* ================================================================ FIM DE FASE */
  function telaFimFase(iFase, res, pecas) {
    const fase = FASES[iFase], ultima = iFase === FASES.length - 1;
    const prog = guardaNota(iFase, res.nota);
    MG.placar.zera(prog.notas.reduce((s, n) => s + (n || 0), 0));
    const total = prog.notas.reduce((s, n) => s + (n || 0), 0), media = prog.notas.filter((n) => n).length ? total / FASES.length : 0;
    const estrelasMedia = Math.round(prog.notas.slice(0, FASES.length).reduce((s, n) => s + estrelasDe(n), 0) / FASES.length);
    MG.gravaMelhor(ID, { estrelas: estrelasMedia, xp: total, tempo_ms: 0 });
    MG.salvaResultado({ minigame: ID, fase: iFase + 1, tempo_ms: 0, estrelas: res.estrelas, xp: res.nota });
    // as figurinhas que ele ganha nesta entrega
    const ganhas = [];
    const dar = (id) => { if (!Figurinhas.tem(id)) { Figurinhas.ganha(id); ganhas.push(FIGURINHAS.find((f) => f.id === id)); } };
    dar('arq_trena');
    if (res.cat.iluminacao === 20) dar('arq_bussola');
    if (res.nota >= 85) dar('arq_planta');
    if (FASES.every((f, i) => (prog.notas[i] || 0) >= 50)) dar('arq_obra');
    const dicas = res.problemas.slice(0, 3).map((p) => p.texto).concat(res.dicas).slice(0, 4);
    mostrar(`
      <h3>${res.nota >= 85 ? 'Projeto aprovado!' : res.passou ? 'Aprovado com ressalvas' : 'Projeto reprovado: refaça'} (${res.nota}/100)</h3>
      <ul>${CATS.map(([k, n]) => `<li class="${res.cat[k] === 20 ? 'is-ok' : ''}"><b>${n}:</b> ${res.cat[k]}/20</li>`).join('')}</ul>
      <p class="obs">Área ${res.construida} de ${res.maxArea} m² · Custo ${esc(reais(res.custo))} de ${esc(reais(fase.orcamento))}</p>
      ${dicas.length ? `<h3>Principais dicas</h3><ul>${dicas.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : '<p class="is-bom">Nada a corrigir. Excelente!</p>'}
      ${ganhas.length ? `<p class="is-bom">Figurinha nova: ${ganhas.map((f) => esc(f.nome)).join(', ')}!</p>` : ''}
      ${res.passou && !ultima ? `<button type="button" id="arqProx" data-primario>Próxima fase: ${esc(FASES[iFase + 1].nome)}</button>` : ''}
      ${res.passou && ultima ? '<button type="button" id="arqFim" data-primario>Ver o resultado</button>' : ''}
      <button type="button" id="arqRefaz" ${res.passou ? '' : 'data-primario'}>Refazer a fase</button>
      <button type="button" id="arqFases">Escolher fase</button>
      <button type="button" id="arqSair">${esc(opcoes.rotuloSair || 'Voltar ao jogo')}</button>`);
    if ($('arqProx')) $('arqProx').onclick = () => MG.ir(telaFase(iFase + 1));
    if ($('arqFim')) $('arqFim').onclick = () => MG.ir(telaFinal());
    $('arqRefaz').onclick = () => MG.ir(telaFase(iFase));
    $('arqFases').onclick = () => MG.ir(telaFases());
    $('arqSair').onclick = () => MG.fechar();
    if (res.passou) MG.SOM.vitoria(); else MG.SOM.derrota();
    // à esquerda: a nota grande, as estrelas, as 5 barras e a planta entregue (com os problemas piscando)
    const errados = new Set(res.problemas.flatMap((p) => p.ids));
    return telaPainel(['Fim da fase ' + (iFase + 1) + ' · ' + TITULO, 'Fim da fase ' + (iFase + 1)], (g, r, t) => {
      const [x, y, w, h] = r, emPe = U.emPe;
      R(g, x, y, w, h, '#24304e');
      const nh = emPe ? 0 : 92;
      if (!emPe) {
        escreve(g, res.nota + '', x + 30, y + 8, res.passou ? COR.verdeC : COR.vermelhoC, { esc: 3, alinha: 'c', contorno: COR.contorno });
        escreve(g, '/100', x + 30, y + 32, COR.cinzaC, { alinha: 'c' });
        for (let k = 0; k < 3; k++) { g.globalAlpha = k < res.estrelas ? 1 : 0.25; MG.icone(g, 'estrela', x + 60 + k * 15, y + 12); } g.globalAlpha = 1;
        CATS.forEach(([k, n], i) => {
          const by = y + 46 + i * 9;
          escreve(g, n, x + 6, by, COR.creme);
          R(g, x + 70, by + 1, 62, 5, '#11162a'); R(g, x + 70, by + 1, Math.round((62 * res.cat[k]) / 20), 5, res.cat[k] >= 15 ? COR.verde : res.cat[k] >= 8 ? COR.amarelo : COR.vermelho);
        });
      }
      const pr = [x + 2, y + nh, w - 4, h - nh - 2];
      desenhaPlanta(g, fase, pecas, layoutLote(fase, pr), t, { pisca: errados });
      if (emPe) { escreve(g, res.nota + '/100', x + 6, y + 4, res.passou ? COR.verdeC : COR.vermelhoC, { contorno: COR.contorno }); for (let k = 0; k < 3; k++) { g.globalAlpha = k < res.estrelas ? 1 : 0.25; MG.icone(g, 'estrela', x + 60 + k * 14, y + 2); } g.globalAlpha = 1; }
    });
  }

  /* ================================================================ RESULTADO FINAL (depois da fase 5) */
  function telaFinal() {
    const notas = progresso().notas.slice(0, FASES.length), total = notas.reduce((s, n) => s + (n || 0), 0), media = Math.round(total / FASES.length);
    const passou = notas.filter((n) => n >= 50).length, tres = notas.filter((n) => n >= 85).length;
    const linhas = [
      { icone: 'estrela', nome: 'Nota média', valor: media + '/100', ok: media >= 65 },
      { icone: 'livro', nome: 'Fases aprovadas', valor: passou + '/' + FASES.length, ok: passou === FASES.length },
      { icone: 'estrela', nome: 'Fases com 85+', valor: tres + '/' + FASES.length, ok: tres === FASES.length },
    ];
    const est = 1 + (media >= 65 ? 1 : 0) + (tres === FASES.length ? 1 : 0);
    const antes = MG.melhor(ID), nivelAntes = MG.nivel();
    MG.gravaMelhor(ID, { estrelas: est, xp: total, tempo_ms: 0 });
    const P = Px();
    const fid = est === 3 ? 'arq_obra' : media >= 85 ? 'arq_planta' : 'arq_trena', figura = FIGURINHAS.find((f) => f.id === fid), nova = Figurinhas.ganha(fid);
    return MG.telaResultado({ titulo: ['Resultado · ' + TITULO, 'Resultado'], linhas, estrelas: est, ganho: 0, unidade: 'pts', nivelAntes, nivelDepois: MG.nivel(),
      rodape: [{ texto: 'Arquitetura · ' + total + ' pts' + (antes && total > antes.xp ? ' · RECORDE!' : ''), cor: P ? P.c('h') : COR.tinta, ponto: COR.amarelo }],
      avisos: [{ texto: 'Recorde salvo neste aparelho (ainda fora do ranking).', cor: COR.azulE }],
      continuar: () => MG.ir(MG.telaFigurinha({ figura, nova, botoes: [
        { rotulo: 'Escolher fase', icone: 'play', principal: true, acao: () => MG.ir(telaFases()) },
        { rotulo: opcoes.rotuloSair || 'Voltar ao jogo', icone: 'voltar', acao: () => MG.fechar() },
      ] })) });
  }
  function telaAlbum() {
    return MG.telaAlbum({ titulo: 'Figurinhas · ' + TITULO, colecao: Figurinhas, voltar: () => MG.ir(telaInicio()), falta: (it) => it.quando,
      grupos: [{ nome: 'Projeto', sub: 'regras do lote', itens: FIGURINHAS.slice(0, 3) }, { nome: 'Lendária', sub: 'as 5 fases', itens: FIGURINHAS.slice(3) }] });
  }

  // o nível do jogador conta a melhor nota (estrelas) deste minigame
  MG.registraEstrelas(() => (MG.melhor(ID) || {}).estrelas || 0);

  DL.Minigames = DL.Minigames || {};
  DL.Minigames[ID] = { titulo: TITULO, curso: 'arquitetura', abrir: (jogo, o) => abrir(jogo, o), aberto: () => aberto };
  // (para os testes)
  DL.ArqLote = { avaliar, geometria, janelasDe, circulacao, cardinal, cabe, dims, novasPecas, FASES, TIPOS };
})();
