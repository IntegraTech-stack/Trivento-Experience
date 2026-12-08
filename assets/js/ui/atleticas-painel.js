/* Painel do Espaço das Atléticas (abre com E na barraca ou num bandeirão da Praça Jovem: maps/praca-atleticas.js).
   Lista as atléticas, mostra o bandeirão e a camisa de cada uma, filia o jogador e deixa vestir/tirar a camisa.
   Os dados e a gravação ficam em atleticas.js (DL.Atleticas). */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  const A = () => DL.Atleticas;
  let raiz, corpo, status, fecharBtn, focoAntes = null, jogoAntes = null, aberto = false;
  let vista = { tipo: 'lista', id: null, confirmar: null, nova: false };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const apelido = () => { const p = DL.Perfil && DL.Perfil.atual ? DL.Perfil.atual() : null; return (p && (p.apelido || p.nome)) || ''; };
  function online(id) { const n = A().online()[id] || 0; return !n ? 'ninguém online agora' : n === 1 ? '1 filiado online agora' : n + ' filiados online agora'; }

  function montar() {
    if (raiz) return;
    raiz = document.createElement('div');
    raiz.className = 'atl';
    raiz.hidden = true;
    raiz.setAttribute('role', 'dialog');
    raiz.setAttribute('aria-modal', 'true');
    raiz.setAttribute('aria-labelledby', 'atlTitulo');
    raiz.innerHTML = '<section class="atl__card">' +
      '<button class="atl__fechar" type="button" aria-label="Fechar o espaço das atléticas">X</button>' +
      '<header class="atl__topo"><h2 id="atlTitulo">Espaço das Atléticas</h2>' +
      '<p>Escolha seu clã: filie-se, ganhe a camisa oficial e represente sua atlética na praça.</p></header>' +
      '<div class="atl__corpo"></div><p class="atl__status" role="status" aria-live="polite"></p></section>';
    document.body.appendChild(raiz);
    corpo = raiz.querySelector('.atl__corpo');
    status = raiz.querySelector('.atl__status');
    fecharBtn = raiz.querySelector('.atl__fechar');
    fecharBtn.addEventListener('click', fechar);
    raiz.addEventListener('click', (ev) => {
      if (ev.target === raiz) return fechar();
      const b = ev.target.closest && ev.target.closest('[data-acao]');
      if (b && !b.disabled) acao(b.getAttribute('data-acao'), b.getAttribute('data-id'));
    });
    window.addEventListener('keydown', (ev) => {
      if (!aberto) return;
      if (ev.key === 'Escape') { ev.preventDefault(); if (vista.tipo === 'detalhe' && !vista.nova) mostrar({ tipo: 'lista' }); else fechar(); }
      else if (ev.key === 'Tab') prenderFoco(ev);
      ev.stopImmediatePropagation();
    }, true);
    window.addEventListener('keyup', (ev) => { if (aberto) ev.stopImmediatePropagation(); }, true);
    const R = DL.Online && DL.Online.Realtime;
    if (R && R.on) for (const ev of ['entrou', 'saiu', 'atualizou']) R.on(ev, () => { if (aberto) desenharContagens(); });
  }
  function prenderFoco(ev) {
    const f = Array.from(raiz.querySelectorAll('button:not([disabled])')).filter((b) => b.offsetParent !== null || b === fecharBtn);
    if (!f.length) return;
    const i = f.indexOf(document.activeElement);
    ev.preventDefault();
    f[(i + (ev.shiftKey ? -1 : 1) + f.length) % f.length].focus();
  }

  /* desenhos (canvas em pixel, ampliados pelo CSS) */
  function bandeira(cv, id) {
    const g = cv.getContext && cv.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, cv.width, cv.height);
    A().arte.bandeira(g, id, 0, 0, cv.width, cv.height - 2);
  }
  function pintarCanvases() {
    const eu = A().atual();
    for (const cv of corpo.querySelectorAll('canvas[data-bandeira]')) bandeira(cv, cv.getAttribute('data-bandeira'));
    for (const cv of corpo.querySelectorAll('canvas[data-camisa]')) {
      A().arte.desenharCamisa(cv, cv.getAttribute('data-camisa'), { lado: cv.getAttribute('data-lado'), apelido: apelido(), numero: eu.numero });
    }
  }
  function desenharContagens() {
    for (const el of corpo.querySelectorAll('[data-online]')) el.textContent = online(el.getAttribute('data-online'));
  }

  /* as vistas */
  function cartao(a, eu) {
    const minha = eu.atletica === a.id;
    return '<li><button type="button" class="atl__item' + (minha ? ' is-minha' : '') + '" data-acao="ver" data-id="' + a.id + '" style="--atl-a:' + a.cores.fundo + ';--atl-b:' + a.cores.borda + '">' +
      '<canvas width="23" height="29" data-bandeira="' + a.id + '" aria-hidden="true"></canvas>' +
      '<span class="atl__item-nome">' + esc(a.completo) + '</span>' +
      '<span class="atl__item-mascote">Mascote: ' + esc(a.mascote) + '</span>' +
      '<span class="atl__item-online" data-online="' + a.id + '"></span>' +
      (minha ? '<span class="atl__selo">Sua atlética</span>' : '') + '</button></li>';
  }
  function htmlLista() {
    const eu = A().atual(), minha = A().get(eu.atletica);
    let h = '';
    if (minha) {
      h += '<div class="atl__minha" style="--atl-a:' + minha.cores.fundo + ';--atl-b:' + minha.cores.borda + '">' +
        '<canvas width="40" height="40" data-camisa="' + minha.id + '" data-lado="frente" aria-hidden="true"></canvas>' +
        '<div><strong>Você é da ' + esc(minha.completo) + '</strong><span>Camisa nº ' + eu.numero + (eu.camisa ? ' · vestindo' : ' · guardada') + '</span></div>' +
        '<button type="button" class="atl__btn" data-acao="ver" data-id="' + minha.id + '">Abrir</button></div>';
    }
    h += '<ul class="atl__lista">' + A().lista().map((a) => cartao(a, eu)).join('') + '</ul>';
    h += '<p class="atl__nota">Atléticas fictícias, só para teste. As atléticas reais entram em breve.</p>';
    return h;
  }
  function htmlDetalhe(id) {
    const a = A().get(id), eu = A().atual(), minha = A().get(eu.atletica), sou = eu.atletica === a.id;
    let h = '<div class="atl__detalhe" style="--atl-a:' + a.cores.fundo + ';--atl-b:' + a.cores.borda + '">';
    if (vista.nova) h += '<p class="atl__festa">Bem-vindo(a) à ' + esc(a.completo) + '! Você ganhou a camisa oficial.</p>';
    h += '<div class="atl__vitrine"><canvas class="atl__bandeirao" width="23" height="29" data-bandeira="' + a.id + '" role="img" aria-label="Bandeirão da ' + esc(a.completo) + '"></canvas>' +
      '<div class="atl__camisas"><figure><canvas width="40" height="40" data-camisa="' + a.id + '" data-lado="frente" role="img" aria-label="Camisa da ' + esc(a.nome) + ' de frente"></canvas><figcaption>Frente</figcaption></figure>' +
      '<figure><canvas width="40" height="40" data-camisa="' + a.id + '" data-lado="costas" role="img" aria-label="Camisa da ' + esc(a.nome) + ' de costas, número ' + eu.numero + '"></canvas><figcaption>Costas · nº ' + eu.numero + '</figcaption></figure></div></div>' +
      '<h3>' + esc(a.completo) + '</h3><p class="atl__lema">“' + esc(a.lema) + '”</p>' +
      '<p class="atl__info">Mascote: ' + esc(a.mascote) + ' · <span data-online="' + a.id + '"></span></p>';
    h += '<div class="atl__acoes">';
    if (vista.confirmar === 'trocar') {
      h += '<p class="atl__aviso">Você vai sair da ' + esc(minha.completo) + ' e entrar na ' + esc(a.completo) + '. A camisa da ' + esc(minha.nome) + ' volta para a barraca.</p>' +
        '<button type="button" class="atl__btn atl__btn--forte" data-acao="filiar" data-id="' + a.id + '">Confirmar a troca</button>' +
        '<button type="button" class="atl__btn" data-acao="cancelar" data-id="' + a.id + '">Cancelar</button>';
    } else if (vista.confirmar === 'sair') {
      h += '<p class="atl__aviso">Sair da ' + esc(a.completo) + '? A camisa volta para a barraca. Dá para se filiar de novo depois.</p>' +
        '<button type="button" class="atl__btn atl__btn--forte" data-acao="sair">Sair da atlética</button>' +
        '<button type="button" class="atl__btn" data-acao="cancelar" data-id="' + a.id + '">Cancelar</button>';
    } else if (sou) {
      const vestir = (forte) => '<button type="button" class="atl__btn' + (forte ? ' atl__btn--forte' : '') + '" data-acao="vestir" data-sim="' + (eu.camisa ? '0' : '1') + '">' + (eu.camisa ? 'Tirar a camisa' : 'Vestir a camisa') + '</button>';
      // logo depois de se filiar o convite é ir mostrar a camisa; depois, o principal é vestir ou guardar
      h += vista.nova ? '<button type="button" class="atl__btn atl__btn--forte" data-acao="fechar">Ir para a praça</button>' + vestir(false)
        : vestir(true) + '<button type="button" class="atl__btn" data-acao="lista">Ver as outras</button><button type="button" class="atl__btn atl__btn--leve" data-acao="pedir-sair" data-id="' + a.id + '">Sair da atlética</button>';
    } else if (minha) {
      h += '<button type="button" class="atl__btn atl__btn--forte" data-acao="pedir-troca" data-id="' + a.id + '">Trocar para a ' + esc(a.nome) + '</button>' +
        '<button type="button" class="atl__btn" data-acao="lista">Voltar</button>';
    } else {
      h += '<button type="button" class="atl__btn atl__btn--forte" data-acao="filiar" data-id="' + a.id + '">Filiar-se à ' + esc(a.nome) + '</button>' +
        '<button type="button" class="atl__btn" data-acao="lista">Voltar</button>';
    }
    return h + '</div></div>';
  }
  function mostrar(v) {
    vista = Object.assign({ tipo: 'lista', id: null, confirmar: null, nova: false }, v);
    corpo.innerHTML = vista.tipo === 'detalhe' && A().get(vista.id) ? htmlDetalhe(vista.id) : htmlLista();
    raiz.classList.toggle('is-detalhe', vista.tipo === 'detalhe');
    pintarCanvases();
    desenharContagens();
    const alvo = corpo.querySelector('.atl__btn--forte') || corpo.querySelector('button');
    if (alvo) alvo.focus(); else fecharBtn.focus();
  }

  /* o que os botões fazem */
  function erro(e) {
    console.warn('[Atleticas]', e);
    status.textContent = 'Não deu para salvar na sua conta agora. A escolha ficou guardada neste aparelho.';
  }
  function acao(tipo, id) {
    status.textContent = '';
    const at = A();
    if (tipo === 'ver') return mostrar({ tipo: 'detalhe', id });
    if (tipo === 'lista') return mostrar({ tipo: 'lista' });
    if (tipo === 'fechar') return fechar();
    if (tipo === 'cancelar') return mostrar({ tipo: 'detalhe', id });
    if (tipo === 'pedir-troca') return mostrar({ tipo: 'detalhe', id, confirmar: 'trocar' });
    if (tipo === 'pedir-sair') return mostrar({ tipo: 'detalhe', id, confirmar: 'sair' });
    if (tipo === 'filiar') {
      const p = at.filiar(id);
      mostrar({ tipo: 'detalhe', id, nova: true });
      if (DL.PracaAtleticas) DL.PracaAtleticas.festa(id);
      if (DL.sfx && DL.sfx.blip) DL.sfx.blip();
      p.catch(erro);
      return;
    }
    if (tipo === 'vestir') {
      const b = corpo.querySelector('[data-acao="vestir"]'), sim = b && b.getAttribute('data-sim') === '1';
      const p = at.vestirCamisa(sim);
      mostrar({ tipo: 'detalhe', id: at.atual().atletica, nova: vista.nova });
      status.textContent = sim ? 'Camisa vestida!' : 'Camisa guardada.';
      p.catch(erro);
      return;
    }
    if (tipo === 'sair') {
      const p = at.sair();
      mostrar({ tipo: 'lista' });
      status.textContent = 'Você saiu da atlética.';
      p.catch(erro);
    }
  }

  function fechar() {
    if (!aberto) return;
    aberto = false;
    raiz.hidden = true;
    raiz.classList.remove('is-open');
    if (jogoAntes && DL.game === jogoAntes) { jogoAntes.locked = false; if (jogoAntes.keys) jogoAntes.keys.clear(); }
    jogoAntes = null;
    if (focoAntes && focoAntes.isConnected && focoAntes.focus) focoAntes.focus();
  }
  function abrir(op) {
    if (!A() || aberto) return;
    montar();
    op = op || {};
    focoAntes = document.activeElement;
    jogoAntes = DL.game || null;
    if (jogoAntes) { jogoAntes.locked = true; if (jogoAntes.keys) jogoAntes.keys.clear(); }
    aberto = true;
    raiz.hidden = false;
    raiz.classList.add('is-open');
    status.textContent = '';
    const foco = A().get(op.foco) ? op.foco : null, eu = A().atual();
    // na mesa: quem já é filiado vê a própria atlética; nos bandeirões, a daquele pano
    mostrar(foco ? { tipo: 'detalhe', id: foco } : eu.atletica ? { tipo: 'detalhe', id: eu.atletica } : { tipo: 'lista' });
  }
  DL.AtleticasPainel = { abrir, fechar, get aberto() { return aberto; } };
})();
