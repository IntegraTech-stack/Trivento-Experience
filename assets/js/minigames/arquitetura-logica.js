/* Casa em Reforma: modelo independente de DOM/canvas. Coordenadas em células.
   getState() retorna cópias; alterações passam por place/remove/entregar/reset.
   Estruturas ocupam células, portas são transitáveis. Reembolso integral apenas
   de itens comprados; a estrutura original não gera crédito ao ser demolida. */
(function () {
  'use strict';
  const Arq = window.ArqObra = window.ArqObra || {};
  const categorias = ['Pisos', 'Paredes/Aberturas', 'Móveis', 'Decoração'];
  const rotacoes = ['N', 'L', 'S', 'O'];
  const catalogo = [
    ['piso-madeira', 'Madeira', 0, 20, 'piso', 1, 1, false],
    ['piso-porcelanato', 'Porcelanato', 0, 30, 'piso', 1, 1, false],
    ['piso-cimento', 'Cimento queimado', 0, 15, 'piso', 1, 1, false],
    ['piso-grama', 'Grama externa', 0, 10, 'piso', 1, 1, false],
    ['parede', 'Parede', 1, 100, 'parede', 1, 1, true],
    ['porta', 'Porta', 1, 180, 'parede', 1, 1, false],
    ['janela', 'Janela', 1, 150, 'parede', 1, 1, true],
    ['sofa', 'Sofá', 2, 450, 'movel', 2, 1, true],
    ['mesa-centro', 'Mesa de centro', 2, 200, 'movel', 2, 1, true],
    ['poltrona', 'Poltrona', 2, 250, 'movel', 1, 1, true],
    ['estante', 'Estante', 2, 300, 'movel', 2, 1, true],
    ['planta', 'Planta decorativa', 3, 80, 'movel', 1, 1, true],
    ['tapete', 'Tapete', 3, 120, 'movel', 2, 2, false],
  ].map(([id, nome, categoria, preco, tipo, width, height, bloqueia]) => Object.freeze({
    id, nome, categoria: categorias[categoria], preco, spriteId: id, tipo,
    width, height, footprint: Object.freeze({ width, height }), bloqueia,
  }));
  Object.freeze(catalogo);
  const briefing = Object.freeze({
    titulo: 'Uma sala para receber',
    texto: 'Renove a sala com madeira, luz natural e um ambiente acolhedor, dentro do orçamento.',
    orcamento: 6000,
    metas: Object.freeze(['Trocar os 48 pisos da sala por madeira', 'Instalar 2 janelas no perímetro da casa',
      'Posicionar 1 sofá na sala', 'Posicionar 1 mesa de centro na sala', 'Decorar a sala com 2 plantas']),
  });
  const copy = (v) => JSON.parse(JSON.stringify(v));
  const itemOf = (item) => catalogo.find((i) => i.id === (typeof item === 'string' ? item : item && item.id));
  const fail = (motivo) => ({ ok: false, motivo });

  function criar() {
    let state, nextId = 1;
    const listeners = new Set();
    const inside = (x, y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < 12 && y < 10;
    const sala = (x, y) => x >= 2 && x <= 9 && y >= 2 && y <= 7;
    const borda = (x, y) => x >= 1 && x <= 10 && y >= 1 && y <= 8 && (x === 1 || x === 10 || y === 1 || y === 8);
    const cells = (item, x, y, rot) => {
      const horizontal = rot === 'N' || rot === 'S';
      const w = horizontal ? item.width : item.height, h = horizontal ? item.height : item.width;
      const result = [];
      for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) result.push({ x: x + dx, y: y + dy });
      return result;
    };
    const furnitureAt = (x, y) => state.moveis.find((m) => m.cells.some((c) => c.x === x && c.y === y));
    const getState = () => copy(state);
    function emit(tipo) {
      // Um observador não deve impedir o recebimento pelos demais nem desfazer a compra.
      for (const listener of Array.from(listeners)) {
        try { listener(getState(), tipo); } catch (error) {
          if (typeof console !== 'undefined' && console.error) console.error('ArqObra.onChange:', error);
        }
      }
    }
    function reset() {
      nextId = 1;
      state = { width: 12, height: 10, entrada: { x: 5, y: 8 },
        areaSala: { x: 2, y: 2, width: 8, height: 6 }, orcamento: 6000, saldo: 6000,
        entregue: false, concluido: false, pisos: [], paredes: [], moveis: [] };
      for (let y = 0; y < 10; y++) {
        state.pisos[y] = []; state.paredes[y] = [];
        for (let x = 0; x < 12; x++) {
          state.pisos[y][x] = { itemId: sala(x, y) ? 'piso-cimento' : 'piso-grama', pago: 0 };
          state.paredes[y][x] = borda(x, y) ? { itemId: x === 5 && y === 8 ? 'porta' : 'parede', rot: 'N', pago: 0 } : null;
        }
      }
      emit('reset');
      return getState();
    }
    function canPlace(item, x, y, rot) {
      if (state.entregue) return fail('A obra já foi entregue.');
      const def = itemOf(item);
      if (!def) return fail('Item desconhecido.');
      rot = rot == null ? 'N' : rot;
      if (!rotacoes.includes(rot)) return fail('Rotação inválida: use N, L, S ou O.');
      if (!inside(x, y)) return fail('Escolha uma célula dentro do terreno.');
      const footprint = cells(def, x, y, rot);
      if (footprint.some((c) => !inside(c.x, c.y))) return fail('O objeto ultrapassa o terreno.');
      let refund = 0;
      if (def.tipo === 'piso') {
        if (state.pisos[y][x] && state.pisos[y][x].itemId === def.id) return fail('Esse piso já está aplicado.');
        refund = state.pisos[y][x] ? state.pisos[y][x].pago : 0;
      } else if (def.tipo === 'parede') {
        if (x === 5 && y === 8 && def.id !== 'porta') return fail('Mantenha a porta de entrada livre.');
        if (furnitureAt(x, y)) return fail('Há um móvel ocupando essa célula.');
        if (def.id !== 'parede' && !borda(x, y) && !state.paredes[y][x]) return fail('Instale a abertura em uma parede ou no perímetro.');
        const old = state.paredes[y][x];
        if (old && old.itemId === def.id && old.rot === rot) return fail('Essa estrutura já está aplicada.');
        refund = old ? old.pago : 0;
      } else {
        if (footprint.some((c) => !sala(c.x, c.y))) return fail('Posicione a mobília dentro da sala.');
        if (footprint.some((c) => state.paredes[c.y][c.x] || furnitureAt(c.x, c.y))) return fail('O espaço está ocupado.');
        if (footprint.some((c) => !state.pisos[c.y][c.x])) return fail('Aplique um piso antes de colocar o móvel.');
      }
      if (state.saldo + refund < def.preco) return fail('Saldo insuficiente. Venda um item ou escolha outro acabamento.');
      return { ok: true, motivo: '', custo: def.preco - refund, reembolso: refund, cells: footprint };
    }
    function place(item, x, y, rot) {
      rot = rot == null ? 'N' : rot;
      const check = canPlace(item, x, y, rot);
      if (!check.ok) return check;
      const def = itemOf(item);
      const placed = { id: 'obra-' + nextId++, itemId: def.id, x, y, rot, pago: def.preco };
      if (def.tipo === 'movel') { placed.cells = check.cells; state.moveis.push(placed); }
      else state[def.tipo === 'piso' ? 'pisos' : 'paredes'][y][x] = placed;
      state.saldo -= check.custo;
      emit('place');
      return { ok: true, motivo: '', item: copy(placed), custo: check.custo };
    }
    // Sem camada explícita: móvel > estrutura > piso. O piso sob móveis é protegido.
    function remove(x, y, camada) {
      if (state.entregue) return fail('A obra já foi entregue.');
      if (!inside(x, y)) return fail('Escolha uma célula dentro do terreno.');
      if (camada != null && !['movel', 'moveis', 'parede', 'paredes', 'piso', 'pisos'].includes(camada)) return fail('Camada inválida.');
      const movel = furnitureAt(x, y);
      let removed;
      if (movel && (!camada || camada === 'movel' || camada === 'moveis')) {
        removed = movel; state.moveis.splice(state.moveis.indexOf(movel), 1);
      } else if ((!camada || camada === 'parede' || camada === 'paredes') && state.paredes[y][x]) {
        if (x === 5 && y === 8) return fail('Mantenha a porta de entrada livre.');
        removed = state.paredes[y][x]; state.paredes[y][x] = null;
      } else if ((!camada || camada === 'piso' || camada === 'pisos') && state.pisos[y][x]) {
        if (movel) return fail('Remova o móvel antes de demolir o piso.');
        removed = state.pisos[y][x]; state.pisos[y][x] = null;
      }
      if (!removed) return fail('Não há item para remover nessa camada.');
      state.saldo += removed.pago;
      emit('remove');
      return { ok: true, motivo: '', reembolso: removed.pago, item: copy(removed) };
    }
    function isBlocked(x, y) {
      if (!inside(x, y)) return true;
      const wall = state.paredes[y][x], furniture = furnitureAt(x, y);
      return !!((wall && itemOf(wall.itemId).bloqueia) || (furniture && itemOf(furniture.itemId).bloqueia));
    }
    function getChecklist() {
      let madeira = 0, janelas = 0;
      for (let y = 0; y < 10; y++) for (let x = 0; x < 12; x++) {
        if (sala(x, y) && state.pisos[y][x] && state.pisos[y][x].itemId === 'piso-madeira') madeira++;
        if (borda(x, y) && state.paredes[y][x] && state.paredes[y][x].itemId === 'janela') janelas++;
      }
      const count = (id) => state.moveis.filter((m) => m.itemId === id).length;
      return [
        ['pisos', madeira, 48], ['janelas', janelas, 2], ['sofa', count('sofa'), 1],
        ['mesa', count('mesa-centro'), 1], ['plantas', count('planta'), 2],
      ].map(([id, atual, total], i) => ({ id, texto: briefing.metas[i], atual, total, ok: atual >= total }));
    }
    function getHint() {
      const meta = getChecklist().find((m) => !m.ok);
      if (!meta) return { texto: state.entregue ? 'Obra entregue! Aproveite a casa.' : 'Todas as metas foram cumpridas. Entregue a obra!', celula: null };
      const itemId = { pisos: 'piso-madeira', janelas: 'janela', sofa: 'sofa', mesa: 'mesa-centro', plantas: 'planta' }[meta.id];
      for (let y = 0; y < 10; y++) for (let x = 0; x < 12; x++) {
        if (meta.id === 'pisos' && !sala(x, y)) continue;
        if (meta.id === 'janelas' && (!borda(x, y) || (state.paredes[y][x] && state.paredes[y][x].itemId === 'janela'))) continue;
        for (const rot of rotacoes) if (canPlace(itemId, x, y, rot).ok) {
          return { texto: meta.texto + '. Experimente a célula destacada.', metaId: meta.id, itemId, x, y, rot, celula: { x, y } };
        }
      }
      return { texto: meta.texto + '. Venda ou remova itens para liberar espaço e orçamento.', metaId: meta.id, itemId, celula: null };
    }
    function entregar() {
      if (state.entregue) return fail('A obra já foi entregue.');
      if (!getChecklist().every((m) => m.ok)) return fail('Complete todas as metas da prancheta antes de entregar.');
      state.entregue = true; state.concluido = true;
      emit('entregar');
      return { ok: true, motivo: '', saldo: state.saldo };
    }
    reset();
    return { catalogo, categorias: categorias.slice(), rotacoes: rotacoes.slice(), briefing,
      criar, reset, getState, canPlace, place, remove, isBlocked, getChecklist, getHint, entregar,
      getFootprint: (item, x, y, rot) => {
        const def = itemOf(item);
        return def && inside(x, y) && rotacoes.includes(rot || 'N') ? cells(def, x, y, rot || 'N') : [];
      },
      getCollisionMatrix: () => Array.from({ length: 10 }, (_, y) => Array.from({ length: 12 }, (_, x) => isBlocked(x, y))),
      onChange: (fn) => {
        if (typeof fn !== 'function') throw new TypeError('onChange espera uma função.');
        listeners.add(fn); return () => listeners.delete(fn);
      },
      get saldo() { return state.saldo; }, get entregue() { return state.entregue; },
      get concluido() { return state.concluido; },
    };
  }
  Arq.Logica = criar();
})();
