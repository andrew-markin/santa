import { randomBytes } from 'node:crypto'

import type { GamePhase } from '../../shared/types/game'
import { circleOrder, MIN_PARTICIPANTS, recipientOf } from './circle'
import { type Db, transaction } from './db'

// A game as it is stored; the dates are ISO 8601 UTC
export interface GameRow {
  id: number
  organizer_id: number
  title: string
  budget: string
  notes: string
  invite_token: string
  draw_at: string
  gift_at: string
  created_at: string
  updated_at: string
}

// The state of a game follows from its two dates and the number of participants; it is never
// stored, so there is no moment when something has to happen and no scheduler to miss it:
// - gathering: the draw date hasn't come, anyone with the link may join;
// - short: the draw date has come with fewer than MIN_PARTICIPANTS, so there is no circle
//   and nobody has a recipient;
// - running: the circle is final and everyone sees their recipient;
// - finished: the gift date has come.
export function gamePhase(
  game: { draw_at: string; gift_at: string },
  participantCount: number,
  now: Date = new Date()
): GamePhase {
  const time = now.toISOString()
  if (time < game.draw_at) return 'gathering'
  if (time >= game.gift_at) return 'finished'
  return participantCount >= MIN_PARTICIPANTS ? 'running' : 'short'
}

// The recipients are known to the participants from the draw on: unless there were, or
// remain, too few of them to build a circle
export function recipientsKnown(phase: GamePhase) {
  return phase === 'running' || phase === 'finished'
}

export function getGame(db: Db, gameId: number): GameRow | undefined {
  return db.prepare('SELECT * FROM games WHERE id = ?').get(gameId) as GameRow | undefined
}

export function getGameByToken(db: Db, token: string): GameRow | undefined {
  return db.prepare('SELECT * FROM games WHERE invite_token = ?').get(token) as GameRow | undefined
}

export function participantCount(db: Db, gameId: number) {
  return (
    db
      .prepare('SELECT count(*) AS n FROM game_participants WHERE game_id = ? AND left_at IS NULL')
      .get(gameId) as { n: number }
  ).n
}

// The participants still in the game, in the order they joined
export function activeParticipants(db: Db, gameId: number) {
  return db
    .prepare(
      `SELECT user_id FROM game_participants
       WHERE game_id = ? AND left_at IS NULL
       ORDER BY joined_at, user_id`
    )
    .all(gameId) as { user_id: number }[]
}

export interface ParticipantRow {
  id: number
  first_name: string
  last_name: string
  avatar_url: string
  joined_at: string
  // Set while the participant hasn't dismissed the notice that their recipient changed
  recipient_changed_at: string | null
}

// The participants still in the game with what is shown about them
export function participantsOf(db: Db, gameId: number): ParticipantRow[] {
  return db
    .prepare(
      `SELECT u.id, u.first_name, u.last_name, u.avatar_url, p.joined_at, p.recipient_changed_at
       FROM game_participants p
       JOIN users u ON u.id = p.user_id
       WHERE p.game_id = ? AND p.left_at IS NULL
       ORDER BY p.joined_at, p.user_id`
    )
    .all(gameId) as ParticipantRow[]
}

// Adds the user to the game with a fresh lot. Someone who left before the draw may come back.
export function joinGame(db: Db, gameId: number, userId: number, now: Date = new Date()) {
  db.prepare(
    `INSERT INTO game_participants (game_id, user_id, lot, joined_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (game_id, user_id) DO UPDATE SET
       lot = excluded.lot,
       joined_at = excluded.joined_at,
       left_at = NULL,
       recipient_changed_at = NULL`
  ).run(gameId, userId, randomBytes(16), now.toISOString())
}

export function isParticipant(db: Db, gameId: number, userId: number) {
  return !!db
    .prepare(
      'SELECT 1 FROM game_participants WHERE game_id = ? AND user_id = ? AND left_at IS NULL'
    )
    .get(gameId, userId)
}

// Takes the participant out of the game. Before the draw that's all it takes: the circle isn't
// final. After the draw the circle closes where they stood: the one who gave to them now gives
// to their recipient, who is told that their recipient changed. The game keeps its organizer
// role filled: when the organizer goes, the participant who joined first takes over.
export function excludeParticipant(db: Db, game: GameRow, userId: number, now: Date = new Date()) {
  const time = now.toISOString()

  if (time >= game.draw_at) {
    const order = circleOrder(db, game.id)
    const index = order.indexOf(userId)
    // When fewer than MIN_PARTICIPANTS remain, nobody has a recipient any more, so there is
    // nobody to tell
    if (index !== -1 && order.length > MIN_PARTICIPANTS) {
      const giver = order[(index - 1 + order.length) % order.length]!
      db.prepare(
        `UPDATE game_participants SET recipient_changed_at = ?
         WHERE game_id = ? AND user_id = ?`
      ).run(time, game.id, giver)
    }
  }

  db.prepare('UPDATE game_participants SET left_at = ? WHERE game_id = ? AND user_id = ?').run(
    time,
    game.id,
    userId
  )

  if (game.organizer_id === userId) {
    const next = activeParticipants(db, game.id)[0]
    if (next) {
      db.prepare('UPDATE games SET organizer_id = ? WHERE id = ?').run(next.user_id, game.id)
    } else {
      db.prepare('DELETE FROM games WHERE id = ?').run(game.id)
    }
  }
}

export function dismissRecipientChange(db: Db, gameId: number, userId: number) {
  db.prepare(
    'UPDATE game_participants SET recipient_changed_at = NULL WHERE game_id = ? AND user_id = ?'
  ).run(gameId, userId)
}

// The users whose wishlists the user may see as their giver: their recipients in the games
// where the circle is known, finished ones included
export function recipientsOf(db: Db, userId: number, now: Date = new Date()): number[] {
  const games = db
    .prepare(
      `SELECT g.* FROM games g
       JOIN game_participants p ON p.game_id = g.id
       WHERE p.user_id = ? AND p.left_at IS NULL AND g.draw_at <= ?`
    )
    .all(userId, now.toISOString()) as GameRow[]
  const recipients = new Set<number>()
  for (const game of games) {
    if (!recipientsKnown(gamePhase(game, participantCount(db, game.id), now))) continue
    const recipient = recipientOf(db, game.id, userId)
    if (recipient) recipients.add(recipient)
  }
  return [...recipients]
}

// Runs `fn` in a transaction over the shared connection
export function inTransaction<T>(fn: () => T): T {
  return transaction(useDb(), fn)
}
