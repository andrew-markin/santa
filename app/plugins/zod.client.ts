import { z } from 'zod'

// Validation messages in the user's language. Client-only: z.config() is global, so on the
// server it would be shared by concurrent requests. The server answers a 400 with Zod's own
// English messages; the client validates first and shows its own.
export default defineNuxtPlugin((nuxtApp) => {
  const { t } = nuxtApp.$i18n
  z.config({
    // Zod's own messages for the rules, in the app's language
    ...z.locales.ru(),
    customError: (issue) => {
      // A rule names its message with a key under `validation` in the locale file
      if (issue.code === 'custom' && typeof issue.params?.i18n === 'string') {
        return t(`validation.${issue.params.i18n}`)
      }
      // An empty required field, however it came to be empty
      if (
        (issue.code === 'too_small' && issue.origin === 'string' && issue.minimum === 1) ||
        (issue.code === 'invalid_type' && issue.input === undefined) ||
        (issue.code === 'invalid_value' && (issue.input === '' || issue.input == null))
      ) {
        return t('validation.required')
      }
      return undefined
    }
  })
})
