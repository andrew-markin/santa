// Joins the game by its id, known from the invite page. Only while the draw date hasn't come.
export default defineEventHandler(async (event) => {
  const user = requireConsent(event)
  const id = await gameIdFrom(event)
  const db = useDb()
  const game = requireGame(event, id)
  const now = new Date()

  if (gamePhase(game, participantCount(db, id), now) !== 'gathering') {
    throw createError({ statusCode: 409, statusMessage: "The game isn't open for joining" })
  }
  joinGame(db, id, user.id, now)
  return gameView(db, game, user, now)
})
