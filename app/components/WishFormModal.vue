<template>
  <UModal
    :open="open"
    :title="wish ? t('wishlist.edit') : t('wishlist.add')"
    :dismissible="!saving"
    :ui="{ content: 'max-w-xl' }"
    @update:open="(value) => emit('update:open', value)"
  >
    <template #body>
      <UForm
        :schema="wishSchema"
        :state="state"
        :validate-on="validateOn"
        class="space-y-5"
        @submit="onSubmit"
        @error="onError"
      >
        <UFormField :label="t('wishlist.fields.title')" name="title">
          <UInput
            v-model="state.title"
            class="w-full"
            :placeholder="t('wishlist.fields.titlePlaceholder')"
            :maxlength="120"
            autocomplete="off"
          />
        </UFormField>
        <UFormField :label="t('wishlist.fields.note')" name="note">
          <UTextarea
            v-model="state.note"
            class="w-full"
            :rows="2"
            :placeholder="t('wishlist.fields.notePlaceholder')"
            :maxlength="300"
          />
        </UFormField>
        <UFormField :label="t('wishlist.fields.link')" name="link">
          <UInput
            v-model="state.link"
            class="w-full"
            type="url"
            inputmode="url"
            :placeholder="t('wishlist.fields.linkPlaceholder')"
            :maxlength="500"
            autocomplete="off"
          />
        </UFormField>
        <div class="flex gap-2">
          <UButton type="submit" :label="t('common.save')" class="flex-1" :loading="saving" />
          <UButton
            :label="t('common.cancel')"
            color="neutral"
            variant="ghost"
            :disabled="saving"
            @click="emit('update:open', false)"
          />
        </div>
      </UForm>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'

import type { WishView } from '#shared/types/wishlist'
import type { WishInput } from '#shared/utils/validation'

// The dialog that adds a wish to the user's list or changes one: validation is lazy, and
// the checked values are handed over.
const props = defineProps<{ open: boolean; wish?: WishView | null; saving?: boolean }>()
const emit = defineEmits<{ 'update:open': [value: boolean]; submit: [values: WishInput] }>()

const { t } = useI18n()
const { validateOn, onError, reset } = useLazyValidation()

const state = reactive({ title: '', note: '', link: '' })

// A dialog that opens shows the wish it is about, or nothing for a new one
watch(
  () => props.open,
  (open) => {
    if (!open) return
    reset()
    Object.assign(state, {
      title: props.wish?.title ?? '',
      note: props.wish?.note ?? '',
      link: props.wish?.link ?? ''
    })
  },
  { immediate: true }
)

function onSubmit(event: FormSubmitEvent<WishInput>) {
  emit('submit', event.data)
}
</script>
