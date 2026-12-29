// Parola service worker: works offline, picks up new versions when online, and shows a daily word.
const CACHE = 'parola-v55';
const CORE = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-512-maskable.png', './icons/apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('parola-') && k !== CACHE && k !== 'parola-wotd').map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(res => { const c = res.clone(); caches.open(CACHE).then(x => x.put('./index.html', c)); return res; }).catch(() => caches.match('./index.html')));
    return;
  }
  // Network first (so new icons/manifest show up straight away), cache only as offline fallback.
  e.respondWith(fetch(r, { cache: 'no-cache' }).then(res => {
    if (res.ok && new URL(r.url).origin === location.origin) { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)); }
    return res;
  }).catch(() => caches.match(r, { ignoreSearch: true })));
});
// Word of the day: the page stores the next two weeks of words in the 'parola-wotd' cache.
async function showWord() {
  try {
    const ca = await caches.open('parola-wotd'), res = await ca.match('/wotd.json');
    if (!res) return;
    const days = await res.json(), t = new Date().toISOString().slice(0, 10), w = days.find(d => d.d === t) || days[0];
    if (!w) return;
    await self.registration.showNotification('Parola · word of the day', { body: `${w.f}: ${w.b}`, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'wotd' });
  } catch (e) {}
}
self.addEventListener('periodicsync', e => { if (e.tag === 'parola-wotd') e.waitUntil(showWord()); });
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./'))); });
