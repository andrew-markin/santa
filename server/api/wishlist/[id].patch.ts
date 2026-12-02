// Changes a wish of the user; the notes the givers left about it stay
export default defineEventHandler(async (event) => {
  const user = requireConsent(event)
  const { id } = await getValidatedRouterParams(event, idParamsSchema.parse)
  const patch = await readValidatedBody(event, wishPatchSchema.parse)

  const db = useDb()
  const entry = getEntry(db, id)
  // Wishes that aren't the user's own are nobody's business: the same 404 as when absent
  if (!entry || entry.kind !== 'wish' || entry.owner_id !== user.id) {
    throw createError({ statusCode: 404, statusMessage: 'Wish not found' })
  }

  const row = db
    .prepare('UPDATE entries SET title = ?, note = ?, link = ? WHERE id = ? RETURNING *')
    .get(
      patch.title ?? entry.title,
      patch.note ?? entry.note,
      patch.link ?? entry.link,
      id
    ) as EntryRow
  return { id: row.id, title: row.title, note: row.note, link: row.link, position: row.position }
})
