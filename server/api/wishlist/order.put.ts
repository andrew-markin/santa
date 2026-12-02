// Sets the order of the user's wishes: `ids` lists them all, first to last. Numbers are
// stored rather than a linked list, so the order is one statement: a gap is left between
// neighbours to add into.
export default defineEventHandler(async (event) => {
  const user = requireConsent(event)
  const { ids } = await readValidatedBody(event, wishOrderSchema.parse)
  const db = useDb()

  const owned = new Set(wishesOf(db, user.id).map((row) => row.id))
  // The list has to be the whole of it: a wish that is missing would lose its place
  if (ids.length !== owned.size || ids.some((id) => !owned.has(id))) {
    throw createError({ statusCode: 409, statusMessage: 'The wishes have changed' })
  }

  transaction(db, () => {
    const update = db.prepare('UPDATE entries SET position = ? WHERE id = ?')
    ids.forEach((id, index) => update.run(index * 10, id))
  })
  return ownWishlist(db, user.id)
})
