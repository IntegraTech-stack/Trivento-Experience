/* Bots de vôlei: decisões determinísticas; somente mem pertence ao controlador. */
(function () {
  'use strict';
  const root = typeof window !== 'undefined' ? window : globalThis;
  const DL = root.DL = root.DL || {};
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const vazio = () => ({ mx: 0, my: 0, correr: false, acao: false, passe: false, bloqueio: false });
  function entrada(e, id, mem, dt) {
    const i = vazio(), j = e && e.jogadores && e.jogadores[id];
    if (!j || !e.quadra || !e.bola || !['saque', 'jogando'].includes(e.fase)) return i;
    mem = mem || {};
    dt = Number.isFinite(dt) ? clamp(dt, 0, 0.1) : 1 / 60;
    mem.cooldown = Math.max(0, (mem.cooldown || 0) - dt);
    const hash = Array.from(String(id)).reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 0);
    const q = e.quadra, b = e.bola, sinal = j.time === 'A' ? -1 : 1;
    const time = (e.times[j.time] || []).filter((k) => e.jogadores[k]);
    const indice = Math.max(0, time.indexOf(id));
    const toques = e.toques.time === j.time ? e.toques.n : 0;
    const pode = (k) => time.length === 1 || e.toques.time !== j.time || e.toques.ultimo !== k;
    const lado = (y) => sinal * (y - q.rede) > 0;
    const mover = (x, y) => {
      const dx = x - j.x, dy = y - j.y, d = Math.hypot(dx, dy);
      if (d > 1.2) { i.mx = dx / Math.max(2, d); i.my = dy / Math.max(2, d); }
      i.correr = d > 15 && j.estamina > 0.25;
    };
    if (e.fase === 'saque' && e.sacador === id) {
      // 70% dos saques miram o verde; os demais variam sem sorteio global.
      const rodada = (e.placar.A + e.placar.B + hash) % 10;
      const alvo = rodada < 7 ? 0.78 + (hash % 5) * 0.02 : 0.60 + (hash % 3) * 0.025;
      i.acao = j.medidor === null || j.medidor < alvo;
      return i;
    }
    let x = q.w * (time.length === 1 ? 0.5 : (indice + 1) / (time.length + 1));
    let y = q.rede + sinal * q.rede * 0.55;
    const queda = e.queda || b;
    const candidatos = time.filter(pode).sort((a, c) => {
      const ja = e.jogadores[a], jc = e.jogadores[c];
      return Math.hypot(ja.x - queda.x, ja.y - queda.y) - Math.hypot(jc.x - queda.x, jc.y - queda.y) || a.localeCompare(c);
    });
    const recebe = candidatos[0] === id && lado(queda.y) && e.fase === 'jogando';
    if (recebe) {
      x = clamp(queda.x, -12, q.w + 12);
      y = clamp(queda.y, sinal < 0 ? -12 : q.rede + 4, sinal < 0 ? q.rede - 4 : q.h + 12);
      // Levantamentos chegam altos junto à rede: interceptar antes da queda.
      if (toques >= 2) { x = clamp(b.x + b.vx * 0.18, 4, q.w - 4); y = q.rede + sinal * 9; }
    }
    const adversario = Object.values(e.jogadores).find((o) => o.time !== j.time && o.anim === 'spike_jump' && o.z > 0 && Math.abs(o.y - q.rede) < 20);
    if (adversario && !recebe) { x = adversario.x; y = q.rede + sinal * 6; }
    // Janelas de leitura atrasada por equipe: os bots deixam escapar algumas
    // bolas em vez de sustentar defesas perfeitas indefinidamente.
    const rali = e.placar.A + e.placar.B;
    if (mem.rali !== rali || e.fase !== 'jogando') {
      mem.rali = rali; mem.inicioRali = e.t || 0;
    }
    const idade = (e.t || 0) - (mem.inicioRali || 0);
    const ciclo = (idade + rali * 1.37 + (j.time === 'A' ? 0 : 3.1)) % 6.8;
    const atraso = e.fase === 'jogando' && idade > 5 && ciclo < 1.3;
    if (atraso && recebe) {
      x += (hash % 2 ? 1 : -1) * 19;
      y += sinal * 9;
    }
    mover(x, y);
    const d = Math.hypot(b.x - j.x, b.y - j.y);
    if (j.anim === 'spike_jump' && j.z > 0) {
      i.mx = (hash % 2 ? 1 : -1) * 0.7;
      const verde = (hash + e.placar.A + e.placar.B) % 10 < 7;
      if (j.medidor >= (verde ? 0.76 : 0.58) && !e.prev[id]?.acao && d <= 13 && b.z >= j.z + 8 && b.z <= j.z + 46) i.acao = true;
      return i;
    }
    if (j.z > 0 || j.cd > 0 || mem.cooldown > 0 || atraso) return i;
    if (adversario && Math.abs(j.y - q.rede) <= 14 && Math.abs(adversario.x - j.x) < 13 && !e.prev[id]?.bloqueio) {
      i.bloqueio = true; mem.cooldown = 0.25;
    } else if (recebe && pode(id)) {
      if (toques >= 2 && Math.abs(j.y - q.rede) <= 20 && d < 19 && b.z > 30 && b.vz < 30 && !e.prev[id]?.acao) {
        i.acao = true; mem.cooldown = 0.12;
      } else if (d <= 12 && b.z <= 31 && !e.prev[id]?.passe) {
        i.passe = true; i.correr = false; mem.cooldown = 0.16;
      } else if (d > 12 && d < 26 && b.z < 15 && j.estamina > 0.4 && !e.prev[id]?.passe) {
        i.passe = true; i.correr = true; mem.cooldown = 0.3;
      }
    }
    return i;
  }
  const api = Object.freeze({ entrada });
  DL.QuadraVoleiIA = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
