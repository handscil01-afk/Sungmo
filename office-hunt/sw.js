const CACHE = 'office-hunt-v10';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png',
  './css/app.css',
  './js/config.js', './js/util.js', './js/store.js', './js/pwa.js', './js/data.js', './js/geo.js', './js/core.js', './js/view.js', './js/session.js', './js/lists.js', './js/detail.js', './js/assign.js', './js/phone.js', './js/bulk.js', './js/settings.js', './js/app.js',
  './img/icons/agency.png', './img/icons/listing.png', './img/icons/log.png', './img/icons/settings.png', './img/icons/cond.png', './img/icons/call.png', './img/icons/sms.png', './img/icons/map.png', './img/icons/route.png', './img/icons/search.png', './img/icons/add.png', './img/icons/back.png', './img/icons/memo.png', './img/icons/date.png', './img/icons/assignee.png', './img/icons/st-none.png', './img/icons/st-called.png', './img/icons/st-waiting.png', './img/icons/st-visited.png', './img/icons/st-got.png', './img/icons/st-nolisting.png', './img/icons/st-excluded.png', './img/icons/center.png', './img/icons/access.png', './img/icons/fire.png',
  './data/dongjak-seed.json', './data/dongjak-geo.json',
  './vendor/firebase-app.js', './vendor/firebase-auth.js', './vendor/firebase-database.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // 앱 화면은 인터넷이 되면 항상 새 버전을, 안 되면 저장해 둔 버전을 씀
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req, { cache:'no-cache' }).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put('./index.html', cp)); return r; })
      .catch(() => caches.match('./index.html').then(r => r || caches.match('./'))));
    return;
  }
  // 앱 파일은 인터넷이 되면 새 파일을 먼저 받고, 안 되면 저장해 둔 파일을 씀
  if (url.origin === location.origin) {
    e.respondWith(fetch(req, { cache:'no-cache' }).then(r => { if (r && r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); } return r; })
      .catch(() => caches.match(req, { ignoreSearch: true })));
  }
});
