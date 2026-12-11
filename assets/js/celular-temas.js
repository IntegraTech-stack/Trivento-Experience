/* Preferências do celular. Auth guarda só IDs/cor; fotos ficam neste navegador,
   separadas por conta. Carregar depois de api/supabase.js, antes de celular-apps.js. */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  const TEMAS = [
    {
      id: 'padrao', nome: 'Original', descricao: 'Clássico Venti',
      carcaca: 'linear-gradient(145deg, #1d292f, #090d13 28%, #101820 72%, #080b10)',
      acento: '#56f2b1', texto: '#e4f0ed', textoSuave: '#98b3b8',
      superficie: 'rgba(16, 37, 47, 0.78)', superficieAlt: 'rgba(10, 23, 31, 0.86)',
      borda: 'rgba(132, 168, 179, 0.24)', botaoFundo: 'rgba(18, 74, 56, 0.88)',
      botaoTexto: '#b7ffe0', notificacao: 'rgba(16, 37, 47, 0.88)',
      sombra: 'rgba(86, 242, 177, 0.24)', blur: '10px',
    },
    // Trivento: maps/aeroporto.js. Serra Dourada: css/trivento.css.
    {
      id: 'trivento', nome: 'Trivento', descricao: 'Rosa & Magenta',
      carcaca: '#b3004f', acento: '#fe0178', texto: '#fff4fa', textoSuave: '#f3bfd7',
      superficie: 'rgba(66, 12, 41, 0.8)', superficieAlt: 'rgba(42, 8, 28, 0.88)',
      borda: 'rgba(254, 1, 120, 0.34)', botaoFundo: 'rgba(179, 0, 79, 0.9)',
      botaoTexto: '#fff4fa', notificacao: 'rgba(72, 14, 45, 0.9)',
      sombra: 'rgba(254, 1, 120, 0.34)', blur: '12px',
    },
    {
      id: 'serra-dourada', nome: 'Serra Dourada', descricao: 'Verde & Âmbar',
      carcaca: '#0b5a3c', acento: '#ec7a1c', texto: '#f1fff8', textoSuave: '#b9decb',
      superficie: 'rgba(9, 48, 34, 0.82)', superficieAlt: 'rgba(6, 31, 22, 0.88)',
      borda: 'rgba(236, 122, 28, 0.32)', botaoFundo: 'rgba(143, 68, 12, 0.88)',
      botaoTexto: '#fff5eb', notificacao: 'rgba(11, 58, 40, 0.9)',
      sombra: 'rgba(236, 122, 28, 0.28)', blur: '10px',
    },
    {
      id: 'oceano', nome: 'Oceano', descricao: 'Azul profundo',
      carcaca: '#154257', acento: '#7dd3fc', texto: '#edfaff', textoSuave: '#aad4e6',
      superficie: 'rgba(13, 42, 58, 0.8)', superficieAlt: 'rgba(8, 28, 40, 0.88)',
      borda: 'rgba(125, 211, 252, 0.28)', botaoFundo: 'rgba(18, 76, 107, 0.88)',
      botaoTexto: '#e6f7ff', notificacao: 'rgba(15, 48, 66, 0.9)',
      sombra: 'rgba(125, 211, 252, 0.28)', blur: '10px',
    },
    {
      id: 'lavanda', nome: 'Lavanda', descricao: 'Roxo suave',
      carcaca: '#493369', acento: '#d8b4fe', texto: '#faf5ff', textoSuave: '#d4c0eb',
      superficie: 'rgba(46, 31, 68, 0.8)', superficieAlt: 'rgba(30, 19, 46, 0.88)',
      borda: 'rgba(216, 180, 254, 0.28)', botaoFundo: 'rgba(91, 56, 138, 0.88)',
      botaoTexto: '#faf5ff', notificacao: 'rgba(54, 36, 80, 0.9)',
      sombra: 'rgba(216, 180, 254, 0.28)', blur: '12px',
    },
    {
      id: 'ambar', nome: 'Âmbar', descricao: 'Dourado quente',
      carcaca: '#754421', acento: '#fbbd4e', texto: '#fff8e6', textoSuave: '#e6cda0',
      superficie: 'rgba(64, 37, 17, 0.82)', superficieAlt: 'rgba(41, 23, 10, 0.88)',
      borda: 'rgba(251, 189, 78, 0.3)', botaoFundo: 'rgba(135, 77, 26, 0.9)',
      botaoTexto: '#fff8e6', notificacao: 'rgba(72, 42, 19, 0.9)',
      sombra: 'rgba(251, 189, 78, 0.28)', blur: '10px',
    },
    {
      id: 'dark', nome: 'Dark', descricao: 'Minimalista OLED',
      carcaca: 'linear-gradient(155deg, #27272a, #09090b 45%, #18181b)',
      acento: '#f4f4f5', texto: '#fafafa', textoSuave: '#a1a1aa',
      superficie: 'rgba(24, 24, 27, 0.86)', superficieAlt: 'rgba(15, 15, 18, 0.94)',
      borda: 'rgba(255, 255, 255, 0.14)', botaoFundo: 'rgba(63, 63, 70, 0.9)',
      botaoTexto: '#ffffff', notificacao: 'rgba(28, 28, 32, 0.94)',
      sombra: 'rgba(255, 255, 255, 0.14)', blur: '14px',
    },
    {
      id: 'light', nome: 'Light', descricao: 'Claro estilo iOS',
      carcaca: 'linear-gradient(155deg, #f2f2f7, #d1d1d6 55%, #e5e5ea)',
      acento: '#007aff', texto: '#1c1c1e', textoSuave: '#52525b',
      superficie: 'rgba(255, 255, 255, 0.82)', superficieAlt: 'rgba(242, 242, 247, 0.92)',
      borda: 'rgba(60, 60, 67, 0.16)', botaoFundo: '#007aff',
      botaoTexto: '#ffffff', notificacao: 'rgba(255, 255, 255, 0.92)',
      sombra: 'rgba(0, 122, 255, 0.22)', blur: '16px',
    },
    {
      id: 'neon', nome: 'Neon', descricao: 'Brilho vibrante',
      carcaca: 'linear-gradient(145deg, #1b0b3b, #070312 55%, #24093d)',
      acento: '#00f5d4', texto: '#f4ffff', textoSuave: '#b5b8ff',
      superficie: 'rgba(18, 8, 44, 0.78)', superficieAlt: 'rgba(10, 4, 28, 0.9)',
      borda: 'rgba(0, 245, 212, 0.5)', botaoFundo: 'rgba(255, 0, 128, 0.85)',
      botaoTexto: '#ffffff', notificacao: 'rgba(22, 10, 52, 0.9)',
      sombra: 'rgba(0, 245, 212, 0.45)', blur: '12px',
    },
    {
      id: 'cyberpunk', nome: 'Cyberpunk', descricao: 'Futurista tech',
      carcaca: 'linear-gradient(150deg, #2b2608, #0b0d14 48%, #380923)',
      acento: '#fcee0a', texto: '#f8fafc', textoSuave: '#7dd3fc',
      superficie: 'rgba(13, 17, 28, 0.86)', superficieAlt: 'rgba(8, 10, 18, 0.94)',
      borda: 'rgba(252, 238, 10, 0.46)', botaoFundo: '#fcee0a',
      botaoTexto: '#090b10', notificacao: 'rgba(16, 20, 34, 0.94)',
      sombra: 'rgba(252, 238, 10, 0.36)', blur: '8px',
    },
    {
      id: 'glass', nome: 'Glass', descricao: 'Glassmorphism blur',
      carcaca: 'linear-gradient(145deg, rgba(165, 216, 255, 0.42), rgba(32, 48, 72, 0.75) 55%, rgba(196, 181, 253, 0.38))',
      acento: '#93c5fd', texto: '#f8fafc', textoSuave: '#dbeafe',
      superficie: 'rgba(255, 255, 255, 0.14)', superficieAlt: 'rgba(255, 255, 255, 0.2)',
      borda: 'rgba(255, 255, 255, 0.32)', botaoFundo: 'rgba(255, 255, 255, 0.24)',
      botaoTexto: '#ffffff', notificacao: 'rgba(255, 255, 255, 0.18)',
      sombra: 'rgba(147, 197, 253, 0.3)', blur: '18px',
    },
    {
      id: 'custom', nome: 'Minha cor', descricao: 'Cor pessoal',
      carcaca: '#101820', acento: '#56f2b1', texto: '#e4f0ed', textoSuave: '#a8bec4',
      superficie: 'rgba(16, 32, 42, 0.82)', superficieAlt: 'rgba(10, 20, 28, 0.9)',
      borda: 'rgba(255, 255, 255, 0.22)', botaoFundo: 'rgba(24, 58, 72, 0.88)',
      botaoTexto: '#ffffff', notificacao: 'rgba(16, 32, 42, 0.9)',
      sombra: 'rgba(86, 242, 177, 0.28)', blur: '12px',
    },
  ];
  // Papéis de parede: só o Original (grátis, o padrão) e "Minha imagem"; os outros vêm da TRIVENTO SHOP,
  // no aeroporto (ui/shop-fundos.js, comprados com XP: ui/carteira.js). Só aparecem os que o jogador já tem;
  // um id antigo ou de um fundo que ele não tem volta para o Original sem mexer no tema nem na cor.
  const WALLPAPERS = [
    { id: 'padrao', nome: 'Original', background: 'linear-gradient(rgba(25,50,64,.18) 1px,transparent 1px),linear-gradient(90deg,rgba(25,50,64,.18) 1px,transparent 1px),radial-gradient(ellipse at 48% 18%,#112735 0,#08111b 55%,#050a11 100%)' },
    { id: 'custom', nome: 'Minha imagem', background: 'linear-gradient(#112735,#050a11)' },
  ];
  const FUNDO_PADRAO = WALLPAPERS[0].background;
  const daLoja = (id) => !!(DL.ShopFundos && DL.ShopFundos.LISTA.some((f) => f.id === id));
  const existe = (id) => WALLPAPERS.some((w) => w.id === id) || daLoja(id);
  const tenho = (id) => WALLPAPERS.some((w) => w.id === id) || (daLoja(id) && !!(DL.Carteira && DL.Carteira.tem(id)));
  // a lista que o app mostra: o Original + os da loja que já são do jogador (com a arte pronta)
  function fundosMeus() {
    const meus = DL.ShopFundos ? DL.ShopFundos.LISTA.filter((f) => tenho(f.id)).map((f) => ({ id: f.id, nome: f.nome, background: DL.ShopFundos.imagem(f.id) || FUNDO_PADRAO, loja: true })) : [];
    return WALLPAPERS.map((w) => ({ ...w })).concat(meus);
  }
  const COR = /^#[0-9a-f]{6}$/i, MAX_FOTO = 400000, MAX_ARQUIVO = 5 * 1024 * 1024;
  const key = (uid) => 'venti-cel-tema:' + (uid || 'local');
  const fotoKey = (uid) => 'venti-cel-imagem:' + (uid || 'local');
  const padrao = () => ({ tema: 'padrao', wallpaper: 'padrao', cor: '#56f2b1' });
  let estado = padrao(), usuario = null, client = null, versaoConta = 0, revisao = 0;
  let iniciado = false, salvando = 0, fila = Promise.resolve();
  const uid = () => usuario && usuario.id;
  function valida(v) {
    if (!v || !TEMAS.some((t) => t.id === v.tema) || !COR.test(v.cor)) return null;
    return { tema: v.tema, wallpaper: existe(v.wallpaper) ? v.wallpaper : 'padrao', cor: v.cor.toLowerCase() };
  }
  function le(id) {
    try { const v = JSON.parse(localStorage.getItem(key(id))); return valida(v) ? { ...valida(v), pendente: !!v.pendente } : null; }
    catch (_) { return null; }
  }
  function grava(pendente) {
    try { localStorage.setItem(key(uid()), JSON.stringify({ ...estado, pendente })); }
    catch (_) { console.warn('[CelularTema] não foi possível salvar neste navegador.'); }
  }
  function foto(id) {
    try {
      const v = localStorage.getItem(fotoKey(id));
      return typeof v === 'string' && v.length <= MAX_FOTO && /^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(v) ? v : null;
    } catch (_) { return null; }
  }
  function desenha() {
    const t = TEMAS.find((v) => v.id === estado.tema), root = document.documentElement;
    const imagem = estado.wallpaper === 'custom' && foto(uid());
    const custom = t.id === 'custom';
    root.style.setProperty('--cel-carcaca', custom ? estado.cor : t.carcaca);
    root.style.setProperty('--cel-acento', custom ? estado.cor : t.acento);
    root.style.setProperty('--cel-texto', t.texto);
    root.style.setProperty('--cel-texto-suave', t.textoSuave);
    root.style.setProperty('--cel-superficie', t.superficie);
    root.style.setProperty('--cel-superficie-alt', t.superficieAlt);
    root.style.setProperty('--cel-borda', t.borda);
    root.style.setProperty('--cel-botao-fundo', custom ? estado.cor : t.botaoFundo);
    root.style.setProperty('--cel-botao-texto', t.botaoTexto);
    root.style.setProperty('--cel-notificacao', t.notificacao);
    root.style.setProperty('--cel-sombra', t.sombra);
    root.style.setProperty('--cel-blur', t.blur);
    // (um fundo da loja que não é deste navegador, ou que ainda não deu para desenhar, aparece como o Original)
    const loja = daLoja(estado.wallpaper) && tenho(estado.wallpaper) ? DL.ShopFundos.imagem(estado.wallpaper) : '';
    const base = WALLPAPERS.find((w) => w.id === estado.wallpaper);
    const visto = imagem ? 'custom' : loja ? estado.wallpaper : base && base.id !== 'custom' ? base.id : 'padrao';
    root.style.setProperty('--cel-wallpaper', imagem ? 'url("' + imagem + '")' : loja || (base && base.id !== 'custom' ? base.background : FUNDO_PADRAO));
    root.setAttribute('data-cel-tema', estado.tema);
    root.setAttribute('data-cel-wallpaper', visto);
    window.dispatchEvent(new CustomEvent('venti:cel-tema', { detail: DL.CelularTema.atual() }));
  }
  function sincroniza() {
    const escolha = { ...estado }, alvo = uid(), conta = versaoConta, inicial = !iniciado;
    salvando++;
    fila = fila.catch(() => {}).then(async () => {
      await pronto;
      const contaEsperada = inicial ? 1 : conta;
      if (!client || versaoConta !== contaEsperada || (!inicial && uid() !== alvo)) return;
      const result = await client.auth.getSession();
      const user = result.data && result.data.session && result.data.session.user;
      if (result.error || !user || user.id !== uid() || versaoConta !== contaEsperada) return;
      const response = await client.auth.updateUser({ data: { celular_tema: escolha } });
      if (response.error) throw response.error;
      if (versaoConta === contaEsperada && JSON.stringify(estado) === JSON.stringify(escolha)) grava(false);
    }).catch((e) => console.warn('[CelularTema] preferência local; não sincronizou:', e && e.message))
      .finally(() => { salvando--; });
  }
  function carregar(user, preservar) {
    const anterior = uid(), next = user && typeof user.id === 'string' ? user : null;
    if ((next && next.id) !== anterior || !iniciado) versaoConta++;
    usuario = next;
    const cache = le(uid()), remoto = valida(user && user.user_metadata && user.user_metadata.celular_tema);
    if (preservar) {
      const imagem = foto(anterior);
      if (imagem) { try { localStorage.setItem(fotoKey(uid()), imagem); } catch (_) { /* preferência ainda funciona */ } }
    } else estado = (cache && cache.pendente ? valida(cache) : remoto || valida(cache)) || padrao();
    grava(preservar || !!(cache && cache.pendente));
    desenha();
    if (!preservar && cache && cache.pendente && user) sincroniza();
  }
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function montar(view) {
    if (!view) return () => {};
    const T = DL.CelularTema;
    const box = el('section', 'cel-temas');
    box.appendChild(el('p', 'cel-temas__intro', 'Personalize o sistema, ícones, menus e fundo. Sua escolha fica salva na sua conta; imagens pessoais ficam só neste navegador.'));

    // Prévia ao vivo do celular com o tema e papel de parede atuais
    const preview = el('div', 'cel-temas__preview');
    preview.setAttribute('aria-label', 'Prévia do tema atual');
    const previewShell = el('div', 'cel-temas__preview-shell');
    const previewScreen = el('div', 'cel-temas__preview-screen');
    const previewTop = el('div', 'cel-temas__preview-top');
    const previewTitle = el('strong', 'cel-temas__preview-title', 'Venti OS');
    const previewBadge = el('span', 'cel-temas__preview-badge', 'Original');
    previewTop.append(previewTitle, previewBadge);
    const previewNotif = el('div', 'cel-temas__preview-notif', 'Notificações e menus adaptados ao tema');
    const previewIcons = el('div', 'cel-temas__preview-icons');
    for (let i = 0; i < 4; i++) previewIcons.appendChild(el('span', 'cel-temas__preview-icon'));
    const previewBtn = el('span', 'cel-temas__preview-btn', 'Botão do sistema');
    previewScreen.append(previewTop, previewNotif, previewIcons, previewBtn);
    previewShell.appendChild(previewScreen);
    preview.appendChild(previewShell);

    const status = el('p', 'cel-temas__status');
    status.setAttribute('role', 'status');
    const cores = el('div', 'cel-temas__grade');
    const fundos = el('div', 'cel-temas__grade cel-temas__grade--fundos');
    const botoesTema = [], botoesFundo = [];

    for (const t of T.temas().filter((item) => item.id !== 'custom')) {
      const button = el('button', 'cel-temas__opcao');
      button.type = 'button';
      button.dataset.temaId = t.id;
      const amostra = el('span', 'cel-temas__cor');
      amostra.style.background = t.carcaca;
      const ponto = el('i', 'cel-temas__cor-acento');
      ponto.style.background = t.acento;
      amostra.appendChild(ponto);
      const nome = el('span', 'cel-temas__nome', t.nome);
      const desc = el('small', 'cel-temas__desc', t.descricao || '');
      button.append(amostra, nome, desc);
      button.addEventListener('click', () => {
        T.aplicar({ tema: t.id });
        status.textContent = 'Tema ' + t.nome + ' aplicado.';
      });
      botoesTema.push([button, t.id]);
      cores.appendChild(button);
    }

    for (const w of T.wallpapers().filter((item) => item.id !== 'custom')) {
      const button = el('button', 'cel-temas__opcao');
      button.type = 'button';
      button.dataset.wallpaperId = w.id;
      const amostra = el('span', 'cel-temas__fundo');
      amostra.style.background = w.background;
      if (w.loja) { amostra.style.backgroundSize = 'cover'; amostra.style.backgroundPosition = 'center 35%'; amostra.style.imageRendering = 'pixelated'; }
      button.append(amostra, el('span', 'cel-temas__nome', w.nome));
      button.addEventListener('click', () => {
        T.aplicar({ wallpaper: w.id });
        status.textContent = 'Papel de parede ' + w.nome + ' aplicado.';
      });
      botoesFundo.push([button, w.id]);
      fundos.appendChild(button);
    }

    const corLabel = el('label', 'cel-temas__campo', 'Cor personalizada');
    const cor = el('input');
    cor.type = 'color';
    cor.value = T.cor();
    cor.setAttribute('aria-label', 'Cor personalizada do celular');
    cor.addEventListener('change', () => {
      T.aplicar({ tema: 'custom', cor: cor.value });
      status.textContent = 'Cor personalizada aplicada.';
    });
    corLabel.appendChild(cor);

    const fotoLabel = el('label', 'cel-temas__campo', 'Sua imagem (até 5 MB)');
    const arquivo = el('input');
    arquivo.type = 'file';
    arquivo.accept = 'image/*';
    arquivo.setAttribute('aria-label', 'Escolher imagem para o papel de parede');
    fotoLabel.appendChild(arquivo);

    const fotoPreview = el('div', 'cel-temas__foto');
    fotoPreview.setAttribute('aria-label', 'Prévia da sua imagem');
    const acoesFoto = el('div', 'cel-temas__acoes');
    const usarFoto = el('button', 'phone__small-button', 'Usar minha imagem');
    usarFoto.type = 'button';
    usarFoto.addEventListener('click', () => {
      T.aplicar({ wallpaper: 'custom' });
      status.textContent = 'Sua imagem foi aplicada como papel de parede.';
    });
    const removerFoto = el('button', 'phone__small-button', 'Remover imagem');
    removerFoto.type = 'button';
    removerFoto.addEventListener('click', () => {
      T.removerImagem();
      status.textContent = 'Imagem removida deste navegador.';
    });
    acoesFoto.append(usarFoto, removerFoto);

    let aberto = true;
    arquivo.addEventListener('change', async () => {
      const file = arquivo.files && arquivo.files[0];
      if (!file) return;
      arquivo.disabled = true;
      status.textContent = 'Preparando imagem…';
      try {
        await T.imagem(file);
        if (aberto) status.textContent = 'Imagem aplicada e guardada só neste navegador.';
      } catch (e) {
        if (aberto) status.textContent = e.message || 'Não foi possível usar essa imagem.';
      } finally {
        if (aberto) {
          arquivo.disabled = false;
          arquivo.value = '';
        }
      }
    });

    const atualizar = () => {
      const escolha = T.atual();
      const temaAtual = TEMAS.find((t) => t.id === escolha.tema) || TEMAS[0];
      for (const [button, id] of botoesTema) button.setAttribute('aria-pressed', String(escolha.tema === id));
      for (const [button, id] of botoesFundo) button.setAttribute('aria-pressed', String(escolha.wallpaper === id));
      cor.value = T.cor();
      previewBadge.textContent = temaAtual.nome;
      const temFoto = T.temFoto();
      fotoPreview.hidden = !temFoto;
      usarFoto.hidden = !temFoto;
      removerFoto.hidden = !temFoto;
      acoesFoto.hidden = !temFoto;
      fotoPreview.style.background = temFoto ? T.previaImagem() : '';
      usarFoto.setAttribute('aria-pressed', String(escolha.wallpaper === 'custom'));
    };

    box.append(
      preview,
      el('h2', '', 'Temas do sistema'),
      cores,
      corLabel,
      el('h2', '', 'Papéis de parede'),
      fundos,
      el('p', 'cel-temas__loja', 'Mais papéis de parede da Trivento e da Serra Dourada na Trivento Shop, no aeroporto de Confins. Pague com o XP dos minigames.'),
      fotoLabel,
      fotoPreview,
      acoesFoto,
      status
    );
    view.appendChild(box);
    atualizar();
    window.addEventListener('venti:cel-tema', atualizar);
    return () => {
      aberto = false;
      window.removeEventListener('venti:cel-tema', atualizar);
    };
  }
  DL.CelularTema = {
    atual: () => ({ tema: estado.tema, wallpaper: estado.wallpaper }),
    cor: () => estado.cor,
    temas: () => TEMAS.map((t) => ({ ...t })),
    wallpapers: fundosMeus,
    tem: tenho,
    temFoto: () => !!foto(uid()),
    previaImagem: () => { const v = foto(uid()); return v ? 'url("' + v + '")' : ''; },
    montar,
    aplicar(opcoes) {
      if (!opcoes || typeof opcoes !== 'object') return this.atual();
      const nova = valida({ ...estado, ...opcoes });
      if (!nova || JSON.stringify(nova) === JSON.stringify(estado)) return this.atual();
      estado = nova; revisao++; grava(true); desenha(); sincroniza();
      return this.atual();
    },
    async imagem(arquivo) {
      if (!arquivo || typeof arquivo.type !== 'string' || !arquivo.type.startsWith('image/')) throw new Error('Escolha um arquivo de imagem.');
      if (!(arquivo.size > 0) || arquivo.size > MAX_ARQUIVO) throw new Error('Escolha uma imagem de até 5 MB.');
      const conta = versaoConta, id = uid(), escolha = revisao;
      const data = await new Promise((resolve, reject) => {
        const url = URL.createObjectURL(arquivo), img = new Image();
        const falha = () => { URL.revokeObjectURL(url); reject(new Error('Não foi possível abrir essa imagem.')); };
        img.onerror = falha;
        img.onload = () => {
          try {
            const w = img.naturalWidth, h = img.naturalHeight;
            if (!(w > 0 && h > 0) || w * h > 25000000) throw new Error('Imagem grande demais. Use até 25 megapixels.');
            const escala = Math.min(1, 400 / Math.max(w, h)), canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(w * escala)); canvas.height = Math.max(1, Math.round(h * escala));
            const g = canvas.getContext('2d'); g.fillStyle = '#08111b'; g.fillRect(0, 0, canvas.width, canvas.height);
            g.drawImage(img, 0, 0, canvas.width, canvas.height);
            const jpeg = canvas.toDataURL('image/jpeg', 0.82);
            if (jpeg.length > MAX_FOTO || !jpeg.startsWith('data:image/jpeg;base64,')) throw new Error('Não foi possível reduzir a imagem. Escolha outra.');
            resolve(jpeg);
          } catch (e) { reject(e); }
          finally { URL.revokeObjectURL(url); }
        };
        img.src = url;
      });
      if (conta !== versaoConta || id !== uid() || escolha !== revisao) throw new Error('A conta ou preferência mudou. Escolha a imagem novamente.');
      try { localStorage.setItem(fotoKey(id), data); }
      catch (_) { throw new Error('Sem espaço para guardar a imagem neste navegador.'); }
      if (estado.wallpaper === 'custom') { desenha(); } else this.aplicar({ wallpaper: 'custom' });
      return this.atual();
    },
    removerImagem() {
      try { localStorage.removeItem(fotoKey(uid())); } catch (_) { /* ok */ }
      if (estado.wallpaper === 'custom') this.aplicar({ wallpaper: 'padrao' }); else desenha();
    },
  };
  estado = valida(le(null)) || padrao();
  desenha();
  // comprou um fundo (Trivento Shop): redesenha; a arte usa maps/arte.js, que pode carregar depois
  window.addEventListener('venti:carteira', () => desenha());
  window.addEventListener('load', () => { if (daLoja(estado.wallpaper)) desenha(); }, { once: true });
  const pronto = Promise.resolve(DL.Supa && DL.Supa.pronto).then((s) => {
    client = s && s.client;
    carregar(s && s.user, revisao > 0);
    iniciado = true;
    if (client && client.auth.onAuthStateChange) client.auth.onAuthStateChange((evento, session) => {
      setTimeout(async () => {
        const user = session && session.user;
        if ((user && user.id) !== uid()) carregar(user, false);
        else if (evento === 'USER_UPDATED' && !salvando) {
          const conta = versaoConta;
          try {
            const r = await client.auth.getSession();
            const atual = r.data && r.data.session && r.data.session.user;
            if (!r.error && !salvando && conta === versaoConta && atual && atual.id === uid()) carregar(atual, false);
          } catch (_) { /* cache local continua válido */ }
        }
      }, 0);
    });
  }).catch(() => { iniciado = true; });
})();
