/* Trivento Experience — o DataLab como laboratório das Tasks de ADS.
   • Na Sala 1 (ADS) da faculdade há um portal no chão, no fundo do corredor (2,17): "E · Ir para o DataLab".
     Ele teletransporta o jogador para a sala do DataLab (o mapa 'datalab', já existente).
   • Lá, cada mesa com 2 monitores é uma estação de task. A missão do rack (servidor + switch + cabo + terminal)
     é a Task 1; as outras se registram aqui:
       DL.DataLabADS.registrar({ id, mesa, titulo, rotulo, abrir(game), progresso() → { feitas, total } })
       DL.DataLabADS.atualizar()   // quando o progresso muda (redesenha a lista na caixa da missão)
     mesas: 'MESA-01' (6,1) · 'MESA-02' (8,1) · 'MESA-03' (4,5) · 'MESA-04' (6,5); 'MESA-NOC' segue sendo o monitoramento.
   • Quem veio pelo portal volta pela porta verde do DataLab para a Sala 1 (em vez de ir para o site do DataLab).
   Carregado depois de datalab-saida.js e de faculdade-salas.js; as tasks carregam depois deste arquivo. */
(function () {
  'use strict';
  const DL = window.DL, T = DL.T;
  const lab = DL.MAPS && DL.MAPS.datalab, sala = DL.MAPS && DL.MAPS['faculdade-sala1'], game = DL.game;
  if (!lab || !game) return;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KEY_VEIO = 'trivento-datalab-veio-ads', KEY_RACK = 'trivento-datalab-rack-ok';
  const PORTAL = [2, 17];                 // tile do portal na Sala 1
  const VOLTA = [2, 16];                  // onde o jogador aparece ao voltar (logo acima do portal)
  const MESAS = ['MESA-01', 'MESA-02', 'MESA-03', 'MESA-04'];
  // os nomes da API são as estações 1 a 4; no mapa (datalab-sala.js) a MESA-NOC é a 1ª mesa, então os ids reais andam um
  const NO_MAPA = { 'MESA-01': 'MESA-02', 'MESA-02': 'MESA-03', 'MESA-03': 'MESA-04', 'MESA-04': 'MESA-05' };
  const ler = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* modo privado */ } };
  const apagar = (k) => { try { localStorage.removeItem(k); } catch (e) { /* ok */ } };
  const lerSessao = (k) => { try { return sessionStorage.getItem(k) === '1'; } catch (e) { return false; } };
  const gravarSessao = (k, on) => { try { if (on) sessionStorage.setItem(k, '1'); else sessionStorage.removeItem(k); } catch (e) { /* ok */ } };
  let veioMem = lerSessao(KEY_VEIO) || ler(KEY_VEIO) === '1';
  let voltandoSala = false;
  const marcarVeio = (on) => {
    veioMem = !!on;
    gravarSessao(KEY_VEIO, !!on);
    if (on) gravar(KEY_VEIO, '1'); else apagar(KEY_VEIO);
  };
  const veio = () => veioMem || lerSessao(KEY_VEIO) || ler(KEY_VEIO) === '1';

  /* ------------------------------------------------------------------ */
  /* As tasks                                                            */
  /* ------------------------------------------------------------------ */
  const rackFeito = () => ler(KEY_RACK) === '1' || !!(document.getElementById('mission') || { classList: { contains: () => false } }).classList.contains('is-done');
  const tasks = [{
    id: 'datalab_rack', mesa: 'RACK-01', titulo: 'Servidor no rack', rotulo: null, fixa: true,
    progresso: () => ({ feitas: rackFeito() ? 1 : 0, total: 1 }),
  }];
  const porMesa = {};

  function registrar(t) {
    if (!t || !t.id || typeof t.abrir !== 'function') throw new Error('DataLabADS.registrar: precisa de id e abrir(game)');
    if (!t.mesa || MESAS.indexOf(t.mesa) < 0) throw new Error('DataLabADS.registrar: mesa inválida para ' + t.id + ' (use ' + MESAS.join(', ') + ')');
    const dono = porMesa[NO_MAPA[t.mesa]];
    if (dono && dono.id !== t.id) throw new Error('DataLabADS.registrar: a ' + t.mesa + ' já é da task ' + dono.id);
    const i = tasks.findIndex((x) => x.id === t.id);
    if (i >= 0) tasks[i] = t; else tasks.push(t);
    porMesa[NO_MAPA[t.mesa]] = t;
    atualizar();
    return t;
  }

  /* ------------------------------------------------------------------ */
  /* A lista na caixa da missão (só no DataLab)                          */
  /* ------------------------------------------------------------------ */
  function prog(t) {
    try { const p = t.progresso ? t.progresso() : null; return p && p.total ? p : { feitas: 0, total: 1 }; } catch (e) { return { feitas: 0, total: 1 }; }
  }
  function atualizar() {
    if (rackFeito()) gravar(KEY_RACK, '1');
    const box = document.getElementById('dlAds');
    if (!box) return;
    const ps = tasks.map(prog), ok = ps.filter((p) => p.feitas >= p.total).length;
    box.innerHTML = '<h2>Tasks de ADS <b>' + ok + '/' + tasks.length + '</b></h2><ol>' + tasks.map((t, i) => {
      const p = ps[i], feita = p.feitas >= p.total;
      const onde = t.fixa ? 'rack' : t.mesa.replace('MESA-', 'mesa ');
      return '<li class="' + (feita ? 'is-done' : '') + '"><span>' + esc(t.titulo) + '</span><em>' + (p.total > 1 ? p.feitas + '/' + p.total : feita ? '✓' : onde) + '</em></li>';
    }).join('') + '</ol>';
  }
  function montarLista() {
    const m = document.getElementById('mission');
    if (!m || document.getElementById('dlAds')) return atualizar();
    m.insertAdjacentHTML('beforeend', '<div id="dlAds" class="dl-ads" aria-live="polite"></div>');
    atualizar();
  }
  function tirarLista() { const b = document.getElementById('dlAds'); if (b) b.remove(); }

  /* ------------------------------------------------------------------ */
  /* DataLab: as mesas abrem as tasks; a porta verde volta para a Sala 1  */
  /* ------------------------------------------------------------------ */
  const enter = lab.enter, leave = lab.leave, rotulo = lab.useLabel, usar = lab.use, upd = lab.update;
  let marca = 0;
  lab.enter = function (g) {
    const r = enter ? enter.apply(this, arguments) : undefined;
    for (const id of MESAS) { const m = g.world.byId[NO_MAPA[id]]; if (m) m.useDist = 30; }
    montarLista();
    if (veio()) setTimeout(() => g.toast('DataLab · Tasks de ADS: vá até as mesas com monitores (E).', 'ok'), 700);
    return r;
  };
  lab.leave = function () {
    tirarLista();
    const r = leave ? leave.apply(this, arguments) : undefined;
    if (voltandoSala) {
      voltandoSala = false;
      if (DL.Rua && DL.Rua.st) DL.Rua.st.doLab = false;
    }
    return r;
  };
  lab.update = function (g, dt) {
    const r = upd ? upd.apply(this, arguments) : undefined;
    // a missão do rack não avisa ninguém quando termina: confere de vez em quando
    marca += dt;
    if (marca > 1) { marca = 0; if (!ler(KEY_RACK) && rackFeito()) atualizar(); }
    return r;
  };
  lab.useLabel = function (g, e) {
    const t = e && porMesa[e.id];
    if (t) return t.rotulo || ('Task de ADS · ' + t.titulo);
    if (e && e.id === 'PORTA-RUA' && veio()) return 'Voltar para a sala de ADS';
    return rotulo.call(this, g, e);
  };
  lab.use = function (g, e) {
    const t = e && porMesa[e.id];
    if (t) { if (DL.sfx) DL.sfx.blip(); return t.abrir(g); }
    return usar.call(this, g, e);
  };
  // datalab-saida.js troca a ida para a rua pelo site do DataLab; quem veio da Sala 1 volta para ela
  const goTo = game.goTo;
  game.goTo = function (id, spawn) {
    if (id === 'datalab' && this.map === (DL.MAPS && DL.MAPS.rua)) {
      marcarVeio(false);
    }
    if (this.map === lab && id === 'rua' && veio()) {
      if (this.fade && this.fade.id) return;
      voltandoSala = true;
      marcarVeio(false);
      if (DL.Rua && DL.Rua.st) DL.Rua.st.doLab = false;
      if (DL.sfx) DL.sfx.door();
      return goTo.call(this, 'faculdade-sala1', VOLTA);
    }
    return goTo.call(this, id, spawn);
  };

  /* ------------------------------------------------------------------ */
  /* Sala 1 (ADS): o portal no chão                                       */
  /* ------------------------------------------------------------------ */
  function desenharPortal(g, sc, e, t) {
    const K = DL.isoKit, x = e.px + 1, y = e.py + 1, tt = t || 0;
    K.isoT(g, sc);
    K.box(g, x, y, x + 14, y + 14, 0, 2, { s: '#0b5a3c', e: '#073e2b', t: '#123c33' });
    const pulso = 0.5 + 0.5 * Math.sin(tt * 3);
    K.box(g, x + 2, y + 2, x + 12, y + 12, 2, 2.6, { s: '#3dffa2', e: '#2ad08a', t: 'rgba(61,255,162,' + (0.55 + 0.35 * pulso).toFixed(2) + ')' });
    // a coluna de luz (holograma) sobe e some
    g.save();
    g.globalAlpha = 0.16 + 0.12 * pulso;
    K.box(g, x + 3, y + 3, x + 11, y + 11, 3, 34, { s: '#7ee0a1', e: '#46c8ff', t: 'rgba(126,224,161,0.0)' });
    g.restore();
    // faíscas subindo
    for (let i = 0; i < 4; i++) {
      const k = (tt * 0.6 + i / 4) % 1, a = i * 1.7 + tt;
      const px = x + 7 + Math.cos(a) * 4, py = y + 7 + Math.sin(a) * 4, z = 3 + k * 30;
      g.fillStyle = 'rgba(126,224,161,' + (1 - k).toFixed(2) + ')';
      g.fillRect(px - py, (px + py) / 2 - z, 1, 1);
    }
    return null;
  }
  if (sala) {
    sala.items.push({ id: 'ADS-PORTAL-DATALAB', kind: 'datalab-portal', tx: PORTAL[0], ty: PORTAL[1], solid: false, isoH: 34,
      isoRect: [PORTAL[0] * T, PORTAL[1] * T, PORTAL[0] * T + T, PORTAL[1] * T + T], drawIso: desenharPortal,
      ponto: [PORTAL[0] * T + 8, PORTAL[1] * T + 8] });
    const sUse = sala.use, sLabel = sala.useLabel;
    sala.useLabel = function (g, e) { return e && e.id === 'ADS-PORTAL-DATALAB' ? 'Ir para o DataLab · Tasks de ADS' : sLabel.call(this, g, e); };
    sala.use = function (g, e) {
      if (!e || e.id !== 'ADS-PORTAL-DATALAB') return sUse.call(this, g, e);
      if (g.fade && g.fade.id) return;
      marcarVeio(true);
      if (DL.sfx) DL.sfx.door();
      g.toast('Teletransportando para o DataLab…', 'ok');
      return g.goTo('datalab');
    };
  }

  DL.DataLabADS = { registrar, atualizar, tasks: () => tasks.slice(), veio, MESAS: MESAS.slice(), NO_MAPA: Object.assign({}, NO_MAPA), PORTAL, VOLTA };
})();
