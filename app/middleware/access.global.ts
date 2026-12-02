// Enforces `access` from page meta. The API protects the data; this keeps guests from seeing
// pages they can't use, and brings them back to the same page after signing in.
export default defineNuxtRouteMiddleware((to) => {
  const user = useCurrentUser()

  // The app is used only after accepting the privacy policy; the policy itself stays open
  if (user.value && !user.value.consentAt && to.path !== '/consent' && to.path !== '/privacy') {
    return navigateTo(`/consent?redirect=${encodeURIComponent(to.fullPath)}`, { replace: true })
  }

  // The consent page has nothing more to say to whoever accepted already
  if (to.path === '/consent' && user.value?.consentAt) {
    const back =
      typeof to.query.redirect === 'string' && to.query.redirect.startsWith('/')
        ? to.query.redirect
        : '/'
    return navigateTo(back, { replace: true })
  }

  if (!to.meta.access) return
  if (!user.value) {
    // VK ID returns the browser to this page signed in
    return navigateTo(loginUrl(to.fullPath), { external: true })
  }
})
