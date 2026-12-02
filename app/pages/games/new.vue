<template>
  <div>
    <PageTitle :title="t('games.new')" />

    <GameForm @submit="create">
      <template #buttons>
        <div class="flex gap-2">
          <UButton
            type="submit"
            :label="t('games.create')"
            icon="i-lucide-plus"
            class="flex-1"
            :loading="creating"
          />
          <UButton
            :label="t('common.cancel')"
            color="neutral"
            variant="ghost"
            @click="navigateTo('/')"
          />
        </div>
      </template>
    </GameForm>
  </div>
</template>

<script setup lang="ts">
import type { GameView } from '#shared/types/game'
import type { GameSettings } from '#shared/utils/validation'

definePageMeta({ access: 'user' })

const { t } = useI18n()
useHead({ title: () => t('games.new') })

const showError = useErrorToast()
const errorMessage = useApiError()
const creating = ref(false)

async function create(settings: GameSettings) {
  creating.value = true
  try {
    const game = await $fetch<GameView>('/api/games', { method: 'POST', body: settings })
    await navigateTo(`/games/${game.id}`, { replace: true })
  } catch (error) {
    showError(errorMessage(error, 'games.failed.create'))
  } finally {
    creating.value = false
  }
}
</script>
