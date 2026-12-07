const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '..');
function setup(raw = null) {
  const registrations = [], window = { DL: { DataLabADS: { registrar: (t) => registrations.push(t), atualizar() {} } } };
  for (const name of ['data', 'core', '']) {
    const file = 'datalab-console' + (name ? '-' + name : '') + '.js';
    vm.runInNewContext(fs.readFileSync(path.join(root, 'assets/js/minigames', file), 'utf8'), { window, localStorage: { getItem: () => raw } });
  }
  return { C: window.DL.DataLabConsoleCore, registrations, api: window.DL.DataLabConsole };
}
const { C, registrations, api } = setup();
assert.equal(C.lessons.length, 6);
assert.ok(C.lessons.every((l) => l.id.startsWith('est_') && l.complete === 'lesson'));
assert.equal(registrations[0].id, 'datalab_console');
assert.equal(registrations[0].mesa, 'MESA-02');
assert.equal(registrations[0].ranking, false);
assert.deepEqual(JSON.parse(JSON.stringify(api.progresso())), { feitas: 0, total: 6 });
const solutions = {
  est_primeiro_acesso: ['whoami', 'hostnamectl', 'uname -a', 'uptime'],
  est_qual_ip: ['ip address show', 'responder 10.0.1.11/24'],
  est_gateway_internet: ['ip r', 'ping -c 3 10.0.1.1', 'ping -c 3 8.8.8.8'],
  est_uso_disco: ['df -h', 'du -sh /var/log', 'responder 45%'],
  est_porta_servico: ['sudo ss -t -l -n -p', 'responder 80'],
  est_tentativas_login: ['tail -n 20 /var/log/auth.log', 'grep "Failed password" /var/log/auth.log', 'responder 203.0.113.42'],
};
const saved = {};
for (const [id, commands] of Object.entries(solutions)) {
  let s = C.session(id);
  for (const command of commands) {
    const result = C.execute(s, command);
    assert.notEqual(result.tone, 'w', id + ': ' + command);
    // Simulate close/reload at every step: valid command events and answers survive.
    s = C.session(id, JSON.parse(JSON.stringify(C.snapshot(s))));
  }
  assert.equal(C.index(s), s.lesson.steps.length, id + ' is completable');
  assert.ok(!JSON.stringify(s.lesson).includes('{{'), 'templates resolved');
  saved[id] = C.snapshot(s);
}
assert.equal(C.progress(saved).feitas, 6);
assert.equal(setup(JSON.stringify(saved)).api.progresso().feitas, 6, 'fresh module restores completed lessons from localStorage');
assert.equal(setup('broken{').api.progresso().feitas, 0, 'corrupt cache does not break the station');
const ip = C.session('est_qual_ip');
C.execute(ip, 'responder 10.0.1.11');
assert.equal(C.index(ip), 0, 'answer cannot skip the observation command');
C.execute(ip, 'ip addr');
assert.equal(C.index(ip), 1);
assert.equal(C.answer(ip, '127.0.0.1').tone, 'w');
assert.equal(C.index(ip), 1);
assert.equal(C.answer(ip, '10.0.1.11').tone, 'ok');
const ports = C.session('est_porta_servico');
C.execute(ports, 'ss -tlnp');
assert.equal(C.index(ports), 0, 'process listing requires sudo');
C.execute(ports, 'sudo ss -tnp');
assert.equal(C.index(ports), 0, 'must list listeners');
C.execute(ports, 'sudo ss -tlnp');
assert.equal(C.index(ports), 1);
const disk = C.session('est_uso_disco');
C.execute(disk, 'df -h'); C.execute(disk, 'du -sh /var/log');
assert.equal(C.answer(disk, '46%').tone, 'ok', 'original lesson tolerance of one percent');
const login = C.session('est_tentativas_login');
C.execute(login, 'cat /var/log/auth.log');
assert.equal(C.index(login), 1, 'cat is accepted by the original any check');
const grep = C.execute(login, "grep -i 'failed password' /var/log/auth.log");
assert.equal(C.index(login), 2);
assert.ok(grep.out.every((line) => line.includes('Failed password')));
assert.equal(grep.out.filter((line) => line.includes('203.0.113.42')).length, 9);
const fresh = C.session('est_primeiro_acesso');
for (const command of ['whoami; uptime', '$(whoami)', 'sudo rm -rf /', 'fetch("https://example.com")', 'ping -c 999 8.8.8.8', 'grep "unclosed']) {
  assert.equal(C.execute(fresh, command).tone, 'w');
  assert.equal(C.index(fresh), 0, 'invalid/unsupported command cannot grant progress');
}
assert.equal(C.execute(fresh, 'clear').clear, true);
assert.equal(C.execute(fresh, 'exit').close, true);
assert.equal(C.execute(fresh, 'help').tone, 'm');
assert.equal(C.hint(fresh).cmd, 'whoami');
assert.equal(C.hint(ip).cmd, '');
const network = C.session('est_gateway_internet');
C.execute(network, 'ping 10.0.1.99'); C.execute(network, 'ping -c -1 8.8.8.8');
assert.equal(network.ran.size, 0);
const clean = C.restore({ bogus: { done: true }, est_qual_ip: { ran: ['injected', 'ip-show'], answers: [1, 99, '1'] } });
assert.equal(Object.keys(clean).length, 1);
assert.deepEqual(Array.from(clean.est_qual_ip.ran), ['ip-show']);
assert.deepEqual(Array.from(clean.est_qual_ip.answers), [1]);
assert.equal(Object.keys(C.restore(null)).length, 0);
assert.equal(Object.keys(C.restore([])).length, 0);
assert.throws(() => C.session('bogus'));
// Shared file integration: after hub and in dependency order; all assets cached.
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
assert.ok(html.indexOf('maps/datalab-ads.js') < html.indexOf('minigames/datalab-console-data.js'));
assert.ok(html.indexOf('datalab-console-data.js') < html.indexOf('datalab-console-core.js'));
assert.ok(html.indexOf('datalab-console-core.js') < html.indexOf('minigames/datalab-console.js'));
console.log('DataLab console: six original lessons, commands, answers, resume, isolation and hub integration OK');
