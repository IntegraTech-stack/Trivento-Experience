/* ADS: regras locais de cabeamento e roteamento, sem executar comandos ou acessar a rede. */
(function () {
  'use strict';
  const DL = window.DL = window.DL || {};
  const CABOS = [
    { id: 'aulas', nome: 'Aulas', codigo: '01', tom: 'laranja' },
    { id: 'backup', nome: 'Backup', codigo: '02', tom: 'claro' },
    { id: 'gestao', nome: 'Gestão', codigo: '03', tom: 'verde' },
    { id: 'wifi', nome: 'Wi-Fi', codigo: '04', tom: 'ouro' },
  ];
  const COLUNAS = 5, LINHAS = 4;
  const PASSOS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const CAMINHO = [5, 6, 11, 12, 13, 8, 3, 4];
  const MODELO = [
    ['curva', 0], ['curva', 2], ['firewall', 0], ['curva', 3], ['nuvem', 0],
    ['cliente', 0], ['curva', 1], ['firewall', 0], ['reta', 1], ['firewall', 0],
    ['reta', 0], ['curva', 2], ['reta', 0], ['curva', 1], ['curva', 2],
    ['firewall', 0], ['curva', 0], ['firewall', 0], ['reta', 1], ['curva', 0],
  ];
  function criar() {
    return { cabos: {}, nos: MODELO.map(([tipo, giro]) => ({ tipo, giro })), movimentos: 0 };
  }
  function conectar(estado, origem, destino) {
    if (!CABOS.some((c) => c.id === origem) || origem !== destino) return false;
    if (!estado.cabos[origem]) { estado.cabos[origem] = destino; estado.movimentos++; }
    return true;
  }
  function cabeado(estado) { return CABOS.every((c) => estado.cabos[c.id] === c.id); }
  function portas(no) {
    if (!no) return [];
    if (no.tipo === 'cliente') return [1];
    if (no.tipo === 'nuvem') return [3];
    if (no.tipo === 'firewall') return [];
    return (no.tipo === 'reta' ? [0, 2] : [0, 1]).map((d) => (d + no.giro) % 4);
  }
  function girar(estado, indice) {
    const no = estado.nos[indice];
    if (!no || !['reta', 'curva'].includes(no.tipo)) return false;
    no.giro = (no.giro + 1) % 4;
    estado.movimentos++;
    return true;
  }
  function testar(estado) {
    if (!cabeado(estado)) return { ok: false, motivo: 'cabos', caminho: [] };
    const visitados = new Set(), caminho = [];
    let indice = 5, entrada = null;
    while (!visitados.has(indice)) {
      visitados.add(indice); caminho.push(indice);
      const no = estado.nos[indice], saidas = portas(no);
      if (no.tipo === 'nuvem') return { ok: true, motivo: 'entregue', caminho };
      const direcao = saidas.find((d) => d !== entrada);
      if (direcao == null) return { ok: false, motivo: 'desconectado', caminho };
      const [dx, dy] = PASSOS[direcao], x = indice % COLUNAS + dx, y = Math.floor(indice / COLUNAS) + dy;
      if (x < 0 || y < 0 || x >= COLUNAS || y >= LINHAS) return { ok: false, motivo: 'borda', caminho };
      const proximo = y * COLUNAS + x;
      if (estado.nos[proximo].tipo === 'firewall') return { ok: false, motivo: 'firewall', caminho, bloqueio: proximo };
      entrada = (direcao + 2) % 4;
      if (!portas(estado.nos[proximo]).includes(entrada)) return { ok: false, motivo: 'desconectado', caminho, bloqueio: proximo };
      indice = proximo;
    }
    return { ok: false, motivo: 'loop', caminho };
  }
  function dica(estado) {
    const cabo = CABOS.find((c) => !estado.cabos[c.id]);
    if (cabo) return { cabo: cabo.id, texto: 'Conecte ' + cabo.codigo + ' · ' + cabo.nome + ' à porta com o mesmo número e nome. As cores também ajudam.' };
    for (let i = 1; i < CAMINHO.length - 1; i++) {
      const atual = CAMINHO[i], antes = CAMINHO[i - 1], depois = CAMINHO[i + 1];
      const direcao = (outro) => PASSOS.findIndex(([dx, dy]) => atual % COLUNAS + dx === outro % COLUNAS && Math.floor(atual / COLUNAS) + dy === Math.floor(outro / COLUNAS));
      const precisa = [direcao(antes), direcao(depois)], tem = portas(estado.nos[atual]);
      if (!precisa.every((d) => tem.includes(d))) {
        const nomes = ['cima', 'direita', 'baixo', 'esquerda'];
        return { no: atual, texto: 'No nó destacado, una ' + nomes[precisa[0]] + ' e ' + nomes[precisa[1]] + '. O pacote deve contornar os firewalls pelo corredor de baixo.' };
      }
    }
    return { texto: 'O caminho está livre! Clique em Enviar ping para testar a entrega até a nuvem.' };
  }
  DL.AdsRedeLogic = { CABOS, COLUNAS, LINHAS, criar, conectar, cabeado, portas, girar, testar, dica };
})();
