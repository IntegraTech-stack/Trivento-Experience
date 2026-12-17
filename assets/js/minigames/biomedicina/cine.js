/* Trivento Experience — BIOMEDICINA · O SISTEMA DE CUTSCENE POR LINHA DO TEMPO — rodada 3

   Bio.Cine.filme(def, fim) devolve uma tela do molde. def (tudo por DADOS, tempos em segundos do filme):
     titulo, dur
     planos:  [{ id, de, ate, z (zoom inteiro: 1, 2, 3), entra: 'corte' | 'fade' | 'flash', desenha(c) }]
     lento:   [{ de, ate, v }]       trechos em câmera lenta (v < 1: o filme anda mais devagar) → selo "SLOW"
     selos:   [{ de, ate, texto }]   os selos do canto: 'SLOW', '1 MIN', '1 DIA'... (com o ícone ▶ / ▶▶)
     falas:   [{ de, ate, texto, cor }]  a legenda (faixa de cima, nunca por cima da cena)
     eventos: [{ em, faz(tela) }]    som, tremor, hit-stop, flash
   desenha(c) recebe c = { t, tl (tempo do plano), p (0..1 do plano), SW, SH, g, z, k(a, b), em(camada, fn),
     rotulo(texto, x, y, lado, de), ease }. Camadas em ordem: fundo, meio, personagens, frente, efeitos.
     A INTERFACE (rótulos, selos, falas, botões) é desenhada depois, no canvas do minigame.

   Tudo é desenhado numa cena pequena (SW × SH) e ampliado por um número INTEIRO (u × z): pixel quadrado.
   Layout sem sobreposição: [barra do jogo] [faixa da fala] [o filme] [faixa dos selos + "Pular"].

   MODO DE DEPURAÇÃO: tecla D (ou ?biodebug=1 na URL): pausa (P ou espaço), quadro a quadro (← →), velocidade
   (- +), salvar captura (C ou o botão FOTO). Mostra o tempo, o plano e a velocidade. */
(function () {
  'use strict';
  const DL = window.DL, Bio = DL.Bio, C = Bio.COR, R = Bio.R;
  const Cine = (Bio.Cine = {});
  const CAMADAS = ['fundo', 'meio', 'personagens', 'frente', 'efeitos'];
  const KK = '#141018';

  // easing
  const E = (Cine.ease = {
    lin: (k) => k,
    suave: (k) => k * k * (3 - 2 * k),
    entra: (k) => k * k,
    sai: (k) => 1 - (1 - k) * (1 - k),
    volta: (k) => Bio.saidaVolta(k),
  });
  // keyframes: [[t, valor], [t, valor, 'ease'] ...] → o valor no tempo t (interpola números e listas)
  Cine.kf = function (lista, t) {
    if (t <= lista[0][0]) return lista[0][1];
    for (let i = 1; i < lista.length; i++) {
      const [t1, v1, ez] = lista[i];
      if (t <= t1) {
        const [t0, v0] = lista[i - 1], k = (E[ez || 'suave'] || E.suave)((t - t0) / (t1 - t0 || 1));
        return Array.isArray(v0) ? v0.map((a, j) => a + (v1[j] - a) * k) : v0 + (v1 - v0) * k;
      }
    }
    return lista[lista.length - 1][1];
  };

  /* ================================================================ DEPURAÇÃO */
  const debug = (Cine.debug = { ligado: /[?&]biodebug=1/.test(location.search), pausa: false, vel: 1 });
  const VELS = [0.1, 0.25, 0.5, 1, 2];

  /* ================================================================ O CANVAS DA CENA */
  let cenaCv = null;
  function canvasCena(w, h) {
    if (!cenaCv || cenaCv.width !== w || cenaCv.height !== h) cenaCv = Bio.mk(w, h);
    const g = cenaCv.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.globalAlpha = 1;
    g.clearRect(0, 0, w, h);
    return g;
  }

  Cine.filme = function (def, fim) {
    let ts = 0, foi = false;
    const disparou = new Set();
    const vai = () => { if (foi) return; foi = true; fim(); };
    const escF = () => (Bio.W >= 300 ? 2 : 1);
    // o layout: as faixas de cima (fala) e de baixo (selos + Pular), o retângulo do filme e a escala u
    function layout() {
      const W = Bio.W, H = Bio.H, emPe = Bio.emPe(), top = Bio.ALT_BARRA + 3, esc = escF();
      // a faixa da fala tem a altura da maior legenda
      let linhas = 1;
      for (const f of def.falas || []) linhas = Math.max(linhas, Bio.quebra(f.texto, W - 16, esc).length);
      const fh = Math.min(emPe ? 60 : 36, linhas * 11 * esc + 6), bh = 24;
      const area = [0, top + fh, W, H - top - fh - bh];
      const u = emPe ? (W >= 180 ? 2 : 1) : Math.max(1, Math.round(Math.min(area[2], area[3] * 1.9) / 210));
      return { top, fh, bh, area, u, esc };
    }
    function velocidade(t) { for (const l of def.lento || []) if (t >= l.de && t < l.ate) return l.v; return 1; }
    function plano(t) { const ps = def.planos; for (const p of ps) if (t >= p.de && t < p.ate) return p; return ps[ps.length - 1]; }
    // os eventos que o tempo atravessou
    function eventos(t0, t1) { for (const ev of def.eventos || []) if (!disparou.has(ev) && ev.em <= t1 && ev.em >= t0 - 1e-6) { disparou.add(ev); try { ev.faz(tela); } catch (e) { console.warn('[Cine] evento', e); } } }
    function avanca(dt) { const t0 = ts; ts = Math.min(def.dur, ts + dt * velocidade(ts)); eventos(t0, ts); if (ts >= def.dur) vai(); }
    function pula(t) { ts = Bio.clamp(t, 0, def.dur - 0.001); for (const ev of def.eventos || []) if (ev.em < ts) disparou.add(ev); else disparou.delete(ev); }

    // o "contexto" do plano para o desenho
    let rotulos = [];
    function desenhaPlano(g, L) {
      const p = plano(ts), z = p.z || 1, u = L.u * z;
      const SW = Math.ceil(L.area[2] / u), SH = Math.ceil(L.area[3] / u);
      const gc = canvasCena(SW, SH), pilha = CAMADAS.map(() => []);
      const tl = ts - p.de;
      const c = {
        t: ts, tl, p: tl / (p.ate - p.de), SW, SH, g: gc, z, u, emPe: Bio.emPe(),
        k: (a, b, ez) => (E[ez || 'suave'] || E.suave)(Bio.clamp((tl - a) / (b - a || 1), 0, 1)),
        kf: (lista) => Cine.kf(lista, tl),
        em(camada, fn) { const i = CAMADAS.indexOf(camada); pilha[i < 0 ? 0 : i].push(fn); },
        rotulo(texto, x, y, lado, de, o) { const k = Bio.clamp((tl - (de || 0)) / 0.25, 0, 1); if (k > 0) rotulos.push({ texto, x, y, lado, k, u, o: o || {} }); },
        balao(texto, x, y, de) { const k = Bio.clamp((tl - (de || 0)) / 0.2, 0, 1); if (k > 0) rotulos.push({ texto, x, y, k, u, balao: true, o: {} }); },
      };
      rotulos = [];
      p.desenha(c);
      for (const lista of pilha) for (const fn of lista) { gc.save(); fn(gc); gc.restore(); }
      g.drawImage(cenaCv, 0, 0, SW, SH, L.area[0], L.area[1], SW * u, SH * u);
      return { p, u };
    }
    // a transição na entrada de cada plano
    function transicao(g, L) {
      for (const p of def.planos) {
        if (p.de <= 0) continue;
        const d = ts - p.de, tipo = p.entra || 'corte';
        if (tipo === 'fade' && Math.abs(d) < 0.22) { g.globalAlpha = 1 - Math.abs(d) / 0.22; R(g, L.area[0], L.area[1], L.area[2], L.area[3], '#000'); g.globalAlpha = 1; }
        if (tipo === 'flash' && d >= 0 && d < 0.3) { g.globalAlpha = 1 - d / 0.3; R(g, L.area[0], L.area[1], L.area[2], L.area[3], '#ffffff'); g.globalAlpha = 1; }
      }
      // abre do preto e fecha no preto
      const ab = Math.max(0, 1 - ts / 0.3), fe = Math.max(0, (ts - (def.dur - 0.3)) / 0.3);
      if (ab > 0 || fe > 0) { g.globalAlpha = Math.max(ab, fe); R(g, L.area[0], L.area[1], L.area[2], L.area[3], '#000'); g.globalAlpha = 1; }
    }
    // um rótulo no estilo das referências: texto branco com contorno, linha fina até o ponto e o quadradinho
    function desenhaRotulo(g, L, r) {
      const W = Bio.W, ax = Math.round(L.area[0] + r.x * r.u), ay = Math.round(L.area[1] + r.y * r.u);
      const w = Bio.larg(r.texto, 1), lado = r.lado || 1, dy = r.o.dy != null ? r.o.dy : -16;
      let lx = lado < 0 ? ax - 18 - w : ax + 18, ly = ay + dy;
      lx = Bio.clamp(lx, 3, W - w - 3); ly = Bio.clamp(ly, L.area[1] + 2, L.area[1] + L.area[3] - 12);
      g.globalAlpha = r.k;
      const ex = lado < 0 ? lx + w + 2 : lx - 2, ey = ly + 4;
      // a linha (pixel a pixel) do texto até o ponto
      const n = Math.max(Math.abs(ax - ex), Math.abs(ay - ey));
      for (let i = 0; i <= n; i++) { const x = Math.round(ex + ((ax - ex) * i) / n), y = Math.round(ey + ((ay - ey) * i) / n); R(g, x, y, 1, 1, '#ffffff'); }
      R(g, ax - 1, ay - 1, 3, 3, KK); R(g, ax, ay, 1, 1, '#ffffff');
      Bio.escreve(g, r.texto, lx, ly, '#ffffff', { contorno: KK });
      g.globalAlpha = 1;
    }
    // o selo do canto (▶ SLOW, ▶▶ 1 MIN)
    function selo(g, x, y, texto, t) {
      const rapido = /MIN|DIA|HORA/.test(texto), w = Bio.larg(texto, 1) + (rapido ? 18 : 13);
      R(g, x - 1, y - 1, w + 2, 15, KK); R(g, x, y, w, 13, Math.floor(t * 3) % 2 ? Bio.tc('faixa') : Bio.tc('faixa2'));
      const tri = (tx) => { for (let i = 0; i < 4; i++) R(g, tx + i, y + 3 + i, 1, 7 - 2 * i, '#ffffff'); };
      tri(x + 3); if (rapido) tri(x + 8);
      Bio.escreve(g, texto, x + (rapido ? 14 : 9), y + 3, '#ffffff');
      return w;
    }

    const pular = new Bio.Botao({ rotulo: 'Pular', icone: 'play', cor: C.creme, principal: true, r: () => [Bio.W - 62, Bio.H - 21, 56, 18], acao: vai });
    // os botões da depuração
    const bd = (rot, i, acao) => new Bio.Botao({ rotulo: rot, cor: '#aee3f7', r: () => [4 + i * 30, Bio.ALT_BARRA + 4, 28, 14], acao });
    const botoesDebug = [
      bd('<', 0, () => { debug.pausa = true; pula(ts - 1 / 60); }),
      bd('||', 1, () => { debug.pausa = !debug.pausa; }),
      bd('>', 2, () => { debug.pausa = true; avanca(1 / 60); }),
      bd('-', 3, () => { debug.vel = VELS[Math.max(0, VELS.indexOf(debug.vel) - 1)]; }),
      bd('+', 4, () => { debug.vel = VELS[Math.min(VELS.length - 1, VELS.indexOf(debug.vel) + 1)]; }),
      bd('FOTO', 5, () => Cine.foto(def.id || 'filme', ts)),
    ];
    botoesDebug[5].r = () => [4 + 5 * 30, Bio.ALT_BARRA + 4, 34, 14];

    const tela = {
      titulo: def.titulo,
      get botoes() { return debug.ligado ? [pular].concat(botoesDebug) : [pular]; },
      entrar() { ts = 0; foi = false; disparou.clear(); },
      update(dt) { if (debug.ligado && debug.pausa) return; avanca(dt * (debug.ligado ? debug.vel : 1)); },
      tecla(ev) {
        const k = ev.key;
        if (k === 'd' || k === 'D') { debug.ligado = !debug.ligado; debug.pausa = false; return true; }
        if (!debug.ligado) return false;
        if (k === 'p' || k === 'P' || ev.code === 'Space') { debug.pausa = !debug.pausa; return true; }
        if (k === 'ArrowRight') { debug.pausa = true; avanca(1 / 60); return true; }
        if (k === 'ArrowLeft') { debug.pausa = true; pula(ts - 1 / 60); return true; }
        if (k === '-') { botoesDebug[3].acao(); return true; }
        if (k === '+' || k === '=') { botoesDebug[4].acao(); return true; }
        if (k === 'c' || k === 'C') { Cine.foto(def.id || 'filme', ts); return true; }
        return false;
      },
      draw(g, T) {
        const L = layout(), W = Bio.W, H = Bio.H;
        // as faixas de cinema
        R(g, 0, 0, W, H, '#07060a');
        const { p } = desenhaPlano(g, L);
        transicao(g, L);
        for (const r of rotulos) { if (r.balao) Bio.Px.balao(g, r.texto, Math.round(L.area[0] + r.x * r.u), Math.round(L.area[1] + r.y * r.u), { k: r.k, maxW: 110 }); else desenhaRotulo(g, L, r); }
        // a legenda (faixa de cima)
        const f = (def.falas || []).find((x) => ts >= x.de && ts < x.ate);
        if (f) {
          const k = Bio.clamp((ts - f.de) / 0.2, 0, 1) * Bio.clamp((f.ate - ts) / 0.15, 0, 1), ls = Bio.quebra(f.texto, W - 16, L.esc);
          g.globalAlpha = k;
          const y0 = L.top + Math.round((L.fh - ls.length * 11 * L.esc) / 2) + 1;
          ls.forEach((l, i) => Bio.escreve(g, l, W / 2, y0 + i * 11 * L.esc, f.cor || C.branco, { alinha: 'c', esc: L.esc, contorno: KK }));
          g.globalAlpha = 1;
        }
        // os selos (faixa de baixo, à esquerda): SLOW automático nos trechos lentos + os do roteiro
        let sx = 6;
        const sy = H - L.bh + 6;
        if ((def.lento || []).some((l) => ts >= l.de && ts < l.ate && l.v < 1)) sx += selo(g, sx, sy, 'SLOW', T) + 4;
        for (const s of def.selos || []) if (ts >= s.de && ts < s.ate) sx += selo(g, sx, sy, s.texto, T) + 4;
        if (def.depois) def.depois(g, ts, L);
        // a depuração: tempo, plano e velocidade
        if (debug.ligado) {
          const s = 't=' + ts.toFixed(2) + ' ' + p.id + ' x' + debug.vel + (debug.pausa ? ' PAUSA' : '');
          const x = 4 + 6 * 30 + 10;
          R(g, x - 2, Bio.ALT_BARRA + 4, Bio.larg(s, 1) + 6, 14, '#000'); Bio.escreve(g, s, x + 1, Bio.ALT_BARRA + 7, '#7CFF7C');
        }
      },
      _teste: { pula, get t() { return ts; }, plano: () => plano(ts).id },
    };
    return tela;
  };

  // salva a imagem do minigame (PNG) — o botão FOTO / tecla C da depuração
  Cine.foto = function (nome, t) {
    try {
      const cv = document.getElementById('bioCanvas'); if (!cv) return;
      const a = document.createElement('a');
      a.href = cv.toDataURL('image/png'); a.download = 'cutscene-' + nome + '-' + t.toFixed(2).replace('.', '_') + '.png';
      document.body.appendChild(a); a.click(); a.remove();
      Bio.flutua('Captura salva', Bio.W / 2, Bio.H / 2, '#7CFF7C');
    } catch (e) { console.warn('[Cine] foto', e); }
  };
})();
