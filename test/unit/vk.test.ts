import { describe, expect, it } from 'vitest'

import { createState, describeState, pkceChallenge, safeRedirect } from '../../server/utils/oauth'
import { fetchVkUser, vkAuthorizeUrl } from '../../server/utils/vk'

describe('pkceChallenge', () => {
  it('matches the example of RFC 7636', () => {
    expect(pkceChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM'
    )
  })
})

describe('safeRedirect', () => {
  it('accepts paths of this site only', () => {
    expect(safeRedirect('/join/abc?x=1')).toBe('/join/abc?x=1')
    for (const bad of ['https://evil.example', '//evil.example', 'evil', '', undefined, null, 42]) {
      expect(safeRedirect(bad)).toBe('/')
    }
  })
})

describe('state', () => {
  it('carries the place to return to, which VK returns untouched', () => {
    const state = createState('/join/abc')
    expect(describeState(state)).toEqual({ redirect: '/join/abc', retry: false })
    expect(describeState(createState('/me', true))).toEqual({ redirect: '/me', retry: true })
  })

  it('is different every time', () => {
    expect(createState('/')).not.toBe(createState('/'))
  })

  it("can't be made to leave the site", () => {
    const forged = `x.${Buffer.from('{"redirect":"https://evil.example","retry":true}').toString('base64url')}`
    expect(describeState(forged)).toEqual({ redirect: '/', retry: true })
  })

  it("reads anything that isn't its own JSON as the main page, and junk as no state", () => {
    // A JSON of some other shape: nowhere special to return to, not a retry
    expect(describeState('abc.e30')).toEqual({ redirect: '/', retry: false })
    for (const bad of ['', 'nodots', 'abc.!!!', 'abc.' + 'x'.repeat(10), 'abc.bnVsbA']) {
      expect(describeState(bad)).toBeNull()
    }
  })
})

describe('vkAuthorizeUrl', () => {
  it('asks VK ID for a code with a S256 challenge', () => {
    const url = new URL(
      vkAuthorizeUrl({
        appId: '123',
        redirectUri: 'https://santa.example/auth/vk/callback',
        state: 'st.ate',
        codeChallenge: 'challenge'
      })
    )
    expect(url.origin + url.pathname).toBe('https://id.vk.ru/authorize')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: '123',
      redirect_uri: 'https://santa.example/auth/vk/callback',
      response_type: 'code',
      state: 'st.ate',
      code_challenge: 'challenge',
      code_challenge_method: 'S256'
    })
  })
})

describe('fetchVkUser', () => {
  const options = {
    appId: '123',
    clientSecret: 'secret',
    redirectUri: 'https://santa.example/auth/vk/callback',
    codeVerifier: 'verifier',
    deviceId: 'dev-1'
  }

  // Answers the two requests with the given bodies and records them
  function fakeFetch(token: unknown, users: unknown) {
    const requests: { url: string; init: RequestInit }[] = []
    const fetchImpl = (async (url: string | URL, init: RequestInit) => {
      requests.push({ url: String(url), init })
      return new Response(JSON.stringify(String(url).includes('oauth2') ? token : users))
    }) as typeof fetch
    return { requests, fetchImpl }
  }

  it('exchanges the code with the verifier and takes the name and photo', async () => {
    const { requests, fetchImpl } = fakeFetch(
      { access_token: 'at', user_id: 42, expires_in: 3600 },
      {
        response: [
          { id: 42, first_name: 'Анна', last_name: 'Петрова', photo_200: 'https://vk.ru/a.jpg' }
        ]
      }
    )
    const user = await fetchVkUser('the-code', options, fetchImpl)
    expect(user).toEqual({
      vkId: 42,
      firstName: 'Анна',
      lastName: 'Петрова',
      avatarUrl: 'https://vk.ru/a.jpg'
    })

    const [token, users] = requests
    expect(token.url).toBe('https://id.vk.ru/oauth2/auth')
    expect(Object.fromEntries(new URLSearchParams(token.init.body as string))).toEqual({
      grant_type: 'authorization_code',
      client_id: '123',
      client_secret: 'secret',
      redirect_uri: 'https://santa.example/auth/vk/callback',
      code: 'the-code',
      code_verifier: 'verifier',
      device_id: 'dev-1'
    })
    const query = new URL(users.url).searchParams
    expect(query.get('access_token')).toBe('at')
    expect(query.get('fields')).toBe('first_name,last_name,photo_200')
  })

  it("doesn't trust a profile of someone else", async () => {
    const { fetchImpl } = fakeFetch(
      { access_token: 'at', user_id: 42 },
      { response: [{ id: 43, first_name: 'Другой', last_name: '' }] }
    )
    await expect(fetchVkUser('c', options, fetchImpl)).rejects.toThrow(/didn't return the profile/)
  })

  it("explains VK's refusal", async () => {
    const { fetchImpl } = fakeFetch(
      { error: 'invalid_grant', error_description: 'Code is invalid' },
      {}
    )
    await expect(fetchVkUser('c', options, fetchImpl)).rejects.toThrow(
      /invalid_grant Code is invalid/
    )
  })

  it('goes without a photo and a device id', async () => {
    const { requests, fetchImpl } = fakeFetch(
      { access_token: 'at', user_id: 42 },
      { response: [{ id: 42, first_name: 'Без фото', last_name: '' }] }
    )
    const { deviceId: _deviceId, ...withoutDevice } = options
    expect(await fetchVkUser('c', withoutDevice, fetchImpl)).toMatchObject({ avatarUrl: '' })
    expect(new URLSearchParams(requests[0]!.init.body as string).has('device_id')).toBe(false)
  })
})
