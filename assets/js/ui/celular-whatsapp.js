/* Trivento Experience — o app WHATSAPP do celular do jogo (o contato real das faculdades).

   Os contatos vêm de data/contatos.js (DL.Contatos): o número não aparece em mais nenhum lugar do código.
   celular-apps.js registra o app e o ícone e chama DL.CelWhats.montar(view, ctx) quando ele abre.

     tela 1, a lista: o logo da Trivento, o nome da faculdade, a unidade e o número de cada contato
     tela 2, a conversa: o cabeçalho verde (logo, nome, "online"), o "digitando..." e o balão da faculdade,
             e o botão "Abrir no WhatsApp" (https://wa.me/... com a mensagem pronta, numa nova aba)
   O "‹" do celular volta da conversa para a lista (e da lista para o menu); Esc fecha o celular. */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});
  const BOAS_VINDAS = 'Olá! 👋 Quer saber mais sobre os cursos da Trivento Educação? Fale com a gente!';

  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  // o logo da Trivento em pixel art (o mesmo do crachá), num canvas pequeno ampliado sem suavizar
  function logo(px) {
    const c = el('canvas', 'cw__logo'); c.width = c.height = 23; c.setAttribute('aria-hidden', 'true');
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    if (DL.Credencial && DL.Credencial.logo) DL.Credencial.logo(g, 11, 11, 10, '#ffffff');
    else { g.fillStyle = '#fe0178'; g.beginPath(); g.arc(11.5, 11.5, 11, 0, Math.PI * 2); g.fill(); }
    c.style.width = c.style.height = px + 'px';
    return c;
  }
  // o ícone da tela inicial (16 × 16, em pixel): o balão de conversa verde com o telefone branco
  function icone() {
    const r = (x, y, w, h, f) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + f + '"/>';
    const borda = '#0a3d22', verde = '#25d366', claro = '#5fe892';
    return '<svg viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges" class="cw__icone">' +
      // o contorno escuro do balão, com a pontinha embaixo à esquerda
      r(5, 1, 6, 1, borda) + r(3, 2, 10, 1, borda) + r(2, 3, 12, 1, borda) + r(1, 4, 14, 7, borda) + r(2, 11, 12, 1, borda) + r(3, 12, 10, 1, borda) + r(5, 13, 6, 1, borda) +
      r(1, 12, 3, 1, borda) + r(0, 13, 3, 2, borda) +
      // o balão verde (com o brilho em cima à esquerda) e a pontinha
      r(5, 2, 6, 1, verde) + r(3, 3, 10, 1, verde) + r(2, 4, 12, 7, verde) + r(3, 11, 10, 1, verde) + r(5, 12, 6, 1, verde) + r(1, 13, 2, 1, verde) + r(2, 12, 2, 1, verde) +
      r(4, 3, 3, 1, claro) + r(3, 4, 1, 2, claro) +
      // o telefone branco (o fone deitado na diagonal)
      r(5, 5, 2, 2, '#ffffff') + r(5, 7, 1, 1, '#ffffff') + r(6, 8, 1, 1, '#ffffff') + r(7, 9, 1, 1, '#ffffff') + r(8, 9, 1, 1, '#ffffff') + r(9, 9, 2, 2, '#ffffff') + r(6, 7, 1, 1, '#ffffff') +
      '</svg>';
  }
  const hora = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  function montar(view, ctx) {
    const back = document.getElementById('phoneBack');
    let tela = 'lista', timer = 0;
    const lista = () => {
      clearTimeout(timer);
      tela = 'lista';
      view.replaceChildren();
      ctx.title.textContent = 'WhatsApp'; ctx.subtitle.textContent = 'Fale com a faculdade';
      const contatos = (DL.Contatos && DL.Contatos.lista) || [];
      if (!contatos.length) { view.appendChild(el('p', 'phone__notice', 'Nenhum contato cadastrado ainda.')); return; }
      const ul = el('ul', 'cw__lista'); ul.setAttribute('aria-label', 'Contatos');
      for (const c of contatos) {
        const li = el('li'), b = el('button', 'cw__contato'); b.type = 'button';
        const txt = el('span', 'cw__contato-txt');
        txt.append(el('b', '', c.nome), el('span', '', c.unidade), el('small', '', c.exibicao));
        b.append(logo(38), txt, el('i', 'cw__seta', '›'));
        b.setAttribute('aria-label', 'Conversar com ' + c.nome + ', ' + c.unidade + ', ' + c.exibicao);
        b.addEventListener('click', () => conversa(c));
        li.appendChild(b); ul.appendChild(li);
      }
      view.appendChild(ul);
      view.appendChild(el('p', 'cw__nota', 'Abre o WhatsApp de verdade, com a mensagem já escrita.'));
    };
    const conversa = (c) => {
      clearTimeout(timer);
      tela = 'conversa';
      view.replaceChildren();
      ctx.title.textContent = 'WhatsApp'; ctx.subtitle.textContent = c.unidade;
      const box = el('div', 'cw__conversa');
      // o cabeçalho verde: o logo, o nome da faculdade e "online"
      const topo = el('div', 'cw__topo'), quem = el('div', 'cw__quem');
      quem.append(el('b', '', c.nome), el('span', 'cw__online', 'online'));
      topo.append(logo(30), quem);
      // as mensagens: primeiro o "digitando...", depois o balão da faculdade
      const msgs = el('div', 'cw__msgs'); msgs.setAttribute('aria-live', 'polite');
      msgs.appendChild(el('p', 'cw__dia', 'Hoje'));
      const digitando = el('p', 'cw__balao cw__balao--digitando');
      digitando.setAttribute('aria-label', c.nome + ' está digitando');
      digitando.append(el('i'), el('i'), el('i'));
      msgs.appendChild(digitando);
      // o botão: abre o WhatsApp com a mensagem pronta, numa nova aba
      const ir = el('a', 'cw__abrir');
      ir.href = DL.Contatos.link(c); ir.target = '_blank'; ir.rel = 'noopener noreferrer';
      ir.innerHTML = '<span class="cw__abrir-ic" aria-hidden="true">' + icone() + '</span><span>Abrir no WhatsApp</span>';
      ir.setAttribute('aria-label', 'Abrir no WhatsApp: ' + c.nome + ', ' + c.exibicao);
      const numero = el('p', 'cw__numero', c.exibicao);
      box.append(topo, msgs, ir, numero);
      view.appendChild(box);
      timer = setTimeout(() => {
        if (tela !== 'conversa') return;
        const balao = el('p', 'cw__balao cw__balao--chega');
        balao.append(el('span', '', BOAS_VINDAS), el('small', 'cw__hora', hora()));
        digitando.replaceWith(balao);
      }, window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1400);
      requestAnimationFrame(() => ir.focus({ preventScroll: true }));
    };
    // o "‹" do celular: da conversa volta para a lista (antes de o celular voltar ao menu)
    const voltar = (ev) => { if (tela !== 'conversa') return; ev.preventDefault(); ev.stopImmediatePropagation(); lista(); back.focus(); };
    back.addEventListener('click', voltar, true);
    ctx.aoFechar(() => { clearTimeout(timer); back.removeEventListener('click', voltar, true); });
    lista();
  }

  DL.CelWhats = { montar, icone };
})();
