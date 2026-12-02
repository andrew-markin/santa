// Creates a game; the creator becomes its organizer and first participant
export default defineEventHandler(async (event) => {
  const user = requireConsent(event)
  const settings = await readValidatedBody(event, gameSettingsSchema.parse)
  const now = new Date()

  // The dates belong to the future: the draw can't be over before anyone has joined
  if (Date.parse(settings.drawAt) <= now.getTime()) {
    throw createError({ statusCode: 400, statusMessage: 'The draw date must be in the future' })
  }

  const db = useDb()
  const game = transaction(db, (): GameRow => {
    const created = db
      .prepare(
        `INSERT INTO games (organizer_id, title, budget, notes, invite_token, draw_at, gift_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         RETURNING *`
      )
      .get(
        user.id,
        settings.title,
        settings.budget,
        settings.notes,
        randomToken(16),
        settings.drawAt,
        settings.giftAt
      ) as GameRow
    joinGame(db, created.id, user.id, now)
    return created
  })

  setResponseStatus(event, 201)
  return gameView(db, game, user, now)
})
