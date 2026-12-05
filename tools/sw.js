'use strict';
const prefix = 'suomiopas:' + self.registration.scope;
const version = prefix + ':v__VERSION__-__CACHE_DATE__';
const bundle = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(version).then(cache => cache.addAll(bundle)));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(prefix + ':') && key !== version).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(version);
    if (event.request.mode === 'navigate') {
      try {
        const response = await fetch(event.request);
        if (response.ok) {
          await cache.put('./index.html', response.clone());
          return response;
        }
      } catch { /* the offline shell is below */ }
      return await cache.match('./index.html') || Response.error();
    }
    return await cache.match(event.request) || fetch(event.request);
  })());
});
