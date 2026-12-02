// Leaves the game before the draw. After it there is no way back on one's own: the circle
// is final, and someone is counting on the gift. The organizer can exclude a participant.
export default defineEventHandler(async (event) => {
  const user = requireConsent(event)
  const id = await gameIdFrom(event)
  const db = useDb()
  const game = requireParticipatedGame(event, id, user)
  const now = new Date()

  if (gamePhase(game, participantCount(db, id), now) !== 'gathering') {
    throw createError({
      statusCode: 409,
      statusMessage: 'The game has been drawn: ask the organizer'
    })
  }
  excludeParticipant(db, game, user.id, now)
  return { ok: true }
})
