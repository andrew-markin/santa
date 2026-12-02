// Sign-in without VK, for development only: /dev/login?id=1&name=Аня&last=Иванова signs in as
// a test user, creating them at the first call. Different ids are different users, which is
// how to look at a game from several sides. The test users accept the privacy policy unless
// the URL has consent=0. Not part of the production build: the handler answers 404 there.
export default defineEventHandler((event) => {
  if (!import.meta.dev) {
    throw createError({ statusCode: 404, statusMessage: 'Not found' })
  }

  const query = getQuery(event)
  const id = Number(query.id) || 1
  const name = typeof query.name === 'string' && query.name ? query.name : 'Тест'
  const last = typeof query.last === 'string' ? query.last : ''
  const consent = query.consent !== '0'

  const db = useDb()
  // Negative VK ids can't belong to real profiles
  const existing = db.prepare('SELECT id FROM users WHERE vk_id = ?').get(-id) as
    { id: number } | undefined
  const user = existing
    ? findCurrentUser(existing.id)!
    : upsertVkUser({ vkId: -id, firstName: name, lastName: last, avatarUrl: '' })
  if (consent && !user.consentAt) acceptPolicy(user.id, POLICY_VERSION)

  createSession(event, user.id)
  return sendRedirect(event, safeRedirect(query.redirect))
})
