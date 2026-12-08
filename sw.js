/* Bump the release when deploying changed static files. Never cache user data.
   Updates wait for existing tabs to close, avoiding mixed game versions. */
'use strict';
const RELEASE = '2026-12-08-streetball-perspectiva-1';
const PREFIX = 'venti-static-';
const CACHE = PREFIX + RELEASE;
const PRECACHE = [
    "/assets/js/minigames/streetball-3d.js",
    "/assets/js/minigames/streetball-3d.js?v=sb3d-1",
    "/assets/js/minigames/streetball-cenario3d.js",
    "/assets/js/minigames/streetball-cenario3d.js?v=sb3d-1",
    "/assets/js/minigames/streetball-plateia.js",
    "/assets/js/minigames/streetball-plateia.js?v=sb3d-1",
    "/assets/js/minigames/streetball.js?v=sb3d-1",
    "/assets/css/streetball.css?v=sb3d-1",
    "/assets/css/streetball.css",
    "/assets/css/streetball.css?v=sb-1",
    "/assets/js/minigames/streetball-logica.js",
    "/assets/js/minigames/streetball-logica.js?v=sb-1",
    "/assets/js/online/streetball-rede.js",
    "/assets/js/online/streetball-rede.js?v=sb-1",
    "/assets/js/minigames/streetball.js",
    "/assets/js/minigames/streetball.js?v=sb-2",
    "/assets/css/quadra-volei.css",
    "/assets/css/quadra-volei.css?v=qv-1",
    "/assets/js/minigames/quadra-volei-logica.js",
    "/assets/js/minigames/quadra-volei-logica.js?v=qv-1",
    "/assets/js/online/quadra-volei-rede.js",
    "/assets/js/online/quadra-volei-rede.js?v=qv-1",
    "/assets/js/minigames/quadra-volei.js",
    "/assets/js/minigames/quadra-volei.js?v=qv-1",
    "/assets/css/quadra-futebol.css",
    "/assets/css/quadra-futebol.css?v=qf-1",
    "/assets/js/minigames/quadra-futebol-logica.js",
    "/assets/js/minigames/quadra-futebol-logica.js?v=qf-1",
    "/assets/js/online/quadra-futebol-rede.js",
    "/assets/js/online/quadra-futebol-rede.js?v=qf-1",
    "/assets/js/minigames/quadra-futebol.js",
    "/assets/js/minigames/quadra-futebol.js?v=qf-1",
    "/assets/js/ui/mobile-orientation.js",
    "/assets/js/ui/pwa-notifications.js",
    "/assets/css/pwa-notifications.css",
    "/assets/js/academico.js",
    "/assets/js/ui/perfil-publico.js",
    "/assets/css/datalab-console.css",
    "/assets/js/minigames/datalab-console-data.js",
    "/assets/js/minigames/datalab-console-core.js",
    "/assets/js/minigames/datalab-console.js",
    "/assets/css/ads-rede.css",
    "/assets/js/minigames/ads-rede-logica.js",
    "/assets/js/minigames/ads-rede.js",
    "/assets/js/online/pingCheck.js",
    "/assets/js/online/realtimeManager.js",
    "/assets/js/online/realtimeManager.js?v=sb-1",
    "/assets/js/online/jogadores-remotos.js",
    "/assets/js/emotes/emotes-logica.js",
    "/assets/js/emotes/emotes-render.js",
    "/assets/js/ui/emotes-menu.js",
    "/assets/css/emotes.css",
    "/assets/js/avatar.js",
    "/assets/js/ui/perfil-painel.js",
    "/assets/css/perfil-painel.css",
    "/assets/css/celular.css",
    "/assets/css/celular.css?v=nav-pan-control-2",
    "/assets/css/celular-temas.css",
    "/assets/img/nav-logo.png",
    "/assets/img/nav-logo.png?v=1",
    "/assets/js/ui/celular.js",
    "/assets/css/room.css",
    "/assets/js/ui/room-icones.js",
    "/assets/js/online/fone.js",
    "/assets/js/online/ponte.js",
    "/assets/js/ui/room-youtube.js",
    "/assets/js/ui/room.js",
    "/assets/js/ui/celular-apps.js?v=room-1",
    "/assets/js/ui/celular.js?v=room-1",
    "/assets/js/celular-temas.js",
    "/assets/js/ui/celular-apps.js",
    "/assets/js/ui/celular-apps.js?v=nav-pan-control-3",
    "/assets/js/chat.js",
    "/assets/js/chat-sala.js",
    "/assets/js/ui/chat-sala-ui.js",
    "/assets/css/chat-sala.css",
    "/assets/css/aeroporto.css",
    "/assets/css/confins.css",
    "/assets/css/atividade.css",
    "/assets/css/cockpit.css",
    "/assets/css/game.css",
    "/assets/css/game.css?v=baloes-2",
    "/assets/css/login.css",
    "/assets/css/menu.css",
    "/assets/css/microscope.css",
    "/assets/css/minigames.css",
    "/assets/css/notebook.css",
    "/assets/css/pwa.css",
    "/assets/css/violao.css",
    "/assets/css/trivento.css",
    "/assets/css/minigame.css",
    "/assets/css/agro-drone.css",
    "/assets/css/mg-padrao.css",
    "/assets/js/ui/mg-padrao.js",
    "/assets/css/credencial.css",
    "/assets/js/data/equipe.js",
    "/assets/js/ui/credencial.js",
    "/assets/js/data/contatos.js",
    "/assets/js/ui/celular-whatsapp.js",
    "/assets/css/celular-whatsapp.css",
    "/assets/img/equipe/orlando-gama.png",
    "/assets/img/equipe/fernanda-teixeira.png",
    "/assets/css/ads-codereview.css",
    "/assets/img/icons/apple-touch-icon.png",
    "/assets/img/icons/favicon-32.png",
    "/assets/img/icons/favicon.ico",
    "/assets/img/icons/icon.svg",
    "/assets/img/icons/icon-192.png",
    "/assets/img/icons/icon-512.png",
    "/assets/img/icons/icon-maskable-512.png",
    "/assets/css/vet.css",
    "/assets/css/arquitetura-obra.css",
    "/assets/img/datalab-landing.png",
    "/assets/img/confins-foto.png",
    "/assets/img/confins-frente.png",
    "/assets/img/qr-venti-experience.svg",
    "/assets/js/api/supabase.js",
    "/assets/js/engine/audio-unlock.js",
    "/assets/js/engine/baloes.js",
    "/assets/js/engine/baloes.js?v=baloes-2",
    "/assets/js/engine/camera-mobile.js",
    "/assets/js/engine/camera-mobile.js?v=camera-mobile-3",
    "/assets/js/engine/iso.js",
    "/assets/js/engine/iso.js?v=camera-mobile-1",
    "/assets/js/engine/moveis.js",
    "/assets/js/engine/npc-navigation.js",
    "/assets/js/engine/npc-navigation.js?v=npc-contact-stable-3",
    "/assets/js/engine/nuvens.js",
    "/assets/js/engine/scene.js",
    "/assets/js/engine/scene.js?v=online-1",
    "/assets/js/engine/sprites.js",
    "/assets/js/engine/world.js",
    "/assets/js/game.js",
    "/assets/js/game.js?v=online-1",
    "/assets/js/main.js",
    "/assets/js/maps/abertura.js",
    "/assets/js/maps/abertura-pecas.js",
    "/assets/js/maps/aeroporto.js",
    "/assets/js/maps/aeroporto-lojas.js",
    "/assets/js/maps/aeroporto-lazer.js",
    "/assets/js/maps/aeroporto-aviao.js",
    "/assets/js/maps/aeroporto-mapa.js",
    "/assets/js/maps/aeroporto-passagens.js",
    "/assets/js/maps/aeroporto-portoes.js",
    "/assets/js/maps/arte.js",
    "/assets/js/maps/cabine.js",
    "/assets/js/maps/chegada.js",
    "/assets/js/maps/confins.js",
    "/assets/js/maps/cockpit.js",
    "/assets/js/maps/cockpit-arte.js",
    "/assets/js/maps/cockpit-volta.js",
    "/assets/js/maps/datalab.js",
    "/assets/js/maps/datalab-arte.js",
    "/assets/js/maps/datalab-gente.js",
    "/assets/js/maps/datalab-gente.js?v=baloes-1",
    "/assets/js/maps/datalab-saida.js",
    "/assets/js/maps/datalab-saida.js?v=dominio-2",
    "/assets/js/maps/datalab-sala.js",
    "/assets/js/maps/datalab-som.js",
    "/assets/js/maps/faculdade.js",
    "/assets/js/maps/faculdade.js?v=camera-mobile-1",
    "/assets/js/maps/faculdade-alunos.js",
    "/assets/js/maps/faculdade-alunos.js?v=baloes-1",
    "/assets/js/maps/faculdade-natal.js",
    "/assets/js/maps/faculdade-salas.js",
    "/assets/js/maps/quadra-futsal.js",
    "/assets/css/volei.css",
    "/assets/js/minigames/volei-logica.js",
    "/assets/js/minigames/volei.js",
    "/assets/css/xadrez.css",
    "/assets/js/minigames/xadrez-logica.js",
    "/assets/js/minigames/xadrez.js",
    "/assets/js/maps/lago.js",
    "/assets/js/maps/lago-cenario.js",
    "/assets/js/maps/lago-ceu.js",
    "/assets/js/maps/lago-cidade.js",
    "/assets/js/maps/lago-forma.js",
    "/assets/js/maps/lago-mapa.js",
    "/assets/js/maps/lago-paleta.js",
    "/assets/js/maps/lago-preparo.js",
    "/assets/js/maps/lago-som.js",
    "/assets/js/maps/lago-vida.js",
    "/assets/js/maps/pista.js",
    "/assets/js/maps/rua-praca.js",
    "/assets/js/maps/rua-praca.js?v=praca-6",
    "/assets/js/maps/praca.js",
    "/assets/js/maps/praca.js?v=praca-3",
    "/assets/js/maps/rua.js",
    "/assets/js/maps/rua.js?v=praca-4",
    "/assets/js/maps/tony.js",
    "/assets/js/maps/voo.js",
    "/assets/js/minigames/cidade.js",
    "/assets/js/minigames/comum.js",
    "/assets/js/minigames/engrenagens.js",
    "/assets/js/minigames/ponte.js",
    "/assets/js/progresso.js",
    "/assets/js/save.js",
    "/assets/js/desafios.js",
    "/assets/js/perfil.js",
    "/assets/js/ui/ranking.js",
    "/assets/js/ui/minigame.js",
    "/assets/js/minigames/agro-drone-logica.js",
    "/assets/js/minigames/agro-drone.js",
    "/assets/js/minigames/biomedicina/molde.js",
    "/assets/js/minigames/biomedicina/pixel.js",
    "/assets/js/minigames/biomedicina/arte.js",
    "/assets/js/minigames/biomedicina/dados-emergencias.js",
    "/assets/js/minigames/biomedicina/dados-laminas.js",
    "/assets/js/minigames/biomedicina/album.js",
    "/assets/js/minigames/biomedicina/jogo.js",
    "/assets/js/minigames/biomedicina/emergencia-arte.js",
    "/assets/js/minigames/biomedicina/emergencia.js",
    "/assets/js/minigames/biomedicina/sala.js",
    "/assets/js/minigames/biomedicina/dados-cenas.js",
    "/assets/js/minigames/biomedicina/rig.js",
    "/assets/js/minigames/biomedicina/cine.js",
    "/assets/js/minigames/biomedicina/cenas-arte.js",
    "/assets/js/minigames/biomedicina/cenas.js",
    "/assets/js/minigames/biomedicina/dados-antidoto.js",
    "/assets/js/minigames/biomedicina/antidoto.js",
    "/assets/js/minigames/biomedicina/microscopio-arte.js",
    "/assets/js/minigames/biomedicina/microscopio.js",
    "/assets/js/minigames/biomedicina/entradas.js",
    "/assets/css/biomedicina.css",
    "/assets/js/minigames/ads-codereview.js",
    "/assets/js/minigames/ads-fluxograma.js",
    "/assets/css/ads-fluxograma.css",
    "/assets/js/maps/datalab-ads.js",
    "/assets/css/datalab-ads.css",
    "/assets/js/minigames/datalab-codigo-desafios.js",
    "/assets/js/minigames/datalab-codigo-banco.js",
    "/assets/js/minigames/datalab-codigo.js",
    "/assets/css/datalab-codigo.css",
    "/assets/css/datalab-netlab.css",
    "/assets/js/minigames/datalab-netlab.js",
    "/assets/js/minigames/vet-casos.js",
    "/assets/js/minigames/vet-logica.js",
    "/assets/js/minigames/vet.js",
    "/assets/js/minigames/vet-pequenos.js",
    "/assets/js/minigames/vet-grandes.js",
    "/assets/js/minigames/arquitetura-logica.js",
    "/assets/js/maps/arquitetura-reforma.js",
    "/assets/js/minigames/arquitetura-ui.js",
    "/assets/js/ui/login.js",
    "/assets/js/ui/menu.js",
    "/assets/js/ui/monitor.js",
    "/assets/js/ui/notebook.js",
    "/assets/js/ui/preload.js",
    "/assets/js/ui/venti-ceu.js",
    "/assets/js/ui/pwa-install.js",
    "/assets/js/ui/rack-panel.js",
    "/assets/js/ui/terminal.js",
    "/assets/js/ui/violao.js",
    "/assets/vendor/supabase.js",
    "/index.html",
    "/manifest.webmanifest",
    "/referencia/13-lago-detalhe.png"
];
const STATIC_PATHS = new Set(PRECACHE.map((path) => new URL(path, self.location.origin).pathname));
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // Destino fixo do próprio jogo: dados de notificações não podem abrir URLs externas.
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const tab = tabs.find((client) => {
      const url = new URL(client.url);
      return url.origin === self.location.origin && (url.pathname === '/' || url.pathname === '/index.html');
    });
    if (tab) return tab.focus();
    return self.clients.openWindow('/');
  })());
});
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)));
});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (event) => {
  const request = event.request, url = new URL(request.url);
  // Cross-origin (including Supabase), writes, APIs and credentials are network-only.
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.headers.has('authorization') || /\/(?:api|auth|rest|storage|functions|realtime)(?:\/|$)/i.test(url.pathname)) return;
  if (request.mode === 'navigate') {
    // Only this static game's entry points get the offline app shell.
    if (url.pathname !== '/' && url.pathname !== '/index.html') return;
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      try {
        const response = await fetch(request, { signal: controller.signal });
        if (!response.ok) throw new Error('Navigation unavailable');
        if (!response.redirected && response.type === 'basic') await cache.put('/index.html', response.clone()).catch(() => {});
        return response;
      } catch (_) {
        return (await cache.match('/index.html')) || new Response('Sem conexão. Conecte-se e tente novamente.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      } finally { clearTimeout(timer); }
    })());
    return;
  }
  if (!STATIC_PATHS.has(url.pathname) || url.pathname === '/index.html' || url.pathname === '/' || Array.from(url.searchParams.keys()).some((key) => key !== 'v')) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(request);
    if (hit) return hit;
    const response = await fetch(request);
    if (response.ok && response.type === 'basic' && !response.redirected && !/no-store|private/i.test(response.headers.get('Cache-Control') || '')) await cache.put(request, response.clone()).catch(() => {});
    return response;
  })());
});
