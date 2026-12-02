<template>
  <NuxtLink
    :to="`/games/${game.id}`"
    class="block rounded-lg bg-elevated p-4 transition-colors hover:bg-accented"
  >
    <div class="flex items-start justify-between gap-3">
      <span class="min-w-0 truncate text-lg font-medium text-highlighted">{{ game.title }}</span>
      <PhaseBadge :phase="game.phase" />
    </div>

    <dl class="mt-3 space-y-1 text-sm text-muted">
      <div class="flex gap-3">
        <dt class="w-28 shrink-0">{{ t('games.draw') }}</dt>
        <dd class="text-default"><DateTime :iso="game.drawAt" /></dd>
      </div>
      <div class="flex gap-3">
        <dt class="w-28 shrink-0">{{ t('games.gift') }}</dt>
        <dd class="text-default"><DateTime :iso="game.giftAt" /></dd>
      </div>
      <div class="flex gap-3">
        <dt class="w-28 shrink-0">{{ t('games.participants') }}</dt>
        <dd class="text-default">{{ t('games.participantsCount', game.participantCount) }}</dd>
      </div>
    </dl>

    <p v-if="game.recipient" class="mt-3 text-sm text-default">
      {{ t('games.youGiveTo', { name: personName(game.recipient) }) }}
      <UBadge v-if="game.recipientChanged" color="warning" variant="subtle" class="ml-2">
        {{ t('games.recipientChangedBadge') }}
      </UBadge>
    </p>
    <p v-else-if="game.isOrganizer" class="mt-3 text-sm text-dimmed">
      {{ t('games.youAreOrganizer') }}
    </p>
  </NuxtLink>
</template>

<script setup lang="ts">
import type { GameSummary } from '#shared/types/game'

// A game in the list: what happens when, and who the user gives to
defineProps<{ game: GameSummary }>()

const { t } = useI18n()
</script>
