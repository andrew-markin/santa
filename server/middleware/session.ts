// Puts the signed-in user into `event.context.user` for API handlers and SSR
export default defineEventHandler((event) => {
  if (event.path.startsWith('/_nuxt/')) return

  const session = resolveSession(event)
  if (!session) return
  const user = findCurrentUser(session.userId)
  if (!user) return
  event.context.user = user
})
