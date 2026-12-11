/* TAKIBIBA Radio — オフラインで開けるようにするための仕組み（Service Worker）
   ネットがあるときは最新版を取りに行き、ないとき（または3秒応答がないとき）は保存しておいた版で開く */
const CACHE = 'takibiba-radio-v2';
const ASSETS = ['./', './index.html', './apple-touch-icon.png', './icon-512.png', './manifest.webmanifest'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(ASSETS.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if(req.method !== 'GET') return;
  const url = new URL(req.url);
  if(url.origin !== location.origin) return;   // SpotifyなどほかのサイトはそのままSpotifyへ
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = req.mode === 'navigate' ? './index.html' : req;
    try{
      const res = await Promise.race([
        fetch(req, { cache: 'no-cache' }),   // ブラウザに残った古い版を使わず、GitHubに更新がないか毎回確かめる
        new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 3000))
      ]);
      if(res && res.ok) cache.put(key, res.clone());
      return res;
    }catch(err){
      const hit = await cache.match(key, { ignoreSearch: true });
      if(hit) return hit;
      throw err;
    }
  })());
});
