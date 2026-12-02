<template>
  <div class="flex flex-col items-center py-12 text-center">
    <UIcon name="i-lucide-circle-alert" class="mb-6 size-14 text-warning" />
    <h1 class="mb-3 text-2xl font-medium text-highlighted">{{ t('loginFailed.title') }}</h1>
    <p class="mb-8 max-w-sm text-base text-default">{{ text }}</p>
    <UButton
      :label="t('common.retry')"
      icon="i-lucide-refresh-cw"
      size="xl"
      @click="navigateTo(loginUrl(redirect), { external: true })"
    />
  </div>
</template>

<script setup lang="ts">
// Where VK ID sends the browser back when sign-in didn't work out (server/routes/auth/vk/
// callback.get.ts): the reason tells what to say. It may open in a browser that has never
// seen the app, so the page asks for nothing, not even a session.
const route = useRoute()
const { t } = useI18n()

const REASONS = ['cookies', 'vk', 'vkDown']
const reason = computed(() =>
  typeof route.query.reason === 'string' && REASONS.includes(route.query.reason)
    ? route.query.reason
    : 'cookies'
)
const text = computed(() =>
  t(`loginFailed.reasons.${reason.value}`, {
    error: typeof route.query.error === 'string' ? route.query.error.slice(0, 100) : ''
  })
)
const redirect = computed(() =>
  typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/')
    ? route.query.redirect
    : '/'
)

useHead({ title: () => t('loginFailed.title') })
</script>
