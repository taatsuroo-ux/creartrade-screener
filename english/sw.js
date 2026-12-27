// Opens the page without a connection. The newest files come first; the saved copy only when the network fails.
const NAME = 'english-865fb431', FILES = ['./', 'topics.js?v=865fb431', 'people.js?v=865fb431', 'words.js?v=865fb431', 'uses.js?v=865fb431', 'app.js?v=865fb431'];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('english-') && k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  if (u.href.startsWith(self.registration.scope + 'voice/')) { // the recogniser: kept apart, so a new version of the page does not load it again
    if (/\.js$/.test(u.pathname)) e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open('voice-1').then(x => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request).then(r => r || Response.error())));
    return;
  }
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(NAME).then(x => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: e.request.mode === 'navigate' }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
