/* KSQ və BSQ təhlili — oflayn işləmə və avtomatik yeniləmə (v2).
   Zəif internetdə köhnə versiya açılsa belə, yeni versiya arxa fonda yüklənib yaddaşa yazılır
   və növbəti açılışda tətbiq olunur. */
const CACHE = 'ksq-bsq-v2';
const ASSETS = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function navigate(e) {
  const net = fetch(e.request, { cache: 'no-store' }).then(async res => {
    if (res && res.ok) { const c = await caches.open(CACHE); await c.put('./index.html', res.clone()); }
    return res;
  });
  // Yükləmə vaxtı keçsə də dayandırılmır: arxa fonda bitir və yaddaşı yeniləyir.
  e.waitUntil(net.catch(() => {}));
  const fromCache = async () => {
    const c = await caches.open(CACHE);
    return (await c.match('./index.html')) || (await c.match('./'));
  };
  return new Promise(resolve => {
    let done = false;
    const give = r => { if (!done && r) { done = true; resolve(r); } };
    // 6 saniyəyə yeni versiya gəlməsə, yaddaşdakı açılır (varsa)
    const t = setTimeout(async () => give(await fromCache()), 6000);
    net.then(r => { clearTimeout(t); give(r); })
       .catch(async () => { clearTimeout(t); give((await fromCache()) || Response.error()); });
    // yaddaşda heç nə yoxdursa, internetin cavabını gözləyir
    net.finally(() => {}).then(() => {}, () => {});
  });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.mode === 'navigate' || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/')) {
    e.respondWith(navigate(e));
    return;
  }
  e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  })));
});
