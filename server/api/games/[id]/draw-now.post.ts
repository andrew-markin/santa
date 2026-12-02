// The organizer closes joining right now: the draw date becomes this moment, and everyone
// sees their recipient at once. Needs enough participants for a circle.
export default defineEventHandler(async (event) => {
  const user = requireConsent(event)
  const id = await gameIdFrom(event)
  const game = requireOrganizedGame(event, id, user)
  const db = useDb()
  const now = new Date()

  if (participantCount(db, id) < MIN_PARTICIPANTS) {
    throw createError({ statusCode: 409, statusMessage: 'Not enough participants' })
  }
  if (now.getTime() >= Date.parse(game.gift_at)) {
    throw createError({ statusCode: 409, statusMessage: 'The game is over' })
  }
  if (now.getTime() < Date.parse(game.draw_at)) {
    db.prepare('UPDATE games SET draw_at = ? WHERE id = ?').run(now.toISOString(), id)
  }
  return gameView(db, getGame(db, id)!, user, now)
})
