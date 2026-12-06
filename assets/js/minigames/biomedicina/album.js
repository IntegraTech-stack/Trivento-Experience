/* Trivento Experience — BIOMEDICINA · o ÁLBUM DE BIOMEDICINA e o LIVRO DE DESCOBERTAS (a mesma tela).
   As figurinhas vêm de DL.BioDados.album; as ganhas ficam em Bio.salvo (localStorage).
   Bio.telaAlbum({ grupo: 'microscopio' | 'emergencia' | null (todas), titulo, voltar() })
   Figurinha ganha: desenho + nome + frase (toque para ler). A que falta: silhueta escura com "?". */
(function () {
  'use strict';
  const DL = window.DL, Bio = DL.Bio, C = Bio.COR, R = Bio.R;

  Bio.telaAlbum = function (o) {
    const D = DL.BioDados;
    const lista = () => D.album.filter((x) => !o.grupo || x.grupo === o.grupo);
    let rolagem = 0, arrasto = null, sel = -1, aberta = null; // aberta: { it, k (virada), verso }
    // a grade: tamanho de cada figurinha e colunas pela largura da tela
    function grade() {
      const W = Bio.W, tam = W >= 300 ? 42 : 38, passoX = tam + 14, cols = Math.max(2, Math.floor((W - 12) / passoX));
      const x0 = Math.round((W - cols * passoX + 14) / 2), y0 = Bio.ALT_BARRA + 30, passoY = tam + 24;
      return { tam, passoX, passoY, cols, x0, y0 };
    }
    const CQ = () => DL.BioDados.CONQUISTAS || [];
    function fimFigurinhas() { const G = grade(), n = lista().length; return G.y0 + Math.ceil(n / G.cols) * G.passoY; }
    function maxRolagem() { return Math.max(0, fimFigurinhas() + 30 + CQ().length * 16 + 34 - Bio.H); }
    function posicao(i) { const G = grade(); return [G.x0 + (i % G.cols) * G.passoX, G.y0 + Math.floor(i / G.cols) * G.passoY - rolagem]; }
    const tela = {
      titulo: o.titulo || 'Álbum de Biomedicina',
      entrar() { rolagem = 0; sel = -1; },
      update(dt) { rolagem = Bio.clamp(rolagem, 0, maxRolagem()); if (aberta) aberta.k = Math.min(1, aberta.k + dt * 2.5); },
      draw(g, t) {
        // fundo: papel de caderno
        R(g, 0, 0, Bio.W, Bio.H, '#e9dcc0');
        for (let y = Bio.ALT_BARRA + 8 - (rolagem % 10); y < Bio.H; y += 10) R(g, 0, y, Bio.W, 1, 'rgba(120,150,200,0.25)');
        R(g, 14, 0, 1, Bio.H, 'rgba(216,67,59,0.35)');
        const itens = lista(), tem = itens.filter((x) => Bio.salvo.tem(x.id)).length;
        Bio.escreve(g, 'Achadas: ' + tem + '/' + itens.length, Bio.W / 2, Bio.ALT_BARRA + 10 - rolagem, C.tinta, { alinha: 'c' });
        const G = grade();
        itens.forEach((it, i) => {
          const [x, y] = posicao(i), ganhou = Bio.salvo.tem(it.id);
          if (y > Bio.H || y + G.tam + 20 < Bio.ALT_BARRA) return;
          const sobe = sel === i ? -2 : 0;
          // a moldura na cor da raridade
          if (ganhou && Bio.Jogo) { const rr = Bio.Jogo.RAR[it.raridade] || Bio.Jogo.RAR.comum; R(g, x - 2, y + sobe - 2, G.tam + 4, G.tam + 4, rr.cor); }
          Bio.Arte.figurinha(g, it, x, y + sobe, G.tam, t, !ganhou);
          // o nome embaixo (curto)
          let nome = ganhou ? it.nome : '???';
          while (nome.length > 3 && Bio.larg(nome, 1) > G.passoX - 2) nome = nome.slice(0, -1);
          if (ganhou && nome !== it.nome) nome = nome.slice(0, -1) + '.';
          Bio.escreve(g, nome, x + G.tam / 2, y + G.tam + 5, ganhou ? C.tinta : C.cinzaE, { alinha: 'c' });
        });
        // o rank e as CONQUISTAS (embaixo das figurinhas)
        if (Bio.Jogo) {
          let cy = fimFigurinhas() + 6 - rolagem;
          Bio.Jogo.seloRank(g, 20, cy, t);
          const nc = CQ().filter((c) => Bio.salvo.temConquista(c.id)).length;
          Bio.escreve(g, 'Conquistas: ' + nc + '/' + CQ().length, Bio.W - 12, cy + 3, C.tinta, { alinha: 'd' });
          cy += 20;
          CQ().forEach((c) => {
            const tem = Bio.salvo.temConquista(c.id);
            g.globalAlpha = tem ? 1 : 0.4;
            Bio.Arte.icone(g, c.icone, 20, cy, 1);
            Bio.escreve(g, c.nome, 36, cy + 3, C.tinta);
            Bio.escreve(g, tem ? c.desc : '???', Math.min(Bio.W - 12, 140) > 120 ? 120 : 36, cy + 3, C.cinzaE);
            g.globalAlpha = 1;
            cy += 16;
          });
        }
        // a carta aberta (virando): de frente; tocar vira para o verso; tocar fora fecha
        if (aberta) {
          g.globalAlpha = 0.6; R(g, 0, 0, Bio.W, Bio.H, '#07040c'); g.globalAlpha = 1;
          const h = Math.min(Bio.H - Bio.ALT_BARRA - 40, 150), w = Math.round(h * 0.72);
          Bio.Jogo.carta(g, aberta.it, Bio.W / 2, Bio.ALT_BARRA + 14 + h / 2, w, h, aberta.k, t, aberta.verso);
          Bio.escreve(g, aberta.verso ? 'Toque para fechar' : 'Toque para virar', Bio.W / 2, Bio.ALT_BARRA + 22 + h, C.cremeC, { alinha: 'c' });
        }
      },
      toque(tipo, x, y) {
        if (aberta) { if (tipo === 'down') { if (!aberta.verso && aberta.k >= 1) { aberta.verso = true; Bio.som('cartao'); } else if (aberta.k >= 1) { aberta = null; sel = -1; } } return; }
        if (tipo === 'down') { arrasto = { y, r0: rolagem, moveu: false }; return; }
        if (!arrasto) return;
        if (tipo === 'move') { const d = arrasto.y - y; if (Math.abs(d) > 4) arrasto.moveu = true; if (arrasto.moveu) rolagem = Bio.clamp(arrasto.r0 + d, 0, maxRolagem()); return; }
        if (tipo === 'up' && !arrasto.moveu) {
          const G = grade(), itens = lista();
          itens.forEach((it, i) => {
            const [ix, iy] = posicao(i);
            if (!Bio.dentro(x, y, [ix, iy, G.tam, G.tam + 12])) return;
            sel = i;
            if (Bio.salvo.tem(it.id)) { aberta = { it, k: 0, verso: false }; Bio.som('cartao'); }
            else { Bio.flutua('Ainda não achou!', ix + G.tam / 2, iy, C.vermelhoC); Bio.som('errado'); sel = -1; }
          });
        }
        if (tipo === 'up' || tipo === 'cancel') arrasto = null;
      },
      botoes: [new Bio.Botao({ rotulo: 'Voltar', icone: 'voltar', cor: C.amarelo, principal: true, r: () => [8, Bio.H - 26, 76, 20], acao: () => o.voltar && o.voltar() })],
    };
    return tela;
  };
})();
