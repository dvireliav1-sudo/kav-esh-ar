// FORGE offline copy. App files: newest from the network, saved copy when offline. three.js: saved copy first.
const CORE = 'forge-core-7acff7d7', BIG = 'forge-big-512c8b83';
const FILES = ['./', 'css/forge.css', 'fonts/heebo-hebrew-wght-normal.woff2', 'fonts/heebo-latin-wght-normal.woff2', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512-mask.png', 'icons/icon-512.png', 'index.html', 'js/ai.js', 'js/app.js', 'js/camera.js', 'js/coach.js', 'js/coachchat.js', 'js/exercises.js', 'js/figure.js', 'js/figure3d.js', 'js/musclemap.js', 'js/plan.js', 'js/programs.js', 'js/pwa.js', 'js/store.js', 'manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(Promise.all([caches.open(CORE).then(c => c.addAll(FILES)), caches.open(BIG).then(c => c.add('vendor/three.module.min.js'))]).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('forge-') && n !== CORE && n !== BIG).map(n => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const key = u.origin + u.pathname;
  const save = async (name, r) => { if (r.ok && r.status === 200) { const c = r.clone(); e.waitUntil(caches.open(name).then(x => x.put(key, c)).catch(() => {})); } return r; };
  if (/\/vendor\//.test(u.pathname)) e.respondWith(caches.open(BIG).then(c => c.match(key)).then(h => h || fetch(e.request).then(r => save(BIG, r))));
  else e.respondWith(fetch(key, { cache: 'no-cache' }).then(r => save(CORE, r)).catch(() => caches.match(key).then(h => h || (e.request.mode === 'navigate' ? caches.match(u.origin + u.pathname.replace(/[^/]*$/, '')) : null)).then(h => h || Response.error())));
});
