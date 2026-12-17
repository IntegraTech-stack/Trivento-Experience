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
      problemas.push({ ids: [p.id], peso: 9, cat: 'iluminacao', tipo: 'semJanela', titulo: 'SEM JANELA',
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
        problemas.push({ ids: [p.id], peso: 3, cat: 'iluminacao', tipo: 'solTarde', titulo: 'SOL DA TARDE', texto: 'A janela do cômodo "' + nomeDe(p) + '" só dá para o oeste: o sol da tarde é forte e esquenta muito. Prefira outra face, ou pelo menos mais uma janela.' });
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
      problemas.push({ ids: [], peso: 10, cat: 'circulacao', tipo: 'semEntrada', titulo: 'SEM ENTRADA', texto: 'Nenhum cômodo está na porta da frente (a seta). A entrada precisa dar num corredor, na sala ou na recepção.' });
    } else {
      if (!TIPOS[C.entrada.tipo].conecta) {
        circ -= 5;
        problemas.push({ ids: [C.entrada.id], peso: 4, cat: 'circulacao', tipo: 'entrada', titulo: 'ENTRADA', texto: 'A porta da frente dá direto no cômodo "' + nomeDe(C.entrada) + '". O melhor é entrar por um corredor, pela sala ou pela recepção.' });
      }
      const soltos = ps.filter((p) => !C.ligado.has(p));
      circ -= 10 * soltos.length;
      for (const p of soltos) problemas.push({ ids: [p.id], peso: 8, cat: 'circulacao', tipo: 'semPassagem', titulo: 'SEM PASSAGEM', texto: 'O cômodo "' + nomeDe(p) + '" não se liga à entrada. Ele precisa encostar num corredor (ou na sala) que chegue até a porta da frente.' });
    }
    for (const b of molhados) {
      const porta = C.portas.get(b), coz = cozinhas.find((c) => parede(b, c));
      if (coz && (!porta || porta.tipo === 'cozinha')) {
        circ -= 8;
        problemas.push({ ids: [b.id, coz.id], peso: 7, cat: 'circulacao', tipo: 'banheiroCozinha', titulo: 'BANHEIRO NA COZINHA', texto: 'O "' + nomeDe(b) + '" só encosta na cozinha: a porta dele abriria para lá. Por higiene, o banheiro deve abrir para o corredor.' });
      }
    }
    const reg = fase.regras || {};
    if (reg.corredorMin) for (const p of ps.filter((x) => TIPOS[x.tipo].circulacao)) {
      if (Math.min(...dims(p)) < reg.corredorMin) {
        circ -= 6;
        problemas.push({ ids: [p.id], peso: 6, cat: 'circulacao', tipo: 'corredor', titulo: 'ACESSIBILIDADE', texto: 'O "' + nomeDe(p) + '" tem só 1 m de largura. Aqui ele precisa de pelo menos ' + reg.corredorMin + ' m para passar cadeira de rodas e maca.' });
      }
    }
    if (reg.banheiroPerto) for (const p of ps.filter((x) => x.tipo === 'banheiroAcessivel')) {
      const d = Math.min(...celulas(p).map(([x, y]) => Math.abs(x - G.ent[0]) + Math.abs(y - G.ent[1])));
      if (d > reg.banheiroPerto) {
        circ -= 6;
        problemas.push({ ids: [p.id], peso: 6, cat: 'circulacao', tipo: 'banheiroLonge', titulo: 'ACESSIBILIDADE', texto: 'O "' + nomeDe(p) + '" está a ' + d + ' m da entrada. O banheiro acessível precisa ficar perto dela (até ' + reg.banheiroPerto + ' m).' });
      }
    }
    // ---- legislação: recuos e taxa de ocupação
    let leg = 20;
    const invasores = ps.filter((p) => noRecuo(G, p));
    for (const p of invasores) {
      leg -= 10;
      problemas.push({ ids: [p.id], peso: 8, cat: 'legislacao', tipo: 'recuo', titulo: 'RECUO', texto: 'O cômodo "' + nomeDe(p) + '" invade o recuo (a faixa listrada). Nos recuos não se constrói: eles deixam luz, ar e espaço entre a casa, a rua e os vizinhos.' });
    }
    const construida = ps.reduce((s, p) => s + dims(p)[0] * dims(p)[1], 0), maxArea = Math.floor(fase.taxa * fase.lote.w * fase.lote.h);
    if (construida > maxArea) {
      leg -= 12;
      problemas.push({ ids: ps.map((p) => p.id), peso: 7, cat: 'legislacao', tipo: 'ocupacao', titulo: 'OCUPAÇÃO', texto: 'A construção tem ' + construida + ' m², mas o máximo do lote é ' + maxArea + ' m² (taxa de ocupação de ' + Math.round(fase.taxa * 100) + '%). Use cômodos menores.' });
    }
    // ---- custo
    const custo = ps.reduce((s, p) => s + dims(p)[0] * dims(p)[1] * TIPOS[p.tipo].custo, 0);
    let cust = 20;
    if (custo > fase.orcamento) {
      cust = Math.max(0, 20 * (1 - ((custo - fase.orcamento) / fase.orcamento) * 2.5));
      problemas.push({ ids: [], peso: 5, cat: 'custo', tipo: 'orcamento', titulo: 'ORÇAMENTO', texto: 'O projeto custa ' + reais(custo) + ', mas o orçamento é ' + reais(fase.orcamento) + '. Cômodos maiores custam mais (área × preço do m²).' });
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
  // a bússola: uma seta grande apontando para o norte, com o "N" na ponta, e o sol do lado leste (onde ele nasce)
  function bussola(g, cx, cy, norte, t) {
    const D = { cima: [0, -1], direita: [1, 0], baixo: [0, 1], esquerda: [-1, 0] }, [nx, ny] = D[norte], [lx, ly] = D[LADOS[(LADOS.indexOf(norte) + 1) % 4]];
    const px = -ny, py = nx;
    MG.disco(g, cx, cy, 12, COR.contorno); MG.disco(g, cx, cy, 11, COR.cremeC);
    for (let s2 = -8; s2 <= 4; s2++) for (let o = -1; o <= 1; o++) R(g, cx + nx * s2 + px * o, cy + ny * s2 + py * o, 1, 1, s2 < -1 ? COR.cinzaE : COR.vermelho);
    for (let i = 0; i <= 4; i++) for (let o = -(4 - i); o <= 4 - i; o++) R(g, cx + nx * (5 + i) + px * o, cy + ny * (5 + i) + py * o, 1, 1, COR.vermelhoE);
    escreve(g, 'N', cx + nx * 17 - 2, cy + ny * 17 - 3, '#ffffff', { contorno: COR.contorno });
    const sx = cx + lx * 21, sy = cy + ly * 21, raio = !calmo() && Math.floor(t * 2) % 2;
    MG.disco(g, sx, sy, 5, COR.contorno); MG.disco(g, sx, sy, 4, '#ffd23a'); R(g, sx - 1, sy - 2, 2, 1, '#fff6c8');
    for (const [dx, dy] of [[0, -8], [0, 7], [-8, 0], [7, 0]]) R(g, sx + dx, sy + dy, dx ? 2 : 1, dy ? 2 : 1, raio ? '#ffd23a' : '#f0832a');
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
    bussola(g, r[0] + r[2] - 34, r[1] + 32, fase.norte, t);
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

  /* ================================================================ RETRATO da cliente, ÍCONES e BALÃO de fala */
  const sombra = (hex, k) => {
    const n = parseInt(hex.slice(1), 16), f = (c) => Math.max(0, Math.min(255, Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k)));
    return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((c) => c.toString(16).padStart(2, '0')).join('');
  };
  // o retrato 16 × 16 (pixels de arte) na escala k, com moldura; fala: a boca abre e fecha
  function retrato(g, x, y, k, c, t, fala) {
    const r = (a, b, w, h, cor) => R(g, x + a * k, y + b * k, w * k, h * k, cor), K = COR.contorno;
    MG.caixa(g, x - 3, y - 3, 16 * k + 6, 16 * k + 6, '#2d3a5e', { sombra: true });
    r(0, 0, 16, 16, '#35477a'); r(0, 11, 16, 5, '#2d3a5e');
    // o corpo e o pescoço
    r(2, 12, 12, 4, K); r(3, 13, 10, 3, c.roupa); r(3, 13, 10, 1, sombra(c.roupa, 0.3)); r(7, 10, 2, 3, c.pele);
    if (c.acessorio === 'touca') { r(7, 14, 2, 1, '#d8433b'); r(7.5 - 0.5, 13.5, 1, 2, '#d8433b'); }
    // o cabelo de trás (longo e cacheado descem nos ombros)
    const cab = c.cabelo, cabL = sombra(cab, 0.25);
    if (c.estilo === 'longo') { r(3, 4, 10, 8, K); r(4, 4, 8, 8, cab); }
    if (c.estilo === 'cacheado') { r(2, 2, 12, 9, K); r(3, 2, 10, 9, cab); }
    // o rosto
    r(4, 3, 8, 8, K); r(5, 4, 6, 7, c.pele); r(5, 9, 6, 1, sombra(c.pele, -0.08));
    // o cabelo da frente
    if (c.estilo === 'curto') { r(4, 2, 8, 3, K); r(5, 2, 6, 2, cab); r(5, 4, 1, 2, cab); r(10, 4, 1, 2, cab); r(6, 2, 2, 1, cabL); }
    else if (c.estilo === 'coque') { r(6, 0, 4, 2, K); r(7, 0, 2, 2, cab); r(4, 2, 8, 3, K); r(5, 2, 6, 2, cab); r(5, 4, 1, 3, cab); r(10, 4, 1, 3, cab); r(6, 2, 2, 1, cabL); }
    else if (c.estilo === 'cacheado') { r(4, 2, 8, 3, cab); for (const [a, b] of [[4, 2], [6, 1], [9, 1], [11, 2], [3, 5], [12, 5]]) r(a, b, 1, 1, cabL); }
    else { r(4, 2, 8, 3, K); r(5, 2, 6, 2, cab); r(5, 4, 1, 5, cab); r(10, 4, 1, 5, cab); r(6, 2, 3, 1, cabL); }
    if (c.acessorio === 'touca') { r(5, 1, 6, 2, K); r(5, 1, 6, 1, '#ffffff'); r(7, 1, 2, 1, '#d8433b'); }
    // os olhos (piscam), a boca (fala) e as bochechas
    const pisca = !calmo() && ((t || 0) % 3.2) < 0.12;
    if (pisca) { r(6, 7, 1, 1, sombra(c.pele, -0.3)); r(9, 7, 1, 1, sombra(c.pele, -0.3)); }
    else { r(6, 6, 1, 2, K); r(9, 6, 1, 2, K); }
    r(5, 8, 1, 1, 'rgba(232,106,138,0.45)'); r(10, 8, 1, 1, 'rgba(232,106,138,0.45)');
    const abre = fala && !calmo() && Math.floor((t || 0) * 7) % 2;
    r(7, 9, 2, abre ? 2 : 1, abre ? '#7a2a2a' : '#b5534d');
    if (c.acessorio === 'oculos') { r(5, 5, 3, 1, K); r(8, 5, 3, 1, K); r(4, 6, 1, 1, K); r(11, 6, 1, 1, K); r(8, 6, 1, 1, K); r(7, 6, 1, 1, K); r(5, 8, 3, 1, 'rgba(27,20,34,0.45)'); r(8, 8, 3, 1, 'rgba(27,20,34,0.45)'); }
    if (c.acessorio === 'brinco') { r(4, 9, 1, 1, '#ffd23a'); r(11, 9, 1, 1, '#ffd23a'); }
  }
  // os ícones 7 × 7 dos balões (pixel art, sem depender da fonte)
  const ICONES_BALAO = {
    sol: [['b..a..b', '..aaa..', '.aaaaa.', 'aaaaaaa', '.aaaaa.', '..aaa..', 'b..a..b'], { a: '#ffd23a', b: '#f0832a' }],
    suor: [['...c...', '..ccc..', '.ccccc.', '.ccwcc.', '.ccccc.', '..ccc..', '.......'], { c: '#7fc8f2', w: '#ffffff' }],
    coracao: [['.rr.rr.', 'rrrrrrr', 'rwrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'], { r: '#e85a6a', w: '#ffd0d6' }],
    chuva: [['..ggg..', '.ggggg.', 'ggggggg', '.......', '.c..c..', '..c..c.', '.c..c..'], { g: '#9aa3b0', c: '#7fc8f2' }],
    pergunta: [['.kkkk..', 'k....k.', '....k..', '...k...', '...k...', '.......', '...k...'], { k: '#3d7fd6' }],
    alerta: [['...o...', '..ooo..', '..oko..', '.ookoo.', '.ooooo.', 'oookooo', 'ooooooo'], { o: '#ffd23a', k: '#1b1422' }],
    moeda: [['..yyy..', '.yeeey.', 'yeyyyey', 'yeyyyey', 'yeyyyey', '.yeeey.', '..yyy..'], { y: '#ffd23a', e: '#c99a12' }],
  };
  const iconeBalao = (g, nome, x, y, k) => { const ic = ICONES_BALAO[nome]; if (ic) MG.mapa(g, ic[0], Math.round(x), Math.round(y), ic[1], k || 1); };
  // o balão de fala com a ponta apontando para (x, y); fica dentro da tela
  function balao(g, x, y, texto, icone, o) {
    o = o || {};
    const maxW = o.maxW || Math.min(150, U.W - 20), ico = icone ? 11 : 0, linhas = MG.quebra(texto, maxW - 12 - ico, 1);
    const w = Math.min(maxW, Math.max(...linhas.map((l) => larg(l, 1))) + 12 + ico), h = linhas.length * 10 + 9;
    if (o.esquerda) { let bx = Math.round(x + 8), by = Math.round(y - h / 2); bx = Math.min(U.W - w - 4, bx); R(g, bx + 2, by + h, w - 2, 2, 'rgba(0,0,0,0.3)'); R(g, bx, by + 1, w, h - 2, COR.contorno); R(g, bx + 1, by, w - 2, h, COR.contorno); R(g, bx + 1, by + 1, w - 2, h - 2, o.cor || COR.cremeC);
      for (let i = 0; i < 5; i++) { R(g, bx - 5 + i, by + h / 2 - (5 - i) + 1, 1, 2 * (5 - i) - 1, COR.contorno); if (i > 0) R(g, bx - 4 + i, by + h / 2 - (5 - i) + 2, 1, 2 * (5 - i) - 3, o.cor || COR.cremeC); }
      if (icone) iconeBalao(g, icone, bx + 5, by + 5);
      linhas.forEach((l, i) => escreve(g, l, bx + 6 + ico, by + 5 + i * 10, COR.tinta));
      return [bx, by, w, h]; }
    let bx = Math.round(x - w / 2), by = Math.round(y - h - 7);
    bx = Math.max(4, Math.min(U.W - w - 4, bx)); by = Math.max(ALT + 4, by);
    R(g, bx + 2, by + h, w - 2, 2, 'rgba(0,0,0,0.3)');
    R(g, bx, by + 1, w, h - 2, COR.contorno); R(g, bx + 1, by, w - 2, h, COR.contorno);
    R(g, bx + 1, by + 1, w - 2, h - 2, o.cor || COR.cremeC);
    const tx = Math.max(bx + 5, Math.min(bx + w - 8, Math.round(x)));
    if (y > by + h) { for (let i = 0; i < 5; i++) { R(g, tx - 3 + i, by + h - 1 + i, 7 - 2 * i, 1, COR.contorno); if (i < 4) R(g, tx - 2 + i, by + h - 1 + i, 5 - 2 * i, 1, o.cor || COR.cremeC); } }
    if (icone) iconeBalao(g, icone, bx + 5, by + 5);
    linhas.forEach((l, i) => escreve(g, l, bx + 6 + ico, by + 5 + i * 10, COR.tinta));
    return [bx, by, w, h];
  }

  /* ================================================================ a CASA PRONTA em isométrico (pixel art) */
  // polígono convexo preenchido linha a linha (pixels inteiros, sem borrar)
  function poli(g, pts, cor) {
    let y0 = Infinity, y1 = -Infinity;
    for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    g.fillStyle = cor;
    for (let py = Math.floor(y0); py <= Math.ceil(y1); py++) {
      const cy = py + 0.5, xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
        if ((ay <= cy && by > cy) || (by <= cy && ay > cy)) xs.push(ax + ((cy - ay) / (by - ay)) * (bx - ax));
      }
      if (xs.length < 2) continue;
      const a = Math.round(Math.min(...xs)), b = Math.round(Math.max(...xs));
      if (b > a) g.fillRect(a, py, b - a, 1);
    }
  }
  // o layout isométrico do lote (com 2 m de folga em volta, para a rua e o carro) dentro do retângulo r
  function isoLay(fase, r) {
    const W = fase.lote.w + 4, H = fase.lote.h + 4;
    let tw = Math.floor(Math.min((2 * r[2]) / (W + H), (r[3] - 26) / ((W + H) / 4 + 0.9)));
    tw = Math.max(6, tw - (tw % 2));
    const th = tw / 2, wallH = Math.round(tw * 0.95);
    const ox = Math.round(r[0] + r[2] / 2 - ((W - H) * tw) / 4), oy = Math.round(r[1] + (r[3] - ((W + H) * th) / 2) / 2 + wallH * 0.55);
    const P = (x, y, z) => [ox + ((x + 2) - (y + 2)) * (tw / 2), oy + ((x + 2) + (y + 2)) * (th / 2) - (z || 0)];
    return { tw, th, wallH, P, r };
  }
  function caixaIso(g, L, x0, y0, x1, y1, z0, z1, cor) {
    const P = L.P;
    poli(g, [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], sombra(cor, -0.14));
    poli(g, [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)], sombra(cor, -0.3));
    poli(g, [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], cor);
  }
  const PISO = { madeira: ['#c99a63', '#b88a55'], ceramica: ['#e9e4d8', '#d9d3c4'], corredor: ['#d9ccb2', '#cbbea4'] };
  const pisoDe = (tipo) => (/banheiro|cozinha|servico/.test(tipo) || tipo === 'banheiroAcessivel' ? PISO.ceramica : TIPOS[tipo].conecta && !TIPOS[tipo].permanencia ? PISO.corredor : PISO.madeira);
  // as portas de cada cômodo: os trechos de parede que ele divide com quem dá a passagem (e com quem passa por ele)
  function portasDe(C, ps) {
    const out = new Map(ps.map((p) => [p, []]));
    for (const [filho, pai] of C.portas) {
      const pa = parede(filho, pai);
      if (!pa) continue;
      for (const q of [filho, pai]) {
        const [w, h] = dims(q), vert = pa.x0 === pa.x1;
        const lado = vert ? (pa.x0 === q.x ? 'esquerda' : 'direita') : (pa.y0 === q.y ? 'cima' : 'baixo');
        const meio = vert ? (pa.y0 + pa.y1) / 2 : (pa.x0 + pa.x1) / 2;
        if (out.has(q)) out.get(q).push({ lado, meio });
        void w; void h;
      }
    }
    return out;
  }
  // a linha de uma parede (lado do cômodo) em coordenadas da grade: [x0, y0, x1, y1] e o eixo (u = x ou y)
  function linhaParede(p, lado) {
    const [w, h] = dims(p), x0 = p.x, y0 = p.y, x1 = p.x + w, y1 = p.y + h;
    return { cima: [x0, y0, x1, y0], baixo: [x0, y1, x1, y1], esquerda: [x0, y0, x0, y1], direita: [x1, y0, x1, y1] }[lado];
  }
  const NORMAL = { cima: [0, -1], baixo: [0, 1], esquerda: [-1, 0], direita: [1, 0] };
  // um retângulo na face de uma parede: de u0 a u1 ao longo dela, de z0 a z1 de altura
  function naParede(g, L, p, lado, u0, u1, z0, z1, cor) {
    const [ax, ay, bx, by] = linhaParede(p, lado), P = L.P;
    const pt = (u, z) => (ay === by ? P(u, ay, z) : P(ax, u, z));
    void bx;
    poli(g, [pt(u0, z0), pt(u1, z0), pt(u1, z1), pt(u0, z1)], cor);
  }
  // os MÓVEIS de cada tipo de cômodo (em metros dentro do cômodo; z em frações da altura da parede)
  function moveis(p) {
    const [w, h] = dims(p), M = [];
    const b = (x0, y0, x1, y1, z0, z1, cor) => M.push([p.x + x0, p.y + y0, p.x + x1, p.y + y1, z0, z1, cor]);
    switch (p.tipo) {
      case 'quarto':
        b(0.2, 0.2, Math.min(1.7, w - 0.6), Math.min(2.2, h - 0.3), 0, 0.22, '#f4f1e8');                                   // a cama
        b(0.2, 0.2, Math.min(1.7, w - 0.6), Math.min(2.2, h - 0.3) * 0.35, 0.22, 0.3, '#ffffff');                          // o travesseiro
        b(0.2, Math.min(2.2, h - 0.3) * 0.45, Math.min(1.7, w - 0.6), Math.min(2.2, h - 0.3), 0.22, 0.27, '#5f9ae6');     // o cobertor
        b(Math.min(1.9, w - 0.6), 0.2, Math.min(2.4, w - 0.15), 0.7, 0, 0.3, '#a8743f');                                   // o criado-mudo
        break;
      case 'sala': case 'recepcao': case 'secretaria':
        if (p.tipo === 'sala') {
          b(0.3, 0.15, Math.min(w - 0.5, 2.6), 0.4, 0, 0.55, '#3fae5a'); b(0.3, 0.4, Math.min(w - 0.5, 2.6), 1.0, 0, 0.28, '#4fc46a'); // o sofá
          b(0.12, h * 0.45, 0.3, Math.min(h - 0.3, h * 0.45 + 1.3), 0.25, 0.75, '#22252b');                                // a TV
          b(0.9, 1.4, Math.min(w - 0.6, 2.6), Math.min(h - 0.4, 2.6), 0, 0.03, '#d8433b');                                  // o tapete
        } else { b(0.4, 0.4, Math.min(w - 0.4, 2.6), 1.0, 0, 0.4, '#a8743f'); b(0.6, 0.5, 1.2, 0.9, 0.4, 0.6, '#30333a'); b(0.4, Math.min(h - 0.9, 2.2), 1.2, Math.min(h - 0.3, 2.8), 0, 0.25, '#3d7fd6'); }
        break;
      case 'cozinha':
        b(w - 1.1, 0.12, w - 0.2, 0.8, 0, 0.42, '#f4f4f2'); b(w - 1.0, 0.2, w - 0.3, 0.7, 0.42, 0.44, '#22252b');           // o fogão
        b(0.15, 0.12, w - 1.2, 0.7, 0, 0.42, '#c9c3b5');                                                                    // a bancada
        b(w / 2 - 0.7, h / 2, w / 2 + 0.7, h / 2 + 0.9, 0.3, 0.36, '#a8743f');                                              // a mesa
        b(w / 2 - 0.6, h / 2 + 0.1, w / 2 - 0.45, h / 2 + 0.8, 0, 0.3, '#7c5230'); b(w / 2 + 0.45, h / 2 + 0.1, w / 2 + 0.6, h / 2 + 0.8, 0, 0.3, '#7c5230');
        break;
      case 'banheiro': case 'banheiroAcessivel':
        b(0.2, 0.2, 0.65, 0.7, 0, 0.25, '#ffffff');                                                                         // o vaso
        b(w - 0.75, 0.12, w - 0.15, 0.5, 0.3, 0.4, '#ffffff'); b(w - 0.52, 0.2, w - 0.38, 0.4, 0, 0.3, '#e6e6e6');          // a pia
        if (p.tipo === 'banheiroAcessivel') b(0.75, 0.1, 0.85, 0.9, 0.3, 0.34, '#9aa3b0');                                 // a barra de apoio
        break;
      case 'servico':
        b(0.2, 0.15, 0.95, 0.85, 0, 0.6, '#f4f4f2');                                                                        // a máquina de lavar
        break;
      case 'consultorio':
        b(0.2, 0.2, 0.8, Math.min(2.2, h - 0.3), 0, 0.3, '#f4f4f2'); b(0.2, 0.2, 0.8, Math.min(2.2, h - 0.3), 0.3, 0.33, '#7fc8f2'); // a maca
        b(w - 1.2, 0.2, w - 0.2, 0.8, 0, 0.36, '#a8743f');                                                                   // a mesa
        break;
      case 'salaAula':
        b(0.5, 0.05, w - 0.5, 0.15, 0.35, 0.8, '#2f6a4a');                                                                   // o quadro
        for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) b(0.8 + i * (w / 2 - 0.4), 1.3 + j * 1.2, 1.5 + i * (w / 2 - 0.4), 1.8 + j * 1.2, 0, 0.3, '#c9a46a');
        break;
      default:
        if (TIPOS[p.tipo].circulacao) { b(0.15, 0.15, 0.55, 0.55, 0, 0.2, '#c4553c'); b(0.2, 0.2, 0.5, 0.5, 0.2, 0.45, '#3fae5a'); } // um vaso de planta
    }
    return M;
  }

  /* ---------------------------------------------------------------- os BONECOS (família) e o carro */
  // o boneco com os pés em (sx, sy): adulto, criança ou cachorro; passo = 0/1 para andar
  function boneco(g, sx, sy, m, passo, olhando) {
    sx = Math.round(sx); sy = Math.round(sy);
    const K = COR.contorno, rs = [];
    const q = (x, y, w, h, c) => rs.push([x, y, w, h, c]);
    R(g, sx - 3, sy - 1, 7, 2, 'rgba(0,0,0,0.25)');
    if (m.tipo === 'cachorro') {
      const c = m.roupa;
      q(-4, -5, 8, 3, c); q(3, -7, 3, 3, c); q(5, -6, 1, 1, K); q(-5, -7 + passo, 1, 2, c);
      q(-3, -2, 1, 2, c); q(2, -2, 1, 2, c); q(-1 + passo, -2, 1, 2, c); q(3, -8, 1, 1, sombra(c, -0.3));
    } else {
      const cr = m.tipo === 'crianca', H = cr ? -9 : -12;
      const perna = cr ? 3 : 4;
      q(-2, -perna - 1, 2, perna, m.calca); q(1, -perna - 1, 2, perna, m.calca);
      if (passo) { rs[rs.length - 2][1] -= 1; }
      q(-3, H + 4, 7, cr ? 4 : 6, m.roupa);
      q(-4, H + 5, 1, cr ? 3 : 4, m.pele); q(4, H + 5, 1, cr ? 3 : 4, m.pele);
      q(-2, H, 5, 4, m.pele);
      q(-2, H - 1, 5, 2, m.cabelo);
      if (m.estilo === 'longo') { q(-3, H, 1, 5, m.cabelo); q(3, H, 1, 5, m.cabelo); }
      if (m.estilo === 'coque') q(0, H - 2, 2, 1, m.cabelo);
      if (m.estilo === 'cacheado') { q(-3, H - 1, 7, 2, m.cabelo); q(-3, H + 1, 1, 2, m.cabelo); q(3, H + 1, 1, 2, m.cabelo); }
      if (olhando !== 'costas') { q(-1, H + 2, 1, 1, K); q(1, H + 2, 1, 1, K); }
    }
    for (const [x, y, w, h] of rs) R(g, sx + x - 1, sy + y, w + 2, h, K), R(g, sx + x, sy + y - 1, w, h + 2, K);
    for (const [x, y, w, h, c] of rs) R(g, sx + x, sy + y, w, h, c);
  }
  function carro(g, L, x, y, eixo) {
    const P = L.P, z = L.wallH;
    if (eixo === 'x') { caixaIso(g, L, x, y, x + 2.4, y + 1.1, 2, z * 0.35, '#d8433b'); caixaIso(g, L, x + 0.6, y + 0.1, x + 1.8, y + 1.0, z * 0.35, z * 0.62, '#9fd8f5'); }
    else { caixaIso(g, L, x, y, x + 1.1, y + 2.4, 2, z * 0.35, '#d8433b'); caixaIso(g, L, x + 0.1, y + 0.6, x + 1.0, y + 1.8, z * 0.35, z * 0.62, '#9fd8f5'); }
    void P;
  }

  /* ---------------------------------------------------------------- desenha a casa
     e = { k: progresso da obra 0..1, luz: { s: 0..1 (manhã → noite), noite: 0..1 } | null, gente: [...], carro: {x, y, eixo},
           destaque: Set de ids (piso vermelho), falas: [{ x, y, texto, icone }] } */
  const ETAPAS = { piso: [0, 0.18], parede: [0.18, 0.46], aberturas: [0.46, 0.58], telhado: [0.58, 0.8], moveis: [0.8, 1] };
  const prog = (k, et, i, n) => { const [a, b] = ETAPAS[et], d = (b - a) / Math.max(1, n), ini = a + d * i * 0.7; return MG.clamp((k - ini) / Math.max(0.0001, d * 1.6), 0, 1); };
  function desenhaCasa(g, fase, pecas, L, e, t) {
    const P = L.P, G = geometria(fase), W = fase.lote.w, H = fase.lote.h, ps = pecas.filter(posta), mapa = mapaDe(ps), C = circulacao(fase, pecas);
    const ordem = ps.slice().sort((a, b) => (a.x + a.y) - (b.x + b.y)), n = ordem.length, zW = L.wallH;
    // o chão: grama, o lote, a calçada e a rua
    poli(g, [P(-2, -2, 0), P(W + 2, -2, 0), P(W + 2, H + 2, 0), P(-2, H + 2, 0)], '#5d8f46');
    poli(g, [P(0, 0, 0), P(W, 0, 0), P(W, H, 0), P(0, H, 0)], '#6fa356');
    for (let i = 0; i <= W; i++) { const a = P(i, 0, 0), b = P(i, H, 0); g.globalAlpha = 0.08; poli(g, [a, [a[0] + 1, a[1]], [b[0] + 1, b[1]], b], '#ffffff'); g.globalAlpha = 1; }
    for (const lado of fase.ruas) {
      if (lado === 'baixo') { poli(g, [P(-2, H + 0.4, 0), P(W + 2, H + 0.4, 0), P(W + 2, H + 2, 0), P(-2, H + 2, 0)], '#4a4f58'); poli(g, [P(-2, H, 0), P(W + 2, H, 0), P(W + 2, H + 0.4, 0), P(-2, H + 0.4, 0)], '#c9c3b5'); for (let x = -2; x < W + 2; x += 1.2) poli(g, [P(x, H + 1.15, 0), P(x + 0.6, H + 1.15, 0), P(x + 0.6, H + 1.3, 0), P(x, H + 1.3, 0)], '#f2d16b'); }
      if (lado === 'direita') { poli(g, [P(W + 0.4, -2, 0), P(W + 2, -2, 0), P(W + 2, H + 2, 0), P(W + 0.4, H + 2, 0)], '#4a4f58'); poli(g, [P(W, -2, 0), P(W + 0.4, -2, 0), P(W + 0.4, H + 2, 0), P(W, H + 2, 0)], '#c9c3b5'); for (let y = -2; y < H + 2; y += 1.2) poli(g, [P(W + 1.15, y, 0), P(W + 1.3, y, 0), P(W + 1.3, y + 0.6, 0), P(W + 1.15, y + 0.6, 0)], '#f2d16b'); }
      if (lado === 'cima') poli(g, [P(-2, -2, 0), P(W + 2, -2, 0), P(W + 2, -0.4, 0), P(-2, -0.4, 0)], '#4a4f58');
      if (lado === 'esquerda') poli(g, [P(-2, -2, 0), P(-0.4, -2, 0), P(-0.4, H + 2, 0), P(-2, H + 2, 0)], '#4a4f58');
    }
    // o caminho de pedra da rua até a porta
    const el = fase.entrada.lado, ex = G.ent[0], ey = G.ent[1];
    if (el === 'baixo') poli(g, [P(ex + 0.25, G.area.y1, 0), P(ex + 0.75, G.area.y1, 0), P(ex + 0.75, H, 0), P(ex + 0.25, H, 0)], '#d8cdb4');
    if (el === 'direita') poli(g, [P(G.area.x1, ey + 0.25, 0), P(W, ey + 0.25, 0), P(W, ey + 0.75, 0), P(G.area.x1, ey + 0.75, 0)], '#d8cdb4');
    // os pisos (cômodo por cômodo, com poeira quando assentam)
    const JA = new Map(ps.map((p) => [p, janelasDe(fase, mapa, p).janelas]));
    ordem.forEach((p, i) => {
      const kp = prog(e.k, 'piso', i, n);
      if (kp <= 0) return;
      const [w, h] = dims(p), [c1, c2] = pisoDe(p.tipo), dz = calmo() ? 0 : (1 - kp) * 8;
      g.globalAlpha = calmo() ? kp : 1;
      for (let j = 0; j < h; j++) for (let k = 0; k < w; k++) poli(g, [P(p.x + k, p.y + j, dz), P(p.x + k + 1, p.y + j, dz), P(p.x + k + 1, p.y + j + 1, dz), P(p.x + k, p.y + j + 1, dz)], (j + k) % 2 ? c1 : c2);
      g.globalAlpha = 1;
      if (e.destaque && e.destaque.has(p.id)) { g.globalAlpha = calmo() ? 0.35 : 0.2 + 0.25 * (Math.sin(t * 8) * 0.5 + 0.5); poli(g, [P(p.x, p.y, 0), P(p.x + w, p.y, 0), P(p.x + w, p.y + h, 0), P(p.x, p.y + h, 0)], COR.vermelho); g.globalAlpha = 1; }
    });
    // a luz do sol entrando pelas janelas (manchas claras no chão) e os cômodos escuros
    const luz = e.luz;
    if (luz && e.k >= 1) {
      const leste = NORMAL[LADOS[(LADOS.indexOf(fase.norte) + 1) % 4]], norteV = NORMAL[fase.norte];
      const s = luz.s, ang = s * Math.PI, d = [leste[0] * Math.cos(ang) + norteV[0] * Math.sin(ang) * 0.5, leste[1] * Math.cos(ang) + norteV[1] * Math.sin(ang) * 0.5], elev = Math.sin(ang);
      for (const p of ps) {
        const [w, h] = dims(p);
        if (!JA.get(p).length) { g.globalAlpha = 0.38 + 0.2 * luz.noite; poli(g, [P(p.x, p.y, 0), P(p.x + w, p.y, 0), P(p.x + w, p.y + h, 0), P(p.x, p.y + h, 0)], '#141026'); g.globalAlpha = 1; continue; }
        if (luz.noite > 0.5) continue;
        for (const j of JA.get(p)) {
          const nv = NORMAL[j.lado], I = Math.max(0, nv[0] * d[0] + nv[1] * d[1]) * (0.35 + 0.65 * elev);
          if (I <= 0.02) continue;
          const cel = j.livre[Math.floor(j.livre.length / 2)], prof = Math.min(nv[0] ? w : h, 1.3 + (1 - elev) * 1.6), tang = nv[0] ? -d[1] : -d[0];
          let pts;
          if (j.lado === 'cima' || j.lado === 'baixo') { const yb = j.lado === 'cima' ? p.y : p.y + h, sgn = j.lado === 'cima' ? 1 : -1, x0 = cel[0] + 0.1, x1 = cel[0] + 0.9, sh = tang * prof * 0.6; pts = [P(x0, yb, 0), P(x1, yb, 0), P(x1 + sh, yb + sgn * prof, 0), P(x0 + sh, yb + sgn * prof, 0)]; }
          else { const xb = j.lado === 'esquerda' ? p.x : p.x + w, sgn = j.lado === 'esquerda' ? 1 : -1, y0 = cel[1] + 0.1, y1 = cel[1] + 0.9, sh = tang * prof * 0.6; pts = [P(xb, y0, 0), P(xb, y1, 0), P(xb + sgn * prof, y1 + sh, 0), P(xb + sgn * prof, y0 + sh, 0)]; }
          g.globalAlpha = Math.min(0.85, 0.25 + 0.8 * I) * (1 - luz.noite); poli(g, pts, '#fff4a0'); g.globalAlpha = Math.min(0.5, 0.5 * I) * (1 - luz.noite); poli(g, pts, '#ffffff'); g.globalAlpha = 1;
        }
      }
    }
    // cômodo por cômodo, de trás para a frente: paredes do fundo, aberturas, móveis, gente e as paredes da frente (baixas)
    const PT = portasDe(C, ps), gente = e.gente || [];
    const dentro = (m, p) => { const [w, h] = dims(p); return m.x >= p.x && m.y >= p.y && m.x < p.x + w && m.y < p.y + h; };
    const desenhaGente = (lista) => lista.slice().sort((a, b) => (a.x + a.y) - (b.x + b.y)).forEach((m) => { const [sx, sy] = P(m.x, m.y, 0); boneco(g, sx, sy, m.m, m.passo || 0, m.olhando); });
    const foraDeCasa = gente.filter((m) => !ps.some((p) => dentro(m, p)));
    desenhaGente(foraDeCasa.filter((m) => m.x + m.y < Math.min(...ps.map((p) => p.x + p.y), 999)));
    if (e.carro) carro(g, L, e.carro.x, e.carro.y, e.carro.eixo);
    ordem.forEach((p, i) => {
      const [w, h] = dims(p), kw = prog(e.k, 'parede', i, n), ka = prog(e.k, 'aberturas', i, n), km = prog(e.k, 'moveis', i, n);
      const hz = Math.round(zW * (calmo() ? (kw > 0 ? 1 : 0) : MG.suave(0, 1, kw)));
      const corA = '#f4efe3', corB = '#ddd5c4', topo = '#b9ad95';
      const janelas = JA.get(p), portas = PT.get(p) || [];
      const ehEntrada = C.entrada === p;
      const abertura = (lado, frente) => {
        if (ka <= 0) return;
        const alt = frente ? Math.min(hz, Math.round(zW * 0.26)) : zW;
        g.globalAlpha = calmo() ? 1 : ka;
        for (const j of janelas.filter((x) => x.lado === lado)) {
          const cel = j.livre[Math.floor(j.livre.length / 2)], u = lado === 'cima' || lado === 'baixo' ? cel[0] : cel[1];
          const noite = luz && luz.noite > 0.5, vidro = noite ? '#ffe28a' : '#9fd8f5';
          if (frente) naParede(g, L, p, lado, u + 0.15, u + 0.85, Math.max(1, alt - 3), alt, vidro);
          else { naParede(g, L, p, lado, u + 0.12, u + 0.88, zW * 0.3, zW * 0.8, '#7d6a4f'); naParede(g, L, p, lado, u + 0.2, u + 0.8, zW * 0.36, zW * 0.74, vidro); }
        }
        for (const d of portas.filter((x) => x.lado === lado)) {
          if (frente) naParede(g, L, p, lado, d.meio - 0.35, d.meio + 0.35, 0, alt, '#8a5a35');
          else naParede(g, L, p, lado, d.meio - 0.35, d.meio + 0.35, 0, zW * 0.72, '#8a5a35');
        }
        if (ehEntrada && lado === el) {
          const u = el === 'baixo' || el === 'cima' ? ex + 0.5 : ey + 0.5;
          naParede(g, L, p, lado, u - 0.4, u + 0.4, 0, frente ? alt : zW * 0.74, '#c4553c');
        }
        g.globalAlpha = 1;
      };
      if (hz > 0) {
        poli(g, [P(p.x, p.y, 0), P(p.x + w, p.y, 0), P(p.x + w, p.y, hz), P(p.x, p.y, hz)], corA);
        poli(g, [P(p.x, p.y, 0), P(p.x, p.y + h, 0), P(p.x, p.y + h, hz), P(p.x, p.y, hz)], corB);
        poli(g, [P(p.x, p.y, hz), P(p.x + w, p.y, hz), P(p.x + w, p.y, hz + 1.5), P(p.x, p.y, hz + 1.5)], topo);
        poli(g, [P(p.x, p.y, hz), P(p.x, p.y + h, hz), P(p.x, p.y + h, hz + 1.5), P(p.x, p.y, hz + 1.5)], topo);
        abertura('cima', false); abertura('esquerda', false);
      }
      if (km > 0) {
        const pop = calmo() ? 1 : MG.saidaVolta(km);
        for (const [x0, y0, x1, y1, z0, z1, cor] of moveis(p)) caixaIso(g, L, x0, y0, x1, y1, z0 * zW * pop, Math.max(z0 * zW * pop + 1, z1 * zW * pop), cor);
      }
      desenhaGente(gente.filter((m) => dentro(m, p)));
      if (hz > 0) {
        const hf = Math.min(hz, Math.round(zW * 0.26));
        poli(g, [P(p.x, p.y + h, 0), P(p.x + w, p.y + h, 0), P(p.x + w, p.y + h, hf), P(p.x, p.y + h, hf)], corA);
        poli(g, [P(p.x + w, p.y, 0), P(p.x + w, p.y + h, 0), P(p.x + w, p.y + h, hf), P(p.x + w, p.y, hf)], corB);
        poli(g, [P(p.x, p.y + h, hf), P(p.x + w, p.y + h, hf), P(p.x + w, p.y + h, hf + 1.5), P(p.x, p.y + h, hf + 1.5)], topo);
        poli(g, [P(p.x + w, p.y, hf), P(p.x + w, p.y + h, hf), P(p.x + w, p.y + h, hf + 1.5), P(p.x + w, p.y, hf + 1.5)], topo);
        abertura('baixo', true); abertura('direita', true);
        // o nome do cômodo (pequeno, no chão) quando a obra acaba
        if (e.k >= 1 && e.rotulos) { const [sx, sy] = P(p.x + w / 2, p.y + h / 2, 0); escreve(g, MG.cabe(p.nome, (w + h) * L.tw * 0.35), sx, sy + 2, 'rgba(43,34,49,0.55)', { alinha: 'c' }); }
      }
    });
    desenhaGente(foraDeCasa.filter((m) => m.x + m.y >= Math.min(...ps.map((p) => p.x + p.y), 999)));
    // o telhado: desce sobre a casa e depois some (fica transparente para ver o interior)
    const [ta, tb] = ETAPAS.telhado, kt = (e.k - ta) / (tb - ta);
    if (kt > 0 && kt < 1) {
      const desce = calmo() ? 1 : MG.suave(0, 0.55, kt), some = MG.suave(0.6, 1, kt), dz = (1 - desce) * 50;
      g.globalAlpha = 1 - some;
      for (const p of ordem) {
        const [w, h] = dims(p), z = zW + 1.5 + dz;
        poli(g, [P(p.x - 0.1, p.y - 0.1, z), P(p.x + w + 0.1, p.y - 0.1, z), P(p.x + w + 0.1, p.y + h + 0.1, z), P(p.x - 0.1, p.y + h + 0.1, z)], '#c4553c');
        poli(g, [P(p.x + 0.2, p.y + 0.2, z + 3), P(p.x + w - 0.2, p.y + 0.2, z + 3), P(p.x + w - 0.2, p.y + h - 0.2, z + 3), P(p.x + 0.2, p.y + h - 0.2, z + 3)], '#d9693f');
      }
      g.globalAlpha = 1;
    }
    // a noite: tudo escurece e as janelas acendem
    if (luz && luz.noite > 0) {
      g.globalAlpha = 0.55 * luz.noite; R(g, L.r[0], L.r[1], L.r[2], L.r[3], '#0b1030'); g.globalAlpha = 1;
      for (const p of ps) for (const j of JA.get(p)) {
        const cel = j.livre[Math.floor(j.livre.length / 2)], [nx, ny] = NORMAL[j.lado];
        const bx = cel[0] + (nx === 1 ? 0 : nx === -1 ? 1 : 0), by = cel[1] + (ny === 1 ? 0 : ny === -1 ? 1 : 0);
        const pts = nx ? [P(bx, cel[1] + 0.1, 0), P(bx, cel[1] + 0.9, 0), P(bx + nx * 1.2, cel[1] + 1.1, 0), P(bx + nx * 1.2, cel[1] - 0.1, 0)]
          : [P(cel[0] + 0.1, by, 0), P(cel[0] + 0.9, by, 0), P(cel[0] + 1.1, by + ny * 1.2, 0), P(cel[0] - 0.1, by + ny * 1.2, 0)];
        g.globalAlpha = 0.45 * luz.noite; poli(g, pts, '#ffd86a'); g.globalAlpha = 1;
      }
    }
    // as falas por cima de tudo
    for (const f of e.falas || []) balao(g, f.x, f.y, f.texto, f.icone, { maxW: Math.min(160, U.W * 0.5) });
  }
  // onde fica o sol (na tela) no momento s: nasce no leste e se põe no oeste, alto no meio-dia
  function posSol(fase, L, s) {
    const leste = NORMAL[LADOS[(LADOS.indexOf(fase.norte) + 1) % 4]], norteV = NORMAL[fase.norte], ang = s * Math.PI, Rr = Math.max(fase.lote.w, fase.lote.h) * 0.75;
    const cx = fase.lote.w / 2 + (leste[0] * Math.cos(ang) + norteV[0] * 0.35) * Rr, cy = fase.lote.h / 2 + (leste[1] * Math.cos(ang) + norteV[1] * 0.35) * Rr;
    return L.P(cx, cy, L.wallH * 1.5 + Math.sin(ang) * L.wallH * 4);
  }
  function desenhaSol(g, x, y, t) {
    const raio = !calmo() && Math.floor(t * 4) % 2;
    MG.disco(g, x, y, 6, '#f0832a'); MG.disco(g, x, y, 5, '#ffd23a'); R(g, x - 2, y - 3, 2, 2, '#fff6c8');
    for (const [dx, dy] of [[0, -9], [0, 8], [-9, 0], [8, 0]]) R(g, x + dx, y + dy, dx ? 2 : 1, dy ? 2 : 1, '#ffd23a');
    if (raio) for (const [dx, dy] of [[-7, -7], [6, -7], [-7, 6], [6, 6]]) R(g, x + dx, y + dy, 1, 1, '#ffd23a');
  }

  /* ---------------------------------------------------------------- as REAÇÕES da família (os problemas viram falas) */
  const quarto = (p) => (p && p.tipo === 'quarto' ? 'Meu quarto' : p ? (/^(Sala|Cozinha|Recepção|Secretaria|Merenda)/.test(p.nome) ? 'A ' : 'O ') + p.nome.toLowerCase().replace(/^(a|o) /, '') : 'Aqui');
  function reacoes(fase, pecas, res) {
    const ps = pecas.filter(posta), porId = new Map(ps.map((p) => [p.id, p])), out = [];
    const sala = (ids) => ids.map((id) => porId.get(id)).find(Boolean) || null;
    for (const pr of res.problemas) {
      const p = sala(pr.ids);
      const F = {
        semJanela: [quarto(p) + ' não tem janela, tá abafado!', 'suor'],
        solTarde: ['Que sol forte ' + (p && p.tipo === 'sala' ? 'na sala' : 'aqui') + ' à tarde!', 'sol'],
        semPassagem: ['Como eu chego ' + (p && p.tipo === 'quarto' ? 'no meu quarto' : p ? (/^(Sala|Cozinha|Recepção|Secretaria|Merenda|Vacinas)/.test(p.nome) ? 'na ' : 'no ') + p.nome.toLowerCase() : 'lá') + '?', 'pergunta'],
        banheiroCozinha: ['Eca, o banheiro abre na cozinha!', 'suor'],
        recuo: ['O fiscal da prefeitura vai multar a gente!', 'alerta'],
        ocupacao: ['A casa ficou grande demais para o terreno!', 'alerta'],
        orcamento: ['Isso vai custar mais do que a gente tem...', 'moeda'],
        corredor: ['A cadeira de rodas não passa nesse corredor!', 'alerta'],
        banheiroLonge: ['O banheiro acessível ficou longe demais!', 'alerta'],
        entrada: ['A porta da frente dá direto ' + (p && p.tipo === 'quarto' ? 'no quarto' : 'aqui') + '?!', 'pergunta'],
        semEntrada: ['Cadê a porta de entrada?', 'pergunta'],
      }[pr.tipo] || [pr.titulo, 'alerta'];
      out.push({ texto: F[0], icone: F[1], sala: p, problema: pr });
    }
    // os elogios: quarto (ou sala de aula) com o sol bom
    const mapa = mapaDe(ps);
    for (const p of ps) {
      const bom = TIPOS[p.tipo].sol && TIPOS[p.tipo].sol.bom;
      if (!bom) continue;
      const lados = janelasDe(fase, mapa, p).janelas.map((j) => cardinal(j.lado, fase.norte));
      if (lados.some((c) => bom.includes(c))) out.push({ texto: p.tipo === 'quarto' ? 'Que gostoso acordar com esse sol!' : 'Que sala clarinha para estudar!', icone: 'coracao', sala: p });
      else if (p.tipo === 'quarto' && lados.length) out.push({ texto: 'Meu quarto não pega o sol da manhã...', icone: 'chuva', sala: p });
    }
    if (!res.problemas.length) out.unshift({ texto: 'Ficou do jeitinho que eu queria!', icone: 'coracao', sala: null });
    return out.slice(0, 6);
  }

  /* ================================================================ o PEDIDO da cliente (começo da fase) */
  function telaPedido(iFase) {
    const fase = FASES[iFase], c = fase.cliente;
    const botoes = [new MG.Botao({ rotulo: 'Começar o projeto', icone: 'play', principal: true, cor: COR.amarelo, r: () => [Math.round(U.W / 2 - 75), U.H - 30, 150, 22], acao: () => MG.ir(telaFase(iFase)) })];
    let t0 = 0;
    return {
      titulo: ['Fase ' + (iFase + 1) + ' · ' + fase.nome + ' · ' + TITULO, 'Fase ' + (iFase + 1)], botoes,
      entrar() { t0 = 0; MG.SOM.cartao(); },
      update(dt) { t0 += dt; },
      draw(g, t) {
        fundo(g);
        const k = U.emPe ? 5 : 6, px = U.emPe ? Math.round(U.W / 2 - 8 * k) : 30, py = U.emPe ? U.H - 30 - 16 * k - 24 : Math.round(U.H / 2 - 8 * k) + 6;
        retrato(g, px, py, k, c.retrato, t, t0 < 2.4);
        escreve(g, c.nome, px + 8 * k, py + 16 * k + 6, COR.amarelo, { alinha: 'c', sombra: COR.contorno });
        // o pedido no balão (as letras vão aparecendo)
        const n = calmo() ? c.pedido.length : Math.floor(t0 * 40), txt = c.pedido.slice(0, n);
        const bx = U.emPe ? U.W / 2 : px + 16 * k + 90, by = U.emPe ? py - 10 : py + 10;
        if (U.emPe) balao(g, bx, by, txt || ' ', null, { maxW: U.W - 24 });
        else balao(g, px + 16 * k + 6, py + 8 * k, txt || ' ', null, { maxW: Math.min(280, U.W - (px + 16 * k + 30)), esquerda: true });
        escreve(g, 'Fase ' + (iFase + 1) + ' de ' + FASES.length + ' · ' + fase.nome, U.W / 2, ALT + 10, COR.azulC, { alinha: 'c', sombra: COR.contorno });
      },
    };
  }

  /* ================================================================ a CASA PRONTA: obra, mudança, reações e o dia */
  function telaCasa(iFase, pecas, res) {
    const fase = FASES[iFase], G = geometria(fase), ps = pecas.filter(posta), C = circulacao(fase, pecas);
    const DUR_OBRA = calmo() ? 1.4 : 7, DUR_DIA = calmo() ? 3 : 5, DUR_FALA = 2.6;
    const falas = reacoes(fase, pecas, res);
    let etapa = 'obra', t = 0, kObra = 0, gente = [], carroPos = null, iFala = -1, tFala = 0, sDia = 0, avisouEtapa = '';
    const area = () => [4, ALT + 4, U.W - 8, U.H - ALT - 34];
    // os caminhos: da porta da frente até o cômodo, passando pelas portas
    const centro = (p) => { const [w, h] = dims(p); return [p.x + w / 2, p.y + h / 2]; };
    function caminhoAte(alvo, desvio) {
      const pts = [];
      const el = fase.entrada.lado, [ex, ey] = G.ent;
      if (el === 'baixo') pts.push([ex + 0.5 + desvio, fase.lote.h + 0.2], [ex + 0.5, ey + 0.6]);
      else if (el === 'direita') pts.push([fase.lote.w + 0.2, ey + 0.5 + desvio], [ex + 0.6, ey + 0.5]);
      else pts.push([ex + 0.5, ey + 0.5]);
      if (!C.entrada) return pts;
      let destino = alvo && C.ligado.has(alvo) ? alvo : null;
      if (!destino && alvo) { let best = null, bd = 1e9; for (const q of C.ligado) { const [a, b] = centro(q), [c2, d2] = centro(alvo), dd = Math.hypot(a - c2, b - d2); if (dd < bd) { bd = dd; best = q; } } destino = best; }
      if (!destino) destino = C.entrada;
      const cadeia = [];
      for (let q = destino; q && q !== C.entrada; q = C.portas.get(q)) cadeia.unshift(q);
      let atual = C.entrada;
      pts.push(centro(C.entrada));
      for (const q of cadeia) { const pa = parede(atual, q); if (pa) pts.push([(pa.x0 + pa.x1) / 2, (pa.y0 + pa.y1) / 2]); pts.push(centro(q)); atual = q; }
      return pts;
    }
    // quem vai para onde: primeiro os cômodos com fala, depois os quartos e o resto
    function mudanca() {
      const alvos = [];
      for (const f of falas) if (f.sala && !alvos.includes(f.sala)) alvos.push(f.sala);
      for (const p of ps.filter((q) => TIPOS[q.tipo].permanencia)) if (!alvos.includes(p)) alvos.push(p);
      for (const p of ps) if (!alvos.includes(p)) alvos.push(p);
      gente = fase.moradores.map((m, i) => {
        const alvo = m.tipo === 'cachorro' ? alvos[0] : alvos[i % Math.max(1, alvos.length)];
        const pts = caminhoAte(alvo, (i % 3 - 1) * 0.25).map(([x, y], k, arr) => (k === arr.length - 1 ? [x + ((i % 2) - 0.5) * 0.6, y + ((i % 3) - 1) * 0.35] : [x, y]));
        return { m, alvo, pts, i: 0, x: pts[0][0], y: pts[0][1], espera: i * 0.45, passo: 0, dist: 0 };
      });
      if (calmo()) for (const p of gente) { const fim = p.pts[p.pts.length - 1]; p.x = fim[0]; p.y = fim[1]; p.i = p.pts.length; }
    }
    function proximaEtapa() {
      if (etapa === 'obra') { kObra = 1; etapa = 'chegada'; t = 0; const el = fase.entrada.lado; carroPos = el === 'direita' ? { x: fase.lote.w + 0.45, y: -2, eixo: 'y', alvo: G.ent[1] - 2.6 } : { x: -2, y: fase.lote.h + 0.45, eixo: 'x', alvo: G.ent[0] - 2.8 }; if (calmo()) { if (carroPos.eixo === 'x') carroPos.x = carroPos.alvo; else carroPos.y = carroPos.alvo; } MG.SOM.estrela(); return; }
      if (etapa === 'chegada') { if (!gente.length) mudanca(); for (const p of gente) { const fim = p.pts[p.pts.length - 1]; p.x = fim[0]; p.y = fim[1]; p.i = p.pts.length; } etapa = 'falas'; t = 0; iFala = -1; tFala = DUR_FALA; return; }
      if (etapa === 'falas') { etapa = 'dia'; t = 0; return; }
      MG.ir(telaFimFase(iFase, res, pecas, falas));
    }
    const pular = new MG.Botao({ rotulo: 'Pular', cor: COR.creme, r: () => [U.W - 70, U.H - 26, 64, 20], acao: () => proximaEtapa() });
    const fala = () => (etapa === 'falas' && iFala >= 0 && iFala < falas.length ? falas[iFala] : null);
    const quem = (f) => (f && f.sala ? gente.find((p) => p.alvo === f.sala && p.m.tipo !== 'cachorro') : null) || gente.find((p) => p.m.tipo !== 'cachorro') || gente[0];
    return {
      titulo: () => ['Fase ' + (iFase + 1) + ' · ' + fase.nome + ' · ' + TITULO, 'Fase ' + (iFase + 1)],
      botoes: [pular],
      entrar() { MG.SOM.testa(); },
      update(dt) {
        t += dt;
        if (etapa === 'obra') {
          const antes = kObra;
          kObra = Math.min(1, t / DUR_OBRA);
          // a poeira e o som de cada etapa
          for (const et of ['piso', 'parede', 'aberturas', 'telhado', 'moveis']) if (antes < ETAPAS[et][0] && kObra >= ETAPAS[et][0] && avisouEtapa !== et) {
            avisouEtapa = et; MG.SOM[{ piso: 'passa', parede: 'quebra', aberturas: 'clique', telhado: 'virar', moveis: 'estrela' }[et]]();
            if (!calmo()) { const L = isoLay(fase, area()); for (const p of ps) { const [w, h] = dims(p), [sx, sy] = L.P(p.x + w / 2, p.y + h / 2, et === 'telhado' ? L.wallH : 0); MG.estoura(sx, sy, et === 'moveis' ? [COR.amarelo, COR.branco] : ['#d9cdb5', '#b9ad95'], 6, { v: 30, vida: 0.5, faisca: et === 'moveis' }); } }
          }
          if (kObra >= 1) { if (t > DUR_OBRA + 0.6) proximaEtapa(); }
          return;
        }
        if (etapa === 'chegada') {
          if (carroPos) {
            const v = 7 * dt;
            if (carroPos.eixo === 'x' && carroPos.x < carroPos.alvo) { carroPos.x = Math.min(carroPos.alvo, carroPos.x + v); if (carroPos.x >= carroPos.alvo) { MG.SOM.buzina(); mudanca(); } }
            else if (carroPos.eixo === 'y' && carroPos.y < carroPos.alvo) { carroPos.y = Math.min(carroPos.alvo, carroPos.y + v); if (carroPos.y >= carroPos.alvo) { MG.SOM.buzina(); mudanca(); } }
            else if (!gente.length) mudanca();
          }
          let andando = false;
          for (const p of gente) {
            if (p.espera > 0) { p.espera -= dt; andando = true; continue; }
            if (p.i >= p.pts.length) continue;
            andando = true;
            const [tx, ty] = p.pts[p.i], dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy), v = (p.m.tipo === 'cachorro' ? 3.6 : 2.8) * dt;
            if (d <= v) { p.x = tx; p.y = ty; p.i++; } else { p.x += (dx / d) * v; p.y += (dy / d) * v; }
            p.dist += v; p.passo = Math.floor(p.dist * 4) % 2; p.olhando = dy < 0 && Math.abs(dy) > Math.abs(dx) ? 'costas' : '';
          }
          if (gente.length && !andando && t > 1) { if (fase.moradores.some((m) => m.tipo === 'cachorro')) MG.SOM.latido(); etapa = 'falas'; t = 0; iFala = -1; tFala = DUR_FALA; }
          if (t > 12) proximaEtapa();
          return;
        }
        if (etapa === 'falas') {
          tFala += dt;
          if (tFala >= DUR_FALA) { iFala++; tFala = 0; if (iFala >= falas.length) { etapa = 'dia'; t = 0; return; } const f = falas[iFala]; if (f.problema) MG.SOM.erro(); else MG.SOM.moeda(); }
          return;
        }
        if (etapa === 'dia') {
          sDia = calmo() ? Math.min(1.25, Math.floor((t / DUR_DIA) * 4) / 3) : (t / DUR_DIA) * 1.25;
          if (t >= DUR_DIA + 0.8) proximaEtapa();
        }
      },
      draw(g, tt) {
        const A = area();
        R(g, 0, ALT + 2, U.W, U.H - ALT - 2, etapa === 'dia' ? (sDia > 1 ? '#0e1530' : sDia > 0.8 ? '#e08a5a' : sDia < 0.12 ? '#f0b98a' : '#8cc6ea') : '#8cc6ea');
        const L = isoLay(fase, A), f = fala();
        let luz = null;
        if (etapa === 'dia') luz = { s: Math.min(1, sDia), noite: MG.clamp((sDia - 1) / 0.2, 0, 1) };
        // o sol cruzando o céu (no dia)
        if (etapa === 'dia' && sDia <= 1) { const [sx, sy] = posSol(fase, L, Math.min(1, sDia)); desenhaSol(g, sx, Math.max(ALT + 10, sy), tt); }
        const falasDesenho = [];
        if (f) { const p = quem(f); if (p) { const [sx, sy] = L.P(p.x, p.y, 0); falasDesenho.push({ x: sx, y: sy - (p.m.tipo === 'crianca' ? 12 : 16), texto: f.texto, icone: f.icone }); } }
        desenhaCasa(g, fase, pecas, L, { k: kObra, luz, gente, carro: carroPos, destaque: f && f.problema ? new Set(f.problema.ids) : null, falas: falasDesenho }, tt);
        // a legenda de baixo: o que está acontecendo
        const txt = etapa === 'obra' ? 'Construindo a casa...' : etapa === 'chegada' ? (FASES[iFase].moradores.length > 2 && iFase < 3 ? 'A família está se mudando!' : 'Chegando para conhecer!') : etapa === 'falas' ? 'O que acharam (' + Math.max(1, iFala + 1) + '/' + falas.length + ')' : sDia > 1 ? 'Noite: as luzes acendem' : sDia > 0.66 ? 'Tarde: o sol vai para o oeste' : sDia > 0.33 ? 'Meio-dia' : 'Manhã: o sol nasce no leste';
        R(g, 0, U.H - 30, U.W, 30, 'rgba(18,14,24,0.82)');
        if (etapa === 'dia') iconeBalao(g, sDia > 1 ? 'chuva' : 'sol', 8, U.H - 21);
        escreve(g, txt, etapa === 'dia' ? 20 : 8, U.H - 19, COR.creme);
        if (etapa === 'obra') { R(g, 8, U.H - 8, Math.round((U.W - 90) * kObra), 3, COR.amarelo); }
      },
      _teste: () => ({ etapa, kObra, falas: falas.map((x) => x.texto), gente: gente.length }),
    };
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
        <li><b>Orçamento:</b> cada cômodo custa área × preço do m². A barra do painel mostra quanto já gastou.</li>
        <li><b>O "i" azul</b> do painel mostra os recuos, a ocupação e as outras regras do terreno.</li>
      </ul>
      <h3>Depois de entregar</h3>
      <p>A casa é construída na sua frente, a família se muda e diz o que achou de cada cômodo. Depois o dia passa: veja por onde o sol entra nas janelas e quais cômodos ficam escuros.</p>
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
      acao: () => MG.ir(telaPedido(i)),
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
    const fase = FASES[iFase], pecas = novasPecas(fase), cli = fase.cliente;
    let sel = null, arrasto = null, ponteiro = [-99, -99], estado = 'projeto', info = false, infoFixo = false;
    // o layout: o terreno à esquerda (em pé: em cima) e o painel à direita
    function lay() {
      if (U.emPe) { const th = Math.round((U.H - ALT) * 0.5); return { terreno: [4, ALT + 4, U.W - 8, th], painel: [4, ALT + 8 + th, U.W - 8, U.H - ALT - 12 - th] }; }
      const tw = Math.round(U.W * 0.6);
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
    const rectInfo = () => { const P = lay().painel; return [P[0] + P[2] - 18, P[1] + 5, 13, 13]; };
    // a lista: só os cômodos que ainda não estão no lote (os opcionais vêm no fim)
    let topoListaY = 0;
    function linhasLista() {
      const P = lay().painel, lista = pecas.filter((p) => !posta(p)).sort((a, b) => (a.opcional ? 1 : 0) - (b.opcional ? 1 : 0));
      const cols = U.emPe ? 2 : 1, cw = Math.floor((P[2] - 12 - (cols - 1) * 4) / cols), out = [];
      lista.forEach((p, i) => { const c = i % cols, l = Math.floor(i / cols); out.push({ p, r: [P[0] + 6 + c * (cw + 4), topoListaY + l * 14, cw, 13] }); });
      return out;
    }
    function custoAtual() { return pecas.filter(posta).reduce((s, p) => s + dims(p)[0] * dims(p)[1] * TIPOS[p.tipo].custo, 0); }
    function areaAtual() { return pecas.filter(posta).reduce((s, p) => s + dims(p)[0] * dims(p)[1], 0); }
    const maxArea = Math.floor(fase.taxa * fase.lote.w * fase.lote.h);
    function desenhaPainel(g, t) {
      const P = lay().painel;
      MG.caixa(g, P[0], P[1], P[2], P[3], COR.creme);
      const x = P[0] + 6, w = P[2] - 12;
      let y = P[1] + 6;
      // a cliente (retrato pequeno) e o "i" das regras
      retrato(g, x + 2, y + 2, 1, cli.retrato, t, false);
      escreve(g, MG.cabe('Pedido de ' + cli.nome, w - 40), x + 24, y + 2, COR.verdeE);
      if (!U.emPe) escreve(g, MG.cabe(fase.nome, w - 40), x + 24, y + 12, COR.cinzaE);
      const [ix, iy, iw, ih] = rectInfo(), on = info || infoFixo;
      MG.disco(g, ix + 6, iy + 6, 6, COR.contorno); MG.disco(g, ix + 6, iy + 6, 5, on ? COR.amarelo : COR.azul);
      R(g, ix + 6, iy + 3, 1, 1, '#ffffff'); R(g, ix + 6, iy + 5, 1, 4, '#ffffff'); void iw; void ih;
      y += U.emPe ? 22 : 26;
      // o orçamento: uma barra que enche conforme gasta
      const custo = custoAtual(), k = custo / fase.orcamento, passou = k > 1;
      escreve(g, 'Orçamento', x, y, COR.tinta);
      escreve(g, passou ? 'passou ' + reais(custo - fase.orcamento) : 'sobra ' + reais(fase.orcamento - custo), x + w, y, passou ? COR.vermelhoE : COR.verdeE, { alinha: 'd' });
      y += 11;
      R(g, x, y, w, 8, COR.contorno); R(g, x + 1, y + 1, w - 2, 6, '#e0cfa6');
      R(g, x + 1, y + 1, Math.round((w - 2) * Math.min(1, k)), 6, passou ? COR.vermelho : k > 0.85 ? COR.amarelo : COR.verde);
      R(g, x + 1, y + 1, Math.round((w - 2) * Math.min(1, k)), 1, 'rgba(255,255,255,0.35)');
      y += 14;
      // o que falta pôr no lote
      const fl = faltam();
      escreve(g, fl.length ? 'Faltam ' + fl.length + ' cômodo' + (fl.length > 1 ? 's' : '') + ':' : 'Tudo no lote!', x, y, fl.length ? COR.tinta : COR.verdeE);
      y += 12;
      topoListaY = y;
      const linhas = linhasLista();
      for (const { p, r } of linhas) {
        const [cw, ch] = dims(p);
        R(g, r[0], r[1], r[2], r[3], sel === p ? '#fff3b0' : p.opcional ? '#efe6d2' : '#fffaf0');
        R(g, r[0], r[1], 10, r[3], TIPOS[p.tipo].cor); R(g, r[0] + 10, r[1], 1, r[3], COR.contorno);
        escreve(g, MG.cabe(p.nome + (p.opcional ? ' (opcional)' : ''), r[2] - 42), r[0] + 14, r[1] + 3, p.opcional ? COR.cinzaE : COR.tinta);
        escreve(g, cw + '×' + ch, r[0] + r[2] - 3, r[1] + 3, COR.cinzaE, { alinha: 'd' });
      }
      if (!fl.length && !linhas.length) escreve(g, MG.cabe('Clique em Entregar projeto!', w), x, y, COR.cinzaE);
      bEntregar.ativo = !fl.length && estado === 'projeto';
      bEntregar.rotulo = fl.length ? 'Faltam ' + fl.length + ' cômodo' + (fl.length > 1 ? 's' : '') : 'Entregar projeto';
      bGirar.ativo = bTam.ativo = !!sel && estado === 'projeto';
    }
    // a caixa de regras do "i" (ao passar o mouse, ou tocar nele)
    function desenhaInfo(g) {
      if (!(info || infoFixo)) return;
      const reg = fase.regras || {}, fr = fase.ruas.length > 1 ? 'frentes' : 'frente';
      const itens = [
        'Recuos (faixas listradas): ' + fr + ' ' + fase.recuo.frente + ' m, laterais ' + fase.recuo.lateral + ' m, fundo ' + fase.recuo.fundo + ' m. Ali não se constrói.',
        'Ocupação: ' + areaAtual() + ' m² usados de ' + maxArea + ' m² permitidos.',
        'Sala e quartos precisam de uma parede para fora (janela, em azul). Na divisa com o vizinho não pode ter janela.',
        'A seta vermelha é a porta da frente. Todo cômodo precisa de passagem (porta marrom) até ela.',
        'Quarto com janela para o leste ganha o sol da manhã.',
      ];
      if (reg.corredorMin) itens.push('Acessibilidade: corredor com ' + reg.corredorMin + ' m e banheiro acessível até ' + reg.banheiroPerto + ' m da entrada.');
      const w = Math.min(230, U.W - 16), linhas = itens.map((s) => MG.quebra(s, w - 18, 1));
      const h = linhas.reduce((s, l) => s + l.length * 10 + 3, 10);
      const [ix, iy] = rectInfo(), x = Math.max(6, Math.min(U.W - w - 6, ix - w + 14)), y = Math.min(U.H - h - 6, iy + 16);
      MG.caixa(g, x, y, w, h, COR.cremeC);
      let yy = y + 6;
      for (const l of linhas) { R(g, x + 6, yy + 3, 3, 3, COR.azul); l.forEach((s, i) => escreve(g, s, x + 12, yy + i * 10, COR.tinta)); yy += l.length * 10 + 3; }
    }

    // girar e trocar o tamanho (do selecionado, ou do que está sendo arrastado): só se continuar cabendo
    function muda(p, fn) {
      const antes = { tam: p.tam, rot: p.rot };
      fn(p);
      if (posta(p) && !(arrasto && arrasto.p === p)) {
        const [w, h] = dims(p);
        if (!cabe(fase, pecas, p, p.x, p.y, w, h)) { Object.assign(p, antes); aviso('Não cabe aqui', COR.vermelhoC); MG.SOM.erro(); return; }
        avisosDe(p);
      }
      MG.SOM.seleciona();
    }
    const girar = () => { const p = (arrasto && arrasto.p) || sel; if (p) muda(p, (q) => { q.rot = !q.rot; }); };
    const tamanho = (d) => { const p = (arrasto && arrasto.p) || sel; if (p) muda(p, (q) => { const n = TIPOS[q.tipo].tamanhos.length; q.tam = (q.tam + d + n) % n; }); };
    function tira(p) { if (!p) return; p.x = p.y = null; if (sel === p) sel = null; MG.SOM.passa(); }
    // um aviso curto perto do cômodo (ou do ponteiro)
    function aviso(texto, cor, p) {
      let x = ponteiro[0], y = ponteiro[1] - 12;
      if (p && posta(p)) { const L = layoutLote(fase, lay().terreno), [w] = dims(p); x = L.ox + (p.x + w / 2) * L.cs; y = L.oy + p.y * L.cs - 6; }
      MG.flutua(texto, Math.max(50, Math.min(U.W - 50, x)), Math.max(ALT + 12, y), cor || COR.amarelo);
    }
    // depois de pôr um cômodo: avisa se caiu no recuo ou se passou da ocupação
    function avisosDe(p) {
      if (noRecuo(geometria(fase), p)) { aviso('Recuo! Aqui não pode construir', COR.laranja, p); return; }
      const a = areaAtual();
      if (a > maxArea) aviso('Passou da ocupação: ' + a + ' de ' + maxArea + ' m²', COR.laranja, p);
    }
    function celula(px, py, dx, dy) {
      const L = layoutLote(fase, lay().terreno);
      return [Math.round((px - dx - L.ox) / L.cs), Math.round((py - dy - L.oy) / L.cs), L];
    }
    const noTerreno = (x, y) => MG.dentro(x, y, lay().terreno);

    function entregar() {
      if (estado !== 'projeto' || faltam().length) return;
      sel = null; estado = 'entregue'; infoFixo = info = false;
      MG.ir(telaCasa(iFase, pecas, avaliar(fase, pecas)));
    }

    return {
      titulo: () => ['Fase ' + (iFase + 1) + ' · ' + fase.nome + ' · ' + TITULO, 'Fase ' + (iFase + 1) + ' · ' + fase.nome],
      botoes: [bGirar, bTam, bEntregar],
      draw(g, t) {
        fundo(g);
        const L = layoutLote(fase, lay().terreno);
        let fantasma = null;
        if (arrasto && arrasto.moveu) {
          const [w, h] = dims(arrasto.p);
          if (noTerreno(ponteiro[0], ponteiro[1])) {
            const [cx, cy] = celula(ponteiro[0], ponteiro[1], arrasto.dx, arrasto.dy);
            const ok = cabe(fase, pecas, arrasto.p, cx, cy, w, h), pr = Object.assign({}, arrasto.p, { x: cx, y: cy });
            fantasma = { p: arrasto.p, x: cx, y: cy, ok, recuo: ok && noRecuo(geometria(fase), pr) };
          } else fantasma = { p: arrasto.p, solto: true, px: ponteiro[0] - arrasto.dx, py: ponteiro[1] - arrasto.dy };
        }
        desenhaPlanta(g, fase, pecas, L, t, { sel, fantasma, ocultar: arrasto && arrasto.moveu ? arrasto.p : null });
        desenhaPainel(g, t);
      },
      depois(g) { desenhaInfo(g); },
      toque(tipo, x, y) {
        ponteiro = [x, y];
        if (estado !== 'projeto') return;
        if (tipo === 'hover') { info = MG.dentro(x, y, rectInfo()); return; }
        if (tipo === 'down') {
          if (MG.dentro(x, y, rectInfo())) { infoFixo = !infoFixo; MG.SOM.clique(); return; }
          if (infoFixo) { infoFixo = false; }
          const item = linhasLista().find((l) => MG.dentro(x, y, l.r));
          if (item) {
            sel = item.p;
            const L = layoutLote(fase, lay().terreno), [w, h] = dims(item.p);
            arrasto = { p: item.p, dx: Math.round((w * L.cs) / 2), dy: Math.round((h * L.cs) / 2), x0: x, y0: y, moveu: false };
            return;
          }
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
            const [cx, cy] = celula(x, y, a.dx, a.dy), [w, h] = dims(a.p);
            if (cabe(fase, pecas, a.p, cx, cy, w, h)) { a.p.x = cx; a.p.y = cy; MG.SOM.clique(); avisosDe(a.p); }
            else { aviso(cx < 0 || cy < 0 || cx + w > fase.lote.w || cy + h > fase.lote.h ? 'Fora do lote!' : 'Não cabe aqui: já tem cômodo', COR.vermelhoC); MG.SOM.erro(); }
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
        if (ev.key === 'i' || ev.key === 'I') { infoFixo = !infoFixo; return true; }
        return false;
      },
      _teste: () => ({ estado, fase: iFase, pecas, sel, L: (({ cs, ox, oy }) => ({ cs, ox, oy }))(layoutLote(fase, lay().terreno)), lista: linhasLista().map((l) => ({ nome: l.p.nome, r: l.r })), info: rectInfo() }), // (para os testes)
    };
  }

  /* ================================================================ FIM DE FASE: a cliente dá as estrelas e o resumo */
  function telaFimFase(iFase, res, pecas, falas) {
    const fase = FASES[iFase], ultima = iFase === FASES.length - 1, cli = fase.cliente;
    const prog = guardaNota(iFase, res.nota);
    MG.placar.zera(prog.notas.reduce((s, n) => s + (n || 0), 0));
    const total = prog.notas.reduce((s, n) => s + (n || 0), 0);
    const estrelasMedia = Math.round(prog.notas.slice(0, FASES.length).reduce((s, n) => s + estrelasDe(n), 0) / FASES.length);
    MG.gravaMelhor(ID, { estrelas: estrelasMedia, xp: total, tempo_ms: 0 });
    MG.salvaResultado({ minigame: ID, fase: iFase + 1, tempo_ms: 0, estrelas: res.estrelas, xp: res.nota });
    const ganhas = [];
    const dar = (id) => { if (!Figurinhas.tem(id)) { Figurinhas.ganha(id); ganhas.push(FIGURINHAS.find((f) => f.id === id)); } };
    dar('arq_trena');
    if (res.cat.iluminacao === 20) dar('arq_bussola');
    if (res.nota >= 85) dar('arq_planta');
    if (FASES.every((f, i) => (prog.notas[i] || 0) >= 50)) dar('arq_obra');
    const comentario = cli.nota[res.passou ? res.estrelas : 0];
    // o resumo: cada fala da família com a explicação técnica do problema
    const itens = (falas || []).filter((f) => f.problema).map((f) => `<li><b>"${esc(f.texto)}"</b> ${esc(f.problema.texto)}</li>`).join('');
    const elogios = (falas || []).filter((f) => !f.problema && f.icone === 'coracao').map((f) => `<li class="is-ok">"${esc(f.texto)}"</li>`).join('');
    mostrar(`
      <h3>${res.nota >= 85 ? 'Projeto aprovado!' : res.passou ? 'Aprovado com ressalvas' : 'Projeto reprovado: refaça'} · ${res.nota}/100</h3>
      ${itens ? `<h3>O que sentiram (e por quê)</h3><ul>${itens}</ul>` : '<p class="is-bom">Nenhuma reclamação. Todo mundo adorou!</p>'}
      ${elogios ? `<ul>${elogios}</ul>` : ''}
      ${res.dicas.length ? `<h3>Dicas</h3><ul>${res.dicas.slice(0, 3).map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}
      <ul>${CATS.map(([k, n]) => `<li class="${res.cat[k] === 20 ? 'is-ok' : ''}"><b>${n}:</b> ${res.cat[k]}/20</li>`).join('')}</ul>
      ${ganhas.length ? `<p class="is-bom">Figurinha nova: ${ganhas.map((f) => esc(f.nome)).join(', ')}!</p>` : ''}
      ${res.passou && !ultima ? `<button type="button" id="arqProx" data-primario>Próxima fase: ${esc(FASES[iFase + 1].nome)}</button>` : ''}
      ${res.passou && ultima ? '<button type="button" id="arqFim" data-primario>Ver o resultado</button>' : ''}
      <button type="button" id="arqRefaz" ${res.passou ? '' : 'data-primario'}>Refazer a fase</button>
      <button type="button" id="arqFases">Escolher fase</button>
      <button type="button" id="arqSair">${esc(opcoes.rotuloSair || 'Voltar ao jogo')}</button>`);
    if ($('arqProx')) $('arqProx').onclick = () => MG.ir(telaPedido(iFase + 1));
    if ($('arqFim')) $('arqFim').onclick = () => MG.ir(telaFinal());
    $('arqRefaz').onclick = () => MG.ir(telaFase(iFase));
    $('arqFases').onclick = () => MG.ir(telaFases());
    $('arqSair').onclick = () => MG.fechar();
    if (res.passou) MG.SOM.vitoria(); else MG.SOM.derrota();
    let t0 = 0;
    // à esquerda: a cliente com o comentário e as estrelas
    return telaPainel(['Fim da fase ' + (iFase + 1) + ' · ' + TITULO, 'Fim da fase ' + (iFase + 1)], (g, r, t) => {
      const [x, y, w, h] = r;
      t0 = t0 || t;
      R(g, x, y, w, h, '#24304e');
      const k = U.emPe ? Math.max(2, Math.min(4, Math.floor((h - 26) / 16))) : Math.max(2, Math.min(5, Math.floor(Math.min(w, h * 0.6) / 24)));
      const px = U.emPe ? x + 10 : Math.round(x + w / 2 - 8 * k), py = U.emPe ? y + 6 : Math.round(y + h - 16 * k - 34);
      retrato(g, px, py, k, cli.retrato, t, t - t0 < 2);
      escreve(g, cli.nome, px + 8 * k, py + 16 * k + 6, COR.amarelo, { alinha: 'c', sombra: COR.contorno });
      // as estrelas (aparecem uma a uma)
      const ne = res.passou ? res.estrelas : 0, sx0 = U.emPe ? px + 16 * k + 14 : x + w / 2 - 20, sy = U.emPe ? y + 6 : y + 8;
      for (let i = 0; i < 3; i++) {
        const on = i < ne && (calmo() || t - t0 > 0.4 + i * 0.35);
        g.globalAlpha = on ? 1 : 0.25;
        MG.icone(g, 'estrela', sx0 + i * 14, sy, 1);
        g.globalAlpha = 1;
      }
      escreve(g, res.nota + '/100', U.emPe ? sx0 + 46 : x + w / 2, sy + (U.emPe ? 3 : 16), res.passou ? COR.verdeC : COR.vermelhoC, { alinha: U.emPe ? undefined : 'c', contorno: COR.contorno });
      const ic = res.passou ? (res.estrelas === 3 ? 'coracao' : 'sol') : 'chuva';
      if (!U.emPe) balao(g, x + w / 2, py - 4, comentario, ic, { maxW: Math.min(w - 10, 170) });
      else balao(g, px + 16 * k + 4, py + 10 * k, comentario, ic, { maxW: x + w - (px + 16 * k + 16), esquerda: true });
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
