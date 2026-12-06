/* Tags públicas declaradas pelo jogador. Metadados Auth, nunca permissões/roles. */
(function () {
  'use strict';
  const DL = window.DL || (window.DL = {});
  const cursos = Object.freeze([
    ['agronomia', 'Agronomia', 'Agronomia', 10],
    ['ads', 'Análise e Desenvolvimento de Sistemas (ADS)', 'ADS', 5],
    ['arquitetura', 'Arquitetura e Urbanismo', 'Arquitetura', 10],
    ['biomedicina', 'Biomedicina', 'Biomedicina', 8],
    ['educacao-fisica', 'Educação Física', 'Ed. Física', 8],
    ['engenharia-civil', 'Engenharia Civil', 'Eng. Civil', 10],
    ['engenharia-producao', 'Engenharia de Produção', 'Eng. Produção', 10],
    ['engenharia-eletrica', 'Engenharia Elétrica', 'Eng. Elétrica', 10],
    ['engenharia-mecanica', 'Engenharia Mecânica', 'Eng. Mecânica', 10],
    ['farmacia', 'Farmácia', 'Farmácia', 10],
    ['fisioterapia', 'Fisioterapia', 'Fisioterapia', 10],
    ['medicina-veterinaria', 'Medicina Veterinária', 'Med. Veterinária', 10],
    ['nutricao', 'Nutrição', 'Nutrição', 8],
    ['terapia-ocupacional', 'Terapia Ocupacional', 'Terapia Ocupacional', 8],
  ].map(([id, nome, sigla, semestres]) => Object.freeze({ id, nome, sigla, semestres })));
  function normalizar(dados) {
    const curso = cursos.find((c) => dados && c.id === dados.curso);
    const valor = dados && dados.periodo;
    const periodo = typeof valor === 'number' || (typeof valor === 'string' && /^\d{1,2}$/.test(valor)) ? Number(valor) : NaN;
    return curso && Number.isInteger(periodo) && periodo >= 1 && periodo <= curso.semestres
      ? { curso: curso.id, periodo } : { curso: null, periodo: null };
  }
  function formatar(dados) {
    const d = normalizar(dados), curso = cursos.find((c) => c.id === d.curso);
    return curso ? `[${curso.sigla} • ${d.periodo}º Período]` : '[DESENVOLVEDOR]';
  }
  function badge(node, dados) {
    if (!node) return;
    const d = normalizar(dados);
    node.textContent = formatar(d);
    node.className = 'academico-badge' + (d.curso ? '' : ' academico-badge--dev');
  }
  function selecionar(cursoEl, periodoEl, dados) {
    if (!cursoEl || !periodoEl) return;
    cursoEl.innerHTML = '<option value="">Escolha seu curso…</option>' + cursos.map((c) => `<option value="${c.id}">${c.nome}</option>`).join('');
    function periodos(valor) {
      const curso = cursos.find((c) => c.id === cursoEl.value);
      periodoEl.innerHTML = '<option value="">Escolha o período…</option>' + (curso ? Array.from({ length: curso.semestres }, (_, i) => `<option value="${i + 1}">${i + 1}º Período</option>`).join('') : '');
      periodoEl.disabled = !curso;
      periodoEl.value = curso && Number(valor) >= 1 && Number(valor) <= curso.semestres ? String(valor) : '';
    }
    cursoEl.value = normalizar(dados).curso || '';
    periodos(normalizar(dados).periodo);
    cursoEl.addEventListener('change', () => periodos(''));
    return (valor) => { const d = normalizar(valor); cursoEl.value = d.curso || ''; periodos(d.periodo); };
  }
  let usuario = null, estado = normalizar(null), versao = 0, fila = Promise.resolve();
  const listeners = new Set();
  function carregar(user) {
    const next = user && typeof user.id === 'string' ? user : null;
    const trocou = (usuario && usuario.id) !== (next && next.id);
    const nova = normalizar(next && next.user_metadata);
    const mudou = trocou || nova.curso !== estado.curso || nova.periodo !== estado.periodo;
    if (trocou) versao++;
    usuario = next;
    estado = nova;
    // Atualizar skin/tema não deve apagar uma edição acadêmica ainda não salva.
    if (!mudou) return;
    for (const fn of listeners) fn({ ...estado });
    const r = DL.Online && DL.Online.Realtime;
    if (r && r.atualizarAvatar) r.atualizarAvatar();
  }
  const pronto = Promise.resolve(DL.Supa && DL.Supa.pronto).then((s) => {
    carregar(s && s.user);
    if (s && s.client.auth.onAuthStateChange) s.client.auth.onAuthStateChange((_ev, sessao) => {
      // Nenhuma chamada Auth dentro de onAuthStateChange.
      setTimeout(() => carregar(sessao && sessao.user), 0);
    });
    return s;
  }).catch(() => null);
  DL.Academico = {
    cursos, normalizar, formatar, badge, selecionar, carregar, pronto,
    atual: () => ({ ...estado }),
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    async salvar(dados, contaEsperada) {
      const d = normalizar(dados);
      if (!d.curso) throw new Error('Escolha um curso e um período válidos.');
      const s = await pronto;
      if (!s || !s.client) throw new Error('Entre na sua conta para salvar a tag.');
      const token = versao, uid = contaEsperada || (usuario && usuario.id);
      const tarefa = fila.catch(() => {}).then(async () => {
        const sessao = await s.client.auth.getSession();
        const user = sessao.data && sessao.data.session && sessao.data.session.user;
        if (sessao.error) throw sessao.error;
        if (!uid || !user || user.id !== uid || token !== versao) throw new Error('A conta mudou. Abra o perfil novamente.');
        const result = await s.client.auth.updateUser({ data: d });
        if (result.error) throw result.error;
        if (token !== versao) throw new Error('A conta mudou.');
        carregar({ ...user, user_metadata: { ...user.user_metadata, ...d } });
        return { ...d };
      });
      fila = tarefa;
      return tarefa;
    },
  };
})();
