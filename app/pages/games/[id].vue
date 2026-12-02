<template>
  <div v-if="game">
    <PageTitle :title="game.title">
      <template #actions>
        <PhaseBadge :phase="game.phase" />
      </template>
    </PageTitle>

    <p class="-mt-3 mb-4 text-sm text-muted">
      {{ t('games.organizer', { name: personName(game.organizer) }) }}
    </p>

    <!-- What happens when -->
    <section class="mb-4 rounded-lg bg-elevated p-4">
      <dl class="space-y-2 text-sm">
        <div class="flex gap-3">
          <dt class="w-28 shrink-0 text-muted">{{ t('games.draw') }}</dt>
          <dd class="text-default"><DateTime :iso="game.drawAt" /></dd>
        </div>
        <div class="flex gap-3">
          <dt class="w-28 shrink-0 text-muted">{{ t('games.gift') }}</dt>
          <dd class="text-default"><DateTime :iso="game.giftAt" /></dd>
        </div>
        <div class="flex gap-3">
          <dt class="w-28 shrink-0 text-muted">{{ t('games.budget') }}</dt>
          <dd class="text-default">{{ game.budget || t('games.budgetUndefined') }}</dd>
        </div>
      </dl>
      <p v-if="game.notes" class="mt-3 text-sm whitespace-pre-line text-default">
        {{ game.notes }}
      </p>
    </section>

    <UAlert
      v-if="game.phase === 'short'"
      color="warning"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      :title="t('games.shortTitle')"
      :description="t('games.shortText')"
      class="mb-4"
    />

    <!-- Who the user gives to, once anyone knows -->
    <section
      v-if="game.recipient"
      class="mb-4 rounded-lg bg-primary/10 p-4"
      :class="{ 'ring-2 ring-warning': game.recipientChanged }"
    >
      <div class="text-sm text-muted">{{ t('games.youGiveToLabel') }}</div>
      <NuxtLink :to="`/wishlist/${game.recipient.id}`" class="mt-2 block">
        <PersonName :person="game.recipient" size="xl" />
      </NuxtLink>
      <UButton
        :to="`/wishlist/${game.recipient.id}`"
        :label="t('games.wishlist')"
        icon="i-lucide-list"
        block
        class="mt-3"
      />
      <UAlert
        v-if="game.recipientChanged"
        color="warning"
        variant="subtle"
        icon="i-lucide-refresh-cw"
        :title="t('games.recipientChangedTitle')"
        :description="t('games.recipientChangedText')"
        class="mt-3"
      >
        <template #actions>
          <UButton color="neutral" :label="t('common.gotIt')" size="sm" @click="dismissNotice" />
        </template>
      </UAlert>
    </section>

    <!-- The link to pass around, while joining is open -->
    <section v-if="game.phase === 'gathering' && game.inviteToken" class="mb-6">
      <h2 class="mb-2 text-lg font-medium text-highlighted">{{ t('games.inviteTitle') }}</h2>
      <InviteBox :token="game.inviteToken" />
    </section>

    <section>
      <h2 class="mb-3 text-lg font-medium text-highlighted">
        {{ t('games.participants') }}
        <span class="font-normal text-muted">
          · {{ t('games.participantsCount', game.participants?.length ?? 0) }}
        </span>
      </h2>
      <ul class="divide-y divide-default rounded-lg bg-elevated">
        <li
          v-for="participant in game.participants ?? []"
          :key="participant.id"
          class="flex items-center justify-between gap-3 px-4 py-3"
        >
          <PersonName :person="participant" />
          <UBadge
            v-if="participant.id === game.organizer.id"
            color="neutral"
            variant="subtle"
            size="lg"
          >
            {{ t('games.organizerBadge') }}
          </UBadge>
          <ConfirmButton
            v-else-if="game.isOrganizer"
            :label="t('games.exclude')"
            :confirm-label="t('games.excludeConfirm')"
            icon="i-lucide-user-x"
            color="neutral"
            variant="ghost"
            size="sm"
            @confirm="exclude(participant.id)"
          />
        </li>
      </ul>
    </section>

    <section class="mt-8 flex flex-col gap-2">
      <template v-if="game.isOrganizer">
        <UButton
          v-if="!game.recipient && game.phase !== 'finished'"
          :label="t('games.edit')"
          icon="i-lucide-pencil"
          color="neutral"
          variant="subtle"
          block
          @click="editing = true"
        />
        <UButton
          v-if="game.phase === 'gathering' && game.participantCount >= 3"
          :label="t('games.drawNow')"
          icon="i-lucide-shuffle"
          color="neutral"
          variant="subtle"
          block
          :loading="drawing"
          @click="drawNow"
        />
        <ConfirmButton
          v-if="game.phase === 'running'"
          :label="t('games.finishNow')"
          :confirm-label="t('games.finishConfirm')"
          icon="i-lucide-flag"
          color="neutral"
          variant="subtle"
          block
          @confirm="finishNow"
        />
        <ConfirmButton
          v-if="game.phase === 'gathering' || game.phase === 'short'"
          :label="t('games.delete')"
          :confirm-label="t('games.deleteConfirm')"
          icon="i-lucide-trash-2"
          color="neutral"
          variant="ghost"
          block
          @confirm="remove"
        />
      </template>
      <ConfirmButton
        v-if="game.phase === 'gathering'"
        :label="t('games.leave')"
        :confirm-label="t('games.leaveConfirm')"
        icon="i-lucide-log-out"
        color="neutral"
        variant="ghost"
        block
        @confirm="leave"
      />
    </section>

    <UModal v-model:open="editing" :title="t('games.settingsTitle')" :ui="{ content: 'max-w-xl' }">
      <template #body>
        <GameForm
          :initial="{
            title: game.title,
            budget: game.budget,
            notes: game.notes,
            drawAt: game.drawAt,
            giftAt: game.giftAt
          }"
          @submit="save"
        >
          <template #buttons>
            <div class="flex gap-2">
              <UButton type="submit" :label="t('common.save')" class="flex-1" :loading="saving" />
              <UButton
                :label="t('common.cancel')"
                color="neutral"
                variant="ghost"
                :disabled="saving"
                @click="editing = false"
              />
            </div>
          </template>
        </GameForm>
      </template>
    </UModal>
  </div>
</template>

<script setup lang="ts">
import type { GameSettings } from '#shared/utils/validation'

definePageMeta({ access: 'user' })

const { t } = useI18n()
const route = useRoute()
const { data: game, error, refresh } = await useGame(() => String(route.params.id))

// Unknown games, and games the user isn't part of, are the same 404
if (error.value) {
  throw createError({ statusCode: 404, statusMessage: 'Game not found', fatal: true })
}

useHead({ title: () => game.value?.title ?? t('games.gameTitle') })

const showError = useErrorToast()
const errorMessage = useApiError()
const editing = ref(false)
const saving = ref(false)
const drawing = ref(false)

// Every action reloads the game: its phase may have changed with it
async function act(request: () => Promise<unknown>, fallback: string, after?: () => unknown) {
  try {
    await request()
    if (after) await after()
    await refresh()
  } catch (error) {
    showError(errorMessage(error, fallback))
  }
}

const save = (settings: GameSettings) =>
  act(
    () => $fetch(`/api/games/${game.value!.id}`, { method: 'PATCH', body: settings }),
    'games.failed.save',
    () => (editing.value = false)
  )

async function drawNow() {
  drawing.value = true
  await act(
    () => $fetch(`/api/games/${game.value!.id}/draw-now`, { method: 'POST' }),
    'games.failed.drawNow'
  )
  drawing.value = false
}

const finishNow = () =>
  act(
    () => $fetch(`/api/games/${game.value!.id}/finish-now`, { method: 'POST' }),
    'games.failed.finishNow'
  )

const remove = () =>
  act(
    () => $fetch(`/api/games/${game.value!.id}`, { method: 'DELETE' }),
    'games.failed.delete',
    () => navigateTo('/', { replace: true })
  )

const leave = () =>
  act(
    () => $fetch(`/api/games/${game.value!.id}/leave`, { method: 'POST' }),
    'games.failed.leave',
    () => navigateTo('/', { replace: true })
  )

const exclude = (userId: number) =>
  act(
    () => $fetch(`/api/games/${game.value!.id}/participants/${userId}`, { method: 'DELETE' }),
    'games.failed.exclude'
  )

const dismissNotice = () =>
  act(
    () => $fetch(`/api/games/${game.value!.id}/dismiss-recipient-change`, { method: 'POST' }),
    'common.failed'
  )
</script>
