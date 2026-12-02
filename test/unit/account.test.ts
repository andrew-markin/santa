import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { deleteAccount } from '../../server/utils/account'
import { circleOrder, recipientOf } from '../../server/utils/circle'
import { resetServerConfig, serverConfig } from '../../server/utils/config'
import { type Db, migrate, openDb } from '../../server/utils/db'
import { joinGame } from '../../server/utils/games'

describe('deleteAccount', () => {
  const DRAWN = new Date('2026-12-11T00:00:00.000Z')
  const T0 = new Date('2026-12-10T12:00:00.000Z')
  let db: Db
  beforeEach(() => {
    db = openDb(':memory:')
    migrate(db)
    for (const id of [1, 2, 3, 4]) {
      db.prepare('INSERT INTO users (id, vk_id, first_name) VALUES (?, ?, ?)').run(id, id, `U${id}`)
    }
    db.prepare(
      `INSERT INTO games (id, organizer_id, title, invite_token, draw_at, gift_at)
       VALUES (1, 1, 'Игра', 'token', ?, '2026-12-20T00:00:00.000Z')`
    ).run(DRAWN.toISOString())
    for (const id of [1, 2, 3, 4]) joinGame(db, 1, id, T0)
  })

  it('takes the user out of the circle of a drawn game and tells their giver', () => {
    const order = circleOrder(db, 1)
    const victim = order[1]!
    const giver = order[0]!
    deleteAccount(db, victim, DRAWN)
    expect(circleOrder(db, 1)).toHaveLength(3)
    expect(recipientOf(db, 1, giver)).toBe(order[2])
    expect(
      db
        .prepare(
          'SELECT count(*) AS n FROM game_participants WHERE recipient_changed_at IS NOT NULL'
        )
        .get()
    ).toEqual({ n: 1 })
  })

  it('removes the profile, the wishlist and the ideas of the user', () => {
    db.prepare(
      `INSERT INTO entries (id, owner_id, author_id, kind, title, position) VALUES
         (1, 2, 2, 'wish', 'Моё', 0),
         (2, 3, 2, 'idea', 'Моя идея', 0),
         (3, 3, 3, 'wish', 'Чужое', 0)`
    ).run()
    db.prepare('UPDATE entries SET booked_by = 2 WHERE id = 3').run()
    deleteAccount(db, 2, DRAWN)
    expect(db.prepare('SELECT id, owner_id, booked_by FROM entries ORDER BY id').all()).toEqual([
      { id: 3, owner_id: 3, booked_by: null }
    ])
    expect(db.prepare('SELECT count(*) AS n FROM users WHERE id = 2').get()).toEqual({ n: 0 })
  })

  it('passes an organized game on and keeps it', () => {
    deleteAccount(db, 1, DRAWN)
    const game = db.prepare('SELECT organizer_id FROM games WHERE id = 1').get()
    expect(game).not.toEqual({ organizer_id: 1 })
    expect(db.prepare('SELECT count(*) AS n FROM game_participants').get()).toEqual({ n: 3 })
  })
})

describe('serverConfig', () => {
  // An empty value reads as unset (server/utils/config.ts)
  const names = [
    'VK_APP_ID',
    'VK_CLIENT_SECRET',
    'DB_KEY',
    'DB_KEY_SOURCE',
    'LOCKBOX_SECRET_ID',
    'LOCKBOX_KEY_FILE'
  ]
  const saved = Object.fromEntries(names.map((name) => [name, process.env[name]]))
  beforeEach(() => {
    for (const name of names) process.env[name] = ''
    resetServerConfig()
  })
  afterEach(() => {
    for (const name of names) process.env[name] = saved[name]
    resetServerConfig()
  })

  it('takes the key from DB_KEY by default', () => {
    Object.assign(process.env, { VK_APP_ID: '1', VK_CLIENT_SECRET: 's', DB_KEY: 'ab'.repeat(32) })
    const config = serverConfig()
    expect(config.dbKeySource).toBe('env')
    expect(config.dbKey).toBe('ab'.repeat(32))
    expect(config.lockbox.entryKey).toBe('db_key')
  })

  it('names the variable that is missing', () => {
    expect(() => serverConfig()).toThrow(/VK_APP_ID is not set/)
    Object.assign(process.env, { VK_APP_ID: '1', VK_CLIENT_SECRET: 's' })
    expect(() => serverConfig()).toThrow(/DB_KEY is not set/)
  })

  it('reads the Lockbox settings when the key comes from there', () => {
    Object.assign(process.env, {
      VK_APP_ID: '1',
      VK_CLIENT_SECRET: 's',
      DB_KEY_SOURCE: 'lockbox',
      LOCKBOX_SECRET_ID: 'e6q1',
      LOCKBOX_KEY_FILE: '/keys/sa.json',
      LOCKBOX_ENTRY_KEY: 'santa'
    })
    expect(serverConfig()).toMatchObject({
      dbKeySource: 'lockbox',
      dbKey: '',
      lockbox: { secretId: 'e6q1', keyFile: '/keys/sa.json', entryKey: 'santa' }
    })
  })
})
