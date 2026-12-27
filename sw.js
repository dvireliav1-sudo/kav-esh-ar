// Offline copy of the game. Game files: newest from the network, saved copy when offline.
// Large libraries and the detection model: saved copy first. Raise BIG when one of them changes.
const CORE = 'ka-core-1', BIG = 'ka-big-1';
const FILES = ['./', 'style.css', 'app.js', 'fx3d.js', 'music.js', 'music/lobby.mp3', 'music/game.mp3', 'music/heat.mp3', 'detector.js', 'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CORE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('ka-') && n !== CORE && n !== BIG).map(n => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const key = u.origin + u.pathname; // ?r=CODE links are the same page
  const save = async (name, r) => { if (r.ok && r.status === 200) { const c = r.clone(); e.waitUntil(caches.open(name).then(x => x.put(key, c)).catch(() => {})); } return r; };
  if (/\/(vendor|models)\//.test(u.pathname)) e.respondWith(caches.open(BIG).then(c => c.match(key)).then(h => h || fetch(e.request).then(r => save(BIG, r))));
  else e.respondWith(fetch(key, { cache: 'no-cache' }).then(r => save(CORE, r)).catch(() => caches.match(key).then(h => h || Response.error())));
});
