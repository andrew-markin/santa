// The browser's time is where dates are shown and entered: the organizer picks the moment in
// their own time, everyone sees it in theirs. As the server renders in another zone, the
// formatted text is only produced on the client (see app/components/DateTime.vue).

const pad = (n: number) => String(n).padStart(2, '0')

// "2026-12-15T12:00" for <input type="datetime-local">, in the browser's time
export function toDateTimeInput(iso: string): string {
  const date = new Date(iso)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

// The ISO 8601 UTC string behind a value of <input type="datetime-local">; null when the
// field is empty or incomplete
export function fromDateTimeInput(value: string): string | null {
  if (!value) return null
  const time = Date.parse(value)
  return Number.isNaN(time) ? null : new Date(time).toISOString()
}

// "15 дек. 2026 г., 12:00" in the browser's time, in the app's language
export function formatDateTime(iso: string, locale = 'ru'): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(iso)
  )
}
