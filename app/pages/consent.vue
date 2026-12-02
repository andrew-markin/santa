<template>
  <div>
    <PageTitle :title="t('consent.title')" />
    <div class="space-y-4 text-base text-default">
      <p>{{ t('consent.intro') }}</p>
      <ul class="list-disc space-y-2 pl-5 text-muted">
        <li v-for="point in ['vk', 'storage', 'thirdParties', 'deletion']" :key="point">
          {{ t(`consent.points.${point}`) }}
        </li>
      </ul>
      <p>
        <i18n-t keypath="consent.details" tag="span" scope="global">
          <NuxtLink to="/privacy" class="text-primary underline">{{
            t('consent.policyLink')
          }}</NuxtLink>
        </i18n-t>
      </p>
    </div>
    <div class="mt-8 flex flex-col gap-2">
      <UButton :label="t('consent.accept')" size="xl" :loading="accepting" @click="accept" />
      <UButton :label="t('common.logout')" color="neutral" variant="ghost" @click="logout()" />
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ access: 'user' })

const { t } = useI18n()
useHead({ title: () => t('consent.title') })

const { user, logout } = useAuth()
const route = useRoute()
const showError = useErrorToast()
const accepting = ref(false)

const redirect = computed(() =>
  typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/')
    ? route.query.redirect
    : '/'
)

async function accept() {
  accepting.value = true
  try {
    user.value = await $fetch('/api/auth/consent', { method: 'POST' })
    await navigateTo(redirect.value, { replace: true })
  } catch {
    showError(t('consent.saveFailed'))
  } finally {
    accepting.value = false
  }
}
</script>
