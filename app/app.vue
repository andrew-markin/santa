<template>
  <UApp :locale="uiLocale">
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>

<script setup lang="ts">
import { ru } from '@nuxt/ui/locale'

// The strings Nuxt UI has of its own ("Close", "No results") speak the app's language too.
// A new language adds itself here along with its file in i18n/locales.
const uiLocales = { ru }

const { t, locale } = useI18n()
const language = computed(() => locale.value as keyof typeof uiLocales)

// The language of the document for browsers and search engines
useHead(useLocaleHead({ dir: true, lang: true }))

useHead({
  title: t('app.name'),
  meta: [{ name: 'apple-mobile-web-app-title', content: t('app.shortName') }],
  // The manifest names the app on the phone's home screen in its language; the files are in
  // public/manifest, one per language, with Russian for anyone else
  link: [
    {
      rel: 'manifest',
      href: `/manifest/${language.value in uiLocales ? language.value : 'ru'}.webmanifest`
    }
  ]
})

const uiLocale = computed(() => uiLocales[language.value] ?? ru)
</script>
