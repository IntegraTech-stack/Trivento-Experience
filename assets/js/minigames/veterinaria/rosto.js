/* Trivento Experience — VETERINÁRIA · o ROSTO vivo do paciente (DL.Vet.Rosto) e o SONO (DL.Vet.Sono).

   Vet.Sono: a respiração e os sonhos: a cada instante dá a pose da cabeça, o embaçado da máscara, a bolha do nariz e os
   quadros do corpo (respirar, patinha, rabo). O sistema de reação mexe nessa mesma pose.
   Vet.Rosto: pinta a cabeça com a máscara num retângulo. Cada quadro diferente é desenhado uma vez e guardado (o sono
   repete sempre os mesmos), então a janela e a mesa custam quase nada. */
(function () {
  'use strict';
  const DL = window.DL, Vet = DL.Vet, CFG = Vet.CFG, Cao = Vet.Cao, Tinta = Vet.Tinta;
  const entre = (a) => a[0] + Math.random() * (a[1] - a[0]);

  Vet.Sono = class {
    constructor() { this.t = 0; this.volta = 0; this.orelha = entre(CFG.SONO.orelha); this.pata = entre(CFG.SONO.pata); this.rabo = entre(CFG.SONO.rabo); this.bolhaOff = 0; }
    // devolve os sons deste instante ('ronco', 'poc')
    update(dt) {
      const antes = this.t % CFG.SONO.ciclo;
      this.t += dt;
      const f = this.t % CFG.SONO.ciclo, ev = [];
      this.orelha -= dt; this.pata -= dt; this.rabo -= dt; this.bolhaOff = Math.max(0, this.bolhaOff - dt);
      if (this.orelha < -0.5) this.orelha = entre(CFG.SONO.orelha);
      if (this.pata < -0.9) this.pata = entre(CFG.SONO.pata);
      if (this.rabo < -1.4) this.rabo = entre(CFG.SONO.rabo);
      if (f < antes) { this.volta++; ev.push('ronco'); }
      // de vez em quando a bolha estoura no auge
      const meio = CFG.SONO.ciclo * 0.78;
      if (antes < meio && f >= meio && this.volta % CFG.SONO.estouraBolha === CFG.SONO.estouraBolha - 1) { this.bolhaOff = CFG.SONO.ciclo * 0.22 + 0.4; ev.push('poc'); }
      return ev;
    }
    // ar: 0 = vazio, 1 = peito cheio (puxa o ar em 40% do tempo, solta no resto)
    get ar() { const f = (this.t % CFG.SONO.ciclo) / CFG.SONO.ciclo; return f < 0.4 ? (1 - Math.cos((f / 0.4) * Math.PI)) / 2 : (1 + Math.cos(((f - 0.4) / 0.6) * Math.PI)) / 2; }
    get soltando() { return (this.t % CFG.SONO.ciclo) / CFG.SONO.ciclo >= 0.4; }
    pose() {
      const p = Cao.POSE(), ar = this.ar, s = this.soltando;
      p.mascara.v = 1; p.mascara.nevoa = 0.12 + 0.7 * (s ? 1 - ar : (1 - ar) * (1 - ar));
      p.bolha = this.bolhaOff > 0 ? 0 : 0.15 + 0.85 * (s ? 1 - ar : (1 - ar) * (1 - ar));
      p.bochecha = ar > 0.6 ? 1 : 0; p.dy = ar > 0.5 ? -1 : 0;
      if (this.orelha < 0 && Math.floor(this.t * 14) % 2) p.orD = 0.3;
      return p;
    }
    corpo() {
      const ar = this.ar;
      return {
        resp: !this.soltando ? Math.round(ar * 3) : ar > 0.75 ? 3 : ar > 0.4 ? 4 : ar > 0.12 ? 5 : 0,
        pata: this.pata < 0 ? [1, 2, 0][Math.floor(-this.pata * 9) % 3] : 0,
        rabo: this.rabo < 0 ? [2, 3, 2, 1][Math.floor(-this.rabo * 7) % 4] : 1,
      };
    }
  };

  // a pose arredondada: poses quase iguais usam o mesmo quadro guardado
  const q = (v, n) => Math.round((v || 0) * n) / n;
  function arredonda(p) {
    const m = p.mascara, o = (a) => ({ ab: q(a.ab, 8), pup: q(a.pup, 8), ox: q(a.ox, 4), oy: q(a.oy, 4), esc: q(a.esc, 10), raiva: q(a.raiva, 4) });
    return {
      olhoE: o(p.olhoE), olhoD: o(p.olhoD), sobE: q(p.sobE, 4), sobD: q(p.sobD, 4), orE: q(p.orE, 10), orD: q(p.orD, 10), boca: p.boca, lingua: q(p.lingua, 4), bolha: q(p.bolha, 8), gota: q(p.gota, 10), bochecha: Math.round(p.bochecha || 0),
      dx: Math.round(p.dx || 0), dy: Math.round(p.dy || 0), giro: q(p.giro, 24), sx: q(p.sx == null ? 1 : p.sx, 20), sy: q(p.sy == null ? 1 : p.sy, 20),
      pata: p.pata && p.pata.v ? { x: Math.round(p.pata.x), y: Math.round(p.pata.y) } : 0,
      cone: p.cone ? 1 : 0, lambe: p.lambe ? { k: q(p.lambe.k, 7), s: p.lambe.s } : 0,
      mascara: { v: m.v ? 1 : 0, dx: Math.round(m.dx || 0), dy: Math.round(m.dy || 0), giro: q(m.giro, 16), nevoa: q(m.nevoa, 8) },
    };
  }
  // quem pinta a cabeça: { arredonda(pose), pinta(T, raca, pose, rosto) }. Sem dizer nada, é o cachorrinho
  const CAO = {
    arredonda,
    pinta(T, raca, p, r) { if (p.cone) Cao.cone(T); Cao.cabeca(T, raca, p); if (p.lambe) Cao.lambe(T, p.lambe); if (p.mascara.v) Cao.mascaraVidro(T, p.mascara, { tubo: r.tubo }); Cao.bolha(T, p.bolha); if (p.pata) Cao.patinha(T, raca, p.pata.x, p.pata.y); },
  };
  // o: { raca, w, h, x, y (centro da cabeça), esc, giro, tubo: [x, y], max: quadros guardados, pintor }
  Vet.Rosto = class {
    constructor(o) { Object.assign(this, { max: 60, giro: 0, pintor: CAO }, o); this.T = new Tinta(o.w, o.h); this.c = new Map(); this.ult = null; this.prox = 0; }
    // o canvas da pose
    quadro(pose) {
      const p = this.pintor.arredonda(pose), ch = JSON.stringify(p);
      let c = this.c.get(ch);
      if (c) { this.c.delete(ch); this.c.set(ch, c); return c; }
      const T = this.T.limpa(), dentro = (f) => T.em(this.x + p.dx, this.y + p.dy, this.giro + p.giro, this.esc * p.sx, this.esc * p.sy, f);
      dentro(() => this.pintor.pinta(T, this.raca, p, this));
      if (this.c.size >= this.max) { const k = this.c.keys().next().value; c = this.c.get(k); this.c.delete(k); } else c = DL.Bio.mk(this.w, this.h);
      const g = c.getContext('2d'); g.clearRect(0, 0, this.w, this.h); g.drawImage(T.canvas(), 0, 0);
      this.c.set(ch, c);
      return c;
    }
    // no ritmo da animação (12 por segundo): fora dele, repete o último quadro. ja: redesenha agora (nos sustos)
    desenha(g, x, y, pose, t, ja) {
      if (!this.ult || ja || t >= this.prox || t < this.prox - 1) { this.ult = this.quadro(pose); this.prox = t + 1 / CFG.ANIM_FPS; }
      g.drawImage(this.ult, x, y);
    }
  };
})();
