<template>
  <UDropdownMenu v-if="user" :items="items" :content="{ align: 'end' }">
    <UButton color="neutral" variant="ghost" :aria-label="personName(user)">
      <template #leading>
        <UAvatar
          :src="user.avatarUrl || undefined"
          :text="personInitial(user)"
          icon="i-lucide-user"
          size="2xs"
        />
      </template>
    </UButton>
  </UDropdownMenu>
  <UButton
    v-else
    :label="t('common.login')"
    icon="i-lucide-log-in"
    color="neutral"
    variant="ghost"
    @click="navigateTo(loginUrl(), { external: true })"
  />
</template>

<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'

const { t } = useI18n()
const { user, logout } = useAuth()

const items = computed<DropdownMenuItem[][]>(() => [
  [{ label: t('nav.profile'), icon: 'i-lucide-circle-user', to: '/me' }],
  [{ label: t('common.logout'), icon: 'i-lucide-log-out', onSelect: () => logout() }]
])
</script>
