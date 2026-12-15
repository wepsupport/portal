/* WeP portal service worker.
 *
 * Chrome only offers "Install app" when a page has a manifest AND a service
 * worker that handles fetch, which is the whole reason this file exists. It
 * is deliberately network-first: the portal is one big HTML file that gets
 * replaced whenever something changes, and a cache-first worker would keep
 * handing the stall an old copy for days. So the network wins when there is
 * one, the cache answers when there is not, and the expo team can still open
 * the app in a hall with no signal.
 */
const CACHE = 'wep-portal-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest',
               './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(SHELL).catch(() => {}))   /* a missing file must not block install */
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;                 /* never touch the Apps Script posts */
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;  /* leave Google and the CDNs alone */

  e.respondWith(
    fetch(req)
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(req).then(hit => hit || caches.match('./index.html')))
  );
});
