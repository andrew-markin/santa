// The organizer deletes a game that nobody has drawn yet: before the draw date, or after it
// when there were too few participants for a circle. Once anyone has a recipient, the game
// can only be finished.
export default defineEventHandler(async (event) => {
  const user = requireConsent(event)
  const id = await gameIdFrom(event)
  requireOrganizedGame(event, id, user)

  const db = useDb()
  const game = getGame(db, id)!
  if (recipientsKnown(gamePhase(game, participantCount(db, id)))) {
    throw createError({
      statusCode: 409,
      statusMessage: "The game has been drawn, it can't be deleted"
    })
  }
  db.prepare('DELETE FROM games WHERE id = ?').run(id)
  return { ok: true }
})
