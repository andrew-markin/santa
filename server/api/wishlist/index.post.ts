// Adds a wish to the end of the user's list
export default defineEventHandler(async (event) => {
  const user = requireConsent(event)
  const wish = await readValidatedBody(event, wishSchema.parse)
  const db = useDb()
  const row = db
    .prepare(
      `INSERT INTO entries (owner_id, author_id, kind, title, note, link, position)
       VALUES (?, ?, 'wish', ?, ?, ?, ?)
       RETURNING *`
    )
    .get(user.id, user.id, wish.title, wish.note, wish.link, nextPosition(db, user.id)) as EntryRow
  setResponseStatus(event, 201)
  return { id: row.id, title: row.title, note: row.note, link: row.link, position: row.position }
})
