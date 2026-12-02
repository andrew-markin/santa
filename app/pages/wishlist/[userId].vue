<template>
  <div v-if="list">
    <PageTitle :title="t('wishlist.of', { name: personName(list.owner) })" />

    <div class="mb-4 flex items-center gap-3 rounded-lg bg-primary/10 p-4">
      <UAvatar
        :src="list.owner.avatarUrl || undefined"
        :text="personInitial(list.owner)"
        icon="i-lucide-user"
        size="lg"
      />
      <div class="min-w-0">
        <div class="truncate text-base font-medium text-highlighted">
          {{ personName(list.owner) }}
        </div>
        <p class="text-sm text-default">{{ t('wishlist.forGiver') }}</p>
      </div>
    </div>

    <section>
      <h2 class="mb-3 text-lg font-medium text-highlighted">{{ t('wishlist.listTitle') }}</h2>
      <ul v-if="list.wishes.length" class="space-y-2">
        <GiverWish
          v-for="wish in list.wishes"
          :key="wish.id"
          :wish="wish"
          :busy="busy !== null"
          @book="book"
          @unbook="unbook"
          @note="startNote"
          @remove-note="(id) => removeNote(id, 'wishlist.failed.delete')"
        />
      </ul>
      <div
        v-else
        class="rounded-lg border border-dashed border-accented p-6 text-center text-muted"
      >
        {{ t('wishlist.emptyForGiver') }}
      </div>
    </section>

    <!-- What the givers came up with beyond the list -->
    <section class="mt-8">
      <div class="mb-2 flex items-center justify-between gap-3">
        <h2 class="text-lg font-medium text-highlighted">{{ t('wishlist.ideas.title') }}</h2>
        <UButton
          icon="i-lucide-plus"
          size="sm"
          color="neutral"
          variant="subtle"
          :label="t('wishlist.ideas.add')"
          @click="prompt = 'idea'"
        />
      </div>
      <p class="mb-3 text-sm text-muted">{{ t('wishlist.ideas.intro') }}</p>
      <ul v-if="list.ideas.length" class="divide-y divide-default rounded-lg bg-elevated">
        <li
          v-for="idea in list.ideas"
          :key="idea.id"
          class="flex items-start justify-between gap-2 px-4 py-3"
        >
          <span class="min-w-0 text-base text-default">
            {{ idea.title }}
            <span class="block text-xs text-dimmed">
              {{ idea.mine ? t('wishlist.ideas.mine') : t('wishlist.ideas.other') }}
            </span>
          </span>
          <UButton
            v-if="idea.mine"
            icon="i-lucide-x"
            color="neutral"
            variant="ghost"
            size="sm"
            :aria-label="t('wishlist.ideas.remove')"
            @click="removeIdea(idea.id)"
          />
        </li>
      </ul>
      <p v-else class="text-sm text-muted">{{ t('wishlist.ideas.empty') }}</p>
    </section>

    <!-- One line at a time: a gift idea, or a note about a wish -->
    <TextPromptModal
      v-model:open="promptOpen"
      :title="prompt === 'note' ? t('wishlist.notes.prompt') : t('wishlist.ideas.add')"
      :label="prompt === 'note' ? t('wishlist.notes.prompt') : t('wishlist.ideas.add')"
      :placeholder="
        prompt === 'note' ? t('wishlist.notes.placeholder') : t('wishlist.ideas.placeholder')
      "
      :submit-label="t('common.save')"
      :saving="saving"
      @submit="submitPrompt"
    />
  </div>
</template>

<script setup lang="ts">
definePageMeta({ access: 'user' })

const { t } = useI18n()
const route = useRoute()
const recipientId = String(route.params.userId)

// The wishlist of a recipient: anyone else's reads as unknown
const { data: list, error, refresh } = await useGiverWishlist(() => recipientId)
if (error.value) {
  throw createError({ statusCode: 404, statusMessage: 'Wishlist not found', fatal: true })
}

useHead({ title: () => t('wishlist.of', { name: personName(list.value!.owner) }) })

const showError = useErrorToast()
const errorMessage = useApiError()

// One request at a time, on the wish it concerns
const busy = ref<number | null>(null)
const saving = ref(false)

// Every change brings back the whole list, as the givers' marks are part of it
async function act(request: () => Promise<unknown>, fallback: string, after?: () => unknown) {
  try {
    await request()
    if (after) await after()
    await refresh()
  } catch (error) {
    showError(errorMessage(error, fallback))
  }
}

// A booking of the wish: the wish's buttons stay off until the response
const onWish = (wishId: number, action: 'book' | 'unbook') => {
  busy.value = wishId
  return act(
    () =>
      $fetch(`/api/users/${recipientId}/wishlist/${action}`, {
        method: 'POST',
        body: { id: wishId }
      }),
    'wishlist.failed.book',
    () => (busy.value = null)
  )
}

const book = (wishId: number) => onWish(wishId, 'book')

const unbook = (wishId: number) => onWish(wishId, 'unbook')

// What the prompt is for: a gift idea, or a note about the wish being noted
const prompt = ref<'idea' | 'note'>('idea')
const promptOpen = ref(false)
const notedWish = ref<number | null>(null)

const startNote = (wishId: number) => {
  notedWish.value = wishId
  prompt.value = 'note'
  promptOpen.value = true
}

async function submitPrompt(text: string) {
  saving.value = true
  try {
    await act(
      () =>
        $fetch(`/api/users/${recipientId}/wishlist/ideas`, {
          method: 'POST',
          body:
            prompt.value === 'note' ? { title: text, parentId: notedWish.value } : { title: text }
        }),
      'wishlist.failed.note',
      () => (promptOpen.value = false)
    )
  } finally {
    saving.value = false
    notedWish.value = null
  }
}

const removeNote = (id: number, fallback: string) =>
  act(
    () => $fetch(`/api/users/${recipientId}/wishlist/ideas/${id}`, { method: 'DELETE' }),
    fallback
  )

const removeIdea = (id: number) => removeNote(id, 'wishlist.failed.delete')
</script>
