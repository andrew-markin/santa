// The wishlist of the user, for their giver: the wishes with their bookings and notes, and
// the givers' ideas. The owner gets it too, but as a giver nothing in it concerns them.
export default defineEventHandler(async (event) => {
  const user = requireConsent(event)
  const ownerId = await wishlistOwnerFrom(event)
  requireGiverOf(ownerId, user)
  return giverWishlist(useDb(), ownerId, user.id)
})
