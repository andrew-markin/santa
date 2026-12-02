// The organizer changes the settings. A draw date that has come can't be moved once anyone
// has a recipient: nobody forgets who they give to. Where there were too few participants
// for a circle, it can still be moved, as that is the way to reopen the game for joining.
// Finishing things early is done by draw-now and finish-now.
export default defineEventHandler(async (event) => {
  const user = requireConsent(event)
  const id = await gameIdFrom(event)
  const game = requireOrganizedGame(event, id, user)
  const patch = await readValidatedBody(event, gamePatchSchema.parse)
  const now = new Date()
  const db = useDb()

  const next = {
    title: game.title,
    budget: game.budget,
    notes: game.notes,
    drawAt: game.draw_at,
    giftAt: game.gift_at,
    ...patch
  }
  if (patch.drawAt !== undefined) {
    const drawn = now.getTime() >= Date.parse(game.draw_at)
    const enough = participantCount(db, id) >= MIN_PARTICIPANTS
    if (drawn && enough) {
      throw createError({ statusCode: 409, statusMessage: "The draw date can't be moved now" })
    }
    if (Date.parse(next.drawAt) <= now.getTime()) {
      throw createError({ statusCode: 400, statusMessage: 'The draw date must be in the future' })
    }
  }
  if (Date.parse(next.giftAt) <= Date.parse(next.drawAt)) {
    throw createError({ statusCode: 400, statusMessage: 'The gift date must follow the draw date' })
  }

  const updated = db
    .prepare(
      `UPDATE games SET title = ?, budget = ?, notes = ?, draw_at = ?, gift_at = ? WHERE id = ?
       RETURNING *`
    )
    .get(next.title, next.budget, next.notes, next.drawAt, next.giftAt, id) as GameRow
  return gameView(db, updated, user, now)
})
