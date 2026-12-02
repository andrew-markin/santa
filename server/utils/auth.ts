import type { H3Event } from 'h3'

import type { CurrentUser } from '#shared/types/auth'

import type { VkUser } from './vk'

declare module 'h3' {
  interface H3EventContext {
    // Set by server/middleware/session.ts when the request has a valid session
    user?: CurrentUser
  }
}

interface UserRow {
  id: number
  first_name: string
  last_name: string
  avatar_url: string
  consent_at: string | null
}

const USER_COLUMNS = 'id, first_name, last_name, avatar_url, consent_at'

export function toCurrentUser(row: UserRow): CurrentUser {
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    avatarUrl: row.avatar_url,
    consentAt: row.consent_at
  }
}

// Loads the user; undefined if there is no such user
export function findCurrentUser(userId: number): CurrentUser | undefined {
  const row = useDb().prepare(`SELECT ${USER_COLUMNS} FROM users WHERE id = ?`).get(userId) as
    UserRow | undefined
  return row ? toCurrentUser(row) : undefined
}

// Returns the signed-in user or responds with 401
export function requireUser(event: H3Event): CurrentUser {
  const user = event.context.user
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Sign-in required' })
  return user
}

// The signed-in user who accepted the privacy policy; before that the app offers nothing.
// Without it, responds with 403 and `data.reason = 'consent'`.
export function requireConsent(event: H3Event): CurrentUser {
  const user = requireUser(event)
  if (!user.consentAt) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Consent required',
      data: { reason: 'consent' }
    })
  }
  return user
}

// Creates the user at the first sign-in; at the next ones refreshes the name and the photo
export function upsertVkUser(vk: VkUser): CurrentUser {
  const db = useDb()
  const existing = db.prepare(`SELECT ${USER_COLUMNS} FROM users WHERE vk_id = ?`).get(vk.vkId) as
    UserRow | undefined
  if (existing) {
    const row = db
      .prepare(
        'UPDATE users SET first_name = ?, last_name = ?, avatar_url = ? WHERE id = ? RETURNING ' +
          USER_COLUMNS
      )
      .get(vk.firstName, vk.lastName, vk.avatarUrl, existing.id) as UserRow
    return toCurrentUser(row)
  }
  const row = db
    .prepare(
      `INSERT INTO users (vk_id, first_name, last_name, avatar_url) VALUES (?, ?, ?, ?)
       RETURNING ${USER_COLUMNS}`
    )
    .get(vk.vkId, vk.firstName, vk.lastName, vk.avatarUrl) as UserRow
  return toCurrentUser(row)
}

// Records that the user accepted the privacy policy of the current version
export function acceptPolicy(userId: number, version: string): CurrentUser {
  const row = useDb()
    .prepare(
      `UPDATE users SET consent_at = ?, consent_version = ? WHERE id = ?
       RETURNING ${USER_COLUMNS}`
    )
    .get(new Date().toISOString(), version, userId) as UserRow
  return toCurrentUser(row)
}
