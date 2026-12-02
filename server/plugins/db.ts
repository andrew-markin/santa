// Gets the database key, opens the database and applies the pending migrations at startup, so
// a missing key, a wrong key or a failing migration stops the server right away instead of
// surprising a handler. Removes expired sessions and closes the database on shutdown.
export default defineNitroPlugin(async (nitroApp) => {
  // Fails right away when a setting is missing
  const config = serverConfig()

  const key =
    config.dbKeySource === 'lockbox'
      ? await fetchDatabaseKeyWithRetry(
          config.lockbox,
          readServiceAccountKey(config.lockbox.keyFile)
        )
      : config.dbKey

  openDatabase(config.dbPath, key)
  deleteExpiredSessions()
  nitroApp.hooks.hook('close', closeDb)
})

// Yandex Cloud may be unavailable during a restart, while the server has nothing to serve
// without the key: the attempts go on for about a minute, then the server gives up and PM2
// restarts it. The key is only ever held in memory.
const RETRY_DELAYS_MS = [1_000, 2_000, 4_000, 8_000, 16_000, 30_000]

async function fetchDatabaseKeyWithRetry(
  options: { secretId: string; entryKey: string },
  key: ServiceAccountKey
) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fetchDatabaseKey({ ...options, key })
    } catch (error) {
      if (attempt >= RETRY_DELAYS_MS.length) throw error
      const delay = RETRY_DELAYS_MS[attempt]!
      console.error(
        `Failed to get the database key from Yandex Lockbox (attempt ${attempt + 1}), retrying in ${delay / 1000}s:`,
        error
      )
      await new Promise((resolve) => setTimeout(resolve, delay))
    }
  }
}
