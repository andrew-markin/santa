// `#shared`, not a relative path: the i18n module bundles this file from another directory,
// where `../shared` doesn't resolve in a production build
import { russianPluralIndex } from '#shared/utils/plural'

// vue-i18n's default rule knows only two forms; Russian messages give three (see russianPluralIndex)
export default defineI18nConfig(() => ({
  pluralRules: {
    ru: (choice: number, choicesLength: number) =>
      choicesLength === 3 ? russianPluralIndex(choice) : Math.min(choice, choicesLength - 1)
  }
}))
