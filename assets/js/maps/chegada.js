/* Venti Experience — a CHEGADA (só se assiste, botão "Pular"), entre o cockpit e o filme do lago.
   Um único movimento de câmera, sem corte:
     1 de perto: o jogador sentado na janela, olhando para fora; lá embaixo, o lago de Canaã dos Carajás
     2 a câmera avança até a janela; a moldura sai pelas bordas e estamos do lado de fora
     3 a câmera desce e entra nas nuvens até elas cobrirem a tela (DL.Nuvens, as mesmas do lago)
     4 o lago começa com as mesmas nuvens cobrindo tudo e as abre sobre o Lago da Prefeitura (lago.js)
   Testar: index.html?mapa=chegada (&t=SEGUNDOS)

   Tela pequena (360 px de altura) ampliada com pixels nítidos. De perto é a MESMA cabine da cena em que
   ele entra (cabine.js, DL.Cabine.pintaPerto), com a fileira cheia. Pintada uma vez: a paisagem (Canaã vista do avião, feita do mapa do lago:
   DL.Lago.MAPA.tipoEm, com o contorno do lago de verdade); cada quadro só copia e amplia. */
(function () {
  'use strict';
  const DL = window.DL, R = DL.R;
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const ease = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };

  // a linha do tempo (segundos) — mude aqui
  // (encurtada para ~metade, era 9,2 s: sem a espera parada no começo e com as etapas se sobrepondo)
  const TL = { entra: [0, 0.5], olha: [0, 1.0], janela: [0.8, 3.4], desce: [2.0, 4.9], cobre: [3.0, 5.0], troca: 5.2 };
  const HV = 360;

  /* ------------------------------------------------------------------ */
  /* A paisagem: Canaã vista do avião, com o lago no meio (pintada uma vez) */
  /* ------------------------------------------------------------------ */
  const COR_TIPO = {
    1: '#a8764a', 2: '#7d8c4c', 3: null, 4: '#5d9e58', 5: '#4c8a4a', 6: '#c89060', 7: '#c4b8a4', 8: '#5d6573', 9: '#e8e8e8',
    10: '#6a7080', 11: '#6a7080', 12: '#d6c6a4', 13: '#d8c070', 14: 'agua',
  };
  const TELHADOS = ['#c8b8a0', '#a85a3a', '#b86a48', '#d4d4d0', '#9a8a78', '#c07a50'];
  const CAMPOS = ['#5f7a3a', '#6a8442', '#7a8a46', '#55703a', '#8a8a4e', '#6e7c3e'];
  // o chão visto de cima: 1 px por metro-tile, em volta do lago (norte para cima)
  function* fazChao(out) {
    const Lg = DL.Lago, M = Lg && Lg.MAPA, LX = 92, LY = 50;
    const x0 = LX - 420, y0 = LY - 720, W = 840, H = 980;
    const c = DL.mk(W, H), g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data;
    const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const cache = {};
    const C = (h) => cache[h] || (cache[h] = rgb(h));
    for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o += 4) {
      const tx = x0 + x, ty = y0 + y;
      const tp = M ? M.tipoEm(tx + 0.5, ty + 0.5) : 0;
      let col;
      if (tp === 14) {
        // o lago refletindo o céu do pôr do sol: dourado perto da margem de cima, rosado e azul no resto
        // (água lisa: faixas largas de cor com uns riscos de brilho deitados; mais escura perto da margem)
        const borda = M.tipoEm(tx + 0.5, ty - 1.5) !== 14 || M.tipoEm(tx + 0.5, ty + 2.5) !== 14 || M.tipoEm(tx - 1.5, ty + 0.5) !== 14 || M.tipoEm(tx + 2.5, ty + 0.5) !== 14;
        const brilho = DL.hash(Math.floor(tx / 7) * 31 + ty * 7) > 0.9;
        col = C(borda ? '#7a6a94' : brilho ? '#ffe0a8' : (ty + Math.floor(tx / 40)) % 8 < 5 ? '#f2a77c' : '#e4907e');
      } else if (tp === 3) col = C(TELHADOS[Math.floor(DL.hash(Math.floor(tx / 3) * 131 + Math.floor(ty / 3) * 977) * TELHADOS.length)]);
      else if (tp === 0) {
        // o campo em retalhos (fazendas), com estradinhas de terra entre eles
        const cx = Math.floor((tx + 1000) / 26), cy = Math.floor((ty + 1000) / 18);
        col = C(CAMPOS[Math.floor(DL.hash(cx * 73 + cy * 911) * CAMPOS.length)]);
        if ((tx + 1000) % 26 === 0 || (ty + 1000) % 18 === 0) col = C('#9a7a52');
        if (DL.hash(tx * 7 + ty * 131) > 0.93) col = C('#3e5a2e'); // árvores soltas
      } else col = C(COR_TIPO[tp] || '#6a8442');
      if ((tp === 4 || tp === 5) && DL.hash(tx * 13 + ty * 71) > 0.8) col = C('#3c7040'); // árvores no parque
      d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
      if (x === W - 1 && y % 24 === 23) yield; // (aos pedaços: ver prepara())
    }
    g.putImageData(img, 0, 0);
    Object.assign(out, { c, lx: LX - x0, ly: LY - y0 });
  }
  // a paisagem em perspectiva (2× mais detalhe que a tela): céu em cima, o chão até o horizonte
  const PW = 960, PH = 1000, HOR = 210, FOCO = { x: 480, y: 540 };
  function* fazPaisagem(out) {
    const ch = {};
    yield* fazChao(ch);
    const c = DL.mk(PW, PH), g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    // o céu (o do menu) e a névoa quente no horizonte
    const CM = DL.CeuMenu;
    if (CM) g.drawImage(CM.fazCeu(PW, HOR * 2), 0, -HOR * 0.6, PW, HOR * 2);
    else { g.fillStyle = '#f07a2a'; g.fillRect(0, 0, PW, HOR); }
    // o chão: cada linha da tela é uma faixa do mapa, mais estreita longe (perspectiva)
    for (let y = HOR + 1; y < PH; y++) {
      const s = (y - HOR) / 165;                  // px da paisagem por tile nesta linha (2 na linha do foco)
      const Z = 96000 / (y - HOR), ty = ch.ly - (Z - 96000 / (FOCO.y - HOR));
      const larg = PW / s, sx = ch.lx - larg / 2;
      if (ty < 0 || ty >= ch.c.height) { g.fillStyle = '#5f7a3a'; g.fillRect(0, y, PW, 1); continue; }
      g.fillStyle = '#62803c'; g.fillRect(0, y, PW, 1); // (longe, o mapa acaba antes da borda: campo)
      g.drawImage(ch.c, sx, Math.floor(ty), larg, 1, 0, y, PW, 1);
      if (y % 120 === 0) yield;
    }
    // a névoa da distância (o ar dourado engrossa perto do horizonte), em degraus
    for (let i = 0; i < 12; i++) {
      const y = HOR + i * 9;
      g.fillStyle = 'rgba(250,190,120,' + (0.75 - i * 0.06).toFixed(2) + ')';
      g.fillRect(0, y, PW, 9);
    }
    g.fillStyle = '#ffe7b0'; g.fillRect(0, HOR, PW, 2);
    // nuvenzinhas soltas abaixo do avião, com a sombra no chão
    if (CM) {
      const r = CM.rng(808);
      for (let i = 0; i < 22; i++) {
        const y = HOR + 30 + r() * (PH - HOR - 30), s = (y - HOR) / 165;
        if (Math.abs(y - FOCO.y) < 70 && r() < 0.8) continue; // deixa o lago à vista
        const [w, h] = CM.MODELOS[Math.floor(r() * 6)], sw = Math.round(w * s * 0.9), sh = Math.round(h * s * 0.9);
        const spr = CM.fazNuvem(i * 17 + 3, Math.max(8, sw), Math.max(4, sh), CM.PALETAS[0])[0];
        const x = r() * PW;
        g.globalAlpha = 0.28; g.fillStyle = '#2a3a22'; g.beginPath(); g.ellipse(x + sw * 0.3, y + sh * 0.9, sw * 0.42, sh * 0.25, 0, 0, Math.PI * 2); g.fill();
        g.globalAlpha = 1; g.drawImage(spr, Math.round(x - sw / 2), Math.round(y - sh));
        yield;
      }
    }
    out.c = c;
  }

  /* ------------------------------------------------------------------ */
  /* O plano de perto: a MESMA cabine onde ele entrou (cabine.js, DL.Cabine.pintaPerto): o mesmo desenho, */
  /* no mesmo tamanho de pixel, com a fileira cheia; pelas janelas, em vez do céu, Canaã lá embaixo.     */
  /* ------------------------------------------------------------------ */
  // os passageiros (rel = a fileira contada a partir da do jogador): os 4 da cabine nos mesmos lugares e
  // mais gente nas poltronas que lá apareciam vazias (a da frente dele fica vazia: a janela dele, livre)
  const OUTROS = (() => {
    const C = DL.Cabine, cab = C ? C.PASSAGEIROS : [], J0 = 2, look = (i) => cab[i] && cab[i].look;
    return [
      { rel: 1 - J0, look: look(0) },
      { rel: 5 - J0, look: look(1), dorme: true },
      { rel: 6 - J0, look: look(2) },
      { rel: 8 - J0, look: look(3) },
      { rel: -2, look: { skin: '#f0c4a0', hair: '#2a1c16', hairStyle: 'ponytail', shirt: '#e85a5a', pants: '#2a3140', shoes: '#16181d' } },
      { rel: -3, look: { skin: '#c48a62', hair: '#3a2418', hairStyle: 'curly', shirt: '#3fb6a8', pants: '#2a2f38', shoes: '#16181d' }, dorme: true },
      { rel: 4, look: { skin: '#e8b48c', hair: '#9a9aa2', hairStyle: 'short', shirt: '#5a6478', pants: '#2a2f38', shoes: '#16181d' } },
      { rel: 2, look: { skin: '#f2c8a0', hair: '#1a1210', hairStyle: 'cap', shirt: '#f07a2a', pants: '#3b4250', shoes: '#eceff3', cap: '#2a3550' } },
      { rel: 5, look: { skin: '#a86f4c', hair: '#1a1210', hairStyle: 'long', shirt: '#ff7ab8', pants: '#2a3140', shoes: '#16181d' } },
      { rel: -4, look: { skin: '#e0ac7e', hair: '#6b4a2a', hairStyle: 'careca', shirt: '#7ee0a1', pants: '#1f2430', shoes: '#16181d' } },
      { rel: -5, look: { skin: '#8d5a3b', hair: '#0f0b0a', hairStyle: 'buzz', shirt: '#c4b5fd', pants: '#3b4250', shoes: '#16181d' } },
    ].filter((p) => p.look);
  })();
  const CV = 80; // a altura da tela da cabine (cabine.js): 1 pixel dela = 360 / 80 = 4,5 px daqui

  /* ------------------------------------------------------------------ */
  /* A tela e um quadro                                                  */
  /* ------------------------------------------------------------------ */
  const V = { W: 0, cv: null, g: null, pais: null, jan: null, cab: null };
  function monta(cw, ch) {
    const W = Math.max(150, Math.ceil((HV * cw) / ch));
    if (V.cv && V.W === W) return;
    V.W = W; V.cv = DL.mk(W, HV); V.g = V.cv.getContext('2d'); V.g.imageSmoothingEnabled = false;
    // a cabine: a janela do jogador a 60% da largura (no celular em pé, mais para a direita, com ele à esquerda)
    const C = DL.Cabine, Wc = Math.ceil((CV * W) / HV), jx = Math.round(Wc * (Wc < 70 ? 0.68 : 0.58));
    if (C) {
      // a fileira do jogador: a janela dele cai perto de jx; a tela da cabine se desloca o resto (dx)
      const jog = Math.max(1, Math.ceil((jx - C.xJan(0)) / C.PASSO)); // (dx ≤ 0: a cabine cobre a esquerda)
      V.cab = { jog, dx: jx - C.xJan(jog), W: Wc + C.PASSO * 2, jx, jy: C.Y.jan0 + 5 };  // (jy: o alto da janela, acima dos encostos)
      V.jan = { x: jx * (HV / CV), y: V.cab.jy * (HV / CV) };
    } else V.jan = { x: W * 0.6, y: HV * 0.5 };
    // (normalmente já vem pronto: o cockpit chama prepara() na entrada dele; aqui só termina o que faltar)
    for (const _ of passos()) { /* termina de uma vez */ }
    if (DL.Nuvens && DL.Nuvens.prepara) for (const _ of DL.Nuvens.prepara(W, HV)) { /* idem */ }
  }

  /* O preparo: a paisagem, o jogador de perto e as nuvens são pintados uma vez. O cockpit chama prepara()
     na entrada dele, enquanto a tela ainda está preta (a troca vinda da cabine); assim nem o voo nem a
     chegada travam. (Aos pedacinhos durante o voo não dava: montar o mapa da cidade não se divide.) */
  let PREP = null;
  function* passos() {
    if (!PREP) PREP = (function* () {
      const o = {};
      yield* fazPaisagem(o);
      V.pais = o.c;
    })();
    while (!PREP.next().done) yield;
  }
  function prepara(cw, ch) {
    const W = Math.max(150, Math.ceil((HV * cw) / ch));
    for (const _ of passos()) { /* tudo de uma vez */ }
    if (DL.Nuvens && DL.Nuvens.prepara) for (const _ of DL.Nuvens.prepara(W, HV)) { /* idem */ }
  }
  // a tela pequena em blocos de B × B px: reduz pela metade em passos (cada passo tira a média de 4 pixels:
  // as cores ficam suaves, sem chuvisco) e amplia de volta com pixels nítidos
  const MOS = {};
  function mosaico(g, W, B) {
    const w = Math.ceil(W / B), h = Math.ceil(HV / B);
    let src = V.cv, sw = W, sh = HV, i = 0;
    while (sw / 2 >= w && sh / 2 >= h) {
      const nw = Math.ceil(sw / 2), nh = Math.ceil(sh / 2), k = 'm' + i + '_' + nw;
      const c = MOS[k] || (MOS[k] = DL.mk(nw, nh)), cg = c.getContext('2d');
      cg.imageSmoothingEnabled = true; cg.clearRect(0, 0, nw, nh); cg.drawImage(src, 0, 0, sw, sh, 0, 0, nw, nh);
      src = c; sw = nw; sh = nh; i++;
    }
    const k = 'f' + w + '_' + h, c = MOS[k] || (MOS[k] = DL.mk(w, h)), cg = c.getContext('2d');
    cg.imageSmoothingEnabled = true; cg.clearRect(0, 0, w, h); cg.drawImage(src, 0, 0, sw, sh, 0, 0, w, h);
    g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, w, h, 0, 0, w * B, h * B);
  }
  const S = { t: 0, done: false, skipAt: null, trocou: false };
  function quadro(sc) {
    const cw = sc.canvas.width, ch = sc.canvas.height;
    monta(cw, ch);
    const g = V.g, W = V.W, t = S.t, jan = V.jan;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    // o avanço até a janela: a cabine amplia em volta da janela do jogador, cada vez mais rápido (z), até a
    // janela passar das bordas; depois a descida (o chão se aproxima)
    const kj = ease(TL.janela[0], TL.janela[1], t), kd = ease(TL.desce[0], TL.desce[1], t);
    const z = Math.pow(30, kj);
    // o ponto de vista: começa no meio da janela e vai para o meio da tela
    const fx = lerp(jan.x, W / 2, kj), fy = lerp(jan.y, HV / 2, kj);
    const desvio = 6 * (1 - kj); // (o lago bem no meio da janela dele)
    // 1 lá fora: a paisagem (amplia devagar: está longe; na descida, bem mais)
    // (sempre cobrindo a tela inteira: todas as janelas da cabine mostram o chão lá embaixo)
    const cobreTela = Math.max(Math.max(fx, W - fx) / FOCO.x, (fy + desvio + 4) / (FOCO.y - HOR * 0.2)) * 1.03;
    const zo = Math.max(cobreTela, 0.32 + kj * 0.43) * (1 + kd * 2.4) * (1 + 0.02 * Math.sin(t * 0.7));
    const balanco = Math.sin(t * 1.1) * 1.2;
    const px0 = Math.round(fx - FOCO.x * zo), py0 = Math.round(fy + desvio - FOCO.y * zo + balanco - kd * 40), pw = Math.round(PW * zo), ph = Math.round(PH * zo);
    g.drawImage(V.pais, px0, py0, pw, ph);
    // (tela alta: a última linha do chão continua até embaixo, sem faixa vazia)
    if (py0 + ph < HV) g.drawImage(V.pais, 0, PH - 1, PW, 1, px0, py0 + ph, pw, HV - py0 - ph);
    // as nuvens: na descida, entram pelos lados e por baixo até cobrir a tela (as mesmas do lago)
    const cobre = smooth(TL.cobre[0], TL.cobre[1], t);
    if (cobre > 0 && DL.Nuvens) DL.Nuvens.desenha(g, W, HV, 1 - cobre, cobre, performance.now() / 1000);
    // 2 a vista lá fora no mesmo tamanho de pixel da cabine (4,5 px); quando a câmera avança, os pixels da
    // vista diminuem junto com a ampliação, até ficar nítida: a mesma imagem, só ganhando resolução
    const B = Math.round((HV / CV) / z);
    if (B > 1) mosaico(g, W, B);
    // entrada (do preto) e Pular
    let preto = 1 - smooth(TL.entra[0], TL.entra[1], t);
    if (S.skipAt != null) preto = Math.max(preto, smooth(S.skipAt, S.skipAt + 0.35, t));
    const o = sc.ctx, esc = ch / HV;
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.imageSmoothingEnabled = false;
    o.drawImage(V.cv, 0, 0, W, HV, 0, 0, Math.round(W * esc), ch);
    // 3 a cabine, desenhada direto na tela de verdade (pixels inteiros do mesmo tamanho da cena da cabine)
    // (ao passar pela janela, o que está na frente dela, as poltronas e as cabeças, some rápido)
    const some = 1 - smooth(9, 18, z);
    if (V.cab && some > 0.01) {
      const c = V.cab, [img, img2] = DL.Cabine.pintaPerto(c.W, c.jog, t, OUTROS), k = (ch / CV) * z;
      o.globalAlpha = some;
      // a janela do jogador (c.jx, c.jy na tela da cabine) fica em fx, fy (na tela de 360)
      const ox = fx * esc - c.jx * k, oy = fy * esc - c.jy * k;
      const dx = Math.round(ox + c.dx * k), dy = Math.round(oy), dw = Math.round(c.W * k), dh = Math.round(CV * k);
      o.drawImage(img, dx, dy, dw, dh);
      // as poltronas e as pessoas estão mais perto da câmera: somem logo no começo do avanço
      const frente = some * (1 - smooth(2.2, 5, z));
      if (frente > 0.01) { o.globalAlpha = frente; o.drawImage(img2, dx, dy, dw, dh); o.globalAlpha = some; }
      // o mesmo escurecido dos cantos da cabine (some ao atravessar a janela)
      const a = 0.35 * (1 - smooth(0, 0.3, kj)), cwid = Math.round(W * esc);
      if (a > 0.01) {
        const vg = o.createRadialGradient(cwid / 2, ch / 2, Math.min(cwid, ch) * 0.3, cwid / 2, ch / 2, Math.hypot(cwid, ch) * 0.6); // (no celular em pé também, sem círculo)
        vg.addColorStop(0, 'rgba(255,200,130,0)'); vg.addColorStop(1, 'rgba(30,10,30,' + a.toFixed(3) + ')');
        o.fillStyle = vg; o.fillRect(0, 0, cwid, ch);
      }
      o.globalAlpha = 1;
    }
    if (preto > 0.003) { o.fillStyle = 'rgba(0,0,0,' + preto.toFixed(3) + ')'; o.fillRect(0, 0, Math.round(W * esc), ch); }
  }

  /* ------------------------------------------------------------------ */
  /* Som: o ronco abafado da cabine vira o vento lá fora                  */
  /* ------------------------------------------------------------------ */
  const somLigado = () => { try { return localStorage.getItem('venti-som') !== '0'; } catch (e) { return true; } };
  let ac = null, som = null;
  function somLiga() {
    if (!somLigado() || som) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { ac = ac || new AC(); } catch (e) { return; }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    const n = ac.sampleRate * 2, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), gn = ac.createGain();
    s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 180; gn.gain.value = 0;
    s.connect(f); f.connect(gn); gn.connect(ac.destination); s.start();
    som = { s, f, gn };
  }
  function somAjusta(t) {
    if (!som) return;
    const fora = smooth(TL.janela[0] + 1, TL.janela[1], t), at = ac.currentTime;
    som.f.frequency.setTargetAtTime(180 + fora * 1400 - smooth(TL.cobre[0], TL.troca, t) * 900, at, 0.2);
    som.gn.gain.setTargetAtTime((0.1 + fora * 0.06) * (1 - smooth(TL.cobre[1], TL.troca, t) * 0.6), at, 0.2);
  }
  function somDesliga() {
    if (!som || !ac) return;
    const x = som; som = null;
    x.gn.gain.setTargetAtTime(0, ac.currentTime, 0.5);
    setTimeout(() => { try { x.s.stop(); } catch (e) { /* já parou */ } }, 2500);
  }

  // a troca para o lago: sem escurecer (o lago começa com as mesmas nuvens cobrindo tudo).
  // O lago leva um tempo preparando (o mapa da cidade) e nesse tempo a página fica ocupada; para a tela não
  // parar, uma cópia das nuvens fica por cima (#nuvensTela) "descendo" devagar com uma animação de CSS, que
  // o navegador toca sozinho mesmo com a página ocupada. O lago tira a cópia quando estiver pronto.
  function fim(game) {
    if (S.done) return;
    S.done = true;
    const fonte = game.scene.canvas, velha = $('nuvensTela');
    if (velha) velha.remove();
    const caixa = document.createElement('div');
    caixa.id = 'nuvensTela'; caixa.className = 'nuvens-tela';
    // três camadas (o fundo coberto, as nuvens de longe, as de perto), do tamanho da tela pequena e ampliadas
    // com pixels nítidos como o resto; juntas são exatamente o último quadro (sem pulo na troca)
    const partes = DL.Nuvens && DL.Nuvens.camadas ? DL.Nuvens.camadas(V.W, HV, performance.now() / 1000) : null;
    if (partes) partes.forEach((c, i) => { c.className = 'nuvens-tela__c nuvens-tela__c' + i; caixa.appendChild(c); });
    else { const c = document.createElement('canvas'); c.width = fonte.width; c.height = fonte.height; c.getContext('2d').drawImage(fonte, 0, 0); c.className = 'nuvens-tela__c'; caixa.appendChild(c); }
    fonte.insertAdjacentElement('afterend', caixa);
    // espera a passagem aparecer na tela (e as animações começarem) antes de trocar de mapa
    requestAnimationFrame(() => requestAnimationFrame(() => game.loadMap(DL.MAPS.lago ? 'lago' : 'rua')));
  }

  DL.registerMap({
    id: 'chegada',
    name: 'Chegada',
    tiles: ['###', '#.#', '###'],
    items: [],
    spawn: [1, 1],
    enter(game) {
      Object.assign(S, { t: 0, done: false, skipAt: null });
      // (&t= só vale para o mapa pedido em ?mapa=; chegando de outra cena, começa do começo)
      const q = new URLSearchParams(location.search), t0 = q.get('mapa') === 'chegada' ? parseFloat(q.get('t')) : 0;
      if (t0 > 0) S.t = Math.min(t0, TL.troca - 0.2);
      game.locked = true;
      game.player.hidden = true;
      document.body.classList.add('in-cutscene');
      $('cutscene').hidden = false;
      $('cutSkip').onclick = () => { if (S.skipAt == null) S.skipAt = S.t; };
      game.scene.drawInstead = () => { quadro(game.scene); return true; };
      somLiga();
    },
    update(game, dt) {
      if (S.done) return;
      S.t += Math.min(dt, 0.05);
      somAjusta(S.t);
      if (S.t >= TL.troca) fim(game);
      if (S.skipAt != null && S.t >= S.skipAt + 0.4) { S.done = true; game.goTo(DL.MAPS.lago ? 'lago' : 'rua'); }
    },
    key(game, ev) {
      if (ev.type === 'keydown' && (ev.code === 'Escape' || ev.code === 'Enter' || ev.code === 'Space') && S.skipAt == null) S.skipAt = S.t;
      ev.preventDefault();
      return true;
    },
    leave(game) {
      game.scene.drawInstead = null;
      somDesliga();
      document.body.classList.remove('in-cutscene');
      $('cutscene').hidden = true;
    },
  });
  DL.Chegada = { S, TL, V, prepara };
})();
