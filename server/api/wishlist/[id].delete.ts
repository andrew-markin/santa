// Removes a wish of the user, with the notes the givers left about it
export default defineEventHandler(async (event) => {
  const user = requireConsent(event)
  const { id } = await getValidatedRouterParams(event, idParamsSchema.parse)

  const db = useDb()
  const entry = getEntry(db, id)
  if (!entry || entry.kind !== 'wish' || entry.owner_id !== user.id) {
    throw createError({ statusCode: 404, statusMessage: 'Wish not found' })
  }
  db.prepare('DELETE FROM entries WHERE id = ?').run(id)
  return { ok: true }
})
