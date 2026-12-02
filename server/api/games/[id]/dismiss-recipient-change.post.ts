// The participant has seen that their recipient changed
export default defineEventHandler(async (event) => {
  const user = requireConsent(event)
  const id = await gameIdFrom(event)
  requireParticipatedGame(event, id, user)
  dismissRecipientChange(useDb(), id, user.id)
  return { ok: true }
})
