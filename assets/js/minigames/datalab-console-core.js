/* Porte reduzido de DataLab/problems.js (templates, checks, respostas) e terminal.js
   (saídas e eventos ran). Interpretador por lista de comandos; nunca executa shell/JS. */
(function () {
  'use strict';
  const DL = window.DL, ENV = { dev: { name: 'SRV-01', host: 'srv-01', ip: '10.0.1.11' },
    gw: '10.0.1.1', disk: 45, svc: { name: 'nginx', port: 80 }, attacker: '203.0.113.42' };
  function fill(value) {
    if (typeof value === 'string') return value.replace(/\{\{([\w.]+)\}\}/g, (_, key) => String(key.split('.').reduce((o, k) => o?.[k], ENV) ?? ''));
    if (Array.isArray(value)) return value.map(fill);
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fill(v)]));
    return value;
  }
  const lessons = DL.DataLabConsoleLessons.map(fill);
  const HELP = {
    whoami: ['whoami', 'Mostra o usuário da sessão.'], hostname: ['hostname', 'Mostra o nome da máquina.'],
    uname: ['uname -a', 'Mostra o sistema e a versão do kernel.'], uptime: ['uptime', 'Mostra há quanto tempo o servidor está ligado.'],
    'ip-addr': ['ip addr', 'Leia inet em eth0. O 127.0.0.1 pertence à interface de loopback.'],
    'ip-route': ['ip route', 'A linha default via informa o gateway, a saída para outras redes.'],
    ping: ['ping -c 3 ' + ENV.gw, 'O gateway testa a rede local. Depois, 8.8.8.8 testa a saída externa desta simulação.'],
    df: ['df -h', 'Procure Use% na linha montada em /.'], du: ['du -sh /var/log', 'Mede o tamanho da pasta de logs.'],
    ss: ['sudo ss -tlnp', '-t TCP, -l escuta, -n números, -p processos. Procure nginx e leia Address:Port.'],
    sudo: ['sudo ss -tlnp', 'sudo permite consultar os processos com privilégios de administrador.'],
    tail: ['tail -n 20 /var/log/auth.log', 'Mostra as últimas linhas do log de autenticação.'],
    grep: ['grep "Failed password" /var/log/auth.log', 'Filtra as senhas erradas. Compare os IPs após from.'],
    responder: ['responder <sua resposta>', 'Leia a saída e responda no campo ao lado, ou com responder no terminal.'],
  };
  const log = [
    'Dec 06 09:00:00 srv-01 CRON[2210]: session opened for user root',
    'Dec 06 09:01:00 srv-01 sshd[640]: Accepted publickey for admin from 10.0.1.55 port 50122 ssh2',
    'Dec 06 09:02:00 srv-01 sshd[641]: Failed password for root from 198.51.100.12 port 40210 ssh2',
    ...['root', 'admin', 'ubuntu', 'test', 'oracle', 'postgres', 'git', 'user', 'deploy'].map((u, i) =>
      'Dec 06 09:' + String(10 + i).padStart(2, '0') + ':00 srv-01 sshd[' + (650 + i) + ']: Failed password for ' + u + ' from ' + ENV.attacker + ' port ' + (41000 + i) + ' ssh2'),
    'Dec 06 09:20:00 srv-01 sshd[690]: Failed password for invalid user pi from 192.0.2.15 port 48820 ssh2',
    'Dec 06 09:22:00 srv-01 sshd[640]: Accepted publickey for admin from 10.0.1.55 port 50211 ssh2',
  ];
  function check(c, ran) {
    if (!c) return false;
    if (c.any) return c.any.some((q) => check(q, ran));
    if (c.all) return c.all.every((q) => check(q, ran));
    return !!c.ran && ran.has(c.ran);
  }
  const allowed = new Set();
  function collect(c) { if (!c) return; if (c.ran) allowed.add(c.ran); for (const q of c.any || c.all || []) collect(q); }
  for (const l of lessons) for (const s of l.steps) collect(s.check);
  function session(id, saved) {
    const lesson = lessons.find((l) => l.id === id);
    if (!lesson) throw new Error('Lição de terminal desconhecida');
    return { lesson, ran: new Set((Array.isArray(saved?.ran) ? saved.ran : []).filter((e) => allowed.has(e))),
      answers: new Set((Array.isArray(saved?.answers) ? saved.answers : []).filter((i) => Number.isInteger(i) && !!lesson.steps[i]?.answer)) };
  }
  function index(s) {
    const i = s.lesson.steps.findIndex((q, n) => q.type === 'answer' ? !s.answers.has(n) : !check(q.check, s.ran));
    return i < 0 ? s.lesson.steps.length : i;
  }
  function snapshot(s) { return { ran: [...s.ran], answers: [...s.answers] }; }
  function answer(s, value) {
    const i = index(s), a = s.lesson.steps[i]?.answer;
    if (!a) return { out: ['Não há pergunta neste passo. Execute o comando indicado.'], tone: 'w' };
    const raw = String(value ?? '').trim().slice(0, 60);
    if (!raw) return { out: ['Escreva a resposta no campo, ou digite responder <valor>.'], tone: 'w' };
    // Normalizações do problems.js original: CIDR aceito para IP; inteiros aceitam unidades e tolerância.
    const norm = (v) => a.normalize === 'ip' ? v.replace(/\s+/g, '').replace(/\/\d+$/, '').toLowerCase()
      : a.normalize === 'int' ? Number((/-?\d+(?:[.,]\d+)?/.exec(v) || ['NaN'])[0].replace(',', '.')) : v.trim().toLowerCase();
    const got = norm(raw), ok = a.accept.some((v) => a.normalize === 'int'
      ? Number.isFinite(got) && Math.abs(got - norm(v)) <= (a.tol || 0) : norm(v) !== '' && norm(v) === got);
    if (ok) s.answers.add(i);
    return { out: [ok ? '✓ Resposta certa: ' + raw : '✗ A resposta não confere. Leia a saída do comando e tente novamente.'], tone: ok ? 'ok' : 'w' };
  }
  function words(line) {
    const out = []; let word = '', quote = null, started = false;
    for (const c of line) {
      if (quote) { if (c === quote) quote = null; else word += c; started = true; }
      else if (c === '"' || c === "'") { quote = c; started = true; }
      else if (/\s/.test(c)) { if (started) out.push(word); word = ''; started = false; }
      else { word += c; started = true; }
    }
    if (quote) return null;
    if (started) out.push(word);
    return out;
  }
  function execute(s, input) {
    const line = String(input ?? '').trim().slice(0, 240);
    const error = (text) => ({ out: [text], tone: 'w' });
    if (!line) return { out: [] };
    if (/^responder(?:\s|$)/i.test(line)) return answer(s, line.replace(/^responder\s*/i, ''));
    if (/[;&|`<>]|\$\(/.test(line)) return error('Use um comando por vez, sem redirecionamentos ou encadeamentos.');
    const tokens = words(line);
    if (!tokens) return error('Faltou fechar as aspas. Exemplo: grep "Failed password" /var/log/auth.log');
    const root = tokens[0] === 'sudo'; if (root) tokens.shift();
    const [cmd, ...a] = tokens, out = [], ran = [];
    switch (cmd) {
      case 'help': return { out: ['Comandos: whoami · hostname · uname -a · uptime · ip addr · ip route', 'ping -c 3 <IP> · df -h · du -sh /var/log · sudo ss -tlnp', 'tail -n 20 /var/log/auth.log · grep "Failed password" /var/log/auth.log', 'responder <valor> · clear · exit', 'Use ↑/↓ para histórico. Clique em Dica para entender o passo atual.'], tone: 'm' };
      case 'clear': return { out: [], clear: true };
      case 'exit': return { out: [], close: true };
      case 'whoami':
        if (a.length) return error('Uso: whoami'); out.push(root ? 'root' : 'admin'); ran.push('cmd:whoami'); break;
      case 'hostname': case 'hostnamectl':
        if (a.length) return error('Nesta aula, consulte o nome com hostname.');
        out.push(cmd === 'hostname' ? ENV.dev.host : 'Static hostname: srv-01\nOperating System: Ubuntu 22.04.4 LTS\nKernel: Linux 5.15.0-generic');
        ran.push('cmd:' + cmd); break;
      case 'uname':
        if (a.some((v) => !['-a', '-r', '-s'].includes(v))) return error('Uso: uname -a');
        out.push(a.includes('-a') ? 'Linux srv-01 5.15.0-generic #1 SMP x86_64 GNU/Linux' : a.includes('-r') ? '5.15.0-generic' : 'Linux'); ran.push('cmd:uname'); break;
      case 'uptime':
        if (a.length) return error('Uso: uptime'); out.push('09:30:00 up 12 days, 4:18, 1 user, load average: 0.12, 0.08, 0.05'); ran.push('cmd:uptime'); break;
      case 'ip': {
        const [verb, extra] = a;
        if (a.length > 2 || extra && extra !== 'show') return error('Comandos de consulta: ip addr ou ip route.');
        if (['addr', 'a', 'address'].includes(verb)) {
          out.push('1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 state UNKNOWN', '    inet 127.0.0.1/8 scope host lo',
            '2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 state UP', '    link/ether 52:54:00:00:01:11', '    inet ' + ENV.dev.ip + '/24 scope global eth0'); ran.push('ip-show');
        } else if (['route', 'r'].includes(verb)) { out.push('default via ' + ENV.gw + ' dev eth0', '10.0.1.0/24 dev eth0 proto kernel scope link src ' + ENV.dev.ip); ran.push('route-show'); }
        else return error('Uso: ip addr (endereços) ou ip route (rotas).');
        break;
      }
      case 'ping': {
        let count = 3, host;
        for (let i = 0; i < a.length; i++) {
          if (a[i] === '-c') { if (!/^[1-4]$/.test(a[++i] || '')) return error('Use -c de 1 a 4. Exemplo: ping -c 3 ' + ENV.gw); count = Number(a[i]); }
          else if (!host && !a[i].startsWith('-')) host = a[i]; else return error('Uso: ping -c 3 <IP>');
        }
        if (!host) return error('Uso: ping -c 3 ' + ENV.gw);
        if (![ENV.gw, '8.8.8.8', ENV.dev.ip, '127.0.0.1', 'localhost'].includes(host)) return error('ping: Destination Host Unreachable. Confira o destino na rota padrão.');
        out.push('PING ' + host + ' 56(84) bytes of data.');
        for (let n = 1; n <= count; n++) out.push('64 bytes from ' + host + ': icmp_seq=' + n + ' ttl=64 time=0.42 ms');
        out.push('--- ' + host + ' ping statistics ---', count + ' packets transmitted, ' + count + ' received, 0% packet loss'); ran.push('ping-ok:' + host); break;
      }
      case 'df':
        if (a.some((v) => !['-h', '/'].includes(v))) return error('Uso: df -h');
        out.push('Filesystem      Size  Used Avail Use% Mounted on', '/dev/sda1       100G   45G   55G  45% /', 'tmpfs           3.9G     0  3.9G   0% /dev/shm'); ran.push('df'); break;
      case 'du':
        if (a.filter((v) => !v.startsWith('-')).join(' ') !== '/var/log' || a.some((v) => v.startsWith('-') && !/^-[sh]+$/.test(v))) return error('Uso: du -sh /var/log');
        out.push('1.2G\t/var/log'); ran.push('du:/var/log'); break;
      case 'ss': case 'netstat': {
        if (!a.length || a.some((v) => !/^-[tlnp]+$/.test(v))) return error('Uso: sudo ss -tlnp');
        const flags = a.join('');
        if (!flags.includes('l')) return error('Inclua -l para ver portas em escuta: sudo ss -tlnp');
        const procs = flags.includes('p') && root;
        out.push('State   Recv-Q Send-Q Local Address:Port  Peer Address:Port  Process',
          'LISTEN  0      128    0.0.0.0:22          0.0.0.0:*          ' + (procs ? 'users:(("sshd",pid=640,fd=3))' : ''),
          'LISTEN  0      511    0.0.0.0:80          0.0.0.0:*          ' + (procs ? 'users:(("nginx",pid=812,fd=6))' : ''));
        if (procs) ran.push('ss-procs'); else out.push('Use sudo e -p para identificar o processo que escuta em cada porta.'); break;
      }
      case 'cat': case 'tail': {
        const path = a.at(-1);
        if (path !== '/var/log/auth.log') return error(cmd + ': arquivo indisponível nesta aula. Consulte /var/log/auth.log.');
        let count = log.length;
        if (cmd === 'cat' && a.length !== 1) return error('Uso: cat /var/log/auth.log');
        if (cmd === 'tail') {
          if (a.length === 3 && a[0] === '-n' && /^\d+$/.test(a[1])) count = Math.max(1, Math.min(200, Number(a[1])));
          else if (a.length === 2 && /^-\d+$/.test(a[0])) count = Math.max(1, Math.min(200, Number(a[0].slice(1))));
          else if (a.length === 1) count = 10; else return error('Uso: tail -n 20 /var/log/auth.log');
        }
        out.push(...log.slice(-count)); ran.push(cmd + ':/var/log/auth.log'); break;
      }
      case 'grep': {
        const values = a.filter((v) => !['-i', '-c', '-ic', '-ci'].includes(v));
        if (values.length !== 2 || values[1] !== '/var/log/auth.log' || !values[0]) return error('Uso: grep "Failed password" /var/log/auth.log');
        const insensitive = a.some((v) => /^-[ic]*i[ic]*$/.test(v));
        const pattern = insensitive ? values[0].toLowerCase() : values[0];
        const matches = log.filter((v) => (insensitive ? v.toLowerCase() : v).includes(pattern));
        out.push(...(a.some((v) => /^-[ic]*c[ic]*$/.test(v)) ? [String(matches.length)] : matches));
        if (values[0].toLowerCase() === 'failed password' && matches.length) ran.push('grep-failed:/var/log/auth.log'); break;
      }
      default: return error((cmd || 'sudo') + ': comando indisponível. Digite help ou abra Dica. Nenhum comando do computador é executado.');
    }
    for (const e of ran) if (allowed.has(e)) s.ran.add(e);
    return { out, tone: 'normal' };
  }
  function restore(raw) {
    const clean = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clean;
    for (const l of lessons) if (Object.hasOwn(raw, l.id)) clean[l.id] = snapshot(session(l.id, raw[l.id]));
    return clean;
  }
  function progress(saved) { return { feitas: lessons.filter((l) => index(session(l.id, saved[l.id])) === l.steps.length).length, total: lessons.length }; }
  function hint(s) {
    const step = s.lesson.steps[index(s)];
    if (!step) return { cmd: '', text: 'Lição concluída. Escolha outra aula para continuar.' };
    const key = step.help.find((k) => k !== 'responder'), help = HELP[key] || HELP.responder;
    return { cmd: step.type === 'answer' ? help[0] : step.cmd || help[0], text: help[1] + (step.type === 'answer' ? ' Depois responda no campo de resposta.' : '') };
  }
  DL.DataLabConsoleCore = { lessons, session, index, snapshot, execute, answer, restore, progress, hint };
})();
