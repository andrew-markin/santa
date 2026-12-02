<template>
  <UModal
    :open="open"
    :title="title"
    :dismissible="!saving"
    :ui="{ content: 'max-w-xl' }"
    @update:open="(value) => emit('update:open', value)"
  >
    <template #body>
      <!-- One field, so Enter submits -->
      <UForm
        :schema="textSchema"
        :state="state"
        :validate-on="validateOn"
        @submit="emit('submit', state.text.trim())"
        @error="onError"
      >
        <UFormField :label="label" name="text">
          <UInput
            v-model="state.text"
            class="w-full"
            :placeholder="placeholder"
            :maxlength="120"
            autocomplete="off"
          />
        </UFormField>
        <div class="mt-5 flex gap-2">
          <UButton type="submit" :label="submitLabel" class="flex-1" :loading="saving" />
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
import { z } from 'zod'

// A dialog with one line of text: an idea or a note of a giver.
const props = defineProps<{
  open: boolean
  title: string
  label: string
  placeholder: string
  submitLabel: string
  saving?: boolean
}>()
const emit = defineEmits<{ 'update:open': [value: boolean]; submit: [text: string] }>()

const { t } = useI18n()
const { validateOn, onError, reset } = useLazyValidation()

// One line, not empty
const textSchema = z.object({ text: z.string().trim().min(1).max(120) })

const state = reactive({ text: '' })

watch(
  () => props.open,
  (open) => {
    if (!open) return
    reset()
    state.text = ''
  },
  { immediate: true }
)
</script>
