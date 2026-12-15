const prefix = 'word-ocean-shell-'
const current = prefix + 'BUILD_ID'
const dictionaries = 'word-ocean-data-v1'
const scope = self.registration.scope
self.addEventListener('install', event => {
  event.waitUntil(caches.open(current).then(cache => cache.addAll(/*shell*/[])))
})
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith(prefix) && name !== current) await caches.delete(name)
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', event => {
  const req = event.request
  if (req.method !== 'GET' || !req.url.startsWith(scope) || req.headers.has('Authorization')) return
  const path = req.url.slice(scope.length)
  const data = /^(json|similar)\/.+\.json$/.test(path)
  if (!data && req.mode !== 'navigate' && !/^(assets|icons)\/|^manifest\.json$/.test(path)) return
  event.respondWith((async () => {
    const cache = await caches.open(data ? dictionaries : current)
    const hit = await cache.match(req.mode === 'navigate' ? scope : req, { ignoreVary: true })
    if (hit) return hit
    const response = await fetch(req)
    if (response.ok && data) await cache.put(req, response.clone()).catch(() => {})
    return response
  })())
})
