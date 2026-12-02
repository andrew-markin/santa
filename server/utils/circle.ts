import type { Db } from './db'

// Three is the minimum: with two, it's clear who gives to whom
export const MIN_PARTICIPANTS = 3

// Who gives to whom is never stored. Every participant draws a lot (16 random bytes) when they
// join, and the circle is the participants in the order of their lots: each gives to the next
// one, the last to the first. Until the draw date the circle isn't final, as each new
// participant changes the order, but nobody can see it: the lots never leave the server.
// Once the draw date has passed, the list only changes through exclusion, and the circle
// closes by itself where the excluded participant stood.

// Active participants of the game in the order of their lots
export function circleOrder(db: Db, gameId: number): number[] {
  const rows = db
    .prepare(
      `SELECT user_id FROM game_participants
       WHERE game_id = ? AND left_at IS NULL
       ORDER BY lot, user_id`
    )
    .all(gameId) as { user_id: number }[]
  return rows.map((row) => row.user_id)
}

// Who the user gives to in the game: the next one in the circle. Null when the user is not in
// it, or is alone in it: there is nobody to give to. The callers show the result only when
// the game's phase is 'running' or 'finished' (see gamePhase).
export function recipientOf(db: Db, gameId: number, userId: number): number | null {
  const order = circleOrder(db, gameId)
  const index = order.indexOf(userId)
  if (index === -1 || order.length < 2) return null
  return order[(index + 1) % order.length]!
}
