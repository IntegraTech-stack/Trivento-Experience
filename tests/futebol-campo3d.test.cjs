const assert = require('node:assert/strict');
const test = require('node:test');

const Campo3D = require('../assets/js/minigames/futebol-campo3d.js');

function criarMockCtx() {
  const calls = [];
  return {
    calls,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    createLinearGradient() {
      return { addColorStop() {} };
    },
    fillRect(x, y, w, h) { calls.push(['fillRect', x, y, w, h]); },
    beginPath() { calls.push(['beginPath']); },
    moveTo(x, y) { calls.push(['moveTo', x, y]); },
    lineTo(x, y) { calls.push(['lineTo', x, y]); },
    closePath() { calls.push(['closePath']); },
    fill() { calls.push(['fill']); },
    stroke() { calls.push(['stroke']); },
    ellipse(x, y, rx, ry) { calls.push(['ellipse', x, y, rx, ry]); },
  };
}

test('camera projeta campo na horizontal com perspectiva leve', () => {
  Campo3D.resetCamera();
  const q = Campo3D.QUADRA_PADRAO;
  const cam = Campo3D.camera(1280, 720, q.w / 2, q.h / 2, q);

  assert.equal(typeof cam.toS, 'function');
  assert.ok(cam.escala > 0);

  // Horizontal: gol A (y=0) fica à esquerda do gol B (y=q.h)
  const golA = cam.toS(q.w / 2, 0, 0);
  const golB = cam.toS(q.w / 2, q.h, 0);
  assert.ok(golA.x < golB.x, 'y=0 deve ficar à esquerda de y=q.h');

  // Perspectiva: borda superior (x=0) tem escala menor que borda inferior (x=q.w)
  const fundo = cam.toS(0, q.h / 2, 0);
  const frente = cam.toS(q.w, q.h / 2, 0);
  assert.ok(fundo.s < frente.s, 'fundo deve ter escala menor que a frente');
  assert.ok(fundo.y < frente.y, 'x=0 deve ficar acima de x=q.w');

  // Altura (z > 0) sobe na tela (y menor)
  const chao = cam.toS(q.w / 2, q.h / 2, 0);
  const alto = cam.toS(q.w / 2, q.h / 2, 12);
  assert.ok(alto.y < chao.y, 'z > 0 deve projetar para cima na tela');
});

test('camera respeita limites das bordas do campo', () => {
  Campo3D.resetCamera();
  const q = Campo3D.QUADRA_PADRAO;
  const camEsq = Campo3D.camera(1280, 720, -100, -100, q);
  assert.ok(camEsq.camY > 0, 'camY deve ser limitado perto da borda esquerda');
  assert.ok(camEsq.camX > 0, 'camX deve ser limitado perto da borda superior');

  Campo3D.resetCamera();
  const camDir = Campo3D.camera(1280, 720, 500, 500, q);
  assert.ok(camDir.camY < q.h, 'camY deve ser limitado perto da borda direita');
  assert.ok(camDir.camX < q.w, 'camX deve ser limitado perto da borda inferior');
});

test('desenharCampo e desenharGol renderizam sem erros no canvas 2D', () => {
  Campo3D.resetCamera();
  const q = Campo3D.QUADRA_PADRAO;
  const cam = Campo3D.camera(1280, 720, q.w / 2, q.h / 2, q);
  const ctx = criarMockCtx();

  Campo3D.desenharCampo(ctx, cam, q, 1.5);
  assert.ok(ctx.calls.length > 50, 'deve emitir comandos de desenho do campo e gols');

  const ctxGol = criarMockCtx();
  Campo3D.desenharGol(ctxGol, cam, 'N', q);
  Campo3D.desenharGol(ctxGol, cam, 'S', q);
  assert.ok(ctxGol.calls.length > 20, 'deve emitir comandos de desenho para ambos os gols');
});
