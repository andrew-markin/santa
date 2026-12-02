// The plural form of a Russian word for a number, for vue-i18n messages with three forms:
// "{n} год | {n} года | {n} лет" → 0 for 1, 21, 101…; 1 for 2–4, 22–24…; 2 for 0, 5–20, 25…
export function russianPluralIndex(n: number) {
  const abs = Math.abs(n)
  const lastTwo = abs % 100
  const last = abs % 10
  if (lastTwo >= 11 && lastTwo <= 14) return 2
  if (last === 1) return 0
  if (last >= 2 && last <= 4) return 1
  return 2
}
