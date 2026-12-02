import { constants, createVerify, generateKeyPairSync } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  fetchDatabaseKey,
  readServiceAccountKey,
  serviceAccountJwt,
  type ServiceAccountKey
} from '../../server/utils/lockbox'

// A key like the one downloaded from Yandex Cloud: RSA 2048, PEM
const pair = generateKeyPairSync('rsa', { modulusLength: 2048 })
const key: ServiceAccountKey = {
  id: 'key-id',
  serviceAccountId: 'aje-123',
  privateKey: pair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
}
const KEY_HEX = 'cd'.repeat(32)

const decode = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'))

describe('serviceAccountJwt', () => {
  const now = Date.parse('2026-12-02T10:00:00.000Z')
  const jwt = serviceAccountJwt(key, now)

  it('is signed with PS256 and names the key', () => {
    const [header, payload, signature] = jwt.split('.')
    expect(decode(header)).toEqual({ typ: 'JWT', alg: 'PS256', kid: 'key-id' })
    const verifier = createVerify('RSA-SHA256').update(`${header}.${payload}`)
    expect(
      verifier.verify(
        {
          key: pair.publicKey,
          padding: constants.RSA_PKCS1_PSS_PADDING,
          saltLength: 32
        },
        Buffer.from(signature!, 'base64url')
      )
    ).toBe(true)
  })

  it('is issued by the service account for the IAM service, valid for ten minutes', () => {
    expect(decode(jwt.split('.')[1])).toEqual({
      iss: 'aje-123',
      aud: 'https://iam.api.cloud.yandex.net/iam/v1/tokens',
      iat: Math.floor(now / 1000),
      exp: Math.floor(now / 1000) + 600
    })
  })
})

describe('readServiceAccountKey', () => {
  let dir: string
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'santa-lockbox-'))
  })
  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  it('reads the authorized key file', () => {
    const path = join(dir, 'key.json')
    writeFileSync(
      path,
      JSON.stringify({
        id: 'k',
        service_account_id: 's',
        private_key: '-----BEGIN PRIVATE KEY-----'
      })
    )
    expect(readServiceAccountKey(path)).toEqual({
      id: 'k',
      serviceAccountId: 's',
      privateKey: '-----BEGIN PRIVATE KEY-----'
    })
  })

  it("refuses a file that isn't one", () => {
    const path = join(dir, 'other.json')
    writeFileSync(path, JSON.stringify({ id: 'k' }))
    expect(() => readServiceAccountKey(path)).toThrow(/not a service account authorized key/)
    expect(() => readServiceAccountKey(join(dir, 'missing.json'))).toThrow(/Can't read/)
  })
})

// Records the requests and answers them from a list, in order
function fakeFetch(responses: { status?: number; body: unknown }[]) {
  const requests: { url: string; init: RequestInit }[] = []
  const fetchImpl = (async (url: string | URL, init: RequestInit) => {
    requests.push({ url: String(url), init })
    const next = responses.shift()
    return new Response(JSON.stringify(next?.body ?? {}), { status: next?.status ?? 200 })
  }) as typeof fetch
  return { requests, fetchImpl }
}

describe('fetchDatabaseKey', () => {
  const options = { secretId: 'e6q...', entryKey: 'db_key', key }

  it('exchanges a JWT for an IAM token, then reads the entry', async () => {
    const { requests, fetchImpl } = fakeFetch([
      { body: { iamToken: 't1', expiresAt: 1 } },
      {
        body: {
          entries: [
            { key: 'other', textValue: 'x' },
            { key: 'db_key', textValue: KEY_HEX }
          ]
        }
      }
    ])
    expect(await fetchDatabaseKey(options, fetchImpl)).toBe(KEY_HEX)

    const [iam, payload] = requests
    expect(iam.url).toBe('https://iam.api.cloud.yandex.net/iam/v1/tokens')
    expect(JSON.parse(iam.init.body as string).jwt.split('.')).toHaveLength(3)
    expect(payload.url).toBe(
      `https://payload.lockbox.api.cloud.yandex.net/lockbox/v1/secrets/${options.secretId}/payload`
    )
    expect((payload.init.headers as Record<string, string>).Authorization).toBe('Bearer t1')
  })

  it('fails when the secret has no such entry with a key', async () => {
    const { fetchImpl } = fakeFetch([
      { body: { iamToken: 't1' } },
      { body: { entries: [{ key: 'db_key', textValue: 'too short' }] } }
    ])
    await expect(fetchDatabaseKey(options, fetchImpl)).rejects.toThrow(/has no entry "db_key"/)
  })

  it('fails when IAM rejects the JWT', async () => {
    const { requests, fetchImpl } = fakeFetch([{ status: 401, body: { code: 16, message: 'bad' } }])
    await expect(fetchDatabaseKey(options, fetchImpl)).rejects.toThrow(/IAM responded with 401/)
    expect(requests).toHaveLength(1)
  })
})
