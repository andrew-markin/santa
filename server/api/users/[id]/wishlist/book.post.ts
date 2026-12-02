// Books a wish for the giver: "this one is mine to give". One booking per wish, so that two
// givers of the same person, in different games, don't buy the same thing. The owner never
// learns of it: a booked wish looks the same to them as any other.
export default defineEventHandler(async (event) => {
  const user = requireConsent(event)
  const ownerId = await wishlistOwnerFrom(event)
  requireGiverOf(ownerId, user)
  const { id } = await readValidatedBody(event, wishRefSchema.parse)
  const db = useDb()

  // Nobody gives to themselves (see the circle), and the owner isn't a giver of their own
  const entry = getEntry(db, id)
  if (ownerId === user.id || !entry || entry.kind !== 'wish' || entry.owner_id !== ownerId) {
    throw createError({ statusCode: 404, statusMessage: 'Wish not found' })
  }
  const booked = db
    .prepare('UPDATE entries SET booked_by = ? WHERE id = ? AND booked_by IS NULL')
    .run(user.id, id)
  // Booking one's own booking again is nothing; someone else's is a refusal
  if (booked.changes === 0 && entry.booked_by !== user.id) {
    throw createError({ statusCode: 409, statusMessage: 'Booked by someone else' })
  }
  return giverWishlist(db, ownerId, user.id)
})
