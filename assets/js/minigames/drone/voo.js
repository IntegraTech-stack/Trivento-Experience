/* Trivento Experience — DRONE DE PRECISÃO · o VOO (DL.Drone.Voo): o drone (posição, inércia, altura, inclinação, bateria,
   vento, batidas) e os CONTROLES, iguais nas 2 etapas.
     teclado   setas/WASD movem · E ou Shift sobe · Q desce · Espaço = a ação da etapa (etapa 2: inspecionar / liberar)
     toque     joystick na metade esquerda (onde o dedo desce vira o centro) e 3 botões grandes à direita (subir, descer, ação),
               com vários dedos ao mesmo tempo (os eventos de toque são lidos direto do canvas, antes da moldura)
     mouse     arrastar no campo = joystick; clicar nos botões redondos

     const dr = Voo.novo(M, cor)                 o drone pousado na base
     Voo.update(dr, dt, M, t, dir)               anda um quadro; devolve a batida (ou null)
     Voo.desenha(g, dr, t)                       a sombra e o drone (em coordenadas do mundo)
     const ctl = Voo.Controles({ acao, rotuloAcao })  ctl.dir() · ctl.tecla/teclaSolta/toque · ctl.liga()/desliga() · ctl.desenha(g, cena)
                                                 ctl.subir()/descer() mudam dr.altAlvo (ctl.dr = o drone) */
(function () {
  'use strict';
  const DL = window.DL, Dr = DL.Drone, CFG = Dr.CFG, A = Dr.Arte, Bio = DL.Bio, MG = DL.MG;
  const R = Bio.R, COR = Bio.COR;
  const Voo = (Dr.Voo = {});
  const ALT = CFG.ALTURA, V = CFG.VOO;

  Voo.novo = (M, cor) => ({ x: M.base.x, y: M.base.y, vx: 0, vy: 0, alt: 0, altAlvo: 0, bateria: 1, cor: cor || 'rosa', lx: 0, ly: 0, bate: 0, gira: 0, batidas: 0, carga: null, nivel: 0 });

  Voo.update = function (dr, dt, M, t, dir) {
    // a altura vai até a pedida, devagar (a sombra muda junto)
    const d = dr.altAlvo - dr.alt; dr.alt += Math.sign(d) * Math.min(Math.abs(d), ALT.TROCA * dt);
    dr.gira = Math.max(0, Math.min(1, dr.gira + (dr.altAlvo > 0 || dr.alt > 0.05 ? 2.5 : -1.2) * dt));
    const no = Math.max(1, Math.min(3, Math.round(dr.alt))), voando = dr.alt > 0.35;
    // a velocidade vai até a pedida com inércia (sem pousar no ar)
    const vmax = ALT.VEL[no] * (dr.bate > 0 ? 0.4 : 1), tvx = voando ? dir[0] * vmax : 0, tvy = voando ? dir[1] * vmax : 0;
    const k = 1 - Math.exp(-V.FREIO * dt);
    dr.vx += (tvx - dr.vx) * k; dr.vy += (tvy - dr.vy) * k;
    // o vento empurra mais quanto mais alto
    let wx = 0, wy = 0;
    if (voando) { const w = Dr.Mundo.vento(M, t); wx = w[0] * ALT.DERIVA[no]; wy = w[1] * ALT.DERIVA[no]; }
    dr.x += (dr.vx + wx) * dt; dr.y += (dr.vy + wy) * dt;
    dr.x = Math.max(10, Math.min(M.W - 10, dr.x)); dr.y = Math.max(10, Math.min(M.H - 10, dr.y));
    // a inclinação (9 poses): para onde está acelerando
    const q = V.INCLINA, ix = dr.vx / vmax, iy = dr.vy / vmax;
    dr.lx = ix > 0.35 * q ? 1 : ix < -0.35 * q ? -1 : 0; dr.ly = iy > 0.35 * q ? 1 : iy < -0.35 * q ? -1 : 0;
    // a bateria: gasta voando
    if (dr.alt > 0.05 && !dr.semGasto) dr.bateria = Math.max(0, dr.bateria - dt / M.ms.bateria * ALT.GASTO[no]);
    // as batidas
    dr.bate = Math.max(0, dr.bate - dt);
    if (dr.bate > 0 || !voando) return null;
    const h = Dr.Mundo.bate(M, dr.x, dr.y, dr.alt);
    if (!h) return null;
    let nx = dr.x - h.x, ny = dr.y - h.y; const n = Math.hypot(nx, ny) || 1; nx /= n; ny /= n;
    if (h.tipo === 'ave') { nx = -nx; ny = -ny; }
    dr.vx = nx * 80; dr.vy = ny * 80; dr.bate = V.BATE; dr.batidas++;
    dr.bateria = Math.max(0, dr.bateria - V.PERDE_BATIDA);
    return h;
  };

  Voo.desenha = function (g, dr, t) {
    const tr = dr.bate > 0 ? Math.round(Math.sin(t * 60) * 2 * (dr.bate / V.BATE)) : 0, sobe = dr.alt * 3;
    A.sombra(g, Math.round(dr.x), Math.round(dr.y), { alt: dr.alt });
    A.drone(g, Math.round(dr.x + tr), Math.round(dr.y - sobe), { cor: dr.cor, alt: Math.max(0.6, dr.alt), t, lx: dr.lx, ly: dr.ly, carga: dr.carga, nivel: dr.nivel, gira: dr.gira });
  };

  /* ================================================================ os CONTROLES */
  const TECLAS = { ArrowUp: 'c', w: 'c', W: 'c', ArrowDown: 'b', s: 'b', S: 'b', ArrowLeft: 'e', a: 'e', A: 'e', ArrowRight: 'd', d: 'd', D: 'd' };
  const JR = 24;
  Voo.Controles = function (o) {
    const ctl = { keys: {}, joy: null, dr: null, toques: new Map(), mostraAcao: false, rotuloAcao: o.rotuloAcao || 'dr_gota', desligado: false, aperto: {} };
    const toqueTela = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    ctl.toqueTela = toqueTela;
    ctl.subir = () => { const dr = ctl.dr; if (!dr || ctl.desligado || dr.altAlvo >= 3 || dr.altAlvo === 0) return; dr.altAlvo++; if (o.mudou) o.mudou(dr.altAlvo); };
    ctl.descer = () => { const dr = ctl.dr; if (!dr || ctl.desligado || dr.altAlvo <= 0) return; if (dr.altAlvo === 1 && !(o.podePousar && o.podePousar())) { if (o.naoPousa) o.naoPousa(); return; } dr.altAlvo--; if (o.mudou) o.mudou(dr.altAlvo); };
    ctl.dir = () => {
      if (ctl.desligado) return [0, 0];
      let vx = (ctl.keys.d ? 1 : 0) - (ctl.keys.e ? 1 : 0), vy = (ctl.keys.b ? 1 : 0) - (ctl.keys.c ? 1 : 0);
      if (vx || vy) { const n = Math.hypot(vx, vy); return [vx / n, vy / n]; }
      const j = ctl.joy;
      if (j) { const dx = j.x - j.ox, dy = j.y - j.oy, n = Math.hypot(dx, dy); if (n < 3) return [0, 0]; const q = Math.min(1, n / JR); return [dx / n * q, dy / n * q]; }
      return [0, 0];
    };
    // os botões redondos (em px da tela): subir e descer em coluna na direita; a ação maior, à esquerda deles
    ctl.botoes = () => {
      const W = Bio.W, H = Bio.H, r = toqueTela ? 17 : 13, x = W - r - 8, b = [{ id: 'subir', x, y: H - r * 3 - 16, r, ic: 'dr_subir' }, { id: 'descer', x, y: H - r - 8, r, ic: 'dr_descer' }];
      if (ctl.mostraAcao) b.push({ id: 'acao', x: x - r * 2 - 14, y: H - r * 2 - 12, r: r + 3, ic: ctl.rotuloAcao });
      return b;
    };
    const naBola = (x, y) => ctl.botoes().find((b) => Math.hypot(x - b.x, y - b.y) <= b.r + 3);
    const aperta = (b) => { ctl.aperto[b.id] = 0.15; if (b.id === 'subir') ctl.subir(); else if (b.id === 'descer') ctl.descer(); else { ctl.segura = true; if (o.acao) o.acao(); } };
    const larga = () => { if (ctl.segura) { ctl.segura = false; if (o.acaoSolta) o.acaoSolta(); } };

    ctl.tecla = (ev) => {
      if (ctl.desligado) return false;
      const k = TECLAS[ev.key];
      if (k) { ctl.keys[k] = true; return true; }
      if (ev.repeat) return ['e', 'E', 'q', 'Q', ' ', 'Shift'].includes(ev.key);
      if (ev.key === 'e' || ev.key === 'E' || ev.key === 'Shift') { ctl.aperto.subir = 0.15; ctl.subir(); return true; }
      if (ev.key === 'q' || ev.key === 'Q') { ctl.aperto.descer = 0.15; ctl.descer(); return true; }
      if (ev.key === ' ' && ctl.mostraAcao) { ctl.aperto.acao = 0.15; ctl.segura = true; if (o.acao) o.acao(); return true; }
      return false;
    };
    ctl.teclaSolta = (ev) => { const k = TECLAS[ev.key]; if (k) ctl.keys[k] = false; if (ev.key === ' ') larga(); };
    // o mouse (vem pela moldura): clicar num botão redondo ou arrastar o joystick. x, y em px da tela
    ctl.toque = (tipo, x, y, naCena) => {
      if (ctl.toqueAgora) return false;        // (o dedo já foi tratado pela camada de toque)
      if (tipo === 'down') {
        const b = naBola(x, y); if (b) { aperta(b); ctl.bolaMouse = b.id; return true; }
        if (naCena && (!o.livre || o.livre(x, y))) { ctl.joy = { ox: x, oy: y, x, y, id: 'mouse' }; return true; }
        return false;
      }
      if ((tipo === 'up' || tipo === 'cancel') && ctl.bolaMouse) { if (ctl.bolaMouse === 'acao') larga(); ctl.bolaMouse = null; return true; }
      if (tipo === 'move' && ctl.joy && ctl.joy.id === 'mouse') { arrasta(ctl.joy, x, y); return true; }
      if ((tipo === 'up' || tipo === 'cancel') && ctl.joy && ctl.joy.id === 'mouse') { const j = ctl.joy; ctl.joy = null; if (o.solta) o.solta(j); return true; }
      return false;
    };
    function arrasta(j, x, y) { const dx = x - j.ox, dy = y - j.oy, n = Math.hypot(dx, dy); if (n > JR * 1.5) { j.ox = x - dx / n * JR * 1.5; j.oy = y - dy / n * JR * 1.5; } j.x = x; j.y = y; j.moveu = j.moveu || n > 6; }

    // a camada de toque (vários dedos): lê os eventos antes da moldura e só fica com os que são dela
    function ponto(ev) { const cv = document.getElementById('bioCanvas'), r = cv.getBoundingClientRect(); return [(ev.clientX - r.left) / r.width * cv.width, (ev.clientY - r.top) / r.height * cv.height]; }
    function desce(ev) {
      if (ev.pointerType !== 'touch' || ev.target.id !== 'bioCanvas' || ctl.desligado || (o.ativo && !o.ativo())) return;
      const [x, y] = ponto(ev); ctl.toqueAgora = true;
      const b = naBola(x, y);
      if (b) { aperta(b); ctl.toques.set(ev.pointerId, 'bola:' + b.id); ev.stopImmediatePropagation(); ev.preventDefault(); return; }
      if (x < Bio.W * 0.55 && y > 52 && (!o.livre || o.livre(x, y)) && !ctl.joy) { ctl.joy = { ox: x, oy: y, x, y, id: ev.pointerId }; ctl.toques.set(ev.pointerId, 'joy'); ev.stopImmediatePropagation(); ev.preventDefault(); return; }
      ctl.toqueAgora = false;    // (o resto vai para a moldura: botões, tocar na mancha)
    }
    function move(ev) { if (ctl.joy && ctl.joy.id === ev.pointerId) { const [x, y] = ponto(ev); arrasta(ctl.joy, x, y); ev.stopImmediatePropagation(); } }
    function sobe(ev) {
      const qual = ctl.toques.get(ev.pointerId); if (!qual) return;
      ctl.toques.delete(ev.pointerId); if (!ctl.toques.size) ctl.toqueAgora = false;
      if (qual === 'joy' && ctl.joy && ctl.joy.id === ev.pointerId) { const j = ctl.joy; ctl.joy = null; if (o.solta) o.solta(j); }
      if (qual === 'bola:acao') larga();
      ev.stopImmediatePropagation();
    }
    ctl.liga = () => { window.addEventListener('pointerdown', desce, true); window.addEventListener('pointermove', move, true); window.addEventListener('pointerup', sobe, true); window.addEventListener('pointercancel', sobe, true); };
    ctl.desliga = () => { window.removeEventListener('pointerdown', desce, true); window.removeEventListener('pointermove', move, true); window.removeEventListener('pointerup', sobe, true); window.removeEventListener('pointercancel', sobe, true); ctl.keys = {}; ctl.joy = null; ctl.toques.clear(); ctl.toqueAgora = false; ctl.segura = false; };
    ctl.solta = () => { ctl.keys = {}; ctl.joy = null; larga(); };

    ctl.update = (dt) => { for (const k in ctl.aperto) ctl.aperto[k] = Math.max(0, ctl.aperto[k] - dt); };
    // desenha os botões e o joystick (px da tela)
    ctl.desenha = (g, t) => {
      for (const b of ctl.botoes()) {
        const ap = ctl.aperto[b.id] > 0, dy = ap ? 1 : 0, pode = b.id === 'subir' ? ctl.dr && ctl.dr.altAlvo > 0 && ctl.dr.altAlvo < 3 : b.id === 'descer' ? ctl.dr && ctl.dr.altAlvo > 0 : true;
        g.globalAlpha = pode ? (toqueTela ? 0.92 : 0.8) : 0.4;
        MG.disco(g, b.x, b.y + 1, b.r + 1, COR.contorno); MG.disco(g, b.x, b.y + dy, b.r, ap ? '#fff3c4' : b.id === 'acao' ? '#ffd166' : COR.creme);
        MG.disco(g, b.x, b.y + dy + Math.round(b.r * 0.5), Math.round(b.r * 0.55), 'rgba(0,0,0,0.06)');
        const e = b.r >= 16 ? 2 : 1; MG.icone(g, b.ic, Math.round(b.x - 6 * e), Math.round(b.y + dy - 6 * e), e);
        if (!toqueTela) { const tx = { subir: 'E', descer: 'Q', acao: 'Espaço' }[b.id]; MG.escreve(g, tx, b.x - b.r - 3, b.y - 3, '#f6ecd2', { alinha: 'd', contorno: COR.contorno }); }
        g.globalAlpha = 1;
      }
      const j = ctl.joy;
      if (j) joystick(g, j.ox, j.oy, j.x, j.y, 1);
      else if (toqueTela && ctl.dicaJoy !== false) joystick(g, 40, Bio.H - 42, 40, Bio.H - 42, 0.4);
    };
    function joystick(g, ox, oy, x, y, a) {
      g.globalAlpha = a;
      for (let i = 0; i < 72; i++) { const an = (i / 72) * Math.PI * 2; R(g, Math.round(ox + Math.cos(an) * JR), Math.round(oy + Math.sin(an) * JR), 1, 1, 'rgba(255,255,255,0.75)'); }
      const dx = x - ox, dy = y - oy, n = Math.hypot(dx, dy), q = n > JR ? JR / n : 1, kx = Math.round(ox + dx * q), ky = Math.round(oy + dy * q);
      R(g, kx - 7, ky - 6, 14, 12, COR.contorno); R(g, kx - 6, ky - 7, 12, 14, COR.contorno); R(g, kx - 6, ky - 6, 12, 12, COR.creme); R(g, kx - 5, ky - 5, 7, 2, COR.branco);
      g.globalAlpha = 1;
    }
    return ctl;
  };
})();
