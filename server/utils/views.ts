import type { CurrentUser } from '#shared/types/auth'
import type { GameSummary, GameView, ParticipantView, PersonView } from '#shared/types/game'

import { recipientOf } from './circle'
import type { Db } from './db'
import {
  gamePhase,
  type GameRow,
  isParticipant,
  participantCount,
  participantsOf,
  recipientsKnown
} from './games'

export function personView(db: Db, userId: number): PersonView {
  const row = db
    .prepare('SELECT id, first_name, last_name, avatar_url FROM users WHERE id = ?')
    .get(userId) as {
    id: number
    first_name: string
    last_name: string
    avatar_url: string
  }
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    avatarUrl: row.avatar_url
  }
}

interface Common {
  id: number
  title: string
  drawAt: string
  giftAt: string
  phase: GameView['phase']
  participantCount: number
  isOrganizer: boolean
  recipient: PersonView | null
  recipientChanged: boolean
}

// What a participant sees, and what everyone is told about a game: the phase, their own
// recipient once the circle is known, and whether it has changed
function commonView(db: Db, game: GameRow, viewerId: number, now: Date): Common {
  const count = participantCount(db, game.id)
  const phase = gamePhase(game, count, now)
  const participant = isParticipant(db, game.id, viewerId)
  const recipientId =
    participant && recipientsKnown(phase) ? recipientOf(db, game.id, viewerId) : null
  const notice = participant
    ? (db
        .prepare(
          'SELECT recipient_changed_at FROM game_participants WHERE game_id = ? AND user_id = ?'
        )
        .get(game.id, viewerId) as { recipient_changed_at: string | null })
    : { recipient_changed_at: null }
  return {
    id: game.id,
    title: game.title,
    drawAt: game.draw_at,
    giftAt: game.gift_at,
    phase,
    participantCount: count,
    isOrganizer: game.organizer_id === viewerId,
    recipient: recipientId ? personView(db, recipientId) : null,
    recipientChanged: !!notice.recipient_changed_at
  }
}

export function gameView(db: Db, game: GameRow, viewer: CurrentUser, now = new Date()): GameView {
  const participant = isParticipant(db, game.id, viewer.id)
  return {
    ...commonView(db, game, viewer.id, now),
    budget: game.budget,
    notes: game.notes,
    isParticipant: participant,
    organizer: personView(db, game.organizer_id),
    // The invite link is for participants to pass around
    inviteToken: participant ? game.invite_token : null,
    participants: participant
      ? participantsOf(db, game.id).map((row): ParticipantView => ({
          id: row.id,
          firstName: row.first_name,
          lastName: row.last_name,
          avatarUrl: row.avatar_url,
          recipientChanged: !!row.recipient_changed_at
        }))
      : null
  }
}

export function gameSummary(
  db: Db,
  game: GameRow,
  viewerId: number,
  now = new Date()
): GameSummary {
  return commonView(db, game, viewerId, now)
}
