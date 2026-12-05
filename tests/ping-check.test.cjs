/* node tests/ping-check.test.cjs — roteamento por latência (assets/js/online/pingCheck.js) */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.join(__dirname, '..');
const codigo = fs.readFileSync(path.join(raiz, 'assets/js/online/pingCheck.js'), 'utf8');

function criarAmbiente({ polos = [], prontoValue, fetchImpl, tempoInicial = 1_000_000 }) {
  let agoraMs = tempoInicial;
  let perfMs = 0;
  let consultasSupa = 0;
  const chamadasFetch = [];
  const avisos = [];

  class FakeDate extends Date {
    static now() { return agoraMs; }
  }

  class FakeAbortController {
    constructor() {
      this.signal = { aborted: false, listeners: [] };
      this.signal.addEventListener = (ev, fn) => {
        if (ev === 'abort') this.signal.listeners.push(fn);
      };
    }
    abort() {
      this.signal.aborted = true;
      for (const fn of this.signal.listeners) fn();
    }
  }

  const client = {
    from(tabela) {
      assert.strictEqual(tabela, 'servidores_polos_online');
      return {
        select() {
          consultasSupa++;
          return Promise.resolve({ data: polos, error: null });
        },
      };
    },
  };

  const windowObj = {
    DL: {
      Supa: {
        pronto: prontoValue !== undefined ? Promise.resolve(prontoValue) : Promise.resolve({ client, user: { id: 'u1' } }),
      },
    },
  };

  const pendentes = [];
  let drenando = false;

  function agendarDreno() {
    if (drenando) return;
    drenando = true;
    setTimeout(async () => {
      while (pendentes.length) {
        pendentes.sort((a, b) => a.tFim - b.tFim);
        const prox = pendentes.shift();
        if (prox.tFim > perfMs) perfMs = prox.tFim;
        prox.completar();
        for (let k = 0; k < 6; k++) await Promise.resolve();
      }
      drenando = false;
    }, 0);
  }

  const ctx = {
    window: windowObj,
    URL,
    Date: FakeDate,
    AbortController: FakeAbortController,
    setTimeout,
    clearTimeout,
    performance: {
      now: () => perfMs,
    },
    console: {
      warn: (...args) => avisos.push(args.join(' ')),
      error: (...args) => avisos.push(args.join(' ')),
      log: () => {},
    },
    fetch: (url, opts) => {
      chamadasFetch.push({ url, opts });
      const tInicio = perfMs;
      return new Promise((resolve, reject) => {
        let atraso = 0;
        let resultado = null;
        let erro = null;
        Promise.resolve(
          fetchImpl(url, opts, {
            avancarPerf: (ms) => { atraso += ms; },
          })
        ).then(
          (r) => { resultado = r; },
          (e) => { erro = e; }
        ).finally(() => {
          pendentes.push({
            tFim: tInicio + atraso,
            completar: () => (erro ? reject(erro) : resolve(resultado)),
          });
          agendarDreno();
        });
      });
    },
  };

  vm.runInNewContext(codigo, ctx, { filename: 'pingCheck.js' });
  return {
    PingCheck: windowObj.DL.Online.PingCheck,
    chamadasFetch,
    avisos,
    getConsultasSupa: () => consultasSupa,
    avancarDate: (ms) => { agoraMs += ms; },
  };
}

let ok = 0;
async function testar(nome, fn) {
  await fn();
  ok++;
  console.log('ok -', nome);
}

(async () => {
  await testar('escolhe o menor ping (descarta 1a amostra de aquecimento e usa mediana)', async () => {
    const amostrasPorUrl = {
      'https://sp.trivento.test/ping': [500, 40, 60],     // mediana = 50
      'https://canaa.trivento.test/ping': [300, 15, 25],  // mediana = 20 (menor)
      'https://mg.trivento.test/ping': [200, 80, 100],    // mediana = 90
    };
    const contadores = {};
    const env = criarAmbiente({
      polos: [
        { id: '1', polo: 'SP', url_endpoint: 'https://sp.trivento.test/', ultima_atualizacao: '2026-12-05T00:00:00Z' },
        { id: '2', polo: 'Canaã', url_endpoint: 'https://canaa.trivento.test', ultima_atualizacao: '2026-12-05T00:00:00Z' },
        { id: '3', polo: 'MG', url_endpoint: 'https://mg.trivento.test', ultima_atualizacao: '2026-12-05T00:00:00Z' },
      ],
      fetchImpl: async (url, opts, { avancarPerf }) => {
        assert.strictEqual(opts.method, 'GET');
        assert.strictEqual(opts.mode, 'cors');
        assert.strictEqual(opts.cache, 'no-store');
        const i = contadores[url] || 0;
        contadores[url] = i + 1;
        avancarPerf(amostrasPorUrl[url][i]);
        return { ok: true, status: 204 };
      },
    });

    const escolhido = JSON.parse(JSON.stringify(await env.PingCheck.escolherPolo()));
    assert.deepStrictEqual(escolhido, {
      id: '2',
      polo: 'Canaã',
      url: 'https://canaa.trivento.test',
      ping: 20,
    });
    assert.strictEqual(env.chamadasFetch.length, 9);
  });

  await testar('ignora falhas de rede, status nao-ok e timeout', async () => {
    const env = criarAmbiente({
      polos: [
        { id: '1', polo: 'ErroRede', url_endpoint: 'https://erro.trivento.test' },
        { id: '2', polo: 'Status502', url_endpoint: 'https://badgw.trivento.test' },
        { id: '3', polo: 'Timeout', url_endpoint: 'https://lento.trivento.test' },
        { id: '4', polo: 'Bom', url_endpoint: 'https://bom.trivento.test' },
      ],
      fetchImpl: async (url, opts, { avancarPerf }) => {
        if (url.includes('erro.')) throw new Error('ECONNREFUSED');
        if (url.includes('badgw.')) return { ok: false, status: 502 };
        if (url.includes('lento.')) {
          return new Promise((_, reject) => {
            opts.signal.addEventListener('abort', () => reject(new Error('AbortError')));
          });
        }
        avancarPerf(30);
        return { ok: true, status: 204 };
      },
    });

    const escolhido = JSON.parse(JSON.stringify(await env.PingCheck.escolherPolo()));
    assert.deepStrictEqual(escolhido, {
      id: '4',
      polo: 'Bom',
      url: 'https://bom.trivento.test',
      ping: 30,
    });
  });

  await testar('descarta http nao local e aceita https, localhost e 127.0.0.1', async () => {
    const env = criarAmbiente({
      polos: [
        { id: '1', polo: 'HttpExterno', url_endpoint: 'http://polo.trivento.test:8787' },
        { id: '2', polo: 'HttpLan', url_endpoint: 'http://192.168.0.10:8787' },
        { id: '3', polo: 'Localhost', url_endpoint: 'http://localhost:8787' },
      ],
      fetchImpl: async (url, opts, { avancarPerf }) => {
        avancarPerf(12);
        return { ok: true, status: 204 };
      },
    });

    assert.strictEqual(await env.PingCheck.medir('http://polo.trivento.test:8787'), Infinity);
    assert.strictEqual(await env.PingCheck.medir('http://192.168.0.10:8787'), Infinity);
    assert.strictEqual(await env.PingCheck.medir('ftp://polo.trivento.test'), Infinity);
    assert.strictEqual(await env.PingCheck.medir('http://127.0.0.1:8787'), 12);

    const escolhido = JSON.parse(JSON.stringify(await env.PingCheck.escolherPolo()));
    assert.deepStrictEqual(escolhido, {
      id: '3',
      polo: 'Localhost',
      url: 'http://localhost:8787',
      ping: 12,
    });
    assert.ok(env.chamadasFetch.every((c) => c.url.startsWith('http://127.0.0.1:8787/') || c.url.startsWith('http://localhost:8787/')));
  });

  await testar('retorna null sem polos e quando offline (DL.Supa.pronto = null)', async () => {
    const envVazio = criarAmbiente({ polos: [], fetchImpl: async () => ({ ok: true, status: 204 }) });
    assert.deepStrictEqual(JSON.parse(JSON.stringify(await envVazio.PingCheck.listar())), []);
    assert.strictEqual(await envVazio.PingCheck.escolherPolo(), null);
    assert.strictEqual(envVazio.chamadasFetch.length, 0);

    const envOffline = criarAmbiente({ prontoValue: null, fetchImpl: async () => ({ ok: true, status: 204 }) });
    assert.deepStrictEqual(JSON.parse(JSON.stringify(await envOffline.PingCheck.listar())), []);
    assert.strictEqual(await envOffline.PingCheck.escolherPolo(), null);
  });

  await testar('cache em memoria de 60 s evita novas consultas e medicoes ate expirar', async () => {
    let pingAtual = 25;
    const env = criarAmbiente({
      polos: [{ id: '1', polo: 'Canaã', url_endpoint: 'https://canaa.trivento.test' }],
      fetchImpl: async (url, opts, { avancarPerf }) => {
        avancarPerf(pingAtual);
        return { ok: true, status: 204 };
      },
    });

    const r1 = await env.PingCheck.escolherPolo();
    assert.strictEqual(r1.ping, 25);
    assert.strictEqual(env.getConsultasSupa(), 1);
    assert.strictEqual(env.chamadasFetch.length, 3);

    env.avancarDate(30_000);
    pingAtual = 10;
    const r2 = await env.PingCheck.escolherPolo();
    assert.strictEqual(r2.ping, 25);
    assert.strictEqual(env.getConsultasSupa(), 1);
    assert.strictEqual(env.chamadasFetch.length, 3);

    env.avancarDate(30_000); // total 60_000 ms
    const r3 = await env.PingCheck.escolherPolo();
    assert.strictEqual(r3.ping, 10);
    assert.strictEqual(env.getConsultasSupa(), 2);
    assert.strictEqual(env.chamadasFetch.length, 6);
  });

  console.log(ok + ' testes ok');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
