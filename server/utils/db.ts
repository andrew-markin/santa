import { chmodSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

import Database from 'better-sqlite3-multiple-ciphers'

import { migrations } from '../database/migrations'

// The only place that knows the SQLite driver; use this type elsewhere
export type Db = Database.Database

let db: Db | undefined

// Default location follows the XDG spec: ~/.local/share/santa/santa.db
export function defaultDbPath() {
  const dataHome = process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share')
  return join(dataHome, 'santa', 'santa.db')
}

// The key of a database file: 32 random bytes as 64 hex digits
export function isDbKey(value: string | undefined): value is string {
  return !!value && /^[0-9a-f]{64}$/i.test(value)
}

// Opens a database with the app's settings, without migrating it. A file is encrypted with
// `key`, which the driver is given as raw bytes (the hex digits after "x'"), so no key
// derivation is involved. An in-memory database, as in tests, can't be encrypted and takes no key.
export function openDb(path: string, key?: string): Db {
  if (path !== ':memory:' && !isDbKey(key)) {
    throw new Error('Opening a database file needs a key: 32 bytes as 64 hex digits')
  }
  const db = new Database(path)
  if (path !== ':memory:') db.pragma(`key = "x'${key}'"`)
  // A wrong key shows itself on the first read, not when the key is set
  db.prepare('SELECT count(*) FROM sqlite_schema').get()
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
  `)
  return db
}

// Applies pending migrations, up to `target` (for tests). Foreign keys are off meanwhile, as
// SQLite requires for rebuilding a table: otherwise dropping the old table would cascade
// to the rows that reference it. Each migration is checked for broken references before commit.
export function migrate(db: Db, target = migrations.length) {
  const { user_version: version } = db.prepare('PRAGMA user_version').get() as {
    user_version: number
  }
  if (version > migrations.length) {
    throw new Error(
      `Database schema version ${version} is newer than this release supports (${migrations.length})`
    )
  }
  if (version >= target) return
  db.exec('PRAGMA foreign_keys = OFF')
  try {
    for (let next = version + 1; next <= target; next++) {
      transaction(db, () => {
        db.exec(migrations[next - 1]!)
        if (db.prepare('PRAGMA foreign_key_check').all().length) {
          throw new Error(`Migration ${next} broke foreign keys`)
        }
        db.exec(`PRAGMA user_version = ${next}`)
      })
      console.info(`Database migrated to version ${next}`)
    }
  } finally {
    db.exec('PRAGMA foreign_keys = ON')
  }
}

// Opens the database at startup and applies the pending migrations. Getting the key may be
// asynchronous (Yandex Lockbox), so this is the only way a connection appears: `useDb()` never
// opens one itself.
export function openDatabase(path: string, key?: string) {
  if (db) throw new Error('The database is already open')
  if (path !== ':memory:') {
    // The database holds personal data: only the app's user may access its directory.
    // chmod also fixes a directory created earlier with looser permissions.
    const dir = dirname(path)
    mkdirSync(dir, { recursive: true, mode: 0o700 })
    chmodSync(dir, 0o700)
  }
  db = openDb(path, key)
  migrate(db)
}

// The shared connection; throws when there is none, as server code runs after startup
export function useDb(): Db {
  if (!db) throw new Error('The database is not open: server/plugins/db.ts opens it at startup')
  return db
}

export function closeDb() {
  db?.close()
  db = undefined
}

// Runs `fn` inside a transaction: commits if it returns, rolls back if it throws
export function transaction<T>(db: Db, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}
