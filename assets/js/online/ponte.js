/* Trivento Room — ligação direta entre dois jogadores (DL.Ponte), sem servidor de vídeo.

   Vídeo, voz e os comandos do YouTube vão direto de um aparelho para o outro (WebRTC).
   Para os dois se acharem, os dados da conexão passam por um canal do Supabase que só existe
   enquanto a sala existe: "venti:sala:<CÓDIGO>". Quem criou a sala é o DONO; só entra 1 convidado.
   Os servidores STUN do Google só dizem a cada aparelho qual é o seu endereço na internet:
   nenhum vídeo passa por eles. Em algumas redes fechadas a conexão direta não acontece.

     const sala = await DL.Ponte.abrir({ codigo, souDono, convidado, esperaDono, eu: { apelido, skin } })
       erros (e.motivo): 'offline' | 'sem-webrtc' | 'sem-sala' | 'particular' | 'cheia' | 'outro-dono' | 'rede'
     sala.on(ev, fn)   'entrou' (outro) | 'saiu' {quem, motivo: 'tchau'|'sumiu'|'caiu'} | 'caiu' ('eu')
                       'estado' ('reconectando'|'conectado') | 'midia' | 'local' | 'dados' (msg)
                       'falando' {eu, outro} | 'audio' | 'cheia' (particular?) | 'falhou'
     sala.outro        { id, apelido, skin, cam, mic } quando conectado (senão null)
     sala.local        { mic: track|null, cam: track|null }
     sala.ligar('mic'|'cam', bool)   pede a permissão só aqui
     sala.videoOutro() / sala.videoLocal()   MediaStream ou null
     sala.enviar(msg)  mensagem para o outro (o YouTube usa)
     sala.tocarAudio() quando o navegador bloqueou o som
     sala.sair()       desliga câmera e microfone de verdade e avisa o outro */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
  const idOK = (v) => typeof v === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(v);
  const sidOK = (v) => typeof v === 'string' && /^[a-f0-9]{12}$/.test(v);
  const limpaNome = (s) => String(s || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 18) || 'Jogador';
  const skinOK = (id) => DL.Avatar && DL.Avatar.lista().some((s) => s.id === id) ? id : 'player';
  const VOLTA_MS = 3000;     // conexão oscilou: quanto esperar antes de refazer
  const DESISTE_MS = 25000;  // conexão não voltou: a chamada caiu
  function hex(n) {
    const b = new Uint8Array(n); crypto.getRandomValues(b);
    return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  }
  function erro(motivo, texto) { return Object.assign(new Error(texto), { motivo }); }

  // espera os endereços do aparelho (sem mandar um por um: menos mensagens no canal)
  function esperarIce(pc) {
    if (pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise((ok) => {
      const t = setTimeout(fim, 2500);
      function fim() { clearTimeout(t); pc.removeEventListener('icegatheringstatechange', ver); ok(); }
      function ver() { if (pc.iceGatheringState === 'complete') fim(); }
      pc.addEventListener('icegatheringstatechange', ver);
    });
  }

  async function abrir(op) {
    if (!window.RTCPeerConnection) throw erro('sem-webrtc', 'Este navegador não faz videochamada. Atualize o navegador.');
    const s = DL.Supa && await DL.Supa.pronto;
    if (!s || !s.client || !s.user || !idOK(s.user.id)) throw erro('offline', 'Sem conexão com o servidor do jogo. Tente de novo.');
    const sala = novaSala(s.client, s.user.id, op);
    try { await sala._entrar(); } catch (e) { sala.sair(); throw e; }
    return sala;
  }

  function novaSala(cliente, eu, op) {
    const ouvintes = new Map();
    const emit = (ev, v) => { for (const fn of ouvintes.get(ev) || []) { try { fn(v); } catch (e) { console.warn('[Ponte]', e); } } };
    const S = {
      codigo: op.codigo, eu, souDono: !!op.souDono, dono: op.souDono ? eu : null,
      outro: null, conectado: false, fechada: false, audioBloqueado: false,
      local: { mic: null, cam: null },
      on(ev, fn) { if (!ouvintes.has(ev)) ouvintes.set(ev, new Set()); ouvintes.get(ev).add(fn); return S; },
    };
    let canal = null, inscrito = false, membros = {};
    let pc = null, dc = null, sid = null, outroId = null, pedido = null, ultimaOferta = null;
    let remotoMidia = { cam: false, mic: false }, videoRemoto = null, jaEntrou = false;
    let oiTimer = 0, voltaTimer = 0, desisteTimer = 0, sumiuTimer = 0, statsTimer = 0, reconectando = false;
    const audioEl = document.createElement('audio');
    audioEl.autoplay = true; audioEl.hidden = true; audioEl.setAttribute('playsinline', '');
    document.body.appendChild(audioEl);
    let streamLocal = null;
    // o aparelho ficou sem internet: trata como conexão oscilando (se não voltar, a chamada cai)
    const semRede = () => { if (jaEntrou && !S.fechada) oscilou('disconnected'); };
    const comRede = () => { if (pc && pc.connectionState === 'connected' && dc && dc.readyState === 'open') voltou(); };
    window.addEventListener('offline', semRede);
    window.addEventListener('online', comRede);

    function quem(id) {
      const m = membros[id];
      return { id, apelido: limpaNome(m && m.apelido), skin: skinOK(m && m.skin) };
    }
    function sinal(p) {
      if (!canal || !inscrito) return;
      try { Promise.resolve(canal.send({ type: 'broadcast', event: 'sinal', payload: Object.assign({ de: eu }, p) })).catch(() => {}); }
      catch (e) { /* sem internet */ }
    }
    function lerPresenca() {
      const novo = {};
      for (const [id, lista] of Object.entries(canal.presenceState())) {
        if (!idOK(id) || !Array.isArray(lista) || !lista.length) continue;
        const p = lista[lista.length - 1];
        if (p && typeof p === 'object') novo[id] = p;
      }
      membros = novo;
    }

    // ---- entrar no canal da sala ----
    S._entrar = () => new Promise((ok, falha) => {
      const c = canal = cliente.channel('venti:sala:' + op.codigo, { config: { presence: { key: eu }, broadcast: { self: false } } });
      let resolvido = false;
      const fim = (e) => { if (resolvido) return; resolvido = true; clearTimeout(t); if (e) falha(e); else ok(); };
      const t = setTimeout(() => fim(op.souDono || inscrito
        ? erro(op.souDono ? 'rede' : 'sem-sala', op.souDono ? 'Não deu para abrir a sala. Confira a internet.' : 'Essa sala não existe ou já foi encerrada.')
        : erro('rede', 'Sem conexão com o servidor do jogo. Confira a internet.')), op.souDono ? 12000 : 8000);
      const entrouEm = Date.now();
      function conferir() { // convidado: só entra se o dono está lá e a sala tem vaga
        const donos = Object.entries(membros).filter(([id, p]) => id !== eu && p.dono === true);
        if (!donos.length) return;
        const [donoId, dp] = donos[0];
        if (op.esperaDono && donoId !== op.esperaDono) return fim(erro('outro-dono', 'Essa chamada não veio de quem parecia. Por segurança, você não entrou.'));
        if (dp.convidado && dp.convidado !== eu) return fim(erro('particular', 'Essa chamada é particular.'));
        const antes = Object.entries(membros).some(([id, p]) => id !== eu && id !== donoId && !p.dono && (Number(p.entrou) || 0) < entrouEm);
        if (antes) return fim(erro('cheia', 'Essa sala já tem 2 pessoas.'));
        S.dono = donoId; outroId = donoId;
        fim();
        pedirConexao();
      }
      c.on('presence', { event: 'sync' }, () => {
        if (canal !== c) return;
        lerPresenca();
        if (!resolvido) { if (!op.souDono) conferir(); } else aoPresenca();
      });
      c.on('broadcast', { event: 'sinal' }, (pk) => { if (canal === c && resolvido && !S.fechada) aoSinal(pk && pk.payload); });
      c.subscribe((status) => {
        if (canal !== c) return;
        if (status === 'SUBSCRIBED') {
          inscrito = true;
          Promise.resolve(c.track({ apelido: limpaNome(op.eu && op.eu.apelido), skin: skinOK(op.eu && op.eu.skin),
            dono: S.souDono, convidado: op.convidado || null, entrou: entrouEm })).catch(() => {});
          if (op.souDono) fim();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          inscrito = false;
          if (!resolvido) fim(erro('rede', 'Sem conexão com o servidor do jogo. Confira a internet.'));
        }
      });
    });

    // convidado: "estou aqui, me manda a conexão" (repete até conectar)
    function pedirConexao() {
      pedido = hex(6);
      clearInterval(oiTimer);
      const manda = () => { if (!S.conectado && !S.fechada) sinal({ t: 'oi', para: S.dono, pedido }); else clearInterval(oiTimer); };
      manda();
      oiTimer = setInterval(manda, 3000);
    }

    function aoSinal(p) {
      if (!p || !idOK(p.de) || p.de === eu || (p.para && p.para !== eu)) return;
      if (p.t === 'tchau') { if (p.de === outroId) saiu('tchau'); return; }
      if (S.souDono) {
        if (p.t === 'oi' && typeof p.pedido === 'string') {
          if (op.convidado && p.de !== op.convidado) { sinal({ t: 'cheia', para: p.de, particular: true }); return; }
          if (outroId && outroId !== p.de) { sinal({ t: 'cheia', para: p.de }); return; }
          if (outroId === p.de && pedido === p.pedido && pc) { // pedido repetido: reenvia a mesma oferta
            if (ultimaOferta && !S.conectado) sinal(ultimaOferta);
            return;
          }
          outroId = p.de; pedido = p.pedido;
          novaConexao();
        } else if (p.t === 'resposta' && p.de === outroId && p.sid === sid && pc && typeof p.sdp === 'string' && pc.signalingState === 'have-local-offer') {
          pc.setRemoteDescription({ type: 'answer', sdp: p.sdp }).catch((e) => console.warn('[Ponte] resposta:', e && e.message));
        }
      } else if (p.de === S.dono) {
        if (p.t === 'oferta' && sidOK(p.sid) && typeof p.sdp === 'string') responder(p.sid, p.sdp);
        else if (p.t === 'cheia') emit('cheia', !!p.particular);
      }
    }

    // ---- conexão direta ----
    function criarPc() {
      fecharPc();
      const p = pc = new RTCPeerConnection({ iceServers: ICE });
      const d = dc = p.createDataChannel('room', { negotiated: true, id: 0, ordered: true });
      d.onopen = () => { if (dc === d) { mandarMidia(); conectou(); } };
      d.onclose = () => { if (dc === d && !S.fechada && jaEntrou) oscilou('failed'); }; // o outro sumiu sem dar tchau
      d.onmessage = (ev) => {
        if (dc !== d || typeof ev.data !== 'string' || ev.data.length > 20000) return;
        let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (!m || typeof m !== 'object') return;
        if (m.k === '_midia') { remotoMidia = { cam: !!m.cam, mic: !!m.mic }; if (S.outro) Object.assign(S.outro, remotoMidia); emit('midia'); }
        else if (m.k === '_tchau') saiu('tchau');
        else if (typeof m.k === 'string' && m.k[0] !== '_') emit('dados', m);
      };
      p.ontrack = (ev) => {
        if (pc !== p) return;
        const tr = ev.track;
        if (tr.kind === 'audio') { audioEl.srcObject = new MediaStream([tr]); S.tocarAudio(); }
        else { videoRemoto = new MediaStream([tr]); emit('midia'); }
      };
      p.onconnectionstatechange = () => {
        if (pc !== p) return;
        const st = p.connectionState;
        if (st === 'connected') voltou();
        else if (st === 'disconnected' || st === 'failed' || st === 'closed') oscilou(st === 'disconnected' ? st : 'failed');
      };
      return p;
    }
    function fecharPc() {
      const p = pc, d = dc;
      pc = null; dc = null; videoRemoto = null;
      clearInterval(statsTimer); statsTimer = 0;
      if (d) { d.onopen = d.onmessage = d.onclose = null; try { d.close(); } catch (e) { /* ok */ } }
      if (p) { p.ontrack = p.onconnectionstatechange = null; try { p.close(); } catch (e) { /* ok */ } }
    }
    function trilhas(p) {
      for (const t of p.getTransceivers()) {
        const k = t.receiver && t.receiver.track && t.receiver.track.kind;
        if (k !== 'audio' && k !== 'video') continue;
        t.direction = 'sendrecv';
        const tr = k === 'audio' ? S.local.mic : S.local.cam;
        t.sender.replaceTrack(tr).catch(() => {});
      }
    }
    async function novaConexao() { // dono
      const p = criarPc();
      sid = hex(6);
      const meu = sid;
      p.addTransceiver('audio', { direction: 'sendrecv' });
      p.addTransceiver('video', { direction: 'sendrecv' });
      trilhas(p);
      try {
        await p.setLocalDescription(await p.createOffer());
        await esperarIce(p);
        if (pc !== p || sid !== meu) return;
        ultimaOferta = { t: 'oferta', para: outroId, sid: meu, sdp: p.localDescription.sdp };
        sinal(ultimaOferta);
      } catch (e) { console.warn('[Ponte] oferta:', e && e.message); }
    }
    async function responder(s, sdp) { // convidado
      if (s === sid && pc) return; // oferta repetida
      const p = criarPc();
      sid = s;
      try {
        await p.setRemoteDescription({ type: 'offer', sdp });
        trilhas(p);
        await p.setLocalDescription(await p.createAnswer());
        await esperarIce(p);
        if (pc !== p) return;
        sinal({ t: 'resposta', para: S.dono, sid: s, sdp: p.localDescription.sdp });
      } catch (e) { console.warn('[Ponte] resposta:', e && e.message); }
    }

    function conectou() {
      clearInterval(oiTimer);
      voltou();
      if (!statsTimer) statsTimer = setInterval(medirFala, 700);
      if (jaEntrou && S.outro) return;
      jaEntrou = true;
      S.conectado = true;
      S.outro = Object.assign(quem(outroId), remotoMidia);
      emit('entrou', S.outro);
    }
    function voltou() {
      clearTimeout(voltaTimer); clearTimeout(desisteTimer); voltaTimer = desisteTimer = 0;
      if (reconectando) { reconectando = false; emit('estado', 'conectado'); }
    }
    function oscilou(st) {
      if (!jaEntrou) { if (st === 'failed') emit('falhou'); return; }
      if (!reconectando) { reconectando = true; emit('estado', 'reconectando'); }
      if (!voltaTimer) {
        voltaTimer = setTimeout(() => {
          voltaTimer = 0;
          if (!reconectando || S.fechada || navigator.onLine === false) return;
          // refaz a conexão: o dono manda uma oferta nova; o convidado pede uma
          if (S.souDono) { if (outroId && membros[outroId]) novaConexao(); }
          else pedirConexao();
        }, S.souDono ? (st === 'failed' ? 300 : VOLTA_MS) : 8000); // o dono refaz primeiro; o convidado só pede se nada chegar
      }
      if (!desisteTimer) {
        desisteTimer = setTimeout(() => {
          desisteTimer = 0;
          if (!reconectando || S.fechada) return;
          if (navigator.onLine === false || !inscrito) emit('caiu', 'eu');
          else saiu('caiu');
        }, DESISTE_MS);
      }
    }
    function aoPresenca() {
      if (!outroId || membros[outroId]) { clearTimeout(sumiuTimer); sumiuTimer = 0; return; }
      // a outra pessoa sumiu do canal (fechou o jogo ou caiu): confirma pela conexão direta
      if (sumiuTimer) return;
      sumiuTimer = setTimeout(() => {
        sumiuTimer = 0;
        if (S.fechada || !outroId || membros[outroId]) return;
        if (pc && pc.connectionState === 'connected') return;
        saiu(reconectando ? 'caiu' : 'sumiu');
      }, 4000);
    }
    function saiu(motivo) {
      if (S.fechada || (!outroId && !S.outro)) return;
      const o = S.outro || quem(outroId);
      fecharPc();
      clearTimeout(voltaTimer); clearTimeout(desisteTimer); voltaTimer = desisteTimer = 0;
      reconectando = false; jaEntrou = false; S.conectado = false; S.outro = null;
      remotoMidia = { cam: false, mic: false }; audioEl.srcObject = null;
      if (S.souDono) { outroId = null; pedido = null; ultimaOferta = null; }
      emit('saiu', { quem: o, motivo });
    }

    // ---- quem está falando (nível do som) ----
    function medirFala() {
      if (!pc || !S.conectado) return;
      pc.getStats().then((r) => {
        let eu = 0, outro = 0;
        r.forEach((x) => {
          if (x.kind !== 'audio') return;
          if (x.type === 'inbound-rtp' && typeof x.audioLevel === 'number') outro = Math.max(outro, x.audioLevel);
          if (x.type === 'media-source' && typeof x.audioLevel === 'number') eu = Math.max(eu, x.audioLevel);
        });
        emit('falando', { eu: !!S.local.mic && eu > 0.04, outro: remotoMidia.mic && outro > 0.04 });
      }).catch(() => {});
    }

    // ---- câmera e microfone ----
    function mandarMidia() { S.enviar({ k: '_midia', cam: !!S.local.cam, mic: !!S.local.mic }); }
    function trocar(kind, tr) {
      if (!pc) return Promise.resolve();
      const t = pc.getTransceivers().find((x) => x.receiver && x.receiver.track && x.receiver.track.kind === kind);
      return t ? t.sender.replaceTrack(tr).catch(() => {}) : Promise.resolve();
    }
    S.ligar = async (tipo, ligar) => {
      const kind = tipo === 'mic' ? 'audio' : 'video';
      const atual = S.local[tipo];
      if (!ligar) {
        if (!atual) return;
        S.local[tipo] = null; atual.stop();
        if (tipo === 'cam') streamLocal = null;
        await trocar(kind, null); mandarMidia(); emit('local');
        return;
      }
      if (atual || S.fechada) return;
      const st = await navigator.mediaDevices.getUserMedia(kind === 'audio'
        ? { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }
        : { video: { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 24, max: 30 }, facingMode: 'user' } });
      const tr = st.getTracks()[0];
      if (!tr) throw erro('sem-dispositivo', 'NotFoundError');
      if (S.fechada || S.local[tipo]) { tr.stop(); return; }
      S.local[tipo] = tr;
      if (tipo === 'cam') streamLocal = new MediaStream([tr]);
      tr.onended = () => { if (S.local[tipo] === tr) S.ligar(tipo, false); };
      await trocar(kind, tr); mandarMidia(); emit('local');
    };
    S.videoOutro = () => (S.outro && S.outro.cam && videoRemoto) || null;
    S.videoLocal = () => streamLocal;
    S.enviar = (m) => {
      if (!dc || dc.readyState !== 'open') return false;
      try { dc.send(JSON.stringify(m)); return true; } catch (e) { return false; }
    };
    S.tocarAudio = () => {
      const p = audioEl.play();
      if (!p || !p.then) return;
      p.then(() => { if (S.audioBloqueado) { S.audioBloqueado = false; emit('audio'); } })
        .catch((e) => { if (e && e.name === 'NotAllowedError' && !S.audioBloqueado) { S.audioBloqueado = true; emit('audio'); } });
    };

    S.sair = (op2) => {
      if (S.fechada) return;
      S.fechada = true;
      window.removeEventListener('offline', semRede); window.removeEventListener('online', comRede);
      // câmera e microfone desligam na hora (a luz do aparelho apaga)
      for (const k of ['mic', 'cam']) { const tr = S.local[k]; S.local[k] = null; if (tr) { tr.onended = null; tr.stop(); } }
      streamLocal = null;
      // quem caiu não consegue avisar; o outro percebe pela conexão
      if (!(op2 && op2.caiu)) { S.enviar({ k: '_tchau' }); sinal({ t: 'tchau' }); }
      clearInterval(oiTimer); clearTimeout(voltaTimer); clearTimeout(desisteTimer); clearTimeout(sumiuTimer);
      S.conectado = false; S.outro = null;
      audioEl.srcObject = null; audioEl.remove();
      const c = canal;
      // um instante para o "tchau" sair antes de fechar tudo
      setTimeout(() => {
        fecharPc();
        canal = null; inscrito = false;
        if (c) { try { Promise.resolve(cliente.removeChannel(c)).catch(() => {}); } catch (e) { /* ok */ } }
      }, 250);
      ouvintes.clear();
    };
    S._pc = () => pc;
    return S;
  }

  // código da sala: 6 caracteres fáceis de ditar (sem 0, 1, I e O)
  function novoCodigo() {
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const b = new Uint8Array(6); crypto.getRandomValues(b);
    return Array.from(b, (x) => A[x % 32]).join('');
  }

  DL.Ponte = { abrir, novoCodigo };
})();
