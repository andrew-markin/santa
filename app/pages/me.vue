<template>
  <div>
    <PageTitle :title="t('profile.title')" />
    <template v-if="user">
      <div class="flex items-center gap-4">
        <UAvatar
          :src="user.avatarUrl || undefined"
          :text="personInitial(user)"
          icon="i-lucide-user"
          size="3xl"
        />
        <div class="min-w-0">
          <div class="truncate text-xl font-medium text-highlighted">{{ personName(user) }}</div>
          <div class="text-sm text-muted">{{ t('profile.viaVk') }}</div>
        </div>
      </div>

      <div class="mt-8 flex flex-col gap-2">
        <UButton
          :label="t('common.logout')"
          icon="i-lucide-log-out"
          color="neutral"
          variant="subtle"
          @click="logout()"
        />
        <ConfirmButton
          :label="t('profile.delete')"
          :confirm-label="t('profile.deleteConfirm')"
          icon="i-lucide-trash-2"
          color="neutral"
          variant="soft"
          block
          :loading="deleting"
          @confirm="remove"
        />
        <p class="text-sm text-muted">{{ t('profile.deleteWarning') }}</p>
      </div>

      <p class="mt-10 text-sm text-dimmed">
        <NuxtLink to="/privacy" class="underline">{{ t('policy.title') }}</NuxtLink>
      </p>
    </template>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ access: 'user' })

const { t } = useI18n()
useHead({ title: () => t('profile.title') })

const { user, logout } = useAuth()
const showError = useErrorToast()
const deleting = ref(false)

// The button asks for a second press before it gets here (ConfirmButton)
async function remove() {
  deleting.value = true
  try {
    await $fetch('/api/auth/me', { method: 'DELETE' })
    user.value = null
    await navigateTo('/', { replace: true })
  } catch {
    showError(t('profile.deleteFailed'))
  } finally {
    deleting.value = false
  }
}
</script>
