/* Trivento Experience — pilotar o avião INCLINANDO O CELULAR (giroscópio / sensor de orientação).

   Quem usa: o voo do cockpit (assets/js/maps/cockpit.js) e o app Configurações (Avião → Calibrar).
     DL.GiroAviao.pedir()      → Promise 'ok' | 'negado' | 'sem'   (chamar DENTRO do toque: o iPhone exige)
     DL.GiroAviao.ligar()      começa a ler o sensor           DL.GiroAviao.desligar()  para de ler
     DL.GiroAviao.esperaDados(ms) → Promise true/false: chegou leitura de verdade nesse tempo?
     DL.GiroAviao.calibrar()   o jeito que o jogador está segurando agora vira o "reto" (fica guardado)
     DL.GiroAviao.ler()        → { x, y } de -1 a 1   (x: virar, direita +; y: puxar, o nariz sobe +)
     DL.GiroAviao.idade()      ms desde a última leitura (para perceber que o sensor parou)

   Como a inclinação vira comando (não depende da bússola, só da gravidade):
     - o "para cima" do mundo é calculado no sistema do aparelho a partir de beta/gama e girado conforme
       a tela (screen.orientation.angle: em pé, deitado para um lado ou para o outro);
     - VIRAR = girar o celular como um volante (o ângulo do "para cima" no plano da tela);
     - PUXAR = inclinar o topo do celular para você (a tela olha mais para cima) → o nariz sobe;
     - zona morta no meio, suavização (sem tremedeira) e limite de ângulo (30° vira tudo, 22° puxa tudo). */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});
  const CHAVE = 'venti-giro-neutro';
  const MAX_VIRA = 30, MAX_PUXA = 22, MORTA = 0.08, SUAVE = 0.09; // graus, graus, fração, segundos (suavização)
  const rad = Math.PI / 180;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  let ouvindo = false, ultima = 0, cru = null;           // cru: { vira, puxa } em graus, da última leitura
  let filtro = { x: 0, y: 0 }, alvo = { x: 0, y: 0 }, lido = 0;
  let neutro = (() => { try { const n = JSON.parse(localStorage.getItem(CHAVE)); if (n && isFinite(n.vira) && isFinite(n.puxa)) return n; } catch (e) { /* sem */ } return null; })();

  function anguloTela() {
    const o = screen.orientation;
    if (o && typeof o.angle === 'number') return o.angle;
    return typeof window.orientation === 'number' ? window.orientation : 0;
  }
  // beta/gama (graus) + ângulo da tela → { vira, puxa } em graus
  function converte(beta, gama, angulo) {
    const b = beta * rad, g = gama * rad;
    const ux = -Math.cos(b) * Math.sin(g), uy = Math.sin(b), uz = Math.cos(b) * Math.cos(g); // o "para cima" no aparelho
    const t = (angulo || 0) * rad;
    const sx = ux * Math.cos(t) - uy * Math.sin(t), sy = ux * Math.sin(t) + uy * Math.cos(t); // no plano da tela
    return { vira: Math.atan2(-sx, sy) / rad, puxa: Math.asin(clamp(uz, -1, 1)) / rad };
  }
  function aoMudar(ev) {
    if (ev.beta == null || ev.gamma == null) return;
    cru = converte(ev.beta, ev.gamma, anguloTela());
    ultima = performance.now();
    alvo = comando();
  }
  // a suavização é por TEMPO (igual com 10 ou 60 leituras por segundo): o comando persegue o alvo
  function suaviza() {
    const agora = performance.now(), dt = lido ? Math.min(0.1, (agora - lido) / 1000) : 0;
    lido = agora;
    const k = 1 - Math.exp(-dt / SUAVE);
    filtro.x += (alvo.x - filtro.x) * k;
    filtro.y += (alvo.y - filtro.y) * k;
    return { x: filtro.x, y: filtro.y };
  }
  // a diferença para o "reto" (com a volta de ±180° no volante), com zona morta e limite
  function comando() {
    if (!cru) return { x: 0, y: 0 };
    const n = neutro || { vira: 0, puxa: cru.puxa };
    let dv = cru.vira - n.vira;
    if (dv > 180) dv -= 360; else if (dv < -180) dv += 360;
    return { x: curva(dv / MAX_VIRA), y: curva((cru.puxa - n.puxa) / MAX_PUXA) };
  }
  function curva(v) {
    v = clamp(v, -1, 1);
    const a = Math.abs(v);
    return a <= MORTA ? 0 : Math.sign(v) * (a - MORTA) / (1 - MORTA);
  }

  function suportado() { return typeof window.DeviceOrientationEvent !== 'undefined'; }
  // o pedido de permissão (iPhone/iPad 13+); nos outros, não precisa pedir
  function pedir() {
    if (!suportado()) return Promise.resolve('sem');
    const D = window.DeviceOrientationEvent;
    if (typeof D.requestPermission !== 'function') return Promise.resolve('ok');
    try {
      return D.requestPermission().then((r) => (r === 'granted' ? 'ok' : 'negado'), () => 'negado');
    } catch (e) { return Promise.resolve('negado'); }
  }
  function ligar() {
    if (ouvindo || !suportado()) return;
    ouvindo = true; filtro = { x: 0, y: 0 }; alvo = { x: 0, y: 0 }; lido = 0;
    window.addEventListener('deviceorientation', aoMudar);
  }
  function desligar() {
    if (!ouvindo) return;
    ouvindo = false; filtro = { x: 0, y: 0 }; alvo = { x: 0, y: 0 };
    window.removeEventListener('deviceorientation', aoMudar);
  }
  // chegou leitura de verdade em até ms? (muitos computadores e alguns celulares não mandam nada)
  function esperaDados(ms) {
    const desde = performance.now();
    return new Promise((ok) => {
      const olha = () => {
        if (ultima > desde && cru) return ok(true);
        if (performance.now() - desde >= ms) return ok(false);
        setTimeout(olha, 60);
      };
      olha();
    });
  }
  function calibrar() {
    if (!cru) return false;
    neutro = { vira: cru.vira, puxa: cru.puxa };
    filtro = { x: 0, y: 0 }; alvo = { x: 0, y: 0 };
    try { localStorage.setItem(CHAVE, JSON.stringify(neutro)); } catch (e) { /* sem espaço */ }
    return true;
  }

  DL.GiroAviao = {
    suportado, pedir, ligar, desligar, esperaDados, calibrar,
    ler: () => (ouvindo ? suaviza() : { x: 0, y: 0 }),
    idade: () => (ultima ? performance.now() - ultima : Infinity),
    ligado: () => ouvindo,
    calibrado: () => !!neutro,
    // (para os testes)
    _converte: converte, _curva: curva, MAX_VIRA, MAX_PUXA,
  };
})();
