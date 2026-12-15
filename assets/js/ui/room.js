/* Trivento Room — app de videochamada do celular do jogo (DL.Room).

   Telas (dentro do celular): início (ligar / criar sala / entrar com código / chamadas perdidas),
   chamando, recebendo (com o celular vibrando), sala (vídeos + YouTube) e fim.
   A chamada continua com o celular fechado: aparece uma pílula "Em chamada" para voltar.

   Vídeo e voz: ligação direta entre os dois aparelhos (DL.Ponte, WebRTC), sem servidor de vídeo.
   O toque da ligação vai pelo DL.Fone (Supabase). O YouTube é o DL.RoomYT.

     DL.Room.mostrar() / esconder()   chamados pelo app do celular
     DL.Room.ligar(contato)            liga para um contato online
     DL.Room.estado()                  'parado' | 'chamando' | 'tocando' | 'conectando' | 'sala' | 'fim' */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  const I = (n, o) => DL.RoomIcones.el(n, o);
  const TOQUE_MS = 30000;          // quanto tempo o celular do outro toca
  const ESPERA_ENTRAR_MS = 30000;  // depois de atender, quanto esperar a conexão direta acontecer

  // ---------------- estado ----------------
  const R = {
    estado: 'parado',
    gen: 0,              // invalida respostas antigas quando a chamada muda
    modo: null,          // 'chamada' | 'codigo'
    codigo: null, dono: null, souDono: false,
    outro: null,         // { id, apelido, skin }
    chamadaId: null,
    sala: null,          // sala do DL.Ponte
    yt: null,
    inicio: 0,
    timers: [],
    fimTexto: '', fimTipo: '',
    visivel: false,
    reconectando: false,
    audioBloqueado: false,
  };
  const limpaTimers = () => { R.timers.forEach(clearTimeout); R.timers = []; };
  const depois = (ms, fn) => { const t = setTimeout(fn, ms); R.timers.push(t); return t; };

  // ---------------- DOM base ----------------
  const content = document.getElementById('phoneContent');
  const overlay = document.getElementById('phoneOverlay');
  const subtitulo = document.getElementById('phoneSubtitle');
  if (!content || !overlay) { console.error('[Room] celular não encontrado'); return; }
  const raiz = el('section', 'room');
  raiz.hidden = true;
  raiz.setAttribute('aria-label', 'Trivento Room');
  content.appendChild(raiz);
  const telaInicio = el('div', 'room__tela room__inicio');
  const telaChamada = el('div', 'room__tela room__chamada');
  const telaSala = el('div', 'room__tela room__sala');
  const telaFim = el('div', 'room__tela room__fim');
  raiz.append(telaInicio, telaChamada, telaSala, telaFim);

  // aviso pequeno no canto (sem interromper) e pílula de chamada em andamento
  const avisoCanto = el('div', 'room-aviso'); avisoCanto.hidden = true;
  avisoCanto.setAttribute('role', 'status'); avisoCanto.setAttribute('aria-live', 'polite');
  const pilula = el('button', 'room-pilula'); pilula.type = 'button'; pilula.hidden = true;
  document.body.append(avisoCanto, pilula);

  function el(tag, cls, texto) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (texto != null) n.textContent = texto;
    return n;
  }
  function botao(cls, icone, texto, rotulo) {
    const b = el('button', 'room-botao ' + (cls || ''));
    b.type = 'button';
    if (icone) b.appendChild(I(icone));
    if (texto) b.appendChild(el('span', '', texto));
    if (rotulo) { b.setAttribute('aria-label', rotulo); b.title = rotulo; }
    return b;
  }
  function avatar(skin, tam) {
    const c = el('canvas', 'room-avatar');
    c.width = 32; c.height = 30;
    if (tam) c.style.setProperty('--tam', tam + 'px');
    if (DL.Avatar) DL.Avatar.desenharRetrato(c, skin);
    c.setAttribute('aria-hidden', 'true');
    return c;
  }
  const nomeSeguro = (s) => String(s || 'Jogador').slice(0, 18);
  const mmss = (s) => { s = Math.max(0, Math.floor(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };

  // ---------------- som do celular (8 bits, só dentro do jogo) ----------------
  let actx = null, somTimer = 0;
  function tom(freqs, dur) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume().catch(() => {});
      let t = actx.currentTime + 0.02;
      for (const f of freqs) {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = 'square'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.01);
        g.gain.setValueAtTime(0.05, t + dur - 0.02); g.gain.linearRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
        t += dur;
      }
    } catch (e) { /* sem áudio */ }
  }
  function tocarSom(tipo) {
    pararSom();
    const um = tipo === 'entrada' ? () => tom([988, 1319, 988, 1319, 0.0001], 0.09) : () => tom([440, 440], 0.45);
    um();
    somTimer = setInterval(um, tipo === 'entrada' ? 1400 : 3000);
  }
  function pararSom() { clearInterval(somTimer); somTimer = 0; }

  // ---------------- quando dá para interromper o jogador ----------------
  function ocupadoComAtividade() {
    const b = document.body, g = DL.game;
    return !g || !g.map || g.fade || g.locked || b.classList.contains('menu-on') || b.classList.contains('in-cutscene') ||
      !!document.querySelector('.panel.is-open, .login.is-open, .perfil-panel.is-open');
  }
  function celularAberto() { return DL.Celular && DL.Celular.aberto(); }
  const naTela = () => R.visivel && celularAberto(); // app aberto E celular aberto
  function abrirNoApp() {
    if (!DL.Celular) return false;
    if (!celularAberto() && !DL.Celular.abrir()) return false;
    DL.Celular.abrirApp('room');
    return true;
  }

  let avisoTimer = 0;
  function avisar(texto, icone, ms) {
    avisoCanto.replaceChildren(I(icone || 'aviso'), el('span', '', texto));
    avisoCanto.hidden = false;
    clearTimeout(avisoTimer);
    if (ms !== 0) avisoTimer = setTimeout(() => { avisoCanto.hidden = true; }, ms || 5000);
  }
  function tirarAviso() { clearTimeout(avisoTimer); avisoCanto.hidden = true; }

  // ---------------- ligação direta (DL.Ponte) ----------------
  async function conectar(op) {
    const g = R.gen;
    const pf = DL.Perfil && DL.Perfil.atual();
    const sala = await DL.Ponte.abrir(Object.assign({ eu: { apelido: pf && pf.apelido, skin: DL.Avatar ? DL.Avatar.atual() : 'player' } }, op));
    if (R.gen !== g) { sala.sair(); throw new Error('cancelada'); }
    const ativa = () => R.sala === sala && R.gen === g;
    sala
      .on('entrou', (o) => { if (ativa()) aoEntrarOutro(o); })
      .on('saiu', (x) => { if (ativa()) aoSairOutro(x); })
      .on('caiu', () => { if (ativa()) { R.caiu = true; encerrar('A ligação caiu. Confira sua internet.', 'erro'); } })
      .on('falhou', () => { if (ativa()) encerrar(semRede(), 'erro'); })
      .on('cheia', (particular) => { if (ativa()) encerrar(particular ? 'Essa chamada é particular.' : 'Essa sala já tem 2 pessoas.', 'erro'); })
      .on('midia', () => { if (ativa()) atualizarTiles(); })
      .on('local', () => { if (ativa()) atualizarTiles(); })
      .on('falando', (f) => { if (ativa()) falando(f); })
      .on('audio', () => { if (ativa()) { R.audioBloqueado = sala.audioBloqueado; desenharSalaBotoes(); } })
      .on('estado', (e) => {
        if (!ativa()) return;
        R.reconectando = e === 'reconectando';
        if (R.reconectando) barraStatus('A conexão oscilou. Reconectando…', 'aviso');
        else barraStatus('Conexão de volta.', 'ok', 2500);
      })
      .on('dados', (m) => { if (ativa() && R.yt && sala.outro) R.yt.receber(m, sala.outro.id); });
    R.sala = sala;
    R.dono = sala.dono;
    return sala;
  }
  const SEM_REDE = 'Não deu para conectar direto com a outra pessoa. A rede de um de vocês (Wi-Fi de empresa, de faculdade ou alguns 4G) pode estar bloqueando chamadas. Tente outro Wi-Fi.';
  // sem internet no próprio aparelho é outra coisa: não é a rede bloqueando
  const semRede = () => navigator.onLine === false ? 'A ligação caiu. Confira sua internet.' : SEM_REDE;
  function msgErro(e, padrao) {
    if (!e || e.message === 'cancelada') return padrao;
    return e.message || padrao;
  }

  function desligarMidia() {
    const sala = R.sala;
    R.sala = null;
    if (sala) sala.sair({ caiu: R.caiu });
    R.caiu = false;
    if (R.yt) { R.yt.destruir(); R.yt = null; }
  }

  // ---------------- máquina de estados ----------------
  function mudar(estado) {
    R.estado = estado;
    overlay.classList.toggle('is-tocando', estado === 'tocando');
    if (DL.Fone) DL.Fone.estado(['sala', 'chamando', 'conectando', 'tocando'].includes(estado) ? 'chamada' : 'livre');
    if (DL.MusicaShop) DL.MusicaShop.abafa('chamada', ['sala', 'chamando', 'conectando', 'tocando'].includes(estado)); // a música da loja abaixa na chamada
    if (estado !== 'tocando' && estado !== 'chamando') pararSom();
    desenhar();
  }
  function encerrar(texto, tipo) {
    R.gen++;
    limpaTimers(); pararSom();
    desligarMidia();
    R.modo = null; R.codigo = null; R.dono = null; R.souDono = false; R.chamadaId = null; R.reconectando = false;
    R.fimTexto = texto || 'Chamada encerrada.'; R.fimTipo = tipo || 'info';
    mudar('fim');
    const g = R.gen;
    depois(4500, () => { if (R.gen === g && R.estado === 'fim') { R.outro = null; mudar('parado'); } });
    if (!naTela() && texto) avisar(texto, tipo === 'erro' ? 'aviso' : 'desligar', 5000);
  }

  function exigeCadastro() {
    if (DL.Perfil && DL.Perfil.atual()) return false;
    erroInicio('Faça seu cadastro para usar a videochamada.');
    return true;
  }

  // Ligar para um contato
  async function ligar(contato) {
    if (R.estado !== 'parado' && R.estado !== 'fim') return;
    if (exigeCadastro()) return;
    const p = DL.Fone && DL.Fone.pessoa(contato.id);
    if (!DL.Fone || !DL.Fone.conectado()) { erroInicio('Sem conexão com o servidor do jogo. Tente de novo em instantes.'); return; }
    if (!p) { erroInicio(nomeSeguro(contato.apelido) + ' está offline agora.'); return; }
    if (p.estado === 'chamada') { erroInicio(nomeSeguro(p.apelido) + ' está ocupado em outra chamada.'); return; }
    R.gen++; limpaTimers();
    const g = R.gen;
    R.modo = 'chamada'; R.outro = { id: p.id, apelido: p.apelido, skin: p.skin };
    mudar('chamando');
    tocarSom('saida');
    try {
      const codigo = DL.Ponte.novoCodigo();
      // a sala fica presa ao convidado: ninguém mais entra nela, mesmo vendo o código
      await conectar({ codigo, souDono: true, convidado: p.id });
      if (R.gen !== g) return;
      R.codigo = codigo; R.souDono = true;
      R.chamadaId = DL.Fone.chamar(p.id, codigo);
      if (!R.chamadaId) throw new Error('Não deu para tocar o celular de ' + nomeSeguro(p.apelido) + '.');
      depois(TOQUE_MS, () => {
        if (R.gen !== g || R.estado !== 'chamando') return;
        DL.Fone.cancelar(R.chamadaId, p.id, true);
        encerrar(nomeSeguro(p.apelido) + ' não atendeu.', 'info');
      });
    } catch (e) {
      if (R.gen !== g) return;
      if (R.chamadaId && R.outro) DL.Fone.cancelar(R.chamadaId, R.outro.id, false);
      encerrar(msgErro(e, 'Não foi possível ligar agora.'), 'erro');
    }
  }
  function cancelarLigacao() {
    if (R.estado !== 'chamando') return;
    if (R.chamadaId && R.outro) DL.Fone.cancelar(R.chamadaId, R.outro.id, true);
    encerrar('Ligação cancelada.', 'info');
  }

  // Recebendo
  let tocandoInfo = null, vigiaAtividade = 0;
  function aoReceber(c) {
    if (R.estado !== 'parado' && R.estado !== 'fim') { DL.Fone.responder(c.id, c.de, 'ocupado'); return; }
    R.gen++; limpaTimers();
    const g = R.gen;
    tocandoInfo = c;
    R.modo = 'chamada'; R.outro = { id: c.de, apelido: c.apelido, skin: c.skin }; R.chamadaId = c.id;
    mudar('tocando');
    depois(TOQUE_MS + 5000, () => { if (R.gen === g && R.estado === 'tocando') perdeu(); });
    mostrarToque();
    clearInterval(vigiaAtividade);
    // se está numa atividade, só um aviso no canto; quando terminar (e ainda tocar), o celular abre
    vigiaAtividade = setInterval(() => {
      if (R.gen !== g || R.estado !== 'tocando') { clearInterval(vigiaAtividade); return; }
      if (!naTela() && !ocupadoComAtividade()) mostrarToque();
    }, 600);
  }
  function mostrarToque() {
    if (R.estado !== 'tocando' || !R.outro) return;
    if (ocupadoComAtividade()) {
      pararSom();
      tom([988, 1319], 0.08);
      avisar(nomeSeguro(R.outro.apelido) + ' está te ligando. Termine a atividade para atender.', 'atender', 0);
      return;
    }
    tirarAviso();
    if (abrirNoApp()) { if (!somTimer) tocarSom('entrada'); }
  }
  function perdeu() {
    const o = R.outro;
    if (o) DL.Fone.perdidas.adicionar(o);
    R.chamadaId = null;
    encerrar(o ? 'Chamada perdida de ' + nomeSeguro(o.apelido) + '.' : 'Chamada perdida.', 'perdida');
    if (o) avisar('Chamada perdida de ' + nomeSeguro(o.apelido), 'perdida', 7000);
    atualizarSelo();
  }
  async function atender() {
    if (R.estado !== 'tocando' || !tocandoInfo) return;
    const c = tocandoInfo, g = ++R.gen;
    limpaTimers(); tirarAviso();
    DL.Fone.responder(c.id, c.de, 'atender');
    mudar('conectando');
    try {
      // o aviso de chamada pode ser falsificado; quem abriu a sala tem de ser quem aparece ligando
      await conectar({ codigo: c.codigo, souDono: false, esperaDono: c.de });
      if (R.gen !== g) return;
      R.codigo = c.codigo; R.souDono = false;
      comecarSala();
    } catch (e) {
      if (R.gen !== g) return;
      encerrar(e && e.motivo === 'sem-sala' ? 'A chamada já tinha sido encerrada.' : msgErro(e, 'Não deu para entrar na chamada.'), 'erro');
    }
  }
  function recusar() {
    if (R.estado !== 'tocando' || !tocandoInfo) return;
    DL.Fone.responder(tocandoInfo.id, tocandoInfo.de, 'recusar');
    tirarAviso();
    encerrar('Você recusou a chamada.', 'info');
  }

  // Respostas para quem ligou
  function aoResponder(r) {
    if (R.estado !== 'chamando' || r.id !== R.chamadaId || !R.outro || r.de !== R.outro.id) return;
    const nome = nomeSeguro(R.outro.apelido);
    if (r.r === 'recusar') encerrar(nome + ' recusou a chamada.', 'info');
    else if (r.r === 'ocupado') encerrar(nome + ' está ocupado em outra chamada.', 'info');
    else if (r.r === 'atender') { limpaTimers(); comecarSala(); }
  }
  function aoCancelar(c) {
    if (R.estado !== 'tocando' || !tocandoInfo || c.id !== tocandoInfo.id || c.de !== tocandoInfo.de) return;
    perdeu();
  }

  // Sala por código
  async function criarSala() {
    if (R.estado !== 'parado' && R.estado !== 'fim') return;
    if (exigeCadastro()) return;
    const g = ++R.gen; limpaTimers();
    R.modo = 'codigo'; R.outro = null;
    mudar('conectando');
    try {
      const codigo = DL.Ponte.novoCodigo();
      await conectar({ codigo, souDono: true });
      if (R.gen !== g) return;
      R.codigo = codigo; R.souDono = true;
      comecarSala();
    } catch (e) {
      if (R.gen !== g) return;
      encerrar(msgErro(e, 'Não deu para criar a sala.'), 'erro');
    }
  }
  async function entrarCodigo(texto) {
    if (R.estado !== 'parado' && R.estado !== 'fim') return;
    if (exigeCadastro()) return;
    const codigo = String(texto || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/.test(codigo)) { erroInicio('O código tem 6 letras ou números (sem 0, 1, I e O).'); return; }
    const g = ++R.gen; limpaTimers();
    R.modo = 'codigo'; R.outro = null;
    mudar('conectando');
    try {
      await conectar({ codigo, souDono: false });
      if (R.gen !== g) return;
      R.codigo = codigo; R.souDono = false;
      comecarSala();
    } catch (e) {
      if (R.gen !== g) return;
      encerrar(msgErro(e, 'Não deu para entrar na sala.'), 'erro');
    }
  }

  function outroNaSala() { return R.sala && R.sala.conectado ? R.sala.outro : null; }

  function comecarSala() {
    const esperandoOutro = R.modo === 'chamada' || !R.souDono;
    R.inicio = Date.now();
    pararSom();
    montarSala();
    mudar('sala');
    atualizarTiles();
    const p = outroNaSala();
    if (p) aoEntrarOutro(p);
    if (esperandoOutro && !p) {
      const g = R.gen;
      depois(ESPERA_ENTRAR_MS, () => {
        if (R.gen === g && R.estado === 'sala' && !outroNaSala()) encerrar(semRede(), 'erro');
      });
    }
  }
  function aoEntrarOutro(o) {
    if (R.estado !== 'sala') {
      // a conexão chegou antes do aviso "atendeu": já abre a sala
      if (R.estado === 'chamando' || R.estado === 'conectando') { limpaTimers(); comecarSala(); }
      return;
    }
    R.outro = o;
    if (R.yt) R.yt.chegou(o.id);
    barraStatus(nomeSeguro(o.apelido) + ' entrou na sala.', 'ok', 2500);
    atualizarTiles();
  }
  function aoSairOutro(x) {
    const nome = nomeSeguro((x.quem && x.quem.apelido) || (R.outro && R.outro.apelido) || 'A outra pessoa');
    if (R.modo === 'codigo' && R.souDono) {
      // a sala por código continua aberta esperando outra pessoa
      R.outro = null; R.reconectando = false;
      barraStatus(nome + (x.motivo === 'caiu' ? ' caiu da sala.' : ' saiu da sala.') + ' Esperando alguém entrar…', 'info');
      atualizarTiles();
      return;
    }
    if (R.estado === 'chamando' || R.estado === 'conectando') return; // ainda não tinha conectado
    if (x.motivo === 'caiu' || x.motivo === 'sumiu' && R.reconectando) { encerrar('A internet de ' + nome + ' caiu e a chamada terminou.', 'erro'); return; }
    encerrar(R.modo === 'codigo' ? nome + ' encerrou a sala.' : nome + ' saiu da chamada.', 'info');
  }
  function desligar() {
    if (R.estado === 'chamando') { cancelarLigacao(); return; }
    if (R.estado === 'tocando') { recusar(); return; }
    const d = R.inicio ? ' · ' + mmss((Date.now() - R.inicio) / 1000) : '';
    encerrar('Chamada encerrada' + d + '.', 'info');
  }

  // ---------------- mídia: câmera e microfone ----------------
  let ajuda = null; // { tipo, texto }
  async function alternar(tipo) {
    const sala = R.sala;
    if (!sala) return;
    if (!window.isSecureContext || !navigator.mediaDevices) {
      ajuda = { tipo, texto: 'Câmera e microfone só funcionam em conexão segura (https). Abra o jogo pelo endereço oficial.' };
      desenharSalaBotoes(); return;
    }
    const ligado = !!sala.local[tipo];
    const b = tipo === 'mic' ? botoes.mic : botoes.cam;
    if (b) b.disabled = true;
    try {
      await sala.ligar(tipo, !ligado);
      ajuda = null;
    } catch (e) {
      explicarErroMidia(e, tipo);
    } finally {
      if (b) b.disabled = false;
      desenharSalaBotoes(); atualizarTiles();
    }
  }
  function explicarErroMidia(e, tipo) {
    const nome = (e && (e.name || (e.error && e.error.name))) || '';
    const qual = tipo === 'mic' ? 'o microfone' : tipo === 'cam' ? 'a câmera' : 'a câmera ou o microfone';
    let texto;
    if (/NotAllowed|Permission|Security/i.test(nome) || /permission/i.test(String(e && e.message))) {
      texto = 'O navegador bloqueou ' + qual + '. Para liberar: toque no cadeado (ou no ícone de câmera) ao lado do endereço do site, ' +
        'escolha Permitir em Câmera e Microfone e toque no botão de novo. No celular, confira também as permissões do navegador nas Configurações.';
    } else if (/NotFound|Overconstrained|DevicesNotFound/i.test(nome)) {
      texto = 'Não encontramos ' + qual + ' neste aparelho.';
    } else if (/NotReadable|TrackStart|AbortError/i.test(nome)) {
      texto = (tipo === 'mic' ? 'O microfone' : 'A câmera') + ' está sendo usado por outro aplicativo. Feche o outro app e tente de novo.';
    } else {
      texto = 'Não deu para ligar ' + qual + ' agora. Tente de novo.';
    }
    ajuda = { tipo, texto };
    desenharSalaBotoes();
  }

  // ---------------- tela da sala ----------------
  const botoes = {};
  let tiles = null, ytArea = null, ytBarra = null, statusEl = null, ajudaEl = null, avisoYt = null, tempoTimer = 0;
  function montarSala() {
    telaSala.replaceChildren();
    clearInterval(tempoTimer);
    const topo = el('div', 'room__topo');
    const titulo = el('div', 'room__titulo');
    topo.appendChild(titulo);
    if (R.modo === 'codigo') {
      const chip = el('button', 'room__codigo'); chip.type = 'button';
      chip.append(el('span', '', 'Código'), el('strong', '', R.codigo), I('copiar'));
      chip.setAttribute('aria-label', 'Copiar o código da sala ' + R.codigo);
      chip.addEventListener('click', () => {
        const ok = () => barraStatus('Código copiado. Mande para quem vai entrar.', 'ok', 2500);
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(R.codigo).then(ok, () => barraStatus('Código: ' + R.codigo, 'info', 4000));
        else barraStatus('Código: ' + R.codigo, 'info', 4000);
      });
      topo.appendChild(chip);
    }
    const tempo = el('span', 'room__tempo', '00:00');
    topo.appendChild(tempo);
    tempoTimer = setInterval(() => {
      if (R.estado !== 'sala') { clearInterval(tempoTimer); return; }
      tempo.textContent = mmss((Date.now() - R.inicio) / 1000);
      if (R.visivel && subtitulo) subtitulo.textContent = 'Em chamada · ' + tempo.textContent;
      atualizarPilula();
      desenharYtTempo();
    }, 1000);

    // YouTube (aparece quando há vídeo; nada fica por cima do player)
    const ytBloco = el('div', 'room-yt');
    ytBloco.hidden = true;
    ytArea = el('div', 'room-yt__area');
    avisoYt = el('p', 'room-yt__aviso'); avisoYt.hidden = true; avisoYt.setAttribute('role', 'status');
    ytBarra = el('div', 'room-yt__barra');
    ytBloco.append(ytArea, ytBarra);

    tiles = el('div', 'room__tiles');
    statusEl = el('p', 'room__status'); statusEl.hidden = true; statusEl.setAttribute('role', 'status'); statusEl.setAttribute('aria-live', 'polite');
    ajudaEl = el('div', 'room__ajuda'); ajudaEl.hidden = true; ajudaEl.setAttribute('role', 'alert');

    const linkForm = el('form', 'room-yt__form');
    if (R.souDono) {
      const campo = el('input', 'room-campo');
      campo.type = 'url'; campo.inputMode = 'url'; campo.autocomplete = 'off'; campo.maxLength = 300;
      campo.placeholder = 'Cole o link do YouTube';
      campo.setAttribute('aria-label', 'Link do vídeo do YouTube');
      const tocarB = botao('room-botao--verde', 'play', 'Tocar');
      tocarB.type = 'submit';
      linkForm.append(campo, tocarB);
      linkForm.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        if (!R.yt) return;
        tocarB.disabled = true;
        const r = await R.yt.carregar(campo.value);
        tocarB.disabled = false;
        if (!r.ok) { if (r.erro) avisoYoutube(r.erro, 'erro'); return; }
        campo.value = ''; avisoYoutube('', ''); campo.blur();
      });
    } else {
      linkForm.appendChild(el('p', 'room-yt__so-dono', 'Só quem ' + (R.modo === 'chamada' ? 'fez a ligação' : 'criou a sala') + ' escolhe e controla o vídeo. Você assiste junto.'));
    }

    const controles = el('div', 'room__controles');
    botoes.mic = botao('room-redondo', 'micOff', '', 'Ligar microfone');
    botoes.cam = botao('room-redondo', 'camOff', '', 'Ligar câmera');
    botoes.yt = botao('room-redondo', 'youtube', '', 'Mostrar o YouTube');
    botoes.fim = botao('room-redondo room-redondo--vermelho', 'desligar', '', 'Desligar');
    botoes.som = botao('room-botao--amarelo room__som', 'som', 'Toque para ouvir');
    botoes.som.hidden = true;
    botoes.mic.addEventListener('click', () => alternar('mic'));
    botoes.cam.addEventListener('click', () => alternar('cam'));
    botoes.yt.addEventListener('click', () => { formAberto = !formAberto; desenharSalaBotoes(); });
    botoes.fim.addEventListener('click', desligar);
    botoes.som.addEventListener('click', () => { if (R.sala) R.sala.tocarAudio(); });
    controles.append(botoes.mic, botoes.cam, botoes.yt, botoes.fim);

    telaSala.append(topo, ytBloco, tiles, statusEl, avisoYt, ajudaEl, botoes.som, linkForm, controles);
    telaSala._ytBloco = ytBloco; telaSala._form = linkForm; telaSala._titulo = titulo;
    formAberto = false;

    R.yt = DL.RoomYT.criar({
      area: ytArea, souDono: R.souDono, dono: R.dono,
      enviar: (m) => { if (R.sala) R.sala.enviar(m); }, // só há uma outra pessoa na sala
      aviso: (t, tipo) => avisoYoutube(t, tipo),
      mudou: () => desenharYt(),
    });
    atualizarTiles(); desenharSalaBotoes(); desenharYt();
  }
  let formAberto = false;
  function avisoYoutube(t, tipo) {
    if (!avisoYt) return;
    avisoYt.textContent = t || '';
    avisoYt.hidden = !t;
    avisoYt.className = 'room-yt__aviso' + (tipo === 'erro' ? ' is-erro' : '');
    if (t) { formAberto = formAberto || R.souDono; desenharSalaBotoes(); }
  }
  function desenharYt() {
    if (!telaSala._ytBloco || !R.yt) return;
    const e = R.yt.estado();
    telaSala._ytBloco.hidden = !e.ativo;
    telaSala.classList.toggle('com-video', e.ativo);
    ytBarra.replaceChildren();
    if (e.ativo && R.souDono) {
      const pp = botao('room-mini', e.tocando ? 'pausa' : 'play', '', e.tocando ? 'Pausar' : 'Tocar');
      pp.addEventListener('click', () => { if (R.yt.estado().tocando) R.yt.pausar(); else R.yt.tocar(); });
      const v = botao('room-mini', 'volta10', '', 'Voltar 10 segundos');
      v.addEventListener('click', () => R.yt.pular(-10));
      const a = botao('room-mini', 'avanca10', '', 'Avançar 10 segundos');
      a.addEventListener('click', () => R.yt.pular(10));
      const barra = el('input', 'room-yt__busca');
      barra.type = 'range'; barra.min = 0; barra.step = 1; barra.setAttribute('aria-label', 'Posição do vídeo');
      barra.addEventListener('change', () => R.yt.irPara(Number(barra.value)));
      barra.addEventListener('pointerdown', () => { barra._mexendo = true; });
      barra.addEventListener('pointerup', () => { barra._mexendo = false; });
      const parar = botao('room-mini', 'remover', '', 'Tirar o vídeo');
      parar.addEventListener('click', () => {
        if (!R.yt) return;
        R.yt.destruir();
        if (R.sala) R.sala.enviar({ k: 'parar' });
        montarYtDeNovo();
      });
      ytBarra.append(pp, v, barra, a, el('span', 'room-yt__tempo'), parar);
      ytBarra._busca = barra;
    } else if (e.ativo) {
      ytBarra.append(el('span', 'room-yt__dono', (e.tocando ? 'Assistindo junto' : 'Pausado') + ' · controle de ' +
        (R.outro ? nomeSeguro(R.outro.apelido) : 'quem criou a sala')), el('span', 'room-yt__tempo'));
    }
    desenharYtTempo();
    desenharSalaBotoes();
  }
  function montarYtDeNovo() {
    // recria um player limpo (o dono tirou o vídeo)
    ytArea.replaceChildren();
    R.yt = DL.RoomYT.criar({
      area: ytArea, souDono: R.souDono, dono: R.dono,
      enviar: (m) => { if (R.sala) R.sala.enviar(m); }, // só há uma outra pessoa na sala
      aviso: (t, tipo) => avisoYoutube(t, tipo),
      mudou: () => desenharYt(),
    });
    desenharYt();
  }
  function desenharYtTempo() {
    if (!R.yt || !ytBarra) return;
    const e = R.yt.estado();
    const t = ytBarra.querySelector('.room-yt__tempo');
    if (t) t.textContent = mmss(e.tempo) + (e.duracao ? ' / ' + mmss(e.duracao) : '');
    const b = ytBarra._busca;
    if (b && b.isConnected && !b._mexendo) { b.max = Math.max(1, Math.floor(e.duracao)); b.value = Math.floor(e.tempo); }
  }

  function desenharSalaBotoes() {
    if (!botoes.mic || !R.sala) return;
    const mic = !!R.sala.local.mic, cam = !!R.sala.local.cam;
    trocaIcone(botoes.mic, mic ? 'mic' : 'micOff', mic ? 'Desligar microfone' : 'Ligar microfone', mic);
    trocaIcone(botoes.cam, cam ? 'cam' : 'camOff', cam ? 'Desligar câmera' : 'Ligar câmera', cam);
    const temVideo = R.yt && R.yt.estado().ativo;
    botoes.yt.hidden = !R.souDono;
    botoes.yt.classList.toggle('is-on', formAberto);
    botoes.yt.setAttribute('aria-pressed', String(formAberto));
    if (telaSala._form) telaSala._form.hidden = R.souDono ? !formAberto : !temVideo;
    botoes.som.hidden = !R.audioBloqueado;
    if (ajudaEl) {
      ajudaEl.hidden = !ajuda;
      ajudaEl.replaceChildren();
      if (ajuda) {
        const ok = botao('room-mini', 'remover', '', 'Fechar a ajuda');
        ok.addEventListener('click', () => { ajuda = null; desenharSalaBotoes(); });
        ajudaEl.append(I('aviso'), el('p', '', ajuda.texto), ok);
      }
    }
    if (telaSala._titulo) telaSala._titulo.textContent = R.outro ? nomeSeguro(R.outro.apelido) : (R.modo === 'codigo' ? 'Sala' : 'Chamada');
  }
  function trocaIcone(b, nome, rotulo, ligado) {
    if (b._icone === nome) return;
    b._icone = nome;
    b.replaceChildren(I(nome));
    b.setAttribute('aria-label', rotulo); b.title = rotulo;
    b.classList.toggle('is-on', !!ligado);
    b.classList.toggle('is-off', !ligado);
  }

  let statusTimer = 0;
  function barraStatus(texto, tipo, ms) {
    if (!statusEl) return;
    statusEl.textContent = texto;
    statusEl.className = 'room__status is-' + (tipo || 'info');
    statusEl.hidden = !texto;
    clearTimeout(statusTimer);
    if (ms) statusTimer = setTimeout(() => { if (statusEl && !R.reconectando) statusEl.hidden = true; }, ms);
  }

  // tile = vídeo da pessoa, ou o avatar do jogo quando a câmera está desligada
  function tile(quem, local) {
    const t = el('div', 'room-tile' + (local ? ' room-tile--eu' : ''));
    t.dataset.id = quem ? quem.id : '';
    const video = local ? R.sala.videoLocal() : R.sala.videoOutro();
    if (video) {
      const v = el('video', 'room-tile__video');
      v.muted = true; v.autoplay = true; v.playsInline = true; v.setAttribute('playsinline', '');
      v.srcObject = video;
      const p = v.play(); if (p && p.catch) p.catch(() => {});
      t.appendChild(v);
    } else {
      const fundo = el('div', 'room-tile__fundo');
      fundo.appendChild(avatar(quem ? quem.skin : 'player'));
      t.appendChild(fundo);
    }
    const nome = el('span', 'room-tile__nome', local ? 'Você' : nomeSeguro(quem && quem.apelido));
    const micLigado = local ? !!R.sala.local.mic : !!(quem && quem.mic);
    if (!micLigado) nome.prepend(I('micOff', { cor: '#ff9aa7' }));
    t.appendChild(nome);
    return t;
  }
  function atualizarTiles() {
    if (!tiles || !R.sala || R.estado !== 'sala') return;
    tiles.querySelectorAll('video').forEach((v) => { v.srcObject = null; v.remove(); });
    tiles.replaceChildren();
    const outro = outroNaSala();
    const eu = { id: DL.Fone.eu(), skin: DL.Avatar ? DL.Avatar.atual() : 'player' };
    if (outro) tiles.appendChild(tile(outro, false));
    else {
      const esp = el('div', 'room-tile room-tile--espera');
      const txt = R.modo === 'codigo' && R.souDono ? 'Esperando alguém entrar com o código' : 'Conectando ' + (R.outro ? nomeSeguro(R.outro.apelido) : '') + '…';
      esp.append(el('span', 'room-tile__pontos'), el('p', '', txt));
      if (R.modo === 'codigo' && R.souDono) esp.appendChild(el('strong', 'room-tile__codigo', R.codigo));
      tiles.appendChild(esp);
    }
    tiles.appendChild(tile(eu, true));
    desenharSalaBotoes();
  }
  function falando(f) {
    if (!tiles) return;
    tiles.querySelectorAll('.room-tile').forEach((t) => {
      const local = t.classList.contains('room-tile--eu');
      t.classList.toggle('is-falando', local ? f.eu : (!!t.dataset.id && f.outro));
    });
  }

  // ---------------- telas ----------------
  function desenhar() {
    telaInicio.hidden = R.estado !== 'parado';
    telaChamada.hidden = !['chamando', 'tocando', 'conectando'].includes(R.estado);
    telaSala.hidden = R.estado !== 'sala';
    telaFim.hidden = R.estado !== 'fim';
    raiz.dataset.estado = R.estado;
    if (R.estado === 'parado') desenharInicio();
    else if (R.estado === 'fim') desenharFim();
    else if (R.estado !== 'sala') desenharChamada();
    if (R.visivel && subtitulo) {
      subtitulo.textContent = { parado: 'Videochamada no jogo', chamando: 'Chamando…', tocando: 'Chamada recebida',
        conectando: 'Conectando…', sala: 'Em chamada', fim: 'Chamada encerrada' }[R.estado];
    }
    atualizarPilula();
  }

  function logo() {
    const c = el('canvas', 'room__logo');
    c.width = 120; c.height = 26;
    const g = c.getContext('2d');
    const F = DL.MapaBrasil && DL.MapaBrasil.fonte;
    // câmera pixelada + nome em fonte de pixels do jogo
    g.fillStyle = '#061015'; g.fillRect(0, 4, 22, 18);
    g.fillStyle = '#56f2b1'; g.fillRect(1, 5, 14, 16); g.fillRect(15, 9, 2, 8); g.fillRect(17, 7, 4, 12);
    g.fillStyle = '#e4fff4'; g.fillRect(3, 7, 3, 2); g.fillRect(3, 9, 1, 2);
    g.fillStyle = '#123a3f'; g.fillRect(5, 11, 6, 6); g.fillStyle = '#8f7be0'; g.fillRect(6, 12, 4, 4);
    if (F) {
      F.textoC(g, 'TRIVENTO', 27, 3, '#e4fff4', '#061015', 1);
      F.textoC(g, 'ROOM', 27, 14, '#56f2b1', '#061015', 1);
    } else {
      g.font = 'bold 9px monospace'; g.fillStyle = '#e4fff4'; g.fillText('TRIVENTO', 27, 11);
      g.fillStyle = '#56f2b1'; g.fillText('ROOM', 27, 22);
    }
    c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Trivento Room');
    return c;
  }

  let erroTexto = '';
  function erroInicio(t) { erroTexto = t; if (R.estado === 'parado') desenharInicio(); else if (R.estado === 'fim') { R.outro = null; mudar('parado'); } }

  function desenharInicio() {
    telaInicio.replaceChildren();
    telaInicio.appendChild(logo());
    if (erroTexto) {
      const e = el('p', 'room-msg is-erro', erroTexto);
      e.setAttribute('role', 'alert');
      telaInicio.appendChild(e);
      erroTexto = '';
    }
    if (!(DL.Perfil && DL.Perfil.atual())) {
      telaInicio.appendChild(el('p', 'room-msg', 'A videochamada é para quem tem cadastro no jogo.'));
      const b = botao('room-botao--verde', 'mais', 'Fazer cadastro');
      b.addEventListener('click', () => {
        if (DL.Celular) DL.Celular.fechar();
        setTimeout(() => { if (DL.Perfil) DL.Perfil.abrirCadastro('Faça seu cadastro para usar a videochamada.'); }, 340);
      });
      telaInicio.appendChild(b);
      return;
    }
    if (!DL.Fone.conectado()) {
      telaInicio.appendChild(el('p', 'room-msg', 'Conectando ao servidor do jogo…'));
      DL.Fone.conectar();
    }

    // ligar para contatos
    const sec = el('section', 'room-sec');
    sec.appendChild(el('h2', '', 'Ligar para um contato'));
    const lista = el('ul', 'room-lista');
    const contatos = DL.Fone.contatos.listar();
    const on = contatos.map((c) => Object.assign({}, c, { p: DL.Fone.pessoa(c.id) })).filter((c) => c.p);
    if (!contatos.length) lista.appendChild(el('li', 'room-vazio', 'Sem contatos ainda. Adicione pessoas que estão online no app Amigos.'));
    else if (!on.length) lista.appendChild(el('li', 'room-vazio', 'Nenhum contato online agora.'));
    for (const c of on) lista.appendChild(linhaContato(c.p));
    sec.appendChild(lista);
    const amigos = botao('room-link', 'mais', 'Abrir Amigos');
    amigos.addEventListener('click', () => DL.Celular && DL.Celular.abrirApp('amigos'));
    sec.appendChild(amigos);
    telaInicio.appendChild(sec);

    // sala com código
    const sc = el('section', 'room-sec');
    sc.appendChild(el('h2', '', 'Sala com código'));
    const criar = botao('room-botao--verde', 'sala', 'Criar sala');
    criar.addEventListener('click', criarSala);
    const form = el('form', 'room-codigo-form');
    const campo = el('input', 'room-campo room-campo--codigo');
    campo.maxLength = 6; campo.autocomplete = 'off'; campo.spellcheck = false;
    campo.placeholder = 'ABC234'; campo.setAttribute('aria-label', 'Código da sala');
    campo.setAttribute('autocapitalize', 'characters');
    campo.addEventListener('input', () => { campo.value = campo.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); });
    const entrar = botao('', 'codigo', 'Entrar');
    entrar.type = 'submit';
    form.append(campo, entrar);
    form.addEventListener('submit', (ev) => { ev.preventDefault(); entrarCodigo(campo.value); });
    sc.append(criar, form);
    telaInicio.appendChild(sc);

    // chamadas perdidas
    const perd = DL.Fone.perdidas.listar();
    if (perd.length) {
      const sp = el('section', 'room-sec');
      const h = el('h2', '', 'Chamadas perdidas');
      const limpar = botao('room-link', 'remover', 'Limpar');
      limpar.addEventListener('click', () => { DL.Fone.perdidas.limpar(); atualizarSelo(); desenharInicio(); });
      const cab = el('div', 'room-sec__cab'); cab.append(h, limpar);
      sp.appendChild(cab);
      const ul = el('ul', 'room-lista');
      for (const p of perd.slice(0, 6)) {
        const li = el('li', 'room-contato is-perdida');
        const hora = new Date(p.t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        const txt = el('div', 'room-contato__txt');
        txt.append(el('strong', '', nomeSeguro(p.apelido)), el('small', '', 'às ' + hora));
        li.append(avatar(p.skin), txt);
        const agora = DL.Fone.pessoa(p.id);
        if (agora && agora.estado === 'livre') {
          const b = botao('room-mini room-mini--verde', 'video', '', 'Ligar de volta para ' + nomeSeguro(p.apelido));
          b.addEventListener('click', () => ligar(agora));
          li.appendChild(b);
        } else li.appendChild(el('small', 'room-contato__estado', agora ? 'ocupado' : 'offline'));
        ul.appendChild(li);
      }
      sp.appendChild(ul);
      telaInicio.appendChild(sp);
    }
  }
  function linhaContato(p) {
    const li = el('li', 'room-contato');
    const txt = el('div', 'room-contato__txt');
    txt.append(el('strong', '', nomeSeguro(p.apelido)), el('small', 'room-contato__estado is-' + p.estado, p.estado === 'chamada' ? 'em chamada' : 'online'));
    li.append(avatar(p.skin), txt);
    const b = botao('room-mini room-mini--verde', 'video', '', 'Videochamada com ' + nomeSeguro(p.apelido));
    b.addEventListener('click', () => ligar(p));
    li.appendChild(b);
    return li;
  }

  function desenharChamada() {
    telaChamada.replaceChildren();
    const o = R.outro;
    const box = el('div', 'room-toque');
    if (o) {
      const a = el('div', 'room-toque__avatar' + (R.estado === 'conectando' ? '' : ' is-pulsando'));
      a.appendChild(avatar(o.skin));
      box.append(a, el('strong', 'room-toque__nome', nomeSeguro(o.apelido)));
    } else {
      box.appendChild(logo());
    }
    const legenda = { chamando: 'Chamando', tocando: 'Chamada de vídeo do Trivento Room', conectando: 'Entrando na sala' }[R.estado];
    const p = el('p', 'room-toque__legenda', legenda);
    if (R.estado !== 'tocando') p.appendChild(el('span', 'room-pontinhos'));
    box.appendChild(p);
    const acoes = el('div', 'room-toque__acoes');
    if (R.estado === 'tocando') {
      const rec = botao('room-redondo room-redondo--vermelho room-redondo--grande', 'desligar', '', 'Recusar');
      const ate = botao('room-redondo room-redondo--verde room-redondo--grande', 'atender', '', 'Atender');
      rec.addEventListener('click', recusar); ate.addEventListener('click', atender);
      const c1 = el('div', 'room-toque__acao'); c1.append(rec, el('span', '', 'Recusar'));
      const c2 = el('div', 'room-toque__acao'); c2.append(ate, el('span', '', 'Atender'));
      acoes.append(c1, c2);
      setTimeout(() => { if (ate.isConnected && R.visivel) ate.focus(); }, 50);
    } else {
      const can = botao('room-redondo room-redondo--vermelho room-redondo--grande', 'desligar', '', 'Cancelar');
      can.addEventListener('click', () => { if (R.estado === 'chamando') cancelarLigacao(); else encerrar('Cancelado.', 'info'); });
      const c1 = el('div', 'room-toque__acao'); c1.append(can, el('span', '', 'Cancelar'));
      acoes.appendChild(c1);
    }
    box.appendChild(acoes);
    telaChamada.appendChild(box);
  }
  function desenharFim() {
    telaFim.replaceChildren();
    const box = el('div', 'room-toque');
    box.append(I(R.fimTipo === 'erro' ? 'aviso' : R.fimTipo === 'perdida' ? 'perdida' : 'desligar'), el('p', 'room-fim__texto', R.fimTexto));
    const v = botao('', null, 'Voltar');
    v.addEventListener('click', () => { R.gen++; limpaTimers(); R.outro = null; mudar('parado'); });
    box.appendChild(v);
    telaFim.appendChild(box);
  }

  // ---------------- pílula, selo e visibilidade ----------------
  function atualizarPilula() {
    const emChamada = ['sala', 'chamando', 'conectando'].includes(R.estado);
    const mostra = emChamada && !naTela();
    pilula.hidden = !mostra;
    if (!mostra) return;
    const t = R.estado === 'sala' ? 'Em chamada · ' + mmss((Date.now() - R.inicio) / 1000) : R.estado === 'chamando' ? 'Chamando…' : 'Conectando…';
    if (pilula._t === t) return;
    pilula._t = t;
    pilula.replaceChildren(I('video'), el('span', '', t));
    pilula.setAttribute('aria-label', t + '. Voltar para a chamada');
  }
  pilula.addEventListener('click', () => {
    if (!abrirNoApp()) avisar('Termine a atividade para voltar à chamada.', 'aviso', 3000);
  });
  function atualizarSelo() {
    const icone = document.querySelector('[data-phone-app="room"] .phone__app-icon');
    if (!icone) return;
    const n = DL.Fone ? DL.Fone.perdidas.listar().length : 0;
    let s = icone.querySelector('.room-selo');
    if (!n) { if (s) s.remove(); return; }
    if (!s) { s = el('b', 'room-selo'); icone.appendChild(s); }
    s.textContent = n > 9 ? '9+' : String(n);
  }

  function ajustarTamanho() {
    const deitado = window.innerWidth > window.innerHeight && window.innerHeight < 620;
    overlay.classList.toggle('is-deitado', R.visivel && deitado);
  }
  window.addEventListener('resize', ajustarTamanho);

  function mostrar() {
    R.visivel = true;
    raiz.hidden = false;
    overlay.classList.add('is-room');
    ajustarTamanho();
    desenhar();
    if (R.estado === 'sala') { atualizarTiles(); desenharYt(); }
  }
  function esconder() {
    R.visivel = false;
    raiz.hidden = true;
    overlay.classList.remove('is-room', 'is-deitado');
    atualizarPilula();
  }

  // ---------------- ligações do DL.Fone ----------------
  function ligarFone() {
    if (!DL.Fone) return;
    DL.Fone.on('chamada', aoReceber);
    DL.Fone.on('resposta', aoResponder);
    DL.Fone.on('cancelada', aoCancelar);
    DL.Fone.on('atendidaAqui', (r) => {
      if (R.estado === 'tocando' && tocandoInfo && r.id === tocandoInfo.id) { tirarAviso(); R.gen++; limpaTimers(); R.outro = null; mudar('parado'); }
    });
    DL.Fone.on('online', () => {
      if (R.visivel && R.estado === 'parado' && !telaInicio.contains(document.activeElement)) desenharInicio();
      // quem eu chamo saiu do jogo enquanto tocava
      if (R.estado === 'chamando' && R.outro && !DL.Fone.pessoa(R.outro.id)) {
        if (R.chamadaId) DL.Fone.cancelar(R.chamadaId, R.outro.id, false);
        encerrar(nomeSeguro(R.outro.apelido) + ' ficou offline.', 'info');
      }
      if (R.estado === 'tocando' && R.outro && !DL.Fone.pessoa(R.outro.id)) perdeu();
    });
    DL.Fone.on('conexao', (on) => {
      if (!on && R.estado === 'chamando') encerrar('Sua conexão caiu. Confira a internet.', 'erro');
      if (R.visivel && R.estado === 'parado') desenharInicio();
    });
    DL.Fone.on('perdidas', atualizarSelo);
  }
  ligarFone();
  setTimeout(atualizarSelo, 1500);
  window.addEventListener('offline', () => { if (R.estado === 'sala') barraStatus('Sem internet. Tentando voltar…', 'aviso'); });
  window.addEventListener('pagehide', () => {
    if (R.estado === 'chamando' && R.chamadaId && R.outro) DL.Fone.cancelar(R.chamadaId, R.outro.id, true);
    if (R.estado === 'tocando' && tocandoInfo) DL.Fone.responder(tocandoInfo.id, tocandoInfo.de, 'recusar');
    desligarMidia();
  });

  DL.Room = { mostrar, esconder, ligar, estado: () => R.estado, _R: R };
})();
