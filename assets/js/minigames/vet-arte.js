/* Trivento Experience — MEDICINA VETERINÁRIA · os desenhos das FIGURINHAS do álbum (MG.figuras: vet_*). */
(function () {
  'use strict';
  const MG = window.DL.MG;
  const PELAGEM = {
    cao: { e: '#5a3a22', m: '#8b5a33', c: '#a87447', a: '#c98a4b', b: '#ecd2a0', bs: '#d9b47c' },     // marrom com peito e focinho bege
    gato: { e: '#5d6573', m: '#8a919c', c: '#b5bcc6', a: '#d79a52', b: '#f1ece2', bs: '#d8d2c6' },    // cinza rajado com bege claro
  };

  /* ================================================================ as FIGURINHAS da Veterinária */
  const f16 = MG.fig16;
  Object.assign(MG.figuras, {
    vet_estetoscopio: f16((r, ln) => { ln(4, 1, 4, 7, '#4d5160'); ln(11, 1, 11, 7, '#4d5160'); ln(4, 7, 7, 11, '#4d5160'); ln(11, 7, 8, 11, '#4d5160'); ln(8, 11, 8, 13, '#4d5160'); r(6, 13, 5, 3, '#aab1bb'); r(7, 14, 3, 1, '#e9ecef'); r(3, 0, 2, 2, '#1b1422'); r(10, 0, 2, 2, '#1b1422'); }),
    vet_paciente_feliz: f16((r, ln, t) => {
      const P = PELAGEM.cao;
      r(3, 4, 10, 9, P.m); r(4, 4, 8, 3, P.c); r(2, 5, 2, 6, P.e); r(12, 5, 2, 6, P.e); r(5, 9, 6, 4, P.b); r(7, 9, 2, 2, '#1b1422'); r(6, 12, 4, 1, '#d8433b');
      r(5, 7, 1, 1, '#1b1422'); r(10, 7, 1, 1, '#1b1422'); r(5, 6, 1, 1, '#ffffff');
      r(4, 13, 8, 2, '#4ea2e3'); r(5, 13, 1, 1, '#ffd23a'); r(8, 14, 1, 1, '#fe6fae'); r(10, 13, 1, 1, '#ffd23a');
      if (Math.floor(t * 2) % 2) r(13, 1, 2, 2, '#fe6fae');
    }),
    vet_gatinho: f16((r) => { const P = PELAGEM.gato; r(3, 5, 10, 8, P.m); r(3, 2, 3, 3, P.m); r(10, 2, 3, 3, P.m); r(4, 3, 1, 2, '#e8a3a0'); r(11, 3, 1, 2, '#e8a3a0'); r(5, 9, 6, 4, P.b); r(5, 7, 2, 1, '#3fae5a'); r(9, 7, 2, 1, '#3fae5a'); r(7, 10, 2, 1, '#e86a8a'); r(1, 10, 3, 1, P.e); r(12, 10, 3, 1, P.e); r(4, 5, 8, 1, P.e); r(6, 13, 4, 2, '#4ea2e3'); }),
    vet_bisturi: f16((r, ln) => { r(1, 11, 8, 3, '#4d5160'); r(2, 11, 6, 1, '#8a8f99'); ln(8, 11, 12, 5, '#c9ccd3'); ln(9, 11, 13, 5, '#e9ecef'); r(13, 3, 2, 2, '#ffffff'); }),
    vet_ferradura: f16((r) => { for (let y = 3; y < 14; y++) { r(3, y, 2, 1, '#8a919c'); r(11, y, 2, 1, '#8a919c'); } r(4, 2, 8, 2, '#aab1bb'); r(5, 1, 6, 1, '#c9ccd3'); for (const y of [5, 8, 11]) { r(3, y, 1, 1, '#1b1422'); r(12, y, 1, 1, '#1b1422'); } r(2, 13, 3, 1, '#6b717b'); r(11, 13, 3, 1, '#6b717b'); }),
    vet_lima: f16((r) => { r(2, 6, 12, 4, '#aab1bb'); for (let i = 0; i < 6; i++) r(3 + i * 2, 7, 1, 2, '#6b717b'); r(2, 6, 12, 1, '#e9ecef'); r(10, 10, 5, 3, '#8a5a3a'); r(1, 3, 3, 2, '#f6f2e6'); r(5, 2, 3, 3, '#f6f2e6'); }),
    vet_cavalo: f16((r) => { r(9, 1, 5, 6, '#8a5a3a'); r(3, 4, 9, 5, '#8a5a3a'); r(1, 7, 5, 4, '#efd9b4'); r(10, 0, 2, 2, '#5c3a24'); r(12, 2, 3, 9, '#2e1d14'); r(7, 5, 1, 1, '#1b1422'); r(2, 10, 4, 1, '#1b1422'); r(3, 9, 2, 1, '#ffffff'); r(9, 8, 4, 7, '#8a5a3a'); }),
    vet_ouro: f16((r, ln, t) => {
      r(4, 6, 8, 8, '#f6c443'); r(5, 7, 6, 6, '#ffe27a'); r(6, 8, 4, 4, '#f6c443'); r(7, 9, 2, 1, '#c99a12'); r(7, 10, 2, 1, '#c99a12');
      r(5, 1, 2, 5, '#d8433b'); r(9, 1, 2, 5, '#3d7fd6'); r(4, 13, 8, 1, '#d6812a');
      r(7, 8, 2, 4, '#ffffff'); r(6, 9, 4, 2, '#ffffff');
      if (Math.floor(t * 3) % 2) { r(1, 2, 1, 1, '#ffffff'); r(14, 4, 1, 1, '#ffffff'); }
    }),
  });
})();
