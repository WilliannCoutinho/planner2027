/* Service Worker do Planner 2027
   - recebe Web Push (o navegador o acorda mesmo com o site fechado);
   - abre a área certa ao tocar na notificação;
   - cache mínimo só para abrir o app sem rede (rede primeiro, para nunca servir versão velha com internet). */
const CACHE = 'planner2027-shell-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('planner2027-shell-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode !== 'navigate') return;
  e.respondWith(
    fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put('./index.html', copy)).catch(() => {});
      return res;
    }).catch(() => caches.match('./index.html').then((r) => r || Response.error())),
  );
});

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : '' }; }
  const title = d.title || 'Planner 2027';
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || 'Você tem uma nova notificação.',
    icon: './icons/icon-192.png',
    badge: './icons/badge-96.png',
    tag: d.tag || d.id || undefined,
    lang: 'pt-BR',
    data: { url: d.url || './', id: d.id || null },
    actions: [{ action: 'open', title: 'Abrir' }], // ignorado onde não há suporte (ex.: iOS)
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const mine = wins.find((c) => c.url.startsWith(self.registration.scope));
    if (mine) {
      try { await mine.focus(); } catch (_) { /* ignore */ }
      mine.postMessage({ type: 'navigate', url: target });
      return;
    }
    await self.clients.openWindow(target);
  })());
});
