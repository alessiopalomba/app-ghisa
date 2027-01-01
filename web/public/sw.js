// Opens the app without network (issue #61). Only the page and its files: /api is never touched.
// No skipWaiting and no reload: a new worker takes over when the app has been closed.
// Change this file when the icons change: only then are the kept copies fetched again (icons: weight stack).
const CACHE = 'ghisa-shell-v1'
const FLAGS = 'ghisa-flags' // src/shared/offline/offlineCopy.ts marks here that a workout is under way
const STATIC = ['/favicon.svg', '/apple-touch-icon.png', '/icon-192.png', '/icon-512.png', '/manifest.webmanifest']
const SLOW_MS = 4000

const keptPage = async () => (await caches.open(CACHE)).match('/', { ignoreVary: true })
const training = async () => Boolean(await (await caches.open(FLAGS)).match('/workout'))

/** Stores the page only once all the files it names are stored, so the kept copy is always complete. */
async function keepPage(response) {
  const cache = await caches.open(CACHE)
  const assets = (await response.clone().text()).match(/\/assets\/[^"']+/g) ?? []
  for (const asset of assets) if (!(await cache.match(asset, { ignoreVary: true }))) await cache.add(asset)
  await cache.put('/', response)
  // shortcut: keeps only the files index.html names; with code splitting, keep the lazy chunks too.
  for (const request of await cache.keys()) {
    const { pathname } = new URL(request.url)
    if (pathname.startsWith('/assets/') && !assets.includes(pathname)) await cache.delete(request)
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      if (!((await training()) && (await keptPage()))) {
        const response = await fetch('/', { cache: 'reload' })
        if (!response.ok) throw new Error(`page ${response.status}`)
        await keepPage(response)
      }
      await (await caches.open(CACHE)).addAll(STATIC)
    })(),
  )
})

/** The page: from the network, else the kept one. During a workout the kept one, so the version does not change under it. */
async function page(event) {
  const kept = await keptPage()
  if (kept && (await training())) return kept
  try {
    const network = fetch(event.request)
    const response = kept
      ? await Promise.race([network, new Promise((_, reject) => setTimeout(reject, SLOW_MS))])
      : await network
    if (response.ok && response.headers.get('content-type')?.includes('text/html')) {
      event.waitUntil(keepPage(response.clone()).catch(() => {}))
    }
    return response.status >= 500 && kept ? kept : response
  } catch {
    return kept ?? Response.error()
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.pathname === '/api' ||
    url.pathname.startsWith('/api/')
  )
    return
  if (request.mode === 'navigate') event.respondWith(page(event))
  else event.respondWith(caches.match(request, { ignoreVary: true }).then((kept) => kept ?? fetch(request)))
})
