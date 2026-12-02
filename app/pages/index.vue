<template>
  <div>
    <template v-if="user">
      <PageTitle :title="t('games.my')">
        <template #actions>
          <UButton to="/games/new" icon="i-lucide-plus">{{ t('games.create') }}</UButton>
        </template>
      </PageTitle>

      <div v-if="active.length" class="space-y-3">
        <GameCard v-for="game in active" :key="game.id" :game="game" />
      </div>
      <div
        v-else
        class="rounded-lg border border-dashed border-accented p-6 text-center text-muted"
      >
        {{ t('games.empty') }}
      </div>

      <template v-if="finished.length">
        <h2 class="mb-3 mt-8 text-lg font-medium text-highlighted">{{ t('games.finished') }}</h2>
        <div class="space-y-3">
          <GameCard v-for="game in finished" :key="game.id" :game="game" />
        </div>
      </template>
    </template>

    <!-- A guest sees what the app is and how to sign in -->
    <div v-else class="flex flex-col items-center py-12 text-center">
      <UIcon name="i-lucide-gift" class="mb-6 size-16 text-primary" />
      <h1 class="mb-3 text-2xl font-medium text-highlighted">{{ t('app.name') }}</h1>
      <p class="mb-8 max-w-sm text-base text-default">{{ t('app.tagline') }}</p>
      <UButton
        :label="t('common.loginWithVk')"
        icon="i-lucide-log-in"
        size="xl"
        @click="navigateTo(loginUrl(), { external: true })"
      />
      <p class="mt-6 text-sm text-dimmed">
        <i18n-t keypath="app.loginNote" tag="span" scope="global">
          <NuxtLink to="/privacy">{{ t('app.policyLink') }}</NuxtLink>
        </i18n-t>
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { GameSummary } from '#shared/types/game'

const { t } = useI18n()
const user = useCurrentUser()

// The guest's page is the app's own: no title of its own in the tab
useHead({ title: () => (user.value ? t('games.my') : t('app.name')) })

// A guest's games aren't asked for at all; signing in comes with a new page load
const { data: games } = await useFetch<GameSummary[]>('/api/games', {
  default: () => [],
  immediate: !!user.value
})

// The games still going come first; the finished ones are history
const active = computed(() => games.value.filter((game) => game.phase !== 'finished'))
const finished = computed(() => games.value.filter((game) => game.phase === 'finished'))
</script>
