/* Atores remotos: buffer de 100 ms no relógio local, sem extrapolação nem colisão. */
(function () {
  'use strict';
  const DL = window.DL, Online = DL.Online, R = Online.Realtime;
  let scene = null;
  let nomesRoot = null;
  const remotos = new Map();
  function garantirNomesRoot() {
    if (typeof document === 'undefined' || !document.body) return null;
    if (nomesRoot && nomesRoot.isConnected) return nomesRoot;
    nomesRoot = document.createElement('div');
    nomesRoot.className = 'remoto-nomes';
    nomesRoot.setAttribute('aria-hidden', 'true');
    nomesRoot.style.cssText = 'position:fixed;inset:0;z-index:5;pointer-events:none;overflow:hidden;';
    document.body.appendChild(nomesRoot);
    return nomesRoot;
  }
  function remove(id) {
    const r = remotos.get(id);
    if (!r) return;
    if (r.tag && r.tag.parentNode) r.tag.parentNode.removeChild(r.tag);
    if (scene) {
      scene.remoteActors = scene.remoteActors.filter((a) => a !== r.actor);
      scene.drawables = scene.drawables.filter((a) => a !== r.actor);
    }
    remotos.delete(id);
  }
  R.on('saiu', (p) => remove(p.id));
  // a skin do catálogo (ou o visual personalizado dela, já sanitizado pelo realtimeManager) e,
  // se estiver vestindo, a camisa da atlética (com o número fixo daquela conta)
  function lookDe(member) {
    if (!DL.Avatar) return DL.LOOKS.player;
    const A = DL.Atleticas, atl = member.camisa && A ? A.valida(member.atletica) : null;
    return DL.Avatar.look(member.skin, atl, atl && A ? A.numero(member.id) : undefined, member.av || undefined);
  }
  // muda só quando skin/camisa/visual mudam: o sprite não é refeito a cada pacote de posição
  const chaveLook = (m) => JSON.stringify([m.skin, !!m.camisa, m.atletica || null, m.av || null]);
  function atualizar(r, member) {
    // Do payload da rede só chega ao sprite o id do catálogo ou o av validado em realtimeManager.presence().
    const chave = chaveLook(member);
    if (r.chave === chave) { r.apelido = member.apelido; return; }
    r.chave = chave;
    const look = lookDe(member);
    if (r.actor.look !== look) {
      r.actor.look = look; r.actor.sheet = DL.makeSheet(look); r.actor._poseCache = null;
    }
    r.apelido = member.apelido;
  }
  R.on('atualizou', (member) => {
    const r = remotos.get(member.id);
    if (r) atualizar(r, member);
  });
  R.on('pos', (p) => {
    if (!scene || p.x < 0 || p.y < 0 || p.x > scene.mapW || p.y > scene.mapH) return;
    const member = R.jogadores().find((m) => m.id === p.id && !m.minha);
    if (!member) return;
    let r = remotos.get(p.id);
    if (!r) {
      const actor = new DL.Actor(lookDe(member), p.x, p.y, p.dir);
      actor.navIgnore = true;
      actor.skate = null;
      actor.treino = null;
      r = { actor, packets: [], apelido: member.apelido, lastT: -1, chave: chaveLook(member) };
      remotos.set(p.id, r);
      scene.remoteActors.push(actor); scene.drawables.push(actor);
    }
    atualizar(r, member);
    if (p.t <= r.lastT) return;
    r.lastT = p.t; r.apelido = member.apelido;
    r.packets.push(Object.assign({ received: performance.now() }, p));
    if (r.packets.length > 30) r.packets.shift();
  });
  Online.Remotos = {
    perfilEm(sc, x, y) {
      if (sc !== scene || sc.peopleAlpha === 0) return null;
      let actor = null;
      if (sc.iso && typeof sc.pickAt === 'function') {
        actor = sc.pickAt(x, y);
      } else if (sc.worldToScreen) {
        const C = DL.CHAR || { FW: 22, FH: 31, AX: 11, AY: 29 };
        const escala = sc.S / (sc.dpr || 1);
        for (const r of Array.from(remotos.values()).sort((a, b) => a.actor.y - b.actor.y)) {
          const a = r.actor;
          if (a.hidden) continue;
          const p = sc.worldToScreen(a.x, a.y, a.z || 0);
          if (x >= p.x - C.AX * escala && x <= p.x + (C.FW - C.AX) * escala &&
              y >= p.y - C.AY * escala && y <= p.y + (C.FH - C.AY) * escala) actor = a;
        }
      }
      for (const [id, r] of remotos) if (r.actor === actor && !actor.hidden) {
        const p = R.jogadores().find((m) => m.id === id && !m.minha);
        return p ? { id: p.id, apelido: p.apelido, skin: p.skin, curso: p.curso, periodo: p.periodo, atletica: p.atletica || null } : null;
      }
      return null;
    },
    conectar(sc) {
      for (const id of Array.from(remotos.keys())) remove(id);
      scene = sc; scene.remoteActors = [];
    },
    update(sc, dt) {
      if (sc !== scene) return;
      const target = performance.now() - 100;
      for (const r of remotos.values()) {
        const q = r.packets, a = r.actor;
        while (q.length > 1 && q[1].received <= target) q.shift();
        const first = q[0], next = q[1] || first;
        const f = next.received > first.received ? Math.max(0, Math.min(1, (target - first.received) / (next.received - first.received))) : 1;
        const x = first.x + (next.x - first.x) * f, y = first.y + (next.y - first.y) * f;
        a.dist += Math.hypot(x - a.x, y - a.y);
        a.x = x; a.y = y; a.dir = first.dir;
        a.z = Number.isFinite(first.z) ? first.z : 0;
        a.pose = first.pose || null;
        a.moving = first.moving && performance.now() - next.received < 500;
        // O acessório acompanha o mesmo buffer da posição; não salta adiantado ao receber um pacote.
        const sk = scene.world && scene.world.id === 'praca' ? (f < 1 ? first.sk : next.sk) : null;
        a.skate = sk ? Object.assign({}, sk) : null;
        // (academia) treinando num aparelho: praca-academia.js desenha o aparelho em uso e a barra/rolo no corpo
        const ac = scene.world && scene.world.id === 'praca' ? first.ac || null : null;
        const infoAc = ac && DL.PracaAcademia && DL.PracaAcademia.remoto ? DL.PracaAcademia.remoto(ac) : null;
        a.treino = infoAc ? ac : null;
        a.noShadow = !!(infoAc && infoAc.assento);
        // a direção no aparelho vem do catálogo local, alinhada ao desenho dele (não confia na do pacote)
        const dirAc = infoAc && DL.PracaAcademia.direcao ? DL.PracaAcademia.direcao(ac) : null;
        if (dirAc) a.dir = dirAc;
        if (a.skate && first.sk && next.sk && first.sk.m === next.sk.m) {
          a.skate.z = first.sk.z + (next.sk.z - first.sk.z) * f;
        }
        a.tick(dt);
      }
      // (emotes) remoto andando para a dança na hora, para não deslizar dançando pelo mapa
      const E = DL.Emotes;
      if (E && typeof E.observarMovimento === 'function') {
        for (const [id, r] of remotos) {
          try { E.observarMovimento(id, r.actor.moving); } catch (e) { /* lógica dos emotes ausente */ }
        }
      }
    },
    // [[userId, actor], ...] dos remotos desta cena (emotes-render.js desenha as animações neles)
    lista(sc) {
      if (sc && sc !== scene) return [];
      return Array.from(remotos, ([id, r]) => [id, r.actor]);
    },
    draw(g, sc) {
      if (sc !== scene || !sc.worldToScreen) return;
      const root = garantirNomesRoot();
      if (root && sc.canvas && typeof sc.canvas.getBoundingClientRect === 'function') {
        const esconder = sc.peopleAlpha === 0 || (document.body && (document.body.classList.contains('menu-on') || document.body.classList.contains('in-cutscene')));
        root.hidden = !!esconder;
        if (!esconder) {
          const box = sc.canvas.getBoundingClientRect();
          for (const r of remotos.values()) {
            const oculto = r.actor.hidden || r.actor.alpha === 0;
            if (!r.tag) {
              const el = document.createElement('span');
              el.className = 'remoto-nome';
              el.style.cssText = 'position:fixed;left:0;top:0;padding:2px 7px;border-radius:6px;background:rgba(13,15,22,0.78);border:1px solid rgba(255,255,255,0.2);color:#fff;font:700 12px/1.25 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;text-shadow:0 1px 2px #000;white-space:nowrap;will-change:transform;';
              root.appendChild(el);
              r.tag = el;
            }
            r.tag.hidden = !!oculto;
            if (oculto) continue;
            if (r.tagText !== r.apelido) {
              r.tag.textContent = r.apelido;
              r.tagText = r.apelido;
            }
            const p = sc.worldToScreen(r.actor.x, r.actor.y, 38 + (r.actor.z || 0));
            const sx = Math.round(box.left + p.x);
            const sy = Math.round(box.top + p.y);
            r.tag.style.transform = 'translate3d(' + sx + 'px,' + sy + 'px,0) translate(-50%,-100%)';
          }
        }
        return;
      }
      g.save();
      g.setTransform(sc.dpr, 0, 0, sc.dpr, 0, 0);
      g.font = 'bold 12px sans-serif'; g.textAlign = 'center';
      g.lineWidth = 3; g.strokeStyle = '#17202b'; g.fillStyle = '#ffffff';
      for (const r of remotos.values()) {
        if (r.actor.hidden || r.actor.alpha === 0) continue;
        const p = sc.worldToScreen(r.actor.x, r.actor.y, 38 + (r.actor.z || 0));
        const px = Math.round(p.x), py = Math.round(p.y);
        g.strokeText(r.apelido, px, py); g.fillText(r.apelido, px, py);
      }
      g.restore();
    },
  };
})();
