<template>
  <li class="rounded-lg bg-elevated p-4">
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <div
          class="text-base text-highlighted"
          :class="wish.booking === 'none' ? 'font-medium' : ''"
        >
          {{ wish.title }}
        </div>
        <p v-if="wish.note" class="mt-1 text-sm text-default whitespace-pre-line">
          {{ wish.note }}
        </p>
        <a
          v-if="href"
          :href="href"
          target="_blank"
          rel="noopener"
          class="mt-1 inline-block text-sm text-primary underline break-all"
        >
          {{ wish.link }}
        </a>
      </div>

      <!-- The booking: one press to take a wish, another to give it back -->
      <UButton
        v-if="wish.booking === 'none'"
        :label="t('wishlist.booking.book')"
        icon="i-lucide-bookmark"
        color="neutral"
        variant="outline"
        size="sm"
        class="shrink-0"
        :disabled="busy"
        @click="emit('book', wish.id)"
      />
      <UButton
        v-else-if="wish.booking === 'mine'"
        :label="t('wishlist.booking.unbook')"
        icon="i-lucide-bookmark-check"
        color="primary"
        variant="subtle"
        size="sm"
        class="shrink-0"
        :disabled="busy"
        @click="emit('unbook', wish.id)"
      />
      <UBadge
        v-else
        icon="i-lucide-lock"
        color="neutral"
        variant="subtle"
        size="lg"
        class="shrink-0"
      >
        {{ t('wishlist.booking.other') }}
      </UBadge>
    </div>

    <!-- What the givers wrote about the wish -->
    <ul v-if="wish.notes.length" class="mt-3 space-y-1 border-t border-default pt-3">
      <li
        v-for="note in wish.notes"
        :key="note.id"
        class="flex items-start justify-between gap-2 text-sm"
      >
        <span class="min-w-0 text-default">
          <span class="text-dimmed"
            >{{ note.mine ? t('wishlist.notes.mine') : t('wishlist.notes.other') }}:</span
          >
          {{ note.title }}
        </span>
        <UButton
          v-if="note.mine"
          icon="i-lucide-x"
          color="neutral"
          variant="ghost"
          size="xs"
          :aria-label="t('wishlist.notes.remove')"
          @click="emit('removeNote', note.id)"
        />
      </li>
    </ul>

    <UButton
      :label="t('wishlist.notes.add')"
      icon="i-lucide-message-square-plus"
      color="neutral"
      variant="link"
      size="sm"
      class="mt-1 px-0"
      @click="emit('note', wish.id)"
    />
  </li>
</template>

<script setup lang="ts">
import type { GiverWishView } from '#shared/types/wishlist'

// A wish of the recipient as the giver sees it: with its booking and the givers' notes.
const props = defineProps<{ wish: GiverWishView; busy?: boolean }>()
const emit = defineEmits<{
  book: [id: number]
  unbook: [id: number]
  note: [wishId: number]
  removeNote: [id: number]
}>()

const { t } = useI18n()

// Only a web address becomes a link, whatever is stored
const href = computed(() => wishLink(props.wish.link))
</script>
