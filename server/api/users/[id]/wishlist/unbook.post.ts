// Takes the giver's booking off a wish; nobody else's booking can be taken off
export default defineEventHandler(async (event) => {
  const user = requireConsent(event)
  const ownerId = await wishlistOwnerFrom(event)
  requireGiverOf(ownerId, user)
  const { id } = await readValidatedBody(event, wishRefSchema.parse)
  const db = useDb()

  const entry = getEntry(db, id)
  if (!entry || entry.kind !== 'wish' || entry.owner_id !== ownerId) {
    throw createError({ statusCode: 404, statusMessage: 'Wish not found' })
  }
  db.prepare('UPDATE entries SET booked_by = NULL WHERE id = ? AND booked_by = ?').run(id, user.id)
  return giverWishlist(db, ownerId, user.id)
})
