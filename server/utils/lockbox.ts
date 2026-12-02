import { constants, createSign } from 'node:crypto'
import { readFileSync } from 'node:fs'

import { isDbKey } from './db'

// The database key is kept in Yandex Lockbox, so it is neither on the server nor in its
// backups, and can be revoked. The server authenticates with a service account authorized key
// (a JSON file with an RSA private key), as described in vetka's docs/database-encryption.md:
// 1. signs a JWT with it and exchanges the JWT for an IAM token;
// 2. requests the secret's payload with that token.
// This is done without the Yandex Cloud SDK.

export interface ServiceAccountKey {
  // The id of the authorized key: it goes into the JWT header as `kid`
  id: string
  serviceAccountId: string
  // PEM, "-----BEGIN PRIVATE KEY-----"
  privateKey: string
}

const IAM_TOKEN_URL = 'https://iam.api.cloud.yandex.net/iam/v1/tokens'
const LOCKBOX_PAYLOAD_URL = 'https://payload.lockbox.api.cloud.yandex.net/lockbox/v1/secrets'
// The IAM token lives at least an hour; the JWT only needs to outlive the exchange
const JWT_LIFETIME_MS = 10 * 60 * 1000

// Reads the authorized key of a service account from the JSON file downloaded from Yandex Cloud
export function readServiceAccountKey(path: string): ServiceAccountKey {
  let parsed: unknown
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    throw new Error(`Can't read the service account key ${path}: ${(error as Error).message}`, {
      cause: error
    })
  }
  const value = parsed as Record<string, unknown> | null
  const { id, service_account_id, private_key } = value ?? {}
  if (
    typeof id !== 'string' ||
    typeof service_account_id !== 'string' ||
    typeof private_key !== 'string'
  ) {
    throw new Error(`${path} is not a service account authorized key`)
  }
  return { id, serviceAccountId: service_account_id, privateKey: private_key }
}

const base64url = (data: string | Buffer) => Buffer.from(data).toString('base64url')

// The JWT the IAM service accepts: PS256 (RSASSA-PSS with SHA-256), issued by the service account
export function serviceAccountJwt(key: ServiceAccountKey, now = Date.now()) {
  const header = base64url(JSON.stringify({ typ: 'JWT', alg: 'PS256', kid: key.id }))
  const payload = base64url(
    JSON.stringify({
      iss: key.serviceAccountId,
      aud: IAM_TOKEN_URL,
      iat: Math.floor(now / 1000),
      exp: Math.floor((now + JWT_LIFETIME_MS) / 1000)
    })
  )
  const signature = createSign('sha256').update(`${header}.${payload}`).sign({
    key: key.privateKey,
    padding: constants.RSA_PKCS1_PSS_PADDING,
    // The salt as long as the digest, as PS256 requires
    saltLength: 32
  })
  return `${header}.${payload}.${base64url(signature)}`
}

export async function fetchDatabaseKey(
  options: { secretId: string; entryKey: string; key: ServiceAccountKey },
  fetchImpl: typeof fetch = fetch
): Promise<string> {
  const { secretId, entryKey, key } = options

  const iam = await fetchImpl(IAM_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jwt: serviceAccountJwt(key) })
  })
  if (!iam.ok) throw new Error(`Yandex IAM responded with ${iam.status}: ${await iam.text()}`)
  const { iamToken } = (await iam.json()) as { iamToken?: string }
  if (!iamToken) throw new Error('Yandex IAM returned no token')

  const payload = await fetchImpl(
    `${LOCKBOX_PAYLOAD_URL}/${encodeURIComponent(secretId)}/payload`,
    { headers: { Authorization: `Bearer ${iamToken}` } }
  )
  if (!payload.ok) {
    throw new Error(`Yandex Lockbox responded with ${payload.status}: ${await payload.text()}`)
  }
  const { entries } = (await payload.json()) as {
    entries?: { key: string; textValue?: string }[]
  }
  const value = entries?.find((entry) => entry.key === entryKey)?.textValue
  if (!isDbKey(value)) {
    throw new Error(`Lockbox secret "${secretId}" has no entry "${entryKey}" with a database key`)
  }
  return value.toLowerCase()
}
