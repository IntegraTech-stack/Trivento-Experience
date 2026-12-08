/* Venti Experience — o MAPA DO BRASIL do painel de passagens, todo em pixel art.

   Uma tela de 480 × 270 pixels de arte, ampliada em escala inteira e sem suavização. Tudo aqui é desenhado
   por código, pixel a pixel, com uma paleta curta (azul-noite, verdes, dourado e o rosa da Trivento):
   nada de degradê liso, desfoque ou canto arredondado; as transições são faixas e pontilhado.

     DL.MapaBrasil.W, .H                    480 × 270
     DL.MapaBrasil.projeta(lon, lat)        → [x, y] no mapa (pixels de arte)
     DL.MapaBrasil.fundo()                  → canvas 480 × 270: o mapa parado com a moldura (pintado 1 vez)
     DL.MapaBrasil.AEROPORTO                onde fica o aeroporto de origem ("Você está aqui")
     DL.MapaBrasil.fonte                    { texto(g, s, x, y, cor, tam), largura(s, tam) } — tam 1 = 5×7, 0 = 3×5
*/
(function () {
  'use strict';
  const DL = window.DL;
  const W = 480, H = 270;

  /* ------------------------------------------------------------------ */
  /* A fonte de pixels: 5 × 7 (maiúsculas, minúsculas, números) e 3 × 5, */
  /* as duas com todos os acentos do português                           */
  /* ------------------------------------------------------------------ */
  const F7 = {
    A: '0E 11 11 11 1F 11 11', B: '1E 11 11 1E 11 11 1E', C: '0E 11 10 10 10 11 0E', D: '1C 12 11 11 11 12 1C', E: '1F 10 10 1E 10 10 1F',
    F: '1F 10 10 1E 10 10 10', G: '0E 11 10 17 11 11 0F', H: '11 11 11 1F 11 11 11', I: '0E 04 04 04 04 04 0E', J: '07 02 02 02 02 12 0C',
    K: '11 12 14 18 14 12 11', L: '10 10 10 10 10 10 1F', M: '11 1B 15 15 11 11 11', N: '11 11 19 15 13 11 11', O: '0E 11 11 11 11 11 0E',
    P: '1E 11 11 1E 10 10 10', Q: '0E 11 11 11 15 12 0D', R: '1E 11 11 1E 14 12 11', S: '0F 10 10 0E 01 01 1E', T: '1F 04 04 04 04 04 04',
    U: '11 11 11 11 11 11 0E', V: '11 11 11 11 11 0A 04', W: '11 11 11 15 15 15 0A', X: '11 11 0A 04 0A 11 11', Y: '11 11 11 0A 04 04 04',
    Z: '1F 01 02 04 08 10 1F',
    a: '00 00 0E 01 0F 11 0F', b: '10 10 16 19 11 11 1E', c: '00 00 0E 10 10 11 0E', d: '01 01 0D 13 11 11 0F', e: '00 00 0E 11 1F 10 0E',
    f: '06 09 08 1C 08 08 08', g: '00 00 0F 11 0F 01 0E', h: '10 10 16 19 11 11 11', i: '04 00 0C 04 04 04 0E', j: '02 00 06 02 02 12 0C',
    k: '10 10 12 14 18 14 12', l: '0C 04 04 04 04 04 0E', m: '00 00 1A 15 15 11 11', n: '00 00 16 19 11 11 11', o: '00 00 0E 11 11 11 0E',
    p: '00 00 1E 11 1E 10 10', q: '00 00 0D 13 0F 01 01', r: '00 00 16 19 10 10 10', s: '00 00 0E 10 0E 01 1E', t: '08 08 1C 08 08 09 06',
    u: '00 00 11 11 11 13 0D', v: '00 00 11 11 11 0A 04', w: '00 00 11 11 15 15 0A', x: '00 00 11 0A 04 0A 11', y: '00 00 11 11 0F 01 0E',
    z: '00 00 1F 02 04 08 1F',
    0: '0E 11 13 15 19 11 0E', 1: '04 0C 04 04 04 04 0E', 2: '0E 11 01 02 04 08 1F', 3: '1F 02 04 02 01 11 0E', 4: '02 06 0A 12 1F 02 02',
    5: '1F 10 1E 01 01 11 0E', 6: '06 08 10 1E 11 11 0E', 7: '1F 01 02 04 08 08 08', 8: '0E 11 11 0E 11 11 0E', 9: '0E 11 11 0F 01 02 0C',
    ':': '00 0C 0C 00 0C 0C 00', '-': '00 00 00 1F 00 00 00', '.': '00 00 00 00 00 0C 0C', ',': '00 00 00 00 0C 04 08', '?': '0E 11 01 02 04 00 04',
    '!': '04 04 04 04 04 00 04', '·': '00 00 00 04 00 00 00', '/': '01 01 02 04 08 10 10', ' ': '00 00 00 00 00 00 00', "'": '04 04 08 00 00 00 00',
    '(': '02 04 08 08 08 04 02', ')': '08 04 02 02 02 04 08',
  };
  const F5 = Object.assign({}, (DL.Arte && DL.Arte.FONT) || {}, {
    '?': ['##.', '..#', '.#.', '...', '.#.'], '!': ['.#.', '.#.', '.#.', '...', '.#.'], '·': ['...', '...', '.#.', '...', '...'], ' ': ['...', '...', '...', '...', '...'],
    '/': ['..#', '..#', '.#.', '#..', '#..'], '(': ['.#.', '#..', '#..', '#..', '.#.'], ')': ['.#.', '..#', '..#', '..#', '.#.'],
  });
  // o acento de cada letra: a letra-base e a marca (desenhada em cima, ou a cedilha embaixo)
  const ACENTO = { 'Á': 'A´', 'À': 'A`', 'Â': 'A^', 'Ã': 'A~', 'É': 'E´', 'Ê': 'E^', 'Í': 'I´', 'Ó': 'O´', 'Ô': 'O^', 'Õ': 'O~', 'Ú': 'U´', 'Ç': 'C¸',
    'á': 'a´', 'à': 'a`', 'â': 'a^', 'ã': 'a~', 'é': 'e´', 'ê': 'e^', 'í': 'ı´', 'ó': 'o´', 'ô': 'o^', 'õ': 'o~', 'ú': 'u´', 'ç': 'c¸' };
  F7['ı'] = '00 00 0C 04 04 04 0E';
  const MARCA7 = { '´': ['00010', '00100'], '`': ['01000', '00100'], '^': ['00100', '01010'], '~': ['01101', '10110'] };
  const MARCA5 = { '´': ['..#', '.#.'], '`': ['#..', '.#.'], '^': ['.#.', '#.#'], '~': ['.##', '##.'] };
  const bits7 = {};
  for (const k in F7) bits7[k] = F7[k].split(' ').map((h) => parseInt(h, 16));
  function texto(g, s, x, y, cor, tam) {
    g.fillStyle = cor;
    const t = tam == null ? 1 : tam;
    for (const ch0 of String(s)) {
      const ac = ACENTO[ch0], ch = ac ? ac[0] : ch0, mk = ac ? ac[1] : null;
      if (t === 1) {
        const b = bits7[ch] || bits7[ch.toUpperCase()] || bits7['?'];
        const minus = ch === ch.toLowerCase() && ch !== ch.toUpperCase() || ch === 'ı';
        for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) if (b[j] & (16 >> i)) g.fillRect(x + i, y + j, 1, 1);
        if (mk === '¸') { g.fillRect(x + 2, y + 7, 1, 1); g.fillRect(x + 1, y + 8, 2, 1); }
        else if (mk) { const m = MARCA7[mk], dy = minus ? -1 : -3; m.forEach((r, j) => { for (let i = 0; i < 5; i++) if (r[i] === '1') g.fillRect(x + i, y + dy + j, 1, 1); }); }
        x += 6;
      } else {
        const rows = F5[ch.toUpperCase()] || F5['?'];
        rows.forEach((r, j) => { for (let i = 0; i < 3; i++) if (r[i] === '#') g.fillRect(x + i, y + j, 1, 1); });
        if (mk === '¸') g.fillRect(x + 1, y + 5, 1, 1);
        else if (mk) MARCA5[mk].forEach((r, j) => { for (let i = 0; i < 3; i++) if (r[i] === '#') g.fillRect(x + i, y - 3 + j, 1, 1); });
        x += 4;
      }
    }
    return x;
  }
  const largura = (s, tam) => [...String(s)].length * ((tam == null ? 1 : tam) === 1 ? 6 : 4) - 1;
  // texto com contorno de 1 px (para ler em cima do mapa)
  function textoC(g, s, x, y, cor, borda, tam) {
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) texto(g, s, x + dx, y + dy, borda, tam);
    texto(g, s, x, y, cor, tam);
  }

  /* ------------------------------------------------------------------ */
  /* A geografia (graus) e a projeção                                     */
  /* ------------------------------------------------------------------ */
  const S = 5.8, LON0 = -84.4, LAT0 = 5.8, OX = 6, OY = 23;
  const projeta = (lon, lat) => [OX + (lon - LON0) * S, OY + (LAT0 - lat) * S];
  // o contorno do Brasil: as fronteiras de terra (as mesmas do painel antigo) e o litoral com bem mais pontos
  const FRONTEIRA_N = [[-73.9, -7.3], [-72.9, -5.2], [-70.0, -4.3], [-69.5, -1.0], [-69.9, 1.0], [-67.9, 1.7], [-66.9, 1.2], [-64.9, 1.9], [-64.0, 2.4], [-64.6, 4.0],
    [-62.8, 4.0], [-61.2, 4.5], [-60.2, 5.2], [-59.6, 4.2], [-59.8, 2.2], [-58.0, 1.5], [-56.2, 1.9], [-54.6, 2.3], [-52.9, 2.2], [-51.6, 4.2]];
  const LITORAL = [[-51.6, 4.2], [-51.1, 3.1], [-50.7, 2.1], [-50.1, 1.7], [-49.9, 1.0], [-50.4, 0.4], [-51.0, 0.0], [-51.5, -0.8], [-51.1, -1.6], [-50.2, -2.2],
    [-49.2, -2.2], [-48.6, -1.6], [-48.3, -0.9], [-47.9, -0.6], [-46.9, -0.9], [-45.9, -1.2], [-45.3, -1.5], [-44.7, -2.0], [-44.4, -2.7], [-44.0, -2.4], [-43.4, -2.4],
    [-42.0, -2.7], [-41.0, -2.9], [-40.0, -2.85], [-39.0, -3.4], [-38.5, -3.7], [-37.6, -4.4], [-37.0, -4.8], [-36.2, -5.1], [-35.5, -5.15], [-35.2, -5.5], [-35.0, -6.3],
    [-34.85, -7.2], [-34.85, -8.0], [-35.1, -9.0], [-35.7, -9.6], [-36.4, -10.5], [-37.1, -11.0], [-37.7, -12.0], [-38.3, -12.8], [-38.6, -13.0], [-38.9, -13.6],
    [-39.0, -14.8], [-39.0, -15.6], [-39.2, -17.0], [-39.3, -17.9], [-39.7, -19.0], [-40.0, -19.8], [-40.3, -20.3], [-40.9, -21.3], [-41.0, -21.9], [-41.9, -22.6],
    [-42.0, -22.95], [-43.1, -23.0], [-44.0, -23.05], [-44.6, -23.35], [-45.4, -23.8], [-46.4, -24.0], [-47.0, -24.5], [-47.9, -25.1], [-48.5, -25.8], [-48.6, -26.8],
    [-48.6, -27.6], [-48.8, -28.5], [-49.6, -29.2], [-50.2, -30.2], [-50.8, -31.1], [-51.6, -31.9], [-52.1, -32.2], [-52.8, -33.0], [-53.4, -33.7]];
  const FRONTEIRA_S = [[-53.5, -32.5], [-55.6, -30.9], [-57.6, -30.2], [-55.9, -28.1], [-53.8, -27.1], [-54.6, -25.6], [-54.3, -24.1], [-55.6, -22.6], [-57.9, -22.1],
    [-57.9, -20.0], [-58.2, -17.3], [-60.2, -16.3], [-60.4, -13.6], [-62.4, -13.2], [-65.3, -11.0], [-66.6, -9.9], [-68.6, -11.0], [-70.5, -11.0], [-70.6, -9.5],
    [-72.4, -9.8], [-73.2, -9.4]];
  const BRASIL = [...FRONTEIRA_N, ...LITORAL.slice(1), ...FRONTEIRA_S];
  const MARAJO = [[-50.9, -0.5], [-50.0, -0.05], [-49.2, -0.25], [-48.5, -0.6], [-48.4, -1.2], [-48.9, -1.75], [-49.9, -1.8], [-50.6, -1.3]];
  const LAGOA_PATOS = [[-51.2, -30.1], [-50.75, -30.6], [-51.0, -31.3], [-51.8, -31.8], [-52.15, -32.1], [-51.75, -31.3], [-51.4, -30.6]];
  // os vizinhos (o resto da América do Sul) e a pontinha da África
  const VIZINHOS = [[-84, 9.6], [-80.2, 7.4], [-78.2, 8.2], [-77.3, 8.7], [-75.5, 10.7], [-74.2, 11.3], [-72.3, 11.8], [-71.4, 12.4], [-69.8, 11.4], [-68.2, 10.5],
    [-66, 10.6], [-64, 10.6], [-62, 10.7], [-60.8, 9.4], [-60.0, 8.5], [-59.0, 8.0], [-58.2, 6.8], [-57.2, 6.0], [-55.9, 5.9], [-54.0, 5.8], [-52.9, 5.4],
    ...LITORAL, [-54.2, -34.4], [-55.2, -34.9], [-56.3, -34.9], [-57.8, -34.4], [-58.5, -34.1], [-57.2, -35.8], [-57.5, -37.5], [-58.5, -38.6], [-62.3, -38.8],
    [-75, -40], [-73.6, -37], [-72.6, -35], [-71.7, -33], [-71.4, -30], [-71.3, -27], [-70.6, -24], [-70.3, -18.4], [-71.4, -17.6], [-73, -16.4], [-75, -15.4],
    [-76.3, -13.4], [-77.2, -12], [-78.5, -9.6], [-79.6, -7.5], [-81.2, -5.9], [-81.3, -4.6], [-80.3, -3.4], [-80.9, -2.2], [-80.4, -0.6], [-80.1, 0.8], [-79, 1.6],
    [-78.3, 2.6], [-77.3, 3.9], [-77.4, 6.6], [-78.0, 7.3], [-79.2, 7.6], [-80.4, 7.3], [-81.6, 7.6], [-84, 8.2]];
  const AFRICA = [[-14, 12], [-13.3, 9.6], [-11.4, 6.9], [-9.4, 5.4], [-7.6, 4.4], [-5.5, 5.0], [-3.2, 5.1], [-1.0, 4.9], [1.2, 6.1], [4, 6.4], [4, 12]];
  // as divisas dos estados (simplificadas: só para dar o desenho do país)
  const DIVISAS = [
    [[-58.8, 1.4], [-56.4, -2.5], [-58.3, -7.3]], [[-66.6, -9.9], [-62.0, -8.0], [-58.3, -7.3], [-50.2, -9.8]], [[-50.2, -9.8], [-48.3, -5.4], [-47.2, -2.2], [-46.2, -1.1]],
    [[-50.2, -9.8], [-50.8, -13.0], [-53.0, -17.8], [-51.0, -19.8]], [[-62.0, -8.0], [-60.4, -13.6]], [[-51.0, -19.8], [-53.2, -22.6], [-54.3, -24.1]],
    [[-50.2, -9.8], [-46.0, -13.0], [-46.3, -15.2], [-49.0, -19.4], [-51.0, -19.8]], [[-46.0, -13.0], [-45.9, -10.3], [-43.0, -9.3], [-40.5, -9.4], [-38.2, -9.0], [-36.4, -10.5]],
    [[-41.8, -2.9], [-43.0, -5.2], [-45.5, -9.4], [-45.9, -10.3]], [[-46.3, -15.2], [-44.0, -14.8], [-40.0, -16.2], [-39.6, -18.2]],
    [[-51.0, -19.8], [-47.5, -20.3], [-46.6, -22.4], [-44.8, -22.6], [-41.9, -21.0]], [[-53.2, -22.6], [-49.8, -22.9], [-48.2, -25.2]],
    [[-53.8, -26.2], [-48.6, -26.0]], [[-53.8, -27.1], [-50.4, -27.6], [-49.8, -29.3]], [[-40.5, -9.4], [-40.8, -7.0], [-40.4, -3.0]], [[-37.3, -4.8], [-38.7, -7.4], [-40.8, -7.0]],
    [[-38.7, -7.4], [-35.0, -7.4]], [[-40.0, -8.0], [-35.1, -8.9]], [[-73.0, -7.0], [-66.6, -9.9]], [[-60.2, 2.0], [-62.5, 0.8], [-64.9, 1.9]], [[-54.6, 2.3], [-54.9, -0.8], [-51.5, -0.8]],
  ];
  // os rios (do mais fino ao mais largo); o Amazonas e o Xingu ganham destaque
  const RIOS = [
    { l: 2, p: [[-73.5, -4.3], [-70.0, -3.6], [-67.0, -2.8], [-64.0, -3.4], [-61.0, -3.2], [-59.0, -3.1], [-56.5, -2.3], [-54.7, -2.4], [-52.6, -1.6], [-51.4, -0.6], [-50.4, 0.2]] },
    { l: 1, p: [[-67.4, 0.9], [-64.5, -0.4], [-62.0, -1.8], [-60.1, -3.0]] },                                  // Negro
    { l: 1, p: [[-65.4, -10.2], [-63.4, -8.6], [-61.0, -6.2], [-59.4, -3.6]] },                                  // Madeira
    { l: 1, p: [[-57.0, -11.5], [-56.6, -8.0], [-55.6, -5.0], [-54.7, -2.4]] },                                  // Tapajós
    { l: 2, p: [[-53.2, -12.6], [-53.0, -9.6], [-52.6, -7.4], [-52.9, -5.0], [-52.2, -3.4], [-51.9, -2.1]] },   // Xingu
    { l: 1, p: [[-49.0, -15.6], [-48.6, -12.0], [-48.3, -8.5], [-48.6, -5.6], [-49.2, -3.6], [-49.4, -2.0]] },  // Tocantins
    { l: 1, p: [[-52.6, -15.4], [-50.6, -12.4], [-49.9, -9.0], [-48.6, -5.6]] },                                 // Araguaia
    { l: 1, p: [[-46.2, -20.2], [-45.0, -17.6], [-43.8, -15.0], [-43.1, -12.6], [-41.4, -9.4], [-39.4, -9.0], [-37.8, -9.8], [-36.4, -10.5]] }, // São Francisco
    { l: 1, p: [[-50.9, -19.9], [-52.2, -21.4], [-53.6, -23.0], [-54.6, -25.5], [-55.6, -27.4]] },              // Paraná
    { l: 1, p: [[-56.8, -15.2], [-57.3, -17.8], [-57.8, -20.4], [-57.9, -22.1]] },                               // Paraguai
  ];
  // as serras (lon, lat, quantos picos, espalhamento)
  const SERRAS = [[-50.3, -6.1, 6, 1.0], [-43.6, -18.2, 7, 1.7], [-42.6, -13.0, 5, 1.1], [-45.3, -22.4, 6, 1.1], [-48.2, -24.6, 5, 1.0], [-60.8, 3.6, 4, 0.8], [-51.4, -28.3, 4, 0.9]];
  // o aeroporto de origem: Confins, em Belo Horizonte (MG). O desenho fica um pouco ao norte do ponto exato
  // (-43,97, -19,63) para caber entre a Unidade 4 (acima) e Lorena (abaixo) sem cobrir as miniaturas delas;
  // a plaquinha vai para o oeste, que está livre
  const AEROPORTO = { lon: -43.5, lat: -17.6, nome: 'Belo Horizonte', sigla: 'BH', codigo: 'CNF' };

  /* ------------------------------------------------------------------ */
  /* A paleta                                                             */
  /* ------------------------------------------------------------------ */
  const C = {
    marFundo: '#0a1238', mar1: '#0d1a4a', mar2: '#12245e', mar3: '#183276', mar4: '#20448e', mar5: '#2a58a6', onda: '#2c4a96', ondaClara: '#4b72c0', espuma: '#bfe6ff', espuma2: '#79b4ec',
    viz1: '#1b2536', viz2: '#212d40', vizBorda: '#33435c', vizLuz: '#2a3850',
    amz0: '#0b3a22', amz1: '#0f4a2a', amz2: '#16603a', amz3: '#1f7a45', amz4: '#33a05a',
    cer1: '#6c8636', cer2: '#7f9a42', cer3: '#98b04e', cerArv: '#4b6526',
    caa1: '#a48644', caa2: '#b99a52', caa3: '#8a6c34', caaCacto: '#5e7a34',
    atl1: '#17643a', atl2: '#22844a', atl3: '#38a65a',
    pam1: '#78a856', pam2: '#8cbc64',
    pan1: '#3c7656', panAgua: '#4b8fc8',
    rio: '#56b4ec', rioEsc: '#2e78c4', rioLuz: '#a8e0ff',
    divisa: '#e9dea4', costa: '#06102e',
    pedra1: '#5a4128', pedra2: '#8a6640', pedra3: '#c09a62', pedraTopo: '#ecd49a',
    metal0: '#0d0f1c', metal1: '#1a1e33', metal2: '#262c48', metal3: '#353d62', metal4: '#4b5580', metalLuz: '#7a86b8',
    ouro: '#ffd27a', ouroEsc: '#c48f2c', rosa: '#fe0178', rosaEsc: '#a8004f', rosaClaro: '#ff7ab8', branco: '#f4f1ff', verde: '#38f08a',
  };

  /* ------------------------------------------------------------------ */
  /* Ferramentas: ruído, polígono pixel a pixel, linha                    */
  /* ------------------------------------------------------------------ */
  const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + (s || 0) * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  function ruido(x, y, esc, s) {
    const fx = x / esc, fy = y / esc, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const a = hash(x0, y0, s), b = hash(x0 + 1, y0, s), c = hash(x0, y0 + 1, s), d = hash(x0 + 1, y0 + 1, s), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }
  // preenche um polígono (pontos em graus) numa grade W × H, linha a linha, sem suavização
  function rasteriza(grade, pol, valor) {
    const P = pol.map((p) => projeta(p[0], p[1])), n = P.length;
    for (let y = 0; y < H; y++) {
      const cy = y + 0.5, xs = [];
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const [x1, y1] = P[j], [x2, y2] = P[i];
        if ((y1 <= cy && y2 > cy) || (y2 <= cy && y1 > cy)) xs.push(x1 + ((cy - y1) / (y2 - y1)) * (x2 - x1));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil(xs[k] - 0.5)); x < Math.min(W, Math.ceil(xs[k + 1] - 0.5)); x++) grade[y * W + x] = valor;
    }
  }
  // linha de pixels (Bresenham) entre dois pontos inteiros
  function linha(x0, y0, x1, y1, fn) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy, i = 0;
    for (;;) { fn(x0, y0, i++); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  }
  // distância (em passos de 8 vizinhos) de cada pixel até o mais perto onde fonte(i) é verdade
  function distancia(fonte, max) {
    const d = new Uint8Array(W * H).fill(255), fila = new Int32Array(W * H);
    let a = 0, b = 0;
    for (let i = 0; i < W * H; i++) if (fonte(i)) { d[i] = 0; fila[b++] = i; }
    while (a < b) {
      const i = fila[a++], x = i % W, y = (i / W) | 0, v = d[i] + 1;
      if (v > max) continue;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        const nx = x + ox, ny = y + oy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = ny * W + nx;
        if (d[j] > v) { d[j] = v; fila[b++] = j; }
      }
    }
    return d;
  }

  /* ------------------------------------------------------------------ */
  /* O mapa                                                               */
  /* ------------------------------------------------------------------ */
  const MAR = 0, VIZ = 1, BR = 2, LAGO = 3;
  let FUNDO = null, TERRA = null;
  function pintaMapa(g) {
    const t = new Uint8Array(W * H);  // o que é cada pixel
    rasteriza(t, AFRICA, VIZ); rasteriza(t, VIZINHOS, VIZ); rasteriza(t, BRASIL, BR); rasteriza(t, MARAJO, BR); rasteriza(t, LAGOA_PATOS, LAGO);
    TERRA = t;
    const dMar = distancia((i) => t[i] === VIZ || t[i] === BR, 14);          // no mar: a distância até a costa
    const dCosta = distancia((i) => t[i] === MAR, 40);                        // na terra: a distância até o mar
    const img = g.createImageData(W, H), P32 = new Uint32Array(img.data.buffer);
    const pk = {};
    for (const k in C) { const h = C[k]; if (h[0] === '#') pk[h] = (0xff000000 | (parseInt(h.slice(5, 7), 16) << 16) | (parseInt(h.slice(3, 5), 16) << 8) | parseInt(h.slice(1, 3), 16)) >>> 0; }
    const put = (i, h) => { P32[i] = pk[h]; };
    const BIO = new Uint8Array(W * H); // 1 amazônia, 2 cerrado, 3 caatinga, 4 mata atlântica, 5 pampa, 6 pantanal
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, k = t[i], xy = (x + y) & 1;
      if (k === MAR || k === LAGO) {
        // o mar em faixas: mais claro junto da costa, com pontilhado entre uma faixa e a outra
        const d = k === LAGO ? 3 : dMar[i], n = ruido(x, y, 9, 3) * 2.2;
        const f = d + n;
        let c;
        if (d === 1 && k === MAR) c = (hash(x, y, 7) < 0.55) ? C.espuma : C.espuma2;
        else if (f < 3.2) c = C.mar5;
        else if (f < 4.2) c = xy ? C.mar5 : C.mar4;
        else if (f < 6) c = C.mar4;
        else if (f < 7) c = xy ? C.mar4 : C.mar3;
        else if (f < 9.5) c = C.mar3;
        else if (f < 10.5) c = xy ? C.mar3 : C.mar2;
        else if (f < 13.5) c = C.mar2;
        else if (f < 14.5) c = xy ? C.mar2 : C.mar1;
        else c = ruido(x, y, 26, 5) > 0.72 && (x % 4 === 0) && (y % 2 === 0) ? C.marFundo : C.mar1;
        put(i, c);
        continue;
      }
      if (k === VIZ) {
        const borda = dMar[i] === 0 && (x > 0 && t[i - 1] === MAR || x < W - 1 && t[i + 1] === MAR || y > 0 && t[i - W] === MAR || y < H - 1 && t[i + W] === MAR);
        put(i, borda ? C.vizBorda : ruido(x, y, 14, 11) > 0.55 ? (xy ? C.viz2 : C.viz1) : C.viz1);
        continue;
      }
      // o Brasil: os biomas
      const lon = LON0 + (x + 0.5 - OX) / S, lat = LAT0 - (y + 0.5 - OY) / S, n = (ruido(x, y, 7, 21) - 0.5) * 1.6, dc = dCosta[i];
      let b;
      if (lat < -28.6 + n * 0.8 && lon > -57.8) b = 5;
      else if (lon > -58.4 + n * 0.5 && lon < -55.4 + n * 0.5 && lat < -15.9 && lat > -20.4 + n * 0.5) b = 6;
      else if (dc < 7 + n * 3 && lat < -5.6 && lat > -29) b = 4;
      else if (lon > -44.4 + n && lat > -15.6 + n && lat < -3.1 && dc >= 5) b = 3;
      else if (lat > -10.6 - Math.max(0, -58 - lon) * 0.28 + n && (lon < -47.4 + n || (lon < -44.8 && lat > -4.6))) b = 1;
      else b = 2;
      BIO[i] = b;
      const q = ruido(x, y, 5, 31), v = (x * 7 + y * 3) % 5;
      let c;
      if (b === 1) c = q > 0.66 ? C.amz2 : q > 0.3 ? (xy ? C.amz2 : C.amz1) : C.amz1;
      else if (b === 2) c = q > 0.62 ? C.cer3 : q > 0.32 ? (xy ? C.cer2 : C.cer1) : C.cer2;
      else if (b === 3) c = q > 0.64 ? C.caa2 : q > 0.3 ? (xy ? C.caa1 : C.caa2) : C.caa1;
      else if (b === 4) c = q > 0.6 ? C.atl2 : (xy ? C.atl1 : C.atl2);
      else if (b === 5) c = q > 0.5 ? C.pam2 : (xy ? C.pam1 : C.pam2);
      else c = q > 0.58 && v < 2 ? C.panAgua : (xy ? C.pan1 : C.atl1);
      put(i, c);
    }
    g.putImageData(img, 0, 0);
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const ehBR = (x, y) => x >= 0 && y >= 0 && x < W && y < H && t[y * W + x] === BR;
    // a floresta: copas de 3 × 3 com luz em cima e sombra embaixo, numa grade com variação
    for (let y = 2; y < H - 2; y += 3) for (let x = 1 + (((y / 3) | 0) % 2) * 1; x < W - 2; x += 3) {
      const jx = x + ((hash(x, y, 41) * 2) | 0), jy = y + ((hash(x, y, 43) * 2) | 0), i = jy * W + jx;
      if (!ehBR(jx - 1, jy - 1) || !ehBR(jx + 1, jy + 1) || !ehBR(jx + 1, jy - 1) || !ehBR(jx - 1, jy + 1)) continue;
      const b = BIO[i];
      if (b === 1 && hash(x, y, 47) < 0.86) {
        R(jx - 1, jy, 3, 1, C.amz3); R(jx, jy - 1, 1, 3, C.amz3); R(jx, jy - 1, 1, 1, C.amz4); R(jx - 1, jy, 1, 1, C.amz4);
        R(jx + 1, jy + 1, 1, 1, C.amz0); R(jx, jy + 1, 1, 1, C.amz1);
      } else if (b === 4 && hash(x, y, 53) < 0.6) {
        R(jx - 1, jy, 3, 1, C.atl3); R(jx, jy - 1, 1, 2, C.atl3); R(jx + 1, jy + 1, 1, 1, C.amz1);
      } else if (b === 2 && hash(x, y, 59) < 0.22) {
        R(jx, jy, 2, 1, C.cerArv); R(jx, jy - 1, 1, 1, C.amz3); R(jx, jy + 1, 1, 1, C.caa3);
      } else if (b === 3 && hash(x, y, 61) < 0.16) {
        R(jx, jy - 1, 1, 3, C.caaCacto); if (hash(x, y, 67) < 0.5) R(jx - 1, jy, 1, 1, C.caaCacto); else R(jx + 1, jy - 1, 1, 1, C.caaCacto);
      } else if (b === 5 && hash(x, y, 71) < 0.08) {
        R(jx, jy, 1, 1, C.atl1);
      }
    }
    // as serras: picos de pedra com o lado da luz (esquerda) e o da sombra
    for (const [lo, la, n, esp] of SERRAS) {
      for (let k = 0; k < n; k++) {
        const ang = hash(k, n, 73) * Math.PI * 2, r = Math.sqrt(hash(k, n, 79)) * esp;
        const [cx, cy] = projeta(lo + Math.cos(ang) * r * 1.3, la + Math.sin(ang) * r * 0.7), h = 3 + ((hash(k, n, 83) * 3) | 0);
        pico(g, Math.round(cx), Math.round(cy), h);
      }
    }
    // as divisas dos estados: pontilhado claro, só dentro do Brasil
    for (const d of DIVISAS) for (let s = 0; s + 1 < d.length; s++) {
      const [x0, y0] = projeta(d[s][0], d[s][1]), [x1, y1] = projeta(d[s + 1][0], d[s + 1][1]);
      linha(x0, y0, x1, y1, (x, y, i) => { if (i % 3 !== 2 && ehBR(x, y)) { g.globalAlpha = 0.38; R(x, y, 1, 1, C.divisa); g.globalAlpha = 1; } });
    }
    // os rios
    for (const r of RIOS) {
      for (let s = 0; s + 1 < r.p.length; s++) {
        const [x0, y0] = projeta(r.p[s][0], r.p[s][1]), [x1, y1] = projeta(r.p[s + 1][0], r.p[s + 1][1]);
        const larg = r.l === 2 && s > 1 ? 2 : 1;
        linha(x0, y0, x1, y1, (x, y) => {
          if (!ehBR(x, y) && t[y * W + x] !== VIZ) return;
          if (larg === 2) { R(x, y + 1, 1, 1, C.rioEsc); R(x + 1, y, 1, 1, C.rioEsc); }
          R(x, y, 1, 1, C.rio);
        });
      }
    }
    // o contorno do Brasil: 1 px escuro por fora no mar e a divisa com os vizinhos em dourado apagado
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (t[i] !== BR) continue;
      if ((t[i - 1] === VIZ || t[i + 1] === VIZ || t[i - W] === VIZ || t[i + W] === VIZ) && (x + y) % 2 === 0) R(x, y, 1, 1, '#c9b060');
    }
    // o nome dos oceanos, em letras espaçadas, bem apagado
    espacado(g, 'OCEANO', 252, 238, C.mar5, 3); espacado(g, 'ATLÂNTICO', 241, 246, C.mar5, 3);
    espacado(g, 'OCEANO', 14, 166, C.mar4, 1); espacado(g, 'PACÍFICO', 12, 174, C.mar4, 1);
    // ondinhas no mar fundo
    for (let k = 0; k < 140; k++) {
      const x = 4 + ((hash(k, 1, 91) * (W - 12)) | 0), y = OY + 2 + ((hash(k, 2, 91) * (H - OY - 14)) | 0);
      let ok = true;
      for (let j = -3; j <= 5 && ok; j++) for (let l = -2; l <= 2; l++) { const ii = (y + l) * W + x + j; if (t[ii] !== MAR || false) { ok = false; break; } }
      if (!ok) continue;
      R(x, y, 1, 1, C.onda); R(x + 1, y - 1, 2, 1, C.ondaClara); R(x + 3, y, 1, 1, C.onda);
    }
    rosaDosVentos(g, 40, 232);
  }
  function espacado(g, s, x, y, cor, esp) { for (const ch of s) { texto(g, ch, x, y, cor, 0); x += 4 + esp; } }
  function pico(g, cx, cy, h) {
    const R = (x, y, w, hh, c) => { g.fillStyle = c; g.fillRect(x, y, w, hh); };
    for (let j = 0; j < h; j++) {
      const y = cy - h + 1 + j, meia = j;
      R(cx - meia, y, meia, 1, C.pedra2); R(cx, y, 1, 1, C.pedra3); R(cx + 1, y, meia, 1, C.pedra1);
      if (j > 0) R(cx - meia, y, 1, 1, C.pedra3);
    }
    R(cx, cy - h + 1, 1, 1, C.pedraTopo); if (h > 3) R(cx - 1, cy - h + 2, 1, 1, C.pedraTopo);
    R(cx - h + 1, cy + 1, 2 * h - 1, 1, 'rgba(0,0,0,0.25)');
  }
  function rosaDosVentos(g, cx, cy) {
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    // o anel pontilhado
    for (let a = 0; a < 64; a++) { if (a % 2) continue; const an = (a / 64) * Math.PI * 2; R(Math.round(cx + Math.cos(an) * 15), Math.round(cy + Math.sin(an) * 15), 1, 1, C.mar5); }
    for (let a = 0; a < 48; a++) { const an = (a / 48) * Math.PI * 2; R(Math.round(cx + Math.cos(an) * 11), Math.round(cy + Math.sin(an) * 11), 1, 1, C.mar4); }
    // as pontas: N S L O grandes (lado claro e escuro), as diagonais menores
    const ponta = (dx, dy, len, claro, escuro) => {
      for (let k = 0; k <= len; k++) {
        const w = Math.round((len - k) / 3);
        const x = cx + dx * k, y = cy + dy * k;
        for (let s = -w; s <= w; s++) R(x + (dy ? s : 0), y + (dx ? s : 0), 1, 1, s < 0 ? claro : s > 0 ? escuro : claro);
      }
    };
    for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (let k = 0; k <= 7; k++) R(cx + dx * k, cy + dy * k, 1, 1, k < 5 ? C.ouroEsc : C.mar5);
    ponta(0, 1, 13, '#d6d2f0', '#7f86b8'); ponta(1, 0, 13, '#d6d2f0', '#7f86b8'); ponta(-1, 0, 13, '#d6d2f0', '#7f86b8');
    ponta(0, -1, 14, C.rosaClaro, C.rosa);
    R(cx - 1, cy - 1, 3, 3, C.ouro); R(cx, cy, 1, 1, '#fff6d8');
    textoC(g, 'N', cx - 2, cy - 25, C.branco, C.mar1, 1);
  }

  /* ------------------------------------------------------------------ */
  /* O aeroporto de origem, em miniatura (terminal, pista, torre)         */
  /* ------------------------------------------------------------------ */
  function aeroporto(g, cx, cy) {
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    // o terreno gramado em volta (uma plataforma)
    for (let j = -9; j <= 10; j++) for (let i = -17; i <= 17; i++) {
      const e = Math.abs(i) / 17.5 + Math.abs(j) / 10.5;
      if (e > 1.05) continue;
      R(cx + i, cy + j, 1, 1, e > 0.9 ? '#0a1a10' : e > 0.8 ? '#3a6a30' : ((i + j) & 1 ? '#7aa860' : '#86b46a'));
    }
    R(cx - 15, cy + 11, 31, 1, 'rgba(0,0,0,0.35)');
    // a pista na diagonal, com as faixas
    for (let k = -15; k <= 13; k++) {
      const x = cx + k, y = cy + 3 + Math.round(k * 0.36);
      R(x, y, 1, 3, '#3a3f4c'); R(x, y - 1, 1, 1, '#6a7080'); R(x, y + 3, 1, 1, '#22262f');
      if (k % 4 === 0 && Math.abs(k) < 12) R(x, y + 1, 1, 1, '#e8e8e0');
    }
    R(cx - 16, cy - 3, 1, 1, '#ffd27a'); R(cx + 14, cy + 8, 1, 1, '#ffd27a');
    // o terminal: bloco branco com a faixa rosa e as janelas
    R(cx - 10, cy - 7, 15, 6, '#e8e4dc'); R(cx - 10, cy - 7, 15, 1, '#ffffff'); R(cx - 10, cy - 2, 15, 1, '#9a948a');
    R(cx - 10, cy - 6, 15, 1, C.rosa);
    for (let i = 0; i < 6; i++) R(cx - 9 + i * 2 + (i > 2 ? 1 : 0), cy - 4, 1, 1, '#5aa0e8');
    R(cx + 5, cy - 5, 2, 4, '#b8b2a6');
    // a torre com a cabine e o radar
    R(cx + 8, cy - 12, 2, 10, '#d6d0c4'); R(cx + 10, cy - 12, 1, 10, '#a8a296');
    R(cx + 6, cy - 15, 6, 3, '#2a3550'); R(cx + 6, cy - 15, 6, 1, '#7aa8e0'); R(cx + 6, cy - 16, 6, 1, '#e8e4dc');
    R(cx + 8, cy - 18, 2, 1, '#e8e4dc'); R(cx + 7, cy - 19, 4, 1, '#c8c4b8'); R(cx + 9, cy - 20, 1, 1, '#ff4060');
    // um aviãozinho parado no pátio
    R(cx - 14, cy - 1, 5, 1, '#ffffff'); R(cx - 12, cy - 3, 1, 5, '#ffffff'); R(cx - 15, cy - 2, 1, 3, '#ffffff'); R(cx - 10, cy - 1, 1, 1, C.rosa);
    // a plaquinha "VOCÊ ESTÁ AQUI · BH", à esquerda, presa por uma hastezinha
    const s = 'VOCÊ ESTÁ AQUI · ' + AEROPORTO.sigla, w = largura(s, 0) + 8, x0 = cx - 21 - w, y0 = cy - 3;
    R(cx - 21, cy + 2, 4, 1, C.ouro);
    R(x0 - 1, y0 - 1, w + 2, 12, C.metal0); R(x0, y0, w, 10, C.ouro); R(x0, y0, w, 1, '#fff0c0'); R(x0, y0 + 9, w, 1, C.ouroEsc);
    texto(g, s, x0 + 4, y0 + 3, '#3a2400', 0);
  }

  /* ------------------------------------------------------------------ */
  /* A moldura: painel digital de aeroporto (parafusos, luzes, letreiro)  */
  /* ------------------------------------------------------------------ */
  function moldura(g) {
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    // as bordas de metal (faixas, não degradê)
    const borda = (x, y, w, h) => { R(x, y, w, h, C.metal2); };
    borda(0, 0, W, OY - 1); borda(0, 0, OX - 1, H); borda(W - OX + 1, 0, OX - 1, H); borda(0, H - 9, W, 9);
    for (let x = 0; x < W; x++) for (let y = 0; y < OY - 1; y++) { if (y < 2) R(x, y, 1, 1, y ? C.metal3 : C.metal4); else if ((x + y) % 2 === 0 && y > OY - 5) R(x, y, 1, 1, C.metal1); }
    R(0, 0, W, 1, C.metalLuz); R(0, 0, 1, H, C.metal4); R(W - 1, 0, 1, H, C.metal0); R(0, H - 1, W, 1, C.metal0);
    for (let y = H - 9; y < H - 1; y++) if (y === H - 9) R(0, y, W, 1, C.metal3);
    // o vidro da tela: 1 px escuro e 1 px de luz em volta do mapa
    R(OX - 1, OY - 1, W - 2 * OX + 2, 1, C.metal0); R(OX - 1, H - 10, W - 2 * OX + 2, 1, C.metal4);
    R(OX - 1, OY - 1, 1, H - OY - 9, C.metal0); R(W - OX, OY - 1, 1, H - OY - 9, C.metal4);
    // os parafusos
    for (const [x, y] of [[2, 2], [W - 7, 2], [2, H - 7], [W - 7, H - 7], [W / 2 - 2, H - 7], [2, 120], [W - 7, 120]]) {
      R(x + 1, y, 3, 5, C.metal4); R(x, y + 1, 5, 3, C.metal4); R(x + 1, y + 1, 3, 3, '#8f99c4'); R(x + 1, y + 2, 3, 1, C.metal1); R(x + 1, y + 1, 1, 1, '#c8d0f0');
    }
    // o logo da Trivento (o mesmo do jogo, em pixels duros) e o letreiro de plaquinhas que viram
    if (DL.logoTrivento) DL.logoTrivento(g, 18, 11, 7, C.metal0);
    const titulo = 'ESCOLHA SEU DESTINO', tw = titulo.length * 8 + 2, tx = Math.round((W - tw) / 2);
    R(tx - 3, 3, tw + 6, 17, C.metal0); R(tx - 3, 19, tw + 6, 1, C.metal4);
    plaquinhas(g, titulo, tx, 5, C.ouro);
    // o relógio (as plaquinhas são repintadas a cada minuto pelo painel; aqui o fundo)
    R(W - 56, 3, 46, 17, C.metal0); R(W - 56, 19, 46, 1, C.metal4);
    // as luzes do painel (o painel pisca as acesas)
    for (let i = 0; i < 5; i++) { const x = 32 + i * 6; R(x, 9, 3, 3, C.metal0); R(x, 9, 2, 2, ['#7a1040', '#3a5a20', '#7a5a10', '#7a1040', '#3a5a20'][i]); }
    // a plaquinha de baixo
    texto(g, 'TRIVENTO EDUCAÇÃO · PAINEL DE DESTINOS', 12, H - 7, C.metal4, 0);
  }
  // as plaquinhas pretas com letras (o letreiro e o relógio usam)
  function plaquinhas(g, s, x, y, cor) {
    const R = (xx, yy, w, h, c) => { g.fillStyle = c; g.fillRect(xx, yy, w, h); };
    for (const ch of s) {
      R(x, y, 7, 13, '#141a2e'); R(x, y, 7, 1, '#232c4a'); R(x, y + 6, 7, 1, '#05070f');
      if (ch !== ' ') texto(g, ch, x + 1, y + 3, cor, 1);
      x += 8;
    }
  }

  /* ------------------------------------------------------------------ */
  /* As cidades: uma miniatura por região (prédio + paisagem) e uma       */
  /* plaquinha, todas do mesmo tamanho. As que ainda não têm voo ficam     */
  /* em tons apagados, com cadeado e o selo EM BREVE.                      */
  /* ------------------------------------------------------------------ */
  const MINI_W = 22, MINI_H = 20, PLACA_W = 148, PLACA_H = 34, PLACA_X = 322;
  const MISTERIO = { lon: -53.0, lat: -12.5 }; // a unidade sem local definido: um terreno com "?" no meio do Brasil (longe de BH, de onde saem as rotas)
  const APAGADO = ['#121828', '#232b44', '#36405e', '#525e82', '#7c88aa', '#b4bcd6', '#dde2f0'];
  const minis = {};
  const JANELAS = {
    carajas: [[4, 12], [6, 12], [8, 12], [10, 12], [12, 12], [14, 12], [4, 14], [6, 14], [12, 14], [14, 14]],
    xingu: [[7, 8], [12, 8], [10, 4]], mantiqueira: [[8, 11], [13, 11], [10, 10], [11, 10], [5, 6], [16, 6]], misterio: [[16, 1], [20, 3], [8, 3]],
  };
  function miniatura(regiao, livre, fase, luzes) {
    const chave = regiao + (livre ? '+' : '-') + (fase || 0) + (luzes ? 'L' : '');
    if (minis[chave]) return minis[chave];
    const cv = DL.mk(MINI_W, MINI_H), g = cv.getContext('2d');
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const morro = (cx, topo, base, claro, escuro, pe) => {
      for (let y = topo; y <= base; y++) { const m = y - topo; R(cx - m, y, m, 1, claro); R(cx, y, m + 1, 1, escuro); if (pe && y > base - 2) R(cx - m, y, 2 * m + 1, 1, pe); }
    };
    if (regiao === 'carajas') {
      morro(5, 4, 15, '#c8703a', '#8a3e22', '#3a8a44'); morro(15, 2, 15, '#d88848', '#9a4a2a', '#3a8a44');
      R(15, 2, 1, 1, '#f0c890');
      R(0, 16, MINI_W, 4, '#4f9a44'); R(0, 16, MINI_W, 1, '#7ac05a'); R(0, 19, MINI_W, 1, '#2f6a30');
      // a faculdade: bloco branco, faixa verde, janelas e o escudinho na fachada
      R(3, 9, 13, 8, '#f4f1ea'); R(3, 9, 13, 1, '#ffffff'); R(15, 10, 1, 7, '#c8c2b4');
      R(3, 10, 13, 1, '#1f6b3f');
      for (let i = 0; i < 6; i++) { R(4 + i * 2, 12, 1, 1, '#5aa0e8'); R(4 + i * 2, 14, 1, 1, '#5aa0e8'); }
      R(8, 14, 3, 3, '#1f6b3f'); R(9, 15, 1, 2, '#2c8250');
      R(7, 6, 5, 3, '#ffffff'); R(8, 7, 3, 1, '#1f6b3f'); R(9, 6, 1, 1, '#ec8a2c');
      // a bandeirinha (rosa da Trivento) tremulando
      R(18, 3, 1, 14, '#d8d8e0'); R(18, 2, 1, 1, '#ffd27a');
      const onda = [[0, 0, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1]][(fase || 0) & 3];
      for (let i = 0; i < 3; i++) { R(19 + i, 3 + onda[i], 1, 3, C.rosa); R(19 + i, 3 + onda[i], 1, 1, C.rosaClaro); }
      R(0, 13, 3, 3, '#2f8a44'); R(1, 12, 1, 1, '#4fb05a'); R(1, 16, 1, 1, '#5a3a20');
    } else if (regiao === 'xingu') {
      R(0, 15, MINI_W, 5, '#3a7ac8'); R(0, 15, MINI_W, 1, '#6aa8e8');
      R(3, 17, 3, 1, '#a8d8ff'); R(13, 18, 4, 1, '#a8d8ff');
      R(0, 13, MINI_W, 2, '#c8a868'); R(0, 13, MINI_W, 1, '#e0c488');
      R(6, 7, 8, 6, '#f0ece2'); R(6, 6, 8, 1, '#a0583a'); R(13, 7, 1, 6, '#c8c0b0');
      R(9, 2, 3, 5, '#f0ece2'); R(9, 1, 3, 1, '#a0583a'); R(10, 0, 1, 1, '#ffd27a');
      R(9, 10, 2, 3, '#6a4428'); R(7, 8, 1, 1, '#5aa0e8'); R(12, 8, 1, 1, '#5aa0e8');
      R(17, 6, 1, 7, '#8a5a30'); R(15, 5, 5, 1, '#2f8a44'); R(16, 4, 3, 1, '#4fb05a'); R(14, 6, 1, 1, '#2f8a44'); R(20, 6, 1, 1, '#2f8a44');
      R(2, 16, 5, 1, '#8a5a30'); R(3, 15, 2, 1, '#f0ece2');
    } else if (regiao === 'mantiqueira') {
      morro(6, 3, 14, '#5a8a9a', '#3a6070'); morro(17, 5, 14, '#6a9aa8', '#3a6070'); R(6, 3, 1, 1, '#e8f0f4');
      R(0, 15, MINI_W, 5, '#5a9a4a'); R(0, 15, MINI_W, 1, '#7ab85a');
      R(5, 9, 12, 8, '#f4ecd8'); R(5, 8, 12, 1, '#b85a3a');
      R(4, 4, 3, 13, '#f4ecd8'); R(15, 4, 3, 13, '#f4ecd8'); R(4, 3, 3, 1, '#b85a3a'); R(15, 3, 3, 1, '#b85a3a'); R(5, 2, 1, 1, '#ffd27a'); R(16, 2, 1, 1, '#ffd27a');
      R(16, 5, 1, 12, '#d0c4a8'); R(5, 6, 1, 1, '#5a3a28'); R(16, 6, 1, 1, '#5a3a28');
      R(10, 13, 2, 4, '#6a4428'); R(8, 11, 1, 1, '#5aa0e8'); R(13, 11, 1, 1, '#5aa0e8'); R(10, 10, 2, 1, '#5aa0e8');
    } else {
      // o terreno misterioso: chão de grama, a fundação demarcada, um guindaste e a placa com "?"
      R(0, 14, MINI_W, 6, '#5a9a4a'); R(0, 14, MINI_W, 1, '#7ab85a'); R(0, 19, MINI_W, 1, '#3a6a30');
      R(9, 12, 11, 3, '#c8b088'); R(9, 12, 11, 1, '#e0c8a0');
      for (let x = 9; x < 20; x += 2) R(x, 15, 1, 1, '#f4f1ea');
      R(16, 2, 1, 12, '#e8c040'); R(17, 2, 1, 12, '#b08a20'); for (let y = 3; y < 14; y += 2) R(16, y, 2, 1, '#8a6a10');
      R(8, 2, 13, 1, '#e8c040'); R(19, 3, 2, 2, '#6a6a7a'); R(10, 3, 1, 5, '#b4bcd6'); R(9, 8, 3, 2, '#6a6a7a');
      R(4, 10, 1, 5, '#8a5a30'); R(1, 3, 8, 7, '#2a3248'); R(2, 4, 6, 5, '#f4f1ea');
      R(3, 4, 3, 1, '#d4005f'); R(6, 5, 1, 1, '#d4005f'); R(5, 6, 1, 1, '#d4005f'); R(4, 6, 1, 1, '#d4005f'); R(4, 8, 1, 1, '#d4005f');
      R(0, 12, 3, 2, '#2f8a44'); R(1, 11, 1, 1, '#4fb05a');
    }
    if (!livre) {
      // tons apagados (uma rampa curta de azul-acinzentado) e o cadeadinho
      const d = g.getImageData(0, 0, MINI_W, MINI_H), p = d.data;
      const rampa = APAGADO.map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
      for (let i = 0; i < p.length; i += 4) {
        if (!p[i + 3]) continue;
        const l = (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) / 255, c = rampa[Math.min(rampa.length - 1, Math.floor(l * rampa.length))];
        p[i] = c[0]; p[i + 1] = c[1]; p[i + 2] = c[2];
      }
      g.putImageData(d, 0, 0);
      cadeado(g, MINI_W - 7, MINI_H - 9, 1);
    }
    if (luzes) for (const [x, y] of JANELAS[regiao] || []) R(x, y, 1, 1, '#ffd27a');
    return (minis[chave] = cv);
  }
  // o cadeado em pixels (k = tamanho do pixel)
  function cadeado(g, x, y, k) {
    const m = ['.###.', '#...#', '#...#', '#####', '##.##', '##.##', '#####'];
    const cor = (j, i) => (j < 3 ? '#b8c0dc' : (i === 0 || j === 3) ? '#e8c860' : j === 6 ? '#8a6a20' : '#d4a840');
    g.fillStyle = '#05070f';
    m.forEach((r, j) => { for (let i = 0; i < 5; i++) if (r[i] === '#') g.fillRect(x + (i - 1) * k + k, y + j * k, k, k); });
    m.forEach((r, j) => { for (let i = 0; i < 5; i++) if (r[i] === '#') { g.fillStyle = r[i] === '#' && j > 3 && i === 2 ? '#3a2a08' : cor(j, i); g.fillRect(x + i * k, y + j * k, k, k); } });
  }

  // onde fica cada cidade e a sua plaquinha (as plaquinhas numa coluna no mar, sem se encostar)
  function layout(unidades) {
    const L = unidades.map((u) => {
      const p = u.lon != null ? projeta(u.lon, u.lat) : projeta(MISTERIO.lon, MISTERIO.lat);
      return { u, x: Math.round(p[0]), y: Math.round(p[1]) };
    });
    const ord = [...L].sort((a, b) => a.y - b.y);
    let min = OY + 4;
    for (const c of ord) {
      const y = Math.max(min, Math.min(H - 12 - PLACA_H, c.y - PLACA_H / 2 - 6));
      c.placa = { x: PLACA_X, y: Math.round(y), w: PLACA_W, h: PLACA_H };
      min = c.placa.y + PLACA_H + 6;
    }
    // se a última passou do fim, empurra todas para cima
    const ult = ord[ord.length - 1], sobra = ult ? ult.placa.y + PLACA_H - (H - 12) : 0;
    if (sobra > 0) for (const c of ord) c.placa.y -= sobra;
    for (const c of L) c.mini = { x: c.x - (MINI_W >> 1), y: c.y - MINI_H + 1, w: MINI_W, h: MINI_H };
    return L;
  }
  function desenhaCidade(g, c, o) {
    o = o || {};
    const livre = !!c.u.livre, R = (x, y, w, h, cor) => { g.fillStyle = cor; g.fillRect(x, y, w, h); };
    const sobe = o.sobe || 0, mi = c.mini;
    // a linha-guia, pontilhada, da cidade até a plaquinha
    const ax = mi.x + MINI_W + 1, ay = c.y - 7, bx = c.placa.x - 2, by = c.placa.y + (PLACA_H >> 1);
    if (!o.semLinha) linha(ax, ay, bx, by, (x, y, i) => { const k = i % 4; if (k < 2) R(x, y, 1, 1, livre ? (k ? C.ouroEsc : C.ouro) : (k ? '#5a6488' : '#a4acc2')); else if (k === 2) R(x, y + 1, 1, 1, '#05070f'); });
    if (!o.semLinha) R(bx - 1, by - 1, 3, 3, livre ? C.ouro : '#4a5690');
    // a sombra no chão, o pino e a miniatura
    R(c.x - 7, c.y + 1, 15, 1, 'rgba(0,0,0,0.35)'); R(c.x - 5, c.y + 2, 11, 1, 'rgba(0,0,0,0.2)');
    R(c.x - 1, c.y - 1, 3, 3, livre ? C.ouro : '#6a7398'); R(c.x, c.y, 1, 1, livre ? '#fff6d8' : '#a4acc2');
    if (o.contorno) { // contorno piscando (mouse em cima)
      R(mi.x - 1, mi.y - 1 - sobe, MINI_W + 2, 1, o.contorno); R(mi.x - 1, mi.y + MINI_H - sobe, MINI_W + 2, 1, o.contorno);
      R(mi.x - 1, mi.y - 1 - sobe, 1, MINI_H + 2, o.contorno); R(mi.x + MINI_W, mi.y - 1 - sobe, 1, MINI_H + 2, o.contorno);
    }
    g.drawImage(miniatura(c.u.regiao || 'misterio', livre, o.fase, o.luzes), mi.x, mi.y - sobe);
    if (!o.semPlaca) placa(g, c, o);
  }
  // o escudo da Faculdade Serra Dourada, pixel a pixel no tamanho da plaquinha (19 × 23):
  // a serra (dois picos) em cima, a folha com a nervura no meio e as curvas laranja na base
  let LOGO_SD = null;
  function escudoSD() {
    if (LOGO_SD) return LOGO_SD;
    const Wd = 19, Hd = 23, cx = 9, cv = DL.mk(Wd, Hd), g = cv.getContext('2d');
    const half = [9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 8, 8, 7, 6, 5, 3, 1];
    const folha = [0, 1, 2, 3, 4, 4, 4, 3, 2, 1, 0]; // meia-largura da folha nas linhas 7..17
    for (let y = 0; y < Hd; y++) for (let dx = -half[y]; dx <= half[y]; dx++) {
      const a = Math.abs(dx), x = cx + dx;
      const borda = y === 0 || a === half[y] || (y + 1 < Hd && a > half[y + 1]) || y === Hd - 1;
      let c = y <= 6 ? '#2c8250' : '#1f6b3f';
      if (y >= 18 - Math.floor(a / 3)) c = y >= 20 - Math.floor(a / 3) ? '#c96d1c' : '#ec8a2c';
      let w = borda;
      if (y >= 3 && y <= 6 && Math.abs(x - 6) === y - 3) w = true;                       // o pico da esquerda
      if (y >= 2 && y <= 6 && Math.abs(x - 11) === y - 2) w = true;                      // o pico da direita
      const lw = y >= 7 && y <= 17 ? folha[y - 7] : -1;
      if (lw >= 0 && a === lw) w = true;                                                 // o contorno da folha
      if (dx === 0 && y >= 8 && y <= 19) w = true;                                       // a nervura (e o cabo)
      for (const yv of [10, 12, 14]) if ((y === yv && a === 2 && a < lw) || (y === yv + 1 && a === 1)) w = true; // as nervuras de lado
      if (a >= 2 && !borda && y === 18 - Math.floor(a / 3) && y > 15) w = true;          // as curvas da base
      if (a >= 3 && !borda && y === 20 - Math.floor(a / 3)) w = true;
      g.fillStyle = w ? '#ffffff' : c; g.fillRect(x, y, 1, 1);
    }
    return (LOGO_SD = cv);
  }
  function placa(g, c, o) {
    const u = c.u, p = c.placa, livre = !!u.livre, R = (x, y, w, h, cor) => { g.fillStyle = cor; g.fillRect(x, y, w, h); };
    const x = p.x, y = p.y;
    R(x - 1, y - 1, PLACA_W + 2, PLACA_H + 2, '#03040c');
    R(x, y, PLACA_W, PLACA_H, livre ? C.ouro : '#3a4470');
    R(x + 1, y + 1, PLACA_W - 2, PLACA_H - 2, livre ? C.rosaEsc : '#1a2040');
    R(x + 2, y + 2, PLACA_W - 4, PLACA_H - 4, livre ? '#1c0f3a' : '#0f1430');
    for (let i = x + 2; i < x + PLACA_W - 2; i++) if ((i + y) % 2 === 0) R(i, y + 2, 1, 1, livre ? '#3a1448' : '#161c3c');
    R(x + 2, y + 3, PLACA_W - 4, 1, livre ? '#2a1446' : '#141a38');
    // a caixinha do ícone: o escudo da Serra Dourada (liberada) ou o cadeado
    R(x + 4, y + 4, 26, 26, livre ? '#0a0620' : '#0a0e24'); R(x + 4, y + 29, 26, 1, livre ? C.rosaEsc : '#2a3258');
    if (livre && u.logo) g.drawImage(escudoSD(), x + 8, y + 5); else if (livre) R(x + 12, y + 12, 10, 10, C.rosa);
    else cadeado(g, x + 10, y + 9, 3 > 2 ? 2 : 1);
    const tx = x + 35;
    if (livre) {
      textoC(g, u.cidade, tx, y + 6, C.branco, '#05030f', 1);
      texto(g, (u.nome || '').toUpperCase(), tx, y + 17, C.ouro, 0);
      texto(g, (u.estado || u.uf || '').toUpperCase(), tx, y + 25, C.rosaClaro, 0);
      const sel = 'VOO LIBERADO', sw = largura(sel, 0) + 4, sx = x + PLACA_W - 5 - sw;
      R(sx, y + 23, sw, 9, '#0d5a30'); R(sx, y + 23, sw, 1, C.verde); texto(g, sel, sx + 2, y + 25, '#c8ffe0', 0);
    } else {
      texto(g, u.cidade, tx, y + 6, '#8a93b8', 1);
      texto(g, (u.estado || u.uf || '').toUpperCase(), tx, y + 17, '#5a6488', 0);
      // o selo EM BREVE
      const sel = 'EM BREVE', sw = largura(sel, 0) + 6, sx = x + PLACA_W - 5 - sw;
      R(sx - 1, y + 22, sw + 2, 11, '#03040c'); R(sx, y + 23, sw, 9, '#a8004f'); R(sx + 1, y + 24, sw - 2, 7, '#4a0a2a');
      texto(g, sel, sx + 3, y + 25, C.rosaClaro, 0);
    }
  }
  // o mapa com as cidades, parado (para conferir)
  function quadro(unidades, o) {
    const c = DL.mk(W, H), g = c.getContext('2d');
    g.drawImage(fundo(), 0, 0);
    const L = layout(unidades);
    for (const cid of [...L].sort((a, b) => a.y - b.y)) desenhaCidade(g, cid, o);
    return c;
  }

  // o mapa (sem a moldura): pintado uma vez só
  let MAPA = null, MOLD = null;
  function mapa() {
    if (MAPA) return MAPA;
    const c = DL.mk(W, H), g = c.getContext('2d');
    pintaMapa(g);
    const [ax, ay] = projeta(AEROPORTO.lon, AEROPORTO.lat);
    aeroporto(g, Math.round(ax), Math.round(ay));
    return (MAPA = c);
  }
  // a moldura do painel, com o buraco da tela transparente
  function molduraCv() {
    if (MOLD) return MOLD;
    const c = DL.mk(W, H);
    moldura(c.getContext('2d'));
    return (MOLD = c);
  }
  function fundo() {
    if (FUNDO) return FUNDO;
    const c = DL.mk(W, H), g = c.getContext('2d');
    g.drawImage(mapa(), 0, 0); g.drawImage(molduraCv(), 0, 0);
    return (FUNDO = c);
  }

  DL.MapaBrasil = { W, H, S, OX, OY, projeta, fundo, mapa, molduraCv, placa, RIOS, BR, MAR, AEROPORTO, escudoSD, MINI_W, MINI_H, linha, layout, desenhaCidade, miniatura, quadro, cadeado, plaquinhas, terra: () => TERRA, fonte: { texto, textoC, largura }, C };
})();
