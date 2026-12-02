import { beforeEach, describe, expect, it } from 'vitest'

import { type Db, migrate, openDb } from '../../server/utils/db'
import { gamePhase } from '../../server/utils/games'
import { canSeeWishlist, wishesOf } from '../../server/utils/wishlist'
import { giverWishlist, ownWishlist } from '../../server/utils/wishlistViews'

// Who gives to whom depends on random lots; here the lots are set so that user 1 gives to
// user 2, user 2 to user 3 and user 3 to user 1.
const LOT = (n: number) => new Uint8Array([n, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
const BEFORE_DRAW = new Date('2026-12-10T12:00:00.000Z')
const DRAWN = new Date('2026-12-11T00:00:00.000Z')

let db: Db
beforeEach(() => {
  db = openDb(':memory:')
  migrate(db)
  // Users 1–3 play together; 4 is nobody's giver
  for (const id of [1, 2, 3, 4]) {
    db.prepare('INSERT INTO users (id, vk_id, first_name) VALUES (?, ?, ?)').run(id, id, `U${id}`)
  }
  db.prepare(
    `INSERT INTO games (id, organizer_id, title, invite_token, draw_at, gift_at)
     VALUES (1, 1, 'Игра', 'token', ?, '2026-12-20T00:00:00.000Z')`
  ).run(DRAWN.toISOString())
  for (const id of [1, 2, 3]) {
    db.prepare('INSERT INTO game_participants (game_id, user_id, lot) VALUES (1, ?, ?)').run(
      id,
      LOT(id)
    )
  }
  // User 2's wishes: three of them, given out of order to see the ordering
  for (const [id, position] of [
    [11, 0],
    [12, 1],
    [13, 2]
  ] as const) {
    db.prepare(
      `INSERT INTO entries (id, owner_id, author_id, kind, title, position) VALUES (?, 2, 2, 'wish', ?, ?)`
    ).run(id, `Пожелание ${id}`, position)
  }
})

describe('canSeeWishlist', () => {
  it("is the owner's, and their givers' once the circle is known", () => {
    expect(gamePhase({ draw_at: DRAWN.toISOString(), gift_at: 'x' }, 3, BEFORE_DRAW)).toBe(
      'gathering'
    )
    // User 1 gives to user 2
    expect(canSeeWishlist(db, 2, 1, BEFORE_DRAW)).toBe(false)
    expect(canSeeWishlist(db, 2, 1, DRAWN)).toBe(true)
    expect(canSeeWishlist(db, 2, 2, BEFORE_DRAW)).toBe(true)
  })

  it("isn't for anyone else", () => {
    // User 3 gives to user 1, user 4 is outside the game
    expect(canSeeWishlist(db, 2, 3, DRAWN)).toBe(false)
    expect(canSeeWishlist(db, 2, 4, DRAWN)).toBe(false)
  })
})

describe("the owner's view", () => {
  it('lists the wishes in their order and nothing about the givers', () => {
    db.prepare('UPDATE entries SET booked_by = 1 WHERE id = 12').run()
    db.prepare(
      `INSERT INTO entries (owner_id, author_id, parent_id, kind, title, position) VALUES
         (2, 1, 12, 'idea', 'Заметка', 0),
         (2, 1, NULL, 'idea', 'Идея', 0)`
    ).run()
    expect(ownWishlist(db, 2).map((wish) => [wish.id, wish.title])).toEqual([
      [11, 'Пожелание 11'],
      [12, 'Пожелание 12'],
      [13, 'Пожелание 13']
    ])
    expect(Object.keys(ownWishlist(db, 2)[0]!)).not.toContain('booking')
  })
})

describe("the giver's view", () => {
  function withGivers() {
    // User 1 booked wish 11 and left a note on 12; user 4, who isn't even a giver, can't be here,
    // so a booking by "someone else" needs another game where someone else gives to user 2
    db.prepare('UPDATE entries SET booked_by = 1 WHERE id = 11').run()
    db.prepare(
      `INSERT INTO entries (owner_id, author_id, parent_id, kind, title, position) VALUES
         (2, 1, 12, 'idea', 'Моя заметка', 0),
         (2, 3, 13, 'idea', 'Чужая заметка', 0),
         (2, 3, NULL, 'idea', 'Чужая идея', 0),
         (2, 1, NULL, 'idea', 'Моя идея', 0)`
    ).run()
  }

  it('tells bookings and notes apart as the viewer’s or someone else’s, never naming anyone', () => {
    withGivers()
    const view = giverWishlist(db, 2, 1)
    expect(view.owner.id).toBe(2)
    expect(view.wishes.map((wish) => [wish.id, wish.booking])).toEqual([
      [11, 'mine'],
      [12, 'none'],
      [13, 'none']
    ])
    expect(view.wishes[1]!.notes).toEqual([
      { id: expect.any(Number), title: 'Моя заметка', mine: true }
    ])
    expect(view.wishes[2]!.notes).toEqual([
      { id: expect.any(Number), title: 'Чужая заметка', mine: false }
    ])
    expect(view.ideas.map((idea) => [idea.title, idea.mine])).toEqual([
      ['Чужая идея', false],
      ['Моя идея', true]
    ])
    // Not a word about who the other giver is
    expect(JSON.stringify(view)).not.toMatch(/"author|"booked_by|user_id|"id":3/)
  })

  it('attributes everything to others for a giver who left nothing', () => {
    withGivers()
    // User 1 gives to user 2 in the game; here the viewer is another hypothetical giver, 5
    db.prepare('INSERT INTO users (id, vk_id, first_name) VALUES (5, 5, 1)').run()
    const view = giverWishlist(db, 2, 5)
    expect(view.wishes[0]!.booking).toBe('other')
    expect(view.wishes.flatMap((wish) => wish.notes).every((note) => !note.mine)).toBe(true)
    expect(view.ideas.every((idea) => !idea.mine)).toBe(true)
  })

  it('puts a new wish after the others', () => {
    const last = Math.max(...wishesOf(db, 2).map((row) => row.position)) + 1
    db.prepare(
      `INSERT INTO entries (owner_id, author_id, kind, title, position) VALUES (2, 2, 'wish', 'Новое', ?)`
    ).run(last)
    expect(giverWishlist(db, 2, 1).wishes.at(-1)?.title).toBe('Новое')
  })
})
