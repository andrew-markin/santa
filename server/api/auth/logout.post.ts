// Ends the current session
export default defineEventHandler((event) => {
  deleteSession(event)
  return { ok: true }
})
