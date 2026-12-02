// A game for whoever opens it. Participants get everything about it; others get what the
// invite page shows. A game somebody isn't part of reads as unknown, unless they come with
// the invite token: `?token=` is how the invite page asks.
export default defineEventHandler(async (event) => {
  const user = requireConsent(event)
  const id = await gameIdFrom(event)
  const db = useDb()
  const game = getGame(db, id)

  const query = getQuery(event)
  const token = typeof query.token === 'string' ? query.token : ''
  if (!game || (!isParticipant(db, id, user.id) && token !== game.invite_token)) {
    throw createError({ statusCode: 404, statusMessage: 'Game not found' })
  }
  return gameView(db, game, user)
})
