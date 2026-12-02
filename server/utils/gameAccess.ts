import type { H3Event } from 'h3'

import type { CurrentUser } from '#shared/types/auth'

import { idParamsSchema } from '../../shared/utils/validation'
import type { GameRow } from './games'

// The game's id in the URL: /api/games/:id/…
export async function gameIdFrom(event: H3Event): Promise<number> {
  const { id } = await getValidatedRouterParams(event, idParamsSchema.parse)
  return id
}

// The game with this id, or 404. Unknown games answer the same to everyone.
export function requireGame(event: H3Event, id: number): GameRow {
  const game = getGame(useDb(), id)
  if (!game) throw createError({ statusCode: 404, statusMessage: 'Game not found' })
  return game
}

// The game only its organizer may change; 403 for anyone else
export function requireOrganizedGame(event: H3Event, id: number, user: CurrentUser): GameRow {
  const game = requireGame(event, id)
  if (game.organizer_id !== user.id) {
    throw createError({ statusCode: 403, statusMessage: 'Only the organizer can do that' })
  }
  return game
}

// The game the signed-in user takes part in; 404 for games they don't, as for unknown ones:
// who takes part in whose game isn't anyone else's business
export function requireParticipatedGame(event: H3Event, id: number, user: CurrentUser): GameRow {
  const db = useDb()
  const game = requireGame(event, id)
  if (!isParticipant(db, game.id, user.id)) {
    throw createError({ statusCode: 404, statusMessage: 'Game not found' })
  }
  return game
}
