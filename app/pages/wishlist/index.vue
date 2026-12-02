<template>
  <div>
    <PageTitle :title="t('wishlist.title')">
      <template #actions>
        <UButton
          icon="i-lucide-plus"
          :label="t('wishlist.add')"
          :disabled="deleting !== null"
          @click="startEditing(null)"
        />
      </template>
    </PageTitle>
    <p class="mb-4 text-sm text-muted">{{ t('wishlist.intro') }}</p>

    <ul v-if="wishes.length" class="space-y-2">
      <li v-for="wish in wishes" :key="wish.id" class="rounded-lg bg-elevated p-4">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <div class="text-base font-medium text-highlighted">{{ wish.title }}</div>
            <p v-if="wish.note" class="mt-1 text-sm text-default whitespace-pre-line">
              {{ wish.note }}
            </p>
            <a
              v-if="wishLink(wish.link)"
              :href="wishLink(wish.link)"
              target="_blank"
              rel="noopener"
              class="mt-1 inline-block text-sm text-primary underline break-all"
            >
              {{ wish.link }}
            </a>
          </div>
          <!-- What can be done with a wish, on a phone too narrow for buttons in a row -->
          <UDropdownMenu :items="menuItems(wish)">
            <UButton
              icon="i-lucide-ellipsis-vertical"
              color="neutral"
              variant="ghost"
              :aria-label="t('wishlist.actions')"
            />
          </UDropdownMenu>
        </div>
      </li>
    </ul>
    <div v-else class="rounded-lg border border-dashed border-accented p-6 text-center text-muted">
      {{ t('wishlist.empty') }}
    </div>

    <WishFormModal v-model:open="formOpen" :wish="editing" :saving="saving" @submit="save" />

    <ConfirmModal
      v-model:open="confirmOpen"
      :title="t('wishlist.delete')"
      :text="deleting?.title"
      :confirm-label="t('wishlist.delete')"
      :working="removing"
      @confirm="remove"
    />
  </div>
</template>

<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'

import type { WishView } from '#shared/types/wishlist'
import type { WishInput } from '#shared/utils/validation'

definePageMeta({ access: 'user' })

const { t } = useI18n()
useHead({ title: () => t('wishlist.title') })

const { data: wishes, refresh } = await useWishlist()
const showError = useErrorToast()
const errorMessage = useApiError()

const formOpen = ref(false)
const editing = ref<WishView | null>(null)
const saving = ref(false)

const confirmOpen = ref(false)
const deleting = ref<WishView | null>(null)
const removing = ref(false)

const startEditing = (wish: WishView | null) => {
  editing.value = wish
  formOpen.value = true
}

const startDeleting = (wish: WishView) => {
  deleting.value = wish
  confirmOpen.value = true
}

// Every change reloads the list, whatever else it does
async function act(request: () => Promise<unknown>, fallback: string, after?: () => unknown) {
  try {
    await request()
    if (after) await after()
    await refresh()
  } catch (error) {
    showError(errorMessage(error, fallback))
  }
}

const save = (values: WishInput) =>
  act(
    () =>
      editing.value
        ? $fetch(`/api/wishlist/${editing.value.id}`, { method: 'PATCH', body: values })
        : $fetch('/api/wishlist', { method: 'POST', body: values }),
    'wishlist.failed.save',
    () => (formOpen.value = false)
  )

const remove = () =>
  act(
    () => $fetch(`/api/wishlist/${deleting.value!.id}`, { method: 'DELETE' }),
    'wishlist.failed.delete',
    () => {
      confirmOpen.value = false
      deleting.value = null
    }
  )

// The first of the list can't go higher, the last can't go lower
function menuItems(wish: WishView): DropdownMenuItem[][] {
  const index = wishes.value.findIndex((item) => item.id === wish.id)
  const ids = wishes.value.map((item) => item.id)
  const swapped = (other: number) => {
    const order = [...ids]
    order[index] = ids[other]!
    order[other] = ids[index]!
    return order
  }
  return [
    [{ label: t('wishlist.edit'), icon: 'i-lucide-pencil', onSelect: () => startEditing(wish) }],
    [
      {
        label: t('wishlist.moveUp'),
        icon: 'i-lucide-arrow-up',
        disabled: index <= 0,
        onSelect: () =>
          act(
            () =>
              $fetch('/api/wishlist/order', { method: 'PUT', body: { ids: swapped(index - 1) } }),
            'wishlist.failed.order'
          )
      },
      {
        label: t('wishlist.moveDown'),
        icon: 'i-lucide-arrow-down',
        disabled: index < 0 || index >= ids.length - 1,
        onSelect: () =>
          act(
            () =>
              $fetch('/api/wishlist/order', { method: 'PUT', body: { ids: swapped(index + 1) } }),
            'wishlist.failed.order'
          )
      }
    ],
    [{ label: t('wishlist.delete'), icon: 'i-lucide-trash-2', onSelect: () => startDeleting(wish) }]
  ]
}
</script>
