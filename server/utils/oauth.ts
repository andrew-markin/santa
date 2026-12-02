import { createHash, randomBytes } from 'node:crypto'

import type { H3Event } from 'h3'

import { serverConfig } from './config'
import { vkAuthorizeUrl } from './vk'

// Sign-in over VK ID in three steps, see server/routes/auth/vk*.ts:
// 1. the browser goes to VK ID with our state and a PKCE challenge;
// 2. it comes back with a code, and we check the state against what we stored in a cookie;
// 3. the server exchanges the code for a token, with the PKCE verifier, and asks VK for the
//    user's name and photo.
// The attempt (the verifier and the place to return to) lives in a short-lived httpOnly cookie.
// On a phone, VK ID offers to continue in the VK app, and the browser may then come back
// without our cookie, in another browser. The place to return to is also carried by the state,
// which VK returns untouched, so the callback can start a new attempt for it.

const OAUTH_COOKIE = 'santa_oauth'
// VK lets a person take their time on its screen, but not forever
const ATTEMPT_TTL_MS = 10 * 60 * 1000

export interface OAuthAttempt {
  state: string
  codeVerifier: string
  // Where to return after signing in
  redirect: string
}

export const randomToken = (bytes: number) => randomBytes(bytes).toString('base64url')

// The PKCE challenge for a verifier: SHA-256, base64url without padding (method "S256")
export function pkceChallenge(verifier: string) {
  return createHash('sha256').update(verifier).digest('base64url')
}

// A place in the app to return to: a path starting with "/" but not "//", so it can't send
// the browser to another site. Anything else means the main page.
export function safeRedirect(value: unknown): string {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : '/'
}

// The state has two parts: a random one, which makes every attempt unique, and the place to
// return to with a `retry` mark. A retried attempt is one started by the callback for a
// browser that had lost its cookie: if this one is lost too, cookies are off, and the
// callback stops trying.
export function createState(redirect: string, retry = false) {
  const data = Buffer.from(JSON.stringify({ redirect, retry })).toString('base64url')
  return `${randomToken(16)}.${data}`
}

export function describeState(state: string): { redirect: string; retry: boolean } | null {
  const dot = state.indexOf('.')
  if (dot === -1) return null
  try {
    const data = JSON.parse(Buffer.from(state.slice(dot + 1), 'base64url').toString('utf8'))
    return {
      redirect: safeRedirect(data.redirect),
      retry: data.retry === true
    }
  } catch {
    return null
  }
}

// The address VK ID returns the browser to: one of the app's trusted redirect URLs
export function vkRedirectUri() {
  return `${useRuntimeConfig().public.baseUrl}/auth/vk/callback`
}

// Remembers a new attempt in the cookie and sends the browser to VK ID
export function startLogin(event: H3Event, redirect: string, retry = false) {
  const attempt: OAuthAttempt = {
    state: createState(redirect, retry),
    codeVerifier: randomToken(32),
    redirect
  }
  setCookie(event, OAUTH_COOKIE, Buffer.from(JSON.stringify(attempt)).toString('base64url'), {
    httpOnly: true,
    secure: !import.meta.dev,
    sameSite: 'lax',
    // Sent to the sign-in routes only
    path: '/auth',
    maxAge: ATTEMPT_TTL_MS / 1000
  })
  const config = serverConfig()
  return sendRedirect(
    event,
    vkAuthorizeUrl({
      appId: config.vkAppId,
      redirectUri: vkRedirectUri(),
      state: attempt.state,
      codeChallenge: pkceChallenge(attempt.codeVerifier)
    })
  )
}

// The stored attempt, provided its state is the one VK returned; null if there is none.
// The cookie is removed either way: an attempt is used once.
export function takeOAuthAttempt(event: H3Event, state: string): OAuthAttempt | null {
  const cookie = getCookie(event, OAUTH_COOKIE)
  deleteCookie(event, OAUTH_COOKIE, { path: '/auth' })
  if (!cookie) return null
  try {
    const attempt = JSON.parse(Buffer.from(cookie, 'base64url').toString('utf8')) as OAuthAttempt
    if (
      typeof attempt.state === 'string' &&
      attempt.state === state &&
      typeof attempt.codeVerifier === 'string' &&
      typeof attempt.redirect === 'string'
    ) {
      return attempt
    }
  } catch {
    // A malformed cookie is no attempt
  }
  return null
}
