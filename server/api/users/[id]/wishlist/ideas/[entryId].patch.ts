// Changes the text of the giver's own idea or note
export default defineEventHandler(async (event) => {
  const user = requireConsent(event)
  const ownerId = await wishlistOwnerFrom(event)
  requireGiverOf(ownerId, user)
  const { entryId } = await getValidatedRouterParams(event, noteParamsSchema.parse)
  const { title } = await readValidatedBody(event, ideaPatchSchema.parse)
  const db = useDb()

  // Only what the giver wrote themselves: other givers' ideas are theirs
  const entry = getEntry(db, entryId)
  if (
    !entry ||
    entry.kind !== 'idea' ||
    entry.owner_id !== ownerId ||
    entry.author_id !== user.id
  ) {
    throw createError({ statusCode: 404, statusMessage: 'Note not found' })
  }
  db.prepare('UPDATE entries SET title = ? WHERE id = ?').run(title, entryId)
  return giverWishlist(db, ownerId, user.id)
})
