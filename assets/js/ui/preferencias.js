/* Trivento Experience — as PREFERÊNCIAS do jogador (primeiro acesso e app Configurações do celular).

   Guardadas no localStorage ('venti-primeiro-acesso') e aplicadas no jogo INTEIRO:
     letra      'p' | 'm' | 'g'   tamanho das letras: todo font-size em px dos CSS do jogo vira
                                   calc(Npx * var(--a11y-letra)). A troca é feita por código, uma vez,
                                   só quando o jogador sai do Médio (quem fica no Médio não paga nada).
     ui         'p' | 'm' | 'g'   tamanho da interface (missão, chat, avisos, celular aberto, janelas):
                                   classes a11y-ui-p / a11y-ui-g no <html> (o CSS fica em primeiro-acesso.css)
     botoes     'p' | 'm' | 'g'   tamanho dos botões (toque, interagir, zoom, celular, menu, som, emotes):
                                   classes a11y-bt-p / a11y-bt-g. Quem gravou antes desta escolha existir
                                   fica com o mesmo tamanho da interface (era uma escolha só).
     contraste  true | false      classe a11y-contraste no <html>
     dicas      true | false      sem dicas: classe a11y-sem-dicas (esconde o quadro Missão e o aviso "aperte E")
     musica     0..100            volume da música e do ambiente  } aplicados em engine/audio-unlock.js
     efeitos    0..100            volume dos efeitos              } (DL.Volume)
     aviao      'leme' | 'giro'   controle do voo no celular: o leme na tela ou inclinar o celular (giroscópio)
     sensib     'b' | 'm' | 'a'   sensibilidade do controle do avião (baixa, média, alta)
     personagem { nome, pele, cabelo, corCabelo, roupa }  (o visual vira o do boneco padrão: avatar-editor.js)

   DL.Prefs.ler() / salvar(cfg) / aplicar(cfg) / padrao() / feito() / nome() / OPCOES / look(personagem)
   Avisa as mudanças com o evento 'venti:prefs' na window. Carrega no <head>, antes de tudo. */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});
  const KEY = 'venti-primeiro-acesso';
  const LETRA = { p: 0.9, m: 1, g: 1.25 };
  const UI = { p: 0.88, m: 1, g: 1.2 };
  const UI_JANELA = { p: 0.94, m: 1, g: 1.1 }; // janelas grandes (painéis): crescem menos, para caber na tela
  const BOTOES = { p: 0.85, m: 1, g: 1.25 };
  const AVIAO = { leme: 1, giro: 1 };
  const SENSIB = { b: 0.7, m: 1, a: 1.4 }; // multiplica a força do leme / da inclinação

  // as escolhas do personagem (poucas, de propósito); o padrão é o boneco de sempre (world.js, LOOKS.player)
  const OPCOES = {
    peles: [['#f5d3b8', 'Muito clara'], ['#f2c8a0', 'Clara'], ['#e0ac7e', 'Média'], ['#c98e66', 'Morena'], ['#8d5a3b', 'Escura'], ['#5c3824', 'Muito escura']],
    cabelos: [['short', 'Curto'], ['long', 'Longo'], ['curly', 'Cacheado'], ['afro', 'Afro']],
    coresCabelo: [['#1a1210', 'Preto'], ['#2a1c16', 'Castanho escuro'], ['#6b4f3a', 'Castanho'], ['#d6a15d', 'Loiro'], ['#b8562c', 'Ruivo']],
    roupas: [['#7c3aed', 'Roxa'], ['#2f8a78', 'Verde'], ['#3f7fd0', 'Azul'], ['#f4ae43', 'Amarela'], ['#e75480', 'Rosa']],
  };
  const NOME_MAX = 18;

  const padrao = () => ({
    letra: 'm', ui: 'm', botoes: 'm', contraste: false, dicas: true, musica: 100, efeitos: 100, aviao: 'leme', sensib: 'm',
    personagem: { nome: '', pele: 1, cabelo: 0, corCabelo: 1, roupa: 0 },
  });
  const idx = (v, n, d) => (Number.isInteger(v) && v >= 0 && v < n ? v : d);
  const pct = (v, d) => (typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : d);
  function limpar(raw) {
    const p = padrao();
    if (!raw || typeof raw !== 'object') return p;
    if (LETRA[raw.letra]) p.letra = raw.letra;
    if (UI[raw.ui]) p.ui = raw.ui;
    if (BOTOES[raw.botoes]) p.botoes = raw.botoes;
    else if (UI[raw.ui]) p.botoes = raw.ui; // gravado antes: botões e interface eram uma escolha só
    if (typeof raw.contraste === 'boolean') p.contraste = raw.contraste;
    if (typeof raw.dicas === 'boolean') p.dicas = raw.dicas;
    if (AVIAO[raw.aviao]) p.aviao = raw.aviao;
    if (SENSIB[raw.sensib]) p.sensib = raw.sensib;
    p.musica = pct(raw.musica, p.musica);
    p.efeitos = pct(raw.efeitos, p.efeitos);
    const r = raw.personagem;
    if (r && typeof r === 'object') {
      p.personagem = {
        nome: typeof r.nome === 'string' ? r.nome.replace(/\s+/g, ' ').trim().slice(0, NOME_MAX) : '',
        pele: idx(r.pele, OPCOES.peles.length, 1),
        cabelo: idx(r.cabelo, OPCOES.cabelos.length, 0),
        corCabelo: idx(r.corCabelo, OPCOES.coresCabelo.length, 1),
        roupa: idx(r.roupa, OPCOES.roupas.length, 0),
      };
    }
    if (raw.feito === true) p.feito = true;
    return p;
  }
  function lerGuardado() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (_) { return null; } }
  let atual = limpar(lerGuardado());

  /* ---------------- letras: font-size dos CSS multiplicado por --a11y-letra ---------------- */
  const FEITO = '--a11y-letra';
  let reescrito = false, observador = null;
  function reescreveRegras(regras) {
    if (!regras) return;
    for (let i = 0; i < regras.length; i++) {
      const r = regras[i];
      if (r.cssRules && !r.style) { reescreveRegras(r.cssRules); continue; } // @media, @supports...
      const st = r.style;
      if (!st) continue;
      const fs = st.getPropertyValue('font-size');
      if (fs) {
        if (fs.indexOf(FEITO) >= 0 || !/px/.test(fs)) continue;
        st.setProperty('font-size', 'calc(' + fs + ' * var(' + FEITO + ', 1))', st.getPropertyPriority('font-size'));
        continue;
      }
      // "font: 700 15px/1.2 var(--font)": com var() no atalho o navegador não separa o font-size; troca no texto
      const f = st.getPropertyValue('font');
      if (!f || f.indexOf(FEITO) >= 0) continue;
      const novo = f.replace(/(^|\s)(\d*\.?\d+px)(?=\s*\/|\s)/, (m, a, px) => a + 'calc(' + px + ' * var(' + FEITO + ', 1))');
      if (novo !== f) st.setProperty('font', novo, st.getPropertyPriority('font'));
    }
  }
  function reescreveFolha(folha) {
    let regras = null;
    try { regras = folha.cssRules; } catch (_) { return; } // de outro site ou ainda carregando
    reescreveRegras(regras);
  }
  function reescreveTudo() {
    const folhas = document.styleSheets;
    for (let i = 0; i < folhas.length; i++) reescreveFolha(folhas[i]);
  }
  function ligaLetras() {
    if (reescrito) return;
    reescrito = true;
    const vai = () => {
      reescreveTudo();
      // CSS que chega depois (links ainda carregando, <style> criado por minigames)
      document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => { if (!l.sheet) l.addEventListener('load', () => reescreveFolha(l.sheet), { once: true }); });
      if (typeof MutationObserver === 'function' && !observador) {
        observador = new MutationObserver((lista) => {
          for (const m of lista) for (const n of m.addedNodes) {
            if (n.nodeName === 'STYLE' && n.sheet) reescreveFolha(n.sheet);
            else if (n.nodeName === 'LINK' && /stylesheet/i.test(n.rel || '')) {
              if (n.sheet) reescreveFolha(n.sheet); else n.addEventListener('load', () => reescreveFolha(n.sheet), { once: true });
            }
          }
        });
        observador.observe(document.documentElement, { childList: true, subtree: true });
      }
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', vai, { once: true }); else vai();
  }

  /* ---------------- aplicar tudo no <html> ---------------- */
  function aplicar(cfg) {
    const c = limpar(cfg || atual), h = document.documentElement;
    if (c.letra !== 'm') ligaLetras();
    h.style.setProperty('--a11y-letra', String(LETRA[c.letra]));
    h.style.setProperty('--a11y-ui', String(UI[c.ui]));
    h.style.setProperty('--a11y-ui-janela', String(UI_JANELA[c.ui]));
    h.classList.toggle('a11y-ui-p', c.ui === 'p');
    h.classList.toggle('a11y-ui-g', c.ui === 'g');
    h.style.setProperty('--a11y-botoes', String(BOTOES[c.botoes]));
    h.classList.toggle('a11y-bt-p', c.botoes === 'p');
    h.classList.toggle('a11y-bt-g', c.botoes === 'g');
    h.classList.toggle('a11y-contraste', c.contraste);
    h.classList.toggle('a11y-sem-dicas', !c.dicas);
    if (DL.Volume && DL.Volume.atualizar) DL.Volume.atualizar();
    try { window.dispatchEvent(new CustomEvent('venti:prefs', { detail: c })); } catch (_) { /* navegador antigo */ }
    return c;
  }
  // mudar sem gravar (a prévia ao vivo); salvar grava e marca o primeiro acesso como feito
  function usar(cfg) { atual = limpar(Object.assign({}, atual, cfg)); return aplicar(atual); }
  function salvar(cfg) {
    atual = limpar(Object.assign({}, atual, cfg || {}, { feito: true }));
    try { localStorage.setItem(KEY, JSON.stringify(atual)); } catch (_) { /* modo privado: vale só nesta visita */ }
    return aplicar(atual);
  }
  // o visual do boneco a partir das escolhas (sobre o boneco padrão, para manter crachá, calça, tênis)
  function look(per) {
    const p = limpar({ personagem: per || atual.personagem }).personagem;
    const base = (DL.LOOKS && DL.LOOKS.player) || {};
    return Object.assign({}, base, {
      skin: OPCOES.peles[p.pele][0], hair: OPCOES.coresCabelo[p.corCabelo][0],
      hairStyle: OPCOES.cabelos[p.cabelo][0], shirt: OPCOES.roupas[p.roupa][0],
    });
  }

  DL.Prefs = {
    KEY, OPCOES, NOME_MAX, LETRA, UI, BOTOES, SENSIB,
    padrao, limpar, aplicar, usar, salvar, look,
    ler: () => limpar(atual),
    guardado: () => limpar(lerGuardado()),
    feito: () => !!(lerGuardado() || {}).feito,
    nome: () => atual.personagem.nome,
    volume: (canal) => (canal === 'musica' ? atual.musica : atual.efeitos) / 100,
  };
  aplicar(atual);
})();
