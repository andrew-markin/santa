// Registers the service worker that makes the app installable and shows a page when the
// network is down (public/sw.js)
export default defineNuxtPlugin(() => {
  if (!('serviceWorker' in navigator)) return

  // Not in development: Vite serves modules by paths that stay the same while their contents
  // change, so a worker keeping copies would show yesterday's code. One left behind by a
  // production build served on the same address is removed, so it stops answering for the
  // dev server. To try the worker: npm run build, then npm run preview.
  if (import.meta.dev) {
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => registrations.forEach((registration) => registration.unregister()))
      .catch(() => {})
    return
  }

  navigator.serviceWorker.register('/sw.js').catch((error) => {
    console.warn("The service worker didn't register", error)
  })
})
