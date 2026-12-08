/* Streetball over the existing room WebSocket. The elected Presence member runs
   the simulation; this is cooperative host authority, not an anti-cheat server. */
(function () {
  'use strict';
  const DL = window.DL, O = DL.Online || (DL.Online = {});
  // Each sport supplies its rules and transport event; lifecycle stays shared.
  function criarProtocoloQuadra({ logica, evento, publicar, eventos, validarEvento }) {
    const idOK = (v) => typeof v === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(v);
    const seqOK = (v) => Number.isSafeInteger(v) && v >= 0;
    const roomOK = (v) => typeof v === 'string' && /^[^:\u0000-\u001f\u007f]{1,128}:praca$/.test(v);
    const object = (v) => v && typeof v === 'object' && !Array.isArray(v);
    const EVENTS = new Set(eventos || ['inicio', 'arremesso', 'cesta', 'errou', 'toco', 'roubo', 'ankle',
      'rebote', 'passe', 'interceptado', 'limpar', 'fim', 'ferro']);
    function clone(v, limit) {
      try { const s = JSON.stringify(v); return s && s.length <= limit ? JSON.parse(s) : null; } catch (_) { return null; }
    }
    function command(v) {
      const L = DL[logica];
      if (!object(v) || !L) return null;
      if (v.tipo === 'sair') return { tipo: 'sair' };
      if (v.tipo === 'spot' && ['A1', 'A2', 'A3', 'B1', 'B2', 'B3'].includes(v.spot) &&
          ['entrar', 'sair'].includes(v.acao)) return { tipo: 'spot', spot: v.spot, acao: v.acao };
      if (v.tipo === 'entrada' && seqOK(v.seq)) {
        const e = L.validarEntrada(v.e);
        if (e) return { tipo: 'entrada', seq: v.seq, e };
      }
      return null;
    }
    function event(v) {
      if (validarEvento) return validarEvento(v);
      if (!object(v) || !EVENTS.has(v.tipo)) return null;
      const out = { tipo: v.tipo };
      for (const k of ['id', 'de', 'para', 'vitima']) if (v[k] !== undefined) {
        if (!idOK(v[k])) return null;
        out[k] = v[k];
      }
      for (const k of ['time', 'vencedor']) if (v[k] !== undefined) {
        if (!['A', 'B'].includes(v[k])) return null;
        out[k] = v[k];
      }
      for (const k of ['green', 'enterrada']) if (v[k] !== undefined) {
        if (typeof v[k] !== 'boolean') return null;
        out[k] = v[k];
      }
      if (v.pontos !== undefined) { if (![1, 2].includes(v.pontos)) return null; out.pontos = v.pontos; }
      if (v.dist !== undefined) { if (!Number.isFinite(v.dist) || v.dist < 0 || v.dist > 1000) return null; out.dist = v.dist; }
      return out;
    }
    function state(v) {
      const L = DL[logica];
      if (!object(v) || v.v !== 1 || !L) return null;
      if (v.tipo === 'encerrar' && ['fim', 'abandono', 'autoridade', 'conexao'].includes(v.motivo)) {
        return { tipo: 'encerrar', v: 1, motivo: v.motivo };
      }
      if (v.tipo === 'fila') {
        const fila = L.validarFila(v.fila);
        return fila ? { tipo: 'fila', v: 1, fila } : null;
      }
      if (v.tipo !== 'partida' || !seqOK(v.seq) || !Array.isArray(v.eventos) || v.eventos.length > 16) return null;
      const snap = L.validarInstantaneo(v.snap), eventos = v.eventos.map(event);
      return snap && eventos.every(Boolean) ? { tipo: 'partida', v: 1, seq: v.seq, snap, eventos } : null;
    }
    function validarPacote(value) {
      const p = clone(value, 24576);
      if (!object(p) || p.v !== 1 || !idOK(p.id) || !seqOK(p.seq) || !roomOK(p.sala)) return null;
      let dados = null;
      if (p.tipo === 'comando') dados = command(p.dados);
      else if (p.tipo === 'estado') dados = state(p.dados);
      else if (p.tipo === 'pedido') dados = {};
      else return null;
      return dados ? { v: 1, id: p.id, seq: p.seq, sala: p.sala, tipo: p.tipo, dados } : null;
    }
    function criar(callbacks = {}) {
      const R = O.Realtime, offs = [], received = new Map(), cached = new Map();
      const lastState = new Map();
      let closed = false, seq = 0, lastReply = -Infinity, lastRequest = -Infinity;
      let previousRoom = R && R.sala(), previousHost = R && R.autoridade();
      const members = () => R ? R.jogadores() : [];
      const myId = () => { const p = members().find((m) => m.minha); return p ? p.id : null; };
      const active = () => !closed && R && roomOK(R.sala()) && !!myId() &&
        (typeof R.conectado !== 'function' || R.conectado());
      const host = () => !!active() && R.souAutoridade();
      function emit(name, value) {
        if (!closed && typeof callbacks[name] === 'function') {
          try { callbacks[name](value); } catch (e) { console.warn('[' + evento + '] callback:', e); }
        }
      }
      function packet(tipo, dados) {
        seq = Math.max(seq + 1, Date.now());
        return { v: 1, id: myId(), seq, sala: R.sala(), tipo, dados };
      }
      function transmit(tipo, dados) {
        if (!active() || typeof R[publicar] !== 'function') return false;
        return R[publicar](packet(tipo, dados));
      }
      function receive(value) {
        if (!active()) return;
        const p = validarPacote(value);
        if (!p || p.sala !== R.sala() || !members().some((m) => m.id === p.id)) return;
        if (p.tipo === 'estado' && p.id !== R.autoridade()) return;
        const key = p.id + ':' + p.tipo;
        if (p.seq <= (received.get(key) ?? -1)) return;
        received.set(key, p.seq);
        if (p.tipo === 'comando' && host()) emit('comando', { id: p.id, seq: p.seq, comando: p.dados });
        if (p.tipo === 'estado' && !host()) emit('estado', { id: p.id, seq: p.seq, estado: p.dados });
        if (p.tipo === 'pedido' && host() && Date.now() - lastReply >= 500) {
          // No runtime hook is required for late spectators; the next tick also refreshes these.
          for (const data of cached.values()) transmit('estado', data);
          lastReply = Date.now();
        }
      }
      function update() {
        const room = R.sala(), authority = R.autoridade();
        const changed = room !== previousRoom || authority !== previousHost;
        if (changed) {
          cached.clear(); received.clear(); lastState.clear(); lastReply = lastRequest = -Infinity;
          previousRoom = room; previousHost = authority;
        }
        // Bound sequence memory by the actual Presence membership.
        const ids = new Set(members().map((m) => m.id));
        for (const k of received.keys()) if (!ids.has(k.split(':')[0])) received.delete(k);
        if (changed) emit('autoridade', authority);
        emit('membros', members()); emit('conexao', !!active());
      }
      const api = {
        enviar(value) {
          if (!active()) return false;
          const dados = command(clone(value, 4096));
          if (!dados) return false;
          if (host()) {
            const p = packet('comando', dados);
            emit('comando', { id: p.id, seq: p.seq, comando: dados }); return true;
          }
          return transmit('comando', dados);
        },
        publicar(value) {
          if (!host()) return false;
          const data = state(clone(value, 24576));
          if (!data) return false;
          if (data.tipo === 'encerrar') cached.delete('partida');
          if (data.tipo === 'partida') cached.delete('encerrar');
          cached.set(data.tipo, data.tipo === 'partida' ? { ...data, eventos: [] } : data);
          const critical = data.tipo === 'partida' && data.eventos.length > 0;
          if (!critical && Date.now() - (lastState.get(data.tipo) ?? -Infinity) < 50) return false;
          if (!transmit('estado', data)) return false;
          lastState.set(data.tipo, Date.now()); return true;
        },
        pedirEstado() {
          if (!active() || host() || Date.now() - lastRequest < 1000) return false;
          lastRequest = Date.now(); return transmit('pedido', {});
        },
        souAutoridade: host, meuId: myId, jogadores: members, sala: () => R ? R.sala() : null,
        fechar() { if (closed) return; closed = true; for (const off of offs) off(); received.clear(); cached.clear(); },
      };
      if (R) {
        offs.push(R.on(evento, receive));
        for (const name of ['sala', 'autoridade', 'entrou', 'saiu', 'atualizou', 'conexao']) offs.push(R.on(name, update));
      }
      return api;
    }
    return { criar, validarPacote };
  }
  O.criarProtocoloQuadra = criarProtocoloQuadra;
  O.Streetball = criarProtocoloQuadra({ logica: 'StreetballLogica', evento: 'streetball', publicar: 'publicarStreetball' });
})();
