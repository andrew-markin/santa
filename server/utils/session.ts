import { createHash, randomBytes } from 'node:crypto'

import type { H3Event } from 'h3'

// Sign-in sessions are stored in the `auth_sessions` table; the browser keeps only a random
// token in an httpOnly cookie, the database only its SHA-256. Expiration is sliding: a session
// in use is extended, one unused for SESSION_TTL expires.
const COOKIE_NAME = 'santa_session'
const DAY = 24 * 60 * 60 * 1000
const SESSION_TTL = 30 * DAY
// Extend at most once in this interval, so most requests don't write to the database
const RENEW_INTERVAL = DAY

interface SessionRow {
  id: string
  user_id: number
  expires_at: string
}

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

function setSessionCookie(event: H3Event, token: string, expiresAt: Date) {
  setCookie(event, COOKIE_NAME, token, {
    httpOnly: true,
    secure: !import.meta.dev,
    sameSite: 'lax',
    path: '/',
    expires: expiresAt
  })
}

// Starts a session for the user and sets its cookie
export function createSession(event: H3Event, userId: number) {
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + SESSION_TTL)
  useDb()
    .prepare('INSERT INTO auth_sessions (id, user_id, expires_at) VALUES (?, ?, ?)')
    .run(hashToken(token), userId, expiresAt.toISOString())
  setSessionCookie(event, token, expiresAt)
}

// Returns the session from the request cookie, extending it if it's due; null if there is
// no valid session (an invalid cookie is removed)
export function resolveSession(event: H3Event) {
  const token = getCookie(event, COOKIE_NAME)
  if (!token) return null

  const db = useDb()
  const now = Date.now()
  const session = db
    .prepare('SELECT id, user_id, expires_at FROM auth_sessions WHERE id = ? AND expires_at > ?')
    .get(hashToken(token), new Date(now).toISOString()) as SessionRow | undefined
  if (!session) {
    deleteCookie(event, COOKIE_NAME, { path: '/' })
    return null
  }

  if (Date.parse(session.expires_at) - now < SESSION_TTL - RENEW_INTERVAL) {
    const expiresAt = new Date(now + SESSION_TTL)
    db.prepare('UPDATE auth_sessions SET expires_at = ? WHERE id = ?').run(
      expiresAt.toISOString(),
      session.id
    )
    setSessionCookie(event, token, expiresAt)
  }
  return { id: session.id, userId: session.user_id }
}

// Ends the session from the request cookie, if any, and removes the cookie
export function deleteSession(event: H3Event) {
  const token = getCookie(event, COOKIE_NAME)
  if (!token) return
  useDb().prepare('DELETE FROM auth_sessions WHERE id = ?').run(hashToken(token))
  deleteCookie(event, COOKIE_NAME, { path: '/' })
}

// Ends all sessions of the user: when they delete their account, their data must stop being
// served from any device
export function deleteUserSessions(userId: number) {
  useDb().prepare('DELETE FROM auth_sessions WHERE user_id = ?').run(userId)
}

export function deleteExpiredSessions() {
  useDb().prepare('DELETE FROM auth_sessions WHERE expires_at <= ?').run(new Date().toISOString())
}
