/* Notificações locais: nenhum pedido de permissão antes do clique do jogador.
   Eventos online dependem da conexão da página; não prometemos agendamento com o app fechado. */
(function () {
  'use strict';
  const DL = window.DL = window.DL || {};
  const KEY = 'trivento-notifications-v1', LAST = KEY + '-last';
  const supported = () => window.isSecureContext && 'Notification' in window &&
    'serviceWorker' in navigator && 'ServiceWorkerRegistration' in window &&
    'showNotification' in window.ServiceWorkerRegistration.prototype;
  let enabled = false, last = 0, sending = false;
  try { enabled = localStorage.getItem(KEY) === '1'; last = Number(localStorage.getItem(LAST)) || 0; } catch (_) {}
  function save() { try { localStorage.setItem(KEY, enabled ? '1' : '0'); } catch (_) {} }
  function state() { return { supported: !!supported(), enabled: enabled && supported() && Notification.permission === 'granted', permission: supported() ? Notification.permission : 'unsupported' }; }
  async function registration() {
    const reg = await navigator.serviceWorker.getRegistration('/');
    if (!reg || !reg.active) throw new Error('O aplicativo ainda está sendo preparado. Tente novamente em instantes.');
    return reg;
  }
  async function notify(test) {
    if (!state().enabled || sending || (!test && (document.visibilityState !== 'hidden' || Date.now() - last < 3600000))) return false;
    sending = true;
    try {
      const reg = await registration();
      if (!state().enabled) return false;
      await reg.showNotification(test ? 'Lembretes Trivento ativados' : 'Sua turma está online na Trivento!', {
        body: test ? 'Tudo pronto! Você pode desativar os lembretes pelo celular do jogo.' : 'Entre para encontrar seus colegas e completar suas atividades de hoje.',
        icon: '/assets/img/icons/icon-192.png', badge: '/assets/img/icons/favicon-32.png',
        tag: test ? 'trivento-test' : 'trivento-turma', data: { url: '/' }
      });
      if (!test) { last = Date.now(); try { localStorage.setItem(LAST, String(last)); } catch (_) {} }
      return true;
    } finally { sending = false; }
  }
  async function activate() {
    if (!supported()) throw new Error('Este navegador não oferece notificações. No iPhone, instale pela Tela de Início e abra o app instalado.');
    // Chamada síncrona ao gesto: especialmente importante para Safari/iOS.
    const permission = await Notification.requestPermission();
    enabled = permission === 'granted'; save();
    if (!enabled) throw new Error(permission === 'denied' ? 'Notificações bloqueadas. Você pode liberar nas configurações do navegador ou sistema.' : 'Permissão não concedida. Você pode tentar novamente quando quiser.');
    await registration();
  }
  function mount(view) {
    const box = document.createElement('div'); box.className = 'phone-reminders';
    const description = document.createElement('p');
    description.textContent = 'Receba um aviso quando colegas entrarem na sua sala enquanto esta página estiver conectada em segundo plano. Máximo de um aviso por hora. Com o app fechado, esses lembretes locais não são enviados.';
    const status = document.createElement('p'); status.setAttribute('role', 'status');
    const toggle = document.createElement('button'); toggle.type = 'button'; toggle.className = 'phone__small-button';
    const test = document.createElement('button'); test.type = 'button'; test.className = 'phone__small-button'; test.textContent = 'Testar notificação';
    const refresh = () => {
      const s = state(); toggle.textContent = s.enabled ? 'Desativar lembretes' : 'Ativar lembretes';
      toggle.disabled = !s.supported; test.hidden = !s.enabled;
      status.textContent = !s.supported ? 'Indisponível neste navegador. No iPhone, abra o app instalado pela Tela de Início.' : s.enabled ? 'Lembretes ativados neste dispositivo.' : s.permission === 'denied' ? 'Permissão bloqueada nas configurações do navegador ou sistema.' : 'Os lembretes estão desativados.';
    };
    toggle.addEventListener('click', async () => {
      toggle.disabled = true;
      try {
        if (state().enabled) {
          enabled = false; save();
          const reg = await navigator.serviceWorker.getRegistration('/');
          if (reg) for (const n of await reg.getNotifications()) if (n.tag.startsWith('trivento-')) n.close();
        } else await activate();
        refresh();
      } catch (error) { refresh(); status.textContent = error.message; }
    });
    test.addEventListener('click', async () => {
      test.disabled = true;
      try { status.textContent = await notify(true) ? 'Notificação de teste enviada ao sistema.' : 'Ative os lembretes primeiro.'; }
      catch (_) { status.textContent = 'Não foi possível enviar. Verifique as permissões e tente novamente.'; }
      finally { test.disabled = false; }
    });
    box.append(description, toggle, test, status); view.appendChild(box); refresh();
  }
  DL.Notifications = { state, activate, mount, test: () => notify(true) };
  if (DL.Online && DL.Online.Realtime) DL.Online.Realtime.on('entrou', (player) => {
    if (player && !player.minha) notify(false).catch(() => {});
  });
})();
