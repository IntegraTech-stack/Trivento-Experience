/* Trivento Experience — DESAFIOS, PONTOS e RANKING (P0 item 4).

   Os enunciados e a conferência ficam nas salas (maps/faculdade-salas.js, ATIVIDADES_AULA).
   Aqui fica o que vale ponto (curso e pontos de cada atividade) e onde os pontos são gravados.

     DL.Cursos                               → os 8 cursos  [{ id, nome, sala }]
     DL.Desafios.info(id)                    → { curso, pontos } ou null
     DL.Desafios.estado(id)                  → 'concluido' | 'revelado' | 'bloqueado' | 'aberto'
     DL.Desafios.responder(id, texto, certo) → Promise<{ motivo, pontos, curso, restantes }>
                                               motivo: 'ok' | 'erro' | 'sem-perfil' | 'repetido' | 'revelado' | 'bloqueado' | 'sem-pontos' | 'falha'
     DL.Desafios.revelar(id)                 → Promise (viu a resolução: o desafio deixa de valer ponto)
     DL.Desafios.resumo()                    → { total, concluidos, totalDesafios, porCurso }
     DL.Desafios.iniciarMinigame(id)         → Promise<partida|null>  (chamar no começo da partida)
     DL.Desafios.registrarMinigame(id, bruto, partida, tempo)
                                             → Promise<{ motivo: 'recorde'|'sem-recorde'|'sem-perfil'|'falha', ganho, recorde,
                                                         geral, recordeJogo: { pontos, tempo }, melhorouJogo }>
     DL.Desafios.recorde(id)                 → recorde do jogador naquele minigame no ranking GERAL (0 a `pontos`)
     DL.Desafios.recordeJogo(id)             → recorde no ranking DO MINIGAME { pontos (brutos), tempo } ou null
     DL.Ranking.listar({ curso })            → Promise<[{ id, apelido, tipo, pontos, em }]>  (só apelido: LGPD)
     DL.Ranking.listarMinigame(id)           → Promise<[{ id, apelido, tipo, pontos, tempo, em }]>  (ranking do minigame)
     DL.Backend                              → modo 'supabase' ou 'local' (usa o DL.Supa de api/supabase.js)

   Regras (plano 6.2): cada desafio vale pontos UMA vez; depois de MAX_TENTATIVAS erros ou de ver a
   resolução, não pontua mais. Desempate do ranking: quem atingiu a pontuação primeiro.
   MINIGAMES (tipo 'minigame'): cada um tem o SEU ranking, com a pontuação bruta da partida (0 a brutoMax) e o
   tempo (desempate: menor tempo, depois quem fez primeiro). No ranking geral vale o recorde convertido para
   0 a `pontos` (bruto × pontos ÷ brutoMax); pode jogar de novo para melhorar e só a diferença soma.

   COMO LIGAR UM MINIGAME NOVO AO RANKING (vale para qualquer um, de qualquer curso):
     1. Uma linha no CATALOGO abaixo: id: { curso, pontos, tipo: 'minigame', duracao, brutoMax }
          pontos   = quanto vale no ranking geral · brutoMax = maior pontuação possível da partida
          duracao  = segundos mínimos entre iniciar e registrar (o servidor recusa resultado mais rápido)
     2. A mesma linha na tabela `desafios`, numa migration nova em supabase/migrations/.
     3. No jogo: const partida = DL.Desafios.iniciarMinigame(id) no começo da partida e
        DL.Desafios.registrarMinigame(id, bruto, partida, tempo) no fim (bruto pode ser cumulativo, ex.: estrelas).
     Minigames feitos na base DL.Minigame (ui/minigame.js) ou na base de engenharia (DL.MiniEng, minigames/comum.js)
     já fazem o passo 3 sozinhos. O teste tests/minigames-ranking.test.cjs falha se faltar o passo 1 ou 2.
   Regra: os minigames de um mesmo curso somam no máximo 300 pontos no ranking geral (soma máxima do ranking hoje:
   3.600 = contas 2.700 + Agronomia 300 + Engenharias 300 + Medicina Veterinária 300). A bolsa é calculada só no banco e usa outra conta
   (contas + a primeira partida de minigame, congelada); o teste tests/minigames-ranking.test.cjs trava o máximo dela.

   Bolsa: NÃO existe nada de bolsa no navegador (é surpresa). A faixa de cada jogador é calculada no
   banco, a partir dos pontos (supabase/migrations/20261205010000_desafios_ranking.sql → bolsa_faixas e
   a view bolsas_jogadores).

   Modo SUPABASE (DL.Supa com sessão: variáveis do Supabase no Vercel e servidor no ar): o jogador é o usuário
   do Supabase Auth que o DL.Supa abre (anônimo ou conta da tela de login). O servidor confere a resposta
   (rpc responder_desafio) e grava os pontos junto do perfil; o navegador guarda só uma cópia para desenhar a tela.
   Modo LOCAL (sem config ou sem rede): tudo no localStorage; o ranking junta os perfis deste aparelho. */
(function () {
  'use strict';
  const DL = window.DL;
  const MAX_TENTATIVAS = 5;

  DL.Cursos = [
    { id: 'ads', nome: 'ADS', sala: 'Sala 1 · ADS' },
    { id: 'engenharias', nome: 'Engenharias', sala: 'Sala 3 (laboratório) e Sala 7' },
    { id: 'biomedicina', nome: 'Biomedicina', sala: 'Sala 3 · Citologia Clínica' },
    { id: 'fisioterapia', nome: 'Fisioterapia', sala: 'Sala 2 · Laboratório da Saúde' },
    { id: 'medvet', nome: 'Medicina Veterinária', sala: 'Sala 5 · Lab. Veterinário' },
    { id: 'edfisica', nome: 'Educação Física', sala: 'Sala 4' },
    { id: 'agronomia', nome: 'Agronomia', sala: 'Sala 6' },
    { id: 'arquitetura', nome: 'Arquitetura', sala: 'Sala 8' },
  ];
  const nomeCurso = (id) => (DL.Cursos.find((c) => c.id === id) || { nome: id }).nome;
  DL.nomeCurso = nomeCurso;

  // atividadeId (ATIVIDADES_AULA) → curso e pontos. Mantenha igual à tabela `desafios` da migration (supabase/migrations/).
  const CATALOGO = {
    // minigames: pontos = quanto vale no ranking geral · brutoMax = pontuação máxima da partida · duracao = mínimo (s)
    agro_drone: { curso: 'agronomia', pontos: 300, tipo: 'minigame', duracao: 15, brutoMax: 800 },
    // engenharia (Sala 7, base DL.MiniEng): bruto = total de estrelas nas 3 fases (até 9)
    eng_ponte: { curso: 'engenharias', pontos: 100, tipo: 'minigame', duracao: 3, brutoMax: 9 },
    eng_cidade: { curso: 'engenharias', pontos: 100, tipo: 'minigame', duracao: 3, brutoMax: 9 },
    eng_engrenagens: { curso: 'engenharias', pontos: 100, tipo: 'minigame', duracao: 3, brutoMax: 9 },
    // medicina veterinária (Sala 5, minigames/vet.js): um modo por linha, bruto = pontuação da partida (até 1.000)
    vet_pequenos: { curso: 'medvet', pontos: 150, tipo: 'minigame', duracao: 20, brutoMax: 1000 },
    vet_grandes: { curso: 'medvet', pontos: 150, tipo: 'minigame', duracao: 20, brutoMax: 1000 },
    // contas
    integral: { curso: 'engenharias', pontos: 200 },
    algebra: { curso: 'engenharias', pontos: 200 },
    oscilador: { curso: 'engenharias', pontos: 200 },
    probabilidade: { curso: 'ads', pontos: 200 },
    eng_ohm: { curso: 'engenharias', pontos: 100 },
    eng_vazao: { curso: 'engenharias', pontos: 100 },
    ads_binario: { curso: 'ads', pontos: 100 },
    ads_laco: { curso: 'ads', pontos: 100 },
    bio_diluicao: { curso: 'biomedicina', pontos: 100 },
    bio_neubauer: { curso: 'biomedicina', pontos: 100 },
    fisio_karvonen: { curso: 'fisioterapia', pontos: 100 },
    fisio_adm: { curso: 'fisioterapia', pontos: 100 },
    vet_dose: { curso: 'medvet', pontos: 100 },
    vet_hidratacao: { curso: 'medvet', pontos: 100 },
    ef_frequencia: { curso: 'edfisica', pontos: 100 },
    ef_velocidade: { curso: 'edfisica', pontos: 100 },
    ef_imc: { curso: 'edfisica', pontos: 100 },
    agro_populacao: { curso: 'agronomia', pontos: 100 },
    agro_irrigacao: { curso: 'agronomia', pontos: 100 },
    agro_adubo: { curso: 'agronomia', pontos: 100 },
    arq_escala: { curso: 'arquitetura', pontos: 100 },
    arq_area: { curso: 'arquitetura', pontos: 100 },
    arq_rampa: { curso: 'arquitetura', pontos: 100 },
  };

  /* ---------------- cópia local do estado do jogador ---------------- */
  const lerJSON = (k, padrao) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? padrao : v; } catch (e) { return padrao; } };
  const gravarJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem localStorage */ } };
  const KEY_RANK = 'trivento-ranking-local';
  const vazio = () => ({ concluidos: {}, tentativas: {}, revelados: {} });
  const chave = (pid) => 'trivento-pontuacao:' + pid;
  const lerEstado = (pid) => Object.assign(vazio(), lerJSON(chave(pid), {}));
  function perfilAtual() { return DL.Perfil ? DL.Perfil.atual() : null; }

  // ranking próprio de cada minigame: recorde deste jogador (os dois modos) e ranking do aparelho (modo local)
  const KEY_MG_RANK = 'trivento-minigames-ranking-local';   // { jogo: { pid: { apelido, tipo, pontos, tempo, em } } }
  const chaveMg = (pid) => 'trivento-minigames:' + pid;      // { jogo: { pontos, tempo, em } }
  const brutoMax = (info) => info.brutoMax || info.pontos;
  const paraGeral = (info, bruto) => Math.round((bruto * info.pontos) / brutoMax(info));
  // mais pontos primeiro · empate: menor tempo · depois quem fez primeiro
  const semTempo = (t) => (t == null || !Number.isFinite(+t) ? Infinity : +t);
  function compararMinigame(a, b) {
    return b.pontos - a.pontos || semTempo(a.tempo) - semTempo(b.tempo) || (a.em || Infinity) - (b.em || Infinity);
  }
  const melhorQue = (novo, velho) => !velho || compararMinigame(novo, velho) < 0;

  function gravarEstado(pid, d) {
    gravarJSON(chave(pid), d);
    if (DL.Backend.modo !== 'local') return;
    // modo local: atualiza a linha deste jogador no ranking do aparelho
    const perfil = perfilAtual();
    if (!perfil || perfil.id !== pid) return;
    const linhas = lerJSON(KEY_RANK, []).filter((l) => l && l.id !== pid);
    const porCurso = {};
    let pontos = 0, em = 0;
    for (const c of Object.values(d.concluidos)) {
      pontos += c.pontos;
      porCurso[c.curso] = (porCurso[c.curso] || 0) + c.pontos;
      em = Math.max(em, c.em);
    }
    linhas.push({ id: pid, apelido: perfil.apelido, tipo: perfil.tipo, pontos, porCurso, em });
    gravarJSON(KEY_RANK, linhas);
  }

  /* ---------------- backend ---------------- */
  // O cliente e a sessão são os do DL.Supa (assets/js/api/supabase.js). Sem DL.Supa, ou quando ele
  // resolve null (sem config / sem rede), tudo fica no localStorage.
  const Backend = DL.Backend = {
    modo: DL.Supa ? 'supabase' : 'local',   // confirmado quando DL.Supa.pronto responde
    // → cliente supabase-js com sessão, ou null (modo local)
    async pronto() {
      let s = null;
      try { s = DL.Supa ? await DL.Supa.pronto : null; } catch (e) { s = null; }
      this.modo = s && s.client ? 'supabase' : 'local';
      return s && s.client ? s.client : null;
    },
    // usuário da sessão ATUAL (muda quando o jogador entra com e-mail na tela de login)
    async usuario() {
      const sb = await this.pronto();
      if (!sb) return null;
      const { data } = await sb.auth.getSession();
      return (data && data.session && data.session.user) || null;
    },
    // perfil público (apelido e tipo) de quem já se cadastrou: recupera o cadastro em outro aparelho
    async perfilDoBanco(uid) {
      const sb = uid ? await this.pronto() : null;
      if (!sb) return null;
      const { data, error } = await sb.from('perfis').select('id, tipo, apelido').eq('id', uid).maybeSingle();
      return error ? null : data;
    },
    // grava perfil + contato do usuário da sessão (anônimo ou conta). Devolve o id (auth.uid).
    async criarPerfil(dados) {
      const sb = await this.pronto();
      if (!sb) return null;
      let { data: { session } } = await sb.auth.getSession();
      if (!session) {   // a sessão sumiu (saiu da conta): volta a ser anônimo, como o DL.Supa faz ao abrir
        const r = await sb.auth.signInAnonymously();
        if (r.error) throw r.error;
        session = r.data.session;
      }
      // perfil + contato numa transação só, no servidor (o navegador não lê perfis_contato)
      const { data, error } = await sb.rpc('criar_perfil', {
        p_tipo: dados.tipo, p_apelido: dados.apelido, p_nome: dados.nome, p_ra: dados.ra || null,
        p_email: dados.email || null, p_whatsapp: dados.whatsapp || null, p_curso: dados.curso || null,
        p_aceite: dados.aceiteTermos, p_maioridade: !!dados.maioridade,
      });
      if (error) throw error;
      return data || session.user.id;
    },
    // traz do banco o que o jogador já fez (outro aparelho, cache apagado...)
    async sincronizar(pid) {
      const sb = pid ? await this.pronto() : null;
      if (!sb) return;
      const { data, error } = await sb.from('tentativas').select('desafio_id, acerto, pontos, revelado, criado_em').eq('perfil_id', pid);
      if (error || !data) return;
      const d = vazio();
      for (const t of data) {
        const info = CATALOGO[t.desafio_id];
        if (!info) continue;
        if (t.pontos > 0) d.concluidos[t.desafio_id] = { curso: info.curso, pontos: t.pontos, em: Date.parse(t.criado_em) };
        else if (t.revelado) d.revelados[t.desafio_id] = true;
        else if (!t.acerto) d.tentativas[t.desafio_id] = (d.tentativas[t.desafio_id] || 0) + 1;
      }
      gravarEstado(pid, d);
      const mg = await sb.from('minigame_recordes').select('jogo_id, pontos, tempo, em').eq('perfil_id', pid);
      if (!mg.error && mg.data) {
        const rec = {};
        for (const m of mg.data) rec[m.jogo_id] = { pontos: m.pontos, tempo: m.tempo == null ? null : +m.tempo, em: Date.parse(m.em) };
        gravarJSON(chaveMg(pid), rec);
      }
    },
    async rpc(id, texto, revelar) {
      const sb = await this.pronto();
      const { data, error } = await sb.rpc('responder_desafio', { p_desafio: id, p_resposta: texto || '', p_revelar: !!revelar });
      if (error) throw error;
      return data;
    },
    async iniciarMinigame(id) {
      const sb = await this.pronto();
      const { data, error } = await sb.rpc('iniciar_minigame', { p_jogo: id });
      if (error) throw error;
      return data;   // id da partida
    },
    // o servidor confere o tempo da partida, converte para o ranking geral e guarda os dois recordes
    async registrarMinigame(partida, bruto, tempo) {
      const sb = await this.pronto();
      const { data, error } = await sb.rpc('registrar_minigame', { p_partida: partida, p_bruto: bruto, p_tempo: tempo == null ? null : tempo });
      if (error) throw error;
      return data;   // { motivo, ganho, recorde, melhorou }
    },
    async rankingMinigame(jogo) {
      const sb = await this.pronto();
      if (!sb) {
        const linhas = lerJSON(KEY_MG_RANK, {})[jogo] || {};
        return Object.keys(linhas).map((pid) => Object.assign({ id: pid }, linhas[pid]));
      }
      const { data, error } = await sb.from('ranking_minigames').select('id, apelido, tipo, pontos, tempo, em').eq('jogo_id', jogo).limit(100);
      if (error) throw error;
      return (data || []).map((l) => Object.assign(l, { tempo: l.tempo == null ? null : +l.tempo, em: l.em ? Date.parse(l.em) : 0 }));
    },
    async ranking(curso) {
      const sb = await this.pronto();
      if (!sb) {
        return lerJSON(KEY_RANK, []).map((l) => ({
          id: l.id, apelido: l.apelido, tipo: l.tipo, em: l.em || 0,
          pontos: curso ? ((l.porCurso && l.porCurso[curso]) || 0) : l.pontos,
        }));
      }
      const q = curso
        ? sb.from('ranking_curso').select('id, apelido, tipo, pontos, em').eq('curso', curso).limit(100)
        : sb.from('ranking_geral').select('id, apelido, tipo, pontos, em').limit(100);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []).map((l) => Object.assign(l, { em: l.em ? Date.parse(l.em) : 0 }));
    },
  };

  /* ---------------- regras ---------------- */
  function estado(id) {
    const p = perfilAtual();
    if (!p || !CATALOGO[id] || CATALOGO[id].tipo === 'minigame') return 'aberto';
    const d = lerEstado(p.id);
    if (d.concluidos[id]) return 'concluido';
    if (d.revelados[id]) return 'revelado';
    if ((d.tentativas[id] || 0) >= MAX_TENTATIVAS) return 'bloqueado';
    return 'aberto';
  }

  DL.Desafios = {
    MAX_TENTATIVAS,
    info(id) { return CATALOGO[id] || null; },
    ids() { return Object.keys(CATALOGO); },
    estado,
    tentativasRestantes(id) {
      const p = perfilAtual();
      return p ? Math.max(0, MAX_TENTATIVAS - (lerEstado(p.id).tentativas[id] || 0)) : MAX_TENTATIVAS;
    },
    // texto: o que o jogador digitou (o servidor confere); certo: a conferência local (usada no modo local)
    async responder(id, texto, certo) {
      const info = CATALOGO[id];
      if (!info) return { motivo: 'sem-pontos', pontos: 0 };
      const p = perfilAtual();
      if (!p) return { motivo: 'sem-perfil', pontos: 0, curso: info.curso };
      const st = estado(id);
      if (st === 'concluido') return { motivo: 'repetido', pontos: 0, curso: info.curso };
      if (st !== 'aberto') return { motivo: st, pontos: 0, curso: info.curso };

      let r;
      if (await Backend.pronto()) {
        try { r = await Backend.rpc(id, texto, false); }
        catch (e) { console.warn('[Trivento] responder_desafio falhou', e); return { motivo: 'falha', pontos: 0, curso: info.curso }; }
      } else {
        r = certo ? { motivo: 'ok', pontos: info.pontos } : { motivo: 'erro', pontos: 0 };
      }
      // espelha o resultado na cópia local
      const d = lerEstado(p.id);
      if (r.motivo === 'ok') d.concluidos[id] = { curso: info.curso, pontos: r.pontos, em: Date.now() };
      else if (r.motivo === 'erro') d.tentativas[id] = (d.tentativas[id] || 0) + 1;
      else if (r.motivo === 'repetido') d.concluidos[id] = d.concluidos[id] || { curso: info.curso, pontos: info.pontos, em: Date.now() };
      else if (r.motivo === 'revelado') d.revelados[id] = true;
      else if (r.motivo === 'bloqueado') d.tentativas[id] = MAX_TENTATIVAS;
      gravarEstado(p.id, d);
      return Object.assign({ curso: info.curso, restantes: Math.max(0, MAX_TENTATIVAS - (d.tentativas[id] || 0)) }, r);
    },
    async revelar(id) {
      const p = perfilAtual();
      if (!p || !CATALOGO[id] || estado(id) !== 'aberto') return;
      const d = lerEstado(p.id);
      d.revelados[id] = true;
      gravarEstado(p.id, d);
      if (await Backend.pronto()) {
        try { await Backend.rpc(id, '', true); } catch (e) { console.warn('[Trivento] revelar falhou', e); }
      }
    },
    recorde(id) {
      const p = perfilAtual();
      const c = p && lerEstado(p.id).concluidos[id];
      return c ? c.pontos : 0;
    },
    async iniciarMinigame(id) {
      if (!perfilAtual() || !CATALOGO[id] || !(await Backend.pronto())) return null;
      return Backend.iniciarMinigame(id).catch((e) => { console.warn('[Trivento] iniciar_minigame falhou', e); return null; });
    },
    // quanto um resultado bruto vale no ranking geral (0 se o minigame não estiver no CATALOGO)
    paraGeral(id, bruto) {
      const info = CATALOGO[id];
      return info && info.tipo === 'minigame' ? paraGeral(info, Math.max(0, Math.min(brutoMax(info), bruto))) : 0;
    },
    recordeJogo(id) {
      const p = perfilAtual();
      return (p && lerJSON(chaveMg(p.id), {})[id]) || null;
    },
    // bruto: pontuação da partida (0 a brutoMax) · tempo: segundos (desempate do ranking do minigame), opcional
    async registrarMinigame(id, bruto, partida, tempo) {
      const info = CATALOGO[id];
      const p = perfilAtual();
      if (!info || info.tipo !== 'minigame') {
        console.warn('[Trivento] minigame "' + id + '" não está no CATALOGO de desafios.js: a pontuação não vai para o ranking');
        return { motivo: 'falha', ganho: 0, recorde: 0 };
      }
      if (!p) return { motivo: 'sem-perfil', ganho: 0, recorde: 0 };
      bruto = Math.max(0, Math.min(brutoMax(info), Math.round(bruto) || 0));
      tempo = tempo == null || !Number.isFinite(+tempo) ? null : Math.round(Math.max(0, +tempo) * 10) / 10;
      const geral = paraGeral(info, bruto);
      const antes = this.recorde(id);
      const novo = { pontos: bruto, tempo, em: Date.now() };
      const velho = this.recordeJogo(id);
      let r;
      if (await Backend.pronto()) {
        const pid = await partida;
        if (!pid) return { motivo: 'falha', ganho: 0, recorde: antes };
        try { r = await Backend.registrarMinigame(pid, bruto, tempo); }
        catch (e) { console.warn('[Trivento] registrar_minigame falhou', e); return { motivo: 'falha', ganho: 0, recorde: antes }; }
        if (r.motivo === 'falha') return Object.assign({ ganho: 0, recorde: antes }, r);
      } else {
        r = geral > antes ? { motivo: 'recorde', ganho: geral - antes, recorde: geral } : { motivo: 'sem-recorde', ganho: 0, recorde: antes };
        r.melhorou = bruto > 0 && melhorQue(novo, velho);
        if (r.melhorou) {
          // ranking do minigame neste aparelho
          const todos = lerJSON(KEY_MG_RANK, {});
          todos[id] = todos[id] || {};
          todos[id][p.id] = Object.assign({ apelido: p.apelido, tipo: p.tipo }, novo);
          gravarJSON(KEY_MG_RANK, todos);
        }
      }
      if (r.melhorou) {
        const meus = lerJSON(chaveMg(p.id), {});
        meus[id] = novo;
        gravarJSON(chaveMg(p.id), meus);
      }
      if (r.motivo === 'recorde') {
        const d = lerEstado(p.id);
        d.concluidos[id] = { curso: info.curso, pontos: r.recorde, em: Date.now() };
        gravarEstado(p.id, d);
      }
      return Object.assign(r, { geral, melhorouJogo: !!r.melhorou, recordeJogo: this.recordeJogo(id) });
    },
    resumo() {
      const porCurso = {};
      for (const c of DL.Cursos) porCurso[c.id] = { pontos: 0, feitos: 0, total: 0 };
      for (const info of Object.values(CATALOGO)) porCurso[info.curso].total++;
      const p = perfilAtual();
      let total = 0, concluidos = 0;
      if (p) {
        for (const c of Object.values(lerEstado(p.id).concluidos)) {
          total += c.pontos; concluidos++;
          if (porCurso[c.curso]) { porCurso[c.curso].pontos += c.pontos; porCurso[c.curso].feitos++; }
        }
      }
      return { total, concluidos, totalDesafios: Object.keys(CATALOGO).length, porCurso };
    },
    // perfil novo: entra no ranking local com 0 pontos / no modo supabase, puxa o que já existe no banco
    async sincronizarPerfil() {
      const p = perfilAtual();
      if (!p) return;
      if (!(await Backend.pronto())) { gravarEstado(p.id, lerEstado(p.id)); return; }
      return Backend.sincronizar(p.id).catch((e) => console.warn('[Trivento] sincronizar falhou', e));
    },
  };

  DL.Ranking = {
    async listar(opcoes) {
      const curso = opcoes && opcoes.curso;
      const linhas = await Backend.ranking(curso);
      return linhas
        .filter((l) => !curso || l.pontos > 0)
        .sort((a, b) => b.pontos - a.pontos || (a.em || Infinity) - (b.em || Infinity));
    },
    async listarMinigame(id) {
      const linhas = await Backend.rankingMinigame(id);
      return linhas.filter((l) => l.pontos > 0).sort(compararMinigame);
    },
    compararMinigame,
    modo() { return Backend.modo; },
  };
})();
