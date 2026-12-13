// Service worker: makes Avalon installable as an app (Add to Home screen /
// Install) and lets the page itself open without a connection.
//
// Network first. Every request goes to the network exactly as before, so an
// update still reaches each phone on its next load (render.yaml sends
// Cache-Control: no-cache). A copy of the app's own files is kept, and used
// only when the network fails; the page then shows its usual waking or
// connection screens.
//
// PRIVACY: nothing secret passes through here. Roles, votes and cards travel
// over the game server's socket, which a service worker never sees; the game
// server is on another address in production, and /socket.io/ and /healthz
// are skipped in local dev. Only the app's public files (HTML, CSS, JS,
// strings, icons) are cached.

const CACHE = 'avalon-shell-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.add('./'))
      .catch(() => {}),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // fonts, the game server
  if (url.pathname.startsWith('/socket.io/') || url.pathname === '/healthz') return;
  // Every page load (with or without ?room=CODE) is the same one page.
  const key = req.mode === 'navigate' ? './' : req;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && res.type === 'basic') {
          const copy = res.clone();
          event.waitUntil(caches.open(CACHE).then((cache) => cache.put(key, copy)).catch(() => {}));
        }
        return res;
      })
      .catch(() => caches.match(key, { ignoreSearch: true }).then((hit) => hit || Response.error())),
  );
});
