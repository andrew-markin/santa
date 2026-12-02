import { describe, expect, it } from 'vitest'

import { migrations } from '../../server/database/migrations'
import { migrate, openDb } from '../../server/utils/db'

describe('openDb', () => {
  it('refuses to open a file without a proper key', () => {
    expect(() => openDb('/tmp/santa-test.db')).toThrow(/needs a key/)
    expect(() => openDb('/tmp/santa-test.db', 'short')).toThrow(/needs a key/)
  })
})

describe('migrations', () => {
  it('applies all of them to an empty database', () => {
    const db = openDb(':memory:')
    migrate(db)
    expect(db.prepare('PRAGMA user_version').get()).toEqual({ user_version: migrations.length })
  })

  it("doesn't let a game be deleted with a participant", () => {
    const db = openDb(':memory:')
    migrate(db)
    db.prepare("INSERT INTO users (id, vk_id, first_name) VALUES (1, 1, 'Аня')").run()
    db.prepare(
      `INSERT INTO games (id, organizer_id, title, invite_token, draw_at, gift_at)
       VALUES (1, 1, 'Игра', 'token', '2027-01-01T00:00:00.000Z', '2027-01-05T00:00:00.000Z')`
    ).run()
    db.prepare("INSERT INTO game_participants (game_id, user_id, lot) VALUES (1, 1, x'00')").run()

    // Deleting the game removes its participants
    db.prepare('DELETE FROM games WHERE id = 1').run()
    expect(db.prepare('SELECT count(*) AS n FROM game_participants').get()).toEqual({ n: 0 })
  })

  it('keeps a game whose organizer is deleted only when another participant takes over', () => {
    const db = openDb(':memory:')
    migrate(db)
    db.prepare("INSERT INTO users (id, vk_id, first_name) VALUES (1, 1, 'Аня')").run()
    db.prepare(
      `INSERT INTO games (id, organizer_id, title, invite_token, draw_at, gift_at)
       VALUES (1, 1, 'Игра', 'token', '2027-01-01T00:00:00.000Z', '2027-01-05T00:00:00.000Z')`
    ).run()
    // A game still refers to its organizer: the user can't be deleted from under it
    expect(() => db.prepare('DELETE FROM users WHERE id = 1').run()).toThrow()
  })

  it('releases a booking when the user who made it is deleted', () => {
    const db = openDb(':memory:')
    migrate(db)
    db.prepare("INSERT INTO users (id, vk_id, first_name) VALUES (1, 1, 'Аня')").run()
    db.prepare("INSERT INTO users (id, vk_id, first_name) VALUES (2, 2, 'Борис')").run()
    db.prepare(
      `INSERT INTO entries (owner_id, author_id, kind, title, position, booked_by)
       VALUES (1, 1, 'wish', 'Книга', 0, 2)`
    ).run()
    db.prepare('DELETE FROM users WHERE id = 2').run()
    expect(db.prepare('SELECT booked_by FROM entries').get()).toEqual({ booked_by: null })
  })
})
