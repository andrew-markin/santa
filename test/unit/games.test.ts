import { beforeEach, describe, expect, it } from 'vitest'

import { circleOrder, recipientOf } from '../../server/utils/circle'
import { type Db, migrate, openDb } from '../../server/utils/db'
import {
  activeParticipants,
  dismissRecipientChange,
  excludeParticipant,
  gamePhase,
  joinGame,
  participantsOf,
  recipientsKnown,
  recipientsOf
} from '../../server/utils/games'

// The lots are random, so the circle's order isn't known in advance: the tests put the lots
// in by hand to have a particular order
const LOT = (n: number) => new Uint8Array([n, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
const T0 = new Date('2026-12-10T12:00:00.000Z')
const DRAWN = new Date('2026-12-11T00:00:00.000Z')
const OVER = new Date('2026-12-20T00:00:00.000Z')

let db: Db
beforeEach(() => {
  db = openDb(':memory:')
  migrate(db)
  for (const id of [1, 2, 3, 4, 5]) {
    db.prepare('INSERT INTO users (id, vk_id, first_name) VALUES (?, ?, ?)').run(id, id, `U${id}`)
  }
})

function game(dates = { draw_at: DRAWN.toISOString(), gift_at: OVER.toISOString() }) {
  db.prepare(
    `INSERT INTO games (id, organizer_id, title, invite_token, draw_at, gift_at)
     VALUES (1, 1, 'Игра', 'token', ?, ?)`
  ).run(dates.draw_at, dates.gift_at)
}

function participants(...ids: number[]) {
  for (const [index, id] of ids.entries()) {
    db.prepare(
      `INSERT INTO game_participants (game_id, user_id, lot, joined_at) VALUES (1, ?, ?, ?)`
    ).run(id, LOT(index + 1), new Date(T0.getTime() + index * 1000).toISOString())
  }
}

describe('gamePhase', () => {
  const dates = { draw_at: DRAWN.toISOString(), gift_at: OVER.toISOString() }

  it('follows the dates', () => {
    expect(gamePhase(dates, 5, T0)).toBe('gathering')
    expect(gamePhase(dates, 5, DRAWN)).toBe('running')
    expect(gamePhase(dates, 5, OVER)).toBe('finished')
  })

  it('has no circle with fewer than three participants', () => {
    expect(gamePhase(dates, 2, DRAWN)).toBe('short')
    expect(gamePhase(dates, 3, DRAWN)).toBe('running')
    expect(recipientsKnown('short')).toBe(false)
    expect(recipientsKnown('running')).toBe(true)
    expect(recipientsKnown('finished')).toBe(true)
  })
})

describe('circle', () => {
  it('makes everyone give to the next one by lot, the last to the first', () => {
    game()
    participants(3, 1, 2)
    expect(circleOrder(db, 1)).toEqual([3, 1, 2])
    expect(recipientOf(db, 1, 3)).toBe(1)
    expect(recipientOf(db, 1, 1)).toBe(2)
    expect(recipientOf(db, 1, 2)).toBe(3)
  })

  it('gives nobody to a stranger or to someone alone', () => {
    game()
    participants(3, 1)
    expect(recipientOf(db, 1, 2)).toBeNull()
    excludeParticipant(db, { ...gameRow(), id: 1 }, 1, T0)
    expect(recipientOf(db, 1, 3)).toBeNull()
  })
})

function gameRow() {
  return db.prepare('SELECT * FROM games WHERE id = 1').get() as Parameters<
    typeof excludeParticipant
  >[1]
}

describe('excluding after the draw', () => {
  it('closes the circle where the participant stood', () => {
    game()
    participants(3, 1, 2, 4)
    // 4 gives to 3; exclude 3, and 4 now gives to 1
    excludeParticipant(db, gameRow(), 3, DRAWN)
    expect(circleOrder(db, 1)).toEqual([1, 2, 4])
    expect(recipientOf(db, 1, 4)).toBe(1)
    expect(recipientOf(db, 1, 1)).toBe(2)
  })

  it('tells the giver whose recipient changed, once', () => {
    game()
    participants(3, 1, 2, 4)
    excludeParticipant(db, gameRow(), 3, DRAWN)
    const changed = () =>
      (
        db
          .prepare(
            'SELECT user_id FROM game_participants WHERE game_id = 1 AND recipient_changed_at IS NOT NULL'
          )
          .all() as { user_id: number }[]
      ).map((row) => row.user_id)
    expect(changed()).toEqual([4])
    dismissRecipientChange(db, 1, 4)
    expect(changed()).toEqual([])
  })

  it('tells nobody when too few remain to have recipients', () => {
    game()
    participants(3, 1, 2)
    excludeParticipant(db, gameRow(), 3, DRAWN)
    expect(
      db
        .prepare(
          'SELECT count(*) AS n FROM game_participants WHERE recipient_changed_at IS NOT NULL'
        )
        .get()
    ).toEqual({ n: 0 })
    expect(recipientsOf(db, 1, DRAWN)).toEqual([])
  })

  it('hands the organization to whoever joined first', () => {
    game()
    participants(1, 2, 3)
    excludeParticipant(db, gameRow(), 1, DRAWN)
    expect(gameRow().organizer_id).toBe(2)
  })

  it('removes a game left without participants', () => {
    game()
    participants(1, 2, 3)
    for (const id of [1, 2, 3]) excludeParticipant(db, gameRow(), id, T0)
    expect(gameRow()).toBeUndefined()
  })
})

describe('excluding before the draw', () => {
  it('is just leaving: nobody is told anything', () => {
    game()
    participants(3, 1, 2)
    excludeParticipant(db, gameRow(), 3, T0)
    expect(circleOrder(db, 1)).toEqual([1, 2])
    expect(
      db
        .prepare(
          'SELECT count(*) AS n FROM game_participants WHERE recipient_changed_at IS NOT NULL'
        )
        .get()
    ).toEqual({ n: 0 })
  })

  it('lets the user come back with a new lot, at the end of the list', () => {
    game()
    participants(3, 1, 2)
    excludeParticipant(db, gameRow(), 1, T0)
    joinGame(db, 1, 1, new Date(T0.getTime() + 10_000))
    expect(activeParticipants(db, 1).map((row) => row.user_id)).toEqual([3, 2, 1])
    expect(circleOrder(db, 1)).toHaveLength(3)
  })
})

describe('recipientsOf', () => {
  it('lists the recipients of the games that have drawn, and only then', () => {
    game()
    participants(3, 1, 2)
    expect(recipientsOf(db, 3, T0)).toEqual([])
    expect(recipientsOf(db, 3, DRAWN)).toEqual([1])
    expect(recipientsOf(db, 1, OVER)).toEqual([2])
  })

  it('is empty where there were too few participants', () => {
    game()
    participants(3, 1)
    expect(recipientsOf(db, 3, DRAWN)).toEqual([])
  })
})

describe('participantsOf', () => {
  it('lists the users still in the game, in the order they joined', () => {
    game()
    participants(3, 1, 2)
    expect(participantsOf(db, 1).map((row) => row.id)).toEqual([3, 1, 2])
  })
})
