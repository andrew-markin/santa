// The organizer ends the game right now: the gift date becomes this moment. So does the draw
// date if it hasn't come: nothing is drawn in a game that is over.
export default defineEventHandler(async (event) => {
  const user = requireConsent(event)
  const id = await gameIdFrom(event)
  requireOrganizedGame(event, id, user)
  const now = new Date().toISOString()

  const db = useDb()
  db.prepare('UPDATE games SET gift_at = ?, draw_at = min(draw_at, ?) WHERE id = ?').run(
    now,
    now,
    id
  )
  return gameView(db, getGame(db, id)!, user, new Date())
})
