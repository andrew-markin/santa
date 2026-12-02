<template>
  <div v-if="game">
    <PageTitle :title="t('games.invite.title')" />

    <div class="rounded-lg bg-elevated p-6 text-center">
      <UIcon name="i-lucide-gift" class="mx-auto mb-4 size-14 text-primary" />
      <h2 class="text-xl font-medium text-highlighted">{{ game.title }}</h2>
      <p class="mt-2 text-sm text-muted">
        {{
          t('games.invite.participants', {
            name: personName(game.organizer),
            count: game.participantCount
          })
        }}
      </p>

      <dl class="mt-5 space-y-2 text-sm">
        <div class="flex justify-center gap-3">
          <dt class="text-muted">{{ t('games.draw') }}</dt>
          <dd class="text-default"><DateTime :iso="game.drawAt" /></dd>
        </div>
        <div class="flex justify-center gap-3">
          <dt class="text-muted">{{ t('games.gift') }}</dt>
          <dd class="text-default"><DateTime :iso="game.giftAt" /></dd>
        </div>
      </dl>

      <div class="mt-6">
        <UButton
          v-if="game.phase === 'gathering'"
          :label="t('games.invite.join')"
          icon="i-lucide-user-plus"
          size="xl"
          block
          :loading="joining"
          @click="join"
        />
        <p v-else class="text-default">
          {{ game.phase === 'finished' ? t('games.invite.finished') : t('games.invite.closed') }}
        </p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { GameView } from '#shared/types/game'

definePageMeta({ access: 'user' })

const { t } = useI18n()
const route = useRoute()
const token = String(route.params.token)
const { data: game, error } = await useFetch<GameView>(() => `/api/games/token/${token}`)

if (error.value || !game.value) {
  throw createError({ statusCode: 404, statusMessage: 'Game not found', fatal: true })
}

// A participant opening the link once more goes straight to the game
if (game.value.isParticipant) {
  await navigateTo(`/games/${game.value.id}`, { replace: true })
}

useHead({ title: () => t('games.invite.title') })

const showError = useErrorToast()
const errorMessage = useApiError()
const joining = ref(false)
async function join() {
  joining.value = true
  try {
    await $fetch(`/api/games/${game.value!.id}/join`, { method: 'POST' })
    await navigateTo(`/games/${game.value!.id}`, { replace: true })
  } catch (error) {
    showError(errorMessage(error, 'games.failed.join'))
  } finally {
    joining.value = false
  }
}
</script>
