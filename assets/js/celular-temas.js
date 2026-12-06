/* Preferências do celular. Auth guarda só IDs/cor; fotos ficam neste navegador,
   separadas por conta. Carregar depois de api/supabase.js, antes de celular-apps.js. */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  const TEMAS = [
    { id: 'padrao', nome: 'Original', carcaca: 'linear-gradient(145deg, #1d292f, #090d13 28%, #101820 72%, #080b10)', acento: '#56f2b1', texto: '#e4f0ed' },
    // Trivento: maps/aeroporto.js. Serra Dourada: css/trivento.css.
    { id: 'trivento', nome: 'Trivento', carcaca: '#b3004f', acento: '#fe0178', texto: '#fff4fa' },
    { id: 'serra-dourada', nome: 'Serra Dourada', carcaca: '#0b5a3c', acento: '#ec7a1c', texto: '#f1fff8' },
    { id: 'oceano', nome: 'Oceano', carcaca: '#154257', acento: '#7dd3fc', texto: '#edfaff' },
    { id: 'lavanda', nome: 'Lavanda', carcaca: '#493369', acento: '#d8b4fe', texto: '#faf5ff' },
    { id: 'ambar', nome: 'Âmbar', carcaca: '#754421', acento: '#fbbd4e', texto: '#fff8e6' },
    { id: 'custom', nome: 'Minha cor', carcaca: '#101820', acento: '#56f2b1', texto: '#e4f0ed' },
  ];
  const WALLPAPERS = [
    { id: 'padrao', nome: 'Original', background: 'linear-gradient(rgba(25,50,64,.18) 1px,transparent 1px),linear-gradient(90deg,rgba(25,50,64,.18) 1px,transparent 1px),radial-gradient(ellipse at 48% 18%,#112735 0,#08111b 55%,#050a11 100%)' },
    { id: 'trivento', nome: 'Trivento', background: 'radial-gradient(circle at 80% 10%,#fe017855,transparent 55%),linear-gradient(145deg,#44102d,#180b22 65%,#b3004f)' },
    { id: 'serra-dourada', nome: 'Serra Dourada', background: 'linear-gradient(135deg,transparent 60%,#ec7a1c44 60%,transparent 80%),linear-gradient(160deg,#0b5a3c,#041d17 75%)' },
    { id: 'anoitecer', nome: 'Anoitecer', background: 'linear-gradient(160deg,#3a1e48,#682a52 40%,#a8323e 75%,#f07a2a)' },
    { id: 'ondas', nome: 'Ondas', background: 'repeating-radial-gradient(ellipse at 0 100%,#092735 0 20px,#154257 22px 24px,#092735 26px 44px)' },
    { id: 'estrelas', nome: 'Estrelas', background: 'radial-gradient(circle,#e4f0ed88 1px,transparent 2px) 0 0 / 26px 26px,linear-gradient(#16102c,#050a11)' },
    { id: 'custom', nome: 'Minha imagem', background: 'linear-gradient(#112735,#050a11)' },
  ];
  const COR = /^#[0-9a-f]{6}$/i, MAX_FOTO = 400000, MAX_ARQUIVO = 5 * 1024 * 1024;
  const key = (uid) => 'venti-cel-tema:' + (uid || 'local');
  const fotoKey = (uid) => 'venti-cel-imagem:' + (uid || 'local');
  const padrao = () => ({ tema: 'padrao', wallpaper: 'padrao', cor: '#56f2b1' });
  let estado = padrao(), usuario = null, client = null, versaoConta = 0, revisao = 0;
  let iniciado = false, salvando = 0, fila = Promise.resolve();
  const uid = () => usuario && usuario.id;
  function valida(v) {
    if (!v || !TEMAS.some((t) => t.id === v.tema) || !WALLPAPERS.some((w) => w.id === v.wallpaper) || !COR.test(v.cor)) return null;
    return { tema: v.tema, wallpaper: v.wallpaper, cor: v.cor.toLowerCase() };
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
    root.style.setProperty('--cel-carcaca', t.id === 'custom' ? estado.cor : t.carcaca);
    root.style.setProperty('--cel-acento', t.id === 'custom' ? estado.cor : t.acento);
    root.style.setProperty('--cel-texto', t.texto);
    root.style.setProperty('--cel-wallpaper', imagem ? 'url("' + imagem + '")' : WALLPAPERS.find((w) => w.id === estado.wallpaper).background);
    root.setAttribute('data-cel-tema', estado.tema);
    root.setAttribute('data-cel-wallpaper', estado.wallpaper);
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
  DL.CelularTema = {
    atual: () => ({ tema: estado.tema, wallpaper: estado.wallpaper }),
    cor: () => estado.cor,
    temas: () => TEMAS.map((t) => ({ ...t })),
    wallpapers: () => WALLPAPERS.map((w) => ({ ...w })),
    temFoto: () => !!foto(uid()),
    previaImagem: () => { const v = foto(uid()); return v ? 'url("' + v + '")' : ''; },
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
