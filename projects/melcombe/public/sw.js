// No offline data: only the static offline screen is cached. Authenticated pages and API responses are never stored.
const OFFLINE_URL = '/offline.html';
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open('melcombe-offline-v1').then((c) => c.add(OFFLINE_URL)));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => caches.match(OFFLINE_URL)));
});
self.addEventListener('push', (e) => {
  const d = e.data ? e.data.json() : {};
  e.waitUntil(self.registration.showNotification(d.title || 'Melcombe', { body: d.body || '', icon: '/icons/logo.png' }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow('/'));
});
