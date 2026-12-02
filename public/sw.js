// The service worker makes the app installable and shows a page when the network is down.
// Pages are never cached: they are rendered for the signed-in user, and the data lives on the
// server anyway. Only the build's static files are kept, under a name that changes with each
// release, so an update never mixes old and new files.
const VERSION = 'santa-2026-12-02'

// The page for when the network is down, in the language of the phone. A new language adds a
// file to public/offline and a line here; Russian serves everyone until there are others.
const OFFLINE_PAGES = { ru: '/offline/ru.html' }

function offlinePage() {
  const language = (navigator.language || 'ru').split('-')[0].toLowerCase()
  return OFFLINE_PAGES[language] ?? OFFLINE_PAGES.ru
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => Promise.all(Object.values(OFFLINE_PAGES).map((page) => cache.add(page))))
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key)))
      )
  )
  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // A page: from the network, or the offline page when there is none
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(offlinePage())))
    return
  }
  // The API and sign-in always go to the network
  if (!url.pathname.startsWith('/_nuxt/')) return

  // Static files have hashed names, so a cached copy is as good as a fresh one
  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            caches.open(VERSION).then((cache) => cache.put(request, copy))
          }
          return response
        })
        .catch(() => cached || Response.error())
      return cached || network
    })
  )
})
