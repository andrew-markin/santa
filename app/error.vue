<template>
  <UApp :locale="ru" :scroll-body="false">
    <main class="grid min-h-svh place-items-center px-6 py-10">
      <UError
        :error="localized"
        :icon="icon"
        as="div"
        :ui="{ root: 'w-full max-w-xl' }"
        class="text-center"
      >
        <template #links>
          <UButton :label="t('common.backHome')" icon="i-lucide-house" size="lg" @click="back" />
        </template>
      </UError>
    </main>
  </UApp>
</template>

<script setup lang="ts">
import { ru } from '@nuxt/ui/locale'

import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const { t } = useI18n()

// The status code picks a text of the locale file (a title and a message) and an icon
const KEYS: Record<number, [string, string]> = {
  401: ['error.signInRequired', 'i-lucide-lock'],
  403: ['error.forbidden', 'i-lucide-shield-x'],
  404: ['error.notFound', 'i-lucide-gift']
}
const info = computed(
  () => KEYS[props.error.statusCode ?? 0] ?? ['error.generic', 'i-lucide-triangle-alert']
)

const localized = computed(() => ({
  statusCode: props.error.statusCode,
  statusMessage: t(`${info.value[0]}.title`),
  message: t(`${info.value[0]}.message`)
}))
const icon = computed(() => info.value[1])

function back() {
  clearError({ redirect: '/' })
}

useHead({ title: () => localized.value.statusMessage })
</script>
