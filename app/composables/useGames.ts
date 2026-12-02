import type { GamePhase, GameSummary, GameView } from '#shared/types/game'

// The games of the signed-in user
export const useGames = () => useFetch<GameSummary[]>('/api/games', { default: () => [] })

// One game; `id` is the route parameter
export const useGame = (id: () => string) => useFetch<GameView>(() => `/api/games/${id()}`)

// The invite link of a game: the address everyone who gets it can join by
export function inviteUrl(token: string) {
  return `${useRuntimeConfig().public.baseUrl}/join/${token}`
}

export const PHASE_COLORS: Record<GamePhase, 'primary' | 'warning' | 'success' | 'neutral'> = {
  gathering: 'primary',
  short: 'warning',
  running: 'success',
  finished: 'neutral'
}

// The name of a game's phase; the names live in the locale file, under games.phase
export function usePhaseLabel() {
  const { t } = useI18n()
  return (phase: GamePhase) => t(`games.phase.${phase}`)
}

// How the server names a refusal (its English status message, which never changes) and
// where each is worded in the user's language
const REFUSALS: Record<string, string> = {
  "The draw date can't be moved now": 'games.refused.drawDateLocked',
  'The draw date must be in the future': 'games.refused.drawDateFuture',
  'The gift date must follow the draw date': 'games.refused.giftAfterDraw',
  "The game has been drawn, it can't be deleted": 'games.refused.deleteDrawn',
  "The game isn't open for joining": 'games.refused.joinClosed',
  'The game has been drawn: ask the organizer': 'games.refused.leaveDrawn',
  'Not enough participants': 'games.refused.notEnough',
  'The game is over': 'games.refused.over',
  'Booked by someone else': 'wishlist.refused.booked',
  'The wishes have changed': 'wishlist.refused.changed'
}

// The message for a failed request, for a toast: the server's refusal when it named one
// (`fallback` is the key of what to say otherwise)
export function useApiError() {
  const { t } = useI18n()
  return (error: unknown, fallback: string) => {
    const message = (error as { data?: { statusMessage?: unknown } } | null)?.data?.statusMessage
    const key = typeof message === 'string' ? REFUSALS[message] : undefined
    return key ? t(key) : t(fallback)
  }
}
