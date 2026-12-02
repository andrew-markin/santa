import { type Db, transaction } from './db'
import { excludeParticipant, type GameRow } from './games'

// Removes the user with their personal data: profile, sessions, wishlist, participation in
// games. In the games that have drawn they are excluded like anyone else who can't take part,
// so the circle closes and nobody is left without a giver.
export function deleteAccount(db: Db, userId: number, now: Date = new Date()) {
  transaction(db, () => {
    const participations = db
      .prepare(
        `SELECT g.* FROM games g
         JOIN game_participants p ON p.game_id = g.id
         WHERE p.user_id = ? AND p.left_at IS NULL`
      )
      .all(userId) as GameRow[]
    for (const game of participations) excludeParticipant(db, game, userId, now)

    // Deleting the row removes what refers to the user: sessions and participation (CASCADE),
    // the wishlist with the notes on it (CASCADE by owner), the ideas they wrote (CASCADE by
    // author); their bookings are released (SET NULL). A game still organized by the user
    // would refuse (RESTRICT): excludeParticipant() must have passed it on or removed it.
    db.prepare('DELETE FROM users WHERE id = ?').run(userId)
  })
}
