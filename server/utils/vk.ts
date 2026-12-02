// VK ID: the addresses of the service and the two requests the server makes after VK redirects
// back with a code. The flow is OAuth 2.1 (authorization code with PKCE); the parameters are
// those of https://id.vk.ru, as used by other implementations (e.g. the VKID provider for
// Laravel Socialite), since VK's documentation is only rendered by a browser.

const AUTHORIZE_URL = 'https://id.vk.ru/authorize'
const TOKEN_URL = 'https://id.vk.ru/oauth2/auth'
const USERS_GET_URL = 'https://api.vk.com/method/users.get'
const API_VERSION = '5.199'

// What the app keeps from a VK profile: no phone, email or the VK token
export interface VkUser {
  vkId: number
  firstName: string
  lastName: string
  avatarUrl: string // empty when the profile has no photo
}

// Where the browser goes to sign in: VK ID shows its screen, on a phone with a button
// to continue in the VK app
export function vkAuthorizeUrl(params: {
  appId: string
  redirectUri: string
  state: string
  codeChallenge: string
}) {
  const query = new URLSearchParams({
    client_id: params.appId,
    redirect_uri: params.redirectUri,
    response_type: 'code',
    state: params.state,
    code_challenge: params.codeChallenge,
    code_challenge_method: 'S256'
  })
  return `${AUTHORIZE_URL}?${query}`
}

export async function fetchVkUser(
  code: string,
  options: {
    appId: string
    clientSecret: string
    redirectUri: string
    codeVerifier: string
    // Returned by VK with the code
    deviceId?: string
  },
  fetchImpl: typeof fetch = fetch
): Promise<VkUser> {
  const form = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: options.appId,
    client_secret: options.clientSecret,
    redirect_uri: options.redirectUri,
    code,
    code_verifier: options.codeVerifier
  })
  if (options.deviceId) form.set('device_id', options.deviceId)

  const token = await fetchImpl(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: form
  })
  const tokenBody = (await token.json().catch(() => ({}))) as {
    access_token?: string
    user_id?: number
    error?: string
    error_description?: string
  }
  if (!token.ok || !tokenBody.access_token || !tokenBody.user_id) {
    throw new Error(
      `VK ID didn't exchange the code (${token.status}): ${tokenBody.error ?? ''} ${tokenBody.error_description ?? ''}`.trim()
    )
  }

  const query = new URLSearchParams({
    v: API_VERSION,
    access_token: tokenBody.access_token,
    fields: 'first_name,last_name,photo_200',
    lang: 'ru'
  })
  const users = await fetchImpl(`${USERS_GET_URL}?${query}`, {
    headers: { Accept: 'application/json' }
  })
  const usersBody = (await users.json().catch(() => ({}))) as {
    response?: { id: number; first_name: string; last_name: string; photo_200?: string }[]
  }
  const profile = usersBody.response?.[0]
  // The user is whoever the token says: the profile must agree
  if (!users.ok || !profile || profile.id !== tokenBody.user_id) {
    throw new Error(`VK didn't return the profile (${users.status})`)
  }
  return {
    vkId: tokenBody.user_id,
    firstName: profile.first_name,
    lastName: profile.last_name,
    avatarUrl: profile.photo_200 ?? ''
  }
}
