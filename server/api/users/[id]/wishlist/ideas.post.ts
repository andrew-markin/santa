// Adds an idea of the giver to the recipient's wishlist: a gift of the giver's own choosing,
// which other givers then leave alone, or a note about one of the wishes (when `parentId` is
// given). The owner doesn't see the givers' ideas and notes.
export default defineEventHandler(async (event) => {
  const user = requireConsent(event)
  const ownerId = await wishlistOwnerFrom(event)
  requireGiverOf(ownerId, user)
  const idea = await readValidatedBody(event, ideaSchema.parse)
  const db = useDb()

  if (ownerId === user.id) {
    throw createError({ statusCode: 404, statusMessage: 'Wishlist not found' })
  }
  // A note is about a wish of this very wishlist
  if (idea.parentId !== undefined) {
    const parent = getEntry(db, idea.parentId)
    if (!parent || parent.kind !== 'wish' || parent.owner_id !== ownerId) {
      throw createError({ statusCode: 404, statusMessage: 'Wish not found' })
    }
  }

  db.prepare(
    `INSERT INTO entries (owner_id, author_id, parent_id, kind, title, position)
     VALUES (?, ?, ?, 'idea', ?, 0)`
  ).run(ownerId, user.id, idea.parentId ?? null, idea.title)
  setResponseStatus(event, 201)
  return giverWishlist(db, ownerId, user.id)
})
