/* Trivento Experience — PERFIL do jogador: ALUNO ou VISITANTE (P0 item 5).

   A tela é a de login do jogo (ui/login.js), que abre sozinha na primeira vez que o jogador chega à
   faculdade sem cadastro (dá para fechar com "Agora não": explora, mas os desafios só pontuam com cadastro):
     Aluno     → "Criar conta" (nome, apelido, RA, e-mail, senha) ou "Entrar" numa conta que já existe.
     Visitante → "Entrar como visitante": sem senha; nome, apelido, e-mail, WhatsApp e curso de interesse,
                 para a equipe da faculdade entrar em contato.
     Os dois aceitam os termos de uso / política de privacidade e confirmam a idade (obrigatório).
     No ranking e no chat só aparece o APELIDO. Nada sobre bolsa aparece no jogo: a bolsa é surpresa e é
     calculada no banco (supabase/migrations/).

   Este arquivo guarda o perfil e as regras; a tela chama:
     DL.Perfil.atual()                → { id, tipo, apelido, nome, ra?, email?, whatsapp?, curso?, aceiteTermos, maioridade } ou null
     DL.Perfil.validar(tipo, campos, { semNome }) → null se ok, ou { msg, campo } com o primeiro problema
     DL.Perfil.dados(tipo, campos)    → os campos já limpos (e-mail minúsculo, WhatsApp só com dígitos, aceite com data)
     DL.Perfil.salvar(dados)          → Promise<perfil>  (grava no banco pela função criar_perfil, ou só local offline)
     DL.Perfil.daConta(usuario)       → Promise<perfil|null>  o perfil já salvo dessa conta (banco ou cache)
     DL.Perfil.abrirCadastro(motivo)  → abre a tela de login por cima do jogo (pode fechar com "Agora não")
     DL.Perfil.sair()                 → outra pessoa vai jogar: esquece o perfil e sai da conta

   Conta: o perfil é preso ao usuário do Supabase Auth que o DL.Supa abre (perfil.id = auth.uid). Se o jogador
   entrar com outra conta, o perfil da anterior deixa de valer e o desta é buscado no banco. */
(function () {
  'use strict';
  const DL = window.DL;
  const KEY = 'trivento-perfil';

  const RA_OK = /^\d{6,12}$/;                         // RA: só números (formato; conferência real é fase 2)
  const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const soDigitos = (s) => String(s || '').replace(/\D/g, '');
  // WhatsApp: DDD válido (11 a 99) + celular com 9 dígitos começando em 9 (ou fixo com 8). Aceita +55 na frente.
  const normalizarWhats = (s) => soDigitos(s).replace(/^55(?=\d{10,11}$)/, '');
  const WHATS_OK = (s) => /^[1-9][1-9](9\d{8}|[2-5]\d{7})$/.test(normalizarWhats(s));
  const txt = (v) => String(v == null ? '' : v).trim();

  function novoId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'p-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }
  function lerCache() { try { const p = JSON.parse(localStorage.getItem(KEY)); return p && p.id ? p : null; } catch (e) { return null; } }
  function gravarCache(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* sem localStorage: vale só nesta visita */ } }

  // conta da sessão atual (DL.Supa). null = ainda não sabemos ou modo offline: vale o perfil do cache.
  let usuario = null;
  function ler() {
    const p = lerCache();
    if (!p) return null;
    if (usuario && p.id !== usuario.id) return null;   // perfil de outra conta (alguém entrou com outro login)
    return p;
  }
  const nomeDaConta = (u) => (u && u.user_metadata && u.user_metadata.nome) || '';

  // perfil já salvo desta conta: o do cache, ou o do banco (outro aparelho)
  async function daConta(u) {
    if (!u) return ler();
    const cache = lerCache();
    if (cache && cache.id === u.id) return cache;
    const doBanco = DL.Backend ? await DL.Backend.perfilDoBanco(u.id).catch(() => null) : null;
    if (!doBanco) return null;
    const p = { id: doBanco.id, tipo: doBanco.tipo, apelido: doBanco.apelido, nome: nomeDaConta(u), criadoEm: new Date().toISOString() };
    gravarCache(p);
    return p;
  }

  // a conta mudou (entrou, criou conta ou saiu): traz o perfil dela e os pontos
  async function trocouConta(u) {
    const antes = usuario && usuario.id;
    usuario = u || null;
    if (!usuario || antes === usuario.id) return;
    await daConta(usuario);
    if (ler() && DL.Desafios) DL.Desafios.sincronizarPerfil();
  }

  /* ---------------- regras do cadastro ---------------- */
  // campos: { nome, apelido, ra, email, whatsapp, curso, aceite (bool), maioridade (bool) }
  function validar(tipo, c, opcoes) {
    const o = opcoes || {};
    const e = (msg, campo) => ({ msg, campo });
    if (!o.semNome && txt(c.nome).length < 3) return e('Informe seu nome completo.', 'nome');
    if (txt(c.apelido).length < 2) return e('Escolha um apelido com pelo menos 2 letras.', 'apelido');
    if (txt(c.apelido).length > 18) return e('O apelido pode ter no máximo 18 letras.', 'apelido');
    if (DL.Chat && DL.Chat.palavraBloqueada && DL.Chat.palavraBloqueada(txt(c.apelido))) return e('Escolha outro apelido.', 'apelido');
    if (tipo === 'aluno') {
      if (!RA_OK.test(txt(c.ra))) return e('O RA deve ter de 6 a 12 números.', 'ra');
    } else if (tipo === 'visitante') {
      if (!txt(c.email)) return e('Informe seu e-mail para a equipe da faculdade falar com você.', 'email');
      if (!EMAIL_OK.test(txt(c.email))) return e('E-mail inválido. Confira o formato, por exemplo nome@email.com.', 'email');
      if (!txt(c.whatsapp)) return e('Informe seu WhatsApp para a equipe da faculdade falar com você.', 'whatsapp');
      if (!WHATS_OK(c.whatsapp)) return e('WhatsApp inválido. Use DDD + número, por exemplo (94) 9 9999-9999.', 'whatsapp');
      if (!txt(c.curso) || !DL.Cursos.some((cu) => cu.id === txt(c.curso))) return e('Escolha o curso de interesse.', 'curso');
    } else return e('Escolha aluno ou visitante.', null);
    if (!c.aceite) return e('Para participar, aceite os termos de uso e a política de privacidade.', 'aceite');
    if (!c.maioridade) return e('Confirme a idade ou a autorização do responsável.', 'maioridade');
    return null;
  }
  function dados(tipo, c) {
    const d = { tipo, nome: txt(c.nome), apelido: txt(c.apelido), aceiteTermos: new Date().toISOString(), maioridade: true };
    if (tipo === 'aluno') { d.ra = txt(c.ra); if (txt(c.email)) d.email = txt(c.email).toLowerCase(); }
    else Object.assign(d, { email: txt(c.email).toLowerCase(), whatsapp: normalizarWhats(c.whatsapp), curso: txt(c.curso) });
    return d;
  }

  DL.Perfil = {
    atual: ler,
    validar, dados, daConta,
    // grava perfil + contato na conta da sessão (anônima ou com e-mail); offline, só neste aparelho
    async salvar(d) {
      const uid = DL.Backend ? await DL.Backend.criarPerfil(d) : null;
      const p = Object.assign({ id: uid || (usuario && usuario.id) || novoId(), criadoEm: new Date().toISOString() }, d);
      if (uid && (!usuario || usuario.id !== uid)) usuario = { id: uid };
      gravarCache(p);
      if (DL.Desafios) await DL.Desafios.sincronizarPerfil();
      return p;
    },
    // dentro do jogo (atividade, ranking): abre a tela de login por cima, com a opção de fechar
    abrirCadastro(motivo) {
      if (!DL.Login) return;
      const g = DL.game;
      if (g) { g.locked = true; if (g.keys) g.keys.clear(); }
      DL.Login.abrir(() => {
        if (g) g.locked = false;
        const p = ler();
        if (p && g && g.toast) g.toast('Olá, ' + p.apelido + '! Resolva os desafios das salas para subir no ranking (tecla R).', 'ok');
      }, { motivo, fechavel: true, aoFechar: () => { if (g) g.locked = false; } });
    },
    aberto: () => !!(DL.Login && DL.Login.aberto),
    // outra pessoa vai jogar neste aparelho: esquece o perfil e sai da conta (volta a uma sessão anônima nova)
    async sair() {
      try { localStorage.removeItem(KEY); } catch (e) { /* ok */ }
      const sb = DL.Backend ? await DL.Backend.pronto() : null;
      if (!sb) return;
      try {
        await sb.auth.signOut();
        const r = await sb.auth.signInAnonymously();
        await trocouConta(r.data && r.data.user);
      } catch (e) { console.warn('[Trivento] trocar jogador', e); }
    },
    // para a tela de login: a conta mudou agora (entrou / criou conta / virou visitante)
    trocouConta,
  };

  // descobre a conta da sessão e acompanha as trocas (tela de login, trocar jogador)
  if (DL.Backend) {
    DL.Backend.usuario().then((u) => trocouConta(u)).catch(() => {});
    DL.Backend.pronto().then((sb) => {
      if (!sb) return;
      // fora do callback: o supabase-js pede para não chamar o cliente dentro de onAuthStateChange
      sb.auth.onAuthStateChange((_ev, sessao) => setTimeout(() => trocouConta(sessao && sessao.user), 0));
    }).catch(() => {});
  }
  if (ler() && DL.Desafios) DL.Desafios.sincronizarPerfil(); // traz os pontos do banco

  // abre a tela de login na chegada à faculdade (a primeira vez nesta visita, sem cadastro)
  function ligar() {
    const game = DL.game;
    if (!game || game._perfilLigado) return;
    game._perfilLigado = true;
    const load = game.loadMap.bind(game);
    let jaPerguntou = false;
    game.loadMap = function (id, spawn) {
      const r = load(id, spawn);
      if (id === 'faculdade' && !ler() && !jaPerguntou) {
        jaPerguntou = true;
        setTimeout(() => {
          if (!ler() && DL.MAPS && game.map === DL.MAPS.faculdade && !(DL.Login && DL.Login.aberto)) {
            DL.Perfil.abrirCadastro('Bem-vindo(a) à faculdade! Faça seu cadastro para os desafios dos cursos valerem pontos no ranking.');
          }
        }, 600);
      }
      return r;
    };
  }
  if (DL.game) ligar(); else window.addEventListener('DOMContentLoaded', ligar);
})();
