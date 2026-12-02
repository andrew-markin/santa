// The games the user takes part in: the organizer's among them
export default defineEventHandler((event) => {
  const user = requireConsent(event)
  const db = useDb()
  const now = new Date()
  const games = db
    .prepare(
      `SELECT g.* FROM games g
       JOIN game_participants p ON p.game_id = g.id
       WHERE p.user_id = ? AND p.left_at IS NULL
       ORDER BY g.draw_at DESC, g.id DESC`
    )
    .all(user.id) as GameRow[]
  return games.map((game) => gameSummary(db, game, user.id, now))
})
