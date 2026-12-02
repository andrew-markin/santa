import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { russianPluralIndex } from '../../shared/utils/plural'

const locale: unknown = JSON.parse(readFileSync(resolve('i18n/locales/ru.json'), 'utf8'))

function* sources(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) yield* sources(path)
    else if (/\.(vue|ts)$/.test(name)) yield readFileSync(path, 'utf8')
  }
}

function at(key: string): unknown {
  let node: unknown = locale
  for (const part of key.split('.')) {
    if (node === null || typeof node !== 'object' || !(part in (node as object))) return undefined
    node = (node as Record<string, unknown>)[part]
  }
  return node
}

// The text of a key: only a string counts, a group of keys doesn't
const has = (key: string) => typeof at(key) === 'string'

// A key the code names may lead to a text or to a group whose texts are built by the code
const exists = (key: string) => at(key) !== undefined

const GROUPS = 'app|nav|common|error|validation|consent|profile|loginFailed|offline|games|policy'

describe('russianPluralIndex', () => {
  it('picks one of three forms: 1/21/101, 2–4/22–24, the rest', () => {
    for (const [n, index] of [
      [1, 0],
      [21, 0],
      [101, 0],
      [2, 1],
      [4, 1],
      [22, 1],
      [24, 1],
      [0, 2],
      [5, 2],
      [11, 2],
      [14, 2],
      [20, 2],
      [25, 2],
      [100, 2]
    ] as const) {
      expect(russianPluralIndex(n)).toBe(index)
    }
  })
})

describe('the locale file', () => {
  // Every key the code names literally: t('…'), $t('…') and the fallbacks of useApiError.
  // The dots must follow the whole group name, hence the parentheses around the alternatives.
  const literalKeys = new Set<string>()
  for (const source of sources('app')) {
    for (const match of source.matchAll(
      new RegExp(`['"\`]((?:${GROUPS})(?:\\.[A-Za-z]+)+)['"\`]`, 'g')
    )) {
      literalKeys.add(match[1]!)
    }
  }

  it('has every key the code names', () => {
    expect(literalKeys.size).toBeGreaterThan(50)
    expect([...literalKeys].filter((key) => !exists(key))).toEqual([])
  })

  // Keys the code builds from a value: all the values must have their text
  it('has every key the code builds', () => {
    const dynamic = [
      ...['gathering', 'short', 'running', 'finished'].map((phase) => `games.phase.${phase}`),
      ...['cookies', 'vk', 'vkDown'].map((reason) => `loginFailed.reasons.${reason}`),
      ...['vk', 'storage', 'thirdParties', 'deletion'].map((point) => `consent.points.${point}`),
      ...['notFound', 'generic', 'forbidden', 'signInRequired'].flatMap((name) => [
        `error.${name}.title`,
        `error.${name}.message`
      ])
    ]
    expect(dynamic.filter((key) => !has(key))).toEqual([])
  })

  // vue-i18n reads "@", "|" and braces as syntax: a bare "@" silently breaks the whole locale
  it("has no bare '@' in its messages", () => {
    const messages: string[] = []
    const walk = (node: unknown) =>
      typeof node === 'string'
        ? messages.push(node)
        : node && typeof node === 'object'
          ? Object.values(node).forEach(walk)
          : undefined
    walk(locale)
    expect(messages.filter((message) => /(^|[^{'])@/.test(message))).toEqual([])
  })
})
