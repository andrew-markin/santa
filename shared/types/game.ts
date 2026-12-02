// The phase of a game, see gamePhase() in server/utils/games.ts
export type GamePhase = 'gathering' | 'short' | 'running' | 'finished'

// A user as others see them: no more is ever sent about anyone but the signed-in user themselves
export interface PersonView {
  id: number
  firstName: string
  lastName: string
  avatarUrl: string
}

export interface ParticipantView extends PersonView {
  // Set while the participant hasn't dismissed the notice that their recipient changed
  recipientChanged: boolean
}

// A game as the client gets it. Participants get the participants and the invite token;
// everyone else sees what the invite page shows: title, organizer, dates, phase.
// The recipient is the viewer's own, and only once the circle is known.
export interface GameView {
  id: number
  title: string
  budget: string
  notes: string
  drawAt: string
  giftAt: string
  phase: GamePhase
  participantCount: number
  isOrganizer: boolean
  isParticipant: boolean
  organizer: PersonView
  inviteToken: string | null
  participants: ParticipantView[] | null
  recipient: PersonView | null
  recipientChanged: boolean
}

// One line of the list of games
export interface GameSummary {
  id: number
  title: string
  drawAt: string
  giftAt: string
  phase: GamePhase
  participantCount: number
  isOrganizer: boolean
  recipient: PersonView | null
  recipientChanged: boolean
}
