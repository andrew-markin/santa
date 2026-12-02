// Deletes the signed-in user with their personal data and ends the session
export default defineEventHandler((event) => {
  const user = requireUser(event)
  deleteAccount(useDb(), user.id)
  // The session's row went with the user; the cookie is still in the browser
  deleteSession(event)
  return { ok: true }
})
