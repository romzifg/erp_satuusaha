/* global version, assets, self, caches, fetch, URL */
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version)
      await cache.addAll(assets.map((url) => new Request(url, { cache: 'reload' })))
      await self.skipWaiting()
    })(),
  ),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith('su-pos-') && key !== version) await caches.delete(key)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (event) => {
  const req = event.request,
    url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin) return
  if (req.mode === 'navigate') {
    if (url.pathname === '/kasir') {
      event.respondWith(
        caches
          .open(version)
          .then((cache) => cache.match('/kasir'))
          .then((hit) => hit || fetch(req)),
      )
    } else if (!url.pathname.startsWith('/api/')) {
      event.respondWith(
        fetch(req)
          .then((res) => {
            if (res.status >= 500) throw Error()
            return res
          })
          .catch(async () => (await caches.open(version)).match('/kasir')),
      )
    }
  } else if (assets.includes(url.pathname) && url.pathname !== '/kasir') {
    event.respondWith(
      caches
        .open(version)
        .then((cache) => cache.match(url.pathname))
        .then((hit) => hit || fetch(req)),
    )
  }
})
