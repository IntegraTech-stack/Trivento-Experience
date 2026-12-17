/* Trivento Experience — minigame de ADS "CAÇA AO PHISHING" (segurança da informação).

   No padrão dos minigames (módulo comum ui-minigame.js, DL.MG): a mesma janela de pixel art, a barra do topo com
   o placar e o "Sair", os botões, o cartão "Entendi", o resultado com 3 critérios, medalha e nível, e as figurinhas.
   As MENSAGENS ficam em mensagens.js (DL.PhishingMensagens), para pôr mais depois.

   Como se joga: mensagens caem do topo, num cartão (remetente, texto, link ou anexo). Para cada uma:
     CONFIAR    pegar com a cesta (setas ← →, A D, mouse ou dedo) ou apertar ↑ (W)
     REPORTAR   apertar R ou clicar no botão "Reportar" do cartão
     IGNORAR    deixar cair no chão: não ganha ponto, mas não perde vida
   O cartão "da vez" (o mais baixo) tem a borda amarela: é nele que ↑ e R agem.
   Acerto: +10 × o combo (x2 a partir de 3 acertos seguidos, x3 a partir de 6, x4 a partir de 9).
   Erro (confiar num golpe ou reportar uma verdadeira): o combo zera, perde 1 vida (são 3) e o jogo pausa com a
   mensagem e o sinal destacado (vermelho no golpe, verde no que mostra que era verdadeira) e uma dica.
   Confiar num ANEXO malicioso: antes da explicação, 2,5 s de "tela travada" (sem tremer com prefers-reduced-motion).

   Telas: início → (Como jogar) → 5 fases (E-mail, SMS, WhatsApp, QR Code, Falso suporte), cada uma com o fim de
   fase (acertos, erros, ignoradas e os sinais que mais passaram) → resultado → o que você aprendeu → figurinha.

   Aberto por DL.Minigames.ads_phishing.abrir(game) (como os outros minigames) ou pela página phishing/index.html. */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {}), MG = DL.MG, DADOS = DL.PhishingMensagens;
  const ID = 'ads_phishing', TITULO = 'Caça ao Phishing';
  const COR = MG.COR, R = MG.R, escreve = MG.escreve, larg = MG.larg, ALT = MG.ALT_BARRA, U = MG.U;
  const { SINAIS, FASES, MENSAGENS } = DADOS;
  const Px = () => DL.Bio && DL.Bio.Px;
  const calmo = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const embaralha = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // a fonte de pixels do jogo não tem "@" (os e-mails!) nem a seta "↑": aqui eles entram na fonte enquanto a página
  // roda (só o desenho, com a mesma largura de 6 px das outras letras). Nada muda no arquivo da fonte.
  (function () {
    const F = DL.MapaBrasil && DL.MapaBrasil.fonte;
    if (!F || F.comArroba) return;
    const EXTRA = { '@': ['.###.', '#...#', '#.###', '#.#.#', '#.###', '#....', '.####'], '↑': ['..#..', '.###.', '#.#.#', '..#..', '..#..', '..#..', '..#..'] };
    const orig = F.texto;
    F.texto = function (g, s, x, y, cor, tam) {
      s = String(s);
      if ((tam == null ? 1 : tam) !== 1 || !/[@↑]/.test(s)) return orig(g, s, x, y, cor, tam);
      let run = '';
      const solta = () => { if (run) { x = orig(g, run, x, y, cor, 1); run = ''; } };
      for (const ch of s) {
        const b = EXTRA[ch];
        if (!b) { run += ch; continue; }
        solta(); g.fillStyle = cor;
        b.forEach((r, j) => { for (let i = 0; i < 5; i++) if (r[i] === '#') g.fillRect(x + i, y + j, 1, 1); });
        x += 6;
      }
      solta();
      return x;
    };
    F.comArroba = true;
  })();
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ================================================================ as regras (puras: dá para testar sem tela) */
  const PONTOS = 10, VIDAS = 3;
  // o que aconteceu com a decisão: 'acerto' | 'erro' | 'ignorada'
  function julgar(m, acao) {
    if (acao === 'ignorar') return 'ignorada';
    if (acao === 'confiar') return m.golpe ? 'erro' : 'acerto';
    return m.golpe ? 'acerto' : 'erro'; // reportar
  }
  // o multiplicador pelo número de acertos seguidos (contando o de agora)
  const multiplicador = (seguidos) => Math.min(4, 1 + Math.floor(seguidos / 3));
  // o anexo era malicioso? (confiar nele trava a tela)
  // o ranking: só quando o minigame estiver no CATALOGO de desafios.js (e na tabela do Supabase); até lá, o recorde
  // fica neste aparelho (MG.gravaMelhor) e nada é enviado
  const noRanking = () => !!(DL.Desafios && DL.Desafios.info && DL.Desafios.info(ID) && DL.Desafios.registrarMinigame);
  const malware = (m) => !!(m.golpe && m.anexo && (m.sinais || []).some((s) => s.tipo === 'anexo'));
  const tiposDe = (m) => Array.from(new Set((m.sinais || []).map((s) => s.tipo)));

  /* ================================================================ figurinhas */
  const FIGURINHAS = [
    { id: 'ads_phish_anzol', nome: 'Anzol Vazio', raridade: 'comum', desenho: 'ads_phish_anzol', frase: 'O golpista joga a isca. Quem olha os sinais não morde.', quando: 'Termine uma partida' },
    { id: 'ads_phish_lupa', nome: 'Olho no Domínio', raridade: 'comum', desenho: 'ads_phish_lupa', frase: 'O domínio de verdade é o final do endereço. Leia até o fim.', quando: 'Barre todos os golpes de uma fase' },
    { id: 'ads_phish_cadeado', nome: 'Senha Guardada', raridade: 'rara', desenho: 'ads_phish_cadeado', frase: 'Senha, código e Pix não se passam por mensagem. Nunca.', quando: 'Termine sem cair em pedido de senha, código ou Pix' },
    { id: 'ads_phish_escudo', nome: 'Escudo Digital', raridade: 'rara', desenho: 'ads_phish_escudo', frase: 'E-mail, SMS, WhatsApp, QR e pop-up: o golpe muda de roupa, os sinais não.', quando: 'Chegue ao fim das 5 fases' },
    { id: 'ads_phish_trofeu', nome: 'Caçador Lendário', raridade: 'lendaria', desenho: 'ads_phish_trofeu', frase: 'Nenhuma isca passou. Você é o firewall humano da turma!', quando: 'Faça um PERFEITO! (3 estrelas)' },
  ];
  const Figurinhas = MG.Colecao('trivento-figurinhas-phishing', FIGURINHAS);
  const f16 = MG.fig16;
  Object.assign(MG.figuras, {
    ads_phish_anzol: f16((r, ln, t) => {
      r(10, 0, 1, 7, '#c9ccd3'); r(9, 7, 1, 4, '#8a8f99'); r(10, 11, 3, 1, '#8a8f99'); r(13, 9, 1, 2, '#8a8f99'); r(12, 8, 1, 1, '#c9ccd3');
      const b = Math.floor(t * 2) % 2;
      r(1, 8 + b, 8, 6, '#1b1422'); r(2, 9 + b, 6, 4, '#f6ecd2'); r(2, 9 + b, 1, 1, '#e0cfa6'); r(3, 10 + b, 1, 1, '#d8433b'); r(4, 11 + b, 2, 1, '#d8433b'); r(6, 10 + b, 1, 1, '#d8433b');
    }),
    ads_phish_lupa: f16((r) => {
      r(3, 1, 7, 1, '#1b1422'); r(2, 2, 1, 7, '#1b1422'); r(10, 2, 1, 7, '#1b1422'); r(3, 9, 7, 1, '#1b1422'); r(3, 2, 7, 7, '#9cc6ff'); r(4, 3, 2, 1, '#ffffff');
      r(5, 5, 3, 1, '#24508f'); r(5, 6, 1, 1, '#24508f'); r(7, 6, 1, 1, '#24508f'); // o "@"
      r(10, 9, 2, 2, '#8a5a35'); r(12, 11, 2, 2, '#8a5a35'); r(14, 13, 1, 1, '#5d3d24');
    }),
    ads_phish_cadeado: f16((r, ln, t) => {
      r(5, 1, 6, 1, '#4d5160'); r(4, 2, 1, 5, '#4d5160'); r(11, 2, 1, 5, '#4d5160'); r(5, 2, 1, 1, '#c9ccd3');
      r(2, 7, 12, 8, '#1b1422'); r(3, 8, 10, 6, '#ffd23a'); r(3, 8, 10, 1, '#fff6c8'); r(7, 10, 2, 3, '#1b1422');
      if (Math.floor(t * 2) % 2) r(13, 6, 1, 1, '#ffffff');
    }),
    ads_phish_escudo: f16((r) => {
      r(2, 1, 12, 1, '#1b1422'); r(1, 2, 1, 8, '#1b1422'); r(14, 2, 1, 8, '#1b1422'); r(2, 10, 2, 2, '#1b1422'); r(12, 10, 2, 2, '#1b1422'); r(4, 12, 2, 2, '#1b1422'); r(10, 12, 2, 2, '#1b1422'); r(6, 14, 4, 1, '#1b1422');
      r(2, 2, 12, 8, '#3d7fd6'); r(4, 10, 8, 2, '#3d7fd6'); r(6, 12, 4, 2, '#3d7fd6'); r(2, 2, 6, 8, '#5f9ae6');
      r(4, 7, 2, 1, '#ffffff'); r(5, 8, 2, 1, '#ffffff'); r(7, 7, 1, 1, '#ffffff'); r(8, 6, 1, 1, '#ffffff'); r(9, 5, 1, 1, '#ffffff'); r(10, 4, 1, 1, '#ffffff');
    }),
    ads_phish_trofeu: f16((r, ln, t) => {
      r(3, 1, 10, 7, '#c99a12'); r(4, 1, 8, 6, '#ffd23a'); r(5, 2, 2, 3, '#fff6c8'); r(1, 2, 2, 1, '#c99a12'); r(1, 2, 1, 3, '#c99a12'); r(13, 2, 2, 1, '#c99a12'); r(14, 2, 1, 3, '#c99a12');
      r(7, 8, 2, 3, '#c99a12'); r(4, 11, 8, 2, '#8a5a35'); r(3, 13, 10, 2, '#5d3d24');
      if (Math.floor(t * 3) % 2) { r(1, 0, 1, 1, '#ffffff'); r(14, 7, 1, 1, '#ffffff'); }
    }),
  });

  /* ================================================================ abrir e fechar */
  let game = null, aberto = false, opcoes = {}, conteudo = null, painel = null;
  let partida = null; // { fase (índice), vidas, seguidos, pontos, t0, total, passou, errosVistos, fasesFeitas, fasesLimpas }
  const teclas = new Set();
  function abrir(jogo, o) {
    game = jogo || DL.game || null;
    opcoes = o || {};
    aberto = true;
    if (!conteudo) { conteudo = document.createElement('div'); conteudo.id = 'phishConteudo'; conteudo.hidden = true; document.body.appendChild(conteudo); painel = MG.PainelHTML(conteudo); }
    MG.abrir(game, telaInicio(), { rotulo: 'Minigame de ADS: ' + TITULO, placar: 0, aoFechar });
  }
  function aoFechar() {
    aberto = false; teclas.clear(); partida = null;
    window.removeEventListener('keyup', soltaTecla, true);
    if (opcoes.aoFechar) try { opcoes.aoFechar(); } catch (e) { console.warn('[Phishing] aoFechar', e); }
  }
  function soltaTecla(ev) { teclas.delete(ev.code); }
  function mostrar(html) { conteudo.innerHTML = html; painel.topo(); }
  const $ = (id) => document.getElementById(id);

  // uma tela só com o painel (HTML desenhado em pixel), sobre o fundo de pontinhos do DataLab
  function fundo(g) { const P = Px(); if (P && P.dither) P.dither(g, 0, 0, U.W, U.H, '#1c2540', '#18203a'); else R(g, 0, 0, U.W, U.H, '#1a2240'); }
  function rectPainel() { const w = Math.min(U.W - 16, 330); return [Math.round((U.W - w) / 2), ALT + 8, w, U.H - ALT - 14]; }
  function telaPainel(titulo, extra) {
    let segura = false;
    return Object.assign({
      titulo,
      draw(g, t) {
        fundo(g);
        const [px, py, pw, ph] = rectPainel();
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

  /* ================================================================ desenhos pequenos (pixel art) */
  // o envelope com o anzol (tela de início)
  function anzolEnvelope(g, cx, cy, t, k) {
    k = k || 3;
    const b = calmo() ? 0 : Math.round(Math.sin(t * 2) * 2);
    const r = (x, y, w, h, c) => R(g, cx + x * k, cy + y * k + b, w * k, h * k, c);
    r(0, -14, 1, 9, '#c9ccd3'); r(0, -5, 1, 4, '#8a8f99'); r(-3, -1, 4, 1, '#8a8f99'); r(-3, -3, 1, 2, '#8a8f99'); r(-2, -4, 1, 1, '#c9ccd3');
    r(-8, -1, 16, 11, COR.contorno); r(-7, 0, 14, 9, COR.creme); r(-7, 0, 14, 1, COR.cremeC);
    for (let i = 0; i < 7; i++) { r(-7 + i, 1 + i * 0.6 | 0, 1, 1, COR.cremeE); r(6 - i, 1 + i * 0.6 | 0, 1, 1, COR.cremeE); }
    r(-1, 4, 2, 2, COR.vermelho);
  }
  // o vírus (12 × 12), para a tela travada
  const VIRUS = ['....k..k....', '.k..kkkk..k.', '..kkvvvvkk..', '..kvvvvvvk..', 'kkvwkvvwkvkk', '..kvvvvvvk..', '..kvvrrvvk..', 'kkkvvvvvvkkk', '..kkvvvvkk..', '.k..kkkk..k.', '....k..k....', '............'];
  const PAL_VIRUS = { k: '#1b1422', v: '#62f29b', w: '#ffffff', r: '#d8433b' };
  const virus = (g, x, y, k) => MG.mapa(g, VIRUS, Math.round(x), Math.round(y), PAL_VIRUS, k || 1);
  function iconeCanal(g, canal, x, y, cor) {
    const r = (a, b, w, h) => R(g, x + a, y + b, w, h, cor);
    if (canal === 'email') { r(0, 1, 9, 6); R(g, x + 1, y + 2, 7, 4, 'rgba(0,0,0,0.25)'); r(1, 2, 1, 1); r(2, 3, 1, 1); r(3, 4, 3, 1); r(6, 3, 1, 1); r(7, 2, 1, 1); }
    else if (canal === 'sms') { r(0, 0, 9, 6); r(1, 6, 2, 1); R(g, x + 2, y + 2, 1, 1, 'rgba(0,0,0,0.35)'); R(g, x + 4, y + 2, 1, 1, 'rgba(0,0,0,0.35)'); R(g, x + 6, y + 2, 1, 1, 'rgba(0,0,0,0.35)'); }
    else if (canal === 'whats') { MG.disco(g, x + 4, y + 3, 4, cor); r(0, 6, 2, 2); R(g, x + 3, y + 2, 3, 2, 'rgba(0,0,0,0.3)'); }
    else if (canal === 'qr') { r(0, 0, 3, 3); r(6, 0, 3, 3); r(0, 6, 3, 3); r(4, 4, 1, 1); r(6, 6, 1, 1); r(8, 8, 1, 1); r(4, 7, 1, 2); }
    else { r(0, 0, 9, 8); R(g, x + 1, y + 2, 7, 5, 'rgba(0,0,0,0.3)'); R(g, x + 4, y + 3, 1, 2, cor); R(g, x + 4, y + 6, 1, 1, cor); }
  }
  function qrDesenho(g, x, y, semente) {
    R(g, x, y, 21, 21, '#ffffff');
    for (let j = 0; j < 19; j++) for (let i = 0; i < 19; i++) {
      const canto = (i < 5 && j < 5) || (i > 13 && j < 5) || (i < 5 && j > 13);
      if (canto) continue;
      if (((i * 7 + j * 13 + semente * 5 + (i * j) % 7) % 5) < 2) R(g, x + 1 + i, y + 1 + j, 1, 1, COR.contorno);
    }
    for (const [a, b] of [[1, 1], [15, 1], [1, 15]]) { R(g, x + a, y + b, 5, 5, COR.contorno); R(g, x + a + 1, y + b + 1, 3, 3, '#ffffff'); R(g, x + a + 2, y + b + 2, 1, 1, COR.contorno); }
  }

  /* ================================================================ o CARTÃO da mensagem */
  const ESTILO = {
    email: { faixa: '#3d7fd6', corpo: '#f6ecd2', rotulo: 'E-MAIL', de: 'De: ' },
    sms: { faixa: '#5d6b80', corpo: '#eef1f5', rotulo: 'SMS', de: 'De: ' },
    whats: { faixa: '#2f9e5b', corpo: '#e3f7d9', rotulo: 'WHATSAPP', de: 'De: ' },
    qr: { faixa: '#d9762a', corpo: '#fbf1e2', rotulo: 'QR CODE', de: 'Onde: ' },
    suporte: { faixa: '#c23a33', corpo: '#ffffff', rotulo: 'ALERTA', de: 'Origem: ' },
  };
  const canalDe = (m) => FASES[m.fase - 1].canal;
  const LH = 10, PAD = 5, FAIXA = 12, BTN_H = 13;
  // quebra o texto em linhas guardando o índice de cada pedaço (para destacar trechos)
  function quebraIdx(s, maxW) {
    const linhas = [];
    let i = 0;
    while (i < s.length) {
      while (s[i] === ' ') i++;
      if (i >= s.length) break;
      let fim = i, ultimoOk = -1;
      for (;;) {
        let j = fim;
        while (j < s.length && s[j] !== ' ') j++;
        if (larg(s.slice(i, j), 1) <= maxW) { ultimoOk = j; fim = j; if (j >= s.length) break; fim = j + 1; } else break;
      }
      if (ultimoOk < 0) { let j = i + 1; while (j < s.length && larg(s.slice(i, j + 1), 1) <= maxW) j++; ultimoOk = j; } // palavra maior que a linha
      linhas.push([i, ultimoOk]);
      i = ultimoOk;
    }
    return linhas.length ? linhas : [[0, 0]];
  }
  // as partes do cartão: [{ campo, s (com o rótulo), ini (onde o valor começa), cor, sub (sublinhado) }]
  function partes(m) {
    const E = ESTILO[canalDe(m)], ps = [{ campo: 'de', s: E.de + m.de, ini: E.de.length, cor: COR.cinzaE }, { campo: 'texto', s: m.texto, ini: 0, cor: COR.tinta }];
    if (m.link) { const r = m.fase === 4 ? 'Leva para: ' : 'Link: '; ps.push({ campo: 'link', s: r + m.link, ini: r.length, cor: COR.azulE, sub: true }); }
    if (m.anexo) { const r = m.fase === 4 ? 'Baixa: ' : 'Anexo: '; ps.push({ campo: 'anexo', s: r + m.anexo, ini: r.length, cor: COR.roxo }); }
    return ps;
  }
  function layoutCartao(m, w, comBotao) {
    const qr = m.fase === 4, tw = w - PAD * 2 - (qr ? 26 : 0);
    const ps = partes(m).map((p) => Object.assign(p, { linhas: quebraIdx(p.s, p.campo === 'texto' ? tw : w - PAD * 2) }));
    let h = FAIXA + 4;
    for (const p of ps) { p.y = h; h += p.linhas.length * LH + (p.campo === 'texto' ? 3 : 1); }
    if (qr) h = Math.max(h, FAIXA + 4 + LH + 25);
    h += comBotao ? BTN_H + 6 : 4;
    return { ps, h, w, qr };
  }
  // escreve as linhas de uma parte, com os trechos marcados: faixas = [{ i0, i1, tipo: 'mau' | 'bom' }]
  function escreveParte(g, p, x, y, faixas, tw) {
    p.linhas.forEach(([a, b], k) => {
      let cx = x;
      const yy = y + k * LH;
      let i = a;
      while (i < b) {
        const f = faixas.find((q) => i >= q.i0 && i < q.i1);
        let j = i + 1;
        while (j < b && faixas.find((q) => j >= q.i0 && j < q.i1) === f) j++;
        const pedaco = p.s.slice(i, j), w = larg(pedaco, 1);
        let cor = i < p.ini ? COR.cinzaE : p.cor;
        if (f) { R(g, cx - 1, yy - 2, w + 2, LH, f.tipo === 'mau' ? '#ffc2b8' : '#c4efc9'); cor = f.tipo === 'mau' ? COR.vermelhoE : COR.verdeE; }
        escreve(g, pedaco, cx, yy, cor);
        if (p.sub && j > p.ini) { const x0 = i < p.ini ? cx + larg(p.s.slice(i, p.ini), 1) + 1 : cx; R(g, x0, yy + 8, cx + w - x0, 1, cor); }
        if (f && f.tipo === 'mau') R(g, cx - 1, yy + 8, w + 2, 1, COR.vermelho);
        cx += w + (pedaco.endsWith(' ') ? 0 : 1);
        if (pedaco.endsWith(' ')) cx += 0;
        i = j;
      }
    });
    return tw;
  }
  // desenha o cartão; o: { destaque (o da vez), marcas: 'erro' (mostra os sinais) | 'ok' (mostra o que era confiável), t, botao }
  function desenhaCartao(g, m, x, y, w, o) {
    o = o || {};
    const L = o.L || layoutCartao(m, w, o.botao), E = ESTILO[canalDe(m)], h = L.h;
    x = Math.round(x); y = Math.round(y);
    MG.caixa(g, x, y, w, h, E.corpo);
    R(g, x + 2, y + 2, w - 4, FAIXA - 1, E.faixa); R(g, x + 2, y + FAIXA + 1, w - 4, 1, 'rgba(0,0,0,0.25)');
    iconeCanal(g, canalDe(m), x + 5, y + 3, '#ffffff');
    escreve(g, E.rotulo, x + 17, y + 4, '#ffffff');
    if (canalDe(m) === 'suporte') { R(g, x + w - 26, y + 5, 5, 1, '#ffffff'); R(g, x + w - 18, y + 4, 4, 4, '#ffffff'); R(g, x + w - 17, y + 5, 2, 2, E.faixa); for (let i = 0; i < 4; i++) { R(g, x + w - 10 + i, y + 4 + i, 1, 1, '#ffffff'); R(g, x + w - 7 - i, y + 4 + i, 1, 1, '#ffffff'); } }
    // os trechos marcados (na explicação)
    const marcas = (campo, p) => {
      const lista = o.marcas === 'erro' ? (m.sinais || []).filter((s) => s.campo === campo) : o.marcas === 'ok' ? (m.ok || []).filter((s) => s.campo === campo) : [];
      return lista.map((s) => { const i = p.s.indexOf(s.trecho, p.ini); return i < 0 ? null : { i0: i, i1: i + s.trecho.length, tipo: o.marcas === 'erro' ? 'mau' : 'bom' }; }).filter(Boolean);
    };
    for (const p of L.ps) {
      const px = x + PAD + (L.qr && p.campo === 'texto' ? 26 : 0);
      escreveParte(g, p, px, y + p.y + 2, marcas(p.campo, p));
    }
    if (L.qr) { const tp = L.ps.find((p) => p.campo === 'texto'); R(g, x + PAD - 1, y + tp.y + 1, 23, 23, COR.contorno); qrDesenho(g, x + PAD, y + tp.y + 2, m.de.length); }
    // o botão Reportar (e a dica de confiar, no cartão da vez)
    if (o.botao) {
      const bw = 68, bx = x + w - bw - 4, by = y + h - BTN_H - 4;
      MG.caixa(g, bx, by, bw, BTN_H, o.apertado ? COR.vermelhoE : COR.vermelho, { sombra: !o.apertado });
      escreve(g, 'R', bx + 6, by + 3, COR.amarelo); escreve(g, 'Reportar', bx + 14, by + 3, '#ffffff');
      o.rectBotao = [bx, by, bw, BTN_H];
      if (o.destaque) {
        const ax = x + 6, ay = y + h - BTN_H - 1;
        R(g, ax + 2, ay, 1, 1, COR.verdeE); R(g, ax + 1, ay + 1, 3, 1, COR.verdeE); R(g, ax, ay + 2, 5, 1, COR.verdeE); R(g, ax + 2, ay + 3, 1, 4, COR.verdeE);
        escreve(g, 'confiar', ax + 8, ay + 1, COR.verdeE);
      }
    }
    if (o.destaque) {
      const k = calmo() || Math.floor((o.t || 0) * 3) % 3 ? 1 : 0;
      if (k) { R(g, x - 3, y - 3, w + 6, 1, COR.amarelo); R(g, x - 3, y + h + 2, w + 6, 1, COR.amarelo); R(g, x - 3, y - 3, 1, h + 6, COR.amarelo); R(g, x + w + 2, y - 3, 1, h + 6, COR.amarelo); }
    }
    return L;
  }

  /* ================================================================ INÍCIO */
  function telaInicio() {
    const melhor = MG.melhor(ID);
    const botoes = [
      new MG.Botao({ rotulo: 'Jogar', icone: 'play', principal: true, cor: COR.amarelo, r: () => posBotao(0), acao: () => novaPartida() }),
      new MG.Botao({ rotulo: 'Como jogar', icone: 'livro', cor: COR.creme, r: () => posBotao(1), acao: () => MG.ir(telaComoJogar()) }),
      new MG.Botao({ rotulo: 'Figurinhas ' + Figurinhas.total() + '/' + FIGURINHAS.length, icone: 'estrela', cor: COR.creme, r: () => posBotao(2), acao: () => MG.ir(telaAlbum()) }),
    ];
    function posBotao(i) {
      const w = 120, h = 20;
      if (U.emPe) return [Math.round(U.W / 2 - w / 2), U.H - 92 + i * 26, w, h];
      return [Math.round(U.W / 2 - w / 2), Math.round(U.H * 0.56) + i * 25, w, h];
    }
    return {
      titulo: [TITULO + ' · ADS', TITULO],
      botoes,
      draw(g, t) {
        fundo(g);
        // as mensagens caindo ao fundo (enfeite)
        for (let i = 0; i < 7; i++) {
          const x = ((i * 67) % (U.W - 30)) + 6, y = ALT + ((t * (8 + (i % 3) * 3) + i * 47) % (U.H - ALT)) - 10;
          g.globalAlpha = 0.25; R(g, x, y, 22, 14, i % 3 === 0 ? COR.vermelho : COR.creme); R(g, x, y, 22, 3, i % 2 ? '#3d7fd6' : '#2f9e5b'); g.globalAlpha = 1;
        }
        const ty = U.emPe ? ALT + 70 : ALT + 46;
        anzolEnvelope(g, Math.round(U.W / 2), ty - (U.emPe ? 22 : 18), t, U.emPe ? 3 : 2);
        const grande = larg('CAÇA AO PHISHING', 2) <= U.W - 16;
        escreve(g, 'CAÇA AO PHISHING', U.W / 2, ty + 14, COR.amarelo, { esc: grande ? 2 : 1, alinha: 'c', contorno: COR.contorno });
        escreve(g, 'ADS · Segurança da Informação', U.W / 2, ty + (grande ? 34 : 26), COR.azulC, { alinha: 'c', sombra: COR.contorno });
        const sub = U.emPe ? ['Confie no que é verdadeiro.', 'Reporte o golpe.'] : ['Confie no que é verdadeiro. Reporte o golpe.'];
        sub.forEach((s, i) => escreve(g, s, U.W / 2, ty + (grande ? 48 : 40) + i * 11, COR.creme, { alinha: 'c', sombra: COR.contorno }));
        if (melhor) escreve(g, 'Recorde: ' + melhor.xp + ' pts', U.W / 2, U.H - 12, COR.cinzaC, { alinha: 'c' });
      },
    };
  }

  /* ================================================================ COMO JOGAR */
  function telaComoJogar() {
    mostrar(`
      <h3>Como jogar</h3>
      <p>Mensagens caem do topo. Para cada uma, decida:</p>
      <ul>
        <li><b>Confiar:</b> pegue com a cesta (setas ou A e D, mouse ou dedo) ou aperte a seta para cima (ou W).</li>
        <li><b>Reportar:</b> aperte R ou clique em "Reportar" no cartão.</li>
        <li><b>Ignorar:</b> deixe cair no chão. Não ganha ponto, mas não perde vida.</li>
      </ul>
      <p class="obs">A borda amarela mostra a mensagem da vez: é nela que a seta para cima e o R agem.</p>
      <h3>Pontos e vidas</h3>
      <ul>
        <li>Acerto: +10 pontos. Acertos seguidos multiplicam: x2, x3, x4.</li>
        <li>Erro: o combo zera e você perde 1 das 3 vidas. O jogo para e mostra o sinal.</li>
        <li>Abrir um anexo malicioso trava a tela por uns segundos.</li>
      </ul>
      <h3>Os sinais de golpe</h3>
      <ul>${Object.values(SINAIS).map((s) => `<li><b>${esc(s.nome)}:</b> ${esc(s.texto)} Ex.: "${esc(s.exemplo)}"</li>`).join('')}</ul>
      <p class="obs">Mensagem verdadeira não tem nenhum desses sinais. Todas as empresas do jogo são inventadas.</p>
      <h3>As 5 fases</h3>
      <ol>${FASES.map((f) => `<li>${esc(f.nome)}</li>`).join('')}</ol>
      <button type="button" id="phishJogar" data-primario>Jogar</button>
      <button type="button" id="phishVoltar">Voltar</button>`);
    $('phishJogar').onclick = () => novaPartida();
    $('phishVoltar').onclick = () => MG.ir(telaInicio());
    return telaPainel(['Como jogar · ' + TITULO, 'Como jogar']);
  }

  /* ================================================================ a PARTIDA */
  const novoContador = () => ({ acertos: 0, erros: 0, ignoradas: 0, golpes: 0, barrados: 0, verdadeiras: 0, confiadas: 0, passou: {} });
  function novaPartida() {
    MG.placar.zera(0);
    partida = { fase: 0, vidas: VIDAS, seguidos: 0, pontos: 0, t0: performance.now(), total: novoContador(), errosVistos: [], fasesFeitas: 0, fasesLimpas: 0, caiuEmDados: false };
    partida.servidor = noRanking() ? DL.Desafios.iniciarMinigame(ID) : Promise.resolve(null);
    MG.ir(telaJogo(0));
  }
  // conta a decisão nos contadores (da fase e da partida)
  function conta(c, m, res, acao) {
    if (res === 'acerto') c.acertos++; else if (res === 'erro') c.erros++; else c.ignoradas++;
    if (m.golpe) {
      c.golpes++;
      if (acao === 'reportar') c.barrados++;
      else for (const tp of tiposDe(m)) c.passou[tp] = (c.passou[tp] || 0) + 1; // confiou ou deixou cair: o golpe passou
    } else { c.verdadeiras++; if (acao === 'confiar') c.confiadas++; }
  }

  const INTRO = {
    1: 'Olhe o remetente e o link até o fim. O domínio de verdade é a parte final do endereço.',
    2: 'No SMS, o golpe costuma vir de um celular comum, com link curto e pressa.',
    3: 'No WhatsApp, cuidado com "parente de número novo" e com quem pede Pix ou código.',
    4: 'Antes de pagar ou digitar algo, olhe para onde o QR leva e quem recebe o Pix.',
    5: 'Suporte de verdade não aparece em pop-up pedindo para ligar, pagar ou instalar algo.',
  };

  function telaJogo(iFase) {
    const F = FASES[iFase], st = novoContador();
    const fila = embaralha(MENSAGENS.filter((m) => m.fase === F.n));
    let ativos = [], espera = 1.2, cestaX = U.W / 2, alvoX = null, estado = 'jogo', pausa = null, t = 0, total = fila.length, vistas = 0;
    let botaoApertado = null, introVista = false;
    const entendi = new MG.Botao({ rotulo: 'Entendi', principal: true, visivel: false, cor: COR.amarelo, pulsa: true, r: () => (pausa && pausa.rBotao) || [0, 0, 0, 0], acao: () => continuar() });

    // a área de jogo, a cesta e o tamanho dos cartões
    const topo = () => ALT + 18, cestaY = () => U.H - 20, CESTA_W = 46;
    const largCartao = () => (U.emPe ? U.W - 16 : Math.min(196, Math.floor((U.W - 26) / 2)));
    function solta(n) {
      const w = largCartao();
      for (let k = 0; k < n && fila.length; k++) {
        const m = fila.shift(), L = layoutCartao(m, w, true);
        let x;
        if (U.emPe) x = 8;
        else if (n > 1) x = k === 0 ? 8 : U.W - 8 - w;
        else x = 8 + Math.random() * (U.W - 16 - w);
        const y = topo() - L.h - (U.emPe && k > 0 ? L.h + 14 : 0) - (n > 1 && !U.emPe ? k * 30 : 0);
        const vel = (cestaY() - topo() + L.h) / F.queda;
        ativos.push({ m, x, y, w, L, vel, o: {} });
        vistas++;
      }
    }
    const daVez = () => ativos.reduce((a, c) => (!a || c.y + c.L.h > a.y + a.L.h ? c : a), null);

    function decide(c, acao) {
      ativos = ativos.filter((x) => x !== c);
      const m = c.m, res = julgar(m, acao);
      conta(st, m, res, acao); conta(partida.total, m, res, acao);
      const cx = c.x + c.w / 2, cy = Math.min(c.y + c.L.h / 2, U.H - 30);
      if (res === 'acerto') {
        partida.seguidos++;
        const mult = multiplicador(partida.seguidos), pts = PONTOS * mult;
        partida.pontos += pts; MG.placar.soma(pts);
        MG.flutua('+' + pts + (mult > 1 ? ' x' + mult : ''), cx, cy, COR.verdeC);
        MG.estoura(cx, cy, acao === 'reportar' ? [COR.vermelhoC, COR.amarelo] : [COR.verdeC, COR.amarelo], 14, { faisca: true });
        if (acao === 'reportar') MG.SOM.zap(); else MG.SOM.moeda();
        if (mult > 1 && partida.seguidos % 3 === 0) MG.banner('COMBO x' + mult + '!', COR.roxo, 0.9);
      } else if (res === 'ignorada') {
        MG.flutua('ignorada', cx, U.H - 26, COR.cinzaC);
        // (ignorar não muda o combo)
      } else {
        partida.seguidos = 0; partida.vidas--;
        if (acao === 'confiar' && m.golpe && tiposDe(m).includes('dados')) partida.caiuEmDados = true;
        partida.errosVistos.push({ m, acao });
        MG.SOM.erro();
        estado = malware(m) && acao === 'confiar' ? 'malware' : 'explica';
        pausa = { m, acao, t: 0 };
        if (estado === 'malware') MG.SOM.alarme();
      }
    }
    function continuar() {
      estado = 'jogo'; pausa = null; entendi.visivel = false;
      if (partida.vidas <= 0) MG.ir(telaFinal(false));
    }

    function update(dt) {
      t += dt;
      if (MG.cartaoAberto()) return;
      if (!introVista) { introVista = true; MG.banner('Fase ' + F.n + ' · ' + F.nome, COR.azul, 1.3); MG.cartao({ titulo: 'FASE ' + F.n + ' · ' + F.nome.toUpperCase(), texto: INTRO[F.n], cor: COR.azulC }); return; }
      if (estado === 'malware') {
        pausa.t += dt;
        if (!calmo()) MG.tremer(0.12);
        if (pausa.t >= 2.6) { estado = 'explica'; pausa.t = 0; }
        return;
      }
      if (estado === 'explica') { pausa.t += dt; entendi.visivel = pausa.t > 0.3; return; }
      // a cesta: teclado ou o ponteiro
      const vel = 190;
      if (teclas.has('ArrowLeft') || teclas.has('KeyA')) { cestaX -= vel * dt; alvoX = null; }
      if (teclas.has('ArrowRight') || teclas.has('KeyD')) { cestaX += vel * dt; alvoX = null; }
      if (alvoX != null) cestaX += (alvoX - cestaX) * Math.min(1, dt * 14);
      cestaX = MG.clamp(cestaX, CESTA_W / 2 + 2, U.W - CESTA_W / 2 - 2);
      // as mensagens caem
      for (const c of ativos.slice()) {
        c.y += c.vel * dt;
        const base = c.y + c.L.h;
        if (!c.passou && base >= cestaY() && base <= cestaY() + 8) {
          const sobre = Math.min(c.x + c.w, cestaX + CESTA_W / 2) - Math.max(c.x, cestaX - CESTA_W / 2);
          if (sobre >= 12) { decide(c, 'confiar'); if (estado !== 'jogo') return; continue; }
        }
        if (base > cestaY() + 8) c.passou = true;
        if (c.y > U.H) { decide(c, 'ignorar'); }
      }
      // a próxima (às vezes duas juntas nas fases mais altas)
      if (!ativos.length && fila.length) {
        espera -= dt;
        if (espera <= 0) { solta(fila.length >= 2 && Math.random() < F.duplas ? 2 : 1); espera = 0.7; }
      }
      if (!ativos.length && !fila.length && estado === 'jogo') fimDaFase();
    }
    function fimDaFase() {
      estado = 'fim';
      partida.fasesFeitas = iFase + 1;
      if (st.golpes && st.barrados === st.golpes) partida.fasesLimpas++;
      MG.SOM.vitoria();
      MG.ir(telaFimFase(iFase, st));
    }

    // a explicação (o jogo pausado): a mensagem com o sinal destacado + o que olhar da próxima vez
    function desenhaExplicacao(g) {
      g.globalAlpha = 0.78; R(g, 0, ALT + 3, U.W, U.H - ALT - 3, '#07040c'); g.globalAlpha = 1;
      const m = pausa.m, golpe = m.golpe, lado = !U.emPe;
      const cw = lado ? Math.min(186, Math.floor((U.W - 30) / 2)) : U.W - 20;
      const L = layoutCartao(m, cw, false);
      const bw = lado ? U.W - cw - 30 : U.W - 20;
      const titulo = golpe ? 'ERA GOLPE!' : 'ERA VERDADEIRA!';
      const sinais = golpe ? tiposDe(m).map((tp) => SINAIS[tp].nome) : [];
      const linhasDica = MG.quebra(m.dica, bw - 14, 1), linhasSinal = sinais.length ? MG.quebra('Sinal: ' + sinais.join(' · '), bw - 14, 1) : MG.quebra('Você reportou uma mensagem sem nenhum sinal de golpe.', bw - 14, 1);
      const bh = 22 + linhasSinal.length * 11 + 6 + linhasDica.length * 11 + 34;
      let cx, cy, bx, by;
      if (lado) { cx = 10; bx = cw + 20; cy = Math.max(ALT + 10, Math.round((U.H + ALT - Math.max(L.h, bh)) / 2)); by = cy; }
      else { cx = 10; bx = 10; cy = ALT + 10; by = Math.min(U.H - bh - 6, cy + L.h + 10); }
      desenhaCartao(g, m, cx, cy, cw, { L, marcas: golpe ? 'erro' : 'ok' });
      MG.caixa(g, bx, by, bw, bh, COR.creme);
      const tw = larg(titulo, 1) + 14;
      MG.caixa(g, bx + 8, by - 7, tw, 15, golpe ? COR.vermelho : COR.verde, { sombra: false });
      escreve(g, titulo, bx + 8 + tw / 2, by - 3, '#ffffff', { alinha: 'c' });
      escreve(g, pausa.acao === 'confiar' ? 'Você confiou.' : 'Você reportou.', bx + 7, by + 12, COR.cinzaE);
      let y = by + 24;
      linhasSinal.forEach((l) => { escreve(g, l, bx + 7, y, golpe ? COR.vermelhoE : COR.verdeE); y += 11; });
      y += 4;
      linhasDica.forEach((l) => { escreve(g, l, bx + 7, y, COR.tinta); y += 11; });
      pausa.rBotao = [Math.round(bx + (bw - 90) / 2), by + bh - 26, 90, 20];
    }
    function desenhaMalware(g) {
      const k = pausa.t, quieto = calmo();
      const pisca = !quieto && Math.floor(k * 8) % 2;
      R(g, 0, ALT + 3, U.W, U.H - ALT - 3, pisca ? '#2a0608' : '#12060c');
      // as faixas de "tela quebrada"
      if (!quieto) for (let i = 0; i < 6; i++) { const y = ALT + 3 + ((i * 53 + Math.floor(k * 20) * 17) % (U.H - ALT - 6)); R(g, 0, y, U.W, 2 + (i % 3), i % 2 ? 'rgba(98,242,155,0.25)' : 'rgba(216,67,59,0.35)'); }
      // os vírus se espalhando
      const n = quieto ? 14 : Math.min(26, Math.floor(k * 12) + 2);
      for (let i = 0; i < n; i++) { const x = (i * 71 + 13) % (U.W - 26) + 4, y = ALT + 8 + ((i * 37 + 11) % (U.H - ALT - 30)); virus(g, x + (quieto ? 0 : Math.round(Math.sin(k * 6 + i) * 2)), y, i % 4 === 0 ? 2 : 1); }
      const s = 'SEU SISTEMA FOI INFECTADO', grande = larg(s, 2) <= U.W - 12;
      R(g, 0, U.H / 2 - 22, U.W, 44, 'rgba(0,0,0,0.7)');
      escreve(g, s, U.W / 2, U.H / 2 - 14, COR.vermelhoC, { esc: grande ? 2 : 1, alinha: 'c', contorno: COR.contorno });
      escreve(g, 'Você abriu: ' + pausa.m.anexo, U.W / 2, U.H / 2 + (grande ? 6 : 0), COR.amarelo, { alinha: 'c', contorno: COR.contorno });
    }

    const tela = {
      titulo: () => ['Fase ' + F.n + ' · ' + F.nome + ' · ' + Math.min(vistas, total) + '/' + total, 'Fase ' + F.n + ' · ' + F.nome],
      botoes: [entendi],
      entrar() { window.addEventListener('keyup', soltaTecla, true); },
      sair() { teclas.clear(); },
      update,
      draw(g) {
        fundo(g);
        // o HUD: vidas e combo
        const hy = ALT + 5;
        for (let i = 0; i < VIDAS; i++) { if (i >= partida.vidas) g.globalAlpha = 0.25; MG.icone(g, 'coracao', 6 + i * 14, hy); g.globalAlpha = 1; }
        const mult = multiplicador(partida.seguidos);
        escreve(g, 'Combo x' + mult, U.W - 8, hy + 3, mult > 1 ? COR.amarelo : COR.cinzaC, { alinha: 'd', sombra: COR.contorno });
        if (!U.emPe) escreve(g, 'R: reportar  ·  ↑ ou cesta: confiar', U.W / 2, hy + 3, COR.cinzaC, { alinha: 'c' });
        R(g, 0, topo() - 3, U.W, 1, 'rgba(255,255,255,0.08)');
        // o chão e a cesta
        R(g, 0, U.H - 5, U.W, 5, '#2b2231'); for (let x = 0; x < U.W; x += 6) R(g, x, U.H - 5, 3, 1, '#3d3346');
        // os cartões só aparecem abaixo do HUD (nascem escondidos em cima e vão descendo)
        const d = daVez();
        g.save(); g.beginPath(); g.rect(0, topo() - 2, U.W, U.H); g.clip();
        for (const c of ativos) { c.o = { botao: true, destaque: c === d, t: MG.t(), L: c.L, apertado: botaoApertado === c }; desenhaCartao(g, c.m, c.x, c.y, c.w, c.o); }
        g.restore();
        const bx = Math.round(cestaX - CESTA_W / 2), by = cestaY();
        R(g, bx, by, CESTA_W, 14, COR.contorno); R(g, bx + 1, by + 1, CESTA_W - 2, 12, '#a8743f');
        for (let x = 2; x < CESTA_W - 2; x += 4) R(g, bx + x, by + 2, 2, 10, '#c98f52');
        R(g, bx + 1, by + 6, CESTA_W - 2, 1, '#7c5230'); R(g, bx - 2, by, CESTA_W + 4, 2, '#7c5230');
        escreve(g, 'CONFIAR', bx + CESTA_W / 2, by + 4, '#fff6c8', { alinha: 'c', contorno: '#5d3d24' });
      },
      depois(g) {
        if (estado === 'malware') desenhaMalware(g);
        else if (estado === 'explica') { desenhaExplicacao(g); if (entendi.visivel) entendi.draw(g, MG.t()); }
      },
      toque(tipo, x, y) {
        if (estado !== 'jogo') return;
        if (tipo === 'down') {
          // o botão Reportar de algum cartão?
          for (const c of ativos) if (c.o.rectBotao && MG.dentro(x, y, c.o.rectBotao)) { botaoApertado = c; return; }
          alvoX = x;
        } else if (tipo === 'move' || tipo === 'hover') { if (!botaoApertado && y > ALT) alvoX = x; }
        else if (tipo === 'up') {
          const c = botaoApertado; botaoApertado = null;
          if (c && ativos.includes(c) && c.o.rectBotao && MG.dentro(x, y, c.o.rectBotao)) decide(c, 'reportar');
        } else if (tipo === 'cancel') botaoApertado = null;
      },
      tecla(ev) {
        if (estado === 'explica') { if ((ev.key === 'Enter' || ev.code === 'Space') && entendi.visivel) { MG.SOM.clique(); continuar(); return true; } return true; }
        if (estado !== 'jogo') return true;
        const c = ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'];
        if (c.includes(ev.code)) { teclas.add(ev.code); return true; }
        if (ev.repeat) return true;
        const d = daVez();
        if ((ev.code === 'ArrowUp' || ev.code === 'KeyW') && d) { decide(d, 'confiar'); return true; }
        if (ev.code === 'KeyR' && d) { decide(d, 'reportar'); return true; }
        return false;
      },
    };
    // (o botão "Entendi" desenha por cima da explicação: o MG desenha os botões antes do "depois", então ele some
    // ali e é desenhado de novo no "depois")
    tela._teste = () => ({ estado, fase: F.n, ativos: ativos.map((c) => ({ m: c.m, x: c.x, y: c.y, w: c.w, h: c.L.h, botao: c.o.rectBotao })), daVez: daVez() && daVez().m, cestaX, fila: fila.length }); // (para os testes)
    return tela;
  }

  /* ================================================================ FIM DE FASE */
  const maisPassaram = (passou) => Object.entries(passou).sort((a, b) => b[1] - a[1]).slice(0, 3);
  function telaFimFase(iFase, st) {
    const F = FASES[iFase], ultima = iFase === FASES.length - 1, mp = maisPassaram(st.passou);
    mostrar(`
      <h3>Fase ${F.n} · ${esc(F.nome)}: concluída!</h3>
      <ul>
        <li class="${st.acertos ? 'is-ok' : ''}"><b>Acertos:</b> ${st.acertos}</li>
        <li><b>Erros:</b> ${st.erros}</li>
        <li><b>Ignoradas:</b> ${st.ignoradas}</li>
        <li><b>Golpes barrados:</b> ${st.barrados} de ${st.golpes}</li>
      </ul>
      ${mp.length ? `<h3>Os sinais que mais passaram</h3><ul>${mp.map(([tp, n]) => `<li><b>${esc(SINAIS[tp].nome)}</b> (${n}×): ${esc(SINAIS[tp].texto)}</li>`).join('')}</ul>`
        : '<p class="is-bom">Nenhum golpe passou por você nesta fase!</p>'}
      <p class="obs">Vidas: ${partida.vidas} de ${VIDAS} · Pontos: ${partida.pontos}</p>
      <button type="button" id="phishSegue" data-primario>${ultima ? 'Ver o resultado' : 'Próxima fase: ' + esc(FASES[iFase + 1].nome)}</button>`);
    $('phishSegue').onclick = () => MG.ir(ultima ? telaFinal(true) : telaJogo(iFase + 1));
    return telaPainel(['Fim da fase ' + F.n + ' · ' + TITULO, 'Fim da fase ' + F.n]);
  }

  /* ================================================================ RESULTADO + o que aprendeu + figurinha */
  function telaFinal(completou) {
    const T = partida.total, tempo = performance.now() - partida.t0;
    const pctBarrados = T.golpes ? T.barrados / T.golpes : 0, pctConfiou = T.verdadeiras ? T.confiadas / T.verdadeiras : 0;
    const okBarrados = completou && pctBarrados >= 0.8, okConfiou = completou && pctConfiou >= 0.75;
    const linhas = [
      { icone: 'cadeado', nome: 'Golpes barrados', valor: T.barrados + '/' + T.golpes, ok: okBarrados },
      { icone: 'lupa', nome: 'Confiou no certo', valor: T.confiadas + '/' + T.verdadeiras, ok: okConfiou },
      { icone: 'coracao', nome: 'Fases', valor: partida.fasesFeitas + '/' + FASES.length, ok: completou },
    ];
    const est = completou ? 1 + (okBarrados ? 1 : 0) + (okConfiou ? 1 : 0) : 1;
    const pontos = partida.pontos, antes = MG.melhor(ID), nivelAntes = MG.nivel(), recorde = !antes || pontos > antes.xp;
    if (completou && DL.Objetivos) DL.Objetivos.concluir('mg:' + ID);
    MG.salvaResultado({ minigame: ID, fase: 0, tempo_ms: tempo, estrelas: est, xp: pontos });
    MG.gravaMelhor(ID, { estrelas: est, xp: pontos, tempo_ms: tempo });
    const cands = [est === 3 && 'ads_phish_trofeu', completou && 'ads_phish_escudo', completou && !partida.caiuEmDados && 'ads_phish_cadeado', partida.fasesLimpas > 0 && 'ads_phish_lupa', 'ads_phish_anzol'].filter(Boolean);
    const fid = cands.find((x) => !Figurinhas.tem(x)) || cands[0], figura = FIGURINHAS.find((f) => f.id === fid), nova = Figurinhas.ganha(fid);
    const P = Px();
    const rodape = [{ texto: 'ADS · ' + pontos + ' pts · ' + (recorde ? 'RECORDE!' : 'recorde ' + antes.xp), cor: recorde && P ? P.c('h') : COR.tinta, ponto: COR.azul }];
    const avisos = [];
    if (!completou) avisos.push({ texto: 'Suas vidas acabaram na fase ' + (partida.fasesFeitas + 1) + '. Tente de novo!', cor: COR.vermelhoE });
    const salvo = { texto: 'Salvando sua pontuação…', cor: COR.azulE };
    avisos.push(salvo);
    if (noRanking()) {
      Promise.resolve().then(() => DL.Desafios.registrarMinigame(ID, pontos, partida.servidor, tempo / 1000)).then((res) => {
        if (res && res.motivo === 'recorde') { salvo.texto = 'Novo recorde! +' + res.ganho + ' pontos no ranking geral.'; if (game && game.toast) game.toast('+' + res.ganho + ' pts · ADS', 'ok'); }
        else if (res && res.motivo === 'sem-recorde') salvo.texto = 'Pontuação registrada.';
        else if (res && res.motivo === 'sem-perfil') salvo.texto = 'Sem cadastro, a pontuação não entra no ranking.';
        else salvo.texto = 'Sem conexão: a pontuação não foi registrada.';
      }).catch(() => { salvo.texto = 'Sem conexão: a pontuação não foi registrada.'; });
    } else salvo.texto = 'Recorde salvo neste aparelho (ainda fora do ranking).';
    const resumo = partida; // (a tela do aprendizado lê a partida que acabou)
    return MG.telaResultado({ titulo: ['Resultado · ' + TITULO, 'Resultado'], linhas, estrelas: est, rodape, avisos, ganho: 0, unidade: 'pts', nivelAntes, nivelDepois: MG.nivel(),
      continuar: () => MG.ir(telaAprendeu(resumo, () => MG.ir(MG.telaFigurinha({ figura, nova, botoes: [
        { rotulo: 'Jogar de novo', icone: 'play', principal: true, acao: () => novaPartida() },
        { rotulo: opcoes.rotuloSair || 'Voltar à sala', icone: 'voltar', acao: () => MG.fechar() },
      ] })))) });
  }
  // o resumo do que aprendeu: cada sinal (pegou todos? deixou passar quantos?) e as dicas dos erros
  function telaAprendeu(p, seguir) {
    const T = p.total, vistos = {};
    for (const e of p.errosVistos) if (!vistos[e.m.dica]) vistos[e.m.dica] = e;
    const dicas = Object.values(vistos).slice(0, 6);
    mostrar(`
      <h3>O que você aprendeu</h3>
      <p>Golpes barrados: ${T.barrados} de ${T.golpes} · Mensagens verdadeiras em que confiou: ${T.confiadas} de ${T.verdadeiras}.</p>
      <ul>${Object.entries(SINAIS).map(([tp, s]) => { const n = T.passou[tp] || 0; return `<li class="${n ? '' : 'is-ok'}"><b>${esc(s.nome)}</b> ${n ? '(passou ' + n + '×)' : '✓'}: ${esc(s.texto)}</li>`; }).join('')}</ul>
      ${dicas.length ? `<h3>Para lembrar da próxima vez</h3><ul>${dicas.map((e) => `<li>${esc(e.m.dica)}</li>`).join('')}</ul>` : '<p class="is-bom">Você não errou nenhuma mensagem. Excelente!</p>'}
      <p class="obs">Na vida real: na dúvida, não clique. Abra o app ou o site oficial digitando o endereço, ou ligue para o número que você já conhece.</p>
      <button type="button" id="phishFig" data-primario>Continuar</button>`);
    $('phishFig').onclick = seguir;
    return telaPainel(['O que você aprendeu · ' + TITULO, 'O que aprendeu']);
  }
  function telaAlbum() {
    return MG.telaAlbum({ titulo: 'Figurinhas · ' + TITULO, colecao: Figurinhas, voltar: () => MG.ir(telaInicio()), falta: (it) => it.quando,
      grupos: [{ nome: 'Segurança', sub: 'os sinais de golpe', itens: FIGURINHAS.slice(0, 4) }, { nome: 'Lendária', sub: 'só no PERFEITO!', itens: FIGURINHAS.slice(4) }] });
  }

  // o nível do jogador conta a melhor nota (estrelas) deste minigame
  MG.registraEstrelas(() => (MG.melhor(ID) || {}).estrelas || 0);
  window.addEventListener('blur', () => teclas.clear());

  DL.Minigames = DL.Minigames || {};
  DL.Minigames[ID] = { titulo: TITULO, curso: 'ads', abrir: (jogo, o) => abrir(jogo, o), aberto: () => aberto };
  // (para os testes)
  DL.Phishing = { julgar, multiplicador, malware, quebraIdx, partida: () => partida, figurinhas: Figurinhas, FIGURINHAS };
})();
