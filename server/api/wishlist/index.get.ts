// The user's own wishes, in their order
export default defineEventHandler((event) => {
  const user = requireConsent(event)
  return ownWishlist(useDb(), user.id)
})
