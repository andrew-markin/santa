import { defaultDbPath } from './db'

// Server settings from environment variables. They are read as is rather than through Nuxt's
// runtime config, which parses NUXT_* values ("1e5" would come out a number, "null" as null):
// no way to treat secrets. In development they come from .env, in production from the `env`
// of the PM2 config (see INSTALL.md).
//
//   VK_APP_ID, VK_CLIENT_SECRET   the VK ID app, see server/utils/vk.ts
//   DB_PATH                       the SQLite file; default ~/.local/share/santa/santa.db
//   DB_KEY_SOURCE                 'env' (default): the key is in DB_KEY, as locally;
//                                 'lockbox': it is fetched from Yandex Lockbox at startup
//   DB_KEY                        32 bytes as 64 hex digits
//   LOCKBOX_SECRET_ID             the Lockbox secret; for 'lockbox'
//   LOCKBOX_KEY_FILE              the service account authorized key (JSON); for 'lockbox'
//   LOCKBOX_ENTRY_KEY             the secret's entry holding the key, 'db_key' by default

export interface ServerConfig {
  vkAppId: string
  vkClientSecret: string
  dbPath: string
  dbKeySource: 'env' | 'lockbox'
  dbKey: string
  lockbox: { secretId: string; keyFile: string; entryKey: string }
}

let cached: ServerConfig | undefined

function required(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set`)
  return value
}

export function serverConfig(): ServerConfig {
  if (cached) return cached

  const source = process.env.DB_KEY_SOURCE || 'env'
  if (source !== 'env' && source !== 'lockbox') {
    throw new Error(`DB_KEY_SOURCE must be 'env' or 'lockbox', not '${source}'`)
  }
  cached = {
    vkAppId: required('VK_APP_ID'),
    vkClientSecret: required('VK_CLIENT_SECRET'),
    dbPath: process.env.DB_PATH || defaultDbPath(),
    dbKeySource: source,
    // Checked by openDb(); with Lockbox the key is fetched at startup instead
    dbKey: source === 'env' ? required('DB_KEY') : '',
    lockbox: {
      secretId: source === 'lockbox' ? required('LOCKBOX_SECRET_ID') : '',
      keyFile: source === 'lockbox' ? required('LOCKBOX_KEY_FILE') : '',
      entryKey: process.env.LOCKBOX_ENTRY_KEY || 'db_key'
    }
  }
  return cached
}

// For tests
export function resetServerConfig() {
  cached = undefined
}
