/* Trivento Room — ícones desenhados em pixel art (grade de caracteres → SVG com pixels quadrados).
   Cada letra é uma cor da paleta; '.' é transparente. Nada de emoji nem fonte de ícones.

     DL.RoomIcones.svg(nome, { cor, escala })  → string SVG
     DL.RoomIcones.el(nome, opts)              → <span class="room-ico"> com o SVG dentro */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});

  // c = cor principal (currentColor), d = sombra, l = brilho, w = branco, r = vermelho, k = contorno escuro
  const PALETA = { c: 'currentColor', d: '#0b1a1f', l: '#e4fff4', w: '#f4fbf8', r: '#f2495c', k: '#061015', g: '#56f2b1', y: '#ffc94a' };

  const ICONES = {
    mic: [
      '....cccc....',
      '...cllcc....',
      '...clccc....',
      '...ccccc....',
      '...ccccc....',
      '.c.ccccc.c..',
      '.c..ccc..c..',
      '..c.....c...',
      '...ccccc....',
      '.....c......',
      '...ccccc....',
      '............',
    ],
    micOff: [
      'r...cccc....',
      '.r.cllcc....',
      '..rclccc....',
      '...rcccc....',
      '...crccc....',
      '.c.ccrcc.c..',
      '.c..ccr..c..',
      '..c....r.c..',
      '...ccccc....',
      '.....c...r..',
      '...ccccc..r.',
      '...........r',
    ],
    cam: [
      '............',
      '............',
      'cccccccc....',
      'cllccccc..cc',
      'clcccccc.ccc',
      'cccccccccccc',
      'cccccccccccc',
      'cccccccc.ccc',
      'cccccccc..cc',
      '............',
      '............',
      '............',
    ],
    camOff: [
      'r...........',
      '.r..........',
      'ccrccccc....',
      'cllrcccc..cc',
      'clccrccc.ccc',
      'ccccc.rccccc',
      'cccccc.rcccc',
      'cccccccc.ccc',
      'cccccccc.rcc',
      '..........r.',
      '...........r',
      '............',
    ],
    desligar: [
      '............',
      '............',
      '............',
      '...cccccc...',
      '.cccccccccc.',
      'cccc....cccc',
      'ccc......ccc',
      'ccc......ccc',
      '.cc......cc.',
      '............',
      '............',
      '............',
    ],
    atender: [
      '............',
      '.cc.........',
      'cccc........',
      'cccc........',
      'ccc.........',
      '.cc.........',
      '.ccc........',
      '..ccc...cc..',
      '...cccccccc.',
      '....ccccccc.',
      '......cccc..',
      '............',
    ],
    video: [
      '............',
      '............',
      '............',
      'ccccccc.....',
      'clcccccc..c.',
      'ccccccccccc.',
      'ccccccccccc.',
      'cccccccc..c.',
      'ccccccc.....',
      '............',
      '............',
      '............',
    ],
    play: [
      '............',
      '..cc........',
      '..cccc......',
      '..cccccc....',
      '..cccccccc..',
      '..ccccccccc.',
      '..ccccccccc.',
      '..cccccccc..',
      '..cccccc....',
      '..cccc......',
      '..cc........',
      '............',
    ],
    pausa: [
      '............',
      '..ccc..ccc..',
      '..ccc..ccc..',
      '..ccc..ccc..',
      '..ccc..ccc..',
      '..ccc..ccc..',
      '..ccc..ccc..',
      '..ccc..ccc..',
      '..ccc..ccc..',
      '..ccc..ccc..',
      '..ccc..ccc..',
      '............',
    ],
    volta10: [
      '............',
      '....cc......',
      '...cc.......',
      '..cccccc....',
      '...cc...c...',
      '....cc...c..',
      '.........c..',
      '.c.ccc..c...',
      'cc.c.c.c....',
      '.c.c.c......',
      '.c.ccc......',
      '............',
    ],
    avanca10: [
      '............',
      '......cc....',
      '.......cc...',
      '....cccccc..',
      '...c...cc...',
      '..c...cc....',
      '..c.........',
      '...c..c.ccc.',
      '....c.cc.c.c',
      '......c.c.c.',
      '......c.ccc.',
      '............',
    ],
    youtube: [
      '............',
      '............',
      '.rrrrrrrrrr.',
      'rrrrrrrrrrrr',
      'rrrrrwwrrrrr',
      'rrrrrwwwwrrr',
      'rrrrrwwwwrrr',
      'rrrrrwwrrrrr',
      'rrrrrrrrrrrr',
      '.rrrrrrrrrr.',
      '............',
      '............',
    ],
    copiar: [
      '............',
      '.ccccccc....',
      '.c.....c....',
      '.c..cccccccc',
      '.c..c......c',
      '.c..c......c',
      '.c..c......c',
      '.cccc......c',
      '....c......c',
      '....c......c',
      '....cccccccc',
      '............',
    ],
    sala: [
      '............',
      '..cccccccc..',
      '..c......c..',
      '..c......c..',
      '..c......c..',
      '..c....c.c..',
      '..c......c..',
      '..c......c..',
      '..c......c..',
      '..c......c..',
      'cccccccccccc',
      '............',
    ],
    codigo: [
      '............',
      '............',
      'cccccccccccc',
      'c..........c',
      'c.cc.cc.cc.c',
      'c.cc.cc.cc.c',
      'c..........c',
      'cccccccccccc',
      '............',
      '...cccccc...',
      '............',
      '............',
    ],
    mais: [
      '............',
      '............',
      '.....cc.....',
      '.....cc.....',
      '.....cc.....',
      '..cccccccc..',
      '..cccccccc..',
      '.....cc.....',
      '.....cc.....',
      '.....cc.....',
      '............',
      '............',
    ],
    remover: [
      '............',
      '............',
      '..cc....cc..',
      '...cc..cc...',
      '....cccc....',
      '.....cc.....',
      '....cccc....',
      '...cc..cc...',
      '..cc....cc..',
      '............',
      '............',
      '............',
    ],
    perdida: [
      '............',
      '.cc......r..',
      'cccc....r...',
      'cccc...r.r..',
      'ccc.....r...',
      '.cc......r..',
      '.ccc........',
      '..ccc...cc..',
      '...cccccccc.',
      '....ccccccc.',
      '......cccc..',
      '............',
    ],
    aviso: [
      '.....cc.....',
      '....cccc....',
      '....cccc....',
      '...cckkcc...',
      '...cckkcc...',
      '..ccckkccc..',
      '..ccckkccc..',
      '.cccccccccc.',
      '.ccccckcccc.',
      'cccccccccccc',
      'cccccccccccc',
      '............',
    ],
    som: [
      '............',
      '.....c......',
      '....cc...c..',
      '...ccc....c.',
      'cccccc..c.c.',
      'cccccc...c.c',
      'cccccc...c.c',
      'cccccc..c.c.',
      '...ccc....c.',
      '....cc...c..',
      '.....c......',
      '............',
    ],
  };

  // Ícone do app no menu do celular (16×16, cores próprias, sem degradê).
  const APP = {
    paleta: { a: '#123a3f', b: '#1c5a5c', g: '#56f2b1', G: '#2fb98a', w: '#eafff6', k: '#061015', r: '#f2495c', y: '#ffc94a', p: '#8f7be0' },
    grade: [
      'aaaaaaaaaaaaaaaa',
      'abbbbbbbbbbbbbba',
      'abkkkkkkkkkkkkba',
      'abkpppppppppkkba',
      'abkpwwpppwwpkgba',
      'abkpwwpppwwpggba',
      'abkpppppppppggba',
      'abkpppwwwpppkgba',
      'abkppwpppwppkkba',
      'abkpppppppppkkba',
      'abkkkkkkkkkkkkba',
      'abbbbbbbbbbbbbba',
      'abbrbbGbbbbbbbba',
      'abrrrbGGbbyybbba',
      'abbbbbbbbbbbbbba',
      'aaaaaaaaaaaaaaaa',
    ],
  };

  function desenhar(grade, paleta, cor) {
    const h = grade.length, w = grade[0].length;
    let rects = '';
    for (let y = 0; y < h; y++) {
      const linha = grade[y];
      let x = 0;
      while (x < w) {
        const ch = linha[x];
        if (ch === '.') { x++; continue; }
        let fim = x + 1;
        while (fim < w && linha[fim] === ch) fim++; // junta pixels iguais na mesma linha
        const fill = ch === 'c' && cor ? cor : (paleta[ch] || 'currentColor');
        rects += '<rect x="' + x + '" y="' + y + '" width="' + (fim - x) + '" height="1" fill="' + fill + '"/>';
        x = fim;
      }
    }
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h +
      '" aria-hidden="true" focusable="false" shape-rendering="crispEdges">' + rects + '</svg>';
  }

  const cache = new Map();
  function svg(nome, opts) {
    const cor = opts && opts.cor || '';
    const k = nome + '|' + cor;
    if (cache.has(k)) return cache.get(k);
    const s = nome === 'app' ? desenhar(APP.grade, APP.paleta, '') : ICONES[nome] ? desenhar(ICONES[nome], PALETA, cor) : '';
    cache.set(k, s);
    return s;
  }
  function el(nome, opts) {
    const span = document.createElement('span');
    span.className = 'room-ico room-ico--' + nome;
    span.setAttribute('aria-hidden', 'true');
    span.innerHTML = svg(nome, opts);
    return span;
  }
  DL.RoomIcones = { svg, el, nomes: () => Object.keys(ICONES) };
})();
