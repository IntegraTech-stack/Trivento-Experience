/* Trivento Room — YouTube assistido junto (player oficial: YouTube IFrame Player API).

   Só o DONO da sala coloca, troca, pausa e avança o vídeo. Ele manda o estado
   { v, playing, pos, at } pelo canal de dados da sala; quem assiste segue esse estado e corrige o atraso
   (ritmo 0,9×/1,1× para diferenças pequenas, salto para diferenças grandes). Os relógios dos dois
   aparelhos são comparados com um ping/pong, então "at" do dono vale no relógio de quem assiste.

     DL.RoomYT.idDoLink(texto)  → { id, inicio } ou null   (youtube.com/watch, youtu.be, shorts)
     DL.RoomYT.criar(opts)      → controle  { carregar(link), tocar(), pausar(), pular(s), irPara(s),
                                   receber(msg, de), chegou(identity), estado(), destruir() }
       opts = { area: elemento onde o player fica, souDono, enviar(msg, paraIdentity?), aviso(texto, tipo),
                mudou(estado), dono: identity do dono } */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  const ID_OK = /^[A-Za-z0-9_-]{11}$/;

  function tempo(t) {
    if (!t) return 0;
    if (/^\d+$/.test(t)) return Number(t);
    const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(t);
    return m ? (Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0)) : 0;
  }
  function idDoLink(texto) {
    let u;
    const s = String(texto || '').trim();
    if (!s || s.length > 500) return null;
    try { u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s); } catch (e) { return null; }
    const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, '');
    let id = null;
    if (host === 'youtu.be') id = u.pathname.split('/')[1];
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') id = u.searchParams.get('v');
      else {
        const m = /^\/(shorts|embed|live)\/([^/?#]+)/.exec(u.pathname);
        if (m) id = m[2];
      }
    }
    if (!id || !ID_OK.test(id)) return null;
    return { id, inicio: Math.min(tempo(u.searchParams.get('t') || u.searchParams.get('start')), 86400) };
  }

  // Carrega a API oficial uma vez só.
  let api = null;
  function carregarApi() {
    if (api) return api;
    api = new Promise((ok, falha) => {
      if (window.YT && window.YT.Player) { ok(window.YT); return; }
      const anterior = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { if (typeof anterior === 'function') anterior(); ok(window.YT); };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.async = true;
      s.onerror = () => { api = null; falha(new Error('api')); };
      document.head.appendChild(s);
      setTimeout(() => { if (!(window.YT && window.YT.Player)) { api = null; falha(new Error('tempo')); } }, 15000);
    });
    return api;
  }

  const ERROS = {
    2: 'Esse link não parece ser de um vídeo do YouTube.',
    5: 'Esse vídeo não tocou neste navegador. Tente outro.',
    100: 'Vídeo não encontrado: ele pode ter sido apagado ou ser privado.',
    101: 'Esse vídeo não pode tocar aqui: o dono não permite assistir fora do YouTube (ou ele saiu do ar). Escolha outro.',
    150: 'Esse vídeo não pode tocar aqui: o dono não permite assistir fora do YouTube (ou ele saiu do ar). Escolha outro.',
    153: 'Esse vídeo não pode tocar aqui: o dono não permite assistir fora do YouTube (ou ele saiu do ar). Escolha outro.',
  };

  function criar(o) {
    const area = o.area;
    const alvo = document.createElement('div');
    alvo.className = 'room-yt__player';
    area.appendChild(alvo);
    const toque = document.createElement('button');
    toque.type = 'button';
    toque.className = 'room-botao room-yt__toque';
    toque.hidden = true;
    if (DL.RoomIcones) toque.appendChild(DL.RoomIcones.el('play'));
    toque.appendChild(document.createTextNode('Toque para assistir'));
    area.appendChild(toque);

    let player = null, prontoP = null, vivo = true, carregado = null;
    let st = null;                // estado que vale (o do dono)
    let offset = 0, melhorRtt = Infinity; // relógio do dono − meu relógio (ms)
    let laco = 0, batida = 0, bloqueioTimer = 0, seq = 0, ultimoAviso = '';
    // pulos de quem assiste: miram um pouco à frente (o tempo que o último pulo levou carregando)
    let folga = 0.6, saltoEm = 0, medirSalto = false;
    const YTS = { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 };

    const agoraDono = () => Date.now() + offset;
    const esperado = () => !st ? 0 : st.pos + (st.playing ? Math.max(0, agoraDono() - st.at) / 1000 : 0);
    const mudou = () => { if (o.mudou) o.mudou(estado()); };
    function aviso(t, tipo) { if (t !== ultimoAviso || tipo === 'ok') { ultimoAviso = t; if (o.aviso) o.aviso(t, tipo); } }

    function garantirPlayer() {
      if (prontoP) return prontoP;
      prontoP = carregarApi().then((YT) => new Promise((ok) => {
        if (!vivo) return;
        const novo = new YT.Player(alvo, {
          width: '100%', height: '100%',
          playerVars: {
            playsinline: 1, rel: 0, modestbranding: 1, fs: 0, iv_load_policy: 3,
            controls: o.souDono ? 1 : 0, disablekb: o.souDono ? 0 : 1, origin: location.origin,
          },
          events: {
            onReady: () => { if (!vivo) { try { novo.destroy(); } catch (e) { /* ok */ } return; } player = novo; ok(player); },
            onStateChange: (e) => aoMudar(e.data),
            onError: (e) => {
              const t = ERROS[e.data] || 'Não foi possível tocar esse vídeo.';
              aviso(t, 'erro');
              if (o.souDono) { st = null; carregado = null; o.enviar({ k: 'parar', motivo: t }); mudou(); }
            },
          },
        });
      })).catch((e) => {
        prontoP = null;
        aviso('Não deu para carregar o player do YouTube. Confira a internet.', 'erro');
        throw e;
      });
      return prontoP;
    }

    function tempoAtual() { try { return player ? Number(player.getCurrentTime()) || 0 : 0; } catch (e) { return 0; } }
    function estadoPlayer() { try { return player ? player.getPlayerState() : -1; } catch (e) { return -1; } }

    function aoMudar(s) {
      if (s === YTS.PLAYING) { toque.hidden = true; clearTimeout(bloqueioTimer); bloqueioTimer = 0; }
      // vídeo tocando: a música da Trivento Shop abaixa (volta quando o vídeo para)
      if (DL.MusicaShop) DL.MusicaShop.abafa('youtube', s === YTS.PLAYING || s === YTS.BUFFERING);
      if (!o.souDono || !st) { mudou(); return; }
      // O dono também pode usar os controles do próprio player do YouTube: vira o novo estado da sala.
      if (s === YTS.PLAYING && !st.playing) publicar(true, tempoAtual());
      else if (s === YTS.PAUSED && st.playing) publicar(false, tempoAtual());
      else if (s === YTS.ENDED) publicar(false, tempoAtual());
      mudou();
    }

    function vigiarBloqueio() {
      if (bloqueioTimer) return; // já está contando: tentar de novo não zera a contagem
      bloqueioTimer = setTimeout(() => {
        bloqueioTimer = 0;
        if (!vivo || !st || !st.playing) return;
        const s = estadoPlayer();
        if (s !== YTS.PLAYING && s !== YTS.BUFFERING) toque.hidden = false; // navegador barrou o início automático
      }, 2500);
    }
    toque.addEventListener('click', () => {
      toque.hidden = true;
      if (!player) return;
      try { player.seekTo(esperado(), true); player.playVideo(); } catch (e) { /* ok */ }
      vigiarBloqueio();
    });

    // ---------- DONO ----------
    function publicar(playing, pos, para) {
      if (!st) return;
      st = { v: st.v, playing, pos: Math.max(0, pos), at: Date.now(), seq: ++seq };
      o.enviar(Object.assign({ k: 'estado' }, st), para);
      mudou();
    }
    async function carregar(texto) {
      if (!o.souDono) return { ok: false, erro: 'Só quem criou a sala escolhe o vídeo.' };
      const info = idDoLink(texto);
      if (!info) return { ok: false, erro: 'Link inválido. Use um link do YouTube (watch, youtu.be ou shorts).' };
      try { await garantirPlayer(); } catch (e) { return { ok: false, erro: 'O player do YouTube não carregou.' }; }
      if (!vivo) return { ok: false };
      ultimoAviso = '';
      st = { v: info.id, playing: true, pos: info.inicio, at: Date.now(), seq: ++seq };
      carregado = info.id;
      player.loadVideoById({ videoId: info.id, startSeconds: info.inicio });
      vigiarBloqueio();
      o.enviar(Object.assign({ k: 'estado' }, st));
      mudou();
      return { ok: true };
    }
    function tocar() { if (o.souDono && st && player) { player.playVideo(); publicar(true, tempoAtual()); vigiarBloqueio(); } }
    function pausar() { if (o.souDono && st && player) { player.pauseVideo(); publicar(false, tempoAtual()); } }
    function irPara(seg) {
      if (!o.souDono || !st || !player) return;
      let dur = 0; try { dur = player.getDuration() || 0; } catch (e) { /* ok */ }
      const alvoS = Math.max(0, dur ? Math.min(seg, dur - 0.5) : seg);
      player.seekTo(alvoS, true);
      publicar(st.playing, alvoS);
    }
    function pular(d) { irPara(tempoAtual() + d); }

    // ---------- QUEM ASSISTE ----------
    function seguir() {
      if (!vivo || o.souDono || !st || !player) return;
      if (carregado !== st.v) {
        carregado = st.v;
        const pos = esperado();
        if (st.playing) { player.loadVideoById({ videoId: st.v, startSeconds: pos }); vigiarBloqueio(); }
        else player.cueVideoById({ videoId: st.v, startSeconds: pos });
        return;
      }
      const s = estadoPlayer(), alvoS = esperado(), atual = tempoAtual();
      if (s === YTS.BUFFERING || s === YTS.UNSTARTED && !toque.hidden) return;
      const dif = atual - alvoS;
      if (st.playing) {
        if (s !== YTS.PLAYING && s !== YTS.BUFFERING && toque.hidden) { saltar(alvoS); player.playVideo(); vigiarBloqueio(); return; }
        if (s === YTS.PLAYING && medirSalto) {
          // quanto o último pulo ainda ficou atrás: ajusta a folga do próximo
          medirSalto = false;
          if (Math.abs(dif) < 6) folga = Math.min(4, Math.max(0.2, folga - dif * 0.8));
        }
        if (Date.now() - saltoEm < 2500) return; // deixa o pulo anterior terminar
        if (Math.abs(dif) > 1.0) { saltar(alvoS); try { player.setPlaybackRate(1); } catch (e) { /* ok */ } }
        else if (Math.abs(dif) > 0.35) { try { player.setPlaybackRate(dif < 0 ? 1.1 : 0.9); } catch (e) { /* ok */ } }
        else { try { if (player.getPlaybackRate() !== 1) player.setPlaybackRate(1); } catch (e) { /* ok */ } }
      } else {
        if (s === YTS.PLAYING) player.pauseVideo();
        if (Math.abs(dif) > 0.6) player.seekTo(alvoS, true);
      }
    }

    function saltar(alvoS) {
      saltoEm = Date.now(); medirSalto = true;
      player.seekTo(alvoS + (st && st.playing ? folga : 0), true);
    }

    function receber(m, de) {
      if (!m || typeof m.k !== 'string') return;
      if (o.souDono) {
        if (m.k === 'pedir' && st) publicar(st.playing, tempoAtual(), de);
        else if (m.k === 'ping' && Number.isFinite(m.t0)) o.enviar({ k: 'pong', t0: m.t0, t1: Date.now() }, de);
        return;
      }
      if (de !== o.dono) return; // só o dono manda no vídeo
      if (m.k === 'pong' && Number.isFinite(m.t0) && Number.isFinite(m.t1)) {
        const agora = Date.now(), rtt = agora - m.t0;
        if (rtt >= 0 && rtt < 5000 && rtt <= melhorRtt) { melhorRtt = rtt; offset = m.t1 - (m.t0 + rtt / 2); }
      } else if (m.k === 'estado' && typeof m.v === 'string' && ID_OK.test(m.v) && typeof m.playing === 'boolean' &&
                 Number.isFinite(m.pos) && Number.isFinite(m.at)) {
        if (st && st.v === m.v && Number.isFinite(m.seq) && m.seq < st.seq && m.seq > 0) return;
        const novo = !st || st.v !== m.v;
        st = { v: m.v, playing: m.playing, pos: Math.max(0, m.pos), at: m.at, seq: Number(m.seq) || 0 };
        if (novo) ultimoAviso = '';
        garantirPlayer().then(seguir).catch(() => {});
        mudou();
      } else if (m.k === 'parar') {
        st = null; carregado = null; toque.hidden = true;
        if (player) { try { player.stopVideo(); } catch (e) { /* ok */ } }
        if (typeof m.motivo === 'string') aviso('O vídeo foi interrompido.', 'info');
        mudou();
      }
    }

    function chegou(identity) { if (o.souDono && st) publicar(st.playing, tempoAtual(), identity); }

    function estado() {
      let dur = 0; try { dur = player ? player.getDuration() || 0 : 0; } catch (e) { /* ok */ }
      return { ativo: !!st, video: st && st.v, tocando: !!(st && st.playing), tempo: st ? (o.souDono ? tempoAtual() : esperado()) : 0,
        tempoReal: tempoAtual(), duracao: dur };
    }

    // Quem assiste pede o estado e mede o relógio assim que entra (e de vez em quando).
    if (!o.souDono) {
      const medir = () => o.enviar({ k: 'ping', t0: Date.now() }, o.dono);
      o.enviar({ k: 'pedir' }, o.dono);
      [0, 400, 900, 1600].forEach((ms) => setTimeout(() => { if (vivo) medir(); }, ms));
      batida = setInterval(() => { melhorRtt = Math.min(melhorRtt * 1.5, 5000); medir(); }, 15000);
      laco = setInterval(seguir, 500);
    } else {
      // batida: o dono reafirma o estado a cada 2 s enquanto toca (corrige quem perdeu mensagens)
      batida = setInterval(() => {
        if (!st || !player) return;
        const s = estadoPlayer(), t = tempoAtual();
        // pulo feito pela barra do próprio YouTube
        if (Math.abs(t - esperado()) > 0.6 && s !== YTS.BUFFERING) { publicar(st.playing, t); return; }
        if (st.playing) publicar(true, t);
      }, 2000);
    }

    function destruir() {
      vivo = false;
      if (DL.MusicaShop) DL.MusicaShop.abafa('youtube', false);
      clearInterval(laco); clearInterval(batida); clearTimeout(bloqueioTimer);
      try { if (player) player.destroy(); } catch (e) { /* ok */ }
      player = null;
      area.replaceChildren();
    }
    return { carregar, tocar, pausar, pular, irPara, receber, chegou, estado, destruir, souDono: !!o.souDono, _player: () => player };
  }

  DL.RoomYT = { idDoLink, criar };
})();
