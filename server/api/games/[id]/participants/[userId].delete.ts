import { participantParamsSchema } from '#shared/utils/validation'

// The organizer takes a participant out of the game. Before the draw that is all it takes;
// after it the circle closes where the participant stood (see excludeParticipant).
export default defineEventHandler(async (event) => {
  const user = requireConsent(event)
  const { id: gameId, userId } = await getValidatedRouterParams(
    event,
    participantParamsSchema.parse
  )
  const game = requireOrganizedGame(event, gameId, user)
  const db = useDb()

  // The organizer leaves through "leave", which hands the game on
  if (userId === user.id) {
    throw createError({ statusCode: 400, statusMessage: "The organizer can't exclude themselves" })
  }
  if (!isParticipant(db, gameId, userId)) {
    throw createError({ statusCode: 404, statusMessage: 'Participant not found' })
  }
  excludeParticipant(db, game, userId)
  return { ok: true }
})
